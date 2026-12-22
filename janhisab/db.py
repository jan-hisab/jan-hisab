from pathlib import Path

import duckdb

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_DB = ROOT / "data" / "janhisab.duckdb"


def connect(path: str | Path = DEFAULT_DB) -> duckdb.DuckDBPyConnection:
    con = duckdb.connect(str(path))
    con.execute((Path(__file__).parent / "schema.sql").read_text(encoding="utf-8"))
    return con
