// A freight bore slants through a long cavern beside the window. Empty ore wagons run in from both mouths, fill under a
// loadout bin in the middle of the yard and leave loaded. A conveyor lifts ore to the bin from a tunnel in the back wall,
// a signal tower watches the line, and a crew mends a wagon on the siding. The bore, its loadout and its signs are INVENTED.
//
// It stands in the frame of stage() (service.js): x out from the track, y up, z along it. The window opens the bore's
// wall from LO to HI, and the yard floor lies at Y. The freight line comes out of the far mouth at A, crosses the cavern
// and leaves by the near mouth at B.

import * as THREE from 'three';
import { room, person } from './service.js';
import { ico } from '../solid.js';

const V = THREE.Vector3, { sin, cos, asin, PI, hypot, atan2, min, abs, ceil, floor } = Math, TAU = PI * 2;
const LO = -2.25, HI = 5.8, HALF = 75, END = 105, ROOF = 24, BACK = 112, Y = -9, BORE = 6.4;
export const OPEN = { len: 2 * HALF, sides: 'right', lo: LO, hi: HI };

const PAINT = [0xc8802c, 0xa8642a, 0xb89058, 0xc8802c, 0x8a8478];
const STEEL = 0x7f8a90, DARK = 0x2c3236, OCHRE = 0xc8802c, RAIL = 0xe0a020, AMBER = 0xffa030, WARM = 0xffd09a, ROCK = 0x8a7a68, DUST = 0xd8b088;
const A = [88, -END], B = [38, END], RUN = hypot(B[0] - A[0], B[1] - A[1]), U = [(B[0] - A[0]) / RUN, (B[1] - A[1]) / RUN], YAW = atan2(U[0], U[1]);
const MID = RUN / 2, T0 = asin(LO / BORE), T1 = asin(HI / BORE), EDGE = BORE * cos(T1);

export const prep = (K, a) => room(K, a, {
  slope: 1, amb: [[.1, .095, .1], [.1, .078, .058]], haze: [.02, .014, .009], thick: .0055,
  lights: [
    { at: [50, 7, -3], c: [4.4, 2.9, 1.5], r: 17 }, { at: [30, 5, 25], c: [2.6, 1.8, 1], r: 14, every: 50 },
    { at: [90, 9, -40], c: [1.7, 2.1, 2.7], r: 21 }, { at: [90, 9, 40], c: [1.7, 2.1, 2.7], r: 21 },
    { at: [55, Y + 9, -45], c: [.7, 1.3, 1.5], r: 8 }, { at: [40, Y + 3, 29], c: [1.1, 1.4, 2], r: 7 }, { at: [96, Y + 5, 40], c: [2.2, 1.3, .5], r: 10 },
  ],
});

