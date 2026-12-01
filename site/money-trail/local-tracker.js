// D304 (Nov 2026): the Local spending tracker tab (?view=local), Colorado first, its box in the Evidence inspector, and
// plain labels for its lines. The State of Colorado (TOPS expense records, fiscal years 2025 to 2027 so far) and Denver (Open
// Checkbook, 2025): what each paid, by department and by the vendors paid the most.
// Data: local.js (window.TW_LOCAL). Loaded after app.js. Text goes in with textContent. Uses the lob- and bud- styles.
(function () {
  'use strict';
  const L = window.TW_LOCAL, HUB = window.TW_LOCAL_HUB || {};
  if (!L || typeof setView !== 'function') return;
  const M = L.meta, D = L.denver, S = L.state;
  const box = document.getElementById('local-view');
  const el = (tag, cls, text) => { const d = document.createElement(tag); if (cls) d.className = cls; if (text != null) d.textContent = text; return d; };
  const ext = (text, href) => { const a = el('a', 'bud-src lob-src', text + ' ↗'); a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; };
  const art = src => { const im = document.createElement('img'); im.src = src; im.alt = ''; im.width = 22; im.height = 24; im.className = 'tracker-btn-art'; im.decoding = 'async'; return im; };
  const WEB_ART = '/money-trail/art/money-web-link-blue.webp';
  const n = x => Number(x).toLocaleString('en-US');
  const money = x => '$' + Math.round(x).toLocaleString('en-US');
  const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const day = s => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s || ''); return m ? MON[+m[2] - 1] + ' ' + (+m[3]) + ', ' + m[1] : s || ''; };
  const TOP_HUB = 'CITY AND COUNTY OF DENVER PAYMENTS, 2025 (LOCAL SPENDING TRACKER)', STATE_HUB = 'STATE OF COLORADO PAYMENTS, FISCAL YEAR 2026 (LOCAL SPENDING TRACKER)';
  const SY = S ? S.years : [], S26 = SY.find(y => y.fy === 2026);
  const BY_HUB = new Map(D.vendors.filter(v => HUB[v[4]]).map(v => [norm(HUB[v[4]]), ['den', v]]));
  if (S26) S26.vendors.forEach(v => { const h = HUB['state:' + v[4]]; if (h && h !== TOP_HUB) BY_HUB.set(norm(h), ['state', v]); });
  const FY = y => 'fiscal year ' + y + ' (July ' + (y - 1) + ' to June ' + y + ')';

  // ---- Plain labels for the lines and the dot.
  const baseKind = kindLabel;
  kindLabel = function (e) {
    const id = String((e && (e.id || e.event_id)) || '');
    if (e && e.record_kind === 'entity' && norm(e.name || '') === norm(TOP_HUB)) return 'Denver city payments, 2025 (Local spending tracker)';
    if (e && e.record_kind === 'entity' && S26 && norm(e.name || '') === norm(STATE_HUB)) return 'State of Colorado payments, fiscal year 2026 (Local spending tracker)';
    if (e && e.record_kind === 'graph' && /^LOC-DEN-/.test(id)) return 'Local spending tracker: what Denver paid this vendor in 2025, many payments added together';
    if (e && e.record_kind === 'graph' && /^LOC-CO-/.test(id)) return 'Local spending tracker: what the State of Colorado paid this vendor in fiscal year 2026, many payments added together';
    return baseKind(e);
  };
  function about([w, v]) {
    const st = w === 'state';
    const b = el('div', 'mt-about lob-about');
    b.append(el('div', 'mt-evcard-head', st ? 'Paid by the State of Colorado, fiscal year 2026' : 'Paid by the City of Denver, 2025'));
    const x = el('div', 'lob-box'); x.append(el('span', 'lob-box-label', st ? 'Paid in fiscal year 2026' : 'Paid in 2025'), el('b', 'lob-box-n', bigMoney(v[1])), el('small', 'lob-box-note', n(v[2]) + (st ? ' expense line' : ' payment') + (v[2] === 1 ? '' : 's') + ', most from ' + v[3][0][0] + '.')); b.append(x);
    const a = el('a', 'detail-link mt-about-site', 'Open it on the Local spending tracker →'); a.href = '?view=local#' + (st ? 'state-' : 'local-') + v[4];
    a.addEventListener('click', ev => { ev.preventDefault(); openRow(v[4], st); });
    b.append(a);
    return b;
  }
  const baseDetails = details;
  details = function (e) {
    baseDetails(e);
    if (!e || e.record_kind !== 'entity') return;
    const nm = norm(e.name || ''), v = BY_HUB.get(nm);
    if (!v && nm !== norm(TOP_HUB) && nm !== norm(STATE_HUB)) return;
    const head = document.querySelector('#detail-content .event-kind');
    if (!head) return;
    if (v) { head.after(about(v)); return; }
    if (S26 && nm === norm(STATE_HUB)) {
      const b = el('div', 'mt-about lob-about'); b.append(el('div', 'mt-evcard-head', 'State of Colorado payments, fiscal year 2026'));
      const x = el('div', 'lob-box'); x.append(el('span', 'lob-box-label', 'Paid in fiscal year 2026'), el('b', 'lob-box-n', bigMoney(S26.total)), el('small', 'lob-box-note', n(S26.lines) + ' expense lines from ' + S26.depts.length + ' departments.')); b.append(x);
      const a = el('a', 'detail-link mt-about-site', 'Open the Local spending tracker →'); a.href = '?view=local#local-state'; a.addEventListener('click', ev => { ev.preventDefault(); setView('local'); }); b.append(a);
      head.after(b); return;
    }
    const b = el('div', 'mt-about lob-about'); b.append(el('div', 'mt-evcard-head', 'Denver city payments, 2025'));
    const x = el('div', 'lob-box'); x.append(el('span', 'lob-box-label', 'Paid in 2025'), el('b', 'lob-box-n', bigMoney(D.total)), el('small', 'lob-box-note', n(D.payments) + ' payments from ' + D.depts.length + ' departments.')); b.append(x);
    const a = el('a', 'detail-link mt-about-site', 'Open the Local spending tracker →'); a.href = '?view=local'; a.addEventListener('click', ev => { ev.preventDefault(); setView('local'); }); b.append(a);
    head.after(b);
  };
  let added = false;
  (RESEARCH.meta.local_hubs || []).forEach(h => { if (!hubs.includes(h)) { hubs.push(h); added = true; } });
  if (added && typeof prepareHubRefresh === 'function') prepareHubRefresh();
  if (!box) return;

  // ---- The tab.
  function openWeb(name) { graphHub = name; if (!hubs.includes(graphHub)) { hubs.push(graphHub); prepareHubRefresh(); } $('#hub').value = graphHub; graphScale = 1; setView('network'); $('.center-panel').scrollIntoView({ block: 'start', behavior: 'smooth' }); }
  function section(title, id) { const s = el('section', 'lob-sec'); if (id) s.id = id; s.append(el('h4', 'lob-h', title)); return s; }
  function stat(label, big, note, cls) { const s = el('div', 'lob-stat ' + (cls || '')); s.append(el('span', 'lob-box-label', label), el('b', 'lob-stat-n', big)); if (note) s.append(el('small', 'lob-box-note', note)); return s; }
  function chips(label, opts, cur, onPick) {
    const c = el('div', 'lob-chips'); c.setAttribute('role', 'group'); c.setAttribute('aria-label', label);
    opts.forEach(([v, t]) => { const b = el('button', 'lob-chip' + (v === cur ? ' on' : ''), t); b.type = 'button'; b.setAttribute('aria-pressed', v === cur ? 'true' : 'false');
      b.addEventListener('click', () => { c.querySelectorAll('.lob-chip').forEach(x => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on ? 'true' : 'false'); }); onPick(v); }); c.append(b); });
    return c;
  }
  function bar(share) { const b = el('span', 'bud-bar'), i = el('i'); i.style.width = Math.max(0.5, Math.min(100, share * 100)).toFixed(1) + '%'; b.append(i); return b; }
  function vendorRow(v, i, st) {
    const [name, tot, pay, top, k] = v, h = st ? (st === 2026 ? HUB['state:' + k] : null) : HUB[k];
    const c = el('div', 'tracker-card lob-row loc-row'); c.id = (st ? 'state-' : 'local-') + k;
    c.append(el('b', 'lob-row-n', String(i + 1)), el('strong', 'lob-row-name', name), el('b', 'loc-amt', bigMoney(tot)));
    c.append(el('small', 'bud-small', n(pay) + (st ? ' expense line' : ' payment') + (pay === 1 ? '' : 's') + '. Paid by ' + top.map(([d, a]) => d + ' (' + bigMoney(a) + ')').join(', ') + '.'));
    if (h) { const b = el('button', 'lob-link-btn', 'See in the Money web'); b.type = 'button'; b.addEventListener('click', () => openWeb(h)); c.append(b); }
    return c;
  }
  function deptList(depts, total, unit, cols) {
    const dl = el('div', 'loc-depts');
    depts.forEach(([nm, tot, p], i) => {
      const r = el('div', 'loc-dept' + (i >= 15 ? ' more' : '')); r.hidden = i >= 15;
      const top = el('div', 'loc-dept-top'); top.append(el('span', null, nm), el('b', null, bigMoney(tot)));
      r.append(top, bar(tot / depts[0][1]), el('small', 'lob-dim', n(p) + ' ' + unit + ' · ' + (tot / total * 100).toFixed(1) + '% of the total' + (cols && cols[nm] ? ' · ' + cols[nm] : '')));
      dl.append(r);
    });
    const wrap = el('div'); wrap.append(dl);
    if (depts.length > 15) { const all = el('button', 'lob-more tracker-web', 'Show all ' + n(depts.length) + ' departments'); all.type = 'button';
      all.addEventListener('click', () => { dl.querySelectorAll('.loc-dept.more').forEach(x => { x.hidden = false; }); all.hidden = true; }); wrap.append(all); }
    return wrap;
  }
  let sq = '', sy = 2026, sshown = 25;
  function drawState() {
    const list = box.querySelector('.loc-svendors'); if (!list) return; list.replaceChildren();
    const Y = SY.find(y => y.fy === sy), qq = sq.trim().toLowerCase();
    const vs = Y.vendors.map((v, i) => [v, i]).filter(([v]) => !qq || v[0].toLowerCase().includes(qq) || v[3].some(([d]) => d.toLowerCase().includes(qq)));
    vs.slice(0, qq ? 100 : sshown).forEach(([v, i]) => list.append(vendorRow(v, i, sy)));
    if (!vs.length) list.append(el('div', 'empty', 'No vendor in the state’s top list matches. Try part of a name, a county, or a department like Education.'));
    box.querySelector('.loc-smore').hidden = !!qq || sshown >= vs.length;
  }
  let query = '', shown = 25, built = false;
  function draw() {
    const list = box.querySelector('.loc-vendors'); list.replaceChildren();
    const qq = query.trim().toLowerCase();
    const vs = D.vendors.map((v, i) => [v, i]).filter(([v]) => !qq || v[0].toLowerCase().includes(qq) || v[3].some(([d]) => d.toLowerCase().includes(qq)));
    vs.slice(0, qq ? 100 : shown).forEach(([v, i]) => list.append(vendorRow(v, i)));
    if (!vs.length) list.append(el('div', 'empty', 'No vendor in Denver’s top 100 matches. Try part of a company name or a department like Airport.'));
    box.querySelector('.loc-more').hidden = !!qq || shown >= vs.length;
    $('#feed-sub').textContent = 'What the State of Colorado and Denver paid, and to whom';
  }
  function render() {
    if (built) { draw(); drawState(); return; }
    built = true;
    const area = el('div', 'tracker-area'); box.append(area);
    area.append(el('p', 'state-lead', 'What state and local governments pay, and to whom, starting with Colorado: the State of Colorado, from its own expense records, and the City and County of Denver, from its Open Checkbook. Each shows what every department paid and the vendors paid the most. Same rules for every vendor.'));
    const rule = el('div', 'lob-rule'); rule.append(el('strong', null, 'How it is counted: '), document.createTextNode('every payment in each government’s own records, added up by department and by vendor name exactly as the government writes it. The vendor lists leave out payroll, refunds, corrections, and payments with no name or a withheld name; the totals keep them, as the governments do.'));
    area.append(rule);
    const stats = el('div', 'lob-stats');
    if (S26) stats.append(stat('State of Colorado, fiscal year 2026', bigMoney(S26.total), 'July 2025 to June 2026, ' + n(S26.lines) + ' expense lines.'));
    stats.append(stat('City and County of Denver, 2025', bigMoney(D.total), n(D.payments) + ' payments.'));
    if (S26) { const pr = S26.excluded.find(x => /^Payroll/.test(x[0])); if (pr) stats.append(stat('State payroll and benefits', bigMoney(pr[2]), 'Fiscal year 2026. Counted in the state total, not in the vendor list.', 'lob-stat-people')); }
    area.append(stats);
    { const w = el('div', 'bud-act');
      if (S26) { const b = el('button', 'tracker-web', 'See the state in the Money web'); b.type = 'button'; b.prepend(art(WEB_ART)); b.addEventListener('click', () => openWeb(STATE_HUB)); w.append(b); }
      const b = el('button', 'tracker-web', 'See Denver in the Money web'); b.type = 'button'; b.prepend(art(WEB_ART)); b.addEventListener('click', () => openWeb(TOP_HUB)); w.append(b); area.append(w); }

    if (S26) {
      const Y25 = SY.find(y => y.fy === 2025), Y27 = SY.find(y => y.fy === 2027);
      const ss = section('State of Colorado: who the state paid the most', 'local-state');
      ss.append(el('p', 'bud-small', 'From the state’s Transparency Online Project (TOPS), every expense line in the state accounting system. The state paid ' + bigMoney(Y25.total) + ' in ' + FY(2025) + ', ' + bigMoney(S26.total) + ' in ' + FY(2026) + ', and ' + bigMoney(Y27.total) + ' in fiscal year 2027 so far (to ' + day(Y27.last) + '). Many of the biggest vendors are school districts, counties, hospitals and universities.'));
      const tools = el('div', 'lob-tools');
      const lab = el('label', 'tracker-search'), inp = el('input'); inp.type = 'search'; inp.autocomplete = 'off'; inp.placeholder = 'Vendor, county or department…';
      inp.addEventListener('input', () => { sq = inp.value; drawState(); }); lab.append(el('span', null, 'Find'), inp);
      tools.append(lab, chips('Fiscal year', [[2025, 'Fiscal year 2025'], [2026, 'Fiscal year 2026'], [2027, '2027 so far']], sy, v => { sy = v; sshown = 25; drawState(); }));
      const more = el('button', 'loc-smore lob-more tracker-web', 'Show 25 more'); more.type = 'button'; more.addEventListener('click', () => { sshown += 25; drawState(); });
      ss.append(tools, el('div', 'loc-svendors lob-firms'), more);
      area.append(ss);
      const sd = section('What each state department paid', 'local-state-departments');
      sd.append(el('p', 'bud-small', 'All ' + n(S26.depts.length) + ' departments in ' + FY(2026) + ', by what they paid out, with fiscal year 2025 for comparison.'));
      const prev = Object.fromEntries(Y25.depts.map(([nm, t]) => [nm, 'fiscal year 2025: ' + bigMoney(t)]));
      sd.append(deptList(S26.depts, S26.total, 'expense lines', prev));
      const xs = el('p', 'bud-small'); xs.textContent = 'Left out of the vendor list in fiscal year 2026, but counted in the total: ' + S26.excluded.map(([k, p, a]) => k.toLowerCase() + ', ' + bigMoney(a)).join('; ') + '.';
      sd.append(xs); area.append(sd);
    }

    const vs = section('City and County of Denver: who the city paid the most in 2025', 'local-vendors');
    vs.append(el('p', 'bud-small', 'From Denver’s Open Checkbook: every 2025 payment (' + n(D.payments) + ' payments, ' + day(D.first) + ' to ' + day(D.last) + '). Each vendor’s payments added together, with the departments that paid it the most.'));
    const tools = el('div', 'lob-tools');
    const lab = el('label', 'tracker-search'), inp = el('input'); inp.type = 'search'; inp.autocomplete = 'off'; inp.placeholder = 'Vendor or department…';
    inp.addEventListener('input', () => { query = inp.value; draw(); }); lab.append(el('span', null, 'Find'), inp); tools.append(lab);
    const more = el('button', 'loc-more lob-more tracker-web', 'Show 25 more'); more.type = 'button'; more.addEventListener('click', () => { shown += 25; draw(); });
    vs.append(tools, el('div', 'loc-vendors lob-firms'), more);
    area.append(vs);

    const ds = section('What each Denver department paid in 2025', 'local-departments');
    const pay = D.excluded.find(x => /^Payroll/.test(x[0]));
    ds.append(el('p', 'bud-small', 'All ' + n(D.depts.length) + ' departments, by what they paid out. The Department of Finance total includes payroll taxes and withholdings paid for the whole city' + (pay ? ' (' + bigMoney(pay[2]) + ')' : '') + '. Salaries are not in the checkbook.'));
    ds.append(deptList(D.depts, D.total, 'payments'));
    area.append(ds);

    const lim = section('Limits');
    const ylate = D.y2026;
    ['A payment is money a government sent. It is not a contract: one contract can be paid over many years, and one vendor can hold many contracts.',
      'Vendor names are written the way each government writes them. One company can show up under two names, and two companies can share a name. A name alone does not prove two records are the same company.',
      'Many payments go to other public bodies: school districts, counties, cities, hospitals and universities. They are listed like any other vendor. The federal Department of Health and Human Services is one of the state’s biggest vendors, as the state’s records name it; the records do not say what each payment was for.',
      S26 ? 'The state counts expense lines, not checks: one payment can have several lines. Its TOPS page says vendor names are not shown for higher education and the Department of Transportation or for confidential payments, and that transfers and adjustments are left out. In fiscal year 2026, ' + bigMoney((S26.excluded.find(x => /withheld/.test(x[0])) || [0, 0, 0])[2]) + ' went to vendors whose names the state withholds.' : '',
      S26 ? 'The state records were read from the TOPS expense view, one department and one month at a time (' + n(S.file.exports) + ' files, ' + n(S.file.rows) + ' lines, read ' + day(S.file.fetched) + '). Fiscal year 2027 is only part of a year.' : '',
      ylate ? 'Denver’s checkbook stops early in 2026: it lists ' + n(ylate.payments) + ' payments worth ' + bigMoney(ylate.total) + ', almost all from January, and none after ' + day(ylate.last) + '. The city’s own totals show the same. So this page uses 2025, the last full year. We will add 2026 when the city does.' : '',
      'The link on Denver’s checkbook page to download every payment returns only January to March 2025, so we read the city’s public checkbook data service instead (' + n(D.file.rows) + ' rows, read ' + day(D.file.fetched) + '). The payments add up to the city’s own 2025 total, to the dollar.',
      'More Colorado cities and counties, and other states, can be added the same way.'].filter(Boolean).forEach(t => lim.append(el('p', 'bud-small', t)));
    area.append(lim);
    const src = el('p', 'bud-note'); src.append(document.createTextNode('Checked ' + M.built + '. Sources: '));
    M.sources.forEach(([t, u], i) => { if (i) src.append(document.createTextNode(' · ')); src.append(ext(t, u)); });
    area.append(src);
    draw(); drawState();
  }
  function openRow(k, st) {
    setView('local');
    const pre = st ? 'state-' : 'local-';
    let c = document.getElementById(pre + k);
    if (!c) {
      if (st && S26) { sy = 2026; const v = S26.vendors.find(x => x[4] === k), inp = box.querySelector('#local-state .tracker-search input'); if (v && inp) { inp.value = v[0]; sq = v[0]; drawState(); } }
      else { const v = D.vendors.find(x => x[4] === k), inp = box.querySelector('#local-vendors .tracker-search input'); if (v && inp) { inp.value = v[0]; query = v[0]; draw(); } }
      c = document.getElementById(pre + k);
    }
    if (c) { c.classList.add('on'); c.scrollIntoView({ block: 'start', behavior: 'smooth' }); setTimeout(() => c.classList.remove('on'), 2400); }
  }
  const base = setView;
  setView = function (v) {
    base(v);
    box.hidden = v !== 'local';
    if (v === 'local') { $('#feed-title').textContent = 'The local spending tracker'; render(); }
  };
  const q = new URLSearchParams(location.search);
  if (q.get('view') === 'local') {
    setView('local');
    const m = /^#(local|state)-([a-z0-9-]+)$/.exec(location.hash);
    if (m && m[2] !== 'state' && m[2] !== 'vendors' && m[2] !== 'departments') openRow(m[2], m[1] === 'state');
    else if (location.hash) { const c = document.getElementById(location.hash.slice(1)); if (c) c.scrollIntoView({ block: 'start' }); }
  }
})();
