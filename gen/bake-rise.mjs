// Bakes what the loading screen draws (engine/rise.worker.js) from the finished map into two files of <map folder>.
// rise.bin has the largest building parts and the streets, in quarter metres from the city's corner. rise-layers.json has
// the land and the coast, the building plots and the maglev (see layers() below).
// Usage: node bake-rise.mjs [map folder] [parts]. The default folder is spikes/map and the default count 30000.
//
// Layout, little endian. Uint32: version, parts, street points, street lines. Float32: x0, z0, unit. Then plane by plane
// per part, from the largest wall down: x, z, foot, height (Uint16), width, depth (Uint8, in 3 units), turn (Uint8, 256
// to pi), window color (Uint8, its place in the palette). Then the points' x and z (Uint16), and each line's length with
// its kind in the top two bits (Uint16; 0 main, 1 major, 2 minor). The palette comes last: 256 colors (Uint8 r, g, b) as the
// finished map shows them.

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
  const { parts, streets, origin, light, raw } = await p.evaluate(async N => {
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

    // The land every 100 m: its height, how far the city is, and the real elevation, which is below 0 in the sea.

    const load = f => import(new URL(f, location.href)), [G, L, R, { ROUTES, STATIONS, routeU }, { VIEW }, { U, renderer }, M] = await Promise.all(['settings/new-angeles/ground.js', 'settings/new-angeles/landmarks/land.js', 'engine/relief.js', 'engine/transport.js', 'engine/rise.js', 'engine/render.js', 'settings/new-angeles/map.js'].map(load)), [x0, z0] = spike.CITY.root;
    const land = L.landField(await G.heightmap(), spike.CITY, { on: R.RELIEF, reliefAt: R.reliefAt, channel: R.channel }), S = 100;
    const grid = (x, z, w, n, f) => Array.from({ length: w * n }, (_, i) => f(x + i % w * S, z + Math.floor(i / w) * S));
    const box = { x: -5016, z: -3248, w: 86, n: 128 }, sea = { x: -9116, z: -5148, w: 130, n: 184 }, polys = l => l.map(q => q.poly ?? q);
    const point = p => [p.x, p.y, p.z].map(Math.round);
    return {
      parts: out.slice(0, N), streets: spike.CITY.streets, origin: spike.CITY.origin, light: U.uWin.value * renderer.toneMappingExposure,
      raw: {
        view: VIEW, root: [x0, z0, R.groundAt(x0, z0)], said: [(M.ROOT[0] - M.MAP.cx) * M.MAP.scale, (M.ROOT[1] - M.MAP.cy) * M.MAP.scale, M.FOOT], lots: polys(spike.CITY.lots), blocks: polys(spike.CITY.blocks),
        land: { S, ...box, h: grid(box.x, box.z, box.w, box.n, land.height), c: grid(box.x, box.z, box.w, box.n, (x, z) => land.real(x, z) < 0 ? -1 : land.cityDist(x, z, 2000)) },
        sea: { S, ...sea, e: grid(sea.x, sea.z, sea.w, sea.n, land.real) },
        lines: ROUTES.map(r => { const n = Math.round(r.len / 22), l = Array.from({ length: n + !r.closed }, (_, i) => r.curve.getPointAt(i / n)).map(p => [p.x, p.y, p.z]); return r.closed ? [...l, l[0]] : l; }),
        stations: STATIONS.map(s => point(s.route.curve.getPointAt(routeU(s.route, s.u)))),
      },
    };
  }, N);

  const lines = ['main', 'major', 'minor'].flatMap((k, kind) => (streets[k] ?? []).map(L => [kind, simple(L, kind === 2 ? 4 : 2)])).filter(([, L]) => L.length > 1);
  const points = lines.flatMap(([, L]) => L), pad = 1500, x0 = origin[0] - pad, z0 = origin[1] - pad - 3000;
  const u16 = f => Buffer.from(new Uint16Array(f).buffer), u8 = f => Buffer.from(new Uint8Array(f).buffer), q = v => Math.max(0, Math.min(65535, Math.round(v / UNIT)));
  const byte = v => Math.max(0, Math.min(255, Math.round(v)));

  // A window's color goes through the map's own tone curve (ACES as three.js has it) at the light an average window gives.
  // The palette holds the most frequent colors, and every part takes the nearest.

  const shown = win => {
    const mul = (m, v) => m.map(r => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]);
    const a = mul([[.59719, .35458, .04823], [.076, .90834, .01566], [.0284, .13383, .83777]], win.map(v => v * light * .525 / .6)).map(v => (v * (v + .0245786) - .000090537) / (v * (.983729 * v + .432951) + .238081));
    return mul([[1.60475, -.53108, -.07367], [-.10208, 1.10813, -.00605], [-.00327, -.07276, 1.07602]], a).map(v => { v = Math.max(0, Math.min(1, v)); return Math.round(85 * (v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055)) * 3; });
  };
  const colors = parts.map(b => shown(b.slice(7)).join()), count = new Map(); for (const c of colors) count.set(c, (count.get(c) ?? 0) + 1);
  const palette = [...count].sort((a, b) => b[1] - a[1]).slice(0, 256).map(([c]) => c.split(',').map(Number)), place = new Map();
  for (const c of count.keys()) { const v = c.split(','); let best = 0, d = 1e9; palette.forEach((q, i) => { const e = Math.hypot(q[0] - v[0], q[1] - v[1], q[2] - v[2]); if (e < d) { d = e; best = i; } }); place.set(c, best); }
  const body = Buffer.concat([
    Buffer.from(new Uint32Array([2, parts.length, points.length, lines.length]).buffer), Buffer.from(new Float32Array([x0, z0, UNIT]).buffer),
    u16(parts.map(b => q(b[0] - x0))), u16(parts.map(b => q(b[1] - z0))), u16(parts.map(b => q(b[2]))), u16(parts.map(b => q(b[3]))),
    u8(parts.map(b => byte(b[4] / UNIT / 3))), u8(parts.map(b => byte(b[5] / UNIT / 3))), u8(parts.map(b => Math.floor(((b[6] / Math.PI) % 1 + 1) % 1 * 256) & 255)), u8(colors.map(c => place.get(c))),
    u16(points.map(v => q(v[0] - x0))), u16(points.map(v => q(v[1] - z0))), u16(lines.map(([kind, L]) => kind << 14 | L.length)), u8(Array.from({ length: 768 }, (_, i) => palette[Math.floor(i / 3)]?.[i % 3] ?? 0)),
  ]);
  writeFileSync(join(MAP, 'rise.bin'), body);
  const text = JSON.stringify(layers(raw)), off = raw.root.map((v, i) => raw.said[i] - v);
  if (off.some(v => Math.abs(v) > .5)) console.warn(`⚠️  bake-rise: the Beanstalk's foot stands at ${raw.root.map(v => v.toFixed(1))} in the city. ROOT and FOOT in settings/new-angeles/map.js are off by ${off.map(v => v.toFixed(1))} m.`);
  writeFileSync(join(MAP, 'rise-layers.json'), text);
  const { zstdCompressSync } = await import('node:zlib');
  console.log(`bake-rise: ${parts.length} parts, ${lines.length} streets with ${points.length} points, ${(body.length / 1024).toFixed(0)} KB, ${(zstdCompressSync(body).length / 1024).toFixed(0)} KB compressed, ${count.size} window colors; layers ${(text.length / 1024).toFixed(0)} KB, ${(zstdCompressSync(text).length / 1024).toFixed(0)} KB compressed`);
} finally { await browser.close(); server.close(); }

