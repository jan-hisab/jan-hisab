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
    if not isinstance(text, str):
        return None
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


def _tenure_from(path) -> str | None:
    m = re.search(r"_(\d+)ls_", str(path))
    return f"{m.group(1)}th Lok Sabha" if m else None


def import_works_exports(con, paths, tenure: str | None = None, state: str = "Madhya Pradesh") -> dict:
    """Load any mix of eSAKSHI 'Works Recommended / Sanctioned / Completed' and 'Expenditure'
    CSV exports downloaded from the dashboard."""
    from .. import redact
    frames = []
    for p in paths:
        df = _clean(pd.read_csv(p, dtype=str))
        for c in df.columns:
            if c in redact.TEXT_FIELDS:
                df[c] = df[c].map(redact.text)
        frames.append((detect(p), df, _tenure_from(p) or tenure))
    return load_frames(con, frames, state)


def _norm(df: pd.DataFrame, tenure_hint: str | None) -> pd.DataFrame:
    """Map either CSV-export or API column names onto one standard set."""
    n = pd.DataFrame(index=df.index)
    spec = {
        "work_text": ("Work", "WORK", "ACTIVITY_NAME"),
        "work_id_col": ("Work ID", "WORK_ID"),
        "dtl": ("WORK_RECOMMENDATION_DTL_ID",),
        "state": ("State", "STATE_NAME"),
        "agency": ("IDA", "IDA_NAME"),
        "ia": ("IA_NAME",),
        "rep": ("Hon'ble Members of Parliament", "Hon'ble Members of Parliaments", "MP_NAME"),
        "cons": ("Constituency", "CONSTITUENCY"),
        "tenure": ("TENURE",),
        "desc": ("Work description", "WORK_DESCRIPTION"),
        "rec_date": ("Recommended date", "RECOMMENDATION_DATE"),
        "rec_amt": ("RECOMMENDED AMOUNT ( ₹ )", "RECOMMENDED_AMOUNT"),
        "sanc_date": ("Sanction Date", "SANCTION_DATE"),
        "sanc_amt": ("Sanction Amount ( ₹ )", "SANCTION_AMOUNT"),
        "status": ("Work Status", "WORK_STAGE"),
        "done_date": ("Completion Date", "ACTUAL_END_DATE"),
        "done_amt": ("Amount Disbursed ( ₹ )", "ACTUAL_AMOUNT"),
        "paid_date": ("Expenditure Date", "EXPENDITURE_DATE"),
        "vendor": ("Vendor Name", "VENDOR_NAME"),
        "vendor_id": ("VENDOR_ID",),
        "pay_status": ("Payment Status", "WORK_STATUS"),
        "pay_amt": ("Fund Disbursed Amount ( ₹ )", "FUND_DISBURSED_AMT"),
    }
    for k, names in spec.items():
        n[k] = _col(df, *names).values
    for k in ("rec_amt", "sanc_amt", "done_amt", "pay_amt"):
        n[k] = to_rupees(n[k])
    for k in ("rec_date", "sanc_date", "done_date", "paid_date"):
        n[k] = _date(n[k])
    reps = n.rep.astype(str).map(_rep)
    n["rep"] = reps.str[0]
    n["tenure"] = n.tenure.where(n.tenure.notna(), reps.str[1]).fillna(tenure_hint)
    n["wid"] = n.work_text.map(_work_id)
    n["wid"] = n.wid.where(n.wid.notna(), n.work_id_col.map(lambda v: _work_id(v) if isinstance(v, str) else None))
    n["sector"] = n.work_text.map(_sector)
    for k in ("agency", "ia", "desc", "vendor", "status", "pay_status", "cons", "state"):
        n[k] = n[k].map(lambda v: v.strip() if isinstance(v, str) and v.strip() else None)
    return n


