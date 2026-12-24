// Jan Hisab: comparing seats, and one seat's full list of works. Uses the helpers in app.js; the list itself is in explore.js.
"use strict";

const total = (a, k) => a.reduce((s, x) => s + (x[k] || 0), 0);
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const f1 = (v) => v.toFixed(1);
const cleanName = (s) => { const n = String(s || "").replace(/\(.*?\)/g, "").trim(); return n === n.toUpperCase() ? n.toLowerCase().replace(/(^|[\s.])\w/g, (c) => c.toUpperCase()) : n; };

// ------------------------------------------------------------ a map of the seats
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

// ------------------------------------------------------------ all seats: a map and a list of the same measure
async function renderCompare() {
  if (!state.pcGeo) fetch("data/mp_parliamentary.geojson").then((r) => r.json()).then((g) => { state.pcGeo = g; if (state.page === "compare") renderCompare(); }).catch(() => {});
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

// ------------------------------------------------------------ one seat's list of works
const select = (id) => { location.hash = id; };
// The list, opened with a filter
function explore(F) { location.hash = `${X.pcId}?${new URLSearchParams({ ...F, tab: "money" })}`; }

// A seat's works, payments and flags, fetched once however often they are asked for
const seatComing = {};
const loadSeat = (id) => (seatComing[id] ||= fetchSeat(id).catch((e) => { delete seatComing[id]; throw e; }));
async function fetchSeat(id) {
  const d = await fetch(`data/seats/${id}.json`).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });
  d.flags.forEach((f) => (f.ev = ev(f)));
  d.byWork = {};
  d.flags.forEach((f) => [f.entity_id, ...(f.ev.works || [])].forEach((w) => (d.byWork[w] ||= []).push(f)));
  prepSeat(d);
  return (state.seatCache[id] = d);
}

let seatTurn = 0;
async function renderSeat() {
  const c = state.byId[selected], pc = c.kind === "PC" ? c : state.byId[c.pc_id], box = $("#seat"), me = ++seatTurn;
  if (!state.summary.seats[pc.id]) { box.innerHTML = `<div class="column"><h2 class="title">${esc(nm(c))}</h2><p class="empty">${t("noWorks")}</p></div>`; return; }
  if (!state.seatCache[pc.id]) {
    box.innerHTML = `<div class="column"><h2 class="title">${esc(nm(c))}</h2><p class="muted">${t("loading")}</p></div>`;
    try { await loadSeat(pc.id); } catch (e) { if (me === seatTurn) box.innerHTML = `<p class="empty">${t("loadFailed")}</p>`; return; }
    if (me !== seatTurn || state.page !== "seat") return;              // the visitor moved on, or asked again, while this loaded
  }
  X.seat = state.seatCache[pc.id]; X.pcId = pc.id;
  box.innerHTML = `<p class="crumb"><a href="#${selected}">← ${esc(nm(c))}</a></p><h2 class="title">${t("worksOf")(esc(nm(pc)))}</h2><div id="explore"></div>`;
  renderExplore();
  if (state.openWork) { openWork(state.openWork, true); state.openWork = null; }
}
