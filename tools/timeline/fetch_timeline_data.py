#!/usr/bin/env python3
"""Fetch the official files the date timeline needs. Stdlib only. Run on a home computer
(the cloud cannot reach these hosts).

Writes into the folder this script sits in:
  HSall_rollcalls.csv   every House and Senate roll call vote since 1789 (Voteview, UCLA)
  bills-<congress>.json one row per bill or joint resolution (H.R., S., H.J.Res., S.J.Res.) from the
                        official BILLSTATUS bulk files on govinfo.gov, 113th Congress (2013) to now:
                        number, introduced date, title, sponsor, public law number and the date it became law,
                        CBO cost estimate links.
  SHA256SUMS.txt
Each download goes to a temporary file that is removed after it is read. Nothing else is touched.
Usage: python fetch_timeline_data.py            (all)
       python fetch_timeline_data.py votes      (roll calls only)
       python fetch_timeline_data.py bills 119  (one Congress of bills)
"""
import hashlib, json, os, sys, tempfile, time, urllib.request, zipfile
import xml.etree.ElementTree as ET

HERE = os.path.dirname(os.path.abspath(__file__))
UA = {'User-Agent': 'the-way-timeline-builder/1.0 (civic research)'}
VOTEVIEW = 'https://voteview.com/static/data/out/rollcalls/HSall_rollcalls.csv'
BILLSTATUS = 'https://www.govinfo.gov/bulkdata/BILLSTATUS/{c}/{t}/BILLSTATUS-{c}-{t}.zip'
TYPES = ['hr', 's', 'hjres', 'sjres']
CONGRESSES = list(range(113, 120))


def get(url, dest):
    for attempt in range(4):
        try:
            req = urllib.request.Request(url, headers=UA)
            with urllib.request.urlopen(req, timeout=120) as r, open(dest, 'wb') as f:
                while True:
                    b = r.read(1 << 20)
                    if not b:
                        break
                    f.write(b)
            return True
        except Exception as ex:  # retry slowly, then give up on this file
            print('  retry', attempt + 1, url, ex)
            time.sleep(10 * (attempt + 1))
    return False


def txt(el, path):
    x = el.find(path)
    return (x.text or '').strip() if x is not None and x.text else ''


def bill_row(root):
    b = root.find('bill')
    if b is None:
        return None
    typ = (txt(b, 'type') or txt(b, 'billType')).lower()
    num = txt(b, 'number') or txt(b, 'billNumber')
    row = {'t': typ, 'n': int(num) if num.isdigit() else num, 'intro': txt(b, 'introducedDate'), 'title': txt(b, 'title')}
    for it in b.findall('titles/item'):
        if txt(it, 'titleType').startswith('Short Title(s) as Enacted'):
            row['short'] = txt(it, 'title')
            break
    sp = b.find('sponsors/item')
    if sp is not None:
        row['sp'] = txt(sp, 'fullName')
    laws = [txt(it, 'number') for it in b.findall('laws/item') if txt(it, 'type').lower().startswith('public')]
    if laws:
        row['law'] = laws[0]
        for a in b.findall('actions/item'):
            t = txt(a, 'text')
            if t.startswith('Became Public Law'):
                row['lawdate'] = txt(a, 'actionDate')
                break
        if 'lawdate' not in row:
            for a in b.findall('actions/item'):
                if txt(a, 'text').startswith('Signed by President'):
                    row['lawdate'] = txt(a, 'actionDate')
                    break
    cbo = [txt(it, 'url') for it in b.findall('cboCostEstimates/item') if txt(it, 'url')]
    if cbo:
        row['cbo'] = sorted(set(cbo))[:3]
    la = b.find('latestAction')
    if la is not None:
        row['last'] = [txt(la, 'actionDate'), txt(la, 'text')[:200]]
    return row


def bills(c):
    rows, missing = [], []
    for t in TYPES:
        fd, tmp = tempfile.mkstemp(suffix='.zip')
        os.close(fd)
        try:
            url = BILLSTATUS.format(c=c, t=t)
            print('download', url)
            if not get(url, tmp):
                missing.append(url)
                continue
            with zipfile.ZipFile(tmp) as z:
                for name in z.namelist():
                    if not name.endswith('.xml'):
                        continue
                    try:
                        r = bill_row(ET.fromstring(z.read(name)))
                    except ET.ParseError:
                        missing.append(name)
                        continue
                    if r:
                        rows.append(r)
        finally:
            os.remove(tmp)
    out = os.path.join(HERE, 'bills-%d.json' % c)
    with open(out, 'w', encoding='utf-8') as f:
        json.dump({'congress': c, 'fetched': time.strftime('%Y-%m-%d'), 'source': 'govinfo.gov BILLSTATUS bulk data',
                   'missing': missing, 'bills': rows}, f, ensure_ascii=False, separators=(',', ':'))
    print('wrote', out, len(rows), 'bills,', sum(1 for r in rows if 'law' in r), 'laws, missing', len(missing))


def sums():
    with open(os.path.join(HERE, 'SHA256SUMS.txt'), 'w') as f:
        for n in sorted(os.listdir(HERE)):
            if n.endswith(('.csv', '.json')):
                h = hashlib.sha256(open(os.path.join(HERE, n), 'rb').read()).hexdigest()
                f.write('%s  %s\n' % (h, n))


if __name__ == '__main__':
    what = sys.argv[1] if len(sys.argv) > 1 else 'all'
    if what in ('all', 'votes'):
        print('download', VOTEVIEW)
        ok = get(VOTEVIEW, os.path.join(HERE, 'HSall_rollcalls.csv'))
        print('votes', 'ok' if ok else 'FAILED')
    if what in ('all', 'bills'):
        for c in ([int(sys.argv[2])] if len(sys.argv) > 2 else CONGRESSES):
            bills(c)
    sums()
