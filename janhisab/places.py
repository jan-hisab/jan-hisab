"""Find the block and village of a work from the names written in its record.

eSAKSHI gives no location for a work, but the implementing agency, the payee and the description
usually name one ("CEO Janpad Panchayat Tarana", "GRAM PANCHAYAT KURTI JP PATERA", "gram Lalawadi me
..."). Spellings vary a lot, so names are compared by sound and by typing distance, and only ever
against the official villages of the same district, near the block the record names. If two villages
fit about equally well the work is left unplaced: no place is better than a wrong one."""
from __future__ import annotations

import csv
import gzip
import re
from collections import defaultdict
from functools import lru_cache
from statistics import median

from rapidfuzz import fuzz, process

from .db import ROOT

GAZETTEER = ROOT / "data" / "gazetteer" / "mp_villages.csv.gz"
MIN_SCORE = 86        # accept a name at or above this similarity (0-100)
MARGIN = 4            # and only when the next different village is at least this much worse
BLOCK_SCORE = 80
AREA_KM = 45          # a village further than this from the middle of the named block is a namesake
NEAR_KM = 6           # same-named villages closer than this count as one place

_SOUND = [(r"[^a-z ]", ""), (r"chh", "c"), (r"ch", "c"), (r"ck|q", "k"), (r"ph", "f"), (r"x", "ks"), (r"w", "v"),
          (r"sh", "s"), (r"z", "j"), (r"([kgjtdb])h", r"\1"), (r"ee|ii|ie|y", "i"), (r"oo|ou", "u"), (r"aa", "a"),
          (r"ai|ei|ae", "e"), (r"au|ao", "o"), (r"m(?=[bp])", "n"), (r"(.)\1+", r"\1")]
_KIND = {"kalan": "kalan", "kala": "kalan", "klan": "kalan", "kalaan": "kalan", "khurd": "khurd", "khurda": "khurd",
         "khurad": "khurd", "kurd": "khurd"}


def clean(s) -> str:
    s = re.sub(r"[_\d]+", " ", str(s or "").lower())
    s = re.sub(r"\(.*?\)", " ", s)
    s = re.sub(r"[^a-z ]", " ", s)
    return " ".join(_KIND.get(w, w) for w in s.split())


@lru_cache(maxsize=200_000)
def sound(s: str) -> str:
    """Spelling-independent key for romanised Hindi: Chhindwara, Chindwada -> close keys."""
    s = clean(s)
    for a, b in _SOUND:
        s = re.sub(a, b, s)
    return " ".join(w[:-1] if len(w) > 3 and w.endswith("a") else w for w in s.split())


@lru_cache(maxsize=2_000_000)
def similarity(a: str, b: str) -> float:
    a, b = clean(a), clean(b)
    if not a or not b:
        return 0.0
    if a == b:
        return 100.0
    ka, kb = ({"kalan", "khurd"} & set(x.split()) for x in (a, b))
    if ka and kb and ka != kb:               # X Kalan and X Khurd are two different villages
        return 0.0
    ja, jb = a.replace(" ", ""), b.replace(" ", "")
    sa, sb = sound(a).replace(" ", ""), sound(b).replace(" ", "")
    score = 0.4 * fuzz.ratio(ja, jb) + 0.6 * fuzz.ratio(sa, sb)
    if ka != kb:
        score -= 6
    if min(len(ja), len(jb)) <= 4 and ja != jb:   # one letter changes a short name completely
        score -= 8
    return score


def km(a, b) -> float:
    from math import cos, radians
    return 111.2 * (((a[0] - b[0]) ** 2 + ((a[1] - b[1]) * cos(radians((a[0] + b[0]) / 2))) ** 2) ** 0.5)


# ---------------------------------------------------------------- reading names out of a record

