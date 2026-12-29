"""Why an office or a payee stands out: what is far from usual, next to others like it.

graph.py says how much of its money has a question (the colour). This module measures each one on several signs, puts it
beside the others of its kind in the same state with about as many works, and keeps only the signs on which it is far from them, the largest
gap first. Nothing is written by hand for anyone: the page turns [sign, here, usual, ...] into words and two bars.

  same    works whose description is used again and again by one office, so that they cannot be told apart
  one     payee: its part of what a seat paid to private names, next to the largest name of a usual seat; office: the part of its money that went to one private name
  under   works approved just under a round sum
  late    works paid in full that were not marked complete within six months
  fast    days from approval to the last payment, next to works of the same kind and size in the state

Tried and left out: many works approved on one day (a usual firm has half of its works approved on one day), and the price of an item next to
other seats (states buy different sizes: a high mast light is Rs 10 lakh across Bihar and half of that elsewhere). For the same reason
everything here is compared inside one state. A sign is a reason to ask; none of them says why something happened."""
from collections import defaultdict

import numpy as np
import pandas as pd

LEAST = 5                   # works; a share of fewer says nothing
LIKE = 100                  # how many others it is compared with at most, those nearest in number of works
STATE = 40                  # a state with fewer to compare is taken together with the other small ones, as in standout.names()
RARE, GAP, TIMES = .05, .2, 2   # at most one in twenty of them is as high, and it is this much, and this many times, above their average
SAME_RARE = .2              # copied descriptions are what most questions are about, and some states have many; one in five may be as high
ROUND = np.array([5e5, 10e5, 15e5, 20e5, 25e5, 50e5, 100e5])
SEAT = 10_000_000           # a seat that paid private names less than this has no usual largest name


def _far(here, others, rare=RARE):
    """(their average, the part of them that is as high) when this is far above them, else None."""
    others = others[~np.isnan(others)]
    if np.isnan(here) or len(others) < 20:
        return None
    usual, high = float(others.mean()), float((others >= here).mean())
    return (usual, high) if high <= rare and here - usual >= GAP and here >= TIMES * usual else None


def _table(pay, x, key):
    c = pay[pay[key].notna()].groupby([key, "work_id"]).amount.sum().reset_index().join(x[["sanctioned_amount", "copied", "late", "days", "usual"]], on="work_id", how="inner")
    a = c.sanctioned_amount.to_numpy(float)[:, None]
    c["under"] = ((a < ROUND) & (a >= .95 * ROUND)).any(axis=1)
    g = c.groupby(key)
    sums = c[c.under].groupby([key, "sanctioned_amount"]).size().sort_values(ascending=False, kind="stable").reset_index().drop_duplicates(key).set_index(key).sanctioned_amount
    f = pd.DataFrame({"n": g.size(), "same": g.copied.sum(), "under": g.under.sum(), "late": g.late.sum(), "old": g.late.count(), "days": g.days.median(), "usual": g.usual.median()})
    f["at"] = sums
    f = f[f.n >= LEAST].copy()
    f["fast"] = np.log((f.usual + 7) / (f.days + 7))
    return f


def signs(pay, x) -> dict:
    """id -> [[sign, here, usual, part of the others as high, how many, of how many, place, the commonest sum]...], largest gap first.
    place: for "one" the seat, else the state it is compared in ("" for several small ones).
    the commonest sum: for "under" only. An empty list: compared, and not far from the others on any sign; no entry: too few works.
    pay: graph.py's payments (o office, p payee, public). x: standout.py's works, by id."""
    private = pay[(pay.entity != "") & ~pay.public.astype(bool)] if "public" in pay else pay[pay.entity != ""]
    out = defaultdict(list)
    in_seat = private.groupby("constituency_id").amount.sum()
    in_seat = in_seat[in_seat >= SEAT]
    part = private[private.p.notna()].groupby(["constituency_id", "p"]).amount.sum().reset_index()
    part = part[part.constituency_id.isin(in_seat.index)]
    part["share"] = part.amount / part.constituency_id.map(in_seat)
    top = part.groupby("constituency_id").share.max().to_numpy()
    for r in part.sort_values("share", ascending=False).drop_duplicates("p").itertuples():
        if far := _far(r.share, top, .1):
            out[r.p].append(["one", r.share, *far, 0, 0, r.constituency_id, 0])
    compared: list = []
    open_ = set(pay[pay.public.astype(bool)].p.dropna()) if "public" in pay else set()
    main = {k: pay[pay[k].notna()].assign(state=pay.constituency_id.str.split(".").str[0]).groupby([k, "state"]).amount.sum().sort_values(ascending=False, kind="stable").reset_index().drop_duplicates(k).set_index(k).state for k in "op"}
    for key in "op":
        f = _table(pay, x, key)
        if key == "o":
            f["one"] = private.groupby(["o", "entity"]).amount.sum().groupby(level=0).max() / pay.groupby("o").amount.sum()
        f["kind"], f["state"] = [i in open_ for i in f.index], main[key].reindex(f.index)
        few = f.groupby(["kind", "state"]).n.transform("size") < STATE
        f.loc[few, "state"] = ""
        compared.extend(f.index)
        for (_, state), g in f.groupby(["kind", "state"]):
            g = g.sort_values("n", kind="stable")
            v = {"same": g.same / g.n, "under": g.under / g.n, "late": (g.late / g.old).where(g.old >= LEAST), "fast": g.fast, **({"one": g.one} if key == "o" else {})}
            v = {k: s.to_numpy(float) for k, s in v.items()}
            for i, r in enumerate(g.itertuples()):
                lo = max(0, min(i - LIKE // 2, len(g) - LIKE - 1))
                for k, s in v.items():
                    near = np.delete(s[lo:lo + LIKE + 1], i - lo)          # lo <= i, always
                    if k == "fast":
                        near = near[~np.isnan(near)]
                        if len(near) >= 20 and s[i] >= np.log(TIMES) and (near >= s[i]).mean() <= RARE:
                            out[r.Index].append([k, float(r.days), float(r.usual), float((near >= s[i]).mean()), 0, 0, state, 0])
                    elif far := _far(s[i], near, SAME_RARE if k == "same" else RARE):
                        many = {"same": (r.same, r.n), "under": (r.under, r.n), "late": (r.late, r.old)}.get(k, (0, 0))
                        out[r.Index].append([k, float(s[i]), *far, int(many[0]), int(many[1]), state, int(r.at) if k == "under" else 0])
    gap = lambda s: np.log((s[2] + 7) / (s[1] + 7)) if s[0] == "fast" else np.log((s[1] + .05) / (s[2] + .05))  # noqa: E731
    return {i: [] for i in compared} | {i: [[s[0], *(round(v, 1 if s[0] == "fast" else 3) for v in s[1:3]), round(s[3], 3), *s[4:]] for s in sorted(l, key=lambda s: -gap(s))] for i, l in out.items()}

