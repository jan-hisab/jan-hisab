"""Private people are shown by their initials; firms and public bodies in full.

The record does not say which payee is a person, so the name has to tell. A name is a firm or a body when it has a word
that people's names do not have ("Traders", "Samiti", "Council"), also when it is misspelt ("Contruction", "Treders"), or
when it is in config/firm_names.json, a short list of guesses by an AI assistant that nobody has checked. Every other name is taken for a person: a firm shown as
initials can write to us, a person named in full cannot be un-named. "M/s Ramesh Patel" and "Ramesh Patel, contractor" are
people for this purpose, for the name is still theirs. So is a name inside another: "President Ramesh Patel, Village
Council" keeps the council, and "Patel Traders prop Ramesh Patel" keeps the firm.
"""
import csv
import gzip
import json
import re
from collections import Counter
from functools import lru_cache
from pathlib import Path

from rapidfuzz import fuzz

ROOT = Path(__file__).resolve().parents[1]
# titles and trades that go with a person's own name; they do not make it a firm
_TITLE = {"mr", "mrs", "ms", "m", "s", "shri", "shree", "sri", "smt", "sh", "er", "dr", "md", "mohd", "contractor", "thekedar", "thekadar", "je", "ae", "jr", "so", "do", "wo", "co", "mesars", "messrs"}
_BODY = re.compile(r"^(?:construct\w*|const|constn|constr|enterp\w*|interp\w*|entp|trad\w*|tredar\w*|soc[aei]+t[aeiy]+|tarding|sfc|mulbhoot|yojna|yojana|budget|workshop|educare|associy\w*|hardw\w*|sis+hu|shishu|bilding|materiyal|treders?|teaders|tradres|compan\w*|suppl\w*|agenc\w*|agency|pvt|ltd|private|limited|electric\w*|electro\w*|engineering|engineers|engg|works?|"
                   r"associat\w*|industr\w*|infra\w*|buil[dt]\w*|bulders|servic\w*|solution\w*|contractors|contracts?|contracting|stores?|sales|systems?|tech|\w*techn\w*|techon\w*|\w+tech|hitech|infosys\w*|\w+systems?|\w*systemes|micro\w*|power|solar\w*|international|corporation|corp|"
                   r"brothers|bros|sons|groups?|projects?|samit(?:[iy]|tee|hi$|ty)\w*|smiti|society|societies|soc|trust|schools?|college|vidyala\w*|vidhyala\w*|vidya?p\w*|mahavid\w*|vidhaly|siksha\w*|sikshan|\w*mahasangh|sangh|sangham?|sangam|sanghatan\w*|develop\w*|steel\w*|furnitures?|furnishing\w*|hardwares?|"
                   r"computers?|computech|sports?|creations?|udyog\w*|udhyog\w*|udhog|uddyog|udyoga|nirman|energy|energies|labou?r\w*|co-?op\w*|coop|sah[ak]+[ak]?ri|\w*sahakar\w*|\w+construction\w*|\w+company|\w+industries\w*|\w*majoor\w*|\w+majur\w*|\w+groups|\w+solutions|inc|incorporation|committee|foundation|materials?|cements?|concretes?|bricks?|\w*motors?|\w+corp|auto\w*|"
                   r"books?|digitals?|media|lights?|lightings?|equipments?|fabricat\w*|febricat\w*|jv|llp|india|marketing|products?|production\w*|cent(?:er|re)s?|house|exports?|imports?|impex|fitness|vehicles?|crushers?|tractors?|jcb|transports?|transporters?|"
                   r"earth\w*|movers?|tiles?|tyles?|pavers?|paver|paving|interlock\w*|pipes?|factory|bko|bricks|kilns?|bhatta|sansth\w*|santha|sanstan\w*|majur|mazur|mazdoor|kamgar|karmika|mandir|masjid|church|gurudwara|math|matha|temple|maryadit|mary?adit|"
                   r"ventures?|academy|institut\w*|krishi|kisan|kendra|kendram?|communications?|network\w*|netsol|softwares?|organics?|fertili[sz]ers?|agro|agri\w*|farms?|nursery|seeds?|dairy|foods?|hotels?|prakashan\w*|publish\w*|publication\w*|pustak\w*|pathipagam|press|printers?|printing|"
                   r"distribut\w*|visions?|dealers?|manufact\w*|mfg|mines|minerals?|mining|stones?|granites?|marbles?|sand|glass|glasses|paints?|timbers?|wood\w*|ply\w*|metals?|iron|alloys?|casting\w*|crafts?|arts?|decor\w*|interiors?|designs?|designers?|architect\w*|consult\w*|"
                   r"bore ?wells?|borewells?|wells?|drill\w*|drillers|pumps?|irrigation|water|waters?|aqua\w*|jal|plants?|gas|gaz|petrol\w*|oils?|fuels?|filling|insulations?|insulators?|cables?|wires?|switchgear\w*|batter(?:y|ies)|electronics?|telecom\w*|tele\w*|instruments?|scientific|surgicals?|medicals?|"
                   r"pharma\w*|hospitals?|health\w*|nursing|clinic|laborator\w*|labs?|diagnost\w*|ambulances?|limbs|coach\w*|bodies|body|cycles?|cars?|cabs?|travels?|tours?|entertainment\w*|studios?|events?|tent|sound|music\w*|toys?|play\w*|gym\w*|garments?|textiles?|handloom\w*|khadi|"
                   r"management|managers?|finance|financ\w*|accounts?|funds?|bank|general|national|global|world|universal|union|federation|council|councils?|committe\w*|commity|comm?itte|president|chairman|secretary|treasurer|officers?|offices?|director\w*|commissioner|tahasildar|tahsildar|tehsildar|sarpanch|"
                   r"headmaster|headmistress|principal|warden|superintend\w*|incharge|engineer|assistant|asst|junior|executive|deputy|division\w*|sub-?division\w*|circle|depart?ment\w*|dept|deptt|ministry|govt|government|state|district|dist|block|zilla|zp|\w*pan?m?cha?y?[ae]y?t\w*|samaj|cmo|ceo|gp|gram|grama|village|villages|"
                   r"nagar palika|palika|parishad\w*|municipal\w*|mandal(?:i|am)|sabha|vidhansabha|vidhan|bidhansabha|bidhanshabha|bidhan\w*abha|ksh[ae]tra|abhiyanta|sahayak|sachiv|karyalay\w*|karya|vibhag|yojana|vikas samiti|seva|sewa|shiksha|shikshan|shishu|bal|bhavan|bhawan|kalyan mandal|mahila mandal|yuva|yuvak|club|clubs|"
                   r"dorbar|durbar|shnong|yma|vlc|vdc|vec|smc|chwc|hwc|mssm|mkss|sgp|vtda|scl|jvvnl|avvnl|jdvvnl|puvvnl|mvvnl|dvvnl|pvvnl|\w*vvnl|\w*vnl|discom|tangedco|aptransco|bescom|hescom|gescom|kseb\w*|kudcem\w*|cspdcl|\w+pdcl|nrep|laeo\w*|reo|pwd|phed?|rwd|rwss|eesl|alimco|nsic|pratishthan|pratisthan|parivar|ashram\w*|"
                   r"road|roads|walls?|bndry|boundary|halls?|rooms?|building|culverts?|bridge|drain\w*|sheds?|toilets?|community|anganwadi|school|primary|high|higher|secondary|model|public|local|area|near|from|for|to|at|of|the|under|scheme|mplads?|mp lads|restoration|repairs?|renovation|extension|"
                   r"operators?|operation\w*|logistic\w*|security|safety|fire|signs?|signage\w*|advertis\w*|ads|brand\w*|promot\w*|combines?|combined|syndicate|consortium|alliance|partners?|partnership|firm|firms|unit|units|branch|depot|mart|bazaar|bazar|emporium|shop\w*|palace|point|zone|hub|link|links|line|lines|"
                   r"interprises|constraction\w*|construtions?|constrution\w*|contruction\w*|consructions?|solutions|spectacular|total|super|modern|commercial|appliances?|makers?|dimensions?|\w*design|shelters?|ceramics?|potter\w*|beverages?|warehouse|scaffold\w*|powerlines?|nursary|railways?|registrar|rto|bdo\w*|tdo|tpo|xen|edd\w*|div|pspcl|bsnl|tnstc|sidco|ups|lcs|lccs|colony|pawl|team|concern|controls?|deals|cash|heights|imaging|supporters|furnishers?|royal\w*|classic|perfect|quality|precision|innovat\w*|dynamics?|elite|prime|star|chemicals?|polymers?|plastics?|rubber|fibers?|fibres?|frp|rcc|pcc|upvc|pvc|led|cctv)$")
