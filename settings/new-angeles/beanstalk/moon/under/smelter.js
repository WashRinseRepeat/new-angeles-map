// Melange's furnace hall beside the track. Six furnaces stand in a row with open, glowing mouths. Between the middle two an
// overhead crane tips a ladle, and the metal falls into a moving line of molds. The ingots cool from white to dull red
// along that line and go dark on the rollers that bring them back. Slag pots roll by in front, and a belt brings ore from
// the fields down through the back wall.
// The hall, its machines and its signs are INVENTED. Furnaces and grinders in a dust haze at Melange Mining are canon
// (Worlds of Android pp. 161-162, Shadow of the Beanstalk p. 215).
//
// It stands in the frame of stage() (service.js): x out from the track, y up, z along it. The window opens the bore's
// wall from LO to HI, and the floor lies at Y.

import * as THREE from 'three';
import { room } from './service.js';
import { ico } from '../solid.js';

const V = THREE.Vector3, { sin, cos, asin, PI, hypot, min, max, abs, ceil, exp } = Math, TAU = PI * 2;
const LO = -2.25, HI = 5.8, HALF = 80, END = 112, ROOF = 24, BACK = 106, Y = -9, BORE = 6.4;
export const OPEN = { len: 2 * HALF, sides: 'right', lo: LO, hi: HI };

const STEEL = 0x7f8a90, DARK = 0x2c3236, OCHRE = 0xb8782c, RUST = 0x6a4428, HAZARD = 0xe0a020, AMBER = 0xffa030, WARM = 0xffd09a, ROCK = 0x7a6858, SOOT = 0x3a332d;
const MOLTEN = 0xffc060, ORANGE = 0xff7420, EMBER = 0xff3c10;
const T0 = asin(LO / BORE), T1 = asin(HI / BORE), EDGE = BORE * cos(T1);

// The furnaces' place and spacing, the mold line, the roller line, the slag track, and the spot where the metal lands.

const FX = 77, PITCH = 30, FURN = [-75, -45, -15, 15, 45, 75], MX = 50, RX = 40, CX = 25, LAND = 3, RUNWAY = 14;

// One round of the crane, in seconds: it waits at WAIT while no rider is near, tips, pours from ON to OFF and goes back
// for the next load.

