/* Planner alerts - shows an alert the Firebase timer sent, even when the planner is closed (cards 148, 195).
   Operator 2026-12-09: "any alerts, i want them to all work on iphone". 2026-12-29: "If the iPhone is turned on, then it only
   goes to the iPhone ... keep alarming until I press snooze or got it."
   No page caching here: this file only handles alerts, so it can never serve you an old copy of the planner. */
/* Only Chrome may be sent an alert and show nothing. Safari and the iPhone cancel alerts altogether after a few of those. */
var UA = self.navigator.userAgent, CHROME = /Chrome\//.test(UA), IPHONE = /iPhone|iPod/.test(UA);
var ALARM = 'https://us-central1-ultimate-planner-9a61d.cloudfunctions.net/alarm';
function planners() {
  var home = new URL(self.registration.scope).pathname;
  return self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (l) {
    return l.filter(function (c) { var p = new URL(c.url).pathname; return p === home || p === home + 'index.html'; });   /* not the board, not the test copy */
  });
}
function quiet() {}
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener('push', function (e) {
  var d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { title: 'Planner', body: e.data ? e.data.text() : '' }; }
  var shown = Promise.all([planners().then(undefined, function () { return []; }), self.registration.getNotifications().then(undefined, function () { return []; })]).then(function (r) {
    r[0].forEach(function (c) { try { c.postMessage({ plannerAlarm: d.keys || [d.key] }); } catch (x) {} });      /* an open planner looks at once */
    /* the planner is on screen and rings this one by itself */
    if (CHROME && d.own && r[0].some(function (c) { return c.visibilityState === 'visible'; })) return;
    var same = !d.ring && r[1].some(function (n) { return n.data && n.data.key === d.key; });      /* the open planner already showed it */
    return self.registration.showNotification(d.title || 'Planner', {
      body: d.body || '', tag: d.tag || undefined, renotify: !!d.tag && !same, silent: !!d.quiet, requireInteraction: !!d.ring && !IPHONE,
      icon: 'icon-180.png', badge: 'icon-180.png', data: { key: d.key, keys: d.keys || [d.key] }
    }).then(function () {
      /* an iPhone puts every round under the last one: take the older ones of the same alarms away (it refuses for their first 30 s) */
      r[1].forEach(function (n) { var k = (n.data && (n.data.keys || [n.data.key])) || []; if (k.some(function (x) { return (d.keys || [d.key]).indexOf(x) >= 0; }) && (IPHONE || n.tag !== d.tag)) n.close(); });
    });
  });
  /* "I got it": without this the iPhone counts as off and the computer rings */
  var hear = d.hear ? fetch(ALARM, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ op: 'heard', pass: d.hear }) }).then(quiet, function () {
    return new Promise(function (r) { setTimeout(r, 1500); }).then(function () { return fetch(ALARM, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ op: 'heard', pass: d.hear }) }); }).then(quiet, quiet);
  }) : 0;
  e.waitUntil(Promise.all([shown, hear]));
});
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  e.waitUntil(planners().then(function (l) { return l[0] ? l[0].focus() : self.clients.openWindow(self.registration.scope); }));
});
