// Jan Hisab Follow payments: a network that starts with one name and its payments and grows where you click.
// Every name, work and agency is drawn once. Two things on screen that share a payment record always have a line
// between them, so ways that meet again close into a loop, and the network ends when the records do.
// What is on screen keeps its place: only new things are laid out (d3-force), in the free space around what was picked.
// Links: #follow, #follow?seat=MP-PC-10&payee=4212, or name=... or work=... in place of payee.
"use strict";

const Follow = (() => {
  const DOTS = 40, NAMES = 8, SEATS = 3;          // the most that one click adds: works, names or agencies, other seats
  const NS = "http://www.w3.org/2000/svg";
  let G = null, opened = "", turn = 0, cam = { x: 0, y: 0, k: 1 }, frame = 0;
  // G: { seat, start, seats: loaded, all: every known thing, adj: who shares a record with whom, on: things on screen, lines, sel }

  const seatName = (id) => nm(state.byId[id]);
  const href = (seat, kind, k) => `#follow?${new URLSearchParams({ seat, [kind]: k })}`;
  // where a published question leads: to the name, or the work, it is about
  function flagHref(f) {
    const seat = f.ev.constituency_id;
    return f.rule === "vendor_share" || f.rule === "same_day_cluster" ? href(seat, "name", f.ev.vendor) : f.rule === "work_cost_outlier" ? href(seat, "work", f.entity_id) : "";
  }

  // ---------------------------------------------------------- the records as one network
  // one name = one vendor id in every seat, or one state corporation by our reading of its names
  const nameKey = (seat, p) => (p.key === "small" ? `small@${seat}` : p.corp ? `corp:${p.corp}` : p.key);
  function tie(a, b, v) {
    for (const [x, y] of [[a, b], [b, a]]) { if (!G.adj.has(x)) G.adj.set(x, new Map()); G.adj.get(x).set(y, (G.adj.get(x).get(y) || 0) + v); }
  }
  function addSeat(seat) {
    if (G.seats.has(seat)) return;
    G.seats.add(seat);
    const d = state.seatCache[seat], put = (id, o) => { if (!G.all.has(id)) G.all.set(id, { id, seat, v: 0, n: 0, ...o }); return G.all.get(id); };
    d.payments.forEach((p) => {
      const w = d.byId.get(p.work_id), k = nameKey(seat, p);
      if (!w) return;
      const P = put("p:" + k, { t: "p", k, raw: p.key }), A = put(`a:${seat}|${p.agencyKey}`, { t: "a", k: p.agencyKey }), W = put("w:" + w.id, { t: "w", w });
      [P, A, W].forEach((n) => { if (n.seat === seat) { n.v += p.amount; n.n++; } });
      tie(P.id, W.id, p.amount); tie(A.id, W.id, p.amount);
    });
  }
  // the seats where a name is paid, largest first: Map(seat -> rupees)
  function seatsOf(k) {
    if (!G.far) {
      G.far = new Map();
      state.net.links.forEach(([p, s, v]) => {
        const c = state.net.payees[p].corp, id = c ? `corp:${c}` : p, m = G.far.get(id) || new Map();
        m.set(s, (m.get(s) || 0) + v); G.far.set(id, m);
      });
      G.far.forEach((m, id) => G.far.set(id, new Map([...m].sort((a, b) => b[1] - a[1]))));
    }
    return G.far.get(k) || new Map();
  }
  const linked = (n) => [...(G.adj.get(n.id) || [])].filter(([id]) => !G.on.has(id)).sort((a, b) => b[1] - a[1]);
  const newSeats = (n) => (n.t === "p" ? [...seatsOf(n.k)].filter(([s]) => !G.seats.has(s) && !G.on.has("s:" + s)) : []);
  // how much a thing can still show; every click lowers it, so it always reaches nothing
  const left = (n) => (n.t === "s" ? (G.seats.has(n.seat) ? 0 : 1) : linked(n).length + newSeats(n).length);

  // ---------------------------------------------------------- what a click adds
  function worksOf(n, only) {
    const ways = new Map();                        // its unseen works, by who is at the other end
    linked(n).forEach(([id]) => {
      if (only && G.all.get(id).seat !== only) return;
      const ends = [...G.adj.get(id)].filter(([e]) => e !== n.id).sort((a, b) => b[1] - a[1]), other = ends.filter(([e]) => G.all.get(e).t !== n.t), to = (other[0] || ends[0])?.[0] || "";
      if (!ways.has(to)) ways.set(to, { to, v: 0, works: [] });
      const o = ways.get(to); o.v += G.adj.get(n.id).get(id); o.works.push(id);
    });
    const seen = (o) => (!o.to || G.on.has(o.to) ? 1 : 0);
    let room = NAMES;
    const use = [...ways.values()].sort((a, b) => seen(b) - seen(a) || b.v - a.v).filter((o) => seen(o) || room-- > 0);
    // the largest work of each before the second of any, so that every one of them gets a line
    return use.flatMap((o) => o.works.map((id, i) => ({ id, to: o.to, i }))).sort((a, b) => a.i - b.i).slice(0, DOTS);
  }
  function grow(n, only) {
    const fresh = [], add = (id, o) => { if (!id || G.on.has(id)) return; const m = o || G.all.get(id); m.by = n; G.on.set(id, m); fresh.push(m); };
    if (n.t === "w") linked(n).slice(0, NAMES).forEach(([id]) => add(id));
    else worksOf(n, only).forEach(({ id, to }) => { add(to); add(id); });
    if (!only) newSeats(n).slice(0, SEATS).forEach(([s, v]) => add("s:" + s, { id: "s:" + s, t: "s", seat: s, v, k: s }));
    return fresh;
  }
  // every line between two things on screen
  function tieUp() {
    G.on.forEach((n) => {
      const to = n.t === "w" ? [...G.adj.get(n.id)] : n.t === "p" ? [...seatsOf(n.k)].map(([s, v]) => ["s:" + s, v]) : [];
      to.forEach(([id, v]) => { const key = n.id + "\u0001" + id; if (G.on.has(id) && !G.lines.has(key)) G.lines.set(key, { a: n, b: G.on.get(id), v }); });
    });
  }

  // ---------------------------------------------------------- how things look
  const title = (n) => (n.t === "p" ? (n.k.startsWith("small@") ? t("small") : n.k.startsWith("corp:") ? payeeName(n.k) : state.seatCache[n.seat].payees.get(n.raw)?.name || n.k) : n.t === "s" ? seatName(n.seat) : n.t === "w" ? n.w.title : n.k);
  const pen = document.createElement("canvas").getContext("2d");
  // one money scale for everything, in every seat: the area of a circle or square is its rupees
  const radius = (v) => 14 * Math.sqrt(Math.max(0, v) / 1e7);
  // colour: a work by whether it is marked complete, a name or agency by the kind of body it is (our sorting of the names)
  const kindOf = (n) => (n.t === "a" ? state.seatCache[n.seat].agencies.get(n.k) : n.t === "p" ? state.seatCache[n.seat].payees.get(n.raw)?.kind : "") || "other";
  function measure(n) {
    n.r = Math.max(n.t === "w" ? 3 : 7, radius(n.v));
    n.text = [];
    if (n.t !== "w") {
      pen.font = `600 13px Anek, sans-serif`;
      title(n).split(" ").forEach((w) => { const l = n.text.at(-1); if (l && pen.measureText(l + " " + w).width < 128) n.text[n.text.length - 1] = l + " " + w; else n.text.push(w); });
      if (n.text.length > 3) n.text = [n.text[0], n.text[1], n.text[2] + "…"];
      n.text = n.text.map((l) => short(l, 24));
      if ((n.t === "a" && n.seat !== G.seat) || (n.t === "p" && [...seatsOf(n.k).keys()].some((q) => q !== n.seat))) n.sub = `${seatName(n.seat)} · ${amt(n.v)}`; else n.sub = amt(n.v);
    }
    // the space it needs around its middle, with its label
    n.hw = n.text.length ? Math.max(n.r + 12, ...n.text.map((l) => pen.measureText(l).width / 2)) + 6 : n.r + 3;
    n.up = n.r + (n.text.length ? 10 : 3); n.down = n.text.length ? n.r + 8 + 16 * (n.text.length + 1) : n.r + 3;
  }

  // ---------------------------------------------------------- where new things go
  function apart(fresh, all, force) {
    for (const a of fresh) for (const b of all) {
      if (a === b) continue;
      if (a.t === "w" && b.t === "w") {              // two works: round against round
        const x = a.x - b.x || .01, y = a.y - b.y || .01, d = Math.hypot(x, y), o = a.r + b.r + 5 - d;
        if (o > 0) { const q = (b.fx == null ? .5 : 1) * force * o / d; a.x += x * q; a.y += y * q; if (b.fx == null) { b.x -= x * q; b.y -= y * q; } }
        continue;
      }
      const ay = a.y + (a.down - a.up) / 2, by = b.y + (b.down - b.up) / 2, dx = a.x - b.x || .01, dy = ay - by || .01;
      const ox = a.hw + b.hw - Math.abs(dx), oy = (a.up + a.down + b.up + b.down) / 2 - Math.abs(dy);
      if (ox <= 0 || oy <= 0) continue;
      const part = (b.fx == null ? .5 : 1) * force, move = (n, x, y) => { n.x += x; n.y += y; };
      if (ox < oy) { const s = Math.sign(dx) * ox; move(a, s * part, 0); if (b.fx == null) move(b, -s * part, 0); }
      else { const s = Math.sign(dy) * oy; move(a, 0, s * part); if (b.fx == null) move(b, 0, -s * part); }
    }
  }
  const clash = (a, b) => (a.t === "w" && b.t === "w" ? Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r + 3
    : Math.abs(a.x - b.x) < a.hw + b.hw - 1 && a.y - a.up < b.y + b.down - 1 && b.y - b.up < a.y + a.down - 1);
  // anything still on top of something else moves to the nearest free spot
  function free(fresh, all) {
    [...fresh].sort((a, b) => b.hw - a.hw).forEach((a, i, order) => {
      const later = new Set(order.slice(i + 1)), others = all.filter((b) => b !== a && !later.has(b)), x = a.x, y = a.y;
      let hit = null;                               // what was in the way last time is the likeliest to be again
      const blocked = () => (hit && clash(a, hit)) || !!(hit = others.find((b) => clash(a, b)));
      for (let s = 1; s < 20000 && blocked(); s++) { const d = (a.t === "w" ? 6 : 12) * Math.sqrt(s); a.x = x + d * Math.cos(s * 2.4); a.y = y + d * Math.sin(s * 2.4); }
    });
  }
  // names and agencies that share works in the records, shown or not yet: Map(id -> how many works)
  function kin(n) {
    if (!n.kin) { n.kin = new Map(); if (n.t !== "s") (G.adj.get(n.id) || new Map()).forEach((_, w) => G.adj.get(w)?.forEach((_, q) => { if (q !== n.id) n.kin.set(q, (n.kin.get(q) || 0) + 1); })); n.kinSeats = G.seats.size; }
    else if (n.kinSeats !== G.seats.size) { n.kin = null; return kin(n); }
    return n.kin;
  }
  // names and agencies settle first, together with unseen ones that will close a loop, so that a loop has room to be round
  function hubsFirst(ends, from) {
    const hubs = [...G.on.values()].filter((n) => n.t !== "w" && n.x != null), ids = new Set(hubs.map((n) => n.id)), seen = new Map();
    [from, ...ends].forEach((n) => { if (n.t !== "w") kin(n).forEach((_, q) => { if (!ids.has(q)) seen.set(q, (seen.get(q) || 0) + 1); }); });
    const ghosts = [...seen].filter(([, c]) => c > 1).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([id], i) => {
      const by = hubs.filter((h) => kin(h).has(id)), side = i % 2 ? -1 : 1, x = by.reduce((a, h) => a + h.x, 0) / by.length, y = by.reduce((a, h) => a + h.y, 0) / by.length;
      return { id, t: "g", r: 20, x: x + 20, y: y + side * 90, by };
    });
    const links = [], long = (c) => 150 + 15 * Math.sqrt(Math.min(DOTS, c));
    hubs.forEach((h, i) => {
      kin(h).forEach((c, q) => { const j = hubs.findIndex((o) => o.id === q); if (j > i) links.push({ source: h, target: hubs[j], d: long(c) }); });
      if (h.t === "s") hubs.forEach((o) => { if (o.t === "p" && seatsOf(o.k).has(h.seat)) links.push({ source: h, target: o, d: 150 }); });
    });
    ghosts.forEach((g) => g.by.forEach((h) => links.push({ source: h, target: g, d: long(kin(h).get(g.id)) })));
    const all = [...hubs, ...ghosts], sim = d3.forceSimulation(all).stop().alphaDecay(.035)
      .force("link", d3.forceLink(links).distance((l) => l.d).strength(.5)).force("charge", d3.forceManyBody().strength(-900).distanceMax(380));
    for (let i = 0; i < 140; i++) { sim.tick(); apart(ends, hubs, .4); }
    ends.forEach((n) => { n.fx = n.x; n.fy = n.y; });
  }
  function settle(from, fresh) {
    if (!fresh.length) return;
    const all = [...G.on.values()], lines = [...G.lines.values()].map((l) => ({ source: l.a, target: l.b })), isNew = new Set(fresh);
    all.forEach((n) => { if (!isNew.has(n)) { n.fx = n.x; n.fy = n.y; } else { n.fx = n.fy = null; n.vx = n.vy = 0; } });
    // new names, agencies and seats take the emptiest places around what was picked, in any direction,
    // and rather near the middle of the picture, so that it fills the screen's shape
    const ends = fresh.filter((n) => n.t !== "w" && n !== from), taken = all.filter((n) => !isNew.has(n) || n === from), [W, H] = size(), tall = Math.max(.7, Math.min(1.5, H / W));
    const cx = taken.reduce((a, n) => a + n.x, 0) / (taken.length || 1), cy = taken.reduce((a, n) => a + n.y, 0) / (taken.length || 1);
    const crowd = (x, y) => taken.reduce((a, n) => a + (n.t === "w" ? .25 : 1) * Math.exp(-((x - n.x) ** 2 + (y - n.y) ** 2) / 14000), 0);
    ends.forEach((n) => {
      const back = [...kin(n).keys()].map((id) => G.on.get(id)).filter((q) => q && q !== from && q.x != null), R = from.r + (n.t === "s" ? 115 : 150) + 5 * ends.length;
      let low = Infinity, at = [R, 0];
      for (let s = 0; s < 96; s++) {
        const a = (tall > 1 ? 1.2 : -.35) + (s * Math.PI) / 16, d = R * (1 + .4 * Math.floor(s / 32)), x = from.x + d * Math.cos(a) / Math.sqrt(tall), y = from.y + d * Math.sin(a) * Math.sqrt(tall);
        const c = crowd(x, y) + .8 * crowd((x + from.x) / 2, (y + from.y) / 2) + Math.hypot((x - cx) * tall, y - cy) / 420 + (d - R) / 300
          + back.reduce((m, q) => m + Math.max(0, Math.hypot(x - q.x, y - q.y) - 240) / 160, 0) + .9 * Math.max(0, ...taken.filter((q) => q !== from && q.t !== "w" && q.id).map((q) => { const u = Math.hypot(q.x - from.x, q.y - from.y) || 1, v = Math.hypot(x - from.x, y - from.y); return u > 330 ? 0 : Math.max(0, -((x - from.x) * (q.x - from.x) + (y - from.y) * (q.y - from.y)) / (u * v)) ** 4; }));      // no straight chains
        if (c < low - 1e-9) { low = c; at = [x, y]; }
      }
      [n.x, n.y] = at; taken.push(n, { t: "p", x: (n.x + from.x) / 2, y: (n.y + from.y) / 2 });
    });
    if (ends.length) hubsFirst(ends, from);
    fresh.filter((n) => n.t === "w").forEach((n, i) => {
      const e = [...G.adj.get(n.id).keys()].map((id) => G.on.get(id)).filter((q) => q && q.x != null), mx = e.reduce((s, q) => s + q.x, 0) / (e.length || 1), my = e.reduce((s, q) => s + q.y, 0) / (e.length || 1);
      n.x = mx + 9 * Math.sqrt(i + 1) * Math.cos(i * 2.4); n.y = my + 9 * Math.sqrt(i + 1) * Math.sin(i * 2.4);
    });
    // only what lies close to the new things can be in their way
    const X0 = Math.min(...fresh.map((n) => n.x)) - 220, X1 = Math.max(...fresh.map((n) => n.x)) + 220, Y0 = Math.min(...fresh.map((n) => n.y)) - 220, Y1 = Math.max(...fresh.map((n) => n.y)) + 220;
    const mine = lines.filter((l) => isNew.has(l.source) || isNew.has(l.target)), tied = new Set(mine.flatMap((l) => [l.source, l.target])), close = all.filter((n) => isNew.has(n) || tied.has(n) || (n.x > X0 && n.x < X1 && n.y > Y0 && n.y < Y1));
    const sim = d3.forceSimulation(close).stop().alphaDecay(.045)
      .force("link", d3.forceLink(mine).distance((l) => l.source.r + l.target.r + (l.target.t === "s" ? 100 : 52)).strength(.32))
      .force("charge", d3.forceManyBody().strength((n) => (n.t === "w" ? -34 : -120)).distanceMax(260).theta(1.3));
    for (let i = 0; i < 110; i++) { sim.tick(); if (i > 30 && i % 2) apart(fresh, close, .5); }
    for (let i = 0; i < 50; i++) apart(fresh, close, .6);
    free(fresh, all);
    all.forEach((n) => { n.fx = n.fy = null; });
  }

  // ---------------------------------------------------------- drawing
  const svgEl = (tag, cls) => { const e = document.createElementNS(NS, tag); if (cls) e.setAttribute("class", cls); return e; };
  function put(n) {
    const g = svgEl("g", `nd nd-${n.t}${n.t === "w" ? (n.w.stage === "done" ? " done" : " open") : ""}`), r = f1(n.r);
    if (n.t === "p" || n.t === "a") g.style.setProperty("--c", kindColor(kindOf(n)));
    g.dataset.id = n.id; g.setAttribute("tabindex", "0"); g.setAttribute("role", "button");
    g.innerHTML = `<circle class="hit" r="${f1(Math.max(n.r + 3, 11))}"/>` + (n.t === "a" ? `<rect class="shape" x="${f1(-n.r * .88)}" y="${f1(-n.r * .88)}" width="${f1(n.r * 1.76)}" height="${f1(n.r * 1.76)}" rx="5"/>` : `<circle class="shape" r="${r}"/>`)
      + n.text.map((l, i) => `<text y="${f1(n.r + 17 + 16 * i)}">${esc(l)}</text>`).join("") + (n.text.length ? `<text class="sub" y="${f1(n.r + 17 + 16 * n.text.length)}">${esc(n.sub)}</text>` : "") + `<g class="plus"></g>`;
    g.addEventListener("click", () => { if (!drag.moved) pick(n); });
    g.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(n); } });
    hover(g, () => `<strong>${esc(short(title(n), 110))}</strong><br>${amt(n.v)}${n.t === "w" ? ` · ${esc(t("stages")[n.w.stage])}` : ""}${left(n) ? `<br><span class="muted">${t("fPick")}</span>` : ""}`);
    $("#f-nodes").append(g);
    n.el = g;
  }
  // the parts that change as the network grows: lines, + marks, what is picked, the count under the picture
  function dress() {
    G.lines.forEach((l) => {
      if (!l.el) { l.el = svgEl("line", l.b.t === "s" ? "far" : ""); l.el.style.strokeWidth = l.b.t === "s" ? 2 : f1(1 + 3.5 * Math.sqrt(Math.min(1, Math.max(0, l.v) / 5e6))); $("#f-lines").append(l.el); }
      l.el.classList.toggle("way", l.a === G.sel || l.b === G.sel);
    });
    let more = 0; const c = { p: 0, a: 0, w: 0, s: 0 };
    const near = new Set([...G.lines.values()].flatMap((l) => (l.a === G.sel ? [l.b] : l.b === G.sel ? [l.a] : [])));
    G.on.forEach((n) => {
      const m = left(n), s = n.t === "s" ? "+" : `+${num(m)}`, w = 12 + 7 * s.length, x = n.r * .72, y = -n.r * .72;
      c[n.t]++; more += m > 0;
      n.el.querySelector(".plus").innerHTML = m ? `<rect x="${f1(x - 9)}" y="${f1(y - 10)}" width="${w}" height="19" rx="9.5"/><text x="${f1(x - 9 + w / 2)}" y="${f1(y + 4)}">${s}</text>` : "";
      n.el.classList.toggle("sel", n === G.sel); n.el.classList.toggle("near", near.has(n));
      n.el.setAttribute("aria-label", `${n.t === "p" ? t("payee") : n.t === "a" ? t("agency") : n.t === "s" ? t("fSeat") : t("fWork")}: ${title(n)}, ${amt(n.v)}${m ? `. ${t("fPick")}` : ""}`);
    });
    $("#f-count").textContent = `${t("fCount")(num(c.p), num(c.a), num(c.w))} ${more ? t("fMoreLeft")(num(more)) : t("fAll")(title(G.start))}`;
    $("#f-reset").disabled = G.on.size === G.first;
    panel();
  }
  function panel() {
    const n = G.sel, m = left(n), d = state.seatCache[n.seat];
    let h = "";
    if (n.t === "w") {
      const w = n.w, all = [...w.pays].sort((a, b) => String(a.paid_on).localeCompare(String(b.paid_on)));
      h = `<p class="kind">${t("fWork")}</p><h3>${esc(w.title)}</h3><p class="muted">${esc(typeLabel(w.type))} · ${esc(seatName(n.seat))}</p><p>${t("stages")[w.stage]}${w.sanctioned_amount ? `<br>${t("fOfApproved")(amt(total(w.pays, "amount")), amt(w.sanctioned_amount))}` : ""}</p>
        <ul>${all.slice(0, 6).map((p) => `<li><span>${day(p.paid_on)}<small>${esc(title(G.all.get("p:" + nameKey(n.seat, p))))}</small></span><strong>${amt(p.amount)}</strong></li>`).join("")}</ul>${all.length > 6 ? `<p class="muted">${t("fRest")(num(all.length - 6))}</p>` : ""}
        <p><a href="#${n.seat}?${esc(new URLSearchParams({ tab: "money", work: w.id }))}">${t("seeWork")}</a></p>`;
    } else if (n.t === "s") h = `<p class="kind">${t("fSeat")}</p><h3>${esc(title(n))}</h3><p>${G.seats.has(n.seat) ? t("fSeatOpen") : t("fSeatShut")}</p>`;
    else {
      const far = n.t === "p" ? [...seatsOf(n.k)].filter(([s]) => s !== n.seat) : [];
      h = `<p class="kind">${n.t === "p" ? t("payee") : t("agency")}</p><h3>${esc(title(n))}</h3><p class="muted"><i class="key" style="--c:${kindColor(kindOf(n))}"></i> ${t("kinds")[kindOf(n)]}</p><p><strong class="big">${amt(n.v)}</strong><br>${t("fIn")(t("fnPays")(num(n.n)), seatName(n.seat))}</p>
        ${far.length ? `<p>${t("fAlso")(far.length, amt(far.reduce((a, x) => a + x[1], 0)))}</p><p class="note">${n.k.startsWith("corp:") ? t("fCorp") : t("fVid")}</p>` : ""}`;
    }
    $("#f-panel").innerHTML = h + (m && n.t !== "s" ? `<button type="button" class="btn main" id="f-more">${t("fShow")(num(m))}</button>` : n.t === "s" && m ? `<button type="button" class="btn main" id="f-more">${t("fOpenSeat")}</button>` : n.t === "w" ? "" : `<p class="muted">${t("fNoMore")}</p>`);
    $("#f-more")?.addEventListener("click", () => pick(n));
  }

  // ---------------------------------------------------------- the camera
  const size = () => { const b = $("#f-net").getBoundingClientRect(); return [b.width || 800, b.height || 500]; };
  function place(at) {                             // at: how far new things have travelled, 0 to 1
    const p = (n) => (n.from && at < 1 ? [n.from[0] + (n.x - n.from[0]) * at, n.from[1] + (n.y - n.from[1]) * at] : [n.x, n.y]);
    G.on.forEach((n) => { const [x, y] = p(n); n.el.setAttribute("transform", `translate(${f1(x)},${f1(y)})`); });
    G.lines.forEach((l) => { const [x1, y1] = p(l.a), [x2, y2] = p(l.b), e = l.el; e.setAttribute("x1", f1(x1)); e.setAttribute("y1", f1(y1)); e.setAttribute("x2", f1(x2)); e.setAttribute("y2", f1(y2)); });
    if (at >= 1) G.on.forEach((n) => { n.from = null; });
  }
  function look() {
    $("#f-cam").setAttribute("transform", `translate(${f1(cam.x)},${f1(cam.y)}) scale(${cam.k.toFixed(3)})`);
    let x = 4;                                     // the size key follows the zoom, so it can be held against the picture
    $("#f-sizes").innerHTML = [1e6, 1e7, 5e7].map((v) => [v, radius(v) * cam.k]).filter(([, q]) => q <= 37).map(([v, q]) => { const at = x + q; x = at + q + 84; return `<circle cx="${f1(at)}" cy="38" r="${f1(q)}"/><text x="${f1(at + q + 7)}" y="43">${amt(v)}</text>`; }).join("");
  }
  const box = (ns) => [Math.min(...ns.map((n) => n.x - n.hw)), Math.min(...ns.map((n) => n.y - n.up)), Math.max(...ns.map((n) => n.x + n.hw)), Math.max(...ns.map((n) => n.y + n.down))];
  function fitTo(ns, least) {
    const [w, h] = size(), [x0, y0, x1, y1] = box(ns), k = Math.max(least, Math.min(1.15, (w - 36) / (x1 - x0), (h - 74) / (y1 - y0)));
    return { k, x: w / 2 - (k * (x0 + x1)) / 2, y: (h - 40) / 2 - (k * (y0 + y1)) / 2 };
  }
  // the view changes only when something new would be out of sight
  function viewFor(ns) {
    const [w, h] = size(), [x0, y0, x1, y1] = box(ns), all = [...G.on.values()], least = w < 600 ? .72 : .6;
    if (x0 * cam.k + cam.x >= 4 && x1 * cam.k + cam.x <= w - 4 && y0 * cam.k + cam.y >= 4 && y1 * cam.k + cam.y <= h - 56) return cam;
    const whole = fitTo(all, .05);
    return whole.k >= least ? whole : fitTo(ns, Math.min(least, cam.k));
  }
  function glide(to) {
    cancelAnimationFrame(frame);
    const a = { ...cam }, t0 = performance.now();
    const step = (now) => {
      const q = still() ? 1 : Math.max(0, Math.min(1, (now - t0) / 480)), e = 1 - (1 - q) ** 3;
      cam = { x: a.x + (to.x - a.x) * e, y: a.y + (to.y - a.y) * e, k: a.k + (to.k - a.k) * e };
      place(e); look();
      if (q < 1) frame = requestAnimationFrame(step);
    };
    step(t0);
  }
  function zoom(f, x, y) {
    const [w, h] = size(), k = Math.max(.15, Math.min(2.5, cam.k * f)); x ??= w / 2; y ??= h / 2;
    cancelAnimationFrame(frame); place(1);
    cam = { k, x: x - ((x - cam.x) * k) / cam.k, y: y - ((y - cam.y) * k) / cam.k }; look();
  }

  // ---------------------------------------------------------- clicking, dragging, zooming
  async function pick(n) {
    const me = ++turn, g = G;
    let fresh = [];
    G.sel = n;
    if (n.t === "s" && !G.seats.has(n.seat)) {
      say(t("loading"));
      try { await loadSeat(n.seat); } catch (e) { if (g === G) say(t("loadFailed")); return; }
      if (g !== G || state.page !== "follow") return;
      say(""); addSeat(n.seat);
      [...G.on.values()].forEach((q) => { if (q.t === "p" && fresh.length < DOTS && seatsOf(q.k).has(n.seat)) fresh.push(...grow(q, n.seat)); });
      if (me !== turn) G.sel = n;
    } else if (left(n)) fresh = grow(n);
    show(n, fresh);
  }
  function show(n, fresh) {
    tieUp();
    fresh.forEach(measure);
    settle(n, fresh);
    fresh.forEach((q) => { q.from = [n.x, n.y]; put(q); });
    dress();
    glide(fresh.length ? viewFor([n, ...fresh]) : cam);
  }
  const say = (m) => { $("#f-msg").textContent = m; $("#f-msg").hidden = !m; };
  const drag = { on: new Map(), moved: false, node: null };
  function hands() {
    const svg = $("#f-net");
    if (svg.dataset.ready) return;
    svg.dataset.ready = 1;
    const xy = (e) => { const b = svg.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    svg.addEventListener("pointerdown", (e) => {
      if (e.button) return;
      if (!drag.on.size) { drag.moved = false; drag.start = xy(e); drag.node = G?.on.get(e.target.closest(".nd")?.dataset.id); }
      drag.on.set(e.pointerId, xy(e));
    });
    addEventListener("pointermove", (e) => {
      const was = drag.on.get(e.pointerId);
      if (!was || !G) return;
      const now = xy(e), dx = now[0] - was[0], dy = now[1] - was[1];
      if (drag.on.size > 1) {                      // two fingers: zoom around the point between them
        const o = [...drag.on].find(([id]) => id !== e.pointerId)[1], d0 = Math.hypot(was[0] - o[0], was[1] - o[1]), d1 = Math.hypot(now[0] - o[0], now[1] - o[1]);
        drag.moved = true; zoom(d1 / (d0 || 1), (now[0] + o[0]) / 2, (now[1] + o[1]) / 2); cam.x += dx / 2; cam.y += dy / 2; look();
      } else {
        if (!drag.moved && Math.hypot(now[0] - drag.start[0], now[1] - drag.start[1]) < 6) return;
        if (!drag.moved) { drag.moved = true; cancelAnimationFrame(frame); place(1); svg.classList.add("held"); $("#tooltip").hidden = true; }
        if (drag.node) { drag.node.x += dx / cam.k; drag.node.y += dy / cam.k; place(1); } else { cam.x += dx; cam.y += dy; look(); }
      }
      drag.on.set(e.pointerId, now);
    });
    const up = (e) => { drag.on.delete(e.pointerId); if (!drag.on.size) svg.classList.remove("held"); };
    addEventListener("pointerup", up); addEventListener("pointercancel", up);
    svg.addEventListener("wheel", (e) => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); zoom(Math.exp(-e.deltaY / 240), ...xy(e)); }, { passive: false });
    $("#f-in").onclick = () => zoom(1.3); $("#f-out").onclick = () => zoom(1 / 1.3); $("#f-fit").onclick = () => glide(fitTo([...G.on.values()], .15));
  }

  // ---------------------------------------------------------- opening the page
  function begin(seat, id, work) {
    turn++;
    cancelAnimationFrame(frame);
    G = { seat, seats: new Set(), all: new Map(), adj: new Map(), on: new Map(), lines: new Map() };
    addSeat(seat);
    const n = (G.start = G.sel = G.all.get(id));
    n.x = n.y = 0; G.on.set(id, n); measure(n);
    wipe(); put(n);
    const fresh = grow(n), w = work && G.all.get("w:" + work);
    if (w && !G.on.has(w.id)) [w, ...[...G.adj.get(w.id).keys()].slice(0, NAMES).map((q) => G.all.get(q))].forEach((q) => { if (!G.on.has(q.id)) { G.on.set(q.id, q); fresh.push(q); } });
    if (w) G.sel = w;
    G.first = G.on.size;
    tieUp(); fresh.forEach(measure); settle(n, fresh);
    fresh.forEach((q) => { q.from = [0, 0]; put(q); });
    dress();
    cam = fitTo([...G.on.values()], size()[0] < 600 ? .72 : .6);
    glide(cam);
  }
  const wipe = () => { $("#f-nodes").innerHTML = ""; $("#f-lines").innerHTML = ""; };
  function redraw() {                              // the same network in the other language, or on a new window size
    wipe();
    G.lines.forEach((l) => { l.el = null; });
    G.on.forEach((n) => { measure(n); put(n); });
    dress(); cam = fitTo([...G.on.values()], .4); place(1); look();
  }
  function controls(seat, k) {
    const ss = $("#f-seat"), sn = $("#f-name"), d = state.seatCache[seat];
    ss.innerHTML = state.cons.filter((c) => c.kind === "PC").map((c) => [nm(c), c.id]).sort((a, b) => a[0].localeCompare(b[0], lang)).map(([n, id]) => `<option value="${id}">${esc(n)}</option>`).join("");
    ss.value = seat;
    sn.innerHTML = d ? [...group(d.payments.filter((p) => p.key !== "small"), (p) => nameKey(seat, p), (p) => p.amount)].sort((a, b) => b[1] - a[1]).map(([q, v]) => `<option value="${esc(q)}">${esc(short(q.startsWith("corp:") ? payeeName(q) : d.payees.get(q)?.name || q, 60))} · ${amt(v)}</option>`).join("") : "";
    if (k) sn.value = k;
    const go = (h) => { history.pushState(null, "", h); open(); };
    ss.onchange = () => go(`#follow?seat=${ss.value}`);
    sn.onchange = () => go(href(ss.value, "payee", sn.value));
    $("#f-reset").onclick = () => begin(seat, "p:" + k);
  }
  async function open() {
    const me = ++turn, address = location.hash, q = new URLSearchParams(address.split("?")[1] || "");
    const seat = state.byId[q.get("seat")]?.kind === "PC" ? q.get("seat") : "MP-PC-10";
    KINDS.forEach((k) => { $(`#f-k-${k}`).textContent = t("kinds")[k]; });
    hands();
    if (address === opened && G) { controls(seat, G.start.k); return redraw(); }
    opened = ""; G = null; wipe(); $("#f-panel").innerHTML = ""; $("#f-count").textContent = "";
    say(state.seatCache[seat] ? "" : t("loading"));
    try {
      await Promise.all([loadSeat(seat), state.net || fetch("data/network.json").then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).then((n) => (state.net = n)), document.fonts?.load("600 13px Anek")]);
    } catch (e) { if (me === turn) { controls(seat); say(t("loadFailed")); } return; }
    if (me !== turn || state.page !== "follow") return;
    const d = state.seatCache[seat], asked = q.get("payee") || q.get("name") || q.get("work");
    X.seat = d; X.pcId = seat;
    const biggest = (test) => [...group(d.payments.filter(test), (p) => nameKey(seat, p), (p) => p.amount)].sort((a, b) => b[1] - a[1])[0]?.[0];
    let k = q.get("payee") ? biggest((p) => p.key === q.get("payee") || nameKey(seat, p) === q.get("payee")) : q.get("name") ? biggest((p) => p.vendor_name === q.get("name")) : q.get("work") ? biggest((p) => p.work_id === q.get("work")) : null;
    say(asked && !k ? t(q.get("work") ? "fNoPay" : "fGone") : "");
    const work = k && q.get("work");
    k ||= biggest((p) => p.key !== "small");
    controls(seat, k);
    if (!k) return say(t("noPays"));
    opened = address;
    begin(seat, "p:" + k, work);
  }
  return { open, href, flagHref, get now() { return G && { G, cam, left }; } };       // now: read by the browser checks
})();
// a browser that kept the page of an earlier release beside these newer files fetches the page again, once
const renderFollow = () => {
  if ($("#f-net")) { sessionStorage.removeItem("jh-again"); return Follow.open(); }
  if (!sessionStorage.getItem("jh-again")) { sessionStorage.setItem("jh-again", "1"); location.reload(); }
};
