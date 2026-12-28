// The two pictures of the front page. Both show real amounts, to scale.
//   river: a seat's money from the government down to the last names on record. Its width is what is left.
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

// largest part first; after `most` parts the rest is one part, "others"
function parts(b, cut, most = 4) {
  const g = new Map();
  b.cells.forEach((c, i) => { const k = CUTS[cut](b, c); if (!g.has(k)) g.set(k, { k, sum: 0, cells: [], works: new Set() }); const p = g.get(k); p.sum += c[1]; p.cells.push(i); p.works.add(c[0]); });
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
    const o = cv.getBoundingClientRect(), x = e.clientX - o.left, y = e.clientY - o.top, i = at.findIndex((r) => x >= r[0] && x < r[0] + r[2] && y >= r[1] && y < r[1] + r[3]);
    if (i < 0 || i === hot) return;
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

// ------------------------------------------------------------ river
// Stops from the source down. `out` leaves the river there; what stays is printed at every stop.
function stops(r) {
  const T = S(), out = [];
  let left = r.limit;
  const add = (o) => { left = Math.max(0, left - (o.out || 0)); out.push({ ...o, left }); };
  add({ kind: "source", big: money(r.limit), text: T.given });
  add({ kind: "pool", out: r.limit - r.approved, text: T.unused });
  add({ kind: "pool", out: r.approved - r.paid, text: T.unpaid });
  if (r.paid) add({ kind: "gate", big: money(r.paid), text: T.offices(r.offices) });
  for (const [name, amount, works, asked, body] of r.names) add({ kind: "name", out: amount, asked, name: nice(name), text: T.nworks(works) + (body ? ` · ${T.body}` : "") });
  if (r.others[1]) add({ kind: "name", out: r.others[1], asked: r.others[3], name: T.more(r.others[0]), text: T.nworks(r.others[2]) });
  return out.filter((s) => !s.kind.match(/pool|name/) || s.out >= 1);
}
function riverHTML(r) {
  const T = S(), list = stops(r), asked = list.some((s) => s.asked > 0);
  return `<section class="river" aria-label="${T.riverT}"><svg aria-hidden="true"></svg><ol>${list.map((s) => `<li class="${s.kind}${s.asked > s.out / 2 ? " asked" : ""}"><div>
      ${s.name ? `<span class="nm">${esc(s.name)}</span>` : ""}<b>${s.big || money(s.out)}</b> <span>${esc(s.text)}</span>${s.kind.match(/pool|name/) ? `<em>${s.left >= 1 ? T.left(money(s.left)) : T.nothing}</em>` : ""}</div></li>`).join("")}</ol>
    <p class="soft">${asked ? `<span class="dot"></span>${T.orange} ` : ""}${r.paid ? T.end : ""}</p></section>`;
}
const played = new Set();
function mountRiver(el, r, id) {
  const svg = el.querySelector("svg"), rows = [...el.querySelectorAll("li")], list = stops(r);
  const draw = () => {
    const W = parseFloat(getComputedStyle(el).getPropertyValue("--bed")), full = W - 34, k = full / r.limit, x0 = 4, box = el.getBoundingClientRect();
    rows.forEach((li, i) => (li.style.minHeight = `${Math.max(56, (list[i].out || 0) * k + 22)}px`));
    const H = el.querySelector("ol").offsetHeight, mid = rows.map((li) => { const b = li.getBoundingClientRect(); return b.top - box.top + b.height / 2; });
    let left = r.limit, body = "", drops = "", marks = "";
    list.forEach((s, i) => {
      const y = mid[i];
      if (s.kind === "source") return;
      if (s.kind === "gate") { marks += `<path d="M${x0 - 4},${y}H${W - 6}" stroke="var(--ink)" stroke-width="2" stroke-dasharray="3 5"/>`; return; }
      // the lane that will leave here runs beside the others from the top, then turns towards its name
      const lane = (from, amount, color) => {
        const t = Math.max(amount * k, 1.4), a = x0 + from * k, o = y - (s.out * k) / 2 + (left - from - amount) * k, y0 = Math.max(0, o - 30);
        body += `<path d="M${a},0V${y0 + t * .5}C${a},${o + t} ${a + 6},${o + t} ${W - 8},${o + t}V${o}C${a + t + 6},${o} ${a + t},${o} ${a + t},${y0}V0Z" fill="var(${color})"/>`;
        const n = Math.max(1, Math.round(t / 13));
        for (let j = 0; j < n; j++) {
          const f = (t * (j + .5)) / n, x = a + f, e = o + t - f, len = y0 + 60 + W, size = Math.min(3.4, Math.max(1.6, t * .5));
          drops += `<path class="drop" d="M${x},0V${y0}C${x},${e} ${x + 6},${e} ${W - 8},${e}" stroke-width="${size}" style="animation-duration:${(1.5 + ((i * 7 + j * 5) % 6) / 9).toFixed(2)}s;animation-delay:-${((i * 3 + j * 11) % 17) / 10}s"/>`;
        }
      };
      const ask = Math.min(s.asked || 0, s.out), rest = s.out - ask;
      if (rest >= 1) lane(left - s.out, rest, s.kind === "pool" ? "--b4" : "--b2");
      if (ask >= 1) lane(left - ask, ask, "--h2");
      left -= s.out;
    });
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.style.width = `${W}px`; svg.style.height = `${H}px`;
    svg.innerHTML = body + drops + marks;
    return mid.map((y) => y / H);
  };
  let ends = draw(), width = el.clientWidth;
  new ResizeObserver(() => { if (el.isConnected && el.clientWidth !== width) { width = el.clientWidth; draw(); } }).observe(el);
  document.fonts?.ready.then(() => el.isConnected && (ends = draw()));
  // the water runs only while it can be seen; the first time it also runs in from the top
  new IntersectionObserver(([e]) => {
    el.classList.toggle("run", e.isIntersecting);
    if (!e.isIntersecting || played.has(id) || calm()) return;
    played.add(id);
    const ms = 600 + 260 * rows.length;
    svg.animate([{ clipPath: "inset(0 0 100% 0)" }, { clipPath: "inset(0 0 0 0)" }], { duration: ms, easing: "linear" });
    rows.forEach((li, i) => li.firstElementChild.animate([{ opacity: 0, transform: "translateX(-14px)" }, { opacity: 1, transform: "none" }], { duration: 350, delay: ms * ends[i], fill: "backwards", easing: "ease-out" }));
  }).observe(el);
}
