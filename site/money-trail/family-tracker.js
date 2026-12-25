// D316 (Dec 2026): the Trump Family Money Tracker tab (?view=family), its box in the Evidence inspector, and plain labels
// for its lines. One card per giver: what was given and to what, the government decisions that followed, a dated
// timeline that marks primary records, what each side says, and what is still not known. Data: family-money.js
// (window.TW_FAMILY). Loaded after app.js. Text goes in with textContent. Amounts of different entries are never added.
(function () {
  'use strict';
  const F = window.TW_FAMILY;
  if (!F || typeof setView !== 'function') return;
  const box = document.getElementById('family-view');
  const el = (tag, cls, text) => { const d = document.createElement(tag); if (cls) d.className = cls; if (text != null) d.textContent = text; return d; };
  const ext = (text, href) => { const a = el('a', 'bud-src fam-src', text + ' ↗'); a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; };
  const art = src => { const im = document.createElement('img'); im.src = src; im.alt = ''; im.width = 22; im.height = 24; im.className = 'tracker-btn-art'; im.decoding = 'async'; return im; };
  const WEB_ART = '/money-trail/art/money-web-link-blue.webp';
  const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return 'source'; } };
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const day = d => { const p = String(d || '').split('-'); if (!p[0]) return ''; if (p.length === 1) return p[0]; if (p.length === 2) return MONTHS[+p[1] - 1] + ' ' + p[0]; return MONTHS[+p[1] - 1] + ' ' + (+p[2]) + ', ' + p[0]; };
  const links = (parent, x) => { parent.append(ext(host(x.url), x.url)); if (x.url2) { parent.append(document.createTextNode(' ')); parent.append(ext(host(x.url2), x.url2)); } };
  const TIME = { money: 'Money', decision: 'Decision', said: 'Said' };
  const exact = n => n % 100000 === 0 ? bigMoney(n) : '$' + Math.round(n).toLocaleString('en-US');
  const BY_NAME = new Map(F.entries.map(e => [norm(e.web_name), e]));
  const BY_SLUG = new Map(F.entries.map(e => [e.slug, e]));
  const TO_NAMES = new Set(Object.values(F.recipients).map(r => norm(r.name)));

  // ---- Plain labels for the tracker's dots and lines.
  const baseKind = kindLabel;
  kindLabel = function (e) {
    const id = String((e && (e.id || e.event_id)) || '');
    if (e && e.record_kind === 'entity') { const nm = norm(e.name || ''); if (BY_NAME.has(nm)) return 'Giver (Trump Family Money Tracker)'; if (TO_NAMES.has(nm)) return 'Where the money went (Trump Family Money Tracker)'; }
    if (e && e.record_kind === 'graph' && /^FAM-/.test(id)) {
      if (/-M\d+$/.test(id)) return 'Trump Family Money Tracker: gift or purchase, an amount as reported';
      if (/-D\d+$/.test(id)) return 'Trump Family Money Tracker: government decision (no money on this link)';
      return 'Trump Family Money Tracker: connection to the President (no money on this link)';
    }
    return baseKind(e);
  };

  // ---- Boxes: what was given. Same boxes on the card and in the inspector.
  function moneyBox(m, cls) {
    const b = el('div', 'fam-box ' + (cls || ''));
    b.append(el('span', 'fam-box-label', m.label), el('b', 'fam-box-n', exact(m.amount)));
    const n = el('small', 'fam-box-note', 'As of ' + day(m.asof) + '. ' + m.who + ' '); links(n, m); b.append(n);
    return b;
  }
  function cutBox(c) {
    const b = el('div', 'fam-box fam-cut');
    b.append(el('span', 'fam-box-label', 'U.S. share: ' + c.label), el('b', 'fam-box-n', c.pct + '%'));
    const n = el('small', 'fam-box-note', c.text + ' '); links(n, c); b.append(n);
    return b;
  }
  function aboutEntry(e) {
    const b = el('div', 'mt-about fam-about');
    b.append(el('div', 'mt-evcard-head', e.kind_label));
    const row = el('div', 'fam-boxes'); e.money.forEach(m => row.append(moneyBox(m))); b.append(row);
    b.append(el('p', 'mt-about-src', e.summary));
    const a = el('a', 'detail-link mt-about-site', 'Open it on the Trump Family Money Tracker, with every source →'); a.href = '?view=family#family-' + e.slug;
    a.addEventListener('click', ev => { ev.preventDefault(); openCard(e.slug); });
    b.append(a);
    return b;
  }
  const baseDetails = details;
  details = function (x) {
    baseDetails(x);
    if (!x || x.record_kind !== 'entity') return;
    const e = BY_NAME.get(norm(x.name || ''));
    if (!e) return;
    const head = document.querySelector('#detail-content .event-kind');
    if (head) head.after(aboutEntry(e));
  };

  // ---- The givers and where the money went are in the center list of the web.
  let added = false;
  (RESEARCH.meta.family_hubs || []).forEach(h => { if (!hubs.includes(h)) { hubs.push(h); added = true; } });
  if (added && typeof prepareHubRefresh === 'function') prepareHubRefresh();
  const fn = document.getElementById('fec-note');
  if (fn) fn.textContent += ' Trump Family Money Tracker: ' + F.entries.length + ' givers, checked ' + day(F.checked) + '. Amounts are as reported, drawn as dashed lines and never added up.';
  if (!box) return;

  // ---- The tab.
  function openWeb(name) { graphHub = name; if (!hubs.includes(graphHub)) { hubs.push(graphHub); prepareHubRefresh(); } $('#hub').value = graphHub; graphScale = 1; setView('network'); $('.center-panel').scrollIntoView({ block: 'start', behavior: 'smooth' }); }
  function inspect(e) { pick({ record_kind: 'entity', name: e.web_name, entity_type: 'Giver (Trump Family Money Tracker)', id: e.slug, jurisdiction: 'US', source_url: e.money[0].url, notes: e.giver + '. ' + e.summary }); }
  function section(title, cls) { const s = el('section', 'fam-sec' + (cls ? ' ' + cls : '')); s.append(el('h4', 'fam-h', title)); return s; }
  function card(e) {
    const k = el('article', 'tracker-card bud-row fam-card fam-card-' + e.kind); k.id = 'family-' + e.slug;
    const top = el('div', 'fam-top');
    const head = el('div', 'fam-head');
    head.append(el('span', 'fam-kind fam-kind-' + e.kind, e.kind_label), el('h3', 'fam-name', e.title), el('p', 'fam-giver', 'Giver: ' + e.giver + '. Went to: ' + F.recipients[e.to].note));
    const side = el('div', 'fam-side'); e.money.forEach(m => side.append(moneyBox(m))); (e.cuts || []).forEach(c => side.append(cutBox(c)));
    top.append(head, side); k.append(top);
    k.append(el('p', 'fam-sum', e.summary));
    if (e.list) {
      const lp = el('div', 'fam-part'); lp.append(el('h5', 'fam-sub', e.list_title));
      const lu = el('ul', 'fam-list');
      e.list.forEach(x => { const li = el('li'); li.append(el('span', 'fam-list-name', x.name), el('b', 'fam-list-n', exact(x.amount))); if (x.note) li.append(el('small', 'fam-list-note', x.note)); lu.append(li); });
      lp.append(lu); k.append(lp);
    }
    const ts = el('div', 'fam-part'); ts.append(el('h5', 'fam-sub', 'What happened, by date'));
    const ol = el('ol', 'fam-time');
    e.timeline.forEach(t => {
      const li = el('li', 'fam-t fam-t-' + t.kind);
      li.append(el('b', 'fam-date', day(t.date)), el('span', 'fam-tk fam-tk-' + t.kind, TIME[t.kind]));
      if (t.primary) li.append(el('span', 'fam-prim', 'Primary record'));
      li.append(el('span', 'fam-ttext', ' ' + t.text + ' ')); links(li, t); ol.append(li);
    });
    ts.append(ol); k.append(ts);
    const ss = el('div', 'fam-part'); ss.append(el('h5', 'fam-sub', 'What each side says'));
    const ul = el('ul', 'fam-says');
    e.sides.forEach(s => { const li = el('li'); li.append(el('b', null, s.who + ': '), el('span', null, s.text + ' ')); links(li, s); ul.append(li); });
    ss.append(ul); k.append(ss);
    const op = el('p', 'fam-open'); op.append(el('b', null, 'Not known yet: '), document.createTextNode(e.open)); k.append(op);
    const st = el('p', 'fam-status'); st.append(el('b', null, 'Where it stands: '), document.createTextNode(e.status)); k.append(st);
    const act = el('div', 'bud-act');
    const b = el('button', 'tracker-web', 'See in the Money web'); b.type = 'button'; b.prepend(art(WEB_ART)); b.addEventListener('click', () => openWeb(e.web_name)); act.append(b);
    const ins = el('button', 'tracker-inspect', 'Inspect'); ins.type = 'button'; ins.prepend(art(CABINET)); ins.addEventListener('click', () => inspect(e)); act.append(ins);
    k.append(act);
    return k;
  }
  let query = '', kind = 'all', built = false;
  function draw() {
    const list = box.querySelector('.fam-cards'); list.replaceChildren();
    const qq = query.trim().toLowerCase();
    const rows = F.entries.filter(e => (kind === 'all' || e.kind === kind) && (!qq || (e.title + ' ' + e.giver + ' ' + e.summary + ' ' + e.timeline.map(t => t.text).join(' ')).toLowerCase().includes(qq)));
    rows.forEach(e => list.append(card(e)));
    if (!rows.length) list.append(el('div', 'empty', 'Nothing matches. Try fewer letters or All.'));
    $('#feed-sub').textContent = rows.length + ' of ' + F.entries.length + ' entries';
  }
  function render() {
    if (built) { draw(); return; }
    built = true;
    const area = el('div', 'tracker-area'); box.append(area);
    area.append(el('p', 'state-lead', F.lead));
    const rule = el('div', 'fam-rule'); rule.append(el('strong', null, 'The rules: '), document.createTextNode(F.rule)); area.append(rule);
    area.append(el('p', 'bud-small fam-word', F.word));

    const bs = section('The White House ballroom');
    const bp = el('p', 'bud-small', F.ballroom.text + ' From: ' + F.ballroom.who + '. '); links(bp, F.ballroom); bs.append(bp);
    const bq = el('p', 'bud-small'); bq.append(el('b', null, F.ballroom.says.who + ': '), document.createTextNode(F.ballroom.says.text + ' ')); links(bq, F.ballroom.says); bs.append(bq);
    area.append(bs);

    // D330: every entry's dated lines in one timeline, in three lanes side by side: Money (something given), Decision
    // (something the government did) and Said (a statement). Each line links to its source and to its entry below.
    const sync = section('Timeline: money, decisions and statements side by side', 'fam-sync'); sync.id = 'fam-sync';
    sync.append(el('p', 'bud-small', 'All entries, oldest first. Lines in the same row happened in the same month. A line next to another does not mean one caused the other. Lines marked Primary record link to the official record.'));
    const all = []; F.entries.forEach(e => (e.timeline || []).forEach(t => { if (TIME[t.kind] && /^\d{4}-\d\d/.test(t.date || '')) all.push({ e, t }); }));
    all.sort((a, b) => a.t.date < b.t.date ? -1 : a.t.date > b.t.date ? 1 : 0);
    const grid = el('div', 'fam-sync-grid'); grid.setAttribute('role', 'table'); grid.setAttribute('aria-label', 'Money, decisions and statements by month');
    const hr = el('div', 'fam-sync-row fam-sync-headrow'); hr.setAttribute('role', 'row');
    ['Month', 'Money', 'Decision', 'Said'].forEach(h => { const c = el('div', 'fam-sync-h', h); c.setAttribute('role', 'columnheader'); hr.append(c); });
    grid.append(hr);
    const byMonth = new Map(); all.forEach(x => { const m = x.t.date.slice(0, 7); if (!byMonth.has(m)) byMonth.set(m, []); byMonth.get(m).push(x); });
    byMonth.forEach((xs, m) => {
      const r = el('div', 'fam-sync-row'); r.setAttribute('role', 'row');
      const mc = el('div', 'fam-sync-month', day(m)); mc.setAttribute('role', 'rowheader'); r.append(mc);
      ['money', 'decision', 'said'].forEach(k => {
        const c = el('div', 'fam-sync-cell fam-sync-' + k); c.setAttribute('role', 'cell');
        xs.filter(x => x.t.kind === k).forEach(({ e, t }) => {
          const it = el('div', 'fam-sync-item');
          it.append(el('span', 'fam-sync-lane', TIME[k] + ' · '), el('b', 'fam-date', day(t.date)));
          if (t.primary) it.append(el('span', 'fam-prim', 'Primary record'));
          it.append(el('span', 'fam-ttext', ' ' + t.text + ' '));
          links(it, t);
          const to = el('a', 'fam-sync-entry', e.title + ' ↓'); to.href = '#family-' + e.slug;
          to.addEventListener('click', ev => { ev.preventDefault(); kind = 'all'; query = ''; draw(); const c2 = document.getElementById('family-' + e.slug); if (c2) c2.scrollIntoView({ block: 'start' }); });
          it.append(to); c.append(it);
        });
        r.append(c);
      });
      grid.append(r);
    });
    sync.append(grid);
    area.append(sync);

    const cs = section('The entries');
    cs.append(el('p', 'bud-small', 'Newest activity first. Each line in a timeline is marked Money (something given), Decision (something the government did) or Said (a statement). Lines marked Primary record link to the government document, court filing or company letter itself. More entries will be added; this is not a complete list.'));
    const tools = el('div', 'fam-tools');
    const lab = el('label', 'tracker-search'), inp = el('input'); inp.type = 'search'; inp.autocomplete = 'off'; inp.placeholder = 'Type a name or word…';
    inp.addEventListener('input', () => { query = inp.value; draw(); }); lab.append(el('span', null, 'Find one'), inp);
    const chips = el('div', 'fam-chips'); chips.setAttribute('role', 'group'); chips.setAttribute('aria-label', 'Kind of money');
    [['all', 'All']].concat(Object.entries(F.kinds)).forEach(([v, t]) => {
      const n = v === 'all' ? F.entries.length : (F.kind_counts || {})[v] || 0;
      if (v !== 'all' && !n) return;
      const c = el('button', 'fam-chip' + (v === kind ? ' on' : ''), t + ' (' + n + ')'); c.type = 'button'; c.setAttribute('aria-pressed', v === kind ? 'true' : 'false');
      c.addEventListener('click', () => { kind = v; chips.querySelectorAll('.fam-chip').forEach(x => { const on = x === c; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on ? 'true' : 'false'); }); draw(); });
      chips.append(c);
    });
    tools.append(lab, chips); cs.append(tools, el('div', 'fam-cards bud-list'));
    area.append(cs);

    const tp = el('p', 'bud-small fam-dim'); tp.append(document.createTextNode('Started after this story: ' + F.trigger.text + ' ')); links(tp, F.trigger); area.append(tp);
    area.append(el('p', 'bud-small fam-dim', F.web_note));
    area.append(el('p', 'bud-note', 'Checked ' + day(F.checked) + '. Amounts are as each named source gives them and are never added together across entries: a gift, a company purchase, a settlement and the value of a plane are different things. What members of Congress say about a closed hearing is their account, not a transcript. Corrections and new entries follow the same rules.'));
    draw();
  }
  function openCard(slug) {
    setView('family');
    const c = document.getElementById('family-' + slug);
    if (c) { c.classList.add('on'); c.scrollIntoView({ block: 'start', behavior: 'smooth' }); setTimeout(() => c.classList.remove('on'), 2400); }
  }
  const base = setView;
  setView = function (v) {
    base(v);
    box.hidden = v !== 'family';
    if (v === 'family') { $('#feed-title').textContent = 'Trump Family Money Tracker'; render(); }
  };
  const q = new URLSearchParams(location.search);
  if (q.get('view') === 'family') {
    setView('family');
    const m = /^#family-([a-z0-9-]+)$/.exec(location.hash);
    if (m && BY_SLUG.has(m[1])) openCard(m[1]);
  }
})();
