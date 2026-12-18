#!/usr/bin/env python3
"""Pick a date on /timeline/: who was in office, what Congress voted on and passed, and the money and the economy.

Writes site/timeline/data/dates/ (static JSON the page loads one piece at a time):
  base.json        presidents, vice presidents, Fed chairs, Supreme Court justices, cabinet heads, Congress dates,
                   federal debt and budget by fiscal year, what is loaded and what is not yet
  econ.json        monthly economic series (inflation, interest rates, unemployment, wealth shares, wages, prices)
  c<NNN>.json      every member of Congress who served in Congress NNN, with the days they served and their party
  y<YYYY>.json     every House and Senate roll call vote that year, and every public law signed that year (2013 on)
  b<YYYY>-<MM>.json  bills and joint resolutions introduced that month (2013 on)

Run from the repo root:
  python3 tools/timeline/build_dates.py <congress-legislators checkout> [--votes HSall_rollcalls.csv] [--bills DIR]
Inputs:
  congress-legislators (github.com/unitedstates/congress-legislators): members since 1789, presidents, vice presidents
  tools/government/data/presidents/  Treasury debt, OMB budget, CBO shares of GDP, FJC justices (see build_presidents.py)
  tools/government/data/cabinet/heads.json  department heads with dates (see build_cabinet.py)
  tools/timeline/data/econ/*.csv     FRED series as downloaded (fredgraph.csv?id=SERIES), and tru-monthly.csv from LISEP
  --votes  Voteview HSall_rollcalls.csv (voteview.com/data). Every House and Senate roll call since 1789.
  --bills  folder with bills-NNN.json made by tools/timeline/fetch_timeline_data.py from govinfo.gov BILLSTATUS
The votes and bills files are large, so they stay out of git; the derived JSON is committed.
Without --votes or --bills the matching files already in site/timeline/data/dates/ are kept as they are.
"""
import csv
import datetime
import glob
import json
import os
import sys
from collections import defaultdict

import yaml

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'government'))
from build_congress import ROOT, full_name, member_slugs  # noqa: E402
from build_executive import presidencies  # noqa: E402
from build_presidents import FED_CHAIRS, FED_CHAIRS_EX_OFFICIO, PRESIDENTS  # noqa: E402

GOV = os.path.join(ROOT, 'tools', 'government', 'data')
ECON = os.path.join(HERE, 'data', 'econ')
OUT = os.path.join(ROOT, 'site', 'timeline', 'data', 'dates')
MEMBER_PAGES = os.path.join(ROOT, 'site', 'government', 'congress', 'members')
FIRST_DAY = '1789-03-04'

PARTY_CODES = {'Democrat': 'D', 'Republican': 'R', 'Independent': 'I'}

