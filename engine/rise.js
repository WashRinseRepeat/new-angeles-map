// Shows the city growing while the map loads (rise.worker.js), then lets the finished map through. It
// follows the load marks the map sets. Without a worker canvas or its data the plain loading screen stays.
//
// index.html decides when it runs, with the class rise on the page. ?rise=test adds a review bar, and hold=<seconds>
// keeps the map back that long, as a slow device would. The view is the opening one (camera in
// settings/new-angeles/setting.js).

const Q = new URLSearchParams(location.search), root = document.documentElement;
const ROOT = [1296, -1980], eye = [1786.1, 1323.5, -3137.9], target = [478.4, 250.9, -1369.8], fov = 45;
const off = () => root.classList.remove('rise');

// RISE is what the engine reads. core.js waits for first, at most HEAD ms, so the canvas is on the screen before the
// map takes the page's thread. While still is on, the map's loop draws only new tiles (ui.js). The loading text goes at
// shows.

const HEAD = 700, LATE = 5000, wait = ms => new Promise(r => setTimeout(r, ms)), gate = () => { let open; const p = new Promise(r => { open = r; }); p.open = open; return p; };
const mark = n => new Promise(ok => { new PerformanceObserver((l, o) => { if (l.getEntriesByName(n).length) { o.disconnect(); ok(); } }).observe({ type: 'mark', buffered: true }); });

if (root.classList.contains('rise') && HTMLCanvasElement.prototype.transferControlToOffscreen) try {
  const c = Object.assign(document.createElement('canvas'), { id: 'rise' }), dpr = Math.min(devicePixelRatio, 2), fit = () => [Math.round(innerWidth * dpr), Math.round(innerHeight * dpr)];
  [c.width, c.height] = fit();
  document.body.append(c);
  const shown = gate(), RISE = globalThis.RISE = { still: true, first: Promise.race([shown, wait(HEAD)]), shows: gate() };
  const w = new Worker(new URL('./rise.worker.js', import.meta.url)), sheet = c.transferControlToOffscreen();
  const resize = () => w.postMessage({ size: fit() });
  const show = () => RISE.shows.open();
  let over = false;
  const end = () => { over = true; show(); RISE.still = false; shown.open(); w.terminate(); c.remove(); off(); removeEventListener('resize', resize); for (const e of INPUT) removeEventListener(e, mute, true); };

  // The map under the canvas stands still, so the page takes no input until the end. A click would also close the
  // welcome box before anyone saw it.

  const INPUT = ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'touchstart', 'keydown'], mute = e => { if (!e.target.closest?.('#riseBar')) e.stopImmediatePropagation(); };
  for (const e of INPUT) addEventListener(e, mute, true);
  c.addEventListener('wheel', e => e.preventDefault(), { passive: false });
  addEventListener('resize', resize);
  w.onerror = e => { console.warn('rise:', e.message); end(); };
  w.onmessage = ({ data: m }) => {
    if (m.failed) { console.warn('rise:', m.failed); end(); }
    if (m.shown) requestAnimationFrame(() => requestAnimationFrame(shown.open));
    if (m.over) end();
  };
  w.postMessage({ canvas: sheet, data: new URL('../rise.bin', import.meta.url).href, root: ROOT, eye, target, fov, dpr }, [sheet]);

  // The front starts once nothing is left to do: the city and the land stand and the spare shaders are compiled, or
  // LATE ms after the city if one of these is late. The map then draws a few frames, so the graphics card holds
  // everything, and stands still until the front is through. A front that never ends, as in a hidden tab, is cut off.

  const held = () => wait(Math.max(0, (+Q.get('hold') || 0) * 1000 - performance.now()));
  mark('na:built').then(() => Promise.race([Promise.all([mark('na:ground'), mark('na:twins')]), wait(LATE)])).then(held)
    .then(() => { RISE.still = false; return wait(200); }).then(() => { if (over) return; RISE.still = true; show(); w.postMessage({ ready: true }); return wait(12000); }).then(end);
} catch (e) { console.warn('rise:', e); globalThis.RISE = undefined; document.getElementById('rise')?.remove(); off(); } else off();

// The review bar. The browser keeps a built city (citycache.js), so a first visit drops that copy before it reloads.

if (Q.get('rise') === 'test') {
  const bar = Object.assign(document.createElement('div'), { id: 'riseBar' });
  const load = hold => { if (hold) Q.set('hold', hold); else Q.delete('hold'); location.search = Q; };
  const fresh = hold => { const r = indexedDB.deleteDatabase('map-city'); r.onsuccess = r.onerror = r.onblocked = () => load(hold); };
  for (const [name, go] of [['First visit', () => fresh()], ['Repeat visit', () => load()], ['Slow device', () => fresh(14)]])
    bar.append(Object.assign(document.createElement('button'), { textContent: name, onclick: go }));
  document.body.append(bar);
}
