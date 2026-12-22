// Jan Hisab Follow payments: a trail that starts with one name and its payments and grows one step at a time.
//   a name -> its payments -> who carried out that work -> others paid on its works -> their payments -> ...
//   a name -> other seats where it is also paid -> its payments there -> ...
// Each step is a column added after the last one; what is already on screen never moves. On phones the steps stack
// and each one folds to what was picked. Picking something again closes everything after it.
// Links: #follow, #follow?seat=MP-PC-10&payee=4212, or name=... or work=... in place of payee.
"use strict";

const Follow = (() => {
  const FIRST = 7, MORE = 15;
  let T = [], opened = "", turn = 0;              // T: the steps on screen; opened: the address they started from

  const seatName = (id) => nm(state.byId[id]);
  const href = (seat, kind, k) => `#follow?${new URLSearchParams({ seat, [kind]: k })}`;
  // where a published question leads: to the name, or the work, it is about
  function flagHref(f) {
    const seat = f.ev.constituency_id;
    return f.rule === "vendor_share" || f.rule === "same_day_cluster" ? href(seat, "name", f.ev.vendor) : f.rule === "work_cost_outlier" ? href(seat, "work", f.entity_id) : "";
  }

  // ---------------------------------------------------------- the records behind each step
  function near(d) {
    if (d.near) return d.near;
    const P = new Map(), A = new Map();
    d.payments.forEach((p, i) => {
      if (!P.has(p.key)) P.set(p.key, { x: [], v: 0 });
      if (!A.has(p.agencyKey)) A.set(p.agencyKey, { p: new Map(), v: 0, n: 0 });
      const q = P.get(p.key), a = A.get(p.agencyKey);
      q.x.push(i); q.v += p.amount; a.v += p.amount; a.n++; const o = a.p.get(p.key) || { v: 0, n: 0 };
      o.v += p.amount; o.n++; a.p.set(p.key, o);
    });
    P.forEach((q) => q.x.sort((a, b) => d.payments[b].amount - d.payments[a].amount));
    return (d.near = { P, A, max: Math.max(1, ...d.payments.map((p) => p.amount)) });
  }
  // the same payee in other seats: one vendor id in the record, or one state corporation by our reading of the names
  function elsewhere(seat, k) {
    const N = state.net, me = N?.payees[k];
    if (!me) return null;
    const by = new Map(), names = new Set();
    N.links.forEach(([p, s, v]) => {
      if (p !== k && !(me.corp && N.payees[p].corp === me.corp)) return;
      names.add(tidy(N.payees[p].name));
      if (s !== seat) { const o = by.get(s) || { v: 0, ks: [] }; o.v += v; o.ks.push([p, v]); by.set(s, o); }
    });
    if (!by.size) return null;
    return { corp: me.corp, spellings: names.size, seats: [...by].map(([s, o]) => ({ seat: s, v: o.v, ks: o.ks.sort((a, b) => b[1] - a[1]).map((x) => x[0]) })).sort((a, b) => b.v - a.v) };
  }
  const data = (seat) => state.seatCache[seat];
  const nameOf = (seat, k) => (k === "small" ? t("small") : data(seat).payees.get(k)?.name || k);

  // ---------------------------------------------------------- what comes after an item
  const paysOf = (seat, k) => {
    const L = near(data(seat)), far = elsewhere(seat, k);
    return { head: t("fcPays"), seat, items: [...(far ? [{ t: "also", seat, k, far }] : []), ...L.P.get(k).x.map((i) => ({ t: "x", seat, i, k }))], keep: far ? 1 : 0 };
  };
  async function after(it) {
    if (it.t === "p") return paysOf(it.seat, it.k);
    const d = data(it.seat);
    if (it.t === "x") return { head: t("fcWork"), seat: it.seat, items: [{ t: "a", seat: it.seat, k: d.payments[it.i].agencyKey, from: it.k }], work: d.byId.get(d.payments[it.i].work_id) };
    if (it.t === "a") {
      const others = [...near(d).A.get(it.k).p].filter(([k]) => k !== it.from).sort((a, b) => b[1].v - a[1].v).map(([k, o]) => ({ t: "p", seat: it.seat, k, v: o.v, n: o.n }));      // what it got on this agency's works
      if (others.length) return { head: t("fcOthers"), seat: it.seat, items: others };
      const far = elsewhere(it.seat, it.from);
      return { head: t("fcOthers"), seat: it.seat, note: t("fEnd")(nameOf(it.seat, it.from), seatName(it.seat)), items: far ? [{ t: "also", seat: it.seat, k: it.from, far }] : [] };
    }
    if (it.t === "also") return { head: t("fcSeats"), seat: it.seat, note: it.far.corp ? t("fCorp")(it.far.spellings) : t("fVid"), items: it.far.seats.map((s) => ({ t: "s", seat: s.seat, v: s.v, ks: s.ks })) };
    const there = await loadSeat(it.seat), P = near(there).P;                      // another seat: the same name there
    const ks = it.ks.filter((k) => P.has(k));
    return ks.length === 1 ? { ...paysOf(it.seat, ks[0]), head: t("fcIn")(seatName(it.seat)) } : { head: t("fcIn")(seatName(it.seat)), seat: it.seat, items: ks.map((k) => ({ t: "p", seat: it.seat, k })) };
  }

  // ---------------------------------------------------------- drawing one step
  function face(it) {
    const d = data(it.seat);
    if (it.t === "x") {
      const p = d.payments[it.i], w = d.byId.get(p.work_id), r = Math.round(10 + 14 * Math.sqrt(p.amount / near(d).max));
      return `<i class="ic dot ${w.stage === "done" ? "done" : "open"}" style="width:${r}px;height:${r}px"></i><span class="what"><span class="two">${esc(w.title)}</span><small>${day(p.paid_on)}</small></span><strong>${amt(p.amount)}</strong>`;
    }
    if (it.t === "p") { const o = near(d).P.get(it.k); return `<i class="ic ring"></i><span class="what"><b>${esc(nameOf(it.seat, it.k))}</b><small>${t("fnPays")(num(it.n ?? o.x.length))}</small></span><strong>${amt(it.v ?? o.v)}</strong>`; }
    if (it.t === "a") { const o = near(d).A.get(it.k); return `<i class="ic sq"></i><span class="what"><b>${esc(it.k)}</b><small>${t("fnPays")(num(o.n))}</small></span><strong>${amt(o.v)}</strong>`; }
    if (it.t === "also") return `<i class="ic hop"></i><span class="what"><b>${t("fAlso")(it.far.seats.length)}</b></span>`;
    return `<i class="ic hop"></i><span class="what"><b>${esc(seatName(it.seat))}</b></span><strong>${amt(it.v)}</strong>`;
  }
  function column(s, n) {
    const el = document.createElement("section");
    el.className = "tcol"; el.dataset.n = n;
    const about = s.work && `<div class="facts"><p><strong>${t("fAbout")}</strong></p><p>${esc(s.work.title)}</p><p class="muted">${esc(typeLabel(s.work.type))}</p><p>${t("stages")[s.work.stage]}</p>${s.work.sanctioned_amount ? `<p>${t("fOfApproved")(amt(total(s.work.pays, "amount")), amt(s.work.sanctioned_amount))}</p>` : ""}<p><a href="#${s.seat}?${esc(new URLSearchParams({ tab: "money", work: s.work.id }))}">${t("seeWork")}</a></p></div>`;
    el.innerHTML = `<h3>${esc(s.head)}</h3>${s.note ? `<p class="note">${esc(s.note)}</p>` : ""}<div class="titems"></div>${about || ""}`;
    fill(el, s, n);
    return (s.el = el);
  }
  function fill(el, s, n) {
    const box = el.querySelector(".titems"), upto = s.shown || FIRST + (s.keep || 0);
    for (let i = box.querySelectorAll(".tit").length; i < Math.min(upto, s.items.length); i++) {
      const b = document.createElement("button");
      b.type = "button"; b.className = `tit t-${s.items[i].t}`; b.innerHTML = face(s.items[i]); b.setAttribute("aria-expanded", "false");
      b.addEventListener("click", () => choose(n, i));
      box.append(b);
    }
    el.querySelector(".more-btn")?.remove();
    const left = s.items.length - upto;
    if (left > 0) {
      const m = document.createElement("button");
      m.type = "button"; m.className = "linkish more-btn"; m.textContent = t("fMore")(num(left));
      m.addEventListener("click", () => { s.shown = upto + MORE; fill(el, s, n); lines(); });
      box.after(m);
    }
  }

  // Pick item i of step n: everything after that step is replaced by what the item leads to
  async function choose(n, i, quiet) {
    const s = T[n], again = s.on === i, me = ++turn;
    T.splice(n + 1).forEach((x) => x.el.remove());
    s.on = again ? null : i;
    s.el.classList.toggle("picked", !again);
    s.el.querySelectorAll(".tit").forEach((b, j) => { b.classList.toggle("on", j === s.on); b.setAttribute("aria-expanded", String(j === s.on)); });
    $("#f-reset").disabled = T.length < 3 && T[1]?.on == null;
    lines();
    if (again) return;
    let next;
    try { next = await after(s.items[i]); } catch (e) { next = { head: "", note: t("loadFailed"), items: [], seat: s.seat }; }
    if (me !== turn || state.page !== "follow") return;
    T.push(next);
    const el = column(next, n + 1), wide = innerWidth > 820;
    $("#f-trail").append(el);
    if (wide) {                                    // level with what was picked, as far as the list allows
      const from = s.el.querySelectorAll(".tit")[i], first = el.querySelector(".titems"), gap = from.getBoundingClientRect().top - first.getBoundingClientRect().top;
      el.style.marginTop = `${Math.max(0, Math.round(gap - Math.max(0, first.offsetHeight - from.offsetHeight) / 2))}px`;
    }
    el.classList.add("fresh");
    $("#f-reset").disabled = T.length < 3 && T[1]?.on == null;
    lines();
    if (quiet) return;
    const how = still() ? "auto" : "smooth";
    if (wide) { const box = $("#f-scroll"); if (box.scrollWidth > box.clientWidth) box.scrollTo({ left: box.scrollWidth, behavior: how }); }
    else if (el.getBoundingClientRect().top > innerHeight * .55) s.el.scrollIntoView({ block: "start", behavior: how });      // only when the new step would be missed
  }

  // lines from what was picked to everything it leads to; the way taken so far stands out
  function lines() {
    const svg = $("#f-lines"), box = $("#f-trail");
    if (innerWidth <= 820) { svg.innerHTML = ""; return; }
    svg.setAttribute("width", box.scrollWidth); svg.setAttribute("height", box.scrollHeight);
    const o = box.getBoundingClientRect(), out = [];
    T.forEach((s, n) => {
      const to = T[n + 1];
      if (s.on == null || !to) return;
      const a = s.el.querySelectorAll(".tit")[s.on].getBoundingClientRect(), x0 = a.right - o.left, y0 = a.top + a.height / 2 - o.top;
      to.el.querySelectorAll(".tit").forEach((b, j) => {
        const r = b.getBoundingClientRect(), x1 = r.left - o.left, y1 = r.top + r.height / 2 - o.top, m = (x0 + x1) / 2;
        out.push([j === to.on, `<path class="${j === to.on ? "way" : ""}" d="M${f1(x0)},${f1(y0)}C${f1(m)},${f1(y0)} ${f1(m)},${f1(y1)} ${f1(x1)},${f1(y1)}"/>`]);
      });
    });
    svg.innerHTML = out.sort((a, b) => a[0] - b[0]).map((x) => x[1]).join("");
  }

  // ---------------------------------------------------------- opening the page
  function begin(seat, k) {
    T = [{ head: t("fcName"), seat, items: [{ t: "p", seat, k }] }];
    $("#f-trail").innerHTML = ""; $("#f-trail").append(column(T[0], 0));
    $("#f-scroll").scrollLeft = 0;
    return choose(0, 0, true);
  }
  function controls(seat, k) {
    const ss = $("#f-seat"), sn = $("#f-name"), d = data(seat);
    ss.innerHTML = state.cons.filter((c) => c.kind === "PC").map((c) => [nm(c), c.id]).sort((a, b) => a[0].localeCompare(b[0], lang)).map(([n, id]) => `<option value="${id}">${esc(n)}</option>`).join("");
    ss.value = seat;
    sn.innerHTML = d ? [...near(d).P].filter(([q]) => q !== "small").sort((a, b) => b[1].v - a[1].v).map(([q, o]) => `<option value="${esc(q)}">${esc(short(nameOf(seat, q), 60))} · ${amt(o.v)}</option>`).join("") : "";
    if (k) sn.value = k;
    const go = (h) => { history.pushState(null, "", h); open(); };
    ss.onchange = () => go(`#follow?seat=${ss.value}`);
    sn.onchange = () => go(href(ss.value, "payee", sn.value));
    $("#f-reset").onclick = () => begin(seat, k);
  }
  async function open() {
    const me = ++turn, address = location.hash + lang, q = new URLSearchParams(location.hash.split("?")[1] || "");
    const seat = state.byId[q.get("seat")]?.kind === "PC" ? q.get("seat") : "MP-PC-10", say = (m) => { $("#f-msg").textContent = m; $("#f-msg").hidden = !m; };
    if (address === opened && T.length && T.every((s) => s.el.isConnected)) return lines();      // a new window size: nothing else changes
    opened = ""; T = []; $("#f-trail").innerHTML = ""; $("#f-lines").innerHTML = "";
    if (!data(seat)) say(t("loading"));
    try {
      await Promise.all([loadSeat(seat), state.net || fetch("data/network.json").then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).then((n) => (state.net = n))]);
    } catch (e) { if (me === turn) { controls(seat); say(t("loadFailed")); } return; }
    if (me !== turn || state.page !== "follow") return;
    const d = data(seat), P = near(d).P, asked = q.get("payee") || q.get("name") || q.get("work");
    X.seat = d; X.pcId = seat;
    const biggest = (test) => [...group(d.payments.filter(test), (p) => p.key, (p) => p.amount)].sort((a, b) => b[1] - a[1])[0]?.[0];
    let k = P.has(q.get("payee")) ? q.get("payee") : q.get("name") ? biggest((p) => p.vendor_name === q.get("name")) : q.get("work") ? biggest((p) => p.work_id === q.get("work")) : null;
    say(asked && !k ? t(q.get("work") ? "fNoPay" : "fGone") : "");
    k ||= biggest((p) => p.key !== "small");
    controls(seat, k);
    if (!k) return say(t("noPays"));
    opened = address;
    await begin(seat, k);
    const w = q.get("work"), at = w && T[1] ? T[1].items.findIndex((it) => it.t === "x" && d.payments[it.i].work_id === w) : -1;
    if (at >= 0) {                                 // came for one work: its payment is already picked
      if (at >= FIRST) { T[1].shown = at + 1; fill(T[1].el, T[1], 1); }
      await choose(1, at, true);
    }
  }
  return { open, href, flagHref };
})();
const renderFollow = () => Follow.open();
