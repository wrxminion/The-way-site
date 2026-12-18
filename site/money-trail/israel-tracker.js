// D315 (Dec 2026): the Israel tracker tab (?view=israel), its box in the Evidence inspector, and plain labels for its lines.
// The tab shows, each with who gives it and a link: U.S. aid to Israel (CRS), arms sales notified to Congress (DSCA), votes in
// Congress (senate.gov and the House Clerk), settler attacks and settlements in the West Bank (UN OCHA, the EU, Peace Now),
// lives lost on all sides (counted as lives, never as money), the December 1, 2026 church attacks and what every side said, and
// the U.S. political committees on the Money web that raise money around Israel policy. Data: israel.js (window.TW_ISRAEL).
// Loaded after app.js. Text goes in with textContent. Aid, arms sales notices and campaign money are never added together.
(function () {
  'use strict';
  const I = window.TW_ISRAEL, HUB = window.TW_ISRAEL_HUB || 'U.S. AID TO ISRAEL (ISRAEL TRACKER)';
  if (!I || typeof setView !== 'function') return;
  const box = document.getElementById('israel-view');
  const el = (tag, cls, text) => { const d = document.createElement(tag); if (cls) d.className = cls; if (text != null) d.textContent = text; return d; };
  const ext = (text, href) => { const a = el('a', 'bud-src tar-src', text + ' ↗'); a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; };
  const art = src => { const im = document.createElement('img'); im.src = src; im.alt = ''; im.width = 22; im.height = 24; im.className = 'tracker-btn-art'; im.decoding = 'async'; return im; };
  const WEB_ART = '/money-trail/art/money-web-link-blue.webp';
  const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return 'source'; } };
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const day = d => { const p = String(d || '').split('-'); if (!p[0]) return ''; if (p.length === 1) return p[0]; if (p.length === 2) return MONTHS[+p[1] - 1] + ' ' + p[0]; return MONTHS[+p[1] - 1] + ' ' + (+p[2]) + ', ' + p[0]; };
  const n = x => Number(x).toLocaleString('en-US');
  // Exact to two decimals (bigMoney rounds $1.98 billion to $2 billion, too coarse for a list of sales).
  const usd = x => x >= 1e9 ? '$' + (x / 1e9).toLocaleString('en-US', { maximumFractionDigits: 2 }) + ' billion' : x >= 1e6 ? '$' + (x / 1e6).toLocaleString('en-US', { maximumFractionDigits: 1 }) + ' million' : '$' + n(x);
  const links = (parent, x) => { parent.append(ext(host(x.url), x.url)); if (x.url2) { parent.append(document.createTextNode(' ')); parent.append(ext(host(x.url2), x.url2)); } };

  // ---- Plain labels for the aid lines and the aid dot.
  const baseKind = kindLabel;
  kindLabel = function (e) {
    if (e && e.record_kind === 'entity' && norm(e.name || '') === norm(HUB)) return 'U.S. aid to Israel (Israel tracker)';
    if (e && e.record_kind === 'graph' && /^ISR-/.test(String(e.id || ''))) return 'Israel tracker: aid Congress gave, a total (not one payment)';
    return baseKind(e);
  };
  function aboutAid() {
    const b = el('div', 'mt-about tar-about');
    b.append(el('div', 'mt-evcard-head', 'U.S. aid to Israel'));
    const row = el('div', 'tar-boxes');
    I.stats.slice(0, 2).forEach(s => { const x = el('div', 'tar-box tar-refund'); x.append(el('span', 'tar-box-label', s.label), el('b', 'tar-box-n', bigMoney(s.amount))); row.append(x); });
    b.append(row);
    b.append(el('p', 'mt-about-src', 'Each line into this dot is one amount Congress gave, as the Congressional Research Service reports it. Arms sales notices and campaign money are shown on the tab and are never added in.'));
    const a = el('a', 'detail-link mt-about-site', 'Open the Israel tracker, with every source →'); a.href = '?view=israel';
    a.addEventListener('click', ev => { ev.preventDefault(); setView('israel'); });
    b.append(a);
    return b;
  }
  const baseDetails = details;
  details = function (e) {
    baseDetails(e);
    if (!e || e.record_kind !== 'entity' || norm(e.name || '') !== norm(HUB)) return;
    const head = document.querySelector('#detail-content .event-kind');
    if (head) head.after(aboutAid());
  };

  // ---- The aid dot is in the center list of the web.
  if (!hubs.includes(HUB)) { hubs.push(HUB); if (typeof prepareHubRefresh === 'function') prepareHubRefresh(); }
  const fn = document.getElementById('fec-note');
  if (fn) fn.textContent += ' Israel tracker: ' + I.aid.length + ' aid lines from the Congressional Research Service, checked ' + day(I.checked) + '. Aid lines are amounts Congress gave, drawn dashed, never one payment.';
  if (!box) return;

  // ---- The tab.
  function openWeb(name) { graphHub = name; if (!hubs.includes(graphHub)) { hubs.push(graphHub); prepareHubRefresh(); } $('#hub').value = graphHub; graphScale = 1; setView('network'); $('.center-panel').scrollIntoView({ block: 'start', behavior: 'smooth' }); }
  function webBtn(name, text) { const b = el('button', 'tracker-web', text || 'See in the Money web'); b.type = 'button'; b.prepend(art(WEB_ART)); b.addEventListener('click', () => openWeb(name)); return b; }
  function section(title, id, cls) { const s = el('section', 'tar-sec isr-sec' + (cls ? ' ' + cls : '')); if (id) s.id = id; s.append(el('h4', 'tar-h', title)); return s; }
  function stat(label, big, note, x, cls) { const s = el('div', 'tar-stat ' + (cls || '')); s.append(el('span', 'tar-box-label', label), el('b', 'tar-stat-n', big)); const sm = el('small', 'tar-box-note', note + ' '); if (x) links(sm, x); s.append(sm); return s; }
  function factRow(x, cls) {
    const li = el('li', 'isr-fact' + (cls ? ' ' + cls : ''));
    li.append(el('b', 'isr-fact-n', n(x.n)));
    const t = el('span', 'isr-fact-t', x.text + ' ');
    t.append(el('span', 'isr-who', 'From: ' + x.who + (x.asof ? ', as of ' + day(x.asof) : '') + '. '));
    links(t, x); li.append(t);
    return li;
  }
  function bars(rows) {
    const max = Math.max(1, ...rows.map(r => r.n));
    const ul = el('ul', 'isr-bars');
    rows.forEach(r => {
      const li = el('li');
      li.append(el('span', 'isr-bar-label', r.label));
      const b = el('span', 'bud-bar isr-bar'), i = el('i'); i.style.width = Math.max(0.5, Math.min(100, 100 * r.n / max)).toFixed(1) + '%'; b.append(i);
      li.append(b, el('b', 'isr-bar-n', n(r.n)));
      const src = el('small', 'isr-bar-src', r.who + ' '); links(src, r); li.append(src);
      ul.append(li);
    });
    return ul;
  }
  let built = false;
  function render() {
    if (built) return;
    built = true;
    const area = el('div', 'tracker-area isr-area'); box.append(area);
    area.append(el('p', 'state-lead', 'U.S. aid and arms sales to Israel, how Congress voted on them, what is happening in the West Bank and Gaza, and what every side says. Same rules for every side. Every number names who gives it and links to where it is written.'));
    const rule = el('div', 'tar-rule'); rule.append(el('strong', null, 'How this page counts: '), document.createTextNode(I.rule)); area.append(rule);

    // Why it is here now.
    const tr = el('div', 'isr-trigger');
    tr.append(el('span', 'tar-box-label', 'In the news, ' + day(I.trigger.date)));
    const tp = el('p', null, I.trigger.text + ' '); links(tp, I.trigger); tr.append(tp);
    const jump = el('a', 'detail-link', 'The church attacks and what each side said ↓'); jump.href = '#isr-churches';
    jump.addEventListener('click', ev => { ev.preventDefault(); const t = document.getElementById('isr-churches'); if (t) t.scrollIntoView({ block: 'start', behavior: 'smooth' }); });
    tr.append(jump); area.append(tr);

    const stats = el('div', 'tar-stats');
    I.stats.forEach(s => stats.append(stat(s.label, bigMoney(s.amount), 'As of ' + day(s.asof) + '. ' + s.who, s, 'isr-stat-' + s.key)));
    area.append(stats);

    // Aid, line by line.
    const as = section('U.S. aid, line by line', 'isr-aid');
    const al = el('ul', 'tar-list isr-aid-list');
    I.aid.forEach(a => { const li = el('li'); li.append(el('b', 'tar-n', usd(a.amount)), el('span', null, ' ' + a.label + ' (' + a.law + ', ' + day(a.date) + '). ' + a.who + ' ')); links(li, a); al.append(li); });
    as.append(al);
    const an = el('p', 'bud-small', I.aid_note + ' '); an.append(ext(host(I.aid_note_url), I.aid_note_url)); as.append(an);
    const aa = el('div', 'bud-act'); aa.append(webBtn(HUB, 'See the aid lines in the Money web')); as.append(aa);
    area.append(as);

    // Arms sales notices.
    const ss = section('Arms sales notified to Congress', 'isr-sales');
    ss.append(el('p', 'bud-small', I.sales_note));
    const sl = el('ul', 'isr-sales-list');
    I.sales.forEach(s => {
      const li = el('li', 'tracker-card isr-sale');
      li.append(el('b', 'isr-sale-n', usd(s.amount)));
      const t = el('div', 'isr-sale-t');
      t.append(el('span', 'isr-sale-name', s.items), el('small', 'bud-small', 'Notified ' + day(s.date) + '. ' + (s.contractor ? 'Main contractor named: ' + s.contractor + '. ' : 'Contractor not named in the notice we read. ') + (s.note || '')));
      const src = el('small', 'bud-small'); links(src, s); t.append(src);
      li.append(t); sl.append(li);
    });
    ss.append(sl); area.append(ss);

    // Votes.
    const vs = section('Votes in Congress', 'isr-votes');
    const vl = el('ol', 'isr-votes-list');
    I.votes.forEach(v => {
      const li = el('li', 'tracker-card isr-vote isr-vote-' + (v.result === 'Passed' ? 'passed' : 'rejected'));
      const top = el('div', 'isr-vote-top');
      top.append(el('span', 'isr-vote-result', v.result + ', ' + v.yea + ' to ' + v.nay), el('span', 'isr-vote-when', day(v.date) + ' · ' + v.chamber + ' · ' + v.roll));
      li.append(top);
      li.append(el('p', 'isr-vote-what', v.measure + ', ' + v.question.toLowerCase() + ': ' + v.what));
      li.append(el('p', 'bud-small', v.parties));
      const src = el('small', 'bud-small'); src.append(ext('Official roll call', v.url)); if (v.url2) { src.append(document.createTextNode(' ')); src.append(ext(host(v.url2), v.url2)); } li.append(src);
      vl.append(li);
    });
    vs.append(vl);
    const vn = el('p', 'bud-small tar-dim', I.votes_note + ' '); vn.append(ext(host(I.votes_note_url), I.votes_note_url)); vs.append(vn);
    const vt = el('p', 'bud-small'); const va = el('a', 'detail-link', 'Contact your senator →'); va.href = '/get-involved/contact-your-senator/'; vt.append(va); vs.append(vt);
    area.append(vs);

    // West Bank.
    const ws = section('West Bank: settler attacks', 'isr-westbank');
    ws.append(el('p', 'bud-small', 'Attacks by Israeli settlers on Palestinians that hurt someone or damaged property, counted by the UN Office for the Coordination of Humanitarian Affairs (OCHA).'));
    ws.append(bars(I.attacks));
    ws.append(el('p', 'bud-small tar-dim', I.attacks_note));
    const wl = el('ul', 'isr-facts'); I.westbank.forEach(x => wl.append(factRow(x))); ws.append(wl);
    area.append(ws);

    const st = section('West Bank: settlements', 'isr-settlements');
    const sfl = el('ul', 'isr-facts'); I.settlements.forEach(x => sfl.append(factRow(x))); st.append(sfl);
    const sn = el('p', 'bud-small tar-dim', I.settlements_note + ' '); sn.append(ext(host(I.settlements_note_url), I.settlements_note_url)); st.append(sn);
    area.append(st);

    // Lives lost, all sides.
    const ls = section('Lives lost since October 7, 2023, all sides', 'isr-lives');
    const lt = el('div', 'isr-lives-total');
    lt.append(el('span', 'tar-box-label', 'Lives lost, at least'), el('b', 'isr-lives-n', n(I.lives_total)), el('small', 'tar-box-note', 'The two counts marked "added" below, from different dates. Not a final count.'));
    ls.append(lt);
    const ll = el('ul', 'isr-facts isr-lives-list');
    I.lives.forEach(x => {
      const li = el('li', 'isr-fact isr-life');
      li.append(el('b', 'isr-fact-n', n(x.n)));
      const t = el('span', 'isr-fact-t');
      t.append(el('strong', null, x.label + (x.total ? ' (added)' : ' (shown on its own)') + '. '), document.createTextNode(x.who + ' As of ' + day(x.asof) + '. '));
      links(t, x); li.append(t); ll.append(li);
    });
    ls.append(ll, el('p', 'bud-small tar-dim', I.lives_note));
    area.append(ls);

    // The church attacks.
    const c = I.churches;
    const cs = section('December 1, 2026: ' + c.title, 'isr-churches');
    cs.append(el('p', 'isr-church-text', c.text));
    const cl = el('p', 'bud-small'); cl.append(document.createTextNode('Sources: '));
    c.sources.forEach(([t, u], i) => { if (i) cl.append(document.createTextNode(' · ')); cl.append(ext(t, u)); });
    cs.append(cl);
    const ce = el('p', 'bud-small tar-dim', c.earlier + ' '); ce.append(ext(host(c.earlier_url), c.earlier_url), document.createTextNode(' '), ext(host(c.earlier_url2), c.earlier_url2)); cs.append(ce);
    area.append(cs);

    // What each side said.
    const ys = section('What was said, all sides', 'isr-says');
    const sides = [];
    I.says.forEach(x => { if (!sides.includes(x.side)) sides.push(x.side); });
    sides.forEach(side => {
      const g = el('div', 'isr-side');
      g.append(el('h5', 'isr-side-h', side));
      I.says.filter(x => x.side === side).forEach(x => { const p = el('p', 'bud-small'); p.append(el('b', null, x.who + ': '), document.createTextNode(x.text + ' ')); links(p, x); g.append(p); });
      ys.append(g);
    });
    area.append(ys);

    // Money in U.S. politics.
    const ms = section('Money in U.S. elections', 'isr-money');
    ms.append(el('p', 'bud-small', I.money_web_note));
    const mg = el('div', 'isr-money-grid');
    I.money_web.forEach(m => {
      const k = el('div', 'tracker-card isr-money-card');
      k.append(el('strong', 'tar-prog-name', m.label));
      k.append(el('b', 'isr-money-n', bigMoney(m.receipts)), el('small', 'bud-small', 'raised' + (m.ie ? '; ' + bigMoney(m.ie) + ' spent on its own election ads' : '') + '.'));
      k.append(el('small', 'bud-small', m.text));
      const act = el('div', 'bud-act'); act.append(webBtn(m.hub));
      act.append(ext('FEC filings', 'https://www.fec.gov/data/committee/' + m.fec_id + '/')); k.append(act);
      mg.append(k);
    });
    ms.append(mg); area.append(ms);

    // Related pages and what is still missing.
    const rs = section('Related on this site', 'isr-related');
    const rl = el('ul', 'tar-list');
    I.related.forEach(r => { const li = el('li'); const a = el('a', 'isr-link', r.text); a.href = r.href; li.append(a); rl.append(li); });
    rs.append(rl); area.append(rs);
    const gs = section('Not found yet', 'isr-gaps');
    const gl = el('ul', 'tar-list'); I.gaps.forEach(g => gl.append(el('li', null, g))); gs.append(gl); area.append(gs);

    area.append(el('p', 'bud-note', 'Checked ' + day(I.checked) + '. Aid figures come from the Congressional Research Service; arms sales notices from the Defense Security Cooperation Agency and the Federal Register; votes from senate.gov and the House Clerk; West Bank counts from UN OCHA, the EU delegation and Peace Now; Gaza counts from the Gaza Health Ministry and Israeli official figures, as reported by the Associated Press, Al Jazeera and OCHA; statements from the Associated Press, the Times of Israel, JTA, ABC News and Al Jazeera. Campaign money comes from the FEC files the Money web uses.'));
  }
  const base = setView;
  setView = function (v) {
    base(v);
    box.hidden = v !== 'israel';
    if (v === 'israel') { $('#feed-title').textContent = 'The Israel tracker'; $('#feed-sub').textContent = 'U.S. aid, arms sales, votes, the West Bank and Gaza, all sides'; render(); }
  };
  const q = new URLSearchParams(location.search);
  if (q.get('view') === 'israel') {
    setView('israel');
    const m = /^#(isr-[a-z]+)$/.exec(location.hash);
    if (m) { const t = document.getElementById(m[1]); if (t) setTimeout(() => t.scrollIntoView({ block: 'start' }), 50); }
  }
})();
