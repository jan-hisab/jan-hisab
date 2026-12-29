// The front page, for all of India. Type a seat, an MP or a state; read what does not add up, in plain sentences.
// Addresses: # (start), #s/<seat>, #s/<seat>/<question> (that question open; this is what the share button sends),
// #s/<seat>/@<payee> (that payee lit in the network), #p/<payee> (everyone linked to one payee).
// Data (data/india, written by janhisab/india.py): index.json, top.json, hubs.json, seat/<id>.json, payee/<id>.json. near/<id>.json has the links that network.js opens.
// The pictures are in network.js and pictures.js.
"use strict";

const TXT = {
  en: {
    other: "हिंदी", title: "What happened to your MP’s fund?",
    lead: "Every MP gets public money for local works. Type your seat and see what does not add up.",
    ph: "Your seat, MP or state", none: "Nothing found. Try another spelling.", loading: "Loading…", failed: "This did not load.", again: "Try again",
    topT: "From across India", back: "Search again", mp: "MP", mps: "MPs", before: "before",
    count: (n) => (n === 1 ? "1 thing to ask about" : `${n} things to ask about`),
    zero: "Our checks found nothing unusual here. That does not prove everything is fine.",
    noMoney: "The record shows no payments here yet.",
    see: "See more", less: "Close", share: "Share", copied: "Link copied", all: (n) => `Show all ${n}`, reply: "Reply or report an error",
    in: (s, y) => `${s}, ${y}`, cr: "crore", lakh: "lakh",
    nworks: (n) => (n === 1 ? "1 work" : `${num(n)} works`),
    net: { title: "Who gave money to whom", hint: "Money moves out from the centre. Touch a shape to open more of its links. Drag shapes and lines to move them.", hintP: "Money moves in to the centre. Touch a shape to open more of its links. Drag shapes and lines to move them.",
      gov: "Central government", unnamed: "Not named", kinds: ["Central government", "MP", "District", "Office", "Paid"], risk: ["Nothing unusual found", "Some to ask about", "Ask first"], unrated: "Not rated", blue: "Little or nothing unusual", little: "Less than a tenth to ask about",
      whyT: ["What there is to ask about", "Why it is orange", "Why it is red"], part: (n, all) => `${n} of these ${all} works`,
      one: (n) => `A lot of money to one name, ${n}.`, dear: (a, b) => `${a} each here; ${b} each for the other.`, seeWorks: "See these works", moreWhy: (n) => (n === 1 ? "1 more group of works" : `${num(n)} more groups of works`),
      rule: [(a, p) => `${a}, ${p} of its money, is in the works below. That is less than a tenth, so it stays blue.`, (a, p) => `${a}, ${p} of its money, is in the works below. That is at least a tenth, so it is orange.`, (a, p) => `${a}, ${p} of its money, is in the works below. That is more than half, and at least ₹1 crore, so it is red.`],
      noSign: "On no single sign is it far from others like it in its state; many of them do the same. It has this colour because of the amount.", theWorks: "The works to ask about", thisName: "This name", thisOffice: "This office", bigName: "The biggest name in an average seat", others1: (s, o) => `${o ? "Similar offices" : "Similar names"}${s ? ` in ${s}` : ""}, average`, days: (n) => (n === 1 ? "1 day" : `${num(n)} days`),
      rare: (n, d) => (n < 1 ? `None of them is as ${d ? "fast" : "high"}.` : `Only ${n} in 100 of them ${n === 1 ? "is" : "are"} as ${d ? "fast" : "high"}.`),
      sign: { same: (x) => `${x.k === x.n ? `All of its ${x.n}` : `${x.k} of its ${x.n}`} works have a copied description`, one: (x) => (x.office ? `${x.p} of its money went to one name` : `It got ${x.p} of all that ${x.seat} paid to private names`), under: (x) => `${x.k === x.n ? `All of its ${x.n}` : `${x.k} of its ${x.n}`} works were approved for just under a round sum`,
        late: (x) => `${x.k === x.n ? `All ${x.n}` : `${x.k} of ${x.n}`} works were paid in full, but not marked complete within six months`, fast: (x) => `Paid in about ${x.d === 1 ? "1 day" : `${x.d} days`} after approval` },
      askWhy: { same: (w) => `The same words${w ? `, like “${w}”,` : ""} are used five times or more, so the list does not show which work is which. Ask for the place of each one.`, one: () => "Ask how this name was chosen, and who else could compete.", under: (m) => `The commonest sum is ${m}. It may be a budget fitted to a limit. Ask if one big job was split into small ones.`,
        late: () => "Ask to see the finished works.", fast: () => "Ask who checked the work before it was paid." },
      twice: "Some works are in more than one group.", noProof: "These are reasons to ask, not proof of wrongdoing.",
      risks: "Red: more than half of its money, and at least ₹1 crore, is worth asking about. Orange: at least a tenth of it is. We rate offices and those they paid, not MPs or districts. A colour is not proof of wrongdoing.", ends: "Dotted end: whom this name paid next is not public.", totals: "Every amount is the total from all seats. Private people are shown by their initials.",
      zoomIn: "Zoom in", zoomOut: "Zoom out", fit: "Show all", full: "Full screen", reset: "Start again", bend: "Drag to bend this line",
      more: (n) => (n === 1 ? "1 more link." : `${num(n)} more links.`), none: "All its links are open.", openMore: (n) => `Open ${n} more`, close: "Close these", detail: "Details", others: (n) => `And ${num(n)} more.`, small: (n, m) => `It also paid ${num(n)} ${n === 1 ? "name" : "names"} less than ₹1 lakh each, ${m} in all. They are not named here.`,
      role: ["The ministry sets the money aside for each MP.", "The MP picks the works.", "The district authority approves the works.", "This office gives out the work and orders the payment.", "This name was paid."], body: "It looks like a public body, which may have hired others.",
      act: [, "Set aside for works this MP picks.", "The MP picked these works; the district authority approved them.", "This office was given these works, and paid for them.", "Paid for these works."],
      left: [, (m) => `${m} not used yet`, (m) => `${m} approved, not paid`], from: "Money came from", to: "Money went to", why: "What for", when: "When", seats: "From which seats",
      like: (l) => `May also be in the record as ${l.join("; or ")}. We do not count them together.`,
      dark1: "Whom it paid next is not public.", links: "Open its own page", open: (s) => `Open ${s}` },
    hubT: "Paid from the most seats", hubP: "Each ray is a seat. Many links can be normal: a big maker sells ambulances everywhere. A small firm with many is worth a look.",
    hub: (s, o) => `${s} ${s === 1 ? "seat" : "seats"}, ${num(o)} ${o === 1 ? "office" : "offices"}`, moreHubs: "Show more", hubPaid: (a, n) => `${a} for ${num(n)} works`, seatsT: "Which seats paid it",
    numbers: (n) => `The government lists it under ${n} vendor numbers. We count them as one, because they share a name and a paying office, or a registered company name, or because a person checked them.`,
    maybeT: "May be the same", maybeP: "The same or nearly the same name, but not enough to be sure. We do not count these together unless a person has checked them.",
    whoNote: "The record has no PAN, GST number or address. Two payees with one name stay apart here unless there is good evidence.",
    cutBy: "Divide the money by", cuts: { who: "Who got it", office: "Which office paid", what: "What for", seat: "Which seat", when: "Year approved", done: "Finished?" }, others: "Others",
    square: "Each square is a work. Touch one to see it.", each: (m) => `${m} each`, extra: (n) => `The coloured part, over ${n} works, makes the amount above.`,
    same: (q) => `${q.n} works, one description`,
    sameBody: (q) => (/^(n ?\/? ?a|nil|na|test|\W*)$/i.test(q.words.trim()) ? `One office described ${q.n} works only as “${q.words}”. The public list does not say what or where they are.` : `All ${q.n} say “${short(q.words)}”. The public list does not tell one from another, so it cannot be used to check each one.`),
    name: (q) => `All to one name: ${q.name}`,
    nameBody: (q, here) => (here ? `In all, ${money(q.amount)} for ${q.n} works in ${q.seats.length} seats.` : ""),
    oddT: "What is unusual",
    facts: {
      share: (q) => `It got ${pc(q.share)} of what ${seatOf(q.share_seat)?.[1] || "the seat"} paid to private names.`,
      offices: (q) => (q.offices === 1 ? "One office gave it at least half of such money." : `${q.offices} offices, as named in the record, each gave it at least half of such money.`),
      price: (q) => `${q.price_n} different works were approved at almost the same sum, ${money(q.price_at)}.`,
      copied: (q) => `${q.copied_n} of its ${q.n} works share a description with others.`,
      speed: (q) => `It was paid in about ${q.days} days. Similar works in the state take about ${q.days_usual}.`,
      late: (q) => `${q.late_n} of ${q.late_of} works were paid in full, but marked complete over six months later or not at all.`,
    },
    price: (q) => `Similar item, ${pc(q.ratio - 1)} dearer`,
    fineT: "It may be fine if", worksT: "The works", first: (n, a) => `The ${n} largest of ${a}`,
    fine: { same: "it was one bulk order, and the office keeps the list of places.", name: "few firms work in the area, or one tender covered all the works.", price: "the size or quality was different, or rates changed with time." },
    done: "marked complete", open: "not marked complete",
    note: "This is a question, not an accusation. The MP suggests works; district offices approve them and choose who is paid.",
    foot: (d) => `From the government’s <a href="https://mplads.mospi.gov.in/">MPLADS records</a>, ${d}. A question here is not an accusation. <a href="about.html">How it works</a> · <a href="mp.html">Madhya Pradesh in detail</a> · <a href="mailto:janhisab@proton.me">Contact</a>`,
  },
  hi: {
    other: "English", title: "आपके सांसद की निधि का क्या हुआ?",
    lead: "हर सांसद को स्थानीय कामों के लिए सरकारी पैसा मिलता है। अपनी सीट लिखें और देखें कि क्या मेल नहीं खाता।",
    ph: "सीट, सांसद या राज्य (अंग्रेज़ी में)", none: "कुछ नहीं मिला। दूसरी वर्तनी लिखकर देखें।", loading: "लोड हो रहा है…", failed: "यह लोड नहीं हुआ।", again: "फिर कोशिश करें",
    topT: "देश भर से", back: "फिर से खोजें", mp: "सांसद", mps: "सांसद", before: "पहले",
    count: (n) => `पूछने लायक ${n} ${n === 1 ? "बात" : "बातें"}`,
    zero: "हमारी जाँच में यहाँ कुछ असामान्य नहीं मिला। इससे यह साबित नहीं होता कि सब ठीक है।",
    noMoney: "रिकॉर्ड में यहाँ अभी कोई भुगतान नहीं है।",
    see: "और देखें", less: "बंद करें", share: "शेयर करें", copied: "लिंक कॉपी हुआ", all: (n) => `सभी ${n} दिखाएँ`, reply: "जवाब दें या ग़लती बताएँ",
    in: (s, y) => `${s}, ${y}`, cr: "करोड़", lakh: "लाख",
    nworks: (n) => `${num(n)} काम`,
    net: { title: "किसने किसे पैसा दिया", hint: "पैसा बीच से बाहर की ओर जाता है। किसी आकार को छुएँ, उसके और संबंध खुलेंगे। आकार और रेखाएँ खींचकर हटाई जा सकती हैं।", hintP: "पैसा बीच की ओर आता है। किसी आकार को छुएँ, उसके और संबंध खुलेंगे। आकार और रेखाएँ खींचकर हटाई जा सकती हैं।",
      gov: "केंद्र सरकार", unnamed: "नाम नहीं", kinds: ["केंद्र सरकार", "सांसद", "ज़िला", "कार्यालय", "जिसे भुगतान हुआ"], risk: ["कुछ असामान्य नहीं मिला", "कुछ पूछने लायक", "सबसे पहले पूछें"], unrated: "आँका नहीं गया", blue: "असामान्य कुछ नहीं, या बहुत कम", little: "दसवें हिस्से से कम पूछने लायक",
      whyT: ["इसमें पूछने लायक क्या है", "यह नारंगी क्यों है", "यह लाल क्यों है"], part: (n, all) => `इन ${all} में से ${n} काम`,
      one: (n) => `एक ही नाम को बहुत पैसा: ${n}।`, dear: (a, b) => `यहाँ ${a} प्रति नग; दूसरी जगह ${b} प्रति नग।`, seeWorks: "ये काम देखें", moreWhy: (n) => `कामों के ${num(n)} और समूह`,
      rule: [(a, p) => `इसके पैसे का ${p}, यानी ${a}, नीचे के कामों में है। यह दसवें हिस्से से कम है, इसलिए यह नीला है।`, (a, p) => `इसके पैसे का ${p}, यानी ${a}, नीचे के कामों में है। यह कम से कम दसवाँ हिस्सा है, इसलिए यह नारंगी है।`, (a, p) => `इसके पैसे का ${p}, यानी ${a}, नीचे के कामों में है। यह आधे से ज़्यादा है, और कम से कम ₹1 करोड़ है, इसलिए यह लाल है।`],
      noSign: "किसी एक बात में यह राज्य के ऐसे ही दूसरों से बहुत अलग नहीं है; उनमें से कई ऐसा ही करते हैं। इसका रंग राशि की वजह से है।", theWorks: "जिन कामों के बारे में पूछें", thisName: "यह नाम", thisOffice: "यह कार्यालय", bigName: "औसत सीट का सबसे बड़ा नाम", others1: (s, o) => `${s ? `${s} के ` : ""}ऐसे ही दूसरे ${o ? "कार्यालय" : "नाम"}, औसत`, days: (n) => `${num(n)} दिन`,
      rare: (n, d) => (n < 1 ? `उनमें से कोई इतना ${d ? "तेज़" : "ऊपर"} नहीं।` : `उनमें से 100 में सिर्फ़ ${n} इतने ${d ? "तेज़" : "ऊपर"} हैं।`),
      sign: { same: (x) => `इसके ${x.k === x.n ? `सभी ${x.n}` : `${x.n} में से ${x.k}`} कामों का विवरण दोहराया हुआ है`, one: (x) => (x.office ? `इसके पैसे का ${x.p} एक ही नाम को गया` : `${x.seat} ने निजी नामों को जितना दिया, उसका ${x.p} इसे मिला`), under: (x) => `इसके ${x.k === x.n ? `सभी ${x.n}` : `${x.n} में से ${x.k}`} काम किसी गोल राशि से ज़रा कम के हैं`,
        late: (x) => `${x.k === x.n ? `सभी ${x.n}` : `${x.n} में से ${x.k}`} कामों का पूरा भुगतान हुआ, पर वे छह महीने में पूरे दर्ज नहीं हुए`, fast: (x) => `मंज़ूरी के लगभग ${x.d} दिन में भुगतान` },
      askWhy: { same: (w) => `वही शब्द${w ? `, जैसे “${w}”,` : ""} पाँच या ज़्यादा बार लिखे गए हैं, इसलिए सूची से पता नहीं चलता कि कौन सा काम कौन सा है। हर काम की जगह पूछें।`, one: () => "पूछें कि यह नाम कैसे चुना गया, और कौन मुकाबला कर सकता था।", under: (m) => `सबसे आम राशि ${m} है। हो सकता है बजट किसी सीमा के हिसाब से बना हो। पूछें कि क्या एक बड़े काम को छोटे कामों में बाँटा गया।`,
        late: () => "पूरे हुए काम दिखाने को कहें।", fast: () => "पूछें कि भुगतान से पहले काम की जाँच किसने की।" },
      twice: "कुछ काम एक से ज़्यादा समूहों में हैं।", noProof: "ये पूछने के कारण हैं, गड़बड़ी का सबूत नहीं।",
      risks: "लाल: आधे से ज़्यादा पैसा, और कम से कम ₹1 करोड़, पूछने लायक है। नारंगी: कम से कम दसवाँ हिस्सा। हम कार्यालयों और भुगतान पाने वालों को आँकते हैं, सांसदों या ज़िलों को नहीं। रंग गड़बड़ी का सबूत नहीं है।", ends: "बिंदीदार सिरा: इस नाम ने आगे किसे पैसा दिया, यह सार्वजनिक नहीं।", totals: "हर राशि सभी सीटों का जोड़ है। आम लोगों के नाम के सिर्फ़ पहले अक्षर दिखाए गए हैं।",
      zoomIn: "बड़ा करें", zoomOut: "छोटा करें", fit: "सब दिखाएँ", full: "पूरी स्क्रीन", reset: "फिर से शुरू", bend: "रेखा मोड़ने के लिए खींचें",
      more: (n) => `${num(n)} और संबंध।`, none: "इसके सभी संबंध खुले हैं।", openMore: (n) => `${n} और खोलें`, close: "इन्हें बंद करें", detail: "विवरण", others: (n) => `और ${num(n)}।`, small: (n, m) => `इसने ${num(n)} और नामों को ₹1 लाख से कम दिए, कुल ${m}। उनके नाम यहाँ नहीं हैं।`,
      role: ["मंत्रालय हर सांसद के लिए पैसा रखता है।", "सांसद काम चुनते हैं।", "ज़िला प्राधिकरण कामों को मंज़ूरी देता है।", "यह कार्यालय काम सौंपता है और भुगतान का आदेश देता है।", "इस नाम को भुगतान हुआ।"], body: "यह कोई सरकारी संस्था लगती है, जिसने आगे दूसरों से काम कराया हो सकता है।",
      act: [, "इस सांसद के चुने कामों के लिए रखा गया।", "सांसद ने ये काम चुने; ज़िला प्राधिकरण ने मंज़ूरी दी।", "ये काम इस कार्यालय को मिले और इसने भुगतान कराया।", "इन कामों के लिए भुगतान।"],
      left: [, (m) => `${m} अभी बाकी`, (m) => `${m} मंज़ूर, भुगतान बाकी`], from: "पैसा यहाँ से आया", to: "पैसा यहाँ गया", why: "किस लिए", when: "कब", seats: "किन सीटों से",
      like: (l) => `शायद रिकॉर्ड में इस नाम से भी है: ${l.join("; या ")}। हम इन्हें साथ नहीं गिनते।`,
      dark1: "इसने आगे किसे पैसा दिया, यह सार्वजनिक नहीं।", links: "इसका अपना पृष्ठ खोलें", open: (s) => `${s} खोलें` },
    hubT: "सबसे ज़्यादा सीटों से भुगतान", hubP: "हर किरण एक सीट है। ज़्यादा संबंध सामान्य भी हो सकते हैं: बड़ी कंपनी हर जगह एंबुलेंस बेचती है। छोटी फ़र्म के ज़्यादा संबंध देखने लायक हैं।",
    hub: (s, o) => `${s} सीटें, ${num(o)} कार्यालय`, moreHubs: "और दिखाएँ", hubPaid: (a, n) => `${num(n)} कामों के लिए ${a}`, seatsT: "किन सीटों ने भुगतान किया",
    numbers: (n) => `सरकारी सूची में इसके ${n} वेंडर नंबर हैं। हम इन्हें एक मानते हैं, क्योंकि नाम और भुगतान करने वाला कार्यालय एक है, या कंपनी का पंजीकृत नाम एक है।`,
    maybeT: "शायद यही हो", maybeP: "नाम एक या लगभग एक है, पर यक़ीन से कहने लायक सबूत नहीं। जब तक कोई व्यक्ति जाँच न ले, हम इन्हें साथ नहीं गिनते।",
    whoNote: "रिकॉर्ड में PAN, GST नंबर या पता नहीं है। ठोस सबूत न हो तो एक नाम वाले दो लोग यहाँ अलग रखे जाते हैं।",
    cutBy: "पैसे को बाँटकर देखें", cuts: { who: "किसे मिला", office: "किस कार्यालय ने दिया", what: "किस लिए", seat: "कौन सी सीट", when: "मंज़ूरी का साल", done: "पूरा हुआ?" }, others: "बाकी",
    square: "हर खाना एक काम है। देखने के लिए छुएँ।", each: (m) => `${m} प्रति नग`, extra: (n) => `${n} कामों में रंगीन हिस्सा जोड़ें तो ऊपर की राशि बनती है।`,
    same: (q) => `${q.n} काम, एक ही विवरण`,
    sameBody: (q) => (/^(n ?\/? ?a|nil|na|test|\W*)$/i.test(q.words.trim()) ? `एक कार्यालय ने ${q.n} कामों का विवरण सिर्फ़ “${q.words}” लिखा। सार्वजनिक सूची से पता नहीं चलता कि वे क्या हैं और कहाँ हैं।` : `सभी ${q.n} में “${short(q.words)}” लिखा है। सार्वजनिक सूची से एक को दूसरे से अलग नहीं पहचाना जा सकता, इसलिए उससे हर काम की जाँच नहीं हो सकती।`),
    name: (q) => `सब एक ही नाम को: ${q.name}`,
    nameBody: (q, here) => (here ? `कुल ${q.seats.length} सीटों में ${q.n} कामों के लिए ${money(q.amount)}।` : ""),
    oddT: "क्या असामान्य है",
    facts: {
      share: (q) => `${seatOf(q.share_seat)?.[1] || "सीट"} में निजी नामों को मिले पैसे का ${pc(q.share)} इसे मिला।`,
      offices: (q) => (q.offices === 1 ? "एक कार्यालय ने ऐसे पैसे का कम से कम आधा इसे दिया।" : `रिकॉर्ड में दर्ज ${q.offices} कार्यालयों ने ऐसे पैसे का कम से कम आधा इसे दिया।`),
      price: (q) => `${q.price_n} अलग-अलग काम लगभग एक ही राशि, ${money(q.price_at)}, पर मंज़ूर हुए।`,
      copied: (q) => `इसके ${q.n} में से ${q.copied_n} कामों का विवरण दूसरों से शब्दशः मिलता है।`,
      speed: (q) => `इसे लगभग ${q.days} दिन में भुगतान हुआ। राज्य में ऐसे कामों में लगभग ${q.days_usual} दिन लगते हैं।`,
      late: (q) => `${q.late_of} में से ${q.late_n} कामों का पूरा भुगतान हो गया, पर वे छह महीने से ज़्यादा बाद पूरे दर्ज हुए, या अब तक नहीं हुए।`,
    },
    price: (q) => `मिलती-जुलती चीज़, ${pc(q.ratio - 1)} महँगी`,
    fineT: "यह ठीक भी हो सकता है, अगर", worksT: "काम", first: (n, a) => `${a} में से ${n} सबसे बड़े`,
    fine: { same: "यह एक थोक ऑर्डर था और जगहों की सूची कार्यालय के पास है।", name: "इलाके में कम फ़र्में काम करती हैं, या सभी कामों का एक ही टेंडर हुआ।", price: "आकार या गुणवत्ता अलग थी, या समय के साथ दरें बदलीं।" },
    done: "पूरा दर्ज", open: "पूरा दर्ज नहीं",
    note: "यह एक सवाल है, आरोप नहीं। सांसद काम सुझाते हैं; ज़िला कार्यालय मंज़ूरी देते हैं और तय करते हैं कि भुगतान किसे हो।",
    foot: (d) => `सरकार के <a href="https://mplads.mospi.gov.in/">MPLADS रिकॉर्ड</a> से, ${d}। यहाँ पूछा गया सवाल आरोप नहीं है। <a href="about.html">यह कैसे काम करता है</a> · <a href="mp.html">मध्य प्रदेश विस्तार से</a> · <a href="mailto:janhisab@proton.me">संपर्क</a>`,
  },
};

