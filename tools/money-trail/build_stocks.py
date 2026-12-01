"""Stock trades tracker: write site/money-trail/stocks.js from tools/money-trail/:
    stocks_house_index.json    the House Clerk's financial disclosure index for 2025 and 2026 (2025FD.txt, 2026FD.txt)
    stocks_house_trades.json   every trade read from the e-filed periodic transaction reports, by stocks_parse.py
                               (built from the text pieces fetch_stocks.js read from each report PDF)
    stocks_members.json        current members of Congress with their committees, from the public domain congress-legislators
                               files (legislators-current.yaml, committees-current.yaml, committee-membership-current.yaml)
    congress_members_since_1985.json  for members who left, from the Revolving door tracker
Run:  python3 -I tools/money-trail/build_stocks.py
Standard library only.

Counting rules (the same for every member and party):
  - one row per trade line in a report; the same trade filed twice (same member, owner, asset, date, type and amount) counts once,
    and a line marked "Amended" replaces the earlier line for the same member, owner, asset, date and type;
  - amounts are the ranges the law allows ("$1,001 - $15,000"); totals are a low and a high, never one number;
  - a trade is "reported late" when the report was filed more than 45 days after the trade date (the STOCK Act limit is 30 days
    after the member learns of the trade and never more than 45 days after it);
  - reports filed on paper are scanned images; they are listed with links but their trades are not read or counted.
"""
import datetime, json, os, re, unicodedata

HERE = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.join(HERE, '..', '..', 'site', 'money-trail', 'stocks.js')
IDX = json.load(open(os.path.join(HERE, 'stocks_house_index.json'), encoding='utf-8'))
TR = json.load(open(os.path.join(HERE, 'stocks_house_trades.json'), encoding='utf-8'))
MEM = json.load(open(os.path.join(HERE, 'stocks_members.json'), encoding='utf-8'))
OLD = json.load(open(os.path.join(HERE, 'congress_members_since_1985.json'), encoding='utf-8'))
AMTS = ['$1,001 - $15,000', '$15,001 - $50,000', '$50,001 - $100,000', '$100,001 - $250,000', '$250,001 - $500,000', '$500,001 - $1,000,000',
        '$1,000,001 - $5,000,000', '$5,000,001 - $25,000,000', '$25,000,001 - $50,000,000', 'Over $50,000,000', 'Spouse/DC Over $1,000,000']
RANGE = [(1001, 15000), (15001, 50000), (50001, 100000), (100001, 250000), (250001, 500000), (500001, 1000000), (1000001, 5000000),
         (5000001, 25000000), (25000001, 50000000), (50000001, 50000001), (1000001, 1000001)]
TYPE = {'P': 'buy', 'S': 'sell', 'S (partial)': 'sell (part)', 'E': 'exchange'}
OWNER = {'': 'member', 'SP': 'spouse', 'JT': 'joint', 'DC': 'child'}
KIND = {'ST': 'stock', 'GS': 'government bond', 'OP': 'option', 'OT': 'other', 'CT': 'crypto', 'CS': 'corporate bond', 'MF': 'mutual fund', 'EF': 'fund',
        'ET': 'fund', 'HN': 'hedge fund or private fund', 'AB': 'asset-backed security', 'PS': 'stock (not public)', 'RS': 'restricted stock', 'OI': 'stake in a business'}

def nz(s): return re.sub(r'[^A-Z]', '', unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode().upper())
def day(s): m, d, y = s.split('/'); return '%s-%02d-%02d' % (y, int(m), int(d))

# ---- who filed each report
by_seat = {(m['st'], m['d']): m for m in MEM if m['ch'] == 'rep'}
by_bio = {m['bio']: m for m in MEM}
PARTY = {'Republican': 'R', 'Democrat': 'D', 'Independent': 'I'}
reports = []
for y in ('t25', 't26'):
    for line in IDX[y].splitlines()[1:]:
        c = line.split('\t')
        if len(c) < 9 or c[4] != 'P': continue
        pre, last, first, suf, _, sd, yr, fd, doc = c[:9]
        reports.append({'doc': doc, 'last': last.strip(), 'first': first.strip(), 'sd': sd, 'year': yr, 'filed': day(fd)})
who = {}
def match(r):
    st, dist = r['sd'][:2], r['sd'][2:]
    m = by_seat.get((st, int(dist) if dist.isdigit() else 0 if dist == 'AL' else None))
    if m and (nz(m['last']) == nz(r['last']) or nz(m['last']).endswith(nz(r['last']))): return m['bio'], m['official'] or (m['nick'] or m['first']) + ' ' + m['last'], PARTY.get(m['p'], m['p'][:1]), st, dist
    for o in OLD:  # members who left, by last name and state
        if nz(o[2]) == nz(r['last']) and o[7] == st and 'rep' in o[5] and int(o[9]) >= 2025:
            return o[0], (o[3] or o[1]) + ' ' + o[2], o[6][:1], st, dist
    return None