// layers turns the raw data into what the layers read.
//   land: heights (Uint16, metres) and the distance to the city (Uint8, 8 m a step, 255 in the sea) every S metres, and
//     sea, the distance to the coast (Uint8, 8 m a step, over 128 in the water). x and z are the first point.
//   plots: c is the middle of each (Uint16, quarter metres from x and z), o its four corners from there (Int8, metres).
//   maglev: each line as x, y, z, x, y, z, … and the stations as [x, y, z].

function layers({ view, root, lots, blocks, land, sea, lines, stations }) {
  const pack = a => Buffer.from(a.buffer).toString('base64'), { h, c, ...at } = land;
  return {
    land: { ...at, h: pack(Uint16Array.from(h, v => Math.max(0, Math.round(v)))), c: pack(Uint8Array.from(c, v => v < 0 ? 255 : Math.min(250, Math.round(v / 8)))), sea: coast(sea) },
    plots: plots(lots, blocks, view, root),
    maglev: { lines: lines.map(l => { const half = l.length >> 1; return [...simple(l.slice(0, half + 1), 3).slice(0, -1), ...simple(l.slice(half), 3)].flat().map(Math.round); }), stations },
  };
}

// The coast on a 25 m grid. Water patches under 0.4 sqkm do not count. The distance to the edge is exact (Felzenszwalb and
// Huttenlocher), then softened a little, and one value in 16 stays.

