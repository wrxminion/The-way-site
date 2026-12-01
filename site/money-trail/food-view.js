// D308 (Dec 2026): the Food tracker tab (?view=food): what a basket of groceries, a few treats, and dog and cat food cost,
// and what official recall and testing records say about their safety. Data: food.js (window.TW_FOOD), built by
// tools/money-trail/build_food.py. Loaded after local-view.js and before app.js. This tracker adds no dots to the Money web:
// prices and recalls are not payments between the names on the web.
(function () {
  'use strict';
  if (!window.TW_FOOD) return;
  const nav = document.querySelector('nav.tabs');
  if (nav && !nav.querySelector('[data-view="food"]')) {
    const b = document.createElement('button'); b.className = 'tab'; b.dataset.view = 'food'; b.textContent = '◍   Food tracker';
    nav.insertBefore(b, nav.querySelector('.tabs-helper') || null);
  }
  const center = document.querySelector('.center-panel');
  if (center && !document.getElementById('food-view')) { const d = document.createElement('div'); d.id = 'food-view'; d.hidden = true; center.append(d); }
})();
