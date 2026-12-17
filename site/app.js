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
    flagsTitle: "Patterns worth a closer look",
    howTitle: "How we flag things",
    howIntro: "Simple rules anyone can check. A flag is a question, not an accusation.",
    aboutLink: "How it works", fullMethod: "Full methodology, thresholds and limits →", disclaimerLink: "Disclaimer",
    replyNote: 'Named in a flag, or spotted an error? Write to <a href="mailto:janhisab@proton.me">janhisab@proton.me</a>. Replies are published beside the flag.',
    replyLink: "Reply or report an error",
    helpTitle: "Help bring the data out",
    help1: 'Download your MP\'s works list from the <a href="https://mplads.mospi.gov.in/">MPLADS eSAKSHI dashboard</a> and send it to us.',
    help2: "File an RTI with your district collectorate for MLA fund (Vidhayak Nidhi) works and payments.",
    help3: "Visit a completed work and share what you see, with a photo of its public signboard. Stay on public land and do not confront anyone. <em>(coming soon)</em>",
    help4: "Code and data are open. Contribute on GitHub.",
    footer: 'State totals from data.gov.in are reused under the <a href="https://data.gov.in/government-open-data-license-india">Government Open Data License – India</a>. MPLADS works and payments are reproduced from the public <a href="https://mplads.mospi.gov.in/">eSAKSHI dashboard</a>. Contains data from the Ministry of Statistics and Programme Implementation, Government of India. Code: MIT licence. Not affiliated with any government body, party or candidate.',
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
    sev: { high: "Strong pattern", medium: "Pattern", info: "Note" },
    gen: "General", SC: "Scheduled Castes", ST: "Scheduled Tribes",
    rules: {
      price_outlier: "Price far above what other offices paid for the same item (for example a sofa bought for lakhs when others paid thousands).",
      single_bid: "A large contract awarded when only one bid was received.",
      short_bid_window: "A tender open for bids for only a few days, leaving little time to compete.",
      split_purchase: "Several orders just under an approval limit, same office, vendor and item, close together.",
      march_rush: "Large contracts awarded in March, the last month of the financial year.",
      vendor_concentration: "One vendor receiving most of an office's business.",
      unspent_funds: "Money released but mostly not spent.",
      stalled_work: "Many works sanctioned over two years ago that have received little or none of their money, compared with the state average.",
      work_cost_outlier: "Works costing at least 5 times the usual for the same type of work in Madhya Pradesh, per item where the record gives a quantity.",
      paid_not_completed: "Many works paid in full over a year ago that the official record still shows as not finished, compared with the state average.",
      overpaid_work: "Payments against a work that add up to more than its sanctioned cost.",
      same_day_cluster: "Many works of the same kind paid to one vendor on the same day.",
      vendor_share: "One vendor receiving a large share of an MP's fund payments.",
    },
    ruleTitle: {
      price_outlier: "Price far above others", single_bid: "Only one bid", short_bid_window: "Very short tender",
      split_purchase: "Orders split under a limit", march_rush: "March rush", vendor_concentration: "One vendor dominates",
      unspent_funds: "Money not spent", stalled_work: "Works stuck for two years", work_cost_outlier: "Cost far above similar works",
      paid_not_completed: "Paid but not marked complete", overpaid_work: "Paid more than sanctioned",
      same_day_cluster: "Bulk same-day payments", vendor_share: "Large vendor share",
    },
    detailTitle: "MPLADS works in", tenure: "Term", worksCount: "Works", paid: "Paid", status: "Status",
    work: "Work", sector: "Type of work", topVendors: "Who was paid most", payments: "payments", payment: "payment",
    allWorks: "All works", flaggedOnly: "Show flagged works only", showAll: "Show all",
    acNote: "eSAKSHI records MP fund works by Lok Sabha seat, not by assembly seat, so the works below are for the whole",
    notSanctioned: "not yet sanctioned", inThisSeat: "in this constituency",
    loading: "Loading works…", loadFailed: "Could not load this constituency's works. Please try again.",
    flagsIntro: "Across Madhya Pradesh, generated automatically by published rules. The strongest examples of each kind are shown; open a constituency on the map to see all of its flags. Under MPLADS the MP recommends works; the district authority sanctions them and implementing agencies execute and pay for them. A flag on a constituency is not a statement about the MP.",
    dataSourceNote: "From the MPLADS eSAKSHI portal. Some descriptions show as ‘????’ because that is how eSAKSHI stores text typed in Hindi. Amounts in rupees. A work can be paid in instalments.",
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
    flagsTitle: "जिन पर ध्यान देना उपयोगी है",
    howTitle: "हम फ़्लैग कैसे लगाते हैं",
    howIntro: "सरल नियम जिन्हें कोई भी जाँच सकता है। फ़्लैग एक सवाल है, आरोप नहीं।",
    aboutLink: "साइट कैसे काम करती है", fullMethod: "पूरी कार्यप्रणाली, सीमाएँ और कमियाँ →", disclaimerLink: "अस्वीकरण",
    replyNote: 'किसी फ़्लैग में आपका नाम है, या कोई ग़लती दिखी? <a href="mailto:janhisab@proton.me">janhisab@proton.me</a> पर लिखें। जवाब फ़्लैग के साथ प्रकाशित होते हैं।',
    replyLink: "जवाब दें या ग़लती बताएँ",
    helpTitle: "डेटा सामने लाने में मदद करें",
    help1: 'अपने सांसद के कार्यों की सूची <a href="https://mplads.mospi.gov.in/">MPLADS ई-साक्षी डैशबोर्ड</a> से डाउनलोड करके हमें भेजें।',
    help2: "विधायक निधि के कार्यों और भुगतानों के लिए अपने ज़िला कलेक्टर कार्यालय में RTI लगाएँ।",
    help3: "किसी पूरे हुए कार्य को देखें और जो दिखे वह बताएँ, उसके सार्वजनिक बोर्ड की फ़ोटो के साथ। सार्वजनिक जगह पर ही रहें और किसी से टकराव न करें। <em>(जल्द आ रहा है)</em>",
    help4: "कोड और डेटा खुले हैं। GitHub पर योगदान दें।",
    footer: 'data.gov.in के राज्य-स्तरीय आँकड़े <a href="https://data.gov.in/government-open-data-license-india">भारत सरकार मुक्त डेटा लाइसेंस</a> के तहत। सांसद निधि के कार्य और भुगतान सार्वजनिक <a href="https://mplads.mospi.gov.in/">ई-साक्षी डैशबोर्ड</a> से। इसमें सांख्यिकी और कार्यक्रम कार्यान्वयन मंत्रालय, भारत सरकार का डेटा है। कोड: MIT लाइसेंस। किसी सरकारी संस्था, दल या उम्मीदवार से संबद्ध नहीं।',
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
    sev: { high: "प्रबल पैटर्न", medium: "पैटर्न", info: "सूचना" },
    gen: "सामान्य", SC: "अनुसूचित जाति", ST: "अनुसूचित जनजाति",
    rules: {
      price_outlier: "किसी वस्तु की क़ीमत दूसरे दफ़्तरों द्वारा चुकाई गई क़ीमत से बहुत ज़्यादा (जैसे हज़ारों का सोफ़ा लाखों में)।",
      single_bid: "बड़ा ठेका जब सिर्फ़ एक ही बोली आई हो।",
      short_bid_window: "निविदा जो बहुत कम दिनों के लिए खुली रही।",
      split_purchase: "एक ही दफ़्तर, विक्रेता और वस्तु के कई ऑर्डर, सीमा से ठीक नीचे, कम समय में।",
      march_rush: "वित्त वर्ष के आख़िरी महीने मार्च में दिए गए बड़े ठेके।",
      vendor_concentration: "किसी दफ़्तर का ज़्यादातर काम एक ही विक्रेता को।",
      unspent_funds: "राशि जारी हुई पर ज़्यादातर ख़र्च नहीं हुई।",
      stalled_work: "दो साल से पहले स्वीकृत कई कार्य जिन्हें बहुत कम या कोई राशि नहीं मिली, राज्य औसत की तुलना में।",
      work_cost_outlier: "ऐसे कार्य जिनकी लागत मध्य प्रदेश में उसी तरह के कार्यों की सामान्य लागत से कम से कम 5 गुना है (मात्रा दी हो तो प्रति नग)।",
      paid_not_completed: "एक साल से पहले पूरा भुगतान पाए कई कार्य जो सरकारी रिकॉर्ड में अब भी अधूरे हैं, राज्य औसत की तुलना में।",
      overpaid_work: "किसी कार्य पर स्वीकृत राशि से ज़्यादा भुगतान।",
      same_day_cluster: "एक ही विक्रेता को एक ही दिन एक ही तरह के कई कार्यों का भुगतान।",
      vendor_share: "सांसद निधि के भुगतानों का बड़ा हिस्सा एक ही विक्रेता को।",
    },
    ruleTitle: {
      price_outlier: "क़ीमत बहुत ज़्यादा", single_bid: "सिर्फ़ एक बोली", short_bid_window: "बहुत छोटी निविदा अवधि",
      split_purchase: "सीमा से नीचे बँटे ऑर्डर", march_rush: "मार्च की जल्दबाज़ी", vendor_concentration: "एक ही विक्रेता हावी",
      unspent_funds: "राशि ख़र्च नहीं हुई", stalled_work: "दो साल से अटके कार्य", work_cost_outlier: "समान कार्यों से कहीं ज़्यादा लागत",
      paid_not_completed: "भुगतान हुआ, पर कार्य पूरा दर्ज नहीं", overpaid_work: "स्वीकृति से ज़्यादा भुगतान",
      same_day_cluster: "एक ही दिन थोक भुगतान", vendor_share: "एक विक्रेता का बड़ा हिस्सा",
    },
    detailTitle: "सांसद निधि के कार्य —", tenure: "कार्यकाल", worksCount: "कार्य", paid: "भुगतान", status: "स्थिति",
    work: "कार्य", sector: "कार्य का प्रकार", topVendors: "सबसे ज़्यादा भुगतान किसे", payments: "भुगतान", payment: "भुगतान",
    allWorks: "सभी कार्य", flaggedOnly: "सिर्फ़ फ़्लैग वाले कार्य दिखाएँ", showAll: "सभी दिखाएँ",
    acNote: "ई-साक्षी सांसद निधि के कार्य लोकसभा सीट के हिसाब से दर्ज करता है, विधानसभा सीट के हिसाब से नहीं। इसलिए नीचे के कार्य पूरी लोकसभा सीट के हैं:",
    notSanctioned: "अभी स्वीकृत नहीं", inThisSeat: "इस क्षेत्र में",
    loading: "कार्य लोड हो रहे हैं…", loadFailed: "इस क्षेत्र के कार्य लोड नहीं हो सके। कृपया फिर कोशिश करें।",
    flagsIntro: "पूरे मध्य प्रदेश में, प्रकाशित नियमों से अपने आप बने। हर तरह के सबसे बड़े उदाहरण यहाँ हैं; किसी क्षेत्र के सारे फ़्लैग देखने के लिए नक़्शे पर उसे खोलें। MPLADS में सांसद कार्यों की अनुशंसा करते हैं; स्वीकृति ज़िला प्राधिकारी देते हैं और क्रियान्वयन एजेंसियाँ कार्य कराती व भुगतान करती हैं। किसी क्षेत्र पर फ़्लैग सांसद के बारे में टिप्पणी नहीं है।",
    dataSourceNote: "MPLADS ई-साक्षी पोर्टल से। कुछ विवरण ‘????’ दिखते हैं क्योंकि ई-साक्षी हिंदी में लिखे पाठ को इसी रूप में रखता है। राशि रुपये में। किसी कार्य का भुगतान किस्तों में हो सकता है।",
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
const rs = (r) => (r == null ? "—" : "₹" + Math.round(r).toLocaleString("en-IN"));
const SEV = { high: 0, medium: 1, info: 2 };
const ev = (f) => (typeof f.evidence === "string" ? JSON.parse(f.evidence) : f.evidence || {});
let flaggedOnly = false;

