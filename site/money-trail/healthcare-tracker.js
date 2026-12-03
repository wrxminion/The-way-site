// D314 (Dec 2026): the Health care tracker tab (?view=healthcare). Medicare for All and the other universal health care
// bills in Congress, who has signed on, what cost studies say on both sides, what coverage looks like now, and the health
// industry money around the bills: lobbying reports that name Medicare for All, health industry lobbying on all issues,
// and health PAC gifts to members of Congress. Bills: GovInfo bill status files. Lobbying: lda.gov. PACs: FEC bulk files.
// Studies, polls and states: hand-checked in tools/money-trail/healthcare.json, each with its sources.
// Data: healthcare.js (window.TW_HEALTH), built by tools/money-trail/build_healthcare.py. Loaded after app.js.
// Text goes in with textContent; bar widths are set from script, so nothing needs inline styles or inline scripts.
(function () {
  'use strict';
  const H = window.TW_HEALTH;
  if (!H || typeof setView !== 'function') return;
  const box = document.getElementById('healthcare-view');
  if (!box) return;
  const M = H.meta, P = H.pacs, SN = H.sector_names;
  const el = (tag, cls, text) => { const d = document.createElement(tag); if (cls) d.className = cls; if (text != null) d.textContent = text; return d; };
  const ext = (text, href) => { const a = el('a', 'bud-src lob-src', text + ' ↗'); a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; };
  const n = x => Number(x).toLocaleString('en-US');
  const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const day = s => { const m = /^(\d{4})-(\d\d)(?:-(\d\d))?/.exec(s || ''); if (!m) return s || ''; return MON[+m[2] - 1] + (m[3] ? ' ' + (+m[3]) + ',' : '') + ' ' + m[1]; };
  const money = v => v >= 1e12 ? '$' + (v / 1e12).toFixed(1) + ' trillion' : v >= 1e9 ? '$' + (v / 1e9).toFixed(1) + ' billion' : v >= 1e6 ? '$' + (v / 1e6).toFixed(1) + ' million' : '$' + n(Math.round(v));
  const people = v => v >= 1e6 ? (v / 1e6).toFixed(1) + ' million' : n(v);
  const PARTY = { D: 'Democrat', R: 'Republican', I: 'Independent' };
  const seat = (p, st, d) => p + '-' + st + (d ? '-' + d : '');
  const KIND = { single: 'One national plan (Medicare for All)', state: 'Federal help for state plans', option: 'A public plan you could choose' };

  function section(title, id) { const s = el('section', 'lob-sec hc-sec'); if (id) s.id = id; s.append(el('h4', 'lob-h', title)); return s; }
  function stat(label, big, note, cls) { const s = el('div', 'lob-stat ' + (cls || '')); s.append(el('span', 'lob-box-label', label), el('b', 'lob-stat-n', big)); if (note) s.append(el('small', 'lob-box-note', note)); return s; }
  function bars(rows, cls, top) {
    // rows: [label, value, shown text]; one bar per row, longest = the biggest value (or top, for percents out of 100).
    const max = top || Math.max(1, ...rows.map(r => r[1]));
    const ul = el('ul', 'food-bars hc-bars');
    rows.forEach(([lab, v, shown]) => {
      const li = el('li'); li.append(el('span', 'food-bar-label', lab));
      const b = el('span', 'bud-bar food-bar' + (cls ? ' ' + cls : '')), i = el('i'); i.style.width = Math.max(0.5, Math.min(100, 100 * v / max)).toFixed(1) + '%'; b.append(i);
      li.append(b, el('b', 'food-bar-n', shown != null ? shown : n(v)));
      ul.append(li);
    });
    return ul;
  }
  function sources(list, lead) {
    const p = el('p', 'bud-small hc-srcs'); p.append(document.createTextNode((lead || 'Sources') + ': '));
    list.forEach(([t, u, primary], i) => { if (i) p.append(document.createTextNode(' · ')); p.append(ext((primary ? 'Primary: ' : '') + t, u)); });
    return p;
  }
  function labeled(label, text, cls) { const p = el('p', 'hc-line' + (cls ? ' ' + cls : '')); p.append(el('b', null, label + ': '), document.createTextNode(text)); return p; }

  // ---- One bill. The two Medicare for All bills also list health PAC money next to each name.
  let stateFilter = '';
  const lists = [];
  function cosList(b) {
    const wrap = el('details', 'hc-cos');
    const ids = new Set();
    wrap.append(el('summary', null, 'Everyone on the bill (' + n(b.cos.length + 1) + ')'));
    const ul = el('ul', 'hc-cos-list');
    const row = (r, role) => {
      const [bio, name, p, st, d, date, orig, gone] = r;
      const li = el('li', 'hc-cos-row'); li.dataset.st = st;
      const who = el('span', 'hc-cos-name'); who.append(el('b', null, name), document.createTextNode(' ' + seat(p, st, d)));
      li.append(who);
      li.append(el('span', 'hc-cos-when', role || ((orig ? 'Original cosponsor, ' : 'Joined ') + day(date))));
      const v = gone ? null : P.by_member[bio];
      if (v != null) li.append(el('span', 'hc-cos-money' + (v ? '' : ' none'), v ? money(v) : '$0'));
      if (gone) li.append(el('span', 'hc-cos-gone', 'No longer in the current members list'));
      ids.add(bio); ul.append(li);
    };
    row([b.sponsor[0], b.sponsor[1], b.sponsor[2], b.sponsor[3], b.sponsor[4], b.introduced, 1, 0], 'Sponsor');
    b.cos.forEach(r => row(r));
    wrap.append(ul);
    if (b.id === 'hr3069' || b.id === 's1506') wrap.append(el('p', 'bud-small', 'Dollar figure: gifts to this member from health industry PACs in the 2025 to 2026 election cycle (FEC files dated ' + day(M.fec_file_date) + '). How PACs were picked is under Limits.'));
    lists.push(ul);
    return wrap;
  }
  function applyState() {
    lists.forEach(ul => {
      let shown = 0;
      ul.querySelectorAll('.hc-cos-row').forEach(li => { const on = !stateFilter || li.dataset.st === stateFilter; li.hidden = !on; if (on) shown++; });
      let none = ul.querySelector('.hc-cos-none');
      if (!shown) { if (!none) { none = el('li', 'hc-cos-none lob-dim', 'No one from this state is on this bill.'); ul.append(none); } }
      else if (none) none.remove();
      if (stateFilter) ul.parentElement.open = true;
    });
  }
  function billCard(b) {
    const k = el('article', 'tracker-card bud-row lob-card hc-bill hc-' + b.kind); k.id = 'hc-bill-' + b.id;
    const head = el('div', 'lob-head');
    head.append(el('span', 'lob-kind hc-kind', KIND[b.kind]), el('h3', 'lob-name', b.label + ': ' + b.title));
    k.append(head);
    const top = el('div', 'hc-bill-top');
    const total = b.cos.length + 1;
    top.append(el('b', 'hc-big', n(b.cos.length)), el('span', 'hc-unit', 'cosponsors, plus the sponsor'));
    k.append(top);
    const parties = Object.entries(Object.assign({}, b.parties, { [b.sponsor[2]]: (b.parties[b.sponsor[2]] || 0) + 1 })).sort((a, c) => c[1] - a[1])
      .map(([p, c]) => c + ' ' + (PARTY[p] || p) + (c === 1 ? '' : 's')).join(', ');
    k.append(labeled('Sponsor', b.sponsor[1] + ' (' + seat(b.sponsor[2], b.sponsor[3], b.sponsor[4]) + '), introduced ' + day(b.introduced)));
    k.append(labeled('Who is on it', parties + (parties.includes(',') ? ' (' + n(total) + ' in all)' : '')));
    k.append(el('p', 'prm-head', b.what));
    const said = el('p', 'bud-small'); said.append(document.createTextNode('How the sponsors describe it: '), ext(b.said[0], b.said[1])); k.append(said);
    k.append(labeled('Latest action', day(b.latest[0]) + ': ' + b.latest[1], 'bud-small'));
    k.append(cosList(b));
    const act = el('div', 'bud-act'); act.append(ext('The bill on Congress.gov', b.url)); k.append(act);
    return k;
  }

  // ---- One cost study, with who wrote it and which way they lean, so readers can weigh it.
  function estimateCard(e) {
    const k = el('article', 'tracker-card bud-row lob-card hc-est hc-' + e.kind); k.id = 'hc-est-' + e.id;
    const head = el('div', 'lob-head');
    head.append(el('span', 'lob-kind hc-kind', e.who + ', ' + day(e.date)), el('h3', 'lob-name', e.title));
    k.append(head);
    k.append(el('p', 'hc-lean', e.lean));
    if (e.spend) k.append(labeled('All U.S. health spending', e.spend));
    if (e.fed) k.append(labeled('Federal spending', e.fed));
    if (e.admin) k.append(labeled('Paperwork and overhead', e.admin));
    if (e.lives) k.append(labeled('Lives', e.lives));
    k.append(labeled('Limits', e.limits, 'bud-small'));
    k.append(sources(e.sources));
    return k;
  }
  function adminCard(a) {
    const k = el('article', 'tracker-card bud-row lob-card hc-admin'); k.id = 'hc-admin-' + a.id;
    if (a.big) { const t = el('div', 'hc-bill-top'); t.append(el('b', 'hc-big', a.big), el('span', 'hc-unit', a.label)); k.append(t); }
    else k.append(el('h3', 'lob-name', a.label));
    k.append(el('p', 'hc-who', a.who + ', ' + day(a.date)));
    k.append(el('p', 'prm-head', a.text));
    k.append(el('p', 'hc-lean', a.lean));
    k.append(sources(a.sources));
    return k;
  }
  function stateCard(s) {
    const k = el('article', 'tracker-card bud-row lob-card hc-state'); k.id = 'hc-state-' + s.st.toLowerCase();
    const head = el('div', 'lob-head');
    head.append(el('span', 'lob-kind hc-kind', s.status), el('h3', 'lob-name', s.name));
    k.append(head);
    k.append(el('p', 'prm-head', s.text));
    if (s.sides) k.append(labeled('Both sides', s.sides, 'bud-small'));
    if (s.press_only) k.append(el('p', 'hc-press', 'From news reports only. This tracker has not yet read an official state record for this one.'));
    k.append(sources(s.sources));
    return k;
  }

  // A short piece of a lobbying report's issue text, around the words that name the bill, cut at word breaks.
  const NAMES = /medicare\s*for\s*all|single[\s-]*payer|H\.?\s?R\.?\s?3069|S\.?\s?1506/i;
  function snip(t) {
    t = String(t || '').replace(/\s+/g, ' ').trim();
    // The stored text is a window cut out of a longer report, so a first or last word can be cut in half: drop it.
    let pre = '', post = '';
    if (/^[a-z]/.test(t) && t.indexOf(' ') > 0) { t = t.slice(t.indexOf(' ') + 1); pre = '…'; }
    if (t.length >= 120 && /[A-Za-z]$/.test(t) && t.lastIndexOf(' ') > 0) { t = t.slice(0, t.lastIndexOf(' ')); post = '…'; }
    if (t.length <= 200) return pre + t + post;
    const m = NAMES.exec(t), at = m ? m.index : 0;
    let a = Math.max(0, at - 80), b = Math.min(t.length, at + 140);
    if (a > 0) { const sp = t.indexOf(' ', a); a = sp > 0 && sp < at ? sp + 1 : a; }
    if (b < t.length) { const sp = t.lastIndexOf(' ', b); b = sp > at ? sp : b; }
    return (a > 0 ? '…' : '') + t.slice(a, b) + (b < t.length ? '…' : '');
  }

  // ---- The page.
  let built = false;
  function render() {
    if (built) return;
    built = true;
    const area = el('div', 'tracker-area hc-area'); box.append(area);
    area.append(el('p', 'state-lead', 'Medicare for All and the other bills in Congress that would cover everyone or let anyone buy a public plan: who has signed on, what cost studies on each side say, what coverage looks like now, and the health industry money around these bills. Same rules for every bill, study, group and member.'));
    const rule = el('div', 'lob-rule');
    rule.append(el('strong', null, 'How something gets here: '), document.createTextNode('bills and cosponsors come straight from Congress’s own bill files. Lobbying and PAC money come from the official Senate and FEC filings. Every study, poll and state fact names who made it, whether they argue for or against, and at least two sources, one of them official or the study itself. Money next to a name is a record of a gift, not proof of why anyone voted or signed on.'));
    area.append(rule);

    const m4a = H.bills.find(b => b.id === 'hr3069'), s4a = H.bills.find(b => b.id === 's1506');
    const stats = el('div', 'lob-stats');
    if (m4a) stats.append(stat('House Medicare for All Act', n(m4a.cos.length), 'cosponsors of ' + m4a.label + ', plus its sponsor. ' + (s4a ? n(s4a.cos.length) + ' senators cosponsor ' + s4a.label + '.' : '')));
    stats.append(stat('Favor Medicare for All', H.polls.favor + '%', H.polls.who + ', ' + day(H.polls.field.split('/')[1]) + ' (' + H.polls.oppose + '% oppose).'));
    stats.append(stat('Uninsured all year', people(H.uninsured.people), H.uninsured.pct + '% of people in ' + H.uninsured.year + ', Census Bureau.', 'hc-stat-warm'));
    stats.append(stat('U.S. health spending', money(H.spending.total), H.spending.year + ', ' + money(H.spending.per_person) + ' per person, ' + H.spending.gdp_share + '% of the economy (CMS).'));
    area.append(stats);
    const jump = el('nav', 'hc-jump'); jump.setAttribute('aria-label', 'Sections on this page');
    [['hc-bills', 'Bills'], ['hc-cost', 'Cost studies'], ['hc-admin', 'Paperwork waste'], ['hc-now', 'Coverage now'], ['hc-money', 'Money'], ['hc-states', 'States'], ['hc-polls', 'Polls'], ['hc-limits', 'Limits']]
      .forEach(([id, t]) => { const a = el('a', 'lob-chip', t); a.href = '#' + id; a.addEventListener('click', ev => { ev.preventDefault(); const s = document.getElementById(id); if (s) s.scrollIntoView({ block: 'start', behavior: 'smooth' }); history.replaceState(null, '', '?view=healthcare#' + id); }); jump.append(a); });
    area.append(jump);

    // ---- Bills.
    const bs = section('The bills in Congress now', 'hc-bills');
    bs.append(el('p', 'bud-small', 'Three kinds of bill: one national plan for everyone (Medicare for All), federal money for states that build their own plans, and a public plan people could choose instead of private insurance. Cosponsor counts are as of ' + day(M.bills_read) + '. None of these bills has had a committee vote in this Congress.'));
    const pick = el('label', 'hc-pick'); pick.append(document.createTextNode('Show members from one state: '));
    const sel = el('select', 'hc-select'); sel.append(new Option('All states', ''));
    const states = [...new Set(H.bills.flatMap(b => [b.sponsor[3], ...b.cos.map(r => r[3])]))].sort();
    states.forEach(s => sel.append(new Option(s, s)));
    sel.addEventListener('change', () => { stateFilter = sel.value; applyState(); });
    pick.append(sel); bs.append(pick);
    const bl = el('div', 'lob-cards bud-list hc-grid'); H.bills.forEach(b => bl.append(billCard(b))); bs.append(bl);
    area.append(bs);

    // ---- Cost studies.
    const cs = section('What would it cost? Studies on both sides', 'hc-cost');
    cs.append(el('p', 'bud-small', 'Every number below is a model, not a bill score. They disagree mostly about how much doctors, hospitals and drug makers would be paid, how much more care people would use once it is free, and which benefits are added. Most find total U.S. health spending would fall or stay close to today while federal spending rises by trillions, because taxes would replace the premiums people and employers pay now.'));
    const cl = el('div', 'lob-cards bud-list hc-grid'); H.estimates.forEach(e => cl.append(estimateCard(e))); cs.append(cl);
    area.append(cs);

    // ---- Administrative waste.
    const as = section('How much goes to paperwork?', 'hc-admin');
    as.append(el('p', 'bud-small', 'Supporters say one public plan would cut billing and insurance overhead. Here are the main studies, who wrote them, and the main argument against. CBO found lower insurer overhead in every design it tested; how much doctors and hospitals would also save is where studies differ most.'));
    const al = el('div', 'lob-cards bud-list hc-grid'); H.admin.forEach(a => al.append(adminCard(a))); as.append(al);
    area.append(as);

    // ---- Coverage now.
    const ns = section('Who pays for care now, and who has no coverage', 'hc-now');
    ns.append(el('p', 'bud-small', 'U.S. health spending in ' + H.spending.year + ' was ' + money(H.spending.total) + ', up ' + H.spending.growth + '% in one year. The biggest payers:'));
    ns.append(bars(H.spending.parts.map(([lab, v, sh]) => [lab, v, money(v) + ' (' + sh + '%)'])));
    ns.append(sources(H.spending.sources));
    ns.append(el('h5', 'prm-h', 'People without health insurance'));
    ns.append(el('p', 'prm-head', people(H.uninsured.people) + ' people (' + H.uninsured.pct + '%) in ' + H.uninsured.year + '. ' + H.uninsured.text));
    ns.append(sources(H.uninsured.sources));
    const L = H.law_2025;
    ns.append(el('h5', 'prm-h', L.title));
    ns.append(el('p', 'prm-head', L.text));
    ns.append(el('p', 'bud-small', L.more));
    ns.append(sources(L.sources));
    const sides = el('div', 'hc-sides');
    L.sides.forEach(([who, text, src]) => { const d = el('div', 'hc-side'); d.append(el('b', 'hc-side-h', who), el('p', 'bud-small', text), sources(src)); sides.append(d); });
    ns.append(sides);
    area.append(ns);

    // ---- Money.
    const ms = section('The money around the bills', 'hc-money');
    ms.append(el('h5', 'prm-h', 'Lobbying reports that name Medicare for All, 2025 to ' + M.lda_read.slice(0, 4)));
    ms.append(el('p', 'bud-small', n(M.lda_filings || H.lda_filings) + ' quarterly lobbying reports from ' + H.lda.length + ' groups name Medicare for All, H.R. 3069, S. 1506 or single payer. A report lists every issue a group lobbied on, so its dollar total is not all about this bill. The side shown is only what the report itself writes.'));
    const SIDE = { support: ['Report says it supports', 'hc-for'], none: ['Names the bill, writes no side', 'hc-none'], oppose: ['Report says it opposes', 'hc-against'] };
    const ll = el('ul', 'hc-lda');
    H.lda.forEach(c => {
      const li = el('li', 'hc-lda-row');
      const [t, cls] = c.aside ? ['Mentions single payer only about a drug pricing model', 'hc-none'] : SIDE[c.stance];
      li.append(el('span', 'hc-badge ' + cls, t));
      li.append(el('b', 'hc-lda-name', c.client));
      li.append(el('span', 'hc-lda-q', n(c.n) + ' quarter' + (c.n === 1 ? '' : 's') + ' (' + c.q[0] + (c.n > 1 ? ' to ' + c.q[c.q.length - 1] : '') + ')' + (c.reg.length && c.reg[0] !== c.client ? ', filed by ' + c.reg.join(', ') : '')));
      li.append(el('q', 'hc-lda-text', snip(c.text[0])));
      li.append(ext('Latest report', c.url));
      ll.append(li);
    });
    ms.append(ll);

    // Health industry lobbying on every issue.
    const LB = H.lobby, LS = LB.sectors;
    const LOB = {}; ((window.TW_LOBBYING && window.TW_LOBBYING.clients) || []).forEach(c => { LOB[c.n.toUpperCase()] = c.s; });
    ms.append(el('h5', 'prm-h', 'Health industry lobbying on all issues, 2025 to ' + LB.meta.through));
    ms.append(el('p', 'bud-small', 'What health groups reported spending on federal lobbying, on every issue, not only Medicare for All: ' + money(LB.total[0] + LB.total[1]) + ' in all. Taken from the Lobbying tracker’s ' + n(LB.meta.clients_listed) + ' biggest spenders, sorted by the same name lists as the PACs below.'));
    const secKeys = Object.keys(LS).sort((a, b) => (LS[b].t25 + LS[b].t26) - (LS[a].t25 + LS[a].t26));
    ms.append(bars(secKeys.map(s => [SN[s], LS[s].t25 + LS[s].t26, money(LS[s].t25 + LS[s].t26)]), 'hc-bar-lob'));
    const ld = el('div', 'hc-lob-top');
    secKeys.forEach(s => {
      const d = el('details', 'food-other'); d.append(el('summary', null, 'Biggest spenders: ' + SN[s] + ' (' + n(LS[s].n) + (LS[s].n === 1 ? ' group)' : ' groups)')));
      const ul = el('ul', 'hc-top');
      LS[s].top.forEach(([name, a, b]) => {
        const li = el('li'); const slug = LOB[name.toUpperCase()];
        if (slug) { const a2 = el('a', 'hc-top-name', name); a2.href = '?view=lobbying#lobby-' + slug; li.append(a2); } else li.append(el('span', 'hc-top-name', name));
        li.append(el('b', 'hc-top-n', money(a + b))); ul.append(li);
      });
      d.append(ul); ld.append(d);
    });
    ms.append(ld);

    // Health PACs.
    ms.append(el('h5', 'prm-h', 'Health industry PAC gifts to members of Congress, 2025 to 2026'));
    ms.append(el('p', 'bud-small', n(P.count) + ' health industry PACs gave ' + money(P.total) + ' directly to candidates in this election cycle, as filed with the FEC by ' + day(M.fec_file_date) + '. By who sponsors the PAC:'));
    ms.append(bars(Object.keys(P.sectors).sort((a, b) => P.sectors[b] - P.sectors[a]).map(s => [SN[s], P.sectors[s], money(P.sectors[s])]), 'hc-bar-pac'));
    const C = P.compare;
    ms.append(el('h5', 'prm-h', 'Do Medicare for All sponsors get less health PAC money?'));
    ms.append(el('p', 'bud-small', 'Health PAC gifts to each current member, 2025 to 2026, by group. The median is the middle member, so a few very large totals do not pull it. “Corporate” leaves out the PACs of doctors’ and nurses’ groups and unions and counts drug makers, insurers, hospitals and device makers. This shows a pattern, not a reason: committee seats, party leadership and close races also bring PAC money.'));
    const tw = el('div', 'hc-tablewrap'); const tb = el('table', 'hc-table');
    const thead = el('thead'), hr = el('tr');
    ['Group', 'Members', 'Median', 'Average', 'Took no corporate health PAC money'].forEach(t => hr.append(el('th', t === 'Average' ? 'hc-avg' : null, t)));
    thead.append(hr); tb.append(thead);
    const tbody = el('tbody');
    [['house_on', 'House: on the Medicare for All Act'], ['house_off_d', 'House: other Democrats'], ['house_off_r', 'House: Republicans'],
     ['senate_on', 'Senate: on the Medicare for All Act'], ['senate_off_d', 'Senate: other Democrats and independents'], ['senate_off_r', 'Senate: Republicans']].forEach(([k, lab]) => {
      const g = C[k]; if (!g) return;
      const tr = el('tr', k.endsWith('_on') ? 'hc-on' : '');
      tr.append(el('th', null, lab), el('td', null, n(g.n)), el('td', 'hc-num', money(g.median)), el('td', 'hc-avg', money(g.avg)), el('td', null, n(g.corp_zero) + ' of ' + n(g.n)));
      tbody.append(tr);
    });
    tb.append(tbody); tw.append(tb); ms.append(tw);
    ms.append(el('p', 'bud-small lob-dim', 'House counts include nonvoting delegates. Members who left Congress after signing on are not counted.'));

    ms.append(el('h5', 'prm-h', 'The 15 members who got the most health PAC money'));
    ms.append(el('p', 'bud-small', 'Ranked by total health PAC gifts, 2025 to 2026, whatever their party or stand on these bills.'));
    const tm = el('ol', 'hc-top hc-top-members');
    P.top_members.forEach(([bio, name, c, p, st, v, on]) => {
      const li = el('li'); li.append(el('span', 'hc-top-name', name + ' (' + (c === 'sen' ? 'Senate' : 'House') + ', ' + p + '-' + st + ')'));
      if (on) li.append(el('span', 'hc-badge hc-for', 'On the Medicare for All Act'));
      li.append(el('b', 'hc-top-n', money(v))); tm.append(li);
    });
    ms.append(tm);
    const tp = el('details', 'food-other'); tp.append(el('summary', null, 'The 20 health PACs that gave candidates the most'));
    const tpl = el('ol', 'hc-top');
    P.top.forEach(([name, s, v, nc]) => { const li = el('li'); li.append(el('span', 'hc-top-name', name + ' · ' + SN[s] + ' · ' + n(nc) + ' candidates'), el('b', 'hc-top-n', money(v))); tpl.append(li); });
    tp.append(tpl); ms.append(tp);
    area.append(ms);

    // ---- States.
    const ss = section('States trying their own plans', 'hc-states');
    ss.append(el('p', 'bud-small', 'Several states have tried to cover everyone on their own. Most efforts stopped over how to pay for them.'));
    const sl = el('div', 'lob-cards bud-list hc-grid'); H.states.forEach(s => sl.append(stateCard(s))); ss.append(sl);
    area.append(ss);

    // ---- Polls.
    const Q = H.polls;
    const ps = section('What people say in polls', 'hc-polls');
    ps.append(el('p', 'prm-head', Q.who + ', ' + day(Q.field.split('/')[0]) + ' to ' + day(Q.field.split('/')[1]) + ', ' + n(Q.n) + ' adults: ' + Q.favor + '% favor and ' + Q.oppose + '% oppose.'));
    ps.append(el('p', 'bud-small hc-q', 'The question: “' + Q.question + '”'));
    ps.append(el('h5', 'prm-h', 'Favor, by party'));
    ps.append(bars(Q.by_party.map(([p, v]) => [p, v, v + '%']), 'hc-bar-poll', 100));
    ps.append(el('h5', 'prm-h', 'Favor, over time (same pollster)'));
    ps.append(bars(Q.trend.map(([d, v]) => [day(d), v, v + '%']), 'hc-bar-poll', 100));
    ps.append(el('h5', 'prm-h', 'Favor after hearing that Medicare for All would…'));
    ps.append(el('p', 'bud-small', 'Support moves a lot depending on what people hear about it, on both sides.'));
    ps.append(bars(Q.arguments.map(([t, v]) => [t, v, v + '%']), 'hc-bar-poll', 100));
    ps.append(sources(Q.sources));
    area.append(ps);

    // ---- Limits and sources.
    const lim = section('What this tracker cannot show yet', 'hc-limits');
    M.limits.forEach(t => lim.append(el('p', 'bud-small', t)));
    area.append(lim);
    const src = el('p', 'bud-note'); src.append(document.createTextNode('Bills read ' + day(M.bills_read) + ', lobbying reports read ' + day(M.lda_read) + ', facts checked ' + day(M.checked) + '. Data sources: '));
    M.sources.forEach(([t, u], i) => { if (i) src.append(document.createTextNode(' · ')); src.append(ext(t, u)); });
    area.append(src);
  }
  function openId(id) {
    setView('healthcare');
    const c = document.getElementById(id);
    if (c) { c.classList.add('on'); c.scrollIntoView({ block: 'start' }); setTimeout(() => c.classList.remove('on'), 2400); }
  }
  const base = setView;
  setView = function (v) {
    base(v);
    box.hidden = v !== 'healthcare';
    if (v === 'healthcare') { $('#feed-title').textContent = 'The health care tracker'; $('#feed-sub').textContent = 'Medicare for All and other universal health care bills, the cost studies on each side, and the money around them'; render(); }
  };
  const q = new URLSearchParams(location.search);
  if (q.get('view') === 'healthcare') {
    setView('healthcare');
    if (/^#hc-[a-z0-9-]+$/.test(location.hash)) openId(location.hash.slice(1));
  }
})();
