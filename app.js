(function () {
'use strict';

var CFG = window.DSS_CONFIG || {};
var TZ = 'Asia/Dhaka';
var $app = document.getElementById('app');
var $toast = document.getElementById('toast');

/* ------------------------------------------------------------- tiny helpers */
function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}
function uuid() {
  if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
    var r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16);
  });
}
var MEM = {}, STORE_OK = false;
try { localStorage.setItem('dss.t', '1'); STORE_OK = localStorage.getItem('dss.t') === '1'; localStorage.removeItem('dss.t'); } catch (e) { STORE_OK = false; }
function load(k, def) { try { var v = STORE_OK ? localStorage.getItem('dss.' + k) : MEM[k]; return v == null ? def : JSON.parse(v); } catch (e) { return def; } }
function save(k, v) { try { if (STORE_OK) localStorage.setItem('dss.' + k, JSON.stringify(v)); else MEM[k] = JSON.stringify(v); } catch (e) { /* storage full */ } }
function nowDhaka() {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(new Date()).replace(',', '');
}
function today() { return nowDhaka().slice(0, 10); }
function toast(msg) {
  $toast.textContent = msg; $toast.hidden = false;
  clearTimeout(toast.t); toast.t = setTimeout(function () { $toast.hidden = true; }, 3200);
}
function fmtKpi(v) {
  if (v == null || v === '') return '-';
  if (typeof v === 'number') return Math.abs(v) >= 1000 ? (v / 1000).toFixed(2) + ' K' : String(Math.round(v * 100) / 100);
  return String(v);
}

function fmtV(v, u) {
  if (v == null || v === '' || isNaN(Number(v))) return '-';
  v = Number(v);
  if (u === 'cnt') return String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  var a = Math.abs(v);
  if (a >= 1e7) return (v / 1e7).toFixed(2) + ' Cr';
  if (a >= 1e5) return (v / 1e5).toFixed(2) + ' L';
  if (a >= 1e3) return (v / 1e3).toFixed(1) + ' K';
  return String(Math.round(v * 100) / 100);
}
function fmtP(v) { return v == null || v === '' || isNaN(Number(v)) ? '-' : (Math.round(Number(v) * 10) / 10) + '%'; }
function tone(mtd) { return mtd == null ? 'na' : mtd >= 100 ? 'g' : mtd >= 80 ? 'a' : 'r'; }
function barHtml(c, pace) {
  var w = Math.max(0, Math.min(100, Number(c.pct) || 0));
  return '<div class="bar ' + tone(c.mtd) + '"><i style="width:' + w + '%"></i>' +
    (pace != null ? '<u style="left:' + Math.max(0, Math.min(100, pace)) + '%"></u>' : '') + '</div>';
}
function metricHtml(c, pace, opts) {
  opts = opts || {};
  var u = c.u || 'amt';
  var rows = [['Target', fmtV(c.tg, u)], ['Achievement', fmtV(c.ach, u)], ['Achievement %', fmtP(c.pct)], ['MTD %', fmtP(c.mtd)],
    ['Remaining', fmtV(c.rem, u)]];
  if (c.ld !== undefined && c.ld !== null) rows.push(['Last day', fmtV(c.ld, u)]);
  return '<div class="card mc ' + (opts.tap ? 'tap' : '') + '"' + (opts.tap ? ' data-act="kpi" data-k="' + esc(c.k) + '"' : '') + '>' +
    '<div class="mh"><b>' + esc(c.label || '') + '</b><span class="mp ' + tone(c.mtd) + '">' + fmtP(c.mtd) + '</span></div>' + barHtml(c, pace) +
    '<div class="mg">' + rows.map(function (r) { return '<div><small>' + r[0] + '</small><b>' + r[1] + '</b></div>'; }).join('') + '</div>' +
    (opts.tap ? '<div class="go2">RA-wise details ›</div>' : '') + '</div>';
}

/* ------------------------------------------------------------------- sha256 (for the PIN) */
function sha256(msg) {
  var K = [], H = [], n = 2, i, j;
  while (K.length < 64) {
    var pr = true;
    for (i = 2; i * i <= n; i++) if (n % i === 0) { pr = false; break; }
    if (pr) { K.push(Math.floor((Math.pow(n, 1 / 3) % 1) * 4294967296) | 0); if (H.length < 8) H.push(Math.floor((Math.sqrt(n) % 1) * 4294967296) | 0); }
    n++;
  }
  var bytes = [], u = unescape(encodeURIComponent(String(msg)));
  for (i = 0; i < u.length; i++) bytes.push(u.charCodeAt(i));
  var bl = bytes.length * 8;
  bytes.push(0x80);
  while (bytes.length % 64 !== 56) bytes.push(0);
  for (i = 7; i >= 0; i--) bytes.push(i >= 4 ? 0 : (bl >>> (i * 8)) & 255);
  function rr(x, c) { return (x >>> c) | (x << (32 - c)); }
  for (var o = 0; o < bytes.length; o += 64) {
    var w = [];
    for (i = 0; i < 16; i++) w[i] = (bytes[o + i * 4] << 24) | (bytes[o + i * 4 + 1] << 16) | (bytes[o + i * 4 + 2] << 8) | bytes[o + i * 4 + 3];
    for (i = 16; i < 64; i++) {
      var s0 = rr(w[i - 15], 7) ^ rr(w[i - 15], 18) ^ (w[i - 15] >>> 3), s1 = rr(w[i - 2], 17) ^ rr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
    }
    var a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
    for (i = 0; i < 64; i++) {
      var S1 = rr(e, 6) ^ rr(e, 11) ^ rr(e, 25), ch = (e & f) ^ (~e & g), t1 = (h + S1 + ch + K[i] + w[i]) | 0;
      var S0 = rr(a, 2) ^ rr(a, 13) ^ rr(a, 22), mj = (a & b) ^ (a & c) ^ (b & c), t2 = (S0 + mj) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    H = [(H[0] + a) | 0, (H[1] + b) | 0, (H[2] + c) | 0, (H[3] + d) | 0, (H[4] + e) | 0, (H[5] + f) | 0, (H[6] + g) | 0, (H[7] + h) | 0];
  }
  return H.map(function (x) { return ('00000000' + (x >>> 0).toString(16)).slice(-8); }).join('');
}
function pinHash(pin) { return sha256('pin|' + dev.deviceId + '|' + pin); }
function expectedHash() { return load('pinh', null) || (boot && boot.user && boot.user.pinHash) || ''; }

/* ------------------------------------------------------------------- state */
var dev = load('device', null);
if (!dev) { dev = { deviceId: 'd-' + uuid(), token: uuid() + uuid() }; save('device', dev); }
var profile = load('profile', null);
var boot = load('boot', null);
var queue = load('queue', []);
var failed = load('failed', []);
var drafts = load('drafts', {});
var dedraft = load('dedraft', {});
var ui = { locked: true, pin: '', pinErr: '', np: { step: 1, first: '', cur: '' }, htab: 'mtd', dssF: '', deDss: '', deRa: '', ffDss: '', ffSub: -1, deAbs: {}, rp: {},
  search: '', filter: 'all', otab: 'list', vtab: 'tasks', deMsg: '', deBusy: false, offline: false, gps: { busy: false, err: '' }, wait: '', lastBoot: 0, syncing: false };
var route = { n: 'boot' };
var pollTimer = null;

/* -------------------------------------------------------------------- api */
var VIEW_ONLY = true;
function api(action, body, ms) {
  if (VIEW_ONLY && (action === 'submit' || action === 'submit_dayend')) return Promise.reject({ server: 'View only: nothing is sent from this page.' });
  if (!CFG.API_URL || CFG.API_URL.indexOf('__API_URL__') >= 0) return Promise.reject({ fatal: 'App is not configured (no server address).' });
  var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  var timer;
  var timeout = new Promise(function (resolve, reject) {
    timer = setTimeout(function () { if (ctl) ctl.abort(); reject({ offline: true }); }, ms || 30000);
  });
  var payload = Object.assign({ action: action, deviceId: dev.deviceId, token: dev.token }, body || {});
  var req = fetch(CFG.API_URL, {
    method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(payload),
    signal: ctl ? ctl.signal : undefined, redirect: 'follow'
  }).then(function (r) { return r.json(); })
    .then(function (j) { if (!j || j.ok === false) throw { server: (j && j.error) || 'Server error' }; return j; });
  return Promise.race([req, timeout]).then(function (v) { clearTimeout(timer); return v; }, function (e) {
    clearTimeout(timer);
    if (e && (e.server || e.fatal || e.offline)) throw e;
    throw { offline: true };
  });
}

/* ------------------------------------------------------------------ router */
function nav(r, replace) {
  route = r;
  try { (replace ? history.replaceState : history.pushState).call(history, { r: r }, ''); } catch (e) { /* ignore */ }
  render(); window.scrollTo(0, 0);
}
window.addEventListener('popstate', function (ev) {
  route = (ev.state && ev.state.r) || { n: boot && boot.status === 'Approved' ? 'home' : route.n };
  render();
});

/* ------------------------------------------------------------ data helpers */
function agents() { return (boot && boot.agents) || []; }
function agentBy(w) { var a = agents(); for (var i = 0; i < a.length; i++) if (a[i].w === w) return a[i]; return null; }
function visitedToday() {
  var set = {}, d = today();
  ((boot && boot.history) || []).forEach(function (h) { if (String(h.t).slice(0, 10) === d) set[h.w] = 1; });
  queue.concat(failed).forEach(function (q) { if (String(q.clientTime).slice(0, 10) === d) set[q.agent] = 1; });
  return set;
}
function visitedEver() {
  var set = {};
  ((boot && boot.history) || []).forEach(function (h) { set[h.w] = 1; });
  queue.concat(failed).forEach(function (q) { set[q.agent] = 1; });
  return set;
}
function newUnvisited() {
  var ve = visitedEver();
  return agents().filter(function (a) { return a.nw && a.active && !a.lv && !ve[a.w]; });
}
function liveOf(w) { return (boot && boot.live && boot.live[w]) || null; }
function deToday() { return (boot && boot.dayEnd && boot.dayEnd.date) || today(); }
function deDraft() {
  var d = deToday(), k = 'd' + d;
  if (!dedraft[k]) { dedraft = { }; dedraft[k] = {}; }
  return dedraft[k];
}
function deVal(ra, key) {
  var dr = deDraft();
  if (dr[ra] && dr[ra][key] !== undefined) return dr[ra][key];
  var t = boot && boot.dayEnd && boot.dayEnd.today && boot.dayEnd.today[ra];
  return t && t[key] !== undefined ? t[key] : '';
}
function draftKey(w) { return w + '|' + today(); }
function draft(w) { var k = draftKey(w); if (!drafts[k]) drafts[k] = { status: '', gps: null, answers: {} }; return drafts[k]; }
function saveDrafts() {
  var d = today(), keep = {};
  Object.keys(drafts).forEach(function (k) { if (k.split('|')[1] === d) keep[k] = drafts[k]; });
  drafts = keep; save('drafts', drafts);
}
function visibleQ(q, ans) {
  if (!q.showIf) return true;
  return q.showIf.split(';').every(function (c) {
    c = c.trim(); if (!c) return true;
    var m = c.match(/^([^=!]+)(!?=)(.*)$/); if (!m) return true;
    var have = ans[m[1].trim()];
    var parts = String(have == null ? '' : Array.isArray(have) ? have.join(',') : have).split(',').map(function (s) { return s.trim(); });
    var hit = parts.indexOf(m[3].trim()) >= 0;
    return m[2] === '=' ? hit : !hit;
  });
}
function answered(v) { return Array.isArray(v) ? v.length > 0 : String(v == null ? '' : v).trim() !== ''; }
function sections() {
  var out = [], seen = {};
  ((boot && boot.questions) || []).forEach(function (q) {
    var s = q.sec || 'Questions';
    if (!seen[s]) { seen[s] = { name: s, qs: [] }; out.push(seen[s]); }
    seen[s].qs.push(q);
  });
  return out;
}
function sectionState(sec, d) {
  var vis = sec.qs.filter(function (q) { return visibleQ(q, d.answers); });
  var req = vis.filter(function (q) { return q.req; });
  var missing = req.filter(function (q) { return !answered(d.answers[q.id]); }).length;
  var any = vis.some(function (q) { return answered(d.answers[q.id]); });
  return { complete: missing === 0 && (any || req.length === 0 && vis.length >= 0 && d.touched && d.touched[sec.name]), missing: missing, any: any, total: vis.length };
}
var STATUS_LABEL = { Open: 'আউটলেট খোলা আছে', Closed: 'আউটলেট বন্ধ আছে', NotFound: 'খুঁজে পাওয়া যায়নি' };

/* ------------------------------------------------------------ sync & boot */
function refreshBoot(quiet, ms) {
  return api('bootstrap', null, ms).then(function (b) {
    ui.offline = false; ui.lastBoot = Date.now(); ui.bootAt = ui.lastBoot; save('bootat', ui.bootAt);
    if (b.status === 'Approved') {
      boot = b; save('boot', b);
      if (b.user && b.user.pinHash) save('pinh', b.user.pinHash);
      else if (b.user && !b.user.pinSet) {
        save('pinh', null);
        if (['boot', 'newpin', 'register', 'wait'].indexOf(route.n) < 0) { ui.np = { step: 1, first: '', cur: '' }; setTimeout(function () { nav({ n: 'newpin' }, true); }, 0); }
      }
      return b;
    }
    if (b.status === 'Unregistered') { profile = null; save('profile', null); boot = null; save('boot', null); }
    else { boot = { status: b.status, agents: [], questions: [], history: [] }; save('boot', boot); }
    return b;
  }).catch(function (e) {
    if (e && e.offline && boot && boot.status === 'Approved') { ui.offline = true; return boot; }
    throw e;
  });
}

function syncQueue() {
  if (ui.syncing || !queue.length) return Promise.resolve();
  ui.syncing = true;
  var step = function () {
    if (!queue.length) return Promise.resolve();
    var item = queue[0];
    return api('submit', { visit: item }).then(function () {
      queue.shift(); save('queue', queue); return step();
    }).catch(function (e) {
      if (e && e.offline) throw e;
      var msg = (e && e.server) || 'Error';
      if (/NOT_APPROVED|NOT_REGISTERED/.test(msg)) throw { access: true };
      queue.shift(); item.reason = msg; failed.push(item); save('queue', queue); save('failed', failed);
      return step();
    });
  };
  return step().then(function () { ui.syncing = false; return refreshBoot().catch(function () {}); })
    .catch(function (e) {
      ui.syncing = false;
      if (e && e.access) return refreshBoot().then(function () { start(true); }).catch(function () {});
    }).then(function () { if (route.n === 'home' || route.n === 'outlets') render(); });
}

function start(soft) {
  clearInterval(pollTimer);
  if (!profile) { nav({ n: 'register' }, true); return; }
  if (ui.locked && !soft && boot && boot.status === 'Approved' && expectedHash()) { route = { n: 'pin' }; render(); refreshBoot().catch(function () {}); return; }
  if (!soft) { route = { n: 'boot' }; render(); }
  var fresh = !ui.offline && Date.now() - ui.lastBoot < 60000 && boot && boot.status === 'Approved';
  (fresh ? Promise.resolve(boot) : refreshBoot(false, 12000)).then(function (b) {
    if (!b || b.status === 'Unregistered') return nav({ n: 'register' }, true);
    if (b.status === 'Approved') {
      if (!b.user || !b.user.pinSet || !expectedHash()) { ui.np = { step: 1, first: '', cur: '' }; ui.pinErr = ''; return nav({ n: 'newpin' }, true); }
      if (ui.locked) { ui.pin = ''; ui.pinErr = ''; return nav({ n: 'pin' }, true); }
      var keep = ['visit', 'task', 'kpi', 'svc', 'svclist', 'outlets', 'dayend'];
      if (b.user && b.user.om && ui.vtab === 'tasks') ui.vtab = 'live';
      nav({ n: keep.indexOf(route.n) >= 0 ? route.n : 'home', w: route.w, task: route.task, k: route.k, d: route.d, ra: route.ra, m: route.m }, true); if (!ui.locked) locGate(); syncQueue(); if (ui.offline) { retryN = 0; retryBoot(); } return;
    }
    ui.wait = b.status; nav({ n: 'wait' }, true);
    if (b.status === 'Pending') pollTimer = setInterval(function () { start(true); }, 15000);
  }).catch(function (e) {
    if (e && e.fatal) { ui.wait = e.fatal; return nav({ n: 'fatal' }, true); }
    nav({ n: 'noNet' }, true);
  });
}

/* -------------------------------------------------------------------- GPS */
/* Location helpers (native): permission + the phone's GPS switch. "Turn on location" uses Google's one-tap pop-up when the phone has it. */
function locEnsure() {
  var cap = nativeCap();
  if (!cap) return Promise.resolve({ ok: true });
  var G = plug(cap, 'Geolocation'), L = plug(cap, 'LocationEnable');
  return G.checkPermissions().then(function (p) { return p.location === 'granted' ? p : G.requestPermissions({ permissions: ['location'] }); })
    .then(function (p) {
      if (p.location !== 'granted') return { ok: false, why: 'perm' };
      return L.enable().then(function (r) { return r && r.on ? { ok: true } : { ok: false, why: 'off', unavailable: !!(r && r.unavailable) }; });
    }).catch(function (e) {
      if (/implemented|not available|undefined/i.test(errText(e))) return { ok: true };   // old build without the helper: let the normal GPS call decide
      return { ok: false, why: 'off', err: errText(e) };
    });
}
function locStatus() {
  var cap = nativeCap();
  if (!cap) return Promise.resolve(true);
  return Promise.all([plug(cap, 'Geolocation').checkPermissions(), plug(cap, 'LocationEnable').status()])
    .then(function (a) { return a[0].location === 'granted' && !!a[1].on; }).catch(function () { return true; });
}
var APP_ROUTES = ['home', 'outlets', 'dayend', 'follow', 'team', 'kpi', 'svc', 'svclist', 'visit', 'task'];
function locGate() {            // the app needs GPS on: check after login and every time it comes back to the front
  locStatus().then(function (ok) {
    var was = !!ui.needLoc; ui.needLoc = !ok;
    if (was !== ui.needLoc && APP_ROUTES.indexOf(route.n) >= 0) render();
  });
}
function withTimeout(p, ms, msg) {
  return new Promise(function (res, rej) { var t = setTimeout(function () { rej(new Error(msg)); }, ms); p.then(function (v) { clearTimeout(t); res(v); }, function (e) { clearTimeout(t); rej(e); }); });
}
function getPos() {
  var cap = nativeCap();
  if (cap) {
    var G = plug(cap, 'Geolocation');
    return locEnsure().then(function (r) {
      if (!r.ok) {
        var e = new Error(r.why === 'perm' ? 'Location permission is off. Allow Location for this app.' : 'Location (GPS) is off. Turn it on, then try again.');
        e.loc = r.why; throw e;
      }
      return withTimeout(G.getCurrentPosition({ enableHighAccuracy: true, timeout: 25000, maximumAge: 0 }), 30000, 'Could not get your location. Go outside and try again.');
    }).then(function (p) { return { lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy, t: Date.now() }; });
  }
  return new Promise(function (res, rej) {
    if (!navigator.geolocation) return rej(new Error('This phone has no GPS.'));
    navigator.geolocation.getCurrentPosition(function (p) {
      res({ lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy, t: Date.now() });
    }, function (e) { rej(new Error(e.code === 1 ? 'Location permission is off. Turn it on in phone Settings.' : 'Could not get location. Go outside and try again.')); },
    { enableHighAccuracy: true, timeout: 25000, maximumAge: 0 });
  });
}
function bestPos() { // up to 3 readings, keep the most accurate
  var best = null, n = 0;
  function one() {
    n++;
    return getPos().then(function (p) {
      if (!best || p.acc < best.acc) best = p;
      if (best.acc <= 25 || n >= 3) return best;
      return one();
    }).catch(function (e) { if (best) return best; throw e; });
  }
  return one();
}

/* ------------------------------------------------------------------ views */
function hdr(title, back, right) {
  return '<div class="hdr">' + (back ? '<button class="icon" data-act="back" aria-label="Back">‹</button>' : '<span class="sp"></span>') +
    '<h1>' + esc(title) + '</h1>' + (right || '<span class="sp"></span>') + '</div>';
}
function navbar(on) {
  function b(t, ic, l) { return '<button class="' + (on === t ? 'on' : '') + '" data-act="tab" data-t="' + t + '"><span class="ic">' + ic + '</span>' + l + '</button>'; }
  return '<div class="nav">' + b('home', '▦', 'Home') + b('outlets', '🏪', 'Outlets') + b('dayend', '📝', 'Day End') + (ffOn() ? b('follow', '📣', 'Follow Up') : '') + (isMulti() ? b('team', '👥', 'Team') : '') + '</div>';
}
function fmtT(ts) { if (!ts) return ''; var d = new Date(ts), h = d.getHours(), m = d.getMinutes(); return (h % 12 || 12) + ':' + (m < 10 ? '0' : '') + m + ' ' + (h < 12 ? 'AM' : 'PM'); }
function tillStr(s) {                                   // "2026-12-19 18:20" -> "6 PM" (rounded down to the hour; adds the day when it is not today)
  var m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{1,2}):(\d{2})/.exec(String(s || '')); if (!m) return '';
  var h = +m[4], out = (h % 12 || 12) + ' ' + (h < 12 ? 'AM' : 'PM'), n = new Date(), t = new Date(Date.now() + (n.getTimezoneOffset() + 360) * 60000);
  var today = t.getFullYear() + '-' + ('0' + (t.getMonth() + 1)).slice(-2) + '-' + ('0' + t.getDate()).slice(-2);
  if (m[1] + '-' + m[2] + '-' + m[3] !== today) out += ', ' + (+m[3]) + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][+m[2] - 1];
  return out;
}
function distM(la1, lo1, la2, lo2) {
  var R = 6371000, r = Math.PI / 180, dLa = (la2 - la1) * r, dLo = (lo2 - lo1) * r;
  var x = Math.sin(dLa / 2) * Math.sin(dLa / 2) + Math.cos(la1 * r) * Math.cos(la2 * r) * Math.sin(dLo / 2) * Math.sin(dLo / 2);
  return Math.round(2 * R * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x)));
}
function awayLimit() { return (boot && boot.config && Number(boot.config.validDistance)) || 30; }
function awayPending(g) { return !!(g && g.far > awayLimit() && !g.awayOk); }
function offlineBanner() {
  var at = ui.bootAt || load('bootat', 0);
  if (ui.offline) return '<div class="banner">Offline. Showing saved data' + (at ? ' from ' + esc(fmtT(at)) : '') + '.</div>';
  var upd = tillStr((boot && boot.config && boot.config.liveAsOf) || '');
  var parts = (upd ? 'Updated: Till ' + upd : '') + (upd && at ? ' · ' : '') + (at ? 'Refreshed: ' + fmtT(at) : '');
  return parts ? '<div class="hint center" style="padding:4px 0 0">' + esc(parts) + '</div>' : '';
}
var retryN = 0, retryT = null;
function retryBoot() {
  clearTimeout(retryT);
  if (!ui.offline || retryN >= 8) return;
  retryT = setTimeout(function () {
    retryN++;
    refreshBoot(false, 30000).then(function () { if (!ui.offline && ['home', 'outlets', 'dayend', 'follow', 'team', 'kpi', 'svc', 'svclist'].indexOf(route.n) >= 0) rerender(); else retryBoot(); }).catch(function () { retryBoot(); });
  }, 20000);
}
function catPill(c) { return c ? '<span class="pill ' + esc(c) + '">' + esc(c) + '</span>' : ''; }
function agentPills(a) {
  return catPill(a.cat) + (a.flag ? '<span class="pill flag">Flag!</span>' : '');
}

