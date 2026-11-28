#!/usr/bin/env python3
"""D321: Police tracker, site/government/police/index.html

Public accountability records about police and sheriff's agencies acting in their public role. First source:
the Justice Department's Civil Rights Division, Special Litigation Section, "Cases and Matters", Law Enforcement Agencies list
(federal pattern-or-practice investigations, findings, consent decrees and settlements, 34 U.S.C. 12601).
  1. Save https://www.justice.gov/crt/special-litigation-section-cases-and-matters as an .html file.
  2. python3 tools/government/build_police.py <saved page.html>
     (writes tools/government/data/police-doj.json, then the page; with no file it rebuilds the page from the json)

Agencies and their public records only: no officer names, home addresses, families or private details, and no unofficial lists.
Nothing here rates or ranks an agency.
"""
import datetime
import html as H
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_congress import ROOT, SITE_URL, e, long_date, page  # noqa: E402

DATA = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data')
OUT = os.path.join(ROOT, 'site', 'government', 'police')
URL = 'https://www.justice.gov/crt/special-litigation-section-cases-and-matters'
LAW = 'https://www.law.cornell.edu/uscode/text/34/12601'
SPL = 'https://www.justice.gov/crt/conduct-law-enforcement-agencies'
BJS = 'https://bjs.ojp.gov/library/publications/census-state-and-local-law-enforcement-agencies-2018-statistical-tables'


def text(s):
    return re.sub(r'\s+', ' ', H.unescape(re.sub(r'<[^>]+>', ' ', s))).strip()


def parse(path):
    s = open(path, encoding='utf-8', errors='replace').read()
    i = s.find('id="police"')
    if i < 0:
        sys.exit('no Law Enforcement Agencies section found; nothing written')
    j = s.find('<h2', i + 10)
    sec = s[i:j if j > 0 else len(s)]
    rows = []
    for st_m in re.finditer(r'<h3>(.*?)</h3>\s*<ul>(.*?)</ul>', sec, re.S):
        state = text(st_m.group(1))
        for li in re.findall(r'<li[^>]*>(.*?)</li>', st_m.group(2), re.S):
            head, _, rest = li.partition('<br')
            title = text(head)
            m = re.match(r'(.*?)\s+-\s+([A-Za-z ,]+)$', title)
            name, status = (m.group(1), m.group(2).strip()) if m else (title, '')
            docs = []
            for href, label in re.findall(r'<a href="([^"]+)"[^>]*>(.*?)</a>', rest, re.S):
                lab = text(label)
                if not lab:
                    continue
                y = re.search(r'\((?:[^)]*?)(\d{4})\)', lab)
                href = href if href.startswith('http') else 'https://www.justice.gov' + href
                docs.append({'label': lab, 'url': href.replace('http://', 'https://'), 'year': int(y.group(1)) if y else None})
            rows.append({'state': state, 'name': name, 'status': status, 'docs': docs})
    if len(rows) < 20:
        sys.exit('only %d matters found; the page layout may have changed, nothing written' % len(rows))
    data = {'source': URL, 'checked': datetime.date.today().isoformat(), 'rows': rows}
    with open(os.path.join(DATA, 'police-doj.json'), 'w', encoding='utf-8', newline='\n') as fh:
        json.dump(data, fh, ensure_ascii=False, indent=1)
    print('wrote', len(rows), 'law enforcement matters')
    return data


def help_box():
    ask = 'Please add public accountability records for this police or sheriff agency: '
    return ('<section class="gv-sec" id="help"><h2>Help fill this in</h2><p>Know an official public record we should add, like a state '
            'decertification list, an inspector general report, a court ruling or a city budget page? Send the link. A person checks every '
            'source before it goes up.</p><p><a class="gv-open" href="/members/pull-a-thread.html?ask=%s">Ask us to look into an agency →</a></p>'
            '<p class="gv-small">We do not publish officers’ home addresses, families or private details, or any unofficial list of officers.</p>'
            '</section>') % e(re.sub(r'\s', '+', ask))


