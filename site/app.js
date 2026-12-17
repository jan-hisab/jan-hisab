// Jan Hisab front end. No external libraries: plain SVG so the site is fast,
// works offline once loaded, and is easy for volunteers to read.
"use strict";

const T = {
  en: {
    tagline: "Where public money goes in Madhya Pradesh, constituency by constituency.",
    previewTitle: "Early preview.",
    previewBody: "Data is still being added. A flag on this site is a question that deserves an answer, never an accusation. Every figure links to its official source.",
    fundsTitle: "MP funds (MPLADS) in Madhya Pradesh",
    fundsIntro: "Each Member of Parliament can recommend ₹5 crore of local works a year. Madhya Pradesh has 29 Lok Sabha and 11 Rajya Sabha MPs.",
    showTable: "Show as table",
    mapTitle: "Find your constituency",
    lokSabha: "Lok Sabha (MP)", vidhanSabha: "Vidhan Sabha (MLA)",
    searchLabel: "Search constituency", searchPlaceholder: "Search by name or district…",
    mapSource: 'Boundaries: <a href="https://github.com/datameet/maps">DataMeet</a> (CC BY 2.5 IN / CC0). 2008 delimitation.',
    flagsTitle: "Needs an explanation",
    howTitle: "How we flag things",
    howIntro: "Simple rules anyone can check. Officials and vendors can send a reply, which we show beside the flag.",
    helpTitle: "Help bring the data out",
    help1: 'Download your MP\'s works list from the <a href="https://mplads.mospi.gov.in/">MPLADS eSAKSHI dashboard</a> and send it to us.',
    help2: "File an RTI with your district collectorate for MLA fund (Vidhayak Nidhi) works and payments.",
    help3: "Check a project on the ground and report whether it exists. <em>(coming soon)</em>",
    help4: "Code and data are open. Contribute on GitHub.",
    footer: 'Code: MIT licence. Government data reused under the <a href="https://data.gov.in/government-open-data-license-india">Government Open Data License – India</a>. Not affiliated with any government body or political party.',
    released: "Released / authorised", spent: "Spent", year: "Year",
    sanctioned: "Sanctioned", recommended: "Recommended",
    crore: "cr", partial: "part year, as on",
    lastFullYear: "Spent in", ofAuthorised: "of", authorised: "authorised",
    unspentLabel: "Not yet spent", unspentSub: "authorised but unspent, latest full year",
    fiveYear: "Spent over", fiveYearSub: "of funds released",
    source: "Source", generated: "Data updated",
    selectPrompt: "Click a constituency on the map, or search above.",
    reserved: "Reserved for", district: "District", lsSeat: "Lok Sabha seat", assemblySeats: "Assembly seats",
    noWorks: "No work-by-work data for this constituency yet. Constituency-level MPLADS and MLA fund records are being collected from the eSAKSHI portal and RTI replies.",
    works: "works", flagsHere: "flags",
    mpName: "MP", allocLimit: "MPLADS allocated limit", asOn: "as on", viaParent: "for the Lok Sabha seat",
    noFlags: "No flags yet. Flags will appear here as purchase records, tenders and works for Madhya Pradesh are loaded. Each will say exactly why it was raised and link to the source.",
    sev: { high: "High", medium: "Medium", info: "Note" },
    gen: "General", SC: "Scheduled Castes", ST: "Scheduled Tribes",
    rules: {
      price_outlier: "Price far above what other offices paid for the same item (for example a sofa bought for lakhs when others paid thousands).",
      single_bid: "A large contract awarded when only one bid was received.",
      short_bid_window: "A tender open for bids for only a few days, leaving little time to compete.",
      split_purchase: "Several orders just under an approval limit, same office, vendor and item, close together.",
      march_rush: "Large contracts awarded in March, the last month of the financial year.",
      vendor_concentration: "One vendor receiving most of an office's business.",
      unspent_funds: "Money released but mostly not spent.",
      stalled_work: "Works sanctioned long ago that are still not complete.",
      work_cost_outlier: "Works costing far more than similar works elsewhere.",
    },
  },
  hi: {
    tagline: "मध्य प्रदेश में जनता का पैसा कहाँ जा रहा है — हर निर्वाचन क्षेत्र का हिसाब।",
    previewTitle: "प्रारंभिक संस्करण।",
    previewBody: "डेटा अभी जोड़ा जा रहा है। इस साइट पर कोई भी फ़्लैग एक सवाल है जिसका जवाब मिलना चाहिए, आरोप नहीं। हर आँकड़ा अपने आधिकारिक स्रोत से जुड़ा है।",
    fundsTitle: "मध्य प्रदेश में सांसद निधि (MPLADS)",
    fundsIntro: "हर सांसद हर साल ₹5 करोड़ के स्थानीय कार्यों की सिफ़ारिश कर सकता है। मध्य प्रदेश में 29 लोकसभा और 11 राज्यसभा सांसद हैं।",
    showTable: "तालिका के रूप में देखें",
    mapTitle: "अपना निर्वाचन क्षेत्र खोजें",
    lokSabha: "लोकसभा (सांसद)", vidhanSabha: "विधानसभा (विधायक)",
    searchLabel: "निर्वाचन क्षेत्र खोजें", searchPlaceholder: "नाम या ज़िले से खोजें…",
    mapSource: 'सीमाएँ: <a href="https://github.com/datameet/maps">DataMeet</a> (CC BY 2.5 IN / CC0)। 2008 परिसीमन।',
    flagsTitle: "जिनका जवाब चाहिए",
    howTitle: "हम फ़्लैग कैसे लगाते हैं",
    howIntro: "सरल नियम जिन्हें कोई भी जाँच सकता है। अधिकारी और विक्रेता जवाब भेज सकते हैं, जो फ़्लैग के साथ दिखाया जाएगा।",
    helpTitle: "डेटा सामने लाने में मदद करें",
    help1: 'अपने सांसद के कार्यों की सूची <a href="https://mplads.mospi.gov.in/">MPLADS ई-साक्षी डैशबोर्ड</a> से डाउनलोड करके हमें भेजें।',
    help2: "विधायक निधि के कार्यों और भुगतानों के लिए अपने ज़िला कलेक्टर कार्यालय में RTI लगाएँ।",
    help3: "किसी परियोजना को ज़मीन पर जाकर देखें और बताएँ कि वह मौजूद है या नहीं। <em>(जल्द आ रहा है)</em>",
    help4: "कोड और डेटा खुले हैं। GitHub पर योगदान दें।",
    footer: 'कोड: MIT लाइसेंस। सरकारी डेटा <a href="https://data.gov.in/government-open-data-license-india">भारत सरकार मुक्त डेटा लाइसेंस</a> के तहत। किसी सरकारी संस्था या राजनीतिक दल से संबद्ध नहीं।',
    released: "जारी / अधिकृत", spent: "ख़र्च", year: "वर्ष",
    sanctioned: "स्वीकृत", recommended: "अनुशंसित",
    crore: "करोड़", partial: "आंशिक वर्ष,",
    lastFullYear: "ख़र्च", ofAuthorised: "में से", authorised: "अधिकृत",
    unspentLabel: "अभी तक ख़र्च नहीं", unspentSub: "अधिकृत पर ख़र्च नहीं, पिछला पूर्ण वर्ष",
    fiveYear: "ख़र्च", fiveYearSub: "जारी राशि का",
    source: "स्रोत", generated: "डेटा अद्यतन",
    selectPrompt: "नक़्शे पर किसी क्षेत्र पर क्लिक करें, या ऊपर खोजें।",
    reserved: "आरक्षित", district: "ज़िला", lsSeat: "लोकसभा सीट", assemblySeats: "विधानसभा सीटें",
    noWorks: "इस क्षेत्र के कार्यवार आँकड़े अभी उपलब्ध नहीं हैं। ई-साक्षी पोर्टल और RTI जवाबों से सांसद व विधायक निधि के रिकॉर्ड जुटाए जा रहे हैं।",
    works: "कार्य", flagsHere: "फ़्लैग",
    mpName: "सांसद", allocLimit: "सांसद निधि आवंटित सीमा", asOn: "दिनांक", viaParent: "लोकसभा सीट के लिए",
    noFlags: "अभी कोई फ़्लैग नहीं। मध्य प्रदेश की ख़रीद, निविदा और कार्यों का डेटा जुड़ने पर फ़्लैग यहाँ दिखेंगे। हर फ़्लैग बताएगा कि वह क्यों लगा और स्रोत से जुड़ा होगा।",
    sev: { high: "गंभीर", medium: "मध्यम", info: "सूचना" },
    gen: "सामान्य", SC: "अनुसूचित जाति", ST: "अनुसूचित जनजाति",
    rules: {
      price_outlier: "किसी वस्तु की क़ीमत दूसरे दफ़्तरों द्वारा चुकाई गई क़ीमत से बहुत ज़्यादा (जैसे हज़ारों का सोफ़ा लाखों में)।",
      single_bid: "बड़ा ठेका जब सिर्फ़ एक ही बोली आई हो।",
      short_bid_window: "निविदा जो बहुत कम दिनों के लिए खुली रही।",
      split_purchase: "एक ही दफ़्तर, विक्रेता और वस्तु के कई ऑर्डर, सीमा से ठीक नीचे, कम समय में।",
      march_rush: "वित्त वर्ष के आख़िरी महीने मार्च में दिए गए बड़े ठेके।",
      vendor_concentration: "किसी दफ़्तर का ज़्यादातर काम एक ही विक्रेता को।",
      unspent_funds: "राशि जारी हुई पर ज़्यादातर ख़र्च नहीं हुई।",
      stalled_work: "बहुत पहले स्वीकृत कार्य जो अब तक पूरे नहीं हुए।",
      work_cost_outlier: "ऐसे कार्य जिनकी लागत समान कार्यों से कहीं ज़्यादा है।",
    },
  },
};

