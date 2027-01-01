// access.js: "Home Screen only, by request" (Neil, 2026-12-09; boards: Mockups/Home Screen invite v4).
// OFF until ACCESS_ON is true (or a phone opens the site once with ?gate=1 for testing; ?gate=0 turns that off).
// Off, nothing here runs and flo.js reads Firebase exactly as before.
// On: 1) a phone? (else "for phones")  2) opened from the Home Screen? (else how to add it, from Safari on iPhone or Chrome on Android)
//     3) this icon approved? Each icon signs in to Firebase anonymously (its own private ID); the database answers only approved IDs.
// Only the owner (Neil; /owner, set on the Mac, never from a phone) sees People: requests, Quick add, turn off.
'use strict';
const ACC = (() => {
  const ACCESS_ON = true; // switch on only after Neil turns on Anonymous sign-in and the access rules are deployed (Event Tracker/CLAUDE.md)
  const KEY = 'AIzaSyBJMA-YWD8Z-26xBVsluAbWZ2h3bhj2RaA'; // Firebase Web API key (web app "MatSideLIVE", registered by Neil 2026-12-09); public by design, safe in the page
  const FB = 'https://mat-side-live-default-rtdb.firebaseio.com';
  const SITE = 'https://matsidelive.github.io/';
  const HOWTO = { ios: 'https://support.apple.com/guide/iphone/open-as-web-app-iphea86e5236/ios', android: 'https://support.google.com/chrome/answer/9658361?hl=en&co=GENIE.Platform%3DAndroid' };
  const QA_MS = 10 * 6e4; // a Quick add window lasts 10 minutes and lets in one person
  const E = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ls = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };

  const on = (() => {
    try { const q = new URLSearchParams(location.search).get('gate'); if (q === '1') localStorage.setItem('msl_gate', '1'); if (q === '0') localStorage.removeItem('msl_gate'); return ACCESS_ON || localStorage.getItem('msl_gate') === '1'; } catch (e) { return ACCESS_ON; }
  })();

  const API_KEY = KEY || (!ACCESS_ON && on ? (() => { try { return localStorage.getItem('msl_gate_key') || ''; } catch (e) { return ''; } })() : ''); // testing only, before the key is set

  // ---------- Which phone and browser ----------
  const ua = navigator.userAgent || '';
  const iPadOS = /Macintosh/.test(ua) && (navigator.maxTouchPoints || 0) > 1; // iPads say "Mac" but have a touch screen
  const iphone = (/iPhone|iPod/.test(ua) && !/iPad/.test(ua)) || (iPadOS && Math.min(window.screen.width, window.screen.height) < 600); // an iPhone with Safari's Request Desktop Website on says "Mac" too (Logan, 2026-12-10, got the computer page); iPads are 744+ wide
  const android = /Android/i.test(ua);
  const phone = iphone || (android && /Mobile/.test(ua)); // Android tablets leave "Mobile" out
  const os = iphone ? 'ios' : android ? 'android' : 'other';
  // iPads and computers: only Neil's own for now (Neil, 2026-12-14: "can we make it so its only available to me for now?"). A browser tab on one
  // shows "for phones" unless the private link (?desk=1, kept on that browser; ?desk=0 clears it) was opened there; an installed MatSideLIVE on any
  // device goes on to the request, which still needs Neil's Approve.
  const ipad = iPadOS && !iphone || /iPad/.test(ua);
  const desk = (() => { try { const q = new URLSearchParams(location.search).get('desk'); if (q === '1') localStorage.setItem('msl_desk', '1'); if (q === '0') localStorage.removeItem('msl_desk'); return localStorage.getItem('msl_desk') === '1'; } catch (e) { return false; } })();
  // what this device is called on the request screen, the request and Neil's alert (2026-12-14)
  const devName = iphone ? 'iPhone' : ipad ? 'iPad' : android ? (phone ? 'Android phone' : 'Android tablet') : /Windows/.test(ua) ? 'PC' : /Mac/.test(ua) ? 'Mac' : 'computer';
  const dk = /Edg\//.test(ua) ? 'Edge' : (/CriOS|Chrome\//.test(ua) && !/OPR\/|SamsungBrowser|YaBrowser|Vivaldi/.test(ua) && !navigator.brave) ? 'Chrome' : /FxiOS|Firefox\//.test(ua) ? 'Firefox' : /Version\/[\d.]+.*Safari\//.test(ua) ? 'Safari' : '';
  const INAPP = [[/FBAN|FBAV|FB_IAB|FBIOS/, 'Facebook'], [/Instagram/, 'Instagram'], [/GSA\//, 'the Google app'], [/\bLine\//, 'LINE'], [/Snapchat/, 'Snapchat'], [/Twitter|TwitterAndroid/, 'X'], [/LinkedInApp/, 'LinkedIn'], [/GoogleGmail|Gmail/, 'Gmail'], [/Outlook/, 'Outlook'], [/Pinterest/, 'Pinterest'], [/musical_ly|TikTok|BytedanceWebview/, 'TikTok'], [/MicroMessenger/, 'WeChat']];
  const BROWSERS = [[/CriOS/, 'Chrome'], [/FxiOS/, 'Firefox'], [/EdgiOS|EdgA/, 'Edge'], [/OPiOS|OPT\/|OPR\//, 'Opera'], [/DuckDuckGo|Ddg\//, 'DuckDuckGo'], [/SamsungBrowser/, 'Samsung Internet'], [/Firefox/, 'Firefox'], [/YaBrowser/, 'Yandex'], [/UCBrowser/, 'UC Browser'], [/MiuiBrowser/, 'Mi Browser'], [/Vivaldi/, 'Vivaldi']];
  const browser = (() => {
    for (const [re, n] of INAPP) if (re.test(ua)) return { name: n, inapp: true };
    if (navigator.brave) return { name: 'Brave' };
    for (const [re, n] of BROWSERS) if (re.test(ua)) return { name: n };
    if (iphone) return /Safari\//.test(ua) && /Version\//.test(ua) ? { name: 'Safari', ok: true } : { name: '', inapp: true }; // in-app views leave out "Safari/"
    if (android) return /; wv\)/.test(ua) ? { name: '', inapp: true } : /Chrome\/\d/.test(ua) ? { name: 'Chrome', ok: true } : { name: '' };
    return { name: '' };
  })();
  // installed = anything but a normal browser tab: Chrome on a PC can open the installed app in a mode other than standalone (Neil's PC, 2026-12-15:
  // the app window showed the install screen); a browser that doesn't know display-mode at all falls back to the standalone checks
  const standalone = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || (matchMedia('(display-mode: browser)').media !== 'not all' && !matchMedia('(display-mode: browser)').matches);

  // ---------- Signing in (anonymous; one private ID per Home Screen icon) ----------
  let T = ls.get('msl_auth'); // {uid, id, rt, exp}
  const tokenFns = [];
  const keep = (uid, id, rt, secs) => { T = { uid, id, rt, exp: Date.now() + (+secs || 3600) * 1000 }; ls.set('msl_auth', T); tokenFns.forEach(f => { try { f(); } catch (e) {} }); };
  // One sign-in at a time (2026-12-19: Neil's Mac woke at 8:43 with an expired token; ~200 reads each renewed it at once, Google refused
  // most as TOO_MANY_ATTEMPTS, and each refusal made a new ID: 200 new IDs in 0.7 s and the Mac lost its approval).
  let signing = null;
  const signIn = () => signing || (signing = signIn1().finally(() => { signing = null; }));
  async function signIn1() {
    if (!API_KEY) throw Object.assign(new Error('nokey'), { code: 'nokey' });
    if (T?.rt) {
      const r = await fetch(`https://securetoken.googleapis.com/v1/token?key=${API_KEY}`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(T.rt) });
      if (r.ok) { const d = await r.json(); keep(d.user_id, d.id_token, d.refresh_token, d.expires_in); return; }
      // a new ID only when Google says this one is gone; anything else (busy, rate limit, network) keeps the same ID and tries again later
      const e = JSON.stringify(await r.json().catch(() => ({})));
      if (!/INVALID_REFRESH_TOKEN|USER_NOT_FOUND|USER_DISABLED|TOKEN_EXPIRED/.test(e)) throw new Error('signin ' + r.status);
    }
    const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${API_KEY}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"returnSecureToken":true}' });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error('signin'), { code: /CONFIGURATION_NOT_FOUND|OPERATION_NOT_ALLOWED|ADMIN_ONLY|API_KEY/.test(JSON.stringify(d)) ? 'nokey' : 'net' });
    keep(d.localId, d.idToken, d.refreshToken, d.expiresIn);
  }
  async function fresh() { if (!T?.id || Date.now() > T.exp - 5 * 6e4) await signIn(); return T.id; }
  setInterval(() => { if (on && T?.rt && Date.now() > T.exp - 10 * 6e4) signIn().catch(() => {}); }, 6e4); // tokens last an hour; renew ahead
  const q = () => (on && T?.id ? '?auth=' + encodeURIComponent(T.id) : '');
  async function db(method, path, body, extra = '') {
    await fresh();
    const r = await fetch(`${FB}${path}.json${q()}${extra ? (q() ? '' : '?') + extra.replace(/^&/, q() ? '&' : '') : ''}`, { method, cache: 'no-store', signal: AbortSignal.timeout ? AbortSignal.timeout(15000) : undefined, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) });
    if (!r.ok) throw new Error(r.status + ' ' + path);
    return r.json();
  }

  // ---------- State ----------
  // st: check | pc | browser | nokey | neterr | ask | waiting | welcome | no | ready
  const S = { st: on ? 'check' : 'ready', acc: null, req: null, owner: false, err: '', fix: false, busy: false };
  let rerender = () => {}, es = null;
  // DC Wrestling (Neil, 2026-12-26: "a DC Wrestling switch. this will be something i control from the people tab based on the person"): /acc/<uid>/tm === 'davie'
  // means on, written only by an owner's device from the person's page. While on, html carries `dcw`, and a phone loads team.js (the team section: nobody else
  // downloads it). An iPad, Mac or PC loads it only where the big-screen layout is available (wide.js's own test: one of Neil's devices, or ?wide=1 opened
  // there); every other big screen stays as it is (Neil, 2026-12-27). Kept with the last approved check (msl_accok), so it holds with no signal.
  const tmNow = () => (S.acc?.s === 'approved' && S.acc.tm === 'davie' ? 'davie' : '');
  const tmBig = () => { try { const w = localStorage.getItem('msl_wide'); if (w === '0') return false; if (w === '1' || S.ownDev) return true; const k = ls.get('msl_accok'); return !!(k && T && k.uid === T.uid && k.ownDev); } catch (e) { return false; } };
  const tmLoad = () => { if ((!phone && !tmBig()) || document.getElementById('tmjs')) return; const s = document.createElement('script'); s.id = 'tmjs'; s.src = 'team.js' + ((document.querySelector('script[src*="access.js"]')?.getAttribute('src').match(/\?v=\d+/) || [''])[0]); s.onload = () => rerender(); s.onerror = () => s.remove(); document.head.appendChild(s); };
  let tmWas = null;
  function tmApply() { // puts the switch as it stands on this device; true when it changed after the first look
    const t = tmNow(), first = tmWas === null; document.documentElement.classList.toggle('dcw', !!t); if (t) tmLoad();
    if (t === tmWas) return false; tmWas = t;
    const k = ls.get('msl_accok'); if (k && T && k.uid === T.uid && (k.tm || '') !== t) { k.tm = t; ls.set('msl_accok', k); }
    if (!t && typeof TEAM !== 'undefined') TEAM.sync();
    return !first;
  }
  try { if (on && (ls.get('msl_accok') || {}).tm === 'davie' && T && ls.get('msl_accok').uid === T.uid) tmLoad(); } catch (e) {} // on last time: the team section is fetched alongside the app, before the first screen
  function decide() {
    const a = S.acc, r = S.req;
    if (a?.s === 'approved') { if (a.of && !ls.get('msl_in')) ls.set('msl_in', 1); /* another device of someone already in: straight to their My Events, no "You're in" (Neil, 2026-12-14) */ S.st = ls.get('msl_in') ? 'ready' : 'welcome'; seen(); ownerCheck(); return; }
    if (S.fix) { S.st = 'ask'; return; } // fixing a request, or asking again after a No
    if ((a?.s === 'declined' || a?.s === 'off') && !(r && r.at > (a.at || 0))) { S.st = 'no'; return; }
    // a device request sent before the mobile-number check (2026-12-14 11:51) has no `m`: a blank form, so it goes through the check (Neil: "Pre-populated")
    if (r?.dev && !r.m) { S.req = null; S.st = 'ask'; S.mode = 'have'; return; }
    S.st = r && !S.fix ? 'waiting' : 'ask';
  }
  // No signal at start (Neil, 2026-12-17): a device approved before (msl_accok, saved at each approved check) opens on what it last had, and checks
  // again as soon as the network is back; a device never approved still gets the network error.
  const offOk = () => { const k = ls.get('msl_accok'); if (!k || !T || k.uid !== T.uid) return false; S.acc = { s: 'approved', of: k.of || undefined, ...(k.tm ? { tm: k.tm } : {}) }; S.owner = !!k.owner; S.ownerU = k.ownerU || ''; S.ownDev = !!k.ownDev; S.offline = true; S.st = ls.get('msl_in') ? 'ready' : 'welcome'; tmApply(); rerender(); return true; };
  let reTry = null; const retryOnline = () => { if (reTry) return; reTry = () => { removeEventListener('online', reTry); clearInterval(reTry.iv); reTry = null; load(); }; addEventListener('online', reTry); reTry.iv = setInterval(() => { if (navigator.onLine !== false && reTry) reTry(); }, 30000); };
  const a0 = S => S.acc?.s === 'approved' ? { uid: T.uid, of: S.acc.of || '', owner: S.owner, ownerU: S.ownerU, ownDev: S.ownDev, tm: S.acc.tm === 'davie' ? 'davie' : '' } : null;
  async function load() {
    const net = e => !/^\d{3} /.test(e && e.message || '') && e.code !== 'nokey';
    try { await fresh(); } catch (e) { if (net(e) && offOk()) return retryOnline(); S.st = e.code === 'nokey' ? 'nokey' : 'neterr'; return rerender(); }
    try {
      const [a, r, o, ow] = await Promise.all([db('GET', `/acc/${T.uid}`), db('GET', `/req/${T.uid}`), db('GET', '/owner').catch(() => null), db('GET', `/owners/${T.uid}`).catch(() => null)]);
      S.acc = a; S.req = r; S.owner = (!!o && o === T.uid) || ow === true; S.ownerU = o || ''; // owners: Neil's iPhone (/owner) and the devices Claude lists in /owners, never set from a phone (Neil, 2026-12-14: "specify that Mac and iPad above our owner, along with the iPhone")
      S.ownDev = !!o && (o === T.uid || a?.of === o); // one of Neil's own devices (his phone, or a device linked to him): wide screens turn on by themselves (2026-12-14)
    } catch (e) { if (net(e) && offOk()) return retryOnline(); S.st = /^40[13]/.test(e.message) ? 'nokey' : 'neterr'; return rerender(); } // 401: the database's access rules aren't switched on yet
    const wasOff = S.offline; S.offline = false;
    ls.set('msl_accok', a0(S)); tmApply();
    if (wasOff && S.acc?.s === 'approved') { decide(); listen(); return; } // back online after a no-signal start: carry on, no redraw from the top
    if (S.acc?.s === 'approved') await pfPull(); // never reloads at start (2026-12-14: a reload here looped on Neil's phone) // the person's profile is on this device before its first screen
    decide(); listen(); rerender();
  }

  // ---------- One profile per person (Neil, 2026-12-14: "the entire profile settings, filters, et cetera, are all ready to move to new devices when approved") ----------
  // /prof/<person>: My Events and follows (localStorage msl), each event's filters (msl_f_<id>) and alert choices (types, skip; on/off stays per device).
  // Every approved device of a person reads and saves the same one. Person = /acc/<me>.of (a second device, set on Approve), else this device.
  // Saved 1.5 s after a change; read at start, on every return to the app and, on a person with several devices, the moment another one saves.
  // Each device sends only what changed on it since it last matched the profile (pfMerge), so an unfollow is never undone by a device with an
  // older list (Neil, 2026-12-24: cleared on the Mac, back again after his iPhone opened). A device's first link adds what it had.
  const PF = { base: null, at: 0, t: null, busy: false, ready: false };
  const pfPath = () => `/prof/${S.acc?.of || T.uid}`;
  function pfSnap() { const f = {}; let m = '{"events":{}}';
    try { m = localStorage.getItem('msl') || m; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith('msl_f_')) f[k.slice(6)] = localStorage.getItem(k); } } catch (e) {}
    const p = ls.get('msl_push') || {}; return { msl: m, f: JSON.stringify(f), a: JSON.stringify({ types: p.types || {}, skip: p.skip || {} }), c: localStorage.getItem('msl_cc') || '' }; } // c: Control Center panes (iPad, Mac; 2026-12-14)
  const pfHasA = x => { try { return Object.keys(JSON.parse(x || '{}').types || {}).length > 0; } catch (e) { return false; } }; // empty alert choices never replace real ones
  const pfSame = (x, y) => x.msl === y.msl && x.f === y.f && x.a === y.a && (x.c || '') === (y.c || '');
  function pfPut(o) { try { localStorage.setItem('msl', o.msl); const f = JSON.parse(o.f || '{}');
      for (let i = localStorage.length - 1; i >= 0; i--) { const k = localStorage.key(i); if (k && k.startsWith('msl_f_') && !(k.slice(6) in f)) localStorage.removeItem(k); }
      for (const [k, v] of Object.entries(f)) localStorage.setItem('msl_f_' + k, v);
      if (o.c) localStorage.setItem('msl_cc', o.c);
      const a = JSON.parse(o.a || '{}'), p = ls.get('msl_push') || {}; ls.set('msl_push', { ...p, types: a.types || p.types || {}, skip: a.skip || p.skip || {} }); } catch (e) {} }
  function pfUnion(loc, rem) { let L, R; try { L = JSON.parse(loc.msl); R = JSON.parse(rem.msl); } catch (e) { return rem; }
    R.events = { ...(L.events || {}), ...(R.events || {}) }; R.fw = [...(R.fw || [])]; for (const w of L.fw || []) if (!R.fw.some(x => x.key === w.key)) R.fw.push(w);
    R.ft = [...(R.ft || [])]; for (const t of L.ft || []) if (!R.ft.includes(t)) R.ft.push(t); if (L.gf) R.gf = 1;
    let f = {}; try { f = { ...JSON.parse(loc.f || '{}'), ...JSON.parse(rem.f || '{}') }; } catch (e) {}
    return { msl: JSON.stringify(R), f: JSON.stringify(f), a: pfHasA(rem.a) ? rem.a : loc.a, c: rem.c || loc.c || '' }; }
  // base: the profile as this device last matched it; loc: this device now; rem: the profile now. Changes made here since base go onto rem.
  function pfMerge(base, loc, rem) {
    const J = x => { try { return JSON.parse(x || '{}') || {}; } catch (e) { return {}; } }, eq = (x, y) => JSON.stringify(x) === JSON.stringify(y);
    const obj = (b, l, r) => { b = b || {}; l = l || {}; const o = { ...(r || {}) }; for (const k of new Set([...Object.keys(b), ...Object.keys(l)])) if (!eq(b[k], l[k])) { if (k in l) o[k] = l[k]; else delete o[k]; } return o; };
    const lst = (b, l, r, id) => { b = b || []; l = l || []; let o = [...(r || [])]; const at = (a, x) => a.find(y => id(y) === id(x));
      for (const x of b) if (!at(l, x)) o = o.filter(y => id(y) !== id(x));
      for (const x of l) { const w = at(b, x); if (w && eq(w, x)) continue; const i = o.findIndex(y => id(y) === id(x)); if (i >= 0) o[i] = x; else if (!w) o.push(x); } // unfollowed elsewhere stays unfollowed, even if its color changed here
      return o; };
    const B = J(base.msl), L = J(loc.msl), R = J(rem.msl), { events: be, fw: bw, ft: bt, sugno: bs, ...b0 } = B, { events: le, fw: lw, ft: lt, sugno: lx, ...l0 } = L, { events: re, fw: rw, ft: rt, sugno: rs, ...r0 } = R;
    const O = { ...obj(b0, l0, r0), events: obj(be, le, re), fw: lst(bw, lw, rw, w => w.key), ft: lst(bt, lt, rt, t => t) };
    if (bs || lx || rs) O.sugno = obj(bs, lx, rs);
    return { msl: JSON.stringify(O), f: JSON.stringify(obj(J(base.f), J(loc.f), J(rem.f))), a: loc.a !== base.a && pfHasA(loc.a) ? loc.a : rem.a, c: (loc.c || '') !== (base.c || '') ? loc.c || '' : rem.c || '' }; }
  async function pfPull() { // what changed on this device: {any, a (alert choices)}
    const none = { any: false, a: false };
    const r = await db('GET', pfPath()).catch(() => undefined); if (r === undefined) { PF.ready = true; return none; }
    const loc = pfSnap(), linked = ls.get('msl_plink') === pfPath();
    if (!r || !r.msl) { PF.base = null; PF.ready = true; await pfPush(true); ls.set('msl_plink', pfPath()); return none; }
    if (PF.at && (r.at || 0) <= PF.at) { PF.ready = true; return none; }
    const base = PF.base || ls.get('msl_pbase'), dirty = linked && base && !pfSame(loc, base); // changes on this device not yet saved (a failed save, or left within 1.5 s): never dropped (Neil's iPad, 2026-12-19: a follow and its color vanished)
    const rem = { msl: r.msl, f: r.f || '{}', a: pfHasA(r.a) ? r.a : loc.a, c: r.c || loc.c || '' };
    const want = !linked ? pfUnion(loc, r) : dirty ? pfMerge(base, loc, rem) : rem;
    PF.at = r.at || 0; PF.base = rem; ls.set('msl_pbase', rem); ls.set('msl_plink', pfPath()); PF.ready = true;
    if (r.by && r.by !== T.uid) ls.set('msl_pmulti', 1);
    const ch = { any: !pfSame(want, loc), a: want.a !== loc.a };
    if (ch.any) { pfPut(want); try { NOTIFY.reload(); } catch (e) {} }
    if (!pfSame(want, rem)) pfPush(true); // this device's own changes go up for the others
    return ch; }
  async function pfPush(now) {
    if (!PF.ready || S.acc?.s !== 'approved') return; clearTimeout(PF.t);
    if (!now) { PF.t = setTimeout(() => pfPush(true), 1500); return; }
    const o = pfSnap(); if (PF.base && pfSame(o, PF.base)) return; if (PF.busy) { PF.t = setTimeout(() => pfPush(true), 1500); return; }
    PF.busy = true;
    try { const now = await db('GET', pfPath() + '/at'); // another device saved since: take its changes in first, then save (pfPull does both)
      if (now && now > PF.at) { PF.busy = false; const ch = await pfPull(); if (ch.any) pfShow(); return; }
      const b = { ...o, by: T.uid, at: { '.sv': 'timestamp' } }; if (!b.c) delete b.c; const w = await db('PUT', pfPath(), b); PF.base = o; ls.set('msl_pbase', o); if (w && typeof w.at === 'number') PF.at = w.at; }
    catch (e) { if (Date.now() - (PF.errAt || 0) > 6e5 && typeof LOG === 'function') { PF.errAt = Date.now(); LOG('profile save failed', { detail: `${String(e && e.message || e).slice(0, 120)} · ${pfPath()} · ${[o.msl.length, o.f.length, o.a.length, (o.c || '').length].join('/')}` }); } } // why a save failed (2026-12-19)
    PF.busy = false; }
  function pfShow() { try { pfApply(); } catch (e) {} } // app.js: another device's changes on this screen, no reload
  // a person with several devices: told the moment another one saves (only while the app is showing)
  let pes = null, pesAt = 0;
  function pfLive() { if (pes) { pes.close(); pes = null; }
    if (!on || document.hidden || S.st !== 'ready' || !PF.ready || typeof EventSource === 'undefined' || !(S.acc?.of || ls.get('msl_pmulti'))) return;
    const x = pes = new EventSource(`${FB}${pfPath()}/at.json${q()}`); pesAt = Date.now();
    x.addEventListener('put', async ev => { pesAt = Date.now(); let at = 0; try { at = JSON.parse(ev.data).data || 0; } catch (e) {} if (at <= PF.at || PF.busy) return; const ch = await pfPull(); if (ch.any) pfShow(); });
    x.addEventListener('keep-alive', () => { pesAt = Date.now(); });
    x.addEventListener('auth_revoked', () => { x.close(); if (pes === x) pes = null; }); }
  tokenFns.push(() => { if (pes) pfLive(); });
  setInterval(() => { if (!document.hidden && S.st === 'ready' && (!pes || Date.now() - pesAt > 90000)) pfLive(); }, 10000);
  setInterval(() => { if (on && S.st === 'ready' && PF.ready && !(PF.base && pfSame(pfSnap(), PF.base))) pfPush(); }, 2000);
  document.addEventListener('visibilitychange', async () => { if (!on || S.st !== 'ready') return;
    if (document.hidden) { if (pes) { pes.close(); pes = null; } if (PF.ready) pfPush(true); return; }
    const ch = await pfPull(); if (ch.any) pfShow(); pfLive(); });
  function listen() { // the answer arrives by itself: Approve on Neil's phone opens this one within a second or two
    if (es) es.close();
    if (typeof EventSource === 'undefined') return;
    es = new EventSource(`${FB}/acc/${T.uid}.json${q()}`);
    const accIn = async wasA => { /* Approve arriving while this device waits: the person's profile (My Events, follows) comes down before the first screen (Neil, 2026-12-14) */
      if (!wasA && S.acc?.s === 'approved') { S.ownDev = !!S.ownerU && (S.ownerU === T.uid || S.acc.of === S.ownerU); await pfPull().catch(() => {}); }
      const was = S.st, tc = tmApply(); decide(); if (S.st !== was || tc) rerender(); }; // the DC Wrestling switch arrives the same way: on or off within a second or two while the app is open
    es.addEventListener('put', ev => { const wasA = S.acc?.s === 'approved'; try { const d = JSON.parse(ev.data); if (d.path === '/') S.acc = d.data; else { S.acc = { ...(S.acc || {}) }; S.acc[d.path.replace(/^\//, '')] = d.data; } } catch (e) { return; } accIn(wasA); });
    es.addEventListener('patch', ev => { const wasA = S.acc?.s === 'approved'; try { const d = JSON.parse(ev.data); S.acc = { ...(S.acc || {}), ...(d.data || {}) }; } catch (e) { return; } accIn(wasA); });
    es.addEventListener('auth_revoked', () => listen());
  }
  tokenFns.push(() => { if (es) listen(); });
  let ownAt = 0;
  function ownerCheck() { // the owner can be set after this phone opened (Neil's first approval, 2026-12-09): look again on approval and at most once a minute
    if (S.owner || !T?.uid || Date.now() - ownAt < 6e4) return; ownAt = Date.now();
    Promise.all([db('GET', '/owner').catch(() => null), db('GET', `/owners/${T.uid}`).catch(() => null)]).then(([o, ow]) => { if (((o && o === T.uid) || ow === true) && !S.owner) { S.owner = true; rerender(); } });
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && on && S.st === 'ready') ownerCheck(); });
  // the switch is read again on each return to the app, at most once a minute, so a change made while this phone was away shows on the next return
  let tmAt = 0;
  document.addEventListener('visibilitychange', () => { if (document.hidden || !on || S.st !== 'ready' || !T?.uid || Date.now() - tmAt < 6e4) return; tmAt = Date.now();
    db('GET', `/acc/${T.uid}`).then(a => { if (S.acc?.s !== 'approved' || !a || a.s !== 'approved' || (a.tm || '') === (S.acc.tm || '')) return; S.acc = { ...S.acc }; if (a.tm) S.acc.tm = a.tm; else delete S.acc.tm; if (tmApply()) rerender(); }).catch(() => {}); });
  let seenAt = 0;
  function seen() { if (Date.now() - seenAt < 55e3 || !T?.uid) return; seenAt = Date.now(); db('PUT', `/people/${T.uid}/seen`, { '.sv': 'timestamp' }).catch(() => {}); }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && on && S.st === 'ready') seen(); });
  setInterval(() => { if (!document.hidden && on && S.st === 'ready') seen(); }, 6e4); // once a minute while open, so People can say Active (Neil, 2026-12-10)

  // Android Chrome: our own Install button (Chrome hands the page its install prompt once it has a manifest and a service worker)
  let installEv = null;
  window.addEventListener('beforeinstallprompt', e => { if (!on) return; e.preventDefault(); installEv = e; if (on && (S.st === 'browser' || S.st === 'deskadd')) rerender(); });
  window.addEventListener('appinstalled', () => { installEv = null; if (on) rerender(); });

  function init(fn) {
    rerender = fn;
    if (!on) return;
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
    if (!phone && !standalone() && !desk) { S.st = 'pc'; return; }
    if (!standalone()) { S.st = phone ? 'browser' : 'deskadd'; return; }
    load();
  }

  // ---------- Screens ----------
  const page = (body, url) => `<header class="top hmh acch"><img class="logo hm" src="img/wordmark.png" alt="MatSideLIVE"></header><main class="body acc">${body}</main>`;
  const howBtn = `<a class="acchl" href="${os === 'android' ? HOWTO.android : HOWTO.ios}" target="_blank" rel="noopener">How to add a website to your Home Screen ›</a>`;
  const copyBtn = (big) => big ? `<button class="btn" data-acc="copy">Copy link</button>` : `<button class="acclk" data-acc="copy">Copy link</button>`;
  // from the Davie Wrestling app's popup: '' = no; else that device's Davie code ('none' when the link had no code). Kept, so Android's icon has it too
  const DAV = (() => { const u = new URLSearchParams(location.search), d = u.get('from') !== 'davie' ? '' : /^[a-z0-9]{8}$/.test(u.get('d') || '') ? u.get('d') : 'none'; try { if (d) localStorage.setItem('msl_from', d); return localStorage.getItem('msl_from') || ''; } catch (e) { return d; } })();
  const DAVQ = DAV ? '?from=davie' + (DAV === 'none' ? '' : '&d=' + DAV) : '';
  const davDev = q => q.dn ? 'Device ' + q.dn : q.dv === 'none' ? 'Yes' : 'Number on its way'; // dn: the Mac looks the code up in the Davie app's device list
  function screen() {
    if (!on || S.st === 'ready') return null;
    const st = S.st;
    // an approved phone checks quietly behind the black MatSideLIVE splash, the same one the page starts on, so nothing with a header flashes
    // on the way to an alert's page (Neil, 2026-12-09: "still giving me a flash of the main menu before the black splash screen")
    if (st === 'check' && ls.get('msl_in')) return '<div class="splash"><img src="img/wordmark.png" alt="MatSideLIVE"></div>';
    if (st === 'check') return page(`<div class="accc"><div class="spin"></div><div class="mut">Checking this ${phone ? 'phone' : devName}…</div></div>`);
    if (st === 'pc') return page(`<div class="accc"><div class="acct">MatSideLIVE is for phones</div><div class="mut">Open matsidelive.github.io on your iPhone or Android phone.</div><div class="accqr"><img src="img/qr-app.png" alt="QR code for matsidelive.github.io"></div><div class="mut">Scan with your phone's camera.</div></div>`); // A4
    if (st === 'deskadd') { // Neil's iPad or computer, through the private link
      const done = (where) => `<div class="accsteps">${where}</div>`; // plain lines, not a box that looks like a button (Neil, 2026-12-15)
      if (ipad) return dk === 'Safari'
        ? page(`<div class="accc"><div class="acct">Add MatSideLIVE to this iPad</div><div class="mut accp">From <b>Safari</b></div>${done('<b>Share › Add to Home Screen</b><span>Leave “Open as Web App” on</span><span>Then open MatSideLIVE from your Home Screen</span>')}</div>`)
        : page(`<div class="accc"><div class="acct">Open this in Safari</div><div class="mut accp">MatSideLIVE can only be added to this iPad from Safari.</div>${copyBtn(true)}<div id="accmsg" class="accn"></div></div>`);
      if (android) return page(`<div class="accc"><div class="acct">Install MatSideLIVE on this ${devName}</div><div class="mut accp">From <b>Chrome</b></div>${installEv ? `<button class="btn" data-acc="install">Install MatSideLIVE</button>` : ''}${done('<b>Pick Install, not Create shortcut</b><span>Then open MatSideLIVE from your Home Screen</span>')}</div>`);
      if (dk === 'Safari') return page(`<div class="accc"><div class="acct">Add MatSideLIVE to this Mac</div><div class="mut accp">From <b>Safari</b></div>${done('<b>File › Add to Dock</b><span>Then open MatSideLIVE from the Dock</span>')}</div>`);
      if (dk === 'Chrome' || dk === 'Edge') return page(`<div class="accc"><div class="acct">Install MatSideLIVE on this ${devName}</div><div class="mut accp">From <b>${dk}</b></div>${installEv ? `<button class="btn" data-acc="install">Install MatSideLIVE</button>` : ''}${installEv ? '' : `<div class="mut accp accstep">Click the install icon <svg class="accico" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8M12 7v6M9 10.5l3 3 3-3"/></svg> at the right of the address bar</div>`}</div>`); // same on Mac and PC, device named; the Install button opens the app itself, so no step under it and no boxed step that looks like a button (Neil, 2026-12-15)
      return page(`<div class="accc"><div class="acct">Open this in Safari, Chrome or Edge</div><div class="mut accp">MatSideLIVE can't be installed from ${E(dk || 'this browser')}.</div>${copyBtn(true)}<div id="accmsg" class="accn"></div></div>`);
    }
    if (st === 'browser') {
      const app = os === 'android' ? 'Chrome' : 'Safari';
      if (!browser.ok) { // A3: any other browser or app
        const where = browser.name ? `You're in ${E(browser.name)}` : browser.inapp ? `You're inside another app` : `You're in another browser`;
        return page(`<div class="accc"><div class="acct">Open this in ${app}</div><div class="mut accp">MatSideLIVE can only be added from ${app}. ${where}.</div><a class="btn accopen" href="${os === 'android' ? `intent://matsidelive.github.io/${DAVQ}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(SITE + DAVQ)};end` : `x-safari-https://matsidelive.github.io/${DAVQ}`}">Open in ${app}</a><div class="mut accp">If that doesn't open ${app}:</div>${copyBtn(false)}<div class="mut accp" style="margin-top:4px">then open <b>${app}</b>, paste it in the address bar and go.</div><div class="accn">After that, MatSideLIVE opens from your Home Screen. No browser needed.</div><div id="accmsg" class="accn"></div></div>`);
      }
      if (os === 'android') // A2
        return page(`<div class="accc"><div class="acct">Install MatSideLIVE</div><div class="mut accp">From <b>Chrome</b></div>${installEv ? `<button class="btn" data-acc="install">Install MatSideLIVE</button>` : ''}<div class="card accbox"><b>Pick Install, not Create shortcut</b><span>Then open MatSideLIVE from your Home Screen</span></div>${howBtn}</div>`);
      return page(`<div class="accc"><div class="acct">Add MatSideLIVE to your Home Screen</div><div class="accsb"><img src="img/safari-bar.jpg" alt="Safari address bar"><svg viewBox="0 0 24 44" aria-hidden="true"><path d="M12 42V5M3 14l9-10 9 10"/></svg></div><div class="mut accp">From <b>Safari</b></div><div class="card accbox"><b>Leave “Open as Web App” on</b><span>Then open MatSideLIVE from your Home Screen</span></div>${howBtn}<div class="accn">Not in Safari? ${copyBtn(false)}</div><div id="accmsg" class="accn"></div></div>`); // A1
    }
    if (st === 'nokey') return page(`<div class="accc"><div class="acct">MatSideLIVE access isn't switched on yet</div><div class="mut accp">Sign-in for MatSideLIVE hasn't been finished yet. Ask Neil.</div><button class="btn sec" data-acc="retry">Try again</button></div>`);
    if (st === 'neterr') return page(`<div class="accc"><div class="acct">Can't reach MatSideLIVE</div><div class="mut accp">Check your signal, then try again.</div><button class="btn" data-acc="retry">Try again</button></div>`);
    if (st === 'ask') { // B1. Two choices (Neil, 2026-12-14: "It's a already approved new device or I'm new to mat side"; board Mockups/Device access concept 2):
      // Already approved = another device for someone approved (name and mobile, matched to them by mobile on Neil's side); iPads and computers open on it.
      const r = S.req || {}, have = (S.mode || (r.dev ? 'have' : phone ? 'new' : 'have')) === 'have';
      const sw = `<div class="seg accsw"><button class="${have ? 'on' : ''}" data-acc="mhave">Already approved</button><button class="${have ? '' : 'on'}" data-acc="mnew">New to MatSideLIVE</button></div>`;
      if (!have && !phone) return page(`<div class="acct" style="text-align:left">Add this ${E(devName)}</div>${sw}<div class="accc"><div class="acct" style="font-size:18px;margin-top:18px">Start on your phone</div><div class="accqr"><img src="img/qr-app.png" alt="QR code for matsidelive.github.io"></div><div class="mut">matsidelive.github.io</div></div>`);
      return page(`<div class="acct" style="text-align:left">${have ? `Add this ${E(devName)}` : 'Request access'}</div>${sw}<div class="mut accp" style="text-align:left">${have ? 'Each device needs its own approval.' : 'MatSideLIVE is invite only.'}</div>
        <form data-acc="send" class="accf"><label>First name</label><input class="inp" id="af" autocomplete="given-name" autocapitalize="words" value="${E(r.first || '')}">
        <label>Last name</label><input class="inp" id="al" autocomplete="family-name" autocapitalize="words" value="${E(r.last || '')}">
        <label>${have ? 'Mobile number on your MatSideLIVE account' : 'Mobile number'}</label><input class="inp${S.badNum ? ' accbad' : ''}" id="ac" type="tel" autocomplete="tel" inputmode="tel" placeholder="(704) 555-0182" value="${E(r.contact || '')}">
        ${have ? '' : `<label>Who referred you to ${DAV ? 'the Davie Wrestling app' : 'MatSideLIVE'}?</label><input class="inp" id="ah" value="${E(r.how || '')}">`}</form>
        <div id="accmsg" class="accerr">${E(S.err)}</div><button class="btn" data-acc="send"${S.busy ? ' disabled' : ''}>${S.busy ? 'Sending…' : have ? `Request this ${E(devName)}` : 'Request access'}</button>`);
    }
    if (st === 'waiting') { const r = S.req || {}; // B2
      return page(`<div class="accc"><div class="accdot"></div><div class="acct">Request sent</div><div class="mut accp">Waiting for Neil to approve.</div><div class="card accbox" style="text-align:left"><b>${E(r.first)} ${E(r.last)}</b>${r.dev ? `<div class="mut">Adding this ${E(r.dev)}</div>` : ''}<div class="mut">${E(r.contact)}</div></div><button class="skip" data-acc="fix">Fix my request</button></div>`); }
    if (st === 'welcome') return page(`<div class="accc"><div class="accok">✓</div><div class="acct">You're in, ${E(S.req?.first || '')}</div><div class="mut accp">Neil approved you.</div><button class="btn" data-acc="start">Add an event</button></div>`); // B3
    if (st === 'no') return page(`<div class="accc"><div class="acclock"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg></div><div class="acct">No access</div><div class="mut accp">Neil hasn't given this ${phone ? 'phone' : devName} access, or turned it off.</div><button class="btn sec" data-acc="again">Request again</button></div>`); // B4
    return null;
  }

  async function send() {
    const v = id => (document.getElementById(id)?.value || '').trim().replace(/\s+/g, ' ');
    const have = !!document.querySelector('.accsw button.on[data-acc="mhave"]');
    const r = { first: v('af'), last: v('al'), contact: v('ac'), how: have ? '' : v('ah') };
    const msg = t => { S.err = t; const m = document.getElementById('accmsg'); if (m) m.textContent = t; };
    if (!r.first || !r.last) return msg('Enter your first and last name.');
    { const d = r.contact.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, ''); if (d.length !== 10) return msg('Enter your 10-digit mobile number.'); if (!have && r.how.length < 2) return msg('Tell Neil who referred you.'); r.contact = `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`; } // a mobile number only, so Neil can text the link (Neil, 2026-12-09)
    S.req = { ...(S.req || {}), ...r }; S.busy = true; S.err = ''; rerender(); // keeps what was typed if the request is refused
    try { await db('PUT', `/req/${T.uid}`, { ...r, ...(DAV && !have ? { dv: DAV } : {}), ...(have ? { dev: devName, m: r.contact.replace(/\D/g, '') } : {}), at: { '.sv': 'timestamp' }, ua: ua.slice(0, 200) }); S.req = await db('GET', `/req/${T.uid}`); S.fix = false; decide(); }
    // the database takes an Already approved request only when its mobile number is an approved person's (/mob); anything else is refused (Neil, 2026-12-14: wrong number "to see if the gate worked")
    catch (e) { S.badNum = have && /^(401|403)\b/.test(e.message); S.err = S.badNum ? 'No approved MatSideLIVE account for that mobile number.' : 'Couldn\'t send. Check your signal and try again.'; }
    S.busy = false; rerender();
  }
  document.addEventListener('input', e => { if (e.target.id === 'ac' && S.badNum) { S.badNum = false; e.target.classList.remove('accbad'); } }); // a refused number is red until it's changed (Neil, 2026-12-14)
  document.addEventListener('submit', e => { if (e.target.closest('[data-acc="send"]')) { e.preventDefault(); send(); } });
  document.addEventListener('click', async e => {
    const a = e.target.closest('[data-acc]'); if (!a || a.tagName === 'FORM') return;
    e.preventDefault(); e.stopPropagation();
    const k = a.dataset.acc;
    if (k === 'copy') {
      const u = S.st === 'deskadd' ? SITE + '?desk=1' : SITE + DAVQ; // the private link travels with it to the other browser
      let ok = false; try { await navigator.clipboard.writeText(u); ok = true; } catch (x) {}
      const m = document.getElementById('accmsg'); if (m) m.textContent = ok ? 'Copied: ' + u : u;
      if (a.classList.contains('btn')) { a.textContent = ok ? 'Copied ✓' : 'Copy link'; }
    }
    if (k === 'install' && installEv) { installEv.prompt(); installEv.userChoice.finally(() => { installEv = null; rerender(); }); }
    if (k === 'retry') { S.st = 'check'; rerender(); load(); }
    if (k === 'send') send();
    if (k === 'mhave' || k === 'mnew') { const v = id => document.getElementById(id)?.value; S.req = { ...(S.req || {}), ...(v('af') != null ? { first: v('af'), last: v('al'), contact: v('ac') } : {}), ...(v('ah') != null ? { how: v('ah') } : {}) }; S.mode = k === 'mhave' ? 'have' : 'new'; S.err = ''; rerender(); }
    if (k === 'fix' || k === 'again') { S.fix = true; S.st = 'ask'; rerender(); }
    if (k === 'start') { ls.set('msl_in', 1); S.st = 'ready'; location.hash = 'add'; rerender(); }
    if (k in OWN) OWN[k](a);
  }, true);

  // ---------- Neil only: People, requests, Quick add ----------
  const P = { req: {}, acc: {}, people: {}, qa: null, at: 0, edit: false, confirm: null, timer: null };
  async function pull() {
    if (!S.owner) return;
    const [req, acc, people, qa] = await Promise.all(['/req', '/acc', '/people', '/qa'].map(p => db('GET', p).catch(() => null)));
    Object.assign(P, { req: req || {}, acc: acc || {}, people: people || {}, qa, at: Date.now() });
  }
  // A request's alert leaves Notification Center once it's decided anywhere (Neil, 2026-12-09: Sam's alert still showed after approving him from People)
  async function sweepReq() {
    try {
      const reg = await navigator.serviceWorker?.getRegistration?.(); if (!reg?.getNotifications) return;
      for (const n of await reg.getNotifications()) { const m = /#people\/r\/([^/?#]+)/.exec(n.data?.url || ''); if (!m) continue; const u = decodeURIComponent(m[1]), a = P.acc[u], r = P.req[u];
        if (a && (a.s === 'approved' || (a.at || 0) >= (r?.at || 0))) n.close(); }
      window.syncBadge?.();
    } catch (e) {}
  }
  let swAt = 0;
  async function sweep() { if (!S.owner || Date.now() - swAt < 2e4) return; swAt = Date.now(); if (Date.now() - (P.at || 0) > 2e4) await pull().catch(() => {}); await sweepReq(); }
  const waiting = () => Object.entries(P.req).filter(([u, r]) => { const a = P.acc[u]; return a?.s !== 'approved' && !(a && (a.at || 0) >= (r.at || 0)); }).sort((x, y) => (x[1].at || 0) - (y[1].at || 0));
  const phoneOf = s => /iPhone/.test(s || '') ? 'iPhone' : /Android/.test(s || '') ? 'Android' : 'Phone';
  const digits = c => String(c || '').replace(/\D/g, '').slice(-10);
  // a device request's person: the approved person (not itself a second device) with the same mobile number
  const matchOf = u => { const d = digits(P.req[u]?.contact); if (d.length !== 10) return null; const m = Object.entries(P.people).find(([w, p]) => w !== u && !p.of && P.acc[w]?.s === 'approved' && digits(p.contact) === d); return m ? m[0] : null; };
  const devsOf = w => Object.entries(P.people).filter(([u, p]) => p.of === w && P.acc[u]?.s === 'approved');
  const rootOf = u => (P.people[u]?.of && P.people[P.people[u].of] ? P.people[u].of : u); // the person a device belongs to
  // Devices (Neil, 2026-12-14: "should just be Devices and highlight the one that is active"): the person's own device first, then the
  // devices linked to them; one in use now (checked in within 2.5 min) is highlighted; this device is marked
  const isAct = x => x?.seen && Date.now() - x.seen < 150e3;
  const devList = w => [[w, P.people[w] || {}], ...devsOf(w)];
  const devChips = (w, link) => devList(w).map(([u, x]) => { const t = `${E(x.phone || 'Device')}${u === T.uid ? ' (this)' : ''}`; const c = `accdev${isAct(x) ? ' on' : ''}`;
    return link ? `<a class="${c}" href="#people/p/${E(u)}">${t}</a>` : `<span class="${c}">${t}</span>`; }).join('');
  const nm = p => `${p.first || ''} ${p.last || ''}`.trim() || 'Someone';
  const ago = t => { if (!t) return '—'; const m = Math.round((Date.now() - t) / 6e4); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} hr ago` : new Date(t).toLocaleDateString([], { month: 'short', day: 'numeric' }); };
  const visit = t => { if (!t) return '—'; const d = new Date(t), n = new Date(), y = new Date(n - 864e5), tm = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); return d.toDateString() === n.toDateString() ? `Today ${tm}` : d.toDateString() === y.toDateString() ? `Yesterday ${tm}` : `${d.toLocaleDateString([], { month: 'short', day: 'numeric' })} ${tm}`; }; // People cards (Neil, 2026-12-10)
  const when = t => t ? new Date(t).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '—';
  async function act(patch) { await db('PATCH', '/', patch); await pull(); swAt = 0; sweepReq(); rerender(); }
  const OWN = {
    approve: a => { const u = a.dataset.u, r = P.req[u] || {}, d = digits(r.contact), of = r.dev ? matchOf(u) : null; return act({ ...(!r.dev && d.length === 10 ? { [`mob/${d}`]: u } : {}), [`acc/${u}`]: { s: 'approved', at: { '.sv': 'timestamp' }, ...(of ? { of } : {}), ...((of && P.acc[of]?.tm === 'davie') || (r.dev ? P.acc[u]?.tm === 'davie' : dcReq(u)) ? { tm: 'davie' } : {}) }, /* a new device of someone with DC Wrestling gets it too */ [`people/${u}`]: { first: r.first || '', last: r.last || '', contact: r.contact || '', how: r.how || '', ...(r.dv ? { dv: r.dv } : {}), ...(r.dn ? { dn: r.dn } : {}), phone: r.dev || phoneOf(r.ua), ...(r.dev && matchOf(u) ? { of: matchOf(u) } : {}), via: 'Approved', joined: { '.sv': 'timestamp' }, ...(P.people[u]?.seen ? { seen: P.people[u].seen } : {}) } }); },
    reqdc: a => { const u = a.dataset.u; P.dc = { ...(P.dc || {}), [u]: !dcReq(u) }; rerender(); },
    decline: a => act({ [`acc/${a.dataset.u}/s`]: 'declined', [`acc/${a.dataset.u}/at`]: { '.sv': 'timestamp' } }),
    off: a => { if (P.confirm !== a.dataset.u) { P.confirm = a.dataset.u; return rerender(); } P.confirm = null; return act({ [`acc/${a.dataset.u}/s`]: 'off', [`acc/${a.dataset.u}/at`]: { '.sv': 'timestamp' } }); },
    offno: () => { P.confirm = null; rerender(); },
    onagain: a => act({ [`acc/${a.dataset.u}/s`]: 'approved', [`acc/${a.dataset.u}/at`]: { '.sv': 'timestamp' } }),
    undo: a => act({ [`acc/${a.dataset.u}`]: { s: 'off', at: { '.sv': 'timestamp' } }, qa: null }).then(() => { location.hash = 'people'; }),
    qastart: async () => { await db('PUT', '/qa', { at: { '.sv': 'timestamp' }, by: T.uid }); await pull(); location.hash = 'people/qa'; rerender(); },
    qacancel: async () => { await db('DELETE', '/qa'); await pull(); location.hash = 'people'; rerender(); },
    qadone: async () => { await db('DELETE', '/qa').catch(() => {}); await pull(); location.hash = 'people'; rerender(); },
    // DC Wrestling for a person: on or off on their own device and every device linked to them (Neil, 2026-12-26); nobody is on until Neil switches them, his own devices included
    tm: a => { const u = a.dataset.u, w = rootOf(u), v = P.acc[w]?.tm === 'davie' ? null : 'davie', pt = {};
      for (const x of new Set([w, u, ...Object.keys(P.people).filter(x => P.people[x].of === w)])) if (P.acc[x]) pt[`acc/${x}/tm`] = v;
      if (typeof LOG === 'function') LOG(v ? 'DC Wrestling on' : 'DC Wrestling off', { detail: nm(P.people[w] || {}) });
      return act(pt); },
    edit: () => { P.edit = true; rerender(); },
    save: a => { const v = id => (document.getElementById(id)?.value || '').trim().replace(/\s+/g, ' '); const f = v('pf'), l = v('pl'); if (!f || !l) return; P.edit = false; return act({ [`people/${a.dataset.u}/first`]: f, [`people/${a.dataset.u}/last`]: l }); },
  };
  function peopleRoute(r) { // #people, #people/qa, #people/p/<uid>
    if (!on || !S.owner) return null;
    clearTimeout(P.timer); P.timer = setTimeout(() => { if (/^#people/.test(location.hash)) pull().then(rerender); }, r[1] === 'qa' ? 2000 : 5000); // keep it live while open
    if (!P.at) { pull().then(rerender); return shellP('People', '', `<div class="accc"><div class="spin"></div></div>`); }
    if (r[1] === 'qa') { location.hash = 'people'; return null; } // Quick add is off (Neil, 2026-12-09)
    if (r[1] === 'p') return personScreen(r[2]);
    if (r[1] === 'r') return requestScreen(r[2]);
    if (r[1] === 'an') return r[2] ? anaList(r[2], r[3]) : anaScreen(); // opened from the new-request alert (Neil, 2026-12-09: "have it open up the actual request")
    const reqs = waiting();
    const all = Object.entries(P.people).map(([u, p]) => ({ u, ...p, s: P.acc[u]?.s })).sort((x, y) => (y.seen || 0) - (x.seen || 0)); // most recent visit first (Neil, 2026-12-12)
    const active = all.filter(p => p.s === 'approved' && !(p.of && P.acc[p.of]?.s === 'approved')), offs = all.filter(p => p.s === 'off');
    const last = p => Math.max(...devList(p.u).map(([, x]) => x.seen || 0)); // the person's latest visit on any device
    // tag: Approved, or Active while they're in the app (checked in within 2.5 min) (Neil, 2026-12-10)
    const row = p => `<a class="card accrow" href="#people/p/${E(p.u)}"><div class="accrn"><b>${E(nm(p))}</b>${p.u === S.ownerU ? '<span class="acctag on">Owner</span>' : p.s === 'off' ? '<span class="acctag">Off</span>' : devList(p.u).some(([, x]) => isAct(x)) ? '<span class="acctag act">Active</span>' : '<span class="acctag">Approved</span>'}</div>${devsOf(p.u).length ? `<div class="mut accdl">${devList(p.u).some(([u]) => u === T.uid) ? '' : `<span>Last visit ${E(visit(last(p)))}</span>`}${devChips(p.u, false)}</div>` : `<div class="mut">${devList(p.u).some(([u]) => u === T.uid) ? 'This device' : `Last visit ${E(visit(last(p)))}`}</div>`}</a>`; // devices on the card's second line, one line, never growing the card (Neil, 2026-12-15)
    const body = `<h3>Requests</h3>${reqs.length ? reqs.map(([u, q]) => `<div class="card"><div class="accrn"><b>${E(nm(q))}</b><span class="acctag">${q.dev ? 'Device' : 'New'}</span></div><div class="mut">${q.dev ? `${E(q.dev)} · ` : ''}${E(q.contact)}${q.dv ? ` · Davie app${q.dn ? ' device ' + E(q.dn) : ''}` : ''}${q.how ? ` · referred by ${E(q.how)}` : ''} · ${E(ago(q.at))}</div><div class="accbtns"><button class="btn" data-acc="approve" data-u="${E(u)}">Approve</button><button class="btn sec" data-acc="decline" data-u="${E(u)}">Decline</button></div></div>`).join('') : '<div class="mut">None waiting</div>'}
      <h3>Approved</h3>${active.length ? active.map(row).join('') : '<div class="mut">Nobody yet</div>'}
      <h3>Turned off</h3>${offs.length ? offs.map(row).join('') : '<div class="mut">Nobody</div>'}`;
    return shellP('People', `${active.length} approved · ${reqs.length} ${reqs.length === 1 ? 'request' : 'requests'}`, body, 'home', `<a class="accan" href="#people/an"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 14V9M6 14V5M10 14V7M14 14V2"/></svg>Analytics</a>`);
  }
  function qaScreen() {
    const qa = P.qa;
    if (qa?.used) { const u = qa.used, p = P.people[u] || P.req[u] || {}; // C3
      return shellP('Quick add', '', `<div class="card accjoined"><div class="accok sm">✓</div><div><b>${E(nm(p))} joined</b><div class="mut">${E(p.contact || '')} · ${E(p.phone || phoneOf(P.req[u]?.ua))} · ${E(when(p.joined))}</div></div></div>
        <div class="mut accp" style="text-align:left">Not who you expected? Undo turns that phone off right away.</div><button class="btn sec" data-acc="undo" data-u="${E(u)}">Undo</button><button class="btn" data-acc="qastart">Add another person</button><button class="skip" data-acc="qadone">Done</button>`, 'people');
    }
    const left = qa?.at ? qa.at + QA_MS - Date.now() : 0;
    if (!qa || left <= 0) return shellP('Quick add', '', `<div class="accc"><div class="acct">${qa ? 'Quick add ended' : 'Quick add'}</div><div class="mut accp">${qa ? 'Nobody joined in the 10 minutes.' : ''}</div><button class="btn" data-acc="qastart">Start Quick add</button><button class="skip" data-acc="qadone">Back to People</button></div>`, 'people');
    const mm = Math.floor(left / 6e4), ss = String(Math.floor(left / 1000) % 60).padStart(2, '0');
    setTimeout(() => { const el = document.getElementById('qat'); if (!el) return; const l = qa.at + QA_MS - Date.now(); el.textContent = l > 0 ? `${Math.floor(l / 6e4)}:${String(Math.floor(l / 1000) % 60).padStart(2, '0')}` : '0:00'; }, 1000 - (Date.now() % 1000));
    return shellP('Quick add', '', `<div class="accc"><div class="mut accp">Have them scan this with their phone's camera.</div><div class="accqr big"><img src="img/qr-app.png" alt="QR code for matsidelive.github.io"></div>
      <div class="accwait"><span class="accpulse"></span>Waiting for someone · <b id="qat">${mm}:${ss}</b> left</div>
      <div class="mut accp">The first person to send a request in the next 10 minutes gets in with no tap from you. One person only.</div><button class="skip" data-acc="qacancel">Cancel</button></div>`, 'people');
  }
  const dcReq = u => P.dc?.[u] ?? (!P.req[u]?.dev && !!P.req[u]?.dv);
  function requestScreen(u) { // one request: who, then Approve / Decline at the top, so the alert is two taps from the lock screen
    const q = P.req[u], a = P.acc[u] || {};
    if (!q) return shellP('Request', '', `<div class="mut">That request isn't here any more.</div><a class="btn sec" href="#people">All people</a>`, 'people');
    const kv = (k, v) => `<div class="acckv"><span>${k}</span><b>${E(v)}</b></div>`;
    const sms = c => { const d = String(c || '').replace(/[^\d+]/g, ''); return d.replace(/\D/g, '').length >= 7 ? `<div class="acckv"><span>Mobile</span><b><a href="sms:${d}">${E(c)}</a></b></div>` : kv('Mobile', c || '—'); }; // tap to text (Neil, 2026-12-11)
    const open = a.s !== 'approved' && !((a.at || 0) >= (q.at || 0));
    const mw = q.dev ? matchOf(u) : null, mp = mw ? P.people[mw] : null;
    const onMS = q.dev ? `<div class="acckv"><span>On MatSideLIVE</span><b>${mp ? `<a class="accok2" href="#people/p/${E(mw)}">✓ ${E(nm(mp))} · ${E(mp.phone || 'Phone')}</a>` : '<span class="accwarn">No match for this mobile</span>'}</b></div>` : '';
    const facts = `${kv('Device', q.dev || phoneOf(q.ua))}${q.dv ? kv('Davie app', davDev(q)) : ''}${onMS}${sms(q.contact)}${q.how ? kv('Referred by', q.how) : ''}${kv('Asked', ago(q.at))}`;
    const top = open ? `<div class="accbtns" style="margin-bottom:14px"><button class="btn" data-acc="approve" data-u="${E(u)}">Approve</button><button class="btn sec" data-acc="decline" data-u="${E(u)}">Decline</button></div>`
      : a.s === 'approved' ? `<div class="card accjoined"><div class="accok sm">✓</div><div><b>${E(q.first || 'They')} ${a.at && a.at >= (q.at || 0) ? 'is approved' : 'was already approved'}</b><div class="mut">Their phone opens by itself.</div></div></div><a class="btn sec" href="#people/p/${E(u)}" style="margin-bottom:14px">Their page</a>`
      : `<div class="card accbox"><b>Declined.</b> If they ask again you'll get a new alert.</div>`;
    return shellP('Request', open ? 'Waiting for you' : a.s === 'approved' ? 'Approved' : 'Declined', `<div class="acct" style="margin:4px 0 ${q.dev ? 4 : 12}px">${E(nm(q))}</div>${q.dev ? '<div class="accdv">Adding a device</div>' : ''}${top}${facts}${open && !q.dev ? `<div class="nslk" style="margin-top:18px"><div class="nset"><div class="nit"><span class="nic"><img src="img/tm/dc.png" alt="" style="width:24px;height:24px;object-fit:contain"></span><div class="ntx"><b>DC Wrestling</b></div><button class="ntg${dcReq(u) ? ' on' : ''}" data-acc="reqdc" data-u="${E(u)}" role="switch" aria-checked="${dcReq(u)}" aria-label="DC Wrestling"><i></i></button></div></div></div>` : ''}`, 'people');
  }
  function personScreen(u) {
    const p = P.people[u] || {}, a = P.acc[u] || {}, me = u === T.uid;
    const name = P.edit ? `<div class="accf"><label>First name</label><input class="inp" id="pf" value="${E(p.first)}"><label>Last name</label><input class="inp" id="pl" value="${E(p.last)}"></div><button class="btn" data-acc="save" data-u="${E(u)}">Save name</button>`
      : `<div class="accrn"><span class="acct" style="margin:0">${E(nm(p))}</span><button class="acclk" data-acc="edit">Edit name</button></div>`;
    const kv = (k, v) => `<div class="acckv"><span>${k}</span><b>${E(v)}</b></div>`;
    const sms = c => { const d = String(c || '').replace(/[^\d+]/g, ''); return d.replace(/\D/g, '').length >= 7 ? `<div class="acckv"><span>Mobile</span><b><a href="sms:${d}">${E(c)}</a></b></div>` : kv('Mobile', c || '—'); }; // tap to text (Neil, 2026-12-11)
    const offb = me ? '' : a.s === 'off' ? `<button class="btn" data-acc="onagain" data-u="${E(u)}">Turn access back on</button>`
      : P.confirm === u ? `<div class="card accbox"><b>Turn off ${E(p.first || 'this person')}'s access?</b> Their phone stops working at once.</div><button class="btn red" data-acc="off" data-u="${E(u)}">Turn off</button><button class="btn sec" data-acc="offno">Cancel</button>`
      : `<button class="btn red" data-acc="off" data-u="${E(u)}">Turn off access</button>`;
    // one switch per person (mock f5), under its heading: it covers every device of theirs
    const tmOn = P.acc[rootOf(u)]?.tm === 'davie', tmB = a.s === 'approved' ? `<h3 style="text-transform:none">MatSideLIVE FOR THIS PERSON</h3><div class="nslk" style="margin-bottom:18px"><div class="nset"><div class="nit"><span class="nic"><img src="img/tm/dc.png" alt="" style="width:24px;height:24px;object-fit:contain"></span><div class="ntx"><b>DC Wrestling</b></div><button class="ntg${tmOn ? ' on' : ''}" data-acc="tm" data-u="${E(u)}" role="switch" aria-checked="${tmOn}" aria-label="DC Wrestling"><i></i></button></div></div></div>` : '';
    if (P.logFor !== u) { P.logFor = u; P.log = null; db('GET', `/log/${u}`, undefined, '&orderBy="$key"&limitToLast=40').then(d => { if (P.logFor === u) { P.log = d || {}; rerender(); } }).catch(() => { P.log = {}; }); }
    // each row names the screen it was on (Neil, 2026-12-15: "a lot of folks … just open the app and appear not to view any other pages"; the rows said only the event)
    const SCN = { event: 'Event', auto: 'Event', bouts: 'Bouts', now: 'Mats', brackets: 'Brackets', scores: 'Scores', wt: 'Weight', bout: 'Matchup', w: 'Wrestler', t: 'Team', pf: 'Profile', cc: 'Control Center', lb: 'Live bout', dual: 'Dual', dm: 'Dual', dmw: 'Matchup', pm: 'Matchup', ta: 'Team', tb: 'Team', dn: 'Duals', dn1: 'Dual', dnt: 'Teams', dnt1: 'Team', db: 'Bout', addw: 'Add a wrestler', home: 'My Events', add: 'Add an event', alerts: 'Alerts', notif: 'Alert settings', people: 'People', sent: 'Sent event', wl: 'Wrestler lookup' };
    const scr = h => { const p = (h || 'home').split('/'); let d = ''; try { d = decodeURIComponent(p[p.length - 1] || '').split('|')[0]; } catch (e) {}
      if (p[0] === 'tm') { // DC Wrestling (team.js, teamx.js): named from the route alone
        const k = p[1] || '', dec = x => { try { return decodeURIComponent(x || ''); } catch (e) { return String(x || ''); } }, cap = x => dec(x).replace(/-+/g, ' ').trim().replace(/(^|\s)[a-z]/g, c => c.toUpperCase());
        const day = x => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(dec(x)); return m ? ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][+m[2] - 1] + ' ' + +m[3] : cap(x); };
        const evn = x => { const s = dec(x), m = /^\d{4}-\d\d-\d\d-?(.*)$/.exec(s); return m ? (day(s) + ' ' + cap(m[1])).trim() : cap(s.replace(/-\d{4}(-g)?$/, '')) + (/-g$/.test(s) ? ' Girls' : ''); };
        if (k === 'sched') return p[2] === 'r' ? 'Team · Results' : 'Team · Schedule';
        if (k === 'roster') return p[2] === 'stats' ? 'Team · Roster stats' : p[2] === 'seed' ? 'Team · Seeding' : 'Team · Roster';
        if (k === 'w') return ('Team · Wrestler ' + cap(p[2])).trim();
        if (k === 'o') return ('Team · Opponent ' + cap(dec(p[2]).split('--').pop())).trim();
        if (k === 'p') return 'Team · Wrestler'; // the one profile inside a pane of the team screen (stage 4)
        if (k === 'stats') return 'Team · Stats';
        if (k === 'mu') return !p[2] ? 'Team · Matchups' : p[4] ? 'Team · Matchup ' + dec(p[4]) : 'Team · Lineup ' + day(p[2]);
        if (k === 'ev') return ('Team · Event ' + evn(p[2])).trim();
        if (k === 'about') return 'Team · About';
        return 'Team home'; }
      if (p[0] === 'wl' && p[1] === 'v') return 'Bout'; // a bout's own page (#wl/v/<event>~<bout>)
      if (p[0] === 'wl' && p[1] === 't' && p[2]) return ('Team ' + d).trim(); // a team's own page (#wl/t/<name>)
      if (p[0] === 'wl' && p[1]) { const m = /^e:~~([^~]*)~/.exec(d); return m && m[1] ? 'Wrestler ' + m[1] : 'Wrestler profile'; } // the one profile (#wl/<key>, or by name and team)
      if (p[0] === 'e') { const k = (p[2] === 'dn' || p[2] === 'dnt') && p[3] ? p[2] + '1' : p[2] || 'event'; return (SCN[k] || k) + (['w', 't', 'pf'].includes(k) && d ? ' ' + d : ''); }
      return SCN[p[0]] || p[0]; };
    const actText = r => r.action === 'viewed' || r.action === 'opened app'
      ? [r.action === 'opened app' ? 'Opened · ' + scr(r.screen) : scr(r.screen), r.title].filter(Boolean).join(' · ')
      : [r.action, r.title || r.event, r.detail].filter(Boolean).join(' · ');
    const acts = P.log ? Object.entries(P.log).sort((x, y) => x[0] < y[0] ? 1 : -1).map(([, r]) => `<div class="acckv"><span>${E(when(Date.parse(r.time)))}</span><b>${E(actText(r))}</b></div>`).join('') : '<div class="mut">Loading…</div>';
    return shellP('Person', a.s === 'off' ? 'Turned off' : devList(u).some(([, x]) => isAct(x)) ? 'Active' : 'Approved', `${name}${sms(p.contact)}${devsOf(u).length ? '' : kv('Device', p.phone || '—')}${p.dv ? kv('Davie app', davDev(p)) : ''}${p.of && P.people[p.of] ? `<div class="acckv"><span>Device of</span><b><a href="#people/p/${E(p.of)}">${E(nm(P.people[p.of]))}</a></b></div>` : ''}${devsOf(u).length ? `<div class="accdevs pg"><span>Devices</span>${devChips(u, true)}</div>` : ''}${kv('Joined', `${p.via || 'Approved'} · ${when(p.joined)}`)}${kv('Last opened', ago(p.seen))}${(() => { if (!P.ana && Date.now() - (P.anaAt || 0) > 60000) { P.anaAt = Date.now(); db('GET', '/ana').then(d => { P.ana = d; rerender(); }).catch(() => {}); } const z = ((P.ana?.people || []).find(x => x.u === (p.of && P.people[p.of] ? p.of : u)) || {}).zip; return z && z.length ? kv('ZIP codes', z.join(', ')) : ''; })()}${p.how ? kv('Referred by', p.how) : ''}
      ${tmB}${offb}<h3>Activity</h3>${acts || '<div class="mut">Nothing yet</div>'}`, 'people');
  }
  function shellP(title, meta, body, back = 'home', mid = '') {
    return `<header class="top accph"><a class="hbk hbt" href="#${back}"><svg class="hbc" viewBox="0 0 10 16" aria-hidden="true"><path d="M8 2 2 8l6 6"/></svg><b>${E(title.toUpperCase())}</b></a>${mid}<span>${E(meta)}</span></header><main class="body acc">${body}</main>`;
  }
  // Analytics (Neil, 2026-12-14: "a analytics button here, where we can start breaking down some of the usage and other details from users"):
  // the Mac's summary of the usage log (tools/matside_analytics.py → /ana, owner's devices only), rebuilt every 5 minutes
  const ALN = { deck: 'On deck', result: 'Results', mat: 'Mat assigned', team: 'Team standings', brackets: 'Brackets posted', request: 'Access requests', place: 'Placements', start: 'Event starting', sent: 'Sent events', test: 'Tests' };
  function anaScreen() {
    if (!P.ana || Date.now() - (P.anaAt || 0) > 60000) { P.anaAt = Date.now(); db('GET', '/ana').then(d => { P.ana = d; if (/^#people\/an/.test(location.hash)) rerender(); }).catch(() => {}); }
    const A = P.ana;
    if (!A) return shellP('Analytics', '', `<div class="accc"><div class="spin"></div></div>`, 'people');
    const T = A.tot || {}, n = x => (x || 0).toLocaleString();
    const tile = (v, l, href) => `<${href ? `a href="${href}"` : 'div'} class="antile"><b>${n(v)}</b><span>${l}</span></${href ? 'a' : 'div'}>`;
    const bars = (rows, lab, val, max = Math.max(1, ...rows.map(val))) => rows.map(r => `<div class="anbr"><span class="anl">${E(lab(r))}</span><span class="anb"><i style="width:${Math.max(2, val(r) / max * 100).toFixed(1)}%"></i></span><b>${n(val(r))}</b></div>`).join('');
    const d0 = (A.days || []).findIndex(d => d[1] > 0), days = (A.days || []).slice(Math.max(d0 < 0 ? 0 : d0, (A.days || []).length - 14)), dmax = Math.max(1, ...days.map(d => d[1]));
    const dl = d => { const t = new Date(d[0] + 'T12:00:00'); return ['S', 'M', 'T', 'W', 'T', 'F', 'S'][t.getDay()]; };
    const cols = `<div class="ancols">${days.map(d => `<${d[1] ? `a href="#people/an/day/${d[0]}"` : 'div'} class="ancol"><em>${d[1] || ''}</em><i style="height:${(d[1] / dmax * 100).toFixed(1)}%"></i><span>${dl(d)}</span><small>${+d[0].slice(8)}</small></${d[1] ? 'a' : 'div'}>`).join('')}</div>`;
    const hrs = A.hours || [], hmax = Math.max(1, ...hrs);
    const hcols = `<div class="ancols hr">${hrs.map((v, h) => `<div class="ancol"><i style="height:${(v / hmax * 100).toFixed(1)}%"></i><span>${h % 6 === 0 ? (h === 0 ? '12a' : h === 12 ? '12p' : h < 12 ? h + 'a' : (h - 12) + 'p') : ''}</span></div>`).join('')}</div>`;
    const ppl = (A.people || []).map(p => `<a class="anp" href="#people/p/${E(p.u)}"><span class="ann"><i class="nf">${E(p.n)}</i><i class="ns">${E(p.n.replace(/^(\S+)\s+(\S).*$/, '$1 $2.'))}</i>${p.own ? ' <em>you</em>' : ''}</span><b>${n(p.o7)}</b><b>${n(p.v7)}</b><b>${n(p.d30)}</b><b>${n(p.ev)}</b><b>${n((p.fw || 0) + (p.ft || 0))}</b><b class="${p.al ? 'on' : ''}">${p.al ? 'On' : '—'}</b></a>`).join('');
    const evs = (A.ev7 || []).map(e => `<a class="anev" href="#people/an/ev/${E(e[0])}"><span>${E(e[1] || 'Event ' + e[0])}</span><b>${n(e[3])}</b><b>${n(e[2])}</b></a>`).join('');
    const who = u => { const p = (A.people || []).find(x => x.u === u); return p ? p.n.split(' ')[0] : ''; };
    const srch = (A.srch || []).slice(0, 12).map(s => `<div class="anev"><span>${E(s[1])}</span><small>${E(who(s[2]))} · ${E(new Date(s[0]).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }))}</small></div>`).join('');
    const dev = Object.entries(T.dev || {}).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${E(k)} ${v}`).join(' · ');
    const body = `<div class="antiles">${tile(T.people, 'People', '#people/an/all')}${tile(T.today, 'Active today', '#people/an/today')}${tile(T.d7, 'Active 7 days', '#people/an/d7')}${tile(T.alertsOn, 'Alerts on', '#people/an/al')}${tile(T.o7, 'Opens 7 days', '#people/an/o7')}${tile(T.v7, 'Screens 7 days', '#people/an/v7')}${tile(T.devices, 'Devices', '#people/an/dev')}${tile(T.new7, 'Joined 7 days', '#people/an/new7')}</div>
      <div class="mut ansub">${dev}</div>
      <h3>People active by day</h3>${cols}
      <h3>Opens by time of day · 30 days</h3>${hcols}
      <h3>People · 7 days</h3><div class="anp hd"><span class="ann"></span><b>Opens</b><b>Screens</b><b>Days</b><b>Events</b><b>Follows</b><b>Alerts</b></div>${ppl}
      <h3>Screens · 7 days</h3>${bars(A.scr7 || [], r => r[0], r => r[1])}
      <h3>Events · 7 days</h3><div class="anev hd"><span></span><b>People</b><b>Screens</b></div>${evs || '<div class="mut">None</div>'}
      <h3>Alerts sent · 7 days</h3>${(A.alerts7 || []).length ? bars(A.alerts7, r => ALN[r[0]] || r[0], r => r[1]) : '<div class="mut">None</div>'}
      <h3>Actions · 30 days</h3>${bars((A.acts || []).filter(r => r[0] && r[0] !== 'joined'), r => r[0][0].toUpperCase() + r[0].slice(1), r => r[1])}
      <h3>Searches</h3>${srch || '<div class="mut">None</div>'}
      <h3>ZIP codes</h3>${(A.zips || []).map(z => `<div class="anev"><span>${E(z[0])}</span><small>${E((z[1] || []).map(who).filter(Boolean).join(', '))} · ${n(z[2])}× · ${E(new Date(z[3]).toLocaleString([], { month: 'short', day: 'numeric' }))}</small></div>`).join('') || '<div class="mut">None</div>'}`;
    return shellP('Analytics', `Updated ${ago(A.at)}`, body, 'people');
  }
  // Analytics: every number opens the people behind it (Neil, 2026-12-14); each row opens that person's page
  function anaList(k, arg) {
    if (!P.ana) { anaScreen(); return shellP('Analytics', '', `<div class="accc"><div class="spin"></div></div>`, 'people/an'); }
    const A = P.ana, PP = A.people || [], days = A.days || [], n = x => (x || 0).toLocaleString(), wk = Date.now() - 7 * 864e5;
    const of = us => { const S = new Set(us || []); return PP.filter(p => S.has(p.u)); };
    const seenT = p => p.seen ? ago(p.seen) : '—';
    const dt = t => t ? new Date(t).toLocaleDateString([], { month: 'short', day: 'numeric' }) : '—';
    let t = '', rows = [], col = '';
    if (k === 'all') { t = 'People'; col = 'Last visit'; rows = [...PP].sort((a, b) => (b.seen || 0) - (a.seen || 0)).map(p => [p, seenT(p)]); }
    else if (k === 'today') { t = 'Active today'; col = 'Last visit'; rows = of((days[days.length - 1] || [])[4]).sort((a, b) => (b.seen || 0) - (a.seen || 0)).map(p => [p, seenT(p)]); }
    else if (k === 'd7') { t = 'Active 7 days'; col = 'Days'; const c = {}; days.slice(-7).forEach(d => (d[4] || []).forEach(u => c[u] = (c[u] || 0) + 1)); rows = of(Object.keys(c)).sort((a, b) => c[b.u] - c[a.u]).map(p => [p, c[p.u]]); }
    else if (k === 'al') { t = 'Alerts on'; col = 'Sent 7 days'; rows = PP.filter(p => p.al).sort((a, b) => (b.a7 || 0) - (a.a7 || 0)).map(p => [p, n(p.a7)]); }
    else if (k === 'o7') { t = 'Opens 7 days'; col = 'Opens'; rows = PP.filter(p => p.o7).sort((a, b) => b.o7 - a.o7).map(p => [p, n(p.o7)]); }
    else if (k === 'v7') { t = 'Screens 7 days'; col = 'Screens'; rows = PP.filter(p => p.v7).sort((a, b) => b.v7 - a.v7).map(p => [p, n(p.v7)]); }
    else if (k === 'dev') { t = 'Devices'; col = 'Devices'; rows = [...PP].sort((a, b) => (b.dev || []).length - (a.dev || []).length).map(p => [p, E((p.dev || []).join(', '))]); }
    else if (k === 'new7') { t = 'Joined 7 days'; col = 'Joined'; rows = PP.filter(p => (p.j || 0) >= wk).sort((a, b) => b.j - a.j).map(p => [p, dt(p.j)]); }
    else if (k === 'day') { const d = days.find(x => x[0] === arg) || []; t = new Date(arg + 'T12:00:00').toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' }); col = 'Last visit'; rows = of(d[4]).map(p => [p, seenT(p)]); }
    else if (k === 'ev') { const e = (A.ev7 || []).find(x => x[0] === arg) || []; t = e[1] || 'Event ' + arg; col = 'Last visit'; rows = of(e[4]).map(p => [p, seenT(p)]); }
    const list = rows.map(([p, v]) => `<a class="anev" href="#people/p/${E(p.u)}"><span>${E(p.n)}${p.own ? ' <em class="anyou">you</em>' : ''}</span><b></b><b>${v}</b></a>`).join('');
    const head = `<div class="anev hd"><span>${n(rows.length)} ${rows.length === 1 ? 'person' : 'people'}${k === 'dev' ? ` · ${n(A.tot && A.tot.devices)} devices` : ''}</span><b></b><b>${E(col)}</b></div>`;
    const ev = k === 'ev' ? `<a class="btn sec" style="margin-top:14px" href="#e/${E(arg)}">Open event</a>` : '';
    return shellP(t, '', head + (list || '<div class="mut">None</div>') + ev, 'people/an');
  }
  // The ☰ menu on My Events (Neil, 2026-12-09: "i want all of these things put into a menu icon at the top right"): owner rows and the request count
  function menu() {
    if (!on || !S.owner) return { owner: false, n: 0, dot: false };
    if (Date.now() - P.at > 30000) pull().then(() => { if ((location.hash || '#home') === '#home') rerender(); });
    const n = waiting().length;
    return { owner: true, n, dot: n > 0 };
  }
  // My Events: a People button for the owner only, with a dot while requests wait
  function homeButton() {
    if (!on || !S.owner) return '';
    if (Date.now() - P.at > 30000) pull().then(() => { if ((location.hash || '#home') === '#home') rerender(); });
    return `<a class="skip accpb" href="#people">People${waiting().length ? '<i class="accd"></i>' : ''}</a>`;
  }

  // Usage log in MatSideLIVE (Neil, 2026-12-09: "move the usage log into Matside"): the rows that went to the Google Sheet go to /log/<uid>, read only by the owner
  const me = () => (S.st === 'ready' || S.st === 'welcome') && T?.uid ? { uid: T.uid, name: nm(S.req || {}) } : null;
  let logN = 0;
  async function log(rows) {
    if (!me()) throw new Error('not in');
    const out = {}; rows.forEach(r => { const k = Date.now().toString(36) + '-' + (logN++).toString(36) + Math.random().toString(36).slice(2, 5); out[k] = r; });
    await db('PATCH', `/log/${T.uid}`, out);
  }
  const write = (method, path, body) => me() ? db(method, path, body) : Promise.reject(new Error('not in')); // notify.js: this phone's own /push and /fol
  return { on, init, sweep, screen, peopleRoute, homeButton, menu, quickAdd: () => OWN.qastart(), q, me, log, write, onToken: f => tokenFns.push(f), get state() { return S.st; }, get owner() { return S.owner; }, get ownDev() { return !!S.ownDev; }, get team() { return tmNow(); }, device: { phone, os, browser, standalone, name: devName, dk } };
})();
