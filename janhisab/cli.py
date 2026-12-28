"""Command line: python -m janhisab <command>

  init                         create the database and load MP constituencies
  import-mplads FILE [--lakhs] [--url URL]
  import-mla-works FILE [--lakhs] [--url URL]   MLA fund works (e.g. typed-in RTI reply)
  import-purchases FILE --source GEM|CPPP|MPTENDERS|RTI [--lakhs] [--url URL]
  import-benchmarks FILE
  import-esakshi-limit FILE --as-of YYYY-MM-DD   eSAKSHI 'Allocated Limit for Hon'ble MPs' export
  fetch-esakshi [--state S] [--from-raw DIR]   download all MPLADS works/payments for a state live
  import-esakshi-works FILE [FILE ...]          eSAKSHI works recommended/sanctioned/completed/expenditure CSVs
  refresh [OUTDIR]             rebuild from live sources, run rules, export (the scheduled job)
  fetch-state-mplads           MPLADS state totals for MP from data.gov.in
  categorise                   re-run item categorisation after editing config/categories.json
  flags                        run all anomaly rules and print a summary
  review PAGE --raw DIR        write a private page for deciding, by hand, which payees are one
  reviewed FILE                add the answers from that page to config/same_payee.json
  export OUTDIR                write JSON files for the static website
"""
import argparse
import json
import shutil
from datetime import date
from pathlib import Path

from . import anomalies, boundaries, categorise, flows, india, people, places, review
from .db import DEFAULT_DB, ROOT, connect
from .ingest import datagovin, esakshi, mplads, procurement


def main(argv=None):
    ap = argparse.ArgumentParser(prog="janhisab")
    ap.add_argument("--db", default=str(DEFAULT_DB))
    sub = ap.add_subparsers(dest="cmd", required=True)
    sub.add_parser("init")
    m = sub.add_parser("import-mplads")
    m.add_argument("file"); m.add_argument("--lakhs", action="store_true"); m.add_argument("--url")
    w = sub.add_parser("import-mla-works")
    w.add_argument("file"); w.add_argument("--lakhs", action="store_true"); w.add_argument("--url")
    p = sub.add_parser("import-purchases")
    p.add_argument("file"); p.add_argument("--source", required=True)
    p.add_argument("--lakhs", action="store_true"); p.add_argument("--url")
    b = sub.add_parser("import-benchmarks"); b.add_argument("file")
    el = sub.add_parser("import-esakshi-limit"); el.add_argument("file"); el.add_argument("--as-of", required=True)
    ew = sub.add_parser("import-esakshi-works"); ew.add_argument("files", nargs="+")
    fe = sub.add_parser("fetch-esakshi"); fe.add_argument("--state", default="Madhya Pradesh")
    fe.add_argument("--from-raw", help="reload a saved raw snapshot folder instead of downloading")
    rf = sub.add_parser("refresh"); rf.add_argument("outdir", nargs="?", default="site/data")
    ia = sub.add_parser("india"); ia.add_argument("outdir", nargs="?", default="site/data/india")
    ia.add_argument("--raw", help="read a folder of saved tables instead of downloading")
    rv = sub.add_parser("review"); rv.add_argument("page"); rv.add_argument("--raw", required=True)
    ra = sub.add_parser("reviewed"); ra.add_argument("answers")
    sub.add_parser("fetch-state-mplads")
    sub.add_parser("categorise")
    sub.add_parser("flags")
    e = sub.add_parser("export"); e.add_argument("outdir")
    a = ap.parse_args(argv)
    if a.cmd == "india":
        return all_india(Path(a.outdir), Path(a.raw) if a.raw else None)

    if a.cmd == "review":
        return print(f"{review.page(Path(a.raw), Path(a.page))} pairs to look at in {a.page}. It has full names: do not publish it.")
    if a.cmd == "reviewed":
        return print(review.save(Path(a.answers).read_text(encoding="utf-8")))

    con = connect(a.db)
    unit = "lakhs" if getattr(a, "lakhs", False) else "rupees"
    if a.cmd == "refresh":
        con.close()
        return refresh(Path(a.db), Path(a.outdir))
    if a.cmd == "init":
        pcs, acs = boundaries.load(con)
        print(f"Loaded {pcs} Lok Sabha and {acs} Vidhan Sabha constituencies for Madhya Pradesh.")
    elif a.cmd in ("import-mplads", "import-mla-works"):
        scheme = "MPLADS" if a.cmd == "import-mplads" else "MLALADS"
        n, unmatched = mplads.import_works(con, a.file, unit, source_url=a.url, scheme=scheme)
        print(f"Imported {n} {scheme} works.")
        if unmatched:
            print("Could not match these constituency names (add aliases or fix spelling):", ", ".join(unmatched))
    elif a.cmd == "import-purchases":
        print(f"Imported {procurement.import_purchases(con, a.file, a.source.upper(), unit, a.url)} purchase lines.")
    elif a.cmd == "import-benchmarks":
        print(f"Imported {procurement.import_benchmarks(con, a.file)} benchmark prices.")
    elif a.cmd == "import-esakshi-limit":
        n, unmatched = esakshi.import_allocated_limit(con, a.file, a.as_of)
        print(f"Loaded allocated limits for {n} Madhya Pradesh MPs.")
        if unmatched:
            print("Unmatched constituencies:", ", ".join(unmatched))
    elif a.cmd == "import-esakshi-works":
        r = esakshi.import_works_exports(con, a.files)
        print(f"Loaded {r['works']} works and {r['payments_loaded']} payments.", {k: v for k, v in r.items() if k not in ("works", "payments_loaded")})
    elif a.cmd == "fetch-esakshi":
        from .ingest import esakshi_api
        r = (esakshi_api.load_raw(con, a.from_raw, a.state) if a.from_raw
             else esakshi_api.load(con, esakshi_api.fetch(a.state), a.state))
        print(f"Loaded {r['works']} works, {r['payments_loaded']} payments, {r['allocations']} MP limits.",
              "Unmatched:", r["unmatched"] or "none")
    elif a.cmd == "fetch-state-mplads":
        print(f"Loaded {datagovin.import_mplads_statewise(con)} years of MPLADS state totals from data.gov.in.")
    elif a.cmd == "categorise":
        print(f"Categorised {categorise.run(con)} purchase lines.")
    elif a.cmd == "flags":
        df = anomalies.run(con)
        if df.empty:
            print("No flags.")
        else:
            print(df.groupby(["rule", "severity"]).size().to_string())
            print()
            for r in df.sort_values("score", ascending=False, na_position="last").head(15).itertuples():
                print(f"[{r.severity.upper():6}] {r.rule}: {r.explanation}")
    elif a.cmd == "export":
        export(con, Path(a.outdir))


