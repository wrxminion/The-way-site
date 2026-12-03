// D315 (Dec 2026): U.S. aid to Israel in the Money web, and the Israel tracker tab. Data: israel.js (window.TW_ISRAEL), built by
// tools/money-trail/build_israel.py from tools/money-trail/israel.json. Loaded after food-view.js and before app.js, so these
// lines join the web. Dots and lines:
//   - one dot, "U.S. AID TO ISRAEL (ISRAEL TRACKER)";
//   - each aid line Congress passed, from the Department of State (Foreign Military Financing) or the Department of Defense
//     (missile defense and joint programs) to that dot (dashed: an amount Congress gave, as CRS reports it, never one payment).
// Arms sales notices are not drawn: a notice is a possible sale, not a payment. Lives lost are never drawn and never given a
// dollar value. AIPAC PAC, the United Democracy Project and JStreetPAC are already on the web from the FEC files; the tab links
// to them and draws no new lines to them.
(function () {
  'use strict';
  const I = window.TW_ISRAEL;
  if (!I || typeof RESEARCH === 'undefined') return;
  const HUB = 'U.S. AID TO ISRAEL (ISRAEL TRACKER)', HID = 'israel:us-aid', PAGE = '/money-trail/?view=israel';
  window.TW_ISRAEL_HUB = HUB;
  const ents = new Map((RESEARCH.entities || []).map(e => [e.entity_id, e]));
  if (!ents.has(HID)) RESEARCH.entities.push({ entity_id: HID, legal_or_reported_name: HUB, entity_type: 'U.S. aid to a foreign country (Israel tracker)', jurisdiction: 'US',
    registry_identifier: '', source_url: I.stats[0].url, notes: 'Money Congress gave Israel, line by line, as the Congressional Research Service reports it. Page on this site: michiinstitute.com' + PAGE });
  I.aid.forEach(a => {
    RESEARCH.graph_edges.push({ id: 'ISR-' + a.id, from_name: a.from, to_name: HUB, to_entity_id: HID, amount_usd: a.amount, date: a.date, date_kind: 'year_or_law_of_the_appropriation_NOT_a_payment_date',
      jurisdiction: 'US', edge_type: 'foreign_aid_appropriation_aggregate', confidence: 'Congressional Research Service', source_url: a.url,
      notes: a.label + ' (' + a.law + '). ' + a.who + ' An amount Congress gave, not one payment, and never added to arms sales notices or to campaign money.' });
  });
  RESEARCH.meta.israel_hubs = [HUB];

  // The tab and its box. Made here so the page file only gains script lines, and before app.js wires every tab.
  const nav = document.querySelector('nav.tabs');
  if (nav && !nav.querySelector('[data-view="israel"]')) {
    const b = document.createElement('button'); b.className = 'tab'; b.dataset.view = 'israel'; b.textContent = '◐   Israel tracker';
    nav.insertBefore(b, nav.querySelector('.tabs-helper') || null);
  }
  const center = document.querySelector('.center-panel');
  if (center && !document.getElementById('israel-view')) { const d = document.createElement('div'); d.id = 'israel-view'; d.hidden = true; center.append(d); }
})();
