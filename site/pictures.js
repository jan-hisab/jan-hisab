// The two pictures of the front page. Both show real amounts, to scale.
//   network: everyone a seat's money passed through, from the ministry to the names that were paid.
//   block: one amount, cut into works. The same squares can be cut by person, office, kind of work or year.
// Words come from TXT in simple.js. Every picture has the same facts as text beside it.
"use strict";

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const ink = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

// ------------------------------------------------------------ block
// how the money can be cut; for each square: [group, words of the group]
const CUTS = {
  who: (b, c) => (c[2] < 0 ? null : nice(b.who[c[2]])),
  office: (b, c) => (c[3] < 0 ? null : b.office[c[3]]),
  what: (b, c) => { const k = b.works[c[0]][3]; return k < 0 ? null : b.what[k]; },
  seat: (b, c) => seatOf(b.seat[b.works[c[0]][4]])?.[1] ?? null,
  when: (b, c) => b.works[c[0]][1]?.slice(0, 4) ?? null,
  done: (b, c) => S()[b.works[c[0]][2] ? "done" : "open"],
};
const ORDER = { same: ["who", "when", "done"], name: ["office", "what", "seat", "when", "done"] };

// what makes a part: its words, but two payees with one name stay two
const same = (b, cut, c) => (cut === "who" && c[2] >= 0 ? c[2] : CUTS[cut](b, c));
// largest part first; after `most` parts the rest is one part, "others"
function parts(b, cut, most = 4) {
  const g = new Map();
  b.cells.forEach((c, i) => { const k = CUTS[cut](b, c), id = same(b, cut, c); if (!g.has(id)) g.set(id, { k, sum: 0, cells: [], works: new Set() }); const p = g.get(id); p.sum += c[1]; p.cells.push(i); p.works.add(c[0]); });
  const all = [...g.values()].sort((x, y) => (x.k === null) - (y.k === null) || y.sum - x.sum);
  if (all.length <= most + 1 && all.every((p) => p.k !== null) && all.length <= most) return all;
  const rest = all.slice(most).concat(all.slice(0, most).filter((p) => p.k === null)), top = all.slice(0, most).filter((p) => p.k !== null);
  if (rest.length) top.push({ k: null, n: rest.length, sum: rest.reduce((s, p) => s + p.sum, 0), cells: rest.flatMap((p) => p.cells), works: new Set(rest.flatMap((p) => [...p.works])) });
  return top;
}
// a cut is worth offering when it really divides the money; who got it is always worth a look
const cuts = (q, b) => ORDER[q.q].filter((c) => { if (c === "who") return true; const p = parts(b, c); return p.length > 1 && p[0].sum < .99 * b.cells.reduce((s, x) => s + x[1], 0); });

// on a seat's page, only what was paid in that seat
function only(b, seat) {
  const s = b.seat.indexOf(seat);
  if (b.seat.length < 2 || s < 0) return b;
  const map = new Map(); b.works.forEach((w, i) => w[4] === s && map.set(i, map.size));
  return { ...b, seat: [seat], works: b.works.filter((w) => w[4] === s).map((w) => [...w.slice(0, 4), 0]), cells: b.cells.filter((c) => map.has(c[0])).map((c) => [map.get(c[0]), ...c.slice(1)]) };
}

// squarified treemap: v sorted from large to small -> rectangles whose area is the value
function squares(v, x, y, w, h) {
  const out = [], total = v.reduce((a, b) => a + b, 0), k = total ? (w * h) / total : 0;
  for (let i = 0; i < v.length;) {
    const side = Math.max(Math.min(w, h), 1e-6);
    let row = 0, n = 0, worst = Infinity;
    while (i + n < v.length) {
      const s = row + v[i + n] * k, d = s / side, next = Math.max(d / ((v[i] * k) / d), ((v[i + n] * k) / d) / d);
      if (next > worst) break;
      worst = next; row = s; n++;
    }
    const d = row / side; let at = 0;
    for (let j = 0; j < n; j++) { const l = d ? (v[i + j] * k) / d : 0; out.push(w >= h ? [x, y + at, d, l] : [x + at, y, l, d]); at += l; }
    if (w >= h) { x += d; w -= d; } else { y += d; h -= d; }
    i += n;
  }
  return out;
}
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

