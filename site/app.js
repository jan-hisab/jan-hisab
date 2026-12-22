// Jan Hisab front end. Plain SVG, no framework (d3-force lays out the network view in explore.js), so the site is fast,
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
    glanceTitle: "MP funds in Madhya Pradesh", glanceSub: "29 Lok Sabha seats · 17th & 18th Lok Sabha (2019 onward)",
    pipeTitle: "Where the money is",
    tileSanc: "Sanctioned", tilePaid: "Paid out", tileDone: "Works marked complete", tilePnc: "Paid in full, not marked complete",
    worksN: "works", ofSanc: "of sanctioned", ofWorks: "of", pncSub: "works paid in full over a year ago",
    stage: { recommended: "Recommended by MP", sanctioned: "Sanctioned by district", paid: "Paid out", completed: "Spent on completed works" },
    ofPrev: "of previous step",
    mapTitle: "Compare constituencies", rankTitle: "All 29 seats, ranked", stateAvg: "State average", noData: "No data",
    metric: { pnc: "Paid, not complete", stuck: "Stuck works", paid: "Money paid", vendor: "Top payee share", done: "Works complete" },
    metricDesc: {
      pnc: "% of works paid in full over a year ago still not marked complete",
      stuck: "% of works sanctioned 2+ years ago with ≤ half paid and not complete",
      paid: "Total paid out, ₹ crore",
      vendor: "% of all payments that went to the single largest payee (as named in eSAKSHI)",
      done: "% of sanctioned works marked complete",
    },
    acShade: "Assembly seats take their Lok Sabha seat's colour.",
    compareTitle: "Compared with the other 28 seats", compareNote: "Each dot is a seat · line = state average",
    sectorsTitle: "Sanctioned for", other: "Other", monthlyTitle: "Payments by month",
    thisSeat: "This seat", thisWork: "This work", usual: "usual range", typical: "typical", perItem: "per item",
    ofPays: "of this seat's payments", daysN: "days", flagsSub: 'A flag is a question, not an accusation, and not a statement about the MP. <a href="about.html#flags">How flags work</a>',
    fundsTitle: "Year by year: released vs spent",
    footer: 'Data: <a href="https://mplads.mospi.gov.in/">MPLADS eSAKSHI</a>. Contains data from the Ministry of Statistics and Programme Implementation, Government of India. State totals: <a href="https://data.gov.in/government-open-data-license-india">data.gov.in</a> (GODL). Maps: <a href="https://github.com/datameet/maps">DataMeet</a>. Not affiliated with any government body, party or candidate.',
    showTableShort: "Table",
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
    glanceTitle: "मध्य प्रदेश में सांसद निधि", glanceSub: "29 लोकसभा सीटें · 17वीं व 18वीं लोकसभा (2019 से)",
    pipeTitle: "पैसा किस चरण में है",
    tileSanc: "स्वीकृत", tilePaid: "भुगतान हुआ", tileDone: "पूर्ण दर्ज कार्य", tilePnc: "पूरा भुगतान, पर पूर्ण दर्ज नहीं",
    worksN: "कार्य", ofSanc: "स्वीकृत राशि का", ofWorks: "में से", pncSub: "कार्य जिनका पूरा भुगतान एक साल से पहले हुआ",
    stage: { recommended: "सांसद द्वारा अनुशंसित", sanctioned: "ज़िले द्वारा स्वीकृत", paid: "भुगतान हुआ", completed: "पूर्ण कार्यों पर ख़र्च" },
    ofPrev: "पिछले चरण का",
    mapTitle: "क्षेत्रों की तुलना करें", rankTitle: "सभी 29 सीटें, क्रम से", stateAvg: "प्रदेश औसत", noData: "डेटा नहीं",
    metric: { pnc: "भुगतान हुआ, पूर्ण नहीं", stuck: "अटके कार्य", paid: "कुल भुगतान", vendor: "सबसे बड़े प्राप्तकर्ता का हिस्सा", done: "पूर्ण कार्य" },
    metricDesc: {
      pnc: "एक साल से पहले पूरा भुगतान पाए कार्यों में से कितने % अब भी पूर्ण दर्ज नहीं",
      stuck: "2+ साल पहले स्वीकृत कार्यों में से कितने % को आधा या कम पैसा मिला और पूरे नहीं हुए",
      paid: "कुल भुगतान, ₹ करोड़",
      vendor: "कुल भुगतान का कितना % सबसे बड़े एक प्राप्तकर्ता को (ई-साक्षी में दर्ज नाम)",
      done: "स्वीकृत कार्यों में से कितने % पूर्ण दर्ज",
    },
    acShade: "विधानसभा सीटें अपनी लोकसभा सीट का रंग लेती हैं।",
    compareTitle: "बाकी 28 सीटों से तुलना", compareNote: "हर बिंदु एक सीट · रेखा = प्रदेश औसत",
    sectorsTitle: "किन कामों के लिए स्वीकृत", other: "अन्य", monthlyTitle: "महीने-दर-महीने भुगतान",
    thisSeat: "यह सीट", thisWork: "यह कार्य", usual: "सामान्य दायरा", typical: "आम", perItem: "प्रति नग",
    ofPays: "इस सीट के कुल भुगतान का", daysN: "दिन", flagsSub: 'फ़्लैग एक सवाल है, आरोप नहीं, और सांसद के बारे में टिप्पणी नहीं। <a href="about.html#flags">फ़्लैग कैसे लगते हैं</a>',
    fundsTitle: "साल-दर-साल: जारी बनाम ख़र्च",
    footer: 'डेटा: <a href="https://mplads.mospi.gov.in/">MPLADS ई-साक्षी</a>। इसमें सांख्यिकी और कार्यक्रम कार्यान्वयन मंत्रालय, भारत सरकार का डेटा है। राज्य के कुल आँकड़े: <a href="https://data.gov.in/government-open-data-license-india">data.gov.in</a> (GODL)। नक़्शे: <a href="https://github.com/datameet/maps">DataMeet</a>। किसी सरकारी संस्था, दल या उम्मीदवार से संबद्ध नहीं।',
    showTableShort: "तालिका",
  },
};

