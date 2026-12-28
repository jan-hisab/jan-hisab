"""What stands out: a planted pattern is found, luck is not, and people who only share a name are kept apart."""
import json

import numpy as np
import pandas as pd
import pytest

from janhisab import standout
from janhisab.db import ROOT

CFG = json.loads((ROOT / "config" / "rules.json").read_text(encoding="utf-8"))["standout"]
TODAY = "2026-12-28"


def records(seed, payees=50):
    """Ordinary works: each payee has a few, at mixed prices, speeds and offices, with nothing going on."""
    rng, w, p = np.random.default_rng(seed), [], []
    for k in range(payees):
        for j in range(int(rng.integers(4, 14))):
            add(w, p, f"n{k}-{j}", seat=f"MP-PC-{k % 6 + 1:02}", title=f"road {k} {j} at place {'abcdefgh'[j % 8] * 3}{'xyzuvw'[k % 6]}{k}",
                amount=float(rng.integers(150, 900) * 1000 + rng.integers(1, 999)), days=int(rng.integers(20, 300)), done=int(rng.integers(0, 300)),
                payee=f"Payee {chr(65 + k % 26)}{k}", number=str(1000 + k), office=f"Office {k % 6}-{int(rng.integers(0, 5))}")
    return w, p


def add(w, p, id, seat, title, amount, days, done, payee, number, office, sector="1 Roads"):
    on = pd.Timestamp("2025-01-10")
    paid = on + pd.Timedelta(days=days)
    w.append(dict(id=id, constituency_id=seat, title=title, sector=sector, district="Rewa", sanctioned_amount=amount, sanctioned_on=on,
                  completed_on=None if done is None else paid + pd.Timedelta(days=done)))
    p.append(dict(work_id=id, constituency_id=seat, vendor_name=payee, vendor_id=number, ia=office, amount=amount, paid_on=paid))


def run(w, p):
    return standout.run(pd.DataFrame(w), pd.DataFrame(p), TODAY)


def plant(w, p):
    for j in range(16):
        add(w, p, f"x{j}", "MP-PC-01", f"dam number {'qwertyuiopasdfgh'[j] * 4}", 2499900.0 + j, 25, None, "ONE Builder", "77", f"Gram Panchayat {j % 8}")


def test_a_planted_pattern_is_found_with_its_reasons():
    w, p = records(1)
    plant(w, p)
    r = run(w, p)["names"]
    assert [n["name"] for n in r["found"]] == ["ONE Builder"]
    one = r["found"][0]
    assert {"offices", "price", "late"} <= set(one["odd"]) and one["luck"] < .05
    assert one["offices"] == 8 and one["price_n"] == one["price_of"] == 16 and one["late_n"] == 16
    assert one["by_seat"] == {"MP-PC-01": round(sum(2499900 + j for j in range(16)))}


def test_luck_alone_names_almost_no_one():
    named = sum(len(run(*records(seed))["names"]["found"]) for seed in range(10, 22))
    assert named <= 2                                    # 12 states of 50 payees in which nothing is going on


def test_same_result_every_time():
    w, p = records(3)
    plant(w, p)
    assert run(w, p)["names"] == run(w, p)["names"]


def test_a_shared_name_is_joined_only_through_the_same_office():
    p = pd.DataFrame([dict(vendor_name=n, vendor_id=i, name=n.lower(), office=o) for n, i, o in
                      [("Ram Singh", "1", "a"), ("Ram Singh", "2", "a"), ("Ram Singh", "3", "b"), ("Shyam", "4", "a")]])
    a, b, c, d = standout._join_numbers(p)
    assert a == b and len({a, c, d}) == 3


def test_works_that_cannot_be_told_apart():
    w, p = [], []
    for j in range(8):
        add(w, p, f"c{j}", "MP-PC-01", "35 Solar  Street lights" if j % 2 else "35 solar street lights.", 500_000.0, 30, 0, "Firm", "5", "PWD")
        add(w, p, f"k{j}", "MP-PC-01", "Community hall", 500_000.0, 30, 0, "Firm", "5", f"PWD {j}")                 # each by its own office
        add(w, p, f"g{j}", "MP-PC-01", "CC road", 500_000.0, 30, 0, "Firm", "5", "Gram Panchayat Rampur")          # one village: the place is known
    c = run(w, p)["copied"]
    assert c["works"] == 8 and c["paid"] == 4_000_000 and c["of_paid"] == 12_000_000
    assert [(g["works"], g["name"], g["office"]) for g in c["groups"]] == [(8, "Firm", "PWD")]


