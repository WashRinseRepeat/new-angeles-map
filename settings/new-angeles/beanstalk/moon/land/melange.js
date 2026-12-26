// Melange Mining's main facilities: a dark glass headquarters full of grinders, the furnace row, the domes of the rivals
// it bought, harvester docks and conveyors that run out into the fields (layout.js FIELDS). Shapes, sizes and the old
// company names are INVENTED. The southeast fan (melange-se.js) uses the exported parts too.
//
// Bearings are radians clockwise from north. The furnace row has its own axes: u runs along it, w toward its front.

import { SUNLIT } from '../ground.js';
import { SITES, TRACK } from '../layout.js';

export const site = { ...SITES.melange, accent: 0xc8871f };

export const OCHRE = 0xc8871f, DUST = 0x857c6e, GRIME = 0x5e584e, DEG = Math.PI / 180;

const f4 = n => n.toFixed(4), attr = (THREE, g, k, a, n) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, n));
const loose = (K, g, m) => { const o = new K.THREE.Mesh(g, m); o.userData.noShadow = true; o.frustumCulled = false; K.group.add(o); return o; };

// ---------- harvesters ----------
// Each run is a harvester that scrapes one stroke of a fan: x, z the fan's center, r the stroke's radius, mid its
// bearing, amp half its length in meters, lag its delay in seconds, dir 1 to throw soil outward and -1 inward. It
// crosses in CROSS seconds, turns round in REST and comes back. Soil leaves at 45 degrees and V0 m/s.

const G = 1.62, V0 = 18, VH = V0 * Math.SQRT1_2, FLIGHT = 2 * VH / G, CROSS = 90, REST = 12, LEG = CROSS + REST, LEAD = 2 * LEG + 48;

function harvester(S, V, HUE) {
  const dark = { color: HUE.basalt, gloss: .4 }, body = { color: GRIME, kind: 2, gloss: .2 }, ochre = { color: OCHRE, gloss: .2 };
  for (const a of [-13, 13]) for (const b of [-10, 10]) { S.box(a, 0, b, 15, 4.6, 5, dark); S.box(a, 4.4, b, 11, 1.4, 6, ochre); }
  for (const a of [-13, 13]) S.box(a, 5, 0, 5, 2.4, 20, dark);
  S.box(-2, 5, 0, 40, 6, 15, body).box(-7, 11, 0, 25, 6.5, 13, { color: DUST, kind: 2 }).box(-7, 17.5, 0, 21, .9, 9.5, { color: 0x3a3630, kind: 3, gloss: 0 });
  S.box(-2, 7.4, 0, 40.6, 1, 15.6, ochre);
  S.box(12, 11, -4, 8, 6, 6, { color: HUE.foil, kind: 2 }).box(16.2, 13, -4, .4, 2.8, 5.2, { color: HUE.amber, glow: 2.2 }).box(12, 13, -7.2, 6, 2.4, .4, { color: HUE.amber, glow: 1.6 });

  // The bucket drum at the nose, on two arms.

  S.bar(new V(27, 6, -13), new V(27, 6, 13), 5.2, { color: HUE.iron, gloss: .55, seg: 12, open: false });
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, c = Math.cos(a) * 5.8, s = Math.sin(a) * 5.8; S.beam(new V(27 + c, 6 + s, -12.6), new V(27 + c, 6 + s, 12.6), 1.4, 1.4, dark); }
  for (const b of [-10, 10]) S.beam(new V(14, 9, b * .7), new V(27, 6, b * 1.38), 1.6, 2.2, ochre);

  // The thrower boom, the mast, and the work lights.

  S.beam(new V(-14, 12, 0), new V(-31, 21, 0), 3.4, 2, body).beam(new V(-14, 17, 0), new V(-26, 26, 0), .7, .7, ochre).beam(new V(-26, 26, 0), new V(-31, 21.6, 0), .5, .5, ochre);
  S.bar(new V(4, 11, 4), new V(4, 27, 4), .4, { color: HUE.iron, seg: 5 });
  S.add(new S.Octa(1.5, 1), { color: 0xffffff, glow: 4, at: [4, 28, 4] });
  for (const b of [-6, 0, 6]) S.box(20.3, 9.4, b, .6, 1.2, 2.4, { color: HUE.white, glow: 4 });
  S.box(-22.3, 8.6, 0, .5, 1, 9, { color: HUE.red, glow: 2.6 });
}

// parked are matrices of harvesters that stand still. Resolves to the function that moves the fleet.

export async function fleet(K, runs, parked = []) {
  const { THREE, V, HUE, at, rnd } = K, M4 = () => new THREE.Matrix4(), n = runs.length;
  const cars = K.copies(S => { S.Octa = THREE.OctahedronGeometry; harvester(S, V, HUE); }, [...runs.map(M4), ...parked], { moving: true });
  const wave = e => { const c = ((e + LEAD) % (2 * LEG) + 2 * LEG) % (2 * LEG), back = c >= LEG, l = back ? c - LEG : c, p = Math.min(l / CROSS, 1); return { w: (back ? 1 : -1) * Math.cos(Math.PI * p), dir: back ? -1 : 1, turn: Math.max(0, (l - CROSS) / REST) }; };
  const spot = (o, w) => { const b = o.mid + o.amp / o.r * w; return [o.x + Math.sin(b) * o.r, o.z - Math.cos(b) * o.r, b]; };

  await K.rest();

  // Soil: a ribbon and loose grains for each harvester. A grain keeps the speed its harvester had when it left. aC: fan
  // center, radius, foot height. The thrower swings from side to side, so the stream snakes as it flies.
  // aM: bearing, amplitude, lag, side. aA: age share, edge, seed (0 for the ribbon).

  const uni = { ...K.light, uPx: { value: .001 }, uFar: { value: 0 } }, C = [], M = [], A = [], idx = [], SEG = 40, GRAINS = K.quality === 'low' ? 50 : 150;
  const vert = (o, y, ...a) => { C.push(o.x, o.z, o.r, y); M.push(o.mid, o.amp, o.lag, o.dir); A.push(...a); return A.length / 3 - 1; };
  for (const o of runs) {
    const [x, z] = spot(o, 0), y = at(x, z) + 21;
    for (let k = 0; k <= SEG; k++) { const b = vert(o, y, k / SEG, -1, 0); vert(o, y, k / SEG, 1, 0); if (k < SEG) idx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); }
    for (let k = 0; k < GRAINS; k++) { const q = rnd(), s = .01 + rnd() * .98, b = vert(o, y, q, -2, s); for (const v of [-1, 1, 2]) vert(o, y, q, v, s); idx.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  }
  const g = new THREE.BufferGeometry();
  attr(THREE, g, 'position', new Array(C.length / 4 * 3).fill(0), 3); attr(THREE, g, 'aC', C, 4); attr(THREE, g, 'aM', M, 4); attr(THREE, g, 'aA', A, 3); g.setIndex(idx);
  const LIFE = FLIGHT + 1.2;
  loose(K, g, new THREE.ShaderMaterial({
    uniforms: uni, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 aC, aM; attribute vec3 aA; varying vec3 vA, vP; varying float vK, vF; varying vec2 vQ; uniform float uTime, uPx, uFar;
      float h1(float n) { return fract(sin(n * 91.7) * 4375.5); }
      void main() {
        float grain = step(.001, aA.z), age = (grain > 0. ? fract(aA.x + uTime / ${f4(LIFE)}) : aA.x) * ${f4(LIFE)};
        float e = mod(uTime - aM.z - age + ${f4(LEAD)}, ${f4(2 * LEG)}), back = step(${f4(LEG)}, e), l = e - back * ${f4(LEG)}, p = min(l / ${f4(CROSS)}, 1.), sg = back * 2. - 1.;
        float b = aM.x + aM.y / aC.z * sg * cos(3.14159265 * p), vt = -sg * aM.y * ${f4(Math.PI / CROSS)} * sin(3.14159265 * p);
        float on = smoothstep(0., 3., l - 2.) * (1. - smoothstep(0., 4., l - ${f4(CROSS - 10)}));
        vec3 out_ = vec3(sin(b), 0., -cos(b)) * aM.w, tan_ = vec3(cos(b), 0., sin(b));
        vec3 jit = grain * (vec3(h1(aA.z), h1(aA.z + 3.), h1(aA.z + 7.)) - .5) * vec3(1.6, 1.4, 1.6);
        float swing = .36 * sin((uTime - age) * .8 + aM.z);
        vec3 v = (out_ * cos(swing) + tan_ * sin(swing)) * ${f4(VH)} + tan_ * vt + jit;
        vec3 c = vec3(aC.x, aC.w, aC.y) + vec3(sin(b), 0., -cos(b)) * aC.z - tan_ * sign(vt + 1e-4) * 28. + v * age + vec3(0., ${f4(VH)} * age - ${f4(G / 2)} * age * age, 0.);
        vec3 d = normalize(v + vec3(0., ${f4(VH)} - ${f4(G)} * age, 0.)), eye = c - cameraPosition;
        float far = length(eye), w = grain > 0. ? .16 + .2 * h1(aA.z + 5.) : 1.6 + age * .34, W = max(w, far * uPx * (grain > 0. ? .7 : .8));
        vec3 side = normalize(cross(d, eye));
        if (grain > 0.) c += (side * sign(aA.y) + d * (abs(aA.y) > 1.5 ? 1. : -1.)) * W; else c += side * aA.y * W;
        vQ = vec2(sign(aA.y), abs(aA.y) > 1.5 ? 1. : -1.);
        vF = smoothstep(500., 2200., far);
        vA = vec3(uTime - age, aA.y, aA.z); vP = c; vK = on * pow(w / W, grain > 0. ? .8 : .5) * (1. - .45 * smoothstep(.55, 1., age / ${f4(LIFE)}));
        gl_Position = projectionMatrix * viewMatrix * vec4(c, 1.);
      }`,
    fragmentShader: `varying vec3 vA, vP; varying float vK, vF; varying vec2 vQ; uniform float uTime; ${SUNLIT}
      float h2(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 4375.5); }
      float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        float e = mod(vA.x, 997.), k = vK, v = abs(vA.y);
        if (vA.z > 0.) k *= smoothstep(1., .25, length(vQ));
        else { float t = n2(vec2(e * .9, vA.y * 5.)), s = n2(vec2(e * 2.1 + uTime * .4, vA.y * 13.)); k *= mix(smoothstep(.15, .85, t * .6 + s * .5) * pow(1. - v, .8), (.8 + .4 * t) * (1. - v * v), vF); }
        if (vA.z <= 0.) k *= .22 + 1.1 * smoothstep(.3, .7, n2(vec2(e * 1.1, 3.7)));
        float sun = sunlit(vP);
        vec3 day = vec3(.78, .76, .7) * (.04 + sun * mix(.7, .85, vF)), night = vec3(.24, .23, .24);
        gl_FragColor = vec4(mix(day, night, uNight), clamp(k, 0., 1.) * mix(mix(.3, .8, sun), .45, uNight));
      }`,
  }));

  await K.rest();

  // The scraped band behind each harvester, dark where the drum has just passed and paler as it ages. aB: place along the
  // stroke from -1 to 1, place across it, lag. A point is passed once on the way out and once on the way back.

  const HALF = 14, LONG = 56, bp = [], bb = [], bi = [];
  for (const o of runs) for (let i = 0; i <= LONG; i++) for (let j = 0; j <= 2; j++) {
    const w = (i / LONG * 2 - 1) * (1 + 20 / o.amp), b = o.mid + o.amp / o.r * w, r = o.r + (j - 1) * HALF, x = o.x + Math.sin(b) * r, z = o.z - Math.cos(b) * r, n = bp.length / 3;
    bp.push(x, at(x, z) + 1.1, z); bb.push(w, j - 1, o.lag);
    if (i < LONG && j < 2) bi.push(n, n + 1, n + 3, n + 1, n + 4, n + 3);
  }
  const bg = new THREE.BufferGeometry(); attr(THREE, bg, 'position', bp, 3); attr(THREE, bg, 'aB', bb, 3); bg.setIndex(bi);
  loose(K, bg, new THREE.ShaderMaterial({
    uniforms: uni, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8,
    vertexShader: 'attribute vec3 aB; varying vec3 vB; void main() { vB = aB; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); gl_Position.z -= .00002 * gl_Position.w; }',
    fragmentShader: `varying vec3 vB; uniform float uTime;
      void main() {
        float w = clamp(vB.x, -1., 1.), c = mod(uTime - vB.z + ${f4(LEAD)}, ${f4(2 * LEG)}), a = acos(w) * ${f4(CROSS / Math.PI)};
        float age = min(mod(c - ${f4(CROSS)} + a, ${f4(2 * LEG)}), mod(c - ${f4(LEG)} - a, ${f4(2 * LEG)}));
        float m = vB.y * ${f4(HALF)}, px = fwidth(m), groove = mix(.5 + .5 * sin(m * 2.6), .5, smoothstep(.4, 1.4, px));
        float edge = 1. - smoothstep(.84 - px * .05, 1., abs(vB.y)), end = 1. - smoothstep(1., 1.06, abs(vB.x));
        gl_FragColor = vec4(vec3(.012, .011, .01), edge * end * (.18 + .7 * exp(-age / 40.)) * (.8 + .3 * groove));
      }`,
  }));

  await K.rest();

  // Dust the drum kicks up: soft puffs that leave the nose on low arcs and fall behind. aD: age share, seed.

  const PUFFS = K.quality === 'low' ? 14 : 34, PL = 4.2, dc = [], dm = [], dd = [], dq = [], di = [];
  for (const o of runs) { const [x, z] = spot(o, 0), y = at(x, z); for (let k = 0; k < PUFFS; k++) { const n = dd.length / 2, s = rnd(), q = k / PUFFS; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { dc.push(o.x, o.z, o.r, y); dm.push(o.mid, o.amp, o.lag); dd.push(q, s); dq.push(a, b, 0); } di.push(n, n + 1, n + 2, n, n + 2, n + 3); } }
  const dg = new THREE.BufferGeometry(); attr(THREE, dg, 'position', dq, 3); attr(THREE, dg, 'aC', dc, 4); attr(THREE, dg, 'aM', dm, 3); attr(THREE, dg, 'aD', dd, 2); dg.setIndex(di);
  loose(K, dg, new THREE.ShaderMaterial({
    uniforms: uni, transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 aC; attribute vec3 aM; attribute vec2 aD; varying vec2 vQ; varying vec3 vP; varying float vK; uniform float uTime;
      float h1(float n) { return fract(sin(n * 91.7) * 4375.5); }
      void main() {
        float k = fract(aD.x + uTime / ${f4(PL)}), age = k * ${f4(PL)};
        float e = mod(uTime - aM.z - age + ${f4(LEAD)}, ${f4(2 * LEG)}), back = step(${f4(LEG)}, e), l = e - back * ${f4(LEG)}, p = min(l / ${f4(CROSS)}, 1.), sg = back * 2. - 1.;
        float b = aM.x + aM.y / aC.z * sg * cos(3.14159265 * p), on = smoothstep(1., 6., l) * (1. - smoothstep(${f4(CROSS - 6)}, ${f4(CROSS - 1)}, l));
        vec3 rad = vec3(sin(b), 0., -cos(b)), fwd = vec3(cos(b), 0., sin(b)) * -sg;
        float s = h1(aD.y) * 2. - 1., up = 1.8 + 1.7 * h1(aD.y + 2.), r = 3. + 6.5 * k;
        vec3 c = vec3(aC.x, aC.w + 1.5, aC.y) + rad * (aC.z + s * 13. + s * 4.5 * age) + fwd * (31. + (h1(aD.y + 5.) - .2) * 4. * age) + vec3(0., up * age - .81 * age * age, 0.);
        vQ = position.xy; vP = c; vK = on * smoothstep(0., .1, k) * (1. - k);
        vec4 q = viewMatrix * vec4(c, 1.); q.xy += position.xy * r; q.z += 6.;
        gl_Position = projectionMatrix * q;
      }`,
    fragmentShader: `varying vec2 vQ; varying vec3 vP; varying float vK; ${SUNLIT}
      void main() {
        float a = max(1. - dot(vQ, vQ), 0.), sun = sunlit(vP);
        gl_FragColor = vec4(mix(vec3(.62, .59, .53) * (.05 + sun * .7), vec3(.2, .18, .17), uNight), a * a * vK * mix(mix(.12, .5, sun), .4, uNight));
      }`,
  }));

  await K.rest();

  // The light each harvester throws on the ground: a round pool with a bright fan ahead of the drum.

  const lampG = new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2).scale(95, 1, 70);
  const pools = new THREE.InstancedMesh(lampG, new THREE.ShaderMaterial({
    uniforms: uni, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8,
    vertexShader: 'varying vec2 vU; void main() { vU = position.xz / vec2(95., 70.); gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec2 vU; uniform float uNight; void main() { float r = length(vU), a = pow(max(1. - r, 0.), 2.2), b = smoothstep(.25, .5, vU.x) * smoothstep(1., .45, vU.x) * smoothstep(.45, .1, abs(vU.y)); gl_FragColor = vec4(vec3(1., .74, .44) * (a * .55 + b * .3) * mix(.35, 1., uNight), 1.); }',
  }), n);
  pools.userData.noShadow = true; pools.frustumCulled = false; K.group.add(pools);

  const m = M4(), q = new THREE.Quaternion(), up = new V(0, 1, 0), one = new V(1, 1, 1), c = new V(), size = new THREE.Vector2();
  pools.onBeforeRender = (r, s, cam) => { uni.uPx.value = 1.4 / (cam.projectionMatrix.elements[5] * r.getDrawingBufferSize(size).y * .5); };
  return t => {
    for (let i = 0; i < n; i++) {
      const o = runs[i], { w, dir, turn } = wave(t - o.lag), [x, z, b] = spot(o, w), y = at(x, z);
      const yaw = b + (dir < 0 ? Math.PI : 0) + Math.PI * THREE.MathUtils.smoothstep(turn, .05, .95);
      q.setFromAxisAngle(up, -yaw);
      cars.setMatrixAt(i, m.compose(c.set(x, y, z), q, one));
      pools.setMatrixAt(i, m.compose(c.set(x, y + .8, z), q, one));
    }
    cars.instanceMatrix.needsUpdate = pools.instanceMatrix.needsUpdate = true;
  };
}

