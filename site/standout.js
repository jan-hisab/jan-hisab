// "What stands out" (#standout): what janhisab/standout.py finds by comparing the records with each other.
// Names unlike the others (one dot per name on each test), works no one can tell apart, and two prices for one thing.
"use strict";

const SO = { data: null, shown: 8, tests: ["share", "offices", "price", "copied", "speed", "late"] };

function renderStandout() {
  const el = $("#standout"), S = t("so");
  if (!SO.data) {
    el.innerHTML = `<p class="muted">${t("loading")}</p>`;
    fetch("data/standout.json").then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then((d) => { SO.data = d; if (state.page === "standout") renderStandout(); })
      .catch(() => { el.innerHTML = `<div class="load-msg"><span>${t("loadSiteFailed")}</span> <button type="button" class="btn">${t("tryAgain")}</button></div>`; el.querySelector("button").addEventListener("click", renderStandout); });
    return;
  }
  const { names, copied, prices } = SO.data;
  el.innerHTML = `<h2 class="title big">${t("navStandout")}</h2><p class="lead">${esc(S.lead)}</p>
    <section class="so-part"><h3 class="so-h">${esc(S.nT)}</h3><p class="so-lead">${esc(names.found.length ? S.nLead(num(names.tested), names.found.length) : S.nNone)}</p>
      ${names.found.length ? `<p class="note">${esc(S.dots)}</p>` : ""}${names.found.map((r) => soName(r, names)).join("")}</section>
    ${copied ? `<section class="so-part"><h3 class="so-h">${esc(S.cT)}</h3>${soCopied(copied)}</section>` : ""}
    <section class="so-part"><h3 class="so-h">${esc(S.pT)}</h3><p class="so-lead">${esc(prices.length ? S.pLead : S.pNone)}</p>${prices.map(soPrice).join("")}${prices.length ? soWhy(S.pWhy) : ""}</section>
    <section class="so-part"><h3 class="so-h">${esc(S.how)}</h3><p class="so-lead">${esc(S.howT)} <a href="https://github.com/jan-hisab/jan-hisab/blob/main/janhisab/standout.py">janhisab/standout.py</a></p></section>`;
  el.querySelector("[data-more]")?.addEventListener("click", () => { SO.shown += 12; renderStandout(); });
}

const soSeat = (id) => nm(state.byId[id]);
const soWhy = (s) => `<p class="why"><strong>${t("qExplain")}</strong> ${esc(s)}</p>`;
const soTimes = (luck) => { const n = 1 / luck, p = 10 ** Math.max(0, Math.floor(Math.log10(n)) - 1); return Math.max(1, Math.round(n / p) * p); };

function soName(r, all) {
  const S = t("so"), odd = SO.tests.filter((k) => r.odd.includes(k)), rest = SO.tests.filter((k) => !odd.includes(k) && r[k] != null);
  const n = soTimes(r.luck), say = (k) => S.test[k](r, soSeat(r.share_seat));
  return `<article class="so-card"><header><h4>${esc(Look.nice(r.name))}</h4><span class="so-sum">${amt(r.amount)}</span></header>
    <p class="muted">${esc(S.facts(num(r.works), r.seats.map(soSeat).join(", "), r.offices_all))}</p>
    ${odd.map((k) => `<div class="so-test"><p><mark>${esc(say(k))}</mark></p>${soStrip(all.all[k], r.row, say(k))}</div>`).join("")}
    <p class="so-luck"><b class="${n >= 100 ? "" : "weak"}">${esc(n >= 100 ? S.strong : S.weak)}</b> ${esc(S.luck(n))}</p>
    ${rest.length ? `<details><summary>${esc(S.rest)} (${rest.length})</summary><ul>${rest.map((k) => `<li>${esc(say(k))}</li>`).join("")}</ul></details>` : ""}
    ${soWhy(odd.map((k) => S.why[k]).join("; ") + (lang === "hi" ? "।" : "."))}
    ${r.numbers.length > 1 ? `<p class="note">${esc(S.numbers(r.numbers.join(", ")))}</p>` : ""}
    <p class="lk-link">${r.numbers.map((v) => `<a href="#look?payee=${encodeURIComponent(v)}&by=works">${esc(S.see)}${r.numbers.length > 1 ? ` (${esc(v)})` : ""}</a>`).join(" · ")} · <a href="${replyHref({ rule: "standout", entity_id: r.numbers.join(", "), ev: { constituency_id: r.seats[0] } })}">${t("replyLink")}</a></p></article>`;
}