T.en.lakh = "lakh"; T.hi.lakh = "लाख";
T.en.months = "en-IN"; T.hi.months = "hi-IN";

Object.assign(T.en, {
  navHome: "Home", navMoney: "Follow the money", navCompare: "Compare seats", navFlags: "Closer look", allSeats: "← All seats",
  homeTitle: "What happened to your MP's development fund?", findTitle: "Find your place", findPh: "Village, town or constituency",
  homeMap: "Or pick your Lok Sabha seat", moreNav: "More to explore",
  lead: (m) => `Since 2019, <strong>${cr(m.sanctioned)}</strong> has been sanctioned for local works in Madhya Pradesh. <strong>${cr(m.paid)}</strong> has been paid out, and <strong>${num(m.completed_n)}</strong> of ${num(m.sanctioned_n)} works are marked complete.`,
  doorMoney: "See who carried out the works and who was paid.", doorCompare: "All 29 seats, side by side.",
  doorFlags: (n) => `${num(n)} patterns in the records that deserve an answer.`,
  tabs: { summary: "Summary", money: "Money and works", compare: "Compared with others", flags: "Closer look" }, seatType: "constituency",
  topOnly: (k, n) => `Showing ${k} of ${num(n)}. Open a seat to see all of its own.`,
});
Object.assign(T.hi, {
  navHome: "मुख्य पृष्ठ", navMoney: "पैसे का रास्ता", navCompare: "सीटों की तुलना", navFlags: "ध्यान देने योग्य", allSeats: "← सभी सीटें",
  homeTitle: "आपके सांसद की विकास निधि का क्या हुआ?", findTitle: "अपनी जगह खोजें", findPh: "गाँव, शहर या निर्वाचन क्षेत्र",
  homeMap: "या अपनी लोकसभा सीट चुनें", moreNav: "और देखें",
  lead: (m) => `2019 से मध्य प्रदेश में स्थानीय कार्यों के लिए <strong>${cr(m.sanctioned)}</strong> स्वीकृत हुए। <strong>${cr(m.paid)}</strong> का भुगतान हुआ, और ${num(m.sanctioned_n)} में से <strong>${num(m.completed_n)}</strong> कार्य पूर्ण दर्ज हैं।`,
  doorMoney: "देखें कि काम किसने किया और भुगतान किसे हुआ।", doorCompare: "सभी 29 सीटें, एक साथ।",
  doorFlags: (n) => `रिकॉर्ड में ${num(n)} बातें जिनका जवाब मिलना चाहिए।`,
  tabs: { summary: "सारांश", money: "पैसा और कार्य", compare: "बाकी सीटों से तुलना", flags: "ध्यान देने योग्य" }, seatType: "निर्वाचन क्षेत्र",
  topOnly: (k, n) => `${num(n)} में से ${k} दिख रहे हैं। किसी सीट के सभी देखने के लिए वह सीट खोलें।`,
});
Object.assign(T.en, { noType: "Type not recorded", officialType: "Official type" });
Object.assign(T.hi, { noType: "प्रकार दर्ज नहीं", officialType: "सरकारी नाम" });
// typeName: the official type without its number, the same in both languages (used in links). typeLabel: what visitors read.
const typeName = (s) => (s || "Other").replace(/^\d+(\.\d+)*\s+/, "");
const typeLabel = (n) => (n === "Other" ? t("noType") : WORK_TYPES[n]?.[lang === "hi" ? 1 : 0] || n);
const PAGES = ["money", "compare", "flags"], TABS = ["summary", "money", "compare", "flags"];
let lang = localStorage.getItem("jh-lang") || "en";
let kind = "PC";
let metric = "pnc";
let selected = null;
const state = {};
const $ = (s) => document.querySelector(s);
const t = (k) => T[lang][k] ?? T.en[k] ?? k;
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const crore = (r) => (r / 1e7).toLocaleString("en-IN", { maximumFractionDigits: 1 });
const cr = (r) => `₹${crore(r)} ${t("crore")}`;
const amt = (r) => (r == null || isNaN(r) ? "—" : Math.abs(r) >= 1e7 ? cr(r) : Math.abs(r) >= 1e5
  ? `₹${(r / 1e5).toLocaleString("en-IN", { maximumFractionDigits: 1 })} ${t("lakh")}` : "₹" + Math.round(r).toLocaleString("en-IN"));
const rs = (r) => (r == null ? "—" : "₹" + Math.round(r).toLocaleString("en-IN"));
const pct = (x) => (x == null ? "—" : `${Math.round(100 * x)}%`);
const num = (n) => (n ?? 0).toLocaleString("en-IN");
const SEV = { high: 0, medium: 1, info: 2 };
const ev = (f) => (typeof f.evidence === "string" ? JSON.parse(f.evidence) : f.evidence || {});
const nm = (c) => (c ? (lang === "hi" && c.name_hi ? c.name_hi : c.name) : "");

// The measures the map, ranking and comparison strips can show. All come from summary.metrics.
const METRICS = {
  pnc: { get: (m) => m.pnc_share, pct: true, n: (m) => `${num(m.pnc_n)} / ${num(m.pnc_base)} ${t("worksN")}` },
  stuck: { get: (m) => m.stuck_share, pct: true, n: (m) => `${num(m.stuck_n)} / ${num(m.stuck_base)} ${t("worksN")}` },
  done: { get: (m) => (m.sanctioned_n ? m.completed_n / m.sanctioned_n : null), pct: true, n: (m) => `${num(m.completed_n)} / ${num(m.sanctioned_n)} ${t("worksN")}` },
  vendor: { get: (m) => m.top_vendor_share, pct: true, n: (m) => esc(m.top_vendor || "") },
  paid: { get: (m) => m.paid, pct: false, n: (m) => `${num(m.paid_n)} ${t("worksN")}` },
};
const fmtM = (k, v) => (v == null ? t("noData") : METRICS[k].pct ? pct(v) : cr(v));

