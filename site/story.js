// Jan Hisab story pages: what a visitor reads first. One answer, one bar that always adds up to 100%, then details on request.
// Uses the helpers in app.js; the charts and list of works behind "Look deeper" are in explore.js.
"use strict";

// ------------------------------------------------------------ numbers
const total = (a, k) => a.reduce((s, x) => s + (x[k] || 0), 0);
// Round parts to whole units so that they still add up to the rounded total (largest remainder).
function roundParts(parts, unit, sum = parts.reduce((a, b) => a + b, 0)) {
  const raw = parts.map((v) => v / unit), out = raw.map(Math.floor);
  let left = Math.round(sum / unit) - out.reduce((a, b) => a + b, 0);
  raw.map((v, i) => [v - out[i], i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (left > 0) { out[i]++; left--; } });
  return out.map((v) => v * unit);
}
// Where approved money is now. The three parts always add up to the whole, in rupees and in percent.
function moneyParts(m) {
  const raw = [m.completed, Math.max(0, m.paid - m.completed), Math.max(0, m.sanctioned - m.paid)];
  // whole and paid are rounded as everywhere else on the site; the parts are what is left, so they always add up
  const u = (x) => Math.round(x / 1e6) * 1e6, whole = u(m.sanctioned), paid = u(m.paid), done = u(m.completed);
  const v = [done, paid - done, whole - paid], p = roundParts(raw.map((x) => (100 * x) / (m.sanctioned || 1)), 1);
  return { raw, v, p, whole, paid };
}
const smallPct = (p, raw) => (raw > 0 && p < 1 ? "<1%" : `${Math.round(p)}%`);

// ------------------------------------------------------------ parts every page shares
const sec = (title, answer, body, cls = "") => `<section class="sec ${cls}"><h3>${title}</h3>${answer ? `<p class="answer">${answer}</p>` : ""}${body}</section>`;
// segs: [{ cls, v (share), label, note, amount, pct, stage }]
function splitBar(title, whole, segs) {
  return `<p class="bar-head"><span>${title}</span><strong>${whole}</strong></p>
    <div class="money" aria-hidden="true">${segs.filter((s) => s.v > 0).map((s) => `<i class="${s.cls}" style="--v:${s.v}"></i>`).join("")}</div>
    <ul class="states">${segs.map((s) => { const tag = s.stage ? "button" : "div";
      return `<li><${tag} class="st" ${s.stage ? `type="button" data-stage="${s.stage}"` : ""}><i class="key ${s.cls}"></i><span>${s.label}${s.note ? `<small>${s.note}</small>` : ""}</span><span class="n">${s.amount}<small>${s.pct}</small></span></${tag}></li>`; }).join("")}</ul>`;
}
function moneyBar(m, split, link) {
  const { raw, v, p, whole } = moneyParts(m);
  return splitBar(t("approvedMoney"), t("whole")(cr(whole)), [
    { cls: "done", label: t("mDone"), note: `${num(m.completed_n)} ${t("worksN")}`, stage: link && "done" },
    { cls: "open", label: t("mOpen"), note: split || t("mOpenNote"), stage: link && "open" },
    { cls: "wait", label: t("mDue"), note: t("mDueNote"), stage: link && "due" },
  ].map((s, i) => ({ ...s, v: raw[i], amount: cr(v[i]), pct: smallPct(p[i], raw[i]) })));
}
// rows: [{ name, v, right, pick }]
function bars(rows, max) {
  return `<ul class="hbars">${rows.map((r) => `<li${r.pick ? ` data-f="${esc(r.pick[0])}" data-v="${esc(r.pick[1])}"` : ""}><span>${r.pick ? `<button type="button" class="linkish">${esc(r.name)}</button>` : esc(r.name)}</span><span class="num">${r.right}</span>
    <span class="hb"><span style="width:${((100 * r.v) / max).toFixed(1)}%"></span></span></li>`).join("")}</ul>`;
}
const fold = (title, body, id = "") => `<details class="more"${id ? ` id="${id}"` : ""}><summary>${title}</summary>${body}</details>`;
const linkRow = (items) => `<ul class="links-list">${items.map(([href, text]) => `<li><a href="${href}">${text}</a></li>`).join("")}</ul>`;
const cleanName = (s) => { const n = String(s || "").replace(/\(.*?\)/g, "").trim(); return n === n.toUpperCase() ? n.toLowerCase().replace(/(^|[\s.])\w/g, (c) => c.toUpperCase()) : n; };

