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


def run(w, p, placed=None, **kw):
    w, p = pd.DataFrame(w), pd.DataFrame(p)
    return standout.run(w, p, set(w.id) if placed is None else placed, TODAY, **kw)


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
    assert r["all"]["offices"][one["row"]] == 8          # the orange dot is this name


def test_luck_alone_names_almost_no_one():
    named = sum(len(run(*records(seed))["names"]["found"]) for seed in range(10, 22))
    assert named <= 2                                    # 12 states of 50 payees in which nothing is going on


def test_same_result_every_time():
    w, p = records(3)
    plant(w, p)
    assert run(w, p) == run(w, p)


def test_a_shared_name_is_joined_only_through_the_same_office():
    p = pd.DataFrame([dict(vendor_name=n, vendor_id=i, name=n.lower(), office=o) for n, i, o in
                      [("Ram Singh", "1", "a"), ("Ram Singh", "2", "a"), ("Ram Singh", "3", "b"), ("Shyam", "4", "a")]])
    a, b, c, d = standout._join_numbers(p)
    assert a == b and len({a, c, d}) == 3


def test_copied_descriptions_without_a_place():
    w, p = [], []
    for j in range(8):
        add(w, p, f"c{j}", "MP-PC-01", "35 Solar  Street lights" if j % 2 else "35 solar street lights.", 500_000.0, 30, 0, "Firm", "5", "PWD")
        add(w, p, f"k{j}", "MP-PC-01", "Community hall", 500_000.0, 30, 0, "Firm", "5", "PWD")
    c = run(w, p, placed={f"k{j}" for j in range(8)})["copied"]
    assert c["works"] == 8 and c["paid"] == 4_000_000 and c["of_paid"] == 8_000_000
    assert [(g["works"], g["name"]) for g in c["groups"]] == [(8, "Firm")]
    assert not run(w, p, placed=set(), silent={"MP-PC-01"})["copied"]["groups"]


@pytest.mark.parametrize("low, high, found", [
    (("35 NAG SOLAR STREET LIGHTS KA INSTTALATION", 1157705), ("15 NAG 40 WATT SOLAR STREET LIGHT KI STHAPANA", 703185), True),
    (("Rangmanch nirman", 200000), ("Rangmanch nirman", 300000), False),                          # round sums are allotments
    (("RCC bench three seater", 63635), ("RCC bench three seater", 127270), False),               # two benches
    (("Water tanker 5000 litre", 199604), ("Water tanker 5000 litre with chiller", 480118), False),   # something more was bought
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
    assert standout.run(pd.DataFrame(w).iloc[:0], pd.DataFrame(p), set(), TODAY)["copied"] is None
