"""S8.5.2 · Copy Northstar's Drive spreadsheets into plain CSV files, once.

The Drive sample data (Arnav's "Sample Data" folder) holds three Excel files for Northstar Metrics. The
fixture builder (`build-northstar.mjs`) reads only CSV, so this script copies every sheet's cell values
into `fixtures/northstar/source/`, one CSV per sheet, exactly as Excel stored them (a float stays a
float: `148957.85000000003` is kept as written). It never writes to the Drive folder.

It needs `openpyxl` (not in the standard library), so it is run by hand, once, and its output is
committed. CI never runs it.

    python -I scripts/fixtures/northstar/xlsx_to_csv.py "<path to Sample Data>"
"""

import csv
import sys
from pathlib import Path

import openpyxl

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / "fixtures" / "northstar" / "source"

# (file inside the Drive folder, sheet name, output CSV)
SHEETS = [
    (
        "Quickbooks Online_Official_Sample Company Reports/Northstar Metrics_Transaction Detail by Account_QBO_NATIVE.xlsx",
        "Sheet1",
        "quickbooks-transaction-detail-by-account.csv",
    ),
    (
        "Quickbooks Online_Official_Sample Company Reports/Northstar Metrics_Profit and Loss by Month_QBO_NATIVE.xlsx",
        "Sheet1",
        "quickbooks-profit-and-loss-by-month.csv",
    ),
    (
        "StratiqAI_Revised_Exact_Format_Mercury_Stripe/Northstar_Reconciliation_and_Logic.xlsx",
        "Package Summary",
        "reconciliation-package-summary.csv",
    ),
    (
        "StratiqAI_Revised_Exact_Format_Mercury_Stripe/Northstar_Reconciliation_and_Logic.xlsx",
        "Monthly Reconciliation",
        "reconciliation-monthly.csv",
    ),
    (
        "StratiqAI_Revised_Exact_Format_Mercury_Stripe/Northstar_Reconciliation_and_Logic.xlsx",
        "Logic Notes",
        "reconciliation-logic-notes.csv",
    ),
]


def cell(value):
    if value is None:
        return ""
    if isinstance(value, float) and value.is_integer():
        return str(int(value))
    return str(value)


def main(drive: Path) -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for file, sheet, name in SHEETS:
        wb = openpyxl.load_workbook(drive / file, read_only=True, data_only=True)
        rows = [[cell(c) for c in row] for row in wb[sheet].iter_rows(values_only=True)]
        width = max((len(r) for r in rows), default=0)
        with open(OUT / name, "w", encoding="utf-8", newline="") as f:
            writer = csv.writer(f, lineterminator="\n")
            for r in rows:
                if all(c == "" for c in r):
                    continue
                writer.writerow(r + [""] * (width - len(r)))
        print(f"wrote {name}")


if __name__ == "__main__":
    main(Path(sys.argv[1]))