// ------------------------------------------------------------ home
let riverPlayed = false;                       // the picture moves once per visit, then only when asked
function renderHome() {
  const m = (state.summary.metrics || {})._state;
  if (m) {
    drawRiver(m, !riverPlayed); riverPlayed = true;
    $("#river-again").onclick = () => drawRiver(m, true);
    $("#river-note").textContent = `${t("period")} ${t("openMeans")}`;
  }
  const list = $("#seat-list"), seats = state.cons.filter((c) => c.kind === "PC").map((c) => [nm(c), c.id]).sort((a, b) => a[0].localeCompare(b[0], lang));
  list.innerHTML = `<option value="">${t("listPick")}</option>${seats.map(([n, id]) => `<option value="${id}">${esc(n)}</option>`).join("")}`;
  list.onchange = () => { if (list.value) select(list.value); };
  $("#home-how").innerHTML = `<h3 class="h-big">${t("howTitle")}</h3><ol class="how">${t("how").map(([a, b]) => `<li><strong>${a}</strong><span>${b}</span></li>`).join("")}</ol><p class="note">${t("howNote")}</p>`;
  drawLapse();
  $("#home-next").innerHTML = `<h3 class="h-big">${t("nextT")}</h3><div class="next">${t("next").map(([href, a, b]) => `<a href="${href}"><strong>${a}</strong><span>${b}</span></a>`).join("")}</div>`;
}

