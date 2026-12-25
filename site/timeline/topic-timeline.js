// D330 (Dec 2026): the dated timeline at the top of each topic page (/timeline/<topic>/). It is built from the same data
// file the topic's charts use, so the two always agree: each row has a date, a kind (decision, money, vote, statement,
// event, data release), a source link when the data has one, and a link down to its card on the same page.
// Health care also gets a coverage picture and its bills side by side. Text goes in with textContent.
(function () {
  'use strict';
  const topic = document.body.dataset.topic, box = document.getElementById('topic-timeline');
  if (!box) return;
  const el = (tag, cls, text) => { const d = document.createElement(tag); if (cls) d.className = cls; if (text != null) d.textContent = text; return d; };
  const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const day = s => { s = String(s || ''); let m = /^(\d{4})-(\d\d)-(\d\d)/.exec(s); if (m) return MON[+m[2] - 1] + ' ' + (+m[3]) + ', ' + m[1]; m = /^(\d{4})-(\d\d)$/.exec(s); if (m) return MON[+m[2] - 1] + ' ' + m[1]; return s; };
  const usd = n => { const a = Math.abs(+n); return a >= 1e9 ? '$' + (a / 1e9).toLocaleString('en-US', { maximumFractionDigits: 2 }) + ' billion' : a >= 1e6 ? '$' + (a / 1e6).toLocaleString('en-US', { maximumFractionDigits: 1 }) + ' million' : '$' + Math.round(a).toLocaleString('en-US'); };
  const KIND = { decision: 'Decision', money: 'Money', vote: 'Vote', said: 'Statement', court: 'Court', event: 'Event', bill: 'Bill', data: 'Data release' };
  const src = x => x && (x.url || (Array.isArray(x.sources) && x.sources[0] && x.sources[0][1]) || '');
  const ok = d => /^\d{4}(-\d\d){0,2}$/.test(String(d || ''));

  function rows() {
    const R = [];
    const add = (date, kind, title, text, url, href) => { if (ok(date)) R.push({ date: String(date), kind, title, text: text || '', url: url || '', href: href || '' }); };
    if (topic === 'wars' && window.TW_WARS) {
      TW_WARS.items.forEach(it => {
        add(it.start, 'event', it.name + ' begins', (it.kind_label || '') + (it.presidents && it.presidents.length ? '. Ordered or carried on by ' + it.presidents.map(p => p.name).join(', ') : '') + '.', src(it.lives && it.lives[0]) || src(it.money && it.money[0]), '#war-' + it.slug);
        if (it.end && it.end !== it.start) add(it.end, 'event', it.name + ' ends', it.status || '', '', '#war-' + it.slug);
      });
    }
    if (topic === 'israel' && window.TW_ISRAEL) {
      const I = TW_ISRAEL;
      (I.aid || []).forEach(a => add(a.date, 'money', a.label + ': ' + usd(a.amount), (a.law ? a.law + '. ' : '') + (a.who || ''), a.url));
      (I.sales || []).forEach(s => add(s.date, 'money', 'Possible arms sale: ' + s.items + (s.amount ? ', ' + usd(s.amount) : ''), 'Notified to Congress by the Defense Security Cooperation Agency. A notice is not a signed sale.', s.url));
      (I.votes || []).forEach(v => add(v.date, 'vote', v.chamber + ', ' + v.measure + ': ' + v.question, v.what + ' Result: ' + v.result + (v.yea != null ? ', ' + v.yea + ' to ' + v.nay : '') + '. ' + (v.parties || ''), v.url));
      if (I.churches) add(I.churches.date, 'event', I.churches.title, '', src(I.churches));
      if (I.trigger) add(I.trigger.date, 'said', 'Statement reported by ' + (I.trigger.who || 'the press'), I.trigger.text, I.trigger.url);
    }
    if (topic === 'promises' && window.TW_PROMISES) {
      const P = TW_PROMISES, seen = new Set();
      P.entries.forEach(en => {
        const who = (en.members || []).map(m => m[1] + ' (' + m[2] + '-' + m[3] + ')').join(', ');
        (en.said || []).forEach(s => add(s.date, 'said', who + ' said', '"' + s.words + '" (' + s.where + ')', s.url, '#promise-' + en.id));
        (en.after || []).forEach(s => add(s.date, 'said', who + ' said afterward', '"' + s.words + '" (' + s.where + ')', s.url, '#promise-' + en.id));
        Object.keys(en.votes || {}).forEach(id => { const v = P.votes[id]; if (!v || seen.has(id)) return; seen.add(id); add(v.date, 'vote', v.chamber + ' roll call ' + v.roll + ': ' + v.title, v.question + ' ' + v.result + '.', v.url, '#promise-' + en.id); });
      });
    }
    if (topic === 'covid' && window.TW_COVID) {
      const F = TW_COVID.facts || {};
      (F.policy || []).forEach(p => add(p.date, 'decision', p.title, p.text, src(p), '#cv-' + p.id));
      (F.funding || []).forEach(p => add(p.date, 'money', p.title + (p.amount ? ': ' + p.amount : ''), (p.who ? p.who + '. ' : '') + p.text, src(p), '#cv-' + p.id));
      if (F.variant && F.variant.who_date) add(F.variant.who_date, 'data', F.variant.title, 'WHO risk evaluation of ' + F.variant.lineage + '.', src(F.variant));
      const now = TW_COVID.now || {}; if (now.week) add(now.week, 'data', 'Newest CDC week on this page', 'Hospital stays for COVID, flu and RSV in the week ending ' + day(now.week) + '.', '');
    }
    if (topic === 'healthcare' && window.TW_HEALTH) {
      const H = TW_HEALTH;
      (H.bills || []).forEach(b => add(b.introduced, 'bill', b.label + ' introduced: ' + b.title, (b.sponsor ? 'Sponsor: ' + b.sponsor[1] + ' (' + b.sponsor[2] + '-' + b.sponsor[3] + '). ' : '') + (b.cos ? b.cos.length + ' cosponsors.' : ''), b.url, '#hc-bill-' + b.id));
      (H.estimates || []).forEach(x => add(x.date, 'data', x.who + ': ' + x.title, x.lean || '', src(x), '#hc-est-' + x.id));
      (H.admin || []).forEach(x => add(x.date, 'data', x.who + ': ' + (x.big ? x.big + ' ' : '') + (x.label || ''), x.lean || '', src(x), '#hc-admin-' + x.id));
      (H.states || []).forEach(x => add(x.date, 'decision', x.name + ': ' + x.status, '', src(x), '#hc-state-' + String(x.st || '').toLowerCase()));
      if (H.uninsured && H.uninsured.released) add(H.uninsured.released, 'data', 'Census Bureau: ' + (H.uninsured.people / 1e6).toFixed(1) + ' million people without health insurance in ' + H.uninsured.year, H.uninsured.text, src(H.uninsured));
    }
    if (topic === 'food' && window.TW_FOOD) {
      const F = TW_FOOD;
      (F.events || []).forEach(x => add(x.date, 'event', x.title, x.hazard + (x.end ? '. Through ' + day(x.end) + '.' : '.'), src(x), '#food-event-' + x.id));
      if (F.outlook && F.outlook.released) add(F.outlook.released, 'data', 'USDA Food Price Outlook released', F.outlook.note || '', F.outlook.url);
      if (F.meta && F.meta.latest_month) add(F.meta.latest_month, 'data', 'Newest month of BLS prices on this page', 'Prices for ' + day(F.meta.latest_month) + '.', 'https://www.bls.gov/cpi/');
    }
    return R;
  }

  const all = rows();
  box.replaceChildren(el('h2', null, 'Timeline'));
  if (!all.length) { box.append(el('p', 'tl-tt-lead', 'No dated events in this topic\u2019s data yet.')); extras(); return; }
  const kinds = [...new Set(all.map(r => r.kind))];
  box.append(el('p', 'tl-tt-lead', all.length + ' dated events from this page\u2019s data. Each one links to its source; the cards and charts below keep the details.'));
  const tools = el('div', 'tl-tt-tools');
  const chips = el('div', 'tl-tt-chips'); chips.setAttribute('role', 'group'); chips.setAttribute('aria-label', 'Show events of one kind');
  let kind = 'all', newest = true;
  [['all', 'All']].concat(kinds.map(k => [k, KIND[k] || k])).forEach(([k, t]) => {
    const b = el('button', 'tl-tt-chip', t + (k === 'all' ? '' : ' (' + all.filter(r => r.kind === k).length + ')')); b.type = 'button'; b.setAttribute('aria-pressed', k === kind ? 'true' : 'false');
    b.addEventListener('click', () => { kind = k; chips.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b ? 'true' : 'false')); draw(); });
    chips.append(b);
  });
  const order = el('button', 'tl-tt-order', 'Oldest first'); order.type = 'button';
  order.addEventListener('click', () => { newest = !newest; order.textContent = newest ? 'Oldest first' : 'Newest first'; draw(); });
  tools.append(chips, order);
  const list = el('ol', 'tl-tt-list'), live = el('p', 'tl-sr'); live.setAttribute('aria-live', 'polite');
  box.append(tools, list, live);
  function draw() {
    const r = all.filter(x => kind === 'all' || x.kind === kind).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0) * (newest ? -1 : 1));
    list.replaceChildren();
    let year = '';
    r.forEach(x => {
      const y = x.date.slice(0, 4);
      if (y !== year) { year = y; list.append(el('li', 'tl-tt-year', y)); }
      const li = el('li', 'tl-tt-item tl-tt-' + x.kind);
      li.append(el('span', 'tl-tt-date', day(x.date)), el('span', 'tl-tt-kind', KIND[x.kind] || x.kind));
      const body = el('div', 'tl-tt-body');
      body.append(el('b', 'tl-tt-title', x.title));
      if (x.text) body.append(el('p', 'tl-tt-text', x.text));
      const ln = el('p', 'tl-tt-links');
      if (x.url && /^https:\/\//.test(x.url)) { const a = el('a', null, 'Source ↗'); a.href = x.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; ln.append(a); }
      if (x.href) { const a = el('a', null, 'Details on this page ↓'); a.href = x.href; a.addEventListener('click', ev => { const t = document.getElementById(x.href.slice(1)); if (t) { ev.preventDefault(); t.scrollIntoView({ block: 'start' }); history.replaceState(history.state, '', x.href); } }); ln.append(a); }
      if (ln.childNodes.length) body.append(ln);
      li.append(body); list.append(li);
    });
    live.textContent = r.length + ' events shown.';
  }
  draw();
  extras();

  // Health care: who pays and who has no coverage (one bar), and the bills side by side.
  function extras() {
    if (topic !== 'healthcare' || !window.TW_HEALTH) return;
    const H = TW_HEALTH, sec = el('section', 'tl-extra'); sec.setAttribute('aria-labelledby', 'tl-cov-h');
    const sp = H.spending;
    if (sp && sp.parts && sp.parts.length) {
      sec.append(el('h3', null, 'Who pays for health care, ' + sp.year)); sec.lastChild.id = 'tl-cov-h';
      const bar = el('div', 'tl-cov-bar'); bar.setAttribute('role', 'img');
      const named = sp.parts.reduce((t, p) => t + p[1], 0), other = Math.max(0, sp.total - named);
      const parts = sp.parts.concat(other > 0 ? [['Everything else (other public and private spending)', other, Math.round(100 * other / sp.total)]] : []);
      bar.setAttribute('aria-label', parts.map(p => p[0] + ' ' + Math.round(100 * p[1] / sp.total) + ' percent').join(', '));
      const key = el('ul', 'tl-cov-key');
      parts.forEach((p, i) => { const s = el('span', 'tl-cov-seg tl-cov-' + i); s.style.width = (100 * p[1] / sp.total).toFixed(2) + '%'; bar.append(s); const li = el('li'); li.append(el('i', 'tl-cov-sw tl-cov-' + i), document.createTextNode(p[0] + ': ' + usd(p[1]) + ' (' + Math.round(100 * p[1] / sp.total) + '%)')); key.append(li); });
      sec.append(bar, key);
      const n = el('p', 'tl-small', 'Total ' + usd(sp.total) + ' (' + sp.gdp_share + '% of the economy). From: ' + sp.who + '.'); sec.append(n);
    }
    const un = H.uninsured;
    if (un) sec.append(el('p', 'tl-small', 'Without health insurance for all of ' + un.year + ': ' + (un.people / 1e6).toFixed(1) + ' million people, ' + un.pct + '% of the population (Census Bureau).'));
    if ((H.bills || []).length) {
      sec.append(el('h3', null, 'The bills side by side'));
      const wrap = el('div', 'tl-scroll'), t = el('table', 'tl-bills');
      const hd = el('tr'); ['Bill', 'Chamber', 'Introduced', 'Sponsor', 'Cosponsors', 'What it would do'].forEach(h => hd.append(el('th', null, h)));
      const th = el('thead'); th.append(hd); t.append(th);
      const tb = el('tbody');
      H.bills.forEach(b => {
        const tr = el('tr'), c0 = el('td'), a = el('a', null, b.label); a.href = '#hc-bill-' + b.id; c0.append(a, el('div', 'tl-small', b.title));
        tr.append(c0, el('td', null, b.chamber === 'house' ? 'House' : b.chamber === 'senate' ? 'Senate' : b.chamber), el('td', null, day(b.introduced)),
          el('td', null, b.sponsor ? b.sponsor[1] + ' (' + b.sponsor[2] + '-' + b.sponsor[3] + ')' : ''), el('td', null, String((b.cos || []).length)), el('td', 'tl-small', String(b.what || '').slice(0, 220) + (String(b.what || '').length > 220 ? '…' : '')));
        tb.append(tr);
      });
      t.append(tb); wrap.append(t); sec.append(wrap);
    }
    box.append(sec);
  }
})();
