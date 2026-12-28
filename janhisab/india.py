"""All India: read the downloaded eSAKSHI tables of every state, look for what stands out (standout.py),
and write the small files behind the front page.

  index.json        every seat: id, name, state, MPs, money paid, how many questions
  top.json          the totals, and the questions shown on the start page
  seat/<id>.json    one seat: its MPs, its money, its questions and the works behind each
  hubs.json         the payees linked to most MPs
  payee/<id>.json   one payee that was paid from several seats, with everyone its money passed through

Payees are told apart by resolve.py, not by name.

Each amount comes with its "block": the works and the names it was paid to, so that the page can cut
the same money by person, office, kind of work or year. See block(). A seat also has its "net": the
money through every hand on record, from the ministry to the names that were paid. See network().
"""
import gzip
import json
import multiprocessing
import re
from datetime import date
from pathlib import Path

import pandas as pd

from . import redact, resolve, standout
from .ingest.esakshi import SOURCE

HOME = 6                    # questions on the start page
NAMED = 100_000             # nobody paid less than this in a block is named
NET_NAMES = 5               # names in the network of a seat; the rest are "others"
PAYEE_NODES = 5             # MPs and offices in the network of one payee
HUBS = 40                   # payees in the list of those with most links
NODES = 3                   # districts and offices in the network, likewise


def slug(s) -> str:
    return re.sub(r"[^a-z0-9]+", "-", str(s).lower()).strip("-")


def seat_name(s) -> str:
    """'KHARGONE(ST)' -> 'Khargone'."""
    s = re.sub(r"\s*\((?:sc|st)\)?\s*$", "", " ".join(str(s).split()), flags=re.I)
    return " ".join(w if w in ("and", "of") else w[:1].upper() + w[1:] for w in s.lower().split())


def mp_name(s) -> str:
    s = re.sub(r"\s*\(.*?\)\s*", " ", " ".join(str(s or "").split())).strip()
    s = re.sub(r"^(?:(?:shri|smt|sri|sh|mr|mrs|ms|km|kum|kumari)\b\.?\s*)+(?=\S)", "", s, flags=re.I)
    return s.title() if s.isupper() or s.islower() else s


def read(raw: Path) -> tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame]:
    """(works, payments, MPs) from the saved tables."""
    t: dict = {"sanctioned": [], "completed": [], "payments": [], "allocated": []}
    for f in sorted(Path(raw).glob("*.json.gz")):
        kind = f.name[:-len(".json.gz")].rsplit("_", 1)[1]
        if kind in t:
            with gzip.open(f, "rt", encoding="utf-8") as h:
                t[kind] += json.load(h)
    if not t["sanctioned"] or not t["payments"]:
        raise ValueError(f"no works or payments in {raw}")
    day = lambda c: pd.to_datetime(c, format="%d-%b-%Y", errors="coerce")  # noqa: E731
    d = {k: pd.DataFrame(v) for k, v in t.items()}
    s, c, p, a = d["sanctioned"], d["completed"], d["payments"], d["allocated"]
    for x in (s, p, a):
        x["seat"] = x.CONSTITUENCY.map({n: seat_name(n) for n in x.CONSTITUENCY.unique()})
        x["constituency_id"] = x.STATE_NAME.map(slug) + "." + x.seat.map(slug)
        x["term"] = x.TENURE.str.extract(r"(\d+)")[0].astype(int)
    s = s.drop_duplicates("WORK_RECOMMENDATION_DTL_ID")
    done = c.drop_duplicates("WORK_RECOMMENDATION_DTL_ID").set_index("WORK_RECOMMENDATION_DTL_ID").ACTUAL_END_DATE if len(c) else pd.Series(dtype=object)
    w = pd.DataFrame({
        "id": s.WORK_RECOMMENDATION_DTL_ID.astype(str), "constituency_id": s.constituency_id, "state": s.STATE_NAME, "seat": s.seat, "term": s.term,
        "title": s.WORK_DESCRIPTION, "sector": s.ACTIVITY_NAME.str.replace(r"^\s*WS/.*?/\d{4}-\d{2,4}/\d+\s*-\s*", "", regex=True).str.strip(),
        "district": s.IDA_NAME.str.split("(").str[0].str.strip(), "sanctioned_amount": pd.to_numeric(s.SANCTION_AMOUNT, errors="coerce"),
        "sanctioned_on": day(s.SANCTION_DATE if "SANCTION_DATE" in s else s.RECOMMENDATION_DATE),
        "completed_on": day(s.WORK_RECOMMENDATION_DTL_ID.map(done)), "stage": s.WORK_STAGE})
    pay = pd.DataFrame({
        "work_id": p.WORK_RECOMMENDATION_DTL_ID.astype(str), "constituency_id": p.constituency_id, "term": p.term,
        "vendor_name": p.VENDOR_NAME.map(lambda n: " ".join(redact.text(str(n)).split()) if pd.notna(n) else None),
        "vendor_id": p.VENDOR_ID.map(lambda v: str(int(v)) if pd.notna(v) else None),
        "ia": p.IA_NAME.map(lambda n: " ".join(redact.text(str(n)).split()) if pd.notna(n) else None),
        "amount": pd.to_numeric(p.FUND_DISBURSED_AMT, errors="coerce"), "paid_on": day(p.EXPENDITURE_DATE)})
    mps = pd.DataFrame({"constituency_id": a.constituency_id, "seat": a.seat, "state": a.STATE_NAME, "term": a.term, "mp": a.MP_NAME.map(mp_name),
                        "limit": pd.to_numeric(a.ALLOCATED_AMT, errors="coerce")})
    return w, pay, mps


