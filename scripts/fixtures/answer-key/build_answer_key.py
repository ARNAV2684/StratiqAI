"""The independent answer key for the StratiqAI V1 engine.

Run from the repo root:

    python scripts/fixtures/answer-key/build_answer_key.py

It reads the RAW practice-company fixtures (Stripe-shaped and QuickBooks-shaped
JSON), works out every V1 metric month by month following docs/engine/rules.md
and docs/data/answer-key-format.md, and writes:

    docs/data/answer-key.csv
    docs/data/answer-key.md

Standard library only. It shares no code with packages/engine and never reads
fixtures/practice-company/canonical/. Money is integer cents everywhere: no
float is used for money or for a rate. It never reads the clock, so the output
is the same on every run.
"""

import csv
import datetime
import io
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(os.path.dirname(HERE)))
RAW = os.path.join(REPO, "fixtures", "practice-company")
QB = os.path.join(RAW, "quickbooks")
STRIPE = os.path.join(RAW, "stripe")
OUT_CSV = os.path.join(REPO, "docs", "data", "answer-key.csv")
OUT_MD = os.path.join(REPO, "docs", "data", "answer-key.md")

# The data covers 1 Nov 2024 onward (answer-key-format.md, "Company").
DATA_START = "2024-11-01"
# The practice company is a test company: test-mode Stripe records count (answer-key-format.md, "Company").
PRACTICE_IS_TEST_COMPANY = True

UNCATEGORISED_NAMES = [
    "Uncategorized Income",
    "Uncategorized Expense",
    "Uncategorized Asset",
    "Ask My Accountant",
]
FINANCING_LIABILITY_SUBTYPES = ["LoanPayable", "LineOfCredit", "NotesPayable"]
DUPLICATE_WINDOW_DAYS = 10
CAP_FIRST_YEAR_PPM = 200000
CAP_SECOND_YEAR_PPM = 100000
FORECAST_MONTHS = 24
SCENARIOS = ["base", "best", "worst"]


# ---------------------------------------------------------------------------
# Small helpers: money, rounding, dates
# ---------------------------------------------------------------------------

def read_json(path):
    with open(path, "r", encoding="utf-8") as handle:
        return json.load(handle)


def cents_from_text(text):
    """'1234.50' -> 123450, '-25.00' -> -2500. String handling only."""
    text = text.strip()
    negative = False
    if text.startswith("-"):
        negative = True
        text = text[1:]
    if "." in text:
        whole, frac = text.split(".", 1)
    else:
        whole, frac = text, ""
    if len(frac) > 2 or not (whole + frac).isdigit():
        raise ValueError("not a money amount: %r" % text)
    frac = (frac + "00")[:2]
    value = int(whole or "0") * 100 + int(frac)
    return -value if negative else value


def div_round(numerator, denominator):
    """Integer division, rounded half away from zero."""
    if denominator < 0:
        numerator = -numerator
        denominator = -denominator
    quotient, remainder = divmod(abs(numerator), denominator)
    if remainder * 2 >= denominator:
        quotient += 1
    return quotient if numerator >= 0 else -quotient


