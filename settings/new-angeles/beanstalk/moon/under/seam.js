// A stope beside the bore where miners cut a glittering band of ilmenite out of a cavern 216 m long: a drill rig with two
// booms at the far face, flood masts, a conveyor that carries the ore off through an adit, a loader, dust in the lamp
// beams and a crew with helmet lights. The mine, its machines and its signs are INVENTED, in Melange's ochre.
//
// It stands in the local space of workings() (sealed.js): x along the ride, y up, z out to the hint's side.

import * as THREE from 'three';
import { stand } from '../kit.js';
import { workings } from './sealed.js';
import { ico } from '../solid.js';

const V = THREE.Vector3, { sin, cos, max, min, abs, sqrt, PI, floor, exp } = Math;
const LO = -2.3, HI = 5.8, HALF = 80, END = 108, FLOOR = -5, DEEP = 64;
export const OPEN = { len: 2 * HALF, sides: 'right', lo: LO, hi: HI };

const OCHRE = 0xd08428, DARK = 0x2c2e30, STEEL = 0x8d8f8e, HAZARD = 0xe0a020;

// The cavern's plan: the face stands back(x) from the ride, deepest in the middle, and rounds in to the bore at both
// ends. The roof's crown rises to crown(x). along(u) spreads u from 0 to 1 over the length, closer at the ends.

const back = x => 7 + (DEEP - 7) * sqrt(max(0, 1 - (x / END) ** 4)), crown = x => 12 + 5.5 * (1 - (x / END) ** 2);
const along = u => { const s = 2 * u - 1; return END * Math.sign(s) * (.4 * abs(s) + .6 * sin(abs(s) * PI / 2)); };
const bump = (x, y, z) => .5 * sin(x * .5 + y * .9 + z * .3) + .32 * sin(x * 1.3 - z * 1.1 + y * 1.7) + .16 * sin(y * 3.1 + x * 2.7 + z * 2.2);

// The band runs up the face from left to right, BAND either side of bandAt(x). The miners have cut it back, deepest
// where the rig works, and the face leans in under the roof.

const TILT = .04, RISE = 4.8, BAND = 3.2, bandAt = x => RISE + TILT * x;
const cut = (x, y) => (abs(y - bandAt(x)) < BAND + .4 ? 1 : 0) * (x > -60 && x < 66 ? 2.2 + (x > 8 && x < 48 ? 1.8 : 0) : 0);
const lean = (x, y) => 4.5 * min(1, (back(x) - 7) / 30) * max(0, (y - 6) / (crown(x) - 7)) ** 2;
const face = (x, y) => back(x) + cut(x, y) + bump(x, y, 0) - lean(x, y);
const top = x => crown(x) - 1.2, rim = x => face(x, top(x)) + 1.5;

// The roof climbs from the window's head (q 0) to the face (q 1). heap() is the floor with its muck piles.

const roofY = (x, q) => HI + .25 + (crown(x) - HI - .25) * (1 - (1 - q) ** 5) - 1.2 * q ** 4;
const roofAt = (x, z) => roofY(x, max(0, min(1, (z - 2.7) / (rim(x) - 2.7))));
const heap = (x, z) => FLOOR + .16 * bump(x, 0, z) + 1.3 * exp(-((z - back(x) + 1.5) ** 2) / 7) + 3 * exp(-((x - 4) ** 2 / 50 + (z - back(x) + 5) ** 2 / 16))
  + 2.6 * exp(-((x + 68) ** 2 / 50 + (z - 24) ** 2 / 14)) + 1.6 * exp(-((x - 76) ** 2 / 40 + (z - 42) ** 2 / 14))
  + exp(-((x - 30) ** 2 / 30 + (z - 37) ** 2 / 10)) + .8 * exp(-((x + 24) ** 2 / 24 + (z - 38) ** 2 / 8)) + 1.2 * exp(-((x - 96) ** 2 / 20 + (z - 27) ** 2 / 10));

// The rig, the belt and the flood masts. Each mast is [x, z, aim].

const RX = 28, RK = 1.5, BZ = 22, BY = -3.9, X0 = -24, X1 = END - 1, MASTS = [[-40, 44, 3], [4, 50, -2], [50, 51, 3], [84, 38, -4]];

