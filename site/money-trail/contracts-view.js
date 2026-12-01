// D301 (Nov 2026): federal contracts in the Money web, ICE first. Data: contracts.js (window.TW_CONTRACTS), built by
// tools/money-trail/build_contracts.py from USAspending.gov, the FEC 2025-2026 bulk files and the lobbying reports.
// Loaded after companies-view.js and lobbying-view.js (so Company tracker dots exist) and before app.js.
// Dots and lines:
//   - one dot for ICE contracts in fiscal years 2025 to 2027 so far; a dashed line to it from each of the contractors that
//     were paid the most, carrying the contractor's total obligations (a total of many contract actions, never one payment);
//   - one dot for the largest federal contractors in fiscal year 2026, with the same kind of dashed lines;
//   - from each of those contractors to its company PAC (no money on that line: the FEC lists the company as the PAC's
//     sponsor; the PAC's money comes from employees who chose to give, not from the company or the contract).
// Companies on the Company tracker already have their PAC lines there, so they only get the contract lines here.
(function () {
  'use strict';
  const C = window.TW_CONTRACTS;
  if (!C || typeof RESEARCH === 'undefined') return;
  const M = C.meta;
  const bigMoney = n => n >= 1e9 ? '$' + (n / 1e9).toFixed(2).replace(/\.?0+$/, '') + ' billion' : n >= 1e6 ? '$' + (n / 1e6).toFixed(1).replace(/\.0$/, '') + ' million' : '$' + Math.round(n).toLocaleString('en-US');
  const ents = new Map((RESEARCH.entities || []).map(e => [e.entity_id, e]));
  const addE = e => { if (!ents.has(e.entity_id)) { ents.set(e.entity_id, e); RESEARCH.entities.push(e); } return ents.get(e.entity_id); };
  const edge = x => RESEARCH.graph_edges.push(Object.assign({ jurisdiction: 'US', amount_usd: null }, x));
  const CH = window.TW_COMPANY_HUB || {};
  const PAGE = '/money-trail/?view=contracts';
  const RCP = 'https://www.usaspending.gov/recipient/', CM = 'https://www.fec.gov/data/committee/';
  const ICE_HUB = 'ICE CONTRACTS, FISCAL YEARS 2025-2027 (CONTRACTS TRACKER)', ICE_ID = 'contracts:ice-fy2025-2027';
  const FED_HUB = 'LARGEST FEDERAL CONTRACTORS, FISCAL YEAR 2026 (CONTRACTS TRACKER)', FED_ID = 'contracts:federal-fy2026';
  const thru27 = M.fy.fy27[1];
  window.TW_CONTRACT_HUB = {};
  addE({ entity_id: ICE_ID, legal_or_reported_name: ICE_HUB, entity_type: 'ICE contract spending (Contracts tracker)', jurisdiction: 'US', registry_identifier: 'USAspending subtier agency: U.S. Immigration and Customs Enforcement',
    source_url: 'https://www.usaspending.gov/agency/department-of-homeland-security', notes: 'U.S. Immigration and Customs Enforcement (ICE) contract obligations: ' + bigMoney(M.ice[0]) + ' in fiscal year 2025, ' +
      bigMoney(M.ice[1]) + ' in fiscal year 2026 and ' + bigMoney(M.ice[2]) + ' in fiscal year 2027 through ' + thru27 + ' (USAspending.gov). Page on this site: michiinstitute.com' + PAGE });
  addE({ entity_id: FED_ID, legal_or_reported_name: FED_HUB, entity_type: 'Federal contract spending (Contracts tracker)', jurisdiction: 'US', registry_identifier: '',
    source_url: M.sources[0][1], notes: 'The companies with the most federal contract obligations in fiscal year 2026 (October 2025 to September 2026), from USAspending.gov. Page on this site: michiinstitute.com' + PAGE + '#con-federal' });
  const made = new Map();
  function dot(g) {
    if (made.has(g.k)) return made.get(g.k);
    const own = g.co && CH[g.co];
    const name = own || g.n.toUpperCase() + ' (FEDERAL CONTRACTOR)';
    const id = g.co ? 'company:' + g.co : 'contractor:' + g.k;
    window.TW_CONTRACT_HUB[g.k] = name;
    addE({ entity_id: id, legal_or_reported_name: name, entity_type: g.co ? 'company' : 'Federal contractor (Contracts tracker)', jurisdiction: g.st || 'US',
      registry_identifier: g.uei && g.uei.length ? 'UEI ' + g.uei.join(', ') : '', source_url: RCP + (Array.isArray(g.rid) ? g.rid[0] : g.rid) + '/all',
      notes: g.n + (g.names ? ' (in federal records as ' + g.names.join('; ') + ')' : '') + '. ' + (g.note ? g.note + ' ' : '') + 'On the Contracts tracker: michiinstitute.com' + PAGE + '#con-' + g.k });
    if (!g.co) g.pac.forEach((pid, i) => {
      const p = C.pacs[pid]; if (!p) return;
      addE({ entity_id: 'fec:' + pid, legal_or_reported_name: p.n, entity_type: 'political action committee (company PAC)', jurisdiction: 'US', registry_identifier: 'FEC ' + pid, source_url: CM + pid + '/',
        notes: 'Raised ' + bigMoney(p.rc) + ' in 2025-2026 through ' + p.thru + ' (FEC totals file).' });
      edge({ id: 'CON-' + g.k + '-PAC-' + i, from_name: name, from_entity_id: id, to_name: p.n, to_entity_id: 'fec:' + pid, date: '', date_kind: 'committee registration, not a transaction',
        edge_type: 'company_sponsors_PAC_registration_NOT_money', confidence: 'FEC committee master file', source_url: CM + pid + '/',
        notes: 'The FEC lists this PAC for ' + g.n + '. A company may pay its PAC’s running costs, but the money the PAC gives comes from employees who chose to give to it, not from the company’s own treasury or its contracts. This line carries no money.' });
    });
    made.set(g.k, { name, id });
    return made.get(g.k);
  }
  C.ice.slice(0, M.web).forEach(g => {
    const d = dot(g), tot = g.a[0] + g.a[1] + g.a[2];
    edge({ id: 'CON-' + g.k + '-ICE', from_name: ICE_HUB, from_entity_id: ICE_ID, to_name: d.name, to_entity_id: d.id, amount_usd: tot, date: 'FY2025-FY2027 (to ' + thru27 + ')',
      date_kind: 'fiscal_year_obligation_totals_NOT_a_payment_date', edge_type: 'federal_contract_obligations_aggregate', confidence: 'USAspending.gov (agency reports to the Federal Procurement Data System)',
      source_url: RCP + g.rid[0] + '/all',
      notes: 'ICE contract obligations to ' + g.n + ': ' + bigMoney(g.a[0]) + ' in fiscal year 2025, ' + bigMoney(g.a[1]) + ' in fiscal year 2026 and ' + bigMoney(g.a[2]) + ' in fiscal year 2027 through ' + thru27 +
        ', added together. An obligation is what ICE signed up to pay; payments can come later.' });
  });
  C.fed.fy26.slice(0, 15).forEach(g => {
    const d = dot(g);
    edge({ id: 'CON-' + g.k + '-FED26', from_name: FED_HUB, from_entity_id: FED_ID, to_name: d.name, to_entity_id: d.id, amount_usd: g.a, date: 'FY2026',
      date_kind: 'fiscal_year_obligation_totals_NOT_a_payment_date', edge_type: 'federal_contract_obligations_aggregate', confidence: 'USAspending.gov (agency reports to the Federal Procurement Data System)',
      source_url: RCP + g.rid + '/all', notes: 'Federal contract obligations to ' + g.n + ' in fiscal year 2026 (October 2025 to September 2026), from every agency, added together.' });
  });
  RESEARCH.meta.contract_hubs = [ICE_HUB, FED_HUB];

  // The tab and its box, made here before app.js wires every tab.
  const nav = document.querySelector('nav.tabs');
  if (nav && !nav.querySelector('[data-view="contracts"]')) {
    const b = document.createElement('button'); b.className = 'tab'; b.dataset.view = 'contracts'; b.textContent = '❖   Contracts tracker';
    nav.insertBefore(b, nav.querySelector('.tabs-helper') || null);
  }
  const center = document.querySelector('.center-panel');
  if (center && !document.getElementById('contracts-view')) { const d = document.createElement('div'); d.id = 'contracts-view'; d.hidden = true; center.append(d); }
})();
