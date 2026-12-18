"""python -m pytest test_cfp2.py"""
import os

import pytest
from openpyxl import load_workbook

import rate
import record
import sheet
from compare import load, majority, overrated


def fill(path, answer_id, **labels):
    """Pick labels the way a rater would, then save from 'Excel'."""
    header, rows = sheet.read_rows(path)
    for r in rows:
        if r["id"] == answer_id:
            r.update(labels)
    sheet.write(path, header, rows)


def test_majority_agrees_splits_and_handles_empty():
    assert majority(["solid", "solid", "shaky"]) == "solid"
    assert majority(["solid", "shaky"]) == "split"
    assert majority([]) is None


def test_upsert_creates_sorted_rows_with_the_question(tmp_path):
    p = tmp_path / "labels.xlsx"
    assert sheet.upsert(["ole_sw-3", "anna_rb-1"], path=p) == 2
    header, rows = sheet.read_rows(p)
    assert header[:5] == list(sheet.META)
    assert [r["id"] for r in rows] == ["anna_rb-1", "ole_sw-3"]
    assert rows[1]["topic"] == "Shipping imperfect code"
    assert rows[1]["question"] == sheet.QUESTIONS["sw-3"]["prompt"]


def test_retake_overwrites_only_its_own_row(tmp_path):
    p = tmp_path / "labels.xlsx"
    sheet.upsert(["anna_sw-1", "anna_sw-2"], path=p)
    fill(p, "anna_sw-1", human_a="solid")
    fill(p, "anna_sw-2", human_a="weak")

    assert sheet.upsert(["anna_sw-1"], path=p) == 0              # rate.py: row exists, keep it
    assert sheet.upsert(["anna_sw-1"], reset=True, path=p) == 1  # record.py re-take
    by_id = {r["id"]: r for r in sheet.read_rows(p)[1]}
    assert by_id["anna_sw-1"]["human_a"] == ""
    assert by_id["anna_sw-2"]["human_a"] == "weak"


def test_extra_columns_survive_and_are_not_judges(tmp_path):
    p = tmp_path / "labels.xlsx"
    sheet.upsert(["anna_sw-1"], path=p)
    header, rows = sheet.read_rows(p)
    rows[0].update(notes="mic clipped", human_a="Solid")
    sheet.write(p, header + ["notes"], rows)
    sheet.upsert(["anna_sw-2"], path=p)

    header, rows = sheet.read_rows(p)
    assert "notes" in header and rows[0]["notes"] == "mic clipped"
    by_id, humans, llms, _ = load(p)
    assert humans == ["human_a"] and llms == [] and by_id["anna_sw-1"] == {"human_a": "solid"}


def test_judge_cells_are_dropdowns(tmp_path):
    p = tmp_path / "labels.xlsx"
    sheet.upsert(["anna_sw-1"], path=p)
    ws = load_workbook(p).active
    (dv,) = ws.data_validations.dataValidation
    assert dv.formula1 == '"solid,shaky,weak"'
    covered = str(dv.sqref)
    assert all(col + "2" in covered for col in "FGHIJK")   # human_a .. claude
    assert "E2" not in covered                             # question column stays free text


def test_load_rejects_a_label_outside_the_rubric(tmp_path):
    p = tmp_path / "labels.xlsx"
    sheet.upsert(["anna_sw-1"], path=p)
    fill(p, "anna_sw-1", chatgpt="clear")
    with pytest.raises(SystemExit, match="clear"):
        load(p)


def test_overrated_flags_only_model_solid_over_human_shaky_or_weak():
    by_id = {
        "a": {"chatgpt": "solid", "claude": "shaky"},
        "b": {"chatgpt": "solid"},
        "c": {"chatgpt": "solid"},
    }
    cons = {"a": "shaky", "b": "solid", "c": "split"}
    assert overrated(by_id, cons, ["chatgpt", "claude"]) == [("a", "chatgpt", "shaky")]


def test_set_label_writes_only_its_cell_and_can_clear_it(tmp_path):
    p = tmp_path / "labels.xlsx"
    sheet.upsert(["anna_sw-1", "anna_sw-2"], path=p)
    sheet.set_label("anna_sw-1", "human_a", "shaky", path=p)
    sheet.set_label("anna_sw-1", "claude", "solid", path=p)
    sheet.set_label("anna_sw-1", "claude", "", path=p)
    by_id = {r["id"]: r for r in sheet.read_rows(p)[1]}
    assert by_id["anna_sw-1"]["human_a"] == "shaky"
    assert by_id["anna_sw-1"]["claude"] == ""
    assert by_id["anna_sw-2"]["human_a"] == ""


def test_set_label_adds_a_row_skipped_while_excel_was_open(tmp_path):
    p = tmp_path / "labels.xlsx"
    sheet.set_label("anna_sw-1", "human_a", "weak", path=p)
    assert sheet.read_rows(p)[1][0]["human_a"] == "weak"


@pytest.mark.parametrize("judge, label", [("nobody", "solid"), ("human_a", "clear")])
def test_set_label_rejects_anything_outside_the_rubric(tmp_path, judge, label):
    with pytest.raises(ValueError):
        sheet.set_label("anna_sw-1", judge, label, path=tmp_path / "labels.xlsx")


def test_save_merges_by_id_so_one_answer_keeps_the_others(tmp_path):
    csv_path, prompts = tmp_path / "transcripts.csv", tmp_path / "prompts"
    row = {"id": "anna_sw-1", "transcript": "first take", "seconds": 1}
    rate.save([row, {**row, "id": "anna_sw-2", "transcript": "other"}], csv_path, prompts)
    rate.save([{**row, "transcript": "second take"}], csv_path, prompts)

    text = csv_path.read_text(encoding="utf-8")
    assert "second take" in text and "other" in text and "first take" not in text
    assert "second take" in (prompts / "anna_sw-1.txt").read_text(encoding="utf-8")


def test_a_retake_during_transcription_drops_the_old_result(tmp_path, monkeypatch):
    audio = tmp_path / "anna_sw-1.webm"
    audio.write_bytes(b"old take")
    saved = []

    def retake_meanwhile(files):
        audio.write_bytes(b"new take")
        os.utime(audio, ns=(1, 1))
        return [{"id": "anna_sw-1"}]

    monkeypatch.setattr(record, "REC", tmp_path)
    monkeypatch.setattr(rate, "transcribe", retake_meanwhile)
    monkeypatch.setattr(rate, "save", saved.extend)
    record.transcribe_one("anna_sw-1")
    assert saved == []

    monkeypatch.setattr(rate, "transcribe", lambda files: [{"id": "anna_sw-1"}])
    record.transcribe_one("anna_sw-1")
    assert saved == [{"id": "anna_sw-1"}]


def test_the_prompt_frames_the_key_as_a_guide_and_keeps_it():
    prompt = rate.build_prompt(sheet.QUESTIONS["sw-3"], "some answer")
    assert rate.KEY_GUIDE in prompt and sheet.QUESTIONS["sw-3"]["key"] in prompt
    assert "A solid answer names" not in prompt