let hubs = null, allHubs = false;
// some browsers and viewers allow no storage at all; the page works without it
const stored = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* not remembered */ } } };
let lang = stored.get("jh-lang") || (/^hi/.test(navigator.language) ? "hi" : "en"), index = null, home = null, typed = "", all = false, turn = 0;
const seats = {}, payees = {}, $ = (s) => document.querySelector(s), S = () => TXT[lang];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const num = (n) => n.toLocaleString("en-IN"), pc = (x) => `${Math.round(100 * x)}%`, rupees = (n) => `₹${num(Math.round(n))}`;
const money = (n) => { const f = (v) => v.toLocaleString("en-IN", { maximumFractionDigits: v >= 100 ? 0 : 1 }); return n >= 1e7 ? `₹${f(n / 1e7)} ${S().cr}` : n >= 1e5 ? `₹${f(n / 1e5)} ${S().lakh}` : rupees(n); };
const get = (f) => fetch(`data/india/${f}`).then((r) => { if (!r.ok) throw new Error(`${f} ${r.status}`); return r.json(); });
const fold = (s) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9\u0900-\u097f]+/g, " ").trim();
const seatOf = (id) => index.find((r) => r[0] === id);
// names typed in capitals are easier to read in ordinary letters; short forms without vowels stay
const nice = (s) => (s && s === s.toUpperCase() ? s.split(" ").map((w) => (/^[^AEIOU]+$/.test(w) && !/^(LTD|PVT|SMT|SHRI|DR)\.?$/.test(w) ? w : w[0] + w.slice(1).toLowerCase())).join(" ") : s);
const short = (t) => (t.length > 90 ? `${t.slice(0, 88).trim()}…` : t);
const date = (d) => d && new Date(`${d}T00:00`).toLocaleDateString(lang === "hi" ? "hi-IN" : "en-IN", { day: "numeric", month: "short", year: "numeric" });
const years = (y) => (!y ? "" : y[0] === y[1] ? `${y[0]}` : `${y[0]}–${y[1]}`);