def _with_entity(pay):
    """Payments with the payee of each; without resolve.py's answer every vendor number is its own payee."""
    e = pay.entity if "entity" in pay else pay.vendor_id
    return pay.assign(entity=e.fillna(""))


def block(pay, w) -> dict:
    """Money as it was paid, ready to be cut in different ways.

      works  [title, approved on, marked complete, kind of work, seat], most money first
      cells  [work, amount, who got it, who paid]: one for each work and name, so they add up to the amount
      who, office, what, seat, title    the words these numbers point to; -1 is "not named"
    """
    pay = _with_entity(pay)
    called = pay.groupby("entity").vendor_name.first()
    paid = pay.assign(ia=pay.ia.fillna("")).groupby(["work_id", "entity", "ia"], as_index=False).amount.sum()
    order = paid.groupby("work_id").amount.sum().sort_values(ascending=False, kind="stable").index
    total = paid[paid.entity != ""].groupby("entity").amount.sum().sort_values(ascending=False, kind="stable")
    who = list(total[total >= NAMED].index)
    lists: dict = {"who": [called[e] for e in who], "office": [], "what": [], "seat": [], "title": []}
    place: dict = {k: {} for k in lists} | {"who": {e: i for i, e in enumerate(who)}}

    def at(kind, value):
        if value not in place[kind]:
            place[kind][value] = len(lists[kind])
            lists[kind].append(value)
        return place[kind][value]
    works = []
    for i, r in zip(order, w.loc[order, ["title", "sanctioned_on", "completed_on", "sector", "constituency_id"]].itertuples(index=False)):
        what = re.sub(r"^[\d.]+\s*", "", str(r.sector or "")) if pd.notna(r.sector) else ""
        works.append([at("title", " ".join(str(r.title).split())[:220]), str(r.sanctioned_on.date()) if pd.notna(r.sanctioned_on) else None,
                      int(pd.notna(r.completed_on)), at("what", what) if what else -1, at("seat", r.constituency_id)])
    row = {i: n for n, i in enumerate(order)}
    paid["row"] = paid.work_id.map(row)
    cells = [[int(c.row), round(c.amount), place["who"].get(c.entity, -1), at("office", c.ia) if c.ia else -1]
             for c in paid.sort_values(["row", "amount"], ascending=[True, False], kind="stable").itertuples()]
    return {**lists, "works": works, "cells": cells}


