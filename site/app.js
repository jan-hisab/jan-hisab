// Jan Hisab front end. Plain SVG, no framework (d3-force lays out the network view in explore.js), so the site is fast,
// works offline once loaded, and is easy for volunteers to read.
"use strict";

// typeName: the official type without its number, the same in both languages (used in links). typeLabel: what visitors read.
const typeName = (s) => (s || "Other").replace(/^\d+(\.\d+)*\s+/, "");
const typeLabel = (n) => (n === "Other" ? t("noType") : WORK_TYPES[n]?.[lang === "hi" ? 1 : 0] || n);
const PAGES = ["money", "compare", "flags", "follow"], TABS = ["summary", "money", "compare", "flags"];
let lang = localStorage.getItem("jh-lang") || "en";
let metric = "done";
let selected = null;
const state = {};
const $ = (s) => document.querySelector(s);
const t = (k) => T[lang][k] ?? T.en[k] ?? k;
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const crore = (r) => (r / 1e7).toLocaleString("en-IN", { maximumFractionDigits: 1 });
const cr = (r) => `₹${crore(r)}\u00a0${t("crore")}`;
const amt = (r) => (r == null || isNaN(r) ? "—" : Math.abs(r) >= 1e7 ? cr(r) : Math.abs(r) >= 1e5
  ? `₹${(r / 1e5).toLocaleString("en-IN", { maximumFractionDigits: 1 })}\u00a0${t("lakh")}` : "₹" + Math.round(r).toLocaleString("en-IN"));
const rs = (r) => (r == null ? "—" : "₹" + Math.round(r).toLocaleString("en-IN"));
const pct = (x) => (x == null ? "—" : `${Math.round(100 * x)}%`);
const num = (n) => (n ?? 0).toLocaleString("en-IN");
const SEV = { high: 0, medium: 1, info: 2 };
const ev = (f) => (typeof f.evidence === "string" ? JSON.parse(f.evidence) : f.evidence || {});
const nm = (c) => (c ? (lang === "hi" && c.name_hi ? c.name_hi : c.name) : "");

// The measures on the All seats page and in a seat's comparison. All are shares, from summary.metrics.
const METRICS = {
  share: { get: (m) => (m.sanctioned ? m.paid / m.sanctioned : null) },
  done: { get: (m) => (m.sanctioned_n ? m.completed_n / m.sanctioned_n : null) },
  pnc: { get: (m) => m.pnc_share },
  stuck: { get: (m) => m.stuck_share },
  vendor: { get: (m) => m.top_vendor_share },
};
const fmtM = (v) => (v == null ? t("noData") : pct(v));

function niceStep(x) {
  const p = 10 ** Math.floor(Math.log10(x)), n = x / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
}

// Scale for a measure: a nice top value, five equal classes, the state average.
function scaleOf(k) {
  const M = state.summary.metrics || {};
  const seats = Object.keys(M).filter((id) => id !== "_state");
  const vals = seats.map((id) => METRICS[k].get(M[id])).filter((v) => v != null);
  // for the largest payee the state figure is one payee across all seats, so the seats' own average is the fair comparison
  const avg = k === "vendor" ? vals.reduce((a, b) => a + b, 0) / (vals.length || 1) : METRICS[k].get(M._state || {});
  const mx = Math.max(...vals, avg || 0, 1e-9);
  const step = niceStep(mx / 5);
  const top = Math.min(1, Math.ceil(mx / step) * step);
  return { top, avg, cls: (v) => (v == null ? -1 : Math.min(4, Math.floor((v / top) * 5))), seats };
}
const seqVar = (i) => (i < 0 ? "var(--nodata)" : `var(--seq-${i + 1})`);

// The page opens as soon as the small files are here; the maps and the monthly payments fill in when they arrive.
async function load() {
  const get = (f) => fetch(`data/${f}`).then((r) => { if (!r.ok) throw new Error(`${f} ${r.status}`); return r.json(); }), msg = $("#load-msg");
  msg.hidden = false; msg.innerHTML = `<span>${t("loadingSite")}</span>`;
  try {
    [state.cons, state.summary, state.meta, state.cAlloc] = await Promise.all([get("constituencies.json"), get("summary.json"), get("meta.json"), get("allocations.json").catch(() => [])]);
  } catch (e) {
    msg.innerHTML = `<span>${t("loadSiteFailed")}</span> <button type="button" class="btn">${t("tryAgain")}</button>`;
    msg.querySelector("button").addEventListener("click", load);
    return;
  }
  msg.hidden = true;
  Object.values(state.summary.rules).forEach((r) => r.top.forEach((f) => (f.ev = ev(f))));
  state.seatCache = {};
  state.byId = Object.fromEntries(state.cons.map((c) => [c.id, c]));
  readHash();
  render();
  const more = await Promise.all([get("mp_parliamentary.geojson"), get("months.json").catch(() => null)]).catch(() => null);
  if (!more) return;
  [state.pcGeo, state.months] = more;
  if (state.page === "home") drawLapse(); else if (state.page === "compare") renderCompare();
}

