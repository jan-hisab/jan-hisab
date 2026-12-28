"""What stands out in the record, found by the data itself.

The rules in anomalies.py ask "is this over a limit?". This module asks two other questions, with
nothing but counting, so that it runs on every refresh and anyone can check it by hand:

1. names():    is this payee unlike the other payees, in several unrelated ways at once?
               Each payee is ranked against all the others on six tests. Being near the top of one
               test means little: someone always is. So the ranks are put together, and then
               shuffled among the payees thousands of times to see how often plain luck produces a
               name as unusual. Only names that luck hardly ever produces are listed.
2. copied():   which money cannot be followed to a place, because many works carry word for word the
               same description and none of them names a place we can find?
3. prices():   where did one seat pay two prices for what reads as the same thing?

2 and 3 are plain facts about the record and need no statistics. Nothing here says why something
happened, and none of it is a finding about anyone's conduct."""
import json
import re

import numpy as np
import pandas as pd

from .anomalies import CONFIG, quantity
from .flows import FULL, classify

TESTS = ["share", "offices", "price", "copied", "speed", "late"]
_LEGAL = {"pvt", "private", "ltd", "limited", "llp", "ms", "m", "s", "mr", "mrs", "shri", "smt", "mp"}


def words(t) -> str:
    """A description in lower case with single spaces and no punctuation. Vowel signs are kept."""
    return " ".join(re.sub(r"[^\w\u0900-\u097F]+", " ", str(t or "").lower()).split())


def _name(s, places) -> str:
    """A name without legal suffixes and the names of districts, so spellings of one firm agree."""
    all_ = words(s).split()
    return " ".join(x for x in all_ if x not in _LEGAL and x not in places) or " ".join(all_)


def _office(s) -> str:
    s = words(s).replace("public works", "pwd")
    return re.sub(r"\b(department|deparment|executive|engineer|and|office)\b|\s", "", s)


def _floor(k, n, z=1.64):
    """The share k of n, made smaller the fewer works it rests on (Wilson lower bound): 5 of 5 says less than 160 of 163."""
    if not n:
        return np.nan
    q = k / n
    return (q + z * z / 2 / n - z * np.sqrt(q * (1 - q) / n + z * z / 4 / n / n)) / (1 + z * z / n)


def _near(a, v):
    return (a >= .99 * v) & (a <= 1.01 * v)


def prepare(w, pay, placed, today):
    """(works that were paid for, payments to names that are not public bodies). `placed`: ids of works with a known place."""
    w = w[w.constituency_id.notna() & (w.sanctioned_amount > 0)].copy()
    w["sanctioned_amount"] = w.sanctioned_amount.astype(float)
    w["sanctioned_on"], w["completed_on"] = pd.to_datetime(w.sanctioned_on), pd.to_datetime(w.completed_on)
    w["text"] = w.title.map(words)
    w["placed"] = w.id.isin(placed)
    w["copied"] = (w.groupby(["constituency_id", "text"]).id.transform("size") > 1) & ~w.placed
    pay = pay[(pay.amount > 0) & pay.work_id.isin(w.id)].copy()
    pay["paid_on"] = pd.to_datetime(pay.paid_on)
    pay["office"] = pay.ia.map(_office)
    pay["kind"] = pay.vendor_name.map(lambda n: classify(n)[0])
    districts = {x for d in w.district.dropna().unique() for x in words(d).split()}
    pay["name"] = pay.vendor_name.map(lambda n: _name(n, districts))
    private = pay[pay.kind == "other"].copy()
    private["key"] = _join_numbers(private)
    x = w.merge(pay.groupby("work_id").agg(paid=("amount", "sum"), last=("paid_on", "max")), left_on="id", right_index=True)
    first = private.groupby("work_id")
    x["key"], x["office"] = x.id.map(first.key.first()), x.id.map(first.office.first())
    full = x.paid >= FULL * x.sanctioned_amount
    x["days"] = (x["last"] - x.sanctioned_on).dt.days.clip(lower=0).where(full)
    # paid in full over six months ago: marked complete within six months of that?
    old = full & ((pd.Timestamp(today) - x["last"]).dt.days > 180)
    x["late"] = (x.completed_on.isna() | ((x.completed_on - x["last"]).dt.days > 180)).astype(float).where(old)
    # how fast works of the same type and about the same size (within a doubling) are usually paid
    x["size"] = np.log2(x.sanctioned_amount).round()
    g = x[full].groupby(["sector", "size"]).days.agg(usual="median", peers="size")
    x = x.merge(g, left_on=["sector", "size"], right_index=True, how="left")
    x["faster"] = np.log((x.usual + 7) / (x.days + 7)).where(x.peers >= 10)
    return x, private


