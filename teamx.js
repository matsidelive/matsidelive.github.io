// DC Wrestling, event pages (Neil, 2026-12-26: "Go ahead and publish all of this to the live app"; stage D). Davie at a tournament, inside the team section:
//   #tm/ev/<id>            a tournament (place, points, every Davie wrestler with his bouts under his row)
//   #tm/about              what the team section is built from, and when the team data was last updated
// Loaded by team.js (so only by devices Neil switched on) and drawn with its loader, header and bar (TEAM.x). One tournament piece is read per page.
// Since stage 2 of ONE-APP-PLAN.md (2026-12-29) a dual night, a dual and every bout's scorebook are the event's own pages (dmeet.js: #e/<event>/dm, /dn,
// /dn/<dual>; the bout page #wl/v/<event>~<bout>): team.js sends their old addresses here on to those, and a tournament bout's row links to its bout page.
// With this file missing the team section works without these two pages: team.js asks TEAMX only when it exists.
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
  const tc = n => { const s = String(n || ''); return s && (s === s.toLowerCase() || s === s.toUpperCase()) ? s.toLowerCase().replace(/(^|[\s'’-])([a-z])/g, (m, a, b) => a + b.toUpperCase()) : s; };
  const nm = n => E(X.dname(tc(n)));
  const kindOf = b => b.type || (r => /^Fall/.test(r) ? 'F' : /^Tech/.test(r) ? 'TF' : /^Major/.test(r) ? 'MD' : /^Decision/.test(r) ? 'DEC' : /^Forfeit/.test(r) ? 'FOR' : /^Default/.test(r) ? 'DEF' : '')(String(b.result || ''));
  // "Fall 1:58", "TF 0-15", "MD 2-12", "Dec 6-11", "Forfeit": the feed's score, Davie's first
  const shortR = b => { const r = String(b.result || ''), t = kindOf(b); if (t === 'FOR') return 'Forfeit'; if (t === 'F') return r.replace(/ · /g, ' ');
    const m = r.match(/(\d+-\d+)/), k = { TF: 'TF', MD: 'MD', DEC: 'Dec', DEF: 'Default' }[t]; return k ? k + (m && t !== 'DEF' ? ' ' + m[1] : '') : r.replace(/ · /g, ' '); };
  // "fall · 3:26", "major decision · 12-2", "tech fall · 18-0 · 2:22": the winner's score first
  const parts = b => { const r = String(b.result || ''), sc = r.match(/(\d+)-(\d+)/), tm = (r.match(/(\d+:\d\d)/) || [])[1] || '';
    return [r.replace(/\s*\d+-\d+/, '').replace(/\s*·\s*\d+:\d\d/, '').replace(/\s*·\s*$/, '').trim(), sc ? Math.max(+sc[1], +sc[2]) + '-' + Math.min(+sc[1], +sc[2]) : '', tm]; };
  const tile = (l, v, s, attr) => `<a${attr || ''}><small>${l}</small><b>${v}</b>${s ? `<span>${s}</span>` : ''}</a>`;
  const ident = (logo, name, sub) => `<div class="xid">${logo}<div class="tx"><b>${E(name)}</b><span>${E(sub)}</span></div></div>`;
  const logo = (p, alt) => { const t = X.lg(p, alt); return /<img/.test(t) ? t : ''; };
  const none = t => `<div class="tmno">${t}</div>`;
  const BK = '\u0001';
  // the team header and bar, with ‹ beside the screen name: back to the page it was opened from, at the same place (team.js keeps each page's place)
  const sh = (tag, body, act) => X.shellT(BK, act || 'sched', cssOk ? body : X.waitB()).replace(BK, `<a class="hbk" href="#back" aria-label="Back">‹</a><a class="xbt" href="#back">${E(tag)}</a>`);

  // ---- one item of a section kept as a piece per item (tournaments)
  const pieceOf = (s, id) => { const a = X.all(s); if (Array.isArray(a)) return a.some(y => y && y.id === id) ? true : null; const o = D[s] && D[s]._order, r = Array.isArray(o) ? o.find(y => Array.isArray(y) && y[0] === id) : null; return r ? r[1] : null; };
  const itemOf = (s, id, p) => (p === true ? X.all(s).find(y => y && y.id === id) : D[s] && D[s][p]);
  const BASE = [['season'], ['schedule'], ['tournaments', '_order']];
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
  function brow(t, b, cd, fin) {
    const done = b.wl === 'W' || b.wl === 'L', opp = b.opp ? nm(b.opp) + (b.oppTeam ? ` <u>${E(cd[b.oppTeam] || b.oppTeam)}</u>` : '') : '';
    if (b.bye) return `<div class="xbr lo"><span class="xrd">${E(rnd(b.round))}</span><span class="xrs">Bye</span><span class="xop"></span><i></i></div>`;
    if (!done) { const wh = [b.bout && 'Bout ' + b.bout, b.mat && matN(b.mat)].filter(Boolean).join(' · ');
      return `<div class="xbr pd"><span class="xrd">${E(rnd(b.round))}</span><span class="xrs">${b.result ? E(shortR(b)) : fin ? 'Not posted' : E(wh || 'To come')}</span><span class="xop">${opp}</span><i></i></div>`; }
    const ba = X.tbA(t, b), tg = ba ? 'a' : 'div'; // the bout's own page (#wl/v/<event>~<bout>), by FloWrestling's bout id
    return `<${tg} class="xbr${b.wl === 'W' ? '' : ' lo'}"${ba}><span class="xrd">${E(rnd(b.round))}</span><span class="xrs">${b.wl} ${E(shortR(b))}</span><span class="xop">${opp}</span><i>${ba ? '›' : ''}</i></${tg}>`;
  }
  function tourPage(t) {
    const id = t.id, live = t.status === 'live', fin = t.status === 'final', [pl, pts] = X.tscore(t), [w, l] = X.tb(t), cd = codes(t), op = OPENW[id] || (OPENW[id] = {});
    const ent = (t.davie || []).map((d, i) => ({ d, i, r: rec(d) })), inn = ent.filter(e => !e.d.out), jv = inn.some(e => e.d.level === 'JV'), out = ent.filter(e => e.d.out);
    const byW = (a, b) => a.d.weight - b.d.weight || (a.d.level === 'JV') - (b.d.level === 'JV');
    const placed = inn.filter(e => e.d.place).sort((a, b) => plN(a.d.place) - plN(b.d.place) || byW(a, b)), rest = inn.filter(e => !e.d.place).sort(byW), next = live ? upNext(t) : [];
    const ev = X.evA(X.fid(t.flo), t.name);
    const wrow = e => { const d = e.d, o = !!op[e.i], lb = real(d).slice(-1)[0], has = (d.bouts || []).length > 0, n = e.r[0] + e.r[1];
      return `<a class="xwr${o ? ' open' : ''}"${has ? ` data-tm="xw" data-id="${E(id)}" data-i="${e.i}"` : ''}><span class="xwt">${E(d.weight)}</span><div class="tx"><b>${nm(d.name)}${jv ? `<em class="tg">${d.level === 'JV' ? 'JV' : 'VAR'}</em>` : ''}</b>${d.place && lb ? `<span>${e.r[0]}-${e.r[1]} · ${E(lastb(lb))}</span>` : ''}</div>${d.place ? `<span class="xpl">${E(d.place)}</span>` : `<span class="xpl rc">${n ? e.r[0] + '-' + e.r[1] : ''}</span>`}<i${has ? ' class="chev"' : ''}></i></a>`
        + (o ? `<div class="xbl">${(d.bouts || []).map(b => brow(t, b, cd, fin)).join('')}</div>` : ''); };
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

  function evPage(id) {
    if (!X.want(BASE) && !D.tournaments) return sh('Event', X.waitB());
    const tp = pieceOf('tournaments', id);
    if (tp == null) return sh('Event', X.ready(BASE) ? none('No results for this event') : X.waitB());
    X.want(BASE.concat(tp === true ? [] : [['tournaments', tp]], evDay() ? X.tneeds(X.newestT()) : []));
    const it = itemOf('tournaments', id, tp); return it ? tourPage(it) : sh('Event', X.waitB());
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
  const link = (kind, id) => (id && kind === 'tour' ? ` href="#tm/ev/${E(id)}"` : ''); // Davie's page at a tournament
  const foot = () => (cssOk ? '<a class="xab" href="#tm/about">About ›</a>' : '');
  function route(r) { sheet(); if (r[1] === 'about') return aboutPage(); if (r[1] === 'ev' && r[2]) { let id = r[2]; try { id = decodeURIComponent(id); } catch (e) {} return evPage(id); } return null; }
  function click(a, e) {
    if (a.dataset.tm !== 'xw') return false;
    e.preventDefault(); const o = OPENW[a.dataset.id] || (OPENW[a.dataset.id] = {}), i = a.dataset.i; if (o[i]) delete o[i]; else o[i] = 1;
    if (typeof render === 'function') render(true); return true;
  }
  return { route, link, foot, click };
})();
