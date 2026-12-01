// D305 (Nov 2026): the Lobbyist search tab (?view=lobbyists). This file only makes the tab button and its box, before
// app.js wires every tab. The search itself is lobbyists-tracker.js, and its data (lobbyists.js, about 2 MB) loads only
// when the tab is opened, so the rest of the Money Trail stays fast. A lobbyist list carries no money, so this tab adds
// no dots or lines to the Money web.
(function () {
  'use strict';
  const nav = document.querySelector('nav.tabs');
  if (nav && !nav.querySelector('[data-view="lobbyists"]')) {
    const b = document.createElement('button'); b.className = 'tab'; b.dataset.view = 'lobbyists'; b.textContent = '⌕   Lobbyist search';
    nav.insertBefore(b, nav.querySelector('.tabs-helper') || null);
  }
  const center = document.querySelector('.center-panel');
  if (center && !document.getElementById('lobbyists-view')) { const d = document.createElement('div'); d.id = 'lobbyists-view'; d.hidden = true; center.append(d); }
})();
