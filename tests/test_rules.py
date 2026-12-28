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
    # another constituency whose works are all complete, so that this one is above the state average
    w2 = pd.concat([w, pd.DataFrame([dict(work(20 + i, 300000, 300000, "work completed"), constituency_id="MP-PC-01") for i in range(6)])])
    pay2 = pd.concat([pay, pd.DataFrame([dict(work_id=f"W{20 + i}", constituency_id="MP-PC-01", paid_on=date(2024, 1, 5), amount=300000.0) for i in range(6)])])
    pnc = anomalies.paid_not_completed(w2, pay2, pcfg, date(2026, 1, 1))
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


def test_orders_of_different_sizes_at_one_price_are_not_flagged():
    import pandas as pd

    def work(i, amount, cid="MP-PC-04"):
        return dict(id=f"W{i}", constituency_id=cid, title="Water tanker", sector="9.12 Tankers", sanctioned_amount=amount,
                    source_url="x")
    cfg = {"min_peers": 8, "min_ratio": 5, "min_amount": 1000000, "robust_z": 3.5, "multiple_tolerance": 0.0002}
    usual = [work(i, 163424, "MP-PC-01") for i in range(40)]
    ids = lambda rows: {f["entity_id"] for f in anomalies.work_cost_outliers(pd.DataFrame(usual + rows), cfg)}
    orders = [work(100 + n, 304055 * n) for n in (88, 35, 14)]
    odd = work(200, 9999877)
    assert ids(orders + [odd]) == {"W200"}
    assert ids(orders[:2]) == {"W188", "W135"}                              # two amounts could be chance
    assert ids(orders[:2] + [work(114, 304055 * 14, "MP-PC-05")]) == {"W188", "W135", "W114"}   # not one constituency
    round_ones = [work(300 + n, 500000 * n) for n in (4, 7, 9)]
    assert ids(round_ones) == {"W304", "W307", "W309"}                      # round amounts prove nothing
    dear = [work(400 + n, 2000003 * n) for n in (2, 3, 5)]
    assert ids(dear) == {"W402", "W403", "W405"}                            # the price itself is far above the usual


def test_a_cost_the_description_explains_is_not_flagged():
    import pandas as pd
    for text in ("General workshed with toilets (125×80feet)", "concrete bench for all block in rewa",
                 "supply of water Tankers to various Panchayats.", "Second Installments of solar street lights", "as par ateched",
                 "GI Coated water tanker. Refer attached documents", "Fitting of Sitting RCC Benches in Public Places", "विभिन्न ग्रामों में शेड"):
        assert anomalies.explained_by_text(text), text
    for text in ("Open Gym", "High Mast 180 Watt with 16 Meter GI poll", "shed nirman khalghat narmada ghat", "Purchase of hospital equipment",
                 "Establishment of Advance Physiotherapy Department, JA Hospital Letter Enclosed", "Construction of library room for public education", None):
        assert not anomalies.explained_by_text(text), text

    def work(i, amount, title="High mast"):
        return dict(id=f"W{i}", constituency_id="MP-PC-10", title=title, sector="10.2 Lighting", sanctioned_amount=amount, source_url="x")
    cfg = {"min_peers": 8, "min_ratio": 5, "min_amount": 1000000, "robust_z": 3.5, "multiple_tolerance": 0.0002}
    usual = [work(i, 327000) for i in range(40)]
    got = {f["entity_id"]: f for f in anomalies.work_cost_outliers(pd.DataFrame(usual + [work(50, 3613400), work(51, 18067000)]), cfg)}
    assert set(got) == {"W50", "W51"} and round(got["W51"]["score"]) == round(got["W50"]["score"]) == 11   # five at one price, not 55 times
    assert anomalies.times_another(18067000, [3613400, 327000]) == (5, 3613400.0)
    assert anomalies.times_another(1500000, [500000]) is None                # round amounts prove nothing


