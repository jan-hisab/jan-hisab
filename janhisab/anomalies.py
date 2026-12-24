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
    if x is None or pd.isna(x):
        return "—"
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


def _flag(entity_type, entity_id, rule, severity, score, explanation, hi=None, **evidence):
    return dict(entity_type=entity_type, entity_id=entity_id, rule=rule, severity=severity,
                score=None if score is None else round(float(score), 2),
                explanation=explanation, explanation_hi=hi, evidence=json.dumps(evidence, default=str))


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
                        "Orders close to a limit can be normal; the rules on splitting purchases are worth checking "
                        "against the record.",
                        related=win.id.tolist(), source_url=r.source_url))
    return out


def march_rush(p, cfg):
    d = p.dropna(subset=["awarded_on"])
    hit = d[(pd.to_datetime(d.awarded_on).dt.month == 3) & (d.total_value >= cfg["min_value"])]
    return [_flag("purchase", r.id, "march_rush", "info", None,
                  f"Contract worth {inr(r.total_value)} awarded in March, the last month of the financial year.",
                  source_url=r.source_url)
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


DONE = {"completed", "work completed", "rejected"}


def _fully_paid(w, share=0.95):
    return (w.sanctioned_amount > 0) & (w.spent_amount.fillna(0) >= share * w.sanctioned_amount)


def _pct(x):
    return f"{100 * x:.0f}%"


def _compare(seat_share, state_share, ratio_for_medium=1.5):
    """Severity from how a constituency compares with the state as a whole."""
    return "medium" if state_share and seat_share >= ratio_for_medium * state_share else "info"


def _stuck_sets(w, cfg, today):
    """(works old enough to judge, those of them that are stuck)."""
    d = w[w.sanctioned_on.notna() & (w.sanctioned_amount > 0)].copy()
    d["age"] = (pd.Timestamp(today) - pd.to_datetime(d.sanctioned_on)).dt.days / 30.44
    old = d[d.age >= cfg["months"]]
    paid_share = (old.spent_amount.fillna(0) / old.sanctioned_amount).clip(0, 1)
    return old, old[~old.status.fillna("").str.lower().isin(DONE) & (paid_share <= cfg["max_paid_share"])]


def stalled_works(w, cfg, today: date):
    """Works sanctioned long ago on which little money has moved. Reported once per constituency,
    and only where the share is above the state's, because delay is usually a district-wide pattern, not one work's."""
    old, stuck = _stuck_sets(w, cfg, today)
    state_share = len(stuck) / len(old) if len(old) else 0
    out = []
    for cid, g in stuck.groupby("constituency_id"):
        base = (old.constituency_id == cid).sum()
        share = len(g) / base
        if len(g) < cfg["min_works"] or share <= state_share:
            continue
        unpaid = int((g.spent_amount.fillna(0) == 0).sum())
        m = cfg["months"]
        out.append(_flag(
            "constituency", f"{cid}|MPLADS|stalled_work", "stalled_work", _compare(share, state_share), share,
            f"{len(g)} of {base} works sanctioned more than {m} months ago ({_pct(share)}, state average "
            f"{_pct(state_share)}) are not complete and have received at most half their money; "
            f"{unpaid} have received nothing. Together they were sanctioned {inr(g.sanctioned_amount.sum())}. "
            "Delays can have many causes, such as site, land or approval issues, or slow data entry; the record "
            "does not say which.",
            f"{m} महीने से पहले स्वीकृत {base} में से {len(g)} कार्य ({_pct(share)}, राज्य औसत "
            f"{_pct(state_share)}) पूरे नहीं हुए और उन्हें आधी से ज़्यादा राशि नहीं मिली; {unpaid} को कुछ भी नहीं मिला। "
            f"इनकी कुल स्वीकृत राशि {inr(g.sanctioned_amount.sum())} है। देरी के कई कारण हो सकते हैं, जैसे स्थल, "
            "भूमि या अनुमति की समस्या, या डेटा देर से दर्ज होना; रिकॉर्ड में कारण नहीं लिखा है।",
            constituency_id=cid, works=sorted(g.id), share=share, state_share=state_share,
            total=g.sanctioned_amount.sum(), source_url=g.source_url.iloc[0]))
    return out


# quantities written into work descriptions: "19 Tenkars", "bus-sheds at 15 places", "24 tanker"
_UNIT = (r"(?:nos?\.?|numbers?|tankers?|tenkars?|tankars?|tanks?|places?|locations?|units?|sets?|pieces?|pcs|"
         r"poles?|lights?|benches|bench|sheds?|hand\s*pumps?|handpumps?|tricycles?|machines?|buildings?|rooms?|"
         r"gram\s*panchayats?|panchayats?|villages?|schools?|divyang\w*|persons?|beneficiar\w*|labharth\w*|"
         r"नग|पीस|टैंकर|स्थानों|स्थान|ग्राम\s*पंचायत\w*|दिव्यांग\w*|लाभार्थी\w*|व्यक्ति\w*)")
_QTY = __import__("re").compile(r"(?<![\d.x×*/])(\d{1,4})\s*-?\s*" + _UNIT + r"\b(?!\s*(?:for each|each|per))",
                                __import__("re").I)
_MEASURE = __import__("re").compile(r"\d+(?:\.\d+)?\s*(?:litre|liter|ltr|l\b|watt|w\b|meter|metre|mtr|m\b|feet|ft|"
                                    r"mm|kg|kva|hp|inch|×|x|\*)", __import__("re").I)
_VILLAGES = __import__("re").compile(r"(?:village(?:\s*name)?|gram|ग्राम)\s*[-:]\s*([^\n]+)", __import__("re").I)


def quantity(text) -> int | None:
    """Best guess at how many items a work description covers, or None."""
    if not isinstance(text, str):
        return None
    t = _MEASURE.sub(" ", text)
    q = sum(int(m.group(1)) for m in _QTY.finditer(t) if 1 <= int(m.group(1)) <= 500)
    if q > 1:
        return q
    numbered = __import__("re").findall(r"(?m)(?:^|\s)(\d{1,3})\s*[.)]\s*(?:gram|village|ग्राम|ग्रा\.|gp\b)", text, __import__("re").I)
    if len(numbered) > 1:
        return len(numbered)
    m = _VILLAGES.search(text)
    if m:
        names = [x for x in m.group(1).split(",") if x.strip()]
        if len(names) > 1:
            return len(names)
    return None


def shared_unit(amounts, usual, max_ratio, max_items=200):
    """Amounts (of one type of work in one constituency) that look like orders of different sizes at one price:
    {amount: price per item}. Three different amounts must be whole multiples of one price, to the rupee. Round
    prices and amounts prove nothing, since any two round amounts share one, and are left out."""
    amounts = sorted({int(round(a)) for a in amounts if a > 0 and round(a) % 1000 and abs(a - round(a)) < .01})
    found = {}
    for a in amounts:
        for n in range(2, max_items + 1):
            u, rest = divmod(a, n)
            if rest or u % 1000 == 0 or not usual / 5 <= u < usual * max_ratio:
                continue
            if sum(1 for b in amounts if b % u == 0 and b // u <= max_items) >= 3:
                found[a] = u                     # n goes up, so the last one found is the lowest price
    return found


# The description itself says why the cost cannot be compared with one ordinary work of its type:
# it covers several items or places without saying how many, ...
_SEVERAL = __import__("re").compile(
    r"\b(?:all|various|different|several|multiple|many|every|each|sabhi|vibhinn?|alag[ -]alag)\b.{0,25}"
    r"\b(?:blocks?|(?:gram\s*)?panchayats?|villages?|gaon|grams?|places?|wards?|locations?|schools?|areas?)\b"
    r"|\b(?:tankers|tenkers|tenkars|tankars|benches|lights|poles|pumps|tricycles|tri-cycles|sheds|shelters|machines|computers|"
    r"chairs|places|villages|panchayats|schools|blocks|wards|locations)\b"
    r"|विभिन्न|अलग-अलग|सभी (?:ग्राम|गाँव|गांव|पंचायत|ब्लॉक|वार्ड)", __import__("re").I)
# ... it only points to a list or letter that is not in the public record, ...
_ELSEWHERE = __import__("re").compile(r"\b(?:as|refer|according)\b.{0,12}\b(?:at+a?ch|atech|enclos|list)|संलग्न", __import__("re").I)
# ... or it gives the size of the building, which most works of the type do not.
_SIZE = __import__("re").compile(r"\d+(?:\.\d+)?\s*(?:feet|foot|ft|m|mtr|met(?:er|re)s?)?\s*[x×*]\s*\d+(?:\.\d+)?\s*"
                                 r"(?:feet|foot|ft|m|mtr|met(?:er|re)s?|sq)\b"
                                 r"|\d{3,}\s*(?:sq\.?|square)\s*(?:feet|foot|ft|m|mtr|met(?:er|re)s?)\b", __import__("re").I)


def explained_by_text(text) -> bool:
    """True when the description says the work is large, or several works in one, or described elsewhere."""
    return isinstance(text, str) and bool(_SEVERAL.search(text) or _ELSEWHERE.search(text) or _SIZE.search(text))


def times_another(amount, others, max_items=50):
    """(n, price) when an amount is exactly n times another work's, to the rupee; None otherwise. Prices that
    are whole tens of thousands prove nothing, since many amounts are multiples of those."""
    for u in sorted({round(o) for o in others if o and round(o) % 10000}, reverse=True):
        n = round(amount / u)
        if 2 <= n <= max_items and abs(amount - n * u) < .5:
            return n, float(u)
    return None


def work_cost_outliers(w, cfg):
    """A work whose cost per item is far above the usual for its type. Quantities are read from the
    description where given; a cost that is an exact multiple of the usual price, or of a price that
    other works of its type in the constituency share, is taken to be several items and not flagged.
    Nor is a work whose description explains its cost: several places, a stated size, or a list kept elsewhere."""
    import numpy as np
    d = w[w.sector.notna() & (w.sanctioned_amount > 0)].copy()
    d["sanctioned_amount"] = d.sanctioned_amount.astype(float)
    d["qty"] = pd.to_numeric(d.title.map(quantity), errors="coerce")
    d["unit"] = d.sanctioned_amount / d.qty.fillna(1)
    g = d.groupby("sector").unit
    d["median"], d["peers"] = g.transform("median"), g.transform("size") - 1
    d["p10"], d["p90"] = g.transform(lambda x: x.quantile(.1)), g.transform(lambda x: x.quantile(.9))
    d["ratio"] = d.unit / d["median"]
    k = d.sanctioned_amount / d["median"]
    multiple = d.qty.isna() & (k >= 2) & ((k - k.round()).abs() <= cfg["multiple_tolerance"])
    # ... or an exact multiple of a price that recurs in the same type of work (a standard unit rate,
    # e.g. 10 bus shelters at Rs 2,59,942)
    common = {}
    for sec, x in d.groupby("sector").sanctioned_amount:
        vc = x.round().value_counts()
        common[sec] = [u for u, n in vc.items() if n >= 3 and u > 0]

    def batch(r):
        for u in common.get(r.sector, []):
            n = r.sanctioned_amount / u
            # the implied price of one item must match the standard rate to the rupee
            if 2 <= round(n) <= 200 and abs(r.sanctioned_amount / round(n) - u) <= 1.0:
                return True
        return False
    cand = d[d.qty.isna() & (k >= cfg["min_ratio"]) & (d.sanctioned_amount >= cfg["min_amount"]) & ~multiple]
    multiple = multiple | d.index.isin([i for i, r in cand.iterrows() if batch(r)])
    # ... or one of several orders of different sizes at one price in the same constituency (88, 80 and 35
    # tankers at Rs 3,04,055), as long as that price itself is not far above the usual
    for _, x in d[d.qty.isna()].groupby(["constituency_id", "sector"]):
        if x.index.isin(cand.index).any():
            shared = shared_unit(x.sanctioned_amount, x["median"].iloc[0], cfg["min_ratio"])
            multiple = multiple | (d.index.isin(x.index) & d.sanctioned_amount.round().isin(shared))
    multiple = multiple | (d.index.isin(cand.index) & d.title.map(explained_by_text))
    # exactly n times another work of the type here: judge the price of one, not of all n together
    d["times"] = np.nan
    for i, r in d[d.index.isin(cand.index) & ~multiple].iterrows():
        same = d[(d.constituency_id == r.constituency_id) & (d.sector == r.sector)].sanctioned_amount
        if t := times_another(r.sanctioned_amount, same):
            d.loc[i, ["times", "unit", "ratio"]] = t[0], t[1], t[1] / r["median"]
    lg = np.log(d.unit)
    mid = lg.groupby(d.sector).transform("median")
    mad = (lg - mid).abs().groupby(d.sector).transform("median")
    # when every peer costs the same (MAD 0), anything above them is as unusual as it gets
    d["z"] = np.where(mad > 0, (lg - mid) / (1.4826 * mad.where(mad > 0, 1)), np.where(lg > mid, np.inf, 0))
    hit = d[(d.peers >= cfg["min_peers"]) & (d.ratio >= cfg["min_ratio"]) & (d.sanctioned_amount >= cfg["min_amount"])
            & (d.z >= cfg["robust_z"]) & ~multiple]
    out = []
    for r in hit.itertuples():
        per = f" for {int(r.qty)} items ({inr(r.unit)} each)" if pd.notna(r.qty) else ""
        per_hi = f" ({int(r.qty)} नग, {inr(r.unit)} प्रति नग)" if pd.notna(r.qty) else ""
        if pd.notna(r.times):
            per = f", exactly {int(r.times)} times another work of this type here, which at {inr(r.unit)} is"
            per_hi = f" (यहीं के इसी तरह के एक और कार्य का ठीक {int(r.times)} गुना, जो {inr(r.unit)} का है)"
        out.append(_flag(
            "work", r.id, "work_cost_outlier", "medium", r.ratio,
            f"“{r.title}” was sanctioned {inr(r.sanctioned_amount)}{per}{' ' if pd.notna(r.times) else ', '}{r.ratio:.0f}× the usual "
            f"{inr(r.median)} for '{r.sector}' across {int(r.peers)} works in Madhya Pradesh. The record does not "
            "say what makes it so much larger, and may not give the quantity or specification, which can "
            "explain the difference. The estimate and what was delivered are worth a look.",
            f"“{r.title}” के लिए {inr(r.sanctioned_amount)}{per_hi} स्वीकृत हुए — मध्य प्रदेश के {int(r.peers)} "
            f"'{r.sector}' कार्यों की सामान्य लागत {inr(r.median)} का {r.ratio:.0f} गुना। रिकॉर्ड में इसका कारण "
            "नहीं लिखा है, और मात्रा या विवरण न होना भी अंतर का कारण हो सकता है। अनुमान और आपूर्ति देखना उपयोगी होगा।",
            constituency_id=r.constituency_id, quantity=int(r.qty) if pd.notna(r.qty) else int(r.times) if pd.notna(r.times) else None, unit_cost=r.unit,
            peer_median=r.median, peer_p10=r.p10, peer_p90=r.p90, peers=int(r.peers), source_url=r.source_url))
    return out


def _pnc_sets(w, pay, cfg, today):
    """(works fully paid long enough ago, those of them still not marked complete)."""
    last = pd.to_datetime(pay.groupby("work_id").paid_on.max())
    paid = w[_fully_paid(w, cfg["min_paid_share"])].copy()
    paid["last_paid"] = paid.id.map(last)
    paid = paid[paid.last_paid.notna() & ((pd.Timestamp(today) - paid.last_paid).dt.days / 30.44 >= cfg["months"])]
    return paid, paid[~paid.status.fillna("").str.lower().isin(DONE)]


def paid_not_completed(w, pay, cfg, today: date):
    """Works paid (almost) in full long ago whose official status still says they are not finished.
    Reported once per constituency, and only where the share is above the state's."""
    if pay.empty:
        return []
    paid, d = _pnc_sets(w, pay, cfg, today)
    state_share = len(d) / len(paid) if len(paid) else 0
    out = []
    for (cid, scheme), g in d.groupby(["constituency_id", "scheme"]):
        base = (paid.constituency_id == cid).sum()
        share = len(g) / base
        if len(g) < cfg["min_works"] or share <= state_share:
            continue
        oldest = g.last_paid.min().date()
        m = cfg["months"]
        out.append(_flag(
            "constituency", f"{cid}|{scheme}|paid_not_completed", "paid_not_completed",
            _compare(share, state_share), share,
            f"{len(g)} of {base} works paid in full more than {m} months ago ({_pct(share)}, state average "
            f"{_pct(state_share)}) are still not marked complete; together {inr(g.spent_amount.sum())}, the oldest "
            f"paid on {oldest}. The record alone does not show why; common reasons include completion not yet "
            "entered on eSAKSHI or completion certificates pending. Each work can be checked on the ground or "
            "through an RTI application.",
            f"{m} महीने से पहले पूरा भुगतान पाए {base} में से {len(g)} कार्य ({_pct(share)}, राज्य औसत "
            f"{_pct(state_share)}) अब भी पूरे दर्ज नहीं हैं; कुल {inr(g.spent_amount.sum())}, सबसे पुराना भुगतान "
            f"{oldest} को। केवल रिकॉर्ड से कारण पता नहीं चलता — जैसे ई-साक्षी में पूर्णता दर्ज न होना या पूर्णता "
            "प्रमाणपत्र लंबित होना। हर कार्य ज़मीन पर या RTI से जाँचा जा सकता है।",
            constituency_id=cid, works=sorted(g.id), share=share, state_share=state_share,
            total=g.spent_amount.sum(), oldest_payment=oldest, source_url=g.source_url.iloc[0]))
    return out


def overpaid_works(w, cfg):
    extra = w.spent_amount - w.sanctioned_amount
    d = w[(w.sanctioned_amount > 0) & (extra > w.sanctioned_amount * cfg["tolerance"])
          & (extra >= cfg.get("min_amount", 0))]
    return [_flag("work", r.id, "overpaid_work", "high", r.spent_amount / r.sanctioned_amount,
                  f"“{r.title}”: payments of {inr(r.spent_amount)} exceed the sanctioned {inr(r.sanctioned_amount)}. "
                  "This can reflect a revised estimate or cost escalation not shown in the record.",
                  f"“{r.title}”: {inr(r.spent_amount)} का भुगतान, स्वीकृत {inr(r.sanctioned_amount)} से ज़्यादा। यह "
                  "संशोधित अनुमान या लागत वृद्धि के कारण हो सकता है जो रिकॉर्ड में नहीं दिखती।",
                  constituency_id=r.constituency_id, source_url=r.source_url)
            for r in d.itertuples()]


def with_payee(pay):
    """Add 'payee': who was paid, told apart by eSAKSHI's vendor number, because different people can share a name.
    A state corporation has many numbers and stays one payee under each spelling of its name."""
    from .flows import classify
    ids = pay.vendor_id if "vendor_id" in pay else [None] * len(pay)
    names = {n: classify(n)[1] for n in pay.vendor_name.dropna().unique()}
    return pay.assign(payee=["" if names.get(n) or not isinstance(i, str) else i for n, i in zip(pay.vendor_name, ids)])


def payment_clusters(w, pay, cfg):
    """Large batches of works of one kind paid to one vendor on the same day. One flag per
    constituency, vendor and type of work, listing every such day."""
    if pay.empty:
        return []
    d = with_payee(pay).merge(w[["id", "sector"]], left_on="work_id", right_on="id", suffixes=("", "_w"))
    days = (d.groupby(["constituency_id", "vendor_name", "payee", "sector", "paid_on"])
             .agg(works=("work_id", "nunique"), total=("amount", "sum"), ids=("work_id", lambda x: sorted(set(x))),
                  src=("source_url", "first")).reset_index())
    days = days[(days.works >= cfg["min_works"]) & (days.total >= cfg["min_total"])]
    out = []
    for (cid, vendor, payee, sector), g in days.groupby(["constituency_id", "vendor_name", "payee", "sector"]):
        ids = sorted({i for day in g.ids for i in day})     # a work paid on two of the days is still one work
        n, total = len(ids), g.total.sum()
        g = g.sort_values("total", ascending=False)
        top = g.iloc[0]
        when = (f"on {top.paid_on}" if len(g) == 1 else
                f"on {len(g)} days (largest: {top.paid_on}, {int(top.works)} works, {inr(top.total)})")
        when_hi = (f"{top.paid_on} को" if len(g) == 1 else f"{len(g)} दिनों में (सबसे बड़ा: {top.paid_on}, "
                   f"{int(top.works)} कार्य, {inr(top.total)})")
        out.append(_flag(
            "payment_cluster", f"{cid}|{vendor}|{sector}" + (f"|{payee}" if payee else ""), "same_day_cluster", "info", n,
            f"{vendor} (as named in eSAKSHI) was paid {inr(total)} for {n} separate ‘{sector}’ works in same-day "
            f"batches {when}. Bulk supply to many villages can be normal; delivery to each place can be confirmed "
            "from the asset register or on the ground.",
            f"{vendor} (ई-साक्षी में दर्ज नाम) को ‘{sector}’ के {n} अलग-अलग कार्यों के लिए एक ही दिन के बैचों में "
            f"{inr(total)} मिले, {when_hi}। कई गाँवों में थोक आपूर्ति सामान्य हो सकती है; हर जगह आपूर्ति की पुष्टि "
            "परिसंपत्ति रजिस्टर से या ज़मीन पर की जा सकती है।",
            constituency_id=cid, vendor=vendor, vendor_id=payee or None, sector=sector, total=total,
            days=[{"date": str(r.paid_on), "works": int(r.works), "total": r.total} for r in g.itertuples()],
            works=ids, source_url=top.src))
    return out


def vendor_share(pay, cfg):
    if pay.empty:
        return []
    out = []
    for (cid, scheme), g in with_payee(pay).groupby(["constituency_id", "scheme"]):
        total = g.amount.sum()
        by = g.groupby(["vendor_name", "payee"]).agg(amount=("amount", "sum"), n=("amount", "size"))
        for (vendor, payee), r in by.iterrows():
            share = r.amount / total
            if share >= cfg["min_share"] and r.n >= cfg["min_payments"]:
                out.append(_flag(
                    "vendor", f"{cid}|{scheme}|{vendor}" + (f"|{payee}" if payee else ""), "vendor_share", "info", share,
                    f"{vendor} (as named in eSAKSHI) received {share:.0%} of all {scheme} payments in this "
                    f"constituency ({inr(r.amount)} in {int(r.n)} payments out of {inr(total)}). A large share is not "
                    "wrong in itself. Vendors are chosen by the implementing agency, and the record does not show how.",
                    f"इस क्षेत्र में {scheme} के कुल भुगतान का {share:.0%} {vendor} (ई-साक्षी में दर्ज नाम) को मिला "
                    f"({inr(total)} में से {inr(r.amount)}, {int(r.n)} भुगतान)। बड़ा हिस्सा अपने आप में ग़लत नहीं। "
                    "विक्रेता का चयन क्रियान्वयन एजेंसी करती है; रिकॉर्ड में चयन का तरीका नहीं है।",
                    constituency_id=cid, vendor=vendor, vendor_id=payee or None, amount=r.amount, payments=int(r.n), total=total,
                    source_url=g.source_url.iloc[0]))
    return out


# ---------------------------------------------------------------- per-seat measures for maps and charts

def seat_metrics(w, pay, cfg, today: date) -> dict:
    """The measures the site maps and ranks, per constituency and for the state ('_state'), worked out
    the same way the flag rules work them out."""
    w = w[w.constituency_id.notna()]
    pay = pay.copy()
    pay["paid_on"] = pd.to_datetime(pay.paid_on).dt.date
    pold, pnc = _pnc_sets(w, pay, cfg["paid_not_completed"], today) if len(pay) else (w.iloc[:0], w.iloc[:0])
    sold, stuck = _stuck_sets(w, cfg["stalled_work"], today)
    out = {}

    def one(key, ww, pp, a, b, c, d):
        sanc = ww[ww.sanctioned_amount > 0]
        vend = with_payee(pp).groupby(["vendor_name", "payee"]).amount.sum().sort_values(ascending=False)
        paid = float(pp.amount.sum())
        out[key] = {
            "recommended": float(ww.estimated_cost.fillna(0).sum()), "recommended_n": int(ww.estimated_cost.notna().sum()),
            "sanctioned": float(sanc.sanctioned_amount.sum()), "sanctioned_n": int(len(sanc)),
            "paid": paid, "paid_n": int(pp.work_id.nunique()),
            "completed": float(ww[ww.status.fillna("").str.lower().isin(DONE)].spent_amount.fillna(0).sum()),
            "completed_n": int(ww.status.fillna("").str.lower().isin(DONE).sum()),
            "pnc_n": int(len(b)), "pnc_base": int(len(a)), "pnc_share": len(b) / len(a) if len(a) else None,
            "stuck_n": int(len(d)), "stuck_base": int(len(c)), "stuck_share": len(d) / len(c) if len(c) else None,
            "top_vendor": vend.index[0][0] if len(vend) else None,
            "top_vendor_share": float(vend.iloc[0] / paid) if paid else None,
        }
    one("_state", w, pay, pold, pnc, sold, stuck)
    for cid, ww in w.groupby("constituency_id"):
        one(cid, ww, pay[pay.constituency_id == cid], pold[pold.constituency_id == cid], pnc[pnc.constituency_id == cid],
            sold[sold.constituency_id == cid], stuck[stuck.constituency_id == cid])
    return out


# ---------------------------------------------------------------- runner

def run(con, today: date | None = None) -> pd.DataFrame:
    cfg = json.loads(CONFIG.read_text(encoding="utf-8"))
    today = today or date.today()
    p = con.execute("SELECT * FROM purchase").df()
    a = con.execute("SELECT * FROM allocation").df()
    w = con.execute("SELECT * FROM work").df()
    bench = con.execute("SELECT * FROM price_benchmark").df()
    pay = con.execute("SELECT * FROM payment").df()
    pay["paid_on"] = pd.to_datetime(pay.paid_on).dt.date

    flags = (price_outliers(p, bench, cfg["price_outlier"]) + single_bid(p, cfg["single_bid"])
             + short_bid_window(p, cfg["short_bid_window"]) + split_purchases(p, cfg["split_purchase"])
             + march_rush(p, cfg["march_rush"]) + vendor_concentration(p, cfg["vendor_concentration"])
             + unspent_funds(a, cfg["unspent_funds"]) + stalled_works(w, cfg["stalled_work"], today)
             + work_cost_outliers(w, cfg["work_cost_outlier"])
             + paid_not_completed(w, pay, cfg["paid_not_completed"], today) + overpaid_works(w, cfg["overpaid_work"])
             + payment_clusters(w, pay, cfg["same_day_cluster"]) + vendor_share(pay, cfg["vendor_share"]))
    df = pd.DataFrame(flags, columns=["entity_type", "entity_id", "rule", "severity", "score",
                                      "explanation", "explanation_hi", "evidence"])
    con.execute("DELETE FROM flag")
    if len(df):
        con.register("new_flags", df)
        con.execute("INSERT INTO flag (entity_type, entity_id, rule, severity, score, explanation, explanation_hi, evidence) "
                    "SELECT * FROM new_flags")
        con.unregister("new_flags")
    return df
