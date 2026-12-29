"""Who gave money to whom, for all of India, as one network. A circle is a person or a body, a line is all the money
between two of them, from every seat. The page draws a few circles and opens more from these files when one is touched.

Ids: "g" the ministry, "m-<seat>-<term>" an MP (one person, also over two terms), "d-<state>-<district>", "o-<...>" the
office that gave out the work and paid, "p-<payee>" the name paid. Money goes g > m > d > o > p, and no public record
goes further.

A part of the network is {"n": {id: circle}, "e": [line...], "w": [reasons], "q": {id: question}}:

  circle  [name, amount, links, where its links are, more]; an office or a payee with a question also has [..., level, amount worth asking about, asks, signs (reasons.py)]
          amount: set aside for an MP, approved by a district, paid by an office, paid to a name
          links: how many circles it is tied to. Where: the file that has every one of them, or 0 when there are no others
          more: MP [seat, not used yet]; district [approved but not paid]; office [names paid under Rs 1 lakh, their sum];
          payee [works, public body]
  line    [from, to, amount, works, first day, last day, [[reason, amount, works]...], amount worth asking about, [[seat, amount]...], asks]
          MP to district: approved, by day of approval. After that: paid, by day of payment. Reasons are places in "w".
  asks    [[question, amount here, works here]...], largest first: why it has its colour. One work can be in two questions, so these can
          add up to more than the amount worth asking about. The questions themselves are in "q", as on the seat's page but without the works

At every circle the lines that come in add up to its amount (tests/test_graph.py).
"""
import hashlib
import re
from collections import defaultdict

import pandas as pd

from . import resolve

NAMED = 100_000             # nobody paid less than this in all is named
START = {"d": 3, "o": 4, "p": 6}        # circles a seat's page starts with; the MPs are always there
START_PAYEE = 6             # offices, and MPs, that the page of a payee starts with

# how much of the money of an office or a payee has a question. 2 (red): more than half, and at least a crore. 1 (orange): at least a tenth.
# Only these two are rated: the checks are about whom an office paid for what, not about what a district or an MP did
MOST, MUCH, PART = .5, 10_000_000, .1
ASK_LESS = {"ids", "block", "in", "seats", "luck", "numbers", "offices_all", "price_of", "late_usual"}      # what a circle does not need of a question


def level(asked, amount) -> int:
    return 2 if asked >= MUCH and asked > MOST * amount else 1 if amount and asked >= PART * amount else 0


def slug(s) -> str:
    return re.sub(r"[^a-z0-9]+", "-", str(s).lower()).strip("-")


def _sum(pairs):
    out: dict = defaultdict(float)
    for k, v in pairs:
        out[k] += v
    return out


def _largest(sums, n) -> list:
    return sorted(sums, key=lambda k: (-sums[k], k))[:n]