# FRED series: (id, label, unit, how to show, what it is). "yoy" = show the change from 12 months before.
FRED = [
    ('CPIAUCNS', 'Inflation', 'pct', 'yoy', 'Prices people pay (Consumer Price Index, all urban consumers), change from a year before. BLS, from 1913.'),
    ('UNRATE', 'Unemployment (official)', 'pct', 'level', 'Share of the labor force with no job and looking for one (U-3). BLS, from 1948.'),
    ('U6RATE', 'Unemployment (broadest official)', 'pct', 'level', 'U-3 plus discouraged workers and part-timers who want full-time work (U-6). BLS, from 1994.'),
    ('FEDFUNDS', 'Fed funds rate', 'pct', 'level', 'The rate banks charge each other overnight, which the Federal Reserve targets. From 1954.'),
    ('DPRIME', 'Bank prime loan rate', 'pct', 'level', 'The rate banks charge their best business customers. Monthly average of daily values. From 1955.'),
    ('MORTGAGE30US', '30-year mortgage rate', 'pct', 'level', 'Average 30-year fixed mortgage rate (Freddie Mac survey). Monthly average of weekly values. From 1971.'),
    ('GS10', '10-year Treasury rate', 'pct', 'level', 'What the government pays to borrow for 10 years. From 1953.'),
    ('WFRBST01134', 'Wealth held by the top 1%', 'pct', 'level', 'Share of all household net worth held by the richest 1%. Federal Reserve Distributional Financial Accounts, quarterly, from 1989.'),
    ('WFRBSN09161', 'Wealth held by the next 9%', 'pct', 'level', 'Share of all household net worth held by the 90th to 99th percentile. Federal Reserve, quarterly, from 1989.'),
    ('WFRBSB50215', 'Wealth held by the bottom 50%', 'pct', 'level', 'Share of all household net worth held by the bottom half of households. Federal Reserve, quarterly, from 1989.'),
    ('MEHOINUSA672N', 'Median household income', 'usd0', 'level', 'Half of households earn more, half less. Census, yearly, in 2025 dollars (adjusted for inflation). From 1984.'),
    ('FEDMINNFRWG', 'Federal minimum wage', 'usd2', 'level', 'Federal minimum hourly wage (not adjusted for inflation; many states set higher ones). From 1938.'),
    ('GASREGW', 'Gas price', 'usd3', 'level', 'Average regular gasoline price per gallon. EIA, monthly average of weekly values. From 1990.'),
    ('A939RX0Q048SBEA', 'Real GDP per person', 'usd0', 'level', 'Economic output per person, in 2017 dollars (adjusted for inflation). BEA, quarterly, from 1947.'),
    ('GDPA', 'GDP', 'busd', 'level', 'Total economic output, in billions of dollars at the time (not adjusted). BEA, yearly, from 1929.'),
]
TRU = ('TRU', 'LISEP "True Rate of Unemployment"', 'pct', 'level',
       'A private measure from the Ludwig Institute (LISEP). It counts as "functionally unemployed" people with no job, '
       'part-timers who want full-time work, AND full-time workers who earn under about $26,000 a year (2025 dollars). '
       'So most people it counts have jobs. It is closer to a low pay and underemployment measure than an unemployment '
       'rate, and economists disagree about it. From 1995.')
# Home prices (Case-Shiller) are left out: S&P owns that series and limits reuse.
FRED_URL = 'https://fred.stlouisfed.org/series/%s'
TRU_URL = 'https://www.lisep.org/tru'


def jdump(path, obj):
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(obj, f, ensure_ascii=False, separators=(',', ':'))


def congress_start(n):
    if n <= 73:
        return '%d-03-04' % (1789 + 2 * (n - 1))
    return '%d-01-03' % (1789 + 2 * (n - 1))


def congress_of(day):
    y = int(day[:4])
    n = (y - 1789) // 2 + 1
    if day < congress_start(n):
        n -= 1
    return n


# ---------- people ----------

def members_by_congress(L_all, cur_slugs, last_congress):
    """Congress number -> rows [name, chamber, state, district (House) or class (Senate), party, start, end, slug].

    Past terms in the dataset mostly run for the whole Congress, so a seat that changed hands mid-Congress can show
    two people on one day. The page counts such a seat once and says so."""
    out = defaultdict(list)
    for m in L_all:
        name = full_name(m)
        bio = m['id'].get('bioguide', '')
        slug = cur_slugs.get(bio, '')
        for t in m['terms']:
            pieces = t.get('party_affiliations') or [{'start': t['start'], 'end': t['end'], 'party': t.get('party', '')}]
            for p in pieces:
                s, e = max(p['start'], t['start']), min(p['end'], t['end'])
                if e < s:
                    continue
                party = p.get('party') or 'Unknown'
                if party == 'Independent' and t.get('caucus'):
                    party = 'Independent (caucuses with the %ss)' % t['caucus']
                seat = t.get('class', '') if t['type'] == 'sen' else t.get('district', '')
                row = [name, 's' if t['type'] == 'sen' else 'h', t['state'], seat, party, s, e, slug]
                for n in range(congress_of(s), min(congress_of(max(s, e)), last_congress) + 1):
                    cs, ce = congress_start(n), congress_start(n + 1)
                    if s < ce and e > cs:
                        out[n].append(row)
    return out


