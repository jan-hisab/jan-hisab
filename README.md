# Jan Hisab (जन हिसाब)

Where is public money going in my constituency, and which patterns are worth a closer look?

Jan Hisab is a free, open-source pipeline (and soon a website) that brings together
public-fund data for every constituency, starting with **Madhya Pradesh**
(29 Lok Sabha and 230 Vidhan Sabha seats), and flags anomalies that deserve an explanation.

> A flag is a question, not an accusation. Every number links to the official record it came from.

## What it does today

* Loads MP constituency boundaries (DataMeet) and maps assembly seats to their parent Lok Sabha seats
* Imports **MPLADS works** and **purchase / contract award** records from CSV/Excel exports
  (official portal downloads, data.gov.in, or RTI replies typed into a spreadsheet)
* Sorts purchase lines into comparable item types (English + Hindi keywords, `config/categories.json`)
* Runs anomaly rules (`config/rules.json`):

| Rule | What it catches |
|---|---|
| `price_outlier` | Unit price far above what other offices paid for the same item (the ₹-lakhs-sofa case) |
| `single_bid` | Large contracts awarded with only one bid |
| `short_bid_window` | Tenders open for very few days |
| `split_purchase` | Several orders just under a limit, same buyer, vendor and item, close together |
| `march_rush` | Large awards in the last month of the financial year |
| `vendor_concentration` | One vendor getting most of an office's business |
| `unspent_funds` | Money released but mostly not spent |
| `stalled_work` | Works sanctioned long ago, still not complete |
| `work_cost_outlier` | Works costing far more than similar works |
| `paid_not_completed` | Works paid in full over a year ago, still not marked complete (one summary per constituency) |
| `overpaid_work` | Payments against a work exceeding its sanctioned cost |
| `same_day_cluster` | Many works of one kind paid to one vendor on the same day |
| `vendor_share` | One vendor receiving a large share of an MP's fund payments |

* Checks **every Lok Sabha seat in India** for what stands out, without AI or fixed limits for names (`janhisab/india.py`, `janhisab/standout.py`):
  * **one name unlike the others**: every payee is ranked against the others in its state on six tests (share of a seat's money, separate
    offices that rely on it, different works at one price, copied descriptions, speed of payment, late completion). The ranks are combined,
    then shuffled 4,000 times; a name is listed only if luck explains at most one in twenty of the list
  * **works no one can tell apart**: one office entered five or more works in a seat with word for word the same description
  * **two prices in one seat** for what reads as the same item
* Fetches official MPLADS state totals for MP from data.gov.in
* Exports JSON for a static, bilingual (English/हिंदी) website in `site/`: MPLADS chart,
  clickable map of all Lok Sabha and Vidhan Sabha seats, flags and methodology

## Website and automatic refresh

`.github/workflows/refresh.yml` runs every 6 hours (and on demand from the Actions tab):

1. downloads all MPLADS works, sanctions, completions and payments for Madhya Pradesh from the
   eSAKSHI public dashboard API, plus state totals from data.gov.in (`python -m janhisab refresh`);
2. refuses to publish if the download looks incomplete, so the site keeps its last good data;
3. runs the flag rules and writes the site data (`site/data/`, one file per Lok Sabha seat);
4. archives the raw downloads to GitHub Releases (`archive-YYYY-MM`, one file per day);
5. publishes `site/` to GitHub Pages, once the repository is public
   (then set Settings → Pages → Source: GitHub Actions).

Generated data is not committed, so the repository does not grow with every refresh.
To preview locally:

```bash
python -m janhisab refresh site/data     # about 3 minutes, needs internet
cd site && python -m http.server 8000     # open http://localhost:8000
```

## Quick start

```bash
pip install -r requirements.txt
python -m janhisab init
python -m janhisab fetch-state-mplads      # real data from data.gov.in
python -m janhisab import-mplads data/samples/demo_mplads_works_SYNTHETIC.csv
python -m janhisab import-purchases data/samples/demo_purchases_SYNTHETIC.csv --source DEMO
# real Rewa MPLADS data (eSAKSHI exports in data/sources/esakshi/)
python -m janhisab import-esakshi-limit data/sources/esakshi/allocated_limit_rewa_2026-12-17.xlsx --as-of 2026-12-17
python -m janhisab import-esakshi-works data/sources/esakshi/*_rewa_1?ls_*.csv
python -m janhisab flags
python -m janhisab export site/data
pytest
```

