// Color theme (Neil, 2026-12-26: "a user setting to change the color theme. We will dictate preformatted color schemes"; "one of the color theme formats is the one
// that MatSideLIVE currently uses … One of which will be black and orange and white"; "Existing users of MatSide Live should not notice any changes to their
// formatting or screens. The only thing they will notice will be a setting in their menu").
// Blue is app.css as it is: nothing loads or changes for a device that stays on it. Black and orange is app-bk.css, a copy of app.css with only its colors
// changed (tools/theme_build.py: run it before every publish that changes app.css), laid over app.css: the same rules in the same order, so the later sheet wins.
// A device fetches it only when it first uses it; after that it is switched with the link's media ("all" / "not all"), which is instant.
// The pick is kept in the Store (msl.theme: absent for Blue, "bk"), so it follows the person's profile to their other devices as the Suggestions switches do.
// THEME.force(k) is a section's own scheme (none uses one since 2026-12-29: the team section follows the pick): not saved; THEME.force(null) gives the screen back to the person's pick.
// index.html's head has a three-line copy of the start of this, so a saved pick is on before the first paint.
const THEME = (() => {
  const LIST = [['', 'Blue'], ['bk', 'Black and orange']], BAR = { '': '#0b1120', bk: '#0d0c0b' }; // BAR: the browser's own bar color (theme-color)
  const H = document.documentElement, ok = k => LIST.some(x => x[0] === k);
  let forced = null, want = '';
  const base = () => document.querySelector('link[rel="stylesheet"][href*="app.css"]');
  const link = () => document.getElementById('css-bk');
  const cur = () => { try { const t = (JSON.parse(localStorage.getItem('msl') || '{}') || {}).theme || ''; return ok(t) ? t : ''; } catch (e) { return ''; } };
  const shown = () => H.getAttribute('data-theme') || '';
  const name = k => (LIST.find(x => x[0] === (k == null ? cur() : k)) || LIST[0])[1];
  // the black sheet: made once, kept off until wanted. A copy that failed to load (no signal, never fetched) is dropped so the next try fetches again.
  // Loaded = its load event came, or it has rules: a sheet that failed still has an (empty) sheet object.
  const good = l => { if (!l || l.dataset.bad) return false; if (l.dataset.ok) return true; try { return !!l.sheet && l.sheet.cssRules.length > 0; } catch (e) { return false; } };
  function sheet() {
    let l = link(); if (l && l.dataset.bad) { l.remove(); l = null; }
    if (!l) { const b = base(); if (!b) return Promise.resolve(null);
      l = document.createElement('link'); l.rel = 'stylesheet'; l.id = 'css-bk'; l.media = 'not all'; l.href = b.getAttribute('href').replace('app.css', 'app-bk.css');
      l.addEventListener('load', () => { l.dataset.ok = '1'; }); l.addEventListener('error', () => { l.dataset.bad = '1'; }); b.after(l); }
    if (good(l)) return Promise.resolve(l);
    return new Promise(res => { const t0 = Date.now(), t = setInterval(() => {
      if (l.dataset.bad || !l.isConnected) { clearInterval(t); res(null); } else if (good(l)) { clearInterval(t); res(l); } else if (Date.now() - t0 > 15000) { clearInterval(t); l.dataset.bad = '1'; res(null); } }, 30); });
  }
  function paint(k) {
    const l = link(); if (l) l.media = k === 'bk' ? 'all' : 'not all';
    if (k) H.setAttribute('data-theme', k); else H.removeAttribute('data-theme');
    const m = document.querySelector('meta[name="theme-color"]'); if (m && m.getAttribute('content') !== BAR[k]) m.setAttribute('content', BAR[k]);
  }
  // puts the scheme that should be on (the section's, else the person's) on the screen; answers with the one in effect
  function apply() {
    const k = forced != null ? forced : cur(); want = k;
    if (k !== 'bk') { paint(''); return Promise.resolve(''); }
    return sheet().then(l => { if (want !== 'bk') return shown(); paint(l ? 'bk' : ''); return shown(); });
  }
  function set(k) {
    k = ok(k) ? k : '';
    try { const s = Store.get(); if ((s.theme || '') !== k) { if (k) s.theme = k; else delete s.theme; Store.set(s); } } catch (e) {}
    return apply();
  }
  const force = k => { forced = k == null ? null : (ok(k) ? k : ''); return apply(); };
  const warm = k => k === 'bk' ? sheet().then(l => !!l) : Promise.resolve(true); // fetch a scheme ahead of its first use, without showing it
  // ☰ › Color theme: its own menu inside the drop-down, as Suggestions has; the scheme changes the moment a row is tapped
  const BACK = '<svg class="mgo" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg>';
  const CHECK = '<svg class="mck" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  const ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17"/><path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor" stroke="none"/></svg>';
  const menu = () => { const c = cur(); return `<button class="mrow mback" data-act="sugback">${BACK}<span class="mtx"><b>Color theme</b></span></button>` + LIST.map(([k, n]) => `<button class="mrow mth${c === k ? ' on' : ''}" role="radio" aria-checked="${c === k}" data-act="thset" data-k="${k}"><span class="mtx"><b>${n}</b></span>${CHECK}</button>`).join(''); };
  window.addEventListener('online', () => { if (want === 'bk' && shown() !== 'bk') apply(); });
  window.addEventListener('msl-online', () => { if (want === 'bk' && shown() !== 'bk') apply(); });
  apply();
  return { list: () => LIST.map(x => x.slice()), cur, set, force, warm, shown, name, sync: apply, menu, icon: ICON };
})();