let lang = localStorage.getItem("jh-lang") || "en";
let kind = "PC";
let selected = null;
const state = {};
const $ = (s) => document.querySelector(s);
const t = (k) => T[lang][k] ?? T.en[k] ?? k;
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const crore = (r) => (r / 1e7).toLocaleString("en-IN", { maximumFractionDigits: 1 });
const cr = (r) => `₹${crore(r)} ${t("crore")}`;

async function load() {
  const get = (f) => fetch(`data/${f}`).then((r) => r.json());
  [state.cons, state.alloc, state.flags, state.works, state.meta, state.pcGeo, state.acGeo, state.cAlloc] = await Promise.all([
    get("constituencies.json"), get("state_allocation.json"), get("flags.json"), get("works.json"),
    get("meta.json"), get("mp_parliamentary.geojson"), get("mp_assembly.geojson"),
    get("allocations.json").catch(() => []),
  ]);
  state.byId = Object.fromEntries(state.cons.map((c) => [c.id, c]));
  render();
}

function render() {
  document.documentElement.lang = lang;
  document.querySelectorAll("[data-i18n]").forEach((el) => (el.textContent = t(el.dataset.i18n)));
  document.querySelectorAll("[data-i18n-html]").forEach((el) => (el.innerHTML = t(el.dataset.i18nHtml)));
  document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => (el.placeholder = t(el.dataset.i18nPlaceholder)));
  document.querySelectorAll("[data-lang]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.lang === lang));
  renderFunds();
  renderMap();
  renderPanel();
  renderFlags();
  $("#rules").innerHTML = Object.entries(t("rules")).map(([k, v]) => `<li><code>${k}</code> — ${esc(v)}</li>`).join("");
  $("#generated").textContent = `${t("generated")}: ${state.meta.generated_at}`;
}

