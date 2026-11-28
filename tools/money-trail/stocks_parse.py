"""Read the table in a House periodic transaction report (PTR) from its text pieces [x, y, text] and ['P'] page marks, as made by
fetch_stocks.js in a browser tab. Columns are found from each report's own table header. Standard library only."""
import re, datetime

def lines_of(toks):
    page, L = 0, {}
    for t in toks:
        if len(t) == 1: page += 1; continue
        x, y, s = t
        L.setdefault((page, y), []).append((x, s))
    return [(k, sorted(v)) for k, v in sorted(L.items())]

def join(ts): return re.sub(r'\s+', ' ', ''.join(s for _, s in ts)).strip()
DATE = re.compile(r'^\d\d/\d\d/\d{4}$')
LABEL = {'FS': 'status', 'SO': 'sub', 'D': 'desc', 'C': 'comment', 'L': 'loc'}

def d(s):
    try: return datetime.datetime.strptime(s, '%m/%d/%Y').date().isoformat()
    except Exception: return ''

HDR = [('own', 'O', 'w'), ('asset', 'A', 'sse'), ('type', 'T', 'ran'), ('date', 'D', 'at'), ('notif', 'N', 'o'), ('amt', 'A', 'mo'), ('cap', 'Cap', None)]
def header(ts):
    """column x positions from a table header line (its words are split into letters), or None"""
    pos = {}
    for i, (x, s) in enumerate(ts):
        nxt = ts[i + 1][1] if i + 1 < len(ts) else ''
        for k, a, b in HDR:
            if k not in pos and s == a and (b is None or nxt.startswith(b)): pos[k] = x
    return pos if len(pos) >= 6 and 'asset' in pos and 'date' in pos else None

def parse(toks):
    lines = lines_of(toks)
    head = {}
    cols, skip = None, set()
    for (pg, y), ts in lines:
        h = header(ts)
        if h:
            cols = cols or h
            for (pg2, y2), _ in lines:
                if pg2 == pg and y <= y2 <= y + 35: skip.add((pg2, y2))
    C = cols or {'own': 58, 'asset': 111, 'type': 321, 'date': 407, 'notif': 480, 'amt': 566, 'cap': 671}
    C.setdefault('cap', C['amt'] + 105); C.setdefault('own', C['asset'] - 50)
    b_asset, b_type, b_date, b_notif, b_amt, b_cap = C['asset'] - 6, C['type'] - 6, C['date'] - 6, C['notif'] - 6, C['amt'] - 6, C['cap'] - 6
    lines = [l for l in lines if l[0] not in skip]
    for (pg, y), ts in lines:
        t = join(ts)
        for k in ('Name', 'Status', 'State/District'):
            if t.startswith(k + ':') and k not in head: head[k] = t[len(k) + 1:].strip()
    starts = [i for i, ((pg, y), ts) in enumerate(lines) if any(b_date <= x < b_notif and DATE.match(s.strip()) for x, s in ts)]
    out = []
    for n, i in enumerate(starts):
        end = starts[n + 1] if n + 1 < len(starts) else len(lines)
        block = lines[i:end]
        r = {'owner': '', 'asset': [], 'type': '', 'date': '', 'notified': '', 'amount': [], 'status': '', 'sub': '', 'desc': '', 'comment': ''}
        infields = False
        for j, ((pg, y), ts) in enumerate(block):
            t = join(ts)
            if t.startswith('*') or t.startswith('I CERTIFY') or t.startswith('Digitally Signed') or 'asset type abbreviations' in t: break
            lab = None
            if ts and b_asset - 4 <= ts[0][0] <= b_asset + 14 and ':' in t[:12]:
                key = re.sub(r'[^A-Z]', '', t.split(':', 1)[0])
                if key in LABEL: lab = LABEL[key]
            if lab:
                infields = True
                if lab in r: r[lab] = (r[lab] + ' ' + t.split(':', 1)[1].strip()).strip()
                last = lab; continue
            if infields:
                # continuation of a long description or comment
                if ts and ts[0][0] >= b_asset and last in ('desc', 'comment', 'sub'): r[last] += ' ' + t
                continue
            if j == 0: r['owner'] = join([z for z in ts if z[0] < b_asset])
            r['asset'].append(join([z for z in ts if b_asset <= z[0] < b_type]))
            ty = join([z for z in ts if b_type <= z[0] < b_date])
            if ty: r['type'] = (r['type'] + ' ' + ty).strip()
            if j == 0:
                r['date'] = join([z for z in ts if b_date <= z[0] < b_notif]); r['notified'] = join([z for z in ts if b_notif <= z[0] < b_amt])
            am = join([z for z in ts if b_amt <= z[0] < b_cap])
            if am: r['amount'].append(am)
        r['asset'] = re.sub(r'\s+', ' ', ' '.join(a for a in r['asset'] if a)).strip()
        r['amount'] = re.sub(r'\s+', ' ', ' '.join(r['amount'])).replace('- $', '- $').strip()
        r['date'], r['notified'] = d(r['date']), d(r['notified'])
        m = re.search(r'\(([A-Z][A-Z0-9.\-/]{0,7})\)\s*\[([A-Z]{2})\]', r['asset']) or re.search(r'\[([A-Z]{2})\]', r['asset'])
        r['ticker'] = m.group(1) if m and m.re.groups == 2 else ''
        r['kind'] = m.group(m.re.groups) if m else ''
        out.append(r)
    return head, out

AMT = {'$1,001 - $15,000': (1001, 15000), '$15,001 - $50,000': (15001, 50000), '$50,001 - $100,000': (50001, 100000), '$100,001 - $250,000': (100001, 250000),
       '$250,001 - $500,000': (250001, 500000), '$500,001 - $1,000,000': (500001, 1000000), '$1,000,001 - $5,000,000': (1000001, 5000000),
       '$5,000,001 - $25,000,000': (5000001, 25000000), '$25,000,001 - $50,000,000': (25000001, 50000000), 'Over $50,000,000': (50000001, None),
       'Spouse/DC Over $1,000,000': (1000001, None), '$1,000,000 +': (1000001, None)}
