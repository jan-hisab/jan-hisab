"""All India: read the downloaded eSAKSHI tables of every state, look for what stands out (standout.py),
and write the small files behind the front page.

  index.json        every seat: id, name, state, MPs, money paid, how many questions
  top.json          the totals, and the largest questions in the country
  seat/<id>.json    one seat: its MPs, its money, its questions and the works behind each
"""
import gzip
import json
import re
from datetime import date
from pathlib import Path

import pandas as pd

from . import redact, standout
from .ingest.esakshi import SOURCE

LIST = 60                   # works listed under a question; the full list is in the official record
TOP = 30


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


def questions(r) -> list[dict]:
    """What the three checks found, as one list of plain records, largest amount first. 'id' stays the same between updates."""
    x = r["works"].set_index("id")
    out = []

    def years(ids):
        y = x.loc[ids].sanctioned_on.dropna().dt.year
        return [int(y.min()), int(y.max())] if len(y) else None

    def works(ids):
        g = x.loc[ids].sort_values("paid", ascending=False)
        return [[" ".join(str(t).split())[:220], round(p), str(o.date()) if pd.notna(o) else None, 1 if pd.notna(c) else 0]
                for t, p, o, c in zip(g.title.head(LIST), g.paid, g.sanctioned_on, g.completed_on)]
    for g in r["copied"]["groups"] if r["copied"] else []:
        out.append({"q": "same", "id": f"s{min(g['ids'], key=int)}", "seat": g["seat"], "amount": g["paid"], "n": g["works"], "words": g["title"][:200],
                    "office": g["office"], "name": g["name"], "years": years(g["ids"]), "works": works(g["ids"])})
    for f in r["names"]["found"]:
        ids = list(r["works"].id[r["works"].key == f["key"]])
        keep = ("name", "offices", "price_n", "price_of", "price_at", "share", "share_seat", "copied_n", "days", "days_usual", "late_n", "late_of", "late_usual", "odd", "luck", "numbers")
        out.append({"q": "name", "id": f"n{f['key']}", "seat": f["main"], "seats": f["seats"], "in": f["by_seat"], "amount": round(f["amount"]), "n": f["works"],
                    "offices_all": f["offices_all"], **{k: f.get(k) for k in keep}, "years": years(ids), "works": works(ids)})
    for p in r["prices"]:
        side = lambda s: {"words": s["title"][:200], "unit": round(s["unit"]), "n": s["works"], "on": s["on"], "name": (s["names"] or [None])[0]}  # noqa: E731
        out.append({"q": "price", "id": f"p{min(p['high']['ids'], key=int)}", "seat": p["seat"], "amount": p["extra"], "ratio": p["ratio"],
                    "n": p["high"]["works"], "low": side(p["low"]), "high": side(p["high"]), "years": years(p["high"]["ids"]), "works": works(p["high"]["ids"])})
    return sorted(out, key=lambda q: -q["amount"])


def build(raw: Path, out: Path, today: date | None = None, silent=()) -> dict:
    """Read, check and write. Returns the totals."""
    today = today or date.today()
    w, pay, mps = read(raw)
    r = standout.run(w, pay, today)
    qs = [q for q in questions(r) if q["seat"] not in silent and not set(q.get("seats", ())) & set(silent)]
    by_seat: dict = {}
    for q in qs:
        for s in q.get("seats") or [q["seat"]]:
            by_seat.setdefault(s, []).append(q)
    known = pay[pay.amount > 0]
    paid, works = known.groupby("constituency_id").amount.sum(), known.groupby("constituency_id").work_id.nunique()
    names = pd.concat([mps[["constituency_id", "seat", "state"]], w[["constituency_id", "seat", "state"]]]).drop_duplicates("constituency_id")
    people: dict = {}
    for m in mps.sort_values("term", ascending=False).itertuples():
        people.setdefault(m.constituency_id, []).append([m.term, m.mp])
    (out / "seat").mkdir(parents=True, exist_ok=True)
    dump = lambda f, o: (out / f).write_text(json.dumps(o, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")  # noqa: E731
    index = []
    for s in names.sort_values(["state", "seat"]).itertuples():
        i, mine = s.constituency_id, by_seat.get(s.constituency_id, [])
        row = {"id": i, "name": s.seat, "state": s.state, "mps": people.get(i, []), "paid": round(float(paid.get(i, 0))), "works": int(works.get(i, 0))}
        mine = sorted(mine, key=lambda q: -q.get("in", {}).get(i, q["amount"]))
        dump(f"seat/{i}.json", {**row, "questions": mine})
        index.append([i, s.seat, s.state, [m[1] for m in row["mps"]], row["paid"], len(mine)])
    total = {"date": today.isoformat(), "seats": len(index), "states": int(names.state.nunique()), "paid": round(float(known.amount.sum())),
             "works": int(known.work_id.nunique()), "questions": len(qs), "same_paid": r["copied"]["paid"], "same_works": r["copied"]["works"],
             "names_tested": r["names"]["tested"], "names_found": len(r["names"]["found"]), "prices_found": len(r["prices"]), "source": SOURCE}
    dump("index.json", index)
    light = lambda q: {k: v for k, v in q.items() if k != "works"}  # noqa: E731
    dump("top.json", {"total": total, "top": {k: [light(q) for q in qs if q["q"] == k][:TOP] for k in ("name", "same", "price")}})
    return total
