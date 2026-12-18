#!/usr/bin/env python3
"""Trump Family Money Tracker (D316): money and gifts to the President, his family, their businesses or his projects,
and the government decisions that later touched the givers.

Reads tools/money-trail/family_money.json (written by hand from the sources named in it) and writes
site/money-trail/family-money.js (window.TW_FAMILY). Run from the repo root:

  python3 -I tools/money-trail/build_family_money.py site

Checks before it writes, and stops on any failure:
  - every entry has at least one primary record (a timeline line marked "primary": a government document,
    court filing or company letter) and at least two news reports from two different sites;
  - every entry has at least two sides, so the giver or the government is heard as well as critics;
  - every dollar figure has a source link (https), who gives it, and an "as of" date;
  - every kind and recipient is a known one; dates are YYYY, YYYY-MM or YYYY-MM-DD;
  - no em dashes anywhere in the text.

Amounts from different entries are never added together: they are different kinds of things (a gift, a company
purchase, a settlement, the value of a plane), from different sources.
"""
import json
import os
import re
import sys
from urllib.parse import urlparse

DATE = re.compile(r'^\d{4}(-\d{2}(-\d{2})?)?$')
SLUG = re.compile(r'^[a-z0-9-]+$')
TIME_KINDS = ('money', 'decision', 'said')


def fail(msg):
    sys.exit('build_family_money: ' + msg)


def check_url(u, where):
    if not isinstance(u, str) or not u.startswith('https://'):
        fail(where + ': source link missing or not https: ' + repr(u))


def check_date(d, where):
    if not isinstance(d, str) or not DATE.match(d):
        fail(where + ': bad date ' + repr(d))


def links(x, where):
    check_url(x.get('url'), where)
    out = [x['url']]
    if x.get('url2'):
        check_url(x['url2'], where)
        out.append(x['url2'])
    return out


def host(u):
    h = urlparse(u).hostname or ''
    return h[4:] if h.startswith('www.') else h


def main():
    if len(sys.argv) != 2:
        fail('usage: build_family_money.py SITE_DIR')
    site = sys.argv[1]
    here = os.path.dirname(os.path.abspath(__file__))
    raw = open(os.path.join(here, 'family_money.json'), encoding='utf-8').read()
    if '\u2014' in raw:
        fail('em dash found in family_money.json')
    data = json.loads(raw)
    check_date(data.get('checked'), 'checked')
    kinds, rec = data['kinds'], data['recipients']
    links(data['ballroom'], 'ballroom')
    links(data['ballroom']['says'], 'ballroom says')
    links(data['trigger'], 'trigger')
    seen = set()
    for e in data['entries']:
        w = 'entry ' + repr(e.get('slug'))
        if not SLUG.match(e.get('slug', '')) or e['slug'] in seen:
            fail(w + ': slug missing, not a-z0-9- or repeated')
        seen.add(e['slug'])
        for k in ('title', 'giver', 'web_name', 'summary', 'open', 'status'):
            if not e.get(k):
                fail(w + ': ' + k + ' is required')
        if e.get('kind') not in kinds:
            fail(w + ': unknown kind ' + repr(e.get('kind')))
        if e.get('to') not in rec:
            fail(w + ': unknown recipient ' + repr(e.get('to')))
        if not e.get('money'):
            fail(w + ': at least one money line is required')
        for m in e['money']:
            if not isinstance(m.get('amount'), int) or m['amount'] <= 0:
                fail(w + ': amount must be a positive whole number of dollars')
            if not m.get('who') or not m.get('label'):
                fail(w + ': money who and label are required')
            check_date(m.get('asof'), w + ' money')
            links(m, w + ' money')
            if m.get('to') and m['to'] not in rec:
                fail(w + ': unknown money recipient ' + repr(m['to']))
            if 'web' in m and m['web'] is not False:
                fail(w + ': money web may only be false (leave it out to draw the line)')
        for x in e.get('list', []):
            if not x.get('name') or not isinstance(x.get('amount'), int) or x['amount'] <= 0:
                fail(w + ': list rows need a name and a positive whole-dollar amount')
        if e.get('list') and not e.get('list_title'):
            fail(w + ': list_title is required with list')
        for c in e.get('cuts', []):
            if not isinstance(c.get('pct'), (int, float)) or not 0 < c['pct'] <= 100:
                fail(w + ': cut pct must be 1 to 100')
            links(c, w + ' cut')
        primary, reports = 0, set()
        for t in e['timeline']:
            check_date(t.get('date'), w + ' timeline')
            if t.get('kind') not in TIME_KINDS:
                fail(w + ': timeline kind must be one of ' + ', '.join(TIME_KINDS))
            us = links(t, w + ' timeline')
            if t.get('primary'):
                primary += 1
                reports.update(host(u) for u in us[1:])
            else:
                reports.update(host(u) for u in us)
        dates = [t['date'] for t in e['timeline']]
        if dates != sorted(dates):
            fail(w + ': timeline must be in date order')
        for s in e['sides']:
            if not s.get('who') or not s.get('text'):
                fail(w + ': side who and text are required')
            reports.update(host(u) for u in links(s, w + ' side'))
        for m in e['money']:
            reports.update(host(u) for u in links(m, w + ' money'))
        if primary < 1:
            fail(w + ': needs at least one primary record (timeline line with "primary": true)')
        if len(reports) < 2:
            fail(w + ': needs news reports from at least two different sites')
        if len(e['sides']) < 2:
            fail(w + ': needs at least two sides')
        e['kind_label'] = kinds[e['kind']]
    data['entries'].sort(key=lambda e: max(t['date'] for t in e['timeline']), reverse=True)
    counts = {}
    for e in data['entries']:
        counts[e['kind']] = counts.get(e['kind'], 0) + 1
    data['kind_counts'] = counts
    body = json.dumps(data, ensure_ascii=False, separators=(',', ':'))
    out = os.path.join(site, 'money-trail', 'family-money.js')
    with open(out, 'w', encoding='utf-8') as f:
        f.write('// Trump Family Money Tracker (D316). Built by tools/money-trail/build_family_money.py from tools/money-trail/family_money.json. Do not edit by hand.\n')
        f.write('window.TW_FAMILY=' + body + ';\n')
    print('build_family_money: wrote', out, len(data['entries']), 'entries')


if __name__ == '__main__':
    main()
