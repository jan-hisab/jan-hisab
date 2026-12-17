"""Anomaly rules.

Every rule is deliberately simple so that a journalist, an official or a
judge can follow exactly why something was flagged. A flag means
"this needs an explanation", never "this is corruption".
"""
import json
from datetime import date

import pandas as pd

from .db import ROOT

CONFIG = ROOT / "config" / "rules.json"


def inr(x: float) -> str:
    """Format a rupee amount with Indian digit grouping: 1234567 -> ₹12,34,567."""
    neg, x = x < 0, abs(round(x))
    s = str(int(x))
    if len(s) > 3:
        head, tail = s[:-3], s[-3:]
        parts = []
        while len(head) > 2:
            parts.insert(0, head[-2:])
            head = head[:-2]
        if head:
            parts.insert(0, head)
        s = ",".join(parts) + "," + tail
    return ("-₹" if neg else "₹") + s


def _flag(entity_type, entity_id, rule, severity, score, explanation, **evidence):
    return dict(entity_type=entity_type, entity_id=entity_id, rule=rule, severity=severity,
                score=None if score is None else round(float(score), 2),
                explanation=explanation, evidence=json.dumps(evidence, default=str))


# ---------------------------------------------------------------- purchases

def price_outliers(p: pd.DataFrame, bench: pd.DataFrame, cfg: dict) -> list[dict]:
    out = []
    p = p[p.category.notna() & (p.unit_price > 0)]
    for (cat, unit), g in p.groupby(["category", p.unit.fillna("unit").str.lower()]):
        b = bench[(bench.category == cat) & (bench.unit.str.lower() == unit)]
        for idx, row in g.iterrows():
            peers = g.drop(idx).unit_price
            if len(peers) >= cfg["min_peers"]:
                ref, basis = peers.median(), f"the median paid in {len(peers)} other '{cat}' purchases"
                mad = (peers - ref).abs().median()
                z = 0.6745 * (row.unit_price - ref) / mad if mad > 0 else float("inf")
            elif len(b):
                ref, basis, z = b.price.median(), f"the reference price ({b.iloc[0].source})", float("inf")
            else:
                continue
            ratio = row.unit_price / ref
            if ratio < cfg["medium_ratio"] or z < cfg["robust_z"]:
                continue
            sev = "high" if ratio >= cfg["high_ratio"] else "medium"
            out.append(_flag(
                "purchase", row.id, "price_outlier", sev, ratio,
                f"Paid {inr(row.unit_price)} per {unit} for “{row.item_description}”, "
                f"{ratio:.1f}× {basis} ({inr(ref)}).",
                unit_price=row.unit_price, reference_price=ref, peers=int(len(peers)),
                benchmark_sources=b.source.tolist(), source_url=row.source_url))
    return out


def single_bid(p, cfg):
    hit = p[(p.bid_count == 1) & (p.total_value >= cfg["min_value"])]
    return [_flag("purchase", r.id, "single_bid", "medium", None,
                  f"Contract worth {inr(r.total_value)} was awarded with only one bid received.",
                  tender_id=r.tender_id, source_url=r.source_url) for r in hit.itertuples()]


def short_bid_window(p, cfg):
    d = p.dropna(subset=["published_on", "closing_on"])
    days = (pd.to_datetime(d.closing_on) - pd.to_datetime(d.published_on)).dt.days
    hit = d[(days < cfg["min_days"]) & (d.total_value >= cfg["min_value"])]
    return [_flag("purchase", r.id, "short_bid_window", "medium", days[i],
                  f"Tender worth {inr(r.total_value)} was open for bids for only {days[i]} days.",
                  published_on=r.published_on, closing_on=r.closing_on, source_url=r.source_url)
            for i, r in zip(hit.index, hit.itertuples())]


def split_purchases(p, cfg):
    """Several orders just under a limit, same buyer + vendor, close together."""
    out, t = [], cfg["threshold"]
    lo = t * cfg.get("min_fraction_of_threshold", 0.8)
    d = p[(p.total_value < t) & (p.total_value >= lo) & p.awarded_on.notna() & p.vendor_name.notna()].copy()
    d["awarded_on"] = pd.to_datetime(d.awarded_on)
    d["category"] = d.category.fillna("uncategorised")
    for (buyer, vendor, _cat), g in d.groupby(["buyer_org", "vendor_name", "category"]):
        g = g.sort_values("awarded_on")
        flagged = set()
        for i in range(len(g)):
            start = g.iloc[i].awarded_on
            win = g[(g.awarded_on >= start) & (g.awarded_on <= start + pd.Timedelta(days=cfg["window_days"]))]
            if len(win) >= cfg["min_orders"] and win.total_value.sum() > t:
                for r in win.itertuples():
                    if r.id in flagged:
                        continue
                    flagged.add(r.id)
                    out.append(_flag(
                        "purchase", r.id, "split_purchase", "medium", win.total_value.sum() / t,
                        f"{buyer} placed {len(win)} orders with {vendor} within "
                        f"{cfg['window_days']} days, each just below {inr(t)} but {inr(win.total_value.sum())} in total. "
                        "Splitting orders can avoid the scrutiny a single larger purchase would need.",
                        related=win.id.tolist(), source_url=r.source_url))
    return out


