// The freight level under Starport Kaguya's private docks, a tall hall beside the window. A cargo lift carries containers up
// a square shaft toward the pads, two cranes work the stacks, and tugs without drivers run through a customs scanner. In
// one corner a container stands open under a neon sign. The hall, its machines, its bay numbers and its signs are INVENTED.
// The private docks behind the polished gateway, dim and flickering, are canon (Worlds of Android p. 157, Shadow of the
// Beanstalk pp. 215-216).
//
// It stands in the frame of stage() (service.js): x out from the track, y up, z along it. The window opens the bore's wall
// from LO to HI. The floor lies at Y, and the deck in front of the numbered bays at DECK.

import * as THREE from 'three';
import { room } from './service.js';
import { ico } from '../solid.js';

const V = THREE.Vector3, { sin, cos, asin, PI, min, max, abs, ceil, sign } = Math;
const LO = -2.25, HI = 5.8, HALF = 80, END = 108, ROOF = 26, BACK = 112, Y = -8, DECK = 1, BORE = 6.4;
export const OPEN = { len: 2 * HALF, sides: 'right', lo: LO, hi: HI };

const STEEL = 0x7f8a90, DARK = 0x2c3236, RAIL = 0xe0a020, AMBER = 0xffa030, WARM = 0xffd09a, COLD = 0xd4e8ff, PINK = 0xff3a9a, TEAL = 0x30e8d0, RED = 0xff1c10, GREEN = 0x40ff80;

// Container paint: Melange ochre, Weyland blue-gray, NBN yellow, rust and bare gray.

const OCHRE = 0xc8802c, SLATE = 0x4a6c90, YELLOW = 0xe8b81c, RUST = 0x8e4024, GRAY = 0x8a8f90, PAINT = [OCHRE, SLATE, RUST, OCHRE, YELLOW, SLATE, GRAY, RUST];

const T0 = asin(LO / BORE), T1 = asin(HI / BORE), EDGE = BORE * cos(T1);

// The lift's shaft, the lanes, the customs arch and the open container.

const L0 = 57, L1 = 83, LX = 70, LW = 13, LANE = 25, HOLD = 32, GATE = -40, SHADY = 43;

export const prep = (K, a) => room(K, a, {
  slope: 1, amb: [[.06, .07, .085], [.05, .045, .042]], haze: [.008, .01, .014], thick: .0046,
  lights: [
    { at: [LX, ROOF + 1, 0], c: [4.6, 5.4, 6.4], r: 21 }, { at: [LX - 6, Y + 5, 0], c: [2, 2.3, 2.7], r: 13 },
    { at: [46, 13, -30], c: [3, 1.9, .95], r: 15, every: 60 }, { at: [103, 7, 0], c: [1.9, 1.2, .62], r: 9, every: 42 },
    { at: [28, Y + 5, GATE], c: [.5, 1.9, 1.5], r: 8 }, { at: [33, Y + 4, SHADY], c: [3.4, .5, 1.9], r: 7 },
    { at: [28, Y + 6, END], c: [2.6, 1.4, .5], r: 11, every: 2 * END }, { at: [22, 8, 0], c: [.75, .6, .45], r: 12, every: 40 },
  ],
});

