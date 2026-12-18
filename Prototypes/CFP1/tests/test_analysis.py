import pytest

from app import analysis
from tests.test_rating import client  # noqa: F401  (fixture)


def test_kappa_perfect_and_chance():
    assert analysis.cohen_kappa([1, 0, 1, 0], [1, 0, 1, 0]) == 1.0
    assert analysis.cohen_kappa([1, 1, 0, 0], [1, 0, 1, 0]) == 0.0
    assert analysis.cohen_kappa([], []) is None


def test_kappa_known_value():
    a = ["y"] * 20 + ["y"] * 5 + ["n"] * 10 + ["n"] * 15
    b = ["y"] * 20 + ["n"] * 5 + ["y"] * 10 + ["n"] * 15
    assert analysis.cohen_kappa(a, b) == pytest.approx(0.4, abs=1e-9)


def test_results_and_csv(client):
    pid = client.pid
    items = {}
    for name in ("A", "B"):
        rid = client.post(f"/api/packs/{pid}/raters", json={"name": name}).json()["rater_id"]
        items[name] = rid
        data = client.get(f"/api/raters/{rid}/items").json()
        for q in data["questions"]:
            client.put(f"/api/raters/{rid}/questions/{q['id']}",
                       json={"relevant": True, "exam_like": name == "A", "answerable": True, "rater_type": "recall"})
        for l in data["links"]:
            client.put(f"/api/raters/{rid}/links/{l['id']}", json={"score": 4 if name == "A" else 3})
    res = client.get(f"/api/packs/{pid}/results").json()
    assert res["questions"]["both_yes"]["pct_both_relevant"] == 100.0
    assert res["questions"]["type_rater"]["recall"]["pct"] == 100.0
    assert res["agreement"]["exam_like"]["pct_agreement"] == 0.0
    assert {h["verdict"] for h in res["hypothesis"]} <= {"supported", "not supported", "no data"}
    csv_text = client.get(f"/api/packs/{pid}/export.csv").text
    assert csv_text.splitlines()[0].startswith("pack,rater,item_kind")
    assert "question" in csv_text
