/* Planner alerts - shows an alert the Firebase timer sent, even when the planner is closed (card 148).
   Operator 2026-12-09: "any alerts, i want them to all work on iphone". No page caching here: this file only
   handles alerts, so it can never serve you an old copy of the planner. */
/* Only Chrome may be sent an alert and show nothing. Safari and the iPhone cancel alerts altogether after a few of those. */
var CHROME = /Chrome\//.test(self.navigator.userAgent);
function planners() {
  var home = new URL(self.registration.scope).pathname;
  return self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (l) {
    return l.filter(function (c) { var p = new URL(c.url).pathname; return p === home || p === home + 'index.html'; });   /* not the board, not the test copy */
  });
}
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener('push', function (e) {
  var d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { title: 'Planner', body: e.data ? e.data.text() : '' }; }
  e.waitUntil(Promise.all([planners(), self.registration.getNotifications({ tag: d.tag || '-' })]).then(function (r) {
    /* the planner is on screen and rings this one by itself */
    if (CHROME && d.own && r[0].some(function (c) { return c.visibilityState === 'visible'; })) return;
    var same = r[1].some(function (n) { return n.data && n.data.key === d.key; });      /* the open planner already showed it */
    return self.registration.showNotification(d.title || 'Planner', {
      body: d.body || '', tag: d.tag || undefined, renotify: !!d.tag && !same, silent: !!d.quiet,
      icon: 'icon-180.png', badge: 'icon-180.png', data: { key: d.key }
    });
  }));
});
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  e.waitUntil(planners().then(function (l) { return l[0] ? l[0].focus() : self.clients.openWindow(self.registration.scope); }));
});