def load_frames(con, frames, state: str = "Madhya Pradesh") -> dict:
    """frames: list of (kind, DataFrame, tenure_hint) where kind is recommended / sanctioned /
    completed / payments. Later kinds fill in what earlier ones lack."""
    import hashlib

    from . import upsert
    works: dict[str, dict] = {}
    by_dtl: dict[str, str] = {}
    payments: list[dict] = []
    unmatched: set[str] = set()
    counts: dict = {}
    cid_cache: dict = {}

    def cid_of(name):
        if name not in cid_cache:
            cid_cache[name] = resolve(con, name, "PC") if name else None
            if cid_cache[name] is None:
                unmatched.add(name)
        return cid_cache[name]

    order = {"recommended": 0, "sanctioned": 1, "completed": 2, "payments": 3}
    for kind, df, hint in sorted(frames, key=lambda x: order[x[0]]):
        n = _norm(df, hint)
        n = n[n.cons.notna() & (n.state.fillna(state).str.lower() == state.lower())]
        counts[kind] = counts.get(kind, 0) + len(n)
        for k in ("agency", "ia", "desc", "vendor", "status", "pay_status", "cons", "rep", "tenure", "sector"):
            n[k] = n[k].astype(object).where(n[k].map(lambda v: isinstance(v, str)), None)
        for k in ("rec_amt", "sanc_amt", "done_amt", "pay_amt"):
            n[k] = n[k].astype(object).where(n[k].notna(), None)
        for r in n.itertuples(index=False):
            dtl = None if pd.isna(r.dtl) else str(int(float(r.dtl)))
            wid = r.wid if isinstance(r.wid, str) else (by_dtl.get(dtl) if dtl else None)
            if wid is None and kind == "recommended":
                key = dtl or hashlib.sha1("|".join(map(str, (r.cons, r.agency, r.desc, r.rec_date, r.rec_amt,
                                                              r.work_text))).encode()).hexdigest()[:12]
                wid = f"MPLADS:REC-{key}"
            if wid is None:
                continue
            if dtl:
                by_dtl.setdefault(dtl, wid)
            w = works.get(wid)
            if w is None:
                w = works[wid] = {
                    "id": wid, "scheme": "MPLADS", "constituency_id": cid_of(r.cons), "representative": r.rep,
                    "tenure": r.tenure, "financial_year": _fy(wid), "title": None, "sector": None,
                    "district": None, "implementing_agency": None, "estimated_cost": None,
                    "sanctioned_amount": None, "spent_amount": None, "status": None, "recommended_on": None,
                    "sanctioned_on": None, "completed_on": None, "lat": None, "lon": None, "source_url": SOURCE}
            w["tenure"] = w["tenure"] or r.tenure
            if r.agency and not w["implementing_agency"]:
                w["implementing_agency"] = r.agency
                w["district"] = r.agency.split("(")[0].strip().title()
            w["sector"] = w["sector"] or r.sector
            if r.desc:
                w["title"] = r.desc
            if kind == "recommended":
                w["estimated_cost"] = r.rec_amt
                w["recommended_on"] = r.rec_date
                w["sanctioned_on"] = w["sanctioned_on"] or r.sanc_date
                w["status"] = w["status"] or (r.status.lower() if r.status and r.status != "NA" else "recommended")
            elif kind == "sanctioned":
                w["sanctioned_amount"] = r.sanc_amt
                w["recommended_on"] = w["recommended_on"] or r.rec_date
                w["sanctioned_on"] = r.sanc_date
                w["status"] = (r.status or "").lower() or w["status"]
            elif kind == "completed":
                w["completed_on"] = r.done_date
                w["status"] = "work completed"
                if r.done_amt is not None:
                    w["spent_amount"] = r.done_amt
            else:
                payments.append({
                    "scheme": "MPLADS", "work_id": wid, "constituency_id": w["constituency_id"],
                    "agency": r.agency, "paid_on": r.paid_date,
                    "vendor_name": r.vendor, "vendor_id": None if pd.isna(r.vendor_id) else str(int(float(r.vendor_id))),
                    "ia": r.ia if isinstance(r.ia, str) else None, "amount": r.pay_amt, "status": r.pay_status, "source_url": SOURCE})

    for w in works.values():
        w["title"] = w["title"] or w["sector"] or w["id"]
        if w["id"].startswith("MPLADS:REC-"):
            w["status"] = "recommended, not yet sanctioned"
    seen: dict[str, int] = {}
    paid: dict[str, float] = {}
    for p in payments:
        k = f"{p['work_id']}|{p['paid_on']}|{(p['amount'] or 0):.0f}"
        seen[k] = seen.get(k, 0) + 1
        p["id"] = f"{k}|{seen[k]}"
        paid[p["work_id"]] = paid.get(p["work_id"], 0) + (p["amount"] or 0)
    for wid, total in paid.items():
        works[wid]["spent_amount"] = total   # itemised payments win over summary columns

    if works:
        upsert(con, "work", pd.DataFrame(works.values()), ["id"])
    if payments:
        pdf = pd.DataFrame(payments)[["id", "scheme", "work_id", "constituency_id", "agency", "paid_on",
                                      "vendor_name", "amount", "status", "source_url", "vendor_id", "ia"]]
        upsert(con, "payment", pdf, ["id"])
    counts.update(works=len(works), payments_loaded=len(payments), unmatched=sorted(u for u in unmatched if u))
    return counts
