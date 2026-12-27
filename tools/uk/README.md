# The Way UK (site/uk/)

`/uk/` is one page with four views: home, the map (`#map`), the voter guide (`#vote`) and who decides what (`#powers`).

| File | What it is | How it changes |
|---|---|---|
| `site/uk/data/shapes.json` | 650 UK seats, 73 Scottish and 16 Welsh areas | `build_map.py`, only when boundaries change |
| `site/uk/data/pc/*.json` | 1.7 million postcodes in England, Scotland and Wales, one file for each first letter | `build_map.py`, when postcodes change |
| `site/uk/data/councils.json` | 350 council names, and the councils inside each seat | `build_map.py` |
| `site/uk/data/votes-2027.json` | Which English councils and mayors vote on 6 May 2027 | By hand |
| `site/uk/data/members.json` | Who holds each seat today | `refresh_members.py`, every day |

## Daily refresh

`.github/workflows/uk-members.yml` runs `refresh_members.py` at 05:23 UTC and saves the answer to `uk-members.json` on the
`ledger-data` branch. The next deploy copies it over `uk/data/members.json`. If that fails, the copy in this repository is used.

The source, mySociety's parlparse list, can be slow to follow an MP who changes party. `CORRECTIONS` in `refresh_members.py`
holds the known cases. Compare the party totals with https://members.parliament.uk/parties/commons and edit that list by hand.

## Voter guide for 6 May 2027

- `votes-2027.json`: `whole` and `part` were read from Open Council Data UK and Wikipedia (the same 215 councils) and match GOV.UK's
  election timetable for England, less the 11 old Surrey districts and Swindon (both voted for every seat in 2026).
- Dates and rules are in `GUIDE` in `uk.js`, each with its source. Read those sources again in March 2027, when notices of election come out.
- After 9 April 2027: candidate names are public. After 6 May 2027: change the page to results or an archive.

## Test

`node tools/test-uk.js [screenshot-dir]`

## Limits

- Northern Ireland postcodes are left out: they need a separate licence.
- Council areas and councillors are not on the map.
- Northern Ireland Assembly areas are the new lines for 6 May 2027. Today's members were elected in 2022 on older lines.
- After 6 May 2027 the Assembly wording and note in `uk.js` need a new read.

## Credit

Boundaries and postcodes: mySociety 2025-constituencies (CC BY 4.0). Members: mySociety parlparse. The credit lines on the page must stay.