// ------------------------------------------------------------ one question
// here: the card is on a seat's page, so it shows what was paid in that seat. big: the largest amount on the page
function card(q, seat, open, here, big) {
  const T = S(), x = { ...q, name: nice(q.name) }, part = here && q.seats?.length > 1 ? q.in[seat] : null, sum = money(part ?? q.amount), b = here ? only(q.block, seat) : q.block;
  const text = q.q === "same" ? T.sameBody(x) : q.q === "name" ? T.nameBody(x, part != null) : "";
  const where = [(q.seats || [q.seat]).map((s) => seatOf(s)).filter(Boolean).slice(0, 3).map((r) => r[1]).join(", ") + (q.seats?.length > 3 ? ` +${q.seats.length - 3}` : ""), years(q.years)].filter(Boolean).join(", ");
  const href = `#s/${seat}/${q.id}`;
  // the largest block is the tallest; the others are to the same scale unless they would be too small to read
  const height = open ? 230 : big ? Math.max(84, Math.round((190 * (part ?? q.amount)) / big)) : 150;
  return `<article class="card${open ? " on" : ""}${q.amount >= 1e7 ? " high" : ""}" id="${esc(q.id)}"><p class="where">${esc(where)}</p><span class="sum">${sum}</span><h3>${esc(T[q.q](x))}</h3>${text ? `<p>${esc(text)}</p>` : ""}
    ${q.q === "price" ? pricesHTML(q) : blockHTML(q, b, !open, height)}
    ${open ? more(q, b) : ""}
    <div class="go"><a class="btn" href="${open ? `#s/${seat}` : href}" ${open ? `data-close="${esc(q.id)}"` : ""}>${T[open ? "less" : "see"]}</a><button type="button" class="btn" data-share="${esc(href)}" data-say="${esc(`${sum}: ${T[q.q](x)} (${where})`)}">${T.share}</button></div></article>`;
}
function more(q, b) {
  const T = S(), paid = b.works.map(() => 0), subject = `Reply / correction: ${q.id}, ${q.seat}`;
  b.cells.forEach((c) => (paid[c[0]] += c[1]));
  return `<div class="more">${q.q === "name" ? `<h4>${T.oddT}</h4><ul>${q.odd.map((k) => `<li>${esc(T.facts[k](q))}</li>`).join("")}</ul>` : ""}<h4>${T.fineT}</h4><p>${T.fine[q.q]}</p><p class="soft">${T.note}</p>
    <details><summary>${T.worksT} (${num(paid.length)})</summary>${paid.length > 60 ? `<p class="soft">${T.first(60, num(paid.length))}</p>` : ""}
    <ul class="works">${b.works.slice(0, 60).map((w, i) => `<li><span>${esc(b.title[w[0]])}</span><b>${money(paid[i])}</b><small>${[date(w[1]), T[w[2] ? "done" : "open"]].filter(Boolean).join(" · ")}</small></li>`).join("")}</ul></details>
    <p style="margin-top:14px"><a href="mailto:janhisab@proton.me?subject=${encodeURIComponent(subject)}">${T.reply}</a></p></div>`;
}
// after the page is written: draw the blocks
function paint(list, seat) {
  document.querySelectorAll("[data-pic]").forEach((el) => { const q = list.find((x) => x.id === el.dataset.pic); mountBlock(el, q, seat ? only(q.block, seat) : q.block); });
}

