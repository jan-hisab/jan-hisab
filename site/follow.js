// Jan Hisab Follow payments: a small network that starts from one question, or one name, and grows as you pick things.
// Every payment (dot) sits between the agency that carried out the work (square) and the name that was paid (ring).
// Dashed lines lead to other seats where the same payee was paid. The list of questions and the links between seats
// come from janhisab/follow.py; everything else is the seat's own file. d3-force only finds the positions.
// Links: #follow, #follow?seat=MP-PC-10&rule=vendor_share&n=0, #follow?seat=MP-PC-10&payee=4212 (or agency=NAME), and
// from=MP-PC-25 when the visitor came from the same name in another seat.
"use strict";

const Follow = (() => {
  const RULES = ["vendor_share", "same_day_cluster", "work_cost_outlier"], SEP = "\u0001";
  const PX = 8, PA = 4, AP = 6;                  // payments, agencies and payees shown when something is first opened
  let N = null, turn = 0, frame = 0;             // N: what is open now
  const kept = new Map();                        // address -> N, so the browser's Back finds things as they were left

  const seatName = (id) => nm(state.byId[id]);
  const askList = (rule) => state.follow.asks.filter((a) => a[0] === rule);
  const askHash = (a) => `#follow?seat=${a[1]}&rule=${a[0]}&n=${state.follow.asks.filter((b) => b[0] === a[0] && b[1] === a[1]).indexOf(a)}`;
  const nameHash = (seat, kind, k, from) => `#follow?${new URLSearchParams({ seat, [kind]: k, ...(from && { from }) })}`;
  const has = (rule, seat) => (state.follow?.asks || []).find((a) => a[0] === rule && (!seat || a[1] === seat));
  const go = (hash) => { kept.delete(hash); history.pushState(null, "", hash); open(); };

  // the same payee in other seats
  function twin(seat, k) {
    if (!state.twins) { state.twins = new Map(); state.follow.same.forEach((g) => g.seats.forEach(([s, , ks]) => ks.forEach((x) => state.twins.set(s + SEP + x, g)))); }
    const g = state.twins.get(seat + SEP + k);
    return g && { ...g, others: g.seats.filter((s) => s[0] !== seat) };
  }
  const groupName = (g) => (lang === "hi" && g.name_hi) || g.name;
  const basis = (g) => (g.corp ? t("fCorp")(g.spellings) : t("fVid"));

  // ---------------------------------------------------------- who connects to whom in a seat
  function near(d) {
    if (d.near) return d.near;
    const P = new Map(), A = new Map(), pair = new Map(), add = (m, k, v) => m.set(k, (m.get(k) || 0) + v);
    d.payments.forEach((p, i) => {
      if (!P.has(p.key)) P.set(p.key, { x: [], a: new Map(), v: 0 });
      if (!A.has(p.agencyKey)) A.set(p.agencyKey, { p: new Map(), v: 0, n: 0 });
      const q = P.get(p.key), o = A.get(p.agencyKey), k = p.agencyKey + SEP + p.key;
      q.x.push(i); q.v += p.amount; add(q.a, p.agencyKey, p.amount); o.v += p.amount; o.n++; add(o.p, p.key, p.amount);
      if (!pair.has(k)) pair.set(k, []);
      pair.get(k).push(i);
    });
    const big = (a, b) => d.payments[b].amount - d.payments[a].amount, top = (m) => [...m].sort((a, b) => b[1] - a[1]);
    P.forEach((q) => { q.x.sort(big); q.a = top(q.a); }); A.forEach((o) => (o.p = top(o.p))); pair.forEach((l) => l.sort(big));
    return (d.near = { P, A, pair, sum: total(d.payments, "amount"), max: Math.max(...d.payments.map((p) => p.amount), 1) });
  }

  // ---------------------------------------------------------- opening a question or a name
  function start(hash, q, d) {
    const seat = q.get("seat"), L = near(d);
    const o = { hash, seat, d, rule: null, flag: new Set(), p: new Set(), a: new Set(), x: new Set(), P: {}, A: {}, Q: {}, S: {}, sel: null, past: [], at: new Map(), why: t("fFollowing")(seatName(seat)) };
    const openNames = (ks) => { ks.forEach((k) => { o.p.add(k); o.P[k] = { a: PA, x: Math.ceil(PX / ks.length) }; }); o.sel = ["p", ks[0]]; };
    const ask = q.get("rule") && state.follow.asks.filter((a) => a[0] === q.get("rule") && a[1] === seat)[+q.get("n") || 0], f = ask && d.flags[ask[2]];
    if (f) {
      o.rule = ask[0]; o.ask = ask; o.why = null; o.flagged = f;
      const mine = (p) => p.vendor_name === f.ev.vendor, days = new Set((f.ev.days || []).map((x) => String(x.date).slice(0, 10))), works = new Set(f.ev.works || []);
      if (o.rule === "work_cost_outlier") { d.payments.forEach((p, i) => { if (p.work_id === f.entity_id) o.x.add(i); }); o.sel = ["x", [...o.x][0]]; }
      else {
        const hit = d.payments.map((p, i) => i).filter((i) => { const p = d.payments[i]; return mine(p) && (o.rule === "vendor_share" || (works.has(p.work_id) && days.has(String(p.paid_on).slice(0, 10)))); });
        if (o.rule === "same_day_cluster") o.flag = new Set(hit);
        openNames([...group(hit, (i) => d.payments[i].key, (i) => d.payments[i].amount)].sort((a, b) => b[1] - a[1]).slice(0, 3).map((x) => x[0]));
      }
    } else if (L.P.has(q.get("payee"))) {
      const k = q.get("payee"), from = q.get("from"), g = from && twin(seat, k);
      openNames(g ? g.seats.find((s) => s[0] === seat)[2].slice(0, 3) : [k]); o.sel = ["p", k]; o.p.add(k);
      if (g && state.byId[from]) { o.from = from; o.group = g; }
    } else if (L.A.has(q.get("agency"))) { const k = q.get("agency"); o.a.add(k); o.A[k] = AP; o.sel = ["a", k]; }
    else return null;
    // the agencies start opened, so other names paid on their works are there from the beginning
    new Set([...[...o.p].flatMap((k) => L.P.get(k).a.slice(0, 2).map((x) => x[0])), ...[...o.x].map((i) => d.payments[i].agencyKey)]).forEach((k) => (o.A[k] ||= 3));
    o.home = snap(o);
    return o;
  }
  const snap = (o) => JSON.stringify({ p: [...o.p], a: [...o.a], x: [...o.x], P: o.P, A: o.A, Q: o.Q, S: o.S, sel: o.sel });
  const restore = (j) => { const o = JSON.parse(j); ["p", "a", "x"].forEach((k) => (N[k] = new Set(o[k]))); ["P", "A", "Q", "S", "sel"].forEach((k) => (N[k] = o[k])); };
  const step = (fn) => { N.past.push(snap(N)); fn(); draw(); };
  function pick(kind, k) {
    step(() => {
      N.sel = [kind, k]; N[kind].add(k);
      if (kind === "p") N.P[k] ||= { a: PA, x: PX };
      if (kind === "a") N.A[k] ||= AP;
      if (kind === "x") N.d.payments.map((p, i) => i).filter((i) => N.d.payments[i].work_id === N.d.payments[k].work_id).slice(0, 12).forEach((i) => N.x.add(i));
    });
  }
  const jump = (seat, k) => { const g = twin(N.seat, k), to = g.seats.find((s) => s[0] === seat); go(nameHash(seat, "payee", to[2][0], N.seat)); };

  async function open() {
    const me = ++turn, box = $("#f-net");
    controls(null);
    const fail = (key) => { box.innerHTML = `<p class="pad">${t(key)}</p>`; $("#f-side").innerHTML = ""; $("#f-why").textContent = ""; };
    if (!state.follow) {
      box.innerHTML = `<p class="pad">${t("loading")}</p>`;
      try { state.follow = await fetch("data/follow.json").then((r) => { if (!r.ok) throw r.status; return r.json(); }); } catch (e) { return fail("loadFailed"); }
      if (me !== turn) return;
    }
    let hash = location.hash, q = new URLSearchParams(hash.split("?")[1] || "");
    if (!q.get("seat")) {                          // no question chosen yet: the first of its kind, or the page's first example
      const a = q.get("rule") ? has(q.get("rule")) : has("vendor_share", "MP-PC-10") || state.follow.asks[0];
      if (!a) { controls(null); return fail("askNone"); }
      hash = askHash(a); q = new URLSearchParams(hash.split("?")[1]);
      history.replaceState(null, "", hash);
    }
    const seat = q.get("seat");
    if (state.byId[seat]?.kind !== "PC") return fail("noWorks");
    let d = state.seatCache[seat];
    if (!d) {
      box.innerHTML = `<p class="pad">${t("loading")}</p>`; $("#f-side").innerHTML = ""; $("#f-why").textContent = "";
      try { d = await loadSeat(seat); } catch (e) { if (me === turn) fail("loadFailed"); return; }
    }
    if (me !== turn || state.page !== "follow") return;
    X.seat = d; X.pcId = seat;
    N = kept.get(hash) || start(hash, q, d);
    if (!N) { controls(seat); return fail("fGone"); }
    kept.set(hash, N);
    controls(seat); draw();
  }

  // ---------------------------------------------------------- the controls above the picture
  function controls(seat) {
    const F = state.follow, rule = seat && N ? N.rule : null;
    $("#f-kinds").innerHTML = F ? RULES.filter((r) => askList(r).length).map((r) => `<button type="button" data-r="${r}" aria-pressed="${r === rule}">${t("fKind")[r]} (${num(askList(r).length)})</button>`).join("") : "";
    $("#f-kinds").querySelectorAll("button").forEach((b) => b.addEventListener("click", () => go(askHash(askList(b.dataset.r)[0]))));
    const list = F ? askList(rule || "vendor_share") : [], sel = $("#f-case");
    sel.innerHTML = (rule ? "" : `<option value="">${seat ? esc(t("fPickFrom")(seatName(seat))) : ""}</option>`) + list.map((a, i) => `<option value="${i}">${esc(seatName(a[1]))}: ${esc(short(a[4] || t("work"), 44))}, ${t("fSize")[a[0]](a[0] === "vendor_share" ? pct(a[3]) : num(a[3]))}</option>`).join("");
    if (rule) sel.value = list.indexOf(N.ask);
    sel.onchange = () => { if (sel.value !== "") go(askHash(list[+sel.value])); };
    $("#f-next").disabled = !list.length;
    $("#f-next").onclick = () => go(askHash(list[(rule ? list.indexOf(N.ask) + 1 : 0) % list.length]));
    // start from any name
    const ss = $("#f-seat"), inp = $("#f-name"), out = $("#f-names");
    ss.innerHTML = state.cons.filter((c) => c.kind === "PC").map((c) => [nm(c), c.id]).sort((a, b) => a[0].localeCompare(b[0], lang)).map(([n, id]) => `<option value="${id}">${esc(n)}</option>`).join("");
    if (seat) ss.value = seat;
    inp.value = ""; out.innerHTML = "";
    const find = async () => {
      const w = inp.value.trim().toLowerCase(), id = ss.value;
      if (w.length < 2) { out.innerHTML = ""; return; }
      let d; try { d = await loadSeat(id); } catch (e) { out.innerHTML = `<p class="muted">${t("loadFailed")}</p>`; return; }
      if (w !== inp.value.trim().toLowerCase() || id !== ss.value) return;
      const L = near(d), hit = (s) => w.split(/\s+/).every((x) => s.toLowerCase().includes(x));
      const rows = [...[...L.P].filter(([k]) => k !== "small").map(([k, o]) => ["payee", k, d.payees.get(k).name, o.v]), ...[...L.A].map(([k, o]) => ["agency", k, k, o.v])].filter((r) => hit(r[2])).sort((a, b) => b[3] - a[3]).slice(0, 8);
      out.innerHTML = rows.length ? rows.map((r, i) => `<button type="button" data-i="${i}"><strong>${esc(r[2])}</strong> <span class="muted">${t(r[0] === "payee" ? "payee" : "agency")}</span><span class="r">${amt(r[3])}</span></button>`).join("") : `<p class="muted">${t("fNoName")}</p>`;
      out.querySelectorAll("button").forEach((b) => b.addEventListener("click", () => { const r = rows[+b.dataset.i]; $("#f-any").open = false; go(nameHash(id, r[0], r[1])); }));
    };
    inp.oninput = find; ss.onchange = find;
  }

  // ---------------------------------------------------------- what is on screen, worked out from what has been opened
  function seen() {
    const { d } = N, L = near(d), pay = d.payments, p = new Set([...N.p, ...Object.keys(N.P)]), a = new Set([...N.a, ...Object.keys(N.A)]), x = new Set(N.x), more = [], far = [];
    const flaggedFirst = (l) => [...l.filter((i) => N.flag.has(i)), ...l.filter((i) => !N.flag.has(i))];
    Object.entries(N.P).forEach(([k, o]) => { L.P.get(k).a.slice(0, o.a).forEach((q) => a.add(q[0])); flaggedFirst(L.P.get(k).x).slice(0, o.x).forEach((i) => x.add(i)); });
    Object.entries(N.Q).forEach(([k, n]) => flaggedFirst(L.pair.get(k)).filter((i) => !x.has(i)).slice(0, n).forEach((i) => x.add(i)));
    x.forEach((i) => { a.add(pay[i].agencyKey); p.add(pay[i].key); });               // a payment always brings both of its ends
    Object.entries(N.A).forEach(([k, n]) => L.A.get(k).p.slice(0, n).forEach((q) => p.add(q[0])));
    const hidP = (k) => [L.P.get(k).x.filter((i) => !x.has(i)).length, L.P.get(k).a.filter((q) => !a.has(q[0])).length], hidA = (k) => L.A.get(k).p.filter((q) => !p.has(q[0])).length;
    Object.keys(N.P).forEach((k) => {
      L.P.get(k).a.forEach(([ag]) => { if (!a.has(ag)) return; const n = L.pair.get(ag + SEP + k).filter((i) => !x.has(i)).length; if (n) more.push({ id: `x${ag}${SEP}${k}`, what: "x", at: "p" + k, a: ag, k, n }); });
      const n = hidP(k)[1], g = twin(N.seat, k);
      if (n) more.push({ id: "a" + k, what: "a", at: "p" + k, k, n });
      if (g) { const c = N.S[k] || 0; g.others.slice(0, c).forEach((s) => far.push({ k, seat: s[0], v: s[1] })); if (g.others.length > c) more.push({ id: "s" + k, what: "s", at: "p" + k, k, n: g.others.length - c }); }
    });
    Object.keys(N.A).forEach((k) => { const n = hidA(k); if (n) more.push({ id: "p" + k, what: "p", at: "a" + k, k, n }); });
    return { L, p, a, x, more, far, hidP, hidA };
  }

  // ---------------------------------------------------------- the picture
  function draw() {
    const box = $("#f-net"), W = box.clientWidth;
    if (!W || !N) return;
    const { d } = N, pay = d.payments, V = seen(), L = V.L, small = W < 520, nodes = [];
    const H = Math.min(small ? 900 : 860, (small ? 460 : 600) + Math.max(0, V.p.size + V.a.size - 7) * (small ? 34 : 16));
    V.p.forEach((k) => { const v = L.P.get(k).v; nodes.push({ key: "p" + k, t: "p", k, r: 13 + 22 * Math.sqrt(v / L.sum), name: payeeName(k), v, hide: N.P[k] ? 0 : V.hidP(k)[0] + V.hidP(k)[1] }); });
    V.a.forEach((k) => { const v = L.A.get(k).v; nodes.push({ key: "a" + k, t: "a", k, r: 10 + 13 * Math.sqrt(v / L.sum), name: k, v, hide: N.A[k] ? 0 : V.hidA(k) }); });
    V.x.forEach((i) => nodes.push({ key: "x" + i, t: "x", k: i, r: 5 + 9 * Math.sqrt(pay[i].amount / L.max), v: pay[i].amount }));
    V.more.forEach((m) => nodes.push({ key: "m" + m.id, t: "m", m, r: m.what === "s" ? 27 : m.n > 999 ? 25 : m.n > 99 ? 20 : 17 }));
    V.far.forEach((s) => { const name = seatName(s.seat); nodes.push({ key: `s${s.k}${SEP}${s.seat}`, t: "s", k: s.k, seat: s.seat, v: s.v, name, r: 15, hw: name.length * 4.3 + 13 }); });
    const by = new Map(nodes.map((o) => [o.key, o])), E = [], F = [], mids = [], big = (o) => o.t === "p" || o.t === "a", leaf = (o) => o.t === "x" || (o.t === "m" && o.m.what === "x");
    // lines: agency to payment to name. One thick line where the payments between two are not opened yet
    V.p.forEach((k) => L.P.get(k).a.forEach(([ag, v]) => {
      if (!V.a.has(ag)) return;
      const P = by.get("p" + k), A = by.get("a" + ag), ls = L.pair.get(ag + SEP + k).filter((i) => V.x.has(i)).map((i) => by.get("x" + i)), m = by.get(`mx${ag}${SEP}${k}`);
      if (m) ls.push(m);
      if (!ls.length) { E.push({ source: P, target: A, w: 1.5 + 5 * Math.sqrt(v / L.sum) }); F.push({ source: P, target: A, far: small ? 70 : 104 }); return; }
      const wide = Math.max(...ls.map((o) => o.r)) * 2 + 6, row = ls.length > 18 ? Math.ceil(Math.sqrt(ls.length * 2.2)) : ls.length > 7 ? Math.ceil(ls.length / 2) : ls.length, col = Math.ceil(ls.length / row);
      const h = { key: `v${ag}${SEP}${k}`, t: "v", A, P, ls, wide, row, col, r: (Math.max(row, col) * wide) / 2 };
      mids.push(h);
      ls.forEach((o) => E.push({ source: A, target: o, w: 1.3, leaf: o.key }, { source: o, target: P, w: 1.3, leaf: o.key }));
      [A, P].forEach((z) => F.push({ source: z, target: h, far: (small ? 26 : 44) + (col * wide) / 2 - h.r }));
    }));
    V.far.forEach((s) => { const e = { source: by.get("p" + s.k), target: by.get(`s${s.k}${SEP}${s.seat}`), w: 2, dash: true }; E.push(e); F.push({ source: e.source, target: e.target, far: small ? 46 : 62 }); });
    V.more.filter((m) => m.what !== "x").forEach((m) => { const e = { source: by.get(m.at), target: by.get("m" + m.id), w: 1.2, dash: m.what === "s" }; E.push(e); F.push({ source: e.source, target: e.target, far: 34 }); });
    // start from where things were, new things from what brought them in
    const old = N.at, sk = N.sel ? N.sel[0] + N.sel[1] : "", from = old.get(sk);
    const parent = (o) => (o.t === "x" ? old.get("p" + pay[o.k].key) : o.t === "m" ? old.get(o.m.at) : o.t === "s" ? old.get("p" + o.k) : from);
    nodes.forEach((o, i) => { const z = old.get(o.key), b = z || parent(o); if (b) { o.x = b.wx + (z ? 0 : Math.cos(i * 2.4) * 24); o.y = b.wy + (z ? 0 : Math.sin(i * 2.4) * 24); } });
    mids.forEach((h, i) => { const b = old.get(h.key); if (b) { h.x = b.wx; h.y = b.wy; } else if (h.A.x != null && h.P.x != null) { h.x = (h.A.x + h.P.x) / 2 + Math.cos(i * 2.4) * 8; h.y = (h.A.y + h.P.y) / 2 + Math.sin(i * 2.4) * 8; } });
    d3.forceSimulation([...nodes.filter((o) => !leaf(o)), ...mids]).stop().alpha(old.size ? .7 : 1)
      .force("link", d3.forceLink(F).distance((e) => e.far + e.source.r + e.target.r).strength(.6))
      .force("charge", d3.forceManyBody().strength((o) => (big(o) ? -620 : o.t === "v" ? -160 - o.r * 3 : -90)))
      .force("x", d3.forceX(0).strength(small ? .11 : .06)).force("y", d3.forceY(0).strength(small ? .06 : .09))
      .force("hit", d3.forceCollide((o) => (big(o) ? o.r + (small ? 50 : 56) : o.t === "v" ? o.r + 5 : o.t === "s" ? o.hw + 4 : o.r + 6)).iterations(3)).tick(old.size ? 220 : 320);
    // payments stand in rows across the line between their two ends
    mids.forEach((h) => {
      let ux = h.P.x - h.A.x, uy = h.P.y - h.A.y;
      const l = Math.hypot(ux, uy) || 1;
      ux /= l; uy /= l;
      h.ls.forEach((o, i) => {
        const c = Math.floor(i / h.row), m = Math.min(h.row, h.ls.length - c * h.row), s = ((i % h.row) - (m - 1) / 2 + (h.col > 1 && c % 2 && m === h.row ? .5 : 0)) * h.wide, q = (c - (h.col - 1) / 2) * h.wide;
        o.x = h.x - uy * s + ux * q; o.y = h.y + ux * s + uy * q;
      });
    });
    // fit to the frame using the real size of the names, which do not shrink with the drawing
    const top = 58, size = (k) => Math.max(.55, Math.min(1.35, k));
    const frameOf = (k) => { const z = size(k), h = nodes.map((o) => [o.x * k, o.y * k, o.r * z, big(o) ? Math.max(o.r * z, small ? 66 : 98) : o.t === "s" ? o.hw + 3 : o.r * z + 3, big(o) ? 54 : o.t === "s" ? 20 : 4]);
      return [Math.min(...h.map((q) => q[0] - q[3])), Math.max(...h.map((q) => q[0] + q[3])), Math.min(...h.map((q) => q[1] - q[2] - 14)), Math.max(...h.map((q) => q[1] + q[2] + q[4]))]; };
    let k = 1.5, B = frameOf(k);
    while (k > .2 && (B[1] - B[0] > W - 10 || B[3] - B[2] > H - top - 8)) { k -= .02; B = frameOf(k); }
    const z = size(k), now = new Map();
    nodes.forEach((o) => {
      o.sx = W / 2 + o.x * k - (B[0] + B[1]) / 2; o.sy = top + (H - top) / 2 + o.y * k - (B[2] + B[3]) / 2; o.R = o.r * z;
      const b = old.get(o.key) || parent(o);
      o.x0 = b ? b.sx : W / 2; o.y0 = b ? b.sy : H / 2;
      now.set(o.key, { wx: o.x, wy: o.y, sx: o.sx, sy: o.sy });
    });
    mids.forEach((h) => now.set(h.key, { wx: h.x, wy: h.y }));
    N.at = now;

    // names on two lines, so two divisions of one department can be told apart
    const lines = (s) => { const m = small ? 16 : 24, l = ["", ""]; let i = 0;
      for (const w of s.split(" ")) { if (l[i] && `${l[i]} ${w}`.length > m) { if (i) { l[1] = `${l[1].slice(0, m - 1)}…`; break; } i = 1; } l[i] += (l[i] ? " " : "") + w; }
      return l.map((q) => (q.length > m ? `${q.slice(0, m - 1)}…` : q)); };
    const tipOf = (o) => (o.t === "s" ? [o.name, amt(o.v), t("fGoThere")] : o.t === "m" ? [t("fShowMore")[o.m.what](num(o.m.n))] : o.t === "x" ? [amt(o.v), day(pay[o.k].paid_on), short(d.byId.get(pay[o.k].work_id)?.title || "", 80)] : [o.name, amt(o.v), o.hide ? t("fStillHidden")(num(o.hide)) : ""]).filter(Boolean);
    const shape = (o) => (o.t === "p" ? `<circle class="shape ring" r="${f1(o.R)}"/>` : o.t === "a" ? `<rect class="shape ag" x="${f1(-o.R)}" y="${f1(-o.R)}" width="${f1(2 * o.R)}" height="${f1(2 * o.R)}" rx="4"/>`
      : o.t === "x" ? `<circle r="13" fill="transparent"/><circle class="shape" r="${f1(o.R)}" style="fill:${d.byId.get(pay[o.k].work_id)?.stage === "done" ? PART[0] : PART[1]}"/>`
      : o.t === "s" ? `<rect class="shape far" x="${f1(-o.hw)}" y="-15" width="${f1(2 * o.hw)}" height="30" rx="15"/><text class="plain" y="5">${esc(o.name)}</text><text class="dim" y="30">${amt(o.v)}</text>`
      : `<circle class="bubble" r="${f1(o.r * Math.max(.9, Math.min(1.1, z)))}"/>${o.m.what === "s" ? `<text class="plus" y="-1">+${num(o.m.n)}</text><text class="plus" y="13">${t("fSeats")(o.m.n)}</text>` : `<text class="plus" y="5">+${num(o.m.n)}</text>`}`);
    const label = (o) => { const l = lines(o.name); return `<text class="name" y="${f1(o.R + 16)}">${esc(l[0])}${l[1] ? `<tspan x="0" dy="15">${esc(l[1])}</tspan>` : ""}</text><text class="dim" y="${f1(o.R + (l[1] ? 47 : 32))}">${amt(o.v)}</text>`; };
    const layer = { x: 0, m: 1, s: 1, a: 2, p: 3 }, held = document.activeElement?.closest?.("#f-net [data-key]")?.dataset.key;
    nodes.sort((a, b) => layer[a.t] - layer[b.t]);
    box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" height="${H}" role="group" aria-label="${esc(t("fPicture")(num(V.p.size), num(V.a.size), num(V.x.size)))}"><g>${E.map((e) => `<line class="e${e.dash ? " dash" : ""}${e.source.key === sk || e.target.key === sk ? " on" : ""}" stroke-width="${f1(e.w)}"${e.leaf ? ` data-leaf="${esc(e.leaf)}"` : ""}/>`).join("")}</g>
      ${nodes.map((o) => `<g class="fn${o.key === sk ? " sel" : ""}" data-t="${o.t}" data-key="${esc(o.key)}" tabindex="0" role="button" aria-label="${esc(tipOf(o).join(", "))}">${shape(o)}${big(o) ? label(o) : ""}${o.t === "x" && N.rule === "work_cost_outlier" && N.x.has(o.k) && V.x.size < 4 ? `<text class="name" y="${f1(-o.R - 8)}">${amt(o.v)}</text>` : ""}${o.hide ? `<g class="badge" transform="translate(${f1(o.R * .75 + 4)},${f1(-o.R * .75 - 4)})"><circle r="${o.hide > 99 ? 16 : 12}"/><text y="4.5">${o.hide > 999 ? "999+" : o.hide}</text></g>` : ""}</g>`).join("")}</svg>`;
    const gs = [...box.querySelectorAll(".fn")], ls = [...box.querySelectorAll(".e")];
    const put = (q) => {
      nodes.forEach((o, i) => { o.cx = o.x0 + (o.sx - o.x0) * q; o.cy = o.y0 + (o.sy - o.y0) * q; gs[i].setAttribute("transform", `translate(${f1(o.cx)},${f1(o.cy)})`); });
      E.forEach((e, i) => { ls[i].setAttribute("x1", e.source.cx); ls[i].setAttribute("y1", e.source.cy); ls[i].setAttribute("x2", e.target.cx); ls[i].setAttribute("y2", e.target.cy); });
    };
    cancelAnimationFrame(frame);
    if (still()) put(1); else {
      const t0 = performance.now(), move = (ms) => { const q = Math.min(1, Math.max(0, (ms - t0) / 550)); put(1 - (1 - q) ** 3); if (q < 1) frame = requestAnimationFrame(move); };
      put(0); frame = requestAnimationFrame(move);
    }
    gs.forEach((g, i) => { const o = nodes[i];
      hover(g, () => { const [a, ...b] = tipOf(o); return `<strong>${esc(a)}</strong>${b.map((s) => `<br>${esc(s)}`).join("")}`; });
      act(g, () => { $("#tooltip").hidden = true;
        if (o.t === "s") return jump(o.seat, o.k);
        if (o.t !== "m") return pick(o.t, o.k);
        const m = o.m, id = m.a + SEP + m.k;
        step(() => { if (m.what === "s") N.S[m.k] = (N.S[m.k] || 0) + 5; else if (m.what === "p") N.A[m.k] += AP; else if (m.what === "a") N.P[m.k].a += AP; else N.Q[id] = (N.Q[id] || 0) + 12; }); }); });
    if (held) gs.find((g) => g.dataset.key === held)?.focus({ preventScroll: true });
    $("#f-back").disabled = !N.past.length && !N.from; $("#f-reset").disabled = !N.past.length;
    $("#f-back").onclick = () => { if (N.past.length) { restore(N.past.pop()); draw(); } else if (N.from) history.back(); };
    $("#f-reset").onclick = () => { restore(N.home); N.past = []; N.at = new Map(); draw(); };
    side(V);
  }

  // ---------------------------------------------------------- the words beside the picture
  function side(V) {
    const { d } = N, L = V.L, box = $("#f-side"), [kind, k] = N.sel;
    const f = N.flagged;
    $("#f-why").textContent = f ? (lang === "hi" && f.explanation_hi) || f.explanation : N.from ? `${t("fFollowed")(groupName(N.group), seatName(N.from), seatName(N.seat))} ${basis(N.group)}` : t("fFollowing")(seatName(N.seat));
    $("#f-note").hidden = !f;
    $("#f-reply").innerHTML = f ? `<a href="${replyHref(f)}">${t("replyLink")}</a>` : "";
    const row = (i) => { const p = d.payments[i], w = d.byId.get(p.work_id); return `<button type="button" class="prow" data-x="${i}"><i class="key ${w?.stage === "done" ? "done" : "open"}"></i><span>${esc(w?.title || "")}<small>${day(p.paid_on)}</small></span><strong>${amt(p.amount)}</strong></button>`; };
    const hide = (on) => (on ? `<p><button type="button" class="btn" id="f-hide">${t("fHide")}</button></p>` : "");
    if (kind === "x") {
      const p = d.payments[k], w = d.byId.get(p.work_id), rest = d.payments.map((q, i) => i).filter((i) => d.payments[i].work_id === p.work_id && i !== k), paid = total(w.pays, "amount");
      box.innerHTML = `<h3 class="h-side">${t("fOne")}</h3><ol class="path"><li class="ag"><small>${t("agency")}</small><button type="button" class="linkish" data-a="${esc(p.agencyKey)}">${esc(p.agencyKey)}</button></li>
        <li class="${w.stage === "done" ? "done" : "open"}"><strong class="big">${amt(p.amount)}</strong><small>${t("fPaidOn")(day(p.paid_on))}</small></li>
        <li class="ring"><small>${t("colPayee")}</small><button type="button" class="linkish" data-p="${esc(p.key)}">${esc(payeeName(p.key))}</button></li></ol>
        <div class="facts"><p><strong>${esc(w.title)}</strong></p><p class="muted">${esc(typeLabel(w.type))}${w.place ? ` · ${esc(placeName(w))}` : ""}</p><p>${t("stages")[w.stage]}</p>${w.sanctioned_amount ? `<p>${t("fOfApproved")(amt(paid), amt(w.sanctioned_amount))}</p>` : ""}
        <p><a href="#${N.seat}?${esc(new URLSearchParams({ tab: "money", work: w.id }))}">${t("seeWork")}</a></p></div>${rest.length ? `<h4>${t("fRest")}</h4>${rest.map(row).join("")}` : ""}`;
    } else if (kind === "p") {
      const o = L.P.get(k), g = twin(N.seat, k);
      box.innerHTML = `<h3 class="h-side">${esc(payeeName(k))}</h3><p class="muted">${t("fReceived")(amt(o.v), num(o.x.length), pct(o.v / L.sum), seatName(N.seat))} ${t("fAgencies")(o.a.length)}</p>
        ${g ? `<div class="facts"><p><strong>${t("fAlso")(g.others.length)}</strong></p><p class="note">${basis(g)}</p><p class="seatrow">${g.others.slice(0, 8).map((s) => `<button type="button" data-seat="${s[0]}">${esc(seatName(s[0]))} <span class="muted">${amt(s[1])}</span></button>`).join("")}</p></div>` : ""}
        ${hide(N.P[k])}<h4>${t("fLargest")}</h4>${o.x.slice(0, 6).map(row).join("")}<p><a href="#${N.seat}?${esc(new URLSearchParams({ payee: k, tab: "money" }))}">${t("allPayee")}</a></p>`;
    } else {
      const o = L.A.get(k);
      box.innerHTML = `<h3 class="h-side">${esc(k)}</h3><p class="muted">${t("fCarried")(amt(o.v), num(o.n))}</p>${hide(N.A[k])}<h4>${t("fOnWorks")}</h4>${o.p.slice(0, 8).map(([q, v]) => `<button type="button" class="pbar" data-p="${esc(q)}"><span class="n">${esc(payeeName(q))}</span><strong>${amt(v)}</strong><span class="tr"><i class="plain" style="width:${((100 * v) / o.p[0][1]).toFixed(1)}%"></i></span></button>`).join("")}`;
    }
    box.querySelectorAll("[data-x]").forEach((b) => b.addEventListener("click", () => pick("x", +b.dataset.x)));
    box.querySelectorAll("[data-p]").forEach((b) => b.addEventListener("click", () => pick("p", b.dataset.p)));
    box.querySelectorAll("[data-a]").forEach((b) => b.addEventListener("click", () => pick("a", b.dataset.a)));
    box.querySelectorAll("[data-seat]").forEach((b) => b.addEventListener("click", () => jump(b.dataset.seat, k)));
    $("#f-hide")?.addEventListener("click", () => step(() => {
      N[kind].add(k);
      if (kind === "a") { delete N.A[k]; return; }
      delete N.P[k]; delete N.S[k];
      N.x.forEach((i) => { if (d.payments[i].key === k) N.x.delete(i); });
      Object.keys(N.Q).forEach((q) => { if (q.endsWith(SEP + k)) delete N.Q[q]; });
    }));
  }
  return { open, has, nameHash, askHash, RULES };
})();
const renderFollow = () => Follow.open();
