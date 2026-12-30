// Dual meets (Neil, 2026-12-18: "keep its own tab bar, build it"; board Mockups/Duals/Dual meets - concept 1, preview and results).
// A Flo event with no brackets that the Mac has a lineup preview for (/ev/<id>/r/dmp, tools/matside_dualmeet.py): its own tab bar
// (My Events · Dual · team A · team B). Dual = both teams' dual records, last meetings and the projected lineup by weight; once Flo posts
// the dual's results (/r/dmr) the score and every weight's result. Tournaments and dual tournaments never reach this file (DMEET.is is false).
const DMEET = (() => {
  // a night of several duals (tri, quad, quint, a day of duals): the Mac's /r/dmn (one-app plan stage 2). It has its own tab bar (My Events · Tri | Quad | Quint | Duals · Teams)
  // a night of several duals (/r/dmn). Not one when the Mac wrote null there (brackets were posted: a tournament), nor while a two-team event
  // with a preview has no dual in yet (it stays the Dual page); two teams with two or more duals in is a night, and its dmr is its first dual
  const night = m => !!(m && m.dmn && Array.isArray(m.dmn.d) && Array.isArray(m.dmn.tm) && !Object.keys(m.br || {}).length && (m.dmn.d.length || !m.dmp));
  const is = m => !!(m && m.dmp && !Object.keys(m.br || {}).length) && !night(m); // a two-team dual meet, as before stage 2; big-screen My Events opens one inside its events column (wide.js asks this), so a night is not one
  const any = m => is(m) || night(m); // every event these pages draw
  const inPane = id => typeof WIDE !== 'undefined' && !!WIDE.paneId && WIDE.paneId() === String(id); // drawn inside that column: only a #wl/ link leaves it and comes back to the same place
  const bhref = (id, bk) => inPane(id) ? `#wl/v/${id}~${encodeURIComponent(bk)}` : `#e/${id}/db/${encodeURIComponent(bk)}`;
  const fix = v => JSON.parse(JSON.stringify(v).replace(/`/g, '’'));
  async function load(m) {
    if (Object.keys(m.br || {}).length || !FLO.dualMeet) return;
    try { const r = await FLO.dualMeet(m.id); if (r.p) m.dmp = JSON.parse(JSON.stringify(r.p).replace(/`/g, '’')); m.dmr = r.r && r.r.b && Object.keys(r.r.b).length ? JSON.parse(JSON.stringify(r.r).replace(/`/g, '’')) : null;
      if (r.n && Array.isArray(r.n.d) && Array.isArray(r.n.tm)) { m.dmn = fix(r.n); for (const k of Object.keys(m.dn || {})) await one(m, k); } else m.dmn = null; } catch (e) {} // a night: its list, and again the duals already opened
  }
  const tabs = m => night(m) ? [['dn', nk(m.dmn)], ['dnt', 'Teams']] : is(m) ? [['dm', 'Dual'], ['ta', m.dmp.t[0].s], ['tb', m.dmp.t[1].s]] : null;
  const state = m => any(m) && (night(m) ? m.dmn.fin : m.dmr && m.dmr.fin) ? 'final' : null;
  const live = m => night(m) ? m.dmn.d.length > 0 : !!m.dmr; // results are in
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
  // before: a school's name is never cut: its longest word is sized to its half of the card (--ww in em; app.css .dmh.nf), and it takes a second line when it has to
  const nfit = n => ` style="--ww:${(tww(n) / 1.07 * 1.02).toFixed(2)}"`;
  function scoreCard(m) {
    const P = m.dmp, R = m.dmr;
    if (R) {
      const [a, b] = [R.t, R.u], sa = +a[2] || 0, sb = +b[2] || 0, n = Object.keys(R.b).length;
      return `<div class="dmh"><div class="s sc${sb > sa && R.fin ? ' lo' : ''}"><div class="tx"><b>${E(P.t[0].s)}</b></div><span class="nn">${sa}</span></div>
        <div class="m"><b>${R.fin ? 'FINAL' : `${n} IN`}</b><span>${E(md(P.d).toUpperCase())}</span></div>
        <div class="s sc r${sa > sb && R.fin ? ' lo' : ''}"><div class="tx"><b>${E(P.t[1].s)}</b></div><span class="nn">${sb}</span></div></div>`;
    }
    const [t, d] = when(m);
    return `<div class="dmh nf"><a class="s" href="#e/${m.id}/ta"><b${nfit(P.t[0].s)}>${E(P.t[0].s)}</b><span>${E(P.t[0].rec)} duals</span></a>
      <div class="m"><b>${E(t)}</b><span>${E(d)}</span></div>
      <a class="s r" href="#e/${m.id}/tb"><b${nfit(P.t[1].s)}>${E(P.t[1].s)}</b><span>${E(P.t[1].rec)} duals</span></a></div>`;
  }
  function metCards(m) {
    const P = m.dmp, yr = +(P.d || '').slice(0, 4); if (!P.met.length) return '';
    const one = (x, lbl) => { const [d, , a, b] = x, w = a > b ? P.t[0].s : b > a ? P.t[1].s : 'Tied'; return `<div><small>${lbl}</small><b>${E(w)} ${Math.max(a, b)}-${Math.min(a, b)} · ${E(md(d, yr))}</b></div>`; };
    return `<div class="dmf${v2(P) ? ' v2' : ''}">${one(P.met[0], 'LAST MET')}${P.met[1] ? one(P.met[1], 'BEFORE THAT') : ''}</div>`;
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
    if (r2(R)) return dual2(id, m); // stage 2: the record's own order, team score after each bout, bout pages
    let h = scoreCard(m);
    if (!R) {
      h += metCards(m);
      if (v2(P)) { again(); return head(id, m, 'Dual', 'dm', h + lineup2(m)); } // stage 1: the Favored layout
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
    const row = o => `<div class="cr">${cell(o[3])}<div class="o">${m.lk ? wl2(m.lk, o[0], o[1], 'n') : wlA(o[0], o[1])}<small>${E(o[2])}</small></div>${cell(o[4])}</div>`;
    return `<div class="dh2"><span>Common opponents</span><span>${n}</span></div><div class="co"><div class="ch"><span>${E(last(x.a[1]))}</span><span>${E(last(x.b[1]))}</span></div>${now.map(row).join('')}${old.length ? `<div class="ce" role="button" aria-expanded="${on}" onclick="DMEET.more(event,'${E(k)}')">Earlier seasons <span>${old.length}</span><i class="${on ? 'up' : ''}"></i></div>${on ? old.map(row).join('') : ''}` : ''}</div>`;
  }
  // two wrestlers side by side: a dual's weight, or a potential matchup at a tournament (PM below)
  function matchBody(m, x, wt, lbl) {
    if (x && x.x) return match2(m, x, wt, lbl); // stage 1: the comparison table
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

  // ======== Stage 1 of ONE-APP-PLAN.md (2026-12-28; Neil: "The one with the favored option seems to be the better version", "Two data sources need to become one").
  // A preview with v 2 (fv, and each weight's f and x; tools/matside_dualmeet.py) is drawn in the Favored layout: the switch, the tally, the projected score, each
  // wrestler's record, grade and class rank, +N; at a weight, the comparison table, then head to head, common opponents and each column's latest results.
  // The same functions draw the team section's lineups from the Mac's m_lineups pieces (team.js; its own links ride in m.lk). A preview without the new fields
  // is drawn by the code above, unchanged, so the app and the Mac can go live in either order.
  const v2 = P => !!(P && P.v >= 2 && P.fv);
  const favOn = () => { try { return localStorage.getItem('msl_tmfav') !== '0'; } catch (e) { return true; } }; // one switch for every lineup, kept on the device
  function fav(ev) { if (ev) { ev.preventDefault(); ev.stopPropagation(); } try { localStorage.setItem('msl_tmfav', favOn() ? '0' : '1'); } catch (e) {} render(true); }
  const toggle = k => { OPEN.has(k) ? OPEN.delete(k) : OPEN.add(k); render(true); };
  // back to the same place: where a v 2 page of an event was when a row or a name on it was tapped; put back when the way back arrives at that address
  const AT = {};
  const leave = () => { AT[location.hash] = scY(); };
  addEventListener('hashchange', () => { const h = location.hash, q = h.split('/'); for (const k in AT) if (k !== h && !h.startsWith('#wl/') && !(q[0] === '#e' && q[2] === 'dmw' && k.split('/')[1] === q[1])) delete AT[k]; });
  const again = () => { const h = location.hash; if (h in AT) { const y = AT[h]; delete AT[h]; setTimeout(() => scTo(y), 0); } };
  // the event's own links; the team section passes its own (m.lk): wt a weight's row, pick the weight picker, more the +N, fav the switch, wa a wrestler's name
  // (key, name, side), oa an opponent in a results list (name, team), nm a shown name
  const ixSpec = (n, t) => ['e:', '', n, t].join('~').slice(0, 80); // the Mac's lookup by the same full name on the same team, never a guess (team.js asks the same)
  const lkEv = id => ({ wt: w => ` href="#e/${E(id)}/dmw/${E(w)}" onclick="DMEET.leave()"`, pick: w => ` href="#e/${E(id)}/dmw/${E(w)}" onclick="location.replace(this.href);return false"`,
    more: k => ` onclick="DMEET.more(event,'${E(k)}')"`, fav: ' onclick="DMEET.fav(event)"',
    wa: k => (k ? ` href="#wl/${encodeURIComponent(k)}" onclick="DMEET.leave();WL.ret=location.hash.slice(1)"` : ''),
    oa: (n, t) => (n && t ? ` href="#wl/${encodeURIComponent(ixSpec(n, t))}" onclick="DMEET.leave();WL.ret=location.hash.slice(1)"` : '') });
  const nm2 = (L, n) => (L.nm ? L.nm(n) : n);
  const wl2 = (L, k, n, cls, i) => { const a = L.wa(k, n, i); return a ? `<a class="${cls}"${a}>${E(nm2(L, n))}</a>` : `<span class="${cls}">${E(nm2(L, n))}</span>`; };
  // a followed wrestler's name carries his color, as on every list (the app-wide follow: his Flo id, else the same name and team)
  const folA = (p, t) => { let g = null; try { g = (Store.get().fw || []).find(wlIs([p[0]], p[1], t)); } catch (e) {} if (!g) return ''; const c = g.color && typeof WCOLORS !== 'undefined' && WCOLORS.some(w => w[1] === g.color) ? g.color : ''; return ` class="fol"${c ? ` style="color:${E(c)}"` : ''}`; };
  const sub2 = (P, p, i) => [p[2], p[4], p[3] ? `#${p[3]}${P.t[i].c ? ' ' + P.t[i].c : ''}` : ''].filter(Boolean).map(E).join(' · '); // record · grade · rank in his class
  // one weight of a lineup as the lineup page draws it (the weight, both cells, the Favored mark): a wrestler's Matchups view in a team section (team.js)
  function cells(m, wt) {
    const P = m.dmp, on = favOn(), L = m.lk || {}, x = P.w.find(r => String(r.wt) === String(wt)); if (!x) return '';
    const cell = (p, i) => { if (!p) return '<div class="flc no"><b>No one</b></div>'; const f = on && x.f && x.f[0] === 'ab'[i] ? ' f' + (x.f[1] === 's' ? ' slt' : '') : '';
      return `<div class="flc${f}"><b${folA(p, P.t[i].n)}>${E(nm2(L, p[1]))}</b><span>${sub2(P, p, i)}</span></div>`; };
    return `<div class="flw">${E(x.wt)}</div>${cell(x.a, 0)}${cell(x.b, 1)}`;
  }
  // a team's own page body (app.js wlTeamBody) for a dual's team tabs, from the Mac's answer about the team (t:<name>, what #wl/t/<name> asks). null until the
  // answer is in and when it is the older shape: the tab then draws what it always drew
  function tmOf(n) {
    if (typeof WL === 'undefined' || typeof wlTeamBody !== 'function' || !n) return null; WL.tp = WL.tp || {};
    if (!(n in WL.tp)) { WL.tp[n] = undefined; wlAskQ({ id: 't:' + String(n).replace(/,\s*NC$/, '').slice(0, 78) }) /* the index names an NC school without its state */.then(r => { WL.tp[n] = r ? (r.tm || 0) : null; if (!r) setTimeout(() => { if (WL.tp[n] === null) delete WL.tp[n]; }, 15000); if (route()[0] === 'e' || (typeof WIDE !== 'undefined' && WIDE.paneId && WIDE.paneId())) soft(); }); }
    const v = WL.tp[n]; return v && v.v === 2 && v.ro && ((v.ro.b || []).length || (v.ro.g || []).length) ? v : null;
  }
  const tmB = (tv, g, ek, dual) => `<div class="wlt2">${wlTeamBody(tv, { g: g === 'g' ? 'g' : 'b', key: ek, oc: 'WL.ret=location.hash.slice(1)', dual })}</div>`;
  function lineup2(m) {
    const P = m.dmp, F = P.fv, on = favOn(), L = m.lk || lkEv(m.id), [A, B] = P.t, [fa, fb, fe] = F.t || [0, 0, 0], [pa, pb] = F.pj || [0, 0];
    const wts = F.wts && F.wts.length ? F.wts : P.w.map(x => x.wt);
    const one = (t, v, hi) => `<${hi ? 'b' : 'i'}>${E(t.s)}&nbsp;${E(v)}</${hi ? 'b' : 'i'}>`; // a team and its figure stay together; a line too long for the row breaks between teams (Northwest Guilford @ West Forsyth, 2026-12-29)
    const facts = (on ? `<div><small>FAVORED</small><span>${one(A, fa, fa > fb)} · ${one(B, fb, fb > fa)} · <i>Even&nbsp;${E(fe)}</i></span></div><div><small>PROJECTED</small><span>${one(A, pa, pa > pb)} · ${one(B, pb, pb > pa)}</span></div>` : '')
      + (F.open ? `<div><small>OPEN WEIGHTS</small><span>${E(F.open)} of ${wts.length}</span></div>` : '');
    const cell = (p, i, x) => { if (!p) return '<div class="flc no"><b>No one</b></div>';
      const f = on && x.f && x.f[0] === 'ab'[i] ? ' f' + (x.f[1] === 's' ? ' slt' : '') : '';
      return `<div class="flc${f}"><b${folA(p, P.t[i].n)}>${E(nm2(L, p[1]))}</b><span>${sub2(P, p, i)}</span></div>`; };
    const col = (R, i) => `<div>${R.map(p => `<div class="p">${wl2(L, p[0], p[1], 'n', i)}<div class="k">${sub2(P, p, i)}</div></div>`).join('')}</div>`;
    const rows = wts.map(w => { const x = P.w.find(r => String(r.wt) === String(w)); if (!x) return `<div class="flr"><div class="flw">${E(w)}</div>${cell(null)}${cell(null)}</div>`;
      const RA = rest(x.a), RB = rest(x.b), n = RA.length + RB.length, k = m.id + '-' + x.wt, op = n && OPEN.has(k);
      const wc = n ? `<div class="flw mo" role="button" aria-expanded="${!!op}" aria-label="${n} more at ${E(x.wt)}"${L.more(k)}>${E(x.wt)}<small>+${n}<i class="${op ? 'up' : ''}"></i></small></div>` : `<div class="flw">${E(x.wt)}</div>`;
      return `<a class="flr"${L.wt(x.wt)}>${wc}${cell(x.a, 0, x)}${cell(x.b, 1, x)}</a>${op ? `<div class="flx"><span></span>${col(RA, 0)}${col(RB, 1)}</div>` : ''}`; }).join('');
    return `<div class="dh2"><span>Projected lineup${P.g === 'g' ? ' · girls' : ''}</span><button class="flsw${on ? ' on' : ''}" role="switch" aria-checked="${on}"${L.fav}><i></i>Favored</button></div>${facts ? `<div class="flfx">${facts}</div>` : ''}`
      + `<div class="flh"><span>WT</span><span>${E(A.s)}</span><span>${E(B.s)}</span></div><div class="fll">${rows}</div>`;
  }
  // the team section's lineup page: the same card, last meetings and lineup (the card's sides open what the team section says; its time is the team schedule's)
  function lineupBody(m) {
    const P = m.dmp, [t, d] = m.when || when(m), L = m.lk || {}, s = (i, r) => { const a = L.team ? L.team(i) : ` href="#e/${E(m.id)}/${i ? 'tb' : 'ta'}"`, tag = a ? 'a' : 'div'; return `<${tag} class="s${r}"${a}><b${nfit(P.t[i].s)}>${E(P.t[i].s)}</b><span>${E(P.t[i].rec)} duals</span></${tag}>`; };
    return `<div class="dmh nf">${s(0, '')}<div class="m"><b>${E(t)}</b><span>${E(d)}</span></div>${s(1, ' r')}</div>` + metCards(m) + lineup2(m);
  }
  const f1 = v => Number(v).toFixed(1), sg = v => (v > 0 ? '+' : '') + Number(v).toFixed(1);
  const CROWS = [['School', 'school'], ['Grade', 'gr'], ['Record', 'rec'], ['Pin · TF · MD', 'ptm'], ['Bonus', 'bon'], ['Win %', 'win'], ['Adj. win %', 'adj'], ['Best 3 wins', 'top3'], ['Head-to-head', 'h2h'], ['RW score', 'sc'], ['Rank', 'rank'], ['All-Am.', 'aa']];
  // a word's width in em in the page's own font, measured once per word (a canvas, at 10px: the system font is set wider at small sizes); .64 em a letter where it can't be measured
  const EMW = {};
  const emw = (w, wt) => {
    const k = wt + w;
    if (EMW[k] == null || EMW._f !== fontIn()) {
      if (EMW._f !== fontIn()) { for (const q in EMW) delete EMW[q]; EMW._f = fontIn(); }
      try { const c = emw.c || (emw.c = document.createElement('canvas').getContext('2d')); c.font = `${wt} 10px ${getComputedStyle(document.body).fontFamily}`; EMW[k] = c.measureText(w).width / 10 || w.length * .64; } catch (e) { EMW[k] = w.length * .64; }
    }
    return EMW[k];
  };
  const fontIn = () => { try { return document.fonts && document.fonts.check('700 13px Inter') ? 1 : 0; } catch (e) { return 0; } };
  function match2(m, x, wt, lbl) {
    const P = m.dmp, yr = +(P.d || '').slice(0, 4), on = favOn(), L = m.lk || lkEv(m.id), VA = (x.x && x.x.a) || [], VB = (x.x && x.x.b) || [];
    const s0 = `${+(P.d || '').slice(5, 7) >= 8 ? yr : yr - 1}-08`, day = d => (d >= s0 ? md(d) : `${md(d)} ’${String(d).slice(2, 4)}`);
    const PA = x.a ? [x.a].concat(rest(x.a)) : [], PB = x.b ? [x.b].concat(rest(x.b)) : []; // each side: the likely starter, then everyone else at the weight, as the columns list them
    const M = (document.documentElement.clientWidth || 400) < 350 ? 3 : 4; // columns: four, three on the narrowest phones (a name must fit its column)
    const nb0 = Math.min(VB.length, PB.length, M - 2 || 1), na = Math.min(VA.length, PA.length, M - nb0), nb = Math.min(VB.length, PB.length, M - na);
    // up to four columns; the two likely starters sit side by side in the middle
    const cols = [].concat(PA.slice(0, na).map((p, j) => ({ p, v: VA[j] || [], i: 0, st: !j })), PB.slice(0, nb).map((p, j) => ({ p, v: VB[j] || [], i: 1, st: !j })));
    const val = (c, k) => { const p = c.p, v = c.v, t = P.t[c.i] || {}, whole = v[10] === 1, w = parseInt(p[2], 10) || 0;
      return { gr: p[4], rec: p[2], ptm: whole ? `${v[6] || 0} · ${v[7] || 0} · ${v[8] || 0}` : '', bon: whole && w && v[9] != null ? v[9] + '%' : '', win: v[1] != null ? f1(v[1]) : '', adj: v[2] != null ? f1(v[2]) : '', top3: v[3] != null ? f1(v[3]) : '',
        h2h: v[4] != null ? sg(v[4]) : '', sc: v[0] != null ? Number(v[0]).toFixed(3) : '', rank: p[3] ? `#${p[3]}${t.c ? ' ' + t.c : ''}` : '', aa: v[5] === true ? 'Yes' : v[5] || '' }[k]; };
    const fcl = c => (on && c.st && x.f && x.f[0] === 'ab'[c.i] ? ' f' + (x.f[1] === 's' ? ' slt' : '') : ''), sep = (c, j) => (j && c.i !== cols[j - 1].i ? ' sp' : '');
    const ww = (t, wt) => (Math.max(2.2, ...String(t || '').replace(/-/g, '- ').split(/\s+/).filter(Boolean).map(w => emw(w, wt))) * 1.05).toFixed(2); // the longest word, in em: a name is sized so that it fits its column (app.css .cpn b, .fit)
    const hdr = `<div class="cpr ch"><span></span>${cols.map((c, j) => { const a = L.wa(c.p[0], c.p[1], c.i), tag = a ? 'a' : 'i', n = nm2(L, c.p[1]); return `<${tag} class="cpn${fcl(c)}${sep(c, j)}" style="--ww:${ww(n, 700)}"${a}><b${folA(c.p, (P.t[c.i] || {}).n)}>${E(n)}</b><small>${c.st ? 'likely' : 'or'}</small></${tag}>`; }).join('')}</div>`;
    // School: one cell across each team's columns
    const school = [0, 1].map(i => { const n = cols.filter(c => c.i === i).length, v = (P.t[i] || {}).s || '–'; return n ? `<i class="fit${i && cols[0].i === 0 ? ' sp' : ''}" style="grid-column:span ${n};--sp:${n};--ww:${ww(v, 400)}">${E(v)}</i>` : ''; }).join('');
    const tr = CROWS.map(([t, k]) => `<div class="cpr"><span>${t}</span>${k === 'school' ? school : cols.map((c, j) => `<i${sep(c, j) ? ' class="sp"' : ''}>${E(val(c, k) || '–')}</i>`).join('')}</div>`).join('');
    const wts = P.fv && P.fv.wts;
    let h = (wts && L.pick ? `<div class="wpk">${wts.map(w => `<a${String(w) === String(wt) ? ' class="on"' : ''}${L.pick(w)}>${E(w)}</a>`).join('')}</div>` : `<div class="dh2"><span>${E(wt)} · ${lbl}</span><span></span></div>`)
      + (cols.length ? `<div class="cpt n${cols.length}">${hdr}${tr}</div>` : `<div class="dmmut">No one at ${E(wt)}</div>`);
    if (x.h && x.h.length && x.a && x.b) {
      const aw = x.h.filter(r => r[2] === 0).length, bw = x.h.length - aw;
      h += `<div class="dh2"><span>Head to head</span><span>${aw === bw ? 'Tied' : E(last(aw > bw ? x.a[1] : x.b[1]))} ${Math.max(aw, bw)}-${Math.min(aw, bw)}</span></div><div class="hh">${x.h.map(r => `<div><small>${E(day(r[0]))}</small><span>${E(r[1])}</span><span class="wl">${E(last(r[2] === 0 ? x.a[1] : x.b[1]))} · ${E(res(r[3], r[4]))}</span></div>`).join('')}</div>`;
    }
    h += commonOpp(m, x);
    // each column's latest results: the first team's starter, then the other team's most likely wrestler, then the remaining columns in column order (Neil, 2026-12-28:
    // "sorted with the most likely opponent first"); each one's bouts in the order wrestled. The event's name loses a year at its start or end: the date is on the row.
    const evn = s => { const t = String(s || '').replace(/^\s*(?:19|20)\d\d\s+/, '').replace(/\s+(?:19|20)\d\d\s*$/, ''); return t || s; };
    for (const c of cols.filter(c => c.st).concat(cols.filter(c => !c.st))) { const R = c.v[11] || []; if (!R.length) continue;
      h += `<div class="dh2 rch"><span>${wl2(L, c.p[0], c.p[1], 'rcn', c.i)}</span><span>last ${R.length}</span></div><div class="rcl">${R.map(r => { const a = r[5] && L.oa ? L.oa(r[5], r[6]) : '', tag = a ? 'a' : 'div';
        return `<${tag} class="rcr${r[2] === 'L' ? ' lo' : ''}"${a}><span class="rcw">${E(r[2])}</span><span class="rco"><b>${E(r[5] ? nm2(L, r[5]) : 'Forfeit')}</b><span>${[r[6], evn(r[1])].filter(Boolean).map(E).join(' · ')}</span></span><span class="rcs">${E(res(r[3], r[4]))}<small>${E(day(r[0]))}</small></span></${tag}>`; }).join('')}</div>`; }
    const also = [].concat(PA.slice(na).map(p => [p, 0]), PB.slice(nb).map(p => [p, 1]));
    if (also.length) h += `<div class="dh2"><span>Also at ${E(wt)}</span><span></span></div><div class="rcl">${also.map(([p, i]) => { const a = L.wa(p[0], p[1], i), tag = a ? 'a' : 'div';
      return `<${tag} class="rcr"${a}><span class="rcw"></span><span class="rco"><b>${E(nm2(L, p[1]))}</b><span>${[(P.t[i] || {}).s, p[4]].filter(Boolean).map(E).join(' · ')}</span></span><span class="rcs">${E(p[2] || '')}</span></${tag}>`; }).join('')}</div>`;
    return h;
  }
  function weightPage(id, m, wt) {
    const P = m.dmp; let x = P.w.find(r => r.wt === wt); if (!x && v2(P) && (P.fv.wts || []).includes(wt)) x = { wt, a: null, b: null, h: [], c: [[], []], x: { a: [], b: [] } };
    if (!x) return dualPage(id, m);
    if (x.x) again();
    return head(id, m, wt, 'dm', matchBody(m, x, wt, 'projected'), [`e/${id}/dm`, 'Dual']);
  }

  function teamPage(id, m, i) {
    if (r2(m.dmr) && m.dmr.fin) return team2(id, m, i);
    const T = m.dmp.t[i], yr = +(m.dmp.d || '').slice(0, 4), on = typeof followsT === 'function' && followsT(id, T.n);
    let h = `<div class="dmt"><div><b>${E(T.s)}</b>${T.n.replace(/,\s*[A-Z]{2}$/, '') !== T.s ? `<span>${E(T.n.replace(/,\s*[A-Z]{2}$/, ''))}</span>` : ''}</div><div class="r"><b>${E(T.rec)}</b><span>duals this season</span></div></div>
      <div class="pfb"><button class="${on ? 'on' : ''}" data-act="followteam" data-v="${E(T.n)}">${on ? '★ Following' : '☆ Follow team'}</button></div>`;
    const tv = tmOf(T.n); if (tv) return head(id, m, T.s, i ? 'tb' : 'ta', h + tmB(tv, m.dmp.g, `e${id}${i}`, false)); // stage 4: the one team page's body (roster, duals) in place of the two lists
    if (T.du.length) h += `<div class="dh2"><span>Duals</span><span></span></div><div class="hh du">${T.du.map(d => `<div><small>${E(md(d[0], yr))}</small><b>${E(d[1])}</b><span class="wl${d[4] === 'L' ? ' l' : ''}">${E(d[4])} · ${d[2]}-${d[3]}</span></div>`).join('')}</div>`;
    if (T.ro.length) h += `<div class="dh2"><span>Wrestlers</span><span>season W–L · rank</span></div><div class="hh ro">${T.ro.map(r => `<a href="#wl/${encodeURIComponent(r[1])}" onclick="WL.ret=location.hash.slice(1)"><small>${r[0]}</small><b>${E(r[2])}</b><span>${E(r[3] || '')}</span><i>${r[4] ? '#' + r[4] : ''}</i></a>`).join('')}</div>`;
    return head(id, m, T.s, i ? 'tb' : 'ta', h);
  }


  // ======== One-app plan, stage 2: results and bouts from MatSideLIVE's own records ========
  // /r/dmr version 2 (a two-team dual), /r/dmn + /r/dn_<k> (a night of several duals) and the "v:" scorebook answer; a version 1 dmr keeps the page it had.
  const r2 = R => !!(R && R.v >= 2 && Array.isArray(R.sq) && R.b);
  const sn = n => String(n || '').replace(/,\s*[A-Z]{2}$/, '').replace(/\s+(?:Senior\s+)?High School$/i, '').trim() || String(n || ''); // a team as cards and headings name it
  const UC = c => String(c || '').toUpperCase(), enc = encodeURIComponent;
  const nk = N => ({ 3: 'Tri', 4: 'Quad', 5: 'Quint' })[(N.tm || []).length] || 'Duals';
  const TY2 = { ...TY, FALL: 'Fall', FF: 'Forfeit', 'M FOR': 'Med. forfeit', MFF: 'Med. forfeit', NC: 'No contest' };
  const how2 = x => { const T = UC(x[1]).trim(), A = x[2], B = x[3], sc = /^(DEC|MD|TF|SV|TB|UTB)/.test(T) && (+A[2] || +B[2]) ? `${Math.max(+A[2] || 0, +B[2] || 0)}-${Math.min(+A[2] || 0, +B[2] || 0)}` : '';
    return [TY2[T] || x[1] || '', sc, /^F(ALL)?$/.test(T) && x[5] ? x[5] : ''].filter(Boolean).join(' '); }; // a fall carries its time
  // who a results row names: the team's roster row when it is the same wrestler (Flo's "Emilio Jose Abreu Jaquez" is the roster's "Emilio Abreu"), else
  // Flo's name; the name opens his profile (the roster's record, or the same name with a bout at this event). A night has no roster: Flo's names.
  const nw = n => String(n || '').toLowerCase().replace(/[^a-z\s-]/g, '').split(/[\s-]+/).filter(Boolean);
  function who(m, R, i, n) {
    const two = !night(m) && !!m.dmp && m.dmr === R, ro = (two && m.dmp.t[i] && m.dmp.t[i].ro) || [], a = nw(n), al = a[a.length - 1];
    const x = ro.find(r => r[2] === n) || ro.find(r => { const b = nw(r[2]), bl = b[b.length - 1]; return !!b.length && b[0] === a[0] && (bl === al || a.includes(bl) || b.includes(al)); });
    const name = x ? x[2] : (R && R.nm && R.nm[n]) || n, w = String(name).trim().split(/\s+/); // R.nm {Flo's name: the roster's}: a night has no roster in the page, so the Mac would send it (not in the contract yet)
    return { k: x && x[1] ? x[1] : ['e:' + m.id, '', n, two ? m.dmp.t[i].n : (i ? R.u : R.t)[0]].join('~').slice(0, 80), n: name, f: w.length > 1 ? w[0] : '', l: w.length > 1 ? w.slice(1).join(' ') : name };
  }
  const noW = ty => /^(FOR|FF|DFF|M FOR|MFF)$/.test(UC(ty).trim()) ? 'Open' : '—'; // a side with no wrestler: the weight was open (a forfeit), or Flo names no one
  const pA = (p, cls) => `<a class="${cls}" href="#wl/${enc(p.k)}" onclick="WL.ret=location.hash.slice(1)">${E(p.n)}</a>`;
  const wts2 = R => R.sq.filter(w => R.b[w]).concat(Object.keys(R.b).filter(w => !R.sq.includes(w)));
  const bkey = (R, w) => R.b[w][4] || (R.k ? `${R.k}~${w}` : '');
  // a name is sized so that its longest word fits its column (app.css .sbw.fit, .dmh.d2): the word's width in em, measured here
  const lw = (t, wt) => (Math.max(1.5, ...String(t || '').replace(/-/g, '- ').split(/\s+/).filter(Boolean).map(w => emw(w, wt))) * 1.06).toFixed(2);
  const EMC = {};
  const emc = w => { let f = 0; try { f = document.fonts && document.fonts.check("700 10px 'Barlow Condensed'") ? 1 : 0; } catch (e) {} const k = f + w;
    if (EMC[k] == null) { try { const c = emc.c || (emc.c = document.createElement('canvas').getContext('2d')); c.font = "700 10px 'Barlow Condensed', 'Arial Narrow', sans-serif"; EMC[k] = c.measureText(w).width / 10 || w.length * .5; } catch (e) { EMC[k] = w.length * .5; } }
    return EMC[k]; };
  const tww = n => Math.max(1.5, ...String(n || '').toUpperCase().replace(/-/g, '- ').split(/\s+/).filter(Boolean).map(emc)) * 1.07; // a team name's longest word, in em
  const tfit = (n, sc) => { const s = String(n || ''); return `--ww:${tww(s).toFixed(2)};--cap:${s.length > 14 ? 15 : s.length > 9 ? 17 : 20}px;--sw:${String(sc).length * 18 + 1}px`; };
  // the score card of a dual with results: team and score either side; FINAL or the bouts in, a line (the day, or the round), bouts won (no falls: Neil, 2026-12-29)
  function board(R, names, line) {
    const sa = +R.t[2] || 0, sb = +R.u[2] || 0, rows = Object.values(R.b || {}), n = R.b ? rows.length : +R.n || 0, bw = R.w || [0, 1].map(i => rows.filter(x => x[0] === i).length);
    const side = (nm, sc, lo, r) => `<div class="s sc${r ? ' r' : ''}${lo ? ' lo' : ''}"><div class="tx"><b style="${tfit(nm, sc)}">${E(nm)}</b></div><span class="nn">${sc}</span></div>`;
    return `<div class="dmh d2${Math.max(tww(names[0]), tww(names[1])) > 5.4 ? ' lw' : ''}">${side(names[0], sa, sb > sa && R.fin)}<div class="m"><b>${R.fin ? 'FINAL' : `${n} IN`}</b>${line ? `<span>${E(line)}</span>` : ''}<span class="bw">BOUTS ${+bw[0] || 0}-${+bw[1] || 0}</span></div>${side(names[1], sb, sa > sb && R.fin, 1)}</div>`;
  }
  // every weight's result in the lineup page's columns (Neil, 2026-12-29: "put the result to the far right and left align the wreslter names to be similar
  // to this screen"; no team points on a row): WT, each team's wrestler by his full name (it opens his profile; a long name takes a second line), the winner
  // bright and the loser dimmed, then the result (it opens the bout) in a last column of one width. The team score after a bout shows under its result only
  // when the record says the order wrestled is known (ow 1: sq is that order, row 6 the score after each bout); it is never counted down the weights (Neil:
  // "all duals dont go lightest to heaviest"). Flo's adjustment last: its figure under the team it went to.
  // WINTINT: the winner's cell carries the lineup page's Favored edge and tint (Neil, 2026-12-29: "i like the highlight to the winner"); never an Open or dash cell, never a double forfeit
  const WINTINT = true;
  // a wrestler's name on two lines, the first name over the rest (Neil, 2026-12-29: "every rwo is two lines. first name over last"); a one-word name stays one line
  const n2 = n => { n = String(n || '').trim(); const k = n.indexOf(' '); return k < 0 ? E(n) : E(n.slice(0, k)) + '<br>' + E(n.slice(k + 1)); };
  const pN = (p, lo) => `<a${lo ? ' class="lo"' : ''} href="#wl/${enc(p.k)}" onclick="WL.ret=location.hash.slice(1)">${n2(p.n)}</a>`;
  function resRows(id, m, R, names) {
    const ow = R.ow === 1;
    const cell = (x, i) => { const s = x[2 + i], won = x[0] === i; if (!s || !s[0]) return `<div class="flc no"><b>${noW(x[1])}</b></div>`;
      return `<div class="flc${won ? ' win' : ''}"><b>${pN(who(m, R, i, s[0]), x[0] !== null && !won)}</b></div>`; };
    const rows = wts2(R).map(w => { const x = R.b[w], run = ow && Array.isArray(x[6]) ? x[6] : null, bk = bkey(R, w), hw = how2(x);
      const txt = `<b${/\d/.test(hw) ? '' : ' class="tw"'}>${E(hw)}</b>${run ? `<small>${+run[0] || 0}-${+run[1] || 0}</small>` : ''}`;
      return `<div class="flr"><div class="flw">${E(w)}</div>${cell(x, 0)}${cell(x, 1)}${bk ? `<a class="flq${x[7] === 1 ? ' mv' : ''}" href="${bhref(id, bk)}">${txt}</a>` : `<div class="flq">${txt}</div>`}</div>`; }).join('');
    const A = Array.isArray(R.adj) && (+R.adj[0] || +R.adj[1]) ? R.adj : null, fig = i => `<div class="flc aj">${A && +A[i] ? `<b>${+A[i]}</b>` : ''}</div>`;
    const adj = A ? `<div class="flr adj"><div class="flw">ADJ</div>${fig(0)}${fig(1)}<div class="flq"><b class="tw">Team points</b>${ow ? `<small>${+R.t[2] || 0}-${+R.u[2] || 0}</small>` : ''}</div></div>` : '';
    return `<div class="flh rs"><span>WT</span><span>${E(names[0])}</span><span>${E(names[1])}</span><span class="rh">Result${ow ? '<small>Team score</small>' : ''}</span></div><div class="fll rs${ow ? ' ow' : ''}${WINTINT ? ' wtint' : ''}">${rows}${adj}</div>`;
  }
  // the weights still to come of a dual under way: the lineup page's own rows (each side's likely wrestler, his record, grade and rank; the row opens the
  // matchup, +N under the weight opens everyone else at it), with the result column left empty so they line up with the results above
  function stRows(m, rows) {
    const P = m.dmp, L = m.lk || lkEv(m.id);
    const cell = (p, i) => p ? `<div class="flc"><b${folA(p, P.t[i].n)}>${n2(nm2(L, p[1]))}</b><span>${sub2(P, p, i)}</span></div>` : '<div class="flc no"><b>No one</b></div>';
    const col = (X, i) => `<div>${X.map(p => `<div class="p">${wl2(L, p[0], p[1], 'n', i)}<div class="k">${sub2(P, p, i)}</div></div>`).join('')}</div>`;
    return `<div class="fll rs st">${rows.map(x => { const RA = rest(x.a), RB = rest(x.b), n = RA.length + RB.length, k = m.id + '-' + x.wt, op = n && OPEN.has(k);
      const wc = n ? `<div class="flw mo" role="button" aria-expanded="${!!op}" aria-label="${n} more at ${E(x.wt)}"${L.more(k)}>${E(x.wt)}<small>+${n}<i class="${op ? 'up' : ''}"></i></small></div>` : `<div class="flw">${E(x.wt)}</div>`;
      return `<a class="flr"${L.wt(x.wt)}>${wc}${cell(x.a, 0)}${cell(x.b, 1)}<div class="flq"></div></a>${op ? `<div class="flx"><span></span>${col(RA, 0)}${col(RB, 1)}<span></span></div>` : ''}`; }).join('')}</div>`;
  }
  const floA = id => `<div class="mut dfl"><a href="https://www.flowrestling.org/events/${E(id)}/results" target="_blank" rel="noopener">Open on FloWrestling ›</a></div>`;
  const dayOf = m => { const s = m.info && m.info.start && new Date(m.info.start); return s && !isNaN(s) ? s.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }).toUpperCase() : ''; };
  // a two-team dual with a version 2 record
  function dual2(id, m) {
    const P = m.dmp, R = m.dmr, names = [P.t[0].s, P.t[1].s];
    let h = board(R, names, md(P.d).toUpperCase()) + resRows(id, m, R, names);
    const left = P.w.filter(x => !R.b[x.wt]);
    if (left.length && !R.fin) h += `<div class="dh2"><span>Still to wrestle</span><span>projected</span></div>${stRows(m, left)}`;
    return head(id, m, 'Dual', 'dm', h + floA(id));
  }
  // a team's tab once its dual is final: who wrestled at each weight and how it went, then its duals; no roster (Neil, 2026-12-27)
  function team2(id, m, i) {
    const T = m.dmp.t[i], R = m.dmr, yr = +(m.dmp.d || '').slice(0, 4), on = typeof followsT === 'function' && followsT(id, T.n);
    const s0 = `${+(m.dmp.d || '').slice(5, 7) >= 8 ? yr : yr - 1}-08`, day = d => md(d, d >= s0 ? +d.slice(0, 4) : 0); // the year only on a dual from an earlier season
    const us = +(i ? R.u : R.t)[2] || 0, them = +(i ? R.t : R.u)[2] || 0; let w = 0, l = 0;
    const rows = wts2(R).map(wt => { const x = R.b[wt], ws = x[0], me = x[2 + i], op = x[3 - i], won = ws === i, bk = bkey(R, wt); if (won) w++; else if (ws !== null) l++;
      const nm = me[0] ? pA(who(m, R, i, me[0]), 'n') : `<span class="n">${noW(x[1])}</span>`, vs = op[0] ? `vs ${pA(who(m, R, 1 - i, op[0]), 'v')}` : '';
      const q = `<small>${ws === null ? '' : won ? 'WON' : 'LOST'}</small><b>${E(how2(x))}</b>`;
      return `<div class="${ws === null || won ? '' : 'lo'}"><div class="w">${E(wt)}</div><div class="o">${nm}<small>${vs}</small></div>${bk ? `<a class="q${x[7] === 1 ? ' mv' : ''}" href="${bhref(id, bk)}">${q}</a>` : `<div class="q">${q}</div>`}</div>`; }).join('');
    let h = `<div class="dmt"><div><b>${E(T.s)}</b>${T.n.replace(/,\s*[A-Z]{2}$/, '') !== T.s ? `<span>${E(T.n.replace(/,\s*[A-Z]{2}$/, ''))}</span>` : ''}</div><div class="r"><b>${E(T.rec)}</b><span>duals this season</span></div></div>
      <div class="pfb"><button class="${on ? 'on' : ''}" data-act="followteam" data-v="${E(T.n)}">${on ? '★ Following' : '☆ Follow team'}</button></div>
      <div class="dh2"><span>Vs. ${E(m.dmp.t[1 - i].s)}</span><span>${us > them ? 'Won' : them > us ? 'Lost' : 'Tied'} ${Math.max(us, them)}-${Math.min(us, them)} · bouts ${w}-${l}</span></div><div class="td">${rows}</div>`;
    const tv = tmOf(T.n); if (tv) return head(id, m, T.s, i ? 'tb' : 'ta', h + tmB(tv, m.dmp.g, `e${id}${i}`, false)); // stage 4: after the dual's own list, the one team page's body
    if (T.du.length) h += `<div class="dh2"><span>Duals</span><span></span></div><div class="hh du">${T.du.map(d => `<div><small>${E(day(d[0]))}</small><b>${E(d[1])}</b><span class="wl${d[4] === 'L' ? ' l' : ''}">${E(d[4])} · ${d[2]}-${d[3]}</span></div>`).join('')}</div>`;
    return head(id, m, T.s, i ? 'tb' : 'ta', h);
  }

  // ---- a night of several duals (tri, quad, quint, a day of duals): /r/dmn lists them, /r/dn_<k> is one dual's rows ----
  const folT = n => (Store.get().ft || []).some(x => ftKey(x) === ftKey(n));
  function follow(ev, n) { ev.preventDefault(); ev.stopPropagation(); const st = Store.get(), on = folT(n); st.ft = on ? st.ft.filter(x => ftKey(x) !== ftKey(n)) : [...(st.ft || []), n]; Store.set(st);
    LOG(on ? 'unfollowed team' : 'followed team', { event: route()[1], detail: n }); soft(); }
  const star = n => { const on = folT(n); return `<button class="dst${on ? ' on' : ''}" aria-label="${on ? 'Following' : 'Follow'} ${E(sn(n))}" data-t="${E(n)}" onclick="DMEET.follow(event,this.dataset.t)">${on ? '★' : '☆'}</button>`; };
  // the person's teams here: the DC team when the team section is on (team.js), then every team followed, in the night's order
  function mineT(N) {
    const dc = typeof TEAM !== 'undefined' && TEAM.on && typeof ACC !== 'undefined' && ACC.team ? ftKey(ACC.team) : '', all = (N.tm || []).map(t => t[0]);
    return all.filter(n => dc && ftKey(n) === dc).concat(all.filter(n => !(dc && ftKey(n) === dc) && folT(n)));
  }
  function recAt(N, n) { let w = 0, l = 0; for (const d of N.d || []) { if (!d.fin) continue; const i = d.t[0] === n ? 0 : d.u[0] === n ? 1 : -1; if (i < 0) continue; const a = +(i ? d.u : d.t)[2] || 0, b = +(i ? d.t : d.u)[2] || 0; if (a > b) w++; else if (b > a) l++; } return [w, l]; }
  const code = (N, n) => UC(((N.tm || []).find(t => t[0] === n) || [])[1]);
  function lineScore(d) {
    const L = d.ls.concat(Array.isArray(d.adj) && (+d.adj[0] || +d.adj[1]) ? [['ADJ', d.adj[0], d.adj[1]]] : []), gc = `style="grid-template-columns:var(--lc) repeat(${L.length},minmax(0,1fr)) var(--tc)"`, sa = +d.t[2] || 0, sb = +d.u[2] || 0;
    const row = (T, j, lo) => `<div class="dlr${lo ? ' lo' : ''}" ${gc}><span class="t">${E(UC(T[1]) || sn(T[0]))}</span>${L.map(x => +x[j] ? `<span>${+x[j]}</span>` : '<span><i>0</i></span>').join('')}<span class="tt">${+T[2] || 0}</span></div>`;
    return `<div class="dls"><div class="dlr h" ${gc}><span class="t">WT</span>${L.map(x => `<span>${E(x[0])}</span>`).join('')}<span class="tt">T</span></div>${row(d.t, 1, d.fin && sb > sa)}${row(d.u, 2, d.fin && sa > sb)}</div>`;
  }
  const rounds = N => [...new Set((N.d || []).map(d => [d.dv, d.r].filter(Boolean).join(' · ')))];
  const dcard = (id, N, d) => `<a class="dnc" href="#e/${id}/dn/${enc(d.k)}">${board(d, [sn(d.t[0]), sn(d.u[0])], rounds(N).length > 1 ? UC([d.dv, d.r].filter(Boolean).join(' · ')) : '')}${Array.isArray(d.ls) && d.ls.length ? lineScore(d) : ''}</a>`;
  const drow = (id, d) => { const sa = +d.t[2] || 0, sb = +d.u[2] || 0, la = d.fin && sb > sa, lb = d.fin && sa > sb;
    return `<a class="dnr" href="#e/${id}/dn/${enc(d.k)}"><span class="a${la ? ' lo' : ''}">${E(sn(d.t[0]))}</span><b class="${la ? 'lo' : ''}">${sa}</b><i>${d.fin ? 'FINAL' : `${+d.n || 0} IN`}</i><b class="${lb ? 'lo' : ''}">${sb}</b><span class="b${lb ? ' lo' : ''}">${E(sn(d.u[0]))}</span></a>`; };
  function teamRows(id, m, link) {
    const N = m.dmn, has = (N.d || []).length > 0, mine = mineT(N), order = mine.concat(N.tm.map(t => t[0]).filter(n => !mine.includes(n)));
    return `<div class="dtl">${order.map(n => { const i = N.tm.findIndex(t => t[0] === n), c = code(N, n), [w, l] = recAt(N, n), tx = `<b>${E(sn(n))}</b>${c ? `<small>${E(c)}</small>` : ''}`;
      return `<div class="dtr">${link && has ? `<a class="tn" href="#e/${id}/dnt/${i}">${tx}</a>` : `<span class="tn">${tx}</span>`}${has ? `<span class="rc">${w}-${l}</span>` : ''}${star(n)}</div>`; }).join('')}</div>`;
  }
  function nightPage(id, m) {
    const N = m.dmn, kind = nk(N), D = N.d || [];
    if (!D.length) { const [t, d] = when(m); // before any result: the start and the teams, no pairings
      return head(id, m, kind, 'dn', `${t ? `<div class="dmt"><div><b>${E(t)}</b><span>${E(d)}</span></div><div class="r"><b>${N.tm.length}</b><span>teams</span></div></div>` : ''}<div class="dh2"><span>Teams</span><span></span></div>${teamRows(id, m, false)}`); }
    const seen = new Set(), secs = [];
    for (const t of mineT(N)) { const L = D.filter(d => !seen.has(d.k) && (d.t[0] === t || d.u[0] === t)); L.forEach(d => seen.add(d.k)); if (L.length) secs.push([t, L]); }
    const rest = D.filter(d => !seen.has(d.k)), rs = rounds(N);
    let h = secs.map(([t, L]) => { const [w, l] = recAt(N, t), s = sn(t); return `<div class="dh2"><span>${E(s)}${/s$/i.test(s) ? '’' : '’s'} duals</span><span>${w}-${l}</span></div>${L.map(d => dcard(id, N, d)).join('')}`; }).join('');
    if (rest.length) { h += `<div class="dh2"><span>${secs.length ? 'Other duals' : 'Duals'}</span><span>${rest.length}</span></div>`;
      if (rs.length > 1) for (const r of rs) { const L = rest.filter(d => [d.dv, d.r].filter(Boolean).join(' · ') === r); if (L.length) h += `<div class="lsub">${E(r)}</div><div class="dnl">${L.map(d => drow(id, d)).join('')}</div>`; }
      else h += `<div class="dnl">${rest.map(d => drow(id, d)).join('')}</div>`; }
    return head(id, m, kind, 'dn', h.replace(/^<div class="dh2">/, '<div class="dh2 first">') + floA(id));
  }
  // one dual of a night: the same result page as a two-team dual's; its rows are fetched when it is opened
  const DNW = {};
  function one(m, k) { return FLO.dualOf(m.id, k).then(v => { if (v && v.b && Array.isArray(v.sq)) (m.dn = m.dn || {})[k] = fix(v); return v; }).catch(() => null); }
  function nightDual(id, m, k) {
    const N = m.dmn, d = (N.d || []).find(x => x.k === k); if (!d) { history.replaceState(null, '', `#e/${id}/dn`); return nightPage(id, m); }
    const R = m.dn && m.dn[k], names = [sn(d.t[0]), sn(d.u[0])], line = rounds(N).length > 1 ? UC([d.dv, d.r].filter(Boolean).join(' · ')) : dayOf(m);
    if (!R && FLO.dualOf && !(DNW[id + k] && Date.now() - DNW[id + k] < 15000)) { DNW[id + k] = Date.now(); one(m, k).then(v => { const r = route(); if (v && r[1] === String(id) && r[2] === 'dn' && r[3] === k) soft(); }); }
    return head(id, m, 'Dual', 'dn', (R ? board(R, names, line) + resRows(id, m, R, names) : board(d, names, line) + '<div class="load">Loading…</div>') + floA(id), [`e/${id}/dn`, nk(N)]);
  }
  function nightTeams(id, m) { return head(id, m, 'Teams', 'dnt', `<div class="dh2 first"><span>Teams</span><span>${(m.dmn.d || []).length ? 'duals here' : ''}</span></div>${teamRows(id, m, true)}`); }
  function nightTeam(id, m, i) {
    const N = m.dmn, n = N.tm[i][0], c = code(N, n), [w, l] = recAt(N, n), on = folT(n), L = (N.d || []).filter(d => d.t[0] === n || d.u[0] === n);
    let h = `<div class="dmt"><div><b>${E(sn(n))}</b>${c ? `<span>${E(c)}</span>` : ''}</div><div class="r"><b>${w}-${l}</b><span>duals here</span></div></div>
      <div class="pfb"><button class="${on ? 'on' : ''}" data-t="${E(n)}" onclick="DMEET.follow(event,this.dataset.t)">${on ? '★ Following' : '☆ Follow team'}</button></div>`;
    const tv = tmOf(n); // stage 4: under the night's own duals, the one team page's body
    if (L.length) h += `<div class="dh2"><span>Duals${tv ? ' here' : ''}</span><span></span></div><div class="hh du dnd${rounds(N).length > 1 ? ' dnrd' : ''}">${L.map(d => { const me = d.t[0] === n ? d.t : d.u, op = d.t[0] === n ? d.u : d.t, a = +me[2] || 0, b = +op[2] || 0, wl = !d.fin ? `${+d.n || 0} in` : a > b ? 'W' : b > a ? 'L' : 'T';
      return `<a href="#e/${id}/dn/${enc(d.k)}"><small>${E(rounds(N).length > 1 ? [d.dv, d.r].filter(Boolean).join(' · ') : UC(op[1]))}</small><b>${E(sn(op[0]))}</b><span class="wl${d.fin && b > a ? ' l' : ''}">${E(wl)} · ${a}-${b}</span></a>`; }).join('')}</div>`;
    return head(id, m, sn(n), 'dnt', h + (tv ? tmB(tv, N.g, `n${id}${i}`) : ''), [`e/${id}/dnt`, 'Teams']);
  }

  // ---- one bout: the Mac's scorebook answer ("v:"), drawn with the live bout view (lvBlock) ----
  const bookCb = () => { const r = route(); if ((r[0] === 'e' && r[2] === 'db') || (r[0] === 'wl' && r[1] === 'v')) soft(); };
  const bookOf = (ev, key) => FLO.book ? FLO.book(ev, key, bookCb) : { v: null, st: 'fail' };
  // the bout as its dual's row already has it, so the page draws at once and with no signal: names, score, result, team points and score
  function rowBook(m, key) {
    const Rs = night(m) ? Object.values(m.dn || {}) : r2(m.dmr) ? [m.dmr] : [];
    for (const R of Rs) for (const w of Object.keys(R.b)) { const x = R.b[w]; if (!(x[4] === key || (R.k && `${R.k}~${w}` === key))) continue;
      return { k: 'D', wc: w, rd: R.r || '', no: '', n: [x[2][0], x[3][0]], tn: [R.t[0], R.u[0]], tc: [R.t[1], R.u[1]], s: [+x[2][2] || 0, +x[3][2] || 0], wi: x[0], ty: x[1], rt: x[5] || '', c: R.t[4] && R.u[4] ? [R.t[4], R.u[4]] : undefined,
        du: { k: R.k || '', t: R.t, u: R.u, tp: [+x[2][1] || 0, +x[3][1] || 0], run: Array.isArray(x[6]) ? x[6] : null, ow: R.ow === 1 ? 1 : 0, fin: !!R.fin }, ev: String(m.id), evn: m.info && m.info.title || '', mvs: null }; }
    return null;
  }
  const WON = { F: 'by fall', FALL: 'by fall', DEC: 'by decision', D: 'by decision', MD: 'by major decision', TF: 'by tech fall', SV: 'in sudden victory', TB: 'in tiebreaker', UTB: 'in tiebreaker', FOR: 'by forfeit', FF: 'by forfeit', 'M FOR': 'by medical forfeit', DQ: 'by disqualification', INJ: 'by injury default', DEF: 'by default' };
  function bookBody(v, o) { // o.id: the event the page sits in ('' outside one)
    const ev = String(v.ev || o.id || ''), n = v.n || ['', ''], tn = v.tn || [], tc = v.tc || [], s = v.s || [0, 0], ty = UC(v.ty).trim().replace(/^M FOR.*/, 'M FOR'); // Flo also writes M FOR-L
    const key = i => (v.key && v.key[i]) || ['e:' + ev, '', n[i], tn[i] || ''].join('~').slice(0, 80);
    const S = i => n[i] ? { name: n[i], code: UC(tc[i]), seed: (v.sd || [])[i] || '', winner: v.wi === i, score: s[i], key: key(i), href: '#wl/' + enc(key(i)), oc: "WL.ret='back'",
      fit: [lw(n[i].split(' ').slice(1).join(' ') || n[i], 800), lw(n[i].split(' ')[0] + (tc[i] ? ' ' + UC(tc[i]) : ''), 600), (v.sd || [])[i] ? 26 : 0] } : null; // the name and the line under it are sized to their longest word and wrap between words: never cut
    const top = S(0), bot = S(1), D = v.k === 'D', du = v.du;
    // the room a side needs at its smallest type: the longest word of the name (10 px) or of the line under it (8.5 px), then the gap and the score; the
    // larger of the two goes to both sides, so a bar too narrow for it puts both scores over the names (app.css .sbw.fit) and nothing is wider than its box
    const nd = Math.max(0, ...[top, bot].filter(Boolean).map(x => Math.ceil(Math.max(x.fit[0] * 10, x.fit[1] * 8.5)) + 6 + Math.max(26, Math.ceil(emc(String(x.score)) * 40) + 1)));
    for (const x of [top, bot]) if (x) x.fit[3] = nd;
    const line = (D ? [v.wc, du ? `${sn(du.t[0])} vs ${sn(du.u[0])}` : '', v.rd && !/^round 1$/i.test(v.rd) ? v.rd : ''] : [v.dvn, v.rd, v.wc, v.no ? 'Bout #' + v.no : '', v.pl && !UC(v.rd).includes(UC(v.pl)) ? v.pl + ' place' : '']).filter(Boolean).map(E).join(' · ');
    let h = `<div class="lvh">${line}</div>`;
    if (top && bot) h += lvBlock(ev, { info: { title: v.evn || '' } }, { id: 'vb', top, bot, done: true, winType: ty, result: v.rt ? `${ty} ${v.rt}` : ty, div: v.g === 'g' ? 'Girls' : v.g === 'b' ? 'Boys' : v.dvn || '' }, { n, s, mv: v.mvs === 1 ? v.mv || [] : [], pn: v.mvs === 1 ? v.pn : 0, c: v.c, st: 100 });
    else { // a forfeit or a double forfeit: no bout was wrestled
      const side = (x, i) => `<div class="sbw ${i ? 'r' : 'l'}${x && x.winner ? '' : ' dim'}${x ? ' fit' : ''}" style="--c:var(--mut)${x ? `;--nw:${x.fit[0]};--sw:${x.fit[1]};--sdw:0px` : ''}"><div class="sbt"><div class="sbn"><b>${x ? `<a href="${E(x.href)}" onclick="${x.oc}">${E(x.name.split(' ').slice(1).join(' ') || x.name)}</a>` : noW(v.ty)}</b></div><div class="sbs">${E(x ? x.name.split(' ')[0] : '')}${tc[i] ? (x ? ' · ' : '') + E(UC(tc[i])) : ''}</div></div></div>`;
      const w = top && top.winner ? top : bot && bot.winner ? bot : null;
      h += `<div class="lvb"><div class="lvtop"><div class="sbar">${side(top, 0)}<div class="lmid"><div class="ck stop"></div><div class="pd">Final</div></div>${side(bot, 1)}</div></div><div class="lvfin">${w ? `${E(w.name.split(' ').slice(1).join(' ') || w.name)} won${WON[ty] ? ' ' + WON[ty] : ''}` : E(TY2[ty] || v.ty || 'Final')}</div></div>`; }
    if (D && du) { const c = [UC(du.t[1]) || sn(du.t[0]), UC(du.u[1]) || sn(du.u[0])], tp = du.tp || [0, 0], run = du.ow === 1 && Array.isArray(du.run) ? du.run : null; // the team score after this bout: only when the order wrestled is known
      const pts = [0, 1].filter(i => +tp[i]).map(i => `${c[i]} +${+tp[i]}`).join(' · ') || '0';
      h += `<div class="stat dbt"><div><b>${E(pts)}</b><span>Team points</span></div>${run ? `<div><b>${+run[0] || 0}-${+run[1] || 0}</b><span>After ${E(v.wc)}</span></div>` : ''}<a href="#e/${E(ev)}/dn/${enc(du.k || '')}"><b>${+du.t[2] || 0}-${+du.u[2] || 0}</b><span>${du.fin ? 'Final' : 'Dual'}</span></a></div>`; }
    if (!o.id) { const dd = v.d && /^\d{4}-\d\d-\d\d$/.test(v.d) ? md(v.d, new Date().getFullYear()) : ''; h += `<div class="mut dfl"><a href="#e/${E(ev)}">${E([v.evn, dd].filter(Boolean).join(' · '))} ›</a></div>`; }
    return h;
  }
  const bookWait = c => c.st === 'wait' ? '<div class="load">Loading…</div>' : c.st === 'none' ? '<div class="mut">Not on file.</div>' : '<div class="err">Couldn’t reach MatSideLIVE. Check the connection and try again.</div>';
  // inside a dual or night event: #e/<ev>/db/<bout id> or #e/<ev>/db/<dual>~<weight>
  function boutIn(id, m, key) {
    const c = bookOf(id, key), v0 = rowBook(m, key), v = c.v ? (!c.v.c && v0 && v0.c ? { ...c.v, c: v0.c } : c.v) : v0, tab = night(m) ? 'dn' : 'dm', home = night(m) ? `e/${id}/dn` : `e/${id}/dm`;
    return head(id, m, 'Bout', tab, v ? bookBody(v, { id }) : bookWait(c), [history.length > 1 ? 'back' : home, 'Back']);
  }
  // outside an event: #wl/v/<ev>~<bout id> or #wl/v/<ev>~<dual>~<weight> (the lookup family: slim header, Back to where it was opened, the event under it)
  function boutOut(spec) {
    const i = String(spec).indexOf('~'), ev = i > 0 ? spec.slice(0, i) : '', key = i > 0 ? spec.slice(i + 1) : '', back = [history.length > 1 ? 'back' : 'wl', 'Back'];
    if (!/^\d+$/.test(ev) || !key) return shell({ title: 'Bout', back, body: '<div class="mut">Not on file.</div>' });
    const c = bookOf(ev, key);
    return shell({ title: 'Bout', back, body: `<div class="dmx">${c.v ? bookBody(c.v, { id: '' }) : bookWait(c)}</div>` });
  }

  function page(id, m, pg, rest) {
    if (!any(m)) return null;
    if (pg === 'db' && rest[0]) return boutIn(id, m, rest[0]);
    if (night(m)) {
      if (pg === 'dnt') return rest[0] != null && m.dmn.tm[+rest[0]] ? nightTeam(id, m, +rest[0]) : nightTeams(id, m);
      if (pg === 'dn' && rest[0]) return nightDual(id, m, rest[0]);
      if (pg !== 'dn') history.replaceState(null, '', `#e/${id}/dn`);
      return nightPage(id, m);
    }
    if (pg === 'dmw') return weightPage(id, m, rest[0]);
    if (pg === 'ta' || pg === 'tb') return teamPage(id, m, pg === 'ta' ? 0 : 1);
    if (pg !== 'dm') history.replaceState(null, '', `#e/${id}/dm`);
    return dualPage(id, m);
  }
  return { matchBody, more, is, any, load, tabs, state, page, lineupBody, fav, toggle, leave, v2, night, live, follow, boutOut, cells, favOn, rest };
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
  async function need(m) { if (m.pmBusy) return; m.pmBusy = true; await load(m); m.pmBusy = false; m.pmTry = (m.pmTry || 0) + 1; if (evOpen(m.id)) render(true); }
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
  function open(x) { const m = M(x); m.ui.pmO = !m.ui.pmO; if (m.ui.pmO) LOG('potential matchups', { event: m.info?.title }); render(!!inPane()); }
  function pick(x, w) { const m = M(x); m.ui.pmW = w; m.ui.pmAll = ''; render(!!inPane()); }
  function all(x, w) { const m = M(x); m.ui.pmAll = m.ui.pmAll === w ? '' : w; render(!!inPane()); }
  function leave() { Y = [location.hash, scY()]; WL.ret = location.hash.slice(1); }
  function page(ev, m, rest) { // one matchup: the dual matchup page's body
    const [w, ka, kb] = rest, back = [`e/${ev}/event`, 'Event'], out = b => shell({ ev: m.info.title, title: w, tabs: true, id: ev, active: 'event', back, body: `<div class="dmx">${b}</div>` });
    if (!m.pm) { if (Object.keys(m.br || {}).length || m.pmTry > 2) return out('<div class="dmmut">This matchup is no longer listed.</div>'); m.ui.pmO = true; need(m); return out('<div class="dmmut">Loading…</div>'); }
    const P = m.pm, L = P.w[w] || [], i = L.findIndex(r => id(r) === ka), j = L.findIndex(r => id(r) === kb);
    if (i < 0 || j < 0) return out('<div class="dmmut">This matchup is no longer listed.</div>');
    const k = `m:${ev}~${P.k}~${w}~${i}~${j}`, x = got[k], t = r => ({ s: P.t[r[0]][1], n: P.t[r[0]][0], c: P.t[r[0]][2] || '' });
    if (!x) {
      got[k] = { busy: 1 };
      wlAsk({ id: k }).then(async r => { // 0 = the Mac has a newer list than this phone
        got[k] = r && r.m ? { x: JSON.parse(JSON.stringify(r.m).replace(/`/g, '’')) } : { err: 1 }; if (r && !r.m) await load(m);
        if (location.hash.startsWith(`#e/${ev}/pm/`) || inPane() === ev) render(true);
      });
    }
    const p = r => [r[1], r[2], r[3], r[4], r[5], 0, [], []];
    const full = x && x.x, body = DMEET.matchBody({ id: ev, dmp: { d: P.d, t: [t(L[i]), t(L[j])] } }, full ? { ...x.x, h: x.x.h || [], a: x.x.a, b: x.x.b } : { wt: w, a: p(L[i]), b: p(L[j]), h: [], c: [[], []] }, w, 'potential');
    return out(body + (full ? '' : x && x.err ? `<button class="btn" onclick="PM.again('${E(k)}')">Try again</button>` : '<div class="dmmut">Loading…</div>'));
  }
  const again = k => { delete got[k]; render(); };
  return { load, card, open, pick, all, leave, page, again };
})();
