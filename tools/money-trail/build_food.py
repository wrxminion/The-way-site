#!/usr/bin/env python3
"""D308 (Dec 2026): Food tracker data (Money Trail, ?view=food).

Two steps:
  python3 tools/money-trail/build_food.py import RAW_DIR [BIGMAC_CSV]
      RAW_DIR holds the files written by food_fetch.py (BLS API JSON, BLS item lists, openFDA counts, FSIS recalls).
      RAW_DIR is the folder fetch_food.py wrote. Writes the small checked-in files food_bls.json, food_recalls.json and
      food_bigmac.json. BIGMAC_CSV (default RAW_DIR/big-mac-full-index.csv) is from github.com/TheEconomist/big-mac-data (CC BY 4.0).
  python3 tools/money-trail/build_food.py site
      Reads food_basket.json + food_safety.json (hand-checked) + the three files above, writes site/money-trail/food.js.

D313: a second and third copy of the headline CPI, from two economic calendars (the MQL5 calendar and a second
calendar), is read from the export folder that pull_cpi_feed.py copies:
  python3 tools/money-trail/build_food.py import-cpi-feed EXPORT_DIR
which checks each file against its manifest SHA-256, keeps the newest row per (date, event), and writes food_cpi_feed.json.

A second copy of the CPI (CSV with columns series_id,month,value; month as YYYY-MM) can be checked against BLS with
  python3 tools/money-trail/build_food.py check-cpi FILE.csv
which writes the result into food_basket.json ("cpi_check") so the page can say the two copies match.
Read-only on the network side: this script never fetches anything.
"""
import csv
import glob
import json
import os
import re
import sys
from collections import defaultdict

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
P = lambda n: os.path.join(HERE, n)
OUT = os.path.join(ROOT, 'site', 'money-trail', 'food.js')
FIRST_YEAR = 2017


def load(n, default=None):
    p = P(n)
    if not os.path.exists(p):
        return default
    with open(p, encoding='utf-8') as f:
        return json.load(f)


def dump(n, d):
    with open(P(n), 'w', encoding='utf-8') as f:
        json.dump(d, f, ensure_ascii=False, indent=1, sort_keys=True)
        f.write('\n')


def bls_names(raw):
    """{series_id: official item name} from the BLS item lists, when they were fetched."""
    names = {}
    ap = os.path.join(raw, 'bls_ap_ap.item.txt')
    if os.path.exists(ap):
        for line in open(ap, encoding='utf-8', errors='replace'):
            parts = line.rstrip('\n').split('\t')
            if len(parts) >= 2 and parts[0].strip() != 'item_code':
                names['APU0000' + parts[0].strip()] = parts[1].strip()
    cu = os.path.join(raw, 'bls_cu_cu.item.txt')
    if os.path.exists(cu):
        for line in open(cu, encoding='utf-8', errors='replace'):
            parts = line.rstrip('\n').split('\t')
            if len(parts) >= 2 and parts[0].strip() != 'item_code':
                names['CUUR0000' + parts[0].strip()] = parts[1].strip()
    return names


PET_WORDS = re.compile(r'\b(dogs?|cats?|pupp(y|ies)|kittens?|feline|canine|pet)\b', re.I)
OTHER_PET = re.compile(r'\b(wild bird|parrot|hedgehog|reptile|reptomin)\b', re.I)
NOT_FOOD = re.compile(r'(Drugs|injection|injectable|medication|solution|bottles\b)', re.I)
# Checked by hand against the FDA notice: what the rules above sort wrong.
KIND_FIX = {'2023-08-01|Ozona, Go Healthy': 'mixed',  # probiotics sold for people and for pets
            '2026-09-08|FI': 'dog_cat',  # supplements for dogs (FDA notice title)
            '2026-08-28|Northwest Naturals': 'dog_cat',  # raw pet food (FDA notice title)
            '2023-02-23|Bindle Bottle LLC': 'mixed'}  # drinking bottles, not a food
HAZARD = [('virus', re.compile(r'bird flu|h5n1|avian influenza', re.I)),
          ('germ', re.compile(r'salmonella|listeria|botulinum|foodborne|microbial', re.I)),
          ('toxin', re.compile(r'aflatoxin|\blead\b', re.I)),
          ('nutrient', re.compile(r'vitamin|thiamine|potassium|copper|magnesium|calcium|nitrogen|low levels', re.I)),
          ('object', re.compile(r'metal|plastic|particulate', re.I))]


