#!/usr/bin/env python3
"""D304 (Nov 2026): Local spending tracker data, Colorado first.

Inputs (summaries made on a Michi Institute computer from the public files; the raw files are named, sized and hashed
inside each summary):
  tools/money-trail/local_denver_summary.json   City and County of Denver Open Checkbook, every payment in 2025 and 2026
  tools/money-trail/local_co_tops_fy2025.json (and fy2026, fy2027)  State of Colorado TOPS expenses, by fiscal year
Writes site/money-trail/local.js (window.TW_LOCAL).
Usage (from the repo root): python3 tools/money-trail/build_local.py
"""
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
T = os.path.join(ROOT, 'tools', 'money-trail')
OUT = os.path.join(ROOT, 'site', 'money-trail', 'local.js')
# Vendors that are the same company as a dot on the Company tracker (company slug), matched by hand.
COMPANY = {'JPMORGAN CHASE BANK': 'jpmorgan-chase', 'CIGNA HEALTH AND LIFE INSURANCE COMPANY': 'cigna'}
KIND = {'negative': 'Negative amounts (voids and corrections)', 'payroll_or_benefits': 'Payroll taxes and withholdings paid to agencies',
        'redacted_or_blank_name': 'Payments with no name or a withheld name', 'refund_or_reimbursement': 'Refunds and reimbursements'}


def slug(s):
    return re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')[:60]


def denver():
    d = json.load(open(os.path.join(T, 'local_denver_summary.json'), encoding='utf-8'))
    y = {x['year']: x for x in d['years']}
    a, b = y[2025], y.get(2026)
    vend = []
    for v in a['top_vendors']:
        vend.append([v['vendor'].strip(), round(v['total'], 2), v['payments'], [[t['name'], round(t['amount'], 2)] for t in v['top_departments']],
                     slug(v['vendor']), COMPANY.get(v['vendor'].strip(), '')])
    vend.sort(key=lambda r: -r[1])
    depts = sorted([[x['name'], round(x['total'], 2), x['payments']] for x in a['departments']], key=lambda r: -r[1])
    out = {'year': 2025, 'total': a['total_paid'], 'payments': a['payments'], 'first': a['first_payment_date'], 'last': a['last_payment_date'],
           'excluded': [[KIND.get(x['kind'], x['kind']), x['payments'], x['amount']] for x in a['excluded_from_vendor_list']],
           'depts': depts, 'vendors': vend,
           'y2026': {'total': b['total_paid'], 'payments': b['payments'], 'last': b['last_payment_date']} if b else None,
           'file': {'name': d['file_name'], 'bytes': d['size_bytes'], 'sha256': d['sha256'], 'rows': d['row_count'], 'fetched': d['fetched']},
           'page': d['source_page']}
    assert abs(sum(r[1] for r in depts) - a['total_paid']) < 1, 'departments do not add up to the year total'
    return out


PLACEHOLDER = re.compile(r'^[A-Z]{4} DEPT\. VENDOR$|^PURCHASING CARD VENDOR$', re.I)
XKIND = {'employee_travel_reimbursement': 'Travel paid back to state workers', 'payroll_or_benefits': 'Payroll and benefits',
         'placeholder_vendor_name_withheld': 'Vendor name withheld by the state (mostly higher education and the Department of Transportation)',
         'redacted_or_blank_vendor': 'Blank or confidential vendor', 'refund': 'Refunds'}


def dept(nm):
    return re.sub(r'\s*\([A-Z0-9]\)$', '', nm).replace('Dept of ', 'Department of ')


def state():
    years = []
    for y in (2025, 2026, 2027):
        p = os.path.join(T, 'local_co_tops_fy%d.json' % y)
        if not os.path.exists(p):
            return None
        d = json.load(open(p, encoding='utf-8'))
        f = d['fiscal_years'][0]
        ex = [[XKIND.get(x['kind'], x['kind']), x['payments'], x['amount']] for x in f['excluded_from_vendor_list']]
        ph = [v for v in f['top_vendors'] if PLACEHOLDER.match(v['vendor'].strip())]
        if ph:
            ex.append(['Placeholder names among the 100 biggest (a department account or purchasing cards)', sum(v['payments'] for v in ph), sum(v['total'] for v in ph)])
        vend = [[v['vendor'].strip(), round(v['total'], 2), v['payments'], [[dept(t['name']), round(t['amount'], 2)] for t in v['top_departments']], slug(v['vendor']), COMPANY.get(v['vendor'].strip().upper(), '')]
                for v in f['top_vendors'] if not PLACEHOLDER.match(v['vendor'].strip())]
        vend.sort(key=lambda r: -r[1])
        depts = sorted([[dept(x['name']), round(x['total'], 2), x['payments']] for x in f['departments']], key=lambda r: -r[1])
        assert abs(sum(r[1] for r in depts) - f['total_paid']) < 1, 'state departments do not add up'
        years.append({'fy': y, 'total': f['total_paid'], 'lines': f['payments'], 'first': f['first_date'], 'last': f['last_date'], 'excluded': ex, 'depts': depts, 'vendors': vend})
    return {'years': years, 'page': d['source_page'], 'notes': d['notes'],
            'file': {'name': d['file_name'], 'bytes': d['size_bytes'], 'sha256': d['sha256'], 'rows': d['row_count'], 'exports': d['export_files'], 'fetched': d['fetched']}}


def main():
    den = denver()
    st = state()
    meta = {'built': '2026-11-29', 'web': 25, 'sources': [
        ['Denver Open Checkbook', den['page']],
        ['Denver Open Checkbook data (the city’s public API)', 'https://den.denvergov.org/api/checkbook/odata/Transactions'],
        ['Colorado Transparency Online Project (TOPS) Expenses', 'https://data.colorado.gov/stories/s/TOPS-Expenses/pqw4-6m8r']]}
    s = json.dumps({'meta': meta, 'denver': den, 'state': st}, ensure_ascii=False, separators=(',', ':'))
    with open(OUT, 'w', encoding='utf-8') as f:
        f.write('// Local spending, Colorado first (D304, Nov 2026). Built by tools/money-trail/build_local.py. Do not edit by hand.\n'
                'window.TW_LOCAL=' + s + ';\n')
    print(len(s), 'bytes;', den['payments'], 'Denver payments in 2025, $%.0f;' % den['total'], len(den['vendors']), 'vendors,', len(den['depts']), 'departments; state:', 'yes' if st else 'not yet')


if __name__ == '__main__':
    main()
