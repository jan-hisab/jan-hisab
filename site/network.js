// Who gave money to whom. A circle is a person or a body; a line is all the money between two of them, from every seat.
// It starts with a few circles around a centre, each hop a ring further out. Touching a circle opens more of its links,
// largest first, until none is left; circles and lines can be moved; the picture can be moved, zoomed and made full screen.
// Data: janhisab/graph.py says what is in a circle and a line, and which file has all the links of a circle.
// Words come from TXT in simple.js; the same facts are in the sheet as text.
"use strict";

const KINDS = "gmdop";                 // the order the money goes through: ministry, MP, district, office, payee
const NETS = new Map();                // page -> its network as the visitor left it, so that nothing is lost when the page is written again
const KNOWN = { n: new Map(), e: new Map(), of: new Map(), files: new Set(), q: new Map() };     // every circle and line loaded so far
const SCALE = 2.5e8;                   // the amount drawn at full size

function learn(part, file) {
  for (const [i, n] of Object.entries(part.n)) KNOWN.n.set(i, n);
  for (const [i, q] of Object.entries(part.q)) KNOWN.q.set(i, q);
  for (const [a, b, amount, works, first, last, why, asked, seats, asks] of part.e) {
    const k = `${a}>${b}`;
    KNOWN.e.set(k, { k, a, b, amount, works, first, last, why: why.map(([w, s, c]) => [part.w[w], s, c]), asked, seats, asks });
    for (const i of [a, b]) { if (!KNOWN.of.has(i)) KNOWN.of.set(i, new Set()); KNOWN.of.get(i).add(k); }
  }
  if (file) KNOWN.files.add(file);
}
const linesOf = (id) => [...(KNOWN.of.get(id) || [])].map((k) => KNOWN.e.get(k)).sort((x, y) => y.amount - x.amount);
const otherEnd = (e, id) => (e.a === id ? e.b : e.a);
// load the file that has every link of this circle
async function near(id) {
  const file = KNOWN.n.get(id)[3];
  if (!file || KNOWN.files.has(file)) return;
  const d = await get(`${file}.json`);
  learn(d.net || d, file);
}
const nodeName = (id) => { const T = S(), n = KNOWN.n.get(id); return id === "g" ? T.net.gov : nice(n[0]) || (id[0] === "m" ? T.mp : T.net.unnamed); };
// how much of its money has a question (graph.py): 2 most of it and a crore or more, 1 some of it, 0 nothing found
const level = (id) => KNOWN.n.get(id)[5] || 0, rate = (e) => (e.asked >= 1e7 && e.asked > e.amount / 2 ? 2 : e.asked >= e.amount / 10 && e.asked ? 1 : 0);
const say = (id) => S().net.risk[level(id)] && (KNOWN.n.get(id)[6] && !level(id) ? S().net.little : S().net.risk[level(id)]);
// why a circle or a line has its colour: the signs on which it is far from others like it, each with both numbers side by side
// (reasons.py finds them), then the rule that gives the colour, then the works behind it
function signHTML([sign, here, usual, high, k, n, place, sum], office, like) {
  const N = S().net, days = sign === "fast", top = days ? Math.max(here, usual) : 1, show = (v) => (days ? N.days(Math.round(v)) : pc(v));
  const where = sign === "one" && !office ? "" : (index.find((r) => r[0].startsWith(`${place}.`)) || [])[2], big = sign === "one" && !office;
  const bar = (words, v, c) => `<div class="cmp ${c}"><span>${esc(words)}</span><u><i style="width:${Math.max(1, (100 * v) / top)}%"></i></u><b>${show(v)}</b></div>`;
  return `<li><strong>${esc(N.sign[sign]({ k: num(k), n: num(n), p: pc(here), d: Math.round(here), office, seat: seatOf(place)?.[1] ?? "" }))}</strong>
    ${bar(office ? N.thisOffice : N.thisName, here, "me1")}${bar(big ? N.bigName : N.others1(where, office), usual, "")}
    <p>${big ? "" : `${N.rare(Math.round(100 * high), days)} `}${esc(N.askWhy[sign](sum ? rupees(sum) : like))}</p></li>`;
}
function whyHTML(lv, asked, amount, asks, seat, all, found, office = false) {
  if (!asks?.length || asked < 1) return "";
  const T = S(), N = T.net, signs = found || [], like = short(asks.map((a) => KNOWN.q.get(a[0])).find((q) => q.q === "same")?.words ?? ""), list = all ? asks : asks.slice(0, 2);
  const words = (q) => (q.q === "same" ? (signs.length ? `“${short(q.words)}”` : T.sameBody(q)) : q.q === "price" ? `${T.price(q)}. ${N.dear(rupees(q.high.unit), rupees(q.low.unit))}` : `${N.one(nice(q.name))} ${q.odd.slice(0, 2).map((k) => T.facts[k](q)).join(" ")}`);
  return `<div class="why${lv === 2 ? " high" : ""}"><h4>${N.whyT[lv]}</h4>${signs.length ? `<ol class="signs">${signs.map((x) => signHTML(x, office, like)).join("")}</ol>` : found ? `<p>${N.noSign}</p>` : ""}
    <p class="rule">${N.rule[lv](money(asked), pc(asked / amount))}</p><h5>${N.theWorks}</h5><ol>${list.map(([id, v, n]) => {
    const q = KNOWN.q.get(id);
    return `<li><b>${money(v)}</b> <small>${[n < q.n && q.q !== "price" ? N.part(num(n), num(q.n)) : T.nworks(n), q.seat !== seat && seatOf(q.seat)?.[1]].filter(Boolean).map(esc).join(" · ")}</small><p>${esc(words(q))}</p><a href="#s/${esc(q.seat)}/${esc(id)}">${N.seeWorks}</a></li>`;
  }).join("")}</ol>${asks.length > list.length ? `<button type="button" class="btn" data-act="whys">${N.moreWhy(asks.length - list.length)}</button>` : ""}<p class="soft">${asks.reduce((s, a) => s + a[1], 0) > asked + asks.length ? `${N.twice} ` : ""}${N.noProof}</p></div>`;
}