def _join_numbers(p) -> list:
    """One payee can have several vendor numbers. Two are taken as one payee only when the name agrees
    and the same office paid both; a shared name alone is not enough."""
    up: dict = {}

    def top(a):
        while up.setdefault(a, a) != a:
            a = up[a]
        return a
    ids = [str(i) if isinstance(i, str) and i else f"n:{n}" for i, n in zip(p.vendor_id, p.vendor_name)]
    seen: dict = {}
    for i, n, o in zip(ids, p.name, p.office):
        j = seen.setdefault((n, o), i)
        if n:
            up[top(i)] = top(j)
    return [top(i) for i in ids]


def measure(x, private, cfg) -> pd.DataFrame:
    """The six tests for every payee with enough works and money to judge."""
    seat_total = private.groupby("constituency_id").amount.sum()
    office_total = private.groupby("office").amount.sum()
    late = x.groupby("constituency_id").late.agg(["sum", "count"])
    rows = []
    for key, g in x[x.key.notna()].groupby("key"):
        p = private[(private.key == key)]
        amount = p.amount.sum()
        if len(g) < cfg["min_works"] or amount < cfg["min_amount"]:
            continue
        by_seat = p.groupby("constituency_id").amount.sum()
        by_office = p.groupby("office").amount.sum()
        main = by_seat.idxmax()
        r = {"key": key, "name": p.vendor_name.mode()[0], "numbers": sorted({str(i) for i in p.vendor_id.dropna()}),
             "seats": list(by_seat.sort_values(ascending=False).index), "amount": amount, "works": len(g),
             "paid_by": list(p.groupby("ia").amount.sum().sort_values(ascending=False).index[:12]), "offices_all": int(p.office.nunique())}
        # 1. its share of what the seat paid to names that are not public bodies
        shares = by_seat / seat_total[by_seat.index]
        r["share"], r["share_seat"] = shares.max(), shares.idxmax()
        # 2. separate offices that each gave it at least half of such money
        r["offices"] = int(sum(by_office[o] >= .5 * office_total[o] and by_office[o] >= cfg["min_office_amount"] for o in by_office.index))
        # 3. works that are described differently, yet cost the same to within 1%
        a = g.assign(shape=g.text.str.replace(r"\d+", "#", regex=True)).drop_duplicates("shape").sanctioned_amount.to_numpy()
        if len(a) >= cfg["min_works"]:
            v = max(a, key=lambda v: _near(a, v).sum())
            n = int(_near(a, v).sum())
            r.update(price=_floor(n, len(a)), price_n=n, price_of=len(a), price_at=float(v))
        # 4. works nobody can tell apart from the record
        r.update(copied=_floor(g.copied.sum(), len(g)), copied_n=int(g.copied.sum()))
        # 5. paid in full sooner than similar works. A few works count for less.
        f = g[g.faster.notna()]
        if len(f) >= cfg["min_works"]:
            r.update(speed=f.faster.median() * min(1, len(f) / 8) ** .5, days=float(f.days.median()), days_usual=float(f.usual.median()))
        # 6. paid in full, and marked complete late or not at all, beside other works in the same seat
        n = g.late.dropna()
        if len(n) >= cfg["min_works"]:
            rest = (late.loc[main, "sum"] - n[g.constituency_id == main].sum(), late.loc[main, "count"] - (g.constituency_id[n.index] == main).sum())
            usual = rest[0] / rest[1] if rest[1] else 0
            r.update(late=_floor(n.sum(), len(n)) - usual, late_n=int(n.sum()), late_of=len(n), late_usual=usual)
        rows.append(r)
    f = pd.DataFrame(rows)
    for t in TESTS:
        if len(f) and t not in f:
            f[t] = np.nan
    return f