def build(data):
    rows = data['rows']
    statuses = {}
    for r in rows:
        statuses[r['status'] or 'Not stated'] = statuses.get(r['status'] or 'Not stated', 0) + 1
    by_state = {}
    for r in rows:
        by_state.setdefault(r['state'], []).append(r)

    def li(r):
        ys = [d['year'] for d in r['docs'] if d['year']]
        span = ('%d to %d' % (min(ys), max(ys)) if min(ys) != max(ys) else str(ys[0])) if ys else ''
        docs = ''.join('<li><a href="%s">%s</a></li>' % (e(d['url']), e(d['label'])) for d in r['docs'])
        return ('<li><strong>%s</strong>%s<br><span class="gv-pill">%s</span> <span class="gv-muted">%d public document%s%s</span>'
                '%s</li>') % (
                    e(r['name']), '', e(r['status'] or 'Status not stated'), len(r['docs']), '' if len(r['docs']) == 1 else 's',
                    (', ' + span) if span else '',
                    ('<details><summary>Documents</summary><div class="gw-detail"><ul class="gv-list">%s</ul></div></details>' % docs) if docs else '')
    states = ''.join('<details><summary>%s <span class="gv-muted">(%d)</span></summary><div class="gw-detail"><ul class="gv-list">%s</ul></div></details>' % (
        e(st), len(rs), ''.join(li(r) for r in rs)) for st, rs in sorted(by_state.items()))
    tiles = ''.join('<div class="gv-tile"><span>%s</span><strong>%d</strong></div>' % (e(k), n) for k, n in sorted(statuses.items(), key=lambda x: -x[1]))
    body = (
        '<header class="gv-hero"><p class="gw-eyebrow">Police</p><p class="gv-huge">%d <span>federal civil rights matters about police and sheriff agencies</span></p>'
        '<h1>Federal civil rights cases about police</h1><p class="gv-lede">Most police work is local. When the Justice Department believes an agency has a pattern or practice '
        'of violating people’s rights, federal law lets it investigate and go to court. These are the agencies on its public list, with the '
        'findings, agreements and court papers it has posted.</p>'
        '<p class="gw-status">Source: U.S. Department of Justice, Civil Rights Division, Special Litigation Section, Cases and Matters: '
        'Law Enforcement Agencies (checked %s). The status words are the Justice Department’s. Nothing here rates or ranks an agency.</p></header>'
        '<section class="gv-sec"><h2>The list, by state</h2><div class="gv-tiles">%s</div>'
        '<p class="gv-small">Investigation: the Justice Department is looking into an agency. Enforcement: an agreement or court order is in place '
        'and being carried out. Closed: the matter has ended. '
        '<a class="gw-source" href="%s">34 U.S.C. 12601: the law that allows these cases ↗</a> '
        '<a class="gw-source" href="%s">How the Justice Department describes this work ↗</a></p>%s'
        '<p><a class="gw-source" href="%s">The Justice Department’s full page ↗</a></p></section>'
        '<section class="gv-sec"><h2>The bigger picture</h2><p>The last national count found 17,541 state and local law enforcement agencies (June 2018). '
        '<a class="gw-source" href="%s">Source: Bureau of Justice Statistics, census of law enforcement agencies, 2018 ↗</a></p>'
        '<p class="gv-small">Next on this page, each with its official source: who leads the largest departments, their budgets, and each state’s '
        'official officer certification and decertification records.</p></section>%s'
        '<nav class="gv-next" aria-label="Keep exploring"><a href="../prosecutors/">Prosecutors</a> · <a href="../courts/">The federal courts</a> · '
        '<a href="/how-government-works.html">Government</a></nav>') % (
        len(rows), e(long_date(data['checked'])), tiles, LAW, SPL, states, URL, BJS, help_box())
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, 'index.html'), 'w', encoding='utf-8', newline='\n') as fh:
        fh.write(page('Police', 'Police and sheriff agencies on the Justice Department’s civil rights list, with the findings and agreements it has posted.',
                      SITE_URL + '/government/police/', [('The Way', '/'), ('Government', '/how-government-works.html'), ('Police', None)], body, 2))
    print('wrote the police page')


if __name__ == '__main__':
    d = parse(sys.argv[1]) if len(sys.argv) > 1 else json.load(open(os.path.join(DATA, 'police-doj.json'), encoding='utf-8'))
    build(d)
