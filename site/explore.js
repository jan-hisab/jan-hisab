// Jan Hisab explorer: follow payments down to a single work.
// Four views (flow, network, village map, every work) and the list below them share one filter, so
// clicking anything narrows everything. Uses the helpers in app.js; d3-force only lays out the network.
"use strict";

Object.assign(T.en, {
  villageTitle: "Find your village or town", villagePh: "Type a village name, e.g. Sathori",
  villageNote: "Villages are read from the works' own descriptions, so spelling mistakes are fine.", noVillage: "No work found for that name. The record may not name the village.",
  flowTitle: "Follow the money", flowSub: "Every rupee paid from MP funds, from the kind of work to who was paid. Click any block to follow only that money.",
  vFlow: "Money flow", vNet: "Network", vMap: "Village map", vAll: "Every work",
  startFrom: "Start from", byType: "Type of work", bySeat: "Lok Sabha seat", byTerm: "Lok Sabha term", byTehsil: "Tehsil", byDistrict: "District",
  colAgency: "Carried out by", colPayee: "Paid to", colStage: "The work today",
  kinds: { corp: "State corporations", local: "Panchayats and municipalities", dept: "Government departments", other: "Businesses, societies, individuals" },
  kindNote: "Sorted by the words in each name, by us, not by the government. Names we could not place are in the last group.",
  stages: { done: "Marked complete", full: "Paid in full, not marked complete", part: "Partly paid", none: "Sanctioned, nothing paid", rec: "Recommended, not sanctioned" },
  others: "All others", small: "Small payees (under ₹1 lakh each)", pause: "Pause motion", play: "Play motion", dots: "Dots show direction, not timing.",
  clear: "Clear all", showing: "Showing", everything: "Everything. Click any part of a chart to narrow down.", paymentsN: "payments", ofTotal: "of all payments",
  netState: "A line means a payment is on record between a seat's MP fund and a payee. It does not show any other relationship. Payees are told apart by eSAKSHI's vendor id.",
  netSeat: "Squares are the agencies that carried out works, circles are who they paid. A line means a payment is on record and nothing more.",
  oneCorp: "Show each state corporation as one", minPaid: "Payees paid at least", seatsN: "seats", seatN: "seat", names: "names in the record",
  pickNode: "Hover to see connections. Click a payee for its seats, or a seat to open it.", covers: "The payees shown cover", ofMoney: "of the money paid.",
  payee: "Payee", kind: "Kind", total: "Total", seatsCol: "Seats", biggest: "largest shown",
  mapNote: "Each circle is a village or town, sized by money sanctioned. Positions: © OpenStreetMap contributors.",
  placed: "placed at a village or town", blockOnly: "name only a block", unplaced: "name no place we could recognise", unplacedBtn: "See works with no place named",
  allNote: "Each box is one work, sized by money sanctioned. Click one for its full history.", noSanc: "Works not yet sanctioned are in the list below.",
  list: "Works", search: "Search works, villages, agencies…", sort: "Sort", sBig: "Largest first", sNew: "Newest first", sOld: "Oldest first", csv: "Download (CSV)", more: "Show more", nothing: "No works match these filters.",
  place: "Place", tehsil: "tehsil", block: "block", approx: "matched by name", noPlace: "Place not identified",
  hist: "History", hRec: "Recommended by the MP", hSanc: "Sanctioned by the district", hPaid: "Paid to", hDone: "Marked complete", hNotDone: "Not marked complete yet", hNotSanc: "Not sanctioned yet", hNoPay: "No payment recorded yet",
  daysAfter: "days later", ofSanc2: "of the sanctioned amount paid", agency: "Carried out by", district2: "District", term: "Term", workId: "Work ID", copy: "Copy link", copied: "Copied", close: "Close",
  checkIt: "To check it on eSAKSHI, choose Madhya Pradesh and this MP, then search for the work ID.", allPayee: "All payments to this payee here", flaggedOnly2: "Only works in a flag", inFlags: "This work is part of", byAc: "Only works we could place in this assembly seat are shown.",
});
Object.assign(T.hi, {
  villageTitle: "अपना गाँव या शहर खोजें", villagePh: "गाँव का नाम अंग्रेज़ी में लिखें, जैसे Sathori",
  villageNote: "गाँव के नाम कार्यों के विवरण से पढ़े गए हैं, इसलिए वर्तनी की ग़लती चलेगी।", noVillage: "इस नाम का कोई कार्य नहीं मिला। हो सकता है रिकॉर्ड में गाँव का नाम न हो।",
  flowTitle: "पैसे का रास्ता देखें", flowSub: "सांसद निधि से हुआ हर भुगतान: किस काम के लिए, और किसे मिला। किसी भी हिस्से पर क्लिक करें और सिर्फ़ उसी पैसे को देखें।",
  vFlow: "पैसे का प्रवाह", vNet: "नेटवर्क", vMap: "गाँव का नक़्शा", vAll: "हर कार्य",
  startFrom: "शुरू करें", byType: "कार्य का प्रकार", bySeat: "लोकसभा सीट", byTerm: "लोकसभा कार्यकाल", byTehsil: "तहसील", byDistrict: "ज़िला",
  colAgency: "किसने कराया", colPayee: "किसे भुगतान", colStage: "कार्य की आज स्थिति",
  kinds: { corp: "राज्य के निगम", local: "पंचायतें और नगर निकाय", dept: "सरकारी विभाग", other: "व्यवसाय, संस्थाएँ, व्यक्ति" },
  kindNote: "यह छँटाई नाम के शब्दों से हमने की है, सरकार ने नहीं। जो नाम समझ नहीं आए वे आख़िरी समूह में हैं।",
  stages: { done: "पूर्ण दर्ज", full: "पूरा भुगतान, पूर्ण दर्ज नहीं", part: "आंशिक भुगतान", none: "स्वीकृत, भुगतान नहीं", rec: "अनुशंसित, स्वीकृत नहीं" },
  others: "बाकी सभी", small: "छोटे प्राप्तकर्ता (₹1 लाख से कम)", pause: "गति रोकें", play: "गति चलाएँ", dots: "बिंदु दिशा दिखाते हैं, समय नहीं।",
  clear: "सब हटाएँ", showing: "दिख रहा है", everything: "सब कुछ। छाँटने के लिए चार्ट के किसी भी हिस्से पर क्लिक करें।", paymentsN: "भुगतान", ofTotal: "कुल भुगतान का",
  netState: "रेखा का मतलब है कि सीट की सांसद निधि से उस प्राप्तकर्ता को भुगतान दर्ज है। यह कोई और संबंध नहीं दिखाती। प्राप्तकर्ता ई-साक्षी की विक्रेता आईडी से पहचाने गए हैं।",
  netSeat: "चौकोर वे एजेंसियाँ हैं जिन्होंने कार्य कराए, गोले वे जिन्हें भुगतान हुआ। रेखा का मतलब सिर्फ़ इतना है कि भुगतान दर्ज है।",
  oneCorp: "हर राज्य निगम को एक साथ दिखाएँ", minPaid: "कम से कम भुगतान", seatsN: "सीटें", seatN: "सीट", names: "नाम रिकॉर्ड में",
  pickNode: "जुड़ाव देखने के लिए माउस ले जाएँ। प्राप्तकर्ता की सीटें देखने या सीट खोलने के लिए क्लिक करें।", covers: "दिखाए गए प्राप्तकर्ताओं को मिला", ofMoney: "कुल भुगतान का।",
  payee: "प्राप्तकर्ता", kind: "प्रकार", total: "कुल", seatsCol: "सीटें", biggest: "सबसे बड़े",
  mapNote: "हर गोला एक गाँव या शहर है, आकार स्वीकृत राशि के अनुसार। स्थान: © OpenStreetMap contributors.",
  placed: "गाँव या शहर तक पहचाने गए", blockOnly: "में सिर्फ़ ब्लॉक का नाम", unplaced: "में पहचानने लायक जगह का नाम नहीं", unplacedBtn: "बिना जगह वाले कार्य देखें",
  allNote: "हर डिब्बा एक कार्य है, आकार स्वीकृत राशि के अनुसार। पूरा इतिहास देखने के लिए क्लिक करें।", noSanc: "जो कार्य स्वीकृत नहीं हुए वे नीचे सूची में हैं।",
  list: "कार्य", search: "कार्य, गाँव, एजेंसी खोजें…", sort: "क्रम", sBig: "बड़े पहले", sNew: "नए पहले", sOld: "पुराने पहले", csv: "डाउनलोड (CSV)", more: "और दिखाएँ", nothing: "इन शर्तों से कोई कार्य नहीं मिला।",
  place: "जगह", tehsil: "तहसील", block: "ब्लॉक", approx: "नाम से मिलाया गया", noPlace: "जगह की पहचान नहीं हुई",
  hist: "इतिहास", hRec: "सांसद ने अनुशंसा की", hSanc: "ज़िले ने स्वीकृति दी", hPaid: "भुगतान", hDone: "पूर्ण दर्ज", hNotDone: "अभी पूर्ण दर्ज नहीं", hNotSanc: "अभी स्वीकृत नहीं", hNoPay: "अभी कोई भुगतान दर्ज नहीं",
  daysAfter: "दिन बाद", ofSanc2: "स्वीकृत राशि का भुगतान", agency: "किसने कराया", district2: "ज़िला", term: "कार्यकाल", workId: "कार्य आईडी", copy: "लिंक कॉपी करें", copied: "कॉपी हुआ", close: "बंद करें",
  checkIt: "ई-साक्षी पर जाँचने के लिए मध्य प्रदेश और यह सांसद चुनें, फिर कार्य आईडी खोजें।", allPayee: "यहाँ इस प्राप्तकर्ता के सभी भुगतान", flaggedOnly2: "सिर्फ़ फ़्लैग वाले कार्य", inFlags: "यह कार्य इस फ़्लैग में है", byAc: "सिर्फ़ वे कार्य दिख रहे हैं जिनकी जगह इस विधानसभा सीट में पहचानी गई।",
});

