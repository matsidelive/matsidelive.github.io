// replay.js: the Replay event (Neil, 2026-12-15: "build the busiest hour replay"; only Neil's devices for now).
// One hour of a finished event, as the Mac saved it (tools/replay_build.py → replay/bc.json), looped at real speed. Every device sees the
// same moment: the hour restarts at the top of each clock hour. flo.js answers this event's reads from here instead of the MatSideLIVE server,
// so the app runs its normal screens on it. Times are moved to today, so bout times, "updated" and the clocks read as live.
'use strict';
const RPX = (() => {
  // every replay event (Neil, 2026-12-18: "may have more than one replay event in the future"): add a row here and its file in app/replay/
  const LIST = [
    { id: 'replay', file: 'replay/bc.json?v=1', title: 'Blue Collar Cycle Championship', venue: 'Highland Recreation Center', city: 'Hickory', note: 'busiest hour, looped' },
  ];
  let ID = LIST[0].id, D = null, IX = null;
  const vcache = { t: 0, v: null };
  const S = {}, P = {};   // per replay: its data and index; the one in use sits in ID, D, IX (one event is open at a time)
  const is = id => LIST.some(r => r.id === String(id));
  const use = id => { const k = String(id); if (k === ID) return; S[ID] = { D, IX, vv: vcache.v, vt: vcache.t }; ID = k; const x = S[k] || {}; D = x.D || null; IX = x.IX || null; vcache.v = x.vv || null; vcache.t = x.vt || 0; };
  const load = id => { id = String(id || LIST[0].id); const r = LIST.find(x => x.id === id); if (!r) return Promise.reject(new Error('no replay ' + id));
    return P[id] || (P[id] = fetch(r.file, { cache: 'force-cache' }).then(q => { if (!q.ok) throw new Error('replay ' + q.status); return q.json(); }).then(d => { use(id); D = d; index(); return d; }).catch(e => { P[id] = null; throw e; })); };
  const LEN = () => D.w1 - D.w0;
  const T = () => D.w0 + (Date.now() % LEN());                 // the source moment being shown
  const SH = () => Date.now() - (Date.now() % LEN()) - D.w0;     // source time + SH = time shown (constant through one loop)
  const iso = ms => new Date(ms).toISOString();

  // ---------- precomputed ----------
  function index() {
    IX = { bout: {}, brOf: {}, div: {}, done: {}, snapT: D.q.map(s => s[0]) };
    const dv = D.divisions?.data || {}, opts = dv.bracketOptionsContent?.bracketOptions || {}, names = {};
    for (const v of Object.values(dv.divisionContent?.divisions || {}).flat()) names[v.divisionId] = v.text;
    for (const [did, l] of Object.entries(opts)) for (const b of l) IX.div[b.bracketId] = names[did] || '';
    for (const [k, br] of Object.entries(D.br)) for (const b of br.bouts || []) { IX.bout[b.id] = b; IX.brOf[b.id] = k; }
    // when each bout is over in the source: from the queue record; a bout seen live with no end is over 5 min later
    for (const [k, [t, e]] of Object.entries(D.tl)) IX.done[k] = e || t + 300000;
    for (const lv of Object.values(D.lv)) lv._g = geom(lv);
  }
  // match time of a bout: periods of 90 s (as this event ran them; the longest clock seen), overtime 60 s. el = seconds wrestled.
  const PL = 90, OT = 60;
  const perIx = p => { const m = String(p || '').match(/(period|overtime|ot|sv|sudden victory|tb|tie)\D*(\d*)/i); if (!m) return [0, PL]; const n = +m[2] || 1; return /period/i.test(m[1]) ? [n - 1, PL] : [2 + n, OT]; };
  const elOf = (per, ck) => { const [i, L] = perIx(per); const base = i <= 2 ? i * PL : 3 * PL + (i - 3) * OT; return base + Math.max(0, L - (+ck || 0)); };
  const atEl = el => { if (el < 3 * PL) { const i = Math.floor(el / PL); return [i + 1, 'Period ' + (i + 1), PL - (el - i * PL)]; } const j = Math.floor((el - 3 * PL) / OT); return [4 + j, 'Overtime ' + (j + 1), OT - (el - 3 * PL - j * OT)]; };
  const sec = s => { const m = String(s || '').match(/(\d+):(\d\d)/); return m ? +m[1] * 60 + +m[2] : 0; };
  function geom(lv) {
    const mv = (lv.mv || []).map(m => ({ m, el: elOf(m[1], m[2]) }));
    let tot = sec(lv.rt) || 0;
    const last = mv.reduce((a, x) => Math.max(a, x.el), 0);
    if (!tot) tot = /dec|^md|tf/i.test(lv.wt || '') || /\d+-\d+/.test(lv.res || '') ? Math.max(3 * PL, Math.ceil(last / OT) * OT) : last + 20;
    return { mv, tot: Math.max(tot, last, 10) };
  }
  // ---------- a live bout at the moment shown ----------
  function liveOf(k, now) {
    const lv = D.lv[k], [t] = D.tl[k] || [], e = IX.done[k];
    if (!lv || t == null || now < t) return null;
    if (now >= e) return { ...lv, mv: lv.mv, at: e + SH(), _g: undefined };
    const g = lv._g, el = Math.min(g.tot, g.tot * (now - t) / Math.max(1, e - t));
    const mv = g.mv.filter(x => x.el <= el).map(x => x.m);
    const s = [0, 0]; let ctl = 'none';
    for (const m of mv) for (const i of [0, 1]) { const x = m[3 + i]; if (!x) continue; const [n, p, notice, choice] = x;
      if (!notice && !choice) s[i] += +p || 0;
      if (/takedown|reversal/i.test(n)) ctl = i ? 'bottom' : 'top'; else if (/escape|neutral/i.test(n)) ctl = 'none';
      else if (choice && /^top$/i.test(n)) ctl = i ? 'bottom' : 'top'; else if (choice && /^bottom$/i.test(n)) ctl = i ? 'top' : 'bottom'; }
    const [pn, per, left] = atEl(el), ck = Math.floor(left / 60) + ':' + String(Math.floor(left % 60)).padStart(2, '0');
    return { ...lv, _g: undefined, mv, pn, per, ck, cs: 'counting-down', at: now + SH(), ctl, s, st: 40, res: null, wt: null, rt: null, wi: null, inj: null };
  }
  // ---------- the queue at the moment shown ----------
  function snapAt(now) { const a = IX.snapT; let lo = 0, hi = a.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (a[m] <= now) lo = m; else hi = m - 1; } return lo; }
  const split = n => { const p = String(n || '').trim().split(/\s+/); return [p.shift() || '', p.join(' ')]; };
  function part(w, color, score) {
    if (!w) return null; const [f, l] = split(w.name);
    return { ofpId: w.id, firstName: f, lastName: l, score: score || 0, color: color || null, team: { name: w.team || '', abbreviation: w.displayTeamName || '', score: null } };
  }
  function sched(now) {
    const si = snapAt(now), q = D.q[si][1], sh = SH();
    const matches = [];
    for (const [id, mat, st, order] of q) {
      const b = IX.bout[id]; if (!b) continue;
      const lv = D.lv[id], L = st === 'live' ? liveOf(id, now) : null;
      let top = b.top, bot = b.bottom; // the live record's names are in Flo's top/bottom order
      if (lv?.n && top && bot && split(lv.n[0])[1] && split(lv.n[0])[1] === split(bot.name)[1] && split(lv.n[0])[1] !== split(top.name)[1]) [top, bot] = [bot, top];
      const c = lv?.c || [null, null], s = L ? L.s : [0, 0];
      const br = D.br[IX.brOf[id]] || {}, upd = L ? now + sh : D.q[si][0] + sh;
      matches.push({ ofpId: id, order, activityStatus: st, updatedAt: iso(upd), detail: {
        matName: (mat || '').trim(), roundName: b.roundName, boutNumber: b.matchNumber, boutLabel: b.matchNumber, weightClassName: br.bracketName || '', divisionName: IX.div[IX.brOf[id].slice(2)] || '',
        periodName: L ? L.per : null, periodNumber: L ? L.pn : null, control: L ? { top: 'top-control', bottom: 'bottom-control' }[L.ctl] || 'neutral' : null,
        clocks: { main: L ? { status: 'counting-down', tick: L.ck } : { status: 'stopped', tick: '0:00' } },
        topEventParticipant: part(top, c[0], s[0]), bottomEventParticipant: part(bot, c[1], s[1]) } });
    }
    return { matches };
  }
  // ---------- a bracket at the moment shown ----------
  function bracket(key, now) {
    const src = D.br[key]; if (!src) return null;
    const out = JSON.parse(JSON.stringify(src)), by = Object.fromEntries(out.bouts.map(b => [b.id, b]));
    const doneAt = id => IX.done[id] ?? (IX.bout[id]?.state === 'completed' || IX.bout[id]?.state === 'bye' ? -Infinity : Infinity);
    const si = snapAt(now), onMat = {}; for (const [id, mat] of D.q[si][1]) if (mat) onMat[id] = mat.trim();
    for (const b of out.bouts) {
      const t = D.tl[b.id]?.[0];
      if (doneAt(b.id) <= now) { if (IX.done[b.id]) b.fin = IX.done[b.id]; continue; }
      const live = t != null && t <= now;
      b.state = 'no-info'; b.resultLabel = null; b.winType = null; b.clock = null; b.isLive = live; b.matName = onMat[b.id] || null;
      const L = live ? liveOf(b.id, now) : null, lv = D.lv[b.id];
      for (const [i, w] of [[0, b.top], [1, b.bottom]]) if (w) { w.winner = false; w.score = 0;
        if (L && lv?.n) { const j = split(lv.n[0])[1] === split(w.name)[1] ? 0 : 1; w.score = L.s[j]; } }
    }
    // a side filled by a bout not yet over is still empty
    for (const f of out.bouts) for (const [to, top] of [[f.winnerTo, f.winnerToTop], [f.loserTo, f.loserToTop]]) { const b = by[to]; if (b && doneAt(f.id) > now) b[top ? 'top' : 'bottom'] = null; }
    return out;
  }
  // team scores: Flo's final scores less the points of bouts still to finish (advancement, and bonus for a fall, tech fall or major)
  function scores(now) {
    const less = {};
    for (const [id, e] of Object.entries(IX.done)) { if (e <= now) continue; const b = IX.bout[id]; if (!b || b.state !== 'completed') continue;
      const w = b.top?.winner ? b.top : b.bottom?.winner ? b.bottom : null; if (!w) continue;
      const champ = /champ|semi|quarter|1st/i.test(b.roundName || ''), wt = String(b.winType || '').toUpperCase();
      const p = (champ ? 2 : 1) + (/^(F|FOR|M FOR|DEF|DQ)$/.test(wt) ? 2 : wt === 'TF' ? 1.5 : wt === 'MD' ? 1 : 0);
      less[w.team] = (less[w.team] || 0) + p; }
    return (D.scores || []).map(g => { const items = g.items.map(x => ({ ...x, score: Math.max(0, (x.score || 0) - (less[x.teamName] || 0)) })).sort((a, b) => b.score - a.score);
      items.forEach((x, i) => { x.place = i && items[i - 1].score === x.score ? items[i - 1].place : i + 1; }); return { ...g, items }; });
  }
  function pace(now) {
    const sh = SH(), starts = {}, live = {};
    for (const [k, [t, e, mat]] of Object.entries(D.tl)) { if (!mat || t > now || t < now - 3 * 36e5) continue;
      (starts[mat] = starts[mat] || []).push(t + sh);
      if (IX.done[k] > now && (!live[mat] || live[mat][1] < t + sh)) live[mat] = [k, t + sh]; }
    for (const m in starts) starts[m].sort((a, b) => a - b);
    return { starts, live, past: {} };
  }
  function event() {
    const d = JSON.parse(JSON.stringify(D.event)), x = d.data, sh = SH();
    x.coreId = ID; x.title = 'Replay Event · ' + x.title.replace(/\s*20\d\d$/, ''); x.eventStatus = 'live';
    x.startDate = iso(Date.parse(x.startDate) + sh); x.endDate = iso(Date.parse(x.endDate) + sh);
    return d;
  }
  // ---------- what flo.js asks ----------
  function versions(id) {
    use(id);
    const now = T(); if (vcache.v && Math.abs(Date.now() - vcache.t) < 900) return vcache.v;
    const v = { event: 'e' + SH(), divisions: 'd', teams: 't', people: 'p', mats: 'm' };
    const si = snapAt(now), live = D.q[si][1].filter(x => x[2] === 'live').map(x => x[0]);
    v.sched = si + ':' + live.map(k => { const L = liveOf(k, now); return L ? L.mv.length + L.ck : ''; }).join(',');
    v.pace = 'p' + si; v.lvi = 'i' + si;
    let doneN = 0; for (const e of Object.values(IX.done)) if (e <= now) doneN++;
    v.scores = 's' + doneN;
    for (const k of Object.keys(D.br)) { const bs = D.br[k].bouts || []; let s = '';
      for (const b of bs) { const t = D.tl[b.id]; if (!t) continue; s += (now >= IX.done[b.id] ? 2 : now >= t[0] ? 1 : 0); const L = s.endsWith('1') ? liveOf(b.id, now) : null; if (L) s += L.s.join('-'); }
      v[k] = 'b' + s.length + ':' + hash(s) + ':' + SH(); }
    for (const k of Object.keys(D.lv)) { const t = D.tl[k]?.[0]; if (t == null || t > now) continue; const L = liveOf(k, now); v['lv_' + k] = 'l' + (now >= IX.done[k] ? 'f' : L.mv.length + ':' + L.ck) + ':' + SH(); }
    vcache.t = Date.now(); vcache.v = v; return v;
  }
  const hash = s => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return h.toString(36); };
  function get(id, key) {
    use(id); const now = T();
    switch (key) {
      case 'event': return event();
      case 'divisions': case 'teams': case 'people': return D[key];
      case 'mats': return { mats: [] };
      case 'sched': return sched(now);
      case 'pace': return pace(now);
      case 'scores': return scores(now);
      case 'lvi': { const o = {}; for (const [k, lv] of Object.entries(D.lv)) if (lv.b && D.tl[k]?.[0] <= now) o[lv.b] = k; return o; }
    }
    if (key.startsWith('b_')) return bracket(key, now);
    if (key.startsWith('lv_')) return liveOf(key.slice(3), now);
    throw new Error('not in the replay: ' + key);
  }
  // shown only on Neil's own devices for now (Neil, 2026-12-15: "dont want this available to anyone but me at the moment")
  const allowed = () => { try { return typeof ACC !== 'undefined' && !!ACC.ownDev; } catch (e) { return false; } };
  const card = id => { const r = LIST.find(x => x.id === String(id)) || LIST[0]; return { id: r.id, title: 'Replay Event · ' + r.title, venue: r.venue, city: r.city, note: r.note }; };
  const list = () => LIST.map(r => card(r.id));
  const src = id => { use(id); return D && D.src; };
  return { is, load, versions, get, src, allowed, card, list };
})();