_STOP = set("""me mein mei main mai may ke ka ki kee ko k se sai near nir at in on by of for with and or to the par pr
hetu ward word no jp janpad janapad block tehsil tahsil teh panchayat panchayt panchyat gp gram village dist district jila
zila nirman kary karya work construction samudayik samudaik samudaiyik cc c road rod sadak bhavan bhawan water tanker
tank pani tenkar kharid khareed kshetra vidhansabha tola mohalla wd se tak sarpanch sachiv sec cs account sfc fund samiti
under various rangmanch manch chabutra pulia puliya culvert mandir school shala bus stand yatri pratikshalay""".split())
_GP = re.compile(r"(?:gram|garm|gam)\s*[-.:]?\s*p[a-z]{0,2}n[a-z]*ch?[a-z]*(?:yat|yt|yet|at|iat)\w*|\bgp\b|\bg\s*\.\s*p\b\.?|(?<!janpad )(?<!janapad )(?<!jila )(?<!nagar )\bpanchayat\b", re.I)
_TOWN = re.compile(r"\bnagar\s*(?:p[a-z]*k[a-z]?|p[a-z]*sh?[ai]d|nigam|panch\w*)\b(?:\s*(?:p[a-z]*sh?[ai]d|nigam))?|\bmun[i]?cipal\s+co\w+|\bcmo\b", re.I)
_VILLAGE = re.compile(r"\b(?:gram|village|villege|vill|gaon|gav|gao)\b(?!\s*[-.:]?\s*p[a-z]{0,2}n[a-z]*ch)", re.I)
_BLOCK = re.compile(r"(?:\bjan[a]?[pd][a]?[dtp]\s*(?:p[a-z]{0,2}n[a-z]*ch?[a-z]*)?|\bj\s*\.?\s*p\b\.?|\bblock\b|\bvikas ?khand\b)", re.I)


def _after(rx, text, words=3) -> list[str]:
    """The names that follow each match of rx, longest first."""
    out = []
    for m in rx.finditer(text or ""):
        toks = []
        for w in clean(text[m.end():m.end() + 60]).split():
            if w in _STOP:
                if toks:
                    break
                if w in ("ke", "ka", "me", "gram", "village", "gp"):
                    continue
                break
            toks.append(w)
            if len(toks) == words:
                break
        out += [" ".join(toks[:n]) for n in range(len(toks), 0, -1) if len("".join(toks[:n])) > 2]
    return out


def candidates(title, agency, payee) -> dict:
    """Names a record offers: 'block' and, most specific first, ('village' | 'panchayat', name)."""
    blocks = _after(_BLOCK, agency, 2) + _after(_BLOCK, payee, 2) + _after(_BLOCK, title, 2)
    m = re.match(r"(?i)^\s*(?:ceo|block)\s+(.*)$", str(agency or ""))
    if m:
        blocks.append(m.group(1))
    m = re.match(r"(?i)^\s*(\w+)\s+jp\b", str(agency or ""))
    if m and m.group(1).lower() != "ceo":
        blocks.append(m.group(1))
    places = [("village", n) for n in _after(_VILLAGE, title)]
    places += [("town", n) for s in (agency, payee, title) for n in _after(_TOWN, s, 2)]
    m = re.match(r"(?i)^\s*([a-z]{4,})\s+(?:nagar\s+(?:ke|me|mein|palik\w*|nigam)|ward)\b", str(title or ""))
    if m:                                       # "Ratlam Nagar ke ward no 14 me ..."
        places.append(("town", m.group(1).lower()))
    places += [("panchayat", n) for s in (title, payee, agency) for n in _after(_GP, s)]
    # some panchayats are entered as payees under the village name alone
    p = clean(payee)
    if p and len(p.split()) <= 2 and not (_STOP & set(p.split())) and _BLOCK.search(str(agency or "")):
        places.append(("payee", p))
    return {"blocks": [b for b in blocks if b], "places": places}


# ---------------------------------------------------------------- matching

