#!/usr/bin/env python3
"""Health care tracker (D314): Medicare for All and other roads to universal coverage.

Writes site/money-trail/healthcare.js (window.TW_HEALTH) from these files in tools/money-trail/:
    healthcare.json          hand-checked facts: spending, the uninsured, the 2025 law, cost studies (both sides),
                             administrative cost studies, polling, state efforts, limits. Every item names its sources.
    healthcare_bills.json    the bills and their sponsors and cosponsors, from the GovInfo BILLSTATUS files
                             (www.govinfo.gov/bulkdata/BILLSTATUS/119/), read with fetch_healthcare.js
    healthcare_lda.json      every 2025-2026 lobbying report (LD-2) whose issue text names Medicare for All, single
                             payer, H.R. 3069 or S. 1506, from the lda.gov API, read with fetch_healthcare.js
    healthcare_fec.json      health-industry PACs and their direct gifts to candidates in the 2025-2026 cycle, from the
                             FEC bulk files webk26, cm26 and pas226, read with fetch_healthcare.js
    healthcare_members.json  current members of Congress (bioguide id, name, chamber, party, state, district) from
                             unitedstates.github.io/congress-legislators
    lobbying_export.json     the Lobbying tracker's 2025-2026 totals per client (for the health industry lobbying bars)
Run from the repo root:
    python3 -I tools/money-trail/build_healthcare.py
Standard library only. It stops on any failed check:
    - every source link is https and every hand item has at least two sources, one of them official or primary
      (the fact boxes, studies and states); a state marked press_only has news sources only, and the page says so;
    - the sponsor is a current member and no cosponsor is counted twice; a cosponsor who is no longer in the current
      members list is kept, flagged, and left out of the money comparison;
    - every PAC used has a sector, and the sector totals add up to the PAC total;
    - every lobbying report has a client and at least one quoted line that names the bill or single payer.
The stance shown for a lobbying report ("in support") is read from the report's own words; anything else is shown as
"does not say for or against".
"""
import datetime, json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.join(HERE, '..', '..', 'site', 'money-trail', 'healthcare.js')
load = lambda n: json.load(open(os.path.join(HERE, n), encoding='utf-8'))
H = load('healthcare.json')
B = load('healthcare_bills.json')
L = load('healthcare_lda.json')
F = load('healthcare_fec.json')
M = load('healthcare_members.json')
X = load('lobbying_export.json')


def fail(msg):
    sys.exit('build_healthcare: ' + msg)


def https(u, where):
    if not isinstance(u, str) or not u.startswith('https://'):
        fail(where + ': link missing or not https: ' + repr(u))


def check_sources(src, where, need=2, primary=True):
    if not isinstance(src, list) or len(src) < need:
        fail(where + ': needs at least %d sources' % need)
    for s in src:
        if len(s) < 2 or not s[0].strip():
            fail(where + ': source without a name')
        https(s[1], where)
    if primary and len(src) >= 2 and not any(len(s) > 2 and s[2] for s in src):
        fail(where + ': no official or primary source marked')


# ---- Hand facts.
for k in ('spending', 'uninsured', 'law_2025'):
    check_sources(H[k]['sources'], k)
for side in H['law_2025']['sides']:
    check_sources(side[2], 'law_2025 side ' + side[0])
for k, v in H['bill_notes'].items():
    if v['kind'] not in ('single', 'state', 'option') or not v['what'].strip():
        fail('bill note ' + k)
    https(v['said'][1], 'bill note ' + k)
for e in H['estimates']:
    check_sources(e['sources'], 'estimate ' + e['id'])
for a in H['admin']:
    check_sources(a['sources'], 'admin ' + a['id'], need=1)
check_sources(H['polls']['sources'], 'polls')
for s in H['states']:
    # press_only: no official page was read for this state; the page says so next to it.
    if s.get('press_only'):
        check_sources(s['sources'], 'state ' + s['st'], primary=False)
        if any(len(x) > 2 and x[2] for x in s['sources']):
            fail('state ' + s['st'] + ': press_only but a primary source is marked')
    else:
        check_sources(s['sources'], 'state ' + s['st'])
for s in H['sources']:
    https(s[1], 'sources')
parts = sum(p[1] for p in H['spending']['parts'])
if parts > H['spending']['total']:
    fail('spending parts add up to more than the total')

# ---- Members.
MEM = {}
for b, name, typ, party, st, dist in M['members']:
    MEM[b] = {'b': b, 'n': name, 'c': typ, 'p': {'Democrat': 'D', 'Republican': 'R', 'Independent': 'I'}.get(party, party[:1]), 's': st, 'd': dist}