Use `--lakhs` when a file reports amounts in lakhs (common in MPLADS reports).

## The front page

`site/index.html`, `simple.js`, `simple.css`: all of India. One box (seat, MP or state), then plain sentences about what does not add up. Rules for changing it:

* a card is an amount, one line, at most one short sentence and one picture. Reasons, innocent explanations and the works are behind "See more"
* two pictures only, both with the same facts as text: the **network** (`site/network.js`: who gave money to whom, the ministry in the centre and each
  hop a ring further out) and the **block** (`site/pictures.js`: one amount cut into its works, by person, office, kind of work, seat or year, to scale).
  No axes, no statistics
* the network opens as it is touched: a circle opens its largest links, 8 at a time (6 on a phone), and `+12` on it says how many are left. Circles and lines can
  be dragged. Sizes grow with the amount, within limits, so the words carry the exact sums. One line is one fact: all the money between the two, from every seat
* the network ends at the names paid: no public record says whom a payee paid next. Never draw a line that is not in the record
* every question has its own address (`#s/bihar.siwan/s12345`), which is what "Share" sends
* all wording is in `TXT`, English and Hindi; colour tells how much there is to ask (`level()` in `graph.py`): blue nothing found, orange at least a tenth of the money, red more than half of it and at least ₹1 crore, grey not rated. The shape tells the type: MP a pin, district a diamond, office a square, names paid round

Data: `python -m janhisab india` downloads every state (about an hour, one request at a time; run it again to go on after a stop) and writes
`site/data/india/`. `--raw FOLDER` reads tables already saved. The scheduled job does this once a day and keeps the result between runs.

Why an office or a payee has its colour is worked out by `janhisab/reasons.py`: each is compared on a few signs with others like it in its state, and only what is far from them is shown.
The network is written by `janhisab/graph.py`, which also explains the files: a district's file (`near/`) has every link of its offices, a seat's file those of its
MPs, a payee's file those of the payee. Payees paid less than ₹1 lakh in all are counted but not named.

### Who is who

Counting links means nothing if two payees are mixed up, or one is counted as two. The record has no PAN, GST number or address, and names
repeat: "Rajendra Singh" has more than fifty vendor numbers. `janhisab/resolve.py` takes two numbers as one payee only when

* they share a name **and** a paying office, and fewer than 0.002 unrelated namesakes would be expected there, or
* they share a registered company name ("Pvt Ltd", "Limited"), which the law keeps unique.

Names are compared as written and as they sound, so "Neelawati Devi" and "NILAWATI DEVI", or "Contruction" and "Constructions", can be one payee, on the same
condition: one office paid both and the name is rare. A person's name with a letter missing or another vowel is only a "maybe", because "Nirmal" and "Nirmala"
are two people.

A "maybe" is shown as a hint and not counted. To decide such pairs by hand: `python -m janhisab review payee-review.html --raw data/raw/india/<day>` writes a private page
with both sides and their full names (never publish it), and `python -m janhisab reviewed answers.txt` adds the answers to `config/same_payee.json`, as pairs of
vendor numbers. These decisions go before the rules at every update. The Madhya Pradesh pages do not use this: they count by vendor number and say when a name appears again.

Dealing the names out at random inside each state shows how often this goes wrong: at most about 6% of the joins made through an office. Weaker matches are
shown as "May be the same" and never counted. Payees paid by several offices have their own page (`#p/3584`), and the start page lists those
paid from most seats. An MP who served two terms is one person.

**Private people have initials only**, in the files as well as on the page; firms and public bodies are written in full. The record does not say who is a person,
so `janhisab/people.py` goes by the words of the name, and takes a name for a person when in doubt. "Ramesh Patel, contractor" and "M/s Ramesh Patel" are people too.
`config/firm_names.json` lists firms whose name gives no sign of it; an AI assistant picked them from the names alone and nobody has checked them. This holds for
the front page and the Madhya Pradesh pages. Descriptions of works stay as the record has them, and some mention people. The raw downloads (Releases) and the sample
tables in `data/sources` are copies of the official record, with the names in full.

## The Madhya Pradesh pages (`mp.html`)

The visitor steers. The site opens with a search box and a few things to pick, and shows nothing else until something is picked.

