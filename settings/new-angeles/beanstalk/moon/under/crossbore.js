// A freight bore that slants past the window: ore wagons run through on two tracks, a signal box stands over them, and a
// crew mends a wagon on the siding. The bore, its box and its signs are INVENTED.
//
// It stands in the frame of stage() (service.js): x out from the track, y up, z along it. The freight line comes out of
// the far mouth at A, crosses the cavern and leaves close to the window at B.

import * as THREE from 'three';
import { stage, person } from './service.js';

const V = THREE.Vector3, { sin, cos, PI, hypot, atan2 } = Math, TAU = PI * 2;
const LO = -2.25, HI = 4.7, HALF = 42, END = 62, ROOF = 15, BACK = 82, F = -4.4;
export const OPEN = { len: 2 * HALF, sides: 'right', lo: LO, hi: HI };

const STEEL = 0x7f8a90, DARK = 0x2c3236, OCHRE = 0xc8802c, RAIL = 0xe0a020, AMBER = 0xffa030, WARM = 0xffd09a, ROCK = 0x8a7a68;
const A = [58, -END], B = [18.5, END], RUN = hypot(B[0] - A[0], B[1] - A[1]), U = [(B[0] - A[0]) / RUN, (B[1] - A[1]) / RUN], YAW = atan2(U[0], U[1]);