// Harvesters that work in echelon along one stroke: n of them, each a little farther in and behind.

export const echelon = (x, z, r, mid, n = 2, { amp = 260, lag = 0, dir = -1, gap = 34 } = {}) => Array.from({ length: n }, (_, i) => ({ x, z, r: r - i * gap, mid: mid * DEG, amp, lag: lag + i * 40, dir }));

// ---------- conveyors ----------
// A covered belt on trestles from a to b (vectors on the ground), h high at a and h1 at b. Returns the belt's line.

export function conveyor(K, a, b, h = 14, { h1 = h, w = 5, step = 40, lamps = 3 } = {}) {
  const { V, HUE, at, lerp } = K, L = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.round(L / step)), nx = -(b.z - a.z) / L, nz = (b.x - a.x) / L, tops = [];
  for (let i = 0; i <= n; i++) {
    const x = lerp(a.x, b.x, i / n), z = lerp(a.z, b.z, i / n), H = lerp(h, h1, i / n), g = at(x, z), t = new V(x, g + H, z), wide = w * .6 + H * .16;
    tops.push(t);
    for (const k of [-1, 1]) { const f = new V(x + nx * wide * k, g - 1, z + nz * wide * k); K.beam(f, new V(x + nx * w * .4 * k, t.y - 1, z + nz * w * .4 * k), .9, .9, { color: HUE.iron }); K.box(f.x, g - 1, f.z, 3, 2.2, 3, { color: GRIME, kind: 3 }); }
    if (H > 9) K.beam(new V(x - nx * wide * .7, g + H * .42, z - nz * wide * .7), new V(x + nx * wide * .7, g + H * .42, z + nz * wide * .7), .6, .6, { color: HUE.iron });
    if (i % lamps === 0) K.pool(x, z, 58, .42, [1, .72, .4]);
  }
  for (let i = 0; i < n; i++) {
    const A = tops[i], B = tops[i + 1], side = k => new V(nx * w * .5 * k, 1.1, nz * w * .5 * k);
    K.beam(A, B, w, 1.2, { color: 0x3c3b38, kind: 2 });
    for (const k of [-1, 1]) K.beam(A.clone().add(side(k)), B.clone().add(side(k)), .5, 2.4, { color: i % 6 === 3 ? OCHRE : DUST, kind: 2, gloss: .1 });
  }
  return tops;
}

// The ore on every belt of a landmark: lumps that ride toward the plant between two rows of lamps. The line keeps a
// least width on screen, so the belts read as lines of light from far. lines run from the plant outward.

export function ore(K, lines) {
  const { THREE } = K, pos = [], dir = [], a = [], idx = [];
  for (const [li, tops] of lines.entries()) {
    let s = 0;
    for (let i = 0; i < tops.length - 1; i++) {
      const A = tops[i], B = tops[i + 1], L = A.distanceTo(B), d = B.clone().sub(A).normalize(), b = pos.length / 3;
      for (const [p, q] of [[A, s], [B, s + L]]) for (const v of [-1, 1]) { pos.push(p.x, p.y + 1.5, p.z); dir.push(d.x, d.y, d.z); a.push(q, v, li); }
      idx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); s += L;
    }
  }
  const g = new THREE.BufferGeometry(), uni = { ...K.light, uView: { value: new THREE.Vector2(1, 1) } };
  attr(THREE, g, 'position', pos, 3); attr(THREE, g, 'aDir', dir, 3); attr(THREE, g, 'aS', a, 3); g.setIndex(idx);
  const m = loose(K, g, new THREE.ShaderMaterial({
    uniforms: uni, side: THREE.DoubleSide, transparent: true, depthWrite: false,
    vertexShader: `attribute vec3 aDir, aS; varying vec3 vS; varying float vThin, vW; uniform vec2 uView;
      void main() {
        vec3 side = normalize(cross(aDir, vec3(0., 1., 0.)));
        float px = 2. * distance(position, cameraPosition) / (projectionMatrix[1][1] * uView.y), w = max(2.1, px * .9);
        vThin = 2.1 / w; vW = w; vS = aS;
        vec3 p = position + side * aS.y * 2.1 + normalize(cross(normalize(position - cameraPosition), aDir) + 1e-5) * aS.y * (w - 2.1);
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
      }`,
    fragmentShader: `varying vec3 vS; varying float vThin, vW; uniform float uTime, uNight;
      float h1(float n) { return fract(sin(n * 91.7) * 4375.5); }
      void main() {
        float s = vS.x + uTime * 7., v = vS.y, q = s / 3.1, c = floor(q), h = h1(c + vS.z * 31.), px = fwidth(vS.x);
        float lump = smoothstep(1., .5, length(vec2((fract(q) - .5) * 2.2, (v - (h - .5) * .5) * (1.1 + h)))) * (1. - smoothstep(.8, 2.4, px));
        float bulk = .5 + .5 * sin(s * .035 + 3. * h1(floor(s / 180.)));
        float lamp = smoothstep(1.3 + px * .5, .4, abs(mod(vS.x, 13.33) - 6.66)) * smoothstep(.72, .9, abs(v)), far = smoothstep(1.5, 5., px);
        vec3 near = mix(vec3(.02, .019, .017), vec3(.2, .18, .15) * (.5 + h) * mix(1., .35, uNight), lump) + vec3(1., .62, .28) * lamp * 3.;
        vec3 line = vec3(1., .6, .24) * (.38 + .7 * bulk * bulk) * mix(.8, 1.15, uNight);
        gl_FragColor = vec4(mix(near, line, far), mix(1., .25 + .75 * vThin, far) * mix(1., 1. - v * v * .8, far));
      }`,
  }));
  const size = new THREE.Vector2();
  m.onBeforeRender = r => uni.uView.value.copy(r.getDrawingBufferSize(size));
  return m;
}

// ---------- dust ----------
// Soft clouds that hang over the works. puffs: x, z, y over the ground, r, k density, warm 0 to 1 for firelight.