for r in reports:
    k = (r['last'], r['first'], r['sd'])
    if k not in who: who[k] = match(r)
    r['m'] = who[k]
unmatched = sorted({(r['last'], r['first'], r['sd']) for r in reports if not r['m']})
assert len(unmatched) <= 3, unmatched

# ---- trades
doc_of = {r['doc']: r for r in reports}
rows, seen = [], {}
for doc, (head, trades) in TR.items():
    r = doc_of.get(doc)
    if not r or not r['m']: continue
    for t in trades:
        if not t['date'] or t['type'] not in TYPE: continue
        amt = t['amount'].replace(' -', ' -').strip()
        if amt in AMTS: ai, lo, hi = AMTS.index(amt), *RANGE[AMTS.index(amt)]
        else:
            m = re.fullmatch(r'\$([\d,]+)(\.\d\d)?', amt)
            if not m: ai, lo, hi = -1, 0, 0   # amount cut off at a page break; the trade still counts, its amount does not
            else: v = int(m.group(1).replace(',', '')); ai, lo, hi = -2, v, v
        key = (r['m'][0], t['owner'], re.sub(r'\s+', ' ', t['asset']).upper(), t['date'], t['type'])
        row = {'bio': r['m'][0], 'doc': doc, 'year': r['year'], 'filed': r['filed'], 'asset': re.sub(r'\s+', ' ', t['asset']).strip(), 'ticker': t['ticker'], 'kind': t['kind'],
               'type': t['type'], 'date': t['date'], 'owner': t['owner'] if t['owner'] in OWNER else '', 'ai': ai, 'amt': amt, 'lo': lo, 'hi': hi, 'st': t['status']}
        if key in seen:
            if t['status'] == 'Amended': rows[seen[key]] = row; continue      # the amended line replaces the earlier one
            old = rows[seen[key]]
            if old['doc'] != doc and old['ai'] == ai and old['lo'] == lo: continue  # the same trade filed again in a later report
        seen[key] = len(rows); rows.append(row)
for x in rows:
    # a trade date after the report was filed, or before 2023, is a typing mistake in the report; it is shown as filed but not called late
    x['odd'] = 1 if x['date'] > x['filed'] or x['date'] < '2023-01-01' else 0
    x['late'] = 0 if x['odd'] else max(0, (datetime.date.fromisoformat(x['filed']) - datetime.date.fromisoformat(x['date'])).days - 45)

# ---- members
M = {}
for r in reports:
    if not r['m']: continue
    bio, name, p, st, dist = r['m']
    x = M.setdefault(bio, {'bio': bio, 'n': name, 'p': p, 'st': st, 'd': dist, 'r': [], 'pp': [], 't': 0, 'b': 0, 's': 0, 'x': 0, 'lo': 0, 'hi': 0, 'late': 0, 'tk': {}})
    (x['r'] if r['doc'].startswith('2') else x['pp']).append([r['doc'], r['filed'], r['year']])
for t in rows:
    x = M[t['bio']]
    x['t'] += 1; x['lo'] += t['lo']; x['hi'] += t['hi']; x['late'] += 1 if t['late'] else 0
    x['b' if t['type'] == 'P' else 'x' if t['type'] == 'E' else 's'] += 1
    lab = t['ticker'] or t['asset'][:60]
    x['tk'][lab] = x['tk'].get(lab, 0) + 1
per_doc = {}
for t in rows: per_doc[t['doc']] = per_doc.get(t['doc'], 0) + 1
for x in M.values():
    x['tk'] = sorted(x['tk'].items(), key=lambda kv: (-kv[1], kv[0]))[:8]
    x['r'] = [[d, f, y, per_doc.get(d, 0)] for d, f, y in sorted(x['r'], key=lambda z: z[1], reverse=True)]
    x['pp'] = sorted(x['pp'], key=lambda z: z[1], reverse=True)
    m = by_bio.get(x['bio'])
    x['cm'] = [[c[1].replace('House Committee on ', '').replace('Committee on ', ''), c[2]] for c in (m['cm'] if m else []) if c[0].startswith('H') or c[0].startswith('J')][:6]
    x['now'] = 1 if m else 0
mlist = sorted(M.values(), key=lambda x: (-x['t'], -x['hi'], x['n']))
mi = {x['bio']: i for i, x in enumerate(mlist)}

# ---- assets and the most traded
assets, ai_of = [], {}
def aid(t):
    k = t['asset']
    if k not in ai_of: ai_of[k] = len(assets); assets.append([re.sub(r'\s*\[[A-Z]{2}\]\s*$', '', k), t['ticker'], t['kind']])
    return ai_of[k]
