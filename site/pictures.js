// The block: one amount, cut into works, drawn to scale. The same squares can be cut by person, office, kind of work or year.
// The other picture of the front page, who gave money to whom, is in network.js.
// Words come from TXT in simple.js. Every picture has the same facts as text beside it.
"use strict";

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const ink = (name, at = document.documentElement) => getComputedStyle(at).getPropertyValue(name).trim();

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
      const cells = p[i].cells.slice().sort((a, c) => b.cells[c][1] - b.cells[a][1]), color = rgb(ink(p[i].k === null ? "--rest" : `--h${i + 1}`, cv));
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

// two prices for one thing: bars to one scale, the extra in colour
function pricesHTML(q) {
  const T = S(), bar = (s, extra) => `<li><span>${esc(s.words.length > 90 ? `${s.words.slice(0, 88)}…` : s.words)}</span><div class="bar"><i style="width:${(100 * q.low.unit) / q.high.unit}%"></i>${extra ? `<i class="x" style="width:${100 - (100 * q.low.unit) / q.high.unit}%"></i>` : ""}</div><b>${T.each(rupees(s.unit))}</b></li>`;
  return `<ul class="two">${bar(q.low)}${bar(q.high, true)}</ul><p class="tip">${T.extra(q.n)}</p>`;
}