// #money, #compare, #flags, #follow: pages (follow.js reads the rest of its own address). #MP-PC-10: a seat's story (tab=compare or flags scrolls to that part).
// #MP-PC-10?tab=money&view=map&payee=9318&work=... : the seat's list of works, a chart, filters and an open work
function readHash() {
  const [id, q] = location.hash.slice(1).split("?");
  state.page = PAGES.includes(id) ? id : state.byId[id] ? "seat" : "home";
  selected = state.page === "seat" ? id : null;
  if (!selected) return;
  const p = Object.fromEntries(new URLSearchParams(q || ""));
  state.openWork = p.work;
  const { tab, view } = p;
  ["work", "tab", "view"].forEach((k) => delete p[k]);
  X.F = p;
  X.view = ["flow", "net", "map", "all"].includes(view) ? view : "list";
  state.tab = TABS.includes(tab) ? tab : q ? "money" : "summary";   // links from before the tabs carried filters only
}

function render() {
  document.documentElement.lang = lang;
  document.querySelectorAll("[data-i18n]").forEach((el) => (el.textContent = t(el.dataset.i18n)));
  document.querySelectorAll("[data-i18n-html]").forEach((el) => (el.innerHTML = t(el.dataset.i18nHtml)));
  document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => (el.placeholder = t(el.dataset.i18nPlaceholder)));
  document.querySelectorAll("[data-lang]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.lang === lang));
  document.querySelectorAll("[data-i18n-label]").forEach((el) => el.setAttribute("aria-label", t(el.dataset.i18nLabel)));
  if (!state.byId) return;                     // language switched before the data arrived; load() draws the page
  showPage();
  $("#generated").textContent = `${t("generated")}: ${(state.meta.updated_at || state.meta.generated_at).replace("T", " ")}`;
}

// ------------------------------------------------------------ pages: only the open one is drawn
function showPage() {
  stopLapse();
  const page = state.page;
  document.querySelectorAll("[data-page]").forEach((el) => (el.hidden = el.dataset.page !== page));
  document.querySelectorAll("[data-nav]").forEach((a) => (a.dataset.nav === page ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
  $("#tooltip").hidden = true;
  const name = page === "seat" ? nm(state.byId[selected]) : page === "home" ? "" : t({ money: "moneyTitle", compare: "navCompare", flags: "navFlags", follow: "navFollow" }[page]);
  document.title = (name ? name + " · " : "") + "Jan Hisab · जन हिसाब";
  ({ home: renderHome, money: renderMoney, compare: renderCompare, flags: renderFlags, seat: renderSeat, follow: renderFollow })[page]();
}

// ------------------------------------------------------------ map + ranking
function projection(geo) {
  const all = geo.features.flatMap((f) => rings(f.geometry)).flat();
  const lons = all.map((p) => p[0]), lats = all.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...lons), Math.max(...lons), Math.min(...lats), Math.max(...lats)];
  const k = Math.cos((((y0 + y1) / 2) * Math.PI) / 180);
  const W = 700, H = Math.round((W * (y1 - y0)) / ((x1 - x0) * k));
  const px = (p) => `${(((p[0] - x0) * k) / ((x1 - x0) * k) * W).toFixed(1)},${(((y1 - p[1]) / (y1 - y0)) * H).toFixed(1)}`;
  return { W, H, d: (f) => rings(f.geometry).map((r) => "M" + r.map(px).join("L") + "Z").join("") };
}

function rings(g) {
  if (!g) return [];
  return g.type === "Polygon" ? g.coordinates : g.coordinates.flat();
}

function label(c) {
  if (!c) return "";
  return c.kind === "AC" ? `${c.number}. ${nm(c)} (${c.district})` : `${c.number}. ${nm(c)}`;
}

