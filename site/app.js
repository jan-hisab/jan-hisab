// Jan Hisab front end. Plain SVG, no framework (d3-force lays out the network view in explore.js), so the site is fast,
// works offline once loaded, and is easy for volunteers to read.
"use strict";

// typeName: the official type without its number, the same in both languages (used in links). typeLabel: what visitors read.
const typeName = (s) => (s || "Other").replace(/^\d+(\.\d+)*\s+/, "");
const typeLabel = (n) => (n === "Other" ? t("noType") : WORK_TYPES[n]?.[lang === "hi" ? 1 : 0] || n);
const PAGES = ["compare", "follow", "standout"];            // the pages beside "Look up" (look.js) and a seat's full list of works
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
  state.seatCache = {};
  state.byId = Object.fromEntries(state.cons.map((c) => [c.id, c]));
  readHash();
  render();
  Look.warm();                                 // so that the first pick answers at once
  if (state.page === "look" && state.openWork) { Look.open(state.openWork); state.openWork = null; }
}

// #look?..., #, #flags, #money and #MP-PC-10: the page a visitor steers, read by look.js. #compare, #follow: pages (follow.js reads its own address).
// #MP-PC-10?tab=money&view=map&payee=9318&work=... : a seat's full list of works, a chart, filters and an open work
function readHash() {
  const [id, q] = location.hash.slice(1).split("?"), p = Object.fromEntries(new URLSearchParams(q || ""));
  if (state.byId[id] && p.tab === "compare") return history.replaceState(null, "", "#compare"), readHash();
  selected = null; state.openWork = p.work;
  state.page = PAGES.includes(id) ? id : Look.read(id, q) ? "look" : "seat";
  if (state.page !== "seat") return;
  selected = id;
  const { view } = p;
  ["work", "tab", "view"].forEach((k) => delete p[k]);
  X.F = p;
  X.view = ["flow", "net", "map", "all"].includes(view) ? view : "list";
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
function showPage(user) {
  const page = state.page, nav = page === "look" ? (Look.view === "ask" && Look.path() === "[]" ? "flags" : "look") : page;
  document.querySelectorAll("[data-page]").forEach((el) => (el.hidden = el.dataset.page !== page));
  document.querySelectorAll("[data-nav]").forEach((a) => (a.dataset.nav === nav ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
  $("#tooltip").hidden = true;
  const name = page === "seat" ? nm(state.byId[selected]) : page === "look" ? Look.title() : t({ compare: "navCompare", follow: "navFollow", standout: "navStandout" }[page]);
  document.title = (name ? name + " · " : "") + "Jan Hisab · जन हिसाब";
  ({ look: () => Look.render(user), compare: renderCompare, seat: renderSeat, follow: renderFollow, standout: renderStandout })[page]();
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

// ------------------------------------------------------------ questions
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
  const a = withoutWork(e.oldURL), b = withoutWork(e.newURL), was = state.page, path = Look.path();
  if (a.page === b.page && a.work !== b.work && (was === "look" || (was === "seat" && X.seat))) {
    if (!b.work) closeWork(); else if (was === "look") Look.open(b.work, true); else openWork(b.work, true);
    return;
  }
  closeWork();
  readHash();
  // another way of showing the same things leaves the page where it is; a new step starts at the top
  const same = was === "look" && state.page === "look" && Look.path() === path;
  if (!same) scrollTo(0, 0);
  showPage(same ? "view" : "step");
  if (state.page === "look" && state.openWork) { Look.open(state.openWork); state.openWork = null; }
});
// a browser that kept the page of an earlier release beside these newer files fetches the page again, once
addEventListener("DOMContentLoaded", () => {
  if (typeof Look !== "undefined") { sessionStorage.removeItem("jh-page"); return load(); }
  if (!sessionStorage.getItem("jh-page")) { sessionStorage.setItem("jh-page", "1"); location.reload(); }
});