def justices():
    d = json.load(open(os.path.join(GOV, 'presidents', 'fjc-appointments.json'), encoding='utf-8'))
    seen, rows = set(), []
    for v in d['by_presidency'].values():
        for j in v.get('justices', []):
            k = (j['name'], j['commission'], j['title'])
            if k in seen:
                continue
            seen.add(k)
            rows.append([j['name'], j['title'], j['commission'], j.get('end', '')])
    return sorted(rows, key=lambda r: r[2]), d.get('source', ''), d.get('downloaded', '')


def cabinet():
    d = json.load(open(os.path.join(GOV, 'cabinet', 'heads.json'), encoding='utf-8'))
    rows = []
    for dept, v in d.items():
        if not isinstance(v, dict) or 'rows' not in v:
            continue
        for r in v['rows']:
            if r.get('start'):
                rows.append([r['office'], r['name'], r['start'], r.get('end', ''), dept])
    return rows


# ---------- money ----------

def money():
    P = os.path.join(GOV, 'presidents')
    debt = [[r['record_date'], round(float(r['debt_outstanding_amt']))]
            for r in csv.DictReader(open(os.path.join(P, 'treasury-debt-outstanding.csv')))]
    omb = {r['fiscal_year']: [round(float(r[k])) for k in ('receipts_millions', 'outlays_millions', 'surplus_or_deficit_millions')]
           for r in csv.DictReader(open(os.path.join(P, 'omb-budget-fy1901-2026.csv'))) if r['receipts_millions'] and r['outlays_millions']}
    cbo = {r['fiscal_year']: [float(r['revenues_gdp_share']), float(r['outlays_gdp_share']),
                              float(r['deficit_total_gdp_share']), float(r['debt_held_by_public_gdp_share'])]
           for r in csv.DictReader(open(os.path.join(P, 'cbo-gdp-shares-fy1962-2025.csv')))}
    return debt, omb, cbo


def read_fred(path):
    rows = list(csv.reader(open(path, encoding='utf-8-sig')))
    pts = []
    for r in rows[1:]:
        if len(r) < 2 or r[1] in ('.', ''):
            continue
        try:
            pts.append((r[0], float(r[1])))
        except ValueError:
            continue
    return pts


def monthly(pts):
    """Average every value inside a month, so daily and weekly series line up with monthly ones."""
    by = defaultdict(list)
    for d, v in pts:
        by[d[:7]].append(v)
    return [[k, round(sum(v) / len(v), 4)] for k, v in sorted(by.items())]


def econ():
    series = []
    for sid, label, unit, show, about in FRED:
        path = os.path.join(ECON, sid + '.csv')
        if not os.path.exists(path):
            continue
        pts = read_fred(path)
        if not pts:
            continue
        freq = 'year' if sid in ('MEHOINUSA672N', 'GDPA') else ('quarter' if sid.startswith('WFRB') or sid.startswith('A939') else 'month')
        data = monthly(pts)
        if show == 'yoy':
            idx = {k: v for k, v in data}
            yo = []
            for k, v in data:
                prev = idx.get('%04d-%s' % (int(k[:4]) - 1, k[5:]))
                if prev:
                    yo.append([k, round((v / prev - 1) * 100, 2)])
            data = yo
        series.append({'id': sid, 'label': label, 'unit': unit, 'freq': freq, 'about': about,
                       'src': FRED_URL % sid, 'srcname': 'FRED, Federal Reserve Bank of St. Louis',
                       'last': data[-1][0] if data else '', 'pts': data})
    tru = os.path.join(ECON, 'tru-monthly.csv')
    if os.path.exists(tru):
        pts = [[r['month'], round(float(r['tru_percent']), 2)] for r in csv.DictReader(open(tru, encoding='utf-8'))]
        sid, label, unit, show, about = TRU
        # TRU goes right after the two official unemployment series.
        at = next((i + 1 for i, s in enumerate(series) if s['id'] == 'U6RATE'), len(series))
        series.insert(at, {'id': sid, 'label': label, 'unit': unit, 'freq': 'month', 'about': about, 'src': TRU_URL,
                           'srcname': 'Ludwig Institute for Shared Economic Prosperity (LISEP), TRU & TWE Source Data',
                           'last': pts[-1][0], 'pts': pts, 'caveat': True})
    return series