def network(limits, w, pay, kinds, ask, everywhere=None, most=None, short=False) -> dict:
    """One seat's money through every hand on record: the limit given to each MP, the district authority that
    approved the work, the office that gave out the work and paid, and the name that was paid.

      mps, districts, offices   [name, amount that came to it]; the smallest are one node, [None, amount, how many]
      names    [name, amount, works, public body, [[other seat, amount]...], payee id]; the rest are [None, amount, works, how many]
      flows    [mp, district, office, name, amount, amount worth asking about], numbers pointing into the lists.
               -1 is where money stopped: no district means not approved for any work, no office means approved but not paid.
      links    what is known of the money between two of them, "1.0.2" being MP 0 to district 2, "2" district to office,
               "3" office to name; in a short network (of one payee) "1" is MP to office: [amount, works, first date, last date, [[reason, amount, works]...], amount worth asking about]
    The flows add up to the limit, and at every stop to the amount that came to it.
    """
    w, most = w[w.sanctioned_amount > 0], most or NODES
    pay = _with_entity(pay).drop(columns=["district", "state"], errors="ignore").merge(w[["id", "term", "district", "sector"]].rename(columns={"id": "work_id", "term": "t"}), on="work_id")
    pay["asked"] = pay.amount.where(pay.work_id.isin(ask), 0.0)
    # one node for each MP, or for the MPs who shared a term; the same MP in two terms is one person
    mps, m_at = [], {}
    for t in sorted(limits[limits.limit > 0].term.unique(), reverse=True):
        x = limits[(limits.term == t) & (limits.limit > 0)]
        name = " / ".join(dict.fromkeys(x.mp))
        m_at[t] = next((i for i, m in enumerate(mps) if resolve.same_person(m[0], name)), len(mps))
        if m_at[t] == len(mps):
            mps.append([name, 0])
        mps[m_at[t]][1] += x.limit.sum()
    mps = [[n, round(v)] for n, v in mps]

    def nodes(sums, most):
        """(node of each value, list of nodes), largest first."""
        sums = sums.sort_values(ascending=False, kind="stable")
        most = most + 1 if len(sums) == most + 1 else most
        out = [[n, round(v)] for n, v in sums.head(most).items()]
        if len(sums) > most:
            out.append([None, round(sums.iloc[most:].sum()), len(sums) - most])
        return {n: min(i, most) for i, n in enumerate(sums.index)}, out
    w, pay = w.assign(district=w.district.fillna("")), pay.assign(district=pay.district.fillna(""), ia=pay.ia.fillna(""), who=pay.entity)
    d_at, districts = nodes(w.groupby("district").sanctioned_amount.sum(), most)
    o_at, offices = nodes(pay.groupby("ia").amount.sum(), most)
    by = pay.groupby("who").agg(amount=("amount", "sum"), works=("work_id", "nunique")).sort_values("amount", ascending=False, kind="stable")
    top = by[(by.amount >= NAMED) & (by.index != "")].head(NET_NAMES)
    n_at, rest = {n: i for i, n in enumerate(top.index)}, pay[~pay.who.isin(top.index)]
    names, called = [], pay.groupby("who").vendor_name.first()
    for n, r in top.iterrows():
        name = called[n]
        names.append([name, round(r.amount), int(r.works), int(kinds.get(name) != "other"), everywhere(n) if everywhere else [], _file(n)])
    if len(rest):
        names.append([None, round(rest.amount.sum()), int(rest.work_id.nunique()), len(by) - len(top)])
    pay["m"], pay["d"], pay["o"], pay["n"] = pay.t.map(m_at), pay.district.map(d_at), pay.ia.map(o_at), pay.who.map(n_at).fillna(len(top)).astype(int)
    flows = [[*map(int, k), round(v.amount), round(v.asked)] for k, v in pay.groupby(["m", "d", "o", "n"])[["amount", "asked"]].sum().iterrows()]
    w = w.assign(m=w.term.map(m_at), d=w.district.map(d_at), amount=w.sanctioned_amount, asked=0.0, on=w.sanctioned_on, work_id=w.id)
    approved = w.groupby(["m", "d"]).amount.sum()
    links, paid_ = {}, pay.assign(on=pay.paid_on)
    steps = ((1, paid_, "m", "o"), (3, paid_, "o", "n")) if short else ((1, w, "m", "d"), (2, paid_, "d", "o"), (3, paid_, "o", "n"))
    for level, x, a, b in steps:
        x = x.assign(sector=x.sector.fillna("").str.replace(r"^[\d.]+\s*", "", regex=True))
        for k, g in x.groupby([a, b]):
            why = g.groupby("sector").agg(amount=("amount", "sum"), works=("work_id", "nunique")).sort_values("amount", ascending=False, kind="stable").head(3)
            on = g.on.dropna()
            links[f"{level}.{int(k[0])}.{int(k[1])}"] = [round(g.amount.sum()), int(g.work_id.nunique()), *([str(on.min().date()), str(on.max().date())] if len(on) else [None, None]),
                                                         [[n, round(v.amount), int(v.works)] for n, v in why.iterrows()], round(g.asked.sum())]
    paid = pay.groupby(["m", "d"]).amount.sum()
    flows += [[int(m), int(d), -1, -1, round(v - paid.get((m, d), 0)), 0] for (m, d), v in approved.items() if v - paid.get((m, d), 0) >= 1]
    flows += [[i, -1, -1, -1, x, 0] for i, (_, limit) in enumerate(mps) if (x := round(limit - approved.get(i, pd.Series([0.0])).sum())) >= 1]
    return {"limit": sum(x[1] for x in mps), "approved": round(w.sanctioned_amount.sum()), "paid": round(pay.amount.sum()),
            "mps": mps, "districts": districts, "offices": offices, "names": names, "flows": flows, "links": links, **({"short": 1} if short else {})}


