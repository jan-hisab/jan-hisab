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


# ------------------------------------------------------------ works & payments
import re  # noqa: E402

_ID = re.compile(r"(WS/[^/]+/\d{4}-\d{4}/\d+)")


def _work_id(text) -> str | None:
    m = _ID.search(re.sub(r"\s+", "", str(text)))
    return f"MPLADS:{m.group(1)}" if m else None


def _sector(text) -> str | None:
    """'WS/MP644/2023-2024/20478-1.1 Construction of ...' -> '1.1 Construction of ...'"""
    m = re.search(r"/\d+-(\d+\.\d+ .*)$", str(text)) or re.match(r"^(\d+\.\d+ .*)$", str(text).strip())
    return m.group(1).strip() if m else None


def _fy(wid: str | None) -> str | None:
    m = re.search(r"/(\d{4})-\d{2}(\d{2})/", wid or "")
    return f"{m.group(1)}-{m.group(2)}" if m else None


def _rep(text) -> tuple[str, str | None]:
    m = re.match(r"^(.*?)\s*\((\d+\w* Lok Sabha)\)\s*$", str(text))
    return (m.group(1).strip(), m.group(2)) if m else (str(text).strip(), None)


def _clean(df: pd.DataFrame) -> pd.DataFrame:
    df = df[df.iloc[:, 0].astype(str).str.strip().str.lower() != "grand total"].copy()
    df.columns = [str(c).strip() for c in df.columns]
    return df


def _col(df, *names):
    keys = {_key(c): c for c in df.columns}
    for n in names:
        if _key(n) in keys:
            return df[keys[_key(n)]]
    return pd.Series([None] * len(df), index=df.index)


def _date(s):
    return pd.to_datetime(s, format="%d-%b-%Y", errors="coerce").dt.date


def detect(path) -> str:
    cols = {_key(c) for c in pd.read_csv(path, nrows=0).columns}
    if "vendorname" in cols:
        return "payments"
    if "workstatus" in cols:
        return "sanctioned"
    if "completiondate" in cols:
        return "completed"
    if any(c.startswith("recommendedamount") for c in cols):
        return "recommended"
    raise ValueError(f"not a recognised eSAKSHI works export: {path}")


