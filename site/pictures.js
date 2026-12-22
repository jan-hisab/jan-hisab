// Jan Hisab pictures: the money splitting on the home page, payments month by month, a square for every work and the
// flow of payments on a seat's page. Uses the helpers in app.js; story.js decides which page shows what.
// Colours mean the same everywhere: done (paid, marked complete), open (paid, not marked complete), wait (not paid yet).
"use strict";

const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const PART = ["var(--m-done)", "var(--m-open)", "var(--m-wait)"];
const f1 = (v) => v.toFixed(1);

// ------------------------------------------------------------ approved money splitting into three (runs down on phones)
let riverFrame = 0;
function drawRiver(m, play) {
  cancelAnimationFrame(riverFrame);
  const box = $("#river-pic"), ends = $("#river-ends"), W = box.clientWidth;
  if (!W) return;
  const { raw, v, p, whole } = moneyParts(m), total = raw.reduce((a, b) => a + b, 0), down = innerWidth <= 820;
  const names = [t("mDone"), t("mOpen"), t("mDue")], notes = [`${num(m.completed_n)} ${t("worksN")}`, t("mOpenNote"), t("mDueNote")];
  const L = down ? W : Math.min(400, Math.max(320, W * .42)), gap = down ? 8 : 26, free = L - 2 * gap;
  const end = down ? 230 : W, src = down ? 64 : Math.min(230, W * .29), mid = (src + end) / 2, s0 = (L - free) / 2;
  let a = s0, b = 0;
  const ribs = raw.map((x, i) => { const w = (x / total) * free, o = { a0: a, a1: a + w, b0: b, b1: b + w, i }; a += w; b += w + gap; return o; });
  const P = (x, y) => (down ? `${f1(y)},${f1(x)}` : `${f1(x)},${f1(y)}`);
  const shape = (r) => `M${P(src - 1, r.a0)}C${P(mid, r.a0)} ${P(mid, r.b0)} ${P(end, r.b0)}L${P(end, r.b1)}C${P(mid, r.b1)} ${P(mid, r.a1)} ${P(src - 1, r.a1)}Z`;
  const line = (r) => { const y0 = (r.a0 + r.a1) / 2, y1 = (r.b0 + r.b1) / 2; return `M${P(src, y0)}C${P(mid, y0)} ${P(mid, y1)} ${P(end, y1)}`; };
  const [w, h] = down ? [W, end] : [end, L];
  box.innerHTML = `<svg viewBox="0 0 ${w} ${h}" height="${h}" role="img" aria-label="${esc(`${cr(whole)} ${t("approvedWord")}. ${names.map((n, i) => `${n}: ${cr(v[i])}`).join(". ")}`)}">
    <defs><clipPath id="river-clip"><rect width="${w}" height="${h}"/></clipPath></defs>
    <g clip-path="url(#river-clip)">${ribs.map((r) => `<path d="${shape(r)}" style="fill:${PART[r.i]}"/>`).join("")}</g>
    <g class="coins">${ribs.map((r) => `<path d="${line(r)}" fill="none"/>`).join("")}</g>
    ${down ? `<rect class="src" x="${s0}" y="0" width="${free}" height="${src}" rx="8"/>` : `<rect class="src" x="0" y="${s0}" width="${src}" height="${free}" rx="8"/>`}
    <text class="src-n" x="${down ? s0 + 16 : 18}" y="${down ? 41 : L / 2}" style="font-size:${down ? 26 : 32}px">${cr(whole)}</text>
    <text class="src-t" x="${down ? W - s0 - 16 : 18}" y="${down ? 39 : L / 2 + 27}" ${down ? 'text-anchor="end"' : ""}>${t("approvedWord")}</text></svg>`;
  ends.style.height = down ? "" : `${L}px`;
  ends.innerHTML = ribs.map((r) => `<li style="top:${f1(((r.b0 + r.b1) / 2 / L) * 100)}%"><strong>${cr(v[r.i])}</strong><span><i class="key ${["done", "open", "wait"][r.i]}"></i>${names[r.i]}</span><small>${smallPct(p[r.i], raw[r.i])} · ${notes[r.i]}</small></li>`).join("");
  if (!play || still()) return;
  const clip = box.querySelector("#river-clip rect"), g = box.querySelector(".coins"), mids = [...g.querySelectorAll("path")], len = mids.map((q) => q.getTotalLength());
  const coins = ribs.flatMap((r) => Array.from({ length: Math.round((raw[r.i] / total) * 46) }, (_, j) => {
    const c = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    c.setAttribute("r", 4); c.style.fill = r.i === 2 ? "var(--text-secondary)" : "#fff"; c.style.opacity = 0; g.append(c);
    return { c, i: r.i, at: 900 + ((j * 733) % 4200), off: (((j * .618) % 1) - .5) * (r.b1 - r.b0) * .75 };
  }));
  const side = down ? "height" : "width", t0 = performance.now();
  clip.setAttribute(side, src);
  const step = (now) => {
    const ms = now - t0;
    clip.setAttribute(side, src + (end - src) * (1 - (1 - Math.min(1, Math.max(0, ms) / 1500)) ** 3));
    coins.forEach((o) => {
      const q = (ms - o.at) / 1700;
      if (q < 0 || q > 1) { o.c.style.opacity = 0; return; }
      const at = mids[o.i].getPointAtLength(q * len[o.i]);
      o.c.style.opacity = Math.min(1, q * 8, (1 - q) * 8) * .9;
      o.c.setAttribute("cx", at.x + (down ? o.off : 0)); o.c.setAttribute("cy", at.y + (down ? 0 : o.off));
    });
    if (ms < 7000) riverFrame = requestAnimationFrame(step); else coins.forEach((o) => o.c.remove());
  };
  riverFrame = requestAnimationFrame(step);
}