function niceStep(x) {
  const p = 10 ** Math.floor(Math.log10(x)), n = x / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
}

// Scale for a measure: a nice top value, five equal classes, the state average.
function scaleOf(k) {
  const M = state.summary.metrics || {};
  const seats = Object.keys(M).filter((id) => id !== "_state");
  const vals = seats.map((id) => METRICS[k].get(M[id])).filter((v) => v != null);
  const avg = k === "paid" ? vals.reduce((a, b) => a + b, 0) / (vals.length || 1) : METRICS[k].get(M._state || {});
  const mx = Math.max(...vals, avg || 0, 1e-9);
  const step = niceStep(mx / 5);
  const top = METRICS[k].pct ? Math.min(1, Math.ceil(mx / step) * step) : Math.ceil(mx / step) * step;
  return { top, avg, cls: (v) => (v == null ? -1 : Math.min(4, Math.floor((v / top) * 5))), seats };
}
const seqVar = (i) => (i < 0 ? "var(--nodata)" : `var(--seq-${i + 1})`);

async function load() {
  const get = (f) => fetch(`data/${f}`).then((r) => r.json());
  [state.cons, state.alloc, state.summary, state.meta, state.pcGeo, state.acGeo, state.cAlloc] = await Promise.all([
    get("constituencies.json"), get("state_allocation.json"), get("summary.json").catch(() => ({ seats: {}, rules: {}, metrics: {} })),
    get("meta.json"), get("mp_parliamentary.geojson"), get("mp_assembly.geojson"),
    get("allocations.json").catch(() => []),
  ]);
  Object.values(state.summary.rules).forEach((r) => r.top.forEach((f) => (f.ev = ev(f))));
  state.seatCache = {};
  state.byId = Object.fromEntries(state.cons.map((c) => [c.id, c]));
  readHash();
  render();
}

