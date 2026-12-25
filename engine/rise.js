// Shows the city growing while the map loads (rise.worker.js), then lets the finished map through. It follows the load
// marks the map sets. Without a worker canvas or its data the plain loading screen stays. index.html decides when it
// runs, with the class rise on the page. The view is the opening one (camera in settings/new-angeles/setting.js).

const root = document.documentElement, ROOT = [1296, -1980], FOOT = 234.9, KEY = 'na-map-tune';
export const VIEW = { eye: [1786.1, 1323.5, -3137.9], target: [478.4, 250.9, -1369.8], fov: 45 };

// ?rise=land,streets,plots,buildings,cars,maglev,neon grows the city layer by layer, in the order given
// (rise.layers.worker.js). lights stands for the lights of the buildings.

const KNOWN = ['land', 'streets', 'plots', 'buildings', 'cars', 'maglev', 'neon', 'lights'];
export const LAYERS = [...new Set((new URLSearchParams(location.search).get('rise') ?? '').split(',').filter(id => KNOWN.includes(id)))];
root.classList.toggle('layered', !!LAYERS.length);

// The spacing of the animation in seconds. risetune.js explains each one and gives it a slider in the tuning panel. A
// slider's value is kept with the other tuned values, so the loading screen on this device uses it too.

export const TIMES = { black: .5, root: 1.35, rest: -.05, stalk: .75, land: .6, fall: 1.25, gap: 2.9, ring: 2.8, wait: .55, spread: 4, build: 1.25, leave: -.7, flight: 4.3, reveal: 3.1 };
if (LAYERS.length) TIMES.gap = 2.3;
export const saveKey = k => `rise.${k === 'gap' && LAYERS.length ? 'beat' : k}`;
export const times = { ...TIMES };
try { const saved = JSON.parse(localStorage.getItem(KEY)) ?? {}; for (const k in TIMES) if (Number.isFinite(saved[saveKey(k)])) times[k] = saved[saveKey(k)]; } catch {}

// stage lays a canvas over the map and starts the worker on it. on takes the worker's messages.

export function stage(on, replay = false) {
  const canvas = Object.assign(document.createElement('canvas'), { id: 'rise' }), dpr = Math.min(devicePixelRatio, 2), fit = () => [Math.round(innerWidth * dpr), Math.round(innerHeight * dpr)];
  [canvas.width, canvas.height] = fit();
  const worker = new Worker(LAYERS.length ? new URL('./rise.layers.worker.js', import.meta.url) : new URL('./rise.worker.js', import.meta.url)), sheet = canvas.transferControlToOffscreen();
  const place = () => { const r = document.getElementById('loadBar')?.getBoundingClientRect(); return r?.width ? [r.x, r.y, r.width] : null; }, resize = () => worker.postMessage({ size: fit(), bar: place() });
  const close = () => { worker.terminate(); canvas.remove(); removeEventListener('resize', resize); document.removeEventListener('visibilitychange', seen); };
  worker.onmessage = ({ data }) => on(data);
  worker.onerror = e => on({ failed: e.message || 'the worker did not load' });
  worker.postMessage({ canvas: sheet, data: new URL('../rise.bin', import.meta.url).href, extra: new URL('../rise-layers.json', import.meta.url).href, layers: LAYERS, bar: place(), born: performance.timeOrigin, root: ROOT, foot: FOOT, ...VIEW, dpr, times, replay }, [sheet]);
  canvas.addEventListener('wheel', e => e.preventDefault(), { passive: false });
  addEventListener('resize', resize);
  document.body.append(canvas);

  // A hidden tab gets no frames, so the page tells the worker how long it was away.

  let gone = performance.now();
  const away = () => { worker.postMessage({ away: performance.now() - gone }); gone = performance.now(); }, seen = () => { if (document.hidden) gone = performance.now(); else away(); };
  document.addEventListener('visibilitychange', seen);
  return { send: m => { if (document.hidden) away(); worker.postMessage(m); }, close };
}

// follow tells the layers how many seconds the load still takes. While files come in, that is the rest of about BYTES at
// the pace so far, and the building, which took WORK seconds in the last load on this device. From na:api on all files are
// here, and STEPS says how much of the building is done at each mark, from timed loads on a phone and a Mac. A mark sends its message while the page's thread is still busy.

const BYTES = 7.8e6, WORK = 'na-rise-work', STEPS = { 'na:api': 0, 'na:landmarks': .18, 'na:stations': .2, 'na:gen1': .4, 'na:ground': .58, 'na:built': .72, 'na:warm': .9, 'na:twins': .97 };
function follow(send) {
  const set = performance.mark; let from = 0, got = 0, done = 0, work = 11;
  try { work = Math.min(40, Math.max(3, +localStorage.getItem(WORK) || work)); } catch {}
  const files = new PerformanceObserver(l => {
    for (const e of l.getEntries()) got += e.encodedBodySize;
    const part = Math.min(got / BYTES, .98);
    if (part > .02) send({ left: performance.now() / 1000 * (1 - part) / part + work });
  });
  files.observe({ type: 'resource', buffered: true });
  performance.mark = function (name, ...more) {
    const m = set.call(performance, name, ...more), part = STEPS[name], now = performance.now() / 1000;
    if (part === 0) { files.disconnect(); from = now; send({ left: work }); }
    if (part > done) { done = part; send({ left: (now - from) * (1 - part) / part }); }
    if (from && name === 'na:front') try { localStorage.setItem(WORK, (now - from).toFixed(1)); } catch {}
    return m;
  };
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

  if (LAYERS.length) document.querySelector('#loading .box')?.append(Object.assign(document.createElement('div'), { id: 'loadBar' }));

  // The map under the canvas stands still, so the page takes no input until the end. A click would also close the
  // welcome box before anyone saw it.

  const INPUT = ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'touchstart', 'keydown'], mute = e => e.stopImmediatePropagation();
  for (const e of INPUT) addEventListener(e, mute, true);
  play = stage(m => {
    if (m.failed) { console.warn('rise:', m.failed); end(); }
    if (m.shown) requestAnimationFrame(() => requestAnimationFrame(shown.open));
    if (m.over) end();
  });
  if (LAYERS.length) follow(play.send);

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
