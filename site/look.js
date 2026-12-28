// Jan Hisab "Look up": one page that the visitor steers. It starts with the whole state and nothing opened. Each pick
// (a place, a kind of work, a name, ...) narrows everything and is added to the path at the top; "by" is how the rest is shown.
// Addresses: #look?kind=Roads...&seat=MP-PC-10&by=stage, with the picks in the order they were made. #MP-PC-10 is that seat alone.
// Data: look.json (every approved work and payment, no titles), titles.json (for lists of works), asks.json (the questions).
"use strict";

const Look = (() => {
  const DIMS = ["seat", "place", "kind", "payee", "stage", "year", "term"], VIEWS = ["seat", "place", "kind", "payee", "stage", "when", "term", "works", "ask"];
  const ST = ["done", "full", "part", "none"], ROWS = 8;
  let D = null, coming = null, titles = null, asks = null, steps = [], by = "", sub = "", az = false, ac = "", shown = 0, wide = false, note = "", turn = 0;
  const L = () => t("L"), other = (get) => (lang === "en" ? `<span class="hi" lang="hi">${esc(get(T.hi.L))}</span>` : "");
  const two = (get) => `${esc(get(L()))}${other(get)}`;                          // a label with its Hindi below it, on English pages

  // ---------------------------------------------------------- data
  const json = (f) => fetch(`data/${f}`).then((r) => { if (!r.ok) throw new Error(`${f} ${r.status}`); return r.json(); });
  function load() {
    return (coming ||= json("look.json").then((d) => {
      const n = d.w.a.length, from = new Int32Array(n + 1), byKey = new Map(d.payees.map((p, i) => [p[0], i]));
      for (let i = 0; i < n; i++) from[i + 1] = from[i] + d.w.n[i];
      const day0 = Date.parse(`${d.day0}T00:00Z`);
      D = { ...d, n, from, byKey, date: (x) => new Date(day0 + x * 864e5).toISOString().slice(0, 10) };
    }).catch((e) => { coming = null; throw e; }));
  }
  const loadAsks = async () => { asks ||= (await json("asks.json")).map((a) => ({ rule: a.rule, entity_id: a.id, seat: a.seat, score: a.score, ev: a.e })); };

  const at = (d) => steps.find((s) => s.d === d)?.v;
  // does work i match a pick?
  function hit(i, { d, v }) {
    const w = D.w;
    if (d === "seat") return D.seats[w.s[i]] === v;
    if (d === "kind") return D.kinds[w.k[i]] === v;
    if (d === "stage") return ST[w.st[i]] === v;
    if (d === "year") return w.y[i] === +v;
    if (d === "term") return w.t[i] === +v;
    if (d === "place") return w.pl[i] >= 0 && D.places[w.pl[i]][0] === v;
    const k = D.byKey.get(v);
    for (let j = D.from[i]; j < D.from[i + 1]; j++) if (D.p.p[j] === k) return true;
    return false;
  }
  const worksOf = (st) => { const out = []; for (let i = 0; i < D.n; i++) if (st.every((s) => hit(i, s))) out.push(i); return out; };
  const paidOn = (i, k) => { let a = 0; for (let j = D.from[i]; j < D.from[i + 1]; j++) if (k == null || D.p.p[j] === k) a += D.p.a[j]; return a; };
  // after a name is picked every amount is what that name was paid; before that, what was approved
  const worth = (i, st) => { const p = st.find((s) => s.d === "payee"); return p ? paidOn(i, D.byKey.get(p.v)) : D.w.a[i]; };
  const sumOf = (st, ws = worksOf(st)) => ws.reduce((a, i) => a + worth(i, st), 0);

  // ---------------------------------------------------------- names
  // Names typed in capitals are easier to read in ordinary letters; short forms (GP, PWD, KPL) stay as they are.
  const SHORT = /^(CEO|CMO|DEO|EE|MP|M\.P\.|SE|RES|PHE|GP|JP|ITI|IDA|UADD)$/;
  const nice = (s) => (s !== s.toUpperCase() ? s : s.split(" ").map((w) => (SHORT.test(w) || (!/[AEIOUY]/.test(w) && !/^(LTD|PVT|SMT|DR|SHRI|MR|MRS|KM)\.?$/.test(w)) ? w : w[0] + w.slice(1).toLowerCase())).join(" "));
  const payee = (k) => { if (k === "small") return t("small"); const p = D.payees[D.byKey.get(k)]; return !p ? k : p[3] ? D.corps[p[3]][lang === "hi" ? 1 : 0] : nice(p[1]); };
  // others in the record with exactly this name: perhaps the same payee, perhaps not
  const plain = (s) => s.toUpperCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  const namesakes = (k) => { const p = D.payees[D.byKey.get(k)]; return !p || p[3] || k === "small" ? [] : D.payees.filter((q, i) => i && q !== p && !q[3] && plain(q[1]) === plain(p[1])).map((q) => q[0]).filter((x) => /^\d+$/.test(x)); };
  const kindOf = (k) => D.payees[D.byKey.get(k)]?.[2] || "other";
  const placeRow = (v) => D.places.find((p) => p[0] === v), placeOf = (p) => (p ? (p[2] ? `${p[1]} (${t("block")})` : p[1]) : "");
  const mpOf = (seat, term) => cleanName(state.cAlloc.find((a) => a.constituency_id === seat && a.financial_year === `cumulative ${term}th Lok Sabha`)?.representative);
  const yearOf = (y) => (+y ? `${y}–${String(+y + 1).slice(2)}` : t("noData"));
  function name({ d, v }) {
    if (d === "seat") return nm(state.byId[v]);
    if (d === "kind") return typeLabel(v);
    if (d === "stage") return t("stages")[v];
    if (d === "year") return L().inYear(yearOf(v));
    if (d === "term") return mpOf(at("seat"), v) || L().termN(v);
    return d === "place" ? placeOf(placeRow(v)) : payee(v);
  }

  // ---------------------------------------------------------- addresses
  function href(st, view, more = {}) {
    if (!view && !Object.keys(more).length) { if (!st.length) return "#"; if (st.length === 1 && st[0].d === "seat") return `#${st[0].v}`; }
    const q = new URLSearchParams(st.map((s) => [s.d, s.v]));
    if (view) q.set("by", view);
    Object.entries(more).forEach(([k, v]) => q.set(k, v));
    return `#look?${q}`;
  }
  // reads the address; returns false when it is not for this page
  function read(id, q) {
    const p = new URLSearchParams(q || "");
    steps = []; by = sub = ac = note = ""; az = false; shown = 0; wide = false;
    if (id === "flags") by = "ask"; else if (id === "money") by = "kind";
    else if (state.byId[id]) {
      const c = state.byId[id], tab = p.get("tab");
      if (tab === "money" || (q && !tab)) return false;                          // the full list of a seat's works, with its filters
      steps = [{ d: "seat", v: c.kind === "PC" ? id : c.pc_id }];
      if (c.kind === "AC") ac = id;
      if (tab === "flags") by = "ask";
    } else {
      for (const [d, v] of p) if (DIMS.includes(d) && !at(d) && (d !== "seat" || state.byId[v])) steps.push({ d, v });
      if (VIEWS.includes(p.get("by"))) by = p.get("by");
      sub = p.get("of") || ""; az = p.has("az");
    }
    return true;
  }

  // ---------------------------------------------------------- pieces of the page
  const ICON = { road: "M8 3 5 21M16 3l3 18M12 4v3M12 10.5v3M12 17v3", lamp: "M7 21V6a3 3 0 0 1 3-3h3a3 3 0 0 1 3 3v1M12 11h8l-1.5-4h-5zM4 21h6", drop: "M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z",
    hall: "M3 21h18M5 21V10l7-5 7 5v11M10 21v-6h4v6", bench: "M4 11h16M4 15h16M6 15v5M18 15v5M6 11V6h12v5", shed: "M2 11l10-7 10 7M5 10v11M19 10v11M5 15h14", bridge: "M2 9h20M2 9v9M22 9v9M6 18a6 6 0 0 1 12 0",
    bulb: "M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10c1 1 1 2 1 3h6c0-1 0-2 1-3a6 6 0 0 0-4-10z", gym: "M3 9v6M6 7v10M18 7v10M21 9v6M6 12h12", room: "M4 21V4h11v17M15 9h5v12M2 21h20M8 8h3M8 12h3M8 16h3",
    care: "M4 4h16v16H4zM12 8v8M8 12h8", all: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z", pin: "M12 21s7-6 7-11a7 7 0 0 0-14 0c0 5 7 11 7 11zM12 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4z",
    who: "M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 4-6 8-6s8 2 8 6" };
  const icon = (k) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[k]}"/></svg>`;
  const kindIcon = (k) => { const n = WORK_TYPES[k]?.[0] || k; return [[/bridge/i, "bridge"], [/road|path|steps/i, "road"], [/street light/i, "lamp"], [/light|electric|energy/i, "bulb"], [/water|tank|pump|drain|well|pond|irrig|sew/i, "drop"], [/bench|station seat/i, "bench"], [/shed|bus stop|shelter/i, "shed"], [/gym|sport|play/i, "gym"], [/hospital|ambul|health|wheel|clinic/i, "care"], [/room|school|librar|book/i, "room"]].find(([r]) => r.test(n))?.[1] || "hall"; };
  const tile = (h, ic, a, b) => `<a class="tile" href="${esc(h)}">${icon(ic)}<span>${esc(a)}</span>${b ? `<span class="hi" lang="hi">${esc(b)}</span>` : ""}</a>`;
  const kindTile = (k) => tile(href([...steps, { d: "kind", v: k }]), kindIcon(k), typeLabel(k), lang === "en" && WORK_TYPES[k]?.[1]);
  const pill = (v, mark) => `<a class="pill${mark ? " mark" : ""}" href="${esc(href(steps, by === v ? "" : v))}" data-view="${v}" ${by === v ? 'aria-current="true"' : ""}>${two((l) => l.dims[v])}</a>`;
  const why = (rule) => `<p class="why"><strong>${t("qExplain")}</strong> ${esc(t("qWhy")[rule] || "")}</p>`;
  const row = (h, a, b, share, small) => `<a class="lrow" href="${esc(h)}"><span class="ln">${esc(a)}${small ? `<small>${esc(small)}</small>` : ""}</span><span class="lv">${b}</span>${share == null ? "" : `<span class="lb"><i style="width:${(100 * share).toFixed(1)}%"></i></span>`}</a>`;
  const moreBtn = (left) => (left > 0 ? `<button type="button" class="linkish more-btn" data-more>${L().more(num(left))}</button>` : "");

  function header(ws, ready) {
    const last = steps[steps.length - 1], seat = at("seat"), M = state.summary.metrics._state;
    const find = `<div class="lk-find"><label class="vh" for="q">${esc(L().ph)}</label><input type="search" id="q" autocomplete="off" placeholder="${esc(L().ph)}"><div id="q-out" class="q-out"></div>
      ${last ? "" : `<p class="lk-loc"><button type="button" class="btn main" id="here">${esc(L().here)}</button> <span>${esc(L().orPick[0])} <a href="${esc(href([], "seat", { az: 1 }))}">${esc(L().orPick[1])}</a></span></p>`}<p class="lk-msg" id="lk-msg" role="status">${esc(note)}</p></div>`;
    const top = by === "ask" ? (l) => l.dims.ask : (l) => l.title;
    if (!last) return `<section class="field lk-top"><div><h2 class="lk-title" tabindex="-1" id="lk-h">${esc(top(L()))}</h2>${lang === "en" ? `<p class="hi" lang="hi">${esc(top(T.hi.L))}</p>` : ""}<p class="lk-lead">${by === "ask" ? esc(L().askLead) : L().lead(num(M.sanctioned_n), cr(M.sanctioned))}</p></div>${find}</section>`;
    const trail = [null, ...steps.slice(0, -1)].map((s, i) => `<li><a href="${esc(href(steps.slice(0, i)))}">${s ? (ready ? esc(name(s)) : "…") : esc(L().root)}</a><span>${ready ? cr(sumOf(steps.slice(0, i))) : ""}</span></li>`).join("");
    const paidTo = at("payee"), sum = ready ? sumOf(steps, ws) : 0, paid = ready ? ws.reduce((a, i) => a + paidOn(i), 0) : 0;
    return `<section class="field lk-top"><div><ol class="lk-trail">${trail}</ol>
      <div class="lk-now"><h2 class="lk-title" tabindex="-1" id="lk-h">${ready ? esc(name(last)) : t("loading")}</h2><a class="lk-x" href="${esc(href(steps.slice(0, -1)))}">${L().remove} <span aria-hidden="true">×</span></a>
        ${ready ? `<p class="lk-sum">${amt(sum)}</p><p>${paidTo ? L().paidFor(num(ws.length)) : L().approved(num(ws.length), amt(paid))}</p>${last.d === "payee" ? whoLine(last.v) : ""}` : ""}</div>
      </div><div>${find}${seat && ready ? mps(seat) : ""}</div></section>`;
  }
  function whoLine(k) {
    const same = namesakes(k);
    return k === "small" ? "" : `<p class="lk-who">${esc([L().kind1[kindOf(k)], /^\d+$/.test(k) ? L().vendorNo(k) : ""].filter(Boolean).join(" · "))}${same.length ? `<br>${esc(L().sameName(same.join(", ")))}` : ""}</p>`;
  }
  function mps(seat) {
    const who = (s) => s.toLowerCase().replace(/\b(shri|smt|dr|km|kumari)\b/g, "").replace(/[^a-z]/g, ""), a = mpOf(seat, 17), b = mpOf(seat, 18);
    if (!a && !b) return "";
    const lines = a && b && who(a) !== who(b) ? [[t("mpTerm")[18], b], [t("mpTerm")[17], a]] : [[t(a && b ? "mpBoth" : "mpOf"), b || a]];
    return `<dl class="lk-mp">${lines.map(([l, n]) => `<dt>${esc(l)}</dt><dd>${esc(n)}</dd>`).join("")}</dl>${ac ? `<p class="lk-ac">${t("acNote")} ${esc(nm(state.byId[seat]))}. <a href="#${ac}?ac=${ac}&tab=money">${esc(t("inAc")(nm(state.byId[ac])))}</a></p>` : ""}`;
  }

  function choices(ws, ready) {
    const last = steps[steps.length - 1], open = !!by, askable = steps.every((s) => s.d === "seat" || s.d === "payee");
    let kinds = "";
    if (!at("kind") && !open && (ready || !last)) {
      const list = last ? [...tally("kind", ws)] : state.summary.kinds.map(([k, v]) => [k, v]), top = list.filter(([k]) => k !== "Other").sort((a, b) => b[1] - a[1]);
      kinds = `<h3 class="lk-h">${two((l) => l.whatFor)}</h3><div class="lk-tiles">${top.slice(0, top.length > 6 ? 5 : 6).map(([k]) => kindTile(k)).join("")}${top.length > 6 ? tile(href(steps, "kind"), "all", L().allKinds(list.length), lang === "en" && T.hi.L.allKinds(list.length)) : ""}</div>`;
    }
    if (!last && by === "ask") return "";                                        // the questions stand on their own
    const main = [last && !at("seat") && "seat", !at("payee") && "payee", !at("stage") && "stage", last && "works"].filter(Boolean);
    const rest = [open && !at("kind") && "kind", at("seat") && !at("place") && "place", "when", at("seat") && !at("term") && "term"].filter(Boolean);
    const mark = askable && (!last || (asks && asksHere().length)), all = wide || rest.length < 2 || rest.includes(by);
    return `${kinds}<h3 class="lk-h">${two((l) => (kinds ? l.orBy : l.by))}</h3><nav class="lk-pills" aria-label="${esc(L().by)}">${main.map((v) => pill(v)).join("")}${mark ? pill("ask", !!at("payee")) : ""}${all ? rest.map((v) => pill(v)).join("") : `<button type="button" class="pill quiet" data-wide>${two((l) => l.moreWays)}</button>`}</nav>`;
  }

  // ---------------------------------------------------------- what the visitor opened
  function tally(d, ws) {
    const m = new Map(), put = (k, v) => m.set(k, (m.get(k) || 0) + v), w = D.w;
    if (d === "payee") { ws.forEach((i) => { for (let j = D.from[i]; j < D.from[i + 1]; j++) put(D.payees[D.p.p[j]][0], D.p.a[j]); }); return m; }
    const key = { seat: (i) => D.seats[w.s[i]], kind: (i) => D.kinds[w.k[i]], stage: (i) => ST[w.st[i]], year: (i) => w.y[i], term: (i) => w.t[i], place: (i) => (w.pl[i] < 0 ? "" : D.places[w.pl[i]][0]) }[d];
    ws.forEach((i) => put(key(i), worth(i, steps)));
    return m;
  }
  function rows(d, ws, sort) {
    let g = [...tally(d, ws)].filter(([k]) => k !== "" && k !== 0);
    const last = (k) => k === "small" || k === "Other";                         // not one name, or not one kind: listed last
    g.sort(sort || ((a, b) => last(a[0]) - last(b[0]) || b[1] - a[1]));
    const mx = Math.max(...g.map((x) => x[1]), 1), n = d === "seat" ? g.length : ROWS + shown;
    const count = d === "stage" ? ws.reduce((m, i) => m.set(ST[D.w.st[i]], (m.get(ST[D.w.st[i]]) || 0) + 1), new Map()) : null;
    const box = ([k, v]) => { const s = { d, v: String(k) }, a = d === "term" ? mpOf(at("seat"), k) || L().termN(k) : name(s), small = count ? `${num(count.get(k))} ${t("worksN")}` : d === "term" ? t("mpTerm")[k] : "";
      return k === "small" ? `<div class="lrow"><span class="ln">${esc(a)}</span><span class="lv">${amt(v)}</span><span class="lb"><i style="width:${((100 * v) / mx).toFixed(1)}%"></i></span></div>` : row(href([...steps, s]), a, amt(v), v / mx, small); };
    return `<div class="lk-rows">${g.slice(0, n).map(box).join("")}</div>${moreBtn(g.length - n)}`;
  }

  const views = {
    seat: (ws) => rows("seat", ws, az ? (a, b) => nm(state.byId[a[0]]).localeCompare(nm(state.byId[b[0]]), lang) : null) + `<p class="lk-link"><a href="#compare">${esc(L().compare)}</a></p>`,
    kind: (ws) => rows("kind", ws),
    payee: (ws) => (ws.some((i) => D.w.n[i]) ? `<p class="note">${esc(L().payNote)}</p>${rows("payee", ws)}` : `<p class="empty">${t("noPays")}</p>`),
    place: (ws) => { const n = ws.filter((i) => D.w.pl[i] >= 0).length; return `<p class="note">${esc(L().placeNote(num(n), num(ws.length)))}</p>${n ? rows("place", ws) : ""}<p class="lk-link"><a href="#${at("seat")}?tab=money&view=map">${t("onVillage")}</a></p>`; },
    stage(ws) {
      const n = ws.filter((i) => D.w.st[i] === 0).length, m = state.summary.metrics._state;
      return `<p class="lk-say">${esc(t("finished")(num(n), num(ws.length)))} ${steps.length ? esc(L().stateIs(pct(n / ws.length), pct(m.completed_n / m.sanctioned_n))) : ""}</p><p class="note">${t("finishedNote")}</p>${rows("stage", ws, (a, b) => ST.indexOf(a[0]) - ST.indexOf(b[0]))}`;
    },
    when: (ws) => `<h3 class="lk-h">${t("monthlyTitle")}</h3><div class="chart" id="lk-months"></div>${at("year") ? "" : `<h3 class="lk-h">${esc(L().byYear)}</h3>${rows("year", ws, (a, b) => a[0] - b[0])}`}`,
    term(ws) {
      const seat = at("seat"), lim = state.cAlloc.find((a) => a.constituency_id === seat && a.financial_year === "cumulative 18th Lok Sabha")?.entitled, ok = steps.length === 1 ? ws.reduce((a, i) => a + (D.w.t[i] === 18 ? D.w.a[i] : 0), 0) : 0;
      return `${rows("term", ws, (a, b) => b[0] - a[0])}${lim > 0 && ok && ok <= lim ? `<h3 class="lk-h">${t("leftT")}</h3><p>${t("left")(cr(lim), cr(ok))}</p><div class="lk-bar" aria-hidden="true"><i style="width:${((100 * ok) / lim).toFixed(1)}%"></i></div>` : ""}`;
    },
    works(ws) {
      if (!titles) { json("titles.json").then((x) => { titles = x; if (state.page === "look" && by === "works") draw(); }).catch(() => fail()); return `<p class="muted">${t("loading")}</p>`; }
      const n = ROWS + 2 + shown, list = [...ws].sort((a, b) => worth(b, steps) - worth(a, steps)), seat = at("seat");
      return `<div class="lk-rows">${list.slice(0, n).map((i) => workRow(i)).join("")}</div>${moreBtn(list.length - n)}${seat ? `<p class="lk-link"><a href="${esc(listHref())}">${t("moreOptions")}</a></p>` : ""}`;
    },
    ask: () => (!asks ? `<p class="muted">${t("loading")}</p>` : at("payee") ? askName() : askList()),
  };
  function workRow(i, extra) {
    const pl = D.w.pl[i] >= 0 ? placeOf(D.places[D.w.pl[i]]) : "", where = at("seat") ? pl : [pl, nm(state.byId[D.seats[D.w.s[i]]])].filter(Boolean).join(", ");
    return row(href(steps, by, { ...(sub && { of: sub }), work: titles.id[i] }), short(titles.t[i], 120), amt(worth(i, steps)), null, [where, extra || t("stages")[ST[D.w.st[i]]]].filter(Boolean).join(" · "));
  }
  // the older list of one seat's works, which can also sort, filter by agency and download
  const listHref = () => `#${at("seat")}?${new URLSearchParams([...steps.filter((s) => ["kind", "payee", "stage", "place"].includes(s.d)).map((s) => [s.d === "kind" ? "type" : s.d, s.v]), ["tab", "money"]])}`;

  // ---------------------------------------------------------- questions
  const NAMED = ["vendor_share", "same_day_cluster", "work_cost_outlier", "overpaid_work"], OF_SEAT = ["paid_not_completed", "stalled_work"];
  function asksHere() {
    const seat = at("seat"), p = at("payee");
    return (asks || []).filter((f) => (!seat || f.seat === seat) && (!p || f.ev.payees?.includes(p)));
  }
  const marks = (rules) => `<span class="lk-marks">${rules.map((r) => `<mark>${esc(L().chips[r] || t("ruleTitle")[r])}</mark>`).join("")}</span>`;
  const askFoot = () => `<p class="note">${t("askHow")} <a href="about.html#flags">${esc(L().howFound)}</a></p>`;
  function askList() {
    const list = asksHere(), names = new Map(), seats = new Map(), works = list.filter((f) => f.rule === "work_cost_outlier" || f.rule === "overpaid_work");
    list.forEach((f) => {
      if (OF_SEAT.includes(f.rule)) seats.set(f.seat, [...(seats.get(f.seat) || []), f]);
      else (f.ev.payees || []).filter((k) => k !== "small").forEach((k) => names.set(k, (names.get(k) || new Set()).add(f.rule)));
    });
    const tabs = [["names", names.size], ["seats", seats.size], ["works", works.length]].filter((x) => x[1]), cur = tabs.some((x) => x[0] === sub) ? sub : tabs[0]?.[0];
    if (!cur) return `<p class="empty">${t("askNone")}</p>`;
    const seat = at("seat"), own = steps.length ? steps : [];
    const parts = {
      names() {
        const all = tally("payee", worksOf(steps)), g = [...names].filter(([k]) => D.byKey.has(k)).map(([k, r]) => [k, NAMED.filter((x) => r.has(x)), all.get(k) || 0]).sort((a, b) => b[2] - a[2]), n = ROWS + 2 + shown;
        return `<div class="lk-rows">${g.slice(0, n).map(([k, r, v]) => `<a class="lrow" href="${esc(href([...own, { d: "payee", v: k }], "ask"))}"><span class="ln">${esc(payee(k))}<small>${esc(whoIs(k))}</small></span><span class="lv">${amt(v)}</span>${marks(r)}</a>`).join("")}</div>${moreBtn(g.length - n)}`;
      },
      seats: () => (seat ? seats.get(seat).map(ofSeat).join("") : `<div class="lk-rows">${[...seats].sort((a, b) => nm(state.byId[a[0]]).localeCompare(nm(state.byId[b[0]]), lang)).map(([s, fs]) => `<a class="lrow" href="${esc(href([{ d: "seat", v: s }], "ask", { of: "seats" }))}"><span class="ln">${esc(nm(state.byId[s]))}</span>${marks(OF_SEAT.filter((r) => fs.some((f) => f.rule === r)))}</a>`).join("")}</div>`),
      works: () => costRows(works) + why("work_cost_outlier"),
    };
    return `${steps.length ? `<p class="note">${esc(L().askLead)}</p>` : ""}<div class="lk-tabs">${tabs.map(([k, n]) => `<a href="${esc(href(steps, "ask", { of: k }))}" ${k === cur ? 'aria-current="true"' : ""}>${esc(L().askTabs[k])} <span>${num(n)}</span></a>`).join("")}</div>${parts[cur]()}${askFoot()}`;
  }
  // enough to tell two people or firms of one name apart, as the record does
  function whoIs(k) {
    if (kindOf(k) === "corp") return L().kind1.corp;
    const pi = D.byKey.get(k), at_ = new Map(), what = new Map();
    for (let i = 0; i < D.n; i++) { const v = paidOn(i, pi); if (v) { at_.set(D.w.s[i], (at_.get(D.w.s[i]) || 0) + v); what.set(D.w.k[i], (what.get(D.w.k[i]) || 0) + v); } }
    const top = (m) => [...m].sort((a, b) => b[1] - a[1])[0][0];
    return [L().kind1[kindOf(k)], at_.size > 1 ? `${at_.size} ${t("seatsN")}` : nm(state.byId[D.seats[top(at_)]]), typeLabel(D.kinds[top(what)]), /^\d+$/.test(k) ? L().vendorNo(k) : ""].filter(Boolean).join(" · ");
  }
  const ofSeat = (f) => { const e = f.ev, all = Math.round(e.n / e.share); return `<section class="lk-q"><h3><mark>${esc(L()[f.rule](num(e.n), num(all)))}</mark></h3>${miniPair([[t("thisSeat"), e.share, "var(--hot)"], [t("stateAvg"), e.state_share, "var(--dot)"]])}${why(f.rule)}${reply(f)}</section>`; };
  const reply = (f) => `<p class="lk-link"><a href="${replyHref(f)}">${t("replyLink")}</a></p>`;
  function costRows(fs) {
    if (!titles) { json("titles.json").then((x) => { titles = x; if (state.page === "look" && by === "ask") draw(); }).catch(() => fail()); return `<p class="muted">${t("loading")}</p>`; }
    const idx = new Map(titles.id.map((x, i) => [x, i]));
    return `<div class="lk-rows">${fs.slice().sort((a, b) => D.w.a[idx.get(b.entity_id)] - D.w.a[idx.get(a.entity_id)]).map((f) => { const i = idx.get(f.entity_id), e = f.ev;
      return i == null ? "" : `<a class="lrow" href="${esc(href(steps, "ask", { ...(sub && { of: sub }), work: f.entity_id }))}"><span class="ln">${esc(short(titles.t[i], 120))}<small>${esc([nm(state.byId[f.seat]), typeLabel(D.kinds[D.w.k[i]])].join(" · "))}</small></span><span class="lv">${amt(D.w.a[i])}</span>
        <span class="lk-marks"><mark>${esc(L().times(Math.round(f.score)))}</mark> <small>${esc(L().usual(amt(e.peer_median), num(e.peers)))}${e.quantity > 1 ? ` ${esc(L().each(num(e.quantity), amt(e.unit_cost)))}` : ""}</small></span></a>`; }).join("")}</div>`;
  }
  // everything the rules ask about one name: in one seat with pictures, or a list of its seats
  function askName() {
    const list = asksHere(), k = at("payee"), seats = [...new Set(list.map((f) => f.seat))];
    if (!list.length) return `<p class="empty">${esc(L().noAsk)}</p>`;
    const head = `<p class="note">${esc(L().askLead)}</p>`;
    if (!at("seat") && seats.length > 1) {
      const paid = tally("seat", worksOf(steps));
      return `${head}<div class="lk-rows">${seats.sort((a, b) => (paid.get(b) || 0) - (paid.get(a) || 0)).map((s) => `<a class="lrow" href="${esc(href([{ d: "seat", v: s }, ...steps], "ask"))}"><span class="ln">${esc(nm(state.byId[s]))}</span><span class="lv">${amt(paid.get(s) || 0)}</span>${marks(NAMED.filter((r) => list.some((f) => f.seat === s && f.rule === r)))}</a>`).join("")}</div>${askFoot()}`;
    }
    const seat = seats[0], day = list.filter((f) => f.rule === "same_day_cluster"), share = list.find((f) => f.rule === "vendor_share"), cost = list.filter((f) => f.rule === "work_cost_outlier");
    return `${head}${day.length ? daysQ(k, seat, day) : ""}${share ? shareQ(k, seat, share) : ""}${cost.length ? `<section class="lk-q"><h3>${esc(L().costT)}</h3>${costRows(cost)}${why("work_cost_outlier")}</section>` : ""}
      <p class="lk-link"><a href="${esc(Follow.href(seat, "payee", k))}">${esc(L().links)}</a></p>${askFoot()}`;
  }
  function daysQ(k, seat, fs) {
    const s = D.seats.indexOf(seat), pi = D.byKey.get(k), days = new Set(fs.flatMap((f) => f.ev.days.map((d) => `${d.date}|${typeName(f.ev.sector)}`))), m = new Map();
    let all = 0, hot = 0;
    for (let i = 0; i < D.n; i++) if (D.w.s[i] === s) for (let j = D.from[i]; j < D.from[i + 1]; j++) if (D.p.p[j] === pi) {
      const d = D.date(D.p.d[j]), h = days.has(`${d}|${D.kinds[D.w.k[i]]}`), o = m.get(d.slice(0, 7)) || [0, 0]; o[h ? 1 : 0]++; m.set(d.slice(0, 7), o); all++; hot += h;
    }
    const nDays = new Set(fs.flatMap((f) => f.ev.days.map((d) => d.date))).size;
    return `<section class="lk-q"><h3><mark>${esc(L().days(num(hot), num(all), nDays))}</mark></h3><p class="note">${esc([...new Set(fs.map((f) => typeLabel(typeName(f.ev.sector))))].join(", "))}. ${esc(L().daysNote)}</p>${timePic(m)}${why("same_day_cluster")}${reply(fs[0])}</section>`;
  }
  function timePic(m) {
    const keys = [...m.keys()].sort(), months = [], [y0] = keys[0].split("-").map(Number), end = keys[keys.length - 1];
    for (let y = y0, q = 1; ; q === 12 ? (y++, q = 1) : q++) { const x = `${y}-${String(q).padStart(2, "0")}`; if (months.length || x >= keys[0] || q === 1) months.push(x); if (x >= end) break; }
    while (months.length < 12) { const [y, q] = months[months.length - 1].split("-").map(Number); months.push(q === 12 ? `${y + 1}-01` : `${y}-${String(q + 1).padStart(2, "0")}`); }
    const W = 640, H = 170, b = W / months.length, mx = Math.max(...[...m.values()].map(([a, h]) => a + h)), Y = (v) => (v / mx) * (H - 34), peak = keys.reduce((a, x) => (m.get(x)[1] > m.get(a)[1] ? x : a)), pi = months.indexOf(peak);
    const label = (x) => new Date(`${x}-01T00:00`).toLocaleDateString(t("months"), { month: "long", year: "numeric" });
    const says = `${label(peak)}: ${L().nPays(num(m.get(peak)[1]))}`, right = (pi + 1) * b + 8 + says.length * (innerWidth <= 620 ? 13.5 : 9) < W;   // beside the tallest bar, on the side with room
    return `<svg class="lk-time" viewBox="0 0 ${W} ${H + 24}" role="img" aria-label="${esc(keys.map((x) => `${label(x)}: ${m.get(x)[0] + m.get(x)[1]}`).join(", "))}"><line x1="0" x2="${W}" y1="${H}" y2="${H}"/>${months.map((x, i) => {
      const [a, h] = m.get(x) || [0, 0], w = Math.min(26, Math.max(2, b - 3)), X0 = i * b + (b - w) / 2, yh = Y(h), ya = a ? Math.max(2, Y(a)) : 0;
      return `${h ? `<rect class="hot" x="${X0.toFixed(1)}" y="${(H - yh).toFixed(1)}" width="${w.toFixed(1)}" height="${yh.toFixed(1)}" rx="2"/>` : ""}${a ? `<rect x="${X0.toFixed(1)}" y="${(H - yh - ya - (h ? 2 : 0)).toFixed(1)}" width="${w.toFixed(1)}" height="${ya.toFixed(1)}" rx="2"/>` : ""}${x.endsWith("-01") ? `<text x="${(i * b).toFixed(1)}" y="${H + 20}">${x.slice(0, 4)}</text>` : ""}`; }).join("")}
      <text class="b" x="${(right ? (pi + 1) * b + 8 : pi * b - 8).toFixed(1)}" y="${(H - Y(m.get(peak)[1] + m.get(peak)[0]) + 14).toFixed(1)}" text-anchor="${right ? "start" : "end"}">${esc(says)}</text></svg>`;
  }
  function shareQ(k, seat, f) {
    const s = D.seats.indexOf(seat), m = new Map();
    let all = 0;
    for (let i = 0; i < D.n; i++) if (D.w.s[i] === s) for (let j = D.from[i]; j < D.from[i + 1]; j++) { m.set(D.p.p[j], (m.get(D.p.p[j]) || 0) + D.p.a[j]); all += D.p.a[j]; }
    const mine = m.get(D.byKey.get(k)) / all, rest = [...m].filter(([p]) => p !== D.byKey.get(k) && p !== 0).map((x) => x[1] / all).sort((a, b) => b - a), top = Math.max(mine, ...rest) * 1.15, W = 640, x = (v) => 10 + ((W - 20) * v) / top;
    return `<section class="lk-q"><h3><mark>${esc(L().share(pct(mine), nm(state.byId[seat])))}</mark></h3><svg class="lk-strip" viewBox="0 0 ${W} 84" role="img" aria-label="${esc(`${payee(k)} ${pct(mine)}. ${L().rest(num(rest.length), pct(rest[0] || 0))}`)}"><line x1="10" x2="${W - 10}" y1="42" y2="42"/>
      ${rest.map((v) => `<circle cx="${x(v).toFixed(1)}" cy="42" r="7"/>`).join("")}<circle class="hot" cx="${x(mine).toFixed(1)}" cy="42" r="11"/><text class="b" x="${x(mine).toFixed(1)}" y="20" text-anchor="${mine / top > .75 ? "end" : "middle"}">${pct(mine)}</text><text x="4" y="76">${esc(L().rest(num(rest.length), pct(rest[0] || 0)))}</text></svg>${why("vendor_share")}${reply(f)}</section>`;
  }

  // ---------------------------------------------------------- drawing
  const box = () => $("#look");
  function fail() { box().innerHTML = `<div class="load-msg"><span>${t("loadSiteFailed")}</span> <button type="button" class="btn">${t("tryAgain")}</button></div>`; box().querySelector("button").addEventListener("click", render); }
  function draw(focus) {
    const ready = !!D && (by !== "ask" || !!asks), ws = D && ready ? worksOf(steps) : [];
    const gone = ready && steps.length && !ws.length;                            // the address names something no longer in the record
    box().innerHTML = `${header(ws, ready)}<div class="lk-body${by && (steps.length || by !== "ask") ? " open" : ""}">${gone ? `<p class="empty">${esc(L().none)}</p>` : `<div class="lk-choose">${choices(ws, ready)}</div>${by ? `<div class="lk-out" id="lk-out">${ready ? views[by](ws) : `<p class="muted">${t("loading")}</p>`}</div>` : ""}`}</div>
      ${steps.length ? "" : `<p class="note lk-foot">${t("howNote")} ${t("period")}</p>`}`;
    wire(ws, ready);
    if (focus) (focus === "view" ? box().querySelector(`[data-view="${by}"]`) : $("#lk-h"))?.focus({ preventScroll: true });
  }
  function wire(ws, ready) {
    wireSearch();
    box().querySelector("[data-wide]")?.addEventListener("click", () => { wide = true; const n = box().querySelectorAll(".pill").length - 1; draw(); box().querySelectorAll(".pill")[n]?.focus(); });
    box().querySelector(".lk-body.open .pill[aria-current]")?.scrollIntoView({ block: "nearest", inline: "center" });
    box().querySelector("[data-more]")?.addEventListener("click", () => { shown += 40; draw(); });
    $("#here")?.addEventListener("click", locate);
    if (by === "when" && ready && $("#lk-months")) {
      const k = at("payee") ? D.byKey.get(at("payee")) : null, pays = [];
      ws.forEach((i) => { for (let j = D.from[i]; j < D.from[i + 1]; j++) if (k == null || D.p.p[j] === k) pays.push({ paid_on: D.date(D.p.d[j]), amount: D.p.a[j] }); });
      drawMonths($("#lk-months"), pays);
      if (!pays.length) $("#lk-months").innerHTML = `<p class="empty">${t("noPays")}</p>`;
    }
  }
  // user: how the visitor came: "" on arrival, "view" when only the way of showing changed, "step" when the path did
  async function render(user = "") {
    const me = ++turn;
    draw(user);
    try { await Promise.all([load(), steps.some((s) => s.d === "payee") || by === "ask" || steps.length ? loadAsks() : null]); } catch (e) { if (me === turn && state.page === "look" && (steps.length || by)) fail(); return; }
    if (me === turn && state.page === "look" && (steps.length || by)) draw(user);
  }
  // opens one work over the page
  async function open(id, step) {
    try { await load(); titles ||= await json("titles.json"); const i = titles.id.indexOf(id); if (i < 0) return; const seat = D.seats[D.w.s[i]];
      await loadSeat(seat); if (state.page !== "look" || !location.hash.includes("work=")) return;
      X.seat = state.seatCache[seat]; X.pcId = seat; openWork(id, true); if (step) $("#work").dataset.step = "1";
    } catch (e) { say(t("loadFailed")); }
  }
  const say = (x) => { note = x; const p = $("#lk-msg"); if (p) p.textContent = x; };

  // ---------------------------------------------------------- the seat a visitor stands in, found on their own device
  const inside = (g, x, y) => { let c = false; rings(g).forEach((r) => { for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > y !== r[j][1] > y && x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; }); return c; };
  function locate() {
    say(L().locating);
    const no = (m) => { location.hash = href([], "seat", { az: 1 }); setTimeout(() => say(m), 80); };
    if (!navigator.geolocation) return no(L().locNo);
    navigator.geolocation.getCurrentPosition(async (p) => {
      try { state.pcGeo ||= await json("mp_parliamentary.geojson"); } catch (e) { return no(L().locNo); }
      const f = state.pcGeo.features.find((q) => inside(q.geometry, p.coords.longitude, p.coords.latitude));
      f ? (location.hash = f.properties.id) : no(L().locOut);
    }, () => no(L().locNo), { timeout: 12000, maximumAge: 0 });
  }

  // ---------------------------------------------------------- search: seats, MPs, kinds of work, villages and names, in English or Hindi
  function wireSearch() {
    const inp = $("#q"), out = $("#q-out");
    let tm, seq = 0;
    const run = async () => {
      const q = inp.value.trim(), me = ++seq;
      if (q.length < 2) { out.innerHTML = ""; return; }
      const low = q.toLowerCase(), ways = inLatin(q).map((x) => [x.toLowerCase(), soundKey(x)]), res = [], add = (d, v, a, small, ic) => res.push({ to: href(d === "place" ? [{ d: "seat", v: v[0] }, { d, v: v[1] }] : d === "kind" && !at(d) ? [...steps, { d, v }] : [{ d, v }]), a, small, ic });
      const mpsOf = new Set(q.length > 2 ? state.cAlloc.filter((a) => ways.some(([l]) => l.length > 2 && ` ${cleanName(a.representative).toLowerCase()}`.includes(` ${l}`))).map((a) => a.constituency_id) : []);
      state.cons.filter((c) => { const n = c.name.toLowerCase(), k = soundKey(c.name); return mpsOf.has(c.id) || (c.name_hi || "").startsWith(q) || ways.some(([l, s]) => n.startsWith(l) || (s.length > 2 && k.startsWith(s)) || (s.length > 3 && editDistance(s, k, 1) <= 1)); })
        .sort((a, b) => (a.kind === "PC" ? 0 : 1) - (b.kind === "PC" ? 0 : 1)).slice(0, 4).forEach((c) => (c.kind === "PC" ? add("seat", c.id, nm(c), t("lokSabha"), "pin") : res.push({ to: `#${c.id}`, a: nm(c), small: t("vidhanSabha"), ic: "pin" })));
      state.summary.kinds.filter(([k]) => { const w = WORK_TYPES[k] || [k, ""]; return ` ${w[0].toLowerCase()}`.includes(` ${low}`) || w[0].toLowerCase().includes(low) || w[1].includes(q); }).slice(0, 4).forEach(([k]) => add("kind", k, typeLabel(k), L().isWork, kindIcon(k)));
      const [places] = await Promise.all([villageSearch(q).catch(() => []), load().catch(() => null)]);
      if (me !== seq || !out.isConnected) return;
      places.slice(0, 5).forEach((p) => add("place", [p.seat, p.id], p.name, `${p.tehsil ? `${p.tehsil}, ` : ""}${p.district}`, "pin"));
      if (D && q.length > 2) D.payees.filter((p, i) => i && ` ${p[1].toLowerCase()}`.includes(` ${ways[0][0]}`)).slice(0, 5).forEach((p) => add("payee", p[0], payee(p[0]), L().isPaid, "who"));
      out.innerHTML = res.length ? res.map((r) => `<a href="${esc(r.to)}">${icon(r.ic)}<span>${esc(r.a)}</span><small>${esc(r.small)}</small></a>`).join("") : `<p>${esc(t("noVillage"))} <a class="plain" href="${esc(href([], "seat", { az: 1 }))}">${esc(t("useList"))}</a></p>`;
    };
    inp.addEventListener("input", () => { clearTimeout(tm); tm = setTimeout(run, 160); });
    inp.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); out.querySelector("a")?.click(); } if (e.key === "Escape") out.innerHTML = ""; if (e.key === "ArrowDown") { e.preventDefault(); out.querySelector("a")?.focus(); } });
    out.addEventListener("keydown", (e) => { const n = { ArrowDown: "nextElementSibling", ArrowUp: "previousElementSibling" }[e.key]; if (n) { e.preventDefault(); (document.activeElement[n] || inp).focus(); } });
  }

  const path = () => JSON.stringify(steps);
  return { read, render, open, href, path, nice, payeeKey: (p) => (p.corp ? `corp:${p.corp}` : p.key), title: () => (steps.length && D ? name(steps[steps.length - 1]) : by === "ask" ? L().dims.ask : ""), get view() { return by; }, get data() { return D; }, warm: () => load().catch(() => {}) };
})();
