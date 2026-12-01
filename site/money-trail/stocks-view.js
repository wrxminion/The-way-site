// D302 (Nov 2026): stock trades by members of the House in the Money web. Data: stocks.js (window.TW_STOCKS), built by
// tools/money-trail/build_stocks.py from every 2025-2026 House periodic transaction report. Loaded after upcoming-web.js
// (so members who already have a dot keep it) and before app.js.
// Dots and lines (no money on any of them: a report gives a range for each trade, and a trade is the member's own money moving
// between investments, not a payment to or from anyone on the web):
//   - one dot for stock trades reported by members of the House; a line to it from each of the members with the most trades;
//   - from each of those members to the stocks they traded most.
(function () {
  'use strict';
  const S = window.TW_STOCKS;
  if (!S || typeof RESEARCH === 'undefined') return;
  const M = S.meta;
  const ents = new Map((RESEARCH.entities || []).map(e => [e.entity_id, e]));
  const addE = e => { if (!ents.has(e.entity_id)) { ents.set(e.entity_id, e); RESEARCH.entities.push(e); } return ents.get(e.entity_id); };
  const edge = x => RESEARCH.graph_edges.push(Object.assign({ jurisdiction: 'US', amount_usd: null }, x));
  const PAGE = '/money-trail/?view=stocks';
  const HUB = 'STOCK TRADES REPORTED BY MEMBERS OF THE HOUSE, 2025-2026 (STOCK TRADES TRACKER)', HID = 'stocks:house-2025-2026';
  const money = n => '$' + Math.round(n).toLocaleString('en-US');
  window.TW_STOCK_HUB = {};
  addE({ entity_id: HID, legal_or_reported_name: HUB, entity_type: 'Stock trades by members of Congress (Stock trades tracker)', jurisdiction: 'US', registry_identifier: '',
    source_url: M.sources[0][1], notes: M.tot.trades.toLocaleString('en-US') + ' trades in ' + M.tot.read + ' e-filed periodic transaction reports by ' + M.tot.members +
      ' members of the House, 2025 to ' + M.thru + ', worth ' + money(M.tot.lo) + ' to ' + money(M.tot.hi) + ' in the ranges the law allows. Page on this site: michiinstitute.com' + PAGE });
  const stockDot = (tk, nm) => {
    const id = 'stock:' + tk, name = tk + ' STOCK (' + String(nm).replace(/\s*\([A-Z0-9.\-/]+\)\s*$/, '').toUpperCase().slice(0, 60) + ')';
    addE({ entity_id: id, legal_or_reported_name: name, entity_type: 'Stock traded by members of Congress (Stock trades tracker)', jurisdiction: 'US', registry_identifier: 'Ticker ' + tk,
      source_url: M.sources[0][1], notes: nm + ', as named in the reports. On the Stock trades tracker: michiinstitute.com' + PAGE + '#stock-' + tk });
    return { id, name };
  };
  const TOP = new Map(S.top.map(t => [t[0], t]));
  S.members.filter(m => m.t > 0).slice(0, M.web).forEach(m => {
    const id = 'bioguide:' + m.bio, have = ents.get(id);
    const name = have ? have.legal_or_reported_name : m.n + ' (' + m.p + '-' + m.st + ')';
    window.TW_STOCK_HUB[m.bio] = name;
    addE({ entity_id: id, legal_or_reported_name: name, entity_type: 'member_of_Congress', jurisdiction: m.st, registry_identifier: 'Bioguide ' + m.bio,
      source_url: 'https://bioguide.congress.gov/search/bio/' + m.bio, notes: 'Member of Congress. On the Stock trades tracker: michiinstitute.com' + PAGE + '#stocks-' + m.bio });
    edge({ id: 'STK-' + m.bio + '-HUB', from_name: name, from_entity_id: id, to_name: HUB, to_entity_id: HID, date: '2025-' + M.thru.slice(0, 4), date_kind: 'periodic_transaction_reports',
      edge_type: 'stock_trades_reported_nonfinancial', confidence: 'official House periodic transaction reports', source_url: M.sources[0][1],
      notes: m.n + ' reported ' + m.t + ' trades (' + m.b + ' buys, ' + m.s + ' sells) worth ' + money(m.lo) + ' to ' + money(m.hi) + ' in all, in the ranges the law allows. ' +
        'Trades by a spouse or child are included, as the law requires. This line carries no money.' });
    m.tk.filter(([k]) => TOP.has(k)).slice(0, 3).forEach(([k, n], i) => {
      const d = stockDot(k, TOP.get(k)[1]);
      edge({ id: 'STK-' + m.bio + '-T' + i, from_name: name, from_entity_id: id, to_name: d.name, to_entity_id: d.id, date: '2025-' + M.thru.slice(0, 4), date_kind: 'periodic_transaction_reports',
        edge_type: 'stock_traded_nonfinancial', confidence: 'official House periodic transaction reports', source_url: M.sources[0][1],
        notes: m.n + ' reported ' + n + ' trade' + (n === 1 ? '' : 's') + ' in ' + k + '. A trade moves the member’s own money between investments; it is not a payment to the company, so this line carries no money.' });
    });
  });
  RESEARCH.meta.stock_hubs = [HUB];

  // The tab and its box, made here before app.js wires every tab.
  const nav = document.querySelector('nav.tabs');
  if (nav && !nav.querySelector('[data-view="stocks"]')) {
    const b = document.createElement('button'); b.className = 'tab'; b.dataset.view = 'stocks'; b.textContent = '⇅   Stock trades tracker';
    nav.insertBefore(b, nav.querySelector('.tabs-helper') || null);
  }
  const center = document.querySelector('.center-panel');
  if (center && !document.getElementById('stocks-view')) { const d = document.createElement('div'); d.id = 'stocks-view'; d.hidden = true; center.append(d); }
})();
