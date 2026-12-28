"""What stands out in the record, found by the data itself.

The rules in anomalies.py ask "is this over a limit?". This module asks two other questions, with
nothing but counting, so that it runs on every refresh and anyone can check it by hand:

1. names():    is this payee unlike the other payees, in several unrelated ways at once?
               Each payee is ranked against the others in its state on six tests. Being near the top of one
               test means little: someone always is. So the ranks are put together, and then
               shuffled among the payees thousands of times to see how often plain luck produces a
               name as unusual. Only names that luck hardly ever produces are listed.
2. copied():   which works cannot be told apart, because one office entered five or more of them in one
               seat with word for word the same description?
3. prices():   where did one seat pay two prices for what reads as the same thing?

2 and 3 are plain facts about the record and need no statistics. Nothing here says why something
happened, and none of it is a finding about anyone's conduct."""
import itertools
import json
import re

import numpy as np
import pandas as pd
from rapidfuzz import fuzz

from .anomalies import _ELSEWHERE, CONFIG, quantity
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
    """An office's name without titles and spaces, so that the ways of writing one office agree."""
    s = words(s).replace("public works", "pwd")
    s = re.sub(r"\bu ?p (?:small|laghu) (?:industr\w+|udyog) (?:corporation|corp|nigam)\b|\bu ?p ?s ?i ?c\b", "upsic", s)
    return re.sub(r"\b(?:department|deparment|executive|engineer|eng|ee|and|the|of|office|officer|area|man[ea]ger|ao|ltd|limited)\b|\s", "", s)


def _separate(offices) -> list[str]:
    """Offices that are really different: two names that differ by a letter or two are one office,
    unless a number tells them apart (Division 1, Division 2)."""
    out: list = []
    for o in sorted(offices, key=lambda o: (len(o), o)):
        digits = re.sub(r"\D", "", o)
        if not any(re.sub(r"\D", "", b) == digits and fuzz.ratio(o, b) >= 90 for b in out):
            out.append(o)
    return out


# bodies of the state, in any state and however they are spelt; they are not chosen the way a contractor is
_PUBLIC = re.compile(r"(?i)\b(?:authority|nigam|board|parishad|habitat|nirmith?i|corporation of|municipal\w*|corporation|directorate|commission\w*|"
                     r"collector\w*|welfare|wwb|cess|magistrate|treasury|block development|b\.?d\.?o|zill?a|district|university|state|junior engineer|assistant engineer|deputy manager|block|gram panchayat|sarpanch|secretary|"
                     r"chairman|kridl|keltron|ksedc|kerala electrical and allied\w*|united electrical industries|steel industries kerala|energy development agency|government|govt)\b")


def _floor(k, n, z=1.64):
    """The share k of n, made smaller the fewer works it rests on (Wilson lower bound): 5 of 5 says less than 160 of 163."""
    if not n:
        return np.nan
    q = k / n
    return (q + z * z / 2 / n - z * np.sqrt(q * (1 - q) / n + z * z / 4 / n / n)) / (1 + z * z / n)


def _near(a, v):
    return (a >= .99 * v) & (a <= 1.01 * v)


# an office of one village: its name already says where the work is
_VILLAGE = re.compile(r"(?i)\bgram|\bg\.? ?p\b|village|sarpanch|panchayat secretary|ग्राम")
SAME = 5                    # this many works with the same words cannot be told apart by a reader


def kinds(pay) -> dict:
    """Name -> "other" for a contractor or a person, anything else for a public body.
    Someone who also appears as the office that carries out works is not only a contractor."""
    offices = {_name(n, ()) for n in pay.ia.dropna().unique()}
    return {n: "agency" if _name(n, ()) in offices or _PUBLIC.search(n) else classify(n)[0] for n in pay.vendor_name.dropna().unique()}


