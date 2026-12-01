"""D296: the "In the public court record" and "Help fill this in" sections of a judge page, from data/judge-record.json
(built by build_judge_record.py from CourtListener's free bulk files). Used by build_judges.py. Plain HTML and inline SVG,
no script. Counts describe what is in a public archive, not every case, and nothing here rates or ranks a judge.
"""
import json
import os
import re
import urllib.parse

from build_congress import e, long_date

PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data', 'judge-record.json')
CL = 'https://www.courtlistener.com'
RECAP = 'https://free.law/recap/'
PCL = 'https://pcl.uscourts.gov/pcl/index.jsf'
FEES = 'https://pacer.uscourts.gov/pacer-pricing-how-fees-work'
FEE_2027 = 'https://www.uscourts.gov/data-news/judiciary-news/2026/06/26/judiciary-approves-funding-case-management-and-public-access-modernization'
FREE_NOTE = ('<p class="gv-small"><strong>If you think court records should be free:</strong> PACER charges 10 cents a page now and 12 cents '
             'from January 1, 2027. <a href="/get-involved/dates/free-court-records.html">See the bill to make them free, both sides, and how '
             'to tell your senators →</a></p>')  # wording from the free court records thread (D295); after 2027-01-01 say "PACER charges 12 cents a page"
WORDS = [('affirmed', 'Upheld (affirmed)'), ('reversed', 'Reversed or sent back'), ('mixed', 'Partly upheld, partly reversed'),
         ('dismissed', 'Dismissed'), ('denied', 'Denied'), ('granted', 'Granted'), ('other', 'Other outcome'), ('none', 'No outcome recorded')]
DATA = None


def load():
    global DATA
    if DATA is None:
        DATA = json.load(open(PATH, encoding='utf-8')) if os.path.exists(PATH) else {'meta': {}, 'judges': {}}
    return DATA


def years_svg(years, label, since=1950):
    ys = sorted((int(y), n) for y, n in years.items() if y.isdigit() and int(y) >= since)
    if not ys:
        return ''
    lo, hi = ys[0][0], max(ys[-1][0], ys[0][0])
    top = max(n for _, n in ys)
    span = hi - lo + 1
    w = 600
    bw = w / span
    bars = ''.join('<rect class="gv-bar" x="%.1f" y="%.1f" width="%.1f" height="%.1f"><title>%d: %d</title></rect>' % (
        (y - lo) * bw + 1, 100 - 92 * n / top, max(bw - 2, 1), 92 * n / top, y, n) for y, n in ys)
    return ('<figure class="gv-chart"><svg viewBox="0 0 %d 100" role="img" aria-label="%s, by year, %d to %d. Most in one year: %d.">%s</svg>'
            '<figcaption><span>%d</span><span>%s</span><span>%d</span></figcaption></figure>') % (
                w, e(label), lo, hi, top, bars, lo, e(label), hi)


def known(out):
    return sum(n for k, n in (out or {}).items() if k != 'none')


def outcome_html(out):
    total = sum(out.values())
    if not total:
        return ''
    x, rects, lis = 0.0, '', ''
    for k, lab in WORDS:
        n = out.get(k, 0)
        if not n:
            continue
        wd = 600 * n / total
        rects += '<rect class="gv-o-%s" x="%.1f" y="0" width="%.1f" height="18"><title>%s: %d</title></rect>' % (k, x, wd, e(lab), n)
        x += wd
        lis += '<li><i class="gv-o-%s"></i>%s: <strong>%s</strong> (%d%%)</li>' % (k, e(lab), format(n, ','), round(100 * n / total))
    return ('<svg class="gv-stack" viewBox="0 0 600 18" role="img" aria-label="Outcomes, listed below">%s</svg><ul class="gv-keys">%s</ul>' % (rects, lis))


def recent_html(items):
    lis = ''.join('<li><a href="%s/opinion/%s/%s/">%s</a> <span class="gv-muted">%s%s</span></li>' % (
        CL, e(str(cid)), e(slug), e(name or 'Untitled case'), e(long_date(d) if re.match(r'\d{4}-\d{2}-\d{2}$', d or '') else d),
        '' if o == 'none' else ' · ' + e(dict(WORDS).get(o, o))) for d, name, cid, slug, o in items)
    return '<details><summary>Newest decisions</summary><div class="gw-detail"><ul class="gv-list">%s</ul></div></details>' % lis


def ask_link(text):
    return '/members/pull-a-thread.html?ask=' + urllib.parse.quote_plus(re.sub(r'\s+', ' ', text.strip()))