// #money, #compare, #flags: pages. #MP-PC-10?tab=money&view=map&payee=9318&work=... : a seat, its tab, filters and an open work
function readHash() {
  const [id, q] = location.hash.slice(1).split("?");
  state.page = PAGES.includes(id) ? id : state.byId[id] ? "seat" : "home";
  selected = state.page === "seat" ? id : null;
  if (!selected) return;
  kind = state.byId[id].kind;
  const p = Object.fromEntries(new URLSearchParams(q || ""));
  state.openWork = p.work;
  const { tab, view } = p;
  ["work", "tab", "view"].forEach((k) => delete p[k]);
  X.F = p;
  X.view = ["flow", "net", "map", "all"].includes(view) ? view : "flow";
  state.tab = TABS.includes(tab) ? tab : q ? "money" : "summary";   // links from before the tabs carried filters only
  if (state.byId[id].kind === "AC" && !q) X.F = { ac: id };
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
function showPage() {
  const page = state.page;
  document.querySelectorAll("[data-page]").forEach((el) => (el.hidden = el.dataset.page !== page));
  document.querySelectorAll("[data-nav]").forEach((a) => (a.dataset.nav === page ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
  $("#tooltip").hidden = true;
  const name = page === "seat" ? nm(state.byId[selected]) : page === "home" ? "" : t({ money: "navMoney", compare: "navCompare", flags: "navFlags" }[page]);
  document.title = (name ? name + " · " : "") + "Jan Hisab · जन हिसाब";
  ({ home: renderHome, money: () => { renderPipe(); renderState(); renderFunds(); }, compare: renderCompare, flags: renderFlags, seat: renderPanel })[page]();
}

function renderHome() {
  const m = (state.summary.metrics || {})._state;
  $("#lead").innerHTML = m ? t("lead")(m) : "";
  const n = Object.values(state.summary.rules).reduce((a, r) => a + r.count, 0);
  $("#doors").innerHTML = [["money", t("navMoney"), t("doorMoney")], ["compare", t("navCompare"), t("doorCompare")], ["flags", t("flagsTitle"), t("doorFlags")(n)]]
    .map(([p, h, d]) => `<a class="card door" href="#${p}"><strong>${esc(h)}</strong><span class="muted">${esc(d)}</span></a>`).join("");
  const el = $("#home-map"), { W, H, d } = projection(state.pcGeo), size = (11.5 * W) / Math.min(W, el.clientWidth || W);
  const fs = state.pcGeo.features;
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="group" aria-label="${esc(t("homeMap"))}">${fs.map((f) =>
    `<path d="${d(f)}" data-id="${f.properties.id}" tabindex="0" role="link" aria-label="${esc(label(state.byId[f.properties.id]))}"/>`).join("")}</svg>`;
  const svg = el.querySelector("svg");
  el.querySelectorAll("path").forEach((p) => {
    p.addEventListener("click", () => select(p.dataset.id));
    p.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); select(p.dataset.id); } });
    hover(p, () => `<strong>${esc(label(state.byId[p.dataset.id]))}</strong>`);
  });
  if (el.clientWidth < 480) return;            // too small for names; the search box and a tap still work
  svg.insertAdjacentHTML("beforeend", [...el.querySelectorAll("path")].map((p) => {
    const b = p.getBBox();
    return `<text x="${(b.x + b.width / 2).toFixed(1)}" y="${(b.y + b.height / 2 + 4).toFixed(1)}" text-anchor="middle" font-size="${size.toFixed(1)}">${esc(nm(state.byId[p.dataset.id]))}</text>`;
  }).join(""));
}

function renderPipe() {
  const m = (state.summary.metrics || {})._state;
  if (!m) return;
  pipe($("#pipe"), m);
}

function pipe(el, m) {
  const st = [["recommended", m.recommended, m.recommended_n], ["sanctioned", m.sanctioned, m.sanctioned_n],
    ["paid", m.paid, m.paid_n], ["completed", m.completed, m.completed_n]];
  const max = Math.max(...st.map((s) => s[1]), 1);
  el.innerHTML = st.map(([k, v, n], i) => {
    const w = (72 * v) / max;
    const prev = i ? ` <span class="muted">· ${pct(v / st[i - 1][1])}<span class="long"> ${t("ofPrev")}</span></span>` : "";
    return `<li data-i="${i}"><div class="lab">${t("stage")[k]}<small>${num(n)} ${t("worksN")}</small></div>
      <div class="track" style="--w:${w.toFixed(2)}"><div class="bar" style="background:var(--ord-${i + 1})"></div>
      <span class="val"><strong>${cr(v)}</strong>${prev}</span></div></li>`;
  }).join("");
  el.querySelectorAll("li").forEach((li) => {
    const [k, v, n] = st[+li.dataset.i];
    hover(li, () => `<strong>${t("stage")[k]}</strong><br>${rs(v)}<br>${num(n)} ${t("worksN")}`);
  });
}

// ------------------------------------------------------------ map + ranking
function renderCompare() {
  $("#metric-seg").innerHTML = Object.keys(METRICS).map((k) =>
    `<button type="button" data-metric="${k}" aria-pressed="${k === metric}">${t("metric")[k]}</button>`).join("");
  $("#metric-seg").querySelectorAll("button").forEach((b) => b.addEventListener("click", () => { metric = b.dataset.metric; renderCompare(); }));
  $("#metric-desc").textContent = t("metricDesc")[metric] + (kind === "AC" ? " · " + t("acShade") : "");
  renderMap();
  renderRank();
}

function projection(geo) {
  const all = geo.features.flatMap((f) => rings(f.geometry)).flat();
  const lons = all.map((p) => p[0]), lats = all.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...lons), Math.max(...lons), Math.min(...lats), Math.max(...lats)];
  const k = Math.cos((((y0 + y1) / 2) * Math.PI) / 180);
  const W = 700, H = Math.round((W * (y1 - y0)) / ((x1 - x0) * k));
  const px = (p) => `${(((p[0] - x0) * k) / ((x1 - x0) * k) * W).toFixed(1)},${(((y1 - p[1]) / (y1 - y0)) * H).toFixed(1)}`;
  return { W, H, d: (f) => rings(f.geometry).map((r) => "M" + r.map(px).join("L") + "Z").join("") };
}

function renderMap() {
  const geo = kind === "PC" ? state.pcGeo : state.acGeo;
  const M = state.summary.metrics || {};
  const sc = scaleOf(metric);
  const pcOf = (id) => (kind === "PC" ? id : state.byId[id]?.pc_id);
  const { W, H, d: shape } = projection(geo);
  const paths = geo.features.map((f) => {
    const d = shape(f);
    const id = f.properties.id, m = M[pcOf(id)];
    const v = m ? METRICS[metric].get(m) : null, c = sc.cls(v);
    return `<path d="${d}" data-id="${id}" tabindex="0" aria-label="${esc(label(state.byId[id]))}: ${fmtM(metric, v)}" class="${c < 0 ? "nodata" : ""}" style="fill:${seqVar(c)}"/>`;
  });
  $("#map").innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Map of Madhya Pradesh constituencies">${paths.join("")}</svg>`;
  const svg = $("#map svg");
  $("#map").querySelectorAll("path").forEach((p) => {
    p.addEventListener("click", () => select(p.dataset.id));
    p.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); select(p.dataset.id); } });
    p.addEventListener("pointerenter", () => { svg.appendChild(p); const a = svg.querySelector(".active"); if (a && a !== p) svg.appendChild(a); });
    hover(p, () => {
      const c = state.byId[p.dataset.id], m = M[pcOf(p.dataset.id)];
      const v = m ? METRICS[metric].get(m) : null;
      return `<strong>${esc(label(c))}</strong>${kind === "AC" ? `<br><span class="muted">${esc(label(state.byId[c.pc_id]))}</span>` : ""}
        <br>${t("metric")[metric]}: <strong>${fmtM(metric, v)}</strong>${m ? `<br><span class="muted">${METRICS[metric].n(m)}</span>` : ""}
        <br><span class="muted">${t("stateAvg")}: ${fmtM(metric, sc.avg)}</span>`;
    });
  });
  markActive();
  // legend: five classes plus no data
  const fmtB = (v) => (METRICS[metric].pct ? `${Math.round(v * 100)}%` : crore(v));
  $("#scale").innerHTML = [0, 1, 2, 3, 4].map((i) => `<span style="--c:var(--seq-${i + 1})">${fmtB((sc.top * i) / 5)}–${fmtB((sc.top * (i + 1)) / 5)}</span>`).join("")
    + `<span class="nd" style="--c:var(--nodata)">${t("noData")}</span>`;
  document.querySelectorAll("[data-kind]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.kind === kind));
  $("#cons-list").innerHTML = state.cons.filter((c) => c.kind === kind).map((c) => `<option value="${esc(label(c))}"></option>`).join("");
}

