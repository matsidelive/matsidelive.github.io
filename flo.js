// flo.js: every FloWrestling read the app makes. Phones read Flo directly; nothing is stored on a server.
'use strict';
const FLO = (() => {
  const API = 'https://prod-web-api.flowrestling.org/api/event-hub/';
  const WWW = 'https://www.flowrestling.org/api/flowrestling/event-hub/';
  const SCHED = 'https://api.flowrestling.org/api/experiences/web/schedule/tab';

  async function getJSON(url, opts = {}) {
    const r = await fetch(url, { headers: { Accept: 'application/json', ...(opts.body ? { 'Content-Type': 'application/json' } : {}) }, method: opts.body ? 'POST' : 'GET', body: opts.body ? JSON.stringify(opts.body) : undefined, cache: 'no-store' });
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
  async function search(text) {
    const tz = encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/New_York');
    const d = await getJSON(`${SCHED}?version=1.33.2&site_id=2&limit=100&offset=0&tz=${tz}&enableMultiday=true&search=${encodeURIComponent(text)}`);
    const acc = []; walkRows(d.searchResults || d, acc);
    const seen = new Set();
    return acc.filter(e => !seen.has(e.id) && seen.add(e.id));
  }

  async function day(date) { // every Flo event on one date (YYYY-MM-DD)
    const tz = encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/New_York');
    const d = await getJSON(`${SCHED}/${date}?version=1.33.2&tz=${tz}&site_id=2&limit=200&offset=0&enableMultiday=true`);
    const acc = []; walkRows(d, acc);
    const seen = new Set();
    return acc.filter(e => !seen.has(e.id) && seen.add(e.id));
  }
  async function meta(id) { // where it is and what kind of event (for the Add screen's lists and filters)
    const d = (await getJSON(API + id)).data, c = d.location?.coordinates;
    const t = d.title || '';
    const dual = !!d.isSeasonDual || (!d.isSeasonTournament && /\s@\s|\bvs\.?\s|\bduals?\b/i.test(t));
    // weights: brackets set up on Flo. Tournaments with live data have their weight classes set up days ahead; duals and stream-only events have 0 or 1.
    let weights = 0; try { weights = Math.max(0, ...(await divisions(id)).map(v => v.brackets.length)); } catch (e) {}
    // listed: Flo only lists it from a team's season schedule (isSeasonTournament/isSeasonDual); those never carry brackets or scores. signup: entries taken through Flo, brackets come later.
    return { coords: c && c.latitude ? { lat: c.latitude, lon: c.longitude } : null, dual, weights, listed: !!(d.isSeasonTournament || d.isSeasonDual), signup: (d.registrations || []).length > 0, genders: d.genders || [], levels: d.competitionLevels || [] };
  }
  async function running(id) { // {live, teams}: live = wrestlers from 2+ teams entered AND (bouts in the mat queue OR brackets posted)
    let teams = -1;
    try { teams = new Set(((await getJSON(`${API}${id}/participants`, { body: { filters: [], search: null, limit: 100, offset: 0 } })).data || []).map(x => x.teamId || x.teamName)).size; } catch (e) {}
    if (teams >= 0 && teams < 2) return { live: false, teams };
    try { if (((await getJSON(`${API}${id}/activities/schedule?fresh=true`)).data || []).length) return { live: true, teams }; } catch (e) {}
    try { return { live: (await divisions(id)).some(v => v.brackets.length), teams }; } catch (e) { return { live: false, teams }; }
  }
  async function coords(id) { const d = (await getJSON(API + id)).data; const c = d.location?.coordinates; return c && c.latitude ? { lat: c.latitude, lon: c.longitude } : null; }

  // ---------- One event ----------
  async function event(id) {
    const d = (await getJSON(API + id)).data;
    const a = d.location?.address || {};
    return { id: String(d.coreId || id), hubId: d.id, title: d.title, status: d.status, start: d.startDate, end: d.endDate,
      tz: d.timeZone || 'America/New_York', venue: d.location?.name || '', line1: a.line1 || '', city: a.city || '', state: a.state || '' };
  }
  async function divisions(id) {
    const d = (await getJSON(`${API}${id}/brackets/divisions?filter=null&search=null&tab=null`)).data;
    const divs = Object.values(d.divisionContent?.divisions || {}).flat();
    const opts = d.bracketOptionsContent?.bracketOptions || {};
    return divs.map(v => ({ id: v.divisionId, name: v.text, brackets: (opts[v.divisionId] || []).filter(b => !b.isDisabled).map(b => ({ id: b.bracketId, weight: b.text })) }));
  }
  async function bracket(id, bracketId) { return getJSON(`${WWW}${id}/brackets-compact/${bracketId}`); }
  async function brackets(id, list) { return pool(list, 6, b => bracket(id, b)); }
  async function schedule(id) { return (await getJSON(`${API}${id}/activities/schedule?fresh=true`)).data || []; }
  async function boutDetail(id, boutId) { return (await getJSON(`${API}${id}/brackets/bout-detail/${boutId}`)).data; }
  async function teamScores(id) {
    const groups = (await getJSON(`${API}${id}/team-scores`)).results || [];
    const res = await pool(groups, 3, g => getJSON(`${API}${id}/team-scores/group?groupFilter=${encodeURIComponent(JSON.stringify({ id: 'teamScoreGroup', type: 'string', value: g.id }))}`));
    return groups.map((g, i) => ({ id: g.id, title: g.title, items: res[i]?.items || [] }));
  }
  async function teams(id) {
    let out = [], off = 0;
    for (;;) { const d = (await getJSON(`${API}${id}/teams`, { body: { filters: [], search: null, limit: 50, offset: off } })).data?.results || []; out = out.concat(d); if (d.length < 50) break; off += 50; }
    return out;
  }
  async function participants(id) {
    let out = [], off = 0;
    for (;;) { const d = (await getJSON(`${API}${id}/participants`, { body: { filters: [], search: null, limit: 100, offset: off } })).data || []; out = out.concat(d); if (d.length < 100 || off > 3000) break; off += 100; }
    return out;
  }
  function parseId(text) {
    const m = String(text).match(/events\/(\d{5,})/) || String(text).trim().match(/^(\d{5,})$/);
    return m ? m[1] : null;
  }
  return { search, day, meta, running, coords, pool, event, divisions, bracket, brackets, schedule, boutDetail, teamScores, teams, participants, parseId };
})();