function vBoot() { return '<div class="pad center"><div class="spin"></div><div class="hint">Loading…</div></div>'; }
function vFatal() { return hdr('DSS 360°') + '<div class="pad center"><div class="big">⚠️</div><p>' + esc(ui.wait) + '</p></div>'; }
function vNoNet() {
  return hdr('DSS 360°') + '<div class="pad center"><div class="big">📡</div><p><b>No internet</b></p>' +
    '<p class="hint">Connect to the internet to open the app for the first time.</p><button class="btn small" data-act="retry">Try again</button></div>';
}

/* ------------------------------------------------------------ PIN screens */
function kpad(entry, title, sub, err) {
  var dots = '';
  for (var i = 0; i < 4; i++) dots += '<i class="' + (i < entry.length ? 'on' : '') + '"></i>';
  var keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'];
  return '<div class="pad center pinp"><div class="big">🔒</div><h2>' + esc(title) + '</h2><p class="hint">' + esc(sub || '') + '</p>' +
    '<div class="dots">' + dots + '</div><div class="err">' + esc(err || '') + '</div><div class="kp">' +
    keys.map(function (k) { return k === '' ? '<span></span>' : '<button data-act="' + (k === '⌫' ? 'pkdel' : 'pk') + '" data-d="' + k + '">' + k + '</button>'; }).join('') + '</div></div>';
}
function vPin() {
  if (load('pintries', 0) >= 5) {
    return hdr('Locked') + '<div class="pad center"><div class="big">⛔</div><h2>Too many wrong PINs</h2><p class="hint">Ask your admin to reset your PIN, then tap the button below.</p>' +
      '<button class="btn small" data-act="pincheck">Check again</button></div>';
  }
  return kpad(ui.pin, 'Enter your PIN', (profile && profile.name) ? profile.name : '', ui.pinErr) + '<p class="hint" style="text-align:center">v' + esc(CFG.VERSION) + '</p>';
}
function vLocGate() {
  return hdr('Location is off') + '<div class="pad center"><div class="big">📍</div><h2>Turn on location (GPS)</h2>' +
    '<p class="hint">This app needs your location to work. Turn it on to continue.<br>লোকেশন (GPS) চালু করুন।</p>' +
    (ui.locMsg ? '<div class="err">' + esc(ui.locMsg) + '</div>' : '') +
    '<button class="btn" data-act="locon">Turn on location</button>' +
    '<button class="btn ghost small" data-act="' + (ui.locWhy === 'perm' ? 'locappset' : 'locsettings') + '">' + (ui.locWhy === 'perm' ? 'Open app settings' : 'Open location settings') + '</button></div>';
}
function vNewPin() {
  var np = ui.np;
  return kpad(np.cur, np.step === 1 ? 'Create your PIN' : 'Confirm your PIN',
    np.step === 1 ? 'Choose 4 digits. You will need it every time the app is opened.' : 'Type the same 4 digits again.', ui.pinErr);
}

/* ------------------------------------------------------------ names, scope */
function raNames() {
  var m = {}; (((boot && boot.dayEnd) || {}).ras || []).forEach(function (r) { m[r.w] = r.name || ''; }); return m;
}
function dssName(id) { return (boot && boot.names && boot.names.dss && boot.names.dss[id]) || id; }
function isMulti() { var u = (boot && boot.user) || {}; return !!(u.om || String(u.dssId || '').toUpperCase() === 'ALL'); }
function uniq(list, f) { var s = {}; list.forEach(function (x) { s[f(x)] = 1; }); return Object.keys(s).filter(function (k) { return k; }); }

