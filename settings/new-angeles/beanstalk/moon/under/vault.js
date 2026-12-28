// The window into Haas-Bioroid's processor vault. The loop runs past the shaft under the R&D dome, and the rock between
// them is a hall where technicians tend the vault: consoles at the rail, cradles with new bioroids, and the shaft beyond
// with its core, landings and drones. land/hbrd.js builds the shaft and cuts its wall where pass() says. All shapes and
// names are INVENTED.

import { PLAN, SITES } from '../layout.js';
import { ridesOf, routePath } from '../ride-path.js';
import { live, air } from '../land/arena.js';
import { stand } from '../kit.js';
import { pack } from '../solid.js';

const { PI, abs, atan2, cos, floor, hypot, min, sin, sqrt } = Math, TAU = PI * 2;
const lerp = (a, b, k) => a + (b - a) * k, rgb = (r, g, b) => [r, g, b];

// The shaft: its radius, its depth under HB's floor and the floors of its landings, from the floor down.

export const SHAFT = { x: SITES.hbrd.x, z: SITES.hbrd.z - 60, r: 50, deep: 78, landings: [-8, -23, -38, -53, -68] };

// The hall runs HALF meters each way along the track and BETA radians each way round the shaft. Its floor and ceiling
// are heights over the tube's center.

const HALF = 42, BETA = .84, FLOOR = -3.4, TOP = 8;
export const OPEN = { len: HALF * 2, sides: 'right', lo: -2.6, hi: 4.6, glass: false, frame: false };

// Where the loop passes the shaft, or null when it passes too near, too far, too high, too low or on the wrong side:
//   c       the tube center's height at the anchor     Y        HB's floor
//   lo, hi  the hall's floor and ceiling               path, s  the loop and the anchor's place on it
//   p(a, r, y)      a point round the shaft: a in radians from the anchor in the direction of travel
//   rail(t, l, y)   a point along the track: t from -1 to 1, l meters to the shaft's side

const passes = new WeakMap();
export function pass(at) {
  if (!passes.has(at)) passes.set(at, find(at));
  return passes.get(at);
}
function find(at) {
  const ride = ridesOf(PLAN).find(r => r.hints?.some(h => h.kind === 'vault'));
  if (!ride) return null;
  const path = routePath(ride, at, []), h = path.hints.find(q => q.kind === 'vault'), { x, z } = SHAFT, dx = h.x - x, dz = h.z - z, dist = hypot(dx, dz);
  const Y = at(x, z) + 1.4, c = h.y, lo = c + FLOOR, hi = c + TOP, side = h.dir[2] * dx - h.dir[0] * dz > 0 ? 1 : -1;
  if (dist < 58 || dist > 80 || side !== h.side || lo < Y - SHAFT.deep + 6 || hi > Y - 12) return null;
  const a0 = atan2(dx, dz), way = cos(a0) * h.dir[0] - sin(a0) * h.dir[2] > 0 ? 1 : -1;
  return {
    c, Y, lo, hi, path, s: h.s, a0, way, beta: BETA,
    p: (a, r, y) => [x + sin(a0 + way * a) * r, y, z + cos(a0 + way * a) * r],
    rail(t, l, y) { const q = path.sample(h.s + t * HALF), L = hypot(q.dir[0], q.dir[2]) * side; return [q.x - q.dir[2] / L * l, y, q.z + q.dir[0] / L * l]; },
    dy: t => path.sample(h.s + t * HALF).y,
  };
}

// The vault's light. The core lights what faces it, the hall has lamps of its own, and seen from below ground the shaft
// fills with violet haze.

const HEAD = 'uniform vec3 uVault;', LIGHT = `
  {
    vec3 q = vWP - uVault, n = normalize(vWN) * (gl_FrontFacing ? 1. : -1.); float r = length(q.xz), d = distance(cameraPosition, vWP), down = step(cameraPosition.y, uVault.y - 5.);
    float beat = .7 + .6 * exp(-5. * fract(uTime / 7. - (q.y + 78.) / 160.)), hall = smoothstep(50., 51.5, r);
    vec3 toCore = vec3(-q.x, 0., -q.z) / max(r, 1.);
    totalEmissiveRadiance += own * vec3(.62, .36, 1.) * (max(dot(n, toCore), 0.) * .85 + .15) * beat * mix(1., .34, hall) * .95 / (1. + r * r / 2600.) * down;
    totalEmissiveRadiance += own * vec3(.95, .92, 1.) * (.05 + .13 * max(n.y, 0.) + .1 * n.x * n.x + .04 * abs(n.z)) * hall * down;

    // The hall's polished floor mirrors the core and the blades.

    if (hall > .5 && n.y > .97) {
      vec3 e = normalize(vWP - cameraPosition); vec2 h = normalize(e.xz); float off = abs(q.x * h.y - q.z * h.x), fr = pow(max(1. - abs(e.y), 0.), 3.) * step(dot(h, q.xz), 0.);
      totalEmissiveRadiance += fr * down * (vec3(.5, .34, .9) * exp(-off * off / 14.) * beat + vec3(.16, .07, .4) * (.25 + .75 * smoothstep(-.3, .7, sin(off * .9 + .25 * sin(q.x * .8 + q.z * 1.3)))) * smoothstep(48., 20., off));
    }

    if (down < .5 && vLook.y < .2) totalEmissiveRadiance *= .45;

    // The core's light climbs in bright knots.

    float climb = sin(q.y * .9 - uTime * 3.) * .5 + sin(q.y * .37 - uTime * 1.9 + 2. * sin(atan(q.z, q.x) * 3. + q.y * .2)) * .5;
    if (r < 6.2) totalEmissiveRadiance *= mix(vec3(1.), vec3(.62, .4, .95) * (.62 + .75 * smoothstep(-.1, .9, climb)), down);
    totalEmissiveRadiance = mix(totalEmissiveRadiance, vec3(.06, .018, .17) * (.7 + .5 * beat), (1. - exp(-max(d - 34., 0.) / 120.)) * down);
  }`;

// A kit whose live() and air() draw underground in the vault's light, into group.

export function vaultKit(K, group, Y) {
  const shapes = K.deep();
  return { ...K, group, lit: vaultLit(K, Y), light: { ...K.light, uNight: { value: 1 } }, near: () => shapes };
}
function vaultLit(K, Y) {
  const uVault = { value: new K.V(SHAFT.x, Y, SHAFT.z) };
  return (mat, o) => { mat.userData.uniforms = { ...mat.userData.uniforms, uVault }; return K.deepLit(mat, { ...o, key: `vault ${o.key}`, head: `${o.head ?? ''} ${HEAD}`, emit: `${o.emit ?? ''} ${LIGHT}` }); };
}

// ---------- light in the air, near the glass ----------

// aK is (kind, phase, gain, size). Kinds: 0 a haze that faces the camera, 1 a screen of running data, 2 a glass pane,
// 3 the dome's light seen from below, 4 the coolant pool, 5 a projected solid, 6 a beam that fades along uv.y, 7 sparks.