def test_a_name_is_compared_inside_its_state():
    """A state where everything is slow and everyone shares one price must not fill the list with its names."""
    w, p = records(5, payees=60)
    w2, p2 = records(6, payees=60)
    for a, b in zip(w2, p2):
        a.update(id="s" + a["id"], constituency_id="X" + a["constituency_id"], sanctioned_amount=1_000_000.0, completed_on=None)
        b.update(work_id="s" + b["work_id"], constituency_id="X" + b["constituency_id"], vendor_id="s" + b["vendor_id"], amount=1_000_000.0, ia="X" + b["ia"])
    a, b = pd.DataFrame(w).assign(state="A"), pd.DataFrame(w2).assign(state="B")
    r = standout.run(pd.concat([a, b]), pd.DataFrame(p + p2), TODAY)["names"]
    assert r["tested"] > 90 and len(r["found"]) <= 1


@pytest.mark.parametrize("low, high, found", [
    (("35 NAG SOLAR STREET LIGHTS KA INSTTALATION", 1157705), ("15 NAG 40 WATT SOLAR STREET LIGHT KI STHAPANA", 703185), True),
    (("Rangmanch nirman", 200000), ("Rangmanch nirman", 300000), False),                          # round sums are allotments
    (("RCC bench three seater", 63635), ("RCC bench three seater", 127270), False),               # two benches
    (("Water tanker 5000 litre", 199604), ("Water tanker 5000 litre with chiller", 480118), False),   # something more was bought
    (("solar lights as per attached list", 25187), ("solar lights as per attached list", 39082), False),   # the list says how many
    (("one mast (06 Lights 200 watt) in village", 174800), ("one mast in village", 173863), False),   # only one says how many
    (("Solar tower light", 125500), ("Solar tower light", 368266), False),                        # nearly three times: another size
    (("mini high mast light", 205501), ("high mast light", 996038), False),                       # "mini" is another thing
    (("8 street lights", 361248), ("10-street lights", 451560), False),                           # one price, two sizes of order
])
def test_two_prices(low, high, found):
    w, p = [], []
    for i, (title, amount) in enumerate((low, high)):
        for j in range(9):
            add(w, p, f"{i}-{j}", "MP-PC-11", title, float(amount), 30, 0, f"Firm {i}", str(i), "PWD", sector="10.2 Lighting")
    r = run(w, p)["prices"]
    assert bool(r) == found
    if found:
        assert r[0]["low"]["items"] == 35 and r[0]["high"]["items"] == 15 and round(r[0]["ratio"], 2) == 1.42


def test_nothing_to_compare():
    w, p = [], []
    add(w, p, "a", "MP-PC-01", "road", 1000.0, 3, 0, "A", "1", "x")
    r = run(w, p)
    assert r["names"]["found"] == [] and r["prices"] == []
    assert standout.run(pd.DataFrame(w).iloc[:0], pd.DataFrame(p), TODAY)["copied"] is None


def test_one_office_written_three_ways():
    o = [standout._office(n) for n in ("AREA OFFICER UP SMALL INDUSTRIES CORPORATION LTD KANPUR", "AREA MANEGER UPSIC KANPUR", "Area Manager UP SIC KANPUR")]
    assert len(set(o)) == 1
    assert len(standout._separate(["districtplanningsheohar", "dristrictplanningsheohar"])) == 1
    assert len(standout._separate(["pwddivision1rewa", "pwddivision2rewa"])) == 2
    assert len(standout._separate([standout._office(f"Gram Panchayat {v}") for v in ("Katangi", "Kaweli", "Mohrai")])) == 3


def test_public_bodies_are_not_contractors():
    w, p = records(1)
    plant(w, p)
    for r in p:
        r["vendor_name"] = r["vendor_name"].replace("ONE Builder", "KATANTAKA STATE HABITAT CENTRE")
    assert not run(w, p)["names"]["found"]


def test_a_work_belongs_to_the_name_paid_most():
    w, p = [], []
    add(w, p, "a", "MP-PC-01", "Road", 500_000.0, 30, 0, "Builder", "5", "PWD")
    p.insert(0, {**p[0], "vendor_name": "Labour Fund", "vendor_id": "9", "amount": 5_000.0})       # listed first, paid 1%
    x, private = standout.prepare(pd.DataFrame(w), pd.DataFrame(p), TODAY)
    assert x.key.tolist() == ["5"]
