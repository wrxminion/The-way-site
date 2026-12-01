#!/usr/bin/env python3
"""D303 (Nov 2026): Promises vs votes tracker data.

Reads tools/money-trail/promises.json (hand-checked: what a member said before a vote, on an official page, a second
source, and the roll call) and writes site/money-trail/promises.js (window.TW_PROMISES).
Every Senate vote that is also on the site's tracked list (tools/contact-senator/rollcalls.txt, copied from senate.gov)
is checked against that file, and the build stops if a vote in promises.json does not match.
Usage (from the repo root): python3 tools/money-trail/build_promises.py
"""
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC = os.path.join(ROOT, 'tools', 'money-trail', 'promises.json')
ROLLS = os.path.join(ROOT, 'tools', 'contact-senator', 'rollcalls.txt')
OUT = os.path.join(ROOT, 'site', 'money-trail', 'promises.js')
LAST = {'Luján': 'Lujan', 'Catherine Cortez Masto': 'Cortez Masto', 'Lisa Blunt Rochester': 'Blunt Rochester'}


def rollcalls():
    """{roll: {'Last-ST': 'Yea'|'Nay'|'Not Voting'}} for the 2025 (first session) rolls in rollcalls.txt."""
    out, cur = {}, None
    for line in open(ROLLS, encoding='utf-8'):
        line = line.rstrip('\n')
        m = re.match(r'ROLL (\d+)$', line)
        if m:
            cur = int(m.group(1))
            continue
        m = re.match(r'DATE .*?(\d{4})', line)
        if m and cur is not None:
            if m.group(1) == '2025':
                out[cur] = {}
            else:
                cur = None
            continue
        m = re.match(r'(Yea|Nay|Not Voting): (.*)$', line)
        if m and cur is not None:
            for n in m.group(2).split(', '):
                out[cur][n.strip()] = m.group(1)
    return out


def last_name(full):
    for k, v in LAST.items():
        if k in full:
            return v
    return full.split()[-1]


def main():
    d = json.load(open(SRC, encoding='utf-8'))
    rc = rollcalls()
    checked = 0
    for e in d['entries']:
        people = {m[0]: m for m in e['members']}
        for vk, votes in e['votes'].items():
            v = d['votes'][vk]
            for bio, how in votes.items():
                if bio not in people:
                    sys.exit('%s: %s votes but is not a member of the entry' % (e['id'], bio))
                if v['chamber'] == 'Senate' and v['roll'] in rc:
                    key = last_name(people[bio][1]) + '-' + people[bio][3]
                    got = rc[v['roll']].get(key)
                    if got != how:
                        sys.exit('%s: roll %s says %s voted %s, promises.json says %s' % (e['id'], v['roll'], key, got, how))
                    checked += 1
        for s in e['said'] + e['after']:
            if not s['url'].startswith('https://'):
                sys.exit('%s: bad link %s' % (e['id'], s['url']))
        if len(e['said']) < 2:
            sys.exit('%s: what the member said needs two sources' % e['id'])
        e['own'] = any(s['primary'] for s in e['said'])
    members = {m[0] for e in d['entries'] for m in e['members']}
    tally = {k: sum(1 for e in d['entries'] if e['outcome'] == k) for k in ('kept', 'changed', 'differed')}
    party = {}
    for e in d['entries']:
        p = e['members'][0][2]
        party[p] = party.get(p, 0) + 1
    d['meta'] = {'built': d.pop('built'), 'entries': len(d['entries']), 'members': len(members), 'outcomes': tally, 'party': party,
                 'checked_votes': checked, 'sources': [
                     ['Senate roll call votes (senate.gov)', 'https://www.senate.gov/legislative/votes_new.htm'],
                     ['House roll call votes (clerk.house.gov)', 'https://clerk.house.gov/Votes'],
                     ['Congressional Record (govinfo.gov)', 'https://www.govinfo.gov/app/collection/crec']]}
    d.pop('note', None)
    s = json.dumps(d, ensure_ascii=False, separators=(',', ':'))
    with open(OUT, 'w', encoding='utf-8') as f:
        f.write('// Promises vs votes (D303, Nov 2026). Built by tools/money-trail/build_promises.py from tools/money-trail/promises.json.\n'
                '// Do not edit by hand: change promises.json and run the build again.\n'
                'window.TW_PROMISES=' + s + ';\n')
    print(len(d['entries']), 'entries,', len(members), 'members,', checked, 'Senate votes checked against rollcalls.txt,', tally, party)


if __name__ == '__main__':
    main()
