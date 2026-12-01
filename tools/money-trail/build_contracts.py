"""Contracts tracker: write site/money-trail/contracts.js from tools/money-trail/:
    contracts_usaspending.json  from fetch_contracts.js (run in a browser tab on api.usaspending.gov):
                                ICE contract and grant totals by fiscal year, the 200 ICE contractors paid the most in each of
                                FY2025, FY2026 and FY2027 so far, the 400 largest ICE contract awards active in that time, the 100
                                largest federal contractors in FY2025 and FY2026, and each contractor's parent company as listed
    contracts_fec.json          the company PACs named below, from the FEC 2025-2026 bulk files (committee master, PAC totals,
                                contributions from committees to candidates, candidate master), also from fetch_contracts.js
    lobbying_export.json        what each company reported spending on federal lobbying (same numbers as the Lobbying tracker)
Run:  python3 -I tools/money-trail/build_contracts.py
Standard library only.

Companies are matched by hand, never by a loose name search. COMPANIES below lists, for each company:
  a pattern for the recipient names it uses in federal contract records; its company PAC (the FEC committee master file names
  the company as the PAC's connected organization, or the PAC's own name is the company's); and the one name it reports
  lobbying under. Recipient names that no pattern matches stay as filed, one row each.
The parent company that USAspending lists is NOT used to join companies, because some of those links are old (it lists
Sikorsky under RTX, which sold Sikorsky to Lockheed Martin in 2015, and Amentum under AECOM, which sold that unit in 2020).
"""
import datetime, json, os, re

HERE = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.join(HERE, '..', '..', 'site', 'money-trail', 'contracts.js')
U = json.load(open(os.path.join(HERE, 'contracts_usaspending.json'), encoding='utf-8'))
F = json.load(open(os.path.join(HERE, 'contracts_fec.json'), encoding='utf-8'))
LOB = json.load(open(os.path.join(HERE, 'lobbying_export.json'), encoding='utf-8'))
NICE, NFED, NAWARDS, NWEB = 40, 30, 30, 25