def import_fda_tables(raw):
    """FDA's public recall table (fda_recalls_all.xlsx): each animal food recall, sorted into dog and cat food, other pets,
    livestock feed and animal drugs, with the kind of hazard taken from FDA's stated reason. Printed for a person to check."""
    import openpyxl
    p = os.path.join(raw, 'fda_recalls_all.xlsx')
    rows = list(openpyxl.load_workbook(p, read_only=True).active.iter_rows(values_only=True))
    head, out = rows[0], []
    for r in rows[1:]:
        d = dict(zip(head, r))
        types = d.get('Product-Types') or ''
        if 'Animal' not in types and 'Pet Food' not in types:
            continue
        m = re.match(r'(\d\d)/(\d\d)/(\d{4})', d['Date'] or '')
        date = '%s-%s-%s' % (m.group(3), m.group(1), m.group(2))
        text = ' '.join(str(d.get(k) or '') for k in ('Brand-Names', 'Product-Description'))
        if re.search(r'Numerous|All FDA-regulated', text):
            kind = 'mixed'
        elif 'Drugs' in types or NOT_FOOD.search(d.get('Product-Description') or ''):
            kind = 'drug'
        elif OTHER_PET.search(text):
            kind = 'other_pet'
        elif PET_WORDS.search(text) or 'Pet Food' in types or re.search(r'pig ears?|bully|tripe|chews|treats', text, re.I):
            kind = 'dog_cat'
        else:
            kind = 'livestock'
        kind = KIND_FIX.get(date + '|' + (d.get('Brand-Names') or '').strip(), kind)
        why = (d.get('Recall-Reason-Description') or '').replace(' – ', ': ').replace('–', '-')
        hz = next((k for k, rx in HAZARD if rx.search(why)), 'other')
        out.append({'date': date, 'brand': (d.get('Brand-Names') or '').strip(), 'product': (d.get('Product-Description') or '').strip(),
                    'reason': why.strip(), 'company': (d.get('Company-Name') or '').strip(), 'kind': kind, 'hazard': hz})
    out.sort(key=lambda x: x['date'], reverse=True)
    for x in out:
        print(' ', x['date'], x['kind'].ljust(9), x['hazard'].ljust(8), x['brand'][:28].ljust(28), '|', x['product'][:45], '|', x['reason'][:50])
    first = min(x['date'] for x in out)
    return {'first': first, 'rows': out, 'table_first': min('%s-%s-%s' % (str(r[0])[6:10], str(r[0])[:2], str(r[0])[3:5]) for r in rows[1:] if r[0])}