// ------------------------------------------------------------ funds chart
function renderFunds() {
  const rows = state.alloc.filter((r) => r.scheme === "MPLADS");
  if (!rows.length) return;
  const full = rows.filter((r) => !r.as_of);
  const last = full[full.length - 1];
  const rel = rows.reduce((s, r) => s + (r.released || 0), 0);
  const sp = rows.reduce((s, r) => s + (r.spent || 0), 0);
  $("#stats").innerHTML = `
    <div class="stat"><div class="label">${t("lastFullYear")} ${last.financial_year}</div>
      <div class="value">${cr(last.spent)}</div>
      <div class="sub">${lang === "hi" ? `${cr(last.released)} ${t("authorised")} ${t("ofAuthorised")}` : `${t("ofAuthorised")} ${cr(last.released)} ${t("authorised")}`} (${Math.round((100 * last.spent) / last.released)}%)</div></div>
    <div class="stat"><div class="label">${t("unspentLabel")} ${last.financial_year}</div>
      <div class="value">${cr(last.released - last.spent)}</div>
      <div class="sub">${t("unspentSub")}</div></div>
    <div class="stat"><div class="label">${t("fiveYear")} ${rows[0].financial_year} – ${rows[rows.length - 1].financial_year}</div>
      <div class="value">${Math.round((100 * sp) / rel)}%</div>
      <div class="sub">${cr(sp)} / ${cr(rel)} ${t("fiveYearSub")}</div></div>`;

  $("#fund-legend").innerHTML = `<span style="--c:var(--series-1)">${t("released")}</span><span style="--c:var(--series-2)">${t("spent")}</span>`;

  const W = Math.max(300, Math.min(1000, $("#fund-chart").clientWidth || 720));
  const H = W < 500 ? 220 : 280, m = { t: 26, r: 8, b: 40, l: 44 };
  const iw = W - m.l - m.r, ih = H - m.t - m.b;
  const max = Math.max(...rows.map((r) => Math.max(r.released, r.spent)));
  const step = niceStep(max / 4);
  const top = Math.ceil(max / step) * step;
  const y = (v) => m.t + ih - (v / top) * ih;
  const band = iw / rows.length, bw = Math.min(28, band / 3.2), gap = 2;
  let g = "";
  for (let v = 0; v <= top; v += step) {
    g += `<line class="grid" x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}"/>`;
    g += `<text x="${m.l - 8}" y="${y(v) + 4}" text-anchor="end">${(v / 1e7).toLocaleString("en-IN")}</text>`;
  }
  g += `<text x="${m.l - 8}" y="${m.t - 14}" text-anchor="end">₹ ${t("crore")}</text>`;
  rows.forEach((r, i) => {
    const cx = m.l + band * i + band / 2;
    const bar = (v, x, c) => {
      const h = Math.max(0, y(0) - y(v)), rr = Math.min(4, h / 2);
      return `<path d="M${x},${y(0)} v${-(h - rr)} q0,${-rr} ${rr},${-rr} h${bw - 2 * rr} q${rr},0 ${rr},${rr} v${h - rr} z" fill="var(${c})"/>`;
    };
    const fy = W < 500 ? r.financial_year.slice(2) : r.financial_year;
    const label = r.as_of ? `${fy}*` : fy;
    g += `<g class="col" data-i="${i}"><rect class="hit" x="${cx - band / 2}" y="${m.t}" width="${band}" height="${ih}"/>`
      + bar(r.released, cx - bw - gap / 2, "--series-1") + bar(r.spent, cx + gap / 2, "--series-2")
      + `<text x="${cx}" y="${H - m.b + 18}" text-anchor="middle">${label}</text></g>`;
  });
  g += `<line class="axis" x1="${m.l}" x2="${W - m.r}" y1="${y(0)}" y2="${y(0)}"/>`;
  $("#fund-chart").innerHTML = `<svg viewBox="0 0 ${W} ${H}">${g}</svg>`;
  $("#fund-chart").querySelectorAll(".col").forEach((el) => {
    const r = rows[+el.dataset.i];
    const html = `<strong>${r.financial_year}</strong>${r.as_of ? ` <span class="muted">(${t("partial")} ${r.as_of})</span>` : ""}<br>
      <span class="sw" style="background:var(--series-1)"></span>${t("released")}: ${cr(r.released)}<br>
      <span class="sw" style="background:var(--series-2)"></span>${t("spent")}: ${cr(r.spent)}<br>
      <span class="muted">${t("sanctioned")}: ${cr(r.sanctioned)}</span>`;
    hover(el, () => html);
  });

  $("#fund-table").innerHTML = `<table><thead><tr><th>${t("year")}</th><th>${t("released")}</th><th>${t("recommended")}</th><th>${t("sanctioned")}</th><th>${t("spent")}</th></tr></thead><tbody>${rows
    .map((r) => `<tr><td>${r.financial_year}${r.as_of ? ` (${t("partial")} ${r.as_of})` : ""}</td><td>${crore(r.released)}</td><td>${crore(r.recommended)}</td><td>${crore(r.sanctioned)}</td><td>${crore(r.spent)}</td></tr>`)
    .join("")}</tbody></table><p class="source">₹ ${t("crore")}</p>`;
  const s = rows[0];
  $("#fund-source").innerHTML = `${t("source")}: <a href="${esc(s.source_url)}">${esc(s.source_title)}</a>, data.gov.in (GODL).${rows.some((r) => r.as_of) ? ` * ${t("partial")} ${rows.find((r) => r.as_of).as_of}.` : ""}`;
}