/* ------------------------------------------------------------ market service (LIVE) */
var STRIKE = 5000;
function reqServed(L) {
  var q = L.req; if (!q || !q[1]) return false;
  var act = q[0] === 'Lifting' ? (L.lift || 0) : (L.ref || 0);
  var wrong = (q[0] === 'Lifting' && (L.ref || 0) > 0) || (q[0] === 'Refund' && (L.lift || 0) > 0);
  return !wrong && act / q[1] >= 0.7;
}
function remaining(L) { return !!(L && (L.g || L.so)); }
function svcStats(list) {
  var s = { n: list.length, strike: 0, nb: 0, nt: 0, req: 0, served: 0, rem: 0, tx: 0, ty: 0, hy: false }, lift = 0, ref = 0, cin = 0, cout = 0;
  list.forEach(function (a) {
    var L = liveOf(a.w) || {};
    if (L.strike) s.strike++;
    s.tx += (L.ci || 0) + (L.co || 0); if (L.yt != null) { s.hy = true; s.ty += L.yt || 0; }
    lift += L.lift || 0; ref += L.ref || 0; cin += L.ci || 0; cout += L.co || 0;
    s.tx += (L.ci || 0) + (L.co || 0);
    if (L.yt != null) { s.hasY = true; s.yt += L.yt || 0; }
    if (L.req && L.req.length) { s.req++; if (reqServed(L)) s.served++; }
    if (remaining(L)) s.rem++;
  });
  // Net B2B = |all lifting - all refund| and Net Trx = |all cash in - all cash out| of every agent in the group
  // (worked out from the agents themselves, never by adding up the RA or DSS figures)
  s.nb = Math.abs(lift - ref); s.nt = Math.abs(cin - cout);
  return s;
}
function pctOf(a, b) { return b ? Math.round(a / b * 1000) / 10 : null; }
function svcTiles(s) {
  function t(l, v, cls) { return '<div class="lt ' + (cls || '') + '"><small>' + l + '</small><b>' + v + '</b></div>'; }
  var sr = pctOf(s.strike, s.n), bt = pctOf(s.nb, s.nt);
  return '<div class="lg">' + t('Agents', s.n) + t('Strike agents', s.strike) + t('Strike rate', sr == null ? '-' : sr + '%', sr != null && sr >= 50 ? 'g' : '') +
    t('Net B2B', fmtV(s.nb)) + t('Net Trx', fmtV(s.nt)) + t('Net B2B vs Net Trx', bt == null ? '-' : bt + '%') +
    t('Proper B2B served', s.served + ' / ' + s.req, s.req && s.served >= s.req ? 'g' : '') + t('Remaining to serve', s.rem, s.rem ? 'a' : 'g') + '</div>';
}
function txGrowth(s) { return s.hy && s.ty > 0 ? Math.round((s.tx - s.ty) / s.ty * 1000) / 10 : null; }
function svcGroupCard(name, sub, s, attrs) {
  var sr = pctOf(s.strike, s.n), bt = pctOf(s.nb, s.nt), tg = txGrowth(s);
  return '<div class="card mc tap"' + attrs + '><div class="mh"><b>' + esc(name) + '</b><span class="mp ' + (s.rem ? 'a' : 'g') + '">' + s.rem + ' to serve</span></div>' +
    (sub ? '<div class="hint">' + esc(sub) + '</div>' : '') +
    '<div class="mg"><div><small>Transaction Growth</small><b style="color:' + (tg == null ? 'inherit' : tg < 0 ? '#e0382d' : '#1f9d55') + '">' + (tg == null ? '-' : (tg > 0 ? '+' : '') + tg + '%') + '</b></div><div><small>Agents</small><b>' + s.n + '</b></div><div><small>Strike rate</small><b>' + (sr == null ? '-' : sr + '%') + '</b></div>' +
    '<div><small>Net B2B vs Trx</small><b>' + (bt == null ? '-' : bt + '%') + '</b></div><div><small>Proper B2B served</small><b>' + s.served + ' / ' + s.req + '</b></div></div>' +
    '<div class="go2">Open list ›</div></div>';
}
function svcBy(list, multiDss) {
  var rn = raNames(), g = {}, order = [];
  list.forEach(function (a) {
    var k = multiDss ? a.dss : a.ra;
    if (!g[k]) { g[k] = []; order.push(k); }
    g[k].push(a);
  });
  return order.map(function (k) {
    var l = g[k];
    return { key: k, name: multiDss ? dssName(k) : (rn[k] || k), sub: multiDss ? k : k, list: l, st: svcStats(l) };
  }).sort(function (x, y) { return y.st.rem - x.st.rem; });
}
function dhSection(all) {
  var u = (boot && boot.user) || {};
  if (u.om || !isMulti()) return '';
  var g = {}, order = [];
  all.forEach(function (a) { var k = a.dh || '-'; if (!g[k]) { g[k] = []; order.push(k); } g[k].push(a); });
  if (order.length < 2) return '';
  return '<div class="sec">DH-wise</div>' + order.map(function (k) {
    return svcGroupCard(k, '', svcStats(g[k]), ' data-act="svclist" data-m="rem" data-dh="' + esc(k) + '"');
  }).join('');
}
/* "Today Transaction" card: total transaction (cash in + cash out) so far today, against the same hour yesterday */
function dhakaNow() { var n = new Date(); return new Date(Date.now() + (n.getTimezoneOffset() + 360) * 60000); }
function perDayRequired() {
  var h = boot && boot.home, c = null;
  if (!h || !h.cards) return null;
  h.cards.forEach(function (x) { if (x.k === 'tr') c = x; });
  if (!c || c.rem == null || isNaN(Number(c.rem))) return null;
  var t = dhakaNow(), last = new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate(), left = last - t.getDate() + 1;
  return Math.max(Number(c.rem), 0) / Math.max(left, 1);
}
/* ------------------------------------------------- Follow Up (Field Force Campaign) */
var FF_K = [['tr', 'Transaction'], ['reg', 'Registration'], ['pb', 'Pay Bill'], ['sav', 'Savings']];
var FF_SLAB = {                                    // [volume % from, Tk per agent]; count: 95% of the agent target first
  ra: [[[95, 50], [100, 125], [105, 175]], [[95, 30], [100, 60]], [[95, 30], [100, 60]], [[95, 30], [100, 60]]],
  dss: [[[95, 15], [100, 40], [105, 50]], [[95, 10], [100, 15]], [[95, 10], [100, 15]], [[95, 10], [100, 15]]]
};
var ffMsgs = [];
function ffAll() { return (boot && boot.ff) || []; }
function ffOn() { var u = (boot && boot.user) || {}; return !!(u.setup && !u.raWallet); }
function tk(v) { return '৳' + Math.round(v || 0).toLocaleString('en-IN'); }
function ffStep(c, lv, i) {
  var t = c[0] || 0, a = c[1] || 0, v = Math.round((c[2] || 0) * 100), e = c[3] || 0, tiers = FF_SLAB[lv][i];
  var cur = 0, nxt = null;
  tiers.forEach(function (x) { if (v >= x[0]) cur = x[1]; else if (!nxt) nxt = x; });
  var o = { t: t, a: a, v: v, e: e, need: 0, gain: 0, kind: 'none', rate: cur || tiers[0][1], nxt: nxt };
  o.n = c[5] || 0; o.left = Math.max(0, o.n - a); o.more = 0;
  if (t <= 0) return o;
  o.more = o.n ? Math.max(0, o.n * o.rate - e) : 0;   // money still open if every agent makes it, at today's rate
  o.need = e > 0 ? 0 : Math.max(0, Math.ceil(t * 0.95 - 1e-9) - a);
  if (o.need > 0) { o.kind = 'count'; o.gain = (a + o.need) * o.rate; }
  else if (e <= 0) { o.kind = 'vol'; o.gain = a * tiers[0][1]; o.nxt = tiers[0]; }
  else if (nxt) { o.kind = 'up'; o.gain = a * (nxt[1] - cur); }
  else o.kind = 'top';
  o.st = e > 0 ? 'g' : (a / t >= 0.8 ? 'a' : 'r');
  return o;
}
function ffStepText(s, polite) {
  var v = polite ? 'করুন' : 'করান';
  if (s.kind === 'count') return 'আরও ' + s.need + ' জন এজেন্ট 100% ' + v + ' → ' + tk(s.gain) + (s.v < 95 ? ' (Volume 95%+ লাগবে, এখন ' + s.v + '%)' : '');
  if (s.kind === 'vol') return 'Count হয়েছে। Volume ' + s.nxt[0] + '% ' + v + ' (এখন ' + s.v + '%) → ' + tk(s.gain);
  if (s.kind === 'up') return 'Volume ' + s.nxt[0] + '% ' + v + ' (এখন ' + s.v + '%) → আরও ' + tk(s.gain);
  if (s.kind === 'top') return 'সর্বোচ্চ rate চলছে। প্রতি নতুন 100% এজেন্ট → +' + tk(s.rate);
  return 'Target নেই';
}
function ffPill(s) {
  return s.st === 'g' ? '<span class="pill ok">টাকা আসছে</span>' : s.st === 'a' ? '<span class="pill wait">কাছাকাছি</span>' : '<span class="pill red">টাকা নেই</span>';
}
function ffNum(v) { return Math.round(v || 0).toLocaleString('en-IN'); }
/* shop row: [shop, short to date, % of to-date, to-date target, achieved, month target, short for month] */
function ffShopText(x) {
  if (x.length < 7) return x[0] + ' (বাকি ' + ffNum(x[1]) + ')';
  return x[0] + '\nআজ পর্যন্ত: টার্গেট ' + ffNum(x[3]) + ' | হয়েছে ' + ffNum(x[4]) + '\nআজ বাকি: ' + ffNum(x[1]) +
    '\nপুরো মাস: টার্গেট ' + ffNum(x[5]) + ' | বাকি ' + ffNum(x[6]);
}
function ffShops(top, i, n) { return (top || []).slice(0, n || 3).map(ffShopText); }
function ffLeft(s) { if (!(s.n && s.t > 0)) return '';
  return s.e > 0 ? 'বাকি ' + s.left + ' জন × ' + tk(s.rate) + ' = আরও ' + tk(s.more) : 'সব ' + s.n + ' জন হলে × ' + tk(s.rate) + ' = ' + tk(s.more); }
