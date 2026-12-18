// D316 (Dec 2026): the Trump Family Money Tracker in the Money web. Data: family-money.js (window.TW_FAMILY), built by
// tools/money-trail/build_family_money.py from tools/money-trail/family_money.json. Loaded after tariff-view.js (so the
// President's dot exists) and before app.js, so these lines join the web.
// Dots and lines:
//   - each giver is one dot (Nvidia, the UAE firm, Binance and MGX, Justin Sun, Qatar, Paramount);
//   - where the money went: the White House ballroom, World Liberty Financial, the U.S. Air Force, the library and legal fees;
//   - each gift or purchase is a dashed line from the giver to where it went (an amount as reported, never added up);
//     money marked web:false (it went elsewhere, or is part of a larger figure) stays on the card only;
//   - each government decision in the entry is a line from the President to the giver that carries no money.
(function () {
  'use strict';
  const F = window.TW_FAMILY;
  if (!F || typeof RESEARCH === 'undefined') return;
  const ents = new Map((RESEARCH.entities || []).map(e => [e.entity_id, e]));
  const addE = e => { if (!ents.has(e.entity_id)) { ents.set(e.entity_id, e); RESEARCH.entities.push(e); } return ents.get(e.entity_id); };
  const edge = x => RESEARCH.graph_edges.push(Object.assign({ jurisdiction: 'US', amount_usd: null }, x));
  const PAGE = '/money-trail/?view=family';
  const PRES = 'PRESIDENT DONALD J. TRUMP', PID = 'president:donald-j-trump';
  addE({ entity_id: PID, legal_or_reported_name: PRES, entity_type: 'president_of_the_united_states', jurisdiction: 'US', registry_identifier: '',
    source_url: '/government/presidents/donald-j-trump.html', notes: 'President of the United States. Page on this site: /government/presidents/donald-j-trump.html' });
  const hubs = [];
  Object.entries(F.recipients).forEach(([k, r]) => {
    addE({ entity_id: 'family-to:' + k, legal_or_reported_name: r.name, entity_type: 'Where the money went (Trump Family Money Tracker)', jurisdiction: 'US',
      registry_identifier: '', source_url: '', notes: r.note + ' Page on this site: michiinstitute.com' + PAGE });
    edge({ id: 'FAM-to-' + k, from_name: r.name, from_entity_id: 'family-to:' + k, to_name: PRES, to_entity_id: PID, date: F.checked, date_kind: 'context',
      edge_type: 'family_money_context_nonfinancial', confidence: 'context', source_url: '',
      notes: r.note + ' This line shows the connection to the President and carries no money.' });
  });
  F.entries.forEach(e => {
    const GID = 'family:' + e.slug, id = 'FAM-' + e.slug + '-';
    hubs.push(e.web_name);
    addE({ entity_id: GID, legal_or_reported_name: e.web_name, entity_type: 'Giver (Trump Family Money Tracker)', jurisdiction: 'US', registry_identifier: '',
      source_url: e.money[0].url, notes: e.giver + '. ' + e.summary + ' Page on this site: michiinstitute.com' + PAGE + '#family-' + e.slug });
    e.money.forEach((m, i) => { if (m.web === false) return; const tk = m.to || e.to; edge({ id: id + 'M' + i, from_name: e.web_name, from_entity_id: GID, to_name: F.recipients[tk].name, to_entity_id: 'family-to:' + tk,
      amount_usd: m.amount, date: m.asof, date_kind: 'as_reported', edge_type: 'family_money_reported_aggregate', confidence: m.who, source_url: m.url,
      notes: m.label + '. ' + m.who + '. An amount as reported, not added to any other entry.' }); });
    e.timeline.filter(t => t.kind === 'decision').forEach((t, i) => edge({ id: id + 'D' + i, from_name: PRES, from_entity_id: PID, to_name: e.web_name, to_entity_id: GID,
      date: t.date, date_kind: 'date_of_decision', edge_type: 'government_decision_nonfinancial', confidence: t.primary ? 'official_record' : 'news_report', source_url: t.url,
      notes: t.text + ' This line carries no money, and the dates side by side do not show that one caused the other.' }));
  });
  RESEARCH.meta.family_hubs = hubs.concat(Object.values(F.recipients).map(r => r.name));

  // The tab and its box. Made here so the page file only gains script lines, and before app.js wires every tab.
  const nav = document.querySelector('nav.tabs');
  if (nav && !nav.querySelector('[data-view="family"]')) {
    const b = document.createElement('button'); b.className = 'tab'; b.dataset.view = 'family'; b.textContent = '◐ \u00a0 Trump family money';
    const help = nav.querySelector('.tabs-helper');
    nav.insertBefore(b, help || null);
  }
  const center = document.querySelector('.center-panel');
  if (center && !document.getElementById('family-view')) { const d = document.createElement('div'); d.id = 'family-view'; d.hidden = true; center.append(d); }
})();
