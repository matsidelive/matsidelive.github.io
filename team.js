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
  const on = () => typeof ACC !== 'undefined' && ACC.team === T && (!!(ACC.device && ACC.device.phone) || (typeof WIDE !== 'undefined' && !!WIDE.can && WIDE.can())); // a phone; an iPad, Mac or PC only where the big-screen layout is available (wide.js's own test)
  const big3 = () => typeof WIDE !== 'undefined' && !!WIDE.on; // the big-screen layout is on right now: the team screen is three panes, My Events carries the team's column

  // ---- styles: the bar rules ride here (My Events' two tabs, the team bar, My Events one size on every bar: html.dcw only); the pages' own sheet is
  // team.css, switched on only while a team page is drawn
  // The team section's colors, one line per color theme (Neil, 2026-12-29: "color theme not working with team screens", and later "other users with different teams to edit colors for a
  // different team"): team.css and teamx.css name only these (tools/team_palette.py), so a new scheme is one more line here plus its theme.js entry.
  const PAL = `html.dcw{--tm-acc:#3b82f6;--tm-acc2:#60a5fa;--tm-tint:rgba(59,130,246,.12);--tm-c1:#111827;--tm-c2:#13203c;--tm-chip:#172033;--tm-open:#0e1626;--tm-in:#0c1322;--tm-hair:#172033;--tm-on:#fff;--tm-dim:#64748b;--tm-seg:#c3cbd7;--tm-faint:#334155}
html.dcw[data-theme="bk"]{--tm-acc:#f97316;--tm-acc2:#fb923c;--tm-tint:rgba(249,115,22,.10);--tm-c1:#171513;--tm-c2:#241a12;--tm-chip:#1f1c19;--tm-open:#1a1714;--tm-in:#121010;--tm-hair:#231f1c;--tm-on:#0d0c0b;--tm-dim:#7d756c;--tm-seg:#c9c2b8;--tm-faint:#4a443e}
`;
  const BARCSS = PAL + `html.dcw:not(.wide) .tabs .tab.dc{display:block}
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
  let css = null, font = null, cssOk = false, IN = false, COL = false, colSt = null, colBusy = false, colOk = false;
  function sheets() {
    if (!document.getElementById('tmxjs') && Date.now() - (sheets.xt || 0) > 20000) { sheets.xt = Date.now(); const s = document.createElement('script'); s.id = 'tmxjs'; s.src = 'teamx.js' + V; s.onload = () => redraw(); s.onerror = () => s.remove(); document.head.appendChild(s); } // TEAMX (teamx.js: the event pages and About; without it everything opens what it did before)
    if (!document.getElementById('tmbar')) { const st = document.createElement('style'); st.id = 'tmbar'; st.textContent = BARCSS; document.head.appendChild(st); }
    if (!font) { font = document.createElement('link'); font.rel = 'stylesheet'; font.id = 'tmfont'; font.media = IN ? 'all' : 'not all'; font.href = 'https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@700&display=swap'; document.head.appendChild(font); } // the mock's dates, tiles and scores are in the upright 700
    if (css) return; css = document.createElement('link'); css.rel = 'stylesheet'; css.id = 'tmcss'; css.media = IN ? 'all' : 'not all'; css.href = 'team.css' + V;
    css.addEventListener('load', () => { cssOk = true; redraw(); }); css.addEventListener('error', () => { css.remove(); css = null; setTimeout(() => { if (IN) { sheets(); } }, 5000); });
    document.head.appendChild(css);
  }
  sheets();
  // a team page is on the screen, or no longer: its sheet, its class go on and off together; its colors follow the person's theme (Neil, 2026-12-29)
  function sync(inTeam) {
    if (inTeam === IN) return; IN = inTeam; sheets();
    H.classList.toggle('teamsec', IN); for (const l of [css, font]) if (l) l.media = IN ? 'all' : 'not all';
    if (!IN) { KEY = 0; CURH = ''; }
  }
  let rdT = 0; // pieces arrive in bursts (a dozen saved copies at once on a second open): one redraw for the burst
  const redraw = () => { if (rdT) return; rdT = setTimeout(() => { rdT = 0; if ((IN || COL) && typeof soft === 'function') { try { soft(); } catch (e) {} } }, 40); };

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
    })().catch(() => {}).then(() => { loadP = null; if (again) { again = false; if (IN || COL) load(); } redraw(); });
    return loadP;
  }
  function want(n) { if (ACC3) { for (const x of n) { const k = x.join('\u0001'); if (!ACC3.k[k]) { ACC3.k[k] = 1; ACC3.l.push(x); } } NEEDS = ACC3.l; } else NEEDS = n; if (!VER) { if (Date.now() - verFail > 10000) load(); return false; } if (expand(n).some(([s, p]) => !current(s, p) && !(FAIL[kk(s, p)] && Date.now() - FAIL[kk(s, p)] < 15000))) load(); return ready(n); }
  const retry = () => { verFail = 0; for (const k in FAIL) delete FAIL[k]; }; // the signal is back, or the app was reopened: ask again now
  function refresh(force) { if ((!IN && !COL) || document.hidden) return; if (!force && Date.now() - verAt < (liveT().length ? 30e3 : 60e3)) return; ver(true).then(() => load()).then(redraw); }
  setInterval(() => refresh(), 20000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { retry(); refresh(true); } });
  addEventListener('msl-online', () => { retry(); refresh(true); });
  const all = s => D[s]?._all;
  // a section kept as one piece per item (tournaments): [[id, item or undefined], …] in the feed's order
  const items = s => { const a = all(s); if (Array.isArray(a)) return a.map(x => [x.id, x]); const o = D[s]?._order; return Array.isArray(o) ? o.filter(Array.isArray).map(([id, p]) => [id, D[s][p]]) : []; };
  const SCH = () => (Array.isArray(all('schedule')) ? all('schedule') : []), RK = () => all('rankings') || {};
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
  function liveT() { const t = todayET(); return tours().filter(x => x.status === 'live' && x.iso <= t).concat(liveD()).sort((a, b) => (a.gender === 'boys' ? 0 : 1) - (b.gender === 'boys' ? 0 : 1)); } // live tournaments, and duals under way ({ dual: true, … })
  // ---- the team's dual results: MatSideLIVE's own (stage 2 of ONE-APP-PLAN.md, 2026-12-29; Neil: "Two data sources need to become one"). The Mac writes them from
  // the wrestler index and its own reads of FloWrestling, one piece per side: /tm/<team>/d/m_results/<b|g> = { w, l, ev: [{ d, ev, n, kind, nd, dn: [{ opp, us,
  // them, wl, st, k, bw, f, n, rows }] }] }, newest first (ev: the Flo event; k: the dual's key in it; rows: the day's bouts, on an event day). The feed's `events`
  // section is not read. A row's name, logo, venue and date label are still its schedule row's.
  const gk = g => (g === 'girls' ? 'g' : 'b'), MRN = [['m_results', 'b'], ['m_results', 'g']];
  const MRE = g => { const p = D.m_results && D.m_results[gk(g)]; return p && Array.isArray(p.ev) ? p.ev.filter(e => e && e.d && Array.isArray(e.dn) && e.dn.length) : []; };
  const dfin = d => d.st !== 'live' && (d.wl === 'W' || d.wl === 'L' || d.wl === 'T'), dualsOf = e => e.dn.filter(dfin);
  const drec = g => { let w = 0, l = 0; for (const e of MRE(g)) for (const d of dualsOf(e)) { w += d.wl === 'W'; l += d.wl === 'L'; } return [w, l]; };
  const mrIn = g => !!(D.m_results && D.m_results[gk(g)]), dtx = (g, w, l) => (mrIn(g) ? w + '-' + l : '—'); // the side's dual results in hand? if not (a saved copy from before they were written, no signal) the dual record is a dash, never 0-0
  const wlOf = d => [d.filter(x => x.wl === 'W').length, d.filter(x => x.wl === 'L').length];
  const okey = n => nkey(oname(n));
  function mrDual(date, g, n) { // the team's dual on a day against a school, however the schedule, a lineup or the roster's own rows spell it: [event, dual] or null
    const ev = MRE(g).filter(e => e.d === date), k = okey(n); let hit = null;
    for (const e of ev) for (const d of e.dn) if (!hit && okey(d.opp) === k) hit = [e, d];
    if (!hit) for (const e of ev) for (const d of e.dn) { const a = ' ' + String(d.opp).toLowerCase(), b = ' ' + String(n).toLowerCase(); if (!hit && (a.slice(-b.length) === b || b.slice(-a.length) === a)) hit = [e, d]; }
    return hit;
  }
  // where a result opens: the event's own pages (dmeet.js). A two-team dual: its Dual page. A night of several duals: the night; one dual of it: that dual.
  const mrSub = (e, d) => { if (e.kind === 'dual') return 'dm'; const x = d || (e.dn.length === 1 ? e.dn[0] : null); return x && x.k ? 'dn/' + encodeURIComponent(x.k) : 'dn'; };
  function mrA(e, d, g) { const s = srow(e.d, g); return e.ev ? evA(e.ev, s ? s.name : e.n, s ? skey(s) : '') + ` data-sub="${E(mrSub(e, d))}"` : s ? ` data-tm="rowgo" data-k="${E(skey(s))}"` : sideA('tm/sched/r', g); } // a result with no Flo event: its Schedule row
  // a bout's page (#wl/v/…, the one bout page): a dual bout by its dual and weight, a tournament bout by FloWrestling's bout id (the feed's rows carry it)
  const dbA = (e, d, wt) => (e.ev && d.k && wt != null && wt !== '' ? ` href="#wl/v/${E(e.ev)}~${E(encodeURIComponent(d.k))}~${E(encodeURIComponent(wt))}"` : '');
  const tbH = (t, b) => { const i = b.fid || (String(b.url || '').match(/[?&]boutId=([A-Za-z0-9]+)/) || [])[1], ev = fid(b.url) || fid(t && t.flo); return i && ev ? `wl/v/${ev}~${i}` : ''; };
  const tbA = (t, b) => { const h = tbH(t, b); return h ? ` href="#${E(h)}"` : ''; };
  // FloWrestling's spelling of one of the team's own, shown as the roster has him when the roster is in hand ("daniel conenna", "Isaac O`Toole")
  const fnm = n => { const x = WR().find(w => rkKey(w.name) === rkKey(n)); return x ? x.name : tcase(String(n || '').replace(/`/g, "'")); };
  const rowsIn = d => (Array.isArray(d.rows) ? d.rows.filter(r => Array.isArray(r) && (r[3] === 'W' || r[3] === 'L')) : []); // an event day's bouts with a result
  // Today's duals under way: a dual of today the Mac marks live, once a bout is in or the schedule row's start has passed, and before the row's "over" time.
  // Every team screen's status line asks, so on a day the schedule has an event this brings the results pieces when the screen on show didn't ask for them.
  function liveD() {
    const t = todayET(), out = [];
    if (!SCH().some(s => s.team !== 'Team' && s.date <= t && t <= (s.endDate || s.date))) return out;
    if (VER && VER.m_results) for (const [, p] of MRN) if (p in VER.m_results && !current('m_results', p) && !BUSY[kk('m_results', p)] && !(FAIL[kk('m_results', p)] && Date.now() - FAIL[kk('m_results', p)] < 15000)) piece('m_results', p).then(x => { if (x) redraw(); });
    for (const g of ['boys', 'girls']) for (const e of MRE(g)) if (e.d === t) { const s = srow(e.d, g), tm = s && stime(s), ms = tm ? etMs(s.date, tm) : 0; if (s && s.over && Date.now() >= Date.parse(s.over)) continue;
      for (const d of e.dn) if (d.st === 'live' && (rowsIn(d).length || (ms && Date.now() >= ms))) out.push({ dual: true, e, d, gender: g }); }
    return out;
  }
  const tb = (t, lv) => { let w = 0, l = 0; for (const d of t.davie || []) if (!lv || (d.level || 'V') === lv) for (const b of d.bouts || []) { w += b.wl === 'W'; l += b.wl === 'L'; } return [w, l]; };
  const tscore = t => { const [pl, pts] = String(t.davieScore || '').split(' · '); return [pl || '', pts || '']; };
  function lastEv(g) { // the side's most recent event with a result: a finished tournament or a dual night
    let best = null;
    for (const t of tours()) if (t.gender === g && t.status === 'final') { const end = t.isoEnd || t.iso; if (!best || end > best.end) best = { tour: t, date: t.iso, end }; }
    for (const e of MRE(g)) if (dualsOf(e).length && (!best || e.d > best.end)) best = { ev: e, date: e.d, end: e.d };
    return best;
  }
  const srow = (date, g) => SCH().find(s => s.date <= date && date <= (s.endDate || s.date) && s.team !== 'Team' && ((s.genders || []).includes(g) || (g === 'boys' && (s.genders || []).includes('jv'))));

  // ---- opening an event: its own page when it is in My Events, else the app's Preview (Back returns to where it was tapped)
  const inMine = id => { try { return !!Store.get().events[id]; } catch (e) { return false; } };
  const xA = (...a) => (typeof TEAMX !== 'undefined' && TEAMX.link ? TEAMX.link(...a) : ''), xF = () => (typeof TEAMX !== 'undefined' && TEAMX.foot ? TEAMX.foot() : ''); // TEAMX: a link to Davie's page at an event, the About line; '' without teamx.js
  const evA = (id, title, k) => id ? ` data-tm="ev" data-id="${E(id)}" data-t="${E(title)}"${k ? ` data-k="${E(k)}"` : ''}` : '';
  // a schedule row from Team home: the event; with no Flo listing, or a tri, quad or quint (no screens yet), its Schedule row opened
  function rowA(s) { const ids = ['boys', 'girls'].map(g => listing(s, g)).filter(Boolean), id = ids.find(inMine) || ids[0]; return id && !multi(s.name) ? evA(id, s.name, skey(s)) : ` data-tm="rowgo" data-k="${E(skey(s))}"`; }
  function evGo(id, title, k, sub, rep, from) { // sub: one of the event's pages (a dual's matchup at a weight); rep: in place of this address (an old lineup address); from: where its ‹ and Back return to
    const s = SCH().find(x => skey(x) === k), to = h => (rep ? location.replace('#' + h) : go(h));
    try { sessionStorage.setItem('msl_tmev', String(id)); } catch (e) {} PV.from(id, from || [location.hash.slice(1) || 'home', scY()]); // the event's screens carry ‹ back to here (app.js shell, TEAM.from)
    if (inMine(id)) return to(`e/${id}/${sub || 'auto'}`);
    const mm = model(id), tm = s && stime(s), ms = s && tm ? etMs(s.date, tm) : 0;
    if (!mm.info) mm.info = { id, title: title || 'Event ' + id, start: ms ? new Date(ms).toISOString() : undefined, end: undefined, venue: s ? venue(s) : '', city: s ? town(s.address) : '', state: '', tz: undefined };
    PV.add(id); LOG('previewed event', { event: id, title: mm.info.title, detail: 'from DC Wrestling' }); to(`e/${id}/${sub || 'event'}`);
  }
  function openEv(a) { evGo(a.dataset.id, a.dataset.t, a.dataset.k, a.dataset.sub); }

  // ---- the page: the app's header band, the one team status line, the team bar
  const HOUSE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 11 12 4l8.5 7"/><path d="M5.5 9.5V20h13V9.5"/><path d="M10 20v-5.5h4V20"/></svg>';
  const ICAL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="5" width="16" height="16" rx="2"/><path d="M16 3v4M8 3v4M4 11h16"/></svg>';
  // My Events | Team · Schedule. Roster, Stats and Matchups join the bar when their screens are built: a tab that opens nothing isn't shown.
  // Roster, Stats and Matchups carry the Davie app's own icons (Neil, 2026-12-26)
  const IROS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 2.5h6v3H9z"/><path d="M8.5 10h1M12 10h4M8.5 14h1M12 14h4M8.5 18h1M12 18h4"/></svg>';
  const ISTA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3"/></svg>';
  const IMU = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="3.9" cy="9.3" r="2.3"/><path d="M0.5 19.5v-1a3.4 3.4 0 0 1 6.8 0v1"/><circle cx="20.1" cy="9.3" r="2.3"/><path d="M16.7 19.5v-1a3.4 3.4 0 0 1 6.8 0v1"/><path d="M10.6 12.5l1.4 3.8 1.4-3.8"/></svg>';
  // iPad, Mac and PC: the left rail is My Events · Team · Matchups (Schedule, Roster and Stats are the team screen's panes)
  const bar = a => (big3() ? `<nav class="tabs tmb"><div><a class="tab home" href="#home" aria-label="My Events"><i>${HOUSE}</i>My Events</a><a class="tab dc${a === 'mu' ? '' : ' on'}" href="#tm"><i class="dci"><img class="dctab" src="${IMG}dc${a === 'mu' ? '-off' : ''}.png" alt=""></i>Team</a><a class="tab${a === 'mu' ? ' on' : ''}" href="#tm/mu"><i>${IMU}</i>Matchups</a></div></nav>`
    : `<nav class="tabs tmb"><div><a class="tab home" href="#home" aria-label="My Events"><i>${HOUSE}</i>My Events</a><a class="tab dc${a === 'team' ? ' on' : ''}" href="#tm"><i class="dci"><img class="dctab" src="${IMG}dc${a === 'team' ? '' : '-off'}.png" alt=""></i>Team</a><a class="tab${a === 'sched' ? ' on' : ''}" href="#tm/sched"><i>${ICAL}</i>Schedule</a><a class="tab${a === 'ros' ? ' on' : ''}" href="#tm/roster"><i>${IROS}</i>Roster</a><a class="tab${a === 'stats' ? ' on' : ''}" href="#tm/stats"><i>${ISTA}</i>Stats</a><a class="tab${a === 'mu' ? ' on' : ''}" href="#tm/mu"><i>${IMU}</i>Matchups</a></div></nav>`);
  const homeBar = () => `<nav class="tabs hm2"><div><a class="tab home on" href="#home" aria-label="My Events"><i>${HOUSE}</i>My Events</a><a class="tab dcl" href="#tm" aria-label="${E(C.bar)}"><img class="dctab" src="${IMG}dc.png" alt=""><b class="dcn">${E(C.bar)}</b></a></div></nav>`;
  function status() { // UPCOMING · day, date · time, or LIVE: the same line on every team screen; it opens the event
    const lv = liveT();
    if (lv.length) return `<a${lv[0].dual ? mrA(lv[0].e, null, lv[0].gender) : evA(fid(lv[0].flo), lv[0].name)}><b class="tks" style="color:var(--live,#facc15)!important"><span class="rdot"></span>LIVE</b></a>`; // a dual under way opens its own page
    const n = upcoming().find(s => s.team !== 'Team'); if (!n) return '';
    // one day and its time; a later day of an event under way says that day. When the line is too long for the row it drops the weekday (after()).
    const t = todayET(), d = n.date < t ? t : n.date, tm = d === n.date ? stime(n) : '', end = tm ? ' · ' + E(tm) : '';
    return `<a${rowA(n)} data-sh="· ${md(d)}${end}"><b class="tks">UPCOMING</b><span>· ${dlab(d)}${end}</span></a>`;
  }
  function headT(tag, strip, back) {
    if (!back && ['Schedule', 'Roster', 'Stats', 'Matchups'].includes(tag)) back = 'tm'; // every screen has a ‹ (Neil, 2026-12-29)
    const mn = `<button class="hs hmenu bmn" data-act="menu" aria-label="Menu"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>${(ACC.menu().dot || ALERTS.n) ? '<i class="accd mdot"></i>' : ''}</button>`;
    const sea = typeof all('season') === 'string' ? all('season') : '';
    return `<header class="top evh bnd"><div class="ebd"><a class="hlogo" href="#home" aria-label="MatSideLIVE · My Events"><img src="img/wordmark.png" alt="MatSideLIVE"></a><i class="eslash"></i><div class="ett"><div class="evn one"><span>${E(C.title)}</span></div><div class="evs">${sea ? E(sea) + '  |  ' : ''}${E(C.school)}</div></div></div><div class="evb"><b>${back ? `<a class="hbk" href="#${back === true ? 'back' : back}" aria-label="${back === 'home' ? 'My Events' : back === 'tm' ? 'Team' : 'Back'}">‹</a>` : ''}${E(tag)}</b><span><span class="evt"><span class="tmid">${VER ? status() : ''}</span></span></span>${mn}</div>${strip || ''}</header>`;
  }
  function shellT(tag, active, body, strip, back) {
    if (CAP) { CAP.strip = strip || ''; CAP.body = cssOk ? body : ''; return '\u0002' + E(tag) + '\u0003'; } // a pane on a big screen: its title bar, strip and content, not a whole screen
    return headT(tag, strip, back) + `<main class="body">${cssOk ? body : ''}</main>${bar(active)}`;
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
    return h2('Following', '<a class="go" href="#tm/roster">Roster ›</a>') + '<div class="sl">' + rows.map(([x, f]) => { const m = (x.matches || []).filter(y => y.wl === 'W' || y.wl === 'L').sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0).pop(), st = x.stats || {};
      const col = f.color && typeof WCOLORS !== 'undefined' && WCOLORS.some(c => c[1] === f.color) ? f.color : '';
      return `<a class="ltr${m && m.wl === 'L' ? ' lo' : ''}" href="#tm/w/${E(x.slug)}"><span class="w">${E(x.latest || (x.weights || [])[0] || '')}</span><div><b><em${col ? ` style="color:${E(col)}"` : ''}>★</em>${E(dname(x.name))}${st.w != null ? ` · ${st.w}-${st.l}` : ''}</b>${m ? `<span>${m.wl === 'W' ? 'Won' : 'Lost'} · ${E(m.result || '')} · ${E(dname(m.opp))} · ${md(m.date)}</span>` : ''}</div><i></i></a>`; }).join('') + '</div>';
  }
  const sideA = (h, g) => ` href="#${h}" data-tm="side" data-g="${g}"`;
  function tiles(g) {
    const [w, l] = drec(g), le = lastEv(g), rk = ((RK().wrestlers || {})[g] || []).filter(x => !x.gone && x.rank != null && x.rank <= 10).length;
    let lt = '<a><small>LAST EVENT</small><b>–</b></a>';
    if (le && le.tour) { const [pl] = tscore(le.tour); lt = `<a${xA('tour', le.tour.id) || evA(fid(le.tour.flo), le.tour.name)}><small>LAST EVENT</small><b>${E(pl || '–')}</b>${le.tour.teamCount ? `<span>of ${E(le.tour.teamCount)}</span>` : ''}</a>`; } // TEAMX
    else if (le) { const d = dualsOf(le.ev), [wn, ln] = wlOf(d);
      lt = `<a${mrA(le.ev, null, g)}><small>LAST EVENT</small><b>${d.length === 1 ? `${d[0].wl} ${E(d[0].us)}-${E(d[0].them)}` : `${wn}-${ln}`}</b><span>${d.length === 1 ? E(oname(d[0].opp)) : 'duals'}</span></a>`; }
    return `<div class="slab">${g === 'boys' ? 'Boys' : 'Girls'}</div><div class="stt four"><a${sideA('tm/sched/r', g)}><small>DUALS</small><b>${dtx(g, w, l)}</b></a>${lt}<a${sideA('tm/roster/stats', g)}><small>RANKED</small><b>${rk}</b><span>top 10</span></a><a${sideA('tm/sched', g)}><small>LEFT</small><b>${mine(g).length}</b><span>events</span></a></div>`;
  }
  function lastRows() { // the last event: both rows when boys and girls wrestled on the same schedule row
    const L = ['boys', 'girls'].map(g => [g, lastEv(g)]).filter(x => x[1]); if (!L.length) return '';
    const top = L.reduce((a, b) => (b[1].end > a[1].end ? b : a)), ts = srow(top[1].date, top[0]);
    const show = L.filter(([g, e]) => e === top[1] || (ts && e.date >= ts.date && e.date <= (ts.endDate || ts.date)));
    const same = show.length > 1 && show.every(x => x[1].tour) && new Set(show.map(x => x[1].tour.name)).size === 1; // boys and girls of one tournament: the girls' row says so
    const rows = show.map(([g, e]) => { const s = srow(e.date, g);
      if (e.tour) { const t = e.tour, [pl, pts] = tscore(t), [w, l] = tb(t), n = (t.davie || []).filter(d => d.place).length;
        return `<a class="srow"${xA('tour', t.id) || evA(fid(t.flo), t.name)}>${lg(t.logo)}<div class="tx"><b>${E(t.name + (same && g === 'girls' ? " Women's" : ''))}</b><span>${[pl && `${E(pl)}${t.teamCount ? ' of ' + E(t.teamCount) : ''}`, pts && E(pts), `bouts ${w}-${l}`, `${n} placed`].filter(Boolean).join(' · ')}</span></div><i class="chev">›</i></a>`; } // TEAMX
      const d = dualsOf(e.ev), nm = s ? s.name : e.ev.n, [wn, ln] = wlOf(d);
      return `<a class="srow"${mrA(e.ev, null, g)}>${lg(s && s.logo, oname(d[0].opp))}<div class="tx"><b>${E(nm)}</b><span>${show.length > 1 ? (g === 'boys' ? 'Boys' : 'Girls') + ' · ' : ''}${d.length === 1 ? `${d[0].wl} ${E(d[0].us)}-${E(d[0].them)}` : `${wn}-${ln} duals`}</span></div><i class="chev">›</i></a>`; });
    const e = top[1], lab = e.tour ? dlab(e.tour.iso, e.tour.isoEnd).replace(/^\w+, /, '') : md(e.date);
    return h2('Last event', `<span>${lab}</span>`) + `<div class="sl">${rows.join('')}</div>`;
  }
  const short = r => String(r || '').replace('Major decision', 'MD').replace('Decision', 'Dec').replace('Tech fall', 'TF').replace('Medical forfeit', 'Med. forfeit').replace('Fall · ', 'Fall ').replace(/ · /g, ' ');
  // an event day's row as a result: "Fall 1:58", "TF 15-0 3:32", "MD 12-2", "Dec 6-4", "Forfeit" (the team's score first)
  const RTY = { F: 'Fall', TF: 'TF', MD: 'MD', DEC: 'Dec', FOR: 'Forfeit', FF: 'Forfeit', 'M FOR': 'Med. forfeit', MFF: 'Med. forfeit', DEF: 'Default', INJ: 'Injury default', DQ: 'DQ', NC: 'NC' };
  const rres = r => { const t = String(r[4] || '').toUpperCase(), num = typeof r[6] === 'number' && typeof r[7] === 'number'; return [RTY[t] || t, num && !/^(F|FOR|FF|M FOR|MFF|DEF|INJ|DQ|NC)$/.test(t) ? `${r[6]}-${r[7]}` : '', /^(FOR|FF)$/.test(t) ? '' : r[5]].filter(Boolean).join(' '); };
  function liveDual(x) { // the live card of a dual under way: the Mac's score so far and the bouts in
    const { e, d, gender: g } = x, s = srow(e.d, g), fin = rowsIn(d), bw = Array.isArray(d.bw) ? d.bw : [0, 0], n = fin.length || bw[0] + bw[1], w = fin.length ? fin.filter(r => r[3] === 'W').length : bw[0], tot = Math.max(+d.n || 0, n), sc = v => (typeof v === 'number' ? v : '–');
    return `<div class="slab">${g === 'girls' ? 'Girls' : 'Boys'} · ${E(s ? s.name : e.n)}</div><a class="card evf evd tcd livec"${mrA(e, d, g)}><div class="evdl"><i class="lv"><span class="rdot"></span>LIVE</i><b class="big">${sc(d.us)}-${sc(d.them)}</b><span>${E(C.team)} · ${E(oname(d.opp))} ›</span></div><div class="evdr"><span>Bouts</span><b>${n}${tot > n ? ' of ' + tot : ''}</b><span>Won</span><b>${w}</b><span>Lost</span><b>${n - w}</b></div></a>`;
  }
  function dayRows(res, today) { // the day's dual bouts with a result, from every dual of today (under way first, then the finished ones), each dual's last bout in first
    const sum = r => (Array.isArray(r[10]) ? r[10][0] + r[10][1] : -1), at = r => (typeof r[13] === 'number' ? r[13] : 0);
    for (const g of ['boys', 'girls']) for (const e of MRE(g)) if (e.d === today) for (const d of e.dn.slice().sort((a, b) => (a.st === 'live' ? 0 : 1) - (b.st === 'live' ? 0 : 1)))
      for (const r of rowsIn(d).sort((a, b) => at(b) - at(a) || sum(b) - sum(a) || b[0] - a[0])) res.push([at(r) && dayET(at(r)) === today ? at(r) : 0, { weight: r[0], name: fnm(r[1]) }, { wl: r[3], result: rres(r), opp: tcase(String(r[2] || '').replace(/`/g, "'")) }, g === 'girls' ? 'G' : 'B', {}, null, dbA(e, d, r[0])]);
  }
  function liveBlock(lv) { // an event day: one live card per event, then who you follow, then the day's results from every live event, newest first
    const today = todayET(), res = [];
    const cards = lv.map(t => { if (t.dual) return liveDual(t); const [pl, pts] = tscore(t), [w, l] = tb(t), day = t.isoEnd && t.isoEnd !== t.iso ? Math.round((dt(today) - dt(t.iso)) / 864e5) + 1 : 0, code = {}; for (const x of t.teams || []) code[x[1]] = x[0];
      // the feed stamps a bout when its reader first sees the result. One stamp on four or more bouts of an event is a catch-up read, not when they ended:
      // those rows carry no time and list after the timed ones (Tiger Holiday Classic Women's, Dec 22: all 23 bouts stamped 9:32:02 PM)
      const cnt = {}; for (const d of t.davie || []) for (const b of d.bouts || []) if (b.doneAt) cnt[b.doneAt] = (cnt[b.doneAt] || 0) + 1;
      for (const d of t.davie || []) for (const b of d.bouts || []) if ((b.wl === 'W' || b.wl === 'L') && b.doneAt && dayET(b.doneAt) === today) res.push([cnt[b.doneAt] < 4 ? Date.parse(b.doneAt) : 0, d, b, t.gender === 'girls' ? 'G' : 'B', code, t]); // TEAMX (t: the row opens its bout)
      return `<div class="slab">${t.gender === 'girls' ? 'Girls' : 'Boys'} · ${E(t.name)}${day > 1 ? ' · day ' + day : ''}</div><a class="card evf evd tcd livec"${xA('tour', t.id) || evA(fid(t.flo), t.name)}><div class="evdl"><i class="lv"><span class="rdot"></span>LIVE</i>${pl ? `<b class="big">${E(pl)}${pts ? ' · ' + E(pts.replace(/ pts$/, '')) : ''}</b>` : ''}<span>${t.teamCount ? `of ${E(t.teamCount)} teams ` : ''}›</span></div><div class="evdr"><span>Bouts</span><b>${w}-${l}</b><span>Placed</span><b>${(t.davie || []).filter(d => d.place).length}</b><span>Wrestlers</span><b>${(t.davie || []).length}</b></div></a>`; }).join(''); // TEAMX
    dayRows(res, today); res.sort((a, b) => b[0] - a[0]);
    const rows = res.slice(0, 12).map(([ms, d, b, g, code, t, hr]) => { const f = folFw().find(x => sameName(x.name, d.name)), col = f && f.color && typeof WCOLORS !== 'undefined' && WCOLORS.some(c => c[1] === f.color) ? f.color : ''; // TEAMX (t)
      return `<a class="ltr${b.wl === 'W' ? '' : ' lo'}"${hr != null ? hr : tbA(t, b)}><span class="w">${E(d.weight)}<small>${g}</small></span><div class="ltwt"><b>${f ? `<em${col ? ` style="color:${E(col)}"` : ''}>★</em>` : ''}${E(dname(d.name))}</b>${ms ? `<u>${clock(ms)}</u>` : ''}<span>${b.wl === 'W' ? 'Won' : 'Lost'} · ${E(short(b.result))}${b.opp ? ` · ${E(dname(b.opp))} ${E(String(code[b.oppTeam] || '').toUpperCase())}` : ''}</span></div><i></i></a>`; }).join(''); // TEAMX
    return h2('Live now', `<span>${dlab(today)}</span>`) + cards + following() + (res.length ? h2('Latest results', `<span>${res.length} today</span>`) + `<div class="sl">${rows}</div>` : '');
  }
  function homeBody(mid, bare) {
    const n = [['season'], ['schedule'], ...MRN, ['rankings'], ['tournaments', '_order']]; let ok = want(n);
    if (ok) { const n2 = n.concat(tneeds(newestT())); ok = want(n2); if (ok && folMaybe()) ok = want(n2.concat([['wrestlers']])); }
    if (!ok) return null;
    const rk = RK(), fl = folTeam(), today = todayET(), up = upcoming().filter(s => s.team !== 'Team'), lv = liveT();
    const ident = `<div class="tid"><img src="${IMG}dc.png" alt=""><a class="tx" href="#tm/stats"><b>${E(C.full)}</b><span>${[rk.team && rk.team.class, rk.conference && rk.conference.name].filter(Boolean).map(E).join(' · ')}</span></a><button class="tfs${fl ? ' on' : ''}" data-tm="fol" aria-label="${fl ? 'Following' : 'Follow'} ${E(C.team)}">${fl ? '★' : '☆'}</button></div>`;
    if (lv.length) return ident + (mid || '') + liveBlock(lv) + (bare ? '' : xF()); // TEAMX
    let next = '';
    if (up[0]) { const s = up[0], tm = stime(s), ms = tm ? etMs(s.date, tm) : 0, tw = town(s.address), dr = s.drive && s.drive !== '–' ? s.drive : '', gm = s.address && venue(s) !== 'Site TBD' ? gmap(s) : '', ml = x => (gm ? `<a class="src" href="${E(gm)}" target="_blank" rel="noopener">${x}</a>` : x), map = gm ? ' · ' + ml('Map') : '';
      next = h2('Up next', `<a${rowA(s)}>${E(s.name)}</a>`) + `<div class="card evf evd tcd"${rowA(s)}><div class="evdl">${ms > Date.now() ? `<i>Starts in</i><b class="evcd dd" data-t="${ms}">${cdText(ms)}</b>` : ms ? `<i>Started</i><b class="tcdt">${E(tm)}</b>` : `<i>Starts</i><b class="tcdt">${E(s.label)}</b>`}<span>${ms ? E(s.label) : ''}${ms ? map : map.replace(/^ · /, '')}</span></div><div class="evdr">${tm ? `<span>Wrestling</span><b>${E(tm)}</b>` : ''}${dr ? `<span>Drive</span><b>${ml(E(dr))}</b>` : ''}${tw ? `<span>Where</span><b>${ml(E(tw))}</b>` : ''}</div></div>`; }
    const coming = up.length > 1 ? h2('Coming up', '<a class="go" href="#tm/sched">Schedule ›</a>') + '<div class="sl sea">' + up.slice(1, 4).map(s => crow(s, today, null, { attr: rowA(s) })).join('') + '</div>' : '';
    return ident + (mid || '') + next + h2('Season', '<a class="go" href="#tm/stats">Stats ›</a>') + tiles('boys') + tiles('girls') + lastRows() + coming + following() + (bare ? '' : xF()); // TEAMX
  }
  function homePage() { const b = homeBody(); return shellT('Team', 'team', b == null ? waitB() : b, '', 'home'); } // ‹ TEAM goes to My Events (Neil, 2026-12-29)
  // My Events on iPad, Mac and PC: the team's column (wide.js). Team home's own blocks, and the way into every team screen.
  // Its styles are team.css itself, read once with this version's ?v and held inside the column here (every rule under html.wide .whtm; the 340 px rules follow
  // the column's own width; the black, orange and white only where the person's theme is black), so there is no second file to fall out of step.
  // On an iPad, Mac or PC nothing is cut: where a phone fades a line that is too long, a pane or the team column gives it a second line.
  const noCut = p => `
${p} .srow .tx b,${p} .srow .tx span,${p} .snrv .tx b,${p} .snrv .tx span,${p} .ltr b,${p} .ltr span,${p} .l5 .o b,${p} .l5 .o span,${p} .c4b .o,${p} .str b,${p} .dmx .flc b,${p} .dmx .flc span,${p} .dmx .flx .n,${p} .dmx .flx .k,${p} .dmx .rco b,${p} .dmx .rco span,${p} .dmx .flfx span,${p} .dmx .cpr>span,${p} .dmx .dmh .s b,${p} .dmx .hh span,${p} .jr .jnm b,${p} .trn b,${p} .stf span,${p} .plr span,${p} .wevh b,${p} .wevh span,${p} .et b,${p} .snrd span.so,${p} .tid b,${p} .tid span,${p} .xid .tx b,${p} .xid .tx span,${p} .stt.xt a span,${p} .xwr .tx span,${p} .xbr span{white-space:normal;overflow-wrap:break-word;-webkit-mask-image:none;mask-image:none}
${p} .str b{line-height:16px}`;
  const COLP = 'html.wide .whtm', COLX = `
html.wide .whtm>.tid{margin-top:0}
html.wide .whtm .tnav{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin:8px 0 0}
html.wide .whtm .tnav a{display:flex;flex-direction:column;align-items:center;gap:3px;padding:8px 2px 7px;border:1px solid var(--line);border-radius:12px;background:var(--card);color:var(--mut);font:700 11px Inter,-apple-system,sans-serif;text-decoration:none}
html.wide .whtm .tnav a i{display:block;width:22px;height:22px;color:var(--tm-acc)}html.wide .whtm .tnav a svg{width:22px;height:22px;display:block}
html.wide .whtm .dh2>span:first-child{font:800 11px Inter,-apple-system,sans-serif;letter-spacing:.08em;color:var(--t2)}
html.wide .whtm .tabt{display:block;text-align:center;margin:14px 0 2px;font:700 12.5px Inter,-apple-system,sans-serif;color:var(--tm-acc2);text-decoration:none}` + noCut(COLP);
  const selList = t => { const out = []; let d = 0, cur = ''; for (const c of t) { if (c === '(') d++; if (c === ')') d--; if (c === ',' && !d) { out.push(cur); cur = ''; } else cur += c; } out.push(cur); return out; };
  function scopeCss(t) {
    let out = '', i = 0;
    for (;;) { const j = t.indexOf('{', i); if (j < 0) break; const sel = t.slice(i, j).trim(); let d = 1, k = j + 1; while (d && k < t.length) { if (t[k] === '{') d++; else if (t[k] === '}') d--; k++; }
      const body = t.slice(j + 1, k - 1); i = k;
      if (/^@media\s*\(max-width:340px\)/.test(sel)) out += '@container (max-width:340px){' + scopeCss(body) + '}\n';
      else if (/^@(media|container|supports)/.test(sel)) out += sel + '{' + scopeCss(body) + '}\n';
      else if (sel[0] === '@') out += sel + '{' + body + '}\n';
      else { const l = selList(sel).map(x => x.trim()).filter(x => x && !(x.indexOf('#app') === 0 || x.includes('.tabs') || x.includes('.top.evh') || x.includes('.evh.bnd') || x.indexOf('html.dcw') === 0))
          .map(x => x.replace('html.teamsec[data-theme="bk"]', 'html.teamsec')).map(x => (x === 'html.teamsec' ? COLP + '.tmk' : x.indexOf('html.teamsec ') === 0 ? COLP + '.tmk ' + x.slice(13) : COLP + ' ' + x));
        if (l.length) out += l.join(',') + '{' + body + '}\n'; } }
    return out;
  }
  function colSheet() {
    if (font) font.media = 'all';
    if (colSt || colBusy) return; colBusy = true;
    fetch('team.css' + V).then(r => (r.ok ? r.text() : Promise.reject(new Error('team.css ' + r.status)))).then(t => {
      colSt = document.createElement('style'); colSt.id = 'tmcol'; colSt.textContent = scopeCss(t.replace(/\/\*[\s\S]*?\*\//g, '')) + COLX; document.head.appendChild(colSt); colOk = true; colBusy = false; redraw();
    }).catch(() => { setTimeout(() => { colBusy = false; if (COL) redraw(); }, 5000); });
  }
  function col() {
    if (!on()) return '';
    COL = true; colSheet();
    const nav = `<div class="tnav">${[['tm/sched', ICAL, 'Schedule'], ['tm/roster', IROS, 'Roster'], ['tm/stats', ISTA, 'Stats'], ['tm/mu', IMU, 'Matchups']].map(([h, i, t]) => `<a href="#${h}"><i>${i}</i>${t}</a>`).join('')}</div>`;
    const b = colOk ? homeBody(nav, true) : null;
    return b == null ? waitB() : b + (typeof TEAMX !== 'undefined' ? '<a class="tabt" href="#tm/about">About ›</a>' : '');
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
  // every event with a result, newest first: dual nights from MatSideLIVE's own results (m_results), finished tournaments from their own pieces
  function results(g) {
    const out = [];
    for (const e of MRE(g)) { const d = dualsOf(e); if (!d.length) continue; const s = SCH().find(x => x.date === e.d && (x.genders || []).includes(g));
      out.push({ date: e.d, name: s ? s.name : e.n, sub: (s ? s.label : dlab(e.d)) + (s ? ' · ' + venue(s) : ''), logo: lg(s && s.logo, oname(d[0].opp)), duals: d, mr: e, g }); }
    for (const t of tours()) { if (t.gender !== g || t.status !== 'final') continue; const [pl, pts] = tscore(t), v = tb(t, 'V'), j = tb(t, 'JV');
      out.push({ date: t.iso, tour: t, name: t.name, logo: lg(t.logo), place: pl, pts, v, j, id: fid(t.flo) }); }
    return out.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  }
  const sc = d => `<b${d.wl === 'L' ? ' class="snlo"' : ''}>${d.wl} ${E(d.us)}-${E(d.them)}</b>`;
  const months = (rows, date, draw) => { let m = '', out = ''; for (const r of rows) { const x = MONF[dt(date(r)).getUTCMonth()]; if (x !== m) { out += `<div class="rdate">${x}</div>`; m = x; } out += draw(r); } return out; };
  function rgroup(r) {
    let rs, sub = '';
    if (r.tour) rs = `<b>${E(r.place || '–')}</b><small>${[r.tour.teamCount && `of ${E(r.tour.teamCount)}`, r.pts && E(r.pts)].filter(Boolean).join(' · ')}</small>`;
    else if (r.duals.length === 1 && r.mr.dn.length === 1) rs = sc(r.duals[0]);
    else { const [w, l] = wlOf(r.duals); rs = `<b>${w}-${l}</b><small>duals</small>`;
      sub = r.duals.map(d => `<a class="snrd"${mrA(r.mr, d, r.g)}><i></i>${lg((EI().logos || {})[oname(d.opp)], oname(d.opp))}<span class="so">${E(oname(d.opp))}</span>${sc(d)}</a>`).join(''); }
    const line = r.tour ? dlab(r.tour.iso, r.tour.isoEnd) + (LEV === 'all' && r.j[0] + r.j[1] ? ` · V ${r.v[0]}-${r.v[1]} · JV ${r.j[0]}-${r.j[1]}` : ` · bouts ${r.v[0]}-${r.v[1]}`) : r.sub;
    return `<div class="snrg"><a class="snrv"${r.tour ? xA('tour', r.tour.id) || evA(r.id, r.name) : mrA(r.mr, null, r.g)}>${r.logo}<div class="tx"><b>${E(r.name)}</b><span>${E(line)}</span></div><div class="snrs">${rs}</div></a>${sub}</div>`; // TEAMX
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
      const full = ready(base.concat(MRN, tneeds(tord().map(x => x[0])))), nr = full ? (LEV === 'jv' ? results(SIDE).filter(r => r.tour && r.j[0] + r.j[1]).length : results(SIDE).length) : LEV === 'jv' ? null : past;
      const list = up.length ? '<div class="sl sea">' + months(up, s => s.date, s => { const o = OPEN === skey(s); return crow(s, today, up[0], { open: o, chev: true, attr: ` data-tm="row" data-k="${E(skey(s))}"` }) + (o ? (ok ? fold(s) : '<div class="dfold in"><div class="tml" style="padding:10px 12px 0"><i></i></div></div>') : ''); }) + '</div>' : '';
      return shellT('Schedule', 'sched', sw('c', up.length, nr) + list, strip());
    }
    const n = base.concat(MRN, [['eventInfo']], tneeds(tord().map(x => x[0]))); ok = want(n);
    if (!ready(base.concat(MRN))) return shellT('Schedule', 'sched', sw('r', up.length, LEV === 'jv' ? null : past) + waitB(), strip());
    const all_ = results(SIDE), rows = LEV === 'jv' ? all_.filter(r => r.tour && r.j[0] + r.j[1]) : all_;
    let w = 0, l = 0; for (const r of all_) for (const d of r.duals || []) { w += d.wl === 'W'; l += d.wl === 'L'; }
    const meta = LEV === 'jv' ? '' : `<div class="smeta">Duals <b>${dtx(SIDE, w, l)}</b> · Tournaments <b>${all_.filter(r => r.tour).length}</b></div>`;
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
    if (b.classList.contains('tm3')) return after3(b); // iPad, Mac, PC: each pane goes back to its own place
    if (GOTO) { const el = b.querySelector('.srow.open'); if (el) { b.scrollTop = Math.max(0, el.offsetTop - b.offsetTop - 6); GOTO = ''; PEND = null; } return; }
    if (PEND) { b.scrollTop = PEND.y; if (Math.abs(b.scrollTop - PEND.y) < 2 || ++PEND.n > 6) PEND = null; }
  }

  // ---- the app asks here first (app.js render): a team page for a phone with the switch, null for everyone else and every other screen
  // ======================================================================== Roster, wrestler and opponent pages, Stats, Matchups (stage C, 2026-12-26)
  // Rules behind the numbers are the Davie app's own (its site_template.html, read only): a wrestler's stats and bonus %, the seeding points, the likely
  // lineup of both teams, who is favored at a weight and the projected team score.
  const rkKey = n => { const p = String(n || '').toLowerCase().replace(/[^a-z ]/g, '').trim().split(/\s+/); return p.length ? p[p.length - 1] + '|' + (p[0] || '').slice(0, 3) : ''; };
  const slugOf = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const nkey = n => String(n || '').toLowerCase().replace(/\bsaint\b/g, 'st').replace(/[^a-z]/g, '');
  const isWL = m => m.wl === 'W' || m.wl === 'L', lvOf = m => m.level || 'V';
  const TMAP = { MFF: 'FOR', INJ: 'FOR', DQ: 'FOR', DEF: 'FOR', SV: 'DEC', TB: 'DEC' };
  function mst(M) { const s = { w: 0, l: 0, F: 0, TF: 0, MD: 0, DEC: 0, FOR: 0 }; for (const m of M) { if (m.wl === 'W') { s.w++; const c = TMAP[m.type] || m.type; if (c !== 'w' && c !== 'l' && s[c] != null) s[c]++; } else if (m.wl === 'L') s.l++; } return s; }
  const bonusP = s => (s.w ? Math.round(100 * (s.F + s.TF + s.MD) / s.w) + '%' : '–');
  const lvm = (x, lv, kind) => (x.matches || []).filter(m => isWL(m) && (!lv || lvOf(m) === lv) && (!kind || m.kind === kind));
  const lastM = M => M.reduce((a, b) => (b.date >= a.date ? b : a)); // the latest match: the feed lists a day's matches in the order wrestled
  const rkRows = g => ((RK().wrestlers || {})[g] || []).filter(r => !r.gone);
  const rkOf = x => rkRows(x.gender === 'girls' ? 'girls' : 'boys').find(r => rkKey(r.name) === rkKey(x.name));
  const rkLive = x => { const r = rkOf(x); return r && r.rec !== '0-0' ? r : null; };
  const CLS = () => (RK().team && RK().team.class) || '';
  function grOf(x) { const y = (all('gradYears') || {})[x.name], end = parseInt(String(all('season') || '').slice(0, 4), 10) + 1; if (y && end) return { 0: 'Sr', 1: 'Jr', 2: 'So', 3: 'Fr' }[y - end] || ''; const r = rkOf(x); return (r && r.gr) || ''; }
  const f1 = v => (v == null ? '–' : Number(v).toFixed(1));
  const shortR = m => { const t = TMAP[m.type] || m.type || '', r = String(m.result || ''), s = (r.match(/\d+-\d+/) || [''])[0], tm = (r.match(/\d+:\d\d/) || [''])[0]; return (t + ' ' + (t === 'F' ? tm : s)).trim() || r; };
  const tcase = n => { const s = String(n || ''); return s && (s === s.toUpperCase() || s === s.toLowerCase()) ? s.toLowerCase().replace(/(^|[\s-])([a-z])/g, (m, p, c) => p + c.toUpperCase()) : s; };
  const evNm = n => String(n || '').replace(/^\d{4} | \d{4}$/g, '');
  const seaFrom = () => (parseInt(String(all('season') || '').slice(0, 4), 10) || new Date().getFullYear()) + '-08-01';
  // what every one of these screens needs before its own pieces: the status line's (and, on an event day, the newest tournament pieces so it can say LIVE)
  function needs(extra) { const b = [['season'], ['schedule'], ['tournaments', '_order']].concat(extra); if (!want(b)) return false; const t = todayET(); if (SCH().some(s => s.date <= t && t <= (s.endDate || s.date))) want(b.concat(tneeds(newestT()))); return true; }
  const stripG = () => { const b = (v, l) => `<button class="fc${SIDE === v ? ' on' : ''}" data-tm="g" data-v="${v}"><i>${l}</i></button>`; return `<div class="fchips one fstrip">${b('boys', 'Boys')}${b('girls', 'Girls')}</div>`; };
  const stripV = () => { const b = (k, v, l, cur, na) => `<button class="fc${cur === v ? ' on' : ''}${na ? ' na' : ''}" data-tm="${k}" data-v="${v}"><i>${l}</i></button>`; // Seeding counts varsity matches only
    return `<div class="fchips one fstrip">${b('g', 'boys', 'Boys', SIDE)}${b('g', 'girls', 'Girls', SIDE)}<span class="fsep"></span>${b('lv', 'all', 'All', 'v', true)}${b('noop', 'v', 'VAR', 'v')}${b('lv', 'jv', 'JV', 'v', true)}</div>`; };
  const card = rows => `<div class="dlc">${rows}</div>`;

  // ---- following a wrestler here is MatSideLIVE's app-wide follow (the same list as every event screen): ☆ follows, ★ asks once, then unfollows
  let ASK = '';
  const pidOf = x => (String(x.profile || '').match(/\/people\/([A-Za-z0-9]+)-/) || [])[1] || '';
  const fwIs = x => { const p = pidOf(x); return f => (!!p && [f.pid, ...(f.pids || [])].includes(p)) || sameName(f.name, x.name); };
  const fwOf = x => folFw().find(fwIs(x));
  const fcol = f => (f && f.color && typeof WCOLORS !== 'undefined' && WCOLORS.some(c => c[1] === f.color) ? f.color : '');
  function star(x, cls) { const f = fwOf(x), c = fcol(f), ask = !!f && ASK === x.slug;
    return `<button class="${cls || 'fst'}${f ? ' on' : ''}${ask ? ' ask' : ''}" data-tm="star" data-s="${E(x.slug)}" aria-label="${f ? 'Unfollow' : 'Follow'} ${E(dname(x.name))}"${c && !ask ? ` style="color:${E(c)}"` : ''}>${ask ? 'Unfollow?' : f ? '★' : '☆'}</button>`; }
  const folSt = x => { const f = fwOf(x), c = fcol(f); return f ? [' fol', c ? ` style="color:${E(c)}"` : ''] : ['', '']; };
  function starTap(slug) { const x = WR().find(w => w.slug === slug); if (!x) return; const st = Store.get(), is = fwIs(x); st.fw = st.fw || [];
    if (st.fw.some(is)) { if (ASK !== slug) { ASK = slug; return; } st.fw = st.fw.filter(g => !is(g)); Store.set(st); LOG('unfollowed wrestler', { detail: `${x.name} (DC Wrestling)` }); }
    else { const p = pidOf(x); st.fw.push({ key: key(x.name, C.team), name: x.name, team: C.team, ...(p ? { pid: p } : {}) }); Store.set(st); LOG('followed wrestler', { detail: `${x.name} (DC Wrestling)` }); }
    ASK = ''; }

  // ---- Roster (#tm/roster By weight, #tm/roster/stats, #tm/roster/seed)
  let RSORT = 'f';
  const rseg = v => '<div class="rseg">' + [['', 'By weight'], ['stats', 'Stats'], ['seed', 'Seeding']].map(([k, t]) => `<a${k === v ? ' class="on"' : ''} data-tm="rv" data-v="${k}"><i>${t}</i></a>`).join('') + '</div>';
  function rosterWt(L) { // the Davie app's Roster row (its roster() and rosterRow(), read only): one row per wrestler, at his latest weight. All: listed once, under the level of his
    // latest match, tagged V, JV or V/JV, with his whole-season record. VAR or JV on the strip: the wrestlers with a match at that level, with that level's record.
    const lv = LEV === 'v' ? 'V' : LEV === 'jv' ? 'JV' : '', cls = CLS(), T = [];
    for (const x of L) { const A = lvm(x), M = lv ? A.filter(m => lvOf(m) === lv) : A; if (lv && !M.length && !(!A.length && x.level === lv)) continue;
      const last = M.length ? M[M.length - 1] : null, both = M.some(m => lvOf(m) === 'V') && M.some(m => lvOf(m) === 'JV');
      T.push({ x, wt: last ? last.weight : x.latest || (x.weights || []).slice(-1)[0] || '', tag: both ? 'V/JV' : M.length ? lvOf(M[0]) : lv || x.level || 'V', col: lv || (last ? lvOf(last) : x.level || 'V'), s: mst(M), r: rkLive(x) }); }
    T.sort((a, b) => (+a.wt || 0) - (+b.wt || 0) || String(a.x.name).localeCompare(String(b.x.name)));
    const row = t => { const [fc, fs] = folSt(t.x), g = grOf(t.x), bits = [t.s.w + t.s.l ? `${t.s.w}-${t.s.l}` : '', t.r ? `<b>#${E(t.r.rank)}${cls ? ' ' + E(cls) : ''}</b>` : ''].filter(Boolean).join(' · ');
      return `<div class="trr${fc}${ASK === t.x.slug ? ' ask' : ''}"><a href="#tm/w/${E(t.x.slug)}"><span class="twb${t.tag === 'V/JV' ? ' vj' : ''}"><b>${E(t.wt)}</b><i>${t.tag}</i></span><span class="tav"></span><span class="trt"><span class="trn"><b${fs}>${E(dname(t.x.name))}</b>${g ? `<small>${E(g)}</small>` : ''}</span>${bits ? `<span class="trk">${bits}</span>` : ''}</span></a>${star(t.x)}</div>`; };
    return [['V', 'Varsity'], ['JV', 'JV']].map(([k, nm]) => { const R = T.filter(t => t.col === k); return R.length ? h2(`${nm} · ${R.length}`) + `<div class="trl">${R.map(row).join('')}</div>` : ''; }).join('');
  }
  function rosterStats(L) { // RankWrestlers ranks at the top; the table sorts by the column tapped
    const lv = LEV === 'v' ? 'V' : LEV === 'jv' ? 'JV' : '', rw = rkRows(SIDE).filter(r => r.rec !== '0-0'), cls = CLS();
    const cards = [['#1', rw.filter(r => r.rank === 1).length], ['TOP 5', rw.filter(r => r.rank <= 5).length], ['TOP 10', rw.filter(r => r.rank <= 10).length], ['RANKED', rw.length]].map(([a, b]) => `<a data-tm="sort" data-v="rk"><small>${a}</small><b>${b}</b></a>`).join('');
    const T = []; for (const x of L) { const M = lvm(x, lv); if (lv && !M.length) continue; const s = mst(M), r = rkLive(x); T.push({ x, wt: lv && M.length ? lastM(M).weight : x.latest, w: s.w, l: s.l, f: s.F, bon: s.w ? Math.round(100 * (s.F + s.TF + s.MD) / s.w) : null, r }); }
    const nn = (a, b, d) => (a == null) - (b == null) || (a == null ? 0 : d * (a - b)), by = { f: (a, b) => b.f - a.f || b.w - a.w || a.wt - b.wt, w: (a, b) => b.w - a.w || a.l - b.l || a.wt - b.wt, b: (a, b) => nn(a.bon, b.bon, -1) || b.w - a.w, wt: (a, b) => a.wt - b.wt || b.w - a.w,
      rk: (a, b) => nn(a.r && a.r.rank, b.r && b.r.rank, 1) || a.wt - b.wt, sc: (a, b) => nn(a.r && a.r.score, b.r && b.r.score, -1) || a.wt - b.wt, n: (a, b) => (dname(a.x.name) < dname(b.x.name) ? -1 : 1) };
    T.sort(by[RSORT] || by.f);
    const so = k => (RSORT === k ? ' class="so"' : ''), hd = (k, t) => `<span${so(k)} data-tm="sort" data-v="${k}">${t}${RSORT === k ? ' ▾' : ''}</span>`;
    const tr = T.map(t => { const [fc, fs] = folSt(t.x); return `<a class="str${fc}" href="#tm/w/${E(t.x.slug)}"><span class="wtc${RSORT === 'wt' ? ' so' : ''}">${E(t.wt)}</span><b${fs}>${E(dname(t.x.name))}</b><span${so('w')}>${t.w}-${t.l}</span><span${so('f')}>${t.f}</span><span${so('b')}>${t.bon == null ? '–' : t.bon + '%'}</span><span class="rk${RSORT === 'rk' ? ' so' : ''}">${t.r ? '#' + E(t.r.rank) : '–'}</span><span${so('sc')}>${t.r ? f1(t.r.score) : '–'}</span></a>`; }).join('');
    return h2(`${E(cls)} rank at weight`) + `<div class="stt four">${cards}</div><div class="sth">${hd('wt', 'WT')}${hd('n', 'NAME')}${hd('w', 'W–L')}${hd('f', 'FALLS')}${hd('b', 'BONUS')}${hd('rk', E(cls) || 'RANK')}${hd('sc', 'SCORE')}</div>` + (tr ? `<div class="stl">${tr}</div>` : '');
  }
  function rosterSeed(L) { // seeding points: 100 × varsity wins ÷ varsity matches (at least 15 counted; girls 7), plus last season's state points
    const MIN = SIDE === 'girls' ? 7 : 15, ST = (SIDE === 'boys' && RK().state2026 && RK().state2026.places) || {}, S = [];
    for (const x of L) { const M = lvm(x, 'V'); if (!M.length) continue; const w = M.filter(m => m.wl === 'W').length, st = ST[String(x.name).split(/\s+/).pop().toLowerCase().replace(/[^a-z]/g, '')], p = 100 * w / Math.max(M.length, MIN);
      S.push({ x, wt: lastM(M).weight, w, m: M.length, p, st, tot: p + (st ? st[0] : 0) }); }
    S.sort((a, b) => b.tot - a.tot);
    const nm = s => { const [fc, fs] = folSt(s.x); return [fc, `<b${fs}>${E(dname(s.x.name))}</b>`]; };
    const fin = S.filter(s => s.st).map(s => `<a class="stf" href="#tm/w/${E(s.x.slug)}">${nm(s)[1]}<span>${E(String(s.st[1]).split(': ').pop().replace(/, /g, ' · '))}</span><i>+${E(s.st[0])}</i></a>`).join('');
    const sr = S.map(s => `<a class="str sd${nm(s)[0]}" href="#tm/w/${E(s.x.slug)}"><span class="wtc">${E(s.wt)}</span>${nm(s)[1]}<span>${s.w}</span><span>${s.m}</span><span>${s.p.toFixed(1)}</span><span>${s.st ? '+' + E(s.st[0]) : '–'}</span><span class="so">${s.tot.toFixed(1)}</span></a>`).join('');
    const yr = (String((RK().state2026 || {}).url || '').match(/\/(20\d\d)-/) || [])[1] || '';
    return (fin ? h2(`${yr} state finish`.trim()) + `<div class="stl">${fin}</div>` : '') + h2('Seeding points') + '<div class="sth sd"><span>WT</span><span>NAME</span><span>WINS</span><span>MAT</span><span>WIN PTS</span><span>STATE</span><span class="so">TOTAL ▾</span></div>' + (sr ? `<div class="stl">${sr}</div>` : '');
  }
  function rosterPage(view) {
    view = view === 'stats' || view === 'seed' ? view : ''; if (SIDE === 'girls' && LEV === 'jv') LEV = 'all';
    const st = view === 'seed' ? stripV() : strip();
    if (!needs([['wrestlers'], ['rankings'], ['gradYears']])) return shellT('Roster', 'ros', rseg(view) + waitB(), st);
    const L = WR().filter(x => x.gender === SIDE);
    return shellT('Roster', 'ros', rseg(view) + (view === 'stats' ? rosterStats(L) : view === 'seed' ? rosterSeed(L) : rosterWt(L)), st);
  }

  // ---- a Davie wrestler's season (#tm/w/<slug>)
  const EVO = {};
  // a bout's own page: a dual bout by the day's dual against that school and its weight (m_results), a tournament bout by FloWrestling's bout id (the row's own link)
  function boutA(x, m) {
    if (m.kind === 'duals') { const h = mrDual(m.date, x.gender, m.oppTeam) || (q => (q.length === 1 && q[0].dn.length === 1 ? [q[0], q[0].dn[0]] : null))(MRE(x.gender).filter(e => e.d === m.date)); return h ? dbA(h[0], h[1], m.weight) : ''; }
    return tbA(null, m) || xA('tour', m.ev);
  }
  const oppA = (name, team) => (name && team ? ` href="#tm/o/${E(slugOf(team))}--${E(slugOf(name))}"` : '');
  function wrestlerPage(slug) {
    const wb = [['wrestlers'], ['rankings'], ['gradYears'], ...MRN]; if (!needs(wb)) return shellT('Wrestler', 'ros', waitB(), '', true);
    const x = WR().find(w => w.slug === slug); if (!x) return shellT('Wrestler', 'ros', '<div class="tmno">Not on the roster</div>', '', true);
    const am = lvm(x), s = mst(am), r = rkLive(x), rr = rkOf(x), cls = CLS(), wts = [...new Set(am.map(m => m.weight))].sort((a, b) => a - b).join('/') || x.latest;
    const sub = [C.team, grOf(x), wts, r ? `#${r.rank} ${cls}` : ''].filter(Boolean).map(E).join(' · ');
    const links = [x.profile && /^https:\/\//.test(x.profile) ? `<a class="src slk" href="${E(x.profile)}" target="_blank" rel="noopener">FloWrestling ›</a>` : '', rr && rr.id ? `<a class="src slk" href="https://www.rankwrestlers.com/wrestler/${E(rr.id)}" target="_blank" rel="noopener">RankWrestlers ›</a>` : ''].filter(Boolean).join('');
    const tl = [['RECORD', `${s.w}-${s.l}`], ['FALLS', s.F], ['TECH', s.TF], ['MAJOR', s.MD], ['DEC', s.DEC], ['FORFEIT', s.FOR], ['BONUS', bonusP(s)]].map(([a, b]) => `<a><small>${a}</small><b>${b}</b></a>`).join('');
    const d = mst(lvm(x, '', 'duals')), t = mst(lvm(x, '', 'tournament'));
    const keys = [...new Set(am.map(m => m.weight + '|' + lvOf(m)))].map(k => k.split('|')).sort((a, b) => a[0] - b[0] || (a[1] < b[1] ? 1 : -1));
    const byw = keys.map(([w, lv]) => { const c = mst(am.filter(m => String(m.weight) === w && lvOf(m) === lv)); return `<div class="wlr"><span class="wtc">${E(w)}</span><span><em class="tg">${E(lv)}</em></span><span class="k">${c.w}-${c.l}</span><span>${c.F}</span><span>${c.TF}</span><span>${c.MD}</span><span>${c.DEC}</span><span>${c.FOR}</span></div>`; }).join('');
    const evd = {}, evs = {}; for (const m of am) { evd[m.ev] = m.date; (evs[m.ev] = evs[m.ev] || []).push(m); }
    const PL = {}; for (const p of x.places || []) if (p.place) PL[p.ev] = p;
    const plc = Object.values(PL).filter(p => evd[p.ev]).sort((a, b) => (evd[a.ev] < evd[b.ev] ? 1 : -1)).map(p => { const xa = xA('tour', p.ev), tg = xa ? 'a' : 'div'; return `<${tg} class="plr"${xa}><b>${E(p.place)}</b><span>${E(p.evName)}</span><i>${md(evd[p.ev])}</i></${tg}>`; }).join('');
    const evh = Object.entries(evs).sort((a, b) => (a[1][0].date < b[1][0].date ? 1 : a[1][0].date > b[1][0].date ? -1 : 0)).map(([k, ms], i) => { const c = mst(ms), ok = slug + '|' + k, open = ok in EVO ? EVO[ok] : i === 0, me = open && ms[0].kind === 'duals' ? MRE(x.gender).find(q => q.d === ms[0].date) : null, xe = !open ? '' : ms[0].kind === 'duals' ? (me ? mrA(me, null, x.gender) : '') : xA('tour', k);
      return `<div class="wev${open ? ' open' : ''}"><a class="wevh" data-tm="evo" data-k="${E(ok)}" data-o="${open ? 1 : 0}"><i></i><b>${E(ms[0].evName)}</b><span>${md(ms[0].date)} · ${c.w}-${c.l}${PL[k] ? ' · ' + E(PL[k].place) : ''}</span></a>`
        + (open ? ms.map(m => `<div class="c4b${m.wl === 'L' ? ' lo' : ''}"><span class="wl">${m.wl}</span><a class="o"${oppA(m.opp, m.oppTeam)}><b>${E(dname(tcase(m.opp)) || 'Forfeit')}</b>${m.oppTeam ? ' · ' + E(m.oppTeam) : ''}</a><a class="rs"${boutA(x, m)}>${E(shortR(m))}</a><em class="tg">${E(lvOf(m))}</em></div>`).join('') + (xe ? `<a class="c4x src slk"${xe}>Event ›</a>` : '') : '') + '</div>'; }).join('');
    const body = `<div class="tid"><img src="${IMG}dc.png" alt=""><div class="tx"><b>${E(dname(x.name))}</b><span>${sub}</span></div>${star(x, 'tfs')}</div>${links ? `<div class="chips">${links}</div>` : ''}`
      + h2(E(all('season') || 'Season'), `<span>${am.length} matches</span>`) + `<div class="stt seven">${tl}</div><div class="dsp2"><div><small>DUALS</small><b>${d.w}-${d.l}</b></div><div><small>TOURNAMENTS</small><b>${t.w}-${t.l}</b></div></div>`
      + (byw ? h2('By weight and level') + '<div class="wlh"><span>WT</span><span>LEVEL</span><span>W–L</span><span>F</span><span>TF</span><span>MD</span><span>DEC</span><span>FOR</span></div>' + `<div class="stl">${byw}</div>` : '')
      + (plc ? h2('Placings') + `<div class="stl">${plc}</div>` : '') + (evh ? h2('Events') + `<div class="stl evl">${evh}</div>` : '');
    return shellT('Wrestler', 'ros', body, '', true);
  }

  // ---- an opponent (#tm/o/<team>--<name>): his bouts the feed holds (oppBouts: one bucket of 16 by the key's crc32, as the feed splits it; oppRecent: his team's dual nights)
  const CRCT = (() => { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = s => { let c = 0xFFFFFFFF; for (const b of new TextEncoder().encode(s)) c = CRCT[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  const obPiece = k => 'b' + String(crc32(k) % 16).padStart(2, '0');
  const obKey = (name, team) => (Array.isArray(D.oppBouts?._order) ? D.oppBouts._order : []).find(q => { const a = String(q).split('|'); return rkKey(a[0]) === rkKey(name) && (!team || nkey(a[1] || '').slice(0, 5) === nkey(team).slice(0, 5)); }) || '';
  const obNeed = list => { const out = []; for (const [n, t] of list) { const k = obKey(n, t); if (k && !out.some(x => x[1] === obPiece(k))) out.push(['oppBouts', obPiece(k)]); } return out; };
  // where a bout falls in one wrestler's day at an event: championship rounds, then consolation rounds, then the placement match (Neil, 2026-12-28: "sort matches by the order they were in")
  const rndKey = r => { const s = String(r || '').toLowerCase(), n = +((s.match(/(\d+)(?!.*\d)/) || [0, 0])[1]), of = s.match(/round of (\d+)/);
    if (/(\d+(st|nd|rd|th)\s*place|\bfinals?\b)/.test(s) && !/semi|quarter|round|rnd/.test(s)) return 300 + (/1st|\bfinals?\b/.test(s) ? 9 : 0);
    const base = /cons|wrestle.?back/.test(s) ? 200 : 100;
    return base + (/semi/.test(s) ? 80 : /quarter/.test(s) ? 70 : of ? 60 - 5 * Math.log2(Math.max(2, +of[1])) : Math.min(n, 50)); };
  function oppEvents(name, team) {
    const out = [], k = obKey(name, team), OB = (k && D.oppBouts[obPiece(k)] && D.oppBouts[obPiece(k)][k]) || {}, tmOf = r => (String(r || '').match(/\d+:\d\d/) || [''])[0];
    for (const e in OB) { const L = OB[e] || []; if (L.length) out.push({ name: L[0].evName || e, date: L[0].date || '', rows: L.map(b => ({ won: !!b.win, opp: b.opp || '', team: b.oppTeam || '', type: b.type || '', sc: b.me || b.them ? `${b.me}-${b.them}` : '', tm: tmOf(b.res), rnd: b.rnd || '', wt: +b.wt || '' })) }); }
    const OR = all('oppRecent') || {}, tk = Object.keys(OR).find(t => team && nkey(t).slice(0, 5) === nkey(team).slice(0, 5));
    for (const e of (tk && OR[tk].events) || []) { const rows = [];
      for (const d of e.duals || []) for (const b of d.bouts || []) if (rkKey(b.name) === rkKey(name) && b.opp) rows.push({ won: !!b.win, opp: b.opp, team: b.oppTeam || d.opp || '', type: b.type || '', sc: /^\d+-\d+$/.test(b.res || '') && b.type !== 'F' ? b.res : '', tm: tmOf(b.res), rnd: d.round ? d.round + (d.opp ? ' · vs ' + d.opp : '') : 'vs ' + (d.opp || ''), wt: +b.wt || '' });
      if (!rows.length) continue; const i = out.findIndex(x => x.date === e.date); if (i < 0) out.push({ name: e.name, date: e.date || '', rows }); else if (out[i].rows.length < rows.length) out[i] = { name: out[i].name, date: out[i].date, rows }; }
    for (const e of out) e.rows = e.rows.map((r, i) => [rndKey(r.rnd), i, r]).sort((x, y) => x[0] - y[0] || x[1] - y[1]).map(x => x[2]); // one wrestler's day in the order wrestled
    return out.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  }
  const oppBoutsOf = (name, team) => oppEvents(name, team).flatMap(e => e.rows.slice().reverse().map(b => ({ ...b, d: e.date, ev: e.name })));
  const ores = b => { const t = TMAP[b.type] || b.type || ''; return (t + ' ' + (t === 'F' ? b.tm : b.sc)).trim(); };
  const flip = s => String(s).replace(/(\d+)-(\d+)/, '$2-$1');
  const oppGr = (name, team) => { const G = all('oppGrades') || {}, k = Object.keys(G).find(t => nkey(t) === nkey(team)) || Object.keys(G).find(t => nkey(t).slice(0, 5) === nkey(team).slice(0, 5)); return (k && G[k][rkKey(name)]) || ''; };
  // his full profile from the wrestler index: the Mac's answer to "e:~~<name>~<team>" (the same full name on the same team, never a guess); asked once a visit.
  // undefined while asking, 0 not in the index, null no answer
  const IXO = {}, ixSpecO = (name, team) => ['e:', '', name, team].join('~').slice(0, 80);
  function ixOpp(name, team) { const s = ixSpecO(name, team);
    if (!(s in IXO)) { IXO[s] = undefined; if (typeof wlAsk !== 'function') IXO[s] = null; else wlAsk({ id: s }).then(r => { IXO[s] = r ? (r.w || 0) : null; if (r && r.w && typeof WL !== 'undefined') WL.pg[r.w.k] = r.w; if (IN) redraw(); }); }
    return IXO[s]; }
  // a name on an opponent's page: a Davie wrestler opens his season page, anyone else his profile
  const whoA = (n, tm) => { if (!n) return ''; const x = nkey(tm).slice(0, 5) === nkey(C.team).slice(0, 5) && WR().find(w => rkKey(w.name) === rkKey(n)); return x ? ` href="#tm/w/${E(x.slug)}"` : tm ? ` href="#wl/${encodeURIComponent(ixSpecO(tcase(n), tm))}"` : ''; };
  function oppPage(id) {
    const [ts, ns] = String(id).split('--'), base = [['wrestlers'], ['rankings'], ['eventInfo'], ['oppGrades'], ['oppBouts', '_order']];
    if (!needs(base)) return shellT('Wrestler', 'mu', waitB(), '', true);
    // who he is: a RankWrestlers roster the feed holds, else the name and team as Davie's own results have them
    let name = '', team = '', r = null, o = null;
    for (const q of Object.values(RK().opponents || {})) if (q && slugOf(q.name) === ts) { const x = (q.boys || []).find(z => slugOf(z.name) === ns); if (x) { o = q; r = x; name = x.name; team = q.name; } }
    const vd = []; for (const x of WR()) for (const m of lvm(x)) if (m.opp && slugOf(m.opp) === ns && slugOf(m.oppTeam) === ts) { vd.push([x, m]); if (!name) { name = tcase(m.opp); team = m.oppTeam; } }
    if (!name) { const k = (Array.isArray(D.oppBouts?._order) ? D.oppBouts._order : []).find(q => { const a = String(q).split('|'); return slugOf(a[0]) === ns && slugOf(a[1]) === ts; }); if (k) [name, team] = k.split('|'); }
    if (!name) return shellT('Wrestler', 'mu', '<div class="tmno">No results on file</div>', '', true);
    const ok = needs(base.concat([['oppRecent']], obNeed([[name, team]]))); // his bouts arrive after the page is up
    const SB = ok ? oppBoutsOf(name, team).filter(b => b.d >= seaFrom()) : [], lost = {}; for (const b of SB) if (!b.won) { const t = TMAP[b.type] || b.type; lost[t] = (lost[t] || 0) + 1; }
    const gr = (r && r.gr) || oppGr(name, team), cls = (o && o.cls) || '', ranked = r && r.rec !== '0-0';
    const sub = [oname(team), gr, r && r.wt, ranked ? `#${r.rank} ${cls}` : ''].filter(Boolean).map(E).join(' · ');
    const links = r && r.id ? `<a class="src slk" href="https://www.rankwrestlers.com/wrestler/${E(r.id)}" target="_blank" rel="noopener">RankWrestlers ›</a>` : '';
    const row = (won, a, b, res, date, hr) => `<${hr ? 'a' + hr : 'div'} class="l5${won ? '' : ' lo'}"><span class="wl">${won ? 'W' : 'L'}</span><span class="o"><b>${a}</b><span>${b}</span></span><span class="sc">${E(res)}<small>${date}</small></span></${hr ? 'a' : 'div'}>`;
    const l5 = SB.slice(0, 5).map(b => row(b.won, E(dname(tcase(b.opp)) || 'Forfeit'), [b.team, evNm(b.ev)].filter(Boolean).map(E).join(' · '), ores(b), md(b.d), whoA(b.opp, b.team))).join('');
    const pf = ixOpp(name, team); // his full profile, under the scouting sections
    const nl = SB.filter(b => !b.won).length, rl = r ? +String(r.rec || '').split('-')[1] || 0 : 0, lt = [['FALL', 'F'], ['TECH', 'TF'], ['MAJOR', 'MD'], ['DEC', 'DEC']].map(([a, k]) => `<a><small>${a}</small><b>${lost[k] || 0}</b></a>`).join('');
    const rwt = r ? [['WIN %', f1(r.win)], ['ADJ WIN %', f1(r.adj)], ['BEST 3', f1(r.top3)], ['H2H', r.h2h ? (r.h2h > 0 ? '+' : '') + f1(r.h2h) : '0.0'], ['SCORE', f1(r.score)], ['RANK', ranked ? `#${r.rank} ${cls}` : '–']].map(([a, b]) => `<a><small>${a}</small><b>${E(b)}</b></a>`).join('') : '';
    vd.reverse().sort((a, b) => (a[1].date < b[1].date ? 1 : a[1].date > b[1].date ? -1 : 0)); const vw = vd.filter(v => v[1].wl === 'L').length;
    const vdh = vd.map(([x, m]) => `<a class="l5${m.wl === 'L' ? '' : ' lo'}" href="#tm/w/${E(x.slug)}"><span class="wl">${m.wl === 'L' ? 'W' : 'L'}</span><span class="o"><b>${E(dname(x.name))} · ${E(m.weight)}</b><span>${[m.evName, m.round].filter(Boolean).map(E).join(' · ')}</span></span><span class="sc">${E(flip(shortR(m)))}<small>${md(m.date)}</small></span></a>`).join('');
    const body = `<div class="tid">${lg((EI().logos || {})[team], oname(team))}<div class="tx"><b>${E(dname(name))}</b><span>${sub}</span></div></div>${links && !pf ? `<div class="chips">${links}</div>` : ''}`
      + (l5 ? h2('Last 5') + `<div class="stl">${l5}</div>` : ok ? '' : '<div class="tml" style="margin-top:12px"><i></i></div>')
      + (SB.length ? h2('Lost by', `<span>${rl > nl ? `${nl} of ${rl} losses` : `${nl} ${nl === 1 ? 'loss' : 'losses'}`}</span>`) + `<div class="stt four">${lt}</div>` : '')
      + (rwt ? h2('RankWrestlers', `<span>${E(String(r.rec))}${o && o.readAt ? ' · ' + md(String(o.readAt).slice(0, 10)) : ''}</span>`) + `<div class="stt three">${rwt}</div>` : '')
      + (vdh ? h2(`vs ${E(C.team)}`, `<span>${vw}-${vd.length - vw}</span>`) + `<div class="stl">${vdh}</div>` : '')
      + (pf && typeof ixBody === 'function' ? h2('Profile') + ixBody(pf, pf.k) : '');
    return shellT('Wrestler', 'mu', body, '', true);
  }

  // ---- Stats (#tm/stats): the season's numbers and the rankings
  const canon = n => { const c = Object.keys(EI().logos || {}).filter(k => String(n).includes(k)); return c.length ? c.reduce((a, b) => (b.length > a.length ? b : a)) : n; }; // the feed's own name for a school Flo spells out
  const shortT = n => (EI().short || {})[n] || n;
  const lineupsOf = s => (((EI().events || {})[skey(s)] || {}).lineups || []);
  function statsPage() {
    const g = SIDE, gl = g === 'girls';
    if (!needs([...MRN, ['rankings'], ['wrestlers'], ['eventInfo'], ['m_lineups', '_order']])) return shellT('Stats', 'stats', waitB(), stripG());
    const T = RK().team || {}, LS = T.lastSeason, LY = T.lastYr || {}, CF = RK().conference, CH = T.duals2026 || {}, today = todayET();
    let dw = 0, dl = 0, cw = 0, cl = 0; const conf = CF ? CF.teams.map(t => t[0]) : [];
    for (const e of MRE(g)) for (const d of dualsOf(e)) { dw += d.wl === 'W'; dl += d.wl === 'L'; if (conf.includes(canon(d.opp))) { cw += d.wl === 'W'; cl += d.wl === 'L'; } }
    const s = mst(WR().filter(x => x.gender === g).flatMap(x => lvm(x))), bn = s.F + s.TF + s.MD;
    const t1 = `<div class="stt four"><a${sideA('tm/sched/r', g)}><small>DUALS</small><b>${dtx(g, dw, dl)}</b></a><a href="#tm/roster/stats"><small>MATCHES</small><b>${s.w}-${s.l}</b>${s.w + s.l ? `<span>${(100 * s.w / (s.w + s.l)).toFixed(1)}% wins</span>` : ''}</a><a href="#tm/roster/stats"><small>FALLS</small><b>${s.F}</b></a><a href="#tm/roster/stats"><small>BONUS</small><b>${bn}</b><span>of ${s.w} wins</span></a></div>`;
    const dly = String(LY[C.team] || '').split(' '), rk10 = rkRows(g).filter(r => r.rank != null && r.rank <= 10).length;
    const t2 = [`<a><small>CLASS</small><b>${E(T.class || '–')}</b></a>`, `<a href="#tm/roster/stats"><small>RANKED</small><b>${rk10}</b><span>top 10</span></a>`, !gl && dly[0] ? `<a><small>LAST YEAR</small><b>${E(dly[0])}</b><span>${E(dly[1] || '')}${CH.champions && CH.champions[C.team] ? ' · champs' : ''}</span></a>` : ''].filter(Boolean);
    const left = {}; for (const x of upcoming()) if ((x.genders || []).includes(g)) for (const n of lineupsOf(x)) { const c = canon(n); if (!(c in left)) left[c] = [x, lineupsOf(x).indexOf(n)]; }
    const lyn = n => { const m = /^#(\d+)/.exec(LY[n] || ''); return m ? +m[1] : null; };
    const hd3 = `<div class="hd"><span>Team</span><span class="c">Date</span>${gl ? '' : '<span class="c">Last yr</span>'}</div>`;
    const orow = (n, us) => { const l = left[n], r = lyn(n), la = l ? luA(l[0], l[1], g) : '', tag = la ? 'a' : 'div'; return `<${tag} class="${us ? 'us' : ''}"${la}><b>${E(n)}</b><span class="c">${l ? md(l[0].date) : '–'}</span>${gl ? '' : `<span class="c${r && r <= 20 ? ' t20' : ' no'}">${E(LY[n] || '–')}</span>`}</${tag}>`; };
    let out = t1 + `<div class="stt n${t2.length}">${t2.join('')}</div>`;
    if (!gl) { const sd = SCH().find(x => /^State Duals/.test(x.name) && (x.endDate || x.date) >= today), mo = (/\bin (January|February|March|November|December)\b/.exec(T.currentNote || '') || [])[1];
      out += h2(`${E(all('season') || '')} state dual rank`) + card(T.current ? drow('Rank', `<b>#${E(T.current.rank)}</b> ${E(T.class || '')}${T.current.asOf ? ' · ' + E(T.current.asOf) : ''}${T.current.record ? ' · ' + E(T.current.record) : ''}`) : drow('Posts', [mo, sd ? `seeds State Duals, ${md(sd.date)}` : ''].filter(Boolean).map(E).join(' · ') || 'Not posted'));
      if (LS && Array.isArray(LS.top)) out += h2('Last season', `<span>${[LS.asOf, LS.count && `${LS.count} teams in ${T.class || ''}`].filter(Boolean).map(E).join(' · ')}</span>`) + '<div class="et ls"><div class="hd"><span class="c">#</span><span>Team</span><span class="c">W-L</span><span class="c">Score</span></div>' + LS.top.map(([i, n, rec, p]) => `<div class="${n === C.team ? 'us' : ''}"><span class="c">${E(i)}</span><b>${E(n)}</b><span class="c">${E(String(rec).replace('–', '-'))}</span><span class="c">${E(p)}</span></div>`).join('') + '</div>'; }
    if (CF) out += h2('Conference', `<span>${E(CF.name)} · ${cw}-${cl}</span>`) + `<div class="et cf${gl ? ' g2' : ''}">${hd3}${conf.map(n => orow(n, n === C.team)).join('')}</div>`;
    const nc = Object.keys(left).filter(n => !conf.includes(n));
    if (nc.length) out += h2('Non-conference left', gl ? '' : `<span>top 20 last year: ${nc.filter(n => (lyn(n) || 99) <= 20).length} of ${nc.length}</span>`) + `<div class="et cf${gl ? ' g2' : ''}">${hd3}${nc.map(n => orow(n)).join('')}</div>`;
    return shellT('Stats', 'stats', out, stripG());
  }

  // ---- Matchups (#tm/mu): what is coming and what each row opens, then the duals wrestled
  function muPage() {
    const g = SIDE; if (!needs([...MRN, ['eventInfo'], ['m_lineups', '_order']])) return shellT('Matchups', 'mu', waitB(), stripG());
    const today = todayET(), up = upcoming().filter(s => s.team !== 'Team' && (s.genders || []).includes(g)), nx = up.slice(0, 6);
    const nrow = s => { const lu = mlRow(s, g), own = dualEv(s, g), id = own || listing(s, g) || listing(s, g === 'boys' ? 'girls' : 'boys'), ev = id && !multi(s.name), tm = stime(s), dual = /^Dual\b/i.test(s.name);
      const what = !own && lu.length ? (lu.length === 1 ? 'Lineup' : `${lu.length} lineups`) : ev ? (dual ? 'Lineup' : 'Potential matchups') : 'Details', flag = s.date <= today && today <= (s.endDate || s.date) ? 'Today' : s === up[0] ? 'Up next' : '';
      return `<a class="srow"${own ? evA(own, s.name, skey(s)) : lu.length ? ` href="#tm/mu/${E(s.date)}${lu[0][1] ? '/' + lu[0][1] : ''}"` : ev ? evA(id, s.name, skey(s)) : ` data-tm="rowgo" data-k="${E(skey(s))}"`}>${slogo(s)}<div class="tx"><div class="sl1"><b>${E(s.name)}</b><u class="sdt${flag ? ' fl' : ''}">${flag ? `<i>${flag}</i>` : ''}${E(s.label)}</u></div><div class="sl2"><span class="sc2">${what} ›</span>${tm ? `<u class="stm">${E(tm)}</u>` : ''}</div></div></a>`; };
    let pw = 0, pl = 0, past = '';
    for (const e of MRE(g).slice().sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : 0))) { const dd = dualsOf(e), s = SCH().find(x => x.date === e.d && (x.genders || []).includes(g)), nm = s ? s.name : e.n, k2 = dd.length > 1 || multi(nm) ? String(nm).split(':')[0] : '';
      for (const d of dd) { const n = canon(d.opp); pw += d.wl === 'W'; pl += d.wl === 'L';
        past += `<a class="srow"${mrA(e, d, g)}>${lg((EI().logos || {})[n], oname(n))}<div class="tx"><b>${E(shortT(oname(n)))}</b><span>${E(s ? s.label : dlab(e.d))}${k2 ? ' · ' + E(k2) : ''}</span></div><span class="sc2"><b${d.wl === 'L' ? ' class="snlo"' : ''}>${d.wl} ${E(d.us)}-${E(d.them)}</b></span></a>`; } }
    return shellT('Matchups', 'mu', (nx.length ? h2('Coming up', `<span>${nx.length} events</span>`) + `<div class="sl sea">${nx.map(nrow).join('')}</div>` : '') + (past ? h2('Results', `<a class="go"${sideA('tm/sched/r', g)}>Duals ${pw}-${pl} ›</a>`) + `<div class="sl">${past}</div>` : ''), stripG());
  }

  // ---- a dual's lineup (#tm/mu/<date>[/<n>]) and the matchup at a weight (#tm/mu/<date>/<n>/<wt>). Stage 1 of ONE-APP-PLAN.md (2026-12-28; Neil: "Two data
  // sources need to become one"): the lineup rule lives on the Mac alone (tools/matside_dualmeet.py). The Mac writes each night's preview for the team, one piece
  // per opponent and side (/tm/<team>/d/m_lineups/<date>~<n>~<b|g>, listed in _order), and the event Dual page's own renderer draws it here (dmeet.js:
  // DMEET.lineupBody, DMEET.matchBody) under the team section's addresses, bar and colors: a night of several duals, a row with no Flo listing, and girls.
  // A two-team dual with a Flo event for the side picked is the event's own Dual page instead: its links go there, and so does its old address here.
  // Inside a pane on a big screen the team's page is drawn (a pane holds no event screen).
  const MLO = () => { const o = D.m_lineups && D.m_lineups._order; return Array.isArray(o) ? o.filter(q => Array.isArray(q) && q.length > 3) : []; }; // [[date, n, b|g, piece, opponent, schedule row], …]
  const mlAt = (date, n, g) => MLO().find(q => q[0] === date && q[1] === n && q[2] === gk(g));
  const mlRow = (s, g) => MLO().filter(q => q[5] === skey(s) && q[2] === gk(g)).sort((a, b) => a[1] - b[1]);
  const dualEv = (s, g) => (s && !multi(s.name) && lineupsOf(s).length < 2 ? listing(s, g) : ''); // the row's own Flo event for that side, when the row is one dual or a tournament
  function luA(s, n, g, wt) { // a link to a dual's lineup, or to the matchup at a weight: the event's own page, else the team's
    const id = dualEv(s, g); if (id) return evA(id, s.name, skey(s)) + (wt ? ` data-sub="dmw/${E(wt)}"` : '');
    return mlAt(s.date, n, g) ? ` href="#tm/mu/${E(s.date)}${n || wt ? '/' + n : ''}${wt ? '/' + E(wt) : ''}"` : '';
  }
  const LUB = [['eventInfo'], ['wrestlers'], ['m_lineups', '_order']];
  function lineupT(date, n, wt) {
    const tag = wt ? 'Matchup' : 'Lineup', today = todayET(), base0 = LUB.concat(date <= today ? MRN : []);
    if (!needs(base0)) return shellT(tag, 'mu', waitB(), '', true);
    const any = MLO().filter(q => q[0] === date), R = any.filter(q => q[2] === gk(SIDE)).sort((a, b) => a[1] - b[1]), i = n == null || n === '' ? (R[0] || [0, 0])[1] : +n || 0, o = R.find(q => q[1] === i);
    const k = (o || any.find(q => q[1] === i) || any[0] || [])[5], s = SCH().find(x => (k ? skey(x) === k : x.date === date && x.team !== 'Team' && lineupsOf(x).length > 0));
    const ev = !CAP && dualEv(s, SIDE);
    if (ev) { evGo(ev, s.name, skey(s), wt ? 'dmw/' + wt : 'dm', true, ['tm/mu', 0]); return shellT(tag, 'mu', waitB(), '', true); } // a two-team dual on Flo: the event's own page, in place of this address
    const st = new Set(any.map(q => q[2])).size > 1 ? stripG() : '';
    const tabs = R.length > 1 ? `<div class="rseg n${R.length}">${R.map(q => `<a${q[1] === i ? ' class="on"' : ''} data-tm="lu" data-v="tm/mu/${E(date)}/${q[1]}${wt ? '/' + E(wt) : ''}"><i>${E(shortT(q[4]))}</i></a>`).join('')}</div>` : '';
    if (!o) { const q = any.find(z => z[1] === i); return shellT(tag, 'mu', tabs + `<div class="tmno">${q ? `No ${SIDE === 'girls' ? 'girls’' : 'boys’'} lineup for ${E(oname(q[4]))}` : 'No lineup for that date'}</div>`, st, true); }
    const ok = needs(base0.concat([['m_lineups', o[3]]])), P = D.m_lineups && D.m_lineups[o[3]];
    if (!P || typeof DMEET === 'undefined' || !DMEET.v2(P) || !Array.isArray(P.t) || !Array.isArray(P.w)) return shellT(tag, 'mu', tabs + (ok ? '<div class="tmno">No lineup for that date</div>' : waitB()), st, true);
    const di = nkey(P.t[1].n) === nkey(C.team) || P.t[1].s === C.team ? 1 : 0, base = `tm/mu/${E(date)}/${i}`;
    const dv = (nm, j) => j === di && WR().find(w => (w.gender === 'girls') === (SIDE === 'girls') && rkKey(w.name) === rkKey(nm)); // one of the team's own: his season page
    const m = { id: 'tm-' + o[3], dmp: { ...P, t: P.t.map((t, j) => (j === di ? t : { ...t, s: shortT(o[4]) })) }, when: [s ? stime(s) || '' : '', date === today ? 'TODAY' : dlab(date).toUpperCase()],
      lk: { wt: w => ` href="#${base}/${E(w)}"`, pick: w => ` data-tm="lu" data-v="${base}/${E(w)}"`, more: q => ` data-tm="dmore" data-k="${E(q)}"`, fav: ' data-tm="fav"', nm: dname,
        wa: (q, nm, j) => { const x = dv(nm, j); return x ? ` href="#tm/w/${E(x.slug)}"` : q ? ` href="#wl/${encodeURIComponent(q)}"` : ''; }, oa: (nm, tm) => whoA(nm, tm), team: j => (j === di ? sideA('tm/sched/r', SIDE) : '') } };
    let top = tabs; const ad = date <= today ? mrDual(date, SIDE, o[4]) : null; // the dual itself, once MatSideLIVE has it
    if (ad && (dfin(ad[1]) || liveD().some(q => q.d === ad[1]))) { const [e, d] = ad, sc = v => (typeof v === 'number' ? v : '–');
      top += h2(dfin(d) ? 'Result' : 'Under way', `<a class="go"${mrA(e, d, SIDE)}>Dual ›</a>`) + card(drow('Score', `<b>${E(C.team)} ${E(sc(d.us))}</b> · ${E(oname(o[4]))} ${E(sc(d.them))}`)); }
    const w = String(wt || ''), x = !wt ? null : P.w.find(r => String(r.wt) === w) || ((P.fv.wts || []).map(String).includes(w) ? { wt: w, a: null, b: null, h: [], c: [[], []] } : null);
    if (!x) return shellT('Lineup', 'mu', `${top}<div class="dmx">${DMEET.lineupBody(m)}</div>`, st, true); // no weight, or a weight this side does not wrestle (the other side's): the lineup
    return shellT('Matchup', 'mu', `${tabs}<div class="dmx">${DMEET.matchBody(m, x.x ? x : { ...x, x: { a: [], b: [] } }, w, 'projected')}</div>`, st, true);
  }

  // ---- stage C routes and taps
  function routeC(r) {
    switch (r[1]) {
      case 'roster': return rosterPage(r[2]);
      case 'w': return wrestlerPage(r[2] || '');
      case 'o': return oppPage(r[2] || '');
      case 'stats': return statsPage();
      case 'mu': return !r[2] ? muPage() : lineupT(r[2], r[3], r[4]);
    }
    return null;
  }
  function clickC(k, a, v, p) { // true when the tap was one of these screens' own (p: the pane it was in, on a big screen)
    if (k === 'star') { starTap(a.dataset.s); render(true); return true; }
    ASK = '';
    if (k === 'rv') { goT(p, 'tm/roster' + (v ? '/' + v : ''), true); return true; }
    if (k === 'lu') { goT(p, v, true); return true; }
    if (k === 'sort') { RSORT = v; render(true); return true; }
    if (k === 'evo') { EVO[a.dataset.k] = a.dataset.o !== '1'; render(true); return true; }
    if (k === 'fav') { DMEET.fav(); return true; } // the Favored switch: one for every lineup, kept on the device (dmeet.js)
    if (k === 'dmore') { DMEET.toggle(a.dataset.k); return true; } // +N under a weight
    if (k === 'noop') return true;
    return false;
  }
  document.addEventListener('click', e => { if (ASK && on() && !(e.target.closest && e.target.closest('[data-tm="star"]'))) { ASK = ''; if (IN && typeof render === 'function') render(true); } }, true); // a tap anywhere else takes "Unfollow?" back

  // a row opened from a link (#tm/sched/o/<row key>) is brought back to the top while its details load and the page grows under it (a data redraw
  // also puts the page back where it was, and a first open waits for the data). Stops once it has held still, at a touch or a key, or on leaving Schedule.
  let SEEK = 0;
  function seek(k, pi) { // pi: the pane, on a big screen
    const id = ++SEEK, quit = () => { if (id === SEEK) SEEK++; }; let n = 0, same = 0, last = -1;
    ['touchstart', 'wheel', 'keydown', 'mousedown'].forEach(t => addEventListener(t, quit, { once: true, capture: true, passive: true }));
    const f = () => {
      if (id !== SEEK || !on() || (pi == null ? location.hash !== '#tm/sched' : location.hash !== '#tm' || !P3 || top3(P3[pi]).r !== 'tm/sched')) return;
      const b = pi == null ? typeof SC === 'function' && SC() : document.querySelector(`#app>.body.tm3>.tp>.tpb[data-p="${pi}"]`), el = b && [...b.querySelectorAll('.srow.open')].find(x => x.dataset.k === k);
      if (el) { const y = Math.max(0, pi == null ? el.offsetTop - b.offsetTop - 6 : Math.round(b.scrollTop + el.getBoundingClientRect().top - b.getBoundingClientRect().top - 6)); if (pi != null) top3(P3[pi]).y = y; if (Math.abs(b.scrollTop - y) > 1) b.scrollTop = y; same = b.scrollTop === last ? same + 1 : 0; last = b.scrollTop; }
      if (++n < 24 && same < 4) setTimeout(f, 250);
    };
    setTimeout(f, 60);
  }
  // ======================================================================== iPad, Mac and PC (Neil, 2026-12-27: "publish this")
  // The team screen (#tm) is three panes, Schedule | Roster | Stats, inside the big-screen frame (header, status line, ☰, the left rail). Each pane has its own
  // stack of team screens, its own ‹ in its title bar, its own place, and its own Boys | Girls and All | Var | JV. A team link inside a pane opens in that pane.
  // A team screen asked for by its own address (My Events' team column, an alert, a reload) opens in its family's pane, on that pane's first screen, and the
  // address becomes #tm. Matchups (#tm/mu…) stays a page of its own. Every rule below starts html.wide: a phone never matches one.
  const WCSS = `html.wide .tabs.tmb .tab.dc i.dci{width:34px;display:flex;align-items:center;justify-content:center}
html.wide .tabs.tmb .tab.dc img.dctab{height:22px;display:block}
html.wide #app>.body.wsplit.tm3{overflow-x:auto;overflow-y:hidden;overscroll-behavior:contain}
html.wide .tm3>.tp{flex:1 1 0;min-width:350px;display:flex;flex-direction:column;overflow:hidden;border:1px solid var(--line);border-radius:12px;background:var(--bg)}
html.wide .tm3>.tp.ov{-webkit-mask-image:none;mask-image:none}
html.wide .tm3>.tprz{flex:none;position:relative;align-self:stretch;width:14px;margin:0 -14px;cursor:col-resize;z-index:5;touch-action:none}
html.wide .tm3>.tprz::after{content:'';position:absolute;top:50%;left:5px;width:4px;height:44px;margin-top:-22px;border-radius:2px;background:var(--tm-faint);transition:background .15s}
html.wide .tm3>.tprz:hover::after,html.wide .tm3>.tprz.on::after{background:var(--tm-acc)}
html.tprzing,html.tprzing *{cursor:col-resize!important;user-select:none;-webkit-user-select:none}
@media (pointer:coarse){html.wide .tm3>.tprz{width:26px;margin:0 -20px}html.wide .tm3>.tprz::after{left:11px}}
@container (max-width:336px){html.wide .tm3 .tpb .xbr{grid-template-columns:92px 76px minmax(0,1fr) 10px;font-size:12px}}
html.wide .tp>.tph{flex:none;display:flex;align-items:stretch;height:36px;background:linear-gradient(180deg,var(--tm-chip),var(--tm-c1));border-bottom:1px solid var(--line)}
html.wide .tp>.tph>b{display:flex;align-items:center;gap:7px;padding:0 24px 0 14px;background:linear-gradient(90deg,#a9461a 0%,#d55d1d 60%,#e4691f 100%);clip-path:polygon(0 0,100% 0,calc(100% - 11px) 100%,0 100%);font:italic 800 15px/1 'Barlow Condensed','Arial Narrow',sans-serif;letter-spacing:.07em;color:#fff;text-transform:uppercase;white-space:nowrap}
html.wide .tp>.tph>b[data-tm]{cursor:pointer}
html.wide .tp>.tph>b>i{font-style:normal;font-size:17px;line-height:1;margin-top:-2px}
html.wide .tp>.fchips.one.fstrip{flex:none;display:flex;flex-wrap:nowrap;gap:0;height:28px;margin:0 -10px;padding:0;overflow:hidden;border-bottom:1px solid var(--line);background:transparent;transform:skewX(-12deg)}
html.wide .tp>.fchips.one.fstrip .fc{height:28px}
html.wide .tp>.tpb{flex:1 1 auto;min-height:0;overflow-y:auto;overflow-x:hidden;overscroll-behavior-y:contain;overflow-anchor:none;padding:10px 12px 18px;container-type:inline-size}
html.wide .tp>.fstrip+.tpb{padding-top:8px}
@container (max-width:336px){html.wide .tm3 .tpb .dmx .flfx div{grid-template-columns:84px minmax(0,1fr);font-size:12.5px}html.wide .tm3 .tpb .dmx .flc{padding:6px 5px 6px 7px}html.wide .tm3 .tpb .dmx .flc b{font-size:13px}html.wide .tm3 .tpb .dmx .flh,html.wide .tm3 .tpb .dmx .flr,html.wide .tm3 .tpb .dmx .flx{grid-template-columns:32px minmax(0,1fr) minmax(0,1fr)}html.wide .tm3 .tpb .dmx .dmh .s b{font-size:18px}}` + noCut('html.wide .tm3 .tpb');
  function wideSheet() { if (document.getElementById('tmwide')) return; const st = document.createElement('style'); st.id = 'tmwide'; st.textContent = WCSS; document.head.appendChild(st); }
  const FAM = { sched: 0, ev: 0, roster: 1, w: 1, o: 1, stats: 2, about: 2 }, ROOT3 = ['tm/sched', 'tm/roster', 'tm/stats'], FLAT3 = /^tm\/(sched(\/r)?|roster(\/(stats|seed))?|stats)$/;
  const OUT3 = { side: 'boys', lev: 'all', open: '', gt: '' }; // the picks outside the panes: the Matchups page, a tap on My Events' team column
  let P3 = null, CUR3 = null, CAP = null, ACC3 = null, HAND = false, X3 = 0, SHOW3 = -1, CL3 = -1, svT = 0;
  const top3 = p => p.st[p.st.length - 1];
  function p3Get() { // kept for the visit (sessionStorage): the app's quiet reload for a new version brings the panes back as they were
    if (P3) return P3;
    try { const v = JSON.parse(sessionStorage.getItem('msl_tm3') || 'null');
      if (Array.isArray(v) && v.length === 3 && v.every(p => p && Array.isArray(p.st) && p.st.length && p.st.every(e => e && /^tm\//.test(e.r || ''))))
        P3 = v.map(p => ({ st: p.st.map(e => ({ r: String(e.r), y: +e.y || 0 })), side: p.side === 'girls' ? 'girls' : 'boys', lev: ['v', 'jv'].includes(p.lev) ? p.lev : 'all', open: String(p.open || ''), gt: '' }));
    } catch (e) {}
    return P3 || (P3 = ROOT3.map(r => ({ st: [{ r, y: 0 }], side: 'boys', lev: 'all', open: '', gt: '' })));
  }
  function p3Save(now) { clearTimeout(svT); const f = () => { try { if (P3) sessionStorage.setItem('msl_tm3', JSON.stringify(P3.map(p => ({ st: p.st.map(e => ({ r: e.r, y: Math.round(e.y) || 0 })), side: p.side, lev: p.lev, open: p.open })))); } catch (e) {} }; if (now) f(); else svT = setTimeout(f, 200); }
  addEventListener('pagehide', () => { if (P3) p3Save(true); });
  const ctxIn = p => { SIDE = p.side; LEV = p.lev; OPEN = p.open; GOTO = p.gt; }, ctxOut = p => { p.side = SIDE; p.lev = LEV; p.open = OPEN; p.gt = GOTO; };
  function pageOf(r) { // the page of a team address, as route() picks it
    if (typeof TEAMX !== 'undefined') { const p = TEAMX.route(r); if (p) return p; } // TEAMX
    const c = routeC(r); if (c != null) return c;
    return r[1] === 'sched' ? schedPage(r[2] === 'r') : homePage();
  }
  // ---- pane widths (Neil, 2026-12-28: "make these columns resizeable left and right", then "why do columns not go to far left and right of the available pane?").
  // The three panes always fill the window, edge to edge. With no widths set they are equal thirds. A bar between two panes moves the line between them: one grows, the
  // other gives up the same width (never under 350 px), and nothing else moves. The widths are kept as shares of the row, so a wider or narrower window keeps the same
  // split. Pressing a bar twice gives equal thirds back. Kept on this device, as Control Center's widths are. A window too narrow for three panes of 350 px scrolls sideways.
  const W3K = 'msl_tmw', W3MIN = 350; let W3 = null, RZ3 = null, RZT = [0, -1];
  function w3Get() { if (W3) return W3; W3 = {}; try { const o = JSON.parse(localStorage.getItem(W3K) || '{}') || {}, w = [0, 1, 2].map(i => Math.round(+o[i])); if (w.every(x => x >= W3MIN && x <= 6000)) w.forEach((x, i) => { W3[i] = x; }); } catch (e) {} return W3; }
  const w3Save = () => { try { if (Object.keys(W3 || {}).length) localStorage.setItem(W3K, JSON.stringify(W3)); else localStorage.removeItem(W3K); } catch (e) {} };
  const w3Css = i => { const w = w3Get()[i]; return w ? ` style="flex:${w} 1 0px"` : ''; }; // in the page itself, so a redraw in the middle of a drag changes nothing
  const w3Put = (p, w) => { p.style.flex = w ? `${w} 1 0px` : ''; };
  const tp3 = row => [0, 1, 2].map(i => row.querySelector(`:scope>.tp[data-p="${i}"]`));
  function rz3End() { const z = RZ3; if (!z) return; RZ3 = null; document.documentElement.classList.remove('tprzing'); z.h.classList.remove('on'); try { z.h.releasePointerCapture(z.id); } catch (e) {} RZT = z.mv ? [0, -1] : [z.t, z.i]; if (z.mv) w3Save(); }
  document.addEventListener('pointerdown', e => {
    const h = e.target.closest && e.target.closest('.tm3>.tprz'); if (!h || e.button || RZ3 || !big3() || !on()) return;
    const row = h.parentElement, ps = tp3(row), i = +h.dataset.p; if (ps.some(p => !p) || !(i === 0 || i === 1)) return;
    e.preventDefault(); const t = Date.now();
    if (RZT[1] === i && t - RZT[0] < 450) { RZT = [0, -1]; W3 = {}; w3Save(); ps.forEach(p => w3Put(p, 0)); return; } // pressed twice with no drag between: equal thirds again
    RZ3 = { i, h, row, ps, id: e.pointerId, x: e.clientX, mv: false, w: null, t };
    try { h.setPointerCapture(e.pointerId); } catch (x) {}
  });
  document.addEventListener('pointermove', e => {
    const z = RZ3; if (!z || e.pointerId !== z.id) return;
    if (!z.ps.every(p => p.isConnected)) return rz3End();
    const d0 = Math.round(e.clientX - z.x);
    if (!z.mv) { if (Math.abs(d0) < 3) return; // a press is not a drag
      z.mv = true; z.h.classList.add('on'); document.documentElement.classList.add('tprzing');
      z.w = z.ps.map(p => Math.round(p.getBoundingClientRect().width)); } // the shares start as the widths the panes have now
    const i = z.i, a = z.w[i], b = z.w[i + 1], d = Math.max(Math.min(0, W3MIN - a), Math.min(Math.max(0, b - W3MIN), d0)), w = z.w.slice(); w[i] = a + d; w[i + 1] = b - d;
    W3 = {}; w.forEach((x, k) => { W3[k] = x; w3Put(z.ps[k], x); });
  });
  ['pointerup', 'pointercancel'].forEach(n => document.addEventListener(n, e => { if (RZ3 && e.pointerId === RZ3.id) rz3End(); }));
  function panes() {
    const P = p3Get(), own = CUR3 || OUT3; ctxOut(own); ACC3 = { l: [], k: {} }; let h = '';
    for (const p of P) if (p.st.some((e, i) => i && gone3(e.r))) { p.st = p.st.filter((e, i) => !i || !gone3(e.r)); p3Save(); } // a dual night, a dual or a bout's scorebook kept from before stage 2
    try {
      P.forEach((p, i) => { const t = top3(p); let r; try { r = t.r.split('/').map(decodeURIComponent); } catch (e) { r = ['tm', 'x']; }
        ctxIn(p); CAP = { strip: '', body: '' }; let o = '';
        try { o = String(pageOf(r) || ''); } catch (e) { CAP.strip = ''; CAP.body = '<div class="tmno">Can’t show this screen</div>'; try { console.error('team pane ' + t.r, e); } catch (x) {} }
        const c = CAP; CAP = null; ctxOut(p);
        const m = /\u0002([\s\S]*?)\u0003/.exec(o), tag = (m ? m[1] : 'Team').replace(/<[^>]*>/g, '').replace(/‹/g, '').trim(), deep = p.st.length > 1;
        h += `<section class="tp" data-p="${i}"${w3Css(i)}><div class="tph"><b${deep ? ' data-tm="pback" role="button" aria-label="Back"' : ''}>${deep ? '<i>‹</i>' : ''}${tag}</b></div>${c.strip}<div class="tpb" data-p="${i}">${c.body}</div></section>${i < 2 ? `<i class="tprz${RZ3 && RZ3.mv && RZ3.i === i ? ' on' : ''}" data-p="${i}" title="Drag to resize · double-click to reset"></i>` : ''}`; });
    } finally { CAP = null; ACC3 = null; ctxIn(own); }
    return headT('Team', '', 'home') + `<main class="body wsplit tm3">${cssOk ? h : ''}</main>` + bar('team');
  }
  function nav3(p, h, rp) { // open a team screen in a pane: on top of what it shows, or in its place (Coming up | Results, a Roster view, a lineup pick)
    h = String(h || '').replace(/^#/, ''); const t = top3(p); if (!/^tm\/./.test(h) || t.r === h) return;
    if (rp) { t.r = h; t.y = 0; t.pd = 0; } else { p.st.push({ r: h, y: 0 }); if (p.st.length > 40) p.st.splice(1, 1); }
    p3Save(true);
  }
  function back3(p) { if (p.st.length > 1) p.st.pop(); p3Save(true); }
  function route3(r) {
    if (r[1] === 'mu') { HAND = false; return null; }
    const P = p3Get();
    if (r[1]) {
      const i = FAM[r[1]];
      if (i != null) { const p = P[i], h = location.hash.slice(1);
        if (r[1] === 'sched' && r[2] === 'o' && r[3]) { // a tapped schedule-change alert: Schedule's pane with that row opened and scrolled to
          if (!ready([['season'], ['schedule'], ['tournaments', '_order']])) { p.st = [top3(p).r === 'tm/sched' ? top3(p) : { r: 'tm/sched', y: 0 }]; HAND = false; return panes(); } // asked again once the schedule is in
          const s = SCH().find(x => skey(x) === r[3]), x = (s && s.genders) || []; p.st = [{ r: 'tm/sched', y: 0 }];
          if (s && s.team !== 'Team' && (s.endDate || s.date) >= todayET()) { if (!x.includes(p.side) && !(p.side === 'boys' && x.includes('jv'))) p.side = x.includes('girls') && !x.includes('boys') && !x.includes('jv') ? 'girls' : 'boys'; p.lev = 'all'; p.open = r[3]; p.gt = r[3]; seek(r[3], i); }
          else { p.open = ''; p.gt = ''; } // the event is over or off the schedule: Schedule, with no row opened
        } else {
          if (HAND) { p.side = SIDE; p.lev = LEV; p.open = OPEN; p.gt = GOTO; OPEN = ''; GOTO = ''; } // the tap that led here picked Boys or Girls, or a row to open
          p.st = FLAT3.test(h) ? [p.st[0].r === h ? p.st[0] : { r: h, y: 0 }] : [p.st[0], { r: h, y: 0 }];
        }
        SHOW3 = i;
      }
      HAND = false; p3Save(true);
      try { history.replaceState(history.state, '', location.pathname + location.search + '#tm'); } catch (e) {} // the address is the team screen's own from here
    }
    HAND = false; CURH = location.hash;
    return panes();
  }
  function after3(row) {
    const P = p3Get();
    row.querySelectorAll(':scope>.tp>.tpb').forEach(b => { const p = P[+b.dataset.p]; if (!p) return; const t = top3(p);
      if (p.gt) { const el = [...b.querySelectorAll('.srow.open')].find(x => x.dataset.k === p.gt); if (el) { t.y = Math.max(0, Math.round(b.scrollTop + el.getBoundingClientRect().top - b.getBoundingClientRect().top - 6)); p.gt = ''; } }
      const max = b.scrollHeight - b.clientHeight; if (t.y > max + 1 && CL3 !== +b.dataset.p) { t.pd = (t.pd || 0) + 1; if (t.pd > 8) { t.pd = 0; t.y = Math.max(0, max); } } else { t.pd = 0; if (t.y > max + 1) t.y = Math.max(0, max); } // a place the page can't reach yet (its data is still arriving) is kept, not lost; after a tap in the pane itself (a pick that makes the list shorter) it is the nearest place there is
      if (Math.abs(b.scrollTop - t.y) > 1) b.scrollTop = t.y; });
    CL3 = -1;
    if (SHOW3 >= 0) { const el = row.querySelector(`:scope>.tp[data-p="${SHOW3}"]`); SHOW3 = -1; // a pane asked for from outside is brought into view when the row is wider than the window
      if (el) { const a = el.getBoundingClientRect(), q = row.getBoundingClientRect(); X3 = a.right > q.right - 8 ? row.scrollLeft + a.right - q.right + 14 : a.left < q.left + 8 ? Math.max(0, row.scrollLeft + a.left - q.left - 14) : row.scrollLeft; } }
    if (Math.abs(row.scrollLeft - X3) > 1) row.scrollLeft = X3;
  }
  document.addEventListener('scroll', e => { const b = e.target; if (!P3 || !b.classList) return;
    if (b.classList.contains('tm3')) { X3 = b.scrollLeft; return; }
    if (!b.classList.contains('tpb')) return; const p = P3[+b.dataset.p]; if (!p) return; const t = top3(p); if (t.pd) return; t.y = b.scrollTop; p3Save(); }, { passive: true, capture: true });
  ['wheel', 'touchstart', 'keydown', 'mousedown'].forEach(n => addEventListener(n, () => { if (P3) for (const p of P3) top3(p).pd = 0; }, { capture: true, passive: true })); // a hand on the page: where it is now is its place
  // a team link inside a pane opens in that pane; its ‹ goes back inside it. Links that leave the team section (an event, a lookup, a map, FloWrestling) go on as ever
  document.addEventListener('click', e => {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !e.target.closest) return;
    const pe = e.target.closest('.tm3>.tp'); if (!pe || !big3() || !on()) return;
    const a = e.target.closest('a[href]'); if (!a || !pe.contains(a) || a.target === '_blank') return;
    const dt = e.target.closest('[data-tm]'); if (dt && a.contains(dt)) return; // a tap of its own (a star inside a row, a Boys or Girls link): handled with the taps below
    const h = a.getAttribute('href'), p = p3Get()[+pe.dataset.p]; if (!p) return;
    if (h === '#back') { e.preventDefault(); e.stopPropagation(); back3(p); return render(true); }
    if (/^#tm(\/|$)/.test(h)) { e.preventDefault(); nav3(p, h.slice(1)); render(true); }
  }, true);

  // ---- addresses of pages the team section had before stage 2: a dual night (#tm/ev/<the feed's id>), one dual of it (/d/<n>), a dual bout's scorebook (/b/<n>)
  // and a tournament bout's (/b/<wrestler>-<bout>). Each goes on, in place of the old address, to the page that has it now: the day's event (its Dual page or its
  // night), or the bout's own page. null: a tournament's own page here (teamx.js), which stays.
  const OLDEV = { 'schs-quad': '2026-11-11' }; // the one dual event the feed did not name by its date
  const tourId = id => tord().some(x => x[0] === id);
  const gone3 = h => { const m = /^tm\/ev\/([^/]+)(\/[db](\/|$))?/.exec(h); if (!m) return false; if (m[2]) return true; let id = m[1]; try { id = decodeURIComponent(id); } catch (e) {} return (all('tournaments') !== undefined || Array.isArray(D.tournaments && D.tournaments._order)) && !tourId(id); };
  function goneEv(r) {
    let id = r[2]; try { id = decodeURIComponent(id); } catch (e) {}
    const wait = () => shellT('Event', 'sched', waitB(), '', true), base = [['season'], ['schedule'], ['tournaments', '_order']];
    if (!want(base)) return wait();
    if (tourId(id)) { if (r[3] !== 'b') return null;
      if (!want(base.concat(tneeds([id])))) return wait();
      const t = tord().find(x => x[0] === id)[1], [wi, j] = String(r[4] || '').split('-').map(Number), d = t && (t.davie || [])[wi], b = d && (d.bouts || [])[j], h = b && tbH(t, b);
      location.replace('#' + (h || 'tm/ev/' + encodeURIComponent(id))); return wait(); }
    if (!want(base.concat(MRN))) return wait();
    const m = /^(\d{4}-\d\d-\d\d)-dual(?:-(boys|girls))?$/.exec(id), day = m ? m[1] : OLDEV[id], g = m && m[2] === 'girls' ? 'girls' : 'boys', e = day && MRE(g).find(x => x.d === day && x.ev);
    if (e) { const s = srow(e.d, g); evGo(e.ev, s ? s.name : e.n, s ? skey(s) : '', mrSub(e, null), true, ['tm/sched/r', 0]); } else location.replace('#tm/sched/r');
    return wait();
  }
  function route(r) {
    const tm = r[0] === 'tm';
    if (COL) { COL = false; if (font && !IN) font.media = 'not all'; } // the team column on My Events (col) is redrawn, or left
    if (tm || r[0] === 'home') { try { sessionStorage.removeItem('msl_tmev'); } catch (e) {} } // back in the team section or on My Events: the event's ‹ to here is over
    if (!on()) { sync(false); if (tm) { try { history.replaceState(null, '', location.pathname + location.search + '#home'); } catch (e) {} } return null; }
    if (!tm) { sync(false); return null; }
    sync(true);
    if (r[1] === 'ev' && r[2]) { const o = goneEv(r); if (o != null) return o; } // a page this section no longer has
    if (big3()) { wideSheet(); const w = route3(r); if (w != null) return w; } // iPad, Mac, PC: the three panes; Matchups goes on as a page of its own
    if (location.hash !== CURH || ((history.state && history.state.tm) || 0) !== KEY) arrive(); CURH = location.hash;
    if (typeof TEAMX !== 'undefined') { const p = TEAMX.route(r); if (p) return p; } // TEAMX
    const c = routeC(r); if (c != null) return c; // Roster, wrestler, opponent, Stats, Matchups
    if (r[1] === 'sched' && r[2] === 'o' && r[3]) { // a tapped schedule-change alert (tools/matside_team.py): Schedule with that row opened and scrolled to, as a rowgo tap does
      if (!want([['season'], ['schedule'], ['tournaments', '_order']])) return shellT('Schedule', 'sched', waitB(), strip());
      const s = SCH().find(x => skey(x) === r[3]), x = (s && s.genders) || [];
      if (s && s.team !== 'Team' && (s.endDate || s.date) >= todayET()) { if (!x.includes(SIDE) && !(SIDE === 'boys' && x.includes('jv'))) SIDE = x.includes('girls') && !x.includes('boys') && !x.includes('jv') ? 'girls' : 'boys'; LEV = 'all'; OPEN = r[3]; GOTO = OPEN; seek(OPEN); }
      else OPEN = ''; // the event is over or off the schedule: Schedule, with no row opened
      try { history.replaceState(history.state, '', location.pathname + location.search + '#tm/sched'); } catch (e) {} CURH = location.hash; // the address is Schedule's own from here: the row can be closed, and Back leaves as usual
      return schedPage(false);
    }
    return r[1] === 'sched' ? schedPage(r[2] === 'r') : homePage();
  }
  // My Events with the switch on: My Events | War Eagles Wrestling under the page (no bar for anyone else, as published)
  const home = pg => (on() ? pg + homeBar() : pg);

  // p: the pane the tap was in, on a big screen (its own picks are in SIDE, LEV, OPEN and GOTO while it is handled); null everywhere else
  const goT = (p, h, rp) => { if (p) { nav3(p, h, rp); return render(true); } return rp ? location.replace('#' + h) : go(h); };
  function tap(a, e, p) {
    const k = a.dataset.tm, v = a.dataset.v;
    if (k === 'pback') { e.preventDefault(); if (p) { back3(p); render(true); } return; } // a pane's own ‹
    if (typeof TEAMX !== 'undefined' && TEAMX.click && TEAMX.click(a, e)) return; // TEAMX
    if (k === 'side') { SIDE = a.dataset.g === 'girls' ? 'girls' : 'boys'; LEV = 'all'; OPEN = ''; if (p) { e.preventDefault(); goT(p, String(a.getAttribute('href') || '').slice(1)); } else if (big3()) HAND = true; return; } // the link itself goes on to Schedule (in a pane: inside that pane)
    e.preventDefault();
    if (clickC(k, a, v, p)) return; // Roster, Stats and Matchups taps
    if (k === 'ev') return openEv(a);
    if (k === 'seg') { OPEN = ''; return goT(p, 'tm/sched' + (v === 'r' ? '/r' : ''), true); }
    if (k === 'g') { if (SIDE !== v) { SIDE = v; OPEN = ''; } }
    else if (k === 'lv') { if (a.classList.contains('na')) return; LEV = v; OPEN = ''; }
    else if (k === 'row') OPEN = OPEN === a.dataset.k ? '' : a.dataset.k;
    else if (k === 'rowgo') { const s = SCH().find(x => skey(x) === a.dataset.k), x = (s && s.genders) || []; if (!x.includes(SIDE) && !(SIDE === 'boys' && x.includes('jv'))) SIDE = x.includes('girls') && !x.includes('boys') && !x.includes('jv') ? 'girls' : 'boys'; LEV = 'all'; OPEN = a.dataset.k; GOTO = OPEN; if (!p && big3()) HAND = true; return goT(p, 'tm/sched'); }
    else if (k === 'fol') { const st = Store.get(), f = (st.ft || []).some(x => ftKey(x) === ftKey(C.team)); st.ft = f ? st.ft.filter(x => ftKey(x) !== ftKey(C.team)) : [...(st.ft || []), C.team]; Store.set(st); LOG(f ? 'unfollowed team' : 'followed team', { detail: C.team + ' (DC Wrestling)' }); }
    if (typeof render === 'function') render(true);
  }
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('[data-tm]'); if (!a || !on() || e.target.closest('a[target="_blank"]')) return;
    const pe = big3() && a.closest('.tm3>.tp'), p = pe ? p3Get()[+pe.dataset.p] : null;
    if (!p) return tap(a, e, null);
    ctxOut(OUT3); ctxIn(p); CUR3 = p; if (a.dataset.tm !== 'ev') CL3 = +pe.dataset.p;
    try { tap(a, e, p); } finally { ctxOut(p); CUR3 = null; ctxIn(OUT3); p3Save(true); }
  });
  // big-screen My Events: the team column is one way into the team screen, so a tap anywhere in it opens the three panes as they were left (Neil, 2026-12-28: "the entire
  // pane should highlight on hover to indicate individual selections can't be made from here"). The star still follows or unfollows the team.
  document.addEventListener('click', e => {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !e.target.closest) return;
    if (!e.target.closest('.whome>.whc.whtm') || !on() || e.target.closest('[data-tm="fol"]')) return;
    e.preventDefault(); e.stopPropagation(); location.hash = '#tm';
  }, true);
  // a link to the Wrestler lookup page tapped on a team page: its ‹ Back is the page it was opened from, at the same place
  document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('a[href^="#wl/"]'); if (a && IN && typeof WL !== 'undefined') WL.ret = 'back'; }, true);
  return { route, home, col, after, sync: () => { if (!on()) sync(false); }, get on() { return on(); }, from: id => { try { return sessionStorage.getItem('msl_tmev') === String(id); } catch (e) { return false; } }, // TEAMX
    x: { T, C, D, IMG, want, ready, all, shellT, waitB, h2, lg, redraw, evA, tbA, SCH, RK, tneeds, newestT, tscore, tb, fid, dname, dlab, clock, todayET, dayET } }; // TEAMX (x: what teamx.js draws with)
})();
