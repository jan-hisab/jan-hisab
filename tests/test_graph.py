"""Who gave money to whom: circles, lines, and the small files the page opens them from."""
import json
from collections import defaultdict

import pandas as pd
import pytest

from janhisab import graph
from tests.test_india import built  # noqa: F401


def whole(folder):
    """Every circle and line written, checking that each file tells the same about them."""
    nodes, lines, parts = {}, {}, {}
    for f in [*folder.glob("near/*.json"), *folder.glob("payee/*.json"), *folder.glob("seat/*.json")]:
        d = json.loads(f.read_text(encoding="utf-8"))
        part = parts[f"{f.parent.name}/{f.stem}"] = d if f.parent.name == "near" else d["net"]
        for i, n in part["n"].items():
            assert nodes.setdefault(i, n) == n
        for a, b, *rest in part["e"]:
            assert a in part["n"] and b in part["n"]
            rest[4] = [[part["w"][w], *x] for w, *x in rest[4]]
            assert lines.setdefault((a, b), rest) == rest
    return nodes, lines, parts


def adds_up(nodes, lines, parts):
    came, went, ties = defaultdict(float), defaultdict(float), defaultdict(int)
    for (a, b), line in lines.items():
        came[b], went[a] = came[b] + line[0], went[a] + line[0]
        ties[a], ties[b] = ties[a] + 1, ties[b] + 1
    for i, (_, amount, links, file, more, *_) in nodes.items():
        assert ties[i] == links, i
        if i != "g":
            assert came[i] == pytest.approx(amount, abs=5), i
        if i[0] in "mdo":                      # what did not go on is written on the circle
            assert went[i] + more[-1] == pytest.approx(amount, abs=5), i
        if file:                               # one file is enough to open every link of a circle
            assert sum(i in line[:2] for line in parts[file]["e"]) == links, i
        else:
            assert links == 1, i


def says_why(nodes, lines, parts):
    """Whoever has money worth asking about says which questions it is in, and every file has those questions."""
    for asked, asks in [(n[6], n[7]) for n in nodes.values() if len(n) > 5] + [(x[5], x[7]) for x in lines.values()]:
        assert max((a[1] for a in asks), default=0) <= asked + 1 and sum(a[1] for a in asks) >= asked - 1
        assert asks == sorted(asks, key=lambda a: -a[1])
    for part in parts.values():
        used = {a[0] for n in part["n"].values() if len(n) > 5 for a in n[7]} | {a[0] for e in part["e"] for a in e[9]}
        assert used == set(part["q"]) and not any("ids" in q or "block" in q for q in part["q"].values())


def test_the_files_lose_nothing(built):  # noqa: F811
    _, tmp = built
    nodes, lines, parts = whole(tmp / "out")
    adds_up(nodes, lines, parts)
    assert nodes["g"][1:3] == [20_000_000, 2]
    assert nodes["m-bihar.aurangabad-18"] == ["A Kumar", 10_000_000, 2, "seat/bihar.aurangabad", ["bihar.aurangabad", 3_700_000]]
    assert nodes["d-bihar-gaya"][:3] == ["Gaya", 6_300_000, 2]
    payee, = [i for i in nodes if i[0] == "p"]
    assert nodes[payee][1:5] == [8_100_000, 2, f"payee/{payee[2:]}", [9, 0]]                 # one vendor number, paid in two states
    office, = [a for a, b in lines if b == payee and lines[a, b][0] == 6_300_000]
    assert lines[office, payee] == [6_300_000, 7, "2025-02-05", "2025-02-05", [["Lighting", 6_300_000, 7]], 6_300_000, [["bihar.aurangabad", 6_300_000]], nodes[payee][7]]
    says_why(nodes, lines, parts)
    assert lines["m-bihar.aurangabad-18", "d-bihar-gaya"][2] == "2025-01-05"                  # approved on, not paid on
    one = json.loads((tmp / "out" / "payee" / f"{payee[2:]}.json").read_text(encoding="utf-8"))
    assert (one["paid"], one["works"], [s for s, _ in one["seats"]]) == (8_100_000, 9, ["bihar.aurangabad", "uttar-pradesh.aurangabad"])
    assert json.loads((tmp / "out" / "hubs.json").read_text(encoding="utf-8")) == [[payee[2:], one["name"], 2, 1, 8_100_000]]


