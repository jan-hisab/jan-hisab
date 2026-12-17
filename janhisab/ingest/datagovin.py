"""data.gov.in (Open Government Data platform) API client.

Set DATA_GOV_IN_API_KEY to your own key (free: register on data.gov.in, then
'My Account'). Without one, the public demo key shown on data.gov.in is used;
it returns at most 10 records per request, so we page through.

Data is reused under the Government Open Data License - India (GODL).
"""
import os
import re
import time

import requests

DEMO_KEY = "579b464db66ec23bdd000001cdd3946e44ce4aad7209ff7b23ac571b"
BASE = "https://api.data.gov.in/resource/"

# State/UT-wise Details of Total Funds Released/Authorized and Expenditure
# under MPLADS in the Country from 2021-22 to 2025-26 (amounts in Rs crore).
MPLADS_STATEWISE = "27089ac0-ecc6-4527-b58c-52900cd2041b"


def fetch(resource_id: str, page: int = 10) -> tuple[dict, list[dict]]:
    key = os.environ.get("DATA_GOV_IN_API_KEY", DEMO_KEY)
    records, offset, meta = [], 0, {}
    while True:
        meta = _get(BASE + resource_id, {"api-key": key, "format": "json", "limit": page, "offset": offset})
        batch = meta.get("records", [])
        records += batch
        offset += len(batch)
        if not batch or offset >= int(meta.get("total", 0)):
            return meta, records


def _get(url: str, params: dict, tries: int = 5) -> dict:
    """The OGD API is often slow; retry with backoff."""
    for attempt in range(tries):
        try:
            # The OGD API stalls requests that use the default python-requests User-Agent.
            r = requests.get(url, params=params, timeout=90, headers={"User-Agent": "jan-hisab/0.1 (open data client)"})
            r.raise_for_status()
            return r.json()
        except (requests.RequestException, ValueError):
            if attempt == tries - 1:
                raise
            time.sleep(2 ** attempt * 3)


def import_mplads_statewise(con, state: str = "Madhya Pradesh") -> int:
    meta, records = fetch(MPLADS_STATEWISE)
    row = next(r for r in records if r.get("state_ut", "").strip().lower() == state.lower())
    years: dict[str, dict] = {}
    for field, value in row.items():
        m = re.match(r"_(\d{4})_(\d{2})_+(?:as_on_(\d{2})_(\d{2})_(\d{4})_+)?(.+)", field)
        if not m:
            continue
        fy = f"{m.group(1)}-{m.group(2)}"
        as_of = f"{m.group(5)}-{m.group(4)}-{m.group(3)}" if m.group(3) else None
        measure = m.group(6).strip("_")
        y = years.setdefault(fy, {"as_of": as_of})
        rupees = float(value) * 1e7 if value not in (None, "", "NA") else None   # crore -> rupees
        if measure in ("fund_released", "authorization"):
            y["released"] = rupees
        elif measure == "recommendation":
            y["recommended"] = rupees
        elif measure.startswith("sanction"):
            y["sanctioned"] = rupees
        elif measure.startswith("expenditure"):
            y["spent"] = rupees
    url = f"https://www.data.gov.in/resource/{MPLADS_STATEWISE}"
    for fy, y in years.items():
        con.execute("DELETE FROM state_allocation WHERE scheme='MPLADS' AND state=? AND financial_year=?",
                    [state, fy])
        con.execute(
            "INSERT INTO state_allocation (scheme, state, financial_year, as_of, released, recommended, "
            "sanctioned, spent, source_title, source_url) VALUES ('MPLADS', ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            [state, fy, y.get("as_of"), y.get("released"), y.get("recommended"), y.get("sanctioned"),
             y.get("spent"), meta.get("title"), url])
    return len(years)
