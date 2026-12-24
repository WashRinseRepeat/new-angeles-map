// Shows the city growing while the map loads (rise.worker.js), then lets the finished map through. It follows the load
// marks the map sets. Without a worker canvas or its data the plain loading screen stays. index.html decides when it
// runs, with the class rise on the page. The view is the opening one (camera in settings/new-angeles/setting.js).

const root = document.documentElement, ROOT = [1296, -1980], KEY = 'na-map-tune';
export const VIEW = { eye: [1786.1, 1323.5, -3137.9], target: [478.4, 250.9, -1369.8], fov: 45 };

// The spacing of the animation in seconds. risetune.js explains each one and gives it a slider in the tuning panel. A
// slider's value is kept with the other tuned values, so the loading screen on this device uses it too.

export const TIMES = { black: .5, root: 1.35, rest: -.05, stalk: .75, land: .6, fall: 1.25, gap: 2.9, ring: 2.8, wait: .55, spread: 4, build: 1.25, leave: -.7, flight: 4.3, reveal: 3.1 };
export const times = { ...TIMES };
try { const saved = JSON.parse(localStorage.getItem(KEY)) ?? {}; for (const k in TIMES) if (Number.isFinite(saved[`rise.${k}`])) times[k] = saved[`rise.${k}`]; } catch {}

// stage lays a canvas over the map and starts the worker on it. on takes the worker's messages.

export function stage(on, replay = false) {
  const canvas = Object.assign(document.createElement('canvas'), { id: 'rise' }), dpr = Math.min(devicePixelRatio, 2), fit = () => [Math.round(innerWidth * dpr), Math.round(innerHeight * dpr)];
  [canvas.width, canvas.height] = fit();
  const worker = new Worker(new URL('./rise.worker.js', import.meta.url)), sheet = canvas.transferControlToOffscreen(), resize = () => worker.postMessage({ size: fit() });
  const close = () => { worker.terminate(); canvas.remove(); removeEventListener('resize', resize); document.removeEventListener('visibilitychange', seen); };
  worker.onmessage = ({ data }) => on(data);
  worker.onerror = e => on({ failed: e.message });
  worker.postMessage({ canvas: sheet, data: new URL('../rise.bin', import.meta.url).href, root: ROOT, ...VIEW, dpr, times, replay }, [sheet]);
  canvas.addEventListener('wheel', e => e.preventDefault(), { passive: false });
  addEventListener('resize', resize);
  document.body.append(canvas);

  // A hidden tab gets no frames, so the page tells the worker how long it was away.

  let gone = performance.now();
  const away = () => { worker.postMessage({ away: performance.now() - gone }); gone = performance.now(); }, seen = () => { if (document.hidden) gone = performance.now(); else away(); };
  document.addEventListener('visibilitychange', seen);
  return { send: m => { if (document.hidden) away(); worker.postMessage(m); }, close };
}

// RISE is what the engine reads. core.js waits for first, at most HEAD ms, so the canvas is on the screen before the
// map takes the page's thread. While still is on, the map's loop only sends data to the graphics card (ui.js). The
// loading text goes at shows.

const HEAD = 700, LATE = 5000, LAND = 12000, WARM = 3, wait = ms => new Promise(r => setTimeout(r, ms)), gate = () => { let open; const p = new Promise(r => { open = r; }); p.open = open; return p; };
const mark = n => new Promise(ok => { new PerformanceObserver((l, o) => { if (l.getEntriesByName(n).length) { o.disconnect(); ok(); } }).observe({ type: 'mark', buffered: true }); });
const FIREFOX = navigator.userAgent.includes('Firefox/');
export const CAN = !!HTMLCanvasElement.prototype.transferControlToOffscreen;

if (root.classList.contains('rise') && CAN) try {

  // Firefox may paint 2D canvases on the thread that also draws the growing city, so the map's sign texts and ground
  // picture would stop it. A canvas marked as often read is painted on the page's own thread instead.

  if (FIREFOX) for (const C of [HTMLCanvasElement, OffscreenCanvas]) {
    const get = C.prototype.getContext;
    C.prototype.getContext = function (kind, o) { return get.call(this, kind, kind === '2d' && globalThis.RISE?.still ? { ...o, willReadFrequently: true } : o); };
  }

  const shown = gate(), RISE = globalThis.RISE = { still: true, first: Promise.race([shown, wait(HEAD)]), shows: gate() };
  let over = false, play = null;
  const end = () => {
    if (over) return;
    over = true; RISE.still = false; RISE.shows.open(); shown.open(); play?.close(); root.classList.remove('rise');
    for (const e of INPUT) removeEventListener(e, mute, true);
  };

  // The map under the canvas stands still, so the page takes no input until the end. A click would also close the
  // welcome box before anyone saw it.

  const INPUT = ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'touchstart', 'keydown'], mute = e => e.stopImmediatePropagation();
  for (const e of INPUT) addEventListener(e, mute, true);
  play = stage(m => {
    if (m.failed) { console.warn('rise:', m.failed); end(); }
    if (m.shown) requestAnimationFrame(() => requestAnimationFrame(shown.open));
    if (m.over) end();
  });

  // The front starts once nothing is left to do: the city and the land stand and the spare shaders are compiled. It
  // waits at most LAND ms after the city for the land and LATE ms for the shaders. The map then sends the graphics card
  // what it still lacks (RISE.send in ui.js), again for at most LAND ms, because a texture cut off half way goes out
  // whole. It draws WARM frames, as a shader's first use takes longer, and stands still until the front is through. A
  // front that never ends is cut off.

  mark('na:built').then(() => Promise.all([Promise.race([mark('na:ground'), wait(LAND)]), Promise.race([mark('na:twins'), wait(LATE)])]))
    .then(() => Promise.race([RISE.send?.(), wait(LAND)]))
    .then(() => { RISE.still = false; return Promise.race([new Promise(ok => { let n = WARM; RISE.drew = () => { if (!--n) ok(); }; }), wait(1000)]); })
    .then(() => { if (over) return; RISE.still = RISE.front = true; performance.mark('na:front'); RISE.shows.open(); play.send({ ready: true }); return wait(1000 * (times.leave + times.flight + times.fall + times.reveal) + 12000); }).then(end);
} catch (e) { console.warn('rise:', e); globalThis.RISE = undefined; document.getElementById('rise')?.remove(); root.classList.remove('rise'); } else root.classList.remove('rise');

mark('na:painted').then(() => CAN && import('./risetune.js')).catch(e => console.warn('rise: no tuning tab', e));
