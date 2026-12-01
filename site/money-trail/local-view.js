// D304 (Nov 2026): local spending in the Money web, Colorado first. Data: local.js (window.TW_LOCAL), built by
// tools/money-trail/build_local.py from the City and County of Denver Open Checkbook (and the state's TOPS expenses when
// they are added). Loaded after promises-view.js and before app.js.
// Dots and lines: one dot for Denver's 2025 payments, and a dashed line from it to each of the vendors the city paid the
// most, carrying that vendor's 2025 total (many payments added together, never one payment). The same for the State of
// Colorado in fiscal year 2026, from its TOPS expense records.
(function () {
  'use strict';
  const L = window.TW_LOCAL;
  if (!L || typeof RESEARCH === 'undefined') return;
  const D = L.denver;
  const bigMoney = n => n >= 1e9 ? '$' + (n / 1e9).toFixed(2).replace(/\.?0+$/, '') + ' billion' : n >= 1e6 ? '$' + (n / 1e6).toFixed(1).replace(/\.0$/, '') + ' million' : '$' + Math.round(n).toLocaleString('en-US');
  const ents = new Map((RESEARCH.entities || []).map(e => [e.entity_id, e]));
  const addE = e => { if (!ents.has(e.entity_id)) { ents.set(e.entity_id, e); RESEARCH.entities.push(e); } return ents.get(e.entity_id); };
  const CH = window.TW_COMPANY_HUB || {};
  const PAGE = '/money-trail/?view=local';
  const HUB = 'CITY AND COUNTY OF DENVER PAYMENTS, 2025 (LOCAL SPENDING TRACKER)', HID = 'local:denver-2025';
  window.TW_LOCAL_HUB = {};
  addE({ entity_id: HID, legal_or_reported_name: HUB, entity_type: 'City spending (Local spending tracker)', jurisdiction: 'CO', registry_identifier: 'Denver Open Checkbook',
    source_url: D.page, notes: 'The City and County of Denver paid ' + bigMoney(D.total) + ' in ' + D.payments.toLocaleString('en-US') + ' payments in 2025, from ' + D.depts.length +
      ' departments (Denver Open Checkbook). Page on this site: michiinstitute.com' + PAGE });
  D.vendors.slice(0, L.meta.web).forEach(([n, tot, pay, top, k, co]) => {
    const own = co && CH[co];
    const name = own || n + ' (DENVER VENDOR)', id = own ? 'company:' + co : 'denver-vendor:' + k;
    window.TW_LOCAL_HUB[k] = name;
    addE({ entity_id: id, legal_or_reported_name: name, entity_type: own ? 'company' : 'City vendor (Local spending tracker)', jurisdiction: 'CO', registry_identifier: '',
      source_url: D.page, notes: n + ', as named in the Denver Open Checkbook. On the Local spending tracker: michiinstitute.com' + PAGE + '#local-' + k });
    RESEARCH.graph_edges.push({ id: 'LOC-DEN-' + k, from_name: HUB, from_entity_id: HID, to_name: name, to_entity_id: id, amount_usd: tot, date: '2025', jurisdiction: 'CO',
      date_kind: 'calendar_year_payment_totals_NOT_one_payment', edge_type: 'local_government_payments_aggregate', confidence: 'Denver Open Checkbook (the city’s payment records)', source_url: D.page,
      notes: 'Denver paid ' + n + ' ' + bigMoney(tot) + ' in ' + pay.toLocaleString('en-US') + ' payment' + (pay === 1 ? '' : 's') + ' in 2025, added together. Most came from ' + top[0][0] + ' (' + bigMoney(top[0][1]) + ').' });
  });
  // The state: one dot for fiscal year 2026 (July 2025 to June 2026), the last full year, with the same kind of dashed lines.
  const S = L.state && L.state.years.find(y => y.fy === 2026);
  const SHUB = 'STATE OF COLORADO PAYMENTS, FISCAL YEAR 2026 (LOCAL SPENDING TRACKER)', SID = 'local:colorado-fy2026';
  if (S) {
    addE({ entity_id: SID, legal_or_reported_name: SHUB, entity_type: 'State spending (Local spending tracker)', jurisdiction: 'CO', registry_identifier: 'Colorado TOPS Expenses',
      source_url: L.state.page, notes: 'The State of Colorado paid ' + bigMoney(S.total) + ' in fiscal year 2026 (July 2025 to June 2026), in ' + S.lines.toLocaleString('en-US') +
        ' expense lines from ' + S.depts.length + ' departments (Transparency Online Project). Page on this site: michiinstitute.com' + PAGE + '#local-state' });
    S.vendors.slice(0, L.meta.web).forEach(([n, tot, pay, top, k, co]) => {
      const den = k === 'city-county-of-denver', own = co && CH[co];
      const name = den ? HUB : own || n.toUpperCase() + ' (COLORADO STATE VENDOR)', id = den ? HID : own ? 'company:' + co : 'co-vendor:' + k;
      if (!den) addE({ entity_id: id, legal_or_reported_name: name, entity_type: own ? 'company' : 'State vendor (Local spending tracker)', jurisdiction: 'CO', registry_identifier: '',
        source_url: L.state.page, notes: n + ', as named in the state’s TOPS expense records. On the Local spending tracker: michiinstitute.com' + PAGE + '#state-' + k });
      window.TW_LOCAL_HUB['state:' + k] = name;
      RESEARCH.graph_edges.push({ id: 'LOC-CO-' + k, from_name: SHUB, from_entity_id: SID, to_name: name, to_entity_id: id, amount_usd: tot, date: 'FY2026', jurisdiction: 'CO',
        date_kind: 'fiscal_year_payment_totals_NOT_one_payment', edge_type: 'state_government_payments_aggregate', confidence: 'Colorado TOPS expense records (the state accounting system)', source_url: L.state.page,
        notes: 'The State of Colorado paid ' + n + ' ' + bigMoney(tot) + ' in fiscal year 2026 (July 2025 to June 2026), in ' + pay.toLocaleString('en-US') + ' expense lines, added together. Most came from ' + top[0][0] + ' (' + bigMoney(top[0][1]) + ').' });
    });
  }
  RESEARCH.meta.local_hubs = S ? [HUB, SHUB] : [HUB];

  // The tab and its box, made here before app.js wires every tab.
  const nav = document.querySelector('nav.tabs');
  if (nav && !nav.querySelector('[data-view="local"]')) {
    const b = document.createElement('button'); b.className = 'tab'; b.dataset.view = 'local'; b.textContent = '⌖   Local spending tracker';
    nav.insertBefore(b, nav.querySelector('.tabs-helper') || null);
  }
  const center = document.querySelector('.center-panel');
  if (center && !document.getElementById('local-view')) { const d = document.createElement('div'); d.id = 'local-view'; d.hidden = true; center.append(d); }
})();
