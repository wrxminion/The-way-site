// D303 (Nov 2026): Promises vs votes in the Money web. Data: promises.js (window.TW_PROMISES), built by
// tools/money-trail/build_promises.py from the hand-checked tools/money-trail/promises.json. Loaded after stocks-view.js
// (so members who already have a dot keep it) and before app.js.
// One dot for the tracker, and a line to it from each member on it. No money is on any of these lines: each one stands for
// what the member said before a vote and how they voted.
(function () {
  'use strict';
  const P = window.TW_PROMISES;
  if (!P || typeof RESEARCH === 'undefined') return;
  const ents = new Map((RESEARCH.entities || []).map(e => [e.entity_id, e]));
  const addE = e => { if (!ents.has(e.entity_id)) { ents.set(e.entity_id, e); RESEARCH.entities.push(e); } return ents.get(e.entity_id); };
  const PAGE = '/money-trail/?view=promises';
  const HUB = 'PROMISES VS VOTES, 2025 (PROMISES VS VOTES TRACKER)', HID = 'promises:2025';
  const OUT = { kept: 'voted the way they said', changed: 'changed position before the vote, and said so', differed: 'voted differently from what they said' };
  window.TW_PROMISE_HUB = {};
  addE({ entity_id: HID, legal_or_reported_name: HUB, entity_type: 'Promises vs votes (Promises vs votes tracker)', jurisdiction: 'US', registry_identifier: '',
    source_url: P.meta.sources[0][1], notes: P.meta.entries + ' checks of what members of Congress said before a vote against how they voted, from the official roll calls. Page on this site: michiinstitute.com' + PAGE });
  P.entries.forEach(e => {
    e.members.forEach(([bio, n, p, st]) => {
      const id = 'bioguide:' + bio, have = ents.get(id);
      const name = have ? have.legal_or_reported_name : n + ' (' + p + '-' + st + ')';
      window.TW_PROMISE_HUB[bio] = name;
      addE({ entity_id: id, legal_or_reported_name: name, entity_type: 'member_of_Congress', jurisdiction: st, registry_identifier: 'Bioguide ' + bio,
        source_url: 'https://bioguide.congress.gov/search/bio/' + bio, notes: 'Member of Congress. On the Promises vs votes tracker: michiinstitute.com' + PAGE + '#promise-' + e.id });
      const vk = Object.keys(e.votes).find(k => e.votes[k][bio]), v = P.votes[vk];
      RESEARCH.graph_edges.push({ id: 'PRM-' + e.id + '-' + bio, from_name: name, from_entity_id: id, to_name: HUB, to_entity_id: HID, date: v.date, date_kind: 'roll_call_vote',
        edge_type: 'promise_vote_nonfinancial', confidence: 'official roll call', source_url: v.url, jurisdiction: 'US', amount_usd: null,
        notes: n + ', ' + e.topic + ': ' + OUT[e.outcome] + '. ' + e.headline + ' This line carries no money.' });
    });
  });
  RESEARCH.meta.promise_hubs = [HUB];

  // The tab and its box, made here before app.js wires every tab.
  const nav = document.querySelector('nav.tabs');
  if (nav && !nav.querySelector('[data-view="promises"]')) {
    const b = document.createElement('button'); b.className = 'tab'; b.dataset.view = 'promises'; b.textContent = '✓   Promises vs votes';
    nav.insertBefore(b, nav.querySelector('.tabs-helper') || null);
  }
  const center = document.querySelector('.center-panel');
  if (center && !document.getElementById('promises-view')) { const d = document.createElement('div'); d.id = 'promises-view'; d.hidden = true; center.append(d); }
})();