// ------------------------------------------------------------ the state's money: what for, and who was paid
async function renderMoney() {
  const box = $('[data-page="money"]');
  if (!state.flow) {
    box.innerHTML = `<p class="muted">${t("loading")}</p>`;
    try { await loadFlow(); } catch (e) { box.innerHTML = `<p class="empty">${t("loadFailed")}</p>`; return; }
    if (state.page !== "money") return;
  }
  const sum = total(state.flow, "amount"), by = (k) => [...group(state.flow, (r) => r[k], (r) => r.amount)].sort((a, b) => b[1] - a[1]);
  const types = by("sector").filter(([k]) => k !== "Other"), kinds = by("payee_kind");
  const row = (name) => ([k, v]) => ({ name: name(k), v, right: `${amt(v)} · ${pct(v / sum)}` });
  const tr = types.map(row(typeLabel)), kr = kinds.map(row((k) => t("kinds")[k])), top3 = tr.slice(0, 3).reduce((a, r) => a + r.v, 0);
  box.innerHTML = `<p class="crumb"><a href="#">← ${t("navHome")}</a></p><h2 class="title">${t("moneyTitle")}</h2>
    <p class="answer">${t("moneyAnswer")(cr(moneyParts(state.summary.metrics._state).paid), pct(top3 / sum), tr.slice(0, 3).map((r) => esc(r.name)).join(", "))}</p>
    ${bars(tr.slice(0, 8), tr[0].v)}${fold(t("allTypes")(tr.length - 8), bars(tr.slice(8), tr[0].v))}
    ${sec(t("whoT"), t("whoState")(kr[0].name, pct(kr[0].v / sum)), bars(kr, kr[0].v) + `<p class="note">${t("kindNote")}</p>`)}
    <section class="sec">${fold(t("trailT"), `<div id="state-flow"></div>`, "trail")}</section>`;
  $("#trail").addEventListener("toggle", (e) => { if (e.target.open) renderState(); });
}
// ------------------------------------------------------------ all seats: a map and a list of the same measure
function renderCompare() {
  $("#metric").innerHTML = Object.keys(METRICS).map((k) => `<button type="button" data-k="${k}">${t("metric")[k]}</button>`).join("");
  $("#metric").querySelectorAll("button").forEach((b) => b.addEventListener("click", () => { metric = b.dataset.k; compareBy(paths, true); }));
  const paths = seatMapPic($("#map"), t("onMap"));
  $("#rank").innerHTML = "";
  compareBy(paths, false);
}
function compareBy(paths, move) {
  const M = state.summary.metrics || {}, sc = scaleOf(metric), val = (id) => (M[id] ? METRICS[metric].get(M[id]) : null), list = $("#rank");
  $("#metric").querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.k === metric));
  $("#metric-desc").textContent = t("metricDesc")[metric];
  const rows = state.cons.filter((c) => c.kind === "PC").map((c) => ({ id: c.id, name: nm(c), v: val(c.id) })).sort((a, b) => (b.v ?? -1) - (a.v ?? -1));
  const known = rows.filter((r) => r.v != null), hi = known[0], lo = known[known.length - 1];
  $("#compare-answer").textContent = hi ? t("compareAnswer")(hi.name, pct(hi.v), lo.name, pct(lo.v), pct(sc.avg)) : "";
  const at = rows.findIndex((r) => (r.v ?? -1) < sc.avg);           // the state average sits in the list where it falls
  rows.splice(at < 0 ? rows.length : at, 0, { id: "avg", name: t("stateAvg"), v: sc.avg });

  const was = new Map([...list.children].map((li) => [li.dataset.id, li.getBoundingClientRect().top]));
  rows.forEach((r) => {
    let li = list.querySelector(`[data-id="${r.id}"]`);
    if (!li) {
      const tag = r.id === "avg" ? "div" : "button";
      li = document.createElement("li"); li.dataset.id = r.id; li.className = r.id === "avg" ? "avg" : "";
      li.innerHTML = `<${tag} class="rk" ${tag === "button" ? 'type="button"' : ""}><span class="nm">${esc(r.name)}</span><span class="tr"><span></span></span><span class="v"></span></${tag}>`;
      if (tag === "button") li.firstChild.addEventListener("click", () => select(r.id));
    }
    li.querySelector(".tr > span").style.width = `${((100 * (r.v || 0)) / sc.top).toFixed(1)}%`;
    li.querySelector(".v").textContent = fmtM(r.v);
    list.append(li);                                                // the order read aloud is the order shown
  });
  if (move && !still()) [...list.children].forEach((li) => { const dy = was.get(li.dataset.id) - li.getBoundingClientRect().top; if (dy) li.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], { duration: 650, easing: "cubic-bezier(.3,.8,.3,1)" }); });

  paths.forEach((p) => {
    const v = val(p.dataset.id), li = list.querySelector(`[data-id="${p.dataset.id}"]`), both = (on) => () => { p.classList.toggle("hot", on); li.classList.toggle("hot", on); };
    p.style.fill = seqVar(sc.cls(v)); p.dataset.value = `${fmtM(v)} · ${t("stateAvg")}: ${fmtM(sc.avg)}`;
    p.setAttribute("aria-label", `${nm(state.byId[p.dataset.id])}: ${fmtM(v)}`);
    if (!move && matchMedia("(hover: hover)").matches) [p, li].forEach((el) => { el.addEventListener("pointerenter", both(true)); el.addEventListener("pointerleave", both(false)); });
  });
  $("#map .tapped").innerHTML = "";
  const b = (i) => `${Math.round((sc.top * i * 100) / 5)}%`;
  $("#scale").innerHTML = [0, 1, 2, 3, 4].map((i) => `<span style="--c:var(--seq-${i + 1})">${b(i)}–${b(i + 1)}</span>`).join("");
}