function netHTML(net, inward) {
  const T = S().net, li = (c, words) => `<li class="${c}"><i></i>${words}</li>`, b = (act, words, label) => `<button type="button" data-act="${act}"${label ? ` aria-label="${label}" title="${label}"` : ""}>${words}</button>`;
  return `<section class="net" aria-label="${T.title}"><p class="soft">${inward ? T.hintP : T.hint}</p>
    <div class="tools">${b("out", "−", T.zoomOut)}${b("in", "+", T.zoomIn)}${b("fit", T.fit)}${b("full", T.full)}${b("reset", "↺", T.reset)}</div>
    <ul class="types">${[0, 1, 2].map((v) => li(`round c${v}`, v ? T.risk[v] : T.blue)).join("")}${li("round cx", T.unrated)}</ul><ul class="types">${(inward ? [4, 3, 2, 1] : [1, 2, 3, 4]).map((i) => li(`l${i}`, T.kinds[i])).join("")}</ul>
    <div class="web"><svg aria-hidden="true"><g class="rings"></g><g class="lines"></g></svg><div class="nodes"></div></div><div class="sheet" hidden></div>
    <p class="soft key1">${T.risks} ${T.ends} ${T.totals}</p></section>`;
}

// the first picture: a tree around the centre, every branch as wide as what hangs from it
function begin(net, page) {
  const G = { page, net, nodes: new Map(), bend: new Map(), view: null, pick: null, open: false, moved: false, size: null };
  const inward = net.start[0][0] === "p", hop = (i) => (inward ? 4 - KINDS.indexOf(i[0]) : KINDS.indexOf(i[0]));
  net.start.forEach((i) => G.nodes.set(i, { id: i, hop: hop(i), from: null, x: 0, y: 0 }));
  const up = new Map(), kids = new Map();
  for (const n of G.nodes.values()) if (n.hop) {
    const p = linesOf(n.id).map((e) => otherEnd(e, n.id)).find((i) => G.nodes.get(i)?.hop === n.hop - 1);
    if (p) { up.set(n.id, p); kids.set(p, [...(kids.get(p) || []), n.id]); }
  }
  const wide = (i) => (kids.get(i) || []).reduce((s, c) => s + wide(c), 0) || 1;
  const place = (i, a, b) => { const n = G.nodes.get(i); n.angle = (a + b) / 2; let at = a; for (const c of kids.get(i) || []) { const w = ((b - a) * wide(c)) / wide(i); place(c, at, at + w); at += w; } };
  place(net.start[0], -Math.PI / 2, 1.5 * Math.PI);
  return G;
}

