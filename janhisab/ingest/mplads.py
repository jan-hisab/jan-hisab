"""MPLADS (Members of Parliament Local Area Development Scheme).

Sources, in order of preference:
  1. MPLADS-eSAKSHI public dashboard, mplads.mospi.gov.in (official, live)
  2. data.gov.in MPLADS datasets (official, periodic CSV)
  3. Compiled datasets such as dataful.in (secondary - verify against 1/2)

`import_works` loads any CSV/Excel export via the alias map below.
`fetch_live` is intentionally not implemented yet: it will be written after
the eSAKSHI dashboard's requests have been inspected, so that we read the
same JSON the public dashboard uses instead of guessing at HTML.
"""
import hashlib

import pandas as pd

from ..boundaries import resolve
from . import map_columns, read_table, to_date, to_rupees, upsert

WORK_ALIASES = {
    "official_id": ["work id", "work code", "workid", "work no"],
    "constituency": ["constituency", "constituency name", "lok sabha constituency", "pc name",
                     "assembly constituency", "ac name", "vidhan sabha"],
    "state": ["state", "state name"],
    "representative": ["mp name", "member name", "name of mp", "hon'ble mp", "mla name", "name of mla"],
    "financial_year": ["year", "financial year", "fy"],
    "title": ["work name", "name of work", "work description", "work title"],
    "sector": ["sector", "work sector", "category"],
    "district": ["district", "nodal district", "district name"],
    "implementing_agency": ["implementing agency", "ia name", "agency"],
    "estimated_cost": ["estimated cost", "recommended amount", "recommended cost"],
    "sanctioned_amount": ["sanctioned amount", "sanctioned cost", "amount sanctioned"],
    "spent_amount": ["expenditure", "amount spent", "expenditure incurred", "payment made"],
    "status": ["status", "work status"],
    "recommended_on": ["recommendation date", "recommended on", "date of recommendation"],
    "sanctioned_on": ["sanction date", "sanctioned on", "date of sanction"],
    "completed_on": ["completion date", "completed on", "date of completion"],
    "lat": ["latitude", "lat"],
    "lon": ["longitude", "lon", "long"],
    "source_url": ["source url", "url", "link"],
}


def import_works(con, path: str, amount_unit: str = "rupees", state: str = "Madhya Pradesh",
                 source_url: str | None = None, scheme: str = "MPLADS") -> tuple[int, list[str]]:
    """Load a works list. scheme='MPLADS' matches Lok Sabha seats, 'MLALADS' assembly seats."""
    kind = {"MPLADS": "PC", "MLALADS": "AC"}[scheme]
    raw = map_columns(read_table(path), WORK_ALIASES)
    if raw.state.notna().any():
        raw = raw[raw.state.astype(str).str.lower().str.strip() == state.lower()]

    ids, unmatched = [], set()
    for name in raw.constituency:
        cid = resolve(con, str(name), kind)
        if cid is None and pd.notna(name):
            unmatched.add(str(name))
        ids.append(cid)

    def wid(r):
        if pd.notna(r.official_id):
            return f"{scheme}:{r.official_id}"
        h = hashlib.sha1(f"{r.constituency}|{r.financial_year}|{r.title}".encode()).hexdigest()[:12]
        return f"{scheme}:h{h}"

    df = pd.DataFrame({
        "id": raw.apply(wid, axis=1),
        "scheme": scheme,
        "constituency_id": ids,
        "representative": raw.representative,
        "financial_year": raw.financial_year.astype("string"),
        "title": raw.title.astype("string"),
        "sector": raw.sector,
        "district": raw.district,
        "implementing_agency": raw.implementing_agency,
        "estimated_cost": to_rupees(raw.estimated_cost, amount_unit),
        "sanctioned_amount": to_rupees(raw.sanctioned_amount, amount_unit),
        "spent_amount": to_rupees(raw.spent_amount, amount_unit),
        "status": raw.status.astype("string").str.strip().str.lower(),
        "recommended_on": to_date(raw.recommended_on),
        "sanctioned_on": to_date(raw.sanctioned_on),
        "completed_on": to_date(raw.completed_on),
        "lat": pd.to_numeric(raw.lat, errors="coerce"),
        "lon": pd.to_numeric(raw.lon, errors="coerce"),
        "source_url": raw.source_url.fillna(source_url) if source_url else raw.source_url,
    })
    df = df[df.title.notna()].drop_duplicates("id", keep="last")
    return upsert(con, "work", df, ["id"]), sorted(unmatched)


def fetch_live(*_, **__):
    raise NotImplementedError(
        "Live fetch from mplads.mospi.gov.in is pending: the host must be reachable and the "
        "dashboard's data requests inspected first. Use import_works with an export meanwhile.")
