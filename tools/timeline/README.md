# Pick a date (site/timeline/)

`build_dates.py` writes `site/timeline/data/dates/`, which `site/timeline/dates.js` reads one file at a time.

## Rebuild

1. On a home computer (the cloud cannot reach these hosts): `python fetch_timeline_data.py`
   - Voteview `HSall_rollcalls.csv` (every House and Senate roll call since 1789)
   - govinfo.gov BILLSTATUS zips for the 113th Congress (2013) to now, reduced to `bills-NNN.json`
   - The 15 FRED series in `data/econ/` come from `https://fred.stlouisfed.org/graph/fredgraph.csv?id=SERIES`
   - `data/econ/tru-monthly.csv` is the headline monthly TRU column from LISEP's "TRU & TWE Source Data" file
     (lisep.org/tru), sheet "TRU by Demographics (Seas)", times 100. LISEP has no number for October 2025.
2. From the repo root:
   `python3 tools/timeline/build_dates.py <congress-legislators checkout> --votes HSall_rollcalls.csv --bills <folder with bills-NNN.json>`
   Without `--votes` or `--bills`, the vote and law lists already in `site/timeline/data/dates/` are kept.

The December 17, 2026 raw files are on the branch `claude/timeline-data-raw` (gzipped, with SHA256SUMS.txt).

## Limits

- Laws and bills are loaded from 2013 only. Earlier years show roll call votes only.
- Past Congresses in congress-legislators list most members for the whole Congress, so a seat that changed hands
  mid-Congress can show two people on one day. The page counts such a seat once and says so.
- Case-Shiller home prices are left out: S&P limits reuse of that series.
- In the govinfo file, H.R. 766 (119th Congress) also lists Public Law 119-120, but its only action is a committee
  referral and it has no law date. Public Law 119-120 is S. 766 (signed October 7, 2026 per its record). A law with no
  date on its record is skipped, so H.R. 766 is not shown as a law.