// ------------------------------------------------------------ questions (flags)
function flagCard(f, withSeat) {
  const c = withSeat && state.byId[f.ev.constituency_id], work = !withSeat && X.seat?.byId.has(f.entity_id);
  return `<div class="flag">${c ? `<button type="button" class="seatlink" data-go="${c.id}">${esc(nm(c))}</button>` : ""}${flagMini(f)}
    <p>${esc((lang === "hi" && f.explanation_hi) || f.explanation)}</p>
    <p class="links">${work ? `<button type="button" class="linkish" data-open="${esc(f.entity_id)}">${t("seeWork")}</button>` : ""}${Follow.flagHref(f) ? `<a href="${esc(Follow.flagHref(f))}">${t("followPays")}</a>` : ""}${f.ev.source_url ? `<a href="${esc(f.ev.source_url)}">${t("source")}</a>` : ""}<a href="${replyHref(f)}">${t("replyLink")}</a></p></div>`;
}
const question = (r, n, desc, body) => `<details class="q"><summary><span>${esc(t("askRule")[r] || t("ruleTitle")[r] || r)}</span><span class="count">${num(n)}</span></summary><p class="note">${esc(desc)}</p>${body}</details>`;
const bySeverity = (a, b) => SEV[a.sev] - SEV[b.sev] || b.n - a.n;
function seatQuestions(flags) {
  const by = {};
  flags.forEach((f) => (by[f.rule] ||= []).push(f));
  return Object.entries(by).map(([r, fs]) => ({ r, fs, n: fs.length, sev: fs[0].severity })).sort(bySeverity)
    .map(({ r, fs, n }) => question(r, n, t("rules")[r] || "", fs.map((f) => flagCard(f)).join(""))).join("");
}
function wireFlags(root) {
  root.querySelectorAll("[data-go]").forEach((b) => b.addEventListener("click", () => select(b.dataset.go)));
  root.querySelectorAll("[data-open]").forEach((b) => b.addEventListener("click", () => explore({}, "list", b.dataset.open)));
}
// One card for each question: what it means, what could explain it, and a real example
function renderFlags() {
  const rules = Object.entries(state.summary.rules).map(([r, x]) => ({ r, x, n: x.count, sev: x.severity })).sort(bySeverity);
  $("#flags-answer").textContent = rules.length ? t("flagsAnswer")(num(rules.reduce((a, q) => a + q.n, 0))) : t("askNone");
  const pick = $("#flags-seat"), S = state.summary.seats;
  pick.innerHTML = `<option value="">${t("listPick")}</option>${state.cons.filter((c) => c.kind === "PC").map((c) => [nm(c), c.id, S[c.id]?.flags || 0]).sort((a, b) => a[0].localeCompare(b[0], lang)).map(([n, id, k]) => `<option value="${id}">${esc(n)} (${num(k)})</option>`).join("")}`;
  pick.onchange = () => { if (pick.value) location.hash = `${pick.value}?tab=flags`; };
  $("#flags").innerHTML = rules.map(({ r, x, n }) => { const [first, ...rest] = x.top, a = Follow.flagHref(first);
    return `<section class="qcard"><div><p class="qn">${num(n)}</p><h3 class="h-big">${esc(t("askRule")[r] || t("ruleTitle")[r] || r)}</h3><p>${esc(t("rules")[r] || "")}</p>
      ${t("qWhy")[r] ? `<p class="why-ok"><strong>${t("qExplain")}</strong> ${esc(t("qWhy")[r])}</p>` : ""}${a ? `<p><a class="btn main" href="${esc(a)}">${t("followPays")}</a></p>` : ""}</div>
      <div><p class="note">${t("qExample")}</p>${flagCard(first, true)}${rest.length ? `<details class="more"><summary>${t("qMore")}</summary>${rest.map((f) => flagCard(f, true)).join("")}${n > x.top.length ? `<p class="note">${t("topOnly")(x.top.length, num(n))}</p>` : ""}</details>` : ""}</div></section>`; }).join("");
  wireFlags($("#flags"));
}

// ------------------------------------------------------------ one seat
function select(id, F, view) {
  selected = id;
  state.page = "seat"; state.tab = F ? "money" : "summary";
  X.F = F || {}; X.view = view || "list"; X.shown = 15;
  writeHash(null, true); showPage(); scrollTo(0, 0);
}
// The seat's list of works, opened with a filter, a chart or a single work
function explore(F, view, work) {
  state.tab = "money"; state.openWork = work;
  X.F = F; X.view = view; X.shown = 15;
  writeHash(null, true); showPage(); scrollTo(0, 0);
}

