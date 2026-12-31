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
  document.addEventListener('scroll', e => { const p = e.target; if (p.matches?.('.wp[data-sk],.whc[data-sk]')) SCY[p.dataset.sk] = p.scrollTop; if (p.classList?.contains('wsplit')) SCY['x:' + location.hash] = p.scrollLeft; if (p.matches?.('.evL,.fset.folw')) SCY['c:' + p.className.split(' ')[0] + location.hash] = p.scrollTop; }, { passive: true, capture: true });
  W.after = () => {
    wkFit();
    if (check()) { LASTHTML = ''; setTimeout(render); return; } // sign-in finished after the first screen: switch now
    if (!W.on) return;
    rzApply();
    const fl = $app.querySelector('#app>.body>.fset.folw'), fh = fl && fl.querySelector(':scope>.fsh'); if (fh) fl.style.setProperty('--fshh', (fh.offsetHeight - 1) + 'px'); // the search sits right under the frozen title
    $app.querySelectorAll('#app>.body>.evL,#app>.body>.fset.folw').forEach(p => { const y = SCY['c:' + p.className.split(' ')[0] + location.hash]; if (y && Math.abs(p.scrollTop - y) > 1) p.scrollTop = y; }); // the Event tab's two columns keep their places
    $app.querySelectorAll('.wp[data-sk],.whc[data-sk]').forEach(p => { const y = SCY[p.dataset.sk]; if (y && Math.abs(p.scrollTop - y) > 1) p.scrollTop = y; });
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


  // ---- My Events on a wide screen (Neil, 2026-12-15: boards Mockups/My Events/My Events wide v8): three equal columns. Left: Add an event
  // (search, tournaments near the saved ZIP) and Wrestler lookup (search, followed wrestlers). Center: Live now, Today, Just ended, Coming up.
  // Right: Previous Events. Every event card is the same size, its facts in a 2x2 box on the right.
  const WH = { rows: null, at: 0, busy: false, pf: null, pfBusy: {}, zmsg: '', ztry: '', lk: false };
  // Wrestler lookup answers in its own box on My Events (Neil, 2026-12-24: "there is room to keep that search function on the larage screen"); Followed shows again when it's cleared
  const lkGo = q => { const i = document.getElementById('whw'); if (i && i.value.trim() !== q) i.value = q; i?.closest('.sbx')?.classList.add('has'); WH.lk = true; document.querySelector('.whlk')?.classList.add('on'); if (q !== WL.q || !WL.res) { WL.res = q === WL.q ? WL.res : null; wlSearch(q); } else wlShow(); };
  const lkOff = () => { WH.lk = false; WL.t = 0; WL.q = ''; WL.res = null; WL.tres = null; WL.busy = false; WL.err = ''; const i = document.getElementById('whw'), f = i && document.activeElement === i; LASTHTML = ''; render(); if (f) document.getElementById('whw')?.focus(); };
  // Add an event searches in its own box too; near-you shows again when it's cleared (Neil, 2026-12-29)
  W.evShow = () => { const el = document.getElementById('evres'); if (!el) return; el.innerHTML = addScreen(true); el.closest('.whev').classList.toggle('on', !!SR.pane); if (typeof fadeCut === 'function') fadeCut(); };
  const evOff = () => { SR = { ...SR, q: '', res: null, busy: false, err: '', st: null, pane: false }; const el = document.getElementById('evres'); if (el) { el.innerHTML = ''; el.closest('.whev').classList.remove('on'); } };
  document.addEventListener('input', e => { if (W.on && e.target.id === 'whq' && !e.target.value.trim() && SR.pane) evOff(); });
  const prevShut = () => { try { return localStorage.getItem('msl_prevshut') === '1'; } catch (e) { return false; } }; // Previous Events: open until collapsed, kept on this device (Neil, 2026-12-29: "need the ability to collapse previous events")
  document.addEventListener('click', e => { if (!W.on || !e.target.closest?.('.whome [data-act="hprev"]')) return; e.preventDefault(); e.stopImmediatePropagation(); try { localStorage.setItem('msl_prevshut', prevShut() ? '0' : '1'); } catch (x) {} render(true); }, true);
  function whZipGo() { const z = (document.getElementById('whz')?.value || '').replace(/\D/g, ''); if (z.length !== 5) { WH.zmsg = 'Enter a 5-digit ZIP'; WH.ztry = ''; LASTHTML = ''; soft(); setTimeout(() => { WH.zmsg = ''; }, 50); return; } localStorage.setItem('msl_zip', z); localStorage.setItem('msl_near', 'zip'); LOG('searched', { detail: 'Local events ' + z }); document.activeElement?.blur(); whZip(z); }
  function whZip(z) { // ZIP → position from the Mac; the box says what it's doing (Neil's PC, 2026-12-15: 27028 typed, nothing drawn)
    WH.ztry = z; WH.zmsg = `Finding ${z}…`; LASTHTML = ''; soft();
    zipPos(z).then(g => { WH.zmsg = g ? '' : g === 0 ? `ZIP ${z} wasn’t found` : 'Couldn’t reach MatSideLIVE · press Enter to try again'; if (!g) WH.ztry = ''; WH.at = 0; LASTHTML = ''; soft(); });
  }
  const zipNow = () => { try { // where NEAR and MILES count from: this device's spot after Use my location (Neil's Mac, 2026-12-15: "location?"), else the saved ZIP
    const me = localStorage.getItem('msl_near') === 'me' && JSON.parse(localStorage.getItem('msl_myloc') || 'null'); if (me && me.lat != null) return { z: '', me: true, g: [me.lat, me.lon] };
    const z = localStorage.getItem('msl_zip') || ''; const g = JSON.parse(localStorage.getItem('msl_zipg') || '{}')[z]; return { z, g: Array.isArray(g) ? g : null }; } catch (e) { return { z: '', g: null }; } };
  function whMe() { // Use my location on wide My Events: the same ask, record and refused sheet as the phone's Add an event
    if (!('geolocation' in navigator)) return; WH.zmsg = 'Finding your location…'; LASTHTML = ''; soft();
    navigator.geolocation.getCurrentPosition(p => { setLoc(p); try { localStorage.setItem('msl_myloc', JSON.stringify(NB.loc)); localStorage.setItem('msl_near', 'me'); } catch (e) {} LOG('searched', { detail: 'Local events · my location' }); WH.zmsg = ''; WH.at = 0; LASTHTML = ''; soft(); },
      e => { WH.zmsg = e.code === 1 ? '' : 'Couldn’t find your location · enter a ZIP'; LASTHTML = ''; soft(); if (e.code === 1) { LOG('location refused', { detail: 'settings shown' }); openSheet(locSheet()); } },
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 6e4 });
  }
  function whLoad() { // the event index, today through 14 days (teams, brackets posted, place): at most every 5 min
    if (WH.busy || Date.now() - WH.at < 300000) return; WH.busy = true;
    evxDays(Date.now() - 864e5, LOCAL_DAYS + 2).then(a => { WH.rows = a ? Object.fromEntries(a.map(e => [e.id, e])) : WH.rows; WH.at = Date.now(); }).catch(() => {}).finally(() => { WH.busy = false; if (route()[0] === 'home') { LASTHTML = ''; soft(); } });
  }
  // a finished event's facts, read once and kept on the device (a past event doesn't change): teams, bouts wrestled, team scores
  const pfGet = () => { if (!WH.pf) try { WH.pf = JSON.parse(localStorage.getItem('msl_pf') || '{}'); } catch (e) { WH.pf = {}; } return WH.pf; };
  async function pfLoad(id) {
    if (WH.pfBusy[id] || pfGet()[id] || (typeof RPX !== 'undefined' && RPX.is(id))) return; WH.pfBusy[id] = 1;
    try {
      const g = k => ACC.write('GET', `/ev/${id}/r/${k}`).then(x => typeof x === 'string' ? JSON.parse(x) : x).catch(() => null);
      const v = await ACC.write('GET', `/ev/${id}/v`).catch(() => null); if (!v) return;
      const [teams, bt] = await Promise.all([g('teams'), ACC.write('GET', `/status/${id}/bt`).catch(() => null)]), scores = (teams || []).length ? null : await g('scores');
      const brs = bt ? [] : await Promise.all(Object.keys(v).filter(k => k.startsWith('b_')).map(k => g(k)));
      let n = bt || 0; for (const b of brs) for (const x of (b && b.bouts) || []) if (x.state === 'completed' && x.top && x.bottom && String(x.winType || '').toUpperCase() !== 'BYE') n++;
      const items = ((scores && scores[0] && scores[0].items) || []).some(x => +x.score) ? scores[0].items : []; // all 0 = no team scoring
      pfGet()[id] = { t: (teams || []).length || items.length, b: n, s: items.map(x => [x.teamName, x.place, x.score]) };
      try { localStorage.setItem('msl_pf', JSON.stringify(WH.pf)); } catch (e) {}
      if (route()[0] === 'home') { LASTHTML = ''; soft(); }
    } finally { delete WH.pfBusy[id]; }
  }
  const tn = t => String(t || '').toLowerCase().replace(/,\s*[a-z]{2}$/, '').replace(/\b(senior high school|high school|middle school|hs|ms|wrestling|club)\b/g, '').replace(/[^a-z0-9]/g, '');
  const tCode = name => { const w = String(name || '').replace(/,.*$/, '').replace(/\b(high school|middle school|wrestling club|wrestling|club|academy)\b/ig, '').trim().split(/\s+/).filter(Boolean);
    return (w.length > 1 && w.join(' ').length > 9 ? w.map(x => x[0]).join('') : w.join(' ')).toUpperCase().slice(0, 9); };
  const cdShort = ms => { const s = Math.max(0, Math.floor(ms / 1000)), d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60), x = s % 60, p = n => String(n).padStart(2, '0');
    return d ? `${d}d ${h}:${p(m)}` : `${h}:${p(m)}:${p(x)}`; };
  const dayShort = iso => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); }; // "Jan 2" (Neil, 2026-12-24: "needs to have teh month not just day")
  // One card for every event on wide My Events (Neil, 2026-12-24: board "Event cards - one style, every state"): date, orange slash, name, venue, ★ who you follow; the right side
  // follows the event's state. No records, bout results or team places ("hard to maintain when following more than one wrestler / team"). Every part opens its own screen; blank areas open the event.
  const season = d => d.getFullYear() - (d.getMonth() < 7 ? 1 : 0), LVN = {};
  function lvN(id) { const c = LVN[id]; if (!RPXis(id) && (!c || Date.now() - c.at > 6e4)) { LVN[id] = { ...(c || {}), at: Date.now() }; // bouts done of all, from the Mac (/status/<id>/bd, bt)
      Promise.all(['bd', 'bt'].map(k => ACC.write('GET', `/status/${id}/${k}`))).then(([d, t]) => { const o = LVN[id]; if (t && (o.d !== d || o.t !== t)) { LVN[id] = { ...o, d, t }; if (route()[0] === 'home') { LASTHTML = ''; soft(); } } }).catch(() => {}); }
    const m = M[id], b = m && m.loaded ? m.bouts.filter(x => !x.bye) : []; return b.length ? [b.filter(x => x.done).length, b.length] : c && c.t ? [c.d || 0, c.t] : null; }
  function whCard(e, kind) {
    const rp = RPXis(e.id), r = rp ? { n: 50 } : (WH.rows || {})[e.id], near = kind === 'near', sug = kind === 'sug' || near, past = kind === 'prev' || kind === 'ended', H = `#e/${e.id}/`, open = sug && !Store.get().events[e.id] ? `#add/${e.id}` : H + 'auto';
    const d0 = new Date(e.start), span = fmtSpan(e.start, e.end, e.tz, e.days), dm = [...span.matchAll(/([A-Z][a-z]{2}) (\d+)(?:–(\d+))?/g)], day = dm.length ? dm[0][2] + (dm[0][3] ? '–' + dm[0][3] : dm[1] ? '–' + dm[1][2] : '') : '';
    const mo = dm.length ? dm[0][1] + (season(d0) !== season(new Date()) ? ' ’' + String(d0.getFullYear()).slice(2) : '') : '', pre = !past && kind !== 'live' && d0 > Date.now();
    const st = (v, l, h, cls, x) => `<${h ? `a href="${h}"` : 'div'} class="${cls || ''}"${x || ''}><b>${v}</b><s>${l}</s></${h ? 'a' : 'div'}>`, T = n => st(n, n === 1 ? 'Team' : 'Teams', sug || !(+n) ? '' : H + 'event', '', ` data-wtm="${e.id}"`), f = [];
    const tms = r && r.n >= 0 ? r.n : M[e.id]?.teams?.length || e.nt || 0, dual = e.dual || (!past && twoTeam(e, tms));
    if (near) { f.push(ixStarted(e) && hasLive(e) ? st('<span class="rdot"></span>LIVE', 'Now', '', 'cd lv') : ''); if (e.mi != null) f.push(st(e.mi < 1 ? '<1' : Math.round(e.mi), Math.round(e.mi) === 1 ? 'Mile' : 'Miles')); if (e.n > 0 && !f[0]) f.push(st(e.n, e.n === 1 ? 'Team' : 'Teams')); }
    else if (past) { pfLoad(e.id); const p = pfGet()[e.id]; if (twoTeam(e)) f.push(st('Dual', 'Meet')); else { if (!p || p.t) f.push(T(p ? p.t : '–')); if (!p || p.b) f.push(st(p ? p.b : '–', 'Bouts', H + 'bouts')); } }
    else if (kind === 'live') { const n = lvN(e.id); f.push(st('<span class="rdot"></span>LIVE', n ? `${n[0]} of ${n[1]}` : 'Now', H + 'now', 'cd lv'), dual ? st('Dual', 'Meet') : tms ? T(tms) : ''); }
    else { const dd = Math.round((new Date(d0).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 864e5);
      f.push(!pre ? st('Now', 'Starting') : dd > 0 ? st(dd, dd === 1 ? 'Day' : 'Days') : `<div class="cd"><b class="whcd" data-t="${d0.getTime()}">${cdShort(d0 - Date.now())}</b><s>Starts in</s></div>`, dual ? st('Dual', 'Meet') : tms ? T(tms) : ''); }
    let who = '';
    if (sug) who = String(e.why || '').replace(/ (is|are) entered/g, '').replace(/ · \d+ wrestlers?/g, '').split(' · ').filter(Boolean).map(x => `<span>${E(x)}</span>`).join('');
    else { const g = fol(e.id); who = [...g.wrestlers.map(w => `<a href="${H}w/${encodeURIComponent(w.key)}"${w.color ? ` style="color:${w.color}"` : ''}>${E(w.name.replace(/\s*\(\d+\)$/, '').split(' ')[0])}</a>`), ...g.teams.filter((t, i, l) => l.findIndex(x => ftKey(x) === ftKey(t)) === i).map(t => `<a href="${H}t/${encodeURIComponent(t)}">${E(t.replace(/, [A-Z]{2}$/, ''))}</a>`)].join(''); }
    const vn = e.venue || String(e.place || '').split(/ · |, /)[0] || e.city || '';
    return `<div class="wk${kind === 'live' ? ' live' : ''}"><a class="wko" href="${open}" aria-label="${E(e.title || 'Event')}"></a><div class="wkd"><s>${E(mo)}</s><b class="${day.length > 2 ? 'lg' : ''}">${E(day)}</b>${pre && !rp ? `<u>${E(fmtTime(e.start))}</u>` : ''}</div>
      <div class="wkm"><div class="wkt"><span>${E(e.title || 'Event ' + e.id)}</span></div><div class="wkv">${vn ? `<a href="${E(gmap({ venue: e.venue || e.place, city: e.venue ? e.city : '', state: e.state }))}" target="_blank" rel="noopener">${E(vn)}</a>` : ''}</div>${who ? `<div class="wkf"><i>★</i>${who}<em></em></div>` : ''}</div>
      <div class="wkn">${f.join('')}</div>${rp || sug ? '' : `<button class="x" data-act="remove" data-id="${e.id}" aria-label="Remove">✕</button>`}</div>`;
  }
  function wkFit() { // names shrink to fit (22 → 15 px); followed names that don't fit become +N
    $app.querySelectorAll('.wkt').forEach(t => { const s = t.firstChild; let z = 22; t.classList.remove('two'); t.style.fontSize = ''; const ph = !W.on || !!t.closest('.whome.wtm'), lo = ph ? 17 : 15; while (s.offsetWidth > t.clientWidth - 3 && z > lo) t.style.fontSize = (z -= .5) + 'px'; if (ph && s.offsetWidth > t.clientWidth - 3) { t.classList.add('two'); t.style.fontSize = ''; } }); // phones: a long name takes two lines
    $app.querySelectorAll('.wkf').forEach(f => { const a = [...f.querySelectorAll('a,span')], m = f.querySelector('em'); a.forEach(x => { x.hidden = false; }); m.textContent = ''; let k = a.length; while (k > 1 && f.scrollWidth > f.clientWidth) { a[--k].hidden = true; m.textContent = '+' + (a.length - k); } });
  }
  document.fonts?.ready.then(() => wkFit());
  document.addEventListener('click', e => { const a = W.on && e.target.closest?.('[data-wtm][href]'); if (!a) return; const m = model(a.dataset.wtm); m.ui.wsort = 'team'; m.ui.folW = true; m.ui.ewq = ''; }, true); // Teams: the event's wrestler list, grouped by team
  function sugCard(e) { return `<div class="whsug">${whCard(e, 'sug')}${SUG.btns(e.id)}</div>`; } // a suggested event: the same card, with Add / Maybe later / Not now under it
  const RPXis = id => typeof RPX !== 'undefined' && RPX.is(id);
  // ---- My Events column widths (Neil, 2026-12-28: "needs to go out to the edges and allow resize"). Where the three columns sit side by side they fill the window, and a
  // bar between two columns moves the line between them: one grows, the other gives up the same width (never under 350 px; 408 px without the team column, where event names stay on one line). Kept as shares of the row on this device, so a
  // wider or narrower window keeps the same split; pressing a bar twice with no drag between gives equal thirds back. The same model as the team screen's panes (team.js).
  const HWK = 'msl_hmw', hwMin = row => (row.classList.contains('wtm') ? 350 : 408); let HW = null, HZ = null, HZT = [0, -1], hwRaf = 0;
  function hwGet() { if (HW) return HW; HW = {}; try { const o = JSON.parse(localStorage.getItem(HWK) || '{}') || {}, w = [0, 1, 2].map(i => Math.round(+o[i])); if (w.every(x => x >= 200 && x <= 6000)) w.forEach((x, i) => { HW[i] = x; }); } catch (e) {} return HW; }
  const hwSave = () => { try { if (Object.keys(HW || {}).length) localStorage.setItem(HWK, JSON.stringify(HW)); else localStorage.removeItem(HWK); } catch (e) {} };
  const hwCss = i => { const w = hwGet()[i]; return w ? ` style="flex:${w} 1 0px"` : ''; }; // in the page itself, so a redraw in the middle of a drag changes nothing
  const hwPut = (c, w) => { c.style.flex = w ? `${w} 1 0px` : ''; };
  const HWBARS = '<i class="whrz" data-p="0"></i><i class="whrz" data-p="1"></i>';
  const hwFit = () => { cancelAnimationFrame(hwRaf); hwRaf = requestAnimationFrame(() => { wkFit(); if (typeof fadeCut === 'function') fadeCut(); }); }; // card names fit their new width
  function hwEnd() { const z = HZ; if (!z) return; HZ = null; document.documentElement.classList.remove('whrzing'); z.h.classList.remove('on'); try { z.h.releasePointerCapture(z.id); } catch (e) {} HZT = z.mv ? [0, -1] : [z.t, z.i]; if (z.mv) { hwSave(); hwFit(); } }
  document.addEventListener('pointerdown', e => {
    const h = e.target.closest && e.target.closest('.whome>.whrz'); if (!h || e.button || HZ || !W.on) return;
    const cs = [...h.parentElement.querySelectorAll(':scope>.whc')], i = +h.dataset.p; if (cs.length !== 3 || !(i === 0 || i === 1)) return;
    e.preventDefault(); const t = Date.now();
    if (HZT[1] === i && t - HZT[0] < 450) { HZT = [0, -1]; HW = {}; hwSave(); cs.forEach(c => hwPut(c, 0)); hwFit(); return; } // pressed twice with no drag between: equal thirds again
    HZ = { i, h, cs, id: e.pointerId, x: e.clientX, mv: false, w: null, ex: null, t, min: hwMin(h.parentElement) };
    try { h.setPointerCapture(e.pointerId); } catch (x) {}
  });
  document.addEventListener('pointermove', e => {
    const z = HZ; if (!z || e.pointerId !== z.id) return;
    if (!z.cs.every(c => c.isConnected)) return hwEnd();
    const d0 = Math.round(e.clientX - z.x);
    if (!z.mv) { if (Math.abs(d0) < 3) return; // a press is not a drag
      z.mv = true; z.h.classList.add('on'); document.documentElement.classList.add('whrzing');
      z.ex = z.cs.map(c => { const s = getComputedStyle(c); return parseFloat(s.paddingLeft) + parseFloat(s.paddingRight) + parseFloat(s.borderLeftWidth) + parseFloat(s.borderRightWidth); }); // a column's padding and border are not shared out
      z.w = z.cs.map((c, k) => Math.round(c.getBoundingClientRect().width - z.ex[k])); } // the shares start as the widths the columns have now, inside their padding
    const i = z.i, a = z.w[i], b = z.w[i + 1], d = Math.max(Math.min(0, z.min - z.ex[i] - a), Math.min(Math.max(0, b - (z.min - z.ex[i + 1])), d0)), w = z.w.slice(); w[i] = a + d; w[i + 1] = b - d;
    HW = {}; w.forEach((x, k) => { HW[k] = x; hwPut(z.cs[k], x); }); hwFit();
  });
  ['pointerup', 'pointercancel'].forEach(n => document.addEventListener(n, e => { if (HZ && e.pointerId === HZ.id) hwEnd(); }));
  // ---- a dual opens inside the events column of My Events (Neil, 2026-12-29: "cna that screen not work in the home page pane without changing to another screen?",
  // then "Build it for duals"; board Mockups/Wide screens/My Events - event opens in its pane - draft). The dual page's own screens (dmeet.js) are drawn in the column,
  // under a bar with ‹; the other two columns stay. Tournaments open full screen. What's open is kept for the visit, so Wrestler lookup's Back returns to it.
  const HPK = 'msl_hp'; let HP = null; try { HP = JSON.parse(sessionStorage.getItem(HPK) || 'null'); } catch (e) {}
  const hpSet = v => { HP = v; try { v ? sessionStorage.setItem(HPK, JSON.stringify(v)) : sessionStorage.removeItem(HPK); } catch (e) {} };
  // side by side, each column scrolls on its own and the page stays still (Neil, 2026-12-29, iPad: "the whole screen lifts. only panes should move if there is a reason ro scroll");
  // in a window too narrow for three columns the page scrolls. hsc = what scrolls the events column.
  const own = c => !!c && getComputedStyle(c).overflowY === 'auto', hsc = () => { const c = $app.querySelector('.whome>.whc:nth-child(2)'); return own(c) ? c : SC(); };
  const hpTo = y => { const s = hsc(); if (s) s.scrollTop = Math.max(0, y || 0); }, hpY = () => hsc()?.scrollTop || 0; W.hsc = hsc;
  // a finger on a part with nothing to scroll moves nothing
  document.addEventListener('touchmove', e => { if (!W.on || route()[0] !== 'home' || e.touches.length > 1 || !e.cancelable || !$app.contains(e.target) || !own($app.querySelector('.whome>.whc'))) return;
    for (let n = e.target; n && n !== $app; n = n.parentElement) if (n.matches('input') || (n.scrollHeight > n.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(n).overflowY)) || (n.scrollWidth > n.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(n).overflowX))) return;
    e.preventDefault(); }, { passive: false });
  const hpDraw = y => { LASTHTML = ''; render(true); hpTo(y); };
  const hpClose = () => { const y = HP && HP.home; hpSet(null); hpDraw(y); };
  // an event with no brackets yet, and the confirm screen, open in the events column too (Neil, 2026-12-29: "this screen and subsequent screen stay on the main page?
  // assume this shoudl be the case until there is more information available"); once brackets post an event opens full screen
  let CFH = null; const EVP = ['event', 'pm', 'addw'], evOf = id => Store.get().events[id] || (PV.has(id) ? M[id]?.info || preInfoOf(id) : null);
  const preBr = (id, ev) => { const m = M[id]; if (m?.loaded) return !Object.keys(m.br || {}).length && !DUALS.is(m) && evState(m) === 'pre'; return !m?.nWts && !!ev && new Date(ev.start) > Date.now(); };
  const paneFor = (id, ev) => (M[id]?.loaded ? DMEET.is(M[id]) || preBr(id, ev) : twoTeam(ev) || preBr(id, ev));
  W.cfId = () => (W.on && HP && HP.k === 'cf' && route()[0] === 'home' ? HP.id : null);
  W.cfShow = html => { CFH = [HP.id, html]; const el = $app.querySelector('.hpcf'); if (el) el.innerHTML = html; else { LASTHTML = ''; render(true); } };
  W.cf = id => { if (!W.on || route()[0] !== 'home') return false; id = String(id); if (evOf(id) && Store.get().events[id]) return W.goEv(id); hpSet({ id, k: 'cf', home: HP ? HP.home : hpY() }); CFH = null; hpDraw(0); return true; };
  W.goEv = id => { if (!W.on || route()[0] !== 'home') return false; id = String(id); const ev = evOf(id); if (!ev || !paneFor(id, ev)) { hpSet(null); return false; }
    hpSet({ id, pg: twoTeam(ev) || (M[id]?.loaded && DMEET.is(M[id])) ? 'dm' : 'event', rest: [], home: HP ? HP.home : hpY() }); hpDraw(0); return true; };
  W.paneId = () => (W.on && HP && HP.k !== 'cf' && route()[0] === 'home' ? HP.id : null); // app.js home() keeps reading this event while it's open
  const full = () => { const id = HP.id; hpSet(null); setTimeout(() => { location.hash = `#e/${id}/event`; }, 0); return null; };
  function hpBody() { // the column's content, or null when no dual is open
    if (!HP) return null; const id = HP.id;
    if (HP.k === 'cf') { if (!CFH || CFH[0] !== id) { if (!CFH || CFH[2] !== id) { CFH = [null, '', id]; setTimeout(() => { if (W.cfId() === id) confirmScreen(id); }, 0); } } return `<div class="hpt"><b data-hp="back" role="button" aria-label="Back"><i>‹</i>Confirm</b><div><span class="hpn">Add an event</span></div></div><div class="hpcf">${CFH && CFH[0] === id ? CFH[1] : '<div class="whnone">Loading…</div>'}</div>`; }
    const ev = evOf(id); if (!ev) { hpSet(null); return null; }
    const m = model(id), bar = (tag, tabs) => `<div class="hpt"><b data-hp="back" role="button" aria-label="Back"><i>‹</i>${E(tag)}</b><div><span class="hpn">${E(ev.title || '')}</span><span class="hps">${hpWhen(m, ev)}</span></div></div>${tabs || ''}${PV.on(id) ? `<div class="hpv"><b>Preview</b><button data-act="pvadd" data-id="${E(id)}">Add to My Events</button></div>` : ''}`;
    if (!m.loaded) {
      if (m.nWts && !twoTeam(ev)) return full(); // brackets are posted: its own screen, full size
      const t0 = twoTeam(ev) ? 'Dual' : 'Event'; if (m.err && !m.loading) return bar(t0) + `<div class="err">${E(m.err)}</div><button class="btn" data-hp="retry">Try again</button>`;
      if (!m.loading) m.loading = loadEvent(id).then(() => { m.loading = null; if (evOpen(id)) render(true); });
      return bar(t0) + loadingCard(m);
    }
    if (!DMEET.is(m)) {
      if (Object.keys(m.br || {}).length || DUALS.is(m) || evState(m) !== 'pre') return full();
      startPolling(id); const pg = EVP.includes(HP.pg) ? HP.pg : 'event', rest = HP.rest || [];
      return bar(pg === 'pm' ? rest[0] : pg === 'addw' ? 'Add' : 'Event') + `<div class="hpe">${bodyOf(pg === 'pm' ? PM.page(id, m, rest) : pg === 'addw' ? addwPage(id, m) : eventTab(id, m))}</div>`;
    }
    if (EVP.includes(HP.pg)) hpSet({ ...HP, pg: 'dm', rest: [] });
    startPolling(id);
    const tabs = `<nav class="hpk">${DMEET.tabs(m).map(([k, l]) => `<a href="#e/${E(id)}/${k}" class="${HP.pg === k || (HP.pg === 'dmw' && k === 'dm') ? 'on' : ''}">${E(l)}</a>`).join('')}</nav>`;
    return bar(HP.pg === 'dmw' ? HP.rest[0] : 'Dual', tabs) + bodyOf(DMEET.page(id, m, HP.pg, HP.rest || []));
  }
  function hpWhen(m, ev) {
    const i = m.info || ev, st = m.loaded && m.info ? evState(m) : '', where = i.venue || i.city || '';
    return [st === 'final' ? 'FINAL' : st === 'live' ? '<b class="lv"><span class="rdot"></span>LIVE</b>' : '', i.start ? E(fmtSpan(i.start, i.end, i.tz, i.days)) + (st === 'final' || st === 'live' ? '' : ' · ' + E(fmtTime(i.start))) : '', where ? `<a href="${E(gmap(i))}" target="_blank" rel="noopener">${E(where)}</a>` : ''].filter(Boolean).join(' · ');
  }
  document.addEventListener('click', e => { if (!W.on || route()[0] !== 'home' || !e.target.closest || e.metaKey || e.ctrlKey || e.shiftKey) return;
    const stop = () => { e.preventDefault(); e.stopImmediatePropagation(); }, inP = e.target.closest('.whc.hpo'), dh = e.target.closest('[data-act],[data-href]'), a = e.target.closest('a[href]'), h = a ? a.getAttribute('href') : dh && dh.dataset.href && !dh.dataset.act ? dh.dataset.href : '';
    if (HP && e.target.closest('[data-act="hsec"]')) return void hpClose(); // a count in the header: the list comes back, then goes to that section
    if (HP && a && h === '#home') { stop(); return hpClose(); } // the logo: My Events as it was
    if (inP) {
      const b = e.target.closest('[data-hp]'), f = e.target.closest('[data-act="followteam"]');
      if (b) { stop(); if (b.dataset.hp === 'retry') { const m = model(HP.id); m.err = ''; m.loaded = false; return hpDraw(0); } if (['dmw', 'pm', 'addw'].includes(HP.pg)) { const y = HP.dm; hpSet({ ...HP, pg: HP.from || (HP.pg === 'dmw' ? 'dm' : 'event'), rest: [], dm: 0 }); return hpDraw(y); } return hpClose(); }
      if (f) { stop(); toggleT(HP.id, f.dataset.v); return soft(); }
      if (h.startsWith('#wl/')) { hpSet({ ...HP, y: hpY() }); return; } // the lookup page takes the screen; its Back comes back here, at the same place
    } else if (e.target.closest('[data-act]') && !(a && a.contains(e.target.closest('[data-act]')) && a === e.target.closest('[data-act]'))) return; // ✕, ★ and the like keep their own action
    const ad = h.match(/^#add\/(\w+)$/); if (ad && !e.target.closest('.whtm')) { stop(); LOG('opened', { event: ad[1], detail: 'confirm in My Events' }); return void W.cf(ad[1]); }
    const x = h.match(/^#e\/([^/]+)(?:\/([^/]+))?(?:\/(.+))?$/); if (!x || e.target.closest('.whtm')) return;
    const id = decodeURIComponent(x[1]), ev = evOf(id); if (!ev || (typeof RPX !== 'undefined' && RPX.is(id))) return;
    if ((inP && HP.k !== 'cf' && id !== HP.id) || !paneFor(id, ev)) return;
    if (!(M[id]?.loaded ? DMEET.is(M[id]) : twoTeam(ev))) { // no brackets yet: the Event page, a potential matchup, Add a wrestler; a wrestler, a team and the other tabs take the screen and come back here
      const pg = !x[2] || x[2] === 'auto' ? 'event' : x[2]; if (!EVP.includes(pg)) { if (inP) hpSet({ ...HP, y: hpY() }); return; }
      stop(); if (inP && HP.k !== 'cf') { hpSet({ ...HP, pg, rest: x[3] ? x[3].split('/').map(decodeURIComponent) : [], dm: pg === 'event' ? 0 : HP.pg === 'event' ? hpY() : HP.dm }); return hpDraw(0); }
      LOG('opened event', { event: id, title: ev.title, detail: 'in My Events' }); return void W.goEv(id); }
    stop(); const pg = ['ta', 'tb', 'dmw'].includes(x[2]) ? x[2] : 'dm', rest = pg === 'dmw' && x[3] ? [decodeURIComponent(x[3])] : [];
    if (inP) { const pick = HP.pg === 'dmw' && pg === 'dmw'; hpSet({ ...HP, pg, rest, dm: pick ? HP.dm : pg === 'dmw' ? hpY() : 0 }); return hpDraw(pick ? hpY() : 0); }
    LOG('opened dual', { event: id, title: ev.title, detail: 'in My Events' }); hpSet({ id, pg, rest, home: HP ? HP.home : hpY() }); hpDraw(0);
  }, true);
  addEventListener('hashchange', () => { if (W.on && HP && HP.y != null && route()[0] === 'home') { const y = HP.y; hpSet({ ...HP, y: null }); setTimeout(() => hpTo(y), 0); } });

  function home(grp, extra) {
    check(); if (!W.on) return null; whLoad();
    const zp = zipNow(), now = Date.now();
    let near = '';
    if (zp.z && !zp.g && WH.ztry !== zp.z && !WH.zmsg) whZip(zp.z); // saved ZIP without its position: ask again
    if (WH.zmsg) near = `<div class="whnone">${E(WH.zmsg)}</div>`;
    else if (zp.g && !WH.rows) near = '<div class="whnone">Loading tournaments…</div>';
    else if (zp.g && WH.rows) {
      const l = Object.values(WH.rows).filter(e => new Date(e.end) >= now && idxOk(e) && !(e.n >= 0 && e.n < 5) && e.g && ixMiles(zp.g, e.g) <= LOCAL_MI).map(e => ({ e, mi: ixMiles(zp.g, e.g) }));
      const seen = new Set(), k = x => String(x.e.title).toLowerCase().replace(/[^a-z0-9]+/g, '') + new Date(x.e.start).toDateString();
      near = l.sort((a, b) => a.mi - b.mi).filter(x => !seen.has(k(x)) && seen.add(k(x))).slice(0, 6).sort((a, b) => new Date(a.e.start) - new Date(b.e.start) || a.mi - b.mi)
        .map(({ e, mi }) => `<a class="whrow" href="#add/${e.id}"><div><b>${E(e.title)}</b><s>${E(e.place)}</s></div><em><b>${E(dayShort(e.start))}</b>${Math.round(mi)} mi</em></a>`).join('') || '<div class="whnone">No tournaments within 150 miles in the next 14 days</div>';
    }
    const meBtn = 'geolocation' in navigator ? `<button type="button" class="zloc whme${zp.me ? ' on' : ''}" data-act="whme"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2" fill="currentColor"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>${zp.me ? 'My location' : 'Use my location'}</button>` : '';
    const zipRow = `<form class="whzip" data-act="whzip">NEAR <input id="whz" inputmode="numeric" maxlength="5" ${zp.z ? `value="${E(zp.z)}"` : 'placeholder="ZIP"'} autocomplete="off"><button type="button" class="whgo" data-act="whzipgo">Go</button>${meBtn}</form>`;
    const fw = Store.get().fw || [];
    const wc = w => w.color && WCOLORS.some(x => x[1] === w.color) ? ` style="color:${w.color}"` : ''; // ★ in his color beside the name, no dot (Neil, 2026-12-24: "redundant coloring")
    const fol = fw.map(w => `<a class="whrow wr" href="#wl/${encodeURIComponent(ixSpec('', { person: w.pid, name: String(w.name || '').replace(/\s*\(\d+\)$/, ''), team: w.team }))}" data-wlgo="1"><span class="wst on" data-act="whunf" data-k="${E(w.key)}" role="button" aria-label="Unfollow ${E(w.name)}"${wc(w)}>★</span><div><b>${E(w.name)}</b><s>${E(w.team || '')}</s></div></a>`).join('');
    const tms = {}; for (const t of Store.get().ft || []) { const k = ftKey(t), n = String(t).replace(/,\s*[A-Z]{2}$/, ''); if (!tms[k] || n.length < tms[k].length) tms[k] = n; } // followed teams, one row each (Neil's screenshots, 2026-12-24: Davie starred in the lookup, missing here)
    const folT = Object.values(tms).map(t => `<a class="whrow wr tmr" href="#wl/t/${encodeURIComponent(t)}" data-wlgo="1"><span class="wst on" data-act="whunf" data-tm="${E(t)}" role="button" aria-label="Unfollow ${E(t)}">★</span><div><b>${E(t)}</b></div></a>`).join('');
    const left = `<h3>Add an event</h3><div class="whbox whev${SR.pane ? ' on' : ''}"><form data-act="whs" class="qf${SR.pane ? ' has' : ''}"><input id="whq" class="inp" type="search" enterkeyhint="search" placeholder="Tournament, town or Flo link"${SR.pane ? ` value="${E(SR.q)}"` : ''} autocomplete="off">${QX}<button type="button" class="qgo" data-act="qgo" aria-label="Search"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button></form><div id="evres">${SR.pane ? addScreen(true) : ''}</div><div class="whnear">${zipRow}${near}</div></div>
      <h3>Wrestler lookup</h3><div class="whbox whlk${WH.lk ? ' on' : ''}"><form data-act="whwl" class="sbx${WH.lk ? ' has' : ''}"><input id="whw" class="inp" type="search" enterkeyhint="search" placeholder="Wrestler name or team"${WH.lk ? ` value="${E(WL.q)}"` : ''} autocomplete="off">${QX}</form><div id="wlres">${WH.lk ? wlList() : ''}</div><div class="whfl">${fol ? `<div class="whfh">Followed wrestlers</div>${fol}` : ''}${folT ? `<div class="whfh">Followed teams</div>${folT}` : ''}</div></div>`;
    let mid = extra || '';
    const sec = (id, t, l, kind) => l.length ? `<h3 id="sec-${id}">${t}</h3><div class="whgrid">${l.map(e => whCard(e, kind)).join('')}</div>` : '';
    mid += sec('live', 'Live now', grp.live, 'live') + sec('today', 'Today', grp.today, 'soon') + sec('ended', 'Just ended', grp.ended, 'ended') + sec('soon', 'Coming up', grp.soon, 'soon');
    const sg = typeof SUG !== 'undefined' ? SUG.list() : []; if (sg.length) mid += `<h3>Suggested based on who you follow</h3>` + sg.map(e => sugCard(e)).join('');
    if (!mid) mid = '<h3>Coming up</h3><div class="whnone">No events yet</div>';
    let right = grp.prev.length ? `<h3 id="sec-prev" class="hpv${prevShut() ? '' : ' op'}" data-act="hprev"><i class="wgc"></i>Previous Events <span>(${grp.prev.length})</span></h3>${prevShut() ? '' : `<div class="whgrid">${grp.prev.map(e => whCard(e, 'prev')).join('')}</div>`}` : '';
    if (typeof RPX !== 'undefined' && RPX.allowed()) { const rl = RPX.list(); right += `<h3 id="sec-rpl" class="hpv whrpl${HRPL ? ' op' : ''}" data-act="hreplay"><i class="wgc"></i>Replay Events <span>(${rl.length})</span></h3>` + (HRPL ? `<div class="whgrid">${rl.map(r => whCard({ ...r, title: r.title.replace(/^Replay Event · /, ''), start: new Date().toISOString(), end: new Date().toISOString() }, 'live')).join('')}</div>` : ''); } // its own section (Neil, 2026-12-18) // under Previous Events, collapsed (Neil, 2026-12-15)
    const tmc = typeof TEAM !== 'undefined' && TEAM.col ? TEAM.col() : ''; // DC Wrestling on: the team's column (team.js)
    const hp = hpBody(); if (hp) { mid = hp; if (tmc) right = ''; } const hpc = hp ? ' hpo' : '';
    if (tmc) return `<div class="whome wtm"><div class="whc" data-sk="h:0"${hwCss(0)}>${left}</div><div class="whc${hpc}" data-sk="${hp ? 'h:hp:' + HP.pg : 'h:1'}"${hwCss(1)}>${mid}${right}</div><div class="whc whtm${typeof THEME !== 'undefined' && THEME.cur && THEME.cur() === 'bk' ? ' tmk' : ''}" data-sk="h:2"${hwCss(2)}>${tmc}</div>${HWBARS}</div>`; // with the team column, Previous Events sits under your events (Neil, 2026-12-27)
    return `<div class="whome"><div class="whc" data-sk="h:0"${hwCss(0)}>${left}</div><div class="whc${hpc}" data-sk="${hp ? 'h:hp:' + HP.pg : 'h:1'}"${hwCss(1)}>${mid}</div><div class="whc" data-sk="h:2"${hwCss(2)}>${right}</div>${HWBARS}</div>`;
  }
  // phones draw the same cards, smaller (Neil, 2026-12-24: "Maintain the styling … on the phone like you are on the bigger screens"); the whole card opens the event there
  W.card = whCard; W.sug = sugCard;
  W.phRows = evs => { const d = [...new Set(evs.map(e => new Date(e.start)).filter(x => x - Date.now() < 14 * 864e5 && x - Date.now() > -864e5).map(x => x.toDateString()))]; if (!d.length || WH.busy || Date.now() - WH.at < 300000) return; WH.busy = true; // team counts: only the days of this phone's own events
    Promise.all(d.map(x => evxDays(new Date(x).getTime(), 1).catch(() => null))).then(l => { WH.rows = Object.fromEntries(l.flat().filter(Boolean).map(e => [e.id, e])); }).finally(() => { WH.busy = false; WH.at = Date.now(); if (route()[0] === 'home') { LASTHTML = ''; soft(); } }); };
  setInterval(() => { document.querySelectorAll('.whcd[data-t]').forEach(b => { b.textContent = cdShort(+b.dataset.t - Date.now()); }); }, 1000);
  document.addEventListener('submit', e => { const a = e.target.dataset?.act; if (!/^wh/.test(a || '')) return; e.preventDefault(); e.stopImmediatePropagation();
    if (a === 'whs') { const q = document.getElementById('whq').value.trim(); if (!q) return; document.activeElement?.blur(); doSearch(q); LOG('searched', { detail: q }); }
    if (a === 'whwl') { const q = document.getElementById('whw').value.trim(); if (!q) return; clearTimeout(wlTimer); lkGo(q); LOG('searched', { detail: 'Wrestler ' + q }); }
    if (a === 'whzip') whZipGo();
  }, true);
  document.addEventListener('click', e => { if (W.on && e.target.closest?.('[data-act="whzipgo"]')) { e.preventDefault(); e.stopImmediatePropagation(); return whZipGo(); } }, true);
  document.addEventListener('click', e => { if (W.on && e.target.closest?.('[data-act="whme"]')) { e.preventDefault(); e.stopImmediatePropagation(); return whMe(); } }, true);
  // ★ on a Followed row: asks first, a second tap unfollows, as in the Wrestler filter (Neil, 2026-12-22: "i should be able to unfollow wrestlers here")
  document.addEventListener('click', e => { const a = e.target.closest?.('[data-act="whunf"]'); if (!W.on) return;
    document.querySelectorAll('.whrow .wst.ask').forEach(x => { if (x !== a) { x.className = 'wst on'; x.textContent = '★'; } });
    if (!a) return; e.preventDefault(); e.stopImmediatePropagation();
    if (!a.classList.contains('ask')) { a.className = 'wst on ask'; a.textContent = 'Unfollow?'; return; }
    if (a.dataset.tm) { const t = a.dataset.tm, s = Store.get(); s.ft = (s.ft || []).filter(x => ftKey(x) !== ftKey(t)); Store.set(s); LOG('unfollowed team', { detail: t + ' (My Events)' }); return render(); }
    const st = Store.get(), w = (st.fw || []).find(x => x.key === a.dataset.k); if (w) { st.fw = st.fw.filter(x => x !== w); Store.set(st); LOG('unfollowed wrestler', { detail: `${w.name} (My Events)` }); } render(); }, true);
  // a followed wrestler or team opens its own page, not the search (Neil, 2026-12-29: "it should go to that wresltler page"); Back returns here
  document.addEventListener('click', e => { if (W.on && !e.target.closest?.('[data-act]') && e.target.closest?.('a[data-wlgo]')) { const a = e.target.closest('a[data-wlgo]'); WL.from = 'home'; WL.ret = 'home'; WL.fq = [decodeURIComponent(a.getAttribute('href').slice(4)), a.querySelector('b').textContent]; } }, true);
  document.addEventListener('input', e => { if (!W.on || e.target.id !== 'whw') return; const q = e.target.value.trim(); clearTimeout(wlTimer); if (!q) { if (WH.lk) lkOff(); return; } if (q.length >= 3 && !(WH.lk && q === WL.q)) wlTimer = setTimeout(() => lkGo(q), 450); });
  document.addEventListener('click', e => { if (W.on && route()[0] === 'home' && e.target.closest?.('.whlk #wlres a.hr')) { WL.from = 'home'; WL.ret = 'home'; } }, true); // back from a result returns to these results
  // Alerts open as a panel over the page, not a screen of their own (Neil, 2026-12-24: "i dont think this needs to be a seperate screen")
  document.addEventListener('click', e => { if (!W.on || !e.target.closest) return;
    if (e.target.closest('.alpn') && e.target.closest('[data-act="alertgo"],.aset')) return void setTimeout(closeSheet, 0);
    const a = e.target.closest('a[href="#alerts"],[data-act="mgo"][data-h="alerts"]'); if (!a) return; e.preventDefault(); e.stopImmediatePropagation();
    const fresh = ALERTS.list.filter(x => ALERTS.isNew(x.id)).map(x => x.id), h = alertsBody(new Set(fresh)); if (fresh.length) ALERTS.read(fresh);
    openSheet(`<div class="sheetbg alpn" data-act="closesheet"><div class="sheet" data-stop="1"><div class="alh"><b>Alerts</b><button data-act="closesheet" aria-label="Close">✕</button></div>${h}</div></div>`); }, true);
  W.home = home; W.lk = lkGo;
  W.page = page;
  W.can = want; // the big-screen layout is available on this device (team.js asks before it shows anything on an iPad, Mac or PC)
  check(); if (W.on && typeof render === 'function') { LASTHTML = ''; render(); }
  return W;
})();