async function load() {
  const get = (f) => fetch(`data/${f}`).then((r) => r.json());
  [state.cons, state.alloc, state.summary, state.meta, state.pcGeo, state.acGeo, state.cAlloc] = await Promise.all([
    get("constituencies.json"), get("state_allocation.json"), get("summary.json").catch(() => ({ seats: {}, rules: {} })),
    get("meta.json"), get("mp_parliamentary.geojson"), get("mp_assembly.geojson"),
    get("allocations.json").catch(() => []),
  ]);
  Object.values(state.summary.rules).forEach((r) => r.top.forEach((f) => (f.ev = ev(f))));
  state.hasData = new Set(Object.keys(state.summary.seats));
  state.seatCache = {};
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
  $("#generated").textContent = `${t("generated")}: ${(state.meta.updated_at || state.meta.generated_at).replace("T", " ")}`;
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
    return `<path d="${d}" data-id="${id}" class="${id === selected ? "active" : ""} ${state.hasData.has(id) || state.hasData.has(state.byId[id]?.pc_id) ? "has-data" : ""}"><title>${esc(label(state.byId[id]))}</title></path>`;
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
  const pcId0 = c.kind === "PC" ? c.id : c.pc_id;
  const sum0 = state.summary.seats[pcId0];
  let extra = "";
  if (c.kind === "PC") {
    const acs = state.cons.filter((a) => a.pc_id === c.id);
    extra = `<dt>${t("assemblySeats")}</dt><dd><div class="chips">${acs.map((a) => `<button type="button" data-go="${a.id}">${esc(a.name)}</button>`).join("")}</div></dd>`;
  } else {
    const pc = state.byId[c.pc_id];
    extra = `<dt>${t("district")}</dt><dd>${esc(c.district)}</dd><dt>${t("lsSeat")}</dt><dd><div class="chips"><button type="button" data-go="${pc.id}">${esc(label(pc))}</button></div></dd>`;
  }
  const pcId = c.kind === "PC" ? c.id : c.pc_id;
  const als = state.cAlloc.filter((a) => a.constituency_id === pcId && String(a.financial_year).startsWith("cumulative"))
    .sort((a, b) => String(b.financial_year).localeCompare(String(a.financial_year)));
  const al = als[0];
  const alloc = al ? `<dt>${t("mpName")}</dt><dd>${esc(al.representative || "")}</dd>
    <dt>${t("allocLimit")}</dt><dd>${cr(al.entitled)}${c.kind === "AC" ? ` <span class="muted">(${t("viaParent")})</span>` : ""}<br>
    <span class="muted">${t("asOn")} ${esc(al.as_of)} · <a href="${esc(al.source_url)}">eSAKSHI</a></span></dd>` : "";
  $("#panel").innerHTML = `<h3>${esc(label(c))}</h3>
    <dl class="kv"><dt>${c.kind === "PC" ? t("lokSabha") : t("vidhanSabha")}</dt><dd>#${c.number}</dd>
    <dt>${t("reserved")}</dt><dd>${esc(res)}</dd>${alloc}${extra}</dl>
    ${sum0 ? `<p><a href="#detail">${sum0.works} ${t("works")} · ${sum0.flags} ${t("flagsHere")} ↓</a></p>` : `<p class="empty">${t("noWorks")}</p>`}`;
  $("#panel").querySelectorAll("[data-go]").forEach((b) => b.addEventListener("click", () => select(b.dataset.go)));
  loadSeat(c, pcId0);
}