def test_the_page_starts_with_whole_chains(built):  # noqa: F811
    _, tmp = built
    for f in (*(tmp / "out" / "seat").glob("*.json"), *(tmp / "out" / "payee").glob("*.json")):
        net = json.loads(f.read_text(encoding="utf-8"))["net"]
        start, seen, todo = set(net["start"]), {net["start"][0]}, [net["start"][0]]
        while todo:
            i = todo.pop()
            for a, b, *_ in net["e"]:
                for x, y in ((a, b), (b, a)):
                    if x == i and y in start - seen:
                        seen.add(y)
                        todo.append(y)
        assert seen == start and {i[0] for i in start} >= set("mdop")
    assert net["start"][0][0] == "p"                                                          # a payee's page has the payee in the middle


def made(closed=()):
    mps = pd.DataFrame([{"constituency_id": "a.x", "term": t, "mp": n, "limit": v} for t, n, v in ((17, "Dr. Ram Lal", 3e6), (18, "Ram Lal", 9e6), (18, "Nobody", 0.0))] + [{"constituency_id": "a.y", "term": 18, "mp": "New", "limit": 5e6}])
    w = pd.DataFrame([{"id": str(i), "constituency_id": "a.x" if i % 3 else "a.y", "term": 17 + i % 2 if i % 3 else 18, "district": f"D{i % 6}", "sanctioned_amount": 5e5, "sanctioned_on": pd.NaT, "sector": "1.1 Roads"} for i in range(12)])
    pay = pd.DataFrame([{"work_id": str(i), "constituency_id": w.constituency_id[i], "vendor_name": f"Firm {i % 9}", "vendor_id": str(i % 9), "entity": str(i % 9), "ia": f"Office {i % 7}", "amount": 4e5, "paid_on": pd.NaT} for i in range(10)]
                       + [{"work_id": "1", "constituency_id": "a.x", "vendor_name": "Small", "vendor_id": "77", "entity": "77", "ia": "Office 1", "amount": 40_000.0, "paid_on": pd.NaT}])
    return graph.Graph(w, pay, mps, [{"q": "same", "id": "s1", "ids": ["1"], "seat": "a.x", "n": 1}], closed).rows()


def test_one_mp_in_two_terms_is_one_circle_and_small_payees_are_counted_not_named():
    g = made()
    assert {i: n[:2] for i, n in g.nodes.items() if i[0] == "m"} == {"m-a.x-18": ["Ram Lal", 12_000_000], "m-a.y-18": ["New", 5_000_000]}
    parts = dict(g.files())
    parts |= {"seat/a.x": g.seat("a.x"), "seat/a.y": g.seat("a.y")} | {f"payee/{i[2:]}": g.one(i[2:]) for i, n in g.nodes.items() if i[0] == "p" and n[3]}
    adds_up(g.nodes, {k: x[2:] for k, x in g.lines.items()}, parts)
    assert not any(n[0] == "Small" for n in g.nodes.values()) and [n[4] for n in g.nodes.values() if n[0] == "Office 1"] == [[1, 40_000]]
    assert sum(x[7] for (a, _), x in g.lines.items() if a[0] == "o") == 400_000


def test_no_page_for_a_payee_of_a_silent_seat():
    assert any(n[3] for i, n in made().nodes.items() if i[0] == "p") and not any(n[3] for i, n in made({"a.x", "a.y"}).nodes.items() if i[0] == "p")


@pytest.mark.parametrize("asked, amount, level", [
    (0, 5e7, 0), (0, 0, 0), (4e6, 5e7, 0),                 # nothing, or less than a tenth
    (5e6, 5e7, 1), (9e6, 9e6, 1), (2.4e7, 5e7, 1),         # a part; all of a small sum; a crore, but not most of it
    (2.6e7, 5e7, 2), (1e7, 1e7, 2),
])
def test_how_red(asked, amount, level):
    assert graph.level(asked, amount) == level