const HOLO_V = `
  attribute vec4 aK; attribute vec3 aC; uniform float uTime; varying vec4 vK; varying vec3 vC, vP, vN; varying vec2 vU;
  void main() {
    vK = aK; vC = aC; vU = uv; vN = normal; vec4 mv = viewMatrix * vec4(position, 1.);
    if (aK.x < .5 || aK.x > 6.5) mv.xy += uv * aK.w;
    vP = position; gl_Position = projectionMatrix * mv;
  }`;
const HOLO_F = `
  uniform float uTime; varying vec4 vK; varying vec3 vC, vP, vN; varying vec2 vU;
  float h(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float vn(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + 1.), f.x), f.y); }
  void main() {
    float k = vK.x, t = uTime, a = 0.; vec3 c = vC, V = normalize(cameraPosition - vP);
    if (k < .5) { float r = max(1. - length(vU), 0.); a = r * r * (1. + .25 * sin(t * .9 + vK.y * 6.28)); }
    else if (k < 1.5) {
      vec2 g = vU * vec2(9. * vK.w, 11.), i = floor(g), f = fract(g); float row = i.y + floor(t * (1. + 2. * h(vec2(vK.y, 3.))));
      float bar = step(vU.x, .2 + .75 * h(vec2(row, vK.y * 40.))) * step(.3, f.y) * step(.12, f.x) * step(.25, h(vec2(i.x, row)));
      float graph = smoothstep(.05, .0, abs(vU.y - .5 - .3 * (vn(vec2(vU.x * 7. + t * .8, vK.y * 9.)) - .5) * 2.)), pick = step(.5, h(vec2(vK.y, 8.)));
      float edge = step(.985, max(abs(vU.x * 2. - 1.), abs(vU.y * 2. - 1.) * .995));
      a = .1 + mix(.75 * bar, graph * 1.5 + .12 * step(.9, f.x), pick) + edge * .8; c = mix(c, vec3(1.), .35 * bar);
    }
    else if (k < 2.5) { float e = 1. - abs(dot(normalize(vN), V)), s = vU.x * 3. + vU.y * .6; a = .012 + .1 * pow(e, 4.) + .05 * smoothstep(.42, .5, fract(s)) * smoothstep(.62, .52, fract(s)); }
    else if (k < 3.5) {
      float r = length(vU), w = atan(vU.y, vU.x) / 6.28319, spoke = smoothstep(.035, .012, abs(fract(w * 16.) - .5) * r), ring = smoothstep(.012, .004, abs(fract(r * 4.) - .5) * .25);
      a = .35 + .5 * smoothstep(1., .1, r) + spoke * .7 + ring * .8 + 1.2 * exp(-6. * abs(fract(r - t / 7.) - .5));
      a *= smoothstep(1., .97, r);
    }
    else if (k < 4.5) { vec2 q = vP.xz * .16; float w = vn(q + t * .22) + vn(q * 2.3 - t * .31); a = (.18 + 1.1 * smoothstep(.12, 0., abs(w - 1.))) * (1. - .55 * length(vU)); }
    else if (k < 5.5) { float e = 1. - abs(dot(normalize(vN), V)); a = (.16 + 1.1 * e * e) * (.72 + .28 * sin(vP.y * 60. - t * 6.)) * (.9 + .1 * step(.1, h(vec2(floor(t * 12.), vK.y)))); }
    else if (k < 6.5) a = pow(max(1. - vU.y, 0.), 1.7) * pow(abs(dot(normalize(vN), V)), 1.5);
    else { float r = max(1. - length(vU), 0.), on = step(.35, h(vec2(floor(t * 22.), vK.y * 91.))) * step(.45, fract(t * .23 + vK.y)); a = (pow(r, 4.) * 3. + smoothstep(.06, 0., abs(vU.x)) * r * h(vec2(floor(t * 30.), vK.y)) + smoothstep(.06, 0., abs(vU.y)) * r * h(vec2(floor(t * 31.), 5.))) * on; }
    gl_FragColor = vec4(c * a * vK.z, 1.);
  }`;

function holo({ THREE, V, rest }, paint) {
  const out = { position: [], normal: [], uv: [], aK: [], aC: [] }, col = new THREE.Color();
  const add = (g, kind, color, { phase = 0, k = 1, size = 1, uv = null } = {}) => {
    if (g.index) g = g.toNonIndexed();
    if (!g.attributes.normal) g.computeVertexNormals();
    const n = g.attributes.position.count; col.set(color);
    out.position.push(...g.attributes.position.array); out.normal.push(...g.attributes.normal.array); out.uv.push(...(uv ?? g.attributes.uv?.array ?? new Array(n * 2).fill(0)));
    for (let i = 0; i < n; i++) { out.aK.push(kind, phase, k, size); out.aC.push(col.r, col.g, col.b); }
  };
  const quad = (a, b, c, d) => new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3)), QUV = [0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1];
  return {
    add,
    quad: (a, b, c, d, kind, color, o) => add(quad(a, b, c, d), kind, color, { uv: QUV, ...o }),
    sprite: (p, size, color, o = {}) => add(quad(p, p, p, p).setAttribute('normal', new THREE.Float32BufferAttribute(new Array(18).fill(0), 3)), o.kind ?? 0, color, { ...o, size, uv: [-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1] }),
    screen(p, yaw, w, h, color, o = {}) { add(new THREE.PlaneGeometry(w, h).rotateX(-(o.tilt ?? 0)).rotateY(-yaw).translate(...p), 1, color, { size: w / h, ...o }); },
    beam(a, b, r0, r1, color, o = {}) { const A = new V(...a), d = new V(...b).sub(A), L = d.length(); add(new THREE.CylinderGeometry(r1, r0, L, 12, 1, true).translate(0, L / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V(0, 1, 0), d.normalize())).translate(...a), 6, color, o); },
    async mesh() {
      const g = new THREE.BufferGeometry();
      for (const [k, n] of [['position', 3], ['normal', 3], ['uv', 2], ['aK', 4], ['aC', 3]]) { await rest(); g.setAttribute(k, new THREE.Float32BufferAttribute(out[k], n)); }
      const m = new THREE.Mesh(g, paint);
      m.renderOrder = 5;
      return m;
    },
  };
}

// ---------- figures ----------

// A person 1.9 m tall in joints. Each pose gives the elbows and hands as [forward, out, up], left then right.

