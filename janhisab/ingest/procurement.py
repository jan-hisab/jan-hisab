"""Government purchases and contract awards.

Sources for Madhya Pradesh:
  * mptenders.gov.in  - MP state e-procurement (GePNIC); tender + result pages
  * eprocure.gov.in   - Central Public Procurement Portal (central bodies in MP,
                        plus 'Results of Tenders' / award-of-contract data)
  * gem.gov.in        - Government e-Marketplace orders (where furniture,
                        IT and electricals are usually bought)
  * RTI replies       - purchase registers typed into a spreadsheet

`import_purchases` loads any export or spreadsheet using the alias map.
Live scrapers per portal follow once the hosts are reachable.
"""
import hashlib

import pandas as pd

from ..categorise import categorise, load_rules
from . import map_columns, read_table, to_date, to_rupees, upsert

ALIASES = {
    "official_id": ["order id", "order no", "contract no", "tender id", "aoc id", "line id"],
    "buyer_org": ["buyer", "buyer organisation", "organisation", "organization", "office", "department office"],
    "department": ["department", "ministry/department", "ministry"],
    "district": ["district", "location"],
    "item_description": ["item", "item description", "product", "product name", "description", "work/item", "title"],
    "quantity": ["quantity", "qty"],
    "unit": ["unit", "uom", "unit of measure"],
    "unit_price": ["unit price", "rate", "price per unit", "unit rate"],
    "total_value": ["total value", "order value", "contract value", "amount", "awarded value"],
    "vendor_name": ["vendor", "seller", "supplier", "contractor", "bidder", "firm name", "l1 bidder"],
    "vendor_id": ["vendor id", "seller id", "gstin", "pan"],
    "tender_id": ["tender id", "tender reference", "tender ref no", "bid number"],
    "bid_count": ["bid count", "number of bids", "no of bids", "bids received"],
    "method": ["method", "procurement method", "mode of purchase", "tender type"],
    "published_on": ["published on", "published date", "e-published date", "bid start date"],
    "closing_on": ["closing on", "closing date", "bid submission end date", "bid end date"],
    "awarded_on": ["awarded on", "award date", "order date", "contract date", "aoc date"],
    "source_url": ["source url", "url", "link"],
}


def import_purchases(con, path: str, source: str, amount_unit: str = "rupees",
                     source_url: str | None = None) -> int:
    raw = map_columns(read_table(path), ALIASES)
    rules = load_rules()
    qty = pd.to_numeric(raw.quantity, errors="coerce")
    unit_price = to_rupees(raw.unit_price, amount_unit)
    total = to_rupees(raw.total_value, amount_unit)
    # Fill whichever of unit price / total is missing from the other.
    unit_price = unit_price.fillna(total / qty)
    total = total.fillna(unit_price * qty)

    def pid(i, r):
        base = r.official_id if pd.notna(r.official_id) else hashlib.sha1(
            f"{r.buyer_org}|{r.item_description}|{r.awarded_on}|{r.total_value}".encode()).hexdigest()[:12]
        return f"{source}:{base}:{i}"

    df = pd.DataFrame({
        "id": [pid(i, r) for i, r in zip(range(len(raw)), raw.itertuples())],
        "source": source,
        "buyer_org": raw.buyer_org,
        "department": raw.department,
        "district": raw.district,
        "constituency_id": None,
        "item_description": raw.item_description.astype("string"),
        "category": [categorise(str(d), rules) for d in raw.item_description],
        "quantity": qty,
        "unit": raw.unit.astype("string").str.lower().fillna("unit"),
        "unit_price": unit_price,
        "total_value": total,
        "vendor_name": raw.vendor_name,
        "vendor_id": raw.vendor_id,
        "tender_id": raw.tender_id,
        "bid_count": pd.to_numeric(raw.bid_count, errors="coerce").astype("Int64"),
        "method": raw.method,
        "published_on": to_date(raw.published_on),
        "closing_on": to_date(raw.closing_on),
        "awarded_on": to_date(raw.awarded_on),
        "source_url": raw.source_url.fillna(source_url) if source_url else raw.source_url,
    })
    df = df[df.item_description.notna()]
    return upsert(con, "purchase", df, ["id"])


def import_benchmarks(con, path: str) -> int:
    df = pd.read_csv(path)
    missing = {"category", "unit", "price", "source"} - set(df.columns)
    if missing:
        raise ValueError(f"benchmark file missing columns: {missing}")
    if df.source.isna().any():
        raise ValueError("every benchmark price must name its source")
    for c in ["as_of", "source_url"]:
        if c not in df:
            df[c] = None
    df = df[["category", "unit", "price", "as_of", "source", "source_url"]]
    con.register("b", df)
    con.execute("INSERT INTO price_benchmark SELECT * FROM b")
    con.unregister("b")
    return len(df)
