"""The reasons shown for a red or orange name: found by comparing, never written for one name."""
import pandas as pd

from janhisab import reasons


def found(rows):
    return {i: s for i, s in reasons.signs(*record(rows)).items() if s}


def record(rows):
    """rows: (state, payee, works, copied, amount of each, days)."""
    works, pay = {}, []
    for state, name, n, copied, amount, days in rows:
        for i in range(n):
            k = f"{state}-{name}-{i}"
            works[k] = {"sanctioned_amount": amount, "copied": i < copied, "late": 0.0, "days": days, "usual": 60.0}
            # every payee has an office of its own, and seats are too small to have a usual largest name
            pay.append({"work_id": k, "constituency_id": f"{state}.s{i % 3}", "o": f"o-{state}-{name}", "p": f"p-{state}-{name}", "entity": f"{state}-{name}", "amount": 1000.0, "public": False})
    return pd.DataFrame(pay), pd.DataFrame.from_dict(works, orient="index")


def usual(state, n=50, copied=0, amount=3e5, days=60):
    return [(state, f"f{i}", 10, copied, amount, days) for i in range(n)]


def test_what_is_far_from_the_others_is_a_reason_with_both_numbers():
    s = found(usual("a") + [("a", "x", 10, 9, 3e5, 60)])
    assert s["p-a-x"] == [["same", .9, 0.0, 0.0, 9, 10, "a", 0]]
    assert set(s) == {"p-a-x", "o-a-x"}                                  # and nobody else has one


def test_what_the_whole_state_does_is_no_reason():
    here = [("a", "x", 10, 0, 498_000.0, 60)]
    assert found(usual("a", amount=498_000.0) + usual("b") + here) == {}
    s = found(usual("a") + usual("b", amount=498_000.0) + here)
    assert s["p-a-x"] == [["under", 1.0, 0.0, 0.0, 10, 10, "a", 498_000]] and not any("-b-" in i for i in s)


def test_a_round_sum_itself_and_a_small_number_of_works_are_no_reason():
    assert found(usual("a") + [("a", "x", 10, 0, 500_000.0, 60), ("a", "y", 4, 4, 498_000.0, 1)]) == {}
    s = reasons.signs(*record(usual("a") + [("a", "y", 4, 4, 498_000.0, 1)]))
    assert "p-a-y" not in s and s["p-a-f1"] == []                         # too few to compare; compared, and nothing found


def test_much_faster_than_works_like_it_and_the_largest_gap_first():
    s = found(usual("a", copied=2) + [("a", "x", 10, 9, 3e5, 2)])["p-a-x"]
    assert [x[0] for x in s] == ["fast", "same"] and s[0][1:3] == [2.0, 60.0] and s[1][1:3] == [.9, .2]
