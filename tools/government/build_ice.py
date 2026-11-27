#!/usr/bin/env python3
"""D322: ICE tracker, site/government/ice/index.html

U.S. Immigration and Customs Enforcement as an agency, from its own public records and USAspending.gov. No agent names, no
home addresses or private details, no unofficial lists. Same rules for every agency. Nothing here rates or ranks anyone.

  python3 tools/government/build_ice.py --leadership <saved ice.gov/leadership .html> --detention <FY detentionStats .xlsx>
         --deaths <saved ice.gov/detain/detainee-death-reporting .html> [--fy 2026]
  (USAspending.gov is read live, no key; the result is kept in tools/government/data/ice.json.
   With no arguments the page is rebuilt from that json.)

Sources:
  https://www.ice.gov/leadership
  https://www.ice.gov/detain/detention-management  (FY detention statistics spreadsheet, "Facilities" sheet)
  https://www.ice.gov/detain/detainee-death-reporting
  https://api.usaspending.gov  (contract obligations by recipient, awarding sub-agency ICE)
"""
import argparse
import datetime
import html as H
import json
import os
import re
import sys
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_congress import ROOT, SITE_URL, e, long_date, page  # noqa: E402

DATA = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data', 'ice.json')
OUT = os.path.join(ROOT, 'site', 'government', 'ice')
LEAD = 'https://www.ice.gov/leadership'
DET = 'https://www.ice.gov/detain/detention-management'
DEATHS = 'https://www.ice.gov/detain/detainee-death-reporting'
USAS = 'https://www.usaspending.gov/agency/department-of-homeland-security'
TYPES = {  # short forms of the definitions in the spreadsheet's Footnotes sheet; CDF, STATE, STAGING and FAMILY are not defined there
    'CDF': 'Contract detention facility',
    'SPC': 'Service processing center (owned by the government)',
    'IGSA': 'Intergovernmental service agreement (a state or local facility that also holds people who are not ICE detainees)',
    'DIGSA': 'Dedicated intergovernmental service agreement (holds only ICE detainees)',
    'USMS IGA': 'U.S. Marshals Service agreement',
    'USMS CDF': 'U.S. Marshals Service contract facility',
    'STAGING': 'Staging facility',
    'FAMILY': 'Family facility',
    'STATE': 'State facility',
    'BOP': 'Federal Bureau of Prisons',
}


def text(s):
    s = re.sub(r'<(script|style)[^>]*>.*?</\1>', ' ', s, flags=re.S | re.I)
    return re.sub(r'\s+', ' ', H.unescape(re.sub(r'<[^>]+>', ' ', s))).strip()


def usas(fy):
    body = {'filters': {'time_period': [{'start_date': '%d-10-01' % (fy - 1), 'end_date': '%d-09-30' % fy}],
                        'agencies': [{'type': 'awarding', 'tier': 'subtier', 'name': 'U.S. Immigration and Customs Enforcement'}],
                        'award_type_codes': ['A', 'B', 'C', 'D']}, 'limit': 15, 'page': 1}

    def post(url, b):
        req = urllib.request.Request(url, data=json.dumps(b).encode(), headers={'Content-Type': 'application/json', 'User-Agent': 'TheWay public data'})
        with urllib.request.urlopen(req, timeout=120) as r:
            return json.load(r)
    top = post('https://api.usaspending.gov/api/v2/search/spending_by_category/recipient/', body)['results']
    b2 = dict(body)
    b2.pop('limit'), b2.pop('page')
    b2['group'] = 'fiscal_year'
    tot = post('https://api.usaspending.gov/api/v2/search/spending_over_time/', b2)['results']
    total = sum(r['aggregated_amount'] for r in tot if str(r['time_period']['fiscal_year']) == str(fy))
    return {'fy': fy, 'total': total, 'top': [{'name': r['name'], 'amount': r['amount'], 'id': r.get('recipient_id')} for r in top]}


def detention(path):
    import openpyxl
    wb = openpyxl.load_workbook(path, read_only=True, data_only=True)
    ws = next(w for w in wb.worksheets if w.title.startswith('Facilities'))
    rows, head, pulled = [], None, ''
    for row in ws.iter_rows(values_only=True):
        cells = ['' if c is None else c for c in row]
        line = ' '.join(str(c) for c in cells if c != '')
        m = re.search(r'IIDS\),\s*([0-9/]+)', line)
        if m:
            pulled = m.group(1)
        if cells and cells[0] == 'Name':
            head = cells
            continue
        if head and cells[0]:
            r = dict(zip(head, cells))
            try:
                adp = sum(float(r.get(k) or 0) for k in ('Level A', 'Level B', 'Level C', 'Level D'))
            except (TypeError, ValueError):
                continue
            crim = sum(float(r.get(k) or 0) for k in ('Male Crim', 'Female Crim'))
            non = sum(float(r.get(k) or 0) for k in ('Male Non-Crim', 'Female Non-Crim'))
            insp = r.get('Last Inspection End Date')
            rows.append({'name': str(r['Name']).strip(), 'city': str(r.get('City') or '').strip(), 'state': str(r.get('State') or '').strip(),
                         'type': str(r.get('Type Detailed') or '').strip(), 'adp': round(adp, 1), 'crim': round(crim, 1), 'noncrim': round(non, 1),
                         'min': r.get('Guaranteed Minimum') if isinstance(r.get('Guaranteed Minimum'), (int, float)) else None,
                         'rating': str(r.get('Last Final Rating') or '').strip(),
                         'inspected': insp.date().isoformat() if hasattr(insp, 'date') else str(insp or '')})
    return {'file': os.path.basename(path), 'pulled': pulled, 'rows': rows}


