import json
from datetime import date
from pathlib import Path

import pytest

from janhisab import anomalies, boundaries
from janhisab.anomalies import inr
from janhisab.categorise import categorise
from janhisab.db import ROOT, connect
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
    # works rules need state-wide volumes; they are tested in test_works_rules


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


ESAKSHI = Path(__file__).parent.parent / "data" / "sources" / "esakshi"


def test_esakshi_works_and_payments(con):
    from janhisab.ingest import esakshi

    files = sorted(ESAKSHI.glob("*_rewa_1?ls_*.csv"))
    assert {esakshi.detect(f) for f in files} == {"recommended", "sanctioned", "completed", "payments"}
    r = esakshi.import_works_exports(con, files)
    assert not r["unmatched"] and r["payments_loaded"] == 208
    # 17th Lok Sabha totals match the eSAKSHI 'Grand Total' rows
    n, sanc, spent = con.execute("SELECT count(*), sum(sanctioned_amount), sum(spent_amount) FROM work "
                                 "WHERE tenure='17th Lok Sabha'").fetchone()
    assert (n, round(sanc), round(spent)) == (121, 73499585, 70301201)
    # whitespace inside work IDs ('WS/\t MP644/...') is normalised, so 18th LS payments join to sanctions
    orphans = con.execute("SELECT count(*) FROM payment p LEFT JOIN work w ON w.id = p.work_id "
                          "WHERE w.sanctioned_amount IS NULL").fetchone()[0]
    assert orphans == 0
    assert con.execute("SELECT count(*) FROM work WHERE id LIKE '%\t%' OR id LIKE '% %'").fetchone()[0] == 0


def test_payment_rules(con):
    import pandas as pd

    def work(i, sanc, spent, status="vendor identification", sector="10.6 Street lights"):
        return dict(id=f"W{i}", scheme="MPLADS", constituency_id="MP-PC-10", title=f"work {i}", sector=sector,
                    sanctioned_amount=sanc, spent_amount=spent, status=status, source_url="x")

    w = pd.DataFrame([work(i, 300000, 300000) for i in range(6)] + [work(9, 100000, 150000)])
    pay = pd.DataFrame([dict(scheme="MPLADS", work_id=f"W{i}", constituency_id="MP-PC-10", vendor_name="ACME",
                             paid_on=date(2024, 1, 5), amount=300000.0, source_url="x") for i in range(6)]
                       + [dict(scheme="MPLADS", work_id="W9", constituency_id="MP-PC-10", vendor_name="Other",
                               paid_on=date(2024, 1, 5), amount=150000.0, source_url="x")])
    pcfg = {"min_paid_share": 0.95, "months": 12, "min_works": 5}
    pnc = anomalies.paid_not_completed(w, pay, pcfg, date(2026, 1, 1))
    assert len(pnc) == 1 and len(json.loads(pnc[0]["evidence"])["works"]) == 7   # one summary per constituency
    assert pnc[0]["explanation_hi"]
    assert anomalies.paid_not_completed(w, pay, pcfg, date(2024, 6, 1)) == []
    assert [f["entity_id"] for f in anomalies.overpaid_works(w, {"tolerance": 0.01, "min_amount": 1000})] == ["W9"]
    cl = anomalies.payment_clusters(w, pay, {"min_works": 5, "min_total": 1000000})
    assert len(cl) == 1 and cl[0]["score"] == 6
    assert anomalies.payment_clusters(w, pay, {"min_works": 20, "min_total": 1000000}) == []
    vs = anomalies.vendor_share(pay, {"min_share": 0.25, "min_payments": 5})
    assert [json.loads(f["evidence"])["vendor"] for f in vs] == ["ACME"]
    # fully paid works are not 'stalled'
    w["sanctioned_on"] = date(2020, 1, 1)
    assert anomalies.stalled_works(w, {"months": 24, "max_paid_share": 0.5, "min_works": 1}, date(2026, 1, 1)) == []


def test_payment_cluster_counts_each_work_once():
    """A work paid on two of the days is one work, though both payments count towards the money."""
    import pandas as pd
    w = pd.DataFrame([dict(id=f"W{i}", sector="9.12 Tankers") for i in range(6)])
    pay = pd.DataFrame([dict(work_id=f"W{i}", constituency_id="MP-PC-10", vendor_name="ACME", amount=200000.0,
                             paid_on=day, source_url="x") for day in ("2024-03-01", "2024-03-02") for i in range(6)])
    (f,) = anomalies.payment_clusters(w, pay, {"min_works": 5, "min_total": 1000000})
    e = json.loads(f["evidence"])
    assert len(e["works"]) == 6 and e["total"] == 2400000 and len(e["days"]) == 2
    assert f["score"] == 6
    assert "for 6 separate" in f["explanation"] and "के 6 अलग-अलग" in f["explanation_hi"]


