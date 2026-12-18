// D314 (Dec 2026): the Health care tracker tab (?view=healthcare): Medicare for All and other universal health care bills,
// who signs on, what the cost studies say on each side, and the health industry money around them. Data: healthcare.js
// (window.TW_HEALTH), built by tools/money-trail/build_healthcare.py. Loaded after food-view.js and before app.js.
(function () {
  'use strict';
  if (!window.TW_HEALTH) return;
  const nav = document.querySelector('nav.tabs');
  if (nav && !nav.querySelector('[data-view="healthcare"]')) {
    const b = document.createElement('button'); b.className = 'tab'; b.dataset.view = 'healthcare'; b.textContent = '✚   Health care';
    nav.insertBefore(b, nav.querySelector('.tabs-helper') || null);
  }
  const center = document.querySelector('.center-panel');
  if (center && !document.getElementById('healthcare-view')) { const d = document.createElement('div'); d.id = 'healthcare-view'; d.hidden = true; center.append(d); }
})();
