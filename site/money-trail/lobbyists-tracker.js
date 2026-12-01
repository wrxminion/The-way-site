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
      let left = M.parts.length;
      const one = () => { if (--left === 0) { loading = false; prep(); done(); } };
      if (!left) { left = 1; one(); return; }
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
      const src = el('p', 'bud-note'); src.append(document.createTextNode('Checked ' + M.built + '. Sources: '));
      M.sources.concat(L.states.map(s => [s.name + ' (' + s.agency + ')', s.page])).forEach(([t, u], i) => { if (i) src.append(document.createTextNode(' · ')); src.append(ext(t, u)); });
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
})();