// Puffs of dust that rise and spread at the drills and the belt.

const DUST_V = `attribute vec3 aAt; attribute vec4 aHow; uniform float uTime; varying vec2 vUv; varying vec4 vHow;
  void main() {
    float k = fract(uTime * aHow.x + aHow.y); vUv = position.xy; vHow = vec4(k, aHow.yzw);
    vec4 p = modelViewMatrix * vec4(aAt + vec3(sin(aHow.y * 40.) * k * 2., k * 3.2, cos(aHow.y * 31.) * k * 2.), 1.);
    p.xy += position.xy * aHow.z * (.35 + k); gl_Position = projectionMatrix * p;
  }`;
const DUST_F = `varying vec2 vUv; varying vec4 vHow;
  float cell(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float vn(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); return mix(mix(cell(i), cell(i + vec2(1., 0.)), f.x), mix(cell(i + vec2(0., 1.)), cell(i + 1.), f.x), f.y); }
  void main() {
    float r = length(vUv), n = vn(vUv * 2.4 + vHow.y * 50.) * .6 + vn(vUv * 6. - vHow.y * 30. - vHow.x) * .4;
    gl_FragColor = vec4(vec3(1., .66, .36) * vHow.w * smoothstep(1., .2, r) * (.25 + .75 * n) * smoothstep(1., 0., r) * smoothstep(0., .12, vHow.x) * (1. - vHow.x), 1.);
  }`;

