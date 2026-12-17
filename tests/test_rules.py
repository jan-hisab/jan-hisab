from datetime import date
from pathlib import Path

import pytest

from janhisab import anomalies, boundaries
from janhisab.anomalies import inr
from janhisab.categorise import categorise
from janhisab.db import connect
from janhisab.ingest import mplads, procurement

SAMPLES = Path(__file__).parent.parent / "data" / "samples"


@pytest.fixture
def con(tmp_path):
    c = connect(tmp_path / "t.duckdb")
    boundaries.load(c)
    return c


def test_boundaries(con):
    n = dict(con.execute("SELECT kind, count(*) FROM constituency GROUP BY kind").fetchall())
    assert n["PC"] == 29 and n["AC"] >= 220
    assert boundaries.resolve(con, "BHOPAL", "PC") == "MP-PC-19"
    assert boundaries.resolve(con, "Bhind (SC)", "PC") == "MP-PC-02"


def test_inr():
    assert inr(260000) == "₹2,60,000"
    assert inr(12345678) == "₹1,23,45,678"
    assert inr(999) == "₹999"


@pytest.mark.parametrize("text,cat", [
    ("Sofa set 3 seater", "furniture:sofa"),
    ("सोफा सेट", "furniture:sofa"),
    ("Revolving office chair", "furniture:office_chair"),
    ("Plastic chair moulded", "furniture:plastic_chair"),
    ("Android tablet 10 inch", None),
    ("Toner cartridge for printer", None),
])
def test_categorise(text, cat):
    assert categorise(text) == cat


def test_flags_on_synthetic_data(con):
    procurement.import_purchases(con, SAMPLES / "demo_purchases_SYNTHETIC.csv", "DEMO")
    n, unmatched = mplads.import_works(con, SAMPLES / "demo_mplads_works_SYNTHETIC.csv")
    assert n == 10 and not unmatched
    df = anomalies.run(con, today=date(2026, 12, 17))
    by_rule = df.groupby("rule").entity_id.apply(set).to_dict()

    sofa = con.execute("SELECT id FROM purchase WHERE unit_price = 260000").fetchone()[0]
    assert sofa in by_rule["price_outlier"]
    assert df[(df.entity_id == sofa) & (df.rule == "price_outlier")].severity.item() == "high"
    assert sofa in by_rule["single_bid"] and sofa in by_rule["short_bid_window"] and sofa in by_rule["march_rush"]
    # ordinary sofas and chairs are not flagged
    assert len(by_rule["price_outlier"]) == 1
    # four almirah orders just under the limit from one vendor
    assert len(by_rule["split_purchase"]) == 4
    # Indore road sanctioned 2023 still in progress; Ujjain 75 lakh road both stalled and a cost outlier
    stalled = {w.split(":")[1] for w in by_rule["stalled_work"]}
    assert stalled == {"W3", "W10"}
    assert "MPLADS:W10" in by_rule["work_cost_outlier"]


def test_templates_map_every_column():
    """Every column in the data-entry templates must be understood by an importer."""
    import re

    import pandas as pd

    from janhisab.ingest.mplads import WORK_ALIASES
    from janhisab.ingest.procurement import ALIASES

    key = lambda s: re.sub(r"[^a-z0-9]", "", s.lower())
    tdir = Path(__file__).parent.parent / "templates"
    for name, aliases in [("purchases_template.csv", ALIASES), ("mla_works_template.csv", WORK_ALIASES),
                          ("mplads_works_template.csv", WORK_ALIASES)]:
        known = {key(n) for t, a in aliases.items() for n in [t, *a]}
        for col in pd.read_csv(tdir / name).columns:
            assert key(col) in known, f"{name}: column '{col}' is not mapped"


def test_mla_works_import(con, tmp_path):
    f = tmp_path / "mla.csv"
    f.write_text("work_id,state,assembly_constituency,work_name,sanctioned_amount,status,sanction_date\n"
                 "1,Madhya Pradesh,Huzur,CC road ward 5,500000,completed,01/04/2024\n"
                 "2,Madhya Pradesh,Not A Seat,Hand pump,80000,sanctioned,01/04/2024\n")
    n, unmatched = mplads.import_works(con, f, scheme="MLALADS")
    assert n == 2 and unmatched == ["Not A Seat"]
    row = con.execute("SELECT constituency_id, scheme FROM work WHERE id = 'MLALADS:1'").fetchone()
    assert row[0].startswith("MP-AC-") and row[1] == "MLALADS"


def test_esakshi_allocated_limit(con):
    from janhisab.ingest import esakshi

    f = Path(__file__).parent.parent / "data" / "sources" / "esakshi" / "allocated_limit_rewa_2026-12-17.xlsx"
    n, unmatched = esakshi.import_allocated_limit(con, f, "2026-12-17")
    assert n == 1 and not unmatched
    rep, amt = con.execute("SELECT representative, entitled FROM allocation WHERE constituency_id='MP-PC-10'").fetchone()
    assert rep == "Janardan Mishra" and round(amt) == 147064372
