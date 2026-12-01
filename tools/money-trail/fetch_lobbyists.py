"""Lobbyist search: every lobbyist named in a 2025-2026 federal lobbying report (LD-2) or registration (LD-1), with the
firms that list them and the clients they lobby for. Writes tools/money-trail/lobbyists_fed_export.json, which
build_lobbyists.py turns into site/money-trail/lobbyists.js (with the state lists from the states/ files).

Sources (free bulk files, no key and no sign-in): the same House Clerk ZIPs fetch_lobbying.py and fetch_revolving.py read.

Run on a home computer (the cloud and Bender's device shell cannot reach house.gov):
    python fetch_lobbyists.py OUT_DIR       uses the ZIPs in OUT_DIR (downloads any that are missing)

Counting rule, the same for everyone (the same as the Revolving door tracker):
  - Lobbyists are matched by name as filed ("Jane Doe" in two reports is one person). Two people with the same name
    are counted once; a person filed under two spellings is counted twice.
  - Firms and clients are counted per report or registration that lists the lobbyist.
  - "Last listed" is the latest year and quarter of a report that lists the lobbyist (a registration alone gives none).
  - A past government job ("covered position") is only flagged here; the Revolving door tracker shows the text.
The export first published (Nov 30, 2026) was made with these same steps in a browser on one of Frank's computers, from the
same ZIPs, because the cloud cannot reach house.gov.
"""
import collections, json, os, re, sys, urllib.request, zipfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fetch_lobbying as FL
import fetch_revolving as FR

COLS = ['nm', 'f', 'fn', 'c', 'cn', 'r', 'g', 'y', 'j']
# Stray marks some filers type after a name ("Jane Doe --None", "Jane Doe :", "Jane Doe `") are taken off.
def clean(nm):
    nm = re.sub(r'(\s*(--|[:;,\-\u2013])\s*(none|n/?a)?\s*)+$', '', nm, flags=re.I)
    nm = re.sub(r'\s+\.$', '', re.sub(r'[\s`\\]+$', '', re.sub(r'\s+', ' ', nm).strip()))
    return nm.strip()


def everyone(best, C, regs):
    P = {}
    def add(nm, cp, firm, client, reg, yq):
        nm = clean(nm)
        if not nm: return
        k = nm.upper()
        p = P.setdefault(k, {'nm': nm, 'job': False, 'firms': collections.Counter(), 'clients': collections.Counter(), 'reps': 0, 'regs': 0, 'y': ''})
        if cp and not FR.NOT_A_JOB.match(cp.strip()): p['job'] = True
        if firm: p['firms'][firm] += 1
        if client: p['clients'][client] += 1
        if reg: p['regs'] += 1
        else: p['reps'] += 1
        if yq > p['y']: p['y'] = yq
    for r, _, y, q in best.values():
        key = FL.norm_client(r[5])[0]
        for nm, cp, _new in r[15]: add(nm, cp, r[4], key, False, y + ' Q' + q)
    for g in regs:
        key = FL.norm_client(g[3])[0]
        for nm, cp in g[4]: add(nm, cp, g[2], key, True, '')
    name = lambda k: C[k]['name'] if k in C else k
    people = [{'nm': p['nm'], 'f': [f for f, _ in p['firms'].most_common(3)], 'fn': len(p['firms']), 'c': [name(k) for k, _ in p['clients'].most_common(4)],
               'cn': len(p['clients']), 'r': p['reps'], 'g': p['regs'], 'y': p['y'], 'j': 1 if p['job'] else 0} for p in P.values()]
    last = lambda s: (re.sub(r'\([^)]*\)', ' ', s).split() or [''])[-1].upper()
    people.sort(key=lambda r: (last(r['nm']), r['nm'].upper()))
    return {'tot': {'lobbyists': len(people), 'job': sum(p['j'] for p in people), 'reports': len(best), 'regs': len(regs)}, 'cols': COLS,
            'people': [[p[k] for k in COLS] for p in people]}


if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True); recs, regs = [], []
    for f in FL.FILES + FR.REG_FILES:
        p = os.path.join(out, f)
        if not os.path.exists(p):
            print('download', f); urllib.request.urlretrieve(FL.BASE + f, p)
        with zipfile.ZipFile(p) as z:
            for n in z.namelist():
                x = z.read(n).decode('utf-8', 'replace')
                (regs.append(FR.parse_reg(n, x)) if f in FR.REG_FILES else recs.append(FL.parse(n, x)))
    best, C, F, B, I, LOB = FL.aggregate(recs)
    X = everyone(best, C, regs)
    dst = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'lobbyists_fed_export.json')
    json.dump(X, open(dst, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print('wrote', dst, X['tot'])