function coast({ S, x, z, w, e }) {
  const F = 25, X0 = -9000, Z0 = -5000, W = 504, H = 720, wet = new Uint8Array(W * H), clip = i => Math.max(-12, Math.min(12, e[i]));
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const u = (X0 + i * F - x) / S, v = (Z0 + j * F - z) / S, a = Math.floor(u), b = Math.floor(v), p = u - a, q = v - b, k = b * w + a;
    wet[j * W + i] = (clip(k) * (1 - p) + clip(k + 1) * p) * (1 - q) + (clip(k + w) * (1 - p) + clip(k + w + 1) * p) * q < 0;
  }
  const seen = new Uint8Array(W * H);
  for (let s = 0; s < W * H; s++) if (wet[s] && !seen[s]) {
    const patch = [s]; seen[s] = 1;
    for (let k = 0; k < patch.length; k++) { const i = patch[k] % W, j = Math.floor(patch[k] / W); for (const [a, b] of [[i - 1, j], [i + 1, j], [i, j - 1], [i, j + 1]]) { const t = b * W + a; if (a >= 0 && a < W && b >= 0 && b < H && wet[t] && !seen[t]) { seen[t] = 1; patch.push(t); } } }
    if (patch.length * F * F <= 4e5) for (const k of patch) wet[k] = 0;
  }
  const line = f => {
    const n = f.length, v = [0], edge = [-Infinity, Infinity], out = new Float64Array(n);
    for (let q = 1, k = 0; q < n; q++) {
      let s; while ((s = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k])) <= edge[k]) k--;
      v[++k] = q; edge[k] = s; edge[k + 1] = Infinity;
    }
    for (let q = 0, k = 0; q < n; q++) { while (edge[k + 1] < q) k++; out[q] = (q - v[k]) ** 2 + f[v[k]]; }
    return out;
  };
  const both = (a, f) => {
    for (let i = 0; i < W; i++) { const l = f(Float64Array.from({ length: H }, (_, j) => a[j * W + i])); for (let j = 0; j < H; j++) a[j * W + i] = l[j]; }
    for (let j = 0; j < H; j++) a.set(f(a.slice(j * W, (j + 1) * W)), j * W);
    return a;
  };
  const far = inside => both(Float64Array.from(wet, v => !!v === inside ? 1e9 : 0), line), toDry = far(true), toWet = far(false);
  const R = 6, bell = Array.from({ length: 2 * R + 1 }, (_, i) => Math.exp(-((i - R) ** 2) / (2 * 1.6 ** 2))), sum = bell.reduce((a, b) => a + b), mirror = (i, n) => i < 0 ? -1 - i : i >= n ? 2 * n - 1 - i : i;
  const d = both(Float64Array.from(toDry, (v, i) => (Math.sqrt(v) - Math.sqrt(toWet[i])) * F), f => f.map((_, i) => bell.reduce((a, b, k) => a + b * f[mirror(i + k - R, f.length)], 0) / sum));
  const out = new Uint8Array(W / 4 * H / 4); for (let j = 0; j < H / 4; j++) for (let i = 0; i < W / 4; i++) out[j * W / 4 + i] = Math.max(0, Math.min(255, Math.round(d[(j * 4 + 2) * W + i * 4 + 2] / 8 + 128)));
  return { x: X0 + 2 * F, z: Z0 + 2 * F, S: 4 * F, w: W / 4, n: H / 4, d: Buffer.from(out).toString('base64') };
}

