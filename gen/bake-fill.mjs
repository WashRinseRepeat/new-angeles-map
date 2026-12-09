// Bakes the open-ground analysis into fill.bin (engine/fillbake.js) and the laid maglev network into net.json
// (engine/netbake.js), so the map skips about 3.5 s and 1.5 s of work on load.
// Usage: node bake-fill.mjs <built map folder>. deploy.sh passes public/map, the export its target. Never bake
// into spikes/map: a file there would outlive the next edit, and the map would load stale ground or track.
// It loads the map with both bakes off, waits for the full build and writes <folder>/fill.bin and net.json. Last it
// writes build.json, a hash of every file in the folder, which keys the browser's city cache (engine/citycache.js).

import { readdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { playwright, routeThree, serve } from './harness.mjs';

const SRC = resolve(dirname(fileURLToPath(import.meta.url)), '..'), MAP = process.argv[2] && resolve(process.argv[2]);
if (!MAP || MAP === SRC) { console.error('bake-fill: pass a built map folder (public/map or the export), not spikes/map'); process.exit(1); }
const out = join(MAP, 'fill.bin'), net = join(MAP, 'net.json'), build = join(MAP, 'build.json');
rmSync(out, { force: true });
rmSync(build, { force: true });
rmSync(net, { force: true });
const { chromium } = await playwright();
const { server, url } = await serve(MAP);
const browser = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu'] });
try {
  const p = await browser.newPage({ viewport: { width: 640, height: 400 } });
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  await routeThree(p);
  await p.goto(`${url}?bake=0&netsnap`);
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
  const snap = await p.evaluate(() => self.__netSnap);
  if (!snap) throw new Error('no network snapshot: the page did not keep one');
  writeFileSync(net, snap);
  console.log(`bake-fill: wrote ${net} (${(snap.length / 1024).toFixed(0)} KB)`);

  // The id covers every file the page may load, in a fixed order, so any change to code or data gives a new one.

  const hash = createHash('sha256'), files = readdirSync(MAP, { recursive: true, withFileTypes: true }).filter(f => f.isFile())
    .map(f => join(f.parentPath ?? f.path, f.name)).filter(f => f !== build).sort();
  for (const f of files) hash.update(f.slice(MAP.length)).update(readFileSync(f));
  const id = hash.digest('hex').slice(0, 16);
  writeFileSync(build, JSON.stringify({ id }));
  console.log(`bake-fill: wrote ${build} (${id}, ${files.length} files)`);
} finally {
  await browser.close();
  server.close();
}