function niceStep(x) {
  const p = 10 ** Math.floor(Math.log10(x)), n = x / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
}

// ------------------------------------------------------------ map
function renderMap() {
  const geo = kind === "PC" ? state.pcGeo : state.acGeo;
  const all = geo.features.flatMap((f) => rings(f.geometry)).flat();
  const lons = all.map((p) => p[0]), lats = all.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...lons), Math.max(...lons), Math.min(...lats), Math.max(...lats)];
  const k = Math.cos((((y0 + y1) / 2) * Math.PI) / 180);
  const W = 700, H = Math.round((W * (y1 - y0)) / ((x1 - x0) * k));
  const px = (p) => `${(((p[0] - x0) * k) / ((x1 - x0) * k)) * W},${((y1 - p[1]) / (y1 - y0)) * H}`;
  const paths = geo.features.map((f) => {
    const d = rings(f.geometry).map((r) => "M" + r.map(px).join("L") + "Z").join("");
    const id = f.properties.id;
    return `<path d="${d}" data-id="${id}" class="${id === selected ? "active" : ""}"><title>${esc(label(state.byId[id]))}</title></path>`;
  });
  $("#map").innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Map of Madhya Pradesh constituencies">${paths.join("")}</svg>`;
  $("#map").querySelectorAll("path").forEach((p) => p.addEventListener("click", () => select(p.dataset.id)));
  document.querySelectorAll("[data-kind]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.kind === kind));
  $("#cons-list").innerHTML = state.cons.filter((c) => c.kind === kind)
    .map((c) => `<option value="${esc(label(c))}"></option>`).join("");
}

