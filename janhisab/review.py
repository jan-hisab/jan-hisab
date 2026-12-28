"""Deciding by hand which payees are one.

resolve.py joins two vendor numbers only when it is sure. For the pairs it is not sure about, page() writes one private HTML
page that shows both side by side, those with most money first, with a button for "same" and one for "different". The answers
are lines of two vendor numbers; save() puts them in config/same_payee.json, which every later update follows.

The page has the full names of private people. It is for the person who decides and must not be published.
"""
import json
import re
from pathlib import Path

from . import india
from .db import ROOT

CONFIG = ROOT / "config" / "same_payee.json"
LEAST = 100_000                                   # both must have been paid this much; smaller payees are not named on the site


def pairs(pay, w, maybe) -> list:
    """[[side, side, what they share]], the largest first, by the smaller of the two amounts."""
    pay = pay[pay.amount > 0]
    total = pay.groupby("entity").amount.sum()
    todo = [m for m in maybe if min(total.get(m[0], 0), total.get(m[1], 0)) >= LEAST]
    of = dict(list(pay[pay.entity.isin({e for m in todo for e in m[:2]})].groupby("entity")))
    kind = w.set_index("id").sector.fillna("").str.replace(r"^[\d.]+\s*", "", regex=True)
    seat = (w.drop_duplicates("constituency_id").set_index("constituency_id")[["seat", "state"]]).agg(", ".join, axis=1)

    def most(x, by, n=3):
        return [[str(k), round(v)] for k, v in x.groupby(by).amount.sum().sort_values(ascending=False).head(n).items() if str(k)]

    def side(e):
        x = of[e]
        return {"id": str(e), "names": list(x.vendor_name.value_counts().index[:3]), "numbers": sorted(map(str, x.vendor_id.dropna().unique()))[:5], "paid": round(total[e]),
                "works": int(x.work_id.nunique()), "seats": [[seat.get(k, k), v] for k, v in most(x, "constituency_id")], "offices": most(x, "ia"),
                "kinds": most(x, x.work_id.map(kind).fillna("")), "from": str(x.paid_on.min())[:10], "to": str(x.paid_on.max())[:10]}

    out = []
    for a, b, _, place in sorted(todo, key=lambda m: -min(total[m[0]], total[m[1]])):
        both = sorted(set(of[a].ia.dropna()) & set(of[b].ia.dropna())) if place == "offices" else sorted(set(of[a].district.dropna()) & set(of[b].district.dropna()))
        out.append([side(a), side(b), [place, both[:2]]])
    return out


