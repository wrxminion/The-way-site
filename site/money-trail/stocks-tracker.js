// D302 (Nov 2026): the Stock trades tracker tab (?view=stocks), its box in the Evidence inspector, and plain labels for its
// lines. From every 2025-2026 House periodic transaction report: how many trades members reported, who traded most, the
// committees they sit on, which reports came in late, the stocks traded by the most members, and a search of every trade.
// Data: stocks.js (window.TW_STOCKS). Loaded after app.js. Text goes in with textContent. Uses the lob- styles.
(function () {
  'use strict';
  const S = window.TW_STOCKS, HUB = window.TW_STOCK_HUB || {};
  if (!S || typeof setView !== 'function') return;
  const M = S.meta, T = M.tot;
  const box = document.getElementById('stocks-view');
  const el = (tag, cls, text) => { const d = document.createElement(tag); if (cls) d.className = cls; if (text != null) d.textContent = text; return d; };
  const ext = (text, href) => { const a = el('a', 'bud-src lob-src', text + ' ↗'); a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; };
  const art = src => { const im = document.createElement('img'); im.src = src; im.alt = ''; im.width = 22; im.height = 24; im.className = 'tracker-btn-art'; im.decoding = 'async'; return im; };
  const WEB_ART = '/money-trail/art/money-web-link-blue.webp';
  const n = x => Number(x).toLocaleString('en-US');
  const money = x => '$' + Math.round(x).toLocaleString('en-US');
  const range = (lo, hi) => lo === hi ? money(lo) : money(lo) + ' to ' + money(hi);
  const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const day = s => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s || ''); return m ? MON[+m[2] - 1] + ' ' + (+m[3]) + ', ' + m[1] : s || ''; };
  const short = s => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s || ''); return m ? (+m[2]) + '/' + (+m[3]) + '/' + m[1].slice(2) : s || ''; };
  const D0 = Date.UTC(2015, 0, 1), iso = x => typeof x === 'number' ? new Date(D0 + x * 864e5).toISOString().slice(0, 10) : x || '';
  const PARTY = { R: 'Republican', D: 'Democrat', I: 'Independent' };
  const TYPE = { P: 'Buy', S: 'Sell', 'S (partial)': 'Sell (part)', E: 'Exchange' };
  const OWNER = { '': 'member or not listed', SP: 'spouse', JT: 'joint', DC: 'child' };
  const KIND = { ST: 'stock', GS: 'government bond', OP: 'option', OT: 'other', CT: 'crypto', CS: 'corporate bond', MF: 'mutual fund', EF: 'fund', ET: 'fund', HN: 'private fund', AB: 'asset-backed bond', PS: 'private stock', RS: 'restricted stock', OI: 'business stake' };
  const PDF = (doc, y) => 'https://disclosures-clerk.house.gov/public_disc/ptr-pdfs/' + y + '/' + doc + '.pdf';
  const BIO = 'https://bioguide.congress.gov/search/bio/';
  const MP = window.TW_MEMBER_PAGES || {};
  const BY_HUB = new Map(S.members.map(m => [norm(HUB[m.bio] || ''), m]).filter(([k]) => k));
  const BY_BIO = new Map(S.members.map(m => [m.bio, m]));
  const TOP_HUB = 'STOCK TRADES REPORTED BY MEMBERS OF THE HOUSE, 2025-2026 (STOCK TRADES TRACKER)';
  const DOCYEAR = new Map(); S.members.forEach(m => m.r.forEach(r => DOCYEAR.set(r[0], r[2])));
  const amt = a => a === -1 ? 'amount not read' : a >= 0 && a < M.amts.length ? M.amts[a].replace(' - ', ' to ') : money(a);
  const seat = m => m.st + (m.d && m.d !== '00' ? '-' + m.d.replace(/^0/, '') : '');

  // ---- Plain labels for the stock lines and dots.
  const baseKind = kindLabel;
  kindLabel = function (e) {
    const id = String((e && (e.id || e.event_id)) || '');
    if (e && e.record_kind === 'entity' && norm(e.name || '') === norm(TOP_HUB)) return 'Stock trades by members of the House (Stock trades tracker)';
    if (e && e.record_kind === 'graph' && /^STK-/.test(id)) {
      if (/-HUB$/.test(id)) return 'Stock trades tracker: trades this member reported (no money on this link)';
      if (/-T\d+$/.test(id)) return 'Stock trades tracker: a stock this member traded (no money on this link)';
    }
    return baseKind(e);
  };
  function about(m) {
    const b = el('div', 'mt-about lob-about');
    b.append(el('div', 'mt-evcard-head', 'Stock trades, 2025-2026'));
    const x = el('div', 'lob-box'); x.append(el('span', 'lob-box-label', 'Trades reported'), el('b', 'lob-box-n', n(m.t)), el('small', 'lob-box-note', range(m.lo, m.hi) + ' in the ranges the law allows.')); b.append(x);
    if (m.late) b.append(el('p', 'mt-about-src', n(m.late) + ' of them reported more than 45 days after the trade.'));
    const a = el('a', 'detail-link mt-about-site', 'Open it on the Stock trades tracker, with every report →'); a.href = '?view=stocks#stocks-' + m.bio;
    a.addEventListener('click', ev => { ev.preventDefault(); openCard(m.bio); });
    b.append(a);
    return b;
  }
  const baseDetails = details;
  details = function (e) {
    baseDetails(e);
    if (!e || e.record_kind !== 'entity') return;
    const nm = norm(e.name || ''), m = BY_HUB.get(nm);
    if (!m && nm !== norm(TOP_HUB)) return;
    const head = document.querySelector('#detail-content .event-kind');
    if (!head) return;
    if (m) { head.after(about(m)); return; }
    const b = el('div', 'mt-about lob-about'); b.append(el('div', 'mt-evcard-head', 'Stock trades by members of the House'));
    const x = el('div', 'lob-box'); x.append(el('span', 'lob-box-label', 'Trades reported'), el('b', 'lob-box-n', n(T.trades)), el('small', 'lob-box-note', '2025 to ' + day(M.thru) + ', by ' + n(T.members) + ' members.')); b.append(x);
    const a = el('a', 'detail-link mt-about-site', 'Open the Stock trades tracker →'); a.href = '?view=stocks'; a.addEventListener('click', ev => { ev.preventDefault(); setView('stocks'); }); b.append(a);
    head.after(b);
  };
  let added = false;
  (RESEARCH.meta.stock_hubs || []).forEach(h => { if (!hubs.includes(h)) { hubs.push(h); added = true; } });
  if (added && typeof prepareHubRefresh === 'function') prepareHubRefresh();
  if (!box) return;

  // ---- The tab.
  function openWeb(name) { graphHub = name; if (!hubs.includes(graphHub)) { hubs.push(graphHub); prepareHubRefresh(); } $('#hub').value = graphHub; graphScale = 1; setView('network'); $('.center-panel').scrollIntoView({ block: 'start', behavior: 'smooth' }); }
  function section(title, id) { const s = el('section', 'lob-sec'); if (id) s.id = id; s.append(el('h4', 'lob-h', title)); return s; }
  const tradesOf = new Map(); S.trades.forEach((t, i) => { const k = t[0]; if (!tradesOf.has(k)) tradesOf.set(k, []); tradesOf.get(k).push(t); });
  function tradeRow(t, withName) {
    const [mi, ai, dn, type, a, owner, di, late, fn, odd] = t, date = iso(dn), filed = iso(fn), A = S.assets[ai], m = S.members[mi], doc = S.docs[di];
    const li = el('li', 'stk-trade');
    const top = el('div'); top.append(el('b', 'stk-type ' + (type === 'P' ? 'buy' : type === 'E' ? 'ex' : 'sell'), TYPE[type] || type), document.createTextNode(' ' + short(date) + ' · '));
    top.append(el('span', 'stk-asset', A[0].replace(/\s*\[[A-Z]{2}\]\s*$/, '')), document.createTextNode(' · ' + amt(a) + (owner ? ' · ' + OWNER[owner] : '')));
    li.append(top);
    const sub = el('small', 'lob-dim'); sub.append(document.createTextNode((withName ? m.n + ' (' + m.p + '-' + seat(m) + ') · ' : '') + 'Reported ' + short(filed) + (late ? ', ' + n(late) + ' days past the 45-day limit' : '') + '. ' + (odd ? 'The trade date looks mistyped in the report, so it is shown as filed and not counted as late. ' : '')));
    sub.append(ext('Report', PDF(doc, DOCYEAR.get(doc) || filed.slice(0, 4)))); li.append(sub);
    if (late) li.classList.add('late');
    return li;
  }
  function card(m, i) {
    const k = el('article', 'tracker-card bud-row lob-card'); k.id = 'stocks-' + m.bio;
    const top = el('div', 'lob-top'), head = el('div', 'lob-head');
    head.append(el('span', 'lob-kind', (PARTY[m.p] || m.p) + ' · ' + seat(m) + (m.now ? '' : ' · has left the House')), el('h3', 'lob-name', m.n));
    const mb = el('div', 'lob-box'); mb.append(el('span', 'lob-box-label', 'Trades reported'), el('b', 'lob-box-n', n(m.t)), el('small', 'lob-box-note', range(m.lo, m.hi)));
    top.append(head, mb); k.append(top);
    const ul = el('ul', 'lob-list');
    { const li = el('li'); li.append(el('b', null, 'Buys and sells: '), document.createTextNode(n(m.b) + ' buys, ' + n(m.s) + ' sells' + (m.x ? ', ' + n(m.x) + ' exchanges' : '') + '.')); ul.append(li); }
    if (m.tk.length) { const li = el('li'); li.append(el('b', null, 'Traded most: '), document.createTextNode(m.tk.map(([a, c]) => a + (c > 1 ? ' (' + c + ')' : '')).join(' · ') + '.')); ul.append(li); }
    if (m.cm.length) { const li = el('li'); li.append(el('b', null, 'Committees: '), document.createTextNode(m.cm.map(([c, r]) => c + (r ? ' (' + r + ')' : '')).join(' · ') + '.')); ul.append(li); }
    else if (!m.now) { const li = el('li'); li.append(el('b', null, 'Committees: '), document.createTextNode('Not listed, because this member has left the House.')); ul.append(li); }
    { const li = el('li'); li.append(el('b', null, 'Reported late: '), document.createTextNode(m.late ? n(m.late) + ' of ' + n(m.t) + ' trades came more than 45 days after the trade.' : 'None of these trades came more than 45 days after the trade.')); ul.append(li); }
    {
      const li = el('li'); li.append(el('b', null, 'Reports (' + (m.r.length + m.pp.length) + '): '));
      m.r.slice(0, 8).forEach(([d, f, y, c], j) => { if (j) li.append(document.createTextNode(' · ')); li.append(ext(short(f) + ' (' + c + ')', PDF(d, y))); });
      if (m.r.length > 8) li.append(document.createTextNode(' · and ' + (m.r.length - 8) + ' more'));
      if (m.pp.length) { li.append(el('small', 'lob-dim lob-former', 'Filed on paper (scanned, trades not counted): ')); const s = li.lastChild; m.pp.forEach(([d, f, y], j) => { if (j) s.append(document.createTextNode(' · ')); s.append(ext(short(f), PDF(d, y))); }); }
      ul.append(li);
    }
    k.append(ul);
    const list = tradesOf.get(i) || [];
    if (list.length) {
      const det = el('details', 'stk-more'); det.append(el('summary', null, 'See ' + (list.length > 60 ? 'the latest 60 of ' + n(list.length) : 'all ' + n(list.length)) + ' trades'));
      det.addEventListener('toggle', () => { if (det.open && det.children.length === 1) { const ol = el('ul', 'stk-trades'); list.slice(0, 60).forEach(t => ol.append(tradeRow(t))); det.append(ol); } });
      k.append(det);
    }
    const act = el('div', 'bud-act');
    if (HUB[m.bio]) { const b = el('button', 'tracker-web', 'See in the Money web'); b.type = 'button'; b.prepend(art(WEB_ART)); b.addEventListener('click', () => openWeb(HUB[m.bio])); act.append(b); }
    if (MP[m.bio]) { const a = el('a', 'tracker-web', 'Member page →'); a.href = '/government/congress/members/' + MP[m.bio] + '.html'; a.prepend(art(CABINET)); act.append(a); }
    act.append(ext('Official biography', BIO + m.bio));
    k.append(act);
    return k;
  }
  let query = '', party = 'all', order = 'trades', shown = 20, built = false;
  function draw() {
    const list = box.querySelector('.stk-cards'); list.replaceChildren();
    const qq = query.trim().toLowerCase();
    let ms = S.members.map((m, i) => [m, i]).filter(([m]) => (party === 'all' || m.p === party) && (m.t > 0 || m.pp.length));
    if (qq) ms = ms.filter(([m]) => m.n.toLowerCase().includes(qq) || seat(m).toLowerCase() === qq);
    const key = order === 'late' ? (m => m.late) : order === 'value' ? (m => m.hi) : (m => m.t);
    ms.sort((a, b) => key(b[0]) - key(a[0]) || b[0].t - a[0].t);
    ms.slice(0, qq ? 40 : shown).forEach(([m, i]) => list.append(card(m, i)));
    // a stock or company name: every trade in it
    if (qq.length >= 2) {
      const hits = S.trades.filter(t => { const A = S.assets[t[1]]; return (A[1] && A[1].toLowerCase() === qq) || A[0].toLowerCase().includes(qq); });
      if (hits.length) {
        const s = el('div', 'tracker-card lob-row'); s.append(el('strong', 'lob-row-name', n(hits.length) + ' trade' + (hits.length === 1 ? '' : 's') + ' matching "' + query.trim() + '"' + (hits.length > 80 ? ' (the latest 80)' : '')));
        const ol = el('ul', 'stk-trades'); hits.slice(0, 80).forEach(t => ol.append(tradeRow(t, true))); s.append(ol); list.append(s);
      }
    }
    if (!list.children.length) list.append(el('div', 'empty', 'Nothing matches. Try a last name, a seat like CA-12, a ticker like NVDA, or part of a company name.'));
    box.querySelector('.stk-more-btn').hidden = !!qq || shown >= ms.length;
    $('#feed-sub').textContent = qq ? 'Search results' : 'Top ' + Math.min(shown, ms.length) + ' of ' + n(ms.length) + ' members who reported trades';
  }
  function stat(label, big, note, cls) { const s = el('div', 'lob-stat ' + (cls || '')); s.append(el('span', 'lob-box-label', label), el('b', 'lob-stat-n', big)); if (note) s.append(el('small', 'lob-box-note', note)); return s; }
  function chips(label, opts, cur, onPick) {
    const c = el('div', 'lob-chips'); c.setAttribute('role', 'group'); c.setAttribute('aria-label', label);
    opts.forEach(([v, t]) => { const b = el('button', 'lob-chip' + (v === cur ? ' on' : ''), t); b.type = 'button'; b.setAttribute('aria-pressed', v === cur ? 'true' : 'false');
      b.addEventListener('click', () => { c.querySelectorAll('.lob-chip').forEach(x => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on ? 'true' : 'false'); }); onPick(v); }); c.append(b); });
    return c;
  }
  function render() {
    if (built) { draw(); return; }
    built = true;
    const area = el('div', 'tracker-area'); box.append(area);
    area.append(el('p', 'state-lead', 'Stocks and other investments that members of the House bought and sold, from the reports the STOCK Act requires them to file within 45 days of each trade. Trades by a spouse or child count too. Each member’s card shows how many trades they reported, what they traded most, the committees they sit on, any reports that came in late, and a link to every report. Same rules for every member and every party.'));
    const rule = el('div', 'lob-rule'); rule.append(el('strong', null, 'How it is counted: '), document.createTextNode(M.rule)); area.append(rule);
    const P = M.party;
    const stats = el('div', 'lob-stats');
    stats.append(stat('Trades reported', n(T.trades), n(T.buy) + ' buys, ' + n(T.sell) + ' sells, 2025 to ' + day(M.thru) + '.'),
      stat('Members who reported trades', n(S.members.filter(m => m.t > 0).length), ['R', 'D', 'I'].filter(p => P[p]).map(p => n(P[p].mt) + ' ' + PARTY[p] + (P[p].mt === 1 ? '' : 's')).join(', ') + '.'),
      stat('Worth, in the law’s ranges', bigMoney(T.lo) + ' to ' + bigMoney(T.hi), 'Each trade is reported as a range, so this is a low and a high.'),
      stat('Reported late', n(T.late), 'Trades reported more than 45 days after they happened, by ' + n(T.late_members) + ' members.'),
      stat('Reports', n(T.reports), n(T.read) + ' filed online and read here; ' + n(T.paper) + ' filed on paper and linked.', 'lob-stat-people'));
    area.append(stats);
    { const w = el('div', 'bud-act'); const b = el('button', 'tracker-web', 'See stock trades in the Money web'); b.type = 'button'; b.prepend(art(WEB_ART)); b.addEventListener('click', () => openWeb(TOP_HUB)); w.append(b); area.append(w); }

    const cs = section('Members who reported trades', 'stocks-members');
    cs.append(el('p', 'bud-small', 'Search a member, a seat (CA-12), a ticker (NVDA) or a company name to see every matching trade.'));
    const tools = el('div', 'lob-tools');
    const lab = el('label', 'tracker-search'), inp = el('input'); inp.type = 'search'; inp.autocomplete = 'off'; inp.placeholder = 'Name, seat, ticker or company…';
    inp.addEventListener('input', () => { query = inp.value; draw(); }); lab.append(el('span', null, 'Find'), inp);
    tools.append(lab, chips('Party', [['all', 'Every party'], ['R', 'Republicans'], ['D', 'Democrats']], party, v => { party = v; draw(); }),
      chips('Order', [['trades', 'Most trades'], ['value', 'Largest'], ['late', 'Most late']], order, v => { order = v; draw(); }));
    const more = el('button', 'stk-more-btn lob-more tracker-web', 'Show 20 more'); more.type = 'button'; more.addEventListener('click', () => { shown += 20; draw(); });
    cs.append(tools, el('div', 'stk-cards lob-cards bud-list'), more);
    area.append(cs);

    const ts = section('Stocks traded by the most members', 'stocks-top');
    ts.append(el('p', 'bud-small', 'Company stocks and options, by how many different members reported a trade in them.'));
    const tl = el('div', 'lob-firms');
    S.top.slice(0, 40).forEach(([tk, nm, t, mm, b, s, r, d]) => {
      const c = el('div', 'tracker-card lob-row'); c.id = 'stock-' + tk;
      c.append(el('b', 'lob-row-n', tk), el('strong', 'lob-row-name', nm.replace(/\s*\([A-Z0-9.\-/]+\)\s*$/, '')),
        el('small', 'bud-small', n(mm) + ' members (' + r + ' Republican' + (r === 1 ? '' : 's') + ', ' + d + ' Democrat' + (d === 1 ? '' : 's') + ') · ' + n(t) + ' trades · ' + n(b) + ' buys, ' + n(s) + ' sells.'));
      const btn = el('button', 'lob-link-btn', 'See every trade'); btn.type = 'button'; btn.addEventListener('click', () => { inp.value = tk; query = tk; draw(); cs.scrollIntoView({ block: 'start', behavior: 'smooth' }); });
      c.append(btn); tl.append(c);
    });
    ts.append(tl); area.append(ts);

    const lim = section('Limits');
    ['The law asks for a range, not an exact amount, so no one outside the member’s office knows the real size of a trade. A range of "$1,001 to $15,000" may mean $1,500 or $15,000.',
      'This page covers the House only. Senate reports are kept on a separate Senate site and are not included yet.',
      'Reports filed on paper are scanned pictures; they are linked on each card, but their trades are not counted. Reports were read from the PDF text, so a trade split oddly across a page can lose its amount (' + n(T.noamt) + ' did). In ' + n(T.odd) + ' trades the date in the report looks mistyped (after the report was filed, or years too early); they are shown as filed and not counted as late.',
      'A trade made by a fund manager, a spouse or a child is reported the same way as the member’s own. A report shows that a trade happened, not why, and not whether the member knew anything special.',
      'Committees are today’s assignments. A member may have joined or left a committee after a trade.'].forEach(t => lim.append(el('p', 'bud-small', t)));
    area.append(lim);
    const src = el('p', 'bud-note'); src.append(document.createTextNode('Checked ' + M.built + '. Sources: '));
    M.sources.forEach(([t, u], i) => { if (i) src.append(document.createTextNode(' · ')); src.append(ext(t, u)); });
    area.append(src);
    draw();
  }
  function openCard(bio) {
    setView('stocks');
    let c = document.getElementById('stocks-' + bio);
    if (!c) { const m = BY_BIO.get(bio); if (m) { const inp = box.querySelector('.tracker-search input'); if (inp) { inp.value = m.n; query = m.n; draw(); } c = document.getElementById('stocks-' + bio); } }
    if (c) { c.classList.add('on'); c.scrollIntoView({ block: 'start', behavior: 'smooth' }); setTimeout(() => c.classList.remove('on'), 2400); }
  }
  const base = setView;
  setView = function (v) {
    base(v);
    box.hidden = v !== 'stocks';
    if (v === 'stocks') { $('#feed-title').textContent = 'The stock trades tracker'; render(); }
  };
  const q = new URLSearchParams(location.search);
  if (q.get('view') === 'stocks') {
    setView('stocks');
    const m = /^#stocks-([A-Z]\d{6})$/.exec(location.hash), s = /^#stock-([A-Z0-9.\-]+)$/.exec(location.hash);
    if (m && BY_BIO.has(m[1])) openCard(m[1]);
    else if (s) { const c = document.getElementById('stock-' + s[1]); if (c) c.scrollIntoView({ block: 'start' }); }
  }
})();
