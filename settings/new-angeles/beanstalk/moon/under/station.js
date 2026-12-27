// Lower Columbiad, the underground stop below Lunacent on the Tube-lev loop. INVENTED, like its shops and its ads: two
// platforms behind pressure-seal doors, columns under a vault that shows a sky, a mezzanine with moving stairs up to a
// lit shaft toward the dome, and a holographic whale that swims over the tracks.
//
// It stands in the frame of stage() (service.js) with x to the rider's side, the left of the track, and z ahead. The
// rider runs at x 1.95 with the eyes near y 0.

import * as THREE from 'three';
import { stage, person } from './service.js';
import { ico } from '../solid.js';

const V = THREE.Vector3, TAU = Math.PI * 2, { sin, cos, PI, max, abs, floor, sqrt } = Math;
const HALF = 64, FLOOR = -1.9, EDGE = 3.95, WALL = 17, SPRING = 4.5, TOP = 13, MEZZ = 5.4, MZ = 34;
export const OPEN = { len: 2 * HALF, sides: 'both', lo: -7, hi: 14 };

const STEEL = 0x8a949a, DARK = 0x24282d, IVORY = 0xd8d2c4, TILE = 0x9fb4b4, BRASS = 0xc89a4a, WARM = 0xffcf90, CYAN = 0x50e0ff, PINK = 0xff5ac8, LIME = 0x9aff6a;
const vault = x => SPRING + (TOP - SPRING) * sqrt(max(0, 1 - (x / WALL) ** 2));

// Holograms: aAt is the middle a shape turns round, aTurn its speed, its kind (0 turns, 1 the whale, 2 a poster that
// stands still) and its place in the flicker.

const HOLO_V = `
  attribute vec3 aAt, aTurn, aCol; varying vec3 vC, vP, vN, vV; varying vec2 vK; uniform float uTime, uSlope; uniform vec4 uBX, uBY;
  void main() {
    vec3 p = position, n = normal; float a = uTime * aTurn.x + aTurn.z * 6.28;
    if (aTurn.y > .5 && aTurn.y < 1.5) {
      float w = uTime * 1.5 - p.z * .32, tail = smoothstep(3., -9., p.z);
      p.y += sin(w) * tail * 1.3; if (abs(p.x) > 1.5) p.y += sin(uTime * 1.1 - .5) * (abs(p.x) - 1.5) * .35;
      a = uTime * .16 + 2.2; vec3 c = vec3(5.5 * cos(a), .5 * sin(uTime * .4), 8. * sin(a)); float yaw = atan(-5.5 * sin(a), 8. * cos(a)), s = sin(yaw), k = cos(yaw);
      p.xz = vec2(p.x * k + p.z * s, p.z * k - p.x * s); n.xz = vec2(n.x * k + n.z * s, n.z * k - n.x * s); p += c;
    } else if (aTurn.y < .5) { float s = sin(a), k = cos(a); p.xz = vec2(p.x * k + p.z * s, p.z * k - p.x * s); n.xz = vec2(n.x * k + n.z * s, n.z * k - n.x * s); p.y += .06 * sin(uTime * 1.7 + aTurn.z * 9.); }
    vP = p; p += aAt; vC = aCol; vK = aTurn.yz; vN = mat3(modelMatrix) * n;
    float z = p.z; p.x += z * (uBX.x + z * (uBX.y + z * (uBX.z + z * uBX.w))); p.y += uSlope * z * (uBY.x + z * (uBY.y + z * (uBY.z + z * uBY.w)));
    vec4 w = modelMatrix * vec4(p, 1.); vV = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w;
  }`;
const HOLO_F = `
  uniform float uTime; varying vec3 vC, vP, vN, vV; varying vec2 vK;
  float h1(float x) { return fract(sin(x * 91.7) * 43758.5); }
  void main() {
    float rim = pow(max(1. - abs(dot(normalize(vN), normalize(vV))), 0.), 1.6), px = fwidth(vP.y), t = uTime, seed = vK.y * 17.;
    float scan = mix(.62 + .38 * sin(vP.y * 42. - t * 5.), .8, smoothstep(.03, .09, px)), flick = mix(1., .35, step(.955, h1(floor(t * 12.) + seed))), roll = 1. + .9 * smoothstep(.93, 1., fract(vP.y * .22 - t * .35 + seed));
    vec3 c = vC;
    if (vK.x > .5 && vK.x < 1.5) c = mix(vC, vec3(.3, .2, 1.), .5 + .5 * sin(vP.z * .35 + t * .8)) + vec3(.5, .9, 1.) * step(.93, h1(floor(vP.x * 5.) + floor(vP.y * 5.) * 7.1 + floor(vP.z * 4.) * 3.7)) * .4;
    float body = vK.x > 1.5 ? .9 : vK.x > .5 ? .3 : .14 + 1.25 * rim;
    gl_FragColor = vec4(min(c * body * scan * flick * roll, vec3(3.)) * smoothstep(.4, 2.5, length(vV)), 1.);
  }`;