// ------------------------------------------------------------ map of the seats, with names where there is room to read them
// On phones the names do not fit, so the first tap says which seat it is and offers to open it
function seatMapPic(box, label) {
  if (!state.pcGeo) { box.innerHTML = '<p class="tapped"></p>'; return []; }      // drawn when the map arrives
  const { W, H, d } = projection(state.pcGeo), narrow = box.clientWidth < 430, fs = (12.5 * W) / Math.max(1, box.clientWidth);
  box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="group" aria-label="${esc(label)}">${state.pcGeo.features.map((f) =>
    `<path d="${d(f)}" data-id="${f.properties.id}" tabindex="0" role="link" aria-label="${esc(nm(state.byId[f.properties.id]))}"/>`).join("")}</svg><p class="tapped" aria-live="polite"></p>`;
  const svg = box.querySelector("svg"), paths = [...svg.querySelectorAll("path")], out = box.querySelector(".tapped");
  if (!narrow) svg.insertAdjacentHTML("beforeend", paths.map((p) => { const b = p.getBBox();
    return `<text x="${f1(b.x + b.width / 2)}" y="${f1(b.y + b.height / 2 + 4)}" style="font-size:${f1(fs)}px">${esc(nm(state.byId[p.dataset.id]))}</text>`; }).join(""));
  paths.forEach((p) => {
    const name = nm(state.byId[p.dataset.id]);
    hover(p, () => `<strong>${esc(name)}</strong><br>${esc(p.dataset.value || "")}`);
    act(p, () => {
      if (!narrow) return select(p.dataset.id);
      paths.forEach((q) => q.classList.toggle("hot", q === p));
      out.innerHTML = `<button type="button" class="btn main">${esc(t("openSeat")(name))}</button><span>${esc(p.dataset.value || "")}</span>`;
      out.querySelector("button").addEventListener("click", () => select(p.dataset.id));
    });
  });
  return paths;
}

// ------------------------------------------------------------ payments month by month
const LAPSE = { at: null, timer: 0 }, BINS = [1, 5e7, 10e7, 15e7, 20e7];
const monthName = (k) => new Date(`${k}-01T00:00`).toLocaleDateString(t("months"), { month: "long", year: "numeric" });
function stopLapse() { clearInterval(LAPSE.timer); LAPSE.timer = 0; const b = $("#lapse-play"); if (b) b.textContent = t("playB"); }
function drawLapse() {
  const D = state.months, box = $("#home-lapse");
  stopLapse();
  box.hidden = !D?.months.length || !state.pcGeo;
  if (box.hidden) return;
  const M = D.months, last = M.length - 1, tot = M.map((_, i) => Object.values(D.seats).reduce((a, s) => a + s[i], 0)), peak = tot.indexOf(Math.max(...tot));
  const cum = Object.fromEntries(Object.entries(D.seats).map(([id, s]) => { let c = 0; return [id, s.map((v) => (c += v))]; }));
  const updated = new Date(state.meta.updated_at || state.meta.generated_at).toLocaleDateString(t("months"), { day: "numeric", month: "long", year: "numeric" });
  if (LAPSE.at == null || LAPSE.at > last) LAPSE.at = last;
  const paths = seatMapPic($("#lapse-map"), t("homeMap"));
  $("#lapse-scale").innerHTML = [t("sNone"), t("sUpTo")(5), "5–10", "10–15", "15–20", t("sOver")(20)].map((l, i) => `<span style="--c:var(--seq-${i})">${l}</span>`).join("");
  const cols = $("#lapse-cols"), W = cols.clientWidth, H = 170, b = W / M.length, right = peak * b < W * .6;
  cols.innerHTML = `<svg viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="${esc(t("monthlyTitle"))}. ${esc(monthName(M[peak]))}: ${amt(tot[peak])}">${M.map((k, i) => {
    const h = Math.max(1, (tot[i] / tot[peak]) * 112), r = Math.min(3, h / 2, (b - 2) / 2);
    return `<path class="col" d="M${f1(i * b + 1)},146v${f1(-(h - r))}q0,${f1(-r)} ${f1(r)},${f1(-r)}h${f1(Math.max(0, b - 2 - 2 * r))}q${f1(r)},0 ${f1(r)},${f1(r)}v${f1(h - r)}z"/>${k.endsWith("-01") ? `<text class="dim" x="${f1(i * b)}" y="165">${k.slice(0, 4)}</text>` : ""}<rect class="hit" data-m="${i}" x="${f1(i * b)}" y="20" width="${f1(b)}" height="128"/>`;
  }).join("")}<text class="strong" x="${f1(right ? (peak + 1) * b + 6 : peak * b - 6)}" y="44" text-anchor="${right ? "start" : "end"}">${esc(monthName(M[peak]))}: ${amt(tot[peak])}</text><line class="axis" x1="0" x2="${W}" y1="146.5" y2="146.5"/></svg>`;
  const colEls = [...cols.querySelectorAll(".col")], range = $("#lapse-month");
  range.max = last;
  const set = (i) => {
    LAPSE.at = i; range.value = i; range.setAttribute("aria-valuetext", monthName(M[i]));
    const sum = i === last ? moneyParts(state.summary.metrics._state).paid : tot.slice(0, i + 1).reduce((a, c) => a + c, 0);
    $("#lapse-sum").textContent = amt(sum);
    $("#lapse-when").textContent = i === last ? t("lapseEnd")(updated) : t("lapseMonth")(monthName(M[i]));
    colEls.forEach((c, j) => (c.style.fill = j === i ? "var(--text-primary)" : j < i ? "var(--seq-3)" : "var(--seq-1)"));
    paths.forEach((p) => { const v = cum[p.dataset.id]?.[i] || 0; p.style.fill = `var(--seq-${BINS.filter((x) => v >= x).length})`; p.dataset.value = `${amt(v)} ${t("paidByThen")}`; });
  };
  cols.querySelectorAll(".hit").forEach((r) => { const i = +r.dataset.m; r.addEventListener("click", () => { stopLapse(); set(i); }); hover(r, () => `<strong>${amt(tot[i])}</strong><br>${esc(monthName(M[i]))}${i === last ? `, ${t("soFar")}` : ""}`); });
  range.oninput = () => { stopLapse(); set(+range.value); };
  $("#lapse-play").onclick = () => {
    if (LAPSE.timer) return stopLapse();
    if (LAPSE.at === last) set(0);
    $("#lapse-play").textContent = t("pauseB");
    LAPSE.timer = setInterval(() => (LAPSE.at >= last || state.page !== "home" ? stopLapse() : set(LAPSE.at + 1)), 280);
  };
  set(LAPSE.at);
}

// ------------------------------------------------------------ one square for every approved work
const SQ = ["done", "full", "part", "none"];
function drawSquares(works, title) {
  const box = $("#squares"), W = box.clientWidth, N = works.length;
  $("#squares-t").textContent = title;
  const by = SQ.map((s) => works.filter((w) => w.stage === s));
  $("#squares-key").innerHTML = by.map((l, i) => `<li><i class="key sq-${SQ[i]}"></i><strong>${num(l.length)}</strong> ${t("stages")[SQ[i]]}</li>`).join("");
  if (!W || !N) { box.innerHTML = ""; return; }
  const H = Math.min(300, Math.max(190, W * .5));
  let z = 34;
  while (z > 4 && Math.floor(W / z) * Math.floor(H / z) < N) z -= .25;
  const C = Math.floor(W / z), rows = Math.ceil(N / C), g = z > 12 ? 3 : z > 7 ? 2 : 1, list = by.flat();
  // the squares are for the pointer; with a keyboard or screen reader, every work is in the list of works
  box.innerHTML = `<svg viewBox="-1 -1 ${W + 2} ${f1(rows * z + 2)}" role="img" aria-label="${by.map((l, i) => `${num(l.length)} ${esc(t("stages")[SQ[i]])}`).join(", ")}">${list.map((w, i) =>
    `<rect class="sq-${w.stage}" data-i="${i}" x="${f1((i % C) * z)}" y="${f1(Math.floor(i / C) * z)}" width="${f1(z - g)}" height="${f1(z - g)}" rx="${z > 12 ? 3 : 1}" style="animation-delay:${Math.round((i / N) * 900)}ms"/>`).join("")}</svg>`;
  const svg = box.querySelector("svg"), at = (e) => list[e.target.closest("[data-i]")?.dataset.i];
  svg.addEventListener("click", (e) => { const w = at(e); if (w) { $("#tooltip").hidden = true; openWork(w.id); } });
  let now = null;                                 // one listener for up to 1,400 squares
  svg.addEventListener("pointerover", (e) => (now = at(e)));
  hover(svg, () => (now ? `<strong>${esc(short(now.title || "", 90))}</strong><br>${amt(now.sanctioned_amount)}<br><span class="muted">${t("stages")[now.stage]}</span>` : `<span class="muted">${esc(title)}</span>`));
}

// ------------------------------------------------------------ payments on a seat's page: what for, who was paid, the work today
// rows: [{ k: [type, payee], done, v }]; on phones the last column is left to the colours
function drawSeatFlow(box, rows, top, onType, onPayee) {
  const W = box.clientWidth, sum = rows.reduce((a, r) => a + r.v, 0);
  if (!W) return;
  if (!sum) { box.innerHTML = `<p class="empty">${t("noPays")}</p>`; return; }
  const nar = W < 700, C = nar ? 2 : 3, bw = 16, REST = "_rest";
  const keep = (c) => new Set([...group(rows.filter((r) => r.k[c] !== "small"), (r) => r.k[c], (r) => r.v)].sort((a, b) => b[1] - a[1]).slice(0, top).map((x) => x[0]));
  const kt = keep(0), kp = keep(1);
  const R = rows.map((r) => ({ k: [kt.has(r.k[0]) ? r.k[0] : REST, kp.has(r.k[1]) ? r.k[1] : REST, r.done ? 0 : 1], s: r.done ? 0 : 1, v: r.v }));
  const name = (o) => (o.i === 2 ? [t("stages").done, t("notDone")][o.k] : o.k === REST ? t(o.i ? "elseAll" : "otherKinds") : o.i ? payeeName(o.k) : typeLabel(o.k));
  const padL = nar ? 0 : 200, padR = nar ? 0 : 225, X = (i) => padL + (i * (W - padL - padR - bw)) / (C - 1), k = (nar ? 300 : 320) / sum, gap = nar ? 22 : 8;
  const cols = Array.from({ length: C }, (_, i) => [...group(R, (r) => r.k[i], (r) => r.v)].map(([key, v]) => ({ k: key, v, i }))
    .sort((a, b) => (i === 2 ? a.k - b.k : (a.k === REST) - (b.k === REST) || b.v - a.v)));
  const slot = (o) => (nar ? o.h : Math.max(24, o.h)), t0 = nar ? 50 : 34;
  cols.flat().forEach((o) => { o.h = Math.max(2, o.v * k); o.out = o.in = 0; });
  const tall = cols.map((c) => c.reduce((a, o) => a + slot(o) + gap, -gap)), H = Math.max(...tall) + t0 + 6;
  cols.forEach((c, i) => { let y = t0 + (nar ? 0 : (H - t0 - 6 - tall[i]) / 2); c.forEach((o) => { o.y = y + (slot(o) - o.h) / 2; y += slot(o) + gap; }); });
  const links = [];
  for (let i = 0; i < C - 1; i++) {
    const m = new Map();
    R.forEach((r) => { const id = `${r.k[i]}\u0001${r.k[i + 1]}\u0001${r.s}`, o = m.get(id) || { a: cols[i].find((c) => c.k === r.k[i]), b: cols[i + 1].find((c) => c.k === r.k[i + 1]), s: r.s, v: 0 }; o.v += r.v; m.set(id, o); });
    const l = [...m.values()];
    l.sort((p, q) => p.s - q.s || p.b.y - q.b.y).forEach((e) => { e.y0 = e.a.y + e.a.out; e.a.out += e.v * k; });
    l.sort((p, q) => p.s - q.s || p.a.y - q.a.y).forEach((e) => { e.y1 = e.b.y + e.b.in; e.b.in += e.v * k; });
    links.push(...l);
  }
  const ribbon = (e) => { const x0 = X(e.a.i) + bw, x1 = X(e.b.i), m = (x0 + x1) / 2, w = Math.max(.8, e.v * k); return `M${f1(x0)},${f1(e.y0)}C${f1(m)},${f1(e.y0)} ${f1(m)},${f1(e.y1)} ${f1(x1)},${f1(e.y1)}v${f1(w)}C${f1(m)},${f1(e.y1 + w)} ${f1(m)},${f1(e.y0 + w)} ${f1(x0)},${f1(e.y0 + w)}Z`; };
  const nodes = cols.flat(), chars = nar ? Math.max(9, Math.floor(W / 2 / 8.4) - 8) : 0, heads = [t("colWhat"), t("colPayee"), t("colStage")];
  box.innerHTML = `<svg class="sflow" viewBox="0 0 ${W} ${f1(H)}" height="${f1(H)}" role="group" aria-label="${esc(t("followT"))}">
    ${links.map((e, j) => `<path class="rib" data-l="${j}" d="${ribbon(e)}" style="fill:${PART[e.s]}"/>`).join("")}
    ${heads.slice(0, C).map((h, i) => (nar ? `<text class="head" x="${i ? W - 5 : 0}" y="16" text-anchor="${i ? "end" : "start"}">${esc(h)}</text>` : `<text class="head" x="${f1(X(i) + (i ? bw + 8 : -8))}" y="16" text-anchor="${i ? "start" : "end"}">${esc(h)}</text>`)).join("")}
    ${nodes.map((o, j) => {
      const x = X(o.i), end = nar ? o.i === 1 : o.i === 0, tx = nar ? (end ? W - 5 : 0) : end ? x - 8 : x + bw + 8, ty = nar ? o.y - 6 : o.y + o.h / 2 + 5, can = o.i < 2 && o.k !== REST;
      const hx = nar ? (end ? W / 2 + 6 : 0) : end ? 0 : x - 4, hw = nar ? W / 2 - 6 : end ? x + bw : 220;
      return `<g class="node${can ? " can" : ""}" data-n="${j}" ${can ? 'tabindex="0" role="button"' : ""} aria-label="${esc(name(o))}, ${amt(o.v)}"><rect class="hit" x="${f1(hx)}" y="${f1(o.y - (nar ? 20 : 4))}" width="${f1(hw)}" height="${f1(o.h + (nar ? 22 : 8))}"/><rect x="${f1(x)}" y="${f1(o.y)}" width="${bw}" height="${f1(o.h)}" rx="3" style="fill:${o.i === 2 ? PART[o.k] : "var(--text-primary)"}"/><text x="${f1(tx)}" y="${f1(ty)}" text-anchor="${end ? "end" : "start"}">${esc(short(name(o), nar ? chars : o.i === 1 ? 28 : 22))}${o.i === 0 && !nar ? "" : ` <tspan class="dim">${amt(o.v)}</tspan>`}</text></g>`;
    }).join("")}</svg>`;
  const svg = box.querySelector("svg"), ribs = [...svg.querySelectorAll(".rib")];
  const light = (test) => { svg.classList.add("focus"); ribs.forEach((p) => p.classList.toggle("on", test(links[+p.dataset.l]))); }, dim = () => svg.classList.remove("focus");
  ribs.forEach((p) => { const e = links[+p.dataset.l];
    hover(p, () => `<strong>${amt(e.v)}</strong><br>${esc(name(e.a))} → ${esc(name(e.b))}<br><span class="muted">${e.s ? t("notDone") : t("stages").done}</span>`);
    p.addEventListener("pointerenter", () => light((x) => x === e)); p.addEventListener("pointerleave", dim); });
  svg.querySelectorAll(".node").forEach((g) => { const o = nodes[+g.dataset.n], on = () => light((e) => e.a === o || e.b === o);
    hover(g, () => `<strong>${esc(name(o))}</strong><br>${amt(o.v)} · ${pct(o.v / sum)}`);
    ["pointerenter", "focus"].forEach((e) => g.addEventListener(e, on)); ["pointerleave", "blur"].forEach((e) => g.addEventListener(e, dim));
    if (g.classList.contains("can")) act(g, () => { $("#tooltip").hidden = true; (o.i ? onPayee : onType)(o.k); }); });
}