def page(raw: Path, out: Path) -> int:
    w, pay, _, _, maybe = india.told_apart(raw)
    rows = pairs(pay, w, maybe)
    out.write_text(PAGE.replace("/*ROWS*/", json.dumps(rows, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")), encoding="utf-8")
    return len(rows)


def save(answers: str, config: Path = CONFIG) -> str:
    """Add lines such as "same 3584 9010" and "different 12 34" to the decisions. A later answer replaces an earlier one."""
    d, n = json.loads(config.read_text(encoding="utf-8")), 0
    for what, a, b in re.findall(r"(?im)^\s*(same|different)\s+(\d+)\s+(\d+)\s*$", answers):
        for k in ("same", "different"):
            d[k] = [x for x in d[k] if set(x) != {a, b}]
        d[what.lower()].append(sorted((a, b), key=int))
        n += 1
    line = lambda k: f' "{k}": [' + ", ".join(json.dumps(x) for x in d[k]) + "]"  # noqa: E731
    config.write_text("{\n" + f' "_note": {json.dumps(d["_note"], ensure_ascii=False)},\n' + ",\n".join(map(line, ("same", "different"))) + "\n}\n", encoding="utf-8")
    return f"{n} answers read; {len(d['same'])} pairs are the same, {len(d['different'])} are different."


PAGE = """<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">
<title>Same or different?</title><style>
*{box-sizing:border-box}body{margin:0;font:17px/1.45 system-ui,sans-serif;color:#14263b;background:#f3f6fb}main{max-width:760px;margin:auto;padding:16px 16px 120px}
h1{font-size:24px;margin:4px 0}p{margin:6px 0}.soft{color:#4a5d75;font-size:15px}.two{display:grid;gap:12px;margin:14px 0}@media(min-width:640px){.two{grid-template-columns:1fr 1fr}}
.card{background:#fff;border:1px solid #cfdae8;border-radius:12px;padding:14px}.card h2{font-size:19px;margin:0 0 2px;overflow-wrap:anywhere}.paid{font-size:22px;font-weight:700}
dl{margin:8px 0 0}dt{font-size:14px;color:#4a5d75;margin-top:8px}dd{margin:0;overflow-wrap:anywhere}.hit{background:#fff1c9}
.acts{position:fixed;inset:auto 0 0;background:#fff;border-top:1px solid #cfdae8;padding:10px 16px;display:flex;gap:8px;justify-content:center;flex-wrap:wrap}
button{font:inherit;font-weight:600;min-height:48px;padding:8px 18px;border-radius:24px;border:2px solid #143d66;background:#fff;color:#143d66;cursor:pointer}button.on{background:#143d66;color:#fff}
button.small{border-width:1px;font-weight:400;padding:8px 14px}button:focus-visible,textarea:focus-visible{outline:3px solid #d9480f;outline-offset:2px}textarea{width:100%;height:150px;font:15px monospace;padding:10px;border-radius:8px;border:1px solid #8aa}
</style></head><body><main id="m"></main><div class="acts" id="a"></div><script>
const R=/*ROWS*/;const A={},m=document.getElementById("m"),a=document.getElementById("a");let i=0,end=false;
const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c])),
rs=v=>v>=1e7?"\\u20b9"+(v/1e7).toFixed(1)+" crore":"\\u20b9"+(v/1e5).toFixed(1)+" lakh",key=r=>r[0].id+" "+r[1].id;
try{Object.assign(A,JSON.parse(localStorage.getItem("jh-review")||"{}"))}catch{}
const keep=()=>{try{localStorage.setItem("jh-review",JSON.stringify(A))}catch{}};
i=Math.max(0,R.findIndex(r=>!A[key(r)]));
const lines=()=>R.filter(r=>A[key(r)]).map(r=>A[key(r)]+" "+key(r)).join("\\n");
const list=(xs,other)=>{const o=new Set(other.map(x=>x[0]));return xs.map(([n,v])=>`<div><span class="${o.has(n)?"hit":""}">${esc(n)}</span> <span class="soft">${rs(v)}</span></div>`).join("")};
const side=(s,o)=>`<section class="card"><h2>${s.names.map(esc).join("<br>")}</h2><p class="paid">${rs(s.paid)}</p><p class="soft">${s.works} works \\u00b7 vendor no. ${s.numbers.join(", ")}</p>
<dl><dt>Paid by</dt><dd>${list(s.offices,o.offices)}</dd><dt>Seats</dt><dd>${list(s.seats,o.seats)}</dd><dt>What for</dt><dd>${list(s.kinds,o.kinds)}</dd><dt>When</dt><dd>${s.from} to ${s.to}</dd></dl></section>`;
function draw(){const n=Object.keys(A).length;
if(end){m.innerHTML=`<h1>Your answers: ${n}</h1><p>Copy this text and paste it in the chat with Claude. You can send some now and the rest later.</p><textarea readonly id="t" aria-label="Your answers"></textarea>`;const t=document.getElementById("t");t.value=lines();
a.innerHTML=`<button class="on" data-do="copy">Copy</button><button data-do="back">Go on with the list</button>`;scrollTo(0,0);return}
const r=R[i],w=A[key(r)];
m.innerHTML=`<p class="soft">Pair ${i+1} of ${R.length} \\u00b7 ${n} answered</p><h1>Same or different?</h1><p>${r[2][0]=="offices"?"Both were paid by":"Both worked in the district"} <b>${r[2][1].map(esc).join(", ")||"\\u2013"}</b>.</p>
<p class="soft">${r[2][0]=="offices"?"Of pairs like this, about 1 in 5 is chance.":"Of pairs like this, about 3 in 10 are chance."} What both have is marked yellow. If you cannot tell, skip it.</p><div class="two">${side(r[0],r[1])}${side(r[1],r[0])}</div>`;
a.innerHTML=`<button data-do="same" class="${w=="same"?"on":""}">Same</button><button data-do="different" class="${w=="different"?"on":""}">Different</button><button data-do="skip">Skip</button>
<button class="small" data-do="prev" ${i?"":"disabled"}>Back</button><button class="small" data-do="end">Finish (${n})</button>`;scrollTo(0,0)}
const next=()=>{if(i+1<R.length)i++;else end=true};
a.onclick=async e=>{const d=e.target.closest("button")?.dataset.do;if(!d)return;
if(d=="same"||d=="different"){A[key(R[i])]=d;keep();next()}else if(d=="skip"){delete A[key(R[i])];keep();next()}else if(d=="prev")i--;else if(d=="end")end=true;else if(d=="back")end=false;
else if(d=="copy"){const t=document.getElementById("t");t.select();try{await navigator.clipboard.writeText(t.value)}catch{document.execCommand("copy")}e.target.textContent="Copied";return}draw()};
if(R.length)draw();else m.textContent="Nothing to review.";
</script></body></html>
"""
