// D305 (Nov 2026): the Lobbyist search tab (?view=lobbyists, ?view=lobbyists&q=carol+bush). Find any person by name in
// every 2025-2026 federal lobbying report and registration, and in the state lobbyist lists the tab has, with the firms
// and clients each list names. Data: lobbyists.js (window.TW_LOBBYISTS), built by tools/money-trail/build_lobbyists.py,
// loaded only when the tab opens. Loaded after app.js. Text goes in with textContent. Uses the lob- styles from D299.
(function () {
  'use strict';
  if (typeof setView !== 'function') return;
  const box = document.getElementById('lobbyists-view');
  if (!box) return;
  const el = (tag, cls, text) => { const d = document.createElement(tag); if (cls) d.className = cls; if (text != null) d.textContent = text; return d; };
  const ext = (text, href) => { const a = el('a', 'bud-src lob-src', text + ' ↗'); a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; };
  const n = x => Number(x).toLocaleString('en-US');
  const end = t => String(t).replace(/[.\s]+$/, '') + '.';
  const plain = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const FED_SEARCH = 'https://lda.gov/filings/public/filing/search/';
  const PAGE = 20;
  let L = null, loading = false, failed = false, built = false, q = '', where = 'all', shown = PAGE, people = [];

  // lobbyists.js holds the federal list and the names of the state files (lobbyists-s1.js and so on), which load together.
  const parts = [];
  window.TW_LOBBYISTS_PART = x => parts.push(x);
  const addScript = (src, ok, bad) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = bad; document.head.appendChild(s); };
  function load(done) {
    if (L || failed) { done(); return; }
    if (loading) return;
    loading = true;
    const fail = () => { loading = false; failed = true; done(); };
    addScript('lobbyists.js?v=d305', () => {
      const M = window.TW_LOBBYISTS && window.TW_LOBBYISTS.meta;
      if (!M) { fail(); return; }
      let left = M.parts.length + 1;
      const one = () => { if (--left === 0) { loading = false; prep(); done(); } };
      addScript('lobbyist-money.js?v=d306', one, one);
      M.parts.forEach(f => addScript(f + '?v=d305', one, fail));
    }, fail);
  }
  // One flat list of people: where, name, plain name words, firms, clients and the rest of the row.
  function prep() {
    L = window.TW_LOBBYISTS;
    const S = L.S;
    L.states = [];
    parts.forEach(x => x.states.forEach(st => { st.rows.forEach(r => { r[1] = r[1].map(i => x.S[i]); }); L.states.push(st); }));
    const order = new Map(L.meta.states.map((s, i) => [s[0], i]));
    L.states.sort((a, b) => order.get(a.st) - order.get(b.st));
    L.fed.forEach(r => people.push({ w: 'US', nm: r[0], k: plain(r[0]), f: r[1].map(i => S[i]), fn: r[2], c: r[3].map(i => S[i]), cn: r[4], r: r[5], g: r[6], y: r[7], j: r[8] }));
    L.states.forEach(st => st.rows.forEach(r => people.push({ w: st.st, nm: r[0], k: plain(r[0]), c: r[1], cn: r[1].length, s: r[2], t: r[3], id: r[4], f: [], fn: 0 })));
    people.forEach(p => { p.kw = p.k.split(' '); p.o = plain(p.f.join(' ') + ' ' + p.c.join(' ')); });
    STMAP = new Map(L.states.map(s => [s.st, s]));
  }
  let STMAP = new Map();
  // A name matches when every word typed starts a word of the name, in any order: "carol bush" finds "BUSH, CAROL" and
  // "Carol A. Bush". Otherwise a client or firm name that holds the words typed, in order, also matches.
  function find() {
    const t = plain(q);
    if (t.length < 2) return [];
    const words = t.split(' ');
    const out = [];
    for (const p of people) {
      if (where === 'US' ? p.w !== 'US' : where === 'ST' ? p.w === 'US' : where !== 'all' && p.w !== where) continue;
      if (words.every(w => p.kw.some(x => x.startsWith(w)))) out.push([2, p]);
      else if (t.length >= 3 && p.o.includes(t)) out.push([1, p]);
    }
    out.sort((a, b) => b[0] - a[0] || (a[1].w === 'US' ? 0 : 1) - (b[1].w === 'US' ? 0 : 1) || a[1].nm.localeCompare(b[1].nm));
    return out;
  }
  function line(label, text) { const li = el('li'); li.append(el('b', null, label), document.createTextNode(text)); return li; }

  // D306: money for each result. Lobbyist lists name who lobbies for whom, not pay, so the card shows what the site already
  // has for the clients (federal lobbying, federal contracts, company PACs, lines in the Money web), links to look up the
  // person's own political giving on FEC.gov, and a button that puts the person in the Money web as a dot.
  // Clients are matched by name with the company words (Inc, LLC, Corp and so on) taken off; the record is the check.
  const CO_WORDS = /\b(INC|INCORPORATED|LLC|L L C|LLP|LP|PLLC|PC|CORP|CORPORATION|CO|COMPANY|LTD|LIMITED|THE|HOLDINGS|HOLDING)\b/g;
  const ck = s => plain(String(s || '').replace(/\s*\([^)]*\)\s*$/, '')).toUpperCase().replace(CO_WORDS, ' ').replace(/[^A-Z0-9]/g, '');
  const FEC_GIVE = 'https://www.fec.gov/data/receipts/individual-contributions/';
  let MIX = null;
  const BYID = new Map();
  function moneyIndex() {
    if (MIX) return MIX;
    MIX = new Map();
    const add = (name, kind, val) => { const k = ck(name); if (k.length < 4) return; let o = MIX.get(k); if (!o) MIX.set(k, o = {}); (o[kind] = o[kind] || []).push(val); };
    const LB = window.TW_LOBBYING;
    if (LB) { LB.clients.forEach(c => add(c.n, 'lob', [c.n, c.a[0], c.a[1]])); (LB.more || []).forEach(r => add(r[0], 'lob', [r[0], r[1], r[2]])); }
    const CT = window.TW_CONTRACTS;
    if (CT) {
      ['fy25', 'fy26'].forEach(fy => (CT.fed[fy] || []).forEach(c => new Set([c.n].concat(c.names || [])).forEach(nm => add(nm, 'con', [c.n, fy, c.a]))));
      (CT.ice || []).forEach(c => new Set([c.n].concat(c.names || [])).forEach(nm => add(nm, 'ice', [c.n, c.a])));
      (CT.ice_more || []).forEach(r => add(r[0], 'ice', [r[0], r.slice(1, 4)]));
      Object.values(CT.pacs || {}).forEach(x => { if (x.org) add(x.org, 'pac', [x.n, x.rc, x.gv, x.thru]); });
    }
    const CP = window.TW_COMPANIES;
    if (CP) CP.companies.forEach(c => { if (c.pac && c.pac.committees && c.pac.committees.length) add(c.name, 'pac', [c.pac.committees.map(m => m.name).join(' and '), c.pac.receipts, c.pac.gave, c.pac.committees[0].through]); });
    // The Money web name each client goes by (the one with the most lines when two share a key).
    const lines = new Map();
    for (const e of [...networkVerified, ...networkContext]) for (const nm of [e.from_name, e.to_name]) if (nm) lines.set(nm, (lines.get(nm) || 0) + 1);
    const best = new Map();
    lines.forEach((c, nm) => { const k = ck(nm); if (k.length >= 4 && (!best.has(k) || c > lines.get(best.get(k)))) best.set(k, nm); });
    best.forEach((nm, k) => { let o = MIX.get(k); if (!o) MIX.set(k, o = {}); o.web = nm; });
    for (const e of [...networkVerified, ...networkContext]) { if (/^fec:C/.test(e.from_entity_id || '') && !BYID.has(e.from_entity_id)) BYID.set(e.from_entity_id, e.from_name); if (/^fec:C/.test(e.to_entity_id || '') && !BYID.has(e.to_entity_id)) BYID.set(e.to_entity_id, e.to_name); }
    return MIX;
  }
  const yr = (a, b) => { const t = ((window.TW_LOBBYING || {}).meta || {}).through; return [a ? bigMoney(a) + ' in 2025' : '', b ? bigMoney(b) + ' in 2026' + (t ? ' (through ' + t + ')' : '') : ''].filter(Boolean).join(' and '); };
  function clientMoney(name) {
    const o = moneyIndex().get(ck(name));
    if (!o) return null;
    const bits = [];
    if (o.lob) { const [nm, a, b] = o.lob.reduce((x, y) => (y[1] + y[2] > x[1] + x[2] ? y : x)); if (a || b) bits.push('federal lobbying ' + yr(a, b) + (ck(nm) === ck(name) && nm.toUpperCase() !== String(name).toUpperCase() ? ' (as ' + nm + ')' : '')); }
    if (o.con) { const by = {}; o.con.forEach(([, fy, a]) => { by[fy] = Math.max(by[fy] || 0, a || 0); }); const t = ['fy25', 'fy26'].filter(f => by[f]).map(f => bigMoney(by[f]) + ' in fiscal year 20' + f.slice(2)); if (t.length) bits.push('federal contracts ' + t.join(' and ')); }
    if (o.ice) { const a = o.ice[0][1] || []; const t = a.map((v, i) => v ? bigMoney(v) + ' in fiscal year ' + (2025 + i) : '').filter(Boolean); if (t.length) bits.push('ICE contracts ' + t.join(' and ')); }
    if (o.pac) { const [nm, rc, gv, thru] = o.pac[0]; bits.push('company PAC ' + nm + ': raised ' + bigMoney(rc || 0) + ' and gave ' + bigMoney(gv || 0) + (thru ? ' through ' + thru : '')); }
    let web = null;
    if (o.web) { const m = (typeof cardMoney === 'function' ? cardMoney(false) : new Map()).get(norm(o.web)); if (m && m.lines) { web = o.web; bits.push(n(m.lines) + ' line' + (m.lines === 1 ? '' : 's') + ' in the Money web' + (m.item ? ', ' + bigMoney(m.item) + ' from filings' : '')); } }
    return bits.length ? { bits, web } : null;
  }
  // D306: the person's own money, from tools/money-trail/build_lobbyist_money.py (lobbyist-money.js).
  const OWN = p => { const X = window.TW_LOBBYIST_MONEY; return X ? X.P[p.w + '|' + p.k] || null : null; };
  const cmName = id => { const X = window.TW_LOBBYIST_MONEY; return (X && X.meta.cmte[id]) || id; };
  const when = (a, b) => { const f = s => new Date(s + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', year: 'numeric' }); return a === b ? f(a) : f(a) + ' to ' + f(b); };
  const tops = (xs, f) => xs.map(f).join(' · ');
  const STATE_PAY = {
    OK: (r, st) => 'Spent on state officials (gifts, meals, events) in ' + r[0] + ': ' + bigMoney(r[1]) + ', ' + n(r[2]) + ' item' + (r[2] === 1 ? '' : 's') + (r[3].length ? '. Largest: ' + tops(r[3], x => (x[0] || 'no single person named') + ' ' + bigMoney(x[1])) : ''),
    WA: (r, st) => 'Paid in ' + r[0] + ' (pay and expenses on the monthly L2 reports): ' + bigMoney(r[1]) + (r[3] ? ', of which expenses ' + bigMoney(r[3]) : '') + (r[4].length ? '. From ' + (r[5] > 1 ? n(r[5]) + ' employers, largest: ' : '') + tops(r[4], x => x[0] + ' ' + bigMoney(x[1])) : ''),
    CO: (r, st) => 'Income from clients in ' + r[0] + ': ' + bigMoney(r[2]) + (r[3] ? ', and spent ' + bigMoney(r[3]) : '') + (r[4].length ? '. From ' + (r[5] > 1 ? n(r[5]) + ' clients, largest: ' : '') + tops(r[4], x => x[0] + ' ' + bigMoney(x[1])) : '')
  };
  function ownPart(p, st, ul) {
    const o = OWN(p), X = window.TW_LOBBYIST_MONEY;
    if (!X) { ul.append(el('li', 'lob-dim', 'The money file did not load. Please reload the page.')); return; }
    const li = el('li');
    if (o && o.f) {
      const [tot, cnt, shared, occ, rc, a, b, top] = o.f;
      li.append(el('b', null, 'Own federal political giving: '), document.createTextNode(bigMoney(tot) + ' in ' + n(cnt) + ' gift' + (cnt === 1 ? '' : 's') + ' to ' + n(rc) + ' committee' + (rc === 1 ? '' : 's') + ', ' + when(a, b) + '. Largest: ' + tops(top.slice(0, 4), x => cmName(x[0]) + ' ' + bigMoney(x[1])) + '. '));
    } else li.append(el('b', null, 'Own federal political giving: '), document.createTextNode('none found for 2025 and 2026. '));
    li.append(ext('FEC.gov, by name', FEC_GIVE + '?contributor_name=' + encodeURIComponent(p.nm)));
    ul.append(li);
    if (o && o.f && o.f[2]) ul.append(el('li', 'lob-dim', 'Another lobbyist on these lists has the same first and last name, so some of these gifts may be theirs.'));
    if (o && o.f && o.f[3]) ul.append(el('li', 'lob-dim', 'Matched because the giver\'s job is listed as lobbyist, not by a client or firm name.'));
    if (st && X.meta.gift_states.includes(st.st)) {
      const li2 = el('li'); li2.append(el('b', null, 'Own ' + st.name + ' campaign giving: '));
      if (o && o.o) { const [tot, cnt, rc, a, b, top] = o.o; li2.append(document.createTextNode(end(bigMoney(tot) + ' in ' + n(cnt) + ' gift' + (cnt === 1 ? '' : 's') + ' to ' + n(rc) + ' candidate' + (rc === 1 ? '' : 's') + ' or committee' + (rc === 1 ? '' : 's') + ', ' + when(a, b) + '. Largest: ' + tops(top.slice(0, 4), x => x[0] + ' ' + bigMoney(x[2]))))); }
      else li2.append(document.createTextNode('none found for 2025 and 2026 with a matching employer or job.'));
      ul.append(li2);
    }
    if (st && X.meta.pay_states.includes(st.st)) {
      if (o && o.s) o.s.forEach(r => ul.append(line(st.name + ' reports: ', end(STATE_PAY[st.st](r, st)))));
      else ul.append(line(st.name + ' reports: ', st.st === 'OK' ? 'no spending on state officials filed under this name for 2025 and 2026.' : 'no pay or spending filed under this name for 2025 and 2026.'));
    }
  }
  // The person as a dot in the Money web, with a line to each client (and, for federal lobbyists, each firm).
  const added = new Set();
  function toWeb(p, st, quiet) {
    const who = p.nm.toUpperCase() + ' (LOBBYIST, ' + (st ? st.name.toUpperCase() : 'FEDERAL') + ')';
    if (!added.has(who)) {
      added.add(who);
      const src = st ? (p.id && st.link ? st.link.replace('{id}', encodeURIComponent(p.id)) : st.page) : FED_SEARCH;
      const list = st ? st.name + ' lobbyist list (' + st.agency + ')' : 'federal lobbying reports and registrations for 2025 and 2026';
      const date = st ? st.fetched || '' : '';
      const one = (to, i, how) => {
        const cm = clientMoney(to), name = (cm && cm.web) || (moneyIndex().get(ck(to)) || {}).web || to.toUpperCase();
        networkContext.push({ id: 'LOBBYIST-' + p.w + '-' + plain(p.nm).replace(/ /g, '-') + '-' + how + i, from_name: who, from_entity_id: '', to_name: name, to_entity_id: '',
          date, date_kind: 'list_checked', edge_type: how === 'F' ? 'lobbyist_listed_by_firm_nonfinancial' : 'lobbyist_for_client_nonfinancial', confidence: 'official lobbyist list',
          source_url: src, jurisdiction: p.w, amount_usd: null, record_kind: 'graph', tier: 'context',
          notes: p.nm + (how === 'F' ? ' is listed as a lobbyist by ' : ' is listed as a lobbyist for ') + to + ' in the ' + list + '. A lobbyist list says who lobbies for whom, not what anyone was paid, so this line carries no money.' });
      };
      p.c.slice(0, 12).forEach((c, i) => one(c, i, 'C'));
      p.f.slice(0, 3).forEach((f, i) => one(f, i, 'F'));
      // Their own money, added up per recipient. Kept as reported totals, so they are never added to the filings already in the web.
      const o = OWN(p), base = 'LOBBYIST-' + p.w + '-' + plain(p.nm).replace(/ /g, '-') + '-';
      const put = (x, i) => networkContext.push(Object.assign({ id: base + i, from_entity_id: '', to_entity_id: '', jurisdiction: p.w, record_kind: 'graph', tier: 'reported' }, x));
      if (o && o.f) o.f[7].forEach(([id, amt, cnt], i) => put({ from_name: who, to_name: BYID.get('fec:' + id) || cmName(id), to_entity_id: 'fec:' + id, amount_usd: amt, date: o.f[6], date_kind: 'gifts_added_up_NOT_one_payment',
        edge_type: 'lobbyist_own_contributions_reported_aggregate', confidence: 'FEC bulk file, matched by name and employer or job', source_url: FEC_GIVE + '?contributor_name=' + encodeURIComponent(p.nm) + '&committee_id=' + id,
        notes: n(cnt) + ' gift' + (cnt === 1 ? '' : 's') + ' from ' + p.nm + ' to ' + cmName(id) + ', 2025 and 2026, added up, as filed with the FEC. Matched by name and an employer that is one of this lobbyist\'s clients or firms, or a job that says lobbyist.' }, 'FEC' + i));
      if (o && o.o) o.o[5].forEach(([rc, ty, amt, cnt], i) => put({ from_name: who, to_name: rc + ' (' + (st ? st.name.toUpperCase() : '') + ' ' + String(ty).toUpperCase() + ')', amount_usd: amt, date: o.o[4], date_kind: 'gifts_added_up_NOT_one_payment',
        edge_type: 'lobbyist_own_state_contributions_reported_aggregate', confidence: 'state bulk file, matched by name and employer or job', source_url: (window.TW_LOBBYIST_MONEY.meta.sources[2] || [])[1] || '',
        notes: n(cnt) + ' gift' + (cnt === 1 ? '' : 's') + ' from ' + p.nm + ' to ' + rc + ', 2025 and 2026, added up, as filed with the ' + (st ? st.agency : 'state') + '.' }, 'OKG' + i));
      if (o && o.s && st && st.st !== 'OK') o.s.forEach(r => r[4].forEach(([c, amt], i) => { const nm = (moneyIndex().get(ck(c)) || {}).web || c.toUpperCase();
        put({ from_name: nm, to_name: who, amount_usd: amt, date: r[0], date_kind: 'year_total_NOT_one_payment', edge_type: 'lobbyist_pay_reported_aggregate', confidence: st.name + ' lobbyist reports',
          source_url: window.TW_LOBBYIST_MONEY.meta.sources[st.st === 'WA' ? 3 : 4][1], notes: 'What ' + p.nm + ' reported from ' + c + ' in ' + r[0] + ' on the ' + st.name + ' lobbyist reports, added up for the year.' }, 'PAY' + r[0] + '-' + i); }));
      Object.keys(flcCache).forEach(k => delete flcCache[k]);
      if (typeof cardCache === 'object') Object.keys(cardCache).forEach(k => delete cardCache[k]);
    }
    graphHub = who; if (!hubs.includes(who)) { hubs.push(who); prepareHubRefresh(); }
    $('#hub').value = who; graphScale = 1;
    history.replaceState(null, '', '?view=network');
    setView('network');
    const c = document.querySelector('.center-panel'); if (c && !quiet) c.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }
  function moneyPart(p, st) {
    const box = el('div', 'lobs-money');
    box.append(el('h5', 'lobs-money-h', 'Money'));
    const ul = el('ul', 'lob-list');
    const seen = new Set(), found = [];
    p.c.slice(0, 12).forEach(c => { const k = ck(c); if (seen.has(k)) return; seen.add(k); const m = clientMoney(c); if (m) found.push([c, m]); });
    found.forEach(([c, m]) => ul.append(line(c + ': ', end(m.bits.join(' · ')))));
    const who = st ? (st.whos || 'clients').toLowerCase() : 'clients';
    if (!found.length && p.c.length) ul.append(el('li', 'lob-dim', 'No money found for ' + (p.c.length === 1 ? 'this ' + (st ? (st.who || 'client').toLowerCase() : 'client') : 'these ' + who) + ' in what this site holds: federal lobbying reports for 2025 and 2026, federal and ICE contracts, company PACs, and every line in the Money web.'));
    if (found.length) ul.append(el('li', 'lob-dim', 'Matched by name. Check the record before you rely on it.'));
    ownPart(p, st, ul);
    const li = el('li');
    const firstClient = p.c[0] && String(p.c[0]).split('/')[0].replace(/[,.]?\s*\b(INC|LLC|CORP|CORPORATION|CO|LTD)\b\.?$/i, '').trim();
    if (firstClient) { li.append(el('b', null, 'Giving by people who work for a client: ')); li.append(ext(firstClient + ' (FEC.gov)', FEC_GIVE + '?contributor_employer=' + encodeURIComponent(firstClient))); }
    if (firstClient) ul.append(li);
    const X = window.TW_LOBBYIST_MONEY;
    ul.append(el('li', 'lob-dim', (st ? (X && X.meta.pay_states.includes(st.st) ? '' : 'What ' + st.name + ' lobbyists are paid, and what they spend on officials, is in state reports that are not in this search yet. ')
      : 'Federal reports list what each client or firm spent in total, not what each lobbyist was paid. ') + 'Giving is matched by first and last name plus an employer that is one of the lobbyist\'s clients or firms, or a job that says lobbyist, so check the record before you rely on it.'));
    const b = el('button', 'lobs-link lobs-web', 'See this lobbyist in the Money web'); b.type = 'button';
    b.addEventListener('click', () => toWeb(p, st));
    box.append(ul, b);
    return box;
  }
  function card([how, p]) {
    const k = el('article', 'tracker-card lob-card lobs-card');
    const st = p.w === 'US' ? null : STMAP.get(p.w);
    const head = el('div', 'lob-head');
    head.append(el('span', 'lob-kind' + (st ? ' self' : ''), st ? st.name + ' lobbyist list' : 'Federal lobbying reports'), el('h4', 'lob-name', p.nm));
    k.append(head);
    const ul = el('ul', 'lob-list');
    if (!st) {
      if (p.f.length) ul.append(line(p.fn === 1 ? 'Listed by: ' : 'Listed by ' + n(p.fn) + ' firms or groups: ', end(p.f.join(' · ') + (p.fn > p.f.length ? ' · and ' + n(p.fn - p.f.length) + ' more' : ''))));
      if (p.c.length) ul.append(line(p.cn === 1 ? 'Client: ' : n(p.cn) + ' clients, on the most reports: ', end(p.c.join(' · ') + (p.cn > p.c.length ? ' · and ' + n(p.cn - p.c.length) + ' more' : ''))));
      ul.append(line('Named in: ', end(n(p.r) + ' quarterly report' + (p.r === 1 ? '' : 's') + (p.g ? ' and ' + n(p.g) + ' registration' + (p.g === 1 ? '' : 's') : '') + (p.y ? ', last in a report for ' + p.y : ''))));
      if (p.j) {
        const li = el('li'); li.append(el('b', null, 'Past government job: '), document.createTextNode('this person lists one. '));
        const b = el('button', 'lobs-link', 'See it on the Revolving door tracker'); b.type = 'button';
        b.addEventListener('click', () => { history.replaceState(null, '', '?view=revolving'); setView('revolving'); const i = document.querySelector('#rev-people input'); if (i) { i.value = p.nm; i.dispatchEvent(new Event('input')); i.scrollIntoView({ block: 'center', behavior: 'smooth' }); } });
        li.append(b); ul.append(li);
      }
      const li = el('li'); li.append(ext('Search the reports on LDA.gov', FED_SEARCH)); ul.append(li);
    } else {
      if (p.c.length) ul.append(line(p.c.length === 1 ? (st.who || 'Client') + ': ' : n(p.c.length) + ' ' + (st.whos || 'Clients').toLowerCase() + ': ', end(p.c.slice(0, 12).join(' · ') + (p.c.length > 12 ? ' · and ' + n(p.c.length - 12) + ' more' : ''))));
      if (p.s || p.t) ul.append(line('As listed: ', end([p.t, p.s].filter(Boolean).join(' · '))));
      if (st.years) ul.append(line('List covers: ', end(st.years)));
      const li = el('li'); li.append(ext(p.id && st.link ? 'Official record (' + st.agency + ')' : 'Search the list (' + st.agency + ')', p.id && st.link ? st.link.replace('{id}', encodeURIComponent(p.id)) : st.page)); ul.append(li);
    }
    if (how === 1) ul.append(el('li', 'lob-dim', 'Matched by a client or firm name, not the person\'s name.'));
    k.append(ul);
    k.append(moneyPart(p, st));
    return k;
  }
  function draw() {
    const list = box.querySelector('.lobs-results'), more = box.querySelector('.lobs-more');
    list.replaceChildren(); more.hidden = true;
    if (failed) { list.append(el('div', 'empty', 'The lobbyist list did not load. Please reload the page.')); return; }
    if (!L) { list.append(el('p', 'bud-small lob-dim', 'Loading every lobbyist…')); return; }
    if (plain(q).length < 2) { list.append(el('p', 'bud-small lob-dim', 'Type at least 2 letters of a name. First and last name in any order, for example carol bush or bush carol. You can also type a client or firm, for example AAON.')); return; }
    const rs = find();
    const sum = el('p', 'bud-small lob-dim');
    if (!rs.length) sum.textContent = 'Nothing matches in the ' + n(count()) + ' lobbyists here. Try only the last name, or another spelling. A person who lobbies only a state or city that is not listed below will not be here.';
    else { const nm = rs.filter(r => r[0] === 2).length; sum.textContent = (nm ? n(nm) + ' name' + (nm === 1 ? '' : 's') + ' match' + (nm === 1 ? 'es' : '') : 'No name matches') + (rs.length > nm ? ', and ' + n(rs.length - nm) + ' lobbyist' + (rs.length - nm === 1 ? '' : 's') + ' for a client or firm with that name' : '') + '.'; }
    list.append(sum);
    rs.slice(0, shown).forEach(r => list.append(card(r)));
    more.hidden = shown >= rs.length;
  }
  const count = () => people.filter(p => where === 'all' || (where === 'ST' ? p.w !== 'US' : p.w === where)).length;
  function stat(label, big, note, cls) { const s = el('div', 'lob-stat ' + (cls || '')); s.append(el('span', 'lob-box-label', label), el('b', 'lob-stat-n', big)); if (note) s.append(el('small', 'lob-box-note', note)); return s; }
  function section(title, id) { const s = el('section', 'lob-sec'); if (id) s.id = id; s.append(el('h4', 'lob-h', title)); return s; }
  function render() {
    if (built) { draw(); return; }
    built = true;
    const area = el('div', 'tracker-area'); box.append(area);
    area.append(el('p', 'state-lead', 'Look up any lobbyist by name: every person named in a federal lobbying report or registration for 2025 and 2026, and the state lobbyist lists below, with the firms and clients each list names. Same rules for every person and every party.'));
    const stats = el('div', 'lob-stats lobs-stats'); area.append(stats);
    const ss = section('Find a lobbyist', 'lobs-find');
    const tools = el('div', 'lob-tools');
    const lab = el('label', 'tracker-search'), inp = el('input'); inp.type = 'search'; inp.autocomplete = 'off'; inp.placeholder = 'First and last name, or a client…'; inp.value = q;
    inp.addEventListener('input', () => { q = inp.value; shown = PAGE; draw(); }); lab.append(el('span', null, 'Name'), inp);
    const pick = el('label', 'tracker-search lobs-pick'), sel = el('select'); pick.append(el('span', null, 'Which list'), sel);
    sel.addEventListener('change', () => { where = sel.value; shown = PAGE; draw(); });
    tools.append(lab, pick);
    const more = el('button', 'lobs-more lob-more tracker-web', 'Show ' + PAGE + ' more'); more.type = 'button'; more.addEventListener('click', () => { shown += PAGE; draw(); });
    ss.append(tools, el('div', 'lobs-results lob-cards'), more);
    area.append(ss);
    const tail = el('div', 'lobs-tail'); area.append(tail);
    draw();
    load(() => {
      if (failed || !L) { draw(); return; }
      const M = L.meta;
      stats.append(stat('Federal lobbyists', n(M.tot.fed), 'Every person named in a 2025-2026 federal report or registration.', 'lob-stat-people'),
        stat('List a past government job', n(M.tot.fedJob), 'Their past jobs are on the Revolving door tracker.'));
      const stN = L.states.reduce((a, s) => a + s.rows.length, 0);
      stats.append(stat('State lobbyists', n(stN), (dc => 'From ' + (L.states.length - dc) + ' state list' + (L.states.length - dc === 1 ? '' : 's') + (dc ? ' and the District of Columbia' : '') + '. Pick one under Which list.')(L.states.some(s => s.st === 'DC') ? 1 : 0), 'lob-stat-people'));
      const states = L.states.slice().sort((a, b) => a.name.localeCompare(b.name));
      [['all', 'Every list'], ['US', 'Federal only'], ['ST', 'Every state list']].concat(states.map(s => [s.st, s.name + ' (' + n(s.rows.length) + ')'])).forEach(([v, t]) => {
        const o = el('option', null, t); o.value = v; if (v === where) o.selected = true; sel.append(o);
      });
      const rule = el('div', 'lob-rule'); rule.append(el('strong', null, 'How this is counted: '), document.createTextNode(M.rule)); area.insertBefore(rule, stats);
      const lim = section('Limits');
      M.limits.forEach(t => lim.append(el('p', 'bud-small', t)));
      if (M.missing && M.missing.length) lim.append(el('p', 'bud-small', 'Not in this search yet: ' + M.missing.map(m => m[0]).join(', ') + '. Their sites block automated downloads with a bot check, a captcha or a refusal, which we do not get past, so these lists are being downloaded by hand.'));
      L.states.forEach(s => { if (s.note) lim.append(el('p', 'bud-small', s.name + ': ' + s.note)); });
      const X = window.TW_LOBBYIST_MONEY;
      if (X) {
        const nm = c => (STMAP.get(c) || { name: c }).name;
        lim.append(el('p', 'bud-small', 'Money: own federal giving is from the FEC file of gifts by individuals for 2025 and 2026, matched by first and last name plus an employer that is one of the lobbyist\'s clients or firms, or a job that says lobbyist. Memo lines and repeats filed by ActBlue or WinRed are left out. Pay and spending reports are in for ' + X.meta.pay_states.map(nm).join(', ') + ', and state campaign giving for ' + X.meta.gift_states.map(nm).join(', ') + '. Other states are not in yet.'));
      }
      const src = el('p', 'bud-note'); src.append(document.createTextNode('Checked ' + M.built + '. Sources: '));
      M.sources.concat(L.states.map(s => [s.name + ' (' + s.agency + ')', s.page]), X ? X.meta.sources : []).forEach(([t, u], i) => { if (i) src.append(document.createTextNode(' · ')); src.append(ext(t, u)); });
      tail.append(lim, src);
      $('#feed-sub').textContent = n(people.length) + ' lobbyists · federal and ' + L.states.length + ' state list' + (L.states.length === 1 ? '' : 's');
      draw();
    });
  }
  const base = setView;
  setView = function (v) {
    base(v);
    box.hidden = v !== 'lobbyists';
    if (v === 'lobbyists') { $('#feed-title').textContent = 'Lobbyist search'; $('#feed-sub').textContent = L ? n(people.length) + ' lobbyists · federal and ' + L.states.length + ' state lists' : 'Every lobbyist, by name'; render(); }
  };
  window.TW_OPEN_LOBBYIST_SEARCH = function (text) {
    q = String(text || ''); shown = PAGE;
    history.replaceState(null, '', '?view=lobbyists' + (q ? '&q=' + encodeURIComponent(q) : ''));
    setView('lobbyists');
    const i = box.querySelector('.tracker-search input'); if (i) { i.value = q; i.focus(); }
    draw();
    box.scrollIntoView({ block: 'start', behavior: 'smooth' });
  };
  const u = new URLSearchParams(location.search);
  if (u.get('view') === 'lobbyists') { q = u.get('q') || ''; setView('lobbyists'); }
  // D306: a shared Money web link to a lobbyist's dot (?view=network&hub=CAROL+BUSH+(LOBBYIST,+OKLAHOMA)) loads the lists and draws it again.
  const hub = String(u.get('hub') || '').toUpperCase();
  if (u.get('view') === 'network' && / \(LOBBYIST, [^)]+\)$/.test(hub)) load(() => {
    const p = L && people.find(x => x.nm.toUpperCase() + ' (LOBBYIST, ' + (x.w === 'US' ? 'FEDERAL' : STMAP.get(x.w).name.toUpperCase()) + ')' === hub);
    if (p) toWeb(p, p.w === 'US' ? null : STMAP.get(p.w), true);
  });
})();