// every name as a dot at its own result; names with the same result are piled up
function soStrip(values, row, says) {
  const W = 640, R = 5, v = values.map((x, i) => [x, i]).filter((x) => x[0] != null), lo = Math.min(...v.map((x) => x[0])), hi = Math.max(...v.map((x) => x[0]));
  const X = (x) => 12 + ((W - 24) * (x - lo)) / (hi - lo || 1), pile = new Map();
  const dots = v.sort((a, b) => (a[1] === row) - (b[1] === row)).map(([x, i]) => { const c = Math.round(X(x) / (2 * R)), h = pile.get(c) || 0; pile.set(c, h + 1); return [c * 2 * R, h, i === row, X(x)]; });
  const top = Math.max(...pile.values()), step = Math.min(2 * R, 74 / top), H = Math.round(top * step + 12);
  return `<svg class="so-strip" viewBox="0 0 ${W} ${H + 4}" role="img" aria-label="${esc(says)}"><line x1="0" x2="${W}" y1="${H}" y2="${H}"/>${dots.map(([x, h, me, own]) =>
    `<circle ${me ? 'class="hot"' : ""} cx="${(me ? own : x).toFixed(1)}" cy="${(H - R - 1 - (me ? Math.max(3, h * step) : h * step)).toFixed(1)}" r="${me ? 8 : R - .8}"/>`).join("")}</svg>`;
}

function soCopied(c) {
  const S = t("so"), part = c.paid / c.of_paid, left = c.groups.length - SO.shown;
  return `<p class="so-big"><mark>${esc(S.cSay(amt(c.paid), amt(c.of_paid)))}</mark></p><div class="so-bar" role="img" aria-label="${pct(part)}"><i style="width:${(100 * part).toFixed(1)}%"></i></div>
    <p class="so-lead">${esc(S.cLead(num(c.works)))}</p><p class="note">${esc(S.cTiles)}</p>
    <div class="so-groups">${c.groups.slice(0, SO.shown).map((g) => `<a class="so-group" href="#look?seat=${g.seat}${g.kind ? `&kind=${encodeURIComponent(g.kind)}` : ""}&by=works"><b>“${esc(g.title.length > 110 ? g.title.slice(0, 108).trimEnd() + "…" : g.title)}”</b>
      <span class="so-tiles" aria-hidden="true">${"<i></i>".repeat(Math.min(g.works, 200))}</span><span>${esc(soSeat(g.seat))} · ${esc(S.cGroup(num(g.works), amt(g.paid)))}</span>${g.name ? `<small>${esc(S.cTo(Look.nice(g.name)))}</small>` : ""}</a>`).join("")}</div>
    ${left > 0 ? `<button type="button" class="btn" data-more>${esc(S.more(num(left)))}</button>` : ""}${soWhy(S.cWhy)}`;
}

function soPrice(p) {
  const S = t("so"), row = (r, hot) => `<div class="so-price"><p>“${esc(r.title)}”<small>${esc(S.pWorks(num(r.works), new Date(`${r.on}T00:00`).toLocaleDateString(t("months"), { month: "long", year: "numeric" })))}${r.names[0] ? ` · ${esc(Look.nice(r.names[0]))}` : ""}</small></p>
    <span class="t"><i ${hot ? 'class="hot"' : ""} style="width:${((100 * r.unit) / p.high.unit).toFixed(1)}%"></i></span><b>${rs(r.unit)} ${esc(S.pEach)}</b></div>`;
  return `<article class="so-card"><header><h4>${esc(soSeat(p.seat))}</h4></header>${row(p.low)}${row(p.high, true)}<p><mark>${esc(S.pExtra(amt(p.extra), pct(p.ratio - 1)))}</mark></p></article>`;
}
