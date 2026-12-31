var BOOTING = true;
// duals.js missing (a dropped download, or a parse error like the 2026-12-13 8:13 PM outage) must not take every event down with it: tournaments then work as usual
try { if (typeof DUALS === 'undefined') window.DUALS = { is: () => false, page: () => null, tabLabel: () => null }; } catch (e) {}
var UPDR = false; // set for ~8 s after an automatic update reload
// start-up trace for the alert-flash test (Neil, 2026-12-09): what drew first and when, saved to /push/<uid>/diag; remove once settled
var BOOTLOG = { v: (document.querySelector('script[src^="app.js"]')?.getAttribute('src') || '').split('v=')[1] || '', hash0: location.hash, t0: Math.round(performance.now()), nav: (performance.getEntriesByType && performance.getEntriesByType('navigation')[0]?.type) || '', sw: !!(navigator.serviceWorker && navigator.serviceWorker.controller), draws: [] }; // nothing draws until the start-up alert check is done, so an alert's page never shows My Events first (Neil, 2026-12-09: "It shows the my events page briefly … kind of clunky")
// Phone storage has a fixed limit; when full, saves fail silently and follows don't stick (Neil's iPhone, 2026-12-10: "Teams not allowing followed
// selection to stay"). Drop caches of the retired nearby list and pace notes for events no longer in My Events, and retry a failed save once.
function lsFree() { try {
  for (const k of ['msl_days', 'msl_meta', 'msl_meta2']) localStorage.removeItem(k);
  let ev = {}; try { ev = JSON.parse(localStorage.getItem('msl') || '{}').events || {}; } catch (e) {}
  for (let i = localStorage.length - 1; i >= 0; i--) { const k = localStorage.key(i); if (k && k.startsWith('msl_pace_') && (!(k.slice(9) in ev) || Date.now() - new Date(ev[k.slice(9)].end || ev[k.slice(9)].start || Date.now()).getTime() > 864e5)) localStorage.removeItem(k); /* pace notes only while an event is current (Previous Events keep no pace) */ if (k && k.startsWith('msl_f_') && !(k.slice(6) in ev)) localStorage.removeItem(k); }
} catch (e) {} }
try { let n = 0; const big = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i), l = (localStorage.getItem(k) || '').length; n += l; if (l > 20000) big.push(k + ':' + l); } BOOTLOG.ls = n + ' ' + big.join(' '); } catch (e) {}
lsFree();
// saved event data for no-signal use (flo.js msl-data): kept for My Events that haven't been over 3 days, dropped for the rest
try { const ev = JSON.parse(localStorage.getItem('msl') || '{}').events || {}; FLO.dDrop(new Set(Object.keys(ev).filter(k => Date.now() - new Date(ev[k].end || ev[k].start || Date.now()).getTime() < 3 * 864e5))); } catch (e) {}
// app.js: MatSideLIVE screens. Reads Flo through flo.js; keeps only the phone's own picks in localStorage.
'use strict';
const $app = document.getElementById('app');
const E = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const Q = new URLSearchParams(location.search);
const REPLAY = Q.has('replay') ? { cut: Math.min(1, Math.max(0, parseFloat(Q.get('replay')) || 0.6)), auto: false } : null;
// Through the Mac a phone checks every 10 s (a ~2 KB version list; Neil, 2026-12-08: the bout list and mat times must be current)
const POLL_LIVE = FLO.SRC === 'mac' ? 10000 : 20000, POLL_SCORES = 60000, POLL_ALL = 180000;

// ---------------- Store (this phone only) ----------------
const Store = {
  ver: 0,
  get() { let s; try { s = JSON.parse(localStorage.getItem('msl') || '{"events":{}}'); } catch (e) { s = { events: {} }; }
    if (!s.gf) { // once: every event's follows become the phone's app-wide follows (Neil, 2026-12-09: "following a wrestler is an app wide setting, not event specific"; teams too)
      s.fw = s.fw || []; s.ft = s.ft || [];
      for (const e of Object.values(s.events || {})) { for (const t of e.teams || []) if (!s.ft.includes(t)) s.ft.push(t); for (const w of e.wrestlers || []) if (!s.fw.some(x => x.key === w.key)) s.fw.push({ ...w, ...(w.pending ? { ev: Object.keys(s.events).find(k => s.events[k] === e) } : {}) }); }
      s.gf = 1; try { localStorage.setItem('msl', JSON.stringify(s)); } catch (e) {} }
    s.fw = s.fw || []; s.ft = s.ft || []; return s; },
  set(s) { this.ver++; const j = JSON.stringify(s); try { localStorage.setItem('msl', j); } catch (e) { lsFree(); try { localStorage.setItem('msl', j); } catch (e2) { BOOTLOG.saveErr = String(e2).slice(0, 80); try { ACC.write('PATCH', `/push/${ACC.me().uid}/diag`, { saveErr: BOOTLOG.saveErr, ls: BOOTLOG.ls, errAt: Date.now() }); } catch (e3) {} } } try { NOTIFY.sync(); } catch (e) {} }, // the Mac keeps each phone's events and follows (notify.js)
  ev(id) { if (typeof RPX !== 'undefined' && RPX.is(id)) return RPX.allowed() ? { ...RPX.card(id), teams: [], wrestlers: [], setupDone: true } : null; // the Replay event is never saved (not in the profile, follows or alerts)
    const e = this.get().events[id]; return e && { ...e, teams: e.teams || [], wrestlers: e.wrestlers || [] }; }, // events added in one tap (2026-12-11) carry no team or wrestler lists
  // teams and wrestlers in a patch change the app-wide follows (gSave); the event keeps only a snapshot for My Events before its data loads
  saveEv(id, patch) { if (typeof RPX !== 'undefined' && RPX.is(id)) return; if (patch.teams || patch.wrestlers) { gSave(id, patch); patch = { ...patch }; delete patch.teams; delete patch.wrestlers; }
    const s = this.get(); if (!s.events[id] && !patch.title) return; // only Add saves an event: a star or color picked in a preview is an app-wide follow, nothing more (2026-12-24)
    s.events[id] = { ...(s.events[id] || { teams: [], wrestlers: [], noTeam: false, added: Date.now() }), ...patch }; this.set(s); },
  remove(id) { const s = this.get(); delete s.events[id]; this.set(s); },
};
// Preview (Neil, 2026-12-24: "how do i preview an event without having to add it"): the whole event opens unsaved, with Add to My Events in the header; kept for this visit only
const PV = { has(id) { try { return JSON.parse(sessionStorage.getItem('msl_pv') || '[]').includes(String(id)); } catch (e) { return false; } },
  add(id) { try { sessionStorage.setItem('msl_pv', JSON.stringify([...new Set([...JSON.parse(sessionStorage.getItem('msl_pv') || '[]'), String(id)])])); } catch (e) {} },
  from(id, v) { try { const o = JSON.parse(sessionStorage.getItem('msl_pvf') || '{}'); if (v) { o[id] = v; sessionStorage.setItem('msl_pvf', JSON.stringify(o)); } return o[id]; } catch (e) {} }, // where Preview was tapped: Back goes there (Neil, 2026-12-24)
  on(id) { return !!id && this.has(id) && !Store.ev(id); },
  bar(id) { return this.on(id) ? `<div class="pvb"><button class="pvk" data-act="pvback" data-id="${E(id)}">‹ Back</button><b>Preview</b><button data-act="pvadd" data-id="${E(id)}">Add to My Events</button></div>` : ''; } };
const preEv = id => (SR.res || []).find(e => String(e.id) === String(id)) || SUG.list().find(e => e.id === String(id)); // name, date and place already on the phone: a search result or a suggestion
const preInfoOf = id => { const p = preEv(id) || {}, l = String(p.place || '').split(/ · |, /); return { id, title: p.title || 'Event ' + id, start: p.start, end: p.end, venue: l[0] || '', city: l[1] || '', state: '', tz: undefined }; };
const evBtns = id => Store.ev(id) ? `<a class="btn" href="#e/${E(id)}/event">Open this event</a>` : `<div class="pv2"><button class="btn sec" data-act="preview" data-id="${E(id)}">Preview</button><button class="btn" data-act="open" data-id="${E(id)}">Add to My Events</button></div>`;
function prune() {} // ended events stay: 24 h in Just ended, then Previous Events (Neil, 2026-12-13); the × still removes one

// ---------------- Formatting ----------------
const fmtDate = (iso, tz, o = { weekday: 'short', month: 'short', day: 'numeric' }) => { try { return new Date(iso).toLocaleDateString('en-US', o); } catch (e) { return ''; } }; // phone's own clock, like fmtTime
// a multi-day event shows its days, "Sat–Sun, Dec 12–13" (National Duals 2026-12-13: the header said Sat, Dec 12 on day two); one day as before
// Flo's own day count wins over its end time (NDI: numberOfDays 2, endDate moved to Monday night during the final)
const fmtSpan = (a, b, tz, days) => { const d0 = new Date(a), d1 = days > 0 ? new Date(d0.getTime() + (days - 1) * 864e5) : b ? new Date(new Date(b).getTime() - 60000) : d0; if (isNaN(d0) || isNaN(d1) || d1.toDateString() === d0.toDateString() || d1 < d0) return fmtDate(a, tz);
  const W = d => d.toLocaleDateString('en-US', { weekday: 'short' }), M = d => d.toLocaleDateString('en-US', { month: 'short' });
  return M(d0) === M(d1) ? `${W(d0)}–${W(d1)}, ${M(d0)} ${d0.getDate()}–${d1.getDate()}` : `${fmtDate(a, tz)} – ${fmtDate(d1.toISOString(), tz)}`; };
const fmtTime = iso => { try { return new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }); } catch (e) { return ''; } }; // always the phone's own clock: Flo's event time zone is sometimes wrong (Greenville SC listed as Central)
const ago = t => { const s = Math.round((Date.now() - t) / 1000); return s < 60 ? `${s} s ago` : `${Math.round(s / 60)} min ago`; };
const ord = n => n + (['th', 'st', 'nd', 'rd'][(n % 100 - 20) % 10] || ['th', 'st', 'nd', 'rd'][n % 100] || 'th');
const WT = { F: 'Fall', FALL: 'Fall', MD: 'Major', TF: 'Tech fall', DEC: 'Dec', D: 'Dec', FOR: 'Forfeit', FF: 'Forfeit', DQ: 'DQ', INJ: 'Injury', DEF: 'Default', BYE: 'Bye', SV: 'Dec (SV)', TB: 'Dec (TB)', UTB: 'Dec (UTB)', MFF: 'Forfeit', 'M FOR': 'Med. forfeit', MFOR: 'Med. forfeit', NC: 'No contest' };
function resultText(b) {
  if (!b.done) return '';
  const wt = (b.winType || '').toUpperCase().trim();
  const r0 = String(b.result || '').trim(); // Flo: "F 0:17", "TF 2:30", "DEC", "M FOR" (medical forfeit)
  let rest = r0.toUpperCase().startsWith(wt) ? r0.slice(wt.length).trim() : r0.replace(/^\S+\s*/, '');
  const w = [b.top, b.bot].find(s => s?.winner), l = w === b.top ? b.bot : b.top; // a decision with no score in Flo's text: add it, winner's first
  if (!rest && /^(DEC|D|MD|SV|TB|UTB)$/.test(wt) && w && l && Number.isFinite(+w.score) && Number.isFinite(+l.score) && +w.score + +l.score > 0) rest = `${w.score}-${l.score}`;
  return ((WT[wt] || b.winType || '') + (rest && !/FOR|FF|BYE/.test(wt) ? ' ' + rest : '')).trim() || b.result || 'Final';
}
const short = n => { const p = String(n || '').split(' '); return p.length > 1 ? p[0][0] + '. ' + p.slice(1).join(' ') : n; };
const last = n => String(n || '').split(' ').slice(1).join(' ') || n;

// ---------------- Event model ----------------
const M = {}; // eventId -> model
function model(id) {
  return M[id] || (M[id] = { id, info: null, divs: [], br: {}, bouts: [], byId: {}, sched: [], schedAt: 0, scores: [], teams: [], people: [], codes: {}, err: '', loaded: false, timers: [], ui: { nowMode: null, fTeam: null, fWt: null, fMat: null, div: null, scoreGroup: null, finder: null, finderDiv: null, finderWt: null, q: '' } }, fLoad(id));
}
// filters stay set when you leave the app and come back (Neil, 2026-12-12: "Any set filters are held when they come back after leaving"); kept per event on the phone
const FKEYS = ['nowMode', 'fFol', 'fWr', 'fTeam', 'fDiv', 'fWt', 'fMat'];
function fLoad(id) { try { const f = JSON.parse(localStorage.getItem('msl_f_' + id) || 'null'); if (f) for (const k of FKEYS) if (k in f) M[id].ui[k] = f[k]; } catch (e) {} return M[id]; }
function fSave() { const r = route(); if (r[0] !== 'e' || !M[r[1]]) return; const u = M[r[1]].ui, f = {}; for (const k of FKEYS) if (u[k] != null && !(Array.isArray(u[k]) && !u[k].length)) f[k] = u[k];
  const j = JSON.stringify(f), k = 'msl_f_' + r[1]; try { if (j === '{}') localStorage.removeItem(k); else if (localStorage.getItem(k) !== j) localStorage.setItem(k, j); } catch (e) {} }
// another of the person's devices changed the profile (access.js pfShow): follows, colors, events and filters show here without a reload
function pfApply() { try { THEME.sync(); } catch (e) {} Store.ver++; for (const id in M) { const u = M[id].ui; for (const k of FKEYS) if (['nowMode', 'fTeam', 'fWt', 'fMat'].includes(k)) u[k] = null; else delete u[k]; fLoad(id); } NOTIFY.sync(); render(true); }
const key = (name, team) => `${name}|${team}`;
// School name without the school type: "China Grove Middle School" -> "China Grove" (Neil, 2026-12-07: "Show school name. Don't need to say middle school")
function schoolName(team) { const t = String(team || '').trim(), s = t.replace(/\s+(middle|high|junior high|intermediate|elementary|charter|academy)?\s*(school|ms|hs)$/i, '').trim(); return s || t; }
function teamCode(m, team, fallback) { return (m.codes[team] || fallback || team || '').toUpperCase(); }

function sideOf(m, s) {
  if (!s || !s.name) return null;
  return { id: s.id, name: s.name, team: s.team || '', code: teamCode(m, s.team, s.displayTeamName), seed: s.seed, score: s.score, winner: !!s.winner, key: key(s.name, s.team || '') };
}
function roundLabels(bouts) {
  const by = Object.fromEntries(bouts.map(b => [b.id, b]));
  const lab = {};
  let fin = bouts.find(b => b.place === 1 || /^1st/i.test(b.placementLabel || ''));
  const champ = new Map();
  if (!fin) { const top = bouts.filter(b => !b.winnerTo && !bouts.some(o => o.loserTo === b.id)); fin = top.sort((a, b) => (b.x || 0) - (a.x || 0))[0]; }
  if (fin) {
    champ.set(fin.id, 0);
    let frontier = [fin.id], d = 0;
    while (frontier.length && d < 8) { d++; const nx = []; for (const b of bouts) if (frontier.includes(b.winnerTo) && !champ.has(b.id) && !bouts.some(o => o.loserTo === b.id)) { champ.set(b.id, d); nx.push(b.id); } frontier = nx; }
  }
  // the champion side keeps only bouts fed by winners; drop any that a loser feeds into
  const names = ['Final', 'Semifinal', 'Quarterfinal', 'Round of 16', 'Round of 32', 'Round of 64'];
  for (const b of bouts) {
    if (champ.has(b.id)) lab[b.id] = names[champ.get(b.id)] || 'Prelim';
    else if (b.place && b.place > 1) lab[b.id] = `${ord(b.place)} place`;
    else if (b.placementLabel) lab[b.id] = b.placementLabel;
    else { const to = by[b.winnerTo]; lab[b.id] = to && (to.place === 3 || /^3rd/i.test(to.placementLabel || '')) ? 'Consolation semi' : 'Consolation'; }
  }
  return lab;
}
function normRound(r) {
  if (!r) return '';
  if (/^1st place/i.test(r) || /^finals?$/i.test(r) || /championship$/i.test(r)) return 'Final';
  if (/cons(olation)?\.? semi/i.test(r)) return 'Consolation semi';
  const pl = r.match(/^(\d+)(st|nd|rd|th) place/i); if (pl) return `${ord(+pl[1])} place`;
  if (/^semi/i.test(r)) return 'Semifinal';
  if (/^quarter/i.test(r)) return 'Quarterfinal';
  return r.replace(/^Cons\.? /i, 'Consolation ');
}
function buildBouts(m) {
  const all = [];
  for (const [bid, br] of Object.entries(m.br)) {
    if (!br.data) continue;
    const raw = br.data.bouts || [];
    const lab = roundLabels(raw);
    for (const r of raw) {
      const top = sideOf(m, r.top), bot = sideOf(m, r.bottom);
      const bye = (r.winType || '').toUpperCase() === 'BYE' || (r.state === 'completed' && (!top || !bot));
      all.push({ id: r.id, n: r.matchNumber, num: parseInt(r.matchNumber) || 0, bracketId: bid, div: br.div, wt: br.weight, x: r.x,
        done: r.state === 'completed', live: !!r.isLive, bye, top, bot, winType: r.winType, result: r.resultLabel, fin: r.fin,
        winnerTo: r.winnerTo, loserTo: r.loserTo, winnerToTop: r.winnerToTop, loserToTop: r.loserToTop, place: r.place, placementLabel: r.placementLabel, round: normRound(r.roundName) || lab[r.id], mat: r.matName ? FLO.normMat(r.matName) : '' });
    }
  }
  if (REPLAY) applyReplay(m, all);
  m.bouts = all; m.byId = Object.fromEntries(all.map(b => [b.id, b]));
  // Who fills an empty side: the bout whose winner (or loser) moves into it ("#402 winner")
  m.feed = {}; for (const b of all) { if (b.winnerTo) (m.feed[b.winnerTo] = m.feed[b.winnerTo] || []).push({ b, top: b.winnerToTop, how: 'winner' }); if (b.loserTo) (m.feed[b.loserTo] = m.feed[b.loserTo] || []).push({ b, top: b.loserToTop, how: 'loser' }); }
  // When each bout finished, for "latest first": the Mac's time (fin), else when this phone saw it finish; with neither, by bout number
  m.doneSeen = m.doneSeen || {}; for (const b of all) if (b.done && !b.bye && !(b.id in m.doneSeen)) m.doneSeen[b.id] = m.loaded ? Date.now() : 0;
}
const byDone = m => (x, y) => (y.fin || m.doneSeen?.[y.id] || 0) - (x.fin || m.doneSeen?.[x.id] || 0) || y.num - x.num; // most recently finished first (Neil, 2026-12-22)
// Replay: rewind a finished event to a point in the day, so the live screens can be tested
function applyReplay(m, all) {
  const real = all.filter(b => !b.bye && b.top && b.bot).sort((a, b) => a.num - b.num);
  const undone = new Set(); let cut = 0;
  for (const dv of new Set(real.map(b => b.div))) { const l = real.filter(b => b.div === dv); const c = Math.round(REPLAY.cut * l.length); cut += c; l.slice(c).forEach(b => undone.add(b.id)); }
  const feeders = {};
  for (const b of all) { if (b.winnerTo) (feeders[b.winnerTo] = feeders[b.winnerTo] || []).push([b, b.winnerToTop]); if (b.loserTo) (feeders[b.loserTo] = feeders[b.loserTo] || []).push([b, b.loserToTop]); }
  for (const b of all.sort((a, b) => a.num - b.num)) {
    if (!undone.has(b.id)) continue;
    b.done = false; b.live = false; b.winType = null; b.result = null;
    for (const s of [b.top, b.bot]) if (s) { if (s._final === undefined) s._final = s.score; s.score = null; s.winner = false; }
  }
  for (const b of all) for (const [f, toTop] of feeders[b.id] || []) if (!f.done && !f.bye) { if (toTop) b.top = null; else b.bot = null; }
  for (const b of all) if (!b.done && b.bye) b.done = true;
  m.replayCut = cut; m.replayTotal = real.length;
}
async function replaySchedule(m) { // fake mat queue: the next ready bouts, on their real mats from Flo's bout detail
  const per0 = {}; const ready = m.bouts.filter(b => !b.done && !b.bye && b.top && b.bot).sort((a, b) => a.num - b.num).filter(b => (per0[b.div] = (per0[b.div] || 0) + 1) <= 8);
  m.matCache = m.matCache || {};
  await Promise.all(ready.filter(b => !(b.id in m.matCache)).map(async b => { try { const d = await FLO.boutDetail(m.id, b.id); m.matCache[b.id] = findMat(d); noteColors(m, b, d?.topAthlete, d?.bottomAthlete); } catch (e) { m.matCache[b.id] = ''; } }));
  const per = {};
  return ready.map(b => { const area = m.matCache[b.id] || 'Mat 1'; const i = per[area] = (per[area] ?? -1) + 1;
    // replay only: the live bout shows a running score, part way to its real final score, so the live box can be seen working
    const run = x => { const v = Number(x?._final); return Number.isFinite(v) ? Math.floor(v * 0.6) : 0; };
    const live = i === 0, tick = `${b.num % 2}:${String((b.num * 7) % 60).padStart(2, '0')}`;
    return { activity: { id: b.id, area: { name: area }, activityStatus: ['live', 'on-deck', 'assigned'][i] || 'assigned', order: b.num, number: b.n, detail: { roundName: b.round, weightClassName: b.wt, bracketId: b.bracketId, liveState: live ? { periodNumber: 2, clocks: { main: { tick } } } : null, topEventParticipant: live ? { score: run(b.top) } : null, bottomEventParticipant: live ? { score: run(b.bot) } : null } } }; });
}
function findMat(d) { let mat = ''; (function w(o) { if (!o || mat) return; if (typeof o === 'object') for (const [k, v] of Object.entries(o)) { if (/^(matName|mat|areaName|area)$/i.test(k)) { const t = typeof v === 'string' ? v : v && typeof v.name === 'string' ? v.name : ''; if (/mat|\d/i.test(t)) { mat = t; return; } } w(v); } })(d); return FLO.normMat(mat); }

// Mat colors (Neil, 2026-12-08: "green and red … mat assignment colors. Green does not indicate win in the app"): Flo assigns each wrestler a color per bout
// (green/red, or red/blue at some youth events); it comes in the live schedule and in the bout detail. Kept for the day once seen.
const MATC = { green: '#22c55e', red: '#ef4444', blue: '#3b82f6' };
// which bracket side (0 top, 1 bottom, -1 unknown) a Flo participant is: Flo personId, then full name, then last name only if the two differ
// (CVYWA 2026-12-13: Athan Rios vs Hunter Rios came out swapped when matched by last name)
function flSide(m, b, name, pid) {
  const S = [b.top, b.bot], n = x => String(x || '').toLowerCase().replace(/[^a-z]/g, ''), l = x => n(String(x || '').trim().split(/\s+/).pop());
  if (pid && Array.isArray(m.people)) { const i = S.findIndex(s => s && pidOf(m, s.key) === pid); if (i >= 0) return i; }
  let i = S.findIndex(s => s && n(s.name) === n(name)); if (i >= 0) return i;
  const ls = S.map(s => s ? l(s.name) : ''); if (ls[0] !== ls[1]) { i = ls.indexOf(l(name)); if (i >= 0) return i; }
  return -1;
}
function noteColors(m, b, top, bot) {
  if (!b) return; const c = {};
  for (const [p, s] of [[top, b.top], [bot, b.bot]]) if (p && s && MATC[p.color]) { const i = flSide(m, b, `${p.firstName || ''} ${p.lastName || ''}`, p.personId || p.eventParticipant?.personId); const t = i >= 0 ? [b.top, b.bot][i] || s : s; c[t.key] = p.color; }
  if (Object.keys(c).length) (m.mcol = m.mcol || {})[b.id] = c;
}
function harvestColors(m) { m.matSeen = m.matSeen || {}; for (const a of m.sched) { const d = a.activity?.detail, b = boutForActivity(m, a.activity); if (b && a.activity.area?.name) m.matSeen[b.id] = a.activity.area.name; if (d) noteColors(m, b, d.topEventParticipant, d.bottomEventParticipant); } }
const matCol = (m, b, s) => (s && m.mcol?.[b.id]?.[s.key]) || '';
const mcSpan = (m, b, s, txt) => { const c = matCol(m, b, s); return c ? `<span style="color:${MATC[c]}">${E(txt)}</span>` : E(txt); };
let colorBusy = 0;
async function fetchColors(m, list) { // finished bouts read before we saw them in the schedule: one bout detail each, a few at a time
  if (FLO.SRC === 'mac') return; // through the Mac, boutDetail isn't available (it throws): this fired up to 12 rejected reads and a redraw per newly finished bout (audit 2026-12-22)
  const need = list.filter(b => !m.mcol?.[b.id] && !(m.mcTried || (m.mcTried = {}))[b.id]).slice(0, 8); if (!need.length || colorBusy) return;
  colorBusy = 1; need.forEach(b => m.mcTried[b.id] = 1);
  await FLO.pool(need, 4, async b => { const d = await FLO.boutDetail(m.id, b.id); noteColors(m, b, d?.topAthlete, d?.bottomAthlete); const mt = findMat(d); if (mt) (m.matSeen = m.matSeen || {})[b.id] = mt; });
  colorBusy = 0; soft();
}

// The live queue: per mat, in Flo's order
const RANK = { live: 0, 'in-progress': 0, 'on-deck': 1, assigned: 2, held: 4 };
function queue(m) {
  const mats = {};
  for (const a of m.sched) {
    const x = a.activity; const area = x.area?.name; if (!area) continue;
    (mats[area] = mats[area] || []).push(x);
  }
  // one LIVE per mat: Flo sometimes leaves a bout live at the table after the next one starts (Glynn Mat 2, 2026-12-08: #33 stuck at
  // P1 1:00 while #45 ran). Keep the most recently updated; the others are 'held', listed last on the mat and never counted in line.
  for (const k in mats) { const past = m.macPace?.past?.[k] || []; // the Mac lists live bouts on a mat where a newer bout has since gone live: stuck at the table
    mats[k] = mats[k].map(x => x.activityStatus === 'live' && past.includes(x.id) ? { ...x, activityStatus: 'held' } : x);
    const lv = mats[k].filter(x => x.activityStatus === 'live');
    if (lv.length > 1) { const keep = lv.reduce((a, b) => (Date.parse(b.updatedAt) || 0) > (Date.parse(a.updatedAt) || 0) ? b : a);
      mats[k] = mats[k].map(x => x.activityStatus === 'live' && x !== keep ? { ...x, activityStatus: 'held' } : x); } }
  for (const k in mats) mats[k].sort((a, b) => (RANK[a.activityStatus] ?? 3) - (RANK[b.activityStatus] ?? 3) || (a.order || 0) - (b.order || 0));
  return Object.fromEntries(Object.entries(mats).sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true })));
}
function boutForActivity(m, x) {
  if (m.byId[x.id]) return m.byId[x.id];
  const d = x.detail || {};
  const hit = m.bouts.find(b => b.bracketId === d.bracketId && String(b.n) === String(x.number));
  if (hit || !d.topEventParticipant) return hit || null;
  // Through the Mac the queue's ids may not be the bracket's: match by weight and both wrestlers' last names, not yet finished
  const ln = p => String(p?.lastName || '').trim().toLowerCase(), t = ln(d.topEventParticipant), u = ln(d.bottomEventParticipant);
  if (!t || !u) return null;
  const has = (s, l) => !!s && s.name.toLowerCase().endsWith(l);
  return m.bouts.find(b => !b.done && String(b.wt).startsWith(String(d.weightClassName || '')) && ((has(b.top, t) && has(b.bot, u)) || (has(b.top, u) && has(b.bot, t)))) || null;
}
function position(m) { // boutId -> {mat, i, act}
  const pos = {}; const q = queue(m);
  for (const [mat, list] of Object.entries(q)) list.forEach((x, i) => { const b = boutForActivity(m, x); pos[b ? b.id : x.id] = { mat, i, act: x }; });
  return pos;
}
const POSL = ['On the mat', 'On deck', 'In the hole'];
const ML = mat => /^\d+$/.test(String(mat ?? '')) ? 'Mat ' + mat : String(mat ?? ''); // Flo names some mats just "1" (Glynn County)
const liveTxt = act => { const d = act?.detail || {}, t = d.topEventParticipant, u = d.bottomEventParticipant; if (act?.activityStatus !== 'live' || !t || !u) return ''; return t.lastName && u.lastName ? `live · ${t.lastName} ${t.score ?? 0}, ${u.lastName} ${u.score ?? 0}` : `live · ${t.score ?? 0}-${u.score ?? 0}`; }; // names missing from Flo's feed: score only (was "undefined 1") // live score with names, so it never depends on which side Flo lists first
const lineLabel = (m, mat, i) => { if (queue(m)[mat]?.[i]?.activityStatus === 'held') return 'Not live'; const lv = queue(m)[mat]?.[0]?.activityStatus === 'live'; return !lv && i === 0 ? 'Up now' : i <= 2 ? POSL[i] : `${ord(i + 1)} in line`; }; // mat between bouts: Up now, On deck, In the hole, as the table's scoreboard (Neil, 2026-12-11) // place in line = bouts ahead + 1, like N AHEAD
const slot = (m, mat, i) => i + (queue(m)[mat]?.[0]?.activityStatus === 'live' ? 0 : 1); // with nothing live on a mat, the first in line is on deck (Neil, 2026-12-08: "Can't have two on decks")

// ---------------- Mat time projection (DRAFT, not published: Neil, 2026-12-08) ----------------
// Same method as the Davie app (Southern Slam, Dec 5): each mat's own pace, measured start to start while the app is open
// (a bout start = a new bout showing live on that mat), median of the last 6, kept per event on the phone. Shown as:
// Wrestling now / Up next / <15 min (Neil, 2026-12-08: no "Est.", shorter) / ~10:42 AM (n ahead); no mat yet: a half-hour range. Before a mat has 3 starts
// the event-wide pace is used, then 6 min a bout, marked "rough".
const DEF_PACE = 5; // before 3 gaps are measured (was 6.5; recorded events average 3.7-5.4 min a bout; replay of 5 events 2026-12-11: Tri County MS 6.7 -> 4.8 min average miss, the rest unchanged)
function paceStore(m) { if (!m.pace) { try { m.pace = JSON.parse(localStorage.getItem('msl_pace_' + m.id) || '{}'); } catch (e) { m.pace = {}; } m.pace.starts = m.pace.starts || {}; m.pace.on = m.pace.on || {}; } return m.pace; }
function notePace(m) {
  const P = paceStore(m), t = Date.now();
  for (const a of m.sched) { const x = a.activity, mat = x.area?.name; if (!mat || x.activityStatus !== 'live') continue;
    if (P.on[mat] !== x.id) { if (P.on[mat]) (P.starts[mat] = P.starts[mat] || []).push(t); else P.starts[mat] = P.starts[mat] || []; P.on[mat] = x.id; P.since = P.since || {}; P.since[mat] = t; } }
  try { localStorage.setItem('msl_pace_' + m.id, JSON.stringify(P)); } catch (e) {}
}
const med = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : null; };
function matPace(m, mat) { // minutes a bout on this mat, and whether it was measured
  if (REPLAY) { const k = parseInt(String(mat).replace(/\D/g, '')) || 1; return { min: [5.4, 6.2, 5.8, 6.6][(k - 1) % 4], measured: true }; } // replay: sample paces so the times can be seen
  // Southern Slam method (Davie app, 2026-12-05; replay: average miss 7.7 -> 6.7 min): start-to-start gaps on each mat over the last
  // 3 hours, capped at 20 min; once there are 3, each mat = its own average blended with the gym's average weighted like 30 bouts,
  // kept between 3 and 15 min. Starts come from the Mac (seen all day) when reading through it, else from this phone while open.
  const now = Date.now(), src = m.macPace?.starts || paceStore(m).starts;
  const gaps = st => { const L = (st || []).filter(t => now - t < 3 * 36e5).sort((a, b) => a - b); return L.slice(1).map((x, i) => Math.min(20, (x - L[i]) / 6e4)).filter(g => g > 0.5); };
  const all = Object.values(src).flatMap(gaps);
  if (all.length < 3) return { min: DEF_PACE, measured: false }; // 3 gaps, not 6 (replay 2026-12-08, Glynn MS: average miss 9.9 -> 7.3 min; Braids MS unchanged)
  const gym = all.reduce((a, b) => a + b, 0) / all.length, own = gaps(src[mat]);
  return { min: Math.min(15, Math.max(3, (own.reduce((a, b) => a + b, 0) + 30 * gym) / (own.length + 30))), measured: true };
}
const clockT = (m, t) => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', timeZone: m.info?.tz || undefined });
// A bout with "Forfeit" as an entrant takes about a minute, not a full bout (replay of 8 events, 2026-12-13: Tri County MS 11.3 -> 10.3 min
// average miss, the other 7 unchanged; counting them as 2 min, or leaving their gaps out of the pace, gained nothing more)
const FF_MIN = 1;
function isFF(m, x) { const b = boutForActivity(m, x), d = x.detail || {}, nm = p => `${p?.firstName || ''} ${p?.lastName || ''}`;
  return /forfeit/i.test([b?.top?.name, b?.bot?.name, nm(d.topEventParticipant), nm(d.bottomEventParticipant)].join(' ')); }
function ffW(m, x) { return isFF(m, x) ? FF_MIN / matPace(m, x.area?.name).min : 1; } // weight in the line, in bouts
function sharedPlace(m, id) { // place among every waiting bout on any mat, in Flo's order, divided by the mats, +1 (as tools/eta_replay.py)
  if (m._shS !== m.sched) { const q = queue(m), w = []; for (const k in q) for (const x of q[k]) if (x.activityStatus !== 'live' && x.activityStatus !== 'held') w.push(x);
    w.sort((a, b) => (a.order || 0) - (b.order || 0)); m._shR = {}; const nm = Math.max(1, Object.keys(q).length); let c = 0; w.forEach(x => { m._shR[x.id] = c / nm + 1; c += ffW(m, x); }); m._shS = m.sched; }
  return m._shR[id] ?? null;
}
// No-mat line (Jim Butler's screenshot, Eye of the Tiger 2026-12-12: #1087 showed ~12:00 with no mat and went live at 10:55): every bout
// waiting on a mat, then the no-mat bouts ahead of it in Flo's order, spread over the mats, each counted once
function noMatPlace(m) {
  if (m._nmS !== m.sched) { const q = queue(m); let w = 0; for (const k in q) for (const x of q[k]) if (x.activityStatus !== 'live' && x.activityStatus !== 'held') w++;
    const nm = m.sched.map(a => a.activity).filter(x => !x.area?.name && x.activityStatus !== 'live' && x.activityStatus !== 'completed').sort((a, b) => (a.order || 0) - (b.order || 0));
    m._nmR = {}; nm.forEach((x, i) => { const b = boutForActivity(m, x); m._nmR[b ? b.id : x.id] = w + i; }); m._nmM = Math.max(1, Object.keys(q).length || Object.keys(m.macPace?.starts || paceStore(m).starts || {}).length); m._nmS = m.sched; // no mat in Flo's queue yet (Tiger day 2, 2026-12-22, 8:30-9:15): the mats seen earlier in the event, not 1
    // bouts Flo hasn't scheduled yet (later rounds): after everything it has, then by bout number
    const pos = position(m), rest = m.bouts.filter(x => !x.done && !x.bye && !pos[x.id] && !(x.id in m._nmR)).sort((a, c) => (a.num || 1e9) - (c.num || 1e9));
    rest.forEach((x, i) => { m._nmR[x.id] = w + nm.length + i; }); }
  return m._nmR[arguments[1]] ?? null;
}
noMatPlace.mats = m => m._nmM || 1;
function inSched(m) { if (m._inS !== m.sched) { m._inSet = new Set(m.sched.map(a => boutForActivity(m, a.activity)?.id).filter(Boolean)); m._inS = m.sched; } return m._inSet; }
function etaFor(m, b, pos) {
  pos = pos || position(m); const p = pos[b.id]; let now = Date.now();
  // Before the event starts, times count from its start, not from the phone's clock; on another day just the day shows
  // (Neil's screenshot, 2026-12-09: Tri County, two days out, showed ~7:44 PM tonight on every bout)
  const t0 = Date.parse(m.info?.start) || 0;
  if (!REPLAY && t0 > now && evState(m) === 'pre') {
    const day = t => fmtDate(new Date(t).toISOString(), m.info.tz, { year: 'numeric', month: 'numeric', day: 'numeric' });
    if (day(t0) !== day(now)) return { mat: p?.mat || '', time: fmtDate(m.info.start, m.info.tz, { weekday: 'short' }), sub: 'NOT STARTED', cls: 'pre', n: p?.i || 0 };
    now = t0;
  }
  if (p) {
    if (p.act.activityStatus === 'live') return { mat: p.mat, time: 'Wrestling now', sub: 'ON THE MAT', cls: 'live', n: 0 };
    if (p.act.activityStatus === 'held') return { mat: p.mat, time: 'Not live', sub: 'NOT LIVE', cls: 'held', n: p.i };
    const n = p.i, pc = matPace(m, p.mat);
    // one ON DECK per mat: the first bout after the one on the mat, or the first in line when the mat is between bouts (Neil, 2026-12-08)
    const P = paceStore(m), since = m.macPace?.live?.[p.mat]?.[1] || P.since?.[p.mat];
    const liveFor = REPLAY ? (m.demoLive || 2) : since ? (now - since) / 6e4 : 0;
    // on deck on an empty mat starts first, then behind the bout that has been on its mat longest (Neil, 2026-12-08: "would Mat3 on deck take priority over the Mat1 on deck")
    // mat between bouts: the first in line is up now and the second on deck (Neil, 2026-12-11: "it should say now in between the time it goes live. It doesn't need to keep saying on deck")
    const lv0 = queue(m)[p.mat]?.[0]?.activityStatus === 'live';
    if (!lv0 && n === 0) return { mat: p.mat, time: 'Up next', sub: 'UP', cls: 'soon', n, wait: 0 };
    if (!lv0 && n === 1) return { mat: p.mat, time: 'Up next', sub: 'ON DECK', cls: 'soon', n, wait: pc.min };
    if (slot(m, p.mat, n) === 1) return { mat: p.mat, time: 'Up next', sub: 'ON DECK', cls: 'soon', n, wait: Math.max(0.1, pc.min - liveFor) };
    // shared line: a table that rebalances its mats moves bouts across in Flo's order, so a bout deep in a crowded mat's line counts
    // the lower of its own place and its place among every waiting bout spread over the mats (replay of 5 events, 2026-12-11: ties or wins on each; Tri County MS 5.9 -> 4.8 min)
    const L = queue(m)[p.mat] || [], own = L.slice(0, n).reduce((a, x) => a + ffW(m, x), 0), lvL = L[0]?.activityStatus === 'live' ? ffW(m, L[0]) * pc.min : pc.min;
    const sh = sharedPlace(m, p.act.id), nn = sh == null ? own : Math.min(own, sh);
    const mins = Math.max(0, nn * pc.min - Math.min(liveFor, Math.max(0, lvL - 1))) + 1; // the bout on the mat counts only for its time left (at least 1 min); +1 min: the one variant better on every recorded event (replay of 13 events, 2026-12-22: 5.60 -> 5.46 min, none worse)
    if (mins < 15) return { mat: p.mat, time: '<15 min', sub: `${n} AHEAD`, cls: 'soon', n, pc, mins }; // mins kept so soonest-first sorts by it (1 ahead before 2 ahead)
    // Rounded more the further out, so it never looks more exact than it is (Neil, 2026-12-08: "approximate time instead of a range
    // and keep the numbers rounded"): 15-30 min out to 5 min, 30-60 to 10, over an hour to 15
    const step = (mins < 30 ? 5 : mins < 60 ? 10 : 15) * 6e4;
    return { mat: p.mat, time: '~' + clockT(m, Math.round((now + mins * 6e4) / step) * step), sub: `${n} AHEAD`, n, pc, mins };
  }
  // Off the mat with no result yet: Flo's bracket still gives it a mat but the mat queue no longer lists it, so it was wrestled (or forfeited)
  // and the table hasn't entered the result (Tri County MS #22, 2026-12-11: showed NO MAT YET 7:15-7:45 after leaving Mat 2)
  if (b.mat && m.sched.length && !inSched(m).has(b.id)) return { mat: b.mat, time: 'Done', sub: 'RESULT PENDING', cls: 'pend', n: 0 };
  // No mat yet: bouts still to go before it (lower bout numbers in its division), spread over the mats in use
  // events without bout numbers (Five Star, 2026-12-09: every bout showed the same ~4:16): order by round, then weight, as mats usually run them
  const rk = x => { const r = String(x.round || ''); return /^prelim/i.test(r) ? 0 : /64/.test(r) ? 1 : /32/.test(r) ? 2 : /16/.test(r) ? 3 : /^quarter/i.test(r) ? 4 : /^cons.*semi/i.test(r) ? 7 : /^cons/i.test(r) ? 5 : /^semi/i.test(r) ? 6 : /place/i.test(r) && !/^1st/i.test(r) ? 8 : /final/i.test(r) ? 9 : 5; };
  const before = b.num ? (x => x.num < b.num) : (x => rk(x) < rk(b) || (rk(x) === rk(b) && (parseFloat(x.wt) || 0) < (parseFloat(b.wt) || 0)));
  const mats = Math.max(1, Object.keys(queue(m)).length), ahead = m.bouts.filter(x => !x.done && !x.bye && x.div === b.div && before(x)).length;
  const pc = Object.keys(queue(m)).map(k => matPace(m, k).min), pace = pc.length ? med(pc) : DEF_PACE;
  const Q = Object.values(queue(m)).map(q => q.length), wait = Q.length ? Math.min(...Q) : 0; // it joins a mat only after that mat's lined-up bouts
  // replay of 7 events (2026-12-12): counting the mats' lined-up bouts twice put no-mat times far too late (today 22 -> 15 min average miss,
  // six earlier events 27 -> 16); 90% of the pace, as a no-mat bout's wait mixes in forfeits and quick falls
  const np = noMatPlace(m, b.id);
  const mid = np != null ? now + np / noMatPlace.mats(m) * pace * 0.9 * 6e4 : now + (wait + ahead / mats) * pace * 6e4; if (mid - now > 3 * 36e5) return { mat: '', time: 'Later today', sub: 'NO MAT YET', n: np ?? ahead };
  const lo = Math.floor((mid - 15 * 6e4) / 9e5) * 9e5, hi = lo + 30 * 6e4;
  return { mat: '', time: clockT(m, Math.max(lo, now)).replace(/ [AP]M$/, '') + '–' + clockT(m, hi), sub: 'NO MAT YET', n: np ?? ahead };
}
const etaBox = e => `<span class="eta${e.cls ? ' ' + e.cls : ''}"><b>${E(e.time)}</b><small>${e.mat ? E(e.mat) + ' · ' : ''}${E(e.sub)}</small></span>`;

// ---------------- Loading & polling ----------------
// Since 2026-12-08 Flo refuses event reads from phones (only its tournament search still answers), so say so plainly
const READ_FAIL = () => FLO.SRC === 'mac' ? 'The MatSideLIVE Mac hasn’t read this event from FloWrestling yet. Try again in a minute.'
  : 'FloWrestling isn’t sharing live event data with outside apps right now, so MatSideLIVE can’t open events. Tournament search still works.';
async function loadEvent(id, force) {
  const m = model(id);
  if (m.loaded && !force) return m;
  const step = k => { m.step = k; setTimeout(() => { if (!evOpen(id) || m.loaded) return; if (m.nWts && inPane() === id) return render(true); const el = document.querySelector('.ldc'); if (el) el.outerHTML = loadingCard(m); else render(); }, 0); }; // only the checklist redraws, so the header and logo never flicker // redraw after this call returns, never inside it // the loading screen ticks off each step (Neil, 2026-12-08)
  // the checklist ticks one step every 0.75 s, so it shows for at least 3 s even when Flo answers faster (Neil, 2026-12-09: "make it visible for at least three seconds")
  let last = Date.now(); const shown = !force && route()[1] === id && !FROMALERT && !UPDR, pace = async i => { const w = Math.max(m.loadT0 + i * 750, last + 500) - Date.now(); if (shown && w > 0) await new Promise(r => setTimeout(r, w)); last = Date.now(); }; // each tick shows at least 0.5 s too
  m.loadT0 = Date.now(); step('event'); setTimeout(() => { const el = !m.loaded && evOpen(id) && document.querySelector('.ldc'); if (el) el.outerHTML = loadingCard(m); }, 12500); // shows the "Flo is slow" line
  try {
    const [info, divs, teams] = await Promise.all([FLO.event(id), FLO.divisions(id).catch(() => []), FLO.teams(id).catch(() => [])]);
    m.info = info; m.divs = divs; m.teams = teams;
    for (const t of teams) if (t.abbreviation) m.codes[t.name] = t.abbreviation.toUpperCase();
    const list = divs.flatMap(d => d.brackets.map(b => ({ ...b, div: d.name })));
    m.nWts = list.length; m.nTeams = teams.length; await pace(1); step('brackets');
    const res = await FLO.brackets(id, list.map(b => b.id));
    list.forEach((b, i) => { m.br[b.id] = { div: b.div, weight: b.weight, data: res[i] }; });
    await pace(2); step('people'); m.people = await FLO.participants(id).catch(() => []);
    for (const p of m.people) if (p.teamAbbreviation && !m.codes[p.teamName]) m.codes[p.teamName] = p.teamAbbreviation.toUpperCase();
    buildBouts(m); fixTeamNames(m, id); if (!list.length && typeof DMEET !== 'undefined') { await DMEET.load(m); // no brackets: a dual meet's preview (dmeet.js)
      // a dual the Mac has never read: it writes the dual's own records a few seconds after the event details, so wait for them (12 s at most) on the loading screen
      // instead of opening the plain event page first (Neil's screenshot of Davie @ West Forsyth, 2026-12-31). The same test the Mac uses: two teams listed, or none and a two-team title
      for (let k = 0; k < 8 && FLO.SRC === 'mac' && !REPLAY && !m.dmp && !m.dmn && !m.people.length && (teams.length === 2 || !teams.length && twoTeam({ title: info && info.title }, 0)); k++) { await new Promise(r => setTimeout(r, 1500)); await DMEET.load(m); }
      await PM.load(m); } await pace(3); step('mats');
    m.partial = !list.length || list.some((b, i) => !res[i]) || !m.people.length ? Date.now() : 0; // the Mac was still reading it (a past event's first open): keep filling in, below
    await Promise.all([refreshSched(m), refreshScores(m)]);
    await pace(4); step('done'); await pace(4); // all four ticked, held a moment before the screen
    m.loaded = true; m.loadedAt = Date.now(); m.err = '';
    if (Store.ev(id)) Store.saveEv(id, { title: info.title, start: info.start, end: info.end, days: info.days, venue: info.venue, city: info.city, state: info.state, tz: info.tz });
  } catch (e) { m.err = READ_FAIL(); }
  return m;
}
async function refreshSched(m) {
  try {
    const before = new Set(m.sched.map(a => a.activity.id));
    m.sched = REPLAY ? await replaySchedule(m) : await FLO.schedule(m.id);
    if (!REPLAY) m.macPace = await FLO.pace(m.id);
    m.schedAt = Date.now();
    notePace(m); harvestColors(m);
    if (!REPLAY) { // bouts that left the queue have finished: re-read their brackets
      const now = new Set(m.sched.map(a => a.activity.id));
      const gone = [...before].filter(x => !now.has(x)).map(x => m.byId[x]?.bracketId).filter(Boolean);
      const live = m.sched.filter(a => a.activity.activityStatus === 'live').map(a => a.activity.detail?.bracketId).filter(Boolean);
      await refreshBrackets(m, [...new Set([...gone, ...live])]);
    }
  } catch (e) { /* keep the last good queue */ }
}
async function refreshBrackets(m, ids) {
  if (!ids.length) return;
  const res = await FLO.brackets(m.id, ids);
  let ch = false; ids.forEach((b, i) => { if (res[i] && m.br[b] && m.br[b].data !== res[i]) { m.br[b].data = res[i]; ch = true; } });
  if (ch || !m.bouts.length) buildBouts(m); // unchanged brackets come back as the same object: no rebuild (battery, 2026-12-13)
}
async function refreshScores(m) { try { m.scores = await FLO.teamScores(m.id); } catch (e) {} }
const evOver = m => !REPLAY && !!m.info && Date.now() > new Date(m.info.end).getTime() + 3 * 36e5; // a past event keeps its schedule on Flo
function isLiveDay(m) {
  if (REPLAY) return true;
  const i = m.info; if (!i) return false;
  return m.sched.length > 0 || (Date.now() > new Date(i.start) - 2 * 36e5 && Date.now() < new Date(i.end).getTime() + 3 * 36e5 && i.status !== 'completed');
}
let pollId = null;
// One refresh: mat queue first, then scores and brackets. Runs on a timer, and through the Mac also the moment a change is pushed.
// An event opened before the Mac finished its first read: refreshes keep running, even for a past event, until its brackets and entries are all in
// (2025 Mark Adams, 2026-12-18: brackets and wrestlers never arrived on a past event, since refreshes run only on event day); at most 3 minutes
const filling = m => !!m.partial && Date.now() - m.partial < 180e3;
async function fill(m) {
  try {
    const divs = await FLO.divisions(m.id).catch(() => null); if (divs) m.divs = divs;
    const list = (divs || m.divs).flatMap(d => d.brackets.map(b => ({ ...b, div: d.name })));
    for (const b of list) if (!m.br[b.id]) m.br[b.id] = { div: b.div, weight: b.weight, data: null };
    const res = await FLO.brackets(m.id, list.map(b => b.id)); list.forEach((b, i) => { if (res[i]) m.br[b.id].data = res[i]; });
    m.nWts = list.length;
    if (!m.people.length) { m.people = await FLO.participants(m.id).catch(() => []); for (const p of m.people) if (p.teamAbbreviation && !m.codes[p.teamName]) m.codes[p.teamName] = p.teamAbbreviation.toUpperCase(); }
    if (!m.teams.length) { m.teams = await FLO.teams(m.id).catch(() => []); for (const t of m.teams) if (t.abbreviation) m.codes[t.name] = t.abbreviation.toUpperCase(); m.nTeams = m.teams.length; }
    buildBouts(m); fixTeamNames(m, m.id); await refreshScores(m);
    if (list.length && list.every((b, i) => res[i]) && m.people.length) m.partial = 0;
  } catch (e) {}
}
// Entries and teams change on event day (weigh-ins move wrestlers to another weight, scratches): re-read when the Mac's version changes; an
// unchanged version costs nothing (fbGet keeps the copy). Combat Christmas 2026-12-19: a phone left open since the night before still listed 160 in 13 & 14.
async function refreshPeople(m) {
  const inf = await FLO.event(m.id).catch(() => null); // the wrestling start the Mac found after the event opened (2026-12-19: Flo's 7:00 AM was weigh-ins; wrestling began at 9)
  if (inf && inf.start && inf.start !== m.info.start) { m.info = { ...m.info, start: inf.start, floStart: inf.floStart, startSrc: inf.startSrc }; if (Store.ev(m.id)) Store.saveEv(m.id, { start: inf.start }); }
  const p = await FLO.participants(m.id).catch(() => null);
  if (p && p.length && p !== m.people) { m.people = p; for (const x of p) if (x.teamAbbreviation && !m.codes[x.teamName]) m.codes[x.teamName] = x.teamAbbreviation.toUpperCase(); }
  const t = await FLO.teams(m.id).catch(() => null);
  if (t && t.length && t !== m.teams) { m.teams = t; for (const x of t) if (x.abbreviation) m.codes[x.name] = x.abbreviation.toUpperCase(); m.nTeams = t.length; fixTeamNames(m, m.id); }
}
async function pull(m) {
  if (m.pulling) { m.pullAgain = true; return; } m.pulling = true;
  try {
    if (filling(m)) await fill(m);
    if (!REPLAY && typeof DMEET !== 'undefined' && !Object.keys(m.br).length) { await DMEET.load(m); await PM.load(m); } // dual meets: preview and Flo's results
    m.tick = (m.tick || 0) + 1;
    m.reading = true; try { await refreshSched(m); } finally { m.reading = false; }
    if (m.tick % (POLL_SCORES / POLL_LIVE) === 0 || FLO.streaming?.(m.id)) await refreshScores(m); // pushed: scores only re-read when their version changed
    // Through the Mac every bracket is checked: the phone reads a ~2 KB list of versions and fetches only brackets that changed
    if (!REPLAY && FLO.SRC === 'mac') await refreshBrackets(m, Object.keys(m.br));
    if (!REPLAY && FLO.SRC === 'mac') await refreshPeople(m);
    else if (!REPLAY && m.tick % (POLL_ALL / POLL_LIVE) === 0) { const ids = Object.keys(m.br); const part = ids.slice(m.rot || 0, (m.rot || 0) + 8); m.rot = ((m.rot || 0) + 8) % Math.max(ids.length, 1); await refreshBrackets(m, part); }
    if (REPLAY && REPLAY.auto) { REPLAY.cut = Math.min(1, REPLAY.cut + 1 / Math.max(m.replayTotal || 100, 1)); buildBouts(m); await refreshSched(m); }
    soft();
  } finally { m.pulling = false; m.lastPull = Date.now(); if (m.pullAgain) { m.pullAgain = false; pull(m); } }
}
function startPolling(id) {
  if (pollId === id) return; stopPolling(); pollId = id;
  const m = model(id);
  m.tickAt = Date.now();
  if (FLO.SRC === 'mac' && !REPLAY) FLO.watch(id, () => { if (!document.hidden && (isLiveDay(m) || filling(m)) && m.loaded) pull(m); }); // pushed changes refresh at once
  m.timer = setInterval(async () => {
    m.tickAt = Date.now(); // the status line counts down to the next one of these
    if (document.hidden || !(isLiveDay(m) || filling(m))) return;
    if (FLO.streaming?.(id) && Date.now() - (m.lastPull || 0) < 30000) return; // while pushed, a safety re-read every 30 s
    pull(m);
  }, POLL_LIVE);
}
function stopPolling() { if (pollId) { clearInterval(model(pollId).timer); FLO.unwatch?.(pollId); pollId = null; } }
document.addEventListener('visibilitychange', () => { if (!document.hidden && pollId) { const m = model(pollId); refreshSched(m).then(soft); } });
addEventListener('msl-online', () => { if (pollId && model(pollId).loaded) pull(model(pollId)); else soft(); }); // signal back after No signal (flo.js)

// ---------------- Following ----------------
// App-wide following (Neil, 2026-12-09: "following a wrestler is an app wide setting, not event specific"; teams too: "yes"). The phone keeps one list of
// followed wrestlers (s.fw: key, name, team, Flo personId, color) and teams (s.ft); fol(id) finds them in each event: wrestlers by personId, the same
// name|team key, or the same name on a matching team; teams by name ("Glynn, GA" = "Glynn", "Davie County HS" = "Davie County"). A name typed before
// Flo lists the wrestler stays with the event it was typed at (ev) until it matches.
const tNorm = t => String(t || '').toLowerCase().replace(/,\s*[a-z]{2}$/, '').replace(/\b(high school|middle school|hs|ms|wrestling|club|county)\b/g, '').replace(/[^a-z0-9]/g, '');
const teamEq = (a, b) => !!a && !!b && tNorm(a) === tNorm(b);
const ftKey = t => String(t || '').toLowerCase().replace(/,\s*[a-z]{2}$/, '').replace(/\b(high school|hs|county)\b/g, '').replace(/\bmiddle school\b/g, 'ms').replace(/[^a-z0-9]/g, ''); // one followed team however it's spelled ("Davie", "Davie County, NC"); a middle school stays its own
const nameEq = (a, b) => { const x = nm(a), y = nm(b); return x.length > 0 && x[0] === y[0] && x[x.length - 1] === y[y.length - 1]; };
const FOLC = {};
function fol(id) {
  const st = Store.get(), e = st.events[id] || { teams: [], wrestlers: [] }, m = M[id];
  const ents = m ? entrants(m) : [], tnames = m ? [...new Set([...m.teams.map(t => t.name), ...ents.map(x => x.team)].filter(Boolean))] : [];
  const sig = Store.ver + '|' + ents.length + '|' + tnames.length; if (FOLC[id] && FOLC[id].sig === sig && FOLC[id].e === e.setupDone + '' + e.noTeam + e.noWrestler) return FOLC[id].f;
  let teams, wrestlers;
  if (!ents.length && !tnames.length) { // not loaded yet: the snapshot, less anything since unfollowed
    teams = (e.teams || []).filter(t => st.ft.some(g => teamEq(g, t)));
    wrestlers = (e.wrestlers || []).map(w => { const g = st.fw.find(g => g.key === (w.gk || w.key)); return g ? { ...w, color: g.color || '' } : null; }).filter(Boolean);
  } else {
    teams = []; for (const g of st.ft) for (const t of tnames) if (teamEq(g, t) && !teams.includes(t)) teams.push(t);
    wrestlers = []; let pidNew = false;
    for (const g of st.fw) {
      if (g.pending) { if (g.ev === String(id)) wrestlers.push({ ...g, gk: g.key }); continue; }
      const hit = ents.find(x => g.pid && (x.person === g.pid || (g.pids || []).includes(x.person))) || ents.find(x => x.key === g.key) || ents.find(x => nameEq(x.name, g.name) && teamEq(x.team, g.team));
      if (hit && !wrestlers.some(w => w.key === hit.key)) wrestlers.push({ key: hit.key, name: hit.name, team: hit.team, color: g.color || '', gk: g.key });
      if (hit && hit.person && !g.pid) { g.pid = hit.person; pidNew = true; } // keep his Flo personId, so later events match him by ID
    }
    if (!ents.length) for (const w of e.wrestlers || []) { const g = st.fw.find(g => g.key === (w.gk || w.key)); if (g && !wrestlers.some(x => x.key === w.key)) wrestlers.push({ ...w, color: g.color || '' }); } // teams are in but entries aren't yet: keep who was matched before (2026-12-24)
    const snap = { teams, wrestlers: wrestlers.map(({ key, name, team, gk, pending }) => ({ key, name, team, gk, ...(pending ? { pending } : {}) })) };
    if (pidNew || (st.events[id] && JSON.stringify([e.teams, e.wrestlers]) !== JSON.stringify([snap.teams, snap.wrestlers]))) { if (st.events[id]) st.events[id] = { ...e, ...snap }; try { localStorage.setItem('msl', JSON.stringify(st)); } catch (x) {} }
  }
  for (const w of wrestlers) if (w.color && !WCOLORS.some(x => x[1] === w.color)) w.color = OLDC[w.color] || ''; // an earlier color moves to its fluorescent match; retired ones (red, yellow, green, white) show as standard
  const f = { ...e, teams, wrestlers };
  FOLC[id] = { sig, e: e.setupDone + '' + e.noTeam + e.noWrestler, f }; return f;
}
// a change to one event's list, applied to the app-wide follows
function gSave(id, patch) {
  const cur = fol(id), st = Store.get(), m = M[id];
  if (patch.wrestlers) {
    const nw = patch.wrestlers;
    for (const w of cur.wrestlers) if (!nw.some(x => x.key === w.key)) st.fw = st.fw.filter(g => g.key !== (w.gk || w.key));
    for (const w of nw) {
      const old = cur.wrestlers.find(x => x.key === w.key);
      if (old) { const g = st.fw.find(g => g.key === (old.gk || old.key)); if (g) g.color = w.color || ''; continue; }
      if (st.fw.some(g => g.key === w.key)) continue;
      const pid = m && !w.pending ? (entrants(m).find(x => x.key === w.key) || {}).person : null;
      st.fw.push({ key: w.key, name: w.name, team: w.team || '', ...(pid ? { pid } : {}), ...(w.color ? { color: w.color } : {}), ...(w.pending ? { pending: true, ev: String(id) } : {}) });
    }
  }
  if (patch.teams) {
    for (const t of cur.teams) if (!patch.teams.includes(t)) st.ft = st.ft.filter(g => !teamEq(g, t));
    for (const t of patch.teams) if (!st.ft.some(g => teamEq(g, t))) st.ft.push(t);
  }
  Store.set(st);
}
// One wrestler can be entered in several age groups (HS and MS, 12U and 14U…), sometimes spelled differently: Flo's personId links them
function pidOf(m, k) {
  if (!m.pidMap || m.pidN !== m.people.length) { m.pidMap = {}; m.pidN = m.people.length; for (const p of m.people) if (p.personId) m.pidMap[key(`${p.firstName} ${p.lastName}`.trim(), p.teamName)] = p.personId; }
  return m.pidMap[k];
}
function followsW(id, k) {
  const ws = fol(id).wrestlers; if (ws.some(w => w.key === k)) return true;
  const m = M[id], pid = m && pidOf(m, k); return !!pid && ws.some(w => pidOf(m, w.key) === pid);
}
// Wrestler colors (Neil, 2026-12-08): each followed wrestler can have his own color in the lineups; '' = the app's standard blue
// no red, green or yellow (Neil, 2026-12-08): red and green are mat colors, yellow is live; nothing near the standard blue
// all fluorescent (Neil, 2026-12-09: "Give me more colors. All fluorescent"), with super-fluorescent greens allowed ("I'm OK with some super fluorescent versions of green"); still no red or yellow, nothing near the standard blue
const WCOLORS = [['Blaze', '#ff5f1f'], ['Neon Orange', '#ff9e1b'], ['Hot Pink', '#ff1f8f'], ['Neon Pink', '#ff5ce1'], ['Magenta', '#ff00ff'], ['Neon Purple', '#c03cff'], ['Electric Violet', '#a100ff'], ['Ultraviolet', '#8b5cff'], ['Neon Lavender', '#d8a6ff'], ['Electric Cyan', '#00eaff'], ['Aqua', '#19ffd9'], ['Neon Green', '#39ff14'], ['Lime', '#b0ff1a']];
const OLDC = { '#fb923c': '#ff9e1b', '#fed7aa': '#ff9e1b', '#d6a77a': '#ff9e1b', '#f472b6': '#ff1f8f', '#e879f9': '#ff00ff', '#c084fc': '#c03cff', '#ddd6fe': '#d8a6ff', '#818cf8': '#8b5cff', '#22d3ee': '#00eaff' }; // the Dec 8 colors move to their nearest fluorescent one (White → Standard)
function folW(id, k) { const ws = fol(id).wrestlers, x = ws.find(w => w.key === k); if (x) return x; const m = M[id], pid = m && pidOf(m, k); return pid ? ws.find(w => pidOf(m, w.key) === pid) : null; }
function wColor(id, k) { const c = (k && folW(id, k)?.color) || ''; return WCOLORS.some(x => x[1] === c) ? c : ''; } // a color no longer offered (red, yellow, green) falls back to standard
const cst = (id, k) => { const c = wColor(id, k); return c ? ` style="color:${c}"` : ''; };
function colorSheet(id, k) {
  const w = folW(id, k); if (!w) return '';
  const sw = (l, c) => `<button class="csw${(w.color || '') === c ? ' on' : ''}" data-act="setcolor" data-v="${E(c)}" data-k="${E(w.key)}" aria-label="${E(l)}"><i style="background:${c || 'var(--lblue)'}"></i><span>${E(l)}</span></button>`;
  return `<div class="sheetbg" data-act="closesheet"><div class="sheet" data-stop="1"><div class="grab"></div><h2>Color for ${E(w.name)}</h2>
    <div class="cprev"><span style="color:${w.color || 'var(--lblue)'}">${E(w.name)}</span><small>how the name shows in bout lineups</small></div>
    <div class="cgrid">${sw('Standard', '')}${WCOLORS.filter(x => !(typeof THEME !== 'undefined' && THEME.shown() === 'bk' && (x[0] === 'Blaze' || x[0] === 'Neon Orange'))).map(([l, c]) => sw(l, c)).join('')}</div>
    <button class="btn" data-act="closesheet">Done</button></div></div>`;
}
function followsT(id, team) { return fol(id).teams.includes(team); }
function mineSide(id, s) { return s && followsW(id, s.key); } // followed wrestlers only: following a team is team-level (scores, standings alerts), never its wrestlers' bouts (Neil, 2026-12-19: "I may wanna follow a team for updates but not all of the wrestlers in these types of screens")
function mineBout(id, b) { return b && (mineSide(id, b.top) || mineSide(id, b.bot)); }
function toggleW(id, p) { const f = fol(id); LOG(f.wrestlers.some(x => x.key === p.key) ? 'unfollowed wrestler' : 'followed wrestler', { event: id, detail: `${p.name} (${p.team})` }); const w = f.wrestlers.some(x => x.key === p.key) ? f.wrestlers.filter(x => x.key !== p.key) : [...f.wrestlers, { key: p.key, name: p.name, team: p.team }]; Store.saveEv(id, { wrestlers: w, noWrestler: false }); }
function toggleT(id, t) { const f = fol(id), was = f.teams.includes(t); LOG(was ? 'unfollowed team' : 'followed team', { event: id, detail: t }); Store.saveEv(id, { teams: was ? f.teams.filter(x => x !== t) : [...f.teams, t], noTeam: false });
  if (followsT(id, t) === was) try { const m = M[id], st = Store.get(); ACC.write('PATCH', `/push/${ACC.me().uid}/diag`, { folErr: { at: Date.now(), t, was, ft: st.ft, saved: JSON.parse(localStorage.getItem('msl') || '{}').ft || null, mt: m ? m.teams.length : -1, ents: m ? entrants(m).length : -1, ev: (st.events[id] || {}).teams || null } }).catch(() => {}); } catch (e) {} } // a tap that didn't take is reported (Neil's phone, 2026-12-10)
// Wrestlers followed before Flo lists them (Neil, 2026-12-07: "Needs to have a selection of wrestler not listed"): kept by name, and swapped
// for the real entry once Flo posts it: same first and last name, on one of the followed teams when the person picked teams.
const nm = s => String(s || '').toLowerCase().replace(/[^a-z ]/g, '').trim().split(/\s+/);
function resolvePending(id, m) {
  const f = Store.ev(id); if (!f || !f.wrestlers.some(w => w.pending)) return;
  const all = entrants(m); let changed = false;
  const w = f.wrestlers.map(x => {
    if (!x.pending) return x;
    const a = nm(x.name), hits = all.filter(p => { const b = nm(p.name); return b[0] === a[0] && b[b.length - 1] === a[a.length - 1] && (!f.teams.length || f.teams.includes(p.team)); });
    if (hits.length !== 1 || f.wrestlers.some(y => y.key === hits[0].key)) return x;
    changed = true; LOG('followed wrestler', { event: id, detail: `${hits[0].name} (${hits[0].team}), matched from "${x.name}"` });
    return { key: hits[0].key, name: hits[0].name, team: hits[0].team, ...(x.color ? { color: x.color } : {}) };
  });
  if (changed) Store.saveEv(id, { wrestlers: w });
}
// Mats Following filter (Neil, 2026-12-08: "a dropdown like team or weight so you can pick some or all of your followed wrestlers"): u.fFol = null (everyone followed) or a list of 'w:<key>' / 't:<team>'
function folItems(id) { const f = fol(id); return f.wrestlers.map(w => ['w:' + w.key, w.name]); } // wrestlers only (2026-12-19); a team is narrowed with the Team filter
function folPick(id, sel, s) { if (!s) return false; sel = sel && sel.filter(x => x.startsWith('w:')); if (!sel || !sel.length) return mineSide(id, s); const w = folW(id, s.key); return !!(w && sel.includes('w:' + w.key)); } // saved 't:' picks from before 2026-12-19 are ignored
function folChip(id, sel) { // a picked followed team shows its code (★ SD), a wrestler his first name, so the chip row stays short (filter review, Neil 2026-12-08)
  if (!sel) return '★ Following'; const it = folItems(id).filter(([v]) => sel.includes(v)); if (it.length !== 1) return `★ ${it.length} followed`;
  return it[0][0].startsWith('t:') ? '★ ' + teamCode(M[id], it[0][0].slice(2)).toUpperCase() : '★ ' + it[0][1].split(' ')[0]; }
function followLabel(id) { const f = fol(id); const parts = [...f.wrestlers.map(w => w.name.split(' ')[0]), ...f.teams]; return parts.length ? parts.join(' + ') : 'nobody yet'; }

// Wrestlers at the event: participants list, with brackets as a fallback
// the Event card's counts match the lists they open (National Duals 2026-12-13: card 292 wrestlers, list 308)
function entN(m) { const seen = new Set(); for (const e of entrants(m)) seen.add(pidOf(m, e.key) || e.key); return seen.size; }
function wtN(m) { return new Set(DUALS.is(m) || !m.bouts.length ? (m.people || []).map(p => p.weightClass).filter(Boolean) : m.bouts.map(b => b.wt)).size; } // a dual event has one team bracket; its weights come from the lineups
function entrants(m) {
  const out = new Map();
  const PH = /^(forfeit|bye|tbd|unknown|open)$/i, dual = typeof DUALS !== 'undefined' && DUALS.is(m); // Flo lists "Forfeit" as an entrant (Tri County MS: "null, Forfeit"); a dual event's bracket sides are teams, not wrestlers
  for (const p of m.people) { const name = [p.firstName, p.lastName].filter(x => x && x !== 'null').join(' ').trim(); if (!name || PH.test(name)) continue; const k = key(name, p.teamName), en = (out.get(k)?.ents || []).concat([{ wt: p.weightClass, div: p.division, place: p.currentPlacement }]); out.set(k, { key: k, name, team: p.teamName, code: teamCode(m, p.teamName, p.teamAbbreviation), wt: p.weightClass, div: p.division, place: p.currentPlacement, person: p.personId, ents: en, aw: p.actualWeight || out.get(k)?.aw }); } // every entry kept: one wrestler can be entered in two divisions (Harris, Combat Christmas: 160 in 13-14 and 15-16)
  if (!dual) for (const b of m.bouts) for (const s of [b.top, b.bot]) if (s && !out.has(s.key) && !PH.test(s.name || '')) out.set(s.key, { key: s.key, name: s.name, team: s.team, code: s.code, wt: b.wt, div: b.div });
  for (const b of m.bouts) for (const s of [b.top, b.bot]) if (s && out.has(s.key)) { const e = out.get(s.key); if (s.seed) e.seed = s.seed; if (!e.div) e.div = b.div; if (!e.wt) e.wt = b.wt; } // Flo's entry list can lack the division (Glynn County): take it from his bracket
  const byP = new Map(); for (const e of out.values()) if (e.person && e.ents) byP.set(e.person, (byP.get(e.person) || []).concat(e.ents));
  for (const e of out.values()) if (e.person && byP.get(e.person).length > e.ents.length) e.ents = byP.get(e.person);
  const awP = new Map(); for (const e of out.values()) if (e.person && e.aw) awP.set(e.person, e.aw); for (const e of out.values()) if (!e.aw && awP.has(e.person)) e.aw = awP.get(e.person); // one weigh-in for every entry of the same Flo person // one Flo person under two names keeps every entry (Combat Christmas 2026: "Wagstaff (150)" 15-16 and "Wagstaff (160)" 13-14; the list dropped the second)
  return [...out.values()];
}
function entIn(p, wt, div) { return (p.ents || [p]).some(x => String(x.wt) === String(wt) && (!x.div || !div || x.div === div)); } // any of his entries in that weight and division
function wrestlerBouts(m, k) { return m.bouts.filter(b => !b.bye && ((b.top && b.top.key === k) || (b.bot && b.bot.key === k))).sort((a, b) => a.num - b.num); }
function record(m, k) { let w = 0, l = 0, f = 0; for (const b of wrestlerBouts(m, k)) if (b.done) { const me = b.top?.key === k ? b.top : b.bot; if (me.winner) { w++; if (/^F/i.test(b.winType || '') && !/^FOR|^FF/i.test(b.winType || '')) f++; } else l++; } return { w, l, f }; }
const opp = (b, k) => (b.top && b.top.key === k ? b.bot : b.top);
function nextPath(m, b) {
  const r = (b.round || '').toLowerCase();
  if (r === 'final') return ['Champion', '2nd place'];
  if (b.place && b.place > 1) return [`${ord(b.place)} place`, `${ord(b.place + 1)} place`];
  const to = id => m.byId[id] ? (m.byId[id].round || 'next round') : null;
  return [to(b.winnerTo) || 'Advances', b.loserTo ? to(b.loserTo) : 'Out of the bracket'];
}

// ---------------- Router ----------------
function route() { const h = location.hash.replace(/^#/, '') || 'home'; return h.split('/').map(decodeURIComponent); }
function go(h) { location.hash = h; }
const inPane = () => (typeof WIDE !== 'undefined' && WIDE.paneId ? WIDE.paneId() : null); // the event open inside My Events' events column on big screens (wide.js), else null
const evOpen = id => route()[1] === id || inPane() === id;
// the open strip closes by itself after a scroll of more than a flick, or on leaving the screen (tab, card, back); the funnel and FILTERS row still open and close it
// (Neil, 2026-12-11: "Yes, scroll or leave and keep the manual function too"); picking in a filter sheet or removing a pick leaves it open
// only the middle (#app > .body) scrolls; the page itself never does (tab bar fix, 2026-12-13)
const SC = () => document.querySelector('#app>.body'), scY = () => SC()?.scrollTop || 0;
function scTo(y, smooth) { const b = SC(); if (b) b.scrollTo({ top: Math.max(0, y), behavior: smooth ? 'smooth' : 'auto' }); }
let FOY = 0;
document.addEventListener('scroll', e => { if (e.target !== SC()) return; const h = document.documentElement; if (h.classList.contains('fopen') && !sheetOpen && Math.abs(scY() - FOY) > 40) h.classList.remove('fopen'); }, { passive: true, capture: true });
// Alerts and Notifications (opened from the ☰ menu on any screen) go back to the screen they were opened from, not My Events
// (Neil, 2026-12-19: "clicked the back button "notifications" and it took me to the my events screen vs the last screen i was on")
const MENUBK = {}, mpg = h => (String(h).match(/^#(notif|alerts|ntest)(?=\/|$)/) || [])[1];
window.addEventListener('hashchange', e => { try { const o = '#' + (String(e.oldURL).split('#')[1] || 'home'), to = mpg(location.hash), from = mpg(o);
  if (to && to !== from && !(to === 'alerts' && from === 'notif')) MENUBK[to] = o; } catch (x) {} }); // Notifications opened from Alerts goes back to Alerts
const menuBack = () => MENUBK[mpg(location.hash)] || '#home';
window.addEventListener('hashchange', () => { document.documentElement.classList.remove('fopen'); closeSheet(); scTo(0); render(); if (!gateShown) setTimeout(() => LOG('viewed'), 1500); });
let lastRender = 0;
function soft() { // data refresh: redraw without losing place or the keyboard
  const a = document.activeElement; if (a && a.tagName === 'INPUT') return;
  const y = scY(); render(true); scTo(y);
}

// ---------------- Shell pieces ----------------
const TABS = [['event', 'Event'], ['now', 'Mats'], ['bouts', 'Bouts'], ['brackets', 'Brackets'], ['scores', 'Scores']];
const TICON = { // 24-unit line icons, currentColor (design review, Neil, 2026-12-08: replace the placeholder squares)
  event: '<rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  now: '<rect x="3" y="4" width="8" height="7" rx="1.5"/><rect x="13" y="4" width="8" height="7" rx="1.5"/><rect x="3" y="13" width="8" height="7" rx="1.5"/><rect x="13" y="13" width="8" height="7" rx="1.5"/>',
  bouts: '<path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4" cy="6" r="1.2"/><circle cx="4" cy="12" r="1.2"/><circle cx="4" cy="18" r="1.2"/>',
  brackets: '<path d="M3 5h5v5H3M3 14h5v5H3M8 7.5h3v9H8M11 12h4M15 9h6v6h-6z"/>',
  dn: '<rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>', dnt: '<path d="M12 3.5 19 6v5.5c0 4.3-3 7.6-7 9-4-1.4-7-4.7-7-9V6z"/>', // a night of several duals (dmeet.js): its list of duals, its teams
  dm: '<rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>', ta: '<path d="M12 3.5 19 6v5.5c0 4.3-3 7.6-7 9-4-1.4-7-4.7-7-9V6z"/>', tb: '<path d="M12 3.5 19 6v5.5c0 4.3-3 7.6-7 9-4-1.4-7-4.7-7-9V6z"/>',
  scores: '<path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3M12 14v3M8.5 20h7M10 17h4v3h-4z"/>' };
let HOMECNT = [];
function shell({ ev = 'MatSideLIVE', title, label, meta = '', back, tabs, id, active, body, dimTabs, logo, preInfo }) {
  const bk = back ? `<a class="bk" href="#${E(back[0])}">‹ ${E(back[1])}</a>` : '';
  const tb = tabs ? `<nav class="tabs"${dimTabs ? ' style="pointer-events:none"' : ''}><div${dimTabs ? ' style="opacity:.35"' : ''}><a class="tab home" href="#home" aria-label="My Events"><i><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 11 12 4l8.5 7"/><path d="M5.5 9.5V20h13V9.5"/><path d="M10 20v-5.5h4V20"/></svg></i>My Events</a>${((id && typeof DMEET !== 'undefined' && DMEET.tabs(M[id])) || TABS).map(([k, l]) => `<a class="tab${k === active ? ' on' : ''}" href="#e/${id}/${k}"><i><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${TICON[k] || ''}</svg></i>${(id && typeof DUALS !== 'undefined' && M[id] && DUALS.tabLabel(M[id], k)) || l}</a>`).join('')}${typeof WIDE !== 'undefined' && WIDE.on && id ? WIDE.railExtra(id, active) : ''}</div></nav>` : '';
  const rp = REPLAY && id ? replayBar(model(id)) : '';
  // screens outside an event carry the My events logo, never the name as text (Neil, 2026-12-08: "Need to carry previous screen header logo")
  const lg = logo || ev === 'MatSideLIVE' ? `<img class="logo ${logo || 'sm'}" src="img/wordmark.png" alt="MatSideLIVE">` : `<div class="ev">${E(ev)}</div>`;
  // Event pages: one centered tournament header, fixed at the top of every screen (Neil, 2026-12-08: "a nicer tournament header. needs to be centered and a fixture in all screens")
  const inf = id && (M[id]?.info || preInfo);
  // One status line on every event screen (Neil, 2026-12-08: "need a consistent updater/ ticker across the line. each screen seems to be a bit different"):
  // the right side of the header is always evTick(); a screen's own facts move to a small line at the top of its page
  if (inf && tabs && !dimTabs) {
    if (meta && !['Event', 'Mats', 'Bouts', 'Scores'].includes(title)) body = `<div class="pgsub">${meta}</div>` + body;
    meta = `<span class="evt" data-id="${E(id)}">${evTick(M[id])}</span>`;
    // the screen-name box is one width on every screen (Neil, 2026-12-09); a page named for a person or team shows its kind there and the name on the page
    if (label) { body = `<div class="pgname">${E(title)}</div>` + body; title = label; }
    // the filter strip rides in the header, under the status row (Neil, 2026-12-09)
    const fm = body.match(/<div class="fchips one">[\s\S]*?<\/div>/); if (fm) { body = body.replace(fm[0], ''); var fstrip = fm[0].replace('class="fchips one"', 'class="fchips one fstrip"'); }
  }
  if (inf) {
    const when = inf.start ? fmtSpan(inf.start, inf.end, inf.tz, inf.days) : '';
    const where = [inf.venue, inf.city && inf.state ? `${inf.city}, ${inf.state}` : inf.city].filter(Boolean)[0] || '';
    // the venue opens Google Maps (Neil, 2026-12-11: "does clicking on the location in the title open google maps?" → "yes")
    const whereI = where ? `<a class="evmap" href="${E(gmap(inf))}" target="_blank" rel="noopener">${E(where)}</a>` : '';
    // Our logo sits top-left on every event screen and goes back to My events (Neil, 2026-12-08: "we need our logo incorporated across the top
    // left of the screen. clicking it takes you back to the home screen"); a sub-page's back arrow sits beside its screen name instead
    const lgI = `<a class="hlogo" href="#home" aria-label="MatSideLIVE · My Events"><img src="img/wordmark.png" alt="MatSideLIVE"></a>`;
    // an event opened from the team section (team.js, phones with DC Wrestling only): its screens with no ‹ of their own carry one, back to the team screen it was
    // opened from, at the same place (Neil, 2026-12-27: "I shouldn't have to go all the way back around through the app to get to the previous screen I was on")
    const tmb = (!back || back[0] === 'home') && !!id && typeof TEAM !== 'undefined' && !!TEAM.from && TEAM.from(id) && !PV.on(id), pvb = tmb || ((!back || back[0] === 'home') && PV.on(id)); // every event screen has a ‹ in its tag: to the screen before it, the team section or Preview's Back, else My Events (Neil, 2026-12-29: "a lot of oppertunies for back buttons")
    const bkI = back && back[0] !== 'home' ? `<a class="hbk" href="#${E(back[0])}" aria-label="${E(back[1])}">‹</a>` : pvb ? '<a class="hbk" role="button" aria-label="Back">‹</a>' : '<a class="hbk" href="#home" aria-label="My Events">‹</a>';
    // the ☰ menu from My Events replaces the share button on every event screen; Share this event is in the menu (Neil, 2026-12-09: "the add people button should be changed to the menu button we added")
    const mnI = `<button class="hs hmenu bmn" data-act="menu" aria-label="Menu"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>${(ACC.menu().dot || ALERTS.n) ? '<i class="accd mdot"></i>' : ''}</button>`;
    // Broadcast band (Neil, 2026-12-09: "Make this the main header. Affords more space not to wrap tournament name"): logo, orange slash, the name in
    // condensed capitals (one line when it fits, fitTitle), date | venue; the status line and Share sit on the row below
    const hf = typeof fstrip === 'string' ? HFBAR : null; HFBAR = null;
    // no filter icon, strip or FILTERS row on a screen with no filter function (Neil, 2026-12-11: "if there is no filter function on a page, dont show the filter icon")
    if (!hf?.use) fstrip = undefined;
    // funnel left of ☰ (Neil, 2026-12-11): white, blue while filters are set or the strip is open, dimmed where filters do nothing
    const flI = !hf?.use ? '' : `<button class="hflt${!hf || !hf.use ? ' na' : ''}${hf?.set ? ' act' : ''}" data-act="fopen" aria-label="Filters"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><path d="M4 5h16l-6.2 7.4v5.4L10.2 20v-7.6z"/></svg></button>`;
    return `<header class="top evh bnd"><div class="ebd">${lgI}<i class="eslash"></i><div class="ett"><div class="evn"><span>${E(inf.title || ev)}</span></div><div class="evs">${E(when)}${when && whereI ? '  |  ' : ''}${whereI}</div></div></div><div class="evb"><b${pvb ? ` data-act="pvback" data-id="${E(id)}"` : ''}>${bkI}${E(title)}</b>${meta ? `<span>${meta}</span>` : '<span></span>'}${flI}${mnI}</div>${typeof fstrip === 'string' ? fstrip : ''}${hf?.use ? hf.row : ''}${PV.bar(id)}</header><main class="body">${body}</main>${rp}${tb}`;
  }
  // My Events: centered logo, then the screen label in blue capitals with a short summary on the right, like the event screens (Neil, 2026-12-08: picked option B)
  // My Events in the same band as the event screens (Neil, 2026-12-09: "how does the my events page header look in comparison to these revisions?" → "Yes, render it"; draft)
  if (logo === 'home') { const today = new Date().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
    const mn = `<button class="hs hmenu bmn" data-act="menu" aria-label="Menu"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>${(ACC.menu().dot || ALERTS.n) ? '<i class="accd mdot"></i>' : ''}</button>`;
    return `<header class="top evh bnd hmb"><div class="ebd"><a class="hlogo" href="#home" aria-label="MatSideLIVE · My Events"><img src="img/wordmark.png" alt="MatSideLIVE"></a><i class="eslash"></i><div class="ett"><div class="evn one"><span>My Events</span></div><div class="evs">${E(today)}</div>${HOMECNT.length ? `<div class="hcnt">${HOMECNT.map(([k, n, l]) => `<a class="${k}" data-act="hsec" data-v="${k}"><b>${n}</b><span>${l}</span></a>`).join('<i></i>')}</div>` : ''}</div>${mn}</div></header><main class="body">${body}</main>${rp}${tb}`; }
  if (logo === 'home') return `<header class="top hmh"><button class="hs hmenu" data-act="menu" aria-label="Menu"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>${(ACC.menu().dot || ALERTS.n) ? '<i class="accd mdot"></i>' : ''}</button><img class="logo hm" src="img/wordmark.png" alt="MatSideLIVE"><div class="hmr"><b>${E(title.toUpperCase())}</b><span>${E(meta || '')}</span></div></header><main class="body">${body}</main>${rp}${tb}`;
  // screens outside an event: the slim band of the event screens, title in place of the tournament name (Neil, 2026-12-15: "Header too big")
  if (!logo && !id && ev === 'MatSideLIVE') { const bkP = back ? `<a class="hpbk" href="#${E(back[0])}">‹ ${E(back[1])}</a>` : '';
    return `<header class="top evh bnd hpl"><div class="ebd"><a class="hlogo" href="#home" aria-label="MatSideLIVE · My Events"><img src="img/wordmark.png" alt="MatSideLIVE"></a><i class="eslash"></i><div class="ett"><div class="evn one"><span>${E(title)}</span></div>${meta ? `<div class="evs">${meta}</div>` : ''}</div>${bkP}</div></header><main class="body">${body}</main>${rp}${tb}`; }
  return `<header class="top">${bk}${lg}<div class="tt">${E(title)}</div>${meta ? `<div class="meta">${meta}</div>` : ''}</header><main class="body">${body}</main>${rp}${tb}`;
}
function evState(m) {
  if (typeof DMEET !== 'undefined' && (DMEET.any || DMEET.is)(m)) { if (DMEET.state(m) || HSTART[m.id]?.over) return 'final'; if (!REPLAY && FLO.SRC === 'mac') homeStarted(m.id); return (DMEET.live ? DMEET.live(m) : m.dmr) ? 'live' : 'pre'; } // dual meets and nights of duals: Flo's results, no bouts
  const done = m.bouts.filter(b => b.done && !b.bye).length, total = m.bouts.filter(b => !b.bye).length;
  if (!REPLAY && FLO.SRC === 'mac') homeStarted(m.id); // the Mac's over/started, every 30 s
  if (!REPLAY && (HSTART[m.id]?.over || (m.info.status === 'completed' && !schedOpen(m)) || (total && done === total && !m.sched.length) || evOver(m))) return 'final';
  return done > 0 || m.sched.some(a => a.activity.activityStatus === 'live') || REPLAY ? 'live' : 'pre';
}
// One status line on every event screen, ticking every second (Neil, 2026-12-08: "updating in 14s, going 20 --> 0, also consider how that
// looks for the various other status' Upcoming, LIVE, Concluded"). The countdown is timed to the phone's real next read of Flo.
function evTick(m) {
  const st = evState(m), now = Date.now();
  if (st === 'final') return `<span class="tmid"><b class="tks">FINAL</b> · Results Posted</span>`;
  const polling = pollId === m.id && isLiveDay(m) && m.tickAt;
  const left = polling ? Math.ceil((m.tickAt + POLL_LIVE - now) / 1000) : null;
  const pushed = polling && FLO.streaming?.(m.id), pAt = pushed ? FLO.pushedAt(m.id) : 0;
  const last = m.schedAt || m.loadedAt || now, stale = polling && !pushed && now - last > 2 * POLL_LIVE + 5000; // reads failing: say how old the data is
  const ps = Math.max(0, Math.round((now - pAt) / 1000));
  // The state word sits in the middle of the screen and the freshness on the right, "updated 29s ago" with "updated" and "ago" fixed and the
  // number in a two-digit slot, so nothing moves as it counts (Neil, 2026-12-09: "Put live in the center of that bar … make it say updated 29s ago"); up to 99 s, then minutes
  const num = n => `<i class="tn">${n}</i>`;
  const upd0 = !polling ? '' : pushed ? `Updated:${num(ps < 100 ? ps + 's' : Math.min(99, Math.round(ps / 60)) + 'm')} ago` /* pushed: counting up from the Mac's last change */
    : m.reading ? 'updating…' : stale ? `Updated: ${ago(last)}` : left > 0 ? `update in${num(Math.min(left, POLL_LIVE / 1000) + 's')}` : 'updating…';
  const off = offNow();
  const upd = off ? '' : upd0 && `<span class="tup">${upd0}</span>`; // offline: the red bar under the header says it
  const mid = t => `<span class="tmid">${t}</span>${upd || ''}`;
  if (st === 'live') return mid(`<span class="ldot"></span><b class="lvt">LIVE</b>`);
  const mins = Math.ceil((new Date(m.info.start) - now) / 6e4);
  if (mins <= 0) return mid(`<b class="tks">STARTING</b>`);
  const until = mins >= 24 * 60 ? `${fmtDate(m.info.start, m.info.tz, { weekday: 'short' })} ${fmtTime(m.info.start)}` : mins >= 60 ? `${Math.floor(mins / 60)}h ${mins % 60}m` : `${mins}m`;
  return `<span class="tmid"><b class="tks">UPCOMING</b> · ${mins >= 24 * 60 ? until : 'in ' + until}</span>`; // no "Updated" before the start: the long upcoming line ran into it (Neil's screenshot, 2026-12-09)
}
setInterval(() => document.querySelectorAll('.evt[data-id]').forEach(el => { const m = M[el.dataset.id]; if (m?.info) el.innerHTML = evTick(m); }), 1000);
function replayBar(m) {
  return `<div class="replay"><div><b>Replay</b><input type="range" min="0" max="1000" value="${Math.round(REPLAY.cut * 1000)}" data-act="replay"><span>${m.replayCut ?? 0}/${m.replayTotal ?? 0}</span><button class="fc${REPLAY.auto ? ' on' : ''}" data-act="replayauto">${REPLAY.auto ? 'Pause' : 'Play'}</button></div></div>`;
}

// ---------------- Screens ----------------
function render(isSoft) {
  prune();
  if (ACC.on) { const g = ACC.screen(); if (g) return draw(g); } // Home Screen access (access.js): off unless switched on
  if (ACC.on) accIn(); // access on: no welcome or location screen; the approved request gives the name (Neil, 2026-12-09)
  else { if (BLOCKED && User.get()?.name) { gateShown = true; return draw(blockedScreen()); }
  if (needGate()) { gateShown = true; return draw(gateScreen()); } }
  gateShown = false;
  const r = route(); if (r[0] !== 'alerts') ALSEEN = null;
  if (typeof TEAM !== 'undefined') { const tp = TEAM.route(r, isSoft); if (tp) return draw(tp, TEAM.after); } // DC Wrestling (team.js): a team page for a phone Neil switched on; null for everyone else and every other screen
  if (r[0] === 'home') return draw(home());
  if (r[0] === 'add') return r[1] ? confirmScreen(r[1]) : draw(addScreen());
  if (r[0] === 'people') { const p = ACC.peopleRoute(r); if (p) return draw(p); } // Neil only (access.js)
  if (r[0] === 'wl' && r[1] === 'v' && r[2] && typeof DMEET !== 'undefined' && DMEET.boutOut) return draw(DMEET.boutOut(r.slice(2).join('/'))); // one bout from the Mac's records (dmeet.js)
  if (r[0] === 'wl') return draw(r[1] === 't' && r[2] ? wlTeam(decodeURIComponent(r[2])) : r[1] ? wlPage(r[1]) : wlScreen());
  if (r[0] === 'notif') return draw(NOTIFY.screen());
  if (r[0] === 'sent' && r[1]) { INBOX.done(r[1]); location.replace('#' + (Store.get().events[r[1]] ? `e/${r[1]}/auto` : `add/${r[1]}`)); return; } // a sent event (Neil, 2026-12-09)
  if (r[0] === 'alerts') { // opening Alerts marks every alert read (Neil, 2026-12-11: "Unread notifications should be marked as read once the notification screen is opened"); this visit still lists them under New
    ALSEEN = ALSEEN || new Set(); const fresh = ALERTS.list.filter(x => ALERTS.isNew(x.id)).map(x => x.id);
    fresh.forEach(i => ALSEEN.add(i)); if (fresh.length) ALERTS.read(fresh);
    return draw(alertsScreen()); }
  if (r[0] === 'ntest') return ntestScreen(); // hidden test: which alerts iOS still holds, which were closed or tapped, badge dot or number (Neil, 2026-12-09) // notifications (notify.js; Neil, 2026-12-09)
  if (r[0] === 'e') return eventRoute(r[1], r[2] || 'auto', r.slice(3), isSoft);
  draw(home());
}
// the band's tournament name: one line from 22 down to 17 px if that fits, else two lines at 20 px; remembered per name and width so redraws don't jump
// The band is one height for every event; only the name's size changes (Neil, 2026-12-09: "the tournament name will be the only variable in size"):
// one line from 22 down to 17 px if it fits, else two lines from 20 px down until both fit the same box. Remembered per name and width.
const TFIT = {};
// Google Maps for everyone (opens the Google Maps app when installed, else the website; Neil, 2026-12-11), from whatever address the event has
function gmap(i) { const q = [i.venue, i.line1, i.city, i.state, i.zip].filter(Boolean).join(', '); return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q); }
function fitTitle() {
  const t = $app.querySelector('.bnd .evn'), s = t?.firstElementChild; if (!s) return;
  const k = s.textContent + '|' + t.clientWidth;
  // shorter band (Neil, 2026-12-11): one line from 22 down to 15 px; a name too long even then takes two lines, shrunk until both fit
  if (!TFIT[k]) { let f = 22; t.classList.add('one'); t.style.fontSize = f + 'px'; while (s.scrollWidth > t.clientWidth + 1 && f > 15) { f -= 0.5; t.style.fontSize = f + 'px'; }
    if (s.scrollWidth <= t.clientWidth + 1) TFIT[k] = [f, true];
    else { const lh = s.offsetHeight / f; t.classList.remove('one'); f = 16; t.style.fontSize = f + 'px'; while ((s.offsetHeight > 2 * lh * f + 1 || s.scrollWidth > t.clientWidth + 1) && f > 11) { f -= 0.5; t.style.fontSize = f + 'px'; } TFIT[k] = [f, false]; } }
  const [f, one] = TFIT[k]; t.style.fontSize = f + 'px'; t.classList.toggle('one', one);
  // measured in the stand-in font (iPhone has no Arial Narrow, so the name came out too small; Neil's screenshots 2026-12-18): don't keep that size, measure again when the real font arrives
  if (!titleFontIn()) { delete TFIT[k]; titleFontWait(); }
}
function titleFontIn() { try { return !document.fonts || document.fonts.check("italic 800 22px 'Barlow Condensed'"); } catch (e) { return true; } }
let TFW = 0;
function titleFontWait() { if (TFW || !document.fonts) return; TFW = 1; document.fonts.load("italic 800 22px 'Barlow Condensed'").then(() => { TFW = 0; for (const k in TFIT) delete TFIT[k]; if (titleFontIn()) fitTitle(); }, () => { TFW = 0; }); }
if (document.fonts) document.fonts.ready.then(() => { for (const k in TFIT) delete TFIT[k]; fitTitle(); }); // measure again once the band's font has loaded
let DRAWN = null;
let LASTHTML = '';
// Offline bar (Neil, 2026-12-17, his iPhone in Airplane Mode: "Needs to be a red bar across the top that says offline and when the data was last updated"):
// under the header on every screen while reads fail or the phone says it's offline; the time is when the data on screen was saved
const offNow = () => !REPLAY && (FLO.offline?.() || navigator.onLine === false);
function offBar() {
  let el = document.getElementById('offbar');
  if (!offNow()) { if (el) el.remove(); return; }
  const id = (location.hash.match(/^#e\/([^/]+)/) || [])[1], t = (id && FLO.offAt(id)) || FLO.offAtAny?.() || 0;
  const d = t && new Date(t), tm = d ? (Date.now() - t > 864e5 ? d.toLocaleDateString([], { month: 'short', day: 'numeric' }) + ' ' : '') + d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '';
  const html = `<b>OFFLINE</b>${tm ? ` · Last updated ${tm}` : ''}`;
  if (!el) { el = document.createElement('div'); el.id = 'offbar'; el.className = 'offbar'; }
  const hd = $app.querySelector(':scope>header'); if (hd) { if (hd.nextSibling !== el) hd.after(el); } else if ($app.firstChild !== el) $app.prepend(el);
  if (el.innerHTML !== html) el.innerHTML = html;
}
setInterval(offBar, 1000); addEventListener('online', offBar); addEventListener('offline', offBar); addEventListener('msl-online', offBar);
// patch a live node to match a freshly built one, keeping every element that didn't change (images don't reload, nothing flashes)
function domPatch(o, n) {
  if (o.nodeType !== n.nodeType || o.nodeName !== n.nodeName) { o.replaceWith(n); return; }
  if (o.nodeType !== 1) { if (o.nodeValue !== n.nodeValue) o.nodeValue = n.nodeValue; return; }
  if (o.outerHTML === n.outerHTML) return;
  for (const a of [...o.attributes]) if (!n.hasAttribute(a.name)) o.removeAttribute(a.name);
  for (const a of [...n.attributes]) if (o.getAttribute(a.name) !== a.value) o.setAttribute(a.name, a.value);
  domKids(o, n);
}
function domKids(o, n) { const oc = [...o.childNodes], nc = [...n.childNodes]; nc.forEach((c, i) => i < oc.length ? domPatch(oc[i], c) : o.appendChild(c)); for (let i = nc.length; i < oc.length; i++) oc[i].remove(); }
function draw(html, after) { html = html.replace(/<input (?=[^>]*(?:type="search"|inputmode="numeric"))/g, '<input data-lpignore="true" data-1p-ignore data-bwignore '); /* password managers put their icon in the ZIP box and pushed the row apart (Neil's Mac, 2026-12-24) */ if (html === LASTHTML && DRAWN === location.hash && !BOOTING) { after && after(); return; } LASTHTML = html; // same screen: nothing to redraw (battery, 2026-12-13)
 if (BOOTLOG.draws.length < 6) BOOTLOG.draws.push([Math.round(performance.now()), BOOTING ? 'held' : 'drew', location.hash.slice(0, 40), String(html).slice(0, 40).replace(/<[^>]*>/g, '')]); if (BOOTING) return; const sx = [...$app.querySelectorAll('.fchips.one')].map(r => r.scrollLeft); const bx = Object.fromEntries([...$app.querySelectorAll('.brsc')].map(r => [r.dataset.k, [r.scrollLeft, r.scrollTop]])); { const ob = $app.querySelector(':scope>.body'), tp = document.createElement('template'); tp.innerHTML = html; const nb = [...tp.content.children].find(n => n.classList.contains('body')); // ':scope>' matches nothing in a template fragment (2026-12-18), so this never kept anything
    if (ob && nb && DRAWN === location.hash) { const y = ob.scrollTop;
      // the header and tab bar are patched in place, never rebuilt: rebuilt every second (the Updated count, a replay) the logo and title flashed (Neil, 2026-12-18)
      const oo = [...$app.childNodes].filter(n => n !== ob), nn = [...tp.content.childNodes].filter(n => n !== nb), oi = [...$app.childNodes].indexOf(ob), ni = [...tp.content.childNodes].indexOf(nb);
      if (oo.length === nn.length && oi === ni) oo.forEach((o, i) => domPatch(o, nn[i]));
      else { oo.forEach(n => n.remove()); let before = true; [...tp.content.childNodes].forEach(n => { if (n === nb) { before = false; return; } before ? $app.insertBefore(n, ob) : $app.appendChild(n); }); }
      for (const a of [...ob.attributes]) if (!nb.hasAttribute(a.name) && a.name !== 'style') ob.removeAttribute(a.name); for (const a of [...nb.attributes]) ob.setAttribute(a.name, a.value);
      const keepI = new Map(); ob.querySelectorAll('img[src]').forEach(i => { const k = i.getAttribute('src') + '|' + i.className; if (!keepI.has(k)) keepI.set(k, i); }); // an image already drawn stays the same element: a new one blinked while it decoded (live bout avatars, Neil 2026-12-19: "something causes the avatars to flash")
      nb.querySelectorAll('img[src]').forEach(i => { const k = i.getAttribute('src') + '|' + i.className, o = keepI.get(k); if (o) { keepI.delete(k); i.replaceWith(o); } });
      ob.replaceChildren(...nb.childNodes); if (ob.scrollTop !== y) ob.scrollTop = y; }
    else if (DRAWN === location.hash && $app.querySelector(':scope>.tvx') && [...tp.content.children].some(n => n.classList.contains('tvx'))) domKids($app, tp.content); // TV Cast: patched in place, no flashing
    else $app.innerHTML = html; DRAWN = location.hash; } brZoomApply(); alignW(); $app.querySelectorAll('.brsc').forEach(r => { const c = r.querySelector('.brc'); if (r.dataset.k in bx) { [r.scrollLeft, r.scrollTop] = bx[r.dataset.k]; } else r.scrollLeft = c ? c.getBoundingClientRect().left - r.getBoundingClientRect().left + r.scrollLeft - 12 : 0; }); if (!$app.querySelector('.brsc')) brFull(false); else { const tb = document.querySelector('.tabs'); if (tb) document.documentElement.style.setProperty('--tabh', tb.offsetHeight + 'px'); } lastRender = Date.now(); fSave(); fitTitle(); fitNames(); fitSets(); chipView(sx); evClock(); if (typeof WIDE !== 'undefined') WIDE.after(); offBar(); brxAfter(); after && after(); }
// the one-row filter chips keep their sideways place across redraws and slide to show a pick that sits past the edge (filter review, Neil 2026-12-08)
function chipView(sx) { $app.querySelectorAll('.fchips.one').forEach((r, i) => { if (sx[i]) r.scrollLeft = sx[i]; }); } // labels never change now, so the row only keeps its place
// Bout cards: a name too wide for its line switches to a first initial (J. Vanderburg), measured on the phone itself; never wraps or cuts
function fitSets() { // the header's FILTERS row: hide the picks that don't fit and count them on +N ▾; opened, all show with Less ▴
  for (const r of $app.querySelectorAll('.hfrow')) {
    const c = r.querySelector('.hfc'), mb = r.querySelector('.fmore'), xs = [...c.querySelectorAll('.fx')], lb = mb.firstElementChild;
    xs.forEach(x => x.classList.remove('hid')); mb.classList.add('hid');
    if (r.classList.contains('all')) { mb.classList.remove('hid'); lb.textContent = 'Less ▴'; continue; }
    let n = 0;
    for (let i = xs.length - 1; i > 0 && c.scrollWidth > c.clientWidth + 1; i--) { xs[i].classList.add('hid'); n++; mb.classList.remove('hid'); lb.textContent = `+${n} ▾`; }
  }
}
function fitNames() { for (const el of $app.querySelectorAll('.bc .p .n[data-full]')) if (el.scrollWidth > el.clientWidth + 1) el.textContent = short(el.dataset.full); }

// 0 · My events
const HSTART = {}; // id -> {v: started?, at}
function homeStarted(id) { const c = HSTART[id]; if (c && Date.now() - c.at < 30000) return; HSTART[id] = { ...(c || { v: false }), at: Date.now() };
  // started (Live) and over (Just ended), both from the Mac; asked every 30 s on event day, so an event moves as soon as the mats go quiet (2026-12-13)
  (FLO.evStatus ? FLO.evStatus(id) : FLO.started(id).then(v => ({ started: v, over: false }))).then(r => { const o = HSTART[id] || {}; HSTART[id] = { v: r.started, over: r.over, at: Date.now() };
    if (o.v !== r.started || o.over !== r.over) soft(); }).catch(() => {}); }
setInterval(() => { if (route()[0] === 'home' && Object.keys(HSTART).length) home(); }, 30000); // keeps asking while My Events is open; home() only fires the checks
// icon badge: count of MatSideLIVE alerts still in Notification Center, re-checked when the app opens or comes back (catches alerts cleared while it was closed)
function syncBadge() { if (!navigator.serviceWorker || !('setAppBadge' in navigator)) return; navigator.serviceWorker.getRegistration().then(r => r && r.getNotifications ? r.getNotifications() : null).then(l => { if (!l) return; l.length ? navigator.setAppBadge(l.length) : navigator.clearAppBadge(); }).catch(() => {}); }
syncBadge(); document.addEventListener('visibilitychange', () => { if (!document.hidden) syncBadge(); });
// ---------- Alerts list (Neil, 2026-12-09): every alert the phone got, newest first; unread = still in Notification Center ----------
const ALERTS = (() => {
  let list = [], unread = new Set(), ready = false;
  const keep = 7 * 864e5;
  async function load() {
    try {
      if (typeof ACC !== 'undefined' && ACC.owner) await ACC.sweep();
      const reg = await navigator.serviceWorker?.getRegistration?.(); const held = reg?.getNotifications ? await reg.getNotifications() : [];
      const c = await caches.open('msl-alerts'); const byId = {};
      for (const q of await c.keys()) { try { const r = await (await c.match(q)).json(); if (r && r.id) byId[r.id] = r; } catch (e) {} }
      unread = new Set();
      for (const n of held) { // alerts that came before the worker kept them: take them from Notification Center
        const d = n.data || {}, id = n.tag || d.id || ('a' + (n.timestamp || 0)); unread.add(id);
        if (!byId[id]) { byId[id] = { id, body: n.body || '', url: d.url || './', ev: d.ev || '', typ: d.typ || '', at: d.at || n.timestamp || Date.now() }; c.put('/a/' + encodeURIComponent(id), new Response(JSON.stringify(byId[id]))).catch(() => {}); }
      }
      const now = Date.now(); list = Object.values(byId).filter(r => now - r.at < keep).sort((a, b) => b.at - a.at).slice(0, 80);
      for (const r of Object.values(byId)) if (now - r.at >= keep) c.delete('/a/' + encodeURIComponent(r.id)).catch(() => {});
    } catch (e) {}
    ready = true; return list;
  }
  async function read(ids) { // closes them in Notification Center too, so the phone and the app agree
    try { const reg = await navigator.serviceWorker?.getRegistration?.(); for (const n of (reg?.getNotifications ? await reg.getNotifications() : [])) if (!ids || ids.includes(n.tag)) n.close(); } catch (e) {}
    ids ? ids.forEach(i => unread.delete(i)) : unread.clear(); syncBadge();
  }
  return { load, read, get list() { return list; }, isNew: id => unread.has(id), get n() { return list.filter(r => unread.has(r.id)).length; }, get ready() { return ready; } };
})();
const ATYPE = { deck: ['DECK', 'dk'], mat: ['MAT', 'mt'], result: ['', 'rs'], place: ['PLACE', 'rs'], brackets: ['BRKT', 'br'], team: ['TEAM', 'br'], start: ['START', 'br'], entered: ['ENTRY', 'br'], sent: ['SENT', 'br'], request: ['ACCESS', 'br'], sched: ['SCHED', 'br'] };
function alertTag(r) { const t = ATYPE[r.typ] || ['ALERT', 'br']; return r.typ === 'result' ? (/ won /.test(r.body) ? ['WON', 'rs'] : ['LOST', 'br']) : t; }
function alertWhen(at) { const m = Math.round((Date.now() - at) / 6e4); if (m < 1) return 'just now'; if (m < 60) return m + 'm ago'; const d = new Date(at), t = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); return new Date().toDateString() === d.toDateString() ? t : d.toLocaleDateString([], { weekday: 'short' }) + ' ' + t; }
function alertEv(r) { if (r.ev) return r.ev; const m = String(r.url).match(/#(?:e|add)\/(\d+)/); return (m && Store.ev(m[1])?.title) || (r.typ === 'request' ? 'MatSideLIVE' : ''); }
var ALSEEN = null; // alerts that were unread when this visit to Alerts began
function alertsBody(S) { // the list, for the phone's screen and the wide panel (S: unread when it was opened)
  const L = ALERTS.list;
  const it = r => { const [lab, c] = alertTag(r), ev = alertEv(r); return `<button class="ai${S.has(r.id) ? '' : ' seen'}" data-act="alertgo" data-id="${E(r.id)}" data-v="${E(r.url)}"><span class="ic ${c}">${lab}</span><span class="tx"><b>${E(r.body).replace(/\n/g, '<br>')}</b><small>${E(ev)}${ev ? ' · ' : ''}${E(alertWhen(r.at))}</small></span><i class="ud"></i></button>`; };
  let body = '';
  if (!L.length) body = `<div class="card"><b>No alerts yet</b></div>`;
  // one list, newest first, unread marked with the dot (Neil, 2026-12-11: "the most current notifications need to be at top"; an older unread alert sat above the newer one)
  if (L.length) body += `<div class="al">${[...L].sort((a, b) => b.at - a.at).map(it).join('')}</div>`;
  body += `<a class="aset" href="#notif">Alert settings<span>${NOTIFY.on ? 'On' : 'Off'} ›</span></a>`;
  return body;
}
function alertsScreen() {
  const S = ALSEEN || new Set(), nw = ALERTS.list.filter(r => S.has(r.id)), body = alertsBody(S);
  return `<header class="top accph"><a class="hbk hbt" href="${menuBack()}"><svg class="hbc" viewBox="0 0 10 16" aria-hidden="true"><path d="M8 2 2 8l6 6"/></svg><b>ALERTS</b></a><span>${nw.length ? nw.length + ' new' : ''}</span></header><main class="body acc">${body}</main>`;
}
function alertsChanged() { ALERTS.load().then(() => { const r = route()[0]; if (r === 'alerts' || r === 'home') render(); }); }
if (navigator.serviceWorker) navigator.serviceWorker.addEventListener('message', e => { if (e.data && e.data.alerts) alertsChanged(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) alertsChanged(); });
ALERTS.load().then(() => { if (ALERTS.n && ['home', 'alerts'].includes(route()[0])) render(); });
// an alert tapped while the app was closed: open the page the worker left (only if tapped in the last minute)
// coming in from an alert, the page should look as if it was already there: a plain MatSideLIVE splash while the event loads, no checklist, no pacing (Neil, 2026-12-09)
let FROMALERT = false;
const SPLASH = '<div class="splash"><img src="img/wordmark.png" alt="MatSideLIVE"></div>';
let GOUSED = 0; // the time of the alert tap already followed, so one tap isn't followed twice
function goTo(d, how) { if (!d || !d.url || d.at === GOUSED || Date.now() - d.at > 60000) return false; const h = String(d.url).split('#')[1]; if (!h) return false; GOUSED = d.at; try { localStorage.setItem('msl_goAt', String(Date.now())); } catch (e) {} BOOTLOG.how = how; FROMALERT = true; if ('#' + h !== location.hash) location.hash = h; return true; }
function askWorker(ms) { // the background worker keeps the last tapped alert in memory too
  return new Promise(res => { const sw = navigator.serviceWorker; if (!sw?.controller) return res(null); const t = setTimeout(() => { sw.removeEventListener('message', f); res(null); }, ms);
    const f = e => { if (e.data && 'lastgo' in e.data) { clearTimeout(t); sw.removeEventListener('message', f); res(e.data.lastgo); } }; sw.addEventListener('message', f); try { sw.controller.postMessage({ q: 'go' }); } catch (x) { res(null); } }); }
async function alertGo(boot) {
  try { const c = await caches.open('msl-go'), r = await c.match('/go'); if (r) { const d = await r.json(); await c.delete('/go'); if (goTo(d, 'cache')) return true; } } catch (e) {}
  if (goTo(await askWorker(boot ? 400 : 250), 'worker')) return true;
  if (boot) { await new Promise(r => setTimeout(r, 150)); try { const c = await caches.open('msl-go'), r = await c.match('/go'); if (r) { const d = await r.json(); await c.delete('/go'); if (goTo(d, 'cache2')) return true; } } catch (e) {} } // a late note
  return goTo(await recentTap(), 'recent'); }
// no note of the tap at all (Neil, 2026-12-14: a request alert tapped 3 s after it came opened My Events; the iPhone's trace had no note): an alert that
// arrived in the last minute and has already left Notification Center was the one tapped, so its page opens; each alert at most once
async function recentTap() {
  try { const c = await caches.open('msl-alerts'), ks = await c.keys(); let best = null;
    for (const k of ks) { const r = await c.match(k); const a = r && await r.json(); if (a && a.url && Date.now() - a.at < 60000 && (!best || a.at > best.at)) best = a; }
    if (!best || localStorage.getItem('msl_lastgo') === best.id || Date.now() - (+localStorage.getItem('msl_goAt') || 0) < 60000) return null; // a tap already followed
    const reg = await navigator.serviceWorker?.getRegistration(); const still = reg ? await reg.getNotifications() : [];
    if (still.some(n => n.tag === best.id)) return null;
    localStorage.setItem('msl_lastgo', best.id); return { url: best.url, at: best.at };
  } catch (e) { return null; } }
// TEMPORARY trace of alert taps while the app is open (Neil, 2026-12-09: "every notification was taking me to" the page already open): what arrived, when, and where it went; sent to /push/<uid>/diag2
const WARM = []; let warmT = null;
function warm(ev, x) { WARM.push([new Date().toTimeString().slice(0, 8), ev, document.hidden ? 'hidden' : 'shown', location.hash.slice(0, 34), x == null ? '' : String(x).slice(0, 60)]); if (WARM.length > 40) WARM.shift();
  clearTimeout(warmT); warmT = setTimeout(() => { try { if (ACC.me()) ACC.write('PUT', `/push/${ACC.me().uid}/diag2`, { at: Date.now(), v: BOOTLOG.v, rows: WARM }).catch(() => {}); } catch (e) {} }, 2500); }
// iPhone may bring a Home Screen app back without a visibilitychange, so every sign of coming back looks for a tapped alert
const back = ev => { warm(ev); setTimeout(() => alertGo().then(g => warm(ev + ' → alertGo', g + ' ' + (BOOTLOG.how || ''))), 150); };
document.addEventListener('visibilitychange', () => { if (!document.hidden) back('visible'); else warm('hidden'); });
window.addEventListener('pageshow', e => back('pageshow' + (e.persisted ? ' (restored)' : '')));
window.addEventListener('focus', () => back('focus'));
// and while it's on screen, a quick look every second: an alert tapped with MatSideLIVE in front leaves its page in msl-go too, in case iPhone doesn't pass the worker's message (Neil, 2026-12-09)
setInterval(async () => { if (document.hidden) return; try { const c = await caches.open('msl-go'), r = await c.match('/go'); if (!r) return; const d = await r.json(); await c.delete('/go'); const g = goTo(d, 'poll'); warm('poll', g + ' ' + d.url); } catch (e) {} }, 1000);
// an alert tapped while the app is open: the background worker says which page to show
if (navigator.serviceWorker) navigator.serviceWorker.addEventListener('message', e => { const g = e.data && e.data.go; if (g) warm('message go', g); if (!g) return; try { const h = new URL(g, location.href).hash; if (h && h !== location.hash) { FROMALERT = true; location.hash = h; } } catch (x) {} });
async function ntestScreen() {
  const out = [], reg = await navigator.serviceWorker?.getRegistration?.().catch(() => null);
  let held = 'not supported';
  try { if (reg?.getNotifications) { const l = await reg.getNotifications(); held = l.length ? l.map(n => n.tag || '(no tag)').join(', ') : 'none'; } } catch (e) { held = 'error: ' + e.message; }
  let log = 'none';
  try { const c = await caches.open('msl-seen'); const k = await c.keys(); if (k.length) log = k.map(q => decodeURIComponent(new URL(q.url).pathname.split('/').slice(1, 3).join(' '))).join('<br>'); } catch (e) { log = 'error: ' + e.message; }
  const badge = 'setAppBadge' in navigator ? 'supported' : 'not supported';
  draw(`<header class="top hmh"><div class="hmr"><b>ALERT TEST</b></div></header><main class="body">
    <div class="card"><b>Still in Notification Center</b><div class="mut" style="margin-top:6px">${held}</div></div>
    <div class="card"><b>Closed or tapped</b><div class="mut" style="margin-top:6px">${log}</div></div>
    <div class="card"><b>Icon badge: ${badge}</b><div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap"><button class="btn" id="bdot">Badge, no number</button><button class="btn" id="b3">Badge 3</button><button class="btn" id="bclr">Clear</button></div><div class="mut" id="bres" style="margin-top:8px"></div></div>
    <button class="btn" id="nref" style="margin-top:6px">Check again</button></main>`);
  const say = t => { const e = document.getElementById('bres'); if (e) e.textContent = t; };
  document.getElementById('bdot').onclick = () => navigator.setAppBadge?.().then(() => say('Set, no number: go look at the icon')).catch(e => say('Failed: ' + e.message));
  document.getElementById('b3').onclick = () => navigator.setAppBadge?.(3).then(() => say('Set to 3')).catch(e => say('Failed: ' + e.message));
  document.getElementById('bclr').onclick = () => navigator.clearAppBadge?.().then(() => say('Cleared')).catch(e => say('Failed: ' + e.message));
  document.getElementById('nref').onclick = () => ntestScreen();
}
let HPREV = false; // Previous Events opened (this visit only)
let HRPL = false; // Replay Events opened (this visit only); its own collapsed section after Previous Events (Neil, 2026-12-15, 2026-12-18)
// ---------------- Suggested based on who you follow (Neil, 2026-12-15; board Mockups/Suggested events) ----------------
// The Mac writes /sug/<uid> {at, e: {id: [title, place, start, end, why]}}: tournaments a followed wrestler (his Flo Live & Upcoming) or team
// (Flo's entered teams) is in, not on My Events. Add saves it; Maybe later hides it until the app is next opened; Not now hides it for good
// (kept in the profile as sugno, so every device of the person agrees).
const SUG = { e: {}, at: 0, busy: false, added: '',
  load() { const me = typeof ACC !== 'undefined' && ACC.me && ACC.me(); if (!me || this.busy || Date.now() - this.at < 3e5) return Promise.resolve(false); this.busy = true;
    return ACC.write('GET', `/sug/${me.uid}`).then(r => { const e = { ...((r && r.e) || {}) }; delete e._; const ch = JSON.stringify(e) !== JSON.stringify(this.e); this.e = e; return ch; })
      .catch(() => false).finally(() => { this.busy = false; this.at = Date.now(); }); },
  on(k) { return (Store.get().sugt || {})[k] !== 0; }, // Tournaments (t) and Duals (d), each switched in the ☰ menu, kept in the profile (Neil, 2026-12-24)
  sum() { const t = this.on('t'), d = this.on('d'); return t && d ? 'Tournaments and duals' : t ? 'Tournaments' : d ? 'Duals' : 'Off'; },
  // its own menu, opened from a row like the others (Neil, 2026-12-24: "suggestions should be an expanded menu like all the others")
  menu() { return `<button class="mrow mback" data-act="sugback"><svg class="mgo" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg><span class="mtx"><b>Suggestions</b></span></button>${[['t', 'Tournaments'], ['d', 'Duals']].map(([k, n]) => `<button class="mrow msw${this.on(k) ? ' on' : ''}" role="switch" aria-checked="${this.on(k)}" data-act="sugt" data-k="${k}"><span class="mtx"><b>${n}</b></span><i class="mswi"></i></button>`).join('')}`; },
  later() { try { return JSON.parse(localStorage.getItem('msl_suglt') || '{}'); } catch (e) { return {}; } },
  list() { const st = Store.get(), no = st.sugno || {}, lt = this.later(), now = Date.now();
    return Object.entries(this.e).filter(([id, v]) => Array.isArray(v) && v[0] && !st.events[id] && !no[id] && !lt[id] && this.on(v[5] === 'd' ? 'd' : 't') && new Date(v[3] || v[2]).getTime() + 3 * 36e5 > now)
      .map(([id, v]) => ({ id, title: v[0], place: v[1] || '', start: v[2], end: v[3], why: v[4] || '', dual: v[5] === 'd', nt: v[6] || 0 })).sort((a, b) => new Date(a.start) - new Date(b.start)); },
  btns: id => `<div class="sgb four"><button class="sg1" data-act="sugadd" data-id="${E(id)}">Add</button><button data-act="preview" data-id="${E(id)}">Preview</button><button data-act="suglater" data-id="${E(id)}">Maybe later</button><button data-act="sugno" data-id="${E(id)}">Not now</button></div>`,
  add(id) { const e = this.list().find(x => x.id === id); if (!e) return; const [venue, city] = e.place.split(', ');
    Store.saveEv(id, { title: e.title, start: e.start, end: e.end, venue: venue || '', city: city || '', state: '', setupDone: true, ...(e.nt ? { nt: e.nt } : {}) }); LOG('added suggested event', { event: id, title: e.title, detail: e.why }); this.added = e.title; },
  hide(id, good) { const e = this.e[id]; LOG(good ? 'suggestion not now' : 'suggestion maybe later', { event: id, title: e && e[0] });
    if (good) { const st = Store.get(); st.sugno = { ...(st.sugno || {}), [id]: Date.now() }; Store.set(st); }
    else { const lt = this.later(); lt[id] = Date.now(); try { localStorage.setItem('msl_suglt', JSON.stringify(lt)); } catch (e) {} } },
};
try { localStorage.removeItem('msl_suglt'); } catch (e) {} // Maybe later lasts until the app is next opened

function home() {
  if (!pollId || typeof WIDE === 'undefined' || !WIDE.paneId || WIDE.paneId() !== pollId) stopPolling(); // a dual open inside My Events keeps updating (wide.js)
  if (!(SR.pane && WIDE.on)) SR = { ...SR, q: '', res: null, busy: false, err: '', st: null, pane: false }; // "Add an event" from here starts fresh on the full list, not the last search (Neil, 2026-12-07)
  const evs = Object.entries(Store.get().events).map(([id, e]) => ({ id, ...e }));
  const now = Date.now();
  const grp = { live: [], today: [], soon: [], ended: [], prev: [] }, day = new Date().toDateString();
  // Live only once the event's first bout is on a mat or done (Neil, 2026-12-09: "Not live until first match starts"); until then it stays in Coming up
  for (const e of evs) { const s = new Date(e.start || 0).getTime(), en = new Date(e.end || e.start || 0).getTime() + 3 * 36e5, m = M[e.id], st = m?.info && m.bouts ? evState(m) : null;
    if (now >= s - 2 * 36e5 && now <= en) homeStarted(e.id); // event day: ask the Mac whether a bout has started
    (now > en || st === 'final' || HSTART[e.id]?.over ? grp.ended : st === 'live' || HSTART[e.id]?.v ? grp.live : grp.soon).push(e); }
  // Just ended holds an event for 24 h after its end, then it moves to Previous Events, collapsed (Neil, 2026-12-13)
  const endT = e => new Date(e.end || e.start || 0).getTime(); grp.prev = grp.ended.filter(e => now - endT(e) > 864e5).sort((a, b) => endT(b) - endT(a)); grp.ended = grp.ended.filter(e => !grp.prev.includes(e));
  grp.soon.sort((a, b) => new Date(a.start) - new Date(b.start));
  // today's events that haven't started sit apart from later ones (Neil, 2026-12-11: "Put today's tournament separately from upcoming")
  grp.today = grp.soon.filter(e => new Date(e.start).toDateString() === day); grp.soon = grp.soon.filter(e => !grp.today.includes(e));
  // Every event card is the same compact size: one line each for name, date and place, and who is followed (Neil, 2026-12-07)
  const C = (l, kind) => l.map(e => WIDE.card(e, kind)).join(''); // the same card as iPad, Mac and PC (wide.js), smaller
  let body = '';
  if (!evs.length) body += `<div class="empty"><div style="font-size:16px;font-weight:800;margin:0 0 4px;color:var(--hi)">No events yet</div></div>`;
  SUG.load().then(ch => { if (ch && route()[0] === 'home') render(); });
  if (SUG.added) { body = `<div class="sgok">✓ ${E(SUG.added)} added</div>` + body; SUG.added = ''; }
  INBOX.load().then(ch => { if (ch && route()[0] === 'home') render(); }); // events others sent me (checked at most every 30 s)
  if (INBOX.list.length) body = INBOX.bar() + body;
  if (ALERTS.n) body = `<a class="anew" href="#alerts"><span class="n">${ALERTS.n}</span>new alert${ALERTS.n > 1 ? 's' : ''}<span class="g">View ›</span></a>` + body; // unread alerts (Neil, 2026-12-09)
  // count capsule under the date in the band (Neil, 2026-12-11 concept: "2 TODAY | 3 UPCOMING"); a segment shows only when it has events, and taps to its section
  HOMECNT = [['live', grp.live.length, 'Live'], ['today', grp.today.length, 'Today'], ['soon', grp.soon.length, 'Upcoming']].filter(x => x[1]);
  const wh = typeof WIDE !== 'undefined' && WIDE.home ? WIDE.home(grp) : null; // iPad, Mac, PC: three columns (wide.js)
  if (wh) return shell({ logo: 'home', title: 'My Events', meta: '', body: body.replace(/<div class="empty">[\s\S]*$/, '') + wh });
  WIDE.phRows([...grp.live, ...grp.today, ...grp.soon]);
  if (grp.live.length) body += `<h3 id="sec-live">Live now</h3>` + C(grp.live, 'live');
  if (grp.today.length) body += `<h3 id="sec-today">Today</h3>` + C(grp.today, 'soon');
  // Just ended sits above Coming up (Neil, 2026-12-13)
  if (grp.ended.length) body += `<h3 id="sec-ended">Just ended</h3>` + C(grp.ended, 'ended');
  if (grp.soon.length) body += `<h3 id="sec-soon">Coming up</h3>` + C(grp.soon, 'soon');
  const sug = SUG.list(); if (sug.length) body += `<h3 id="sec-sug">Suggested based on who you follow</h3>` + sug.map(e => WIDE.sug(e)).join('');
  if (grp.prev.length) body += `<h3 id="sec-prev" class="hpv${HPREV ? ' op' : ''}" data-act="hprev"><i class="wgc"></i>Previous Events <span>(${grp.prev.length})</span></h3>` + (HPREV ? C(grp.prev, 'prev') : '');
  if (typeof RPX !== 'undefined' && RPX.allowed()) { const rl = RPX.list(); body += `<h3 id="sec-rpl" class="hpv${HRPL ? ' op' : ''}" data-act="hreplay"><i class="wgc"></i>Replay Events <span>(${rl.length})</span></h3>` + (HRPL ? rl.map(r => WIDE.card({ ...r, title: r.title.replace(/^Replay Event · /, ''), start: new Date().toISOString(), end: new Date().toISOString() }, 'live')).join('') : ''); } // its own section, one card per replay (Neil, 2026-12-18)
  body += `<div class="hbtns"><a class="btn" href="#add">Add an event</a><a class="btn sec" href="#wl" onclick="WL.from='home'">Wrestler lookup</a></div>`; // side by side, half height (Neil, 2026-12-15)
  // Share MatSideLIVE, and People and Quick add for the owner, are in the ☰ menu at the top right (Neil, 2026-12-09)
  const sum = [grp.live.length && `${grp.live.length} live`, grp.soon.length && `${grp.soon.length} coming up`, grp.ended.length && `${grp.ended.length} just ended`].filter(Boolean).join(' · ') || 'none yet';
  const pg = shell({ logo: 'home', title: 'My Events', meta: sum, body });
  return typeof TEAM !== 'undefined' ? TEAM.home(pg) : pg; // DC Wrestling on: the My Events | War Eagles Wrestling bar (team.js); no bar for anyone else
}


// ---------------- Near me (distance to tournaments; location is also sent in the usage rows) ----------------
const NB = { status: 'off', loc: null, run: {} }; // loc: Use my location (usage rows); run: the confirm screen's live check
let wasAllowed = false; try { wasAllowed = localStorage.getItem('msl_loc') === 'on'; if (wasAllowed) NB.status = 'want'; } catch (e) {}
let READY = false; // set once the start-up version check is done, so the iPhone's location prompt never comes just before a reload
// One continuous location request per page (watchPosition): the iPhone asks once, then keeps sending updates.
// Repeated one-off requests made the iPhone ask again every time (Neil, 2026-12-07).
let WATCH = null;
try { const l = JSON.parse(localStorage.getItem('msl_myloc') || 'null'); if (l && l.lat != null) NB.loc = l; } catch (e) {} // last spot from Use my location; rows carry it with its time (located)
function setLoc(p) { NB.loc = { lat: +p.coords.latitude.toFixed(6), lon: +p.coords.longitude.toFixed(6), acc: Math.round(p.coords.accuracy || 0), at: Date.now() }; }
function askLocation(fromTap) {
  if (!fromTap && !READY) return;
  if (!navigator.geolocation) { NB.status = 'unsupported'; return locChanged(); }
  if (WATCH !== null) { if (NB.status === 'denied') { navigator.geolocation.clearWatch(WATCH); WATCH = null; } else return; }
  NB.status = 'asking'; if (fromTap) locChanged();
  let first = true;
  WATCH = navigator.geolocation.watchPosition(p => {
    setLoc(p);
    if (first || NB.status !== 'on') {
      first = false; NB.status = 'on';
      try { localStorage.setItem('msl_loc', 'on'); } catch (e) {}
      logVisit(); locChanged(); // location is for the usage log only; no automatic nearby search (Neil, 2026-12-08)
    }
  }, err => {
    if (err.code === 1) { // the person, or the phone's settings, said no (now or later)
      navigator.geolocation.clearWatch(WATCH); WATCH = null;
      if (NB.status === 'on' || NB.status === 'nofix') return lostLoc();
      NB.status = 'denied'; try { localStorage.removeItem('msl_loc'); } catch (e) {} return locChanged();
    }
    if (NB.status === 'asking') { NB.status = 'nofix'; try { localStorage.setItem('msl_loc', 'on'); } catch (e) {} logVisit(); locChanged(); } // allowed, no fix yet (indoors): let them in; updates keep coming
  }, { enableHighAccuracy: true, timeout: 30000, maximumAge: 60000 });
}
function lostLoc() {
  if (NB.status === 'denied') return;
  NB.status = 'denied'; NB.lost = true; wasAllowed = false;
  try { localStorage.removeItem('msl_loc'); } catch (e) {}
  LOG('turned off location'); stopPolling(); render();
}
setInterval(() => { if (!document.hidden) checkAccess(); }, 2 * 6e4);
try { navigator.permissions?.query({ name: 'geolocation' }).then(ps => { ps.onchange = () => { if (ps.state === 'denied') lostLoc(); else if (ps.state === 'granted' && gateShown && User.get()?.name) askLocation(false); }; }).catch(() => {}); } catch (e) {}
function locChanged() { if (gateShown || needGate()) render(); else redrawAdd(); }

// ---------------- Who is using the app (rows go to the owner's Google Sheet) ----------------
const LOG_URL = 'https://script.google.com/macros/s/AKfycbw571B3YnaYyTzT3E4OwOVo-I-mKSUS6s4YkmSZLjH7PbDFuVN2qAqZzlkxvPYQ3YGHOw/exec'; // the Google Sheet's web-app address (see SHEET-SETUP.md). Empty = rows only go to the browser console.
const User = {
  get() { try { return JSON.parse(localStorage.getItem('msl_user') || 'null'); } catch (e) { return null; } },
  set(u) { try { localStorage.setItem('msl_user', JSON.stringify(u)); } catch (e) {} },
};
let gateShown = false, visitLogged = false, joined = false;
function needGate() { const u = User.get(); if (!u || !u.name) return true; if (['on', 'nofix'].includes(NB.status)) return false; return !(wasAllowed && ['want', 'asking'].includes(NB.status)); } // returning people go straight in while the phone finds them
function device() { try { if (ACC.device?.name) return ACC.device.name; } catch (e) {} const u = navigator.userAgent; return /iPhone/.test(u) ? 'iPhone' : /iPad/.test(u) || (/Macintosh/.test(u) && navigator.maxTouchPoints > 1) ? 'iPad' : /Android/.test(u) ? 'Android' : /Macintosh/.test(u) ? 'Mac' : /Windows/.test(u) ? 'Windows' : 'Other'; }
// device details on every usage row, for troubleshooting (Neil, 2026-12-15: "this will be important for troubleshooting problems")
function devInfo() { const u = navigator.userAgent, os = (u.match(/OS (\d+[_.]\d+)/) || u.match(/Android [\d.]+/) || u.match(/Windows NT [\d.]+/) || u.match(/Mac OS X [\d_]+/) || [''])[0].replace(/_/g, '.');
  let inst = false; try { inst = !!(navigator.standalone || matchMedia('(display-mode: standalone)').matches); } catch (e) {}
  return { v: BOOTLOG.v, br: (() => { try { return ACC.device?.dk || ''; } catch (e) { return ''; } })(), os, scr: `${screen.width}x${screen.height}`, win: `${innerWidth}x${innerHeight}`, app: inst ? 'installed' : 'browser', wide: document.documentElement.classList.contains('wide') ? 1 : 0 }; }
let logQ = []; try { logQ = JSON.parse(localStorage.getItem('msl_logq') || '[]'); } catch (e) {}
const saveQ = () => { try { localStorage.setItem('msl_logq', JSON.stringify(logQ.slice(-300))); } catch (e) {} };
function LOG(action, x = {}) {
  const u = User.get(); if (!u || !u.name) return;
  const r = route(), ev = x.event || ((r[0] === 'e' || r[0] === 'add') && r[1]) || '';
  const title = x.title || (ev && (Store.ev(ev)?.title || M[ev]?.info?.title)) || '';
  logQ.push({ time: new Date().toISOString(), name: u.name, phone: u.id, action, event: ev, title, detail: x.detail || '', screen: location.hash.slice(1) || 'home',
    lat: NB.loc?.lat ?? '', lon: NB.loc?.lon ?? '', accuracy: NB.loc?.acc ?? '', located: NB.loc ? new Date(NB.loc.at).toISOString() : '', device: device(), ...devInfo(),
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || '' });
  saveQ(); flushLog();
}
let flushing = false;
async function flushLog() {
  if (flushing || !logQ.length) return;
  if (ACC.on) { if (!ACC.me()) return; flushing = true; const batch = logQ.slice(0, 40); try { await ACC.log(batch); logQ = logQ.slice(batch.length); saveQ(); } catch (e) { flushing = false; return; } flushing = false; if (logQ.length) flushLog(); return; } // rows go to MatSideLIVE (/log), not the Sheet
  if (!LOG_URL) { logQ.forEach(r => console.log('[MatSideLIVE log]', JSON.stringify(r))); logQ = []; return saveQ(); }
  flushing = true; const batch = logQ.slice(0, 40);
  try { await fetch(LOG_URL, { method: 'POST', mode: 'no-cors', body: JSON.stringify(batch), keepalive: true }); logQ = logQ.slice(batch.length); saveQ(); } catch (e) { flushing = false; return; } // no signal: rows wait on the phone
  flushing = false; if (logQ.length) flushLog();
}
// The owner can turn a person off: "off" in the Access column of the Sheet's People tab (by phone, or by name for every phone with that name).
let BLOCKED = false; try { BLOCKED = localStorage.getItem('msl_off') === '1'; } catch (e) {}
function accIn() { const m = ACC.me(); if (!m) return; const u = User.get(); if (!u || u.id !== m.uid || u.name !== m.name) { if (!u || u.id !== m.uid) joined = true; User.set({ name: m.name, id: m.uid, since: u?.since || new Date().toISOString() }); } logVisit(); }
async function checkAccess() {
  const u = User.get(); if (ACC.on || !LOG_URL || !u?.id) return; // access on: People on Neil's phone replaces the Sheet's off column
  try {
    const d = await (await fetch(`${LOG_URL}?phone=${encodeURIComponent(u.id)}`, { cache: 'no-store' })).json();
    const was = BLOCKED; BLOCKED = !!d.blocked;
    try { localStorage.setItem('msl_off', BLOCKED ? '1' : ''); } catch (e) {}
    if (was !== BLOCKED) { if (BLOCKED) { LOG('turned off by owner'); stopPolling(); } render(); }
  } catch (e) {} // no signal or Sheet busy: keep the last answer
}
function blockedScreen() {
  return shell({ logo: 'lg', title: 'Turned off', meta: 'MatSideLIVE', body: `<div class="nb" style="margin-top:6px"><div class="k">⛔ MatSideLIVE is turned off</div><div class="mut" style="margin-top:8px;line-height:1.5">MatSideLIVE has been turned off for this phone. If you think that’s a mistake, ask the person who shared it with you.</div></div>` });
}
function logVisit() { if (visitLogged || !User.get()?.name) return; visitLogged = true; LOG(joined ? 'joined' : 'opened app'); }
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { window._hid = Date.now(); return; }
  flushLog();
  if (window._hid && Date.now() - window._hid > 10 * 6e4 && User.get()?.name && !gateShown) { visitLogged = false; logVisit(); } // back after 10+ minutes: new visit row (the location watch is still running)
  checkAccess();
});

function gateScreen() {
  const u = User.get() || {}, st = NB.status;
  if (u.name && st === 'want') setTimeout(() => askLocation(false), 0);
  const msg = {
    asking: 'Waiting for your phone to share its location…',
    want: 'Checking your location…',
    denied: NB.lost ? 'Location was turned off, so MatSideLIVE has stopped. To turn it back on in Safari: tap ᴀA in the address bar › Website Settings › Location › Allow. Then tap the button below.' : 'Location is blocked for this site, so MatSideLIVE can’t open. To allow it in Safari: tap ᴀA in the address bar › Website Settings › Location › Allow. Then tap the button again.',
    unsupported: 'This browser can’t share a location. Open MatSideLIVE in Safari or Chrome on your phone.',
  }[st] || '';
  const first = (u.name || '').split(' ')[0];
  const body = `<div class="nb" style="margin-top:6px"><div class="k">${NB.lost ? '📍 Location is off' : u.name ? `👋 Welcome back, ${E(first)}` : '👋 Welcome to MatSideLIVE'}</div>
    <div class="mut" style="margin-top:6px;line-height:1.5">MatSideLIVE is a private app intended for friends and family. The application requires location services, which are only used while the app is open on your screen, never in the background.</div>
    ${u.name ? '' : `<form data-act="gate" style="margin-top:14px"><input id="gname" class="inp" placeholder="Your first and last name" autocomplete="name" autocapitalize="words" enterkeyhint="go"></form>`}
    <div id="gerr" class="mut" style="margin-top:6px;color:#fcd34d">${E(msg)}</div>
    <button class="btn" data-act="gatego"${st === 'asking' ? ' disabled' : ''}>Allow location and continue</button></div>`;
  return shell({ logo: 'lg', title: NB.lost ? 'Location is off' : u.name ? 'Welcome back' : 'Welcome', body });
}
function gateGo() {
  const u0 = User.get();
  if (u0?.name) { if (NB.lost) { NB.lost = false; NB.status = 'denied'; } return askLocation(true); } // already joined: the name is set for good
  const name = (document.getElementById('gname')?.value || '').trim().replace(/\s+/g, ' ');
  if (name.length < 3 || !/\s/.test(name)) { document.getElementById('gerr').textContent = 'Enter your first and last name.'; return; }
  const u = User.get();
  if (!u) joined = true;
  User.set({ name, id: u?.id || (crypto.randomUUID ? crypto.randomUUID().slice(0, 8) : Math.random().toString(36).slice(2, 10)), since: u?.since || new Date().toISOString() });
  setTimeout(checkAccess, 4000); // a new phone: its People row exists once the first rows land
  if (['on', 'nofix'].includes(NB.status)) { logVisit(); return render(); }
  if (NB.lost) { NB.lost = false; NB.status = 'denied'; }
  askLocation(true);
}
function redrawAdd() { const r = route(); if (r[0] === 'add' && !r[1] && !SR.res && !SR.busy && document.activeElement?.id !== 'q') { const y = scY(); draw(addScreen()); scTo(y); } }

// Duals and tri/quad meets by name (the fallback when the Mac's live-data check doesn't answer)
const isDual = e => /\s@|@\s|\bvs?\.?\s|\bduals?\b|\btri[- ]?(match|meet|dual)|\btriangular\b|\bquad|\bquint|\bpentagonal\b|\bhex\b/i.test(e.title)
  || /\btri\b(?![- ]?(county|state|cit|valley|river|lake|area|conference|district|metro|region))/i.test(e.title) // "Franklin Co. Tri", "Tri at Banks", not "Tri County"
  || /[^/]+\/[^/]+\/[^/]+/.test(e.title) // three or more teams by slash: "Cardinal/Davis County/Moravia/Pekin"
  || (/\//.test(e.title) && !/\b(invitational|invite|tournament|tourney|classic|championships?|champs|open|scramble|showcase|festival|nationals?|state|regionals?|conference|series|cup|clash|slam|brawl|battle|rumble|bash|war)\b/i.test(e.title)); // "S Davidson/N Stokes", but not "HLV/Tri-County Wrestling Invitational"
// Only events that will have live data on Flo (Neil, 2026-12-13: "do not show events that will not provide live data"). The Mac checks
// each result (tools/matside_check.py): brackets posted (b individual, d team = a dual tournament) → shown; started or over with no
// brackets (x: results only, cancelled) → not; not started and no brackets yet (Flo shows them only once posted) → shown when the name
// isn't a dual's, tri's or quad's and 3 or more teams are entered (duals have 1-2) or Flo lists none yet. No answer → name test.
// Two-team duals ("Davie @ Hough", "Davie vs. Watauga") are shown: the Mac gives them a lineup preview and Flo's results (dmeet.js;
// Neil, 2026-12-18: "keep its own tab bar, build it"). Tri and quad meets, double duals and dual tournaments' names stay out.
const twoTeam = (e, n) => { const t = String(e.title || ''), p = t.split(/\s+(?:@|vs\.?|v\.|at)\s+/i);
  if (p.length !== 2 || !p.every(x => x.trim()) || /[\/&,+]|\band\b|\btri\b|\bquad|\bdouble\b|\bduals\b|\btournament|\binvitational/i.test(t)) return false;
  // the word "at" alone doesn't make a dual when the title starts with a year, reads "at the …", or more than 5 teams are entered ("2027 Rumble at the Crossroads", 50 teams; 2026-12-31)
  return /\s(?:@|vs\.?|v\.)\s/i.test(t) || !(/^\s*(?:19|20)\d\d\b/.test(t) || /^the\b/i.test(p[1].trim()) || n > 5); };
function liveOk(e) {
  const v = SR.live && SR.live[e.id];
  if (twoTeam(e, v && v[1]) && FLO.SRC === 'mac' && (!v || v[0] !== 'b' && v[0] !== 'd')) return !v || v[0] === 'u' || v[0] === 'x' || v[1] === 2 || v[1] < 0;
  if (!v || v[0] === 'u') return !isDual(e);
  if (v[0] === 'b' || v[0] === 'd') return true;
  if (v[0] === 'x') return false;
  return !isDual(e) && (v[1] >= 3 || v[1] < 0);
}
async function liveCheck(ids) { // {id: [kind, n]} from the Mac, or null after 12 s
  const me = typeof ACC !== 'undefined' && ACC.me && ACC.me(); if (!me || FLO.SRC !== 'mac' || !ids.length) return null;
  try {
    const w = await ACC.write('PUT', `/chk/${me.uid}`, { ids: ids.slice(0, 120).join(','), at: { '.sv': 'timestamp' } });
    const at = w && typeof w.at === 'number' ? w.at : await ACC.write('GET', `/chk/${me.uid}/at`);
    for (const t0 = Date.now(); Date.now() - t0 < 12e3;) {
      await new Promise(r => setTimeout(r, 600));
      const r = await ACC.write('GET', `/chkr/${me.uid}`).catch(() => null);
      if (r && r.at === at) return r.r || {};
    }
  } catch (e) {}
  return null;
}
// 1 · Add an event
let SHARED = null; // follows from a shared link, applied only if the person taps Open
let SR = { q: '', res: null, busy: false, when: 'all', st: null, err: '', live: null };
// Add an event is search only: a name search or a pasted Flo link. The automatic nearby list (Flo's whole schedule for up to
// 14 days, then every event's place, weights and live state) was taken off (Neil, 2026-12-08: "just kind of distracting and
// creates a load on the app"). loadNear()/nearSection() were removed 2026-12-22 (dead code pass).
const QX = `<button type="button" class="qclr" data-act="qclr" aria-label="Clear"><svg viewBox="0 0 20 20" width="20" height="20"><circle cx="10" cy="10" r="9" fill="#475569"/><path d="M6.8 6.8l6.4 6.4M13.2 6.8l-6.4 6.4" stroke="#0b1020" stroke-width="2" stroke-linecap="round"/></svg></button>`; // our own clear button in every search box (Neil, 2026-12-15: the browser's ✕ differs by device)
// State: a list that drops down from the chip (Neil, 2026-12-29: "clicking on state doesnt dropdown"; each tap used to step to the next state)
const stChip = () => (SR.sts || []).length > 1 ? `<button class="fc${SR.st ? ' on' : ''}" data-act="state" aria-haspopup="true">${SR.st || 'State'} ▾</button>` : '';
function stDrop(chip) {
  const r = chip.getBoundingClientRect(), W = 132, dn = innerHeight - r.bottom - 18, up = dn < 180 && r.top - 18 > dn;
  const row = (v, l) => `<button class="stopt${(SR.st || '') === v ? ' on' : ''}" data-act="stset" data-v="${v}">${l}</button>`;
  return `<div class="sheetbg stbg" data-act="closesheet"><div class="stdrop" data-stop="1" style="left:${Math.max(8, Math.min(r.left, innerWidth - W - 8))}px;width:${W}px;max-height:${Math.min(420, up ? r.top - 18 : dn)}px;${up ? `bottom:${innerHeight - r.top + 6}px` : `top:${r.bottom + 6}px`}">${row('', 'All states')}${SR.sts.map(x => row(x, x)).join('')}</div></div>`;
}
function addScreen(pane) { // pane: only the results, for the Add an event box on big-screen My Events (Neil, 2026-12-29: "can we not search / add event from the home page pane for wide screens?")
  const res = SR.res;
  let list = '';
  if (SR.busy) list = `<div class="load">${SR.mode ? E(SR.step || 'Finding events live now…') : 'Searching FloWrestling…'}</div>`;
  else if (res && (SR.mode === 'live' || SR.mode === 'local')) list = liveNowList(res);
  else if (res) {
    const now = Date.now(), wk = now + 7 * 864e5;
    // Only live and upcoming tournaments (Neil, 2026-12-08: "It does not need to return events from the past because it is only for
    // live in person or upcoming events that are tournament based"). Kept: not yet ended, or on today's date (Flo often gives no end
    // time). Duals and tri/quad meets by name are left out, the same test flo.js uses (multi-mat tournaments only).
    const today = new Date().toDateString();
    const isPast = e => new Date(e.end) < now && new Date(e.start).toDateString() !== today, cur = res.filter(e => liveOk(e)); // finished events too, listed after the upcoming ones (Neil, 2026-12-18: "Always sort upcoming first")
    const hidden = res.length - cur.length;
    let r = cur.filter(e => SR.when === 'all' || (!isPast(e) && new Date(e.start) <= wk));
    // Match score against each way the search was run (as typed, spelled out, the town of an address); a word counts when an event's
    // name or place has a word starting with it, so part of a word works ("combat chri"). Every word matched = a full match.
    const terms = (SR.plan?.terms || [SR.q.toLowerCase()]).map(t => ({ phrase: t.trim(), words: t.split(/\s+/).map(w => w.replace(/[^a-z0-9]/g, '')).filter(Boolean) }));
    const score = e => { const t = (e.title + ' ' + e.place).toLowerCase(); let b = 0, full = false;
      for (const x of terms) { const ww = x.words.filter(w => !/^(19|20)\d\d$/.test(w)), hit = ww.filter(w => new RegExp('\\b' + w).test(t)).length + x.words.filter(w => /^(19|20)\d\d$/.test(w) && t.includes(w)).length * 5; b = Math.max(b, (t.includes(x.phrase) ? 100 : 0) + hit * 10); if (ww.length && ww.every(w => new RegExp('\\b' + w).test(t))) full = true; }
      return { s: b + (e.atAddr ? 1000 : 0), full }; };
    r.forEach(e => { const o = score(e); e._s = o.s; e._full = o.full; });
    if (r.some(e => e._full)) r = r.filter(e => e._full || e.atAddr); // keep only events that match every word, when there are any
    if (r.some(e => e.atAddr)) r = r.filter(e => e.atAddr); // an address: only events at that address, when there are any
    SR.sts = [...new Set([...r.map(e => (e.place.match(/,\s*([A-Z]{2})\b/) || [])[1]), SR.st].filter(Boolean))].sort(); // the states of what is listed, past events too (2026-12-29)
    if (SR.st) r = r.filter(e => e.place.match(new RegExp(',\\s*' + SR.st + '\\b')));
    // Live first (started and not over, or started today), then best match, then soonest (Neil, 2026-12-08: "live events showing first")
    const isLive = e => { const s = new Date(e.start), en = new Date(e.end); return now >= s && (now <= en || s.toDateString() === today); };
    const pa = r.filter(isPast).sort((a, b) => b._s - a._s || new Date(b.start) - new Date(a.start)).slice(0, 20); r = r.filter(e => !isPast(e));
    r.sort((a, b) => isLive(b) - isLive(a) || b._s - a._s || new Date(a.start) - new Date(b.start));
    const pill = e => { const s = new Date(e.start); return isLive(e) ? (s.toDateString() === today ? '<span class="pill live"><span class="rdot"></span>Today</span>' : '<span class="pill live"><span class="rdot"></span>Under way</span>') : s.toDateString() === today ? '<span class="pill">Today</span>' : isPast(e) ? '<span class="pill pst">Final</span>' : '<span class="pill">Upcoming</span>'; };
    const row = e => `<a class="hr" href="#add/${e.id}"><span class="o"><b style="font-size:14px;color:var(--hi)">${E(e.title)}</b><small>${twoTeam(e) && FLO.SRC === 'mac' ? 'Dual · ' : ''}${E(fmtDate(e.start, undefined, { month: 'short', day: 'numeric', year: 'numeric' }))} · ${E(e.place)}${e.atAddr && e.addr ? ' · ' + E(e.addr) : ''}</small></span><span class="r">${pill(e)}</span></a>`;
    const rowP = !pane ? row : e => { const lv = isLive(e), have = Store.get().events[e.id]; // compact rows, like the NEAR list (Neil, 2026-12-29, on full-width Add and Preview bars: "this changed for the worse")
      return `<div class="evrw"><a href="#add/${E(e.id)}"><b>${E(e.title)}</b><s>${twoTeam(e) && FLO.SRC === 'mac' ? 'Dual · ' : ''}${E(e.place)}${e.atAddr && e.addr ? ' · ' + E(e.addr) : ''}</s></a><em${lv ? ' class="lv"' : ''}>${lv ? '<span class="rdot"></span>LIVE' : E(fmtDate(e.start, undefined, isPast(e) ? { month: 'short', day: 'numeric', year: 'numeric' } : { month: 'short', day: 'numeric' }))}</em><span class="evb">${have ? `<a class="one" href="#e/${E(e.id)}/event">Open</a>` : `<button class="sg1" data-act="nearadd" data-id="${E(e.id)}">Add</button><button data-act="preview" data-id="${E(e.id)}">Preview</button>`}</span></div>`; };
    list = `<div class="fchips" style="margin-top:12px"><button class="fc${SR.when === 'all' ? ' on' : ''}" data-act="when" data-v="all">All upcoming</button><button class="fc${SR.when === 'week' ? ' on' : ''}" data-act="when" data-v="week">This week</button>${stChip()}</div>
      ${r.length || !pa.length ? `<h3>${r.length} tournament${r.length === 1 ? '' : 's'} · live first, then soonest</h3>` : ''}` + r.slice(0, 60).map(rowP).join('') +
      (r.length || pa.length ? '' : `<div class="mut" style="margin-top:8px">No tournament on Flo matches that.</div>`) + (pa.length ? `<h3${r.length ? ' style="margin-top:18px"' : ''}>Past events · ${pa.length}</h3>` + pa.map(rowP).join('') : '');
  }
  if (pane) return SR.err ? `<div class="err">${E(SR.err)}</div>` : list;
  const body = `<div class="adtop"><form data-act="search" class="qf${SR.q ? ' has' : ''}"><input id="q" class="inp" type="search" enterkeyhint="search" placeholder="🔍 Event name, Flo link or event ID" value="${E(SR.q)}" autocomplete="off">${QX}<button type="button" class="qgo" data-act="qgo" aria-label="Search"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button></form>
    ${(res || SR.busy) && SR.mode !== 'local' ? `<button class="bk" style="margin-top:10px" data-act="clearsearch">‹ Clear search</button>` : `${`<div class="zor"><span>OR</span></div><form class="zrow" data-act="zip"><input id="zip" class="inp" inputmode="numeric" pattern="[0-9]*" maxlength="5" enterkeyhint="search" autocomplete="off" placeholder="ZIP code" value="${E(localStorage.getItem('msl_zip') || '')}"><button class="btn" type="button" data-act="zipgo">Search</button>${'geolocation' in navigator ? `<button class="zloc" type="button" data-act="zipme"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2" fill="currentColor"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg><span class="zlu">Use my</span><span class="zlm">My</span> location</button>` : ''}</form>${SR.err ? `<div class="mut" style="margin-top:6px;color:#fb923c">${E(SR.err)}</div>` : ''}`}`}
    ${SR.mode === 'local' && SR.head && !SR.busy ? `<div class="adsum">${E(SR.head)}</div>` : ''}</div>${list}`; // one box for both (Neil, 2026-12-08); doSearch opens a link or ID directly
  return shell({ title: 'Add an event', back: ['home', 'My Events'], body });
}
// What someone types, turned into Flo searches (Neil, 2026-12-08: "Location, address, flow number, tournament name, and part or
// whole should all return reasonable results"). Flo matches names, partial words, towns and venues, so an address is cut down to its
// town ("235 Rinehardt Road, Mooresville NC 28115" -> "Mooresville NC") and the street and zip are checked against each upcoming
// event's own address. Short forms are also searched spelled out ("Tri County MS" -> "Tri County Middle School").
const STREET = /\b(road|rd|street|st|avenue|ave|boulevard|blvd|drive|dr|lane|ln|way|highway|hwy|parkway|pkwy|court|ct|circle|cir|place|pl|trail|trl|pike|route|rte)\b\.?/i;
const ABBR = [[/\bms\b/gi, 'middle school'], [/\bhs\b/gi, 'high school'], [/\bchamps?\b/gi, 'championship'], [/\binv\b\.?/gi, 'invitational'], [/\bint'?l\b/gi, 'international'], [/\bst\.?\s+(?=[a-z])/gi, 'saint '], [/\bmt\.?\s+/gi, 'mount ']];
const STATES = { alabama: 'AL', alaska: 'AK', arizona: 'AZ', arkansas: 'AR', california: 'CA', colorado: 'CO', connecticut: 'CT', delaware: 'DE', florida: 'FL', georgia: 'GA', hawaii: 'HI', idaho: 'ID', illinois: 'IL', indiana: 'IN', iowa: 'IA', kansas: 'KS', kentucky: 'KY', louisiana: 'LA', maine: 'ME', maryland: 'MD', massachusetts: 'MA', michigan: 'MI', minnesota: 'MN', mississippi: 'MS', missouri: 'MO', montana: 'MT', nebraska: 'NE', nevada: 'NV', 'new hampshire': 'NH', 'new jersey': 'NJ', 'new mexico': 'NM', 'new york': 'NY', 'north carolina': 'NC', 'north dakota': 'ND', ohio: 'OH', oklahoma: 'OK', oregon: 'OR', pennsylvania: 'PA', 'rhode island': 'RI', 'south carolina': 'SC', 'south dakota': 'SD', tennessee: 'TN', texas: 'TX', utah: 'UT', vermont: 'VT', virginia: 'VA', washington: 'WA', 'west virginia': 'WV', wisconsin: 'WI', wyoming: 'WY' };
function searchPlan(q) {
  const raw = q.trim().replace(/\s+/g, ' '), zip = (raw.match(/\b\d{5}(?:-\d{4})?\b/) || [])[0] || '';
  let text = raw.replace(/\b\d{5}(?:-\d{4})?\b/, '').trim(), street = '';
  // An address: a house number, up to four words, then a street word ("235 Rinehardt Road"). Not a year ("2026 Combat ...") and not
  // "St." in a name ("St. Pius Invitational").
  const ADDR = new RegExp('\\b(?!(19|20)\\d\\d\\b)\\d+[a-z]?\\s+([a-z0-9.\'-]+\\s+){0,4}?' + STREET.source, 'i');
  const addrLike = ADDR.test(text);
  if (addrLike) {
    const parts = text.split(',').map(x => x.trim()).filter(Boolean);
    if (parts.length > 1) { const st = parts.filter(x => ADDR.test(x)); street = st.join(' '); text = parts.filter(x => !st.includes(x)).join(' '); }
    else { const m = text.match(ADDR); street = m[0]; text = (text.slice(0, m.index) + ' ' + text.slice(m.index + m[0].length)).trim(); }
  }
  text = text.replace(/[,]+/g, ' ').replace(/\s+/g, ' ').trim();
  const qs = text ? [text] : [];
  const noYr = text.replace(/\b(19|20)\d\d\b/g, ' ').replace(/\s+/g, ' ').trim(); if (noYr && noYr !== text) qs.push(noYr); // a year never narrows: every year of that tournament comes back, the year typed first (Neil, 2026-12-18: "Anything that said combat Christmas classic should've been returned")
  if (text) { let x = text; ABBR.forEach(([re, to]) => { x = x.replace(re, to); }); if (x.toLowerCase() !== text.toLowerCase()) qs.push(x); }
  // A state by name is also searched by its code, the way Flo writes places ("North Carolina" -> "NC")
  if (text) { const lo = text.toLowerCase(), k = Object.keys(STATES).sort((a, b) => b.length - a.length).find(n => new RegExp('\\b' + n + '\\b').test(lo)); if (k) qs.push(lo.replace(k, STATES[k]).replace(/\s+/g, ' ').trim()); }
  const streetWords = street.toLowerCase().replace(/^\d+[a-z]?\s+/, '').replace(STREET, '').replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(w => w.length > 2);
  return { qs, terms: qs.map(x => x.toLowerCase()), street: streetWords, zip };
}
const srDraw = () => { const r = route(); if (r[0] === 'home' && SR.pane) WIDE.evShow(); else if (r[0] === 'add' && !r[1]) draw(addScreen()); };
async function doSearch(q) {
  const pid = /^\s*\d{5}(-\d{4})?\s*$/.test(q) ? null : FLO.parseId(q); if (pid) return (typeof WIDE !== 'undefined' && WIDE.cf && WIDE.cf(pid)) || go('add/' + pid); // five digits is a zip code; Flo event numbers run 7-8 digits
  SR = { ...SR, q, busy: true, err: '', st: null, need: '', live: null, mode: '', pane: route()[0] === 'home' }; srDraw();
  const plan = searchPlan(q); let res = null, err = '';
  if (!plan.qs.length) err = plan.zip ? 'Flo can’t search by zip code. Type the town instead, or the town with the address.' : 'Add the town to the address, for example “235 Rinehardt Rd, Mooresville”.';
  else try {
    const lists = await Promise.all(plan.qs.map(x => FLO.search(x).catch(() => null)));
    if (lists.every(l => l === null)) throw new Error('no reach');
    const seen = new Set(); res = lists.flat().filter(e => e && !seen.has(e.id) && seen.add(e.id));
    const now = Date.now(), day0 = new Date(); day0.setHours(0, 0, 0, 0);
    const up = res.filter(e => new Date(e.end) >= day0);
    // Still nothing upcoming from a long search: try its two longest words, so one wrong word doesn't hide the event
    const w = plan.qs[0].split(' ').filter(x => x.length > 2);
    const fullHit = e => w.filter(x => !/^(19|20)\d\d$/.test(x)).every(x => new RegExp('\\b' + x.toLowerCase().replace(/[^a-z0-9]/g, '')).test((e.title + ' ' + e.place).toLowerCase())); // past events count too since they're listed (2026-12-18)
    if (!res.some(fullHit) && w.length > 2) { const two = [...w].sort((a, b) => b.length - a.length).slice(0, 2).join(' '); const more = await FLO.search(two).catch(() => []); more.forEach(e => { if (!seen.has(e.id)) { seen.add(e.id); res.push(e); } }); plan.terms.push(two.toLowerCase()); }
    // An address: read the upcoming events' own addresses (at most 30) and mark the ones on that street or zip
    // (not through the Mac: each read would have the Mac start reading that event; the town search alone is used)
    if ((plan.street.length || plan.zip) && FLO.SRC !== 'mac') {
      const cand = res.filter(e => new Date(e.end) >= day0).slice(0, 30);
      await FLO.pool(cand, 6, async e => { const d = await FLO.event(e.id); const a = (d.line1 + ' ' + d.venue).toLowerCase(); e.addr = d.line1; e.atAddr = (!plan.street.length || plan.street.every(x => a.includes(x))) && (!plan.zip || d.zip.slice(0, 5) === plan.zip.slice(0, 5)); });
    }
  } catch (e) { err = 'Search did not reach FloWrestling. Check the connection and try again.'; }
  // One listing per tournament (Neil, 2026-12-08: "Don't show duplicates, it's confusing"): Flo makes a separate listing for each team
  // that puts a tournament on its season schedule (Battle of the Braids, Jan 9, 2027, Carlisle: three). Same name, day and place ->
  // keep the oldest (the lowest number, normally the host's own).
  if (res && SR.q === q) { const day0 = new Date(); day0.setHours(0, 0, 0, 0); const up = res.filter(e => new Date(e.end) >= day0); SR.live = await liveCheck([...up, ...res.filter(e => !up.includes(e)).sort((a, b) => new Date(b.start) - new Date(a.start))].map(e => e.id)); }
  if (res) { const k = e => [String(e.title).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(), String(e.start).slice(0, 10), String(e.place).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()].join('|');
    const best = {}; for (const e of res) { const x = k(e); if (!best[x] || liveOk(e) > liveOk(best[x]) || (liveOk(e) === liveOk(best[x]) && +e.id < +best[x].id)) best[x] = e; } res = res.filter(e => best[k(e)] === e); }
  if (SR.q !== q || !SR.busy) return; // left the screen or searched again meanwhile
  SR.res = res; SR.err = err; SR.plan = plan; SR.busy = false; srDraw();
}

// Live now and Search local events (Neil, 2026-12-14: "a search button that says live now on the add event page … try the app before an
// event they are at"; "could be 'search local events' that prompts location services to be turned on"). Both read the Mac's event index
// (tools/event_index.py: NC, SC, VA, TN, GA and every event anyone searched for) from /evx/<date>: {id: [title, place, start, end, kind, n, lat, lon]}.
// The phone's position stays on the phone (distance worked out here, never sent).
const LOCAL_MI = 150, LOCAL_DAYS = 14;
const ymdOf = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
async function evxDays(from, n) { // every indexed event on those days, once each
  const out = {}; const days = [...Array(n).keys()].map(k => ymdOf(from + k * 864e5));
  const got = await Promise.all(days.map(d => ACC.write('GET', `/evx/${d}`).catch(() => null)));
  if (got.every(g => g == null)) return null;
  for (const g of got) for (const [id, r] of Object.entries(g || {})) if (Array.isArray(r) && !out[id])
    out[id] = { id, title: r[0], place: r[1], start: r[2], end: r[3] || r[2], k: r[4], n: r[5], g: r[6] != null ? [r[6], r[7]] : null };
  return Object.values(out);
}
const ixMiles = (a, b) => { const R = 3958.8, r = x => x * Math.PI / 180, dl = r(b[0] - a[0]), dn = r(b[1] - a[1]);
  const h = Math.sin(dl / 2) ** 2 + Math.cos(r(a[0])) * Math.cos(r(b[0])) * Math.sin(dn / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
const hasLive = e => e.k === 'b' || e.k === 'd';
const idxOk = e => hasLive(e) || (e.k === 'x' ? false : e.k === '0' ? !isDual(e) && (e.n >= 3 || e.n < 0) : !isDual(e)); // liveOk's test on the index's answer
const ixStarted = e => new Date(e.start) <= Date.now() && Date.now() - new Date(e.start) < 60 * 36e5 && (new Date(e.end) >= Date.now() || new Date(e.start).toDateString() === new Date().toDateString()); // started in the last 60 h: Flo gives some one-day events an end a month out (Battle at York Girls, Dec 12 → Jan 13)
function zipGo() { // Search under the ZIP box (iPhone's number pad has no return key) or Enter
  const z = (document.getElementById('zip')?.value || '').replace(/\D/g, ''); document.activeElement?.blur();
  if (z.length !== 5) { SR.err = 'Enter a 5-digit ZIP code.'; return draw(addScreen()); }
  localStorage.setItem('msl_zip', z); LOG('searched', { detail: 'Local events ' + z }); return doLiveNow(z);
}
function locSheet() { // location refused before: the phone won't ask again, so show the way back (Neil, 2026-12-15)
  const ua = navigator.userAgent, and = /Android/i.test(ua), ipad = /iPad/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1), ios = ipad || /iPhone|iPod/i.test(ua), mac = !ios && /Macintosh/.test(ua);
  const dev = and ? 'Your phone' : ipad ? 'Your iPad' : ios ? 'Your iPhone' : mac ? 'Your Mac' : 'Your browser';
  const st = and ? ['Open the <b>Settings</b> app', 'Tap <b>Apps</b>, then <b>Chrome</b>', 'Tap <b>Permissions</b>, then <b>Location</b>', 'Choose <b>Allow only while using the app</b>', 'In Chrome: <b>⋮ › Settings › Site settings › Location</b>, tap <b>matsidelive.github.io</b>, choose <b>Allow</b>']
    : ios ? ['Open the <b>Settings</b> app', 'Tap <b>Privacy &amp; Security</b>', 'Tap <b>Location Services</b> and make sure it is on', 'Scroll down, tap <b>Safari Websites</b>', 'Choose <b>While Using the App</b>']
    : mac ? ['Open <b>System Settings</b>', 'Click <b>Privacy &amp; Security</b>, then <b>Location Services</b>', 'Turn it on for <b>Safari</b> (or your browser)']
    : ['Open the browser menu, then <b>Settings</b>', '<b>Privacy and security › Site settings › Location</b>', 'Find <b>matsidelive.github.io</b>, choose <b>Allow</b>'];
  return `<div class="sheetbg" data-act="closesheet"><div class="sheet" data-stop="1"><div class="grab"></div><h2>Location is off for MatSideLIVE</h2>
    <div class="locwhy">Location was turned down for MatSideLIVE earlier. ${dev} won’t ask again until it’s turned back on in Settings.</div>
    <ol class="locst">${st.map(x => `<li>${x}</li>`).join('')}<li>Come back here and tap <b>Use my location</b></li></ol>
    <button class="btn" data-act="closesheet">OK</button></div></div>`;
}
function zipMe() { // "Use my location" (Neil, 2026-12-15): the phone asks once; the position only sorts the list, it isn't saved or sent
  SR.err = ''; SR.step = 'Finding your location…'; SR.busy = true; draw(addScreen());
  navigator.geolocation.getCurrentPosition(p => { setLoc(p); try { localStorage.setItem('msl_myloc', JSON.stringify(NB.loc)); } catch (e) {} LOG('searched', { detail: 'Local events · my location' }); doLiveNow('me', [p.coords.latitude, p.coords.longitude]); }, // kept: this and later activity rows carry the spot (Neil, 2026-12-15: "Why are we not recording location data if the user has accepted")
    e => { SR.busy = false; SR.zipOn = true; SR.err = e.code === 1 ? '' : 'Couldn’t find your location. Enter a ZIP code instead.'; if (route()[0] === 'add' && !route()[1]) draw(addScreen()); if (e.code === 1) { LOG('location refused', { detail: 'settings shown' }); openSheet(locSheet()); } },
    { enableHighAccuracy: true, timeout: 20000, maximumAge: 6e4 });
}
async function zipPos(z) { // [lat, lon] of a ZIP from the Mac (Apple's geocoder), kept on the phone; 0 = not found, null = no answer
  let c = {}; try { c = JSON.parse(localStorage.getItem('msl_zipg') || '{}'); } catch (e) {}
  if (c[z]) return c[z];
  const me = typeof ACC !== 'undefined' && ACC.me && ACC.me(); if (!me) return null;
  try {
    const w = await ACC.write('PUT', `/chk/${me.uid}`, { ids: '', z, at: { '.sv': 'timestamp' } });
    const at = w && typeof w.at === 'number' ? w.at : await ACC.write('GET', `/chk/${me.uid}/at`);
    for (const t0 = Date.now(); Date.now() - t0 < 12e3;) {
      await new Promise(r => setTimeout(r, 500));
      const r = await ACC.write('GET', `/chkr/${me.uid}`).catch(() => null);
      if (r && r.at === at) { if (Array.isArray(r.z)) { c[z] = r.z; localStorage.setItem('msl_zipg', JSON.stringify(c)); return r.z; } return 0; }
    }
  } catch (e) {}
  return null;
}
function nearCard(e) { // ZIP / my location results look like Suggested cards (Neil, 2026-12-15: "the same way you have the suggested event cards with the dotted border")
  const have = !!Store.get().events[e.id];
  return `<div class="whsug${have ? ' have' : ''}">${WIDE.card(e, 'near')}${have ? `<div class="sgb one"><a class="btn sec" href="#e/${E(e.id)}/event">In My Events · Open</a></div>` : `<div class="sgb two"><button class="sg1" data-act="nearadd" data-id="${E(e.id)}">Add</button><button data-act="preview" data-id="${E(e.id)}">Preview</button></div>`}</div>`;
}
function liveNowList(res) {
  const states = [...new Set(res.map(e => (e.place.match(/,\s*([A-Z]{2})\s*$/) || [])[1]).filter(Boolean))].sort();
  let r = SR.st ? res.filter(e => new RegExp(',\\s*' + SR.st + '\\s*$').test(e.place)) : res;
  const pos = SR.pos, far = e => pos && e.g ? ixMiles(pos, e.g) : null;
  r = r.map(e => ({ ...e, mi: far(e) }));
  const lv = e => ixStarted(e) && hasLive(e) ? 0 : 1; // live ones on top (Neil, 2026-12-15: one ZIP box replaces Live now)
  r.sort(pos ? (a, b) => lv(a) - lv(b) || (a.mi ?? 1e9) - (b.mi ?? 1e9) : SR.mode === 'live' ? (a, b) => a.place.localeCompare(b.place) || a.title.localeCompare(b.title) : (a, b) => new Date(a.start) - new Date(b.start));
  const today = new Date().toDateString();
  const when = e => { const s = new Date(e.start); return s.toDateString() === today ? 'Today' : s.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }); };
  const mi = e => e.mi == null ? '' : ` · ${e.mi < 1 ? '<1' : Math.round(e.mi)} mi`;
  SR.head = SR.mode === 'local' ? `${r.length} within ${LOCAL_MI} mi of ${SR.zip === 'me' ? 'your location' : 'ZIP ' + SR.zip} · ${LOCAL_DAYS} days` : '';
  const head = SR.mode === 'live' ? `${r.length} live now` : `${r.length} within ${LOCAL_MI} miles of ${SR.zip === 'me' ? 'your location' : 'ZIP ' + SR.zip} · next ${LOCAL_DAYS} days`;
  SR.sts = states;
  return `${states.length > 1 && SR.mode === 'live' ? `<div class="fchips" style="margin-top:12px">${stChip()}</div>` : ''}
    ${SR.mode === 'local' ? '' : `<h3>${head}</h3>`}${SR.mode === 'live' && r.length > 1 && !SR.pos && 'geolocation' in navigator ? `<button class="zloc" style="margin:0 0 6px" data-act="liveme"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2" fill="currentColor"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>Use my location</button>` : ''}${SR.lerr ? `<div class="mut" style="color:#fb923c;margin-bottom:6px">${E(SR.lerr)}</div>` : ''}` +
    `<div class="${SR.mode === 'local' ? 'nrg' : ''}">` + r.slice(0, 100).map(e => SR.mode === 'local' ? nearCard(e) : `<a class="hr" href="#add/${e.id}"><span class="o"><b style="font-size:14px;color:var(--hi)">${E(e.title)}</b><small>${E(e.place)}</small><small>${SR.mode === 'live' ? '' : when(e)}${SR.mode === 'live' ? mi(e).slice(3) : mi(e)}</small></span><span class="r">${ixStarted(e) && hasLive(e) ? '<span class="pill live"><span class="rdot"></span>Live</span>' : ''}</span></a>`).join('') + '</div>' +
    (r.length ? '' : `<div class="mut" style="margin-top:8px">${SR.mode === 'live' ? 'No tournament with live data right now.' : 'No tournaments found nearby.'}</div>`);
}
async function doLiveNow(local, here) {
  const t = Date.now(); SR = { ...SR, pane: false, q: '', res: null, busy: true, err: '', st: null, live: null, lerr: '', mode: local ? 'local' : 'live', zip: local || '', step: here ? 'Finding tournaments near you…' : local ? `Finding ZIP ${local}…` : 'Finding events live now…', t }; draw(addScreen());
  const redraw = () => { if (route()[0] === 'add' && !route()[1]) draw(addScreen()); };
  if (local) { SR.pos = here || await zipPos(local); if (SR.t !== t) return;
    if (!SR.pos) { SR.busy = false; SR.res = null; SR.mode = null; SR.zipOn = true; SR.err = SR.pos === 0 ? `ZIP ${local} wasn’t found.` : 'Couldn’t reach MatSideLIVE. Check the connection and try again.'; return redraw(); }
    SR.step = 'Finding tournaments near you…'; redraw(); }
  else { try { const z = localStorage.getItem('msl_zip'), c = JSON.parse(localStorage.getItem('msl_zipg') || '{}'); SR.pos = z && c[z] ? c[z] : null; } catch (e) { SR.pos = null; } } // Live now: nearest first with miles when a ZIP was saved (no prompt)
  let res = null, err = '';
  try {
    const all = await evxDays(Date.now() - 864e5, local ? LOCAL_DAYS + 2 : 2);
    if (SR.t !== t) return;
    if (!all) err = 'Couldn’t reach MatSideLIVE. Check the connection and try again.';
    else if (local) res = all.filter(e => new Date(e.end) >= Date.now() && idxOk(e) && e.g && ixMiles(SR.pos, e.g) <= LOCAL_MI);
    else res = all.filter(e => ixStarted(e) && hasLive(e));
    if (res) { const k = e => [String(e.title).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(), new Date(e.start).toDateString(), String(e.place).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()].join('|'), seen = new Set();
      res = res.sort((a, b) => +a.id - +b.id).filter(e => !seen.has(k(e)) && seen.add(k(e))); } // one listing per tournament, the host's
  } catch (e) { err = 'Couldn’t reach MatSideLIVE. Check the connection and try again.'; }
  if (SR.t !== t) return;
  SR.res = res; SR.err = err; SR.busy = false; redraw();
}

// 2 · Confirm the event
async function confirmScreen(id) {
  // while Flo is read (a new event through the Mac can take 20-30 s): the event's card from the search result straight away, Open dimmed until
  // the reads are in (Open works as soon as the card has a name, Neil, 2026-12-11: "Draft the version you have"), a checklist that ticks each read with what came back, and the seconds so far (Neil, 2026-12-11: "Need to do something a little interactive here while it's thinking")
  const pre = preEv(id), CF = { t0: Date.now() }, pane = () => typeof WIDE !== 'undefined' && !!WIDE.cfId && WIDE.cfId() === id, here = () => pane() || (route()[0] === 'add' && route()[1] === id), show = body => pane() ? WIDE.cfShow(body) : draw(shell({ title: 'Add an event', meta: 'Confirm', back: SR.res && !SR.pane ? ['add', 'Search results'] : ['home', 'My Events'], body })); // big screens: inside My Events (Neil, 2026-12-29)
  const wait = () => { if (!here() || CF.done) return clearInterval(CF.tk);
    const st = [['Event details', CF.ev && (CF.ev.venue || 'found')], ['Weights', CF.wts != null && (CF.wts ? `${CF.wts} weights` : 'none set up')], ['Teams', CF.tm != null && (CF.tm ? `${CF.tm} teams` : 'none posted')]];
    const at = st.findIndex(x => !x[1]);
    const chk = st.map(([l, d], i) => `<div class="lst${d ? ' ok' : i === at ? ' now' : ''}"><i>${d ? '✓' : ''}</i><b>${l}</b><span>${d ? E(d) : i === at ? 'reading…' : ''}</span></div>`).join('');
    const t = CF.ev?.title || pre?.title, when = CF.ev?.start ? fmtDate(CF.ev.start, CF.ev.tz, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }) : pre?.start ? fmtDate(pre.start, undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }) : '', where = CF.ev?.venue || pre?.place || '';
    const card = `<div class="card cfw"><div class="mut" style="color:#4ade80;font-weight:700;font-size:11px;letter-spacing:.06em;text-transform:uppercase">Is this your event?</div>
      ${t ? `<div style="font-size:18px;font-weight:800;margin:4px 0;color:var(--hi)">${E(t)}</div>` : '<i class="sk b" style="display:block;width:80%;height:18px;margin:8px 0"></i>'}
      ${when || where ? `<div class="mut">${E(when)}${when && where ? '<br>' : ''}${E(where)}</div>` : '<i class="sk c" style="display:block;width:60%;height:12px;margin:6px 0"></i>'}
      ${t ? evBtns(id) : '<div class="pv2"><button class="btn sec" disabled style="opacity:.4">Preview</button><button class="btn" disabled style="opacity:.4">Add to My Events</button></div>'}</div>`;
    const secs = Math.floor((Date.now() - CF.t0) / 1000);
    show(card + `<div class="card ldc">${chk}<div class="mut cfs" style="margin-top:10px">Reading from FloWrestling · ${secs} s</div></div>`); };
  wait(); CF.tk = setInterval(wait, 1000);
  let info, divs = [], teams = [], run = null, ws = { code: -1, total: 0, divs: 0, posted: 0 };
  try { [info, divs, teams, run, ws] = await Promise.all([FLO.event(id).then(x => { CF.ev = x; wait(); return x; }), FLO.divisions(id).catch(() => []), FLO.teams(id).catch(() => []).then(x => { CF.tm = x.length; wait(); return x; }), NB.run[id] ? Promise.resolve(NB.run[id]) : FLO.running(id).catch(() => null), FLO.weightSetup(id).then(x => { CF.wts = x.total || 0; wait(); return x; })]); }
  catch (e) { CF.done = 1; clearInterval(CF.tk); if (!here()) return; return show(`<div class="err">${E(READ_FAIL())}</div>`); }
  CF.done = 1; clearInterval(CF.tk);
  if (!here()) return; // Open may already have been tapped
  const now = Date.now(), live = now >= new Date(info.start) && now <= new Date(info.end) && info.status !== 'completed';
  // Weight classes count even while Flo keeps them hidden before the event (Combat Christmas Classic: 35 set up, none posted 12 days out)
  const wn = ws.total || Math.max(0, ...divs.map(d => d.brackets.filter(b => FLO.isWeight(b.weight)).length));
  const chips = [teams.length ? `${teams.length} team${teams.length === 1 ? '' : 's'}` : '', wn ? `${wn} weight${wn === 1 ? '' : 's'}` : '', ws.posted ? '' : 'Brackets not posted yet', divs.length ? divs.map(d => d.name).join(' + ') : ''].filter(Boolean);
  const body = `<div class="card"><div class="mut" style="color:#4ade80;font-weight:700;font-size:11px;letter-spacing:.06em;text-transform:uppercase">Is this your event?</div>
    <div style="font-size:18px;font-weight:800;margin:4px 0;color:var(--hi)">${E(info.title)}</div>
    <div class="mut">${E(fmtDate(info.start, info.tz, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }))} · ${E(fmtTime(info.start, info.tz))}<br>${E(info.venue)}${info.line1 ? '<br>' + E(info.line1) + ', ' + E(info.city) + ', ' + E(info.state) : ''}</div>
    <div class="chips" style="margin-top:10px">${chips.map(c => `<span class="chip">${E(c)}</span>`).join('')}</div>
    ${evBtns(info.id)}</div>
    ${SHARED && SHARED.id === String(info.id) && (SHARED.teams.length || SHARED.wrestlers.length) ? `<div class="mut" style="margin-bottom:8px">Shared with you: opens following ${E([...SHARED.wrestlers.map(x => x.name), ...SHARED.teams].join(' + '))}.</div>` : ''}
    <div class="mut">Flo event ${E(info.id)} · ${live ? (run?.live ? 'Live now' : 'Today · not running on Flo yet') : now < new Date(info.start) ? 'Coming up' : 'Finished'}</div>`;
  model(info.id).info = info;
  show(body);
}

// Loading an event (Neil, 2026-12-08: "This loading screen is poor"): the same tournament header as every event screen, from what the
// phone saved, a checklist that ticks off each read from Flo, and placeholder bout cards where the screen will be
function loadingCard(m) {
  const order = ['event', 'brackets', 'people', 'mats', 'done'], at = Math.max(0, order.indexOf(m.step || 'event'));
  const lines = [['Event details', m.info ? `${(m.nTeams ?? teamList(m).length) || 'no'} teams` : ''], ['Brackets', m.nWts != null ? `${m.nWts} brackets` : ''], ['Wrestlers', m.people?.length ? `${m.people.length} entered` : ''], ['Mats and scores', '']];
  const chk = lines.map(([l, d], i) => `<div class="lst${i < at ? ' ok' : i === at ? ' now' : ''}"><i>${i < at ? '✓' : ''}</i><b>${l}</b><span>${i < at ? E(d) : i === at ? 'reading…' : ''}</span></div>`).join('');
  const slow = Date.now() - (m.loadT0 || Date.now()) > 12000 ? `<div class="mut" style="margin-top:10px">${FLO.SRC === 'mac' ? 'The MatSideLIVE Mac is reading this event from FloWrestling…' : 'FloWrestling is slow right now. Still reading…'}</div>` : '';
  return `<div class="card ldc">${chk}${slow}</div>`;
}
function loadingScreen(id, m, page) {
  const sv = Store.ev(id) || {}, inf = m.info || sv;
  const sk = Array.from({ length: 4 }, () => `<div class="skc"><i class="sk a"></i><div><i class="sk b"></i><i class="sk c"></i><i class="sk b"></i></div><i class="sk a"></i></div>`).join('');
  const tabsOn = ['event', 'now', 'bouts', 'brackets', 'scores'].includes(page) ? page : 'event'; // events open on Event, so 'auto' loads under EVENT
  return shell({ ev: inf.title || 'Loading', title: { event: 'Event', now: 'Mats', bouts: 'Bouts', brackets: 'Brackets', scores: 'Scores' }[tabsOn], meta: `<b class="tks">LOADING</b> · from FloWrestling`, preInfo: inf, tabs: true, id, active: tabsOn, dimTabs: true, body: document.documentElement.classList.contains('wide') ? ldWide(m, sk) : loadingCard(m) + sk });
}
// wide: loading looks like the two panes it opens into, checklist and cards on the left, a ghost wrestler list on the right (Neil, 2026-12-15:
// "the ghosted cards during load may not be fitting for larger screens")
function ldWide(m, sk) {
  const rows = Array.from({ length: 14 }, (_, i) => `<div class="skr"><i class="sk s"></i><i class="sk n" style="width:${38 + (i * 37) % 30}%"></i><i class="sk t"></i><i class="sk t"></i></div>`).join('');
  return `<div class="ldw"><div class="ldL">${loadingCard(m)}${sk}</div><div class="ldR"><i class="sk h"></i><i class="sk q"></i><i class="sk g"></i>${rows}</div></div>`;
}
// Event routes
async function eventRoute(id, page, rest, isSoft) {
  if (typeof RPX !== 'undefined' && RPX.is(id) && !Store.ev(id)) { location.hash = '#home'; return; }
  if (!Store.ev(id) && !PV.has(id)) { history.replaceState(null, '', location.pathname + location.search + `#add/${id}`); return confirmScreen(id); } // nothing is saved until the person taps Open
  const m = model(id);
  if (m.err && !m.loading && !m.info) return draw(shell({ title: 'Event', back: ['home', 'My Events'], body: `<div class="err">${E(m.err)}</div><button class="btn" data-act="retry" data-id="${id}">Try again</button>` }));
  if (!m.loaded) {
    if (!isSoft) draw(FROMALERT ? SPLASH : loadingScreen(id, m, page));
    if (!m.loading) { m.loading = loadEvent(id).then(() => { m.loading = null; if (route()[1] === id) render(); }); }
    return;
  }
  FROMALERT = false; startPolling(id);
  if (page === 'auto') { const f = Store.ev(id); page = 'event'; if (f && !f.setupDone) Store.saveEv(id, { setupDone: true }); /* events open on Event (Neil, 2026-12-09: "the default page to land on going into an event should be Event not Bouts") */ history.replaceState(null, '', `#e/${id}/${page}`); }
  resolvePending(id, m);
  if ((page === 'w' || page === 'pf') && /\|$/.test(rest[0] || '') && DUALS.is(m) && !entrantOf(m, rest[0])) { history.replaceState(null, '', `#e/${id}/t/${encodeURIComponent(rest[0].slice(0, -1))}`); page = 't'; rest = [rest[0].slice(0, -1)]; } // a dual bracket's sides are teams: a name there opens the team (2026-12-14: Iowa State opened an empty wrestler page)
  if (page === 'tv' && typeof TV !== 'undefined') return draw(TV.page(id, m)); // TV Cast: one 16:9 picture for any device (tv.js; Neil, 2026-12-18)
  const DMP = typeof DMEET !== 'undefined' ? DMEET.page(id, m, page, rest) : null; if (DMP) return draw(DMP); // dual meets only (dmeet.js); null for every tournament
  const DP = typeof DUALS !== 'undefined' ? DUALS.page(id, m, page, rest) : null; if (DP) return draw(DP); // dual events only (duals.js); null for every tournament
  if (page === 'pm' && typeof PM !== 'undefined') return draw(PM.page(id, m, rest)); // a potential matchup (dmeet.js)
  const WP = typeof WIDE !== 'undefined' && WIDE.on ? WIDE.page(id, m, page, rest) : null; if (WP) return draw(WP); // iPad, Mac, PC with ?wide=1 only (wide.js); null on phones
  const P = { teams: setupGone, wrestlers: setupGone, addw: addwPage, event: eventTab, now: nowTab, next: boutsTab, bouts: boutsTab, brackets: bracketsTab, wt: weightPage, bout: boutPage, w: wrestlerPage, pf: profilePage, t: teamPage, scores: scoresTab }[page] || eventTab;
  draw(P(id, m, rest));
}

// 3 · Which team(s)
// Flo's team list can carry the state ("Glynn, GA") while brackets and entries say "Glynn" (Glynn County, 2026-12-08, through the Mac):
// use the bracket name, so following a team finds its bouts, and move any team already followed under the long name.
function fixTeamNames(m, id) {
  const known = new Set(); for (const b of m.bouts) for (const s of [b.top, b.bot]) if (s?.team) known.add(s.team); for (const p of m.people) if (p.teamName) known.add(p.teamName);
  const map = {}; for (const t of m.teams) { const short = String(t.name || '').replace(/,\s*[A-Z]{2}$/, ''); if (short !== t.name && !known.has(t.name) && known.has(short)) { map[t.name] = short; if (t.abbreviation) m.codes[short] = m.codes[short] || t.abbreviation.toUpperCase(); t.name = short; } }
  const f = Store.ev(id); if (f && f.teams.some(t => map[t])) Store.saveEv(id, { teams: [...new Set(f.teams.map(t => map[t] || t))] });
}
function teamList(m) {
  let t = m.teams.map(x => ({ name: x.name, code: teamCode(m, x.name, x.abbreviation), n: x.participantCount }));
  if (!t.length) { const c = {}; for (const p of entrants(m)) c[p.team] = (c[p.team] || 0) + 1; t = Object.entries(c).map(([name, n]) => ({ name, code: teamCode(m, name), n })); }
  return t.filter(x => x.name).sort((a, b) => a.name.localeCompare(b.name));
}

// Add a wrestler by name, before Flo lists entries (Neil, 2026-12-13: the old setup page's tag didn't fit; "your followed wrestlers should be listed below
// letting user know they are already followed in the case they are added to this event"): the name box, then every followed wrestler, Entered or Not entered yet here
// the old setup steps are retired (2026-12-11); their addresses, still in history or Back, go to the Event tab (Neil's screenshot, 2026-12-13: the tag didn't fit)
function setupGone(id, m) { setTimeout(() => location.replace(`#e/${id}/event`)); return eventTab(id, m); }
function addwPage(id, m) {
  const st = Store.get(), f = fol(id), here = new Set(f.wrestlers.filter(w => !w.pending).map(w => w.gk || w.key));
  const L = (st.fw || []).filter(g => !g.pending || g.ev === String(id)).map(g => ({ g, in: here.has(g.key) })).sort((a, b) => b.in - a.in || String(a.g.name).localeCompare(String(b.g.name)));
  const rows = L.map(({ g, in: on }) => `<div class="hr adw"><span class="star on"${g.color ? ` style="color:${E(g.color)}"` : ''}>★</span><span class="o">${E(g.name)}${g.team ? ` <small>${E(g.team)}</small>` : ''}</span><span class="r${on ? ' on' : ''}">${on ? 'Entered' : 'Not entered yet'}</span></div>`).join('');
  const body = `<form data-act="pendw" style="display:flex;gap:8px"><input id="pw" class="inp" style="flex:1;min-width:0" placeholder="First and last name" autocomplete="off" autocapitalize="words"><button class="fc on" style="flex:none">Add</button></form><div id="pwerr" class="mut" style="margin-top:6px"></div>`
    + (L.length ? `<h3 style="margin-top:16px">Following (${L.length})</h3>${rows}` : '');
  return shell({ ev: m.info.title, title: 'Add a wrestler', label: 'Add', back: [`e/${id}/event`, 'Event'], tabs: true, id, active: 'event', body });
}
// 5/7/8 · Event tab
function cdText(t) { // 4:26:13.4, 1d 4:26:13.4; 0:00:00.0 once started; tenths in the same size (Neil, 2026-12-11: "milliseconds needs to be the same font size … Just needs to go out a 10th")
  let ms = Math.max(0, t - Date.now()); const d = Math.floor(ms / 864e5); ms -= d * 864e5;
  const h = Math.floor(ms / 36e5), mi = Math.floor(ms / 6e4) % 60, se = Math.floor(ms / 1e3) % 60, z = (n, w = 2) => String(n).padStart(w, '0');
  return `${d ? d + 'd ' : ''}${h}:${z(mi)}:${z(se)}.${Math.floor(ms % 1000 / 100)}`;
}
let EVCL = 0;
// school code centered under TEAM and weight under WEIGHT in the Group by row, measured from the row itself (Neil, 2026-12-11: "get the school and the weight to line up properly under the filter header")
function lvPin() { document.querySelectorAll('.lvtop').forEach(el => { const w = el.closest('.wp'), sc = w || SC(), hd = w && w.querySelector('.wph'); if (sc) el.style.setProperty('--lvt', ((hd ? hd.offsetHeight : 0) - (parseFloat(getComputedStyle(sc).paddingTop) || 0)) + 'px'); }); }
function alignW() { fadeCut(); lvPin(); const bar = document.querySelector('.wsrt'), l = document.querySelector('.folw .wrl'), tp = document.querySelector('.folw .wtop'), hd = document.querySelector('.top'); { const pt = tp && tp.closest('.whc.hpo')?.querySelector('.hpt'); if (pt) tp.style.top = pt.offsetHeight - 1 + (parseFloat(getComputedStyle(pt).top) || 0) + 'px'; else if (tp) tp.style.top = -(parseFloat(getComputedStyle(SC() || document.body).paddingTop) || 0) + 'px'; } if (!bar || !l) return; const x0 = l.getBoundingClientRect().left, c = k => { const b = bar.querySelector(`[data-k="${k}"]`); if (!b) return 0; const r = b.getBoundingClientRect(); return r.left + r.width / 2 - x0; }; l.style.setProperty('--tc', c('team') + 'px'); l.style.setProperty('--wc', c('wt') + 'px'); l.style.setProperty('--dc', c('div') + 'px'); l.classList.add('al');
  // each name runs to 8 px before that row's own first value (Neil, 2026-12-13: "a lot of unused space between the name and the division text after you fade it")
  const R = [...l.querySelectorAll('.wrr')].filter(r => r.offsetParent).map(r => { const b = r.querySelector('b'), v = [...r.querySelectorAll('i.wd,i.wc,i.ww')].filter(e => e.textContent && e.offsetParent); return b && v.length ? [b, Math.min(...v.map(e => e.getBoundingClientRect().left)) - b.getBoundingClientRect().left - 8] : null; }).filter(Boolean);
  for (const [b, w] of R) b.style.maxWidth = Math.max(40, w) + 'px'; }
addEventListener('resize', () => alignW());
// text too long for its line fades out at the end instead of "…" (Neil, 2026-12-11: "We're doing the fade out in lieu of" the …); one pass after each draw, sheet or resize
let fadeT = 0;
function fadeCut() { cancelAnimationFrame(fadeT); fadeT = requestAnimationFrame(() => { for (const n of document.querySelectorAll('.body *, .top *, .sheet *, .wgn')) { const cut = n.scrollWidth > n.clientWidth + 1 && n.clientWidth > 0 && getComputedStyle(n).overflowX === 'hidden'; if (cut !== n.classList.contains('ov')) n.classList.toggle('ov', cut); } }); }
// whole zero units greyed once the hours run out (0:05:19 → 0: grey); digits orange in the last 15 minutes (draft) (Neil, 2026-12-11: "gray out the zero … once time has run down")
function evClock() { if (EVCL) return; const tick = () => { const els = document.querySelectorAll('.evcd'); if (!els.length) { EVCL = 0; return; } els.forEach(el => { const t0 = +el.dataset.t, past = Date.now() >= t0, x = past ? '+' + cdText(2 * Date.now() - t0).replace(/^0:(00:)?/, '') : cdText(t0), z = past ? '' : x.includes('d ') ? '' : (x.match(/^0:(00:)?/) || [''])[0]; el.innerHTML = z ? `<span class="cz">${z}</span>${x.slice(z.length)}` : x; el.classList.toggle('dd', x.includes('d ')); el.classList.toggle('soon', !past && t0 - Date.now() < 15 * 60e3); el.classList.toggle('past', past); const lb = el.parentNode.querySelector('i'); if (lb) lb.textContent = past ? 'Starting' : 'Starts in'; }); EVCL = requestAnimationFrame(tick); }; EVCL = requestAnimationFrame(tick); }
// Wrestler list on the Event tab: sort by Name, Weight or Team; Weight and Team group the list under a heading with a count
// (Neil, 2026-12-11: "a little bit more structured drop down that lets you sort by weight class, name, etc.")
// one Group by control for every view, the search box above it for all of them (Neil, 2026-12-11: "combine them all and just do a group by team weight division and keep the search bar to top")
// Division stays in the row but greyed out when the event has one division (Neil, 2026-12-11: "wanna have it there but grade out. There are tournaments coming up with multiple divisions")
function nDivs(m) { return new Set(entrants(m).map(e => e.div).filter(Boolean)).size; }
function wsortBar(m) { const one = nDivs(m) < 2, v = one && m.ui.wsort === 'div' ? 'name' : (m.ui.wsort || 'name'); // NAME (no grouping, the default) beside DIV, TEAM, WEIGHT; a picked segment tapped again goes back to NAME (Neil, 2026-12-15: "change it to name and just make it a button beside div")
  return `<div class="wsrt"><em>Group by</em><span class="wsg"></span>${[['name', 'Name'], ['div', 'Div'], ['team', 'Team'], ['wt', 'Weight']].map(([k, l]) => `<button class="${v === k ? 'on' : ''}${k === 'div' && one ? ' na' : ''}"${k === 'div' && one ? ' disabled' : ` data-act="wsort" data-v="${v === k ? 'name' : k}"`} data-k="${k}"><i>${l}</i></button>`).join('')}</div>`; }
function divAge(d) { const t = String(d || '').toLowerCase(); if (/\bpre-?k|\bpk\b/.test(t)) return 0; const gr = /grade|\d(st|nd|rd|th)\b|\bk\s*-\s*\d/.test(t); if (/\bk\b|kinder/.test(t) && !/\d/.test(t.split(/\bk\b|kinder/)[0])) return 5; const n = t.match(/\d+/); if (n) return +n[0] + (gr ? 5 : 0); if (/\bms\b|middle/.test(t)) return 13; if (/\bjv\b/.test(t)) return 16; if (/\bhs\b|high|varsity/.test(t)) return 17; if (/college|open|senior/.test(t)) return 19; return 99; }
const divCmp = (a, b) => divAge(a) - divAge(b) || String(a).localeCompare(String(b), undefined, { numeric: true }); // youngest first (Neil, 2026-12-17: "this list should be young to old")
function wrList(id, m, ents, eq) {
  const v = m.ui.wsort === 'div' && nDivs(m) < 2 ? 'name' : (m.ui.wsort || 'name'), wn = w => { const n = parseFloat(w); return isNaN(n) ? 1e9 : n; };
  // groups start collapsed; a heading opens its group (Neil, 2026-12-11: "When you click group by that it has sub-grouping that are collapsed"); a search shows every match
  const opened = g => (m.ui.wopen?.[v] || []).includes(g), md = nDivs(m) > 1;
  const row = (e, g) => { const on = followsW(id, e.key), wc = on && wColor(id, e.key), cl = wc ? ` style="--fc:${wc}"` : '', k = e.lf.toLowerCase() + ' ' + (e.code || '').toLowerCase() + ' ' + String(e.wt || '').toLowerCase();
    const c1 = v === 'team' ? '' : `<i class="wc">${E((e.code || '').toUpperCase())}</i>`, c2 = v === 'wt' ? '' : `<i class="ww">${E(e.wt || '')}</i>`, c0 = v !== 'div' && v !== 'wt' && md && e.div ? `<i class="wd">${E(divShort(e.div))}</i>` : ''; // division between the name and the weight, under DIVISION, at multi-division events (Neil, 2026-12-13: "How do I know division for wrestlers for this team?", then "Put the division between the name and the weight")
    return `<button class="wrr${on ? ' on' : ''}${v === 'team' ? ' gt' : ''}${g != null && !opened(g) ? ' gc' : ''}"${cl} data-href="#e/${id}/w/${encodeURIComponent(e.key)}" data-v="${E(e.key)}" data-k="${E(k)}"${g != null ? ` data-g="${E(g)}"` : ''}${eq && !k.includes(eq) ? ' hidden' : ''}><s class="fs" data-act="followw" data-v="${E(e.key)}">${on ? '★' : '☆'}</s><b>${E(e.lf)}</b>${c0}${c1}${c2}</button>`; };
  if (v === 'name') return ents.map(e => row(e)).join('');
  // several divisions: a weight is one group per division (138 MS, 138 12U, 138 HS G), the way Flo has one bracket each (Neil's Blue Collar screenshot, 2026-12-13)
  const dix = d => { const i = (m.divs || []).findIndex(x => x.name === d); return i < 0 ? 999 : i; };
  const key = e => v === 'wt' ? String(e.wt || '–') + (md ? '|' + (e.div || '') : '') : v === 'div' ? (e.div || '–') : (e.team || '–'), groups = new Map();
  for (const e of ents) { const g = key(e); if (!groups.has(g)) groups.set(g, []); groups.get(g).push(e); }
  if (v === 'div') for (const l of groups.values()) l.sort((a, b) => followsW(id, b.key) - followsW(id, a.key) || wn(a.wt) - wn(b.wt) || a.lf.localeCompare(b.lf, undefined, { sensitivity: 'base' }));
  const order = [...groups.keys()].sort((a, b) => v === 'wt' ? wn(a) - wn(b) || (md ? divCmp(a.split('|')[1], b.split('|')[1]) : 0) || a.localeCompare(b) : v === 'div' ? divCmp(a, b) : schoolName(a).localeCompare(schoolName(b)));
  return order.map(g => { const l = groups.get(g), vis = l.filter(e => !eq || (e.lf.toLowerCase() + ' ' + (e.code || '').toLowerCase() + ' ' + String(e.wt || '').toLowerCase()).includes(eq)).length;
    const head = v === 'team' ? `<span class="wgn">${E(schoolName(g))}</span> <em>${E(teamCode(m, g))}</em>` : v === 'wt' && md ? `${E(g.split('|')[0])} <em>${E(divShort(g.split('|')[1]))}</em>` : E(g), tOn = v === 'team' && followsT(id, g);
    // only the ☆ follows; the row opens the wrestler's page (Neil, 2026-12-12: "only selecting the star follows the wrestler or team, not the whole row")
    // a team heading carries its own ☆, so a team can be followed right here
    return `<div class="wgh${tOn ? ' on' : ''}${opened(g) ? ' op' : ''}" data-act="wgrp" data-v="${E(g)}" data-g="${E(g)}"${vis ? '' : ' hidden'}><i class="wgc"></i><b>${head}</b><span>(${l.length})</span>${v === 'team' ? `<button class="wgs" data-act="followteam" data-v="${E(g)}">${tOn ? '★' : '☆'}</button>` : ''}</div>` + l.map(e => row(e, g)).join(''); }).join('');
}
function eventTab(id, m) {
  // a night of several duals still to come: big-screen My Events draws an event with no brackets inside its events column as this page (wide.js hpBody);
  // for a night that page is the night's own (dmeet.js), the same one a phone opens. Every other route reaches a night through DMEET.page first.
  if (typeof DMEET !== 'undefined' && DMEET.night && DMEET.night(m)) return DMEET.page(id, m, 'dn', []);
  const i = m.info, real = m.bouts.filter(b => !b.bye && b.top && b.bot || (!b.bye && !b.done));
  const done = m.bouts.filter(b => b.done && !b.bye).length, total = m.bouts.filter(b => !b.bye).length;
  // the same test as the header and My Events (evState: the Mac's over, Flo's final, end + 3 h); CVYWA 2026-12-13 showed FINAL in the header
  // and Just ended on My Events while this card still said LIVE, 527 of 536 (nine bouts never wrestled)
  const est = evState(m), finished = est === 'final', live = est === 'live';
  const f = fol(id), pos = position(m);
  const myW = f.wrestlers;
  let body = '', title, meta;
  const ws = myW.map(w => { const bl = wrestlerBouts(m, w.key); const nx = bl.find(b => !b.done); return { w, bl, nx, rec: record(m, w.key) }; });
  // Tap the ★ to unfollow, confirmed right here so a stray tap does nothing (Neil, 2026-12-08: "have confirmation in that screen in case you accidentally clicked it")
  const ustar = w => `<button class="ustar" data-act="unfask" data-v="${E(w.key)}" aria-label="Unfollow ${E(w.name)}"${w.color ? ` style="color:${w.color}"` : ''}>★</button>`;
  const uask = w => m.ui.unfAsk === w.key ? `<div class="uask"><span>Stop following ${E(w.name)}?</span><button class="ub" data-act="unfyes" data-v="${E(w.key)}">Unfollow</button><button class="uc" data-act="unfno">Cancel</button></div>` : '';
  const followCard = () => {
    if (!myW.length) return ''; // followed teams show in the Teams dropdown (Neil, 2026-12-10: no Following box listing them)
    return ws.map(({ w, nx, rec, bl }) => {
      // one look for every followed wrestler (Neil, 2026-12-08: "Don't like this inconsistent card look"): his name and Color on a line
      // above, then a card: his next bout (the same card as on Bouts), or where he stands
      const wt = entrantOf(m, w.key)?.wt, href = `#e/${id}/w/${encodeURIComponent(w.key)}`;
      const head = `<div class="fwh"><span class="fwn">${ustar(w)}${w.pending ? `<span class="k">${E(w.name)}${w.team ? ' · ' + E(schoolName(w.team)) : ''}</span>` : `<a class="k" href="${href}"${w.color ? ` style="color:${w.color}"` : ''}>${E(w.name)}${wt ? ' · ' + E(wt) : ''}</a>`}</span>${w.pending ? '' : `<button class="cdot" data-act="wcolor" data-v="${E(w.key)}" aria-label="Color"><i style="background:${w.color || 'var(--lblue)'}"></i>Color</button>`}</div>`;
      let body;
      if (nx) body = bcard(id, m, nx, pos, undefined, w.color || '');
      else if (bl.length) { const pl = placeOf(m, w.key); body = `<a class="fwb" href="${href}"><b>${pl ? E(pl) : 'Done'}</b><span>${rec.w}–${rec.l} This Event</span></a>`; }
      else body = `<${w.pending ? 'div' : `a href="${href}"`} class="fwb"><span>${w.pending ? 'Not entered on Flo yet. Followed automatically once Flo lists them.' : 'No bouts on Flo yet'}</span></${w.pending ? 'div' : 'a'}>`;
      return `<div class="fwc">${uask(w)}${head}<div class="blist">${body}</div></div>`;
    }).join('');
  };
  if (finished) {
    title = 'Event'; meta = 'Final results · completed';
    const g = (m.scores[0] || {}).items || [];
    body += g[0] ? `<div class="card" style="text-align:center"><div class="mut">Team champion</div><div class="big" style="font-size:24px">${E(g[0].teamName)}</div><div class="mut">${E(g[0].score)} points</div></div>` : '';
    body += `<table>${g.slice(0, 5).map(t => `<tr class="${followsT(id, t.teamName) ? 'me' : ''}"><td class="n">${t.place}</td><td class="tn">${E(t.teamName)}</td><td class="p">${E(t.score)}</td></tr>`).join('')}</table>`;
    body += followCard();
    // a followed team's placers are not listed: following a team is team-level only (Neil, 2026-12-18: "all I am doing is following a team, not those wrestlers")
  } else if (live) {
    title = 'Event'; meta = `<span class="ldot"></span><b class="lvt">LIVE</b> · updated ${ago(m.schedAt || Date.now())} · every 20 s`;
    const mats = Object.keys(queue(m));
    // live: the countdown card's two halves, bouts done on the left, facts on the right, each opening its screen (Neil, 2026-12-11: "render what it looks like once the event is live"; draft)
    { const ppl = m.people || [], nT = teamList(m).length, fl = [[entN(m) || '–', 'Wrestlers', 'wall'], [nT || '–', 'Teams', 'wbyteam'], [mats.length || '–', 'Mats', `#e/${id}/mats`], [wtN(m) || '–', 'Weights', DUALS.is(m) ? 'wbywt' : `#e/${id}/brackets`]];
      body += `<div class="card evf evd evlv"><div class="evdl"><i><span class="rdot"></span>Live</i><b class="evbd"><a href="#e/${id}/bouts">${done}<small> / ${total}</small></a></b><span>${DUALS.is(m) ? 'duals done' : 'bouts done'}</span><div class="evbar"><i style="width:${total ? Math.round(done * 100 / total) : 0}%"></i></div></div>
      <div class="evdr">${fl.map(([v, l, a]) => `<span>${l}</span><b><a class="evwt" ${a[0] === '#' ? `href="${a}"` : `data-act="${a}"`}>${E(v)}</a></b>`).join('')}</div></div>`; }
    body += followCard();
    const latest = m.bouts.filter(b => b.done && !b.bye && mineBout(id, b)).sort(byDone(m)).slice(0, 5);
    if (latest.length) body += `<h3>Latest · who you follow</h3>` + latest.map(b => latestRow(id, m, b)).join('');
    const g = (m.scores[0] || {}).items || []; const mt = g.find(t => followsT(id, t.teamName)) || g[0];
    if (mt && !REPLAY && Number(mt.score) > 0) body += `<a class="mini" href="#e/${id}/scores"><span>Team race</span><b>${ord(mt.place)} · ${E(teamCode(m, mt.teamName))} ${E(mt.score)}</b><span class="lnk">Scores ›</span></a>`;
  } else {
    const st = new Date(i.start), mins = Math.round((st - Date.now()) / 6e4);
    title = 'Event';
    meta = `${E(fmtDate(i.start, i.tz, { weekday: 'short', month: 'short', day: 'numeric' }))} · ${m.divs.length ? 'Brackets posted · ' + wtN(m) + (wtN(m) === 1 ? ' weight' : ' weights') : 'Brackets not posted yet'} · ${teamList(m).length} team${teamList(m).length === 1 ? '' : 's'}`;
    // before the start: event facts in the same space, not the countdown and date/venue the header already shows (Neil, 2026-12-11: "Without making the box any bigger, I think this card should hold pertinent information about the event")
    const ppl = m.people || [], wts = wtN(m), nE = entN(m);
    const dv = [...new Set(ppl.map(p => p.division).filter(Boolean))];
    const fct = [[nE || '–', 'Wrestlers'], [teamList(m).length || '–', 'Teams'], [wts || '–', 'Weights'], [m.divs.length ? 'Posted' : 'Pending', 'Brackets']]; // Teams added; Wrestlers opens the full list, Weights the list by weight, no › (Neil, 2026-12-11)
    // a running clock to the start, to the millisecond (Neil, 2026-12-11: "Put a countdown clock instead of the fixed five hours. Include milliseconds"); evClock() ticks it
    // look D (Neil, 2026-12-11: "I like D, but center the text and timing on the left side of the card"; board Mockups/Event tab/Countdown card - 4 looks v2)
    body += `<div class="card evf evd"><div class="evdl"><i>Starts in</i><b class="evcd" data-t="${st.getTime()}">${cdText(st.getTime())}</b>
      <span>${E(fmtTime(i.start, i.tz))}${i.end ? ' – ' + E(fmtTime(i.end, i.tz)) : ''}${i.line1 ? ` · <a href="${E(gmap(i))}" target="_blank" rel="noopener">Map</a>` : ''}</span>${dv.length > 1 ? `<span class="evdv"><a class="evwt" data-act="wbydiv">${dv.length} divisions</a></span>` : ''}</div>
      <div class="evdr">${fct.map(([v, l]) => { const act = l === 'Weights' && wts ? 'wbywt' : l === 'Wrestlers' && ppl.length ? 'wall' : l === 'Teams' && teamList(m).length && ppl.length ? 'wbyteam' : ''; // every number opens its own screen (Neil, 2026-12-11: "Every data point should be clickable to that specific screen")
      if (l === 'Brackets') return `<span>${l}</span><b><a class="evwt" href="#e/${id}/brackets">${E(v)}</a></b>`;
      return act ? `<span>${l}</span><b><a class="evwt" data-act="${act}">${E(v)}</a></b>` : `<span>${l}</span><b>${E(v)}</b>`; }).join('')}</div></div>`;
    if (typeof PM !== 'undefined') body += PM.card(m); // likely matchups by weight until brackets post, collapsed (dmeet.js; Neil, 2026-12-24)
    body += followCard();
  }
  const T = teamList(m);
  // Teams and Wrestlers to follow: two collapsed dropdowns, never a full-screen grid (Neil, 2026-12-08: "it should have a teams and a wrestler
  // dropdown to expand. if no wrestlers or teams are posted, buttons stay but it says none posted yet")
  const fTeams = f.teams.map(t => schoolName(t)), fWres = f.wrestlers.map(w => w.name);
  const fN = n => `<em class="fcnt">★ ${n}</em>`; // collapsed: a star and how many are followed (Neil, 2026-12-10)
  const tSum = !T.length ? 'None posted yet' : `${T.length} teams`;
  // no Teams dropdown once wrestlers are entered: teams are followed from their heading in Group by Team (Neil, 2026-12-11: "I don't think we need teams, just have the grid below and have it open by default")
  const tHtml = `<div class="fset folw${m.ui.folT ? ' on' : ''}"><button class="fsh" data-act="folt"><b>Teams</b><span>${fTeams.length ? fN(fTeams.length) : E(tSum)}</span><i>▾</i></button>${m.ui.folT ? `<div class="folb">${T.length ? `<div class="mut" style="margin:0 2px 8px">Tap ☆ to follow a team</div><div class="teams">${T.map(t => { const on = followsT(id, t.name); return `<button class="tm${on ? ' picked' : ''}" data-act="followteam" data-v="${E(t.name)}"><span>${E(t.name)}</span><s>${on ? '★' : '☆'}</s></button>`; }).join('')}</div>` : '<div class="mut">No teams are posted on FloWrestling yet. They appear here as soon as the event lists them.</div>'}</div>` : ''}</div>`;
  const ents = (() => { const seen = new Set(); return entrants(m).map(e => ({ ...e, lf: lastFirst(m, e.key), pid: pidOf(m, e.key) })).filter(e => { const d = e.pid || e.key; if (seen.has(d)) return false; seen.add(d); return true; }).sort((a, b) => followsW(id, b.key) - followsW(id, a.key) || a.lf.localeCompare(b.lf, undefined, { sensitivity: 'base' })); })();
  const rows = ents.flatMap(e => { const u = [...new Map((e.ents || []).map(x => [`${x.div}|${x.wt}`, x])).values()]; return u.length > 1 ? u.sort((p, q) => divCmp(p.div, q.div) || parseFloat(p.wt) - parseFloat(q.wt)).map(x => ({ ...e, div: x.div, wt: x.wt, place: x.place })) : [e]; }); // a wrestler's own rows youngest division first (Neil, 2026-12-18) // one row per division entered (Neil, 2026-12-17: Harris "registered for 13/14 and 15/16")
  const leftEnd = body.length; // wide: the columns before the wrestler list go in one pane (Neil, 2026-12-15)
  if (!ents.length) body += tHtml;
  const wSum = !ents.length ? 'None posted yet' : `${ents.length} wrestlers`;
  const wOpen = true; // always open, no collapse (Neil, 2026-12-11: "Don't give the option to collapse this menu. It's fixed as it's the primary data on the page")
  const eq = (m.ui.ewq || '').trim().toLowerCase();
  body += `<div class="fset folw${wOpen ? ' on' : ''}"><div class="fsh fix"><b>Wrestlers</b><span>${fWres.length ? fN(fWres.length) : E(wSum)}</span></div>${wOpen ? `<div class="folb">${ents.length ? `<div class="wtop"><span class="sbx${m.ui.ewq ? ' has' : ''}"><input id="ewq" class="inp" placeholder="🔍 Search ${ents.length} wrestlers" value="${E(m.ui.ewq || '')}" autocomplete="off">${QX}</span>${wsortBar(m)}</div><div class="wrl${eq ? ' q' : ''}">${wrList(id, m, rows, eq)}</div>` : ''}${ents.length ? '' : `<a class="fbtn" href="#e/${id}/addw">Add a wrestler by name</a>`}</div>` : ''}</div>`;
  const floL = `<div class="mut" style="margin-top:14px;white-space:nowrap"><!-- one line (Neil, 2026-12-11: "Make this one line") --><a href="https://www.flowrestling.org/nextgen/events/${E(id)}/information" target="_blank" rel="noopener">Open on FloWrestling ›</a></div>`;
  body = document.documentElement.classList.contains('wide') ? `<div class="evL">${body.slice(0, leftEnd)}${floL}</div>${body.slice(leftEnd)}` : body + floL;
  return shell({ ev: i.title, title, meta, back: ['home', 'My Events'], tabs: true, id, active: 'event', body: filterBar(id, m, 'event') + body });
}
function latestRow(id, m, b) {
  const me = [b.top, b.bot].find(s => s && followsW(id, s.key)) || [b.top, b.bot].find(s => mineSide(id, s)); const o = me === b.top ? b.bot : b.top;
  return `<a class="hr" href="#e/${id}/bout/${b.id}"><span class="wl ${me.winner ? 'w' : 'l'}">${me.winner ? 'W' : 'L'}</span><span class="o"><span${cst(id, me.key)}>${E(me.name)}</span> <small>${E(b.wt)} · ${E(b.round || '')} vs ${E(o?.name || '')} (${E(o?.code || '')})</small></span><span class="r">${E(resultText(b))}</span></a>`;
}
function entrantOf(m, k) { return entrants(m).find(p => p.key === k); }
function plc(m, br) { return REPLAY && m.bouts.some(b => b.bracketId === br && !b.done) ? [] : (m.br[br]?.data?.placements || []); }
function placeOf(m, k) {
  for (const bid of Object.keys(m.br)) for (const p of plc(m, bid)) if (key(p.name, p.teamName) === k) return `${p.label || ord(p.place)} place`;
  return '';
}

// 10 · Now: the live bout lineup
// One filter for every event screen (Neil, 2026-12-08: "ideally the same filter function follows all screens even if a particular filter isnt applicable
// that way you dont have different filters in different pages"). Picks are kept per event while the app is open; a chip that does nothing on a screen is dimmed.
const FUSE = { now: 'fol wr team wt mat div', bouts: 'fol wr team wt mat div', brackets: 'fol wr team wt div', event: '', scores: '' };
// Team, Division, Weight and Mat each take several picks (arrays, null when none; Neil, 2026-12-09: "I should be able to pick more than one filter without leaving the screen")
const fIn = (a, x) => !a || a.includes(x), fTog = (a, x) => { const l = (a || []).includes(x) ? a.filter(y => y !== x) : [...(a || []), x]; return l.length ? l : null; };
function fAny(u) { return u.nowMode === 'following' || !!u.fWr?.length || !!u.fTeam || !!u.fWt || !!u.fMat || !!u.fDiv; }
let HFBAR = null; // the header's filter pieces from the last filterBar, used once by shell
function filterBar(id, m, tab) {
  const u = m.ui; if (!u.nowMode) u.nowMode = 'all'; // every event opens with no filters set (Neil, 2026-12-09: "I do not want the filters automatically applied")
  const use = FUSE[tab] || '';
  // the strip under the header's status row (Neil, 2026-12-09: "bring the filter bar up to the second row", "we going with blue"): condensed italic capitals, a count when a filter has more than one pick
  const ch = (l, on, act, k, v = '', n = 0) => `<button class="fc${on ? ' on' : ''}${k && !use.includes(k) ? ' na' : ''}" data-act="${act}" data-v="${E(v)}"><i>${l}${n > 1 ? `<em>${n}</em>` : ''}</i></button>`;
  // Div always in the strip, greyed out at one-division events (Neil, 2026-12-11: "We should add a divisions filter button"); boys/girls stay part of the division name (HS B, MS G), no separate filter
  const multi = divsOf(m).length > 1;
  const chips = `<div class="fchips one">${ch('★ Following', u.nowMode === 'following', 'folchip', 'fol', 'fol')}${ch('Wrestler', !!u.fWr?.length, 'wrsheet', 'wr')}${ch('Team', !!u.fTeam, 'nowfilter', 'team', 'team', u.fTeam?.length)}${multi ? ch('Div', !!u.fDiv, 'nowfilter', 'div', 'div', u.fDiv?.length) : `<button class="fc na" disabled><i>Div</i></button>`}${ch('Weight', !!u.fWt, 'nowfilter', 'wt', 'wt', u.fWt?.length)}${ch('Mat', !!u.fMat, 'nowfilter', 'mat', 'mat', u.fMat?.length)}</div>`;
  const set = [];
  if (u.nowMode === 'following') { if (!u.fFol) set.push(['★ Following', 'fol:*', 'fol']); /* everyone followed: one ★ Following chip now that the strip is usually closed (Neil, 2026-12-11: "I have a filter set of 'following', and it is not showing as a set condition") */ if (u.fFol) for (const [v, n] of folItems(id)) { if (u.fFol.includes(v)) set.push([`★ ${n}`, 'fol:' + v, 'fol']); } } // everyone followed: the lit ★ Following chip says it, no "All followed" chip (Neil, 2026-12-09: "still don't like the all followed button")
  for (const k of u.fWr || []) set.push([lastFirst(m, k), 'wr:' + k, 'wr']);
  for (const t of u.fTeam || []) set.push([schoolName(t), 'team:' + t, 'team']); for (const x of u.fDiv || []) set.push([x, 'div:' + x, 'div']); for (const w of u.fWt || []) set.push([String(w), 'wt:' + w, 'wt']); for (const x of u.fMat || []) set.push([ML(x), 'mat:' + x, 'mat']);
  const unused = set.filter(x => !use.includes(x[2])).length;
  const note = !set.length ? '' : !use ? 'not used on this screen' : unused ? `${unused} not used here` : '';
  // filters line: each pick shown as a chip with ✕ until the row runs out, then +N ▾ opens the full list; Clear on the right (Neil, 2026-12-08: "showing the filters until the space runs out so you dont have to expand … expand is still available")
  // the picks ride in the header as a FILTERS row under the status row (Neil's concept, 2026-12-11): each pick a slanted chip with ✕, as many as fit then
  // +N ▾ (opens all, Less ▴), Clear on the right; tapping the row or the funnel opens the strip. No ALL segment: Clear does the same (Neil, 2026-12-11)
  const FUN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><path d="M4 5h16l-6.2 7.4v5.4L10.2 20v-7.6z"/></svg>';
  HFBAR = { use: !!use, set: set.length, row: set.length ? `<div class="hfrow${u.fsOpen ? ' all' : ''}" data-act="fopen"><span class="hfl">${FUN}FILTERS</span><i class="hfs"></i><div class="hfc">${set.map(([l, v, k]) => `<button class="fx${use.includes(k) ? '' : ' na'}" data-act="rmf" data-v="${E(v)}"><span>${E(l)}</span><i>✕</i></button>`).join('')}<button class="fmore hid" data-act="fsopen"><span></span></button></div><button class="finx" data-act="clearfilters">Clear</button></div>` : '' };
  return chips + (use && note ? `<div class="finn">${note}</div>` : '');
}
function fPass(id, m, b, pos) { // a bout against the shared filter; Following and Wrestler picks add together, the rest narrow
  const u = m.ui, sides = [b.top, b.bot], fo = u.nowMode === 'following', wr = !!u.fWr?.length;
  if ((fo || wr) && !sides.some(s => s && ((fo && folPick(id, u.fFol, s)) || (wr && wrPick(m, u.fWr, s.key))))) return false;
  if (u.fTeam && !sides.some(s => s && u.fTeam.includes(s.team))) return false;
  if (!fIn(u.fDiv, b.div)) return false;
  if (u.fWt && !u.fWt.map(String).includes(String(b.wt))) return false;
  if (!fIn(u.fMat, pos[b.id]?.mat || m.matSeen?.[b.id])) return false;
  return true;
}
function nowTab(id, m) {
  const u = m.ui, q = queue(m), f = fol(id), P = position(m);
  const mats = Object.keys(q);
  const hasFollow = f.wrestlers.length;
  const fb = filterBar(id, m, 'now');
  const keep = x => { const b = boutForActivity(m, x); const d = x.detail || {};
    const sides = b ? [b.top, b.bot] : [d.topEventParticipant, d.bottomEventParticipant].map(p => p && { team: p.team?.name, key: key(`${p.firstName} ${p.lastName}`, p.team?.name) });
    // people picked under Following and under Wrestler add together (either one's bout shows); team, weight and mat narrow it
    const fo = u.nowMode === 'following', wr = !!u.fWr?.length;
    if ((fo || wr) && !sides.some(s => (fo && folPick(id, u.fFol, s)) || (wr && s && wrPick(m, u.fWr, s.key)))) return false;
    if (u.fTeam && !sides.some(s => s && u.fTeam.includes(s.team))) return false;
    if (u.fWt && !u.fWt.map(String).includes(String(b?.wt || d.weightClassName))) return false;
    if (u.fDiv && b && !u.fDiv.includes(b.div)) return false;
    return true; };
  const row = (mat, x, i, showMat) => {
    const b = boutForActivity(m, x), d = x.detail || {}, ls = d.liveState;
    const sides = b ? [b.top, b.bot] : [d.topEventParticipant, d.bottomEventParticipant].map(p => p && { name: `${p.firstName} ${p.lastName}`, code: p.team?.abbreviation || '', key: key(`${p.firstName} ${p.lastName}`, p.team?.name), team: p.team?.name, seed: p.seed });
    const scores = [d.topEventParticipant?.score, d.bottomEventParticipant?.score];
    const isLive = x.activityStatus === 'live';
    const et = b && !isLive && slot(m, mat, i) >= 2 ? etaFor(m, b, P) : null;
    const mine = b ? mineBout(id, b) : sides.some(s => mineSide(id, s));
    const clock = isLive && ls ? ` · P${ls.periodNumber || 1} ${clockNow(ls)}` : '';
    const lines = sides.map((s, k) => s ? `<div class="w"><span${cst(id, s.key)}>${E(s.name)}${followsW(id, s.key) ? ' <span class="st">★</span>' : ''}<span class="t">${E((s.code || '').toUpperCase())}${s.seed ? ' · ' + s.seed : ''}</span></span><span class="sc">${isLive && scores[k] != null ? scores[k] : ''}</span></div>` : `<div class="w"><span style="color:var(--dim)">To be decided</span></div>`).join('');
    return `<a class="mrow${mine ? ' mine' : ''}" href="${b ? `#e/${id}/bout/${b.id}` : '#'}"><div class="ml">${showMat ? E(ML(mat)) + ' · ' : ''}${lineLabel(m, mat, i)}${et ? ` · <b class="etat">${E(etaShort(et))}</b>` : ''}${isLive ? `<b class="pill live" style="margin-left:6px"><span class="rdot"></span>Live${E(clock)}</b>` : ''}<span>${x.number || b?.n ? '#' + E(x.number || b?.n) + ' · ' : ''}${E(b?.wt || d.weightClassName || '')} ${E(d.roundName || b?.round || '')}</span></div>${lines}</a>`;
  };
  // Mats (Neil, 2026-12-08): one card per mat for what's on it now, Bouts-style; tap to see what's coming up on that mat
  const card = (mat, x, i, showMat) => { const b = boutForActivity(m, x); return b ? bcard(id, m, b, P) : `<div class="mat">${row(mat, x, i, showMat)}</div>`; };
  let body = fb;
  if (!mats.length) {
    body += m.bouts.length && m.bouts.every(b => b.done) ? `<div class="card"><b>All bouts are finished.</b></div>`
      : `<div class="card wempty"><b>No bouts on the mats yet.</b></div>`; // no explaining lines (no-filler rule, 2026-12-13)
  } else {
    // Every mat of the event always has a card (Neil, 2026-12-08). With a filter, mats with a matching bout move to the top and their
    // collapsed card is the next matching bout; the rest stay, greyed, still showing what's on them now.
    const filt = fAny(u);
    const what = [u.nowMode === 'following' ? (u.fFol ? folItems(id).filter(([v]) => u.fFol.includes(v)).map(([, n]) => n.split(' ')[0]).join(' + ') : 'who you follow') : '', u.fWr?.length ? u.fWr.map(k => lastFirst(m, k).split(',')[0]).join(' + ') : '', (u.fTeam || []).map(schoolName).join(' + '), (u.fWt || []).join(' + '), (u.fMat || []).map(ML).join(' + ')].filter(Boolean).join(' · ');
    if (u.nowMode === 'following' && !hasFollow) body += `<div class="mut" style="margin:2px 4px 8px">No followed wrestlers</div>`;
    // "to go" read as everything left; a mat only holds the bouts assigned to it, so say "assigned" and count the rest (Neil, 2026-12-08)
    const names = [...new Set([...Object.keys(q), ...Object.values(m.matSeen || {})])].sort((a, b) => (parseInt(a.replace(/\D/g, '')) || 0) - (parseInt(b.replace(/\D/g, '')) || 0) || a.localeCompare(b));
    const mk = mat => { const all = q[mat] || []; const hit = all.map((x, i) => [x, i]).filter(([x]) => fIn(u.fMat, mat) && (!(u.nowMode === 'following' || u.fWr?.length || u.fTeam || u.fWt || u.fDiv) || keep(x))); return { mat, all, hit, ok: !filt || hit.length > 0 }; };
    const list = names.map(mk); list.sort((a, b) => (b.ok - a.ok)); // stable: matching mats first, mat order kept within each group
    // iPad, Mac, PC: every mat's line-up open at once (Neil, 2026-12-19: "i want to be able to expand the mat view for all mats on the pc / mac/ ipad. the screen will hold it"); kept on the device
    const wideOn = typeof WIDE !== 'undefined' && WIDE.on, xall = wideOn && localStorage.getItem('msl_mexp') === '1', many = list.some(x => x.all.length > 1);
    if (wideOn && many) body += `<div class="mxall"><button class="mxab${xall ? ' on' : ''}" data-act="mexpall"><i>▾</i>${xall ? 'Collapse all' : 'Expand all'}</button></div>`;
    for (const { mat, all, hit, ok } of list) {
      const open = xall ? !(u.mshut || []).includes(mat) : u.expand === mat, live = all[0]?.activityStatus === 'live';
      const rows = ok && filt ? hit : all.map((x, i) => [x, i]);
      const sub = !all.length ? 'Nothing on this mat right now' : ok && filt ? `${hit.length} matching · ${all.length} assigned` : filt ? `No match · ${all.length} assigned` : `${live ? 'Live now' : 'Between bouts'} · ${all.length} assigned`;
      body += `<div class="mgrp${ok ? '' : ' off'}"><div class="bsh mh"><b>${E(ML(mat))}</b><span>${sub}</span>${all.length > 1 ? `<button class="mexp${open ? ' on' : ''}" data-act="expand" data-v="${E(mat)}" aria-label="${open ? 'Hide' : 'Show'} upcoming on ${E(mat)}"><i>▾</i></button>` : ''}</div>${rows.length || (open && all.length) ? `<div class="blist">${(open ? all.map((x, i) => [x, i]) : rows.slice(0, 1)).map(([x, i]) => card(mat, x, i)).join('')}</div>` : ''}</div>`; // a small expand icon, not a full line (Neil, 2026-12-08)
    }
  }
  return shell({ ev: m.info.title, title: 'Mats', meta: `Updated ${m.schedAt ? ago(m.schedAt) : '…'}`, tabs: true, id, active: 'now', body });
}
// Mats Wrestler filter (Neil, 2026-12-08: "same as following but just the full wrestler list sorted last name, first name"): pick any number
function lastFirst(m, k) { const p = m.people.find(p => key(`${p.firstName} ${p.lastName}`.trim(), p.teamName) === k); if (p) return `${p.lastName}, ${p.firstName}`.trim();
  const e = entrants(m).find(x => x.key === k), n = (e?.name || k.split('|')[0]).trim().split(/\s+/); return n.length > 1 ? `${n.slice(-1)[0]}, ${n.slice(0, -1).join(' ')}` : n[0]; }
function wrPick(m, sel, k) { if (sel.includes(k)) return true; const pid = pidOf(m, k); return !!pid && sel.some(x => pidOf(m, x) === pid); }
function wrSheet(id, m) {
  const sel = m.ui.fWr || [], seen = new Set();
  const list = entrants(m).map(e => ({ ...e, lf: lastFirst(m, e.key), pid: pidOf(m, e.key) })).filter(e => { const d = e.pid || e.key; if (seen.has(d)) return false; seen.add(d); return true; })
    .sort((a, b) => a.lf.localeCompare(b.lf, undefined, { sensitivity: 'base' }));
  return `<div class="sheetbg" data-act="closesheet"><div class="sheet" data-stop="1"><div class="grab"></div><h2>Wrestlers</h2>
    <span class="sbx"><input id="mwq" class="inp" placeholder="🔍 Search ${list.length} wrestlers" autocomplete="off">${QX}</span>
    <div class="wrl">${list.map(e => `<button class="wrr${wrPick(m, sel, e.key) ? ' on' : ''}" data-act="fwr" data-v="${E(e.key)}" data-k="${E(e.lf.toLowerCase() + ' ' + (e.code || '').toLowerCase())}">${(() => { const f = followsW(id, e.key), c = f && wColor(id, e.key); return `<span class="wst${f ? ' on' : ''}" data-act="wrstar" data-v="${E(e.key)}"${c ? ` style="color:${c}"` : ''}>${f ? '★' : '☆'}</span>`; })()}<b>${E(e.lf)}</b><span>${E(e.code || '')}${e.wt ? ' · ' + E(e.wt) : ''}</span><i>✕</i></button>`).join('')}</div>
    <div class="sfoot"><button class="btn" data-act="closesheet">Done</button><button class="skip" data-act="clearwr">Clear wrestlers</button></div></div></div>`;
}
function nowFilterSheet(id, m) {
  const u = m.ui, q = queue(m);
  const wts = [...new Set(m.bouts.filter(b => fIn(u.fDiv, b.div)).map(b => b.wt))].sort((a, b) => parseFloat(a) - parseFloat(b) || String(a).localeCompare(String(b))), dv = divsOf(m);
  const fc = (l, on, act, v, off) => `<button class="fc${on ? ' on' : ''}${off ? ' off' : ''}" data-act="${act}" data-v="${E(v)}"><span>${E(l)}</span>${on ? '<i>✕</i>' : ''}</button>`; // a pick shows ✕: tap again to remove it
  const g = n => `<div class="fchips fg${n}">`; // even grid per group (Neil, 2026-12-08: "a more uniform size to all the buttons")
  return `<div class="sheetbg" data-act="closesheet"><div class="sheet" data-stop="1"><div class="grab"></div><h2>Filter</h2>
    <div class="sgh" data-sec="fol">Following</div>${folItems(id).length ? (() => { const on = v => u.nowMode === 'following' && (!u.fFol || u.fFol.includes(v)), fw = folItems(id).filter(([v]) => v.startsWith('w:')), ft = folItems(id).filter(([v]) => v.startsWith('t:'));
      // followed picks split into Wrestler and Team (Neil, 2026-12-08: "under following it should say Wrestler and Team")
      return `${fw.length ? `<h4>Wrestler</h4>${g(3)}${fw.map(([v, n]) => fc(n, on(v), 'ffol', v)).join('')}</div>` : ''}${ft.length ? `<h4>Team</h4>${g(3)}${ft.map(([v, n]) => fc(n, on(v), 'ffol', v)).join('')}</div>` : ''}`; })() : '<div class="fchips"><span class="mut">No followed wrestlers</span></div>'}
    <div class="sgh nar" data-sec="team">Additional filters</div><h3>Team</h3>${g(3)}${teamList(m).map(t => ({ ...t, sn: schoolName(t.name) })).sort((a, b) => a.sn.localeCompare(b.sn)).map(t => fc(t.sn, !!u.fTeam?.includes(t.name), 'fteam', t.name)).join('')}</div>
    ${dv.length > 1 ? `<h3 data-sec="div">Division</h3>${g(4)}${dv.map(x => fc(x, !!u.fDiv?.includes(x), 'fdiv', x)).join('')}</div>` : ''}
    <h3 data-sec="wt">Weight</h3>${wts.length ? `${g(6)}${wts.map(w => fc(w, !!u.fWt?.map(String).includes(String(w)), 'fwt', w)).join('')}</div>` : '<div class="mut sempty">Weights aren’t posted on FloWrestling yet.</div>'}
    <h3 data-sec="mat">Mat</h3>${(() => { // mats in the queue now, plus any a bout has been on today (Neil, 2026-12-08: an empty Mat section looked like nothing happened)
      const ms = [...new Set([...Object.keys(q), ...Object.values(m.matSeen || {}).filter(Boolean), ...Object.keys(m.macPace?.starts || {})])].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
      return ms.length ? `${g(4)}${ms.map(x => fc(ML(x), !!u.fMat?.includes(x), 'fmat', x)).join('')}</div>` : '<div class="mut sempty">No mats assigned yet. FloWrestling assigns mats as bouts are called.</div>'; })()}
    <div class="sfoot"><button class="btn" data-act="closesheet">Done</button><button class="skip" data-act="clearfilters">Clear filters</button></div></div></div>`;
}

// 11 · Bouts: the app's primary screen (Neil, 2026-12-08). Southern Slam card format: weight and round | the two wrestlers |
// a status box (mat and bout number, when, how far off; or the result). Following = bouts with a followed team or wrestler on
// either side; Everyone = every bout, with weight, mat and team filters. Coming up soonest first, then done, latest first.
function feedLabel(m, b, top) { // an empty side: "#402 winner", with both teams' codes
  const f = (m.feed[b.id] || []).find(x => !!x.top === !!top); if (!f) return null;
  const a = f.b.top, c = f.b.bot;
  if (a && c && !f.b.done) return { tbd: true, name: `${last(a.name)} or ${last(c.name)}`, code: '' }; // who it will be, before the bout is set
  if (f.b.n == null || f.b.n === '') return { tbd: true, name: `${f.b.round || 'Bout'} ${f.how}`, code: '' }; // no bout numbers at this event (Five Star, 2026-12-09: showed "#null winner")
  return { tbd: true, name: `#${f.b.n} ${f.how}`, code: '' };
}
// Flo sends the bout clock as it stood at its last update (tick + counting-down + updatedAt), not every second; run it from there like Flo's own page (Neil, 2026-12-12: "I am not seeing the time update")
function clockNow(ls, now = Date.now()) { const c = ls?.clocks?.main; if (!c?.tick) return ''; const p = String(c.tick).split(':').map(Number); if (p.length !== 2 || p.some(isNaN)) return c.tick;
  let t = p[0] * 60 + p[1]; const run = (now - (ls.at || 0)) / 1000; if (ls.at && run > 0 && run < 900) { if (c.status === 'counting-down') t = Math.max(0, t - run); else if (c.status === 'counting-up') t += run; }
  t = Math.ceil(t - 1e-6); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; }
const clockRuns = ls => /^counting-(down|up)$/.test(ls?.clocks?.main?.status || '') && ls.at;
// Flo can call an event completed with bouts still queued (Eye of the Tiger, 2026-12-12 4:04 PM); finished only once the queue is empty
function schedOpen(m) { return (m.sched || []).some(x => { const a = x.activity || x; return a.activityStatus && !/^(completed|cancelled)$/.test(a.activityStatus); }); }
function liveBits(m, b, pos) { const p = pos[b.id], ls = p?.act?.detail?.liveState; if (!ls) return ''; const t = clockNow(ls); return `P${ls.periodNumber || 1}${t ? ' · ' + t : ''}`; }
// every second: re-time running clocks on screen without redrawing
setInterval(() => { if (document.hidden) return; document.querySelectorAll('[data-ck]').forEach(el => { try { const ls = JSON.parse(el.dataset.ck), u = el.querySelector('.u'), t = clockNow(ls); if (u && u.lastChild && u.lastChild.nodeType === 3) u.lastChild.textContent = ` P${ls.periodNumber || 1} ${t}`; } catch (e) {} }); }, 1000);
// Status box, one grammar for every card (Neil, 2026-12-08: "consistency across formatting of all bout types"):
// line 1 where (MAT 1 · #327, or BOUT #331), line 2 the main value (time, score or result), line 3 STATE · detail. Border only marks live (blue) and up next (amber).
// the same short time everywhere outside the status box too: ~5:20 (no AM/PM), <15 min, ~6:15 for the middle of a no-mat window, Later
const etaShort = e => !e?.time ? '' : /–/.test(e.time) ? '~' + clockMid(...e.time.split('–')) : /^later/i.test(e.time) ? 'Later' : String(e.time).replace(/\s?[AP]M/g, '');
function clockMid(a, b) { // middle of a "9:45–10:15 AM" window, as h:mm
  const mins = t => { const [h, mm] = String(t).replace(/\s?[AP]M/g, '').split(':').map(Number); return h * 60 + (mm || 0); };
  let x = mins(a), y = mins(b); if (y < x) y += 12 * 60; const z = Math.round((x + y) / 2), h = Math.floor(z / 60) % 12 || 12; return `${h}:${String(z % 60).padStart(2, '0')}`;
}
function sbox(cls, where, val, state, detail, small) {
  return `<span class="bst${cls ? ' ' + cls : ''}"><span class="m">${where}</span><span class="t${small ? ' sm' : ''}">${val}</span>${state || detail ? `<span class="u"><b>${E(state)}</b>${detail ? (cls === 'live' ? ' ' : ' · ') + E(detail) : ''}</span>` : ''}</span>`;
}
function whereLbl(m, b, pos) { const mat = pos?.[b.id]?.mat || m.matSeen?.[b.id] || (!b.done && b.mat) || ''; const bn = b.n == null || b.n === '' ? '' : `<span class="bn${String(b.n).length > 4 ? ' s' : ''}">BOUT <i>#</i>${E(b.n)}</span>`; // some events have no bout numbers (Glynn County, 2026-12-08): no empty "BOUT #"
  const ml = /^\d+$/.test(String(mat || '')) ? 'MAT ' + mat : String(mat || '').toUpperCase(); // Flo names some mats just "1"
  return mat ? `<span class="mn">${E(ml)}</span>` + bn : bn; } // mat over the bout number, same box height (Neil, 2026-12-08: "put the mat number over top of bout")
function doneBox(m, id, b, me) { // WON / LOST for your wrestler, FINAL otherwise; the score with the winner's (or your) points first
  const wt = (b.winType || '').toUpperCase(), rest = String(b.result || '').replace(/^\S+\s*/, '').trim();
  const W = b.top?.winner ? b.top : b.bot?.winner ? b.bot : null, L = W === b.top ? b.bot : b.top;
  let t, u;
  if (/^F(ALL)?$/.test(wt)) { t = { html: mcSpan(m, b, W, 'Fall') }; u = rest; } // the result word in the winner's mat color
  else if (/FOR|FF|MFF/.test(wt)) { t = { html: mcSpan(m, b, W, 'Forfeit') }; u = ''; }
  else if (/^(DQ|INJ|DEF)$/.test(wt)) { t = { html: mcSpan(m, b, W, WT[wt] || wt) }; u = rest; }
  else if (wt === 'NC') { t = 'NC'; u = ''; } // scorebook NC: "No contest" didn't fit the box (Neil, 2026-12-19)
  else { const a = me || W, o = a === b.top ? b.bot : b.top; const sc = a && o && a.score != null && o.score != null && a.score !== '' ? `${a.score}–${o.score}` : rest.replace('-', '–');
    if (a && o && a.score != null && o.score != null && a.score !== '') t = { html: `${mcSpan(m, b, a, a.score)}<i class="dash">-</i>${mcSpan(m, b, o, o.score)}` };
    t = t || (sc ? { html: E(sc).replace('–', '<i class="dash">-</i>') } : '') || (WT[wt] || 'Final'); u = { DEC: 'DEC', D: 'DEC', MD: 'MD', TF: 'TF', SV: 'SV', TB: 'TB', UTB: 'UTB' }[wt] || ''; } // scorebook abbreviations: one style that always fits
  const head = me ? (me.winner ? 'WON' : 'LOST') : 'FINAL';
  return sbox('done', whereLbl(m, b, null), t && t.html ? t.html : E(t), head, u);
}
function bcard(id, m, b, pos, mode, own) { // own: under a followed wrestler's name (Event tab), the stripe is his color or none, never the other wrestler's (Neil, 2026-12-09)
  const sides = [b.top || feedLabel(m, b, true), b.bot || feedLabel(m, b, false)]; // Flo's bracket order, never re-ordered (Neil, 2026-12-08: "Keep the cards in the order that Flo has them")
  const row = s => { if (!s) return `<span class="p tbd"><span class="d"></span><span class="sd"></span><span class="n">To be decided</span><span class="c"></span></span>`;
    const me = !s.tbd && mineSide(id, s), res = b.done && !s.tbd ? (s.winner ? ' w' : ' l') : '';
    const mc = s.tbd ? '' : matCol(m, b, s);
    return `<span class="p${me ? ' me' : ''}${s.tbd ? ' tbd' : ''}${res}"><span class="d"${mc ? ` style="background:${MATC[mc]};box-shadow:none"` : ''}></span><span class="sd">${E(s.seed || '')}</span><span class="n"${s.tbd ? '' : ` data-full="${E(s.name)}"` + cst(id, s.key)}>${E(s.tbd ? s.name : s.name)}</span><span class="c">${E(s.code || '')}</span></span>`; };
  let box;
  if (b.done) { const me = [b.top, b.bot].find(s => s && followsW(id, s.key)); box = doneBox(m, id, b, me); } // WON / LOST only for a followed wrestler, never for a followed team (Neil, 2026-12-18: "all I am doing is following a team, not those wrestlers")
  else { const e = etaFor(m, b, pos), mt = whereLbl(m, b, pos);
    const ld = pos[b.id]?.act?.detail, lt = ld?.topEventParticipant, lb = ld?.bottomEventParticipant;
    const lsc = lt && lb && lt.score != null && lb.score != null ? `${mcSpan(m, b, b.top, lt.score)}<i class="dash">-</i>${mcSpan(m, b, b.bot, lb.score)}` : '';
    // Short values so the time never sets the box width (Neil, 2026-12-08): ~8:21 (no AM/PM: it's one day), Next, <15 min, ~10:00, Later
    const hm = t => String(t).replace(/\s?[AP]M/g, '');
    if (e.cls === 'live') { box = sbox('live', mt, lsc || 'Now', 'Live', liveBits(m, b, pos).replace(' · ', ' ')); const ls = pos[b.id]?.act?.detail?.liveState;
      if (clockRuns(ls)) box = box.replace('<span class="bst live"', `<span class="bst live" data-ck="${E(JSON.stringify({ periodNumber: ls.periodNumber || 1, at: ls.at, clocks: { main: ls.clocks.main } }))}"`); }
    else if (e.cls === 'held') box = sbox('', mt, lsc || '–', 'Not live', '');
    else if (e.cls === 'pend') box = sbox('', mt, 'Done', 'Pending', ''); // off the mat, result not on Flo yet
    else if (e.time === 'Up next') box = e.n === 0 ? sbox('deck', mt, 'Up now', '', '', 1) : sbox('deck', mt, 'Next', 'On deck', ''); // mat between bouts: the next one is up now (Neil, 2026-12-11: "it should say now in between the time it goes live")
    else if (e.cls === 'pre') box = sbox('', mt, E(e.time), e.mat ? `${e.n} ahead` : 'No mat', '');
    else if (e.cls === 'soon') box = sbox('', mt, '&lt;15 min', `${e.n} ahead`, '', 1);
    else if (e.mat) box = sbox('', mt, E(hm(e.time)), `${e.n} ahead`, '', 1);
    else if (/–/.test(e.time)) { const [x, y] = e.time.split('–'); box = sbox('', mt, '~' + E(hm(clockMid(x, y))), 'No mat', '', 1); }
    else box = sbox('', mt, 'Later', 'No mat', '');
    b._pend = e.cls === 'pend'; b._rank = e.cls === 'live' ? -2 : e.cls === 'held' ? -0.5 : e.cls === 'pend' ? -0.4 : e.time === 'Up next' ? -1 + (e.wait || 0) / 1000 : e.mins != null ? e.mins : e.cls === 'soon' ? 7 : e.mat ? 0 : 1e5 + (e.n || 0); }
  const stripe = own !== undefined ? own : wColor(id, b.top?.key) || wColor(id, b.bot?.key);
  return `<a class="bc${stripe ? ' cw' : ''}" href="#e/${id}/bout/${b.id}"${stripe ? ` style="--wc:${stripe}"` : ''}><span class="bwt">${divsOf(m).length > 1 ? `<i${divShort(b.div).length > 6 ? ' class="s"' : ''}>${E(divShort(b.div))}</i>` : ''}<b${String(b.wt).length > 7 ? ' class="xs"' : String(b.wt).length > 5 ? ' class="m"' : String(b.wt).length > 4 ? ' class="s"' : ''}>${E(b.wt)}</b><small>${E(shortRound(b.round))}</small></span><span class="mid">${row(sides[0])}<span class="bvs">VS</span>${row(sides[1])}</span>${box}</a>`;
}
function divShort(d) { // the age group or class as it reads on Flo, short enough for the weight box: 13-14, 1-2 B, K G, HS B, Bantam G, JV
  let x = String(d || '').replace(/junior\s*varsity/i, 'JV').replace(/high\s*school/i, 'HS').replace(/middle\s*school/i, 'MS').replace(/junior\s*high/i, 'JH').replace(/elementary/i, 'Elem').replace(/\bvarsity\b/i, 'VAR')
    .replace(/pre-?\s*k(indergarten)?\b/i, 'PK').replace(/kindergarten|\bkinder\b/i, 'K').replace(/\b(grades?|division|bracket|age|ages)\b/ig, '').replace(/\s*&\s*under\b|\s+and\s+under\b/i, 'U')
    .replace(/(\d+)(?:st|nd|rd|th)?\s*(?:-|–|to)\s*(\d+)(?:st|nd|rd|th)\b/i, '$1-$2'); // "Girl 5th - 8th" → 5-8 G (Blue Collar 2026-12-15: "5th - 8t" ran into the team code)
  let g = ''; x = x.replace(/\b(girls?|boys?|women'?s?|men'?s?|female|male)\b/ig, w => { w = w.toLowerCase(); g = /^g|^f/.test(w) ? 'G' : /^b|^male/.test(w) ? 'B' : /^w/.test(w) ? 'W' : 'M'; return ''; });
  x = x.replace(/\s+/g, ' ').trim(); return ((x ? x + (g ? ' ' + g : '') : g) || String(d || '')).slice(0, 8);
}
const divsOf = m => { const has = new Set(m.bouts.filter(b => !b.bye).map(b => b.div)); return m.divs.map(d => d.name).filter(n => has.has(n)).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })); }; // 6U, 8U, 10U…
function shortRound(r) { // fits the 48 px weight box: Semi, C-Semi, Quarter, Final, 3rd, 5th, Cons, R1
  const x = String(r || '').trim(), l = x.toLowerCase();
  if (/^(1st|championship|final)/.test(l) || l === 'finals') return 'Final';
  const pl = l.match(/^(\d+)(st|nd|rd|th)/); if (pl) return pl[1] + pl[2];
  if (/cons.*semi/.test(l)) return 'C-Semi'; if (/cons.*quarter/.test(l)) return 'C-Qtr'; if (/semi/.test(l)) return 'Semi'; if (/quarter/.test(l)) return 'Qtr';
  if (/^cons/.test(l)) return 'Cons'; const rn = l.match(/round\s*(\d+)|^r(\d+)/); if (rn) return 'R' + (rn[1] || rn[2]);
  return x.slice(0, 7);
}
function boutsTab(id, m) {
  const u = m.ui, f = fol(id), pos = position(m), has = f.wrestlers.length;
  const fb = filterBar(id, m, 'bouts'), mode = u.nowMode === 'following' ? 'following' : 'everyone';
  const pass = b => !b.bye && (b.top || b.bot || !b.done) && fPass(id, m, b, pos);
  const all = m.bouts.filter(pass);
  // Coming up: both wrestlers known, or one known and the other fed by an earlier bout
  const upc = evOver(m) ? [] : all.filter(b => !b.done && (b.top || b.bot || mode === 'everyone'));
  const cards = upc.map(b => ({ b, h: bcard(id, m, b, pos, mode) }));
  cards.sort((x, y) => x.b._rank - y.b._rank || x.b.num - y.b.num);
  const pendC = cards.filter(c => c.b._pend); for (const c of pendC) cards.splice(cards.indexOf(c), 1); // off the mat, result not on Flo yet: top of Done, not Coming up (Neil, 2026-12-11: "Why are completed bouts staying above upcoming?")
  const done = all.filter(b => b.done && b.top && b.bot).sort(byDone(m));
  let wl = ''; if (mode === 'following') { let w = 0, l = 0; for (const b of done) for (const s of [b.top, b.bot]) if (mineSide(id, s)) s.winner ? w++ : l++; wl = `Followed ${w}–${l} · `; }
  const nf = fAny(u) && !(mode === 'following' && !u.fFol && !u.fWr?.length && !u.fTeam && !u.fDiv && !u.fWt && !u.fMat);
  const capU = u.bUpAll ? cards.length : 12, capD = u.bDoneAll ? done.length : 6;
  fetchColors(m, done.slice(0, Math.min(capD, 12))); // never the whole list: each batch of 8 redraws the screen, and Show all 604 meant ~75 redraws in a row, which froze the phone (Neil, 2026-12-15: "Clicking show all doesn't work") // finished bouts on screen without a color yet (replay too, so it looks like a real event; Neil, 2026-12-08: "formatting should match mats page")
  let body = fb;
  if (mode === 'following' && !has) body += `<div class="card" style="margin-top:12px">Follow a wrestler to see just their bouts here.<a class="fbtn" href="#e/${id}/event">Pick who to follow</a></div>`;
  else if (!m.bouts.length) body += `<div class="card" style="margin-top:12px"><b>Brackets aren’t posted yet.</b></div>`;
  else {
    if (!evOver(m)) body += `<div class="bsh"><b>Coming up</b><span>${cards.length} bout${cards.length === 1 ? '' : 's'} · soonest first</span></div>`
      + (cards.length ? `<div class="blist">${cards.slice(0, capU).map(c => c.h).join('')}${cards.length > capU ? `<button class="bmore" data-act="bmore" data-v="bUpAll">Show all ${cards.length} ›</button>` : ''}</div>` : `<div class="card mut">Nothing still to wrestle${nf ? ' for this filter' : ''}.</div>`);
    if (done.length || pendC.length) body += `<div class="bsh"><b>Done${mode === 'following' && isLiveDay(m) && !evOver(m) ? ' today' : ''}</b><span>${wl}${done.length + pendC.length} bout${done.length + pendC.length === 1 ? '' : 's'} · latest first</span></div><div class="blist">${pendC.map(c => c.h).join('')}${done.slice(0, capD).map(b => bcard(id, m, b, pos, mode)).join('')}${done.length > capD ? `<button class="bmore" data-act="bmore" data-v="bDoneAll">Show all ${done.length} ›</button>` : ''}</div>`;
  }
  const live = isLiveDay(m) && m.sched.length && !evOver(m);
  return shell({ ev: m.info.title, title: 'Bouts', meta: `${live ? '<span class="ldot"></span><b class="lvt">LIVE</b> · ' : ''}updated ${m.schedAt ? ago(m.schedAt) : ago(m.loadedAt || Date.now())}${live ? ` · ${Object.keys(queue(m)).length} mat${Object.keys(queue(m)).length === 1 ? '' : 's'}` : ''}`, tabs: true, id, active: 'bouts', body });
}

// 12 · Brackets
function bracketsTab(id, m) {
  const u = m.ui; const divs = m.divs.filter(d => d.brackets.length);
  if (!divs.length) return shell({ ev: m.info.title, title: 'Brackets', tabs: true, id, active: 'brackets', body: filterBar(id, m, 'brackets') + '<div class="card">Brackets are not posted on FloWrestling yet.</div>' });
  const fb = filterBar(id, m, 'brackets');
  if (u.fDiv && !u.fDiv.includes(u.div)) { const d0 = divs.find(d => u.fDiv.includes(d.name)); if (d0) u.div = d0.name; }
  u.div = divs.some(d => d.name === u.div) ? u.div : divs[0].name;
  const d = divs.find(x => x.name === u.div);
  const fo = u.nowMode === 'following', wr = !!u.fWr?.length;
  const who = p => (!(fo || wr) || (fo && folPick(id, u.fFol, p)) || (wr && wrPick(m, u.fWr, p.key))) && fIn(u.fTeam, p.team);
  const brs = d.brackets.filter(br => (!u.fWt || u.fWt.map(String).includes(String(br.weight))) && (!(fo || wr || u.fTeam) || entrants(m).some(p => entIn(p, br.weight, d.name) && who(p))));
  const seg = divs.length > 1 ? `<div class="seg">${divs.map(x => `<button class="${x.name === u.div ? 'on' : ''}" data-act="div" data-v="${E(x.name)}">${E(x.name)}</button>`).join('')}</div>` : '';
  const f = fol(id);
  // Weight column wide enough for the longest weight on the list ("132/138"), the same for every row so names line up.
  const lng = br => String(br.weight).length > 9, numL = Math.max(0, ...brs.filter(br => !lng(br)).map(br => String(br.weight).length)), numW = numL > 4 ? ` style="width:${numL + 1}ch"` : '';
  const rows = brs.map(br => {
    const bl = m.bouts.filter(b => b.bracketId === br.id && !b.bye); const left = bl.filter(b => !b.done).length;
    const mine = entrants(m).filter(p => entIn(p, br.weight, d.name) && followsW(id, p.key));
    const champ = plc(m, br.id).find(p => p.place === 1);
    return `<a class="hr" href="#e/${id}/wt/${br.id}">${lng(br) ? '' : `<span class="num"${numW}>${E(br.weight)}</span>`}<span class="o">${lng(br) ? E(br.weight) + ' ' : ''}${champ ? (lng(br) ? '<small>' : '') + E(champ.name) + ` <small>Champion · ${E(teamCode(m, champ.teamName))}</small>` + (lng(br) ? '</small>' : '') : `${lng(br) ? '<small>' : ''}${bl.length} bouts <small>${left ? left + ' still to wrestle' : 'all wrestled'}</small>${lng(br) ? '</small>' : ''}`}</span><span class="r">${mine.length ? `<span class="st">★ ${mine.length}</span> ` : ''}›</span></a>`;
  }).join('');
  return shell({ ev: m.info.title, title: 'Brackets', meta: `${brs.length === d.brackets.length ? d.brackets.length : brs.length + ' of ' + d.brackets.length} ${DUALS.is(m) ? 'bracket' : 'weight'}${d.brackets.length === 1 ? '' : 's'}`, tabs: true, id, active: 'brackets', body: fb + seg + (rows || '<div class="card mut">No weights match these filters.</div>') });
}
// 13 · One weight
// Drawn brackets (Neil, 2026-12-08: "The brackets tab needs to show drawn brackets like we did with the Davie app"; draft): the Davie
// layout — championship to the right, consolation mirrored to its left so swiping left runs down to 3rd place, the page opening on the
// championship side. Built from Flo's own links (winnerTo / loserTo), not from names.
function brTrees(m, brId) {
  const B = m.bouts.filter(b => b.bracketId === brId), by = Object.fromEntries(B.map(b => [b.id, b]));
  const isCons = b => /^consolation|3rd|third/i.test(b.round || '') || b.place === 3;
  const fin = B.find(b => b.place === 1 || b.round === 'Final');
  const third = B.find(b => b.place === 3 || /^3rd/i.test(b.placementLabel || '') || /^3rd/i.test(b.round || ''));
  const kid = (b, top, cons) => { const f = (m.feed[b.id] || []).find(x => !!x.top === !!top && x.how === 'winner' && by[x.b.id] && !!isCons(x.b) === cons); return f ? f.b : null; };
  const tree = (b, cons, seen = new Set()) => { if (!b || seen.has(b.id)) return null; seen.add(b.id); return { b, kids: [kid(b, true, cons), kid(b, false, cons)].map(k => k && tree(k, cons, seen)) }; };
  const used = new Set(); const mark = t => { if (!t) return; used.add(t.b.id); t.kids.forEach(mark); };
  const C = tree(fin, false), K = tree(third, true); mark(C); mark(K);
  const other = B.filter(b => !used.has(b.id) && b.place && b.place > 3).sort((a, b) => a.place - b.place).map(b => ({ b, kids: [null, null] }));
  return { C, K, other };
}
const brMeasure = (() => { let cx; return (txt, font) => { cx = cx || document.createElement('canvas').getContext('2d'); cx.font = font; return cx.measureText(txt).width; }; })();
function brLabel(m, b, pos) {
  if (b.bye) return 'Bye';
  if (b.done) return resultText(b);
  const p = pos[b.id];
  if (p && p.act?.activityStatus === 'live') return `LIVE · ${ML(p.mat)}`;
  const num = b.n != null && b.n !== '' ? `#${b.n}` : '';
  if (p) { const k = slot(m, p.mat, p.i); const e = k >= 2 ? etaFor(m, b, pos) : null; return [num, ML(p.mat), k === 1 ? (p.i === 0 ? 'up now' : 'on deck') : e && e.time ? etaShort(e) : ''].filter(Boolean).join(' · '); }
  const e = etaFor(m, b, pos); return [num, e && e.time && !/later/i.test(e.time) ? etaShort(e) : ''].filter(Boolean).join(' · ');
}
function brSvgM(id, m, root, endLabel, mir, pos) {
  if (!root) return '';
  const BX = brxOn(), RN = [], mineSide = (i, s) => brxMineG(i, s) || brxIs(i, s); // DC Wrestling (bracket extras): round names go to the bar that stays in view (data-rn), and the wrestler the bracket was opened from is drawn as a followed wrestler is
  const FF = getComputedStyle(document.body).fontFamily || 'system-ui', FN = `600 13px ${FF}`, FC = `700 10.5px ${FF}`, FL = `600 10.5px ${FF}`, FH = `800 10.5px ${FF}`;
  const U = 46, G = 14, TOP = BX ? 26 : 40; // room for the result between the two names (26: the round names are in the bar)
  // columns: leaves (furthest from the root) on the left
  const depth = t => t ? 1 + Math.max(0, ...t.kids.map(depth)) : 0, D = depth(root);
  const cols = Array.from({ length: D }, () => []);
  let cur = TOP;
  const place = (t, d) => { // returns {a, b}: the y of the top and bottom lines
    const ys = t.kids.map(k => { if (k) { const r = place(k, d + 1); return (r.a + r.b) / 2; } const y = cur; cur += U; return y; });
    if (!t.kids[0] && !t.kids[1]) cur += G;
    const r = { a: ys[0], b: Math.max(ys[1], ys[0] + 40) }; t.y = r; t.col = D - 1 - d; cols[t.col].push(t); return r;
  };
  place(root, 0);
  const side = (b, top) => { const s = top ? b.top : b.bot; if (s) return s; if (b.bye) return null; return feedLabel(m, b, top); };
  const nameTxt = s => s ? (s.tbd ? s.name : `${s.seed ? s.seed + ' ' : ''}${s.name}`) : '';
  const hdr = c => { const b0 = cols[c][0]?.b, r = b0?.round || ''; return b0?.place === 3 ? 'For 3rd' : b0?.place > 3 ? 'For ' + ord(b0.place) : /^consolation semi/i.test(r) ? 'Cons. semi' : r; };
  const CW = cols.map((L, c) => Math.ceil(Math.max(78, brMeasure(hdr(c).toUpperCase(), FH) * 1.12 + 10, ...L.flatMap(t => [true, false].map(tp => { const s = side(t.b, tp); return s ? brMeasure(nameTxt(s), FN) + (s.code ? brMeasure(' ' + s.code, FC) : 0) + 12 : 0; })), ...L.map(t => brMeasure(brLabel(m, t.b, pos), FL) + 16))));
  const win = root.b.done ? [root.b.top, root.b.bot].find(s => s?.winner) : null;
  const EW = Math.ceil(Math.max(86, brMeasure(endLabel.toUpperCase(), FH) * 1.12 + 10, win ? brMeasure(nameTxt(win), FN) + brMeasure(' ' + (win.code || ''), FC) + 12 : 0));
  const XS = [6]; CW.forEach((w, k) => XS.push(XS[k] + w)); const Wd = XS[D] + EW + 6;
  let H = TOP; cols.flat().forEach(t => H = Math.max(H, t.y.b)); H += 18;
  const fx = x => mir ? Wd - x : x; // mirrored: the same drawing flipped, text kept readable
  const line = (x1, y1, x2, y2, me) => `<line x1="${fx(x1)}" y1="${y1}" x2="${fx(x2)}" y2="${y2}" class="bl${me ? ' me' : ''}"/>`;
  const txt = (x, y, cls, body, href) => { const t = `<text x="${fx(x)}" y="${y}" class="${cls}"${mir ? ' text-anchor="end"' : ''}>${body}</text>`; return href ? `<a href="${href}">${t}</a>` : t; };
  const nm = (s, b, x, y) => {
    if (!s) return '';
    if (s.tbd) return txt(x + 4, y - 6, 'bn gh', E(s.name));
    const me = mineSide(id, s), c = wColor(id, s.key), cls = `bn${b.done ? (s.winner ? ' w' : ' l') : ''}${me ? ' me' : ''}`;
    return txt(x + 4, y - 6, cls, `${s.seed ? `<tspan class="bs">${E(s.seed)} </tspan>` : ''}<tspan${c ? ` style="fill:${c}"` : ''}>${E(s.name)}</tspan>${s.code ? `<tspan class="bc2"> ${E(s.code)}</tspan>` : ''}`, `#e/${id}/w/${encodeURIComponent(s.key)}`);
  };
  let g = '', hg = '';
  cols.forEach((L, c) => {
    const x = XS[c], w = CW[c];
    hg += `<text x="${fx(x + w / 2)}" y="14" text-anchor="middle" class="bh">${E(hdr(c).toUpperCase())}</text>`;
    if (BX) RN.push([fx(x), fx(x + w), hdr(c).toUpperCase()]);
    for (const t of L) {
      const b = t.b, me = [b.top, b.bot].some(s => s && !s.tbd && mineSide(id, s)), live = pos[b.id]?.act?.activityStatus === 'live';
      const sa = side(b, true), sb = side(b, false);
      g += line(x, t.y.a, x + w, t.y.a, me && sa && !sa.tbd && mineSide(id, sa)) + line(x, t.y.b, x + w, t.y.b, me && sb && !sb.tbd && mineSide(id, sb)) + line(x + w, t.y.a, x + w, t.y.b, me);
      g += nm(sa || (b.bye ? { tbd: true, name: 'Bye' } : null), b, x, t.y.a) + nm(sb || (b.bye ? { tbd: true, name: 'Bye' } : null), b, x, t.y.b);
      const lb = brLabel(m, b, pos);
      if (lb && !b.bye) g += `<a href="#e/${id}/bout/${b.id}"><text x="${fx(x + w - 6)}" y="${(t.y.a + t.y.b) / 2 + 4}" class="bl2${live ? ' lv' : ''}"${mir ? '' : ' text-anchor="end"'}>${E(lb)}</text></a>`;
    }
  });
  const fy = (root.y.a + root.y.b) / 2, X = XS[D];
  hg += `<text x="${fx(X + EW / 2)}" y="14" text-anchor="middle" class="bh">${E(endLabel.toUpperCase())}</text>`;
  if (BX) RN.push([fx(X), fx(X + EW), endLabel.toUpperCase()]);
  g += line(X, fy, X + EW, fy, win && mineSide(id, win)) + (win ? nm({ ...win, winner: true }, { done: true }, X, fy) : txt(X + 4, fy - 6, 'bn gh', E(endLabel)));
  return `<svg class="brd"${BX ? ` data-rn="${E(JSON.stringify(RN))}"` : ''} width="${Wd}" height="${H}" viewBox="0 0 ${Wd} ${H}">${BX ? '' : hg}${g}</svg>`;
}
// Full screen and pinch zoom, as in the Davie app (Neil, 2026-12-08: "same logic with consolation and championship sides, zoom and full page features")
function brFull(on) {
  document.documentElement.classList.toggle('brfull', !!on);
  let b = document.getElementById('brfsback');
  if (on && !b) { document.body.insertAdjacentHTML('beforeend', '<button type="button" id="brfsback" class="brfsback" aria-label="Back"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 5.5 8 12l6.5 6.5"/></svg></button>'); document.getElementById('brfsback').onclick = () => brFull(false); }
  if (!on && b) b.remove();
  brxLater();
}
// Pinch: the drawing scales itself about the point between the fingers, 35% to 200%; kept through refreshes, reset on another page
let BRZ = 1;
function brZoomApply() { document.querySelectorAll('.brsc .brrow').forEach(e => { e.style.zoom = BRZ === 1 ? '' : String(BRZ); }); brxLater(); }
(() => {
  let d0 = 0, z0 = 1, mx = 0, my = 0, C = null;
  const dist = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  document.addEventListener('touchstart', e => {
    if (e.touches.length !== 2 || !e.target.closest?.('.brsc')) return;
    C = e.target.closest('.brsc'); const r = C.getBoundingClientRect(); d0 = dist(e.touches); z0 = BRZ;
    mx = (e.touches[0].clientX + e.touches[1].clientX) / 2 - r.left; my = (e.touches[0].clientY + e.touches[1].clientY) / 2 - r.top;
  }, { passive: true });
  document.addEventListener('touchmove', e => {
    if (!d0 || !C || e.touches.length !== 2) return;
    e.preventDefault();
    const nz = Math.max(Math.min(0.35, z0), Math.min(2, z0 * dist(e.touches) / d0)), k = nz / BRZ; if (Math.abs(k - 1) < 0.01) return;
    const sl = C.scrollLeft, st = C.scrollTop; BRZ = nz; brZoomApply();
    C.scrollLeft = (sl + mx) * k - mx; C.scrollTop = (st + my) * k - my;
  }, { passive: false });
  document.addEventListener('touchend', e => { if (e.touches.length < 2) { d0 = 0; C = null; } }, { passive: true });
  document.addEventListener('touchcancel', () => { d0 = 0; C = null; }, { passive: true });
  window.addEventListener('hashchange', () => { brFull(false); if (!/\/wt\//.test(location.hash)) BRZ = 1; });
})();
// DC Wrestling bracket extras (audit gaps 38-39, mock board G). Only on a device with DC Wrestling on (ACC.team, html.dcw): everyone else's brackets are drawn exactly as before.
// 1 · Round names stay in view: they leave the drawing for a bar (.brrn) that sticks under the header (or a pane's title bar) while the bracket scrolls up and down,
//     follows the columns sideways and through zoom, and in full screen sits at the top of the screen. Below a place bracket's own heading the bar shows that bracket's rounds.
// 2 · A wrestler's path: a bracket opened from a wrestler's page (…/wt/<bracket>/p/<his key>) draws his lines and name as a followed wrestler's are, and opens on his latest bout;
//     opened any other way, a weight with exactly one followed wrestler opens on his latest bout.
const brxOn = () => typeof ACC !== 'undefined' && !!ACC.team && document.documentElement.classList.contains('dcw');
const brxMineG = (i, s) => mineSide(i, s);
let BRXP = null, BRXGO = '', brxRaf = 0; const BRXV = {};
const brxIs = (i, s) => !!BRXP && String(BRXP.id) === String(i) && !!s && !s.tbd && s.key === BRXP.k;
function brxPick(id, m, rest) { // called by the weight page before it draws: whose path, and his latest bout (the one still to wrestle, else the last one finished)
  BRXP = null; if (!brxOn()) return;
  const br = rest[0], inBr = m.bouts.filter(b => b.bracketId === br && !b.bye), has = (b, k) => [b.top, b.bot].some(s => s && !s.tbd && s.key === k);
  const h = route(), k0 = h[0] === 'e' && String(h[1]) === String(id) && h[2] === 'wt' && h[3] === br && h[4] === 'p' && h[5] ? h[5] : ''; // read from the address: wide screens hand the weight page the bracket alone
  let k = rest[1] === 'p' && rest[2] ? rest[2] : k0;
  if (k && inBr.some(b => has(b, k))) BRXP = { id, k };
  else { const ks = new Set(); for (const b of inBr) for (const s of [b.top, b.bot]) if (s && !s.tbd && s.key && mineSide(id, s)) ks.add(s.key); k = ks.size === 1 ? [...ks][0] : ''; }
  const bl = k ? inBr.filter(b => has(b, k)).sort((a, b) => (a.done ? 0 : 1) - (b.done ? 0 : 1) || (a.fin || 0) - (b.fin || 0) || (a.num || 0) - (b.num || 0)) : [], last = bl.find(b => !b.done) || bl[bl.length - 1];
  if (last) BRXV[br] = { id, k, bout: last.id }; else delete BRXV[br];
}
function brxLater() { if (brxRaf || !brxOn()) return; brxRaf = requestAnimationFrame(() => { brxRaf = 0; brxPlace(); }); }
function brxPlace() { // each bar, from its drawing as it sits on screen now: one name per column, centered in the part of the column in view, left out when that part is narrower than the name
  for (const bar of document.querySelectorAll('.brrn')) {
    const sc = bar.nextElementSibling, inn = bar.firstElementChild; if (!inn || !sc || !sc.classList.contains('brsc')) continue;
    const wp = bar.closest('.wp'), vs = wp || SC(), hd = wp && wp.querySelector('.wph');
    if (vs) { const t = ((hd ? hd.offsetHeight : 0) - (parseFloat(getComputedStyle(vs).paddingTop) || 0)) + 'px'; if (bar.style.getPropertyValue('--brxt') !== t) bar.style.setProperty('--brxt', t); }
    const br = bar.getBoundingClientRect(); if (!br.width) continue; // another pane's bracket is in full screen
    const bb = getComputedStyle(bar).position === 'fixed' ? document.getElementById('brfsback') : null, li = bb ? Math.max(0, bb.getBoundingClientRect().right + 8 - br.left) : 0; // full screen: names keep clear of the back button
    const cells = [], cuts = new Set();
    for (const sec of sc.querySelectorAll('.brrow>section')) {
      const svgs = [...sec.querySelectorAll('svg.brd[data-rn]')]; if (!svgs.length) continue;
      let cur = svgs[0]; for (const s of svgs) if (s.getBoundingClientRect().top <= br.bottom + 1) cur = s; // the drawing under the bar
      const r = cur.getBoundingClientRect(), k = r.width / (+cur.getAttribute('width') || 1); let rn = []; try { rn = JSON.parse(cur.dataset.rn) || []; } catch (e) {}
      for (const [a, b, nm] of rn) { const x0 = r.left - br.left + Math.min(a, b) * k, x1 = r.left - br.left + Math.max(a, b) * k; cells.push([x0, x1, nm]); cuts.add(Math.round(x0)); cuts.add(Math.round(x1)); }
    }
    const z = Math.max(0.35, Math.min(1, BRZ)); let h = ''; // zoomed out, the names shrink with the drawing, as they did inside it
    for (const x of cuts) if (x > li && x < br.width) h += `<i style="left:${x}px"></i>`;
    for (const [x0, x1, nm] of cells) { const v0 = Math.max(x0, li), v1 = Math.min(x1, br.width); if (v1 - v0 >= 12) h += `<b${x0 >= li - 0.5 && x1 <= br.width + 0.5 ? ' data-f="1"' : ''} style="left:${v0.toFixed(1)}px;width:${(v1 - v0).toFixed(1)}px"><u>${E(nm)}</u></b>`; }
    const key = z + '|' + h; if (bar._h === key) continue; bar._h = key;
    inn.style.fontSize = z === 1 ? '' : (10.5 * z).toFixed(2) + 'px'; inn.innerHTML = h;
    const ls = parseFloat(getComputedStyle(inn).fontSize) * 0.12 || 0; // the space after a name's last letter is not part of the name
    for (const b of inn.querySelectorAll('b')) { const u = b.firstChild, w = u.getBoundingClientRect().width - ls, av = b.getBoundingClientRect().width; if (w <= av + 0.5) continue;
      if (b.dataset.f && av / w >= 0.6) { u.style.transformOrigin = '0 50%'; u.style.transform = `scaleX(${(av / w * 0.98).toFixed(3)})`; } // a whole column in view always fits its own name inside the drawing: small type that runs a little wide is narrowed to it
      else b.style.visibility = 'hidden'; }
  }
}
function brxGo() { // the first view of a bracket with a path is on his latest bout; after that the view is the person's own (kept through refreshes as before)
  const hm = location.hash.match(/^#e\/([^/]+)\/wt\/([^/]+)/); if (!hm) { BRXGO = ''; return; }
  let br = hm[2]; try { br = decodeURIComponent(br); } catch (e) {}
  const sc = [...document.querySelectorAll('.brsc')].find(x => x.dataset.k === br), v = BRXV[br];
  if (!sc) { BRXGO = ''; return; } if (!v || BRXGO === location.hash) return;
  const as = [...sc.querySelectorAll('svg.brd a')], R = e => e.getBoundingClientRect(), mid = r => [r.left + r.width / 2, r.top + r.height / 2];
  const lab = as.find(a => a.getAttribute('href') === `#e/${v.id}/bout/${v.bout}`), wh = `#e/${v.id}/w/${encodeURIComponent(v.k)}`, own = as.filter(a => a.getAttribute('href') === wh);
  let nm = own[own.length - 1];
  if (lab && own.length) { const [lx, ly] = mid(R(lab)); nm = own.map(a => { const [x, y] = mid(R(a)); return [Math.hypot(x - lx, y - ly), a]; }).sort((p, q) => p[0] - q[0])[0][1]; }
  const els = [lab, nm].filter(Boolean); if (!els.length) return;
  const rs = els.map(R), L = Math.min(...rs.map(r => r.left)), Rt = Math.max(...rs.map(r => r.right)), T = Math.min(...rs.map(r => r.top)), B = Math.max(...rs.map(r => r.bottom));
  const full = document.documentElement.classList.contains('brfull'), vs = full ? sc : sc.closest('.wp') || SC(), sr = R(sc), vr = vs ? R(vs) : sr;
  sc.scrollLeft += (L + Rt) / 2 - (sr.left + sr.width / 2);
  if (vs) vs.scrollTop += (T + B) / 2 - (vr.top + vr.height * 0.45);
  BRXGO = location.hash;
}
function brxAfter() { if (!brxOn()) return; brxGo(); brxPlace(); }
document.addEventListener('scroll', () => brxLater(), true); // the page, a pane or the bracket itself moved (scroll doesn't bubble: capture)
window.addEventListener('resize', () => brxLater());
window.addEventListener('hashchange', () => { BRXGO = ''; });
function bracketDrawn(id, m, brId) {
  const { C, K, other } = brTrees(m, brId), pos = position(m);
  if (!C) return '';
  const BX = brxOn(); // DC Wrestling: the round-name bar, with the drawing in a box of its own so the bar stays only while the bracket is in view
  const cs = brSvgM(id, m, C, 'Champion', false, pos);
  const ks = K ? brSvgM(id, m, K, '3rd place', true, pos) : '';
  const os = other.map(o => `<div class="brmh">${E(o.b.round || ord(o.b.place) + ' place')}</div>` + brSvgM(id, m, o, (o.b.round || ord(o.b.place) + ' place').replace(/\s*match$/i, ''), true, pos)).join('');
  return `<button class="brfsb brfl" data-act="brfs" aria-label="Full screen"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7"/></svg></button>${BX ? '<div class="brxw"><div class="brrn"><div class="in"></div></div>' : ''}<div class="brsc" data-k="${E(brId)}"><div class="brrow">${ks || os ? `<section class="brk"><div class="brmh r">‹ Consolation</div>${ks}${os}</section>` : ''}<section class="brc"><div class="brmh">Championship ›</div>${cs}</section></div></div>${BX ? '</div>' : ''}`;
}
function weightPage(id, m, rest) {
  const br = m.br[rest[0]]; if (!br) return bracketsTab(id, m);
  const bl = m.bouts.filter(b => b.bracketId === rest[0] && !b.bye);
  const order = ['Prelim', 'Round of 64', 'Round of 32', 'Round of 16', 'Quarterfinal', 'Consolation', 'Semifinal', 'Consolation semi', 'Final'];
  const groups = {}; for (const b of bl) (groups[b.round || 'Bouts'] = groups[b.round || 'Bouts'] || []).push(b);
  const keys = Object.keys(groups).sort((a, b) => (order.indexOf(a) + 1 || 50) - (order.indexOf(b) + 1 || 50) || a.localeCompare(b));
  const pos = position(m);
  let body = '';
  const pl = plc(m, rest[0]);
  if (pl.length) body += `<h3>Placers</h3>` + pl.map(p => `<a class="hr" href="#e/${id}/w/${encodeURIComponent(key(p.name, p.teamName))}"><span class="wl w" style="width:34px">${E(p.label || ord(p.place))}</span><span class="o">${E(p.name)}${followsW(id, key(p.name, p.teamName)) ? ' ★' : ''} <small>${E(teamCode(m, p.teamName))}</small></span></a>`).join('');
  brxPick(id, m, rest); // DC Wrestling: whose path this drawing shows
  const view = m.ui.brView || 'draw', drawn = view === 'draw' ? bracketDrawn(id, m, rest[0]) : '';
  const sw = `<div class="seg brsw"><button class="${view === 'draw' ? 'on' : ''}" data-act="brview" data-v="draw">Bracket</button><button class="${view === 'list' ? 'on' : ''}" data-act="brview" data-v="list">Bout list</button></div>`;
  if (drawn) body = sw + drawn + body; else { body = sw + body;
  for (const k of keys) body += `<div class="rd">${E(k)}</div>` + `<div class="blist">${groups[k].sort((a, b) => a.num - b.num).map(b => bcard(id, m, b, pos)).join('')}</div>`; // the same card as Bouts (Neil, 2026-12-09: "Should the format of this bout list look like the other bout list screen?")
  }
  return shell({ ev: m.info.title, title: String(br.weight), meta: `${m.divs.length > 1 ? E(br.div) + ' · ' : ''}${bl.length} bouts · ${bl.filter(b => !b.done).length} still to wrestle`, back: [`e/${id}/brackets`, 'Brackets'], tabs: true, id, active: 'brackets', body });
}

// 14 · Scores
function scoresTab(id, m) {
  const u = m.ui; const g = m.scores;
  if (!g.length || !g.some(x => x.items.length)) return shell({ ev: m.info.title, title: 'Scores', tabs: true, id, active: 'scores', body: filterBar(id, m, 'scores') + `<div class="card">${evState(m) === 'final' ? 'No team scores at this event.' : 'Team scores are not on FloWrestling yet.'}</div>` });
  u.scoreGroup = g.some(x => x.id === u.scoreGroup) ? u.scoreGroup : (g.find(x => x.items.length) || g[0]).id;
  const cur = g.find(x => x.id === u.scoreGroup);
  const seg = g.length > 1 ? `<div class="seg">${g.map(x => `<button class="${x.id === u.scoreGroup ? 'on' : ''}" data-act="scoregroup" data-v="${E(x.id)}">${E(x.title)}</button>`).join('')}</div>` : '';
  const rows = cur.items.map(t => `<tr class="tap${followsT(id, t.teamName) ? ' me' : ''}" data-href="#e/${id}/t/${encodeURIComponent(t.teamName)}"><td class="n">${t.place}</td><td class="tn">${E(t.teamName)} <span class="mut">${E(teamCode(m, t.teamName))}</span></td><td class="p">${E(t.score)}</td></tr>`).join('');
  return shell({ ev: m.info.title, title: 'Scores', meta: REPLAY ? 'Replay: these are the final team scores' : E(cur.title), tabs: true, id, active: 'scores', body: filterBar(id, m, 'scores') + seg + `<table>${rows}</table>` });
}

// 15 · Matchup
// Live bout view (Neil, 2026-12-13: Mockups/Live bout v5, "I don't want the periods to collapse", "Don't put the score along the way"):
// while a bout is live, and after it if the Mac saw its moves, the Matchup page leads with a scoreboard bar and Flo's moves by period
const LVC = {};
function lvNow(id, m, b, pos) {
  const k = id + '|' + b.id, c = LVC[k] || (LVC[k] = {});
  if (!c.p && Date.now() - (c.t || 0) > 1500) {
    c.t = Date.now();
    c.p = FLO.liveBout?.(id, [pos?.act?.id, b.id, b.actId], b.n).then(v => { const j = JSON.stringify(v || null); if (j !== c.j) { c.j = j; c.v = v; if (route()[2] === 'bout') soft(); } }).catch(() => {}).finally(() => { c.p = null; });
  }
  return c.v || null;
}
const lvClock = r => clockNow({ clocks: { main: { tick: r.ck, status: r.cs } }, at: r.at });
const lvLive = r => r && r.st >= 20 && r.st <= 79;
// Flo's live feed closes a bout before its bracket has the result: until then the bout page takes winner, score and win type from the feed
// (Gore vs Smith, 157 final, Tiger Holiday Classic 2026-12-22: 7-3 and over, but still WINNER / LOSER)
const LVWT = { decision: 'DEC', 'major-decision': 'MD', 'technical-fall': 'TF', fall: 'F', forfeit: 'FOR', 'medical-forfeit': 'M FOR', 'medical-forfeit-loss': 'M FOR', 'm-medical-forfeit': 'M FOR', default: 'DEF', 'injury-default': 'INJ', disqualification: 'DQ', 'sudden-victory': 'SV', tiebreaker: 'TB' };
// Flo's bracket can also say a bout is done before it says who won (#658 Worrick 4-2 Dixon, same day: both read 2nd place)
function lvDone(m, b, r) {
  if ((b.done && (b.top?.winner || b.bot?.winner)) || !r || !(r.st === 90 || r.st === 100) || !(r.wi === 0 || r.wi === 1) || !b.top || !b.bot) return b;
  const i = flSide(m, b, r.n?.[r.wi], r.pid?.[r.wi]); if (i < 0) return b;
  const wt = LVWT[r.wt] || '', sc = j => r.s?.[j === i ? r.wi : 1 - r.wi], S = (s, j) => ({ ...s, winner: j === i, score: sc(j) });
  return { ...b, done: true, winType: wt, result: r.rt && /^(F|TF|DEF|INJ)$/.test(wt) ? `${wt} ${r.rt}` : wt, top: S(b.top, 0), bot: S(b.bot, 1) };
}
function lvBlock(id, m, b, r) {
  const ln = x => nm(x || '').slice(-1)[0] || '';
  // Flo's top/bottom may not be the bracket's: put each wrestler on his own side by last name
  const s0 = b.top && b.bot && r.n ? flSide(m, b, r.n[0], r.pid?.[0]) : -1, s1 = s0 >= 0 ? -1 : b.top && b.bot && r.n ? flSide(m, b, r.n[1], r.pid?.[1]) : -1;
  const sw = s0 === 1 || s1 === 0;
  const I = sw ? [1, 0] : [0, 1], live = lvLive(r) && !b.done;
  const col = i => MATC[r.c?.[I[i]]] || MATC[matCol(m, b, [b.top, b.bot][i])] || 'var(--mut)';
  const pts = e => e && !e[2] && !e[3] ? +e[1] || 0 : 0;
  const ctlI = r.ctl === 'top' ? I.indexOf(0) : r.ctl === 'bottom' ? I.indexOf(1) : -1;
  const lose = b.done ? (b.top?.winner ? 1 : b.bot?.winner ? 0 : -1) : -1;
  const side = (s, i) => { const sc = r.s?.[I[i]] ?? 0, right = i === 1, dim = lose === i;
    const n = `<div class="sbn">${s?.seed ? `<span class="sd">${E(s.seed)}</span>` : ''}<b>${s ? `<a href="${s.href ? E(s.href) : `#e/${id}/w/${encodeURIComponent(s.key)}`}"${s.oc ? ` onclick="${E(s.oc)}"` : ''}>${E(last(s.name))}</a>` : 'TBD'}</b>${live && ctlI === i ? '<span class="ct">TOP</span>' : ''}</div>`;
    const sub = `<div class="sbs">${E(s ? s.name.split(' ')[0] : '')}${s?.code ? ' · ' + E(s.code) : ''}</div>`;
    const t = `<div class="sbt">${n}${sub}</div>`, x = `<div class="sbx" style="color:${col(i)}">${E(sc)}</div>`;
    return `<div class="sbw ${right ? 'r' : 'l'}${dim ? ' dim' : ''}${s?.fit ? ' fit' : ''}" style="--c:${col(i)}${s?.fit ? `;--nw:${s.fit[0]};--sw:${s.fit[1]};--sdw:${s.fit[2]}px${s.fit[3] ? `;--nd:${s.fit[3]}px` : ''}` : ''}">${right ? x + t : t + x}</div>`; };
  const run = live && /^counting-(down|up)$/.test(r.cs || '');
  const pd = b.done ? E(r.per || 'Final') : live ? (run ? `<span class="rdot"></span>${E(r.per || '')}` : `P${E(r.pn || 1)} · STOPPED`) : E(r.per || '');
  let h = `<div class="sbar${live ? ' live' : ''}">${side(b.top, 0)}<div class="lmid"><div class="ck${run ? '' : ' stop'}"${live ? ` data-lck='${E(JSON.stringify({ ck: r.ck, cs: r.cs, at: r.at }))}'` : ''}>${E(live ? lvClock(r) : r.ck || '')}</div><div class="pd">${pd}</div></div>${side(b.bot, 1)}</div>`;
  if (live && r.inj) { const who = [b.top, b.bot][I.indexOf(r.inj[0])]; h += `<div class="lvinj">${E({ injury: 'Injury time', blood: 'Blood time', recovery: 'Recovery time' }[r.inj[1]] || 'Injury time')} · ${E(last(who?.name || ''))} · ${E(r.inj[2] || '')}</div>`; }
  h += lvAvatar(r, b, live, run, ctlI, lose, isGirls(m, b), i => { const c = r.c?.[I[i]]; return MATC[c] ? c : matCol(m, b, [b.top, b.bot][i]); }, I);
  h = `<div class="lvtop">${h}</div>`; // score, clock and avatar stay put while the moves scroll under them (Neil, 2026-12-22)
  if (b.done) { const w = b.top?.winner ? b.top : b.bot?.winner ? b.bot : null; const HOW = { F: 'by fall', FALL: 'by fall', DEC: 'by decision', D: 'by decision', MD: 'by major decision', TF: 'by tech fall', SV: 'in sudden victory', TB: 'in tiebreaker', UTB: 'in tiebreaker', FOR: 'by forfeit', FF: 'by forfeit', 'M FOR': 'by medical forfeit', DQ: 'by disqualification', INJ: 'by injury default', DFF: 'by default', DEF: 'by default' };
    const wt = String(b.winType || '').toUpperCase().trim(), sc = (r.s || []).map(Number);
    let rt = resultText(b).replace(/^(tech fall|major|dec|fall|sv|tb|utb|med\. forfeit|forfeit|default|dq)\s*/i, ''); // "Tech fall 2:22" read "by tech fall · fall 2:22" (CVYWA #1028, 2026-12-13)
    if (wt === 'TF' && sc.length === 2 && sc.some(x => x > 0) && !/\d+-\d+/.test(rt)) rt = `${Math.max(...sc)}-${Math.min(...sc)}${rt ? ' · ' + rt : ''}`;
    h += `<div class="lvfin">${w ? `${E(last(w.name))} won${HOW[wt] ? ' ' + HOW[wt] : ''}${rt && HOW[wt] ? ' · ' + E(rt) : ''}` : E(resultText(b))}</div>`; }
  // moves by period, in Flo's order; a +1 paired with the other side's notice (Penalty) shows as one move
  // periods by number: Flo's feeds say "2nd" and "Period 2" for the same period, and a scoreless period has no moves; every regulation
  // period up to the current one gets its heading (Neil, 2026-12-19: "period 1 is missing", #113 at Combat Christmas showed Period 2 twice)
  const pnum = x => { const t = String(x || '').trim().match(/^(?:period\s*|p)?(\d)(?:st|nd|rd|th)?(?:\s*period)?$/i); return t ? +t[1] : null; };
  const per = []; const gOf = lab => { const n = pnum(lab), k = n != null ? 'p' + n : 'x' + lab; let g = per.find(x => x.k === k); if (!g) per.push(g = { k, num: n, n: n != null ? 'Period ' + n : lab, rows: [] }); return g; };
  for (const mv of r.mv || []) gOf(mv[1]).rows.push(mv);
  if (live && r.per && (pnum(r.per) != null || !per.some(g => g.num == null))) gOf(r.per); // overtime: Flo's moves say "Overtime 1" while the bout says "SV"
  const topN = Math.max(0, +r.pn || 0, ...per.map(g => g.num || 0)); for (let n = 1; n <= Math.min(topN, 3); n++) gOf('Period ' + n);
  per.sort((a, c) => (a.num != null ? a.num : 9) - (c.num != null ? c.num : 9)); // stable: overtime (SV, TB) after regulation, in Flo's order
  // a bare +N / -N is the table adding or taking away points by hand (CVYWA #1024, 2026-12-13: a takedown moved from red to green read "+3 Penalty");
  // Penalty only when Flo pairs the points with a notice on the other wrestler (the pen argument)
  const chip = (e, i, pen) => { const plus = /^\+\d/.test(e[0]), minus = /^-\d/.test(e[0]), name = pen || (plus ? 'Points added' : minus ? 'Points removed' : e[0]), p = e[2] || e[3] ? '' : plus || minus ? e[0] : e[1] || '';
    return `<div class="k ${i ? 'r' : 'l'}${pen || e[2] ? ' pen' : ''}${e[3] ? ' ch' : ''}" style="--c:${col(i)}"><span class="n">${E(name)}</span><span class="p">${E(p)}</span></div>`; };
  const ck = sec => sec == null ? '' : `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
  const all = [0, 0]; (r.mv || []).forEach(mv => { all[I.indexOf(0)] += pts(mv[3]); all[I.indexOf(1)] += pts(mv[4]); });
  const full = all[0] === (r.s?.[I[0]] ?? 0) && all[1] === (r.s?.[I[1]] ?? 0); // period points only when the moves the Mac saw make up Flo's score
  for (const g of per) {
    const tot = [0, 0]; g.rows.forEach(mv => { tot[I.indexOf(0)] += pts(mv[3]); tot[I.indexOf(1)] += pts(mv[4]); });
    h += `<div class="lvph"><span class="a" style="color:${col(0)}">${full ? tot[0] : ''}</span><span>${E(g.n || '')}</span><span class="b" style="color:${col(1)}">${full ? tot[1] : ''}</span></div>`;
    for (const mv of g.rows) {
      const e = [mv[3 + I[0]], mv[3 + I[1]]];
      let L = '', R = '';
      if (e[0] && e[1] && /^\+\d/.test(e[0][0]) && e[1][2]) L = chip(e[0], 0, e[1][0]);
      else if (e[0] && e[1] && /^\+\d/.test(e[1][0]) && e[0][2]) R = chip(e[1], 1, e[0][0]);
      else { if (e[0]) L = chip(e[0], 0); if (e[1]) R = chip(e[1], 1); }
      h += `<div class="lvmv">${L || '<div></div>'}<div class="t">${ck(mv[2])}</div>${R || '<div></div>'}</div>`;
    }
  }
  return `<div class="lvb${live ? ' on' : ''}">${h}</div>`;
}
// Avatar under the scoreboard (Neil, 2026-12-13: Mockups/Live bout/Live bout - avatar set and sample pages, "publish it"):
// ready, neutral, who is on top (Flo's control), who won; drawn with green (or blue) on the left and red on the right, mirrored when red is on the left
// girls' set (Neil, 2026-12-13: "Add them to the app as is"): the bout's division says girls/women, or it says nothing and the event's name does
function isGirls(m, b) {
  const G = /\b(girls?|women'?s?|female|ladies)\b/i, B = /\b(boys?|men'?s?|male|co-?ed|mixed|open)\b/i, d = String(b.div || ''), t = String(m.info?.title || '');
  return B.test(d) ? false : G.test(d) ? true : G.test(t) && !B.test(t);
}
const AVPRE = new Set(), AVIMG = [];
function lvAvatar(r, b, live, run, ctlI, lose, girl, cname, I) {
  const c = [cname(0), cname(1)], ri = c.indexOf('red'), oi = 1 - ri;
  if (ri < 0 || !(c[oi] === 'green' || c[oi] === 'blue')) return '';
  const set = (girl ? 'g-' : '') + '|' + (c[oi] === 'blue' ? '-blue' : ''); if (!AVPRE.has(set)) { AVPRE.add(set); for (const x of ['ready', 'neutral', 'a-top', 'b-top', 'a-wins', 'b-wins']) { const im = new Image(); im.src = `img/av/${girl ? 'g-' : ''}${x}${c[oi] === 'blue' ? '-blue' : ''}.webp`; AVIMG.push(im); } } // every pose loaded ahead, so a change of pose never shows a gap
  const k = i => i === ri ? 'b' : 'a';
  let n;
  const fin = r.st === 90 || r.st === 100, wi = r.wi === 0 || r.wi === 1 ? I.indexOf(r.wi) : -1; // Flo's feed can say a bout is over before the bracket has the result
  if (b.done || fin) { const w = lose >= 0 ? 1 - lose : wi; if (w < 0) return ''; n = k(w) + '-wins'; }
  else if (live && ctlI >= 0) n = k(ctlI) + '-top';
  else if (!live || (!run && +(r.pn || 1) === 1 && !(r.mv || []).length && !+(r.s?.[0] || 0) && !+(r.s?.[1] || 0))) n = 'ready';
  else n = 'neutral';
  return `<div class="lvav"><img src="img/av/${girl ? 'g-' : ''}${n}${c[oi] === 'blue' ? '-blue' : ''}.webp" alt=""${ri === 0 ? ' class="fl"' : ''}></div>`;
}
setInterval(() => { if (document.hidden) return; document.querySelectorAll('[data-lck]').forEach(el => { try { el.textContent = lvClock(JSON.parse(el.dataset.lck)); } catch (e) {} }); }, 250);
function boutPage(id, m, rest) {
  const b0 = m.byId[rest[0]]; if (!b0) return nowTab(id, m);
  const pos = position(m)[b0.id]; let lv = lvNow(id, m, b0, pos);
  // a finished bout the Mac kept no live record of: its moves from the Mac's own records when they are on file (one-app plan stage 2, the "v:" answer),
  // asked once a visit and only after the live-record check came back empty; never while a bout is live or unfinished, never for a forfeit or a bye
  if (!lv && b0.done && !b0.bye && b0.top && b0.bot && !REPLAY && !(typeof RPX !== 'undefined' && RPX.is(id)) && FLO.SRC === 'mac' && FLO.book && LVC[id + '|' + b0.id]?.j === 'null' && !/FOR|FF|BYE/.test(String(b0.winType || '').toUpperCase())) {
    const v = FLO.book(id, b0.id, () => { if (route()[2] === 'bout') soft(); }).v;
    if (v && v.mvs === 1 && (v.mv || []).length) lv = { n: v.n, s: v.s, mv: v.mv, pn: v.pn, c: v.c, st: 100 };
  }
  const b = lvDone(m, b0, lv);
  const side = s => { if (!s) return { h: '<div class="nm">TBD</div>', today: '' }; const r = record(m, s.key);
    const today = wrestlerBouts(m, s.key).filter(x => x.done && x.id !== b.id).map(x => { const me = x.top?.key === s.key ? x.top : x.bot, o = opp(x, s.key); return `<div class="hr" style="display:block"><b style="font-size:12.5px;color:${me.winner ? 'var(--hi)' : 'var(--dim)'}">${me.winner ? 'W' : 'L'} ${E(resultText(x))}</b><small style="display:block;color:var(--mut);font-size:11px">${E(o?.name || '')} (${E(o?.code || '')}) · ${E(x.round || '')}</small></div>`; }).join('') || '<div class="mut">No other bouts at this event</div>';
    return { r, today, s }; };
  const A = side(b.top), B = side(b.bot);
  const h2h = b.top && b.bot ? m.bouts.filter(x => x.done && x.id !== b.id && [x.top?.key, x.bot?.key].includes(b.top.key) && [x.top?.key, x.bot?.key].includes(b.bot.key)) : [];
  const st = b.done ? `<span style="color:var(--hi)">${E(resultText(b))}</span>` : pos ? `<span style="color:var(--lblue)">${E(ML(pos.mat))} · ${liveTxt(pos.act) ? E(liveTxt(pos.act)) : lineLabel(m, pos.mat, pos.i).toLowerCase()}</span>` : 'waiting for a mat';
  const nm = (s, right) => s ? `<a href="#e/${id}/w/${encodeURIComponent(s.key)}" style="color:${wColor(id, s.key) || 'var(--hi)'};font-weight:800;font-size:16px;${right ? 'text-align:right' : ''}">${E(s.name)}${followsW(id, s.key) ? ' ★' : ''}<small style="display:block;font-size:12px;color:var(--mut);font-weight:600">${E(s.code)}${s.seed ? ' · seed ' + s.seed : ''}${b.done ? ' · ' + E(s.score ?? '') : ''}</small></a>` : '<span class="nm">To be decided</span>';
  const [win, lose] = nextPath(m, b);
  const lvOn = !!lv && (lvLive(lv) || (lv.mv || []).length > 0);
  const won = b.done && !!(b.top?.winner || b.bot?.winner); // no winner named yet: Winner / Loser, never a place for either
  const plc = won && ((b.round || '').toLowerCase() === 'final' || b.place > 1); // a placement bout that's over: these are final places, not a next bout (Neil, 2026-12-22)
  const nxt = lvOn ? `<h3>${plc ? 'Final place' : 'Next'}</h3><div class="lvnx">${won ? [b.top, b.bot].map((s, i) => `<div class="${i ? 'r' : ''}"><small>${E(last(s?.name || '').toUpperCase())}${plc || (s?.winner ? win : lose) === 'Out of the bracket' ? '' : ' NEXT'}</small>${E(s?.winner ? win : lose)}</div>`).join('') : `<div><small>WINNER</small>${E(win)}</div><div class="r"><small>LOSER</small>${E(lose)}</div>`}</div>` : '';
  const body = lvOn ? `<div class="lvh">${E(b.round || '')} · ${E(b.wt)}${b.n != null && b.n !== '' ? ' · Bout #' + E(b.n) : ''}${lv.mat ? ' · ' + E(FLO.normMat(lv.mat)) : ''}</div>${lvBlock(id, m, b, lv)}${nxt}${lvLive(lv) && !b.done ? '' : `
    <div id="mrec"></div>
    <h3>Head to head</h3>${h2h.length ? `<div class="blist">${h2h.map(x => bcard(id, m, x, position(m))).join('')}</div>` : '<div class="mut">No earlier meeting at this event</div>'}
    <h3>This Event</h3><div style="display:flex;gap:10px"><div style="flex:1;min-width:0">${A.today}</div><div style="flex:1;min-width:0">${B.today}</div></div>
    <div id="flolinks" class="mut" style="margin-top:14px"></div>`}` : `<div class="mut">${E(b.round || '')} · ${E(b.wt)}${b.n != null && b.n !== '' ? ' · Bout #' + E(b.n) : ''} · ${st}</div>
    <div class="vs">${nm(b.top)}<div class="x">VS</div>${nm(b.bot, true)}</div>
    <div class="stat">${[[b.top, A], [b.bot, B]].map(([s, X]) => s ? `<a href="#e/${id}/w/${encodeURIComponent(s.key)}"><b>${X.r ? X.r.w + '–' + X.r.l : '–'}</b><span>This Event</span></a>` : '<div><b>–</b><span>This Event</span></div>').join('')}</div>
    <div id="mrec"></div>
    ${b.done ? '' : `<div class="path"><b>Winner</b><span>${E(win)}</span></div><div class="path"><b>Loser</b><span>${E(lose)}</span></div>`}
    <h3>Head to head</h3>${h2h.length ? `<div class="blist">${h2h.map(x => bcard(id, m, x, position(m))).join('')}</div>` : '<div class="mut">No earlier meeting at this event</div>'}
    <h3>This Event</h3><div style="display:flex;gap:10px"><div style="flex:1;min-width:0">${A.today}</div><div style="flex:1;min-width:0">${B.today}</div></div>
    <div id="flolinks" class="mut" style="margin-top:14px"></div>`;
  setTimeout(() => floLinks(id, b), 0); setTimeout(() => recMatch(id, m, b), 0);
  return shell({ ev: m.info.title, title: 'Matchup', back: [history.length > 1 ? 'back' : `e/${id}/now`, 'Back'], tabs: true, id, active: 'bouts', body });
}
// Wrestler records (Neil, 2026-12-11; Mockups/Wrestler records): Flo's per-season stats and latest results, and RankWrestlers for NC high school,
// written by the Mac to /ev/<id>/rec/<personId> (tools/matside_records.py; Davie's saved data read only, the rest from Flo)
const RECC = {};
async function recGet(id, m, s) {
  const e = s && entrantOf(m, s.key), fid = s && (s.person || e?.person), pid = fid || (e ? nkey(e) : null); if (!pid) return null;
  const k = id + '|' + pid; if (!(k in RECC) || Date.now() - RECC[k].t > 300000) { const c = RECC[k] = { t: Date.now(), p: FLO.rec(id, pid) }; c.p.then(v => { c.v = v; c.done = 1; }); }
  const v = await RECC[k].p; return v ? { ...v, pid: fid || null } : null;
}
// record key for a wrestler with no Flo profile, the same as the Mac's (matside_records.py nkey)
const nkey = e => 'n_' + `${e.name}|${e.team}`.replace(/[.$#\[\]\/]/g, '_');
function recNow(id, m, s) { const e = entrantOf(m, s.key), pid = s.person || e?.person || (e ? nkey(e) : ''), c = RECC[id + '|' + pid]; if (!pid) return false; /* nothing to look up (a dual team's name, 2026-12-14): asking again on every draw froze the page */ return c && c.done ? (c.v ? { ...c.v, pid: s.person || e?.person || null } : false) : undefined; }
function recPlus(v, m, k) { // Flo's saved season rows plus this event's bouts it doesn't hold yet
  if (!v?.c?.length || !k) return v?.c || [];
  const d0 = String(m.info.start || '').slice(0, 10), d1 = String(m.info.end || m.info.start || '').slice(0, 10), e = (v.e || []).find(e => e.d && ((e.d >= d0 && e.d <= d1) || (e.n === m.info.title && Math.abs(new Date(e.d) - new Date(d0)) < 4 * 864e5)));
  const cur = seaOf(d0), lv = v.c.find(x => x[0] === cur)?.[1] || 'high-school';
  return careerPlus(v.c, cur, lv, e ? (e.r?.length ? e.r.map(r => xcKey(r[1], r[0])) : '*') : [], evDone(m, k).map(x => [x.o?.name, x.me.winner ? 'W' : 'L', String(x.b.winType || '').toUpperCase()]));
}
function recSum(v, m, k) {
  const c = recPlus(v, m, k), cur = c[0]?.[0], sea = c.filter(x => x[0] === cur);
  const add = (L, i) => L.reduce((t, x) => t + (+x[i] || 0), 0);
  const sw = add(sea, 2), sl = add(sea, 3), bon = add(sea, 4) + add(sea, 5) + add(sea, 6);
  const d0 = String(m.info.start || '').slice(0, 10), d1 = String(m.info.end || m.info.start || '').slice(0, 10);
  const ev = (v.e || []).filter(e => e.r?.length && !(e.d && e.d >= d0 && e.d <= d1)); // this event's bouts are already on the page; events Flo lists without results (since records VER 2) left out (CVYWA, 2026-12-13: Cruz Mejia's Record box threw)
  return { cur, season: c.length ? `${sw}–${sl}` : null, career: c.length ? `${add(c, 2)}–${add(c, 3)}` : null, bonus: bon + add(sea, 7) ? Math.round(100 * bon / (bon + add(sea, 7))) + '%' : null, ev, rw: v.rw };
}
const WTX = { F: 'Fall', DEC: 'Dec', MD: 'Maj', TF: 'TF', FOR: 'Forfeit', SV: 'SV', TB: 'TB', DQ: 'DQ', INJ: 'Inj', DFF: 'Default' };
const recHow = r => [WTX[r[3]] || r[3], r[4]].filter(Boolean).join(' ');
const shortEv = n => String(n || '').replace(/\bMiddle School\b/g, 'MS').replace(/\bHigh School\b/g, 'HS').replace(/\bChampionships?\b/g, 'Champ').replace(/\bConference\b/g, 'Conf').replace(/\bInvitational\b/g, 'Inv');
const evDate = d => { if (!d) return ''; const x = new Date(d + 'T12:00:00'); return x.toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(x.getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {}) }); };
async function recFill(id, m, p) {
  const v = await recGet(id, m, p), el = document.getElementById('recbox'); if (!el || !v) return;
  const S = recSum(v, m, p.key), fl = `https://www.flowrestling.org/people/${v.pid}`, rwl = S.rw?.id ? `https://www.rankwrestlers.com/wrestler/${S.rw.id}` : '';
  const pf = `#e/${id}/pf/${encodeURIComponent(p.key)}`; // every record tile opens his profile (Neil, 2026-12-12)
  const t = (val, lab, sub) => `<a href="${pf}"><b>${E(val)}</b><span>${E(lab)}</span>${sub ? `<small>${E(sub)}</small>` : ''}</a>`;
  const tiles = [S.season && t(S.season, S.cur, ''), S.rw && t('#' + S.rw.k, [S.rw.c, S.rw.w].filter(Boolean).join(' · '), 'RankWrestlers'), S.career && t(S.career, 'Career', ''), S.bonus && t(S.bonus, 'Bonus wins', S.cur)].filter(Boolean);
  if (!tiles.length && !S.ev.length) { el.innerHTML = `<div class="rkh"><h3>Record</h3><span><a href="${pf}">Profile ›</a></span></div><div class="mut">No results on Flo</div>`; return; }
  let h = `<div class="rkh"><h3>Record</h3><span><a href="${pf}">Profile ›</a></span></div>`;
  if (tiles.length) h += `<div class="rkg" style="--n:${tiles.length}">${tiles.join('')}</div>`;
  if (S.ev.length) h += `<h3>Earlier results</h3>` + S.ev.slice(0, 2).map(e => `<div class="rv"><div class="rvh"><b>${E(e.n)}</b><span>${E(evDate(e.d))}</span></div>${e.r.map(r => `<div class="rr ${r[0] === 'W' ? 'w' : 'l'}"><i>${r[0]}</i><span class="o">${E(r[1] || 'Forfeit')}<small>${E(String(r[2] || '').toUpperCase())}</small></span><span class="h">${E(recHow(r))}</span><span class="rw">${E(r[6])}</span></div>`).join('')}</div>`).join('');
  el.innerHTML = h; fadeCut();
}
async function recMatch(id, m, b) {
  const [a, c] = await Promise.all([recGet(id, m, b.top), recGet(id, m, b.bot)]), el = document.getElementById('mrec'); if (!el || (!a && !c)) return;
  const A = a && recSum(a, m, b.top?.key), C = c && recSum(c, m, b.bot?.key);
  const cell = (X, f, sub) => { const v = X && X[f]; return `<b class="${v ? '' : 'dim'}">${v ? E(v) : '–'}${v && sub && X[sub] ? `<small>${E(X[sub])}</small>` : ''}</b>`; };
  const row = (lab, f, sub) => (A?.[f] || C?.[f]) ? `<div class="row">${cell(A, f, sub)}<span>${lab}</span>${cell(C, f, sub)}</div>` : '';
  const rk = X => X?.rw ? Object.assign(X, { rank: '#' + X.rw.k, rsub: [X.rw.c, X.rw.w].filter(Boolean).join(' · ') }) : X; rk(A); rk(C);
  let h = row('Season', 'season', 'cur') + row('Rank', 'rank', 'rsub') + row('Career', 'career') + row('Bonus wins', 'bonus');
  if (h) h = `<h3>Records</h3><div class="mrk">${h}</div>`;
  const last = X => { const e = X?.ev?.[0]; return e ? `<div class="t">${E(shortEv(e.n))}<small>${E(evDate(e.d))}</small></div>${e.r.slice(0, 5).map(r => `<div class="x ${r[0] === 'W' ? 'w' : 'l'}">${[r[0], r[1] ? r[1].split(' ').slice(-1)[0] : '', recHow(r) || (r[1] ? '' : 'Forfeit')].filter(Boolean).map(E).join(' · ')}</div>`).join('')}` : `<div class="t">Before this event</div><div class="x l">None on Flo</div>`; };
  if (A?.ev.length || C?.ev.length) h += `<h3>Last results</h3><div class="mlr"><div class="c">${last(A)}</div><div class="c">${last(C)}</div></div>`;
  el.innerHTML = h; fadeCut();
}
async function floLinks(id, b) { // Flo profile links for earlier seasons, from Flo's bout detail
  try { const d = await FLO.boutDetail(id, b.id); const urls = []; (function w(o) { if (!o || typeof o !== 'object') return; for (const [k, v] of Object.entries(o)) { if (typeof v === 'string' && /flowrestling\.org\/(people|athletes|wrestlers|profile)/i.test(v)) urls.push(v); else w(v); } })(d);
    const el = document.getElementById('flolinks'); if (el && urls.length) el.innerHTML = 'Earlier seasons: ' + [...new Set(urls)].slice(0, 2).map((u, i) => `<a href="${E(u)}" target="_blank" rel="noopener">${E([b.top?.name, b.bot?.name][i] || 'Profile')} on Flo ›</a>`).join(' · ');
  } catch (e) {}
}

// 16 · Wrestler
function wrestlerPage(id, m, rest) {
  const k = rest[0]; const p = entrantOf(m, k) || { name: k.split('|')[0], team: k.split('|')[1], key: k };
  const bl = wrestlerBouts(m, k), r = record(m, k), nx = bl.find(b => !b.done), pos = position(m), on = followsW(id, k);
  const place = placeOf(m, k);
  const wb = `data-act="wbouts" data-v="${E(k)}"`, brk = bl[0]?.bracketId; // tiles open his bouts and his bracket (Neil, 2026-12-11)
  let body = `<div class="stat"><a href="#" ${wb}><b>${r.w}–${r.l}</b><span>This Event</span></a>${brk ? `<a href="#e/${id}/wt/${brk}${brxOn() ? '/p/' + encodeURIComponent(k) : ''}">` : '<div>'}<b>${p.seed || '–'}</b><span>Seed</span>${brk ? '</a>' : '</div>'}<a href="#" ${wb}><b>${r.f}</b><span>Falls</span></a></div>`;
  if (nx) { const o = opp(nx, k), ps = pos[nx.id]; const [win, lose] = nextPath(m, nx);
    body += `<a class="nb" style="display:block;color:inherit;font-weight:inherit" href="#e/${id}/bout/${nx.id}"><div class="k">Next</div><div style="font-size:17px;font-weight:800;margin:4px 0;color:var(--hi)">${E(nx.round || 'Bout')}${nx.n != null && nx.n !== '' ? ' #' + E(nx.n) : ''}${ps ? ' · ' + E(ML(ps.mat)) + ' · ' + (liveTxt(ps.act) ? E(liveTxt(ps.act)) : lineLabel(m, ps.mat, ps.i).toLowerCase()) : ''}</div><div class="mut">vs ${o ? E(o.name) + ' (' + E(o.code) + ')' : 'to be decided'} · Matchup ›</div>
      <div class="path" style="margin-top:8px"><b>Win</b><span>${E(win)}</span></div><div class="path"><b>Lose</b><span>${E(lose)}</span></div></a>`; }
  else if (place) body += `<div class="nb"><div class="k">Finished</div><div style="font-size:17px;font-weight:800;margin-top:4px;color:var(--hi)">${E(place)}</div></div>`;
  const done = bl.filter(b => b.done);
  body += `<h3>This Event</h3>` + (done.length ? done.map(b => { const me = b.top?.key === k ? b.top : b.bot, o = opp(b, k); return `<a class="hr" href="#e/${id}/bout/${b.id}"><span class="wl ${me.winner ? 'w' : 'l'}">${me.winner ? 'W' : 'L'}</span><span class="o">${E(o?.name || '')} <small>${E(o?.code || '')} · ${E(b.round || '')} #${E(b.n)}</small></span><span class="r">${E(resultText(b))}</span></a>`; }).join('') : '<div class="mut">No bouts wrestled yet</div>');
  body += `<button class="${on ? 'btn' : 'fbtn'}" data-act="followw" data-v="${E(k)}">${on ? '★ Following' : '☆ Follow'}</button>`;
  if (on) { const c = wColor(id, k); body += `<button class="skip" data-act="wcolor" data-v="${E(k)}"><i class="cdi" style="background:${c || 'var(--lblue)'}"></i> Color in lineups: ${c ? E(WCOLORS.find(x => x[1] === c)?.[0] || 'Custom') : 'Standard'} ›</button>`; }
  // his full profile from the wrestler index on the same page (Neil, 2026-12-17: "when I click a wrestler in MatSideLIVE, I wanna see their profile fully");
  // the Flo record only when the index has no answer (offline, or a wrestler it can't place)
  const ix = ixNow(id, p);
  if (ix) body += `<h3 style="margin-top:18px">Profile</h3>` + ixBody(ix, ix.k, { id, m, p });
  else if (ix === undefined) body += `<h3 style="margin-top:18px">Profile</h3><div class="load">Loading…</div>`;
  else { body += `<div id="recbox"><div class="rkh"><h3>Record</h3><span><a href="#e/${id}/pf/${encodeURIComponent(p.key)}">Profile ›</a></span></div></div>`; setTimeout(() => recFill(id, m, p), 0); }
  const status = nx ? 'still alive' : place || (bl.length ? 'done' : '');
  return shell({ ev: m.info.title, title: p.name, label: 'Wrestler', meta: `${E(p.team)} · ${E(p.wt || '')}${p.aw ? ` · weighed in ${E(String(p.aw))}` : ''}${(() => { const d = [...new Set((p.ents || []).map(x => x.div).filter(Boolean))].sort(divCmp); return d.length > 1 ? ' · ' + d.map(x => E(divShort(x))).join(', ') : ''; })()}${status ? ' · ' + E(status) : ''}`, back: ['back', 'Back'], tabs: true, id, active: 'brackets', body });
}

// Wrestler profile (Neil, 2026-12-12: "a wrestler profile page with as much data as we can fit onto it, not for current event, but as much history
// as we have"; board Mockups/Wrestler profile). From the Mac's record (/ev/<id>/rec/<personId>, or n_<name|team> with no Flo profile): Flo's
// per-season stats, every event on his Flo profile (results where Flo shows them, W/L marks where it hides them), hometown, class year,
// RankWrestlers. Every tile and row opens its own place (Neil: "Yes, build it now").
const GRD = { Fr: 'Freshman', So: 'Sophomore', Jr: 'Junior', Sr: 'Senior' };
const LVL = { 'high-school': 'HS', youth: 'Youth', other: 'Other', college: 'College', 'middle-school': 'MS' };
const seaOf = d => { if (!d) return ''; const y = +d.slice(0, 4), mo = +d.slice(5, 7); return mo >= 8 ? `${y}-${String(y + 1).slice(2)}` : `${y - 1}-${String(y).slice(2)}`; };
const pfOpen = (m, k) => (m.ui.pfo || {})[k] ?? m.ui.pfo0?.includes(k);
function profilePage(id, m, rest) {
  const k = rest[0], p = entrantOf(m, k) || { name: k.split('|')[0], team: k.split('|')[1], key: k }, on = followsW(id, k);
  if (ixNow(id, p) !== 0 && ixNow(id, p) !== null) return wrestlerPage(id, m, rest); // the full profile is on his wrestler page; this Flo-only page is the fallback
  const v = recNow(id, m, p);
  if (v === undefined) recGet(id, m, p).then(() => { if (route()[2] === 'pf') soft(); });
  const fpid = v?.pid || p.person, fl = fpid ? `https://www.flowrestling.org/people/${fpid}` : '', rw = v?.rw, rwl = rw?.id ? `https://www.rankwrestlers.com/wrestler/${rw.id}` : '';
  const C = recPlus(v, m, k), add = (L, i) => L.reduce((t, x) => t + (+x[i] || 0), 0), cur = C[0]?.[0], sea = C.filter(x => x[0] === cur);
  const W = add(C, 2), L = add(C, 3), F = add(C, 4), T = add(C, 5), MJ = add(C, 6), D = add(C, 7), O = Math.max(0, W - F - T - MJ - D);
  const sw = add(sea, 2), sl = add(sea, 3);
  const yr = v?.y, endY = new Date().getMonth() >= 7 ? new Date().getFullYear() + 1 : new Date().getFullYear(), g = rw?.g ? GRD[rw.g] || rw.g : yr ? (n => n >= 9 && n <= 12 ? GRD[['Fr', 'So', 'Jr', 'Sr'][n - 9]] : n >= 1 && n < 9 ? `Grade ${n}` : '')(12 - (yr - endY)) : '';
  let b = `<div class="pfid"><div class="l1">${[E(schoolName(p.team)), E(p.wt || ''), g && E(g), yr && `Class of ${yr}`].filter(Boolean).join(' · ')}</div>${v?.h ? `<div class="l2">${E(v.h)}</div>` : ''}
    <div class="src">${fl ? `<a href="${fl}" target="_blank" rel="noopener">FLO PROFILE</a>` : '<span class="no">FLO PROFILE</span>'}${rwl ? `<a href="${rwl}" target="_blank" rel="noopener">RANKWRESTLERS</a>` : ''}</div>
    <div class="pfb"><button class="${on ? 'on' : ''}" data-act="followw" data-v="${E(k)}">${on ? '★ Following' : '☆ Follow'}</button><button data-act="wbouts" data-v="${E(k)}">This Event ›</button></div></div>`;
  if (v === undefined) return shell({ ev: m.info.title, title: p.name, label: 'Profile', back: ['back', 'Back'], tabs: true, id, active: 'brackets', body: b + '<div class="mut" style="text-align:center;margin-top:20px">Loading…</div>' });
  // record tiles
  const tl = [];
  if (C.length) tl.push(`<a href="#" data-act="pfgo" data-v="pf-s-${cur}"><b>${sw}–${sl}</b><span>${E(cur)}</span><small>${E(sea.map(x => LVL[x[1]] || x[1]).join(' · '))}</small></a>`);
  else if (rw?.r) tl.push(`<a href="${rwl}" target="_blank" rel="noopener"><b>${E(rw.r)}</b><span>This season</span><small>HS</small></a>`);
  if (C.length) tl.push(`<a href="#" data-act="pfgo" data-v="pf-sea"><b${recW(W + '–' + L)}>${W}–${L}</b><span>Career</span><small>since ${E(C[C.length - 1][0].slice(0, 4))}</small></a>`);
  if (rw) tl.push(`<a href="${rwl}" target="_blank" rel="noopener"><b>#${E(rw.k)}</b><span>NC ${E([rw.c, rw.w].filter(Boolean).join(' '))}</span><small>RankWrestlers</small></a>`);
  if (W) tl.push(`<a href="#" data-act="pfgo" data-v="pf-how"><b>${Math.round(100 * (F + T + MJ) / Math.max(1, W - O))}%</b><span>Bonus</span><small>career</small></a>`);
  if (tl.length) b += `<div class="pfsec"><b>Record</b></div><div class="pftg" style="--n:${tl.length}">${tl.join('')}</div>`;
  // past results against wrestlers in his bracket today
  const ev = (v?.e || []).filter(e => e.n), mates = entrants(m).filter(x => x.key !== k && (p.ents || [p]).some(q => entIn(x, q.wt, q.div)));
  const nm = s => String(s || '').toLowerCase().replace(/[^a-z ]/g, '').trim(), byN = new Map(mates.map(x => [nm(x.name), x]));
  const oppLink = (name, code) => { const x = byN.get(nm(name)) || entrants(m).find(y => nm(y.name) === nm(name)); return x ? `<a href="#e/${id}/pf/${encodeURIComponent(x.key)}">${E(name)}</a>` : E(name || 'Forfeit'); };
  const td = []; for (const e of ev) for (const r of e.r || []) if (byN.has(nm(r[1]))) td.push([r, e]);
  if (td.length) b += `<div class="pfsec"><b>Against this bracket</b></div><div class="pfe">` + td.map(([r, e]) => `<div class="pfr ${r[0] === 'W' ? 'w' : 'l'}"><i>${r[0]}</i><span class="o">${oppLink(r[1])}<small>${E(String(r[2] || '').toUpperCase())}</small><em>${E(shortEv(e.n))} · ${E(evDate(e.d))}</em></span><span class="h">${E(recHow(r))}</span></div>`).join('') + '</div>';
  // how he wins (career)
  if (W) { const cols = [['F', F, 'Fall', 'var(--hw1,#3b82f6)'], ['TF', T, 'Tech', 'var(--hw2,#60a5fa)'], ['MD', MJ, 'Major', 'var(--hw3,#93c5fd)'], ['DEC', D, 'Dec', 'var(--hw4,#cbd5e1)'], ['O', O, 'Other', 'var(--hw5,#475569)']]; // a color scheme may set --hw1…5 (theme.js); unset, these are the colors they always were
    b += `<div class="pfsec pfa" id="pf-how"><b>How he wins</b><span>${W} wins</span></div><div class="pfwt"><div class="bar">${cols.filter(c => c[1]).map(c => `<i style="flex:${c[1]};background:${c[3]}"></i>`).join('')}</div><div class="lg">${cols.map(c => `<button class="${m.ui.pfw === c[0] ? 'on' : ''}" data-act="pfwin" data-v="${c[0]}"><b>${c[1]}</b><span><em style="background:${c[3]}"></em>${c[2]}</span></button>`).join('')}</div></div>`; }
  // season by season
  if (C.length) b += `<div class="pfsec pfa" id="pf-sea"><b>Season by season</b></div><div class="pfst"><div class="r h"><span>SEASON</span><span>LEVEL</span><span>W–L</span><span>F</span><span>TF</span><span>MD</span><span>DEC</span></div>${C.map(x => `<a class="r${x[0] === cur ? ' cur' : ''}" href="#" data-act="pfgo" data-v="pf-s-${x[0]}"><span>${E(x[0])}</span><span>${E(LVL[x[1]] || x[1])}</span><b>${x[2]}–${x[3]}</b><span>${x[4]}</span><span>${x[5]}</span><span>${x[6]}</span><span>${x[7]}</span></a>`).join('')}</div>`;
  // events by season
  if (ev.length) {
    if (!m.ui.pfo0 || m.ui.pfk !== k) { m.ui.pfk = k; m.ui.pfo = {}; m.ui.pfo0 = ev.filter(e => e.r?.length).slice(0, 2).map(e => e.d + e.n); }
    const wf = m.ui.pfw, keep = r => !wf || (wf === 'O' ? r[0] === 'W' && !['F', 'TF', 'MD', 'DEC'].includes(r[3]) : r[0] === 'W' && r[3] === wf);
    const list = wf ? ev.filter(e => (e.r || []).some(keep)) : ev, groups = new Map();
    for (const e of list) { const s0 = seaOf(e.d); if (!groups.has(s0)) groups.set(s0, []); groups.get(s0).push(e); }
    b += `<div class="pfsec"><b>Events</b><span>${wf ? `<button class="pfclr" data-act="pfwin" data-v="${wf}">${E({ F: 'Falls', TF: 'Tech falls', MD: 'Majors', DEC: 'Decisions', O: 'Other wins' }[wf])} ✕</button>` : `${ev.length} on Flo`}</span></div>`;
    for (const [s0, L0] of groups) { const cs = C.filter(x => x[0] === s0), rec0 = cs.length ? ` · ${add(cs, 2)}–${add(cs, 3)}` : '';
      b += `<div class="pfsea pfa" id="pf-s-${E(s0)}">${E(s0)}<span>${L0.length} event${L0.length > 1 ? 's' : ''}${rec0}</span></div>`;
      for (const e of L0) { const rows = (e.r || []).filter(keep), ek = e.d + e.n, op = wf ? true : pfOpen(m, ek), dt = e.d ? new Date(e.d + 'T12:00:00') : null;
        const w = (e.r || []).filter(r => r[0] === 'W').length, l = (e.r || []).length - w, wt = (e.r || [])[0]?.[6];
        const right = e.r?.length ? `<span class="prc">${w}–${l}</span>` : '';
        b += `<div class="pfe"><${rows.length ? `button data-act="pfev" data-v="${E(ek)}"` : 'div'} class="eh"><span class="d">${dt ? dt.toLocaleDateString('en-US', { month: 'short' }) : ''}<b>${dt ? dt.getDate() : ''}</b></span><span class="n">${E(e.n)}${wt ? `<small>${E(wt)}</small>` : ''}</span><span class="x">${right}</span><span class="ch">${rows.length ? (op ? '▾' : '›') : ''}</span></${rows.length ? 'button' : 'div'}>`;
        if (op) b += rows.map(r => `<div class="pfr ${r[0] === 'W' ? 'w' : 'l'}"><i>${r[0]}</i><span class="o">${oppLink(r[1])}<small>${E(String(r[2] || '').toUpperCase())}</small>${r[5] ? `<em>${E(r[5])}</em>` : ''}</span><span class="h">${E(recHow(r))}</span></div>`).join('');
        b += '</div>'; } }
  }
  if (!v || (!C.length && !ev.length && !rw)) b += `<div class="mut" style="text-align:center;margin-top:18px">No history found yet</div>`;
  return shell({ ev: m.info.title, title: p.name, label: 'Profile', back: ['back', 'Back'], tabs: true, id, active: 'brackets', body: `<div class="pf">${b}</div>` });
}

// Wrestler lookup: any wrestler in the wrestler index, no event needed (Neil, 2026-12-14: "Can we also create a wrestler look up? That won't
// require loading an event and can just leverage the wrestler index"). The index stays on the Mac (matside_lookup.py): the phone writes
// /wl/<uid> {q} or {id} and the Mac answers in /wlr/<uid> within about a second. Pages are kept for this visit.
let WL = { q: '', res: null, busy: false, err: '', t: 0, pg: {}, open: {}, from: '' };
async function wlAsk(o) { // the Mac's answer, or null after 12 s
  const me = typeof ACC !== 'undefined' && ACC.me && ACC.me(); if (!me) return null;
  try {
    const w = await ACC.write('PUT', `/wl/${me.uid}`, { ...o, at: { '.sv': 'timestamp' } });
    const at = w && typeof w.at === 'number' ? w.at : await ACC.write('GET', `/wl/${me.uid}/at`);
    for (const t0 = Date.now(); Date.now() - t0 < 12e3;) {
      await new Promise(r => setTimeout(r, 400));
      const r = await ACC.write('GET', `/wlr/${me.uid}`).catch(() => null);
      if (r && r.at === at) return r;
    }
  } catch (e) {}
  return null;
}
// One wrestler followed twice under two Flo profiles (Harris: Davie and Combat Athletics; Logan: North Davie and "Logan Wagstaff (130)"):
// follows with the same name ask the Mac's index whether their Flo ids are one wrestler, and those become one follow (the first one's
// name and color, the other ids kept in pids so every event still matches him). Asked once a day per set of names (Neil, 2026-12-19).
const fwName = n => String(n || '').replace(/\s*\(\d+\)\s*$/, '').trim().toLowerCase();
async function folDedupe() {
  const st = Store.get(), G = {};
  for (const g of st.fw || []) if (g.pid && !g.pending) (G[fwName(g.name)] = G[fwName(g.name)] || []).push(g);
  const groups = Object.values(G).filter(L => L.length > 1); if (!groups.length) return;
  const sig = groups.map(L => L.map(g => g.pid).sort().join(',')).sort().join('|'), seen = JSON.parse(localStorage.getItem('msl_fdd') || '{}');
  if (seen.sig === sig && Date.now() - seen.at < 864e5) return;
  let changed = false;
  for (const L of groups) {
    const r = await wlAsk({ id: 's:' + L.slice(0, 4).map(g => g.pid).join(',') }); if (!r) return; // no answer: try again next open
    const sm = r.sm || {}, byRec = {};
    for (const g of L) if (sm[g.pid]) (byRec[sm[g.pid]] = byRec[sm[g.pid]] || []).push(g);
    for (const M2 of Object.values(byRec)) {
      if (M2.length < 2) continue;
      const cur = Store.get(), keep = M2.slice().sort((a, b) => /\(\d+\)\s*$/.test(a.name) - /\(\d+\)\s*$/.test(b.name) || cur.fw.indexOf(a) - cur.fw.indexOf(b))[0];
      const k = cur.fw.find(g => g.key === keep.key); if (!k) continue;
      const drop = M2.filter(g => g.key !== keep.key).map(g => g.key);
      k.pids = [...new Set([...(k.pids || []), ...M2.map(g => g.pid).filter(p => p !== k.pid), ...M2.flatMap(g => g.pids || [])])];
      cur.fw = cur.fw.filter(g => !drop.includes(g.key)); Store.set(cur); changed = true;
      LOG('follows merged', { kept: k.key, dropped: drop.join(' · ') });
    }
  }
  if (changed) render(); else localStorage.setItem('msl_fdd', JSON.stringify({ sig, at: Date.now() })); // remember only names the index says are different wrestlers; a fold that comes back through another device's sync is asked again
}
async function wlSearch(q) {
  const t = Date.now(); WL = { ...WL, q, res: WL.res, busy: !WL.res, err: '', t }; wlShow();
  const r = await wlAsk({ q }); if (WL.t !== t) return;
  WL.busy = false; if (r) { WL.res = r.r || []; WL.tres = r.t || []; } else WL.err = 'Couldn’t reach MatSideLIVE. Check the connection and try again.';
  wlShow();
}
function wlShow() { if ((route()[0] !== 'wl' || route()[1]) && !(route()[0] === 'home' && document.querySelector('.whlk.on'))) return; const el = document.getElementById('wlres'); if (el) { el.innerHTML = wlList(); fadeCut(); } else draw(wlScreen()); }
let wlTimer = 0; // search as you type (Neil's 2026-12-14 screenshot: a name typed, nothing searched until Search was pressed)
function wlTyped(v) { clearTimeout(wlTimer); const q = v.trim(); if (q.length < 3 || q === WL.q) return; wlTimer = setTimeout(() => wlSearch(q), 450); }
// ☆ on every wrestler in the lookup's lists, at the right like every follow star (Neil, 2026-12-22: "how do i follow a weresllter here?");
// already followed is known by any of his Flo ids (x[9], from the Mac), else the same name and team
const wlIs = (ids, n, t) => { const fk = key(n, t), I = (ids || []).filter(Boolean); return g => g.key === fk || [g.pid, ...(g.pids || [])].some(p => p && I.includes(p)); };
function wlStar(x) {
  (WL.rk = WL.rk || {})[x[0]] = x; const g = (Store.get().fw || []).find(wlIs(x[9], x[1], x[2])), c = g && WCOLORS.some(w => w[1] === g.color) ? g.color : '';
  return `<button class="wlts${g ? ' on' : ''}" data-act="wlst" data-v="${E(x[0])}" aria-label="${g ? 'Unfollow' : 'Follow'} ${E(x[1])}"${c ? ` style="color:${c}"` : ''}>${g ? '★' : '☆'}</button>`;
}
function wlList() {
  let list = '';
  if (WL.busy) list = `<div class="load">Searching…</div>`;
  else if (WL.err) list = `<div class="err">${E(WL.err)}</div>`;
  else if (WL.res) { const tr = (WL.tres || []).map(t => { const on = (Store.get().ft || []).some(x => ftKey(x) === ftKey(t[0]));
      return `<div class="wltr"><a class="hr" href="#wl/t/${encodeURIComponent(t[0])}"><span class="o"><b style="font-size:14px;color:var(--hi)">${E(t[0])}</b><small>${t[1]} wrestler${t[1] === 1 ? '' : 's'}</small></span></a><button class="wlts${on ? ' on' : ''}" data-act="wltf" data-t="${E(t[0])}" aria-label="Follow team">${on ? '★' : '☆'}</button></div>`; }).join('');
    if (tr) list += `<h3>Teams</h3>${tr}`; const dup = {}; WL.res.forEach(x => dup[x[1].toLowerCase()] = (dup[x[1].toLowerCase()] || 0) + 1); list += `<h3>${WL.res.length >= 40 ? 'First 40' : WL.res.length} wrestler${WL.res.length === 1 ? '' : 's'}</h3>` + WL.res.map(x => `<div class="wltr"><a class="hr" href="#wl/${encodeURIComponent(x[0])}"><span class="o"><b style="font-size:14px;color:var(--hi)">${E(shownName(x[1]))}</b><small>${[E(x[2]), x[3] && E(x[3]), x[4] && E(x[4]), ...(dup[x[1].toLowerCase()] > 1 ? [x[7] && E(x[7]), x[8] && 'last ' + new Date(x[8] + 'T12:00:00').toLocaleDateString([], { month: 'short', day: 'numeric', year: x[8].slice(0, 4) === String(new Date().getFullYear()) ? undefined : 'numeric' })] : [])].filter(Boolean).join(' · ')}</small></span><span class="r">${x[6] ? `<small class="wlrk">#${x[6]}</small>` : ''}${x[5] ? `<b class="wlrc">${E(x[5].replace('-', '–'))}</b>` : ''}</span></a>${wlStar(x)}</div>`).join('') + (WL.res.length || tr ? '' : `<div class="mut" style="margin-top:8px">No wrestler or team found.</div>`); }
  return list;
}
function wlScreen() {
  WL.ret = null;
  const body = `<div class="adtop"><form data-act="wls" class="sbx${WL.q ? ' has' : ''}"><input id="wlq" class="inp" type="search" enterkeyhint="search" placeholder="🔍 Wrestler name or team" value="${E(WL.q)}" autocomplete="off">${QX}</form></div><div id="wlres">${wlList()}</div>`;
  return shell({ title: 'Wrestler lookup', back: WL.from && WL.from.startsWith('e/') ? [WL.from, 'Event'] : ['home', 'My Events'], body });
}
async function wlPageLoad(k, n = 0) { const r = await wlAsk({ id: k }); WL.pg[k] = r ? (r.w || 0) : null; if (r && !r.w && WL.fq && WL.fq[0] === k && route()[1] === k && WIDE.lk) { const q = WL.fq[1]; WL.fq = null; delete WL.pg[k]; go('home'); setTimeout(() => WIDE.lk(q), 60); return; } /* a followed wrestler the Mac can't tell from others of his name: the search shows them */ if (route()[0] === 'wl' && route()[1] === k) draw(wlPage(k)); if (r && r.w && r.w.flq && n < 6) setTimeout(() => { if (route()[0] === 'wl' && route()[1] === k) wlPageLoad(k, n + 1); }, 6000); } // flq: the Mac is finding his Flo profile; ask again
async function wlTeamLoad(n) { const r = await wlAsk({ id: 't:' + n.slice(0, 78) }); WL.tp[n] = r ? (r.tm || 0) : null; if (route()[0] === 'wl' && route()[1] === 't') draw(wlTeam(n)); }
function wlTeam(n) { // a team's roster from the wrestler index, ☆ follows the team app-wide (Neil, 2026-12-15: "searching Davie doesnt return the team")
  WL.tp = WL.tp || {}; const v = WL.tp[n]; if (!(n in WL.tp)) { WL.tp[n] = undefined; wlTeamLoad(n); }
  const back = WL.ret ? [WL.ret, 'Back'] : ['wl', 'Lookup']; // opened from a dual meet (dmeet.js): back to it
  if (!v) return shell({ title: 'Team', meta: v === 0 ? 'Not found' : 'Loading…', back, body: v === null ? `<div class="err">Couldn’t reach MatSideLIVE. Check the connection and try again.</div>` : v === 0 ? '<div class="mut">Not in the wrestler index.</div>' : '<div class="load">Loading…</div>' });
  const on = (Store.get().ft || []).some(x => ftKey(x) === ftKey(v.n));
  if (v.v === 2 && v.ro && ((v.ro.b || []).length || (v.ro.g || []).length)) return shell({ title: 'Team', back, body: `<div class="pfid"><div class="l1" style="font-size:20px;font-weight:800;color:var(--hi)">${E(v.n)}</div></div>
    <button class="btn${on ? ' sec' : ''}" data-act="wltf" data-t="${E(v.n)}">${on ? '★ Following' : '☆ Follow team'}</button><div class="dmx wlt2">${wlTeamBody(v)}</div>` }); // stage 4: the one team page
  const rows = v.w.map(x => `<div class="wltr"><a class="hr" href="#wl/${encodeURIComponent(x[0])}"><span class="o"><b style="font-size:14px;color:var(--hi)">${E(x[1])}</b><small>${[x[4] && E(x[4]), x[3] && E(x[3])].filter(Boolean).join(' · ')}</small></span><span class="r">${x[6] ? `<small class="wlrk">#${x[6]}</small>` : ''}${x[5] ? `<b class="wlrc">${E(x[5].replace('-', '–'))}</b>` : ''}</span></a>${wlStar(x)}</div>`).join('');
  return shell({ title: 'Team', back, body: `<div class="pfid"><div class="l1" style="font-size:20px;font-weight:800;color:var(--hi)">${E(v.n)}</div></div>
    <button class="btn${on ? ' sec' : ''}" data-act="wltf" data-t="${E(v.n)}">${on ? '★ Following' : '☆ Follow team'}</button><h3>${v.w.length} wrestler${v.w.length === 1 ? '' : 's'}</h3>${rows}` });
}
// One profile body for every wrestler, from the wrestler index on the Mac (Neil, 2026-12-17: "A wrestler's profile in the application should be its
// full data available for that wrestler. It should not just mirror what's in flow, and I don't wanna separate link"): Wrestler lookup and every
// wrestler page inside an event show the same thing. o: {id, m, p} inside an event (opponents entered there open their page in the event).
// Flo's totals plus this event's bouts finished since Flo was read (Neil, 2026-12-23: Aidan Gore 16–0 after losing the final). v.xc = the
// event's bouts the totals already hold ("*" all), as opponent last name + W/L; v.b takes the event's own results when it has more of them.
const xcKey = (n, w) => String(n || '').trim().split(/\s+/).slice(-1)[0].toLowerCase().replace(/[^a-z]/g, '') + w;
function careerPlus(C, cur, lv, have, bouts) { // bouts: [opponent, 'W'|'L', win type]
  C = (C || []).map(x => [...x]); if (have === '*') return C; const left = [...(have || [])];
  for (const [n, w, t] of bouts) { const i = left.indexOf(xcKey(n, w)); if (i >= 0) { left.splice(i, 1); continue; }
    if (w === 'L' && t === 'FOR') continue; // Flo leaves a loss by forfeit out of the record
    let x = C.find(r => r[0] === cur && r[1] === lv); if (!x) { x = [cur, lv, 0, 0, 0, 0, 0, 0]; C.unshift(x); }
    if (w === 'W') { x[2]++; const j = { F: 4, TF: 5, MD: 6, DEC: 7 }[t]; if (j) x[j]++; } else x[3]++; }
  return C;
}
const evDone = (m, k) => wrestlerBouts(m, k).filter(b => b.done && !b.bye && (b.top?.winner || b.bot?.winner)).map(b => ({ b, me: b.top?.key === k ? b.top : b.bot, o: opp(b, k) }));
function ixPlus(v, o) {
  if (!o.m || v.xc === undefined) return v;
  const D = [...new Set((o.p.ents || [o.p]).map(x => x.key).concat(o.p.key).filter(Boolean))].flatMap(k => evDone(o.m, k)).filter((x, i, L) => L.findIndex(y => y.b.id === x.b.id) === i); if (!D.length) return v;
  const d = String(o.m.info.start || '').slice(0, 10), cur = seaOf(d), own = !!(v.career && v.career.length);
  const C = careerPlus(own ? v.career : v.grid, cur, v.xl || 'high-school', v.xc, D.map(x => [x.o?.name, x.me.winner ? 'W' : 'L', String(x.b.winType || '').toUpperCase()])), sea = C.filter(x => x[0] === cur), r = { ...v, [own ? 'career' : 'grid']: C };
  if (sea.length) r.rec = sea.reduce((t, x) => t + +x[2], 0) + '-' + sea.reduce((t, x) => t + +x[3], 0);
  const mine = (v.b || []).filter(x => String(x[1]) === String(o.id));
  if (D.length >= mine.length) { r.b = D.slice().reverse().map(({ b, me, o: q }) => [d, String(o.id), b.wt || '', b.round || '', '', q?.name || '', q?.code || '', me.winner ? 'W' : 'L', '', resultText(b), b.div || '']).concat((v.b || []).filter(x => String(x[1]) !== String(o.id))); r.b.sort((x, y) => x[0] < y[0] ? 1 : x[0] > y[0] ? -1 : 0);
    r.nb = v.nb - mine.length + D.length; r.ev = { ...v.ev, [o.id]: [o.m.info.title, d] }; }
  return r;
}
function ixBody(v, k, o = {}) {
  v = ixPlus(v, o); const s4 = v.v === 2, srec = s4 && v.r2 && v.r2.rec ? r2Rec(v, o) : v.rec, SB = s4 ? pfBouts(v) : null, BL = SB ? SB.B : v.b || [], EV = SB ? SB.ev : v.ev; // stage 4 (v 2): r2, sea, rank's numbers
  const fl = v.pid ? `https://www.flowrestling.org/people/${v.pid}` : '', rwl = v.rw ? `https://www.rankwrestlers.com/wrestler/${v.rw}` : '';
  const C = (v.career && v.career.length ? v.career : v.grid) || [], ixg = !(v.career && v.career.length), add = (L, i) => L.reduce((t, x) => t + (+x[i] || 0), 0), cur = seaOf(new Date().toISOString().slice(0, 10)), sea = C.filter(x => x[0] === cur);
  const W = add(C, 2), L = add(C, 3), F = add(C, 4), T = add(C, 5), MJ = add(C, 6), D = add(C, 7), O = Math.max(0, W - F - T - MJ - D);
  const g = v.rank?.gr ? GRD[v.rank.gr] || v.rank.gr : v.gr ? GRD[v.gr] || v.gr : '';
  const nm = s => String(s || '').toLowerCase().replace(/[^a-z ]/g, '').trim();
  const ents = o.m ? entrants(o.m) : [], byN = new Map(ents.map(x => [nm(x.name), x]));
  const oppA = r => { if (!r[5] || /^(forfeit|bye)$/i.test(r[5])) return E(r[5] || 'Forfeit'); const x = o.m && byN.get(nm(r[5])); return x ? `<a href="#e/${o.id}/w/${encodeURIComponent(x.key)}">${E(shownName(r[5]))}</a>` : r[4] ? `<a href="#wl/${encodeURIComponent(r[4])}">${E(shownName(r[5]))}</a>` : E(shownName(r[5])); };
  const row = (r, em = r[3]) => { const sb = SB && SB.at(r), bh = sb ? pfBoutH(sb) : ''; return `<div class="pfr ${r[7] === 'W' ? 'w' : 'l'}"><i>${r[7] || '–'}</i><span class="o">${oppA(r)}<small>${E(String(r[6] || '').toUpperCase())}</small>${em ? `<em>${E(em)}</em>` : ''}</span>${bh ? `<a class="h" href="#${E(bh)}">` : '<span class="h">'}${sb && sb[10] === 'JV' ? '<u>JV</u>' : ''}${E([WTX[r[8]] || r[8], r[9]].filter(Boolean).join(' '))}${bh ? '</a>' : '</span>'}</div>`; };
  let b = `<div class="pfid"><div class="l1">${[o.m ? '' : E(schoolName(s4 && v.sea && v.sea.t ? v.sea.t : v.t)), g && E(g), v.y && `Class of ${v.y}`].filter(Boolean).join(' · ')}</div>${v.h ? `<div class="l2">${E(v.h)}</div>` : ''}
    <div class="src">${fl ? `<a href="${fl}" target="_blank" rel="noopener">FLO PROFILE</a>` : '<span class="no">FLO PROFILE</span>'}${rwl ? `<a href="${rwl}" target="_blank" rel="noopener">RANKWRESTLERS</a>` : ''}</div>${o.pre || ''}</div>`;
  if (o.tp && o.tp.sw) { const mu = !!o.tp.mu; b += `<div class="seg pfsw"><button class="${mu ? '' : 'on'}" data-act="pfmu" data-k="${E(k)}" data-v="0">Season</button><button class="${mu ? 'on' : ''}" data-act="pfmu" data-k="${E(k)}" data-v="1">Matchups</button></div>`; if (mu) return `<div class="pf">${b}${o.tp.mu}</div>`; } // a team section's own view of him (team.js)
  const tl = [];
  if (srec) tl.push(`<a href="#" data-act="pfgo" data-v="wl-s-${cur}"><b>${E(srec.replace('-', '–'))}</b><span>${E(cur)}</span><small>${E(sea.map(x => LVL[x[1]] || x[1]).join(' · ') || 'This season')}</small></a>`);
  if (C.length) tl.push(`<a href="#" data-act="pfgo" data-v="wl-sea"><b${recW(W + '–' + L)}>${W}–${L}</b><span>${ixg ? 'In the index' : 'Career'}</span><small>since ${E(C[C.length - 1][0].slice(0, 4))}</small></a>`);
  if (v.rank?.r) tl.push(`<a href="${rwl}" target="_blank" rel="noopener"><b>#${E(v.rank.r)}</b><span>${s4 ? (/^\d+A$|[A-Za-z]{2}/.test(v.rank.cls || '') ? E(v.rank.cls) + ' ' : '') : 'NC '}${E(String(v.rank.wt || ''))}</span><small>RankWrestlers</small></a>`);
  if (v.rank?.rec && !srec) tl.push(`<a href="${rwl}" target="_blank" rel="noopener"><b>${E(v.rank.rec.replace('-', '–'))}</b><span>This season</span><small>HS</small></a>`);
  if (W) tl.push(`<a href="#" data-act="pfgo" data-v="wl-how"><b>${Math.round(100 * (F + T + MJ) / Math.max(1, W - O))}%</b><span>Bonus</span><small>${ixg ? 'in the index' : 'career'}</small></a>`);
  if (tl.length) b += `<div class="pfsec"><b>Record</b></div><div class="pftg" style="--n:${tl.length}">${tl.join('')}</div>`;
  if (s4) b += pfTeam(v, cur, o.tp && o.tp.evA) + pfRank(v) + ((o.tp && o.tp.add) || ''); // this season with his team, RankWrestlers' numbers, a team section's list about him
  // earlier bouts against wrestlers in his bracket here (inside an event)
  if (o.m) { const p = o.p, mates = new Set(ents.filter(x => x.key !== p.key && (p.ents || [p]).some(q => entIn(x, q.wt, q.div))).map(x => nm(x.name)));
    const d0 = String(o.m.info.start || '').slice(0, 10), td = (v.b || []).filter(r => mates.has(nm(r[5])) && !(r[0] >= d0 && String(r[1]) === String(o.id)));
    if (td.length) b += `<div class="pfsec"><b>Against this bracket</b></div><div class="pfe">` + td.map(r => row(r, `${shortEv((v.ev[r[1]] || [r[1]])[0])} · ${evDate(r[0])}`)).join('') + '</div>'; }
  if (W) { const cols = [['F', F, 'Fall', 'var(--hw1,#3b82f6)'], ['TF', T, 'Tech', 'var(--hw2,#60a5fa)'], ['MD', MJ, 'Major', 'var(--hw3,#93c5fd)'], ['DEC', D, 'Dec', 'var(--hw4,#cbd5e1)'], ['O', O, 'Other', 'var(--hw5,#475569)']]; // a color scheme may set --hw1…5 (theme.js); unset, these are the colors they always were
    b += `<div class="pfsec pfa" id="wl-how"><b>How he wins</b><span>${W} wins</span></div><div class="pfwt"><div class="bar">${cols.filter(c => c[1]).map(c => `<i style="flex:${c[1]};background:${c[3]}"></i>`).join('')}</div><div class="lg">${cols.map(c => `<button tabindex="-1"><b>${c[1]}</b><span><em style="background:${c[3]}"></em>${c[2]}</span></button>`).join('')}</div></div>`; }
  if (C.length) b += `<div class="pfsec pfa" id="wl-sea"><b>Season by season</b>${ixg ? '<span>From the index</span>' : ''}</div><div class="pfst"><div class="r h"><span>SEASON</span><span>LEVEL</span><span>W–L</span><span>F</span><span>TF</span><span>MD</span><span>DEC</span></div>${C.map(x => `<a class="r${x[0] === cur ? ' cur' : ''}" href="#" data-act="pfgo" data-v="wl-s-${x[0]}"><span>${E(x[0])}</span><span>${E(LVL[x[1]] || x[1])}</span><b>${x[2]}–${x[3]}</b><span>${x[4]}</span><span>${x[5]}</span><span>${x[6]}</span><span>${x[7]}</span></a>`).join('')}</div>`;
  // every bout in the index, by season, then event (newest first); an event's bouts open with a tap, the latest two open to start
  const evs = new Map(); for (const r of BL) { const ek = r[0] + '|' + r[1]; if (!evs.has(ek)) evs.set(ek, { d: r[0], n: (EV[r[1]] || [r[1]])[0], r: [] }); evs.get(ek).r.push(r); }
  const list = [...evs.entries()], op = WL.open[k] || (WL.open[k] = Object.fromEntries(list.slice(0, 2).map(([ek]) => [ek, true])));
  if (list.length) {
    b += `<div class="pfsec"><b>Bouts</b><span>${v.nb}${v.nb > (v.b || []).length ? `, latest ${(v.b || []).length}` : ''}</span></div>`;
    const groups = new Map(); for (const x of list) { const s0 = seaOf(x[1].d); if (!groups.has(s0)) groups.set(s0, []); groups.get(s0).push(x); }
    for (const [s0, L0] of groups) { const w0 = L0.reduce((t, x) => t + x[1].r.filter(r => r[7] === 'W').length, 0), l0 = L0.reduce((t, x) => t + x[1].r.filter(r => r[7] === 'L').length, 0);
      b += `<div class="pfsea pfa" id="wl-s-${E(s0)}">${E(s0)}<span>${L0.length} event${L0.length > 1 ? 's' : ''} · ${w0}–${l0}</span></div>`;
      for (const [ek, e] of L0) { const op1 = !!op[ek], dt = e.d ? new Date(e.d + 'T12:00:00') : null, w = e.r.filter(r => r[7] === 'W').length, l = e.r.filter(r => r[7] === 'L').length, wt = e.r[0][2];
        b += `<div class="pfe"><button data-act="wlev" data-k="${E(k)}" data-v="${E(ek)}" class="eh"><span class="d">${dt ? dt.toLocaleDateString('en-US', { month: 'short' }) : ''}<b>${dt ? dt.getDate() : ''}</b></span><span class="n">${E(e.n)}${wt ? `<small>${E(wt)}${e.r[0][10] && !/^(?=.*\d)(?=.*[a-z])(?=.*[A-Z])[A-Za-z0-9]{14,}$/.test(e.r[0][10]) ? ' · ' + E(e.r[0][10]) : ''}</small>` : ''}</span><span class="x"><span class="prc">${w}–${l}</span></span><span class="ch">${op1 ? '▾' : '›'}</span></button>`;
        if (op1) b += s4 ? e.r.map(r => row(r)).join('') + (/^\d{5,}$/.test(String(e.r[0][1])) ? `<a class="pfr pfx" href="#e/${E(e.r[0][1])}"${(o.tp && o.tp.evA && o.tp.evA(e.r[0][1], e.n)) || ''}>Event ›</a>` : '') : e.r.map(row).join('');
        b += '</div>'; } }
  }
  if (!C.length && !list.length && !v.rank) b += `<div class="mut" style="text-align:center;margin-top:18px">No history found yet</div>`;
  return `<div class="pf">${b}</div>`;
}
// an event's wrestler in the index: asked once per visit; undefined while asking, 0 not in the index, null no answer (offline): the Flo record shows instead
const IXE = {};
const ixSpec = (id, p) => ['e:' + id, p.person || '', p.name || '', p.team || ''].join('~').slice(0, 80);
function ixNow(id, p) {
  const s = ixSpec(id, p);
  if (!(s in IXE)) { IXE[s] = undefined; wlAsk({ id: s }).then(r => { IXE[s] = r ? (r.w || 0) : null; if (r && r.w) WL.pg[r.w.k] = r.w; const rt = route(); if (rt[0] === 'e' && rt[1] === id && ['w', 'pf'].includes(rt[2])) soft(); }); }
  return IXE[s];
}
function wlPage(k) {
  const v = WL.pg[k];
  if (v === undefined && !(WL.pb && WL.pb[k])) { WL.pg[k] = undefined; (WL.pb = WL.pb || {})[k] = 1; const done = () => { delete WL.pb[k]; }; wlPageLoad(k).then(done, done); } // asked once while it loads, however often the page is drawn
  const back = WL.ret ? [WL.ret, 'Back'] : ['wl', 'Lookup']; // opened from a dual meet (dmeet.js): back to it
  if (!v) return shell({ title: 'Wrestler lookup', meta: v === 0 ? 'Not found' : 'Loading…', back, body: v === null ? `<div class="err">Couldn’t reach MatSideLIVE. Check the connection and try again.</div>` : v === 0 ? '<div class="mut">Not in the wrestler index.</div>' : '<div class="load">Loading…</div>' });
  return shell({ title: shownName(v.n), label: 'Wrestler', back, body: wlProf(v, k) });
}
// ======== One-app plan, stage 4 (2026-12-30): one wrestler page and one team page, from MatSideLIVE's own data ========
// One roster row, for the team section's Roster › By weight (team.js) and every team's page (#wl/t/<name>, a dual's team tabs): weight and
// V / JV / V/JV tag, name and grade, record and rank with class, ☆. The rows are the Mac's (m_roster, a team answer's ro: one wrestler once).
// Shown names: the one list every screen uses (team/davie/names.json in the project). Only what is drawn: follows, links and look-ups keep the full name.
const SHOWN = {"Emilio Jose Abreu Jaquez": "Emilio Abreu"}, shownName = n => SHOWN[n] || n;
const recW = s => (s.length > 6 ? ' class="rl"' : ''); // a record of seven characters or more ("382–173") in a tile: smaller, on one line
const rosRow = t => `<div class="trr${t.fc || ''}"><a${t.a || ''}><span class="twb${t.tag === 'V/JV' ? ' vj' : ''}"><b>${E(t.wt)}</b><i>${E(t.tag)}</i></span>${t.av ? '<span class="tav"></span>' : ''}<span class="trt"><span class="trn"><b${t.fs || ''}>${E(t.n)}</b>${t.gr ? `<small>${E(t.gr)}</small>` : ''}</span>${t.bits ? `<span class="trk">${t.bits}</span>` : ''}</span></a>${t.star || ''}</div>`;
// who a roster lists for a level pick ('' all, 'V', 'JV'). All: everyone, at his latest weight, with his season record, under the level of his latest bout.
// VAR: a varsity bout, or no bout at all, with the varsity count and weight. JV: a JV bout, with the JV count and weight.
function rosPick(W, lv) {
  const T = [];
  for (const x of W || []) { const V = x.V || [], J = x.J || [], hv = !!V[7], hj = !!J[7];
    if ((lv === 'V' && !hv && hj) || (lv === 'JV' && !hj)) continue;
    const L = lv === 'V' ? V : lv === 'JV' ? J : null;
    T.push({ x, wt: (L && L[7]) || x.wt || '', tag: lv || x.lv || 'V', col: lv || x.col || 'V', rec: L ? ((+L[0] || 0) + (+L[1] || 0) ? `${+L[0] || 0}-${+L[1] || 0}` : '') : x.rec && x.rec !== '0-0' ? x.rec : '' }); }
  return T.sort((a, b) => (+a.wt || 0) - (+b.wt || 0) || String(a.x.n).localeCompare(String(b.x.n)));
}
const rosBits = (t, cls) => [E(t.rec), t.x.rk && t.x.rk[0] ? `<b>#${E(t.x.rk[0])}${cls ? ' ' + E(cls) : ''}</b>` : ''].filter(Boolean).join(' · ');
const mdDay = d => (/^\d{4}-\d\d-\d\d$/.test(d || '') ? new Date(d + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '');
// asks made by a page that may ask more than once at a time (a dual's two team tabs, profiles in two panes) go one after the other: the Mac holds one question per device
let wlQ = Promise.resolve();
const wlAskQ = o => { const p = wlQ.then(() => wlAsk(o)); wlQ = p.then(() => null, () => null); return p; };
// A team's page body, the same on #wl/t/<name> and on a dual's team tabs (dmeet.js): Boys | Girls when both sides have rows, class, duals and
// ranked, the roster by level, this season's duals (each opens its dual page). o: g the side to start on, key where the Boys | Girls pick is
// kept, oc an onclick for a wrestler's link, dual false leaves the dual record out (the tab's own header has it)
function wlTeamBody(v, o = {}) {
  const sides = ['b', 'g'].filter(g => v.ro && Array.isArray(v.ro[g]) && v.ro[g].length), tk = o.key || v.n; WL.tg = WL.tg || {};
  const g = sides.includes(WL.tg[tk]) ? WL.tg[tk] : sides.includes(o.g) ? o.g : sides[0] || 'b', T = (v.t || {})[g] || {}, st = Store.get().fw || [];
  const D = (v.du || []).filter(d => (d[6] || 'b') === g).sort((a, b) => (a[0] < b[0] ? 1 : a[0] > b[0] ? -1 : 0)), dw = D.filter(d => d[5] === 'W').length, dl = D.filter(d => d[5] === 'L').length;
  let h = sides.length > 1 ? `<div class="seg wlsg">${sides.map(s => `<button class="${s === g ? 'on' : ''}" data-act="wltg" data-k="${E(tk)}" data-v="${s}">${s === 'g' ? 'Girls' : 'Boys'}</button>`).join('')}</div>` : '';
  const tl = [T.cls ? `<a><b>${E(T.cls)}</b><span>Class</span><small>${T.reg ? 'Region ' + E(T.reg) : ''}</small></a>` : '', o.dual !== false && D.length ? `<a><b>${dw}–${dl}</b><span>Duals</span><small>this season</small></a>` : '',
    T.r10 != null && T.cls ? `<a><b>${E(T.r10)}</b><span>Ranked</span><small>top 10</small></a>` : ''].filter(Boolean);
  if (tl.length) h += `<div class="pftg" style="--n:${tl.length}">${tl.join('')}</div>`;
  const P = rosPick((v.ro || {})[g] || [], '');
  h += [['V', 'Varsity'], ['JV', 'JV']].map(([c, nm]) => { const R = P.filter(t => t.col === c); if (!R.length) return '';
    return `<div class="dh2"><span>${nm} · ${R.length}</span><span></span></div><div class="trl">${R.map(t => { const x = t.x, f = st.find(wlIs(x.pid, x.n, v.n)), c2 = f && WCOLORS.some(w => w[1] === f.color) ? f.color : '';
      return rosRow({ fc: f ? ' fol' : '', fs: c2 ? ` style="color:${E(c2)}"` : '', a: ` href="#wl/${encodeURIComponent(x.k)}"${o.oc ? ` onclick="${o.oc}"` : ''}`, wt: t.wt, tag: t.tag, n: shownName(x.n), gr: x.gr, bits: rosBits(t, T.cls), star: wlStar([x.k, x.n, v.n, '', '', '', '', '', '', x.pid || []]) }); }).join('')}</div>`; }).join('');
  if (D.length) h += `<div class="dh2"><span>Duals</span><span>${dw}-${dl}</span></div><div class="hh du">${D.map(d => { const a = !d[1] ? '' : d[9] === 1 && d[8] ? `#e/${d[1]}/dn/${encodeURIComponent(d[8])}` : d[9] === 0 ? `#e/${d[1]}/dm` : `#e/${d[1]}`, tag = a ? 'a' : 'div';
    return `<${tag}${a ? ` href="${E(a)}"` : ''}><small>${E(mdDay(d[0]))}</small><b>${E(d[2])}${d[7] === 'JV' ? ' · JV' : ''}</b><span class="wl${d[5] === 'L' ? ' l' : ''}">${E(d[5] || '')} · ${E(d[3])}-${E(d[4])}</span></${tag}>`; }).join('')}</div>`;
  return h;
}
// the one season record (rule R2: the Mac's r2), plus this event's bouts that finished after it was taken; a loss by forfeit is not counted
function r2Rec(v, o) {
  const m = /^(\d+)-(\d+)$/.exec(String(v.r2.rec || '')); if (!m) return v.r2.rec;
  let w = +m[1], l = +m[2]; const at = typeof v.r2.at === 'string' ? Date.parse(v.r2.at) : +v.r2.at || 0;
  if (o.m && o.p && at) { const D = [...new Set((o.p.ents || [o.p]).map(x => x.key).concat(o.p.key).filter(Boolean))].flatMap(q => evDone(o.m, q)).filter((x, i, L) => L.findIndex(y => y.b.id === x.b.id) === i);
    for (const x of D) if (+x.b.fin > at) { if (x.me.winner) w++; else if (String(x.b.winType || '').toUpperCase() !== 'FOR') l++; } }
  return w + '-' + l;
}
// a bout's own page from a row of the Mac's sea.b: a dual bout by its dual and weight, a tournament bout by its bout id
const pfBoutH = s => (!s || !s[1] ? '' : s[11] === 'D' ? (s[13] && s[2] ? `wl/v/${s[1]}~${encodeURIComponent(s[13])}~${encodeURIComponent(s[2])}` : '') : s[12] ? `wl/v/${s[1]}~${encodeURIComponent(s[12])}` : '');
const pfNk = s => String(s || '').toLowerCase().replace(/[^a-z]/g, '');
const PFT = { MFF: 'FOR', 'M FOR-': 'FOR', INJ: 'FOR', DQ: 'FOR', DEF: 'FOR', SV: 'DEC', TB: 'DEC', UTB: 'DEC', OT: 'DEC' };
// RankWrestlers' numbers (the six an opponent's page in the team section had)
function pfRank(v) {
  const r = v.rank; if (!r || r.sc == null) return '';
  const f = x => (x == null || x === '' || isNaN(x) ? '–' : Number(x).toFixed(1));
  return `<div class="pfsec pfs4"><b>RankWrestlers</b><span>${E(String(r.rec || '').replace('-', '–'))}</span></div><div class="pftg pfs4" style="--n:3">${[['Score', f(r.sc)], ['Win %', f(r.win)], ['Adj win %', f(r.adj)], ['Best 3', f(r.top3)], ['H2H', +r.h2h ? (r.h2h > 0 ? '+' : '') + f(r.h2h) : '0.0'], ['All-Am.', r.aa ? 'Yes' : '–']].map(([a, x]) => `<a><b>${E(x)}</b><span>${a}</span></a>`).join('')}</div>`;
}
// This season with his team (the Mac's sea): what a wrestler's page in the team section had that the profile did not
function pfTeam(v, cur, evA) { // evA: a team section's own way into one of its events (TEAM.prof), else the event's address
  const S = v.sea; if (!S) return '';
  const V = S.V || [], J = S.J || [], n = i => (+V[i] || 0) + (+J[i] || 0), w = n(0), wl = a => (Array.isArray(a) ? `${+a[0] || 0}–${+a[1] || 0}` : '–');
  const wts = [...new Set((S.by || []).map(x => String(x[0])).filter(Boolean))].join('/') || S.wt || '', nb = +S.nb || 0, lost = {}; let nl = 0;
  for (const r of S.b || []) if (r[7] === 'L' && r[8] !== 'FOR') { nl++; const t = PFT[r[8]] || r[8]; lost[t] = (lost[t] || 0) + 1; }
  let h = `<div class="pfsec pfa pfs4" id="wl-team"><b>${E(cur)} · ${E(schoolName(S.t))}</b><span>${[wts, S.lv === 'JV' || S.lv === 'V/JV' ? S.lv : '', `${nb} bout${nb === 1 ? '' : 's'}`].filter(Boolean).map(E).join(' · ')}</span></div>`
    + `<div class="pftg pfs4" style="--n:2"><a><b>${wl(S.du)}</b><span>Duals</span></a><a><b>${wl(S.to)}</b><span>Tournaments</span></a></div>`
    + `<div class="pftg pfs4" style="--n:3">${[['Falls', n(2)], ['Tech', n(3)], ['Major', n(4)], ['Dec', n(5)], ['Forfeit', n(6)], ['Bonus', w ? Math.round(100 * (n(2) + n(3) + n(4)) / w) + '%' : '–']].map(([a, x]) => `<a><b>${x}</b><span>${a}</span></a>`).join('')}</div>`;
  if ((S.by || []).length) h += `<div class="pfsec pfs4"><b>By weight and level</b></div><div class="pfst wl"><div class="r h"><span>WT</span><span>LEVEL</span><span>W–L</span><span>F</span><span>TF</span><span>MD</span><span>DEC</span><span>FOR</span></div>${S.by.map(x => `<div class="r"><span>${E(x[0])}</span><span>${x[1] === 'JV' ? 'JV' : 'Varsity'}</span><b>${+x[2] || 0}–${+x[3] || 0}</b><span>${+x[4] || 0}</span><span>${+x[5] || 0}</span><span>${+x[6] || 0}</span><span>${+x[7] || 0}</span><span>${+x[8] || 0}</span></div>`).join('')}</div>`;
  const rl = +String((v.r2 && v.r2.rec) || '').split('-')[1] || 0; // his record's losses: more than the bouts on file when some are not
  if (nl) h += `<div class="pfsec pfs4"><b>Lost by</b><span>${rl > nl ? `${nl} of ${rl} losses` : `${nl} loss${nl === 1 ? '' : 'es'}`}</span></div><div class="pftg pfs4" style="--n:4">${[['Fall', 'F'], ['Tech', 'TF'], ['Major', 'MD'], ['Dec', 'DEC']].map(([a, k]) => `<a><b>${lost[k] || 0}</b><span>${a}</span></a>`).join('')}</div>`;
  const pl = (S.pl || []).filter(p => +p[4] > 0);
  if (pl.length) h += `<div class="pfsec pfs4"><b>Placings</b></div><div class="pfe">${pl.map(p => `<a class="pfr w pfpl"${p[0] ? ` href="#e/${E(p[0])}"${(evA && evA(p[0], p[1])) || ''}` : ''}><i>${E(ord(+p[4]))}</i><span class="o">${E(p[1] || '')}<em>${[p[3], +p[5] ? 'seed ' + p[5] : '', p[6] === 'JV' ? 'JV' : ''].filter(Boolean).map(E).join(' · ')}</em></span><span class="h">${E(mdDay(p[2]))}</span></a>`).join('')}</div>`;
  return h;
}
// the one list of bouts: the index's rows, each of this season's team bouts with its level and its own page (the Mac's sea.b), and his forfeit wins (no
// bout in the index) as rows of their own under their duals. at(row) = the sea.b row of a bout: same event, same opponent, same result, then the round or the day
function pfBouts(v) {
  const S = (v.sea && Array.isArray(v.sea.b) && v.sea.b) || [], B = (v.b || []).slice(), ev = { ...(v.ev || {}) }, by = new Map(), M = new Map(), used = new Set(); let nf = 0;
  for (const s of S) { const k = String(s[1]); if (!by.has(k)) by.set(k, []); by.get(k).push(s); }
  for (const r of B) { const C = (by.get(String(r[1])) || []).filter(s => !used.has(s) && s[7] === r[7] && (r[4] && s[4] ? r[4] === s[4] : pfNk(r[5]) === pfNk(s[5]))); if (!C.length) continue;
    const s = C.find(q => pfNk(q[3]) === pfNk(r[3]) && q[0] === r[0]) || C.find(q => pfNk(q[3]) === pfNk(r[3])) || C.find(q => q[0] === r[0]) || C[0]; used.add(s); M.set(r, s); }
  // team bouts the bout list does not hold: forfeit wins (no opponent), and bouts filed under another of his records: each goes under its event
  const en = new Map(((v.sea && v.sea.pl) || []).map(p => [String(p[0]), p[1]]));
  for (const s of S) { if (used.has(s) || (!s[5] && !(s[8] === 'FOR' && s[7] === 'W'))) continue; const D = s[11] === 'D';
    const k = s[1] || (s[5] ? (D ? 'd' : 't') + s[0] + (D ? s[6] : '') : s[0]), r = [s[0], k, s[2], s[3], s[4] || '', s[5] || '', s[6], s[7], s[8], s[5] ? s[9] || '' : '', '']; B.push(r); M.set(r, s); nf++;
    if (!ev[k]) ev[k] = [en.get(String(s[1])) || (D || !s[5] ? (s[6] ? 'Dual · ' + schoolName(s[6]) : 'Dual') : 'Tournament'), s[0]]; }
  if (nf) B.sort((x, y) => (x[0] < y[0] ? 1 : x[0] > y[0] ? -1 : 0));
  return { B, ev, at: r => M.get(r) };
}
// the profile with its Follow button. A team section (team.js) may add Season | Matchups and its Matchups view, or a list under the season (TEAM.prof)
function wlProf(v, k) {
  const st = Store.get(), on = (st.fw || []).some(wlIs([v.pid, ...(WL.rk?.[k]?.[9] || [])], v.n, v.t));
  let tp = null; if (v.v === 2 && typeof TEAM !== 'undefined' && TEAM.prof) { try { tp = TEAM.prof(k, v, !!(WL.mu && WL.mu[k])) || null; } catch (e) { tp = null; } }
  return ixBody(v, k, { pre: `<div class="pfb"><button class="${on ? 'on' : ''}" data-act="wlfol" data-v="${E(k)}">${on ? '★ Following' : '☆ Follow'}</button></div>`, ...(tp ? { tp } : {}) });
}
// a profile opened from a link starts on Season; come back to with Back, it is as it was left
document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('a[href^="#wl/"]'); if (!a || !WL.mu) return; try { delete WL.mu[decodeURIComponent(a.getAttribute('href').slice(4))]; } catch (x) {} }, true);
// back to a profile or a team page lands where it was left, as the team section's wrestler page did (every other page change starts at the top)
const WLY = { m: {}, t: 0 };
document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('a[href]'); if (!a) return; const h = a.getAttribute('href') || '';
  if (h === '#back') { WLY.t = 0; return; } if (h[0] !== '#') return; WLY.t = Date.now();
  if (route()[0] === 'wl' && route()[1]) { const k = Object.keys(WLY.m); if (k.length > 30) delete WLY.m[k[0]]; WLY.m[location.hash] = scY(); } }, true);
window.addEventListener('hashchange', () => { const fwd = Date.now() - WLY.t < 800; WLY.t = 0; const y = WLY.m[location.hash]; if (fwd || !y || route()[0] !== 'wl') return; delete WLY.m[location.hash];
  let n = 0; const f = () => { scTo(y); if (Math.abs(scY() - y) > 1 && ++n < 12) requestAnimationFrame(f); }; requestAnimationFrame(f); });
// the same profile inside a pane of the team screen on iPad, Mac and PC (team.js): no page header, so his name leads
function wlPane(k) {
  const v = WL.pg[k]; WL.pb = WL.pb || {};
  if (v === undefined && !WL.pb[k]) { WL.pb[k] = 1; wlAskQ({ id: k }).then(r => { WL.pg[k] = r ? (r.w || 0) : null; if (!r) setTimeout(() => { if (WL.pg[k] === null) delete WL.pg[k]; delete WL.pb[k]; }, 8000); else delete WL.pb[k]; if (route()[0] === 'tm') soft(); }); }
  if (!v) return v === null ? '<div class="err">Couldn’t reach MatSideLIVE. Check the connection and try again.</div>' : v === 0 ? '<div class="mut">Not in the wrestler index.</div>' : '<div class="load">Loading…</div>';
  return `<div class="pfid pfn"><div class="l1" style="font-size:20px;font-weight:800;color:var(--hi)">${E(shownName(v.n))}</div></div>` + wlProf(v, k);
}


// 17 · Team
// A team at an event, for everyone (one-app plan stage 3): place, points, placed, bouts; up next while live; placers and the rest, each with his bouts under his row.
// rest[1]: 'b' or 'g' where one event holds the school's boys and girls. Place and points are the side's own group on FloWrestling's Team Scores (varsity), else All.
function teamPage(id, m, rest) {
  const t = rest[0], on = followsT(id, t), u = m.ui, op = u.tpo || {}, jvD = d => /\bjv\b|junior varsity/i.test(d || ''), sd = d => (/girl|women|ladies|female/i.test(d || '') ? 'g' : 'b');
  const all = entrants(m).filter(p => p.team === t), sides = new Set(all.map(p => sd(p.div))), two = sides.size > 1, sel = two ? (rest[1] === 'g' ? 'g' : 'b') : '';
  const base = all.filter(p => !two || sd(p.div) === sel), divs = [...new Set(base.map(p => p.div || '').filter(d => d && !jvD(d)))].sort(), jv = base.some(p => jvD(p.div)) && base.some(p => !jvD(p.div)), many = divs.length > 1;
  const G = m.scores.filter(x => !jvD(x.title) && x.items.length), g = (two && G.find(x => (sel === 'g') === (sd(x.title) === 'g') && !/^all$/i.test(x.title.trim()))) || G.find(x => /^all$/i.test(x.title.trim())) || G[0], row = (g?.items || []).find(x => x.teamName === t);
  const pls = {}; for (const bid of Object.keys(m.br)) for (const p of plc(m, bid)) { const k = key(p.name, p.teamName); if (!pls[k]) pls[k] = [p.label || ord(p.place), +p.place || 99]; }
  const ro = b => { const r = b.round || '', n = b.num || 0; return /^final$|\d(st|nd|rd|th) place/i.test(r) ? [2, 0, n] : /^cons/i.test(r) ? [1, -(b.x || 0), n] : [0, b.x || 0, n]; }; // the order he wrestled them: championship rounds, consolations, the placement bout
  const fin = evState(m) === 'final', live = evState(m) === 'live', pos = position(m);
  const ppl = base.map(p => { const bl = wrestlerBouts(m, p.key).sort((a, b) => { const x = ro(a), y = ro(b); return x[0] - y[0] || x[1] - y[1] || x[2] - y[2]; }); return { p, bl, r: record(m, p.key), nx: fin ? null : wrestlerBouts(m, p.key).find(b => !b.done), pl: pls[p.key] }; })
    .sort((a, b) => (many ? (a.p.div || '').localeCompare(b.p.div || '') : 0) || parseFloat(a.p.wt) - parseFloat(b.p.wt) || jvD(a.p.div) - jvD(b.p.div) || a.p.name.localeCompare(b.p.name));
  const placed = ppl.filter(x => x.pl).sort((a, b) => a.pl[1] - b.pl[1]), rest_ = ppl.filter(x => !x.pl), next = live ? ppl.filter(x => x.nx) : [], w = ppl.reduce((s, x) => s + x.r.w, 0), l = ppl.reduce((s, x) => s + x.r.l, 0);
  const sh = `#e/${id}/scores`, tile = (lab, v, s) => `<a href="${sh}"><b>${v}</b><span>${lab}</span>${s ? `<small>${s}</small>` : ''}</a>`; // every tile opens Team scores (Neil, 2026-12-11)
  const wtx = x => E((String(x.wt || '').match(/^\s*(\d+)\s*(?:lbs?\.?|[A-D])?\s*$/i) || [0, x.wt || ''])[1]), nmx = n => E(String(n || '').replace(/`/g, "'")), res = b => E(resultText(b).replace('Tech fall', 'TF').replace('Major', 'MD')), tag = p => (jv ? `<em>${jvD(p.div) ? 'JV' : 'VAR'}</em>` : ''), rl = b => normRound(b.round) || b.round || '';
  const opl = (b, k) => { const o = opp(b, k); return o ? `${nmx(o.name)} <u>${E(o.code || '')}</u>` : ''; };
  const when = (b, sm) => { const ps = pos[b.id]; if (!ps) return b.n != null && b.n !== '' ? '#' + E(b.n) : ''; const e = slot(m, ps.mat, ps.i) >= 2 ? etaFor(m, b, pos) : null; // where and when he wrestles next
    return [E(ML(ps.mat)), liveTxt(ps.act) ? 'live' : ps.act.activityStatus === 'held' ? 'not live' : lineLabel(m, ps.mat, ps.i).toLowerCase(), !sm && e && e.time && !/now|next/i.test(e.time) ? E(etaShort(e)) : ''].filter(Boolean).join(' · '); };
  const bout = (b, k) => { const me = b.top?.key === k ? b.top : b.bot; return `<a class="tpb${b.done && !me.winner ? ' lo' : ''}" href="#e/${id}/bout/${b.id}"><b>${b.done ? (me.winner ? 'W ' : 'L ') + res(b) : fin ? 'Not posted' : when(b, 1) || 'To come'}</b><span>${opl(b, k)}<small>${E(rl(b))}</small></span><i>›</i></a>`; };
  const line = x => { const { p, bl, r, pl } = x, k = p.key, o = !!op[k], lb = bl.filter(b => b.done).slice(-1)[0], me = lb && (lb.top?.key === k ? lb.top : lb.bot);
    return `<a class="tpw${o ? ' open' : ''}"${bl.length ? ` href="#" data-act="tpo" data-v="${E(k)}" aria-expanded="${o}"` : ` href="#e/${id}/w/${encodeURIComponent(k)}"`}><span class="n">${wtx(p)}</span><span class="o"><b>${nmx(p.name)}${followsW(id, k) ? ' ★' : ''}${tag(p)}</b>${pl && lb ? `<small>${r.w}-${r.l} · ${E(rl(lb))} · ${me.winner ? 'W' : 'L'} ${res(lb)}</small>` : ''}</span><span class="${pl ? 'p' : 'p rc'}">${pl ? E(pl[0]) : r.w + r.l ? r.w + '-' + r.l : ''}</span><i></i></a>`
      + (o && bl.length ? `<div class="tpl">${bl.map(b => bout(b, k)).join('')}<a class="tpb pf" href="#e/${id}/w/${encodeURIComponent(k)}"><b>Profile</b><i>›</i></a></div>` : ''); };
  const box = rows => `<div class="tpx">${rows}</div>`, sec = (h, a) => { if (!a.length) return ''; let out = `<h3 class="tph">${h}<span>${a.length}</span></h3>`; if (!many || h === 'Placers') return out + box(a.map(line).join(''));
    for (const d of [...new Set(a.map(x => x.p.div || ''))]) out += (d ? `<h3>${E(d)}</h3>` : '') + box(a.filter(x => (x.p.div || '') === d).map(line).join('')); return out; };
  const nn = x => (pos[x.nx.id] ? slot(m, pos[x.nx.id].mat, pos[x.nx.id].i) : 999), body = (two ? `<div class="seg">${[['b', 'Boys'], ['g', 'Girls']].map(([k, n]) => `<button class="${k === sel ? 'on' : ''}" data-href="#e/${id}/t/${encodeURIComponent(t)}/${k}">${n}</button>`).join('')}</div>` : '')
    + `<div class="stat tp4">${tile('Place', row ? ord(row.place) : '–', row ? 'of ' + g.items.length : '')}${tile('Points', row ? E(row.score) : '–')}${next.length ? tile('Still in', next.length, 'of ' + ppl.length) : tile('Placed', placed.length, 'of ' + ppl.length)}${tile('Bouts', `${w}-${l}`)}</div>`
    + (next.length ? `<h3 class="tph">Up next<span>${next.length}</span></h3>` + box(next.slice().sort((a, b) => nn(a) - nn(b) || a.nx.num - b.nx.num).map(x => `<a class="tpw" href="#e/${id}/bout/${x.nx.id}"><span class="n">${wtx(x.p)}</span><span class="o"><b>${nmx(x.p.name)}${tag(x.p)}</b><small>${[opp(x.nx, x.p.key) ? 'vs ' + opl(x.nx, x.p.key) : '', E(rl(x.nx))].filter(Boolean).join(' · ')}</small></span><span class="p sm">${when(x.nx) || 'No mat yet'}</span><i class="go">›</i></a>`).join('')) : '')
    + sec('Placers', placed) + sec(fin && placed.length ? 'Did not place' : 'Wrestlers', rest_) + (ppl.length ? '' : '<div class="card">Entries not posted</div>')
    + `<button class="${on ? 'btn' : 'fbtn'}" data-act="followteam" data-v="${E(t)}">${on ? '★ Following' : '☆ Follow'}</button>`;
  return shell({ ev: m.info.title, title: t, label: 'Team', meta: `${E(teamCode(m, t))} · ${ppl.length} entries`, back: ['back', 'Back'], tabs: true, id, active: 'scores', body });
}

// Share sheet
const SHARE_ICON = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9.5" cy="8" r="3.5"/><path d="M3.5 20c.6-3.4 3-5.5 6-5.5s5.4 2.1 6 5.5"/><path d="M18.5 8v6M15.5 11h6"/></svg>'; // share = invite icon, person with + (Neil, 2026-12-08, option D)
const APP_URL = 'https://matsidelive.github.io/';
// ☰ on My Events (Neil, 2026-12-09: "i want all of these things put into a menu icon at the top right"; "just have it come down from the top since thats where the icon is")
const MI = {
  qr: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="3.5" width="6.5" height="6.5" rx="1.2"/><rect x="14" y="3.5" width="6.5" height="6.5" rx="1.2"/><rect x="3.5" y="14" width="6.5" height="6.5" rx="1.2"/><path d="M14 14h2.5v2.5M20.5 14v.01M14 20.5h.01M17.5 20.5h3v-3"/></svg>',
  people: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.3"/><path d="M3 19.5c.6-3.2 3-5.2 6-5.2s5.4 2 6 5.2"/><circle cx="17" cy="9" r="2.6"/><path d="M16.5 14.4c2.4.2 4 1.9 4.5 4.6"/></svg>',
  go: '<svg class="mgo" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>',
};
function menuSheet() {
  const m = ACC.menu(), r0 = route(), sev = ACC.on && ACC.me() && r0[0] === 'e' && r0[1] && M[r0[1]]?.info; // Send this event, on event screens (Neil, 2026-12-09)
  const row = (act, extra, ic, t, sub, badge) => `<button class="mrow" data-act="${act}"${extra}><span class="mic">${ic}</span><span class="mtx"><b>${t}</b>${sub ? `<small>${sub}</small>` : ''}</span>${badge ? `<span class="mbadge">${badge}</span>` : ''}${MI.go}</button>`;
  const own = m.owner ? row('mgo', ' data-h="people"', MI.people, 'People', m.n ? `${m.n} waiting` : '', m.n || '') : ''; // Quick add is off (Neil, 2026-12-09: "lets turn off the quick add for now")
  const bell = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/></svg>';

  return `<div class="sheetbg mdbg" data-act="closesheet"><div class="mdrop" data-stop="1">${row('mgo', ' data-h="alerts"', bell, 'Alerts', ALERTS.n ? ALERTS.n + ' unread' : (ALERTS.list.length ? 'All read' : 'None yet'), ALERTS.n || '')}${sev ? row('sendev', '', SHARE_ICON, 'Send this event', '', '') : ''}${row('mgo', ' data-h="wl"', '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/></svg>', 'Wrestler lookup', '', '')}${row('shareapp', '', SHARE_ICON, 'Share MatSideLIVE', '', '')}${row('mgo', ' data-h="notif"', bell, 'Alert settings', NOTIFY.on ? 'On' : 'Off', '')}${ACC.on && ACC.me() ? row('sugmenu', '', '★', 'Suggestions', SUG.sum(), '') : ''}${typeof THEME !== 'undefined' ? row('thmenu', '', THEME.icon, 'Color theme', THEME.name(), '') : ''}${own}</div></div>`;
}
// ---- Send this event to someone on MatSideLIVE (Neil, 2026-12-09: "the ability to send events to other users of the app, but do not preassign
// the user's favorites"; "Just a simple list of all approved users. You can pick one or all users in the list. There is no select all button"; "Only show 1st name").
// The Mac keeps /dir (approved people: first name, and which events each has); a send is /send/<to>/<k> {ev, t, from, at}, kept for good.
function dname(d, u) { const p = (d || {})[u] || {}, f = p.f || 'Someone'; // first name; plus last initial when another person has the same first name (Neil, 2026-12-09)
  return p.l && Object.values(d).filter(x => (x.f || '').toLowerCase() === f.toLowerCase()).length > 1 ? `${f} ${p.l}.` : f; }
const SEND = { id: null, pick: new Set(), dir: null, busy: false, msg: '' };
function sendSheet() {
  const id = SEND.id, me = ACC.me()?.uid, t = M[id]?.info?.title || Store.get().events[id]?.title || 'this event';
  const ppl = Object.entries(SEND.dir || {}).filter(([u]) => u !== me).sort((a, b) => dname(SEND.dir, a[0]).localeCompare(dname(SEND.dir, b[0])));
  const rows = SEND.dir == null ? '<div class="mut" style="padding:14px 4px">Loading…</div>' : !ppl.length ? '<div class="mut" style="padding:14px 4px">Nobody else is on MatSideLIVE yet.</div>'
    : ppl.map(([u, p]) => { const has = p.ev && p.ev[id], on = SEND.pick.has(u);
      return `<button class="sndp${on ? ' on' : ''}${has ? ' has' : ''}" ${has ? 'disabled' : `data-act="sndp" data-v="${E(u)}"`}><span class="av">${E((p.f || '?')[0].toUpperCase())}</span><b>${E(dname(SEND.dir, u))}</b>${has ? '<small>Has it</small>' : '<i class="ck"></i>'}</button>`; }).join('');
  const n = SEND.pick.size, one = n === 1 && dname(SEND.dir, [...SEND.pick][0]);
  const btn = SEND.msg ? `<div class="sndok">${E(SEND.msg)}</div>` : `<button class="btn" data-act="sndgo"${n && !SEND.busy ? '' : ' disabled'}>${SEND.busy ? 'Sending…' : !n ? 'Pick who gets it' : one ? 'Send to ' + E(one) : `Send to ${n} people`}</button>`;
  return `<div class="sheetbg" data-act="closesheet"><div class="sheet" data-stop="1"><div class="grab"></div><h2>Send this event</h2>
    <div class="mut">${E(t)}${M[id]?.info?.start ? ' · ' + E(fmtDate(M[id].info.start, M[id].info.tz)) : ''}</div>
    <div class="sndl">${rows}</div>${btn}</div></div>`;
}
function sendRedraw() { if (sheetOpen?.querySelector('.sndl')) { const d = document.createElement('div'); d.innerHTML = sendSheet(); sheetOpen.querySelector('.sheet').innerHTML = d.firstElementChild.querySelector('.sheet').innerHTML; } }
async function sendGo() {
  const me = ACC.me(); if (!me || !SEND.pick.size || SEND.busy) return;
  const id = SEND.id, t = String(M[id]?.info?.title || Store.get().events[id]?.title || '').slice(0, 120), to = [...SEND.pick];
  SEND.busy = true; sendRedraw();
  const ok = await Promise.all(to.map(u => ACC.write('POST', `/send/${u}`, { ev: String(id), t, from: me.uid, at: { '.sv': 'timestamp' } }).then(() => 1, () => 0)));
  SEND.busy = false; const sent = to.filter((u, i) => ok[i]).map(u => dname(SEND.dir, u));
  LOG('sent event', { event: id, detail: sent.join(', ') });
  SEND.msg = sent.length === to.length ? `Sent to ${sent.length === 1 ? sent[0] : sent.length + ' people'}` : `Couldn't send to ${to.length - sent.length}. Try again.`;
  if (sent.length === to.length) { sendRedraw(); setTimeout(() => { if (sheetOpen?.querySelector('.sndl')) closeSheet(); }, 1400); }
  else { to.forEach((u, i) => ok[i] && SEND.pick.delete(u)); sendRedraw(); setTimeout(() => { SEND.msg = ''; sendRedraw(); }, 2200); }
}
// What others sent me: a bar on My Events until it's opened or dismissed (marked done, never deleted)
const INBOX = { list: [], dir: {}, at: 0,
  async load(force) {
    const me = ACC.on && ACC.me(); if (!me || (!force && Date.now() - this.at < 30000)) return false; this.at = Date.now();
    try { const [s, d] = await Promise.all([ACC.write('GET', `/send/${me.uid}`), ACC.write('GET', '/dir')]); this.dir = d || {};
      const l = Object.entries(s || {}).filter(([, x]) => x && !x.done && x.ev).map(([k, x]) => ({ k, ...x })).sort((a, b) => b.at - a.at);
      const seen = new Set(), out = l.filter(x => !seen.has(x.ev) && seen.add(x.ev)); // the same event from two people shows once (newest)
      const ch = JSON.stringify(out) !== JSON.stringify(this.list); this.list = out; return ch; } catch (e) { return false; } },
  done(ev) { const me = ACC.me(); if (!me) return; const ks = []; for (const x of this.list) if (x.ev === ev) ks.push(x.k); this.list = this.list.filter(x => x.ev !== ev); this.at = Date.now();
    // every send of this event to me is closed, not just the newest
    ACC.write('GET', `/send/${me.uid}`).then(s => Object.entries(s || {}).forEach(([k, x]) => { if (x?.ev === ev && !x.done) ACC.write('PUT', `/send/${me.uid}/${k}/done`, { '.sv': 'timestamp' }).catch(() => {}); })).catch(() => {}); },
  bar() { return this.list.map(x => { const has = Store.get().events[x.ev], who = dname(this.dir, x.from);
    return `<div class="anew sndb"><a href="#sent/${E(x.ev)}"><span class="sndt">${E(who)} sent you ${E(x.t || 'an event')}${has ? '<small>It\'s in My Events</small>' : ''}</span><span class="g">${has ? 'Open' : 'Add'} ›</span></a><button class="sndx" data-act="inbx" data-v="${E(x.ev)}" aria-label="Dismiss">×</button></div>`; }).join(''); } };
function appShareSheet() { // the app itself: QR to scan at the mat, or send the link (Neil, 2026-12-08; draft)
  return `<div class="sheetbg" data-act="closesheet"><div class="sheet" data-stop="1"><div class="grab"></div><h2>Share MatSideLIVE</h2>
    <div class="qrc"><img src="img/qr-app.png" alt="QR code for ${APP_URL}"></div>
    <input class="inp" style="font-size:13px;text-align:center" readonly value="${APP_URL}" id="shareurl">
    <button class="btn" data-act="sendlink">Send link…</button><button class="btn sec" data-act="copy">Copy link</button><button class="skip" data-act="closesheet">Close</button></div></div>`;
}

// ---------------- Clicks ----------------
let sheetOpen = null;
function openSheet(html, sec) { closeSheet(); const d = document.createElement('div'); d.innerHTML = html; sheetOpen = d.firstElementChild; document.body.appendChild(sheetOpen); fadeCut(); swipeClose(sheetOpen);
  const sh = sheetOpen.querySelector('.sheet'), t = sec && sec !== 'fol' && sh?.querySelector(`[data-sec="${sec}"]`); if (t) { const want = t.getBoundingClientRect().top - sh.getBoundingClientRect().top + sh.scrollTop - 14, room = want - (sh.scrollHeight - sh.clientHeight);
      if (room > 0) { const sp = document.createElement('div'); sp.style.height = room + 'px'; const ft = sh.querySelector('.sfoot'); ft ? sh.insertBefore(sp, ft) : sh.appendChild(sp); } // room below, so a section near the end still lands at the top (Neil, 2026-12-08: "each button returns the same filter screen?")
      sh.scrollTop = Math.max(0, want); (t.tagName === 'H3' ? t : t.nextElementSibling?.tagName === 'H3' ? t.nextElementSibling : t).classList.add('hl'); } } // the tapped section's title turns blue, so it's clear where the sheet opened
function reSheet(html) { const y = sheetOpen?.querySelector('.sheet')?.scrollTop || 0; openSheet(html); const sh = sheetOpen?.querySelector('.sheet'); if (sh) sh.scrollTop = y; } // a pick redraws the sheet in place
// Every popup closes with a swipe down from its top, like a phone sheet (Neil, 2026-12-08: "filter popup doesnt allow a slide down to close")
function swipeClose(bg) {
  const sh = bg?.querySelector('.sheet'); if (!sh) return; let y0 = null, dy = 0, t0 = 0;
  sh.addEventListener('touchstart', e => { if (sh.scrollTop > 0 && !e.target.closest('.grab')) { y0 = null; return; } y0 = e.touches[0].clientY; dy = 0; t0 = Date.now(); sh.style.transition = 'none'; }, { passive: true });
  sh.addEventListener('touchmove', e => { if (y0 == null) return; dy = e.touches[0].clientY - y0; if (dy <= 0) { sh.style.transform = ''; return; } if (e.cancelable) e.preventDefault(); sh.style.transform = `translateY(${dy}px)`; }, { passive: false });
  sh.addEventListener('touchend', () => { if (y0 == null) return; y0 = null; sh.style.transition = 'transform .18s ease-out';
    if (dy > 90 || (dy > 30 && dy / Math.max(1, Date.now() - t0) > 0.5)) { sh.style.transform = 'translateY(100%)'; setTimeout(() => { if (sheetOpen === bg) { closeSheet(); soft(); } }, 170); } else sh.style.transform = ''; });
}
function closeSheet() { if (sheetOpen) { sheetOpen.remove(); sheetOpen = null; } }
document.addEventListener('click', async e => {
  const a = e.target.closest('[data-act],[data-href],a[href="#back"]');
  if (!a) return;
  if (a.matches('a[href="#back"]')) { e.preventDefault(); history.length > 1 ? history.back() : go('home'); return; }
  if (a.dataset.href) { go(a.dataset.href.slice(1)); return; }
  if (a.tagName !== 'A' && a.closest('a[href]')) e.preventDefault(); // a button inside a card link acts, it does not open the card
  const act = a.dataset.act, v = a.dataset.v, r = route(), id = r[1] || inPane() || undefined, m = id && model(id);
  if (act === 'closesheet') { if (e.target.closest('[data-stop]') && a.classList.contains('sheetbg')) return; closeSheet(); render(true); return; }
  if (['search', 'pendw'].includes(act)) return;
  e.preventDefault();
  switch (act) {
    case 'alertgo': { const u = a.dataset.v || './'; ALERTS.read([a.dataset.id]); const h = (u.split('#')[1] || 'home'); location.hash = h; return; }
    case 'tvcast': closeSheet(); TV.open(id); return;
    case 'sendev': closeSheet(); Object.assign(SEND, { id, pick: new Set(), dir: null, busy: false, msg: '' }); openSheet(sendSheet());
      ACC.write('GET', '/dir').then(d => { SEND.dir = d || {}; sendRedraw(); }, () => { SEND.dir = {}; SEND.msg = "Couldn't load the list. Try again."; sendRedraw(); }); return;
    case 'sndp': SEND.pick.has(v) ? SEND.pick.delete(v) : SEND.pick.add(v); sendRedraw(); return;
    case 'sndgo': return sendGo();
    case 'inbx': INBOX.done(v); return render();
    case 'wltf': { const t = a.dataset.t, st = Store.get(), on = (st.ft || []).some(x => ftKey(x) === ftKey(t)); st.ft = on ? st.ft.filter(x => ftKey(x) !== ftKey(t)) : [...(st.ft || []), t]; Store.set(st); LOG(on ? 'unfollowed team' : 'followed team', { detail: t + ' (lookup)' }); const el = document.getElementById('wlres'); if (el && route()[1] !== 't') { el.innerHTML = wlList(); return; } return render(); }
    case 'sugmenu': { const d = sheetOpen?.querySelector('.mdrop'); if (d) d.innerHTML = SUG.menu(); return; }
    // ☰ › Color theme (theme.js; Neil, 2026-12-26): its own menu as Suggestions has; a tap changes the scheme at once and saves it with the profile
    case 'thmenu': { const d = sheetOpen?.querySelector('.mdrop'); if (d) d.innerHTML = THEME.menu(); return; }
    case 'thset': { const k = a.dataset.k || ''; if (THEME.cur() !== k) LOG('color theme', { detail: THEME.name(k) }); THEME.set(k); const d = sheetOpen?.querySelector('.mdrop'); if (d) d.innerHTML = THEME.menu(); return; }
    case 'sugback': { const d = sheetOpen?.querySelector('.mdrop'), t = document.createElement('div'); t.innerHTML = menuSheet(); if (d) d.innerHTML = t.querySelector('.mdrop').innerHTML; return; }
    case 'sugt': { const st = Store.get(), k = a.dataset.k, on = SUG.on(k); st.sugt = { ...(st.sugt || {}), [k]: on ? 0 : 1 }; Store.set(st); LOG(`${on ? 'turned off' : 'turned on'} ${k === 'd' ? 'dual' : 'tournament'} suggestions`, {}); a.classList.toggle('on', !on); a.setAttribute('aria-checked', String(!on)); if (route()[0] === 'home') render(); return; }
    case 'sugadd': SUG.add(a.dataset.id); return render();
    case 'suglater': SUG.hide(a.dataset.id, false); return render();
    case 'sugno': SUG.hide(a.dataset.id, true); return render();
    case 'remove': if (a.dataset.confirm === '1') { LOG('removed event', { event: a.dataset.id, title: Store.ev(a.dataset.id)?.title }); Store.remove(a.dataset.id); render(); } else { a.dataset.confirm = '1'; a.textContent = 'Remove?'; a.style.fontSize = '12px'; a.style.color = '#f87171'; } return;
    case 'when': SR.when = v; return srDraw();
    case 'loc': return askLocation(true);
    case 'gatego': return gateGo();
    case 'clearsearch': SR = { ...SR, q: '', res: null, err: '', mode: '', t: 0, zipOn: false }; return draw(addScreen());
    case 'zipgo': return zipGo();
    case 'qclr': { const b = a.closest('.sbx,form.qf'), q = b && b.querySelector('input'); if (q) { q.value = ''; b.classList.remove('has'); q.dispatchEvent(new Event('input', { bubbles: true })); q.focus(); } return; }
    case 'nearadd': { const e = (SR.res || []).find(x => x.id === a.dataset.id); if (!e) return; const [venue, city] = e.place.split(' · ').length > 1 ? e.place.split(' · ') : [e.place, ''];
      Store.saveEv(e.id, { title: e.title, start: e.start, end: e.end, venue: venue || '', city: (city || '').replace(/,\s*[A-Z]{2}$/, ''), state: ((city || '').match(/,\s*([A-Z]{2})$/) || [])[1] || '', setupDone: true });
      LOG('added event', { event: e.id, title: e.title, detail: SR.mode !== 'local' ? 'from search' : SR.zip === 'me' ? 'near my location' : 'near ZIP ' + SR.zip }); if (route()[0] === 'home') return render(true); return draw(addScreen()); }
    case 'qgo': { const f = document.querySelector('form.qf'); if (f) f.requestSubmit(); return; } // arrow in the event box (Option A, Neil + ChatGPT review, 2026-12-15)
    case 'zipme': return zipMe();
    case 'liveme': SR.lerr = ''; navigator.geolocation.getCurrentPosition(p => { LOG('searched', { detail: 'Live now · my location' }); SR.pos = [p.coords.latitude, p.coords.longitude]; if (route()[0] === 'add' && !route()[1]) draw(addScreen()); }, e => { SR.lerr = e.code === 1 ? 'Location is off for MatSideLIVE.' : 'Couldn’t find your location.'; if (route()[0] === 'add' && !route()[1]) draw(addScreen()); }, { timeout: 15000, maximumAge: 6e5 }); return;
    case 'wltg': (WL.tg = WL.tg || {})[a.dataset.k] = v; return soft(); // Boys | Girls on a team's page
    case 'pfmu': (WL.mu = WL.mu || {})[a.dataset.k] = v === '1'; return soft(); // Season | Matchups on a profile (a team section's views: team.js)
    case 'wlev': { const k = a.dataset.k || route()[1], o = WL.open[k] || (WL.open[k] = {}); o[v] = !o[v]; if (route()[0] !== 'wl') return soft(); const y = scY(); draw(wlPage(k)); scTo(y); return; }
    case 'wlst': { const x = WL.rk?.[v]; if (!x) return; const st = Store.get(), is = wlIs(x[9], x[1], x[2]); st.fw = st.fw || [];
      if (st.fw.some(is)) { if (!a.classList.contains('ask')) { a.className = 'wlts on ask'; a.textContent = 'Unfollow?'; return; } st.fw = st.fw.filter(g => !is(g)); LOG('unfollowed wrestler', { detail: `${x[1]} (lookup)` }); }
      else { st.fw.push({ key: key(x[1], x[2]), name: x[1], team: x[2], ...(x[9]?.[0] ? { pid: x[9][0] } : {}), ...(x[9]?.length > 1 ? { pids: x[9].slice(1) } : {}) }); LOG('followed wrestler', { detail: `${x[1]} (lookup)` }); }
      Store.set(st); const b = document.createElement('div'); b.innerHTML = wlStar(x); a.replaceWith(b.firstChild); return; }
    case 'wlfol': { const p = WL.pg[v]; if (!p) return; const st = Store.get(), fk = key(p.n, p.t); st.fw = st.fw || [];
      const i = st.fw.findIndex(wlIs([p.pid, ...(WL.rk?.[v]?.[9] || [])], p.n, p.t));
      if (i >= 0) { st.fw.splice(i, 1); LOG('unfollowed wrestler', { detail: p.n }); } else { st.fw.push({ key: fk, name: p.n, team: p.t, ...(p.pid ? { pid: p.pid } : {}) }); LOG('followed wrestler', { detail: `${p.n} (lookup)` }); }
      Store.set(st); if (route()[0] !== 'wl') return soft(); const y = scY(); draw(wlPage(v)); scTo(y); return; } // not a wl page: the profile inside a pane of the team screen
    case 'state': return openSheet(stDrop(a));
    case 'stset': SR.st = v || null; closeSheet(); return srDraw();
    // no team or wrestler steps: Open goes straight to the event (Neil, 2026-12-11: "Go directly to the event page with no one followed, they can use filters and favorites from that screen")
    // Open tapped before Flo's details arrived: the search result's name, date and place until loadEvent saves the real ones
    case 'open': { const eid = a.dataset.id; const mm = model(eid); if (!mm.info) mm.info = preInfoOf(eid); const sh = SHARED && SHARED.id === eid ? SHARED : null; Store.saveEv(eid, { title: mm.info.title, start: mm.info.start, end: mm.info.end, venue: mm.info.venue, city: mm.info.city, state: mm.info.state, tz: mm.info.tz, setupDone: true, ...(sh && (sh.teams.length || sh.wrestlers.length) ? { teams: sh.teams, wrestlers: sh.wrestlers } : {}) }); LOG(sh ? 'added event from shared link' : 'added event', { event: eid, title: mm.info.title }); SHARED = null; return (typeof WIDE !== 'undefined' && WIDE.goEv && WIDE.goEv(eid)) || go(`e/${eid}/auto`); }
    case 'preview': { const eid = a.dataset.id, mm = model(eid); if (!mm.info) mm.info = preInfoOf(eid); PV.add(eid); PV.from(eid, [location.hash.slice(1) || 'home', scY()]); LOG('previewed event', { event: eid, title: mm.info.title }); return (typeof WIDE !== 'undefined' && WIDE.goEv && WIDE.goEv(eid)) || go(`e/${eid}/event`); }
    case 'pvback': { const [h, y] = PV.from(a.dataset.id) || ['home', 0]; go(h); if (y) setTimeout(() => scTo(y), 120); return; }
    case 'pvadd': { const eid = a.dataset.id, i = model(eid).info || preInfoOf(eid); Store.saveEv(eid, { title: i.title, start: i.start, end: i.end, days: i.days, venue: i.venue, city: i.city, state: i.state, tz: i.tz, setupDone: true }); LOG('added event', { event: eid, title: i.title, detail: 'from preview' }); document.querySelector('.pvb')?.remove(); LASTHTML = ''; return soft(); }
    case 'followteam': toggleT(id, v); return soft();
    case 'unfask': m.ui.unfAsk = v; return soft();
    case 'unfno': m.ui.unfAsk = null; return soft();
    case 'unfyes': { const w = fol(id).wrestlers.find(x => x.key === v); m.ui.unfAsk = null; if (w) toggleW(id, entrantOf(m, v) || w); return soft(); }
    case 'followw': { const p = entrantOf(m, v) || { key: v, name: v.split('|')[0], team: v.split('|')[1] }; toggleW(id, p); return soft(); }
    case 'nowmode': m.ui.nowMode = v; if (v === 'all') { m.ui.fTeam = m.ui.fWt = m.ui.fMat = m.ui.fFol = m.ui.fWr = m.ui.fDiv = null; } if (sheetOpen) { reSheet(nowFilterSheet(id, m)); } return soft();
    case 'nowfilter': return openSheet(nowFilterSheet(id, m), v); // opens at the section tapped (filter review, Neil 2026-12-08)
    case 'folchip': { const f = fol(id); if (m.ui.nowMode !== 'following' && f.wrestlers.length) { m.ui.nowMode = 'following'; m.ui.fFol = null; soft(); } return openSheet(nowFilterSheet(id, m), 'fol'); } // every tap opens the list, All followed already ticked; keep everyone or pick one, then Done (Neil, 2026-12-08, option A)
    case 'ffol': { const u = m.ui; if (v === '*') { const on = u.nowMode === 'following' && !u.fFol; u.fFol = null; u.nowMode = on ? 'all' : 'following'; }
      else { // each followed wrestler and team is its own pick, all ticked to start; untick any you don't want (Neil, 2026-12-08)
        const all = folItems(id).map(([x]) => x), was = u.nowMode !== 'following' ? [] : u.fFol ? [...u.fFol] : all;
        const l = was.includes(v) ? was.filter(x => x !== v) : [...was, v];
        if (!l.length) { u.fFol = null; u.nowMode = 'all'; } else { u.nowMode = 'following'; u.fFol = all.every(x => l.includes(x)) ? null : l; } }
      reSheet(nowFilterSheet(id, m)); return soft(); }
    case 'fopen': if (!a.closest('.evb .hflt.na')) { document.documentElement.classList.toggle('fopen'); FOY = scY(); } return; // the strip slides out from behind the status row (Neil, 2026-12-11)
    case 'fsopen': m.ui.fsOpen = !m.ui.fsOpen; return soft();
    case 'folt': m.ui.folT = !m.ui.folT; return soft();
    case 'folw': m.ui.folW = m.ui.folW === false; return soft();
    case 'hprev': HPREV = !HPREV; render(true); return;
    case 'hreplay': HRPL = !HRPL; render(true); return;
    case 'hsec': { const h = document.getElementById('sec-' + v); const s = typeof WIDE !== 'undefined' && WIDE.on && WIDE.hsc ? WIDE.hsc() : SC(); if (h && s) s.scrollTo({ top: h.getBoundingClientRect().top - s.getBoundingClientRect().top + s.scrollTop - 6, behavior: 'smooth' }); return; }
    case 'wsort': m.ui.wsort = v; return soft();
    case 'wgrp': { const k = m.ui.wsort || 'name', o = (m.ui.wopen ||= {})[k] ||= []; const i = o.indexOf(v); if (i < 0) o.push(v); else o.splice(i, 1); return soft(); }
    case 'wall': m.ui.wsort = 'name'; m.ui.ewq = ''; soft(); setTimeout(() => document.querySelector('.folw .fsh.fix')?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 50); return;
    case 'wbyteam': m.ui.wsort = 'team'; m.ui.ewq = ''; soft(); setTimeout(() => document.querySelector('.folw .wsrt')?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 50); return;
    case 'wbydiv': m.ui.folW = true; m.ui.wsort = 'div'; soft(); setTimeout(() => document.querySelector('.folw .wsrt')?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 50); return;
    case 'wbywt': m.ui.folW = true; m.ui.wsort = 'wt'; soft(); setTimeout(() => document.querySelector('.folw .wsrt')?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 50); return;
    case 'rmf': { const u = m.ui, [t, ...r] = v.split(':'), x = r.join(':');
      if (t === 'fol') { if (x === '*' || !u.fFol) { u.fFol = null; u.nowMode = 'all'; } else { u.fFol = u.fFol.filter(y => y !== x); if (!u.fFol.length) { u.fFol = null; u.nowMode = 'all'; } } }
      else if (t === 'wr') { u.fWr = (u.fWr || []).filter(y => y !== x); if (!u.fWr.length) u.fWr = null; }
      else if (t === 'team') u.fTeam = fTog(u.fTeam, x); else if (t === 'div') u.fDiv = fTog(u.fDiv, x); else if (t === 'wt') u.fWt = (u.fWt || []).some(w => String(w) === x) ? fTog(u.fWt, u.fWt.find(w => String(w) === x)) : u.fWt; else if (t === 'mat') u.fMat = fTog(u.fMat, x);
      return soft(); }
    case 'wrsheet': return openSheet(wrSheet(id, m));
    case 'wrstar': { // follow from the Wrestler filter (Neil, 2026-12-08); unfollow asks first, like the Event tab
      if (!followsW(id, v)) { const p = entrantOf(m, v); if (p) toggleW(id, p); a.className = 'wst on'; a.textContent = '★'; const c = wColor(id, v); if (c) a.style.color = c; return soft(); }
      if (!a.dataset.ask) { a.dataset.ask = '1'; a.className = 'wst on ask'; a.textContent = 'Unfollow?'; return; }
      const w = folW(id, v); if (w) toggleW(id, w); delete a.dataset.ask; a.className = 'wst'; a.style.color = ''; a.textContent = '☆'; return soft(); }
    case 'fwr': { let l = m.ui.fWr || []; l = l.includes(v) ? l.filter(x => x !== v) : [...l, v]; m.ui.fWr = l.length ? l : null; a.classList.toggle('on', l.includes(v)); return soft(); }
    case 'clearwr': m.ui.fWr = null; closeSheet(); return soft();
    case 'tpo': { const o = m.ui.tpo || (m.ui.tpo = {}); if (o[v]) delete o[v]; else o[v] = 1; return render(true); }
    case 'wbouts': m.ui.fWr = [v]; location.hash = `#e/${id}/bouts`; return;
    case 'pfgo': { const pn = a.closest('.tm3 .tpb'); if (pn) { const t = pn.querySelector('[id="' + v + '"]'); if (t) pn.scrollTo({ top: Math.max(0, pn.scrollTop + t.getBoundingClientRect().top - pn.getBoundingClientRect().top - 8), behavior: 'smooth' }); return; } // inside a pane: the pane scrolls
      const t = document.getElementById(v), hb = SC()?.getBoundingClientRect().top || 0; if (t) scTo(scY() + t.getBoundingClientRect().top - hb - 8, true); return; }
    case 'pfev': { const o = m.ui.pfo || (m.ui.pfo = {}); o[v] = !pfOpen(m, v); return soft(); }
    case 'pfwin': m.ui.pfw = m.ui.pfw === v ? null : v; return soft();
    case 'fteam': m.ui.fTeam = fTog(m.ui.fTeam, v); reSheet(nowFilterSheet(id, m)); return;
    case 'fdiv': m.ui.fDiv = fTog(m.ui.fDiv, v); reSheet(nowFilterSheet(id, m)); return;
    case 'fwt': m.ui.fWt = fTog(m.ui.fWt, v); reSheet(nowFilterSheet(id, m)); return;
    case 'fmat': m.ui.fMat = fTog(m.ui.fMat, v); reSheet(nowFilterSheet(id, m)); return;
    case 'clearfilters': m.ui.fTeam = m.ui.fWt = m.ui.fMat = m.ui.fFol = m.ui.fWr = m.ui.fDiv = null; m.ui.nowMode = 'all'; closeSheet(); return render();
    case 'expand': if (typeof WIDE !== 'undefined' && WIDE.on && localStorage.getItem('msl_mexp') === '1') { const sh = m.ui.mshut || []; m.ui.mshut = sh.includes(v) ? sh.filter(x => x !== v) : [...sh, v]; return soft(); } m.ui.expand = m.ui.expand === v ? null : v; return soft();
    case 'mexpall': { const on = localStorage.getItem('msl_mexp') !== '1'; try { localStorage.setItem('msl_mexp', on ? '1' : '0'); } catch (e) {} m.ui.mshut = []; m.ui.expand = null; LOG(on ? 'expanded all mats' : 'collapsed all mats', { event: id }); return soft(); }
    case 'wcolor': openSheet(colorSheet(id, v)); return;
    case 'setcolor': { const f = fol(id), k = a.dataset.k; Store.saveEv(id, { wrestlers: f.wrestlers.map(w => w.key === k ? { ...w, color: v } : w) }); LOG('wrestler color', { event: id, detail: `${k.split('|')[0]} ${v ? WCOLORS.find(x => x[1] === v)?.[0] : 'standard'}` }); openSheet(colorSheet(id, k)); return soft(); }
    case 'bmore': m.ui[v] = !m.ui[v]; return soft();
    case 'div': m.ui.div = v; if (m.ui.fDiv && !m.ui.fDiv.includes(v)) m.ui.fDiv = [...m.ui.fDiv, v]; return render();
    case 'scoregroup': m.ui.scoreGroup = v; return render();
    case 'brview': m.ui.brView = v; return render();
    case 'brfs': return brFull(true);
    case 'shareapp': LOG('opened app share'); return openSheet(appShareSheet());
    case 'menu': if (sheetOpen?.classList.contains('mdbg')) { closeSheet(); return; } closeSheet(); { const d = document.createElement('div'); d.innerHTML = menuSheet(); sheetOpen = d.firstElementChild; document.body.appendChild(sheetOpen);
      // placed from the ☰ button's real spot on this phone, so it never runs into the top of the screen (Neil, 2026-12-09), with the ☰ drawn above the dimming
      const r = a.getBoundingClientRect(), dr = sheetOpen.querySelector('.mdrop'); dr.style.top = Math.round(r.bottom + 8) + 'px'; dr.style.right = Math.round(innerWidth - r.right) + 'px';
      const k = a.cloneNode(true); k.className = 'hs hmenu mkey' + (a.classList.contains('bmn') ? ' mkb' : ''); { const sv = a.querySelector('svg')?.getBoundingClientRect(), ks = k.querySelector('svg'); if (sv && ks) { ks.style.width = sv.width + 'px'; ks.style.height = sv.height + 'px'; } if (a.closest('.hmb')) k.classList.add('mkh'); } k.dataset.act = 'closesheet'; k.querySelector('.mdot')?.remove(); Object.assign(k.style, { top: r.top + 'px', left: r.left + 'px', width: r.width + 'px', height: r.height + 'px' }); sheetOpen.appendChild(k); } return; // drops down under the ☰, no swipe sheet
    case 'mgo': closeSheet(); if (a.dataset.h === 'wl' && !route()[0].startsWith('wl')) WL.from = location.hash.slice(1) || 'home'; location.hash = a.dataset.h; return; // the lookup's back returns to where it was opened (an event, or My Events)
    case 'sendlink': { const d = { url: APP_URL }; // the link only, no text (Neil, 2026-12-09)
      if (navigator.share) { try { await navigator.share(d); LOG('sent app link'); } catch (err) {} return; }
      try { await navigator.clipboard.writeText(APP_URL); a.textContent = 'Link copied'; } catch (err) { document.getElementById('shareurl').select(); a.textContent = 'Press and hold to copy'; } return; }
    case 'copy': { const inp = document.getElementById('shareurl'); try { await navigator.clipboard.writeText(inp.value); a.textContent = 'Copied'; LOG('copied share link', { detail: inp.value }); } catch (err) { inp.select(); a.textContent = 'Press and hold to copy'; } return; }
    case 'retry': m.loaded = false; m.err = ''; return render();
    case 'replayauto': REPLAY.auto = !REPLAY.auto; return soft();
  }
});
document.addEventListener('submit', e => {
  e.preventDefault(); const act = e.target.dataset.act;
  if (act === 'gate') { document.activeElement.blur(); return gateGo(); }
  if (act === 'zip') return zipGo();
  if (act === 'wls') { const q = (document.getElementById('wlq').value || '').trim(); document.activeElement.blur(); clearTimeout(wlTimer); if (q) { wlSearch(q); LOG('searched', { detail: 'Wrestler ' + q }); } return; }
  if (act === 'search') { const q = document.getElementById('q').value.trim(); if (q) { doSearch(q); LOG('searched', { detail: q }); } document.activeElement.blur(); }
  if (act === 'pendw') {
    const id = route()[1] || inPane(), f = fol(id), inp = document.getElementById('pw'), name = inp.value.trim().replace(/\s+/g, ' ');
    if (nm(name).length < 2) { document.getElementById('pwerr').textContent = 'Enter a first and last name.'; return; }
    const k = 'pending:' + name.toLowerCase();
    if (!f.wrestlers.some(w => w.key === k)) { Store.saveEv(id, { wrestlers: [...f.wrestlers, { key: k, name, team: '', pending: true }], noWrestler: false }); LOG('followed wrestler', { event: id, detail: `${name} (not entered yet)` }); }
    resolvePending(id, model(id)); return render();
  }
});
document.addEventListener('input', e => {
  { const b = e.target.closest?.('.sbx,form.qf'); if (b) b.classList.toggle('has', !!e.target.value); }
  if (e.target.id === 'wlq') return wlTyped(e.target.value);
  if (e.target.id === 'ewq') { const m = model(route()[1] || inPane()); m.ui.ewq = e.target.value; const q = e.target.value.trim().toLowerCase(); document.querySelector('.folw .wrl')?.classList.toggle('q', !!q); document.querySelectorAll('.folw .wrr').forEach(b => { b.hidden = !!q && !b.dataset.k.includes(q); }); document.querySelectorAll('.folw .wgh').forEach(h => { h.hidden = ![...document.querySelectorAll('.folw .wrr')].some(b => !b.hidden && b.dataset.g === h.dataset.g); }); return; }
  if (e.target.id === 'mwq') { const q = e.target.value.trim().toLowerCase(); document.querySelectorAll('.wrl .wrr').forEach(b => { b.hidden = !!q && !b.dataset.k.includes(q); }); return; }
  if (e.target.dataset.act === 'replay') { REPLAY.cut = e.target.value / 1000; const m = model(route()[1]); buildBouts(m); refreshSched(m).then(soft); }
});

// ---------------- Stay on the newest version ----------------
// Phones can hold a saved copy of the page for up to 10 minutes after an update. Ask the site for the current page (no saved copy);
// if it names newer app files than the ones running, reload once.
async function freshCheck() {
  try {
    const mine = (document.querySelector('script[src*="app.js"]')?.getAttribute('src') || '').split('v=')[1] || '';
    const html = await (await fetch(location.pathname + '?fresh=' + Date.now(), { cache: 'no-store' })).text();
    const live = (html.match(/app\.js\?v=(\d+)/) || [])[1] || '';
    if (live && live !== mine && !READY && sessionStorage.getItem('msl_reloaded') !== live) { sessionStorage.setItem('msl_reloaded', live); const u = new URL(location.href); u.searchParams.set('v', live); location.replace(u.href); return true; }
  } catch (e) {}
  return false;
}
// Only at start-up, before location is asked for: a reload in the middle of use would make the iPhone ask for location again.

// ---------------- Start ----------------
(function start() {
  if (REPLAY) document.body.classList.add('rp');
  flushLog(); checkAccess();
  Promise.race([freshCheck(), new Promise(r => setTimeout(() => r(false), 3000))]).then(reloading => {
    if (reloading) return;
    READY = true;
    if (!ACC.on && User.get()?.name && NB.status === 'want') askLocation(false); // access on: no location (Neil, 2026-12-09: "Bypass location requirements")
  });
  if (Q.get('e')) { // opened from a shared link
    const id = FLO.parseId(Q.get('e')) || Q.get('e');
    const t = (Q.get('t') || '').split('~').filter(Boolean), w = (Q.get('w') || '').split('~').filter(Boolean).map(k => k.startsWith('pending:') ? { key: k, name: k.slice(8).replace(/\b\w/g, c => c.toUpperCase()), team: '', pending: true } : { key: k, name: k.split('|')[0], team: k.split('|')[1] || '' });
    if (Store.ev(id)) { const f = Store.ev(id); Store.saveEv(id, { teams: [...new Set([...f.teams, ...t])], wrestlers: [...f.wrestlers, ...w.filter(x => !f.wrestlers.some(y => y.key === x.key))] }); }
    else SHARED = { id: String(id), teams: t, wrestlers: w };
    history.replaceState(null, '', location.pathname + (REPLAY ? '?replay=' + REPLAY.cut : '') + (Store.ev(id) ? `#e/${id}/auto` : `#add/${id}`));
  }
  NOTIFY.onRender(() => { if (route()[0] === 'notif') render(); });
  let booting = true; // an alert that opened the app goes first, so My Events never flashes on the way to it
  ACC.init(() => { try { THEME.sync(); } catch (e) {} if (!booting) render(); NOTIFY.sync(); NOTIFY.refresh(); }); // once approved: this phone's events and follows to the Mac, push address kept fresh
  alertGo(true).then(go => { BOOTLOG.go = go; BOOTLOG.goAt = Math.round(performance.now()); booting = false; BOOTING = false; render(); });
  setTimeout(() => { try { if (ACC.me()) ACC.write('PATCH', `/push/${ACC.me().uid}/diag`, { ...BOOTLOG, at: Date.now() }).catch(() => {}); } catch (e) {} }, 6000);
  setInterval(() => { if (!document.hidden && route()[0] === 'e' && Date.now() - lastRender > 5000) soft(); }, 10000); // keep "updated … ago" honest
})();
window.addEventListener('resize', () => fitSets());

// Swipe left or right on an event tab moves to the next or previous tab (Neil, 2026-12-09: "is there an opportunity to swipe left and right to change pages?").
// The page under the header follows the finger (Neil, 2026-12-09: "you want to be able to see the screen move as you slide it"): past a quarter of the screen, or a quick flick, it slides off and the next tab slides in; otherwise it springs back.
// Sideways scrollers (brackets, chip rows), sheets, two fingers and up-and-down drags are left alone.
(() => {
  let x0 = null, y0 = 0, t0 = 0, lock = null, el = null, dx = 0, j = -1;
  const sideScroll = e0 => { for (let e = e0; e && e !== document.body; e = e.parentElement) { if (e.scrollWidth > e.clientWidth + 2) { const o = getComputedStyle(e).overflowX; if (o === 'auto' || o === 'scroll') return true; } } return false; };
  const W = () => window.innerWidth || 390;
  const set = (x, ms) => { if (!el) return; el.style.transition = ms ? `transform ${ms}ms ease-out, opacity ${ms}ms ease-out` : 'none'; el.style.transform = x ? `translateX(${x}px)` : ''; el.style.opacity = x ? String(Math.max(0.55, 1 - Math.abs(x) / W() * 0.6)) : ''; };
  document.addEventListener('touchstart', e => {
    x0 = null; lock = null; dx = 0; if (e.touches.length !== 1 || sheetOpen || document.documentElement.classList.contains('brfull') || document.documentElement.classList.contains('wide')) return; // wide screens: panes swipe sideways, not tabs
    const r = route(); if (r[0] !== 'e' || r.length !== 3 || !TABS.some(t => t[0] === r[2])) return;
    if (e.target.closest?.('.brsc,.tabs,.top,input,textarea,select') || sideScroll(e.target)) return;
    el = document.querySelector('.body'); if (!el) return;
    x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; t0 = Date.now();
  }, { passive: true });
  document.addEventListener('touchmove', e => {
    if (x0 == null || e.touches.length !== 1) return;
    const mx = e.touches[0].clientX - x0, my = e.touches[0].clientY - y0;
    if (!lock) { if (Math.abs(mx) < 8 && Math.abs(my) < 8) return; lock = Math.abs(mx) > Math.abs(my) * 1.2 ? 'x' : 'y'; if (lock === 'y') { x0 = null; return; } }
    if (e.cancelable) e.preventDefault();
    const r = route(), i = TABS.findIndex(k => k[0] === r[2]); j = i + (mx < 0 ? 1 : -1);
    dx = j < 0 || j >= TABS.length ? mx * 0.25 : mx; set(dx, 0);
  }, { passive: false });
  const end = () => {
    if (x0 == null) return; x0 = null; if (lock !== 'x') return;
    const v = Math.abs(dx) / Math.max(1, Date.now() - t0), go = j >= 0 && j < TABS.length && (Math.abs(dx) > W() * 0.25 || (Math.abs(dx) > 50 && v > 0.45));
    if (!go) { set(0, 180); return; }
    const dir = dx < 0 ? 1 : -1, r = route(); set(-dir * W(), 160);
    setTimeout(() => {
      location.hash = `#e/${encodeURIComponent(r[1])}/${TABS[j][0]}`;
      requestAnimationFrame(() => { const n = document.querySelector('.body'); if (!n) return; el = n; set(dir * W() * 0.35, 0); n.style.opacity = '0.4'; requestAnimationFrame(() => requestAnimationFrame(() => set(0, 200))); });
      setTimeout(() => document.querySelectorAll('.body').forEach(b => { b.style.transform = ''; b.style.opacity = ''; b.style.transition = ''; }), 600);
    }, 150);
  };
  document.addEventListener('touchend', end, { passive: true });
  document.addEventListener('touchcancel', () => { if (x0 != null && lock === 'x') set(0, 180); x0 = null; }, { passive: true });
})();

// Left and right arrow keys move between event tabs on a computer, in place of the swipe (2026-12-14)
document.addEventListener('keydown', e => {
  if ((e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || sheetOpen || document.documentElement.classList.contains('brfull')) return;
  if (e.target.closest?.('input,textarea,select,[contenteditable],.brsc')) return;
  const r = route(), i = TABS.findIndex(t => t[0] === r[2]), j = i + (e.key === 'ArrowRight' ? 1 : -1);
  if (r[0] !== 'e' || r.length !== 3 || i < 0 || j < 0 || j >= TABS.length) return;
  e.preventDefault(); location.hash = `#e/${encodeURIComponent(r[1])}/${TABS[j][0]}`;
});

// Newest version without closing the app (Carl's phone at Tri County MS, 2026-12-11, still ran a version from before 4:50 at 6:03: a Home Screen app
// left open keeps the files it started with). Checks the published index on return to the app and every 3 min; a newer version reloads at once on
// return, or while open after 20 s with no touch. The page, filters and follows survive a reload.
(function () { let y = null; try { y = sessionStorage.getItem('mslUpd'); sessionStorage.removeItem('mslUpd'); } catch (e) {}
  if (y != null) { UPDR = true; [400, 1200, 2500].forEach(t => setTimeout(() => { if (+y && scY() < 5) scTo(+y); }, t)); setTimeout(() => { UPDR = false; }, 8000); } })();
(function () {
  const mine = (document.querySelector('script[src*="app.js"]')?.src.match(/v=(\d+)/) || [])[1]; if (!mine) return;
  let newer = false, lastTouch = Date.now(), busy = false;
  ['touchstart', 'pointerdown', 'scroll'].forEach(t => addEventListener(t, () => { lastTouch = Date.now(); }, { passive: true, capture: true }));
  async function check() {
    if (busy || REPLAY) return; busy = true;
    try { const t = await (await fetch('./?vc=' + Date.now(), { cache: 'no-store' })).text(); const v = (t.match(/app\.js\?v=(\d+)/) || [])[1]; if (v && v > mine) newer = true; } catch (e) {}
    busy = false;
  }
  // an update reload skips the splash and the loading checklist's pacing and keeps the scroll place (Neil, 2026-12-12: "it's refreshing the app and returning me to the splash screen")
  const go = () => { if (newer && !document.hidden) { try { sessionStorage.setItem('mslUpd', String(Math.round(scY()))); } catch (e) {} location.reload(); } };
  document.addEventListener('visibilitychange', async () => { if (document.hidden) return; await check(); go(); });
  setInterval(async () => { if (document.hidden) return; await check(); if (newer && Date.now() - lastTouch > 20000 && !document.querySelector('.sheetbg')) go(); }, 180000);
  setInterval(() => { if (newer && !document.hidden && Date.now() - lastTouch > 20000 && !document.querySelector('.sheetbg')) go(); }, 5000);
})();

// Tab bar watch (2026-12-13): the page itself no longer scrolls, so the header and tab bar can't ride up with it. After typing, put the page back
// at the top in case iOS panned it for the keyboard. Still report to /push/<uid>/diag/tab if the tab bar is ever found off the bottom, to confirm the fix.
(function () {
  const home = () => { if (window.scrollY || document.documentElement.scrollTop) window.scrollTo(0, 0); };
  document.addEventListener('focusout', e => { if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) { setTimeout(home, 60); setTimeout(home, 350); } });
  const vv = window.visualViewport; if (!vv) return;
  const off = () => { const t = document.querySelector('.tabs'); if (!t || !t.offsetHeight || document.activeElement?.matches?.('input,textarea,select') || document.documentElement.classList.contains('brfull')) return false;
    const r = t.getBoundingClientRect(); return Math.abs(r.bottom - window.innerHeight) > 4 || (vv.scale > 0.99 && vv.scale < 1.01 && Math.abs(vv.offsetTop) > 4); };
  let repAt = 0; const report = why => { if (Date.now() - repAt < 30000) return; repAt = Date.now(); try { const t = document.querySelector('.tabs')?.getBoundingClientRect(), h = document.querySelector('.top')?.getBoundingClientRect(), de = document.documentElement;
    ACC.write('PATCH', `/push/${ACC.me().uid}/diag/tab/${Date.now()}`, { why, v: (document.querySelector('script[src*="app.js"]')?.src || '').split('v=')[1] || '', r: location.hash, sy: Math.round(scrollY), by: Math.round(scY()), ih: innerHeight, iw: innerWidth, vh: Math.round(vv.height), vt: Math.round(vv.offsetTop), vs: vv.scale, pt: Math.round(vv.pageTop),
      tt: t ? Math.round(t.top) : null, tb: t ? Math.round(t.bottom) : null, ht: h ? Math.round(h.top) : null, dh: de.scrollHeight, ch: de.clientHeight, sa: matchMedia('(display-mode: standalone)').matches, ks: document.activeElement?.tagName || '' }).catch(() => {}); } catch (e) {} };
  setInterval(() => { if (!document.hidden && ACC.on && ACC.me && off()) { report('still'); home(); } }, 2000);
})();

// follows of one wrestler under two Flo profiles become one (folDedupe): a few seconds after start, again later in case sign-in was slow
setTimeout(() => folDedupe().catch(() => {}), 6000); setTimeout(() => folDedupe().catch(() => {}), 40000);