def dollars(cents):
    sign = "-" if cents < 0 else ""
    cents = abs(cents)
    whole = str(cents // 100)
    groups = []
    while len(whole) > 3:
        groups.insert(0, whole[-3:])
        whole = whole[:-3]
    groups.insert(0, whole)
    return "%s$%s.%02d" % (sign, ",".join(groups), cents % 100)


def percent_from_ppm(ppm):
    if ppm is None:
        return "unavailable"
    sign = "-" if ppm < 0 else ""
    ppm = abs(ppm)
    return "%s%d.%04d%%" % (sign, ppm // 10000, ppm % 10000)


def percent_from_bp(bp):
    if bp is None:
        return "unavailable"
    sign = "-" if bp < 0 else ""
    bp = abs(bp)
    return "%s%d.%02d%%" % (sign, bp // 100, bp % 100)


def is_leap(year):
    return year % 4 == 0 and (year % 100 != 0 or year % 400 == 0)


def days_in_month(month):
    year = int(month[0:4])
    number = int(month[5:7])
    if number == 2:
        return 29 if is_leap(year) else 28
    if number in (4, 6, 9, 11):
        return 30
    return 31


def last_day(month):
    return "%s-%02d" % (month, days_in_month(month))


def next_month(month):
    year = int(month[0:4])
    number = int(month[5:7]) + 1
    if number == 13:
        year += 1
        number = 1
    return "%04d-%02d" % (year, number)


def yyyymm(month):
    return int(month[0:4]) * 100 + int(month[5:7])


def date_from_unix(timestamp):
    """The UTC calendar date a Unix timestamp falls on."""
    day_number = timestamp // 86400
    return datetime.date.fromordinal(719163 + day_number).isoformat()


def days_between(earlier, later):
    a = datetime.date(int(earlier[0:4]), int(earlier[5:7]), int(earlier[8:10]))
    b = datetime.date(int(later[0:4]), int(later[5:7]), int(later[8:10]))
    return b.toordinal() - a.toordinal()


# ---------------------------------------------------------------------------
# Reading QuickBooks
# ---------------------------------------------------------------------------

def cash_flow_class(account_type, sub_type):
    if account_type == "Bank":
        return "cash"
    if account_type == "Credit Card":
        return "card"
    if account_type == "Equity":
        if sub_type == "OpeningBalanceEquity":
            return "setup"
        return "financing"
    if account_type == "Long Term Liability":
        return "financing"
    if account_type == "Other Current Liability" and sub_type in FINANCING_LIABILITY_SUBTYPES:
        return "financing"
    if sub_type == "InterestPaid":
        return "financing"
    if account_type == "Fixed Asset":
        return "investing"  # ADR-0102: equipment and other fixed assets; Other Asset stays operating
    return "operating"


def load_accounts():
    accounts = {}
    for raw in read_json(os.path.join(QB, "accounts.json"))["QueryResponse"]["Account"]:
        account = {}
        account["id"] = raw["Id"]
        account["name"] = raw["Name"]
        account["full_name"] = raw["FullyQualifiedName"]
        account["type"] = raw["AccountType"]
        account["sub_type"] = raw.get("AccountSubType", "")
        account["classification"] = raw["Classification"]
        account["is_bank"] = raw["AccountType"] == "Bank"
        account["class"] = cash_flow_class(account["type"], account["sub_type"])
        account["is_uncategorised"] = raw["Name"] in UNCATEGORISED_NAMES
        accounts[account["id"]] = account
    return accounts


def load_names():
    """Every QuickBooks name a ledger line can carry, by the bare ID the ledger gives: its canonical ID
    (`qb:vendor:56`, `qb:customer:3`) and its display name. The ledger doesn't say whether a name is a
    vendor or a customer, so, as the cleaner does, an ID on the vendor list is the vendor, then the
    customer list; a name on neither counts as "no vendor"."""
    names = {}
    for raw in read_json(os.path.join(QB, "customers.json"))["QueryResponse"]["Customer"]:
        names[raw["Id"]] = ("qb:customer:" + raw["Id"], raw["DisplayName"])
    for raw in read_json(os.path.join(QB, "vendors.json"))["QueryResponse"]["Vendor"]:
        names[raw["Id"]] = ("qb:vendor:" + raw["Id"], raw["DisplayName"])  # a vendor wins
    return names


def list_month_files(folder):
    names = []
    for name in os.listdir(os.path.join(QB, folder)):
        if name.endswith(".json"):
            names.append(name)
    names.sort()
    return names


def load_ledger():
    """Returns (usd_lines, non_usd_lines, beginning_balances, as_of_date)."""
    usd_lines = []
    non_usd_lines = []
    beginnings = []  # (month, account_id, cents)
    as_of = ""
    order = 0
    for name in list_month_files("general-ledger"):
        report = read_json(os.path.join(QB, "general-ledger", name))
        if report["Header"]["EndPeriod"] > as_of:
            as_of = report["Header"]["EndPeriod"]
        for section in report["Rows"]["Row"]:
            account_id = section["Header"]["ColData"][0]["id"]
            for row in section["Rows"]["Row"]:
                cols = row["ColData"]
                if cols[0]["value"] == "Beginning Balance":
                    beginnings.append((name[0:7], account_id, cents_from_text(cols[7]["value"])))
                    continue
                order += 1
                line = {}
                line["order"] = order
                line["account_id"] = account_id
                line["date"] = cols[0]["value"]
                line["month"] = cols[0]["value"][0:7]
                line["txn_type"] = cols[1]["value"]
                line["txn_id"] = cols[1]["id"]
                line["name_id"] = cols[3].get("id", "")
                line["name"] = cols[3]["value"]
                line["memo"] = cols[4]["value"]
                line["amount"] = cents_from_text(cols[6]["value"])
                line["balance"] = cents_from_text(cols[7]["value"])
                line["currency"] = cols[8]["value"]
                if line["currency"].lower() == "usd":
                    usd_lines.append(line)
                else:
                    non_usd_lines.append(line)
    return usd_lines, non_usd_lines, beginnings, as_of


def find_summaries(rows, found):
    """Walk a QuickBooks report and collect every 'Total ...' summary row."""
    for row in rows:
        if "Summary" in row:
            cols = row["Summary"]["ColData"]
            found[cols[0]["value"]] = cols[1]["value"]
        if "Rows" in row and "Row" in row["Rows"]:
            find_summaries(row["Rows"]["Row"], found)


def load_report_totals(folder, wanted):
    totals = {}
    for name in list_month_files(folder):
        report = read_json(os.path.join(QB, folder, name))
        found = {}
        find_summaries(report["Rows"]["Row"], found)
        month_totals = {}
        for label in wanted:
            month_totals[label] = cents_from_text(found[label])
        totals[name[0:7]] = month_totals
    return totals


# ---------------------------------------------------------------------------
# Reading Stripe
# ---------------------------------------------------------------------------

def load_stripe():
    customers = {}
    for raw in read_json(os.path.join(STRIPE, "customers.json"))["data"]:
        customers[raw["id"]] = raw["name"]
    products = {}
    for raw in read_json(os.path.join(STRIPE, "products.json"))["data"]:
        products[raw["id"]] = raw["name"]

    subscriptions = []
    for raw in read_json(os.path.join(STRIPE, "subscriptions.json"))["data"]:
        item = raw["items"]["data"][0]
        sub = {}
        sub["id"] = raw["id"]
        sub["customer_id"] = raw["customer"]
        sub["currency"] = raw["currency"]
        sub["status"] = raw["status"]
        sub["start_date"] = date_from_unix(raw["start_date"])
        sub["ended_date"] = date_from_unix(raw["ended_at"]) if raw.get("ended_at") else ""
        sub["price_cents"] = item["price"]["unit_amount"]
        sub["quantity"] = item["quantity"]
        sub["interval"] = item["price"]["recurring"]["interval"]
        sub["interval_count"] = item["price"]["recurring"]["interval_count"]
        subscriptions.append(sub)
    subscriptions.sort(key=lambda s: s["id"])

    lines = []
    non_usd_invoices = []
    for raw in read_json(os.path.join(STRIPE, "invoices.json"))["data"]:
        if raw["currency"].lower() != "usd":
            non_usd_invoices.append(raw["id"])
        invoice_date = date_from_unix(raw["created"])
        for raw_line in raw["lines"]["data"]:
            price = raw_line.get("price")
            discount = 0
            for entry in raw_line.get("discount_amounts") or []:
                discount += entry["amount"]
            line = {}
            line["id"] = raw_line["id"]
            line["invoice_id"] = raw["id"]
            line["customer_id"] = raw["customer"]
            line["invoice_date"] = invoice_date
            line["invoice_month"] = invoice_date[0:7]
            line["invoice_status"] = raw["status"]
            line["invoice_currency"] = raw["currency"].lower()
            line["currency"] = raw_line["currency"].lower()
            line["subscription_id"] = raw_line.get("subscription") or raw.get("subscription") or ""
            line["is_recurring"] = (
                raw_line["type"] == "subscription"
                and price is not None
                and price.get("type") == "recurring"
            )
            line["is_proration"] = bool(raw_line.get("proration"))
            line["gross"] = raw_line["amount"]
            line["net"] = raw_line["amount"] - discount
            line["period_start"] = date_from_unix(raw_line["period"]["start"])
            line["period_end"] = date_from_unix(raw_line["period"]["end"])
            line["interval"] = ""
            line["interval_count"] = 0
            line["product_id"] = ""
            if line["is_recurring"]:
                line["interval"] = price["recurring"]["interval"]
                line["interval_count"] = price["recurring"]["interval_count"]
                line["product_id"] = price["product"]
            lines.append(line)
    non_usd_invoices.sort()
    return customers, products, subscriptions, lines, non_usd_invoices


def test_mode_records_left_out():
    """Rule 1.9: a live company leaves out its Stripe subscriptions, invoices and invoice lines that are
    test mode (`livemode` false). The practice company is a test company (answer-key-format.md,
    "Company"): it counts them, so it leaves none out. Counted from the raw files, never the engine's."""
    if PRACTICE_IS_TEST_COMPANY:
        return 0
    count = 0
    for raw in read_json(os.path.join(STRIPE, "subscriptions.json"))["data"]:
        count += 0 if raw["livemode"] else 1
    for raw in read_json(os.path.join(STRIPE, "invoices.json"))["data"]:
        count += 0 if raw["livemode"] else 1
        for raw_line in raw["lines"]["data"]:
            count += 0 if raw_line["livemode"] else 1
    return count


def load_refunds():
    """Stripe refunds that went through, in USD (rules.md section 14). The practice company is a test
    company, so test-mode refunds count (OQ18); Stripe's raw refunds carry no deleted mark. Refunds are
    taken in date order, then by ID with shorter IDs first, as the cleaned rows are ordered."""
    refunds = []
    for raw in read_json(os.path.join(STRIPE, "refunds.json"))["data"]:
        if raw["status"] != "succeeded" or raw["currency"].lower() != "usd":
            continue
        refunds.append({"id": raw["id"], "date": date_from_unix(raw["created"]), "amount": raw["amount"]})
    refunds.sort(key=lambda r: (r["date"], len(r["id"]), r["id"]))
    return refunds


def months_in_interval(interval, interval_count):
    if interval == "month":
        return interval_count
    if interval == "year":
        return 12 * interval_count
    return 0  # weekly or daily: a coverage gap, left out


# ---------------------------------------------------------------------------
# The program
# ---------------------------------------------------------------------------

def main():
    rows = []

    # A keyed metric is filed under its row's ID, which never repeats (Arnav, 29 Nov 2026: "By ID,
    # name shown"); `label` is the name a screen shows. Other rows have an empty label.
    def add(metric, period, scenario, value, unit, label=""):
        if value is None:
            rows.append((metric, period, scenario, "", "unavailable", label))
        else:
            rows.append((metric, period, scenario, str(value), unit, label))

    labels = {}  # keyed metric -> label

    notes = []  # things worth printing at the end of the run

    accounts = load_accounts()
    vendors = load_names()
    lines, non_usd_lines, beginnings, as_of = load_ledger()
    customers, products, subscriptions, stripe_lines, non_usd_invoices = load_stripe()

    # ----- complete months (rule 1.6) --------------------------------------
    as_of_month = as_of[0:7]
    complete = []
    month = DATA_START[0:7]
    while last_day(month) <= as_of:
        complete.append(month)
        month = next_month(month)
    current_month = as_of_month if as_of != last_day(as_of_month) else ""
    n_months = len(complete)
    last_complete = complete[-1]

    # ----- group the ledger ------------------------------------------------
    lines_by_account = {}
    for line in lines:
        lines_by_account.setdefault(line["account_id"], []).append(line)
    for account_id in lines_by_account:
        lines_by_account[account_id].sort(key=lambda l: (l["date"], l["order"]))

    txns = {}
    for line in lines:
        txn = txns.get(line["txn_id"])
        if txn is None:
            txn = {"id": line["txn_id"], "date": line["date"], "month": line["month"],
                   "type": line["txn_type"], "lines": []}
            txns[line["txn_id"]] = txn
        if txn["date"] != line["date"]:
            raise AssertionError("transaction %s has lines on two dates" % line["txn_id"])
        txn["lines"].append(line)
    txn_list = sorted(txns.values(), key=lambda t: (t["date"], int(t["id"])))
    for txn in txn_list:
        txn["is_setup"] = False
        txn["has_bank"] = False
        txn["has_card"] = False
        txn["is_uncategorised"] = False
        name_ids = []
        for line in txn["lines"]:
            account = accounts[line["account_id"]]
            if account["class"] == "setup":
                txn["is_setup"] = True
            if account["is_bank"]:
                txn["has_bank"] = True
            if account["class"] == "card":
                txn["has_card"] = True
            if account["is_uncategorised"]:
                txn["is_uncategorised"] = True
            if line["name_id"] and line["name_id"] not in name_ids:
                name_ids.append(line["name_id"])
        txn["counterparty"] = name_ids[0] if name_ids else ""
        if len(name_ids) > 1:
            notes.append("transaction %s carries more than one name: %s" % (txn["id"], name_ids))

    # ----- section 2: cash ---------------------------------------------------
    bank_ids = sorted([a["id"] for a in accounts.values() if a["is_bank"]], key=int)

    def balances_on(date):
        """Each bank account's balance on a day: its last line's running balance. An account with no
        line yet is unknown, so it is left out (never zero)."""
        found = []
        for account_id in bank_ids:
            balance = None
            for line in lines_by_account.get(account_id, []):
                if line["date"] <= date:
                    balance = line["balance"]
                else:
                    break
            if balance is not None:
                found.append((account_id, balance))
        return found

    def cash_on(date):
        total = 0
        for account_id, balance in balances_on(date):
            total += balance
        return total

    # Section 21: each bank account's balance, filed by the account's ID with its name shown.
    def add_balances(metric, period, date):
        for account_id, balance in balances_on(date):
            add(metric + ":qb:account:" + account_id, period, "", balance, "cents", accounts[account_id]["name"])

    available_cash = cash_on(as_of)
    cash_month_end = {}
    for month in complete:
        cash_month_end[month] = cash_on(last_day(month))
        add("cash_month_end", month, "", cash_month_end[month], "cents")
        add_balances("cash_month_end_by_account", month, last_day(month))
    add("available_cash", "as-of", "", available_cash, "cents")
    add_balances("available_cash_by_account", "as-of", as_of)
    add("history_months", "as-of", "", n_months, "count")

    # ----- section 3: profit and loss ---------------------------------------
    pnl = {}
    by_category = {}
    by_vendor = {}
    for month in complete:
        pnl[month] = {"income": 0, "cogs": 0, "expenses": 0, "other_income": 0, "other_expenses": 0}
        by_category[month] = {}
        by_vendor[month] = {}
    type_to_bucket = {
        "Income": "income",
        "Cost of Goods Sold": "cogs",
        "Expense": "expenses",
        "Other Income": "other_income",
        "Other Expense": "other_expenses",
    }
    for line in lines:
        month = line["month"]
        if month not in pnl:
            continue
        txn = txns[line["txn_id"]]
        if txn["is_setup"]:
            continue  # rule 1.10: a setup entry counts as nothing but balances
        account = accounts[line["account_id"]]
        bucket = type_to_bucket.get(account["type"])
        if bucket is None:
            continue
        pnl[month][bucket] += line["amount"]
        if bucket in ("cogs", "expenses", "other_expenses"):
            key = "qb:account:" + account["id"]
            labels["expense_by_category:" + key] = account["full_name"]
            by_category[month][key] = by_category[month].get(key, 0) + line["amount"]
        if bucket in ("cogs", "expenses"):
            key, label = vendors.get(line["name_id"], ("none", "no vendor"))
            labels["expense_by_vendor:" + key] = label
            by_vendor[month][key] = by_vendor[month].get(key, 0) + line["amount"]
    for month in complete:
        p = pnl[month]
        p["net_income"] = p["income"] - p["cogs"] - p["expenses"] + p["other_income"] - p["other_expenses"]
        p["gross_burn"] = p["cogs"] + p["expenses"]
        for name in ["income", "cogs", "expenses", "other_income", "other_expenses", "net_income", "gross_burn"]:
            add(name, month, "", p[name], "cents")
        for key in sorted(by_category[month]):
            if by_category[month][key] != 0:
                metric = "expense_by_category:" + key
                add(metric, month, "", by_category[month][key], "cents", labels[metric])
        for key in sorted(by_vendor[month]):
            if by_vendor[month][key] != 0:
                metric = "expense_by_vendor:" + key
                add(metric, month, "", by_vendor[month][key], "cents", labels[metric])

    # ----- section 4: the cash measures --------------------------------------
    flows = {}
    all_months = list(complete)
    if current_month:
        all_months.append(current_month)
    for month in all_months:
        flows[month] = {
            "bank_out": {"operating": 0, "financing": 0, "investing": 0, "card": 0, "setup": 0},
            "bank_in": {"operating": 0, "financing": 0, "investing": 0, "card": 0, "setup": 0},
            "card_purchases": {"operating": 0, "financing": 0, "investing": 0, "setup": 0},
            "setup_bank": 0,
            "bank_change": 0,
            "txn_count": 0,
            "uncategorised_count": 0,
            "in_by_customer": {},  # section 21: Cash Revenue, by the customer the transaction names
        }
    def customer_of(txn):
        """Section 21: the customer a transaction names, the lowest ID if it names several; "none" when it
        names no customer (a name on the vendor list is a vendor, as in load_names)."""
        found = []
        for line in txn["lines"]:
            key = vendors.get(line["name_id"], ("none", ""))[0]
            if key.startswith("qb:customer:") and key not in found:
                found.append(key)
        found.sort(key=lambda k: (len(k), k))
        return found[0] if found else "none"

    def customer_label(key):
        return vendors[key.split(":")[2]][1] if key != "none" else "no customer"

    setup_entries = []
    for txn in txn_list:
        flow = flows.get(txn["month"])
        if flow is None:
            continue
        bank_movement = 0
        for line in txn["lines"]:
            if accounts[line["account_id"]]["is_bank"]:
                bank_movement += line["amount"]
        flow["bank_change"] += bank_movement
        if txn["is_setup"]:
            flow["setup_bank"] += bank_movement
            setup_entries.append((txn["id"], txn["date"], bank_movement))
            continue
        flow["txn_count"] += 1
        if txn["is_uncategorised"]:
            flow["uncategorised_count"] += 1
        if not txn["has_bank"] and not txn["has_card"]:
            continue  # moves no cash
        per_class = {}
        for line in txn["lines"]:
            account = accounts[line["account_id"]]
            if account["class"] == "cash":
                continue
            if not txn["has_bank"] and account["class"] == "card":
                continue
            if account["classification"] in ("Asset", "Expense"):
                debit = line["amount"]
            elif account["classification"] in ("Liability", "Equity", "Revenue"):
                debit = -line["amount"]
            else:
                raise AssertionError("unknown classification %r" % account["classification"])
            per_class[account["class"]] = per_class.get(account["class"], 0) + debit
        for klass in sorted(per_class):
            total = per_class[klass]
            if txn["has_bank"]:
                if total > 0:
                    flow["bank_out"][klass] += total
                elif total < 0:
                    flow["bank_in"][klass] += -total
                    if klass in ("operating", "investing"):
                        who = customer_of(txn)
                        flow["in_by_customer"][who] = flow["in_by_customer"].get(who, 0) + -total
            else:
                flow["card_purchases"][klass] += total

    burns = {}
    previous_cash = 0
    for month in complete:
        flow = flows[month]
        b = {}
        b["operating_cash_outflows"] = flow["bank_out"]["operating"] + flow["card_purchases"]["operating"]
        b["operating_cash_inflows"] = flow["bank_in"]["operating"]
        b["financing_outflows"] = flow["bank_out"]["financing"] + flow["card_purchases"]["financing"]
        b["financing_inflows"] = flow["bank_in"]["financing"]
        b["investing_outflows"] = flow["bank_out"]["investing"] + flow["card_purchases"]["investing"]
        b["investing_inflows"] = flow["bank_in"]["investing"]
        b["card_payments"] = flow["bank_out"]["card"]
        b["cash_burn"] = b["operating_cash_outflows"] + b["financing_outflows"] + b["investing_outflows"]
        b["cash_revenue"] = b["operating_cash_inflows"] + b["investing_inflows"]
        b["operating_net_burn"] = b["operating_cash_outflows"] - b["operating_cash_inflows"]
        b["net_cash_burn"] = b["cash_burn"] - b["cash_revenue"]
        burns[month] = b
        for name in ["cash_burn", "cash_revenue", "operating_net_burn", "net_cash_burn",
                     "operating_cash_outflows", "operating_cash_inflows", "financing_outflows",
                     "financing_inflows", "investing_outflows", "investing_inflows", "card_payments"]:
            add(name, month, "", b[name], "cents")
        in_total = 0
        for key in sorted(flow["in_by_customer"]):
            in_total += flow["in_by_customer"][key]
            if flow["in_by_customer"][key] != 0:
                add("cash_revenue_by_customer:" + key, month, "", flow["in_by_customer"][key], "cents",
                    customer_label(key))
        if in_total != b["cash_revenue"]:
            raise AssertionError("%s: money in by customer adds to %d, Cash Revenue is %d"
                                 % (month, in_total, b["cash_revenue"]))

        # The identity from the fixture design. It must hold for every month.
        card_purchases_total = 0
        for klass in flow["card_purchases"]:
            card_purchases_total += flow["card_purchases"][klass]
        expected = (-b["net_cash_burn"] + b["financing_inflows"]
                    + (card_purchases_total - b["card_payments"]) + flow["setup_bank"])
        actual = cash_month_end[month] - previous_cash
        if actual != flow["bank_change"]:
            raise AssertionError("%s: month-end cash moved %d but bank lines add to %d"
                                 % (month, actual, flow["bank_change"]))
        if actual != expected:
            raise AssertionError("%s: cash identity fails: change in bank cash %d, expected %d"
                                 % (month, actual, expected))
        previous_cash = cash_month_end[month]

    # Section 21: each customer's money in over the latest 12 complete months.
    year = complete[-12:]
    add("cash_revenue_12m_months", "as-of", "", len(year), "count")
    year_totals = {}
    for month in year:
        for key in flows[month]["in_by_customer"]:
            year_totals[key] = year_totals.get(key, 0) + flows[month]["in_by_customer"][key]
    for key in sorted(year_totals):
        if year_totals[key] != 0:
            add("cash_revenue_by_customer_12m:" + key, "as-of", "", year_totals[key], "cents", customer_label(key))

    # ----- section 5: MRR snapshots -------------------------------------------
    coverage_gaps = []

    def mrr_snapshot(date):
        by_customer = {}
        by_plan = {}
        by_subscription = {}  # subscription ID -> {"net": monthly after discounts, "gross": before}
        total = 0
        for sub in subscriptions:
            if sub["currency"].lower() != "usd":
                continue
            if not sub["start_date"] <= date:
                continue
            if sub["ended_date"] and not sub["ended_date"] >= date:
                continue
            covering = []
            for line in stripe_lines:
                if line["subscription_id"] != sub["id"]:
                    continue
                if not line["is_recurring"] or line["is_proration"]:
                    continue
                if line["currency"] != "usd" or line["invoice_currency"] != "usd":
                    continue
                # Arnav, 19 Nov 2026 (ADR-0043): uncollectible counts while the subscription is active.
                if line["invoice_status"] not in ("paid", "open", "uncollectible"):
                    continue
                if line["period_start"] <= date and date < line["period_end"]:
                    covering.append(line)
            if not covering:
                continue
            latest = covering[0]
            for line in covering:
                if (line["invoice_date"], line["invoice_id"]) > (latest["invoice_date"], latest["invoice_id"]):
                    latest = line
            for line in covering:
                if line["invoice_id"] != latest["invoice_id"]:
                    continue
                months = months_in_interval(line["interval"], line["interval_count"])
                if months == 0:
                    if line["id"] not in coverage_gaps:
                        coverage_gaps.append(line["id"])
                    continue
                value = div_round(line["net"], months)
                total += value
                by_customer[sub["customer_id"]] = by_customer.get(sub["customer_id"], 0) + value
                by_plan[line["product_id"]] = by_plan.get(line["product_id"], 0) + value
                part = by_subscription.setdefault(sub["id"], {"net": 0, "gross": 0})
                part["net"] += value
                part["gross"] += div_round(line["gross"], months)
        return {"total": total, "by_customer": by_customer, "by_plan": by_plan,
                "by_subscription": by_subscription}

    snapshots = {}
    for month in complete:
        snapshots[month] = mrr_snapshot(last_day(month))
    if current_month:
        snapshots[current_month] = mrr_snapshot(as_of)

    if len(set(customers.values())) != len(customers):
        raise AssertionError("two Stripe customers share a name")
    if len(set(products.values())) != len(products):
        raise AssertionError("two Stripe products share a name")

    # ----- section 6: churn, expansion, concentration --------------------------
    bridges = {}
    snapshot_periods = list(complete)
    if current_month:
        snapshot_periods.append(current_month)
    previous = {"total": 0, "by_customer": {}, "by_plan": {}}
    for index, period in enumerate(snapshot_periods):
        snap = snapshots[period]
        before = {}
        for key, value in previous["by_customer"].items():
            if value > 0:
                before[key] = value
        now = {}
        for key, value in snap["by_customer"].items():
            if value > 0:
                now[key] = value
        new_mrr = 0
        expansion = 0
        contraction = 0
        churned = 0
        lost = 0
        for key in sorted(now):
            if key not in before:
                new_mrr += now[key]
            elif now[key] > before[key]:
                expansion += now[key] - before[key]
            elif now[key] < before[key]:
                contraction += before[key] - now[key]
        for key in sorted(before):
            if key not in now:
                churned += before[key]
                lost += 1
        previous_total = previous["total"]
        if previous_total + new_mrr + expansion - contraction - churned != snap["total"]:
            raise AssertionError("%s: the MRR bridge does not add up" % period)
        if previous_total > 0:
            mrr_churn = div_round(churned * 10000, previous_total)
        else:
            mrr_churn = None
        if len(before) > 0:
            customer_churn = div_round(lost * 10000, len(before))
        else:
            customer_churn = None
        if index == 0:
            mrr_churn = None
            customer_churn = None
        largest = sorted(now.values(), reverse=True)
        if snap["total"] > 0:
            top1 = div_round(largest[0] * 10000, snap["total"])
            top3 = div_round(sum(largest[0:3]) * 10000, snap["total"])
            top5 = div_round(sum(largest[0:5]) * 10000, snap["total"])
        else:
            top1 = None
            top3 = None
            top5 = None
        bridges[period] = {
            "previous": previous_total, "new": new_mrr, "expansion": expansion,
            "contraction": contraction, "churned": churned, "active": len(now),
            "mrr_churn": mrr_churn, "customer_churn": customer_churn, "top1": top1, "top3": top3,
            "top5": top5,
        }
        add("mrr", period, "", snap["total"], "cents")
        add("arr", period, "", 12 * snap["total"], "cents")
        for key in sorted(snap["by_customer"]):
            if snap["by_customer"][key] != 0:
                add("mrr_by_customer:stripe:customer:" + key, period, "", snap["by_customer"][key], "cents",
                    customers[key])
        for key in sorted(snap["by_plan"]):
            if snap["by_plan"][key] != 0:
                add("mrr_by_plan:stripe:product:" + key, period, "", snap["by_plan"][key], "cents",
                    products[key])
        add("new_mrr", period, "", new_mrr, "cents")
        add("expansion_mrr", period, "", expansion, "cents")
        add("contraction_mrr", period, "", contraction, "cents")
        add("churned_mrr", period, "", churned, "cents")
        add("active_customers", period, "", len(now), "count")
        add("mrr_churn_rate", period, "", mrr_churn, "bp")
        add("customer_churn_rate", period, "", customer_churn, "bp")
        add("top_customer_concentration", period, "", top1, "bp")
        add("top3_concentration", period, "", top3, "bp")
        add("top5_concentration", period, "", top5, "bp")
        previous = snap

    # ----- S10 E0: MRR growth, complete months only (Arnav, 2 Dec 2026: "Complete months only") ---
    # Each complete month's MRR against the complete month before, as a share in bp (half away from
    # zero); unavailable when the month before had no MRR. The month under way never gets one.
    mrr_growth = {}
    for index in range(1, len(complete)):
        before = snapshots[complete[index - 1]]["total"]
        change = snapshots[complete[index]]["total"] - before
        mrr_growth[complete[index]] = div_round(change * 10000, before) if before != 0 else None
        add("mrr_growth", complete[index], "", mrr_growth[complete[index]], "bp")

    # ----- section 8: possible duplicates --------------------------------------
    candidates = []
    for txn in txn_list:
        if txn["is_setup"] or not txn["counterparty"]:
            continue
        if not txn["has_bank"] and not txn["has_card"]:
            continue
        amount = 0
        for line in txn["lines"]:
            if accounts[line["account_id"]]["class"] in ("cash", "card"):
                amount += line["amount"]
        candidates.append({"id": txn["id"], "date": txn["date"],
                           "counterparty": txn["counterparty"], "amount": amount})
    duplicate_pairs = []
    near_misses = []
    for position, later in enumerate(candidates):
        nearest = None
        for earlier in candidates[0:position]:
            if earlier["counterparty"] != later["counterparty"]:
                continue
            if earlier["amount"] != later["amount"]:
                continue
            gap = days_between(earlier["date"], later["date"])
            if gap <= DUPLICATE_WINDOW_DAYS:
                nearest = earlier  # candidates are in date order, so the last match is the nearest
            elif gap <= DUPLICATE_WINDOW_DAYS + 4:
                near_misses.append((earlier, later, gap))
        if nearest is not None:
            duplicate_pairs.append((nearest, later, days_between(nearest["date"], later["date"])))
    add("possible_duplicate_pairs", "as-of", "", len(duplicate_pairs), "count")
    for earlier, later, gap in duplicate_pairs:
        add("possible_duplicate:" + later["id"], "as-of", "", abs(later["amount"]), "cents")

    # ----- section 14: possible double refunds ------------------------------------
    # A bank payment out of exactly a Stripe refund's amount, at most 10 days before or after it,
    # repeats the refund (Stripe already took it out of a payout). Each refund takes the nearest
    # payment (then the earlier date, then the lower ID) that no earlier refund took.
    refund_payments = []
    for txn in txn_list:
        if txn["is_setup"] or not txn["has_bank"]:
            continue
        moved = 0
        for line in txn["lines"]:
            if accounts[line["account_id"]]["is_bank"]:
                moved += line["amount"]
        if moved < 0:
            refund_payments.append({"id": txn["id"], "date": txn["date"], "out": -moved})
    taken = set()
    double_refunds = []
    for refund in load_refunds():
        best = None
        for payment in refund_payments:
            if payment["id"] in taken or payment["out"] != refund["amount"]:
                continue
            gap = abs(days_between(refund["date"], payment["date"]))
            if gap > DUPLICATE_WINDOW_DAYS:
                continue
            key = (gap, payment["date"], int(payment["id"]))
            if best is None or key < best[0]:
                best = (key, payment)
        if best is not None:
            taken.add(best[1]["id"])
            double_refunds.append((refund, best[1]))
    add("possible_double_refund_pairs", "as-of", "", len(double_refunds), "count")
    for refund, payment in double_refunds:
        add("possible_double_refund:" + refund["id"], "as-of", "", refund["amount"], "cents")

    # ----- section 9: uncategorised ----------------------------------------------
    uncategorised = {}
    for month in complete:
        flow = flows[month]
        count = flow["uncategorised_count"]
        total = flow["txn_count"]
        share = div_round(count * 10000, total) if total > 0 else 0
        flag = 1 if count * 10 > total else 0
        uncategorised[month] = {"count": count, "total": total, "share": share, "flag": flag}
        add("uncategorised_share", month, "", share, "bp")
        add("uncategorised_flag", month, "", flag, "flag")

    # ----- ground-rule counts -------------------------------------------------------
    add("opening_balance_entries", "as-of", "", len(setup_entries), "count")
    add("non_usd_ledger_lines", "as-of", "", len(non_usd_lines), "count")
    add("non_usd_stripe_invoices", "as-of", "", len(non_usd_invoices), "count")
    add("test_mode_records", "as-of", "", test_mode_records_left_out(), "count")

    # ----- section 10: current runway -------------------------------------------------
    runway_months = complete[-6:]
    runway_sum = 0
    for month in runway_months:
        runway_sum += burns[month]["net_cash_burn"]
    runway_average = div_round(runway_sum, len(runway_months))
    if runway_average <= 0:
        current_runway = None
    elif available_cash <= 0:
        current_runway = 0
    else:
        current_runway = (available_cash * 100) // runway_average
    add("current_runway_average_net_cash_burn", "as-of", "", runway_average, "cents")
    add("current_runway_months", "as-of", "", current_runway, "months_x100")
    # S10 E0: the runway chart's danger line, three months of that average; none when not burning cash.
    runway_danger = 3 * runway_average if runway_average > 0 else None
    add("runway_danger_cash", "as-of", "", runway_danger, "cents")

    # ----- section 11: six complete months first (ADR-0101) --------------------------------------
    # Under 6 complete months there is no forecast at all. The practice company has 24, so the rest of
    # this key is written for a company with a forecast; a shorter one stops here rather than guess.
    if n_months < 6:
        raise SystemExit("rules.md section 11: under 6 complete months there is no forecast")
    add("forecast_status:ready", "as-of", "", 1, "flag")

    # ----- section 11: growth windows ---------------------------------------------------
    def changes_for(months, figure):
        table = []
        for i in range(1, len(months)):
            earlier = pnl[months[i - 1]][figure]
            later = pnl[months[i]][figure]
            if earlier > 0:
                rate = div_round((later - earlier) * 1000000, earlier)
            else:
                rate = None
            table.append((months[i - 1], months[i], earlier, later, rate))
        return table

    def window_rate(width, figure):
        if width == "full":
            if n_months < 2:
                return None
            months = complete
        elif width == "last12":
            # The changes into the 12 latest complete months: 13 months, or every month there is.
            if n_months < 2:
                return None
            months = complete[-13:]
        else:
            if n_months < width:
                return None
            months = complete[-width:]
        usable = []
        for change in changes_for(months, figure):
            if change[4] is not None:
                usable.append(change[4])
        if not usable:
            return None
        return div_round(sum(usable), len(usable))

    windows = {}
    for label, width in [("3m", 3), ("6m", 6), ("last12", "last12"), ("full", "full")]:
        windows[label] = {
            "revenue": window_rate(width, "income"),
            "cost": window_rate(width, "gross_burn"),
        }
        add("growth_revenue_window:" + label, "as-of", "", windows[label]["revenue"], "ppm")
        add("growth_cost_window:" + label, "as-of", "", windows[label]["cost"], "ppm")

    def base_window(kind):
        # The last 12 changes (ADR-0111).
        return "last12" if windows["last12"][kind] is not None else None

    # How many changes Base's window holds, skipped ones included: 12, or n - 1 with a shorter history.
    base_changes = 12 if n_months - 1 > 12 else n_months - 1
    add("growth_base_changes", "as-of", "", base_changes, "count")

    base_rates = {}
    for kind in ["revenue", "cost"]:
        label = base_window(kind)
        base_rates[kind] = windows[label][kind] if label is not None else 0

    # Worst and Best (Cash-Flow Projection Logic Spec section 8; polish item 15, agreed with Anshuman
    # 2 Dec 2026): the lowest or highest single month's change in the 6 latest complete months, each
    # against the month before (5 changes with exactly 6 months). Fewer than 2 usable changes: Base's
    # rate, "range_unavailable". A month on the wrong side of Base: Base's rate, "set_to_base".
    def scenario_changes(figure):
        out = []
        for i in range(max(1, n_months - 6), n_months):
            earlier = pnl[complete[i - 1]][figure]
            later = pnl[complete[i]][figure]
            if earlier > 0:
                out.append((complete[i], div_round((later - earlier) * 1000000, earlier)))
        return out

    def bound_rate(kind, want):
        changes = scenario_changes("income" if kind == "revenue" else "gross_burn")
        base_rate = base_rates[kind]
        if len(changes) < 2:
            return base_rate, None, "range_unavailable"
        chosen = changes[0]
        for change in changes:
            if want == "highest" and change[1] > chosen[1]:
                chosen = change
            elif want == "lowest" and change[1] < chosen[1]:
                chosen = change
        if (want == "highest" and chosen[1] < base_rate) or (want == "lowest" and chosen[1] > base_rate):
            return base_rate, None, "set_to_base"
        return chosen[1], chosen[0], None

    wants = {
        "best": {"revenue": "highest", "cost": "lowest"},
        "worst": {"revenue": "lowest", "cost": "highest"},
    }
    scenario_rates = {}
    scenario_sources = {}  # for the worked page: where each scenario's rate came from
    for scenario in SCENARIOS:
        rates = {}
        sources = {}
        described = {}
        for kind in ["revenue", "cost"]:
            if scenario == "base":
                rates[kind] = base_rates[kind]
                described[kind] = (base_window(kind) or "none (0%)") + " window"
            else:
                rates[kind], month, bound = bound_rate(kind, wants[scenario][kind])
                sources[kind] = (month, bound)
                described[kind] = ("the change into " + month) if month else (bound + ": Base's rate")
        scenario_rates[scenario] = rates
        scenario_sources[scenario] = described
        add("growth_revenue_raw", "as-of", scenario, rates["revenue"], "ppm")
        add("growth_cost_raw", "as-of", scenario, rates["cost"], "ppm")
        for kind in ["revenue", "cost"] if scenario != "base" else []:
            month, bound = sources[kind]
            add("growth_" + kind + "_month", "as-of", scenario, yyyymm(month) if month else None, "yyyymm")
            if bound is not None:
                add("growth_" + kind + "_bound:" + bound, "as-of", scenario, 1, "flag")
        # Over-cap flag (ADR-0101): the raw rate beyond 20% either way, saved only when it is.
        for kind in ["revenue", "cost"]:
            if abs(rates[kind]) > CAP_FIRST_YEAR_PPM:
                add("growth_" + kind + "_over_cap", "as-of", scenario, 1, "flag")

    # ----- section 11: starting values (ADR-0101 D2: the last complete month) ------------------
    start_months = complete[-1:]
    sum_revenue = 0
    sum_burn = 0
    sum_financing = 0
    for month in start_months:
        sum_revenue += burns[month]["cash_revenue"]
        sum_burn += burns[month]["cash_burn"]
        sum_financing += burns[month]["financing_outflows"]
    start_revenue = div_round(sum_revenue, len(start_months))
    start_burn = div_round(sum_burn, len(start_months))
    financing_in_baseline = div_round(sum_financing, len(start_months))
    add("forecast_start_cash_revenue", "as-of", "", start_revenue, "cents")
    add("forecast_start_cash_burn", "as-of", "", start_burn, "cents")
    add("financing_in_baseline", "as-of", "", financing_in_baseline, "cents")

    # ----- section 11: the roll forward -----------------------------------------------------
    first_forecast_month = next_month(last_complete)
    under_way = bool(current_month) and current_month == first_forecast_month
    forecasts = {}
    outcomes = {}
    for scenario in SCENARIOS:
        series = []
        revenue = start_revenue
        burn = start_burn
        cash = available_cash
        month = last_complete
        for k in range(1, FORECAST_MONTHS + 1):
            month = next_month(month)
            cap = CAP_FIRST_YEAR_PPM if k <= 12 else CAP_SECOND_YEAR_PPM
            used = {}
            capped = {}
            for kind in ["revenue", "cost"]:
                raw = scenario_rates[scenario][kind]
                rate = raw
                if rate > cap:
                    rate = cap
                if rate < -cap:
                    rate = -cap
                used[kind] = rate
                capped[kind] = 1 if rate != raw else 0
            # R(k) = R(k-1) x (1 + rate), the product rounded to the cent (half away from zero).
            # Rounding only the change, then adding it, differs at a half-cent when the figure
            # and the rate have opposite signs (12,345 x 0.9 = 11,110.5 must give 11,111).
            revenue = div_round(revenue * (1000000 + used["revenue"]), 1000000)
            burn = div_round(burn * (1000000 + used["cost"]), 1000000)
            net = burn - revenue
            taken = net
            if k == 1 and under_way:
                days = days_in_month(month)
                day = int(as_of[8:10])
                taken = div_round(net * (days - day), days)
            cash = cash - taken
            series.append({"k": k, "month": month, "revenue": revenue, "burn": burn, "net": net,
                           "taken": taken, "cash": cash, "used": used, "capped": capped, "cap": cap})
            add("forecast_cash_revenue", month, scenario, revenue, "cents")
            add("forecast_cash_burn", month, scenario, burn, "cents")
            add("forecast_net_burn", month, scenario, net, "cents")
            add("forecast_ending_cash", month, scenario, cash, "cents")
            add("forecast_revenue_rate_used", month, scenario, used["revenue"], "ppm")
            add("forecast_cost_rate_used", month, scenario, used["cost"], "ppm")
            add("forecast_revenue_capped", month, scenario, capped["revenue"], "flag")
            add("forecast_cost_capped", month, scenario, capped["cost"], "flag")
        forecasts[scenario] = series

        run_out = None
        lowest = None
        positive = None
        for point in series:
            if run_out is None and point["cash"] <= 0:
                run_out = point
            if lowest is None or point["cash"] < lowest["cash"]:
                lowest = point
            if positive is None and point["net"] < 0:
                positive = point
        if available_cash <= 0:
            status = "out_of_cash_now"
            run_out = None
        elif run_out is not None:
            status = "runs_out"
        elif positive is not None:
            # Cash never reaches zero and net burn turns negative (ADR-0101, Spec section 5).
            status = "cash_flow_positive"
        else:
            status = "more_than_24_months"
        outcomes[scenario] = {"status": status, "run_out": run_out, "lowest": lowest, "positive": positive}
        add("projected_runway_status:" + status, "as-of", scenario, 1, "flag")
        add("projected_runway_month", "as-of", scenario,
            yyyymm(run_out["month"]) if run_out else None, "yyyymm")
        add("projected_runway_months_from_now", "as-of", scenario,
            run_out["k"] if run_out else None, "count")
        add("lowest_projected_balance", "as-of", scenario, lowest["cash"], "cents")
        add("lowest_projected_balance_month", "as-of", scenario, yyyymm(lowest["month"]), "yyyymm")
        add("cash_flow_positive_month", "as-of", scenario,
            yyyymm(positive["month"]) if positive else None, "yyyymm")

    # ----- S10 E0: each forecast month's confidence (rules.md section 11) --------------------------
    # One flag per forecast month, the same for every case: lower confidence from forecast month 13 on.
    lower_confidence = {}
    for point in forecasts["base"]:
        lower_confidence[point["month"]] = 1 if point["k"] > 12 else 0
        add("forecast_lower_confidence", point["month"], "", lower_confidence[point["month"]], "flag")

    # ----- section 12: our number against theirs ------------------------------------------------
    revenue_checks = {}
    for month in complete:
        mrr = snapshots[month]["total"]
        income = pnl[month]["income"]
        yearly_invoiced = False
        one_off_invoiced = False
        for line in stripe_lines:
            if line["invoice_month"] != month:
                continue
            if line["currency"] != "usd" or line["invoice_currency"] != "usd":
                continue
            if line["is_recurring"] and line["interval"] == "year":
                yearly_invoiced = True
            if not line["is_recurring"]:
                one_off_invoiced = True
        if mrr == 0:
            gap = None
            warn = 0
        else:
            gap = abs(income - mrr)
            warn = 1 if gap * 10 > mrr else 0
        reason = ""
        if warn:
            if yearly_invoiced:
                reason = "annual plan"
            elif one_off_invoiced:
                reason = "one-off charges"
            else:
                reason = "timing"
            add("revenue_check_reason:" + reason, month, "", 1, "flag")
        revenue_checks[month] = {"income": income, "mrr": mrr, "gap": gap, "warn": warn, "reason": reason}
        add("revenue_check_gap", month, "", gap, "cents")
        add("revenue_check_warn", month, "", warn, "flag")

    stripe_style_mrr = 0
    for sub in subscriptions:
        if sub["currency"].lower() != "usd":
            continue
        if sub["status"] not in ("active", "past_due"):
            continue
        months = months_in_interval(sub["interval"], sub["interval_count"])
        if months == 0:
            continue
        stripe_style_mrr += div_round(sub["price_cents"] * sub["quantity"], months)
    add("stripe_style_mrr", "as-of", "", stripe_style_mrr, "cents")

    # Every cent of the gap, per subscription, with its reason (S8.6.1). The parts are worked on their
    # own here and must add up to the whole gap, which is checked.
    as_of_mrr = mrr_snapshot(as_of)
    gap_parts = 0
    for sub in subscriptions:
        if sub["currency"].lower() != "usd":
            continue
        months = months_in_interval(sub["interval"], sub["interval_count"])
        counted = sub["status"] in ("active", "past_due")
        theirs = div_round(sub["price_cents"] * sub["quantity"], months) if counted and months else 0
        ours = as_of_mrr["by_subscription"].get(sub["id"])
        parts = []
        if ours is None:
            parts.append(("no_invoice", theirs))
        elif not counted:
            parts.append(("ended", -ours["net"]))
        else:
            parts.append(("discount", ours["gross"] - ours["net"]))
            parts.append(("price", theirs - ours["gross"]))
        for reason, cents in parts:
            if cents == 0:
                continue
            gap_parts += cents
            add("stripe_mrr_gap_" + reason + ":stripe:subscription:" + sub["id"], "as-of", "", cents, "cents",
                customers.get(sub["customer_id"], sub["customer_id"]))
    stripe_mrr_gap = stripe_style_mrr - as_of_mrr["total"]
    if gap_parts != stripe_mrr_gap:
        raise AssertionError("the Stripe MRR gap's parts add to %d, not %d" % (gap_parts, stripe_mrr_gap))
    add("stripe_mrr_gap", "as-of", "", stripe_mrr_gap, "cents")

    # ----- section 13: data checks ------------------------------------------------------------------
    # Income and expense accounts start again from zero each financial year. A line that does so (its balance
    # is its own amount) can belong to any calendar month since the line before it; the year starts in the
    # month most of them can share, and only a fresh start that can share it is no break.
    yearly_types = ("Income", "Cost of Goods Sold", "Expense", "Other Income", "Other Expense")
    rollforward_breaks = 0
    fresh_starts = []
    for account_id in sorted(lines_by_account, key=int):
        running = 0
        previous = None
        for line in lines_by_account[account_id]:
            if line["balance"] != running + line["amount"]:
                rollforward_breaks += 1
                if (previous is not None and previous < line["month"] and line["balance"] == line["amount"]
                        and accounts[account_id]["type"] in yearly_types):
                    begins = set()
                    month = previous
                    while month < line["month"]:
                        month = next_month(month)
                        begins.add(int(month[5:7]))
                    fresh_starts.append(begins)
            running = line["balance"]
            previous = line["month"]
    if fresh_starts:
        rollforward_breaks -= max(sum(m in begins for begins in fresh_starts) for m in range(1, 13))
    # A side check that is not counted: each file's Beginning Balance should carry on from before.
    carried = {}
    for line in sorted(lines, key=lambda l: (l["date"], l["order"])):
        carried.setdefault(line["account_id"], []).append(line)
    for month, account_id, amount in beginnings:
        before = 0
        for line in carried.get(account_id, []):
            if line["month"] < month:
                before = line["balance"]
        if before != amount:
            notes.append("Beginning Balance of account %s in %s is %d, carried balance is %d"
                         % (account_id, month, amount, before))

    pnl_labels = [("Total Income", "income"), ("Total Cost of Goods Sold", "cogs"),
                  ("Total Expenses", "expenses"), ("Total Other Income", "other_income"),
                  ("Total Other Expenses", "other_expenses")]
    qb_pnl = load_report_totals("profit-and-loss", [label for label, _ in pnl_labels])
    qb_bs = load_report_totals("balance-sheet", ["Total Bank Accounts"])
    pnl_mismatches = 0
    cash_mismatches = 0
    for month in complete:
        for label, figure in pnl_labels:
            if month not in qb_pnl or qb_pnl[month][label] != pnl[month][figure]:
                pnl_mismatches += 1
                notes.append("P&L tie-out differs: %s %s" % (month, label))
        if month not in qb_bs or qb_bs[month]["Total Bank Accounts"] != cash_month_end[month]:
            cash_mismatches += 1
            notes.append("balance-sheet cash tie-out differs: %s" % month)
    add("rollforward_breaks", "as-of", "", rollforward_breaks, "count")
    add("pnl_tieout_mismatches", "as-of", "", pnl_mismatches, "count")
    add("cash_tieout_mismatches", "as-of", "", cash_mismatches, "count")

    # ----- section 15: insight facts (S8.8.4) -----------------------------------------------------------------
    def share_bp(change, before):
        if before == 0:
            return None
        return div_round(change * 10000, abs(before))

    def id_order(key):
        # The engine orders IDs by length, then character by character.
        return (len(key), key)

    def ranked_changes(before, now):
        moved = []
        for key in set(before) | set(now):
            change = now.get(key, 0) - before.get(key, 0)
            if change != 0:
                moved.append((key, before.get(key, 0), now.get(key, 0), change))
        moved.sort(key=lambda m: (-abs(m[3]), id_order(m[0])))
        return moved

    def vendor_figures(month):
        out = {}
        for key, value in by_vendor[month].items():
            if key != "none":
                out[key] = value
        return out

    def customer_figures(period):
        out = {}
        for key, value in snapshots[period]["by_customer"].items():
            out["stripe:customer:" + key] = value
        return out

    def plan_figures(period):
        out = {}
        for key, value in snapshots[period]["by_plan"].items():
            out["stripe:product:" + key] = value
        return out

    def customer_label(key):
        return customers[key[len("stripe:customer:"):]]

    def vendor_label(key):
        return labels["expense_by_vendor:" + key]

    def plan_label(key):
        return products[key[len("stripe:product:"):]]

    insight_months = {}
    if n_months >= 2:
        insight_months["spending"] = (last_complete, complete[-2], False)
    if current_month:
        insight_months["revenue"] = (current_month, last_complete, True)
    elif n_months >= 2:
        insight_months["revenue"] = (last_complete, complete[-2], False)

    for area in ["spending", "revenue"]:
        if area not in insight_months:
            continue
        period, before_period, in_flight = insight_months[area]
        if area == "spending":
            total = pnl[period]["gross_burn"]
            before_total = pnl[before_period]["gross_burn"]
            movers = ranked_changes(vendor_figures(before_period), vendor_figures(period))
            label_of = vendor_label
        else:
            total = snapshots[period]["total"]
            before_total = snapshots[before_period]["total"]
            movers = ranked_changes(customer_figures(before_period), customer_figures(period))
            label_of = customer_label
        prefix = "insight_" + area
        add(prefix + "_total", period, "", total, "cents")
        add(prefix + "_previous_total", before_period, "", before_total, "cents")
        add(prefix + "_change", period, "", total - before_total, "cents")
        add(prefix + "_change_bp", period, "", share_bp(total - before_total, before_total), "bp")
        add(prefix + "_in_flight", period, "", 1 if in_flight else 0, "flag")
        for rank, (key, before, now, change) in enumerate(movers[0:4], start=1):
            label = label_of(key)
            add(prefix + "_mover:" + key, period, "", change, "cents", label)
            add(prefix + "_mover_rank:" + key, period, "", rank, "count", label)
            add(prefix + "_mover_bp:" + key, period, "", share_bp(change, before), "bp", label)
            add(prefix + "_mover_previous:" + key, period, "", before, "cents", label)
            add(prefix + "_mover_current:" + key, period, "", now, "cents", label)

    # ----- section 16: good-news facts (S8.8.5) ------------------------------------------------------------
    def save_ranked(kind, period, items, label_of, with_share):
        # items: (key, amount, before); ranked by amount, largest first, ties by ID.
        items.sort(key=lambda item: (-item[1], id_order(item[0])))
        for rank, (key, amount, before) in enumerate(items, start=1):
            label = label_of(key)
            add("good_news_" + kind + ":" + key, period, "", amount, "cents", label)
            add("good_news_" + kind + "_rank:" + key, period, "", rank, "count", label)
            if with_share:
                add("good_news_" + kind + "_bp:" + key, period, "", share_bp(amount, before), "bp", label)

    if "revenue" in insight_months:
        period, before_period, _ = insight_months["revenue"]
        growing = []
        for key, before, now, change in ranked_changes(plan_figures(before_period), plan_figures(period)):
            if change > 0:
                growing.append((key, change, before))
        save_ranked("plan_growing", period, growing, plan_label, True)

    if "spending" in insight_months:
        period, before_period, _ = insight_months["spending"]
        falling = []
        for key, before, now, change in ranked_changes(vendor_figures(before_period), vendor_figures(period)):
            if change < 0:
                falling.append((key, -change, before))
        save_ranked("cost_falling", period, falling, vendor_label, True)

    forward = {}
    for line in stripe_lines:
        if line["invoice_month"] != last_complete or line["invoice_status"] != "paid":
            continue
        if line["currency"] != "usd" or line["invoice_currency"] != "usd":
            continue
        if not line["is_recurring"] or line["interval"] != "year":
            continue
        months = months_in_interval(line["interval"], line["interval_count"])
        key = "stripe:customer:" + line["customer_id"]
        forward[key] = forward.get(key, 0) + line["net"] - div_round(line["net"], months)
    brought = []
    for key, amount in forward.items():
        if amount > 0:
            brought.append((key, amount, 0))
    save_ranked("annual_cash_forward", last_complete, brought, customer_label, False)

    # ----- section 17: AI and cloud spend (S8.8.6) ---------------------------------------------------------
    ai_names = ["openai", "anthropic", "mistral", "cohere", "hugging face", "replicate", "perplexity",
                "elevenlabs"]
    cloud_names = ["aws", "amazon web services", "google cloud", "gcp", "azure", "vercel", "cloudflare",
                   "supabase", "digitalocean", "heroku", "netlify", "cloudstack", "hosting"]

    def spend_group(name):
        words = " " + " ".join(re.sub(r"[^a-z0-9]", " ", name.lower()).split()) + " "
        for term in ai_names:
            if " " + term + " " in words:
                return "ai"
        for term in cloud_names:
            if " " + term + " " in words:
                return "cloud"
        return None

    for month in complete:
        month_total = 0
        for key in sorted(by_vendor[month]):
            if key == "none" or by_vendor[month][key] == 0:
                continue
            group = spend_group(vendor_label(key))
            if group is None:
                continue
            month_total += by_vendor[month][key]
            add(group + "_spend:" + key, month, "", by_vendor[month][key], "cents", vendor_label(key))
        add("ai_cloud_spend_total", month, "", month_total, "cents")

    # ----- section 18: the track record (S8.8.1) --------------------------------------------------------------
    # Each call is Base worked out again from scratch as of the last day of a past month: the months up to
    # it, and its month-end cash. Its projected cash is the third forecast month's ending cash.
    def replay_rate(months, figure, width):
        if width == "full":
            if len(months) < 2:
                return None
            used = months
        elif width == "last12":
            if len(months) < 2:
                return None
            used = months[-13:]
        else:
            if len(months) < width:
                return None
            used = months[-width:]
        rates = []
        for i in range(1, len(used)):
            earlier = pnl[used[i - 1]][figure]
            if earlier > 0:
                rates.append(div_round((pnl[used[i]][figure] - earlier) * 1000000, earlier))
        if not rates:
            return None
        return div_round(sum(rates), len(rates))

    def replay_base_rate(months, figure):
        # Base: the last 12 changes (ADR-0111).
        rate = replay_rate(months, figure, "last12")
        return rate if rate is not None else 0

    def replay_cash(months, cash, horizon):
        # Starting values: the last complete month (ADR-0101 D2).
        start = months[-1:]
        revenue = div_round(sum(burns[m]["cash_revenue"] for m in start), len(start))
        burn = div_round(sum(burns[m]["cash_burn"] for m in start), len(start))
        revenue_rate = replay_base_rate(months, "income")
        cost_rate = replay_base_rate(months, "gross_burn")
        for k in range(1, horizon + 1):
            cap = CAP_FIRST_YEAR_PPM if k <= 12 else CAP_SECOND_YEAR_PPM
            used_revenue = max(-cap, min(cap, revenue_rate))
            used_cost = max(-cap, min(cap, cost_rate))
            revenue = div_round(revenue * (1000000 + used_revenue), 1000000)
            burn = div_round(burn * (1000000 + used_cost), 1000000)
            cash = cash - (burn - revenue)
        return cash

    track_calls = 0
    track_hits = 0
    for i in range(n_months):
        if i + 3 >= n_months:
            break
        # No forecast as of a month with fewer than 6 complete months up to it (section 18, ADR-0101).
        if i + 1 < 6:
            continue
        month = complete[i]
        target = complete[i + 3]
        if cash_month_end[month] is None or cash_month_end[target] is None:
            continue
        projected = replay_cash(complete[0:i + 1], cash_month_end[month], 3)
        actual = cash_month_end[target]
        hit = 1 if abs(projected - actual) * 10 <= abs(actual) else 0
        track_calls += 1
        track_hits += hit
        add("track_record_projected_cash", month, "", projected, "cents")
        add("track_record_actual_cash", month, "", actual, "cents")
        add("track_record_hit", month, "", hit, "flag")
    add("track_record_calls", "as-of", "", track_calls, "count")
    add("track_record_hits", "as-of", "", track_hits, "count")
    notes.append("track record: %d hits of %d calls (cash 3 months on, within 10%%)" % (track_hits, track_calls))

    # ----- write the CSV ---------------------------------------------------------------------------------
    rows.sort(key=lambda r: (r[0], r[1], r[2]))
    seen = set()
    for row in rows:
        key = (row[0], row[1], row[2])
        if key in seen:
            raise AssertionError("two rows for %r" % (key,))
        seen.add(key)
    buffer = io.StringIO()
    writer = csv.writer(buffer, lineterminator="\n")
    writer.writerow(["metric", "period", "scenario", "value", "unit", "label"])
    for row in rows:
        writer.writerow(row)
    with open(OUT_CSV, "w", encoding="utf-8", newline="\n") as handle:
        handle.write(buffer.getvalue())

    # ----- write the worked tables ---------------------------------------------------------------------------
    md = []
    w = md.append

    def table(header, body):
        w("| " + " | ".join(header) + " |")
        w("|" + "|".join(["---"] * len(header)) + "|")
        for line in body:
            w("| " + " | ".join(line) + " |")
        w("")

    w("# Answer key: the worked numbers")
    w("")
    w("Back to the [data index](README.md) · file format in [`answer-key-format.md`](answer-key-format.md) · the rules are in [`docs/engine/rules.md`](../engine/rules.md).")
    w("")
    w("**Awaiting owner sign-off (S5.4.5)**")
    w("")
    w("This file shows, in worked tables, how the figures in [`answer-key.csv`](answer-key.csv) were reached for the practice company. Both files are generated by a program: run `pnpm fixtures:answer-key` (which runs `python scripts/fixtures/answer-key/build_answer_key.py`). Do not edit either by hand.")
    w("")
    w("The program reads only the raw Stripe-shaped and QuickBooks-shaped files in `fixtures/practice-company/`. It shares no code with the engine and never reads the engine's cleaned copy of the data, so when the two agree to the cent the agreement means something.")
    w("")
    w("- As-of date: **%s**. The current, incomplete month is %s." % (as_of, current_month or "none"))
    w("- Complete months: **%d** (%s to %s)." % (n_months, complete[0], last_complete))
    w("- Rows in the CSV: **%d**." % len(rows))
    w("")

    w("## The rules in plain English")
    w("")
    w("The exact wording is in [`../engine/rules.md`](../engine/rules.md). In short:")
    w("")
    w("- Money is whole cents. Divisions round half away from zero. Runway in months is the one exception: it is rounded down.")
    w("- Only complete months feed a monthly figure. US dollars only: rows in another currency are flagged and left out.")
    w("- **Cash** is the bank accounts only. Credit cards and loans are never cash.")
    w("- **Gross Burn** is the month's cost of goods sold plus expenses, as the books record them.")
    w("- **Cash Burn** is money that really left: operating payments and card purchases, loan and owner payments, and equipment bought (investing). Paying the card bill is not counted again.")
    w("- **Cash Revenue** is operating money that came into the bank, plus equipment sold. **Operating Net Burn** is operating money out less operating money in, with financing and investing left out (ADR-0102). **Net Cash Burn** is Cash Burn less Cash Revenue.")
    w("- **MRR** is a snapshot on the last day of the month: each live subscription's recurring invoice line, after discounts, with yearly plans divided by 12. **ARR** is 12 times MRR.")
    w("- **Current runway** is cash today divided by the average Net Cash Burn of the six latest complete months.")
    w("- **The forecast** needs 6 complete months. It starts from the last complete month's Cash Revenue and Cash Burn and rolls forward 24 months, growing revenue and cost by month-over-month rates. Rates are capped at 20% a month in year one and 10% in year two. Base uses the mean of the last 12 changes, or of every change with fewer than 13 complete months (ADR-0111); Best takes the highest single month's revenue change and the lowest cost change in the 6 latest complete months; Worst the reverse (ADR-0101; Cash-Flow Projection Logic Spec).")
    w("- **Projected runway** is the first forecast month whose ending cash is zero or below.")
    w("- **Checks**: look-alike payments within 10 days, months with more than 10% of transactions uncategorised, months where booked income is more than 10% away from MRR, and tie-outs against QuickBooks' own reports.")
    w("")

    # MRR by customer
    w("## MRR by customer")
    w("")
    w("The three latest complete months (snapshot on the last day) and the current month to date (snapshot on %s)." % as_of)
    w("")
    mrr_periods = complete[-3:]
    if current_month:
        mrr_periods = mrr_periods + [current_month]
    customer_ids = []
    for period in mrr_periods:
        for key in snapshots[period]["by_customer"]:
            if key not in customer_ids:
                customer_ids.append(key)
    customer_ids.sort(key=lambda key: customers[key])
    header = ["Customer"]
    for period in mrr_periods:
        header.append(period + (" (to date)" if period == current_month else ""))
    body = []
    for key in customer_ids:
        line = [customers[key]]
        for period in mrr_periods:
            line.append(dollars(snapshots[period]["by_customer"].get(key, 0)))
        body.append(line)
    body.append(["**Total MRR**"] + ["**" + dollars(snapshots[p]["total"]) + "**" for p in mrr_periods])
    body.append(["ARR (12 × MRR)"] + [dollars(12 * snapshots[p]["total"]) for p in mrr_periods])
    body.append(["Customers with MRR"] + [str(bridges[p]["active"]) for p in mrr_periods])
    body.append(["New MRR"] + [dollars(bridges[p]["new"]) for p in mrr_periods])
    body.append(["Expansion"] + [dollars(bridges[p]["expansion"]) for p in mrr_periods])
    body.append(["Contraction"] + [dollars(bridges[p]["contraction"]) for p in mrr_periods])
    body.append(["Churned MRR"] + [dollars(bridges[p]["churned"]) for p in mrr_periods])
    body.append(["MRR churn rate"] + [percent_from_bp(bridges[p]["mrr_churn"]) for p in mrr_periods])
    body.append(["Customer churn rate"] + [percent_from_bp(bridges[p]["customer_churn"]) for p in mrr_periods])
    table(header, body)
    w("MRR at every month-end:")
    w("")
    table(["Month", "MRR", "Booked income", "Month-end cash"],
          [[m, dollars(snapshots[m]["total"]), dollars(pnl[m]["income"]), dollars(cash_month_end[m])]
           for m in complete])

    # Burns
    w("## The four burns")
    w("")
    w("The three latest complete months, with the pieces each burn is built from.")
    w("")
    burn_months = complete[-3:]
    body = []

    def burn_row(label, getter):
        body.append([label] + [dollars(getter(m)) for m in burn_months])

    burn_row("Cost of goods sold", lambda m: pnl[m]["cogs"])
    burn_row("Expenses", lambda m: pnl[m]["expenses"])
    burn_row("**Gross Burn** (COGS + expenses)", lambda m: pnl[m]["gross_burn"])
    burn_row("Operating money out of the bank", lambda m: flows[m]["bank_out"]["operating"])
    burn_row("Operating card purchases", lambda m: flows[m]["card_purchases"]["operating"])
    burn_row("Operating cash outflows", lambda m: burns[m]["operating_cash_outflows"])
    burn_row("Financing outflows", lambda m: burns[m]["financing_outflows"])
    burn_row("Investing outflows (equipment bought)", lambda m: burns[m]["investing_outflows"])
    burn_row("**Cash Burn** (operating + financing + investing outflows)", lambda m: burns[m]["cash_burn"])
    burn_row("Investing inflows (equipment sold)", lambda m: burns[m]["investing_inflows"])
    burn_row("Cash Revenue (operating + investing inflows)", lambda m: burns[m]["cash_revenue"])
    burn_row("**Operating Net Burn** (operating outflows − inflows)", lambda m: burns[m]["operating_net_burn"])
    burn_row("**Net Cash Burn** (Cash Burn − Cash Revenue)", lambda m: burns[m]["net_cash_burn"])
    burn_row("Financing inflows (left out of every burn)", lambda m: burns[m]["financing_inflows"])
    burn_row("Card payments (left out of every burn)", lambda m: burns[m]["card_payments"])
    table(["Piece"] + burn_months, body)

    # Runway
    w("## Current runway")
    w("")
    table(["Month", "Net Cash Burn"],
          [[m, dollars(burns[m]["net_cash_burn"])] for m in runway_months]
          + [["Total", dollars(runway_sum)],
             ["**Average** (total ÷ %d)" % len(runway_months), "**" + dollars(runway_average) + "**"]])
    w("- Available cash on %s: **%s**." % (as_of, dollars(available_cash)))
    if current_runway is None:
        w("- The average is zero or below: not burning cash, so there is no runway figure.")
    else:
        w("- Current runway = %s ÷ %s = **%d.%02d months** (rounded down to two decimals)."
          % (dollars(available_cash), dollars(runway_average), current_runway // 100, current_runway % 100))
    if runway_danger is None:
        w("- The runway danger line: none, because the company is not burning cash.")
    else:
        w("- The runway danger line = 3 × %s = **%s** (three months of the average)."
          % (dollars(runway_average), dollars(runway_danger)))
    w("")

    w("## MRR growth")
    w("")
    w("Each complete month's MRR against the month before; the month under way has none.")
    w("")
    table(["Month", "MRR", "Month before", "Growth"],
          [[m, dollars(snapshots[m]["total"]), dollars(snapshots[complete[i]]["total"]),
            percent_from_bp(mrr_growth[m])]
           for i, m in enumerate(complete[1:]) if i >= len(complete) - 7])
    w("- The six latest shown; every month from %s is in the CSV." % (complete[1] if len(complete) > 1 else "none"))
    w("")

    # Growth windows
    w("## Growth windows")
    w("")
    w("Revenue growth is measured on booked income, cost growth on Gross Burn. Each row is one month-over-month change; a window's rate is the mean of the changes inside it.")
    w("")
    income_changes = changes_for(complete, "income")
    cost_changes = changes_for(complete, "gross_burn")
    body = []
    for i in range(len(income_changes)):
        position_from_end = len(income_changes) - i
        inside = []
        if position_from_end <= 2 and n_months >= 3:
            inside.append("3m")
        if position_from_end <= 5 and n_months >= 6:
            inside.append("6m")
        if position_from_end <= 12:
            inside.append("last12")
        inside.append("full")
        body.append([income_changes[i][1], dollars(income_changes[i][3]), percent_from_ppm(income_changes[i][4]),
                     dollars(cost_changes[i][3]), percent_from_ppm(cost_changes[i][4]), ", ".join(inside)])
    table(["Month", "Income", "Change on month before", "Gross Burn", "Change on month before", "In windows"], body)
    table(["Window", "Revenue growth", "ppm", "Cost growth", "ppm"],
          [[label, percent_from_ppm(windows[label]["revenue"]),
            "unavailable" if windows[label]["revenue"] is None else str(windows[label]["revenue"]),
            percent_from_ppm(windows[label]["cost"]),
            "unavailable" if windows[label]["cost"] is None else str(windows[label]["cost"])]
           for label in ["3m", "6m", "last12", "full"]])
    w("Which rate each scenario uses (before caps). Base takes the mean of the last 12 changes; Worst and Best take the lowest"
      " or highest single month's change in the 6 latest complete months (Cash-Flow Projection Logic Spec,"
      " section 8):")
    w("")
    table(["Scenario", "Revenue from", "Revenue rate", "Cost from", "Cost rate"],
          [[scenario,
            scenario_sources[scenario]["revenue"],
            percent_from_ppm(scenario_rates[scenario]["revenue"]),
            scenario_sources[scenario]["cost"],
            percent_from_ppm(scenario_rates[scenario]["cost"])]
           for scenario in SCENARIOS])

    # Forecast
    w("## The forecast: first six months")
    w("")
    w("Starting values, the last complete month (%s): Cash Revenue **%s**, Cash Burn **%s** (of which financing payments %s). Starting cash: %s."
      % (start_months[-1], dollars(start_revenue), dollars(start_burn),
         dollars(financing_in_baseline), dollars(available_cash)))
    w("")
    if under_way:
        days = days_in_month(first_forecast_month)
        day = int(as_of[8:10])
        w("%s is already under way, so only the days still left (%d of %d) of its net burn are taken from cash."
          % (first_forecast_month, days - day, days))
        w("")
    for scenario in SCENARIOS:
        w("### %s" % scenario.capitalize())
        w("")
        body = []
        for point in forecasts[scenario][0:6]:
            body.append([
                point["month"],
                dollars(point["revenue"]),
                dollars(point["burn"]),
                dollars(point["net"]),
                dollars(point["taken"]),
                dollars(point["cash"]),
                percent_from_ppm(point["used"]["revenue"]),
                "yes" if point["capped"]["revenue"] else "no",
                percent_from_ppm(point["used"]["cost"]),
                "yes" if point["capped"]["cost"] else "no",
            ])
        table(["Month", "Cash revenue", "Cash burn", "Net burn (full month)", "Taken from cash",
               "Ending cash", "Revenue rate used", "Capped?", "Cost rate used", "Capped?"], body)

    w("## Projected runway")
    w("")
    body = []
    for scenario in SCENARIOS:
        outcome = outcomes[scenario]
        if outcome["status"] == "runs_out":
            headline = "runs out in %s (forecast month %d)" % (outcome["run_out"]["month"], outcome["run_out"]["k"])
        elif outcome["status"] == "out_of_cash_now":
            headline = "out of cash now"
        else:
            headline = "more than 24 months"
        body.append([scenario, headline, dollars(outcome["lowest"]["cash"]), outcome["lowest"]["month"],
                     outcome["positive"]["month"] if outcome["positive"] else "not within 24 months"])
    table(["Scenario", "Projected runway", "Lowest ending cash", "In month", "First cash-flow-positive month"], body)
    lower_months = [m for m in lower_confidence if lower_confidence[m] == 1]
    if lower_months:
        w("- Lower confidence: %s to %s (%d of the %d forecast months; %d complete months of history)."
          % (lower_months[0], lower_months[-1], len(lower_months), len(lower_confidence), n_months))
    w("")

    # Planted checks
    w("## The planted checks")
    w("")
    w("### Possible duplicates")
    w("")
    w("Same vendor, same amount, different transactions, at most %d days apart. Found: **%d**."
      % (DUPLICATE_WINDOW_DAYS, len(duplicate_pairs)))
    w("")
    if duplicate_pairs:
        table(["Vendor", "Amount", "Earlier", "Later", "Days apart"],
              [[vendors.get(later["counterparty"], ("", later["counterparty"]))[1], dollars(abs(later["amount"])),
                "%s (ID %s)" % (earlier["date"], earlier["id"]), "%s (ID %s)" % (later["date"], later["id"]),
                str(gap)] for earlier, later, gap in duplicate_pairs])
    if near_misses:
        w("Near misses (11 to 14 days apart, so not flagged):")
        w("")
        table(["Vendor", "Amount", "Earlier", "Later", "Days apart"],
              [[vendors.get(later["counterparty"], ("", later["counterparty"]))[1], dollars(abs(later["amount"])),
                "%s (ID %s)" % (earlier["date"], earlier["id"]), "%s (ID %s)" % (later["date"], later["id"]),
                str(gap)] for earlier, later, gap in near_misses])

    w("### Months over 10% uncategorised")
    w("")
    flagged = [m for m in complete if uncategorised[m]["flag"]]
    if flagged:
        table(["Month", "Uncategorised transactions", "All transactions", "Share"],
              [[m, str(uncategorised[m]["count"]), str(uncategorised[m]["total"]),
                percent_from_bp(uncategorised[m]["share"])] for m in flagged])
    else:
        w("None.")
        w("")

    w("### Months where the revenue check warns")
    w("")
    w("Booked income against MRR; a warning when the gap is strictly more than 10% of MRR.")
    w("")
    warned = [m for m in complete if revenue_checks[m]["warn"]]
    if warned:
        table(["Month", "Booked income", "MRR", "Gap", "Reason"],
              [[m, dollars(revenue_checks[m]["income"]), dollars(revenue_checks[m]["mrr"]),
                dollars(revenue_checks[m]["gap"]), revenue_checks[m]["reason"]] for m in warned])
    else:
        w("None.")
        w("")
    w("MRR the way Stripe counts it on %s (list prices, no discounts): %s, against our %s."
      % (as_of, dollars(stripe_style_mrr), dollars(snapshots[snapshot_periods[-1]]["total"])))
    w("")

    w("### Rows not in US dollars")
    w("")
    w("Ledger lines: **%d**. Stripe invoices: **%d**. All are left out of every sum."
      % (len(non_usd_lines), len(non_usd_invoices)))
    w("")
    if non_usd_lines:
        table(["Date", "Transaction ID", "Account", "Amount as written", "Currency", "Memo"],
              [[l["date"], l["txn_id"], accounts[l["account_id"]]["full_name"],
                "%d.%02d" % (abs(l["amount"]) // 100, abs(l["amount"]) % 100)
                if l["amount"] >= 0 else "-%d.%02d" % (abs(l["amount"]) // 100, abs(l["amount"]) % 100),
                l["currency"], l["memo"]] for l in non_usd_lines])
    if non_usd_invoices:
        w("Stripe invoices: " + ", ".join("`%s`" % i for i in non_usd_invoices) + ".")
        w("")

    w("### Opening balance entries")
    w("")
    w("Setup entries change account balances and count as nothing else. Found: **%d**." % len(setup_entries))
    w("")
    if setup_entries:
        table(["Date", "Transaction ID", "Bank movement"],
              [[date, txn_id, dollars(amount)] for txn_id, date, amount in setup_entries])

    w("### Tie-outs")
    w("")
    table(["Check", "Result"],
          [["Account roll-forward breaks (lines)", str(rollforward_breaks)],
           ["P&L tie-out mismatches (months × totals)", str(pnl_mismatches)],
           ["Balance-sheet cash tie-out mismatches (months)", str(cash_mismatches)],
           ["Cash identity (change in bank cash explained to the cent)", "holds in all %d months" % n_months]])

    w("## Disagreements resolved")
    w("")
    w("None yet.")

    with open(OUT_MD, "w", encoding="utf-8", newline="\n") as handle:
        handle.write("\n".join(md) + "\n")

    # ----- a short summary on the screen ---------------------------------------------------------------------
    out = []
    out.append("as-of %s, %d complete months, %d CSV rows" % (as_of, n_months, len(rows)))
    out.append("available cash %s" % dollars(available_cash))
    b = burns[last_complete]
    out.append("%s: gross burn %s, cash burn %s, operating net burn %s, net cash burn %s"
               % (last_complete, dollars(pnl[last_complete]["gross_burn"]), dollars(b["cash_burn"]),
                  dollars(b["operating_net_burn"]), dollars(b["net_cash_burn"])))
    out.append("MRR by month-end: " + ", ".join("%s %s" % (m, dollars(snapshots[m]["total"])) for m in snapshot_periods))
    out.append("runway average %s, months x100 %s" % (dollars(runway_average), current_runway))
    for label in ["3m", "6m", "last12", "full"]:
        out.append("window %s: revenue %s ppm, cost %s ppm" % (label, windows[label]["revenue"], windows[label]["cost"]))
    for scenario in SCENARIOS:
        outcome = outcomes[scenario]
        out.append("%s: %s %s, lowest %s in %s" % (
            scenario, outcome["status"], outcome["run_out"]["month"] if outcome["run_out"] else "-",
            dollars(outcome["lowest"]["cash"]), outcome["lowest"]["month"]))
    out.append("duplicates: %s" % [(e["id"], l["id"], g) for e, l, g in duplicate_pairs])
    out.append("uncategorised months: %s" % flagged)
    out.append("revenue check warns: %s" % [(m, revenue_checks[m]["reason"]) for m in warned])
    out.append("stripe-style MRR %s; coverage gaps %s" % (dollars(stripe_style_mrr), coverage_gaps))
    out.append("rollforward breaks %d, P&L mismatches %d, cash mismatches %d"
               % (rollforward_breaks, pnl_mismatches, cash_mismatches))
    for note in notes:
        out.append("NOTE: " + note)
    sys.stdout.write("\n".join(out) + "\n")


if __name__ == "__main__":
    main()