if len(MEM) < 530:
    fail('current member list looks short: %d' % len(MEM))

# ---- PACs: sector checks, exclusions found by hand when the word list matched the wrong committee.
SECTORS = {
    'drugs': 'Drug makers and biotech',
    'insurers': 'Insurers and drug-benefit managers',
    'hospitals': 'Hospitals, nursing homes and dialysis',
    'clinicians': 'Doctors, nurses and other clinicians',
    'unions': 'Health care workers\' unions',
    'other': 'Drug wholesalers, devices and labs',
}
DROP = re.compile(r'SEIU COPE|32BJ|DISTRICT COUNCIL 37|DAY & ZIMMERMANN|CORTEVA|PHARMAVITE|LIVERAMP|SMITHFIELD|JAPANESE AMERICAN|'
                  r'AMERICAN MUSLIM|RED HOOK|MOLINARO|RYMAN HOSPITALITY|PHYSICIANS MUTUAL|BAYER US')
MOVE = [(re.compile(r"CAPITAL DISTRICT PHYSICIANS'? HEALTH PLAN|WISCONSIN PHYSICIANS SERVICE INSURANCE"), 'insurers'),
        (re.compile(r'DISTRICT 1199C'), 'unions')]
pacs = {}
for p in F['pacs']:
    if DROP.search(p['n']):
        continue
    sec = p['sec']
    for rx, s in MOVE:
        if rx.search(p['n']):
            sec = s
    if sec not in SECTORS:
        fail('PAC without a sector: ' + p['n'])
    pacs[p['id']] = dict(p, sec=sec, cand=0)
# Recount each PAC's gifts from the per-member table, so dropped PACs leave every total.
per_member = {}
other_cand = {}
for b, gifts in F['members'].items():
    for pid, amt in gifts.items():
        if pid not in pacs:
            continue
        per_member.setdefault(b, {}).setdefault(pacs[pid]['sec'], 0)
        per_member[b][pacs[pid]['sec']] += amt
for p in F['pacs']:
    if p['id'] in pacs:
        pacs[p['id']]['cand'] = p['cand']
total = sum(p['cand'] for p in pacs.values())
by_sec = {s: sum(p['cand'] for p in pacs.values() if p['sec'] == s) for s in SECTORS}
if abs(sum(by_sec.values()) - total) > 0.5:
    fail('PAC sector totals do not add up')
to_members = sum(sum(v.values()) for v in per_member.values())
if to_members > total + 0.5:
    fail('more PAC money to members than PAC total')
member_total = {b: round(sum(v.values())) for b, v in per_member.items()}
corporate = ('drugs', 'insurers', 'hospitals', 'other')

# ---- Bills.
KIND = {'hr': ('H.R.', 'house-bill'), 's': ('S.', 'senate-bill')}
NOTES = H['bill_notes']
bills, cos_sets = [], {}
for b in B['bills']:
    m = re.match(r'^(hr|s)(\d+)$', b['id'])
    if not m or b['id'] not in NOTES:
        fail('bill without notes: ' + b['id'])
    t, n = m.groups()
    sp = b['sponsors'][0]
    cos, seen = [], set()
    for c in b['cosponsors']:
        if c.get('withdrawn'):
            continue
        if c['b'] in seen:
            fail(b['id'] + ': cosponsor twice: ' + c['b'])
        seen.add(c['b'])
        # A cosponsor missing from the current-members list has left Congress since signing on
        # (or the list is behind). Keep the name from the bill file and flag it; the page says so.
        gone = 0 if c['b'] in MEM else 1
        name = MEM[c['b']]['n'] if not gone else (c['first'] + ' ' + c['last'])
        cos.append([c['b'], name, c['party'], c['state'], '' if t == 's' else (c['district'] or ''), c['date'], 1 if c['orig'] == 'True' else 0, gone])
    cos.sort(key=lambda r: (r[3], r[1]))
    if sp['b'] not in MEM:
        fail(b['id'] + ': sponsor not a current member')
    parties = {}
    for r in cos:
        parties[r[2]] = parties.get(r[2], 0) + 1
    cos_sets[b['id']] = seen | {sp['b']}
    bills.append({'id': b['id'], 'label': KIND[t][0] + ' ' + n, 'title': b['title'], 'chamber': 'house' if t == 'hr' else 'senate',
                  'introduced': b['introduced'], 'sponsor': [sp['b'], MEM[sp['b']]['n'], sp['party'], sp['state'], '' if t == 's' else (sp['district'] or '')],
                  'cos': cos, 'parties': parties, 'latest': [b['latest']['date'], b['latest']['text']], 'kind': NOTES[b['id']]['kind'],
                  'what': NOTES[b['id']]['what'], 'said': NOTES[b['id']]['said'], 'url': 'https://www.congress.gov/bill/119th-congress/' + KIND[t][1] + '/' + n})
