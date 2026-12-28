"""All India: the saved tables of several states become the small files of the front page."""
import gzip
import json
from datetime import date

import pandas as pd
import pytest

from janhisab import india


def table(raw, state, term, kind, rows):
    with gzip.open(raw / f"{state.lower().replace(' ', '_')}_{term}_{kind}.json.gz", "wt", encoding="utf-8") as f:
        json.dump(rows, f, ensure_ascii=False)


def fill(raw):
    """Two states with a seat of the same name; one office enters seven works with one description."""
    raw.mkdir()
    for s, state in enumerate(("Bihar", "Uttar Pradesh")):
        base = {"STATE_NAME": state, "CONSTITUENCY": "AURANGABAD(SC)", "TENURE": "18th Lok Sabha", "MP_NAME": "SHRI A KUMAR (18th Lok Sabha)"}
        n = 7 if s == 0 else 2
        ids = [100 * s + j for j in range(n)]
        table(raw, state, "18th", "sanctioned", [{**base, "WORK_RECOMMENDATION_DTL_ID": i, "ACTIVITY_NAME": f"WS/MP1/2024-2025/{i}-10.2 Lighting",
              "WORK_DESCRIPTION": "High mast light", "IDA_NAME": "Gaya(DM)", "SANCTION_AMOUNT": 900000.0, "SANCTION_DATE": "05-Jan-2025", "WORK_STAGE": "x"} for i in ids])
        table(raw, state, "18th", "completed", [{**base, "WORK_RECOMMENDATION_DTL_ID": ids[0], "ACTUAL_END_DATE": "05-Mar-2025"}])
        table(raw, state, "18th", "payments", [{**base, "WORK_RECOMMENDATION_DTL_ID": i, "VENDOR_NAME": "Light House 9876543210", "VENDOR_ID": 7, "IA_NAME": "DPO GAYA",
              "FUND_DISBURSED_AMT": 900000.0, "EXPENDITURE_DATE": "05-Feb-2025"} for i in ids])
        table(raw, state, "18th", "allocated", [{**base, "ALLOCATED_AMT": 1e7}])


@pytest.fixture
def built(tmp_path):
    fill(tmp_path / "raw")
    total = india.build(tmp_path / "raw", tmp_path / "out", date(2026, 12, 28))
    return total, tmp_path


def test_seats_of_one_name_in_two_states_stay_apart(built):
    total, tmp = built
    index = {r[0]: r for r in json.loads((tmp / "out" / "index.json").read_text(encoding="utf-8"))}
    assert set(index) == {"bihar.aurangabad", "uttar-pradesh.aurangabad"}
    assert index["bihar.aurangabad"][1:] == ["Aurangabad", "Bihar", ["A Kumar"], 6_300_000, 1]
    assert index["uttar-pradesh.aurangabad"][4:] == [1_800_000, 0]          # two alike are not a pattern
    assert total["seats"] == 2 and total["works"] == 9 and total["paid"] == 8_100_000


def test_a_question_carries_what_the_page_shows(built):
    _, tmp = built
    q, = json.loads((tmp / "out" / "seat" / "bihar.aurangabad.json").read_text(encoding="utf-8"))["questions"]
    assert (q["q"], q["n"], q["amount"], q["years"], q["words"]) == ("same", 7, 6_300_000, [2025, 2025], "High mast light")
    b = q["block"]
    assert len(b["works"]) == 7 and sorted(w[2] for w in b["works"]) == [0] * 6 + [1]
    assert b["title"] == ["High mast light"] and b["what"] == ["Lighting"] and b["office"] == ["DPO GAYA"]
    assert sum(c[1] for c in b["cells"]) == q["amount"]                      # the squares add up to the amount
    assert "9876543210" not in json.dumps(q)                                 # private numbers never reach the site
    home, = json.loads((tmp / "out" / "top.json").read_text(encoding="utf-8"))["home"]
    assert home == q


