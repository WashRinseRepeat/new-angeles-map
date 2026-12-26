// The Challenger Planetoid itself: the rock every district stands on. Its shape is INVENTED (rock.gen.js). A worker
// builds it as a height cube, one radius per direction, and serves mesh chunks from it. This file draws the chunks
// by distance, scatters the boulders, bakes the districts' floodlight and answers the questions the Castle asks.
//
//   rock({ stamps, quality }) -> {
//     group                    the meshes, in castle space
//     ready                    resolves once the first meshes stand
//     radius(dir)              surface radius along a unit Vector3 from the center
//     surface(θ, φ, span)      { p, n }: surface point and outward normal. θ from the Nearside pole (-y), φ round it,
//                              span the width in meters the normal averages over (default one cell)
//     raycast(o, d, max)       distance from o along unit d to the rock, or null
//     update(cam)              picks the chunks and boulder tiles for this camera; call every frame
//     bake({ lamps })          paints lamps [{ p, color: [r, g, b], power, range }] onto the rock. A lamp of power 1
//                              lights facing rock at its foot about as bright as the sun, and ends at its range
//     cut(boxes)               removes the rock inside up to four Box3 (castle space) and shows their section walls;
//                              [] closes them. A box with walls: false gets no section walls.
//     section()                the section walls' material, for rock faces a district draws itself
//     stats                    build times and counts
//     lod                      { budget, split, hold }: the chunk budget and the facet sizes in pixels that split
//     cost()                   the rock's draw calls and triangles in the last frame
//     busy()                   true while chunks are still on their way from the worker
//     warm(renderer, { scene, camera })  compiles the rock's programs before the first frame (see warm below)
//     dispose()                stops the worker and frees the meshes
//   }
//
// Stamps (PLAN §4.3) only lower the ground, except flat, which also fills hollows up to its plane. Sizes are meters
// on the plane across the stamp's axis; x runs east and y along the meridian away from the Nearside pole. Extras
// beyond the plan: level (the plane's distance from the center, instead of depth), edge on every kind, and
// straight: true on a trench for a floor along the chord.

import * as THREE from 'three';
import { SUN } from '../space.js';
import { cube, toDir } from './rock.cube.js';
import { chunkVertex, chunkFragment, boulderVertex, boulderFragment, sectionVertex, sectionFragment } from './rock.glsl.js';

const D = Math.PI / 180, A = new THREE.Vector3(2400, 2700, 2100), CQ = 128, RREF = 2400;
const PX = 1000, SHADOW_LAYER = 31;

// The rock's look. The tuning panel's Castle tab changes it, and a rock built later starts from it.
//   rough    GGX roughness of the sun's highlight. Rock sits near the matte end.
//   grazing  cap on the Fresnel boost at a low angle.
//   bump     scales the detail map's and the craters' slopes.
//   loss     widens the highlight by the slope variance of detail that faded with distance (Toksvig).
//   lunar    the Lunar-Lambert share L: 0 shades every bump (Lambert), 1 is the Moon's flat regolith.
//   range    keeps the 211 m and 26 m detail and the 41 m craters out to about 11 km.
//   cavity   contrast of lit ridges against dark creases. grain scales the detail map's albedo grain.
//   warm     tan on raised ground and blue in creases, as in painted asteroids. fill scales the light in shadow.
//   shadow   strength of the shadows the bumps and small craters cast on each other (bumpShadow in rock.glsl.js),
//            about 1 ms at 1280x800. setShadow turns them off and on (beanstalk.js: off at low quality, and an
//            extra that auto quality sheds first). depth deepens the bumps for those shadows alone.

export const LOOK = {
  albedo: .02, spec: .02, rough: .9, grazing: 1, crest: .07, rim: .15, outline: .12, bump: 2.7,
  loss: 2, lunar: .2, range: 1, cavity: 2.45, grain: 1.5, warm: .8, fill: 7, shadow: 1, depth: 5,
};

