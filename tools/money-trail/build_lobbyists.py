"""Lobbyist search (D305): write site/money-trail/lobbyists.js from tools/money-trail/:
    lobbyists_fed_export.json      every lobbyist in the 2025-2026 federal reports and registrations, from fetch_lobbyists.py
    lobbyists_states/XX.json       one file per state lobbyist list (see the README there for each list's source)
Run:  python3 -I tools/money-trail/build_lobbyists.py

Each file the page loads gets one table of firm and client names (S) and rows that point into it, which keeps the files
small. lobbyists.js holds the federal list; the state lists go in lobbyists-s1.js, lobbyists-s2.js and so on, about
2.5 MB each, which the page loads at the same time when the tab opens.
"""
import datetime, glob, json, os

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', '..', 'site', 'money-trail', 'lobbyists.js')
FED = json.load(open(os.path.join(HERE, 'lobbyists_fed_export.json'), encoding='utf-8'))

class Table:
    def __init__(self): self.S, self.IX = [], {}
    def __call__(self, s):
        s = str(s or '').strip()
        if s not in self.IX: self.IX[s] = len(self.S); self.S.append(s)
        return self.IX[s]
sid = Table()

C = {k: i for i, k in enumerate(FED['cols'])}
fed = [[p[C['nm']], [sid(f) for f in p[C['f']]], p[C['fn']], [sid(c) for c in p[C['c']]], p[C['cn']], p[C['r']], p[C['g']], p[C['y']], p[C['j']]] for p in FED['people']]
assert len(fed) == FED['tot']['lobbyists'], 'every federal lobbyist is kept'

states = []
for f in sorted(glob.glob(os.path.join(HERE, 'lobbyists_states', '[A-Z][A-Z].json'))):
    X = json.load(open(f, encoding='utf-8'))
    for k in ('st', 'name', 'agency', 'page', 'years', 'rows'): assert X.get(k), (f, k)
    rows = [[r[0], list(r[1]), r[2] or '', r[3] or '', str(r[4] or '')] for r in X['rows']]
    rows.sort(key=lambda r: r[0].upper())
    states.append({k: X.get(k, '') for k in ('st', 'name', 'agency', 'page', 'link', 'years', 'who', 'whos', 'note', 'fetched')} | {'rows': rows})
    print(X['st'], len(rows), 'lobbyists')

# States not in the search yet, with the reason (tools/money-trail/lobbyists_states/missing.json: [[name, reason], ...]).
MISS = os.path.join(HERE, 'lobbyists_states', 'missing.json')
missing = json.load(open(MISS, encoding='utf-8')) if os.path.exists(MISS) else []

meta = {
    'missing': missing,
    'built': (lambda d: d.strftime('%B ') + str(d.day) + d.strftime(', %Y'))(datetime.date.today()),
    'tot': {'fed': len(fed), 'fedJob': FED['tot']['job'], 'reports': FED['tot']['reports'], 'regs': FED['tot']['regs']},
    'rule': 'Each person is listed by name as filed. Federal: every lobbyist named in a 2025 or 2026 quarterly report (LD-2) or new '
            'registration (LD-1), ' + format(FED['tot']['reports'], ',') + ' reports and ' + format(FED['tot']['regs'], ',') + ' registrations. '
            'Firms and clients are the ones on the most of those filings. States: the lobbyists and the clients (or employers) each state list names, as the state publishes them.',
    'limits': [
        'Names are matched as filed. Two people with the same name are shown as one, and one person filed under two spellings is shown twice. A name on a list does not prove it is the person you know: check the official record.',
        'Federal lists cover lobbying of Congress and federal agencies only. A person who lobbies only a state, county or city is not on them. Each state list covers that state only.',
        'Lobbying is legal and must be registered. Being listed here does not mean anyone broke a rule.'],
    'sources': [['Federal quarterly reports (LD-2), House Clerk bulk files', 'https://disclosurespreview.house.gov/'],
                ['Federal registrations (LD-1), same bulk files', 'https://disclosurespreview.house.gov/'],
                ['Search one federal report at a time (LDA.gov)', 'https://lda.gov/filings/public/filing/search/']]}

# State lists in chunks of about 2.5 MB, each with its own name table.
DUMP = lambda x: json.dumps(x, ensure_ascii=False, separators=(',', ':'))
chunks, cur, size = [], [], 0
for st in states:
    n = len(DUMP(st['rows']))
    if cur and size + n > 2500000: chunks.append(cur); cur, size = [], 0
    cur.append(st); size += n
if cur: chunks.append(cur)
DIR = os.path.dirname(OUT)
for old in glob.glob(os.path.join(DIR, 'lobbyists-s[0-9]*.js')): os.remove(old)  # files this script wrote before
names = []
for i, ch in enumerate(chunks, 1):
    t = Table()
    out = [dict(st, rows=[[r[0], [t(c) for c in r[1]], r[2], r[3], r[4]] for r in st['rows']]) for st in ch]
    body = 'window.TW_LOBBYISTS_PART(' + DUMP({'S': t.S, 'states': out}) + ');'
    nm = 'lobbyists-s%d.js' % i; names.append(nm)
    open(os.path.join(DIR, nm), 'w', encoding='utf-8').write(body)
    print('wrote', nm, len(body), 'bytes:', ', '.join(x['st'] for x in ch))
meta['parts'] = names
meta['states'] = [[st['st'], st['name'], len(st['rows'])] for st in states]
X = {'meta': meta, 'S': sid.S, 'fed': fed}
s = 'window.TW_LOBBYISTS=' + DUMP(X) + ';'
open(OUT, 'w', encoding='utf-8').write(s)
print('wrote', OUT, len(s), 'bytes;', len(fed), 'federal lobbyists;', len(sid.S), 'names in the table')