def prepare(w, pay, today):
    """(works that were paid for, payments to names that are not public bodies)."""
    w = w[w.constituency_id.notna() & (w.sanctioned_amount > 0)].copy()
    w["sanctioned_amount"] = w.sanctioned_amount.astype(float)
    w["sanctioned_on"], w["completed_on"] = pd.to_datetime(w.sanctioned_on), pd.to_datetime(w.completed_on)
    w["text"] = w.title.map(words)
    if "state" not in w:
        w["state"] = ""
    pay = pay[(pay.amount > 0) & pay.work_id.isin(w.id)].copy()
    pay["paid_on"] = pd.to_datetime(pay.paid_on)
    pay["office"] = pay.ia.map({n: _office(n) for n in pay.ia.dropna().unique()}).fillna("")
    pay["kind"] = pay.vendor_name.map(kinds(pay))
    districts = {x for d in w.district.dropna().unique() for x in words(d).split() if len(x) > 3}
    pay["name"] = pay.vendor_name.map({n: _name(n, districts) for n in pay.vendor_name.dropna().unique()})
    private = pay[pay.kind == "other"].copy()
    private["key"] = private.entity if "entity" in private else _join_numbers(private)
    x = w.merge(pay.groupby("work_id").agg(paid=("amount", "sum"), last=("paid_on", "max")), left_on="id", right_index=True)
    # a work paid to several names (a contractor, and a welfare cess of 1%) is the work of the one paid most
    most = private.groupby(["work_id", "key"]).amount.sum().sort_values(ascending=False, kind="stable").reset_index().drop_duplicates("work_id")
    x["key"] = x.id.map(most.set_index("work_id").key)
    x["office"], x["ia"] = x.id.map(pay.groupby("work_id").office.first()), x.id.map(pay.groupby("work_id").ia.first())
    x["copied"] = (x.groupby(["constituency_id", "text", "office"]).id.transform("size") >= SAME) & ~x.ia.fillna("").str.contains(_VILLAGE)
    full = x.paid >= FULL * x.sanctioned_amount
    x["days"] = (x["last"] - x.sanctioned_on).dt.days.clip(lower=0).where(full)
    # paid in full over six months ago: marked complete within six months of that?
    old = full & ((pd.Timestamp(today) - x["last"]).dt.days > 180)
    x["late"] = (x.completed_on.isna() | ((x.completed_on - x["last"]).dt.days > 180)).astype(float).where(old)
    # how fast works of the same type and about the same size (within a doubling) are usually paid
    x["size"] = np.log2(x.sanctioned_amount).round()
    g = x[full].groupby(["state", "sector", "size"]).days.agg(usual="median", peers="size")
    x = x.merge(g, left_on=["state", "sector", "size"], right_index=True, how="left")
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
    enough = private.groupby("key").amount.sum()
    mine = private[private.key.map(enough) >= cfg["min_amount"]]
    paid = dict(list(mine.groupby("key")))
    for key, g in x[x.key.isin(paid)].groupby("key"):
        p = paid[key]
        amount = p.amount.sum()
        if len(g) < cfg["min_works"]:
            continue
        by_seat = p.groupby("constituency_id").amount.sum()
        by_office = p.groupby("office").amount.sum()
        main = by_seat.idxmax()
        r = {"key": key, "state": g.state.mode()[0], "name": p.vendor_name.mode()[0], "numbers": sorted({str(i) for i in p.vendor_id.dropna()}), "main": main,
             "seats": list(by_seat.sort_values(ascending=False).index), "amount": amount, "by_seat": {i: round(float(v)) for i, v in by_seat.items()}, "works": len(g),
             "paid_by": list(p.groupby("ia").amount.sum().sort_values(ascending=False).index[:12]), "offices_all": len(_separate(p.office.unique()))}
        # 1. its share of what the seat paid to names that are not public bodies
        shares = by_seat / seat_total[by_seat.index]
        r["share"], r["share_seat"] = shares.max(), shares.idxmax()
        # 2. separate offices that each gave it at least half of such money
        r["offices"] = len(_separate([o for o in by_office.index if by_office[o] >= .5 * office_total[o] and by_office[o] >= cfg["min_office_amount"]]))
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
    # states differ in how they work, so a name is compared inside its state; small ones are taken together
    size = f.state.map(f.state.value_counts())
    group = f.state.where(size >= cfg["min_names_in_state"], "")
    ranks = pd.DataFrame({t: f[t].groupby(group).rank(ascending=False, method="average") / f[t].groupby(group).transform("count") for t in TESTS})
    points = -np.log10(ranks).fillna(0).to_numpy()
    score, n = points.sum(1), cfg["shuffles"]
    has = [[np.flatnonzero(f[t].notna() & (group == g)) for g in group.unique()] for t in TESTS]
    rng, reach = np.random.default_rng(cfg["seed"]), np.zeros(len(f))
    for _ in range(n):
        z = np.zeros(len(f))
        for j, hs in enumerate(has):
            for h in hs:
                z[h] += points[rng.permutation(h), j]
        z.sort()
        reach += len(z) - np.searchsorted(z, score - 1e-9)
    f = f.assign(score=score, luck=np.maximum(reach, 1) / n, **{f"rank_{t}": ranks[t] for t in TESTS})
    f["false_share"] = f.luck / f.score.rank(ascending=False, method="max")
    return f


def names(x, private, cfg) -> dict:
    f = combine(measure(x, private, cfg), cfg)
    if f.empty:
        return {"tested": 0, "found": []}
    ok = f.sort_values("score", ascending=False)
    # the longest list, from the top, in which luck explains no more than the allowed part
    good = np.flatnonzero(ok.false_share.to_numpy() <= cfg["max_false_share"])
    ok = ok.iloc[:good[-1] + 1 if len(good) else 0].sort_values("amount", ascending=False)
    found = []
    for r in ok.to_dict("records"):
        found.append({**{k: _plain(v) for k, v in r.items()}, "odd": [t for t in TESTS if r[f"rank_{t}"] <= cfg["odd_rank"]]})
    return {"tested": len(f), "found": found}