function renderRank() {
  const M = state.summary.metrics || {};
  const sc = scaleOf(metric);
  const rows = state.cons.filter((c) => c.kind === "PC")
    .map((c) => ({ c, m: M[c.id], v: M[c.id] ? METRICS[metric].get(M[c.id]) : null }))
    .sort((a, b) => (b.v ?? -1) - (a.v ?? -1));
  const avgPos = `${((100 * (sc.avg || 0)) / sc.top).toFixed(1)}%`;
  const el = $("#rank");
  el.style.setProperty("--avg", `calc(${avgPos} * .78)`);
  el.innerHTML = `<li class="head" aria-hidden="true"><span></span><span class="avg-lab"><span>${t("stateAvg")} ${fmtM(metric, sc.avg)}</span></span></li>`
    + rows.map(({ c, v }) => `<li><button type="button" data-id="${c.id}">
      <span class="nm">${esc(nm(c))}</span>
      <span class="tr"><span class="b" style="width:${((78 * (v || 0)) / sc.top).toFixed(2)}%;background:${seqVar(sc.cls(v))}"></span><span class="v">${fmtM(metric, v)}</span></span>
    </button></li>`).join("");
  el.querySelectorAll("button").forEach((b) => {
    b.addEventListener("click", () => select(b.dataset.id));
    hover(b, () => { const m = M[b.dataset.id]; return `<strong>${esc(label(state.byId[b.dataset.id]))}</strong><br>${t("metric")[metric]}: <strong>${fmtM(metric, m && METRICS[metric].get(m))}</strong>${m ? `<br><span class="muted">${METRICS[metric].n(m)}</span>` : ""}`; });
  });
  $("#rank-table").innerHTML = `<table><thead><tr><th>${t("lsSeat")}</th><th>${esc(t("metric")[metric])}</th><th></th></tr></thead><tbody>${rows
    .map(({ c, m, v }) => `<tr><td>${esc(label(c))}</td><td>${fmtM(metric, v)}</td><td>${m ? METRICS[metric].n(m) : ""}</td></tr>`).join("")}</tbody></table>`;
  markActive();
}

function markActive() {
  const pc = selected && (state.byId[selected]?.kind === "PC" ? selected : state.byId[selected]?.pc_id);
  const svg = $("#map svg");
  $("#map").querySelectorAll("path").forEach((p) => {
    const on = p.dataset.id === selected;
    p.classList.toggle("active", on);
    if (on && svg) svg.appendChild(p);
  });
  $("#rank").querySelectorAll("button").forEach((b) => b.classList.toggle("active", b.dataset.id === pc));
}

function rings(g) {
  if (!g) return [];
  return g.type === "Polygon" ? g.coordinates : g.coordinates.flat();
}

function label(c) {
  if (!c) return "";
  return c.kind === "AC" ? `${c.number}. ${nm(c)} (${c.district})` : `${c.number}. ${nm(c)}`;
}

// Open a seat's own page. F: filters to start with (they show on the "money" tab).
function select(id, F, view = "flow") {
  const c = state.byId[id];
  selected = id; kind = c.kind;
  X.F = F || (c.kind === "AC" ? { ac: id } : {});
  X.view = view; X.shown = 15;
  state.page = "seat"; state.tab = F ? "money" : "summary";
  writeHash(null, true);
  showPage();
  scrollTo(0, 0);
}

// ------------------------------------------------------------ selected seat
function renderPanel() {
  const c = state.byId[selected];
  if (!c) return;
  const res = c.reserved === "GEN" ? t("gen") : t(c.reserved);
  const pcId = c.kind === "PC" ? c.id : c.pc_id;
  let extra = "";
  if (c.kind === "PC") {
    const acs = state.cons.filter((a) => a.pc_id === c.id);
    extra = `<dt>${t("assemblySeats")}</dt><dd><div class="chips">${acs.map((a) => `<button type="button" data-go="${a.id}">${esc(nm(a))}</button>`).join("")}</div></dd>`;
  } else {
    const pc = state.byId[c.pc_id];
    extra = `<dt>${t("lsSeat")}</dt><dd><div class="chips"><button type="button" data-go="${pc.id}">${esc(label(pc))}</button></div></dd>`;
  }
  const al = state.cAlloc.filter((a) => a.constituency_id === pcId && String(a.financial_year).startsWith("cumulative"))
    .sort((a, b) => String(b.financial_year).localeCompare(String(a.financial_year)))[0];
  const alloc = al ? `<dt>${t("mpName")}</dt><dd>${esc(al.representative || "")}</dd>
    <dt>${t("allocLimit")}</dt><dd>${cr(al.entitled)} <span class="muted">· <a href="${esc(al.source_url)}">eSAKSHI</a></span></dd>` : "";
  $("#panel").innerHTML = `<h2>${esc(label(c))} <span class="tag">${esc(res)}</span></h2>
    <dl class="kv">${alloc}${extra}</dl>
    ${state.summary.seats[pcId] ? "" : `<p class="empty">${t("noWorks")}</p>`}`;
  $("#panel").querySelectorAll("[data-go]").forEach((b) => b.addEventListener("click", () => select(b.dataset.go)));
  loadSeat(c, pcId);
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
      prepSeat(d);
      state.seatCache[pcId] = d;
    } catch (e) { box.innerHTML = `<p class="empty">${t("loadFailed")}</p>`; return; }
  }
  if (state.byId[selected] !== c) return;     // the visitor moved on while this loaded
  renderDetail(c, state.seatCache[pcId]);
}

