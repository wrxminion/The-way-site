// D303 (Nov 2026): the Promises vs votes tab (?view=promises), its box in the Evidence inspector, and plain labels for its
// lines. Each card puts what a member said before a vote, in their own words where we found them, next to how they voted
// on the official roll call, and what they said afterward. Same rules for every member and every party.
// Data: promises.js (window.TW_PROMISES). Loaded after app.js. Text goes in with textContent. Uses the lob- styles.
(function () {
  'use strict';
  const P = window.TW_PROMISES, HUB = window.TW_PROMISE_HUB || {};
  if (!P || typeof setView !== 'function') return;
  const M = P.meta, V = P.votes;
  const box = document.getElementById('promises-view');
  const el = (tag, cls, text) => { const d = document.createElement(tag); if (cls) d.className = cls; if (text != null) d.textContent = text; return d; };
  const ext = (text, href) => { const a = el('a', 'bud-src lob-src', text + ' ↗'); a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; };
  const art = src => { const im = document.createElement('img'); im.src = src; im.alt = ''; im.width = 22; im.height = 24; im.className = 'tracker-btn-art'; im.decoding = 'async'; return im; };
  const WEB_ART = '/money-trail/art/money-web-link-blue.webp';
  const n = x => Number(x).toLocaleString('en-US');
  const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const day = s => { const m = /^(\d{4})-(\d\d)(?:-(\d\d))?$/.exec(s || ''); return !m ? s || '' : m[3] ? MON[+m[2] - 1] + ' ' + (+m[3]) + ', ' + m[1] : MON[+m[2] - 1] + ' ' + m[1]; };
  const PARTY = { R: 'Republican', D: 'Democrat', I: 'Independent' };
  const OUT = { kept: ['Voted the way they said', 'kept'], changed: ['Changed position before the vote, and said so', 'changed'], differed: ['Voted differently from what they said', 'differed'] };
  const HOW = { Yea: 'Yes', Aye: 'Yes', Nay: 'No', No: 'No', 'Not Voting': 'Did not vote' };
  const MP = window.TW_MEMBER_PAGES || {};
  const TOP_HUB = 'PROMISES VS VOTES, 2025 (PROMISES VS VOTES TRACKER)';
  const BY_HUB = new Map(); P.entries.forEach(e => e.members.forEach(m => { if (HUB[m[0]]) BY_HUB.set(norm(HUB[m[0]]), [e, m]); }));
  const seat = m => m[3] + (m[4] ? '-' + m[4].replace(/^0/, '') : '');
  const who = m => m[1] + ' (' + m[2] + '-' + seat(m) + ')';

  // ---- Plain labels for the lines and the dot.
  const baseKind = kindLabel;
  kindLabel = function (e) {
    const id = String((e && (e.id || e.event_id)) || '');
    if (e && e.record_kind === 'entity' && norm(e.name || '') === norm(TOP_HUB)) return 'Promises vs votes (Promises vs votes tracker)';
    if (e && e.record_kind === 'graph' && /^PRM-/.test(id)) return 'Promises vs votes: what this member said before a vote, and how they voted (no money on this link)';
    return baseKind(e);
  };
  function about(en, m) {
    const b = el('div', 'mt-about lob-about');
    b.append(el('div', 'mt-evcard-head', 'Promises vs votes'));
    b.append(el('p', 'mt-about-src', en.topic + ': ' + OUT[en.outcome][0].toLowerCase() + '.'));
    const a = el('a', 'detail-link mt-about-site', 'Open it on the Promises vs votes tracker, with every source →'); a.href = '?view=promises#promise-' + en.id;
    a.addEventListener('click', ev => { ev.preventDefault(); openCard(en.id); });
    b.append(a);
    return b;
  }
  const baseDetails = details;
  details = function (e) {
    baseDetails(e);
    if (!e || e.record_kind !== 'entity') return;
    const nm = norm(e.name || ''), hit = BY_HUB.get(nm);
    if (!hit && nm !== norm(TOP_HUB)) return;
    const head = document.querySelector('#detail-content .event-kind');
    if (!head) return;
    if (hit) { head.after(about(hit[0], hit[1])); return; }
    const b = el('div', 'mt-about lob-about'); b.append(el('div', 'mt-evcard-head', 'Promises vs votes'));
    b.append(el('p', 'mt-about-src', n(M.entries) + ' checks of what members said before a vote against how they voted.'));
    const a = el('a', 'detail-link mt-about-site', 'Open the Promises vs votes tracker →'); a.href = '?view=promises'; a.addEventListener('click', ev => { ev.preventDefault(); setView('promises'); }); b.append(a);
    head.after(b);
  };
  let added = false;
  (RESEARCH.meta.promise_hubs || []).forEach(h => { if (!hubs.includes(h)) { hubs.push(h); added = true; } });
  if (added && typeof prepareHubRefresh === 'function') prepareHubRefresh();
  if (!box) return;

  // ---- The tab.
  function openWeb(name) { graphHub = name; if (!hubs.includes(graphHub)) { hubs.push(graphHub); prepareHubRefresh(); } $('#hub').value = graphHub; graphScale = 1; setView('network'); $('.center-panel').scrollIntoView({ block: 'start', behavior: 'smooth' }); }
  function section(title, id) { const s = el('section', 'lob-sec'); if (id) s.id = id; s.append(el('h4', 'lob-h', title)); return s; }
  function quotes(list) {
    const ul = el('ul', 'prm-quotes');
    list.forEach(s => {
      const li = el('li', 'prm-quote' + (s.primary ? ' own' : ''));
      li.append(el('span', 'prm-date', day(s.date)));
      li.append(el(s.primary ? 'q' : 'span', 'prm-words', s.words));
      const src = el('small', 'lob-dim'); src.append(document.createTextNode((s.primary ? 'Their own words: ' : 'Reported by: ') + s.where + '. ')); src.append(ext('Source', s.url)); li.append(src);
      ul.append(li);
    });
    return ul;
  }
  function card(en) {
    const k = el('article', 'tracker-card bud-row lob-card prm-card'); k.id = 'promise-' + en.id;
    const top = el('div', 'lob-top'), head = el('div', 'lob-head');
    const one = en.members.length === 1 ? en.members[0] : null;
    head.append(el('span', 'lob-kind', one ? (PARTY[one[2]] || one[2]) + ' · ' + seat(one) : n(en.members.length) + ' ' + PARTY[en.members[0][2]] + 's'), el('h3', 'lob-name', one ? one[1] : en.members.map(m => m[1]).join(', ')));
    const badge = el('div', 'prm-out ' + OUT[en.outcome][1]); badge.append(el('span', 'lob-box-label', en.topic), el('b', null, OUT[en.outcome][0]));
    top.append(head, badge); k.append(top);
    k.append(el('p', 'prm-head', en.headline));
    k.append(el('h5', 'prm-h', 'What they said before the vote'), quotes(en.said));
    if (!en.own) k.append(el('p', 'bud-small', 'We did not find these words on the member’s own site or in the Congressional Record, so they come from two news reports.'));
    k.append(el('h5', 'prm-h', 'How they voted'));
    const vl = el('ul', 'prm-votes');
    Object.keys(en.votes).sort((a, b) => V[a].date < V[b].date ? -1 : 1).forEach(vk => {
      const v = V[vk], how = en.votes[vk], li = el('li');
      li.append(el('b', null, day(v.date) + ', ' + v.chamber + ' roll call ' + v.roll + ': ' + v.title + '. '), document.createTextNode(v.question + ' Result: ' + v.result + '. '));
      if (en.members.length === 1) li.append(el('strong', 'prm-how', 'Voted ' + (HOW[how[en.members[0][0]]] || how[en.members[0][0]]).toLowerCase() + '. '));
      else { const yes = en.members.filter(m => /Yea|Aye/.test(how[m[0]])), no = en.members.filter(m => /Nay|No/.test(how[m[0]]));
        li.append(el('strong', 'prm-how', (yes.length ? 'Voted yes: ' + (yes.length === en.members.length ? 'all ' + yes.length : yes.map(m => m[1]).join(', ')) + '. ' : '') + (no.length ? 'Voted no: ' + (no.length === en.members.length ? 'all ' + no.length : no.map(m => m[1]).join(', ')) + '. ' : ''))); }
      li.append(ext('Official roll call', v.url)); if (v.record) { li.append(document.createTextNode(' ')); li.append(ext('Congressional Record', v.record)); }
      vl.append(li);
    });
    k.append(vl);
    if (en.after.length) k.append(el('h5', 'prm-h', 'What they said about it'), quotes(en.after));
    const act = el('div', 'bud-act');
    if (one && HUB[one[0]]) { const b = el('button', 'tracker-web', 'See in the Money web'); b.type = 'button'; b.prepend(art(WEB_ART)); b.addEventListener('click', () => openWeb(HUB[one[0]])); act.append(b); }
    if (one && MP[one[0]]) { const a = el('a', 'tracker-web', 'Member page →'); a.href = '/government/congress/members/' + MP[one[0]] + '.html'; a.prepend(art(CABINET)); act.append(a); }
    if (!one) en.members.forEach(m => { if (MP[m[0]]) { const a = el('a', 'bud-src lob-src', m[1] + ' →'); a.href = '/government/congress/members/' + MP[m[0]] + '.html'; act.append(a); } });
    k.append(act);
    return k;
  }
  let query = '', party = 'all', out = 'all', built = false;
  function draw() {
    const list = box.querySelector('.prm-cards'); list.replaceChildren();
    const qq = query.trim().toLowerCase();
    let es = P.entries.filter(e => (party === 'all' || e.members.some(m => m[2] === party)) && (out === 'all' || e.outcome === out));
    if (qq) es = es.filter(e => e.members.some(m => m[1].toLowerCase().includes(qq) || m[3].toLowerCase() === qq) || e.topic.toLowerCase().includes(qq));
    es.forEach(e => list.append(card(e)));
    if (!list.children.length) list.append(el('div', 'empty', 'Nothing matches. Try a last name, a state like CO, or a bill like GENIUS.'));
    $('#feed-sub').textContent = n(es.length) + ' of ' + n(P.entries.length) + ' checks';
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
    area.append(el('p', 'state-lead', 'What members of Congress said they would do before a vote, next to how they voted on the official roll call. Each card shows their words with the date and the source, the roll call, and what they said about it afterward. Same rules for every member and every party.'));
    const rule = el('div', 'lob-rule'); rule.append(el('strong', null, 'How a card gets here: '), document.createTextNode('the member said, before a vote, how they would vote or what the bill must not do; we found it in their own words on an official page (their Senate or House site, or the Congressional Record) or in two news reports; and the vote is on the official roll call. A card says what happened. It does not say whether a change of mind was right or wrong, and it always shows the member’s own explanation when they gave one.'));
    area.append(rule);
    const O = M.outcomes, stats = el('div', 'lob-stats');
    stats.append(stat('Checks', n(M.entries), Object.keys(M.party).sort().reverse().map(p => n(M.party[p]) + ' about ' + PARTY[p] + 's').join(', ') + '; ' + n(M.members) + ' members in all.'),
      stat('Voted the way they said', n(O.kept || 0), 'Checks where the vote matched what the member said.'),
      stat('Changed before the vote', n(O.changed || 0), 'They said publicly, before voting, that they had changed their mind.'),
      stat('Voted differently', n(O.differed || 0), 'The vote did not match what they had said, with their reason shown.'));
    area.append(stats);
    { const w = el('div', 'bud-act'); const b = el('button', 'tracker-web', 'See these members in the Money web'); b.type = 'button'; b.prepend(art(WEB_ART)); b.addEventListener('click', () => openWeb(TOP_HUB)); w.append(b); area.append(w); }
    const cs = section('Said before, voted after', 'promises-cards');
    const tools = el('div', 'lob-tools');
    const lab = el('label', 'tracker-search'), inp = el('input'); inp.type = 'search'; inp.autocomplete = 'off'; inp.placeholder = 'Name, state or bill…';
    inp.addEventListener('input', () => { query = inp.value; draw(); }); lab.append(el('span', null, 'Find'), inp);
    tools.append(lab, chips('Party', [['all', 'Every party'], ['R', 'Republicans'], ['D', 'Democrats']], party, v => { party = v; draw(); }),
      chips('Outcome', [['all', 'Every outcome'], ['kept', 'Voted as said'], ['changed', 'Changed before'], ['differed', 'Voted differently']], out, v => { out = v; draw(); }));
    cs.append(tools, el('div', 'prm-cards lob-cards bud-list'));
    area.append(cs);
    const chk = section('Checked and not listed');
    chk.append(el('p', 'bud-small', 'We looked for these and did not list them, because we could not find a clear statement of how the member would vote before the vote:'));
    const ul = el('ul', 'lob-list'); P.checked_not_listed.forEach(t => ul.append(el('li', null, t))); chk.append(ul); area.append(chk);
    const lim = section('Limits');
    ['This is a short, growing list, not a score. It starts with the biggest 2025 votes where a member said ahead of time how they would vote. A member who never said how they would vote cannot be on it, so it is not a fair sample of anyone’s record.',
      'People change their minds when a bill changes. Where a bill was changed between what the member said and the vote, the card says so.',
      'Votes on the Senate list the site already tracks are checked against the official roll call files every time the page is built (' + n(M.checked_votes) + ' votes checked). The other votes were read from the official roll call or the Congressional Record.',
      'Quotes from news reports are kept short. Follow the source link for the full context.'].forEach(t => lim.append(el('p', 'bud-small', t)));
    area.append(lim);
    const src = el('p', 'bud-note'); src.append(document.createTextNode('Checked ' + M.built + '. Sources: '));
    M.sources.forEach(([t, u], i) => { if (i) src.append(document.createTextNode(' · ')); src.append(ext(t, u)); });
    area.append(src);
    draw();
  }
  function openCard(id) {
    setView('promises');
    const c = document.getElementById('promise-' + id);
    if (c) { c.classList.add('on'); c.scrollIntoView({ block: 'start', behavior: 'smooth' }); setTimeout(() => c.classList.remove('on'), 2400); }
  }
  const base = setView;
  setView = function (v) {
    base(v);
    box.hidden = v !== 'promises';
    if (v === 'promises') { $('#feed-title').textContent = 'Promises vs votes'; render(); }
  };
  const q = new URLSearchParams(location.search);
  if (q.get('view') === 'promises') {
    setView('promises');
    const m = /^#promise-([a-z0-9-]+)$/.exec(location.hash);
    if (m) openCard(m[1]);
  }
})();