// Monthly payment columns.
function drawMonths(el, pays) {
  const by = {};
  pays.forEach((p) => { if (!p.paid_on) return; const k = String(p.paid_on).slice(0, 7); const b = (by[k] ||= { v: 0, n: 0 }); b.v += p.amount; b.n++; });
  const keys = Object.keys(by).sort();
  if (!keys.length) { el.innerHTML = ""; return; }
  const months = [];
  for (let [y, m] = keys[0].split("-").map(Number); ; m++) {
    if (m > 12) { m = 1; y++; }
    const k = `${y}-${String(m).padStart(2, "0")}`;
    months.push(k);
    if (k >= keys[keys.length - 1]) break;
  }
  const W = Math.max(280, el.clientWidth || 500), H = 180, mg = { t: 22, r: 4, b: 24, l: 40 };
  const iw = W - mg.l - mg.r, ih = H - mg.t - mg.b;
  const max = Math.max(...months.map((k) => by[k]?.v || 0));
  const unit = max >= 2e7 ? 1e7 : 1e5, uName = unit === 1e7 ? t("crore") : t("lakh");
  const step = niceStep(max / 4), top = Math.ceil(max / step) * step;
  const y = (v) => mg.t + ih - (v / top) * ih;
  const band = iw / months.length, bw = Math.max(1, band - 2);
  let g = "";
  for (let v = 0; v <= top + 1e-6; v += step) {
    g += `<line class="grid" x1="${mg.l}" x2="${W - mg.r}" y1="${y(v)}" y2="${y(v)}"/><text x="${mg.l - 6}" y="${y(v) + 4}" text-anchor="end">${(v / unit).toLocaleString("en-IN", { maximumFractionDigits: 1 })}</text>`;
  }
  g += `<text x="${mg.l - 6}" y="${mg.t - 10}" text-anchor="end">₹ ${uName}</text>`;
  months.forEach((k, i) => {
    const v = by[k]?.v || 0, x0 = mg.l + band * i + 1, h = y(0) - y(v), r = Math.min(3, h, bw / 2);
    if (v > 0) g += `<path d="M${x0},${y(0)} v${-(h - r)} q0,${-r} ${r},${-r} h${bw - 2 * r} q${r},0 ${r},${r} v${h - r} z" fill="var(--series-1)"/>`;
    const firstJan = months.findIndex((q) => q.endsWith("-01"));
    if (k.endsWith("-01") || (i === 0 && (firstJan < 0 || firstJan * band > 34))) g += `<text x="${x0}" y="${H - 6}">${k.slice(0, 4)}</text>`;
    g += `<rect class="hit" data-k="${k}" x="${mg.l + band * i}" y="${mg.t}" width="${band}" height="${ih}"/>`;
  });
  g += `<line class="axis" x1="${mg.l}" x2="${W - mg.r}" y1="${y(0)}" y2="${y(0)}"/>`;
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(t("monthlyTitle"))}">${g}</svg>`;
  el.querySelectorAll(".hit").forEach((h) => hover(h, () => {
    const k = h.dataset.k, b = by[k] || { v: 0, n: 0 };
    const d = new Date(k + "-01").toLocaleString(t("months"), { month: "long", year: "numeric" });
    return `<strong>${d}</strong><br>${amt(b.v)}<br><span class="muted">${b.n} ${b.n === 1 ? t("payment") : t("payments")}</span>`;
  }));
}