export default async function build(K, a, R = prep(K, a)) {
  R.open(K);
  const { S } = R, { rnd, HUE } = K, p3 = (x, y, z) => new V(x, y, z), people = [], sparks = [];

  // A point t meters along the freight line from A and off meters to its side, the window's side below 0. Long parts go
  // in pieces of 13 m, which follow the track's bend without stage() having to slice them.

  const on = (t, off, y = Y) => p3(A[0] + U[0] * t + U[1] * off, y, A[1] + U[1] * t - U[0] * off);
  const cut = (a, b, f, step = 13) => { const n = ceil(abs(b - a) / step); for (let i = 0; i < n; i++) f(a + (b - a) * i / n, a + (b - a) * (i + 1) / n); };
  const along = (t0, t1, off, y, w, h, o) => { cut(t0, t1, (s, e) => S.beam(on(s, off, y), on(e, off, y), w, h, o)); return S; };
  const lengthwise = (x, y, z0, z1, w, h, o) => cut(z0, z1, (s, e) => S.beam(p3(x, y, s), p3(x, y, e), w, h, o));

  // A box on the line's axes at t from the loadout's middle and off across: w across, d along.

  const lb = (t, off, y, w, h, d, o) => { const p = on(MID + t, off); S.box(p.x, y, p.z, w, h, d, { yaw: -YAW, ...o }); };

  // ---------- the cavern ----------

  // Rough rock: a sheet through f(u, v), pushed in and out, with flat faces.

  const rough = async (nu, nv, f, o) => {
    const g = new THREE.PlaneGeometry(1, 1, nu, nv), v = g.attributes.position;
    for (let i = 0; i < v.count; i++) { v.setXYZ(i, ...f(v.getX(i) + .5, v.getY(i) + .5)); if (i % 300 === 299) await K.rest(); }
    await K.rest();
    const n = g.toNonIndexed();
    n.computeVertexNormals();
    await K.rest();
    S.add(n, { color: ROCK, gloss: .15, ...o });
    return K.rest();
  };
  const bump = (x, y) => 1.5 * sin(x * .23 + 1.7 * sin(y * .31)) + .9 * sin(x * .61 + y * .8) + .5 * sin(y * 1.7 - x * 1.3);

  // The roof climbs steeply from the window's upper edge, so no view through the window passes over it.

  await rough(30, 52, (u, v) => {
    const x = EDGE + (BACK - EDGE) * u ** 1.5, z = (v - .5) * 2 * END;
    return [x, min(HI + .15 + 8 * (x - EDGE), ROOF + 1.2 * bump(z * .7, x * .7) - 6 * ((x - 8) / (BACK - 8)) ** 4 - 5 * (abs(z) / END) ** 6), z];
  }, { color: 0x574d43 });
  await rough(56, 12, (u, v) => { const z = (u - .5) * 2 * END, y = Y - 1 + v * (ROOF + 3 - Y); return [BACK - 5 + bump(z, y) * (1 + v) - 10 * v ** 3, y, z]; });
  cut(-END, END, (s, e) => S.box((7 + BACK) / 2, Y - 1, (s + e) / 2, BACK - 7, .8, e - s, { color: 0x4a443c, gloss: .1 }));
  await K.rest();

  // The wall under the window, and beside the bore past the window's ends.

  const lined = { color: 0x6d665c, kind: 8 };
  cut(-END, END, (s, e) => S.box(7.1, Y - 1, (s + e) / 2, 1, LO - .3 - Y + 1, e - s, lined));
  for (const e of [-1, 1]) cut(e * HALF, e * END, (s, f) => S.box(7.1, LO - .3, (s + f) / 2, 1, ROOF + 2.3 - LO, abs(f - s), lined));

  // The end walls, each with a mouth of the freight bore, its lit rings and the tunnel behind. No lamp lights the walls,
  // so they fall into the dark past the window's ends and only the mouths show.

  for (const e of [-1, 1]) {
    const x = e < 0 ? A[0] : B[0], r = 7.4, y = Y + 4.2, s = new THREE.Shape([[6.6, Y - 1], [BACK + 2, Y - 1], [BACK + 2, ROOF + 3], [6.6, ROOF + 3]].map(q => new THREE.Vector2(...q)));
    s.holes.push(new THREE.Path().absellipse(x, y, r / U[1], r, 0, TAU, true));
    S.add(new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false, curveSegments: 20 }), { color: 0x3a352f, gloss: .1, at: [0, 0, e * END - .5] });
    const q = new THREE.Matrix4().makeRotationY(YAW), o = p3(x, y, e * END);
    const turn = (g, look) => S.add(g.applyMatrix4(q).translate(o.x, o.y, o.z), look);
    turn(new THREE.CylinderGeometry(r, r, 60, 24, 5, true).rotateX(PI / 2).translate(0, 0, e * 29), { color: 0x554d44, kind: 8 });
    for (let k = 0; k < 6; k++) turn(new THREE.TorusGeometry(r - .12, .16, 4, 30).translate(0, 0, e * (1 + k * 10)), { color: AMBER, glow: k ? 1.4 : 2.4 });
    turn(new THREE.TorusGeometry(r + .5, .55, 6, 30).translate(0, 0, -e * .6), { color: RAIL, kind: 7 });
    turn(new THREE.CircleGeometry(r, 20).translate(0, 0, e * 58), { color: 0x140a04 });
    R.air([x - e * U[0] * 5, y, e * (END - 3)], [13, 0, 0], [0, 10, 0], AMBER, 3, .5);
    for (let k = 0; k < 3; k++) R.plume(x + (k - 1) * 5, Y - .5, e * (END - 5 - k * 3), 11, 7, DUST, 1, .2);
    S.letters('BORE 9', { at: R.on(x + e * 19, Y + 13.5, e * (END - .7)), yaw: e < 0 ? 0 : PI, size: 3, align: 'center', color: 0x4a3418, mode: 'lit', glow: .5 });

    // A shut blast door on the wall's blank side. d is the distance out from the wall's face.

    const X = e < 0 ? 30 : 84, zd = d => e * (END - .5 - d);
    S.box(X, Y - .2, zd(.4), 13, 11, .8, { color: 0x5c666a, kind: 2, gloss: .4 });
    for (const s of [-1, 1]) S.box(X + s * 2.65, Y - .1, zd(.95), 5.1, 8.6, .3, { color: 0x8a6a40, kind: 2, gloss: .5 });
    S.box(X, Y + .3, zd(1.25), 10.2, .8, .1, { color: RAIL, kind: 7, glow: .2 }).box(X, Y + 9.3, zd(1.05), 3, .3, .5, { color: AMBER, glow: 3 });
    R.air([X, Y + 9.4, zd(1.6)], [2.8, 0, 0], [0, 2.8, 0], AMBER, 3, .6);
  }
  await K.rest();

  // ---------- the line ----------

  // Two slab tracks on a ballast bed. A strip of lamps along the bed runs ahead of the trains.

  const IN = -34, OUT = RUN + 34, W = 3.1;
  along(IN, OUT, 0, Y - .28, 14, .4, { color: 0x3a3632 });
  for (const m of [-W, W]) {
    along(IN, OUT, m, Y - .02, 3.3, .12, { color: 0x6a6660, kind: 2, gloss: .2 });
    for (const s of [-.95, .95]) along(IN, OUT, m + s, Y + .08, .16, .2, { color: 0xb0b8bc, gloss: 1.2 });
  }
  for (const s of [-6.6, 6.6]) along(0, RUN, s, Y + .1, .2, .3, { color: DARK });
  for (const s of [-6.6, 6.6]) along(0, RUN, s, Y + .32, .12, .12, { color: AMBER, glow: 1.5, kind: 10 });
  for (const s of [-8.6, 8.6]) along(0, RUN, s, Y - .15, .3, .12, { color: RAIL, gloss: .3 });
  await K.rest();

  // Tall lamp posts beside the line, and a signal bridge with one lane clear and one shut.

  for (const t of [.14, .32, .68, .86].map(f => f * RUN)) { const q = on(t, 8), h = on(t, 5, Y + 13); S.bar(q, p3(q.x, Y + 13.4, q.z), .2, { color: DARK }).bar(p3(q.x, Y + 13.4, q.z), h, .12, { color: DARK }).box(h.x, h.y - .3, h.z, 1.8, .26, 1, { yaw: -YAW, color: WARM, glow: 4 }); R.plume(h.x, Y, h.z, 12, 13, WARM, 0, .1); R.air([h.x, h.y - .2, h.z], [2.6, 0, 0], [0, 2.6, 0], WARM, 3, .7); }
  { const t = .72 * RUN, l = on(t, -7), r = on(t, 7), y = Y + 9.6;
    for (const q of [l, r]) for (const d of [-.5, .5]) S.bar(p3(q.x, Y, q.z + d), p3(q.x, y + 1, q.z + d), .11, { color: STEEL });
    for (const h of [y, y + 1]) for (const d of [-.5, .5]) S.bar(p3(l.x, h, l.z + d), p3(r.x, h, r.z + d), .09, { color: STEEL });
    for (let k = 0; k < 8; k++) { const f = k / 8, g = (k + 1) / 8, m = q => l.clone().lerp(r, q); S.bar(m(f).setY(y + (k % 2)), m(g).setY(y + (k + 1) % 2), .06, { color: STEEL, seg: 4 }); }
    for (const [off, lit] of [[-W, 1], [W, 0]]) for (const d of [-1, 1]) {
      const q = on(t + d * .8, off, y - 1.5); S.box(q.x, q.y, q.z, 1, 2.5, .3, { yaw: -YAW, color: 0x121416 });
      for (const [k, c] of [[0, 0x40ff80], [1, AMBER], [2, 0xff3020]]) { const g = on(t + d * 1, off, y - 1.1 + k * .72), hot = (d > 0) === !!lit ? k === 0 : k === 2; S.add(ico(.27, 1), { color: c, glow: hot ? 5 : .05, at: g }); if (hot) R.air([g.x, g.y, g.z], [1.5, 0, 0], [0, 1.5, 0], c, 3, .9); }
    } }
  await K.rest();

  // ---------- the loadout ----------

  // A shed over both tracks, where the wagons fill, and the ore bin on its roof. Melange ochre on dark glass.

  for (const e of [-1, 1]) lb(0, e * 8, Y, .6, 7.2, 18, { color: 0x7a5a38, kind: 2, gloss: .4 });
  lb(0, 0, Y + 7.2, 17.4, .6, 18.6, { color: DARK, kind: 2 });
  for (const e of [-1, 1]) {
    lb(e * 9.15, 0, Y + 6.1, 16, .8, .3, { color: RAIL, kind: 7, glow: .3 });
    for (const s of [-1, 1]) { const p = on(MID + e * 9, s * 8.6); S.bar(p3(p.x, Y, p.z), p3(p.x, Y + 7.2, p.z), .45, { color: DARK, seg: 8 }); }
    const p = on(MID + e * 9.4, 0, Y + 3.2); R.air([p.x, p.y, p.z], [U[1] * 7, 0, -U[0] * 7], [0, 3, 0], AMBER, 3, .45);
    const d = on(MID + e * 11, 0); R.plume(d.x, Y - .3, d.z, 14, 9, DUST, 1, .25);
  }
  lb(0, -8.45, Y + 4.4, .1, .7, 15, { color: AMBER, glow: 2.2 });
  lb(0, 0, Y + 7.8, 13, 12, 17, { color: OCHRE, kind: 2, gloss: .3 });
  for (const y of [Y + 8.6, Y + 19.3]) lb(0, 0, y, 13.4, .35, 17.4, { color: DARK });
  lb(0, 0, Y + 14.2, 13.3, 3.6, 17.3, { color: 0x1c2428, gloss: 1.2 });
  for (const t of [-6, -2, 2, 6]) for (const e of [-1, 1]) lb(t, e * 6.62, Y + 7.8, .3, 6.2, .4, { color: 0x8a5a28, kind: 2 });
  lb(-2, 2, Y + 19.8, 7, 4, 8, { color: 0x6c7276, kind: 2 });
  lb(-2, -1.68, Y + 21.4, .1, .8, 6, { color: 0x9fe0f0, glow: 1.2 });
  { const p = on(MID, -6.85); S.letters('MELANGE ORE', { at: R.on(p.x, Y + 15.1, p.z), yaw: PI / 2 - YAW, size: 1.8, align: 'center', color: 0xffd8a0, mode: 'lit', glow: 1.7 }); const g = on(MID, -7.1, Y + 16); R.air([g.x, g.y, g.z], [U[0] * 9.5, 0, U[1] * 9.5], [0, 3, 0], AMBER, 3, .25); }
  for (const t of [-8, 8]) { const h = on(MID + t, -6.9, Y + 20.6); S.box(h.x, h.y, h.z, 1.2, .4, .8, { yaw: -YAW, color: 0xfff0d0, glow: 4 }); R.air([h.x, h.y + .2, h.z], [2.2, 0, 0], [0, 2.2, 0], WARM, 3, .8); }
  { const p = on(MID + 3, 2); R.plume(p.x, Y + 24, p.z, 5, 9, DUST, 1, .14); }
  await K.rest();

  // The conveyor gallery from a tunnel in the back wall up to the bin, on two trestles.

  { const p0 = p3(100, Y + 4, 40), p1 = on(MID - 2, 4, Y + 21.5);
    S.box(105, Y - .2, 40, 14, 9, 10, lined).box(97.8, Y - .2, 40, .1, 6.6, 6.2, { color: 0x140a04 });
    for (const z of [-3.4, 3.4]) S.box(97.75, Y - .2, 40 + z, .3, 7, .5, { color: RAIL, kind: 7, glow: .3 });
    S.box(97.75, Y + 6.6, 40, .3, .5, 7.3, { color: RAIL, kind: 7, glow: .3 });
    S.beam(p0, p1, 3.2, 2.8, { color: OCHRE, kind: 2, gloss: .4 }).beam(p0.clone().setY(p0.y - 1.75), p1.clone().setY(p1.y - 1.75), 2.4, .2, { color: 0x9fe0f0, glow: 1.1 });
    for (const f of [.3, .62]) { const m = p0.clone().lerp(p1, f); for (const e of [-1.3, 1.3]) S.bar(p3(m.x + e, Y, m.z + e * .7), p3(m.x + e * .8, m.y - 1.4, m.z + e * .5), .22, { color: DARK }); S.box(m.x, m.y - 1.9, m.z, 3.4, .4, 1, { color: DARK }); } }
  await K.rest();

  // ---------- the signal tower ----------

  // A cabin on stilts over the yard, with containers stacked beside it.

  { const X = 55, Z = -45, y = Y + 7;
    for (const x of [-3, 3]) for (const z of [-4.4, 4.4]) S.bar(p3(X + x, Y, Z + z), p3(X + x, y, Z + z), .22, { color: DARK }).bar(p3(X + x, Y, Z + z), p3(X + x, y, Z - z * .2), .08, { color: DARK });
    S.box(X, y - .4, Z, 8, .4, 11, { color: OCHRE, kind: 2, gloss: .4 }).box(X, y, Z, 7, 1.05, 10, { color: 0xd8c8a4, kind: 2, gloss: .3 }).box(X, y + 3.2, Z, 8.4, .35, 11.4, { color: OCHRE, kind: 2 }).box(X, y + 3.5, Z, 5, .9, 5, { color: 0x6c7276, kind: 2 });
    for (const x of [-3.4, 3.4]) for (const z of [-4.9, -1.7, 1.7, 4.9]) S.box(X + x, y + 1, Z + z, .18, 2.2, .18, { color: DARK });
    S.box(X, y + 3.05, Z, 6.4, .12, 9.4, { color: 0xd8f4ff, glow: 1.6 }).box(X, y + 1.05, Z, 2, .1, 7.6, { color: 0x3a4246 });
    for (let k = -3; k < 4; k++) S.box(X + .8, y + 1.2, Z + k * 1.05, .1, .75, .9, { yaw: .1, color: [0x50e0ff, AMBER, 0x70ffa0][(k + 3) % 3], glow: 1.7, kind: 9, gloss: (k + 3) * .13 });
    for (const x of [-3.45, 3.45]) R.air([X + x, y + 2.1, Z], [0, 0, 4.9], [0, 1.05, 0], 0xb0e4f0, 2, .09);
    for (const z of [-2.2, 1.4]) people.push([[X - .9, y + .35, Z + z], [X - .8, y + .35, Z + z], { color: z < 0 ? 0x2e5a88 : 0xd86a30, d: [.4, rnd(), z < 0 ? 1 : 0, 0] }]);
    S.letters('BORE 9 SIGNALS', { at: R.on(X - 4.25, y - .25, Z), yaw: PI / 2, size: 1.1, align: 'center', color: 0xffe2b0, mode: 'lit', glow: 1.6 });
    for (const e of [-.75, .75]) S.beam(p3(X + 1 + e, Y, Z + 14), p3(X + .75 + e, y - .1, Z + 5.5), .1, .3, { color: DARK }).bar(p3(X + 1 + e, Y + 1, Z + 14), p3(X + .75 + e, y + .9, Z + 5.5), .05, { color: RAIL });
    S.box(X - 4.1, y - .5, Z, .16, 1.3, 9.6, { color: 0x1c2226 });
    for (let i = 0; i < 21; i++) S.box(X + 1 - i * .012, Y + i * .33, Z + 13.9 - i * .4, 1.4, .1, .45, { color: 0x9aa2a4, kind: 5 });
    S.box(X, y + 4.4, Z, .12, 3, .12, { color: DARK }).add(ico(.25, 1), { color: 0xff4030, glow: 5, at: [X, y + 7.5, Z] });
    R.air([X, y + 2, Z], [9, 0, 0], [0, 6, 0], 0x90d8e8, 3, .22);
    for (const [x, h, z, c] of [[-16, 0, -26, 0x3a6a7a], [-16, 3.1, -26, OCHRE], [-16, 0, -22.6, 0x8a4a2c], [-22, 0, -11, OCHRE], [-22, 3.1, -11, 0x6a7276], [-22, 0, -14.4, 0x3a6a7a]]) S.box(X + x, Y - .2 + h, Z + z, 7, 3, 3.1, { color: c, kind: 2, gloss: .4 }).box(X + x - 3.52, Y + h + .3, Z + z, .06, .3, 2.2, { color: AMBER, glow: 1.4 }); }
  await K.rest();

  // ---------- the siding ----------

  // A wagon: a hopper with ribs on two bogies, with a lamp at each corner.

  const wagon = (S, load, c = 0xffffff) => {
    const s = new THREE.Shape([[-1.15, .9], [1.15, .9], [1.55, 2.9], [-1.55, 2.9]].map(q => new THREE.Vector2(...q)));
    S.add(new THREE.ExtrudeGeometry(s, { depth: 6, bevelEnabled: false }).translate(0, 0, -3), { color: c, kind: 2, gloss: .3 }).box(0, .62, 0, 1.6, .3, 6.9, { color: 0x24282a });
    for (const z of [-2.9, -1, 1, 2.9]) for (const e of [-1, 1]) S.beam(p3(e * 1.2, .9, z), p3(e * 1.62, 2.9, z), .14, .2, { color: 0x3a3632 });
    for (const e of [-1, 1]) S.box(e * 1.6, 2.86, 0, .16, .16, 6.2, { color: 0x3a3632 }).box(e * 1.5, 2.1, 0, .06, .16, 1.7, { color: AMBER, glow: 2.6 });
    for (const z of [-2.2, 2.2]) for (const d of [-.55, .55]) for (const e of [-1, 1]) S.add(new THREE.CylinderGeometry(.38, .38, .16, 10).rotateZ(PI / 2), { color: 0x8a9094, gloss: 1, at: [e * .95, .42, z + d] });
    if (load) for (const [x, z, r] of [[-.3, -1.9, 1.2], [.3, -.1, 1.35], [-.1, 1.9, 1.15], [.7, 1.1, .7], [-.8, .7, .7]]) S.add(ico(r, 1).scale(1, .62, 1).toNonIndexed(), { color: load, gloss: 1.5, at: [x, 2.9, z] });
    else S.box(0, 2.6, 0, 2.7, .05, 5.7, { color: 0x14100c });
  };

  // The siding runs beside the line on the window's side. The wagon under repair stands at TR.

  const TR = .64 * RUN, SO = -16, here = (dt, dx, y = Y - .1) => on(TR + dt, SO + dx, y).toArray();
  along(TR - 26, TR + 22, SO, Y - .2, 4, .3, { color: 0x3a3632 });
  for (const s of [-.95, .95]) along(TR - 26, TR + 22, SO + s, Y + .03, .16, .2, { color: 0xb0b8bc, gloss: 1.2 });
  for (const e of [-1, 1]) { const p = on(TR + (e < 0 ? -26 : 22) + e * .6, SO, Y); S.box(p.x, Y, p.z, 3, 1.1, .5, { yaw: -YAW, color: RAIL, kind: 7, glow: .2 }); }
  const parked = [[0, 0xb87434], [-9, 0x7a8a8c], [-17, 0xb87434]].map(([dt, c]) => { const p = here(dt, 0, Y + .05); return [p, [p[0], p[1], p[2] + .1], { mode: 1, color: c, d: [YAW, 0, 1, 0] }]; });
  // A loaded train waits on a second siding behind the line.

  const FO = 13, wait = t => { const p = on(t, FO, Y + .05).toArray(); return [p, [p[0], p[1], p[2] + .1], { mode: 1, color: PAINT[floor(t) % PAINT.length], d: [YAW, 0, 1, 0] }]; };
  along(.1 * RUN, .44 * RUN, FO, Y - .2, 4, .3, { color: 0x3a3632 });
  for (const s of [-.95, .95]) along(.1 * RUN, .44 * RUN, FO + s, Y + .03, .16, .2, { color: 0xb0b8bc, gloss: 1.2 });
  const waiting = Array.from({ length: 7 }, (_, i) => wait(.15 * RUN + i * 7.6));
  people.push([here(3.8, -2.2), here(3.7, -1.7), { color: 0xe8622a, d: [.2, rnd(), 1, 1] }], [here(-3, -3), here(-14, -3), { speed: 1.1, color: 0xd8a820, d: [.6, rnd(), 0, 1] }], [here(5, 2.8), here(4.4, 2.4), { color: 0x2f8fa8, d: [.2, rnd(), 0, 1] }]);

  // Cutting sparks at the wagon's end. In low gravity they fly far before they fall.

  const hot = here(3.4, 0, Y + 1.5);
  S.add(ico(.16, 1), { color: 0xc8e4ff, glow: 7, kind: 6, gloss: .37, at: hot });
  R.air(hot, [2.6, 0, 0], [0, 2.6, 0], 0x90c0ff, 3, 1.1);
  for (let i = 0; i < 34; i++) { const b = rnd() * TAU, r = 1.6 + rnd() * 3.4; sparks.push([hot, [hot[0] + cos(b) * r, Y + .1 + rnd() * 3.4 * (i % 3 ? 0 : 1), hot[2] + .6 + sin(b) * r * .8], { speed: 3 + rnd() * 3, mode: 3, d: [0, 0, .5 + rnd() * .7, 0], color: [0xffe0a0, 0xffa040, 0xffffff][i % 3] }]); }
  await R.movers(S => S.box(0, 0, 0, .06, .06, .12, { color: 0xffffff, glow: 5 }), sparks);

  // ---------- the back wall and the yard ----------

  // A gallery on the rock with pipes under it, lamps and a pump crew.

  const G = BACK - 11, GY = Y + 7.8;
  for (const [h, c, w] of [[0, 0x9c5a34, .5], [1.3, 0x7f8b92, .35], [2.2, 0x3f6a78, .28]]) cut(-END, END, (s, e) => S.bar(p3(BACK - 9 - h * .2, Y + 1.6 + h, s), p3(BACK - 9 - h * .2, Y + 1.6 + h, e), w, { color: c, kind: 2, gloss: .6, seg: 8 }));
  lengthwise(G + 2, GY + .12, -99, 35, 4, .25, { color: 0x9aa2a4, kind: 5 });
  lengthwise(G - .1, GY + .02, -99, 35, .14, .4, { color: RAIL, kind: 7, glow: .2 });
  for (const h of [.6, 1.15]) lengthwise(G, GY + .2 + h, -99, 35, .05, .05, { color: RAIL });
  for (let z = -96; z < 34; z += 8) { S.bar(p3(G, Y, z), p3(G, GY + 3.3, z), .1, { color: DARK }).box(G + .4, GY + 3.4, z, .5, .2, 1.4, { color: 0xe4f2ff, glow: 3.4 }); R.air([G + .4, GY + 3.2, z], [0, 0, 3.4], [0, 3.4, 0], 0xb8d8ff, 3, .55); if (z % 16) S.box(G + 3.4, GY + .2, z + 3, 2, 2.6, 3.4, { color: [OCHRE, 0x3a6a7a][(z / 8 + 12) % 2], kind: 2, gloss: .4 }).box(G + 2.3, GY + 1.2, z + 3, .08, .9, 2.2, { color: 0x70f0c0, glow: 1.5, kind: 9, gloss: .4 }); }
  people.push([[G + 1, GY + .28, -80], [G + 1, GY + .28, -50], { speed: 1.2, color: 0xd8a820, d: [.3, rnd(), 0, 1] }], [[G + 1.4, GY + .28, 2], [G + 1.4, GY + .28, 18], { speed: .9, color: 0xe8622a, d: [.3, rnd(), 0, 1] }]);

  // Floodlights hung from the roof over the yard, where the stage's lamps shine from.

  for (const [x, y, z0, step] of [[30, 5, -75, 50], [90, 9, -40, 80]]) for (let z = z0; z <= -z0; z += step) { S.bar(p3(x, y + .4, z), p3(x, ROOF + 2, z), .08, { color: DARK }).box(x, y, z, 2.2, .4, 1.4, { color: 0xfff4e0, glow: 3.6 }); R.air([x, y - .1, z], [3.4, 0, 0], [0, 3.4, 0], WARM, 3, .6); }

  // Two air ducts under the roof, on hangers.

  for (const [x, y] of [[24, 17], [78, 16.5]]) { cut(-END, END, (s, e) => S.bar(p3(x, y, s), p3(x, y, e), 1.1, { color: 0x7f8b92, kind: 2, gloss: .5, seg: 10 })); for (let z = -97.5; z < END; z += 15) S.bar(p3(x, y + 1, z), p3(x, ROOF + 2, z), .07, { color: DARK }).bar(p3(x, y, z - .2), p3(x, y, z + .2), 1.25, { color: DARK, seg: 10, open: false }); }

  // Ore spilled at the shed's mouths and under the conveyor.

  for (const [t, o, r] of [[-13, -4, 2.4], [12, 5, 2], [-15, 9, 1.6], [14, -9, 1.8]]) S.add(ico(r, 1).scale(1.6, .32, 1.2), { color: 0x5a4c3e, gloss: .2, at: on(MID + t, o, Y - .2) });
  for (const z of [33, 25]) S.add(ico(2.2, 1).scale(1.5, .35, 1.2), { color: 0x5a4c3e, gloss: .2, at: [91 - (33 - z) * .6, Y - .2, z] });

  // Crates about the yard, and rocks along the walls.

  for (let i = 0; i < 30; i++) {
    const z = -98 + rnd() * 196, x = i % 3 ? 14 + rnd() * 28 : 86 + rnd() * 12, s = .9 + rnd() * 1.5;
    if (abs(x - 63 + .238 * z) < 11 || hypot(x - 40, z - 26) < 27 || hypot(x - 46, z + 55) < 21 || hypot(x - 94, z - 36) < 12 || x > 80 && z < -10 || hypot(x - 84, z - 100) < 10) continue;
    S.box(x, Y - .2, z, s * 1.4, s, s * 1.8, { yaw: rnd(), color: [OCHRE, 0x5a6a70, 0x7a4a2c, 0x8a8478][i % 4], kind: 2, gloss: .3 });
  }
  for (let i = 0; i < 44; i++) { const z = -102 + rnd() * 204, x = abs(z) > 88 && i % 2 ? 9 + rnd() * 90 : 98 + rnd() * 8; if (hypot(x - A[0], z + END) < 12 || hypot(x - B[0], z - END) < 12 || hypot(x - 30, z + END) < 9 || hypot(x - 84, z - END) < 9) continue; S.add(ico(.4 + rnd() ** 3 * 2.6, 0), { color: ROCK, at: [x, Y - .2, z] }); }
  await K.rest();

  // ---------- the trains ----------

  // Empty wagons run in from both mouths to the loadout, and loaded ones run on from it. Each half of a track loops on its
  // own over HALFRUN meters. An empty wagon that reaches the shed's middle starts again inside its mouth, and its loaded
  // twin leaves the shed at that moment.

  const HALFRUN = (OUT - IN) / 2, SP = 11, N = 9, LINES = [[-W, false, .3], [W, true, .8]];
  const leg = (off, back, k) => { const t = back ? [OUT, OUT - HALFRUN, IN] : [IN, IN + HALFRUN, OUT]; return [on(t[k], off, Y + .1).toArray(), on(t[k + 1], off, Y + .1).toArray()]; };
  const cars = k => LINES.flatMap(([off, back, phase]) => Array.from({ length: N }, (_, i) => [...leg(off, back, k), { speed: SP, phase: phase - (i + 1) * 7.5 / HALFRUN, mode: 3, color: PAINT[i % PAINT.length], d: [YAW + (back ? PI : 0), 0, 1, 0] }]));
  await R.movers(S => wagon(S, 0), [...cars(0), ...parked]);
  await R.movers(S => wagon(S, 0x5a5260), [...cars(1), ...waiting]);
  await R.movers(S => {
    S.box(0, .5, 0, 2.6, .5, 7, { color: 0x24282a }).box(0, 1, -1, 2.7, 1.9, 4.8, { color: OCHRE, kind: 2, gloss: .5 }).box(0, 1, 2.4, 2.8, 2.7, 1.9, { color: 0xd8c8a4, kind: 2, gloss: .5 }).box(0, .5, 3.5, 2.9, .9, .3, { color: RAIL, kind: 7, glow: .3 });
    S.box(0, 2.4, 3.36, 2.4, .8, .06, { color: 0x9fe0f0, glow: .9 }).box(0, 2.9, -1, 1.2, .5, 3.4, { color: DARK, gloss: .4 });
    for (const e of [-1, 1]) S.add(ico(.24, 1), { color: 0xfff4d8, glow: 7, at: [e * .95, 1.7, 3.42] }).box(e * 1.37, 2.4, 2.4, .05, .7, 1.2, { color: 0xffe0a8, glow: 1.6 }).box(e * 1.38, 1.4, -1, .05, .16, 4.4, { color: AMBER, glow: 2.4 });
    S.drum(0, 3.7, 2.4, .2, .16, .3, { seg: 8, color: 0xff8020, glow: 5 });
  }, LINES.flatMap(([off, back, phase]) => [0, 1].map(k => [...leg(off, back, k), { speed: SP, phase, mode: 3, d: [YAW + (back ? PI : 0), 0, 1, 0] }])).concat([wait(.15 * RUN + 7 * 7.6 + .2)].map(([p, q, o]) => [p, q, { ...o, color: 0xffffff }])));

  // The crew along the line, and one who bounds across the yard.

  for (const [f, d, c] of [[.22, 1, 0xe8622a], [.25, 1, 0xd8a820], [.84, -1, 0x2f8fa8]]) { const p = on(f * RUN, d * 8.8, Y - .1).toArray(), q = on(f * RUN + 12, d * 8.8, Y - .1).toArray(); people.push([p, q, { speed: 1.2, color: c, d: [rnd(), rnd(), 0, 1] }]); }
  people.push([on(MID, -18, Y - .2).toArray(), on(MID + 17, -24, Y - .2).toArray(), { speed: 4, color: 0xffffff, d: [.5, .2, 0, 3] }]);
  await R.movers(person, people);

  // ---------- the window ----------

  // A sill along the bore's cut, a beam along its upper edge, and ribs between them that carry the bore's rings across.

  const n = Math.round(2 * HALF / 10.5), step = 2 * HALF / n;
  for (let i = 0; i < n; i++) {
    const z = -HALF + i * step, l = (x, y, w, h, o) => S.beam(p3(x, y, z), p3(x, y, z + step), w, h, o);
    l(6.6, LO - .25, 1.6, .5, { color: STEEL, kind: 2, gloss: .6 }); l(7, LO + .06, .2, .12, { color: AMBER, glow: .8 });
    l(EDGE + .1, HI + .15, .5, .4, { color: 0x5c666a, kind: 2, gloss: .4 }); l(EDGE + .3, HI - .1, .14, .1, { color: WARM, glow: .75 });
    if (i) S.add(new THREE.TorusGeometry(BORE + .15, .16, 4, 10, T1 - T0).rotateZ(T0), { color: DARK, gloss: .7, at: [0, 0, z] });
    R.air([6.75, (LO + 3.2) / 2, z + step / 2], [0, 0, step / 2], [0, (3.2 - LO) / 2, 0], 0x9fd0e8, 2, .02);
    R.air([4.9, 4.6, z + step / 2], [0, 0, step / 2], [-1.8, 1.4, 0], 0x9fd0e8, 2, .02);
  }

  // A jamb at each end closes the gap between the bore and the cavern.

  const arc = Array.from({ length: 13 }, (_, i) => { const t = T1 + (T0 - T1) * i / 12; return [BORE * cos(t), BORE * sin(t)]; });
  const jamb = new THREE.Shape([...arc, [BORE * cos(T0), LO - .5], [9.6, LO - .5], [9.6, ROOF + 2], [EDGE + (ROOF + 2 - HI) / 8, ROOF + 2], [EDGE, HI + .15]].map(q => new THREE.Vector2(...q)));
  for (const z of [-HALF, HALF]) {
    S.add(new THREE.ExtrudeGeometry(jamb, { depth: .8, bevelEnabled: false }), { color: 0x5c666a, kind: 2, gloss: .5, at: [0, 0, z - .4] });
    S.add(new THREE.TorusGeometry(BORE - .05, .12, 4, 12, T1 - T0).rotateZ(T0), { color: HUE.hazard, kind: 7, at: [0, 0, z - z / HALF * .45] });
  }
  return R.done();
}