# key, name shown, recipient-name pattern, company PAC ids, lobbying client name (as reported), Company tracker slug, note
COMPANIES = [
    ('geo-group', 'The GEO Group', r'GEO GROUP|^B\.I\. INC', ['C00382150'], 'THE GEO GROUP, INC.', '',
     'Includes BI Incorporated, the GEO Group unit that runs ICE ankle monitor and check-in programs.'),
    ('corecivic', 'CoreCivic', r'^CORECIVIC', ['C00366468'], 'CoreCivic, Inc.', '', ''),
    ('csi-aviation', 'CSI Aviation', r'^CSI AVIATION', [], '', '', ''),
    ('amentum', 'Amentum', r'^AMENTUM', ['C00731414'], 'Amentum Holdings, Inc.', '', ''),
    ('gardaworld-federal', 'GardaWorld Federal Services', r'^GARDAWORLD', [], '', '', ''),
    ('palantir', 'Palantir Technologies', r'^PALANTIR', ['C00498691'], 'Palantir Technologies, Inc.', '', ''),
    ('deloitte', 'Deloitte', r'^DELOITTE', ['C00211318'], 'Deloitte LLP', '', ''),
    ('mtc', 'Management & Training Corporation (MTC)', r'^MANAGEMENT & TRAINING CORP', ['C00208322'], 'Management & Training Corporation', '', ''),
    ('caci', 'CACI', r'^CACI\b', ['C00783423'], 'CACI International, Inc', '', ''),
    ('dell', 'Dell Technologies', r'^DELL (FEDERAL|TECHNOLOGIES|MARKETING|INC)', ['C00369751'], 'DELL INC.', '', ''),
    ('axon', 'Axon Enterprise', r'^AXON ENTERPRISE', ['C00890590'], 'Axon Enterprise', '', ''),
    ('peraton', 'Peraton', r'^PERATON', ['C00383992'], 'PERATON CORP.', '', ''),
    ('guidehouse', 'Guidehouse', r'^GUIDEHOUSE', ['C00740605'], 'Guidehouse LLP', '', ''),
    ('ads', 'ADS (Atlantic Diving Supply)', r'^ATLANTIC DIVING SUPPLY|^ADS TACTICAL', [], '', '', ''),
    ('inserso', 'Inserso', r'^INSERSO', [], '', '', ''),
    ('amergis', 'Amergis Healthcare Staffing', r'^AMERGIS', [], '', '', ''),
    ('capgemini', 'Capgemini Government Solutions', r'^CAPGEMINI|^CAP GEMINI', [], '', '', ''),
    ('icf', 'ICF', r'^ICF (INCORPORATED|INTERNATIONAL)', [], '', '', ''),
    ('widepoint', 'WidePoint', r'^WIDEPOINT', [], '', '', ''),
    ('lionheart', 'Lionheart Alliance', r'^LIONHEART ALLIANCE', [], '', '', ''),
    ('akima-infrastructure', 'Akima Infrastructure Protection', r'^AKIMA INFRASTRUCTURE', [], '', '', ''),
    ('akima-global', 'Akima Global Services', r'^AKIMA GLOBAL', [], '', '', ''),
    ('lockheed-martin', 'Lockheed Martin', r'^LOCKHEED MARTIN|^SIKORSKY', ['C00303024'], 'Lockheed Martin Corporation', 'lockheed-martin',
     'Includes Sikorsky, which Lockheed Martin owns.'),
    ('unitedhealth-group', 'UnitedHealth Group (Optum)', r'^OPTUM|^UNITEDHEALTH', ['C00274431'], 'UNITEDHEALTH GROUP, INC.', 'unitedhealth-group',
     'Optum Public Sector Solutions and OptumServe are UnitedHealth Group companies.'),
    ('general-dynamics', 'General Dynamics', r'^GENERAL DYNAMICS|^ELECTRIC BOAT', ['C00078451'], 'GENERAL DYNAMICS CORP', '',
     'Includes Electric Boat (submarines), General Dynamics Information Technology and General Dynamics Land Systems.'),
    ('triwest', 'TriWest Healthcare Alliance', r'^TRIWEST', ['C00459743'], '', '', ''),
    ('rtx', 'RTX (Raytheon)', r'^RAYTHEON|^RTX CORP', ['C00097568'], 'RTX Corporation and Affiliates', '', ''),
    ('mckesson', 'McKesson', r'^MCKESSON', ['C00108035'], 'McKesson Corporation', '', ''),
    ('cencora', 'Cencora (AmerisourceBergen)', r'^AMERISOURCEBERGEN|^CENCORA', ['C00400929'], 'Cencora, Inc.', '', 'AmerisourceBergen renamed itself Cencora in 2023.'),
    ('booz-allen', 'Booz Allen Hamilton', r'^BOOZ ALLEN', ['C00709816'], 'Booz Allen Hamilton Inc.', '', ''),
    ('humana', 'Humana', r'^HUMANA', ['C00271007'], 'Humana, Inc.', '', ''),
    ('boeing', 'Boeing', r'^THE BOEING COMPANY|^BOEING', ['C00142711'], 'Boeing Company', 'boeing', ''),
    ('honeywell', 'Honeywell', r'^HONEYWELL|^NATIONAL TECHNOLOGY & ENGINEERING SOLUTIONS OF SANDIA', ['C00096156'], 'Honeywell International', 'honeywell',
     'Includes National Technology & Engineering Solutions of Sandia, the Honeywell company that runs Sandia National Laboratories for the Energy Department.'),
    ('saic', 'SAIC (Science Applications International)', r'^SCIENCE APPLICATIONS INTERNATIONAL', ['C00300418'], 'Science Applications International Corporation', '', ''),
    ('huntington-ingalls', 'HII (Huntington Ingalls)', r'^HUNTINGTON INGALLS', ['C00325092'], 'Huntington Ingalls Incorporated', '', ''),
    ('bae-systems', 'BAE Systems', r'^BAE SYSTEMS', ['C00281212'], 'BAE Systems, Inc.', '', ''),
    ('fluor', 'Fluor', r'^FLUOR', ['C00034132'], '', '', ''),
    ('accenture', 'Accenture', r'^ACCENTURE', ['C00300707'], 'ACCENTURE FEDERAL SERVICES LLC', '', ''),
    ('leidos', 'Leidos', r'^LEIDOS', ['C00546234'], 'Leidos, Inc.', '', ''),
    ('spacex', 'SpaceX', r'^SPACE EXPLORATION TECHNOLOGIES', ['C00411116'], 'SPACE EXPLORATION TECHNOLOGIES', 'spacex', ''),
    ('ge-aerospace', 'GE Aerospace (General Electric)', r'^GENERAL ELECTRIC CO', ['C00024869'], 'GE Aerospace', '', ''),
    ('textron', 'Textron (with Bell)', r'TEXTRON', ['C00123612'], 'TEXTRON INC.', '', 'Includes Bell Textron, its helicopter company.'),
    ('oshkosh', 'Oshkosh (Oshkosh Defense)', r'^OSHKOSH', ['C00304477'], 'OSHKOSH CORPORATION', '', ''),
    ('saltchuk', 'Saltchuk (TOTE Services)', r'^TOTE SERVICES', ['C00411694'], 'Saltchuk Resources, Inc.', '', 'TOTE Services is a Saltchuk Resources company.'),
    ('v2x', 'V2X', r'^V2X', ['C00760710'], '', '', ''),
    ('northrop-grumman', 'Northrop Grumman', r'^NORTHROP GRUMMAN', ['C00088591'], 'NORTHROP GRUMMAN CORPORATION', '', ''),
    ('amazon', 'Amazon', r'^AMAZON', ['C00360354'], 'Amazon.com Services LLC', 'amazon', ''),
    ('l3harris', 'L3Harris', r'^L3HARRIS|^L-3', ['C00100321'], '', '', ''),
    ('kbr', 'KBR', r'^KBR\b|^KELLOGG BROWN', ['C00431114'], '', '', ''),
    ('pfizer', 'Pfizer', r'^PFIZER', ['C00016683'], 'PFIZER INC.', 'pfizer', ''),
]
CO = [(k, n, re.compile(rx), p, l, s, note) for k, n, rx, p, l, s, note in COMPANIES]
assert len({c[0] for c in CO}) == len(CO)