function renderDetail(c, seat) {
  const { works, flags, payments: pays, byWork } = seat;
  const box = $("#detail");
  if (!works.length) { box.hidden = true; box.innerHTML = ""; return; }
  box.hidden = false;
  const pc = c.kind === "PC" ? c : state.byId[c.pc_id];
  const m = (state.summary.metrics || {})[pc.id];
  const sum = (a, k) => a.reduce((s, x) => s + (x[k] || 0), 0);
  const tenures = [...new Set(works.map((w) => w.tenure || "—"))].sort();
  const trows = tenures.map((tn) => {
    const ws = works.filter((w) => (w.tenure || "—") === tn);
    return `<tr><td>${esc(tn)}</td><td class="num">${ws.length}</td><td class="num">${rs(sum(ws, "sanctioned_amount"))}</td><td class="num">${rs(sum(ws, "spent_amount"))}</td></tr>`;
  }).join("");

  // by type of work: top 8 + Other
  const bySec = {};
  works.forEach((w) => { const v = w.sanctioned_amount ?? 0; if (!v) return; const s = (bySec[typeLabel(typeName(w.sector))] ||= { v: 0, n: 0 }); s.v += v; s.n++; });
  let secs = Object.entries(bySec).sort((a, b) => b[1].v - a[1].v);
  if (secs.length > 8) {
    const rest = secs.slice(7).reduce((a, [, x]) => ({ v: a.v + x.v, n: a.n + x.n }), { v: 0, n: 0 });
    secs = [...secs.slice(0, 7), [t("other"), rest]];
  }
  const smax = Math.max(...secs.map((s) => s[1].v), 1);
  const secHtml = secs.map(([s, x]) => `<li><span>${esc(s)}</span><span class="num">${amt(x.v)} · ${x.n}</span>
      <span class="hb"><span style="width:${((100 * x.v) / smax).toFixed(1)}%"></span></span></li>`).join("");

  // who was paid most
  const total = sum(pays, "amount");
  const byV = {};
  pays.forEach((p) => { const v = (byV[p.vendor_name] ||= { amount: 0, n: 0 }); v.amount += p.amount; v.n++; });
  const top = Object.entries(byV).sort((a, b) => b[1].amount - a[1].amount).slice(0, 6);
  const vmax = top.length ? top[0][1].amount : 1;
  const vendors = top.map(([v, x]) => `<li><span>${esc(v)}</span><span class="num">${amt(x.amount)} · ${pct(x.amount / total)}</span>
      <span class="hb"><span style="width:${((100 * x.amount) / vmax).toFixed(1)}%;background:var(--series-2)"></span></span></li>`).join("");

  const tab = state.tab === "flags" && !flags.length ? "summary" : state.tab;
  const body = {
    summary: () => `<h4>${t("pipeTitle")}</h4><ul class="pipe" id="seat-pipe"></ul>
    <details class="table-view"><summary>${t("showTableShort")}</summary><table class="tbl"><thead><tr><th>${t("tenure")}</th><th class="num">${t("worksCount")}</th><th class="num">${t("sanctioned")}</th><th class="num">${t("paid")}</th></tr></thead><tbody>${trows}</tbody></table></details>
    <div class="viz-grid">
      <div><h4>${t("sectorsTitle")}</h4><ul class="hbars">${secHtml}</ul></div>
      <div><h4>${t("topVendors")}</h4><ul class="hbars">${vendors}</ul></div>
    </div>
    <h4>${t("monthlyTitle")}</h4><div class="chart months" id="months"></div>`,
    money: () => `<div id="explore"></div>`,
    compare: () => `<h4>${t("compareTitle")}</h4><p class="muted sub-note">${t("compareNote")}</p><div id="strips"></div>`,
    flags: () => `<p class="muted sub-note">${t("flagsSub")}</p>${groupFlags(flags)}`,
  };
  box.innerHTML = `${c.kind === "AC" ? `<p class="muted sub-note">${t("acNote")} ${esc(label(pc))}.</p>` : ""}
    <div class="tabs" role="group">${TABS.filter((k) => k !== "flags" || flags.length).map((k) =>
      `<button type="button" data-tab="${k}" aria-pressed="${k === tab}">${t("tabs")[k]}${k === "flags" ? ` <span class="count">${flags.length}</span>` : ""}</button>`).join("")}</div>
    ${body[tab]()}
    <p class="source">${t("dataSourceNote")} <a href="https://mplads.mospi.gov.in/">eSAKSHI</a></p>`;
  box.querySelectorAll("[data-tab]").forEach((b) => b.addEventListener("click", () => { state.tab = b.dataset.tab; writeHash(null, true); renderDetail(c, seat); $(`[data-tab="${b.dataset.tab}"]`).focus({ preventScroll: true }); }));
  if (tab === "summary") { if (m) pipe(box.querySelector("#seat-pipe"), m); drawMonths(box.querySelector("#months"), pays); }
  if (tab === "compare") drawStrips(box.querySelector("#strips"), pc.id);
  X.seat = seat; X.pcId = pc.id;
  renderExplore();
  if (state.openWork) { openWork(state.openWork); state.openWork = null; }
  wireFlags(box);
}

