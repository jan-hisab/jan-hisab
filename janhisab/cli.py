"""Command line: python -m janhisab <command>

  init                         create the database and load MP constituencies
  import-mplads FILE [--lakhs] [--url URL]
  import-mla-works FILE [--lakhs] [--url URL]   MLA fund works (e.g. typed-in RTI reply)
  import-purchases FILE --source GEM|CPPP|MPTENDERS|RTI [--lakhs] [--url URL]
  import-benchmarks FILE
  import-esakshi-limit FILE --as-of YYYY-MM-DD   eSAKSHI 'Allocated Limit for Hon'ble MPs' export
  fetch-esakshi [--state S] [--from-raw DIR]   download all MPLADS works/payments for a state live
  import-esakshi-works FILE [FILE ...]          eSAKSHI works recommended/sanctioned/completed/expenditure CSVs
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

from . import anomalies, boundaries, categorise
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
    sub.add_parser("fetch-state-mplads")
    sub.add_parser("categorise")
    sub.add_parser("flags")
    e = sub.add_parser("export"); e.add_argument("outdir")
    a = ap.parse_args(argv)

    con = connect(a.db)
    unit = "lakhs" if getattr(a, "lakhs", False) else "rupees"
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
    out.mkdir(parents=True, exist_ok=True)
    q = lambda sql: json.loads(con.execute(sql).df().to_json(orient="records", date_format="iso"))
    (out / "constituencies.json").write_text(json.dumps(q("SELECT * FROM constituency ORDER BY kind, number"),
                                                        ensure_ascii=False, indent=1))
    (out / "state_allocation.json").write_text(json.dumps(
        q("SELECT * EXCLUDE (fetched_at) FROM state_allocation ORDER BY financial_year"), ensure_ascii=False, indent=1))
    rules = json.loads((ROOT / "config" / "rules.json").read_text())
    (out / "meta.json").write_text(json.dumps({"generated_at": date.today().isoformat(),
                                               "rules": rules}, indent=1))
    for f in ["mp_assembly.geojson", "mp_parliamentary.geojson"]:
        shutil.copy(ROOT / "data" / "boundaries" / f, out / f)
    (out / "allocations.json").write_text(json.dumps(
        q("SELECT * EXCLUDE (fetched_at) FROM allocation ORDER BY constituency_id, financial_year"), ensure_ascii=False, indent=1))
    (out / "works.json").write_text(json.dumps(q("SELECT * EXCLUDE (fetched_at) FROM work"), ensure_ascii=False))
    (out / "payments.json").write_text(json.dumps(q("SELECT * FROM payment ORDER BY paid_on"), ensure_ascii=False))
    (out / "purchases.json").write_text(json.dumps(q("SELECT * EXCLUDE (fetched_at) FROM purchase"), ensure_ascii=False))
    (out / "flags.json").write_text(json.dumps(q("SELECT * FROM flag ORDER BY severity, score DESC"), ensure_ascii=False))
    print(f"Wrote site data to {out}")


if __name__ == "__main__":
    main()