const X = {
  F: {}, view: "flow", start: "type", sort: "big", shown: 15, seat: null, pcId: null,            // seat explorer
  S: {}, sview: "flow", sstart: "type", oneCorp: true, min: 2500000,                              // state section
  motion: !matchMedia("(prefers-reduced-motion: reduce)").matches,
};
const KINDS = ["corp", "local", "dept", "other"], STAGES = ["done", "full", "part", "none", "rec"];
const kindColor = (k) => `var(--k-${k})`, stageColor = (s) => `var(--st-${s})`;
const short = (s, n) => (s.length > n ? s.slice(0, Math.max(1, n - 1)).trimEnd() + "…" : s);
const day = (d) => (d ? new Date(d).toLocaleDateString(t("months"), { day: "numeric", month: "short", year: "numeric" }) : "—");
const tidy = (s) => String(s || "").replace(/_\d+$/, "").replace(/\s+/g, " ").trim();
const group = (rows, key, val) => { const m = new Map(); rows.forEach((r) => { const k = key(r); m.set(k, (m.get(k) || 0) + val(r)); }); return m; };
const act = (el, fn) => { el.addEventListener("click", fn); el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fn(e); } }); };
const segHtml = (name, items, cur) => `<div class="seg" role="group">${items.map(([k, l]) => `<button type="button" data-${name}="${k}" aria-pressed="${k === cur}">${l}</button>`).join("")}</div>`;
const legendHtml = (items) => `<div class="legend">${items.map(([l, c]) => `<span style="--c:${c}">${l}</span>`).join("")}</div>`;

// ------------------------------------------------------------ flow diagram
// rows: [{k: [key per column], v: rupees, n: payments}]; cols: [{title, label, color, top, order, pick}]
function drawFlow(el, rows, cols) {
  const total = rows.reduce((a, r) => a + r.v, 0);
  if (!total) { el.innerHTML = `<p class="empty">${t("nothing")}</p>`; return; }
  const W = Math.max(860, el.clientWidth || 900), last = cols.length - 1, bw = 14, left = 4, right = 196;
  const keep = cols.map((c, i) => {                               // the largest few per column, rest folded
    const m = [...group(rows, (r) => r.k[i], (r) => r.v)].sort((a, b) => b[1] - a[1]);
    return new Set(m.slice(0, m.length > c.top ? c.top - 1 : c.top).map((x) => x[0]));
  });
  const key = (r, i) => (keep[i].has(r.k[i]) ? r.k[i] : "_rest");
  const k = 400 / total, gap = 7, minSlot = 17;
  const colW = (W - left - right - bw) / last;
  const nodes = cols.map((c, i) => {
    const m = new Map();
    rows.forEach((r) => { const id = key(r, i), o = m.get(id) || { id, i, v: 0, n: 0 }; o.v += r.v; o.n += r.n; m.set(id, o); });
    const rank = (o) => (o.id === "_rest" ? 1e9 : c.order ? c.order.indexOf(o.id) : -o.v);
    return [...m.values()].sort((a, b) => rank(a) - rank(b));
  });
  const heights = nodes.map((ns) => ns.reduce((a, o) => a + Math.max(o.v * k, minSlot) + gap, -gap));
  const top = 30, H = Math.max(...heights) + top + 6;
  nodes.forEach((ns, i) => {
    let y = top + (H - top - 6 - heights[i]) / 2;
    ns.forEach((o) => { const h = o.v * k, slot = Math.max(h, minSlot); o.h = Math.max(h, 1.5); o.y = y + (slot - h) / 2; o.x = left + i * colW; o.out = o.in = 0; y += slot + gap; });
  });
  const at = nodes.map((ns) => new Map(ns.map((o) => [o.id, o])));
  const links = [];
  for (let i = 0; i < last; i++) {
    const m = new Map();
    rows.forEach((r) => { const a = key(r, i), b = key(r, i + 1), id = a + "\u0001" + b, o = m.get(id) || { a: at[i].get(a), b: at[i + 1].get(b), i, v: 0, n: 0 }; o.v += r.v; o.n += r.n; m.set(id, o); });
    const ls = [...m.values()];
    ls.sort((p, q) => p.b.y - q.b.y).forEach((l) => { l.y0 = l.a.y + l.a.out + (l.v * k) / 2; l.a.out += l.v * k; });
    ls.sort((p, q) => p.a.y - q.a.y).forEach((l) => { l.y1 = l.b.y + l.b.in + (l.v * k) / 2; l.b.in += l.v * k; });
    links.push(...ls);
  }
  const name = (o) => (o.id === "_rest" ? t("others") : cols[o.i].label(o.id));
  const col = (o) => (o.id === "_rest" ? "var(--dot)" : cols[o.i].color(o.id));
  const linkCol = (l) => (cols[l.i + 1].tint ? col(l.b) : col(l.a));
  const d = (l, dy = 0) => { const x0 = l.a.x + bw, x1 = l.b.x, mx = (x0 + x1) / 2; return `M${x0},${(l.y0 + dy).toFixed(1)}C${mx},${(l.y0 + dy).toFixed(1)} ${mx},${(l.y1 + dy).toFixed(1)} ${x1},${(l.y1 + dy).toFixed(1)}`; };
  const dots = (l) => {
    const w = l.v * k;
    if (w < 1.5) return "";
    const lanes = Math.min(7, Math.max(1, Math.round(w / 11)));
    return Array.from({ length: lanes }, (_, j) => `<path class="dots" d="${d(l, lanes === 1 ? 0 : (j + .5) * (w / lanes) - w / 2)}" style="stroke:${linkCol(l)};stroke-width:${Math.min(3.4, w * .8).toFixed(1)};animation-delay:${(-((j * 37 + l.y0) % 60) / 20).toFixed(2)}s"/>`).join("");
  };
  const chars = Math.floor((colW - bw - 16) / 6.4);
  el.innerHTML = `<div class="flow-scroll"><svg class="flow${X.motion ? "" : " still"}" width="${W}" height="${H.toFixed(0)}" viewBox="0 0 ${W} ${H.toFixed(0)}" role="group" aria-label="${esc(t("vFlow"))}">
    ${cols.map((c, i) => `<text class="coltitle" x="${left + i * colW}" y="14">${esc(c.title)}</text>`).join("")}
    <g>${links.map((l, i) => `<path class="link" data-l="${i}" d="${d(l)}" style="stroke:${linkCol(l)};stroke-width:${Math.max(.8, l.v * k).toFixed(2)}"/>`).join("")}</g>
    <g class="dotlayer">${links.map((l, i) => `<g data-l="${i}">${dots(l)}</g>`).join("")}</g>
    ${nodes.flat().map((o, j) => `<g class="node${o.id === "_rest" ? " rest" : ""}" data-n="${j}" ${o.id === "_rest" ? "" : `tabindex="0" role="button"`} aria-label="${esc(name(o))}, ${amt(o.v)}">
      <rect class="hit" x="${o.x}" y="${o.y - 5}" width="${(o.i === last ? right : colW * .55) + bw}" height="${o.h + 10}"/>
      <rect x="${o.x}" y="${o.y}" width="${bw}" height="${o.h}" rx="2" style="fill:${col(o)}"/>
      <text x="${o.x + bw + 7}" y="${o.y + o.h / 2 + (o.i === last && o.h > 30 ? -3 : 4)}">${esc(short(name(o), o.i === last ? 34 : chars - 9))}${o.i === last && o.h > 30 ? `<tspan class="v" x="${o.x + bw + 7}" dy="15">${amt(o.v)}</tspan>` : o.i === last && name(o).length > 20 ? "" : ` <tspan class="v">${amt(o.v)}</tspan>`}</text></g>`).join("")}
  </svg></div>`;
  const flat = nodes.flat(), svg = el.querySelector("svg");
  const light = (test) => { svg.classList.add("focus"); svg.querySelectorAll("[data-l]").forEach((p) => p.classList.toggle("on", test(links[+p.dataset.l]))); };
  const dim = () => svg.classList.remove("focus");
  svg.querySelectorAll(".link").forEach((p) => {
    const l = links[+p.dataset.l];
    hover(p, () => `<strong>${esc(name(l.a))}</strong> → <strong>${esc(name(l.b))}</strong><br>${amt(l.v)} · ${pct(l.v / l.a.v)}<br><span class="muted">${num(l.n)} ${t("paymentsN")}</span>`);
    p.addEventListener("pointerenter", () => light((x) => x === l)); p.addEventListener("pointerleave", dim);
  });
  svg.querySelectorAll(".node").forEach((g) => {
    const o = flat[+g.dataset.n];
    hover(g, () => `<strong>${esc(name(o))}</strong><br>${amt(o.v)} · ${pct(o.v / total)}<br><span class="muted">${num(o.n)} ${t("paymentsN")}</span>`);
    g.addEventListener("pointerenter", () => light((x) => x.a === o || x.b === o)); g.addEventListener("pointerleave", dim);
    if (o.id !== "_rest") act(g, () => { $("#tooltip").hidden = true; cols[o.i].pick(o.id); });
  });
}
const motionBtn = () => `<button type="button" class="linkish" data-motion>${X.motion ? "❚❚ " + t("pause") : "▶ " + t("play")}</button>`;
function wireMotion(root) {
  root.querySelectorAll("[data-motion]").forEach((b) => b.addEventListener("click", () => {
    X.motion = !X.motion;
    document.querySelectorAll("svg.flow").forEach((s) => s.classList.toggle("still", !X.motion));
    document.querySelectorAll("[data-motion]").forEach((q) => (q.textContent = X.motion ? "❚❚ " + t("pause") : "▶ " + t("play")));
  }));
}