export default async function build(K, a) {
  const R = stage(K, a, {
    side: -1, amb: [[.075, .082, .1], [.05, .046, .05]], haze: [.012, .017, .026], thick: .0055,
    lights: [
      { at: [0, 10.5, 4], c: [.75, .95, 1.25], r: 6.5, every: 8 }, { at: [10, 3.6, 0], c: [1.5, 1, .55], r: 3.4, every: 12 }, { at: [-10, 3.6, 0], c: [1.5, 1, .55], r: 3.4, every: 12 },
      { at: [13.6, .6, 20], c: [2.2, .7, .25], r: 4 }, { at: [-15, 1, -22], c: [1.5, .3, 1.3], r: 5 }, { at: [0, 9, 42], c: [.5, 1.25, 1.5], r: 8 }, { at: [0, 20, 80], c: [2, 1.6, 1.05], r: 15 }, { at: [0, -4, 0], c: [.15, .5, .62], r: 2.4, every: 6 },
    ],
  });
  const { S } = R, { rnd } = K, p3 = (x, y, z) => new V(x, y, z), people = [], COATS = [0x2e4a78, 0xa83a34, 0xd8a040, 0x4a7a5a, 0x8a5aa8, 0xc8c4bc, 0x30343c, 0xe07038, 0x2a8a92, 0xd06a90];
  const someone = (x, y, z, dx, dz, o = {}) => people.push([[x, y, z], [x + dx, y, z + dz], { speed: 0, color: COATS[floor(rnd() * COATS.length)], d: [rnd(), rnd() ** 1.4, rnd() < .3 ? 1 : 0, 0], ...o }]);

  // ---------- the hall ----------

  S.box(0, -7, 0, 2 * EDGE, .5, 2 * HALF, { color: 0x33373a, kind: 8, gloss: .5 });
  for (const s of [-1, 1]) {
    const w = WALL - EDGE, m = s * (EDGE + w / 2);
    S.box(m, FLOOR - .4, 0, w, .4, 2 * HALF, { color: 0xa8a49a, kind: 12, gloss: 1.1 }).box(s * EDGE, -7, 0, .5, 7 + FLOOR - .4, 2 * HALF, { color: 0x5a6064, kind: 2 });
    S.box(s * (EDGE - .3), FLOOR - 1.2, 0, .06, .14, 2 * HALF, { color: CYAN, glow: 1, kind: 10 });
    S.box(s * (EDGE + 1.15), FLOOR, 0, .5, .03, 2 * HALF - 4, { color: 0xf0b92a, kind: 5 }).box(s * (EDGE + .75), FLOOR, 0, .08, .035, 2 * HALF - 4, { color: 0xfff0c8, glow: 1.2 });

    // Walls: dark skirting, glazed tiles with a brass line, then the vault in panels between lit ribs.

    S.box(s * (WALL + .3), FLOOR, 0, .6, 1.1, 2 * HALF, { color: 0x2f4a52, kind: 12, gloss: 1.2 }).box(s * (WALL + .35), FLOOR + 1.1, 0, .6, SPRING - FLOOR - 1.1, 2 * HALF, { color: TILE, kind: 12, gloss: 1.3 });
    for (const [h, c, g] of [[1.12, BRASS, 0], [5.4, BRASS, 0], [5.9, WARM, 1.2]]) S.box(s * (WALL - .05), FLOOR + h, 0, .16, .1, 2 * HALF, { color: c, glow: g, gloss: 1 });
  }
  const N = 22, arc = i => { const b = PI * i / N; return [-cos(b) * WALL, SPRING + sin(b) * (TOP - SPRING)]; };
  for (let i = 0; i < N; i++) {
    const [x0, y0] = arc(i), [x1, y1] = arc(i + 1), L = Math.hypot(x1 - x0, y1 - y0), sky = i > 7 && i < 14, up = p3(-(y1 - y0) / L, (x1 - x0) / L, 0);
    S.add(new THREE.BoxGeometry(L * 1.03, .3, 2 * HALF).rotateZ(Math.atan2(y1 - y0, x1 - x0)).translate((x0 + x1) / 2 + up.x * .3, (y0 + y1) / 2 + up.y * .3, 0), sky ? { color: 0, glow: .46, kind: 13 } : { color: i % 2 ? 0x8f8a80 : 0xa39d91, kind: 2, gloss: .5 });
    for (let z = -60; z <= 60; z += 8) S.beam(p3(x0, y0, z), p3(x1, y1, z), .55, .6, { color: IVORY, gloss: .5, kind: 2 });
    for (let z = -60; z <= 60; z += 8) for (const e of [-.42, .42]) S.beam(p3(x0 - up.x * .05, y0 - up.y * .05, z + e), p3(x1 - up.x * .05, y1 - up.y * .05, z + e), .1, .12, { color: sky ? 0xbfe4ff : WARM, glow: sky ? .35 : .75 });
  }
  for (const i of [8, 14]) { const [x, y] = arc(i); S.box(x, y - .35, 0, .5, .5, 2 * HALF, { color: BRASS, gloss: 1 }).box(x, y - .42, 0, .2, .08, 2 * HALF, { color: 0xd8f0ff, glow: 1.7 }); }
  await K.rest();

  // Columns: a fluted shaft with light in the flutes, a ring bench, and branches that spread to the vault.

  for (const s of [-1, 1]) for (let z = -54; z < 60; z += 12) {
    const x = s * 10; if (z > 28 && z < 52) continue;
    S.drum(x, FLOOR, z, .85, .7, .5, { seg: 16, color: DARK, gloss: .8 }).drum(x, FLOOR + .5, z, .42, .38, 5.4, { seg: 12, color: IVORY, gloss: .7 });
    for (let k = 0; k < 6; k++) { const b = k / 6 * TAU, c = cos(b), d = sin(b); S.box(x + c * .43, FLOOR + .8, z + d * .43, .06, 4.6, .06, { color: WARM, glow: 1.5 }); const X = x + c * 3.6; S.bar(p3(x + c * .3, FLOOR + 5.7, z + d * .3), p3(X - c * 1.5, vault(X) * .72 + 1.2, z + d * 1.9), .16, { r1: .12, color: IVORY, gloss: .6 }).bar(p3(X - c * 1.5, vault(X) * .72 + 1.2, z + d * 1.9), p3(X, vault(X) - .1, z + d * 3.6), .12, { r1: .07, color: IVORY, gloss: .6 }); }
    S.drum(x, FLOOR + 5.5, z, .5, .95, .5, { seg: 16, color: BRASS, gloss: 1 }).drum(x, FLOOR + 6.02, z, .9, .9, .06, { seg: 16, color: 0xffe6b8, glow: 1.6 });
    S.add(new THREE.RingGeometry(.9, 1.65, 20).rotateX(-PI / 2), { color: 0x9a5a34, gloss: .7, at: [x, FLOOR + .47, z] }).drum(x, FLOOR + .38, z, 1.65, 1.65, .09, { seg: 20, open: true, color: 0x7a4426 }).drum(x, FLOOR, z, 1.1, 1.3, .38, { seg: 12, open: true, color: DARK });
    R.air([x, FLOOR + 6, z], [2.6, 0, 0], [0, 1.6, 0], WARM, 3, .3);
    for (let k = 0, n = floor(rnd() * 3.4); k < n; k++) { const b = rnd() * TAU, c = cos(b), d = sin(b); someone(x + c * 1.3, FLOOR + .02, z + d * 1.3, c * .05, d * .05, { d: [rnd(), rnd(), 0, 2] }); }
  }
  await K.rest();

  // ---------- pressure-seal doors ----------

  for (const s of [-1, 1]) {
    const x = s * (EDGE + .1);
    S.box(x, FLOOR + 2.68, 0, .13, .12, 2 * HALF - 5, { color: STEEL, kind: 2, gloss: .9 }).box(x - s * .08, FLOOR + 2.71, 0, .04, .05, 2 * HALF - 5, { color: CYAN, glow: 1, kind: 10 }).box(x + s * .08, FLOOR + 2.7, 0, .04, .09, 2 * HALF - 5, { color: 0xd8f4ff, glow: .7 }).box(x, FLOOR, 0, .3, .16, 2 * HALF - 5, { color: DARK, gloss: .7 });
    for (let k = -10; k < 10; k++) {
      const z = k * 6 + 3, door = k % 2 === 0;
      for (const d of [-3, door ? -1.25 : 0]) S.box(x, FLOOR, z + d, .13, 2.68, .12, { color: STEEL, gloss: .9 });
      R.air([x, FLOOR + 1.4, z], [0, 0, 2.9], [0, 1.2, 0], 0xb8e4f4, 2, .035);
      if (!door) continue;
      S.box(x, FLOOR, z + 1.25, .13, 2.68, .12, { color: STEEL, gloss: .9 });
      for (const d of [-.62, .62]) S.box(x - s * .02, FLOOR + .16, z + d, .12, .62, 1.1, { color: 0xe8b020, kind: 7 }).box(x, FLOOR + 1.35, z + d * .12, .16, 1.4, .07, { color: 0x15181c }).box(x, FLOOR + 2.4, z + d, .12, .22, 1.1, { color: DARK });
      S.box(x, FLOOR + 2.8, z, .2, .3, 2.6, { color: DARK, gloss: .7 }).box(x - s * .12, FLOOR + 2.87, z - .75, .05, .17, .7, { color: k % 4 ? 0x40ff90 : 0xffb040, glow: 2 }).box(x + s * .12, FLOOR + 2.87, z, .05, .17, 2, { color: 0x40ff90, glow: 1.4 });
      S.letters(`${s > 0 ? 'A' : 'B'}${(k + 10) / 2 + 1}`, { at: R.on(x - s * .06, FLOOR + 2.95, z + .55), yaw: (s > 0 ? 1 : -1) * PI / 2, size: .2, color: 0xffffff, mode: 'lit', glow: 1.4, lift: .08 });
    }
  }
  await K.rest();

  // ---------- walls: the station's name, screens, machines, shops ----------

  for (const s of [-1, 1]) {
    const yaw = s * PI / 2, x = s * (WALL - .05);
    for (let i = 0; i < 15; i++) {
      const z = -56 + i * 8; if (z > 28) continue;
      if (i % 4 === 1) { S.box(x, FLOOR + 3.7, z, .16, 1.3, 7.2, { color: 0x123a48, gloss: .8 }).box(x - s * .02, FLOOR + 3.62, z, .16, .07, 7.2, { color: BRASS, gloss: 1 }); S.letters('Lower Columbiad', { at: R.on(x - s * .06, FLOOR + 4.36, z), yaw, size: .62, color: 0xffffff, mode: 'lit', glow: 1.3, lift: .08 }); continue; }
      const c = [PINK, CYAN, 0xffa030, LIME, 0x8a6aff][floor(rnd() * 5)], h = 3;
      S.box(x, FLOOR + 1.5, z, .3, h + .3, 4.9, { color: DARK, gloss: .8 });
      S.box(x - s * .1, FLOOR + 1.36, z, .3, .1, 5, { color: c, glow: 1.4 });
      if (i % 3 === 0) { S.box(x - s * .9, FLOOR, z + 4, 1.2, 2.3, 1.7, { color: [0xa83a4a, 0x2a6a8a, 0xd8a030][i % 3 + floor(rnd() * 2)], kind: 2, gloss: .8 }).box(x - s * 1.52, FLOOR + .9, z + 3.85, .08, 1.2, 1.1, { color: c, glow: 1, kind: 9, gloss: rnd() }).box(x - s * 1.54, FLOOR + .35, z + 4, .06, .25, 1, { color: 0x0a0c0e }); someone(x - s * 2.5, FLOOR + .02, z + 4, s * .05, 0, { d: [rnd(), rnd(), 1, 0] }); }
      else { S.box(x - s * 1, FLOOR + .42, z, .7, .1, 3.6, { color: 0x9a5a34, gloss: .7 }); for (const d of [-1.4, 1.4]) S.box(x - s * 1, FLOOR, z + d, .5, .42, .12, { color: DARK, gloss: .8 }); if (rnd() < .75) someone(x - s * 1, FLOOR, z + rnd() * 2 - 1, -s * .05, 0, { d: [rnd(), rnd(), 0, 2] }); if (rnd() < .4) S.box(x - s * 1.6, FLOOR, z + 1.7, .35, .6, .5, { color: COATS[i % 10], gloss: .4 }); }
    }
  }

  // A noodle bar on the rider's platform (INVENTED name): counter, pots, stools, a paper-lantern row.

  { const x = 14.6, z = 20, y = FLOOR; S.box(x + .4, y, z, 3.6, 3.4, 8.4, { color: 0x5a2a20, kind: 2 }).box(x - 1.45, y, z, .1, 1.05, 8, { color: 0xc8502a, kind: 12, gloss: 1 }).box(x - 1.6, y + 1.05, z, .9, .1, 8.4, { color: 0xb87a44, gloss: .8 }).box(x - 1.43, y + 1.35, z, .08, 1.5, 7.6, { color: 0xffb060, glow: .75, kind: 1, win: .9 }).box(x - 1.9, y + 3.2, z, 2.4, .18, 8.8, { color: 0xb8321e, kind: 7 }).box(x - 2, y + 3.4, z, .3, 1.1, 7.6, { color: 0x2a1210 });
    S.letters('Lucky crater', { at: R.on(x - 2.12, y + 3.96, z), yaw: PI / 2, size: .6, color: 0xff8a3a, mode: 'lit', glow: 2, lift: .1 });
    for (let i = 0; i < 6; i++) { const q = z - 3.4 + i * 1.36; S.drum(x - 2.6, y + .6, q, .22, .22, .08, { seg: 10, color: 0xd84a2a }).drum(x - 2.6, y, q, .05, .05, .6, { seg: 6, color: STEEL }); if (i % 3 !== 1) someone(x - 2.55, y + .24, q, .05, 0, { d: [rnd(), rnd(), 0, 2] }); S.add(ico(.26, 1).scale(1, 1.25, 1), { color: 0xff6a30, glow: 1.6, at: [x - 2.8, y + 2.75, q + .5] }); if (i % 2) R.plume(x - 1.6, y + 1.1, q, 1, 1.9, 0xffd8b0, 1, .4); }
    someone(x - .9, y + .25, z + 1, -.05, 0, { color: 0xf0f0ea, d: [.2, .4, 1, 0] }); }
  await K.rest();

  // ---------- the mezzanine and its stairs ----------

  const D = 14; S.box(0, MEZZ - .8, MZ + D / 2, 2 * WALL, .8, D, { color: 0xb8b2a4, kind: 2, gloss: .5 }).box(0, MEZZ - .86, MZ + D / 2, 2 * WALL - 1, .06, D - 1, { color: 0x6a7074, kind: 5 }).box(0, MEZZ + .02, MZ + D / 2, 2 * WALL, .03, D, { color: 0xa8a49a, kind: 12, gloss: 1.1 });
  for (let z = MZ + 1.6; z < MZ + D; z += 2.7) for (const x of [-12, -8.3, -2, 2, 8.3, 12]) S.box(x, MEZZ - .98, z, 1.7, .1, .16, { color: 0xffe8c8, glow: 1.8 }).box(x, MEZZ - .92, z, 2, .08, .5, { color: DARK, gloss: .8 });
  for (const x of [-4.4, 4.4]) S.bar(p3(x, MEZZ - 1.15, MZ + .4), p3(x, MEZZ - 1.15, MZ + D), .16, { color: BRASS, gloss: 1, seg: 8 }).bar(p3(x * 1.12, MEZZ - 1.12, MZ + .4), p3(x * 1.12, MEZZ - 1.12, MZ + D), .1, { color: 0x3a7a9a, gloss: 1, seg: 8 });
  S.box(0, MEZZ - 1.05, MZ - .1, 2 * WALL - 13, 1.35, .3, { color: 0x0e3442, gloss: .9 }).box(0, MEZZ + .3, MZ - .12, 2 * WALL - 13, .1, .36, { color: BRASS, gloss: 1 }).box(0, MEZZ - 1.16, MZ - .14, 2 * WALL - 13, .1, .3, { color: CYAN, glow: 1.6 });
  S.letters('Lower Columbiad', { at: R.on(0, MEZZ - .38, MZ - .27), yaw: PI, size: .86, color: 0xffffff, mode: 'lit', glow: 1.7, lift: .1 });
  for (const s of [-1, 1]) { S.letters(s > 0 ? '出口 Exit' : 'Dome lifts', { at: R.on(s * 8.1, MEZZ - .38, MZ - .27), yaw: PI, size: .42, color: s > 0 ? 0x70ffa0 : 0xffd070, mode: 'lit', glow: 1.6, lift: .1 }); for (const q of [MZ + 1, MZ + D - 1]) S.drum(s * 5.4, -7, q, .5, .42, MEZZ + 6.2, { seg: 12, color: IVORY, gloss: .7 }); }
  for (const q of [MZ, MZ + D]) { S.box(0, MEZZ + 1.1, q, 2 * WALL - 13, .07, .1, { color: BRASS, gloss: 1 }); for (let x = -10; x <= 10; x += 2) S.box(x, MEZZ, q, .06, 1.1, .06, { color: STEEL, gloss: .9 }); R.air([0, MEZZ + .6, q], [10.4, 0, 0], [0, .5, 0], 0xa8e8ff, 2, .06); }
  for (let i = 0; i < 9; i++) someone(-9 + i * 2.2 + rnd(), MEZZ + .04, MZ + .5 + rnd() * .3, 0, -.05);
  for (let i = 0; i < 7; i++) { const z = MZ + 3 + i * 1.5; someone(-15 + rnd() * 5, MEZZ + .04, z, 22 + rnd() * 6, 0, { speed: 1 + rnd() * .6 }); }

  // Moving stairs, two to a platform, with lit sides. The steps are movers.

  const steps = [], Z0 = 17, RISE = MEZZ - FLOOR, RUN = MZ - Z0;
  for (const s of [-1, 1]) for (const [i, x] of [[0, 7], [1, 8.7]]) {
    const xx = s * x, lo = p3(xx, FLOOR, Z0), hi = p3(xx, MEZZ, MZ), dir = i ? 1 : -1;
    S.beam(lo.clone().add(p3(0, -.7, 0)), hi.clone().add(p3(0, -.7, 0)), 1.5, .7, { color: STEEL, kind: 2, gloss: .8 });
    for (const e of [-.78, .78]) { S.beam(lo.clone().add(p3(e, .35, -.4)), hi.clone().add(p3(e, .35, .4)), .08, .9, { color: 0x4a5a60, gloss: 1 }).beam(lo.clone().add(p3(e, .86, -.8)), hi.clone().add(p3(e, .86, .8)), .14, .1, { color: 0x101215, gloss: .7 }).beam(lo.clone().add(p3(e * .94, .1, -.4)), hi.clone().add(p3(e * .94, .1, .4)), .04, .07, { color: i ? 0x60ffa8 : CYAN, glow: 1.8 }); }
    for (let k = 0; k < 26; k++) steps.push([[xx, FLOOR - .32, Z0 - .4], [xx, MEZZ - .32, MZ + .2], { speed: .9 * dir, phase: k / 26, mode: 3 }]);
    for (let k = 0; k < 6; k++) { const v = (k + rnd() * .5) / 6; people.push([dir > 0 ? [xx, FLOOR, Z0] : [xx, MEZZ, MZ], dir > 0 ? [xx, MEZZ, MZ] : [xx, FLOOR, Z0], { speed: 0, phase: v, color: COATS[floor(rnd() * 10)], d: [rnd(), rnd(), 0, 4] }]); }
  }
  await R.movers(S => S.box(0, 0, 0, 1.4, .36, .62, { color: 0x565e64, gloss: .8 }).box(0, .34, -.29, 1.4, .04, .05, { color: 0xf0c040, glow: .6 }), steps);

  // ---------- the ends: the bore's mouths, and the shaft toward the dome ----------

  for (const e of [-1, 1]) {
    const sh = new THREE.Shape(), ring = (r0, r1, d, o, out = 0) => S.add(new THREE.LatheGeometry([[r0, 0], [r1, 0], [r1, d], [r0, d], [r0, 0]].map(q => new THREE.Vector2(...q)), 40).rotateX(PI / 2), { ...o, at: [0, 0, e > 0 ? HALF - 1.6 - out : -HALF + .6] });
    sh.moveTo(-WALL - 1, -7); sh.lineTo(WALL + 1, -7); sh.lineTo(WALL + 1, SPRING); for (let i = N; i >= 0; i--) sh.lineTo(arc(i)[0], arc(i)[1] + .3); sh.closePath();
    sh.holes.push(new THREE.Path().absarc(0, 0, 6.5, 0, TAU, true));
    if (e > 0) sh.holes.push(new THREE.Path([[-9, 7.4], [-7.6, 9.6], [-4, 11.4], [0, 12], [4, 11.4], [7.6, 9.6], [9, 7.4]].map(q => new THREE.Vector2(...q))));
    S.add(new THREE.ExtrudeGeometry(sh, { depth: .6, bevelEnabled: false, curveSegments: 40 }), { color: 0x7f8a8a, kind: 12, gloss: .9, at: [0, 0, e > 0 ? HALF - .7 : -HALF + .1] });
    ring(6.4, 7.4, 1, { color: STEEL, kind: 2, gloss: .9 }); ring(6.7, 6.95, 1.1, { color: e > 0 ? 0xffb050 : 0x60ffb0, glow: 1.6 }, .1);
    for (let k = 0; k < 24; k++) { const b = k / 24 * TAU; S.box(cos(b) * 7.18, sin(b) * 7.18 - .12, e > 0 ? HALF - 1.7 : -HALF + 1.7, .24, .24, .2, { color: DARK, gloss: .9 }); }
  }
  { const lz = HALF, C = { color: 0x8a7a68, kind: 2 };
    S.box(0, 6.9, lz + 34, 44, 60, 1, { color: 0x7a6a58, kind: 1, win: 1.5 }); for (const s of [-1, 1]) S.box(s * 21, 6.9, lz + 17, 1, 60, 34, { color: 0x7a6a58, kind: 1, win: 1.4 });
    S.box(0, 6.8, lz + 17, 44, .5, 34, { color: 0xa8a49a, kind: 12, gloss: 1 });
    for (let l = 0; l < 7; l++) { const y = 10 + l * 5; S.box(0, y, lz + 31.5, 42, .5, 4, C).box(0, y - .1, lz + 29.6, 42, .14, .14, { color: l % 2 ? WARM : PINK, glow: 1.8 }).box(0, y + 1.3, lz + 29.6, 42, .08, .08, { color: BRASS }); for (const s of [-1, 1]) S.box(s * 19, y, lz + 15, 4, .5, 30, C).box(s * 17, y - .1, lz + 15, .14, .14, 30, { color: l % 2 ? CYAN : WARM, glow: 1.6 }); }
    S.drum(0, 7.2, lz + 20, 2.6, 2.6, 60, { seg: 16, open: true, color: 0xffe8b8, glow: .6 }); for (let k = 0; k < 8; k++) S.box(cos(k / 8 * TAU) * 2.7, 7.2, lz + 20 + sin(k / 8 * TAU) * 2.7, .3, 60, .3, { color: DARK });
    R.air([0, 14, lz + 10], [14, 0, 0], [0, 9, 0], 0xffd8a0, 3, .4); }
  await K.rest();

  // ---------- people on the platforms ----------

  for (const s of [-1, 1]) {
    for (let k = -10; k < 10; k += 2) { const z = k * 6 + 3, n = floor(rnd() * 4); for (let i = 0; i < n; i++) someone(s * (EDGE + 1.5 + rnd() * 1.3), FLOOR + .02, z + (rnd() - .5) * 3, -s * .05, (rnd() - .5) * .03); }
    for (let i = 0; i < 15; i++) { const z = -58 + rnd() * 80, x = s * (6.8 + rnd() * 1.7), L = 14 + rnd() * 24; someone(x, FLOOR + .02, z, (rnd() - .5) * 1.5, z + L > 60 ? -L : L, { speed: .9 + rnd() * .8, d: [rnd(), rnd(), 0, rnd() < .12 ? 1 : 0] }); }
    for (let i = 0; i < 6; i++) { const z = -52 + i * 13 + rnd() * 5, x = s * (12 + rnd() * 1.5); someone(x, FLOOR + .02, z, .05, .02); someone(x + .9, FLOOR + .02, z + .3, -.05, -.02); }
  }

  // ---------- threedees ----------

  const H = { pos: [], nor: [], at: [], turn: [], col: [] }, C = new THREE.Color();
  const holo = (g, at, color, turn, kind = 0, seed = 0) => {
    if (g.index) g = g.toNonIndexed(); if (!g.attributes.normal) g.computeVertexNormals();
    const p = g.attributes.position, n = g.attributes.normal, own = g.attributes.color; C.set(color);
    for (let i = 0; i < p.count; i++) { H.pos.push(p.getX(i), p.getY(i), p.getZ(i)); H.nor.push(n.getX(i), n.getY(i), n.getZ(i)); H.at.push(...at); H.turn.push(turn, kind, seed); if (own) H.col.push(own.getX(i), own.getY(i), own.getZ(i)); else H.col.push(C.r, C.g, C.b); }
  };

  // The whale, 17 m long, nose at +z.

  { const prof = [[-9, .12, .1], [-7.5, .3, .42], [-5, .75, .9], [-2, 1.35, 1.45], [1, 1.75, 1.75], [4, 1.7, 1.6], [6.4, 1.3, 1.2], [7.8, .75, .7], [8.5, .1, .1]], M = 14, pos = [], pt = (i, k) => { const [z, w, h] = prof[i], b = k / M * TAU; return [cos(b) * w, sin(b) * h * (sin(b) < 0 ? 1.12 : .85) + .25 * (z > 4 ? (z - 4) * .12 : 0), z]; };
    const fine = []; for (let i = 0; i < prof.length - 1; i++) for (let j = 0; j < 3; j++) fine.push(prof[i].map((v, c) => v + (prof[i + 1][c] - v) * j / 3)); fine.push(prof.at(-1)); prof.splice(0, prof.length, ...fine);
    for (let i = 0; i < prof.length - 1; i++) for (let k = 0; k < M; k++) { const q = [pt(i, k), pt(i, k + 1), pt(i + 1, k + 1), pt(i + 1, k)]; pos.push(...q[0], ...q[1], ...q[2], ...q[0], ...q[2], ...q[3]); }
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); holo(g, [0, 8.1, -4], 0x1060ff, 0, 1, .1);
    const fin = (pts, y = 0) => { const v = []; for (let i = 1; i + 1 < pts.length; i++) for (const q of [pts[0], pts[i], pts[i + 1]]) v.push(q[0], q[2] ?? y, q[1]); const f = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); f.computeVertexNormals(); holo(f, [0, 8.1, -4], 0x48d0ff, 0, 1, .1); };
    for (const s of [-1, 1]) { fin([[0, -8.6], [s * .6, -8.2], [s * 1.9, -9.2], [s * 2.9, -10.6], [s * 1.6, -10.3], [0, -9.5]]); fin([[s * 1.5, 3.6, -.5], [s * 2.6, 3.4, -.7], [s * 4.6, 1.2, -1.1], [s * 5.6, -1.2, -1.2], [s * 3.6, .4, -.9], [s * 1.5, 1.8, -.5]]); }
    S.letters('See the sea', { at: R.on(0, 7.2, MZ + .4), yaw: PI, size: 1.2, color: 0x58c8ff, mode: 'holo', glow: 1.3 }); S.letters('Bluewater voyages, Earthside', { at: R.on(0, 6.1, MZ + .4), yaw: PI, size: .36, color: 0x9ae8ff, mode: 'holo', glow: 1.3 }); }

  // Things for sale turn over lit plinths between the columns.

  const figure = (scale, dance) => { const parts = []; person({ add(g, o) { parts.push([g.index ? g.toNonIndexed() : g, o]); return this; }, drum(x, y, z, r0, r1, h, o) { return this.add(new THREE.CylinderGeometry(r1, r0, h, 8).translate(x, y + h / 2, z), o); }, box(x, y, z, w, h, d, o) { return this.add(new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), o); } });
    return parts.filter(([, o]) => o.win !== 7 && o.color !== 0x2a2c30).map(([g, o]) => { if (o.at) g.translate(...o.at); if (dance && o.win === 4) g.translate(0, -1.4, 0).rotateZ(2.5).translate(0, 1.4, 0); if (dance && o.win === 3) g.translate(0, -1.4, 0).rotateZ(-1.1).translate(0, 1.4, 0); if (dance && (o.win === 1 || o.win === 5)) g.translate(0, -.88, 0).rotateZ(-.45).translate(0, .88, 0); return g.scale(scale, scale, scale); }); };
  const show = (x, z, w, i) => {
    const y = FLOOR, tint = [PINK, CYAN, 0xffa030, LIME, 0xa070ff, 0x50a8ff][i % 6];
    S.drum(x, y, z, 1.05, .9, .5, { seg: 20, color: DARK, gloss: 1 }).drum(x, y + .5, z, .85, .85, .05, { seg: 20, color: tint, glow: 1.4 }); R.air([x, y + 2, z], [1.5, 0, 0], [0, 1.6, 0], tint, 3, .28); R.plume(x, y + .5, z, 1.9, 2.8, tint, 1, .05);
    const at = [x, y + .75, z], s = i * .17, G = (g, c, turn = .6) => holo(g, at, c, turn, 0, s);
    if (w === 'dancer') for (const g of figure(1.55, true)) G(g, tint, 1.3);
    if (w === 'earth') { G(new THREE.IcosahedronGeometry(1, 3).translate(0, 1.35, 0), 0x2a7aff); for (let k = 0; k < 9; k++) G(new THREE.CircleGeometry(.2 + k % 3 * .14, 7).translate(0, 0, 1.02).rotateX(-1 + k * .27).rotateY(k * 2.4).translate(0, 1.35, 0), 0x50ff80); G(new THREE.TorusGeometry(1.5, .03, 4, 40).rotateX(1.3).translate(0, 1.35, 0), 0xffffff); }
    if (w === 'bowl') { G(new THREE.LatheGeometry([[.3, 0], [.4, .1], [.9, .5], [1.1, .95], [1.02, .95], [.8, .5]].map(q => new THREE.Vector2(...q)), 20).translate(0, .3, 0), 0xff5030); for (let k = 0; k < 7; k++) G(new THREE.TorusGeometry(.25 + k * .1, .045, 5, 18).rotateX(PI / 2 + .1 * sin(k * 3)).translate(.1 * sin(k * 2), 1.2 + .05 * (k % 3), .1 * cos(k * 2)), 0xffd060); for (const e of [0, .16]) G(new THREE.CylinderGeometry(.03, .045, 2.2, 5).rotateZ(.7).translate(.5 + e, 2, e), 0xffffff); }
    if (w === 'boot') { G(new THREE.BoxGeometry(.6, .28, 1.7).translate(0, .4, .1), 0xffffff); G(new THREE.CapsuleGeometry(.32, .7, 4, 10).rotateX(PI / 2).scale(1, .9, 1).translate(0, .78, .35), tint); G(new THREE.CylinderGeometry(.36, .32, 1.2, 12).translate(0, 1.4, -.35), tint); G(new THREE.TorusGeometry(.38, .07, 6, 18).rotateX(PI / 2).translate(0, 2, -.35), 0xffffff); for (let k = 0; k < 5; k++) G(new THREE.BoxGeometry(.5, .05, .08).rotateX(.5).translate(0, 1.05 + k * .19, .1 - k * .05), 0xffffff); for (const e of [-1, 1]) G(new THREE.ConeGeometry(.12, .5, 8).rotateX(PI).translate(e * .2, .02, -.4), 0xffb040); }
    if (w === 'cat') { G(new THREE.SphereGeometry(.62, 12, 9).scale(.8, 1.15, .9).translate(0, .75, 0), tint, .5); G(new THREE.SphereGeometry(.45, 12, 9).translate(0, 1.75, .12), tint, .5); for (const e of [-1, 1]) { G(new THREE.ConeGeometry(.17, .38, 4).translate(e * .25, 2.2, .1), 0xffffff, .5); G(new THREE.SphereGeometry(.08, 6, 5).translate(e * .17, 1.8, .52), 0xffffff, .5); } G(new THREE.TorusGeometry(.5, .08, 6, 16, 4).rotateY(1.2).translate(.2, .5, -.6), tint, .5); G(new THREE.TorusGeometry(.6, .04, 5, 24).rotateX(PI / 2).translate(0, 1.4, 0), 0xffffff, .5); }
  };
  [['dancer', 5.9 + 6, -48], ['bowl', 11.8, 6], ['cat', 11.8, -24], ['earth', 11.8, -36], ['boot', -11.8, -36], ['cat', -11.8, 0], ['dancer', -11.8, -12], ['earth', -11.8, 12], ['bowl', -11.8, -48]].forEach(([w, x, z], i) => show(x, z, w, i));

  // The screens on the walls: figures and shapes in flat color, one drawing each.

  for (const s of [-1, 1]) for (let i = 0; i < 15; i++) {
    const z = -56 + i * 8; if (z > 28 || i % 4 === 1) continue;
    const x = s * (WALL - .24), y = FLOOR + 3.15, n = floor(rnd() * 4), T = [[0x3a0a4a, PINK, CYAN], [0x06304a, CYAN, 0xffe070], [0x4a1a06, 0xffa030, 0xff4a60], [0x0a3a20, LIME, 0xffffff]][n], seed = rnd();
    const P = (g, c, lift) => { g.rotateY(-s * PI / 2); holo(g, [x - s * lift, y, z], c, 0, 2, seed); };
    P(new THREE.PlaneGeometry(4.5, 3), T[0], .02);
    if (n === 0) { P(new THREE.CircleGeometry(1, 28).translate(-.7, .1, 0), T[1], .05); P(new THREE.RingGeometry(1.15, 1.25, 32).translate(-.7, .1, 0), T[2], .06); for (let k = 0; k < 4; k++) P(new THREE.PlaneGeometry(1.4 - k * .25, .14).translate(1.25, .7 - k * .35, 0), k ? T[2] : 0xffffff, .06); }
    if (n === 1) { for (let k = 0; k < 7; k++) P(new THREE.PlaneGeometry(.36, .5 + 1.6 * abs(sin(k * 1.9))).translate(-1.7 + k * .55, -.1, 0), k % 3 ? T[1] : T[2], .05); P(new THREE.PlaneGeometry(3.8, .1).translate(0, -1.2, 0), 0xffffff, .05); }
    if (n === 2) { for (let k = 0; k < 3; k++) P(new THREE.CircleGeometry(.95 - k * .28, 6).translate(-1 + k * .2, 0, 0), [T[1], T[2], 0xffffff][k], .05 + k * .03); P(new THREE.PlaneGeometry(1.7, .3).translate(1.1, .5, 0), 0xffffff, .05); P(new THREE.PlaneGeometry(1.3, .18).translate(.95, 0, 0), T[1], .05); }
    if (n === 3) { P(new THREE.CircleGeometry(.42, 18).translate(0, .75, 0), T[1], .05); P(new THREE.CircleGeometry(1, 24, 0, PI).scale(.95, 1.35, 1).translate(0, -1.3, 0), T[1], .05); P(new THREE.PlaneGeometry(.9, .12).translate(-1.5, .9, 0), T[2], .05); P(new THREE.PlaneGeometry(.9, .12).translate(1.5, .5, 0), T[2], .05); }
  }
  const g = new THREE.BufferGeometry();
  for (const [k, v] of [['position', H.pos], ['normal', H.nor], ['aAt', H.at], ['aTurn', H.turn], ['aCol', H.col]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, 3));
  R.show(new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: R.uniforms, vertexShader: HOLO_V, fragmentShader: HOLO_F, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }))).renderOrder = 2;
  await K.rest();

  // Hanging signs over both platforms, and cleaning robots.

  for (const s of [-1, 1]) for (const z of [-44, -18, 8]) { const x = s * 7.2; S.box(x, 3.1, z, 3.8, .85, .22, { color: 0x0e2a36, gloss: .8 }).box(x, 3.02, z, 3.8, .07, .26, { color: s > 0 ? CYAN : 0xffa040, glow: 1.6 }); for (const d of [-1.6, 1.6]) S.bar(p3(x + d, 3.9, z), p3(x + d, vault(x + d), z), .03, { color: STEEL, seg: 4 }); S.letters(s > 0 ? 'Harriman 1 min' : 'Kaguya 4 min', { at: R.on(x, 3.55, z - .1), yaw: PI, size: .36, color: s > 0 ? 0x9af0ff : 0xffd080, mode: 'lit', glow: 1.6, lift: .06 }); }
  await R.movers(S => { S.drum(0, .05, 0, .42, .36, .5, { seg: 12, color: 0xe8e8e0, gloss: .8 }).drum(0, .55, 0, .3, .2, .16, { seg: 12, color: DARK }).box(0, .6, .28, .34, .1, .06, { color: CYAN, glow: 3 }).drum(0, 0, 0, .55, .5, .06, { seg: 14, color: 0xf0b030 }); }, [1, -1, 1].map((s, i) => [[s * 9, FLOOR + .02, -46 + i * 20], [s * 8.4, FLOOR + .02, -28 + i * 20], { speed: .7, mode: 1 }]));
  await R.movers(person, people);
  return R.done();
}
