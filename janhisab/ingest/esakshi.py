"""Exports downloaded by hand from the MPLADS eSAKSHI public dashboard
(mplads.mospi.gov.in). The dashboard's own data calls are obfuscated, so we
rely on its Excel download buttons rather than scraping.

Exports produced by the dashboard have a slightly malformed stylesheet that
openpyxl rejects, so they are read with the 'calamine' engine.
"""
import pandas as pd

from ..boundaries import resolve
from . import _key, to_rupees

SOURCE = "https://mplads.mospi.gov.in/"


def _read(path) -> pd.DataFrame:
    raw = pd.read_excel(path, header=None, engine="calamine")
    # The title sits above the header row; find the row that names the columns.
    for i, row in raw.iterrows():
        keys = {_key(v) for v in row if isinstance(v, str)}
        if "constituency" in keys:
            df = raw.iloc[i + 1:].copy()
            df.columns = [str(c).strip() for c in raw.iloc[i]]
            return df
    raise ValueError("could not find a header row with a 'Constituency' column")


def import_allocated_limit(con, path, as_of: str, state: str = "Madhya Pradesh") -> tuple[int, list[str]]:
    """'Allocated Limit for Hon'ble MPs' export: one row per MP, cumulative limit in rupees."""
    df = _read(path)
    col = {_key(c): c for c in df.columns}
    need = {"state", "constituency"}
    if not need <= set(col):
        raise ValueError(f"unexpected columns: {list(df.columns)}")
    amount_col = next(c for k, c in col.items() if k.startswith("allocatedamount"))
    mp_col = next((c for k, c in col.items() if "member" in k), None)
    df = df[df[col["state"]].astype(str).str.strip().str.lower() == state.lower()]

    n, unmatched = 0, []
    for _, r in df.iterrows():
        cid = resolve(con, str(r[col["constituency"]]), "PC")
        if cid is None:
            unmatched.append(str(r[col["constituency"]]))
            continue
        amount = float(to_rupees(pd.Series([r[amount_col]])).iloc[0])
        con.execute("DELETE FROM allocation WHERE scheme='MPLADS' AND constituency_id=? AND financial_year='cumulative'",
                    [cid])
        con.execute(
            "INSERT INTO allocation (scheme, constituency_id, representative, financial_year, entitled, as_of, source_url) "
            "VALUES ('MPLADS', ?, ?, 'cumulative', ?, ?, ?)",
            [cid, None if mp_col is None else str(r[mp_col]).strip(), amount, as_of, SOURCE])
        n += 1
    return n, unmatched