// A seat's works, payments and flags, fetched once
async function loadSeat(id) {
  if (state.seatCache[id]) return state.seatCache[id];
  const d = await fetch(`data/seats/${id}.json`).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });
  d.flags.forEach((f) => (f.ev = ev(f)));
  d.byWork = {};
  d.flags.forEach((f) => [f.entity_id, ...(f.ev.works || [])].forEach((w) => (d.byWork[w] ||= []).push(f)));
  prepSeat(d);
  return (state.seatCache[id] = d);
}

async function renderSeat() {
  const c = state.byId[selected], pc = c.kind === "PC" ? c : state.byId[c.pc_id], box = $("#seat");
  if (!state.summary.seats[pc.id]) { box.innerHTML = `<div class="column"><h2 class="title">${esc(nm(c))}</h2><p class="empty">${t("noWorks")}</p></div>`; return; }
  if (!state.seatCache[pc.id]) {
    box.innerHTML = `<div class="column"><h2 class="title">${esc(nm(c))}</h2><p class="muted">${t("loading")}</p></div>`;
    try { await loadSeat(pc.id);
    } catch (e) { box.innerHTML = `<p class="empty">${t("loadFailed")}</p>`; return; }
    if (state.page !== "seat" || state.byId[selected] !== c) return;   // the visitor moved on while this loaded
  }
  X.seat = state.seatCache[pc.id]; X.pcId = pc.id;
  if (state.tab === "money") {
    box.innerHTML = `<p class="crumb"><a href="#${selected}">← ${t("back")} ${esc(nm(c))}</a></p><h2 class="title">${t("worksOf")(esc(nm(pc)))}</h2><div id="explore"></div>`;
    renderExplore();
    if (state.openWork) { openWork(state.openWork, true); state.openWork = null; }
    return;
  }
  seatStory(box, c, pc, X.seat);
}

// The one thing to say first: whichever of "marked complete" and "paid out" is furthest from the other seats.
function seatLead(pc, m) {
  const M = state.summary.metrics, ids = Object.keys(M).filter((id) => id !== "_state");
  const off = (k) => { const v = ids.map((id) => METRICS[k].get(M[id])).filter((x) => x != null), a = v.reduce((x, y) => x + y, 0) / v.length;
    return Math.abs(METRICS[k].get(m) - a) / (Math.sqrt(v.reduce((x, y) => x + (y - a) ** 2, 0) / v.length) || 1); };
  const k = off("done") >= off("share") ? "done" : "share", ctx = t("leadCtx")(pct(METRICS[k].get(m)), pct(METRICS[k].get(M._state))), q = moneyParts(m);
  return k === "done" ? [t("finished")(num(m.completed_n), num(m.sanctioned_n)), `${ctx} ${t("finishedNote")}`]
    : [t("leadPaid")(cr(q.paid), cr(q.whole)), `${ctx} ${t("leadPaidNote")}`];
}

