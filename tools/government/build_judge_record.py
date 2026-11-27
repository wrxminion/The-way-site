#!/usr/bin/env python3
"""D296: what the free public court records say about each sitting federal judge's work, for the judge pages.

Reads CourtListener's free bulk files (Free Law Project; no account or key needed), downloaded into one folder:
  https://com-courtlistener-storage.s3-us-west-2.amazonaws.com/bulk-data/<name>-<date>.csv.bz2
  people-db-people, search_opinioncluster_panel, originating-court-information, dockets, opinion-clusters,
  financial-disclosures, financial-disclosures-gifts, financial-disclosures-reimbursements

  python3 tools/government/build_judge_record.py <bulk folder> <file date, e.g. 2026-09-30> <FJC judges.csv>

Writes tools/government/data/judge-record.json, keyed by the FJC "nid" the judge pages use. build_judges.py reads it.
What it counts, for each judge (only judges in the FJC file, matched by CourtListener's fjc_id):
  panel    cases decided by an appeals panel the judge sat on, by year, and the outcome words CourtListener recorded
  appeals  appeals from cases this judge handled (the appeals court's record names them as the trial judge), and their outcomes
  cases    cases assigned to this judge in CourtListener's docket archive, by year and kind
  missing  the judge's newest criminal cases, where the sentence is in court papers we do not have (a "help fill this in" list)
  fd       years of financial disclosure reports CourtListener holds, and how many gifts and paid trips they list
These are counts of what is in a public archive, not every case. Nothing here rates or ranks a judge.
"""
import bz2
import collections
import csv
import datetime
import json
import os
import re
import sys

csv.field_size_limit(2**31 - 1)
BS = chr(92)
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data', 'judge-record.json')


def rows(folder, name, date):
    path = os.path.join(folder, '%s-%s.csv.bz2' % (name, date))
    if not os.path.exists(path):
        path = os.path.join(folder, name + '.csv.bz2')
    with bz2.open(path, 'rt', encoding='utf-8', newline='') as fh:
        yield from csv.DictReader(fh, escapechar=BS, doublequote=False)


def outcome(d):
    """CourtListener's free-text disposition -> one plain word. Order matters: 'affirmed in part, reversed in part' is mixed."""
    d = (d or '').lower()
    if not d.strip():
        return 'none'
    rev = bool(re.search(r'revers|vacat|remand', d))
    aff = 'affirm' in d
    if rev and aff:
        return 'mixed'
    if rev:
        return 'reversed'
    if aff:
        return 'affirmed'
    if 'dismiss' in d:
        return 'dismissed'
    if re.search(r'\bden(y|ied)\b', d):
        return 'denied'
    if re.search(r'\bgrant', d):
        return 'granted'
    return 'other'


