"""Who is who: which vendor numbers belong to one firm or one person.

The official record gives every payee a vendor number and a name, and nothing else that tells people apart: no
PAN, no GST number, no address. One firm can have several numbers, and very many people share a name ("Rajendra
Singh" has more than fifty numbers), so a shared name alone proves nothing.

For two numbers with one name this asks: how many unrelated namesakes would we expect in the smallest place both
were paid in (an office, a district, a state, the country)?

    expected namesakes = payees of that kind in the place x how common the name is

A name is as common as its words are, or as it turns out to be in that state, whichever is more. Two numbers are
taken as one payee only when an office paid both and that is very unlikely to be chance ("same"). When it is merely unlikely, the link is
kept as "maybe": it can be shown as a question, and is never counted. Sharing only a district or a state is never enough, with
one exception: the law lets no two registered companies ("Pvt Ltd", "Limited") have the same name.

decoys() measures the mistakes: names are dealt out again at random inside each state, so that every match is a
coincidence, and the same rules are applied. That is an upper limit: it also counts pairs that really are one payee.
"""
import re
from collections import Counter, defaultdict
from itertools import combinations

import numpy as np
import pandas as pd
from rapidfuzz import fuzz
from rapidfuzz.distance import OSA

SAME = .002                                       # expected namesakes in a shared office at most this many: one payee
MAYBE = .05                                       # at most this many: worth a question
_COMPANY = re.compile(r"(?i)\b(?:ltd|limited|llp)\b")
_SOCIETY = re.compile(r"(?i)\b(?:society|co[ -]?op\w*|sahakar\w*|sanstha|sangh)\b")          # "Ltd" too, but their names repeat

_FIRM = re.compile(r"\b(?:construct\w*|enterpri\w*|trad\w*|compan\w*|co|suppl\w*|agenc\w*|pvt|ltd|private|limited|electr\w*|engineer\w*|works?|associat\w*|"
                   r"industr\w*|infra\w*|build\w*|servic\w*|solution\w*|contract\w*|stores?|sales|system\w*|tech\w*|power|solar|international|corporation|"
                   r"brothers|bros|sons|group|project\w*|samit\w*|society|trust|school|college|vidyala\w*|sangh\w*|develop\w*|steel\w*|furniture\w*|hardware|"
                   r"computer\w*|sports?|creation\w*|udyog\w*|nirman|energy|labou?r|cooperative|sahakar\w*|committee|foundation|material\w*|cement|brick\w*|"
                   r"motors?|auto\w*|books?|digital|media|light\w*|equipment\w*|fabricat\w*|jv|llp|india|marketing|products?|cent(?:er|re)|house|export\w*|"
                   r"fitness|vehicles?|crusher\w*|tractors?|jcb|transport\w*|earth\s?movers?)\b")
_OWNER = re.compile(r"(?i)\b(?:prop(?:rietor|rieter)?|owner)\b[\s.:-]*(?:(?:shri|smt|mr|mrs|ms)\b\.?\s*)?(.+)$")


def is_firm(name) -> bool:
    return bool(_FIRM.search(re.sub(r"[^a-z ]", " ", str(name).lower())))


def owner(name) -> str | None:
    """'Sourav Traders prop Sourav Panda' -> 'Sourav Panda': the person the record itself names behind a firm."""
    m = _OWNER.search(str(name))
    return m.group(1).strip(" .)") if m and len(m.group(1).split()) >= 2 else None


class Names:
    """How many unrelated payees with a certain name to expect in a place."""

    def __init__(self, v: pd.DataFrame):
        self.count = {f: len(g) for f, g in v.groupby("firm")}
        self.word = {f: Counter(t for n in g.name for t in set(n.split())) for f, g in v.groupby("firm")}
        self.state = Counter((s, f) for f, ss in zip(v.firm, v.states) for s in ss)
        self.used = Counter((s, f, n) for f, ss, n in zip(v.firm, v.states, v.name) for s in ss)
        self.everywhere = Counter(zip(v.firm, v.name))
        self.place = Counter((k, x, f) for k in ("offices", "districts", "states") for f, xs in zip(v.firm, v[k]) for x in xs)

    def expected(self, name, firm, a, b) -> tuple[float, str]:
        """(expected namesakes, smallest place shared) for two payees given as rows with offices, districts and states."""
        total = self.count[firm]
        share = float(np.prod([self.word[firm][t] / total for t in set(name.split())]))
        for kind in ("offices", "districts", "states"):
            both = a[kind] & b[kind]
            if both:
                n = min(self.place[kind, x, firm] for x in both)
                near = [(self.used[s, firm, name] - 2) / self.state[s, firm] for s in a["states"] & b["states"]] or [0]
                return n * max(share, *near), kind
        return total * max(share, (self.everywhere[firm, name] - 2) / total), "country"


