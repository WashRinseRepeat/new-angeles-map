// Shots of Midway Station alone, through settings/new-angeles/beanstalk/probe.html. No city loads, so a run takes
// seconds. Runs wait for each other through a lock, so parallel agents keep one page open at a time.
//
//   node gen/station-shot.mjs OUT view [view ...]
//
// OUT is a path prefix: each view writes OUT-<name>.jpg. A view is a preset (home, above, plan, deck, low, below,
// under, top), focus:<place>, open:<place> (cut open from the camera's side), or az,pol,px,py,pz,dist. Append @t
// to set the station clock in seconds, for traffic. W and H set the viewport (1280 by 800). LIST=1 prints the
// places with their districts and positions. Each shot prints draw calls and triangles, bloom passes included.

import { mkdirSync, rmSync, statSync } from 'node:fs';
import { dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { MAP, serve, playwright, routeThree, LAUNCH } from './harness.mjs';

const [out, ...views] = process.argv.slice(2);
if (!out || (!views.length && !process.env.LIST)) { console.log('usage: node gen/station-shot.mjs OUT view [view ...]'); process.exit(1); }
const W = +(process.env.W ?? 1280), H = +(process.env.H ?? 800);
const PRESET = {
  home: { az: 2, pol: 1.22, py: -140, dist: 3000 },
  above: { az: 2, pol: .75, py: 0, dist: 1700 },
  plan: { az: 2, pol: .02, py: 0, dist: 1900 },
  deck: { az: 2, pol: 1.32, py: 40, dist: 950 },
  low: { az: 3.6, pol: 1.45, py: 30, dist: 760 },
  below: { az: 2, pol: 2.05, py: -300, dist: 1700 },
  under: { az: 2.6, pol: 1.9, py: -420, dist: 900 },
  top: { az: 2, pol: 1.1, py: 600, dist: 1100 },
};

// One page at a time across processes. A lock older than ten minutes belongs to a dead run.

const LOCK = `${tmpdir()}/midway-station-shot.lock`;
for (;;) {
  try { mkdirSync(LOCK); break; } catch {
    try { if (Date.now() - statSync(LOCK).mtimeMs > 6e5) rmSync(LOCK, { recursive: true, force: true }); } catch {}
    await new Promise(r => setTimeout(r, 1500));
  }
}
const unlock = () => rmSync(LOCK, { recursive: true, force: true });
process.on('exit', unlock);

const { chromium } = await playwright(), { server, url } = await serve(MAP);
const browser = await chromium.launch(LAUNCH);
try {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 }), errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(`pageerror: ${e.message}`));
  await routeThree(page);
  await page.goto(`${url}settings/new-angeles/beanstalk/probe.html`);
  await page.waitForFunction(() => window.ready, null, { timeout: 60000 }).catch(() => {});
  if (!await page.evaluate(() => !!window.ready)) throw new Error(`probe did not load: ${errors.join(' | ')}`);
  if (process.env.LIST) for (const p of await page.evaluate(() => window.places)) console.log(`${p.district ?? '-'}\t${p.name}\t${p.at.join(', ')}`);
  mkdirSync(dirname(out), { recursive: true });
  for (const spec of views) {
    const [body, t] = spec.split('@'), v = { t: +(t ?? 0) };
    if (PRESET[body]) Object.assign(v, PRESET[body]);
    else if (/^(focus|open):/.test(body)) v[body.slice(0, body.indexOf(':'))] = body.slice(body.indexOf(':') + 1);
    else Object.assign(v, Object.fromEntries(body.split(',').map(Number).map((x, i) => [['az', 'pol', 'px', 'py', 'pz', 'dist'][i], x])));
    const n = await page.evaluate(v => window.view(v), v);
    await page.evaluate(v => window.view(v), v);
    const file = `${out}-${body.replace(/\W+/g, '-')}${t ? `-t${t}` : ''}.jpg`;
    await page.screenshot({ path: file, type: 'jpeg', quality: 85 });
    console.log(`${file}  calls ${n.calls}  triangles ${n.triangles}`);
  }
  const real = [...new Set(errors)].filter(e => !e.includes('404'));
  if (real.length) console.log('errors:', real.join(' | '));
} finally {
  await browser.close();
  server.close();
  unlock();
}
