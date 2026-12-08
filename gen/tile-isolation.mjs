// Tile isolation test (scale plan, phase C2). It asks whether a tile's buildings come out the same when the city
// builds whole and when only that tile builds, after the city-wide plan.
//
//   node spikes/map/gen/tile-isolation.mjs [--tiles=5] [--side=1600]
//
// It rewrites generator.js in flight, so no tracked file changes. Each build unit (block site, lot piece, infill
// site, edge band cell, yard piece, fill cell, street lamp, centre dash) records the instances it adds. A unit
// belongs to the tile that holds its anchor point.
//
// 1. The first build (near-first, in slices) records each block site's result. Those results are the city-wide plan.
// 2. A second whole build is the baseline. It also shows whether a rebuild matches the first build.
// 3. Each tile rebuilds alone. Sites outside it replay their recorded result and build nothing. Every other unit
//    outside it is skipped.
// 4. Each unit in the tile hashes its instances (mesh, matrix, colour, instanced attributes) and compares them
//    with the baseline. The tile's time is its rebuild less a rebuild with no units at all.
//
// Pass: at least 99 % of the tile's instances identical, and at most 150 ms per 800 m tile.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { INIT, LAUNCH, MAP, READY, playwright, routeThree, serve } from './harness.mjs';

const opt = Object.fromEntries(process.argv.slice(2).filter(a => a.startsWith('--')).map(a => a.slice(2).split('=')));
const NT = +(opt.tiles ?? 5), SIDE = +(opt.side ?? 1600);
const rewrite = (src, pairs) => { for (const [a, b] of pairs) { if (src.split(a).length !== 2) throw new Error('not once: ' + a.slice(0, 60)); src = src.replace(a, b); } return src; };

// __U.begin(kind, x, z) closes the open unit and opens the next. It returns true when the unit is skipped.
// __U.site(s, x, z, place) builds a block site, or replays its recorded result outside the tile.

const GEN = src => rewrite(src, [
  ['      if (!place(s, z.minSide ?? SC.siteMin)) s.lost = true;',
   '      if (!__U.site(s, b.cx, b.cz, () => place(s, z.minSide ?? SC.siteMin))) s.lost = true;'],
  ["    for (const p of lotPieces(f, STYLES[styleAt(f.cx, f.cz, blend).id])) {\n",
   "    for (const p of lotPieces(f, STYLES[styleAt(f.cx, f.cz, blend).id])) {\n      if (__U.begin('lot', p.cx, p.cz)) continue;\n"],
  ['  for (const f of INFILL) {\n    if (inSite(f.cx, f.cz, 2)) continue;\n',
   "  for (const f of INFILL) {\n    if (inSite(f.cx, f.cz, 2)) continue;\n    if (__U.begin('infill', f.cx, f.cz)) continue;\n"],
  ['  for (const c of BAND) {\n', "  for (const c of BAND) {\n    if (__U.begin('band', c.x, c.z)) continue;\n"],
  ['      S.FRAME = g;\n      const n0 = SHAPES.box.count;\n      yk(', "      if (__U.begin('yard', g.cx, g.cz)) continue;\n      S.FRAME = g;\n      const n0 = SHAPES.box.count;\n      yk("],
  ['    const r = rng(hash(Math.round(c.x * 10), Math.round(c.z * 10) + 7));\n    const Q = quarterAt',
   "    if (__U.begin('fill', c.x, c.z)) continue;\n    const r = rng(hash(Math.round(c.x * 10), Math.round(c.z * 10) + 7));\n    const Q = quarterAt"],
  ['    const p = st.path[k], sd = st.side[k], sc = streetAt(p.x, p.z);\n',
   "    if (__U.begin('lamp', st.path[k].x, st.path[k].z)) continue;\n    const p = st.path[k], sd = st.side[k], sc = streetAt(p.x, p.z);\n"],
  ['    const a = st.path[k], b = st.path[k + 1];\n    put(glows,',
   "    if (__U.begin('dash', st.path[k].x, st.path[k].z)) continue;\n    const a = st.path[k], b = st.path[k + 1];\n    put(glows,"],
  ['    const p = st.path[k], sd = st.side[k], o = n % 2',
   "    if (__U.begin('lamp', st.path[k].x, st.path[k].z)) continue;\n    const p = st.path[k], sd = st.side[k], o = n % 2"],
  ['  yield* lights(blend, far);\n  yield* settling(true);', '  __U.begin(null);\n  yield* lights(blend, far);\n  __U.begin(null);\n  yield* settling(true);'],
  ['export function* building(blend, near = null) {\n', 'export function* building(blend, near = null) {\n  globalThis.__INSTANCED = INSTANCED;\n'],
]);

