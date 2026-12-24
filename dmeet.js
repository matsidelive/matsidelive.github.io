// Dual meets (Neil, 2026-12-18: "keep its own tab bar, build it"; board Mockups/Duals/Dual meets - concept 1, preview and results).
// A Flo event with no brackets that the Mac has a lineup preview for (/ev/<id>/r/dmp, tools/matside_dualmeet.py): its own tab bar
// (My Events · Dual · team A · team B). Dual = both teams' dual records, last meetings and the projected lineup by weight; once Flo posts
// the dual's results (/r/dmr) the score and every weight's result. Tournaments and dual tournaments never reach this file (DMEET.is is false).
const DMEET = (() => {
  const is = m => !!(m && m.dmp && !Object.keys(m.br || {}).length);
  async function load(m) {
    if (Object.keys(m.br || {}).length || !FLO.dualMeet) return;
    try { const r = await FLO.dualMeet(m.id); if (r.p) m.dmp = JSON.parse(JSON.stringify(r.p).replace(/`/g, '’')); m.dmr = r.r && r.r.b && Object.keys(r.r.b).length ? JSON.parse(JSON.stringify(r.r).replace(/`/g, '’')) : null; } catch (e) {}
  }
  const tabs = m => is(m) ? [['dm', 'Dual'], ['ta', m.dmp.t[0].s], ['tb', m.dmp.t[1].s]] : null;
  const state = m => is(m) && m.dmr && m.dmr.fin ? 'final' : null;
  const MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const md = (d, yr) => { if (!d) return ''; const [y, mo, dd] = d.split('-').map(Number); return `${MO[mo - 1]} ${dd}${yr && y !== yr ? ` ’${String(y).slice(2)}` : ''}`; };
  const short = n => { const w = String(n || '').trim().split(/\s+/); return w.length > 1 ? `${w[0][0]}. ${w.slice(1).join(' ')}` : n || ''; };
  const last = n => String(n || '').trim().split(/\s+/).pop();
  const TY = { F: 'Fall', FOR: 'Forfeit', DFF: 'Double forfeit', DEF: 'Default', DQ: 'DQ', INJ: 'Injury' };
  const res = (ty, r) => [TY[String(ty || '').toUpperCase()] || ty, r].filter(Boolean).join(' ');
  const wlA = (k, n, cls) => k ? `<a class="${cls || 'n'}" href="#wl/${encodeURIComponent(k)}" onclick="WL.ret=location.hash.slice(1)">${E(n)}</a>` : `<span class="${cls || 'n'}">${E(n)}</span>`;
  const kLine = p => [p[2] && E(p[2]), p[3] ? `<i>#${p[3]}</i>` : ''].filter(Boolean).join(' · ');
  function when(m) {
    const s = m.info && m.info.start && new Date(m.info.start); if (!s || isNaN(s)) return ['', ''];
    const t = s.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }), d0 = new Date(); d0.setHours(0, 0, 0, 0);
    const days = Math.round((new Date(s).setHours(0, 0, 0, 0) - d0) / 864e5);
    return [t, days === 0 ? (s.getHours() >= 17 ? 'TONIGHT' : 'TODAY') : days === 1 ? 'TOMORROW' : s.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' }).toUpperCase()];
  }
  const head = (id, m, title, active, body, back) => shell({ ev: m.info.title, title, tabs: true, id, active, back, body: `<div class="dmx">${body}</div>` });

  // the score card: before = both teams' dual records and the start; after = Flo's team score
  function scoreCard(m) {
    const P = m.dmp, R = m.dmr;
    if (R) {
      const [a, b] = [R.t, R.u], sa = +a[2] || 0, sb = +b[2] || 0, n = Object.keys(R.b).length;
      return `<div class="dmh"><div class="s sc${sb > sa && R.fin ? ' lo' : ''}"><div class="tx"><b>${E(P.t[0].s)}</b></div><span class="nn">${sa}</span></div>
        <div class="m"><b>${R.fin ? 'FINAL' : `${n} IN`}</b><span>${E(md(P.d).toUpperCase())}</span></div>
        <div class="s sc r${sa > sb && R.fin ? ' lo' : ''}"><div class="tx"><b>${E(P.t[1].s)}</b></div><span class="nn">${sb}</span></div></div>`;
    }
    const [t, d] = when(m);
    return `<div class="dmh"><a class="s" href="#e/${m.id}/ta"><b>${E(P.t[0].s)}</b><span>${E(P.t[0].rec)} duals</span></a>
      <div class="m"><b>${E(t)}</b><span>${E(d)}</span></div>
      <a class="s r" href="#e/${m.id}/tb"><b>${E(P.t[1].s)}</b><span>${E(P.t[1].rec)} duals</span></a></div>`;
  }
  function metCards(m) {
    const P = m.dmp, yr = +(P.d || '').slice(0, 4); if (!P.met.length) return '';
    const one = (x, lbl) => { const [d, , a, b] = x, w = a > b ? P.t[0].s : b > a ? P.t[1].s : 'Tied'; return `<div><small>${lbl}</small><b>${E(w)} ${Math.max(a, b)}-${Math.min(a, b)} · ${E(md(d, yr))}</b></div>`; };
    return `<div class="dmf">${one(P.met[0], 'LAST MET')}${P.met[1] ? one(P.met[1], 'BEFORE THAT') : ''}</div>`;
  }
  function side(p, cls) {
    if (!p) return `<div class="p ${cls}"><span class="n lo">No one</span></div>`;
    return `<div class="p ${cls}"><span class="n">${E(p[1])}</span><div class="k">${kLine(p)}</div></div>`;
  }
  // +N under the weight, as in the Davie app (Neil, 2026-12-24): everyone else at it, both teams; opens under the row and stays open through refreshes
  const OPEN = new Set();
  const rest = p => p ? p[7] || (p[5] ? [p[5]] : []) : [];
  function more(ev, k) { ev.preventDefault(); ev.stopPropagation(); OPEN.has(k) ? OPEN.delete(k) : OPEN.add(k); render(); }
  function row(m, x) {
    const A = rest(x.a), B = rest(x.b), n = A.length + B.length, k = m.id + '-' + x.wt, on = n && OPEN.has(k);
    const col = L => `<div>${L.map(p => `<div class="p">${wlA(p[0], p[1])}<div class="k">${[kLine(p), E(p[4] || '')].filter(Boolean).join(' · ')}</div></div>`).join('')}</div>`;
    const w = n ? `<div class="w mo" role="button" aria-expanded="${!!on}" aria-label="${n} more at ${x.wt}" onclick="DMEET.more(event,'${E(k)}')">${x.wt}<small>+${n}<i class="${on ? 'up' : ''}"></i></small></div>` : `<div class="w">${x.wt}</div>`;
    return `<a class="lr" href="#e/${m.id}/dmw/${x.wt}">${w}${side(x.a, 'a')}<div class="x">VS</div>${side(x.b, 'b')}</a>${on ? `<div class="lx"><span></span>${col(A)}<span></span>${col(B)}</div>` : ''}`;
  }
  const lineup = (m, rows) => `<div class="lu">${rows.map(x => row(m, x)).join('')}</div>`;

  function dualPage(id, m) {
    const P = m.dmp, R = m.dmr;
    let h = scoreCard(m);
    if (!R) {
      h += metCards(m);
      h += P.w.length ? `<div class="dh2"><span>Projected lineup${P.g === 'g' ? ' · girls' : ''}</span></div>${lineup(m, P.w)}` : '<div class="dmmut">No results this season for either team yet.</div>';
      return head(id, m, 'Dual', 'dm', h);
    }
    const key = (i, n) => { const ro = P.t[i].ro, x = ro.find(r => r[2] === n) || ro.find(r => last(r[2]) === last(n) && r[2][0] === String(n)[0]); return x ? x[1] : null; };
    const wts = Object.keys(R.b).sort((a, b) => (parseInt(a) || 999) - (parseInt(b) || 999));
    let ta = 0, tb = 0;
    const rows = wts.map(w => {
      const [ws, ty, A, B] = R.b[w]; ta += +A[1] || 0; tb += +B[1] || 0;
      const nm = (s, x, i) => !x[0] ? `<span class="n lo">${ws === null ? '—' : 'Open'}</span>` : wlA(key(i, x[0]), short(x[0]), 'n' + (ws !== null && ws !== i ? ' lo' : ''));
      const tp = x => +x[1] ? `<div class="tp">+${x[1]}</div>` : '';
      const sc = /^(DEC|MD|TF|SV|TB|UTB)/i.test(ty || '') && (A[2] || B[2]) ? `${Math.max(A[2], B[2])}-${Math.min(A[2], B[2])}` : '';
      const lbl = TY[String(ty || '').toUpperCase()] || ty || '';
      return `<div class="lr res"><div class="w">${E(w)}</div><div class="p a">${nm(0, A, 0)}${tp(A)}</div><div class="r">${E([lbl, sc].filter(Boolean).join(' '))}<small>${ta}-${tb}</small></div><div class="p b">${nm(1, B, 1)}${tp(B)}</div></div>`;
    }).join('');
    h += `<div class="dh2"><span>Results</span><span>FloWrestling</span></div><div class="lu">${rows}</div>`;
    const left = P.w.filter(x => !R.b[x.wt]);
    if (left.length && !R.fin) h += `<div class="dh2"><span>Still to wrestle</span><span>projected</span></div>${lineup(m, left)}`;
    return head(id, m, 'Dual', 'dm', h);
  }

  // wrestlers both have wrestled (Neil, 2026-12-24; board Mockups/Duals/Common opponents - concept 1): his results on his side; this season, then Earlier seasons
  function commonOpp(m, x) {
    const [now, old] = x.c || [[], []], n = now.length + old.length; if (!n || !x.a || !x.b) return '';
    const yr = +(m.dmp.d || '').slice(0, 4), s0 = `${+(m.dmp.d || '').slice(5, 7) >= 8 ? yr : yr - 1}-08`, k = 'c-' + m.id + '-' + x.wt, on = OPEN.has(k);
    const day = d => d >= s0 ? md(d) : `${md(d)} ’${d.slice(2, 4)}`;
    const cell = L => `<div>${L.map(r => `<p${r[1] === 'L' ? ' class="l"' : ''}><b>${E(r[1])} · ${E(res(r[2], r[3]))}</b><small>${E(day(r[0]))}</small></p>`).join('')}</div>`;
    const row = o => `<div class="cr">${cell(o[3])}<div class="o">${wlA(o[0], o[1])}<small>${E(o[2])}</small></div>${cell(o[4])}</div>`;
    return `<div class="dh2"><span>Common opponents</span><span>${n}</span></div><div class="co"><div class="ch"><span>${E(last(x.a[1]))}</span><span>${E(last(x.b[1]))}</span></div>${now.map(row).join('')}${old.length ? `<div class="ce" role="button" aria-expanded="${on}" onclick="DMEET.more(event,'${E(k)}')">Earlier seasons <span>${old.length}</span><i class="${on ? 'up' : ''}"></i></div>${on ? old.map(row).join('') : ''}` : ''}</div>`;
  }
  // two wrestlers side by side: a dual's weight, or a potential matchup at a tournament (PM below)
  function matchBody(m, x, wt, lbl) {
    const P = m.dmp;
    const yr = +(P.d || '').slice(0, 4);
    const card = (p, i) => !p ? `<div><b class="nm">${E(P.t[i].s)}</b><span class="dtm">No one at ${E(wt)} this season</span></div>`
      : `<div>${wlA(p[0], p[1], 'nm')}<span class="dtm">${E([P.t[i].s, p[4]].filter(Boolean).join(' · '))}</span><div class="st"><div><small>SEASON</small><b>${E(p[2] || '–')}</b></div>${p[3] ? `<div><small>RANK</small><b>#${p[3]}</b></div>` : ''}</div>${p[5] ? `<span class="dtm">or ${wlA(p[5][0], p[5][1], 'dal')}</span>` : ''}</div>`;
    let h = `<div class="dh2"><span>${E(wt)} · ${lbl}</span><span></span></div><div class="mu">${card(x.a, 0)}${card(x.b, 1)}</div>`;
    if (x.h.length) {
      const aw = x.h.filter(r => r[2] === 0).length, bw = x.h.length - aw;
      h += `<div class="dh2"><span>Head to head</span><span>${aw === bw ? 'Tied' : E(last(aw > bw ? x.a[1] : x.b[1]))} ${Math.max(aw, bw)}-${Math.min(aw, bw)}</span></div><div class="hh">${x.h.map(r => `<div><small>${E(md(r[0], yr))}</small><span>${E(r[1])}</span><span class="wl">${E(last(r[2] === 0 ? x.a[1] : x.b[1]))} · ${E(res(r[3], r[4]))}</span></div>`).join('')}</div>`;
    }
    h += commonOpp(m, x);
    for (const p of [x.a, x.b]) if (p && p[6] && p[6].length)
      h += `<div class="lsub">${E(last(p[1]))} · last ${p[6].length}</div><div class="hh">${p[6].map(r => `<div><small>${E(md(r[0], yr))}</small><span><b>${E(r[5] || 'Forfeit')}</b>${r[6] ? ` · ${E(r[6])}` : ''}</span><span class="wl${r[2] === 'L' ? ' l' : ''}">${E(r[2])} · ${E(res(r[3], r[4]))}</span></div>`).join('')}</div>`;
    return h;
  }
  function weightPage(id, m, wt) {
    const P = m.dmp, x = P.w.find(r => r.wt === wt); if (!x) return dualPage(id, m);
    return head(id, m, wt, 'dm', matchBody(m, x, wt, 'projected'), [`e/${id}/dm`, 'Dual']);
  }

  function teamPage(id, m, i) {
    const T = m.dmp.t[i], yr = +(m.dmp.d || '').slice(0, 4), on = typeof followsT === 'function' && followsT(id, T.n);
    let h = `<div class="dmt"><div><b>${E(T.s)}</b>${T.n.replace(/,\s*[A-Z]{2}$/, '') !== T.s ? `<span>${E(T.n.replace(/,\s*[A-Z]{2}$/, ''))}</span>` : ''}</div><div class="r"><b>${E(T.rec)}</b><span>duals this season</span></div></div>
      <div class="pfb"><button class="${on ? 'on' : ''}" data-act="followteam" data-v="${E(T.n)}">${on ? '★ Following' : '☆ Follow team'}</button></div>`;
    if (T.du.length) h += `<div class="dh2"><span>Duals</span><span></span></div><div class="hh du">${T.du.map(d => `<div><small>${E(md(d[0], yr))}</small><b>${E(d[1])}</b><span class="wl${d[4] === 'L' ? ' l' : ''}">${E(d[4])} · ${d[2]}-${d[3]}</span></div>`).join('')}</div>`;
    if (T.ro.length) h += `<div class="dh2"><span>Wrestlers</span><span>season W–L · rank</span></div><div class="hh ro">${T.ro.map(r => `<a href="#wl/${encodeURIComponent(r[1])}" onclick="WL.ret=location.hash.slice(1)"><small>${r[0]}</small><b>${E(r[2])}</b><span>${E(r[3] || '')}</span><i>${r[4] ? '#' + r[4] : ''}</i></a>`).join('')}</div>`;
    return head(id, m, T.s, i ? 'tb' : 'ta', h);
  }

  function page(id, m, pg, rest) {
    if (!is(m)) return null;
    if (pg === 'dmw') return weightPage(id, m, rest[0]);
    if (pg === 'ta' || pg === 'tb') return teamPage(id, m, pg === 'ta' ? 0 : 1);
    if (pg !== 'dm') history.replaceState(null, '', `#e/${id}/dm`);
    return dualPage(id, m);
  }
  return { matchBody, more, is, load, tabs, state, page };
})();