// ------------------------------------------------------------ the two pages
function drawHome() {
  const T = S(), list = home.home, big = Math.max(...list.filter((q) => q.q !== "price").map((q) => q.amount));
  $("#page").innerHTML = `<h1 tabindex="-1">${T.title}</h1><p>${T.lead}</p>
    <input id="q" type="search" autocomplete="off" spellcheck="false" placeholder="${T.ph}" aria-label="${T.ph}" value="${esc(typed)}"><div id="hits"></div>
    <h2>${T.topT}</h2>${list.map((q) => card(q, q.seat, false, false, big)).join("")}
    <h2>${T.hubT}</h2><p class="soft">${T.hubP}</p><ul class="hubs">${hubs.slice(0, allHubs ? 40 : 6).map(([id, n, s, o, a]) => `<li><a href="#p/${id}">${star(s)}<span><b>${esc(nice(n))}</b><small>${T.hub(s, o)}</small></span><b>${money(a)}</b></a></li>`).join("")}</ul>${allHubs || hubs.length <= 6 ? "" : `<button type="button" class="btn" id="hubs">${T.moreHubs}</button>`}`;
  $("#hubs")?.addEventListener("click", () => { allHubs = true; const y = scrollY; drawHome(); scrollTo(0, y); });
  paint(list);
  $("#q").addEventListener("input", (e) => { typed = e.target.value; hits(); });
  $("#q").addEventListener("keydown", (e) => { if (e.key === "Enter") $("#hits a")?.click(); });
  hits();
}
function hits() {
  const q = fold(typed), T = S();
  if (q.length < 2) return void ($("#hits").innerHTML = "");
  // the seat's own name first, then its MP, then its state; a name that starts with the letters before one that holds them
  const rank = (r) => { const at = (s) => { const f = fold(s); return f.startsWith(q) ? 0 : f.includes(` ${q}`) ? 1 : f.includes(q) ? 2 : 9; }; return Math.min(at(r[1]), 3 + Math.min(9, ...r[3].map(at)), 6 + at(r[2])); };
  const list = index.map((r) => [rank(r), r]).filter((x) => x[0] < 9), whole = list.some((x) => x[0] >= 6) && !list.some((x) => x[0] < 3);
  list.sort((a, b) => a[0] - b[0] || a[1][1].localeCompare(b[1][1]));
  $("#hits").innerHTML = list.length ? list.slice(0, whole ? 90 : 8).map(([, r]) => `<a href="#s/${r[0]}">${esc(r[1])}<small>${esc([r[2], r[3][0]].filter(Boolean).join(" · "))}</small></a>`).join("") : `<p>${T.none}</p>`;
}
// one payee: every seat that paid it, through which offices
function drawPayee(d) {
  const T = S(), name = nice(d.name) || T.net.unnamed;
  $("#page").innerHTML = `<a class="back" href="#">← ${T.back}</a><div class="who">${star(d.seats.length)}<h1 tabindex="-1">${esc(name)}</h1></div>
    <p class="big">${T.hub(d.seats.length, d.offices)}</p><p>${T.hubPaid(money(d.paid), d.works)}</p>${d.public ? `<p class="soft">${T.net.body}</p>` : ""}
    <h2>${T.net.title}</h2>${netHTML(d.net, true)}
    ${d.seats.length > 1 ? `<h2>${T.seatsT}</h2><ul class="go2 plain">${d.seats.slice(0, 40).map(([s, a]) => `<li><a href="#s/${s}/@${d.id}"><span>${esc(seatOf(s)?.[1] ?? "")}<small> ${esc(seatOf(s)?.[2] ?? "")}</small></span><b>${money(a)}</b></a></li>`).join("")}</ul>` : ""}
    ${d.maybe.length ? `<h2>${T.maybeT}</h2><p class="soft">${T.maybeP}</p><ul class="go2 plain">${d.maybe.map(([n, a, s]) => `<li><a href="#s/${s[0]}"><span>${esc(nice(n))}<small> ${esc(s.map((x) => seatOf(x)?.[1]).filter(Boolean).join(", "))}</small></span><b>${money(a)}</b></a></li>`).join("")}</ul>` : ""}
    <p class="soft">${d.numbers > 1 ? `${T.numbers(d.numbers)} ` : ""}${T.whoNote}</p><p class="soft">${T.note}</p><p><a href="mailto:janhisab@proton.me?subject=${encodeURIComponent(`Reply / correction: payee ${d.id}`)}">${T.reply}</a></p>`;
  mountNet($(".net"), d.net, `p/${d.id}`, null);
}
function drawSeat(d, open) {
  const T = S(), n = d.questions.length, some = all || n <= 6 || (open && d.questions.findIndex((q) => q.id === open) > 4) ? d.questions : d.questions.slice(0, 5), mps = [...new Set(d.mps.map((m) => m[1]))];
  $("#page").innerHTML = `<a class="back" href="#">← ${T.back}</a><h1 tabindex="-1">${esc(d.name)}</h1>
    <p class="soft">${esc(d.state)}${mps[0] ? ` · ${T.mp}: ${esc(mps[0])}${mps[1] ? ` (${T.before}: ${esc(mps[1])})` : ""}` : ""}</p>
    ${d.net ? `<h2>${T.net.title}</h2>${netHTML(d.net)}` : `<p>${T.noMoney}</p>`}
    ${n ? `<p class="big"><span class="ask">${T.count(n)}</span></p>` : d.paid ? `<p class="big">${T.zero}</p>` : ""}
    ${some.map((q) => card(q, d.id, q.id === open, true)).join("")}${some.length < n ? `<button type="button" class="btn full" id="all">${T.all(n)}</button>` : ""}`;
  if (d.net) mountNet($(".net"), d.net, d.id, open?.startsWith("@") ? open.slice(1) : null);
  paint(some, d.id);
  $("#all")?.addEventListener("click", () => { all = true; drawSeat(d, open); });
}

