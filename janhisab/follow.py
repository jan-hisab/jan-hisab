"""Data behind the Follow payments page: which questions can be drawn as payments, and which payees
are also paid in other seats.

Two payees in different seats are linked when eSAKSHI gives them the same vendor id, or when both are
the same state corporation by our own reading of the name (config/payee_kinds.json). The page says
which of the two it is. Small individual payees are never named, so they are never linked."""
import re
from collections import defaultdict

from . import flows

SMALL = 100_000        # the same line as prepSeat() in site/explore.js: below it, individuals are not named
RULES = ("vendor_share", "same_day_cluster", "work_cost_outlier")


def tidy(name) -> str:
    return re.sub(r"\s+", " ", re.sub(r"_\d+$", "", str(name or ""))).strip()


def key(p: dict) -> str:
    """How the site tells payees apart within a seat."""
    return p["vendor_id"] or f"n:{p['vendor_name']}"


class Follow:
    """Fed one seat at a time by the export, with the same lists the site gets for that seat."""

    def __init__(self):
        self.asks, self.groups = [], defaultdict(dict)
        self.spellings, self.label = defaultdict(set), {}

    def add(self, seat: str, works: list[dict], pays: list[dict], flags: list[dict]):
        paid_works, titles = {p["work_id"] for p in pays}, {w["id"]: w["title"] for w in works}
        vendors = {p["vendor_name"] for p in pays}
        for i, f in enumerate(flags):
            e, r = f["evidence"], f["rule"]
            if r == "work_cost_outlier" and f["entity_id"] in paid_works:       # nothing to draw before a payment
                self.asks.append([r, seat, i, round(e["unit_cost"] / e["peer_median"], 1), tidy(titles.get(f["entity_id"]))[:70]])
            elif r == "vendor_share" and e["vendor"] in vendors:
                self.asks.append([r, seat, i, round(e["amount"] / e["total"], 4), tidy(e["vendor"])])
            elif r == "same_day_cluster" and e["vendor"] in vendors:
                self.asks.append([r, seat, i, len(e["works"]), tidy(e["vendor"])])
        total = defaultdict(float)
        for p in pays:
            total[key(p)] += p["amount"]
        for p in pays:
            k = key(p)
            if p["payee_kind"] == "other" and total[k] < SMALL:
                continue
            g = f"c:{p['corp']}" if p["corp"] else f"v:{p['vendor_id']}" if p["vendor_id"] else None
            if g:
                by = self.groups[g].setdefault(seat, defaultdict(float))
                by[k] += p["amount"]
                self.spellings[g].add(tidy(p["vendor_name"]))
                self.label.setdefault(g, tidy(p["vendor_name"]))

    def result(self) -> dict:
        corps, groups = flows.corporations(), []
        for g, seats in self.groups.items():
            if len(seats) < 2:
                continue
            corp = g[2:] if g[0] == "c" else None
            groups.append({"name": corps[corp]["name"] if corp else self.label[g],
                           **({"name_hi": corps[corp]["name_hi"], "corp": corp} if corp else {}),
                           "spellings": len(self.spellings[g]),
                           "seats": sorted(([s, round(sum(by.values())), sorted(by, key=by.get, reverse=True)]
                                            for s, by in seats.items()), key=lambda x: -x[1])})
        groups.sort(key=lambda g: -len(g["seats"]))
        return {"asks": sorted(self.asks, key=lambda a: -a[3]), "same": groups}
