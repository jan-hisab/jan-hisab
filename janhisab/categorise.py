"""Put free-text purchase descriptions into comparable item categories.

Price comparison only works between like and like, so this step matters more
than the statistics. Rules are plain keyword lists (English + Hindi) kept in
config/categories.json so non-programmers can review and extend them.
Anything not matched stays uncategorised and is never price-flagged.
"""
import json
import re

from .db import ROOT

CONFIG = ROOT / "config" / "categories.json"


def load_rules() -> list[dict]:
    return json.loads(CONFIG.read_text(encoding="utf-8"))["categories"]


def categorise(description: str, rules: list[dict] | None = None) -> str | None:
    text = (description or "").lower()
    for rule in rules or load_rules():
        if any(re.search(x, text) for x in rule.get("exclude", [])):
            continue
        if any(re.search(k, text) for k in rule["keywords"]):
            return rule["category"]
    return None


def run(con) -> int:
    rules = load_rules()
    rows = con.execute("SELECT id, item_description FROM purchase").fetchall()
    for pid, desc in rows:
        con.execute("UPDATE purchase SET category = ? WHERE id = ?", [categorise(desc, rules), pid])
    return len(rows)