// The page side. Units key on kind, anchor to the centimetre and an ordinal, so both builds name them alike.

const UNITS = () => {
  const U = globalThis.__U = { tile: null, plan: new Map(), units: [], open: null, seen: new Map() };
  const counts = () => globalThis.__INSTANCED.map(m => m.count);
  const key = (kind, x, z) => { const k = `${kind},${x.toFixed(2)},${z.toFixed(2)}`, n = U.seen.get(k) ?? 0; U.seen.set(k, n + 1); return `${k},${n}`; };
  const inside = (x, z) => !U.tile || (x >= U.tile[0] && x < U.tile[0] + U.tile[2] && z >= U.tile[1] && z < U.tile[1] + U.tile[2]);
  const close = () => { if (U.open) { U.open.n1 = counts(); U.units.push(U.open); U.open = null; } };
  U.reset = tile => { U.tile = tile; U.units = []; U.open = null; U.seen = new Map(); };
  U.begin = (kind, x, z) => {
    close();
    if (kind === null || !inside(x, z)) return kind !== null;
    U.open = { key: key(kind, x, z), kind, x, z, n0: counts() };
    return false;
  };
  U.site = (s, x, z, place) => {
    if (U.tile && !inside(x, z)) {
      close();
      const rec = U.plan.get(`${x.toFixed(2)},${z.toFixed(2)},${s.zone}`);
      if (rec) { if (rec.tunnel) s.tunnel = rec.tunnel; if (rec.trim) s.trim = rec.trim; }
      return rec?.ok ?? false;
    }
    U.begin('site', x, z);
    const ok = place(s);
    U.begin(null);
    if (!U.tile) U.plan.set(`${x.toFixed(2)},${z.toFixed(2)},${s.zone}`, { ok: !!ok, tunnel: s.tunnel, trim: s.trim });
    return ok;
  };

  // Each unit hashes its instances per mesh: FNV-1a over the raw float bits of every instanced buffer.

  U.hash = () => {
    window.spike.untile();
    const M = globalThis.__INSTANCED, out = new Map();
    for (const u of U.units) {
      let h = 0x811c9dc5, n = 0;
      const part = {};
      M.forEach((m, j) => {
        if (u.n1[j] <= u.n0[j]) return;
        const bufs = [['matrix', m.instanceMatrix], ['colour', m.instanceColor], ...Object.entries(m.geometry.attributes).filter(([, a]) => a.isInstancedBufferAttribute)].filter(([, a]) => a);
        for (let i = u.n0[j]; i < u.n1[j]; i++, n++) {
          h = Math.imul(h ^ j, 16777619);
          for (const [name, at] of bufs) {
            const k = at.itemSize, w = new Uint32Array(at.array.buffer, at.array.byteOffset, at.array.length);
            let q = part[`${j}.${name}`] ?? 0x811c9dc5;
            for (let c = 0; c < k; c++) { h = Math.imul(h ^ w[i * k + c], 16777619); q = Math.imul(q ^ w[i * k + c], 16777619); }
            part[`${j}.${name}`] = q;
          }
        }
      });
      out.set(u.key, { h: h >>> 0, n, kind: u.kind, part, x: u.x, z: u.z });
    }
    return out;
  };
};

const { chromium } = await playwright();
const { server, url } = await serve(MAP);
const browser = await chromium.launch(LAUNCH);
const p = await browser.newPage({ viewport: { width: 640, height: 400 }, deviceScaleFactor: 1 });
p.setDefaultTimeout(0);
p.on('pageerror', e => console.log('pageerror', e.message));
await routeThree(p);
await p.route(/\/engine\/generator\.js/, r => r.fulfill({ body: GEN(readFileSync(join(MAP, 'engine', 'generator.js'), 'utf8')), contentType: 'text/javascript' }));
await p.addInitScript(INIT);
await p.addInitScript(UNITS);
await p.goto(url);
await p.waitForFunction(READY, null, { polling: 500 });

// Tiles: the SIDE square under the middle of each of the NT largest districts.

