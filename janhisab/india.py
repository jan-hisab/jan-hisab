"""All India: read the downloaded eSAKSHI tables of every state, look for what stands out (standout.py),
and write the small files behind the front page.

  index.json        every seat: id, name, state, MPs, money paid, how many questions
  top.json          the totals, and the questions shown on the start page
  seat/<id>.json    one seat: its MPs, its money, its questions and the works behind each

Each amount comes with its "block": the works and the names it was paid to, so that the page can cut
the same money by person, office, kind of work or year. See block(). A seat also has its "river": the
money from the limit given to the MP down to the names it reached. See river().
"""
import gzip
import json
import re
from datetime import date
from pathlib import Path

import pandas as pd

from . import redact, standout
from .ingest.esakshi import SOURCE

HOME = 6                    # questions on the start page
NAMED = 100_000             # nobody paid less than this in a block is named
RIVER_NAMES = 6             # names in the river of a seat; the rest are "others"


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


def block(pay, w) -> dict:
    """Money as it was paid, ready to be cut in different ways.

      works  [title, approved on, marked complete, kind of work, seat], most money first
      cells  [work, amount, who got it, who paid]: one for each work and name, so they add up to the amount
      who, office, what, seat, title    the words these numbers point to; -1 is "not named"
    """
    paid = pay.assign(vendor_name=pay.vendor_name.fillna(""), ia=pay.ia.fillna("")).groupby(["work_id", "vendor_name", "ia"], as_index=False).amount.sum()
    order = paid.groupby("work_id").amount.sum().sort_values(ascending=False, kind="stable").index
    total = paid[paid.vendor_name != ""].groupby("vendor_name").amount.sum().sort_values(ascending=False, kind="stable")
    who = list(total[total >= NAMED].index)
    lists: dict = {"who": who, "office": [], "what": [], "seat": [], "title": []}
    place: dict = {k: {n: i for i, n in enumerate(v)} for k, v in lists.items()}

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
    cells = [[int(c.row), round(c.amount), place["who"].get(c.vendor_name, -1), at("office", c.ia) if c.ia else -1]
             for c in paid.sort_values(["row", "amount"], ascending=[True, False], kind="stable").itertuples()]
    return {**lists, "works": works, "cells": cells}


def river(limit, approved, pay, kinds, ask) -> dict:
    """One seat's money from its source to the last names on record: the limit given to its MPs, what was approved,
    what was paid, by how many offices, and to whom. Each step is part of the one before.

      names  [name, amount, works, amount worth asking about, public body], most money first
      others [names, amount, works, amount worth asking about]
    """
    pay = pay.assign(asked=pay.amount.where(pay.work_id.isin(ask), 0.0))
    by = pay.groupby("vendor_name").agg(amount=("amount", "sum"), works=("work_id", "nunique"), asked=("asked", "sum")).sort_values("amount", ascending=False, kind="stable")
    top = by[by.amount >= NAMED].head(RIVER_NAMES)
    rest = pay[~pay.vendor_name.isin(top.index)]
    return {"limit": round(limit), "approved": round(approved), "paid": round(pay.amount.sum()), "offices": int(pay.ia.nunique()),
            "names": [[n, round(r.amount), int(r.works), round(r.asked), int(kinds.get(n) != "other")] for n, r in top.iterrows()],
            "others": [len(by) - len(top), round(rest.amount.sum()), int(rest.work_id.nunique()), round(rest.asked.sum())]}


def questions(r, pay, w) -> list[dict]:
    """What the three checks found, as one list of plain records, largest amount first. 'id' stays the same between updates."""
    x = r["works"].set_index("id")
    pay = pay[(pay.amount > 0) & pay.work_id.isin(x.index)]
    w, of_work, of_vendor = w.set_index("id"), pay.groupby("work_id").indices, pay.groupby("vendor_id").indices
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
                    "offices_all": f["offices_all"], **{k: f.get(k) for k in keep}, "years": years(ids), "block": block(rows(of_vendor, f["numbers"]), w)})
    for p in r["prices"]:
        side = lambda s: {"words": s["title"][:200], "unit": round(s["unit"]), "n": s["works"], "on": s["on"], "name": (s["names"] or [None])[0]}  # noqa: E731
        out.append({"q": "price", "ids": p["high"]["ids"], "id": f"p{min(p['high']['ids'], key=int)}", "seat": p["seat"], "amount": p["extra"], "ratio": p["ratio"],
                    "n": p["high"]["works"], "low": side(p["low"]), "high": side(p["high"]), "years": years(p["high"]["ids"]), "block": block(rows(of_work, p["high"]["ids"]), w)})
    return sorted(out, key=lambda q: -q["amount"])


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
    r = standout.run(w, pay, today)
    qs = [q for q in questions(r, pay, w) if q["seat"] not in silent and not set(q.get("seats", ())) & set(silent)]
    by_seat: dict = {}
    for q in qs:
        for s in q.get("seats") or [q["seat"]]:
            by_seat.setdefault(s, []).append(q)
    known = pay[pay.amount > 0]
    of_seat, kinds = known.groupby("constituency_id").indices, standout.kinds(known)
    limit, approved = mps.groupby("constituency_id").limit.sum(), w.groupby("constituency_id").sanctioned_amount.sum()
    paid, works = known.groupby("constituency_id").amount.sum(), known.groupby("constituency_id").work_id.nunique()
    names = pd.concat([mps[["constituency_id", "seat", "state"]], w[["constituency_id", "seat", "state"]]]).drop_duplicates("constituency_id")
    people: dict = {}
    for m in mps.sort_values("term", ascending=False).itertuples():
        people.setdefault(m.constituency_id, []).append([m.term, m.mp])
    (out / "seat").mkdir(parents=True, exist_ok=True)
    dump = lambda f, o: (out / f).write_text(json.dumps(o, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")  # noqa: E731
    light = lambda q: {k: v for k, v in q.items() if k != "ids"}  # noqa: E731
    index = []
    for s in names.sort_values(["state", "seat"]).itertuples():
        i, mine = s.constituency_id, by_seat.get(s.constituency_id, [])
        row = {"id": i, "name": s.seat, "state": s.state, "mps": people.get(i, []), "paid": round(float(paid.get(i, 0))), "works": int(works.get(i, 0))}
        mine = sorted(mine, key=lambda q: -q.get("in", {}).get(i, q["amount"]))
        ask = {k for q in mine for k in q["ids"]}
        flow = river(limit.get(i, 0), approved.get(i, 0), known.iloc[of_seat.get(i, [])], kinds, ask) if limit.get(i, 0) > 0 else None
        dump(f"seat/{i}.json", {**row, "river": flow, "questions": [light(q) for q in mine]})
        index.append([i, s.seat, s.state, [m[1] for m in row["mps"]], row["paid"], len(mine)])
    total = {"date": today.isoformat(), "seats": len(index), "states": int(names.state.nunique()), "paid": round(float(known.amount.sum())),
             "works": int(known.work_id.nunique()), "questions": len(qs), "same_paid": r["copied"]["paid"], "same_works": r["copied"]["works"],
             "names_tested": r["names"]["tested"], "names_found": len(r["names"]["found"]), "prices_found": len(r["prices"]), "source": SOURCE}
    dump("index.json", index)
    dump("top.json", {"total": total, "home": [light(q) for q in pick(qs)]})
    return total