def plain(s):
    return re.sub(r'\s+', ' ', re.sub(r'[.,]', ' ', s.upper())).strip()

def norm_name(s):
    w = [x for x in plain(s).split() if x not in {'INC', 'LLC', 'L', 'C', 'CORP', 'CORPORATION', 'CO', 'COMPANY', 'THE', 'LP', 'LTD', 'INCORPORATED'}]
    return ' '.join(w)

def slug(s): return re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')[:60]

def company(name):
    up = name.upper().strip()
    for c in CO:
        if c[2].search(up): return c
    return None

def key_of(name):
    c = company(name)
    return c[0] if c else 'r-' + slug(norm_name(name))

# ---- lobbying, same numbers as the Lobbying tracker (one reported client name per company, never added up across names)
LOBBY = {}
for d in LOB['det']: LOBBY[d['n'].strip()] = (d['t25'], d['t26'])
for r in LOB['list']: LOBBY.setdefault(r[0].strip(), (r[1], r[2]))
for c in CO:
    assert not c[4] or c[4] in LOBBY, 'lobbying client not found: ' + c[4]

# ---- PACs
CAND = F['cn']
def pac(pid):
    cm, wk, pa = F['cm'].get(pid), F['wk'].get(pid), F['pas'].get(pid)
    assert cm, 'PAC not in FEC committee file: ' + pid
    if not wk or (not wk[0] and not wk[2]): return None
    out = {'id': pid, 'n': cm[0], 'org': cm[1], 'rc': round(wk[0]), 'gv': round(wk[2]), 'thru': wk[4],
           'c': 0, 'R': 0, 'D': 0, 'O': 0, 'k': 0, 'top': []}
    if pa:
        out.update(c=round(pa[0]), R=round(pa[1]), D=round(pa[2]), O=round(pa[3]), k=pa[4])
        for cid, amt in pa[5]:
            if not cid: continue
            x = CAND.get(cid) or ['', '', '', '', '']  # a few filings name a candidate id that is not in the candidate file
            out['top'].append([x[0], x[1][:1] if x[1] in ('REP', 'DEM') else (x[1] or ''), x[2], x[3], x[4], round(amt), cid])
    return out
