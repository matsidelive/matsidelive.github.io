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

  // ---- About (#tm/about): what each part is built from, and when the team data was last updated. Titles and facts only.
  function aboutPage() {
    const ok = X.want([['season'], ['schedule'], ['asof'], ['rankings']]), rk = X.RK(), asof = X.all('asof');
    if (!ok && asof === undefined) return sh('About', X.waitB(), 'team');
    const rd = rk.wrestlers && rk.wrestlers.readAt ? (t => (isNaN(t) ? '' : X.dlab(X.dayET(t)) + ' · ' + X.clock(t)))(Date.parse(rk.wrestlers.readAt)) : '', ls = rk.team && rk.team.lastSeason, tsrc = new Set(X.SCH().map(s => String(s.timeSrc || '')));
    const row = (a, b, c) => `<div class="xar"><small>${a}</small><div><b>${b}</b>${c ? `<span>${c}</span>` : ''}</div></div>`;
    const sched = ['Coaches’ schedule', [...tsrc].some(y => /NFHS/.test(y)) && 'NFHS Network', [...tsrc].some(y => /FloWrestling/.test(y)) && 'FloWrestling'].filter(Boolean).join(' · ');
    return sh('About', X.h2('Team data') + `<div class="xl">${row('Updated', typeof asof === 'string' && asof ? E(asof) : '–')}</div>`
      + X.h2('Built from') + `<div class="xl">${row('Schedule', sched, 'Opponents, sites, start times')}${row('Results', 'FloWrestling', 'Dual results, brackets, team scores, moves')}${row('Rankings', 'NCHSAA', ls && ls.asOf ? 'Dual-team ranking · ' + E(ls.asOf) : 'Dual-team ranking')}${row('Roster', 'RankWrestlers', ['Ranks, records, grades', rd && 'read ' + E(rd)].filter(Boolean).join(' · '))}</div>`
      + X.h2('Notice') + '<div class="xl"><div class="xar one"><div><b>Unofficial</b><span>Not run by any school, the NCHSAA, FloWrestling or RankWrestlers</span></div></div></div>', 'team');
  }

  // ---- what team.js asks
  const foot = () => (cssOk ? '<a class="xab" href="#tm/about">About ›</a>' : '');
  function route(r) { sheet(); if (r[1] === 'about') return aboutPage(); if (r[1] === 'ev' && r[2]) { let id = r[2]; try { id = decodeURIComponent(id); } catch (e) {} return evPage(id); } return null; }
  function click(a, e) {
    if (a.dataset.tm !== 'xw') return false;
    e.preventDefault(); const o = OPENW[a.dataset.id] || (OPENW[a.dataset.id] = {}), i = a.dataset.i; if (o[i]) delete o[i]; else o[i] = 1;
    if (typeof render === 'function') render(true); return true;
  }
  return { route, foot, click };
})();
