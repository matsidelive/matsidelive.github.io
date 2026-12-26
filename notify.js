// notify.js: MatSideLIVE notifications on this phone (Neil, 2026-12-09: "rock and roll with publishing notification function"; board: Mockups/Notifications).
// The ☰ menu opens #notif. Turning alerts on asks the phone once (Allow), then saves this phone's push address and choices to /push/<uid>;
// the Mac (tools/matside_alerts.py) sends the alerts as it reads Flo. Every approved phone also keeps /fol/<uid> current (its events and
// app-wide follows): the Mac needs them for alerts, and all data is kept for admin analysis (Neil, 2026-12-09).
'use strict';
const NOTIFY = (() => {
  const VAPID = 'BJJrxX0mLFG6bowhNSRC0HJcUUL3JMVlXjOEkN-ff__b-p-FunRNGIVFkfr904U4oRQMgx4mnyVp0x3KtNDTCd8'; // public half; the private key stays on the Mac
  const E = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const DEF = { entered: true, deck: true, mat: true, result: true, place: true, brackets: true, start: false, team: false };
  const TYPES = [ // [key, name, off-state line, on-state example (with {w} for a followed first name), group]
    ['entered', 'Entered in an event', 'Added to a roster on Flo', '“{w} is entered at Combat Christmas Classic (Dec 19)”', 'w'],
    ['deck', 'On deck', 'Next on their mat', '“{w} is on deck · Mat 3 · #327”', 'w'],
    ['mat', 'Mat assigned', 'Mat and estimated time', '“{w}: Mat 3, about 3 bouts out (~10:40)”', 'w'],
    ['result', 'Bout result', 'As soon as it’s posted', '“{w} won by fall, 1:47”', 'w'],
    ['place', 'Final placement', 'Where they finished', '“{w} placed 3rd at 132”', 'w'],
    ['brackets', 'Brackets posted', 'With their seed', '“Brackets are up · {w} is the #2 seed”', 'e'],
    ['start', 'Event starting', '30 minutes before', '“Tri County starts in 30 minutes”', 'e'],
    ['team', 'Team standings', 'A followed team’s place and points', '“{t} moved up to 2nd · 86.5 pts”', 't'],
  ];
  const ls = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
  let P = ls.get('msl_push', { on: false, types: { ...DEF }, skip: {} });
  P.types = { ...DEF, ...(P.types || {}) }; P.skip = P.skip || {};
  let msg = '', busy = false;
  // Schedule changes (key sched; the Mac's tools/matside_team.py sends them): only a phone with DC Wrestling (ACC.team, ACC.device.phone) sees the row. On unless
  // switched off, and written to P.types only when its switch is tapped, so for everyone else the screen, /push and the profile are as before.
  const tm = () => { try { return !!ACC.team && !!ACC.device.phone; } catch (e) { return false; } }; // phones only: the team section isn't on iPad, Mac or PC, and the Mac sends these to phones only
  const schedOn = () => P.types.sched !== false;

  const standalone = () => !!(navigator.standalone || matchMedia('(display-mode: standalone)').matches);
  const can = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  const perm = () => ('Notification' in window ? Notification.permission : 'unsupported');
  const ub = s => { const p = '='.repeat((4 - s.length % 4) % 4), b = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, c => c.charCodeAt(0)); };

  async function reg() { if (!('serviceWorker' in navigator)) throw new Error('no sw'); await navigator.serviceWorker.register('sw.js').catch(() => {}); return navigator.serviceWorker.ready; }
  async function save(sub) {
    const me = ACC.me(); if (!me) throw new Error('not in');
    const body = { on: !!P.on, types: P.types, skip: P.skip, at: Date.now(), ua: navigator.userAgent.slice(0, 200) };
    if (sub) body.sub = sub;
    await ACC.write('PATCH', `/push/${me.uid}`, body);
    ls.set('msl_push', P);
  }
  async function turnOn() { // straight from the tap: iPhone only shows Allow from a tap
    if (busy) return; busy = true; msg = '';
    try {
      const p = await Notification.requestPermission();
      if (p !== 'granted') { msg = p === 'denied' ? 'denied' : ''; return; }
      const r = await reg();
      const sub = (await r.pushManager.getSubscription()) || await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: ub(VAPID) });
      P.on = true; await save(sub.toJSON()); sync(true);
      try { LOG && LOG('notifications on', {}); } catch (e) {}
      try { await r.showNotification('MatSideLIVE', { body: 'Alerts are on. You’ll hear about the wrestlers you follow.', icon: 'img/icon-192.png', tag: 'msl-on' }); } catch (e) {}
    } catch (e) { msg = 'fail'; P.on = false; }
    finally { busy = false; rerender(); }
  }
  async function setOn(v) {
    if (v && perm() !== 'granted') return turnOn();
    P.on = v; ls.set('msl_push', P); rerender();
    try { let sub = null; if (v) { const r = await reg(); sub = (await r.pushManager.getSubscription()) || await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: ub(VAPID) }); sub = sub.toJSON(); } await save(sub); try { LOG(v ? 'notifications on' : 'notifications off', {}); } catch (e) {} } catch (e) { msg = 'fail'; rerender(); }
  }
  let saveT = 0;
  function later() { ls.set('msl_push', P); clearTimeout(saveT); saveT = setTimeout(() => save().catch(() => {}), 800); }

  // ---------- this phone's events and follows, kept on the Mac's database ----------
  let syncT = 0;
  function sync(now) {
    clearTimeout(syncT); syncT = setTimeout(async () => {
      const me = ACC.me(); if (!me || typeof Store === 'undefined') return;
      const s = Store.get();
      const events = {}; for (const [id, e] of Object.entries(s.events || {})) events[id] = { t: String(e.title || '').slice(0, 120), s: e.start || '', e: e.end || '', added: e.added || 0 };
      const body = { events, fw: (s.fw || []).map(w => ({ key: w.key, name: w.name, team: w.team || '', ...(w.pid ? { pid: w.pid } : {}), ...(w.pending ? { pending: true } : {}) })), ft: s.ft || [] };
      const sig = JSON.stringify(body); if (!now && ls.get('msl_folsig', '') === sig) return;
      try { const at = Date.now(); await ACC.write('PUT', `/fol/${me.uid}`, { ...body, at }); ls.set('msl_folsig', sig); ACC.write('PUT', `/folh/${me.uid}/${at}`, body).catch(() => {}); } catch (e) {} // /folh keeps every change with its time (keep all data, Neil 2026-12-09)
    }, now ? 0 : 2500);
  }

  // ---------- the screen ----------
  let rerender = () => {};
  const BELL = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/></svg>';
  const sw = (on, act, v, dis) => `<button class="ntg${on ? ' on' : ''}" data-nt="${act}" data-v="${E(v || '')}"${dis ? ' disabled' : ''} aria-pressed="${on}"><i></i></button>`;
  function followed() { try { const s = Store.get(); return { w: (s.fw || []).filter(w => !w.pending || true), t: s.ft || [] }; } catch (e) { return { w: [], t: [] }; } }
  function screen() {
    const F = followed(), w1 = (F.w[0]?.name || 'Harris').split(' ')[0], t1 = F.t[0] || 'South Davie';
    const head = st => `<header class="top accph"><a class="hbk hbt" href="${typeof menuBack === 'function' ? menuBack() : '#home'}"><svg class="hbc" viewBox="0 0 10 16" aria-hidden="true"><path d="M8 2 2 8l6 6"/></svg><b>NOTIFICATIONS</b></a><span>${E(st)}</span></header>`;
    const IC = { // line icons, one per alert type (slicker screen, Neil, 2026-12-09)
      entered: '<path d="M9 4h6v3H9z"/><path d="M8 5.5H6.5A1.5 1.5 0 0 0 5 7v12.5A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5V7a1.5 1.5 0 0 0-1.5-1.5H16"/><path d="m9 14 2 2 4-4"/>',
      deck: '<path d="M7 3h10M7 21h10"/><path d="M8 3v3.5a4 4 0 0 0 1.6 3.2L12 12l2.4-2.3A4 4 0 0 0 16 6.5V3M8 21v-3.5a4 4 0 0 1 1.6-3.2L12 12l2.4 2.3a4 4 0 0 1 1.6 3.2V21"/>',
      mat: '<rect x="3.5" y="3.5" width="17" height="17" rx="2.5"/><circle cx="12" cy="12" r="4.5"/>',
      result: '<path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/>',
      place: '<circle cx="12" cy="9" r="5"/><path d="m9 13.5-1.5 7L12 18l4.5 2.5-1.5-7"/>',
      brackets: '<path d="M4 5h5v5H4M4 14h5v5H4M9 7.5h3v9H9M12 12h4M16 9h4v6h-4z"/>',
      start: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9.5 2.5h5"/>',
      team: '<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0M14 19a4 4 0 0 1 7 0"/>',
      sched: '<rect x="4" y="5" width="16" height="15" rx="2.5"/><path d="M4 10h16M8.5 3v4M15.5 3v4"/><path d="M12 12.5v3l2 1.2"/>' };
    const ico = k => `<span class="nic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[k] || ''}</svg></span>`;
    if (!can() || !standalone()) return head('Off') + `<main class="body acc"><div class="card ntc"><div class="ntb">${BELL.replace('18', '40').replace('18', '40')}</div><div class="ntt">Open MatSideLIVE from its Home Screen icon</div>${/iPhone/.test(navigator.userAgent) ? '<div class="mut">iOS 16.4 or later</div>' : ''}</div></main>`;
    if (!P.on || perm() !== 'granted') {
      const denied = perm() === 'denied' || msg === 'denied';
      const list = TYPES.map(([k, n]) => `<div class="nit dim">${ico(k)}<div class="ntx"><b>${E(n)}</b></div>${sw(false, 'x', '', true)}</div>`).join('') + (tm() ? `<div class="nit dim">${ico('sched')}<div class="ntx"><b>Schedule changes</b></div>${sw(false, 'x', '', true)}</div>` : '');
      return head('Off') + `<main class="body acc nslk"><div class="nhero"><span class="nbell">${BELL.replace('width="18" height="18"', 'width="26" height="26"')}</span><div class="ntx"><b>Alerts</b></div>${denied ? '' : `<button class="btn nonb" data-nt="on"${busy ? ' disabled' : ''}>${busy ? 'Turning on…' : 'Turn on'}</button>`}</div>
        ${denied ? `<div class="ntw">Blocked. Settings › Notifications › MatSideLIVE</div>` : `<div class="mut ntm">Tap Allow when asked</div>`}
        ${msg === 'fail' ? '<div class="ntw">Didn’t turn on. Check your connection.</div>' : ''}
        <div class="nset" style="margin-top:14px">${list}</div></main>`;
    }
    const chips = (k, items) => items.length ? `<div class="nwho">${items.map(([key, label, col]) => { const out = (P.skip[k] || []).includes(key); return `<button class="nch${out ? ' x' : ''}" data-nt="skip" data-k="${E(k)}" data-v="${E(key)}"${col && !out ? ` style="--c:${E(col)}"` : ''}>${E(label)}</button>`; }).join('')}</div>` : '';
    const wItems = F.w.map(w => [w.key, w.name.split(' ')[0], w.color || '']), tItems = F.t.map(t => [t, t, '']);
    const row = ([k, n, , , grp]) => `<div class="nit${P.types[k] ? '' : ' dim'}">${ico(k)}<div class="ntx"><b>${E(n)}</b>${P.types[k] ? (grp === 'w' ? chips(k, wItems) : grp === 't' ? chips(k, tItems) : '') : ''}</div>${sw(P.types[k], 'type', k)}</div>`;
    const none = !F.w.length && !F.t.length ? `<div class="mut" style="margin:4px 2px 10px">Not following anyone yet</div>` : '';
    return head('On') + `<main class="body acc nslk"><div class="nhero"><span class="nbell">${BELL.replace('width="18" height="18"', 'width="26" height="26"')}</span><div class="ntx"><b>Alerts</b></div>${sw(true, 'master')}</div>${none}
      <h3 class="nh">Your wrestlers</h3><div class="nset">${TYPES.filter(t => t[4] === 'w').map(row).join('')}</div>
      <h3 class="nh">Events and teams</h3><div class="nset">${TYPES.filter(t => t[4] !== 'w').map(row).join('')}</div>${tm() ? `<h3 class="nh">DC Wrestling</h3><div class="nset"><div class="nit${schedOn() ? '' : ' dim'}">${ico('sched')}<div class="ntx"><b>Schedule changes</b></div>${sw(schedOn(), 'type', 'sched')}</div></div>` : ''}
      ${msg === 'fail' ? '<div class="ntw">Couldn’t save that. Check your connection.</div>' : ''}</main>`;
  }
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-nt]'); if (!a) return;
    e.preventDefault(); e.stopPropagation();
    const k = a.dataset.nt, v = a.dataset.v;
    if (k === 'on') return turnOn();
    if (k === 'master') return setOn(false);
    if (k === 'type') { P.types[v] = v === 'sched' ? !schedOn() : !P.types[v]; later(); return rerender(); }
    if (k === 'skip') { const t = a.dataset.k, L = P.skip[t] || []; P.skip[t] = L.includes(v) ? L.filter(x => x !== v) : [...L, v]; later(); return rerender(); }
  });
  // a phone whose alerts were on keeps its push address fresh (browsers can change it)
  async function refresh() {
    if (!P.on || perm() !== 'granted' || !can() || !ACC.me()) return;
    try { const r = await reg(); const sub = await r.pushManager.getSubscription(); if (sub) { const j = sub.toJSON(); if (ls.get('msl_pushep', '') !== j.endpoint) { await save(j); ls.set('msl_pushep', j.endpoint); } } else { P.on = false; ls.set('msl_push', P); await save(); } } catch (e) {}
  }
  function reload() { // alert choices came from the person's other device
    const n = ls.get('msl_push', null); if (!n) return; const was = JSON.stringify([P.types, P.skip]);
    P = { ...P, types: { ...DEF, ...(n.types || {}) }, skip: n.skip || {} }; if (P.on && JSON.stringify([P.types, P.skip]) !== was) save().catch(() => {}); }
  return { screen, sync, refresh, reload, onRender: f => { rerender = f; }, get on() { return P.on && perm() === 'granted'; } };
})();
