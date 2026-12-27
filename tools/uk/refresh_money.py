#!/usr/bin/env python3
"""Write the two money files behind /uk/#money.

  python3 tools/uk/refresh_money.py mps     [--register DIR] [--people people.json] [--out FILE]
  python3 tools/uk/refresh_money.py parties [--csv donations.csv] [--out FILE]

mps      site/uk/data/money-mps.json      donations, gifts and trips that MPs reported in the last 12 months.
         From Parliament's Register of Members' Financial Interests, as the official CSV files that mySociety keeps in
         github.com/mysociety/parl_register_interests. Without --register it clones only the newest set of files.
parties  site/uk/data/money-parties.json  donations accepted by political parties since 2001, added up by donor.
         From the Electoral Commission's donations file.

Standard library only, no key needed. Each command stops without writing if the answer looks wrong.
Street addresses and postcodes are in both sources. They are never copied.
"""
import argparse, collections, csv, datetime, io, json, os, re, subprocess, sys, tempfile, unicodedata, urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from refresh_members import ROOT, SOURCE, current, find, key as seat_key, load, stop

REGISTER = 'https://github.com/mysociety/parl_register_interests'
FILES = 'data/raw/external/official_data/'
COMMISSION = 'https://search.electoralcommission.org.uk/api/csv/Donations?start=0&rows=10&query=&sort=AcceptedDate&order=desc&date=Accepted&from=2001-01-01&to='
SMALL = 25000  # a donor who gave less than this since 2001, and nothing since the last election, is counted but not listed
ELECTION = '2024-07-05'  # the day after the last general election. Change it after the next one.

KIND = {'individual': 'I', 'company': 'C', 'trade union': 'U', 'unincorporated association': 'A', 'limited liability partnership': 'L',
        'trust': 'T', 'friendly society': 'F', 'building society': 'F', 'registered political party': 'R', 'registered party': 'R',
        'public fund': 'P'}
# The same donor under other names. Add a line only when it is certain to be one body or one person.
SAME = {alias: name for name, aliases in {
    'unite the union': ['unite', 'unite amicus', 'unite amicus section', 'unite tgwu section', 'unite transport and general workers union', 'unite transport and general workers union section'],
    'unison': ['unison the public service union', 'unison the public service'],
    'gmb': ['gmb union', 'gmb trade union'],
    'union of shop distributive and allied workers': ['usdaw'],
    'national union of rail maritime and transport workers': ['rmt', 'rail maritime and transport union', 'rail maritime transport'],
    'communication workers union': ['cwu', 'communication workers union cwu', 'communications workers union', 'comunication workers union'],
    'fire brigades union': ['fbu'],
    'community': ['community union', 'communtiy'],
    'associated society of locomotive engineers and firemen': ['aslef'],
    'transport salaried staffs association': ['tssa', 'transport and salaried staff association', 'transport and salaried staffs association', 'transport salaried staff association'],
    'transport and general workers union': ['tgwu'],
    'graphical paper and media union': ['gpmu'],
    'manufacturing science finance': ['msf'],
    'union of construction allied trades and technicians': ['ucatt', 'union of construction and allied trades and technicians'],
    'broadcasting entertainment cinematograph and theatre union': ['bectu', 'broadcasting entertainment cinema and theatre union'],
    'public and commercial services union': ['pcs'],
    # one man, gave to the Conservatives before Reform UK: https://en.wikipedia.org/wiki/Christopher_Harborne
    'christopher harborne': ['christopher charles sherriff harborne', 'christopher c s harborne', 'christopher c harborne'],
}.items() for alias in aliases}
# Electoral Commission party names -> the codes that uk.js and uk.css use for names and colours.
PARTY = [('labour party', 'Lab'), ('conservative and unionist', 'Con'), ('liberal democrats', 'LD'), ('reform uk', 'Ref'), ('scottish national party', 'SNP'),
         ('sinn fein', 'SF'), ('green party', 'Grn'), ('scottish green', 'Grn'), ('democratic unionist', 'DUP'), ('plaid cymru', 'PC'), ('sdlp', 'SDLP'),
         ('alliance alliance party', 'APNI'), ('ulster unionist', 'UUP'), ('traditional unionist', 'TUV'), ('your party', 'YP'), ('restore britain', 'RB'),
         ('people before profit', 'PBP')]
