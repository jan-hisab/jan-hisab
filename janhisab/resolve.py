"""Who is who: which vendor numbers belong to one firm or one person.

The official record gives every payee a vendor number and a name, and nothing else that tells people apart: no
PAN, no GST number, no address. One firm can have several numbers, and very many people share a name ("Rajendra
Singh" has more than fifty numbers), so a shared name alone proves nothing.

For two numbers with one name this asks: how many unrelated namesakes would we expect in the smallest place both
were paid in (an office, a district, a state, the country)?

    expected namesakes = payees of that kind in the place x how common the name is

A name is as common as its words are, or as it turns out to be in that state, whichever is more. Two numbers are
taken as one payee only when an office paid both and that is very unlikely to be chance ("same"). When it is merely unlikely, the link is
kept as "maybe": it is shown as a hint and never counted, until a person has looked at it (review.py) and written the decision
in config/same_payee.json. Sharing only a district is never enough to join, and a name shared only in a state is not even a hint:
with names dealt out at random there are as many of those. There is one exception: the law lets no two registered companies ("Pvt Ltd", "Limited") have the same name.

One name is often written in several ways, so names are also compared by how they sound: sound() makes "Neelawati Devi" and
"NILAWATI DEVI" one, and "Contruction" and "Constructions". How common such a name is, is then counted by sound as well. People's
names may also stand in another order ("G Durairaj", "DURAIRAJ G"). A name of a person with a letter missing, moved or with another
vowel ("Shakuntla", "Shakuntala") is only ever a "maybe", for "Nirmal" and "Nirmala" are two people; with another consonant
("Ravinder", "Rajinder") it is another name.

decoys() measures the mistakes: names are dealt out again at random inside each state, so that every match is a
coincidence, and the same rules are applied. That is an upper limit: it also counts pairs that really are one payee.
"""
import re
from collections import Counter, defaultdict
from functools import lru_cache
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


def is_firm(name) -> bool:
    return bool(_FIRM.search(re.sub(r"[^a-z ]", " ", str(name).lower())))


_TRADES = ("construction", "enterprise", "trader", "supplier", "electrical", "industry", "associate", "engineering", "infrastructure", "brother", "contractor",
           "hardware", "technology", "agency", "service", "company", "builder", "developer", "computer", "furniture", "material", "solution")
_SHORT = {**dict.fromkeys(("kr", "kmr", "kumr", "kumer", "kuamr"), "kumar"), **dict.fromkeys(("md", "mohd", "mohammad", "mohammed", "muhammad", "mohammd"), "mohamad")}
_TITLES = {"shri", "shree", "sri", "smt", "mr", "mrs", "ms", "sh"}
_LETTERS = (("chh", "ch"), ("ck", "k"), ("ph", "f"), ("sh", "s"), ("w", "v"), ("z", "j"), ("q", "k"), ("aa", "a"), ("ee", "i"), ("oo", "u"), ("ou", "u"), ("ow", "au"),
            ("th", "t"), ("x", "ks"))


@lru_cache(300_000)
def _sound(w) -> str:
    if w in _SHORT or re.fullmatch(r"[ivx]+|.*\d.*|.", w):       # "II" and "III" are two offices
        return _SHORT.get(w, w)
    if len(w) >= 5:
        one = re.sub(r"s$", "", re.sub(r"ies$", "y", w))
        best = max(_TRADES, key=lambda t: fuzz.ratio(one, t))
        if one[0] == best[0] and fuzz.ratio(one, best) >= (84 if len(one) >= 7 else 92):
            return best
    for a, b in _LETTERS:
        w = w.replace(a, b)
    w = re.sub(r"(.)\1+", r"\1", re.sub(r"c(?!h)", "k", w))
    return re.sub(r"ay|ey|ai", "e", re.sub(r"(?<=.)y$", "i", w))


def sound(name) -> str:
    """A name (small letters, no signs) as it sounds, so that the ways of writing one name agree."""
    w = re.sub(r"^m s (?=\S)", "", name).split()
    return " ".join(_sound(x) for x in [x for x in w if x not in _TITLES] or w)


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


def _body(name) -> str:
    """A public body's name with its office words spelt right ("Panchyat"). The name of the place must agree to the letter."""
    fix = lambda w: next((c for c in ("panchayat", "committee") if len(w) > 6 and w[0] == c[0] and fuzz.ratio(w, c) >= 84), {"garam": "gram"}.get(w, w))  # noqa: E731
    return " ".join(map(fix, name.split()))