def import_raw(raw, bigmac=None):
    series, notes = {}, {}
    for fn in sorted(glob.glob(os.path.join(raw, 'bls_[0-9]*.json'))):
        d = json.load(open(fn, encoding='utf-8'))
        if d.get('status') != 'REQUEST_SUCCEEDED':
            print('BLS', os.path.basename(fn), d.get('status'), d.get('message'))
        for s in (d.get('Results') or {}).get('series', []):
            pts = []
            for r in s.get('data', []):
                if not re.match(r'M(0[1-9]|1[0-2])$', r['period']):
                    continue
                try:
                    v = float(r['value'])
                except ValueError:
                    continue  # '-' = not collected (October 2025)
                pts.append(['%s-%s' % (r['year'], r['period'][1:]), v])
            pts.sort()
            if pts:
                series[s['seriesID']] = pts
            else:
                notes[s['seriesID']] = 'no data'
    names = bls_names(raw)
    dump('food_bls.json', {'series': series, 'names': {k: v for k, v in names.items() if k in series}, 'empty': notes})
    print('BLS:', len(series), 'series with data;', len(notes), 'empty;', len(names), 'names read')

    def counts(fn):
        p = os.path.join(raw, fn)
        if not os.path.exists(p):
            return None
        d = json.load(open(p, encoding='utf-8'))
        by = defaultdict(int)
        for r in d.get('results', []):
            by[int(r['time'][:4])] += r['count']
        return by
    rec = {}
    tot = counts('fda_by_date.json')
    if tot:
        rec['fda_through'] = json.load(open(os.path.join(raw, 'fda_by_date.json'), encoding='utf-8'))['meta']['last_updated']
        c1 = counts('fda_by_date_ClassI.json') or {}
        rec['fda_by_year'] = [[y, tot[y], c1.get(y, 0)] for y in sorted(tot) if y >= FIRST_YEAR]
    hz = {}
    for fn in glob.glob(os.path.join(raw, 'fda_reason_*.json')):
        k = os.path.basename(fn)[11:-5]
        c = counts(os.path.basename(fn))
        hz[k] = {str(y): v for y, v in sorted(c.items())} if c else {}
    if hz:
        rec['hazards_by_year'] = hz
    # openFDA food enforcement reports leave out almost all animal food (checked Dec 2026: 76 hits for dog/cat/pet words,
    # nearly all PET plastic bottles and hot dog buns), so pet food recall history comes from FDA's own recall table instead.
    fsis = os.path.join(raw, 'fsis_recalls.json')
    if os.path.exists(fsis):
        d = json.load(open(fsis, encoding='utf-8'))
        by, kinds, why, c1, hz_f = defaultdict(int), defaultdict(int), defaultdict(int), defaultdict(int), defaultdict(int)
        FSIS_HZ = [('Listeria', re.compile(r'listeria', re.I)), ('E. coli', re.compile(r'e\.? ?coli|\bSTEC\b', re.I)),
                   ('Salmonella', re.compile(r'salmonella', re.I)), ('Undeclared allergens', re.compile(r'allergen', re.I)),
                   ('Foreign matter (metal, plastic, bone, rubber)', re.compile(r'foreign (matter|material)|extraneous', re.I)),
                   ('Made without USDA inspection', re.compile(r'without (the )?benefit of (federal )?inspection|without inspection', re.I))]
        for r in d if isinstance(d, list) else d.get('data', d.get('results', [])):
            if r.get('langcode') != 'English':
                continue  # FSIS lists each Spanish translation as its own row
            t = (r.get('field_recall_type') or '').strip()
            kinds[t] += 1
            if 'alert' in t.lower():
                continue  # public health alerts are not recalls
            m = re.match(r'(\d{4})', r.get('field_recall_date') or '')
            if m and int(m.group(1)) >= FIRST_YEAR:
                y = int(m.group(1))
                by[y] += 1
                if r.get('field_recall_classification') == 'Class I':
                    c1[y] += 1
                t = r.get('field_title') or ''
                for k, rx in FSIS_HZ:
                    if rx.search(t):
                        hz_f[k] += 1
                rs = r.get('field_recall_reason') or []
                for w in (rs if isinstance(rs, list) else re.findall(r"'([^']+)'", rs)):
                    why[w.strip()] += 1
        rec['fsis_by_year'] = [[y, by[y], c1[y]] for y in sorted(by)]
        rec['fsis_kinds'] = dict(kinds)
        rec['fsis_hazards'] = sorted(([k, v] for k, v in hz_f.items()), key=lambda x: -x[1])
        rec['fsis_reasons'] = sorted(([k, v] for k, v in why.items()), key=lambda x: -x[1])
    if os.path.exists(os.path.join(raw, 'fda_recalls_all.xlsx')):
        rec['fda_animal'] = import_fda_tables(raw)
    if rec:
        dump('food_recalls.json', rec)
        print('Recalls:', {k: (v[-3:] if isinstance(v, list) else len(v)) for k, v in rec.items()})
    if not bigmac and os.path.exists(os.path.join(raw, 'big-mac-full-index.csv')):
        bigmac = os.path.join(raw, 'big-mac-full-index.csv')
    if bigmac:
        rows = list(csv.DictReader(open(bigmac, encoding='utf-8')))
        us = [[r['date'][:7], round(float(r['local_price']), 2)] for r in rows if r['iso_a3'] == 'USA']
        last = max(r['date'] for r in rows if r['iso_a3'] == 'USA')
        same = [r for r in rows if r['date'] == last and r['iso_a3'] != 'USA' and r['dollar_price']]
        usp = [float(r['dollar_price']) for r in rows if r['date'] == last and r['iso_a3'] == 'USA'][0]
        dump('food_bigmac.json', {'us': us, 'date': last, 'countries': len(same), 'cheaper': sum(1 for r in same if float(r['dollar_price']) < usp)})
        print('Big Mac:', us[-1], len(same), 'other places')


