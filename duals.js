// Dual tournaments (Neil, 2026-12-13: "build this but ensure it doesnt get crossed up with other typical tournament events").
// Board: Mockups/Duals/Duals - concept 2, Duals tab by round. Everything for dual events lives here; app.js only asks DUALS.page()
// and DUALS.tabLabel(), and both answer null for any event that isn't a dual event, so tournaments never reach this code.
// A dual event = every bracket Flo publishes for it is a team bracket (participantType "team"), Flo's own label, not a guess from the name.
// Styles: every class is under .dux (app.css, end), so none of them can touch a tournament screen.
const DUALS = (() => {
  const isDual = m => { const d = Object.values(m?.br || {}).map(x => x.data).filter(Boolean); return d.length > 0 && d.every(x => x.participantType === 'team'); };
  const raw = m => Object.values(m.br).map(x => x.data).find(Boolean)?.bouts || [];
  const DMC = {}; // id -> {v, t, p}
  function dm(id) {
    const c = DMC[id] || (DMC[id] = {});
    if (!c.p && Date.now() - (c.t || 0) > 15000) { c.t = Date.now();
      c.p = FLO.duals(id).then(v => { const j = JSON.stringify(v || null); if (j !== c.j) { c.j = j; c.v = v || {}; soft(); } }).catch(() => {}).finally(() => { c.p = null; }); }
    return c.v || {};
  }
  const LVC = {};
  function lv(id, ofp) {
    const c = LVC[ofp] || (LVC[ofp] = {});
    if (!c.p && Date.now() - (c.t || 0) > 1500) { c.t = Date.now();
      c.p = FLO.liveBout(id, [ofp]).then(v => { const j = JSON.stringify(v || null); if (j !== c.j) { c.j = j; c.v = v; soft(); } }).catch(() => {}).finally(() => { c.p = null; }); }
    return c.v;
  }
  const short = n => String(n || '').replace(/,\s*[A-Z]{2}$/, '');
  function codeOf(m, name, D) {
    const s = short(name); if (!s) return '';
    const t = (m.teams || []).find(x => short(x.name) === s); if (t?.abbreviation) return String(t.abbreviation).toUpperCase();
    for (const d of Object.values(D || {})) { if (d.t?.[0] === s && d.t[1]) return d.t[1]; if (d.u?.[0] === s && d.u[1]) return d.u[1]; }
    return s.slice(0, 4).toUpperCase();
  }
  const R = '#ef4444', G = '#22c55e';
  const wsort = (a, b) => (parseFloat(a) || 999) - (parseFloat(b) || 999) || String(a).localeCompare(String(b));
  const sn = n => { const p = String(n || '').trim().split(/\s+/); return p.length > 1 ? `${p[0][0]}. ${p.slice(1).join(' ')}` : (n || ''); };
  // live bouts on the mats, by dual: {dualId: [activity...]}
  function acts(m) { const o = {}; for (const a of m.sched || []) { const x = a.activity, du = x.detail?.dualEventActivityOfpId; if (du) (o[du] = o[du] || []).push(x); } return o; }
  const isLive = x => /^(live|in-progress)$/.test(x?.activityStatus || '');
  function teamsOf(m, b, x, D) { // [{name, code, score}] top, bottom, from the live bout, else Flo's results, else the bracket
    const d = x?.detail || {}, dd = D[b.id];
    return [['top', 'topEventParticipant', 't'], ['bottom', 'bottomEventParticipant', 'u']].map(([s, p, k]) => {
      const name = short(b[s]?.name || d[p]?.team?.name || dd?.[k]?.[0]);
      const live = d[p]?.team && short(d[p].team.name) === name ? d[p].team.score : null;
      const ns = [b[s]?.score, dd?.[k]?.[2]].filter(v => typeof v === 'number');   // the bracket or the results feed, whichever is further along
      return { name, code: codeOf(m, name, D), score: live ?? (ns.length ? Math.max(...ns) : b[s]?.score ?? dd?.[k]?.[2] ?? 0), won: !!b[s]?.winner }; });
  }
  // each team's mat color: its wrestler's in the bout shown, else in a finished bout of this dual (the Mac adds Flo's colors per bout to /r/dm);
  // Flo sets colors per bout, never per side of the bracket (NDI final 2026-12-13: Oklahoma State wore green). '' until known
  const NEU = 'var(--t1)', RING = '--c:transparent;box-shadow:inset 0 0 0 1.5px #6b7280';
  function teamCols(t, x, dd) {
    const d = x?.detail || {}, P = [d.topEventParticipant, d.bottomEventParticipant];
    const c = t.map(s => { const p = P.find(p => (p?.team?.name && short(p.team.name) === s.name) || (p?.team?.abbreviation && s.code && p.team.abbreviation.toUpperCase() === String(s.code).toUpperCase())); return MATC[p?.color] || ''; });
    if (c[0] && c[1]) return c;
    const r = Object.values(dd?.b || {}).find(r => MATC[r[5]?.[0]] && MATC[r[5]?.[1]]); if (!r) return c;
    const sw = dd.t && t[1].name && short(dd.t[0]) === t[1].name;
    return [c[0] || MATC[r[5][sw ? 1 : 0]], c[1] || MATC[r[5][sw ? 0 : 1]]];
  }
  // where a dual stands: the bout on the mat (live) or bouts done. Flo's counter can lag between bouts (NDI final: "3 of 10" with 4 results in),
  // so never fewer than the results in hand
  const where = (x, D, did) => { const k = Object.keys(D[did]?.b || {}).length, c = x?.dual?.currentMatch || 1; return isLive(x) ? Math.max(c, k + 1) : Math.max(c - 1, k); };
  // a dual is over once every weight has a result and none of its bouts are left on the mats, even before Flo's bracket says so
  // (NDI final 2026-12-13: Flo's schedule emptied at 10:14 PM while its bracket still had the dual open, so it sat under Coming up)
  const over = (b, D, A) => b.state === 'completed' || (!(A[b.id] || []).length && Object.keys(D[b.id]?.b || {}).length >= Math.max(1, new Set(Object.values(D).flatMap(d => Object.keys(d.b || {}))).size));
  function src(m, b, top) { // "OKST or ISU" / "Loser OKST / ISU" until Flo fills a later round
    const all = raw(m); for (const y of all) for (const [k, w] of [['winnerTo', 1], ['loserTo', 0]]) if (y[k] === b.id && !!y[k + 'Top'] === top) {
      const a = codeOf(m, y.top?.name), c = codeOf(m, y.bottom?.name); if (a && c) return w ? `${a} or ${c}` : `Loser ${a} / ${c}`; }
    return 'TBD';
  }
  const matN = t => { t = FLO.normMat ? FLO.normMat(t || '') : String(t || ''); return /^\d+$/.test(t) ? 'Mat ' + t : t; }; // National Duals names its mats "1", "2", "3"
  const mat = x => matN(x?.area?.name || x?.detail?.matName || '');
  const head = (id, m, title, opt = {}) => shell({ ev: m.info.title, title, tabs: true, id, active: opt.active || 'bouts', back: opt.back, body: `<div class="dux">${opt.body}</div>` });

  // Mats: one card per mat, the dual on it and the bout being wrestled (or the next weight, Up now)
  function matsTab(id, m) {
    const D = dm(id), q = queue(m), byId = Object.fromEntries(raw(m).map(b => [b.id, b]));
    const names = Object.keys(q).sort((a, b) => (parseInt(a.replace(/\D/g, '')) || 0) - (parseInt(b.replace(/\D/g, '')) || 0));
    let h = '';
    for (const mt of names) {
      const xs = q[mt] || [], x = xs.find(isLive) || xs.find(y => y.activityStatus === 'on-deck') || xs[0]; if (!x) continue;
      const d = x.detail || {}, b = byId[d.dualEventActivityOfpId] || { id: d.dualEventActivityOfpId }, t = teamsOf(m, b, x, D), live = isLive(x);
      const wh = where(x, D, b.id), pr = x.dual ? `${wh} of ${x.dual.totalBouts}${live ? '' : ' done'}` : '';
      const left = x.dual ? Math.max(0, x.dual.totalBouts - wh) : null;
      h += `<div class="mh"><span>${E(mat(x) || matN(mt))}</span><span>${live ? 'Live now' : `Between bouts${left != null ? ` · ${left} to go` : ''}`}</span></div>`;
      h += `<div class="dc${live ? ' live' : ''}"><a class="dca" href="#e/${id}/dual/${encodeURIComponent(b.id)}"><div class="dct"><span>${E(d.roundName || '')}</span><span><i>${E(pr)}</i></span></div>`;
      // each team's dot is its wrestler's mat color in the bout shown (Flo sets colors per bout: NDI final 165, OKST green); grey ring until known
      const tc = teamCols(t, x, D[b.id]);
      t.forEach((s, i) => { const c = tc[i]; h += `<div class="dr"><div class="t"><span class="dot" style="${c ? `--c:${c}` : RING}"></span><span class="cd">${E(s.code)}</span><span class="nm">${E(s.name)}</span></div><div class="sc">${E(s.score)}</div></div>`; }); h += '</a>';
      const tp = d.topEventParticipant || {}, bp = d.bottomEventParticipant || {}, wn = p => p?.lastName ? sn(`${p.firstName || ''} ${p.lastName}`) : 'TBD';
      if (live) { const ls = d.liveState;
        h += `<a class="dlb" href="#e/${id}/lb/${encodeURIComponent(x.id)}"><span class="w">${E(d.weightClassName || '')}</span><span class="a">${E(wn(tp))}</span><span class="x"><span style="color:${MATC[tp.color] || NEU}">${E(tp.score ?? 0)}</span> - <span style="color:${MATC[bp.color] || NEU}">${E(bp.score ?? 0)}</span><small>LIVE P${E(ls?.periodNumber || d.periodNumber || 1)}${ls ? ' ' + E(clockNow(ls)) : ''}</small></span><span class="b">${E(wn(bp))}</span></a>`; }
      else h += `<span class="dlb up"><span class="w">${E(d.weightClassName || '')}</span><span class="a">${E(wn(tp))}</span><span class="x"><b>Up now</b></span><span class="b">${E(wn(bp))}</span></span>`;
      h += '</div>';
    }
    return head(id, m, 'Mats', { active: 'now', body: h || '<div class="card mut">Nothing on the mats right now.</div>' });
  }

  // Duals: every dual by round (Live now, Coming up, Done), one row each
  // one dual as a row (Duals tab, a team's page)
  const dualRow = (id, m, D, A) => { const liveOf = b => (A[b.id] || []).find(isLive) || (A[b.id] || []).find(x => x.dual); return b => {
      const x = liveOf(b), fin = over(b, D, A), live = !!x && !fin;
      if (!b.top?.name && !b.bottom?.name) { const pl = /place/i.test(b.roundName || '') ? String(b.roundName).split(' ')[0].toUpperCase() : '';
        return `<a class="dl up" href="#e/${id}/dual/${encodeURIComponent(b.id)}"><div class="nm2"><div><span class="cd2 pl">${E(pl)}</span><i>${E(src(m, b, true))}</i></div><div><span class="cd2"></span><i>${E(src(m, b, false))}</i></div></div><div class="bx"><b>#${E(b.matchNumber)}</b><span>LATER</span></div></a>`; }
      const t = teamsOf(m, b, x, D), lo = (a, c) => fin && a < c ? ' lo' : '';
      const box = live ? `<div class="bx live"><b>${x.dual ? `${where(x, D, b.id)} of ${x.dual.totalBouts}` : ''}</b><span>LIVE</span></div>` : fin ? `<div class="bx"><b>FINAL</b><span>#${E(b.matchNumber)}</span></div>` : `<div class="bx"><b>#${E(b.matchNumber)}</b><span>NEXT</span></div>`;
      return `<a class="dl${live ? ' lv' : ''}" href="#e/${id}/dual/${encodeURIComponent(b.id)}"><div class="nm2">${t.map((s, i) => `<div class="${lo(s.score, t[1 - i].score)}"><span class="cd2">${E(s.code)}</span><span class="tn">${E(s.name)}</span><em>${E(s.score)}</em></div>`).join('')}</div>${box}</a>`; }; };
  // a team at a dual event (2026-12-14): its duals and each of its wrestlers' results from the duals, not the tournament team page
  // (that one read the brackets, which at a dual event hold teams, so every wrestler showed 0-0 and Out)
  function sideOf(dd, team) { return short(dd?.t?.[0]) === team ? 0 : short(dd?.u?.[0]) === team ? 1 : -1; }
  function results(m, D, team, who) { // [{b, w, r, s}] for one team, or one wrestler of it
    const o = [];
    for (const b of raw(m)) { const dd = D[b.id], s = sideOf(dd, team); if (s < 0) continue;
      for (const [w, r] of Object.entries(dd.b || {})) { const me = r[2 + s]; if (!me?.[0] || (who && me[0] !== who)) continue; o.push({ b, w, r, s }); } }
    return o;
  }
  const how = (r, s) => { const wt = r[1] || '', a = r[2], c = r[3], sc = /^(F|FALL|FOR|FF|INJ|DQ|DFF|M FOR)$/i.test(wt) || a[2] == null ? '' : ` ${Math.max(a[2], c[2])}-${Math.min(a[2], c[2])}`; return (r[0] === s ? 'W' : 'L') + ' · ' + wt + sc; };
  function teamPg(id, m, team) {
    const D = dm(id), A = acts(m), row = dualRow(id, m, D, A);
    const mine = raw(m).filter(b => [b.top?.name, b.bottom?.name].map(short).includes(team) || sideOf(D[b.id], team) >= 0);
    let dw = 0, dl = 0; for (const b of mine) { if (!over(b, D, A)) continue; const t = teamsOf(m, b, null, D), i = t.findIndex(x => x.name === team); if (i < 0) continue; if (+t[i].score > +t[1 - i].score) dw++; else if (+t[i].score < +t[1 - i].score) dl++; }
    const P = new Map(); for (const x of results(m, D, team)) { const me = x.r[2 + x.s], k = me[0]; const p = P.get(k) || P.set(k, { n: k, w: 0, l: 0, wt: x.w }).get(k); x.r[0] === x.s ? p.w++ : p.l++; }
    const ppl = [...P.values()].sort((a, b) => wsort(a.wt, b.wt) || a.n.localeCompare(b.n));
    let h = `<h2 class="dxn">${E(team)}</h2><div class="lbh">${E(codeOf(m, team, D))} · Duals ${dw}–${dl}</div>`;
    if (mine.length) h += `<h3>Duals</h3><div class="dg">${[...mine].sort((a, b) => (+a.matchNumber || 0) - (+b.matchNumber || 0)).map(row).join('')}</div>`;
    if (ppl.length) h += `<h3>Wrestlers</h3>` + ppl.map(p => `<a class="hr" href="#e/${id}/w/${encodeURIComponent(p.n + '|' + team)}"><span class="num">${E(p.wt)}</span><span class="o">${E(p.n)}</span><span class="r">${p.w}–${p.l} ›</span></a>`).join('');
    return head(id, m, 'Team', { back: ['back', 'Back'], active: 'scores', body: h });
  }
  function wrPg(id, m, k) {
    const [who, team] = [k.slice(0, k.lastIndexOf('|')), short(k.slice(k.lastIndexOf('|') + 1))], D = dm(id), xs = results(m, D, team, who);
    if (!xs.length && !(m.people || []).some(p => `${p.firstName} ${p.lastName}` === who)) return null;
    const w = xs.filter(x => x.r[0] === x.s).length;
    let h = `<h2 class="dxn">${E(who)}</h2><div class="lbh"><a href="#e/${id}/t/${encodeURIComponent(team)}">${E(team)}</a> · ${w}–${xs.length - w}</div>`;
    h += xs.length ? xs.map(x => { const o = x.r[3 - x.s], t = teamsOf(m, x.b, null, D), ot = t[1 - x.s]?.name || '';
      return `<a class="hr" href="#e/${id}/lb/${encodeURIComponent(x.r[4] || '')}"><span class="num">${E(x.w)}</span><span class="o">${E(o?.[0] || '')} <small>${E(ot)} · ${E(x.b.roundName || '')}</small></span><span class="r">${E(how(x.r, x.s))}</span></a>`; }).join('') : '<div class="card mut">No bouts yet.</div>';
    return head(id, m, 'Wrestler', { back: ['back', 'Back'], active: 'event', body: h });
  }
  function dualsTab(id, m) {
    const D = dm(id), A = acts(m), all = raw(m);
    const liveOf = b => (A[b.id] || []).find(isLive) || (A[b.id] || []).find(x => x.dual);
    const row = dualRow(id, m, D, A);
    const rounds = []; for (const b of all) { let g = rounds.find(r => r.n === b.roundName); if (!g) rounds.push(g = { n: b.roundName, xs: [] }); g.xs.push(b); }
    const st = b => over(b, D, A) ? 'done' : liveOf(b) ? 'live' : 'up';
    const sec = (title, which, rev) => { let h = ''; const rs = rev ? [...rounds].reverse() : rounds;
      const place = which === 'up' ? rs.filter(r => /place/i.test(r.n || '')) : [];
      for (const r of rs) { if (place.includes(r)) continue; const xs = r.xs.filter(b => st(b) === which); if (xs.length) h += `<div class="rh">${E(r.n)}</div><div class="dg">${xs.map(row).join('')}</div>`; }
      const px = place.flatMap(r => r.xs).filter(b => st(b) === which).sort((a, b) => parseInt(a.roundName) - parseInt(b.roundName));
      if (px.length) h += `<div class="rh">Placement matches</div><div class="dg">${px.map(row).join('')}</div>`;
      return h ? `<div class="dh">${title}</div>` + h : ''; };
    const body = sec('Live now', 'live') + sec('Coming up', 'up') + sec('Done', 'done', true);
    return head(id, m, 'Duals', { body: body || '<div class="card mut">No duals on FloWrestling yet.</div>' });
  }

  // One dual: team scoreboard, then every weight (result, team points, running score; the live and on-deck bouts)
  function dualPage(id, m, did) {
    const D = dm(id), b = raw(m).find(x => x.id === did); if (!b) return null;
    const xs = acts(m)[did] || [], x = xs.find(isLive), dd = D[did] || { b: {} }, t = teamsOf(m, b, x || xs[0], D);
    const W = [...new Set(Object.values(D).flatMap(d => Object.keys(d.b || {})).concat(xs.map(y => y.detail?.weightClassName).filter(Boolean)))].sort(wsort);
    // rows in the order wrestled (Neil, 2026-12-13), so the running score is the score at each bout: the Mac's record of the dual (o: every
    // weight; s: the first), else Flo's counter on the bout live now; a dual starts at a drawn weight and goes up, wrapping to the lightest
    const WO = (() => {
      if (Array.isArray(dd.o) && dd.o.length === W.length && dd.o.every(w => W.includes(w))) return dd.o;
      let s = W.includes(dd.s) ? dd.s : null;
      const y = !s && xs.find(z => isLive(z) && z.dual?.currentMatch && W.includes(z.detail?.weightClassName));
      if (y) s = W[((W.indexOf(y.detail.weightClassName) - (y.dual.currentMatch - 1)) % W.length + W.length) % W.length];
      const i = s ? W.indexOf(s) : 0; return W.slice(i).concat(W.slice(0, i));
    })();
    let rows = '', ta = 0, tb = 0, done = 0;
    for (const w of WO) {
      const r = dd.b?.[w], y = xs.find(z => z.detail?.weightClassName === w);
      if (r) { const [ws, wt, a, c, bid, col] = r, ca = MATC[col?.[0]] || '', cc = MATC[col?.[1]] || ''; ta += a[1] || 0; tb += c[1] || 0; done++;
        const sc = /^(F|FALL|FOR|FF|INJ|DQ|DFF|M FOR)$/i.test(wt || '') || a[2] == null ? '' : ` ${Math.max(a[2], c[2])}-${Math.min(a[2], c[2])}`;
        rows += `<a class="wr" href="#e/${id}/lb/${encodeURIComponent(bid || '')}"><span class="w">${E(w)}</span>`
          + `<div class="p"><div class="n${ws === 0 ? '' : ' lo'}">${E(sn(a[0]))}</div><div class="tp" style="--c:${ca || NEU}">${a[1] ? '+' + E(a[1]) : ''}</div></div>`
          + `<div class="r" style="color:${(ws === 0 ? ca : ws === 1 ? cc : '') || NEU}">${E(wt || '')}${E(sc)}<div class="run">${ta}-${tb}</div></div>`
          + `<div class="p b"><div class="n${ws === 1 ? '' : ' lo'}">${E(sn(c[0]))}</div><div class="tp" style="--c:${cc || NEU}">${c[1] ? '+' + E(c[1]) : ''}</div></div></a>`; }
      else if (y && isLive(y)) { const d = y.detail, tp = d.topEventParticipant || {}, bp = d.bottomEventParticipant || {}, ls = d.liveState;
        rows += `<a class="wr live" href="#e/${id}/lb/${encodeURIComponent(y.id)}"><span class="w">${E(w)}</span><div class="p"><div class="n">${E(sn(`${tp.firstName || ''} ${tp.lastName || ''}`))}</div></div>`
          + `<div class="r"><span style="color:${MATC[tp.color] || NEU}">${E(tp.score ?? 0)}</span> - <span style="color:${MATC[bp.color] || NEU}">${E(bp.score ?? 0)}</span><small>LIVE P${E(ls?.periodNumber || d.periodNumber || 1)}${ls ? ' ' + E(clockNow(ls)) : ''}</small></div>`
          + `<div class="p b"><div class="n">${E(sn(`${bp.firstName || ''} ${bp.lastName || ''}`))}</div></div></a>`; }
      else { const dk = y && y.activityStatus === 'on-deck', d = y?.detail || {}, tp = d.topEventParticipant, bp = d.bottomEventParticipant, wn = p => p?.lastName ? sn(`${p.firstName || ''} ${p.lastName}`) : 'TBD';
        rows += `<div class="wr up${dk ? ' dk' : ''}"><span class="w">${E(w)}</span><div class="p"><div class="n">${E(wn(tp))}</div></div><div class="r"><small>${dk ? 'ON DECK' : ''}</small></div><div class="p b"><div class="n">${E(wn(bp))}</div></div></div>`; }
    }
    const fin = b.state === 'completed' || (!xs.length && W.length > 0 && done >= W.length), mt = mat(x || xs[0]), tc = teamCols(t, x || xs[0], dd);
    // team points outside the bouts (criteria, deductions): when every weight is in and the sum differs from Flo's team score, one row shows the
    // difference so the running score ends on Flo's final (NDI 7th place 2026-12-13: weights 16-16, Flo Rutgers 17-16)
    if (W.length && done === W.length && (ta !== +t[0].score || tb !== +t[1].score) && t[0].score != null && t[1].score != null) {
      const da = +t[0].score - ta, db = +t[1].score - tb, sg = v => v ? (v > 0 ? '+' : '') + v : '';
      rows += `<div class="wr up"><span class="w">ADJ</span><div class="p"><div class="tp" style="--c:${tc[0] || NEU}">${E(sg(da))}</div></div><div class="r"><small>Team points</small><div class="run">${E(t[0].score)}-${E(t[1].score)}</div></div><div class="p b"><div class="tp" style="--c:${tc[1] || NEU}">${E(sg(db))}</div></div></div>`; }
    const px = x || xs[0], prog = px?.dual ? `${where(px, D, did)} of ${px.dual.totalBouts}` : `${done} of ${W.length || 10}`;
    const lo = i => fin && t[i].score < t[1 - i].score ? ' lo' : '';
    let h = `<div class="lbh">${[b.roundName, mt, fin ? 'Final' : ''].filter(Boolean).map(E).join(' · ')}</div>`;
    h += `<div class="dsb${x ? ' live' : ''}">${t.map((s, i) => `<div class="s ${i ? 'r' : 'l'}${lo(i)}" style="--c:${tc[i] || '#64748b'}"><div class="tx"><b>${E(s.name)}</b><span>${E(s.code)}</span></div><span class="n">${E(s.score)}</span></div>${i ? '' : `<div class="m">${fin ? `<b>FINAL</b><span>${E(prog)}</span>` : `<b>${E(prog)}</b><span>${x ? '<span class="rdot"></span>' : ''}${E(mt)}</span>`}</div>`}`).join('')}</div>`;
    if (fin) { const w = t[0].score > t[1].score ? t[0] : t[1]; h += `<div class="dfin">${E(w.name)} won ${E(Math.max(t[0].score, t[1].score))}-${E(Math.min(t[0].score, t[1].score))}</div>`; }
    return head(id, m, 'Dual', { back: ['back', 'Back'], body: h + (rows || '<div class="card mut">No bouts yet.</div>') });
  }

  // One bout of a dual: the live bout view (app.js lvBlock), from the Mac's move-by-move record
  function boutPg(id, m, ofp) {
    const r = lv(id, ofp), D = dm(id);
    let res = null, dual = null; for (const [k, d] of Object.entries(D)) for (const [w, x] of Object.entries(d.b || {})) if (x[4] === ofp) { res = [w, x]; dual = k; }
    const act = (m.sched || []).map(a => a.activity).find(x => x.id === ofp); dual = dual || r?.du || act?.detail?.dualEventActivityOfpId;
    const bb = raw(m).find(x => x.id === dual);
    if (!r && !res) return head(id, m, 'Bout', { back: ['back', 'Back'], body: '<div class="card mut">No scoring for this bout on FloWrestling.</div>' });
    // names: the live record, else Flo's schedule (its live feed can carry a bout without names: NDI final 165), else the result
    const an = [act?.detail?.topEventParticipant, act?.detail?.bottomEventParticipant].map(p => p?.lastName ? `${p.firstName || ''} ${p.lastName}`.trim() : '');
    const nmz = [0, 1].map(i => r?.n?.[i] || an[i] || (res ? res[1][2 + i][0] : '')), codes = r?.tm ? r.tm.map(x => x[0]) : bb ? [codeOf(m, bb.top?.name, D), codeOf(m, bb.bottom?.name, D)] : ['', ''];
    const st = r?.st, done = st >= 90 || (!!res && !(st >= 20 && st <= 79));
    const ws = res ? res[1][0] : done && r ? (r.s[0] > r.s[1] ? 0 : r.s[1] > r.s[0] ? 1 : null) : null;
    const b = { id: ofp, done, winType: res?.[1][1] || r?.wt, result: r?.res || (res ? `${res[1][1]} ${Math.max(res[1][2][2], res[1][3][2])}-${Math.min(res[1][2][2], res[1][3][2])}` : ''),
      top: { name: nmz[0], code: codes[0], key: '', winner: ws === 0 }, bot: { name: nmz[1], code: codes[1], key: '', winner: ws === 1 } };
    const rec = r ? { ...r, n: nmz } : { n: nmz, s: [res[1][2][2] ?? 0, res[1][3][2] ?? 0], mv: [], per: 'Final' };
    const body = lvBlock(id, m, b, rec).replace(/<a href="#e\/[^"]*\/w\/[^"]*">([^<]*)<\/a>/g, '$1');
    const wt = r?.wc || res?.[0] || '', mt = r?.mat ? matN(r.mat) : '';
    let h = `<div class="lvh">${[r?.rd || bb?.roundName, wt, mt].filter(Boolean).map(E).join(' · ')}</div>` + body;
    if (bb) { const t = teamsOf(m, bb, act, D); h += `<h3>Dual</h3><a class="dl" href="#e/${id}/dual/${encodeURIComponent(bb.id)}"><div class="nm2">${t.map(s => `<div><span class="cd2">${E(s.code)}</span><span class="tn">${E(s.name)}</span><em>${E(s.score)}</em></div>`).join('')}</div><div class="bx"><b>›</b><span>ALL</span></div></a>`; }
    return head(id, m, 'Bout', { back: ['back', 'Back'], body: h });
  }

  return {
    is: isDual,
    tabLabel: (m, k) => k === 'bouts' && isDual(m) ? 'Duals' : null,
    // null = not a dual event (or a page duals.js doesn't handle): app.js carries on exactly as before
    page(id, m, page, rest) {
      if (!isDual(m)) return null;
      if (page === 'now') return matsTab(id, m);
      if (page === 'bouts' || page === 'next') return dualsTab(id, m);
      if (page === 'dual') return dualPage(id, m, rest[0]);
      if (page === 'lb') return boutPg(id, m, rest[0]);
      if (page === 't' && rest[0]) return teamPg(id, m, short(rest[0]));
      if ((page === 'w' || page === 'pf') && rest[0] && rest[0].includes('|')) return wrPg(id, m, rest[0]);
      return null;
    },
  };
})();
