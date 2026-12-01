#!/usr/bin/env python3
"""Build TimeTrainer_Cheatsheets.xlsx (one sheet per mode) from the data JSON files.

    python3 tools/build_xlsx.py
"""
import json, os
from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = {m: json.load(open(os.path.join(ROOT, "data", m + ".json"), encoding="utf-8"))
     for m in ["languages", "general", "cheatsheet", "eras", "houses", "transport"]}

HEAD = PatternFill("solid", fgColor="E8A33D")
TITLE = Font(bold=True, size=14)
BOLD = Font(bold=True)
WRAP = Alignment(wrap_text=True, vertical="top")


def add_sheet(wb, name, about, tables, widths):
    ws = wb.create_sheet(name)
    r = 1
    ws.cell(r, 1, name).font = TITLE
    r += 1
    if about:
        ws.cell(r, 1, about).alignment = Alignment(wrap_text=False)
        r += 2
    for title, cols, rows in tables:
        ws.cell(r, 1, title).font = Font(bold=True, size=12)
        r += 1
        for c, h in enumerate(cols, 1):
            cell = ws.cell(r, c, h)
            cell.font = BOLD
            cell.fill = HEAD
        if ws.freeze_panes is None:
            ws.freeze_panes = ws.cell(r + 1, 1)
        r += 1
        for row in rows:
            for c, v in enumerate(row, 1):
                ws.cell(r, c, v).alignment = WRAP
            r += 1
        r += 1
    for i, w in enumerate(widths, 1):
        ws.column_dimensions[get_column_letter(i)].width = w


def main():
    wb = Workbook()
    wb.remove(wb.active)
    cs, l, g = D["cheatsheet"], D["languages"], D["general"]
    rows = ["photo", "cars", "clothes", "build", "transport", "tech"]
    add_sheet(wb, "By era", cs["eras_about"], [
        ("Decade by decade", ["Decade", "Giveaway", "Photo", "Cars", "Clothes", "Buildings", "Transport", "Objects"],
         [[f'{e["d"]}s', e["tell"]] + [e[k] for k in rows] for e in cs["eras"]]),
        ("Work through a photo like this", ["#", "Tip"], [[i + 1, t] for i, t in enumerate(g["baseline_tips"])]),
    ], [9, 30, 40, 40, 44, 40, 40, 34])
    add_sheet(wb, "Languages", cs["lang_about"], [
        ("Tell similar languages apart", ["Family", "If you see", "It is"],
         [[f["name"], r[0], r[1]] for f in cs["deciders"] for r in f["rules"]]),
        ("Every language", ["Language", "Script", "Special letters", "Giveaway words"],
         [[x["n"], x["script"], x["uniq"], x["words"]] for x in l["items"]]),
    ], [30, 55, 50, 60])
    out = os.path.join(ROOT, "TimeTrainer_Cheatsheets.xlsx")
    wb.save(out)
    print("wrote", out)


if __name__ == "__main__":
    main()
