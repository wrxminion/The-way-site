#!/usr/bin/env python3
"""D319 (Dec 2026): builds site/money-trail/covid.js (window.TW_COVID) for the COVID and flu tracker (?view=covid).

Inputs (all in tools/money-trail/):
  covid_cdc.json    CDC open data, saved from fetch_covid.js (run in a browser tab on data.cdc.gov).
  covid_facts.json  Hand-checked facts: the variant summary from WHO, vaccine and funding decisions with both sides,
                    each item with its sources. Edit by hand; every item needs a primary source.
Run: python3 tools/money-trail/build_covid.py
Standard library only.
"""
import json
import os
import sys
from datetime import date

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
OUT = os.path.join(ROOT, 'site', 'money-trail', 'covid.js')

DATASET_URL = 'https://data.cdc.gov/d/'
WW_CATS = ['Very Low', 'Low', 'Moderate', 'High', 'Very High']
INCOMPLETE_DEATH_WEEKS = 3   # NCHS death counts for the newest weeks are still coming in.


def load(name):
    with open(os.path.join(HERE, name), encoding='utf-8') as f:
        return json.load(f)


def series(rows, start, names, key_col=1, val_col=2):
    """rows like [week, name, value] -> {weeks:[...], name:[...]} from start on (missing = None)."""
    weeks = sorted({r[0] for r in rows if r[0] >= start})
    idx = {w: i for i, w in enumerate(weeks)}
    out = {'weeks': weeks}
    for n in names:
        out[n] = [None] * len(weeks)
    for r in rows:
        if r[0] >= start and r[key_col] in names:
            out[r[key_col]][idx[r[0]]] = r[val_col]
    return out