export function haze(K, puffs) {
  const { THREE, at, rnd } = K, pos = [], a = [], idx = [], sw = [];
  for (const [x, z, y, r, k, warm = 0] of puffs) { const b = pos.length / 3, s = rnd(); for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(x, at(x, z) + y, z); a.push(u, v, r, k); sw.push(s, warm); } idx.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  const g = new THREE.BufferGeometry();
  attr(THREE, g, 'position', pos, 3); attr(THREE, g, 'aA', a, 4); attr(THREE, g, 'aB', sw, 2); g.setIndex(idx);
  return loose(K, g, new THREE.ShaderMaterial({
    uniforms: { ...K.light }, transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 aA; attribute vec2 aB; varying vec4 vA; varying vec3 vP; varying float vK;
      void main() {
        vec3 e = position - cameraPosition; float d = length(e); e /= d;
        vec3 rt = normalize(vec3(-e.z, 0., e.x)), up = cross(rt, e);
        vP = position + rt * aA.x * aA.z * 1.5 + up * aA.y * aA.z * .75;
        vA = vec4(aA.xy, aB); vK = aA.w * smoothstep(aA.z * .5, aA.z * 2., d);
        gl_Position = projectionMatrix * viewMatrix * vec4(vP - e * aA.z * .4, 1.);
      }`,
    fragmentShader: `varying vec4 vA; varying vec3 vP; varying float vK; uniform float uTime; ${SUNLIT}
      float h2(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 4375.5); }
      float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        vec2 q = vA.xy * vec2(2.2, 1.5) + vA.z * 40. + vec2(uTime * .025, -uTime * .012);
        float f = n2(q) * .55 + n2(q * 2.3 + 5.) * .3 + n2(q * 5. + 9.) * .15, r = length(vA.xy), k = smoothstep(1., .1, r) * smoothstep(.25, .75, f + .25 * (1. - r)) * min(vK * 1.7, .85);
        float s = sunlit(vP);
        vec3 lamp = vec3(1., .58, .26) * (.05 + .5 * vA.w), day = vec3(.62, .56, .47) * (.03 + .75 * s) + lamp * .35;
        gl_FragColor = vec4(mix(day, vec3(.05, .053, .06) + lamp * .7, uNight), k);
      }`,
  }));
}

// ---------- dark domes ----------
// Smoked transplas under a skin of dust. The kit's glass() gives the ribs and the rim; this shell gives the dark panels,
// the dust, the streaks the clones wiped clean and the light of the works inside. domes: x, z, r, h, y, glow.

export function smoked(K, domes) {
  const { THREE, TAU } = K, pos = [], nor = [], a = [];
  for (const { x, z, r, h, y, glow = 1, seed = 1 } of domes) {
    const n = r > 120 ? 72 : r > 50 ? 40 : 28, m = r > 120 ? 16 : 9, H = r * h, pt = (i, j) => { const b = i / n * TAU, e = j / m * Math.PI / 2; return [Math.cos(b) * Math.cos(e), Math.sin(e), Math.sin(b) * Math.cos(e)]; };
    const put = (i, j) => { const [p, q, s] = pt(i, j), l = Math.hypot(p, q / h, s); pos.push(x + p * r, y + q * H, z + s * r); nor.push(p / l, q / h / l, s / l); a.push(i / n, j / m, seed + r, glow); };
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { put(i, j); put(i, j + 1); put(i + 1, j); if (j < m - 1) { put(i + 1, j); put(i, j + 1); put(i + 1, j + 1); } }
  }
  const g = new THREE.BufferGeometry();
  attr(THREE, g, 'position', pos, 3); attr(THREE, g, 'normal', nor, 3); attr(THREE, g, 'aD', a, 4);
  const mat = K.lit(new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, depthWrite: false, roughness: .5 }), {
    key: 'melange smoked', head: `varying vec4 vD;
      float nz(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(cell(i), cell(i + vec2(1., 0.)), f.x), mix(cell(i + vec2(0., 1.)), cell(i + 1.), f.x), f.y); }`,
    emit: `float r = floor(vD.z), v = vD.y; vec2 pan = vec2(vD.x * floor(r * .5), v * floor(4. + r * .09)), id = floor(pan), fp = fract(pan);
      vec3 E = normalize(cameraPosition - vWP); float ndv = abs(dot(normalize(vWN), E));
      float inside = vD.w * (.25 + .75 * nz(vec2(pan.x * .22 + uTime * .05, v * 3.) + r)) * pow(1. - v, 1.6);
      float edge = max(step(.93, fp.x), step(.94, fp.y)), lit_ = step(.7, cell(id + r)) * (.3 + .5 * cell(id + 5.));
      totalEmissiveRadiance += vec3(1., .52, .2) * inside * (.08 + .15 * lit_ * (1. - edge)) * (1. - diffuseColor.a * .6) * mix(.9, 1.15, uNight);`,
  });
  const was = mat.onBeforeCompile;
  mat.onBeforeCompile = s => {
    was(s);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aD; varying vec4 vD;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvD = aD;');
    s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `
      float rD = floor(vD.z), aD = vD.x * rD * 6.283;
      float dust = .3 + .55 * vD.y + .5 * (nz(vec2(aD * .12, vD.y * 5. + rD)) - .5) + .3 * (nz(vec2(aD * .9, vD.y * 2.)) - .5);
      dust *= mix(1., .35, step(.8, nz(vec2(aD * .05 + rD, 3.))) * smoothstep(.75, .55, vD.y));
      dust = clamp(dust, 0., 1.);
      diffuseColor.rgb = mix(vec3(.022, .02, .017), vec3(.17, .152, .124) * (.85 + .3 * nz(vec2(aD * .4, vD.y * 20.))), dust * dust);
      diffuseColor.a = mix(.2, .93, dust);
      vec3 toCam = cameraPosition - vWP;
      diffuseColor.a *= mix(.25, 1., smoothstep(rD * .9, rD * 2.6, length(toCam)));`);
  };
  const m = new THREE.Mesh(g, mat);
  K.group.add(m);
  return m;
}

// ---------- crews and effects ----------
// Shared by the places in this group. Each helper draws one mesh, whatever the number of things in it.

// A suited figure, 1.95 m tall, its feet at the origin, facing +z. lamp is the glow of its helmet lamp.

export function figure(S, { suit = 0xb9b0a0, trim = OCHRE, lamp = 3, tool = 0 } = {}) {
  for (const k of [-.17, .17]) S.box(k, 0, 0, .24, .88, .3, { color: suit }).box(k * 2.35, .85, .06, .2, .68, .26, { color: suit });
  S.box(0, .84, 0, .62, .72, .38, { color: trim }).box(0, .88, -.34, .5, .76, .28, { color: 0x4a4b4d });
  S.box(0, 1.6, 0, .46, .44, .46, { color: suit }).box(0, 1.66, .2, .34, .22, .12, { color: 0xffc27a, glow: 1.2 }).box(.2, 1.98, .12, .16, .12, .2, { color: 0xfff0d8, glow: lamp });
  if (tool) S.box(.45, .9, .34, .3, .3, .5, { color: 0xfff0d8, glow: tool });
}

// Copies of one shape that travel along paths. A path is { pts, n, v, loop, hop, gap, phase }: points, how many, meters a
// second, loop to start over at the end or turn back, hop the height of a lunar lope, gap the meters between two of them
// (evenly spread by default). Returns update(t, on).

export function train(K, fill, paths) {
  const { THREE, V } = K, all = [];
  for (const p of paths) {
    const at = [0];
    for (let i = 1; i < p.pts.length; i++) at.push(at[i - 1] + p.pts[i].distanceTo(p.pts[i - 1]));
    const L = at[at.length - 1], n = p.n ?? 1, gap = p.gap ?? (p.loop ? 1 : 2) * L / n;
    for (let i = 0; i < n; i++) all.push({ p, at, L, s: i * gap + (p.phase ?? 0), k: i * 1.7 });
  }
  const mesh = K.copies(fill, all.map(() => new THREE.Matrix4()), { moving: true }), m = new THREE.Matrix4(), r = new THREE.Matrix4(), c = new V(), d = new V();
  const update = (t, on = true) => {
    if (!(mesh.visible = on)) return;
    for (let i = 0; i < all.length; i++) {
      const { p, at, L, s, k } = all[i], W = p.loop ? L : 2 * L, w = (((s + t * p.v) % W) + W) % W, back = w > L, q = back ? 2 * L - w : w;
      let j = 1;
      while (j < at.length - 1 && at[j] < q) j++;
      const a = p.pts[j - 1], b = p.pts[j];
      c.lerpVectors(a, b, (q - at[j - 1]) / Math.max(at[j] - at[j - 1], 1e-6)); d.subVectors(b, a);
      if (back) d.negate();
      if (p.hop) c.y += p.hop * Math.abs(Math.sin(t * 1.5 + k));
      m.makeRotationY(Math.atan2(d.x, d.z));
      if (p.tilt) m.multiply(r.makeRotationX(-Math.atan2(d.y, Math.hypot(d.x, d.z))));
      mesh.setMatrixAt(i, m.setPosition(c));
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
  update(0);
  return update;
}

const tall = K => { const v = new K.THREE.Vector2(); return r => { K.light.uTall.value = r.getDrawingBufferSize(v).y; }; };
const additive = (K, o) => new K.THREE.ShaderMaterial({ uniforms: { uTime: K.light.uTime, uTall: K.light.uTall, uNight: K.light.uNight }, transparent: true, depthWrite: false, blending: K.THREE.AdditiveBlending, side: K.THREE.DoubleSide, ...o });

// Sparks and dust on ballistic arcs. Each grain is { p, v, period, phase, life, size, rgb }: it leaves p with velocity v
// whenever (time + phase) is a multiple of period, and lives for life seconds.

export function embers(K, grains) {
  const { THREE } = K, g = new THREE.BufferGeometry(), f = (k, n, get) => attr(THREE, g, k, grains.flatMap(get), n);
  f('position', 3, e => [e.p.x, e.p.y, e.p.z]); f('aV', 3, e => e.v); f('aT', 4, e => [e.period, e.phase ?? 0, e.life, e.size]); f('aRgb', 3, e => e.rgb);
  const m = new THREE.Points(g, additive(K, {
    vertexShader: `attribute vec3 aV, aRgb; attribute vec4 aT; varying vec3 vC; uniform float uTime, uTall;
      void main() {
        float u = mod(uTime + aT.y, aT.x), k = u / aT.z;
        vec4 q = viewMatrix * vec4(position + aV * u - vec3(0., .81 * u * u, 0.), 1.);
        gl_Position = k > 1. ? vec4(2., 2., 2., 1.) : projectionMatrix * q;
        float px = aT.w * projectionMatrix[1][1] * uTall * .5 / max(-q.z, 1.);
        gl_PointSize = clamp(px, 1.5, 48.); vC = aRgb * (1. - k) * min(1., .35 + px);
      }`,
    fragmentShader: 'varying vec3 vC; void main() { float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vC * pow(max(1. - r, 0.), 1.4), 1.); }',
  }));
  m.onBeforeRender = tall(K);
  m.frustumCulled = false; m.userData.noShadow = true; K.group.add(m);
  return m;
}

// Glows: soft discs that face the camera, or lie on the ground with flat. Each is { p, r, rgb, mode, period, phase,
// flat, wander: [x, z] }. An event falls whenever (time + phase) is a multiple of period.

export const GLOW = { steady: 0, flicker: 1, flash: 2, breathe: 3, charge: 4, strobe: 5, dying: 6, spark: 7, turn: 8 };
export function glows(K, list) {
  const { THREE, at } = K, pos = [], c = [], k = [], rgb = [], w = [];
  const put = (e, x, y, z, a, b) => { pos.push(x, y, z); c.push(a, b); k.push(GLOW[e.mode] ?? 0, e.period ?? 10, e.phase ?? 0, e.flat ? 0 : e.r); rgb.push(...e.rgb); w.push(...(e.wander ?? [0, 0])); };
  for (const e of list) {
    const n = e.flat ? 10 : 1;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
      const u = (i + a) / n * 2 - 1, v = (j + b) / n * 2 - 1, x = e.p.x + u * e.r, z = e.p.z + v * e.r;
      if (e.flat) put(e, x, (e.level ? e.p.y : at(x, z)) + .5, z, u, v); else put(e, e.p.x, e.p.y, e.p.z, u, v);
    }
  }
  const g = new THREE.BufferGeometry();
  attr(THREE, g, 'position', pos, 3); attr(THREE, g, 'aC', c, 2); attr(THREE, g, 'aK', k, 4); attr(THREE, g, 'aRgb', rgb, 3); attr(THREE, g, 'aW', w, 2);
  const m = loose(K, g, additive(K, {
    vertexShader: `attribute vec2 aC, aW; attribute vec4 aK; attribute vec3 aRgb; varying vec2 vU; varying vec3 vC; uniform float uTime, uTall;
      float h1(float n) { return fract(sin(n * 91.7) * 4375.5); }
      float n1(float x) { float i = floor(x), f = fract(x); return mix(h1(i), h1(i + 1.), f * f * (3. - 2. * f)); }
      float level(float m, float T, float ph) {
        float t = uTime + ph, u = mod(t, T);
        if (m < .5) return 1.;
        if (m < 1.5) return .55 + .45 * n1(t * 5.) * (.6 + .8 * n1(t * 13.));
        if (m < 2.5) return exp(-u / .3) + .3 * exp(-u / 1.6);
        if (m < 3.5) return .55 + .45 * sin(6.2832 * t / T);
        if (m < 4.5) return pow(smoothstep(T - min(6., T * .32), T, u), 2.);
        if (m < 5.5) return step(T - min(6., T * .32), u) * step(.6, fract(u * 1.5));
        if (m < 6.5) { float a = step(u, T * .62); return a * step(.35, n1(t * 9.)) * (.3 + .7 * step(.5, fract(t * .8))) * (1. - smoothstep(T * .3, T * .62, u)); }
        if (m < 7.5) return step(u, 1.5) * (.2 + .8 * step(.45, h1(floor(t * 17.)))) * exp(-u / .7);
        return pow(max(cos(6.2832 * u / T), 0.), 6.);
      }
      void main() {
        vU = aC; vC = aRgb * level(aK.x, aK.y, aK.z);
        vec3 p = position + vec3(aW.x * sin(uTime * .21 + aK.z), 0., aW.y * sin(uTime * .33 + aK.z * 2.));
        vec4 q = viewMatrix * vec4(p, 1.);

        // Strong lights keep a few pixels at any distance.

        if (aK.w > 0.) { q.xy += aC * max(aK.w, step(3., aRgb.r + aRgb.g + aRgb.b) * 7. * max(-q.z, 1.) / (projectionMatrix[1][1] * uTall)); q.xyz *= 1. - min(.4, aK.w * .6 / max(-q.z, 1.)); }
        gl_Position = dot(vC, vC) < 1e-6 ? vec4(2., 2., 2., 1.) : projectionMatrix * q;
        if (aK.w <= 0.) gl_Position.z -= .0004 * gl_Position.w;
      }`,
    fragmentShader: 'varying vec2 vU; varying vec3 vC; void main() { float a = max(1. - length(vU), 0.); gl_FragColor = vec4(vC * a * a * (1. + 2. * a * a * a), 1.); }',
  }));
  m.renderOrder = 6; m.onBeforeRender = tall(K);
  return m;
}

// Gives the shapes a set got since its first n a faint glow of their own color, for rooms the sky's light does not reach.

export const lift = (S, n, k) => { for (const g of S.parts.slice(n)) { const l = g.attributes.aLook; for (let i = 0; i < l.count; i++) if (l.getY(i) === 0) l.setY(i, k); } };

// Dresses a dome's shell: ring seams, meridian pipes with clamps, hatches with a ladder, vents, patched plates and small
// service windows. d is what dome() returns, bays the number of gores, turn the first gore's middle in radians.

export function dress(K, d, { bays = 12, turn = 0, color = 0x5b6470, pipe = color, patch = [0x8d8577, 0xa49b8b, 0x6d675d], lamp = 0xffb561, S = K } = {}) {
  const { V, TAU, rnd } = K, k = d.r / 100, on = (a, b, off = 0) => new V(d.x + Math.cos(a) * (d.r * Math.cos(b) + off * Math.cos(b)), d.top + (d.H + off) * Math.sin(b), d.z + Math.sin(a) * (d.r * Math.cos(b) + off * Math.cos(b)));
  const n = Math.max(1, Math.round(48 / bays)), W = TAU / bays, t = Math.max(.35, .8 * k);
  for (const b of [.2, .46, .74, 1.02]) for (let i = 0; i < bays * n; i++) S.beam(on(i / bays / n * TAU, b, .1), on((i + 1) / bays / n * TAU, b, .1), t, t * 1.2, { color, kind: 2 });
  for (let i = 0; i < bays; i++) {
    const a = turn + i * W, side = rnd() < .5 ? -1 : 1, p = a + side * W * .24;
    for (let j = 0; j < 6; j++) { const b = .02 + j * .17; S.bar(on(p, b, .8 * k), on(p, b + .17, .8 * k), .7 * k, { color: pipe, gloss: .5, seg: 6 }); if (j % 2) S.beam(on(p - .012, b, .9 * k), on(p + .012, b, .9 * k), 1.6 * k, 1.8 * k, { color }); }
    const h = .3 + (i % 3) * .06;
    S.beam(on(a, h - .035, .3 * k), on(a, h + .035, .3 * k), 6 * k, 1.8 * k, { color, kind: 2 }); S.beam(on(a, h - .024, .7 * k), on(a, h + .024, .7 * k), 3.6 * k, 1.9 * k, { color: 0x14171b }); S.beam(on(a, h + .045, .9 * k), on(a, h + .054, .9 * k), 3 * k, 1.4 * k, { color: lamp, glow: 2.4 });
    for (const e of [-.012, .012]) S.beam(on(a + e, .01, .6 * k), on(a + e, h - .035, .6 * k), .25 * k, .3 * k, { color });
    for (let j = 0; j < 9; j++) S.beam(on(a - .012, .02 + j * (h - .05) / 9, .7 * k), on(a + .012, .02 + j * (h - .05) / 9, .7 * k), .22 * k, .22 * k, { color });
    for (let j = 0; j < 5; j++) if (rnd() < .75) { const q = a - side * W * (.12 + .07 * j); S.beam(on(q, .55, .2 * k), on(q, .59, .2 * k), 2.1 * k, .9 * k, rnd() < .7 ? { color: lamp, glow: .7 + rnd() } : { color: 0x14171b }); }
    for (let j = 0; j < 3; j++) { const q = a + (rnd() - .5) * W * .8, b = .08 + rnd() * .85, l = .03 + rnd() * .05; S.beam(on(q, b, .05), on(q, b + l, .05), (4 + rnd() * 6) * k, .5 * k, { color: patch[j % patch.length], kind: 2 }); }
    if (i % 2) { const q = on(a - side * W * .3, .85, 1); S.box(q.x, q.y - 1.5 * k, q.z, 4 * k, 3.4 * k, 4 * k, { color, kind: 2, yaw: a }); }
  }
}

// ---------- bunkers and heaps ----------

// A bunker sunk in the dust: battered walls, a parapet, a slit of light, a hazard-striped door and heaped soil. It faces
// yaw.

export function bunker(K, x, z, w, h, d, yaw = 0, { win = .8, door = true, color = DUST } = {}) {
  const { THREE, HUE, at, rnd } = K, y = at(x, z) - 1.5, f = [-Math.sin(yaw), Math.cos(yaw)], r = [Math.cos(yaw), Math.sin(yaw)], p = (a, b) => [x + r[0] * a + f[0] * b, z + r[1] * a + f[1] * b];
  const wedge = (W, H, D, top, o, dy = 0) => { const g = new THREE.BoxGeometry(W, H, D).translate(0, H / 2, 0), q = g.attributes.position; for (let i = 0; i < q.count; i++) if (q.getY(i) > H * .5) q.setXYZ(i, q.getX(i) * (1 - top / W), H, q.getZ(i) * (1 - top / D)); g.rotateY(-yaw); g.computeVertexNormals(); K.add(g, { ...o, at: [x, y + dy, z] }); };
  wedge(w + 16, h * .42, d + 16, 17, { color: 0x6d675d, kind: 3, gloss: 0 });
  wedge(w, h, d, 7, { color, kind: 5, gloss: .05 });
  wedge(w * .55, 3.4, d * .5, 2, { color: GRIME, kind: 2 }, h - .1);
  if (win) { const [a, b] = p(0, d / 2 - 2.4); K.box(a, y + h * .7, b, w * .66, 1.1, 2.6, { color: HUE.amber, glow: win, yaw }); }
  if (door) K.lock(...p(w * (rnd() < .5 ? -.24 : .24), d / 2 - 1), yaw, { s: Math.min(1.5, h / 8), color });
  const [a, b] = p(w * .3, -d * .2); K.drum(a, y + h, b, 1.6, 1.3, 5 + rnd() * 5, { seg: 8, color: HUE.iron });
}

// A heap of ore or tailings: a cone with a worn top, r across its foot.

export function heap(K, x, z, r, h = r * .52, color = 0x55504a) {
  const { THREE, at, rnd } = K, g = new THREE.ConeGeometry(r, h, 26, 4), q = g.attributes.position, s = rnd() * 9;
  for (let i = 0; i < q.count; i++) { const a = Math.atan2(q.getZ(i), q.getX(i)), k = 1 + .07 * Math.sin(a * 5 + s) + .05 * Math.sin(a * 11 + s * 2), e = (q.getY(i) + h / 2) / h; q.setXYZ(i, q.getX(i) * k, h * (e - .1 * e ** 6) - 1, q.getZ(i) * k); }
  g.computeVertexNormals();
  K.add(g, { color, kind: 3, gloss: 0, at: [x, at(x, z), z] });
}

// ---------- harvester docks ----------
// A bay on a dome's foot at bearing b (degrees), r from x0, z0: a barrel roof between earth berms, a striped portal, a
// lit throat and an apron with guide lights. stand puts a harvester that many meters out. Returns its matrix or null.

export function dock(K, x0, z0, r, b, n, stand = null) {
  const { THREE, V, HUE, at } = K, a = b * DEG, fx = Math.sin(a), fz = -Math.cos(a), x = x0 + fx * r, z = z0 + fz * r, yaw = K.face(fx, fz), g = at(x, z);
  const p = (f, c) => [x + fx * f - fz * c, z + fz * f + fx * c], bx = (f, y, c, w, h, d, o) => { const [i, j] = p(f, c); K.box(i, g + y, j, w, h, d, { yaw, ...o }); };
  const crete = { color: DUST, kind: 5 }, L = 62, W = 24;

  // The roof: a flat arch of eight plates under dust, with ribs and a spine of vents.

  const arch = i => { const u = Math.PI * i / 8; return [Math.cos(u) * W, 16 + Math.sin(u) * 11]; }, v3 = (f, [c, h]) => { const [i, j] = p(f, c); return new V(i, g + h, j); };
  const plate = (f0, f1, k, o) => { const pos = []; for (let i = 0; i < 8; i++) { const q = [c => [c[0] * k, 16 + (c[1] - 16) * k]][0], A = v3(f0, q(arch(i))), B = v3(f1, q(arch(i))), C = v3(f0, q(arch(i + 1))), D = v3(f1, q(arch(i + 1))); for (const e of [A, C, B, B, C, D]) pos.push(e.x, e.y, e.z); } K.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)), o); };
  plate(-L / 2, L / 2, 1, { color: 0x7d7568, kind: 2, gloss: .05 });
  for (const f of [-14, 6]) plate(f, f + 2.4, 1.05, { color: GRIME, kind: 2 });
  plate(L / 2 - 3, L / 2 + 1, 1.09, { color: HUE.hazard, kind: 7 });
  for (const f of [-18, 0, 17]) bx(f, 26.6, 0, 7, 3.4, 9, { color: GRIME, kind: 2 });
  for (const k of [-1, 1]) {
    bx(0, -1, k * 22.6, 4.4, 17.4, L, crete);
    bx(L / 2 - 1, -1, k * 24, 6.4, 18.6, 4.4, { color: HUE.hazard, kind: 7 });
    for (const f of [-20, -4, 12]) { const A = p(f, k * 40), B = p(f, k * 25); K.beam(new V(A[0], g - 2, A[1]), new V(B[0], g + 14, B[1]), 11, 6, { color: 0x6d675d, kind: 3, gloss: 0 }); }
    bx(6, 14.4, k * 13, 1.2, .8, 44, { color: HUE.white, glow: 1.8 });
  }
  bx(-27, .5, 0, 40, 15, 2, { color: 0xff9a45, glow: .55 });
  for (const c of [-12, 0, 12]) bx(-25.6, .5, c, 1.4, 15, 1, { color: HUE.basalt });
  const [lx, lz] = p(L / 2 + 1.6, 0);
  K.letters(`${n}`, { at: new V(lx, g + 21.6, lz), yaw, size: 7, color: 0xffd9a0, mode: 'lit', glow: 1.2, back: 0x15140f });
  K.pool(...p(50, 0), 78, .9, [1, .74, .44]); K.pool(...p(0, 0), 34, 1);
  for (const k of [-1, 1]) for (const d of [48, 78, 108]) { const [i, j] = p(d, k * 19); K.beacon(new V(i, at(i, j) + 1, j), d === 108 ? HUE.ruby : HUE.amber, { size: .8, mode: 'chase', phase: d / 90, rate: .6 }); }
  if (stand === null) return null;
  const [i, j] = p(stand, 0);
  return new THREE.Matrix4().makeRotationY(Math.PI / 2 - a).setPosition(i, at(i, j), j);
}

export default async function build(K) {
  const { THREE, V, HUE, P, at, rnd, lerp, ring, TAU } = K, [X, Z] = K.center, gy = at(X, Z);
  const N = K.near(1500), YEL = OCHRE, FOIL = HUE.foil, IRON = HUE.iron, DARK = HUE.basalt;
  const polar = (b, r) => [X + Math.sin(b) * r, Z - Math.cos(b) * r], A2 = (b, r) => P(polar(b * DEG, r)[0], 0, polar(b * DEG, r)[1]);

  const upright = () => innerWidth < innerHeight;
  K.place({
    name: 'Melange Mining', kicker: 'Main facilities', district: site.district, at: new V(X - 60, gy + 70, Z + 20), pri: 1,
    view: { get dist() { return upright() ? 1900 : 1180; }, get az() { return upright() ? 38 : 30; }, pol: 73 },
    text: [
      'Melange Mining digs and refines the helium-3 that powers Earth, the Moon and Mars, and it has no competitors left. These are its main facilities. The largest dome is dark glass under a skin of dust, with an office tower rising through its crown. Next to it, four furnace towers stand in a row under the company\'s name, with zigzag chutes full of glowing ore.',
      'Harvesters scrape the fields around the plant in long curves, and covered conveyors bring the topsoil in day and night. Under the big dome, Henry clones in orange suits feed it to the grinders and then to the furnaces, which bake out the gas. The dust gets into everything, food included. Cleaning rigs crawl over the panes and leave clear strips, which are gray again by the end of the shift.',
      'The smaller domes huddled on the city side were rival companies until Melange bought them after the War. Each has a towering hologram in the head office foyer, which new hires are told is a history of mining. Outside, names such as Selene Ore, Hadley Deep and Okafor still show through the paint.',
    ],
  });

  // ---------- headquarters ----------
  // The dome holds the grinders and the inner furnaces. The office tower stands through its crown.

  const R = 205, tower_ = [X + 6, Z - 8, 21], hq = K.glass(X, Z, R, { h: .5, ribs: 24, rings: 4, tint: 0xff8a3a, glow: .3, pierce: [tower_], ribGlow: .1, ribColor: 0x6b655a, win: 1.1, collar: 13 });
  const smoke = [{ x: X, z: Z, r: R * .985, h: .497, y: hq.top - .4, glow: .45, seed: .5 }];
  K.drum(X, gy - 1, Z, R * 1.09, R * 1.04, 6, { seg: 64, color: DUST, kind: 5 });
  K.drum(X, gy + 5.2, Z, R * 1.045, R * 1.045, .8, { seg: 64, open: true, color: YEL, glow: 1, kind: 6 });
  K.drum(X, gy, Z, R * .97, R * .97, 1.6, { seg: 48, color: 0x37342f, kind: 3 });
  {
    const [tx, tz] = tower_, tier = (y, r0, r1, h, o) => K.drum(tx, gy + y, tz, r0, r1, h, { seg: 8, kind: 2, color: GRIME, ...o });
    tier(0, 27, 20, 60, { win: .8 }); tier(60, 20, 18, 78, { win: 1.1 }); tier(138, 20.5, 20.5, 3, { color: DARK }); tier(141, 15, 13, 24, { color: DARK, win: .4 }); tier(165, 16, 14, 2.4, { color: YEL });
    for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * TAU, c = Math.cos(a), s = Math.sin(a); K.beam(new V(tx + c * 26, gy + 1, tz + s * 26), new V(tx + c * 18.6, gy + 140, tz + s * 18.6), 1.8, 2.4, { color: DUST }); }
    K.lattice(new V(tx, gy + 167, tz), new V(tx, gy + 212, tz), { w: 3 });
    K.beacon(new V(tx, gy + 213, tz), HUE.ruby, { size: 2.2, mode: 'blink' });
    for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) K.letters('2M', { at: new V(tx - Math.sin(yaw) * 15.4, gy + 152, tz + Math.cos(yaw) * 15.4), yaw, size: 13, color: 0xffa63c, mode: 'lit', glow: 1.5 });
  }

  // Three furnaces and six rock grinders stand in two rings. Ore comes to each grinder on a belt from the dome's edge.
  // Two catwalks run round above them, and a crane on a ring rail carries the ladles.

  const dark0 = K.parts.length, embers_ = [], lights_ = [], rollers = [], feeds = [], HF = gy + 5.4, at3 = (a, r, h) => new V(X + Math.cos(a) * r, HF + h, Z + Math.sin(a) * r);
  const spoke = (S, a, r, off, h, w, hh, d, o) => S.box(X + Math.cos(a) * r - Math.sin(a) * off, HF + h, Z + Math.sin(a) * r + Math.cos(a) * off, w, hh, d, { yaw: a, ...o });
  K.drum(X, HF - .4, Z, R * .96, R * .96, .5, { seg: 48, color: 0x5d564a, kind: 2 });
  for (const [r, w, c] of [[52, 1, YEL], [68, .8, YEL], [116, .8, YEL], [127, .8, YEL], [172, .8, YEL], [184, .8, YEL]]) K.add(new THREE.RingGeometry(r, r + w, 72).rotateX(-Math.PI / 2), { color: c, glow: .22, at: [X, HF + .16, Z] });
  for (const r of [120, 123.4, 176, 179.4]) K.add(new THREE.RingGeometry(r, r + .45, 72).rotateX(-Math.PI / 2), { color: 0x9a9a92, gloss: .9, glow: .05, at: [X, HF + .2, Z] });
  for (let i = 0; i < 46; i++) { const a = rnd() * TAU, r = 45 + rnd() * 145, q = 3 + rnd() * 9; K.add(new THREE.CircleGeometry(q, 9).rotateX(-Math.PI / 2).scale(1, 1, .5 + rnd() * .5).rotateY(rnd() * 3), { color: [0x1f1c18, 0x2b251d, 0x5e4a30][i % 3], gloss: .5, at: [X + Math.cos(a) * r, HF + .13, Z + Math.sin(a) * r] }); }

  ring(9, (a, i) => {
    const r = i % 3 === 1 ? 150 : 92, x = X + Math.cos(a) * r, z = Z + Math.sin(a) * r, y = HF, c = Math.cos(a), s = Math.sin(a), hot = i % 3 === 0;
    if (hot) {
      K.drum(x, y, z, 19, 18, 3, { seg: 20, color: DARK }).drum(x, y + 3, z, 16, 12, 35, { seg: 20, color: 0x4a4640, kind: 2 }).drum(x, y + 38, z, 12, 6, 9, { seg: 20, color: IRON, kind: 2 }).drum(x, y + 47, z, 4.2, 3.6, 12, { seg: 14, color: GRIME, kind: 2 }).drum(x, y + 58, z, 3.8, 3.8, .8, { seg: 14, color: 0xff7a2a, glow: 2.4 });
      for (const h of [6, 16, 26, 35]) K.drum(x, y + h, z, 17.2 - h * .11, 17 - h * .11, 1.2, { seg: 20, color: IRON, gloss: .5 });
      ring(12, b => { const e = (q, h) => new V(x + Math.cos(b) * q, y + h, z + Math.sin(b) * q); K.beam(e(17.4, 3), e(13, 38), 1.1, 1.4, { color: 0x34312c }); }, .13);

      // Four charging doors glow behind their bars. The one that faces out pours into a channel in the floor.

      ring(4, (b, k) => {
        const f = [Math.cos(b), Math.sin(b)], put = (q, h, w, hh, d, o) => K.box(x + f[0] * q, y + h, z + f[1] * q, w, hh, d, { yaw: b - Math.PI / 2, ...o });
        put(16.2, 5, 9, 9, 2.4, { color: 0x2c2925 }); put(17.3, 6, 6.4, 6.6, .4, { color: 0xff6a1e, glow: 2.8 }); for (const u of [-2, 0, 2]) put(17.7, 6, .5, 6.6, .4, { color: DARK });
        put(16.6, 14.4, 10, 1, 3.4, { color: YEL }); put(15.2, 21, 4, 2, .8, { color: 0xff8a2e, glow: 1.6 });
        if (k < 2) lights_.push({ p: new V(x + f[0] * 19, y + 9, z + f[1] * 19), r: 17, rgb: [1.1, .34, .06], mode: 'flicker', phase: i * 7 + k * 3 });
      }, a);
      spoke(K, a, r + 47, 0, .1, 58, .7, 5, { color: DARK }); spoke(K, a, r + 47, 0, .75, 58, .15, 2.6, { color: 0xff7a22, glow: 2.6 });
      for (let k = 0; k < 4; k++) { const q = r + 30 + k * 12; for (const e of [-7, 7]) { spoke(K, a, q, e, 0, 5, 1.6, 5, { color: 0x2c2925 }); spoke(K, a, q, e, 1.6, 4, .25, 4, { color: 0xff6a1e, glow: 2 - k * .45 }); } }
      lights_.push({ p: at3(a, r + 40, .4), r: 46, rgb: [.55, .17, .03], mode: 'flicker', phase: i * 5, flat: 1, level: 1 });
      for (const e of [-1, 1]) { const g = at3(a, r - 14, 40), h = new V(g.x - s * e * 6, g.y, g.z + c * e * 6), m = at3(a, 44, 40); K.bar(h, m.clone().add(new V(-s * e * 6, 0, c * e * 6)), 1.4, { color: [DUST, YEL][e > 0 ? 1 : 0], seg: 9 }); }

      // Sparks burst from the pouring door every few seconds.

      for (let k = 0; k < 54; k++) { const b = a + (rnd() - .5) * 1.5, v = 3 + rnd() * 8; embers_.push({ p: at3(a, r + 18, 5 + rnd() * 4), v: [Math.cos(b) * v, 1 + rnd() * 6, Math.sin(b) * v], period: 7 + i, phase: i * 2.1 + rnd() * .5, life: 1.6 + rnd() * 3, size: .35, rgb: [3.4, 1.3 + rnd() * .6, .25] }); }
      for (let k = 0; k < 16; k++) embers_.push({ p: new V(x, y + 59, z), v: [(rnd() - .5) * 3, 5 + rnd() * 6, (rnd() - .5) * 3], period: 5 + rnd() * 3, phase: rnd() * 8, life: 5, size: .3, rgb: [2.6, .8, .12] });
    } else {
      // A grinder: a bed on skids, two toothed drums that turn against each other, a hopper on legs, a motor and a chute.

      const u = (S, f, o, h, w, hh, d, opt) => spoke(S, a, r + f, o, h, w, hh, d, opt);
      u(K, 0, 0, 0, 40, 2.4, 30, { color: DARK }); u(K, 0, 0, 2.4, 34, 7, 24, { color: GRIME, kind: 2 }); u(K, 0, 0, 9.4, 36, 1, 26, { color: YEL });
      for (const e of [-1, 1]) { u(K, 0, e * 13, 9, 30, 12, 2.4, { color: 0x4e4a43, kind: 2 }); u(K, 0, e * 14.4, 14, 5, 5, 1, { color: YEL }); for (const f of [-1, 1]) u(K, f * 8, e * 14.6, 12, 4.4, 4.4, .8, { color: DARK }); rollers.push([at3(a, r + e * 7.2, 16), a, e]); }
      for (const f of [-1, 1]) for (const e of [-1, 1]) K.beam(at3(a, r, 0).add(new V(c * f * 15 - s * e * 12, 0, s * f * 15 + c * e * 12)), at3(a, r, 34).add(new V(c * f * 11 - s * e * 10, 0, s * f * 11 + c * e * 10)), 1.3, 1.3, { color: IRON });
      K.add(new THREE.CylinderGeometry(17, 8, 12, 4, 1, true).rotateY(Math.PI / 4 - a), { color: 0x6a655b, kind: 2, at: [x, y + 30, z] });
      K.add(new THREE.CylinderGeometry(17.4, 17.2, 1.4, 4, 1, true).rotateY(Math.PI / 4 - a), { color: YEL, at: [x, y + 36, z] });
      u(K, -22, 0, 2, 9, 8, 12, { color: 0x5a564e, kind: 2 }); for (let k = 0; k < 4; k++) u(K, -25 + k * 2, 0, 10, 1, 1.4, 11, { color: IRON }); u(K, -22, 6.2, 5, 5, 1.6, .3, { color: 0x7dffb0, glow: 1.2 });
      u(K, 19, 0, 2.6, 5, 6, 13, { color: 0xff8a3c, glow: 1.3 }); for (const k of [-4, 0, 4]) u(K, 21.6, k, 2.6, .5, 6, .8, { color: DARK });
      for (const e of [-1, 1]) u(K, 0, e * 15.4, 8.4, 30, .7, .4, { color: HUE.amber, glow: 1.3 });

      // The feed belt climbs from a hatch in the collar to the hopper, on legs, with a rail and lamps.

      const b = a + (i % 3 === 1 ? .2 : .34), A = at3(b, 194, 8), B = at3(a, r, 40), n = B.clone().sub(A), len = n.length(); n.normalize();
      const o = new V(-n.z, 0, n.x).normalize();
      K.beam(A, B, 5.4, 1.2, { color: IRON, gloss: .4 }); for (const e of [-1, 1]) { K.beam(A.clone().addScaledVector(o, e * 2.7).add(new V(0, 1, 0)), B.clone().addScaledVector(o, e * 2.7).add(new V(0, 1, 0)), .35, 1.2, { color: YEL }); }
      for (let k = 1; k < len / 18; k++) { const p = A.clone().addScaledVector(n, k * 18); for (const e of [-1, 1]) K.beam(p.clone().addScaledVector(o, e * 5).setY(HF), p.clone().addScaledVector(o, e * 2), .7, .7, { color: IRON }); K.box(p.x, p.y + 3.6, p.z, 1.6, .4, .8, { color: HUE.white, glow: 2 }); K.beam(p.clone().addScaledVector(o, 2.6), p.clone().addScaledVector(o, 2.6).add(new V(0, 3.8, 0)), .2, .2, { color: IRON }); }
      spoke(K, b, 197, 0, 0, 10, 16, 14, { color: DARK, kind: 2 }); spoke(K, b, 191.6, 0, 6, .5, 7, 9, { color: 0xffa04a, glow: .9 });
      feeds.push({ pts: [A.clone().add(new V(0, 1.5, 0)), B.clone().add(new V(0, 1.5, 0))], n: Math.round(len / 5), v: 5, loop: 1, tilt: 1 });
      lights_.push({ p: at3(a, r, 24), r: 13, rgb: [.5, .3, .13], mode: 'flicker', phase: i * 3 });
      for (let k = 0; k < 10; k++) { const h = rnd() * TAU; embers_.push({ p: at3(a, r, 21), v: [Math.cos(h) * 3, 2 + rnd() * 3, Math.sin(h) * 3], period: 2 + rnd() * 3, phase: rnd() * 5, life: 1.6, size: .3, rgb: [2.2, 1.2, .4] }); }
    }
    K.pool(x, z, 70, 1.3, [1, .5, .2]);
  });

  // The catwalks: a deck, two rails, legs and a lamp at every other post.

  for (const [r, h, n] of [[118, 27, 54], [168, 46, 72]]) for (let i = 0; i < n; i++) {
    const a0 = i / n * TAU, a1 = (i + 1) / n * TAU, q = (a, d, y) => at3(a, r + d, h + y);
    K.beam(q(a0, 0, 0), q(a1, 0, 0), 4, .5, { color: IRON, gloss: .4 });
    for (const e of [-2, 2]) { K.beam(q(a0, e, 1.5), q(a1, e, 1.5), .22, .22, { color: YEL, glow: .2 }); N.beam(q(a0, e, .8), q(a1, e, .8), .12, .12, { color: YEL }); N.beam(q(a0, e, 0), q(a0, e, 1.5), .14, .14, { color: IRON }); }
    if (i % 2) K.box(q(a0, 0, 0).x, HF + h - .9, q(a0, 0, 0).z, 1.8, .4, 1, { color: 0xffd9a0, glow: 2.4, yaw: a0 });
    if (i % 6 === 0) { K.beam(at3(a0, r, 0), q(a0, 0, 0), 1, 1, { color: IRON }); K.beam(at3(a0, r + 5, h - 6), q(a0, 0, -.3), .5, .5, { color: IRON }); }
  }
  for (const a of [.35, 2.45, 4.55]) for (let k = 0; k < 11; k++) { const e = a + k * .028; N.box(at3(e, 118, 0).x, HF + k * 2.5, at3(e, 118, 0).z, 3, .3, 3, { color: IRON, yaw: e }); }

  // The crane's ring rail stands on nine columns. A bridge turns round the tower with a ladle under it.

  for (let i = 0; i < 48; i++) { const a = i / 48 * TAU, b = (i + 1) / 48 * TAU; K.beam(at3(a, 134, 70), at3(b, 134, 70), 2, 3, { color: 0x6b655a, kind: 2 }); K.beam(at3(a, 36, 72), at3(b, 36, 72), 2.4, 2, { color: YEL }); }
  ring(9, a => { K.beam(at3(a, 134, 0), at3(a, 134, 69), 3, 3, { color: 0x4e4a43, kind: 2 }); K.beam(at3(a, 124, 60), at3(a, 134, 69), 1.4, 1.4, { color: YEL }); spoke(K, a, 134, 0, 0, 6, 3, 6, { color: HUE.hazard, kind: 7 }); }, TAU / 18);

  // Between the furnaces three ladles tip into molds, one every four seconds. Drums sort the ore by the tower, and
  // condensers along the wall hold the cold blue helium.

  const casts = [2, 5, 8].map((i, n) => {
    const a = i / 9 * TAU - .2, r = 154, p = at3(a, r, 0), o = (f, sd, h) => at3(a, r + f, h).add(new V(-Math.sin(a) * sd, 0, Math.cos(a) * sd));
    spoke(K, a, r, 0, 0, 34, 1.2, 40, { color: 0x3a362f, kind: 2 }); for (const e of [-1, 1]) { spoke(K, a, r, e * 13, 1, 3, 30, 3, { color: YEL, kind: 2 }); spoke(K, a, r, e * 13, 30, 5, 2, 5, { color: IRON }); spoke(K, a, r, e * 20, 1, 34, .5, .5, { color: HUE.hazard, glow: .3 }); }
    K.beam(o(0, -14, 32), o(0, 14, 32), 3, 3, { color: IRON, kind: 2 });
    for (let k = -2; k <= 2; k++) { spoke(K, a, r + 10, k * 7, 1.2, 9, 3.4, 5.6, { color: 0x4a453d, kind: 2 }); spoke(K, a, r + 10, k * 7, 4.5, 7.4, .3, 4, { color: [0xff8a2a, 0xe0561a, 0xa83410, 0x702008, 0x4a1a08][(k + 2 + n) % 5], glow: 1.7 - (k + 2 + n) % 5 * .3 }); }
    const phase = 12 - n * 4;
    for (const [d, k] of [[0, 1], [.7, .9], [1.4, .8], [2.1, .7], [2.8, .5]]) lights_.push({ p: o(5, 0, 9), r: 26, rgb: [.7 * k, .26 * k, .05 * k], mode: 'flash', period: 12, phase: phase - d });
    for (const d of [0, 1.2, 2.4]) lights_.push({ p: at3(a, r + 24, 44), r: 74, rgb: [.1, .036, .008], mode: 'flash', period: 12, phase: phase - d }, { p: o(8, 0, .3), r: 48, rgb: [.36, .13, .025], flat: 1, level: 1, mode: 'flash', period: 12, phase: phase - d });
    for (let k = 0; k < 60; k++) { const b = rnd() * TAU, v = 2 + rnd() * 7; embers_.push({ p: o(8, 0, 6), v: [Math.cos(b) * v, 3 + rnd() * 7, Math.sin(b) * v], period: 12, phase: phase - rnd() * 3, life: 1.6 + rnd() * 3.4, size: .34, rgb: [3.4, 1.5, .3] }); }
    return { a, p: o(0, 0, 25), q: o(7, 0, 5.4), phase };
  });
  await K.rest();
  ring(3, (_, i) => { const a = (i * 3 + 1) / 9 * TAU, o = (sd, f, h) => at3(a, 62 + f, h).add(new V(-Math.sin(a) * sd, 0, Math.cos(a) * sd)); for (const e of [-11, 11]) { spoke(K, a, 62, e, 0, 13, 7, 2.6, { color: IRON, kind: 2 }); K.drum(o(e, 0, 0).x, HF + 7, o(e, 0, 0).z, 1.4, 1.4, 2, { color: YEL }); } spoke(K, a, 62, 21, 0, 9, 13, 7, { color: GRIME, kind: 2, win: .6 }); spoke(K, a, 62, -20, 0, 14, 1.2, 9, { color: 0x6d6456, kind: 3 }); K.beam(o(-15, 0, 10), o(-24, 0, 2), 5, .8, { color: YEL }); });
  const heR = 187; for (let i = 0; i < 27; i++) { const a = (i + .5) / 27 * TAU, x = X + Math.cos(a) * heR, z = Z + Math.sin(a) * heR; if (i % 3 === 2) { spoke(K, a, heR, 0, 0, 9, 9, 15, { color: GRIME, kind: 2 }); spoke(K, a, heR - 4.7, 0, 4, .4, 3.4, 13, { color: 0x9fd8ff, glow: .9 }); spoke(K, a, heR, 0, 9, 10, .8, 16, { color: YEL }); for (const e of [-4, 1, 5]) spoke(K, a, heR - 5, e, 3.4, .3, 2.2, 1, { color: DARK }); continue; }
    K.drum(x, HF, z, 4, 3.6, 3, { seg: 14, color: IRON, kind: 2 }).drum(x, HF + 3, z, 2.6, 2.6, 17, { seg: 14, color: 0x4fb8ff, glow: .85 }).drum(x, HF + 20, z, 3.4, 2, 4, { seg: 14, color: IRON }); for (const h of [6, 11, 16]) K.drum(x, HF + h, z, 3.1, 3.1, .8, { seg: 14, color: 0x6b655a }); if (i % 3 === 0) lights_.push({ p: at3(a, heR - 6, 11), r: 19, rgb: [.12, .42, .85], mode: 'breathe', period: 5, phase: i }); K.bar(new V(x, HF + 23, z), at3(a, 168, 40), .5, { color: 0x4fb8ff, glow: .5, seg: 6 }); }
  lift(K, dark0, .16);
  await K.rest();
  const ladles = casts.map(({ a, p }) => { const m = K.part(S => { S.drum(0, -10, 0, 4.6, 6, 11, { seg: 16, color: 0x3a3631, kind: 2 }).drum(0, .4, 0, 5.4, 5.4, .6, { seg: 16, color: 0xff8a2a, glow: 3 }).drum(0, -4.6, 0, 6, 6, 1.4, { seg: 16, color: YEL }); S.box(5.4, .2, 0, 3.4, 1, 3, { color: 0x3a3631 }); for (const e of [-1, 1]) S.box(0, -1, e * 7.4, 1.6, 9, 1.4, { color: IRON }); }), g = new THREE.Group(); K.group.add(g); g.add(m); g.position.copy(p); g.rotation.y = -a; return m; });
  const streams = K.copies(S => S.drum(0, 0, 0, 1.2, .7, 1, { seg: 8, color: 0xffa23a, glow: 4.5 }), casts.map(() => new THREE.Matrix4()), { moving: true });
  const trommel = K.copies(S => { S.add(new THREE.CylinderGeometry(6.6, 6.6, 22, 16, 1, true).rotateX(Math.PI / 2), { color: 0x8d8272, kind: 2, gloss: .5 }); for (const z of [-10, -5, 0, 5, 10]) S.add(new THREE.CylinderGeometry(7.1, 7.1, .9, 16, 1, true).rotateX(Math.PI / 2), { color: YEL, at: [0, 0, z] }); for (let k = 0; k < 6; k++) { const b = k / 6 * TAU; S.box(Math.cos(b) * 6.9, Math.sin(b) * 6.9 - .5, 0, 1, 1, 21, { color: k % 2 ? 0xff9a3a : DARK, glow: k % 2 ? 1.4 : 0 }); } }, [0, 1, 2].map(() => new THREE.Matrix4()), { moving: true });
  await K.rest();
  const crane = K.part(S => {
    for (const e of [-4, 4]) S.box(85, 0, e, 104, 4, 1.8, { color: YEL, kind: 2 });
    for (let i = 0; i < 9; i++) S.box(36 + i * 12, 3.8, 0, 1, .8, 9, { color: IRON });
    S.box(92, 4, 0, 12, 4, 11, { color: GRIME, kind: 2 }).box(134, -1, 0, 5, 3, 16, { color: DARK }).box(112, -5, 6.6, 6, 5, 5, { color: 0x55524b, kind: 2 }).box(112, -3.4, 9.2, 5, 2, .3, { color: HUE.amber, glow: 1.8 });
    for (const e of [-2.6, 2.6]) S.bar(new V(92 + e, 2, 0), new V(92 + e, -27, 0), .25, { color: DARK });
    S.box(92, -28, 0, 10, 1.4, 2, { color: IRON }).drum(92, -38, 0, 4, 5, 9, { seg: 14, color: 0x3a3631, kind: 2 }).drum(92, -29.6, 0, 4.4, 4.4, .5, { seg: 14, color: 0xff7a22, glow: 3.4 }).drum(92, -34, 0, 5, 5, .8, { seg: 14, color: YEL });
    for (const x of [44, 124]) S.box(x, -.6, 0, 2, .5, 2, { color: HUE.white, glow: 4 });
    S.box(92, 8, 0, 1.4, 1.4, 1.4, { color: 0xffb030, glow: 5 });
  });
  crane.position.set(X, HF + 73, Z);

  const teeth = K.copies(S => {
    S.bar(new V(0, 0, -11.6), new V(0, 0, 11.6), 5, { color: 0x6e6a62, gloss: .6, seg: 14, open: false });
    for (let j = 0; j < 7; j++) for (let k = 0; k < 9; k++) { const a = (k + j % 2 * .5) / 9 * TAU; S.add(new THREE.BoxGeometry(2.4, 1.2, 1.6).translate(5.6, 0, 0).rotateZ(a), { color: k % 3 ? 0x8d887c : YEL, gloss: .7, at: [0, 0, (j - 3) * 3.3] }); }
  }, rollers.map(() => new THREE.Matrix4()), { moving: true }), tm = new THREE.Matrix4(), ts = new THREE.Matrix4();
  const grind = t => { rollers.forEach(([p, a, e], i) => teeth.setMatrixAt(i, tm.makeRotationY(-a).multiply(ts.makeRotationZ(-e * t * 1.6)).setPosition(p))); teeth.instanceMatrix.needsUpdate = true; crane.rotation.y = Math.sin(t * .055) * 2.6;
    casts.forEach(({ a, q, phase }, i) => { const u = (t + phase) % 12, k = THREE.MathUtils.smoothstep(u, 11.2, 12) + (1 - THREE.MathUtils.smoothstep(u, 3, 4.4)), on = u < 3.4 ? Math.min(1, u * 4, (3.4 - u) * 3) : 0; ladles[i].rotation.z = -1.05 * Math.min(1, k); streams.setMatrixAt(i, tm.makeScale(on, on ? 15.5 : 0, on).setPosition(q)); trommel.setMatrixAt(i, tm.makeRotationY(-(i * 3 + 1) / 9 * TAU).multiply(ts.makeRotationZ(t * 1.1)).setPosition(at3((i * 3 + 1) / 9 * TAU, 62, 9))); });
    streams.instanceMatrix.needsUpdate = trommel.instanceMatrix.needsUpdate = true; };

  // Seventy Henry clones in orange suits walk the lanes and the catwalks, and the belts carry their ore in.

  await K.rest();
  const loop = (r, h, n = 60) => Array.from({ length: n + 1 }, (_, i) => at3(i / n * TAU, r, h));
  const feed = train(K, S => { S.add(new THREE.IcosahedronGeometry(1.5, 0).scale(1.2, .7, 1), { color: 0x8d8272, kind: 3 }); S.add(new THREE.IcosahedronGeometry(1, 0), { color: 0x6d6456, at: [1.4, .1, 1.6] }); S.add(new THREE.IcosahedronGeometry(.8, 0), { color: 0xa09480, at: [-1.3, 0, -1.7] }); }, feeds);

  // Two rigs crawl over the panes and leave a clean strip that grays over again behind them.

  const wipers = train(K, S => {
    S.box(0, .4, 0, 13, 1.4, 4, { color: YEL, kind: 2 }).box(0, .2, 3, 14, 1, 1.2, { color: DARK }).box(0, 1.8, -.4, 5, 2.4, 2.6, { color: FOIL, kind: 2 });
    for (const x of [-5, 5]) S.box(x, 1.8, 1.6, 1, .8, .8, { color: HUE.white, glow: 5 });
    S.box(0, 4.3, -.4, .8, .8, .8, { color: HUE.red, glow: 4 });
  }, [.5, 1.9].map((a, i) => ({ pts: Array.from({ length: 15 }, (_, k) => { const b = .06 + k * .078, c = Math.cos(b) * R; return new V(X + Math.cos(a) * c, hq.top + hq.H * Math.sin(b) + 1, Z + Math.sin(a) * c); }), n: 1, v: 2.4, tilt: 1, phase: i * 90 })));
  K.pool(X, Z, 240, .9, [1, .6, .3]);

  // ---------- harvester docks ----------
  const DOCKS = [-24, -8, 8, 38, 54, 90, 106, 122, 146], parked = DOCKS.map((b, i) => dock(K, X, Z, 236, b, i + 1, i % 3 !== 1 ? [6, 8, 74, 0, 20, 60][i % 6] : null)).filter(Boolean);

  // ---------- the furnace row ----------

  const YAW = -.2, ru = Math.cos(YAW), rw = Math.sin(YAW), OX = X - 400, OZ = Z - 262;
  const wx = (u, w) => OX + ru * u - rw * w, wz = (u, w) => OZ + rw * u + ru * w;
  const G0 = (u, w) => at(wx(u, w), wz(u, w)), Q = (u, y, w) => new V(wx(u, w), y, wz(u, w));
  const box = (S, u, y, w, a, h, d, o) => S.box(wx(u, w), y, wz(u, w), a, h, d, { yaw: YAW, ...o });
  const pool = (u, w, r, k, rgb) => K.pool(wx(u, w), wz(u, w), r, k, rgb);
  const PITCH = 104, TOP = 206, FOOT = 26, RUNS = 7, REACH = 13.5, half = y => 26 - 5 * y / 215;
  const glow = { pos: [], s: [], idx: [] }, belts = [], signs = [];

  // A quad of the glow mesh from a to b, h high. s runs from 0 at the top of the zigzag to 1 at its foot.

  const strip = (a, b, h, s0, s1, seed) => {
    const d = b.clone().sub(a).normalize(), n = new V(-rw, 0, ru), up = new V().crossVectors(n, d).multiplyScalar(h / 2), i = glow.s.length / 3;
    for (const [p, k, v] of [[a, s0, -1], [b, s1, -1], [b, s1, 1], [a, s0, 1]]) { glow.pos.push(p.x + up.x * v, p.y + up.y * v, p.z + up.z * v); glow.s.push(k, v, seed); }
    glow.idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  };

  const tower = (u0, id) => {
    let g = -1e9, low = 1e9;
    for (const a of [-33, -16, 0, 16, 33]) for (const b of [-49, -33, -16, 0, 16, 33]) { const h = G0(u0 + a, b); low = Math.min(low, h); if (b > -49) g = Math.max(g, h); }
    g += 1; low -= 2;
    const L = (u, y, w) => Q(u0 + u, g + y, w), corner = (a, b, y) => L(a * half(y), y, b * half(y));
    const lv = i => lerp(TOP, FOOT, i / RUNS);

    // Plinth, legs, rings and braces. The front stays open, so the zigzag shows.

    box(K, u0, low, 0, 66, g + .5 - low, 66, { color: DARK, gloss: .3 });
    for (const a of [-1, 1]) for (const b of [-1, 1]) {
      K.beam(corner(a, b, -2), corner(a, b, 216), 3.6, 3.6, { gloss: .45, kind: 2 });
      box(K, u0 + a * 26, g, b * 26, 8, 6, 8, { color: DARK });
      box(K, u0 + a * half(14), g + 13, b * half(14), 4.4, 1.5, 4.4, { color: YEL, gloss: .2 });
      box(K, u0 + a * half(120), g + 118, b * half(120), 4.3, 5, 4.3, { color: YEL, gloss: .2 });
    }
    for (let i = 0; i <= RUNS; i++) {
      const y = lv(i), y1 = i < RUNS ? lv(i + 1) : 2;
      for (const [a, b, c, d] of [[-1, 1, 1, 1], [-1, -1, 1, -1], [-1, -1, -1, 1], [1, -1, 1, 1]]) K.beam(corner(a, b, y), corner(c, d, y), 1.5, 2.2, { gloss: .4 });
      for (const a of [-1, 1]) for (const b of [-1, 1]) K.bar(corner(a, b, y), corner(a, -b, y1), .55, { seg: 4 });
      if (i % 2) for (const a of [-1, 1]) K.bar(corner(a, -1, y), corner(-a, -1, lv(i - 1)), .5, { seg: 4 });
    }

    // The sealed chute: seven runs, a black bend at each turn.

    const bend = i => [(i % 2 ? 1 : -1) * REACH, lv(i)];
    for (let i = 0; i < RUNS; i++) {
      const [a, ya] = bend(i), [b, yb] = bend(i + 1), A = L(a, ya, 0), B = L(b, yb, 0);
      K.beam(A, B, 13, 9, { color: FOIL, gloss: .45, kind: 2 });
      const m = k => A.clone().lerp(B, k);
      for (const k of [.2, .4, .6, .8]) K.beam(m(k - .012), m(k + .012), 14.2, 10.2, { color: IRON, gloss: .5 });
      for (const w of [-1, 1]) {
        const o = new V(-rw, 0, ru).multiplyScalar(w);
        K.beam(m(.13).addScaledVector(o, 6.6), m(.87).addScaledVector(o, 6.6), .5, 4.4, { color: 0x0c0c0d, gloss: .1 });
        strip(m(.06).addScaledVector(o, 7.3), m(.94).addScaledVector(o, 7.3), 9.6, i / RUNS, (i + 1) / RUNS, id * w);

        // Wear plates lie over older wear plates.

        for (let j = 0; j < 5; j++) { const k = .14 + .16 * j + rnd() * .05, up = rnd() < .5 ? 3.3 : -3.3, c = m(k).addScaledVector(o, 6.7 + .16 * (j % 2)); c.y += up; N.beam(c, c.clone().add(m(1).sub(m(0)).normalize().multiplyScalar(3 + rnd() * 2)), .5, 1.6, { color: [IRON, HUE.chalk, 0x7a6a50][j % 3], gloss: .5 }); }
      }
    }
    for (let i = 0; i <= RUNS; i++) {
      const [a, y] = bend(i), s = Math.sign(a), o = new V(-rw, 0, ru), c = L(a, y, 0);
      K.bar(c.clone().addScaledVector(o, -7.8), c.clone().addScaledVector(o, 7.8), 6.4, { color: DARK, gloss: .5, seg: 14, open: false });
      for (const w of [-1, 1]) K.bar(c.clone().addScaledVector(o, w * 7.8), c.clone().addScaledVector(o, w * 8.3), 3.2, { color: YEL, seg: 12, open: false });
      K.beam(c, L(s * half(y), y, 0), 3, 2, { gloss: .4 });
      if (i === RUNS) continue;

      // The gas pipe of this bend runs out of the frame, down its side and forward to the header.

      const j = i >> 1, out = s * (half(0) + 5 + j * 2.6), w = 8 - j * 5;
      K.bar(L(a, y + 2, w), L(out, y + 2, w), .75, { color: FOIL, gloss: .6 });
      K.bar(L(out, y + 2.7, w), L(out, 9, w), .75, { color: FOIL, gloss: .6 });
      K.bar(L(out, 9.7, w), L(out, 9.7, 52), .75, { color: FOIL, gloss: .6 });
      for (let q = 1; q < 4; q++) N.bar(L(s * 24, y * q / 4 + 6, w), L(out, y * q / 4 + 6, w), .25, { seg: 4 });

      // A crew cabin hangs beside the bend on rubber mounts.

      const e0 = half(y) + 1.5, cu = u0 + s * e0, cw = half(y) + 4.6;
      box(K, cu, g + y - 9, cw, 9, 4.6, 4.6, { color: i % 3 ? FOIL : YEL, gloss: .3 });
      box(K, cu, g + y - 7, cw + 2.35, 7.4, 1.7, .3, { color: HUE.amber, glow: .8 });
      box(N, cu, g + y - 9.5, cw, 10, .4, 6.4, { color: IRON });
      for (const e of [-4, 4]) { N.bar(L(s * e0 + e, y - 4.4, cw), L(s * e0 + e, y - 1.4, cw), .35, { color: 0x0b0b0b }); N.bar(L(s * e0 + e, y - 1.4, cw), L(s * e0 + e * .5, y - .2, half(y)), .2, { seg: 4 }); }
      for (const h of [.6, 1.2]) N.bar(L(s * e0 - 5, y - 9 + h, cw + 3.1), L(s * e0 + 5, y - 9 + h, cw + 3.1), .06, { color: YEL, seg: 4 });
      K.lampBulb(L(s * half(y), y + 1.2, half(y)), .6);
    }

    // Hop ledges climb the front leg on alternating sides.

    for (let y = 4, k = 0; y < 205; y += 2.5, k++) { const h = half(y), e = L(h + (k % 2 ? 3 : -3), y, h + .5); N.drum(e.x, e.y, e.z, 1.5, 1.5, .25, { seg: 8, color: k % 2 ? YEL : IRON }); }

    // Shade slats stand on the sunny side of the upper frame.

    for (let y = 126; y < 204; y += 3.4) for (const w of [-10.5, 0, 10.5]) { const h = half(y) + 2.4; box(K, u0 + h, g + y, w, .4, 1.9, 9.2, { color: 0x8d8a83, gloss: 0 }); }

    // The discharge house at the foot, with two lit doors for the tray convoys.

    box(K, u0, g, 0, 42, 17, 36, { color: 0x4c4d4f, win: 1.1, kind: 2 });
    box(K, u0, g + 17, 0, 30, 5, 26, { color: IRON, kind: 2 });
    box(K, u0, g + 13, 0, 42.8, 1.5, 36.8, { color: YEL });
    for (const e of [-11, 11]) {
      box(K, u0 + e, g + .4, 18.2, 9, 8.6, 1.2, { color: DARK });
      box(K, u0 + e, g + .6, 18.95, 7, 7, .3, { color: 0xff8a3c, glow: .9 });
      box(N, u0 + e, g + 9.6, 20, 11, .5, 4, { color: YEL });
      for (let k = 0; k < 4; k++) box(N, u0 + e, g + 1.6 + k * 1.7, 19.2, 7.2, .22, .3, { color: DARK });
    }

    // The head house and its pair of sheave wheels.

    box(K, u0, g + 216, 0, 45, 3, 45, { color: DARK });
    box(K, u0, g + 219, -3, 36, 15, 30, { color: 0x505254, win: 1.5, kind: 2 });
    box(K, u0, g + 228.6, -3, 36.8, 1.8, 30.8, { color: YEL });
    box(K, u0 - 8, g + 234, -5, 14, 4, 14, { color: DARK });
    for (const w of [-9, 3]) {
      const c = L(4, 246, w), n = new V(-rw, 0, ru), g2 = new THREE.TorusGeometry(9, .8, 5, 28).rotateY(-YAW);
      K.add(g2, { gloss: .7, color: IRON, at: c });
      ring(8, a => K.bar(c, c.clone().add(L(Math.cos(a) * 9, Math.sin(a) * 9, 0).sub(L(0, 0, 0))), .25, { seg: 4 }));
      K.bar(c.clone().addScaledVector(n, -1.6), c.clone().addScaledVector(n, 1.6), 1.3, { color: YEL, open: false });
      for (const a of [-11, 11]) K.beam(L(4 + a, 233, w + 2), L(4, 246.6, w + 2), 1, 1.2, { color: YEL });
    }
    for (const a of [-1, 1]) K.lampBulb(L(a * 21, 219.2, 21), 1.5);
    for (let e = -22; e <= 22; e += 4) N.bar(L(e, 219, 22), L(e, 220.3, 22), .07, { seg: 4 });
    N.bar(L(-22, 220.3, 22), L(22, 220.3, 22), .08, { color: YEL, seg: 4 });
    signs.push([L(-8, 224.5, 12.4), 9, 9, 0, id]);
    signs.push([L(0, 8.7, 18.4), 5, 7, 0, id]);

    // The bucket hoist up the back.

    for (const a of [-9.5, -4.5, 4.5, 9.5]) K.beam(L(a, -3, -34), L(a, 224, -26), .7, 1, { color: IRON, gloss: .5 });
    for (let i = 0; i < 9; i++) K.beam(L(-10, i * 25 + 4, -34 + i * .9), L(10, i * 25 + 4, -34 + i * .9), .8, 1, {});
    box(K, u0, g + 216, -24, 24, 14, 11, { color: 0x4a4b4d, kind: 2 });
    belts.push([L(-7, -2, -35.8), L(-7, 218, -28.2), L(7, 218, -28.2), L(7, -2, -35.8)]);
    box(K, u0, low - .4, -42, 30, g + 6 - low, 14, { color: DARK, win: .7 });

    // Back ties and their anchor blocks, winches beside them.

    for (const a of [-1, 1]) { K.tie(corner(a, -1, 200), wx(u0 + a * 30, -128), wz(u0 + a * 30, -128), .3, .7); }
    K.winch(wx(u0, -122), wz(u0, -122), YAW);
    pool(u0, 34, 100, .62, [1, .46, .18]); pool(u0, -46, 60, .4);
  };
  for (let i = 0; i < 4; i++) tower((i - 1.5) * PITCH, i + 1);
  await K.rest();
  for (const [c, , h, tilt, id] of signs) K.letters(String(id), { at: c, yaw: YAW, size: h * .85, color: HUE.chalk, back: 0x17181a });
  const END = 1.5 * PITCH;
  for (const s of [-1, 1]) for (const w of [-24, 24]) K.tie(Q(s * (END + 21), G0(s * END, w) + 201, w * .88), wx(s * (END + 96), w * 1.6), wz(s * (END + 96), w * 1.6), .6, .8);
  K.letters('MELANGE', { at: Q(0, G0(0, 0) + 262, 12), yaw: YAW, size: 34, color: 0xff9a30, mode: 'lit', glow: 1.5, track: .3 });
  for (const w of [9.5]) { const y = G0(0, 0); K.beam(Q(-END - 18, y + 242, w), Q(END + 18, y + 242, w), 2.4, 2.4, { color: IRON }); K.beam(Q(-END - 18, y + 281, w), Q(END + 18, y + 281, w), 1.4, 1.4, { color: IRON }); for (let u = -END - 18; u <= END + 18; u += 38) K.bar(Q(u, y + 230, w), Q(u, y + 281, w), .7, { color: IRON }); }

  // Gas header and tanks in front of the row.

  const HU = END + 66;
  for (let u = -HU; u <= HU; u += 22) {
    const g = G0(u, 55);
    for (const w of [50.5, 59.5]) K.bar(Q(u, g - 2, w), Q(u, 0, w).setY(g + 13), .5, { seg: 5 });
    if (u < HU) for (let j = 0; j < 4; j++) K.bar(Q(u, g + 9.6 + (j === 3 ? 1 : 0), 51.5 + j * 2.4), Q(u + 22, G0(u + 22, 55) + 9.6 + (j === 3 ? 1 : 0), 51.5 + j * 2.4), j === 3 ? 1.6 : .8, { color: j === 1 ? YEL : DUST, gloss: .3, seg: 7 });
  }
  for (let i = 0; i < 5; i++) {
    const u = (i - 2) * PITCH, w = 98, g = G0(u, w), c = Q(u, g + 23, w);
    K.add(new THREE.SphereGeometry(15, 24, 14), { color: [DUST, 0x9a9184, GRIME][i % 3], gloss: .2, kind: 2, at: c });
    ring(8, a => K.bar(Q(u + Math.cos(a) * 14.6, g - 2, w + Math.sin(a) * 14.6), Q(u + Math.cos(a) * 14.6, g + 22, w + Math.sin(a) * 14.6), .6), .3);
    K.drum(c.x, g + 22.2, c.z, 16.6, 16.6, .5, { seg: 24 }).drum(c.x, g + 23.4, c.z, 15.35, 15.35, 1.5, { seg: 24, color: YEL, open: true }).drum(c.x, g + 37, c.z, 3, 2.4, 3, { seg: 12, color: DARK });
    K.bar(Q(u, g + 39, w), Q(u, g + 39, 58.7), .8, { color: DUST }).bar(Q(u, g + 39.6, 58.7), Q(u, g + 11, 58.7), .8, { color: DUST });
    K.lampBulb(Q(u, g + 40, w), .9); pool(u, w, 46, .6, [1, .78, .5]);
  }

  // ---------- the bought-out domes ----------
  // They huddle on the city side, joined by tubes to the headquarters or to their neighbor: x, z, r, joined to, style.

  const KIN = [[-300, 85, 74, -1, 0, 'SELENE ORE'], [-205, 232, 60, -1, 1, 'HADLEY DEEP'], [-62, 296, 78, -1, 0, 'TRANSLUNAR'], [80, 322, 52, -1, 2, 'BASALT & SONS'], [200, 310, 64, -1, 0, 'PICARD ORE'], [336, 176, 46, 4, 1, 'OKAFOR'],
    [-432, 178, 48, 0, 1, 'LACUS CO.'], [-338, 300, 42, 1, 2, ''], [-196, 392, 54, 2, 1, 'KEEL & ROWE'], [-20, 446, 46, 2, 2, ''], [118, 438, 60, 3, 1, 'MARE NOSTRUM'], [272, 388, 40, 4, 0, ''], [-520, 70, 38, 0, 2, ''], [-452, 316, 34, 7, 0, '']];
  // Each keeps its old house color, and its floor still shows what the company did.

  const HOUSE = [0x5a747a, 0x86523f, 0x5f7355, 0x7d7240, 0x6f5d78, 0x4c667f, 0x8a6444, 0x6a6a66, 0x4d746e, 0x82606a, 0x545f80, 0x86806a, 0x5f7f5a, 0x6a6a66], TRADE = ['cans', 'drill', 'bunks', '', 'shopfloor', 'rig', 'silo', '', 'office', '', 'drill', 'tank', '', ''];
  // Three of them were cleaned and show their work: helium canisters, bunks and a vehicle shop. CLEAR holds the glass's tint.

  const CLEAR = { 0: 0x4fb4ff, 2: 0xffb070, 4: 0x9fe0d0 }, fills = [];
  const inside = {
    cans(p, r, b) {
      for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) { if (Math.hypot(i, j) > 3.4 || !j) continue; const c = p(i * r * .22, j * r * .22 + (j > 0 ? -r * .04 : r * .04)); K.drum(c.x, c.y, c.z, r * .07, r * .07, 1.6, { seg: 12, color: IRON }).drum(c.x, c.y + r * .2, c.z, r * .072, r * .03, r * .05, { seg: 12, color: FOIL, gloss: .6 }); ring(3, a => K.box(c.x + Math.cos(a) * r * .066, c.y, c.z + Math.sin(a) * r * .066, .8, r * .2, .8, { color: 0x7a8084 }), i + j); fills.push({ c, r: r * .058, h: r * .19, f: ((i * 5 + j * 3) % 11 + 11) % 11 / 11 }); }
      for (const j of [-2, 2]) { b(0, j * r * .22, r * .3, r * 1.4, 1, 1, { color: 0x3fa8ff, glow: .8 }); } b(0, 0, .6, r * 1.6, 2, r * .1, { color: YEL, kind: 2 }); b(0, 0, r * .33, 3, 2, r * 1.5, { color: YEL, kind: 2 });
      const c = p(0, 0); lights_.push({ p: c.clone().add(new V(0, r * .2, 0)), r: r * .9, rgb: [.03, .12, .26], mode: 'breathe', period: 6 });
    },
    bunks(p, r, b) {
      for (const [q, hh] of [[.86, 3], [.62, 4], [.38, 5]]) { const n = Math.round(TAU * r * q / 5.4); for (let i = 0; i < n; i++) { if (i % 11 === 0) continue; const a = i / n * TAU, c = p(Math.cos(a) * r * q, Math.sin(a) * r * q); for (let f = 0; f < hh; f++) { const on = rnd() < .62; K.box(c.x, c.y + f * 3.4, c.z, 4.6, 3, 6, { color: 0x8d8272, kind: 2, glow: .13, yaw: K.face(c.x - p(0, 0).x, c.z - p(0, 0).z) }); const o = 3.1 / Math.hypot(c.x - p(0, 0).x, c.z - p(0, 0).z), z0 = p(0, 0); for (const e of [-1, 1]) K.box(c.x + (c.x - z0.x) * o * e, c.y + f * 3.4 + .8, c.z + (c.z - z0.z) * o * e, 3.4, 1.5, .3, { color: on ? [HUE.amber, 0xffd9a0, 0xff8a6a, 0x8fd0ff][(i + f) % 4] : DARK, glow: on ? .9 : 0, yaw: K.face(c.x - z0.x, c.z - z0.z) }); } } }
      const c = p(0, 0); K.drum(c.x, c.y, c.z, r * .2, r * .2, 5, { seg: 18, color: 0xffb466, glow: .7 }).drum(c.x, c.y + 5, c.z, r * .23, r * .12, 3, { seg: 18, color: YEL });
    },
    shopfloor(p, r, b) {
      inside.rig(p, r, b); for (const [u, w] of [[-.42, -.3], [0, .3], [.42, -.3]]) { const c = p(u * r, w * r).add(new V(3, 8, 2)); lights_.push({ p: c, r: 11, rgb: [1.2, 1.9, 3.1], mode: 'spark', period: 2.7, phase: u * 9 + w }); for (let k = 0; k < 14; k++) { const a = rnd() * TAU, v = 1 + rnd() * 3; embers_.push({ p: c, v: [Math.cos(a) * v, rnd() * 3, Math.sin(a) * v], period: 2.7, phase: u * 9 + w - rnd() * .9, life: 1 + rnd() * 1.6, size: .3, rgb: [3.2, 2, .9] }); } }
      for (let i = 0; i < 9; i++) b((i - 4) * r * .16, 0, 0, r * .09, 2 + i % 3 * 2, r * .08, { color: [0x8a4a32, 0x5d6f7c, 0xa9a59c][i % 3], kind: 2 });
    },
    silo(p, r, b) { for (let i = 0; i < 7; i++) { const a = i * TAU / 6, q = i ? r * .46 : 0, h = r * (i ? .3 : .42), c = p(Math.cos(a) * q, Math.sin(a) * q); K.drum(c.x, c.y, c.z, r * .15, r * .15, h, { seg: 14, color: i % 2 ? 0x9a9184 : DUST, kind: 2, win: .3 }).drum(c.x, c.y + h, c.z, r * .15, r * .04, r * .08, { seg: 14, color: IRON }).drum(c.x, c.y + h * .7, c.z, r * .156, r * .156, 1, { seg: 14, open: true, color: HUE.amber, glow: 1.6 }); } b(0, 0, r * .4, r * 1.1, 1.2, 2.4, { color: YEL }); b(0, 0, r * .4, 2.4, 1.2, r * 1.1, { color: YEL }); },
    drill(p, r, b) { for (const k of [-1, 0, 1]) { const h = r * (k ? .36 : .5), c = p(k * r * .42, k * k * r * .1); K.lattice(c, c.clone().add(new V(0, h, 0)), { w: r * .08, r: .3, color: YEL }); K.bar(c, c.clone().add(new V(0, h, 0)), .8, { color: FOIL, gloss: .8 }); K.drum(c.x, c.y, c.z, r * .13, r * .1, 4, { seg: 12, color: DARK }); K.drum(c.x, c.y + 4, c.z, r * .1, r * .1, .5, { seg: 12, color: 0xff8a2e, glow: 1.8 }); K.box(c.x, c.y + h, c.z, 4, 3, 4, { color: IRON, win: 1.2 }); } for (let i = 0; i < 8; i++) b(-r * .5 + i * r * .13, r * .5, 0, 1.2, 1.4, r * .3, { color: FOIL, gloss: .7 }); },
    office(p, r, b) { for (let t = 0; t < 4; t++) { const c = p(0, 0), q = r * (.72 - t * .16), h = r * .1; K.drum(c.x, c.y + t * h, c.z, q, q, h * .86, { seg: 20, color: 0x8d8472, kind: 2 }).drum(c.x, c.y + t * h + h * .25, c.z, q + .15, q + .15, h * .42, { seg: 20, open: true, color: HUE.amber, glow: .75 }).drum(c.x, c.y + t * h + h * .86, c.z, q + .8, q + .8, .7, { seg: 20, color: YEL }); ring(20, a => { const o = q + .3; K.box(c.x + Math.cos(a) * o, c.y + t * h, c.z + Math.sin(a) * o, .8, h * .8, .8, { color: DARK, yaw: a }); }); } },
    tank(p, r, b) { for (let i = 0; i < 6; i++) { const c = p((i % 3 - 1) * r * .42, (i / 3 | 0 ? 1 : -1) * r * .26), q = r * .16; K.add(new THREE.SphereGeometry(q, 16, 10), { color: i % 2 ? 0xa39c8c : DUST, kind: 2, gloss: .3, at: [c.x, c.y + q + 3, c.z] }); K.drum(c.x, c.y + q + 2.6, c.z, q * 1.04, q * 1.04, .8, { seg: 16, open: true, color: 0x7dffb0, glow: 1 }).drum(c.x, c.y, c.z, q * .7, q * .8, 5, { seg: 12, color: IRON }); } for (const e of [-1, 1]) b(0, e * r * .26, r * .36, r * 1.1, 1.2, 1.2, { color: FOIL }); },
    rig(p, r, b) { for (let i = 0; i < 6; i++) { const u = (i % 3 - 1) * r * .42, w = (i / 3 | 0 ? 1 : -1) * r * .3; b(u, w, 1.6, 7, 4, 12, { color: YEL, kind: 2 }); b(u, w, 0, 9, 2.4, 13, { color: DARK }); b(u, w + 3, 5.6, 5, 2.6, 4, { color: FOIL, win: 1.6 }); for (const e of [-2.4, 2.4]) b(u + e, w + 6.2, 3, 1, 1, .4, { color: HUE.white, glow: 3 }); } b(0, 0, r * .34, r * 1.2, 1.6, 2, { color: YEL }); b(r * .2, 0, r * .28, 4, 3, 4, { color: IRON, win: 1.4 }); },
  };
  for (const [i, [dx, dz, r, to, style, name]] of KIN.entries()) {
    await K.rest();
    const x = X + dx, z = Z + dz, y = at(x, z) - .4, dead = i === 7 || i === 13, collar = r * (style === 2 ? .3 : .16), face = K.face(dx * .4 + 60, 300);
    if (style === 2) {
      K.dome(x, z, r, { type: 'geo', h: .55, poor: true, color: 0x7d7568, collar, locks: 1, ring: dead ? 0 : 1.1, win: dead ? 0 : .7 });
      for (const [u, w] of [[.2, .1], [-.15, .2], [.05, -.25]]) K.drum(x + u * r, y + collar + r * .5, z + w * r, 2.4, 2, 5, { seg: 10, color: IRON });
    } else {
      K.drum(x, y, z, r * 1.06, r * 1.01, collar + .5, { seg: 36, color: style ? DUST : 0x8f8675, kind: 5, win: dead ? 0 : .8 });
      K.drum(x, y + collar - 1.2, z, r * 1.022, r * 1.022, .8, { seg: 36, open: true, color: YEL, glow: dead ? 0 : 1, kind: 6 });
      const clear = CLEAR[i]; if (clear) K.glass(x, z, r, { h: .48, y: y + collar - 1.4, collar: 1.6, ribs: 14, rings: 2, tint: clear, glow: .5, ribGlow: .2, ribColor: 0x6b655a, win: 0 }); else smoke.push({ x, z, r, h: style ? .62 : .48, y: y + collar, glow: dead ? 0 : .5, seed: .5 });
      const H = r * (style ? .62 : .48), n = style ? 10 : 14;
      if (!clear) for (let k = 0; k < n; k++) for (let j = 0; j < 5; j++) { const a = k / n * TAU, q = e => { const b = e / 5 * 1.45; return new V(x + Math.cos(a) * r * 1.008 * Math.cos(b), y + collar + H * 1.01 * Math.sin(b), z + Math.sin(a) * r * 1.008 * Math.cos(b)); }; K.beam(q(j), q(j + 1), style ? 1.5 : 1, .9, { color: 0x4a463f, gloss: .4 }); }
      K.drum(x, y + collar + H * .985, z, r * .17, r * .11, r * .09, { seg: 10, color: IRON, kind: 2 });

      // The floor stands at the top of the collar, so the glass shows what is on it.

      const cf = Math.cos(face), sf = Math.sin(face), p = (u, w) => new V(x + cf * u - sf * w, y + collar - 1, z + sf * u + cf * w);
      K.drum(x, y + collar - 2, z, r * .98, r * .98, 1, { seg: 30, color: dead ? 0x24221e : 0x5a5246, kind: 2, glow: dead ? 0 : .12 });
      await K.rest();
      if (!dead) { inside[TRADE[i]]?.(p, r, (u, w, h, a, b, d, o) => { const q = p(u, w); K.box(q.x, q.y + h, q.z, a, b, d, { yaw: face, ...o }); }); for (let k = 0; k < 6; k++) { const a = k / 6 * TAU, q = p(Math.cos(a) * r * .8, Math.sin(a) * r * .8); K.box(q.x, q.y, q.z, .4, 6, .4, { color: IRON }).box(q.x, q.y + 6, q.z, 2, .5, 2, { color: HUE.white, glow: 2.4 }); } }
    }

    // A sign wall stands on the collar in the old house color. The big name on it has faded, and dust has taken the rest.

    if (name) {
      const rr = r * 1.05, hh = r * .3, half = Math.min(.95, name.length * hh * .36 / rr + .1), y0 = y + collar - .5, dir = (a, q, h) => new V(x - Math.sin(face + a) * q, h, z + Math.cos(face + a) * q);
      K.add(new THREE.CylinderGeometry(rr, rr, hh, 24, 1, true, -half, half * 2).rotateY(-face), { color: HOUSE[i], kind: 9, glow: .26, at: [x, y0 + hh / 2, z] });
      for (const h of [0, hh]) K.add(new THREE.CylinderGeometry(rr + .4, rr + .4, 1, 24, 1, true, -half, half * 2).rotateY(-face), { color: h ? HOUSE[i] : IRON, glow: h ? .5 : 0, at: [x, y0 + h, z] });
      K.letters(name, { at: dir(0, rr + .5, y0 + hh / 2), yaw: face, size: hh * .56, color: 0xb3a994, glow: .12, around: rr + .5 });
      for (let k = 0; k <= 6; k++) { const a = (k / 3 - 1) * half; K.beam(dir(a, rr - .4, y0 + hh), dir(a, rr - hh * .7, y0 + 1), .8, .8, { color: IRON }); if (k % 2) { const q = dir(a, rr + 2.4, y0 + hh + 1.6); K.beam(dir(a, rr, y0 + hh), q, .3, .3, { color: IRON }); K.box(q.x, q.y, q.z, 2, .5, 1, { color: HUE.white, glow: dead ? 0 : 2.4, yaw: face + a }); } }
    }

    await K.rest();

    // Dust drifts against the foot, an ochre band runs round the wall, and stencils number the bays.

    for (let k = 0; k < 5; k++) { const a = rnd() * TAU, q = r * 1.07; heap(K, x + Math.cos(a) * q, z + Math.sin(a) * q, r * (.12 + rnd() * .12), r * (.04 + rnd() * .05), 0x857c6e); }
    K.drum(x, y + collar * .1, z, r * 1.062, r * 1.056, collar * .16, { seg: 36, open: true, color: YEL, glow: .1 });
    for (let k = 1; k < 8; k++) { const a = face + k / 8 * TAU, q = r * 1.045; K.letters(`${i + 1}${'ABCDEFG'[k - 1]}`, { at: new V(x - Math.sin(a) * q, y + collar * .62, z + Math.cos(a) * q), yaw: a, size: collar * .3, color: 0xd8c9a0, glow: .1 }); }

    // The new owner's mark is lit on the collar below.

    const R1 = r * 1.06 + .35;
    const nh = Math.min(collar * .55, r * .15), slip = 0, f2 = face - slip;
    if (!dead) K.letters('2M', { at: new V(x - Math.sin(f2) * R1 * 1.012, y + collar * .52, z + Math.cos(f2) * R1 * 1.012), yaw: f2, size: collar * .72, color: 0xffa63c, mode: 'lit', glow: 1.7 });
    K.beacon(new V(x, y + collar + r * .64 + 3, z), dead ? HUE.ruby : HUE.amber, { size: 1.1, mode: 'blink', phase: i * .13 });
    const [ox, oz, or] = to < 0 ? [X, Z, R * 1.05] : [X + KIN[to][0], Z + KIN[to][1], KIN[to][2]], d = Math.hypot(ox - x, oz - z);
    if (d > or + r) { const e = a => [x + (ox - x) * a / d, z + (oz - z) * a / d]; K.tube([e(r * .97), e(d - or * .98)], 4.2, { color: 0x9d9484, kind: 5, windows: !dead, nodes: false, band: dead ? 0 : 1 }); }
    if (!dead) K.pool(x + dx / 14, z + r * .7, r * 1.7, .75, [1, .7, .4]);
    if (i % 3 === 0) K.crew(x, z, { x, z, y, top: y + collar, apex: y + collar + r * .5, r, H: r * .5 }, { n: 4 });
  }

  // ---------- refinery stacks ----------

  const SX = X + 452, SZ = Z + 40;
  [[0, 0, 9, 128], [30, 14, 7, 104], [-26, 22, 11, 74], [18, -30, 6, 146], [48, -16, 9, 88], [-12, -36, 12, 56], [60, 26, 13, 46], [-46, -10, 8, 92], [2, 44, 13, 40]].forEach(([dx, dz, r, h], i) => {
    const x = SX + dx, z = SZ + dz, y = at(x, z) - 1;
    K.drum(x, y, z, r * 1.25, r, h * .16, { seg: 14, color: DARK, kind: 2 }).drum(x, y + h * .16, z, r, r * .82, h * .84, { seg: 14, color: [DUST, GRIME, 0x958c7d][i % 3], kind: 2, gloss: .2 });
    for (let k = 1; k * 18 < h; k++) { const rr = r * lerp(1, .82, k * 18 / h); K.drum(x, y + k * 18, z, rr + 2.6, rr + 2.6, .7, { seg: 14, color: IRON }); if (k % 2) K.drum(x, y + k * 18 + .9, z, rr + .4, rr + .4, 1.1, { seg: 14, open: true, color: HUE.amber, glow: 1.5 }); }
    K.drum(x, y + h - 2, z, r * .9, r * .9, 3, { seg: 14, color: YEL });
    if (h > 80) { K.beacon(new V(x, y + h + 4, z), HUE.ruby, { size: 1.6, mode: 'pulse', phase: i * .2 }); K.drum(x, y + h + 1, z, r * .5, r * .42, 1.4, { seg: 12, color: 0xff7a2a, glow: 2.4 }); }
    if (i) K.beam(new V(x, y + 24 + i * 3, z), new V(SX, y + 24 + i * 3, SZ), 2.2, 2.2, { color: DUST });
  });
  for (const [dx, dz, h] of [[0, 0, 128], [30, 14, 104], [18, -30, 146], [-46, -10, 92]]) {
    const p = new V(SX + dx, at(SX + dx, SZ + dz) + h + 2, SZ + dz); lights_.push({ p, r: 20, rgb: [1, .36, .07], mode: 'flicker', phase: h });
    for (let k = 0; k < 26; k++) embers_.push({ p, v: [(rnd() - .5) * 3, 6 + rnd() * 6, (rnd() - .5) * 3], period: 8, phase: k / 26 * 8, life: 6 + rnd() * 2, size: k % 2 ? 7 : .5, rgb: k % 2 ? [.1, .045, .015] : [2.6, .9, .16] });
  }
  for (const b of DOCKS) { const [x, z] = polar(b * DEG, 290); lights_.push({ p: P(x, 12, z), r: 40, rgb: [.2, .11, .04], mode: 'breathe', period: 7, phase: b, wander: [22, 22] }); }
  K.pool(SX, SZ, 130, 1.3, [1, .62, .3]); K.pool(SX + 30, SZ + 60, 90, .7);

  // ---------- conveyors and heaps ----------

  const lines = [[22.5, 214, 3360], [77.5, 214, 3360], [-42.5, 480, 3360], [133, 260, 3360]].map(([b, r0, r1], i) => conveyor(K, A2(b, r0), A2(b, r1), 30, { h1: 13, step: 56, lamps: 4 }));
  for (const [b, rs] of [[22.5, [900, 1900, 3380]], [77.5, [1100, 2300, 3380]], [-42.5, [1300, 2500, 3380]], [133, [1500, 3380]]]) for (const r of rs) {
    const p = A2(b, r), yaw = b * DEG;
    K.box(p.x, p.y - 1, p.z, 24, 34, 30, { color: GRIME, kind: 2, win: 1, yaw }).box(p.x, p.y + 33, p.z, 27, 2.4, 33, { color: YEL, yaw }).box(p.x, p.y - 1, p.z, 34, 8, 44, { color: DUST, kind: 5, yaw });
    await K.rest();
    K.beacon(new V(p.x, p.y + 40, p.z), HUE.emerald, { size: 2, mode: 'pulse', phase: r / 900 }); K.pool(p.x, p.z, 130, .9, [1, .74, .46]);
    if (r > 3000) heap(K, ...polar(b * DEG + .03, r - 30), 52); else heap(K, ...polar(b * DEG + 62 / r, r + 20), 40);
  }
  for (const [b, r, s] of [[14, 420, 62], [-2, 470, 44], [31, 500, 50], [68, 560, 70], [84, 480, 46], [100, 610, 58], [-22, 520, 54], [118, 560, 40], [64, 440, 36]]) heap(K, ...polar(b * DEG, r), s);

  // The gallery that takes full canisters to the breech of the launch track.

  const bx1 = TRACK.from[0] + 82, bz1 = TRACK.from[1] + 11;
  lines.push(conveyor(K, P(wx(-END - 40, 20), 0, wz(-END - 40, 20)), P(bx1, 0, bz1), 16, { w: 7, step: 44 }));

  // ---------- bunkers, the road and the station ----------

  for (const [dx, dz, w, h, d, b, win] of [[430, 260, 60, 13, 34, 120, .9], [505, 172, 44, 11, 30, 100, .7], [390, 340, 50, 12, 30, 140, .8], [345, 470, 64, 14, 36, 150, .9], [205, 520, 52, 11, 30, 170, .7], [70, 548, 70, 15, 38, 180, 1], [-80, 556, 46, 11, 30, 188, .7], [-226, 510, 60, 13, 34, 205, .9], [-352, 412, 46, 12, 30, 215, 0], [-600, 160, 46, 12, 30, 262, .8], [-592, -20, 58, 13, 32, 275, .8], [560, -70, 54, 13, 32, 82, .8], [250, 610, 40, 10, 26, 160, .6], [-560, 390, 48, 12, 28, 230, .7]])
    bunker(K, X + dx, Z + dz, w, h, d, b * DEG + Math.PI, { win, color: [DUST, 0x7a7266, 0x908778][Math.abs(dx) % 3] });

  // The station faces Haas-Bioroid and Lunacent: a platform between two locks, joined to the nearest dome.

  const [sx, sz] = polar(243 * DEG, 676), sf = K.face(sx - X, sz - Z), sg = Math.max(at(sx, sz), at(sx - 20, sz + 40), at(sx + 20, sz - 40)), along = [Math.cos(sf), Math.sin(sf)];
  K.box(sx, sg - 3, sz, 96, 5, 26, { color: DUST, kind: 5, yaw: sf }).box(sx, sg + 2, sz, 97, .6, 27, { color: YEL, yaw: sf }).box(sx, sg + 2.7, sz, 60, 7, 14, { color: GRIME, kind: 2, win: 1.6, yaw: sf }).box(sx, sg + 9.7, sz, 82, 1, 25, { color: DUST, kind: 5, yaw: sf });
  for (const k of [-1, 1]) K.lock(sx + along[0] * 40 * k, sz + along[1] * 40 * k, sf, { s: 1.4, color: 0x9d9484, y: sg + 2 });
  K.letters('MELANGE', { at: new V(sx - Math.sin(sf) * 12.8, sg + 13.4, sz + Math.cos(sf) * 12.8), yaw: sf, size: 5, color: 0xffa63c, mode: 'lit', glow: 2, track: .2 });
  K.tube([[sx - (sx - X) * .02, sz - (sz - Z) * .02], [X - 470, Z + 196]], 4.2, { color: 0x9d9484, kind: 5, windows: true, nodes: false }); K.pool(sx, sz, 90, 1);

  // Lamp masts line the haul road round the domes and out past the row to the launch track.

  const mast = (x, z, h = 20) => { const g = at(x, z); K.bar(new V(x, g - 1, z), new V(x, g + h, z), .4, { color: IRON, seg: 5, px: 1 }); K.box(x, g + h, z, 3.4, .7, 1.6, { color: HUE.white, glow: 3.4 }); K.pool(x, z, 60, .5, [1, .8, .54]); };
  const TL = Math.hypot(TRACK.to[0] - TRACK.from[0], TRACK.to[1] - TRACK.from[1]), TX = (TRACK.to[0] - TRACK.from[0]) / TL, TZ = (TRACK.to[1] - TRACK.from[1]) / TL, by = (s, off = -118) => [TRACK.from[0] + TX * s - TZ * off, 0, TRACK.from[1] + TZ * s + TX * off];
  const road = pts => { for (let i = 0; i < pts.length - 1; i++) { const A = pts[i], B = pts[i + 1], n = Math.max(1, Math.round(A.distanceTo(B) / 45)); for (let k = 0; k < n; k++) { const q = e => { const v = A.clone().lerp(B, e); return v.setY(at(v.x, v.z) - .1); }; K.beam(q(k / n), q((k + 1) / n + .02), 15, 1.2, { color: 0x7a746a, kind: 3, gloss: 0 }); } } };
  const bend = b => polar(b * DEG, 640 + 26 * Math.sin(b * .09) + 12 * Math.sin(b * .31));
  road(Array.from({ length: 88 }, (_, i) => P(bend(118 + i * 2)[0], 0, bend(118 + i * 2)[1])));
  for (let b = 122, k = 0; b < 292; k++, b += [9, 13, 10, 16][k % 4]) { const [x, z] = bend(b); mast(x + 10, z + 4); }
  road([P(X - 612, 0, Z - 60), P(lerp(X - 600, bx1, .5), 0, lerp(Z - 120, bz1 + 60, .5)), P(...by(-90)), P(...by(20)), P(...by(180)), P(...by(345))]);
  for (const s of [-60, 40, 130, 220, 310]) { const [x, , z] = by(s, -130); mast(x, z, 16); }
  for (let i = 1; i < 8; i++) mast(lerp(X - 600, bx1 - 20, i / 8), lerp(Z - 100, bz1 + 74, i / 8));
  for (let i = 0; i < 18; i++) { const b = (118 + rnd() * 170) * DEG, r = 575 + rnd() * 110, x = X + Math.sin(b) * r, z = Z - Math.cos(b) * r; K.box(x, at(x, z) - .4, z, 7 + rnd() * 8, 2.6 + rnd() * 2.6, 3, { color: [YEL, DUST, IRON][i % 3], yaw: rnd() * 3, kind: 2 }); }

  // ---------- close detail ----------

  const suit = (S, x, z, y = at(x, z)) => { const yaw = rnd() * TAU; S.box(x, y, z, .6, .9, .4, { color: 0xb9b0a0, yaw }).box(x, y + .9, z, .75, .75, .5, { color: YEL, yaw }).add(new THREE.IcosahedronGeometry(.3, 0), { color: HUE.amber, glow: 1.2, at: [x, y + 1.9, z] }); };
  for (let i = 0; i < 40; i++) { const [x, z] = polar((DOCKS[i % 9] + (rnd() - .5) * 9) * DEG, 268 + rnd() * 60); suit(N, x, z); }
  for (const b of DOCKS) for (let k = 0; k < 4; k++) { const [x, z] = polar((b + 6.5) * DEG, 262 + k * 9); N.box(x, at(x, z) - .2, z, 4, 2.4 + (k % 2) * 2, 4, { color: [YEL, FOIL, GRIME][k % 3], yaw: b, kind: 2 }); }

  // ---------- light, dust and motion ----------

  const uni = { ...K.light, uFar: { value: 0 } };
  {
    const g = new THREE.BufferGeometry();
    attr(THREE, g, 'position', glow.pos, 3); attr(THREE, g, 'aS', glow.s, 3); g.setIndex(glow.idx);
    loose(K, g, new THREE.ShaderMaterial({
      uniforms: uni, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: 'attribute vec3 aS; varying vec3 vS; void main() { vS = aS; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec3 vS; uniform float uTime, uFar;
        float h1(float n) { return fract(sin(n * 91.7) * 4375.5); }
        float n1(float x) { float i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(h1(i), h1(i + 1.), f); }
        void main() {
          float s = vS.x, v = abs(vS.y), run = s * 60. - uTime * .55 + vS.z * 17.;
          float heat = smoothstep(.02, 1., s), clump = .5 + .75 * n1(run) * (.6 + .6 * n1(run * 3.7));
          vec3 c = mix(vec3(.16, .006, .001), vec3(1.1, .1, .012), smoothstep(.05, .5, s));
          c = mix(c, vec3(2.1, .56, .07), smoothstep(.45, 1., s)) * clump;
          float px = fwidth(s * 7. * 11.), f = fract(s * 77.), pane = mix(1., step(.09, f) * step(f, .91), 1. - smoothstep(.12, .5, px));
          float slit = 1. - smoothstep(mix(.36, .8, uFar), mix(.4, .95, uFar) + fwidth(v), v), spill = pow(max(1. - v, 0.), 2.) * .22;
          gl_FragColor = vec4(c * (slit * pane + spill) * mix(1., 2.6, uFar), 1.);
        }`,
    }));
  }
  smoked(K, smoke);
  await K.rest();
  ore(K, lines);
  haze(K, [
    ...[-156, -52, 52, 156].flatMap(u => [[wx(u, 30), wz(u, 30), 26, 60, .55, .8], [wx(u, -40), wz(u, -40), 60, 85, .3, .3]]),
    ...DOCKS.map(b => [...polar(b * DEG, 285), 16, 48, .42, .35]),
    [SX, SZ, 40, 80, .5, .6], [SX + 40, SZ + 40, 24, 70, .4, .3], ...[14, -22, 31, 68, 100].map(b => [...polar(b * DEG, 480), 28, 80, .4, .12]),
    [X - 180, Z + 330, 18, 90, .28, .25], [X + 60, Z + 390, 18, 100, .28, .25], [X + 260, Z + 330, 16, 90, .25, .2], [X - 400, Z + 230, 18, 90, .28, .2],
    [X - 60, Z + 40, 60, 80, .2, .7], [X + 80, Z - 50, 56, 80, .2, .7], [X + 30, Z + 90, 40, 70, .2, .7],
  ]);
  const drive = await fleet(K, [
    ...echelon(X, Z, 1010, -12, 2, { amp: 200, lag: 20 }), ...echelon(X, Z, 1560, 8, 2, { amp: 240, lag: 130 }), ...echelon(X, Z, 2500, -20, 2, { lag: 260 }), ...echelon(X, Z, 3380, 2, 2, { lag: 60 }),
    ...echelon(X, Z, 1080, 50, 2, { amp: 230, lag: 90 }), ...echelon(X, Z, 2000, 42, 2, { lag: 310 }), ...echelon(X, Z, 3380, 58, 2, { lag: 170 }),
    ...echelon(X, Z, 980, 104, 2, { amp: 220, lag: 210 }), ...echelon(X, Z, 1700, 112, 2, { lag: 30 }), ...echelon(X, Z, 3380, 104, 2, { lag: 120 }),
  ], parked);

  const M4 = () => new THREE.Matrix4(), buckets = K.copies(S => S.box(0, 0, 0, 4, 2.8, 3, { color: IRON, gloss: .4 }).box(0, 2.6, 0, 4.4, .5, 3.4, { color: YEL }), Array.from({ length: belts.length * 40 }, M4), { moving: true });
  const m = M4(), q0 = new THREE.Quaternion().setFromAxisAngle(new V(0, 1, 0), -YAW), one = new V(1, 1, 1), c = new V();
  const hoist = t => {
    for (let i = 0; i < belts.length; i++) for (let k = 0; k < 40; k++) {
      const [p0, p1, p2, p3] = belts[i], f = (k / 40 + t * .0085 + i * .013) % 1;
      if (f < .48) c.lerpVectors(p0, p1, f / .48); else if (f < .5) c.lerpVectors(p1, p2, (f - .48) / .02); else if (f < .98) c.lerpVectors(p2, p3, (f - .5) / .48); else c.lerpVectors(p3, p0, (f - .98) / .02);
      buckets.setMatrixAt(i * 40 + k, m.compose(c, q0, one));
    }
    buckets.instanceMatrix.needsUpdate = true;
  };
  const crowd = train(K, S => figure(S, { suit: 0xd4682a, trim: 0xe8a23a, lamp: 5 }), [
    { pts: loop(104, .1), n: 10, v: 1.7, loop: 1, hop: .3 }, { pts: loop(172, .1), n: 12, v: 1.4, loop: 1, hop: .3 },
    { pts: loop(121.6, .1), n: 14, v: 1.6, loop: 1, hop: .3 }, { pts: loop(177.6, .1).reverse(), n: 14, v: 1.5, loop: 1, hop: .3 }, { pts: loop(118, 27.4), n: 8, v: 1.2, loop: 1, hop: .12 }, { pts: loop(168, 46.4, 72).reverse(), n: 8, v: 1.3, loop: 1, hop: .12 }, { pts: loop(60, .1), n: 6, v: 1.4, loop: 1, hop: .3 },
  ]);
  const sparks = embers(K, embers_), glare = glows(K, lights_);

  // Helium climbs in the canisters. A full one empties and starts again.

  const level = K.copies(S => S.drum(0, 0, 0, 1, 1, 1, { seg: 10, color: 0x2f9cff, glow: .75 }), fills.map(() => M4()), { moving: true });
  const fill = t => { fills.forEach(({ c: p, r, h, f }, i) => { const u = (t / 15 + f) % 1, k = u < .86 ? u / .86 : (1 - u) / .14; level.setMatrixAt(i, m.makeScale(r, Math.max(.02, k) * h, r).setPosition(p.x, p.y + 1.6, p.z)); }); level.instanceMatrix.needsUpdate = true; };
  drive(0); hoist(0); grind(0); fill(0);

  return {
    update(t, dt, cam, d) {
      uni.uFar.value = THREE.MathUtils.smoothstep(d, 1200, 5000);
      drive(t);
      buckets.visible = d < 3500;
      if (buckets.visible) hoist(t);
      sparks.visible = glare.visible = d < 2600;
      if (crane.visible = teeth.visible = streams.visible = trommel.visible = d < 1900) grind(t);
      if (level.visible = d < 2600) fill(t);
      feed(t, d < 1700); wipers(t, d < 3000); crowd(t, d < 1000);
    },
  };
}
