#!/usr/bin/env python3
"""Israel tracker (D315): U.S. aid and arms sales to Israel, votes in Congress, settler attacks and settlements in the West
Bank, lives lost on all sides, and what each side says.

Reads tools/money-trail/israel.json (written by hand from the sources named in it) and writes site/money-trail/israel.js
(window.TW_ISRAEL). Run from the repo root:

  python3 -I tools/money-trail/build_israel.py site

Checks before it writes, and stops on any failure:
  - every number has a source link (https) and every dated row a YYYY, YYYY-MM or YYYY-MM-DD date;
  - dollar amounts are positive whole numbers; a count of lives never carries a dollar amount;
  - every vote has yea and nay counts and a link to the official roll call (senate.gov or clerk.house.gov);
  - every "says" row names a side and a speaker.

Different kinds of figures are never added together here: aid (money Congress gave), arms sales notices (possible sales,
not deliveries) and the money U.S. political committees raised are kept apart. The only sums are the ones the data file
labels in words (the three lines of the April 2024 law, and the lives total of the counts marked total: true).
"""
import json
import os
import re
import sys

DATE = re.compile(r'^\d{4}(-\d{2}(-\d{2})?)?$')
OFFICIAL_VOTE = ('https://www.senate.gov/', 'https://clerk.house.gov/')


def fail(msg):
    sys.exit('build_israel: ' + msg)


def url(u, where):
    if not isinstance(u, str) or not u.startswith('https://'):
        fail(where + ': source link missing or not https: ' + repr(u))


def urls(x, where):
    url(x.get('url'), where)
    if x.get('url2'):
        url(x['url2'], where)


def date(d, where):
    if not isinstance(d, str) or not DATE.match(d):
        fail(where + ': bad date ' + repr(d))


def whole(n, where, zero_ok=False):
    if not isinstance(n, int) or isinstance(n, bool) or n < (0 if zero_ok else 1):
        fail(where + ': must be a positive whole number, got ' + repr(n))


def main():
    if len(sys.argv) != 2:
        fail('usage: build_israel.py SITE_DIR')
    site = sys.argv[1]
    here = os.path.dirname(os.path.abspath(__file__))
    d = json.load(open(os.path.join(here, 'israel.json'), encoding='utf-8'))
    date(d.get('checked'), 'checked')
    for k in ('rule', 'aid_note', 'sales_note', 'votes_note', 'attacks_note', 'settlements_note', 'lives_note', 'money_web_note'):
        if not d.get(k):
            fail(k + ' is required')
    date(d['trigger']['date'], 'trigger')
    urls(d['trigger'], 'trigger')
    for i, s in enumerate(d['stats']):
        w = 'stats[' + str(i) + ']'
        whole(s.get('amount'), w)
        date(s.get('asof'), w)
        urls(s, w)
        if not s.get('who') or not s.get('label'):
            fail(w + ': label and who are required')
    ids = set()
    for i, a in enumerate(d['aid']):
        w = 'aid[' + str(i) + ']'
        if a.get('id') in ids or not a.get('id'):
            fail(w + ': missing or duplicate id')
        ids.add(a['id'])
        whole(a.get('amount'), w)
        date(a.get('date'), w)
        urls(a, w)
        if a.get('from') not in ('DEPARTMENT OF STATE', 'DEPARTMENT OF DEFENSE'):
            fail(w + ': from must be DEPARTMENT OF STATE or DEPARTMENT OF DEFENSE')
    url(d.get('aid_note_url'), 'aid_note_url')
    for i, s in enumerate(d['sales']):
        w = 'sales[' + str(i) + ']'
        whole(s.get('amount'), w)
        date(s.get('date'), w)
        urls(s, w)
        if not s.get('items'):
            fail(w + ': items required')
    for i, v in enumerate(d['votes']):
        w = 'votes[' + str(i) + ']'
        date(v.get('date'), w)
        whole(v.get('yea'), w, zero_ok=True)
        whole(v.get('nay'), w, zero_ok=True)
        urls(v, w)
        if not v['url'].startswith(OFFICIAL_VOTE):
            fail(w + ': the first link must be the official roll call (senate.gov or clerk.house.gov)')
        for k in ('chamber', 'roll', 'measure', 'question', 'what', 'result', 'parties'):
            if not v.get(k):
                fail(w + ': ' + k + ' required')
    url(d.get('votes_note_url'), 'votes_note_url')
    for key in ('attacks', 'westbank', 'settlements'):
        for i, x in enumerate(d[key]):
            w = key + '[' + str(i) + ']'
            whole(x.get('n'), w)
            urls(x, w)
            if x.get('asof'):
                date(x['asof'], w)
    url(d.get('settlements_note_url'), 'settlements_note_url')
    total = 0
    for i, x in enumerate(d['lives']):
        w = 'lives[' + str(i) + ']'
        whole(x.get('n'), w)
        date(x.get('asof'), w)
        urls(x, w)
        if any(k in x for k in ('amount', 'usd', 'cost')):
            fail(w + ': a count of lives never carries a dollar amount')
        if x.get('total'):
            total += x['n']
    d['lives_total'] = total
    c = d['churches']
    date(c['date'], 'churches')
    for j, s in enumerate(c['sources']):
        url(s[1], 'churches.sources[' + str(j) + ']')
    url(c['earlier_url'], 'churches.earlier_url')
    url(c['earlier_url2'], 'churches.earlier_url2')
    for i, x in enumerate(d['says']):
        w = 'says[' + str(i) + ']'
        if not x.get('side') or not x.get('who') or not x.get('text'):
            fail(w + ': side, who and text are required')
        urls(x, w)
    for i, m in enumerate(d['money_web']):
        w = 'money_web[' + str(i) + ']'
        whole(m.get('receipts'), w)
        whole(m.get('ie'), w, zero_ok=True)
        if not re.match(r'^C\d{8}$', m.get('fec_id', '')):
            fail(w + ': fec_id must be an FEC committee id')
    out = os.path.join(site, 'money-trail', 'israel.js')
    with open(out, 'w', encoding='utf-8') as f:
        f.write('// Israel tracker (D315). Built by tools/money-trail/build_israel.py from tools/money-trail/israel.json. Do not edit by hand.\n')
        f.write('window.TW_ISRAEL=' + json.dumps(d, ensure_ascii=False, separators=(',', ':')) + ';\n')
    print('wrote', out, len(d['aid']), 'aid lines,', len(d['sales']), 'sales,', len(d['votes']), 'votes, lives total', total)


if __name__ == '__main__':
    main()