// ------------------------------------------------------------ addresses
async function go(first) {
  const [kind, id, open] = location.hash.slice(1).split("/"), my = ++turn, T = S(), page = $("#page");
  document.documentElement.lang = lang; $("#lang").textContent = T.other; $("#lang").lang = lang === "en" ? "hi" : "en";
  try {
    if (!index) page.innerHTML = `<p style="padding-top:30px">${T.loading}</p>`;
    [index, home, hubs] = await Promise.all([index || get("index.json"), home || get("top.json"), hubs || get("hubs.json")]);
    $("#foot").innerHTML = T.foot(new Date(`${home.total.date}T00:00`).toLocaleDateString(lang === "hi" ? "hi-IN" : "en-IN", { day: "numeric", month: "long", year: "numeric" }));
    if (kind === "p" && /^[a-z0-9-]+$/.test(id)) {
      payees[id] ||= await get(`payee/${id}.json`);
      if (my !== turn) return;
      drawPayee(payees[id]); document.title = `${nice(payees[id].name)} · Jan Hisab`;
    } else if (!id || !seatOf(id)) { if (my === turn) { drawHome(); document.title = "Jan Hisab · जन हिसाब"; } }
    else {
      seats[id] ||= await get(`seat/${id}.json`);
      if (my !== turn) return;
      drawSeat(seats[id], open); document.title = `${seats[id].name} · Jan Hisab`;
      if (open?.[0] === "@") scrollTo(0, Math.max(0, $(".net").getBoundingClientRect().top + scrollY - 20));
      else if (open) document.getElementById(open)?.scrollIntoView({ block: "start" });
    }
  } catch (e) {
    if (my !== turn) return;
    page.innerHTML = `<p style="padding-top:30px">${T.failed} <button type="button" class="btn" id="again">${T.again}</button></p>`;
    $("#again").addEventListener("click", () => go());
    return;
  }
  if (!open && !first) { scrollTo(0, 0); $("h1")?.focus({ preventScroll: true }); }
}
let last = location.hash.split("/")[1];
addEventListener("hashchange", async () => { const [, id, open] = location.hash.split("/"), y = scrollY, stays = id && id === last && !open; if (id !== last) all = false; last = id; await go(stays); if (stays && closed) { document.getElementById(closed)?.scrollIntoView({ block: "nearest" }); closed = null; } else if (stays) scrollTo(0, y); });
let closed = null;
document.addEventListener("click", async (e) => {
  const c = e.target.closest("[data-close]"), b = e.target.closest("[data-share]");
  if (c) closed = c.dataset.close;
  if (!b) return;
  const url = location.href.split("#")[0] + b.dataset.share, text = b.dataset.say;
  if (navigator.share) return void navigator.share({ title: "Jan Hisab", text, url }).catch(() => {});
  try { await navigator.clipboard.writeText(`${text}\n${url}`); b.textContent = S().copied; setTimeout(() => (b.textContent = S().share), 2000); } catch { location.href = `https://wa.me/?text=${encodeURIComponent(`${text}\n${url}`)}`; }
});
$("#lang").addEventListener("click", () => { lang = lang === "en" ? "hi" : "en"; stored.set("jh-lang", lang); go(true); });
go(true);