def record_sections(nid, name, is_sc, since=''):
    """Returns the HTML for the two sections. Every judge gets the help box, even with no record rows."""
    d = load()
    rec = d['judges'].get(str(nid))
    meta = d.get('meta') or {}
    parts = []
    if rec:
        cl = '%s/person/%d/%s/' % (CL, rec['cl'][0], rec['cl'][1])
        src = ('<p class="gw-status">Counted from CourtListener’s free bulk files (Free Law Project), dated %s. The archive holds many '
               'federal cases but not all of them, so these are counts of what is public there, not a full record. Nothing here rates or '
               'ranks a judge. <a class="gw-source" href="%s">This judge on CourtListener ↗</a></p>') % (
                   e(long_date(meta.get('file_date', ''))), e(cl))
        # Nov 28 2026: CourtListener's free files list panel judges for few appeals and almost never record the outcome
        # (47,359 of 47,396 panel decisions and all 7,869 appeals had none). So outcomes and panels show only once the data has them.
        if rec.get('panel') and known(rec['panel']['out']) >= 20:
            p = rec['panel']
            n = sum(p['years'].values())
            parts.append('<h3>Decisions on appeals panels they sat on: %s</h3>%s<p class="gv-small">What the panel did with the decision it '
                         'was reviewing.</p>%s%s' % (format(n, ','), years_svg(p['years'], 'Panel decisions'), outcome_html(p['out']),
                                                    recent_html(p['recent'])))
        if rec.get('appeals'):
            a = rec['appeals']
            n = sum(a['years'].values())
            out = (outcome_html(a['out']) if known(a['out']) >= 5 else
                   '<p class="gv-small">The free archive does not record what the appeals court decided in these cases yet. '
                   'Each decision is linked below, and the outcome is in its text.</p>')
            parts.append('<h3>Their own cases that went up on appeal: %s appeals court decision%s</h3>%s%s%s' % (
                format(n, ','), '' if n == 1 else 's', years_svg(a['years'], 'Appeals court decisions', int(since) if str(since).isdigit() else 1950), out, recent_html(a['recent'])))
        if rec.get('cases'):
            c = rec['cases']
            kinds = ''.join('<li>%s: <strong>%s</strong></li>' % (e(k), format(n, ',')) for k, n in c['kinds'])
            parts.append('<h3>Cases assigned to them in the archive: %s</h3>%s%s' % (
                format(c['total'], ','), years_svg(c['years'], 'Cases filed'),
                ('<p class="gv-small">Most common kinds of case:</p><ul class="gv-list">%s</ul>' % kinds) if kinds else ''))
        if rec.get('fd'):
            f = rec['fd']
            ys = f['years']
            parts.append('<h3>Financial disclosure reports</h3><p>%d report%s on file at CourtListener (%s), listing %d gift%s and %d paid '
                         'trip%s or reimbursement%s. Federal judges file these every year under the Ethics in Government Act. '
                         '<a class="gw-source" href="%s">Read the reports ↗</a></p>' % (
                             len(ys), '' if len(ys) == 1 else 's', e('%d to %d' % (ys[0], ys[-1]) if len(ys) > 1 else str(ys[0])),
                             f['gifts'], '' if f['gifts'] == 1 else 's', f['trips'], '' if f['trips'] == 1 else 's', '' if f['trips'] == 1 else 's', e(cl)))
        if parts:
            parts = ['<section class="gv-sec" id="record"><h2>In the public court record</h2>%s%s</section>' % (src, ''.join(parts))]

    # Sentences are not in any free file: the help box says so and shows how to fill a case in.
    miss, seen = [], set()
    for m in (rec or {}).get('missing') or []:   # one line per case: a case with several defendants has several dockets
        if m[2] not in seen:
            seen.add(m[2])
            miss.append(m)
    rows = ''.join('<li><strong>%s</strong> <span class="gv-muted">%s · filed %s</span><br>'
                   '<a href="%s/docket/%s/%s/">Open the docket on CourtListener</a> · '
                   '<a href="%s">Ask us to look into this case</a></li>' % (
                       e(cn), e(num), e(long_date(df) if re.match(r'\d{4}-\d{2}-\d{2}$', df or '') else (df or 'date not listed')),
                       CL, e(str(did)), e(slug), e(ask_link('Sentence in %s (%s) before Judge %s' % (cn, num, name))))
                   for df, cn, num, court, did, slug in miss)
    cases = ('<p>Their newest criminal cases in the archive, where the sentence is in court papers we do not have yet:</p>'
             '<ul class="gv-list">%s</ul>' % rows) if rows else ''
    box = (
        '<section class="gv-sec" id="help"><h2>Help fill this in</h2>'
        '<p>Sentences are missing on purpose: no free public file names the judge with the sentence. The U.S. Sentencing Commission '
        'publishes sentences without judges’ names, and the sentence itself is in a court paper called the judgment, which is sold on PACER.</p>'
        '%s'
        '<div class="gv-help"><h3>What a document costs</h3>'
        '<p><strong>Up to $3.00 per document</strong> (10 cents a page, never more than 30 pages’ worth). From January 1, 2027: up to $3.60. '
        'If your PACER bill is $30 or less in a quarter you pay nothing ($40 from 2027). '
        '<a class="gw-source" href="%s">PACER fees ↗</a> <a class="gw-source" href="%s">2027 change ↗</a></p>%s</div>'
        '<div class="gv-help"><h3>How to add a document for everyone</h3><ol class="gv-steps">'
        '<li>Install the free RECAP browser extension. <a class="gw-source" href="%s">free.law/recap ↗</a></li>'
        '<li>Find the case on PACER%s, or with the <a href="%s">PACER Case Locator</a>, and buy the judgment.</li>'
        '<li>RECAP sends a copy to the free public archive automatically, so nobody has to pay for it again.</li>'
        '<li>Tell us it is there, and we add it to this page after a person checks it.</li></ol>'
        '<p><a class="gv-open" href="%s">Send it to us, or ask us to look into this judge →</a></p></div>'
        '<p class="gv-small">Soon: a way to chip in toward the cost of court records.</p></section>') % (
        cases, FEES, FEE_2027, FREE_NOTE, RECAP, ' (each docket link above opens the case)' if rows else '', PCL, e(ask_link('Court records for Judge %s' % name)))
    return ''.join(parts) + box


