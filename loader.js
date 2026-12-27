/* DSS 360 loader for the iPhone site. Same job as the Android loader, but updates are kept in IndexedDB:
   iPhones give localStorage only about 5 MB, and the app's own data can fill that.
   The badge at the top says when an update is ready or why it failed. */
(function () {
'use strict';
var CFG = window.DSS_CONFIG || {}, BUILTIN = Number(CFG.BUILD) || 0;
var S = { cur: null, prev: null, bad: [], trying: 0 }, db = null;
var running = BUILTIN, busy = false, lastCheck = 0, hiddenAt = 0;

/* ------------------------------------------------------------- storage */
function limit(p, ms, what) {
  return new Promise(function (ok, no) { var t = setTimeout(function () { no(new Error(what)); }, ms); p.then(function (v) { clearTimeout(t); ok(v); }, function (e) { clearTimeout(t); no(e); }); });
}
function openDb() {
  return new Promise(function (ok, no) {
    var r = indexedDB.open('dss-update', 1);
    r.onupgradeneeded = function () { r.result.createObjectStore('s'); };
    r.onsuccess = function () { ok(r.result); };
    r.onerror = r.onblocked = function () { no(r.error || new Error('storage blocked')); };
  });
}
function read() {
  return new Promise(function (ok, no) {
    var q = db.transaction('s').objectStore('s').get('state');
    q.onsuccess = function () { ok(q.result); }; q.onerror = function () { no(q.error); };
  });
}
function write(next) {                     // S changes only after the phone has really saved it
  return new Promise(function (ok, no) {
    if (!db) return no(new Error('no storage'));
    var t = db.transaction('s', 'readwrite'); t.objectStore('s').put(next, 'state');
    t.oncomplete = function () { S = next; ok(); }; t.onerror = t.onabort = function () { no(t.error || new Error('storage full')); };
  });
}
function copy(o) { return Object.assign({}, S, o); }
function good(p) { return !!(p && p.js && p.css && p.b > BUILTIN && S.bad.indexOf(p.b) < 0); }
function badge(t) { var e = document.querySelector('.vo'); if (e) e.textContent = 'VIEW ONLY' + (t ? ' · ' + t : ''); }

/* --------------------------------------------------------------- start */
function without(b) {
  return copy({ bad: S.bad.concat([b]).slice(-10), trying: 0, cur: S.cur && S.cur.b === b ? null : S.cur, prev: S.prev && S.prev.b === b ? null : S.prev });
}
function startBuiltin() { var s = document.createElement('script'); s.src = 'app.js?v=' + BUILTIN; document.body.appendChild(s); }
function run(p) {
  running = p.b; CFG.VERSION = p.v;
  var link = document.getElementById('css'), st = document.createElement('style');
  st.textContent = p.css; document.head.appendChild(st); if (link) link.remove();
  var s = document.createElement('script'); s.textContent = p.js; document.body.appendChild(s);
  if (window.DSS_OK === 1 && document.getElementById('app').children.length) return write(copy({ trying: 0 })).catch(function () {});
  return write(without(p.b)).then(function () { location.reload(); });
}
function start() {
  var pre = S.trying ? write(without(S.trying)) : Promise.resolve();   // it froze while starting last time
  return pre.then(function () {
    var p = good(S.cur) ? S.cur : good(S.prev) ? S.prev : null;
    if (!p) return startBuiltin();
    return write(copy({ trying: p.b })).then(function () { return run(p); });
  });
}

/* -------------------------------------------------------------- update */
function sha(text) {
  return crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)).then(function (d) {
    return Array.prototype.map.call(new Uint8Array(d), function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
  });
}
function ready() { if (good(S.cur) && S.cur.b > running) { badge('v' + S.cur.v + ' ready, close and reopen'); return true; } return false; }
function check() {
  if (busy || !CFG.API_URL) return;
  busy = true; lastCheck = Date.now();
  var have = Math.max.apply(null, [running, BUILTIN, good(S.cur) ? S.cur.b : 0].concat(S.bad)), step = 'no answer';
  limit(fetch(CFG.API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, redirect: 'follow',
    body: JSON.stringify({ action: 'app_update', kind: 'web', have: have }) }).then(function (r) { return r.json(); }), 90000, 'timeout').then(function (r) {
    var u = r && r.ok && r.update;
    if (!u || u.kind !== 'web' || !u.js || !u.css || !(u.b > have)) { if (!ready()) badge(''); return; }
    step = 'damaged download';
    return sha(u.js + '\n' + u.css).then(function (h) {
      if (h !== u.sha) throw new Error('checksum');
      step = 'could not save';
      return write(copy({ prev: good(S.cur) ? S.cur : good(S.prev) ? S.prev : null, cur: { b: u.b, v: u.v, js: u.js, css: u.css } }));
    }).then(ready);
  }).catch(function (e) { lastCheck = 0; if (navigator.onLine !== false) badge('update failed: ' + step + ' (' + String((e && (e.name || e.message)) || e).slice(0, 40) + ')'); })
    .then(function () { busy = false; });
}

/* registered before the app's own listener, so a waiting update is applied first */
document.addEventListener('visibilitychange', function (ev) {
  if (document.visibilityState === 'hidden') { hiddenAt = Date.now(); return; }
  if (hiddenAt && Date.now() - hiddenAt > 120000 && good(S.cur) && S.cur.b > running) { ev.stopImmediatePropagation(); location.reload(); return; }
  if (Date.now() - lastCheck > 30 * 60000) check();
});
window.addEventListener('online', function () { if (!lastCheck) check(); });

try { ['cur', 'prev', 'bad', 'trying'].forEach(function (k) { localStorage.removeItem('dssu.' + k); }); } catch (e) { /* first version of this loader kept them there */ }
limit(Promise.resolve().then(openDb).then(function (d) { db = d; return read(); }), 3000, 'storage slow').then(function (v) { if (v) S = Object.assign(S, v); })
  .catch(function () { db = null; })
  .then(start).catch(function () { if (!window.DSS_OK) startBuiltin(); })
  .then(function () { setTimeout(check, 2500); });
})();