// ------------------------------------------------------------ flags with mini charts
function replyHref(f) {
  const seat = state.byId[f.ev.constituency_id];
  const subject = `Reply / correction: ${f.rule} — ${seat ? label(seat) : ""} — ${f.entity_id}`;
  const body = `Flag: ${f.rule}\nRecord: ${f.entity_id}\nPage: ${location.href.split("#")[0]}\n\nYour reply or correction:\n`;
  return `mailto:janhisab@proton.me?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

function miniPair(rows) {
  const top = Math.max(...rows.map((r) => r[1] || 0), 1e-9) > 1 ? Math.max(...rows.map((r) => r[1])) : 1;
  return `<div class="mini">${rows.map(([lab, v, col]) => `<div class="pair"><span>${lab}</span>
    <span class="t"><span style="width:${((100 * (v || 0)) / top).toFixed(1)}%;background:${col}"></span></span><span class="num">${pct(v)}</span></div>`).join("")}</div>`;
}

function flagMini(f) {
  const e = f.ev;
  if (f.rule === "work_cost_outlier" && e.unit_cost && e.peer_p10 != null) {
    const lo = Math.min(e.peer_p10, e.unit_cost) / 1.6, hi = Math.max(e.peer_p90, e.unit_cost) * 1.6;
    const W = 300, x = (v) => 10 + ((W - 20) * Math.log(v / lo)) / Math.log(hi / lo);
    const bx0 = x(e.peer_p10), bx1 = x(e.peer_p90), me = x(e.unit_cost), mid = (bx0 + bx1) / 2;
    return `<div class="mini"><svg viewBox="0 0 ${W} 58" role="img" aria-label="${esc(t("thisWork"))} ${amt(e.unit_cost)}; ${esc(t("usual"))} ${amt(e.peer_p10)}–${amt(e.peer_p90)}">
      <rect class="band" x="${bx0}" y="22" width="${Math.max(3, bx1 - bx0)}" height="12" rx="4"/>
      <line class="med" x1="${x(e.peer_median)}" x2="${x(e.peer_median)}" y1="18" y2="38"/>
      <text x="${Math.min(W - 4, Math.max(4, mid))}" y="52" text-anchor="${mid < 90 ? "start" : mid > W - 90 ? "end" : "middle"}">${t("usual")} ${amt(e.peer_p10)}–${amt(e.peer_p90)}</text>
      <line class="med" x1="${me}" x2="${me}" y1="16" y2="28" style="stroke-dasharray:2 2"/>
      <circle class="me" cx="${me}" cy="28" r="7"/>
      <text class="strong" x="${Math.min(me, W - 4)}" y="11" text-anchor="${me > W - 90 ? "end" : me < 90 ? "start" : "middle"}">${t("thisWork")} ${amt(e.unit_cost)}${(e.quantity || 1) > 1 ? ` ${t("perItem")}` : ""} · ${Math.round(e.unit_cost / e.peer_median)}×</text>
    </svg></div>`;
  }
  if ((f.rule === "paid_not_completed" || f.rule === "stalled_work") && e.share != null)
    return miniPair([[t("thisSeat"), e.share, "var(--serious)"], [t("stateAvg"), e.state_share, "var(--dot)"]]);
  if (f.rule === "vendor_share" && e.total)
    return miniPair([[`<span title="${esc(e.vendor)}">${esc(e.vendor)}</span>`, e.amount / e.total, "var(--series-2)"]]);
  if (f.rule === "same_day_cluster") {
    const days = (e.days || []).slice().sort((a, b) => String(a.date).localeCompare(String(b.date)));
    const mx = Math.max(...days.map((d) => d.works), 1), W = 300, bw = Math.min(34, (W - 8) / Math.max(days.length, 1) - 4);
    const cols = days.map((d, i) => {
      const h = Math.max(2, (44 * d.works) / mx), x0 = 4 + i * (bw + 4), r = Math.min(4, h / 2, bw / 2);
      return `<path d="M${x0},62 v${-(h - r)} q0,${-r} ${r},${-r} h${bw - 2 * r} q${r},0 ${r},${r} v${h - r} z" fill="var(--series-2)"><title>${esc(d.date)}: ${d.works} ${t("worksN")}, ${amt(d.total)}</title></path>
        <text class="strong" x="${x0 + bw / 2}" y="${58 - h}" text-anchor="middle">${d.works}</text>`
        + (days.length <= 6 ? `<text x="${x0 + bw / 2}" y="76" text-anchor="middle">${new Date(d.date).toLocaleDateString(t("months"), { day: "numeric", month: "short" })}</text>` : "");
    }).join("");
    return `<div class="mini"><div class="chips facts"><span>${num((e.works || []).length)} ${t("worksN")}</span><span>${amt(e.total)}</span><span>${esc(typeLabel(typeName(e.sector)))}</span></div>
      <svg viewBox="0 0 ${W} 80" role="img" aria-label="${days.map((d) => `${d.date}: ${d.works}`).join(", ")}">${cols}</svg></div>`;
  }
  return "";
}

// ------------------------------------------------------------ tooltip
function hover(el, html) {
  const tip = $("#tooltip");
  el.addEventListener("pointermove", (e) => {
    tip.innerHTML = html(); tip.hidden = false;
    const r = tip.getBoundingClientRect();
    tip.style.left = Math.max(8, Math.min(e.clientX + 14, innerWidth - r.width - 8)) + "px";
    tip.style.top = (e.clientY - r.height - 12 < 8 ? e.clientY + 18 : e.clientY - r.height - 12) + "px";
  });
  el.addEventListener("pointerleave", () => (tip.hidden = true));
}

// ------------------------------------------------------------ events
document.querySelectorAll("[data-lang]").forEach((b) => b.addEventListener("click", () => {
  lang = b.dataset.lang; localStorage.setItem("jh-lang", lang); render();
}));
let rz, lastW = innerWidth;
addEventListener("resize", () => {
  if (innerWidth === lastW) return;            // ignore mobile address-bar resizes
  lastW = innerWidth;
  clearTimeout(rz);
  rz = setTimeout(() => { if (!state.cons) return; showPage(); }, 150);
});

// Back from an open work, or forward to one: only the work closes or opens, and the page stays where it was
const withoutWork = (url) => { const [id, q] = (url.split("#")[1] || "").split("?"), p = new URLSearchParams(q || ""), work = p.get("work"); p.delete("work"); p.sort(); return { page: `${id}?${p}`, work }; };
addEventListener("hashchange", (e) => {
  if (!state.byId) return;
  const a = withoutWork(e.oldURL), b = withoutWork(e.newURL);
  if (state.page === "seat" && a.page === b.page && a.work !== b.work && X.seat) { if (b.work) openWork(b.work, true); else if ($("#work").open) $("#work").close(); return; }
  if ($("#work").open) $("#work").close(); readHash(); scrollTo(0, 0); showPage();
});
addEventListener("DOMContentLoaded", load);