class Graph:
    def __init__(self, w, pay, mps, ask=(), closed=(), maybe=()):
        """pay: with "public" where the payee is known to be a body of the state. ask: the questions (india.py), each with the "ids" of its works. closed: seats whose payees get no page of their own (election silence).
        maybe: pairs of payees that may be one (resolve.py); each gets a hint with the other's name, amount and main seat."""
        self.nodes, self.lines, self.of, self.small = {}, {}, defaultdict(list), {}
        w, pay = w[w.sanctioned_amount > 0], pay[pay.amount > 0]
        # one circle for each MP: the same person in two terms of one seat is one
        self.mp: dict = {}
        limits = mps[mps.limit > 0].groupby(["constituency_id", "term"], sort=False)
        for (seat, term), x in sorted(limits, key=lambda g: (g[0][0], -g[0][1])):
            name = " / ".join(dict.fromkeys(x.mp))
            same = next((i for (s, _), i in self.mp.items() if s == seat and resolve.same_person(self.nodes[i][0], name)), None)
            i = self.mp[seat, term] = same or f"m-{seat}-{term}"
            node = self.nodes.setdefault(i, [name, 0.0, 0, f"seat/{seat}", [seat, 0.0]])
            node[1] += x.limit.sum()
        for seat, term in {*zip(w.constituency_id, w.term)} - set(self.mp):        # works of an MP whose limit is not on record
            self.mp[seat, term] = f"m-{seat}-{term}"
            self.nodes[f"m-{seat}-{term}"] = ["", 0.0, 0, f"seat/{seat}", [seat, 0.0]]
        # the ids of districts, offices and payees, for each work and payment
        state = w.constituency_id.str.split(".").str[0]
        w = w.assign(m=[self.mp[k] for k in zip(w.constituency_id, w.term)], d="d-" + state + "-" + w.district.fillna("").map(slug), asked=0.0, amount=w.sanctioned_amount, on=w.sanctioned_on, work_id=w.id)
        pay = pay.drop(columns=["m", "d", "sector"], errors="ignore").merge(w.set_index("id")[["m", "d", "sector"]], left_on="work_id", right_index=True)
        own = pay.constituency_id.str.split(".").str[0] + "|" + pay.ia.fillna("")
        code = {o: "o-" + hashlib.sha256(o.encode()).hexdigest()[:10] for o in own.unique()}
        if len(set(code.values())) < len(code):
            raise ValueError("two offices with one id")
        total = pay[pay.entity != ""].groupby("entity").amount.sum()
        self.payee = {e: f"p-{slug(e)}" for e in total[total >= NAMED].index}
        pay = pay.assign(o=own.map(code), p=pay.entity.map(self.payee), asked=pay.amount.where(pay.work_id.isin({k for q in ask for k in q["ids"]}), 0.0), on=pay.paid_on)
        self.pay = pay
        named = pay[pay.p.notna()]
        self.ask = {q["id"]: {k: v for k, v in q.items() if k not in ASK_LESS} for q in ask}
        hit = pay.merge(pd.DataFrame([(q["id"], k) for q in ask for k in dict.fromkeys(q["ids"])], columns=["ask", "work_id"], dtype=object), on="work_id")
        self.asks = defaultdict(list)           # circle, or both ends of a line -> why
        for by in (["o"], ["p"], ["d", "o"], ["o", "p"]):
            for r in hit[hit[by].notna().all(axis=1)].groupby([*by, "ask"]).agg(s=("amount", "sum"), n=("work_id", "nunique")).reset_index().itertuples(index=False):
                self.asks[r[0] if len(by) == 1 else r[:2]].append([r.ask, round(r.s), int(r.n)])
        for x in self.asks.values():
            x.sort(key=lambda y: (-y[1], y[0]))

        for i, x in w.groupby("d"):
            self.nodes[i] = [x.district.iloc[0] or "", x.amount.sum(), 0, f"near/{i[2:]}", [0.0]]
        main = pay.groupby(["o", "d"]).amount.sum().sort_values(ascending=False, kind="stable").reset_index().drop_duplicates("o").set_index("o").d
        for i, x in pay.groupby("o"):
            self.nodes[i] = [x.ia.iloc[0] or "", x.amount.sum(), 0, f"near/{main[i][2:]}", [0, 0]]
        for i, x in pay[pay.p.isna()].groupby("o"):
            self.nodes[i][4] = [int(x.entity.nunique()), round(x.amount.sum())]
        silent = set(named[named.constituency_id.isin(set(closed))].p)
        for i, x in named.groupby("p"):
            name = x.vendor_name.iloc[0]
            self.nodes[i] = [name, x.amount.sum(), 0, 0 if i in silent or (x.o.nunique() == 1 and x.constituency_id.nunique() == 1) else f"payee/{i[2:]}", [int(x.work_id.nunique()), int("public" in x and bool(x.public.iloc[0]))]]

        like, home = defaultdict(list), named.groupby(["p", "constituency_id"]).amount.sum().sort_values(ascending=False, kind="stable").reset_index().drop_duplicates("p").set_index("p").constituency_id
        for a, b, *_ in sorted(maybe, key=lambda m: m[2]):
            a, b = self.payee.get(a), self.payee.get(b)
            if a and b and not {a, b} & silent:
                like[a].append(b)
                like[b].append(a)
        for i, others in like.items():
            self.nodes[i][4].append([[self.nodes[j][0], round(self.nodes[j][1]), home[j]] for j in others[:3]])

        for i, n in list(self.nodes.items()):
            if i[0] == "m" and n[1]:
                self._line("g", i, n[1], 0, None, None, [], 0.0, [])
        self._lines(w, "m", "d")
        self._lines(pay, "d", "o")
        self._lines(named, "o", "p")
        self.nodes["g"] = ["", sum(n[1] for i, n in self.nodes.items() if i[0] == "m"), 0, "near/gov", []]
        for x in (pay.groupby("o"), named.groupby("p")):
            for i, asked in x.asked.sum().items():
                if asked > 0:
                    self.nodes[i] += [level(asked, self.nodes[i][1]), round(asked), self.asks[i]]
        for i, n in self.nodes.items():
            n[2] = len(self.of[i])
            if i[0] in "md":
                n[4][-1] = round(max(0.0, n[1] - sum(self.lines[k][2] for k in self.of[i] if k[0] == i)))
            n[1] = round(n[1])

    def _line(self, a, b, *rest):
        self.lines[a, b] = [a, b, *rest]
        self.of[a].append((a, b))
        self.of[b].append((a, b))

    def _lines(self, x, a, b):
        x = x.assign(sector=x.sector.fillna("").str.replace(r"^[\d.]+\s*", "", regex=True))
        why, seats = defaultdict(list), defaultdict(list)
        for r in x.groupby([a, b, "sector"]).agg(s=("amount", "sum"), n=("work_id", "nunique")).reset_index().itertuples(index=False):
            why[r[0], r[1]].append([r.sector, round(r.s), int(r.n)])
        for r in x.groupby([a, b, "constituency_id"]).amount.sum().reset_index().itertuples(index=False):
            seats[r[0], r[1]].append([r[2], round(r[3])])
        day = lambda d: None if pd.isna(d) else str(d.date())  # noqa: E731
        for r in x.groupby([a, b]).agg(s=("amount", "sum"), n=("work_id", "nunique"), f=("on", "min"), t=("on", "max"), q=("asked", "sum")).reset_index().itertuples(index=False):
            k = r[0], r[1]
            self._line(*k, r.s, int(r.n), day(r.f), day(r.t), sorted(why[k], key=lambda y: -y[1])[:3], r.q, sorted(seats[k], key=lambda y: -y[1]))

    def part(self, lines, more=()) -> dict:
        """These lines and the circles at their ends."""
        words: dict = {}
        out = []
        for k in dict.fromkeys(lines):
            a, b, v, n, first, last, why, q, seats = self.lines[k]
            out.append([a, b, round(v), n, first, last, [[words.setdefault(s, len(words)), x, c] for s, x, c in why], round(q), seats, self.asks.get(k, [])])
        ids = dict.fromkeys([*more, *(i for line in out for i in line[:2])])
        asked = dict.fromkeys(a[0] for x in (*(n[7] for n in map(self.nodes.get, ids) if len(n) > 7), *(e[9] for e in out)) for a in x)
        return {"n": {i: self.nodes[i] for i in ids}, "e": out, "w": list(words), "q": {i: self.ask[i] for i in asked}}

    def files(self):
        """(file, part) for the ministry and every district: a district's file has every link of its offices."""
        yield "near/gov", self.part(self.of["g"])
        inside = defaultdict(list)
        for i, n in self.nodes.items():
            if i[0] == "o":
                inside[n[3]] += self.of[i]
        for i, n in self.nodes.items():
            if i[0] == "d":
                yield n[3], self.part([*self.of[i], *inside[n[3]]], [i])

    def seat(self, seat) -> dict | None:
        """Every link of the seat's MPs, and the circles its page starts with: the names this seat paid most, and
        everyone between them and the ministry."""
        mine = [i for i in dict.fromkeys(i for (s, _), i in self.mp.items() if s == seat) if self.nodes[i][1]]
        if not mine:
            return None
        pay = self.seats[seat] if seat in self.seats else []
        names = _largest(_sum((p, v) for _, _, o, p, v in pay if p), START["p"])
        return self._start(mine, pay, names, ["g", *mine])

    def one(self, payee) -> dict:
        """Every link of a payee, and the start of its page: the offices that paid it most, up to the MPs."""
        i = f"p-{payee}"
        pay = self.payees[i]
        offices = _largest(_sum((o, v) for _, _, o, _, v in pay), START_PAYEE)
        chain = [k for o in offices for k in self._up([x for x in pay if x[2] == o])]
        givers = _largest(_sum((m, v) for m, _, _, _, v in pay), START_PAYEE)
        ids = dict.fromkeys([i, *offices, *(d for _, d, _ in chain), *(m for m, _, _ in chain if m in givers)])
        return self._with(ids, [k for x in (i, *ids) if x[0] in "pm" for k in self.of[x]])

    @staticmethod
    def _up(pay):
        """The district and MP most of this money came through."""
        s = _sum(((m, d, o), v) for m, d, o, _, v in pay)
        return _largest(s, 1)

    def _start(self, mps, pay, names, ids):
        ids = dict.fromkeys(ids)
        for p in names:
            for _, d, o in self._up([x for x in pay if x[3] == p]):
                ids.update(dict.fromkeys((p, d, o)))
        for at, kind in ((1, "d"), (2, "o")):
            for x in _largest(_sum((r[at], r[4]) for r in pay), START[kind]):
                if sum(i[0] == kind for i in ids) < START[kind]:
                    ids[x] = None
                    if kind == "o":
                        ids.update(dict.fromkeys(d for _, d, _ in self._up([r for r in pay if r[2] == x])))
        if not pay:                                              # approved, but nothing paid yet
            ids.update(dict.fromkeys(b for m in mps for a, b in self.of[m] if a == m))
        return self._with(ids, [k for m in mps for k in self.of[m]])

    def _with(self, ids, lines):
        among = [k for i in ids for k in self.of[i] if k[0] in ids and k[1] in ids]
        return {**self.part([*among, *lines], ids), "start": list(ids)}

    def rows(self):
        """Payments by seat and by payee, as plain tuples (MP, district, office, payee or None, amount)."""
        g = self.pay.assign(p=self.pay.p.fillna("")).groupby(["constituency_id", "m", "d", "o", "p"]).amount.sum().reset_index()
        self.seats, self.payees = defaultdict(list), defaultdict(list)
        for seat, m, d, o, p, v in g.itertuples(index=False):
            self.seats[seat].append((m, d, o, p or None, v))
            if p:
                self.payees[p].append((m, d, o, p, v))
        return self
