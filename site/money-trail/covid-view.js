// D319 (Dec 2026): the COVID and flu tracker tab (?view=covid): COVID, flu and RSV in U.S. hospitals, labs, emergency rooms,
// sewers and death records each week, which COVID variants are spreading, who has had this season's shots, and the vaccine
// rules and money decisions behind them. Data: covid.js (window.TW_COVID), built by tools/money-trail/build_covid.py.
// Loaded after food-view.js and before app.js. This tracker adds no dots to the Money web.
(function () {
  'use strict';
  if (!window.TW_COVID) return;
  const nav = document.querySelector('nav.tabs');
  if (nav && !nav.querySelector('[data-view="covid"]')) {
    const b = document.createElement('button'); b.className = 'tab'; b.dataset.view = 'covid'; b.textContent = '✳   COVID and flu';
    nav.insertBefore(b, nav.querySelector('.tabs-helper') || null);
  }
  const center = document.querySelector('.center-panel');
  if (center && !document.getElementById('covid-view')) { const d = document.createElement('div'); d.id = 'covid-view'; d.hidden = true; center.append(d); }
})();