// ------------------------------------------------------------ network
// nodes: [{id, name, v, color, square, label, tip, pick}]; links: [{source, target, v}]
function drawNetwork(el, nodes, links, H = 620) {
  if (!nodes.length) { el.innerHTML = `<p class="empty">${t("nothing")}</p>`; return; }
  const W = Math.max(340, el.clientWidth || 900);
  const vmax = Math.max(...nodes.map((n) => n.v)), lmax = Math.max(...links.map((l) => l.v), 1);
  const rmax = W < 600 ? 20 : 30;
  nodes.forEach((n) => (n.r = Math.max(3.5, rmax * Math.sqrt(n.v / vmax))));
  const sim = d3.forceSimulation(nodes).stop()
    .force("link", d3.forceLink(links).id((n) => n.id).distance((l) => 26 + l.source.r + l.target.r).strength(.5))
    .force("charge", d3.forceManyBody().strength(nodes.length > 300 ? -45 : -110).distanceMax(320))
    .force("x", d3.forceX(0).strength(.07)).force("y", d3.forceY(0).strength((.07 * W) / H))
    .force("hit", d3.forceCollide((n) => n.r + (n.label ? 7 : 2.5)));
  sim.tick(260);
  // fit to the frame
  const ex = (f) => [Math.min(...nodes.map((n) => f(n) - n.r)), Math.max(...nodes.map((n) => f(n) + n.r))];
  const [x0, x1] = ex((n) => n.x), [y0, y1] = ex((n) => n.y), px = W < 600 ? 14 : 60;
  const s = Math.min((W - 2 * px) / (x1 - x0), (H - 44) / (y1 - y0), 1.6);
  nodes.forEach((n) => { n.x = W / 2 + (n.x - (x0 + x1) / 2) * s; n.y = H / 2 + (n.y - (y0 + y1) / 2) * s; n.r *= Math.min(1, Math.max(.55, s)); });
  const near = new Map(nodes.map((n) => [n, new Set([n])]));
  links.forEach((l) => { near.get(l.source).add(l.target); near.get(l.target).add(l.source); });
  el.innerHTML = `<svg class="net" viewBox="0 0 ${W} ${H}" height="${H}" role="group" aria-label="${esc(t("vNet"))}">
    <g>${links.map((l) => `<line style="stroke-width:${(.7 + 7 * Math.sqrt(l.v / lmax)).toFixed(1)}"/>`).join("")}</g>
    <g>${nodes.map((n, i) => `<g class="nn" data-i="${i}" ${n.pick && n.label ? `tabindex="0" role="button" aria-label="${esc(n.name)}"` : ""}>${n.square
      ? `<rect x="${-n.r * .9}" y="${-n.r * .9}" width="${n.r * 1.8}" height="${n.r * 1.8}" rx="3" style="fill:${n.color}"/>` : `<circle r="${n.r}" style="fill:${n.color}"/>`}</g>`).join("")}</g>
    <g class="labs">${nodes.map((n, i) => `<text data-i="${i}" class="${n.label ? "keep" : ""}${n.strong ? " strong" : ""}" text-anchor="middle">${esc(short(n.name, 26))}</text>`).join("")}</g></svg>`;
  const svg = el.querySelector("svg"), ls = [...svg.querySelectorAll("line")], gs = [...svg.querySelectorAll(".nn")], ts = [...svg.querySelectorAll(".labs text")];
  const half = nodes.map((n) => Math.min(26, n.name.length) * 3.5 + 3);
  const place = () => {
    links.forEach((l, i) => { const e = ls[i]; e.setAttribute("x1", l.source.x); e.setAttribute("y1", l.source.y); e.setAttribute("x2", l.target.x); e.setAttribute("y2", l.target.y); });
    nodes.forEach((n, i) => {
      gs[i].setAttribute("transform", `translate(${n.x.toFixed(1)},${n.y.toFixed(1)})`);
      ts[i].setAttribute("x", Math.max(half[i], Math.min(W - half[i], n.x))); ts[i].setAttribute("y", n.y + n.r + 12 > H - 3 ? n.y - n.r - 4 : n.y + n.r + 12);
    });
  };
  place();
  // hide always-on labels that would sit on top of a bigger node's label
  const boxes = [];
  nodes.map((n, i) => [n, i]).filter(([n]) => n.label).sort((a, b) => (b[0].strong ? 1 : 0) - (a[0].strong ? 1 : 0) || b[0].v - a[0].v).forEach(([, i]) => {
    const b = ts[i].getBBox();
    if (boxes.some((q) => b.x < q.x + q.width + 3 && q.x < b.x + b.width + 3 && b.y < q.y + q.height && q.y < b.y + b.height)) ts[i].classList.remove("keep");
    else boxes.push(b);
  });
  let drag = null;
  gs.forEach((g, i) => {
    const n = nodes[i];
    const on = () => { if (drag) return; svg.classList.add("focus"); const S = near.get(n); nodes.forEach((m, j) => { gs[j].classList.toggle("on", S.has(m)); ts[j].classList.toggle("on", S.has(m) && (m === n || S.size < 14 || m.label)); }); links.forEach((l, j) => ls[j].classList.toggle("on", l.source === n || l.target === n)); };
    g.addEventListener("pointerenter", on); g.addEventListener("focus", on);
    const off = () => { if (!drag) svg.classList.remove("focus"); };
    g.addEventListener("pointerleave", off); g.addEventListener("blur", off);
    hover(g, () => n.tip);
    g.addEventListener("pointerdown", (e) => { drag = { n, x: e.clientX, y: e.clientY, moved: false }; g.setPointerCapture(e.pointerId); });
    g.addEventListener("pointermove", (e) => {
      if (!drag || drag.n !== n) return;
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 4) drag.moved = true;
      if (!drag.moved) return;
      const b = svg.getBoundingClientRect(); n.x = ((e.clientX - b.left) * W) / b.width; n.y = ((e.clientY - b.top) * H) / b.height; place();
    });
    g.addEventListener("pointerup", () => { const m = drag && drag.moved; drag = null; if (!m && n.pick) { $("#tooltip").hidden = true; n.pick(); } });
    g.addEventListener("pointercancel", () => (drag = null));
    g.addEventListener("keydown", (e) => { if ((e.key === "Enter" || e.key === " ") && n.pick) { e.preventDefault(); n.pick(); } });
  });
}

