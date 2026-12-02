"""Lobbyist money (D306): write site/money-trail/lobbyist-money.js for the Lobbyist search tab.

Input: a folder holding the part files of three jobs run on a home computer (Dec 1, 2026) from free official bulk files,
for every name in the Lobbyist search (federal and state lists):
    job1/  lobbyist-money-job1-partN.json and -committees-partN.json
           FEC 2025-2026 "Contributions by individuals" (indiv26.zip) rows whose name matches a lobbyist (last and first
           name) and whose employer matches one of that lobbyist's firms or clients, or whose occupation says lobbying.
           Committee names from cm26.zip.
    job2/  lobbyist-money-job2-partN.json  state lobbyist pay and spending: Oklahoma lobbyist expenditures (Guardian bulk
           files), Washington L2 monthly reports (data.wa.gov 9nnw-c693), Colorado monthly disclosures (data.colorado.gov).
    job3/  lobbyist-money-job3-partN.json  Oklahoma state campaign contributions by Oklahoma lobbyists (Guardian bulk
           files), kept only when the employer or occupation checks out. The name-only matches (unconfirmed parts) are left out.
Run:  python3 -I tools/money-trail/build_lobbyist_money.py DIR

Counting rules, the same for everyone:
  - FEC: memo entries (memo code X) are left out, since they repeat money reported on another line. Refunds (22Y) are left
    out. A gift passed through ActBlue or WinRed can be filed twice, once by the conduit and once by the candidate; the
    conduit's row is dropped when the same person gave the same amount within 3 days to a committee that is not a conduit.
  - Oklahoma gifts: the same amount to the same recipient on the same day is counted once (amended and original reports
    can both be in the bulk file).
  - State pay and spending: only 2025 and 2026. Colorado rows dated other years are typing errors in the source and are left out.
"""
import collections, datetime, glob, json, os, re, sys, unicodedata

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', '..', 'site', 'money-trail', 'lobbyist-money.js')
SRC = sys.argv[1]
CONDUITS = {'C00401224', 'C00694323'}  # ActBlue, WinRed


def plain(s):
    s = unicodedata.normalize('NFD', str(s or ''))
    s = ''.join(c for c in s if not unicodedata.combining(c))
    return re.sub(r'[^a-z0-9]+', ' ', s.lower()).strip()


def rows(pat):
    for f in sorted(glob.glob(os.path.join(SRC, pat)), key=lambda f: int(re.search(r'part(\d+)', f).group(1))):
        X = json.load(open(f, encoding='utf-8'))
        for r in X['rows']:
            yield r


def check(pat, n_rows):
    seen = 0; tot = None
    for f in glob.glob(os.path.join(SRC, pat)):
        X = json.load(open(f, encoding='utf-8')); seen += len(X['rows']); tot = X['row_count_total']
    assert seen == tot, (pat, seen, tot)
    return seen


# Every lobbyist in the search, so each money row is tied to a person the tab shows.
SITE = set()
FED = json.load(open(os.path.join(HERE, 'lobbyists_fed_export.json'), encoding='utf-8'))
SITE |= {'US|' + plain(p[0]) for p in FED['people']}
for f in glob.glob(os.path.join(HERE, 'lobbyists_states', '[A-Z][A-Z].json')):
    X = json.load(open(f, encoding='utf-8'))
    SITE |= {X['st'] + '|' + plain(r[0]) for r in X['rows']}
key = lambda lst, nm: lst + '|' + plain(nm)
P = collections.defaultdict(dict)
dropped = collections.Counter()

# Job 1: FEC giving.
check('job1/lobbyist-money-job1-part*.json', 0); check('job1/lobbyist-money-job1-committees-part*.json', 0)
CM = dict(rows('job1/lobbyist-money-job1-committees-part*.json'))
by = collections.defaultdict(list)
for r in rows('job1/lobbyist-money-job1-part[0-9]*.json'):
    lst, nm, fec_nm, city, st, emp, occ, cmte, amt, date, sub, why, same, memo, tp = r
    if memo == 'X': dropped['fec memo'] += 1; continue
    if tp == '22Y': dropped['fec refund'] += 1; continue
    by[key(lst, nm)].append((cmte, float(amt or 0), date, tp, same, why))
d = lambda s: datetime.date.fromisoformat(s)
cmtes = {}
for k, rs in by.items():
    if k not in SITE: dropped['fec not on a list'] += len(rs); continue
    solid = [x for x in rs if x[0] not in CONDUITS and x[3] != '24T']
    keep = list(solid)
    for x in rs:
        if x in solid: continue
        if any(abs(y[1] - x[1]) < 0.005 and abs((d(y[2]) - d(x[2])).days) <= 3 for y in solid): dropped['fec conduit repeat'] += 1; continue
        keep.append(x)
    if not keep: continue
    tot = collections.Counter(); cnt = collections.Counter()
    for x in keep: tot[x[0]] += x[1]; cnt[x[0]] += 1
    top = sorted(tot, key=lambda c: -tot[c])[:6]
    for c in top: cmtes.setdefault(c, CM.get(c, c))
    dates = sorted(x[2] for x in keep)
    occ_only = all(x[5].startswith('occupation') for x in keep)
    P[k]['f'] = [round(sum(tot.values()), 2), len(keep), 1 if max(x[4] for x in keep) > 1 else 0, 1 if occ_only else 0, len(tot),
                 dates[0], dates[-1], [[c, round(tot[c], 2), cnt[c]] for c in top]]

