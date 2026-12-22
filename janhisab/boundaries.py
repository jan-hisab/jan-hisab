"""Load Madhya Pradesh constituency boundaries (DataMeet) into the database.

Sources (see data/boundaries/README.md for licences):
  * Assembly constituencies: datameet/maps India_AC.shp (CC BY 2.5 IN)
  * Parliamentary constituencies: datameet/maps india_pc_2019_simplified (CC0)
"""
import json

from .db import ROOT

BOUNDARY_DIR = ROOT / "data" / "boundaries"


def load(con, state: str = "Madhya Pradesh") -> tuple[int, int]:
    pcs = json.loads((BOUNDARY_DIR / "mp_parliamentary.geojson").read_text(encoding="utf-8"))["features"]
    acs = json.loads((BOUNDARY_DIR / "mp_assembly.geojson").read_text(encoding="utf-8"))["features"]
    con.execute("DELETE FROM constituency WHERE state = ?", [state])
    for f in pcs:
        p = f["properties"]
        con.execute(
            "INSERT INTO constituency VALUES (?, 'PC', ?, ?, ?, ?, ?, NULL, NULL)",
            [p["id"], state, p["number"], p["name"], p["name_hi"], p["reserved"]],
        )
    for f in acs:
        p = f["properties"]
        con.execute(
            "INSERT INTO constituency VALUES (?, 'AC', ?, ?, ?, NULL, ?, ?, ?)",
            [p["id"], state, p["number"], p["name"], p["reserved"], p["district"], p["pc_id"]],
        )
    return len(pcs), len(acs)


def resolve(con, name: str, kind: str) -> str | None:
    """Match a constituency name as written in a government dataset to our id.

    Official portals spell names inconsistently (case, '(SC)', spaces, Hindi
    transliteration), so compare on a normalised key.
    """
    key = _norm(name)
    key = ALIASES.get(key, key)
    rows = con.execute("SELECT id, name FROM constituency WHERE kind = ?", [kind]).fetchall()
    for cid, cname in rows:
        if _norm(cname) == key:
            return cid
    return None


# Spellings used by official portals that differ from the boundary data.
ALIASES = {"mandsour": "mandsaur", "narmadapuram": "hoshangabad"}


def _norm(s: str) -> str:
    import re

    s = re.sub(r"\((sc|st)\)", "", (s or "").lower())
    return re.sub(r"[^a-z0-9]", "", s)