function rings(g) {
  if (!g) return [];
  return g.type === "Polygon" ? g.coordinates : g.coordinates.flat();
}

function label(c) {
  if (!c) return "";
  const n = lang === "hi" && c.name_hi ? c.name_hi : c.name;
  return c.kind === "AC" ? `${c.number}. ${n} (${c.district})` : `${c.number}. ${n}`;
}

function select(id) {
  selected = id;
  const c = state.byId[id];
  if (c && c.kind !== kind) { kind = c.kind; renderMap(); }
  $("#map").querySelectorAll("path").forEach((p) => p.classList.toggle("active", p.dataset.id === id));
  renderPanel();
}

function renderPanel() {
  const c = state.byId[selected];
  if (!c) { $("#panel").innerHTML = `<p class="muted">${t("selectPrompt")}</p>`; return; }
  const res = c.reserved === "GEN" ? t("gen") : t(c.reserved);
  const works = state.works.filter((w) => w.constituency_id === c.id);
  const flags = state.flags.filter((f) => works.some((w) => w.id === f.entity_id));
  let extra = "";
  if (c.kind === "PC") {
    const acs = state.cons.filter((a) => a.pc_id === c.id);
    extra = `<dt>${t("assemblySeats")}</dt><dd><div class="chips">${acs.map((a) => `<button type="button" data-go="${a.id}">${esc(a.name)}</button>`).join("")}</div></dd>`;
  } else {
    const pc = state.byId[c.pc_id];
    extra = `<dt>${t("district")}</dt><dd>${esc(c.district)}</dd><dt>${t("lsSeat")}</dt><dd><div class="chips"><button type="button" data-go="${pc.id}">${esc(label(pc))}</button></div></dd>`;
  }
  const pcId = c.kind === "PC" ? c.id : c.pc_id;
  const al = state.cAlloc.find((a) => a.constituency_id === pcId && a.financial_year === "cumulative");
  const alloc = al ? `<dt>${t("mpName")}</dt><dd>${esc(al.representative || "")}</dd>
    <dt>${t("allocLimit")}</dt><dd>${cr(al.entitled)}${c.kind === "AC" ? ` <span class="muted">(${t("viaParent")})</span>` : ""}<br>
    <span class="muted">${t("asOn")} ${esc(al.as_of)} · <a href="${esc(al.source_url)}">eSAKSHI</a></span></dd>` : "";
  $("#panel").innerHTML = `<h3>${esc(label(c))}</h3>
    <dl class="kv"><dt>${c.kind === "PC" ? t("lokSabha") : t("vidhanSabha")}</dt><dd>#${c.number}</dd>
    <dt>${t("reserved")}</dt><dd>${esc(res)}</dd>${alloc}${extra}</dl>
    ${works.length ? `<p>${works.length} ${t("works")} · ${flags.length} ${t("flagsHere")}</p>` : `<p class="empty">${t("noWorks")}</p>`}`;
  $("#panel").querySelectorAll("[data-go]").forEach((b) => b.addEventListener("click", () => select(b.dataset.go)));
}