// One row per measure: every seat as a dot, this seat highlighted, state average as a line.
function drawStrips(el, pcId) {
  const M = state.summary.metrics || {};
  el.innerHTML = ["pnc", "stuck", "done", "vendor"].map((k) => `<div class="strip" data-k="${k}"><span>${t("metric")[k]}</span><svg></svg></div>`).join("");
  el.querySelectorAll(".strip").forEach((row) => {
    const k = row.dataset.k, sc = scaleOf(k), svg = row.querySelector("svg");
    const W = Math.max(160, svg.clientWidth || 300), pad = 8;
    const x = (v) => pad + ((W - 2 * pad) * v) / sc.top;
    svg.setAttribute("viewBox", `0 0 ${W} 34`);
    const pts = sc.seats.map((id) => ({ id, v: METRICS[k].get(M[id]) })).filter((p) => p.v != null).sort((a, b) => a.v - b.v);
    const placed = [];
    let g = `<line class="base" x1="${pad}" x2="${W - pad}" y1="22" y2="22"/>`;
    pts.forEach((p) => {                       // nudge overlapping dots up or down
      const cx = x(p.v);
      let dy = 0;
      for (const o of [0, -6, 6, -12]) { if (!placed.some((q) => Math.abs(q.cx - cx) < 7 && q.dy === o)) { dy = o; break; } }
      placed.push({ cx, dy });
      if (p.id !== pcId) g += `<circle class="d" cx="${cx.toFixed(1)}" cy="${22 + dy}" r="3.5"/>`;
      g += `<circle class="hit" data-id="${p.id}" cx="${cx.toFixed(1)}" cy="${22 + dy}" r="7"/>`;
    });
    g += `<line class="avg" x1="${x(sc.avg)}" x2="${x(sc.avg)}" y1="12" y2="32"/>`;
    const me = M[pcId] && METRICS[k].get(M[pcId]);
    if (me != null) {
      const mx = x(me);
      g += `<circle class="me" cx="${mx}" cy="22" r="6.5"/><text x="${Math.min(W - 18, Math.max(18, mx))}" y="9" text-anchor="middle">${pct(me)}</text>`;
    }
    svg.innerHTML = g;
    svg.querySelectorAll(".hit").forEach((h) => {
      hover(h, () => `<strong>${esc(label(state.byId[h.dataset.id]))}</strong><br>${t("metric")[k]}: ${pct(METRICS[k].get(M[h.dataset.id]))}<br><span class="muted">${t("stateAvg")}: ${pct(sc.avg)}</span>`);
      h.style.cursor = "pointer";
      h.addEventListener("click", () => select(h.dataset.id));
    });
  });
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

// ------------------------------------------------------------ flags with mini charts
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

function flagMini(f) {
  const e = f.ev;
  if (f.rule === "work_cost_outlier" && e.unit_cost && e.peer_p10 != null) {
    const lo = Math.min(e.peer_p10, e.unit_cost) / 1.6, hi = Math.max(e.peer_p90, e.unit_cost) * 1.6;
    const W = 300, x = (v) => 10 + ((W - 20) * Math.log(v / lo)) / Math.log(hi / lo);
    const bx0 = x(e.peer_p10), bx1 = x(e.peer_p90), me = x(e.unit_cost), mid = (bx0 + bx1) / 2;
    return `<div class="mini"><svg viewBox="0 0 ${W} 58" role="img" aria-label="${esc(t("thisWork"))} ${amt(e.unit_cost)}; ${esc(t("usual"))} ${amt(e.peer_p10)}–${amt(e.peer_p90)}">
      <rect class="band" x="${bx0}" y="22" width="${Math.max(3, bx1 - bx0)}" height="12" rx="4"/>
      <line class="med" x1="${x(e.peer_median)}" x2="${x(e.peer_median)}" y1="18" y2="38"/>
      <text x="${Math.min(W - 4, Math.max(4, mid))}" y="52" text-anchor="${mid < 90 ? "start" : mid > W - 90 ? "end" : "middle"}">${t("usual")} ${amt(e.peer_p10)}–${amt(e.peer_p90)}</text>
      <line class="med" x1="${me}" x2="${me}" y1="16" y2="28" style="stroke-dasharray:2 2"/>
      <circle class="me" cx="${me}" cy="28" r="7"/>
      <text class="strong" x="${Math.min(me, W - 4)}" y="11" text-anchor="${me > W - 90 ? "end" : me < 90 ? "start" : "middle"}">${t("thisWork")} ${amt(e.unit_cost)}${(e.quantity || 1) > 1 ? ` ${t("perItem")}` : ""} · ${Math.round(e.unit_cost / e.peer_median)}×</text>
    </svg></div>`;
  }
  if ((f.rule === "paid_not_completed" || f.rule === "stalled_work") && e.share != null)
    return miniPair([[t("thisSeat"), e.share, "var(--serious)"], [t("stateAvg"), e.state_share, "var(--dot)"]]);
  if (f.rule === "vendor_share" && e.total)
    return miniPair([[`<span title="${esc(e.vendor)}">${esc(e.vendor)}</span>`, e.amount / e.total, "var(--series-2)"]]);
  if (f.rule === "same_day_cluster") {
    const days = (e.days || []).slice().sort((a, b) => String(a.date).localeCompare(String(b.date)));
    const mx = Math.max(...days.map((d) => d.works), 1), W = 300, bw = Math.min(34, (W - 8) / Math.max(days.length, 1) - 4);
    const cols = days.map((d, i) => {
      const h = Math.max(2, (44 * d.works) / mx), x0 = 4 + i * (bw + 4), r = Math.min(4, h / 2, bw / 2);
      return `<path d="M${x0},62 v${-(h - r)} q0,${-r} ${r},${-r} h${bw - 2 * r} q${r},0 ${r},${r} v${h - r} z" fill="var(--series-2)"><title>${esc(d.date)}: ${d.works} ${t("worksN")}, ${amt(d.total)}</title></path>
        <text class="strong" x="${x0 + bw / 2}" y="${58 - h}" text-anchor="middle">${d.works}</text>`
        + (days.length <= 6 ? `<text x="${x0 + bw / 2}" y="76" text-anchor="middle">${new Date(d.date).toLocaleDateString(t("months"), { day: "numeric", month: "short" })}</text>` : "");
    }).join("");
    return `<div class="mini"><div class="chips facts"><span>${num((e.works || []).length)} ${t("worksN")}</span><span>${amt(e.total)}</span><span>${esc(typeLabel(typeName(e.sector)))}</span></div>
      <svg viewBox="0 0 ${W} 80" role="img" aria-label="${days.map((d) => `${d.date}: ${d.works}`).join(", ")}">${cols}</svg></div>`;
  }
  return "";
}

function flagCard(f, seat) {
  const c = seat && state.byId[f.ev.constituency_id];
  return `<div class="flag ${esc(f.severity)}"><div class="fhead">${c ? `<button type="button" class="seatlink" data-go="${c.id}">${esc(nm(c))}</button>` : ""}<span class="sev">${esc(t("sev")[f.severity] || f.severity)}</span></div>
      ${flagMini(f)}
      <div class="why" tabindex="0">${esc((lang === "hi" && f.explanation_hi) || f.explanation)}</div>
      <div class="links">${f.ev.source_url ? `<a href="${esc(f.ev.source_url)}">${t("source")}</a>` : ""}<a class="reply" href="${replyHref(f)}">${t("replyLink")}</a></div></div>`;
}

function groupFlags(flags, seat = false) {
  const by = {};
  flags.forEach((f) => (by[f.rule] ||= []).push(f));
  const order = Object.keys(by).sort((a, b) => SEV[by[a][0].severity] - SEV[by[b][0].severity] || by[b].length - by[a].length);
  return order.map((r) => {
    const fs = by[r], head = fs.slice(0, 3), rest = fs.slice(3);
    return `<section class="fgroup"><h4>${esc(t("ruleTitle")[r] || r)} <span class="count">${fs.length}</span> <span class="info" data-rule="${r}" tabindex="0" aria-label="${esc(t("rules")[r] || "")}">ⓘ</span></h4>
      <div class="fcards">${head.map((f) => flagCard(f, seat)).join("")}</div>
      ${rest.length ? `<details><summary>${t("showAll")} (${fs.length})</summary><div class="fcards">${rest.map((f) => flagCard(f, seat)).join("")}</div></details>` : ""}</section>`;
  }).join("");
}

function wireFlags(root) {
  root.querySelectorAll(".info").forEach((i) => hover(i, () => esc(t("rules")[i.dataset.rule] || "")));
  root.querySelectorAll(".why").forEach((w) => w.addEventListener("click", () => w.classList.toggle("open")));
  root.querySelectorAll("[data-go]").forEach((b) => b.addEventListener("click", () => select(b.dataset.go)));
}

function renderFlags() {
  const rules = Object.entries(state.summary.rules)
    .sort((a, b) => SEV[a[1].severity] - SEV[b[1].severity] || b[1].count - a[1].count);
  if (!rules.length) { $("#flags").innerHTML = `<p class="muted">${t("noFlags")}</p>`; return; }
  $("#flags").innerHTML = rules.map(([r, x], i) => `<details class="fold" ${i ? "" : "open"}><summary><strong>${esc(t("ruleTitle")[r] || r)}</strong> <span class="count">${x.count}</span>
      <span class="muted">${esc(t("rules")[r] || "")}</span></summary><div class="fcards">${x.top.slice(0, 6).map((f) => flagCard(f, true)).join("")}</div>${x.count > Math.min(6, x.top.length) ? `<p class="muted sub-note">${t("topOnly")(Math.min(6, x.top.length), x.count)}</p>` : ""}</details>`).join("");
  wireFlags($("#flags"));
}

// ------------------------------------------------------------ year-by-year funds chart (data.gov.in)
function renderFunds() {
  const rows = state.alloc.filter((r) => r.scheme === "MPLADS");
  $("#h-funds").closest("section").hidden = !rows.length;
  if (!rows.length) return;
  $("#fund-legend").innerHTML = `<span style="--c:var(--series-1)">${t("released")}</span><span style="--c:var(--series-2)">${t("spent")}</span>`;
  const W = Math.max(300, Math.min(1000, $("#fund-chart").clientWidth || 720));
  const H = W < 500 ? 220 : 260, m = { t: 26, r: 8, b: 40, l: 44 };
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
    g += `<g class="col" data-i="${i}"><rect class="hit" x="${cx - band / 2}" y="${m.t}" width="${band}" height="${ih}"/>`
      + bar(r.released, cx - bw - gap / 2, "--series-1") + bar(r.spent, cx + gap / 2, "--series-2")
      + `<text x="${cx}" y="${H - m.b + 18}" text-anchor="middle">${r.as_of ? fy + "*" : fy}</text></g>`;
  });
  g += `<line class="axis" x1="${m.l}" x2="${W - m.r}" y1="${y(0)}" y2="${y(0)}"/>`;
  $("#fund-chart").innerHTML = `<svg viewBox="0 0 ${W} ${H}">${g}</svg>`;
  $("#fund-chart").querySelectorAll(".col").forEach((el) => {
    const r = rows[+el.dataset.i];
    hover(el, () => `<strong>${r.financial_year}</strong>${r.as_of ? ` <span class="muted">(${t("partial")} ${r.as_of})</span>` : ""}<br>
      <span class="sw" style="background:var(--series-1)"></span>${t("released")}: ${cr(r.released)}<br>
      <span class="sw" style="background:var(--series-2)"></span>${t("spent")}: ${cr(r.spent)} (${pct(r.spent / r.released)})`);
  });
  $("#fund-table").innerHTML = `<table><thead><tr><th>${t("year")}</th><th>${t("released")}</th><th>${t("recommended")}</th><th>${t("sanctioned")}</th><th>${t("spent")}</th></tr></thead><tbody>${rows
    .map((r) => `<tr><td>${r.financial_year}${r.as_of ? ` (${t("partial")} ${r.as_of})` : ""}</td><td>${crore(r.released)}</td><td>${crore(r.recommended)}</td><td>${crore(r.sanctioned)}</td><td>${crore(r.spent)}</td></tr>`)
    .join("")}</tbody></table><p class="source">₹ ${t("crore")}</p>`;
  const s = rows[0];
  $("#fund-source").innerHTML = `${t("source")}: <a href="${esc(s.source_url)}">${esc(s.source_title)}</a>, data.gov.in (GODL).${rows.some((r) => r.as_of) ? ` * ${t("partial")} ${rows.find((r) => r.as_of).as_of}.` : ""}`;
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
document.querySelectorAll("[data-kind]").forEach((b) => b.addEventListener("click", () => {
  kind = b.dataset.kind; renderCompare();
}));
$("#search").addEventListener("change", (e) => {
  const v = e.target.value.trim().toLowerCase();
  const pool = state.cons.filter((c) => c.kind === kind);
  const c = pool.find((c) => label(c).toLowerCase() === v)
    || pool.find((c) => c.name.toLowerCase() === v || c.name_hi === v)
    || pool.find((c) => c.name.toLowerCase().startsWith(v))
    || pool.find((c) => c.name.toLowerCase().includes(v) || (c.name_hi || "").includes(v))
    || pool.find((c) => (c.district || "").toLowerCase().includes(v));
  if (c) { e.target.value = ""; select(c.id); }
});

let rz, lastW = innerWidth;
addEventListener("resize", () => {
  if (innerWidth === lastW) return;            // ignore mobile address-bar resizes
  lastW = innerWidth;
  clearTimeout(rz);
  rz = setTimeout(() => { if (!state.alloc) return; showPage(); }, 150);
});

addEventListener("hashchange", () => { if (!state.byId) return; if ($("#work").open) $("#work").close(); readHash(); showPage(); scrollTo(0, 0); });
addEventListener("DOMContentLoaded", load);