class Gazetteer:
    def __init__(self, rows, pc_of=None):
        """pc_of: assembly seat id -> Lok Sabha seat id, used to rule out namesakes in other seats."""
        pc_of = pc_of or {}
        self.by_tehsil = defaultdict(list)
        self.towns = defaultdict(list)
        self.tehsils = defaultdict(set)
        for r in rows:
            d = clean(r["district"])
            v = {"village": r["village"], "tehsil": r["tehsil"], "district": r["district"], "id": r["village_id"],
                 "at": (float(r["lat"]), float(r["lon"])) if r.get("lat") else None,
                 "ac": r.get("ac_id") or None, "pc": pc_of.get(r.get("ac_id")), "osm": r.get("source") == "osm" and r.get("kind") != "town"}
            if r.get("kind") == "town":
                self.towns[d].append(v)
                continue
            self.tehsils[d].add(r["tehsil"])
            self.by_tehsil[(d, r["tehsil"])].append(v)
        self._district = {}
        self._centre = {}

    @classmethod
    def load(cls, path=GAZETTEER, pc_of=None):
        with gzip.open(path, "rt", encoding="utf-8") as f:
            return cls(list(csv.DictReader(f)), pc_of)

    def district(self, name) -> str | None:
        if name not in self._district:
            c = clean(name)
            alias = {"hoshangabad": "narmadapuram", "east nimar": "khandwa", "west nimar": "khargone"}.get(c, c)
            best = max(self.tehsils, key=lambda d: similarity(alias, d), default=None)
            self._district[name] = best if best and similarity(alias, best) >= 80 else None
        return self._district[name]

    def tehsil(self, district, names) -> str | None:
        for n in names:
            s = sorted(((similarity(n, b), b) for b in self.tehsils[district]), reverse=True)
            if s and s[0][0] >= BLOCK_SCORE and (len(s) == 1 or s[0][0] - s[1][0] >= MARGIN):
                return s[0][1]
        return None

    def centre(self, district, tehsil):
        """Middle of a tehsil, from its villages with a known position."""
        k = (district, tehsil)
        if k not in self._centre:
            at = [v["at"] for v in self.by_tehsil[k] if v["at"]]
            self._centre[k] = (median(a[0] for a in at), median(a[1] for a in at)) if len(at) >= 5 else None
        return self._centre[k]

    @lru_cache(maxsize=100_000)
    def village(self, district, name, area=None, seat=None):
        """(score, village), or None when nothing fits or several places fit equally well.
        area: the tehsil that shares the name of the block in the record. Blocks and tehsils have
        different borders, so it only helps to choose between namesakes and to reject far-off ones."""
        pool = [v for t in self.tehsils[district] for v in self.by_tehsil[(district, t)]
                if not (seat and v["pc"]) or v["pc"] == seat]
        near = process.extract(sound(name), [sound(v["village"]) for v in pool], scorer=fuzz.ratio, limit=15)
        mid = self.centre(district, area) if area else None
        s = sorted(((similarity(name, pool[i]["village"]), i) for _, _, i in near), reverse=True)
        s = [(sc, pool[i]) for sc, i in s if sc >= MIN_SCORE
             and not (mid and pool[i]["at"] and km(mid, pool[i]["at"]) > AREA_KM)]
        if not s:
            return None
        ties = [(sc, v) for sc, v in s if s[0][0] - sc < MARGIN]
        if len(ties) > 1 and area:
            ties = [x for x in ties if x[1]["tehsil"] == area] or ties
        sc, top = ties[0]
        for _, o in ties[1:]:
            if not (top["at"] and o["at"] and km(top["at"], o["at"]) <= NEAR_KM):
                return None
        return sc, top

    def town(self, district, name):
        s = sorted(((similarity(name, v["village"]), i) for i, v in enumerate(self.towns[district])), reverse=True)
        return (s[0][0], self.towns[district][s[0][1]]) if s and s[0][0] >= MIN_SCORE else None

    def locate(self, district_name, title, agency, payee, seat=None) -> dict | None:
        """{'level': 'village' | 'panchayat' | 'town' | 'block', 'block', 'village', 'tehsil', 'at', 'ac', 'score'}
        or None when the record names no place we can recognise."""
        d = self.district(district_name)
        if not d:
            return None
        c = candidates(title, agency, payee)
        area = self.tehsil(d, c["blocks"])
        for how, name in c["places"]:
            if how == "payee" and not area:
                continue
            hit = self.town(d, name) if how == "town" else self.village(d, name, area, seat)
            if hit and (how != "payee" or hit[0] >= 92):
                sc, v = hit
                return {"level": "panchayat" if how == "payee" else how, "block": area, "tehsil": None if v["osm"] else v["tehsil"],
                        "village": v["village"], "village_id": v["id"], "at": v["at"], "ac": v["ac"], "score": round(sc)}
        return ({"level": "block", "block": area, "tehsil": None, "village": None, "village_id": None, "at": None,
                 "ac": None, "score": None} if area else None)