// ------------------------------------------------------------ flags
function renderFlags() {
  if (!state.flags.length) { $("#flags").innerHTML = `<p class="muted">${t("noFlags")}</p>`; return; }
  $("#flags").innerHTML = state.flags.map((f) => {
    const ev = typeof f.evidence === "string" ? JSON.parse(f.evidence) : f.evidence || {};
    return `<div class="flag ${esc(f.severity)}"><span class="sev">${esc(t("sev")[f.severity] || f.severity)}</span> · <code>${esc(f.rule)}</code>
      <div>${esc(f.explanation)}</div>${ev.source_url ? `<a href="${esc(ev.source_url)}">${t("source")}</a>` : ""}</div>`;
  }).join("");
}

// ------------------------------------------------------------ tooltip
function hover(el, html) {
  const tip = $("#tooltip");
  el.addEventListener("pointermove", (e) => {
    tip.innerHTML = html(); tip.hidden = false;
    const r = tip.getBoundingClientRect();
    tip.style.left = Math.min(e.clientX + 14, innerWidth - r.width - 8) + "px";
    tip.style.top = Math.max(8, e.clientY - r.height - 12) + "px";
  });
  el.addEventListener("pointerleave", () => (tip.hidden = true));
}

// ------------------------------------------------------------ events
document.querySelectorAll("[data-lang]").forEach((b) => b.addEventListener("click", () => {
  lang = b.dataset.lang; localStorage.setItem("jh-lang", lang); render();
}));
document.querySelectorAll("[data-kind]").forEach((b) => b.addEventListener("click", () => {
  kind = b.dataset.kind; renderMap();
}));
$("#search").addEventListener("change", (e) => {
  const v = e.target.value.trim().toLowerCase();
  const pool = state.cons.filter((c) => c.kind === kind);
  const c = pool.find((c) => label(c).toLowerCase() === v)
    || pool.find((c) => c.name.toLowerCase() === v || c.name_hi === v)
    || pool.find((c) => c.name.toLowerCase().startsWith(v))
    || pool.find((c) => c.name.toLowerCase().includes(v) || (c.name_hi || "").includes(v))
    || pool.find((c) => (c.district || "").toLowerCase().includes(v));
  if (c) select(c.id);
});

let rz;
addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(() => state.alloc && renderFunds(), 150); });

load();
