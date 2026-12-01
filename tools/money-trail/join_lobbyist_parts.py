"""Lobbyist search (D305): join the state lobbyist list parts into tools/money-trail/lobbyists_states/XX.json.
The parts (lobbyists-xx-partN.json, each under 60 KB) are fetched on a home computer from each state's public data:
    WA  data.wa.gov xhn7-64im (lobbyist employment registrations) and bp5b-jrti (lobbyist agents), 2025 and 2026
    CO  data.colorado.gov vp65-spyn (professional lobbyist clients) and yk7f-aegj (lobbyist directory), FY2024-25 to FY2026-27
    OK  guardian.ok.gov lobbyist search and each lobbyist's record page (Lobbyist Principals)
    AR  ethics-disclosures.sos.arkansas.gov public lobbyist and client lists
Each part: {"st", "name", "agency", "page", "link", "years", "fetched", "download", "notes", "rows": [[name, [clients], status, type, id]]}.
Run:  python3 -I tools/money-trail/join_lobbyist_parts.py PARTS_DIR
Washington lists a firm and the people who lobby for it separately ("agents"). Each agent gets a row of their own with the
firm's employers, so a search for the person's name finds them; the record link goes to the firm's page.
"""
import collections, glob, json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'lobbyists_states')
KEEP = ('st', 'name', 'agency', 'page', 'link', 'years', 'fetched', 'download')
src = sys.argv[1]
parts = collections.defaultdict(list)
for f in sorted(glob.glob(os.path.join(src, 'lobbyists-*-part*.json'))):
    X = json.load(open(f, encoding='utf-8')); parts[X['st']].append(X)
plain = lambda s: re.sub(r'[^a-z0-9]+', ' ', str(s).lower()).strip()
for st, xs in parts.items():
    if st.endswith('-agents'): continue
    head = {k: xs[0].get(k, '') for k in KEEP}
    rows = [r for x in xs for r in x['rows']]
    tot = xs[0].get('row_count_total')
    assert tot is None or tot == len(rows), (st, tot, len(rows))
    if st == 'WA' and parts.get('WA-agents'):
        by = {}
        for r in rows: by.setdefault(r[4].split('-')[0], r)
        added = 0
        for x in parts['WA-agents']:
            for nm, firm, fid, yrs in x['rows']:
                f = by.get(str(fid))
                if not f or plain(nm) == plain(f[0]): continue
                rows.append([nm, f[1], 'Lobbies for ' + f[0] + ' (' + yrs + ')', 'Works under a registered lobbyist or firm', f[4]]); added += 1
        print('WA agents added', added)
    head['who'], head['whos'] = {'WA': ('Employer', 'Employers'), 'OK': ('Principal', 'Principals')}.get(st, ('Client', 'Clients'))
    head['note'] = {'WA': 'A firm and the people who lobby for it are listed apart. A person who lobbies for a firm is shown with the firm\'s employers.',
                    'CO': 'Fiscal years run July to June. A firm and its own lobbyists can both be listed.',
                    'AR': 'Status is shown for each year. A firm\'s record link may open its page on the individual lobbyist tab.',
                    'NY': 'The list names lobbying firms and organizations with their clients, and the people on each filing. A person is shown with the firm or organization they lobby for.',
                    'MI': 'Names only: the list does not say which clients each one lobbies for. In Michigan a "Lobbyist" is the organization that pays, and a "Lobbyist Agent" is the person or firm who lobbies.',
                    'NM': 'Names only: the list gives how many clients each lobbyist has, not their names.',
                    'GA': '2026 registrations only. The older records site gave an error for 2025.',
                    'IL': 'A person who lobbies only for one organization is shown with that organization\'s clients, up to 10.'}.get(st, '')
    if '{guid}' in head['link']:  # Arkansas: the id is "entityID|guid" and the record link takes the guid
        head['link'] = head['link'].replace('{guid}', '{id}')
        rows = [r[:4] + [str(r[4]).split('|')[-1]] for r in rows]
    head['rows'] = rows
    json.dump(head, open(os.path.join(OUT, st + '.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print(st, len(rows), 'rows')