async function loadSeat(c, pcId) {
  const box = $("#detail");
  if (!state.summary.seats[pcId]) { box.hidden = true; box.innerHTML = ""; return; }
  if (!state.seatCache[pcId]) {
    box.hidden = false; box.innerHTML = `<p class="muted">${t("loading")}</p>`;
    try {
      const d = await fetch(`data/seats/${pcId}.json`).then((r) => r.json());
      d.flags.forEach((f) => (f.ev = ev(f)));
      d.byWork = {};
      d.flags.forEach((f) => [f.entity_id, ...(f.ev.works || [])].forEach((id) => (d.byWork[id] ||= []).push(f)));
      state.seatCache[pcId] = d;
    } catch (e) { box.innerHTML = `<p class="empty">${t("loadFailed")}</p>`; return; }
  }
  if (state.byId[selected] !== c) return;     // the visitor moved on while this loaded
  renderDetail(c, state.seatCache[pcId]);
}

// ------------------------------------------------------------ constituency detail
function renderDetail(c, seat) {
  const { works, flags, payments: pays, byWork } = seat;
  const box = $("#detail");
  if (!works.length) { box.hidden = true; box.innerHTML = ""; return; }
  box.hidden = false;
  const pc = c.kind === "PC" ? c : state.byId[c.pc_id];
  const sum = (a, k) => a.reduce((s, x) => s + (x[k] || 0), 0);
  const tenures = [...new Set(works.map((w) => w.tenure || "—"))].sort();
  const rows = tenures.map((tn) => {
    const ws = works.filter((w) => (w.tenure || "—") === tn);
    return `<tr><td>${esc(tn)}</td><td class="num">${ws.length}</td><td class="num">${rs(sum(ws, "sanctioned_amount"))}</td><td class="num">${rs(sum(ws, "spent_amount"))}</td></tr>`;
  }).join("");
  const total = sum(pays, "amount");
  const byV = {};
  pays.forEach((p) => { const v = (byV[p.vendor_name] ||= { amount: 0, n: 0 }); v.amount += p.amount; v.n++; });
  const top = Object.entries(byV).sort((a, b) => b[1].amount - a[1].amount).slice(0, 6);
  const vmax = top.length ? top[0][1].amount : 1;
  const vendors = top.map(([v, x]) => `<li><span class="vname">${esc(v)}</span>
      <span class="vbar"><span style="width:${(100 * x.amount / vmax).toFixed(1)}%"></span></span>
      <span class="num">${cr(x.amount)} · ${(100 * x.amount / total).toFixed(0)}% · ${x.n} ${x.n === 1 ? t("payment") : t("payments")}</span></li>`).join("");
  const groups = groupFlags(flags);
  const list = works.filter((w) => !flaggedOnly || byWork[w.id])
    .sort((a, b) => (b.sanctioned_amount || b.estimated_cost || 0) - (a.sanctioned_amount || a.estimated_cost || 0));
  box.innerHTML = `<h3>${t("detailTitle")} ${esc(label(pc))}</h3>
    ${c.kind === "AC" ? `<p class="muted">${t("acNote")} ${esc(label(pc))}.</p>` : ""}
    <div class="detail-grid">
      <div><table class="tbl"><thead><tr><th>${t("tenure")}</th><th class="num">${t("worksCount")}</th><th class="num">${t("sanctioned")}</th><th class="num">${t("paid")}</th></tr></thead><tbody>${rows}</tbody></table></div>
      <div><h4>${t("topVendors")}</h4><ul class="vendors">${vendors}</ul></div>
    </div>
    ${groups}
    <details class="works"><summary>${t("allWorks")} (${works.length})</summary>
      <label class="chk"><input type="checkbox" id="flagged-only" ${flaggedOnly ? "checked" : ""}> ${t("flaggedOnly")}</label>
      <div class="scroll"><table class="tbl"><thead><tr><th>${t("work")}</th><th>${t("sector")}</th><th class="num">${t("sanctioned")}</th><th class="num">${t("paid")}</th><th>${t("status")}</th></tr></thead>
      <tbody>${list.map((w) => `<tr${byWork[w.id] ? ' class="flagged"' : ""}><td>${esc(w.title)}<br><span class="muted id">${esc(w.id.replace("MPLADS:", ""))}${w.district ? " · " + esc(w.district) : ""}</span></td>
        <td>${esc(w.sector || "")}</td><td class="num">${rs(w.sanctioned_amount ?? w.estimated_cost)}</td><td class="num">${rs(w.spent_amount)}</td><td>${esc(w.status || "")}</td></tr>`).join("")}</tbody></table></div>
    </details>
    <p class="source">${t("dataSourceNote")} <a href="https://mplads.mospi.gov.in/">eSAKSHI</a></p>`;
  box.querySelector("#flagged-only").addEventListener("change", (e) => { flaggedOnly = e.target.checked; renderDetail(c, seat); box.querySelector("details.works").open = true; });
}