// ------------------------------------------------------------ state-wide section
const FLOW_FIELD = { type: "sector", seat: "seat", term: "tenure" };
function renderState() {
  const box = $("#state-flow");
  if (!state.flow) {
    if (state.flowLoading) return;
    state.flowLoading = true;
    Promise.all(["flow.json", "network.json"].map((f) => fetch(`data/${f}`).then((r) => r.json()))).then(([f, n]) => {
      const c = f.cols;
      state.flow = f.rows.map((r) => { const o = Object.fromEntries(c.map((k, i) => [k, r[i]])); o.sector = typeName(f.sectors[o.sector]); return o; });
      state.net = n;
      renderState();
    }).catch(() => (box.closest("section").hidden = true));
    return;
  }
  const S = X.S;
  box.innerHTML = `<div class="toolbar">${segHtml("sview", [["flow", t("vFlow")], ["net", t("vNet")]], X.sview)}<span id="s-tools" class="tools"></span></div>
    <div id="s-chips"></div><div id="s-chart"></div><div id="s-after"></div>`;
  box.querySelectorAll("[data-sview]").forEach((b) => b.addEventListener("click", () => { X.sview = b.dataset.sview; renderState(); }));
  if (X.sview === "net") return stateNetwork(box);
  const names = { sector: typeLabel, seat: (v) => nm(state.byId[v]), tenure: (v) => v, agency_kind: (v) => t("kinds")[v], payee_kind: (v) => t("kinds")[v], stage: (v) => t("stages")[v] };
  const head = { agency_kind: t("colAgency"), payee_kind: t("colPayee"), stage: t("colStage"), sector: t("byType"), seat: t("bySeat"), tenure: t("byTerm") };
  const rows = state.flow.filter((r) => Object.entries(S).every(([k, v]) => r[k] === v));
  const sum = rows.reduce((a, r) => a + r.amount, 0), all = state.flow.reduce((a, r) => a + r.amount, 0);
  const pick = (f) => (v) => { S[f] === v ? delete S[f] : (S[f] = v); renderState(); };
  const f0 = FLOW_FIELD[X.sstart];
  box.querySelector("#s-tools").innerHTML = `<label>${t("startFrom")} <select id="s-start">${[["type", t("byType")], ["seat", t("bySeat")], ["term", t("byTerm")]].map(([k, l]) => `<option value="${k}" ${k === X.sstart ? "selected" : ""}>${l}</option>`).join("")}</select></label> ${motionBtn()}`;
  box.querySelector("#s-start").addEventListener("change", (e) => { X.sstart = e.target.value; renderState(); });
  chips(box.querySelector("#s-chips"), Object.entries(S).map(([k, v]) => [k, head[k], names[k](v)]), `${amt(sum)} · ${pct(sum / all)} ${t("ofTotal")}`, (k) => { k ? delete S[k] : (X.S = {}); renderState(); });
  drawFlow(box.querySelector("#s-chart"), rows.map((r) => ({ k: [r[f0], r.agency_kind, r.payee_kind, r.stage], v: r.amount, n: r.payments })), [
    { title: head[f0], label: names[f0], color: () => "var(--dot)", top: X.sstart === "seat" ? 29 : 11, pick: pick(f0) },
    { title: head.agency_kind, label: names.agency_kind, color: kindColor, tint: true, top: 4, order: KINDS, pick: pick("agency_kind") },
    { title: head.payee_kind, label: names.payee_kind, color: kindColor, tint: true, top: 4, order: KINDS, pick: pick("payee_kind") },
    { title: head.stage, label: names.stage, color: () => "var(--text-secondary)", top: 5, order: STAGES, pick: pick("stage") }]);
  box.querySelector("#s-after").innerHTML = `<p class="muted sub-note">${t("kindNote")} ${t("dots")}</p>`;
  wireMotion(box);
}

function stateNetwork(box) {
  const N = state.net, corpName = (id) => (lang === "hi" ? N.corporations[id].name_hi : N.corporations[id].name);
  const P = new Map(), L = new Map();
  N.links.forEach(([p, seat, v, w]) => {
    const i = N.payees[p], id = X.oneCorp && i.corp ? "corp:" + i.corp : p;
    const o = P.get(id) || { id, name: id === p ? tidy(i.name) : corpName(i.corp), kind: i.kind, v: 0, w: 0, ids: new Set(), seats: new Map() };
    o.v += v; o.w += w; o.ids.add(p); o.seats.set(seat, (o.seats.get(seat) || 0) + v); P.set(id, o);
  });
  const list = [...P.values()].filter((p) => p.v >= X.min).sort((a, b) => b.v - a.v);
  const seats = new Map();
  list.forEach((p) => p.seats.forEach((v, s) => { L.set(p.id + "|" + s, { source: p.id, target: s, v }); seats.set(s, (seats.get(s) || 0) + v); }));
  box.querySelector("#s-tools").innerHTML = `<label class="chk"><input type="checkbox" id="onecorp" ${X.oneCorp ? "checked" : ""}> ${t("oneCorp")}</label>
    <label>${t("minPaid")} <select id="netmin">${[1000000, 2500000, 10000000].map((v) => `<option value="${v}" ${v === X.min ? "selected" : ""}>${amt(v)}</option>`).join("")}</select></label>`;
  box.querySelector("#onecorp").addEventListener("change", (e) => { X.oneCorp = e.target.checked; renderState(); });
  box.querySelector("#netmin").addEventListener("change", (e) => { X.min = +e.target.value; renderState(); });
  const shown = list.reduce((a, p) => a + p.v, 0);
  box.querySelector("#s-chips").innerHTML = legendHtml([[t("bySeat"), "var(--text-primary)"], ...KINDS.map((k) => [t("kinds")[k], kindColor(k)])]);
  const info = (p) => {
    const rows = [...p.seats].sort((a, b) => b[1] - a[1]);
    box.querySelector("#net-info").innerHTML = `<h4>${esc(p.name)}</h4><p class="muted sub-note">${t("kinds")[p.kind]} · ${amt(p.v)} · ${rows.length} ${rows.length === 1 ? t("seatN") : t("seatsN")}${p.ids.size > 1 ? ` · ${p.ids.size} ${t("names")}` : ""}</p>
      <div class="chips">${rows.map(([s, v]) => `<button type="button" data-s="${s}">${esc(nm(state.byId[s]))} <span class="muted">${amt(v)}</span></button>`).join("")}</div>`;
    box.querySelectorAll("#net-info [data-s]").forEach((b) => b.addEventListener("click", () => select(b.dataset.s, { payee: p.id })));
  };
  box.querySelector("#s-after").innerHTML = `<div id="net-info" class="net-info" aria-live="polite"><p class="muted">${t("pickNode")}</p></div>
    <p class="muted sub-note">${t("netState")} ${t("covers")} ${pct(shown / N.total)} ${t("ofMoney")}</p>
    <details class="table-view"><summary>${t("showTable")}</summary><div class="scroll"><table class="tbl"><thead><tr><th>${t("payee")}</th><th>${t("kind")}</th><th class="num">${t("seatsCol")}</th><th class="num">${t("total")}</th></tr></thead>
    <tbody>${list.map((p) => `<tr><td>${esc(p.name)}</td><td>${t("kinds")[p.kind]}</td><td class="num">${p.seats.size}</td><td class="num">${rs(p.v)}</td></tr>`).join("")}</tbody></table></div></details>`;
  drawNetwork(box.querySelector("#s-chart"), [
    ...[...seats].map(([s, v]) => ({ id: s, name: nm(state.byId[s]), v: v * .35, color: "var(--text-primary)", label: true, strong: true, tip: `<strong>${esc(label(state.byId[s]))}</strong><br>${amt(v)}`, pick: () => select(s) })),
    ...list.map((p, i) => ({ id: p.id, name: p.name, v: p.v, color: kindColor(p.kind), label: i < 14, tip: `<strong>${esc(p.name)}</strong><br>${amt(p.v)} · ${p.seats.size} ${p.seats.size === 1 ? t("seatN") : t("seatsN")}<br><span class="muted">${t("kinds")[p.kind]}</span>`, pick: () => info(p) })),
  ], [...L.values()], innerWidth < 600 ? 520 : 680);
}