function blockHTML(q, b, small, height) {
  const T = S(), can = cuts(q, b), now = can.includes(chosen[q.id]) ? chosen[q.id] : can[0] || ORDER[q.q][0], p = parts(b, now, small ? 2 : 4);
  const total = b.cells.reduce((s, c) => s + c[1], 0);
  return `<div class="pic" data-pic="${esc(q.id)}" data-cut="${now}" data-most="${small ? 2 : 4}">
    ${!small && can.length > 1 ? `<div class="cuts" role="group" aria-label="${T.cutBy}">${can.map((c) => `<button type="button" data-to="${c}" aria-pressed="${c === now}">${T.cuts[c]}</button>`).join("")}</div>` : `<p class="cap">${T.cuts[now]}</p>`}
    <canvas style="height:${height}px" role="img" aria-label="${esc(`${T.cuts[now]}: ${p.map((x) => `${x.k ?? T.others} ${pc(x.sum / total)}`).join(", ")}`)}"></canvas>
    <p class="tip" aria-live="off">${T.square}</p>
    <ul class="key">${p.map((x, i) => `<li><i style="background:var(--${x.k === null ? "rest" : `h${i + 1}`})"></i><span>${esc(x.k ?? T.others)}<small>${T.nworks(x.works.size)}</small></span><b>${money(x.sum)}</b></li>`).join("")}</ul></div>`;
}
const chosen = {};