def deaths(path):
    """Counts the dates listed under each "FY yyyy" heading. Only dates inside that fiscal year count, so page footers never do."""
    t = text(open(path, encoding='utf-8', errors='replace').read())
    parts = re.split(r'FY (\d{4}) Date of Death Name', t)
    out = {}
    for k in range(1, len(parts) - 1, 2):
        fy = int(parts[k])
        n = 0
        for m in re.finditer(r'([A-Z][a-z]+) (\d{1,2}), (\d{4})', parts[k + 1]):
            try:
                d = datetime.datetime.strptime(m.group(0), '%B %d, %Y').date()
            except ValueError:
                continue
            if datetime.date(fy - 1, 10, 1) <= d <= datetime.date(fy, 9, 30):
                n += 1
        out[str(fy)] = n
    return out


def lead(path):
    t = text(open(path, encoding='utf-8', errors='replace').read())
    k = t.rfind('ICE Leadership ')
    m = re.match(r'ICE Leadership ([A-Z][A-Za-z. -]{3,60}?) ((?:Senior Official Performing the Duties of the |Acting )?Director)', t[k:])
    notice = 'lapse in federal funding' in t
    return {'name': m.group(1).strip(), 'title': m.group(2).strip(), 'shutdown_notice': notice} if m else None


def money(n):
    return '$%.1f billion' % (n / 1e9) if n >= 1e9 else '$%.0f million' % (n / 1e6)


