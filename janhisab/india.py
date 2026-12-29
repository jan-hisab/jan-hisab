"""All India: read the downloaded eSAKSHI tables of every state, look for what stands out (standout.py),
and write the small files behind the front page.

  index.json        every seat: id, name, state, MPs, money paid, how many questions
  top.json          the totals, and the questions shown on the start page
  seat/<id>.json    one seat: its MPs, its money, its questions and the works behind each
  hubs.json         the payees paid from most seats
  payee/<id>.json   one payee that was paid by several offices or from several seats, and all of them
  near/<id>.json    the links of one district and its offices, which the page opens when a circle is touched

Payees are told apart by resolve.py, not by name. Private people are written with their initials: people.py.

Each amount comes with its "block": the works and the names it was paid to, so that the page can cut
the same money by person, office, kind of work or year. See block(). A seat and a payee also
have their "net": who gave money to whom. See graph.py.
"""
import gzip
import json
import multiprocessing
import re
import shutil
from datetime import date
from pathlib import Path

import pandas as pd

from . import graph, people, reasons, redact, resolve, standout
from .db import ROOT
from .graph import NAMED, slug
from .ingest.esakshi import SOURCE

HOME = 6                    # questions on the start page
HUBS = 40                   # payees in the list of those with most links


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


def questions(r, pay, w, shown=lambda n: n) -> list[dict]:
    """What the three checks found, as one list of plain records, largest amount first. 'id' stays the same between updates.
    shown: a payee's name as the site may write it; the names in pay are already so."""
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
                    "office": g["office"], "name": shown(g["name"]), "years": years(g["ids"]), "block": block(rows(of_work, g["ids"]), w)})
    for f in r["names"]["found"]:
        ids = list(r["works"].id[r["works"].key == f["key"]])
        keep = ("name", "offices", "price_n", "price_of", "price_at", "share", "share_seat", "copied_n", "days", "days_usual", "late_n", "late_of", "late_usual", "odd", "luck", "numbers")
        out.append({"q": "name", "ids": ids, "id": f"n{f['key']}", "seat": f["main"], "seats": f["seats"], "in": f["by_seat"], "amount": round(f["amount"]), "n": f["works"],
                    "offices_all": f["offices_all"], **{k: f.get(k) for k in keep}, "name": shown(f["name"]), "years": years(ids), "block": block(rows(of_payee, [f["key"]]), w)})
    for p in r["prices"]:
        side = lambda s: {"words": s["title"][:200], "unit": round(s["unit"]), "n": s["works"], "on": s["on"], "name": shown((s["names"] or [None])[0])}  # noqa: E731
        out.append({"q": "price", "ids": p["high"]["ids"], "id": f"p{min(p['high']['ids'], key=int)}", "seat": p["seat"], "amount": p["extra"], "ratio": p["ratio"],
                    "n": p["high"]["works"], "low": side(p["low"]), "high": side(p["high"]), "years": years(p["high"]["ids"]), "block": block(rows(of_work, p["high"]["ids"]), w)})
    return sorted(out, key=lambda q: -q["amount"])


def payees(net, known, maybe, received, dump) -> list:
    """Write a file for each payee with links to open, and return the private ones paid from most seats:
    [payee id, name, seats, offices, amount], most seats first."""
    page = {e: i for e, i in net.payee.items() if net.nodes[i][3]}
    of, rows = known.groupby("entity").indices, known
    called, total = known.groupby("entity").vendor_name.first(), known.groupby("entity").amount.sum()
    like: dict = {}
    for a, b, e, place in maybe:
        like.setdefault(a, []).append([b, e, place])
        like.setdefault(b, []).append([a, e, place])

    def one(e):
        p, i, seats = rows.iloc[of[e]], page[e][2:], received[e]
        name, amount, _, _, (works, public, *_), *_ = net.nodes[page[e]]
        dump(f"payee/{i}.json", {"id": i, "name": name, "public": public, "seats": seats, "offices": int(p.ia.nunique()),
                                 "paid": amount, "works": works, "numbers": int(p.vendor_id.nunique()), "net": net.one(i),
                                 "maybe": [[called[x], round(total[x]), [s for s, _ in received[x]][:3], place] for x, _, place in sorted(like.get(e, []), key=lambda m: m[1])[:5] if total[x] >= NAMED]})
        return None if public or len(seats) < 2 else [i, name, len(seats), int(p.ia.nunique()), amount]
    return sorted(filter(None, _each(one, list(page))), key=lambda h: (-h[2], -h[4]))[:HUBS]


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