def test_works_rules():
    import pandas as pd

    def work(i, amount, title="Water tanker", cid="MP-PC-10", spent=0, status="vendor identification",
             on=date(2023, 1, 1)):
        return dict(id=f"W{i}", scheme="MPLADS", constituency_id=cid, title=title, sector="9.12 Tankers",
                    sanctioned_amount=amount, spent_amount=spent, status=status, sanctioned_on=on, source_url="x")

    rows = [work(i, 160000, cid="MP-PC-01", spent=160000, status="work completed") for i in range(40)]
    rows += [work(100, 160000 * 19, "Janpad Bajna 19 Tenkars"),          # quantity in the text: fine
             work(101, 160000 * 12),                                    # exact multiple of the usual: fine
             work(102, 26756840, "Water tanker with drinking water plant")]   # no explanation: flagged
    rows += [work(200 + i, 300000) for i in range(6)]                   # old, nothing paid
    w = pd.DataFrame(rows)
    assert anomalies.quantity("Janpad Bajna 19 Tenkars") == 19
    assert anomalies.quantity("Tanker 5000 Litre, filter 30 litre x 11 nos for each tanker") is None
    assert anomalies.quantity("AS PER LIST ATTACHED VILLAGE NAME -BARBAI,BARRI,TENKU") == 3
    assert anomalies.quantity("ujjain sansadiy kshetra me 35 divyangjano ko electric tricycle") == 35
    assert anomalies.quantity("bus shelter model 3\n1. Gram Panchayat A\n2. Gram Panchayat B") == 2
    cost = anomalies.work_cost_outliers(w, {"min_peers": 8, "min_ratio": 5, "min_amount": 1000000,
                                            "robust_z": 3.5, "multiple_tolerance": 0.02})
    assert [f["entity_id"] for f in cost] == ["W102"]
    st = anomalies.stalled_works(w, {"months": 24, "max_paid_share": 0.5, "min_works": 5}, date(2026, 1, 1))
    assert len(st) == 1 and st[0]["entity_id"] == "MP-PC-10|MPLADS|stalled_work" and st[0]["severity"] == "medium"


def test_export_writes_one_file_per_seat(con, tmp_path):
    from janhisab.cli import export
    from janhisab.ingest import esakshi

    esakshi.import_works_exports(con, sorted(ESAKSHI.glob("*_rewa_1?ls_*.csv")))
    anomalies.run(con, date(2026, 12, 17))
    export(con, tmp_path)
    seat = json.loads((tmp_path / "seats" / "MP-PC-10.json").read_text(encoding="utf-8"))
    summary = json.loads((tmp_path / "summary.json").read_text(encoding="utf-8"))
    assert len(seat["works"]) == summary["seats"]["MP-PC-10"]["works"] > 200
    assert seat["payments"] and all(f["evidence"]["constituency_id"] == "MP-PC-10" for f in seat["flags"])
    assert not (tmp_path / "works.json").exists()
    follow = json.loads((tmp_path / "follow.json").read_text(encoding="utf-8"))
    assert follow["asks"] and all(seat["flags"][i]["rule"] == rule for rule, _, i, _, _ in follow["asks"])
    m = json.loads((tmp_path / "months.json").read_text(encoding="utf-8"))
    assert len(m["seats"]["MP-PC-10"]) == len(m["months"]) and m["months"] == sorted(set(m["months"]))
    assert abs(sum(m["seats"]["MP-PC-10"]) - sum(p["amount"] for p in seat["payments"])) < len(m["months"])


def test_redaction():
    from janhisab import redact
    assert redact.text("SAMUDAYIK BHAWAN MR. Ram 7000712345") == "SAMUDAYIK BHAWAN MR. Ram [contact removed]"
    assert "97526" not in redact.text("Contact No - Shyam 97526 12345")
    assert "245678" not in redact.text("Ph. 07662-245678 office")
    assert "@" not in redact.text("write to a.b@gmail.com")
    for keep in ["WS/MP644/2024-2025/154674", "Water Tanker 5000 Litre 900*20", "Road 2.5 km 1500000 rs"]:
        assert redact.text(keep) == keep
    r = redact.record({"WORK_DESCRIPTION": "x 9876543210", "WORK_ID": "WS/MP644/2024-2025/154674", "AMT": 9876543210})
    assert r == {"WORK_DESCRIPTION": "x [contact removed]", "WORK_ID": "WS/MP644/2024-2025/154674", "AMT": 9876543210}


def test_payee_kinds():
    from janhisab.flows import classify, stage
    assert classify("M P  AGRO DHAR") == ("corp", "agro")
    assert classify("MPSAIDC-BTL") == ("corp", "agro")
    assert classify("NEW MALWA AGRO AND FABRICATORS DHAR") == ("other", None)   # a private firm
    assert classify("GP DHADARI JP CHHATARPUR_2")[0] == "local"
    assert classify("Executive engineer PWD (EM) DIV REWA")[0] == "dept"
    assert classify("JP ENTERPRISES")[0] == "other"
    assert stage("work completed", 100, 0) == "done"
    assert stage("sanction", 100, 96) == "full"
    assert stage("sanction", 100, 40) == "part"
    assert stage("sanction", 100, float("nan")) == "none"
    assert stage("recommended", float("nan"), None) == "rec"


