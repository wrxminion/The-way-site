// D301 (Nov 2026): the Contracts tracker tab (?view=contracts), its box in the Evidence inspector, and plain labels for its
// lines. ICE first: what U.S. Immigration and Customs Enforcement signed up to pay contractors in fiscal years 2025, 2026 and
// 2027 so far, one card per contractor (its amounts, its largest ICE awards as filed, its company PAC and what that PAC gave,
// and what it reported spending on lobbying), the largest ICE awards, and the largest federal contractors from every agency.
// Data: contracts.js (window.TW_CONTRACTS). Loaded after app.js. Text goes in with textContent. Uses the lob- styles.
(function () {
  'use strict';
  const C = window.TW_CONTRACTS, HUB = window.TW_CONTRACT_HUB || {};
  if (!C || typeof setView !== 'function') return;
  const M = C.meta, P = C.pacs;
  const box = document.getElementById('contracts-view');
  const el = (tag, cls, text) => { const d = document.createElement(tag); if (cls) d.className = cls; if (text != null) d.textContent = text; return d; };
  const ext = (text, href) => { const a = el('a', 'bud-src lob-src', text + ' ↗'); a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; };
  const art = src => { const im = document.createElement('img'); im.src = src; im.alt = ''; im.width = 22; im.height = 24; im.className = 'tracker-btn-art'; im.decoding = 'async'; return im; };
  const WEB_ART = '/money-trail/art/money-web-link-blue.webp';
  const n = x => Number(x).toLocaleString('en-US');
  const RCP = 'https://www.usaspending.gov/recipient/', AWD = 'https://www.usaspending.gov/award/', CM = 'https://www.fec.gov/data/committee/', CAND = 'https://www.fec.gov/data/candidate/';
  const LDA = 'https://lda.gov/filings/public/filing/search/';
  const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const day = s => { let m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s || ''); if (m) return MON[+m[2] - 1] + ' ' + (+m[3]) + ', ' + m[1]; m = /^(\d\d)\/(\d\d)\/(\d{4})$/.exec(s || ''); return m ? MON[+m[1] - 1] + ' ' + (+m[2]) + ', ' + m[3] : s || ''; };
  const end = t => String(t).replace(/[.\s]+$/, '') + '.';
  // FEC candidate names are "LAST, FIRST MIDDLE MR."; shown as "First Middle Last".
  const cap = w => w.toLowerCase().replace(/(^|[\s'-])([a-z])/g, (x, a, b) => a + b.toUpperCase()).replace(/\bMc([a-z])/g, (x, b) => 'Mc' + b.toUpperCase());
  const candName = s => { const t = String(s).replace(/\s+(MR|MRS|MS|DR|SEN|REP|HON|JR|SR|III|II)\.?(?=\s|$)/gi, '').trim(), [l, f] = t.split(/,\s*/); return cap(f ? f + ' ' + l : l); };
  const kindOfAward = t => String(t || 'contract').toLowerCase().replace(/\bbpa\b/g, 'BPA').replace(/\bidv\b/g, 'IDV');
  const THRU = day(M.fy.fy27[1]);
  const FYL = ['Fiscal year 2025', 'Fiscal year 2026', 'Fiscal year 2027 to ' + THRU];
  const PARTY = { R: 'Republicans', D: 'Democrats' };
  const LOBBY = new Map((((window.TW_LOBBYING || {}).clients) || []).map(c => [c.n, c.s]));
  const BY_HUB = new Map();
  C.ice.concat(C.fed.fy26, C.fed.fy25).forEach(g => { const h = HUB[g.k]; if (h && !BY_HUB.has(norm(h))) BY_HUB.set(norm(h), g); });
  const BY_K = new Map(C.ice.map(g => [g.k, g]));
  const ICE_HUB = 'ICE CONTRACTS, FISCAL YEARS 2025-2027 (CONTRACTS TRACKER)', FED_HUB = 'LARGEST FEDERAL CONTRACTORS, FISCAL YEAR 2026 (CONTRACTS TRACKER)';
  const COMPANY = new Set(Object.values(window.TW_COMPANY_HUB || {}).map(norm));
  const total = g => Array.isArray(g.a) ? g.a[0] + g.a[1] + g.a[2] : g.a;
  const rid = g => Array.isArray(g.rid) ? g.rid[0] : g.rid;

  // ---- Plain labels for the contract lines and dots.
  const baseKind = kindLabel;
  kindLabel = function (e) {
    const id = String((e && (e.id || e.event_id)) || '');
    if (e && e.record_kind === 'entity') {
      const nm = norm(e.name || '');
      if (nm === norm(ICE_HUB)) return 'ICE contracts, fiscal years 2025 to 2027 (Contracts tracker)';
      if (nm === norm(FED_HUB)) return 'Largest federal contractors, fiscal year 2026 (Contracts tracker)';
      if (BY_HUB.has(nm) && !COMPANY.has(nm)) return 'Federal contractor (Contracts tracker)';
    }
    if (e && e.record_kind === 'graph' && /^CON-/.test(id)) {
      if (/-ICE$/.test(id)) return 'Contracts tracker: ICE contract obligations, a total of fiscal years 2025 to 2027 (not one payment)';
      if (/-FED26$/.test(id)) return 'Contracts tracker: federal contract obligations in fiscal year 2026, a yearly total (not one payment)';
      if (/-PAC-\d+$/.test(id)) return 'Contracts tracker: the company’s PAC (no money on this link)';
    }
    return baseKind(e);
  };

  // ---- The money box. Same box on the card and in the inspector.
  function moneyBox(g, cls) {
    const b = el('div', 'lob-box ' + (cls || ''));
    if (Array.isArray(g.a)) {
      b.append(el('span', 'lob-box-label', 'ICE contracts'), el('b', 'lob-box-n', bigMoney(total(g))),
        el('small', 'lob-box-note', 'FY2025: ' + bigMoney(g.a[0]) + ' · FY2026: ' + bigMoney(g.a[1]) + ' · FY2027 so far: ' + bigMoney(g.a[2])));
    } else b.append(el('span', 'lob-box-label', 'Federal contracts'), el('b', 'lob-box-n', bigMoney(g.a)));
    return b;
  }
  function pacLine(pid) {
    const p = P[pid]; if (!p) return null;
    const li = el('li'); li.append(el('b', null, 'Company PAC: '));
    li.append(ext(p.n, CM + pid + '/'));
    li.append(document.createTextNode(' raised ' + bigMoney(p.rc) + ' in 2025-2026 through ' + day(p.thru) + ' and gave ' + bigMoney(p.gv) + ' to other committees.'));
    if (p.c) {
      const parts = [['R', p.R], ['D', p.D], ['O', p.O]].filter(x => x[1] > 0).map(([k, v]) => bigMoney(v) + ' to ' + (PARTY[k] || 'others'));
      li.append(document.createTextNode(' Straight to candidates: ' + bigMoney(p.c) + ' in ' + n(p.k) + ' gifts (' + parts.join(', ') + ').'));
      const top = p.top.filter(t => t[5] > 0).slice(0, 5);
      if (top.length) {
        const s = el('small', 'lob-dim lob-former', 'Candidates it gave the most: ');
        top.forEach((t, i) => {
          if (i) s.append(document.createTextNode(' · '));
          const who = t[0] ? candName(t[0]) + ' (' + [t[1], t[2] + (t[3] === 'H' && t[4] && t[4] !== '00' ? '-' + t[4] : '')].filter(Boolean).join(', ') + ')' : 'candidate ' + t[6];
          const a = ext(who, CAND + t[6] + '/'); s.append(a, document.createTextNode(' ' + bigMoney(t[5])));
        });
        s.append(document.createTextNode('.'));
        li.append(s);
      }
    }
    return li;
  }
  function lobbyLine(g) {
    const li = el('li'); li.append(el('b', null, 'Lobbying: '));
    if (!g.lob) { li.append(document.createTextNode('Not among the 3,000 clients that reported spending the most on federal lobbying in 2025-2026, under this name. ')); li.append(ext('Search LDA.gov', LDA)); return li; }
    const [nm, a25, a26] = g.lob;
    li.append(document.createTextNode('Reported ' + bigMoney(a25 + a26) + ' (2025: ' + bigMoney(a25) + ' · 2026 to September: ' + bigMoney(a26) + '), as ' + end(nm) + ' '));
    const s = LOBBY.get(nm);
    if (s) { const a = el('a', 'detail-link', 'Its card on the Lobbying tracker →'); a.href = '?view=lobbying#lobby-' + s; li.append(a); }
    else li.append(ext('Search LDA.gov', LDA));
    return li;
  }
  function about(g) {
    const b = el('div', 'mt-about lob-about');
    b.append(el('div', 'mt-evcard-head', Array.isArray(g.a) ? 'ICE contracts' : 'Federal contracts, fiscal year 2026'), moneyBox(g));
    b.append(el('p', 'mt-about-src', 'Obligations reported to USAspending.gov: what the government signed up to pay, not one payment.' + (g.pac.length ? ' Has a company PAC.' : '')));
    const a = el('a', 'detail-link mt-about-site', 'Open it on the Contracts tracker, with every source →'); a.href = '?view=contracts#con-' + g.k;
    a.addEventListener('click', ev => { ev.preventDefault(); openCard(g.k); });
    b.append(a);
    return b;
  }
  function aboutHub(ice) {
    const b = el('div', 'mt-about lob-about');
    b.append(el('div', 'mt-evcard-head', ice ? 'ICE contracts' : 'Largest federal contractors'));
    const x = el('div', 'lob-box');
    if (ice) x.append(el('span', 'lob-box-label', 'Fiscal year 2026'), el('b', 'lob-box-n', bigMoney(M.ice[1])), el('small', 'lob-box-note', 'FY2025: ' + bigMoney(M.ice[0]) + ' · FY2027 to ' + THRU + ': ' + bigMoney(M.ice[2])));
    else x.append(el('span', 'lob-box-label', 'The largest, fiscal year 2026'), el('b', 'lob-box-n', bigMoney(C.fed.fy26[0].a)), el('small', 'lob-box-note', C.fed.fy26[0].n));
    b.append(x);
    b.append(el('p', 'mt-about-src', ice ? 'The lines from this dot go to the ' + M.web + ' contractors ICE signed up to pay the most.' : 'The lines from this dot go to the 15 companies with the most federal contract obligations in fiscal year 2026.'));
    const a = el('a', 'detail-link mt-about-site', 'Open the Contracts tracker →'); a.href = '?view=contracts';
    a.addEventListener('click', ev => { ev.preventDefault(); setView('contracts'); });
    b.append(a);
    return b;
  }
  const baseDetails = details;
  details = function (e) {
    baseDetails(e);
    if (!e || e.record_kind !== 'entity') return;
    const nm = norm(e.name || ''), g = BY_HUB.get(nm);
    if (!g && nm !== norm(ICE_HUB) && nm !== norm(FED_HUB)) return;
    const head = document.querySelector('#detail-content .event-kind');
    if (head) head.after(g ? about(BY_K.get(g.k) || g) : aboutHub(nm === norm(ICE_HUB)));
  };

  let added = false;
  (RESEARCH.meta.contract_hubs || []).forEach(h => { if (!hubs.includes(h)) { hubs.push(h); added = true; } });
  if (added && typeof prepareHubRefresh === 'function') prepareHubRefresh();
  const fn = document.getElementById('fec-note');
  if (fn) fn.textContent += ' Contracts tracker: ICE and federal contract obligations from USAspending.gov, checked ' + M.built + ', drawn as dashed lines (yearly totals, not payments).';
  if (!box) return;

  // ---- The tab.
  function openWeb(name) { graphHub = name; if (!hubs.includes(graphHub)) { hubs.push(graphHub); prepareHubRefresh(); } $('#hub').value = graphHub; graphScale = 1; setView('network'); $('.center-panel').scrollIntoView({ block: 'start', behavior: 'smooth' }); }
  function inspect(g) { pick({ record_kind: 'entity', name: HUB[g.k] || g.n, entity_type: g.co ? 'company' : 'Federal contractor (Contracts tracker)', id: g.k, jurisdiction: g.st || 'US', source_url: RCP + rid(g) + '/all', notes: g.n }); }
  function section(title, id) { const s = el('section', 'lob-sec'); if (id) s.id = id; s.append(el('h4', 'lob-h', title)); return s; }
  function awardItem(a, withName) {
    const [id, desc, amt, out, s, e, type, gid, rname] = a;
    const li = el('li', 'con-award');
    const h = el('div'); h.append(el('b', 'con-award-n', bigMoney(amt)), document.createTextNode(' ' + (withName ? rname + ', ' : '') + kindOfAward(type) + ', ' + day(s) + ' to ' + day(e) + '. '));
    h.append(ext('Award ' + id + ' on USAspending', AWD + gid + '/'));
    li.append(h);
    if (desc) li.append(el('small', 'lob-dim lob-former', 'As filed: “' + desc + '”'));
    if (out != null) li.append(el('small', 'lob-dim lob-former', 'Paid out so far: ' + bigMoney(out) + '.'));
    return li;
  }
  function card(g) {
    const k = el('article', 'tracker-card bud-row lob-card'); k.id = 'con-' + g.k;
    const top = el('div', 'lob-top'), head = el('div', 'lob-head');
    head.append(el('span', 'lob-kind', 'ICE contractor' + (g.st ? ' · ' + g.st : '')), el('h3', 'lob-name', g.n));
    top.append(head, moneyBox(g)); k.append(top);
    const ul = el('ul', 'lob-list');
    if ((g.names && g.names.length > 1) || g.note) { const li = el('li'); if (g.names) { li.append(el('b', null, 'In federal records as: ')); li.append(document.createTextNode(end(g.names.join(' · ')) + ' ')); } if (g.note) li.append(document.createTextNode(g.note)); ul.append(li); }
    if (g.aw.length) {
      const li = el('li'); li.append(el('b', null, g.naw > 1 ? 'Its largest ICE awards (total promised on each award so far, all years): ' : 'Its largest ICE award (total promised so far, all years): '));
      const ol = el('ul', 'con-awards'); g.aw.forEach(a => ol.append(awardItem(a))); li.append(ol); ul.append(li);
    }
    if (g.pac.length) g.pac.forEach(pid => { const l = pacLine(pid); if (l) ul.append(l); });
    else { const li = el('li'); li.append(el('b', null, 'Company PAC: '), document.createTextNode('None found in the FEC 2025-2026 committee file under this company’s name.')); ul.append(li); }
    ul.append(lobbyLine(g));
    { const li = el('li'); li.append(ext('Every federal award to it on USAspending', RCP + rid(g) + '/all')); ul.append(li); }
    k.append(ul);
    const act = el('div', 'bud-act');
    if (HUB[g.k]) { const b = el('button', 'tracker-web', 'See in the Money web'); b.type = 'button'; b.prepend(art(WEB_ART)); b.addEventListener('click', () => openWeb(HUB[g.k])); act.append(b); }
    const ins = el('button', 'tracker-inspect', 'Inspect'); ins.type = 'button'; ins.prepend(art(CABINET)); ins.addEventListener('click', () => inspect(g)); act.append(ins);
    if (g.co) { const t = el('a', 'tracker-web', 'Company tracker →'); t.href = 'follow.html?company=' + g.co; t.prepend(art(CABINET)); act.append(t); }
    k.append(act);
    return k;
  }
  function row(r) {
    const d = el('div', 'tracker-card lob-row');
    d.append(el('b', 'lob-row-n', bigMoney(r[1] + r[2] + r[3])), el('strong', 'lob-row-name', r[0]),
      el('small', 'bud-small', 'FY2025: ' + bigMoney(r[1]) + ' · FY2026: ' + bigMoney(r[2]) + ' · FY2027 so far: ' + bigMoney(r[3]) + '. '));
    d.lastChild.append(ext('USAspending', RCP + r[4] + '/all'));
    return d;
  }
  let query = '', order = 'all', shown = 20, built = false, fedYear = 'fy26';
  const val = g => order === 'all' ? total(g) : g.a[+order];
  const rval = r => order === 'all' ? r[1] + r[2] + r[3] : r[1 + (+order)];
  function draw() {
    const list = box.querySelector('.con-cards'); list.replaceChildren();
    const qq = query.trim().toLowerCase();
    const hit = g => !qq || g.n.toLowerCase().includes(qq) || (g.names || []).some(x => x.toLowerCase().includes(qq));
    const cards = C.ice.filter(hit).filter(g => order === 'all' || val(g) > 0).sort((a, b) => val(b) - val(a));
    const rows = qq ? C.ice_more.filter(r => r[0].toLowerCase().includes(qq)).sort((a, b) => rval(b) - rval(a)) : [];
    cards.slice(0, qq ? 60 : shown).forEach(g => list.append(card(g)));
    if (rows.length) { list.append(el('p', 'bud-small lob-dim', 'Smaller ICE contractors (totals only):')); rows.slice(0, 40).forEach(r => list.append(row(r))); }
    if (!cards.length && !rows.length) list.append(el('div', 'empty', 'Nothing matches in the ' + n(M.ice_n) + ' ICE contractors listed here. Try fewer letters, or search USAspending.gov.'));
    box.querySelector('.con-more').hidden = !!qq || shown >= cards.length;
    $('#feed-sub').textContent = qq ? (cards.length + rows.length) + ' contractors match' : 'Top ' + Math.min(shown, cards.length) + ' of ' + n(M.ice_n) + ' ICE contractors';
  }
  function drawFed() {
    const list = box.querySelector('.con-fed'); list.replaceChildren();
    C.fed[fedYear].forEach((g, i) => {
      const d = el('div', 'tracker-card lob-row'); d.id = i ? '' : 'con-fed-top';
      d.append(el('b', 'lob-row-n', bigMoney(g.a)), el('strong', 'lob-row-name', g.n));
      if (g.names && g.names.length > 1) d.append(el('small', 'bud-small lob-dim', 'In federal records as: ' + end(g.names.join(' · '))));
      if (g.note) d.append(el('small', 'bud-small lob-dim', g.note));
      const p = g.pac.map(x => P[x]).filter(Boolean)[0];
      d.append(el('small', 'bud-small', p ? 'Company PAC gave ' + bigMoney(p.c) + ' straight to candidates in 2025-2026 (' + bigMoney(p.R) + ' to Republicans, ' + bigMoney(p.D) + ' to Democrats).' : 'No company PAC matched.'));
      d.append(el('small', 'bud-small', g.lob ? 'Lobbying reported: ' + bigMoney(g.lob[1] + g.lob[2]) + ' (2025 to September 2026).' : 'Not among the 3,000 biggest lobbying clients under this name.'));
      const s = el('small', 'bud-small'); s.append(ext('USAspending', RCP + g.rid + '/all'));
      if (g.pac[0]) { s.append(document.createTextNode(' · ')); s.append(ext('FEC', CM + g.pac[0] + '/')); }
      if (g.co) { s.append(document.createTextNode(' · ')); const a = el('a', 'bud-src lob-src', 'Company tracker →'); a.href = 'follow.html?company=' + g.co; s.append(a); }
      d.append(s);
      list.append(d);
    });
  }
  function stat(label, big, note, cls) { const s = el('div', 'lob-stat ' + (cls || '')); s.append(el('span', 'lob-box-label', label), el('b', 'lob-stat-n', big)); if (note) s.append(el('small', 'lob-box-note', note)); return s; }
  function chipRow(label, opts, cur, onPick) {
    const chips = el('div', 'lob-chips'); chips.setAttribute('role', 'group'); chips.setAttribute('aria-label', label);
    opts.forEach(([v, t]) => {
      const c = el('button', 'lob-chip' + (v === cur ? ' on' : ''), t); c.type = 'button'; c.setAttribute('aria-pressed', v === cur ? 'true' : 'false');
      c.addEventListener('click', () => { chips.querySelectorAll('.lob-chip').forEach(x => { const on = x === c; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on ? 'true' : 'false'); }); onPick(v); });
      chips.append(c);
    });
    return chips;
  }
  function render() {
    if (built) { draw(); return; }
    built = true;
    const area = el('div', 'tracker-area'); box.append(area);
    area.append(el('p', 'state-lead', 'Who the federal government pays through contracts, starting with U.S. Immigration and Customs Enforcement (ICE). Each card shows what ICE signed up to pay a company, its largest ICE awards in the words of the contract record, whether the company has a PAC and what that PAC gave candidates, and what the company reported spending on lobbying. Same rules for every company and every party. Every number links to its official record.'));
    const rule = el('div', 'lob-rule'); rule.append(el('strong', null, 'How the money is counted: '), document.createTextNode(M.rule)); area.append(rule);
    const stats = el('div', 'lob-stats');
    stats.append(stat('ICE contracts, fiscal year 2025', bigMoney(M.ice[0]), 'October 2024 to September 2025.'),
      stat('ICE contracts, fiscal year 2026', bigMoney(M.ice[1]), 'October 2025 to September 2026.'),
      stat('Fiscal year 2027 so far', bigMoney(M.ice[2]), 'October 1 to ' + THRU + '.'),
      stat('ICE grants', bigMoney(M.ice_grants[0] + M.ice_grants[1] + M.ice_grants[2]), 'All three years. ICE spends almost entirely through contracts.'),
      stat('ICE contractors listed', n(M.ice_n), 'The 200 paid the most in each year, joined by company.', 'lob-stat-people'));
    area.append(stats);

    const cs = section('ICE contractors paid the most', 'con-ice');
    cs.append(el('p', 'bud-small', 'The ' + C.ice.length + ' contractors with the most ICE contract obligations have a full card; the next ' + n(C.ice_more.length) + ' show their totals when you search. Detention centers, deportation flights, ankle monitors, guards, medical care, software and data all show up here.'));
    const tools = el('div', 'lob-tools');
    const lab = el('label', 'tracker-search'), inp = el('input'); inp.type = 'search'; inp.autocomplete = 'off'; inp.placeholder = 'Type a company…';
    inp.addEventListener('input', () => { query = inp.value; draw(); }); lab.append(el('span', null, 'Find one'), inp);
    tools.append(lab, chipRow('Which fiscal years', [['all', 'All three years'], ['0', 'FY2025'], ['1', 'FY2026'], ['2', 'FY2027 so far']], order, v => { order = v; draw(); }));
    const more = el('button', 'con-more lob-more tracker-web', 'Show 20 more'); more.type = 'button'; more.addEventListener('click', () => { shown += 20; draw(); });
    cs.append(tools, el('div', 'con-cards lob-cards bud-list'), more);
    area.append(cs);

    const as = section('The largest ICE awards', 'con-awards');
    as.append(el('p', 'bud-small', 'Contracts, orders and calls with ICE money in fiscal years 2025 to 2027, by the total promised on each award so far (an award can run for years). The description is the agency’s own words in the contract record.'));
    const al = el('ol', 'lob-bills con-award-list'); C.awards.forEach(a => al.append(awardItem(a, true))); as.append(al); area.append(as);

    const fs = section('Largest federal contractors, every agency', 'con-federal');
    fs.append(el('p', 'bud-small', 'Contract obligations from every federal agency, by company. Most of the biggest are defense companies; health companies run veterans’ and military health programs; national laboratory operators run Energy Department labs. Built from the 100 recipients paid the most each year, so a company’s smaller units outside that list are not added.'));
    fs.append(chipRow('Which fiscal year', [['fy26', 'Fiscal year 2026'], ['fy25', 'Fiscal year 2025']], fedYear, v => { fedYear = v; drawFed(); }));
    fs.append(el('div', 'con-fed lob-firms'));
    area.append(fs);

    const lim = section('Limits');
    ['Amounts are obligations reported by agencies to USAspending.gov. They can be changed later, and a negative obligation (money taken back) lowers a year’s total. Payments can come years after the obligation.',
      'Companies are joined by hand, only where the company itself says the unit is its own (for example BI Incorporated and the GEO Group). The parent company that USAspending lists is not used, because some of those links are out of date.',
      'A company PAC is paid for by employees and shareholders who choose to give. The law does not let a company give its own money to candidates, and a PAC gift is not paid from a contract. A PAC on this page shows who is giving; it does not show that a gift bought a contract.',
      'Lobbying numbers are the ones on the Lobbying tracker, for the one name each company reports under. A company that also lobbies under other names, or pays through a trade group, spent more than shown.',
      'Fiscal year 2027 has only its first weeks. Grants, loans and direct payments are not counted here; for ICE they are close to zero.'].forEach(t => lim.append(el('p', 'bud-small', t)));
    area.append(lim);
    const src = el('p', 'bud-note'); src.append(document.createTextNode('Checked ' + M.built + '. Sources: '));
    M.sources.forEach(([t, u], i) => { if (i) src.append(document.createTextNode(' · ')); src.append(ext(t, u)); });
    area.append(src);
    { const w = el('div', 'bud-act'); [[ICE_HUB, 'See ICE contracts in the Money web'], [FED_HUB, 'See the largest contractors in the Money web']].forEach(([h, t]) => { const b = el('button', 'tracker-web', t); b.type = 'button'; b.prepend(art(WEB_ART)); b.addEventListener('click', () => openWeb(h)); w.append(b); }); stats.after(w); }
    draw(); drawFed();
  }
  function openCard(k) {
    setView('contracts');
    let c = document.getElementById('con-' + k);
    if (!c) { const i = C.ice.findIndex(x => x.k === k); if (i >= 0) { shown = Math.max(shown, i + 1); draw(); c = document.getElementById('con-' + k); } }
    if (!c) c = document.getElementById('con-federal');
    if (c) { c.classList.add('on'); c.scrollIntoView({ block: 'start', behavior: 'smooth' }); setTimeout(() => c.classList.remove('on'), 2400); }
  }
  const base = setView;
  setView = function (v) {
    base(v);
    box.hidden = v !== 'contracts';
    if (v === 'contracts') { $('#feed-title').textContent = 'The contracts tracker'; render(); }
  };
  const q = new URLSearchParams(location.search);
  if (q.get('view') === 'contracts') {
    setView('contracts');
    const m = /^#con-([a-z0-9-]+)$/.exec(location.hash);
    if (m && BY_K.has(m[1])) openCard(m[1]);
    else if (m) { const s = document.getElementById('con-' + m[1]); if (s) s.scrollIntoView({ block: 'start' }); }
  }
})();
