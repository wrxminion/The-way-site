// D308 (Dec 2026): the Food tracker tab (?view=food). Two questions, asked the same way for every item and every company:
// what does food cost, and what do official records say about whether it is safe. Dog and cat food come first.
// Cost: U.S. city average prices and price indexes from the Bureau of Labor Statistics (BLS), the USDA Economic Research
// Service (ERS) forecast, and The Economist's Big Mac index (CC BY 4.0). Safety: FDA enforcement reports (recalls), FDA's
// animal food recall list, USDA FSIS meat and poultry recalls, and hand-checked toxin events with two sources each.
// Data: food.js (window.TW_FOOD), built by tools/money-trail/build_food.py. Loaded after app.js. Text goes in with textContent.
(function () {
  'use strict';
  const F = window.TW_FOOD;
  if (!F || typeof setView !== 'function') return;
  const box = document.getElementById('food-view');
  if (!box) return;
  const M = F.meta;
  // food.js stores each series as [first month, [one value per month]]; turn it back into [[month, value], ...].
  const unpack = x => { if (!Array.isArray(x) || Array.isArray(x[0])) return x; const [y0, m0] = x[0].split('-').map(Number), out = [];
    x[1].forEach((v, i) => { if (v != null) { const t = y0 * 12 + m0 - 1 + i; out.push([Math.floor(t / 12) + '-' + String(t % 12 + 1).padStart(2, '0'), v]); } }); return out; };
  F.items.forEach(it => { if (it.price) it.price = unpack(it.price); if (it.index) it.index = unpack(it.index); });
  F.cpi.forEach(c => { c.index = unpack(c.index); });
  const el = (tag, cls, text) => { const d = document.createElement(tag); if (cls) d.className = cls; if (text != null) d.textContent = text; return d; };
  const ext = (text, href) => { const a = el('a', 'bud-src lob-src', text + ' ↗'); a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; };
  const n = x => Number(x).toLocaleString('en-US');
  const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const month = s => { const m = /^(\d{4})-(\d\d)/.exec(s || ''); return m ? MON[+m[2] - 1] + ' ' + m[1] : s || ''; };
  const day = s => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s || ''); return m ? MON[+m[2] - 1] + ' ' + (+m[3]) + ', ' + m[1] : month(s); };
  const usd = v => '$' + v.toFixed(2);
  const pct = (a, b) => (b - a) / a * 100;
  const sgn = p => Math.abs(p) < 0.05 ? 'no change' : (p > 0 ? 'up ' : 'down ') + Math.abs(p).toFixed(1) + '%';
  const stop = t => String(t || '').replace(/[.\s]+$/, '');
  const signed = p => (p > 0 ? '+' : p < 0 ? '−' : '') + Math.abs(p).toFixed(1) + '%';
  const at = (s, ym) => { const r = s.find(x => x[0] === ym); return r ? r[1] : null; };
  const yearBack = ym => (+ym.slice(0, 4) - 1) + ym.slice(4);
  // The newest month that has a value a year earlier too. BLS collected no prices in October 2025 (federal shutdown),
  // so for October 2026 the one-year change uses September 2026 against September 2025, and says so.
  const yoyPair = s => { for (let i = s.length - 1; i >= 0; i--) { const p = at(s, yearBack(s[i][0])); if (p != null) return { ym: s[i][0], now: s[i][1], prev: p }; } return null; };
  const BASE = M.base_month; // the "before" month every item is compared with (January 2020)
  const GROUP = { staple: 'Staples', treat: 'Treats and luxury', pet: 'Dog and cat food' };

  // A small line chart drawn with SVG shapes (no inline styles, so it works under the site's content rules).
  const NS = 'http://www.w3.org/2000/svg';
  function spark(series, label, kind) {
    const pts = series.filter(x => x[1] != null);
    const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '0 0 240 56'); svg.setAttribute('class', 'food-spark' + (kind ? ' ' + kind : ''));
    svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', label); svg.setAttribute('preserveAspectRatio', 'none');
    if (pts.length < 2) return svg;
    const vs = pts.map(x => x[1]), lo = Math.min(...vs), hi = Math.max(...vs), span = hi - lo || 1;
    const t0 = ym2n(pts[0][0]), t1 = ym2n(pts[pts.length - 1][0]), tw = t1 - t0 || 1;
    const xy = p => [(4 + 232 * (ym2n(p[0]) - t0) / tw).toFixed(1), (50 - 44 * (p[1] - lo) / span).toFixed(1)];
    const line = document.createElementNS(NS, 'polyline'); line.setAttribute('points', pts.map(p => xy(p).join(',')).join(' ')); line.setAttribute('class', 'food-spark-line');
    const end = document.createElementNS(NS, 'circle'); const [ex, ey] = xy(pts[pts.length - 1]); end.setAttribute('cx', ex); end.setAttribute('cy', ey); end.setAttribute('r', '3'); end.setAttribute('class', 'food-spark-dot');
    svg.append(line, end);
    return svg;
  }
  function ym2n(s) { const m = /^(\d{4})-(\d\d)/.exec(s); return m ? +m[1] * 12 + (+m[2] - 1) : 0; }
  function section(title, id) { const s = el('section', 'lob-sec food-sec'); if (id) s.id = id; s.append(el('h4', 'lob-h', title)); return s; }
  function stat(label, big, note, cls) { const s = el('div', 'lob-stat ' + (cls || '')); s.append(el('span', 'lob-box-label', label), el('b', 'lob-stat-n', big)); if (note) s.append(el('small', 'lob-box-note', note)); return s; }
  function chips(label, opts, cur, onPick) {
    const c = el('div', 'lob-chips'); c.setAttribute('role', 'group'); c.setAttribute('aria-label', label);
    opts.forEach(([v, t]) => { const b = el('button', 'lob-chip' + (v === cur ? ' on' : ''), t); b.type = 'button'; b.setAttribute('aria-pressed', v === cur ? 'true' : 'false');
      b.addEventListener('click', () => { c.querySelectorAll('.lob-chip').forEach(x => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on ? 'true' : 'false'); }); onPick(v); }); c.append(b); });
    return c;
  }
  function bars(rows, opts) {
    // rows: [label, value, note?]; one bar per row, longest = the biggest value.
    const max = Math.max(1, ...rows.map(r => r[1]));
    const ul = el('ul', 'food-bars');
    rows.forEach(([lab, v, note]) => {
      const li = el('li'); li.append(el('span', 'food-bar-label', lab));
      const b = el('span', 'bud-bar food-bar' + (opts && opts.cls ? ' ' + opts.cls : '')), i = el('i'); i.style.width = Math.max(0.5, Math.min(100, 100 * v / max)).toFixed(1) + '%'; b.append(i);
      li.append(b, el('b', 'food-bar-n', n(v) + (note ? ' ' + note : '')));
      ul.append(li);
    });
    return ul;
  }

  // ---- One basket item (a BLS average price) or one price index (pet food has no average price, only an index).
  function itemCard(it) {
    const s = it.price || it.index, last = s[s.length - 1], ym = last[0], now = last[1];
    const yy = yoyPair(s), base = at(s, BASE);
    const k = el('article', 'tracker-card bud-row lob-card food-card food-' + it.group); k.id = 'food-' + it.id;
    const top = el('div', 'food-top');
    const big = el('div', 'food-now');
    if (it.price) { big.append(el('b', 'food-price', usd(now)), el('span', 'food-unit', it.unit)); }
    else {
      const p = yy ? pct(yy.prev, yy.now) : null;
      big.append(el('b', 'food-price', p == null ? 'n/a' : signed(p)), el('span', 'food-unit', 'price change in one year' + (yy ? ', ' + month(yearBack(yy.ym)) + ' to ' + month(yy.ym) : '')));
    }
    const head = el('div', 'lob-head');
    head.append(el('span', 'lob-kind food-kind', GROUP[it.group]), el('h3', 'lob-name', it.name));
    top.append(big, head); k.append(top);
    const facts = el('ul', 'food-facts');
    if (it.price) {
      if (yy && yy.ym === ym) facts.append(el('li', null, month(yearBack(ym)) + ': ' + usd(yy.prev) + ' (' + sgn(pct(yy.prev, now)) + ' since)'));
      else if (yy) facts.append(el('li', null, 'One year: ' + usd(yy.prev) + ' in ' + month(yearBack(yy.ym)) + ', ' + usd(yy.now) + ' in ' + month(yy.ym) + ' (' + sgn(pct(yy.prev, yy.now)) + ')'));
      if (base != null) facts.append(el('li', null, month(BASE) + ': ' + usd(base) + ' (' + sgn(pct(base, now)) + ' since)'));
    } else {
      if (base != null) facts.append(el('li', null, 'Since ' + month(BASE) + ': ' + sgn(pct(base, now)) + '. BLS publishes no average price for this, only an index of price change.'));
    }
    facts.append(el('li', 'lob-dim', 'Latest: ' + month(ym) + '. U.S. city average, all stores BLS checks.'));
    k.append(facts);
    k.append(spark(s.filter(x => x[0] >= BASE), it.name + ': ' + (it.price ? 'average price' : 'price index') + ' from ' + month(BASE) + ' to ' + month(ym), it.group));
    if (it.note) k.append(el('p', 'bud-small', it.note));
    const act = el('div', 'bud-act'); act.append(ext('BLS series ' + it.series, 'https://data.bls.gov/timeseries/' + it.series)); k.append(act);
    return k;
  }

  // ---- A hand-checked safety event (a toxin, a germ, a recall that made people or pets sick). Two sources, one official.
  function eventCard(e) {
    const k = el('article', 'tracker-card bud-row lob-card food-event'); k.id = 'food-event-' + e.id;
    const head = el('div', 'lob-head');
    head.append(el('span', 'lob-kind food-hazard', e.hazard), el('h3', 'lob-name', e.title));
    k.append(head);
    k.append(el('p', 'food-when', day(e.date) + (e.end ? ' to ' + day(e.end) : '')));
    k.append(el('p', 'prm-head', e.text));
    if (e.harm) { const h = el('p', 'food-harm'); h.append(el('b', null, 'Harm reported: '), document.createTextNode(e.harm)); k.append(h); }
    if (e.response) { const r = el('p', 'bud-small'); r.append(el('b', null, 'What the company or agency said or did: '), document.createTextNode(e.response)); k.append(r); }
    const src = el('p', 'bud-small food-srcs'); src.append(document.createTextNode('Sources: '));
    e.sources.forEach(([t, u, official], i) => { if (i) src.append(document.createTextNode(' · ')); src.append(ext((official ? 'Official: ' : '') + t, u)); });
    k.append(src);
    return k;
  }

  let group = 'all', query = '', built = false;
  function drawBasket() {
    const list = box.querySelector('.food-basket-list'); list.replaceChildren();
    const qq = query.trim().toLowerCase();
    F.items.filter(it => it.group !== 'pet' && (group === 'all' || it.group === group) && (!qq || it.name.toLowerCase().includes(qq))).forEach(it => list.append(itemCard(it)));
    if (!list.children.length) list.append(el('div', 'empty', 'Nothing matches. Try eggs, beef or coffee.'));
  }
  function render() {
    if (built) return;
    built = true;
    const area = el('div', 'tracker-area food-area'); box.append(area);
    area.append(el('p', 'state-lead', 'What a basket of everyday groceries, a few treats, and dog and cat food cost across the United States, and what official recall and testing records say about whether they are safe. Prices are the U.S. city averages the Bureau of Labor Statistics collects every month. Same rules for every item, brand and company.'));
    const rule = el('div', 'lob-rule'); rule.append(el('strong', null, 'How an item gets here: '), document.createTextNode('its price comes from an official U.S. government series that is updated every month, so it can be checked by anyone. A safety event gets a card only when an official record (a recall notice, an FDA or USDA statement) and a second source both describe it. A recall means a company or an agency pulled a product. It does not mean everyone who ate it got sick, and a company that recalls a product on its own is often doing what the rules ask.'));
    area.append(rule);

    // Headline numbers first.
    const C = Object.fromEntries(F.cpi.map(c => [c.id, c]));
    const yoy = c => { const y = c && yoyPair(c.index); return y ? [pct(y.prev, y.now), y.ym] : null; };
    const stats = el('div', 'lob-stats');
    [['food_home', 'Groceries', 'Food at home, price change in one year'], ['food_away', 'Eating out', 'Food away from home, price change in one year'], ['pet_food', 'Dog and cat food', 'Pet food and treats, price change in one year']].forEach(([id, lab, note]) => {
      const y = yoy(C[id]); if (y) stats.append(stat(lab, signed(y[0]), note + ' (' + month(yearBack(y[1])) + ' to ' + month(y[1]) + ').', id === 'pet_food' ? 'food-stat-pet' : ''));
    });
    if (F.recalls && F.recalls.fda_year) stats.append(stat('Most serious food recalls, ' + F.recalls.fda_year.year, n(F.recalls.fda_year.class1), 'FDA Class I recall entries (the kind that can cause serious harm or death) through ' + day(F.recalls.fda_year.through) + '.', 'food-stat-safety'));
    area.append(stats);
    if (M.cpi_check) area.append(el('p', 'bud-small', M.cpi_check));

    // ---- Dog and cat food: the lead section.
    const pet = section('Dog and cat food', 'food-pet');
    pet.append(el('p', 'bud-small', 'This tracker started with pet food, so it comes first. BLS does not publish an average price for a bag of dog or cat food, only how the price of pet food and treats changes, so the cost here is a percent change. Safety comes from FDA, which oversees animal food.'));
    const petCards = el('div', 'food-items lob-cards bud-list');
    F.items.filter(it => it.group === 'pet').forEach(it => petCards.append(itemCard(it)));
    pet.append(petCards);
    const PR = F.recalls && F.recalls.pet;
    if (PR) {
      pet.append(el('h5', 'prm-h', 'Dog and cat food recalls on FDA’s recall list'));
      pet.append(el('p', 'bud-small', 'Every dog and cat food or treat recall on FDA’s public recall list, as of ' + day(PR.as_of) + '. The list is complete from March 2023, so years before 2024 are not counted. Livestock feed, food for other pets and animal drugs are left out of these counts.'));
      pet.append(bars(PR.by_year.map(([y, v]) => [String(y) + (y === F.recalls.partial_year ? ' (so far)' : ''), v]), { cls: 'pet' }));
      pet.append(el('h5', 'prm-h', 'What they were recalled for, 2024 to now'));
      pet.append(bars(PR.hazards, { cls: 'pet' }));
      pet.append(el('h5', 'prm-h', 'Each recall, newest first'));
      const ul = el('ul', 'prm-votes food-recalls');
      const row = r => {
        const li = el('li'); li.append(el('span', 'prm-date', day(r.date)));
        li.append(el('b', null, stop(r.brand) + ': ' + stop(r.product) + '. '), document.createTextNode(stop(r.reason) + '. Company: ' + stop(r.company) + '. '));
        if (r.url) li.append(ext('FDA notice', r.url));
        return li;
      };
      let shown = 8;
      const drawRecalls = () => { ul.replaceChildren(); PR.rows.slice(0, shown).forEach(r => ul.append(row(r))); more.hidden = shown >= PR.rows.length; };
      const more = el('button', 'lob-more tracker-web', 'Show all ' + n(PR.rows.length)); more.type = 'button'; more.addEventListener('click', () => { shown = PR.rows.length; drawRecalls(); });
      pet.append(ul, more); drawRecalls();
      if (PR.other.length) {
        const d = el('details', 'food-other'); d.append(el('summary', null, 'Food for other pets and farm animals on the same list (' + n(PR.other.length) + ')'));
        const ol = el('ul', 'prm-votes food-recalls'); PR.other.forEach(r => ol.append(row(r))); d.append(ol); pet.append(d);
      }
      const a = el('p', 'bud-small'); a.append(ext('FDA’s animal food recall list', 'https://www.fda.gov/animal-veterinary/safety-health/recalls-withdrawals')); pet.append(a);
    }
    const pe = F.events.filter(e => e.for === 'pet');
    if (pe.length) {
      pet.append(el('h5', 'prm-h', 'Toxins and germs found in pet food'));
      const pl = el('div', 'lob-cards bud-list'); pe.forEach(e => pl.append(eventCard(e))); pet.append(pl);
    }
    area.append(pet);

    // ---- The basket.
    const bs = section('The grocery basket', 'food-basket');
    bs.append(el('p', 'bud-small', 'Each card shows the latest U.S. city average price, the price a year earlier, and the price in ' + month(BASE) + ', before the pandemic. The line shows every month since then. Treats and luxury items are the pricier things people still buy: steak, wine, ice cream.'));
    const tools = el('div', 'lob-tools');
    const lab = el('label', 'tracker-search'), inp = el('input'); inp.type = 'search'; inp.autocomplete = 'off'; inp.placeholder = 'Eggs, beef, coffee…';
    inp.addEventListener('input', () => { query = inp.value; drawBasket(); }); lab.append(el('span', null, 'Find'), inp);
    tools.append(lab, chips('Kind of item', [['all', 'Everything'], ['staple', 'Staples'], ['treat', 'Treats and luxury']], group, v => { group = v; drawBasket(); }));
    bs.append(tools, el('div', 'food-items food-grid food-basket-list'));
    area.append(bs);

    // ---- Price indexes by food group.
    const ix = section('Price change by food group', 'food-groups');
    ix.append(el('p', 'bud-small', 'The Consumer Price Index for each food group (all urban consumers, not seasonally adjusted). This covers every food in the group, not just the basket above.'));
    const tl = el('ul', 'food-index');
    F.cpi.forEach(c => {
      const s = c.index, l = s[s.length - 1], y = yoyPair(s), b = at(s, BASE);
      const li = el('li'); li.append(el('span', 'food-index-name', c.name));
      li.append(el('b', 'food-index-n', y ? signed(pct(y.prev, y.now)) : 'n/a'), el('small', 'lob-dim', 'in one year'));
      li.append(el('b', 'food-index-n soft', b == null ? 'n/a' : signed(pct(b, l[1]))), el('small', 'lob-dim', 'since ' + month(BASE)));
      li.append(ext(c.series, 'https://data.bls.gov/timeseries/' + c.series));
      tl.append(li);
    });
    ix.append(tl);
    { const y = yoyPair(F.cpi[0].index); ix.append(el('p', 'bud-small', 'Latest month: ' + month(M.latest_month) + '. ' + (y && y.ym !== M.latest_month ? 'One-year changes compare ' + month(yearBack(y.ym)) + ' with ' + month(y.ym) + '. ' : '') + M.gap_note)); }
    area.append(ix);

    // ---- D313: all-items CPI from BLS beside two economic calendars that traders watch.
    if (F.cpi_feed && F.cpi_feed.months.length) {
      const CF = F.cpi_feed, cs = section('All-items CPI: the official number and two market calendars', 'food-cpi-calendars');
      cs.append(el('p', 'bud-small', 'Traders follow each CPI release on economic calendars. Here are two of them, the MQL5 economic calendar and a second calendar, beside the official BLS number. This is the price of everything people buy, not only food. The calendars can disagree with each other and with BLS, and their numbers usually show up 2 to 7 days after BLS publishes. The official number is the one from BLS.'));
      if (CF.index_match[1]) cs.append(el('p', 'bud-small', 'Check: the MQL5 calendar’s index (not seasonally adjusted) matched the BLS index exactly in ' + n(CF.index_match[0]) + ' of ' + n(CF.index_match[1]) + ' months.'));
      if (CF.next) {
        const x = CF.next, f = x.mql5.mm_forecast, p = el('p', 'food-next');
        // D330: a release date that has already passed is not "next". Say so, and that this page was not rebuilt since.
        const rd = x.mql5.date || x.calendar2.date, today = new Date().toISOString().slice(0, 10), past = /^\d{4}-\d\d-\d\d$/.test(rd || '') && rd < today;
        if (past) {
          p.classList.add('food-next-past');
          p.append(el('b', null, 'Release scheduled for ' + day(rd) + ' (' + month(x.month) + ' prices) has passed. '));
          p.append(document.createTextNode('This page was last rebuilt on ' + day(M.built) + ', so the newest official number is not here yet. Check the BLS CPI page for it. '));
          const a = el('a', 'bud-src lob-src', 'BLS Consumer Price Index ↗'); a.href = 'https://www.bls.gov/cpi/'; a.target = '_blank'; a.rel = 'noopener noreferrer'; p.append(a);
        } else {
          p.append(el('b', null, 'Next release: ' + day(rd) + ', ' + month(x.month) + ' prices. '));
          if (f != null) p.append(document.createTextNode('MQL5 calendar forecast: ' + signed(f) + ' from the month before (seasonally adjusted).'));
        }
        cs.append(p);
      }
      const ul = el('ul', 'food-cpi-rows');
      const cell = (label, v, rel) => { const d = el('div', 'food-cpi-cell'); d.append(el('span', 'lob-box-label', label), el('b', 'food-cpi-n' + (v == null ? ' none' : ''), v == null ? 'not recorded' : signed(v)));
        if (v != null && rel != null) d.append(el('small', 'lob-dim', Math.abs(v - rel) < 0.05 ? 'same as BLS' : (v > rel ? 'higher' : 'lower') + ' than BLS by ' + Math.abs(v - rel).toFixed(1) + ' points'));
        return d; };
      CF.months.forEach(o => {
        const li = el('li', 'food-cpi-row');
        li.append(el('span', 'food-cpi-month', month(o.month) + ' prices'));
        const bl = el('div', 'food-cpi-cell bls'); bl.append(el('span', 'lob-box-label', 'BLS, official'), el('b', 'food-cpi-n', o.bls_yoy == null ? 'n/a' : signed(o.bls_yoy)));
        if (o.bls_yoy == null) bl.append(el('small', 'lob-dim', o.bls_index != null ? 'no price from a year before to compare with' : 'not read from BLS here yet'));
        li.append(bl, cell('MQL5 calendar', o.mql5.yoy, o.bls_yoy), cell('Second calendar', o.calendar2.yoy, o.bls_yoy));
        const md = o.mql5.date, cd = o.calendar2.date;
        const rel = md && cd && md !== cd ? 'Release date: MQL5 calendar ' + day(md) + ', second calendar ' + day(cd) + '.' : 'Released ' + day(md || cd) + '.';
        const core = [o.mql5.core_yoy != null ? 'MQL5 ' + signed(o.mql5.core_yoy) : '', o.calendar2.core_yoy != null ? 'second calendar ' + signed(o.calendar2.core_yoy) : ''].filter(Boolean).join(', ');
        li.append(el('small', 'food-cpi-note', 'Change from a year before. ' + rel + (core ? ' Without food and energy (core): ' + core + '.' : '')));
        ul.append(li);
      });
      cs.append(ul);
      cs.append(el('p', 'bud-small', 'BLS change worked out here from the BLS index for all items, U.S. city average, not seasonally adjusted, rounded to one decimal. BLS works it out from unrounded numbers, so it can differ by 0.1. The calendars are read every hour and copied here when a number changes; the page shows the newest copy.'));
      area.append(cs);
    }

    // ---- Big Mac index.
    if (F.bigmac && F.bigmac.us.length) {
      const bm = section('The Big Mac index', 'food-bigmac');
      const us = F.bigmac.us, l = us[us.length - 1], b20 = us.find(x => x[0] >= '2020-01');
      const k = el('article', 'tracker-card bud-row lob-card food-card food-treat');
      const top = el('div', 'food-top'), big = el('div', 'food-now'); big.append(el('b', 'food-price', usd(l[1])), el('span', 'food-unit', 'one Big Mac, United States'));
      const head = el('div', 'lob-head'); head.append(el('span', 'lob-kind food-kind', 'Treats and luxury'), el('h3', 'lob-name', 'Big Mac, U.S. price'));
      top.append(big, head); k.append(top);
      const facts = el('ul', 'food-facts');
      if (b20) facts.append(el('li', null, month(b20[0]) + ': ' + usd(b20[1]) + ' (' + sgn(pct(b20[1], l[1])) + ' since)'));
      facts.append(el('li', null, month(us[0][0]) + ': ' + usd(us[0][1]) + ', the first U.S. price in the data.'));
      if (F.bigmac.cheaper != null) facts.append(el('li', null, 'In ' + month(l[0]) + ', a Big Mac cost less in ' + n(F.bigmac.cheaper) + ' of the other ' + n(F.bigmac.countries) + ' places The Economist checked, once prices are turned into dollars.'));
      facts.append(el('li', 'lob-dim', 'Latest: ' + month(l[0]) + '. Twice a year.'));
      k.append(facts, spark(us.filter(x => x[0] >= '2012'), 'U.S. Big Mac price, 2012 to ' + month(l[0]), 'treat'));
      k.append(el('p', 'bud-small', 'The Economist made this index to compare currencies, not to measure food prices, and since July 2022 its U.S. price comes straight from McDonald’s. It is one item at one chain.'));
      const act = el('div', 'bud-act'); act.append(ext('Data: The Economist, Big Mac index (CC BY 4.0)', F.bigmac.source)); k.append(act);
      bm.append(k); area.append(bm);
    }

    // ---- Forecast.
    if (F.outlook) {
      const O = F.outlook, fs = section('What USDA expects next', 'food-outlook');
      fs.append(el('p', 'bud-small', 'The USDA Economic Research Service forecast, released ' + day(O.released) + '. Each number is the expected change in the year’s average price, with USDA’s own range.'));
      const ul = el('ul', 'food-index');
      O.rows.forEach(([name, y, v, lo, hi]) => { const li = el('li'); li.append(el('span', 'food-index-name', name + ', ' + y), el('b', 'food-index-n', signed(v)), el('small', 'lob-dim', 'range ' + signed(lo) + ' to ' + signed(hi))); ul.append(li); });
      fs.append(ul);
      if (O.note) fs.append(el('p', 'bud-small', O.note));
      const a = el('p', 'bud-small'); a.append(ext('USDA ERS Food Price Outlook', O.url)); fs.append(a);
      area.append(fs);
    }

    // ---- Safety for food people eat.
    const sf = section('Is it safe? Recalls, toxins and germs', 'food-safety');
    const R = F.recalls;
    if (R && R.fda_by_year) {
      sf.append(el('p', 'bud-small', 'FDA enforcement reports list every recall of food under FDA’s watch (most food except meat, poultry and processed eggs), one entry per product. Class I is the most serious: a reasonable chance of serious harm or death.'));
      sf.append(el('h5', 'prm-h', 'FDA food recall entries by year, Class I only'));
      sf.append(bars(R.fda_by_year.map(([y, all, c1]) => [String(y) + (y === R.partial_year ? ' (so far)' : ''), c1]), { cls: 'safety' }));
      sf.append(el('p', 'bud-small', 'All classes, by year: ' + R.fda_by_year.map(([y, all]) => y + ': ' + n(all)).join(', ') + '.'));
    }
    if (R && R.fsis_by_year) {
      sf.append(el('h5', 'prm-h', 'USDA meat, poultry and egg product recalls by year'));
      sf.append(el('p', 'bud-small', 'From USDA’s Food Safety and Inspection Service, which oversees meat, poultry and processed eggs. Public health alerts are not counted. Most of these recalls are Class I.'));
      sf.append(bars(R.fsis_by_year.map(([y, v]) => [String(y) + (y === R.partial_year ? ' (so far)' : ''), v]), { cls: 'safety' }));
      if (R.fsis_hazards && R.fsis_hazards.length) {
        sf.append(el('h5', 'prm-h', 'What the USDA recalls were for, ' + R.hazard_span));
        sf.append(el('p', 'bud-small', 'Counted from the words in each recall’s title. Some recalls name no hazard in the title, and one can name two.'));
        sf.append(bars(R.fsis_hazards, { cls: 'safety' }));
      }
    }
    if (R && R.hazards) {
      sf.append(el('h5', 'prm-h', 'What the FDA recalls were for'));
      sf.append(el('p', 'bud-small', 'FDA recall entries whose stated reason names each hazard, ' + R.hazard_span + ', found by a word search, so a few may be miscounted. One entry can name more than one hazard. Undeclared ingredients are things left off the label, mostly allergens such as milk, peanuts or wheat.'));
      sf.append(bars(R.hazards.map(([name, v]) => [name, v]), { cls: 'safety' }));
    }
    const fe = F.events.filter(e => e.for !== 'pet');
    if (fe.length) {
      sf.append(el('h5', 'prm-h', 'Toxins and outbreaks in food for people'));
      const fl = el('div', 'lob-cards bud-list'); fe.forEach(e => fl.append(eventCard(e))); sf.append(fl);
    }
    area.append(sf);

    // ---- Shrinkflation.
    if (F.shrink) {
      const sh = section('Smaller packages for the same price', 'food-shrink');
      F.shrink.facts.forEach(([t, src]) => { const p = el('p', 'bud-small'); p.append(document.createTextNode(t + ' ')); src.forEach(([st, su], i) => { if (i) p.append(document.createTextNode(' · ')); p.append(ext(st, su)); }); sh.append(p); });
      area.append(sh);
    }

    const lim = section('What this tracker cannot show yet');
    F.limits.forEach(t => lim.append(el('p', 'bud-small', t)));
    area.append(lim);
    const src = el('p', 'bud-note'); src.append(document.createTextNode('Checked ' + day(M.built) + '. Sources: '));
    M.sources.forEach(([t, u], i) => { if (i) src.append(document.createTextNode(' · ')); src.append(ext(t, u)); });
    area.append(src);
    drawBasket();
  }
  function openCard(id) {
    setView('food');
    let c = document.getElementById(id.startsWith('food-') ? id : 'food-' + id);
    if (!c && box.querySelector('.food-basket-list')) { group = 'all'; query = ''; drawBasket(); c = document.getElementById('food-' + id); }
    if (c) { c.classList.add('on'); c.scrollIntoView({ block: 'start', behavior: 'smooth' }); setTimeout(() => c.classList.remove('on'), 2400); }
  }
  const base = setView;
  setView = function (v) {
    base(v);
    box.hidden = v !== 'food';
    if (v === 'food') { $('#feed-title').textContent = 'The food tracker'; $('#feed-sub').textContent = 'What food costs, and what official records say about its safety'; render(); }
  };
  const q = new URLSearchParams(location.search);
  if (q.get('view') === 'food') {
    setView('food');
    if (/^#food-[a-z0-9-]+$/.test(location.hash)) openCard(location.hash.slice(1));
  }
})();