function mountNet(el, net, page, first) {
  const T = S(), web = el.querySelector(".web"), svg = el.querySelector("svg"), rings = svg.querySelector(".rings"), body = svg.querySelector(".lines"), box = el.querySelector(".nodes"), sheet = el.querySelector(".sheet");
  learn(net, page[0] === "p" && page[1] === "/" ? `payee/${page.slice(2)}` : `seat/${page}`);
  let G = NETS.get(page), W = 0, H = 0, wide = false, frame = 0, drag = null, still = false, busy = null, failed = null, slide = null;
  const buttons = new Map(), paths = new Map(), sizes = new Map(), seat = page.includes("/") ? null : page, state = page.split(".")[0];

  // ---- where things are
  const measure = () => { W = web.clientWidth; wide = W >= 560; H = el.classList.contains("full") ? web.clientHeight : Math.round(Math.min(innerHeight * .8, wide ? 640 : 600)); if (!el.classList.contains("full")) web.style.height = `${H}px`; svg.setAttribute("viewBox", `0 0 ${W} ${H}`); };
  const gap = () => G.size || (G.size = (() => { const most = Math.max(...[...G.nodes.values()].map((n) => n.hop), 1); return [(W / 2 - (wide ? 90 : 42)) / most, (H / 2 - 44) / most].map((v, i, a) => Math.max(34, wide ? Math.min(...a) : v)); })());
  const ring = () => { const count = [], out = [0], g = gap(), mid = (g[0] + g[1]) / 2; for (const n of G.nodes.values()) count[n.hop] = (count[n.hop] || 0) + 1; for (let h = 1; h < count.length; h++) out[h] = Math.max(out[h - 1] + 1, ((count[h] || 0) * (wide ? 84 : 54)) / (2 * Math.PI * mid)); return out; };
  const radius = (id) => { const big = wide ? 28 : 20; return Math.max(6.5, big * Math.sqrt(Math.min(1, KNOWN.n.get(id)[1] / SCALE))) * Math.max(.75, Math.min(1.25, Math.sqrt(G.view?.k || 1))); };
  const spot = (n) => [(n.x - G.view.x) * G.view.k + W / 2, (n.y - G.view.y) * G.view.k + H / 2];
  const world = (x, y) => [(x - W / 2) / G.view.k + G.view.x, (y - H / 2) / G.view.k + G.view.y];
  const shown = () => { const out = []; for (const i of G.nodes.keys()) for (const k of KNOWN.of.get(i) || []) { const e = KNOWN.e.get(k); if (e.a === i && G.nodes.has(e.b)) out.push(e); } return out; };
  const hidden = (id) => KNOWN.n.get(id)[3] ? KNOWN.n.get(id)[2] - [...(KNOWN.of.get(id) || [])].filter((k) => G.nodes.has(otherEnd(KNOWN.e.get(k), id))).length : 0;

  // circles keep to their ring, near those they are tied to, and off each other; what the visitor moved stays
  const step = (a) => {
    const all = [...G.nodes.values()], R = ring(), [gx, gy] = gap(), bw = wide ? 104 : 64, bh = wide ? 54 : 46;
    for (const e of shown()) {
      const p = G.nodes.get(e.a), q = G.nodes.get(e.b), dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || 1, want = Math.max(Math.hypot(gx, gy) * .8, p.from === q.id ? p.far : q.from === p.id ? q.far : 0), f = (.05 * a * Math.max(0, d - want)) / d;
      if (!p.pin) { p.x += dx * f; p.y += dy * f; } if (!q.pin) { q.x -= dx * f; q.y -= dy * f; }
    }
    for (const n of all) if (!n.pin && !n.free) { const r = Math.hypot(n.x / gx, n.y / gy) || .01, f = 1 + (.22 * a * (R[n.hop] - r)) / r; n.x *= f; n.y *= f; }
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const p = all[i], q = all[j]; let dx = (q.x - p.x) / bw, dy = (q.y - p.y) / bh; const d = Math.hypot(dx, dy);
      if (d >= 1 || (p.pin && q.pin)) continue;
      if (d < .001) { dx = Math.cos(i + j); dy = Math.sin(i + j); }
      const f = ((1 - d) / Math.max(d, .05)) * .3 * Math.max(a, .25), s = p.pin || q.pin ? 2 : 1;
      if (!p.pin) { p.x -= dx * f * bw * s; p.y -= dy * f * bh * s; } if (!q.pin) { q.x += dx * f * bw * s; q.y += dy * f * bh * s; }
    }
  };
  // the part of the picture that can be seen now: on the screen and not under the sheet
  const room = () => {
    const r = web.getBoundingClientRect(), top = Math.max(0, -r.top), end = Math.min(H, innerHeight - r.top, sheet.hidden ? H : sheet.getBoundingClientRect().top - r.top);
    return end - top > 180 ? [top, end] : [0, H];
  };
  const fit = (list, most = 1.3, seen = room()) => {
    const xs = list.map((n) => n.x), ys = list.map((n) => n.y), [top, end] = seen, px = wide ? 84 : 44, x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const k = Math.max(.2, Math.min(most, (W - 2 * px) / Math.max(1, x1 - x0), (end - top - 84) / Math.max(1, y1 - y0)));
    return { k, x: (x0 + x1) / 2, y: (y0 + y1) / 2 + (H / 2 - (top + end) / 2) / k };
  };
  const look = (v) => {
    if (calm() || !G.view) { G.view = v; return draw(true); }
    slide = { from: { ...G.view }, to: v, at: performance.now() }; run();
  };
  const zoom = (by, x = W / 2, y = H / 2) => { slide = null; const [a, b] = world(x, y), k = Math.max(.2, Math.min(4, G.view.k * by)); G.view = { k, x: a - (x - W / 2) / k, y: b - (y - H / 2) / k }; };

  // ---- drawing: circles and lines are kept, and only moved
  const run = () => { if (!frame) frame = requestAnimationFrame(tick); };
  const tick = (now) => {
    frame = 0;
    if (!el.isConnected) return;
    if (slide) { const t = Math.min(1, (now - slide.at) / 480), e = 1 - (1 - t) ** 3, { from, to } = slide; G.view = { k: from.k * (to.k / from.k) ** e, x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e }; if (t === 1) slide = null; }
    draw(!slide);
    if (slide) run();
  };
  const curve = (e, A, B) => {
    const b = G.bend.get(e.k), k = G.view.k, dx = B[0] - A[0], dy = B[1] - A[1];
    return b ? [(A[0] + B[0]) / 2 + b[0] * k, (A[1] + B[1]) / 2 + b[1] * k] : [(A[0] + B[0]) / 2 - dy * .07, (A[1] + B[1]) / 2 + dx * .07];
  };
  const lit = (e) => !G.pick || (G.pick.includes(">") ? e.k === G.pick : e.a === G.pick || e.b === G.pick);
  function draw(words) {
    const at = new Map(), g = gap(), R = ring(), [cx, cy] = spot({ x: 0, y: 0 }), list = shown(), on = new Set(list.filter(lit).flatMap((e) => [e.a, e.b]));
    if (G.pick && !G.pick.includes(">")) on.add(G.pick);
    rings.innerHTML = R.slice(1).map((r) => `<ellipse cx="${cx}" cy="${cy}" rx="${r * g[0] * G.view.k}" ry="${r * g[1] * G.view.k}"/>`).join("");
    for (const [i, b] of buttons) if (!G.nodes.has(i)) { b.remove(); buttons.delete(i); }
    for (const n of G.nodes.values()) {
      let b = buttons.get(n.id);
      if (!b) {
        const rec = KNOWN.n.get(n.id); b = document.createElement("button"); b.type = "button"; b.dataset.node = n.id; b.draggable = false;
        b.innerHTML = `<i></i><u></u><span><b>${esc(nodeName(n.id))}</b><em>${money(rec[1])}</em></span>`; box.append(b); buttons.set(n.id, b);
        if (n.fresh && !calm()) b.animate([{ opacity: 0, scale: .3 }, { opacity: 1, scale: 1 }], { duration: 360, delay: n.fresh, fill: "backwards", easing: "ease-out" });
      }
      const p = spot(n), r = radius(n.id), more = busy === n.id ? "…" : hidden(n.id) > 0 ? `+${hidden(n.id)}` : "";
      at.set(n.id, { p, r }); b.style.cssText = `transform:translate(${p[0] - r}px,${p[1] - r}px);width:${2 * r}px;height:${2 * r}px`;
      b.className = `nd l${KINDS.indexOf(n.id[0])}${G.pick && !on.has(n.id) ? " dim" : ""}${n.id === G.pick ? " me" : ""}${level(n.id) ? ` v${level(n.id)}` : ""}`;
      b.setAttribute("aria-pressed", n.id === G.pick); b.setAttribute("aria-label", `${nodeName(n.id)}, ${money(KNOWN.n.get(n.id)[1])}${"op".includes(n.id[0]) ? `. ${say(n.id)}` : ""}${more ? `. ${T.net.more(hidden(n.id))}` : ""}`);
      if (b.children[1].textContent !== more) b.children[1].textContent = more;
    }
    const keep = new Set(list.map((e) => e.k)), cap = wide ? 20 : 14;
    for (const [k, x] of paths) if (!keep.has(k)) { x.remove(); paths.delete(k); }
    let drops = 0;
    for (const e of list.sort((a, b) => b.amount - a.amount)) {
      const A = at.get(e.a), B = at.get(e.b), c = curve(e, A.p, B.p), d = `M${A.p.map((v) => v.toFixed(1))}Q${c.map((v) => v.toFixed(1))} ${B.p.map((v) => v.toFixed(1))}`, w = Math.min(cap, Math.max(1.6, (cap * e.amount) / SCALE));
      let x = paths.get(e.k);
      if (!x) {
        x = document.createElementNS("http://www.w3.org/2000/svg", "g"); const n = paths.size;
        x.innerHTML = `<path class="ln" pathLength="1" stroke="var(${["--ln", "--h2", "--red"][rate(e)]})"/><path class="drop" style="animation-duration:${1.6 + ((n * 5) % 7) / 10}s;animation-delay:-${((n * 3) % 16) / 10}s"/><path class="hit" data-line="${esc(e.k)}"/>`;
        body.append(x); paths.set(e.k, x);
        // a new line grows out of the circle that was there first
        const late = Math.max(G.nodes.get(e.a).fresh || 0, G.nodes.get(e.b).fresh || 0), back = (G.nodes.get(e.a).fresh || 0) > (G.nodes.get(e.b).fresh || 0);
        if (late && !calm()) x.firstChild.animate([{ strokeDasharray: "0 1", strokeDashoffset: back ? -1 : 0 }, { strokeDasharray: "1 1", strokeDashoffset: 0 }], { duration: 420, delay: Math.max(0, late - 260), fill: "backwards" });
      }
      const yes = lit(e), [ln, drop, hit] = x.children;
      ln.setAttribute("d", d); hit.setAttribute("d", d); ln.setAttribute("class", `ln${yes ? "" : " dim"}${e.k === G.pick ? " me" : ""}`); ln.setAttribute("stroke-width", w); hit.setAttribute("stroke-width", Math.max(18, w));
      if (yes && drops++ < 60) { drop.setAttribute("d", d); drop.setAttribute("stroke-width", Math.min(5, Math.max(2.2, w * .4))); drop.style.display = ""; } else drop.style.display = "none";
    }
    // the record ends at the names paid: a dotted end that leads nowhere
    let ends = "";
    for (const n of G.nodes.values()) if (n.id[0] === "p") { const { p, r } = at.get(n.id), c = G.nodes.values().next().value.id === n.id, a = c ? Math.PI / 2 : Math.atan2(n.y, n.x); ends += `M${p[0] + r * Math.cos(a)},${p[1] + r * Math.sin(a)}l${17 * Math.cos(a)},${17 * Math.sin(a)}`; }
    rings.innerHTML += `<path class="end" d="${ends}"/>`;
    // a handle in the middle of the line that is touched
    let grip = box.querySelector(".grip"); const e = G.pick?.includes(">") && keep.has(G.pick) ? KNOWN.e.get(G.pick) : null;
    if (e) { if (!grip) { grip = document.createElement("button"); grip.type = "button"; grip.className = "grip"; grip.setAttribute("aria-label", T.net.bend); box.append(grip); } const A = at.get(e.a).p, B = at.get(e.b).p, c = curve(e, A, B); grip.style.transform = `translate(${(A[0] + B[0]) / 4 + c[0] / 2 - 22}px,${(A[1] + B[1]) / 4 + c[1] / 2 - 22}px)`; } else grip?.remove();
    if (words) label(at);
    el.querySelector('[data-act="reset"]').style.visibility = G.moved ? "" : "hidden";
  }
  // words go where they cover least: below, above or beside the circle; the largest amounts choose first
  const label = (at) => {
    const taken = [...at].flatMap(([i, { p, r }]) => { const n = buttons.get(i).children[1].textContent.length, x = p[0] + .44 * r, y = p[1] - .44 * r; return [[p[0] - r, p[1] - r, p[0] + r, p[1] + r, 3], ...(n ? [[x, y - 17, x + 10 + 7 * n, y]] : [])]; }), cover = (a, b) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
    const near1 = new Set(G.pick ? shown().filter(lit).flatMap((e) => [e.a, e.b]) : []), rank = (i) => (i === G.pick ? 1e3 : near1.has(i) ? 500 : 0) + at.get(i).r;
    [...at.keys()].sort((a, b) => rank(b) - rank(a)).forEach((i) => {
      const { p, r } = at.get(i), t = buttons.get(i).lastElementChild;
      if (!sizes.has(i)) { t.classList.remove("none"); sizes.set(i, [t.offsetWidth, t.offsetHeight]); }
      const [w, h] = sizes.get(i), g = r + 2, up = p[1] < H / 2;
      const best = [[-w / 2, g], [-w / 2, -g - h], [g + 2, -h / 2], [-g - 2 - w, -h / 2], [-.2 * w, g], [-.8 * w, g], [-.2 * w, -g - h], [-.8 * w, -g - h], [g, -h], [g, 0], [-g - w, -h], [-g - w, 0]].map(([x, y], n) => {
        const q = [p[0] + x, p[1] + y, p[0] + x + w, p[1] + y + h], out = p[0] < 0 || p[0] > W || p[1] < 0 || p[1] > H ? 0 : Math.max(0, 2 - q[0]) + Math.max(0, q[2] - W + 2) + Math.max(0, 2 - q[1]) + Math.max(0, q[3] - H + 2);
        return [taken.reduce((s, z) => s + cover(q, z) * (z[4] || 1), 0) + out * 200 + n * 4 + (n < 2 && (n === 1) !== up ? 10 : 0), x, y, q];
      }).sort((x, y) => x[0] - y[0])[0];
      t.style.left = `${best[1] + r}px`; t.style.top = `${best[2] + r}px`;
      const none = i !== G.pick && best[0] > (G.pick && !near1.has(i) ? 60 : w * h * .3); t.classList.toggle("none", none); if (!none) taken.push(best[3]);
    });
  };

  // ---- opening and closing
  const batch = () => (wide ? 8 : 6);
  const open = async (id, only) => {
    busy = id; failed = null; draw(false); show();
    try { await near(id); } catch { failed = id; }
    busy = null;
    if (!el.isConnected || !G.nodes.has(id)) return;
    const from = G.nodes.get(id), list = linesOf(id).filter((e) => !G.nodes.has(otherEnd(e, id)));
    if (id === "g" && seat) list.sort((x, y) => y.b.startsWith(`m-${state}.`) - x.b.startsWith(`m-${state}.`) || y.amount - x.amount);
    const add = (only ? list.filter((e) => otherEnd(e, id) === only) : list.length <= batch() + 2 ? list : list.slice(0, batch())).map((e) => otherEnd(e, id));
    if (!add.length) { draw(true); return show(); }
    // the new ones fan out where there is most room, away from the centre if they can
    const middle = from.hop === 0 && G.nodes.size < 2, a0 = Math.atan2(from.y, from.x), away = middle ? 2 * Math.PI : Math.min(3.4, .5 + add.length * .36), g0 = Math.max(70, Math.hypot(...gap()) * .8, (add.length * (wide ? 92 : 56)) / away);
    const fan = (a, g) => add.map((_, j) => { const t = a + away * ((j + .5) / add.length - .5); return [from.x + g * Math.cos(t), from.y + g * Math.sin(t)]; }), all = [...G.nodes.values()];
    let best = null;
    for (const far of [1, 1.35, 1.8, 2.4]) for (let j = 0; j < 24; j++) {
      const a = a0 + (j * Math.PI) / 12, spots = fan(a, g0 * far), turn = from.hop ? Math.abs(Math.atan2(Math.sin(a - a0), Math.cos(a - a0))) : 0;
      const cost = spots.reduce((c, [x, y]) => c + all.reduce((q, n) => q + Math.max(0, 1 - Math.hypot((n.x - x) / (wide ? 120 : 76), (n.y - y) / (wide ? 64 : 54))), 0), 0) + turn * .35 + (far - 1) * 1.2;
      if (!best || cost < best.cost) best = { cost, spots, far: g0 * far };
    }
    for (const n of all) n.fresh = 0;
    add.forEach((i, j) => G.nodes.set(i, { id: i, hop: from.hop + 1, from: id, free: true, far: best.far, x: best.spots[j][0], y: best.spots[j][1], fresh: 1 + j * 45 }));
    G.moved = true; show();
    // where everything will come to rest is worked out first, so that the view goes straight there
    const see = () => { const all = [...G.nodes.values()], whole = fit(all); return whole.k >= (wide ? .8 : 1) ? whole : fit([from, ...linesOf(id).map((e) => G.nodes.get(otherEnd(e, id))).filter(Boolean)]); };
    const old = spots(); for (let i = 0; i < 150; i++) step(.97 ** i); const to = see(), end = spots();
    if (calm()) { G.view = to; draw(true); } else { for (const n of G.nodes.values()) [n.x, n.y] = old.get(n.id); glide(old, end); look(to); }
  };
  const spots = () => new Map([...G.nodes.values()].map((n) => [n.id, [n.x, n.y]]));
  let gliding = 0;
  const glide = (a, b) => {
    const t0 = performance.now(), my = ++gliding;
    const go = (now) => { if (my !== gliding || !el.isConnected) return; const t = Math.min(1, Math.max(0, now - t0) / 520), e = 1 - (1 - t) ** 3; for (const n of G.nodes.values()) if (a.has(n.id) && b.has(n.id) && !(drag?.group || []).includes(n)) { const [p, q] = [a.get(n.id), b.get(n.id)]; n.x = p[0] + (q[0] - p[0]) * e; n.y = p[1] + (q[1] - p[1]) * e; } if (t < 1) requestAnimationFrame(go); draw(t === 1); };
    requestAnimationFrame(go);
  };
  const close = (id) => { const drop = (i) => { for (const n of [...G.nodes.values()]) if (n.from === i) { G.nodes.delete(n.id); drop(n.id); } }; drop(id); if (G.pick && !G.pick.split(">").every((i) => G.nodes.has(i))) G.pick = id; draw(true); show(); look(fit([...G.nodes.values()])); };
  const opened = (id) => [...G.nodes.values()].some((n) => n.from === id);

  // ---- the words for what is touched
  const show = () => {
    const pick = G.pick, N = T.net; sheet.hidden = !pick; if (G.whyOf !== pick) { G.whyOf = pick; G.whys = false; }
    if (!pick) return;
    let h;
    const li = (words, v, k) => `<li>${k ? `<button type="button" data-row="${esc(k)}">` : ""}<span>${words}</span><b>${money(v)}</b>${k ? "</button>" : ""}</li>`;
    if (pick.includes(">")) {
      const e = KNOWN.e.get(pick), when = e.first ? (e.first === e.last ? date(e.first) : `${date(e.first)} – ${date(e.last)}`) : "";
      h = `<h3>${esc(nodeName(e.a))} → ${esc(nodeName(e.b))}</h3><p class="amt">${money(e.amount)}${e.works ? ` <small>${T.nworks(e.works)}</small>` : ""}</p>${whyHTML(rate(e), e.asked, e.amount, e.asks, seat, G.whys)}<p>${N.act[KINDS.indexOf(e.b[0])]}</p>
        ${e.why.length ? `<h4>${N.why}</h4><ul class="key">${e.why.map(([n, s, c]) => li(`${esc(n || N.unnamed)}<small>${T.nworks(c)}</small>`, s)).join("")}</ul>` : ""}${when ? `<h4>${N.when}</h4><p>${when}</p>` : ""}
        ${e.seats.length > 1 ? `<h4>${N.seats}</h4><ul class="key">${e.seats.slice(0, 6).map(([s, v]) => li(esc(seatOf(s)?.[1] ?? ""), v)).join("")}</ul>` : ""}
`;
    } else {
      const n = KNOWN.n.get(pick), l = KINDS.indexOf(pick[0]), left = hidden(pick), x = n[4], into = linesOf(pick).filter((e) => e.b === pick), out = linesOf(pick).filter((e) => e.a === pick);
      const group = (words, list) => (list.length ? `<h4>${words}</h4><ul class="go2">${list.slice(0, 15).map((e) => li(esc(nodeName(otherEnd(e, pick))), e.amount, e.k)).join("")}</ul>${list.length > 15 ? `<p class="soft">${N.others(list.length - 15)}</p>` : ""}` : "");
      const status = busy === pick ? T.loading : failed === pick ? T.failed : left > 0 ? N.more(left) : N.none;
      h = `<h3>${esc(nodeName(pick))}</h3><p class="ty l${l} ${l > 2 ? `c${level(pick)}` : "cx"}"><i></i>${N.kinds[l]}${l > 2 ? ` · ${say(pick)}` : ""}</p><p class="amt">${money(n[1])}${l === 4 ? ` <small>${T.nworks(x[0])}</small>` : ""}</p>${whyHTML(level(pick), n[6], n[1], n[7], seat, G.whys, n[8], l === 3)}<p>${N.role[l]}${l === 4 && x[1] ? ` ${N.body}` : ""}</p><p class="soft">${status}${l === 4 ? ` ${N.dark1}` : ""}</p>${l === 4 && x[2] ? `<p class="soft">${N.like(x[2].map(([a, v, s]) => `${esc(nice(a) || N.unnamed)} (${[esc(seatOf(s)?.[1] ?? ""), money(v)].filter(Boolean).join(", ")})`))}</p>` : ""}
        <div class="acts">${left > 0 && busy !== pick ? `<button type="button" class="btn full" data-act="more">${failed === pick ? T.again : N.openMore(Math.min(left, left <= batch() + 2 ? left : batch()))}</button>` : ""}${opened(pick) ? `<button type="button" class="btn" data-act="close">${N.close}</button>` : ""}<button type="button" class="btn" data-act="detail" aria-expanded="${G.open}">${G.open ? T.less : N.detail}</button></div>
        ${G.open ? `${group(N.from, into)}${group(N.to, out)}${l === 3 && x[0] ? `<p class="soft">${N.small(x[0], money(x[1]))}</p>` : ""}${(l === 1 || l === 2) && x[x.length - 1] >= 1 ? `<p class="soft">${N.left[l](money(x[x.length - 1]))}</p>` : ""}
          ${l === 1 && x[0] !== seat ? `<p><a class="btn" href="#s/${x[0]}">${N.open(esc(seatOf(x[0])?.[1] ?? ""))}</a></p>` : ""}${l === 4 && n[3] && page !== `p/${pick.slice(2)}` ? `<p><a class="btn" href="#p/${pick.slice(2)}">${N.links}</a></p>` : ""}` : ""}`;
    }
    sheet.innerHTML = `<button type="button" class="shut" aria-label="${T.less}">×</button>${h}`;
  };
  const choose = (id) => {
    if (id.includes(">")) { G.pick = G.pick === id ? null : id; G.open = false; draw(true); show(); return; }
    const again = G.pick === id; if (!again) { G.pick = id; G.open = false; sheet.scrollTop = 0; }
    if (hidden(id) > 0) return void open(id);
    if (again) G.pick = null;
    draw(true); show();
  };
  const full = (on) => {
    el.classList.toggle("full", on); document.body.classList.toggle("still", on); el.querySelector('[data-act="full"]').textContent = on ? T.less : T.net.full;
    measure(); sizes.clear(); G.view = fit([...G.nodes.values()], on ? 1.8 : 1.4, on ? room() : [0, H]); draw(true);
  };
  const again = () => { NETS.delete(page); G = begin(net, page); NETS.set(page, G); start(); show(); };

  // ---- touch, mouse and keys. A circle or a line follows the finger; the empty part moves the picture
  const fingers = new Map(), here = (e) => { const r = web.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  web.addEventListener("pointerdown", (e) => {
    if (e.button) return;
    still = false; fingers.set(e.pointerId, here(e));
    if (fingers.size === 2) { const [a, b] = [...fingers.values()]; undo(); drag = { pinch: Math.hypot(a[0] - b[0], a[1] - b[1]), mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], far: true }; return; }
    if (fingers.size > 2) return;
    const nd = e.target.closest("[data-node]"), ln = e.target.closest("[data-line]"), grip = e.target.closest(".grip"), p = here(e);
    drag = { at: p, last: p, id: e.pointerId, on: e.target, far: false, view: { ...G.view } };
    if (nd) {
      // what hangs only from this circle goes with it
      const id = nd.dataset.node, list = shown(), ties = (i) => list.filter((x) => x.a === i || x.b === i).length;
      drag.group = [G.nodes.get(id), ...list.filter((x) => x.a === id || x.b === id).map((x) => otherEnd(x, id)).filter((i) => ties(i) === 1).map((i) => G.nodes.get(i))];
      drag.old = drag.group.map((n) => [n.x, n.y, n.pin]);
    } else if (grip || ln) drag.line = grip ? G.pick : ln.dataset.line;
  });
  const undo = () => { if (!drag?.far) return; if (drag.group) drag.group.forEach((n, i) => ([n.x, n.y, n.pin] = drag.old[i])); else if (!drag.line && drag.view) G.view = drag.view; };
  web.addEventListener("pointermove", (e) => {
    if (!fingers.has(e.pointerId) || !drag) return;
    const p = here(e); fingers.set(e.pointerId, p);
    if (drag.pinch) {
      if (fingers.size < 2) return;
      const [a, b] = [...fingers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      zoom(d / drag.pinch, ...mid); G.view.x -= (mid[0] - drag.mid[0]) / G.view.k; G.view.y -= (mid[1] - drag.mid[1]) / G.view.k; drag.pinch = d; drag.mid = mid; still = true; return draw(false);
    }
    if (e.pointerId !== drag.id) return;
    if (!drag.far) { if (Math.hypot(p[0] - drag.at[0], p[1] - drag.at[1]) < 6) return; drag.far = still = true; slide = null; gliding++; web.classList.add("moving"); try { (drag.on.closest("[data-node], .grip") || web).setPointerCapture(e.pointerId); } catch { /* the finger is already gone */ } }
    const dx = (p[0] - drag.last[0]) / G.view.k, dy = (p[1] - drag.last[1]) / G.view.k; drag.last = p;
    if (drag.group) { G.moved = true; drag.group.forEach((n) => { n.x += dx; n.y += dy; n.pin = true; n.fresh = 0; }); }
    else if (drag.line) {
      const x = KNOWN.e.get(drag.line), A = spot(G.nodes.get(x.a)), B = spot(G.nodes.get(x.b)), c = curve(x, A, B); G.moved = true;
      G.bend.set(drag.line, [(c[0] - (A[0] + B[0]) / 2) / G.view.k + 2 * dx, (c[1] - (A[1] + B[1]) / 2) / G.view.k + 2 * dy]);
    } else { G.view.x -= dx; G.view.y -= dy; }
    draw(false);
  });
  const lift = (e) => {
    if (!fingers.delete(e.pointerId) || !drag) return;
    if (e.type === "pointercancel") undo();
    web.classList.remove("moving");
    if (drag.far) draw(true);
    if (!fingers.size || !drag.pinch) drag = null;
  };
  for (const k of ["pointerup", "pointercancel"]) web.addEventListener(k, lift);
  web.addEventListener("pointerleave", (e) => { if (!drag?.far) lift(e); });
  let quiet = 0;
  web.addEventListener("wheel", (e) => { if (!e.ctrlKey && !e.metaKey && !el.classList.contains("full")) return; e.preventDefault(); const [x, y] = here(e); zoom(Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0016) * (e.deltaMode ? 30 : 1)), x, y); draw(false); clearTimeout(quiet); quiet = setTimeout(() => el.isConnected && draw(true), 160); }, { passive: false });
  el.addEventListener("click", (e) => {
    if (still) { still = false; if (e.target.closest(".web")) return; }
    const act = e.target.closest("[data-act]")?.dataset.act, row = e.target.closest("[data-row]")?.dataset.row, line = e.target.closest("[data-line]"), nd = e.target.closest("[data-node]");
    if (e.target.closest(".shut")) { const was = G.pick; G.pick = null; draw(true); show(); buttons.get(was)?.focus({ preventScroll: true }); }
    else if (act === "in" || act === "out") { zoom(act === "in" ? 1.35 : 1 / 1.35); draw(true); }
    else if (act === "fit") look(fit([...G.nodes.values()], el.classList.contains("full") ? 1.8 : 1.4));
    else if (act === "full") full(!el.classList.contains("full"));
    else if (act === "reset") again();
    else if (act === "more") open(G.pick);
    else if (act === "close") close(G.pick);
    else if (act === "whys") { const n = sheet.querySelectorAll(".why li a").length; G.whys = true; show(); sheet.querySelectorAll(".why li a")[n]?.focus({ preventScroll: true }); }
    else if (act === "detail") { G.open = !G.open; if (G.open) near(G.pick).then(() => el.isConnected && show(), () => {}); show(); sheet.querySelector('[data-act="detail"]').focus({ preventScroll: true }); }
    else if (row) { const x = KNOWN.e.get(row), i = otherEnd(x, G.pick), go = () => { G.pick = row; G.open = false; draw(true); show(); sheet.scrollTop = 0; }; if (G.nodes.has(i)) go(); else open(G.pick, i).then(() => G.nodes.has(i) && go()); }
    else if (line) choose(line.dataset.line);
    else if (nd) choose(nd.dataset.node);
    else if (e.target.closest(".web") && !e.target.closest(".grip") && G.pick) { G.pick = null; draw(true); show(); }
  });
  el.addEventListener("keydown", (e) => {
    const nd = e.target.closest?.("[data-node]"), by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (e.key === "Escape") { if (G.pick) { G.pick = null; draw(true); show(); } else if (el.classList.contains("full")) full(false); }
    else if (by && (nd || e.target.closest?.(".grip"))) {
      e.preventDefault(); G.moved = true; const d = 18 / G.view.k;
      if (nd) { const n = G.nodes.get(nd.dataset.node); n.x += by[0] * d; n.y += by[1] * d; n.pin = true; }
      else { const x = KNOWN.e.get(G.pick), A = spot(G.nodes.get(x.a)), B = spot(G.nodes.get(x.b)), c = curve(x, A, B); G.bend.set(G.pick, [(c[0] - (A[0] + B[0]) / 2) / G.view.k + by[0] * d * 2, (c[1] - (A[1] + B[1]) / 2) / G.view.k + by[1] * d * 2]); }
      draw(true);
    }
  });

  // ---- begin, or go on where the visitor left it
  const start = () => {
    const [gx, gy] = gap(), R = ring();
    for (const n of G.nodes.values()) { n.x = gx * R[n.hop] * Math.cos(n.angle || 0); n.y = gy * R[n.hop] * Math.sin(n.angle || 0); n.pin = n.hop === 0; n.far = 0; }
    for (let i = 0; i < 90; i++) step(.96 ** i);
    G.view = fit([...G.nodes.values()], 1.4, [0, H]); draw(true);
  };
  measure();
  if (!G) { G = begin(net, page); NETS.set(page, G); start(); } else { G.view = G.view || fit([...G.nodes.values()]); draw(true); show(); }
  // coming from a payee's page: "@id" is lit here, and brought in when it is not among the first
  if (first) (async () => {
    const id = `p-${first}`;
    try {
      if (!G.nodes.has(id)) {
        if (!KNOWN.n.has(id)) learn((await get(`payee/${first}.json`)).net, `payee/${first}`);
        await near(id); const e = linesOf(id).find((x) => x.seats.some(([s]) => s === seat)) || linesOf(id)[0]; await near(e.a);
        const up = linesOf(e.a).find((x) => x.b === e.a); if (!el.isConnected) return;
        if (!G.nodes.has(up.a)) await open(linesOf(up.a).find((x) => x.b === up.a && G.nodes.has(x.a))?.a || "g", up.a);
        if (!G.nodes.has(e.a)) await open(up.a, e.a);
        await open(e.a, id);
      }
    } catch { /* the page is still whole without it */ }
    if (el.isConnected && G.nodes.has(id)) { G.pick = id; draw(true); show(); look(fit([...G.nodes.values()])); }
  })();
  let width = W;
  new ResizeObserver(() => { if (el.isConnected && (web.clientWidth !== width || (el.classList.contains("full") && web.clientHeight !== H))) { width = web.clientWidth; measure(); sizes.clear(); G.view = fit([...G.nodes.values()], 1.4, [0, H]); draw(true); } }).observe(web);
  document.fonts?.ready.then(() => { if (el.isConnected) { sizes.clear(); draw(true); } });
  // the money moves only while it can be seen; the first time it also runs out from the centre, hop by hop
  new IntersectionObserver(([x]) => {
    el.classList.toggle("run", x.isIntersecting);
    if (!x.isIntersecting || G.played || calm() || G.pick) return;
    G.played = true;
    for (const [i, b] of buttons) b.animate([{ opacity: 0, scale: .4 }, { opacity: 1, scale: 1 }], { duration: 380, delay: 420 * G.nodes.get(i).hop, fill: "backwards", easing: "ease-out" });
    for (const [k, p] of paths) { const [a, b] = k.split(">").map((i) => G.nodes.get(i).hop); p.firstChild.animate([{ strokeDasharray: "0 1", strokeDashoffset: a > b ? -1 : 0 }, { strokeDasharray: "1 1", strokeDashoffset: 0 }], { duration: 420, delay: 420 * Math.min(a, b) + 120, fill: "backwards" }); }
  }).observe(el);
}
// leaving the page while the picture fills the screen
addEventListener("hashchange", () => document.body.classList.remove("still"));

// a payee's links at a glance: one ray for each seat that paid it
function star(n) {
  const k = Math.min(n, 28), ray = (i) => { const a = (2 * Math.PI * i) / k - Math.PI / 2, x = 32 + 27 * Math.cos(a), y = 32 + 27 * Math.sin(a); return `<path d="M32,32L${x.toFixed(1)},${y.toFixed(1)}"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${k > 16 ? 2.2 : 3.4}"/>`; };
  return `<svg class="star" viewBox="0 0 64 64" aria-hidden="true">${Array.from({ length: k }, (_, i) => ray(i)).join("")}<circle class="c" cx="32" cy="32" r="8"/></svg>`;
}