// ------------------------------------------------------------ filter chips
function chips(el, items, right, drop) {
  el.innerHTML = `<div class="filters">${items.length ? `<span class="muted">${t("showing")}</span>${items.map(([k, l, v]) => `<button type="button" data-k="${esc(k)}" title="${t("clear")}"><span class="muted">${esc(l)}:</span> ${esc(short(String(v), 44))} ✕</button>`).join("")}
    ${items.length > 1 ? `<button type="button" class="linkish" data-k="">${t("clear")}</button>` : ""}` : `<span class="muted">${t("everything")}</span>`}<strong class="sum">${right}</strong></div>`;
  el.querySelectorAll("[data-k]").forEach((b) => b.addEventListener("click", () => drop(b.dataset.k)));
}

// ------------------------------------------------------------ one seat
function prepSeat(d) {
  d.byId = new Map(d.works.map((w) => [w.id, w]));
  d.works.forEach((w) => { w.type = typeName(w.sector); w.pays = []; w.place = w.place || null; });
  const tot = group(d.payments, (p) => p.vendor_id || "n:" + p.vendor_name, (p) => p.amount);
  d.payees = new Map(); d.agencies = new Map();
  d.payments.forEach((p) => {
    let key = p.vendor_id || "n:" + p.vendor_name;
    // people paid small sums (daily wages and the like) are counted but not named in the views
    if (p.payee_kind === "other" && tot.get(key) < 1e5) key = "small";
    p.key = key; p.agencyKey = tidy(p.ia || p.agency);
    if (!d.payees.has(key)) d.payees.set(key, { name: tidy(p.vendor_name), kind: p.payee_kind, corp: p.corp });
    if (!d.agencies.has(p.agencyKey)) d.agencies.set(p.agencyKey, p.ia_kind);
    d.byId.get(p.work_id)?.pays.push(p);
  });
}
const payeeName = (k) => (k === "small" ? t("small") : k.startsWith("corp:") ? (state.net?.corporations[k.slice(5)]?.[lang === "hi" ? "name_hi" : "name"] || t("kinds").corp) : X.seat.payees.get(k)?.name || k);
const placeKey = (w) => (!w.place ? "none" : w.place.village_id || "b:" + w.place.block);
function placeName(w) {
  const p = w.place;
  if (!p) return "";
  if (!p.village) return `${p.block} (${t("block")})`;
  return p.level === "town" ? p.village : `${p.village}, ${p.tehsil || w.district}`;
}
// tehsil, or the district where the village is known only from OpenStreetMap
const areaOf = (w) => (w.place ? w.place.tehsil || w.district : null);
const payHit = (p) => (!X.F.agency || p.agencyKey === X.F.agency) && (!X.F.payee || p.key === X.F.payee || (X.F.payee.startsWith("corp:") && p.corp === X.F.payee.slice(5)));
function workHit(w) {
  const F = X.F;
  if (F.type && w.type !== F.type) return false;
  if (F.stage && w.stage !== F.stage) return false;
  if (F.term && w.tenure !== F.term) return false;
  if (F.district && w.district !== F.district) return false;
  if (F.tehsil && areaOf(w) !== F.tehsil) return false;
  if (F.place && placeKey(w) !== F.place) return false;
  if (F.ac && w.place?.ac !== F.ac) return false;
  if (F.flag && !X.seat.byWork[w.id]) return false;
  if (F.q) {
    const h = `${w.title} ${w.id} ${w.type} ${typeLabel(w.type)} ${placeName(w)} ${w.pays.map((p) => p.agencyKey + " " + payeeName(p.key)).join(" ")}`.toLowerCase();
    if (!F.q.toLowerCase().split(/\s+/).every((q) => h.includes(q))) return false;
  }
  return !(F.agency || F.payee) || w.pays.some(payHit);
}
function filterItems() {
  const F = X.F, L = { type: t("byType"), stage: t("status"), term: t("term"), district: t("district2"), tehsil: t("byTehsil"), place: t("place"), ac: t("vidhanSabha"), agency: t("agency"), payee: t("payee"), q: "⌕", flag: t("flagsHere") };
  const V = { type: typeLabel, stage: (v) => t("stages")[v], payee: payeeName, ac: (v) => nm(state.byId[v]), flag: () => "✓",
    place: (v) => (v === "none" ? t("noPlace") : v.startsWith("b:") ? v.slice(2) : placeName(X.seat.works.find((w) => placeKey(w) === v) || {}) || v) };
  return Object.entries(F).filter(([k, v]) => v && L[k]).map(([k, v]) => [k, L[k], V[k] ? V[k](v) : v]);
}
const setF = (k) => (v) => { X.F[k] === v ? delete X.F[k] : (X.F[k] = v); X.shown = 15; renderExplore(); };

// push: a new step for the Back button; otherwise the address is only updated
function writeHash(work, push) {
  if (state.page !== "seat") return;
  const q = new URLSearchParams(Object.entries(X.F).filter(([, v]) => v));
  if (state.tab !== "summary" || q.toString()) q.set("tab", state.tab);
  if (state.tab === "money" && X.view !== "flow") q.set("view", X.view);
  if (work) q.set("work", work);
  const s = q.toString();
  history[push ? "pushState" : "replaceState"](null, "", "#" + selected + (s ? "?" + s : ""));
}

function renderExplore() {
  const box = $("#explore"), d = X.seat;
  if (!box || !d) return;
  const works = d.works.filter(workHit), hit = new Set(works.map((w) => w.id));
  const pays = d.payments.filter((p) => hit.has(p.work_id) && payHit(p));
  const sum = pays.reduce((a, p) => a + p.amount, 0);
  box.innerHTML = `<h4>${t("flowTitle")}</h4>
    <div class="toolbar">${segHtml("view", [["flow", t("vFlow")], ["net", t("vNet")], ["map", t("vMap")], ["all", t("vAll")]], X.view)}<span class="tools" id="x-tools"></span></div>
    <div id="x-chips"></div>${X.F.ac ? `<p class="muted sub-note">${t("byAc")}</p>` : ""}<div id="x-chart"></div><div id="x-after"></div><div id="x-list"></div>`;
  box.querySelectorAll("[data-view]").forEach((b) => b.addEventListener("click", () => { X.view = b.dataset.view; renderExplore(); }));
  chips(box.querySelector("#x-chips"), filterItems(), `${num(works.length)} ${t("worksN")} · ${amt(sum)} ${t("paid").toLowerCase()}`, (k) => { k ? delete X.F[k] : (X.F = {}); renderExplore(); });
  ({ flow: seatFlow, net: seatNetwork, map: seatMap, all: seatTree })[X.view](box, works, pays);
  renderList(box.querySelector("#x-list"), works);
  writeHash();
}