# words of firms and bodies that are people's names too: they count only when nothing else in the name looks like a person
_WEAK = re.compile(r"^(?:bal|bhawan|bhavan|kisan|jal|math|gram|star|prime|super|seva|sewa|high|arts?|royal|link|point|palace|classic|elite|model|total|iron|sand|and|mandir|church|temple|khadi|general|wood\w*)$")
# next to these stands the name of whoever holds the post or did the work
_POST = re.compile(r"^(?:president|preident|chairman|secretary|sachiv|treasurer|sarpanch|incharge|vlc|sgp|chwc|hwc|care|je|ae|junior|engineer|overseer)$")
# misspelt words of trade: long enough that no person's name comes this near
# "Patel Traders Suresh Patel": after such a word, people's names are the owner's
_TRADE = re.compile(r"^(?:enter?p\w*|trad\w*|con\w*tions?|suppl\w*|agenc\w*|compan\w*|power|electric\w*|hardware)$")
_NEAR = ("construction", "constructions", "enterprises", "enterprise", "supplier", "suppliers", "associates", "fabrication", "fabricators", "engineering", "industries", "electricals", "electronics", "manufacturer", "furniture", "infrastructure", "services", "technologies")
OFFICE = "office"             # for shown(): an office, often of a school or temple that has a person's name
_OWNER = re.compile(r"(?i)^(.*?\S)[\s,(-]+(prop(?:rietor|rieter)?|pro|owner)\b[\s.:-]*(\S.*)$")


