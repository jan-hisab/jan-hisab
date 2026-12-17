# Original source files

Files exactly as downloaded from official portals, kept so every published figure can be traced back.
Name them `<what>_<scope>_<download date>.<ext>`.

| File | Source | Downloaded | Notes |
|---|---|---|---|
| `esakshi/allocated_limit_rewa_2026-12-17.xlsx` | MPLADS eSAKSHI public dashboard, "Allocated Limit for Hon'ble MPs" | 2026-12-17 | Rewa only; cumulative limit for the sitting MP |
| `esakshi/works_recommended_rewa_17ls_2026-12-17.csv` | MPLADS eSAKSHI public dashboard, "Works Recommended" tile → CSV | 2026-12-17 | Rewa, 17th Lok Sabha (Janardan Mishra) |
| `esakshi/works_sanctioned_rewa_17ls_2026-12-17.csv` | MPLADS eSAKSHI public dashboard, "Works Sanctioned" tile → CSV | 2026-12-17 | Rewa, 17th Lok Sabha (Janardan Mishra) |
| `esakshi/works_completed_rewa_17ls_2026-12-17.csv` | MPLADS eSAKSHI public dashboard, "Works Completed" tile → CSV | 2026-12-17 | Rewa, 17th Lok Sabha (Janardan Mishra) |
| `esakshi/payments_rewa_17ls_2026-12-17.csv` | MPLADS eSAKSHI public dashboard, "Expenditure on works (vendor payments)" tile → CSV | 2026-12-17 | Rewa, 17th Lok Sabha (Janardan Mishra) |
| `esakshi/works_recommended_rewa_18ls_2026-12-17.csv` | MPLADS eSAKSHI public dashboard, "Works Recommended" tile → CSV | 2026-12-17 | Rewa, 18th Lok Sabha (Janardan Mishra) |
| `esakshi/works_sanctioned_rewa_18ls_2026-12-17.csv` | MPLADS eSAKSHI public dashboard, "Works Sanctioned" tile → CSV | 2026-12-17 | Rewa, 18th Lok Sabha (Janardan Mishra) |
| `esakshi/works_completed_rewa_18ls_2026-12-17.csv` | MPLADS eSAKSHI public dashboard, "Works Completed" tile → CSV | 2026-12-17 | Rewa, 18th Lok Sabha (Janardan Mishra) |
| `esakshi/payments_rewa_18ls_2026-12-17.csv` | MPLADS eSAKSHI public dashboard, "Expenditure on works (vendor payments)" tile → CSV | 2026-12-17 | Rewa, 18th Lok Sabha (Janardan Mishra) |

How to download: on https://mplads.mospi.gov.in/ choose State and Constituency (and the Lok Sabha term),
press Search, click a tile (Works Recommended / Sanctioned / Completed / Expenditure) and use the CSV button
above the table. Load them with `python -m janhisab import-esakshi-works FILES...`; the file type is detected
from its columns, and the Lok Sabha term from `_17ls_` / `_18ls_` in the file name when the file does not say.
