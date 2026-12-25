#!/usr/bin/env python3
"""Topic timelines (D330, Dec 2026): the six broad topics that moved out of the Money page into the Timeline section.

Writes:
  site/timeline/<topic>/index.html   one page per topic (war, israel, promises, covid, health-care, food). Each page runs
                                      the same tracker code the Money page ran (charts, comparisons, cards), plus a dated
                                      timeline at the top (site/timeline/topic-timeline.js) and links back to the Money
                                      records. Old Money links (/money-trail/?view=food#food-eggs) are sent here by
                                      site/money-trail/nav-early.js, with the same #anchor.
  site/timeline/index.html           the "Topic timelines" cards between <!-- tw-topics --> markers.
  site/money-trail/tool-art.js       the credited building photos used on the Money page's Investigations cards.

The page skeleton (filter panel, center panel, evidence inspector) is copied from site/money-trail/index.html every
time, so the trackers find the same elements they find on the Money page. Photos and credit lines come from
tools/government/photos.py (public domain or Creative Commons, checked on Wikimedia Commons).

Run from the repo root after changing site/money-trail/index.html or a topic's files:
  python3 tools/timeline/build_topic_pages.py
"""
import html
import json
import os
import re
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
sys.path.insert(0, os.path.join(ROOT, 'tools', 'government'))
import photos  # noqa: E402

V = 'd330'
e = html.escape

# view id on the Money page -> its new home. Order = the order of the cards on /timeline/.
TOPICS = [
    dict(view='wars', slug='war', title='War tracker', category='War and security', photo='defense',
         lede='Wars, military actions and non-combat missions since 2001: when each began and ended, which President ordered or carried it on, what it cost and the lives lost, counted as lives and never as money.',
         files=['wars.js', 'war-view.js'], tracker='war-tracker.js', css=['wars.css'],
         money=[('The cost lines in the Money web', '/money-trail/?view=network&hub=IRAN%20WAR%2C%202026%20(MILITARY%20ACTION)'),
                ('Federal contracts', '/money-trail/?view=contracts')]),
    dict(view='israel', slug='israel', title='Israel tracker', category='U.S. foreign policy', photo='state',
         lede='U.S. aid and arms sales to Israel, the votes in Congress on them, lives lost on every side, and what each side says, with a date and a source on every number.',
         files=['israel.js', 'israel-view.js'], tracker='israel-tracker.js', css=['israel.css'],
         money=[('U.S. aid to Israel in the Money web', '/money-trail/?view=network&hub=U.S.%20AID%20TO%20ISRAEL%20(ISRAEL%20TRACKER)'),
                ('Lobbying spending', '/money-trail/?view=lobbying')]),
    dict(view='promises', slug='promises', title='Promises vs votes', category='Government decisions', photo='capitol',
         lede='What members of Congress said they would do, next to how they voted, with the official roll call and the words they used, for members of every party.',
         files=['promises.js', 'promises-view.js'], tracker='promises-tracker.js', css=['promises.css'],
         money=[('Promises vs votes in the Money web', '/money-trail/?view=network&hub=PROMISES%20VS%20VOTES%20(PROMISES%20VS%20VOTES%20TRACKER)'),
                ('Campaign committees', '/money-trail/?view=campaigns')]),
    dict(view='covid', slug='covid', title='COVID and flu', category='Public health', photo='hhs',
         lede='COVID, flu and RSV week by week from CDC: hospital stays, positive tests, deaths, wastewater and the variants in sequenced samples, with what is still not known.',
         files=['covid.js', 'covid-view.js'], tracker='covid-tracker.js', css=['covid.css'],
         money=[('Department of Health and Human Services in the Money web', '/money-trail/?view=network&hub=DEPARTMENT%20OF%20HEALTH%20AND%20HUMAN%20SERVICES'),
                ('Departments and agencies', '/money-trail/?view=departments')]),
    dict(view='food', slug='food', title='Food tracker', category='Prices, recalls and regulation', photo='agriculture',
         lede='What a basket of groceries, a few treats, and dog and cat food cost, and what official recall and testing records say about whether they are safe.',
         files=['food.js', 'food-view.js'], tracker='food-tracker.js', css=['food.css'],
         money=[('Companies', '/money-trail/?view=companies'), ('Lobbying spending', '/money-trail/?view=lobbying')]),
    dict(view='healthcare', slug='health-care', title='Health care', category='Health policy', photo='hhs',
         lede='What the U.S. spends on health care, who has no insurance, the bills in Congress for universal coverage, what each side and each estimate says, and the money from health care groups.',
         files=['healthcare.js', 'healthcare-view.js'], tracker='healthcare-tracker.js', css=['healthcare.css'],
         money=[('Lobbying spending', '/money-trail/?view=lobbying'), ('PACs', '/money-trail/?view=pacs')]),
]