def test_the_river_loses_nothing(built):
    """Limit = not approved + approved but not paid + every name, and the part worth asking about is marked."""
    _, tmp = built
    r = json.loads((tmp / "out" / "seat" / "bihar.aurangabad.json").read_text(encoding="utf-8"))["river"]
    assert (r["limit"], r["approved"], r["paid"], r["offices"]) == (10_000_000, 6_300_000, 6_300_000, 1)
    (name, amount, works, asked, public), = r["names"]
    assert (amount, works, asked, public) == (6_300_000, 7, 6_300_000, 0) and r["others"] == [0, 0, 0, 0]


def test_small_payees_are_not_named_but_still_counted():
    w = pd.DataFrame([{"id": "1", "title": "Road", "sanctioned_on": pd.NaT, "completed_on": pd.NaT, "sector": "1.2 Roads", "constituency_id": "a.b"}])
    pay = pd.DataFrame([{"work_id": "1", "vendor_name": n, "vendor_id": n, "ia": "PWD", "amount": a} for n, a in (("Big Firm", 500_000.0), ("Ram Lal", 40_000.0))])
    b = india.block(pay, w.set_index("id"))
    assert b["who"] == ["Big Firm"] and b["cells"] == [[0, 500_000, 0, 0], [0, 40_000, -1, 0]]
    r = india.river(1e6, 6e5, pay, {"Big Firm": "other"}, {"1"})
    assert [n[0] for n in r["names"]] == ["Big Firm"] and r["others"] == [1, 40_000, 1, 40_000]


def test_the_start_page_mixes_kinds_and_seats():
    qs = [{"q": k, "seat": s, "amount": a} for k, s, a in (("same", "a", 90), ("same", "a", 80), ("name", "a", 70), ("same", "b", 60), ("price", "c", 5), ("name", "d", 4))]
    assert [(q["q"], q["seat"]) for q in india.pick(qs)] == [("name", "a"), ("same", "b"), ("price", "c"), ("name", "d")]


def test_election_silence_and_missing_data(tmp_path):
    fill(tmp_path / "raw")
    assert india.build(tmp_path / "raw", tmp_path / "out", date(2026, 12, 28), silent={"bihar.aurangabad"})["questions"] == 0
    (tmp_path / "empty").mkdir()
    with pytest.raises(ValueError):
        india.build(tmp_path / "empty", tmp_path / "out2")


@pytest.mark.parametrize("raw, name", [("KHARGONE(ST)", "Khargone"), ("ANDAMAN and NICOBAR ISLANDS", "Andaman and Nicobar Islands"), ("Rewa ", "Rewa")])
def test_seat_names(raw, name):
    assert india.seat_name(raw) == name


@pytest.mark.parametrize("raw, name", [("Shri Dulal Chandra Goswami", "Dulal Chandra Goswami"), ("Dr Sanjeev Kumar (17th Lok Sabha)", "Dr Sanjeev Kumar"), ("SHRIKANT SHINDE", "Shrikant Shinde")])
def test_mp_names(raw, name):
    assert india.mp_name(raw) == name


def test_a_download_goes_on_where_it_stopped(tmp_path):
    from janhisab.ingest import esakshi_api

    class Fake:
        asked = 0

        def post(self, *_):
            return [{"STATE_NAME": "Goa", "STATE_ID": 1}]

        def tenures(self):
            return [{"ID": 7, "CAPTION": "18th Lok Sabha"}]

        def table(self, state, term, tile):
            self.asked += 1
            if tile == "Works Completed" and self.asked < 4:
                raise ValueError("not JSON")
            return []
    c = Fake()
    assert len(esakshi_api.fetch_india(tmp_path / "raw", c, log=lambda *a, **k: None)) == 1 and c.asked == 4
    assert esakshi_api.fetch_india(tmp_path / "raw", c, log=lambda *a, **k: None) == [] and c.asked == 5