function ffLeftHtml(s) { var x = ffLeft(s); return x ? '<div class="ffleft">' + s.a + '/' + s.n + ' এজেন্ট হয়েছে · ' + x + '</div>' : ''; }
function ffHead(d, name) { return 'প্রিয় ' + name + ',\nField Force Campaign, ' + d.date + ' (Day ' + d.day + '/' + d.days + ')\n'; }
function ffRaMsg(d, r, i) {
  var s = ffStep(r.k[i], 'ra', i), sh = ffShops(r.k[i][4], i);
  return ffHead(d, r.n || r.w) + '\n' + FF_K[i][1] + '\n' + (s.e > 0 || s.need === 0 ? '✅' : '❌') + ' টার্গেট এজেন্ট: ' + s.t + ' | হয়েছে: ' + s.a + '\nআপনার আয়: ' + tk(s.e) + '\n' + ffStepText(s, true) +
    (ffLeft(s) ? '\n' + ffLeft(s) : '') + (sh.length ? '\n\nএই দোকানে যান:\n' + sh.map(function (x, n) { return (n + 1) + ') ' + x; }).join('\n\n') + '\n' : '') + '\nটাকা পেতে Count ও Volume দুটোই লাগবে।';
}
/* the RAs who need help: no income first, fewest agents needed first */
function ffOrder(ras, i) {
  return ras.map(function (r) { return { r: r, s: ffStep(r.k[i], 'ra', i) }; }).filter(function (x) { return x.s.kind !== 'none'; })
    .sort(function (x, y) { return (x.s.e > 0 ? 1 : 0) - (y.s.e > 0 ? 1 : 0) || x.s.need - y.s.need || y.s.gain - x.s.gain; });
}
function ffHelp(d, i) { return ffOrder(d.ras, i).filter(function (x) { return x.s.kind === 'count' || x.s.kind === 'vol'; }).slice(0, 3); }
function ffDssMsg(d, i) {
  var s = ffStep(d.me.k[i], 'dss', i), h = ffHelp(d, i);
  return ffHead(d, d.n) + '\n' + FF_K[i][1] + '\nটার্গেট এজেন্ট: ' + s.t + ' | হয়েছে: ' + s.a + '\nআপনার আয়: ' + tk(s.e) + '\nপরের ধাপ: ' + ffStepText(s, false) + (ffLeft(s) ? '\n' + ffLeft(s) : '') +
    (h.length ? '\nআগে follow up করুন:\n' + h.map(function (x) { return '• ' + x.r.n + ' (' + x.r.w + ')' + (x.s.need ? ' - বাকি ' + x.s.need + ' জন' : ' - Volume ' + x.s.v + '%'); }).join('\n') : '') +
    '\nটাকা পেতে Count ও Volume দুটোই লাগবে।';
}
function ffButtons(msg) {
  var n = ffMsgs.push(msg) - 1, view = typeof VIEW_ONLY !== 'undefined' && VIEW_ONLY;
  return '<div class="ffb"><button data-act="ffprev" data-n="' + n + '">Preview</button>' +
    (view ? '' : '<button class="wa" data-act="ffwa" data-n="' + n + '">WhatsApp</button>') + '<button data-act="ffcopy" data-n="' + n + '">Copy</button></div>';
}
function ffTopList(x, i) {
  var sh = ffShops(x, i);
  return sh.length ? '<div class="ffgo"><b>আগে যান:</b>' + sh.map(function (t) { var p = t.split('\n'); return '<div class="ffshop"><b>' + esc(p[0]) + '</b><br>' + p.slice(1).map(esc).join('<br>') + '</div>'; }).join('') + '</div>' : '';
}
function ffKpiTab(ds, i, om) {
  if (om) {
    return ds.map(function (d) {
      var s = ffStep(d.me.k[i], 'dss', i), h = ffHelp(d, i);
      return '<div class="card"><div class="mh"><b>' + esc(d.n) + '</b>' + ffPill(s) + '</div><div class="hint">' + s.a + ' / ' + s.t + ' এজেন্ট · আয় ' + tk(s.e) + '</div>' +
        '<div class="ffn">' + esc(ffStepText(s, false)) + '</div>' + ffLeftHtml(s) +
        (h.length ? '<div class="ffgo"><b>আগে follow up:</b>' + h.map(function (x) { return '<div>' + esc(x.r.w) + ' · ' + esc(x.r.n) + (x.s.need ? ' (বাকি ' + x.s.need + ' জন)' : ' (Volume ' + x.s.v + '%)') + '</div>'; }).join('') + '</div>' : '') +
        ffButtons(ffDssMsg(d, i)) + '</div>';
    }).join('');
  }
  var d = ds[0], me = ffStep(d.me.k[i], 'dss', i);
  var head = '<div class="card ffme"><div class="mh"><b>আমার ' + FF_K[i][1] + '</b>' + ffPill(me) + '</div><div class="hint">' + me.a + ' / ' + me.t + ' এজেন্ট · আয় ' + tk(me.e) + '</div><div class="ffn">' + esc(ffStepText(me, true)) + '</div>' + ffLeftHtml(me) + '</div>';
  return head + ffOrder(d.ras, i).map(function (x) {
    var r = x.r, s = x.s;
    return '<div class="card"><div class="mh"><b>' + esc(r.n || r.w) + '</b>' + ffPill(s) + '</div><div class="hint">' + esc(r.w) + ' · ' + s.a + ' / ' + s.t + ' এজেন্ট · আয় ' + tk(s.e) + '</div>' +
      '<div class="ffn">' + esc(ffStepText(s, true)) + '</div>' + ffLeftHtml(s) + ffTopList(r.k[i][4], i) + ffButtons(ffRaMsg(d, r, i)) + '</div>';
  }).join('');
}
function ffOverview(ds, om) {
  var earned = 0, more = 0, full = false, per = FF_K.map(function () { return { e: 0, g: 0 }; }), push = [];
  ds.forEach(function (d) {
    earned += d.me.total || 0;
    FF_K.forEach(function (k, i) {
      var s = ffStep(d.me.k[i], 'dss', i);
      var m = s.n ? s.more : s.gain; if (s.n) full = true;
      per[i].e += s.e; per[i].g += m; more += m;
      if (s.gain > 0) push.push({ d: d, i: i, s: s });
    });
  });
  push.sort(function (x, y) { return y.s.gain - x.s.gain; });
  var mine = om ? ffOmHtml(ds) : '';
  var top = '<div class="card ffsum"><div><small>' + (om ? ds.length + ' DSS এর মোট আয়' : 'আপনার মোট আয়') + '</small><b>' + tk(earned) + '</b></div><div><small>আরও পাওয়া সম্ভব</small><b class="p">' + tk(more) + '</b>' + (full ? '<small>সব এজেন্ট হলে</small>' : '') + '</div></div>';
  var tbl = '<div class="card"><table class="fft"><tr><th>Parameter</th><th>আয়</th><th>আরও সম্ভব</th></tr>' +
    FF_K.map(function (k, i) { return '<tr data-act="ffsub" data-t="' + i + '"><td>' + k[1] + ' ›</td><td>' + tk(per[i].e) + '</td><td>' + tk(per[i].g) + '</td></tr>'; }).join('') + '</table></div>';
  if (mine) return mine + '<div class="sec">DSS দের আয়</div>' + top + tbl;
  var list = push.slice(0, om ? 8 : 4).map(function (p, n) {
    var who;
    if (om) who = ffHelp(p.d, p.i).map(function (x) { return x.r.n + ' (' + x.r.w + ')'; }).join(', ');
    else {
      var all = [];
      p.d.ras.forEach(function (r) { all = all.concat(r.k[p.i][4] || []); });
      all.sort(function (x, y) { return y[2] - x[2] || x[1] - y[1]; });
      who = all.slice(0, 3).map(function (x) { return x[0] + ' (আজ বাকি ' + ffNum(x[1]) + ')'; }).join(', ');
    }
    return '<div class="ffp"><span class="n">' + (n + 1) + '</span><div><b>' + FF_K[p.i][1] + (om ? ' · ' + esc(p.d.n) : '') + ' → ' + tk(p.s.gain) + '</b><div>' + esc(ffStepText(p.s, !om)) + '</div>' +
      (who ? '<div class="hint">আগে: ' + esc(who) + '</div>' : '') + '</div></div>';
  }).join('');
  return top + tbl + '<div class="sec">কোথায় push করবেন</div><div class="card">' + (list || '<span class="hint">এখন push করার কিছু নেই ✓</span>') + '</div>';
}
/* OM: own earning (by the DH's achievement %), then the 3 weakest DSS of every parameter that pays nothing yet */
var FFOM_K = ['Transaction', 'Registration', 'Pay Bill', 'Savings', 'Business Payment'];
function ffOmHtml(ds) {
  var rows = (boot && boot.ffom) || [];
  return rows.map(function (m) {
    var card = '<div class="card ffme"><div class="hint">আপনার আয়' + (rows.length > 1 ? ' · ' + esc(m.dh) : '') + '</div><div class="ffbig">' + tk(m.total) + '</div>' +
      m.k.map(function (x, i) { return '<div class="ffl' + (x[1] > 0 ? '' : ' no') + '"><span>' + FFOM_K[i] + ' ' + Math.round(x[0] * 100) + '%</span><span>' + tk(x[1]) + '</span></div>'; }).join('') + '</div>';
    var list = ds.filter(function (d) { return d.dh === m.dh; });
    var follow = m.k.slice(0, 4).map(function (x, i) {
      if (x[1] > 0 || !list.length) return '';
      var low = list.slice().sort(function (a, b) { return (a.me.k[i][2] || 0) - (b.me.k[i][2] || 0); }).slice(0, 3);
      return '<div class="card"><b>' + FFOM_K[i] + ' (DH ' + Math.round(x[0] * 100) + '%)</b>' + low.map(function (d, n) {
        return '<button class="ffl ffgoto" data-act="ffgo" data-d="' + esc(d.id) + '" data-t="' + i + '"><span>' + (n + 1) + '. ' + esc(d.n) + '</span><span>' + Math.round((d.me.k[i][2] || 0) * 100) + '% ›</span></button>';
      }).join('') + '</div>';
    }).join('');
    return card + '<div class="sec">কাকে follow up করবেন</div>' + (follow || '<div class="card"><span class="hint">' +
      (m.k.slice(0, 4).every(function (x) { return x[1] > 0; }) ? 'চারটি parameter এই আয় হচ্ছে ✓' : 'DSS এর numbers এখনো আসেনি।') + '</span></div>');
  }).join('');
}
function vFollow() {
  var u = boot.user || {}, all = ffAll(), title = 'Follow Up';
  ffMsgs = [];
  if (!all.length) return hdr(title, false, '<button class="icon" data-act="refresh" aria-label="Refresh">⟳</button>') + offlineBanner() + '<div class="pad"><div class="card center"><p class="hint">Field Force Campaign numbers will appear after the next morning update.</p></div></div>' + navbar('follow');
  var many = isMulti(), pick = ui.ffDss && all.some(function (d) { return d.id === ui.ffDss; }) ? ui.ffDss : '';
  var om = many && !pick, ds = pick ? all.filter(function (d) { return d.id === pick; }) : all, i = ui.ffSub;
  var sel = many ? '<div class="field"><select class="inp" id="ffdss"><option value="">All DSS (follow up DSS)</option>' + all.map(function (d) {
    return '<option value="' + esc(d.id) + '"' + (pick === d.id ? ' selected' : '') + '>' + esc(d.n) + ' - RA follow up</option>'; }).join('') + '</select></div>' : '';
  var tabs = '<div class="tabs fftabs"><button class="' + (i < 0 ? 'on' : '') + '" data-act="ffsub" data-t="-1">Overview</button>' + FF_K.map(function (k, n) {
    return '<button class="' + (i === n ? 'on' : '') + '" data-act="ffsub" data-t="' + n + '">' + k[1] + '</button>'; }).join('') + '</div>';
  return hdr(title, false, '<button class="icon" data-act="refresh" aria-label="Refresh">⟳</button>') + offlineBanner() + tabs +
    '<div class="pad"><div class="hint" style="margin-bottom:8px">Field Force Campaign · ' + esc(ds[0].date) + ' (Day ' + ds[0].day + '/' + ds[0].days + ')</div>' + sel +
    (i < 0 ? ffOverview(ds, om) : ffKpiTab(ds, i, om)) + '</div>' + navbar('follow');
}
function ffCopy(text) {
  var old = function () { var t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); toast('Copied ✓'); } catch (e) { toast('Could not copy'); } t.remove(); };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { toast('Copied ✓'); }, old); else old();
}
function ffPreview(text) {
  var o = document.createElement('div'); o.className = 'ffov';
  o.innerHTML = '<div><pre>' + esc(text) + '</pre><button class="btn small">Close</button></div>';
  o.addEventListener('click', function (ev) { if (ev.target === o || ev.target.tagName === 'BUTTON') o.remove(); });
  document.body.appendChild(o);
}

/* ------------------------------------------------- Day End: one RA at a time */
var DE_TYPED = ['reg', 'sav_cnt', 'sav_vol', 'paybill', 'aiu'], DE_AUTO = ['strike', 'net_trx', 'net_b2b', 'b2b_ratio'];
var DE_LABEL = { sav_cnt: 'Savings count', sav_vol: 'Savings volume', paybill: 'Pay Bill', strike: 'Strike Rate %', b2b_ratio: 'Net B2B vs Net Trx %' };
function deLiveAsOf() { var s = String((boot && boot.config && boot.config.liveAsOf) || ''); return s.slice(0, 10) === deToday() ? s : ''; }
function deAuto(w) {
  if (!deLiveAsOf()) return {};
  var list = agents().filter(function (a) { return a.ra === w; });
  if (!list.length) return {};
  var s = svcStats(list), o = { strike: pctOf(s.strike, s.n), net_trx: Math.round(s.nt), net_b2b: Math.round(s.nb), b2b_ratio: pctOf(s.nb, s.nt) };
  if (o.b2b_ratio == null) delete o.b2b_ratio;
  return o;
}
function deRas() {
  var de = boot.dayEnd || {}, ras = de.ras || [];
  return (boot.user || {}).om ? ras.filter(function (r) { return r.dss === ui.deDss; }) : ras;
}
function deSent(w) { var t = boot.dayEnd.today && boot.dayEnd.today[w]; return !!(t && Object.keys(t).length); }
function deCur(ras) {
  if (ras.some(function (r) { return r.w === ui.deRa; })) return ui.deRa;
  var next = ras.filter(function (r) { return !deSent(r.w); })[0] || ras[0];
  return (ui.deRa = next ? next.w : '');
}
function deRow(n, label, inner) { return '<div class="der"><label>' + n + '. ' + esc(label) + '</label>' + inner + '</div>'; }
function deForm(de) {
  var ras = deRas(), w = deCur(ras), done = ras.filter(function (r) { return deSent(r.w); }).length;
  var sel = '<select class="inp dera" id="de-ra">' + ras.map(function (r) { return '<option value="' + esc(r.w) + '"' + (r.w === w ? ' selected' : '') + '>' + (deSent(r.w) ? '✔ ' : '') + esc(r.w) + ' · ' + esc(r.name) + '</option>'; }).join('') + '</select>';
  var auto = deAuto(w), n = 0, asOf = deLiveAsOf();
  var by = function (k) { return de.fields.filter(function (f) { return f.key === k; })[0]; };
  var typed = de.fields.filter(function (f) { return DE_AUTO.indexOf(f.key) < 0; }).sort(function (a, b) { return (DE_TYPED.indexOf(a.key) + 1 || 99) - (DE_TYPED.indexOf(b.key) + 1 || 99); });
  var rows = typed.map(function (f) {
    return deRow(++n, DE_LABEL[f.key] || f.label, '<input class="inp" inputmode="' + (f.type === 'text' ? 'text' : 'decimal') + '" data-bind="de" data-ra="' + esc(w) + '" data-k="' + esc(f.key) + '" value="' + esc(deVal(w, f.key)) + '">');
  }).join('');
  rows += '<div class="delive">' + (asOf ? 'Live data · Updated: Till ' + esc(tillStr(asOf)) : 'Live data is not in yet for this date') + '</div>';
  rows += DE_AUTO.filter(by).map(function (k) {
    var v = auto[k];
    return deRow(++n, DE_LABEL[k] || by(k).label, '<span class="lock">' + (v == null ? '-' : (k === 'strike' || k === 'b2b_ratio') ? v + '%' : Number(v).toLocaleString('en-IN')) + '</span>');
  }).join('');
  return '<div class="card decard">' + sel + rows + '</div><div class="hint center" style="margin-bottom:8px">✔ saved ' + done + ' of ' + ras.length + ' RA</div>';
}

/* ------------------------------------------------- Team (OM): today's visits and Day End by DSS */
function teamMsg(d, t) {
  var lines = ['প্রিয় ' + d.n + ',', t.date + ' - আজকের আপডেট', 'Visit: ' + d.v + ' / ' + t.target, 'Day End: ' + d.rep + ' / ' + d.ras + ' RA'];
  if (d.miss.length) lines.push('বাকি RA:\n' + d.miss.map(function (r) { return '• ' + r.w + ' · ' + r.n; }).join('\n'), 'অনুগ্রহ করে আজই Day End report পূরণ করুন।');
  else if (d.v < t.target) lines.push('আর ' + (t.target - d.v) + ' টি visit বাকি।');
  return lines.join('\n');
}
function vTeam() {
  var t = boot.team, right = '<button class="icon" data-act="refresh" aria-label="Refresh">⟳</button>';
  ffMsgs = [];
  if (!t || !t.dss.length || t.date !== today()) return hdr('Team', false, right) + offlineBanner() + '<div class="pad"><div class="card center"><p class="hint">No numbers for today yet. Tap ⟳ when you are online.</p></div></div>' + navbar('team');
  var T = { v: 0, o: 0, c: 0, nf: 0, ras: 0, rep: 0, full: 0 };
  t.dss.forEach(function (d) { ['v', 'o', 'c', 'nf', 'ras', 'rep'].forEach(function (k) { T[k] += d[k]; }); if (d.ras && d.rep >= d.ras) T.full++; });
  var list = t.dss.slice().sort(function (a, b) { return (a.ras ? a.rep / a.ras : 1) - (b.ras ? b.rep / b.ras : 1) || a.v - b.v; });
  var tiles = '<div class="ttiles"><div class="card"><small>Visits</small><b>' + T.v + ' / ' + (t.target * t.dss.length) + '</b><small>Open ' + T.o + ' · Closed ' + T.c + ' · Not found ' + T.nf + '</small></div>' +
    '<div class="card"><small>Day End</small><b>' + T.rep + ' / ' + T.ras + ' RA</b><small>' + T.full + ' of ' + t.dss.length + ' DSS complete</small></div></div>';
  return hdr('Team', false, right) + offlineBanner() + '<div class="pad">' + tiles + list.map(function (d) {
    var pill = '<span class="pill ' + (d.ras && d.rep >= d.ras ? 'ok' : d.rep ? 'wait' : 'red') + '">Day End ' + d.rep + '/' + d.ras + '</span>';
    var at = d.at ? fmtT(Date.parse(d.at.replace(' ', 'T') + '+06:00')) : '';
    return '<div class="card"><div class="mh"><b>' + esc(d.n) + (d.abs ? ' <span class="pill red">Absent</span>' : '') + '</b>' + pill + '</div>' +
      '<div class="tline">Visits <b>' + d.v + '/' + t.target + '</b> · Open ' + d.o + ' · Closed ' + d.c + ' · NF ' + d.nf + ' · Invalid location ' + d.inv + '</div>' +
      '<div class="hint">Reg ' + d.reg + ' · Savings ' + d.sc + ' (' + tk(d.sv) + ') · Pay Bill ' + d.pb + ' · AIU ' + d.aiu + '</div>' +
      (at ? '<div class="hint">Last input ' + esc(at) + '</div>' : '') +
      (d.miss.length ? '<details class="tmiss"><summary>' + d.miss.length + ' RA not reported</summary>' + d.miss.map(function (r) { return '<div>' + esc(r.w) + ' · ' + esc(r.n) + '</div>'; }).join('') + '</details>' : '') +
      (d.miss.length || d.v < t.target ? ffButtons(teamMsg(d, t)) : '') + '</div>';
  }).join('') + '</div>' + navbar('team');
}

