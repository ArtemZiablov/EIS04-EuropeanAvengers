"""The labels sheet, labels.xlsx: one row per answer, one column per judge.

record.py writes a row after every save (a re-take overwrites it) and the
labels picked on its labeling page, rate.py adds rows that are missing, compare.py
reads it. Judges type nothing: every judge cell is a solid / shaky / weak dropdown.
"""
import json
import os
from pathlib import Path

from openpyxl import Workbook, load_workbook
from openpyxl.styles import Alignment, Font
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.datavalidation import DataValidation

HERE = Path(__file__).parent
SHEET = HERE / "labels.xlsx"
QUESTIONS = {q["id"]: q for q in json.loads((HERE / "questions.json").read_text(encoding="utf-8"))}

LABELS = ("solid", "shaky", "weak")
META = ("id", "field", "level", "topic", "question")
JUDGES = ("human_a", "human_b", "human_c", "chatgpt", "gemini", "claude")
WIDTHS = {"id": 28, "field": 22, "level": 8, "topic": 30, "question": 70}
SPARE_ROWS = 500          # dropdowns also cover rows someone adds by hand


def is_judge(column: str) -> bool:
    """Judge columns hold labels; anything else (e.g. a 'notes' column) is ignored."""
    return column in JUDGES or column.startswith("human_")


def question_id(answer_id: str) -> str:
    """anna-jensen_sw-3 -> sw-3"""
    return answer_id.split("_", 1)[-1]


def read_rows(path: Path = SHEET) -> tuple[list[str], list[dict]]:
    """Header and rows as {column: text}. A missing sheet is an empty one."""
    if not path.exists():
        return list(META + JUDGES), []
    wb = load_workbook(path)
    try:
        cells = list(wb.active.iter_rows(values_only=True))
    finally:
        wb.close()
    if not cells:
        return list(META + JUDGES), []
    header = ["" if h is None else str(h).strip() for h in cells[0]]
    rows = [{h: "" if v is None else str(v).strip() for h, v in zip(header, r) if h}
            for r in cells[1:] if r and r[0]]
    return header, rows


def write(path: Path, header: list[str], rows: list[dict]) -> None:
    """Rebuild the workbook. Raises PermissionError while Excel has it open."""
    wb = Workbook()
    ws = wb.active
    ws.title = "labels"
    ws.append(header)
    for r in rows:
        ws.append([r.get(h) or None for h in header])

    ws.freeze_panes = "B2"
    for cell in ws[1]:
        cell.font = Font(bold=True)
    dropdown = DataValidation(type="list", formula1='"' + ",".join(LABELS) + '"', allow_blank=True,
                              showErrorMessage=True, error="Pick solid, shaky or weak")
    last = len(rows) + 1 + SPARE_ROWS
    for i, h in enumerate(header, 1):
        col = get_column_letter(i)
        ws.column_dimensions[col].width = WIDTHS.get(h, 11)
        if h == "question":
            for cell in ws[col][1:]:
                cell.alignment = Alignment(wrap_text=True, vertical="top")
        if is_judge(h):
            dropdown.add(f"{col}2:{col}{last}")
    ws.add_data_validation(dropdown)

    tmp = path.with_name(path.stem + ".tmp.xlsx")   # never leave a half-written sheet
    try:
        wb.save(tmp)
        os.replace(tmp, path)
    finally:
        tmp.unlink(missing_ok=True)


def upsert(answer_ids: list[str], reset: bool = False, path: Path = SHEET) -> int:
    """Add a row per answer. reset=True overwrites an existing row, labels included -
    a re-take is a new answer, so the old labels no longer apply. Returns rows written."""
    old_header, rows = read_rows(path)
    header = list(META + JUDGES) + [h for h in old_header if h and h not in META + JUDGES]
    by_id = {r["id"]: r for r in rows}
    todo = [i for i in answer_ids if reset or i not in by_id]
    for i in todo:
        q = QUESTIONS[question_id(i)]
        by_id[i] = {"id": i, "field": q["field"], "level": q["level"],
                    "topic": q["topic"], "question": q["prompt"]}
    if todo:
        write(path, header, [by_id[i] for i in sorted(by_id)])
    return len(todo)


def set_label(answer_id: str, judge: str, label: str, path: Path = SHEET) -> None:
    """Set one judge's cell; an empty label clears it. Raises ValueError on anything
    outside the rubric, PermissionError while Excel has the sheet open."""
    if judge not in JUDGES:
        raise ValueError(f"unknown judge '{judge}'")
    if label and label not in LABELS:
        raise ValueError(f"'{label}' is not one of {LABELS}")
    upsert([answer_id], path=path)        # the row is missing if Excel was open during the save
    header, rows = read_rows(path)
    next(r for r in rows if r["id"] == answer_id)[judge] = label
    write(path, header, rows)