// Potential matchups at a tournament before its brackets post (Neil, 2026-12-24: "Potential matchups in this screen?", "Pick a weight class then show the
// matchups", "collapsed?"; board Mockups/Potential matchups - concept 2). The Mac works out each entered team's likely wrestler per weight
// (/ev/<id>/r/pm, tools/matside_dualmeet.py field); the list is read only when the row is opened. A matchup is asked for when tapped (/wl "m:…").
const PM = (() => {
  let Y = null; // where the Event screen was when a matchup was opened, for the way back
  const got = {};
  const show = m => !!(m && m.pmOn && !Object.keys(m.br || {}).length);
  async function load(m) { // is there a list, and the list itself once the row is open
    if (Object.keys(m.br || {}).length) { m.pmOn = false; return; }
    try { const r = await FLO.potential(m.id, m.ui.pmO); m.pmOn = r.on; if (r.pm) m.pm = JSON.parse(JSON.stringify(r.pm).replace(/`/g, '’')); } catch (e) {}
  }
  async function need(m) { if (m.pmBusy) return; m.pmBusy = true; await load(m); m.pmBusy = false; m.pmTry = (m.pmTry || 0) + 1; if (route()[1] === m.id) render(); }
  const isFw = (P, r, g) => r[1] && (g.pid === r[1] || (g.pids || []).includes(r[1])) || (nameEq(r[2], fwPlain(g.name)) && teamEq(P.t[r[0]][0], g.team));
  const fwPlain = n => String(n || '').replace(/\s*\(\d+\)\s*$/, '');
  const follow = (P, r) => (Store.get().fw || []).find(g => isFw(P, r, g));
  function mine(P, w) { // whose matchups: the followed wrestler at this weight, else the followed team's
    const L = P.w[w] || [], i = L.findIndex(r => follow(P, r)); if (i >= 0) return i;
    const ft = Store.get().ft || []; return L.findIndex(r => ft.some(t => teamEq(t, P.t[r[0]][0])));
  }
  const wts = P => Object.keys(P.w).sort((a, b) => a - b);
  function weight(m) { // the weight picked, else a followed wrestler's, else the first
    const P = m.pm, W = wts(P); if (P.w[m.ui.pmW]) return m.ui.pmW;
    for (const g of Store.get().fw || []) { const w = W.find(x => P.w[x].some(r => isFw(P, r, g))); if (w) return w; }
    return W[0];
  }
  const pair = (P, w, i, j) => { const a = Math.min(i, j), b = Math.max(i, j), n = P.w[w].length; return { met: (P.x[w] || {})[`${a}-${b}`], co: parseInt((P.c[w] || '')[a * n - a * (a + 1) / 2 + (b - a - 1)], 36) || 0, flip: i > j }; };
  const MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const day = (d, P) => { const y = +P.d.slice(0, 4), s0 = `${+P.d.slice(5, 7) >= 8 ? y : y - 1}-08`; return `${MO[+d.slice(5, 7) - 1]} ${+d.slice(8, 10)}${d >= s0 ? '' : ` ’${d.slice(2, 4)}`}`; };
  const TY = { F: 'Fall', FOR: 'Forfeit', DEF: 'Default', INJ: 'Injury' };
  function who(P, r) {
    const g = follow(P, r), t = P.t[r[0]], c = g ? ` style="color:${g.color || 'var(--lblue)'}"` : '';
    return `<b class="n"${c}>${E(r[2])}</b><span>${[E(t[1]), E(r[5]), E(r[3]), r[4] ? `<i>#${r[4]}${t[2] ? ' ' + E(t[2]) : ''}</i>` : ''].filter(Boolean).join(' · ')}</span>`;
  }
  function list(m) {
    const P = m.pm, w = weight(m), L = P.w[w], me = mine(P, w), rest = L.map((r, i) => [r, i]).filter(x => x[1] !== me), all = m.ui.pmAll === w;
    const row = ([r, i]) => {
      if (me < 0) return `<a class="pr" href="${r[1] ? `#wl/${encodeURIComponent(r[1])}` : `#e/${m.id}/event`}" onclick="PM.leave()"><div>${who(P, r)}</div></a>`;
      const { met, co, flip } = pair(P, w, me, i); let q = co ? `<small>${co} common opp.</small>` : '';
      if (met) { const won = (met[0] === 'W') !== flip; q = `<b${won ? '' : ' class="l"'}>${won ? 'Won' : 'Lost'} · ${E([TY[met[1]] || met[1], met[2]].filter(Boolean).join(' '))}</b><small>${E(day(met[3], P))}</small>`; }
      return `<a class="pr" href="#e/${m.id}/pm/${w}/${encodeURIComponent(id(L[me]))}/${encodeURIComponent(id(r))}" onclick="PM.leave()"><div>${who(P, r)}</div><div class="q">${q}</div></a>`;
    };
    const wg = `<div class="wg">${wts(P).map(x => `<button class="${x === w ? 'on' : ''}" onclick="PM.pick('${E(m.id)}','${E(x)}')">${E(x)}</button>`).join('')}</div>`;
    const more = rest.length > 10 ? `<button class="pe" onclick="PM.all('${E(m.id)}','${E(w)}')">${all ? 'Show fewer' : `Show all ${rest.length}`}<i class="${all ? 'up' : ''}"></i></button>` : '';
    return `${wg}${me >= 0 ? `<div class="me">${who(P, L[me])}</div>` : ''}${(rest.length > 10 && !all ? rest.slice(0, 8) : rest).map(row).join('')}${more}`;
  }
  const id = r => r[1] || `${r[0]}|${r[2]}`;
  function card(m) {
    if (!show(m)) return '';
    const on = !!m.ui.pmO; if (on && !m.pm) need(m);
    if (Y && location.hash === Y[0]) { const y = Y[1]; Y = null; setTimeout(() => scTo(y), 0); }
    return `<div class="pmx${on ? ' on' : ''}"><button class="ph" aria-expanded="${on}" onclick="PM.open('${E(m.id)}')"><b>Potential matchups</b><i class="${on ? 'up' : ''}"></i></button>${on ? (m.pm ? list(m) : '<div class="pl">Loading…</div>') : ''}</div>`;
  }
  const M = x => model(x);
  function open(x) { const m = M(x); m.ui.pmO = !m.ui.pmO; if (m.ui.pmO) LOG('potential matchups', { event: m.info?.title }); render(); }
  function pick(x, w) { const m = M(x); m.ui.pmW = w; m.ui.pmAll = ''; render(); }
  function all(x, w) { const m = M(x); m.ui.pmAll = m.ui.pmAll === w ? '' : w; render(); }
  function leave() { Y = [location.hash, scY()]; WL.ret = location.hash.slice(1); }
  function page(ev, m, rest) { // one matchup: the dual matchup page's body
    const [w, ka, kb] = rest, back = [`e/${ev}/event`, 'Event'], out = b => shell({ ev: m.info.title, title: w, tabs: true, id: ev, active: 'event', back, body: `<div class="dmx">${b}</div>` });
    if (!m.pm) { if (Object.keys(m.br || {}).length || m.pmTry > 2) return out('<div class="dmmut">This matchup is no longer listed.</div>'); m.ui.pmO = true; need(m); return out('<div class="dmmut">Loading…</div>'); }
    const P = m.pm, L = P.w[w] || [], i = L.findIndex(r => id(r) === ka), j = L.findIndex(r => id(r) === kb);
    if (i < 0 || j < 0) return out('<div class="dmmut">This matchup is no longer listed.</div>');
    const k = `m:${ev}~${P.k}~${w}~${i}~${j}`, x = got[k], t = r => ({ s: P.t[r[0]][1] });
    if (!x) {
      got[k] = { busy: 1 };
      wlAsk({ id: k }).then(async r => { // 0 = the Mac has a newer list than this phone
        got[k] = r && r.m ? { x: JSON.parse(JSON.stringify(r.m).replace(/`/g, '’')) } : { err: 1 }; if (r && !r.m) await load(m);
        if (location.hash.startsWith(`#e/${ev}/pm/`)) render();
      });
    }
    const p = r => [r[1], r[2], r[3], r[4], r[5], 0, [], []];
    const full = x && x.x, body = DMEET.matchBody({ id: ev, dmp: { d: P.d, t: [t(L[i]), t(L[j])] } }, full ? { ...x.x, h: x.x.h || [], a: x.x.a, b: x.x.b } : { wt: w, a: p(L[i]), b: p(L[j]), h: [], c: [[], []] }, w, 'potential');
    return out(body + (full ? '' : x && x.err ? `<button class="btn" onclick="PM.again('${E(k)}')">Try again</button>` : '<div class="dmmut">Loading…</div>'));
  }
  const again = k => { delete got[k]; render(); };
  return { load, card, open, pick, all, leave, page, again };
})();