def _other_spelling(v):
    """(a, b, sure) for two numbers paid by one office under names spelt differently. v: with the column sound."""
    rows, at = v.to_dict("index"), defaultdict(lambda: defaultdict(set))
    for i, r in rows.items():
        t = r["sound"].split()
        if len(r["sound"].replace(" ", "")) < 4:
            continue
        keys = [("same", r["sound"].replace(" ", ""))]
        if not r["firm"] and len(t) > 1:
            keys += [("order", " ".join(sorted(t)))] + [("but one", j, len(t), " ".join(t[:j] + t[j + 1:])) for j in range(len(t)) if len(t[j]) >= 5]
        for o in r["offices"]:
            for k in keys:
                at[o][r["firm"], *k].add(i)
    sure, perhaps = set(), set()
    for groups_ in at.values():
        for k, ids in groups_.items():
            for a, b in combinations(sorted(ids), 2) if len(ids) > 1 else ():
                x, y = rows[a], rows[b]
                if x["name"].replace(" ", "") == y["name"].replace(" ", ""):
                    continue
                if k[1] != "but one":
                    sure.add((a, b))
                elif _slip(x["sound"].split()[k[2]], y["sound"].split()[k[2]]):
                    perhaps.add((a, b))
    yield from ((a, b, True) for a, b in sorted(sure))
    yield from ((a, b, False) for a, b in sorted(perhaps - sure))


def _slip(s, t) -> bool:
    """One letter missing or moved, or another vowel. "Kumar" and "Kumari" are a man and a woman."""
    if s == t or {s, t} == {"kumar", "kumari"} or s[0] != t[0] or max(len(s), len(t)) < 6 or OSA.distance(s, t, score_cutoff=1) > 1:
        return False
    odd = [c for c in zip(s, t) if c[0] != c[1]]
    return len(s) != len(t) or len(odd) == 2 or set(odd[0]) <= set("aeiou")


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
        elif e <= MAYBE and place in ("offices", "districts"):
            maybe.append((a, b, e, place))
    v = v.assign(sound=v.name.map(sound))
    names, done = Names(v.assign(name=v.sound)), {frozenset(m[:2]) for m in same + maybe}
    for a, b, sure in _other_spelling(v):
        x, y = rows[a], rows[b]
        if frozenset((a, b)) in done:
            continue
        e = max(names.expected(n, x["firm"], x, y)[0] for n in {v.sound[a], v.sound[b]})
        if e <= MAYBE:
            (same if sure and e <= SAME else maybe).append((a, b, e, "offices"))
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


def entities(pay: pd.DataFrame, kinds: dict, name_of, office_of, village, reviewed=None) -> tuple[pd.Series, list]:
    """(the payee of every payment, pairs of payees that may be one). pay needs vendor_id, vendor_name, ia, district, state.

    reviewed: {"same": pairs of numbers, "different": pairs of numbers}, decided by a person; they go before the rules.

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
    v["firm"] = [is_firm(r) or any(w in _TRADES for w in sound(n).split()) for r, n in zip(v.raw, v.name)]
    same, maybe = match(v[~v.public & (v.name != "")])
    wide, first = re.compile(r"(?i)\b(?:corp\w*|nigam|board|authority|ltd|limited|agenc\w*)\b"), {}
    for i, r in v[v.public].iterrows():
        for place in (r.states if wide.search(r.raw) and not re.search(village, r.raw) else r.districts):
            j = first.setdefault((_body(r["name"]), place), i)
            if j != i:
                same.append((j, i, 0.0, "public body"))
    reviewed = reviewed or {}
    apart = {frozenset(map(str, x)) for x in reviewed.get("different", ())}
    same = [x for x in same if frozenset(map(str, x[:2])) not in apart]
    same += [(a, b, 0.0, "reviewed") for a, b in (map(str, x) for x in reviewed.get("same", ())) if a in v.index and b in v.index]
    at = groups(v.index, same)
    apart = {frozenset(at.get(i, i) for i in x) for x in apart}
    pairs = {tuple(sorted((at[a], at[b]))): (e, place) for a, b, e, place in sorted(maybe, key=lambda m: -m[2]) if at[a] != at[b] and {at[a], at[b]} not in apart}
    return number.map(at), [(*k, e, place) for k, (e, place) in pairs.items()]
