#!/usr/bin/env python3
"""D320: Prosecutors tracker, site/government/prosecutors/index.html

Federal prosecutors: the 93 U.S. Attorneys for the 94 federal judicial districts (Guam and the Northern Mariana Islands share one), from the Justice Department's own listing.
  1. Save https://www.justice.gov/usao/us-attorneys-listing as an .html file.
  2. python3 tools/government/build_prosecutors.py <saved page.html>
     (writes tools/government/data/us-attorneys.json, then the page; with no file it rebuilds the page from the json)

Local prosecutors (district, county and state's attorneys) are added state by state in
tools/government/data/local-prosecutors.json, each row with its own official source and the date it was checked.
Every row is an official acting in a public office. Nothing here rates or ranks anyone.
"""
import datetime
import html as H
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_congress import ROOT, SITE_URL, e, long_date, page, slugify  # noqa: E402

DATA = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data')
OUT = os.path.join(ROOT, 'site', 'government', 'prosecutors')
URL = 'https://www.justice.gov/usao/us-attorneys-listing'
S541 = 'https://www.law.cornell.edu/uscode/text/28/541'
S546 = 'https://www.law.cornell.edu/uscode/text/28/546'
S547 = 'https://www.law.cornell.edu/uscode/text/28/547'
BJS = 'https://www.icpsr.umich.edu/web/NACJD/studies/33202'
STATUS = {
    '*': ('Appointed by the president, confirmed by the Senate', 'confirmed'),
    '': ('Interim (appointed by the Attorney General or by the district court)', 'interim'),
    '^': ('Acting', 'acting'),
    '#': ('Leading the office (not appointed or acting U.S. Attorney)', 'other'),
}
DIRS = {'Northern', 'Southern', 'Eastern', 'Western', 'Middle', 'Central'}


def text(s):
    return re.sub(r'\s+', ' ', H.unescape(re.sub(r'<[^>]+>', ' ', s))).strip()


def parse(path):
    s = open(path, encoding='utf-8', errors='replace').read()
    t = text(s)
    m = re.search(r'Updated ([A-Z][a-z]+ \d{1,2}, \d{4})', t)
    as_of = datetime.datetime.strptime(m.group(1), '%B %d, %Y').date().isoformat() if m else ''
    rows = []
    for tr in re.findall(r'<tr[^>]*>(.*?)</tr>', s, re.S):
        tds = re.findall(r'<td[^>]*>(.*?)</td>', tr, re.S)
        if len(tds) < 2:
            continue
        dm = re.search(r'href="(/usao-[a-z]+)"[^>]*>(.*?)</a>', tds[0], re.S)
        nm = re.search(r'<a[^>]*>(.*?)</a>(.*)$', tds[1], re.S)
        if not dm or not nm:
            continue
        mark = re.sub(r'[^*^#]', '', text(nm.group(2)) + text(re.sub(r'<a[^>]*>.*?</a>', '', tds[1], flags=re.S)))[:1]
        rows.append({'district': text(dm.group(2)), 'office': 'https://www.justice.gov' + dm.group(1), 'name': text(nm.group(1)),
                     'mark': mark})
    if len(rows) < 90:
        sys.exit('only %d rows found; the page layout may have changed, nothing written' % len(rows))
    data = {'source': URL, 'as_of': as_of, 'checked': datetime.date.today().isoformat(), 'rows': rows}
    with open(os.path.join(DATA, 'us-attorneys.json'), 'w', encoding='utf-8', newline='\n') as fh:
        json.dump(data, fh, ensure_ascii=False, indent=1)
    print('wrote', len(rows), 'U.S. Attorneys, list updated', as_of)
    return data


def court_page(district):
    """'Alabama, Middle' -> our district court page, or '' when there is none (territories with their own courts)."""
    st, _, d = [x.strip() for x in district.partition(',')]
    if d in DIRS:
        name = 'U.S. District Court for the %s District of %s' % (d, st)
    else:
        name = 'U.S. District Court for the District of %s' % st
    slug = slugify(re.sub(r'\bfor the\b', '', name.replace('U.S. ', '')))
    return '../courts/court/%s.html' % slug if os.path.exists(os.path.join(ROOT, 'site', 'government', 'courts', 'court', slug + '.html')) else ''


def help_box(what):
    ask = 'Please look into %s.' % what
    return ('<div class="gv-help"><h3>Help fill this in</h3><p>Know the official page for something missing here? '
            'Send it and a person will check it before it goes up.</p>'
            '<p><a class="gv-open" href="/members/pull-a-thread.html?ask=%s">Ask us to look into this →</a></p></div>') % e(
                re.sub(r'\s', '+', ask))