def _pairs(v):
    """Pairs of numbers that could be one payee: one name, or for firms of one office a name spelt almost the same."""
    rows = v.to_dict("index")
    by_name = defaultdict(list)
    for i, r in rows.items():
        if len(r["name"].replace(" ", "")) > 3:
            by_name[r["firm"], r["name"].replace(" ", "")].append(i)
    for ids in by_name.values():
        yield from combinations(ids, 2)
    by_office = defaultdict(set)
    for i, r in rows.items():
        if r["firm"] and len(r["name"]) >= 10:
            for o in r["offices"]:
                by_office[o].add(i)
    seen = set()
    for ids in by_office.values():
        for a, b in combinations(sorted(ids), 2):
            x, y = rows[a]["name"], rows[b]["name"]
            if (a, b) not in seen and x != y and abs(len(x) - len(y)) <= 1 and x[0] == y[0] and OSA.distance(x, y, score_cutoff=1) <= 1:
                seen.add((a, b))
                s, t = x.split(), y.split()
                # the words that differ must be long: "Ram" and "Rama" are two names, "Constructon" is a slip. Numbers must agree
                odd = set(s) ^ set(t)
                if re.sub(r"\D", "", x) == re.sub(r"\D", "", y) and len(s) == len(t) and all(len(z) >= 7 for z in odd):
                    yield a, b


def match(v: pd.DataFrame) -> tuple[list, list]:
    """(pairs that are one payee, pairs that may be), each pair as (number, number, expected namesakes, place).
    v: one row for each vendor number with raw (the name as written), name, firm, offices, districts, states (sets)."""
    names, rows, same, maybe = Names(v), v.to_dict("index"), [], []
    for a, b in _pairs(v):
        x, y = rows[a], rows[b]
        e, place = max(names.expected(n, x["firm"], x, y) for n in {x["name"], y["name"]})
        if x["name"] == y["name"] and _COMPANY.search(x["raw"]) and _COMPANY.search(y["raw"]) and not _SOCIETY.search(x["raw"]) and len(x["name"].split()) > 1:
            same.append((a, b, 0.0, "registered name"))
        elif place == "offices" and e <= SAME:
            same.append((a, b, e, place))
        elif e <= MAYBE and place != "country":
            maybe.append((a, b, e, place))
    return same, maybe


def same_person(a, b) -> bool:
    """Two spellings of one MP. Only for names of one seat, where the choice is between a handful of people."""
    clean = lambda s: re.sub(r"[^a-z ]", " ", re.sub(r"(?i)\b(?:dr|adv|advocate|prof|capt|col|gen|shri|smt|sri|kumari)\b\.?", " ", str(s).lower()))  # noqa: E731
    a, b = (" ".join(clean(x).split()) for x in (a, b))
    return bool(a) and (a.replace(" ", "") == b.replace(" ", "") or fuzz.token_sort_ratio(a, b) >= 92)


def groups(ids, pairs) -> dict:
    """number -> the number that stands for its payee."""
    up = {i: i for i in ids}

    def top(a):
        while up[a] != a:
            up[a] = up[up[a]]
            a = up[a]
        return a
    for a, b, *_ in pairs:
        up[top(b)] = top(a)
    return {i: top(i) for i in ids}


def decoys(v: pd.DataFrame, seed=1) -> pd.DataFrame:
    """The same payees with the names dealt out again among firms, and among people, of each state."""
    rng, v = np.random.default_rng(seed), v.copy()
    home = v.states.map(lambda s: min(s) if s else "")
    for _, at in v.groupby([home, v.firm]).indices.items():
        v.iloc[at, v.columns.get_loc("name")] = v.name.to_numpy()[rng.permutation(at)]
    return v


def entities(pay: pd.DataFrame, kinds: dict, name_of, office_of, village) -> tuple[pd.Series, list]:
    """(the payee of every payment, pairs of payees that may be one). pay needs vendor_id, vendor_name, ia, district, state.

    Public bodies are simpler: a name is an office. One name in one district is one body; a corporation or a board
    is one body in its whole state, except in villages, where every state has many of one name.
    """
    known = pay[pay.vendor_name.notna()]
    number = pay.vendor_id.where(pay.vendor_id.notna(), "n:" + pay.vendor_name.fillna("")).where(pay.vendor_name.notna())
    names, offices = {n: name_of(n) for n in known.vendor_name.unique()}, {n: office_of(n) for n in pay.ia.dropna().unique()}
    x = pd.DataFrame({"number": number, "raw": pay.vendor_name, "state": pay.state, "district": list(zip(pay.state, pay.district.fillna(""))),
                      "office": list(zip(pay.state, pay.ia.map(offices).fillna("")))})[pay.vendor_name.notna()]
    sets = {k: x.drop_duplicates(["number", c]).groupby("number")[c].agg(frozenset) for k, c in (("offices", "office"), ("districts", "district"), ("states", "state"))}
    v = pd.DataFrame({"raw": x.drop_duplicates("number").set_index("number").raw, **sets})
    v["name"], v["public"] = v.raw.map(names), v.raw.map(kinds) != "other"
    v["firm"] = v.raw.map(is_firm)
    same, maybe = match(v[~v.public & (v.name != "")])
    wide, first = re.compile(r"(?i)\b(?:corp\w*|nigam|board|authority|ltd|limited|agenc\w*)\b"), {}
    for i, r in v[v.public].iterrows():
        for place in (r.states if wide.search(r.raw) and not re.search(village, r.raw) else r.districts):
            j = first.setdefault((r["name"], place), i)
            if j != i:
                same.append((j, i, 0.0, "public body"))
    at = groups(v.index, same)
    pairs = {tuple(sorted((at[a], at[b]))): (e, place) for a, b, e, place in sorted(maybe, key=lambda m: -m[2]) if at[a] != at[b]}
    return number.map(at), [(*k, e, place) for k, (e, place) in pairs.items()]