function replyHref(f) {
  const seat = state.byId[f.ev.constituency_id];
  const subject = `Reply / correction: ${f.rule} — ${seat ? label(seat) : ""} — ${f.entity_id}`;
  const body = `Flag: ${f.rule}\nRecord: ${f.entity_id}\nPage: ${location.href.split("#")[0]}\n\nYour reply or correction:\n`;
  return `mailto:janhisab@proton.me?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

function flagCard(f, seat) {
  const c = seat && state.byId[f.ev.constituency_id];
  return `<div class="flag ${esc(f.severity)}"><span class="sev">${esc(t("sev")[f.severity] || f.severity)}</span>${c ? ` · <button type="button" class="linkish" data-go="${c.id}">${esc(label(c))}</button>` : ""}
      <div>${esc((lang === "hi" && f.explanation_hi) || f.explanation)}</div>${f.ev.source_url ? `<a href="${esc(f.ev.source_url)}">${t("source")}</a>` : ""}
      <a class="reply" href="${replyHref(f)}">${t("replyLink")}</a></div>`;
}

function groupFlags(flags, seat = false) {
  const by = {};
  flags.forEach((f) => (by[f.rule] ||= []).push(f));
  const order = Object.keys(by).sort((a, b) => SEV[by[a][0].severity] - SEV[by[b][0].severity] || by[b].length - by[a].length);
  return order.map((r) => {
    const fs = by[r], head = fs.slice(0, 3), rest = fs.slice(3);
    return `<section class="fgroup"><h4>${esc(t("ruleTitle")[r] || r)} <span class="count">${fs.length}</span></h4>
      <p class="muted">${esc(t("rules")[r] || "")}</p>${head.map((f) => flagCard(f, seat)).join("")}
      ${rest.length ? `<details><summary>${t("showAll")} (${fs.length})</summary>${rest.map((f) => flagCard(f, seat)).join("")}</details>` : ""}</section>`;
  }).join("");
}

// ------------------------------------------------------------ flags
function renderFlags() {
  const rules = Object.entries(state.summary.rules)
    .sort((a, b) => SEV[a[1].severity] - SEV[b[1].severity] || b[1].count - a[1].count);
  if (!rules.length) { $("#flags").innerHTML = `<p class="muted">${t("noFlags")}</p>`; return; }
  $("#flags").innerHTML = `<p class="muted">${t("flagsIntro")}</p>` + rules.map(([r, x]) =>
    `<section class="fgroup"><h4>${esc(t("ruleTitle")[r] || r)} <span class="count">${x.count}</span></h4>
      <p class="muted">${esc(t("rules")[r] || "")}</p>${x.top.slice(0, 3).map((f) => flagCard(f, true)).join("")}</section>`).join("");
  $("#flags").querySelectorAll("[data-go]").forEach((b) => b.addEventListener("click", () => {
    select(b.dataset.go); $("#h-map").scrollIntoView({ behavior: "smooth" });
  }));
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
