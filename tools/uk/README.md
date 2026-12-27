# The Way UK (site/uk/)

`/uk/` is one page with five views: home, the map (`#map`), the voter guide (`#vote`), who decides what (`#powers`) and money (`#money`).

| File | What it is | How it changes |
|---|---|---|
| `site/uk/data/shapes.json` | 650 UK seats, 73 Scottish and 16 Welsh areas | `build_map.py`, only when boundaries change |
| `site/uk/data/pc/*.json` | 1.7 million postcodes in England, Scotland and Wales, one file for each first letter | `build_map.py`, when postcodes change |
| `site/uk/data/councils.json` | 350 council names, and the councils inside each seat | `build_map.py` |
| `site/uk/data/votes-2027.json` | Which English councils and mayors vote on 6 May 2027 | By hand |
| `site/uk/data/members.json` | Who holds each seat today | `refresh_members.py`, every day |
| `site/uk/data/money-parties.json` | Donations to parties since 2001, added up by donor | `refresh_money.py parties`, Mondays and Fridays |
| `site/uk/data/money-mps.json` | Donations, gifts and trips each MP reported | `refresh_money.py mps`, every day |

## Daily refresh

`.github/workflows/uk-members.yml` runs `refresh_members.py` at 05:23 UTC and saves the answer to `uk-members.json` on the
`ledger-data` branch. The next deploy copies it over `uk/data/members.json`. If that fails, the copy in this repository is used.

The source, mySociety's parlparse list, can be slow to follow an MP who changes party. `CORRECTIONS` in `refresh_members.py`
holds the known cases. Compare the party totals with https://members.parliament.uk/parties/commons and edit that list by hand.

## Money

`.github/workflows/uk-money.yml` runs `refresh_money.py` at 05:41 UTC and saves `uk-money-mps.json` and `uk-money-parties.json` on the `ledger-data`
branch, like the members. If the workflow fails, the last good copy stays.

- Parties: the Electoral Commission's donations file. A gift counts in the period it was accepted, sponsorship included, public funds apart.
  Checked on 27 December 2026 for July to September 2026: public funds match the Commission's release of 3 December to the pound (£5,475,848). Donations are
  £81,867,136 against £81,619,585 in the release, because Your Party's £265,551 was not in it and £18,000 has since come off Reform UK.
- MPs: Parliament's register, from the official files that mySociety keeps. An entry follows the person: after a by-election the old MP's entries disappear.
- Donors are joined when the name is the same without titles, when the company number is the same, or, for people giving to the same party, when only a middle
  name differs. Other known pairs are in `SAME`. The page shows the other spellings.
- A donor who gave under £25,000 since 2001 and nothing since the last election is in the totals but not listed.
- After the next general election change `ELECTION`.
- Not included: loans, gifts to people who are not MPs, MPs' pay, second jobs, shares and property. Addresses and postcodes are never copied.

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

Boundaries and postcodes: mySociety 2025-constituencies (CC BY 4.0). Members: mySociety parlparse. MPs' money: UK Parliament, through mySociety
(CC BY 4.0). Party donations: Electoral Commission. The credit lines on the page must stay.
