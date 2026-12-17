"""Importers. Each source gets a column map so that CSV/Excel exports from
official portals (or RTI replies typed into a spreadsheet) can be loaded
without code changes. Live scrapers are added per source once the portal's
structure has been checked by hand."""
import re

import pandas as pd


def _key(s: str) -> str:
    return re.sub(r"[^a-z0-9]", "", str(s).lower())


def read_table(path: str) -> pd.DataFrame:
    if str(path).lower().endswith((".xls", ".xlsx")):
        return pd.read_excel(path)
    return pd.read_csv(path)


def map_columns(df: pd.DataFrame, aliases: dict[str, list[str]]) -> pd.DataFrame:
    """Rename source columns to our schema names using a list of aliases."""
    lookup = {_key(c): c for c in df.columns}
    out = pd.DataFrame(index=df.index)
    for target, names in aliases.items():
        for n in [target, *names]:
            if _key(n) in lookup:
                out[target] = df[lookup[_key(n)]]
                break
        else:
            out[target] = None
    return out


def to_rupees(series: pd.Series, unit: str = "rupees") -> pd.Series:
    """Parse '1,23,456.00' style amounts. MPLADS reports often use lakhs."""
    s = pd.to_numeric(series.astype(str).str.replace(r"[₹,\s]", "", regex=True), errors="coerce")
    return s * {"rupees": 1, "lakhs": 1e5, "crores": 1e7}[unit]


def to_date(series: pd.Series) -> pd.Series:
    return pd.to_datetime(series, errors="coerce", dayfirst=True).dt.date


def upsert(con, table: str, df: pd.DataFrame, key: list[str]) -> int:
    if df.empty:
        return 0
    con.register("incoming", df)
    cond = " AND ".join(f"{table}.{k} = incoming.{k}" for k in key)
    con.execute(f"DELETE FROM {table} WHERE EXISTS (SELECT 1 FROM incoming WHERE {cond})")
    cols = ", ".join(df.columns)
    con.execute(f"INSERT INTO {table} ({cols}) SELECT {cols} FROM incoming")
    con.unregister("incoming")
    return len(df)