def march_rush(p, cfg):
    d = p.dropna(subset=["awarded_on"])
    hit = d[(pd.to_datetime(d.awarded_on).dt.month == 3) & (d.total_value >= cfg["min_value"])]
    return [_flag("purchase", r.id, "march_rush", "info", None,
                  f"Contract worth {inr(r.total_value)} awarded in March, the last month of the financial year, "
                  "when unspent budgets are often rushed out.", source_url=r.source_url)
            for r in hit.itertuples()]


def vendor_concentration(p, cfg):
    out = []
    for buyer, g in p.dropna(subset=["vendor_name"]).groupby("buyer_org"):
        if len(g) < cfg["min_contracts"] or g.total_value.sum() <= 0:
            continue
        share = g.groupby("vendor_name").total_value.sum() / g.total_value.sum()
        for vendor, s in share[share >= cfg["min_share"]].items():
            out.append(_flag("vendor", f"{buyer}|{vendor}", "vendor_concentration", "info", s,
                             f"{vendor} received {s:.0%} of the value of {buyer}'s {len(g)} recorded purchases.",
                             buyer=buyer, vendor=vendor))
    return out


# ---------------------------------------------------------------- funds & works

def unspent_funds(a, cfg):
    d = a[(a.released >= cfg["min_released"]) & a.spent.notna()]
    share = (d.released - d.spent) / d.released
    hit = d[share >= cfg["min_unspent_share"]]
    return [_flag("allocation", f"{r.scheme}:{r.constituency_id}:{r.financial_year}", "unspent_funds",
                  "medium", share[i],
                  f"{r.scheme} {r.financial_year}: {inr(r.released)} released but only {inr(r.spent)} spent "
                  f"({share[i]:.0%} unused).", source_url=r.source_url)
            for i, r in zip(hit.index, hit.itertuples())]


def stalled_works(w, cfg, today: date):
    d = w[w.sanctioned_on.notna() & ~w.status.fillna("").str.lower().isin(["completed", "rejected"])]
    months = (pd.Timestamp(today) - pd.to_datetime(d.sanctioned_on)).dt.days / 30.44
    hit = d[months >= cfg["months"]]
    return [_flag("work", r.id, "stalled_work", "medium", months[i],
                  f"“{r.title}” was sanctioned {months[i]:.0f} months ago and is still not marked completed.",
                  sanctioned_on=r.sanctioned_on, status=r.status, source_url=r.source_url)
            for i, r in zip(hit.index, hit.itertuples())]


def work_cost_outliers(w, cfg):
    out = []
    d = w[w.sector.notna() & (w.sanctioned_amount > 0)]
    for sector, g in d.groupby("sector"):
        for idx, r in g.iterrows():
            peers = g.drop(idx).sanctioned_amount
            if len(peers) < cfg["min_peers"]:
                continue
            ratio = r.sanctioned_amount / peers.median()
            if ratio >= cfg["medium_ratio"]:
                out.append(_flag(
                    "work", r.id, "work_cost_outlier", "high" if ratio >= cfg["high_ratio"] else "medium", ratio,
                    f"“{r.title}” cost {inr(r.sanctioned_amount)}, {ratio:.1f}× the median of {len(peers)} other "
                    f"'{sector}' works ({inr(peers.median())}). Works differ in size, so this is a prompt to check the estimate, "
                    "not proof of overpricing.", source_url=r.source_url))
    return out


# ---------------------------------------------------------------- runner

def run(con, today: date | None = None) -> pd.DataFrame:
    cfg = json.loads(CONFIG.read_text())
    today = today or date.today()
    p = con.execute("SELECT * FROM purchase").df()
    a = con.execute("SELECT * FROM allocation").df()
    w = con.execute("SELECT * FROM work").df()
    bench = con.execute("SELECT * FROM price_benchmark").df()

    flags = (price_outliers(p, bench, cfg["price_outlier"]) + single_bid(p, cfg["single_bid"])
             + short_bid_window(p, cfg["short_bid_window"]) + split_purchases(p, cfg["split_purchase"])
             + march_rush(p, cfg["march_rush"]) + vendor_concentration(p, cfg["vendor_concentration"])
             + unspent_funds(a, cfg["unspent_funds"]) + stalled_works(w, cfg["stalled_work"], today)
             + work_cost_outliers(w, cfg["work_cost_outlier"]))
    df = pd.DataFrame(flags, columns=["entity_type", "entity_id", "rule", "severity", "score",
                                      "explanation", "evidence"])
    con.execute("DELETE FROM flag")
    if len(df):
        con.register("new_flags", df)
        con.execute("INSERT INTO flag (entity_type, entity_id, rule, severity, score, explanation, evidence) "
                    "SELECT * FROM new_flags")
        con.unregister("new_flags")
    return df
