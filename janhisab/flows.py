"""Data behind the money-flow and network views.

Every payment is described by five things: the seat, the type of work, who carried it out, who was
paid, and where the work stands today. Payees and agencies are sorted into broad kinds from the
words in their names (config/payee_kinds.json)."""
import json
import re
from functools import lru_cache

import pandas as pd

from .anomalies import DONE
from .db import ROOT

CONFIG = ROOT / "config" / "payee_kinds.json"
FULL = 0.95                 # same "paid in full" line as the paid_not_completed rule
NETWORK_MIN = 1_000_000     # payees below this stay out of the state network; it also keeps small
                            # individual payees (daily wages and the like) out of it


@lru_cache(maxsize=1)
def _rules():
    c = json.loads(CONFIG.read_text(encoding="utf-8"))
    comp = lambda xs: [(x["id"], re.compile(x["pattern"])) for x in xs]  # noqa: E731
    return comp(c["corporations"]), comp(c["kinds"])


def corporations() -> dict:
    return {c["id"]: {"name": c["name"], "name_hi": c["name_hi"]}
            for c in json.loads(CONFIG.read_text(encoding="utf-8"))["corporations"]}


@lru_cache(maxsize=None)
def classify(name) -> tuple[str, str | None]:
    """(kind, corporation id): kind is 'corp', 'local', 'dept' or 'other'."""
    s = re.sub(r"\s+", " ", str(name or "").lower()).strip()
    corps, kinds = _rules()
    for cid, rx in corps:
        if rx.search(s):
            return "corp", cid
    for k, rx in kinds:
        if rx.search(s):
            return k, None
    return "other", None


def stage(status, sanctioned, spent) -> str:
    """Where a work stands: done | full (paid in full, not marked complete) | part | none | rec."""
    sanctioned = 0 if pd.isna(sanctioned) else sanctioned
    spent = 0 if pd.isna(spent) else spent
    if str(status or "").lower() in DONE:
        return "done"
    if spent > 0:
        return "full" if sanctioned > 0 and spent >= FULL * sanctioned else "part"
    return "none" if sanctioned > 0 else "rec"


def payments(w: pd.DataFrame, pay: pd.DataFrame) -> pd.DataFrame:
    """Payments joined to their work, with kinds and a stable payee key."""
    ws = w[["id", "sector", "tenure"]].copy()
    ws["stage"] = [stage(*r) for r in zip(w.status, w.sanctioned_amount, w.spent_amount)]
    d = pay.merge(ws, left_on="work_id", right_on="id", suffixes=("", "_w"))
    d = d[d.constituency_id.notna() & d.amount.notna()].copy()
    d["agency_kind"] = d.ia.map(lambda n: classify(n)[0])
    d["payee_kind"] = d.vendor_name.map(lambda n: classify(n)[0])
    d["corp"] = d.vendor_name.map(lambda n: classify(n)[1])
    d["payee"] = d.vendor_id.where(d.vendor_id.notna(), "n:" + d.vendor_name.fillna(""))
    return d


def state_flow(d: pd.DataFrame) -> dict:
    """Payment totals by seat x type x term x agency kind x payee kind x stage, as compact rows."""
    g = (d.fillna({"sector": "Other", "tenure": ""})
          .groupby(["constituency_id", "sector", "tenure", "agency_kind", "payee_kind", "stage"])
          .amount.agg(["sum", "size"]).reset_index())
    sectors = sorted(g.sector.unique())
    ix = {s: i for i, s in enumerate(sectors)}
    return {"sectors": sectors,
            "cols": ["seat", "sector", "tenure", "agency_kind", "payee_kind", "stage", "amount", "payments"],
            "rows": [[r.constituency_id, ix[r.sector], r.tenure, r.agency_kind, r.payee_kind, r.stage,
                      round(r.sum_), int(r.size_)]
                     for r in g.rename(columns={"sum": "sum_", "size": "size_"}).itertuples()]}


def network(d: pd.DataFrame, minimum: float = NETWORK_MIN) -> dict:
    """Seats and the payees paid from them. Payees are told apart by eSAKSHI's vendor id, not by
    name, because many vendors share a name. State corporations always stay in: they appear under
    many ids, which the site can show together."""
    total = d.groupby("payee").amount.transform("sum")
    k = d[(total >= minimum) | d.corp.notna()]
    links = k.groupby(["payee", "constituency_id"]).agg(
        amount=("amount", "sum"), works=("work_id", "nunique")).reset_index()
    info = k.groupby("payee").agg(name=("vendor_name", "first"), kind=("payee_kind", "first"), corp=("corp", "first"))
    return {"minimum": minimum, "total": float(d.amount.sum()), "corporations": corporations(),
            "payees": {i: {"name": r["name"], "kind": r["kind"], **({"corp": r["corp"]} if isinstance(r["corp"], str) else {})}
                       for i, r in info.iterrows()},
            "links": [[r.payee, r.constituency_id, round(r.amount), int(r.works)] for r in links.itertuples()]}