const POSES = {
  stand: [[[-.03, .29, 1.17], [.05, .3, .88]], [[-.03, .29, 1.17], [.05, .3, .88]]],
  work: [[[.1, .28, 1.2], [.42, .2, 1.16]], [[.1, .28, 1.2], [.4, .16, 1.28]]],
  slate: [[[.1, .28, 1.2], [.33, .1, 1.2]], [[-.02, .3, 1.18], [.3, .06, 1.3]]],
  glass: [[[-.03, .29, 1.17], [.05, .3, .88]], [[.22, .3, 1.42], [.46, .24, 1.68]]],
  hang: [[[-.05, .29, 1.18], [.05, .27, .9]], [[-.05, .29, 1.18], [.05, .27, .9]]],
  point: [[[-.03, .29, 1.17], [.05, .3, .88]], [[.26, .28, 1.48], [.58, .24, 1.6]]],
};
function body(S, THREE, V, [x, y, z], yaw, { pose = 'stand', color = 0xeeeaf6, limb = color, trim = 0x9a5cff, seg = 7, head = true, coat = false, glow = 0, s = 1 } = {}) {
  const f = [-sin(yaw), cos(yaw)], r = [cos(yaw), sin(yaw)], q = (a, b, h) => new V(x + (f[0] * a + r[0] * b) * s, y + h * s, z + (f[1] * a + r[1] * b) * s);
  const bar = (a, b, r0, r1, c = limb) => S.bar(q(...a), q(...b), r0 * s, { r1: r1 * s, color: c, glow, seg, open: true, gloss: .5 }), ball = (p, w, k = 1, c = color, g = glow) => S.add(new THREE.SphereGeometry(w * s, seg + 1, seg - 1).scale(1, k, 1), { color: c, glow: g, at: q(...p) });
  const toes = pose === 'hang' ? -.05 : .16;
  for (const k of [-1, 1]) {
    const [e, h] = POSES[pose][k > 0 ? 1 : 0].map(([a, b, c]) => [a, b * k, c]);
    bar([0, k * .11, .08], [.02, k * .11, .52], .05, .075); bar([.02, k * .11, .52], [0, k * .1, 1], .075, .1);
    S.beam(q(-.06, k * .11, .04), q(toes + .04, k * .12, pose === 'hang' ? -.1 : .04), .1 * s, .09 * s, { color: limb, glow });
    ball([0, k * .22, 1.5], .085); bar([0, k * .22, 1.5], e, .062, .05); bar(e, h, .05, .036); ball(h, .05);
  }
  bar([0, 0, .94], [0, 0, 1.18], .155, .125, color); bar([0, 0, 1.18], [0, 0, 1.48], .125, .2, color); bar([0, 0, 1.48], [0, 0, 1.57], .2, .06, color);
  if (coat) bar([0, 0, .62], [0, 0, 1.12], .2, .15, color);
  S.beam(q(.13, -.05, 1.42), q(.13, .05, 1.42), .03 * s, .05 * s, { color: trim, glow: 2.4 });
  if (head) { bar([0, 0, 1.55], [0, 0, 1.68], .05, .05, coat ? 0x9a7058 : color); ball([.01, 0, 1.78], .105, 1.2, coat ? [0x9a7058, 0x5e4032, 0xc49a80][floor(abs(x * 7)) % 3] : color); if (coat) ball([-.025, 0, 1.82], .11, 1.05, 0x1b1820); else S.beam(q(.1, -.06, 1.79), q(.1, .06, 1.79), .03 * s, .03 * s, { color: trim, glow: 3 }); }
  return q;
}

// ---------- the hall and what hangs in the shaft ----------

const WHITE = 0xe4e0ee, PALE = 0x8d8a98, DARK = 0x25232e, VIO = 0x9a5cff, LILAC = 0xcdb4ff, ICE = 0xe6e0ff, AMBER = 0xffb04a;

// The hall's materials. Its live parts and its air share their programs with HB's shaft (land/hbrd.js) and Angel Arena.

