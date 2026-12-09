// Audio tour check. It plays every episode in the real player on a fake media clock at 4× and samples the camera
// once a second of audio. A sample fails when the camera is under 8 m over the ground. A run of 3 or more samples
// fails when at least 5 of 9 rays through the frame hit something within 30 m, so a wall fills the shot. A single
// sample in a flight is allowed. Prints one line per cue and exits with 1 on any failure.
//
//   node spikes/map/gen/tour-check.mjs
//   node spikes/map/gen/tour-check.mjs --only=e01 --shots=/tmp/tour   one episode, a frame every 4 samples

import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { INIT, LAUNCH, MAP, READY, playwright, routeThree, serve } from './harness.mjs';

const S = 4, LOW = 8, NEAR = 30, WALL_RAYS = 5, WALL_RUN = 3;
const arg = k => process.argv.find(a => a.startsWith(`--${k}=`))?.slice(k.length + 3);
const ONLY = arg('only')?.split(','), SHOTS = arg('shots');

const { chromium } = await playwright();
const { server, url } = await serve(resolve(MAP, '../..'));
const browser = await chromium.launch(LAUNCH);

// The media element reports a clock that runs at S× page time from the last seek, so cues, flights and drift all
// play as they would at S× speed without decoding audio. The page runs on the harness's frozen clock (INIT), with
// frame stamps that follow it, and the check moves it 50 ms a frame, 5 frames per second of audio. A run takes
// the same frames however busy the machine is, and a sample costs 5 pumped frames instead of 250 ms of waiting.

function fakeClock(S) {
  const P = HTMLMediaElement.prototype;
  let t0 = null, off = 0;
  Object.defineProperty(P, 'currentTime', { get() { return t0 == null ? 0 : off + (performance.now() - t0) / 1000 * S; }, set(v) { window.seekClock(v); } });
  window.seekClock = v => { off = v; t0 = performance.now(); };
  Object.defineProperty(P, 'playbackRate', { get() { return S; }, set() {} });
  Object.defineProperty(P, 'readyState', { get() { return 4; } });
  Object.defineProperty(P, 'paused', { get() { return false; } });
  P.play = () => Promise.resolve();
}

async function sample() {
  const THREE = await import('three'), { groundAt } = await import(new URL('engine/relief.js', location.href).href);
  const s = window.spike, C = s.camera.position;

  // Meshes whose arrays live only on the GPU (ground, slabs, decks) cannot take rays. Buildings keep theirs.

  const solid = [];
  s.scene.traverseVisible(o => { const g = o.geometry; if (o.isMesh && g?.attributes?.position?.array && (!g.index || g.index.array)) solid.push(o); });

  // A ray from the camera hits nothing past 30 m (NEAR), so only what reaches within 30 m of the camera can count. Each
  // instance within reach becomes a plain mesh at its place, and a big mesh keeps only the triangles whose box comes
  // within reach. The rays then hit what they would hit in the whole scene, at a fraction of the cost.

  const R = 30, cand = [], mesh = (g, m, mat) => {
    const o = new THREE.Mesh(g, mat);
    o.matrixAutoUpdate = false; o.matrixWorld.copy(m);
    return o;
  };
  for (const o of solid) {
    const g = o.geometry, plain = !Array.isArray(o.material) && !g.morphAttributes?.position, M = o.matrixWorld;
    if (o.isInstancedMesh && plain) {

      // An instance's sphere centre and radius come straight from its matrix. Only an instance within reach
      // becomes a mesh. The world matrix's largest scale widens the reach in instance space.

      g.boundingSphere ?? g.computeBoundingSphere();
      const { center: { x: cx, y: cy, z: cz }, radius: r } = g.boundingSphere, a = o.instanceMatrix.array;
      const local = C.clone().applyMatrix4(M.clone().invert()), lx = local.x, ly = local.y, lz = local.z;
      const reach = R / Math.min(...[0, 1, 2].map(k => Math.hypot(...M.elements.slice(k * 4, k * 4 + 3)))) || Infinity;
      for (let i = 0, n = o.count; i < n; i++) {
        const e = i * 16;
        const x = a[e] * cx + a[e + 4] * cy + a[e + 8] * cz + a[e + 12] - lx, y = a[e + 1] * cx + a[e + 5] * cy + a[e + 9] * cz + a[e + 13] - ly;
        const z = a[e + 2] * cx + a[e + 6] * cy + a[e + 10] * cz + a[e + 14] - lz;
        const sc = Math.sqrt(Math.max(a[e] ** 2 + a[e + 1] ** 2 + a[e + 2] ** 2, a[e + 4] ** 2 + a[e + 5] ** 2 + a[e + 6] ** 2, a[e + 8] ** 2 + a[e + 9] ** 2 + a[e + 10] ** 2));
        const lim = reach + r * sc;
        if (x * x + y * y + z * z <= lim * lim) cand.push(mesh(g, new THREE.Matrix4().fromArray(a, e).premultiply(M), o.material));
      }
    } else if (!o.isInstancedMesh && plain && g.attributes.position.count > 5000 && !g.groups.length) {

      // A big mesh keeps the triangles whose box in its own space comes within reach of the camera there.

      const P = g.attributes.position, A = P.array, st = P.itemSize, off = P.offset ?? 0, str = P.data?.stride ?? st, I = g.index?.array;
      const local = C.clone().applyMatrix4(M.clone().invert()), lx = local.x, ly = local.y, lz = local.z;
      const reach = R / Math.min(...[0, 1, 2].map(k => Math.hypot(...M.elements.slice(k * 4, k * 4 + 3)))) || Infinity, r2 = reach * reach;
      const start = g.drawRange.start, end = Math.min(I ? I.length : P.count, start + g.drawRange.count), keep = [];
      for (let k = start; k + 2 < end; k += 3) {
        const p0 = (I ? I[k] : k) * str + off, p1 = (I ? I[k + 1] : k + 1) * str + off, p2 = (I ? I[k + 2] : k + 2) * str + off;
        const dx = Math.max(Math.min(A[p0], A[p1], A[p2]) - lx, 0, lx - Math.max(A[p0], A[p1], A[p2]));
        if (dx > reach) continue;
        const dy = Math.max(Math.min(A[p0 + 1], A[p1 + 1], A[p2 + 1]) - ly, 0, ly - Math.max(A[p0 + 1], A[p1 + 1], A[p2 + 1]));
        const dz = Math.max(Math.min(A[p0 + 2], A[p1 + 2], A[p2 + 2]) - lz, 0, lz - Math.max(A[p0 + 2], A[p1 + 2], A[p2 + 2]));
        if (dx * dx + dy * dy + dz * dz <= r2) for (const q of [p0, p1, p2]) keep.push(A[q], A[q + 1], A[q + 2]);
      }
      if (keep.length) {
        const sub = new THREE.BufferGeometry();
        sub.setAttribute('position', new THREE.Float32BufferAttribute(keep, 3));
        cand.push(mesh(sub, M, o.material));
      }
    } else cand.push(o);
  }
  const rc = new THREE.Raycaster();
  rc.far = R;
  let near = 0;
  for (const x of [-.6, 0, .6]) for (const y of [-.6, 0, .6]) {
    rc.setFromCamera(new THREE.Vector2(x, y), s.camera);
    if (rc.intersectObjects(cand, false).length) near++;
  }
  const t = document.getElementById('atTime').textContent.split(' / ')[0].split(':').reduce((a, b) => a * 60 + +b, 0);
  return { t, near, low: C.y - groundAt(C.x, C.z), label: document.getElementById('atStop').textContent };
}

