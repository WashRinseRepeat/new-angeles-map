// Bakes the block city the loading screen draws (engine/rise.worker.js) into <map folder>/rise.bin: the largest building
// parts of the finished city and the streets, in quarter metres from the city's corner.
// Usage: node bake-rise.mjs [map folder] [parts]. The default folder is spikes/map and the default count 30000.
//
// Layout, little endian. Uint32: version, parts, street points, street lines. Float32: x0, z0, unit. Then plane by plane
// per part, from the largest wall down: x, z, foot, height (Uint16), width, depth (Uint8, in 3 units), turn (Uint8, 256
// to pi), window color (Uint8, rgb 3-3-2). Then the points' x and z (Uint16), and each line's length with its kind in
// the top two bits (Uint16; 0 main, 1 major, 2 minor).

import { writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LAUNCH, playwright, routeThree, serve } from './harness.mjs';

const MAP = resolve(process.argv[2] ?? join(dirname(fileURLToPath(import.meta.url)), '..')), N = +(process.argv[3] ?? 30000), UNIT = .25;
const { chromium } = await playwright(), { server, url } = await serve(MAP), browser = await chromium.launch(LAUNCH);
try {
  const p = await browser.newPage({ viewport: { width: 640, height: 400 } });
  await routeThree(p);
  await p.goto(url);
  await p.waitForFunction(() => performance.getEntriesByName('na:built').length, null, { polling: 250, timeout: 120000 });
  const { parts, streets, origin } = await p.evaluate(async N => {
    const { SHAPES } = await import(new URL('engine/instances.js', location.href)), shapes = new Set(Object.values(SHAPES)), out = [];
    for (const { src, mesh } of spike.TILES()) {
      if (!shapes.has(src)) continue;
      src.geometry.computeBoundingBox();
      const { min, max } = src.geometry.boundingBox, a = mesh.instanceMatrix.array, win = mesh.geometry.attributes.aWin?.array;
      for (let i = 0; i < mesh.count; i++) {
        const o = i * 16, w = Math.hypot(a[o], a[o + 1], a[o + 2]) * (max.x - min.x), h = Math.hypot(a[o + 4], a[o + 5], a[o + 6]) * (max.y - min.y), d = Math.hypot(a[o + 8], a[o + 9], a[o + 10]) * (max.z - min.z);
        const c = win ? [win[i * 3], win[i * 3 + 1], win[i * 3 + 2]] : [0, 0, 0];
        if (a[o + 5] > 0 && h > 3) out.push([a[o + 12], a[o + 14], a[o + 13] + a[o + 5] * min.y, h, w, d, Math.atan2(-a[o + 2], a[o]), ...c]);
      }
    }
    out.sort((a, b) => b[3] * Math.max(b[4], b[5]) - a[3] * Math.max(a[4], a[5]));
    return { parts: out.slice(0, N), streets: spike.CITY.streets, origin: spike.CITY.origin };
  }, N);

  // Douglas-Peucker: a street keeps the points that stand more than tol metres off the line between their neighbours.

  const thin = (L, tol) => {
    const keep = new Set([0, L.length - 1]), todo = [[0, L.length - 1]];
    while (todo.length) {
      const [a, b] = todo.pop(), [ax, az] = L[a], ex = L[b][0] - ax, ez = L[b][1] - az, len = Math.hypot(ex, ez) || 1;
      let far = tol, at = -1;
      for (let i = a + 1; i < b; i++) { const d = len > 1 ? Math.abs((L[i][0] - ax) * ez - (L[i][1] - az) * ex) / len : Math.hypot(L[i][0] - ax, L[i][1] - az); if (d > far) { far = d; at = i; } }
      if (at > 0) { keep.add(at); todo.push([a, at], [at, b]); }
    }
    return L.filter((_, i) => keep.has(i));
  };
  const lines = ['main', 'major', 'minor'].flatMap((k, kind) => (streets[k] ?? []).map(L => [kind, thin(L, kind === 2 ? 4 : 2)])).filter(([, L]) => L.length > 1);
  const points = lines.flatMap(([, L]) => L), pad = 1500, x0 = origin[0] - pad, z0 = origin[1] - pad - 3000;
  const u16 = f => Buffer.from(new Uint16Array(f).buffer), u8 = f => Buffer.from(new Uint8Array(f).buffer), q = v => Math.max(0, Math.min(65535, Math.round(v / UNIT)));
  const byte = v => Math.max(0, Math.min(255, Math.round(v))), top = Math.max(...parts.map(b => Math.max(b[7], b[8], b[9]))) || 1;
  const tint = b => { const m = Math.max(b[7], b[8], b[9]) || 1, k = v => v / m; return Math.round(k(b[7]) * 7) << 5 | Math.round(k(b[8]) * 7) << 2 | Math.round(k(b[9]) * 3); };
  const body = Buffer.concat([
    Buffer.from(new Uint32Array([1, parts.length, points.length, lines.length]).buffer), Buffer.from(new Float32Array([x0, z0, UNIT]).buffer),
    u16(parts.map(b => q(b[0] - x0))), u16(parts.map(b => q(b[1] - z0))), u16(parts.map(b => q(b[2]))), u16(parts.map(b => q(b[3]))),
    u8(parts.map(b => byte(b[4] / UNIT / 3))), u8(parts.map(b => byte(b[5] / UNIT / 3))), u8(parts.map(b => Math.floor(((b[6] / Math.PI) % 1 + 1) % 1 * 256) & 255)), u8(parts.map(tint)),
    u16(points.map(v => q(v[0] - x0))), u16(points.map(v => q(v[1] - z0))), u16(lines.map(([kind, L]) => kind << 14 | L.length)),
  ]);
  writeFileSync(join(MAP, 'rise.bin'), body);
  const { zstdCompressSync } = await import('node:zlib');
  console.log(`bake-rise: ${parts.length} parts, ${lines.length} streets with ${points.length} points, ${(body.length / 1024).toFixed(0)} KB, ${(zstdCompressSync(body).length / 1024).toFixed(0)} KB compressed, brightest window ${top.toFixed(2)}`);
} finally { await browser.close(); server.close(); }