function txCard(list) {
  var today = 0, yest = 0, hasY = false;
  list.forEach(function (a) {
    var L = liveOf(a.w) || {};
    today += (L.ci || 0) + (L.co || 0);
    if (L.yt != null) { hasY = true; yest += L.yt || 0; }
  });
  var req = perDayRequired(), pct = req ? Math.round(today / req * 1000) / 10 : null, R = 46, C = 2 * Math.PI * R;
  var till = tillStr((boot.config && boot.config.liveAsOf) || '').replace(/,.*$/, '');
  var g = hasY && yest > 0 ? Math.round((today - yest) / yest * 1000) / 10 : null;
  var ring = '<div class="ring"><svg width="112" height="112" viewBox="0 0 112 112"><circle cx="56" cy="56" r="' + R + '" fill="none" stroke="#f3cfe0" stroke-width="9"/>' +
    (pct != null ? '<circle cx="56" cy="56" r="' + R + '" fill="none" stroke="#d1306e" stroke-width="9" stroke-linecap="round" stroke-dasharray="' + (C * Math.min(pct, 100) / 100) + ' ' + C + '" transform="rotate(-90 56 56)"/>' : '') +
    '</svg><b>' + (pct == null ? '-' : pct + '%') + '<small>Achieved</small></b></div>';
  var prev = '<div class="prev"><div><div class="k">Previous Day' + (till ? ' · till ' + esc(till) : '') + '</div><div class="v2">' + (hasY ? fmtV(yest) : '-') + '</div></div>' +
    (g == null ? '<div class="pill">' + (hasY ? '-' : 'not available') + '</div>' : '<div class="pill ' + (g < 0 ? 'dn' : 'up') + '">' + (g < 0 ? '↓ ' : '↑ ') + (g > 0 ? '+' : '') + g + '%</div>') + '</div>';
  return '<div class="tx"><h3>Today Transaction</h3><div class="row"><div><div class="k">Per Day Required</div><div class="v">' + (req == null ? '-' : '৳ ' + fmtV(req)) +
    '</div><div class="k">Achievement</div><div class="v">৳ ' + fmtV(today) + '</div></div>' + ring + '</div>' + prev + '</div>';
}
function vLive() {
  var asOf = boot.config && boot.config.liveAsOf, all = agents(), multi = isMulti();
  if (!all.length) return '<div class="card center"><p class="hint">No outlets yet.</p></div>';
  if (!asOf) return '<div class="card center"><p class="hint">Live data arrives with the next hourly update.</p></div>';
  var tot = svcStats(all);
  var out = '<div class="hint" style="margin-bottom:8px">Market service · as of ' + esc(asOf) + ' · updates every hour</div>' + txCard(all) +
    '<div class="card">' + svcTiles(tot) + '<div class="row2"><button class="btn small" data-act="svclist" data-m="rem">Remaining list (' + tot.rem + ')</button></div></div>' +
    dhSection(all) + '<div class="sec">' + (multi ? 'DSS-wise' : 'RA-wise') + '</div>';
  out += svcBy(all, multi).map(function (g) {
    return svcGroupCard(g.name, g.sub, g.st, multi ? ' data-act="svc" data-d="' + esc(g.key) + '"' : ' data-act="svclist" data-m="rem" data-ra="' + esc(g.key) + '"');
  }).join('');
  return out;
}
function vSvc() {
  var d = route.d, list = agents().filter(function (a) { return a.dss === d; });
  var tot = svcStats(list);
  return hdr(dssName(d), true) + offlineBanner() + '<div class="pad"><div class="hint" style="margin-bottom:8px">Market service · as of ' + esc((boot.config && boot.config.liveAsOf) || '-') + '</div>' +
    '<div class="card">' + svcTiles(tot) + '<div class="row2"><button class="btn small" data-act="svclist" data-m="rem" data-d="' + esc(d) + '">Remaining list (' + tot.rem + ')</button></div></div>' +
    '<div class="sec">RA-wise</div>' +
    svcBy(list, false).map(function (g) {
      return svcGroupCard(g.name, g.sub, g.st, ' data-act="svclist" data-m="rem" data-ra="' + esc(g.key) + '" data-d="' + esc(d) + '"');
    }).join('') + '</div>';
}
function reasonOf(L) {
  if (L.so) return 'Stock-out';
  if (L.g === 'req') return L.req && ((L.req[0] === 'Lifting' && (L.ref || 0) > 0) || (L.req[0] === 'Refund' && (L.lift || 0) > 0)) ? 'Wrong direction' : 'Below 70%';
  if (L.g === 'nob') return 'No B2B';
  if (L.g === 'low') return 'Net B2B < 5,000';
  return '';
}
function svcRows() {
  var rn = raNames(), mode = route.m || 'rem';
  var list = agents().filter(function (a) { return (!route.d || a.dss === route.d) && (!route.ra || a.ra === route.ra) && (!route.dh || (a.dh || '-') === route.dh); });
  var rows = [];
  list.forEach(function (a) {
    var L = liveOf(a.w) || {}, has = !!(L.req && L.req.length), served = has && reqServed(L);
    var keep = mode === 'rem' ? remaining(L) : mode === 'req' ? has : (has && served);
    if (!keep) return;
    var act = has ? (L.req[0] === 'Lifting' ? L.lift : L.ref) : null;
    rows.push({ ra: a.ra, raName: rn[a.ra] || '', w: a.w, shop: a.shop || a.name || a.w, kind: has ? L.req[0] : '', amt: has ? L.req[1] : 0, act: act, reason: mode === 'rem' ? reasonOf(L) : (served ? 'Served' : reasonOf(L)) });
  });
  rows.sort(function (x, y) { return x.ra < y.ra ? -1 : x.ra > y.ra ? 1 : (y.amt || 0) - (x.amt || 0); });
  return rows;
}
function svcTitle() {
  var t = route.dh ? route.dh : route.ra ? (raNames()[route.ra] || route.ra) : route.d ? dssName(route.d) : ((boot.user && (boot.user.name)) || 'All');
  return t;
}
function vSvcList() {
  var rows = svcRows(), mode = route.m || 'rem';
  var chips = [['rem', 'Remaining'], ['req', 'Required'], ['srv', 'Served']].map(function (c) {
    return '<button class="chip ' + (mode === c[0] ? 'on' : '') + '" data-act="svcmode" data-m="' + c[0] + '">' + c[1] + '</button>'; }).join('');
  var body = rows.length ? rows.slice(0, 400).map(function (r) {
    return '<div class="card sv"><div class="mh"><b>' + esc(r.shop) + '</b><span class="pill ' + (r.reason === 'Served' ? 'ok' : 'wait') + '">' + esc(r.reason) + '</span></div>' +
      '<div class="hint">Agent ' + esc(r.w) + '</div><div class="hint">RA ' + esc(r.raName ? r.raName + ' · ' : '') + esc(r.ra) + '</div>' +
      '<div class="req">' + (r.kind ? 'Required B2B: <b>' + esc(r.kind) + ' ' + fmtV(r.amt) + '</b>' + (r.act != null ? ' · done ' + fmtV(r.act) : '') : 'Required B2B: <b>-</b>') + '</div></div>';
  }).join('') + (rows.length > 400 ? '<div class="hint center">Showing 400 of ' + rows.length + '. The picture holds the first 400.</div>' : '') : '<div class="empty">Nothing here. 🎉</div>';
  return hdr(svcTitle(), true) + offlineBanner() + '<div class="pad"><div class="hint">As of ' + esc((boot.config && boot.config.liveAsOf) || '-') + ' · ' + rows.length + ' agent' + (rows.length === 1 ? '' : 's') + '</div>' +
    '<div class="chips">' + chips + '</div>' +
    (rows.length ? '<button class="btn small" data-act="savepic">📷 Save picture</button>' : '') + body + '</div>';
}
function drawPng(title, sub, rows) {
  var W = 980, rh = 46, top = 120, n = Math.min(rows.length, 400), H = top + n * rh + 30;
  var c = document.createElement('canvas'); c.width = W; c.height = H;
  var x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
  x.fillStyle = '#d1306e'; x.fillRect(0, 0, W, 70);
  x.fillStyle = '#fff'; x.font = 'bold 26px sans-serif'; x.fillText(title, 20, 44);
  x.fillStyle = '#444'; x.font = '18px sans-serif'; x.fillText(sub, 20, 98);
  var cols = [['#', 20], ['RA wallet', 70], ['Agent wallet', 230], ['Shop', 400], ['Required B2B', 760]];
  x.fillStyle = '#f2eef5'; x.fillRect(0, top - 28, W, 32);
  x.fillStyle = '#222'; x.font = 'bold 16px sans-serif';
  cols.forEach(function (cl) { x.fillText(cl[0], cl[1], top - 6); });
  x.font = '16px sans-serif';
  for (var i = 0; i < n; i++) {
    var r = rows[i], y = top + i * rh + 24;
    if (i % 2) { x.fillStyle = '#faf8fc'; x.fillRect(0, y - 22, W, rh); }
    x.fillStyle = '#222';
    x.fillText(String(i + 1), cols[0][1], y); x.fillText(r.ra, cols[1][1], y); x.fillText(r.w, cols[2][1], y);
    var shop = r.shop; while (shop.length > 4 && x.measureText(shop).width > 340) shop = shop.slice(0, -2);
    if (shop !== r.shop) shop += '…';
    x.fillText(shop, cols[3][1], y);
    var rq = r.kind ? r.kind + ' ' + fmtV(r.amt) : (r.reason || '-');
    x.fillText(rq, cols[4][1], y);
    x.fillStyle = '#888'; x.font = '13px sans-serif'; x.fillText(r.raName || '', cols[1][1], y + 16); x.fillText(r.reason || '', cols[3][1], y + 16); x.font = '16px sans-serif';
  }
  return c;
}
/* The Android shell only injects window.Capacitor (native bridge); the plugin objects are in Capacitor.Plugins.
   registerPlugin / isNativePlatform may be missing, so every way is tried. */
function nativeCap() {
  var cap = window.Capacitor;
  if (!cap) return null;
  var yes = (typeof cap.isNativePlatform === 'function') ? cap.isNativePlatform() : (cap.isNative === true || (cap.platform && cap.platform !== 'web'));
  return yes ? cap : null;
}
function plug(cap, name) {
  if (cap.Plugins && cap.Plugins[name]) return cap.Plugins[name];
  if (typeof cap.registerPlugin === 'function') return cap.registerPlugin(name);
  return new Proxy({}, { get: function (_, fn) { return function (o) { return cap.nativePromise(name, String(fn), o || {}); }; } });
}
function blobToB64(blob) {
  return new Promise(function (res, rej) {
    var fr = new FileReader(); fr.onload = function () { res(String(fr.result).split(',')[1]); }; fr.onerror = function () { rej(new Error('could not read the picture')); }; fr.readAsDataURL(blob);
  });
}
function errText(e) { return (e && (e.message || e.errorMessage)) ? (e.message || e.errorMessage) : String(e || 'unknown error'); }
/* Save into the phone's Pictures folder (shows in Gallery / Files). Falls back to Documents. Returns the folder text. */
function savePicToPhone(blob, name) {
  var cap = nativeCap();
  if (!cap && navigator.canShare && window.File) {
    try {
      var f0 = new File([blob], name, { type: 'image/png' });
      if (navigator.canShare({ files: [f0] })) return navigator.share({ files: [f0], title: name }).then(function () { return 'the share sheet (Save Image / Save to Files)'; });
    } catch (e) { /* fall through */ }
  }
  if (!cap) {                                              // browser: a normal download
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
    return Promise.resolve('Downloads');
  }
  var FS = plug(cap, 'Filesystem');
  return blobToB64(blob).then(function (b64) {
    return Promise.resolve(FS.requestPermissions ? FS.requestPermissions().catch(function () {}) : null).then(function () {
      return FS.writeFile({ path: 'Pictures/DSS 360/' + name, data: b64, directory: 'EXTERNAL_STORAGE', recursive: true })
        .then(function () { return 'Pictures / DSS 360'; })
        .catch(function () {
          return FS.writeFile({ path: 'DSS 360/' + name, data: b64, directory: 'DOCUMENTS', recursive: true })
            .then(function () { return 'Documents / DSS 360'; });
        });
    });
  });
}
function sharePic(blob, name) {
  var cap = nativeCap();
  if (!cap) return savePicToPhone(blob, name);
  return blobToB64(blob).then(function (b64) {
    return plug(cap, 'Filesystem').writeFile({ path: name, data: b64, directory: 'CACHE' });
  }).then(function (r) {
    return plug(cap, 'Share').share({ title: name, files: [r.uri], dialogTitle: 'Send picture' });
  }).then(function () { return 'shared'; });
}
function picOverlay(blob, name) {
  var old = document.getElementById('picov'); if (old) old.remove();
  var url = URL.createObjectURL(blob), d = document.createElement('div');
  d.id = 'picov'; d.className = 'picov';
  d.innerHTML = '<div class="picbox"><div class="pich"><b>Picture ready</b><button class="pickx" id="pic-x">✕</button></div>' +
    '<div class="picimg"><img alt="" src="' + url + '"></div><div class="picmsg" id="pic-m">Tap Save to keep it on your phone.</div>' +
    '<div class="picbt"><button class="btn" id="pic-s">Save to phone</button><button class="btn ghost" id="pic-h">Share</button></div></div>';
  document.body.appendChild(d);
  var msg = function (t, bad) { var m = document.getElementById('pic-m'); if (m) { m.textContent = t; m.className = 'picmsg' + (bad ? ' bad' : ' good'); } };
  document.getElementById('pic-x').onclick = function () { d.remove(); URL.revokeObjectURL(url); };
  document.getElementById('pic-s').onclick = function () {
    msg('Saving…');
    savePicToPhone(blob, name).then(function (where) { msg('Saved ✓  Folder: ' + where + '  File: ' + name); })
      .catch(function (e) { msg('Could not save: ' + errText(e) + '. Try Share instead.', true); });
  };
  document.getElementById('pic-h').onclick = function () {
    sharePic(blob, name).then(function (r) { if (r !== 'shared') msg('Saved ✓  Folder: ' + r); })
      .catch(function (e) { var t = errText(e); if (!/cancel/i.test(t)) msg('Could not share: ' + t, true); });
  };
}
function savePicture() {
  var rows = svcRows(), asOf = (boot.config && boot.config.liveAsOf) || '';
  var mode = { rem: 'Remaining', req: 'Required', srv: 'Served' }[route.m || 'rem'];
  var cv = drawPng(svcTitle() + ' · ' + mode + ' B2B', 'As of ' + asOf + ' · ' + rows.length + ' agents' + (rows.length > 400 ? ' (first 400)' : ''), rows);
  var name = 'B2B-' + mode + '-' + today() + '-' + String(Date.now()).slice(-5) + '.png';
  return new Promise(function (res) { cv.toBlob(res, 'image/png'); }).then(function (blob) { picOverlay(blob, name); });
}