def test_village_matching():
    from janhisab.places import Gazetteer, similarity
    assert similarity("shahwajpur", "Shahbajpur") >= 86          # typo
    assert similarity("Tonkkhurd", "Tonk Khurd") >= 86
    assert similarity("Rampur Khurd", "Rampur Kalan") == 0       # two different villages
    assert similarity("Semra", "Semri") < 86
    row = lambda t, i, v, lat, lon, ac="": dict(district="Dhar", tehsil=t, village_id=i, village=v, lat=lat,  # noqa: E731
                                                lon=lon, ac_id=ac, kind="village")
    g = Gazetteer([row("Badnawar", "1", "Kheda", "23.0", "75.2", "A1"), row("Kukshi", "2", "Kheda", "22.2", "74.7", "A2"),
                   row("Kukshi", "3", "Lohari", "22.2", "74.8", "A2"), *[row("Kukshi", f"k{i}", f"Zz{i}", "22.2", "74.75") for i in range(5)]],
                  pc_of={"A1": "P1", "A2": "P2"})
    assert g.locate("DHAR", "Gram Lohaari me samudayik bhavan", None, None)["village"] == "Lohari"
    assert g.locate("DHAR", "gram Kheda me road", None, None) is None                  # two namesakes: no guess
    assert g.locate("DHAR", "gram Kheda me road", "CEO Janpad Panchayat Kukshi", None)["village_id"] == "2"
    assert g.locate("DHAR", "gram Kheda me road", None, None, "P1")["village_id"] == "1"   # only one is in the seat
    assert g.locate("DHAR", "Water Tenkar", "MP AGRO", "MP AGRO") is None


def test_flow_and_network_add_up(con, tmp_path):
    from janhisab import flows
    from janhisab.ingest import esakshi
    esakshi.import_works_exports(con, sorted((ROOT / "data" / "sources" / "esakshi").glob("*_rewa_1?ls_*.csv")))
    p = con.execute("SELECT * FROM payment").df()
    d = flows.payments(con.execute("SELECT * FROM work").df(), p)
    f = flows.state_flow(d)
    assert abs(sum(r[6] for r in f["rows"]) - p.amount.sum()) < len(f["rows"])     # rounding only
    n = flows.network(d, minimum=0)
    assert abs(sum(x[2] for x in n["links"]) - p.amount.sum()) < len(n["links"])


def test_follow_links_and_starting_points():
    """Payees meet across seats by vendor id or state corporation, never through small unnamed people."""
    from janhisab.follow import Follow

    def pay(i, vendor, vid, amount, kind="other", corp=None):
        return dict(work_id=f"W{i}", vendor_name=vendor, vendor_id=vid, amount=amount, payee_kind=kind, corp=corp)

    f = Follow()
    flags = [dict(rule="work_cost_outlier", entity_id="W1", evidence=dict(unit_cost=900, peer_median=100)),
             dict(rule="work_cost_outlier", entity_id="W99", evidence=dict(unit_cost=900, peer_median=100)),   # not paid yet
             dict(rule="vendor_share", entity_id="x", evidence=dict(vendor="ACME", amount=300, total=1000)),
             dict(rule="paid_not_completed", entity_id="y", evidence=dict(works=["W1"]))]
    f.add("A", [dict(id="W1", title="Hall"), dict(id="W99", title="Road")],
          [pay(1, "ACME", "7", 200000), pay(2, "Ram", "8", 5000), pay(3, "MP AGRO A", "9", 300000, "corp", "agro")], flags)
    f.add("B", [], [pay(4, "ACME", "7", 150000), pay(5, "Ram", "8", 5000), pay(6, "M.P. Agro B", "10", 100000, "corp", "agro"),
                    pay(7, "ACME", "11", 500000)], [])          # same name, other id: another payee
    r = f.result()
    assert [(a[0], a[1], a[2]) for a in r["asks"]] == [("work_cost_outlier", "A", 0), ("vendor_share", "A", 2)]
    same = {g["name"]: g for g in r["same"]}
    assert len(same) == 2 and same["ACME"]["seats"] == [["A", 200000, ["7"]], ["B", 150000, ["7"]]] and "corp" not in same["ACME"]
    agro = same["MP State Agro Industries Development Corporation"]
    assert agro["corp"] == "agro" and agro["spellings"] == 2 and [s[0] for s in agro["seats"]] == ["A", "B"]


def test_short_work_type_names_are_unique():
    """Two official types must never share a short name, or the charts would merge them."""
    import re
    src = (ROOT / "site" / "worktypes.js").read_text(encoding="utf-8")
    rows = re.findall(r'^  "(.+?)": \["(.+?)", "(.+?)"\],$', src, re.M)
    assert len(rows) == src.count("\n  \"") > 80
    for col in zip(*rows):
        assert len(set(col)) == len(rows)