TITLES = r'(?:the )?(?:rt hon|right hon|mr|mrs|ms|miss|dr|prof|professor|sir|dame|rev|cllr)\b\.? *'


def plain(s):
    return unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode().lower()


def donor_key(name):
    """One key for the same name spelled with or without a title, brackets at the end, or Ltd for Limited."""
    n = plain(name).replace('&', ' and ')
    short = re.sub(r'\s*\([^()]*\)\s*$', '', n)
    n = short if len(short.split()) > 1 else n
    n = re.sub(r"[.'’]", '', n)
    n = re.sub(r'[^a-z0-9]+', ' ', n).strip()
    bare = re.sub('^(?:' + TITLES + ')+', '', n)
    n = bare if len(bare.split()) > 1 else n
    n = re.sub(r'^the ', '', n)
    n = re.sub(r' sponsorship$', '', n)
    n = re.sub(r'\bltd\b', 'limited', n)
    n = re.sub(r'\bpublic limited company\b', 'plc', n)
    return SAME.get(n, n) or plain(name).strip()


def same_person(names):
    """True when a list of name keys differ only in their middle names, and no middle name or initial disagrees:
    'ben delo' and 'ben peter delo', or 'andrew e law' and 'andrew edward law'. 'david r harding' and 'david w harding' do not match."""
    middles = [n.split()[2 if n.startswith(('lord ', 'baroness ')) else 1:-1] for n in names]
    longest = max(middles, key=lambda m: (len(m), sum(map(len, m))))
    return all(all(a.startswith(b) or b.startswith(a) for a, b in zip(longest, m)) for m in middles)


def company_number(s):
    s = re.sub(r'[^A-Z0-9]', '', (s or '').upper())
    if s.isdigit() and 5 <= len(s) <= 8 and int(s):
        s = s.zfill(8)
    return s if re.fullmatch(r'[A-Z]{0,2}\d{6,8}', s) and len(s) == 8 else ''


class Donors:
    """Give each donor one row. Two spellings join when the key is the same, or when the company number is the same and
    the names share a word of four or more letters (a mistyped company number must not join strangers)."""

    def __init__(self):
        self.names, self.kinds, self.number, self.alias = {}, {}, {}, {}

    def add(self, name, kind, number=''):
        k = donor_key(name)
        k = self.alias.get(k, k)
        if number:
            other = self.number.setdefault(number, k)
            if other != k and k not in self.names and {w for w in k.split() if len(w) > 3} & {w for w in other.split() if len(w) > 3} - {'limited', 'group', 'holdings', 'services'}:
                self.alias[k] = other
                k = other
        self.names.setdefault(k, collections.Counter())[re.sub(r'^(?:Mr|Mrs|Ms|Miss)\.? (?=\S+ \S)', '', ' '.join(name.split()))] += 1
        self.kinds.setdefault(k, collections.Counter())[kind] += 1
        return k

    def row(self, k):
        name = min(self.names[k], key=lambda n: (-self.names[k][n], n))
        kinds = self.kinds[k]
        return [name, min((x for x in kinds if x), key=lambda x: (-kinds[x], x), default='')]


def money(s):
    v = float(re.sub(r'[£,\s]', '', s or '') or 0)
    return int(v) if v == int(v) else round(v, 2)


