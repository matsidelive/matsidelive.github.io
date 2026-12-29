// flo.js: every FloWrestling read the app makes.
// Two sources. "flo": phones read Flo directly (Flo has refused these since 2026-12-08, except its tournament search).
// "mac" (the default since 2026-12-08): the Mac reads Flo and writes each event to Firebase (Event Tracker/tools/matside_reader.py); phones read
// Firebase, so Flo sees one reader however many phones are watching. ?src=flo switches a phone back to direct reads (kept on the phone), ?src=mac returns it.
'use strict';
const FLO = (() => {
  const API = 'https://prod-web-api.flowrestling.org/api/event-hub/';
  const WWW = 'https://www.flowrestling.org/api/flowrestling/event-hub/';
  const SCHED = 'https://api.flowrestling.org/api/experiences/web/schedule/tab';
  const FB = 'https://mat-side-live-default-rtdb.firebaseio.com';
  const SRC = (() => { try { const q = new URLSearchParams(location.search).get('src'); if (q === 'mac' || q === 'flo') localStorage.setItem('msl_src', q); return localStorage.getItem('msl_src') || 'mac'; } catch (e) { return 'mac'; } })(); // the Mac is the default since 2026-12-08 (Neil: "Yes")
  const viaMac = SRC === 'mac';
  // Home Screen access (access.js): when it's on, every Firebase read and write carries this icon's sign-in; off, AQ() is empty and nothing changes
  const AQ = () => (typeof ACC !== 'undefined' && ACC.on ? ACC.q() : '');

  async function getJSON(url, opts = {}) {
    const r = await fetch(url, { headers: { Accept: 'application/json', ...(opts.body ? { 'Content-Type': 'application/json' } : {}) }, method: opts.body ? 'POST' : 'GET', body: opts.body ? JSON.stringify(opts.body) : undefined, cache: 'no-store', signal: AbortSignal.timeout ? AbortSignal.timeout(20000) : undefined });
    if (!r.ok) throw new Error(r.status + ' ' + url);
    const t = await r.text();
    if (t.trim().startsWith('<')) throw new Error('Flo sent a web page, not data');
    return JSON.parse(t);
  }
  async function pool(items, n, fn) {
    const out = new Array(items.length); let i = 0;
    await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
      while (i < items.length) { const k = i++; try { out[k] = await fn(items[k], k); } catch (e) { out[k] = null; } }
    }));
    return out;
  }

  // ---------- Through the Mac (Firebase) ----------
  // /ev/<id>/v holds a short hash per value; a phone re-reads only values whose hash changed (a whole event is ~450 KB, the list ~2 KB).
  // No signal (Neil, 2026-12-17: "a priority before the weekend"): every read is also saved on the phone (cache msl-data, its time in a header);
  // when the network fails or hangs 20 s, the saved copy is used and OFF.on says so (status row "No signal"). Any read that gets through clears it.
  const DC = 'msl-data', dkey = path => `https://msl.data${path}`, hasC = typeof caches !== 'undefined';
  const OFF = { on: false, at: {} }; // at[event id]: when the newest saved copy shown for that event was saved
  const evOf = path => (path.match(/^\/(?:ev|status)\/([^/]+)/) || [])[1];
  const tmOf = path => /^\/tm\//.test(path); // the team section's pieces (team.js): saved like an event's, and kept whatever is in My Events (dDrop only drops events)
  function dPut(path, val) { if (!hasC || !(evOf(path) || tmOf(path))) return; caches.open(DC).then(c => c.put(dkey(path), new Response(JSON.stringify(val), { headers: { 'x-at': String(Date.now()) } }))).catch(() => {}); }
  async function dGet(path) { if (!hasC) return null; try { const r = await (await caches.open(DC)).match(dkey(path)); if (!r) return null; return { val: await r.json(), at: +r.headers.get('x-at') || 0 }; } catch (e) { return null; } }
  function dDrop(keep) { if (!hasC) return; caches.open(DC).then(async c => { for (const q of await c.keys()) { const id = evOf(new URL(q.url).pathname); if (id && !keep.has(id)) c.delete(q); } }).catch(() => {}); } // events no longer in My Events
  const netFail = e => !/^\d{3} /.test(e && e.message || '');
  const CACHED = new Set(); // paths whose last answer was the phone's saved copy (timeout or offline), not the version the Mac has now
  const fbJSON = async path => {
    let r;
    try { r = await fetch(`${FB}${path}.json${AQ()}`, { cache: 'no-store', signal: AbortSignal.timeout ? AbortSignal.timeout(20000) : undefined }); }
    // a slow read (timeout) on a busy gym's LTE uses the saved copy but isn't "offline"; only a failed connection is (Neil's 9:51 screenshot, Tiger 2026-12-21: OFFLINE on LTE)
    catch (e) { const d = netFail(e) && await dGet(path); if (!d) throw e; CACHED.add(path); if (e && e.name === 'TimeoutError' && navigator.onLine !== false) return d.val; OFF.on = true; OFF.last = path; const id = evOf(path); if (id) OFF.at[id] = Math.max(OFF.at[id] || 0, d.at); return d.val; }
    if (!r.ok) throw new Error(r.status + ' MatSideLIVE server');
    const j = await r.json(); CACHED.delete(path); if (OFF.on) back(); dPut(path, j); good(evOf(path)); return j;
  };
  // when each event last got through (localStorage msl_good: {id: ms}), so the offline bar always has a time even when nothing is read offline
  let GOOD = (() => { try { return JSON.parse(localStorage.getItem('msl_good') || '{}'); } catch (e) { return {}; } })(), goodT = 0;
  function good(id) { if (!id) return; GOOD[id] = Date.now(); GOOD._ = GOOD[id]; if (Date.now() - goodT > 5000) { goodT = Date.now(); try { localStorage.setItem('msl_good', JSON.stringify(GOOD)); } catch (e) {} } }
  addEventListener('pagehide', () => { try { localStorage.setItem('msl_good', JSON.stringify(GOOD)); } catch (e) {} });
  // signal back: clear the flag and tell the app to read again (app.js 'msl-online'); checked when the phone says it's online and every 20 s
  function back() { OFF.on = false; OFF.at = {}; dispatchEvent(new Event('msl-online')); }
  const probe = () => { if (OFF.on && OFF.last && navigator.onLine !== false) fbJSON(evOf(OFF.last) ? `/status/${evOf(OFF.last)}` : OFF.last).catch(() => {}); }; // a small read
  addEventListener('online', probe); setInterval(probe, 20000);
  const wantAt = {}, verP = {}, cache = {};
  function want(id) { // tells the Mac this event is open (it reads events opened in the last 30 min); at most once a minute
    if (RP(id) || Date.now() - (wantAt[id] || 0) < 60000) return; wantAt[id] = Date.now();
    fetch(`${FB}/want/${id}.json${AQ()}`, { method: 'PUT', body: '{".sv":"timestamp"}' }).catch(() => {});
  }
  // Live push (Neil, 2026-12-08: option A): the phone holds one open connection to /ev/<id>/v and Firebase sends each change the moment
  // the Mac writes it, instead of the phone asking every 10 s. If the connection drops, the app falls back to asking every 10 s.
  const live = {};
  // the Replay event (replay.js) is answered on the phone: no server, its "push" is a 1 s tick
  const RP = id => typeof RPX !== 'undefined' && RPX.is(id);
  function watchReplay(id, onChange) {
    const L = live[id] = { map: null, ok: false, at: 0, beat: Date.now(), fn: onChange, es: { close() { clearInterval(L.iv); } } };
    RPX.load(id).then(() => { const tick = () => { L.map = RPX.versions(id); L.ok = true; L.at = L.beat = Date.now(); verP[id] = { t: Date.now(), v: Promise.resolve(L.map) }; onChange(); }; tick(); L.iv = setInterval(tick, 1000); }).catch(() => {});
    return true;
  }
  function watch(id, onChange) {
    unwatch(id);
    if (RP(id)) return watchReplay(id, onChange);
    if (typeof EventSource === 'undefined') return false;
    const L = live[id] = { map: null, ok: false, at: 0, beat: Date.now(), fn: onChange, es: new EventSource(`${FB}/ev/${id}/v.json${AQ()}`) };
    const got = (ev, isPatch) => {
      let d; try { d = JSON.parse(ev.data); } catch (e) { return; }
      const path = (d.path || '/').replace(/^\//, ''), data = d.data;
      if (!path) L.map = isPatch ? { ...(L.map || {}), ...(data || {}) } : (data || {});
      else { L.map = { ...(L.map || {}) }; if (data == null) delete L.map[path]; else L.map[path] = data; }
      L.ok = true; L.at = L.beat = Date.now();
      verP[id] = { t: Date.now(), v: Promise.resolve(L.map) };
      if (OFF.on) back(); good(id);
      if (Date.now() - (L.saved || 0) > 10000 && L.map.event) { L.saved = Date.now(); dPut(`/ev/${id}/v`, L.map); }
      onChange();
    };
    L.es.addEventListener('put', e => got(e, false));
    L.es.addEventListener('patch', e => got(e, true));
    L.es.addEventListener('keep-alive', () => { L.ok = true; L.beat = Date.now(); if (OFF.on) back(); });
    L.es.onerror = () => { L.ok = false; }; // EventSource reconnects by itself; meanwhile the 10 s checks carry on
    L.es.addEventListener('cancel', () => { L.ok = false; L.es.close(); });
    return true;
  }
  if (typeof ACC !== 'undefined' && ACC.on) ACC.onToken(() => Object.keys(live).forEach(id => watch(id, live[id].fn))); // a renewed sign-in reopens the live connections with it
  function unwatch(id) { const L = live[id]; if (L) { L.es.close(); delete live[id]; } }
  // a connection can die without an error (Jim Butler, Eye of the Tiger 2026-12-12: scores stuck 10-12 min until he restarted, after switching
  // to Messages): Firebase sends a keep-alive about every 30 s, so 50 s of silence means dead. Then the phone reads directly and the connection
  // is reopened; it is also reopened whenever the app comes back on screen
  const STALE = 50000, alive = L => L && Date.now() - L.beat < STALE;
  const streaming = id => !!(live[id]?.ok && live[id].map?.event && alive(live[id])); // connected, current, and the Mac has this event
  const rewatch = id => { const L = live[id]; if (!L) return; delete verP[id]; watch(id, L.fn); try { L.fn(); } catch (e) {} };
  setInterval(() => { Object.keys(live).forEach(id => { if (!alive(live[id])) rewatch(id); }); }, 10000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) Object.keys(live).forEach(rewatch); });
  addEventListener('online', () => Object.keys(live).forEach(rewatch)); // signal back: reconnect at once
  const pushedAt = id => live[id]?.at || 0;
  function versions(id) { // memoized for 4 s so one refresh asks once
    want(id);
    if (RP(id)) return RPX.load(id).then(() => RPX.versions(id));
    if (streaming(id)) return Promise.resolve(live[id].map); // pushed: always current, no read needed
    const p = verP[id];
    if (p && Date.now() - p.t < 4000) return p.v;
    const v = (async () => {
      for (let i = 0; i < 20; i++) { // first open of an event: the Mac starts reading within ~5 s and needs ~15-30 s for the brackets
        const v = await fbJSON(`/ev/${id}/v`);
        if (v && v.event && v.divisions) return v;
        await new Promise(r => setTimeout(r, 3000));
      }
      throw new Error('The MatSideLIVE Mac has not read this event yet');
    })();
    verP[id] = { t: Date.now(), v };
    v.catch(() => { delete verP[id]; });
    return v;
  }
  async function fbGet(id, key) {
    const h = (await versions(id))[key];
    if (!h) throw new Error('not on the MatSideLIVE server: ' + key);
    const c = cache[id + '/' + key];
    if (c && c.h === h) return c.val;
    const p = `/ev/${id}/r/${key}`, val = RP(id) ? RPX.get(id, key) : JSON.parse(await fbJSON(p));
    if (!CACHED.has(p)) cache[id + '/' + key] = { h, val }; // a saved copy served on a timeout or offline isn't version h: ask again next tick, or the stale copy stayed until the Mac next changed that key (audit 2026-12-22)
    return val;
  }
  const evData = async id => viaMac ? (await fbGet(id, 'event')).data : (await getJSON(API + id)).data;
  const divData = async id => viaMac ? (await fbGet(id, 'divisions')).data : (await getJSON(`${API}${id}/brackets/divisions?filter=null&search=null&tab=null`)).data;

  // ---------- Event search ----------
  function walkRows(o, acc) {
    if (Array.isArray(o)) o.forEach(v => walkRows(v, acc));
    else if (o && typeof o === 'object') {
      if (Array.isArray(o.cells)) {
        const j = JSON.stringify(o);
        const id = (j.match(/\/events\/(\d+)/) || [])[1];
        const st = (j.match(/"startDateTime":"([^"]+)"/) || [])[1];
        const en = (j.match(/"endDateTime":"([^"]+)"/) || [])[1];
        const tbd = /"startTimeTbd":true/.test(j);
        if (id && st) {
          const cell = k => o.cells.find(c => c.key === k);
          const ev = cell('event'), loc = cell('location');
          acc.push({ id, title: ev?.data?.text || '', place: loc?.data?.text || '', start: st, end: en || st, tbd });
        }
        return;
      }
      Object.values(o).forEach(v => walkRows(v, acc));
    }
  }
  // Flo lists today's and upcoming matches first, then past ones newest first, 100 a page. A broad search ("Mooresville", Dec 8, 2026:
  // 22 upcoming among hundreds) can run past one page, so read on until a page reaches events that ended before today (at most 4 pages).
  // Flo matches event names, partial words, towns and venues; not street addresses or zip codes (checked Dec 8, 2026).
  async function search(text, maxPages = 4) {
    const tz = encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/New_York');
    const day0 = new Date(); day0.setHours(0, 0, 0, 0);
    const seen = new Set(), out = [];
    for (let p = 0; p < maxPages; p++) {
      const d = await getJSON(`${SCHED}?version=1.33.2&site_id=2&limit=100&offset=${p * 100}&tz=${tz}&enableMultiday=true&search=${encodeURIComponent(text)}`);
      const acc = []; walkRows(d.searchResults || d, acc);
      acc.forEach(e => { if (!seen.has(e.id)) { seen.add(e.id); out.push(e); } });
      if (acc.length < 50 || acc.some(e => new Date(e.end) < day0)) break;
    }
    return out;
  }

  // Flo's plain day list leaves most events out (Dec 11, 2026: 38 of 128) and a big page stops short, so read it level by level, 50 rows a page
  const LEVELS = ['High School', 'Youth', 'College', 'Other', 'International', 'Senior'];
  async function day(date, onTick) { // every Flo event on one date (YYYY-MM-DD); onTick(share) as each page lands, adding up to 1 per level
    const tz = encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/New_York');
    const lists = await pool(LEVELS, 3, async lv => {
      const acc = [], url = off => `${SCHED}/${date}?version=1.33.2&tz=${tz}&site_id=2&limit=50&offset=${off}&enableMultiday=true&facets=${encodeURIComponent(JSON.stringify({ Level: lv }))}`;
      let credit = 0; const tick = rows => { const a = (1 - credit) / 2; credit += a; onTick && onTick(a, rows); };
      // Pages three at a time (busy Saturdays run 4 to 5 pages a level), so the last lists don't hold the bar still
      for (let off = 0; off < 1000; off += 150) {
        const pages = await Promise.all([0, 50, 100].map(k => getJSON(url(off + k)).then(d => { const a = []; walkRows(d, a); tick(a.length); return a; })));
        pages.forEach(a => acc.push(...a));
        if (pages.some(a => !a.length)) break;
      }
      onTick && onTick(1 - credit);
      return acc;
    });
    if (lists.every(l => l === null)) throw new Error('Flo schedule unavailable');
    const seen = new Set();
    return lists.flat().filter(e => e && !seen.has(e.id) && seen.add(e.id));
  }
  // Flo sometimes stores a place with latitude and longitude swapped (EB Memorial at Mallard Creek, Charlotte: "latitude -80.77, longitude 35.37")
  function fixC(c) {
    if (!c || c.latitude == null || c.longitude == null) return null;
    let { latitude: lat, longitude: lon } = c;
    if (Math.abs(lat) > 90 || (lat < -60 && lon > 15 && lon < 72)) [lat, lon] = [lon, lat]; // a North American place read backwards
    return lat || lon ? { lat, lon } : null;
  }
  async function meta(id) { // where it is and what kind of event (for the Add screen's lists and filters)
    const d = await evData(id), c = d.location?.coordinates;
    const t = d.title || '';
    const dual = !!d.isSeasonDual || (!d.isSeasonTournament && /\s@\s|\bvs\.?\s|\bduals?\b|\btri[- ]?(match|meet|dual)|\btriangular\b|\bquad\b/i.test(t));
    // listed: Flo only lists it from a team's season schedule (isSeasonTournament/isSeasonDual); those never carry brackets or scores. signup: entries taken through Flo, brackets come later.
    return { coords: fixC(c), dual, listed: !!(d.isSeasonTournament || d.isSeasonDual), signup: (d.registrations || []).length > 0, genders: d.genders || [], levels: d.competitionLevels || [] };
  }
  // weights: weight classes set up on Flo, counted even while hidden (Flo keeps them hidden until brackets are published). -1: no bracket system at all (stream-only).
  // Tournaments set their weight classes up days ahead (Tri County MS, Dec 11, 2026: 18 hidden weights four days out); duals have 0 or 1.
  // Only brackets named for a weight count ("76A lbs", "106", "G100", "HWT"). Duals events name theirs for pools and rounds ("Pool A", "R4 Dual 1",
  // "Pool I (1st-3rd Place)") and run team against team on one mat, with no live mat data: -2 (Neil, 2026-12-07: "This is not a for typical duals matches").
  const isWeight = t => { t = String(t || '').trim(); return /^[a-z]{0,2}\s?-?\s?\d{2,3}\b/i.test(t) || /\d{2,3}\s*[a-z]?\s*(lbs?|kg)\b/i.test(t) || /^(hwt|heavy|unl)/i.test(t) || (!/\b(pool|duals?|round|place|session|mats?)\b/i.test(t) && /\b\d{2,3}\b/.test(t)); };
  // weightSetup: {code, total, divs, posted}. code is what weights() returns; total = weight classes across every division
  // (2026 Combat Christmas Classic, Dec 19: 35 weights over 7 age divisions, all still hidden 12 days out); posted = brackets Flo shows.
  async function weightSetup(id) {
    try {
      const o = Object.values((await divData(id))?.bracketOptionsContent?.bracketOptions || {});
      const per = o.map(l => l.filter(b => isWeight(b.text)).length), w = Math.max(0, ...per), all = o.reduce((n, l) => n + l.length, 0);
      return { code: w < 5 && all >= 2 ? -2 : w, total: per.reduce((a, b) => a + b, 0), divs: per.filter(Boolean).length, posted: o.reduce((n, l) => n + l.filter(b => !b.isDisabled).length, 0) };
    } catch (e) { return { code: -1, total: 0, divs: 0, posted: 0 }; }
  }
  async function weights(id) { return (await weightSetup(id)).code; }
  async function running(id) { // {live, teams}: live = wrestlers from 2+ teams entered AND (bouts in the mat queue OR brackets posted)
    let teams = -1;
    try { teams = new Set(((await getJSON(`${API}${id}/participants`, { body: { filters: [], search: null, limit: 100, offset: 0 } })).data || []).map(x => x.teamId || x.teamName)).size; } catch (e) {}
    if (teams >= 0 && teams < 2) return { live: false, teams };
    try { if (((await getJSON(`${API}${id}/activities/schedule?fresh=true`)).data || []).length) return { live: true, teams }; } catch (e) {}
    try { return { live: (await divisions(id)).some(v => v.brackets.length), teams }; } catch (e) { return { live: false, teams }; }
  }
  async function coords(id) { const d = await evData(id); return fixC(d.location?.coordinates); }

  // ---------- One event ----------
  async function event(id) {
    const d = await evData(id);
    const a = d.location?.address || {};
    return { id: String(d.coreId || id), hubId: d.id || d.eventId, title: d.title, status: d.status || d.eventStatus, start: d.wrestleStart || d.startDate, floStart: d.startDate, startSrc: d.wrestleStart ? d.wrestleSrc || 'flo' : '', end: d.endDate, days: +d.numberOfDays || 0,
      tz: d.timeZone || 'America/New_York', venue: d.location?.name || '', line1: a.line1 || '', city: a.city || '', state: a.state || '', zip: a.zipCode || '' };
  }
  async function divisions(id) {
    const d = await divData(id);
    const divs = Object.values(d.divisionContent?.divisions || {}).flat();
    const opts = d.bracketOptionsContent?.bracketOptions || {};
    const out = divs.map(v => ({ id: v.divisionId, name: v.text, brackets: (opts[v.divisionId] || []).filter(b => !b.isDisabled).map(b => ({ id: b.bracketId, weight: b.text })) }));
    // Some events file their brackets under a group with no named division (Tri County MS Championship, Dec 11, 2026): keep those too
    for (const [k, list] of Object.entries(opts)) if (!out.some(v => v.id === k) && list.some(b => !b.isDisabled)) out.push({ id: k, name: d.divisionContent?.title || 'Tournament', brackets: list.filter(b => !b.isDisabled).map(b => ({ id: b.bracketId, weight: b.text })) });
    // weights in number order: Flo lists a weight added later at the end (Eye of the Tiger 2026-12-12: 157 after 285); names that aren't numbers keep their place after them
    const wn = b => { const n = parseFloat(String(b.weight).replace(/[^\d.]/g, '')); return isNaN(n) ? Infinity : n; };
    out.forEach(v => v.brackets.sort((a, b) => wn(a) - wn(b)));
    return out;
  }
  async function bracket(id, bracketId) { return viaMac ? fbGet(id, 'b_' + bracketId) : getJSON(`${WWW}${id}/brackets-compact/${bracketId}`); }
  async function brackets(id, list) { return pool(list, 6, b => bracket(id, b)); }
  // Through the Mac, the mat queue comes from Flo's own bout-schedule and mat-center feeds (format learned live, 2026-12-08),
  // turned into the activity shape the app already uses: {activity: {id, area: {name}, activityStatus, order, number, detail}}
  const matLabel = v => { const t = typeof v === 'string' ? v : v && (v.name || v.title || v.label || v.displayName) || ''; return /mat|\d/i.test(t) ? normMat(t) : ''; };
  // Flo spells one event's mats several ways (Tri County MS, 2026-12-11: "Mat #1", "Mat#2", "Mat 3"); all show as Mat 1, Mat 2, Mat 3
  function normMat(t) { return String(t).trim().replace(/^MAT/i, 'Mat').replace(/^Mat\s*#?\s*(\d+)(?:\s*[-–:(].*)?$/i, 'Mat $1'); } // "Mat 1 - Upper Gym" (Tiger 2026) → Mat 1
  function normKeys(o) { return o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).map(([k, v]) => [normMat(k), v])) : o; }
  function matOf(x) { // the mat name wherever Flo put it on one queue entry
    for (const o of [x, x.detail || {}]) for (const k of ['area', 'areaName', 'mat', 'matName', 'matArea', 'eventArea']) { const t = matLabel(o[k]); if (t) return t; }
    return '';
  }
  function matIndex(feed) { // id -> mat name, from mat-center/areas: every id found inside a mat belongs to that mat
    const out = {};
    for (const mt of (feed && feed.mats) || []) {
      const name = matLabel(mt) || matLabel(mt.area) || matLabel(mt.name); if (!name) continue;
      (function w(o) { if (!o || typeof o !== 'object') return; for (const [k, v] of Object.entries(o)) { if (/^(ofpId|id|activityOfpId|boutOfpId)$/.test(k) && typeof v === 'string' && !(v in out)) out[v] = name; else w(v); } })(mt);
    }
    return out;
  }
  async function macSchedule(id) {
    const [q0, mf, lq] = await Promise.all([fbGet(id, 'sched').catch(() => null), fbGet(id, 'mats').catch(() => null), versions(id).then(v => v.lq ? fbGet(id, 'lq') : null).catch(() => null)]);
    // the live feed (Neil, 2026-12-13: "as fast as possible"): bouts Flo changed since the Mac's last full snapshot, laid over it; a finished bout leaves the queue
    let q = q0;
    if (lq && q0) {
      const ts = x => Date.parse(x?.updatedAt) || 0, mp = (a, b) => b ? { ...(a || {}), ...b, team: { ...(a?.team || {}), ...Object.fromEntries(Object.entries(b.team || {}).filter(([, v]) => v != null)) } } : a;
      // names too: Flo's schedule can lose a bout's wrestlers while its live feed has them (NDI final 157, 2026-12-13: Mats and the dual page said TBD)
      const pp = p => p && { score: p.score, color: p.color, team: p.team, ...(p.lastName ? { firstName: p.firstName, lastName: p.lastName } : {}) };
      const seen = new Set(), out = [];
      for (const x of q0.matches || []) { const a = lq[x.ofpId]; seen.add(x.ofpId);
        if (!a || ts(a) <= ts(x)) { // older overlay: keep Flo's schedule, but fill wrestlers it has lost
          const nm = (p, q) => p && !p.lastName && q?.lastName ? { ...p, firstName: q.firstName, lastName: q.lastName } : p, d = x.detail || {}, e = a?.detail || {};
          out.push(a && ((!d.topEventParticipant?.lastName && e.topEventParticipant?.lastName) || (!d.bottomEventParticipant?.lastName && e.bottomEventParticipant?.lastName))
            ? { ...x, detail: { ...d, topEventParticipant: nm(d.topEventParticipant || {}, e.topEventParticipant), bottomEventParticipant: nm(d.bottomEventParticipant || {}, e.bottomEventParticipant) } } : x); continue; }
        if (a.activityStatus === 'completed') continue;
        const d = x.detail || {}, e = a.detail || {};
        out.push({ ...x, activityStatus: a.activityStatus || x.activityStatus, order: a.order ?? x.order, updatedAt: a.updatedAt,
          detail: { ...d, matName: e.matName || d.matName, periodName: e.periodName, periodNumber: e.periodNumber, clocks: e.clocks || d.clocks, control: e.control,
            topEventParticipant: mp(d.topEventParticipant, pp(e.topEventParticipant)),
            bottomEventParticipant: mp(d.bottomEventParticipant, pp(e.bottomEventParticipant)) },
          ...(a.dualProgression ? { dualProgression: a.dualProgression } : {}) }); }
      // a bout missing from the snapshot comes from the overlay only if Flo changed it in the last 3 min (the snapshot is at most ~60 s old);
      // an older one has left the queue (National Duals 2026-12-13: an overlay left from the afternoon showed 3 bouts live on an empty schedule)
      for (const [k, a] of Object.entries(lq)) if (!seen.has(k) && /^(assigned|on-deck|live)$/.test(a.activityStatus || '') && Date.now() - ts(a) < 180000) out.push(a);
      q = { ...q0, matches: out };
    }
    const where = matIndex(mf);
    // Flo's Mat Center feed and its bout schedule each run a few seconds ahead of the other (Tri County MS, 2026-12-11: #19 live on Mat Center while the
    // schedule still said on deck); each bout takes whichever copy Flo updated last
    const mc = {}; for (const mt of (mf && mf.mats) || []) for (const b of mt.bouts || []) if (b && b.ofpId) mc[b.ofpId] = { ...b, matName: b.matName || mt.matName };
    const newer = x => { const y = mc[x.ofpId || x.id]; return y && (Date.parse(y.updatedAt) || 0) > (Date.parse(x.updatedAt) || 0) ? { ...x, activityStatus: y.activityStatus, updatedAt: y.updatedAt, detail: { ...(x.detail || {}), ...(y.detail || {}) } } : x; };
    return ((q && q.matches) || []).map(newer).map(x => {
      const d = x.detail || {}, aid = x.ofpId || x.id;
      const area = matOf(x) || where[aid] || '';
      const ls = d.liveState || (x.activityStatus === 'live' || x.activityStatus === 'in-progress' ? { periodNumber: d.periodNumber || d.period || (d.currentPeriod && d.currentPeriod.number) || 1, clocks: d.clocks, at: Date.parse(x.updatedAt) || 0 } : null);
      return { activity: { id: aid, area: area ? { name: area } : null, activityStatus: x.activityStatus, ...(x.dualProgression ? { dual: x.dualProgression } : {}), updatedAt: x.updatedAt, order: x.order, number: x.number ?? x.boutNumber ?? x.matchNumber ?? d.boutNumber ?? d.matchNumber,
        detail: { ...d, bracketId: d.bracketId ?? d.bracketOfpId ?? x.bracketOfpId, roundName: d.roundName ?? d.round, liveState: ls } } };
    });
  }
  // when each bout went live on each mat, measured by the Mac all day (null when not reading through the Mac)
  // Nights this phone has seen (localStorage msl_nt, newest 60): the Mac keeps a night's /status started and over false and says its state in nst and nov,
  // so only these events ask for those two; every other event's status reads are as before.
  const NT = (() => { try { return JSON.parse(localStorage.getItem('msl_nt') || '[]').map(String); } catch (e) { return []; } })();
  const ntSet = (id, on) => { id = String(id); const i = NT.indexOf(id); if (on === (i >= 0)) return; if (on) { NT.push(id); if (NT.length > 60) NT.shift(); } else NT.splice(i, 1); try { localStorage.setItem('msl_nt', JSON.stringify(NT)); } catch (e) {} };
  async function dualMeet(id) { if (!viaMac) return {}; const [p, r, n] = await Promise.all([fbGet(id, 'dmp').catch(() => null), fbGet(id, 'dmr').catch(() => null), fbGet(id, 'dmn').catch(() => null)]);
    ntSet(id, !!(n && Array.isArray(n.d) && Array.isArray(n.tm))); return { p, r, n }; } // dual meets: lineup preview and Flo's results (the Mac, matside_dualmeet.py); n = a night of several duals (/r/dmn, one-app plan stage 2), read only when the Mac's version list has it
  const dualOf = (id, k) => viaMac ? fbGet(id, 'dn_' + k).catch(() => null) : Promise.resolve(null); // one dual of a night (/r/dn_<k>), fetched when that dual is opened
  // One bout's scorebook from the Mac's own records ("v:<event>~<bout id>" or "v:<event>~<dual>~<weight>" through the lookup's /wl → /wlr, matside_lookup.py):
  // asked once a visit, one ask at a time; every answer is saved like an event read, so a bout seen before shows at once and with no signal.
  // book(ev, key, cb) → { v, st }: st 'wait', 'ok', 'none' (the Mac knows no such bout) or 'fail' (no answer and nothing saved); cb() when it changes
  const BK = {}; let bkQ = Promise.resolve();
  const vbPut = (path, val) => { if (!hasC) return; caches.open(DC).then(async c => { await c.put(dkey(path), new Response(JSON.stringify(val), { headers: { 'x-at': String(Date.now()) } }));
    const ks = (await c.keys()).filter(q => new URL(q.url).pathname.startsWith('/vb/')); for (const q of ks.slice(0, Math.max(0, ks.length - 300))) c.delete(q); }).catch(() => {}); }; // the newest 300 bout answers are kept
  function book(ev, key, cb) {
    const k = ev + '~' + key, old = BK[k]; if (old && !(old.st === 'fail' && Date.now() - old.t > 30000)) return old;
    const c = BK[k] = { v: null, st: 'wait', t: Date.now() }, path = `/vb/${ev}/${encodeURIComponent(key)}`; // saved apart from the event's own data, so a bout opened from a team page or the lookup is still there at the next start with no signal
    const set = (v, st) => { const j = JSON.stringify(v), ch = j !== c.j || st !== c.st; c.v = v; c.j = j; c.st = st; if (ch && cb) try { cb(); } catch (e) {} };
    const sv = dGet(path).then(d => { if (d && d.val && c.st === 'wait' && !c.v) { c.v = d.val; c.j = JSON.stringify(d.val); c.old = true; if (cb) try { cb(); } catch (e) {} } }).catch(() => {});
    bkQ = bkQ.then(() => typeof wlAsk === 'function' ? wlAsk({ id: ('v:' + k).slice(0, 80) }) : null).catch(() => null).then(async r => { await sv; // with no signal the ask fails at once: the saved copy is read first
      if (r && r.v && typeof r.v === 'object') { vbPut(path, r.v); c.old = false; set(r.v, 'ok'); }
      else if (r && r.v === 0) set(null, 'none');
      else if (c.v) set(c.v, 'ok'); // no answer: the saved copy stands
      else set(null, 'fail');
    });
    return c;
  }
  async function potential(id, full) { if (!viaMac) return {}; const on = !!(await versions(id)).pm; return { on, pm: on && full ? await fbGet(id, 'pm') : null }; } // tournaments before brackets: likely wrestlers per weight (matside_dualmeet.py field)
  async function duals(id) { if (!viaMac) return null; return fbGet(id, 'dm').catch(() => null); } // dual events: every bout of every dual (the Mac, from Flo's results)
  async function pace(id) { if (!viaMac) return null; const p = await fbGet(id, 'pace').catch(() => null); return p && { ...p, starts: normKeys(p.starts), live: normKeys(p.live), past: normKeys(p.past) }; }
  async function schedule(id) { if (viaMac) return macSchedule(id); return (await getJSON(`${API}${id}/activities/schedule?fresh=true`)).data || []; }
  async function boutDetail(id, boutId) { if (viaMac) throw new Error('not read through the Mac yet'); return (await getJSON(`${API}${id}/brackets/bout-detail/${boutId}`)).data; }
  // every team at 0 = an event without team scoring (2025 Combat Christmas Classic: all 0, all 1st): no team scores at all, never a "champion" at 0
  const noTS = gs => (gs || []).every(g => (g.items || []).every(t => !+t.score)) ? [] : gs;
  async function teamScores(id) { return noTS(await teamScores0(id)); }
  async function teamScores0(id) {
    if (viaMac) return (await fbGet(id, 'scores').catch(() => null)) || [];
    const groups = (await getJSON(`${API}${id}/team-scores`)).results || [];
    const res = await pool(groups, 3, g => getJSON(`${API}${id}/team-scores/group?groupFilter=${encodeURIComponent(JSON.stringify({ id: 'teamScoreGroup', type: 'string', value: g.id }))}`));
    return groups.map((g, i) => ({ id: g.id, title: g.title, items: res[i]?.items || [] }));
  }
  async function teams(id) {
    if (viaMac) return (await fbGet(id, 'teams').catch(() => null)) || [];
    let out = [], off = 0;
    for (;;) { const d = (await getJSON(`${API}${id}/teams`, { body: { filters: [], search: null, limit: 50, offset: off } })).data?.results || []; out = out.concat(d); if (d.length < 50) break; off += 50; }
    return out;
  }
  async function participants(id) {
    if (viaMac) return (await fbGet(id, 'people').catch(() => null)) || [];
    let out = [], off = 0;
    for (;;) { const d = (await getJSON(`${API}${id}/participants`, { body: { filters: [], search: null, limit: 100, offset: off } })).data || []; out = out.concat(d); if (d.length < 100 || off > 3000) break; off += 100; }
    return out;
  }
  function parseId(text) {
    const m = String(text).match(/events\/(\d{5,})/) || String(text).trim().match(/^(\d{5,})$/);
    return m ? m[1] : null;
  }
  // has the event's first bout gone on a mat or finished? The Mac marks it in /status/<id>/started (Neil, 2026-12-09: "Not live until first match starts")
  async function started(id) { if (RP(id)) return true; return (await fbJSON(`/status/${id}/started`)) === true; }
  async function evStatus(id) { if (RP(id)) return { started: true, over: false }; const nt = NT.includes(String(id)), q = k => fbJSON(`/status/${id}/${k}`).catch(() => null);
    const [a, b, c, d] = await Promise.all([fbJSON(`/status/${id}/started`), fbJSON(`/status/${id}/over`), nt ? q('nst') : null, nt ? q('nov') : null]); return { started: a === true || c === true, over: !!b || !!d }; } // over: the Mac's judgement, nothing left on the mats for 15 min
  // live bout scoring, written by the Mac from Flo's MatCenter feed (tools/matside_live.py): one record per bout, and an index from bout number
  const liveBout = async (id, ids, n) => { if (!viaMac) return null; const v = await versions(id).catch(() => ({}));
    let k = ids.find(x => x && v['lv_' + x]); if (!k && n != null && n !== '' && v.lvi) { const ix = await fbGet(id, 'lvi').catch(() => ({})); k = ix[String(n)]; }
    return k && v['lv_' + k] ? fbGet(id, 'lv_' + k).catch(() => null) : null; };
  const rec = (id, pid) => viaMac && pid ? fbJSON(`/ev/${RP(id) ? RPX.src(id) || '16231589' : id}/rec/${encodeURIComponent(pid)}`).catch(() => null) : Promise.resolve(null); // wrestler records, written by the Mac (matside_records.py)
  const offline = () => OFF.on, offAt = id => OFF.at[id] || GOOD[id] || 0, offAtAny = () => Math.max(0, GOOD._ || 0, ...Object.values(OFF.at));
  // DC Wrestling (team.js): one read of /tm/<path> with the same saved copy and no-signal rules as an event's; old = the answer is the phone's saved copy
  const tm = path => fbJSON('/tm/' + path).then(val => ({ val, old: CACHED.has('/tm/' + path) })), tmSaved = path => dGet('/tm/' + path);
  return { tm, tmSaved, offline, offAt, offAtAny, dDrop, rec, liveBout, normMat, started, evStatus, duals, dualMeet, dualOf, book, potential, SRC, watch, unwatch, streaming, pushedAt, pace, LEVELS, search, day, meta, weights, weightSetup, isWeight, running, coords, pool, event, divisions, bracket, brackets, schedule, boutDetail, teamScores, teams, participants, parseId };
})();
