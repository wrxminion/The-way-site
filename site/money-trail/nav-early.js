// D330 (Dec 2026): runs first, before the Money data loads. It keeps old links working after the Money page was regrouped.
// 1. Six broad topics moved out of Money into the Timeline section (/timeline/<topic>/). An old Money link such as
//    /money-trail/?view=food#food-eggs goes to its new home with the same address details and the same #anchor.
// 2. On a topic page, a link to a Money view (for example ?view=network&hub=...) goes back to the Money page.
// 3. New names in the address work too: ?view=transactions (the old Timeline list), ?view=web (the Money web).
// It remembers the view asked for (window.TW_NAV_START), because the Money page rewrites the address while it loads.
(function () {
  'use strict';
  var TOPICS = { wars: 'war', israel: 'israel', promises: 'promises', covid: 'covid', healthcare: 'health-care', food: 'food' };
  var ALIAS = { transactions: 'timeline', web: 'network', lobbyist: 'lobbyists', investments: 'stocks', other: 'orgs' };
  var me = document.currentScript, topic = me && me.getAttribute('data-topic') || '';
  var q = new URLSearchParams(location.search), view = q.get('view') || '';
  if (ALIAS[view]) { view = ALIAS[view]; q.set('view', view); }
  var hash = location.hash || '';
  // On a topic page with no view in the address, the page's own topic is the view.
  if (topic && !view) { view = topic; q.set('view', view); }
  if (TOPICS[view] && view !== topic) { q.delete('view'); var s = q.toString(); location.replace('/timeline/' + TOPICS[view] + '/' + (s ? '?' + s + '&' : '?') + 'view=' + view + hash); return; }
  if (topic && view && view !== topic) { location.replace('/money-trail/?' + q.toString() + hash); return; }
  window.TW_NAV_START = { view: view, topic: topic };
  if (q.toString() !== location.search.replace(/^\?/, '')) { try { history.replaceState(history.state, '', location.pathname + '?' + q.toString() + hash); } catch (e) { /* old browser: the address stays as it was */ } }
})();