def export(con, out: Path):
    """Write the static site's data. Small state-wide files load up front; each Lok Sabha seat's
    works, payments and flags go in their own file (seats/<id>.json) that loads when it is opened."""
    out.mkdir(parents=True, exist_ok=True)
    q = lambda sql, *p: json.loads(con.execute(sql, list(p)).df().to_json(orient="records", date_format="iso"))
    dump = lambda name, obj, **kw: (out / name).write_text(json.dumps(obj, ensure_ascii=False, **kw), encoding="utf-8")  # noqa: E731
    dump("constituencies.json", q("SELECT * FROM constituency ORDER BY kind, number"), indent=1)
    dump("state_allocation.json", q("SELECT * EXCLUDE (fetched_at) FROM state_allocation ORDER BY financial_year"), indent=1)
    for f in ["mp_assembly.geojson", "mp_parliamentary.geojson"]:
        shutil.copy(ROOT / "data" / "boundaries" / f, out / f)
    dump("allocations.json", q("SELECT * EXCLUDE (fetched_at) FROM allocation ORDER BY constituency_id, financial_year"), indent=1)

    flags = q("SELECT * FROM flag")
    silent = _silenced(date.today())
    if silent:
        print("Election silence, no flags published for:", ", ".join(sorted(silent)))
    for fl in flags:
        fl["evidence"] = json.loads(fl["evidence"]) if fl["evidence"] else {}
    sev = {"high": 0, "medium": 1, "info": 2}
    flags.sort(key=lambda f: (sev.get(f["severity"], 9), -(f["score"] or 0)))
    flags = [fl for fl in flags if fl["evidence"].get("constituency_id") not in silent]
    by_seat: dict = {}
    for fl in flags:
        by_seat.setdefault(fl["evidence"].get("constituency_id"), []).append(fl)

    seats_dir = out / "seats"
    if seats_dir.exists():
        shutil.rmtree(seats_dir)
    seats_dir.mkdir()
    work_cols = ("id, tenure, title, sector, district, implementing_agency, estimated_cost, sanctioned_amount, "
                 "spent_amount, status, recommended_on, sanctioned_on, completed_on")
    seats, found, located = {}, {}, {}
    # everything is counted, compared and placed with the full names; what is written has initials for private people
    names = [n for (n,) in con.execute("SELECT DISTINCT vendor_name FROM payment WHERE vendor_name IS NOT NULL").fetchall()]
    who = people.People(names)
    payee = {n: who.shown(n, flows.classify(n)[0] != "other") for n in names}
    office = lambda n: n and who.shown(n, people.OFFICE)  # noqa: E731
    look = Look(payee)
    gaz = places.Gazetteer.load(pc_of=dict(con.execute("SELECT id, pc_id FROM constituency WHERE kind = 'AC'").fetchall()))
    for (cid,) in con.execute("SELECT DISTINCT constituency_id FROM work WHERE constituency_id IS NOT NULL").fetchall():
        works = q(f"SELECT {work_cols} FROM work WHERE constituency_id = ? ORDER BY sanctioned_amount DESC NULLS LAST", cid)
        for w in works:
            w["stage"] = flows.stage(w["status"], w["sanctioned_amount"], w["spent_amount"])
        pays = q("SELECT work_id, agency, ia, paid_on, vendor_name, vendor_id, amount FROM payment "
                 "WHERE constituency_id = ? ORDER BY paid_on", cid)
        for p in pays:
            p["ia_kind"] = flows.classify(p["ia"])[0]
            p["payee_kind"], p["corp"] = flows.classify(p["vendor_name"])
        _place(gaz, cid, works, pays, found, located)
        fl = by_seat.get(cid, [])
        look.add(cid, works, pays, fl)
        for p in pays:
            p["vendor_name"], p["ia"], p["agency"] = payee.get(p["vendor_name"]), office(p["ia"]), office(p["agency"])
        for w in works:
            w["implementing_agency"] = office(w["implementing_agency"])
        for f in fl:
            _shorten(f, payee)
        (seats_dir / f"{cid}.json").write_text(json.dumps({"works": works, "payments": pays, "flags": fl},
                                                          ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        tot = con.execute("SELECT tenure, count(*), sum(sanctioned_amount), sum(spent_amount) FROM work "
                          "WHERE constituency_id = ? GROUP BY 1", [cid]).fetchall()
        seats[cid] = {"works": sum(t[1] for t in tot), "flags": len(fl),
                      "tenures": {t[0]: {"works": t[1], "sanctioned": t[2], "paid": t[3]} for t in tot}}

    for fl in flags:                     # also those that belong to no seat
        _shorten(fl, payee)
    # state-wide summary: counts per rule and the strongest few examples of each
    rules: dict = {}
    for fl in flags:
        r = rules.setdefault(fl["rule"], {"count": 0, "severity": fl["severity"], "top": []})
        r["count"] += 1
        if len(r["top"]) < 5:
            r["top"].append(fl)
    w = con.execute("SELECT * FROM work").df()
    p = con.execute("SELECT * FROM payment").df()
    metrics = anomalies.seat_metrics(w, p, json.loads((ROOT / "config" / "rules.json").read_text(encoding="utf-8")), date.today())
    for m in metrics.values():
        if m.get("top_vendor"):
            m["top_vendor"] = payee[m["top_vendor"]]
    net = flows.network(flows.payments(w, p))
    for r in net["payees"].values():
        r["name"] = payee.get(r["name"])
    dump("network.json", net, separators=(",", ":"))
    dump("places.json", {"cols": ["name", "tehsil", "district", "seat", "lat", "lon", "works", "amount", "id"],
                         "rows": sorted(found.values(), key=lambda r: r[0].lower())}, separators=(",", ":"))
    dump("summary.json", {"seats": seats, "located": located, "rules": rules, "metrics": metrics, "kinds": look.kinds_total()},
         separators=(",", ":"), default=str)
    for name, obj in look.files().items():
        dump(name, obj, separators=(",", ":"), default=str)
    cfg = json.loads((ROOT / "config" / "rules.json").read_text(encoding="utf-8"))
    dump("meta.json", {"generated_at": date.today().isoformat(),
                       "updated_at": __import__("datetime").datetime.now(__import__("zoneinfo").ZoneInfo("Asia/Kolkata")).isoformat(timespec="minutes"),
                       "rules": cfg}, indent=1)
    print(f"Wrote site data for {len(seats)} seats to {out}")


def _shorten(flag, payee):
    """Write the payee of a flag as the site shows it, in every field that has the name."""
    full = flag["evidence"].get("vendor")
    if full and payee.get(full, full) != full:
        for k in ("entity_id", "explanation", "explanation_hi"):
            flag[k] = flag[k] and flag[k].replace(full, payee[full])
        flag["evidence"]["vendor"] = payee[full]


class Look:
    """Every approved work and its payments in one small file (look.json), so that a visitor can go from any
    place, kind of work or name to any other. Lists are parallel; numbers point into the lists of names.
    The titles, which only the lists of works need, are in titles.json, and the questions in asks.json."""
    DAY0 = date(2023, 1, 1)
    STAGES = ["done", "full", "part", "none"]
    SMALL = 100_000                      # as on the rest of the site: ordinary names paid less than this in a seat are counted, not named

    def __init__(self, shown=None):
        """shown: how the site writes each payee's name (people.py)."""
        self.shown, self.full = shown or {}, []
        self.seats, self.kinds, self.payees, self.places = [], {}, {"small": 0}, {}
        self.payee_rows, self.place_rows = [["small", "", "other", None]], []
        self.w = {k: [] for k in ("s", "k", "a", "st", "y", "t", "pl", "n")}     # seat, kind, amount, stage, year, term, place, payments
        self.p = {k: [] for k in ("p", "a", "d")}                                # payee, amount, day
        self.titles, self.ids, self.asks = [], [], []

    @staticmethod
    def _key(p):
        return f"corp:{p['corp']}" if p.get("corp") else str(p["vendor_id"] or f"n:{p['vendor_name']}")

    def add(self, cid, works, pays, flags):
        s, by_work, total = len(self.seats), {}, {}
        self.seats.append(cid)
        for p in pays:
            k = self._key(p)
            total[k] = total.get(k, 0) + (p["amount"] or 0)
            by_work.setdefault(p["work_id"], []).append((k, p))
        for w in works:
            if not w["sanctioned_amount"]:
                continue
            on, pl = w["sanctioned_on"], w.get("place") or {}
            kind = __import__("re").sub(r"^\d+(\.\d+)*\s+", "", w["sector"] or "Other")
            place = (pl.get("village_id") or (f"b:{pl['block']}" if pl.get("block") else None)) if pl else None
            if place and (s, place) not in self.places:
                self.places[s, place] = len(self.place_rows)
                self.place_rows.append([place, pl.get("village") or pl["block"], 0 if pl.get("village") else 1, pl.get("tehsil") or ""])
            mine = by_work.get(w["id"], [])
            row = (s, self.kinds.setdefault(kind, len(self.kinds)), round(w["sanctioned_amount"]), self.STAGES.index(w["stage"]),
                   int(on[:4]) - (int(on[5:7]) < 4) if on else 0, int((w["tenure"] or "0")[:2]) if (w["tenure"] or "")[:2].isdigit() else 0,
                   self.places[s, place] if place else -1, len(mine))
            for k, v in zip(self.w, row):
                self.w[k].append(v)
            for k, p in mine:
                if p["payee_kind"] == "other" and total[k] < self.SMALL:
                    k = "small"
                if k not in self.payees:
                    self.payees[k] = len(self.payee_rows)
                    self.payee_rows.append([k, " ".join((self.shown.get(p["vendor_name"], p["vendor_name"]) or "").split()), p["payee_kind"], p["corp"]])
                    self.full.append(people.plain(p["vendor_name"]))
                self.p["p"].append(self.payees[k])
                self.p["a"].append(round(p["amount"] or 0))
                self.p["d"].append((date.fromisoformat(p["paid_on"][:10]) - self.DAY0).days if p["paid_on"] else -1)
            self.titles.append(" ".join((w["title"] or "").split()))
            self.ids.append(w["id"])
        for f in flags:
            e = {k: v for k, v in f["evidence"].items() if k not in ("works", "source_url")}
            if e.get("vendor"):
                e["payees"] = sorted({self._key(p) for p in pays if p["vendor_name"] == e["vendor"] and e.get("vendor_id") in (None, str(p["vendor_id"]))})
            elif f["entity_type"] == "work":
                e["payees"] = sorted({k for k, _ in by_work.get(f["entity_id"], [])})
            if "works" in f["evidence"]:
                e["n"] = len(f["evidence"]["works"])
            _shorten(f := {**f, "evidence": e}, self.shown)
            self.asks.append({"rule": f["rule"], "id": f["entity_id"], "seat": cid, "severity": f["severity"], "score": f["score"], "e": e})

    def kinds_total(self):
        """[official type, rupees approved, works], largest first: what the first screen shows before look.json arrives."""
        names, t = list(self.kinds), {}
        for k, a in zip(self.w["k"], self.w["a"]):
            x = t.setdefault(names[k], [0, 0])
            x[0] += a
            x[1] += 1
        return sorted(([k, *v] for k, v in t.items()), key=lambda r: -r[1])

    def files(self):
        kinds = json.loads((ROOT / "config" / "payee_kinds.json").read_text(encoding="utf-8"))
        # others in the record with exactly this name: perhaps the same payee, perhaps not. Initials cannot tell, so it is said here
        same: dict = {}
        for r, n in zip(self.payee_rows[1:], self.full):
            if not r[3] and r[0].isdigit():
                same.setdefault(n, []).append(r[0])
        for r, n in zip(self.payee_rows[1:], self.full):
            if not r[3] and (others := [k for k in same.get(n, ()) if k != r[0]]):
                r.append(others)
        return {"look.json": {"day0": self.DAY0.isoformat(), "seats": self.seats, "kinds": list(self.kinds), "payees": self.payee_rows,
                              "corps": {c["id"]: [c["name"], c["name_hi"]] for c in kinds["corporations"]}, "places": self.place_rows, "w": self.w, "p": self.p},
                "titles.json": {"id": self.ids, "t": self.titles}, "asks.json": self.asks}


def _place(gaz, cid, works, pays, found, located):
    """Add 'place' to each work of a seat; collect the villages found and how many works were placed."""
    names = {}
    for p in pays:
        names.setdefault(p["work_id"], (p["ia"], p["vendor_name"]))
    n = located[cid] = {"village": 0, "block": 0, "none": 0, "none_amount": 0}
    for w in works:
        r = gaz.locate(w["district"], w["title"], *names.get(w["id"], (None, None)), cid)
        amount = w["sanctioned_amount"] or w["estimated_cost"] or 0
        w["place"] = None
        if not r:
            n["none"] += 1
            n["none_amount"] += amount
            continue
        n["block" if r["level"] == "block" else "village"] += 1
        w["place"] = {k: v for k, v in r.items() if v is not None}
        if r["village_id"]:
            f = found.setdefault((cid, r["village_id"]), [r["village"], r["tehsil"], w["district"], cid,
                                                          *(r["at"] or (None, None)), 0, 0, r["village_id"]])
            f[6] += 1
            f[7] += amount


def _silenced(today) -> set:
    """Constituencies inside an election silence window today (config/election_silence.json)."""
    f = ROOT / "config" / "election_silence.json"
    if not f.exists():
        return set()
    out = set()
    for p in json.loads(f.read_text(encoding="utf-8")).get("periods", []):
        if date.fromisoformat(p["from"]) <= today <= date.fromisoformat(p["to"]):
            out.update(p["constituencies"])
    return out


def refresh(db: Path, out: Path):
    """Rebuild everything from the live sources: what the scheduled job runs."""
    from .ingest import esakshi_api
    if db.exists():
        db.unlink()
    con = connect(db)
    boundaries.load(con)
    try:
        print("data.gov.in:", datagovin.import_mplads_statewise(con))
    except Exception as e:  # state totals are a nice-to-have; never block the main refresh
        print("data.gov.in state totals failed:", e)
    r = esakshi_api.load(con, esakshi_api.fetch("Madhya Pradesh"))
    print(f"eSAKSHI: {r['works']} works, {r['payments_loaded']} payments, unmatched: {r['unmatched'] or 'none'}")
    if r["works"] < 1000 or r["unmatched"]:
        raise SystemExit("eSAKSHI returned too little data or unknown seats; keeping the previous site.")
    df = anomalies.run(con)
    print(df.groupby(["rule", "severity"]).size().to_string())
    export(con, out)


def all_india(out: Path, raw: Path | None = None):
    """The front page's data, for every state. Downloads today's tables (one request at a time), unless given a folder."""
    if raw is None:
        from .ingest import esakshi_api
        raw = ROOT / "data" / "raw" / "india" / date.today().isoformat()
        failed = esakshi_api.fetch_india(raw)
        if failed:
            raise SystemExit(f"{len(failed)} tables could not be downloaded; keeping the previous data. Run again to go on: {failed[:5]}")
    print(india.build(raw, out, silent=_silenced(date.today())))


if __name__ == "__main__":
    main()