def plain(name) -> str:
    return " ".join(re.sub(r"[^\w]+", " ", str(name).lower().replace("&", " and ")).split())


def _known() -> frozenset:
    return frozenset(plain(n) for n in json.loads((ROOT / "config" / "firm_names.json").read_text(encoding="utf-8"))["names"])


@lru_cache(1)
def _villages() -> frozenset:
    """Villages of Madhya Pradesh. Village bodies are often paid under the bare name of the village."""
    with gzip.open(ROOT / "data" / "gazetteer" / "mp_villages.csv.gz", "rt", encoding="utf-8") as f:
        return frozenset(plain(r["village"]) for r in csv.DictReader(f))


def _contractor(w) -> bool:
    return len(w) > 8 and not w.endswith("s") and fuzz.ratio(w, "contractor") >= 88


@lru_cache(200_000)
def _strong(w) -> bool:
    """A word of firms and bodies."""
    return bool(_BODY.match(w)) or len(w) > 7 and not _contractor(w) and max(fuzz.ratio(w, n) for n in _NEAR) >= 84


def initials(name) -> str:
    """'Shri RAMESH K. Patel (contractor)' -> 'R K P'."""
    s = re.sub(r"(?i)\b(?:[sdw]\s*/\s*o|son of|wife of|daughter of)\b", " ", re.sub(r"(?i)^\s*m\s*/\s*s\b", " ", str(name)))
    words = [w for w in plain(s).split() if len(w) == 1 or not (w in _TITLE or w == "and" or _contractor(w))]
    return " ".join(w[0].upper() for w in words) or plain(name)[:1].upper()