def main():
    folder, date, fjc_csv = sys.argv[1], sys.argv[2], sys.argv[3]
    # only judges who have a page now (the pages link to fjc.gov/node/<nid>)
    pages = os.path.join(os.path.dirname(OUT), '..', '..', '..', 'site', 'government', 'courts', 'judges')
    sitting = set()
    for fn in os.listdir(pages):
        m = re.search(r'fjc\.gov/node/(\d+)', open(os.path.join(pages, fn), encoding='utf-8').read())
        if m:
            sitting.add(m.group(1))
    jid_to_nid = {}
    for r in csv.DictReader(open(fjc_csv, encoding='utf-8', newline='')):
        if r['nid'].strip() in sitting:
            jid_to_nid[r['jid'].strip()] = r['nid'].strip()
    print('judge pages:', len(sitting), 'in the FJC file:', len(jid_to_nid), flush=True)

    person = {}   # CourtListener person id -> [nid, cl slug]
    for r in rows(folder, 'people-db-people', date):
        if r['fjc_id'] in jid_to_nid and not r['is_alias_of_id']:
            person[r['id']] = [jid_to_nid[r['fjc_id']], r['slug']]
    print('judges matched to CourtListener:', len(person), flush=True)

    rec = {p: {'panel': collections.Counter(), 'pout': collections.Counter(), 'precent': [],
               'appeals': collections.Counter(), 'aout': collections.Counter(), 'arecent': [],
               'cases': collections.Counter(), 'kinds': collections.Counter(), 'crim': []} for p in person}

    panel_of = collections.defaultdict(list)   # cluster id -> [person ids]
    for r in rows(folder, 'search_opinioncluster_panel', date):
        if r['person_id'] in person:
            panel_of[r['opinioncluster_id']].append(r['person_id'])
    print('panel clusters:', len(panel_of), flush=True)

    oci_judge = {}   # originating court record id -> trial judge person id
    for r in rows(folder, 'originating-court-information', date):
        if r['assigned_to_id'] in person:
            oci_judge[r['id']] = r['assigned_to_id']
    print('appeal records naming a trial judge:', len(oci_judge), flush=True)

    appeal_docket = {}   # appeals court docket id -> trial judge person id
    # the dockets file is 5 GB and takes about an hour, so its result is kept next to the bulk files for a rerun
    cache = os.path.join(folder, '_dockets_pass-%s.json' % date)
    if os.path.exists(cache):
        c = json.load(open(cache, encoding='utf-8'))
        appeal_docket = c['appeal_docket']
        for p, x in c['rec'].items():
            if p in rec:
                rec[p]['cases'].update(x['cases'])
                rec[p]['kinds'].update(x['kinds'])
                rec[p]['crim'] = x['crim']
        print('dockets pass read from', cache, flush=True)
    n = 0
    for r in ([] if os.path.exists(cache) else rows(folder, 'dockets', date)):
        n += 1
        if n % 5_000_000 == 0:
            print('  dockets read:', n, flush=True)
        o = r['originating_court_information_id']
        if o and o in oci_judge:
            appeal_docket[r['id']] = oci_judge[o]
        p = r['assigned_to_id']
        if p in person:
            y = (r['date_filed'] or '')[:4]
            if y.isdigit():
                rec[p]['cases'][y] += 1
            kind = (r['nature_of_suit'] or '').strip()
            num = r['docket_number'] or ''
            if re.search(r'-cr-', num, re.I):
                kind = 'Criminal case'
                rec[p]['crim'].append([r['date_filed'] or '', r['case_name'][:140], num, r['court_id'], r['id'], r['slug']])
            if kind:
                rec[p]['kinds'][kind[:80]] += 1
    print('dockets read:', n, 'appeal dockets tied to a judge:', len(appeal_docket), flush=True)
    if n:
        with open(cache, 'w', encoding='utf-8') as fh:
            json.dump({'appeal_docket': appeal_docket, 'rec': {p: {'cases': x['cases'], 'kinds': x['kinds'], 'crim': sorted(x['crim'], reverse=True)[:5]}
                                                               for p, x in rec.items()}}, fh)

    for r in rows(folder, 'opinion-clusters', date):
        cid, did = r['id'], r['docket_id']
        if cid not in panel_of and did not in appeal_docket:
            continue
        y = (r['date_filed'] or '')[:4]
        o = outcome(r['disposition'])
        item = [r['date_filed'], (r['case_name'] or r['case_name_short'])[:140], cid, r['slug'], o]
        for p in panel_of.get(cid, ()):
            rec[p]['panel'][y] += 1
            rec[p]['pout'][o] += 1
            rec[p]['precent'].append(item)
        p = appeal_docket.get(did)
        if p:
            rec[p]['appeals'][y] += 1
            rec[p]['aout'][o] += 1
            rec[p]['arecent'].append(item)

    fd_of = {}   # disclosure id -> person
    fd = collections.defaultdict(lambda: {'years': set(), 'gifts': 0, 'trips': 0})
    for r in rows(folder, 'financial-disclosures', date):
        if r['person_id'] in person:
            fd_of[r['id']] = r['person_id']
            if r['year'].isdigit():
                fd[r['person_id']]['years'].add(int(r['year']))
    for name, key in (('financial-disclosures-gifts', 'gifts'), ('financial-disclosures-reimbursements', 'trips')):
        for r in rows(folder, name, date):
            p = fd_of.get(r['financial_disclosure_id'])
            if p:
                fd[p][key] += 1

    out = {}
    for p, (nid, slug) in person.items():
        x = rec[p]
        j = {'cl': [int(p), slug]}
        if x['panel']:
            j['panel'] = {'years': dict(sorted(x['panel'].items())), 'out': dict(x['pout']),
                          'recent': sorted(x['precent'], reverse=True)[:5]}
        if x['appeals']:
            j['appeals'] = {'years': dict(sorted(x['appeals'].items())), 'out': dict(x['aout']),
                            'recent': sorted(x['arecent'], reverse=True)[:5]}
        if x['cases']:
            j['cases'] = {'years': dict(sorted(x['cases'].items())), 'total': sum(x['cases'].values()),
                          'kinds': x['kinds'].most_common(6)}
        if x['crim']:
            j['missing'] = sorted(x['crim'], reverse=True)[:5]
        if p in fd:
            j['fd'] = {'years': sorted(fd[p]['years']), 'gifts': fd[p]['gifts'], 'trips': fd[p]['trips']}
        out[nid] = j
    meta = {'source': 'CourtListener bulk data, Free Law Project', 'source_url': 'https://www.courtlistener.com/help/api/bulk-data/',
            'file_date': date, 'built': datetime.date.today().isoformat()}
    with open(OUT, 'w', encoding='utf-8', newline='\n') as fh:
        json.dump({'meta': meta, 'judges': out}, fh, ensure_ascii=False, separators=(',', ':'), sort_keys=True)
    print('wrote', OUT, len(out), 'judges', os.path.getsize(OUT), 'bytes')


if __name__ == '__main__':
    main()