export default async function build(K, a) {
  const R = stage(K, a, {
    slope: 1, amb: [[.1, .095, .1], [.1, .078, .058]], haze: [.02, .014, .009], thick: .0055,
    lights: [
      { at: [40, 8, -30], c: [4.2, 2.7, 1.35], r: 15 }, { at: [30, 8, 4], c: [4, 2.6, 1.3], r: 14 }, { at: [22, 7, 36], c: [3.8, 2.4, 1.15], r: 13 }, { at: [68, 7, 0], c: [2, 2.4, 3], r: 20, every: 62 },
      { at: [56, 0, -66], c: [2.6, 1.25, .35], r: 8 }, { at: [18, 0, 64], c: [2.6, 1.25, .35], r: 8 }, { at: [21, 1, -19], c: [.7, 1.3, 1.5], r: 7 }, { at: [12, -1, 0], c: [.9, .6, .3], r: 4, every: 14 },
    ],
  });
  const { S } = R, { rnd, HUE } = K, p3 = (x, y, z) => new V(x, y, z), people = [], sparks = [];

  // A point t meters along the freight line from A and off meters to its side, the window's side below 0.

  const on = (t, off, y = F) => p3(A[0] + U[0] * t + U[1] * off, y, A[1] + U[1] * t - U[0] * off);
  const along = (t0, t1, off, y, w, h, o) => S.beam(on(t0, off, y), on(t1, off, y), w, h, o);

  // ---------- the cavern ----------

  // Rough rock: a sheet through f(u, v), pushed in and out, with flat faces.

  const rough = (nu, nv, f, o) => {
    const g = new THREE.PlaneGeometry(1, 1, nu, nv), v = g.attributes.position;
    for (let i = 0; i < v.count; i++) v.setXYZ(i, ...f(v.getX(i) + .5, v.getY(i) + .5));
    const n = g.toNonIndexed(); n.computeVertexNormals(); S.add(n, { color: ROCK, gloss: .15, ...o });
  };
  const bump = (x, y) => 1.5 * sin(x * .23 + 1.7 * sin(y * .31)) + .9 * sin(x * .61 + y * .8) + .5 * sin(y * 1.7 - x * 1.3);
  rough(44, 9, (u, v) => { const z = (u - .5) * 2 * END, y = F - 1 + v * (ROOF - F + 2); return [BACK - 5 + bump(z, y) - 9 * v ** 3, y, z]; });
  rough(28, 44, (u, v) => { const x = 7.5 + u * (BACK - 6), z = (v - .5) * 2 * END; return [x, ROOF + .6 * bump(z, x) - 5 * u ** 4, z]; }, { color: 0x574d43 });
  S.box((7 + BACK) / 2, F - 1, 0, BACK - 7, .8, 2 * END, { color: 0x4a443c, gloss: .1 });
  await K.rest();

  // The end walls, each with a mouth of the freight bore, its lit rings and the tunnel behind.

  for (const e of [-1, 1]) {
    const x = e < 0 ? A[0] : B[0], r = 7.4, y = F + 4.2, s = new THREE.Shape([[7.5, F - 1], [BACK, F - 1], [BACK, ROOF + 3], [7.5, ROOF + 3]].map(q => new THREE.Vector2(...q)));
    s.holes.push(new THREE.Path().absellipse(x, y, r / U[1], r, 0, TAU, true));
    S.add(new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false, curveSegments: 20 }), { color: 0x6d665c, kind: 8, at: [0, 0, e * END - .5] });
    const q = new THREE.Matrix4().makeRotationY(YAW), o = p3(x, y, e * END);
    const turn = (g, look) => S.add(g.applyMatrix4(q).translate(o.x, o.y, o.z), look);
    turn(new THREE.CylinderGeometry(r, r, 60, 24, 5, true).rotateX(PI / 2).translate(0, 0, e * 29), { color: 0x554d44, kind: 8 });
    for (let k = 0; k < 6; k++) turn(new THREE.TorusGeometry(r - .12, .16, 4, 30).translate(0, 0, e * (1 + k * 10)), { color: AMBER, glow: k ? 1.4 : 2.4 });
    turn(new THREE.TorusGeometry(r + .5, .55, 6, 30).translate(0, 0, -e * .6), { color: RAIL, kind: 7 });
    turn(new THREE.CircleGeometry(r, 20).translate(0, 0, e * 58), { color: 0x140a04 });
    R.air([x - e * U[0] * 5, y, e * (END - 3)], [13, 0, 0], [0, 10, 0], AMBER, 3, .5);
    for (let k = 0; k < 3; k++) R.plume(x + (k - 1) * 5, F - .5, e * (END - 5 - k * 3), 11, 7, 0xd8b088, 1, .2);
  }
  await K.rest();

  // ---------- the line ----------

  // Two tracks on a ballast bed. A strip of lamps along the bed runs ahead of the trains.

  const IN = -34, OUT = RUN + 34, W = 3.1;
  along(IN, OUT, 0, F - .28, 13, .4, { color: 0x3a3632 });
  for (const m of [-W, W]) {
    for (const s of [-.95, .95]) along(IN, OUT, m + s, F, .16, .2, { color: 0xb0b8bc, gloss: 1.2 });
    for (let t = -2; t < RUN + 2; t += 1.9) S.beam(on(t, m - 1.6, F - .08), on(t, m + 1.6, F - .08), .5, .16, { color: 0x575048 });
  }
  for (const s of [-6.3, 6.3]) along(0, RUN, s, F + .1, .2, .3, { color: DARK }).beam(on(0, s, F + .32), on(RUN, s, F + .32), .12, .12, { color: AMBER, glow: 1.5, kind: 10 });
  await K.rest();

  // Lamp posts, a signal bridge with one lane clear and one shut, and cable trays.

  for (const t of [14, 40, 92, 116]) { const q = on(t, 7.4), h = on(t, 4.8, 8.6); S.bar(q, p3(q.x, 8.4, q.z), .16, { color: DARK }).bar(p3(q.x, 8.4, q.z), h, .1, { color: DARK }).box(h.x, h.y - .2, h.z, 1.6, .22, .9, { yaw: -YAW, color: WARM, glow: 4 }); R.plume(h.x, F, h.z, 11, 8.6 - F, WARM, 0, .1); R.air([h.x, h.y, h.z], [2.4, 0, 0], [0, 2.4, 0], WARM, 3, .7); }
  { const t = 66, l = on(t, -7), r = on(t, 7), y = 5.2;
    for (const q of [l, r]) for (const d of [-.5, .5]) S.bar(p3(q.x, F, q.z + d), p3(q.x, y + 1, q.z + d), .11, { color: STEEL });
    for (const h of [y, y + 1]) for (const d of [-.5, .5]) S.bar(p3(l.x, h, l.z + d), p3(r.x, h, r.z + d), .09, { color: STEEL });
    for (let k = 0; k < 8; k++) { const f = k / 8, g = (k + 1) / 8, m = q => l.clone().lerp(r, q); S.bar(m(f).setY(y + (k % 2)), m(g).setY(y + (k + 1) % 2), .06, { color: STEEL, seg: 4 }); }
    for (const [off, lit] of [[-W, 1], [W, 0]]) for (const d of [-1, 1]) {
      const q = on(t + d * .8, off, y - 1.5); S.box(q.x, q.y, q.z, 1, 2.5, .3, { yaw: -YAW, color: 0x121416 });
      for (const [k, c] of [[0, 0x40ff80], [1, AMBER], [2, 0xff3020]]) { const g = on(t + d * 1, off, y - 1.1 + k * .72), hot = (d > 0) === !!lit ? k === 0 : k === 2; S.add(new THREE.IcosahedronGeometry(.27, 1), { color: c, glow: hot ? 5 : .05, at: g }); if (hot) R.air([g.x, g.y, g.z], [1.5, 0, 0], [0, 1.5, 0], c, 3, .9); }
    } }

  // ---------- the signal box ----------

  { const X = 21, Z = -19, y = .1;
    for (const x of [-3, 3]) for (const z of [-4.4, 4.4]) S.bar(p3(X + x, F, Z + z), p3(X + x, y, Z + z), .22, { color: DARK }).bar(p3(X + x, F, Z + z), p3(X + x, y, Z - z * .2), .08, { color: DARK });
    S.box(X, y - .4, Z, 8, .4, 11, { color: OCHRE, kind: 2, gloss: .4 }).box(X, y, Z, 7, 1.05, 10, { color: 0xd8c8a4, kind: 2, gloss: .3 }).box(X, y + 3.2, Z, 8.4, .35, 11.4, { color: OCHRE, kind: 2 }).box(X, y + 3.5, Z, 5, .9, 5, { color: 0x6c7276, kind: 2 });
    for (const x of [-3.4, 3.4]) for (const z of [-4.9, -1.7, 1.7, 4.9]) S.box(X + x, y + 1, Z + z, .18, 2.2, .18, { color: DARK });
    S.box(X, y + 3.05, Z, 6.4, .12, 9.4, { color: 0xd8f4ff, glow: 1.6 }).box(X, y + 1.05, Z, 2, .1, 7.6, { color: 0x3a4246 });
    for (let k = -3; k < 4; k++) S.box(X + .8, y + 1.2, Z + k * 1.05, .1, .75, .9, { yaw: .1, color: [0x50e0ff, AMBER, 0x70ffa0][(k + 3) % 3], glow: 1.7, kind: 9, gloss: (k + 3) * .13 });
    for (const [x, d] of [[-3.45, -1], [3.45, 1]]) R.air([X + x, y + 2.1, Z], [0, 0, 4.9], [0, 1.05, 0], 0xb0e4f0, 2, .09);
    for (const z of [-2.2, 1.4]) people.push([[X - .9, y + .35, Z + z], [X - .8, y + .35, Z + z], { color: z < 0 ? 0x2e5a88 : 0xd86a30, d: [.4, rnd(), z < 0 ? 1 : 0, 0] }]);
    S.letters('BORE 9 SIGNALS', { at: R.on(X - 4.25, y - .25, Z), yaw: PI / 2, size: .85, align: 'center', color: 0xffe2b0, mode: 'lit', glow: 1.6 });
    for (const e of [-.75, .75]) { S.beam(p3(X + 1 + e, F, Z + 9.9), p3(X + .75 + e, F + 4.4, Z + 5.5), .1, .3, { color: DARK }).bar(p3(X + 1 + e, F + 1, Z + 9.9), p3(X + .75 + e, F + 5.4, Z + 5.5), .05, { color: RAIL }); }
    S.box(X - 4.1, y - .5, Z, .16, 1.3, 9.6, { color: 0x1c2226 });
    for (let i = 0; i < 14; i++) S.box(X + 1 - i * .02, F + i * .33, Z + 9.8 - i * .32, 1.4, .1, .4, { color: 0x9aa2a4, kind: 5 });
    S.box(X, y + 4.4, Z, .12, 3, .12, { color: DARK }).add(new THREE.IcosahedronGeometry(.25, 1), { color: 0xff4030, glow: 5, at: [X, y + 7.5, Z] });
    R.air([X, y + 2, Z], [9, 0, 0], [0, 6, 0], 0x90d8e8, 3, .22); }
  await K.rest();

  // ---------- the siding ----------

  // A wagon: a hopper with ribs on two bogies, with a lamp at each corner.

  const wagon = (S, load, c = 0xffffff) => {
    const s = new THREE.Shape([[-1.15, .9], [1.15, .9], [1.55, 2.9], [-1.55, 2.9]].map(q => new THREE.Vector2(...q)));
    S.add(new THREE.ExtrudeGeometry(s, { depth: 6, bevelEnabled: false }).translate(0, 0, -3), { color: c, kind: 2, gloss: .3 }).box(0, .62, 0, 1.6, .3, 6.9, { color: 0x24282a });
    for (const z of [-2.9, -1, 1, 2.9]) for (const e of [-1, 1]) S.beam(p3(e * 1.2, .9, z), p3(e * 1.62, 2.9, z), .14, .2, { color: 0x3a3632 });
    for (const e of [-1, 1]) S.box(e * 1.6, 2.86, 0, .16, .16, 6.2, { color: 0x3a3632 }).box(e * 1.5, 2.1, 0, .06, .16, 1.7, { color: AMBER, glow: 2.6 });
    for (const z of [-2.2, 2.2]) for (const d of [-.55, .55]) for (const e of [-1, 1]) S.add(new THREE.CylinderGeometry(.38, .38, .16, 10).rotateZ(PI / 2), { color: 0x8a9094, gloss: 1, at: [e * .95, .42, z + d] });
    if (load) for (const [x, z, r] of [[-.3, -1.9, 1.2], [.3, -.1, 1.35], [-.1, 1.9, 1.15], [.7, 1.1, .7], [-.8, .7, .7]]) S.add(new THREE.IcosahedronGeometry(r, 1).scale(1, .62, 1).toNonIndexed(), { color: load, gloss: 1.5, at: [x, 2.9, z] });
    else S.box(0, 2.6, 0, 2.7, .05, 5.7, { color: 0x14100c });
  };
  await R.movers(S => wagon(S, 0), [[[14.6, F - .1, 6], [14.6, F - .1, 6.1], { mode: 1, color: 0xb87434, d: [.04, 0, 1, 0] }], [[56, F - .1, 22], [56, F - .1, 22.1], { mode: 1, color: 0x7a8a8c, d: [YAW + .5, 0, 1, 0] }], [[62, F - .1, 26], [62, F - .1, 26.1], { mode: 1, color: 0xb87434, d: [YAW + .5, 0, 1, 0] }]]);
  for (const x of [13.65, 15.55]) S.box(x, F - .1, 4, .16, .2, 26, { color: 0xb0b8bc, gloss: 1.2 });
  people.push([[12.4, F - .1, 9.8], [12.9, F - .1, 9.7], { color: 0xe8622a, d: [.2, rnd(), 1, 1] }], [[11.6, F - .1, 3], [11.6, F - .1, -8], { speed: 1.1, color: 0xd8a820, d: [.6, rnd(), 0, 1] }], [[17.4, F - .1, 11], [17, F - .1, 10.4], { color: 0x2f8fa8, d: [.2, rnd(), 0, 1] }]);

  // Cutting sparks at the wagon's end. In low gravity they fly far before they fall.

  const hot = [14.6, F + 1.5, 9.4];
  S.add(new THREE.IcosahedronGeometry(.16, 1), { color: 0xc8e4ff, glow: 7, kind: 6, gloss: .37, at: hot });
  R.air(hot, [2.6, 0, 0], [0, 2.6, 0], 0x90c0ff, 3, 1.1);
  for (let i = 0; i < 34; i++) { const b = rnd() * TAU, r = 1.6 + rnd() * 3.4; sparks.push([hot, [hot[0] + cos(b) * r, F + .1 + rnd() * 3.4 * (i % 3 ? 0 : 1), hot[2] + .6 + sin(b) * r * .8], { speed: 3 + rnd() * 3, mode: 3, d: [0, 0, .5 + rnd() * .7, 0], color: [0xffe0a0, 0xffa040, 0xffffff][i % 3] }]); }
  await R.movers(S => S.box(0, 0, 0, .06, .06, .12, { color: 0xffffff, glow: 5 }), sparks);

  // A gallery on the rock with pipes under it, lamps and a pump crew, and the bore's number over each mouth.

  for (const [h, c, w] of [[0, 0x9c5a34, .5], [1.3, 0x7f8b92, .35], [2.2, 0x3f6a78, .28]]) S.bar(p3(BACK - 8 - h * .2, F + 1.6 + h, -END), p3(BACK - 8 - h * .2, F + 1.6 + h, END), w, { color: c, kind: 2, gloss: .6, seg: 8 });
  S.box(BACK - 9, 3.4, -24, 4, .25, 70, { color: 0x9aa2a4, kind: 5 }).box(BACK - 11, 3.3, -24, .14, .4, 70, { color: RAIL, kind: 7, glow: .2 });
  for (const h of [.6, 1.15]) S.bar(p3(BACK - 11, 3.6 + h, -59), p3(BACK - 11, 3.6 + h, 11), .05, { color: RAIL });
  for (let z = -56; z < 12; z += 8) { S.bar(p3(BACK - 11, F, z), p3(BACK - 11, 4.8, z), .1, { color: DARK }).box(BACK - 10.6, 6.8, z, .5, .2, 1.4, { color: 0xe4f2ff, glow: 3.4 }); R.air([BACK - 10.6, 6.6, z], [0, 0, 3.4], [0, 3.4, 0], 0xb8d8ff, 3, .55); if (z % 16) S.box(BACK - 7.6, 3.6, z + 3, 2, 2.6, 3.4, { color: [OCHRE, 0x3a6a7a][(z / 8 + 9) % 2], kind: 2, gloss: .4 }).box(BACK - 8.7, 4.6, z + 3, .08, .9, 2.2, { color: 0x70f0c0, glow: 1.5, kind: 9, gloss: .4 }); }
  people.push([[BACK - 10, 3.68, -50], [BACK - 10, 3.68, -20], { speed: 1.2, color: 0xd8a820, d: [.3, rnd(), 0, 1] }], [[BACK - 9.6, 3.68, -6], [BACK - 9.6, 3.68, 8], { speed: .9, color: 0xe8622a, d: [.3, rnd(), 0, 1] }]);
  for (const e of [-1, 1]) S.letters('BORE 9', { at: R.on((e < 0 ? A : B)[0] + (e < 0 ? -17 : 17), 4.6, e * (END - .7)), yaw: e < 0 ? 0 : PI, size: 3, align: 'center', color: 0xffc070, mode: 'lit', glow: 1.7 });
  for (const [x, y, z, c] of [[30, 0, -50, 0x3a6a7a], [30, 3.1, -50, OCHRE], [30, 0, -46.6, 0x8a4a2c], [15, 0, -38, OCHRE], [15, 3.1, -38, 0x6a7276], [15, 0, -41.4, 0x3a6a7a]]) S.box(x, F - .2 + y, z, 7, 3, 3.1, { color: c, kind: 2, gloss: .4 }).box(x - 3.52, F + y + .3, z, .06, .3, 2.2, { color: AMBER, glow: 1.4 });

  // Behind the line: an ore bin with a chute, a stack of rails and crates, and a big sign on the rock.

  { const X = 66, Z = 8;
    for (const x of [-5, 5]) for (const z of [-6, 6]) S.box(X + x, F, Z + z, .8, 8, .8, { color: DARK, kind: 2 });
    S.box(X, F + 8, Z, 12, 8, 14, { color: OCHRE, kind: 2, gloss: .3 }).add(new THREE.CylinderGeometry(6, 1.6, 5, 4).rotateY(PI / 4).translate(0, 0, 0), { color: 0x8a5a28, kind: 2, at: [X, F + 5.6, Z] });
    for (const h of [9, 15.6]) S.box(X, F + h, Z, 12.3, .3, 14.3, { color: DARK });
    S.box(X - 6.1, F + 10.2, Z, .1, 1, 12.6, { color: RAIL, kind: 7, glow: .3 });
    S.letters('MELANGE ORE', { at: R.on(X - 6.3, F + 13, Z), yaw: PI / 2, size: 1.9, align: 'center', color: 0xffd8a0, mode: 'lit', glow: 1.7 });
    R.air([X - 8, F + 13, Z], [0, 0, 11], [0, 5, 0], AMBER, 3, .25); }
  for (let i = 0; i < 26; i++) { const z = -50 + rnd() * 96, x = z < 0 ? 12 + rnd() * (z < -30 ? 22 : 4) : 60 + rnd() * 10, s = .9 + rnd() * 1.5; if (z > -29 && z < 14) continue; S.box(x, F - .2, z, s * 1.4, s, s * 1.8, { yaw: rnd(), color: [OCHRE, 0x5a6a70, 0x7a4a2c, 0x8a8478][i % 4], kind: 2, gloss: .3 }); }
  for (let i = 0; i < 40; i++) { const z = -58 + rnd() * 116; S.add(new THREE.IcosahedronGeometry(.4 + rnd() ** 3 * 2.4, 0), { color: ROCK, at: [z > 25 ? 40 + rnd() * 34 : 66 + rnd() * 9, F, z] }); }
  await K.rest();

  // ---------- the trains ----------

  // Loaded wagons run out toward the window, empty ones run back in.

  const L = OUT - IN, SP = 11, N = 9, ends = (off, back) => { const p = on(IN, off, F + .1).toArray(), q = on(OUT, off, F + .1).toArray(); return back ? [q, p] : [p, q]; };
  const train = (off, back, phase, paint) => Array.from({ length: N }, (_, i) => [...ends(off, back), { speed: SP, phase: phase - (i + 1) * 7.5 / L, mode: 3, color: paint[i % paint.length], d: [YAW + (back ? PI : 0), 0, 1, 0] }]);
  const PAINT = [OCHRE, 0xa8642a, 0xb89058, OCHRE, 0x8a8478];
  await R.movers(S => wagon(S, 0x5a5260), [...train(-W, false, .35, PAINT), ...train(-W, false, .85, PAINT)]);
  await R.movers(S => wagon(S, 0), [...train(W, true, .1, PAINT), ...train(W, true, .6, PAINT)]);
  await R.movers(S => {
    S.box(0, .5, 0, 2.6, .5, 7, { color: 0x24282a }).box(0, 1, -1, 2.7, 1.9, 4.8, { color: OCHRE, kind: 2, gloss: .5 }).box(0, 1, 2.4, 2.8, 2.7, 1.9, { color: 0xd8c8a4, kind: 2, gloss: .5 }).box(0, .5, 3.5, 2.9, .9, .3, { color: RAIL, kind: 7, glow: .3 });
    S.box(0, 2.4, 3.36, 2.4, .8, .06, { color: 0x9fe0f0, glow: .9 }).box(0, 2.9, -1, 1.2, .5, 3.4, { color: DARK, gloss: .4 });
    for (const e of [-1, 1]) S.add(new THREE.IcosahedronGeometry(.24, 1), { color: 0xfff4d8, glow: 7, at: [e * .95, 1.7, 3.42] }).box(e * 1.37, 2.4, 2.4, .05, .7, 1.2, { color: 0xffe0a8, glow: 1.6 }).box(e * 1.38, 1.4, -1, .05, .16, 4.4, { color: AMBER, glow: 2.4 });
    S.drum(0, 3.7, 2.4, .2, .16, .3, { seg: 8, color: 0xff8020, glow: 5 });
  }, [[-W, false, .35], [-W, false, .85], [W, true, .1], [W, true, .6]].map(([off, back, phase]) => [...ends(off, back), { speed: SP, phase, mode: 3, d: [YAW + (back ? PI : 0), 0, 1, 0] }]));

  // The crew along the line, and a walk under the window.

  for (const [t, d, c] of [[52, 1, 0xe8622a], [57, 1, 0xd8a820], [104, -1, 0x2f8fa8]]) { const p = on(t, d * 8.6, F - .1).toArray(), q = on(t + 12, d * 8.6, F - .1).toArray(); people.push([p, q, { speed: 1.2, color: c, d: [rnd(), rnd(), 0, 1] }]); }
  people.push([[70, F - .2, 22], [48, F - .2, 34], { speed: 4, color: 0xffffff, d: [.5, .2, 0, 3] }]);
  await R.movers(person, people);

  // The window: a steel frame along the bore, amber where the cistern's is teal.

  for (let z = -HALF; z < HALF - 1; z += 10.5) {
    const l = (x, y, w, h, o) => S.beam(p3(x, y, z), p3(x, y, z + 10.5), w, h, o);
    l(6.6, LO - .25, 1.6, .5, { color: STEEL, kind: 2, gloss: .6 }); l(6.2, HI + .3, 2.8, .6, { color: 0x5c666a, kind: 2, gloss: .4 }); l(7.3, LO + .06, .2, .12, { color: AMBER, glow: .8 }); l(6.9, HI - .06, .3, .1, { color: WARM, glow: .75 });
    if (z > -HALF) S.beam(p3(7.2, LO, z), p3(6.7, HI, z), .16, .3, { color: DARK, gloss: .7 });
    R.air([7, (LO + HI) / 2, z + 5.25], [0, 0, 5.2], [0, (HI - LO) / 2, 0], 0x9fd0e8, 2, .02);
  }
  for (const z of [-HALF, HALF]) S.box(6.6, LO, z, 1.8, HI - LO, .8, { color: 0x5c666a, kind: 2, gloss: .5 }).box(5.95, LO, z, .1, HI - LO, .5, { color: HUE.hazard, kind: 7 });
  return R.done();
}
