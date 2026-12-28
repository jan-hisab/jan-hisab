"""Fetch MPLADS data straight from the eSAKSHI public dashboard (mplads.mospi.gov.in).

These are the same JSON calls the public dashboard makes when a visitor picks a state and
clicks a tile: no login, no CAPTCHA. They return exactly what the dashboard's CSV buttons
export, plus a few extra fields (implementing agency, vendor id, letter number).

Be polite: one request at a time, a pause between requests, and a full refresh every 6 hours.
A whole state is five requests per Lok Sabha term.
"""
from __future__ import annotations

import gzip
import json
import time
from datetime import date
from pathlib import Path

import pandas as pd
import requests

from ..db import ROOT
from .. import redact
from ..boundaries import resolve
from . import upsert
from .esakshi import SOURCE, load_frames

BASE = "https://mplads.mospi.gov.in/rest/PreLoginDashboardData/"
HEADERS = {
    "User-Agent": "jan-hisab/0.1 (open data client)",
    "Content-Type": "application/json; charset=utf-8",
}
LOK_SABHA = "2"
# dashboard tile name -> our table kind
TILES = {
    "Works Recommended": "recommended",
    "Works Sanctioned": "sanctioned",
    "Works Completed": "completed",
    "Expenditure on Completed and On-going Works as on Date": "payments",
    "Allocated Limit for Hon'ble MPs": "allocated",
}
PAUSE = 2.0


class Client:
    def __init__(self, pause: float = PAUSE, retries: int = 4):
        self.s = requests.Session()
        self.s.headers.update(HEADERS)
        self.pause, self.retries = pause, retries

    def post(self, endpoint: str, body: dict):
        for attempt in range(self.retries):
            try:
                r = self.s.post(BASE + endpoint, data=json.dumps(body), timeout=300)
                r.raise_for_status()
                time.sleep(self.pause)
                return r.json()
            except (requests.RequestException, ValueError):
                if attempt == self.retries - 1:
                    raise
                time.sleep(self.pause * 5 * (attempt + 1))

    def state_id(self, state: str) -> int:
        for s in self.post("getStateData", {}):
            if s["STATE_NAME"].strip().lower() == state.lower():
                return s["STATE_ID"]
        raise ValueError(f"eSAKSHI has no state called {state!r}")

    def tenures(self) -> list[dict]:
        return self.post("getTenureData", {"uname": f"0,0,0,{LOK_SABHA}"})

    def table(self, state_id: int, tenure_id: int, tile: str) -> list[dict]:
        combo = f"{state_id},0,0,{LOK_SABHA},{tenure_id}"
        d = self.post("getTilesReportData", {"combo": combo, "key": tile})
        rows = []
        for v in d.values():
            rows += json.loads(v) if isinstance(v, str) else (v or [])
        # drop the totals row; remove private phone numbers etc. before anything is stored
        return [redact.record(r) for r in rows if r.get("CONSTITUENCY")]


def fetch(state: str = "Madhya Pradesh", tenures: list[str] | None = None,
          raw_dir: Path | None = None, client: Client | None = None) -> dict:
    """Download every table for every Lok Sabha term of one state. Returns
    {tenure caption: {kind: [records]}} and keeps a gzipped copy of each raw response."""
    c = client or Client()
    sid = c.state_id(state)
    wanted = [t for t in c.tenures() if tenures is None or t["CAPTION"] in tenures]
    raw_dir = raw_dir or ROOT / "data" / "raw" / "esakshi" / date.today().isoformat()
    raw_dir.mkdir(parents=True, exist_ok=True)
    out = {}
    for t in wanted:
        out[t["CAPTION"]] = {}
        for tile, kind in TILES.items():
            rows = c.table(sid, t["ID"], tile)
            out[t["CAPTION"]][kind] = rows
            slug = f"{state.lower().replace(' ', '_')}_{t['CAPTION'].split()[0]}_{kind}.json.gz"
            with gzip.open(raw_dir / slug, "wt", encoding="utf-8") as f:
                json.dump(rows, f, ensure_ascii=False)
    return out


INDIA_KINDS = ("sanctioned", "completed", "payments", "allocated")     # what the all-India checks read


def fetch_india(raw_dir: Path, client: Client | None = None, log=print) -> list[str]:
    """Download the tables the all-India checks need, for every state and term, one request at a time. Files already
    in raw_dir are kept, so a download that stopped goes on where it was. Returns what could not be fetched."""
    c = client or Client()
    raw_dir.mkdir(parents=True, exist_ok=True)
    states, tenures, failed = c.post("getStateData", {}), c.tenures(), []
    for s in states:
        name = s["STATE_NAME"].strip()
        for t in tenures:
            for tile, kind in TILES.items():
                f = raw_dir / f"{name.lower().replace(' ', '_')}_{t['CAPTION'].split()[0]}_{kind}.json.gz"
                if kind not in INDIA_KINDS or f.exists():
                    continue
                try:
                    rows = c.table(s["STATE_ID"], t["ID"], tile)
                except (requests.RequestException, ValueError) as e:
                    failed.append(f"{f.name}: {type(e).__name__}")
                    continue
                part = f.with_suffix(".part")
                with gzip.open(part, "wt", encoding="utf-8") as h:
                    json.dump(rows, h, ensure_ascii=False)
                part.replace(f)                          # a file that exists is always a whole one
        log(f"{name}: done", flush=True)
    return failed


def load(con, data: dict, state: str = "Madhya Pradesh", as_of: str | None = None) -> dict:
    """Load what fetch() returned into the database."""
    as_of = as_of or date.today().isoformat()
    frames, allocations, unmatched = [], [], set()
    for tenure, tables in data.items():
        for kind, rows in tables.items():
            if not rows:
                continue
            if kind == "allocated":
                for r in rows:
                    cid = resolve(con, r["CONSTITUENCY"], "PC")
                    if cid is None:
                        unmatched.add(r["CONSTITUENCY"])
                        continue
                    allocations.append({
                        "scheme": "MPLADS", "constituency_id": cid, "representative": r["MP_NAME"].strip(),
                        "financial_year": f"cumulative {tenure}", "entitled": float(r["ALLOCATED_AMT"]),
                        "released": None, "spent": None, "as_of": as_of, "source_url": SOURCE})
            else:
                frames.append((kind, pd.DataFrame(rows), tenure))
    counts = load_frames(con, frames, state)
    if allocations:
        upsert(con, "allocation", pd.DataFrame(allocations), ["scheme", "constituency_id", "financial_year"])
    counts["allocations"] = len(allocations)
    counts["unmatched"] = sorted(set(counts.get("unmatched", [])) | unmatched)
    return counts


def load_raw(con, raw_dir: Path, state: str = "Madhya Pradesh") -> dict:
    """Reload from a saved raw snapshot (no network)."""
    data: dict = {}
    for f in sorted(Path(raw_dir).glob("*.json.gz")):
        _, tenure_word, kind = f.name[: -len(".json.gz")].rsplit("_", 2)
        with gzip.open(f, "rt", encoding="utf-8") as fh:
            data.setdefault(f"{tenure_word} Lok Sabha", {})[kind] = json.load(fh)
    return load(con, data, state, as_of=Path(raw_dir).name)