def test_people_who_share_a_name_are_told_apart():
    import pandas as pd
    pay = lambda i, vid, amount, name="RAM KUMAR": dict(work_id=f"W{i}", constituency_id="MP-PC-15", scheme="MPLADS", vendor_name=name, vendor_id=vid,
                                                        amount=amount, paid_on=date(2025, 1, 1), source_url="x")
    rows = [pay(i, "100", 90000) for i in range(30)] + [pay(100 + i, "200", 90000) for i in range(6)] + [pay(200 + i, str(300 + i), 90000, f"FIRM {i}") for i in range(20)]
    p = pd.DataFrame(rows)
    (f,) = anomalies.vendor_share(p, {"min_share": 0.25, "min_payments": 5})
    assert '"100"' in str(f["evidence"]).replace("'", '"')                   # not the other Ram Kumar
    w = pd.DataFrame([dict(id=r["work_id"], sector="1.1 Roads") for r in rows])
    (c,) = anomalies.payment_clusters(w, p, {"min_works": 20, "min_total": 1000000})
    assert '"100"' in str(c["evidence"]).replace("'", '"')
    # 19 works for one and 6 for the other are not 25 for one person
    assert anomalies.payment_clusters(w, p[(p.vendor_id != "100") | (p.index < 19)], {"min_works": 20, "min_total": 1000000}) == []
    # a state corporation keeps being one payee, whatever its numbers
    agro = pd.DataFrame([pay(i, str(i), 90000, "M P  AGRO DHAR") for i in range(8)])
    assert len(anomalies.vendor_share(agro, {"min_share": 0.25, "min_payments": 5})) == 1


def test_the_page_knows_a_shared_name_and_shows_initials():
    from janhisab.cli import Look, _shorten
    look = Look({"RAM KUMAR": "R K", "RAJ KHAN": "R K"})
    works = [dict(id=f"W{i}", sanctioned_amount=1e6, sanctioned_on="2025-01-01", sector="1.1 Roads", stage="full", tenure="18", title="Road") for i in range(3)]
    pays = [dict(work_id=f"W{i}", vendor_name=n, vendor_id=v, amount=9e5, paid_on="2025-02-01", payee_kind="other", corp=None)
            for i, (n, v) in enumerate((("RAM KUMAR", "1"), ("RAJ KHAN", "2"), ("RAM KUMAR", "3")))]
    flag = dict(rule="vendor_share", entity_type="vendor", entity_id="S|MPLADS|RAM KUMAR|1", severity="info", score=.5, explanation="RAM KUMAR received", explanation_hi=None,
                evidence={"vendor": "RAM KUMAR", "vendor_id": "1"})
    look.add("S", works, pays, [flag])
    f = look.files()
    assert [r[1:2] + r[4:] for r in f["look.json"]["payees"][1:]] == [["R K", ["3"]], ["R K"], ["R K", ["1"]]]        # not the other R K
    (a,) = f["asks.json"]
    assert a["e"]["payees"] == ["1"] and "RAM" not in json.dumps(a)
    _shorten(flag, look.shown)
    assert "RAM" not in json.dumps(flag)