FEED_EVENTS = {'CPI Report': 'yoy', 'Core CPI Report': 'core_yoy',  # the second calendar
               'CPI y/y': 'yoy', 'Core CPI y/y': 'core_yoy', 'CPI n.s.a.': 'index_nsa', 'CPI m/m': 'mm'}  # MQL5


def import_cpi_feed(d):
    import hashlib
    man = json.load(open(os.path.join(d, 'manifest.json'), encoding='utf-8'))
    best = {}
    for f in man['files']:
        p = os.path.join(d, *f['path'].split('/'))
        b = open(p, 'rb').read()
        if hashlib.sha256(b).hexdigest() != f['sha256']:
            sys.exit('SHA-256 does not match the manifest: ' + f['path'])
        import gzip
        for line in gzip.decompress(b).decode('utf-8').splitlines():
            r = json.loads(line)
            if r.get('currency') != 'USD' or r['event_name'] not in FEED_EVENTS:
                continue
            k = (r['date'], r['event_name'])
            if k not in best or r['scraped_at'] > best[k]['scraped_at']:
                best[k] = r
    rows = [{'date': r['date'], 'event': r['event_name'], 'source': 'mql5' if r['source'].startswith('mql5') else 'calendar2',
             'actual': r['actual'], 'forecast': r['forecast'], 'previous': r['previous'], 'seen': r['scraped_at'][:16]}
            for _, r in sorted(best.items())]
    last = max((f['written_utc'] for f in man['files']), default='')
    dump('food_cpi_feed.json', {'export_written_utc': last, 'files': len(man['files']), 'rows': rows})
    print('CPI feed:', len(rows), 'rows from', len(man['files']), 'files, newest file', last)


def cpi_feed(ser, today):
    """Per month of prices: the BLS number (all items, not seasonally adjusted, 12-month change worked out from the
    index) beside what each calendar reported for that month's release. A release in month M is about month M-1."""
    f = load('food_cpi_feed.json')
    if not f:
        return None
    bls = dict(map(tuple, ser.get('CUUR0000SA0', [])))
    pct = lambda s: float(s.rstrip('%')) if s not in (None, '') else None
    months = {}
    for r in f['rows']:
        y, m = int(r['date'][:4]), int(r['date'][5:7])
        data = '%d-%02d' % ((y, m - 1) if m > 1 else (y - 1, 12))
        o = months.setdefault(data, {'month': data, 'mql5': {}, 'calendar2': {}})
        side = o[r['source']]
        side['date'] = r['date']
        k = FEED_EVENTS[r['event']]
        v = r['actual'] if k == 'index_nsa' else pct(r['actual'])
        side[k] = float(v) if k == 'index_nsa' and v else v
        if r['forecast'] not in (None, '') and k in ('yoy', 'mm', 'core_yoy'):
            side[k + '_forecast'] = pct(r['forecast'])
    out, same, diff = [], 0, 0
    for data in sorted(months, reverse=True):
        o = months[data]
        v, p = bls.get(data), bls.get('%d%s' % (int(data[:4]) - 1, data[4:]))
        o['bls_index'] = v
        o['bls_yoy'] = round((v / p - 1) * 100, 1) if v and p else None
        i = o['mql5'].get('index_nsa')
        if i is not None and v is not None:
            if abs(i - v) < 0.0015:
                same += 1
            else:
                diff += 1
        out.append(o)
    nxt = [o for o in out if not any(o[s].get('yoy') is not None or o[s].get('index_nsa') is not None for s in ('mql5', 'calendar2'))
           and max(o[s].get('date', '') for s in ('mql5', 'calendar2')) >= today]
    return {'months': [o for o in out if o not in nxt], 'next': nxt[-1] if nxt else None, 'pulled': f['export_written_utc'],
            'index_match': [same, same + diff]}


def check_cpi(fn):
    """Compare a second copy of CPI values with the BLS values. Writes a short plain sentence for the page."""
    bls = load('food_bls.json', {}).get('series', {})
    same = diff = 0
    for r in csv.DictReader(open(fn, encoding='utf-8')):
        s = bls.get(r['series_id'].strip())
        if not s:
            continue
        v = dict(map(tuple, s)).get(r['month'].strip()[:7])
        if v is None:
            continue
        if abs(v - float(r['value'])) < 0.0015:
            same += 1
        else:
            diff += 1
    b = load('food_basket.json')
    b['cpi_check'] = ('The price indexes were checked against a second copy of the CPI: %d of %d monthly values match.' % (same, same + diff)) if same + diff else None
    dump('food_basket.json', b)
    print(b['cpi_check'])