def questions(r, pay, w) -> list[dict]:
    """What the three checks found, as one list of plain records, largest amount first. 'id' stays the same between updates."""
    x = r["works"].set_index("id")
    pay = pay[(pay.amount > 0) & pay.work_id.isin(x.index)]
    w, of_work, of_payee = w.set_index("id"), pay.groupby("work_id").indices, _with_entity(pay).groupby("entity").indices
    rows = lambda index, keys: pay.iloc[sorted(i for k in keys for i in index.get(k, ()))]  # noqa: E731
    out = []

    def years(ids):
        y = x.loc[ids].sanctioned_on.dropna().dt.year
        return [int(y.min()), int(y.max())] if len(y) else None
    for g in r["copied"]["groups"] if r["copied"] else []:
        out.append({"q": "same", "ids": g["ids"], "id": f"s{min(g['ids'], key=int)}", "seat": g["seat"], "amount": g["paid"], "n": g["works"], "words": g["title"][:200],
                    "office": g["office"], "name": g["name"], "years": years(g["ids"]), "block": block(rows(of_work, g["ids"]), w)})
    for f in r["names"]["found"]:
        ids = list(r["works"].id[r["works"].key == f["key"]])
        keep = ("name", "offices", "price_n", "price_of", "price_at", "share", "share_seat", "copied_n", "days", "days_usual", "late_n", "late_of", "late_usual", "odd", "luck", "numbers")
        out.append({"q": "name", "ids": ids, "id": f"n{f['key']}", "seat": f["main"], "seats": f["seats"], "in": f["by_seat"], "amount": round(f["amount"]), "n": f["works"],
                    "offices_all": f["offices_all"], **{k: f.get(k) for k in keep}, "years": years(ids), "block": block(rows(of_payee, [f["key"]]), w)})
    for p in r["prices"]:
        side = lambda s: {"words": s["title"][:200], "unit": round(s["unit"]), "n": s["works"], "on": s["on"], "name": (s["names"] or [None])[0]}  # noqa: E731
        out.append({"q": "price", "ids": p["high"]["ids"], "id": f"p{min(p['high']['ids'], key=int)}", "seat": p["seat"], "amount": p["extra"], "ratio": p["ratio"],
                    "n": p["high"]["works"], "low": side(p["low"]), "high": side(p["high"]), "years": years(p["high"]["ids"]), "block": block(rows(of_work, p["high"]["ids"]), w)})
    return sorted(out, key=lambda q: -q["amount"])