def test_no_question_for_a_seat_below_the_state_average():
    import pandas as pd
    rows = []
    for cid, bad, n in (("MP-PC-01", 6, 60), ("MP-PC-02", 30, 60)):         # 10% and 50%; the state is at 30%
        rows += [dict(id=f"{cid}-{i}", scheme="MPLADS", constituency_id=cid, title="Road", sector="1.1 Roads", sanctioned_amount=100000,
                      spent_amount=0 if i < bad else 100000, status="sanction" if i < bad else "work completed",
                      sanctioned_on=date(2023, 1, 1), source_url="x") for i in range(n)]
    st = anomalies.stalled_works(pd.DataFrame(rows), {"months": 24, "max_paid_share": .5, "min_works": 5}, date(2026, 1, 1))
    assert [f["constituency_id"] if "constituency_id" in f else f["entity_id"][:8] for f in st] == ["MP-PC-02"]
    for r in rows:
        r["status"] = "sanction" if r["spent_amount"] == 0 else "work completed"
        r["spent_amount"] = 100000
    pay = pd.DataFrame([dict(work_id=r["id"], paid_on=date(2023, 6, 1), amount=100000) for r in rows])
    pn = anomalies.paid_not_completed(pd.DataFrame(rows), pay, {"min_paid_share": .95, "months": 12, "min_works": 5}, date(2026, 1, 1))
    assert [f["entity_id"][:8] for f in pn] == ["MP-PC-02"]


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
    # the page a visitor steers: every approved work and every payment, once
    look, asks = (json.loads((tmp_path / f).read_text(encoding="utf-8")) for f in ("look.json", "asks.json"))
    titles, w, p = json.loads((tmp_path / "titles.json").read_text(encoding="utf-8")), look["w"], look["p"]
    ok = [x for x in seat["works"] if x["sanctioned_amount"]]
    assert titles["id"] == [x["id"] for x in ok] and len({len(v) for v in w.values()}) == 1 == len({len(v) for v in p.values()})
    assert sum(w["a"]) == sum(round(x["sanctioned_amount"]) for x in ok) and sum(w["n"]) == len(p["a"])
    ids = {x["id"] for x in ok}
    assert sum(p["a"]) == sum(round(x["amount"]) for x in seat["payments"] if x["work_id"] in ids)
    assert sum(k[1] for k in summary["kinds"]) == sum(w["a"]) and len(asks) == len(seat["flags"])
    # private people have initials, wherever their name is written; a shared name is still told
    from janhisab import flows, people
    full = [n for (n,) in con.execute("SELECT DISTINCT vendor_name FROM payment").fetchall()]
    who = people.People(full)
    private = [n for n in full if who.shown(n, flows.classify(n)[0] != "other") != " ".join(n.split())]
    fields = [r[1] for r in look["payees"]] + [x["vendor_name"] for x in seat["payments"]] + [f["e"].get("vendor") for f in asks]
    fields += [r["name"] for r in json.loads((tmp_path / "network.json").read_text(encoding="utf-8"))["payees"].values()]
    assert private and not set(private) & set(fields)
    assert not [n for n in private if len(n.split()) > 1 and any(n in f["explanation"] + f["explanation_hi"] + f["entity_id"] for f in seat["flags"])]
    keys = [r[0] for r in look["payees"]]
    assert all(k in keys for r in look["payees"] for k in (r[4] if len(r) > 4 else []))
    assert all(k in keys for f in asks for k in f["e"].get("payees", []))
    # people paid small sums are counted together and not named
    tot = {}
    for x in seat["payments"]:
        k = f"corp:{x['corp']}" if x["corp"] else str(x["vendor_id"] or f"n:{x['vendor_name']}")
        tot[k] = tot.get(k, 0) + x["amount"]
    small = {("corp:" + x["corp"]) if x["corp"] else str(x["vendor_id"] or f"n:{x['vendor_name']}") for x in seat["payments"] if x["payee_kind"] == "other"}
    assert small and not [k for k in small if tot[k] < 100_000 and k in keys]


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


def test_network_adds_up(con, tmp_path):
    from janhisab import flows
    from janhisab.ingest import esakshi
    esakshi.import_works_exports(con, sorted((ROOT / "data" / "sources" / "esakshi").glob("*_rewa_1?ls_*.csv")))
    p = con.execute("SELECT * FROM payment").df()
    d = flows.payments(con.execute("SELECT * FROM work").df(), p)
    n = flows.network(d, minimum=0)
    assert abs(sum(x[2] for x in n["links"]) - p.amount.sum()) < len(n["links"])


def test_short_work_type_names_are_unique():
    """Two official types must never share a short name, or the charts would merge them."""
    import re
    src = (ROOT / "site" / "worktypes.js").read_text(encoding="utf-8")
    rows = re.findall(r'^  "(.+?)": \["(.+?)", "(.+?)"\],$', src, re.M)
    assert len(rows) == src.count("\n  \"") > 80
    for col in zip(*rows):
        assert len(set(col)) == len(rows)
