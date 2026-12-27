// Shared page harness for the map checks. It serves the map folder, routes three.js to gen/node_modules and runs the
// page on a frozen clock (see INIT). regress.mjs and the other checks import it.

import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const GEN = fileURLToPath(new URL('./', import.meta.url)), MAP = resolve(GEN, '..');

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg' };
export function serve(root) {
  const server = createServer((req, res) => {
    const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
    let file = join(root, path);
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
    if (!existsSync(file)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': MIME[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(readFileSync(file));
  });
  return new Promise(ok => server.listen(0, '127.0.0.1', () => ok({ server, url: `http://127.0.0.1:${server.address().port}/` })));
}

// ---------- browser ----------

export async function playwright() {
  const tries = ['playwright', join(GEN, 'node_modules/playwright'), '/opt/node-tools/node_modules/playwright'];
  try { tries.push(join(execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim(), 'playwright')); } catch {}
  for (const t of tries) {
    try {
      const mod = t === 'playwright' ? await import(t) : await import(pathToFileURL(createRequire(import.meta.url).resolve(t)));
      if (mod.chromium ?? mod.default?.chromium) return { chromium: mod.chromium ?? mod.default.chromium };
    } catch {}
  }
  throw new Error('Playwright not found. Run `npm install --no-save playwright` in spikes/map/gen, then `npx playwright install chromium`.');
}

// The page runs on a frozen clock. performance.now returns __t, which only the harness moves. requestAnimationFrame
// queues its callbacks, and __pump(n) runs the queue n times, one browser frame each, with 17 ms timestamps.
// __pump(n, true) yields to the event loop through a MessageChannel instead of waiting for browser frames. Headless
// Chromium draws at 60 Hz, so a frame-bound __pump(1) costs 33 ms however little work it holds. Use it only where
// the page needs no browser rendering steps (resize events, observers) between pumped frames.

// READY holds once the city has built. A sliced first build marks na:sliced at start and na:built at its end;
// an older tree builds whole before window.spike exists.

export const READY = () => window.spike && (!performance.getEntriesByName('na:sliced').length || performance.getEntriesByName('na:built').length > 0);

// Math.random draws from two seeded streams. Calls with three.js on the stack draw from u, so three's object ids
// never shift the map's own stream s. three.js itself calls __threeRandom (see routeThree), which draws from u
// without reading the stack. INIT with { clock: true } stamps each frame with __t instead of 17 ms steps, for a
// page whose own code times itself by frame stamps and must keep pace with a clock the caller moves (tour-check).

export const INIT = (o = {}) => {
  let s = 12345, u = 999;
  const next = k => { k = (k + 0x6D2B79F5) | 0; let t = Math.imul(k ^ (k >>> 15), 1 | k); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return [k, ((t ^ (t >>> 14)) >>> 0) / 4294967296]; };
  Math.random = () => { let v; if (new Error().stack.includes('three.module')) [u, v] = next(u); else [s, v] = next(s); return v; };
  window.__threeRandom = () => { let v; [u, v] = next(u); return v; };
  window.__t = 1000;
  performance.now = () => window.__t;
  const real = window.requestAnimationFrame.bind(window), queue = new Map(), ch = new MessageChannel(), yields = [];
  ch.port1.onmessage = () => yields.shift()();
  const tick = f => { yields.push(f); ch.port2.postMessage(0); };
  let id = 0, ft = 0;
  window.requestAnimationFrame = cb => { queue.set(++id, cb); return id; };
  window.cancelAnimationFrame = k => queue.delete(k);
  window.__pump = (n, fast) => new Promise(done => {
    const step = fast ? tick : real;
    const frame = () => {
      const due = [...queue.values()];
      queue.clear();
      ft += 17;
      for (const cb of due) try { cb(o.clock ? window.__t : ft); } catch (e) { console.error(e); }
      if (--n > 0) step(frame); else step(() => done());
    };
    step(frame);
  });
  try { localStorage.setItem('na-map-quality', 'high'); localStorage.setItem('na-map-welcomed', '1'); } catch {}
};

// Routes the CDN three.js requests to the local copy. In three.module.js each Math.random() call becomes
// __threeRandom(), the same stream INIT gives it, since reading the stack on each of its many id draws slows the load.
// HEINLEIN_PLAN names a file the Moon loads in place of moon/plan.json, as in serve.mjs.

export async function routeThree(page) {
  if (process.env.HEINLEIN_PLAN) await page.route('**/beanstalk/moon/plan.json', r => r.fulfill({ path: process.env.HEINLEIN_PLAN, contentType: 'application/json' }));
  const three = join(GEN, 'node_modules/three/'), vendor = join(GEN, '../vendor/three/');
  if (!existsSync(three)) throw new Error('three.js not found. Run `npm install` in spikes/map/gen.');

  // The core comes from vendor/three, the copy the map ships with its local patch. Addons the vendor folder lacks
  // come from npm.

  const from = file => (existsSync(vendor + file) ? vendor : three) + file;
  const core = readFileSync(from('build/three.module.js'), 'utf8').replaceAll('Math.random()', '(self.__threeRandom ?? Math.random)()');
  await page.route(/(?:cdn\.jsdelivr\.net\/npm\/three@[\d.]+|\/vendor\/three)\//, r => {
    const file = r.request().url().replace(/^.*(?:three@[\d.]+|vendor\/three)\//, '');
    r.fulfill(file === 'build/three.module.js' ? { body: core, contentType: 'text/javascript' } : { path: from(file), contentType: 'text/javascript' });
  });
}

// MAP_GL picks the renderer: gpu (the machine's GPU, headless, the default and about 10x faster), headed
// (a visible window on the GPU) or swiftshader (CPU, for a machine without a GPU). On Linux headless Chromium falls
// back to swiftshader without a word unless its backend is named, so gpu names it.

const GL = process.env.MAP_GL ?? 'gpu';
export const LAUNCH = GL === 'swiftshader'
  ? { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }
  : { headless: GL !== 'headed', args: ['--ignore-gpu-blocklist', '--enable-gpu', ...process.platform === 'linux' ? ['--use-gl=angle', '--use-angle=gl-egl'] : []] };

// MAP_PAGES caps the maps open at once in one run, 3 by default and at least 2. A loaded map holds 1.5 GB or more,
// so a check that starts its loads early waits here for a slot. slot() resolves to a function that frees it.

const PAGES = Math.max(2, +(process.env.MAP_PAGES ?? 3)), waiting = [];
let open = 0;
export async function slot() {
  if (open < PAGES) open++; else await new Promise(ok => waiting.push(ok));
  let held = true;
  return () => { if (!held) return; held = false; const next = waiting.shift(); if (next) next(); else open--; };
}

// Opens the map folder on a frozen clock, waits for window.spike and pumps 60 frames. The caller closes browser and
// server, and closing the browser frees its slot. MAP_QUERY adds URL parameters to every page, such as
// MAP_QUERY=worker=0 for a whole run with the land built on the main thread. With timeout (ms), a page that does
// not load in time throws with the page's errors. The page opens at 640x400, so anything it sizes at load (a
// Beanstalk stop's home view) keeps that size after setViewportSize until the page sizes it again.

export async function openMap(query = '', page = 'index.html', { timeout = 0 } = {}) {
  if (process.env.MAP_QUERY) query = `${query || '?'}${query ? '&' : ''}${process.env.MAP_QUERY}`;
  const free = await slot();
  const { chromium } = await playwright();
  const { server, url } = await serve(MAP);
  const browser = await chromium.launch(LAUNCH), close = browser.close.bind(browser);
  browser.close = () => { free(); return close(); };
  const errors = [], warnings = [];
  try {
    const p = await browser.newPage({ viewport: { width: 640, height: 400 }, deviceScaleFactor: 1 });
    p.setDefaultTimeout(timeout);
    p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); else if (m.type() === 'warning') warnings.push(m.text()); });
    p.on('pageerror', e => errors.push(`pageerror: ${e.message}`));
    await routeThree(p);
    await p.addInitScript(INIT);
    await p.goto(`${url}${page === 'index.html' ? '' : page}${query}`);
    await p.waitForFunction(READY, null, { polling: 250 });
    await p.waitForLoadState('networkidle');
    await p.waitForFunction(() => !document.body.classList.contains('busy'), null, { polling: 250 });
    await p.waitForTimeout(2000);
    await p.evaluate(() => window.__pump(60));
    p.setDefaultTimeout(0);
    return { page: p, browser, server, errors, warnings };
  } catch (e) {
    if (timeout && e.name === 'TimeoutError') e = new Error(`page did not load in ${timeout / 1000} s. Errors: ${JSON.stringify([...new Set(errors)])}`);
    await browser.close();
    server.close();
    throw e;
  }
}