function seatFlow(box, works, pays) {
  const d = X.seat, w = (p) => d.byId.get(p.work_id);
  const starts = { type: [t("byType"), (p) => w(p).type], tehsil: [t("byTehsil"), (p) => areaOf(w(p)) || "_none"], term: [t("byTerm"), (p) => w(p).tenure], district: [t("byDistrict"), (p) => w(p).district || "—"] };
  box.querySelector("#x-tools").innerHTML = `<label>${t("startFrom")} <select id="x-start">${Object.entries(starts).map(([k, [l]]) => `<option value="${k}" ${k === X.start ? "selected" : ""}>${l}</option>`).join("")}</select></label> ${motionBtn()}`;
  box.querySelector("#x-start").addEventListener("change", (e) => { X.start = e.target.value; renderExplore(); });
  const [title, get] = starts[X.start];
  drawFlow(box.querySelector("#x-chart"), pays.map((p) => ({ k: [get(p), p.agencyKey, p.key, w(p).stage], v: p.amount, n: 1 })), [
    { title, label: (v) => (v === "_none" ? t("noPlace") : X.start === "type" ? typeLabel(v) : v), color: () => "var(--dot)", top: 10, pick: (v) => (v === "_none" ? setF("place")("none") : setF(X.start)(v)) },
    { title: t("colAgency"), label: (v) => v, color: (v) => kindColor(d.agencies.get(v)), tint: true, top: 11, pick: setF("agency") },
    { title: t("colPayee"), label: payeeName, color: (v) => kindColor(v === "small" ? "other" : d.payees.get(v).kind), tint: true, top: 13, pick: setF("payee") },
    { title: t("colStage"), label: (v) => t("stages")[v], color: () => "var(--text-secondary)", top: 5, order: STAGES, pick: setF("stage") }]);
  box.querySelector("#x-after").innerHTML = legendHtml(KINDS.map((k) => [t("kinds")[k], kindColor(k)])) + `<p class="muted sub-note">${t("kindNote")} ${t("dots")}</p>`;
  wireMotion(box);
}

function seatNetwork(box, works, pays) {
  const d = X.seat, top = 70;
  const pt = [...group(pays, (p) => p.key, (p) => p.amount)].sort((a, b) => b[1] - a[1]).slice(0, top), keep = new Set(pt.map((x) => x[0]));
  const use = pays.filter((p) => keep.has(p.key));
  const at = [...group(use, (p) => p.agencyKey, (p) => p.amount)].sort((a, b) => b[1] - a[1]);
  const links = [...group(use, (p) => "a:" + p.agencyKey + "\u0001p:" + p.key, (p) => p.amount)].map(([k, v]) => { const [source, target] = k.split("\u0001"); return { source, target, v }; });
  const tip = (n, v, k) => `<strong>${esc(n)}</strong><br>${amt(v)}<br><span class="muted">${t("kinds")[k]}</span>`;
  drawNetwork(box.querySelector("#x-chart"), [
    ...at.map(([a, v], i) => ({ id: "a:" + a, name: a, v, square: true, color: kindColor(d.agencies.get(a)), label: i < 10, strong: i < 5, tip: tip(a, v, d.agencies.get(a)), pick: () => setF("agency")(a) })),
    ...pt.map(([p, v], i) => { const k = p === "small" ? "other" : d.payees.get(p).kind; return { id: "p:" + p, name: payeeName(p), v, color: kindColor(k), label: i < 12, tip: tip(payeeName(p), v, k), pick: () => setF("payee")(p) }; }),
  ], links, innerWidth < 600 ? 480 : 600);
  const n = new Set(pays.map((p) => p.key)).size;
  box.querySelector("#x-after").innerHTML = legendHtml(KINDS.map((k) => [t("kinds")[k], kindColor(k)])) + `<p class="muted sub-note">${t("netSeat")}${n > top ? ` ${num(n)} ${t("payee").toLowerCase()}, ${top} ${t("biggest")}.` : ""}</p>`;
}

function seatMap(box, works) {
  const fs = state.acGeo.features.filter((f) => state.byId[f.properties.id]?.pc_id === X.pcId);
  const all = fs.flatMap((f) => rings(f.geometry)).flat();
  const [x0, x1, y0, y1] = [Math.min(...all.map((p) => p[0])), Math.max(...all.map((p) => p[0])), Math.min(...all.map((p) => p[1])), Math.max(...all.map((p) => p[1]))];
  const k = Math.cos((((y0 + y1) / 2) * Math.PI) / 180), el = box.querySelector("#x-chart");
  const W = Math.max(320, el.clientWidth || 800), H = Math.min(W * 1.1, 600), pad = 14;
  const s = Math.min((W - 2 * pad) / ((x1 - x0) * k), (H - 2 * pad) / (y1 - y0));
  const X_ = (lon) => W / 2 + (lon - (x0 + x1) / 2) * k * s, Y_ = (lat) => H / 2 - (lat - (y0 + y1) / 2) * s;
  const by = new Map();
  works.forEach((w) => { if (!w.place?.at) return; const o = by.get(w.place.village_id) || { id: w.place.village_id, w, v: 0, n: 0, at: w.place.at }; o.v += w.sanctioned_amount || w.estimated_cost || 0; o.n++; by.set(o.id, o); });
  const pts = [...by.values()].sort((a, b) => b.v - a.v), mx = Math.max(...pts.map((p) => p.v), 1);
  const mid = (f) => { const r = rings(f.geometry).sort((a, b) => b.length - a.length)[0]; return [r.reduce((a, p) => a + p[0], 0) / r.length, r.reduce((a, p) => a + p[1], 0) / r.length]; };
  el.innerHTML = `<svg class="vmap" viewBox="0 0 ${W} ${H}" height="${H}" role="group" aria-label="${esc(t("vMap"))}">
    ${fs.map((f) => `<path data-ac="${f.properties.id}" class="${X.F.ac === f.properties.id ? "on" : ""}" d="${rings(f.geometry).map((r) => "M" + r.map((p) => `${X_(p[0]).toFixed(1)},${Y_(p[1]).toFixed(1)}`).join("L") + "Z").join("")}"/>`).join("")}
    ${pts.map((p, i) => `<circle data-i="${i}" cx="${X_(p.at[1]).toFixed(1)}" cy="${Y_(p.at[0]).toFixed(1)}" r="${(3 + 15 * Math.sqrt(p.v / mx)).toFixed(1)}"/>`).join("")}
    ${fs.map((f) => { const [a, b] = mid(f); return `<text x="${X_(a).toFixed(1)}" y="${Y_(b).toFixed(1)}" text-anchor="middle">${esc(nm(state.byId[f.properties.id]))}</text>`; }).join("")}</svg>`;
  el.querySelectorAll("path").forEach((p) => { act(p, () => setF("ac")(p.dataset.ac)); hover(p, () => `<strong>${esc(nm(state.byId[p.dataset.ac]))}</strong>`); });
  el.querySelectorAll("circle").forEach((c) => { const p = pts[+c.dataset.i]; hover(c, () => `<strong>${esc(placeName(p.w))}</strong><br>${amt(p.v)} · ${num(p.n)} ${t("worksN")}`); act(c, () => { $("#tooltip").hidden = true; setF("place")(p.id); }); });
  const n = { v: 0, b: 0, x: 0 };
  works.forEach((w) => n[!w.place ? "x" : w.place.village ? "v" : "b"]++);
  box.querySelector("#x-after").innerHTML = `<p class="muted sub-note">${t("mapNote")}</p>
    <div class="split" aria-hidden="true">${[["v", "--series-1"], ["b", "--seq-1"], ["x", "--dot"]].map(([q, c]) => `<span style="flex:${n[q]};background:var(${c})"></span>`).join("")}</div>
    ${legendHtml([[`${num(n.v)} ${t("placed")}`, "var(--series-1)"], [`${num(n.b)} ${t("blockOnly")}`, "var(--seq-1)"], [`${num(n.x)} ${t("unplaced")}`, "var(--dot)"]])}
    ${n.x && X.F.place !== "none" ? `<button type="button" class="linkish" id="x-none">${t("unplacedBtn")}</button>` : ""}`;
  box.querySelector("#x-none")?.addEventListener("click", () => setF("place")("none"));
}