PACS = {}
for c in CO:
    for pid in c[3]:
        p = pac(pid)
        if p: PACS[pid] = p

def group(rows, years):
    """rows: list per year of [{amount, recipient_id, name, uei}]; returns groups by company key, biggest first."""
    G = {}
    for yi, rs in enumerate(rows):
        for r in rs:
            k = key_of(r['name'])
            g = G.setdefault(k, {'k': k, 'names': [], 'a': [0] * years, 'rid': [], 'uei': []})
            g['a'][yi] += r['amount']
            if r['name'] not in g['names']: g['names'].append(r['name'])
            if r['recipient_id'] not in g['rid']: g['rid'].append(r['recipient_id'])
            if r.get('uei') and r['uei'] not in g['uei']: g['uei'].append(r['uei'])
    for g in G.values():
        c = company(g['names'][0])
        g['n'] = c[1] if c else g['names'][0]
        g['co'] = c[5] if c else ''
        g['note'] = c[6] if c else ''
        g['pac'] = [PACS[p] for p in (c[3] if c else []) if p in PACS]
        lb = c[4] if c else ''
        g['lob'] = [lb, LOBBY[lb][0], LOBBY[lb][1]] if lb else None
        g['a'] = [round(x) for x in g['a']]
    return sorted(G.values(), key=lambda g: -sum(g['a']))

RECIP = U['recip']
def state_of(g):
    for rid in g['rid']:
        r = RECIP.get(rid)
        if r and len(r) > 6 and r[6]: return r[6]
    return ''

FYS = ['fy25', 'fy26', 'fy27']
ice = group([U['ice_' + f] for f in FYS], 3)
icetot = [round(U['icetot_' + f][0]['amount']) if U['icetot_' + f] else 0 for f in FYS]
icegrant = [round(U['icegrant_' + f][0]['amount']) if U['icegrant_' + f] else 0 for f in FYS]

# largest ICE awards, and each contractor's 3 largest
AW = []
for a in U['ice_awards']:
    if a.get('Awarding Sub Agency') != 'U.S. Immigration and Customs Enforcement': continue
    if (a.get('End Date') or '9999') < '2024-10-01': continue  # ended before fiscal year 2025 (only a late change fell in these years)
    AW.append({'id': a['Award ID'], 'r': a['Recipient Name'], 'k': key_of(a['Recipient Name']), 'amt': round(a['Award Amount'] or 0),
               'out': round(a['Total Outlays']) if a.get('Total Outlays') is not None else None,
               'd': re.sub(r'\s+', ' ', (a.get('Description') or '').strip()), 's': a.get('Start Date') or '', 'e': a.get('End Date') or '',
               't': a.get('Contract Award Type') or '', 'g': a['generated_internal_id'],
               'naics': ((a.get('NAICS') or {}).get('description') or '').strip()})
AW.sort(key=lambda x: -x['amt'])
by_k = {}
for a in AW: by_k.setdefault(a['k'], []).append(a)
def short(a): return [a['id'], a['d'][:260] + ('…' if len(a['d']) > 260 else ''), a['amt'], a['out'], a['s'], a['e'], a['t'], a['g']]