* **Look up** (`#`, `#MP-PC-10`, `#look?kind=...&seat=MP-PC-10&by=stage`): one page for everything. Each pick (a seat, a place, a kind of work,
  a name that was paid, a stage, a year, an MP's term) narrows the money and is added to the path at the top; `by` is how the rest is shown.
  Picks can be made in any order, and Back undoes one. "Use my location" finds the seat on the visitor's own device; the position is not sent anywhere.
* **Worth asking about** (`#flags`): names, seats and works with a question, in order of money or name, never of concern. A name opens with its
  payments over time and its share beside everyone else's, and with what could explain it.
* **One work** (`...&work=ID`): suggested, approved, paid and where it stands, with an RTI letter filled in.
* **Compare seats** (`#compare`), a seat's **full list of works** with a village map, filters and CSV (`#MP-PC-10?tab=money`), and the **network of a name** (`#follow`).
* **Colour**: Passbook blue everywhere. Orange means one thing only, that something is worth asking about, so do not use it for anything else.
* **Files**: `strings.js` (all wording, English and Hindi), `look.js` (Look up and Worth asking about), `story.js` (Compare seats and a seat's page of works),
  `explore.js` (the list of works, one work, place search), `follow.js` (the network), `app.js` (loading, addresses, shared helpers).
* **Data** (`site/data/`): `look.json` (every approved work and payment, compact), `titles.json`, `asks.json` (the questions), `summary.json`, and one file per seat.

## Following the money

* **Flow, network, village map and every-work views** (`site/explore.js`) share one filter per seat; links such as
  `#MP-PC-10?payee=9318` or `#MP-PC-10?work=...` open the same view for anyone.
* **Kinds of payee** (`config/payee_kinds.json`): names sorted by keyword into state corporations, local bodies,
  departments and others. Edit the patterns to fix a wrong sorting.
* **Village matching** (`janhisab/places.py`): finds the village, town or block named in each work, by sound and typing
  distance, within the same district and Lok Sabha seat. Ambiguous names are left unplaced.
* **Village list** (`data/gazetteer/`): villages (official lists for 36 of 55 districts, OpenStreetMap names for the rest) with OpenStreetMap positions. It changes rarely; rebuild it
  with `python -m janhisab.gazetteer`.

## Data sources (Madhya Pradesh)

| Data | Source | Status |
|---|---|---|
| MP funds | data.gov.in (state totals) | **live** |
| MP funds by constituency / work | mplads.mospi.gov.in (eSAKSHI) | **live**, every 6 hours (public dashboard API); CSV import kept as a fallback |
| Village lists | eSAKSHI public form (district > tehsil > village) | 36 of 55 districts; the rest use OpenStreetMap village names |
| Village and town positions | OpenStreetMap, through Overture Maps (ODbL) | loaded |
| MLA funds (₹3 crore/MLA/year since 2022) | MP Vidhan Sabha / Planning, Economics & Statistics Dept., district collectorates, RTI | to investigate |
| State tenders & awards | mptenders.gov.in | CSV import ready; site appears to block non-Indian IPs, scraper must run from India |
| Central tenders & awards | eprocure.gov.in (CPPP) | CSV import ready, scraper pending |
| GeM orders | gem.gov.in | CSV import ready; blocks non-Indian IPs, scraper must run from India |
| Audit findings | CAG reports on MP | planned |

## Collecting data

* **RTI toolkit** (`docs/rti/`): bilingual Hindi/English templates for MLA fund works, MPLADS works,
  an office's purchase register (the "₹ lakhs sofa" question) and first appeals, with filing guidance for MP.
* **Data-entry templates** (`templates/`): spreadsheets whose columns load straight into the importers.
* **CPPP** award results need a captcha per search, so they are collected by hand, not scraped.

## Principles

1. **Source everything.** Every row keeps `source_url`; archive the original documents.
2. **Explainable rules only.** No black-box "fraud scores".
3. **Right of reply.** Officials and vendors can respond; replies are shown beside flags.
4. **Protect citizens.** Minimal personal data (DPDP Act 2023); anonymous reporting.

## Licences

Code: MIT, except `site/vendor/` (d3, ISC; Anek fonts, SIL Open Font License). Village positions: © OpenStreetMap contributors, ODbL. Boundary data: see `data/boundaries/README.md`. Government data reused under the
Government Open Data License – India (GODL) with attribution.