function vRegister() {
  var p = profile || {}, rp = ui.rp || {};
  return hdr('Request access') + '<div class="pad"><p class="hint">Fill your details once. Your request goes to the admin automatically. You will be able to use the app after approval.</p>' +
    '<div class="field"><label>Full name</label><input class="inp" id="r-name" autocomplete="name" value="' + esc(p.name) + '"></div>' +
    '<div class="field"><label>Phone number (your personal bKash number)</label><input class="inp" id="r-wallet" inputmode="numeric" maxlength="11" placeholder="01XXXXXXXXX" value="' + esc(p.wallet) + '"></div>' +
    '<div class="field"><label>Gmail</label><input class="inp" id="r-gmail" inputmode="email" autocapitalize="none" placeholder="name@gmail.com" value="' + esc(p.gmail) + '"></div>' +
    '<div class="field"><label>PIN (4 digits)</label><input class="inp" id="r-pin" type="password" inputmode="numeric" maxlength="4" autocomplete="off" value="' + esc(rp.pin || '') + '"></div>' +
    '<div class="field"><label>Type the PIN again</label><input class="inp" id="r-pin2" type="password" inputmode="numeric" maxlength="4" autocomplete="off" value="' + esc(rp.pin2 || '') + '"></div>' +
    '<div class="field"><label>I am a</label><div class="yn">' + ['DSS', 'RA', 'OM'].map(function (r) {
      return '<button class="yb ' + (p.role === r ? 'on' : '') + '" data-act="role" data-v="' + r + '">' + r + '</button>'; }).join('') + '</div></div>' +
    '<div class="err" id="r-err">' + esc(ui.err || '') + '</div><button class="btn" data-act="register">Send request</button></div>';
}
function vWait() {
  var st = ui.wait, txt = {
    Pending: ['⏳', 'Waiting for approval', 'Your request has been sent. This screen updates by itself once the admin approves.'],
    Rejected: ['⛔', 'Request not approved', 'Please contact your admin.'],
    Blocked: ['⛔', 'Access switched off', 'Access for this phone has been switched off. Please contact your admin.'],
    Replaced: ['🔁', 'Access moved to another phone', 'Your access now belongs to a newer approved phone, so this phone can no longer be used.']
  }[st] || ['⏳', st, ''];
  return hdr('DSS 360°') + '<div class="pad center"><div class="big">' + txt[0] + '</div><h2>' + esc(txt[1]) + '</h2><p class="hint">' + esc(txt[2]) +
    '</p>' + (profile ? '<div class="card" style="text-align:left"><div class="kv"><span>Name</span><span>' + esc(profile.name) + '</span></div><div class="kv"><span>Wallet</span><span>' + esc(profile.wallet) + '</span></div><div class="kv"><span>Gmail</span><span>' + esc(profile.gmail) + '</span></div></div>' : '') +
    '<button class="btn small" data-act="retry">Check now</button></div>';
}

function whoHtml() {
  var u = boot.user || {}, h = boot.home || {}, ag = agents();
  var raC = h.raCount != null ? h.raCount : uniq(ag, function (a) { return a.ra; }).length;
  var dsC = h.dssCount != null ? h.dssCount : uniq(ag, function (a) { return a.dss; }).length;
  var nm = u.name, l2 = '', l3 = '';
  if (u.om) { l2 = 'DH: ' + esc(h.dhName || u.dh); l3 = 'DSS: ' + dsC + ' · RA: ' + raC; }
  else if (u.dssId && String(u.dssId).toUpperCase() === 'ALL') { l2 = 'DSS-ID: All DSS'; l3 = 'DSS: ' + dsC + ' · RA: ' + raC; }
  else if (u.dssId) { nm = h.name || u.name; l2 = 'DSS-ID: ' + esc(u.dssId); l3 = 'RA: ' + raC; }
  else { nm = h.name || u.name; l2 = 'RA: ' + esc(u.raWallet || '-'); }
  return '<div class="card who"><div class="wn">' + esc(nm) + '</div><div class="wl">' + l2 + '</div>' + (l3 ? '<div class="wl">' + l3 + '</div>' : '') + '</div>';
}

function vHome() {
  var u = boot.user || {}, h = boot.home, notes = [];
  var nu = u.om ? [] : newUnvisited();
  if (nu.length) notes.push('<button class="note" data-act="newo"><span class="nd"></span><span><b>' + nu.length + ' new outlet' + (nu.length > 1 ? 's' : '') + ' not visited yet</b><small>Please visit ' + (nu.length > 1 ? 'them' : 'it') + '. Tap to see.</small></span><span class="go">›</span></button>');
  if (queue.length) notes.push('<button class="note" data-act="sync"><span class="nd w"></span><span><b>' + queue.length + ' visit' + (queue.length > 1 ? 's' : '') + ' waiting to upload</b><small>Tap to upload now.</small></span><span class="go">›</span></button>');
  if (failed.length) notes.push('<button class="note" data-act="clearfailed"><span class="nd r"></span><span><b>' + failed.length + ' visit' + (failed.length > 1 ? 's' : '') + ' could not be uploaded</b><small>' + esc(failed[failed.length - 1].reason) + ' Tap to dismiss.</small></span><span class="go">✕</span></button>');
  if (boot.config && boot.config.message) notes.push('<div class="note"><span class="nd i"></span><span><b>' + esc(boot.config.message) + '</b></span></div>');
  var body = '';
  if (!u.setup) {
    body = '<div class="card center"><div class="big">🛠️</div><h2>Not set up yet</h2><p class="hint">Your account has not been linked to a DSS, RA or DH yet. Please ask your admin.</p></div>';
  } else if (ui.htab === 'live') {
    body = vLive();
  } else if (!h || !h.cards || !h.cards.length) {
    body = '<div class="card center"><p class="hint">KPI cards will appear here after the next data update.</p></div>';
  } else {
    var tap = !!((h.ras && h.ras.length) || (h.dss && h.dss.length));
    body = '<div class="sec">' + esc(h.title || 'KPI') + (h.asOf ? ' <small>· ' + esc(h.asOf) + '</small>' : '') + '</div>' +
      h.cards.map(function (c) { return metricHtml(c, h.pace, { tap: tap }); }).join('');
  }
  var tabs = u.setup ? '<div class="tabs"><button class="' + (ui.htab === 'mtd' ? 'on' : '') + '" data-act="htab" data-t="mtd">MTD</button>' +
    '<button class="' + (ui.htab === 'live' ? 'on' : '') + '" data-act="htab" data-t="live">LIVE</button></div>' : '';
  return hdr('Home', false, '<button class="icon" data-act="refresh" aria-label="Refresh">⟳</button>') + offlineBanner() +
    '<div class="pad">' + whoHtml() +
    '<div class="sec">Notifications</div>' + (notes.length ? '<div class="card notes">' + notes.join('') + '</div>' : '<div class="card"><span class="hint">Nothing new. You are all caught up. ✓</span></div>') +
    '</div>' + tabs + '<div class="pad">' + body +
    (boot.config && boot.config.agentsUpdatedAt ? '<p class="hint center" style="margin-top:14px">Outlet data updated: ' + esc(boot.config.agentsUpdatedAt) + '</p>' : '') +
    '</div>' + navbar('home');
}

function vKpi() {
  var h = boot && boot.home, k = route.k, d = route.d, card = null;
  if (h && h.cards) h.cards.forEach(function (c) { if (c.k === k) card = c; });
  if (!card) return hdr('Details', true) + '<div class="empty">Not available.</div>';
  var base = { label: card.label, u: card.u };
  function find(cs) { var c = null; (cs || []).forEach(function (x) { if (x.k === k) c = x; }); return c ? Object.assign({}, base, c) : null; }
  var rows, title, tag;
  if (h.dss && h.dss.length && !d) {
    tag = 'DSS-wise (lowest first)';
    rows = h.dss.map(function (s) { var c = find(s.cards); return c ? { name: s.name, sub: s.id, c: c, d: s.id } : null; });
  } else {
    tag = 'RA-wise (lowest first)';
    rows = (h.ras || []).filter(function (r) { return !d || r.d === d; }).map(function (r) { var c = find(r.cards); return c ? { name: r.name || r.w, sub: r.w, c: c } : null; });
  }
  rows = rows.filter(Boolean).sort(function (a, b) { return (Number(a.c.pct) || 0) - (Number(b.c.pct) || 0); });
  var u = card.u || 'amt';
  var top = d ? (rows.length ? (function () { var s = (h.dss || []).filter(function (x) { return x.id === d; })[0]; return s ? find(s.cards) : card; })() : card) : card;
  return hdr((card.label || 'Details') + (d ? ' · ' + dssName(d) : ''), true) + '<div class="pad">' + metricHtml(top || card, h.pace) +
    '<div class="sec">' + tag + '</div>' +
    (rows.length ? rows.map(function (r) {
      var c = r.c, tapd = r.d ? ' data-act="kpi" data-k="' + esc(k) + '" data-d="' + esc(r.d) + '"' : '';
      return '<div class="card ra ' + (r.d ? 'tap' : '') + '"' + tapd + '><div class="mh"><b>' + esc(r.name) + '</b><span class="mp ' + tone(c.mtd) + '">' + fmtP(c.mtd) + '</span></div>' +
        '<div class="hint">' + esc(r.sub) + '</div>' + barHtml(c, h.pace) +
        '<div class="mg"><div><small>Target</small><b>' + fmtV(c.tg, u) + '</b></div><div><small>Achievement</small><b>' + fmtV(c.ach, u) + '</b></div>' +
        '<div><small>Achievement %</small><b>' + fmtP(c.pct) + '</b></div><div><small>Remaining</small><b>' + fmtV(c.rem, u) + '</b></div>' +
        (c.ld !== undefined && c.ld !== null ? '<div><small>Last day</small><b>' + fmtV(c.ld, u) + '</b></div>' : '') + '</div>' +
        (r.d ? '<div class="go2">RA-wise details ›</div>' : '') + '</div>';
    }).join('') : '<div class="empty">No data.</div>') + '</div>';
}

function vDayEnd() {
  var de = (boot && boot.dayEnd) || { fields: [], ras: [] }, u = boot.user || {};
  if (!u.setup) return hdr('Day End Report') + '<div class="pad"><div class="card center"><p class="hint">Your account is not set up yet. Please ask your admin.</p></div></div>' + navbar('dayend');
  if (!de.ras.length || !de.fields.length) return hdr('Day End Report') + '<div class="pad"><div class="empty">No RAs or fields to report yet.</div></div>' + navbar('dayend');
  var sent = de.today || {}, ras = de.ras, head = '', warn = '';
  if (u.om) {
    var list = de.dss || [];
    head = '<div class="field"><label>DSS</label><select class="inp" id="de-dss"><option value="">Pick a DSS…</option>' +
      list.map(function (d) { return '<option value="' + esc(d.id) + '"' + (ui.deDss === d.id ? ' selected' : '') + '>' + esc(d.name) + (de.absent && de.absent[d.id] ? ' (absent)' : '') + '</option>'; }).join('') + '</select></div>';
    if (!ui.deDss) return hdr('Day End Report') + offlineBanner() + '<div class="pad"><p class="hint">Fill the report for a DSS who is absent today. Pick the DSS first.</p>' + head + '</div>' + navbar('dayend');
    var ab = deAbsent();
    head += '<button class="abs ' + (ab ? 'on' : '') + '" data-act="deabs"><span class="dot"></span><span>This DSS is absent today</span></button>';
    if (!ab) warn = '<div class="err">This DSS is not marked absent. A DSS normally sends their own report.</div>';
    ras = ras.filter(function (r) { return r.dss === ui.deDss; });
  }
  return hdr('Day End Report') + offlineBanner() + '<div class="pad"><p class="hint">' + (u.om ? 'Fill the numbers for this DSS, RA by RA (' : 'Today\'s numbers, RA by RA (') + esc(de.date) + '). Write 0 if none.</p>' + head + warn + deForm(de) +
    (ui.deMsg ? '<div class="' + (/^✓/.test(ui.deMsg) ? 'okm' : 'err') + '">' + esc(ui.deMsg) + '</div>' : '') +
    '<button class="btn ' + (ui.deBusy ? 'off' : '') + '" data-act="desend">' + (ui.deBusy ? 'Saving…' : 'Save & next RA') + '</button></div>' + navbar('dayend');
}
function deAbsent() {
  var de = boot.dayEnd || {};
  if (ui.deAbs && ui.deAbs[ui.deDss] !== undefined) return ui.deAbs[ui.deDss];
  return !!(de.absent && de.absent[ui.deDss]);
}

function listItems() {
  var q = ui.search.trim().toLowerCase(), vt = visitedToday();
  return agents().filter(function (a) {
    if (q && (a.shop + ' ' + a.name + ' ' + a.w).toLowerCase().indexOf(q) < 0) return false;
    if (ui.filter === 'new') { var nn = newUnvisited().map(function (x) { return x.w; }); return nn.indexOf(a.w) >= 0; }
    if (ui.filter === 'pending') return !vt[a.w];
    if (ui.filter === 'done') return !!vt[a.w];
    if (ui.dssF && a.dss !== ui.dssF) return false;
    return true;
  });
}
function listHtml() {
  var items = listItems(), vt = visitedToday();
  if (!items.length) return '<div class="empty">No outlets found.</div>';
  return items.slice(0, 300).map(function (a) {
    return '<button class="ag ' + (a.active ? '' : 'inactive') + '" data-act="open" data-w="' + esc(a.w) + '"><div class="t"><span class="n">' + esc(a.shop || a.name || a.w) + '</span>' +
      (vt[a.w] ? '<span class="pill ok">✓ Today</span>' : '') + '</div><div class="s">' + esc(a.w) + ' ' + agentPills(a) + '</div></button>';
  }).join('') + (items.length > 300 ? '<div class="hint center">Showing 300 of ' + items.length + '. Use search.</div>' : '');
}
function historyHtml(w) {
  var rows = [];
  queue.forEach(function (q) { if (!w || q.agent === w) rows.push({ t: q.clientTime, shop: q.shop, st: q.status, wait: true }); });
  failed.forEach(function (q) { if (!w || q.agent === w) rows.push({ t: q.clientTime, shop: q.shop, st: q.status, bad: true }); });
  ((boot && boot.history) || []).forEach(function (h) { if (!w || h.w === w) rows.push({ t: h.t, shop: h.shop, st: h.st }); });
  if (!rows.length) return '<div class="empty">No visits yet.</div>';
  return rows.map(function (r) {
    return '<div class="card"><b>' + esc(r.shop) + '</b><div class="hint">' + esc(r.t) + ' · ' + esc(STATUS_LABEL[r.st] || r.st) + '</div>' +
      (r.wait ? '<span class="pill wait">Waiting to upload</span>' : r.bad ? '<span class="pill red">Not uploaded</span>' : '<span class="pill ok">Uploaded</span>') + '</div>';
  }).join('');
}
function vOutlets() {
  var tabs = '<div class="tabs"><button class="' + (ui.otab === 'list' ? 'on' : '') + '" data-act="otab" data-t="list">My List</button>' +
    '<button class="' + (ui.otab === 'hist' ? 'on' : '') + '" data-act="otab" data-t="hist">History</button></div>';
  var body;
  if (ui.otab === 'hist') body = '<div class="pad">' + historyHtml() + '</div>';
  else {
    body = '<div class="pad"><input class="search" id="search" placeholder="Search by name or number..." value="' + esc(ui.search) + '">' +
      (isMulti() ? '<select class="inp" id="dssf"><option value="">All DSS</option>' + Object.keys((boot.names && boot.names.dss) || {}).sort(function (x, y) { return dssName(x) < dssName(y) ? -1 : 1; }).map(function (id) {
        return '<option value="' + esc(id) + '"' + (ui.dssF === id ? ' selected' : '') + '>' + esc(dssName(id)) + '</option>'; }).join('') + '</select>' : '') +
      ((boot.user && boot.user.om) ? '' : '<div class="chips">' + [['all', 'All'], ['new', 'New · not visited'], ['pending', 'Not visited today'], ['done', 'Visited today']].map(function (c) {
        return '<button class="chip ' + (ui.filter === c[0] ? 'on' : '') + '" data-act="filter" data-f="' + c[0] + '">' + c[1] + '</button>';
      }).join('') + '</div>') + '<div id="list">' + listHtml() + '</div></div>';
  }
  return hdr('Outlets') + offlineBanner() + tabs + body + navbar('outlets');
}

