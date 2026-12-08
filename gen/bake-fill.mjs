// Bakes the open-ground analysis into fill.bin (engine/fillbake.js), so the map skips about 3.5 s of work on load.
// Usage: node bake-fill.mjs <built map folder>. deploy.sh passes public/map, the export its target. Never bake
// into spikes/map: a file there would outlive the next edit, and the map would load stale ground.
// It loads the map with the bake off, waits for the full build and writes <folder>/fill.bin.

import { writeFileSync, rmSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { playwright, routeThree, serve } from './harness.mjs';

const SRC = resolve(dirname(fileURLToPath(import.meta.url)), '..'), MAP = process.argv[2] && resolve(process.argv[2]);
if (!MAP || MAP === SRC) { console.error('bake-fill: pass a built map folder (public/map or the export), not spikes/map'); process.exit(1); }
const out = join(MAP, 'fill.bin');
rmSync(out, { force: true });
const { chromium } = await playwright();
const { server, url } = await serve(MAP);
const browser = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu'] });
try {
  const p = await browser.newPage({ viewport: { width: 640, height: 400 } });
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  await routeThree(p);
  await p.goto(`${url}?bake=0`);
  await p.waitForFunction(() => performance.getEntriesByName('na:built').length, null, { polling: 250, timeout: 300000 });
  if (errors.length) throw new Error(`page errors: ${errors.join('; ')}`);
  const b64 = await p.evaluate(() => {
    const u = new Uint8Array(window.spike.fillBytes());
    let s = '';
    for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000));
    return btoa(s);
  });
  const buf = Buffer.from(b64, 'base64');
  writeFileSync(out, buf);
  console.log(`bake-fill: wrote ${out} (${(buf.length / 1024).toFixed(0)} KB)`);
} finally {
  await browser.close();
  server.close();
}