// squarified treemap
function squarify(items, x, y, w, h, out = []) {
  items = items.filter((i) => i.v > 0);
  let sum = items.reduce((a, i) => a + i.v, 0), i = 0;
  while (i < items.length && w > 0 && h > 0) {
    const side = Math.min(w, h), k = (w * h) / sum;
    let row = [], rs_ = 0, best = Infinity;
    for (let j = i; j < items.length; j++) {
      const a = items[j].v * k, s = rs_ + a, all = [...row, a];
      const worst = Math.max((side * side * Math.max(...all)) / (s * s), (s * s) / (side * side * Math.min(...all)));
      if (worst > best) break;
      best = worst; row = all; rs_ = s;
    }
    const t_ = rs_ / side; let o = 0;
    row.forEach((a, j) => { const l = a / t_; out.push({ ...items[i + j], ...(w >= h ? { x, y: y + o, w: t_, h: l } : { x: x + o, y, w: l, h: t_ }) }); o += l; sum -= items[i + j].v; });
    if (w >= h) { x += t_; w -= t_; } else { y += t_; h -= t_; }
    i += row.length;
  }
  return out;
}
function seatTree(box, works) {
  const el = box.querySelector("#x-chart"), W = Math.max(320, el.clientWidth || 900), H = W < 600 ? 620 : 560;
  const ws = works.filter((w) => w.sanctioned_amount > 0);
  if (!ws.length) { el.innerHTML = `<p class="empty">${t("nothing")}</p>`; return; }
  const g = new Map(); ws.forEach((w) => g.set(w.type, [...(g.get(w.type) || []), w]));
  const groups = [...g].map(([n, a]) => ({ n, a, v: a.reduce((s, w) => s + w.sanctioned_amount, 0) })).sort((a, b) => b.v - a.v);
  const boxes = squarify(groups, 0, 0, W, H), tiles = [];
  boxes.forEach((b) => { const hd = b.h > 34 && b.w > 60 ? 17 : 0; b.hd = hd; squarify(b.a.map((w) => ({ w0: w, v: w.sanctioned_amount })).sort((p, q) => q.v - p.v), b.x + 1.5, b.y + 1.5 + hd, b.w - 3, b.h - 3 - hd, tiles); });
  el.innerHTML = `<svg class="tree" viewBox="0 0 ${W} ${H}" height="${H}" role="group" aria-label="${esc(t("vAll"))}">
    ${tiles.map((r, i) => `<rect data-i="${i}" x="${r.x.toFixed(1)}" y="${r.y.toFixed(1)}" width="${Math.max(.5, r.w - 1).toFixed(1)}" height="${Math.max(.5, r.h - 1).toFixed(1)}" rx="${Math.min(2, r.w / 4, r.h / 4).toFixed(1)}" style="fill:${stageColor(r.w0.stage)}"/>`).join("")}
    ${boxes.filter((b) => b.hd).map((b) => `<text x="${b.x + 4}" y="${b.y + 13}">${esc(short(typeLabel(b.n), Math.floor((b.w - 8) / 6.3)))}</text>`).join("")}</svg>`;
  el.querySelectorAll("rect").forEach((r) => { const w = tiles[+r.dataset.i].w0; hover(r, () => `<strong>${esc(short(w.title, 110))}</strong><br>${amt(w.sanctioned_amount)} · ${t("stages")[w.stage]}<br><span class="muted">${esc(placeName(w) || t("noPlace"))}</span>`); r.addEventListener("click", () => openWork(w.id)); });
  box.querySelector("#x-after").innerHTML = legendHtml(STAGES.slice(0, 4).map((s) => [t("stages")[s], stageColor(s)])) + `<p class="muted sub-note">${t("allNote")} ${ws.length < works.length ? t("noSanc") : ""}</p>`;
}