def build(d):
    det, usa, dth, ld = d['detention'], d['usaspending'], d['deaths'], d['leader']
    facs = sorted(det['rows'], key=lambda r: -r['adp'])
    adp = sum(r['adp'] for r in facs)
    crim = sum(r['crim'] for r in facs)
    non = sum(r['noncrim'] for r in facs)
    by_type = {}
    for r in facs:
        by_type[r['type']] = by_type.get(r['type'], 0) + r['adp']
    type_li = ''.join('<li>%s <span class="gv-muted">(%s)</span>: <strong>%s</strong> people a day on average</li>' % (
        e(TYPES.get(k, k)), e(k), format(round(v), ',')) for k, v in sorted(by_type.items(), key=lambda x: -x[1]))
    fac_li = ''.join('<li><strong>%s</strong> <span class="gv-muted">%s, %s · %s</span><br>%s people a day on average%s%s</li>' % (
        e(r['name'].title()), e(r['city'].title()), e(r['state']), e(r['type']), format(round(r['adp']), ','),
        ('. Guaranteed minimum paid for: %s beds' % format(int(r['min']), ',')) if r['min'] else '',
        ('. Last inspection: %s, %s' % (e(r['rating']), e(long_date(r['inspected']) if re.match(r'\d{4}-\d\d-\d\d$', r['inspected']) else r['inspected'])))
        if r['rating'] else '') for r in facs[:20])
    ys = sorted((int(k), v) for k, v in dth.items())
    top = max((v for _, v in ys), default=1) or 1
    bars = ''.join('<rect class="gv-bar" x="%d" y="%.1f" width="%d" height="%.1f"><title>FY%d: %d</title></rect>'
                   '<text x="%d" y="98" text-anchor="middle" class="gv-axis">%s</text>' % (
                       i * 60 + 8, 80 - 72 * v / top, 44, 72 * v / top, y, v, i * 60 + 30, str(y)[2:]) for i, (y, v) in enumerate(ys))
    death_li = ''.join('<li>Fiscal year %d: <strong>%d</strong>%s</li>' % (y, v, ' (so far)' if y >= datetime.date.today().year + (1 if datetime.date.today().month >= 10 else 0) else '') for y, v in ys)
    rec_li = ''.join('<li><a href="https://www.usaspending.gov/recipient/%s/latest">%s</a>: <strong>%s</strong></li>' % (
        e(r['id'] or ''), e(r['name'].title()), money(r['amount'])) for r in usa['top'])
    body = (
        '<header class="gv-hero"><p class="gw-eyebrow">ICE</p><p class="gv-huge">%s <span>people held in ICE detention on an average day</span></p>'
        '<h1>U.S. Immigration and Customs Enforcement</h1><p class="gv-lede">ICE is part of the Department of Homeland Security. It enforces '
        'immigration law inside the country, runs immigration detention and carries out removals. This page follows the agency: who leads it, '
        'what it spends and with whom, where people are held, and deaths in custody, each from ICE’s or the government’s own records.</p>'
        '<p class="gw-status">Detention figures: ICE detention statistics, fiscal year %d, facility data pulled %s (file %s). '
        'Nothing here rates or ranks anyone.</p></header>'
        '<section class="gv-sec"><h2>Who leads ICE now</h2>%s<p class="gv-small">Checked %s. <a class="gw-source" href="%s">ICE leadership page ↗</a></p></section>'
        '<section class="gv-sec"><h2>Where people are held</h2><div class="gv-tiles"><div class="gv-tile"><span>Facilities with people in them</span><strong>%d</strong></div>'
        '<div class="gv-tile"><span>ICE lists as “Crim” (criminal)</span><strong>%s a day</strong></div>'
        '<div class="gv-tile"><span>ICE lists as “Non-Crim”</span><strong>%s a day</strong></div></div>'
        '<p class="gv-small">The split uses ICE’s own “Crim” and “Non-Crim” columns in its facilities sheet. '
        '<a class="gw-source" href="%s">ICE detention statistics ↗</a></p>'
        '<h3>Who runs the facilities</h3><ul class="gv-list">%s</ul>'
        '<details><summary>The 20 largest facilities</summary><div class="gw-detail"><ul class="gv-list">%s</ul></div></details></section>'
        '<section class="gv-sec"><h2>Who ICE pays</h2><p>In fiscal year %d, ICE obligated <strong>%s</strong> in contracts. The largest recipients:</p>'
        '<ul class="gv-list">%s</ul><p class="gv-small">Obligated means committed to be paid. Source: USAspending.gov, contracts awarded by ICE, '
        'checked %s. <a class="gw-source" href="%s">USAspending.gov ↗</a></p></section>'
        '<section class="gv-sec"><h2>Deaths in ICE custody</h2><figure class="gv-chart"><svg viewBox="0 0 %d 100" role="img" '
        'aria-label="Deaths in ICE custody by fiscal year, listed below">%s</svg></figure><ul class="gv-list">%s</ul>'
        '<p class="gv-small">Congress requires ICE to post each death and a report within 90 days. Fiscal years run October to September. '
        'Counted from ICE’s public list, checked %s. <a class="gw-source" href="%s">ICE detainee death reporting: names and reports ↗</a></p></section>'
        '<section class="gv-sec" id="help"><h2>Help fill this in</h2><p>Know an official record we should add, like an inspector general report, '
        'a court ruling, a contract or a budget document? Send the link. A person checks every source before it goes up.</p>'
        '<p><a class="gv-open" href="/members/pull-a-thread.html?ask=%s">Ask us to look into this →</a></p>'
        '<p class="gv-small">We do not publish agents’ names, home addresses, families or private details, or any unofficial list.</p></section>'
        '<nav class="gv-next" aria-label="Keep exploring"><a href="/money-trail/follow.html?agency=ice">Follow ICE’s money trail</a> · '
        '<a href="../police/">Police</a> · <a href="../prosecutors/">Prosecutors</a> · <a href="/how-government-works.html">Government</a></nav>') % (
        format(round(adp), ','), d['fy'], e(det['pulled'] or 'date not shown'), e(det['file']),
        (('<p><strong>%s</strong>, %s.</p>' % (e(ld['name']), e(ld['title']))) + (
            '<p class="gv-small">When we checked, ICE’s website said it is not being actively managed during the lapse in federal funding, '
            'so its pages may be behind.</p>' if ld.get('shutdown_notice') else '')) if ld else '<p>Not listed on the leadership page when checked.</p>',
        e(long_date(d['checked'])), LEAD, len(facs), format(round(crim), ','), format(round(non), ','), DET, type_li, fac_li,
        usa['fy'], money(usa['total']), rec_li, e(long_date(d['checked'])), USAS,
        max(len(ys) * 60, 60), bars, death_li, e(long_date(d['checked'])), DEATHS,
        e(re.sub(r'\s', '+', 'Please add public records about ICE: ')))
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, 'index.html'), 'w', encoding='utf-8', newline='\n') as fh:
        fh.write(page('ICE', 'U.S. Immigration and Customs Enforcement from its own records: leadership, detention, contracts and deaths in custody.',
                      SITE_URL + '/government/ice/', [('The Way', '/'), ('Government', '/how-government-works.html'), ('ICE', None)], body, 2))
    print('wrote the ICE page')


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--leadership')
    ap.add_argument('--detention')
    ap.add_argument('--deaths')
    ap.add_argument('--fy', type=int, default=2026)
    a = ap.parse_args()
    if a.detention:
        d = {'fy': a.fy, 'checked': datetime.date.today().isoformat(), 'leader': lead(a.leadership), 'detention': detention(a.detention),
             'deaths': deaths(a.deaths), 'usaspending': usas(a.fy)}
        if len(d['detention']['rows']) < 50 or not d['deaths'] or not d['usaspending']['top']:
            sys.exit('a source came back short; nothing written')
        with open(DATA, 'w', encoding='utf-8', newline='\n') as fh:
            json.dump(d, fh, ensure_ascii=False, indent=1)
    else:
        d = json.load(open(DATA, encoding='utf-8'))
    build(d)