# Job 2: state pay and spending.
check('job2/lobbyist-money-job2-part*.json', 0)
for r in rows('job2/lobbyist-money-job2-part*.json'):
    st, yr, nm, sid, what, total, det, src = r
    k = key(st, nm)
    if yr not in ('2025', '2026'): dropped['state year typo'] += 1; continue
    if k not in SITE: dropped['state not on a list'] += 1; continue
    if not total: continue
    if st == 'OK':
        rec = collections.Counter()
        for it in det.get('items', []): rec[it[2]] += it[1]
        row = [yr, round(total, 2), len(det.get('items', [])), [[a, round(b, 2)] for a, b in rec.most_common(3) if b > 0]]
    elif st == 'WA':
        emp = sorted(((e, v['compensation'] + v['expenses']) for e, v in det.get('by_employer', {}).items()), key=lambda x: -x[1])
        row = [yr, round(total, 2), round(det.get('compensation', 0), 2), round(det.get('expenses', 0), 2), [[e, round(v, 2)] for e, v in emp[:3] if v > 0], len([e for e in emp if e[1] > 0])]
    else:
        inc = sorted(det.get('income_by_client', {}).items(), key=lambda x: -x[1])
        row = [yr, round(total, 2), round(det.get('income', 0), 2), round(det.get('expenditures', 0), 2), [[c, round(v, 2)] for c, v in inc[:3] if v > 0], len([c for c in inc if c[1] > 0])]
    P[k].setdefault('s', []).append(row)
for p in P.values():
    if 's' in p: p['s'].sort()

# Job 3: Oklahoma state campaign gifts (confirmed matches only).
check('job3/lobbyist-money-job3-part*.json', 0)
og = collections.defaultdict(dict)
for r in rows('job3/lobbyist-money-job3-part*.json'):
    lst, nm, as_filed, city, st, emp, occ, rcpt, ctype, amt, date, rid, amended, why = r
    k = key(lst, nm)
    if k not in SITE: dropped['ok gift not on a list'] += 1; continue
    t = (rcpt, round(float(amt), 2), date)
    if t in og[k]: dropped['ok gift repeat'] += 1; continue
    og[k][t] = ctype
for k, g in og.items():
    tot = collections.Counter(); cnt = collections.Counter(); typ = {}
    for (rc, a, dt), ct in g.items(): tot[rc] += a; cnt[rc] += 1; typ[rc] = ct
    top = sorted(tot, key=lambda c: -tot[c])[:6]
    dates = sorted(datetime.datetime.strptime(dt, '%m/%d/%Y').date().isoformat() for (_, _, dt) in g)
    P[k]['o'] = [round(sum(tot.values()), 2), len(g), len(tot), dates[0], dates[-1], [[c, typ[c], round(tot[c], 2), cnt[c]] for c in top]]

STATUS = json.load(open(os.path.join(SRC, 'lobbyist-money-status.json'), encoding='utf-8')) if os.path.exists(os.path.join(SRC, 'lobbyist-money-status.json')) else {}
not_done = {s: v.get('reason', '') for s, v in STATUS.get('job2', {}).get('states', {}).items() if v.get('state') != 'done'}
meta = {
    'built': '2026-12-01',
    'cmte': cmtes,
    'sources': [['FEC bulk file, contributions by individuals 2025-2026', 'https://www.fec.gov/files/bulk-downloads/2026/indiv26.zip'],
                ['Oklahoma Ethics Commission, lobbyist expenditures 2026 (bulk file)', 'https://guardian.ok.gov/PublicSite/Docs/BulkDataDownloads/2026_LobbyistExpenditures.csv.zip'],
                ['Oklahoma Ethics Commission, contributions 2026 (bulk file)', 'https://guardian.ok.gov/PublicSite/Docs/BulkDataDownloads/2026_ContributionLoanExtract.csv.zip'],
                ['Washington L2 monthly lobbyist reports (data.wa.gov)', 'https://data.wa.gov/resource/9nnw-c693.json'],
                ['Colorado lobbyist income (data.colorado.gov)', 'https://data.colorado.gov/resource/dxfk-9ifj.json']],
    'pay_states': ['OK', 'WA', 'CO'], 'pay_missing': not_done, 'gift_states': ['OK'],
    'counts': {'people': len(P), 'fec_people': sum(1 for p in P.values() if 'f' in p), 'state_people': sum(1 for p in P.values() if 's' in p),
               'ok_gift_people': sum(1 for p in P.values() if 'o' in p), 'dropped': dict(dropped)}}
s = 'window.TW_LOBBYIST_MONEY=' + json.dumps({'meta': meta, 'P': P}, ensure_ascii=False, separators=(',', ':')) + ';'
open(OUT, 'w', encoding='utf-8').write(s)
print('wrote', OUT, len(s), 'bytes', meta['counts'])