const ROUND = 17, WAIT = 1.6, ON = 3.1, OFF = 11.6, NEAR = 165;
const ease = (a, b, x) => { const k = min(1, max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

export const prep = (K, a) => room(K, a, {
  slope: 1, amb: [[.05, .055, .066], [.05, .034, .026]], haze: [.0125, .0085, .0065], thick: .0058,
  lights: [
    { at: [60, Y + 6, 15], c: [3.1, 1.02, .24], r: 11, every: PITCH }, { at: [MX - 1, Y + 6, LAND + 1], c: [4.4, 2, .6], r: 12 },
    { at: [MX - 5, Y + 4, 34], c: [2.4, .75, .2], r: 11 }, { at: [30, 13, 0], c: [.75, .95, 1.2], r: 14, every: 44 },
    { at: [96, 12, 0], c: [.8, .55, .32], r: 12, every: 60 }, { at: [18, Y + 7, 22], c: [1, .62, .3], r: 9, every: 44 },
    { at: [RX, Y + 4, 74], c: [1.6, .45, .12], r: 12 }, { at: [80, 13, -30], c: [2, 1.4, .85], r: 11 },
  ],
});

export default async function build(K, a, R = prep(K, a)) {
  R.open(K);
  const { S } = R, { rnd, HUE } = K, p3 = (x, y, z) => new V(x, y, z);

  // Long parts go in pieces of 13 m, which follow the track's bend without stage() having to slice them.

  const cut = (a, b, f, step = 13) => { const n = ceil(abs(b - a) / step); for (let i = 0; i < n; i++) f(a + (b - a) * i / n, a + (b - a) * (i + 1) / n); };
  const lengthwise = (x, y, z0, z1, w, h, o) => cut(z0, z1, (s, e) => S.beam(p3(x, y, s), p3(x, y, e), w, h, o));
  const pipe = (x, y, z0, z1, r, o) => cut(z0, z1, (s, e) => S.bar(p3(x, y, s), p3(x, y, e), r, o));
  const lathe = (pts, seg, o, T = S) => T.add(new THREE.LatheGeometry(pts.map(q => new THREE.Vector2(...q)), seg), o);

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
  const bump = (x, y) => 1.5 * sin(x * .21 + 1.7 * sin(y * .33) + 2) + .9 * sin(x * .57 + y * .8) + .5 * sin(y * 1.7 - x * 1.3);

  // The roof climbs steeply from the window's upper edge, so no view through the window passes over it.

  await rough(26, 48, (u, v) => {
    const x = EDGE + (BACK - EDGE) * u ** 1.5, z = (v - .5) * 2 * END;
    return [x, min(HI + .15 + 8 * (x - EDGE), ROOF + 1.1 * bump(z * .7, x * .7) - 3 * ((x - 8) / (BACK - 8)) ** 4 - 4 * (abs(z) / END) ** 6), z];
  }, { color: 0x4c4037 });
  await rough(50, 11, (u, v) => { const z = (u - .5) * 2 * END, y = Y - 1 + v * (ROOF + 4 - Y); return [BACK - 4 + bump(z, y) * (.6 + v) - 6 * v ** 3, y, z]; });
  cut(-END, END, (s, e) => S.box((7 + BACK) / 2, Y - 1, (s + e) / 2, BACK - 7, .8, e - s, { color: 0x453b33, kind: 8, gloss: .3 }));
  await K.rest();

  // The wall under the window, and beside the bore past the window's ends.

  const lined = { color: 0x5a5048, kind: 8 };
  cut(-END, END, (s, e) => S.box(7.1, Y - 1, (s + e) / 2, 1, LO - .3 - Y + 1, e - s, lined));
  for (const e of [-1, 1]) cut(e * HALF, e * END, (s, f) => S.box(7.1, LO - .3, (s + f) / 2, 1, ROOF + 2.3 - LO, abs(f - s), lined));

  // The end walls: plate over rock, with the slag track's gate and a shut blast door.

  for (const e of [-1, 1]) {
    const zd = d => e * (END - .5 - d);
    S.box((6.6 + BACK) / 2, Y - 1, e * END, BACK - 4, ROOF + 5 - Y, 1, { color: SOOT, kind: 2, gloss: .3 });
    S.box(CX, Y - .15, zd(.2), 8, 8.2, .4, { color: 0x0a0604 });
    for (const s of [-1, 1]) S.box(CX + s * 4.5, Y - .15, zd(.5), 1, 9, 1, { color: HAZARD, kind: 7, glow: .25 });
    S.box(CX, Y + 8.1, zd(.55), 10, 1, 1.1, { color: HAZARD, kind: 7, glow: .25 }).box(CX, Y + 9.5, zd(.4), 3, .3, .5, { color: AMBER, glow: 3 });
    R.air([CX, Y + 9.6, zd(1)], [3, 0, 0], [0, 3, 0], AMBER, 3, .6);
    S.box(72, Y - .15, zd(.3), 15, 13, .6, { color: 0x5c564e, kind: 2, gloss: .4 });
    for (const s of [-1, 1]) S.box(72 + s * 3.05, Y - .1, zd(.85), 5.9, 10.4, .3, { color: RUST, kind: 2, gloss: .5 });
    S.box(72, Y + .4, zd(1.15), 11.8, .9, .1, { color: HAZARD, kind: 7, glow: .2 });
    await K.rest();
  }

  // Steel ribs over the back wall, and a gas main behind the furnaces.

  for (let z = -90; z <= 90; z += PITCH) { S.box(BACK - 8, Y - .2, z, 1.6, 27, 1.8, { color: DARK, kind: 2, gloss: .4 }).box(BACK - 8.9, Y + 1, z, .14, 3, 1.4, { color: HAZARD, kind: 7, glow: .1 }); S.beam(p3(BACK - 8, 17.6, z), p3(66, 20.4, z), 1.4, 1.4, { color: DARK, kind: 2 }); }
  pipe(93, 4.5, -END + .6, END - .6, 1.7, { color: OCHRE, kind: 2, gloss: .6, seg: 14 });
  pipe(94, 8.3, -END + .6, END - .6, .7, { color: 0x3f6a78, kind: 2, gloss: .6, seg: 10 });
  await K.rest();

  // ---------- the furnaces ----------

  // A furnace: a banded shaft with a ring main and its down pipes, and an arched mouth that faces the track. The mouth's
  // back glows white, its sides orange. A spout carries metal to a pot on the floor.

  const SILL = Y + 3.6;
  const arch = (w, h, top) => { const s = new THREE.Path(); s.moveTo(-w, SILL); s.lineTo(w, SILL); s.lineTo(w, h); s.absellipse(0, h, w, top, 0, PI, false); s.closePath(); return s; };
  const face = new THREE.Shape([[-5, Y - .4], [5, Y - .4], [5, Y + 11.6], [3.4, Y + 13.4], [-3.4, Y + 13.4], [-5, Y + 11.6]].map(q => new THREE.Vector2(...q)));
  face.holes.push(arch(3.1, Y + 7.6, 2.8));
  const side = (g, x, z) => g.rotateY(-PI / 2).translate(x, 0, z);

  for (const [i, z] of FURN.entries()) {
    lathe([[8.6, Y - .4], [8.6, Y + 1.2], [7.7, Y + 1.6], [8.1, Y + 9], [5.2, Y + 18.4], [5.2, Y + 21]], 24, { color: i % 2 ? RUST : 0x5c4630, kind: 2, gloss: .5, at: [FX, 0, z] });
    lathe([[6, Y + 20.6], [6, Y + 21.4], [3, Y + 21.6], [2, Y + 24.4]], 16, { color: DARK, gloss: .5, at: [FX, 0, z] });
    for (const [r, y, t] of [[7.95, Y + 3, .28], [8.15, Y + 7, .28], [7.4, Y + 11.7, .26], [6.1, Y + 16, .24]]) S.add(new THREE.TorusGeometry(r, t, 5, 26).rotateX(PI / 2), { color: DARK, gloss: .7, at: [FX, y, z] });
    S.add(new THREE.TorusGeometry(9.8, .75, 8, 30).rotateX(PI / 2), { color: OCHRE, kind: 2, gloss: .7, at: [FX, Y + 14.6, z] });
    await K.rest();
    for (const b of [-1.25, -.85, .85, 1.25]) {
      const at = (r, y) => p3(FX - r * cos(b), y, z + r * sin(b));
      S.bar(at(9.8, Y + 14.2), at(8.3, Y + 8.4), .3, { color: OCHRE, seg: 7, gloss: .6 }).add(ico(.34, 1), { color: 0xfff0c0, glow: 6, at: at(8.45, Y + 8) });
    }
    S.bar(p3(FX + 5, Y + 18, z + 4), p3(93, 5.5, z + 9), .9, { color: OCHRE, kind: 2, gloss: .5, seg: 10 });

    // The mouth. Its frame stands proud of the shaft, and its door hangs open above.

    S.add(side(new THREE.ExtrudeGeometry(face, { depth: 4.6, bevelEnabled: false, curveSegments: 10 }), 69.6, z), { color: 0x4a4038, kind: 2, gloss: .5 });
    S.add(side(new THREE.ShapeGeometry(new THREE.Shape(arch(3.05, Y + 7.6, 2.75).getPoints(10)), 1), 68, z), { color: 0xffb448, kind: 11, glow: 7 });
    const rim = arch(3.12, Y + 7.6, 2.82).getPoints(10).slice(1);
    for (let k = 1; k < rim.length; k++) { const p = rim[k - 1], q = rim[k]; if (hypot(p.x - q.x, p.y - q.y) < .02) continue; S.beam(p3(66.6, p.y, z + p.x), p3(66.6, q.y, z + q.x), .2, 2.9, { color: ORANGE, glow: 1.9 }); }
    for (const e of [-1, 1]) S.box(64.8, Y - .2, z + e * 4.25, .3, 8, 1, { color: HAZARD, kind: 7, glow: .35 });
    S.box(64.6, Y + 11.4, z, .5, 4.6, 7.4, { color: RUST, kind: 2, gloss: .4 }).box(64.3, Y + 11.5, z, .14, .9, 7.2, { color: HAZARD, kind: 7, glow: .35 });
    for (const e of [-3, 3]) S.bar(p3(64.6, Y + 16, z + e), p3(64.6, 22, z + e), .12, { color: DARK });
    await K.rest();
    R.air([64, Y + 6.6, z], [0, 0, 8], [0, 7.5, 0], ORANGE, 3, .45);
    R.plume(63.6, Y + 9, z, 8, 12, 0xff9040, 1, .26);
    R.air([61, Y + .1, z], [8, 0, 0], [0, 0, 7], ORANGE, 3, .4);

    // The spout, and the pot that it fills.

    for (const e of [-1, 1]) S.beam(p3(68, SILL + .1, z + e * .95), p3(60.6, SILL - .7, z + e * .95), .35, 1.1, { color: DARK, gloss: .4 });
    S.beam(p3(70, SILL - .3, z), p3(60.4, SILL - 1.1, z), 1.6, .5, { color: MOLTEN, glow: 5 });
    S.box(63, Y - .2, z, .8, 2.4, 2.4, { color: DARK, kind: 2 });
    S.beam(p3(60.3, SILL - 1, z), p3(59.6, Y + 1.7, z), .5, 1.3, { color: MOLTEN, glow: 6.5 });
    lathe([[2, Y - .2], [2.7, Y + .4], [3, Y + 2.2], [2.75, Y + 2.2], [2.7, Y + 1.7]], 18, { color: 0x4a3a30, kind: 2, gloss: .5, at: [59, 0, z] });
    S.add(new THREE.CircleGeometry(2.75, 18).rotateX(-PI / 2), { color: 0xffa040, kind: 11, glow: 5, at: [59, Y + 1.8, z] });
    R.air([59, Y + 3.2, z], [0, 0, 4.5], [0, 3.5, 0], ORANGE, 3, .5);
    await K.rest();
  }

  // ---------- the ore belt ----------

  // It comes through the back wall and runs down toward the track in the gap between two furnaces, so the ore on it faces
  // the rider. A hopper at its foot feeds both furnaces.

  const OZ = -30, b0 = p3(99, 15, OZ), b1 = p3(73, 1.2, OZ);
  S.box(98, 10.6, OZ, 6, 8, 9.4, { color: 0x5c564e, kind: 2, gloss: .4 }).box(94.9, 13.6, OZ, .3, 3.8, 6, { color: 0x0a0604 });
  S.box(94.8, 17.6, OZ, .3, .8, 9, { color: HAZARD, kind: 7, glow: .35 });
  for (const e of [-2.6, 2.6]) S.box(94.6, 17, OZ + e, .5, .4, 1.6, { color: 0xfff0d8, glow: 4 });
  S.beam(b0, b1, 5, .5, { color: DARK, kind: 2 });
  for (const e of [-2.6, 2.6]) {
    const up = (p, y) => p3(p.x, p.y + y, OZ + e);
    S.beam(up(b0, .3), up(b1, .3), .35, 1.1, { color: OCHRE, kind: 2 }).beam(up(b0, .95), up(b1, .95), .2, .14, { color: AMBER, glow: 2.2 });
    for (const k of [.38, .72]) { const p = b0.clone().lerp(b1, k); S.box(p.x, Y - .2, OZ + e, .7, p.y - Y, .7, { color: DARK, kind: 2 }); }
  }
  S.box(71.5, Y + 3, OZ, 5, 6.4, 7, { color: OCHRE, kind: 2, gloss: .4 }).box(68.9, Y + 8.2, OZ, .14, .9, 6.8, { color: HAZARD, kind: 7, glow: .3 }).box(71.5, Y - .2, OZ, 3.4, 3.4, 5, { color: DARK, kind: 2 });
  for (const e of [-1, 1]) S.beam(p3(72, -2.4, OZ + e * 3), p3(72, -4.4, OZ + e * 7.4), 2, 1.4, { color: DARK, kind: 2 });
  R.plume(72.5, .4, OZ, 7, 6, 0xd8a878, 1, .3);
  await K.rest();
  await R.movers(S => { for (const [x, z, r] of [[0, 0, .8], [.6, 1.3, .7], [-.5, -1.2, .75], [-.4, 1.9, .5], [.7, -1.9, .5]]) S.add(ico(r, 0), { color: 0xb08a5c, at: [x, .3, z] }); },
    Array.from({ length: 20 }, (_, i) => [[b0.x, b0.y + .5, OZ], [b1.x, b1.y + .5, OZ], { speed: 4, phase: i / 20, mode: 3 }]));

  // ---------- the sign and the control room ----------

  // The sign hangs under the far crane girder, clear of the ladle for a rider at the window.

  { const z = 30, x = 64.6;
    S.box(x, 4.9, z, .7, 7.9, 16.4, { color: 0x1c1a18, kind: 2, gloss: .6 });
    for (const y of [4.7, 12.7]) S.box(x - .1, y, z, 1, .3, 16.8, { color: OCHRE });
    S.letters('MELANGE', { at: R.on(x - .5, 9.8, z), yaw: PI / 2, size: 2.9, align: 'center', color: 0xffc070, mode: 'lit', glow: 1.7 });
    S.letters('SMELTER 4', { at: R.on(x - .5, 6.7, z), yaw: PI / 2, size: 1.8, align: 'center', color: 0xffe2b0, mode: 'lit', glow: 1.5 });
  }
  { const z = 60;
    S.box(94, -4.1, z, 7, 6, 13, { color: OCHRE, kind: 2, gloss: .4 }).box(90.3, -2.4, z, .3, 2.4, 11.4, { color: 0x9fe0f0, glow: 1.3 }).box(94, 2, z, 8, .4, 14, { color: DARK });
    for (const e of [-3.8, 0, 3.8]) S.box(90, -2.5, z + e, .3, 2.6, .3, { color: DARK });
    S.box(94, Y - .2, z, 4, 5.2, 6, { color: DARK, kind: 2 });
  }
  await K.rest();

  // ---------- the slag fall ----------

  // Slag runs out of a chute in the back wall and drops in a wide sheet into a walled pool between two furnaces.

  { const z = -60, W = 3.4, P = 80, drop = Array.from({ length: 8 }, (_, i) => p3(89.4 - 3 * (i / 7), 3.4 - 10.6 * (i / 7) ** 1.7, z));
    S.box(95, .6, z, 12, 5.6, 10, { color: 0x5c564e, kind: 2, gloss: .4 }).box(88.8, 4.6, z, .3, 1.2, 9.6, { color: HAZARD, kind: 7, glow: .35 });
    S.box(90, 2.9, z, 2.2, .5, 2 * W - .3, { color: MOLTEN, glow: 4.5 });
    for (let i = 1; i < drop.length; i++) S.beam(drop[i - 1], drop[i], 2 * W - .35 * i, .4, { color: i < 3 ? 0xff9030 : 0xff6a1c, kind: 11, glow: 3.4 - .15 * i });
    for (const e of [-1, 1]) S.box(P, Y - .2, z + e * 6, 16, 2.6, .8, { color: DARK, kind: 8 });
    S.box(P - 7.6, Y - .2, z, .8, 2, 11.2, { color: DARK, kind: 8 }).box(P - 8.1, Y + .2, z, .14, 1, 11, { color: HAZARD, kind: 7, glow: .3 });
    S.box(P, Y - .2, z, 14.4, 1.7, 11.2, { color: 0xff8030, kind: 11, glow: 4.2 });
    R.air([84, Y + 5, z], [0, 0, 10], [0, 9, 0], ORANGE, 3, .6); R.plume(84, Y + 1.5, z, 14, 16, 0xffa060, 1, .4); }
  await K.rest();

  // ---------- the crane's runway ----------

  // Two girders along the hall. The far one stands on posts between the furnaces, the near one hangs from the roof.

  for (const x of [32, 66]) {
    lengthwise(x, RUNWAY, -END + 1, END - 1, 1, 1.5, { color: 0x545a5c, kind: 2, gloss: .5 });
    lengthwise(x, RUNWAY + .95, -END + 1, END - 1, .35, .3, { color: STEEL, gloss: 1 });
  }
  for (const z of [-90, -35.5, -24.5, 30, 60, 90]) S.box(66, Y - .2, z, 1.3, RUNWAY - Y - .6, 1.5, { color: DARK, kind: 2, gloss: .5 }).box(65.2, Y + .2, z, .16, 3, 1.3, { color: HAZARD, kind: 7, glow: .3 });
  for (let z = -105; z <= 105; z += PITCH) for (const e of [-1, 1]) S.bar(p3(32, RUNWAY + .8, z), p3(32 + e * 2.4, ROOF + 3, z), .16, { color: DARK });

  // Lamps under the roof, with their shafts in the haze.

  for (let z = -88; z <= 88; z += 44) { S.bar(p3(30, 16.4, z), p3(30, ROOF + 3, z), .1, { color: DARK }).box(30, 16, z, 2.4, .4, 1.6, { color: 0xe4f2ff, glow: 3.4 }); R.plume(30, Y, z, 13, 25, 0xb8d8f0, 0, .09); R.air([30, 15.9, z], [3.2, 0, 0], [0, 3.2, 0], 0xb8d8f0, 3, .5); }
  await K.rest();

  // ---------- the mold line and the roller line ----------

  // The molds run toward positive z past the pour. The stripper at the far end knocks the ingots out, and they come back
  // on rollers.

  const M0 = -98, M1 = 98, MY = Y + 2.1, MS = 2.6, NM = 42, GAP = (M1 - M0) / NM, RY = Y + 1.3;
  for (const e of [-1, 1]) lengthwise(MX + e * 1.75, MY - .5, M0, M1, .3, .7, { color: OCHRE, kind: 2 });
  for (const e of [-1, 1]) lengthwise(RX + e * 1.6, RY - .15, M0, M1, .3, .6, { color: STEEL, kind: 2 });
  for (let z = -96; z <= 96; z += 8) for (const [x, y] of [[MX, MY], [RX, RY]]) S.box(x, Y - .2, z, 3, y - Y - .35, .5, { color: DARK });
  for (let z = -96; z < 97; z += 2.4) S.bar(p3(RX - 1.4, RY, z), p3(RX + 1.4, RY, z), .28, { color: STEEL, gloss: 1.2, seg: 6 });
  await K.rest();
  for (const e of [-1, 1]) {
    S.box(45, Y - .2, e * 103, 17, 7.4, 11, { color: OCHRE, kind: 2, gloss: .4 }).box(45, Y + 7.4, e * 103, 12, 2, 7, { color: DARK, kind: 2 }).box(45, Y + 5.6, e * 97.3, 16.6, .9, .3, { color: HAZARD, kind: 7, glow: .3 });
    for (const x of [RX, MX]) S.box(x, Y + .6, e * 97.35, 4.6, 4, .2, { color: 0x0a0604 });
    R.plume(45, Y + 7, e * 100, 12, 9, 0xb08060, 1, .1);
  }
  await R.movers(S => {
    for (const e of [-1, 1]) S.box(e * 1.2, -.35, 0, .35, 1, 3.5, { color: 0x5a4a40, gloss: .4 }).box(0, -.35, e * 1.65, 2.5, 1, .35, { color: 0x5a4a40, gloss: .4 });
    S.box(0, -.4, 0, 2.5, .3, 3.4, { color: SOOT });
  }, Array.from({ length: NM }, (_, i) => [[MX, MY, M0], [MX, MY, M1], { speed: MS, phase: i / NM, mode: 3 }]));

  // Haze over the hot part of the line, redder as it cools.

  for (const [z, c, k] of [[LAND, 0xffa040, .3], [14, 0xff9030, .4], [30, ORANGE, .45], [48, 0xff5818, .4], [68, EMBER, .35], [88, EMBER, .3]]) R.air([MX - 2, MY + 1.4, z], [0, 0, 12], [0, 4.5, 0], c, 3, k);
  await K.rest();

  // ---------- the slag track ----------

  // Round pots on low cars. The crust in each still glows.

  for (const e of [-1.2, 1.2]) lengthwise(CX + e, Y - .05, -END + .6, END - .6, .2, .25, { color: 0xb0a8a0, gloss: 1.2 });
  lengthwise(CX, Y - .2, -END + .6, END - .6, 4.6, .3, { color: SOOT });
  await R.movers(S => {
    S.box(0, .45, 0, 2.6, .5, 6.4, { color: DARK, kind: 2 }).box(0, .5, 3.15, 2.7, .6, .2, { color: HAZARD, kind: 7, glow: .3 }).box(0, .5, -3.15, 2.7, .6, .2, { color: HAZARD, kind: 7, glow: .3 });
    for (const z of [-2.2, 2.2]) for (const e of [-1, 1]) S.add(new THREE.CylinderGeometry(.42, .42, .2, 10).rotateZ(PI / 2), { color: STEEL, gloss: 1, at: [e * 1.2, .42, z] });
    for (const z of [-2.6, 2.6]) S.box(0, .9, z, 1, 1.9, .4, { color: OCHRE, kind: 2 });
    lathe([[.4, .95], [1.4, 1.3], [2, 2.4], [2.25, 3.6], [2.4, 3.6], [2.4, 3.9], [2.05, 3.9], [2, 3.4]], 16, { color: 0x4a3a30, kind: 2, gloss: .5 }, S);
    S.add(new THREE.TorusGeometry(2.12, .1, 4, 18).rotateX(PI / 2), { color: EMBER, glow: 1.4, at: [0, 2.6, 0] }).add(new THREE.CircleGeometry(2.05, 16).rotateX(-PI / 2), { color: 0xff7828, kind: 11, glow: 3.6, at: [0, 3.5, 0] });
  }, Array.from({ length: 6 }, (_, i) => [[CX, Y + .1, -END + 1], [CX, Y + .1, END - 1], { speed: 4, phase: i / 6, mode: 3 }]));

  // Stacks of cold ingots on the floor beside the track, between the lines.

  for (const [x, z, n] of [[32, -66, 3], [32, -28, 2], [32, 20, 3], [32, 62, 2], [72, 0, 3], [72, 30, 2]]) for (let k = 0; k < n; k++) for (let j = 0; j < 3; j++) S.box(x + (k % 2 ? 0 : (j - 1) * 1.7), Y - .2 + k * .8, z + (k % 2 ? (j - 1) * 1.7 : 0), k % 2 ? 4.8 : 1.4, .76, k % 2 ? 1.4 : 4.8, { color: 0x8c8478, gloss: 1.1 });
  await K.rest();

  // ---------- the window ----------

  // A sill along the bore's cut, a beam along its upper edge, and ribs between them that carry the bore's rings across.

  const n = Math.round(2 * HALF / 16), step = 2 * HALF / n;
  for (let i = 0; i < n; i++) {
    const z = -HALF + i * step, l = (x, y, w, h, o) => S.beam(p3(x, y, z), p3(x, y, z + step), w, h, o);
    l(6.6, LO - .25, 1.6, .5, { color: STEEL, kind: 2, gloss: .6 }); l(7, LO + .06, .2, .12, { color: ORANGE, glow: .3 });
    l(EDGE + .1, HI + .15, .5, .4, { color: 0x5c564e, kind: 2, gloss: .4 }); l(EDGE + .3, HI - .1, .14, .1, { color: WARM, glow: .75 });
    if (i) S.add(new THREE.TorusGeometry(BORE + .15, .12, 4, 10, T1 - T0).rotateZ(T0), { color: DARK, gloss: .7, at: [0, 0, z] });
    R.air([6.75, (LO + 3.2) / 2, z + step / 2], [0, 0, step / 2], [0, (3.2 - LO) / 2, 0], 0xe8c8a0, 2, .016);
  }

  // A jamb at each end closes the gap between the bore and the cavern. It stands proud of the bore's faceted wall.

  const LIP = BORE - .12, arc = Array.from({ length: 13 }, (_, i) => { const t = T1 + (T0 - T1) * i / 12; return [LIP * cos(t), LIP * sin(t)]; });
  const jamb = new THREE.Shape([...arc, [BORE * cos(T0), LO - .5], [9.6, LO - .5], [9.6, ROOF + 2], [EDGE + (ROOF + 2 - HI) / 8, ROOF + 2], [EDGE, HI + .15]].map(q => new THREE.Vector2(...q)));
  for (const z of [-HALF, HALF]) {
    S.add(new THREE.ExtrudeGeometry(jamb, { depth: .8, bevelEnabled: false }), { color: 0x5c564e, kind: 2, gloss: .5, at: [0, 0, z - .4] });
    S.add(new THREE.TorusGeometry(BORE - .17, .12, 4, 12, T1 - T0).rotateZ(T0), { color: HUE.hazard, kind: 7, at: [0, 0, z - z / HALF * .45] });
  }
  await K.rest();

  // ---------- the crane, the ladle and the pour ----------

  // These parts take their places from pose() in each frame. A mover in mode 2 at speed 0 stands at iA, tipped by iA.w turns
  // round its x axis, iD.z its scale and iC its color.

  const still = [[0, 0, 0], [0, 0, 0], { mode: 2, phase: 0 }];
  const posed = async (fill, n = 1) => {
    const g = (await R.movers(fill, Array(n).fill(still))).geometry.attributes;
    return { set(i, x, y, z, turn = 0, size = 1) { g.iA.setXYZW(i, x, y, z, turn / TAU); g.iD.setZ(i, size); }, tint(i, r, gr, b) { g.iC.setXYZ(i, r, gr, b); }, send(colors) { g.iA.needsUpdate = g.iD.needsUpdate = true; if (colors) g.iC.needsUpdate = true; } };
  };

  // The ladle turns on its trunnions, HIGH over the hall's zero level. Its spout points down the mold line.

  const HIGH = 5, SPOUT = p3(0, 3.5, 4.6);
  const crane = await posed(S => {
    for (const e of [-1, 1]) S.box(49, RUNWAY + 1.3, e * 2.1, 36, 2.4, 1, { color: 0xd89a24, kind: 2, gloss: .5 }).box(49, RUNWAY + 1.5, e * 2.68, 35, .7, .1, { color: HAZARD, kind: 7, glow: .3 });
    for (const x of [32, 66]) S.box(x, RUNWAY + 1.2, 0, 1.8, 1.7, 7.6, { color: DARK, kind: 2 });
    S.box(MX, RUNWAY + 3.8, 0, 6, 2, 5.6, { color: DARK, kind: 2, gloss: .5 }).box(MX - 3.1, RUNWAY + 4.3, 0, .1, .8, 4, { color: AMBER, glow: 2 });
    for (const x of [40, 58]) S.box(x, RUNWAY + .95, 0, 2.6, .3, 2, { color: 0xfff0d8, glow: 4 });
    S.box(37, RUNWAY - 2.6, 4, 3.4, 3.4, 3.4, { color: OCHRE, kind: 2 }).box(35.2, RUNWAY - 1.5, 4, .14, 1.6, 2.8, { color: 0x9fe0f0, glow: 1.5 });
    for (const e of [-1, 1]) for (const z of [-.5, .5]) S.bar(p3(MX + e * 2.4, RUNWAY + 3.8, z), p3(MX + e * 3.9, HIGH + 5.8, z), .1, { color: STEEL, gloss: .8, seg: 5 });
    S.box(MX, HIGH + 5, 0, 9.4, 1, 1.5, { color: 0xd89a24, kind: 2, gloss: .5 });
    for (const e of [-1, 1]) S.box(MX + e * 4.3, HIGH - .6, 0, .5, 5.8, 1.1, { color: DARK, gloss: .7 });
  });
  const ladle = await posed(S => {
    lathe([[.1, -4.3], [2.6, -4.2], [3.1, -3.4], [3.6, 3.5], [3.25, 3.5]], 24, { color: 0x4c3c32, kind: 2, gloss: .6 }, S);
    for (const [y, r] of [[-2.4, 3.25], [0, 3.42], [2.9, 3.66]]) S.add(new THREE.TorusGeometry(r, .2, 5, 26).rotateX(PI / 2), { color: 0x7a5a3c, gloss: .7, at: [0, y, 0] });
    S.add(new THREE.TorusGeometry(3.42, .16, 5, 26).rotateX(PI / 2), { color: ORANGE, glow: 3.4, at: [0, 3.55, 0] });
    lathe([[3.25, 3.5], [3.1, 2], [2.9, -3.4], [.1, -3.6]], 24, { color: 0xff5a18, kind: 11, glow: .8 }, S);
    S.bar(p3(-4.3, 0, 0), p3(4.3, 0, 0), .55, { color: STEEL, gloss: 1, seg: 10, open: false });
    for (const e of [-1, 1]) S.beam(p3(e * .85, 3, 3), p3(e * .6, 3.7, 4.7), .3, 1, { color: 0x4c3c32 });
    S.beam(p3(0, 2.75, 2.8), p3(0, 3.35, 4.65), 1.3, .3, { color: MOLTEN, glow: 5 });
  });

  // The metal in the ladle stays level while the ladle tips, and sinks as it runs out.

  const metal = await posed(S => S.add(new THREE.CircleGeometry(2.85, 22).rotateX(-PI / 2), { color: 0xffb850, kind: 11, glow: 5.5 }));

  // The stream starts at its own zero and falls in an arc. Its foot ends inside a mold.

  const FALL = HIGH + 1.4 - MY, DRIFT = 1.9;
  const stream = await posed(S => {
    const arc = Array.from({ length: 11 }, (_, i) => p3(0, -FALL * (i / 10) ** 1.7, DRIFT * (i / 10)));
    S.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(arc), 14, .58, 8), { color: 0xffc870, glow: 5.5 });
  });
  const splash = await posed(S => S.add(ico(1, 1).scale(1.2, .45, 1.5), { color: 0xffc870, glow: 5.5 }));

  // Ingots in the molds, then on the rollers. heat() is the color of metal from 1, white hot, to 0, cold.

  const heat = h => [.006 + h ** 1.1, .004 + .52 * h ** 2.3, .003 + .2 * h ** 4.5];
  const cast = await posed(S => S.box(0, -.1, 0, 2.05, .62, 2.95, { color: 0xffffff, glow: 6, gloss: .5 }), NM * 2);

  // Sparks fly from the pour in slow lunar arcs.

  const NS = 90, LIFE = 3.2, seeds = Array.from({ length: NS }, () => { const b = rnd() * TAU, r = .8 + rnd() * 3.4; return [cos(b) * r, 1.4 + rnd() * 4.2, sin(b) * r, .5 + rnd() * .8]; });
  const sparks = await posed(S => S.add(ico(.13, 0), { color: 0xffd080, glow: 8 }), NS);
  await K.rest();

  // Sparks that drift out of the furnace mouths.

  const embers = [];
  for (const z of FURN) for (let i = 0; i < 9; i++) embers.push([[67, Y + 5 + rnd() * 3, z + (rnd() - .5) * 4], [57 + rnd() * 5, Y + 6 + rnd() * 12, z + (rnd() - .5) * 13], { speed: 2 + rnd() * 3, mode: 3, d: [0, 0, .5 + rnd() * .6, 0] }]);
  const lit = (await R.movers(S => S.add(ico(.12, 0), { color: 0xffb050, glow: 6 }), embers)).material.uniforms.uShine.value;
  const POUR = lit[1].clone(), MOUTHS = lit[0].clone();

  const pose = (t, T) => {
    const z0 = LAND - DRIFT - 5.2, z = z0 - 9 * (T > 12.6 ? ease(12.6, 14.8, T) : 1 - ease(0, 2.4, T));
    const tip = 1.12 * ease(2, 3.9, T) * (1 - ease(OFF - .5, 12.4, T)), flow = ease(ON, ON + .7, T) * (1 - ease(OFF - .5, OFF, T)), c = cos(tip), s = sin(tip);
    crane.set(0, 0, 0, z); crane.send();
    ladle.set(0, MX, HIGH, z, tip); ladle.send();
    const out = ease(ON + 2, 12.4, T) * (1 - ease(15, 16.6, T)), my = 3 - 3 * s - out * (5 - 3 * s), mz = (3 - 3 * c) * (1 - out);
    metal.set(0, MX, HIGH + my * c - mz * s, z + my * s + mz * c); metal.send();

    // The stream grows from the spout. At its end it sinks into the mold.

    const y = HIGH + SPOUT.y * c - SPOUT.z * s, f = z + SPOUT.y * s + SPOUT.z * c, sunk = T > OFF - .5 ? FALL * ease(OFF - .5, OFF + .1, T) : 0;
    stream.set(0, MX, y - sunk, f, 0, T > ON && T < OFF + .1 ? max(.001, ease(ON, ON + .7, T)) * (y - MY + .1) / FALL : 0); stream.send();
    splash.set(0, MX, MY + .35, LAND, 0, flow * (.85 + .15 * sin(t * 23) * sin(t * 7.1))); splash.send();
    const k = .22 + flow * (.9 + .1 * sin(t * 17) * sin(t * 5.3));
    lit[1].set(POUR.x * k, POUR.y * k, POUR.z * k, POUR.w);
    const m = .93 + .07 * sin(t * 6.1) * sin(t * 2.3);
    lit[0].set(MOUTHS.x * m, MOUTHS.y * m, MOUTHS.z * m, MOUTHS.w);

    // A mold fills as it passes the pour.

    for (let i = 0; i < NM; i++) {
      const u = (t * MS / (M1 - M0) + i / NM) % 1, zm = M0 + u * (M1 - M0), on = ease(LAND - 1, LAND + 1.5, zm) * ease(1, .985, u);
      cast.set(i, MX, MY + .1, zm, 0, zm > LAND - 1 ? min(1, .5 + .5 * on) * (u < .985 ? 1 : 0) : 0);
      cast.tint(i, ...heat(.36 + .64 * exp(-max(0, zm - LAND) / 38)));
      const zr = M1 - u * (M1 - M0);
      cast.set(NM + i, RX, RY + .42, zr, 0, u > .01 && u < .99 ? 1 : 0);
      cast.tint(NM + i, ...heat(.62 * exp(-u * 3.4)));
    }
    cast.send(true);
    for (let i = 0; i < NS; i++) {
      const [vx, vy, vz, size] = seeds[i], age = (t + i * LIFE / NS) % LIFE, born = T - age, y = MY + .7 + vy * age - .81 * age * age;
      sparks.set(i, MX + vx * age, max(Y, y), LAND + vz * age, 0, born > ON + .7 && born < OFF - .3 && y > Y ? size * (1 - (age / LIFE) ** 3) : 0);
    }
    sparks.send();
  };

  // While the rider is far down the tunnel, the crane waits with its load, so each pass sees the pour from its start.

  let start = null;
  return R.done((t, dt, cam) => {
    const c = cam?.position ?? cam;
    if (start === null || c && hypot(c.x - a.x, c.z - a.z) > NEAR) start = t - WAIT;
    pose(t, (t - start) % ROUND);
  });
}