def by_president(judges):
    """judges: list of (nid, appointing president) for sitting judges. A table on the courts page, grouped the same way for every
    president. Percentages leave out decisions with no outcome recorded, and the counts are shown next to them."""
    d = load()
    if not d['judges']:
        return ''
    g = {}
    for nid, pres in judges:
        x = g.setdefault(pres or 'Not listed', {'judges': 0, 'a': {}, 'p': 0})
        x['judges'] += 1
        rec = d['judges'].get(str(nid)) or {}
        for k, n in ((rec.get('appeals') or {}).get('out') or {}).items():
            x['a'][k] = x['a'].get(k, 0) + n
        x['p'] += sum(((rec.get('panel') or {}).get('years') or {}).values())
    if sum(known(x['a']) for x in g.values()) < 1000:
        return ''  # not enough recorded outcomes to show (see the note in record_sections)
    rows = ''
    for pres, x in sorted(g.items(), key=lambda kv: -kv[1]['judges']):
        a = x['a']
        kn = known(a)

        def pct(k):
            return ('%d%%' % round(100 * a.get(k, 0) / kn)) if kn else 'n/a'
        rows += ('<tr><th scope="row">%s</th><td>%s</td><td>%s</td><td>%s</td><td>%s</td><td>%s</td><td>%s</td></tr>' % (
            e(pres), format(x['judges'], ','), format(sum(a.values()), ','), pct('affirmed'), pct('reversed'), pct('mixed'), format(x['p'], ',')))
    meta = d.get('meta') or {}
    return ('<section id="record-by-president" class="gv-sec"><div class="gw-heading"><span>Layer 5 / The public record</span>'
            '<h2>Rulings and reversals, by the president who appointed the judge.</h2><p>For judges serving now: how many of their own cases '
            'went up on appeal in CourtListener’s free archive, and what the appeals court did. Percentages leave out decisions with no outcome '
            'recorded. Each judge’s page has their own counts.</p></div><div class="gv-tablewrap"><table class="gv-table"><thead><tr>'
            '<th scope="col">Appointed by</th><th scope="col">Judges now</th><th scope="col">Appeals decided</th><th scope="col">Upheld</th>'
            '<th scope="col">Reversed or sent back</th><th scope="col">Partly each</th><th scope="col">Appeals panel decisions they joined</th>'
            '</tr></thead><tbody>%s</tbody></table></div><p class="gw-status">Counted from CourtListener’s free bulk files (Free Law Project), '
            'dated %s. The archive holds many federal cases but not all of them, and outcome words are as the court records list them. '
            'Judges appointed by the same president also sit on different courts and hear different kinds of cases, so this is a count, '
            'not a score. Nothing here rates or ranks a judge.</p></section>') % (rows, e(long_date(meta.get('file_date', ''))))