def pack(s):
    """[[ym, v], ...] -> [first ym, [v, v, null, ...]], one value per month (null = BLS has none), to keep food.js small."""
    n = lambda ym: int(ym[:4]) * 12 + int(ym[5:7]) - 1
    vals = [None] * (n(s[-1][0]) - n(s[0][0]) + 1)
    for ym, v in s:
        vals[n(ym) - n(s[0][0])] = v
    return [s[0][0], vals]


def site():
    B, S = load('food_basket.json'), load('food_safety.json')
    bls = load('food_bls.json', {'series': {}, 'names': {}})
    rec, bm = load('food_recalls.json'), load('food_bigmac.json')
    ser = bls['series']
    items, dropped = [], []
    latest = max((s[-1][0] for s in ser.values()), default='')
    y, m = divmod(int(latest[:4]) * 12 + int(latest[5:7]) - 1 - 3, 12) if latest else (0, 0)
    cutoff = '%d-%02d' % (y, m + 1)
    fresh = lambda s: bool(s) and s[-1][0] >= cutoff
    keep = '%d-01' % (int(B['base_month'][:4]) - 1)  # the page needs only the base month on, plus a year for the change
    ser = {k: [p for p in v if p[0] >= keep] for k, v in ser.items()}
    for it in B['items']:
        s = ser.get(it['series'])
        if not fresh(s):  # no data, or BLS stopped publishing it (older than 3 months before the latest month)
            dropped.append(it['series'])
            continue
        o = {k: it[k] for k in ('id', 'name', 'group', 'series') if k in it}
        if it.get('index'):
            o['index'] = pack(s)
        else:
            o['price'] = pack(s)
            o['unit'] = it['unit']
        if it.get('note'):
            o['note'] = it['note']
        items.append(o)
    cpi = [dict(c, index=pack(ser[c['series']])) for c in B['cpi'] if fresh(ser.get(c['series']))]
    dropped += [c['series'] for c in B['cpi'] if not fresh(ser.get(c['series']))]
    months = sorted({p[0] for s in ser.values() for p in s})
    missing = [m for m in ('%d-%02d' % (y, mo) for y in range(FIRST_YEAR, int(latest[:4] or FIRST_YEAR) + 1) for mo in range(1, 13)) if m <= latest and m not in months]
    gap = ('No prices were collected for ' + ', '.join(missing) + ' (BLS gives none for that month).') if missing else ''
    if missing == ['2025-10']:
        gap = 'BLS has no October 2025 prices: they were not collected during the federal shutdown.'
    out = {'meta': {'built': S['built'], 'base_month': B['base_month'], 'latest_month': latest, 'gap_note': gap, 'cpi_check': B.get('cpi_check'),
                    'sources': [['BLS average prices', 'https://www.bls.gov/cpi/factsheets/average-prices.htm'],
                                ['BLS Consumer Price Index', 'https://www.bls.gov/cpi/'],
                                ['USDA ERS Food Price Outlook', 'https://www.ers.usda.gov/data-products/food-price-outlook'],
                                ['FDA enforcement reports (openFDA)', 'https://open.fda.gov/apis/food/enforcement/'],
                                ['FDA animal food recalls', 'https://www.fda.gov/animal-veterinary/safety-health/recalls-withdrawals'],
                                ['USDA FSIS recalls', 'https://www.fsis.usda.gov/recalls'],
                                ['The Economist Big Mac index (CC BY 4.0)', 'https://github.com/TheEconomist/big-mac-data']]},
           'items': items, 'cpi': cpi, 'events': sorted(S['events'], key=lambda e: e['date'], reverse=True), 'pet_recent': S['pet_recent'],
           'outlook': S['outlook'], 'shrink': S['shrink'], 'limits': S['limits']}
    import datetime
    cf = cpi_feed(bls['series'], datetime.date.today().isoformat())
    if cf:
        out['cpi_feed'] = cf
    if bm:
        out['bigmac'] = {'us': bm['us'], 'countries': bm['countries'], 'cheaper': bm['cheaper'], 'source': 'https://github.com/TheEconomist/big-mac-data'}
    if rec:
        R = {}
        part = int(latest[:4]) if latest else None
        R['partial_year'] = part
        if rec.get('fda_by_year'):
            R['fda_by_year'] = rec['fda_by_year']
            y = rec['fda_by_year'][-1]
            t = rec.get('fda_through', S['built'])
            R['fda_year'] = {'year': y[0], 'class1': y[2], 'through': '%s-%s-%s' % (t[:4], t[5:7], t[8:10]) if '-' in t else t}
        if rec.get('fsis_by_year'):
            R['fsis_by_year'] = rec['fsis_by_year']
            R['fsis_hazards'] = rec.get('fsis_hazards', [])
        A = rec.get('fda_animal')
        if A:
            links = {(r['date'], r['brand'].lower()): r['url'] for r in S['pet_recent']['rows']}
            rows = [dict(r, url=links.get((r['date'], r['brand'].lower()))) for r in A['rows']]
            dc = [r for r in rows if r['kind'] == 'dog_cat']
            yrs = range(2024, int(latest[:4]) + 1)
            HZ = {'germ': 'Germs: Salmonella, Listeria', 'nutrient': 'Too much or too little of a vitamin or mineral', 'object': 'Metal or plastic pieces',
                  'virus': 'Bird flu virus', 'toxin': 'Toxins such as aflatoxin or lead', 'other': 'Other reasons'}
            hc = defaultdict(int)
            for r in dc:
                if r['date'][:4] in map(str, yrs):
                    hc[r['hazard']] += 1
            R['pet'] = {'as_of': max(r['date'] for r in rows), 'by_year': [[y, sum(1 for r in dc if r['date'][:4] == str(y))] for y in yrs],
                        'hazards': sorted(([HZ[k], v] for k, v in hc.items()), key=lambda x: -x[1]),
                        'rows': [{k: r[k] for k in ('date', 'brand', 'product', 'reason', 'company', 'hazard', 'url') if r.get(k)} for r in dc],
                        'other': [{k: r[k] for k in ('date', 'brand', 'product', 'reason', 'company', 'kind', 'url') if r.get(k)} for r in rows if r['kind'] in ('other_pet', 'livestock')]}
        if rec.get('hazards_by_year'):
            # Only words that name one hazard. Left out after checking: 'foreign/metal/plastic/glass' and 'mold' (they also match
            # packaging words), 'vitamin D' (matches labels), and PFAS (62 hits that could not be checked one by one).
            LAB = [('listeria', 'Listeria'), ('salmonella', 'Salmonella'), ('ecoli', 'E. coli'), ('allergen', 'Undeclared ingredients, mostly allergens'),
                   ('botulism', 'Botulism'), ('lead', 'Lead'), ('arsenic', 'Arsenic'), ('mercury', 'Mercury'), ('aflatoxin', 'Aflatoxin'), ('cadmium', 'Cadmium')]
            hz = rec['hazards_by_year']
            R['hazards'] = [[lab, sum(hz[k].values())] for k, lab in LAB if k in hz and sum(hz[k].values())]
            R['hazards'].sort(key=lambda x: -x[1])
            R['hazard_span'] = '%d to %s' % (FIRST_YEAR, part)
        out['recalls'] = R
    s = json.dumps(out, ensure_ascii=False, separators=(',', ':'))
    with open(OUT, 'w', encoding='utf-8') as f:
        f.write('// Food tracker (D308, Dec 2026). Built by tools/money-trail/build_food.py from food_basket.json, food_safety.json,\n'
                '// food_bls.json, food_recalls.json and food_bigmac.json. Do not edit by hand.\n'
                'window.TW_FOOD=' + s + ';\n')
    print(len(items), 'items,', len(cpi), 'indexes, latest', latest, '; dropped (no data):', dropped or 'none', ';', len(s) // 1024, 'KB')


if __name__ == '__main__':
    a = sys.argv[1:]
    if a[:1] == ['import'] and len(a) >= 2:
        import_raw(a[1], a[2] if len(a) > 2 else None)
    elif a[:1] == ['import-cpi-feed'] and len(a) == 2:
        import_cpi_feed(a[1])
    elif a[:1] == ['check-cpi'] and len(a) == 2:
        check_cpi(a[1])
    elif a[:1] == ['site']:
        site()
    else:
        sys.exit(__doc__)