const out = await p.evaluate(({ NT, SIDE }) => {
  const U = globalThis.__U, blend = +document.getElementById('blend').value;
  const gen = () => { const t = Date.now(); window.spike.generate(blend); return Date.now() - t; };
  const first = U.hash(), plan1 = new Map(U.plan);
  U.reset(null); gen();
  const planDrift = [...U.plan].filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(plan1.get(k))).map(([k, v]) => `${k} ${JSON.stringify(plan1.get(k))} -> ${JSON.stringify(v)}`);
  const base = U.hash();
  let drift = 0, total = 0;
  const driftKinds = {};
  for (const [k, v] of base) { total += v.n; if (first.get(k)?.h !== v.h) { drift += v.n; (driftKinds[v.kind] ??= []).push(`${k} n ${first.get(k)?.n}->${v.n}`); } }
  const area = P => Math.abs(P.reduce((s, [x, z], i) => { const [x1, z1] = P[(i + 1) % P.length]; return s + x * z1 - x1 * z; }, 0)) / 2;
  const mid = P => [P.reduce((s, q) => s + q[0], 0) / P.length, P.reduce((s, q) => s + q[1], 0) / P.length];
  const ds = [...window.spike.CITY.districts].sort((a, b) => area(b.poly) - area(a.poly)).slice(0, NT);
  U.reset([1e9, 1e9, 1]);
  const idle = Math.min(gen(), gen(), gen()), tiles = [];
  for (const d of ds) {
    const [cx, cz] = mid(d.poly), tile = [Math.floor(cx / SIDE) * SIDE, Math.floor(cz / SIDE) * SIDE, SIDE];
    U.reset(tile);
    const ms = Math.max(0, gen() - idle), iso = U.hash();
    let same = 0, n = 0;
    const bad = {}, missing = [], why = {};
    for (const [k, v] of iso) {
      n += v.n;
      const b = base.get(k);
      if (!b) { missing.push(k); continue; }
      if (b.h === v.h && b.n === v.n) same += v.n;
      else {
        (bad[v.kind] ??= []).push(`${k} n ${b.n}->${v.n}`);
        for (const q of new Set([...Object.keys(b.part), ...Object.keys(v.part)])) if (b.part[q] !== v.part[q]) why[q] = (why[q] ?? 0) + 1;
      }
    }
    const expected = [...base.entries()].filter(([, v]) => v.x >= tile[0] && v.x < tile[0] + SIDE && v.z >= tile[1] && v.z < tile[1] + SIDE);
    const lost = expected.map(([k]) => k).filter(k => !iso.has(k));
    tiles.push({ lost, district: d.name ?? d.id, tile, units: iso.size, baseUnits: expected.length, instances: n, identical: n ? same / n : 1,
      ms, msPer800: ms * (800 / SIDE) ** 2, bad: Object.fromEntries(Object.entries(bad).map(([k, v]) => [k, { count: v.length, eg: v.slice(0, 3) }])), missing: missing.slice(0, 5), why: Object.entries(why).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([q, c]) => { const [j, name] = q.split('.'); const m = globalThis.__INSTANCED[j]; return `${m.name || m.geometry.type + '/' + m.material.type}#${j} ${name} ${c}`; }) });
  }
  return { planDrift, rebuildDrift: { instances: total, differ: drift, kinds: Object.fromEntries(Object.entries(driftKinds).map(([k, v]) => [k, { count: v.length, eg: v.slice(0, 4) }])) }, idle, tiles };
}, { NT, SIDE });

console.log(`rebuild vs first build: ${out.rebuildDrift.differ} of ${out.rebuildDrift.instances} instances differ. A rebuild with no units takes ${out.idle} ms.`);
for (const d of out.planDrift) console.log(`  plan: ${d}`);
for (const [k, v] of Object.entries(out.rebuildDrift.kinds)) console.log(`  ${k}: ${v.count} units differ, e.g. ${v.eg.join(' | ')}`);
let pass = true;
for (const t of out.tiles) {
  const ok = t.identical >= .99 && t.msPer800 <= 150;
  pass &&= ok;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${t.district} tile [${t.tile}] units ${t.units}/${t.baseUnits} instances ${t.instances} identical ${(t.identical * 100).toFixed(2)} % · ${t.ms} ms, ${t.msPer800.toFixed(0)} ms per 800 m`);
  for (const [k, v] of Object.entries(t.bad)) console.log(`  ${k}: ${v.count} units differ, e.g. ${v.eg.join(' | ')}`);
  if (t.why.length) console.log(`  buffers that differ (mesh, buffer, units): ${t.why.join(' | ')}`);
  if (t.lost.length) console.log(`  built whole but not alone: ${t.lost.join(' | ')}`);
  if (t.missing.length) console.log(`  not in baseline: ${t.missing.join(' | ')}`);
}
await browser.close(); server.close();
process.exit(pass ? 0 : 1);
