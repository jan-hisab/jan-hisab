# Data entry templates

Type RTI replies or manually collected records into these files, one row per item or work.
Leave unknown cells empty. Dates as DD/MM/YYYY. Amounts in rupees (or pass `--lakhs` if you typed lakhs).
Put the link to the scanned reply (or portal page) in `source_url`.

| File | Load with |
|---|---|
| `purchases_template.csv` | `python -m janhisab import-purchases FILE --source RTI` (or `--source CPPP` for portal results) |
| `mla_works_template.csv` | `python -m janhisab import-mla-works FILE` |
| `mplads_works_template.csv` | `python -m janhisab import-mplads FILE` |
| `rti_log.csv` | tracking only, keep it private (it contains volunteers' names) |

Units for `unit`: `no` (pieces), `set`, `km`, `month`, etc. Use the same word for the same thing.

**Collecting CPPP results by hand:** at eprocure.gov.in/cppp/resultsOfTenders choose *State* → Madhya Pradesh,
solve the captcha, open each result and copy the organisation, title, contractor, awarded value, number of bids and
dates into `purchases_template.csv`. Please don't try to automate around the captcha.