async function walk(id) {
  const page = await browser.newPage({ viewport: { width: 640, height: 400 } });
  page.setDefaultTimeout(0);
  await routeThree(page);
  await page.addInitScript(INIT, { clock: true });
  await page.addInitScript(fakeClock, S);
  await page.goto(url + 'spikes/map/');
  await page.waitForFunction(READY, null, { polling: 250 });
  await page.waitForFunction(() => !document.body.classList.contains('busy'), null, { polling: 250 });
  const end = await page.evaluate(async id => {
    const step = async () => { window.__t += 50; await window.__pump(1, true); };
    for (let i = 0; i < 60; i++) await step();
    const A = await import(new URL('engine/audiotour.js', location.href).href);
    await A.startAudioTour(A.EPISODES.find(e => e.id === id), false, false);
    while (!(+document.getElementById('atSeek').max > 0)) await step();
    window.seekClock(0);
    return +document.getElementById('atSeek').max - 1;
  }, id);
  const rows = [];
  for (let k = 0; ; k++) {
    await page.evaluate(async n => { for (let i = 0; i < n; i++) { window.__t += 50; await window.__pump(1, true); } }, 1000 / S / 50);
    const r = await page.evaluate(sample);
    rows.push(r);
    if (SHOTS && k % 4 === 0) await page.screenshot({ path: `${SHOTS}/${id}-${String(r.t).padStart(4, '0')}.jpg`, quality: 60, type: 'jpeg' });
    if (r.t >= end) break;
  }
  await page.close();
  return rows;
}

const { EPISODES } = await (async () => {
  const page = await browser.newPage();
  page.setDefaultTimeout(0);
  await routeThree(page);
  await page.goto(url + 'spikes/map/');
  await page.waitForFunction(READY, null, { polling: 250 });
  const ids = await page.evaluate(async () => (await import(new URL('engine/audiotour.js', location.href).href)).EPISODES.map(e => e.id));
  await page.close();
  return { EPISODES: ids.filter(id => !ONLY || ONLY.some(w => id.includes(w))) };
})();
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

let failed = 0;
for (const [id, rows] of await Promise.all(EPISODES.map(async id => [id, await walk(id)]))) {
  console.log(`== ${id}`);
  const segs = [];
  for (const r of rows) { const s = segs.at(-1); if (s?.label === r.label) s.rows.push(r); else segs.push({ label: r.label, rows: [r] }); }
  for (const s of segs) {
    const low = Math.min(...s.rows.map(r => r.low)), under = s.rows.filter(r => r.low < LOW).map(r => r.t);
    const walls = [];
    let run = [];
    for (const r of [...s.rows, { near: 0 }]) {
      if (r.near >= WALL_RAYS) run.push(r.t);
      else { if (run.length >= WALL_RUN) walls.push(`${run[0]}-${run.at(-1)}`); run = []; }
    }
    const bad = under.length || walls.length;
    failed += bad ? 1 : 0;
    console.log(`${bad ? 'FAIL' : 'PASS'} ${String(s.rows[0].t).padStart(4)}-${String(s.rows.at(-1).t).padEnd(4)} ${(s.label || '-').padEnd(32)} lowest ${low.toFixed(0).padStart(5)} m`
      + (under.length ? `  under ground at ${under.join(',')}` : '') + (walls.length ? `  wall at ${walls.join(' ')}` : ''));
  }
}
await browser.close();
server.close();
process.exit(failed ? 1 : 0);