# ---------- votes and bills ----------

def votes_by_year(path):
    out = defaultdict(list)
    with open(path, encoding='utf-8', newline='') as f:
        for r in csv.DictReader(f):
            if r['chamber'] not in ('House', 'Senate') or not r['date']:
                continue
            desc = (r.get('vote_desc') or r.get('dtl_desc') or '').strip()
            if len(desc) > 300:
                desc = desc[:297].rsplit(' ', 1)[0] + '...'
            out[r['date'][:4]].append([
                r['date'], 'h' if r['chamber'] == 'House' else 's', int(r['congress']), int(float(r['rollnumber'])),
                r.get('session', ''), r.get('clerk_rollnumber', ''), (r.get('bill_number') or '').strip(),
                (r.get('vote_question') or '').strip(), (r.get('vote_result') or '').strip(),
                int(float(r['yea_count'] or 0)), int(float(r['nay_count'] or 0)), desc])
    for v in out.values():
        v.sort(key=lambda x: (x[0], x[1], x[3]))
    return out


def bills_in(folder):
    laws_by_year, intro_by_month, meta = defaultdict(list), defaultdict(list), []
    for path in sorted(glob.glob(os.path.join(folder, 'bills-*.json'))):
        d = json.load(open(path, encoding='utf-8'))
        c = d['congress']
        meta.append({'congress': c, 'fetched': d.get('fetched', ''), 'count': len(d['bills']), 'missing': len(d.get('missing', []))})
        for b in d['bills']:
            title = b.get('short') or b.get('title', '')
            row = [c, b['t'], b['n'], title[:240], b.get('sp', '')]
            if b.get('intro'):
                intro_by_month[b['intro'][:7]].append([b['intro']] + row + [b.get('law', '') if b.get('lawdate') else ''])
            if b.get('law') and b.get('lawdate'):
                laws_by_year[b['lawdate'][:4]].append([b['lawdate']] + row + [b['law'], b.get('cbo', [])])
    for v in list(laws_by_year.values()) + list(intro_by_month.values()):
        v.sort(key=lambda x: (x[0], x[2], x[3] if isinstance(x[3], int) else 0))
    return laws_by_year, intro_by_month, meta