def _plain(v):
    if isinstance(v, (list, str, dict)) or v is None:
        return v
    if pd.isna(v):
        return None
    return int(v) if float(v).is_integer() else round(float(v), 4)


def copied(x, pay, cfg) -> dict:
    """Paid works that one office entered with word for word the same description, five or more in one seat."""
    d = x[x.copied]
    groups = []
    d = d[d.groupby(["constituency_id", "text", "office"]).paid.transform("sum") >= cfg["min_amount"]]
    by_work = dict(list(pay[pay.work_id.isin(d.id)].groupby("work_id")))
    for (seat, _, _), g in d.groupby(["constituency_id", "text", "office"]):
        mine = pd.concat([by_work[i] for i in g.id]).groupby("vendor_name").amount.sum().sort_values(ascending=False)
        groups.append({"seat": seat, "title": " ".join(str(g.title.iloc[0]).split()), "works": len(g), "paid": round(float(g.paid.sum())), "ids": list(g.id), "office": g.ia.iloc[0], "name": mine.index[0] if mine.iloc[0] >= .5 * mine.sum() else None,
                           "kind": re.sub(r"^\d+(\.\d+)*\s+", "", g.sector.mode()[0]) if g.sector.notna().any() else None,
                           "from": str(g.sanctioned_on.min().date()) if g.sanctioned_on.notna().any() else None,
                           "to": str(g.sanctioned_on.max().date()) if g.sanctioned_on.notna().any() else None})
    groups.sort(key=lambda r: -r["paid"])
    d = x[x.copied]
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


_LESS = re.compile(r"(?i)\b(?:mini|small|repair\w*|part|half|second[- ]hand|lagh?u|chh?ota)\b")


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
    nothing: round sums (an allotment, not a price), exact multiples (two of the item), a dearer item whose
    description names something the cheaper one does not, descriptions that point to a list kept elsewhere or
    where only one says how many, and more than twice the price (nearly always another size or number). Sizes and dates may differ and are shown,
    since they can explain the price."""
    who = pay.groupby("work_id").vendor_name.first()
    seats: dict = {}
    for (seat, sector, text, amount), g in x.assign(rupees=x.sanctioned_amount.round()).groupby(["constituency_id", "sector", "text", "rupees"]):
        title = " ".join(str(g.title.iloc[0]).split())
        item = _item(title)
        if len(g) >= cfg["min_works"] and len(item) >= 2 and amount % 1000 and not _ELSEWHERE.search(title):
            n = count_items(title)
            seats.setdefault((seat, sector), []).append({"seat": seat, "sector": sector, "item": item, "title": title, "items": n, "unit": amount / n, "works": len(g),
                      "on": str(g.sanctioned_on.min().date()) if g.sanctioned_on.notna().any() else None,
                      "names": list(g.id.map(who).dropna().value_counts().index[:2]), "ids": list(g.id)})
    best: dict = {}
    for lo, hi in (pair for b in seats.values() for pair in itertools.product(b, b)):
            if not hi["item"] <= lo["item"] or hi["unit"] < cfg["min_ratio"] * lo["unit"]:
                continue
            if _LESS.search(lo["title"]) and not _LESS.search(hi["title"]):       # "mini mast" and "mast" are two things
                continue
            times = hi["unit"] / lo["unit"]
            if times > cfg["max_ratio"] or (times > 1.5 and abs(times - round(times)) < .02) or (lo["items"] > 1) != (hi["items"] > 1):
                continue
            extra = (hi["unit"] - lo["unit"]) * hi["items"] * hi["works"]
            k = (lo["seat"], hi["title"], hi["unit"])
            if extra >= cfg["min_extra"] and (k not in best or extra > best[k]["extra"]):
                side = lambda r: {i: v for i, v in r.items() if i not in ("seat", "sector", "item")}  # noqa: E731
                best[k] = {"seat": lo["seat"], "ratio": round(hi["unit"] / lo["unit"], 3), "extra": round(extra), "low": side(lo), "high": side(hi)}
    return sorted(best.values(), key=lambda r: -r["extra"])


def run(w, pay, today) -> dict:
    """The three checks on works and payments (columns as in schema.sql, and optionally the state of each work)."""
    cfg = json.loads(CONFIG.read_text(encoding="utf-8"))["standout"]
    if w.empty or pay.empty:
        return {"names": {"tested": 0, "found": []}, "copied": None, "prices": [], "works": None}
    x, private = prepare(w, pay, today)
    return {"names": names(x, private, cfg["names"]), "copied": copied(x, pay, cfg["copied"]), "prices": prices(x, pay, cfg["prices"]), "works": x}
