// DC Wrestling, event pages (Neil, 2026-12-26: "Go ahead and publish all of this to the live app"; stage D). Davie at one event, inside the team section:
//   #tm/ev/<id>            a tournament (place, points, every Davie wrestler with his bouts under his row), or a dual night (each dual; one dual = every weight)
//   #tm/ev/<id>/d/<n>      one dual of a tri, quad, quint or dual tournament: every weight, team points, the running score
//   #tm/ev/<id>/b/<bout>   a bout's scorebook (the feed's moves), team points for a dual bout
//   #tm/about              what the team section is built from, and when the team data was last updated
// Loaded by team.js (so only by phones Neil switched on) and drawn with its loader, header and bar (TEAM.x). One event or tournament piece is read per
// page. Scores are the feed's own, which are FloWrestling's. Two things are added up here and nowhere stored: the running team score of a dual whose
// bouts carry none, and the points on the board at a fall when the feed gives the fall's time and no score (the sum of that bout's own moves).
// With this file missing the team section works as it did before it: team.js asks TEAMX only when it exists.
const TEAMX = (() => {
  const X = (typeof TEAM !== 'undefined' && TEAM.x) || null;
  if (!X) return { route: () => null, link: () => '', foot: () => '', click: () => false };
  const C = X.C, D = X.D;
  const me = document.querySelector('script[src*="teamx.js"]'), V = ((me && me.getAttribute('src').match(/\?v=\d+/)) || [''])[0];
  let css = null, cssOk = false;
  function sheet() { // the pages' own styles: every rule starts html.teamsec, so no other screen can pick one up
    if (css) return; css = document.createElement('link'); css.rel = 'stylesheet'; css.id = 'tmxcss'; css.href = 'teamx.css' + V;
    css.addEventListener('load', () => { cssOk = true; X.redraw(); }); css.addEventListener('error', () => { css.remove(); css = null; });
    document.head.appendChild(css);
  }
  sheet();

  // ---- small helpers
  const TP = { F: 6, FOR: 6, DEF: 6, DQ: 6, TF: 5, MD: 4, DEC: 3 }; // team points a dual bout is worth, used only where the feed has no running score
  const tc = n => { const s = String(n || ''); return s && (s === s.toLowerCase() || s === s.toUpperCase()) ? s.toLowerCase().replace(/(^|[\s'’-])([a-z])/g, (m, a, b) => a + b.toUpperCase()) : s; };
  const nm = n => E(X.dname(tc(n)));
  const last = n => { const p = String(X.dname(tc(n)) || '').trim().split(/\s+/); return p.length > 1 ? p.slice(1).join(' ') : p[0] || ''; };
  const kindOf = b => b.type || (r => /^Fall/.test(r) ? 'F' : /^Tech/.test(r) ? 'TF' : /^Major/.test(r) ? 'MD' : /^Decision/.test(r) ? 'DEC' : /^Forfeit/.test(r) ? 'FOR' : /^Default/.test(r) ? 'DEF' : '')(String(b.result || ''));
  // "Fall 1:58", "TF 0-15", "MD 2-12", "Dec 6-11", "Forfeit": the feed's score, Davie's first
  const shortR = b => { const r = String(b.result || ''), t = kindOf(b); if (t === 'FOR') return 'Forfeit'; if (t === 'F') return r.replace(/ · /g, ' ');
    const m = r.match(/(\d+-\d+)/), k = { TF: 'TF', MD: 'MD', DEC: 'Dec', DEF: 'Default' }[t]; return k ? k + (m && t !== 'DEF' ? ' ' + m[1] : '') : r.replace(/ · /g, ' '); };
  // "fall · 3:26", "major decision · 12-2", "tech fall · 18-0 · 2:22": the winner's score first
  const parts = b => { const r = String(b.result || ''), sc = r.match(/(\d+)-(\d+)/), tm = (r.match(/(\d+:\d\d)/) || [])[1] || '';
    return [r.replace(/\s*\d+-\d+/, '').replace(/\s*·\s*\d+:\d\d/, '').replace(/\s*·\s*$/, '').trim(), sc ? Math.max(+sc[1], +sc[2]) + '-' + Math.min(+sc[1], +sc[2]) : '', tm]; };
  const how = b => { const [k, s, t] = parts(b); return [k.toLowerCase(), s, t].filter(Boolean).join(' · '); };
  const tile = (l, v, s, attr, wr) => `<a${attr || ''}><small>${l}</small><b>${v}</b>${s ? `<span${wr ? ' class="wr"' : ''}>${s}</span>` : ''}</a>`;
  const ident = (logo, name, sub) => `<div class="xid">${logo}<div class="tx"><b>${E(name)}</b><span>${E(sub)}</span></div></div>`;
  const extA = (u, t) => (/^https?:\/\//.test(u || '') ? `<a class="opn xo" href="${E(u)}" target="_blank" rel="noopener">${t}</a>` : '');
  const logo = (p, alt) => { const t = X.lg(p, alt); return /<img/.test(t) ? t : ''; };
  const none = t => `<div class="tmno">${t}</div>`;
  const BK = '\u0001';
  // the team header and bar, with ‹ beside the screen name: back to the page it was opened from, at the same place (team.js keeps each page's place)
  const sh = (tag, body, act) => X.shellT(BK, act || 'sched', cssOk ? body : X.waitB()).replace(BK, `<a class="hbk" href="#back" aria-label="Back">‹</a><a class="xbt" href="#back">${E(tag)}</a>`);

  // ---- one item of a section kept as a piece per item (events, tournaments)
  const pieceOf = (s, id) => { const a = X.all(s); if (Array.isArray(a)) return a.some(y => y && y.id === id) ? true : null; const o = D[s] && D[s]._order, r = Array.isArray(o) ? o.find(y => Array.isArray(y) && y[0] === id) : null; return r ? r[1] : null; };
  const itemOf = (s, id, p) => (p === true ? X.all(s).find(y => y && y.id === id) : D[s] && D[s][p]);
  const BASE = [['season'], ['schedule'], ['tournaments', '_order'], ['events', '_order']];
  const evDay = () => { const t = X.todayET(); return X.SCH().some(s => s.date <= t && t <= (s.endDate || s.date)); };

  // ---- a tournament: Davie's page
  const OPENW = {};
  const real = d => (d.bouts || []).filter(b => !b.bye && (b.wl === 'W' || b.wl === 'L'));
  const rec = d => { const b = real(d), w = b.filter(y => y.wl === 'W').length; return [w, b.length - w]; };
  const plN = p => +(String(p || '').match(/\d+/) || [99])[0];
  const rnd = r => ({ '1st Place Match': 'Final', '1St Place Match': 'Final', Finals: 'Final' }[r] || String(r || ''));
  const codes = t => { const c = {}; for (const y of t.teams || []) c[y[1]] = String(y[0] || '').toUpperCase(); return c; };
  const matN = m => { const k = /^\s*(?:mat\s*#?\s*)?(\d+)/i.exec(m || ''); return k ? 'Mat ' + k[1] : String(m || ''); };
  const lastb = b => { const [k, s, t] = parts(b), ty = { Fall: 'Fall', 'Tech fall': 'TF', 'Major decision': 'MD', Decision: 'Dec' }[k] || k; return `${rnd(b.round)} · ${b.wl} ${ty} ${kindOf(b) === 'F' ? t : (String(b.result || '').match(/\d+-\d+/) || [''])[0]}`.trim(); };
  // one per wrestler: his latest bout with a number or a mat and no result; bouts already on a mat first, then by bout number (the Davie app's rule)
  function upNext(t) {
    const out = []; (t.davie || []).forEach((d, i) => { let l = null; for (const b of d.bouts || []) if (!b.result && !b.bye && (b.bout || b.mat)) l = b; if (l && !d.out) out.push({ d, i, b: l }); });
    return out.sort((a, b) => (a.b.mat ? 0 : 1) - (b.b.mat ? 0 : 1) || (parseInt(a.b.bout, 10) || 9999) - (parseInt(b.b.bout, 10) || 9999));
  }
  function brow(t, wi, b, j, cd, fin) {
    const done = b.wl === 'W' || b.wl === 'L', opp = b.opp ? nm(b.opp) + (b.oppTeam ? ` <u>${E(cd[b.oppTeam] || b.oppTeam)}</u>` : '') : '';
    if (b.bye) return `<div class="xbr lo"><span class="xrd">${E(rnd(b.round))}</span><span class="xrs">Bye</span><span class="xop"></span><i></i></div>`;
    if (!done) { const wh = [b.bout && 'Bout ' + b.bout, b.mat && matN(b.mat)].filter(Boolean).join(' · ');
      return `<div class="xbr pd"><span class="xrd">${E(rnd(b.round))}</span><span class="xrs">${b.result ? E(shortR(b)) : fin ? 'Not posted' : E(wh || 'To come')}</span><span class="xop">${opp}</span><i></i></div>`; }
    return `<a class="xbr${b.wl === 'W' ? '' : ' lo'}" href="#tm/ev/${E(t.id)}/b/${wi}-${j}"><span class="xrd">${E(rnd(b.round))}</span><span class="xrs">${b.wl} ${E(shortR(b))}</span><span class="xop">${opp}</span><i>›</i></a>`;
  }
  function tourPage(t) {
    const id = t.id, live = t.status === 'live', fin = t.status === 'final', [pl, pts] = X.tscore(t), [w, l] = X.tb(t), cd = codes(t), op = OPENW[id] || (OPENW[id] = {});
    const ent = (t.davie || []).map((d, i) => ({ d, i, r: rec(d) })), inn = ent.filter(e => !e.d.out), jv = inn.some(e => e.d.level === 'JV'), out = ent.filter(e => e.d.out);
    const byW = (a, b) => a.d.weight - b.d.weight || (a.d.level === 'JV') - (b.d.level === 'JV');
    const placed = inn.filter(e => e.d.place).sort((a, b) => plN(a.d.place) - plN(b.d.place) || byW(a, b)), rest = inn.filter(e => !e.d.place).sort(byW), next = live ? upNext(t) : [];
    const ev = X.evA(X.fid(t.flo), t.name);
    const wrow = e => { const d = e.d, o = !!op[e.i], lb = real(d).slice(-1)[0], has = (d.bouts || []).length > 0, n = e.r[0] + e.r[1];
      return `<a class="xwr${o ? ' open' : ''}"${has ? ` data-tm="xw" data-id="${E(id)}" data-i="${e.i}"` : ''}><span class="xwt">${E(d.weight)}</span><div class="tx"><b>${nm(d.name)}${jv ? `<em class="tg">${d.level === 'JV' ? 'JV' : 'VAR'}</em>` : ''}</b>${d.place && lb ? `<span>${e.r[0]}-${e.r[1]} · ${E(lastb(lb))}</span>` : ''}</div>${d.place ? `<span class="xpl">${E(d.place)}</span>` : `<span class="xpl rc">${n ? e.r[0] + '-' + e.r[1] : ''}</span>`}<i${has ? ' class="chev"' : ''}></i></a>`
        + (o ? `<div class="xbl">${(d.bouts || []).map((b, j) => brow(t, e.i, b, j, cd, fin)).join('')}</div>` : ''); };
    const list = (title, rows) => (rows.length ? X.h2(title, `<span>${rows.length}</span>`) + `<div class="xl">${rows.map(wrow).join('')}</div>` : '');
    const tiles = `<div class="stt xt four">${tile('PLACE', E(pl || '–'), t.teamCount ? 'of ' + E(t.teamCount) : '', ev)}${tile('POINTS', E(pts ? pts.replace(/ pts$/, '') : '–'), '', ev)}`
      + (live && next.length ? tile('UP NEXT', next.length, 'wrestlers') : tile('PLACED', placed.length, 'of ' + inn.length)) + tile('BOUTS', `${w}-${l}`, `${w + l} wrestled`) + '</div>';
    const nx = next.length ? X.h2('Up next', `<span>${next.length}</span>`) + '<div class="xl">' + next.map(({ d, b }) => `<div class="xwr"><span class="xwt">${E(d.weight)}</span><div class="tx"><b>${nm(d.name)}</b><span>${[rnd(b.round), b.opp && 'vs ' + X.dname(tc(b.opp)) + (b.oppTeam ? ' ' + (cd[b.oppTeam] || b.oppTeam) : '')].filter(Boolean).map(E).join(' · ')}</span></div><span class="xpl sm">${[b.mat && matN(b.mat), b.bout && '#' + b.bout].filter(Boolean).map(E).join(' · ')}</span><i></i></div>`).join('') + '</div>' : '';
    const no = out.length ? X.h2('Not entered', `<span>${out.length}</span>`) + '<div class="xl">' + out.sort(byW).map(e => `<div class="xwr lo"><span class="xwt">${E(e.d.weight)}</span><div class="tx"><b>${nm(e.d.name)}${jv ? `<em class="tg">${e.d.level === 'JV' ? 'JV' : 'VAR'}</em>` : ''}</b></div><span class="xpl"></span><i></i></div>`).join('') + '</div>' : '';
    const body = ident(logo(t.logo), t.name, [t.gender === 'girls' ? 'Girls' : 'Boys', X.dlab(t.iso, t.isoEnd), t.venue].filter(Boolean).join(' · ')) + tiles + nx
      + (placed.length ? list('Placers', placed) + list(fin ? 'Did not place' : 'Wrestlers', rest) : list('Wrestlers', rest)) + no
      + (!ent.length ? none(t.status === 'upcoming' ? 'Entries not posted' : 'No Davie results') : '') + (ev ? `<a class="opn xo"${ev}>Open the event ›</a>` : '');
    return sh('Event', body);
  }

  // ---- a dual: every weight in the order wrestled. Where the feed has no bout at a weight the lineup says why (no Davie wrestler, double forfeit):
  // those rows carry their six points so the running score ends on the dual's own
  function dualRows(e, d) {
    const one = (e.duals || []).length === 1, done = d.wl === 'W' || d.wl === 'L';
    const bs = (e.bouts || []).map((b, i) => [b, i]).filter(([b]) => (b.dual || (one ? d.opp : '')) === d.opp), by = {};
    for (const p of bs) if (!(p[0].weight in by)) by[p[0].weight] = p;
    let lu = (d.lineup || []).filter(Array.isArray).map(l => [l[0], String(l[1] || ''), String(l[3] || '')]);
    for (const [b] of bs) if (!lu.some(l => l[0] === b.weight)) lu.push([b.weight, b.name || '', b.opp || '']);
    lu.sort((a, b) => a[0] - b[0]);
    const seq = bs.filter(([b]) => Array.isArray(b.after)).sort((p, q) => (p[0].after[0] + p[0].after[1]) - (q[0].after[0] + q[0].after[1]) || p[0].weight - q[0].weight).map(p => p[0].weight);
    if (seq.length === bs.length && seq.length > 1 && seq.some((w, i) => i && w < seq[i - 1])) { const k = lu.findIndex(l => l[0] === seq[0]); if (k > 0) lu = lu.slice(k).concat(lu.slice(0, k)); } // a dual that started at a drawn weight
    const rows = [], run = [0, 0], open = []; let won = 0, lost = 0, fa = 0, fo = 0, lastB = -1; lu.forEach((l, k) => { if (by[l[0]]) lastB = k; });
    for (let k = 0; k < lu.length; k++) { const [w, dn, on] = lu[k], p = by[w], past = done || k < lastB; // past: wrestled, or passed over on the way to a later bout
      if (p) { const b = p[0], win = b.wl === 'W', loss = b.wl === 'L', ty = kindOf(b); let a = 0, o = 0;
        if (Array.isArray(b.after) && b.after[0] >= run[0] && b.after[1] >= run[1]) { a = b.after[0] - run[0]; o = b.after[1] - run[1]; run[0] = b.after[0]; run[1] = b.after[1];
          if ((win && (o > 0 || a > 6)) || (loss && (a > 0 || o > 6))) { const tp = TP[ty] || 0; a = win ? (typeof b.teamPts === 'number' ? b.teamPts : tp) : 0; o = loss ? tp : 0; } } // the feed's running score holds points from a weight it has no row for: this bout shows its own
        else { const tp = TP[ty] || 0; a = win ? (typeof b.teamPts === 'number' ? b.teamPts : tp) : 0; o = loss ? tp : 0; run[0] += a; run[1] += o; }
        won += win; lost += loss; fa += win && ty === 'F'; fo += loss && ty === 'F'; if (ty === 'FOR') open.push(w);
        rows.push({ w, b, i: p[1], a, o, run: run.slice(), win, loss, ff: ty === 'FOR' }); continue; }
      if (/^double forfeit/i.test(dn)) { open.push(w); rows.push({ w, dbl: true, a: 0, o: 0, run: run.slice() }); continue; }
      const noD = !dn || /^forfeit/i.test(dn);
      if (!past) { if (!noD || on) { if (noD || !on) open.push(w); rows.push({ w, vs: true, dn: noD ? '' : dn, on, a: 0, o: 0, run: null }); } continue; }
      if (noD && on) { run[1] += 6; lost++; open.push(w); rows.push({ w, on, a: 0, o: 6, run: run.slice(), ff: true }); }
      else if (!noD && !on) { run[0] += 6; won++; open.push(w); rows.push({ w, dn, a: 6, o: 0, run: run.slice(), ff: true }); }
      else if (!noD && on) rows.push({ w, vs: true, dn, on, a: 0, o: 0, run: null });
    }
    if (done && typeof d.us === 'number' && typeof d.them === 'number' && (run[0] !== d.us || run[1] !== d.them)) rows.push({ adj: [d.us - run[0], d.them - run[1]], a: 0, o: 0, run: [d.us, d.them] }); // the team score has points the bouts don't (a deduction, a late correction)
    return { rows, won, lost, fa, fo, open, done, n: bs.length };
  }
  const srowOf = e => X.srow(e.date, e.gender);
  const evName = e => { const s = srowOf(e); return s ? s.name : e.name; };
  function dstate(e, d, n) { // final · live · pending (the wrestling is over and FloWrestling hasn't posted it all) · tocome
    if (d.wl === 'W' || d.wl === 'L') return 'final';
    const t = X.todayET(), s = srowOf(e);
    if (e.date > t) return 'tocome'; if (e.date < t || (s && s.over && Date.now() >= Date.parse(s.over))) return 'pending';
    return d.started || n ? 'live' : 'tocome';
  }
  function sboard(e, d, st) {
    const dw = d.wl === 'W', dl = d.wl === 'L', s = srowOf(e), tm = s ? X.stime(s) : '', sc = v => (typeof v === 'number' && (st === 'final' || st === 'live' || st === 'pending') ? E(v) : '–');
    const mid = st === 'final' ? '<b>FINAL</b>' : st === 'live' ? '<b class="lv"><span class="rdot"></span>LIVE</b>' : st === 'pending' ? '<b class="pd">PENDING</b>' : `<b class="tc">${E(tm || 'TO COME')}</b>`;
    return `<div class="xsb"><div class="s${dl ? ' lo' : ''}"><div class="tx"><b>${E(C.team)}</b></div><span class="n">${sc(d.us)}</span></div><div class="m">${mid}</div><div class="s r${dw ? ' lo' : ''}"><span class="n">${sc(d.them)}</span><div class="tx"><b>${E(X.oname(d.opp))}</b></div></div></div>`;
  }
  const tp = n => `<span class="tp">${n > 0 ? '+' : ''}${n}</span>`;
  function weightTable(id, d, R) {
    const side = (n, lo, pts) => `<div class="p">${n ? `<div class="n${lo ? ' lo' : ''}">${n}</div>` : ''}${pts ? tp(pts) : ''}</div>`;
    return `<div class="xlu"><div class="xerh"><span>WT</span><span>${E(C.team)}</span><span>RESULT<small>TEAM SCORE</small></span><span>${E(X.oname(d.opp))}</span></div>` + R.rows.map(r => {
      const rs = r.run ? `<small>${r.run[0]}-${r.run[1]}</small>` : '';
      if (r.adj) return `<div class="xer ff"><span class="xwt">ADJ</span>${side('', 0, r.adj[0])}<div class="r">Team points${rs}</div>${side('', 0, r.adj[1])}</div>`;
      if (r.dbl) return `<div class="xer ff"><span class="xwt">${E(r.w)}</span>${side('No wrestler', 1)}<div class="r">Double forfeit${rs}</div>${side('No wrestler', 1)}</div>`;
      if (r.vs) return `<div class="xer"><span class="xwt">${E(r.w)}</span>${side(r.dn ? nm(r.dn) : 'No wrestler', !r.dn)}<div class="r xvs">VS</div>${side(r.on ? nm(r.on) : 'No wrestler', !r.on)}</div>`;
      if (!r.b) return `<div class="xer ff"><span class="xwt">${E(r.w)}</span>${side(r.dn ? nm(r.dn) : 'No wrestler', !r.dn, r.a)}<div class="r">Forfeit${rs}</div>${side(r.on ? nm(r.on) : 'No wrestler', !r.on, r.o)}</div>`;
      const b = r.b, inner = `<span class="xwt">${E(r.w)}</span>${side(nm(b.name), !r.win, r.a)}<div class="r">${E(shortR(b))}${rs}</div>${side(b.opp ? nm(b.opp) : r.ff ? 'No wrestler' : '', r.win || !b.opp, r.o)}`;
      return (r.win || r.loss) && !r.ff ? `<a class="xer" href="#tm/ev/${E(id)}/b/${r.i}">${inner}</a>` : `<div class="xer${r.ff ? ' ff' : ''}">${inner}</div>`; }).join('') + '</div>';
  }
  const openLine = e => { const id = X.fid(e.flo), n = evName(e); return id && (e.duals || []).length === 1 && !X.multi(n) ? `<a class="opn xo"${X.evA(id, n)}>Open the event ›</a>` : extA(e.flo, 'Open on FloWrestling ›'); };
  const evSub = e => { const s = srowOf(e), both = s && (s.genders || []).includes('boys') && (s.genders || []).includes('girls'); return [both ? (e.gender === 'girls' ? 'Girls' : 'Boys') : '', e.label || X.dlab(e.date), X.venue(e)].filter(Boolean).join(' · '); };
  // the last meeting, from the feed's own line ("Davie 38, Hough 33 · Dec 12, 2025 at Davie"): [Davie's, theirs, date] or null
  function lastMet(s, opp, g) {
    const o = opp.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), D0 = '· ([A-Z][a-z]{2} \\d+, \\d{4})';
    for (const r of (X.all('lastYear') || {})[X.skey(s)] || []) for (const t of String((r && r[0]) || '').split(/(?=Boys:|Girls:)/)) {
      if (/^Boys:/.test(t) && g === 'girls' || /^Girls:/.test(t) && g !== 'girls') continue;
      let m = new RegExp(`Davie (\\d+), ${o} (\\d+) ${D0}`).exec(t); if (m) return [m[1], m[2], m[3]];
      m = new RegExp(`${o} (\\d+), Davie (\\d+) ${D0}`).exec(t); if (m) return [m[2], m[1], m[3]]; }
    return null;
  }
  function dualPage(e, i, top) {
    const d = (e.duals || [])[i]; if (!d) return sh('Dual', none('No results for this dual'));
    const R = dualRows(e, d), st = dstate(e, d, R.n), on = X.oname(d.opp), pair = `${E(C.team)}-${E(on)}`, s = srowOf(e), m = st !== 'final' && s ? lastMet(s, on, e.gender) : null;
    const met = m ? tile('LAST MET', `${m[0]}-${m[1]}`, `${pair} · ${E(m[2])}`) : '';
    const tiles = st === 'final' || R.n ? `<div class="stt xt three">${tile('BOUTS', `${R.won}-${R.lost}`, pair)}${tile('FALLS', `${R.fa}-${R.fo}`, pair)}${tile('OPEN WEIGHTS', R.open.length, R.open.map(E).join(' · '), '', 1)}</div>`
      : `<div class="stt xt ${met ? 'two' : 'one'}">${met}${tile('OPEN WEIGHTS', R.open.length, R.open.map(E).join(' · '), '', 1)}</div>`;
    const head = top ? ident(logo(e.logo, on), evName(e), evSub(e)) : `<a class="xctx" href="#tm/ev/${E(e.id)}">${E(evName(e))} · ${E(e.label || X.dlab(e.date))}</a>`;
    return sh('Dual', head + sboard(e, d, st) + tiles + X.h2(st === 'final' || R.n ? 'Every weight' : 'Projected lineup') + weightTable(e.id, d, R) + (top ? openLine(e) : extA(e.flo, 'Open on FloWrestling ›')));
  }
  function meetPage(e) {
    const ds = e.duals || []; let w = 0, l = 0; for (const d of ds) { w += d.wl === 'W'; l += d.wl === 'L'; }
    const cards = ds.map((d, i) => { const R = dualRows(e, d), st = dstate(e, d, R.n), ws = R.rows.filter(r => !r.adj), dw = d.wl === 'W', dl = d.wl === 'L', cols = `style="grid-template-columns:54px repeat(${ws.length},minmax(0,1fr)) 26px"`, cell = v => (v ? v : '<i>·</i>'), tot = v => (typeof v === 'number' && st !== 'tocome' ? v : '–');
      const ls = ws.length && (st === 'final' || R.n) ? `<div class="xls"><div class="xlsr h" ${cols}><span class="t">WT</span>${ws.map(r => `<span>${E(r.w)}</span>`).join('')}<span class="xtt">T</span></div><div class="xlsr${dl ? ' lo' : ''}" ${cols}><span class="t">${E(C.team)}</span>${ws.map(r => `<span>${cell(r.a)}</span>`).join('')}<span class="xtt">${tot(d.us)}</span></div><div class="xlsr${dw ? ' lo' : ''}" ${cols}><span class="t">${E(X.oname(d.opp))}</span>${ws.map(r => `<span>${cell(r.o)}</span>`).join('')}<span class="xtt">${tot(d.them)}</span></div></div>` : '';
      const facts = st === 'final' || R.n ? `<span><small>BOUTS</small>${R.won}-${R.lost}</span><span><small>FALLS</small>${R.fa}-${R.fo}</span>${R.open.length ? `<span class="ow"><small>OPEN WT</small>${R.open.map(E).join(' · ')}</span>` : ''}` : '';
      return `<a class="xdq" href="#tm/ev/${E(e.id)}/d/${i}">${sboard(e, d, st)}${ls}<div class="xdqf">${facts}<span class="go">${st === 'final' || R.n ? 'Every weight' : 'Lineup'} ›</span></div></a>`; }).join('');
    return sh('Event', ident(logo(e.logo), evName(e), evSub(e)) + X.h2(`${E(C.team)}’s duals`, w + l ? `<span>${w}-${l}</span>` : '') + cards + openLine(e));
  }

  // ---- a bout's scorebook: the feed's moves by period, each side's points per period when the moves add up to the score
  const mpts = s => { s = String(s || ''); const p = /^([+-])(\d+)/.exec(s); if (p) return (p[1] === '-' ? -1 : 1) * +p[2]; if (NOTE.test(s) && !/\d\s*$/.test(s)) return 0; const m = /(\d+)\s*$/.exec(s); return m ? +m[1] : 0; };
  const PEN = /^\+\d/, NOTE = /^(penalty|stalling|caution|warning|unsportsmanlike|misconduct|injury|illegal|technical|fleeing|false start|locked hands)/i;
  function book(moves, score) {
    let ta = 0, tb = 0; const per = [];
    const lab = (t, p) => { t = String(t || ''); return !t ? '' : /^\+\d/.test(t) ? 'Points added <i>+' + p + '</i>' : /^-\d/.test(t) ? 'Points removed <i>−' + -p + '</i>' : E(tc(t.replace(/\s*\d+$/, ''))) + (p ? ` <i>+${p}</i>` : ''); };
    let fell = false;
    for (const p of moves || []) { let pa = 0, pb = 0, rows = ''; if (!(p.rows || []).length) continue;
      for (const r of p.rows || []) {
        if (r.choice) { rows += `<div class="xmv ch"><span class="a">${E(tc(r.me))}</span><span class="c">choice</span><span class="b">${E(tc(r.opp))}</span></div>`; continue; }
        const a = mpts(r.me), o = mpts(r.opp); pa += a; pb += o; let ma = String(r.me || ''), mo = String(r.opp || ''); if (/^fall/i.test(ma) || /^fall/i.test(mo)) fell = true;
        if (PEN.test(mo) && NOTE.test(ma)) { mo = ma + ' ' + o; ma = ''; } else if (PEN.test(ma) && NOTE.test(mo)) { ma = mo + ' ' + a; mo = ''; }
        rows += `<div class="xmv"><span class="a${ma ? (a || !NOTE.test(ma) ? ' on' : ' on nt') : ''}">${lab(ma, a)}</span><span class="c">${E(String(r.clock || '').replace(/^0(?=\d:)/, ''))}</span><span class="b${mo ? (o || !NOTE.test(mo) ? ' on' : ' on nt') : ''}">${lab(mo, o)}</span></div>`; }
      ta += pa; tb += pb; per.push([/^\d+$/.test(String(p.period)) ? 'Period ' + p.period : String(p.period || ''), pa, pb, rows]); }
    const adds = !score || (score[0] === ta && score[1] === tb);
    return { ta, tb, adds, fell, n: per.length, html: per.map(([n, pa, pb, rows]) => `<div class="xper"><b>${adds ? pa : ''}</b><span>${E(n.toUpperCase())}</span><b>${adds ? pb : ''}</b></div>${rows}`).join('') };
  }
  // b: the feed's bout; score [Davie's, the other's] or null; who: [team under the Davie wrestler, team under the other]
  const first = n => { const p = String(X.dname(tc(n)) || '').trim().split(/\s+/); return p.length > 1 ? p[0] : ''; };
  function boutBody(b, score, who, headLine, extra) {
    const win = b.wl === 'W', B = book(b.moves, score), sc = score || (B.n && B.ta + B.tb ? [B.ta, B.tb] : null), [k, , t] = parts(b), fall = kindOf(b) === 'F';
    const bar = `<div class="xbar"><div class="sd${win ? '' : ' lo'}"><span class="sd1">${E(last(b.name))}</span><span class="sd2">${[first(b.name), who[0]].filter(Boolean).map(E).join(' · ')}</span><b>${sc ? sc[0] : ''}</b></div><div class="mid"><b>FINAL</b><span>${E((k + (t ? ' ' + t : '')).toUpperCase())}</span></div><div class="sd r${win ? ' lo' : ''}"><b>${sc ? sc[1] : ''}</b><span class="sd1">${b.opp ? E(last(b.opp)) : ''}</span><span class="sd2">${[b.opp && first(b.opp), who[1]].filter(Boolean).map(E).join(' · ')}</span></div></div>`;
    const end = B.n && fall && !B.fell ? `<div class="xmv end"><span class="a${win ? ' on' : ''}">${win ? 'Fall' : ''}</span><span class="c">${E(t)}</span><span class="b${win ? '' : ' on'}">${win ? '' : 'Fall'}</span></div>` : '';
    return `<div class="xlvh">${headLine}</div>${bar}<div class="xres">${E(last(win ? b.name : b.opp))} won by ${E(how(b))}</div>${B.html}${end}${extra || ''}${extA(b.url, 'Open on FloWrestling ›')}`;
  }
  function evBout(e, n) {
    const b = (e.bouts || [])[n]; if (!b || !(b.wl === 'W' || b.wl === 'L')) return sh('Bout', none('No result for this bout'));
    const ds = e.duals || [], d = ds.find(y => y.opp === b.dual) || (ds.length === 1 ? ds[0] : null), di = d ? ds.indexOf(d) : -1, R = d ? dualRows(e, d) : null, r = R && R.rows.find(y => y.i === n);
    const opp = X.oname(b.oppTeam || (d && d.opp) || ''), back = ds.length > 1 && di >= 0 ? `#tm/ev/${E(e.id)}/d/${di}` : `#tm/ev/${E(e.id)}`;
    const tiles = r && d ? X.h2('Team points') + `<div class="stt xt three">${tile('THIS BOUT', '+' + (r.win ? r.a : r.o), E(r.win ? C.team : opp))}${tile('AFTER ' + E(b.weight), `${r.run[0]}-${r.run[1]}`, `${E(C.team)}-${E(opp)}`, ` href="${back}"`)}${R.done ? tile('DUAL FINAL', `${E(d.us)}-${E(d.them)}`, `${E(C.team)}-${E(opp)}`, ` href="${back}"`) : ''}</div>` : '';
    return sh('Bout', `<a class="xctx" href="${back}">${E(evName(e))} · ${E(e.label || X.dlab(e.date))}</a>` + boutBody(b, Array.isArray(b.score) ? b.score : null, [C.team, opp], [b.weight, b.level === 'JV' ? 'JV' : 'Varsity', `${C.team} vs ${opp}`].map(E).join(' · '), tiles));
  }
  function tourBout(t, n) {
    const [wi, j] = String(n || '').split('-').map(Number), d = (t.davie || [])[wi], b = d && (d.bouts || [])[j]; if (!b || !(b.wl === 'W' || b.wl === 'L')) return sh('Bout', none('No result for this bout'));
    const m = /(\d+)-(\d+)/.exec(b.result || ''), cd = codes(t);
    return sh('Bout', `<a class="xctx" href="#tm/ev/${E(t.id)}">${E(t.name)} · ${E(X.dlab(t.iso, t.isoEnd))}</a>` + boutBody(Object.assign({ name: d.name }, b), m ? [+m[1], +m[2]] : null, [C.team, b.oppTeam || ''], [d.weight, d.level === 'JV' ? 'JV' : 'Varsity', rnd(b.round), b.bout && 'Bout ' + b.bout, b.mat && matN(b.mat)].filter(Boolean).map(E).join(' · ')));
  }

  function evPage(id, sub, n) {
    if (!X.want(BASE) && !(D.tournaments && D.events)) return sh('Event', X.waitB());
    const tp = pieceOf('tournaments', id), ep = tp == null ? pieceOf('events', id) : null;
    if (tp == null && ep == null) return sh('Event', X.ready(BASE) ? none('No results for this event') : X.waitB());
    const sec = tp != null ? 'tournaments' : 'events', pc = tp != null ? tp : ep;
    X.want(BASE.concat(pc === true ? [] : [[sec, pc]], sec === 'events' ? [['eventInfo'], ['lastYear']] : [], evDay() ? X.tneeds(X.newestT()) : []));
    const it = itemOf(sec, id, pc); if (!it) return sh(sub === 'b' ? 'Bout' : sub === 'd' ? 'Dual' : 'Event', X.waitB());
    if (sec === 'tournaments') return sub === 'b' ? tourBout(it, n) : tourPage(it);
    if (sub === 'b') return evBout(it, +n);
    if (sub === 'd') return dualPage(it, +n, false);
    return (it.duals || []).length === 1 ? dualPage(it, 0, true) : meetPage(it);
  }

  // ---- About (#tm/about): what each part is built from, and when the team data was last updated. Titles and facts only.
  function aboutPage() {
    const ok = X.want([['season'], ['schedule'], ['tournaments', '_order'], ['asof'], ['rankings']]), rk = X.RK(), asof = X.all('asof');
    if (!ok && asof === undefined) return sh('About', X.waitB(), 'team');
    const rd = rk.wrestlers && rk.wrestlers.readAt ? (t => (isNaN(t) ? '' : X.dlab(X.dayET(t)) + ' · ' + X.clock(t)))(Date.parse(rk.wrestlers.readAt)) : '', ls = rk.team && rk.team.lastSeason, tsrc = new Set(X.SCH().map(s => String(s.timeSrc || '')));
    const row = (a, b, c) => `<div class="xar"><small>${a}</small><div><b>${b}</b>${c ? `<span>${c}</span>` : ''}</div></div>`;
    const sched = ['Coaches’ schedule', [...tsrc].some(y => /NFHS/.test(y)) && 'NFHS Network', [...tsrc].some(y => /FloWrestling/.test(y)) && 'FloWrestling'].filter(Boolean).join(' · ');
    return sh('About', X.h2('Team data') + `<div class="xl">${row('Updated', typeof asof === 'string' && asof ? E(asof) : '–')}</div>`
      + X.h2('Built from') + `<div class="xl">${row('Schedule', sched, 'Opponents, sites, start times')}${row('Results', 'FloWrestling', 'Dual results, brackets, team scores, moves')}${row('Rankings', 'NCHSAA', ls && ls.asOf ? 'Dual-team ranking · ' + E(ls.asOf) : 'Dual-team ranking')}${row('Roster', 'RankWrestlers', ['Ranks, records, grades', rd && 'read ' + E(rd)].filter(Boolean).join(' · '))}</div>`
      + X.h2('Notice') + '<div class="xl"><div class="xar one"><div><b>Unofficial</b><span>Not run by any school, the NCHSAA, FloWrestling or RankWrestlers</span></div></div></div>', 'team');
  }

  // ---- what team.js asks
  const link = (kind, id, i, j) => (!id ? '' : kind === 'dual' ? ` href="#tm/ev/${E(id)}/d/${+i}"` : kind === 'tb' ? ` href="#tm/ev/${E(id)}/b/${+i}-${+j}"` : ` href="#tm/ev/${E(id)}"`);
  const foot = () => (cssOk ? '<a class="xab" href="#tm/about">About ›</a>' : '');
  function route(r) { sheet(); if (r[1] === 'about') return aboutPage(); if (r[1] === 'ev' && r[2]) { let id = r[2]; try { id = decodeURIComponent(id); } catch (e) {} return evPage(id, r[3], r[4]); } return null; }
  function click(a, e) {
    if (a.dataset.tm !== 'xw') return false;
    e.preventDefault(); const o = OPENW[a.dataset.id] || (OPENW[a.dataset.id] = {}), i = a.dataset.i; if (o[i]) delete o[i]; else o[i] = 1;
    if (typeof render === 'function') render(true); return true;
  }
  return { route, link, foot, click };
})();