function mountBlock(el, q, b, from) {
  const cv = el.querySelector("canvas"), tip = el.querySelector(".tip"), T = S(), g = cv.getContext("2d");
  let at = [], hot = -1, frame = 0;
  const place = () => {
    const W = cv.clientWidth, H = cv.clientHeight, p = parts(b, el.dataset.cut, +el.dataset.most), r = [], gap = p.length > 1 ? 2 : 0;
    // parts from large to small, "others" last whatever its size
    squares(p.map((x) => x.sum), 0, 0, W, H).forEach(([x, y, w, h], i) => {
      const cells = p[i].cells.slice().sort((a, c) => b.cells[c][1] - b.cells[a][1]), color = rgb(ink(p[i].k === null ? "--rest" : `--h${i + 1}`));
      squares(cells.map((c) => b.cells[c][1]), x + gap, y + gap, Math.max(w - 2 * gap, .5), Math.max(h - 2 * gap, .5)).forEach((s, j) => (r[cells[j]] = [...s, ...color]));
    });
    return r;
  };
  const paint = (r) => {
    const d = devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight;
    if (cv.width !== Math.round(W * d)) { cv.width = Math.round(W * d); cv.height = Math.round(H * d); }
    g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H);
    r.forEach(([x, y, w, h, ...c], i) => {
      const s = Math.min(w, h), e = s > 16 ? 1 : s > 5 ? .5 : s > 2.5 ? .3 : 0;        // room between squares, less for small ones
      g.fillStyle = `rgb(${c.map(Math.round).join()})`; g.beginPath();
      g.roundRect(x + e, y + e, Math.max(w - 2 * e, .4), Math.max(h - 2 * e, .4), s > 16 ? 3 : 0); g.fill();
      if (i === hot) { g.lineWidth = 3; g.strokeStyle = ink("--ink"); g.stroke(); }
    });
  };
  const move = (to, old) => {
    cancelAnimationFrame(frame);
    if (!old || calm()) return paint((at = to));
    const t0 = performance.now(), step = (t) => {
      const k = Math.min(1, (t - t0) / 650), e = k < .5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2;
      paint((at = to.map((r, i) => (old[i] ? r.map((v, j) => old[i][j] + (v - old[i][j]) * e) : r))));
      if (k < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  };
  move(place(), from);
  new ResizeObserver(() => { if (cv.isConnected && Math.round(cv.clientWidth * (devicePixelRatio || 1)) !== cv.width) paint((at = place())); }).observe(cv);
  const show = (e) => {
    const o = cv.getBoundingClientRect(), x = e.clientX - o.left, y = e.clientY - o.top, far = (r) => Math.hypot(Math.max(r[0] - x, 0, x - r[0] - r[2]), Math.max(r[1] - y, 0, y - r[1] - r[3]));
    const i = at.reduce((best, r, n) => (far(r) < far(at[best]) ? n : best), 0);        // the square touched, or the nearest
    if (i === hot) return;
    hot = i; paint(at);
    const c = b.cells[i], w = b.works[c[0]];
    tip.textContent = [money(c[1]), c[2] >= 0 && nice(b.who[c[2]]), date(w[1]), b.title[w[0]]].filter(Boolean).join(" · ");
  };
  cv.addEventListener("pointermove", (e) => e.pointerType === "mouse" && show(e)); cv.addEventListener("click", show);
  cv.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") { hot = -1; tip.textContent = T.square; paint(at); } });
  el.addEventListener("click", (e) => {
    const to = e.target.closest("[data-to]");
    if (!to) return;
    chosen[q.id] = to.dataset.to;
    const old = at, box = document.createElement("div"); box.innerHTML = blockHTML(q, b, false, cv.clientHeight);
    const next = box.firstElementChild; el.replaceWith(next); mountBlock(next, q, b, old); next.querySelector(`[data-to="${to.dataset.to}"]`).focus({ preventScroll: true });
  });
}

// two prices for one thing: bars to one scale, the extra in orange
function pricesHTML(q) {
  const T = S(), bar = (s, extra) => `<li><span>${esc(s.words.length > 90 ? `${s.words.slice(0, 88)}…` : s.words)}</span><div class="bar"><i style="width:${(100 * q.low.unit) / q.high.unit}%"></i>${extra ? `<i class="x" style="width:${100 - (100 * q.low.unit) / q.high.unit}%"></i>` : ""}</div><b>${T.each(rupees(s.unit))}</b></li>`;
  return `<ul class="two">${bar(q.low)}${bar(q.high, true)}</ul><p class="tip">${T.extra(q.n)}</p>`;
}

// ------------------------------------------------------------ network
// Circles are everyone the money passed through; lines are the money between them. Both are to scale.
// The centre is the ministry and every hop is a ring further out: MPs, district authorities, offices, names paid, and the
// rim, which is what no record shows. In the network of one payee the payee is the centre: offices, then MPs around it.
// A node is "level.index"; a line is "from>to". Touch a circle: only its money stays lit. Touch a line: what it was for.
const nodeName = (r, id) => {
  const [l, i] = id.split(".").map(Number), T = S();
  if (l === 0) return T.net.gov; if (l === 5) return T.net.unknown;
  const n = [r.mps, r.districts, r.offices, r.names][l - 1][i];
  return n[0] === null ? T.net.rest[l](l === 4 ? n[3] : n[2]) : l === 1 && n[2] ? `${nice(n[0]) || T.mp}, ${seatOf(n[2])?.[1] ?? ""}` : nice(n[0]) || T.net.unnamed;
};
// every line of the network, with its amount; f picks the flows that count
function lines(r, f = () => true) {
  const m = new Map(), add = (a, b, v, asked) => { const k = `${a}>${b}`, x = m.get(k) || [0, 0]; x[0] += v; x[1] += asked; m.set(k, x); };
  if (r.short) { r.flows.filter(f).forEach(([p, , o, n, v, q]) => { add(`1.${p}`, `3.${o}`, v, q); add(`3.${o}`, `4.${n}`, v, q); add(`4.${n}`, "5.0", v, 0); }); return m; }
  r.flows.filter(f).forEach(([p, d, o, n, v, q]) => { add("0.0", `1.${p}`, v, q); if (d >= 0) add(`1.${p}`, `2.${d}`, v, q); if (o >= 0) { add(`2.${d}`, `3.${o}`, v, q); add(`3.${o}`, `4.${n}`, v, q); add(`4.${n}`, "5.0", v, 0); } });
  return m;
}
const through = (id) => { const [l, i] = id.split(".").map(Number); return l === 0 ? () => true : l === 5 ? (f) => f[3] >= 0 : (f) => f[l - 1] === i; };
const NET = { pick: null };      // what is touched: a node, a line or nothing

function netHTML(r) {
  const T = S();
  return `<section class="net" aria-label="${T.net.title}"><p class="soft">${r.short ? T.net.hintP : T.net.hint}</p><div class="web"><svg aria-hidden="true"></svg><div class="nodes"></div></div><div class="sheet" hidden></div>
    ${r.flows.some((f) => f[5] > 0) ? `<p class="soft"><span class="dot"></span>${T.net.orange}</p>` : ""}${!r.short && r.names.some((n) => n[0] !== null && n[4].length) ? `<p class="soft">${T.net.rays}</p>` : ""}</section>`;
}
function mountNet(el, r, seat, first) {
  const T = S(), web = el.querySelector(".web"), svg = el.querySelector("svg"), box = el.querySelector(".nodes"), sheet = el.querySelector(".sheet");
  const all = lines(r), came = new Map(), hot = new Map();
  for (const [k, [v, q]] of all) { const to = k.split(">")[1]; came.set(to, (came.get(to) || 0) + v); hot.set(to, (hot.get(to) || 0) + q); }
  if (r.short) r.mps.forEach((n, i) => came.set(`1.${i}`, n[1])); else came.set("0.0", r.limit);
  const stopped = (l, i) => r.flows.reduce((s, f) => s + (f[l - 1] === i && f[l] === -1 ? f[4] : 0), 0);
  const isHot = (v, q) => q > v / 2;

  // who stands where: every ring is evenly filled, turned so that each node is near those it gives to
  const rings = r.short ? [[4], [3], [1]] : [[0], [1], [2], [3], [4]], size = [1, r.mps.length, r.districts.length, r.offices.length, r.names.length], turn = 2 * Math.PI;
  const angles = {};
  const mean = (list) => { let x = 0, y = 0; list.forEach(([a, w]) => { x += w * Math.cos(a); y += w * Math.sin(a); }); return Math.atan2(y, x); };
  const spread = (ids, want) => {
    const step = turn / ids.length, order = ids.map((id) => [id, (want(id) + 2 * turn) % turn]).sort((a, b) => a[1] - b[1]), shift = mean(order.map(([, a], n) => [a - n * step, 1]));
    order.forEach(([id], n) => (angles[id] = n * step + (Number.isFinite(shift) ? shift : 0)));
  };
  {
    const ids = (l) => Array.from({ length: size[l] }, (_, n) => `${l}.${n}`), out = rings.map(([l]) => l).reverse(), last = out[0];
    // the outer ring first: neighbours are those who share a giver; then each ring inwards
    const chain = (id) => { const l = +id[0], n = +id.slice(2), f = r.flows.filter((x) => x[l - 1] === n).sort((a, b) => b[4] - a[4])[0] || []; return r.short ? [f[2] ?? 99, n] : [f[1] ?? 99, f[2] ?? 99, n]; };
    const edge = ids(last).sort((a, b) => { const x = chain(a), y = chain(b); return x[0] - y[0] || x[1] - y[1] || (x[2] ?? 0) - (y[2] ?? 0); });
    edge.forEach((id, n) => (angles[id] = -Math.PI / 2 + (turn * (n + .5)) / edge.length));
    out.slice(1).forEach((l, n) => { const to = out[n]; if (size[l] > 1 || l !== rings[0][0]) spread(ids(l), (id) => mean([...all].filter(([k]) => k.split(">").includes(id) && k.split(">").some((x) => +x[0] === to)).map(([k, [v]]) => [angles[k.split(">").find((x) => x !== id)], v]))); });
  }
  let at = {}, H = 0;
  const draw = () => {
    const W = web.clientWidth, wide = W >= 560, pick = NET.pick, node = pick && !pick.includes(">") ? pick : null, big = wide ? 30 : 20;
    const lit = pick ? lines(r, node ? through(node) : (() => { const [a, b] = pick.split(">").map(through); return (f) => a(f) && b(f); })()) : all;
    const rim = wide ? 34 : 22, X = W / 2 - (wide ? 90 : 34), Y = wide ? X : r.short ? 215 : 292, cx = W / 2, far = rings.length - 1;
    H = 2 * (Y + rim + (wide ? 34 : 40)); const cy = H / 2, max = r.short ? r.paid : r.limit;
    web.style.height = `${H}px`;
    const spot = (a, k) => [cx + X * k * Math.cos(a), cy + Y * k * Math.sin(a)], R = (id) => Math.max(wide ? 7 : 6, big * Math.sqrt(Math.min(1, (came.get(id) || 0) / max)));
    at = {};
    rings.forEach(([l], n) => { for (let i = 0; i < size[l]; i++) { const id = `${l}.${i}`, a = angles[id] || 0, k = n / far, [x, y] = spot(a, n ? .07 + .93 * k : 0); at[id] = { x, y, a, k: n ? .07 + .93 * k : 0, r: R(id), ring: n }; } });
    // what is not public: beyond the last names, or beside the payee in the middle
    if (r.paid) { const a = r.short ? Math.PI / 2 : Math.PI / 2, k = r.short ? .27 : 1 + rim / Y, [x, y] = spot(a, k); at["5.0"] = { x, y, a, k, r: wide ? 15 : 13, ring: far + 1 }; }
    box.innerHTML = Object.entries(at).map(([id, p]) => {
      const l = +id[0], i = +id.slice(2), v = came.get(id) || 0, on = !pick || [...lit.keys()].some((k) => k.split(">").includes(id)), left = l === 1 || l === 2 ? stopped(l + 1, i) : 0;
      return `<button type="button" class="nd l${l}${on ? "" : " dim"}${id === node ? " me" : ""}${isHot(v, hot.get(id) || 0) && l > 2 && l < 5 ? " hot" : ""}" style="left:${p.x - p.r}px;top:${p.y - p.r}px;width:${2 * p.r}px;height:${2 * p.r}px" data-ring="${p.ring}" data-node="${id}" aria-pressed="${id === node}" aria-label="${esc(`${nodeName(r, id)}${l === 5 ? "" : `, ${money(v)}`}`)}">
        <i>${l === 5 ? "?" : ""}</i><span><b>${esc(nodeName(r, id))}</b>${l === 5 ? "" : `<em>${money(v)}</em>`}${left >= 1e5 && !pick && wide ? `<small>${T.net.left[l](money(left))}</small>` : ""}</span></button>`;
    }).join("");
    // words go where they cover least: below, above, or beside the circle; the largest amounts choose first
    const taken = Object.values(at).map((p) => [p.x - p.r, p.y - p.r, p.x + p.r, p.y + p.r]), cover = (a, b) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
    [...box.children].sort((a, b) => (b.dataset.node === node) - (a.dataset.node === node) || at[b.dataset.node].r - at[a.dataset.node].r).forEach((b) => {
      const p = at[b.dataset.node], t = b.lastElementChild, w = t.offsetWidth, h = t.offsetHeight, g = p.r + 2, up = p.y < cy;
      const tries = [[-w / 2, g], [-w / 2, -g - h], [g + 2, -h / 2], [-g - 2 - w, -h / 2], [-.2 * w, g], [-.8 * w, g], [-.2 * w, -g - h], [-.8 * w, -g - h], [g, -h], [g, 0], [-g - w, -h], [-g - w, 0], [-w / 2, g + 14], [-w / 2, -g - h - 14]].map(([x, y], n) => {
        const q = [p.x + x, p.y + y, p.x + x + w, p.y + y + h], outside = Math.max(0, 2 - q[0]) + Math.max(0, q[2] - W + 2) + Math.max(0, 2 - q[1]) + Math.max(0, q[3] - H + 2);
        return [taken.reduce((s, z) => s + cover(q, z), 0) + outside * 200 + n * 4 + (n < 2 && (n === 1) !== (up && p.ring > 0) ? 10 : 0), x, y, q];
      }).sort((x, y) => x[0] - y[0])[0];
      t.style.left = `${tries[1] + p.r}px`; t.style.top = `${tries[2] + p.r}px`;
      if (tries[0] > w * h * .16 && b.dataset.node !== node) t.classList.add("none"); else taken.push(tries[3]);
    });
    // a line leaves its circle, runs round between the two rings, and turns out to the next one
    const path = (A, B, off = 0) => {
      let d = B.a - A.a; d -= turn * Math.round(d / turn);
      if (A.k === 0 || B.k === 0) return `M${A.x},${A.y}L${B.x},${B.y}`;
      const pts = [], n = 22, m = (A.k + B.k) / 2;
      for (let i = 0; i <= n; i++) { const t = i / n, e = t * t * (3 - 2 * t), k = Math.abs(d) < .5 ? A.k + (B.k - A.k) * t : t < .3 ? A.k + (m - A.k) * Math.sin((t / .3) * Math.PI / 2) : t > .7 ? m + (B.k - m) * (1 - Math.cos(((t - .7) / .3) * Math.PI / 2)) : m; const [x, y] = spot(A.a + d * e, k + off); pts.push(`${x.toFixed(1)},${y.toFixed(1)}`); }
      return `M${pts.join("L")}`;
    };
    let body = "", drops = "", hits = "";
    rings.slice(1).forEach((_, n) => { const k = .07 + .93 * ((n + 1) / far); body += `<ellipse class="orbit" cx="${cx}" cy="${cy}" rx="${X * k}" ry="${Y * k}"/>`; });
    if (!r.short && r.paid) body += `<ellipse class="rim" cx="${cx}" cy="${cy}" rx="${X * (1 + rim / Y)}" ry="${Y + rim}"/>`;
    [...all].sort((a, b) => b[1][0] - a[1][0]).forEach(([k, [v, q]], n) => {
      const [a, b] = k.split(">"), A = at[a], B = at[b], on = !pick || lit.has(k);
      if (!A || !B) return;
      if (b === "5.0" && !r.short) { const [x, y] = spot(A.a, 1 + rim / Y); body += `<path class="ln${on ? "" : " dim"}" d="M${A.x},${A.y}L${x},${y}" stroke="var(--ink2)" stroke-width="2" stroke-dasharray="2 5"/>`; return; }
      const dead = b === "5.0", w = dead ? 2 : Math.max(1.5, (wide ? 24 : 16) * (v / max)), d = path(A, B);
      body += `<path class="ln${on ? "" : " dim"}${k === pick ? " me" : ""}" d="${d}" stroke="var(${dead ? "--ink2" : isHot(v, q) ? "--h2" : "--b2"})" stroke-width="${w}"${dead ? ' stroke-dasharray="2 5"' : ""}/>`;
      if (dead) return;
      if (on) drops += `<path class="drop" d="${d}" stroke-width="${Math.min(5, Math.max(2.2, w * .4))}" style="animation-duration:${1.6 + ((n * 5) % 7) / 10}s;animation-delay:-${((n * 3) % 16) / 10}s"/>`;
      hits += `<path class="hit" d="${d}" stroke-width="${Math.max(20, w)}" data-line="${k}"/>`;
    });
    // short rays: other seats that paid the same payee
    if (!r.short) r.names.forEach((n, i) => { const p = at[`4.${i}`], c = n[0] === null ? 0 : Math.min(24, n[4].length); for (let j = 0; j < c; j++) { const a = (turn * j) / c; body += `<path class="ray" d="M${p.x},${p.y}L${p.x + (p.r + 9) * Math.cos(a)},${p.y + (p.r + 9) * Math.sin(a)}"/>`; } });
    svg.style.height = `${H}px`; svg.innerHTML = body + drops + hits;
    show();
  };

  // ---- the words for what is touched
  const row = (k, name, v) => `<li><button type="button" data-line="${esc(k)}"><span>${esc(name)}</span><b>${money(v)}</b></button></li>`;
  const show = () => {
    const pick = NET.pick; sheet.hidden = !pick;
    if (!pick) return;
    let h;
    if (pick.includes(">")) {
      const [a, b] = pick.split(">"), l = +b[0], [v, q] = all.get(pick) || [0, 0], x = r.links[`${r.short && l === 3 ? 1 : l - 1}.${a.slice(2)}.${b.slice(2)}`];
      const day = (d) => date(d), when = x?.[2] ? (x[2] === x[3] ? day(x[2]) : `${day(x[2])} – ${day(x[3])}`) : "";
      h = `<h3>${esc(nodeName(r, a))} → ${esc(nodeName(r, b))}</h3><p class="amt">${money(v)}</p><p>${T.net.act[r.short && l === 3 ? 5 : l]}</p>
        ${x ? `<h4>${T.net.why}</h4><ul class="key">${x[4].map(([n, s, c]) => `<li><span>${esc(n || T.net.unnamed)}<small>${T.nworks(c)}</small></span><b>${money(s)}</b></li>`).join("")}</ul>${when ? `<h4>${T.net.when}</h4><p>${when}</p>` : ""}` : ""}
        ${q >= 1 ? `<p><span class="dot"></span>${T.net.ask(money(q))}</p>` : ""}`;
    } else {
      const l = +pick[0], i = +pick.slice(2), v = came.get(pick) || 0, into = [...all].filter(([k]) => k.endsWith(`>${pick}`)), out = [...all].filter(([k]) => k.startsWith(`${pick}>`) && !k.endsWith(">5.0")), sort = (z) => z.sort((a, b) => b[1][0] - a[1][0]);
      const n = l === 4 ? r.names[i] : null, left = l === 1 || l === 2 ? stopped(l + 1, i) : 0;
      h = `<h3>${esc(nodeName(r, pick))}</h3>${l === 5 ? `<p>${T.net.dark}</p>` : `<p>${T.net.role[l]}${n?.[3] === 1 && n[0] !== null ? ` ${T.net.body}` : ""}</p><p class="amt">${money(v)}${n ? ` <small>${T.nworks(n[2])}</small>` : ""}</p>`}
        ${into.length && l > 1 && l < 5 ? `<h4>${T.net.from}</h4><ul class="go2">${sort(into).map(([k, x]) => row(k, nodeName(r, k.split(">")[0]), x[0])).join("")}</ul>` : ""}
        ${l < 4 && out.length ? `<h4>${T.net.to}</h4><ul class="go2">${sort(out).map(([k, x]) => row(k, nodeName(r, k.split(">")[1]), x[0])).join("")}</ul>` : ""}
        ${left >= 1 ? `<p class="soft">${T.net.left[l](money(left))}</p>` : ""}${l === 4 ? `<h4>${T.net.to}</h4><p>${T.net.dark1}</p>` : ""}
        ${l === 1 && r.mps[i][0] !== null && r.mps[i][2] ? `<p><a class="btn" href="#s/${r.mps[i][2]}">${T.net.open(esc(seatOf(r.mps[i][2])?.[1] ?? ""))}</a></p>` : ""}
        ${n?.[4]?.length && n[0] !== null ? `<p><a class="btn full" href="#p/${n[5]}">${T.net.links}</a></p><h4>${T.net.also(n[4].length)}</h4><ul class="go2">${n[4].slice(0, 12).map(([s, x]) => `<li><a href="#s/${s}/@${n[5]}"><span>${esc(seatOf(s)?.[1] ?? "")}</span><b>${money(x)}</b></a></li>`).join("")}</ul>` : ""}`;
    }
    sheet.innerHTML = `<button type="button" class="shut" aria-label="${T.less}">×</button>${h}`; sheet.scrollTop = 0;
  };
  const choose = (p) => { NET.pick = NET.pick === p ? null : p; draw(); };
  el.addEventListener("click", (e) => {
    const line = e.target.closest("[data-line]"), nd = e.target.closest("[data-node]");
    if (e.target.closest(".shut")) { const was = NET.pick; NET.pick = null; draw(); el.querySelector(`[data-node="${was}"]`)?.focus({ preventScroll: true }); return; }
    if (line) choose(line.dataset.line);
    else if (nd) { const id = nd.dataset.node; choose(id); el.querySelector(`[data-node="${id}"]`)?.focus({ preventScroll: true }); }
    else if (e.target.closest(".web") && NET.pick) { NET.pick = null; draw(); }
  });
  el.addEventListener("keydown", (e) => { if (e.key === "Escape" && NET.pick) { NET.pick = null; draw(); } });
  // coming from another seat with a payee: "@id"
  NET.pick = null;
  if (first) { const i = r.names.findIndex((n) => n[0] !== null && n[5] === first), rest = r.names.findIndex((n) => n[0] === null); if (i >= 0 || rest >= 0) NET.pick = `4.${i >= 0 ? i : rest}`; }
  draw();
  let width = web.clientWidth;
  new ResizeObserver(() => { if (el.isConnected && web.clientWidth !== width) { width = web.clientWidth; draw(); } }).observe(web);
  document.fonts?.ready.then(() => el.isConnected && draw());
  // the money moves only while it can be seen; the first time it also runs in from the top
  new IntersectionObserver(([e]) => {
    el.classList.toggle("run", e.isIntersecting);
    if (!e.isIntersecting || played.has(seat) || calm() || NET.pick) return;
    played.add(seat);
    // hop by hop: the lines grow out from the centre and each ring appears as they reach it
    const ms = 520 * rings.length, end = { duration: ms, easing: "linear" };
    svg.animate([{ clipPath: `ellipse(0 0 at 50% ${H / 2}px)` }, { clipPath: `ellipse(75% ${H * .75}px at 50% ${H / 2}px)` }], end);
    [...box.children].forEach((x) => x.animate([{ opacity: 0, scale: .4 }, { opacity: 1, scale: 1 }], { duration: 380, delay: ms * .66 * at[x.dataset.node].k, fill: "backwards", easing: "ease-out" }));
  }).observe(el);
}
const played = new Set();

// a payee's links at a glance: one ray for each seat that paid it
function star(n) {
  const k = Math.min(n, 28), ray = (i) => { const a = (2 * Math.PI * i) / k - Math.PI / 2, x = 32 + 27 * Math.cos(a), y = 32 + 27 * Math.sin(a); return `<path d="M32,32L${x.toFixed(1)},${y.toFixed(1)}"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${k > 16 ? 2.2 : 3.4}"/>`; };
  return `<svg class="star" viewBox="0 0 64 64" aria-hidden="true">${Array.from({ length: k }, (_, i) => ray(i)).join("")}<circle class="c" cx="32" cy="32" r="8"/></svg>`;
}
