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

## How the site is organised

One question per section, one answer in words, one picture; details open on request.

* **Home**: find your place, where all approved money in the state is now, and payments month by month.
* **A seat** (`#MP-PC-10`): one square per approved work, what for, who was paid, the flow of payments, questions, how much is left, comparison.
  Picking a kind of work or a name narrows the whole page to it.
* **Follow payments** (`#follow`): a trail that starts with one name and its payments. Each pick adds the next step: who carried out the
  work, who else was paid on its works, their payments, or the same name in another seat (by eSAKSHI's vendor id, or our grouping of
  state corporations, and the page says which). What is already on screen never moves.
* **All seats** (`#compare`, one measure on a map and as a list), **Questions** (`#flags`, the published flags, with what could explain each) and the state's spending (`#money`).
* **The money bar** always adds up to 100% of approved money. Its three colours mean the same thing everywhere:
  paid and marked complete, paid and not marked complete, approved and not paid yet.
* **Files**: `strings.js` (all wording, English and Hindi), `story.js` (these pages), `pictures.js` (the home and seat pictures), `follow.js` (Follow payments), `explore.js` (list of works and charts),
  `app.js` (loading, links between pages, shared helpers).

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
