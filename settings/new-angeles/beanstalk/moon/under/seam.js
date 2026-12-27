// A stope beside the bore where miners cut a glittering band of ilmenite: a drill rig with two booms, a conveyor that
// carries the ore away, a loader, dust in the lamp beams and a crew with helmet lights. The mine, its machines and its
// signs are INVENTED, in Melange's ochre.
//
// It stands in the local space of workings() (sealed.js): x along the ride, y up, z out to the hint's side.

import * as THREE from 'three';
import { workings } from './sealed.js';

const V = THREE.Vector3, { sin, cos, max, min, abs, sqrt, PI, floor } = Math, TAU = PI * 2;
const LO = -2.3, HI = 4.9, HALF = 42, END = 56, FLOOR = -5, ROOF = 10.5, FACE = 28;
export const OPEN = { len: 2 * HALF, sides: 'right', lo: LO, hi: HI };

const OCHRE = 0xd08428, DARK = 0x2c2e30, STEEL = 0x8d8f8e, HAZARD = 0xe0a020;

// The band runs up the face from left to right. bandAt(x) is its middle on the face.

const TILT = .13, RISE = 1.6, bandAt = x => RISE + TILT * x;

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

export default async function build(K, a) {
  const { rnd } = K, WARM = [4.6, 3, 1.45];
  const W = workings(K, a, {
    key: 'seam', hoops: [.5, .58, .7], fog: [.014, .0105, .0075], haze: .0085,
    lamps: [
      { p: [-3, 5.5, 14], c: [5.4, 3.5, 1.7], r: 17 }, { p: [20, 6, 14], c: WARM, r: 16 }, { p: [-26, 5.5, 15], c: WARM, r: 16 }, { p: [42, 4, 14], c: [5, 3, 1.4], r: 16 }, { p: [-46, 4, 14], c: [4, 2.2, .9], r: 14 },
      { p: [8, 0, 22.5], c: [3, 3.4, 3.8], r: 9, on: '(.85 + .15 * sin(uTime * 23.))' }, { p: [-15, -2, 20], c: [2.4, 2.6, 2.8], r: 8 },
    ],

    // The ore: dark metal in the band, with grains that flash as the eye moves past them.

    glsl: `
      if (k > 19.5 && k < 20.5) {
        float mid = vP.y - ${RISE.toFixed(2)} - ${TILT.toFixed(3)} * vP.x - .9 * (vn(vec2(vP.x * .16, 4.)) - .5), rag = .5 * (vn(wall * .8 + 5.) - .5) + .25 * (vn(wall * 3.) - .5), in_ = smoothstep(2.15, 1.8, abs(mid) + rag), vein = smoothstep(.16, .04, abs(mid - 3.2 + 1.6 * (vn(vec2(vP.x * .3, 9.)) - .5))) + smoothstep(.12, .03, abs(mid + 3. + 1.4 * (vn(vec2(vP.x * .24, 2.)) - .5)));
        in_ = max(in_ * step(.2, abs(n.z) + abs(n.x)), min(vein, 1.) * .8);
        vec3 ore = mix(vec3(.07, .06, .085), vec3(.21, .165, .23), vn(wall * 2.6)) + .1 * vec3(.5, .35, .7) * smoothstep(.55, .8, vn(vec2(wall.x * .8, mid * 6.)));
        vec3 flash = vec3(0.);
        for (int i = 0; i < 3; i++) {
          float z = i == 0 ? 1.1 : i == 1 ? 3.1 : 8.; vec2 q = wall * z, id = floor(q), f = fract(q) - .5; float h = cell(id + 7.);
          vec3 g = normalize(vec3(cell(id), cell(id + 11.), cell(id + 23.)) - .5 + n * .35);
          float s = pow(abs(dot(g, eye)), i == 0 ? 9. : 16.) * smoothstep(.5, .38, abs(f.x + (h - .5) * f.y) + abs(f.y) * (.7 + .6 * h)) * (.45 + .55 * step(0., f.x + (h - .5) * f.y)) * (1. - smoothstep(.25, .9, px * z));
          flash += s * mix(vec3(.55, .8, 1.), mix(vec3(1., .75, .35), vec3(.85, .5, 1.), step(.75, h)), step(.45, h)) * (i == 0 ? .75 : i == 1 ? 1.5 : 2.4);
        }
        vec3 lit = ore * (L * 1.5 + vec3(.03)) + (flash + .1 * vec3(.45, .55, .9)) * (.12 + dot(L, vec3(.33)));
        c = mix(c * 1.25, lit, in_);
      }`,
  });
  const { D: S, B } = W, v = (x, y, z) => new V(x, y, z), bore = y => sqrt(max(B * B - y * y, 0)), rust = { color: 0x6a6866, kind: 23, gloss: .4 }, ochre = { color: OCHRE, kind: 2, gloss: .5 };
  const bump = (x, y, z) => .5 * sin(x * .5 + y * .9 + z * .3) + .32 * sin(x * 1.3 - z * 1.1 + y * 1.7) + .16 * sin(y * 3.1 + x * 2.7 + z * 2.2);

  // ---------- the stope ----------

  // The face is stepped where the miners have cut the band back. The rig works in the deepest cut.

  const cut = (x, y) => (abs(y - bandAt(x)) < 2.5 ? 1 : 0) * (x > -34 && x < 14 ? 2.2 + (x > -6 ? 1.6 : 0) : 0);
  const face = (x, y) => FACE + cut(x, y) + bump(x, y, 0) - 3.5 * max(0, (y - 6) / 5) ** 2;
  const heap = (x, z) => FLOOR + .16 * bump(x, 0, z) + 2.6 * Math.exp(-((x + 17) ** 2 / 20 + (z - 26) ** 2 / 9)) + 1.5 * Math.exp(-((x - 26) ** 2 / 40 + (z - 27) ** 2 / 9));
  W.sheet(S, 150, 34, (u, w) => { const x = (u - .5) * 2 * END, y = FLOOR - .6 + w * (ROOF - FLOOR + 1.6); return [x, y, face(x, y)]; }, { color: 0xffffff, kind: 20 });
  W.sheet(S, 80, 16, (u, w) => { const x = (u - .5) * 2 * END, z = 6 + w * 22; return [x, ROOF + .6 * bump(x, 3, z) - 1.4 * abs(w - .5), z]; }, { color: 0xffffff, kind: 20 });
  W.sheet(S, 90, 26, (u, w) => { const x = (u - .5) * 2 * END, z = 5.6 + w * 25; return [x, heap(x, z), z]; }, { color: 0x8a7660, kind: 24 });
  for (const e of [-1, 1]) W.sheet(S, 14, 14, (u, w) => { const z = 5.6 + u * 27, y = FLOOR - .6 + w * (ROOF - FLOOR + 1.6); return [e * END + bump(0, y, z), y, z]; }, { color: 0xffffff, kind: 20 });
  await K.rest();

  // Steel sets hold the roof: posts, caps and mesh, with a lamp under each cap.

  for (let x = -49; x <= 50; x += 14) {
    for (const z of [8.6, 24.6]) { S.beam(v(x, FLOOR, z), v(x, ROOF - 1, z), .5, .5, ochre).box(x, FLOOR, z, 1.2, .3, 1.2, rust); S.box(x, FLOOR + 1.6, z, .56, .9, .56, { color: HAZARD, kind: 7 }); }
    S.beam(v(x, ROOF - 1, 7), v(x, ROOF - 1, 26.5), .6, .7, ochre).beam(v(x, ROOF - 3.4, 8.6), v(x, ROOF - 1, 11.4), .3, .3, ochre).beam(v(x, ROOF - 3.4, 24.6), v(x, ROOF - 1, 21.8), .3, .3, ochre);
    S.box(x + .4, ROOF - 1.9, 16, .7, .3, 1.8, { color: 0xffe2b0, glow: 4 }); W.halo([x + .4, ROOF - 1.8, 16], [.6, .38, .17], 2.6); W.cone([x + .4, ROOF - 1.9, 16], [.1, -1, .15], 13, 5.5, [.06, .04, .02], 4);
  }
  for (const [y, z, r, c] of [[7.6, 24, .55, 0xb06a2c], [6.6, 24.6, .16, 0x7f8b92]]) S.bar(v(-END, y, z), v(END, y, z), r, { color: c, kind: 23, gloss: .5, seg: 10 });

  // ---------- the drill rig ----------

  // Two booms reach from a tracked body to the band. Their drills hammer in and out.

  const RX = 6, RZ = 18.5, G = FLOOR + .1, tips = [[2.4, bandAt(2.4) - .7], [9.8, bandAt(9.8) + .5]];
  for (const e of [-1, 1]) {
    S.box(RX + e * 1.9, G, RZ - 2, .9, 1.1, 6.4, { color: DARK, gloss: .3 });
    for (let k = -4; k < 5; k++) S.box(RX + e * 1.9, G - .02, RZ - 2 + k * .75, 1, 1.16, .3, rust);
    for (const k of [-3.2, 3.2]) S.add(new THREE.CylinderGeometry(.56, .56, .92, 14).rotateZ(PI / 2), { color: DARK, at: [RX + e * 1.9, G + .56, RZ - 2 + k] });
  }
  S.box(RX, G + .9, RZ - 2.4, 3.4, 1.7, 6, ochre).box(RX, G + 2.6, RZ - 4, 3, 1.1, 2.6, { color: 0x6c7276, kind: 23, gloss: .5 }).box(RX - .7, G + 2.6, RZ - .8, 1.9, 2.1, 1.9, ochre).box(RX - .7, G + 3.5, RZ + .17, 1.6, .9, .06, { color: 0x9fe8ff, glow: .9 }).box(RX - 1.67, G + 3.5, RZ - .8, .06, .9, 1.5, { color: 0xffd9a0, glow: 1.2 });
  S.box(RX, G + 1.2, RZ - 5.46, 3.2, .5, .1, { color: HAZARD, kind: 7, glow: .3 }).drum(RX - .7, G + 4.75, RZ - .8, .18, .14, .3, { seg: 8, color: 0xff8020, glow: 5 });
  W.halo([RX - .7, G + 5, RZ - .8], [.9, .4, .1], 1.6);
  for (const e of [-1, 1]) { const p = [RX + e * 1.3, G + 2.9, RZ + .7]; S.box(...p, .5, .4, .3, { color: 0xeaf6ff, glow: 6 }); W.halo([p[0], p[1] + .2, p[2] + .2], [.8, .9, 1], 1.8); W.cone([p[0], p[1] + .2, p[2] + .2], [e * .2, .22, 1], 9, 3.4, [.16, .18, .2], 4); }
  const joints = tips.map(([x, y], i) => [v(RX + (i ? 1 : -1), G + 2.2, RZ + .4), v((RX + x) / 2 + (i ? 1.4 : -1.4), max(G + 4.2, y), RZ + 3.6), v(x, y, RZ + 5.6)]);
  for (const [p, q, r] of joints) {
    S.beam(p, q, .55, .6, ochre).beam(q, r, .42, .46, ochre).add(new THREE.IcosahedronGeometry(.46, 1), { color: STEEL, gloss: .8, at: q }).add(new THREE.IcosahedronGeometry(.4, 1), { color: STEEL, gloss: .8, at: r });
    S.bar(p.clone().add(v(0, -.5, 0)), p.clone().lerp(q, .7), .12, { color: STEEL, gloss: 1, seg: 8 });
    S.beam(v(r.x, r.y - .1, r.z - 1.6), v(r.x, r.y - .1, FACE + 1.6), .3, .22, { color: 0x6c7276, kind: 23, gloss: .6 });
  }
  await K.rest();

  // ---------- the conveyor ----------

  const BZ = 13.6, BY = -3.9, X0 = -54, X1 = 30;
  for (const e of [-1, 1]) S.beam(v(X0, BY - .3, BZ + e * 1.05), v(X1, BY - .3, BZ + e * 1.05), .16, .42, ochre);
  S.box((X0 + X1) / 2, BY - .1, BZ, X1 - X0, .08, 1.8, { color: 0x1a1a1b, gloss: .3 });
  for (let x = X0; x <= X1; x += 3) { for (const e of [-1, 1]) S.bar(v(x, FLOOR, BZ + e * 1.2), v(x, BY - .2, BZ + e * .95), .09, rust); S.bar(v(x, BY - .25, BZ - 1), v(x, BY - .25, BZ + 1), .12, { color: STEEL, gloss: .8, seg: 8 }); if (floor(x / 3) % 2) S.box(x, BY - .2, BZ - 1.15, .5, .1, .06, { color: 0xffb040, glow: 3 }); }

  // The feeder: a hopper at the belt's start that the loader tips into.

  S.add(new THREE.CylinderGeometry(3, 1.1, 2.6, 4).rotateY(PI / 4), { ...ochre, at: [X1 - 1, BY + 2.4, BZ] }).box(X1 - 1, BY + 3.6, BZ, 4.6, .22, 4.6, { color: HAZARD, kind: 7 }).box(X1 - 1, BY + 3.7, BZ, 3.8, .3, 3.8, { color: 0x2a2730, kind: 20 });
  for (const [x, z] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) S.beam(v(X1 - 1 + x, FLOOR, BZ + z), v(X1 - 1 + x, BY + 3.6, BZ + z), .24, .24, rust);

  // ---------- the crew and their things ----------

  const helmet = (x, y, z, yaw, o = {}) => { const h = W.person(S, x, y, z, yaw, { trim: 0xd9702c, glow: 2.6, ...o }), d = [-sin(yaw), -.22, cos(yaw)]; W.halo(h.toArray(), [.4, .43, .46], .5); W.cone(h.toArray(), d, 7, 1.9, [.07, .075, .08], 3); };
  for (const [x, z, yaw, suit, arm, bend] of [[-1.4, 24, .1, 0xd8d2c4, 1.2, .1], [13.4, 23.5, .5, 0xe8a050, .9, .2], [-12.6, 24.2, .5, 0xd8d2c4, .6, .5], [-23, 25, -.3, 0xe8622a, 1.4, .1], [-27, 18.4, .7, 0xe8a050, .3, 0], [-25.4, 19, 1.9, 0xd8d2c4, .9, 0], [22, 23.6, .3, 0xe8622a, 1.2, .2], [25, 24, -.2, 0xd8d2c4, 1.3, .1], [33, 20, .2, 0xe8a050, .4, .5], [36.5, 21, 1.2, 0xd8d2c4, .8, 0]]) helmet(x, heap(x, z), z, yaw, { suit, arm, bend });
  for (const [x, z, tx] of [[-10, 21, 3], [17, 20.5, -3], [-30, 20, 4], [38, 21.5, -5]]) {
    const y = heap(x, z), p = v(x, y + 3.4, z);
    for (let i = 0; i < 3; i++) S.bar(p, v(x + cos(i * 2.1 + .5) * 1.1, y, z + sin(i * 2.1 + .5) * 1.1), .05, { color: HAZARD, seg: 4 });
    for (const e of [-.45, .45]) S.box(p.x + e, p.y, p.z, .7, .55, .3, { color: 0xfff0d0, glow: 5.5 });
    W.halo([p.x, p.y + .3, p.z + .1], [1, .68, .32], 2.4); W.cone([p.x, p.y + .3, p.z + .2], [tx * .1, .05, 1], 9, 4, [.18, .12, .06], 4);
  }
  for (let i = 0; i < 30; i++) { const x = -48 + rnd() * 98, z = i % 3 ? 25.5 + rnd() * 2 : 7.6 + rnd() * 1.6, h = .4 + rnd() * .8; if (abs(x - RX) < 5) continue; if (i % 3) { const g = new THREE.IcosahedronGeometry(h * 1.2, 0); S.add(g, { color: 0xffffff, kind: 20, at: [x, heap(x, z) + .2, z] }); } else S.box(x, FLOOR, z, h * 1.6, h * 1.2, h * 1.2, { yaw: rnd() * .6, color: [OCHRE, 0x6f7a80, 0x7a4426][i % 9 / 3], kind: 23, gloss: .4 }); }
  // Core boxes on a rack, and a prop crew's jack legs against the face.

  for (const x of [28, 31]) { for (const e of [-1.2, 1.2]) for (const z of [21.6, 23]) S.box(x + e, FLOOR, z, .12, 3, .12, rust); for (let k = 0; k < 4; k++) S.box(x, FLOOR + .5 + k * .7, 22.3, 2.5, .1, 1.5, rust).box(x, FLOOR + .6 + k * .7, 22.3, 2.2, .26, 1.2, { color: [0x9a927e, 0x4a4456, 0xb08a5c, 0x6c6a70][(k + x) % 4], gloss: .8 }); }
  for (const x of [22.4, 25.4]) { const y = bandAt(x) - 2.4; S.bar(v(x, heap(x, 24.6), 24.6), v(x, y, 26), .12, { color: STEEL, gloss: 1, seg: 8 }).beam(v(x, y, 25.2), v(x, y + .3, FACE + .6), .34, .34, ochre).box(x, y + .3, 25.4, .3, .1, .5, { color: 0xffb040, glow: 3 }); }
  W.sign('MELANGE  SEAM 6', [-18, 7.4, 23.5], [0, -1], { size: 1.35, align: 'center', color: 0xffd8a0, mode: 'lit', glow: 1.7, back: 0x33281c });
  for (let i = 0; i < 160; i++) W.mote([-44 + rnd() * 88, -4 + rnd() * 12, 7.5 + rnd() * 19], [1, .7, .4]);

  // ---------- the window ----------

  for (let x = -HALF; x < HALF; x += 6) {
    for (const y of [LO, HI]) S.beam(v(x, y, bore(y) + .12), v(x + 6.02, y, bore(y) + .12), .5, .5, { color: 0x4c5254, kind: 23, gloss: .5 });
    S.box(x + 3, LO + .26, bore(LO) + .3, 6, .08, .12, { color: 0xffb050, glow: 1.2 }).box(x + 3, HI - .34, bore(HI) + .16, 6, .08, .14, { color: 0xffd9a0, glow: 1 });
    if (x > -HALF && (x + HALF) % 12 === 0) S.beam(v(x, LO, bore(LO) + .3), v(x, HI, bore(HI) + .2), .2, .26, { color: DARK, gloss: .6 });
  }
  for (const e of [-1, 1]) W.arch(S, e * HALF, 1, B - .3, B + 1.2, Math.asin(LO / B), Math.asin(HI / B), 16, (t, r) => [r * sin(t), r * cos(t)], { color: 0x9c968c, kind: 22 });
  W.mesh(S);
  await K.rest();

  // ---------- what moves ----------

  const drills = joints.map(([, , r]) => {
    S.box(r.x, r.y + .05, r.z - .9, .5, .5, 1.5, ochre).bar(v(r.x, r.y + .32, r.z), v(r.x, r.y + .32, FACE + 3.2), .1, { color: 0xc8ccd0, gloss: 1, seg: 8 }).box(r.x, r.y + .56, r.z - .6, .16, .1, .5, { color: 0xffb040, glow: 3 });
    return W.mesh(S, r.toArray());
  });

  // Ore on the belt, a lump every PITCH meters, so the belt runs on when it jumps back by one.

  const PITCH = 6;
  for (let x = X0; x < X1 - 3 - PITCH; x += PITCH) for (let k = 0; k < 8; k++) { const h = k * 7.3 + 1, r = .2 + .2 * abs(sin(h * 3)); S.add(new THREE.IcosahedronGeometry(r, 0), { color: k % 3 ? 0x8a8494 : 0x6a5a4c, gloss: 1.4, at: [x + k * .74, BY + r * .5, BZ + .5 * sin(h * 5)] }); }
  const ore = W.mesh(S, [0, BY, BZ]);

  // The loader drives between the heap and the feeder with a full bucket and backs away.

  { const y = FLOOR + .1, z = 18.6, c = -10;
    for (const x of [-1.9, 1.9]) for (const e of [-1.25, 1.25]) S.add(new THREE.CylinderGeometry(.85, .85, .7, 14).rotateX(PI / 2), { color: 0x1c1c1d, at: [c + x, y + .85, z + e] }).add(new THREE.CylinderGeometry(.4, .4, .74, 10).rotateX(PI / 2), { color: OCHRE, at: [c + x, y + .85, z + e] });
    S.box(c - .6, y + .9, z, 4.6, 1.2, 1.9, ochre).box(c - 2, y + 2.1, z, 1.8, .7, 1.7, { color: 0x6c7276, kind: 23 }).box(c + .3, y + 2.1, z, 1.4, 1.5, 1.5, ochre).box(c + 1.02, y + 2.6, z, .06, .8, 1.2, { color: 0x9fe8ff, glow: 1 });
    for (const e of [-.8, .8]) S.beam(v(c + 1.4, y + 1.5, z + e), v(c + 3.4, y + 1, z + e), .24, .3, ochre).box(c + 1.7, y + 2, z + e, .2, .28, .36, { color: 0xf4fbff, glow: 7 });
    S.box(c + 4, y + .4, z, 1.7, .3, 2.9, rust).box(c + 3.2, y + .4, z, .25, 1.3, 2.9, rust); for (const e of [-1.4, 1.4]) S.box(c + 4, y + .4, z + e, 1.7, 1, .14, rust);
    for (let k = 0; k < 6; k++) S.add(new THREE.IcosahedronGeometry(.5, 0), { color: 0xffffff, kind: 20, at: [c + 3.7 + (k % 2) * .6, y + 1.2, z - 1 + k * .4] });
    S.drum(c + .3, y + 3.6, z, .16, .12, .26, { seg: 8, color: 0xff8020, glow: 5 }); }
  const loader = W.mesh(S, [-10, FLOOR, 18.6]);

  // A miner walks the belt line.

  W.person(S, 0, FLOOR + .05, 11, -PI / 2, { suit: 0xe8622a, glow: 2.6, arm: .4 });
  const miner = W.mesh(S, [0, FLOOR, 11]);

  const puffs = [];
  for (const [x, y] of [...tips, [22.4, .6], [25.4, 1]]) for (let i = 0; i < 9; i++) puffs.push([x, y, FACE + .3, .3 + rnd() * .15, rnd(), 3 + rnd(), .22]);
  for (let i = 0; i < 6; i++) puffs.push([X1 - 1, BY + 3.4, BZ, .2 + rnd() * .1, rnd(), 2.8, .16], [-17 + rnd() * 5, FLOOR + 1.5, 24, .12, rnd(), 3.6, .13], [X0 + 18 + rnd() * 60, BY, BZ, .15, rnd(), 1.8, .07]);
  const pos = [], where = [], how = [];
  for (const [x, y, z, ...h] of puffs) { const p = W.spot(x, y, z); for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { pos.push(i, j, 0); where.push(p.x - a.x, p.y - a.y, p.z - a.z); how.push(...h); } }
  const g = new THREE.BufferGeometry();
  for (const [k, d, n] of [['position', pos, 3], ['aAt', where, 3], ['aHow', how, 4]]) g.setAttribute(k, new THREE.Float32BufferAttribute(d, n));
  const dust = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uTime: K.light.uTime }, vertexShader: DUST_V, fragmentShader: DUST_F, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  dust.position.set(a.x, a.y, a.z); dust.frustumCulled = false; dust.renderOrder = 3;
  S.group.add(dust);

  const api = W.done(t => {
    drills.forEach((m, i) => { const r = joints[i][2], push = (t * .13 + i * .45) % 1; m.position.copy(W.spot(r.x, r.y, r.z - 1.2 + 1.5 * min(push * 1.3, 1) * (push < .9 ? 1 : (1 - push) * 10) + .035 * sin(t * 60))); });
    ore.position.copy(W.spot(-(t * 1.7 % PITCH), BY, BZ));
    const k = .5 - .5 * cos(t * .28); loader.position.copy(W.spot(-9 + 27 * k, FLOOR + .03 * sin(t * 9), 18.6));
    const w = t * .035 % 1; miner.position.copy(W.spot(-34 + 60 * w, FLOOR + .16 * abs(sin(t * 3)), 11));
  });

  // Nothing draws for a camera above ground.

  return { update(t, dt, cam) { if (cam && cam.position.y > K.at(cam.position.x, cam.position.z)) S.group.visible = false; else api.update(t, dt, cam); } };
}
