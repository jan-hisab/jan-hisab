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
  export OUTDIR                write JSON files for the static website
"""
import argparse
import json
import shutil
from datetime import date
from pathlib import Path

from . import anomalies, boundaries, categorise, flows, follow, places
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
    sub.add_parser("fetch-state-mplads")
    sub.add_parser("categorise")
    sub.add_parser("flags")
    e = sub.add_parser("export"); e.add_argument("outdir")
    a = ap.parse_args(argv)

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
    seats, found, located, trail = {}, {}, {}, follow.Follow()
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
        trail.add(cid, works, pays, fl)
        (seats_dir / f"{cid}.json").write_text(json.dumps({"works": works, "payments": pays, "flags": fl},
                                                          ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        tot = con.execute("SELECT tenure, count(*), sum(sanctioned_amount), sum(spent_amount) FROM work "
                          "WHERE constituency_id = ? GROUP BY 1", [cid]).fetchall()
        seats[cid] = {"works": sum(t[1] for t in tot), "flags": len(fl),
                      "tenures": {t[0]: {"works": t[1], "sanctioned": t[2], "paid": t[3]} for t in tot}}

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
    d = flows.payments(w, p)
    dump("flow.json", flows.state_flow(d), separators=(",", ":"))
    dump("network.json", flows.network(d), separators=(",", ":"))
    dump("follow.json", trail.result(), separators=(",", ":"))
    dump("months.json", _months(p), separators=(",", ":"))
    dump("places.json", {"cols": ["name", "tehsil", "district", "seat", "lat", "lon", "works", "amount", "id"],
                         "rows": sorted(found.values(), key=lambda r: r[0].lower())}, separators=(",", ":"))
    dump("summary.json", {"seats": seats, "located": located, "rules": rules, "metrics": metrics}, separators=(",", ":"), default=str)
    cfg = json.loads((ROOT / "config" / "rules.json").read_text(encoding="utf-8"))
    dump("meta.json", {"generated_at": date.today().isoformat(),
                       "updated_at": __import__("datetime").datetime.now(__import__("zoneinfo").ZoneInfo("Asia/Kolkata")).isoformat(timespec="minutes"),
                       "rules": cfg}, indent=1)
    print(f"Wrote site data for {len(seats)} seats to {out}")


def _months(p) -> dict:
    """Rupees paid per month in each seat, with every month from the first payment to the last."""
    p = p[p.constituency_id.notna() & p.paid_on.notna() & p.amount.notna()]
    if p.empty:
        return {"months": [], "seats": {}}
    m = p.paid_on.astype("datetime64[ns]").dt.to_period("M")
    months = [str(x) for x in __import__("pandas").period_range(m.min(), m.max(), freq="M")]
    by = p.groupby(["constituency_id", m.astype(str)]).amount.sum()
    return {"months": months, "seats": {cid: [round(by.get((cid, k), 0)) for k in months]
                                        for cid in sorted(p.constituency_id.unique())}}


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


if __name__ == "__main__":
    main()
