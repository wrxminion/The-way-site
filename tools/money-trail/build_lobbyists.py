"""Lobbyist search (D305): write site/money-trail/lobbyists.js from tools/money-trail/:
    lobbyists_fed_export.json      every lobbyist in the 2025-2026 federal reports and registrations, from fetch_lobbyists.py
    lobbyists_states/XX.json       one file per state lobbyist list (see the README there for each list's source)
Run:  python3 -I tools/money-trail/build_lobbyists.py

The page gets one table of firm and client names (S) and rows that point into it, which keeps the file small.
"""
import datetime, glob, json, os

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', '..', 'site', 'money-trail', 'lobbyists.js')
FED = json.load(open(os.path.join(HERE, 'lobbyists_fed_export.json'), encoding='utf-8'))

S, IX = [], {}
def sid(s):
    s = str(s or '').strip()
    if s not in IX: IX[s] = len(S); S.append(s)
    return IX[s]

C = {k: i for i, k in enumerate(FED['cols'])}
fed = [[p[C['nm']], [sid(f) for f in p[C['f']]], p[C['fn']], [sid(c) for c in p[C['c']]], p[C['cn']], p[C['r']], p[C['g']], p[C['y']], p[C['j']]] for p in FED['people']]
assert len(fed) == FED['tot']['lobbyists'], 'every federal lobbyist is kept'

states = []
for f in sorted(glob.glob(os.path.join(HERE, 'lobbyists_states', '*.json'))):
    X = json.load(open(f, encoding='utf-8'))
    for k in ('st', 'name', 'agency', 'page', 'years', 'rows'): assert X.get(k), (f, k)
    rows = [[r[0], [sid(c) for c in r[1]], r[2] or '', r[3] or '', str(r[4] or '')] for r in X['rows']]
    rows.sort(key=lambda r: r[0].upper())
    states.append({k: X.get(k, '') for k in ('st', 'name', 'agency', 'page', 'link', 'years', 'who', 'whos', 'note', 'fetched')} | {'rows': rows})
    print(X['st'], len(rows), 'lobbyists')

meta = {
    'built': (lambda d: d.strftime('%B ') + str(d.day) + d.strftime(', %Y'))(datetime.date.today()),
    'tot': {'fed': len(fed), 'fedJob': FED['tot']['job'], 'reports': FED['tot']['reports'], 'regs': FED['tot']['regs']},
    'rule': 'Each person is listed by name as filed. Federal: every lobbyist named in a 2025 or 2026 quarterly report (LD-2) or new '
            'registration (LD-1), ' + format(FED['tot']['reports'], ',') + ' reports and ' + format(FED['tot']['regs'], ',') + ' registrations. '
            'Firms and clients are the ones on the most of those filings. States: the lobbyists and the clients (or employers) each state list names, as the state publishes them.',
    'limits': [
        'Names are matched as filed. Two people with the same name are shown as one, and one person filed under two spellings is shown twice. A name on a list does not prove it is the person you know: check the official record.',
        'Federal lists cover lobbying of Congress and federal agencies only. A person who lobbies only a state, county or city is not on them. Each state list covers that state only.',
        'States with no list here are not covered yet. Many states publish a list that can only be searched one name at a time.',
        'Lobbying is legal and must be registered. Being listed here does not mean anyone broke a rule.'],
    'sources': [['Federal quarterly reports (LD-2), House Clerk bulk files', 'https://disclosurespreview.house.gov/'],
                ['Federal registrations (LD-1), same bulk files', 'https://disclosurespreview.house.gov/'],
                ['Search one federal report at a time (LDA.gov)', 'https://lda.gov/filings/public/filing/search/']]}

X = {'meta': meta, 'S': S, 'fed': fed, 'states': states}
s = 'window.TW_LOBBYISTS=' + json.dumps(X, ensure_ascii=False, separators=(',', ':')) + ';'
open(OUT, 'w', encoding='utf-8').write(s)
print('wrote', OUT, len(s), 'bytes;', len(fed), 'federal lobbyists;', len(S), 'names in the table')
