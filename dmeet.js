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
  function lineup2(m) {
    const P = m.dmp, F = P.fv, on = favOn(), L = m.lk || lkEv(m.id), [A, B] = P.t, [fa, fb, fe] = F.t || [0, 0, 0], [pa, pb] = F.pj || [0, 0];
    const wts = F.wts && F.wts.length ? F.wts : P.w.map(x => x.wt);
    const one = (t, v, hi) => (hi ? `<b>${E(t.s)} ${E(v)}</b>` : `${E(t.s)} ${E(v)}`);
    const facts = (on ? `<div><small>FAVORED</small><span>${one(A, fa, fa > fb)} · ${one(B, fb, fb > fa)} · Even ${E(fe)}</span></div><div><small>PROJECTED</small><span>${one(A, pa, pa > pb)} · ${one(B, pb, pb > pa)}</span></div>` : '')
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
    const P = m.dmp, [t, d] = m.when || when(m), L = m.lk || {}, s = (i, r) => { const a = L.team ? L.team(i) : ` href="#e/${E(m.id)}/${i ? 'tb' : 'ta'}"`, tag = a ? 'a' : 'div'; return `<${tag} class="s${r}"${a}><b>${E(P.t[i].s)}</b><span>${E(P.t[i].rec)} duals</span></${tag}>`; };
    return `<div class="dmh">${s(0, '')}<div class="m"><b>${E(t)}</b><span>${E(d)}</span></div>${s(1, ' r')}</div>` + metCards(m) + lineup2(m);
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
  return { matchBody, more, is, load, tabs, state, page, lineupBody, fav, toggle, leave, v2 };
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
