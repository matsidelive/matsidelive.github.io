// tv.js: TV Cast (Neil, 2026-12-18: "develop the TV cast function in the menu ... across all the device types"; draft, not published).
// ☰ › TV Cast on an event screen opens #e/<id>/tv: one 1920×1080 picture, scaled to fit the screen, so the TV looks the same whichever
// device sends it (iPhone or iPad held sideways and mirrored, Mac AirPlay or HDMI, PC HDMI or Chromecast). The device steers it by touch,
// mouse or keys: tap a mat for that mat alone, tap again for all mats; ✕ or Esc leaves. Board: Mockups/TV mode.
'use strict';
const TV = (() => {
  const W = 1920, H = 1080, PAGE = 12, CYCLE = 15000;
  let focus = null, wake = null, uiT = 0;
  const on = () => /^#e\/[^/]+\/tv/.test(location.hash);
  const fit = () => { const k = Math.min(innerWidth / W, innerHeight / H); document.documentElement.style.setProperty('--tvk', k); };
  addEventListener('resize', fit);
  const last = n => String(n || '').trim().split(/\s+/).slice(-1)[0] || '';
  const first = n => String(n || '').trim().split(/\s+/).slice(0, -1).join(' ');
  const hm = t => String(t || '').replace(/\s?[AP]M/g, '').replace(/^~/, '');
  const clockEl = ls => clockRuns(ls) ? ` data-tvck="${E(JSON.stringify({ periodNumber: ls.periodNumber || 1, at: ls.at, clocks: { main: ls.clocks.main } }))}"` : '';
  const sideOfAct = (m, x, b) => { const d = x.detail || {};
    const ps = [d.topEventParticipant, d.bottomEventParticipant];
    const sides = b ? [b.top, b.bot] : ps.map(p => p && { name: `${p.firstName || ''} ${p.lastName || ''}`.trim(), code: p.team?.abbreviation || '', key: key(`${p.firstName} ${p.lastName}`, p.team?.name) });
    return sides.map((s, k) => s && { ...s, score: ps[k]?.score, col: b ? MATC[matCol(m, b, s)] || '' : '' }); };
  const nm = (id, s) => { if (!s) return '<b class="tbd">TBD</b>'; const c = wColor(id, s.key) || (followsW(id, s.key) ? '#60a5fa' : ''); return `<b${c ? ` style="color:${c}"` : ''}>${E(last(s.name))}</b>`; };

  function tile(id, m, mat, all, big) {
    const x0 = all[0], live = x0?.activityStatus === 'live';
    const b0 = x0 && boutForActivity(m, x0), d0 = x0?.detail || {}, ls = d0.liveState;
    const head = `<div class="tvmh"><b>${E(ML(mat))}</b>${x0 ? `<span>${x0.number || b0?.n ? '#' + E(x0.number || b0?.n) + ' · ' : ''}${E(b0?.wt || d0.weightClassName || '')}${b0?.round ? ' · ' + E(shortRound(b0.round)) : ''}</span>` : ''}<em>${all.length} assigned</em></div>`;
    if (!x0) return `<div class="tvm idle" data-act="tvmat" data-v="${E(mat)}">${head}<div class="tvbo"><div class="tvup">No bouts assigned</div></div></div>`;
    const S = sideOfAct(m, x0, b0);
    const row = s => s ? `<div class="tvwr"><i class="tvst" style="background:${s.col || '#475569'}"></i><div class="tvnm">${nm(id, s)}<s>${E(first(s.name))}${s.code ? ' · ' + E(String(s.code).toUpperCase()) : ''}</s></div>${live && s.score != null ? `<b class="tvsc" style="color:${s.col || '#f1f5f9'}">${E(s.score)}</b>` : ''}</div>`
      : `<div class="tvwr"><i class="tvst" style="background:#334155"></i><div class="tvnm"><b class="tbd">To be decided</b></div></div>`;
    const mid = live ? `<div class="tvck${clockRuns(ls) ? '' : ' st'}"><b${clockEl(ls)}>${E(clockNow(ls) || '')}</b><s>${clockRuns(ls) ? '● ' : ''}P${E(ls?.periodNumber || 1)}${clockRuns(ls) ? '' : ' · STOPPED'}</s></div>` : `<div class="tvck up"><b>UP NOW</b></div>`;
    const rest = all.slice(live ? 1 : 1, big ? 12 : 3);
    const q = (x, lab) => { const b = boutForActivity(m, x), s = sideOfAct(m, x, b), d = x.detail || {};
      return `<div class="tvq"><div class="tvqh"><span>${lab}</span><em>${x.number || b?.n ? '#' + E(x.number || b?.n) + ' · ' : ''}${E(b?.wt || d.weightClassName || '')}</em></div><div class="tvqw">${nm(id, s[0])} <em>${E(String(s[0]?.code || '').toUpperCase())}</em> <i>vs</i> ${nm(id, s[1])} <em>${E(String(s[1]?.code || '').toUpperCase())}</em></div></div>`; };
    const labs = big ? rest.map((x, i) => i === 0 ? 'ON DECK' : i === 1 ? 'IN THE HOLE' : `${i + 1} AHEAD`) : ['ON DECK', 'IN THE HOLE'];
    return `<div class="tvm${big ? ' big' : ''}" data-act="tvmat" data-v="${E(mat)}">${head}<div class="tvbo${live ? ' live' : ' upn'}">${row(S[0])}${mid}${row(S[1])}</div><div class="tvqs">${rest.map((x, i) => q(x, labs[i])).join('')}</div></div>`;
  }

  function rail(id, m) {
    const P = position(m), f = fol(id), out = [];
    for (const w of f.wrestlers) {
      const bs = m.bouts.filter(b => !b.bye && [b.top, b.bot].some(s => s && followsW(id, s.key) && s.key === w.key || (s && pidOf(m, s.key) && pidOf(m, s.key) === pidOf(m, w.key))));
      const nx = bs.filter(b => !b.done).sort((a, b) => (etaFor(m, a, P).mins ?? 1e9) - (etaFor(m, b, P).mins ?? 1e9))[0];
      const c = wColor(id, w.key) || '#60a5fa';
      let mat = 'NO MAT', st = '', tm = '', sub = '';
      if (nx) { const e = etaFor(m, nx, P), mt = P[nx.id]?.mat; sub = `#${nx.n ?? ''} · ${nx.wt} · ${shortRound(nx.round) || ''}`;
        if (mt) mat = ML(mt).toUpperCase();
        if (e.cls === 'live') { st = 'LIVE'; tm = 'Now'; } else if (e.time === 'Up next') { st = e.n === 0 ? 'UP NOW' : 'ON DECK'; tm = e.n === 0 ? 'Now' : 'Next'; }
        else if (e.cls === 'soon') { st = `${e.n} AHEAD`; tm = '<15 min'; } else if (e.mat) { st = `${e.n} AHEAD`; tm = '~' + hm(e.time); } else { st = 'LATER'; tm = /–/.test(e.time) ? '~' + hm(clockMid(...e.time.split('–'))) : ''; } }
      else if (bs.length) { mat = 'DONE'; const pl = placeOf(m, w.key); st = pl ? String(pl).toUpperCase() : ''; }
      else continue;
      out.push(`<div class="tvfc"><div class="tvfn"><i style="background:${c}"></i><b style="color:${c}">${E(w.name)}</b><em>${E(String(w.code || '').toUpperCase())}</em></div><div class="tvfs"><b>${E(mat)}</b><span${st === 'LIVE' ? ' class="lv"' : ''}>${E(st)}</span><strong>${E(tm)}</strong></div>${sub ? `<s>${E(sub)}</s>` : ''}</div>`);
    }
    let h = out.length ? `<div><h3>Following</h3>${out.slice(0, 4).join('')}</div>` : '';
    const g = (m.scores || [])[0], ft = f.teams.map(t => schoolName(t).toLowerCase());
    if (g?.items?.length) h += `<div><h3>Team scores</h3>${g.items.slice(0, out.length ? 6 : 12).map(t => `<div class="tvtr${ft.includes(schoolName(t.teamName).toLowerCase()) ? ' me' : ''}"><span>${E(t.place)}</span><b>${E(schoolName(t.teamName))}</b><em>${E(t.score)}</em></div>`).join('')}</div>`;
    const lat = m.bouts.filter(b => b.done && !b.bye && b.top && b.bot).sort((a, b) => (m.doneSeen?.[b.id] || 0) - (m.doneSeen?.[a.id] || 0) || b.num - a.num).slice(0, 3);
    if (lat.length) h += `<div><h3>Latest</h3>${lat.map(b => { const w = b.top.winner ? b.top : b.bot; return `<div class="tvlr"><b>${E(last(w.name))}</b> <em>${E(String(w.code || '').toUpperCase())}</em><i>won</i><strong>${E(resultText(b).replace(/^(won\s+)?/i, ''))}</strong></div>`; }).join('')}</div>`;
    return h;
  }

  function page(id, m) {
    fit(); wakeOn();
    const inf = m.info || {}, q = queue(m);
    const names = [...new Set([...Object.keys(q), ...Object.values(m.matSeen || {}).filter(Boolean)])].sort((a, b) => String(a).localeCompare(String(b), undefined, { numeric: true }));
    const done = m.bouts.filter(b => b.done && !b.bye).length, total = m.bouts.filter(b => !b.bye).length, st = evState(m);
    const when = inf.start ? fmtSpan(inf.start, inf.end, inf.tz, inf.days) : '', where = inf.venue || inf.city || '';
    const now = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    let body;
    if (focus && names.includes(focus)) body = `<div class="tvmats one">${tile(id, m, focus, q[focus] || [], true)}</div>`;
    else { focus = null;
      const pages = Math.max(1, Math.ceil(names.length / PAGE)), pg = Math.floor(Date.now() / CYCLE) % pages, show = names.slice(pg * PAGE, pg * PAGE + PAGE);
      const n = show.length, cols = n <= 4 ? 2 : n <= 6 ? 3 : 4, rows = Math.max(1, Math.ceil(n / cols));
      body = names.length ? `<div class="tvmats c${cols} r${rows}">${show.map(mt => tile(id, m, mt, q[mt] || [], false)).join('')}</div>${pages > 1 ? `<div class="tvpg">${Array.from({ length: pages }, (_, i) => `<i${i === pg ? ' class="on"' : ''}></i>`).join('')}</div>` : ''}`
        : `<div class="tvmats none"><b>${st === 'final' ? 'All bouts are finished' : 'No bouts on the mats yet'}</b></div>`; }
    const stw = st === 'live' ? '<b class="lv">● LIVE</b>' : st === 'final' ? '<b>FINAL</b>' : st === 'pre' ? '<b>UPCOMING</b>' : '<b>STARTING</b>';
    return `<div class="tvx"><div class="tvs">
      <div class="tvhd"><img src="img/wordmark.png" alt=""><i class="tvsl"></i><div class="tvtt"><b>${E(inf.title || '')}</b><s>${E(when)}${where ? ' | ' + E(where) : ''}</s></div><div class="tvrt">${stw}<s>${total ? `${done} of ${total} bouts · ` : ''}${E(now)}</s></div></div>
      <div class="tvbd"><div class="tvmw">${body}</div><div class="tvrail">${rail(id, m)}</div></div>
    </div><a class="tvex" href="#e/${E(id)}/event" aria-label="Leave TV Cast">✕</a><div class="tvrot"><svg viewBox="0 0 64 64" width="84" height="84" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><rect x="20" y="8" width="24" height="44" rx="4"/><path d="M50 40a14 14 0 0 1-14 14M36 54l4-4M36 54l4 4"/></svg><b>Turn sideways</b><a class="tvrx" href="#e/${E(id)}/event">Leave TV Cast</a></div></div>`;
  }

  async function wakeOn() { try { if (!wake && navigator.wakeLock) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } } catch (e) {} }
  function leave() { try { wake && wake.release(); } catch (e) {} wake = null; focus = null; try { if (document.fullscreenElement) document.exitFullscreen(); } catch (e) {} }
  // Mac and PC: the window goes full screen from the ☰ tap (browsers allow it only from a tap or click); iPhone and iPad Home Screen apps already are
  function start(id) { try { const el = document.documentElement; if (!document.fullscreenElement && el.requestFullscreen && !/iPhone|iPad/.test(navigator.userAgent)) el.requestFullscreen().catch(() => {}); } catch (e) {} focus = null; location.hash = `#e/${id}/tv`; }
  addEventListener('hashchange', () => { if (!on()) leave(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && on()) wakeOn(); });
  addEventListener('keydown', e => { if (!on()) return; if (e.key === 'Escape') { e.preventDefault(); if (focus) { focus = null; render(true); } else history.back(); } });
  // the ✕ shows for 3 s after a touch or mouse move, so the TV picture stays clean
  const ui = () => { document.documentElement.classList.add('tvui'); clearTimeout(uiT); uiT = setTimeout(() => document.documentElement.classList.remove('tvui'), 3000); };
  addEventListener('pointermove', () => on() && ui()); addEventListener('pointerdown', () => on() && ui());
  document.addEventListener('click', e => { if (!on()) return; const t = e.target.closest('[data-act="tvmat"]'); if (t) { e.preventDefault(); e.stopImmediatePropagation(); focus = focus ? null : t.dataset.v; render(true); } }, true);
  setInterval(() => { if (!on() || document.hidden) return; document.querySelectorAll('[data-tvck]').forEach(el => { try { el.textContent = clockNow(JSON.parse(el.dataset.tvck)); } catch (e) {} }); }, 1000);
  setInterval(() => { if (on() && !focus && !document.hidden) render(true); }, CYCLE); // more than 12 mats: the next page every 15 s
  // ☰ › TV Cast opens the steps for the device in hand (concept 2, Neil 2026-12-18: "Build it"; tested: iPhone mirrors to the Barn Office Apple TV,
  // the first time with a code on the TV). The app can't start Screen Mirroring or a Chrome cast itself, so the sheet says where to tap, then Start.
  let SID = null, SUB = '';
  const kind = () => { const u = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(u) || (/Macintosh/.test(u) && navigator.maxTouchPoints > 1);
    return ios ? (/iPad/.test(u) || /Macintosh/.test(u) ? 'ipad' : 'iphone') : /Android/.test(u) ? 'android' : /Macintosh/.test(u) ? 'mac' : 'pc'; };
  const edge = () => /Edg\//.test(navigator.userAgent), chromeMac = () => /Chrome\//.test(navigator.userAgent) && !edge();
  const ol = a => `<ol class="tvsp">${a.map(x => `<li>${x}</li>`).join('')}</ol>`;
  const go = '<button class="btn tvgo" data-act="tvstart">Start TV Cast</button>';
  const lk = a => `<div class="tvlk">${a.map(([v, t]) => `<a data-act="tvsub" data-v="${v}">${t} ›</a>`).join('')}</div>`;
  const CODE = 'First time: enter the code on the TV';
  function sheetBody() {
    const k = kind(), dev = k === 'iphone' ? 'iPhone' : k === 'ipad' ? 'iPad' : '';
    if (SUB === 'cc') return `<h2><a class="tvbk" data-act="tvsub" data-v="">‹</a>Chromecast or hotel TV</h2><div class="tvno">${dev} can't mirror to Chromecast or Google TV</div>` +
      (k === 'iphone' ? `<div class="tvopt"><b>HDMI adapter</b><small>USB-C to HDMI · iPhone 15 and later</small><small>Lightning Digital AV · earlier iPhones</small></div>` : `<div class="tvopt"><b>HDMI adapter</b><small>USB-C to HDMI, or Lightning Digital AV on older iPads</small></div>`) + lk([['hdmi', 'HDMI cable']]);
    if (SUB === 'chrome') return `<h2><a class="tvbk" data-act="tvsub" data-v="">‹</a>Chromecast</h2>` + ol(['Same Wi-Fi as the TV', 'Chrome menu ⋮ › Cast, save, and share › Cast…', 'Your TV']) + go;
    if (SUB === 'hdmi') return `<h2><a class="tvbk" data-act="tvsub" data-v="">‹</a>HDMI cable</h2>` + ol(dev ? [`Adapter into the ${dev}, HDMI into the TV`, 'TV input › that HDMI port'] : k === 'android' ? ['USB-C to HDMI adapter into the phone, HDMI into the TV', 'TV input › that HDMI port'] : ['HDMI from this computer into the TV', 'TV input › that HDMI port', k === 'mac' ? 'Mirror Displays, or drag this window to the TV' : 'Windows key + P › Duplicate, or drag this window to the TV']) + go;
    if (dev) return `<h2>TV Cast</h2>` + ol(['Same Wi-Fi as the TV', 'Swipe down from the top right corner', 'Screen Mirroring › your TV', CODE]) + go + lk([['cc', 'Chromecast or hotel TV'], ['hdmi', 'HDMI cable']]);
    if (k === 'mac') return `<h2>TV Cast</h2>` + ol(['Same Wi-Fi as the TV', 'Control Center › Screen Mirroring › your TV', CODE]) + go + lk([...(chromeMac() ? [['chrome', 'Chromecast']] : []), ['hdmi', 'HDMI cable']]);
    if (k === 'android') return `<h2>TV Cast</h2>` + ol(['Same Wi-Fi as the TV', 'Swipe down twice from the top', 'Screen Cast or Smart View › your TV', 'Turn your phone sideways']) + go + lk([['hdmi', 'HDMI cable']]);
    return `<h2>TV Cast</h2>` + ol(['Same Wi-Fi as the TV', edge() ? 'Menu ··· › More tools › Cast media to device' : 'Chrome menu ⋮ › Cast, save, and share › Cast…', 'Your TV']) + go + lk([['hdmi', 'HDMI cable']]);
  }
  const sheetHtml = () => `<div class="sheetbg" data-act="closesheet"><div class="sheet tvsh" data-stop="1"><div class="grab"></div>${sheetBody()}</div></div>`;
  function open(id) { SID = id; SUB = ''; openSheet(sheetHtml()); }
  document.addEventListener('click', e => { const a = e.target.closest('[data-act="tvstart"],[data-act="tvsub"]'); if (!a || !SID) return; e.preventDefault(); e.stopImmediatePropagation();
    if (a.dataset.act === 'tvstart') { const id = SID; closeSheet(); start(id); return; }
    SUB = a.dataset.v || ''; const sh = document.querySelector('.tvsh'); if (sh) sh.innerHTML = '<div class="grab"></div>' + sheetBody(); }, true);
  return { page, start, on, open, kind };
})();