def combine(f, cfg) -> pd.DataFrame:
    """Put the six ranks together, and ask how often luck alone would do the same.

    rank_t  = the part of all payees that did at least as much on a test (0.01: the top one in a hundred)
    score   = the ranks multiplied together, as a sum of logarithms; a test that does not apply counts as nothing
    luck    = how many payees reach this score, on average, when each test's results are dealt out at random
    false_share = luck / names that really reach it: the part of a list ending here that luck would explain
    """
    if f.empty:
        return f.assign(score=[], luck=[], false_share=[])
    ranks = pd.DataFrame({t: f[t].rank(ascending=False, method="average") / max(1, f[t].notna().sum()) for t in TESTS})
    points = -np.log10(ranks).fillna(0).to_numpy()
    score, n = points.sum(1), cfg["shuffles"]
    has = [np.flatnonzero(f[t].notna()) for t in TESTS]
    rng, reach = np.random.default_rng(cfg["seed"]), np.zeros(len(f))
    for _ in range(n):
        z = np.zeros(len(f))
        for j, h in enumerate(has):
            z[h] += points[rng.permutation(h), j]
        z.sort()
        reach += len(z) - np.searchsorted(z, score - 1e-9)
    f = f.assign(score=score, luck=np.maximum(reach, 1) / n, **{f"rank_{t}": ranks[t] for t in TESTS})
    f["false_share"] = f.luck / f.score.rank(ascending=False, method="max")
    return f


def names(x, private, cfg) -> dict:
    f = combine(measure(x, private, cfg), cfg)
    if f.empty:
        return {"tested": 0, "found": [], "all": {}}
    ok = f.sort_values("score", ascending=False)
    # the longest list, from the top, in which luck explains no more than the allowed part
    good = np.flatnonzero(ok.false_share.to_numpy() <= cfg["max_false_share"])
    ok = ok.iloc[:good[-1] + 1 if len(good) else 0].sort_values("amount", ascending=False)
    found = []
    for r in ok.to_dict("records"):
        found.append({**{k: _plain(v) for k, v in r.items()}, "odd": [t for t in TESTS if r[f"rank_{t}"] <= cfg["odd_rank"]],
                      "row": int(f.index[f.key == r["key"]][0])})
    # the other payees are drawn as dots only, so their names are not published here
    return {"tested": len(f), "found": found, "all": {t: [_plain(v) for v in f[t]] for t in TESTS}}


def _plain(v):
    if isinstance(v, (list, str)) or v is None:
        return v
    if pd.isna(v):
        return None
    return int(v) if float(v).is_integer() else round(float(v), 4)


def copied(x, pay, cfg) -> dict:
    """Paid works that share a description word for word with another in the seat, and name no place we can find."""
    d = x[x.copied]
    groups = []
    for (seat, _), g in d.groupby(["constituency_id", "text"]):
        if len(g) >= cfg["min_works"] and g.paid.sum() >= cfg["min_amount"]:
            mine = pay[pay.work_id.isin(g.id)].groupby("vendor_name").amount.sum().sort_values(ascending=False)
            groups.append({"seat": seat, "title": " ".join(str(g.title.iloc[0]).split()), "works": len(g), "paid": round(float(g.paid.sum())),
                           "amounts": sorted((round(v) for v in g.paid), reverse=True), "name": mine.index[0] if mine.iloc[0] >= .5 * mine.sum() else None,
                           "kind": re.sub(r"^\d+(\.\d+)*\s+", "", g.sector.mode()[0]) if g.sector.notna().any() else None,
                           "from": str(g.sanctioned_on.min().date()) if g.sanctioned_on.notna().any() else None,
                           "to": str(g.sanctioned_on.max().date()) if g.sanctioned_on.notna().any() else None})
    groups.sort(key=lambda r: -r["paid"])
    return {"works": len(d), "paid": round(float(d.paid.sum())), "of_works": len(x), "of_paid": round(float(x.paid.sum())), "groups": groups}


# words that say how something is counted or handed over, not what it is
_FILLER = re.compile(r"^(?:nag|nos?|qty|quantity|numbers?|work|works|kar[iy]*a?|inst\w*|sth?apa\w*|fit\w*|fix\w*|purchase|supply|providing|kha?rid\w*|"
                     r"lagan\w*|the|of|and|for|with|in|at|to|on|as|per|by|ka|ki|ke|me|mein|se|par|hetu|new|various|implement\w*|agency|rs|only|each|note|"
                     r"का|की|के|में|हेतु|कार्य|नग|एवं|और)$")
