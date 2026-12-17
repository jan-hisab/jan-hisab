# Jan Hisab (जन हिसाब)

Where is public money going in my constituency, and does anything look wrong?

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

* Exports JSON for a static website

## Quick start

```bash
pip install -r requirements.txt
python -m janhisab init
python -m janhisab import-mplads data/samples/demo_mplads_works_SYNTHETIC.csv
python -m janhisab import-purchases data/samples/demo_purchases_SYNTHETIC.csv --source DEMO
python -m janhisab flags
python -m janhisab export site/data
pytest
```

Use `--lakhs` when a file reports amounts in lakhs (common in MPLADS reports).

## Data sources (Madhya Pradesh)

| Data | Source | Status |
|---|---|---|
| MP funds | mplads.mospi.gov.in (eSAKSHI), data.gov.in | CSV import ready, live fetch pending |
| MLA funds (₹3 crore/MLA/year since 2022) | MP Vidhan Sabha / Planning, Economics & Statistics Dept., district collectorates, RTI | to investigate |
| State tenders & awards | mptenders.gov.in | CSV import ready, scraper pending |
| Central tenders & awards | eprocure.gov.in (CPPP) | CSV import ready, scraper pending |
| GeM orders | gem.gov.in | CSV import ready, scraper pending |
| Audit findings | CAG reports on MP | planned |

## Principles

1. **Source everything.** Every row keeps `source_url`; archive the original documents.
2. **Explainable rules only.** No black-box "fraud scores".
3. **Right of reply.** Officials and vendors can respond; replies are shown beside flags.
4. **Protect citizens.** Minimal personal data (DPDP Act 2023); anonymous reporting.

## Licences

Code: MIT. Boundary data: see `data/boundaries/README.md`. Government data reused under the
Government Open Data License – India (GODL) with attribution.
