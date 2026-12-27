/* DSS 360 loader. Lives in the APK and is never replaced by a screen update, so it can always fetch a repaired version.
   1. starts the newest good screens kept on the phone, or the ones built into the APK
   2. asks the server for newer screens, keeps them, and uses them at the next start (or after 2 minutes in the background)
   3. shows an "Update" bar when a new APK is needed
   It only writes keys that start with "dssu." and never touches the app's own data ("dss."): visits, drafts, login. */
(function () {
'use strict';
var CFG = window.DSS_CONFIG || {};
var NATIVE = Number(CFG.NATIVE) || 0, BUILTIN = Number(CFG.BUILD) || 0;
var running = BUILTIN, busy = false, lastCheck = 0, hiddenAt = 0, later = false;
var ROOM = 4000000;                       // characters; the phone allows about 5 million, the rest stays free for visits

function get(k) { try { return JSON.parse(localStorage.getItem('dssu.' + k)); } catch (e) { return null; } }
function set(k, v) { try { localStorage.setItem('dssu.' + k, JSON.stringify(v)); return true; } catch (e) { return false; } }
function del(k) { try { localStorage.removeItem('dssu.' + k); } catch (e) { /* ignore */ } }
function bad() { var b = get('bad'); return Array.isArray(b) ? b : []; }
function used() { var n = 0; for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); n += k.length + (localStorage.getItem(k) || '').length; } return n; }
function good(p) { return !!(p && p.js && p.css && p.b > BUILTIN && (p.min || 0) <= NATIVE && bad().indexOf(p.b) < 0); }

/* ---------------------------------------------------------------- start */
function reject(b) {
  set('bad', bad().concat([b]).slice(-10));
  ['cur', 'prev'].forEach(function (k) { var p = get(k); if (p && p.b === b) del(k); });
  del('trying');
}
function startBuiltin() {
  var s = document.createElement('script'); s.src = 'app.js?v=430'; document.body.appendChild(s);
}
function start() {
  var t = get('trying');
  if (t) reject(t);                        // it froze or crashed while starting last time
  var p = get('cur');
  if (!good(p)) p = get('prev');
  if (!good(p)) return startBuiltin();
  if (!set('trying', p.b)) return startBuiltin();
  running = p.b; CFG.VERSION = p.v;
  var link = document.getElementById('css'), st = document.createElement('style');
  st.textContent = p.css; document.head.appendChild(st); if (link) link.remove();
  var s = document.createElement('script'); s.textContent = p.js; document.body.appendChild(s);   // runs at once
  if (window.DSS_OK === 1 && document.getElementById('app').children.length) { del('trying'); return; }
  reject(p.b); location.reload();
}

/* --------------------------------------------------------------- update */
function sha(text) {
  if (!window.crypto || !crypto.subtle || typeof TextEncoder === 'undefined') return Promise.resolve('');
  return crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)).then(function (d) {
    return Array.prototype.map.call(new Uint8Array(d), function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
  });
}
function keep(u) {
  return sha(u.js + '\n' + u.css).then(function (h) {
    if (h && h !== u.sha) return;          // damaged download: try again at the next check
    var p = { b: u.b, v: u.v, min: 0, js: u.js, css: u.css }, old = get('cur'), size = JSON.stringify(p).length;
    if (old && good(old)) { if (used() + size < ROOM) set('prev', old); } else del('cur');
    if (used() + size - (old ? JSON.stringify(old).length : 0) >= ROOM) { del('prev'); if (used() + size >= ROOM) return; }
    set('cur', p);
  });
}
function check() {
  if (busy || !CFG.API_URL || !window.fetch) return;
  busy = true; lastCheck = Date.now();
  var cur = get('cur'), have = Math.max.apply(null, [running, BUILTIN, good(cur) ? cur.b : 0].concat(bad()));
  var timer, timeout = new Promise(function (_, no) { timer = setTimeout(function () { no(new Error('timeout')); }, 90000); });
  var ask = fetch(CFG.API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, redirect: 'follow',
    body: JSON.stringify({ action: 'app_update', kind: 'web', have: have }) }).then(function (r) { return r.json(); });
  Promise.race([ask, timeout]).then(function (r) {
    if (!r || !r.ok) return;
    var u = r.update;
    if (u && u.kind === 'web' && u.js && u.css && u.b > have) return keep(u);
  }).catch(function () { lastCheck = 0; }).then(function () { clearTimeout(timer); busy = false; });
}
/* registered before the app's own listener, so a waiting update is applied before the app starts sending anything */
document.addEventListener('visibilitychange', function (ev) {
  if (document.visibilityState === 'hidden') { hiddenAt = Date.now(); return; }
  var away = hiddenAt ? Date.now() - hiddenAt : 0, p = get('cur');
  if (away > 120000 && good(p) && p.b > running) { ev.stopImmediatePropagation(); location.reload(); return; }
  if (Date.now() - lastCheck > 30 * 60000) check();
});
window.addEventListener('online', function () { if (!lastCheck) check(); });

start();
setTimeout(check, 2500);
})();