function seatStory(box, c, pc, d) {
  const m = state.summary.metrics[pc.id], q = moneyParts(m), SM = state.summary.metrics._state, name = esc(nm(pc)), [lead, ctx] = seatLead(pc, m);
  if (state.pick?.seat !== pc.id) state.pick = { seat: pc.id, type: null, payee: null, more: {} };
  // terms, latest first
  const terms = state.cAlloc.filter((a) => a.constituency_id === pc.id && String(a.financial_year).startsWith("cumulative")).map((a) => {
    const term = a.financial_year.replace("cumulative ", ""), ws = d.works.filter((w) => w.tenure === term);
    return { term, mp: cleanName(a.representative), limit: a.entitled, ok: total(ws, "sanctioned_amount"), paid: total(ws, "spent_amount"), n: ws.filter((w) => w.sanctioned_amount).length, done: ws.filter((w) => w.stage === "done").length };
  }).sort((a, b) => b.term.localeCompare(a.term));
  const now = terms[0], who = (s) => s.toLowerCase().replace(/\b(shri|smt|dr|km|kumari)\b/g, "").replace(/[^a-z]/g, ""), one = new Set(terms.map((r) => who(r.mp))).size < 2;
  // the totals cover both terms, so whoever was MP in each of them is named, with that term's own figures
  const mps = !now ? "" : one ? `<p class="muted mp">${t(terms.length > 1 ? "mpBoth" : "mpOf")}: <strong>${esc(now.mp)}</strong></p>`
    : `<ul class="mps">${terms.map((r) => `<li><a href="#${pc.id}?${esc(new URLSearchParams({ term: r.term, tab: "money" }))}"><strong>${esc(r.mp)}</strong><span>${t("mpTerm")[r.term.slice(0, 2)] || esc(r.term)}</span><span>${t("mpLine")(cr(r.ok), num(r.done), num(r.n))}</span></a></li>`).join("")}</ul><p class="mps-sum">${t("mpTogether")}</p>`;

  const left = now && now.limit > 0 && now.ok <= now.limit ? (() => {
    const v = roundParts([now.ok, now.limit - now.ok], 1e6), w = v[0] + v[1], p = roundParts([(100 * now.ok) / now.limit, 100 - (100 * now.ok) / now.limit], 1);
    return sec(t("leftT"), t("left")(cr(w), cr(v[0])), splitBar(t("available"), t("whole")(cr(w)), [
      { cls: "plain", v: now.ok, label: t("approvedW"), amount: cr(v[0]), pct: smallPct(p[0], now.ok) },
      { cls: "wait", v: now.limit - now.ok, label: t("notYet"), amount: cr(v[1]), pct: smallPct(p[1], now.limit - now.ok) }])
      + fold(t("byTermT"), `<div class="scroll"><table class="tbl"><thead><tr><th>${t("term")}</th><th>${t("mpOf")}</th><th class="num">${t("sanctioned")}</th><th class="num">${t("paid")}</th></tr></thead><tbody>${terms.map((r) =>
        `<tr><td>${esc(r.term)}</td><td>${esc(r.mp)}</td><td class="num">${cr(r.ok)}</td><td class="num">${cr(r.paid)}</td></tr>`).join("")}</tbody></table></div>`));
  })() : "";
  const comp = `<ul class="versus">${["share", "done", "pnc"].filter((k) => METRICS[k].get(m) != null).map((k) => { const a = METRICS[k].get(m), b = METRICS[k].get(SM);
    return `<li><strong>${t("metric")[k]}</strong>${[[nm(pc), a, "me"], [t("stateAvg"), b, ""]].map(([l, v, cls]) => `<div class="rk ${cls}"><span class="nm">${esc(l)}</span><span class="tr"><span style="width:${(100 * v).toFixed(1)}%"></span></span><span class="v">${pct(v)}</span></div>`).join("")}</li>`; }).join("")}</ul>`;
  const acs = state.cons.filter((a) => a.pc_id === pc.id);

  box.innerHTML = `<section class="field hero">
      <p class="crumb"><a href="#compare">← ${t("compareTitle")}</a></p>
      <div class="seat-top"><div>
        <h2 class="title big">${esc(nm(c))}</h2>${c.kind === "AC" ? `<p class="note">${t("acNote")} <a href="#${pc.id}">${name}</a>.</p>` : ""}
        ${mps}
        <p class="lead-say">${lead}</p><p class="muted">${ctx}</p>
        <ul class="three"><li><strong>${cr(q.whole)}</strong>${t("sanctioned")}</li><li><strong>${cr(q.paid)}</strong>${t("paid")}</li><li><strong>${cr(q.v[2])}</strong>${t("notPaid")}</li></ul></div>
      <div><p class="sq-title" id="squares-t"></p><div id="squares"></div><ul class="sq-key" id="squares-key"></ul></div></div>
      <p class="note">${t("period")} ${t("recordLine")}, <a href="https://mplads.mospi.gov.in/">eSAKSHI</a>.</p></section>
    <div class="pickbar" id="pickbar" aria-live="polite"></div>
    <div class="tiles">
      <section><h3 class="h-big">${t("whatT")}</h3><p class="note">${t("whatSub")}</p><div id="s-what"></div></section>
      <section><h3 class="h-big">${t("whoT")}</h3><p class="note">${t("whoNote")}</p><div id="s-who"></div></section>
      <section class="wide"><h3 class="h-big">${t("followT")}</h3><ul class="sq-key flat"><li><i class="key done"></i>${t("stages").done}</li><li><i class="key open"></i>${t("notDone")}</li></ul><div id="s-flow"></div><button type="button" class="linkish more-btn" id="flow-more"></button></section>
    </div>
    <div class="tiles lower">
      <section class="wide" id="s-flags"><h3 class="h-big">${t("askT")}</h3><p class="answer">${d.flags.length ? t("ask")(d.flags.length) : t("askNone")}</p>${d.flags.length ? `<p class="note">${t("flagsSub")} ${t("askHow")}</p>${seatQuestions(d.flags)}` : ""}</section>
      ${left ? `<div>${left}</div>` : ""}
      <section class="sec" id="s-compare"><h3>${t("compT")}</h3>${comp}${linkRow([["#compare", t("toCompare")]])}</section>
      <div class="wide">${sec(t("deepT"), "", linkRow([[`#${selected}?tab=money`, t("everyWork")(num(d.works.length))],
        ...(c.kind === "AC" && d.works.some((w) => w.place?.ac === c.id) ? [[`#${selected}?ac=${c.id}&tab=money`, t("inAc")(esc(nm(c)))]] : []),
        [`#${selected}?tab=money&view=map`, t("onVillage")], [`#${selected}?tab=money&view=flow`, t("trail")]])
        + fold(t("monthlyTitle"), `<div class="chart" id="months"></div>`, "months-more")
        + fold(t("seatList"), `<div class="chips">${acs.map((a) => `<a href="#${a.id}">${esc(nm(a))}</a>`).join("")}</div>`))}</div>
    </div>`;
  $("#months-more").addEventListener("toggle", (e) => { if (e.target.open) drawMonths($("#months"), d.payments); });
  $("#flow-more").addEventListener("click", () => { state.pick.more.flow = !state.pick.more.flow; seatParts(d); });
  wireFlags(box);
  seatParts(d);
  if (state.tab === "flags" || state.tab === "compare") $(`#s-${state.tab}`).scrollIntoView();
}