const WARM = [4.6, 3, 1.45], FLOOD = [5.4, 3.5, 1.7], RZ = face(RX, bandAt(RX)) - 6.6 - 5.6 * RK;
export const prep = (K, a) => {
  const W = workings(K, a, {
    key: 'seam', hoops: [.5, .58, .7], fog: [.014, .0105, .0075], haze: .0072,
    lamps: [
      ...MASTS.map(([x, z, t]) => ({ p: [x + t, 4.5, z + 5], c: FLOOD, r: 24 })),
      { p: [-78, 7, 24], c: [4, 2.2, .9], r: 22 }, { p: [102, 0, BZ], c: [4, 2.6, 1.2], r: 12 },
      ...[-42, 6, 54].map(x => ({ p: [x, 9, 12], c: WARM, r: 18 })),
      { p: [RX, 3, RZ + 11], c: [3, 3.4, 3.8], r: 11, on: '(.85 + .15 * sin(uTime * 23.))' }, { p: [X0 - 6, -1.5, BZ + 2], c: [2.4, 2.6, 2.8], r: 9 },
    ],

    // The ore: dark metal in the band, with grains that flash as the eye moves past them.

    glsl: `
      if (k > 19.5 && k < 20.5) {
        float mid = vP.y - ${RISE.toFixed(2)} - ${TILT.toFixed(3)} * vP.x - 1.3 * (vn(vec2(vP.x * .11, 4.)) - .5), rag = .7 * (vn(wall * .6 + 5.) - .5) + .3 * (vn(wall * 2.4) - .5), in_ = smoothstep(${BAND.toFixed(2)}, ${(BAND - .4).toFixed(2)}, abs(mid) + rag), vein = smoothstep(.22, .06, abs(mid - 4.6 + 2. * (vn(vec2(vP.x * .2, 9.)) - .5))) + smoothstep(.18, .05, abs(mid + 4.4 + 1.8 * (vn(vec2(vP.x * .16, 2.)) - .5)));
        in_ = max(in_ * step(.2, abs(n.z) + abs(n.x)), min(vein, 1.) * .8);
        vec3 ore = mix(vec3(.07, .06, .085), vec3(.21, .165, .23), vn(wall * 2.)) + .1 * vec3(.5, .35, .7) * smoothstep(.55, .8, vn(vec2(wall.x * .6, mid * 4.)));
        vec3 flash = vec3(0.);
        for (int i = 0; i < 3; i++) {
          float z = i == 0 ? .8 : i == 1 ? 2.4 : 7.; vec2 q = wall * z, id = floor(q), f = fract(q) - .5; float h = cell(id + 7.);
          vec3 g = normalize(vec3(cell(id), cell(id + 11.), cell(id + 23.)) - .5 + n * .35);
          float s = pow(abs(dot(g, eye)), i == 0 ? 9. : 16.) * smoothstep(.5, .38, abs(f.x + (h - .5) * f.y) + abs(f.y) * (.7 + .6 * h)) * (.45 + .55 * step(0., f.x + (h - .5) * f.y)) * (1. - smoothstep(.25, .9, px * z));
          flash += s * mix(vec3(.55, .8, 1.), mix(vec3(1., .75, .35), vec3(.85, .5, 1.), step(.75, h)), step(.45, h)) * (i == 0 ? .9 : i == 1 ? 1.5 : 2.4);
        }
        vec3 lit = ore * (L * 1.5 + vec3(.03)) + (flash + .1 * vec3(.45, .55, .9)) * (.12 + dot(L, vec3(.33)));
        c = mix(c * 1.25, lit, in_);
      }`,
  });

  // Dust from the drills.

  W.dust = new THREE.ShaderMaterial({ uniforms: { uTime: K.light.uTime }, vertexShader: DUST_V, fragmentShader: DUST_F, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  W.stands.push(stand(W.dust, { position: 3, aAt: 3, aHow: 4 }));
  return W;
};

export default async function build(K, a, W = prep(K, a)) {
  const { rnd } = K;
  W.open(K);
  const { D: S, B } = W, v = (x, y, z) => new V(x, y, z), bore = y => sqrt(max(B * B - y * y, 0)), rust = { color: 0x6a6866, kind: 23, gloss: .4 }, ochre = { color: OCHRE, kind: 2, gloss: .5 };
  const rock = { color: 0xffffff, kind: 20 };

  // ---------- the cavern ----------

  // The face rounds in to the bore at both ends. It rises past the roof's edge, so the two meet in a crease. Each half
  // is a mesh of its own.

  for (const h of [0, 1]) {
    await W.wide(S, 90, 40, (u, w) => { const x = along((h + u) / 2), y = FLOOR - .6 + w * (crown(x) + .4 - FLOOR + .6); return [x, y, face(x, y)]; }, rock);
    await W.flush(S);
  }

  // The roof climbs from the window's head to the face, with more rows near the bore. Then the floor.

  await W.wide(S, 110, 26, (u, w) => { const x = along(u), q = w * w, z = 2.7 + (rim(x) - 2.7) * q; return [x, roofY(x, q) + .6 * bump(x, 3, z) * min(1, q * 6), z]; }, rock);
  await W.flush(S);
  await W.wide(S, 110, 28, (u, w) => { const x = along(u), z = 5.6 + w * (back(x) + 2 - 5.6); return [x, heap(x, z), z]; }, { color: 0x8a7660, kind: 24 });
  await W.flush(S);

  // A vent duct hangs under the roof. A string of lamps lights the near floor.

  const DY = 10.6, DZ = 18;
  S.bar(v(-END, DY, DZ), v(END, DY, DZ), .62, { color: HAZARD, gloss: .3, seg: 10 });
  for (let x = -98; x <= 98; x += 14) {
    S.bar(v(x, DY + .5, DZ), v(x, roofAt(x, DZ) + .4, DZ), .05, { color: STEEL, seg: 4 }).bar(v(x + 7, DY, DZ - .66), v(x + 7, DY, DZ + .66), .66, { color: 0x8a6420, seg: 10 });
    const y = roofAt(x, 12) - 1.4;
    S.bar(v(x, y + .3, 12), v(x, roofAt(x, 12) + .4, 12), .04, { color: STEEL, seg: 4 }).box(x, y, 12, .9, .3, .9, { color: 0xffe2b0, glow: 4 });
    W.halo([x, y - .1, 12], [.6, .38, .17], 2.6); W.cone([x, y - .1, 12], [.08, -1, .2], 15, 6, [.05, .035, .018], 4);
  }

  // Flood masts throw beams on the face.

  for (const [x, z, t] of MASTS) {
    const y = heap(x, z), p = v(x, y + 8.5, z);
    for (let i = 0; i < 3; i++) S.bar(p, v(x + cos(i * 2.1 + .5) * 2.4, y - .2, z + sin(i * 2.1 + .5) * 2.4), .12, { color: HAZARD, seg: 4 });
    S.box(x, p.y - .3, z + .1, 3, .22, .3, rust);
    for (const e of [-1, 0, 1]) S.box(p.x + e, p.y, p.z + .2, .8, .6, .35, { color: 0xfff0d0, glow: 5.5 });
    W.halo([p.x, p.y + .3, p.z + .4], [1, .68, .32], 3.6); W.cone([p.x, p.y + .3, p.z + .5], [t * .08, -.16, 1], 17, 7, [.22, .15, .075], 4);
  }
  await K.rest();

  // ---------- the drill rig ----------

  // Two booms reach from a tracked body into the deepest cut. It is built round its own origin, then scaled by RK.

  const R = (x, y, z) => [RX + x * RK, FLOOR + .1 + y * RK, RZ + z * RK], r0 = S.parts.length;
  const tips = [[RX - 5.4, bandAt(RX - 5.4) - 1], [RX + 5.7, bandAt(RX + 5.7) + .8]].map(([x, y]) => [(x - RX) / RK, (y - FLOOR - .1) / RK]);
  for (const e of [-1, 1]) {
    S.box(e * 1.9, 0, -2, .9, 1.1, 6.4, { color: DARK, gloss: .3 });
    for (let k = -4; k < 5; k++) S.box(e * 1.9, -.02, -2 + k * .75, 1, 1.16, .3, rust);
    for (const k of [-3.2, 3.2]) S.add(new THREE.CylinderGeometry(.56, .56, .92, 14).rotateZ(PI / 2), { color: DARK, at: [e * 1.9, .56, -2 + k] });
  }
  S.box(0, .9, -2.4, 3.4, 1.7, 6, ochre).box(0, 2.6, -4, 3, 1.1, 2.6, { color: 0x6c7276, kind: 23, gloss: .5 }).box(-.7, 2.6, -.8, 1.9, 2.1, 1.9, ochre).box(-.7, 3.5, .17, 1.6, .9, .06, { color: 0x9fe8ff, glow: .9 }).box(-1.67, 3.5, -.8, .06, .9, 1.5, { color: 0xffd9a0, glow: 1.2 });
  S.box(0, 1.2, -5.46, 3.2, .5, .1, { color: HAZARD, kind: 7, glow: .3 }).drum(-.7, 4.75, -.8, .18, .14, .3, { seg: 8, color: 0xff8020, glow: 5 });
  W.halo(R(-.7, 4.9, -.8), [.9, .4, .1], 2.4);
  for (const e of [-1, 1]) { S.box(e * 1.3, 2.9, .7, .5, .4, .3, { color: 0xeaf6ff, glow: 6 }); W.halo(R(e * 1.3, 3.1, .9), [.8, .9, 1], 2.6); W.cone(R(e * 1.3, 3.1, .9), [e * .2, .22, 1], 13, 5, [.16, .18, .2], 4); }
  const joints = tips.map(([x, y], i) => [v(i ? 1 : -1, 2.2, .4), v(x / 2 + (i ? 1.4 : -1.4), max(4.2, y), 3.6), v(x, y, 5.6)]);
  for (const [p, q, r] of joints) {
    S.beam(p, q, .55, .6, ochre).beam(q, r, .42, .46, ochre).add(ico(.46, 1), { color: STEEL, gloss: .8, at: q }).add(ico(.4, 1), { color: STEEL, gloss: .8, at: r });
    S.bar(p.clone().add(v(0, -.5, 0)), p.clone().lerp(q, .7), .12, { color: STEEL, gloss: 1, seg: 8 });
  }
  const M = new THREE.Matrix4().makeScale(RK, RK, RK).setPosition(RX, FLOOR + .1, RZ);
  for (let i = r0; i < S.parts.length; i++) S.parts[i].applyMatrix4(M);
  for (const j of joints) for (const p of j) p.applyMatrix4(M);
  for (const [, , r] of joints) S.beam(v(r.x, r.y - .15, r.z - 2.4), v(r.x, r.y - .15, face(r.x, r.y) + 1.6), .45, .33, { color: 0x6c7276, kind: 23, gloss: .6 });
  await W.flush(S);

  // ---------- the conveyor ----------

  // The belt runs from the feeder to an adit in the far end wall. Its stands are 6 m apart.

  for (const e of [-1, 1]) S.beam(v(X0, BY - .3, BZ + e * 1.05), v(X1 + 3, BY - .3, BZ + e * 1.05), .16, .42, ochre);
  S.box((X0 + X1 + 3) / 2, BY - .1, BZ, X1 + 3 - X0, .08, 1.8, { color: 0x1a1a1b, gloss: .3 });
  for (let x = X0; x <= X1; x += 6) { for (const e of [-1, 1]) S.bar(v(x, FLOOR, BZ + e * 1.2), v(x, BY - .2, BZ + e * .95), .09, rust); S.bar(v(x, BY - .25, BZ - 1), v(x, BY - .25, BZ + 1), .12, { color: STEEL, gloss: .8, seg: 8 }); if (floor(x / 6) % 2) S.box(x, BY - .2, BZ - 1.15, .5, .1, .06, { color: 0xffb040, glow: 3 }); }

  // The feeder: a hopper at the belt's start that the loader tips into.

  const FX = X0 - 1;
  S.add(new THREE.CylinderGeometry(3, 1.1, 2.6, 4).rotateY(PI / 4), { ...ochre, at: [FX, BY + 2.4, BZ] }).box(FX, BY + 3.6, BZ, 4.6, .22, 4.6, { color: HAZARD, kind: 7 }).box(FX, BY + 3.7, BZ, 3.8, .3, 3.8, { color: 0x2a2730, kind: 20 });
  for (const [x, z] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) S.beam(v(FX + x, FLOOR, BZ + z), v(FX + x, BY + 3.6, BZ + z), .24, .24, rust);

  // The adit: a portal in the end wall where the belt leaves, lit inside.

  { const x = 106.2, w = 5.2, h = 5.4, c = { color: 0x9c968c, kind: 22 };
    S.box(x + .9, FLOOR - .2, BZ, .3, h + .2, w, { color: 0x0c0c0d, gloss: .1 }).box(x, FLOOR - .2, BZ - w / 2 - .5, 1.4, h + .2, 1, c).box(x, FLOOR - .2, BZ + w / 2 + .5, 1.4, h + .2, 1, c).box(x, FLOOR + h, BZ, 1.6, 1.2, w + 2.2, c);
    S.box(x - .82, FLOOR + h + .3, BZ, .06, .5, w + 1.6, { color: HAZARD, kind: 7, glow: .3 }).box(x + .6, FLOOR + h - .5, BZ, .3, .25, 2.4, { color: 0xffe2b0, glow: 4 });
    W.halo([x - .2, FLOOR + h - .6, BZ], [.7, .45, .2], 3); W.sign('ORE PASS 6', [x - .86, FLOOR + h + 1.8, BZ], [-1, 0], { size: .8, align: 'center', color: 0xffd8a0, mode: 'lit', glow: 1.6, back: 0x33281c }); }
  await K.rest();

  // ---------- the crew and their things ----------

  const helmet = (x, y, z, yaw, o = {}) => { const h = W.person(S, x, y, z, yaw, { trim: 0xd9702c, glow: 2.6, ...o }), d = [-sin(yaw), -.22, cos(yaw)]; W.halo(h.toArray(), [.4, .43, .46], .7); W.cone(h.toArray(), d, 7, 1.9, [.07, .075, .08], 3); };
  for (const [x, z, yaw, suit, arm, bend] of [[RX - 9, RZ + 3, .1, 0xd8d2c4, 1.2, .1], [RX + 9, RZ + 2, .5, 0xe8a050, .9, .2], [RX - 4, RZ - 9, .5, 0xd8d2c4, .6, .5], [-20, 51, -.3, 0xe8622a, 1.4, .1], [X0 - 4, BZ + 4, .7, 0xe8a050, .3, 0], [X0 - 2.4, BZ + 4.6, 1.9, 0xd8d2c4, .9, 0], [62.5, 56.5, .3, 0xe8622a, 1.2, .2], [65.5, 56.8, -.2, 0xd8d2c4, 1.3, .1], [42, 32, .2, 0xe8a050, .4, .5], [45.5, 33, 1.2, 0xd8d2c4, .8, 0]]) helmet(x, heap(x, z), z, yaw, { suit, arm, bend });
  for (let i = 0; i < 44; i++) {
    const x = -100 + rnd() * 200, z = i % 3 ? back(x) - 5 + rnd() * 3 : 7.6 + rnd() * 3, h = .5 + rnd() * .9;
    if (abs(x - RX) < 9 || z < 7) continue;
    if (i % 3) S.add(new THREE.IcosahedronGeometry(h * 1.3, 0), { ...rock, at: [x, heap(x, z) + .2, z] }); else S.box(x, FLOOR, z, h * 1.6, h * 1.2, h * 1.2, { yaw: rnd() * .6, color: [OCHRE, 0x6f7a80, 0x7a4426][i % 9 / 3], kind: 23, gloss: .4 });
  }

  // A refuge chamber for the crew, with a lit door and a beacon on its roof.

  { const x = -58, z = 42, y = heap(x, z) - .2;
    S.box(x, y, z, 9, 3.4, 3.6, { color: 0xd8d2c4, kind: 4, gloss: .3 }).box(x, y + 3.4, z, 9.4, .3, 4, { color: STEEL, kind: 2, gloss: .5 });
    S.box(x - 2.6, y + .2, z - 1.82, 1.2, 2.2, .06, { color: 0x9fe8ff, glow: 1.4 }).box(x + 1.4, y + 2.15, z - 1.84, 4.4, .9, .06, { color: 0x33281c, gloss: .3 }).drum(x + 3.6, y + 3.7, z, .22, .18, .4, { seg: 8, color: 0x60ff90, glow: 5 });
    W.halo([x + 3.6, y + 4, z], [.2, .8, .4], 2.2); W.halo([x - 2.6, y + 2.7, z - 2.1], [.5, .8, 1], 1.6);
    W.sign('REFUGE', [x + 1.4, y + 2.6, z - 1.9], [0, -1], { size: .6, align: 'center', color: 0x9fffc0, mode: 'lit', glow: 1.6 }); }

  // A haul truck waits by the belt for its next load.

  { const x = 72, z = 31, y = heap(x, z) + .05;
    for (const dx of [-3.2, 2, 4.2]) for (const e of [-1.5, 1.5]) S.add(new THREE.CylinderGeometry(1, 1, .8, 14).rotateX(PI / 2), { color: 0x1c1c1d, at: [x + dx, y + 1, z + e] });
    S.box(x + .4, y + 1.2, z, 9.4, .9, 2.4, { color: DARK, gloss: .3 }).box(x + 1.8, y + 2.1, z, 6.6, 2.3, 3.4, ochre).box(x + 1.8, y + 4.4, z, 6.8, .25, 3.6, { color: HAZARD, kind: 7 });
    S.box(x - 3.3, y + 2.1, z + .5, 2, 2.3, 2.2, ochre).box(x - 4.32, y + 3.1, z + .5, .06, .9, 1.8, { color: 0x9fe8ff, glow: .9 }).drum(x - 3.3, y + 4.4, z + .5, .16, .12, .26, { seg: 8, color: 0xff8020, glow: 5 });
    for (const e of [-.9, .9]) S.box(x - 4.4, y + 1.8, z + e, .12, .3, .4, { color: 0xf4fbff, glow: 6 });
    for (let k = 0; k < 7; k++) S.add(ico(.7, 0), { ...rock, at: [x + .2 + k * .9, y + 4.5, z + .8 * sin(k * 2.3)] });
    W.halo([x - 4.6, y + 1.95, z], [.7, .8, .9], 2.2); }

  // Cable reels by the face.

  for (const [x, z] of [[-12, 54], [-7.5, 55]]) { const y = heap(x, z) + 1.3; S.add(new THREE.CylinderGeometry(1.3, 1.3, 1.1, 16).rotateX(PI / 2), { color: 0x7a4426, kind: 23, gloss: .4, at: [x, y, z] }).add(new THREE.CylinderGeometry(.9, .9, 1.16, 12).rotateX(PI / 2), { color: 0x1c1c1d, at: [x, y, z] }); }

  // Core boxes on a rack, and a prop crew's jack legs against the face.

  for (const x of [40, 43]) { for (const e of [-1.2, 1.2]) for (const z of [29.6, 31]) S.box(x + e, FLOOR, z, .12, 3, .12, rust); for (let k = 0; k < 4; k++) S.box(x, FLOOR + .5 + k * .7, 30.3, 2.5, .1, 1.5, rust).box(x, FLOOR + .6 + k * .7, 30.3, 2.2, .26, 1.2, { color: [0x9a927e, 0x4a4456, 0xb08a5c, 0x6c6a70][(k + x) % 4], gloss: .8 }); }
  const jacks = [62, 66].map(x => { const y = bandAt(x) - 2.4, z0 = face(x, y) - 3.4; S.bar(v(x, heap(x, z0), z0), v(x, y, z0 + 1.4), .12, { color: STEEL, gloss: 1, seg: 8 }).beam(v(x, y, z0 + .6), v(x, y + .3, face(x, y) + .6), .34, .34, ochre).box(x, y + .3, z0 + .8, .3, .1, .5, { color: 0xffb040, glow: 3 }); return [x, y, face(x, y) - .2]; });
  W.sign('MELANGE  SEAM 6', [-2, 12.6, face(-2, 12.6) - 2.2], [0, -1], { size: 2.4, align: 'center', color: 0xffd8a0, mode: 'lit', glow: 1.7, back: 0x33281c });
  W.halo([-2, 14.6, face(-2, 12.6) - 3.6], [.5, .34, .16], 9);
  for (let i = 0; i < 260; i++) { const x = -98 + rnd() * 196; W.mote([x, -4 + rnd() * 15, 7.5 + rnd() * (back(x) - 10)], [1, .7, .4]); }

  // ---------- the window ----------

  const n = 28, st = 2 * HALF / n;
  for (let i = 0; i < n; i++) {
    const x = i * st - HALF, x1 = Math.min(x + st + .02, HALF);
    for (const y of [LO, HI]) S.beam(v(x, y, bore(y) + .12), v(x1, y, bore(y) + .12), .5, .5, { color: 0x4c5254, kind: 23, gloss: .5 });
    S.box(x + st / 2, LO + .26, bore(LO) + .3, st, .08, .12, { color: 0xffb050, glow: 1.2 }).box(x + st / 2, HI - .34, bore(HI) + .16, st, .08, .14, { color: 0xffd9a0, glow: 1 });
    if (i && i % 2 === 0) S.beam(v(x, LO, bore(LO) + .3), v(x, HI, bore(HI) + .2), .2, .26, { color: DARK, gloss: .6 });
  }
  for (const e of [-1, 1]) W.arch(S, e * HALF, 1, B - .3, B + 1.2, Math.asin(LO / B), Math.asin(HI / B), 16, (t, r) => [r * sin(t), r * cos(t)], { color: 0x9c968c, kind: 22 });
  await W.flush(S);

  // ---------- what moves ----------

  const drills = joints.map(([, , r]) => {
    S.box(r.x, r.y + .08, r.z - 1.35, .75, .75, 2.25, ochre).bar(v(r.x, r.y + .48, r.z), v(r.x, r.y + .48, face(r.x, r.y) + 3), .15, { color: 0xc8ccd0, gloss: 1, seg: 8 }).box(r.x, r.y + .84, r.z - .9, .24, .15, .75, { color: 0xffb040, glow: 3 });
    return W.mesh(S, r.toArray());
  });

  // Ore on the belt, a lump every PITCH meters, so the belt runs on when it jumps back by one.

  const PITCH = 6;
  for (let x = X0 + 2; x < X1 - PITCH; x += PITCH) for (let k = 0; k < 8; k++) { const h = k * 7.3 + 1, r = .2 + .2 * abs(sin(h * 3)); S.add(ico(r, 0), { color: k % 3 ? 0x8a8494 : 0x6a5a4c, gloss: 1.4, at: [x + k * .74, BY + r * .5, BZ + .5 * sin(h * 5)] }); }
  const ore = W.mesh(S, [0, BY, BZ]);

  // The loader drives from the stockpile to the feeder with a full bucket and backs away.

  const LX = X0 - 36;
  { const y = FLOOR + .1, z = BZ, c = LX;
    for (const x of [-1.9, 1.9]) for (const e of [-1.25, 1.25]) S.add(new THREE.CylinderGeometry(.85, .85, .7, 14).rotateX(PI / 2), { color: 0x1c1c1d, at: [c + x, y + .85, z + e] }).add(new THREE.CylinderGeometry(.4, .4, .74, 10).rotateX(PI / 2), { color: OCHRE, at: [c + x, y + .85, z + e] });
    S.box(c - .6, y + .9, z, 4.6, 1.2, 1.9, ochre).box(c - 2, y + 2.1, z, 1.8, .7, 1.7, { color: 0x6c7276, kind: 23 }).box(c + .3, y + 2.1, z, 1.4, 1.5, 1.5, ochre).box(c + 1.02, y + 2.6, z, .06, .8, 1.2, { color: 0x9fe8ff, glow: 1 });
    for (const e of [-.8, .8]) S.beam(v(c + 1.4, y + 1.5, z + e), v(c + 3.4, y + 1, z + e), .24, .3, ochre).box(c + 1.7, y + 2, z + e, .2, .28, .36, { color: 0xf4fbff, glow: 7 });
    S.box(c + 4, y + .4, z, 1.7, .3, 2.9, rust).box(c + 3.2, y + .4, z, .25, 1.3, 2.9, rust); for (const e of [-1.4, 1.4]) S.box(c + 4, y + .4, z + e, 1.7, 1, .14, rust);
    for (let k = 0; k < 6; k++) S.add(ico(.5, 0), { ...rock, at: [c + 3.7 + (k % 2) * .6, y + 1.2, z - 1 + k * .4] });
    S.drum(c + .3, y + 3.6, z, .16, .12, .26, { seg: 8, color: 0xff8020, glow: 5 }); }
  const loader = W.mesh(S, [LX, FLOOR, BZ]);

  // A miner walks the belt line.

  W.person(S, 0, FLOOR + .05, BZ - 3, -PI / 2, { suit: 0xe8622a, glow: 2.6, arm: .4 });
  const miner = W.mesh(S, [0, FLOOR, BZ - 3]);

  const puffs = [];
  for (const [x, y, z] of [...joints.map(([, , r]) => [r.x, r.y, face(r.x, r.y) + .3]), ...jacks]) for (let i = 0; i < 9; i++) puffs.push([x, y, z, .3 + rnd() * .15, rnd(), 4.5 + rnd() * 1.5, .22]);
  for (let i = 0; i < 6; i++) puffs.push([FX, BY + 3.4, BZ, .2 + rnd() * .1, rnd(), 2.8, .16], [LX - 4 + rnd() * 5, FLOOR + 1.5, BZ + 2, .12, rnd(), 3.6, .13], [X0 + 10 + rnd() * 120, BY, BZ, .15, rnd(), 1.8, .07]);
  const pos = [], where = [], how = [];
  for (const [x, y, z, ...h] of puffs) { const p = W.spot(x, y, z); for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { pos.push(i, j, 0); where.push(p.x - a.x, p.y - a.y, p.z - a.z); how.push(...h); } }
  const g = new THREE.BufferGeometry();
  for (const [k, d, n] of [['position', pos, 3], ['aAt', where, 3], ['aHow', how, 4]]) g.setAttribute(k, new THREE.Float32BufferAttribute(d, n));
  const dust = new THREE.Mesh(g, W.dust);
  dust.position.set(a.x, a.y, a.z); dust.frustumCulled = false; dust.renderOrder = 3;
  S.group.add(dust);

  const api = W.done(t => {
    drills.forEach((m, i) => { const r = joints[i][2], push = (t * .13 + i * .45) % 1; m.position.copy(W.spot(r.x, r.y, r.z - 1.8 + 2.25 * min(push * 1.3, 1) * (push < .9 ? 1 : (1 - push) * 10) + .05 * sin(t * 60))); });
    ore.position.copy(W.spot(t * 1.7 % PITCH, BY, BZ));
    const k = .5 - .5 * cos(t * .28); loader.position.copy(W.spot(LX + 28 * k, FLOOR + .03 * sin(t * 9), BZ));
    const w = t * .03 % 1; miner.position.copy(W.spot(-14 + 80 * w, FLOOR + .16 * abs(sin(t * 3)), BZ - 3));
  });

  // Nothing draws for a camera above ground.

  return { update(t, dt, cam) { if (cam && cam.position.y > K.at(cam.position.x, cam.position.z)) S.group.visible = false; else api.update(t, dt, cam); } };
}