_SPEC = re.compile(r"^(?:watt|w|kw|kva|hp|mtr|meter|metre|feet|ft|mm|ltr|liters?|litres?|lit|led|capacity|size|tyres?|tier|model|gauge)$")
_COUNT = re.compile(r"(?i)(?<![\d.x×*/])(\d{1,3})\s*(?:nag\b|नग|nos?\b\.?)|^\s*(\d{1,3})[\s-]+(?!watt|w\b|mtr|met|feet|ft|lit|ltr|mm)[a-z\u0900-\u097F]")


def count_items(title) -> int:
    n = quantity(title)
    if n:
        return n
    m = _COUNT.search(str(title or ""))
    return max(1, int(m[1] or m[2])) if m else 1


def _item(title) -> frozenset:
    """What was bought: the words of a description without numbers, counting words and sizes."""
    out = set()
    for t in words(title).split():
        if any(c.isdigit() for c in t) or len(t) < 2 or _FILLER.match(t) or _SPEC.match(t):
            continue
        out.add(t[:-1] if len(t) > 3 and t.endswith("s") else t)
    return frozenset(out)


def prices(x, pay, cfg) -> list[dict]:
    """Two prices in one seat for what reads as the same item. Only batches count: several works with the
    same words and the same amount, so that one odd entry cannot make a pair. Left out, because they show
    nothing: round sums (an allotment, not a price), exact multiples (two of the item), and a dearer item
    whose description names something the cheaper one does not. Sizes and dates may differ and are shown,
    since they can explain the price."""
    who = pay.groupby("work_id").vendor_name.first()
    b = []
    for (seat, sector, text, amount), g in x.assign(rupees=x.sanctioned_amount.round()).groupby(["constituency_id", "sector", "text", "rupees"]):
        title = " ".join(str(g.title.iloc[0]).split())
        item = _item(title)
        if len(g) >= cfg["min_works"] and len(item) >= 2 and amount % 1000:
            n = count_items(title)
            b.append({"seat": seat, "sector": sector, "item": item, "title": title, "items": n, "unit": amount / n, "works": len(g),
                      "on": str(g.sanctioned_on.min().date()) if g.sanctioned_on.notna().any() else None,
                      "names": list(g.id.map(who).dropna().value_counts().index[:2])})
    best: dict = {}
    for lo in b:
        for hi in b:
            if lo["seat"] != hi["seat"] or lo["sector"] != hi["sector"] or not hi["item"] <= lo["item"] or hi["unit"] < cfg["min_ratio"] * lo["unit"]:
                continue
            times = hi["unit"] / lo["unit"]
            if times > 1.5 and abs(times - round(times)) < .02:
                continue
            extra = (hi["unit"] - lo["unit"]) * hi["items"] * hi["works"]
            k = (lo["seat"], hi["title"], hi["unit"])
            if extra >= cfg["min_extra"] and (k not in best or extra > best[k]["extra"]):
                side = lambda r: {i: v for i, v in r.items() if i not in ("seat", "sector", "item")}  # noqa: E731
                best[k] = {"seat": lo["seat"], "ratio": round(hi["unit"] / lo["unit"], 3), "extra": round(extra), "low": side(lo), "high": side(hi)}
    return sorted(best.values(), key=lambda r: -r["extra"])


def run(w, pay, placed, today, silent=()) -> dict:
    """Everything for the page. Seats in election silence are left out of what is shown, though they still count
    towards what is usual."""
    cfg = json.loads(CONFIG.read_text(encoding="utf-8"))["standout"]
    if w.empty or pay.empty:
        return {"names": {"tested": 0, "found": [], "all": {}}, "copied": None, "prices": [], "rules": cfg}
    x, private = prepare(w, pay, placed, today)
    n, c, p = names(x, private, cfg["names"]), copied(x, pay, cfg["copied"]), prices(x, pay, cfg["prices"])
    n["found"] = [r for r in n["found"] if not set(r["seats"]) & set(silent)]
    c["groups"] = [g for g in c["groups"] if g["seat"] not in silent]
    return {"names": n, "copied": c, "prices": [r for r in p if r["seat"] not in silent], "rules": cfg}