function agentHead(a) {
  return '<div class="agcard"><div class="t"><span>' + esc(a.shop || a.name) + '</span><a class="call" href="tel:' + esc(a.w) + '">📞</a></div>' +
    '<div class="s">' + esc(a.w) + ' ' + agentPills(a) + '</div>' + (a.addr ? '<div class="s">' + esc(a.addr) + '</div>' : '') +
    '<div class="s ra">RA: <b>' + esc(raNames()[a.ra] || '-') + '</b> · ' + esc(a.ra || '-') + '</div></div>';
}
function vVisit() {
  var a = agentBy(route.w); if (!a) return hdr('Visit', true) + '<div class="empty">Outlet not found.</div>';
  var d = draft(a.w);
  var om = !!(boot.user && boot.user.om);
  var tabs = '<div class="tabs">' + (om ? [['live', 'Today'], ['mtd', 'MTD']] : [['tasks', 'Tasks'], ['live', 'Today'], ['mtd', 'MTD'], ['hist', 'History']]).map(function (t) {
    return '<button class="' + (ui.vtab === t[0] ? 'on' : '') + '" data-act="vtab" data-t="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div>';
  var body = '';
  if (ui.vtab === 'live') {
    body = '<div class="pad">' + liveHtml(a) + '</div>';
  } else if (ui.vtab === 'mtd') {
    body = '<div class="pad">' + mtdHtml(a) + '</div>';
  } else if (ui.vtab === 'hist') {
    body = '<div class="pad">' + historyHtml(a.w) + '</div>';
  } else {
    var open = d.status === 'Open', rows = '';
    rows += '<button class="task ' + (d.status ? 'done' : '') + '" data-act="task" data-k="status"><div class="tt"><b>Outlet Status</b><small>' + (d.status ? esc(STATUS_LABEL[d.status]) : 'Pending') + '</small></div><span class="go">›</span></button>';
    rows += '<button class="task ' + (d.gps ? 'done' : '') + '" data-act="task" data-k="gps"><div class="tt"><b>Verify Location</b><small>' + (d.gps ? 'Preview only' : 'Pending') + '</small></div><span class="go">›</span></button>';
    sections().forEach(function (sec) {
      var ss = sectionState(sec, d), skip = d.status && !open;
      rows += '<button class="task ' + (skip ? 'skip' : ss.complete ? 'done' : '') + '" data-act="task" data-k="sec:' + esc(sec.name) + '"' + (skip ? ' disabled' : '') + '><div class="tt"><b>' + esc(sec.name) + '</b><small>' +
        (skip ? 'Not needed' : ss.complete ? 'Done' : ss.missing ? ss.missing + ' to answer' : 'Pending') + '</small></div><span class="go">›</span></button>';
    });
    body = '<div class="pad"><div class="card" style="padding:4px 12px">' + rows + '</div><button class="btn" data-act="upload">Upload</button></div>';
  }
  return hdr('Visit Outlet', true) + agentHead(a) + tabs + body;
}

function liveHtml(a) {
  var L = liveOf(a.w), asOf = boot.config && boot.config.liveAsOf;
  if (!L) return '<div class="empty">No live data for this outlet yet.' + (asOf ? '<br><small>Live data as of ' + esc(asOf) + '</small>' : '') + '</div>';
  function tl(l, v, cls) { return '<div class="lt ' + (cls || '') + '"><small>' + l + '</small><b>' + v + '</b></div>'; }
  var strike = L.strike === 1 || L.strike === true;
  var req = L.req && L.req.length ? esc(L.req[0]) + ' ' + fmtV(L.req[1]) : '-';
  return '<div class="hint" style="margin-bottom:8px">Live · as of ' + esc(asOf || '-') + '</div><div class="lg">' +
    tl('Cash In', fmtV(L.ci)) + tl('Cash Out', fmtV(L.co)) + tl('Lifting', fmtV(L.lift)) + tl('Refund', fmtV(L.ref)) +
    tl('B2B count', fmtV(L.cnt, 'cnt')) + tl('Net B2B', fmtV(L.net)) +
    tl('Strike (≥ 5,000)', strike ? '✓ Yes' : 'No', strike ? 'g' : '') + tl('B2B required', req, req === '-' ? '' : 'a') + '</div>';
}
function mtdHtml(a) {
  var k = a.kpi;
  if (!k) return '<div class="empty">No MTD data for this outlet yet.</div>';
  var pace = k.pace, out = '';
  if (k.tr) out += metricHtml(Object.assign({ label: 'Transaction', u: 'amt' }, k.tr), pace);
  if (k.b2b) {
    var b = k.b2b;
    out += '<div class="card mc"><div class="mh"><b>B2B</b></div><div class="mg">' +
      [['Lifting', b.lift], ['Refund', b.ref], ['Average Total B2B', b.avgT], ['Average Net B2B', b.avgN]].map(function (r) {
        return '<div><small>' + r[0] + '</small><b>' + fmtV(r[1]) + '</b></div>'; }).join('') + '</div></div>';
  }
  if (k.reg) out += metricHtml(Object.assign({ label: 'Registration', u: 'cnt' }, k.reg), pace);
  if (k.sav) out += metricHtml(Object.assign({ label: 'Savings', u: 'amt' }, k.sav, { ld: null }), pace);
  if (k.pb) out += metricHtml(Object.assign({ label: 'Paybill', u: 'cnt' }, k.pb), pace);
  return out + '<p class="hint center">Month so far' + (pace != null ? ' · ' + fmtP(pace) + ' of the month gone' : '') + '</p>';
}

function qHtml(q, d) {
  var v = d.answers[q.id], h = '<div class="q"><div class="qt">' + esc(q.q) + (q.req ? ' <span class="req">*</span>' : '') + '</div>';
  if (q.type === 'yesno') {
    h += '<div class="yn">' + ['Yes', 'No'].map(function (o) {
      return '<button class="yb ' + (v === o ? 'on' : '') + '" data-act="ans" data-q="' + esc(q.id) + '" data-v="' + o + '">' + (o === 'Yes' ? 'হ্যাঁ' : 'না') + '</button>'; }).join('') + '</div>';
  } else if (q.type === 'choice' || q.type === 'multi') {
    var multi = q.type === 'multi', cur = multi ? (Array.isArray(v) ? v : []) : v;
    h += q.opts.map(function (o) {
      var on = multi ? cur.indexOf(o) >= 0 : cur === o;
      return '<button class="opt ' + (multi ? 'multi ' : '') + (on ? 'on' : '') + '" data-act="ans" data-q="' + esc(q.id) + '" data-v="' + esc(o) + '"><span class="dot"></span><span>' + esc(o) + '</span></button>';
    }).join('');
  } else if (q.type === 'number') {
    h += '<input class="inp" type="number" inputmode="decimal" data-bind="ans" data-q="' + esc(q.id) + '" value="' + esc(v || '') + '">';
  } else {
    h += '<textarea class="inp" maxlength="300" data-bind="ans" data-q="' + esc(q.id) + '">' + esc(v || '') + '</textarea>';
  }
  return h + '</div>';
}

function vTask() {
  var a = agentBy(route.w); if (!a) return hdr('Visit', true);
  var d = draft(a.w), k = route.task, title, body = '', foot = '<button class="btn" data-act="back">Done</button>';
  if (k === 'status') {
    title = 'Outlet Status';
    body = '<div class="card">' + ['Open', 'Closed', 'NotFound'].map(function (s) {
      return '<button class="opt ' + (d.status === s ? 'on' : '') + '" data-act="status" data-v="' + s + '"><span class="dot"></span><span>' + STATUS_LABEL[s] + '</span></button>'; }).join('') + '</div>';
  } else if (k === 'gps') {
    title = 'Verify Location';
    var g = d.gps, g2 = ui.gps;
    body = '<div class="card gps"><div class="pin">📍</div>' +
      (g2.busy ? '<div class="spin"></div><p>Getting your location…</p>' :
        g ? '<p><b>Preview</b></p><p class="hint">View only: no location is read on this page</p>' +
          (g.acc > ((boot.config && boot.config.minAccuracy) || 100) ? '<p class="err">Low accuracy. Move to an open area and check in again.</p>' : '') +
          (awayPending(g) ? '<div class="awaybox"><p><b>আপনি লোকেশন থেকে ' + g.far + ' মিটার দূরে আছেন।</b></p><p>আপনি কি এই চেক-ইন নিশ্চিত করছেন?</p>' +
            '<button class="btn small" data-act="awayyes">হ্যাঁ, নিশ্চিত করছি</button> <button class="btn ghost small" data-act="awayno">না, আবার চেষ্টা করব</button></div>' :
            (g.far > awayLimit() ? '<p class="hint">আপনি ' + g.far + ' মিটার দূর থেকে নিশ্চিত করেছেন</p>' : '') + '<button class="btn ghost small" data-act="checkin">Check in again</button>') :
          '<p>Tap the button below to check in at this outlet.</p><button class="btn small" data-act="checkin">Check In</button>') +
      (g2.err ? '<div class="err">' + esc(g2.err) + '</div>' : '') +
      (g2.loc ? '<button class="btn ghost small" data-act="' + (g2.loc === 'perm' ? 'locappset' : 'locsettings') + '">' + (g2.loc === 'perm' ? 'Open app settings' : 'Open location settings') + '</button>' : '') + '</div>';
    if (!g || awayPending(g)) foot = '';
  } else {
    var name = k.slice(4), sec = sections().filter(function (s) { return s.name === name; })[0];
    title = name;
    body = '<div class="card">' + (sec ? sec.qs.filter(function (q) { return visibleQ(q, d.answers); }).map(function (q) { return qHtml(q, d); }).join('') : '') + '</div>';
    foot = '<button class="btn" data-act="secdone">Next</button>';
  }
  return hdr(title, true) + agentHead(a) + '<div class="pad">' + body + foot + '</div>';
}

function render() {
  var h;
  if (ui.needLoc && APP_ROUTES.indexOf(route.n) >= 0) { $app.innerHTML = vLocGate(); return; }
  switch (route.n) {
    case 'boot': h = vBoot(); break;
    case 'fatal': h = vFatal(); break;
    case 'noNet': h = vNoNet(); break;
    case 'register': h = vRegister(); break;
    case 'wait': h = vWait(); break;
    case 'home': h = boot && boot.status === 'Approved' ? vHome() : vBoot(); break;
    case 'pin': h = vPin(); break;
    case 'newpin': h = vNewPin(); break;
    case 'svc': h = vSvc(); break;
    case 'svclist': h = vSvcList(); break;
    case 'outlets': h = vOutlets(); break;
    case 'dayend': h = boot && boot.status === 'Approved' ? vDayEnd() : vBoot(); break;
    case 'team': h = boot && boot.status === 'Approved' ? vTeam() : vBoot(); break;
    case 'follow': h = boot && boot.status === 'Approved' ? vFollow() : vBoot(); break;
    case 'kpi': h = vKpi(); break;
    case 'visit': h = vVisit(); break;
    case 'task': h = vTask(); break;
    default: h = vBoot();
  }
  var y = window.scrollY;
  $app.innerHTML = h;
  if (route._keepScroll) window.scrollTo(0, y);
}
function rerender() { route._keepScroll = true; render(); route._keepScroll = false; }

/* ---------------------------------------------------------------- actions */
function upload() {
  var a = agentBy(route.w), d = draft(a.w), miss = [];
  if (!d.status) miss.push('Outlet Status');
  if (!d.gps || awayPending(d.gps)) miss.push('Verify Location');
  if (d.status === 'Open') sections().forEach(function (s) { if (sectionState(s, d).missing) miss.push(s.name); });
  if (miss.length) return toast('Please complete: ' + miss.join(', '));
  var ans = {};
  if (d.status === 'Open') ((boot && boot.questions) || []).forEach(function (q) {
    if (visibleQ(q, d.answers) && answered(d.answers[q.id])) ans[q.id] = d.answers[q.id];
  });
  queue.push({ id: uuid(), agent: a.w, shop: a.shop || a.name, status: d.status, lat: d.gps.lat, lng: d.gps.lng, acc: d.gps.acc, awayOk: !!(d.gps.far > awayLimit() && d.gps.awayOk), clientTime: nowDhaka(), answers: ans });
  save('queue', queue);
  delete drafts[draftKey(a.w)]; saveDrafts();
  toast('Saved. Uploading…');
  ui.vtab = 'tasks';
  nav({ n: 'outlets' }, true); history.replaceState({ r: { n: 'outlets' } }, '');
  syncQueue().then(function () { if (!queue.length) toast('Uploaded ✓'); else toast('Saved. Will upload when internet is back.'); });
}

var actions = {
  back: function () { history.back(); },
  tab: function (el) { ui.vtab = (boot.user && boot.user.om) ? 'live' : 'tasks'; ui.deMsg = ''; if (el.dataset.t === 'outlets' && ui.filter === 'new' && route.n !== 'home') ui.filter = 'all'; nav({ n: el.dataset.t }, true); if (el.dataset.t === 'team' && Date.now() - ui.lastBoot > 30000) refreshBoot(true).then(function () { if (route.n === 'team') rerender(); }).catch(function () {}); },
  otab: function (el) { ui.otab = el.dataset.t; render(); },
  filter: function (el) { ui.filter = el.dataset.f; render(); },
  vtab: function (el) { ui.vtab = el.dataset.t; render(); },
  kpi: function (el) { nav({ n: 'kpi', k: el.dataset.k, d: el.dataset.d || '' }); },
  newo: function () { ui.filter = 'new'; ui.otab = 'list'; nav({ n: 'outlets' }, true); },
  desend: function () {
    if (ui.deBusy) return;
    if (VIEW_ONLY) { ui.deMsg = 'View only: Day End is not sent from this page.'; return rerender(); }
    var de = boot.dayEnd, om = !!(boot.user && boot.user.om), items = [];
    if (om && !ui.deDss) { ui.deMsg = 'Pick a DSS first.'; return rerender(); }
    var ras = deRas(), w = deCur(ras), vals = {}, miss = [], bad = [];
    de.fields.forEach(function (f) {
      if (DE_AUTO.indexOf(f.key) >= 0) return;
      var v = String(deVal(w, f.key)).trim();
      if (v !== '') { vals[f.key] = v; if (f.type !== 'text' && !(Number(v) >= 0)) bad.push(DE_LABEL[f.key] || f.label); }
      else if (DE_TYPED.indexOf(f.key) >= 0) miss.push(DE_LABEL[f.key] || f.label);
    });
    if (miss.length) { ui.deMsg = 'Please fill (0 if none): ' + miss.join(', '); return rerender(); }
    if (bad.length) { ui.deMsg = 'Numbers only: ' + bad.join(', '); return rerender(); }
    var auto = deAuto(w);
    de.fields.forEach(function (f) { if (auto[f.key] != null) vals[f.key] = String(auto[f.key]); });
    items.push({ ra: w, values: vals });
    ui.deBusy = true; ui.deMsg = ''; rerender();
    var absent = om && deAbsent(), body = { date: de.date, items: items };
    if (om) { body.dssId = ui.deDss; body.absent = absent; }
    api('submit_dayend', body, 40000).then(function (r) {
      ui.deBusy = false;
      de.today = de.today || {};
      items.forEach(function (it) { de.today[it.ra] = it.values; });
      var left = ras.filter(function (x) { return !deSent(x.w); });
      ui.deMsg = left.length ? '✓ Saved. Next RA is open.' : '✓ All ' + ras.length + ' RA saved.';
      if (left.length) ui.deRa = left[0].w;
      if (om) { de.absent = de.absent || {}; if (absent) de.absent[ui.deDss] = 1; else delete de.absent[ui.deDss]; }
      save('boot', boot); rerender(); toast('Saved ✓');
    }).catch(function (e) {
      ui.deBusy = false;
      ui.deMsg = e && e.offline ? 'No internet. Your numbers are saved on this phone — send again when online.' : (e && (e.server || e.fatal)) || 'Error';
      rerender();
    });
  },
  open: function (el) { ui.vtab = (boot.user && boot.user.om) ? 'live' : 'tasks'; nav({ n: 'visit', w: el.dataset.w }); },
  task: function (el) { nav({ n: 'task', w: route.w, task: el.dataset.k }); },
  refresh: function () { toast('Refreshing…'); refreshBoot().then(function () { rerender(); toast(ui.offline ? 'Offline. Showing saved data.' : 'Updated'); }).catch(function () { toast('No internet'); }); },
  sync: function () { toast('Uploading…'); syncQueue().then(function () { toast(queue.length ? 'No internet yet' : 'Uploaded ✓'); }); },
  clearfailed: function () { failed = []; save('failed', failed); render(); },
  retry: function () { start(); },
  role: function (el) { ui.rp = readPin(); profile = Object.assign({}, profile, readForm(), { role: el.dataset.v }); render(); },
  register: function () {
    var f = readForm(), pn = readPin(); f.role = (profile && profile.role) || '';
    var err = '';
    if (!f.name) err = 'Please enter your name.';
    else if (!/^01\d{9}$/.test(f.wallet)) err = 'Phone number must be 11 digits starting with 01.';
    else if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.gmail)) err = 'Please enter a valid Gmail address.';
    else if (!/^\d{4}$/.test(pn.pin)) err = 'The PIN must be exactly 4 digits.';
    else if (pn.pin !== pn.pin2) err = 'The two PINs are not the same.';
    else if (!f.role) err = 'Please choose DSS, RA or OM.';
    profile = Object.assign({}, profile, f); ui.err = err; ui.rp = pn;
    if (err) return render();
    var h = pinHash(pn.pin);
    api('register', Object.assign({ pinHash: h }, f)).then(function () { save('profile', profile); save('pinh', h); save('pintries', 0); ui.rp = {}; ui.err = ''; ui.locked = false; start(); })
      .catch(function (e) { ui.err = e && e.offline ? 'No internet. Please try again.' : (e && (e.server || e.fatal)) || 'Error'; render(); });
  },
  pk: function (el) {
    var d = el.dataset.d;
    if (route.n === 'newpin') {
      var np = ui.np; if (np.cur.length >= 4) return; np.cur += d; ui.pinErr = '';
      if (np.cur.length < 4) return render();
      if (np.step === 1) { np.first = np.cur; np.cur = ''; np.step = 2; return render(); }
      if (np.cur !== np.first) { ui.np = { step: 1, first: '', cur: '' }; ui.pinErr = 'The PINs were not the same. Start again.'; return render(); }
      var h = pinHash(np.cur);
      ui.pinErr = ''; np.busy = true; render();
      api('set_pin', { pinHash: h, oldHash: (boot && boot.user && boot.user.pinHash) || '' }).then(function () {
        save('pinh', h); save('pintries', 0);
        boot.user.pinSet = true; boot.user.pinHash = h; save('boot', boot);
        ui.locked = false; ui.np = { step: 1, first: '', cur: '' }; toast('PIN saved ✓'); start(true); locGate();
      }).catch(function (e) {
        ui.np = { step: 1, first: '', cur: '' };
        ui.pinErr = e && e.offline ? 'No internet. Connect and try again.' : (e && (e.server || e.fatal)) || 'Error'; render();
      });
      return;
    }
    if (ui.pin.length >= 4) return;
    ui.pin += d; ui.pinErr = '';
    if (ui.pin.length < 4) return render();
    var ok = pinHash(ui.pin) === expectedHash();
    ui.pin = '';
    if (ok) {
      save('pintries', 0); ui.locked = false;
      route = { n: 'boot' }; render();      // PIN > Loading > Home with fresh data
      return start(true);
    }
    var t = load('pintries', 0) + 1; save('pintries', t);
    if (t >= 5) { api('pin_locked').catch(function () {}); }
    ui.pinErr = t >= 5 ? '' : 'Wrong PIN. ' + (5 - t) + ' tr' + (5 - t === 1 ? 'y' : 'ies') + ' left.';
    render();
  },
  pkdel: function () {
    if (route.n === 'newpin') ui.np.cur = ui.np.cur.slice(0, -1); else ui.pin = ui.pin.slice(0, -1);
    render();
  },
  pincheck: function () {
    refreshBoot().then(function (b) {
      if (b && b.user && !b.user.pinSet) { save('pintries', 0); ui.np = { step: 1, first: '', cur: '' }; nav({ n: 'newpin' }, true); }
      else toast('Not reset yet. Ask your admin.');
    }).catch(function () { toast('No internet'); });
  },
  htab: function (el) { ui.htab = el.dataset.t; render(); },
  ffgo: function (el) { ui.ffDss = el.dataset.d; ui.ffSub = Number(el.dataset.t); render(); window.scrollTo(0, 0); },
  ffsub: function (el) { ui.ffSub = Number(el.dataset.t); render(); window.scrollTo(0, 0); },
  ffprev: function (el) { ffPreview(ffMsgs[el.dataset.n]); },
  ffcopy: function (el) { ffCopy(ffMsgs[el.dataset.n]); },
  ffwa: function (el) { window.open('https://wa.me/?text=' + encodeURIComponent(ffMsgs[el.dataset.n]), '_blank'); },
  svc: function (el) { nav({ n: 'svc', d: el.dataset.d }); },
  svclist: function (el) { nav({ n: 'svclist', m: el.dataset.m || 'rem', d: el.dataset.d || '', ra: el.dataset.ra || '', dh: el.dataset.dh || '' }); },
  svcmode: function (el) { route.m = el.dataset.m; rerender(); },
  savepic: function () { toast('Making the picture…'); savePicture().catch(function (e) { toast('Could not make the picture' + (e && e.message ? ': ' + e.message : '')); }); },
  deabs: function () { ui.deAbs[ui.deDss] = !deAbsent(); rerender(); },
  status: function (el) { draft(route.w).status = el.dataset.v; saveDrafts(); rerender(); },
  locon: function () {
    ui.locMsg = 'Please wait…'; rerender();
    locEnsure().then(function (r) {
      if (r.ok) { ui.needLoc = false; ui.locMsg = ''; ui.locWhy = ''; return render(); }
      ui.locWhy = r.why; ui.locMsg = r.why === 'perm' ? 'Location permission is off. Tap "Open app settings", then allow Location.' : 'Location is still off.'; render();
    });
  },
  locsettings: function () { var c = nativeCap(); if (c) plug(c, 'LocationEnable').openSettings().catch(function () {}); },
  locappset: function () { var c = nativeCap(); if (c) plug(c, 'LocationEnable').openAppSettings().catch(function () {}); },
  awayyes: function () { var g = draft(route.w).gps; if (g) { g.awayOk = true; saveDrafts(); } rerender(); },
  awayno: function () { delete draft(route.w).gps; saveDrafts(); ui.gps = { busy: false, err: '' }; rerender(); },
  checkin: function () {
    if (VIEW_ONLY) { draft(route.w).gps = { lat: 0, lng: 0, acc: 0, t: Date.now(), demo: true }; saveDrafts(); ui.gps = { busy: false, err: '' }; rerender(); return; }
    ui.gps = { busy: true, err: '' }; rerender();
    bestPos().then(function (p) {
      var ag = agentBy(route.w);
      if (ag && ag.hl != null && ag.hn != null && ag.hl !== 0 && ag.hn !== 0) p.far = distM(ag.hl, ag.hn, p.lat, p.lng);
      draft(route.w).gps = p; saveDrafts(); ui.gps = { busy: false, err: '' }; rerender(); })
      .catch(function (e) { ui.gps = { busy: false, err: (e && e.message) || 'Could not get location.', loc: e && e.loc }; rerender(); });
  },
  ans: function (el) {
    var d = draft(route.w), id = el.dataset.q, v = el.dataset.v;
    var q = boot.questions.filter(function (x) { return x.id === id; })[0];
    if (q && q.type === 'multi') {
      var cur = Array.isArray(d.answers[id]) ? d.answers[id].slice() : [], i = cur.indexOf(v);
      if (i >= 0) cur.splice(i, 1); else cur.push(v);
      d.answers[id] = cur;
    } else d.answers[id] = (d.answers[id] === v && q && q.type === 'choice') ? '' : v;
    saveDrafts(); rerender();
  },
  secdone: function () {
    var d = draft(route.w), name = route.task.slice(4);
    d.touched = d.touched || {}; d.touched[name] = 1; saveDrafts();
    var sec = sections().filter(function (s) { return s.name === name; })[0];
    if (sec && sectionState(sec, d).missing) return toast('Please answer the questions marked *');
    history.back();
  },
  upload: function () { toast('View only: nothing is saved from this page.'); }
};
function readPin() {
  var g = function (id) { var e = document.getElementById(id); return e ? e.value.replace(/\D/g, '').slice(0, 4) : ''; };
  return { pin: g('r-pin'), pin2: g('r-pin2') };
}
function readForm() {
  var g = function (id) { var e = document.getElementById(id); return e ? e.value.trim() : ''; };
  return { name: g('r-name'), wallet: g('r-wallet').replace(/\D/g, ''), gmail: g('r-gmail') };
}

