// D330 (Dec 2026): one navigation for the Money page, built from one list of tools (the tool registry below), so the
// four main tabs, the "All Money tools" picker, the Browse and Investigations pages and the sub-tabs all use the same
// names, descriptions and destinations.
//   Main tabs: Web (the Money web), Transactions (the dated records, was "Timeline"), Browse (directories of names),
//   Investigations (financial investigations). Every other tool is one pick away in the searchable picker.
//   Six broad topics moved to the Timeline section (/timeline/<topic>/); nav-early.js sends old links there.
// It also: shows each tool's "Data through" and "Last checked" dates, keeps the filters in the address so a link
// restores them, gives the Money web the width until a record is picked, lists the connections the web leaves out,
// and on a topic page (/timeline/<topic>/) sends Money links back to the Money page.
// Loaded last, after app.js and every tracker. Text goes in with textContent.
(function () {
  'use strict';
  if (typeof setView !== 'function' || typeof $ !== 'function') return;
  const START = window.TW_NAV_START || {};
  const TOPIC_PAGE = document.body.classList.contains('tw-topic-page');
  const el = (tag, cls, text) => { const d = document.createElement(tag); if (cls) d.className = cls; if (text != null) d.textContent = text; return d; };
  const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const longDate = s => { s = String(s || ''); let m = /^(\d{4})-(\d\d)-(\d\d)/.exec(s); if (m) return MON[+m[2] - 1] + ' ' + (+m[3]) + ', ' + m[1]; m = /^(\d{4})-(\d\d)$/.exec(s); if (m) return MON[+m[2] - 1] + ' ' + m[1]; return s; };

  // ---- The tool registry. One row per tool. tab = which main tab it sits under; group = its heading in the picker.
  const GROUPS = [['campaign', 'Campaign finance'], ['people', 'People and organizations'], ['public', 'Public spending'], ['lobbying', 'Lobbying and influence']];
  const TABS = [['web', 'Web', 'network'], ['transactions', 'Transactions', 'timeline'], ['browse', 'Browse', 'browse'], ['investigations', 'Investigations', 'investigations']];
  const FAMILIES = {
    lobby: { label: 'Lobbying', ids: ['lobbying', 'lobbyists', 'revolving'] },
    public: { label: 'Public spending', ids: ['contracts', 'local'] }
  };
  const T = (id, label, tab, group, desc, extra) => Object.assign({ id, label, tab, group, desc }, extra || {});
  const TOOLS = [
    T('network', 'Money web', 'web', 'campaign', 'Pick one name and see every recorded money line to and from it.'),
    T('timeline', 'Transactions', 'transactions', 'campaign', 'Every dated money record, newest first. Transaction and filing dates are shown apart.'),
    T('pacs', 'PACs', 'browse', 'campaign', 'Political action committees, super PACs and hybrid PACs.'),
    T('campaigns', 'Campaign committees', 'browse', 'campaign', 'Candidates\u2019 own campaign committees.'),
    T('parties', 'Party committees', 'browse', 'campaign', 'National and state party committees, every party listed the same way.'),
    T('states', 'States', 'browse', 'campaign', 'Each state\u2019s ballot measures, money and review gaps, on a map.'),
    T('people', 'People', 'browse', 'people', 'Candidates, members of Congress, justices and people who gave.'),
    T('companies', 'Companies', 'browse', 'people', 'Companies, their PACs, lobbying and federal contracts.'),
    T('nonprofits', 'Nonprofits', 'browse', 'people', 'Nonprofits, from their IRS Form 990 tax returns.'),
    T('media', 'Media', 'browse', 'people', 'Media companies, outlets and owners, and their political money.'),
    T('departments', 'Departments and agencies', 'browse', 'public', 'Federal departments and agencies, state and city offices, and federal budgets.'),
    T('orgs', 'Other and unresolved', 'browse', 'people', 'Names on filings that no other list has yet, or whose legal identity is not settled.'),
    T('contracts', 'Federal contracts', 'investigations', 'public', 'Federal contracts and grants, ICE first, and the companies paid.', { family: 'public' }),
    T('local', 'State and local spending', 'investigations', 'public', 'What Denver and the State of Colorado paid, and to whom.', { family: 'public' }),
    T('tariffs', 'Tariffs', 'investigations', 'public', 'Tariffs collected, refunds paid, and what companies said they did with them.'),
    T('lobbying', 'Spending', 'investigations', 'lobbying', 'Lobbying spending by client and firm, quarter by quarter, from lda.gov.', { family: 'lobby', long: 'Lobbying: Spending' }),
    T('lobbyists', 'Find a lobbyist', 'investigations', 'lobbying', 'Search federal and state lobbyist registrations by name.', { family: 'lobby', long: 'Lobbying: Find a lobbyist' }),
    T('revolving', 'Former officials', 'investigations', 'lobbying', 'Former members of Congress who now lobby, and for whom.', { family: 'lobby', long: 'Lobbying: Former officials' }),
    T('stocks', 'Officials\u2019 investments', 'investigations', 'lobbying', 'Stock trades that members of the House reported.'),
    T('family', 'Trump family money', 'investigations', 'lobbying', 'Money and gifts to the President\u2019s family and businesses, next to government decisions.')
  ];
  // Topics that moved to the Timeline section. The Money page links to them under "Related timelines".
  const TOPICS = [
    { id: 'wars', slug: 'war', label: 'War tracker', cat: 'War and security' },
    { id: 'israel', slug: 'israel', label: 'Israel tracker', cat: 'U.S. foreign policy' },
    { id: 'promises', slug: 'promises', label: 'Promises vs votes', cat: 'Government decisions' },
    { id: 'covid', slug: 'covid', label: 'COVID and flu', cat: 'Public health' },
    { id: 'healthcare', slug: 'health-care', label: 'Health care', cat: 'Health policy' },
    { id: 'food', slug: 'food', label: 'Food tracker', cat: 'Prices, recalls and regulation' }
  ];
  const BY = new Map(TOOLS.map(t => [t.id, t])), TOPIC = new Map(TOPICS.map(t => [t.id, t]));
  const longLabel = t => t.long || t.label;
  window.TW_MONEY_TOOLS = { groups: GROUPS, tabs: TABS, tools: TOOLS, topics: TOPICS, families: FAMILIES };

  // ---- "Data through" and "Last checked" for each tool, read from the data files themselves.
  let txThrough = '';
  try { (RESEARCH.transactions || []).forEach(t => { if (/^\d{4}-\d\d-\d\d$/.test(t.transaction_date || '') && t.transaction_date > txThrough) txThrough = t.transaction_date; }); } catch (e) { /* no records */ }
  const fecDate = () => ((RESEARCH.meta || {}).fec || {}).updated || '';
  const M = (g, k) => { const x = window[g]; if (!x) return ''; const m = x.meta || {}; return m[k] || x[k] || ''; };
  function dates(id) {
    const fec = { through: txThrough, checked: fecDate(), note: 'FEC filings' };
    switch (id) {
      case 'network': case 'timeline': case 'pacs': case 'campaigns': case 'parties': case 'people': case 'orgs': return fec;
      case 'states': return { through: '', checked: (RESEARCH.meta || {}).generated_on || '' };
      case 'companies': return { through: M('TW_COMPANIES', 'lobby_through'), checked: M('TW_COMPANIES', 'built') };
      case 'nonprofits': return { through: '', checked: M('TW_NONPROFITS', 'checked') };
      case 'media': return { through: '', checked: String(M('TW_MEDIA', 'retrieved')).slice(0, 10) };
      case 'departments': { const b = (window.TW_BUDGETS || {}).money_in || {}; return { through: b.through || '', checked: '' }; }
      case 'contracts': return { through: '', checked: M('TW_CONTRACTS', 'built') };
      case 'local': return { through: '', checked: M('TW_LOCAL', 'built') };
      case 'tariffs': return { through: '', checked: M('TW_TARIFFS', 'checked') };
      case 'lobbying': return { through: M('TW_LOBBYING', 'through'), checked: M('TW_LOBBYING', 'built') };
      case 'lobbyists': return { through: '', checked: '' };
      case 'revolving': return { through: '', checked: M('TW_REVOLVING', 'built') };
      case 'stocks': return { through: M('TW_STOCKS', 'thru'), checked: M('TW_STOCKS', 'built') };
      case 'family': return { through: '', checked: M('TW_FAMILY', 'checked') };
      case 'wars': return { through: '', checked: M('TW_WARS', 'checked') };
      case 'israel': return { through: '', checked: M('TW_ISRAEL', 'checked') };
      case 'promises': return { through: '', checked: M('TW_PROMISES', 'built') };
      case 'covid': { const c = window.TW_COVID || {}; return { through: (c.now || {}).week || (c.deaths || {}).complete_through || '', checked: M('TW_COVID', 'checked') }; }
      case 'healthcare': return { through: '', checked: M('TW_HEALTH', 'checked') };
      case 'food': return { through: M('TW_FOOD', 'latest_month'), checked: M('TW_FOOD', 'built') };
      default: return { through: '', checked: '' };
    }
  }
  function datesLine(id, box) {
    const d = dates(id); box.replaceChildren();
    const add = (k, v) => { const s = el('span', 'tw-date'); s.append(el('b', null, k + ': '), document.createTextNode(v ? longDate(v) : 'not recorded in this data')); box.append(s); };
    if (d.through) add('Data through', d.through);
    add('Last checked', d.checked);
    box.hidden = false;
  }

  // ---- On a topic page (/timeline/<topic>/) only the topic shows. A link to any Money view goes to the Money page.
  if (TOPIC_PAGE) {
    const topic = document.body.dataset.topic;
    document.body.classList.add('mt-topic');
    const wb = $('#workbench'), dc = $('#detail-content');
    if (wb) wb.classList.add('mt-solo');
    if (wb && dc) new MutationObserver(() => wb.classList.add('mt-picked')).observe(dc, { childList: true });
    const base = setView;
    setView = function (v) {
      if (v === topic) { base(v); return; }
      const q = new URLSearchParams(); q.set('view', v); if (v === 'network' && graphHub) q.set('hub', graphHub);
      location.href = '/money-trail/?' + q.toString();
    };
    const dl = $('#tw-topic-dates'); if (dl) datesLine(topic, dl);
    if (view !== topic) base(topic);
    return;
  }

  // ---- The Money page.
  const oldNav = $('nav.tabs');
  const center = $('.center-panel'), wb = $('#workbench');
  if (!oldNav || !center || !wb) return;
  oldNav.hidden = true; oldNav.classList.add('mt-old-tabs');
  const follow = oldNav.querySelector('.mt-follow');

  const nav = el('nav', 'mt-nav'); nav.setAttribute('aria-label', 'Money sections');
  const row = el('div', 'mt-nav-row');
  const tabs = el('div', 'mt-tabs');
  const tabLinks = new Map();
  TABS.forEach(([key, label, v]) => {
    const a = el('a', 'mt-tab', label); a.href = '?view=' + (v === 'timeline' ? 'transactions' : v === 'network' ? 'web' : v); a.dataset.tab = key;
    a.addEventListener('click', ev => { if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.button) return; ev.preventDefault(); setView(v); });
    tabLinks.set(key, a); tabs.append(a);
  });
  row.append(tabs);

  // The "All Money tools" picker: a button that opens a searchable, grouped list.
  const pick = el('div', 'mt-picker');
  const pbtn = el('button', 'mt-picker-btn'); pbtn.type = 'button'; pbtn.setAttribute('aria-haspopup', 'dialog'); pbtn.setAttribute('aria-expanded', 'false');
  const pbLabel = el('span', 'mt-picker-label', 'All Money tools'), pbNow = el('span', 'mt-picker-now', '');
  pbtn.append(pbLabel, pbNow, el('span', 'mt-picker-caret', '▾'));
  const pop = el('div', 'mt-picker-pop'); pop.hidden = true; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', 'All Money tools');
  const phead = el('div', 'mt-picker-head');
  const pin = el('input', 'mt-picker-input'); pin.type = 'search'; pin.placeholder = 'Search the tools'; pin.autocomplete = 'off';
  pin.setAttribute('role', 'combobox'); pin.setAttribute('aria-expanded', 'true'); pin.setAttribute('aria-controls', 'mt-picker-list'); pin.setAttribute('aria-autocomplete', 'list'); pin.setAttribute('aria-label', 'Search the Money tools');
  const pclose = el('button', 'mt-picker-close', 'Close ✕'); pclose.type = 'button';
  phead.append(pin, pclose);
  const plist = el('div', 'mt-picker-list'); plist.id = 'mt-picker-list'; plist.setAttribute('role', 'listbox'); plist.setAttribute('aria-label', 'Money tools');
  const pfoot = el('div', 'mt-picker-foot');
  const rel = el('a', 'mt-picker-related', 'Related timelines: war, foreign policy, health, food and more →'); rel.href = '/timeline/#topics';
  pfoot.append(rel);
  pop.append(phead, plist, pfoot);
  pick.append(pbtn, pop);
  const live = el('p', 'mt-sr'); live.setAttribute('aria-live', 'polite'); live.id = 'mt-nav-live';
  const side = el('div', 'mt-nav-side');
  const relLink = el('a', 'mt-related', 'Related timelines →'); relLink.href = '/timeline/#topics';
  side.append(pick, relLink);
  row.append(side);
  nav.append(row);

  // Sub-tabs for a tool family (Lobbying, Public spending), and the line that says where you are.
  const sub = el('div', 'mt-subtabs'); sub.hidden = true;
  const here = el('div', 'mt-here');
  const crumb = el('p', 'mt-crumb'), desc = el('p', 'mt-desc'), dl = el('p', 'tw-dates');
  here.append(crumb, desc, dl);
  nav.append(sub, here, live);
  oldNav.parentNode.insertBefore(nav, oldNav);
  if (follow) { const f = follow.cloneNode(true); f.className = 'mt-follow-link'; here.append(f); }

  // Picker items.
  let items = [], act = -1;
  function drawPicker() {
    const q = pin.value.trim().toLowerCase(), words = q.split(/\s+/).filter(Boolean);
    plist.replaceChildren(); items = [];
    GROUPS.forEach(([g, gl]) => {
      const rows = TOOLS.filter(t => t.group === g && words.every(w => (longLabel(t) + ' ' + t.desc + ' ' + gl).toLowerCase().includes(w)));
      if (!rows.length) return;
      const grp = el('div', 'mt-picker-group'); grp.setAttribute('role', 'group');
      const h = el('div', 'mt-picker-gh', gl); h.id = 'mt-pg-' + g; grp.setAttribute('aria-labelledby', h.id);
      grp.append(h);
      rows.forEach(t => {
        const o = el('div', 'mt-picker-opt'); o.id = 'mt-opt-' + t.id; o.setAttribute('role', 'option');
        o.dataset.tool = t.id; o.setAttribute('aria-selected', t.id === view ? 'true' : 'false');
        o.append(el('span', 'mt-opt-name', longLabel(t)), el('span', 'mt-opt-desc', t.desc));
        if (t.id === view) o.append(el('span', 'mt-opt-now', 'Showing now'));
        o.addEventListener('click', () => choose(t.id));
        o.addEventListener('mousemove', () => { act = items.indexOf(o); mark(); });
        grp.append(o); items.push(o);
      });
      plist.append(grp);
    });
    TOPICS.filter(t => words.every(w => (t.label + ' ' + t.cat + ' timeline').toLowerCase().includes(w))).forEach((t, i, arr) => {
      if (i === 0) { const grp = el('div', 'mt-picker-group'); grp.setAttribute('role', 'group'); const h = el('div', 'mt-picker-gh', 'Moved to Timeline'); h.id = 'mt-pg-topics'; grp.setAttribute('aria-labelledby', h.id); grp.append(h); plist.append(grp); }
      const grp = plist.lastChild;
      const o = el('div', 'mt-picker-opt mt-opt-topic'); o.id = 'mt-opt-' + t.id; o.setAttribute('role', 'option'); o.setAttribute('aria-selected', 'false'); o.dataset.href = '/timeline/' + t.slug + '/';
      o.append(el('span', 'mt-opt-name', t.label + ' →'), el('span', 'mt-opt-desc', 'Timeline · ' + t.cat));
      o.addEventListener('click', () => { location.href = o.dataset.href; });
      o.addEventListener('mousemove', () => { act = items.indexOf(o); mark(); });
      grp.append(o); items.push(o);
    });
    if (!items.length) plist.append(el('p', 'mt-picker-none', 'No tool matches. Try another word, such as PAC, lobbying or contracts.'));
    act = items.length ? Math.max(0, items.findIndex(o => o.dataset.tool === view)) : -1;
    if (q) act = items.length ? 0 : -1;
    mark();
  }
  function mark() {
    items.forEach((o, i) => o.classList.toggle('active', i === act));
    if (act >= 0 && items[act]) { pin.setAttribute('aria-activedescendant', items[act].id); items[act].scrollIntoView({ block: 'nearest' }); } else pin.removeAttribute('aria-activedescendant');
  }
  const SHEET = matchMedia('(max-width: 760px)');
  function openPicker() { if (SHEET.matches) { pop.classList.add('mt-sheet'); document.body.append(pop); } pop.hidden = false; pbtn.setAttribute('aria-expanded', 'true'); pick.classList.add('open'); document.body.classList.add('mt-picker-on'); pin.value = ''; drawPicker(); pin.focus(); }
  function closePicker(back) { if (pop.hidden) return; pop.hidden = true; pbtn.setAttribute('aria-expanded', 'false'); pick.classList.remove('open'); document.body.classList.remove('mt-picker-on'); if (pop.classList.contains('mt-sheet')) { pop.classList.remove('mt-sheet'); pick.append(pop); } if (back) pbtn.focus(); }
  function choose(id) { closePicker(true); setView(id); live.textContent = 'Showing ' + longLabel(BY.get(id)) + '.'; }
  pbtn.addEventListener('click', () => pop.hidden ? openPicker() : closePicker(true));
  pclose.addEventListener('click', () => closePicker(true));
  pin.addEventListener('input', drawPicker);
  pin.addEventListener('keydown', ev => {
    if (ev.key === 'ArrowDown') { ev.preventDefault(); if (items.length) { act = (act + 1) % items.length; mark(); } }
    else if (ev.key === 'ArrowUp') { ev.preventDefault(); if (items.length) { act = (act - 1 + items.length) % items.length; mark(); } }
    else if (ev.key === 'Home' && !pin.value) { ev.preventDefault(); act = 0; mark(); }
    else if (ev.key === 'End' && !pin.value) { ev.preventDefault(); act = items.length - 1; mark(); }
    else if (ev.key === 'Enter') { ev.preventDefault(); const o = items[act]; if (o) o.click(); }
  });
  pop.addEventListener('keydown', ev => {
    if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); closePicker(true); }
    if (ev.key === 'Tab') { // keep focus inside the open picker
      const f = [pin, pclose, rel]; const i = f.indexOf(document.activeElement);
      if (ev.shiftKey && i <= 0) { ev.preventDefault(); f[f.length - 1].focus(); } else if (!ev.shiftKey && i === f.length - 1) { ev.preventDefault(); f[0].focus(); }
    }
  });
  document.addEventListener('pointerdown', ev => { if (!pop.hidden && !pick.contains(ev.target) && !pop.contains(ev.target)) closePicker(false); });

  // ---- Browse and Investigations: two index views built from the registry.
  const browse = el('div', 'mt-index'); browse.id = 'browse-view'; browse.hidden = true;
  const inv = el('div', 'mt-index'); inv.id = 'investigations-view'; inv.hidden = true;
  center.append(browse, inv);
  const go = id => ev => { if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.button) return; ev.preventDefault(); setView(id); live.textContent = 'Showing ' + longLabel(BY.get(id)) + '.'; };
  function toolLink(t, cls) { const a = el('a', cls || 'mt-index-link'); a.href = '?view=' + t.id; a.append(el('b', null, longLabel(t)), el('span', null, t.desc)); a.addEventListener('click', go(t.id)); return a; }
  function photo(key) {
    const p = (window.TW_TOOL_ART || {})[key]; if (!p) return null;
    const f = el('figure', 'mt-card-photo'), img = el('img'); img.src = p.src; img.width = p.w; img.height = p.h; img.alt = p.alt; img.loading = 'lazy'; img.decoding = 'async';
    const cap = el('figcaption'); cap.append(document.createTextNode('Photo: '));
    const a = el('a', null, p.author + ' ↗'); a.href = p.page; a.rel = 'noopener'; cap.append(a);
    if (p.license === 'Public domain') cap.append(document.createTextNode('. Public domain.'));
    else { cap.append(document.createTextNode(', ')); const l = el('a', null, p.license + ' ↗'); l.href = p.license_url; l.rel = 'noopener'; cap.append(l, document.createTextNode('.')); }
    f.append(img, cap); return f;
  }
  function drawBrowse() {
    browse.replaceChildren(el('p', 'mt-index-lead', 'Every list of names in the Money data. Pick one to see its names, largest first, and open any of them in the Money web.'));
    GROUPS.forEach(([g, gl]) => {
      const rows = TOOLS.filter(t => t.tab === 'browse' && t.group === g); if (!rows.length) return;
      const s = el('section', 'mt-index-sec'); s.append(el('h3', 'mt-index-h', gl));
      const ul = el('ul', 'mt-index-list'); rows.forEach(t => { const li = el('li'); li.append(toolLink(t)); ul.append(li); }); s.append(ul); browse.append(s);
    });
  }
  function drawInv() {
    inv.replaceChildren(el('p', 'mt-index-lead', 'Financial investigations: each follows one kind of money from its official records. Every figure names its source.'));
    const cards = el('ul', 'mt-inv-cards');
    const card = (title, text, art, ids, timeline) => {
      const li = el('li', 'mt-inv-card'), body = el('div', 'mt-inv-body');
      body.append(el('h3', 'mt-inv-h', title), el('p', 'mt-inv-text', text));
      const ul = el('ul', 'mt-inv-tools'); ids.forEach(id => { const li2 = el('li'); li2.append(toolLink(BY.get(id), 'mt-inv-link')); ul.append(li2); }); body.append(ul);
      if (timeline) { const a = el('a', 'mt-inv-tl', timeline[0]); a.href = timeline[1]; a.addEventListener('click', ev => { if (ev.metaKey || ev.ctrlKey || ev.shiftKey) return; ev.preventDefault(); setView(timeline[2]); setTimeout(() => { const t = document.getElementById(timeline[3]); if (t) t.scrollIntoView({ block: 'start' }); }, 60); }); body.append(a); }
      const ph = photo(art); if (ph) li.append(ph); li.append(body); cards.append(li);
    };
    card('Lobbying', 'Who pays lobbyists, who the lobbyists are, and which former officials now lobby.', 'lobbying', ['lobbying', 'lobbyists', 'revolving']);
    card('Public spending', 'Where federal, state and city money went, and which companies were paid.', 'public', ['contracts', 'local']);
    card('Tariffs', 'Tariffs collected, refunds paid, and what companies said they did with the refunds.', 'tariffs', ['tariffs'], ['Timeline: court rulings, orders and refunds →', '?view=tariffs#tar-timeline', 'tariffs', 'tar-timeline']);
    card('Trump family money', 'Money and gifts to the President\u2019s family and businesses, next to the government decisions around them.', 'family', ['family'], ['Timeline: money, decisions and statements side by side →', '?view=family#fam-sync', 'family', 'fam-sync']);
    card('Officials\u2019 investments', 'Stock trades that members of the House reported, with the filing for each.', 'stocks', ['stocks']);
    inv.append(cards);
  }
  drawBrowse(); drawInv();

  // ---- Which tab and sub-tab a view belongs to, and the panels it needs.
  const tabOf = v => v === 'network' ? 'web' : v === 'timeline' ? 'transactions' : v === 'browse' ? 'browse' : v === 'investigations' ? 'investigations' : (BY.get(v) || {}).tab || '';
  const FILTER_VIEWS = new Set(['network', 'timeline']);
  const KEY = 'tw-mt-hidden-panels';
  const saved = () => { try { return localStorage.getItem(KEY) != null; } catch (e) { return false; } };
  let pickedHere = false;
  function panels(v) {
    const solo = !FILTER_VIEWS.has(v);
    wb.classList.toggle('mt-solo', solo);
    pickedHere = false; wb.classList.remove('mt-picked');
    const toggles = $('#mt-panel-toggles'); if (toggles) toggles.hidden = solo;
  }
  if (!saved()) { // first visit on this device: the web gets the width. Filters fold away; the inspector opens on a pick.
    const bf = $('#toggle-filter'), bi = $('#toggle-inspector');
    if (bf && !wb.classList.contains('no-filter')) { wb.classList.add('no-filter'); bf.textContent = 'Show filters'; bf.setAttribute('aria-pressed', 'true'); }
    if (bi && !wb.classList.contains('no-inspector')) { wb.classList.add('no-inspector'); bi.textContent = 'Show inspector'; bi.setAttribute('aria-pressed', 'true'); }
  }
  const content = $('#detail-content');
  if (content) new MutationObserver(() => { if (!pickedHere) { pickedHere = true; wb.classList.add('mt-picked'); } }).observe(content, { childList: true });

  function drawHere(v) {
    const t = BY.get(v), tab = tabOf(v);
    TABS.forEach(([key]) => { const a = tabLinks.get(key), on = key === tab; a.classList.toggle('active', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    pbNow.textContent = t ? longLabel(t) : v === 'browse' ? 'Browse' : v === 'investigations' ? 'Investigations' : '';
    pbtn.setAttribute('aria-label', 'All Money tools. Showing now: ' + (pbNow.textContent || 'none') + '. Open the list.');
    // Sub-tabs.
    const fam = t && t.family ? FAMILIES[t.family] : null;
    sub.replaceChildren(); sub.hidden = !fam;
    if (fam) {
      sub.append(el('span', 'mt-sub-label', fam.label + ':'));
      fam.ids.forEach(id => { const x = BY.get(id), a = el('a', 'mt-sub', x.label); a.href = '?view=' + id; if (id === v) { a.classList.add('active'); a.setAttribute('aria-current', 'page'); } a.addEventListener('click', go(id)); sub.append(a); });
    }
    // Where you are, what it is, and how fresh it is.
    crumb.replaceChildren();
    const tabName = (TABS.find(x => x[0] === tab) || [])[1];
    if (tabName && tab !== 'web' && tab !== 'transactions' && v !== tab) { const a = el('a', null, tabName); a.href = '?view=' + tab; a.addEventListener('click', ev => { ev.preventDefault(); setView(tab); }); crumb.append(a, document.createTextNode(' › ')); }
    if (fam) crumb.append(document.createTextNode(fam.label + ' › '));
    crumb.append(el('b', null, t ? t.label : tabName || ''));
    crumb.hidden = !t; // Browse and Investigations already say their name in the panel title
    desc.textContent = t ? t.desc : '';
    if (t) datesLine(v, dl); else { dl.hidden = true; dl.replaceChildren(); }
  }

  // ---- setView: Browse and Investigations, moved topics, and the rest of the bookkeeping.
  const base = setView;
  setView = function (v) {
    if (TOPIC.has(v)) { // a moved topic: go to its new home. A card the tracker just opened keeps its #anchor.
      base(v);
      setTimeout(() => { const box = document.getElementById(v + '-view'), on = box && box.querySelector('.on[id]'); location.href = '/timeline/' + TOPIC.get(v).slug + '/?view=' + v + (on ? '#' + on.id : ''); }, 0);
      return;
    }
    base(v);
    browse.hidden = v !== 'browse'; inv.hidden = v !== 'investigations';
    if (v === 'browse') { $('#feed-title').textContent = 'Browse'; $('#feed-sub').textContent = 'Every list of names, by kind'; }
    if (v === 'investigations') { $('#feed-title').textContent = 'Investigations'; $('#feed-sub').textContent = 'Financial investigations, each from its official records'; }
    if (v === 'timeline') $('#feed-title').textContent = 'Transactions';
    panels(v); drawHere(v); omitted();
  };

  // ---- The Money web: the connections left out of the drawing, a note when the center belongs to a moved topic,
  // and the facts (type, place, official ID) for each name in the search list.
  const count = $('#graph-count');
  const omit = el('details', 'mt-omitted'); omit.hidden = true;
  if (count) count.after(omit);
  const topicNote = el('p', 'mt-topic-note'); topicNote.hidden = true;
  const ndesc = $('#network-desc'); if (ndesc) ndesc.after(topicNote);
  const HUBS_OF = [['war_hubs', 'wars'], ['israel_hubs', 'israel'], ['promise_hubs', 'promises']];
  function omitted() {
    if (view !== 'network' || typeof lastNet === 'undefined' || !lastNet) { omit.hidden = true; topicNote.hidden = true; return; }
    const left = lastNet.omitted || [];
    omit.replaceChildren(); omit.hidden = !left.length;
    if (left.length) {
      const f = norm(graphHub);
      omit.append(el('summary', null, left.length + (left.length === 1 ? ' connection is' : ' connections are') + ' not drawn (the web draws the ' + lastNet.edges.length + ' largest). See the list'));
      const ol = el('ol', 'mt-omitted-list');
      left.slice(0, 400).forEach(e => {
        const other = norm(e.from_name) === f ? e.to_name : e.from_name, dir = norm(e.from_name) === f ? 'to' : 'from';
        const li = el('li');
        const b = el('button', 'mt-omitted-go', other || 'Unnamed'); b.type = 'button'; b.title = 'Put ' + (other || 'it') + ' in the center';
        b.addEventListener('click', () => { if (!other) return; graphHub = other; if (!hubs.includes(other)) { hubs.push(other); prepareHubRefresh(); } $('#hub').value = graphHub; graphScale = 1; renderGraph(); $('#graph-wrap').scrollIntoView({ block: 'nearest' }); });
        const amt = e.amount_usd != null && e.amount_usd !== '' ? shortMoney(e.amount_usd) : 'no dollar amount';
        const tier = e.tier === 'itemized' || e.tier === 'fec' ? 'filing' : e.tier === 'reported' ? 'reported, not added up' : 'context link';
        li.append(el('span', 'mt-omitted-dir', dir), b, el('span', 'mt-omitted-amt', amt + ' · ' + tier + (e.date ? ' · ' + dateText(e.date) : '')));
        ol.append(li);
      });
      omit.append(ol);
      if (left.length > 400) omit.append(el('p', 'mt-omitted-more', 'The first 400 are listed. Use the filters to narrow the rest.'));
    }
    const m = (RESEARCH.meta || {}), hit = HUBS_OF.find(([k]) => (m[k] || []).includes(graphHub));
    topicNote.replaceChildren(); topicNote.hidden = !hit;
    if (hit) { const tp = TOPIC.get(hit[1]); const a = el('a', null, tp.label + ' timeline →'); a.href = '/timeline/' + tp.slug + '/'; topicNote.append(document.createTextNode('This name is part of a topic in the Timeline section (' + tp.cat + '): '), a); }
  }
  const baseGraph = renderGraph;
  renderGraph = function () { baseGraph.apply(this, arguments); omitted(); };

  // ---- Filters in the address, so a shared link restores them. They stay set when you switch views.
  const F = [['state', '#state', 'ALL'], ['kind', '#kind', 'all'], ['min', '#minimum', '0'], ['dir', '#direction', 'desc']];
  const sp = new URLSearchParams(location.search);
  F.forEach(([k, sel, def]) => { const c = $(sel), v = sp.get(k); if (c && v != null && v !== def && [...c.options].some(o => o.value === v)) { c.value = v; c.dispatchEvent(new Event('change', { bubbles: true })); } });
  if (sp.get('rep') === '0') { const c = $('#show-reported'); if (c && c.checked) { c.checked = false; c.dispatchEvent(new Event('change', { bubbles: true })); } }
  function saveFilters() {
    const u = new URLSearchParams(location.search);
    F.forEach(([k, sel, def]) => { const c = $(sel); if (c && c.value !== def) u.set(k, c.value); else u.delete(k); });
    const r = $('#show-reported'); if (r && !r.checked) u.set('rep', '0'); else u.delete('rep');
    const s = $('#search'); if (s && s.value.trim()) u.set('q', s.value.trim()); else u.delete('q');
    try { history.replaceState(history.state, '', location.pathname + '?' + u.toString() + location.hash); } catch (e) { /* the address stays as it was */ }
  }
  ['#state', '#kind', '#minimum', '#direction', '#show-reported'].forEach(id => { const c = $(id); if (c) c.addEventListener('change', saveFilters); });
  { const s = $('#search'); if (s) s.addEventListener('input', saveFilters); }
  { const c = $('#clear-filters'); if (c) c.addEventListener('click', () => setTimeout(saveFilters, 0)); }

  // ---- Start on the view the address asked for (the page may have switched to the web while it loaded).
  const want = START.view || '';
  const known = v => BY.has(v) || v === 'browse' || v === 'investigations';
  if (known(want) && want !== view) setView(want); else setView(view);
  if (/^#(tar-timeline|fam-sync)$/.test(location.hash)) setTimeout(() => { const t = document.querySelector(location.hash); if (t) t.scrollIntoView({ block: 'start' }); }, 300);
})();
