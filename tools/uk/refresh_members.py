#!/usr/bin/env python3
"""Write site/uk/data/members.json: who holds each UK, Scottish, Welsh and Northern Ireland seat today.

  python3 tools/uk/refresh_members.py [--people people.json] [--out FILE] [--force]

Reads mySociety's public parlparse list (no key needed) and the seats in site/uk/data/shapes.json. Standard library only.
It stops without writing if the answer looks wrong: a seat with two members, more than 8 empty seats in the House of
Commons, or more than 15 changed MPs since the last file (use --force after a general election).
"""
import argparse, datetime, json, os, re, sys, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SOURCE = 'https://raw.githubusercontent.com/mysociety/parlparse/master/members/people.json'
PARTY = {
    'labour': 'Lab', 'labourco-operative': 'Lab', 'conservative': 'Con', 'liberal-democrat': 'LD', 'reform': 'Ref',
    'scottish-national-party': 'SNP', 'sinn-fein': 'SF', 'green': 'Grn', 'plaid-cymru': 'PC', 'dup': 'DUP',
    'social-democratic-and-labour-party': 'SDLP', 'alliance': 'APNI', 'uup': 'UUP', 'traditional-unionist-voice': 'TUV',
    'your-party': 'YP', 'restore-britain': 'RB', 'speaker': 'Spk', 'independent': 'Ind',
    'people-before-profit-alliance': 'PBP', 'presiding-officer': 'PO',
}
# parlparse can be slow to follow an MP who changes party. These six were set from Parliament's own list on
# 26 December 2026. Each one applies only while parlparse still shows the same person with the same old party.
CORRECTIONS = {
    'uk.org.publicwhip/person/26579': ('Ind', 'Con'),   # Central Suffolk and North Ipswich
    'uk.org.publicwhip/person/24767': ('Ind', 'Lab'),   # Kingston upon Hull East
    'uk.org.publicwhip/person/26532': ('Ind', 'LD'),    # Tewkesbury
    'uk.org.publicwhip/person/26482': ('Ind', 'Lab'),   # Camborne and Redruth
    'uk.org.publicwhip/person/10133': ('Ind', 'YP'),    # Islington North
    'uk.org.publicwhip/person/25909': ('YP', 'Ind'),    # Coventry South
}


def stop(message):
    sys.exit('Stopped, nothing written: ' + message)


def key(name):
    return re.sub(r'\W', '', name.lower())


def load(path):
    with open(path, encoding='utf-8') as f:
        return json.load(f)


def current(people):
    """{house: {'gss': {code: [[name, party]]}, 'name': {seat name: [[name, party]]}}} for members with no end date."""
    names = {}
    for person in people['persons']:
        for n in person.get('other_names', []):
            if n.get('note') == 'Main' and not n.get('end_date'):
                names[person['id']] = n.get('name') or (n.get('given_name', '') + ' ' + (n.get('family_name') or n.get('lordname', ''))).strip()
    posts = {p['id']: p for p in people['posts']}
    houses = {}
    for m in people['memberships']:
        if 'post_id' not in m or m.get('end_date'):
            continue
        post = posts[m['post_id']]
        slug = m.get('on_behalf_of_id')
        party = PARTY.get(slug)
        if not party:
            print('Unknown party, shown as "Other party":', slug)
            party = 'Oth'
        old, new = CORRECTIONS.get(m['person_id'], (None, None))
        if party == old and post['organization_id'] == 'house-of-commons':
            party = new
        house = houses.setdefault(post['organization_id'], {'gss': {}, 'name': {}})
        row = [names[m['person_id']], party]
        for i in post.get('identifiers', []):
            if i['scheme'] == 'gss':
                house['gss'].setdefault(i['identifier'], []).append(row)
        house['name'].setdefault(key(post['area']['name']), []).append(row)
    return houses


def find(house, name, gss=None):
    return house['name'].get(key(name)) or (house['gss'].get(gss) if gss else None) or []


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--people', help='a people.json already downloaded')
    ap.add_argument('--shapes', default=os.path.join(ROOT, 'site/uk/data/shapes.json'))
    ap.add_argument('--out', default=os.path.join(ROOT, 'site/uk/data/members.json'))
    ap.add_argument('--force', action='store_true', help='accept any number of changed MPs')
    a = ap.parse_args()

    shapes = load(a.shapes)
    if a.people:
        people = load(a.people)
    else:
        with urllib.request.urlopen(SOURCE, timeout=120) as r:
            people = json.load(r)
    houses = current(people)
    commons, holyrood = houses['house-of-commons'], houses['scottish-parliament']
    senedd, stormont = houses['welsh-parliament'], houses['northern-ireland-assembly']

    mps, empty = {}, []
    for seat in shapes['seats']:
        found = find(commons, seat[1], seat[9])
        if len(found) > 1:
            stop('two current MPs for ' + seat[1])
        if found:
            mps[seat[0]] = found[0]
        else:
            empty.append(seat[1])
    if len(empty) > 8:
        stop('%d seats have no MP' % len(empty))

    areas = {x[0]: find(holyrood if x[2] == 'S' else senedd, x[1], x[5]) for x in shapes['areas']}
    held = {n: sum(len(areas[x[0]]) for x in shapes['areas'] if x[2] == n) for n in 'SW'}
    regions = {n: find(holyrood, n) for n in sorted({x[3] for x in shapes['areas'] if x[2] == 'S'})}
    assembly = {}
    posts = {p['id']: p for p in people['posts']}
    for m in people['memberships']:
        if 'post_id' in m and not m.get('end_date') and posts[m['post_id']]['organization_id'] == 'northern-ireland-assembly':
            n = posts[m['post_id']]['area']['name']
            assembly[n] = find(stormont, n)
    counts = (held['S'] + sum(map(len, regions.values())), held['W'], sum(map(len, assembly.values())))
    for label, got, full in zip(('Scottish Parliament', 'Senedd', 'Northern Ireland Assembly'), counts, (129, 96, 90)):
        if not full - 6 <= got <= full:
            stop('%s has %d members, expected about %d' % (label, got, full))

    changed = []
    if os.path.exists(a.out):
        before = load(a.out)
        changed = [c for c in set(mps) | set(before['mps']) if mps.get(c) != before['mps'].get(c)]
        if len(changed) > 15 and not a.force:
            stop('%d MPs changed since the last file. Check by hand, then use --force' % len(changed))
    out = {'read': datetime.date.today().isoformat(), 'mps': mps, 'areas': areas, 'regions': regions, 'assembly': assembly}
    with open(a.out, 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, separators=(',', ':'), sort_keys=True)
        f.write('\n')
    print('%d MPs, %d MSPs, %d MSs, %d MLAs. Changed MPs: %d. Empty seats: %s' % ((len(mps),) + counts + (len(changed), ', '.join(empty) or 'none')))


if __name__ == '__main__':
    main()