def import_works_exports(con, paths, tenure: str | None = None, state: str = "Madhya Pradesh") -> dict:
    """Load any mix of eSAKSHI 'Works Recommended / Sanctioned / Completed' and
    'Expenditure' CSV exports. Later files fill in fields the earlier ones lack."""
    works: dict[str, dict] = {}
    payments: list[dict] = []
    unmatched: set[str] = set()
    counts = {}

    def base(wid, row, path):
        fm = re.search(r"_(\d+)ls_", str(path))
        ten_file = f"{fm.group(1)}th Lok Sabha" if fm else None
        rep, ten = _rep(_col(row, "Hon'ble Members of Parliament", "Hon'ble Members of Parliaments").iloc[0])
        cons = str(_col(row, "Constituency").iloc[0]).strip()
        cid = resolve(con, cons, "PC")
        if cid is None:
            unmatched.add(cons)
        return works.setdefault(wid, {
            "id": wid, "scheme": "MPLADS", "constituency_id": cid, "representative": rep,
            "tenure": ten or ten_file or tenure, "financial_year": _fy(wid), "title": None, "sector": None,
            "district": None, "implementing_agency": None, "estimated_cost": None, "sanctioned_amount": None,
            "spent_amount": None, "status": None, "recommended_on": None, "sanctioned_on": None,
            "completed_on": None, "lat": None, "lon": None, "source_url": SOURCE})

    order = {"recommended": 0, "sanctioned": 1, "completed": 2, "payments": 3}
    typed = sorted(((detect(p), p) for p in paths), key=lambda x: order[x[0]])
    for kind, path in typed:
        df = _clean(pd.read_csv(path, dtype=str))
        df = df[_col(df, "State").astype(str).str.strip().str.lower() == state.lower()]
        counts[kind] = counts.get(kind, 0) + len(df)
        for i in df.index:
            row = df.loc[[i]]
            work_text = _col(row, "Work", "WORK").iloc[0]
            wid = _work_id(work_text) or _work_id(_col(row, "Work ID").iloc[0])
            if wid is None and kind == "recommended":
                import hashlib
                bits = "|".join(str(_col(row, c).iloc[0]) for c in
                                ("Constituency", "IDA", "Work description", "Recommended date",
                                 "RECOMMENDED AMOUNT ( ₹ )", "WORK"))
                wid = "MPLADS:REC-" + hashlib.sha1(bits.encode()).hexdigest()[:12]
            if wid is None:
                continue
            w = base(wid, row, path)
            agency = _col(row, "IDA").iloc[0]
            w["implementing_agency"] = w["implementing_agency"] or agency
            w["district"] = w["district"] or (str(agency).split("(")[0].title() if agency else None)
            w["sector"] = w["sector"] or _sector(work_text)
            desc = _col(row, "Work description", "Work Description").iloc[0]
            if isinstance(desc, str) and desc.strip():
                w["title"] = desc.strip()
            if kind == "recommended":
                w["estimated_cost"] = float(to_rupees(_col(row, "RECOMMENDED AMOUNT ( ₹ )")).iloc[0])
                w["recommended_on"] = _date(_col(row, "Recommended date")).iloc[0]
                w["sanctioned_on"] = w["sanctioned_on"] or _date(_col(row, "Sanction Date")).iloc[0]
                w["status"] = w["status"] or "recommended"
            elif kind == "sanctioned":
                w["sanctioned_amount"] = float(to_rupees(_col(row, "Sanction Amount ( ₹ )")).iloc[0])
                w["recommended_on"] = w["recommended_on"] or _date(_col(row, "Recommended date")).iloc[0]
                w["sanctioned_on"] = _date(_col(row, "Sanction Date")).iloc[0]
                w["status"] = str(_col(row, "Work Status").iloc[0]).strip().lower()
            elif kind == "completed":
                w["completed_on"] = _date(_col(row, "Completion Date")).iloc[0]
                done_amt = to_rupees(_col(row, "Amount Disbursed ( ₹ )")).iloc[0]
                w["spent_amount"] = float(done_amt) if pd.notna(done_amt) else w["spent_amount"]
                w["status"] = "work completed"
            else:
                amt = float(to_rupees(_col(row, "Fund Disbursed Amount ( ₹ )")).iloc[0])
                paid_on = _date(_col(row, "Expenditure Date")).iloc[0]
                payments.append({
                    "scheme": "MPLADS", "work_id": wid, "constituency_id": w["constituency_id"],
                    "agency": agency, "paid_on": paid_on,
                    "vendor_name": str(_col(row, "Vendor Name").iloc[0]).strip(), "amount": amt,
                    "status": _col(row, "Payment Status").iloc[0], "source_url": SOURCE})

    for w in works.values():
        w["title"] = w["title"] or w["sector"] or w["id"]
        if w["id"].startswith("MPLADS:REC-"):
            w["status"] = "recommended, not yet sanctioned"
    seen: dict[str, int] = {}
    for p in payments:
        k = f"{p['work_id']}|{p['paid_on']}|{p['amount']:.0f}"
        seen[k] = seen.get(k, 0) + 1
        p["id"] = f"{k}|{seen[k]}"
    paid = {}
    for p in payments:
        paid[p["work_id"]] = paid.get(p["work_id"], 0) + (p["amount"] or 0)
    for wid, total in paid.items():
        works[wid]["spent_amount"] = total   # itemised payments win over summary columns

    from . import upsert
    wdf = pd.DataFrame(works.values())
    upsert(con, "work", wdf, ["id"])
    if payments:
        pdf = pd.DataFrame(payments)[["id", "scheme", "work_id", "constituency_id", "agency", "paid_on",
                                      "vendor_name", "amount", "status", "source_url"]]
        upsert(con, "payment", pdf, ["id"])
    counts.update(works=len(works), payments_loaded=len(payments), unmatched=sorted(unmatched))
    return counts