def build(data):
    rows = data['rows']
    counts = {}
    for r in rows:
        counts[STATUS.get(r['mark'], STATUS[''])[1]] = counts.get(STATUS.get(r['mark'], STATUS[''])[1], 0) + 1
    by_state = {}
    for r in rows:
        by_state.setdefault(r['district'].split(',')[0].strip(), []).append(r)

    def li(r):
        label, cls = STATUS.get(r['mark'], STATUS[''])
        cp = court_page(r['district'])
        court = (' · <a href="%s">Federal court here</a>' % cp) if cp else ''
        return ('<li><strong>%s</strong> <span class="gv-muted">%s</span><br><span class="gv-pill gv-pill-%s">%s</span> '
                '<a class="gw-source" href="%s">Office page ↗</a>%s</li>') % (
                    e(r['name']), e(r['district']), cls, e(label), e(r['office']), court)
    states = ''.join('<details><summary>%s <span class="gv-muted">(%d)</span></summary><div class="gw-detail"><ul class="gv-list">%s</ul></div></details>' % (
        e(st), len(rs), ''.join(li(r) for r in rs)) for st, rs in sorted(by_state.items()))

    local_path = os.path.join(DATA, 'local-prosecutors.json')
    local = json.load(open(local_path, encoding='utf-8')) if os.path.exists(local_path) else {'states': {}}
    local_html = ''
    for st, info in sorted(local.get('states', {}).items()):
        lis = ''.join('<li><strong>%s</strong> <span class="gv-muted">%s, %s</span><br>%s%s <a class="gw-source" href="%s">Source ↗</a></li>' % (
            e(p['name']), e(p['office']), e(p['area']), ('Party: %s. ' % e(p['party'])) if p.get('party') else '',
            ('Term: %s. ' % e(p['term'])) if p.get('term') else '', e(p['source'])) for p in info['rows'])
        local_html += '<details><summary>%s <span class="gv-muted">(%d, checked %s)</span></summary><div class="gw-detail"><ul class="gv-list">%s</ul></div></details>' % (
            e(st), len(info['rows']), e(long_date(info['checked'])), lis)

    tiles = ''.join('<div class="gv-tile"><span>%s</span><strong>%d</strong></div>' % (e(lab), counts.get(k, 0)) for lab, k in (
        ('Confirmed by the Senate', 'confirmed'), ('Interim', 'interim'), ('Acting', 'acting'), ('Other office leader', 'other')))
    body = (
        '<header class="gv-hero"><p class="gw-eyebrow">Prosecutors</p><p class="gv-huge">%d <span>federal prosecutors in charge</span></p>'
        '<h1>Who brings the charges</h1><p class="gv-lede">A judge decides a case, but a prosecutor decides who is charged and with what. '
        'A U.S. Attorney is in charge of federal cases in each of the 94 federal judicial districts. Guam and the Northern Mariana Islands share one, so there are 93.</p>'
        '<p class="gw-status">Source: U.S. Department of Justice, U.S. Attorneys listing (updated %s; checked %s). '
        'Nothing here rates or ranks anyone.</p></header>'
        '<section class="gv-sec"><h2>U.S. Attorneys now</h2><div class="gv-tiles">%s</div>'
        '<p class="gv-small">The president nominates a U.S. Attorney and the Senate confirms for a four-year term. When the office is empty, '
        'the Attorney General can name an interim U.S. Attorney for 120 days, after which the district court can appoint one. '
        '<a class="gw-source" href="%s">28 U.S.C. 541 ↗</a> <a class="gw-source" href="%s">28 U.S.C. 546 ↗</a> '
        '<a class="gw-source" href="%s">28 U.S.C. 547: their duties ↗</a></p>%s'
        '<p><a class="gw-source" href="%s">The Justice Department’s full list ↗</a></p></section>'
        '<section class="gv-sec" id="local"><h2>Local prosecutors</h2><p>Most criminal cases are state cases. They are brought by local chief '
        'prosecutors: district attorneys, county attorneys, state’s attorneys and commonwealth’s attorneys, most of them elected by voters. '
        'The last national count found 2,330 state court prosecutors’ offices. '
        '<a class="gw-source" href="%s">Source: Bureau of Justice Statistics, National Prosecutors Survey 2007 ↗</a></p>'
        '<p class="gv-small">We are adding them state by state, each one with the official page it came from: name, office, county or district, '
        'party when the ballot lists one, and term.</p>%s%s</section>'
        '<nav class="gv-next" aria-label="Keep exploring"><a href="../courts/">The federal courts and every judge</a> · '
        '<a href="/how-government-works.html">Government</a></nav>') % (
        len(rows), e(long_date(data['as_of'])) if data['as_of'] else 'date not shown', e(long_date(data['checked'])), tiles,
        S541, S546, S547, states, URL, BJS, local_html or '<p class="gv-small">No states added yet.</p>',
        help_box('a local prosecutor who is missing from the Prosecutors page'))
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, 'index.html'), 'w', encoding='utf-8', newline='\n') as fh:
        fh.write(page('Prosecutors', 'Every U.S. Attorney now, from the Justice Department, and local prosecutors state by state, each with its source.',
                      SITE_URL + '/government/prosecutors/', [('The Way', '/'), ('Government', '/how-government-works.html'), ('Prosecutors', None)],
                      body, 2))
    print('wrote the prosecutors page')


if __name__ == '__main__':
    if len(sys.argv) > 1:
        d = parse(sys.argv[1])
    else:
        d = json.load(open(os.path.join(DATA, 'us-attorneys.json'), encoding='utf-8'))
    build(d)