ice_cards = []
for g in ice[:NICE]:
    g['st'] = state_of(g)
    g['aw'] = [short(a) for a in by_k.get(g['k'], [])[:3]]
    g['naw'] = len(by_k.get(g['k'], []))
    ice_cards.append(g)
ice_more = [[g['n'], g['a'][0], g['a'][1], g['a'][2], g['rid'][0]] for g in ice[NICE:]]

fed = {}
for f in ('fy25', 'fy26'):
    G = group([U['all']['contracts_' + f]], 1)
    fed[f] = [{'k': g['k'], 'n': g['n'], 'names': g['names'][:4], 'a': g['a'][0], 'rid': g['rid'][0], 'co': g['co'], 'note': g['note'],
               'pac': [p['id'] for p in g['pac']], 'lob': g['lob']} for g in G[:NFED]]
used_pacs = {p for f in fed.values() for g in f for p in g['pac']} | {p['id'] for g in ice_cards for p in g['pac']}

# checks
assert icetot[0] > 3e9 and icetot[1] > 8e9, 'ICE totals look wrong'
assert ice_cards[0]['n'] == 'CSI Aviation' and any(g['k'] == 'geo-group' for g in ice_cards[:3])
assert all(sum(g['a']) > 0 for g in ice_cards)

for g in ice_cards:
    for k in ('rid', 'uei'): g[k] = g[k][:3]
    if len(g['names']) == 1 and g['names'][0] == g['n']: del g['names']

meta = {'built': datetime.date.today().isoformat(), 'fy': {'fy25': ['2024-10-01', '2025-09-30'], 'fy26': ['2025-10-01', '2026-09-30'], 'fy27': ['2026-10-01', U['fy27_end']]},
        'ice': icetot, 'ice_grants': icegrant, 'ice_n': len(ice), 'web': NWEB,
        'rule': ('Amounts are obligations: what an agency signed up to pay in that fiscal year (new contracts, orders and changes, minus any taken back), '
                 'as reported to USAspending.gov. Money is often paid out later, so obligations and payments are not the same. '
                 'A fiscal year runs October to September; fiscal year 2027 began October 1, 2026. '
                 'A company PAC is matched only when the FEC lists the company as the PAC\'s sponsor or the PAC carries the company\'s name. '
                 'Same rules for every company and every party.'),
        'sources': [['USAspending.gov, the official source of federal spending data (Treasury)', 'https://www.usaspending.gov/'],
                    ['USAspending API used for these numbers', 'https://api.usaspending.gov/'],
                    ['FEC bulk data, 2025-2026 (committees, PAC totals, PAC gifts to candidates)', 'https://www.fec.gov/data/browse-data/?tab=bulk-data'],
                    ['Lobbying Disclosure Act reports (same numbers as the Lobbying tracker)', 'https://lda.gov/'],
                    ['ICE budget and spending overview (DHS)', 'https://www.dhs.gov/publication/congressional-budget-justification']]}
data = {'meta': meta, 'ice': ice_cards, 'ice_more': ice_more, 'awards': [short(a) + [a['r'], a['k']] for a in AW[:NAWARDS]], 'fed': fed,
        'pacs': {p: PACS[p] for p in sorted(used_pacs)}}
for g in data['ice']:
    g['pac'] = [p['id'] for p in g['pac']]
js = ('// Contracts tracker data. Made by tools/money-trail/build_contracts.py from USAspending.gov (federal contracts, ICE first),\n'
      '// the FEC 2025-2026 bulk files and the lobbying reports; do not edit by hand.\n'
      'window.TW_CONTRACTS=' + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';\n')
open(SITE, 'w', encoding='utf-8').write(js)
print('wrote', SITE, len(js), 'bytes;', len(ice), 'ICE contractor groups; ICE', icetot, 'grants', icegrant, ';', len(used_pacs), 'PACs')
for g in ice_cards[:NICE]: print(' ', g['k'], g['n'], g['a'], 'PAC' if g['pac'] else '', 'LOB' if g['lob'] else '')