# Money investigations that keep their place in Money and have their own dated timeline there.
MONEY_TIMELINES = [
    ('Tariffs', 'Court rulings, tariff orders and refunds, in date order.', '/money-trail/?view=tariffs#tar-timeline', 'treasury'),
    ('Trump family money', 'Money, decisions and statements side by side, in date order.', '/money-trail/?view=family#fam-sync', 'white-house'),
]

# Photos for the Money page's Investigations cards (site/money-trail/tool-art.js).
TOOL_ART = {'lobbying': 'capitol', 'public': 'gsa', 'tariffs': 'treasury', 'family': 'white-house', 'stocks': 'archives'}


def first_sentence(text):
    """The first sentence: ends at a period followed by a space and a capital, so U.S. does not cut it short."""
    m = re.search(r'(?<![A-Z])\.\s+(?=[A-Z])', text)
    return text[:m.start() + 1] if m else text


def read(p):
    with open(os.path.join(ROOT, p), encoding='utf-8') as fh:
        return fh.read()


def write(p, text):
    full = os.path.join(ROOT, p)
    os.makedirs(os.path.dirname(full), exist_ok=True)
    with open(full, 'w', encoding='utf-8', newline='\n') as fh:
        fh.write(text)
    print('wrote', p)


def skeleton():
    """The Money page parts the trackers expect: the tab row, panel toggles, workbench (filters, center, inspector)."""
    src = read('site/money-trail/index.html')
    a = src.index('<details class="mt-stats"')
    b = src.index('<footer>')
    return src[a:b]


def stamp(src, name):
    """The ?v= stamp the Money page uses for a file, so both pages share the browser cache."""
    m = re.search(r'(?:src|href)="%s\?v=([^"]+)"' % re.escape(name), src)
    return m.group(1) if m else V


def photo_card(t):
    return photos.figure_html(t['photo'], cls='tl-card-photo')


def topic_page(t, skel, money_src):
    css = ['money.css', 'budgets.css', 'lobbying.css', 'promises.css'] + [c for c in t['css'] if c not in ('promises.css',)]
    links = ''.join('<link rel="stylesheet" href="/money-trail/%s?v=%s">\n' % (c, stamp(money_src, c)) for c in css)
    scripts = ['data.js', 'budgets.js', 'laws.js', '/government/photos/photos.js', 'budgets-view.js'] + t['files'] + ['app.js', t['tracker'], 'nav.js']
    tags = []
    for s in scripts:
        path = s if s.startswith('/') else '/money-trail/' + s
        v = V if s == 'nav.js' else stamp(money_src, s)
        tags.append('<script src="%s?v=%s"></script>' % (path, v))
    money_links = ''.join('<a href="%s">%s →</a>' % (e(h), e(l)) for l, h in t['money'])
    return '''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="dark">
<meta name="theme-color" content="#071722">
<title>{title} | Timeline | The Way</title>
<meta name="description" content="{lede}">
<meta name="referrer" content="strict-origin-when-cross-origin">
<link rel="icon" href="/news/favicon.svg" type="image/svg+xml">
<link rel="canonical" href="https://michiinstitute.com/timeline/{slug}/">
<script src="/money-trail/nav-early.js?v={v}" data-topic="{view}"></script>
{links}<link rel="stylesheet" href="/members/waybar.css?v=30">
<link rel="stylesheet" href="/money-trail/nav.css?v={v}">
<link rel="stylesheet" href="/timeline/topics.css?v={v}">
</head>
<body class="tw-topic-page" data-topic="{view}">
<header id="waybar" class="waybar" data-here="timeline"><a class="wb-logo" href="/">The Way</a><nav class="wb-right" aria-label="Sign in"><a class="wb-pill" href="/members/">Sign in</a></nav></header>
<main>
<nav class="tl-crumbs" aria-label="Breadcrumb"><a href="/">The Way</a> / <a href="/timeline/#topics">Timeline</a> / <span>{category}</span></nav>
<section class="tl-topic-hero">
<div class="tl-topic-text"><div class="eyebrow">Timeline · {category}</div><h1>{title}</h1><p>{lede}</p>
<p class="tl-topic-links"><a href="/timeline/#topics">← All timelines</a></p>
<div class="tl-money-links" aria-label="Money records for this topic"><span>Money records for this topic:</span> {money_links}</div>
<p class="tw-dates" id="tw-topic-dates" aria-live="polite"></p></div>
{figure}
</section>
<section class="tl-tt" id="topic-timeline" aria-labelledby="tt-h"><h2 id="tt-h">Timeline</h2><p class="tl-tt-lead">Loading the dated events…</p></section>
{skel}<footer><div><strong>THE WAY / MICHI INSTITUTE</strong> · Evidence-first civic research</div><div>This topic moved from the Money page to the Timeline section in December 2026. Its money lines are still in the <a href="/money-trail/">Money web</a>. No connection implies wrongdoing. <a href="/">MichiInstitute.com</a></div></footer>
</main>
{scripts}
<script src="/timeline/topic-timeline.js?v={v}"></script>
<script src="/members/waybar.js?v=80" defer></script>
</body>
</html>
'''.format(title=e(t['title']), lede=e(t['lede']), slug=t['slug'], view=t['view'], v=V, links=links, category=e(t['category']),
           money_links=money_links, figure=photos.figure_html(t['photo'], cls='tl-topic-photo', lazy=False), skel=skel,
           scripts='\n'.join(tags))