// The parts of a seat's page that follow what the visitor picked: a kind of work, or a name that was paid
function seatParts(d) {
  const K = state.pick, works = d.works.filter((w) => w.sanctioned_amount), typeOf = (p) => d.byId.get(p.work_id)?.type || "Other";
  const chosen = works.filter((w) => (K.type == null || w.type === K.type) && (K.payee == null || w.pays.some((p) => p.key === K.payee)));
  const again = (k, v) => { K[k] = K[k] === v ? null : v; if (k === "type") K.payee = null; seatParts(d); };
  const label = [K.type != null && typeLabel(K.type), K.payee != null && payeeName(K.payee)].filter(Boolean).join(" → ");
  drawSquares(chosen, label ? t("squaresOf")(label) : t("squares"));

  $("#pickbar").innerHTML = label ? `<span><strong>${esc(label)}</strong> · ${num(chosen.length)} ${t("worksN")} · ${amt(total(chosen, "sanctioned_amount"))} ${t("approvedWord")}</span>
    <button type="button" class="btn main" id="pick-list">${t("seeThese")(chosen.length)}</button>${K.payee != null && K.payee !== "small" ? `<a class="btn" href="${esc(Follow.href(K.seat, "payee", K.payee))}">${t("followName")}</a>` : ""}<button type="button" class="btn" id="pick-all">${t("showAll")}</button>` : `<span>${t("pickHint")}</span>`;
  $("#pick-all")?.addEventListener("click", () => { K.type = K.payee = null; seatParts(d); });
  $("#pick-list")?.addEventListener("click", () => explore({ ...(K.type != null && { type: K.type }), ...(K.payee != null && { payee: K.payee }) }, "list"));

  // what for: approved money, split by where it is now
  const ty = new Map();
  works.forEach((w) => { const o = ty.get(w.type) || { all: 0, done: 0, open: 0 }, paid = w.spent_amount || 0; o.all += w.sanctioned_amount; o[w.stage === "done" ? "done" : "open"] += paid; ty.set(w.type, o); });
  const types = [...ty].sort((a, b) => (a[0] === "Other") - (b[0] === "Other") || b[1].all - a[1].all), tmax = Math.max(...types.map((x) => x[1].all), 1);
  $("#s-what").innerHTML = types.slice(0, K.more.type ? undefined : 5).map(([k, o]) => `<button type="button" class="pbar" data-type="${esc(k)}" aria-pressed="${K.type === k}"><span class="n">${esc(typeLabel(k))}</span><strong>${amt(o.all)}</strong>
    <span class="tr">${[["done", o.done], ["open", o.open], ["wait", Math.max(0, o.all - o.done - o.open)]].map(([c, v]) => (v > 0 ? `<i class="${c}" style="width:${((100 * v) / tmax).toFixed(2)}%"></i>` : "")).join("")}</span></button>`).join("")
    + (types.length > 5 ? `<button type="button" class="linkish more-btn" data-more="type">${t(K.more.type ? "fewer" : "moreKinds")}</button>` : "");

  // who was paid, for the chosen kind of work
  const pays = d.payments.filter((p) => K.type == null || typeOf(p) === K.type), sum = total(pays, "amount");
  const names = [...group(pays, (p) => p.key, (p) => p.amount)].filter(([k]) => k !== "small").sort((a, b) => b[1] - a[1]);
  const shown = names.slice(0, K.more.payee ? 30 : 5), rest = sum - shown.reduce((a, x) => a + x[1], 0), restN = new Set(pays.map((p) => p.vendor_id || p.vendor_name)).size - shown.length;
  $("#s-who").innerHTML = sum ? shown.map(([k, v]) => `<button type="button" class="pbar" data-payee="${esc(k)}" aria-pressed="${K.payee === k}"><span class="n">${esc(payeeName(k))}</span><strong>${pct(v / sum)}</strong><span class="tr"><i class="plain" style="width:${((100 * v) / (names[0]?.[1] || 1)).toFixed(2)}%"></i></span></button>`).join("")
    + (K.more.payee && restN > 0 ? `<p class="note">${t("everyone")(num(restN))}: ${pct(rest / sum)}</p>` : "")
    + (names.length > 5 || K.more.payee ? `<button type="button" class="linkish more-btn" data-more="payee">${K.more.payee ? t("fewer") : t("restGot")(pct(rest / sum))}</button>` : restN > 0 ? `<p class="note">${t("everyone")(num(restN))}: ${pct(rest / sum)}</p>` : "") : `<p class="empty">${t("noPays")}</p>`;
  document.querySelectorAll("#s-what [data-type]").forEach((b) => b.addEventListener("click", () => again("type", b.dataset.type)));
  document.querySelectorAll("#s-who [data-payee]").forEach((b) => b.addEventListener("click", () => again("payee", b.dataset.payee)));
  document.querySelectorAll("[data-more]").forEach((b) => b.addEventListener("click", () => { K.more[b.dataset.more] = !K.more[b.dataset.more]; seatParts(d); }));

  drawSeatFlow($("#s-flow"), pays.filter((p) => K.payee == null || p.key === K.payee).map((p) => ({ k: [typeOf(p), p.key], done: d.byId.get(p.work_id)?.stage === "done", v: p.amount })), K.more.flow ? 12 : 5, (k) => again("type", k), (k) => again("payee", k));
  $("#flow-more").textContent = t(K.more.flow ? "fewer" : "moreFlow");
}
