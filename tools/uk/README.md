# The Way UK (site/uk/)

`/uk/` is one page with three views: home, the map (`#map`) and who decides what (`#powers`).

| File | What it is | How it changes |
|---|---|---|
| `site/uk/data/shapes.json` | 650 UK seats, 73 Scottish and 16 Welsh areas | `build_map.py`, only when boundaries change |
| `site/uk/data/pc/*.json` | 1.7 million postcodes in England, Scotland and Wales, one file for each first letter | `build_map.py`, when postcodes change |
| `site/uk/data/members.json` | Who holds each seat today | `refresh_members.py`, every day |

## Daily refresh

`.github/workflows/uk-members.yml` runs `refresh_members.py` at 05:23 UTC and saves the answer to `uk-members.json` on the
`ledger-data` branch. The next deploy copies it over `uk/data/members.json`. If that fails, the copy in this repository is used.

The source, mySociety's parlparse list, can be slow to follow an MP who changes party. `CORRECTIONS` in `refresh_members.py`
holds the known cases. Compare the party totals with https://members.parliament.uk/parties/commons and edit that list by hand.

## Test

`node tools/test-uk.js [screenshot-dir]`

## Limits

- Northern Ireland postcodes are left out: they need a separate licence.
- Council areas and councillors are not on the map.
- Northern Ireland Assembly areas are the new lines for 6 May 2027. Today's members were elected in 2022 on older lines.
- After 6 May 2027 the Assembly wording and note in `uk.js` need a new read.

## Credit

Boundaries and postcodes: mySociety 2025-constituencies (CC BY 4.0). Members: mySociety parlparse. The credit lines on the page must stay.
