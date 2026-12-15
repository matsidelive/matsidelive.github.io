// Wide screens: iPad, Mac and PC (Neil, 2026-12-14: "let's go ahead and spin this up and let me see it on my mac and ipad"; draft for Neil only).
// On only where ?wide=1 was opened (kept on that browser; ?wide=0 clears it) and the window is 700 px or wider. Off, nothing here runs and
// the app is the phone app. Board: Mockups/Wide screens/Wide screens - fixed tabs + Control Center.
// Left rail instead of the bottom bar; fixed tabs: Bouts = list + the bout picked; Mats = grid of mats; Brackets = weights + drawn bracket;
// Event, Scores: one centered column, with a wrestler or team opening beside it. Control Center: your own row of panes (saved on this device).
const WIDE = (() => {
  const W = { on: false };
  const RAIL = 84, SPLIT = RAIL + 720; // two panes only when both get room (list ≥ 380, bout ≥ 320): no cut names (Neil, 2026-12-14)
  try { const q = new URLSearchParams(location.search).get('wide'); if (q === '1') localStorage.setItem('msl_wide', '1'); if (q === '0') localStorage.setItem('msl_wide', '0'); } catch (e) {}
  const want = () => { try { if (localStorage.getItem('msl_wide') === '0') return false; return localStorage.getItem('msl_wide') === '1' || !!ACC.ownDev; } catch (e) { return false; } }; // ?wide=1 on this browser, or any of Neil's own devices (Neil only for now)
  const split = () => innerWidth >= SPLIT;
  function check() { const on = want() && innerWidth >= 700 && Math.min(screen.width, screen.height) >= 600; /* never a phone, not even on its side */ document.documentElement.classList.toggle('wide', on); const ch = on !== W.on; W.on = on; return ch; }
  let rz = 0; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { const ch = check(); if (ch || W.on) { LASTHTML = ''; ch ? render() : soft(); } }, 120); });

  // ---- pieces of a screen made by shell() ----
  const MO = '<main class="body">';
  const parts = h => { const i = h.indexOf(MO), j = h.lastIndexOf('</main>'); return i < 0 || j < 0 ? null : [h.slice(0, i), h.slice(i + MO.length, j), h.slice(j + 7)]; };
  const bodyOf = h => (parts(h) || [0, ''])[1];
  const pane = (k, cls, inner, head) => `<section class="wp ${cls}" data-sk="${E(k)}">${head || ''}<div class="wpi">${inner}</div></section>`;
  const wrap = (h, list, cls) => { const p = parts(h); return p ? p[0] + `<main class="body wsplit ${cls || ''}">${list.join('')}</main>` + p[2] : h; };
  const mark = (body, href) => href ? body.replace(`href="${href}"`, `href="${href}" data-wsel="1"`) : body;
  const firstBout = (id, body) => { const x = body.match(new RegExp(`href="#e/${String(id).replace(/\W/g, '\\$&')}/bout/([^"]+)"`)); return x ? decodeURIComponent(x[1]) : null; };
  const brTools = body => body.replace(/(<button class="brfsb brfl"[\s\S]*?<\/button>)/g, '<div class="wbrb"><button class="wfit" data-act="brfit">Fit</button>$1</div>');

  const SEL = {}, LEFT = {}, BR = {}; // per event: bout picked, the tab a pick came from, weight picked
  const RIGHT = { bout: boutPage, w: wrestlerPage, pf: profilePage, t: teamPage, wt: weightPage };
  const TABK = ['event', 'now', 'bouts', 'brackets', 'scores', 'cc'];

  function leftFor(id, m, lk) { // the tab's own screen, as it would draw alone
    return { event: eventTab, now: nowTab, bouts: boutsTab, brackets: bracketsTab, scores: scoresTab }[lk](id, m);
  }
  function page(id, m, pg, rest) {
    check(); if (!W.on) return null;
    if (pg === 'cc') { LEFT[id] = 'cc'; return cc(id, m); }
    if (TABK.includes(pg)) LEFT[id] = pg;
    let newBr = false; if (pg === 'wt') { newBr = BR[id] !== rest[0]; BR[id] = rest[0]; }
    if (pg === 'bout') SEL[id] = rest[0];
    const lk = LEFT[id] || 'bouts';
    if (RIGHT[pg] && lk === 'cc') return cc(id, m, [pg, rest]); // picked inside Control Center: opens as one more pane
    // Mats alone: every mat side by side
    if (pg === 'now') { const L = nowTab(id, m); return wrap(L, [pane(`${id}:now`, 'Lg', grid(bodyOf(L)))]); }
    // Brackets: weights on the left, the drawn bracket beside them
    if (pg === 'brackets' || pg === 'wt' || (RIGHT[pg] && lk === 'brackets')) {
      if (newBr && m.br[BR[id]]?.div) m.ui.div = m.br[BR[id]].div; // the weight picked shows in its own division's list
      const L = bracketsTab(id, m), lb = bodyOf(L); let br = BR[id] && m.br[BR[id]] ? BR[id] : (lb.match(/href="#e\/[^/]+\/wt\/([^"]+)"/) || [])[1];
      if (!br) return null; BR[id] = br;
      const R = RIGHT[pg] && pg !== 'wt' ? RIGHT[pg](id, m, rest) : weightPage(id, m, [br]);
      if (!split()) return pg === 'brackets' ? null : wrap(L, [pane(`${id}:wt:${br}`, 'Lg', brTools(bodyOf(R)))]);
      return wrap(L, [pane(`${id}:L:brackets`, 'Lw', mark(lb, `#e/${id}/wt/${br}`)), pane(`${id}:R:${pg}:${rest.join('/') || br}`, 'R Rbr', brTools(bodyOf(R)))]);
    }
    if (!split()) return null;
    // Bouts: the list, and the bout picked (or the first in the list) beside it
    if (pg === 'bouts' || (RIGHT[pg] && lk === 'bouts')) {
      const L = boutsTab(id, m), lb = bodyOf(L);
      let rp = pg, rr = rest; if (pg === 'bouts') { const b = SEL[id] && m.bouts.some(x => x.id === SEL[id]) ? SEL[id] : firstBout(id, lb); if (!b) return null; rp = 'bout'; rr = [b]; }
      const R = RIGHT[rp](id, m, rr);
      return wrap(L, [pane(`${id}:L:bouts`, 'L', mark(lb, `#e/${id}/${rp}/${rr.map(encodeURIComponent).join('/')}`)), pane(`${id}:R:${rp}:${rr.join('/')}`, 'R', bodyOf(R))]);
    }
    // Mats with a bout picked: the grid narrows, the bout beside it
    if (RIGHT[pg] && lk === 'now') { const L = nowTab(id, m); return wrap(L, [pane(`${id}:now`, 'Lg', grid(mark(bodyOf(L), `#e/${id}/${pg}/${rest.map(encodeURIComponent).join('/')}`))), pane(`${id}:R:${pg}:${rest.join('/')}`, 'R', bodyOf(RIGHT[pg](id, m, rest)))]); }
    // Event and Scores: a wrestler or team picked opens beside the list
    if (RIGHT[pg] && (lk === 'event' || lk === 'scores')) { const L = leftFor(id, m, lk); return wrap(L, [pane(`${id}:L:${lk}`, 'L', bodyOf(L)), pane(`${id}:R:${pg}:${rest.join('/')}`, 'R', bodyOf(RIGHT[pg](id, m, rest)))]); }
    return null;
  }
  const grid = b => `<div class="mgrid">${b}</div>`;

  // ---- Control Center: your own panes, side by side, each scrolling on its own ----
  const CCK = 'msl_cc', DEF = ['bouts', 'now', 'scores'];
  const ccGet = () => { try { const v = JSON.parse(localStorage.getItem(CCK)); return Array.isArray(v) ? v : DEF.slice(); } catch (e) { return DEF.slice(); } };
  const ccSet = v => { try { localStorage.setItem(CCK, JSON.stringify(v)); } catch (e) {} };
  const FK = ['nowMode', 'fFol', 'fWr', 'fTeam', 'fDiv', 'fWt', 'fMat'];
  function bare(m, fn) { const u = m.ui, s = {}; FK.forEach(k => { s[k] = u[k]; u[k] = null; }); try { return fn(); } finally { FK.forEach(k => { u[k] = s[k]; }); HFBAR = null; } } // a pane shows everything: the filters don't reach it
  function matPane(id, m, mat) { const q = queue(m)[mat] || [], P = position(m);
    const cards = q.map(x => { const b = boutForActivity(m, x); return b ? bcard(id, m, b, P) : ''; }).join('');
    return `<div class="blist">${cards || '<div class="card mut">Nothing on this mat right now</div>'}</div>`; }
  function ccPane(id, m, k) { // [title, body, class]
    const [t, ...r] = k.split(':'), v = r.join(':');
    return bare(m, () => {
      if (t === 'bouts') return ['Bouts', bodyOf(boutsTab(id, m))];
      if (t === 'now') return ['Mats', bodyOf(nowTab(id, m))];
      if (t === 'scores') return ['Scores', bodyOf(scoresTab(id, m))];
      if (t === 'event') return ['Event', bodyOf(eventTab(id, m))];
      if (t === 'mat') return [ML(v), matPane(id, m, v)];
      if (t === 'w') { const e = entrants(m).find(x => x.key === v); return [e ? e.name : 'Wrestler', bodyOf(wrestlerPage(id, m, [v]))]; }
      if (t === 't') return [schoolName(v), bodyOf(teamPage(id, m, [v]))];
      if (t === 'wt') { const br = m.br[v]; return [br ? String(br.weight) + (m.divs.length > 1 ? ' ' + br.div : '') : 'Bracket', brTools(bodyOf(weightPage(id, m, [v]))), 'Rbr']; }
      if (t === 'bout') { const b = m.bouts.find(x => x.id === v); return [b ? `Bout ${b.n || ''}`.trim() : 'Bout', bodyOf(boutPage(id, m, [v]))]; }
      if (t === 'pf') return ['Profile', bodyOf(profilePage(id, m, [v]))];
      return [k, ''];
    });
  }
  function cc(id, m, pick) {
    const keys = ccGet().filter(k => !/^(wt|bout):/.test(k) || m.br[k.slice(3)] || m.bouts.some(b => 'bout:' + b.id === k));
    let temp = pick ? pick[0] + ':' + pick[1].join('/') : null; if (temp && keys.includes(temp)) temp = null;
    const head = (k, t, i) => `<div class="wph"><b>${E(t)}</b>${i == null ? `<button class="wpin" data-act="ccpin" data-v="${E(k)}">Keep</button><a class="wpx" href="#e/${E(id)}/cc" aria-label="Close">✕</a>` : `<button class="wpx" data-act="ccx" data-v="${i}" aria-label="Close">✕</button>`}</div>`;
    const ps = keys.map((k, i) => { const [t, b, c] = ccPane(id, m, k); return pane(`${id}:cc:${k}`, 'C ' + (c || ''), b, head(k, t, i)); });
    if (temp) { const [t, b, c] = ccPane(id, m, temp); ps.push(pane(`${id}:cc:${temp}`, 'C tmp ' + (c || ''), b, head(temp, t))); }
    // no panes: the choices sit on the page instead of an empty row (Neil, 2026-12-15: "this can be improved")
    if (!ps.length) ps.push(`<section class="wp wccempty"><div class="wpi"><div class="sheet"><h2>Add pane</h2>${ccSheet(id, m)}</div></div></section>`);
    else ps.push(`<section class="wp wadd"><button class="waddb" data-act="ccadd"><b>+</b>Add pane</button></section>`);
    const h = shell({ ev: m.info.title, title: 'Control Center', tabs: true, id, active: 'cc', body: '' });
    return wrap(h, ps, 'cc' + (temp ? ' hastmp' : ''));
  }
  function ccSheet(id, m) {
    const have = new Set(ccGet()), b = (k, l) => `<button class="fc${have.has(k) ? ' on' : ''}" data-act="ccpick" data-v="${E(k)}"><span>${E(l)}</span>${have.has(k) ? '<i>✕</i>' : ''}</button>`;
    const mats = [...new Set([...Object.keys(queue(m)), ...Object.values(m.matSeen || {})])].sort((a, c) => (parseInt(a.replace(/\D/g, '')) || 0) - (parseInt(c.replace(/\D/g, '')) || 0));
    const f = fol(id), st = Store.get(), fw = entrants(m).filter(p => followsW(id, p.key));
    const brs = m.divs.flatMap(d => d.brackets.map(br => [br.id, String(br.weight) + (m.divs.length > 1 ? ' ' + d.name : '')]));
    const sec = (t, n, items) => items.length ? `<div class="sgh">${t}</div><div class="fchips fg${n}">${items.join('')}</div>` : '';
    return `${sec('Screens', 4, [b('bouts', 'Bouts'), b('now', 'Mats'), b('scores', 'Scores'), b('event', 'Event')])}
      ${sec('One mat', 4, mats.map(x => b('mat:' + x, ML(x))))}
      ${sec('Following', 3, [...fw.map(p => b('w:' + p.key, p.name)), ...f.teams.map(t => b('t:' + t, schoolName(t)))])}
      ${sec('Bracket', 6, brs.map(([k, l]) => b('wt:' + k, l)))}`;
  }
  const ccSheetOf = (id, m) => `<div class="sheetbg" data-act="closesheet"><div class="sheet" data-stop="1"><div class="grab"></div><h2>Add pane</h2>${ccSheet(id, m)}<div class="sfoot"><button class="btn" data-act="closesheet">Done</button></div></div></div>`;

  // ---- rail: Control Center after the fixed tabs ----
  const CCI = '<rect x="3" y="4" width="5" height="16" rx="1.3"/><rect x="10" y="4" width="5" height="16" rx="1.3"/><path d="M19.5 9v6M16.5 12h6"/>';
  W.railExtra = (id, active) => !W.on ? '' : `<i class="wrsep"></i><a class="tab wcc${active === 'cc' ? ' on' : ''}" href="#e/${E(id)}/cc"><i><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${CCI}</svg></i>Control Center</a>`;

  // ---- each pane keeps its place through refreshes and picks ----
  const SCY = {}; let snapTo = null;
  document.addEventListener('scroll', e => { const p = e.target; if (p.classList?.contains('wp') && p.dataset.sk) SCY[p.dataset.sk] = p.scrollTop; if (p.classList?.contains('wsplit')) SCY['x:' + location.hash] = p.scrollLeft; }, { passive: true, capture: true });
  W.after = () => {
    if (check()) { LASTHTML = ''; setTimeout(render); return; } // sign-in finished after the first screen: switch now
    if (!W.on) return;
    rzApply();
    $app.querySelectorAll('.wp[data-sk]').forEach(p => { const y = SCY[p.dataset.sk]; if (y && Math.abs(p.scrollTop - y) > 1) p.scrollTop = y; });
    const row = $app.querySelector('.wsplit.cc');
    if (row) { const x = SCY['x:' + location.hash]; if (row.classList.contains('hastmp') && snapTo !== location.hash) { snapTo = location.hash; row.scrollLeft = row.scrollWidth; } else if (x != null) row.scrollLeft = x; }
  };

  // ---- actions ----
  document.addEventListener('click', e => {
    if (!W.on) return;
    const a = e.target.closest('[data-act]'); if (!a) return;
    const act = a.dataset.act, v = a.dataset.v, r = route(), id = r[1], m = id && M[id];
    if (act === 'brfs') { document.querySelectorAll('.brsc.fsone').forEach(x => x.classList.remove('fsone')); a.closest('.wp, .body')?.querySelector('.brsc')?.classList.add('fsone');
      /* a bracket shrunk by Fit grows to the full screen's width (never past 100%) */
      setTimeout(() => { const sc = document.querySelector('.brsc.fsone'), row = sc?.querySelector('.brrow'); if (!row) return;
        row.style.zoom = ''; const z = Math.min(1, (sc.clientWidth - 24) / row.scrollWidth * 0.98); if (z > BRZ) BRZ = z; brZoomApply(); sc.scrollLeft = 0; }, 60);
      return; } // only this pane's bracket goes full screen
    if (!['ccadd', 'ccpick', 'ccx', 'ccpin', 'brfit'].includes(act)) return;
    e.preventDefault(); e.stopPropagation();
    if (act === 'ccadd' && m) return openSheet(ccSheetOf(id, m));
    if (act === 'ccpick') { const l = ccGet(), i = l.indexOf(v); i < 0 ? l.push(v) : l.splice(i, 1); ccSet(l); const s = document.querySelector('.sheet'), y = s?.scrollTop; if (s) { openSheet(ccSheetOf(id, m)); const n = document.querySelector('.sheet'); if (n && y) n.scrollTop = y; } LASTHTML = ''; return soft(); }
    if (act === 'ccx') { const l = ccGet(); l.splice(+v, 1); ccSet(l); LASTHTML = ''; return soft(); }
    if (act === 'ccpin') { const l = ccGet(); if (!l.includes(v)) l.push(v); ccSet(l); return go(`e/${id}/cc`); }
    if (act === 'brfit') { const sc = a.closest('.wp, .body')?.querySelector('.brsc'), row = sc?.querySelector('.brrow'); if (!row) return;
      /* measured at full size (Safari reports a zoomed row's width differently); Fit may go below the 35% pinch floor: a big
         bracket in an iPad's portrait pane needs ~28% */
      row.style.zoom = ''; const nat = row.scrollWidth; BRZ = Math.max(0.15, Math.min(2, (sc.clientWidth - 24) / nat * 0.98)); brZoomApply(); sc.scrollLeft = 0; sc.scrollTop = 0; }
  }, true);
  // Mac trackpad pinch on a bracket: Chrome and Edge send ctrl + wheel, Safari sends gesture events
  document.addEventListener('wheel', e => { if (!W.on || !e.ctrlKey) return; const sc = e.target.closest?.('.brsc'); if (!sc) return; e.preventDefault();
    BRZ = Math.max(Math.min(0.35, BRZ), Math.min(2, BRZ * Math.exp(-e.deltaY * 0.01))); brZoomApply(); }, { passive: false });
  let gz = 1; document.addEventListener('gesturestart', e => { if (W.on && e.target.closest?.('.brsc')) { e.preventDefault(); gz = BRZ; } });
  document.addEventListener('gesturechange', e => { if (W.on && e.target.closest?.('.brsc')) { e.preventDefault(); BRZ = Math.max(Math.min(0.35, gz), Math.min(2, gz * e.scale)); brZoomApply(); } });

  // ---- resize: a bar on each pane's right edge; widths kept on this device (a Mac window and an iPad differ) (Neil, 2026-12-15: "no resize drag bar") ----
  const RZK = 'msl_ccw', rzGet = () => { try { return JSON.parse(localStorage.getItem(RZK)) || {}; } catch (e) { return {}; } };
  const rzKey = p => (p.dataset.sk || '').replace(/^\d+:/, '').replace(/^(R):.*/, '$1'); // the right pane of a split is one width whatever it shows
  function rzApply() {
    const W0 = rzGet();
    $app.querySelectorAll('.wsplit > .wp[data-sk]').forEach(p => {
      const nx = p.nextElementSibling, last = !nx || nx.classList.contains('wadd');
      if (!last && !nx.classList.contains('wrz')) p.insertAdjacentHTML('afterend', '<i class="wrz" title="Drag to resize · double-click to reset"></i>'); // a bar between panes, not inside one (panes scroll)
      const w = W0[rzKey(p)]; if (w) { p.style.flex = `0 0 ${w}px`; p.style.maxWidth = 'none'; p.style.minWidth = '0'; } else { p.style.flex = ''; p.style.maxWidth = ''; p.style.minWidth = ''; }
    });
  }
  let RZ = null;
  document.addEventListener('pointerdown', e => {
    if (!W.on) return;
    const h = e.target.closest?.('.wrz');
    if (h) { const p = h.previousElementSibling; RZ = { p, x: e.clientX, w: p.getBoundingClientRect().width }; h.setPointerCapture?.(e.pointerId); document.documentElement.classList.add('wrzing'); e.preventDefault(); return; }
    const hd = e.target.closest?.('.wsplit.cc .wph'); if (!hd || e.target.closest('button, a')) return;
    const p = hd.parentElement, i = p.querySelector('[data-act="ccx"]')?.dataset.v; if (i == null) return; // only saved panes move
    DR = { p, i: +i, x: e.clientX, on: false, id: e.pointerId };
  });
  // ---- drag a pane by its title bar to change the order (Neil, 2026-12-15: "dragging and dropping these to change the order") ----
  let DR = null;
  // where it lands: among the other saved panes (the one being dragged has moved, so it can't count)
  const drTarget = x => { const ps = [...$app.querySelectorAll('.wsplit.cc > .wp')].filter(q => q.querySelector('[data-act="ccx"]') && !q.classList.contains('wdrag')); let t = ps.length; for (let k = 0; k < ps.length; k++) { const r = ps[k].getBoundingClientRect(); if (x < r.left + r.width / 2) { t = k; break; } } return [t, ps]; };
  document.addEventListener('pointermove', e => {
    if (RZ) { const w = Math.max(280, Math.min(1600, RZ.w + e.clientX - RZ.x)); RZ.p.style.flex = `0 0 ${w}px`; RZ.p.style.maxWidth = 'none'; RZ.p.style.minWidth = '0'; return; }
    if (!DR) return;
    const dx = e.clientX - DR.x;
    if (!DR.on) { if (Math.abs(dx) < 6) return; DR.on = true; DR.p.classList.add('wdrag'); document.documentElement.classList.add('wdragging'); }
    DR.p.style.transform = `translateX(${dx}px)`;
    const [t, ps] = drTarget(e.clientX); ps.forEach((q, k) => { q.classList.toggle('wdropL', k === t); q.classList.toggle('wdropR', t === ps.length && k === ps.length - 1); });
  });
  document.addEventListener('pointerup', e => {
    if (RZ) { const w = Math.round(RZ.p.getBoundingClientRect().width), o = rzGet(); o[rzKey(RZ.p)] = w; try { localStorage.setItem(RZK, JSON.stringify(o)); } catch (x) {} RZ = null; document.documentElement.classList.remove('wrzing'); return; }
    if (!DR) return; const d = DR; DR = null; document.documentElement.classList.remove('wdragging');
    if (!d.on) return;
    const [t] = drTarget(e.clientX); d.p.style.transform = '';
    const l = ccGet(), k = l.splice(d.i, 1)[0]; l.splice(t, 0, k); ccSet(l); LASTHTML = ''; soft();
  });
  document.addEventListener('pointercancel', () => { if (DR?.on) { DR.p.style.transform = ''; LASTHTML = ''; soft(); } DR = null; RZ = null; document.documentElement.classList.remove('wdragging', 'wrzing'); });
  document.addEventListener('dblclick', e => { const h = e.target.closest?.('.wrz'); if (!h) return; const p = h.previousElementSibling, o = rzGet(); delete o[rzKey(p)]; try { localStorage.setItem(RZK, JSON.stringify(o)); } catch (x) {} rzApply(); });

  W.page = page;
  check(); if (W.on && typeof render === 'function') { LASTHTML = ''; render(); }
  return W;
})();