docs, di_of = [], {}
def did(d):
    if d not in di_of: di_of[d] = len(docs); docs.append(d)
    return di_of[d]
D0 = datetime.date(2015, 1, 1)   # dates are stored as days after January 1, 2015, to keep the file small
def dn(s): return (datetime.date.fromisoformat(s) - D0).days
out_trades = [[mi[t['bio']], aid(t), dn(t['date']), t['type'], t['ai'] if t['ai'] >= 0 else (t['lo'] if t['ai'] == -2 else -1), t['owner'], did(t['doc']), t['late'], dn(t['filed']), t['odd']]
              for t in sorted(rows, key=lambda t: t['date'], reverse=True)]
top = {}
for t in rows:
    if t['kind'] not in ('ST', 'OP') or not t['ticker']: continue
    k = t['ticker']
    z = top.setdefault(k, {'tk': k, 'n': t['asset'], 't': 0, 'm': set(), 'b': 0, 's': 0, 'R': set(), 'D': set()})
    z['t'] += 1; z['m'].add(t['bio']); z['b' if t['type'] == 'P' else 's'] += 1 if t['type'] in ('P', 'S', 'S (partial)') else 0
    z[M[t['bio']]['p']].add(t['bio']) if M[t['bio']]['p'] in ('R', 'D') else None
toplist = [[z['tk'], re.sub(r'\s*\[[A-Z]{2}\]\s*$', '', z['n']), z['t'], len(z['m']), z['b'], z['s'], len(z['R']), len(z['D'])] for z in sorted(top.values(), key=lambda z: (-len(z['m']), -z['t']))[:60]]

# ---- totals
party = {}
for x in mlist:
    pp = party.setdefault(x['p'], {'m': 0, 't': 0, 'mt': 0}); pp['m'] += 1; pp['t'] += x['t']; pp['mt'] += 1 if x['t'] else 0
tot = {'reports': len(reports), 'read': sum(1 for r in reports if r['doc'].startswith('2')), 'paper': sum(1 for r in reports if not r['doc'].startswith('2')),
       'trades': len(rows), 'members': len(mlist), 'buy': sum(1 for t in rows if t['type'] == 'P'), 'sell': sum(1 for t in rows if t['type'] in ('S', 'S (partial)')),
       'ex': sum(1 for t in rows if t['type'] == 'E'), 'lo': sum(t['lo'] for t in rows), 'hi': sum(t['hi'] for t in rows), 'late': sum(1 for t in rows if t['late']),
       'late_members': len({t['bio'] for t in rows if t['late']}), 'odd': sum(t['odd'] for t in rows), 'noamt': sum(1 for t in rows if t['ai'] == -1)}
assert tot['read'] + tot['paper'] == tot['reports'] and tot['trades'] > 8000, tot
thru = max(r['filed'] for r in reports)
meta = {'built': datetime.date.today().isoformat(), 'thru': thru, 'tot': tot, 'party': party, 'amts': AMTS, 'web': 30,
        'rule': ('Every periodic transaction report that members of the House filed in 2025 and 2026, as listed by the Clerk of the House. '
                 'Each trade is counted once. Amounts are the ranges the law allows, so totals are given as a low and a high. A trade is called late '
                 'when its report came more than 45 days after the trade, the longest the STOCK Act allows. Reports filed on paper are scanned pictures, '
                 'so they are listed and linked but their trades are not counted. Same rules for every member and every party.'),
        'sources': [['Clerk of the House: financial disclosure reports, including periodic transaction reports', 'https://disclosures-clerk.house.gov/FinancialDisclosure'],
                    ['STOCK Act of 2012 (Public Law 112-105)', 'https://www.congress.gov/bill/112th-congress/senate-bill/2038'],
                    ['House Committee on Ethics: financial disclosure guidance', 'https://ethics.house.gov/financial-disclosure'],
                    ['Asset type codes used in the reports', 'https://fd.house.gov/reference/asset-type-codes.aspx'],
                    ['Members and committees (congress-legislators, public domain)', 'https://github.com/unitedstates/congress-legislators']]}
data = {'meta': meta, 'members': [{k: x[k] for k in ('bio', 'n', 'p', 'st', 'd', 'cm', 'now', 't', 'b', 's', 'x', 'lo', 'hi', 'late', 'tk', 'r', 'pp')} for x in mlist],
        'assets': assets, 'docs': docs, 'trades': out_trades, 'top': toplist}
js = ('// Stock trades tracker data. Made by tools/money-trail/build_stocks.py from every House periodic transaction report for 2025 and\n'
      '// 2026 (Clerk of the House) and the congress-legislators committee lists; do not edit by hand.\n'
      'window.TW_STOCKS=' + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';\n')
open(SITE, 'w', encoding='utf-8').write(js)
print('wrote', SITE, len(js), 'bytes;', tot, party, 'unmatched', unmatched)