def payees(w, known, mps, kinds, maybe, received, silent, dump) -> list:
    """Write a file for each payee paid from more than one seat, and return the private ones linked to most seats:
    [payee id, name, seats, offices, amount], most seats first."""
    many = {e for e, seats in received.items() if len(seats) > 1 and sum(a for _, a in seats) >= NAMED and not {s for s, _ in seats} & set(silent)}
    of, w = known[known.entity.isin(many)].groupby("entity").indices, w.set_index("id", drop=False)
    rows = known[known.entity.isin(many)]
    mp = {(m.constituency_id, m.term): (m.mp, m.seat) for m in mps[mps.limit > 0].itertuples()}
    first: dict = {}         # (seat, term) -> the latest term of the same MP there
    for k in sorted({*mp, *zip(rows.constituency_id, rows.term)}, key=lambda k: -k[1]):
        first[k] = next((j for j in first.values() if j[0] == k[0] and k in mp and j in mp and resolve.same_person(mp[j][0], mp[k][0])), k)
    called, total = known.groupby("entity").vendor_name.first(), known.groupby("entity").amount.sum()
    like: dict = {}
    for a, b, e, place in maybe:
        like.setdefault(a, []).append([b, e, place])
        like.setdefault(b, []).append([a, e, place])

    def one(e):
        p = rows.iloc[of[e]]
        mine = w.loc[p.work_id.unique()].assign(sanctioned_amount=p.groupby("work_id").amount.sum())
        # each MP is a node here: the largest ones, and the rest together
        giver = p.assign(mp=[first[k] for k in zip(p.constituency_id, p.term)]).groupby("mp").amount.sum().sort_values(ascending=False, kind="stable")
        top = PAYEE_NODES if len(giver) > PAYEE_NODES + 1 else len(giver)
        code = {k: top + 1 - min(i, top) for i, k in enumerate(giver.index)}
        mine["term"] = [code[first[k]] for k in zip(mine.constituency_id, mine.term)]
        limits = pd.DataFrame([{"term": code[k], "mp": "node " + "abcdefghijkl"[code[k]] * 9, "limit": a} for k, a in giver.items()])
        net = network(limits, mine, p, kinds, (), most=PAYEE_NODES, short=True)
        for i, k in enumerate(giver.index[:top]):
            net["mps"][i] = [mp.get(k, ("", ""))[0], net["mps"][i][1], k[0]]
        if len(giver) > top:
            net["mps"][top] = [None, net["mps"][top][1], len(giver) - top]
        name, public = called[e], kinds.get(called[e]) != "other"
        dump(f"payee/{_file(e)}.json", {"id": _file(e), "name": name, "public": int(public), "owner": resolve.owner(name), "seats": received[e], "offices": int(p.ia.nunique()),
                                        "paid": round(total[e]), "works": int(p.work_id.nunique()), "numbers": int(p.vendor_id.nunique()), "net": net,
                                        "maybe": [[called[x], round(total[x]), [s for s, _ in received[x]][:3], place] for x, _, place in sorted(like.get(e, []), key=lambda m: m[1])[:5] if total[x] >= NAMED]})
        return None if public else [_file(e), name, len(received[e]), int(p.ia.nunique()), round(total[e])]
    return sorted(filter(None, _each(one, list(of))), key=lambda h: (-h[2], -h[4]))[:HUBS]


_job = None


def _call(x):
    return _job(x)


def _each(job, items) -> list:
    """[job(x) for x in items], on every processor where the system can copy a running program (Linux)."""
    global _job
    if "fork" not in multiprocessing.get_all_start_methods() or len(items) < 50:
        return [job(x) for x in items]
    _job = lambda i: job(items[i])  # noqa: E731 - rows are not sent to the copies, they have them
    with multiprocessing.get_context("fork").Pool() as pool:
        return pool.map(_call, range(len(items)), chunksize=8)


def _file(entity) -> str:
    return slug(entity)


def pick(qs, n=HOME) -> list[dict]:
    """For the start page: the largest of each kind in turn, one from a seat, so that it is not one story told six times."""
    lists, seen, out = [[q for q in qs if q["q"] == k] for k in ("name", "same", "price")], set(), []
    while len(out) < n and any(lists):
        for one in lists:
            while one and one[0]["seat"] in seen:
                one.pop(0)
            if one and len(out) < n:
                seen.add(one[0]["seat"])
                out.append(one.pop(0))
    return sorted(out, key=lambda q: -q["amount"])