def topics_section():
    out = ['<!-- tw-topics -->', '<section class="tl-topics" id="topics" aria-labelledby="topics-h">',
           '<h2 id="topics-h" class="chap-h">Topic timelines</h2>',
           '<p class="lede">Each topic keeps its charts and comparisons, with its events in date order and links to the money records behind it.</p>',
           '<ul class="tl-cards">']
    for t in TOPICS:
        out.append('<li class="tl-card"><a class="tl-card-link" href="/timeline/%s/"><span class="tl-card-cat">%s</span><b>%s</b><span class="tl-card-text">%s</span></a>%s</li>' % (
            t['slug'], e(t['category']), e(t['title']), e(first_sentence(t['lede'])), photo_card(t)))
    out.append('</ul>')
    out.append('<h3 class="tl-sub">Money investigations with their own timeline</h3><ul class="tl-cards tl-cards-small">')
    for title, text, href, ph in MONEY_TIMELINES:
        out.append('<li class="tl-card"><a class="tl-card-link" href="%s"><span class="tl-card-cat">Money</span><b>%s</b><span class="tl-card-text">%s</span></a>%s</li>' % (
            e(href), e(title), e(text), photos.figure_html(ph, cls='tl-card-photo')))
    out.append('</ul></section>')
    out.append('<!-- /tw-topics -->')
    return '\n'.join(out)


def patch_index():
    p = 'site/timeline/index.html'
    src = read(p)
    block = topics_section()
    if '<!-- tw-topics -->' in src:
        src = re.sub(r'<!-- tw-topics -->.*?<!-- /tw-topics -->', lambda m: block, src, flags=re.S)
    else:
        anchor = '<section class="day" id="day"'
        src = src.replace(anchor, block + '\n\n' + anchor, 1)
    if 'topics.css' not in src:
        src = src.replace('<link rel="stylesheet" href="dates.css?v=1">', '<link rel="stylesheet" href="dates.css?v=1">\n<link rel="stylesheet" href="topics.css?v=%s">' % V, 1)
    write(p, src)


def tool_art():
    data = {}
    for k, key in TOOL_ART.items():
        p = photos.PHOTOS[key]
        data[k] = {f: p[f] for f in ('src', 'w', 'h', 'alt', 'author', 'license', 'license_url', 'page')}
    write('site/money-trail/tool-art.js',
          '// Built by tools/timeline/build_topic_pages.py (D330). Credited building photos for the Money page\'s Investigations cards.\n'
          '// From tools/government/photos.py: public domain or Creative Commons, checked on Wikimedia Commons, %s.\n'
          'window.TW_TOOL_ART = %s;\n' % (photos.CHECKED, json.dumps(data, ensure_ascii=False, separators=(',', ':'))))


def main():
    skel = skeleton()
    money_src = read('site/money-trail/index.html')
    for t in TOPICS:
        write('site/timeline/%s/index.html' % t['slug'], topic_page(t, skel, money_src))
    patch_index()
    tool_art()


if __name__ == '__main__':
    main()