def write(path, data):
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
        f.write('\n')
    print('Wrote %s, %d KB' % (path, os.path.getsize(path) // 1024))


def before(path):
    return load(path) if os.path.exists(path) else None


# ---------------------------------------------------------------- MPs

def newest_register(folder):
    """The newest set of official CSV files from mySociety's repository: (date, {category: rows})."""
    git = lambda *a: subprocess.run(['git', *a], check=True, capture_output=True).stdout
    git('clone', '-q', '--depth=1', '--filter=blob:none', '--no-checkout', REGISTER, folder)
    sets = git('-C', folder, 'ls-tree', '--name-only', 'HEAD', FILES).decode().split()
    last = max(s for s in sets if re.fullmatch(r'\d{6}', os.path.basename(s)))
    return os.path.basename(last), lambda c: git('-C', folder, 'show', 'HEAD:%s/PublishedInterest-Category_%s.csv' % (last, c)).decode('utf-8-sig')


def seats_by_member(people):
    """{Parliament's member number: seat code} and {seat code: name} for the members of the House of Commons today."""
    shapes = load(os.path.join(ROOT, 'site/uk/data/shapes.json'))
    code = {seat_key(s[1]): s[0] for s in shapes['seats']}
    commons = current(people)['house-of-commons']
    names = {s[0]: found[0][0] for s in shapes['seats'] for found in [find(commons, s[1], s[9])] if found}
    number = {p['id']: i['identifier'] for p in people['persons'] for i in p.get('identifiers', []) if i['scheme'] == 'datadotparl_id'}
    gss = {s[9]: s[0] for s in shapes['seats'] if len(s) > 9}
    posts = {p['id']: p for p in people['posts']}
    out = {}
    for m in people['memberships']:
        if 'post_id' not in m or m.get('end_date'):
            continue
        post = posts[m['post_id']]
        if post['organization_id'] != 'house-of-commons' or m['person_id'] not in number:
            continue
        seat = code.get(seat_key(post['area']['name'])) or next((gss[i['identifier']] for i in post.get('identifiers', []) if i['identifier'] in gss), None)
        if seat:
            out[str(number[m['person_id']])] = seat
    return out, names


def mps(a):
    if a.register:
        stamp = os.path.basename(os.path.normpath(a.register))
        read = lambda c: open(os.path.join(a.register, 'PublishedInterest-Category_%s.csv' % c), encoding='utf-8-sig').read()
        sheets = {c: list(csv.DictReader(io.StringIO(read(c)))) for c in '2345'}
    else:
        with tempfile.TemporaryDirectory() as t:
            stamp, read = newest_register(os.path.join(t, 'register'))
            sheets = {c: list(csv.DictReader(io.StringIO(read(c)))) for c in '2345'}
    if a.people:
        people = load(a.people)
    else:
        with urllib.request.urlopen(SOURCE, timeout=120) as r:
            people = json.load(r)
    seat, names = seats_by_member(people)
    if len(seat) < 640:
        stop('only %d MPs have a seat and a member number' % len(seat))
    if len(sheets['2']) < 200:
        stop('only %d donations in the register' % len(sheets['2']))

    donors, rows, left = Donors(), [], collections.Counter()

    def add(r, donor, kind, number, value, date, flags, text, where=''):
        if r['MNIS ID'] not in seat:
            left[r['Member']] += 1
            return
        text = ' '.join((text or '').split())
        rows.append((seat[r['MNIS ID']], donors.add(donor, kind, number), r['Category_code'], money(value), date or '', r['Registered'], flags,
                     text if len(text) < 181 else text[:177].rsplit(' ', 1)[0] + '...', where, int(r['ID'])))

    for c in '235':
        for r in sheets[c]:
            r['Category_code'] = c
            flags = ('L' if r.get('DonationSource', '').startswith('(a)') else '') + ('K' if r['PaymentType'] == 'In kind' else '') + ('S' if r['IsSoleBeneficiary'] == 'False' else '')
            add(r, r['DonorName'], KIND.get(r['DonorStatus'].strip().lower(), ''), company_number(r['DonorCompanyIdentifier']), r['Value'], r['ReceivedDate'], flags, r['PaymentDescription'])
    for r in sheets['4']:
        r['Category_code'] = '4'
        where = ', '.join(v for k, v in r.items() if k and k.startswith('VisitLocations_Country_') and v)
        for i in range(1, 20):
            if not r.get('Donors_Name_%d' % i):
                break
            private = r['Donors_IsPrivateIndividual_%d' % i] == 'True'
            flags = ('K' if r['Donors_PaymentType_%d' % i] == 'In kind' else '') + ('S' if r['Donors_IsSoleBeneficiary_%d' % i] == 'False' else '')
            add(r, r['Donors_Name_%d' % i], 'I' if private else '', '', r['Donors_Value_%d' % i], r['StartDate'], flags, r['Purpose'], where)

    keys = sorted({x[1] for x in rows})
    at = {k: i for i, k in enumerate(keys)}
    out = {}
    for x in sorted(rows, key=lambda x: (x[0], x[2], -x[3], x[9])):
        out.setdefault(x[0], {'name': names[x[0]], 'items': []})['items'].append([int(x[2]), at[x[1]], x[3], x[4], x[5], x[6], x[7], x[8], x[9]])
    data = {'register': '20%s-%s-%s' % (stamp[:2], stamp[2:4], stamp[4:6]), 'read': datetime.date.today().isoformat(), 'donors': [[k] + donors.row(k) for k in keys], 'mps': out}
    path = a.out or os.path.join(ROOT, 'site/uk/data/money-mps.json')
    old = before(path)
    if old and (old['register'] > data['register'] or sum(len(m['items']) for m in old['mps'].values()) > 2 * len(rows)):
        stop('the register is older or much shorter than the last one')
    if old and {**old, 'read': ''} == {**data, 'read': ''}:
        print('No change.')
        return
    write(path, data)
    total = collections.Counter()
    for x in rows:
        total[x[2]] += x[3]
    print('%d entries, %d MPs, %d donors. Support £%s, UK gifts £%s, trips £%s, gifts from abroad £%s.' % ((len(rows), len(out), len(keys)) + tuple('{:,.0f}'.format(total[c]) for c in '2345')))
    if left:
        print('Left out, no longer an MP:', ', '.join(sorted(left)))


# ---------------------------------------------------------------- parties

def iso(d):
    return '%s-%s-%s' % (d[6:], d[3:5], d[:2]) if re.fullmatch(r'\d\d/\d\d/\d{4}', d or '') else ''


def months(first, last):
    """'July to September 2026', or 'October 2025 to September 2026'."""
    f, l = (datetime.date.fromisoformat(x) for x in (first, last))
    return '%s to %s' % (f.strftime('%B' if f.year == l.year else '%B %Y'), l.strftime('%B %Y'))


def parties(a):
    if a.csv:
        with open(a.csv, encoding='utf-8-sig') as f:
            text = f.read()
    else:
        ask = urllib.request.Request(COMMISSION + datetime.date.today().isoformat(), headers={'User-Agent': 'Mozilla/5.0 (public data refresh)'})
        with urllib.request.urlopen(ask, timeout=300) as r:
            text = r.read().decode('utf-8-sig')
    rows = [r for r in csv.DictReader(io.StringIO(text)) if r['RegulatedEntityType'] == 'Political Party' and iso(r['AcceptedDate'])]
    if len(rows) < 80000:
        stop('only %d party donations in the file' % len(rows))

    # A gift counts in the quarter it was accepted. Added up this way, sponsorship included, the totals match the
    # Commission's own quarterly release. A late report can move an older quarter, which is why everything is added up again each time.
    through = datetime.date.fromisoformat(max(iso(r['AcceptedDate']) for r in rows))
    if not any(r['ReportingPeriodName'] == 'Q%d %d' % ((through.month + 2) // 3, through.year) for r in rows):
        rows = [r for r in rows if iso(r['AcceptedDate']) < '%d-%02d-01' % (through.year, (through.month - 1) // 3 * 3 + 1)]  # a weekly election report: wait for the full quarter
        through = datetime.date.fromisoformat(max(iso(r['AcceptedDate']) for r in rows))
    q = (through.month + 2) // 3
    end = datetime.date(through.year + q // 4, q * 3 % 12 + 1, 1) - datetime.timedelta(1)
    first = datetime.date(end.year, q * 3 - 2, 1).isoformat()
    year = '%d-%02d-01' % (end.year - (q < 4), q * 3 % 12 + 1)
    last = end.isoformat()
    starts = [first, year, ELECTION, '2001-01-01']
    periods = [{'name': months(first, last), 'short': 'Latest 3 months'}, {'name': months(year, last), 'short': 'Last 12 months'},
               {'name': months(ELECTION, last), 'short': 'Since the %s election' % ELECTION[:4]}, {'name': months(min(iso(r['AcceptedDate']) for r in rows), last), 'short': 'Since 2001'}]

    donors, gifts, books = Donors(), {}, {}
    for r in rows:
        when, value, kind = iso(r['AcceptedDate']), money(r['Value']), KIND.get(r['DonorStatus'].strip().lower(), 'O')
        name = re.sub(r'\s*\[De-registered.*', '', r['RegulatedEntityName']).strip()
        public = kind == 'P' or r['DonationType'] == 'Public Funds'
        book = books.setdefault(name, [[0, 0, 0, collections.Counter()] for _ in starts])
        g = None
        if not public:
            g = gifts.setdefault((donors.add(r['DonorName'], kind, company_number(r['CompanyRegistrationNumber'])), name), [0, '', [0] * len(starts)])
            g[0] += 1
            g[1] = max(g[1], when)
        for i, s in enumerate(starts):
            if when >= s:
                book[i][public] += value
                if g:
                    book[i][2] += 1
                    book[i][3][kind] += value
                    g[2][i] += value

    # One person filed with and without a middle name. Joined only inside one party, and only when nothing disagrees.
    size, people = collections.Counter(), collections.defaultdict(set)
    for (k, party), g in gifts.items():
        size[k] += g[2][3]
        w = k.split()
        titled = w[0] in ('lord', 'baroness')
        if donors.row(k)[1] == 'I' and len(w) > 1 + titled:
            people[(party, w[0], w[titled], w[-1])].add(k)
    cluster = {k: {k} for k in size}
    for group in people.values():
        if len(group) > 1 and same_person(group):
            for k in sorted(group):
                both = set().union(*(cluster[x] for x in sorted(group) if same_person(cluster[x] | cluster[k]))) | cluster[k]
                if same_person(both):
                    for x in both:
                        cluster[x] = both
    final = lambda k: max(cluster[k], key=lambda x: (size[x], x))
    merged, other = {}, collections.defaultdict(set)
    for (k, party), (n, latest, v) in gifts.items():
        f = final(k)
        if f != k:
            other[f].add(k)
        g = merged.setdefault((f, party), [0, '', [0] * len(starts)])
        g[0] += n
        g[1] = max(g[1], latest)
        g[2] = [x + y for x, y in zip(g[2], v)]
    for k, f in donors.alias.items():
        other[final(f)].add(k)

    ever = collections.Counter()
    for (k, _), g in merged.items():
        ever[k] += g[2][3]
    keep = {k for (k, _), g in merged.items() if g[2][2] or ever[k] >= SMALL}
    keys = sorted(keep)
    at = {k: i for i, k in enumerate(keys)}
    names = sorted(books, key=lambda n: -books[n][3][0])
    code = {n: next((c for start, c in PARTY if donor_key(n).startswith(start)), 'Oth') for n in names}
    short = {'Lab': 'Labour', 'Con': 'Conservative', 'SNP': 'SNP', 'DUP': 'DUP', 'PC': 'Plaid Cymru', 'SDLP': 'SDLP', 'APNI': 'Alliance', 'TUV': 'TUV'}
    out = {
        'through': last, 'read': datetime.date.today().isoformat(), 'small': SMALL, 'periods': periods,
        'parties': [{'id': re.sub(r'[^a-z0-9]+', '-', plain(short.get(code[n], n))).strip('-'), 'name': short.get(code[n], n), 'full': n, 'c': code[n],
                     'v': [[round(b[0], 2), round(b[1], 2), b[2], {k: round(v) for k, v in b[3].most_common()}] for b in books[n]]} for n in names],
        'donors': [[k] + donors.row(k) + ([sorted(other[k])] if other[k] else []) for k in keys],
        'gifts': [[at[k], names.index(p), g[0], g[1]] + [round(x) for x in g[2]] for (k, p), g in sorted(merged.items()) if k in keep],
    }
    if len({x['id'] for x in out['parties']}) != len(names):
        stop('two parties share an id')
    path = a.out or os.path.join(ROOT, 'site/uk/data/money-parties.json')
    old, ever_given = before(path), lambda x: sum(p['v'][3][0] for p in x['parties'])
    if old and (old['through'] > out['through'] or ever_given(out) < .98 * ever_given(old)):
        stop('the donations file is older or smaller than the last one')
    if old and {**old, 'read': ''} == json.loads(json.dumps({**out, 'read': ''})):
        print('No change.')
        return
    write(path, out)
    for i, x in enumerate(periods):
        print('%-34s donations £%s, public funds £%s' % (x['name'], *('{:,.0f}'.format(sum(books[n][i][j] for n in names)) for j in (0, 1))))
    print('%d parties, %d of %d donors listed, %d names joined' % (len(names), len(keys), len(ever), sum(map(len, other.values()))))


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest='what', required=True)
    m = sub.add_parser('mps')
    m.add_argument('--register', help='a folder of PublishedInterest-Category_*.csv files, named by date (261221)')
    m.add_argument('--people', help='a people.json already downloaded')
    m.add_argument('--out')
    p = sub.add_parser('parties')
    p.add_argument('--csv', help='a donations file already downloaded from the Electoral Commission')
    p.add_argument('--out')
    a = ap.parse_args()
    {'mps': mps, 'parties': parties}[a.what](a)


if __name__ == '__main__':
    main()