def build(raw: Path, out: Path, today: date | None = None, silent=()) -> dict:
    """Read, check and write. Returns the totals."""
    today = today or date.today()
    w, pay, mps = read(raw)
    pay = pay.assign(district=pay.work_id.map(w.set_index("id").district), state=pay.constituency_id.str.split(".").str[0])
    kinds = standout.kinds(pay)
    pay["entity"], maybe = resolve.entities(pay, kinds, lambda n: standout._name(n, ()), standout._office, standout._VILLAGE)
    r = standout.run(w, pay, today)
    qs = [q for q in questions(r, pay, w) if q["seat"] not in silent and not set(q.get("seats", ())) & set(silent)]
    by_seat: dict = {}
    for q in qs:
        for s in q.get("seats") or [q["seat"]]:
            by_seat.setdefault(s, []).append(q)
    known = pay[pay.amount > 0]
    of_seat = known.groupby("constituency_id").indices
    limits, w_of = dict(list(mps.groupby("constituency_id"))), dict(list(w.groupby("constituency_id")))
    paid, works = known.groupby("constituency_id").amount.sum(), known.groupby("constituency_id").work_id.nunique()
    received = known.groupby(["entity", "constituency_id"]).amount.sum()
    received = {e: sorted(((s, round(a)) for s, a in g.droplevel(0).items()), key=lambda x: -x[1]) for e, g in received.groupby(level=0)}
    elsewhere = lambda seat: lambda e: [[s, a] for s, a in received.get(e, ()) if s != seat]  # noqa: E731
    names = pd.concat([mps[["constituency_id", "seat", "state"]], w[["constituency_id", "seat", "state"]]]).drop_duplicates("constituency_id")
    people: dict = {}
    for m in mps.sort_values("term", ascending=False).itertuples():
        people.setdefault(m.constituency_id, []).append([m.term, m.mp])
    (out / "seat").mkdir(parents=True, exist_ok=True)
    (out / "payee").mkdir(exist_ok=True)
    dump = lambda f, o: (out / f).write_text(json.dumps(o, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")  # noqa: E731
    light = lambda q: {k: v for k, v in q.items() if k != "ids"}  # noqa: E731

    def seat(s):
        i, mine = s.constituency_id, by_seat.get(s.constituency_id, [])
        row = {"id": i, "name": s.seat, "state": s.state, "mps": people.get(i, []), "paid": round(float(paid.get(i, 0))), "works": int(works.get(i, 0))}
        mine = sorted(mine, key=lambda q: -q.get("in", {}).get(i, q["amount"]))
        ask = {k for q in mine for k in q["ids"]}
        flow = network(limits[i], w_of.get(i, w.iloc[:0]), known.iloc[of_seat.get(i, [])], kinds, ask, elsewhere(i)) if i in limits and limits[i].limit.sum() > 0 else None
        dump(f"seat/{i}.json", {**row, "net": flow, "questions": [light(q) for q in mine]})
        return [i, s.seat, s.state, [m[1] for m in row["mps"]], row["paid"], len(mine)]
    index = _each(seat, list(names.sort_values(["state", "seat"]).itertuples(index=False)))
    total = {"date": today.isoformat(), "seats": len(index), "states": int(names.state.nunique()), "paid": round(float(known.amount.sum())),
             "works": int(known.work_id.nunique()), "questions": len(qs), "same_paid": r["copied"]["paid"], "same_works": r["copied"]["works"],
             "names_tested": r["names"]["tested"], "names_found": len(r["names"]["found"]), "prices_found": len(r["prices"]), "source": SOURCE}
    dump("index.json", index)
    hubs = payees(w, known, mps, kinds, maybe, received, silent, dump)
    total["payees"] = int(known.entity.nunique())
    dump("top.json", {"total": total, "home": [light(q) for q in pick(qs)]})
    dump("hubs.json", hubs)
    return total