$app.addEventListener('click', function (ev) {
  var el = ev.target.closest('[data-act]');
  if (!el || el.disabled) return;
  var fn = actions[el.dataset.act];
  if (fn) { ev.preventDefault(); fn(el); }
});
$app.addEventListener('input', function (ev) {
  var t = ev.target;
  if (t.id === 'search') { ui.search = t.value; var l = document.getElementById('list'); if (l) l.innerHTML = listHtml(); return; }
  if (t.dataset && t.dataset.bind === 'ans') {
    var d = draft(route.w); d.answers[t.dataset.q] = t.value; saveDrafts();
  }
  if (t.dataset && t.dataset.bind === 'de') {
    var dr = deDraft(); dr[t.dataset.ra] = dr[t.dataset.ra] || {}; dr[t.dataset.ra][t.dataset.k] = t.value; save('dedraft', dedraft);
  }
});
$app.addEventListener('change', function (ev) {
  var t = ev.target;
  if (t.id === 'de-dss') { ui.deDss = t.value; ui.deRa = ''; ui.deMsg = ''; return rerender(); }
  if (t.id === 'de-ra') { ui.deRa = t.value; ui.deMsg = ''; return rerender(); }
  if (t.id === 'ffdss') { ui.ffDss = t.value; return rerender(); }
  if (t.id === 'dssf') { ui.dssF = t.value; return rerender(); }
  if (t.dataset && t.dataset.bind === 'ans') {
    var id = t.dataset.q;
    if (((boot && boot.questions) || []).some(function (q) { return q.showIf && q.showIf.indexOf(id) >= 0; })) rerender();
  }
});
document.addEventListener('visibilitychange', function () {
  if (document.visibilityState !== 'visible' || !profile || !boot || boot.status !== 'Approved') return;
  if (!ui.locked) locGate();
  if (!ui.locked && Date.now() - ui.lastBoot > 5 * 60 * 1000) refreshBoot(false, 30000).then(function () { if (['home', 'outlets', 'dayend', 'follow', 'team', 'kpi', 'svc', 'svclist'].indexOf(route.n) >= 0) rerender(); if (ui.offline) { retryN = 0; retryBoot(); } }).catch(function () {});
  syncQueue();
});
window.addEventListener('online', function () { syncQueue(); });
var hiddenAt = 0;
document.addEventListener('visibilitychange', function () {
  if (document.visibilityState === 'hidden') { hiddenAt = Date.now(); return; }
  if (!hiddenAt || !profile || !boot || boot.status !== 'Approved' || ui.locked || !expectedHash()) return;
  if (Date.now() - hiddenAt > 20000) { ui.locked = true; ui.pin = ''; ui.pinErr = ''; start(); }
});
setInterval(function () { if (queue.length && boot && boot.status === 'Approved') syncQueue(); }, 60000);

/* ------------------------------------------------------------------ launch */
try { history.replaceState({ r: { n: 'boot' } }, ''); } catch (e) { /* ignore */ }
render();
if (!STORE_OK) { ui.wait = 'This iPhone is not letting the page keep your login inside the Google frame, so nothing was registered. Nothing is wrong with your data. Tell Claude what you see.'; route = { n: 'fatal' }; render(); }
else start();
window.DSS_OK = 1;   // tells loader.js that these screens started

})();