export function rock({ stamps = [], quality = 'high' } = {}) {
  const group = new THREE.Group(), ground = new THREE.Group(), stones = new THREE.Group(), walls = new THREE.Group(), casters = new THREE.Group();
  group.name = 'rock';
  group.add(ground, stones, walls, casters);
  const n = quality === 'high' ? 1024 : 512, stats = { n };
  let C = cube(n), H = null, rmax = 3000, live = false, worker = null, index = null, mat = null, cutMat = null, frame = 0, next = 1;
  const waiting = new Map(), uniforms = {}, boulderMats = [], tiles = [];
  let shadowOn = quality !== 'low';

  // Level of detail: at most budget chunks in view. A chunk splits when its facets grow past split pixels on a
  // screen PX high, and stays split down to hold.

  const lod = { budget: 16, split: 2.6, hold: 2.1 };

  // ---------- queries ----------

  const ellipsoid = d => 1 / Math.sqrt((d.x / A.x) ** 2 + (d.y / A.y) ** 2 + (d.z / A.z) ** 2);
  const radius = d => H ? C.sample(H, d.x, d.y, d.z) : ellipsoid(d);
  const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _e = new THREE.Vector3(), _q = new THREE.Vector3();
  const at = (d, out) => out.copy(d).normalize().multiplyScalar(radius(out));

  function surface(θ, φ, span = 0) {
    const d = new THREE.Vector3(Math.sin(θ * D) * Math.cos(φ * D), -Math.cos(θ * D), Math.sin(θ * D) * Math.sin(φ * D));
    const p = d.clone().multiplyScalar(radius(d)), ε = Math.max(span / 2, RREF * Math.PI / 2 / n) / p.length();
    _a.set(0, 1, 0).cross(d);
    if (_a.lengthSq() < 1e-6) _a.set(1, 0, 0);
    _a.normalize();
    _b.crossVectors(d, _a);
    at(_c.copy(d).addScaledVector(_a, ε), _c).sub(at(_e.copy(d).addScaledVector(_a, -ε), _e));
    at(_q.copy(d).addScaledVector(_b, ε), _q).sub(at(_e.copy(d).addScaledVector(_b, -ε), _e));
    const nrm = new THREE.Vector3().crossVectors(_c, _q).normalize();
    if (nrm.dot(d) < 0) nrm.negate();
    return { p, n: nrm };
  }

  // Marches the ray in steps that shrink near the ground, then halves the last step to the surface.

  const over = q => q.length() - radius(_e.copy(q).normalize());
  function raycast(o, d, max = 2e4) {
    let s = 0;
    const b = o.dot(d), c = o.lengthSq() - rmax * rmax;
    if (c > 0) { const disc = b * b - c; if (disc < 0 || b > 0) return null; s = -b - Math.sqrt(disc); }
    if (over(_q.copy(o).addScaledVector(d, s)) < 0) return s;
    let last = s;
    while (s < max) {
      const h = over(_q.copy(o).addScaledVector(d, s));
      if (h < 0) {
        let lo = last, hi = s;
        for (let i = 0; i < 12; i++) { const mid = (lo + hi) / 2; if (over(_q.copy(o).addScaledVector(d, mid)) < 0) hi = mid; else lo = mid; }
        return hi;
      }
      if (_q.lengthSq() > rmax * rmax && _q.dot(d) > 0) return null;
      last = s;
      s += Math.min(200, Math.max(1.5, h * .4));
    }
    return null;
  }

  // ---------- the worker ----------

  const post = (msg, move) => new Promise(done => { msg.id = next++; waiting.set(msg.id, done); worker.postMessage(msg, move ?? []); });
  let first = null;
  const receive = data => {
    if (data.type === 'ready') return first(data);
    const f = waiting.get(data.id);
    waiting.delete(data.id);
    f?.(data);
  };
  const ready = (async () => {
    const t0 = Date.now(), url = new URL('./rock.worker.js', import.meta.url), helpers = [], px = quality === 'low' ? 256 : 512;
    const plain = stamps.map(s => JSON.parse(JSON.stringify(s)));
    let base = null;
    try {
      worker = new Worker(url, { type: 'module' });
      await new Promise((ok, fail) => { worker.onerror = fail; worker.onmessage = ok; worker.postMessage({ type: 'ping' }); setTimeout(fail, 8000); });
      worker.onerror = e => console.error('rock worker', e.message ?? e);
      worker.onmessage = e => receive(e.data);
    } catch (e) {

      // No worker (a file: page, a strict policy): the same handler runs here. It blocks for a few seconds once.

      console.warn('rock: no worker, building on the main thread');
      worker?.terminate?.();
      const { server } = await import('./rock.gen.js'), handle = server(msg => setTimeout(() => receive(msg)));
      worker = { postMessage: msg => setTimeout(() => handle(msg)), terminate() {} };
      stats.worker = false;
    }

    // A shape this browser built before comes from its store (see rock.gen.js), with no base faces and no helpers.
    // Otherwise helpers build the six base faces side by side. Then each gets a port to the worker, which hands them
    // the occlusion scans and the detail texture, and they leave once the shape is built.

    const { hit } = await post({ type: 'saved', n, stamps: plain, detail: px });
    const cores = hit || stats.worker === false ? 1 : Math.min(6, Math.max(1, (navigator.hardwareConcurrency ?? 4) - 2)), jobs = [0, 1, 2, 3, 4, 5];
    if (cores > 1) base = await Promise.all(Array.from({ length: cores }, () => new Promise(done => {
      const w = new Worker(url, { type: 'module' }), out = [];
      const more = () => { if (jobs.length) w.postMessage({ type: 'base', f: jobs.shift(), n, stamps: plain }); else { helpers.push(w); done(out); } };
      w.onmessage = e => { out.push(e.data); more(); };
      w.onerror = () => { w.terminate(); done(out); };
      more();
    }))).then(lists => { const all = lists.flat(); return all.length === 6 ? [0, 1, 2, 3, 4, 5].map(f => all.find(b => b.f === f)) : null; });
    stats.base = Date.now() - t0;

    const light = await import('./light.js').catch(() => null);
    const ports = helpers.map(w => { const { port1, port2 } = new MessageChannel(); w.postMessage({ type: 'serve', port: port2 }, [port2]); return port1; });
    const built = await new Promise(done => {
      first = done;
      worker.postMessage({ type: 'build', n, stamps: plain, base, ports, shadowLevel: 2, detail: px }, [...ports, ...(base ? base.flatMap(b => [b.h.buffer, b.weather.buffer]) : [])]);
    });
    helpers.forEach(w => w.terminate());
    const t1 = Date.now();
    H = built.H;
    C = cube(built.n);
    rmax = 0;
    for (let i = 0; i < H.length; i += 7) if (H[i] > rmax) rmax = H[i];
    rmax += 60;
    Object.assign(stats, { build: Math.round(built.ms), levels: built.levels, cell: +built.cell.toFixed(2), log: built.log, ...built.stats });
    materials(built.detail, light);
    index = new THREE.BufferAttribute(built.index, 1);
    build(built);
    live = true;
    stats.main = Date.now() - t1;
    stats.total = Date.now() - t0;
  })();

  // ---------- materials ----------

  function materials(tex, light) {
    const detail = new THREE.DataTexture(tex.data, tex.px, tex.px, THREE.RGBAFormat);
    detail.wrapS = detail.wrapT = THREE.RepeatWrapping;
    detail.minFilter = THREE.LinearMipmapLinearFilter;
    detail.magFilter = THREE.LinearFilter;
    detail.generateMipmaps = true;
    detail.anisotropy = 4;
    detail.needsUpdate = true;
    Object.assign(uniforms, THREE.UniformsUtils.merge([THREE.UniformsLib.lights]), light?.shadowUniforms ?? {}, {
      uSun: { value: SUN.clone().normalize() }, uDetail: { value: detail },
      uLook: { value: new THREE.Vector4(LOOK.albedo, LOOK.fill, LOOK.spec, .6) }, uEdge: { value: new THREE.Vector4(LOOK.crest, LOOK.rim, LOOK.outline, 6000) },
      uShine: { value: new THREE.Vector4(LOOK.rough ** 4, LOOK.grazing, LOOK.bump, LOOK.loss) },
      uMatte: { value: new THREE.Vector4(LOOK.lunar, LOOK.range, LOOK.cavity, LOOK.warm) }, uGrain: { value: LOOK.grain },
      uBump: { value: new THREE.Vector3(shadowOn ? LOOK.shadow : 0, tex.relief / tex.slope, LOOK.depth) },
      uShadowLift: { value: n >= 1024 ? 4 : 2.5 },
      uCutMin: { value: [0, 1, 2, 3].map(() => new THREE.Vector3()) }, uCutMax: { value: [0, 1, 2, 3].map(() => new THREE.Vector3()) }, uCutN: { value: 0 },
    });
    const shadow = light?.shadowChunk ?? 'float sunVis(vec3 p, vec3 n) { return 1.; }';

    // The ground draws with mat, and with cutMat while a cut is open.

    [mat, cutMat] = [false, true].map(cut => new THREE.ShaderMaterial({ name: 'rock', uniforms, vertexShader: chunkVertex, fragmentShader: chunkFragment(shadow, cut), lights: true }));

    // One boulder material per class: large ones stay, the rest shrink away by distance. The smallest class skips the
    // shaved flats, which no one sees at its size.

    for (const [fade, range, full] of [[[900, 1500], [1e6, 2e6], 1], [[420, 700], [1600, 2300], 1], [[330, 520], [380, 600], 0]]) {
      boulderMats.push(new THREE.ShaderMaterial({
        name: 'rock boulders', vertexShader: boulderVertex, fragmentShader: boulderFragment(shadow), lights: true,
        uniforms: { ...uniforms, uFade: { value: new THREE.Vector2(...fade) }, uRange: { value: new THREE.Vector2(...range) }, uFull: { value: full } },
      }));
    }
    walls.userData.material = new THREE.ShaderMaterial({ name: 'rock section', uniforms: { uDetail: uniforms.uDetail }, vertexShader: sectionVertex, fragmentShader: sectionFragment, side: THREE.DoubleSide });
  }

  // ---------- chunks ----------

  // A node of a face's quadtree. Its sphere is an estimate from the height cube, for picking levels; the mesh
  // carries the true one.

  const nodes = new Map(), roots = [], dir = [0, 0, 0];
  function node(f, level, cx, cy) {
    const key = ((f * 8 + level) * 64 + cy) * 64 + cx;
    let nd = nodes.get(key);
    if (nd) return nd;
    const span = 2 / (1 << level);
    toDir(f, -1 + (cx + .5) * span, -1 + (cy + .5) * span, dir);
    const d = new THREE.Vector3(dir[0], dir[1], dir[2]), r = radius(d);
    nd = { f, level, cx, cy, key, mesh: null, state: 0, kids: null, d, sphere: new THREE.Sphere(d.clone().multiplyScalar(r), r * Math.PI / 4 * span * .8 + 60), facet: RREF * Math.PI / 2 / (CQ << level), err: 0, view: false, shown: 0, split: false, busy: 0 };
    nodes.set(key, nd);
    return nd;
  }
  const kids = nd => nd.kids ??= [node(nd.f, nd.level + 1, nd.cx * 2, nd.cy * 2), node(nd.f, nd.level + 1, nd.cx * 2 + 1, nd.cy * 2), node(nd.f, nd.level + 1, nd.cx * 2, nd.cy * 2 + 1), node(nd.f, nd.level + 1, nd.cx * 2 + 1, nd.cy * 2 + 1)];

  function fill(nd, c) {
    const g = new THREE.BufferGeometry();
    g.setIndex(index);
    g.setAttribute('position', new THREE.BufferAttribute(c.pos, 3));
    const nor = new THREE.InterleavedBuffer(c.nor, 4);
    g.setAttribute('normal', new THREE.InterleavedBufferAttribute(nor, 3, 0, true));
    g.setAttribute('aSkirt', new THREE.InterleavedBufferAttribute(nor, 1, 3, true));
    g.setAttribute('aA', new THREE.BufferAttribute(c.a, 4, true));
    g.setAttribute('aB', new THREE.BufferAttribute(c.b, 4, true));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(c.sphere[0], c.sphere[1], c.sphere[2]), c.sphere[3] + 4);
    nd.mesh = new THREE.Mesh(g, uniforms.uCutN.value ? cutMat : mat);
    nd.mesh.renderOrder = 1;   // after the buildings, which hide some of its costly pixels
    nd.mesh.name = `rock ${nd.f}/${nd.level}/${nd.cx}/${nd.cy}`;
    nd.mesh.matrixAutoUpdate = false;
    nd.mesh.userData.casts = false;
    nd.mesh.visible = false;
    nd.state = 2;
    ground.add(nd.mesh);
  }
  let pending = 0;
  function want(nd) {
    if (nd.state !== 0 || pending >= 8) return;
    nd.state = 1;
    pending++;
    post({ type: 'chunk', f: nd.f, level: nd.level, cx: nd.cx, cy: nd.cy }).then(c => { pending--; fill(nd, c); });
  }

  function build(first) {
    let k = 0;
    for (let level = 0; level <= 1; level++) for (let f = 0; f < 6; f++) for (let cy = 0; cy < 1 << level; cy++) for (let cx = 0; cx < 1 << level; cx++) {
      const nd = node(f, level, cx, cy);
      fill(nd, first.chunks[k++]);
      if (level === 0) roots.push(nd); else nd.mesh.visible = true;
    }

    // The sun's shadow map (light.js) reads these: bare positions at a finer level than the first meshes, on a
    // layer no camera draws, with a material that writes nothing if one does. The drawn chunks do not cast, so
    // the map never depends on what the camera last looked at.

    const sl = first.shadowLevel, bare = new THREE.MeshBasicMaterial({ name: 'rock shadow', colorWrite: false, depthWrite: false, depthTest: false }), si = new THREE.BufferAttribute(first.index.subarray(0, CQ * CQ * 6), 1);
    k = 0;
    for (let f = 0; f < 6; f++) for (let cy = 0; cy < 1 << sl; cy++) for (let cx = 0; cx < 1 << sl; cx++) {
      const g = new THREE.BufferGeometry();
      g.setIndex(si);
      g.setAttribute('position', new THREE.BufferAttribute(first.shadow[k++], 3));
      const m = new THREE.Mesh(g, bare);
      m.name = 'rock shadow';
      m.matrixAutoUpdate = false;
      m.layers.set(SHADOW_LAYER);
      m.userData.static = true;
      casters.add(m);
    }

    // Boulders: one mesh per class, split into tiles so far ones cost nothing.

    first.boulders.forEach((cls, ci) => {
      const src = new THREE.IcosahedronGeometry(1, 2 - ci);
      for (const t of cls.tiles) {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', src.attributes.position);
        g.setAttribute('iFlood', new THREE.InstancedBufferAttribute(new Float32Array(t.mat.length / 16 * 3), 3));
        const m = new THREE.InstancedMesh(g, boulderMats[ci], t.mat.length / 16);
        m.instanceMatrix = new THREE.InstancedBufferAttribute(t.mat, 16);
        m.instanceColor = new THREE.InstancedBufferAttribute(t.col, 3);
        m.boundingSphere = new THREE.Sphere(new THREE.Vector3(t.sphere[0], t.sphere[1], t.sphere[2]), t.sphere[3]);
        m.name = `rock boulders ${ci}`;
        m.matrixAutoUpdate = false;
        m.userData.casts = ci === 0;
        m.userData.static = ci === 0;
        m.visible = ci === 0;
        stones.add(m);
        tiles.push({ mesh: m, cls: ci, reach: [1e9, 2300, 600][ci] });
      }
    });
    stats.boulders = first.boulders.map(c => c.tiles.reduce((s, t) => s + t.mat.length / 16, 0));
  }

  // ---------- level of detail ----------

  // Every frame the six face roots split toward the camera, worst facet first, until the chunk budget is spent
  // (see lod). A chunk's children come from the worker; until all four stand, the parent shows.

  const list = [], frustum = new THREE.Frustum(), _m = new THREE.Matrix4(), eye = new THREE.Vector3();
  function rate(nd, pxAngle, horizon) {
    const dist = Math.max(1, eye.distanceTo(nd.sphere.center) - nd.sphere.radius);
    nd.err = nd.facet / (dist * pxAngle);
    nd.view = frustum.intersectsSphere(nd.sphere) && nd.d.angleTo(_a) < horizon + nd.sphere.radius / 2400;
  }
  function update(cam) {
    if (!live || !cam) return;
    frame++;
    group.updateWorldMatrix(true, false);
    cam.updateMatrixWorld();
    _m.copy(group.matrixWorld).invert();
    eye.setFromMatrixPosition(cam.matrixWorld).applyMatrix4(_m);
    frustum.setFromProjectionMatrix(_m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).multiply(group.matrixWorld));
    const pxAngle = 2 * Math.tan((cam.fov ?? 45) * D / 2) / PX, far = eye.length(), levels = stats.levels;
    const horizon = Math.acos(Math.min(1, 1900 / Math.max(far, 1))) + .25;
    _a.copy(eye).normalize();
    list.length = 0;
    let count = 0;
    for (const r of roots) { rate(r, pxAngle, horizon); list.push(r); if (r.view) count++; r.busy = 0; }
    for (let guard = 0; guard < 200; guard++) {
      let best = null;
      for (const nd of list) if (nd.level < levels && nd.view && nd.busy !== frame && nd.err > (nd.split ? lod.hold : lod.split) && (!best || nd.err > best.err)) best = nd;
      if (!best) break;
      const k = kids(best);
      let ok = true, cost = -1;
      for (const c of k) { rate(c, pxAngle, horizon); if (c.state !== 2) { ok = false; want(c); } if (c.view) cost++; }
      if (!ok || count + cost > lod.budget) { best.busy = frame; continue; }
      best.split = true;
      best.shown = frame;
      list.splice(list.indexOf(best), 1, k[0], k[1], k[2], k[3]);
      for (const c of k) c.busy = 0;
      count += cost;
    }
    // Chunks past the horizon or out of the frustum stay loaded and hidden.

    for (const nd of list) { nd.shown = frame; nd.split = false; }
    let loaded = 0;
    for (const nd of nodes.values()) if (nd.mesh) { nd.mesh.visible = nd.shown === frame && nd.view; loaded++; }

    // Fine chunks no view has used for a while leave the card. A split chunk counts as used, since its children
    // need it in place to stay split.

    if (loaded > 72 && frame % 30 === 0) {
      for (const nd of nodes.values()) if (nd.mesh && nd.level > 1 && frame - nd.shown > 240) { ground.remove(nd.mesh); nd.mesh.geometry.setIndex(null); nd.mesh.geometry.dispose(); nd.mesh = null; nd.state = 0; }
    }
    for (const t of tiles) if (t.cls > 0) t.mesh.visible = eye.distanceTo(t.mesh.boundingSphere.center) - t.mesh.boundingSphere.radius < t.reach;
    stats.shown = list.length;
  }

  // ---------- floodlight ----------

  let baked = false;
  const relight = nd => post({ type: 'light', f: nd.f, level: nd.level, cx: nd.cx, cy: nd.cy }).then(({ b }) => {
    if (!nd.mesh) return;
    const attr = nd.mesh.geometry.attributes.aB;
    attr.array.set(b);
    attr.needsUpdate = true;
  });
  async function bake({ lamps = [] } = {}) {
    await ready;
    if (!lamps.length && !baked) return;
    const t0 = Date.now();
    const out = await post({ type: 'bake', lamps: lamps.map(l => ({ p: l.p.toArray ? l.p.toArray() : [...l.p], color: [...l.color], power: l.power ?? 1, range: l.range ?? 200 })) });
    baked = true;
    let k = 0;
    const flat = out.tiles.flat();
    for (const t of tiles) { const attr = t.mesh.geometry.attributes.iFlood; attr.array.set(flat[k++]); attr.needsUpdate = true; }
    await Promise.all([...nodes.values()].filter(nd => nd.mesh).map(relight));
    stats.bake = Date.now() - t0;
    stats.bakeWorker = Math.round(out.ms);
    stats.bakeSaved = !!out.saved;
  }

  // ---------- box cuts ----------

  // The rock's shaders drop what lies inside the boxes. The section walls are the boxes' faces where they run
  // through rock: each face is cut along the surface by marching squares on the height cube.

  let wallMesh = null;
  function cut(boxes = []) {
    if (!live) return;
    boxes = boxes.slice(0, 4);
    boxes.forEach((b, i) => { uniforms.uCutMin.value[i].copy(b.min); uniforms.uCutMax.value[i].copy(b.max); });
    uniforms.uCutN.value = boxes.length;
    for (const m of ground.children) m.material = boxes.length ? cutMat : mat;
    if (wallMesh) { walls.remove(wallMesh); wallMesh.geometry.dispose(); wallMesh = null; }
    if (!boxes.length) return;
    const pos = [], nor = [], dep = [], p = new THREE.Vector3(), poly = [];
    const inside = (x, y, z) => { p.set(x, y, z); const l = p.length(); return radius(p.multiplyScalar(1 / Math.max(l, 1e-6))) - l; };
    for (const box of boxes) {
      if (box.walls === false) continue;
      const lo = box.min.toArray(), hi = box.max.toArray();
      for (let a = 0; a < 3; a++) for (let side = 0; side < 2; side++) {
        const b = (a + 1) % 3, c = (a + 2) % 3, eb = hi[b] - lo[b], ec = hi[c] - lo[c], step = THREE.MathUtils.clamp(Math.max(eb, ec) / 140, 1.5, 6);
        const nb = Math.max(1, Math.ceil(eb / step)), nc = Math.max(1, Math.ceil(ec / step)), v = new Float32Array((nb + 1) * (nc + 1)), q = [0, 0, 0];
        q[a] = side ? hi[a] : lo[a];
        const P = (i, j) => { q[b] = lo[b] + eb * i / nb; q[c] = lo[c] + ec * j / nc; return q; };
        for (let j = 0; j <= nc; j++) for (let i = 0; i <= nb; i++) { P(i, j); v[j * (nb + 1) + i] = inside(q[0], q[1], q[2]); }
        const corner = [[0, 0], [1, 0], [1, 1], [0, 1]];
        for (let j = 0; j < nc; j++) for (let i = 0; i < nb; i++) {
          poly.length = 0;
          for (let k = 0; k < 4; k++) {
            const [i0, j0] = corner[k], [i1, j1] = corner[(k + 1) % 4], v0 = v[(j + j0) * (nb + 1) + i + i0], v1 = v[(j + j1) * (nb + 1) + i + i1];
            if (v0 >= 0) poly.push(i + i0, j + j0, v0);
            if (v0 >= 0 !== v1 >= 0) { const t = v0 / (v0 - v1); poly.push(i + i0 + (i1 - i0) * t, j + j0 + (j1 - j0) * t, 0); }
          }
          for (let k = 1; k + 1 < poly.length / 3; k++) for (const w of [0, k, k + 1]) {
            P(poly[w * 3], poly[w * 3 + 1]);
            pos.push(q[0], q[1], q[2]);
            nor.push(a === 0 ? 1 : 0, a === 1 ? 1 : 0, a === 2 ? 1 : 0);
            dep.push(poly[w * 3 + 2]);
          }
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('aDepth', new THREE.Float32BufferAttribute(dep, 1));
    wallMesh = new THREE.Mesh(g, walls.userData.material);
    wallMesh.name = 'rock section';
    wallMesh.userData.casts = false;
    walls.add(wallMesh);
  }

  // What the rock costs in the frame update() last chose: its own draw calls and triangles inside the frustum.

  function cost() {
    const out = { calls: 0, triangles: 0, chunks: 0, stones: 0 };
    group.traverseVisible(o => {
      if (!o.isMesh || o.layers.mask !== 1) return;
      const s = o.boundingSphere ?? o.geometry.boundingSphere;
      if (s && !frustum.intersectsSphere(s)) return;
      out.calls++;
      out[o.isInstancedMesh ? 'stones' : 'chunks']++;
      out.triangles += Math.round((o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1));
    });
    return out;
  }

  // Compiles the ground, boulder and section-wall programs, so the first frame does not stall on them. scene is the
  // scene the Castle renders in (default: the group's root); its lights pick the programs. The compile runs under a
  // render target, as the trip's composer draws, so tone mapping and color space match the real frames.

  async function warm(renderer, { scene, camera = new THREE.PerspectiveCamera() } = {}) {
    await ready;
    if (!scene) { scene = group; while (scene.parent) scene = scene.parent; }
    const probe = new THREE.Mesh(new THREE.BufferGeometry(), walls.userData.material), cutProbe = new THREE.Mesh(probe.geometry, cutMat), target = new THREE.WebGLRenderTarget(1, 1), prev = renderer.getRenderTarget();
    probe.geometry.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3));
    walls.add(probe, cutProbe);
    renderer.setRenderTarget(target);
    let done;
    try { done = renderer.compileAsync(group, camera, scene); } finally { renderer.setRenderTarget(prev); walls.remove(probe, cutProbe); }
    await done;
    probe.geometry.dispose();
    target.dispose();
  }

  // Stops the worker and frees the meshes.

  function dispose() {
    live = false;
    worker?.terminate();
    group.traverse(o => { if (o.isMesh) { if (o.geometry.index === index) o.geometry.setIndex(null); o.geometry.dispose(); } });
    for (const m of [mat, cutMat, ...boulderMats, walls.userData.material]) m?.dispose();
    uniforms.uDetail?.value.dispose();
    group.clear();
  }

  // Copies LOOK into the materials, after the tuning panel changes it.

  function setLook() {
    if (!uniforms.uLook) return;
    Object.assign(uniforms.uLook.value, { x: LOOK.albedo, y: LOOK.fill, z: LOOK.spec });
    Object.assign(uniforms.uEdge.value, { x: LOOK.crest, y: LOOK.rim, z: LOOK.outline });
    uniforms.uShine.value.set(LOOK.rough ** 4, LOOK.grazing, LOOK.bump, LOOK.loss);
    uniforms.uMatte.value.set(LOOK.lunar, LOOK.range, LOOK.cavity, LOOK.warm);
    uniforms.uGrain.value = LOOK.grain;
    uniforms.uBump.value.x = shadowOn ? LOOK.shadow : 0;
    uniforms.uBump.value.z = LOOK.depth;
  }

  function setShadow(on) { shadowOn = on; setLook(); }

  return { group, ready, stamps, stats, lod, radius, surface, raycast, update, bake, cut, section: () => walls.userData.material, cost, warm, dispose, setLook, setShadow, busy: () => pending > 0 };
}