class People:
    """Tells people from firms. names: every payee's name, from which it learns which words are common in people's names."""

    def __init__(self, names=()):
        self.known, self.common, self._is = _known(), frozenset(), {}
        n = Counter(w for name in {plain(x) for x in names if x} if self.is_person(name) for w in set(name.split()))
        self.common, self._is = frozenset(w for w, c in n.items() if c >= 4 and len(w) > 2 and w not in _TITLE), {}

    def is_person(self, name) -> bool:
        if name not in self._is:
            self._is[name] = self._person(str(name))
        return self._is[name]

    def _person(self, name) -> bool:
        words = plain(re.sub(r"(?i)\b(?:son|wife|daughter) of\b", " ", name)).split()
        if not words or " ".join(words) in self.known or " ".join(w for w in words if w not in _TITLE) in self.known:
            return False
        if any(_strong(w) and not _WEAK.match(w) for w in words) or re.search(r"\bm (?:s s m|k s s)\b|\band (?:sons?|com?|brothers?)\b", " ".join(words)):
            return False
        if any(_WEAK.match(w) for w in words) and not any(w in self.common and not _WEAK.match(w) for w in words):
            return False
        place = " ".join(words[:-1] if len(words) > 1 and words[-1] in ("b", "ns", "hp") else words)
        if len(place) > 3 and place in _villages() and not any(w in self.common for w in words):
            return False
        if words[0] in ("vc", "cn", "cc", "aen", "ee") or words[0] in ("je", "ae") and len(words) == 2 or words[-1] == "co" and not re.search(r"(?i)c\s*/\s*o", name):
            return False
        if any(re.search(r"\d", w) for w in words) and not any(w.rstrip("0123456789") in self.common for w in words):
            return False
        if len(words) == 1 and len(words[0]) <= 5 and not re.search(r"[aeiouy]", words[0]):              # letters only: "RCS"
            return False
        return not any(len(a) > 2 and len(b) > 2 and a not in self.common and _BODY.match(a + b) for a, b in zip(words, words[1:]))         # "enter prises"

    def shown(self, name, public=False):
        """The name as the site may write it. public: known to be a body of the state."""
        name = " ".join(re.sub(r"\[[^\]]*removed\]", " ", str(name or "")).split())         # what redact.py left behind
        if not name:
            return ""
        if (m := _OWNER.match(name)) and (m[2].lower() != "pro" or self.is_person(m[3])):                              # the owner of a firm is a person too
            firm, owner = m[1], m[3]
            if not self.is_person(owner):
                return f"{self.shown(firm)} {m[2].lower()} {self.shown(owner)}"
            own = set(plain(firm).split()) & set(plain(owner).split()) and self.is_person(firm)
            return f"{initials(firm) if own else firm} {m[2].lower()} {initials(owner)}"
        if self.is_person(name):
            words = plain(name).split()
            return name if public and not (len(words) > 1 and words[0] not in ("vikas", "nagar") and all(w in self.common for w in words)) else initials(name)
        parts = name.split()
        trade = max((i for i, w in enumerate(parts) if i and _TRADE.match(plain(w))), default=len(parts))
        after = [plain(w) for w in parts[trade + 1:]]
        if not public and sum(w in self.common for w in after) > 1 and all((w in self.common or len(w) == 1) and w != "nagar" for w in after):
            return " ".join(parts[:trade + 1] + [w[0].upper() for w in after])
        return name if public is OFFICE or not any(_POST.match(w) for w in plain(name).split()) else self._inside(name)

    def _inside(self, name) -> str:
        """Two or more words in a row that are common in people's names, in the name of a post, are its holder."""
        parts, out, run = name.split(), [], []
        for w in [*parts, ""]:
            p = plain(w)
            if p and (p in self.common or len(p) == 1) and not _POST.match(p) and not _strong(p):
                run.append(w)
                continue
            person = len(run) > 1 and any(plain(x) in self.common for x in run)
            out += [x[0].upper() for x in run] if person else run
            run = []
            out += [w] if w else []
        return " ".join(out)