def main():
    args = sys.argv[1:]
    if not args:
        sys.exit(__doc__)
    src = args[0]
    opt = {args[i]: args[i + 1] for i in range(1, len(args) - 1, 2)}
    os.makedirs(OUT, exist_ok=True)
    today = datetime.date.today().isoformat()

    E = yaml.safe_load(open(os.path.join(src, 'executive.yaml'), encoding='utf-8'))
    Lc = yaml.safe_load(open(os.path.join(src, 'legislators-current.yaml'), encoding='utf-8'))
    Lh = yaml.safe_load(open(os.path.join(src, 'legislators-historical.yaml'), encoding='utf-8'))
    slugs = {b: s for b, s in member_slugs(Lc).items() if os.path.exists(os.path.join(MEMBER_PAGES, s + '.html'))}

    pres = []
    for p in presidencies(E):
        gt = p['person']['id']['govtrack']
        pres.append([p['n'], full_name(p['person']), PRESIDENTS[gt][0] if gt in PRESIDENTS else '', p['start'], p['end'],
                     ' / '.join(dict.fromkeys(x for x in p['parties'] if x))])
    vps = sorted([[full_name(x), t['start'], t['end'], t.get('party', '')] for x in E for t in x['terms'] if t['type'] == 'viceprez'],
                 key=lambda r: r[1])
    fed = [[n, s, e, 1] for n, s, e in FED_CHAIRS_EX_OFFICIO] + [[n, s, e, 0] for n, s, e in FED_CHAIRS]
    jrows, jsrc, jdate = justices()
    debt, omb, cbo = money()
    last_c = congress_of(today) + 1

    by_c = members_by_congress(Lc + Lh, slugs, last_c)
    for n, rows in by_c.items():
        rows.sort(key=lambda r: (r[1], r[2], str(r[3]), r[5]))
        jdump(os.path.join(OUT, 'c%03d.json' % n), {'congress': n, 'start': congress_start(n), 'end': congress_start(n + 1), 'members': rows})

    loaded = {'members': [1, last_c]}
    if opt.get('--votes'):
        vy = votes_by_year(opt['--votes'])
        for y, rows in vy.items():
            p = os.path.join(OUT, 'y%s.json' % y)
            old = json.load(open(p, encoding='utf-8')) if os.path.exists(p) else {}
            jdump(p, {'year': int(y), 'votes': rows, 'laws': old.get('laws', [])})
        loaded['votes'] = [min(vy), max(r[0] for r in vy[max(vy)])]
    if opt.get('--bills'):
        laws, intro, meta = bills_in(opt['--bills'])
        for y, rows in laws.items():
            p = os.path.join(OUT, 'y%s.json' % y)
            old = json.load(open(p, encoding='utf-8')) if os.path.exists(p) else {}
            jdump(p, {'year': int(y), 'votes': old.get('votes', []), 'laws': rows})
        for m, rows in intro.items():
            jdump(os.path.join(OUT, 'b%s.json' % m), {'month': m, 'bills': rows})
        loaded['bills'] = {'from': min(intro) + '-01' if intro else '', 'through': max(r[0] for r in intro[max(intro)]) if intro else '',
                           'congresses': meta}
    prev = os.path.join(OUT, 'base.json')
    if os.path.exists(prev):
        old = json.load(open(prev, encoding='utf-8')).get('loaded', {})
        for k in ('votes', 'bills'):
            if k not in loaded and k in old:
                loaded[k] = old[k]

    jdump(os.path.join(OUT, 'econ.json'), {'built': today, 'series': econ()})
    jdump(os.path.join(OUT, 'base.json'), {
        'built': today, 'first': FIRST_DAY, 'loaded': loaded,
        'presidents': pres, 'vps': vps, 'fed': fed, 'justices': jrows, 'cabinet': cabinet(),
        'debt': debt, 'budget': omb, 'gdpshare': cbo,
        'sources': {
            'members': ['congress-legislators (unitedstates project, public domain)', 'https://github.com/unitedstates/congress-legislators'],
            'justices': ['Federal Judicial Center, Biographical Directory of Article III Federal Judges', 'https://www.fjc.gov/history/judges'],
            'fed': ['Federal Reserve Board, Board Members Since 1914', 'https://www.federalreserve.gov/aboutthefed/bios/board/boardmembership.htm'],
            'cabinet': ['Official department lists, see the Government page', '/government/executive/'],
            'debt': ['U.S. Treasury Fiscal Data, Historical Debt Outstanding', 'https://fiscaldata.treasury.gov/datasets/historical-debt-outstanding/'],
            'budget': ['OMB Historical Tables (receipts, outlays, surplus or deficit)', 'https://www.whitehouse.gov/omb/information-resources/budget/historical-tables/'],
            'gdpshare': ['CBO Historical Budget Data', 'https://www.cbo.gov/data/budget-economic-data'],
            'votes': ['Voteview: Congressional Roll-Call Votes Database (Lewis, Poole, Rosenthal, Boche, Rudkin and Sonnet, UCLA)', 'https://voteview.com/data'],
            'bills': ['govinfo.gov Bill Status bulk data (Library of Congress and GPO)', 'https://www.govinfo.gov/bulkdata/BILLSTATUS'],
        }})
    print('members: %d Congresses; votes: %s; bills: %s' % (len(by_c), loaded.get('votes'), bool(loaded.get('bills'))))


if __name__ == '__main__':
    main()