// ------------------------------------------------------------ list of works
function sorted(works) {
  const v = (w) => w.sanctioned_amount || w.estimated_cost || 0, dt = (w) => w.sanctioned_on || w.recommended_on || "";
  return [...works].sort(X.sort === "big" ? (a, b) => v(b) - v(a) : X.sort === "new" ? (a, b) => dt(b).localeCompare(dt(a)) : (a, b) => (dt(a) || "9").localeCompare(dt(b) || "9"));
}
function renderList(el, works) {
  const rows = sorted(works), F = X.F;
  el.innerHTML = `<div class="toolbar list-bar"><h4>${t("list")} <span class="count">${num(works.length)}</span></h4>
    <input type="search" id="x-q" value="${esc(F.q || "")}" placeholder="${t("search")}" aria-label="${t("search")}">
    <label>${t("sort")} <select id="x-sort">${[["big", t("sBig")], ["new", t("sNew")], ["old", t("sOld")]].map(([k, l]) => `<option value="${k}" ${k === X.sort ? "selected" : ""}>${l}</option>`).join("")}</select></label>
    <label class="chk"><input type="checkbox" id="x-flag" ${F.flag ? "checked" : ""}> ${t("flaggedOnly2")}</label>
    <button type="button" class="linkish" id="x-csv">${t("csv")}</button></div>
    ${rows.length ? `<div class="wlist">${rows.slice(0, X.shown).map((w) => `<button type="button" class="wrow" data-w="${esc(w.id)}">
      <span class="wt">${esc(short(w.title, 150))}<small>${esc(placeName(w) || t("noPlace"))} · ${esc(typeLabel(w.type))}</small></span>
      <span class="wm"><strong>${amt(w.sanctioned_amount || w.estimated_cost)}</strong><small><i style="background:${stageColor(w.stage)}"></i>${t("stages")[w.stage]}</small></span></button>`).join("")}</div>
      ${rows.length > X.shown ? `<button type="button" class="more" id="x-more">${t("more")} (${num(rows.length - X.shown)})</button>` : ""}` : `<p class="empty">${t("nothing")}</p>`}`;
  el.querySelectorAll("[data-w]").forEach((b) => b.addEventListener("click", () => openWork(b.dataset.w)));
  el.querySelector("#x-more")?.addEventListener("click", () => { X.shown += 60; renderList(el, works); });
  el.querySelector("#x-sort").addEventListener("change", (e) => { X.sort = e.target.value; renderList(el, works); });
  el.querySelector("#x-flag").addEventListener("change", (e) => { e.target.checked ? (F.flag = 1) : delete F.flag; renderExplore(); });
  let tm;
  el.querySelector("#x-q").addEventListener("input", (e) => { clearTimeout(tm); tm = setTimeout(() => { e.target.value.trim() ? (F.q = e.target.value.trim()) : delete F.q; X.shown = 15; renderExplore(); const q = $("#x-q"); q.focus(); q.setSelectionRange(q.value.length, q.value.length); }, 350); });
  el.querySelector("#x-csv").addEventListener("click", () => {
    const cell = (v) => { let s = String(v ?? ""); if (/^[=+\-@\t]/.test(s) && isNaN(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
    const cols = { work_id: (w) => w.id.replace("MPLADS:", ""), title: (w) => w.title, type: (w) => w.type, district: (w) => w.district, tehsil: (w) => w.place?.tehsil, village_matched: (w) => w.place?.village, term: (w) => w.tenure,
      recommended_on: (w) => w.recommended_on?.slice(0, 10), sanctioned_on: (w) => w.sanctioned_on?.slice(0, 10), completed_on: (w) => w.completed_on?.slice(0, 10), estimated: (w) => w.estimated_cost, sanctioned: (w) => w.sanctioned_amount, paid: (w) => w.spent_amount, status: (w) => w.status,
      agency: (w) => [...new Set(w.pays.map((p) => p.agencyKey))].join("; "), payees: (w) => [...new Set(w.pays.map((p) => payeeName(p.key)))].join("; ") };
    const csv = "\ufeff" + [Object.keys(cols).join(","), ...rows.map((w) => Object.values(cols).map((f) => cell(f(w))).join(","))].join("\r\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); a.download = `janhisab-${selected}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  });
}

// ------------------------------------------------------------ one work
function openWork(id) {
  const w = X.seat?.byId.get(id), dlg = $("#work");
  if (!w) return;
  $("#tooltip").hidden = true;
  const ev_ = [];
  if (w.recommended_on || w.estimated_cost) ev_.push({ d: w.recommended_on, l: t("hRec"), v: w.estimated_cost });
  if (w.sanctioned_on || w.sanctioned_amount) ev_.push({ d: w.sanctioned_on, l: t("hSanc"), v: w.sanctioned_amount });
  w.pays.forEach((p) => ev_.push({ d: p.paid_on, l: t("hPaid"), v: p.amount, p }));
  if (w.completed_on || w.stage === "done") ev_.push({ d: w.completed_on, l: t("hDone") });
  ev_.sort((a, b) => String(a.d || "9").localeCompare(String(b.d || "9")));
  let prev = null;
  const items = ev_.map((e) => {
    const gap = prev && e.d ? Math.round((new Date(e.d) - new Date(prev)) / 864e5) : 0;
    if (e.d) prev = e.d;
    return `<li class="${e.p ? "pay" : ""}"><span class="when">${day(e.d)}${gap > 0 ? `<small>${num(gap)} ${t("daysAfter")}</small>` : ""}</span><span><strong>${e.l}</strong>${e.v ? ` · ${rs(e.v)}` : ""}${e.p ? `<br><button type="button" class="linkish" data-pay="${esc(e.p.key)}" title="${t("allPayee")}">${esc(payeeName(e.p.key))}</button>` : ""}</span></li>`;
  });
  const open_ = w.stage === "rec" ? t("hNotSanc") : !w.pays.length && w.stage !== "done" ? t("hNoPay") : w.stage !== "done" ? t("hNotDone") : "";
  if (open_) items.push(`<li class="open"><span class="when">${t("asOn")} ${day(state.meta.generated_at)}</span><span>${open_}</span></li>`);
  const share = w.sanctioned_amount ? (w.spent_amount || 0) / w.sanctioned_amount : null;
  const flags = X.seat.byWork[w.id] || [], ag = [...new Set(w.pays.map((p) => p.agencyKey))], pl = w.place;
  dlg.innerHTML = `<button type="button" class="x" aria-label="${t("close")}">✕</button>
    <p class="stage-tag"><i style="background:${stageColor(w.stage)}"></i>${t("stages")[w.stage]}</p><h3>${esc(w.title)}</h3><p class="muted">${esc(typeLabel(w.type))}${w.sector && typeLabel(w.type) !== w.type ? `<br><small>${t("officialType")}: ${esc(w.type)}</small>` : ""}</p>
    ${share != null ? `<div class="meter"><span style="width:${Math.min(100, 100 * share).toFixed(1)}%"></span></div><p class="sub-note"><strong>${rs(w.spent_amount || 0)}</strong> / ${rs(w.sanctioned_amount)} · ${pct(share)} ${t("ofSanc2")}</p>` : ""}
    <h4>${t("hist")}</h4><ol class="hist">${items.join("")}</ol>
    <dl class="kv"><dt>${t("place")}</dt><dd>${pl ? `<button type="button" class="linkish" data-place="${esc(placeKey(w))}">${esc(placeName(w))}</button> <span class="muted">(${t("approx")})</span>` : t("noPlace")}</dd>
      <dt>${t("district2")}</dt><dd>${esc(w.district || "—")}</dd>${ag.length ? `<dt>${t("agency")}</dt><dd>${ag.map((a) => `<button type="button" class="linkish" data-ag="${esc(a)}">${esc(a)}</button>`).join("<br>")}</dd>` : ""}
      <dt>${t("term")}</dt><dd>${esc(w.tenure || "—")}</dd><dt>${t("workId")}</dt><dd><code>${esc(w.id.replace("MPLADS:", ""))}</code></dd></dl>
    ${flags.length ? `<h4>${t("inFlags")}</h4>${flags.slice(0, 3).map((f) => `<div class="flag ${esc(f.severity)}"><strong>${esc(t("ruleTitle")[f.rule] || f.rule)}</strong><div class="why open">${esc((lang === "hi" && f.explanation_hi) || f.explanation)}</div><a href="${replyHref(f)}">${t("replyLink")}</a></div>`).join("")}` : ""}
    <p class="source">${t("source")}: <a href="https://mplads.mospi.gov.in/">eSAKSHI</a>. ${t("checkIt")} <button type="button" class="linkish" id="w-copy">${t("copy")}</button></p>`;
  const go = (k, v) => { dlg.close(); X.F = { [k]: v }; X.shown = 15; renderExplore(); $("#explore").scrollIntoView({ block: "start" }); };
  dlg.querySelector(".x").addEventListener("click", () => dlg.close());
  dlg.querySelectorAll("[data-pay]").forEach((b) => b.addEventListener("click", () => go("payee", b.dataset.pay)));
  dlg.querySelectorAll("[data-ag]").forEach((b) => b.addEventListener("click", () => go("agency", b.dataset.ag)));
  dlg.querySelectorAll("[data-place]").forEach((b) => b.addEventListener("click", () => go("place", b.dataset.place)));
  dlg.querySelector("#w-copy").addEventListener("click", (e) => navigator.clipboard?.writeText(location.href).then(() => (e.target.textContent = t("copied"))));
  writeHash(id);
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = 0;
}

// ------------------------------------------------------------ village search
// The same sound rules as janhisab/places.py, so "Chindwada" finds "Chhindwara".
const soundKey = (s) => [[/[^a-z]/g, ""], [/chh/g, "c"], [/ch/g, "c"], [/ck|q/g, "k"], [/ph/g, "f"], [/w/g, "v"], [/sh/g, "s"], [/z/g, "j"], [/([kgjtdb])h/g, "$1"], [/ee|ii|ie|y/g, "i"], [/oo|ou/g, "u"], [/aa/g, "a"], [/ai|ei|ae/g, "e"], [/au|ao/g, "o"], [/m(?=[bp])/g, "n"], [/(.)\1+/g, "$1"], [/a$/, ""]]
  .reduce((a, [r, b]) => a.replace(r, b), s.toLowerCase());
function editDistance(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = q; }
  return p[b.length];
}
async function villageSearch(q) {
  if (!state.places) {
    const d = await fetch("data/places.json").then((r) => r.json());
    state.places = d.rows.map((r) => ({ ...Object.fromEntries(d.cols.map((c, i) => [c, r[i]])), key: soundKey(r[0]) }));
  }
  const l = q.toLowerCase(), k = soundKey(q);
  return state.places.map((p) => {
    const n = p.name.toLowerCase();
    const s = n === l ? 0 : n.startsWith(l) ? 1 : k && p.key === k ? 1.5 : k.length > 2 && p.key.startsWith(k) ? 2 : n.includes(l) ? 3 : k.length > 3 ? 3 + editDistance(k, p.key, 2) : 9;
    return { p, s };
  }).filter((x) => x.s <= (k.length > 5 ? 5 : 4)).sort((a, b) => a.s - b.s || b.p.amount - a.p.amount).slice(0, 12).map((x) => x.p);
}
function wireVillage() {
  const inp = $("#village"), out = $("#village-out");
  let tm, seq = 0;
  const run = async () => {
    const q = inp.value.trim(), me = ++seq;
    if (q.length < 2) { out.innerHTML = ""; return; }
    const l = q.toLowerCase(), key = soundKey(q);
    const seats = state.cons.filter((c) => c.name.toLowerCase().startsWith(l) || (c.name_hi || "").startsWith(q) || (key.length > 2 && soundKey(c.name).startsWith(key)))
      .sort((a, b) => (a.kind === "PC" ? 0 : 1) - (b.kind === "PC" ? 0 : 1)).slice(0, 4);
    const hits = (await villageSearch(q).catch(() => [])).slice(0, 8);
    if (me !== seq) return;
    out.innerHTML = seats.map((c) => `<button type="button" data-seat="${c.id}"><strong>${esc(nm(c))}</strong> <span class="muted">${t(c.kind === "PC" ? "lokSabha" : "vidhanSabha")}</span><span class="r">${t("seatType")}</span></button>`).join("") + (hits.length ? hits.map((p, i) => `<button type="button" data-i="${i}"><strong>${esc(p.name)}</strong> <span class="muted">${p.tehsil ? esc(p.tehsil) + ", " : ""}${esc(p.district)}</span><span class="r">${num(p.works)} ${t("worksN")} · ${amt(p.amount)}</span></button>`).join("") : seats.length ? "" : `<p class="muted">${t("noVillage")}</p>`);
    out.querySelectorAll("button").forEach((b) => b.addEventListener("click", () => { const p = hits[+b.dataset.i]; out.innerHTML = ""; inp.value = ""; b.dataset.seat ? select(b.dataset.seat) : select(p.seat, { place: p.id }, "map"); }));
  };
  inp.addEventListener("input", () => { clearTimeout(tm); tm = setTimeout(run, 180); });
  inp.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); out.querySelector("button")?.click(); } if (e.key === "Escape") out.innerHTML = ""; });
}
wireVillage();
$("#work").addEventListener("close", () => writeHash());
$("#work").addEventListener("click", (e) => { if (e.target === e.currentTarget) e.currentTarget.close(); });