// The lots within NEAR metres of the opening view and the whole blocks behind them up to FAR, each brought down to four
// corners. Those round the Beanstalk are all in, because the camera starts there. A shape that four corners do not fit stays
// out. The far ones come first.

function plots(lots, blocks, { eye, target, fov }, root) {
  const NEAR = 2700, FAR = 6000, X0 = -8000, Z0 = -5000, norm = v => { const l = Math.hypot(...v); return v.map(q => q / l); }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const z = norm(eye.map((q, i) => q - target[i])), x = norm([z[2], 0, -z[0]]), y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]], f = 1 / Math.tan(fov * Math.PI / 360);
  const area = p => p.reduce((s, q, i) => s + p.at(i - 1)[0] * q[1] - q[0] * p.at(i - 1)[1], 0) / 2, out = [];
  for (const [list, from, to, least] of [[lots, -Infinity, NEAR, 60], [blocks, NEAR, FAR, 500]]) for (const shape of list) {
    const mid = [0, 1].map(k => shape.reduce((s, q) => s + q[k], 0) / shape.length), q = [mid[0] - eye[0], -eye[1], mid[1] - eye[2]], d = -dot(q, z), u = dot(q, x) * f / d, v = dot(q, y) * f / d;
    const seen = d > 50 && Math.abs(u) < 16 / 9 * 1.25 && v < 1 && v > -1.195, near = Math.hypot(mid[0] - root[0], mid[1] - root[1]) < NEAR;
    if (d < from || d >= to || !seen && !near) continue;
    let p = shape.map(q => [q[0], q[1]]);
    const cut = i => Math.abs(area([p.at(i - 1), p[i], p[(i + 1) % p.length]]));
    while (p.length > 4) { let k = 0; for (let i = 1; i < p.length; i++) if (cut(i) < cut(k)) k = i; p.splice(k, 1); }
    if (area(p) <= 0) p.reverse();
    if (p.length !== 4 || !p.every((_, i) => area([p.at(i - 1), p[i], p[(i + 1) % 4]]) > 2) || Math.abs(area(p)) < least || Math.abs(Math.abs(area(p)) / Math.max(1, Math.abs(area(shape))) - 1) > .3) continue;
    const c = [0, 1].map(k => p.reduce((s, q) => s + q[k], 0) / 4), o = p.flatMap(q => [Math.round(q[0] - c[0]), Math.round(q[1] - c[1])]);
    if (o.every(v => Math.abs(v) <= 127)) out.push([d, c, o]);
  }
  out.sort((a, b) => b[0] - a[0]);
  return { x: X0, z: Z0, c: Buffer.from(Uint16Array.from(out.flatMap(q => [(q[1][0] - X0) * 4, (q[1][1] - Z0) * 4]), Math.round).buffer).toString('base64'), o: Buffer.from(Int8Array.from(out.flatMap(q => q[2])).buffer).toString('base64') };
}

// Douglas-Peucker: a line keeps the points that stand more than tol metres off the straight line between their neighbors.

function simple(l, tol) {
  if (l.length < 3) return l;
  const a = l[0], b = l.at(-1), len = Math.hypot(...a.map((v, i) => b[i] - v)) || 1e-9; let far = tol, at = 0;
  for (let i = 1; i < l.length - 1; i++) { const t = Math.max(0, Math.min(1, a.reduce((s, v, k) => s + (l[i][k] - v) * (b[k] - v), 0) / len / len)), d = Math.hypot(...a.map((v, k) => l[i][k] - v - (b[k] - v) * t)); if (d > far) { far = d; at = i; } }
  return at ? [...simple(l.slice(0, at + 1), tol).slice(0, -1), ...simple(l.slice(at), tol)] : [a, b];
}