def main():
    cdc = load('covid_cdc.json')
    facts = load('covid_facts.json')

    # Hospital admissions. Hospitals had to report again from November 1, 2024 (voluntary May to October 2024),
    # and RSV was added then, so the three-virus chart starts with the week ending November 2, 2024.
    hosp = [r for r in cdc['hosp'] if r[0] >= '2024-11-02']
    covid_all = cdc['hosp']
    peak = max(covid_all, key=lambda r: r[1])
    last = hosp[-1]
    def week_back(rows, wk, days):
        from datetime import date as D, timedelta
        y, m, d = map(int, wk.split('-'))
        t = (D(y, m, d) - timedelta(days=days)).isoformat()
        best = min(rows, key=lambda r: abs((D(*map(int, r[0].split('-'))) - D(*map(int, t.split('-')))).days))
        return best
    year_ago = week_back(cdc['hosp'], last[0], 364)
    month_ago = week_back(cdc['hosp'], last[0], 28)

    def season_sum(rows, start, end, col):
        return sum(r[col] or 0 for r in rows if start <= r[0] <= end)
    this_start = last[0][:4] + '-10-01'
    prev_start = str(int(last[0][:4]) - 1) + '-10-01'
    since_oct = {
        'from': this_start, 'to': last[0], 'prev_to': year_ago[0],
        'covid': [season_sum(cdc['hosp'], this_start, last[0], 1), season_sum(cdc['hosp'], prev_start, year_ago[0], 1)],
        'flu': [season_sum(cdc['hosp'], this_start, last[0], 2), season_sum(cdc['hosp'], prev_start, year_ago[0], 2)],
        'rsv': [season_sum(cdc['hosp'], this_start, last[0], 3), season_sum(cdc['hosp'], prev_start, year_ago[0], 3)],
    }

    pos = series(cdc['pos'], '2022-10-01', ['COVID-19', 'Influenza', 'RSV'])
    ed = series(cdc['ed'], '2023-10-01', ['COVID-19', 'Influenza', 'RSV'])
    pct_deaths = series(cdc['pctdeaths'], '2000-01-01', ['COVID-19', 'Influenza', 'RSV'])

    deaths = cdc['deaths']
    full = deaths[:-INCOMPLETE_DEATH_WEEKS]
    by_year = {}
    for w, c, f, t in deaths:
        y = w[:4]
        b = by_year.setdefault(y, [0, 0])
        b[0] += c or 0
        b[1] += f or 0
    dpeak = max(deaths, key=lambda r: r[1] or 0)

    # Wastewater: how many sewer sites sit at each level each week.
    ww_weeks = sorted(cdc['ww'])
    ww = {'weeks': ww_weeks, 'cats': WW_CATS}
    for k in ('c', 'f', 'r'):
        ww[k] = [cdc['ww'][w][k][:5] for w in ww_weeks]

    # Variants: the newest release of each 4-week period (empiric = counted from sequences, not modeled).
    emp = [r for r in cdc['variants'] if r[2] == 'empiric']
    periods = sorted({r[0] for r in emp})
    var_periods = []
    for p in periods:
        rows = sorted([r for r in emp if r[0] == p], key=lambda r: -r[5])
        var_periods.append({'end': p, 'published': rows[0][1],
                            'rows': [[r[4], round(r[5] * 100, 1), round(r[6] * 100, 1), round(r[7] * 100, 1)] for r in rows]})
    track = facts['variant']['lineage']
    pj = [[v['end'], next((r[1] for r in v['rows'] if r[0] == track), 0)] for v in var_periods]

    vax_last_week = max(r[2] for r in cdc['vax'])
    vax = [[r[0], r[1], round(r[3], 1), round(r[4], 1)] for r in cdc['vax'] if r[2] == vax_last_week]

    ds = {d[0]: [d[1], d[2]] for d in cdc['datasets']}
    sources = [[ds[i][0], DATASET_URL + i, ds[i][1]] for i in ds]

    out = {
        'meta': {'built': date.today().isoformat(), 'fetched': cdc['fetched'][:10], 'deaths_as_of': cdc['deaths_as_of'][:10],
                 'incomplete_death_weeks': INCOMPLETE_DEATH_WEEKS, 'sources': sources, 'checked': facts['checked'],
                 'limits': facts['limits']},
        'colors': {'covid': '#c98a2e', 'flu': '#47a6e8', 'rsv': '#e0709a'},
        'now': {'week': last[0], 'hosp': last[1:4], 'per100k': last[4:7],
                'year_ago': [year_ago[0]] + year_ago[1:4], 'month_ago': [month_ago[0]] + month_ago[1:4],
                'covid_peak': [peak[0], peak[1]], 'since_oct': since_oct},
        'hosp': {'weeks': [r[0] for r in hosp], 'covid': [r[1] for r in hosp], 'flu': [r[2] for r in hosp], 'rsv': [r[3] for r in hosp]},
        'pos': pos, 'ed': ed, 'pct_deaths': pct_deaths,
        'deaths': {'weeks': [r[0] for r in deaths], 'covid': [r[1] for r in deaths], 'flu': [r[2] for r in deaths],
                   'by_year': by_year, 'peak': [dpeak[0], dpeak[1]], 'complete_through': full[-1][0],
                   'total_covid': sum(r[1] or 0 for r in deaths)},
        'ww': ww,
        'variants': {'periods': var_periods[-4:], 'track': pj, 'lineage': track},
        'vax': {'week': vax_last_week, 'rows': vax},
        'facts': {k: facts[k] for k in ('variant', 'flu', 'policy', 'funding', 'sides')},
    }
    js = ('// COVID and flu tracker (D319, Dec 2026). Built by tools/money-trail/build_covid.py from covid_cdc.json (CDC open data)\n'
          '// and covid_facts.json (hand-checked). Do not edit by hand.\n'
          'window.TW_COVID=' + json.dumps(out, separators=(',', ':'), ensure_ascii=False) + ';\n')
    with open(OUT, 'w', encoding='utf-8') as f:
        f.write(js)
    print('wrote', OUT, len(js), 'bytes; latest hospital week', last[0], '; variant periods', [v['end'] for v in var_periods[-4:]])


if __name__ == '__main__':
    sys.exit(main())