export default async function build(K, a, R = prep(K, a)) {
  R.open(K);
  const { S } = R, { rnd, HUE } = K, p3 = (x, y, z) => new V(x, y, z), boxes = [], tugs = [];

  // Long parts go in pieces of 13 m, which follow the track's bend without stage() having to slice them.

  const cut = (a, b, f, step = 13) => { const n = ceil(abs(b - a) / step - 1e-6); for (let i = 0; i < n; i++) f(a + (b - a) * i / n, a + (b - a) * (i + 1) / n); };
  const long = (x, y, z0, z1, w, h, o) => cut(z0, z1, (s, e) => S.box(x, y, (s + e) / 2, w, h, abs(e - s), o));
  const halo = (x, y, z, r, c, k) => R.air([x, y, z], [0, 0, r], [0, r, 0], c, 3, k);

  // ---------- the hall ----------

  const wall = { color: 0x5c6266, kind: 8 }, plate = { color: 0x4a545a, kind: 2, gloss: .4 };
  long((7 + BACK) / 2, Y - 1, -END, END, BACK - 7, 1, { color: 0x4c5052, kind: 8, gloss: .7 });

  // The soffit climbs steeply from the window's upper edge, so no view through the window passes over it.

  { const g = new THREE.PlaneGeometry(1, 1, 18, 1), v = g.attributes.position;
    for (let i = 0; i < v.count; i++) { const h = v.getY(i) + .5; v.setXYZ(i, EDGE + h * 2.7, HI + .15 + h * (ROOF + .5 - HI), v.getX(i) * 2 * END); }
    const n = g.toNonIndexed(); n.computeVertexNormals(); S.add(n, plate); }
  long(7.1, Y - .5, -END, END, 1, LO - .3 - Y + .5, wall);
  for (const e of [-1, 1]) long(7.1, LO - .3, e * HALF, e * END, 1, ROOF + 1.3 - LO, wall);

  // The roof, open over the lift's shaft, with girders and an air duct.

  const roof = { color: 0x363d41, kind: 2, gloss: .3 };
  for (const e of [-1, 1]) long((5 + BACK) / 2, ROOF, e * (LW + .5), e * END, BACK - 5, 1, roof);
  long((4.5 + L0) / 2, ROOF, -LW - .5, LW + .5, L0 - 5.5, 1, roof); long((L1 + .5 + BACK) / 2, ROOF, -LW - .5, LW + .5, BACK - L1 - .5, 1, roof);
  for (let z = 20; z < END; z += 17) for (const e of [-1, 1]) S.box((6 + BACK) / 2, ROOF - 1.7, e * z, BACK - 6, 1.9, .9, { color: 0x4c5458, kind: 2 });
  cut(-END, END, (s, e) => S.bar(p3(26, ROOF - 4, s), p3(26, ROOF - 4, e), 1.2, { color: STEEL, kind: 2, gloss: .6, seg: 10 }));
  await K.rest();

  // The back wall: a deck on a dark undercroft, numbered airlock bays, and offices with lit windows over them.

  long(BACK + .5, Y, -END, END, 1, ROOF - Y + .5, { color: 0x565c60, kind: 8 });
  long(104, DECK - 1, -END, END, 16, 1, { color: 0x5a5e60, kind: 8, gloss: .4 });
  long(95.9, DECK - .85, -END, END, .3, .7, { color: RAIL, kind: 7, glow: .25 });
  long(99, Y - .3, -END, END, 1, DECK - Y - .6, { color: 0x2a2e30, kind: 2 });
  await K.rest();
  long(108, 16.4, -END, END, 8, 6.2, { color: 0x50585c, kind: 1, win: 1.1, gloss: .3 });
  long(107.8, 15.8, -END, END, 8.8, .5, { color: DARK, kind: 2 }); long(107.8, 22.7, -END, END, 8.8, .5, { color: DARK, kind: 2 });
  await K.rest();
  for (let i = -4; i <= 4; i++) {
    const z = i * 23, open = i === -3 || i === 2, shut = { color: [0x7a5a34, 0x465c70, 0x6c7276][(i + 6) % 3], kind: 2, gloss: .5 };
    S.box(BACK - .5, DECK - .2, z, 1.4, 11.2, 14, { color: 0x3a4246, kind: 2, gloss: .5 });
    if (open) S.box(BACK - 1.3, DECK - .1, z, .3, 8.4, 10.4, { color: 0xffb870, glow: .5, kind: 2 }).box(BACK - 1.7, DECK + 6.3, z, .4, 2.2, 10.4, shut);
    else for (const e of [-1, 1]) S.box(BACK - 1.5, DECK - .1, z + e * 2.62, .5, 8.4, 5.1, shut);
    for (const e of [-1, 1]) S.box(BACK - 1.6, DECK - .1, z + e * 5.9, 1, 9, 1, { color: RAIL, kind: 7, glow: .3 });
    S.box(BACK - 1.6, DECK + 8.5, z, 1.1, .9, 12.8, { color: RAIL, kind: 7, glow: .3 }).box(BACK - 2.4, DECK + 9.8, z + 5.6, .5, .5, .9, { color: open ? GREEN : i % 3 ? AMBER : RED, glow: 4, kind: i === 1 || i === -4 ? 6 : 0, gloss: .3 + i * .1 });
    S.letters(String(24 + i), { at: R.on(BACK - 1.5, DECK + 11.6, z), yaw: PI / 2, size: 3.6, align: 'center', color: 0xffe2b0, mode: 'lit', glow: 1.8 });
    halo(BACK - 3, DECK + 10, z + 5.6, 1.8, open ? GREEN : i % 3 ? AMBER : RED, .6);
    if (i < 4) S.box(BACK - 1, DECK - .2, z + 11.5, 2.4, 16, 1.8, { color: 0x666c70, kind: 8 }).box(98.4, Y + 5.6, z + 11.5, .2, .5, 5, { color: AMBER, glow: 1.6, kind: i % 2 ? 6 : 0, gloss: .6 });
    await K.rest();
  }

  // The end walls, each with an open blast door where the tugs' lane leaves, lit inside.

  for (const e of [-1, 1]) {
    const zz = d => e * (END - d), W0 = 19, W1 = 38, H = 9, D0 = 96.5, D1 = 105.5, DH = 8;
    S.box((7 + W0) / 2, Y, zz(-.5), W0 - 7, ROOF - Y + .5, 1, wall).box((W1 + D0) / 2, Y, zz(-.5), D0 - W1, ROOF - Y + .5, 1, wall).box((D1 + BACK + 1) / 2, Y, zz(-.5), BACK + 1 - D1, ROOF - Y + .5, 1, wall).box((D0 + D1) / 2, DH, zz(-.5), D1 - D0, ROOF - DH + .5, 1, wall).box((W0 + W1) / 2, Y + H, zz(-.5), W1 - W0, ROOF - Y - H + .5, 1, wall);
    for (const x of [W0 - .5, W1 + .5]) S.box(x, Y, zz(-12), 1, H, 26, plate);
    S.box((W0 + W1) / 2, Y + H, zz(-13.5), W1 - W0 + 2, 1, 24, plate).box((W0 + W1) / 2, Y, zz(-25), W1 - W0, H, .5, { color: 0x201408 }).box((W0 + W1) / 2, Y - .9, zz(-13), W1 - W0 + 2, 1, 26, { color: 0x4c5052, kind: 8 });
    for (const d of [4, 11, 18]) S.box((W0 + W1) / 2, Y + H - .5, zz(-d), 12, .3, .6, { color: AMBER, glow: 3 });
    for (const x of [W0 - .8, W1 + .8]) S.box(x, Y - .1, zz(.4), 1.6, H + 1, .9, { color: RAIL, kind: 7, glow: .3 });
    S.box((W0 + W1) / 2, Y + H + .1, zz(.45), W1 - W0, 1.4, 1, { color: RAIL, kind: 7, glow: .3 }).box((W0 + W1) / 2, Y + H + 1.6, zz(.9), 21, 4, 1.6, { color: 0x6a7278, kind: 2, gloss: .5 });
    S.letters(e < 0 ? 'LOCK 7' : 'LOCK 8', { at: R.on((W0 + W1) / 2, Y + H + 3.6, zz(1.9)), yaw: e < 0 ? 0 : PI, size: 2.4, align: 'center', color: 0xffe2b0, mode: 'lit', glow: 1.7 });
    R.air([28, Y + 5, zz(1)], [11, 0, 0], [0, 7, 0], AMBER, 3, .5);
    await K.rest();

    // The deck's own lock, a dark tunnel that the deck tugs run into.

    for (const x of [D0 - .5, D1 + .5]) S.box(x, DECK - 1, zz(-13.5), 1, DH - DECK + 1, 24, plate).box(x, DECK - .1, zz(.4), 1.2, DH - DECK + .9, .9, { color: RAIL, kind: 7, glow: .3 });
    S.box((D0 + D1) / 2, DH, zz(-13.5), D1 - D0 + 2, 1, 24, plate).box((D0 + D1) / 2, DECK - 1, zz(-13), D1 - D0, 1, 26, { color: 0x4c5052, kind: 8 }).box((D0 + D1) / 2, DECK, zz(-25), D1 - D0, DH - DECK, .5, { color: 0x201408 });
    S.box((D0 + D1) / 2, DH - .1, zz(.45), D1 - D0, 1, 1, { color: RAIL, kind: 7, glow: .3 }).box((D0 + D1) / 2, DH - .4, zz(-6), 6, .3, .6, { color: AMBER, glow: 3 });

    // A lit gallery across the wall, on piers, with lamps under it and pipes along the wall below.

    cut(12, 103.6, (x0, x1) => S.box((x0 + x1) / 2, 16.4, zz(2), x1 - x0, 6.2, 4, { color: 0x50585c, kind: 1, win: 1.1, gloss: .3 }));
    S.box(57.8, 15.8, zz(2.4), 91.6, .5, 4.8, { color: DARK, kind: 2 }).box(57.8, 22.7, zz(2.4), 91.6, .5, 4.8, { color: DARK, kind: 2 }).box(57.8, 14.9, zz(4.5), 91.6, .9, .5, { color: RAIL, kind: 7, glow: .25 });
    for (const x of [14, 42, 56, 74, 92]) S.box(x, Y - .1, zz(.7), 1.8, 15.9 - Y, 1.6, { color: 0x666c70, kind: 8 });
    await K.rest();
    for (const x of [28, 49, 65, 83]) { S.box(x, 15.4, zz(2.6), 7, .3, .7, { color: WARM, glow: 3.6 }); R.air([x, 13.4, zz(1.8)], [7, 0, 0], [0, 4, 0], WARM, 3, .4); }
    for (const [y, q, c] of [[12.8, .5, STEEL], [11.4, .34, OCHRE], [10.5, .26, SLATE]]) S.bar(p3(40, y, zz(2.1)), p3(95, y, zz(2.1)), q, { color: c, kind: 2, gloss: .6, seg: 8 });
    S.letters(e < 0 ? 'YARD 7' : 'YARD 8', { at: R.on(65, 7.4, zz(.12)), yaw: e < 0 ? 0 : PI, size: 3.6, align: 'center', color: 0xe8b060, glow: .3 });
    await K.rest();
  }

  // Lamps hung over the yard, where the stage's lamps shine from. The pairs at z 60 and -60 fail.

  for (const z of [-90, -60, -30, 30, 60, 90]) for (const x of [22, 48]) {
    const bad = abs(z) === 60;
    S.bar(p3(x, 21.4, z), p3(x, ROOF + .5, z), .07, { color: DARK }).box(x, 20.9, z, 2, .5, 4.4, { color: DARK }).box(x, 20.65, z, 1.5, .2, 4, { color: bad ? AMBER : WARM, glow: bad ? 2.6 : 4, kind: bad ? 6 : 0, gloss: abs(sin(z + x)) });
    if (!bad) { halo(x, 20.6, z, 3.6, WARM, .6); R.plume(x, 8, z, 13, 12.4, WARM, 0, .07); }
  }
  await K.rest();

  // ---------- the lift ----------

  // The shaft over the roof, with a ladder of cold lamps up its back wall, and light that falls through it.

  { const h = 34, in_ = { color: 0x8a969c, kind: 2, gloss: .5 };
    S.box(L0 - .5, ROOF - 1.6, 0, 1, h, 2 * LW + 2, in_).box(L1 + .5, ROOF - 1.6, 0, 1, h, 2 * LW + 2, in_);
    for (const e of [-1, 1]) S.box(LX, ROOF - 1.6, e * (LW + .5), L1 - L0, h, 1, in_);
    for (let k = 0; k < 6; k++) S.box(L1 - .2, ROOF + 1 + k * 5, 0, .3, .5, 18, { color: COLD, glow: 4 });
    S.box(LX, ROOF + h - 2, 0, L1 - L0, .5, 2 * LW, { color: COLD, glow: 1.6 });
    R.plume(LX, Y + .5, 0, 27, ROOF - Y, COLD, 0, .5); R.plume(LX, Y + .5, 0, 15, ROOF - Y, COLD, 0, .36);
    R.air([LX, ROOF - 2, 0], [0, 0, 17], [0, 8, 0], COLD, 3, .5); }

  // A striped collar round the opening, with the lift's number.

  for (const e of [-1, 1]) S.box(LX, ROOF - 4.2, e * (LW + .9), L1 - L0 + 3.4, 2.5, 1.6, { color: RAIL, kind: 7, glow: .22 });
  S.box(L0 - .9, ROOF - 4.2, 0, 1.6, 2.5, 2 * LW, { color: RAIL, kind: 7, glow: .22 }).box(L1 + .9, ROOF - 4.2, 0, 1.6, 2.5, 2 * LW, { color: DARK, kind: 2 });
  S.box(L0 - 1, ROOF - 9.4, 0, .7, 4.8, 17, { color: 0x14181a, gloss: .4 });
  S.letters('PADS 9-14', { at: R.on(L0 - 1.5, ROOF - 7, 0), yaw: PI / 2, size: 2.5, align: 'center', color: 0xe4f2ff, mode: 'lit', glow: 2 });

  // Four corner masts with a toothed rack, braces at the back and sides, and the curb round the pit.

  for (const x of [L0 + 1, L1 - 1]) for (const e of [-1, 1]) {
    const z = e * (LW - 1);
    S.box(x, Y - .3, z, 1.5, ROOF - Y + 20, 1.5, { color: 0x5e6a72, kind: 2, gloss: .6 }).box(x, Y - .2, z, 2.6, 2.6, 2.6, { color: RAIL, kind: 7, glow: .2 });
    for (let y = Y + 5; y < ROOF - 4; y += 6) S.box(x - .82, y, z, .2, .5, .7, { color: x < LX ? COLD : AMBER, glow: 3 });
  }
  for (let y = Y; y < ROOF - 8; y += 10) {
    S.bar(p3(L1 - .6, y, 1 - LW), p3(L1 - .6, y + 10, LW - 1), .24, { color: DARK }).bar(p3(L1 - .4, y + 10, 1 - LW), p3(L1 - .4, y, LW - 1), .24, { color: DARK });
    for (const e of [-1, 1]) S.bar(p3(L0 + 1, y + 10, e * (LW - 1)), p3(L1 - 1, y + 10, e * (LW - 1)), .26, { color: DARK });
  }
  for (const e of [-1, 1]) S.box(LX, Y - .2, e * (LW + .8), L1 - L0 + 3, .7, 1, { color: RAIL, kind: 7, glow: .2 });
  S.box(LX, Y - .3, 0, 21, .5, 21, { color: 0x1a1e20, kind: 5 });
  await K.rest();

  // ---------- the stacks ----------

  // Containers in two yards beside the lift, low at the front and high at the back. Bays are 14.6 m long.

  const CH = 3.3, put = (x, y, z, c, yaw = 0) => boxes.push([[x, y, z], [x, y, z], { mode: 1, phase: 0, color: c, d: [yaw, 0, 1, 0] }]);
  const NAMES = { [OCHRE]: ['MELANGE', 0x2a1c0c], [SLATE]: ['WEYLAND', 0xdce8f4], [YELLOW]: ['NBN', 0x1c1810], [RUST]: ['ESTELAR', 0xf0dcc0], [GRAY]: ['KAGUYA', 0x20282c] };
  for (const e of [-1, 1]) for (let b = 0; b < 5; b++) {
    const z = e * (27.5 + b * 14.6);
    for (let r = 0; r < 4; r++) {
      if (e > 0 && b === 1 && r < 3) continue;
      const n = max(1, min(3, Math.round(1 + r * .6 + (rnd() - .5) * 2.2)));
      for (let k = 0; k < n; k++) {
        const c = PAINT[Math.floor(rnd() * PAINT.length)], x = 42.5 + r * 4.1;
        put(x + (rnd() - .5) * .3, Y + .1 + k * (CH + .1), z + (rnd() - .5) * .7, c);
        if (r === 0 || k === n - 1 && r < 3 && k > 1) S.letters(NAMES[c][0], { at: R.on(x - 1.95, Y + 1.7 + k * (CH + .1), z), yaw: PI / 2, size: 1.5, align: 'center', color: NAMES[c][1], glow: 0 });
      }
    }
    await K.rest();
  }
  for (const e of [-1, 1]) for (let b = 0; b < 5; b++) for (let k = 0, n = 1 + Math.floor(rnd() * 2.6); k < n; k++) put(90, Y + .1 + k * (CH + .1), e * (27.5 + b * 14.6), PAINT[Math.floor(rnd() * PAINT.length)]);

  // Painted lanes, and the rails of the cranes on their columns.

  for (const x of [LANE - 3.4, LANE + 3.5, HOLD + 3.5]) long(x, Y - .08, -END, END, .35, .2, { color: RAIL, gloss: .3, glow: .12 });
  for (const e of [-1, 1]) {
    for (const x of [38.6, 60]) {
      long(x, 14, e * 17, e * 101, 1, 1.5, { color: 0x5e6a72, kind: 2, gloss: .5 });
      for (let z = 19.4; z < 104; z += 20.2) S.box(x, Y - .2, e * z, .9, 14.2 - Y, .9, { color: 0x4c5860, kind: 2 }).box(x, Y - .1, e * z, 1.6, 2.2, 1.6, { color: RAIL, kind: 7, glow: .15 });
    }
    await K.rest();
  }

  // ---------- customs ----------

  // Two arches over the lanes. The near one shows green and lets tugs through. The far one holds a container under red.

  for (const [x, c] of [[LANE, GREEN], [HOLD, RED]]) {
    for (const s of [-1, 1]) for (const d of [-1, 1]) S.box(x + s * 3.05, Y - .1, GATE + d * 2.5, .7, 7.4, 1.1, { color: 0x98a6ac, kind: 2, gloss: .6 }).box(x + s * 3.05, Y - .2, GATE + d * 2.5, 1.1, 1.8, 1.5, { color: RAIL, kind: 7, glow: .2 });
    S.box(x, Y + 7.3, GATE, 6.8, 1.6, 6.4, { color: 0x98a6ac, kind: 2, gloss: .6 });
    for (const s of [-1, 1]) {
      S.box(x, Y + 7.6, GATE + s * 3.3, 5.6, .9, .3, { color: c, glow: 4.5 }).box(x, Y + 6.9, GATE + s * 2.6, 5, .25, .3, { color: TEAL, glow: 3 });
      R.air([x, Y + 8, GATE + s * 4], [5.5, 0, 0], [0, 3.4, 0], c, 3, .5);
      R.air([x, Y + 3.6, GATE + s * 2], [2.7, 0, 0], [0, 3.6, 0], TEAL, 2, .3);
    }
  }
  for (const [s, c] of [[-1, GREEN], [1, RED]]) { S.add(new THREE.CylinderGeometry(.95, .95, .3, 18).rotateZ(PI / 2), { color: c, glow: 3, at: [27.8, Y + 10.5, GATE + s * 7.1] }); halo(27.4, Y + 10.5, GATE + s * 7.1, 3.2, c, .7); }
  S.box(28.5, Y + 9.1, GATE, 1, 2.8, 17, { color: 0x14181a, gloss: .4 }).box(28.5, Y + 8.6, GATE, 1.6, .6, 6, { color: DARK });
  S.letters('CUSTOMS', { at: R.on(27.9, Y + 10.6, GATE), yaw: PI / 2, size: 1.9, align: 'center', color: 0xbfe8ff, mode: 'lit', glow: 1.5 });
  await K.rest();

  // ---------- the open container ----------

  // It faces the window with one door ajar, lit inside, under a sign whose tubes fail.

  { const x0 = 37, x1 = 50, w = 5, h = 4.6, z = SHADY, y = Y + .1, m = { color: 0x5a3a34, kind: 2, gloss: .3 };
    S.box((x0 + x1) / 2, y, z, x1 - x0, .25, w, m).box((x0 + x1) / 2, y + h - .2, z, x1 - x0, .25, w, m).box(x1 - .1, y + .2, z, .2, h - .4, w - .1, m);
    for (const s of [-1, 1]) S.box((x0 + x1) / 2, y + .2, z + s * (w / 2 - .1), x1 - x0, h - .4, .2, m);
    S.beam(p3(x0 - .05, y + h / 2, z + w / 2), p3(x0 - 2, y + h / 2, z + w / 2 + 1.3), .16, h - .2, m);
    S.beam(p3(x0 - .05, y + h / 2, z - w / 2), p3(x0 - .5, y + h / 2, z - .5), .16, h - .2, m);
    S.box(x0 + 5, y + h - .55, z, 7, .2, .35, { color: PINK, glow: 5, kind: 6, gloss: .21 }).box(x1 - .4, y + .6, z, .2, 3, 4.2, { color: PINK, glow: .8 });
    for (const [dx, dz, s, c] of [[2, 1.3, 1.5, TEAL], [4.6, .9, 2, AMBER], [4.4, -1.2, 1.4, TEAL], [-2.6, -2, 1.4, AMBER], [-4, 2.6, 1.1, TEAL]]) S.box(x0 + dx, y + .2, z + dz, s, s * .8, s, { yaw: dz, color: 0x4a4e44, kind: 2 }).box(x0 + dx - s * .56, y + .2 + s * .4, z + dz, .1, .16, s * .5, { color: c, glow: 3 });
    const sy = y + h + .9, tube = o => ({ color: PINK, glow: 4.5, kind: 6, gloss: .37, ...o });
    S.box(x0 + .8, sy - .5, z, .3, 4.2, 15, { color: 0x120c12 });
    for (const [h, g] of [[-.2, .37], [3.2, .8]]) S.box(x0 + .5, sy + h, z, .16, .2, 14.2, tube({ gloss: g }));
    for (const s of [-1, 1]) S.box(x0 + .5, sy, z + s * 7, .16, 3.2, .2, tube({ gloss: .8 }));
    S.letters('DUTY FREE', { at: R.on(x0 + .4, sy + 1.6, z), yaw: PI / 2, size: 2, align: 'center', color: 0x60ffe8, mode: 'lit', glow: 1.6 });
    halo(x0 - .4, sy + 1.6, z, 9, PINK, .42); halo(x0 - .6, y + 2.2, z, 4.5, PINK, .5); }
  await K.rest();

  // A yellow NBN screen over the bays, the hall's name, and the pallets on the floor.

  S.box(103.4, 14.6, -46, .8, 8.4, 26, { color: 0x14181a }).box(102.9, 15.1, -46, .2, 7.4, 25, { color: YELLOW, glow: 1.1 });
  S.letters('NBN', { at: R.on(102.6, 18.8, -46), yaw: PI / 2, size: 5, align: 'center', color: 0x141008, glow: 0 });
  R.air([102, 18.8, -46], [0, 0, 20], [0, 9, 0], YELLOW, 3, .3);
  S.box(103.4, 14.8, 46, .8, 7.6, 44, { color: 0x14181a, gloss: .4 });
  S.letters('KAGUYA FREIGHT', { at: R.on(102.8, 18.6, 46), yaw: PI / 2, size: 3.8, align: 'center', color: 0xffd8a0, mode: 'lit', glow: 1.9 });
  for (let i = 0; i < 26; i++) { const z = (rnd() - .5) * 190, s = 1 + rnd() * 1.3, x = i % 2 ? 15 + rnd() * 4 : 62 + rnd() * 22; if (i % 2 === 0 && abs(z) < 20) continue; S.box(x, Y - .1, z, s * 1.6, s, s * 1.4, { yaw: rnd(), color: [OCHRE, 0x5a6a70, RUST, GRAY][i % 4], kind: 2, gloss: .3 }); }
  await K.rest();

  // ---------- what moves ----------

  // Tugs run the near lane and the deck. A container rides behind each one, on the same path a little later.

  const run = (x, y, back, n, speed, load) => { const z = END + 21, s = back ? 1 : -1, L = 2 * z; for (let i = 0; i < n; i++) { const ph = (i + .3) / n, d = [back ? PI : 0, 0, 1, 0]; tugs.push([[x, y, s * z], [x, y, -s * z], { mode: 3, speed, phase: ph, d }]); if (load(i)) boxes.push([[x, y + 1.1, s * z], [x, y + 1.1, -s * z], { mode: 3, speed, phase: ph - 9.4 / L, color: PAINT[(i * 3 + 4) % PAINT.length], d }]); } };
  run(LANE, Y + .05, false, 5, 8, i => i !== 2);
  run(101, DECK + .05, true, 4, 6, i => i % 2 === 0);
  for (const [i, c] of [[0, GRAY], [1, OCHRE], [2, SLATE]]) { const z = GATE - i * 19.5, q = [HOLD, Y + .05, z + 9.4]; tugs.push([q, q, { mode: 1, phase: 0, d: [0, 0, 1, 0] }]); put(HOLD, Y + 1.15, z, c); }

  // Two tugs shuttle between the lanes and the lift.

  for (const [z, ph] of [[-16, .1], [16, .6]]) tugs.push([[44.5, Y + .05, z], [78, Y + .05, z], { mode: 1, speed: 5, phase: ph, d: [PI / 2, 0, 1, 0] }]);

  // The lift: a platform with three containers, and the counterweights that go the other way. At the top its load stands in
  // the shaft and the platform still shows under the sign.

  const LOW = Y + .7, TOP = ROOF - 9, UP = { mode: 1, speed: 2.7, phase: .2 }, ride = (x, dy, z, o) => [[x, LOW + dy, z], [x, TOP + dy, z], { ...UP, ...o }];
  boxes.push(ride(LX - 5, 1.5, 0, { color: YELLOW, d: [0, 0, 1.2, 0] }), ride(LX + 2, 1.5, -1, { color: SLATE, d: [0, 0, 1.2, 0] }), ride(LX - 5, 5.6, .6, { color: RUST, d: [0, 0, 1.2, 0] }));
  await R.movers(S => {
    S.box(0, 0, 0, 22, 1.4, 21, { color: 0x4a545a, kind: 2, gloss: .5 });
    for (const e of [-1, 1]) S.box(e * 11.1, .1, 0, .3, 1.2, 21.4, { color: RAIL, kind: 7, glow: .5 }).box(0, .1, e * 10.65, 22, 1.2, .3, { color: RAIL, kind: 7, glow: .5 });
    for (const x of [-7, 0, 7]) S.box(x, -.3, 0, 1, .35, 16, { color: COLD, glow: 3 });
    for (const x of [-10, 10]) for (const z of [-9.6, 9.6]) S.box(x, 1.4, z, .7, 1.6, .7, { color: DARK }).add(ico(.45, 1), { color: AMBER, glow: 6, at: [x, 3.3, z] }).bar(p3(x, 1.4, z), p3(x, 46, z), .09, { color: STEEL });
  }, [ride(LX, 0, 0)]);
  await R.movers(S => S.box(0, 0, 0, 1.4, 5, 4, { color: RAIL, kind: 7, glow: .2 }).bar(p3(0, 5, 0), p3(0, 45, 0), .1, { color: STEEL }), [-6, 6].map(z => [[L1 + 2.6, Y + 1 + TOP - LOW, z], [L1 + 2.6, Y + 1, z], UP]));

  // Two cranes run over the stacks, each with a trolley that crosses its bridge as it goes.

  const SPAN = [28, 92], cranes = [[-1, .15], [1, .6]].map(([e, phase]) => (x0, x1, y, o = {}) => { const L = Math.hypot(x1 - x0, SPAN[1] - SPAN[0]); return [[x0, y, e * SPAN[0]], [x1, y, e * SPAN[1]], { mode: 1, speed: L / 15, phase, ...o }]; });
  await R.movers(S => {
    for (const e of [-1, 1]) S.box(0, 0, e * 1.6, 23.4, 1.9, .8, { color: RAIL, kind: 2, gloss: .5, glow: .06 }).box(e * 10.7, -.5, 0, 1.6, 1.4, 6, { color: DARK, kind: 2 }).box(e * 7, -.25, 0, 2, .25, 1.6, { color: WARM, glow: 4 });
    for (const e of [-1, 1]) S.box(0, .3, e * 2.06, 18, .9, .12, { color: RAIL, kind: 7, glow: .35 });
    S.add(ico(.5, 1), { color: AMBER, glow: 6, at: [-10.7, 2, 0] });
  }, cranes.map(c => c(49.3, 49.3, 16.2)));
  await R.movers(S => {
    S.box(0, 11.7, 0, 4, 1.6, 4.4, { color: 0x6c7276, kind: 2, gloss: .5 }).box(0, 0, 0, 2.8, .5, 12.6, { color: RAIL, kind: 2 }).box(-1.45, .05, 0, .1, .35, 12, { color: AMBER, glow: 2.4 });
    for (const x of [-1, 1]) for (const z of [-1.8, 1.8]) S.bar(p3(x, .4, z * 2.4), p3(x, 11.8, z), .06, { color: STEEL });
  }, cranes.map(c => c(43, 55, 6.6)));
  boxes.push(cranes[0](43, 55, 6.55 - CH, { color: OCHRE }), cranes[1](43, 55, 6.55 - CH, { color: SLATE }));

  // The scanner's hoop slides along the held container.

  await R.movers(S => { for (const s of [-1, 1]) S.box(s * 2.4, 0, 0, .16, 5.4, .3, { color: TEAL, glow: 4 }); S.box(0, 5.4, 0, 5, .16, .3, { color: TEAL, glow: 4 }); }, [[[HOLD, Y + .3, GATE - 6.6], [HOLD, Y + .3, GATE + 6.6], { mode: 1, speed: 4, d: [0, 0, 1, 0] }]]);

  // A tug: a low sled with headlights, a lidar mast and no cab. Its trailer reaches back under the container.

  await R.movers(S => {
    S.box(0, .35, 0, 2.6, 1.1, 4, { color: 0xd8dcd8, kind: 2, gloss: .6 }).box(0, 1.45, -.5, 1.8, .5, 2.4, { color: DARK }).box(0, .5, 2.05, 2.7, .6, .2, { color: RAIL, kind: 7, glow: .4 });
    for (const e of [-1, 1]) S.box(e * .9, 1.05, 2.05, .5, .3, .15, { color: 0xf4fbff, glow: 7 }).box(e * 1.34, .8, 0, .08, .18, 3.6, { color: TEAL, glow: 2.4 });
    S.bar(p3(0, 1.9, -.9), p3(0, 2.9, -.9), .08, { color: DARK }).add(ico(.28, 1), { color: AMBER, glow: 6, at: [0, 3, -.9] });
    S.box(0, .75, -9.4, 2.7, .3, 13.4, { color: DARK, kind: 2 }).box(0, .75, -2.5, .4, .25, 1.6, { color: DARK });
    for (const z of [-1.2, 1.2, -5, -13, -14.6]) for (const e of [-1, 1]) S.add(new THREE.CylinderGeometry(.45, .45, .35, 8).rotateZ(PI / 2), { color: 0x141414, at: [e * 1.1, .45, z] });
  }, tugs);

  // A container, 13 m by 3.1 m, with ribs and door bars. The instance gives its paint.

  await R.movers(S => {
    const m = { color: 0xffffff, kind: 2, gloss: .35 }, d = { color: 0x9a9a9a };
    S.box(0, .06, 0, 2.9, CH - .16, 12.8, m);
    for (const e of [-1, 1]) {
      for (const y of [0, CH - .3]) S.box(e * 1.42, y, 0, .26, .3, 13, d);
      for (const s of [-1, 1]) S.box(e * 1.42, .3, s * 6.37, .26, CH - .6, .26, d).box(e * .5, .2, s * 6.46, .1, CH - .5, .12, d);
      for (let k = -4; k <= 4; k++) if (abs(k) > 2) S.box(e * 1.48, .32, k * 1.36, .12, CH - .64, .5, m);
    }
  }, boxes);

  // ---------- the window ----------

  // A sill along the bore's cut, a beam along its upper edge, and ribs between them that carry the bore's rings across.

  const n = Math.round(2 * HALF / 10.6), step = 2 * HALF / n;
  for (let i = 0; i < n; i++) {
    const z = -HALF + i * step, l = (x, y, w, h, o) => S.beam(p3(x, y, z), p3(x, y, z + step), w, h, o);
    l(6.6, LO - .25, 1.6, .5, { color: STEEL, kind: 2, gloss: .6 }); l(7, LO + .06, .2, .12, { color: AMBER, glow: .8 });
    l(EDGE + .1, HI + .15, .5, .4, { color: 0x5c666a, kind: 2, gloss: .4 }); l(EDGE + .3, HI - .1, .14, .1, { color: WARM, glow: .75 });
    if (i) S.add(new THREE.TorusGeometry(BORE + .15, .12, 4, 10, T1 - T0).rotateZ(T0), { color: DARK, gloss: .7, at: [0, 0, z] });
    R.air([6.75, (LO + 3.2) / 2, z + step / 2], [0, 0, step / 2], [0, (3.2 - LO) / 2, 0], 0x9fd0e8, 2, .02);
    R.air([4.9, 4.6, z + step / 2], [0, 0, step / 2], [-1.8, 1.4, 0], 0x9fd0e8, 2, .02);
  }
  await K.rest();

  // A jamb at each end closes the gap between the bore and the hall.

  const arc = Array.from({ length: 13 }, (_, i) => { const t = T1 + (T0 - T1) * i / 12; return [BORE * cos(t), BORE * sin(t)]; });
  const jamb = new THREE.Shape([...arc, [BORE * cos(T0), LO - .5], [9.6, LO - .5], [9.6, ROOF + .3], [EDGE + 2.7, ROOF + .3], [EDGE, HI + .15]].map(q => new THREE.Vector2(...q)));
  for (const z of [-HALF, HALF]) {
    S.add(new THREE.ExtrudeGeometry(jamb, { depth: .8, bevelEnabled: false }), { color: 0x5c666a, kind: 2, gloss: .5, at: [0, 0, z - .4] });
    S.add(new THREE.TorusGeometry(BORE - .05, .12, 4, 12, T1 - T0).rotateZ(T0), { color: HUE.hazard, kind: 7, at: [0, 0, z - sign(z) * .45] });
  }
  return R.done();
}
