"""S8.5.2 · List Northstar's broken QuickBooks amounts, independently of the engine.

Reads the QuickBooks export copy (`fixtures/northstar/source/quickbooks-transaction-detail-by-account.csv`)
and writes `fixtures/northstar/broken-amounts.csv`: every line whose Amount is not the change in its
account's running Balance (each account section starts from zero: the report covers all dates).

It shares no code with the engine or the fixture builder, so the Northstar tests can check the engine's
roll-forward check against it. Standard library only.

    python -I scripts/fixtures/northstar/find_broken_amounts.py
"""

import csv
from decimal import Decimal
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
SOURCE = ROOT / "fixtures" / "northstar" / "source" / "quickbooks-transaction-detail-by-account.csv"
OUT = ROOT / "fixtures" / "northstar" / "broken-amounts.csv"


def main() -> None:
    rows = list(csv.reader(open(SOURCE, encoding="utf-8")))
    section = None
    position = 0
    previous = Decimal(0)
    found = []
    for r in rows:
        first, date = r[0], r[1]
        if first and not date:
            section = None if first.startswith("Total") else first
            position = 0
            previous = Decimal(0)
            continue
        if section is None or not date or date == "Transaction date":
            continue
        position += 1
        amount, balance = Decimal(r[7]), Decimal(r[8])
        if abs(previous + amount - balance) >= Decimal("0.005"):
            found.append(
                [section, position, date, r[3], r[7], r[8], str(balance - previous).replace("-0.00", "0.00")]
            )
        previous = balance
    with open(OUT, "w", encoding="utf-8", newline="") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow(["account", "position", "date", "num", "amount_as_exported", "balance", "true_amount"])
        w.writerows(found)
    print(f"{len(found)} broken amounts written to {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