ORDER = {'single': 0, 'state': 1, 'option': 2}
bills.sort(key=lambda x: (ORDER[x['kind']], -len(x['cos'])))
m4a = {x['id']: x for x in bills}
if 'hr3069' not in m4a or 's1506' not in m4a:
    fail('Medicare for All bills missing')

# ---- Health PAC money and the Medicare for All sponsors: averages, never a claim about why.
def group_stats(ids):
    vals = sorted(member_total.get(b, 0) for b in ids)
    corp = sorted(round(sum(per_member.get(b, {}).get(s, 0) for s in corporate)) for b in ids)
    n = len(vals)
    med = lambda v: (v[n // 2] if n % 2 else (v[n // 2 - 1] + v[n // 2]) / 2) if n else 0
    return {'n': n, 'avg': round(sum(vals) / n) if n else 0, 'median': round(med(vals)), 'zero': sum(1 for v in vals if v == 0),
            'corp_avg': round(sum(corp) / n) if n else 0, 'corp_zero': sum(1 for v in corp if v == 0)}
house = {b for b, m in MEM.items() if m['c'] == 'rep'}
senate = {b for b, m in MEM.items() if m['c'] == 'sen'}
h_on = cos_sets['hr3069'] & house
s_on = cos_sets['s1506'] & senate
compare = {
    'house_on': group_stats(h_on), 'house_off_d': group_stats({b for b in house - h_on if MEM[b]['p'] == 'D'}),
    'house_off_r': group_stats({b for b in house - h_on if MEM[b]['p'] == 'R'}),
    'senate_on': group_stats(s_on), 'senate_off_d': group_stats({b for b in senate - s_on if MEM[b]['p'] in ('D', 'I')}),
    'senate_off_r': group_stats({b for b in senate - s_on if MEM[b]['p'] == 'R'}),
}
for k, v in compare.items():
    if not v['n']:
        fail('empty comparison group: ' + k)
top_members = sorted(member_total.items(), key=lambda x: -x[1])[:15]
top_members = [[b, MEM[b]['n'], MEM[b]['c'], MEM[b]['p'], MEM[b]['s'], v, 1 if (b in cos_sets['hr3069'] or b in cos_sets['s1506']) else 0] for b, v in top_members if b in MEM]
pac_list = sorted(pacs.values(), key=lambda p: -p['cand'])
top_pacs = [[p['n'].title(), p['sec'], round(p['cand']), p['nc']] for p in pac_list[:20]]
# Dollars per member for the two Medicare for All bills, so each name can show it.
pac_by_member = {b: member_total.get(b, 0) for b in (cos_sets['hr3069'] | cos_sets['s1506'])}

# ---- Lobbying reports that name Medicare for All.
SUPPORT = re.compile(r'\bin support\b|\bsupport(?:ed|s)?\b[^.;]{0,60}(medicare\s*for\s*all|3069|1506|universal)|(medicare\s*for\s*all|3069|1506)[^.;]{0,40}\bsupport\b|^support', re.I)
# Opposition must sit next to the bill's name: reports list many bills in one line, each with its own stance.
OPPOSE = re.compile(r'\boppos\w*\b[^.;]{0,40}(medicare\s*for\s*all|3069|1506|single[\s-]*payer)|(medicare\s*for\s*all|3069|1506|single[\s-]*payer)[^.;]{0,25}\boppos', re.I)
NAMES = re.compile(r'medicare\s*for\s*all|single[\s-]*payer|H\.?\s?R\.?\s?3069|S\.?\s?1506', re.I)
clients = {}
for f in L['filings']:
    if not f['client'] or not f['text']:
        fail('lobbying report without client or text: ' + f['id'])
    if not any(NAMES.search(t) for t in f['text']):
        fail('lobbying report text does not name the bill: ' + f['id'])
    c = clients.setdefault(f['client'], {'client': f['client'], 'reg': set(), 'q': set(), 'latest': None, 'text': [], 'support': False, 'oppose': False})
    c['reg'].add(f['registrant'])
    c['q'].add('%d Q%s' % (f['year'], {'first_quarter': 1, 'second_quarter': 2, 'third_quarter': 3, 'fourth_quarter': 4}.get(f['period'], '?')))
    key = (f['year'], f['period'])
    if c['latest'] is None or key > c['latest'][0]:
        c['latest'] = (key, f['id'])
    for t in f['text']:
        rel = [s for s in re.split(r'(?<=[.;])\s+', t) if NAMES.search(s)] or [t]
        for s in rel:
            if SUPPORT.search(s):
                c['support'] = True
            if OPPOSE.search(s):
                c['oppose'] = True
        if t not in c['text']:
            c['text'].append(t)
# A mention of single payer that is not about Medicare for All (PhRMA's lines are about a drug pricing model).
ASIDE = re.compile(r'International Pricing Index', re.I)
lda = []
for c in clients.values():
    aside = all(ASIDE.search(t) for t in c['text'])
    stance = 'support' if c['support'] and not c['oppose'] else 'oppose' if c['oppose'] and not c['support'] else 'none'
    lda.append({'client': c['client'].strip(), 'reg': sorted(c['reg']), 'q': sorted(c['q']), 'n': len(c['q']), 'stance': stance, 'aside': 1 if aside else 0,
                # Reports store windows of text around each match; show the fullest ones that name the bill in words.
                'text': sorted(c['text'], key=lambda t: (not re.search(r'medicare\s*for\s*all', t, re.I), -len(t)))[:2], 'url': 'https://lda.gov/filings/public/filing/' + c['latest'][1] + '/print/'})
lda.sort(key=lambda x: (x['aside'], {'support': 0, 'oppose': 1, 'none': 2}[x['stance']], -x['n'], x['client']))

# ---- Health industry lobbying on all issues, from the Lobbying tracker's data (same word lists as the PACs).
WORDS = [
    ('unions', r'NURSES UNITED|UNION OF HEALTHCARE WORKERS|HEALTHCARE WORKERS EAST'),
    ('insurers', r"UNITEDHEALTH|UNITED HEALTHCARE|ELEVANCE|ANTHEM|CIGNA|HUMANA|CENTENE|AETNA|CVS HEALTH|BLUE CROSS|BLUECROSS|BLUE SHIELD|HEALTH INSURANCE PLANS|MOLINA|HEALTH CARE SERVICE CORP|KAISER FOUNDATION|PHARMACEUTICAL CARE MANAGEMENT|DELTA DENTAL|HIGHMARK|PREMERA|OSCAR HEALTH|ALIGNMENT HEALTH|EXPRESS SCRIPTS|OPTUM"),
    ('drugs', r'PHARMACEUTICAL RESEARCH|^PHRMA$|PFIZER|MERCK|LILLY|ABBVIE|AMGEN|JOHNSON & JOHNSON|BRISTOL|GILEAD|NOVARTIS|SANOFI|ASTRAZENECA|GENENTECH|NOVO NORDISK|BIOGEN|BIOTECHNOLOGY INNOVATION|VERTEX|TAKEDA|REGENERON|ALNYLAM|ALEXION|BIOMARIN|OTSUKA|GLAXO|GSK|BOEHRINGER|TEVA|VIATRIS|ASTELLAS|EISAI|JAZZ PHARM|NEUROCRINE|ALKERMES|ACCESSIBLE MEDICINES|EMD SERONO|(?<!CARE )PHARMACEUTICALS?\b|BIOPHARM'),
    ('hospitals', r'HOSPITAL(?!ITY)|HCA HEALTHCARE|TENET HEALTHCARE|AMERICAN HEALTH CARE ASSOCIATION|DAVITA|FRESENIUS|ASCENSION|COMMONSPIRIT|UNIVERSAL HEALTH SERVICES|COMMUNITY HEALTH SYSTEMS|LIFEPOINT|ENCOMPASS HEALTH|SELECT MEDICAL|HOSPICE|HOME CARE|DIALYSIS|MASS GENERAL|MOUNT SINAI|NEW YORK AND PRESBYTERIAN|CARE AT HOME'),
    ('clinicians', r'MEDICAL ASSOCIATION|PHYSICIANS|SURGEONS|ANESTHESIOLOG|RADIOLOG|NURSES ASSOCIATION|NURSE ANESTHET|NURSE PRACTITIONER|DENTAL ASSOCIATION|OPTOMETRIC|CHIROPRACT|PODIATR|PSYCHIATRIC|PSYCHOLOGICAL|ONCOLOGY|NEUROLOGY|CARDIOLOGY|DERMATOLOGY|OPHTHALMOLOGY|GASTROENTEROLOG|UROLOG|PATHOLOGISTS|PHYSICAL THERAPY|AUDIOLOGY|PHARMACISTS|AMERICAN MEDICAL COLLEGES'),
    ('other', r'MCKESSON|CARDINAL HEALTH|CENCORA|AMERISOURCE|ABBOTT LAB|MEDTRONIC|GE HEALTHCARE|GE PRECISION HEALTHCARE|HEALTHCARE DISTRIBUTION|ADVANCED MEDICAL TECHNOLOGY|CLINICAL LAB|QUEST DIAGNOSTICS|LABCORP|BECTON|STRYKER|BOSTON SCIENTIFIC|SIEMENS MEDICAL|BAXTER|EDWARDS LIFESCIENCES|HOLOGIC|INTUITIVE SURGICAL|ZIMMER|SENIOR CARE PHARMACY|HEALTHCARE SUPPLY CHAIN'),
]
WORDS = [(k, re.compile(rx)) for k, rx in WORDS]
NOT_HEALTH = re.compile(r'VETERINAR|HOSPITALITY|LIFE INSURANCE|MUTUAL LIFE|PROPERTY CASUALTY|BAYER|ALTRIA|CONSUMER TECHNOLOGY|TARGET HOSPITALITY|AFLAC|ALLSTATE|NATIONWIDE MUTUAL|NEW YORK LIFE|NORTHWESTERN MUTUAL|AMERICAN COUNCIL OF LIFE')
def sector_of(name):
    up = name.upper().strip()
    if NOT_HEALTH.search(up):
        return None
    for k, rx in WORDS:
        if rx.search(up):
            return k
    return None
rows = [(c['n'], c['t25'], c['t26'], c['k']) for c in X['det']] + [(r[0], r[1], r[2], None) for r in X['list']]
lob = {s: {'t25': 0, 't26': 0, 'n': 0, 'top': []} for s in SECTORS}
seen_names = set()
for name, t25, t26, key in rows:
    if name.upper() in seen_names:
        continue
    seen_names.add(name.upper())
    s = sector_of(name)
    if not s:
        continue
    lob[s]['t25'] += t25; lob[s]['t26'] += t26; lob[s]['n'] += 1
    lob[s]['top'].append([name.strip(), t25, t26])
for s in lob.values():
    s['top'] = sorted(s['top'], key=lambda r: -(r[1] + r[2]))[:8]
lob_total = [sum(v['t25'] for v in lob.values()), sum(v['t26'] for v in lob.values())]
meta_lob = {'through': '2026 Q3', 'all_t25': X['tot']['t25'], 'all_t26': X['tot']['t26'], 'clients_listed': len(X['det']) + len(X['list'])}

out = {
    'meta': {'built': datetime.date.today().isoformat(), 'checked': H['checked'], 'bills_read': B['fetched'], 'lda_read': L['fetched'],
             'fec_read': F['fetched'], 'fec_file_date': F['pas226_last_modified'], 'sources': H['sources'], 'limits': H['limits']},
    'spending': H['spending'], 'uninsured': H['uninsured'], 'law_2025': H['law_2025'],
    'bills': bills, 'estimates': H['estimates'], 'admin': H['admin'], 'polls': H['polls'], 'states': H['states'],
    'lda': lda, 'lda_filings': len(L['filings']),
    'lobby': {'sectors': lob, 'total': lob_total, 'meta': meta_lob},
    'pacs': {'sectors': {s: round(v) for s, v in by_sec.items()}, 'total': round(total), 'count': len([p for p in pacs.values() if p['cand'] > 0]),
             'top': top_pacs, 'compare': compare, 'top_members': top_members, 'by_member': pac_by_member},
    'sector_names': SECTORS,
}
js = ('// Health care tracker data (D314). Made by tools/money-trail/build_healthcare.py from hand-checked facts in\n'
      '// healthcare.json and the GovInfo, lda.gov and FEC files named there; do not edit by hand.\n'
      'window.TW_HEALTH=' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n')
open(SITE, 'w', encoding='utf-8').write(js)
print('wrote', os.path.relpath(SITE), len(js), 'bytes;', len(bills), 'bills,', len(lda), 'lobbying clients,', len(pacs), 'PACs, $%s to candidates' % format(round(total), ','))
print('compare', json.dumps(compare))