def told_apart(raw: Path):
    """The three tables, with the payee of every payment as "entity"; the kinds of names; and pairs of payees that may be one."""
    w, pay, mps = read(raw)
    pay = pay.assign(district=pay.work_id.map(w.set_index("id").district), state=pay.constituency_id.str.split(".").str[0])
    kinds = standout.kinds(pay)
    pay["entity"], maybe = resolve.entities(pay, kinds, lambda n: standout._name(n, ()), standout._office, standout._VILLAGE,
                                          json.loads((ROOT / "config" / "same_payee.json").read_text(encoding="utf-8")))
    return w, pay, mps, kinds, maybe


def build(raw: Path, out: Path, today: date | None = None, silent=()) -> dict:
    """Read, check and write. Returns the totals."""
    today = today or date.today()
    w, pay, mps, kinds, maybe = told_apart(raw)
    r = standout.run(w, pay, today)
    # everything has been compared with the full names; from here on private people have initials only
    who = people.People(pay.vendor_name.dropna().unique())
    write = {n: who.shown(n, kinds.get(n) != "other") for n in pay.vendor_name.dropna().unique()}
    office = {n: who.shown(n, people.OFFICE) for n in pay.ia.dropna().unique()}
    pay = pay.assign(public=pay.vendor_name.map(kinds).ne("other") & pay.vendor_name.notna(), vendor_name=pay.vendor_name.map(write), ia=pay.ia.map(office))
    qs = [q for q in questions(r, pay, w, lambda n: write.get(n, n)) if q["seat"] not in silent and not set(q.get("seats", ())) & set(silent)]
    by_seat: dict = {}
    for q in qs:
        for s in q.get("seats") or [q["seat"]]:
            by_seat.setdefault(s, []).append(q)
    known = pay[pay.amount > 0]
    net = graph.Graph(w, known, mps, qs, silent, maybe).rows()
    why = reasons.signs(net.pay, r["works"].set_index("id")) if r["works"] is not None else {}
    for i, n in net.nodes.items():
        if len(n) > 5:
            n.append(why.get(i))
    paid, works = known.groupby("constituency_id").amount.sum(), known.groupby("constituency_id").work_id.nunique()
    received = known.groupby(["entity", "constituency_id"]).amount.sum()
    received = {e: sorted(((s, round(a)) for s, a in g.droplevel(0).items()), key=lambda x: -x[1]) for e, g in received.groupby(level=0)}
    names = pd.concat([mps[["constituency_id", "seat", "state"]], w[["constituency_id", "seat", "state"]]]).drop_duplicates("constituency_id")
    members: dict = {}
    for m in mps.sort_values("term", ascending=False).itertuples():
        members.setdefault(m.constituency_id, []).append([m.term, m.mp])
    (out / "seat").mkdir(parents=True, exist_ok=True)
    for folder in ("payee", "near"):         # ids come and go with the data, so files of an earlier run must not stay
        shutil.rmtree(out / folder, ignore_errors=True)
        (out / folder).mkdir()
    dump = lambda f, o: (out / f).write_text(json.dumps(o, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")  # noqa: E731
    light = lambda q: {k: v for k, v in q.items() if k != "ids"}  # noqa: E731

    def seat(s):
        i, mine = s.constituency_id, by_seat.get(s.constituency_id, [])
        row = {"id": i, "name": s.seat, "state": s.state, "mps": members.get(i, []), "paid": round(float(paid.get(i, 0))), "works": int(works.get(i, 0))}
        mine = sorted(mine, key=lambda q: -q.get("in", {}).get(i, q["amount"]))
        dump(f"seat/{i}.json", {**row, "net": net.seat(i), "questions": [light(q) for q in mine]})
        return [i, s.seat, s.state, [m[1] for m in row["mps"]], row["paid"], len(mine)]
    index = _each(seat, list(names.sort_values(["state", "seat"]).itertuples(index=False)))
    total = {"date": today.isoformat(), "seats": len(index), "states": int(names.state.nunique()), "paid": round(float(known.amount.sum())),
             "works": int(known.work_id.nunique()), "questions": len(qs), "same_paid": r["copied"]["paid"], "same_works": r["copied"]["works"],
             "names_tested": r["names"]["tested"], "names_found": len(r["names"]["found"]), "prices_found": len(r["prices"]), "source": SOURCE}
    dump("index.json", index)
    hubs = payees(net, known, maybe, received, dump)
    for f, part in net.files():
        dump(f"{f}.json", part)
    total["payees"] = int(known.entity.nunique())
    dump("top.json", {"total": total, "home": [light(q) for q in pick(qs)]})
    dump("hubs.json", hubs)
    return total