export function prep(K) {
  const W = pass(K.at), { THREE } = K, kit = { position: 3, normal: 3, color: 3, aLook: 4 };
  if (!W) return null;
  const matte = vaultLit(K, W.Y)(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }), { look: true, key: 'still' });
  const glow = new THREE.ShaderMaterial({ uniforms: { uTime: K.light.uTime }, vertexShader: HOLO_V, fragmentShader: HOLO_F, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
  return { W, matte, glow, stands: [stand(matte, kit), stand(matte, kit, true), stand(glow, { position: 3, normal: 3, uv: 2, aK: 4, aC: 3 })] };
}

export default async function build(K, a, kept = prep(K)) {
  if (!kept) return null;
  const { W, matte, glow } = kept;
  const { THREE, V, rnd, face } = K, { Y, c, lo, hi, p, rail, dy } = W, D = K.deep(), G = vaultKit(K, D.group, Y), S = K.deep(), F = live(G), A = air(G), H = holo(G, glow), v = q => new V(...q), one = new THREE.Matrix4();
  const axis = y => new V(SHAFT.x, y, SHAFT.z), mid = (a, b, k) => a.map((x, i) => lerp(x, b[i], k)), sm = { color: WHITE, gloss: .5 };

  // g(t, u, y) is a point in the hall: t along the track, u from the track (0) to the shaft (1).

  const g = (t, u, y) => mid(rail(t, 6.6, y), p(BETA * t, 50.5, y), u), toShaft = (t, u) => { const a = g(t, u - .01, 0), b = g(t, u + .01, 0); return face(b[0] - a[0], b[2] - a[2]); }, along = t => { const a = rail(t - .01, 0, 0), b = rail(t + .01, 0, 0); return face(b[0] - a[0], b[2] - a[2]); };

  // A surface through q(i / nu, j / nv). shade(u, v) gives its linear color.

  const sheet = (nu, nv, q, shade, o = {}) => {
    const pos = [], col = [], P = [], C = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { P.push(q(i / nu, j / nv)); C.push(shade(i / nu, j / nv)); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = j * (nu + 1) + i; for (const m of [k, k + 1, k + nu + 2, k, k + nu + 2, k + nu + 1]) { pos.push(...P[m]); col.push(...C[m]); } }
    S.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('color', new THREE.Float32BufferAttribute(col, 3)), o);
  };
  const strip = (n, q, w, h, o, to = S) => { for (let i = 0; i < n; i++) to.beam(v(q(i / n)), v(q((i + 1) / n)), w, h, o); }, T = k => k * 2 - 1;

  // Floor, ceiling, and the sill and lintel that join the bore.

  const tile = (u, w) => { const e = .75 + .25 * sin(floor(u * 28) * 7.3 + floor(w * 6) * 3.1), k = .2 + .14 * w; return rgb(k * e, k * .96 * e, k * 1.12 * e); };
  sheet(56, 6, (i, j) => g(T(i), j, lo), tile);
  await K.rest();
  sheet(28, 5, (i, j) => g(T(i), j, hi - .8 * sin(j * PI)), () => rgb(.05, .048, .065));
  await K.rest();
  sheet(28, 1, (i, j) => rail(T(i), lerp(5.7, 6.7, j), dy(T(i)) + OPEN.lo), () => rgb(.5, .48, .56));
  sheet(28, 1, (i, j) => rail(T(i), 6.7, lerp(lo, dy(T(i)) + OPEN.lo, j)), () => rgb(.3, .29, .35));
  sheet(28, 1, (i, j) => rail(T(i), lerp(4.3, 6.7, j), dy(T(i)) + OPEN.hi + j * .5), () => rgb(.5, .48, .56));
  sheet(28, 1, (i, j) => rail(T(i), 6.7, lerp(dy(T(i)) + OPEN.hi + .5, hi, j)), () => rgb(.24, .23, .29));
  await K.rest();
  strip(28, i => rail(T(i), 5.75, dy(T(i)) + OPEN.lo + .05), .06, .08, { color: VIO, glow: 1.5 });
  strip(28, i => rail(T(i), 4.45, dy(T(i)) + OPEN.hi - .04), .06, .08, { color: VIO, glow: 1.5 });
  strip(28, i => g(T(i), .985, lo + .04), .3, .1, { color: LILAC, glow: .9 });
  for (const u of [.18, .5, .82]) for (let i = 0; i < 28; i++) S.beam(v(g(T((i + .12) / 28), u, hi - .8 * sin(u * PI) - .12)), v(g(T((i + .88) / 28), u, hi - .8 * sin(u * PI) - .12)), .22, .1, { color: 0xf2ecff, glow: 1.3 });
  for (const u of [.3, .66]) strip(28, i => g(T(i), u, lo + .02), .09, .05, { color: VIO, glow: 1.7 });
  await K.rest();
  for (let i = 0; i <= 14; i++) {
    const t = T(i / 14), top = u => hi - .8 * sin(u * PI);
    for (let k = 0; k < 4; k++) S.beam(v(g(t, k / 4, top(k / 4) - .16)), v(g(t, (k + 1) / 4, top((k + 1) / 4) - .16)), .32, .3, { color: PALE });
    if (i % 2) S.beam(v(g(t, .04, lo + .02)), v(g(t, .97, lo + .02)), .07, .05, { color: VIO, glow: 1.2 });
  }

  // Jambs close the gap between the bore and the end walls.

  await K.rest();
  for (const e of [-1, 1]) sheet(2, 12, (i, j) => { const h = lerp(OPEN.lo - .1, OPEN.hi + .6, j); return rail(e, lerp(sqrt(41 - h * h) - .01, 6.8, i), dy(e) + h); }, (i, j) => rgb(.42, .4, .48));

  await K.rest();

  // Slim white mullions carry the glass along the bore.

  for (let i = 0; i <= 8; i++) {
    const t = T(i / 8) * .998, y = dy(t), a = rail(t, 5.85, y + OPEN.lo), b = rail(t, 6.3, y + .4), e = rail(t, 4.45, y + OPEN.hi), q = k => rail(t, k, y);
    S.beam(v(a), v(b), .34, .22, sm).beam(v(b), v(e), .34, .22, sm);
    S.beam(v(mid(a, q(0), .025)), v(mid(b, q(0), .025)), .05, .05, { color: VIO, glow: 2.2 }).beam(v(mid(b, q(0), .025)), v(mid(e, q(0), .025)), .05, .05, { color: VIO, glow: 2.2 });
    if (i < 8) for (let k = 0; k < 2; k++) { const m = T((i + 1) / 8), z = dy(m), L = [a, b, e], N = [rail(m, 5.85, z + OPEN.lo), rail(m, 6.3, z + .4), rail(m, 4.45, z + OPEN.hi)]; H.quad(L[k], N[k], N[k + 1], L[k + 1], 2, 0xbfa8ff, { phase: i / 8 }); }
  }
  await K.rest();

  // The shaft's edge: white columns, a glass balustrade and a lit handrail.

  for (let i = 0; i <= 6; i++) {
    const a = T(i / 6) * BETA, q = (r, y) => v(p(a, r, y)), base = q(50.7, lo);
    S.drum(base.x, lo, base.z, .8, .5, .7, { seg: 14, ...sm }).drum(base.x, lo + .7, base.z, .42, .42, hi - lo - 1.6, { seg: 14, ...sm }).drum(base.x, hi - .9, base.z, .42, 1.3, .9, { seg: 14, ...sm });
    for (const r of [50.2, 51.2]) S.bar(q(r, lo + .8), q(r, hi - 1), .055, { color: VIO, glow: 2.4, seg: 4 });
    for (const y of [2.4, 5.2]) S.drum(base.x, lo + y, base.z, .5, .5, .14, { seg: 14, color: DARK });
    if (i < 6) for (let k = 0; k < 4; k++) {
      const m = j => a + (j / 4) * BETA / 3, P = (j, r, y) => p(m(j), r, y);
      S.beam(v(P(k, 50.6, lo + 1.12)), v(P(k + 1, 50.6, lo + 1.12)), .1, .07, { color: LILAC, glow: 1.5 }); S.bar(v(P(k, 50.6, lo)), v(P(k, 50.6, lo + 1.1)), .03, { ...sm, seg: 4 });
      H.quad(P(k, 50.6, lo + .1), P(k + 1, 50.6, lo + .1), P(k + 1, 50.6, lo + 1.05), P(k, 50.6, lo + 1.05), 2, LILAC, { k: 1.6 });
    }
  }

  // Both end walls: panels, a pressure door, a lab behind glass, and the vault's name over them at the far end.

  for (const e of [-1, 1]) {
    const q = (u, y) => g(e, u, lo + y), w0 = q(0, 0), w1 = q(1, 0), wl = hypot(w1[0] - w0[0], w1[2] - w0[2]), o = g(0, .5, lo), nx = (w1[2] - w0[2]) / wl, nz = -(w1[0] - w0[0]) / wl, ns = nx * (o[0] - w0[0]) + nz * (o[2] - w0[2]) > 0 ? 1 : -1, n = (u, y, k) => { const b = q(u, y); return [b[0] + nx * ns * k, b[1], b[2] + nz * ns * k]; }, Q = (u0, u1, y0, y1, k, o) => { const a = n(u0, y0, k), b = n(u1, y0, k), h = y1 - y0; S.beam(new V(a[0], a[1] + h / 2, a[2]), new V(b[0], b[1] + h / 2, b[2]), .12, h, o); };
    sheet(24, 8, (i, j) => q(i, j * (TOP - FLOOR)), (i, j) => { const m = .8 + .2 * sin(floor(i * 12) * 5.1 + floor(j * 4) * 2.3), k = .34 * m; return rgb(k, k * .97, k * 1.1); });
    for (let i = 1; i < 12; i++) Q(i / 12 - .0015, i / 12 + .0015, 0, TOP - FLOOR, .03, { color: DARK });
    for (const y of [2.8, 5.6, 8.4]) Q(0, 1, y, y + .06, .03, { color: DARK });
    Q(0, 1, .35, .5, .1, { color: VIO, glow: 2 }); Q(0, 1, 6.05, 6.2, .1, { color: VIO, glow: 1.8 });

    // The door: a round-shouldered frame with hazard stripes and a lamp over it.

    Q(.66, .82, 0, 4.6, .12, { color: PALE }); Q(.68, .8, .1, 4.2, .2, { color: 0xd6a02a, kind: 7 }); Q(.69, .79, .1, 3.9, .28, { color: DARK }); Q(.7375, .7425, .1, 3.9, .36, { color: LILAC, glow: 2 });
    for (const y of [1.2, 2.6]) Q(.695, .785, y, y + .14, .36, sm);
    Q(.7, .78, 4.75, 4.95, .2, { color: e > 0 ? 0x5affb0 : AMBER, glow: 2.6 });

    // The lab window, with people behind it.

    Q(.08, .58, 1, 5, .1, { color: PALE }); Q(.09, .57, 1.15, 4.85, .16, { color: 0x6a48c8, glow: .5 });
    for (let i = 0; i < 9; i++) { const u = .105 + i * .052; Q(u, u + .03, 3.6 + (i % 3) * .25, 4.6, .2, { color: i % 4 ? LILAC : ICE, glow: 1.1 + (i % 3) * .4 }); Q(u, u + .036, 1.2, 1.9 + (i * 5 % 4) * .18, .24, { color: DARK }); }
    for (const u of [.14, .27, .33, .46, .52]) { const b = n(u, 0, .5); S.drum(b[0], lo + 1.2, b[2], .2, .28, 1, { seg: 8, color: 0x17131f }).drum(b[0], lo + 2.25, b[2], .13, .1, .26, { seg: 8, color: 0x17131f }); }
    for (const u of [.09, .25, .41, .57]) Q(u - .003, u + .003, 1, 5, .3, sm);
    if (e > 0) {
      const at = (u, y) => v(n(u, y, .3)), yaw = face(nx * ns, nz * ns);
      D.letters('HAAS-BIOROID', { at: at(.47, 7.6), yaw, size: 1.7, color: 0xe9deff, mode: 'lit', glow: 1.8 });
      D.letters('PROCESSOR VAULT 3', { at: at(.4, 5.55), yaw, size: .62, color: VIO, mode: 'lit', glow: 2.6 });
      D.letters('LOCK 31', { at: at(.74, 5.45), yaw, size: .5, color: AMBER, mode: 'lit', glow: 2 });
    }
  }
  await K.rest();

  // ---------- the crew ----------

  const person = (q, yaw, o) => body(S, THREE, V, q, yaw, { coat: true, limb: 0x3a3548, seg: 6, glow: .03, ...o });

  // Desks at the rail, each with a technician and two screens of light.

  await K.rest();
  for (const [t, col] of [[-.74, LILAC], [-.42, VIO], [-.2, LILAC], [.03, VIO], [.27, 0xff9ae0], [.5, LILAC], [.76, VIO]]) {
    const u = .8 - .07 * abs(t), y = toShaft(t, u), b = g(t, u, lo), f = [-sin(y), cos(y)], r = [cos(y), sin(y)], q = (a, s, h) => [b[0] + f[0] * a + r[0] * s, lo + h, b[2] + f[1] * a + r[1] * s];
    const d = q(0, 0, 0);
    S.box(d[0], lo, d[2], .5, .85, .4, { ...sm, yaw: y }).box(d[0], lo + .85, d[2], 2.3, .1, .85, { ...sm, yaw: y }).box(d[0], lo + .95, d[2], 2.1, .03, .6, { color: col, glow: 1.3, yaw: y });
    H.screen(q(.35, -.62, 1.75), y + .16, 1.15, .8, col, { phase: rnd(), k: 1.5 }); H.screen(q(.35, .62, 1.75), y - .16, 1.15, .8, col, { phase: rnd(), k: 1.5 });
    const s = q(-.75, t * .5, 0); person(s, y, { pose: 'work', color: t > .2 && t < .6 ? 0x6a5a9c : 0xe6e2ee });
  }

  // Two talk over a slate, one walks up with a cart of spare blades, one points into the shaft.

  await K.rest();
  for (const [t, u, turn, o] of [[-.58, .34, .9, { pose: 'slate' }], [-.545, .42, -2.2, { color: 0x8a78c8 }], [.4, .55, -.6, { pose: 'slate' }], [.13, .72, .4, { pose: 'point', color: 0xf0c060, limb: 0x5a4a30 }], [-.3, .5, 1.6, { pose: 'work', color: 0xf0c060, limb: 0x5a4a30 }], [.9, .7, 2, {}], [.62, .7, -1, { pose: 'slate', color: 0x8a78c8 }]]) person(g(t, u, lo), toShaft(t, u) + turn, o);
  { const q = g(-.262, .5, lo), y = along(-.262); S.box(q[0], lo + .35, q[2], 1, .12, 2.6, { ...sm, yaw: y }); for (const k of [-1, 0, 1]) for (const m of [-1, 1]) { const x = q[0] - sin(y) * k * .8 + cos(y) * m * .25, z = q[2] + cos(y) * k * .8 + sin(y) * m * .25; S.box(x, lo + .47, z, .14, 1.15, .62, { color: DARK, yaw: y }).box(x, lo + .7, z, .16, .6, .1, { color: VIO, glow: 2.2, yaw: y }); } }

  // Cradles: a bioroid stands in each while arms finish it. The first still lacks its legs' shells.

  [[.44, .3], [.62, .32], [.8, .34], [-.8, .4]].forEach(([t, u], i) => {
    const y = toShaft(t, u) + PI + (t > 0 ? .55 : -.5), b = g(t, u, lo), f = [-sin(y), cos(y)], r = [cos(y), sin(y)], q = (a, s, h) => [b[0] + f[0] * a + r[0] * s, lo + h, b[2] + f[1] * a + r[1] * s], w = (...a) => v(q(...a));
    S.drum(b[0], lo, b[2], 1.7, 1.55, .3, { seg: 24, ...sm }).drum(b[0], lo + .3, b[2], 1.3, 1.3, .06, { seg: 24, color: VIO, glow: 1.5 });
    S.beam(w(-.75, 0, .3), w(-.75, 0, 3.4), .5, .3, { color: PALE }).beam(w(-.55, 0, .5), w(-.55, 0, 3.2), .12, .06, { color: LILAC, glow: 1.8 });
    for (let k = 0; k < 12; k++) { const a0 = k / 12 * PI - PI / 2, a1 = (k + 1) / 12 * PI - PI / 2, R = m => w(-.7 + 1.05 * cos(m) * .5, 1.15 * sin(m), 3.3 + .35 * cos(m)); S.beam(R(a0), R(a1), .22, .16, sm); }
    body(S, THREE, V, q(0, 0, .5), y, { pose: 'hang', color: [0xf6f3fc, 0xf6f3fc, 0xb8aee0, 0xf6f3fc][i], limb: i ? 0xd2cbe2 : 0x55506a, seg: 9, glow: .05 });
    for (const m of [-1, 1]) {
      const el = w(.1, m * 1.75, 2.5 + .3 * (i % 2)), tip = w(.28, m * .42, 1.25 + .5 * ((i + (m > 0)) % 2));
      S.drum(...q(.1, m * 1.5, .3), .22, .18, .5, { seg: 10, color: DARK }).bar(w(.1, m * 1.5, .7), el, .11, { r1: .08, ...sm, seg: 8 }).bar(el, tip, .08, { r1: .035, ...sm, seg: 8 }); S.add(new THREE.SphereGeometry(.15, 8, 6), { color: VIO, glow: 1.6, at: el });
      H.sprite(tip.toArray(), .5, m > 0 ? 0xffe0b8 : LILAC, { kind: 7, phase: rnd(), k: 1.6 });
    }
    H.add(new THREE.CylinderGeometry(1.15, 1.25, 3, 24, 1, true).translate(b[0], lo + 1.85, b[2]), 5, VIO, { phase: i / 4, k: .28 });
    H.beam(q(-.2, 0, 3.6), q(0, 0, .3), .2, 1.1, 0xd8c4ff, { k: .5 });
  });

  // A mind in training: a head of light over a table, turning its thoughts over.

  {
    const [t, u] = [-.08, .42], b = g(t, u, lo), y = toShaft(t, u) + PI, mk = q => q.rotateY(-y).translate(b[0], lo + 2.25, b[2]);
    S.drum(b[0], lo, b[2], .9, .55, .95, { seg: 20, ...sm }).drum(b[0], lo + .95, b[2], .75, .75, .08, { seg: 20, color: VIO, glow: 2.4 });
    H.add(mk(new THREE.SphereGeometry(.5, 24, 16).scale(.82, 1.12, 1).translate(0, .18, 0)), 5, 0xb48cff, { k: .9 }); H.add(mk(new THREE.CylinderGeometry(.2, .27, .5, 16, 1, true).translate(0, -.5, -.08)), 5, 0xb48cff, { k: .8 }); H.add(mk(new THREE.ConeGeometry(.08, .22, 8).translate(0, .08, .5)), 5, 0xe0d0ff, { k: .9 });
    H.beam([b[0], lo + 1, b[2]], [b[0], lo + 3.3, b[2]], .3, .9, VIO, { k: .8 });
    for (let i = 0; i < 22; i++) { const m = rnd() * TAU, r = .15 + rnd() * .3; H.sprite([b[0] + cos(m) * r, lo + 2.2 + rnd() * .6, b[2] + sin(m) * r], .16, i % 3 ? LILAC : 0xffffff, { kind: 7, phase: rnd(), k: 2 }); }
    person(g(t - .055, u + .06, lo), toShaft(t, u) - 1.9, { pose: 'point' });
  }

  // Spares and tools along the back: blade racks, a coolant cart, cable reels.

  await K.rest();
  for (let i = 0; i < 9; i++) { const t = -.97 + i * .034, q = g(t, .78, lo), y = toShaft(t, .78); S.box(q[0], lo, q[2], 1.15, 3.2, 1.5, { color: DARK, yaw: y }); for (let k = 0; k < 6; k++) { const a = q[0] + sin(y) * .77, z = q[2] - cos(y) * .77; F.put({ fx: 'rack', phase: (i * 7 + k * 5) % 23 / 23, rate: 1.4 }, n => n.box(a, lo + .35 + k * .46, z, .85, .16, .06, { color: k % 3 ? VIO : ICE, glow: 2.2, yaw: y })); } }
  for (let i = 0; i < 3; i++) {
    const q = g(-.62 + i * .05, .62, lo), on = [q[0], lo + .85, q[2]], disc = (r, d, z, o) => S.add(new THREE.CylinderGeometry(r, r, d, 20).rotateX(PI / 2).translate(0, 0, z), { ...o, at: on });
    await K.rest();
    disc(.5, .7, 0, { color: 0x5a3cc0, glow: .15 });
    for (const s of [-1, 1]) {
      disc(.75, .06, s * .38, { color: 0x37324a }); disc(.2, .1, s * .42, { ...sm }); disc(.1, .04, s * .48, { color: VIO, glow: 1.8 });
      S.add(new THREE.TorusGeometry(.72, .05, 6, 24).translate(0, 0, s * .4), { ...sm, at: on });
      for (let k = 0; k < 5; k++) S.add(new THREE.BoxGeometry(.07, .5, .04).translate(0, .45, s * .42).rotateZ(k * TAU / 5 + i), { ...sm, at: on });
      S.add(new THREE.BoxGeometry(1.1, .1, .1).translate(0, -.8, s * .38), { color: DARK, at: on });
    }
  }
  await K.rest();

  // A finished bioroid stands at the glass with a hand up. Its head follows the car.

  const wt = .2, wy = dy(wt) - 1.9, wq = rail(wt, 7.35, 0), wyaw = face(...[0, 2].map(i => rail(wt, 0, 0)[i] - wq[i]));
  S.drum(wq[0], lo, wq[2], .85, .75, wy - lo - .06, { seg: 20, ...sm }).drum(wq[0], wy - .06, wq[2], .8, .8, .06, { seg: 20, color: VIO, glow: 2 });
  body(S, THREE, V, [wq[0], wy, wq[2]], wyaw, { pose: 'glass', color: 0xf4f0fc, limb: 0xcfc8de, seg: 12, head: false, glow: .06 });
  H.beam([wq[0], wy + 4, wq[2]], [wq[0], wy, wq[2]], .2, .8, 0xe6d8ff, { k: .45 });
  const skull = K.part(n => {
    n.bar(new V(0, -.2, 0), new V(0, 0, 0), .052, { color: 0x55506a, seg: 10 }).add(new THREE.SphereGeometry(.112, 18, 14).scale(.92, 1.25, 1.05), { color: 0xfaf8ff, glow: .06, gloss: .6, at: [0, .08, .01] });
    n.box(0, .085, .115, .15, .035, .02, { color: VIO, glow: 4 }).box(0, -.045, .085, .07, .05, .05, { color: 0xd8d2e6, glow: .15 });
    for (const k of [-1, 1]) n.add(new THREE.CylinderGeometry(.04, .04, .03, 12).rotateZ(PI / 2), { color: VIO, glow: 1.4, at: [k * .108, .07, 0] });
  }, { deep: true });
  skull.position.set(wq[0], wy + 1.7, wq[2]); K.group.remove(skull); D.group.add(skull);

  // ---------- the shaft ----------

  // Twelve processor blades round the core, with cells that light in waves from the bottom up.

  const y0 = Y - SHAFT.deep, R = (m, r, y) => new V(SHAFT.x + sin(m) * r, y, SHAFT.z + cos(m) * r);
  for (let i = 0; i < 12; i++) {
    const m = (i + .5) / 12 * TAU + W.a0, yaw = -m;
    for (let l = 0; l < 4; l++) {
      const y = y0 + 8 + l * 17, inn = 9, out = 19 - (l % 2) * 2.5, r = (inn + out) / 2, b = R(m, r, y);
      S.box(b.x, y, b.z, .7, 14.5, out - inn, { color: DARK, yaw });
      for (const h of [-.25, 14.4]) S.box(b.x, y + h, b.z, .95, .35, out - inn + .5, { ...sm, yaw });
      const o = R(m, out + .15, y); S.box(o.x, y, o.z, .9, 14.5, .35, { ...sm, yaw });
      const e = R(m, out + .36, y); F.put({ fx: 'run', phase: (y - y0) / 160, rate: 1 / 7, amp: 2.4 }, n => n.box(e.x, y + .4, e.z, .22, 13.6, .08, { color: VIO, glow: 2, yaw }));
      for (let k = 0; k < 9; k++) for (let j = 0; j < 4; j++) if ((i * 5 + k * 3 + j * 7 + l) % 6) { const q = R(m, inn + 1.2 + j * (out - inn - 1.4) / 4 + .6, 0); F.put({ fx: k % 3 ? 'run' : 'rack', phase: k % 3 ? (y + k * 1.5 - y0) / 160 : (i * 7 + k * 5 + j) % 19 / 19, rate: k % 3 ? 1 / 7 : 1.2, amp: 1.9 }, n => n.box(q.x, y + .8 + k * 1.5, q.z, .82, k % 3 ? .9 : .3, 1.5, { color: k % 3 ? 0x8d4dff : ICE, glow: k % 3 ? 1.3 : 1.6, yaw })); }
    }
    if (i % 2) S.bar(R(m, 20, y0), R(m, 20, Y - 4), .32, { ...sm, seg: 8 }); else S.bar(R(m, 21, y0), R(m, 21, Y - 4), .2, { color: 0x5a3cc0, glow: .5, seg: 6 });
  }
  for (const y of [6, 23.5, 40.5, 57.5, 73]) for (let i = (await K.rest(), 0); i < 48; i++) { const a = i / 48 * TAU, b = (i + 1) / 48 * TAU; S.beam(R(a, 20.4, y0 + y), R(b, 20.4, y0 + y), 1.6, .5, sm).beam(R(a, 21.3, y0 + y), R(b, 21.3, y0 + y), .12, .24, { color: VIO, glow: 2.2 }); }
  await K.rest();

  // Behind the racks: ribs, seams of light and pipes on the shaft's wall. Rails and people on the landings.

  const open = m => { let d = (m - W.a0) * W.way; d -= TAU * floor(d / TAU + .5); return abs(d) < BETA + .06; };
  for (let i = 0; i < 60; i++) {
    const m = i / 60 * TAU, cut = open(m);
    for (const [a, b] of cut ? [[y0, lo - 1.2], [hi + 1.2, Y - 1]] : [[y0, Y - 1]]) if (i % 2) S.beam(R(m, 49.6, a), R(m, 49.6, b), .7, .7, { color: 0x4a4658 }); else S.bar(R(m, 49.7, a), R(m, 49.7, b), .26, { color: i % 4 ? 0x5a3cc0 : PALE, glow: i % 4 ? .35 : 0, seg: 6 });
  }
  await K.rest();
  for (const [l, h] of SHAFT.landings.entries()) {
    const y = Y + h + .7, gone = cutAt(W, h);
    for (let i = 0; i < 120; i++) { const a = i / 120 * TAU, b = (i + 1) / 120 * TAU; if (gone && (open(a) || open(b))) continue; F.put({}, n => { n.bar(R(a, 41.2, y + 1.1), R(b, 41.2, y + 1.1), .05, { color: LILAC, glow: .8, seg: 3, px: .8 }); if (i % 2) n.bar(R(a, 41.2, y), R(a, 41.2, y + 1.1), .035, { ...sm, seg: 3, px: .5 }); }); if (i % 4 === 0) S.beam(R(a, 41, y - .9), R(a, 49.8, y - 3), .35, .6, { color: PALE }).box(R(a, 45, 0).x, y - 1.05, R(a, 45, 0).z, 3, .1, .5, { color: ICE, glow: 1.6, yaw: -a }); }
    for (let i = 0; i < 15; i++) {
      const m = i / 15 * TAU + l * .7 + rnd() * .3, q = R(m, 42.4, y), dir = i % 2 ? 1 : -1;
      if (gone) { if (!open(m)) person(q.toArray(), rnd() * TAU, { seg: 4, color: i % 3 ? 0xe6e2ee : 0xf0c060 }); }
      else F.put({ move: 'spin', to: axis(0), mphase: 0, mrate: dir * (.0032 + .0008 * (i % 3)) }, n => body(n, THREE, V, q.toArray(), -m + dir * PI / 2, { seg: 4, coat: true, limb: 0x3a3548, color: i % 4 ? 0xe6e2ee : 0xf0c060, glow: .06 }));
    }
    await K.rest();
  }
  await K.rest();

  // Cable runs hang from the landings to the core's collars. Pulses run in along them.

  for (let i = 0; i < 22; i++) {
    const m = W.a0 + (i + .5) / 22 * TAU, l = i % 4, h = Y + SHAFT.landings[l] - .4, a = R(m, 41.4, h), b = R(m + .12, 21.5, y0 + [73, 57.5, 40.5, 23.5][l] + .2), n = 12, q = (k, d) => { const e = a.clone().lerp(b, k); e.y -= 20 * k * (1 - k) + d * .4; e.x += cos(m) * d * .45; e.z -= sin(m) * d * .45; return e; };
    if (open(m) && h > lo - 6 && h < hi + 8) continue;
    for (const d of [-1, 0, 1]) for (let k = 0; k < n; k++) { const s = [q(k / n, d), q((k + 1) / n, d)]; if (d) S.bar(...s, .17, { color: d > 0 ? 0x3a3548 : 0x5e5870, seg: 5 }); else F.put({ fx: 'run', phase: k / n * .5 + i * .13, rate: .5, amp: 3 }, z => z.bar(...s, .15, { color: VIO, glow: 1, seg: 5 })); }
  }

  // New minds hang in a slow carousel: three rings of cradles that turn round the core.

  const pod = n => {
    body(n, THREE, V, [0, .1, 0], 0, { pose: 'hang', color: 0xe8e2f6, limb: 0xd2cae6, seg: 7, glow: .24, s: 1.5 });
    n.box(0, -.3, -.75, 2, 3.6, .12, { color: 0x1d1730, glow: .4 }); for (const k of [-1, 1]) n.box(k * .86, -.1, -.62, .13, 3.2, .08, { color: VIO, glow: 2 }).bar(new V(k * .3, 2.3, -.6), new V(k * .1, 2.35, -.1), .06, { color: 0x5a3cc0, glow: .6, seg: 5 }).bar(new V(k * .7, 1.1, -.65), new V(k * .16, 1.5, -.12), .05, { color: 0x5a3cc0, glow: .6, seg: 5 });
   
    n.box(0, -.5, -.95, 2.5, 4, .3, sm);
    for (const k of [-1, 1]) n.box(k * 1.2, -.5, -.45, .16, 4, 1, sm); n.box(0, 3.4, -.45, 2.5, .2, 1.1, sm).box(0, -.55, -.35, 2.5, .22, 1.3, sm).box(0, 3.62, -.2, .5, .1, .5, { color: ICE, glow: 2.4 });
    n.bar(new V(0, 3.6, -.6), new V(0, 6.4, -.6), .07, { ...sm, seg: 4 });
  };
  const cradle = K.deep(); pod(cradle); const geo = cradle.geometry();
  const rings = [[-9.5, 18, .008], [-1.6, 18, -.0062], [6.6, 18, .007]].map(([h, n, rate], j) => {
    const mats = Array.from({ length: n }, (_, i) => { const m = (i + j * .5) / n * TAU; return new THREE.Matrix4().makeRotationY(m).setPosition(sin(m) * 29, 0, cos(m) * 29); });
    const m = new THREE.InstancedMesh(geo, matte, n); mats.forEach((q, i) => m.setMatrixAt(i, q)); m.computeBoundingSphere();
    m.position.set(SHAFT.x, c + h, SHAFT.z); D.group.add(m);
    for (let i = 0; i < 40; i++) S.beam(R(i / 40 * TAU, 28.4, c + h + 6.5), R((i + 1) / 40 * TAU, 28.4, c + h + 6.5), .5, .3, sm);
    for (let i = 0; i < 6; i++) S.bar(R(i / 6 * TAU, 28.4, c + h + 6.5), R(i / 6 * TAU, 21, c + h + 6.5), .16, { ...sm, seg: 5 });
    return [m, rate];
  });

  // Maintenance drones circle the blades with work lights. One hauls a spare blade past the hall.

  for (let i = 0; i < 11; i++) {
    await K.rest();
    const m = i / 11 * TAU * 4.3, r = i % 3 === 0 ? 45 - 8.5 : 33.5 + (i % 3) * 1.4, y = i % 3 === 0 ? c + 3 - i * .5 : y0 + 14 + rnd() * 52, mv = { move: 'spin', to: axis(0), mphase: 0, mrate: (i % 2 ? 1 : -1) * (.011 + rnd() * .008), mamp: .4 }, b = R(m, r, y), q = (s, h, f) => R(m, r + f, y + h).addScaledVector(new V(cos(m), 0, -sin(m)), s), inward = i % 2 ? 1 : -1;
    F.put(mv, n => {
      n.drum(b.x, y - .28, b.z, .5, .72, .3, { seg: 12, ...sm }).drum(b.x, y + .02, b.z, .72, .4, .3, { seg: 12, ...sm }).drum(b.x, y - .02, b.z, .76, .76, .08, { seg: 12, color: VIO, glow: 3 });
      for (const [s, f] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const e = q(s * 1.05, .15, f * 1.05); n.bar(b.clone().add(new V(0, .1, 0)), e, .07, { ...sm, seg: 5 }).drum(e.x, e.y - .1, e.z, .42, .42, .16, { seg: 10, color: 0x4a4658 }).drum(e.x, e.y + .07, e.z, .34, .34, .03, { seg: 10, color: LILAC, glow: 1.2 }); }
      n.add(new THREE.SphereGeometry(.2, 8, 6), { color: 0xffffff, glow: 4, at: q(0, -.3, .5 * inward) });
      if (i === 3) { for (let k = 0; k < 24; k++) if (k * 7 % 5) { const s = q(-1.2 + (k % 4) * .8, 0, 0); n.box(s.x, y - 5.1 + floor(k / 4) * .62, s.z, .62, .3, .46, { color: k % 3 ? VIO : ICE, glow: 1.5, yaw: -m }); } n.box(b.x, y - 5.6, b.z, 3.7, .3, .6, { ...sm, yaw: -m }).box(b.x, y - 1.5, b.z, 3.7, .3, .6, { ...sm, yaw: -m }).box(b.x, y - 5.4, b.z, 3.4, 4.2, .36, { color: DARK, yaw: -m }).bar(b, q(1.5, -1.2, 0), .05, { ...sm, seg: 4 }).bar(b, q(-1.5, -1.2, 0), .05, { ...sm, seg: 4 }); }
    });
    A.beam(q(0, -.3, .5 * inward), q(0, -3.5, (i % 3 ? 9 : 8) * inward), .2, 2.6, 0xd8c8ff, { ...mv, k: 1.1 }); A.glow(b, 3.4, VIO, { ...mv, k: .7 });
  }

  // The coolant pool at the bottom with its bridges, the dome's light at the top, and the haze between.

  for (let i = 0; i < 6; i++) { const m = i / 6 * TAU + W.a0 + .3; S.beam(R(m, 20, y0 + 2), R(m, 49, y0 + 2), 2.2, .3, sm).beam(R(m, 20, y0 + 2.2), R(m, 49, y0 + 2.2), .2, .06, { color: VIO, glow: 2 }); }
  const disc = (y, r) => new THREE.CircleGeometry(r, 48).rotateX(-PI / 2).translate(SHAFT.x, y, SHAFT.z), DUV = g => Array.from(g.attributes.uv.array, x => x * 2 - 1), pool = disc(y0 + .8, 49.5).toNonIndexed(), dome = disc(Y - .6, 49.6).toNonIndexed();
  H.add(pool, 4, 0x8a52ff, { uv: DUV(pool), k: .9 }); H.add(dome, 3, 0xa884ff, { uv: DUV(dome), k: .8 });
  for (const [h, s, k] of [[-22, 34, .2], [0, 40, .26], [22, 34, .24], [40, 44, .22]]) H.sprite([SHAFT.x, c + h, SHAFT.z], s, 0x8a4cff, { k, phase: h / 60 });
  H.sprite([SHAFT.x, c, SHAFT.z], 17, 0xd8c0ff, { k: .3 });
  for (const m of [-.55, .1, .6]) { const q = p(m, 50, 0); H.beam([lerp(q[0], SHAFT.x, .2), Y - 2, lerp(q[2], SHAFT.z, .2)], [lerp(q[0], SHAFT.x, .32), y0 + 4, lerp(q[2], SHAFT.z, .32)], 1.4, 7, 0xb48cff, { k: .16 }); }
  await K.rest();

  const still = new THREE.Mesh(await pack(S.parts.splice(0), K.rest), matte), lights = [still, await F.later(K.rest), await A.later(K.rest), await H.mesh()];
  D.group.add(still, lights[3]);
  for (const m of lights) { m.userData.noShadow = true; m.frustumCulled = true; m.geometry.boundingSphere = new THREE.Sphere(new V(SHAFT.x, c, SHAFT.z), 100); }

  // Drawn only from below ground and near the shaft.

  const look = new THREE.Vector3(), turn = new THREE.Quaternion(), to = new THREE.Quaternion(), UP = new V(0, 1, 0);
  return {
    update(t, dt, cam) {
      const d = cam.position.distanceTo(still.geometry.boundingSphere.center);
      D.group.visible = d < 400 && cam.position.y < K.at(cam.position.x, cam.position.z);
      if (!D.group.visible) return;
      for (const [m, rate] of rings) m.rotation.y = t * rate * TAU;
      look.copy(cam.position).sub(skull.position);
      to.setFromRotationMatrix(one.lookAt(look, new V(), UP));
      skull.quaternion.copy(turn.slerp(to, min(1, (dt ?? 0) * 5)));
    },
  };
}

// True when a landing or its racks would stand in the hall's opening. h is the landing's height under HB's floor.

export const cutAt = (W, h) => W.Y + h - 3 < W.hi && W.Y + h + 10.4 > W.lo;
