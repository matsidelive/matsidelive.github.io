// DC Wrestling: the Davie team section inside MatSideLIVE (Neil, 2026-12-26: "for now we are just going to make ti a DC Wrestling switch. this will be
// something i control from the people tab based on the person"; "Existing users of MatSide Live should not notice any changes to their formatting or screens …
// if I turn on the team app for them, they will instantly get access to a whole other area of the app").
// Only a phone whose person Neil switched on loads this file (access.js adds it, with team.css; nobody else downloads either). Phones only: nothing here
// shows on iPad, Mac or PC. Stage 1: the My Events | War Eagles Wrestling bar, Team home (#tm) and Schedule (#tm/sched Coming up, #tm/sched/r Results).
// Data: the Mac's copy of Davie's public feed, /tm/davie/v = {section: {piece: hash}} and /tm/davie/d/<section>/<piece> (each a JSON string), read through
// flo.js's saved reads (FLO.tm: cache msl-data, so the pages open with no signal); a piece is fetched again only when its hash changes (localStorage msl_tmh).
// Hooks: app.js render() asks TEAM.route() first, home() passes its page through TEAM.home(); access.js keeps the switch (ACC.team) and the person-page control.
const TEAM = (() => {
  const T = 'davie', H = document.documentElement, IMG = 'img/tm/';
  const C = { title: 'Davie Wrestling', school: 'Davie County HS', full: 'Davie County War Eagles', bar: 'War Eagles Wrestling', team: 'Davie',
    names: { 'Emilio Jose Abreu Jaquez': 'Emilio Abreu' } }; // shown names, as the Davie app shows them
  const LOGOS = new Set('albrown apex atkins bunkerhill burns cary chapelhill davie eastburke eastmeck eastside eastsurry foard forbush glenn grimsley hickory hough lakenorman langtree ledford mooresville mountpleasant northdavidson northiredell pinecrest reagan southcaldwell southiredell statesville ststephens unionpines uwharrie watauga westcab westforsyth'.split(' '));
  const V = ((document.querySelector('script[src*="team.js"]') || document.querySelector('script[src*="access.js"]'))?.getAttribute('src').match(/\?v=\d+/) || [''])[0];
  const on = () => typeof ACC !== 'undefined' && ACC.team === T && !(typeof WIDE !== 'undefined' && WIDE.on) && !H.classList.contains('wide');

  // ---- styles: the bar rules ride here (My Events' two tabs, the team bar, My Events one size on every bar: html.dcw only); the pages' own sheet is
  // team.css, switched on only while a team page is drawn
  const BARCSS = `html.dcw:not(.wide) .tabs .tab.dc{display:block}
html.dcw:not(.wide) .tabs .tab.dc i.dci{width:34px;display:flex;align-items:center;justify-content:center}
html.dcw:not(.wide) .tabs .tab.dc img.dctab{height:22px;display:block}
html.dcw:not(.wide) .tabs .tab.dcl{display:flex;flex-direction:column;align-items:center;justify-content:flex-start}
html.dcw:not(.wide) .tabs .tab.dcl img.dctab{height:24px;display:block;margin:-1px 0 2px}
html.dcw:not(.wide) .tabs .tab.dcl .dcn{font-family:'Barlow Condensed','Arial Narrow',sans-serif;font-style:italic;font-weight:800;font-size:13.5px;line-height:13px;letter-spacing:.01em;text-transform:uppercase;color:#f3efea}
html.dcw:not(.wide) .tabs.hm2 .tab.home{font-family:'Barlow Condensed','Arial Narrow',sans-serif;font-style:italic;font-weight:800;font-size:13.5px;line-height:13px;letter-spacing:.01em;text-transform:uppercase;color:#f8fafc}
html.dcw:not(.wide) .tabs.hm2 .tab.home i{color:#f97316}
html.dcw:not(.wide) .tabs.hm2 .tab.dcl .dcn{color:#f8fafc}
html.dcw:not(.wide) .tabs.hm2 .tab{display:flex;flex-direction:column;align-items:center;justify-content:flex-start}
html.dcw:not(.wide) .tabs.hm2 .tab.home i{width:30px;height:22px;margin:0 0 3px;display:flex;align-items:center;justify-content:center;overflow:visible}
html.dcw:not(.wide) .tabs.hm2 .tab.home i svg{width:29.7px;height:29.7px;flex:none}
html.dcw:not(.wide) .tabs.hm2 .tab.dcl img.dctab{height:22px;margin:0 0 3px}
html.dcw:not(.wide) .tabs.hm2 .tab.on::after{left:50%;right:auto;width:20px;margin-left:-10px;bottom:0;height:2px;border-radius:1px;background:#f97316}
html.dcw:not(.wide) .tabs.tmb .tab, html.dcw:not(.wide) .tabs.hm2 .tab{white-space:nowrap}
@media (max-width:340px){html.dcw:not(.wide) .tabs.tmb .tab{font-size:10px;letter-spacing:-.02em}}
html.dcw:not(.wide) .tabs:not(.hm2) .tab.home:not(:nth-last-child(6)){flex:0 0 calc((100% - 1px) / 6 + 1px)}`;
  let css = null, font = null, cssOk = false, IN = false;
  function sheets() {
    if (!document.getElementById('tmxjs') && Date.now() - (sheets.xt || 0) > 20000) { sheets.xt = Date.now(); const s = document.createElement('script'); s.id = 'tmxjs'; s.src = 'teamx.js' + V; s.onload = () => redraw(); s.onerror = () => s.remove(); document.head.appendChild(s); } // TEAMX (teamx.js: the event pages and About; without it everything opens what it did before)
    if (!document.getElementById('tmbar')) { const st = document.createElement('style'); st.id = 'tmbar'; st.textContent = BARCSS; document.head.appendChild(st); }
    if (!font) { font = document.createElement('link'); font.rel = 'stylesheet'; font.id = 'tmfont'; font.media = IN ? 'all' : 'not all'; font.href = 'https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@700&display=swap'; document.head.appendChild(font); } // the mock's dates, tiles and scores are in the upright 700
    if (css) return; css = document.createElement('link'); css.rel = 'stylesheet'; css.id = 'tmcss'; css.media = IN ? 'all' : 'not all'; css.href = 'team.css' + V;
    css.addEventListener('load', () => { cssOk = true; redraw(); }); css.addEventListener('error', () => { css.remove(); css = null; setTimeout(() => { if (IN) { sheets(); } }, 5000); });
    document.head.appendChild(css);
  }
  sheets();
  // a team page is on the screen, or no longer: its sheet, its class and its colors (always black, orange and white: theme.js) go on and off together
  function sync(inTeam) {
    if (inTeam === IN) return; IN = inTeam; sheets();
    H.classList.toggle('teamsec', IN); for (const l of [css, font]) if (l) l.media = IN ? 'all' : 'not all';
    if (typeof THEME !== 'undefined') { try { const p = THEME.force(IN ? 'bk' : null); p && p.catch && p.catch(() => {}); } catch (e) {} } // theme.js: the black and orange scheme while a team page shows, the person's own pick everywhere else
    if (!IN) { KEY = 0; CURH = ''; }
  }
  let rdT = 0; // pieces arrive in bursts (a dozen saved copies at once on a second open): one redraw for the burst
  const redraw = () => { if (rdT) return; rdT = setTimeout(() => { rdT = 0; if (IN && typeof soft === 'function') { try { soft(); } catch (e) {} } }, 40); };

  // ---- data
  const D = {}, HAVE = {}, BUSY = {}, FAIL = {};
  let VER = null, verAt = 0, verBusy = null, verFail = 0, ERR = '', NEEDS = [];
  let HS = (() => { try { return JSON.parse(localStorage.getItem('msl_tmh') || '{}') || {}; } catch (e) { return {}; } })(); // each piece saved on this phone: [its hash, when it was read]
  const hsSave = () => { try { localStorage.setItem('msl_tmh', JSON.stringify(HS)); } catch (e) {} };
  const parse = v => { if (typeof v !== 'string') return v; try { return JSON.parse(v); } catch (e) { return v; } };
  function ver(force) {
    if (verBusy) return verBusy;
    if (VER && !force && Date.now() - verAt < 55e3) return Promise.resolve(VER);
    verBusy = FLO.tm(`${T}/v`).then(r => { if (r.val && typeof r.val === 'object') { VER = r.val; ERR = ''; verFail = 0; } else { verFail = Date.now(); if (!VER) ERR = 'none'; } }, () => { verFail = Date.now(); if (!VER) ERR = 'net'; })
      .then(() => { verAt = Date.now(); verBusy = null; return VER; });
    return verBusy;
  }
  const kk = (s, p) => s + '/' + p, present = (s, p) => !!D[s] && p in D[s], current = (s, p) => HAVE[kk(s, p)] === VER?.[s]?.[p];
  function piece(s, p) { // one piece: the phone's saved copy when its hash is the Mac's, else the Mac's
    const k = kk(s, p), h = VER?.[s]?.[p]; if (h == null || HAVE[k] === h) return Promise.resolve(false); if (BUSY[k]) return BUSY[k];
    if (FAIL[k] && Date.now() - FAIL[k] < 15000) return Promise.resolve(false);
    BUSY[k] = (async () => {
      let val, fresh = false;
      const sv = HS[k]; // the saved copy is this hash's only when it was saved by the read that brought it (a save the phone never finished leaves an older copy there)
      if (Array.isArray(sv) && sv[0] === h) { const d = await FLO.tmSaved(`${T}/d/${s}/${p}`); if (d && d.val != null && Math.abs(d.at - sv[1]) < 3000) { val = d.val; fresh = true; } }
      if (val === undefined) { const r = await FLO.tm(`${T}/d/${s}/${p}`); if (r.val == null) throw new Error('none'); val = r.val; fresh = !r.old; if (fresh) { HS[k] = [h, Date.now()]; hsSave(); } }
      (D[s] = D[s] || {})[p] = parse(val); if (fresh) { HAVE[k] = h; delete FAIL[k]; } else FAIL[k] = Date.now(); // an older saved copy (no signal) is shown, and asked for again later
      return true;
    })().catch(() => { FAIL[k] = Date.now(); return false; }).then(x => { delete BUSY[k]; return x; });
    return BUSY[k];
  }
  // what a screen needs: [section] is its one piece (_all), [section, '*'] every piece, [section, piece] that piece. A section or piece the feed doesn't have is empty, not missing.
  const expand = n => { const out = []; for (const [s, p] of n) { const m = VER?.[s]; if (!m) continue; for (const x of p === '*' ? Object.keys(m) : [p || '_all']) if (x in m) out.push([s, x]); } return out; };
  const ready = n => !!VER && expand(n).every(([s, p]) => present(s, p));
  let loadP = null, again = false;
  function load() { // fetch what the screen on show is missing or has out of date, four at a time; one load at a time, and one more pass when a screen asked meanwhile
    if (loadP) { again = true; return loadP; }
    loadP = (async () => {
      await ver(); if (!VER) return; const todo = expand(NEEDS).filter(([s, p]) => !current(s, p) && !(FAIL[kk(s, p)] && Date.now() - FAIL[kk(s, p)] < 15000)); let i = 0;
      await Promise.all([0, 1, 2, 3].map(async () => { while (i < todo.length) { const [s, p] = todo[i++]; if (await piece(s, p)) redraw(); } }));
    })().catch(() => {}).then(() => { loadP = null; if (again) { again = false; if (IN) load(); } redraw(); });
    return loadP;
  }
  function want(n) { NEEDS = n; if (!VER) { if (Date.now() - verFail > 10000) load(); return false; } if (expand(n).some(([s, p]) => !current(s, p) && !(FAIL[kk(s, p)] && Date.now() - FAIL[kk(s, p)] < 15000))) load(); return ready(n); }
  const retry = () => { verFail = 0; for (const k in FAIL) delete FAIL[k]; }; // the signal is back, or the app was reopened: ask again now
  function refresh(force) { if (!IN || document.hidden) return; if (!force && Date.now() - verAt < (liveT().length ? 30e3 : 60e3)) return; ver(true).then(() => load()).then(redraw); }
  setInterval(() => refresh(), 20000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { retry(); refresh(true); } });
  addEventListener('msl-online', () => { retry(); refresh(true); });
  const all = s => D[s]?._all;
  // a section kept as one piece per item (events, tournaments): [[id, item or undefined], …] in the feed's order
  const items = s => { const a = all(s); if (Array.isArray(a)) return a.map(x => [x.id, x]); const o = D[s]?._order; return Array.isArray(o) ? o.filter(Array.isArray).map(([id, p]) => [id, D[s][p]]) : []; };
  const SCH = () => (Array.isArray(all('schedule')) ? all('schedule') : []), EVS = () => items('events').map(x => x[1]).filter(Boolean), RK = () => all('rankings') || {};
  const EI = () => all('eventInfo') || {}, WR = () => (Array.isArray(all('wrestlers')) ? all('wrestlers') : []);

  // ---- small helpers (dates are the team's: Eastern)
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], MONF = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], DOWS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const ETF = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' });
  const dayET = t => ETF.format(new Date(t)).slice(0, 10), todayET = () => dayET(Date.now());
  const dt = d => { const [y, m, x] = String(d).split('-').map(Number); return new Date(Date.UTC(y, m - 1, x)); };
  const md = d => MON[dt(d).getUTCMonth()] + ' ' + dt(d).getUTCDate();
  const dlab = (a, b) => DOWS[dt(a).getUTCDay()] + ', ' + md(a) + (b && b !== a ? '–' + (dt(b).getUTCMonth() === dt(a).getUTCMonth() ? dt(b).getUTCDate() : md(b)) : '');
  const clock = t => new Date(t).toLocaleTimeString('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' }).replace(/[\u202f\u00a0]/g, ' ');
  function etMs(d, t) { // a schedule time ("6:00 PM", Eastern) on a date, as a moment; 0 when there is no time
    const m = /^(\d{1,2}):(\d{2})\s*([AP])M/i.exec(t || ''); if (!m) return 0; const [Y, Mo, Da] = String(d).split('-').map(Number), u = Date.UTC(Y, Mo - 1, Da, +m[1] % 12 + (/p/i.test(m[3]) ? 12 : 0), +m[2]);
    const p = {}; for (const x of new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour12: false, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(new Date(u))) p[x.type] = +x.value;
    return u + (u - Date.UTC(p.year, p.month - 1, p.day, p.hour % 24, p.minute));
  }
  const dname = n => String(C.names[n] || n || '').replace(/'/g, '’');
  const HB = h => String(h ?? '').replace(/<(?!\/?b>)[^>]*>/gi, ''); // the feed's own text: bold kept, any other tag dropped
  const nk = n => String(n || '').toLowerCase().normalize('NFD').replace(/[^a-z ]/g, '').trim().split(/\s+/), sameName = (a, b) => { const x = nk(a), y = nk(b); return !!x[0] && x[0] === y[0] && x[x.length - 1] === y[y.length - 1]; };
  const venue = s => { const v = String(s.venue || '').replace(/\s*\*$/, ''); return v === 'TBD' ? 'Site TBD' : v; };
  const town = a => { const p = String(a || '').split(',').map(x => x.trim()).filter(Boolean); return p.length >= 3 ? p[p.length - 2] : p.length === 2 ? p[1].replace(/\s+[A-Z]{2}(\s+\d{5})?$/, '') : ''; };
  const gmap = s => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent([venue(s), s.address].filter(Boolean).join(', '));
  const skey = s => s.date + '|' + s.team, multi = n => /^(tri|quad|quint)\b/i.test(n || '');
  const oname = n => ({ 'William Amos Hough': 'Hough', 'Ronald W. Reagan': 'Reagan' }[n] || String(n || '').replace(/ (Senior|Academy)$/, ''));
  const fid = u => (String(u || '').match(/\/events\/(\d{6,})(?![A-Za-z0-9])/) || [])[1] || '';
  const tile = f => `<img class="tlg" src="${IMG}${f}.png" alt="">`;
  const lg = (path, alt) => { const a = String(alt || '').toLowerCase(); for (const f of [String(path || '').split('/').pop().replace(/\.png$/, ''), a.replace(/[^a-z]/g, ''), ...a.split(/[^a-z]+/).filter(w => w.length > 3)]) if (f && LOGOS.has(f)) return tile(f); return '<span class="tlg e"></span>'; };
  // state and regional events: a white tile with a gold cup (Neil, 2026-12-26)
  const STATE = '<span class="tlg st"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3"/><path class="cup" d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M12 14v7M8 21h8"/></svg></span>';
  const slogo = s => /State Dual|Individual States|Regional/.test(s.name) ? STATE : lg(s.logo);
  const LV = { Men: 'B', Women: 'G', 'Men/Women': 'B/G', 'Men/Women/JV': 'B/G/JV', JV: 'JV', Team: 'All' }, WHO = { 'Men/Women': 'Boys and girls', Men: 'Boys', Women: 'Girls', JV: 'JV', 'Men/Women/JV': 'Boys, girls and JV', Team: 'Everyone' };
  const isG = x => /girl|women/i.test(x || '');
  // the row's Flo event for boys or girls: the number MatSideLIVE opens, or '' (none, or one Flo doesn't number)
  function listing(s, g) {
    const fl = Array.isArray(s.flos) ? s.flos : [], gg = g === 'girls';
    const m = /FloWrestling is (\w+)[^,]*,\s*2 is (\w+)/.exec(s.flosNote || '');
    if (fl.length && m) { const i = isG(m[1]) === gg ? 0 : isG(m[2]) === gg ? 1 : -1; return i >= 0 && fl[i] ? fid(fl[i][1]) : ''; }
    const own = [fid(s.flo), ...fl.map(x => fid(x && x[1]))].filter(Boolean), c = (s.floCand || []).filter(x => x.gender && (x.gender === 'girls') === gg && /^\d+$/.test(String(x.id)));
    if (c.length) return String((c.find(x => own.includes(String(x.id))) || c[0]).id);
    if (!own[0] || !((s.genders || []).includes(g) || (!gg && (s.genders || []).includes('jv')))) return '';
    return !gg || !(s.genders || []).includes('boys') ? own[0] : ''; // one listing on a boys-and-girls row is the boys'
  }
  // A row with no time takes its Flo listing's start when that is a real one (the event index the Mac publishes by date, /evx: the next two weeks only;
  // a listing set to 12:00 AM has none). One small read per row, kept on the phone for 12 hours.
  let FT = (() => { try { return JSON.parse(localStorage.getItem('msl_tmt') || '{}') || {}; } catch (e) { return {}; } })(); const FTB = {};
  function floTime(s) {
    const id = listing(s, 'boys') || listing(s, 'girls'); if (!id || (dt(s.date) - dt(todayET())) / 864e5 > 15) return '';
    const k = s.date + '|' + id, c = FT[k];
    if ((!c || Date.now() - c[1] > 432e5) && !FTB[k] && typeof ACC !== 'undefined') { FTB[k] = 1;
      ACC.write('GET', `/evx/${s.date}/${id}`).then(v => { let t = ''; const d = Array.isArray(v) && v[2] ? new Date(String(v[2]).replace(/\+0000$/, 'Z')) : null; if (d && !isNaN(d)) { t = clock(d); if (t === '12:00 AM') t = ''; }
        const was = FT[k] ? FT[k][0] : ''; FT[k] = [t, Date.now()]; try { localStorage.setItem('msl_tmt', JSON.stringify(FT)); } catch (e) {} if (t !== was) redraw(); }).catch(() => { setTimeout(() => { delete FTB[k]; }, 60000); }); }
    return c ? c[0] : '';
  }
  const stime = s => s.time || floTime(s);
  const upcoming = () => { const t = todayET(); return SCH().filter(s => (s.endDate || s.date) >= t); };
  const mine = (g, lv) => upcoming().filter(s => { const x = s.genders || []; return lv === 'jv' ? g === 'boys' && x.includes('jv') : lv === 'v' ? x.includes(g) : x.includes(g) || (g === 'boys' && x.includes('jv')); });

  // ---- tournaments: the newest pieces only, until each side's last event is in hand (the feed lists them newest first)
  const tord = () => items('tournaments');
  function newestT() { const out = [], seen = {}; let done = 0, pend = 0;
    for (const [id, t] of tord()) { if (out.length >= 8 || done >= 4) break; out.push(id); if (!t) { if (++pend >= 2) break; continue; } if (t.status !== 'upcoming') { done++; seen[t.gender] = 1; } if (seen.boys && seen.girls) break; }
    return out; }
  const tpiece = id => { const o = D.tournaments?._order; const r = Array.isArray(o) ? o.find(x => x[0] === id) : null; return r ? r[1] : id; };
  const tneeds = ids => all('tournaments') !== undefined ? [] : ids.map(id => ['tournaments', tpiece(id)]);
  const tours = () => tord().map(x => x[1]).filter(Boolean);
  function liveT() { const t = todayET(); return tours().filter(x => x.status === 'live' && x.iso <= t).sort((a, b) => (a.gender === 'boys' ? 0 : 1) - (b.gender === 'boys' ? 0 : 1)); }
  const tb = (t, lv) => { let w = 0, l = 0; for (const d of t.davie || []) if (!lv || (d.level || 'V') === lv) for (const b of d.bouts || []) { w += b.wl === 'W'; l += b.wl === 'L'; } return [w, l]; };
  const tscore = t => { const [pl, pts] = String(t.davieScore || '').split(' · '); return [pl || '', pts || '']; };
  const dualsOf = e => (e.duals || []).filter(d => d.wl === 'W' || d.wl === 'L');
  function lastEv(g) { // the side's most recent event with a result: a finished tournament or a dual night
    let best = null;
    for (const t of tours()) if (t.gender === g && t.status === 'final') { const end = t.isoEnd || t.iso; if (!best || end > best.end) best = { tour: t, date: t.iso, end }; }
    for (const e of EVS()) if (e.gender === g && dualsOf(e).length && (!best || e.date > best.end)) best = { ev: e, date: e.date, end: e.date };
    return best;
  }
  const srow = (date, g) => SCH().find(s => s.date <= date && date <= (s.endDate || s.date) && s.team !== 'Team' && ((s.genders || []).includes(g) || (g === 'boys' && (s.genders || []).includes('jv'))));

  // ---- opening an event: its own page when it is in My Events, else the app's Preview (Back returns to where it was tapped)
  const inMine = id => { try { return !!Store.get().events[id]; } catch (e) { return false; } };
  const xA = (...a) => (typeof TEAMX !== 'undefined' && TEAMX.link ? TEAMX.link(...a) : ''), xF = () => (typeof TEAMX !== 'undefined' && TEAMX.foot ? TEAMX.foot() : ''); // TEAMX: a link to Davie's page at an event, the About line; '' without teamx.js
  const evA = (id, title, k) => id ? ` data-tm="ev" data-id="${E(id)}" data-t="${E(title)}"${k ? ` data-k="${E(k)}"` : ''}` : '';
  // a schedule row from Team home: the event; with no Flo listing, or a tri, quad or quint (no screens yet), its Schedule row opened
  function rowA(s) { const ids = ['boys', 'girls'].map(g => listing(s, g)).filter(Boolean), id = ids.find(inMine) || ids[0]; return id && !multi(s.name) ? evA(id, s.name, skey(s)) : ` data-tm="rowgo" data-k="${E(skey(s))}"`; }
  function openEv(a) {
    const id = a.dataset.id, s = SCH().find(x => skey(x) === a.dataset.k);
    if (inMine(id)) return go(`e/${id}/auto`);
    const mm = model(id), tm = s && stime(s), ms = s && tm ? etMs(s.date, tm) : 0;
    if (!mm.info) mm.info = { id, title: a.dataset.t || 'Event ' + id, start: ms ? new Date(ms).toISOString() : undefined, end: undefined, venue: s ? venue(s) : '', city: s ? town(s.address) : '', state: '', tz: undefined };
    PV.add(id); PV.from(id, [location.hash.slice(1) || 'home', scY()]); LOG('previewed event', { event: id, title: mm.info.title, detail: 'from DC Wrestling' }); go(`e/${id}/event`);
  }

  // ---- the page: the app's header band, the one team status line, the team bar
  const HOUSE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 11 12 4l8.5 7"/><path d="M5.5 9.5V20h13V9.5"/><path d="M10 20v-5.5h4V20"/></svg>';
  const ICAL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="5" width="16" height="16" rx="2"/><path d="M16 3v4M8 3v4M4 11h16"/></svg>';
  // My Events | Team · Schedule. Roster, Stats and Matchups join the bar when their screens are built: a tab that opens nothing isn't shown.
  const bar = a => `<nav class="tabs tmb"><div><a class="tab home" href="#home" aria-label="My Events"><i>${HOUSE}</i>My Events</a><a class="tab dc${a === 'team' ? ' on' : ''}" href="#tm"><i class="dci"><img class="dctab" src="${IMG}dc${a === 'team' ? '' : '-off'}.png" alt=""></i>Team</a><a class="tab${a === 'sched' ? ' on' : ''}" href="#tm/sched"><i>${ICAL}</i>Schedule</a></div></nav>`;
  const homeBar = () => `<nav class="tabs hm2"><div><a class="tab home on" href="#home" aria-label="My Events"><i>${HOUSE}</i>My Events</a><a class="tab dcl" href="#tm" aria-label="${E(C.bar)}"><img class="dctab" src="${IMG}dc.png" alt=""><b class="dcn">${E(C.bar)}</b></a></div></nav>`;
  function status() { // UPCOMING · day, date · time, or LIVE: the same line on every team screen; it opens the event
    const lv = liveT();
    if (lv.length) return `<a${evA(fid(lv[0].flo), lv[0].name)}><b class="tks" style="color:var(--live,#facc15)!important"><span class="rdot"></span>LIVE</b></a>`;
    const n = upcoming().find(s => s.team !== 'Team'); if (!n) return '';
    // one day and its time; a later day of an event under way says that day. When the line is too long for the row it drops the weekday (after()).
    const t = todayET(), d = n.date < t ? t : n.date, tm = d === n.date ? stime(n) : '', end = tm ? ' · ' + E(tm) : '';
    return `<a${rowA(n)} data-sh="· ${md(d)}${end}"><b class="tks">UPCOMING</b><span>· ${dlab(d)}${end}</span></a>`;
  }
  function shellT(tag, active, body, strip) {
    const mn = `<button class="hs hmenu bmn" data-act="menu" aria-label="Menu"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>${(ACC.menu().dot || ALERTS.n) ? '<i class="accd mdot"></i>' : ''}</button>`;
    const sea = typeof all('season') === 'string' ? all('season') : '';
    return `<header class="top evh bnd"><div class="ebd"><a class="hlogo" href="#home" aria-label="MatSideLIVE · My Events"><img src="img/wordmark.png" alt="MatSideLIVE"></a><i class="eslash"></i><div class="ett"><div class="evn one"><span>${E(C.title)}</span></div><div class="evs">${sea ? E(sea) + '  |  ' : ''}${E(C.school)}</div></div></div><div class="evb"><b>${E(tag)}</b><span><span class="evt"><span class="tmid">${VER ? status() : ''}</span></span></span>${mn}</div>${strip || ''}</header><main class="body">${cssOk ? body : ''}</main>${bar(active)}`;
  }
  const waitB = () => ERR || !navigator.onLine && !VER ? `<div class="tmno">${ERR === 'none' ? 'No team data' : 'Can’t reach MatSideLIVE'}</div>` : '<div class="tml"><i></i><i class="s"></i><i></i><i></i></div>';
  const h2 = (a, b) => `<div class="dh2"><span>${a}</span>${b || ''}</div>`;

  // ---- the schedule row (Schedule, and Team home › Coming up): the date at the right of every row with the time under it, Up next built into the date,
  // the level leading line 2 (Neil, 2026-12-26)
  function crow(s, today, nxt, o) {
    const flag = s.date <= today && today <= (s.endDate || s.date) ? 'Today' : s === nxt ? 'Up next' : '', tm = stime(s), dr = s.drive || '';
    const unc = /\*\s*$/.test(s.venue || ''), place = unc ? 'Site not confirmed' : E(venue(s)) + (/^\d/.test(dr) ? ' · ' + E(dr) : '');
    return `<a class="srow${o.open ? ' open' : ''}"${o.attr || ''}>${slogo(s)}<div class="tx"><div class="sl1"><b>${E(s.name)}</b><u class="sdt${flag ? ' fl' : ''}">${flag ? `<i>${flag}</i>` : ''}${E(s.label)}</u></div><div class="sl2"><em class="tg lvl">${LV[s.team] || E(s.team)}</em><span>${place}</span>${tm ? `<u class="stm">${E(tm)}</u>` : ''}</div></div>${o.chev ? '<i class="chev"></i>' : ''}</a>`;
  }

  // ---- Team home (#tm): the whole program on one page, no strip (Neil, 2026-12-26: "Take the strip off Team home")
  const folFw = () => { try { return Store.get().fw || []; } catch (e) { return []; } };
  const folTeam = () => { try { return (Store.get().ft || []).some(x => ftKey(x) === ftKey(C.team)); } catch (e) { return false; } };
  // the wrestlers section is big: read only when someone this person follows may be on the roster (the RankWrestlers roster in rankings, or a Davie team name)
  const folMaybe = () => { const f = folFw(); if (!f.length) return false; const r = RK().wrestlers || {}, ros = [...(r.boys || []), ...(r.girls || [])]; return f.some(w => /davie/i.test(w.team || '') || ros.some(x => sameName(x.name, w.name))); };
  function following() {
    const rows = []; for (const f of folFw()) { const x = WR().find(w => sameName(w.name, f.name)); if (x && !rows.some(r => r[0] === x)) rows.push([x, f]); }
    if (!rows.length) return '';
    return h2('Following') + '<div class="sl">' + rows.map(([x, f]) => { const m = (x.matches || []).filter(y => y.wl === 'W' || y.wl === 'L').sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0).pop(), st = x.stats || {};
      const col = f.color && typeof WCOLORS !== 'undefined' && WCOLORS.some(c => c[1] === f.color) ? f.color : '';
      return `<a class="ltr${m && m.wl === 'L' ? ' lo' : ''}"><span class="w">${E(x.latest || (x.weights || [])[0] || '')}</span><div><b><em${col ? ` style="color:${E(col)}"` : ''}>★</em>${E(dname(x.name))}${st.w != null ? ` · ${st.w}-${st.l}` : ''}</b>${m ? `<span>${m.wl === 'W' ? 'Won' : 'Lost'} · ${E(m.result || '')} · ${E(dname(m.opp))} · ${md(m.date)}</span>` : ''}</div><i></i></a>`; }).join('') + '</div>';
  }
  const sideA = (h, g) => ` href="#${h}" data-tm="side" data-g="${g}"`;
  function tiles(g) {
    let w = 0, l = 0; for (const e of EVS()) if (e.gender === g) for (const d of dualsOf(e)) { w += d.wl === 'W'; l += d.wl === 'L'; }
    const le = lastEv(g), rk = ((RK().wrestlers || {})[g] || []).filter(x => !x.gone && x.rank != null && x.rank <= 10).length;
    let lt = '<a><small>LAST EVENT</small><b>–</b></a>';
    if (le && le.tour) { const [pl] = tscore(le.tour); lt = `<a${xA('tour', le.tour.id) || evA(fid(le.tour.flo), le.tour.name)}><small>LAST EVENT</small><b>${E(pl || '–')}</b>${le.tour.teamCount ? `<span>of ${E(le.tour.teamCount)}</span>` : ''}</a>`; } // TEAMX
    else if (le) { const d = dualsOf(le.ev), s = srow(le.date, g), nm = s ? s.name : le.ev.name, one = d.length === 1 && !multi(nm), wn = d.filter(x => x.wl === 'W').length;
      lt = `<a${xA('ev', le.ev.id) || (one ? evA(fid(le.ev.flo), nm) : sideA('tm/sched/r', g))}><small>LAST EVENT</small><b>${d.length === 1 ? `${d[0].wl} ${E(d[0].us)}-${E(d[0].them)}` : `${wn}-${d.length - wn}`}</b><span>${d.length === 1 ? E(oname(d[0].opp)) : 'duals'}</span></a>`; } // TEAMX
    return `<div class="slab">${g === 'boys' ? 'Boys' : 'Girls'}</div><div class="stt four"><a${sideA('tm/sched/r', g)}><small>DUALS</small><b>${w}-${l}</b></a>${lt}<a><small>RANKED</small><b>${rk}</b><span>top 10</span></a><a${sideA('tm/sched', g)}><small>LEFT</small><b>${mine(g).length}</b><span>events</span></a></div>`;
  }
  function lastRows() { // the last event: both rows when boys and girls wrestled on the same schedule row
    const L = ['boys', 'girls'].map(g => [g, lastEv(g)]).filter(x => x[1]); if (!L.length) return '';
    const top = L.reduce((a, b) => (b[1].end > a[1].end ? b : a)), ts = srow(top[1].date, top[0]);
    const show = L.filter(([g, e]) => e === top[1] || (ts && e.date >= ts.date && e.date <= (ts.endDate || ts.date)));
    const same = show.length > 1 && show.every(x => x[1].tour) && new Set(show.map(x => x[1].tour.name)).size === 1; // boys and girls of one tournament: the girls' row says so
    const rows = show.map(([g, e]) => { const s = srow(e.date, g);
      if (e.tour) { const t = e.tour, [pl, pts] = tscore(t), [w, l] = tb(t), n = (t.davie || []).filter(d => d.place).length;
        return `<a class="srow"${xA('tour', t.id) || evA(fid(t.flo), t.name)}>${lg(t.logo)}<div class="tx"><b>${E(t.name + (same && g === 'girls' ? " Women's" : ''))}</b><span>${[pl && `${E(pl)}${t.teamCount ? ' of ' + E(t.teamCount) : ''}`, pts && E(pts), `bouts ${w}-${l}`, `${n} placed`].filter(Boolean).join(' · ')}</span></div><i class="chev">›</i></a>`; } // TEAMX
      const d = dualsOf(e.ev), nm = s ? s.name : e.ev.name, one = d.length === 1 && !multi(nm), wn = d.filter(x => x.wl === 'W').length, id = one ? fid(e.ev.flo) : '';
      return `<a class="srow"${xA('ev', e.ev.id) || (id ? evA(id, nm) : sideA('tm/sched/r', g))}>${lg(e.ev.logo, oname(d[0].opp))}<div class="tx"><b>${E(nm)}</b><span>${show.length > 1 ? (g === 'boys' ? 'Boys' : 'Girls') + ' · ' : ''}${d.length === 1 ? `${d[0].wl} ${E(d[0].us)}-${E(d[0].them)}` : `${wn}-${d.length - wn} duals`}</span></div><i class="chev">›</i></a>`; }); // TEAMX
    const e = top[1], lab = e.tour ? dlab(e.tour.iso, e.tour.isoEnd).replace(/^\w+, /, '') : md(e.date);
    return h2('Last event', `<span>${lab}</span>`) + `<div class="sl">${rows.join('')}</div>`;
  }
  const short = r => String(r || '').replace('Major decision', 'MD').replace('Decision', 'Dec').replace('Tech fall', 'TF').replace('Medical forfeit', 'Med. forfeit').replace('Fall · ', 'Fall ').replace(/ · /g, ' ');
  function liveBlock(lv) { // an event day: one live card per event, then who you follow, then the day's results from every live event, newest first
    const today = todayET(), res = [];
    const cards = lv.map(t => { const [pl, pts] = tscore(t), [w, l] = tb(t), day = t.isoEnd && t.isoEnd !== t.iso ? Math.round((dt(today) - dt(t.iso)) / 864e5) + 1 : 0, code = {}; for (const x of t.teams || []) code[x[1]] = x[0];
      // the feed stamps a bout when its reader first sees the result. One stamp on four or more bouts of an event is a catch-up read, not when they ended:
      // those rows carry no time and list after the timed ones (Tiger Holiday Classic Women's, Dec 22: all 23 bouts stamped 9:32:02 PM)
      const cnt = {}; for (const d of t.davie || []) for (const b of d.bouts || []) if (b.doneAt) cnt[b.doneAt] = (cnt[b.doneAt] || 0) + 1;
      for (const d of t.davie || []) for (const b of d.bouts || []) if ((b.wl === 'W' || b.wl === 'L') && b.doneAt && dayET(b.doneAt) === today) res.push([cnt[b.doneAt] < 4 ? Date.parse(b.doneAt) : 0, d, b, t.gender === 'girls' ? 'G' : 'B', code, t]); // TEAMX (t: the row opens its bout)
      return `<div class="slab">${t.gender === 'girls' ? 'Girls' : 'Boys'} · ${E(t.name)}${day > 1 ? ' · day ' + day : ''}</div><a class="card evf evd tcd livec"${xA('tour', t.id) || evA(fid(t.flo), t.name)}><div class="evdl"><i class="lv"><span class="rdot"></span>LIVE</i>${pl ? `<b class="big">${E(pl)}${pts ? ' · ' + E(pts.replace(/ pts$/, '')) : ''}</b>` : ''}<span>${t.teamCount ? `of ${E(t.teamCount)} teams · ` : ''}Open event ›</span></div><div class="evdr"><span>Bouts</span><b>${w}-${l}</b><span>Placed</span><b>${(t.davie || []).filter(d => d.place).length}</b><span>Wrestlers</span><b>${(t.davie || []).length}</b></div></a>`; }).join(''); // TEAMX
    res.sort((a, b) => b[0] - a[0]);
    const rows = res.slice(0, 12).map(([ms, d, b, g, code, t]) => { const f = folFw().find(x => sameName(x.name, d.name)), col = f && f.color && typeof WCOLORS !== 'undefined' && WCOLORS.some(c => c[1] === f.color) ? f.color : ''; // TEAMX (t)
      return `<a class="ltr${b.wl === 'W' ? '' : ' lo'}"${xA('tb', t.id, (t.davie || []).indexOf(d), (d.bouts || []).indexOf(b))}><span class="w">${E(d.weight)}<small>${g}</small></span><div class="ltwt"><b>${f ? `<em${col ? ` style="color:${E(col)}"` : ''}>★</em>` : ''}${E(dname(d.name))}</b>${ms ? `<u>${clock(ms)}</u>` : ''}<span>${b.wl === 'W' ? 'Won' : 'Lost'} · ${E(short(b.result))} · ${E(dname(b.opp))} ${E(String(code[b.oppTeam] || '').toUpperCase())}</span></div><i></i></a>`; }).join(''); // TEAMX
    return h2('Live now', `<span>${dlab(today)}</span>`) + cards + following() + (res.length ? h2('Latest results', `<span>${res.length} today</span>`) + `<div class="sl">${rows}</div>` : '');
  }
  function homePage() {
    const n = [['season'], ['schedule'], ['events', '*'], ['rankings'], ['tournaments', '_order']]; let ok = want(n);
    if (ok) { const n2 = n.concat(tneeds(newestT())); ok = want(n2); if (ok && folMaybe()) ok = want(n2.concat([['wrestlers']])); }
    if (!ok) return shellT('Team', 'team', waitB());
    const rk = RK(), fl = folTeam(), today = todayET(), up = upcoming().filter(s => s.team !== 'Team'), lv = liveT();
    const ident = `<div class="tid"><img src="${IMG}dc.png" alt=""><div class="tx"><b>${E(C.full)}</b><span>${[rk.team && rk.team.class, rk.conference && rk.conference.name].filter(Boolean).map(E).join(' · ')}</span></div><button class="tfs${fl ? ' on' : ''}" data-tm="fol" aria-label="${fl ? 'Following' : 'Follow'} ${E(C.team)}">${fl ? '★' : '☆'}</button></div>`;
    if (lv.length) return shellT('Team', 'team', ident + liveBlock(lv) + xF()); // TEAMX
    let next = '';
    if (up[0]) { const s = up[0], tm = stime(s), ms = tm ? etMs(s.date, tm) : 0, tw = town(s.address), dr = s.drive && s.drive !== '–' ? s.drive : '', gm = s.address && venue(s) !== 'Site TBD' ? gmap(s) : '', ml = x => (gm ? `<a class="src" href="${E(gm)}" target="_blank" rel="noopener">${x}</a>` : x), map = gm ? ' · ' + ml('Map') : '';
      next = h2('Up next', `<a${rowA(s)}>${E(s.name)}</a>`) + `<div class="card evf evd tcd"${rowA(s)}><div class="evdl">${ms > Date.now() ? `<i>Starts in</i><b class="evcd dd" data-t="${ms}">${cdText(ms)}</b>` : ms ? `<i>Started</i><b class="tcdt">${E(tm)}</b>` : `<i>Starts</i><b class="tcdt">${E(s.label)}</b>`}<span>${ms ? E(s.label) : ''}${ms ? map : map.replace(/^ · /, '')}</span></div><div class="evdr">${tm ? `<span>Wrestling</span><b>${E(tm)}</b>` : ''}${dr ? `<span>Drive</span><b>${ml(E(dr))}</b>` : ''}${tw ? `<span>Where</span><b>${ml(E(tw))}</b>` : ''}</div></div>`; }
    const coming = up.length > 1 ? h2('Coming up', '<a class="go" href="#tm/sched">Schedule ›</a>') + '<div class="sl sea">' + up.slice(1, 4).map(s => crow(s, today, null, { attr: rowA(s) })).join('') + '</div>' : '';
    return shellT('Team', 'team', ident + next + h2('Season') + tiles('boys') + tiles('girls') + lastRows() + coming + following() + xF()); // TEAMX
  }

  // ---- Schedule (#tm/sched Coming up, #tm/sched/r Results): BOYS | GIRLS and ALL | VAR | JV; a row opens in place to the one details listing
  let SIDE = 'boys', LEV = 'all', OPEN = '', GOTO = '';
  const strip = () => { const b = (k, v, l, cur, na) => `<button class="fc${cur === v ? ' on' : ''}${na ? ' na' : ''}" data-tm="${k}" data-v="${v}"><i>${l}</i></button>`;
    return `<div class="fchips one fstrip">${b('g', 'boys', 'Boys', SIDE)}${b('g', 'girls', 'Girls', SIDE)}<span class="fsep"></span>${b('lv', 'all', 'All', LEV)}${b('lv', 'v', 'VAR', LEV)}${b('lv', 'jv', 'JV', LEV, SIDE === 'girls')}</div>`; };
  const sw = (a, nc, nr) => `<div class="seg2 sw"><a${a === 'c' ? ' class="on"' : ''} data-tm="seg" data-v="c">Coming up (${nc})</a><a${a === 'r' ? ' class="on"' : ''} data-tm="seg" data-v="r">Results${nr == null ? '' : ` (${nr})`}</a></div>`;
  const drow = (a, b) => `<div class="drow"><small>${E(a)}</small><span>${b}</span></div>`, lines = l => l.filter(Boolean).map(x => `<span class="ln">${x}</span>`).join('');
  // One details listing for every kind of event (Neil, 2026-12-26: "a common detail listing, regardless of the event type"): Start · Weigh-ins · Team leaves ·
  // Location · Drive · Who goes · Teams · Last year · Notes · Watch · Open the event. A row is left out when nothing is on file; no source reference sits on a row.
  function fold(s) {
    const k = skey(s), ei = (EI().events || {})[k] || {}, g = (all('guides') || {})[k] || {}, ly = (all('lastYear') || {})[k], rk = RK(), ret = all('returning') || {};
    const start = [], weigh = [], leave = [], who = [], notes = [], last = []; let teams = '', watch = '', field = '';
    const DAY = /^(Mon|Tue|Wed|Thu|Fri|Sat|Sun), /;
    for (const r of ei.rows || []) { const lab = String(r[0] || ''), txt = r[1]; if (txt == null) continue;
      if (lab === 'Start') start.push(HB(txt));
      else if (lab === 'Watch') watch = Array.isArray(r[2]) && /^https:\/\//.test(r[2][1] || '') ? `<a class="src slk" href="${E(r[2][1])}" target="_blank" rel="noopener">${HB(txt)} ›</a>` : HB(txt);
      else if (lab === 'FloWrestling') continue;
      else if (DAY.test(lab)) { // the coaches' plan for one day: "Varsity only. Leave <b>6:00 AM</b> · weigh-ins <b>8:00 AM</b> · wrestling <b>10:00 AM</b> · hotel overnight"
        const d = `<i class="dy">${lab.slice(0, 3)}</i>`, parts = String(txt).split(' · '), m = /^(.*?)\. Leave (.+)$/.exec(parts[0]);
        if (!m) { notes.push(d + HB(txt)); continue; }
        const oth = []; leave.push(d + HB(m[2]));
        for (const p of parts.slice(1)) { if (/^weigh-ins /.test(p)) weigh.push(d + HB(p.replace(/^weigh-ins /, ''))); else if (/^wrestling /.test(p)) start.push(d + HB(p.replace(/^wrestling /, ''))); else oth.push(HB(p)); }
        who.push(d + HB(m[1].charAt(0).toLowerCase() + m[1].slice(1)) + oth.map(o => ', ' + o).join('')); }
      else notes.push(`<i class="nl">${E(lab)}</i> ${HB(txt)}`); }
    if (!start.length) { const gt = s.genderTimes || {}; if (Object.keys(gt).length) for (const x of ['girls', 'boys']) { if (gt[x]) start.push(`<i class="dy">${x === 'girls' ? 'Girls' : 'Boys'}</i><b>${E(gt[x])}</b>`); } else { const tm = stime(s); if (tm) start.push(`<b>${E(tm)}</b>`); } }
    if (!weigh.length && s.weighin) weigh.push(`<b>${E(s.weighin)}</b>`);
    if (!leave.length && s.leaves) leave.push(`<b>${E(s.leaves)}</b>`);
    if (leave.length && s.leavesFrom) leave.push(`<span class="snsm">From ${E(s.leavesFrom)}</span>`);
    if (s.note) notes.push(E(s.note)); if (g.note) notes.push(HB(g.note));
    for (const r of g.rows || []) { const lab = String(r[0] || ''), txt = r[1]; if (txt == null) continue;
      if (lab === 'Field') field = HB(txt); else if (/^Davie in /.test(lab) || /^Last year.s times$/.test(lab)) last.push(HB(txt));
      else if (/^Last year.s /.test(lab)) { const x = lab.replace(/^Last year.s /, ''); last.push(`<i class="nl">${E(x.charAt(0).toUpperCase() + x.slice(1))}</i> ${HB(txt)}`); }
      else if (lab === 'Watch') watch = watch || HB(txt);
      else if (['This year', 'Getting in', 'Format', 'Times'].includes(lab)) notes.push(HB(txt)); else notes.push(`<i class="nl">${E(lab)}</i> ${HB(txt)}`); }
    if (Array.isArray(ly)) for (const x of ly) if (x && x[0]) last.unshift(HB(x[0]));
    const lu = Array.isArray(ei.lineups) ? ei.lineups : [];
    if (lu.length) { const cls = { [C.team]: rk.team && rk.team.class }; for (const o of Object.values(rk.opponents || {})) if (o && o.name) cls[o.name] = o.cls; const lyr = (rk.team && rk.team.lastYr) || {};
      const row = n => { const r = ret[n]; return `<div class="sntm"><span>${n === C.team ? tile('dc') : lg((EI().logos || {})[n], n)}${E(n)}</span><span>${E(cls[n] || '–')}</span><span>${E(String(lyr[n] || '–').split(' ')[0])}</span><span>${r ? `${(r.back || []).length} of ${E(r.n)}` : '–'}</span><span>${r ? (r.seniors || []).length : '–'}</span></div>`; };
      teams = '<div class="sntm th"><span>Teams</span><span>Class</span><span>Last yr</span><span>Back</span><span>Grad</span></div>' + [C.team, ...lu].map(row).join(''); }
    else if (field) teams = drow('Teams', field);
    const dr = s.drive || '', tbd = venue(s) === 'Site TBD', unc = /\*\s*$/.test(s.venue || ''), gv = s.genderVenues || {};
    let out = drow('Start', start.length ? lines(start) : 'Not posted');
    if (weigh.length) out += drow('Weigh-ins', lines(weigh));
    if (leave.length) out += drow('Team leaves', lines(leave.filter(x => !/^<span class="snsm"/.test(x))) + leave.filter(x => /^<span class="snsm"/.test(x)).join(''));
    out += drow('Location', `<b>${E(venue(s))}</b>${tbd || !s.address ? '' : ` · <a class="src" href="${E(gmap(s))}" target="_blank" rel="noopener">Map</a>`}${unc ? '<span class="ad">Site not confirmed</span>' : ''}${s.address && !tbd ? `<span class="ad">${E(s.address)}</span>` : ''}`
      + Object.keys(gv).map(x => gv[x] && gv[x].venue ? `<span class="ln"><i class="dy">${x === 'girls' ? 'Girls' : 'Boys'}</i><b>${E(gv[x].venue)}</b> · <a class="src" href="${E(gmap(gv[x]))}" target="_blank" rel="noopener">Map</a></span>${gv[x].address ? `<span class="ad">${E(gv[x].address)}</span>` : ''}` : '').join(''));
    if (/^\d/.test(dr)) out += drow('Drive', E(dr));
    out += drow('Who goes', who.length ? lines(who) : E(WHO[s.team] || s.team));
    out += teams;
    if (last.length) out += drow('Last year', lines(last));
    if (notes.length) out += drow('Notes', lines(notes));
    if (watch) out += drow('Watch', watch);
    const id = multi(s.name) ? '' : listing(s, SIDE) || listing(s, SIDE === 'boys' ? 'girls' : 'boys');
    return `<div class="dfold in">${out}${id ? `<a class="opn"${evA(id, s.name, k)}>Open the event ›</a>` : ''}</div>`;
  }
  // every event with a result, newest first: dual nights from the events section, finished tournaments from their own pieces
  function results(g) {
    const out = [];
    for (const e of EVS()) { if (e.gender !== g) continue; const d = dualsOf(e); if (!d.length) continue; const s = SCH().find(x => x.date === e.date && (x.genders || []).includes(g)), nm = s ? s.name : e.name;
      out.push({ date: e.date, name: nm, sub: `${s ? s.label : dlab(e.date)} · ${venue(s || e)}`, logo: lg(e.logo, oname(d[0].opp)), duals: d, id: d.length === 1 && !multi(nm) ? fid(e.flo) : '', ev: e }); } // TEAMX (ev)
    for (const t of tours()) { if (t.gender !== g || t.status !== 'final') continue; const [pl, pts] = tscore(t), v = tb(t, 'V'), j = tb(t, 'JV');
      out.push({ date: t.iso, tour: t, name: t.name, logo: lg(t.logo), place: pl, pts, v, j, id: fid(t.flo) }); }
    return out.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  }
  const sc = d => `<b${d.wl === 'W' ? '' : ' class="snlo"'}>${d.wl} ${E(d.us)}-${E(d.them)}</b>`;
  const months = (rows, date, draw) => { let m = '', out = ''; for (const r of rows) { const x = MONF[dt(date(r)).getUTCMonth()]; if (x !== m) { out += `<div class="rdate">${x}</div>`; m = x; } out += draw(r); } return out; };
  function rgroup(r) {
    let rs, sub = '';
    if (r.tour) rs = `<b>${E(r.place || '–')}</b><small>${[r.tour.teamCount && `of ${E(r.tour.teamCount)}`, r.pts && E(r.pts)].filter(Boolean).join(' · ')}</small>`;
    else if (r.duals.length === 1) rs = sc(r.duals[0]);
    else { const w = r.duals.filter(d => d.wl === 'W').length; rs = `<b>${w}-${r.duals.length - w}</b><small>duals</small>`;
      sub = r.duals.map(d => { const xa = xA('dual', r.ev && r.ev.id, r.ev ? r.ev.duals.indexOf(d) : -1), tg = xa ? 'a' : 'div'; return `<${tg} class="snrd"${xa}><i></i>${lg((EI().logos || {})[oname(d.opp)], oname(d.opp))}<span class="so">${E(oname(d.opp))}</span>${sc(d)}</${tg}>`; }).join(''); } // TEAMX
    const line = r.tour ? dlab(r.tour.iso, r.tour.isoEnd) + (LEV === 'all' && r.j[0] + r.j[1] ? ` · V ${r.v[0]}-${r.v[1]} · JV ${r.j[0]}-${r.j[1]}` : ` · bouts ${r.v[0]}-${r.v[1]}`) : r.sub;
    return `<div class="snrg"><a class="snrv"${xA(r.tour ? 'tour' : 'ev', r.tour ? r.tour.id : r.ev && r.ev.id) || evA(r.id, r.name)}>${r.logo}<div class="tx"><b>${E(r.name)}</b><span>${E(line)}</span></div><div class="snrs">${rs}</div></a>${sub}</div>`; // TEAMX
  }
  const shortJ = r => String(r || '').replace('Major decision', 'MD').replace('Decision', 'Dec').replace('Tech fall', 'TF').replace('Medical forfeit', 'Med FF').replace('Fall · ', 'Fall ').split(' · ')[0];
  function jvGroup(r) { // JV: each JV wrestler at the event with his bouts
    const ent = (r.tour.davie || []).filter(d => d.level === 'JV').map(d => [d, (d.bouts || []).filter(b => b.wl === 'W' || b.wl === 'L')]).filter(x => x[1].length), wins = b => b.filter(y => y.wl === 'W').length;
    ent.sort((a, b) => a[0].weight - b[0].weight || wins(b[1]) - wins(a[1]));
    return `<div class="snrg"><a class="snrv"${xA('tour', r.tour.id) || evA(r.id, r.name)}>${r.logo}<div class="tx"><b>${E(r.name)}</b><span>${dlab(r.date)} · ${ent.length} JV wrestlers</span></div><div class="snrs"><b>${r.j[0]}-${r.j[1]}</b><small>JV bouts</small></div></a><div class="jr jh"><span>Wt</span><span>Wrestler</span><span>Place</span><span>W-L</span></div>` // TEAMX
      + ent.map(([d, b]) => `<div class="jr"><span class="jw">${E(d.weight)}</span><div class="jnm"><b>${E(dname(d.name))}</b><div class="snbl">${b.map(y => `<i${y.wl === 'W' ? '' : ' class="snlo"'}>${y.wl} ${E(shortJ(y.result))}</i>`).join('')}</div></div><span class="jp">${E(d.place || '')}</span><span class="jrc">${wins(b)}-${b.length - wins(b)}</span></div>`).join('') + '</div>';
  }
  function schedPage(res) {
    if (SIDE === 'girls' && LEV === 'jv') LEV = 'all';
    const today = todayET(), base = [['season'], ['schedule'], ['tournaments', '_order']];
    let ok = want(base); if (!ok) return shellT('Schedule', 'sched', waitB(), strip());
    const day = SCH().some(s => s.date <= today && today <= (s.endDate || s.date)); // an event day: the status line needs the newest tournament pieces to say LIVE
    const up = mine(SIDE, LEV), past = SCH().filter(s => (s.endDate || s.date) < today && s.team !== 'Team' && (LEV === 'v' || LEV === 'all') && (s.genders || []).includes(SIDE)).length;
    if (!res) {
      const n = base.concat(day ? tneeds(newestT()) : [], OPEN ? [['eventInfo'], ['guides'], ['lastYear'], ['returning'], ['rankings']] : []); ok = want(n);
      const full = ready(base.concat([['events', '*']], tneeds(tord().map(x => x[0])))), nr = full ? (LEV === 'jv' ? results(SIDE).filter(r => r.tour && r.j[0] + r.j[1]).length : results(SIDE).length) : LEV === 'jv' ? null : past;
      const list = up.length ? '<div class="sl sea">' + months(up, s => s.date, s => { const o = OPEN === skey(s); return crow(s, today, up[0], { open: o, chev: true, attr: ` data-tm="row" data-k="${E(skey(s))}"` }) + (o ? (ok ? fold(s) : '<div class="dfold in"><div class="tml" style="padding:10px 12px 0"><i></i></div></div>') : ''); }) + '</div>' : '';
      return shellT('Schedule', 'sched', sw('c', up.length, nr) + list, strip());
    }
    const n = base.concat([['events', '*'], ['eventInfo']], tneeds(tord().map(x => x[0]))); ok = want(n);
    if (!ready(base.concat([['events', '*']]))) return shellT('Schedule', 'sched', sw('r', up.length, LEV === 'jv' ? null : past) + waitB(), strip());
    const all_ = results(SIDE), rows = LEV === 'jv' ? all_.filter(r => r.tour && r.j[0] + r.j[1]) : all_;
    let w = 0, l = 0; for (const r of all_) for (const d of r.duals || []) { w += d.wl === 'W'; l += d.wl === 'L'; }
    const meta = LEV === 'jv' ? '' : `<div class="smeta">Duals <b>${w}-${l}</b> · Tournaments <b>${all_.filter(r => r.tour).length}</b></div>`;
    return shellT('Schedule', 'sched', sw('r', up.length, ok ? rows.length : LEV === 'jv' ? null : past) + meta + (rows.length ? `<div class="rsl">${months(rows, r => r.date, LEV === 'jv' ? jvGroup : rgroup)}</div>` : '') + (ok ? '' : '<div class="tml" style="margin-top:10px"><i></i></div>'), strip());
  }

  // ---- back = the last page at the same place: each team page marks its history entry; coming back onto a marked entry restores where it was
  let KEY = 0, SEQ = Date.now() % 1e9, CURH = '', PEND = null; const YS = {};
  document.addEventListener('scroll', e => { if (IN && KEY && !PEND && typeof SC === 'function' && e.target === SC()) YS[KEY] = e.target.scrollTop; }, { passive: true, capture: true });
  function arrive() {
    const st = history.state;
    if (st && st.tm) { KEY = st.tm; PEND = YS[KEY] > 0 ? { y: YS[KEY], n: 0 } : null; }
    else { KEY = ++SEQ; PEND = null; try { history.replaceState({ tm: KEY }, ''); } catch (e) {} }
  }
  function after() {
    const b = typeof SC === 'function' && SC(); if (!b) return;
    const sa = document.querySelector('#app .evb .tmid a[data-sh]'), sb = sa && (sa.closest('.evt') || sa.parentElement);
    if (sb && sb.scrollWidth > sb.clientWidth + 1) { sa.lastChild.textContent = sa.dataset.sh; sb.classList.remove('ov'); }
    if (GOTO) { const el = b.querySelector('.srow.open'); if (el) { b.scrollTop = Math.max(0, el.offsetTop - b.offsetTop - 6); GOTO = ''; PEND = null; } return; }
    if (PEND) { b.scrollTop = PEND.y; if (Math.abs(b.scrollTop - PEND.y) < 2 || ++PEND.n > 6) PEND = null; }
  }

  // ---- the app asks here first (app.js render): a team page for a phone with the switch, null for everyone else and every other screen
  function route(r) {
    const tm = r[0] === 'tm';
    if (!on()) { sync(false); if (tm) { try { history.replaceState(null, '', location.pathname + location.search + '#home'); } catch (e) {} } return null; }
    if (!tm) { sync(false); return null; }
    sync(true); if (location.hash !== CURH || ((history.state && history.state.tm) || 0) !== KEY) arrive(); CURH = location.hash;
    if (typeof TEAMX !== 'undefined') { const p = TEAMX.route(r); if (p) return p; } // TEAMX
    return r[1] === 'sched' ? schedPage(r[2] === 'r') : homePage();
  }
  // My Events with the switch on: My Events | War Eagles Wrestling under the page (no bar for anyone else, as published)
  const home = pg => (on() ? pg + homeBar() : pg);

  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('[data-tm]'); if (!a || !on() || e.target.closest('a[target="_blank"]')) return;
    const k = a.dataset.tm, v = a.dataset.v;
    if (typeof TEAMX !== 'undefined' && TEAMX.click && TEAMX.click(a, e)) return; // TEAMX
    if (k === 'side') { SIDE = a.dataset.g === 'girls' ? 'girls' : 'boys'; LEV = 'all'; OPEN = ''; return; } // the link itself goes on to Schedule
    e.preventDefault();
    if (k === 'ev') return openEv(a);
    if (k === 'seg') { OPEN = ''; return location.replace('#tm/sched' + (v === 'r' ? '/r' : '')); }
    if (k === 'g') { if (SIDE !== v) { SIDE = v; OPEN = ''; } }
    else if (k === 'lv') { if (a.classList.contains('na')) return; LEV = v; OPEN = ''; }
    else if (k === 'row') OPEN = OPEN === a.dataset.k ? '' : a.dataset.k;
    else if (k === 'rowgo') { const s = SCH().find(x => skey(x) === a.dataset.k), x = (s && s.genders) || []; if (!x.includes(SIDE) && !(SIDE === 'boys' && x.includes('jv'))) SIDE = x.includes('girls') && !x.includes('boys') && !x.includes('jv') ? 'girls' : 'boys'; LEV = 'all'; OPEN = a.dataset.k; GOTO = OPEN; return go('tm/sched'); }
    else if (k === 'fol') { const st = Store.get(), f = (st.ft || []).some(x => ftKey(x) === ftKey(C.team)); st.ft = f ? st.ft.filter(x => ftKey(x) !== ftKey(C.team)) : [...(st.ft || []), C.team]; Store.set(st); LOG(f ? 'unfollowed team' : 'followed team', { detail: C.team + ' (DC Wrestling)' }); }
    if (typeof render === 'function') render(true);
  });
  return { route, home, after, sync: () => { if (!on()) sync(false); }, get on() { return on(); }, // TEAMX
    x: { T, C, D, IMG, want, ready, all, items, shellT, waitB, h2, lg, redraw, evA, SCH, EVS, EI, RK, tours, tneeds, newestT, liveT, dualsOf, tscore, tb, fid, srow, skey, status, dname, oname, md, dlab, clock, todayET, dayET, multi, venue, stime } }; // TEAMX (x: what teamx.js draws with)
})();
