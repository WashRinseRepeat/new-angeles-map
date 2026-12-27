// Slowfall. The helium-3 mines. Shapes, names and text are INVENTED.
//
// The furnace row has its own axes: u runs along the row, w toward its front, which faces the port. The mine field uses
// the world's x and z.

import { SUNLIT } from '../ground.js';

export const site = { x: -4300, z: -300, accent: 0xe3c22b };

// The plough. The chain crosses in CROSS seconds, rests, and comes back. Soil leaves a sledge at 45 degrees and V0 m/s.

const LINE = 190, WEST = -7050, EAST = -5000, SLEDGES = 8, GAP = 190, SWAY = 230, CROSS = 150, REST = 16, LEG = CROSS + REST;
const G = 1.62, V0 = 25, FLIGHT = 2 * V0 * Math.SQRT1_2 / G, LEAD = 2 * LEG + 48;

// The chain's offset from the middle of the field at time e.

const sway = e => { const c = (e + LEAD) % (2 * LEG), back = c >= LEG, p = Math.min((back ? c - LEG : c) / CROSS, 1); return (back ? 1 : -1) * SWAY * Math.cos(Math.PI * p); };

export default function build(K) {
  const { THREE, V, HUE, P, at, rnd, lerp, ring, TAU } = K, [X, Z] = K.center;
  const N = K.near(1500), YEL = 0xa88a16, FOIL = HUE.foil, IRON = HUE.iron, DARK = HUE.basalt;
  const YAW = -.6257, ru = Math.cos(YAW), rw = Math.sin(YAW);
  const wx = (u, w) => X + ru * u - rw * w, wz = (u, w) => Z + rw * u + ru * w;
  const G0 = (u, w) => at(wx(u, w), wz(u, w)), Q = (u, y, w) => new V(wx(u, w), y, wz(u, w));
  const box = (S, u, y, w, a, h, d, o) => S.box(wx(u, w), y, wz(u, w), a, h, d, { yaw: YAW, ...o });
  const pool = (u, w, r, k, rgb) => K.pool(wx(u, w), wz(u, w), r, k, rgb);

  // The card's view takes in the towers and the mine beyond. A phone held upright sees them from the east, in one line.

  const slim = () => innerWidth < innerHeight, narrow = (dist, az, pol, dist1, az1, pol1) => ({ get dist() { return slim() ? dist1 : dist; }, get az() { return slim() ? az1 : az; }, get pol() { return slim() ? pol1 : pol; } });
  K.place({
    name: 'Slowfall', kicker: 'The helium-3 mines', at: new V(X, 143, 67),
    view: narrow(934, 67.4, 80.3, 2000, 112, 80),
    text: 'Soil slides down seven glowing chutes and gives up its gas on the way. Out on the plain, sledges throw the spent soil behind them in long thin arcs. The shift bell here sets the clocks in the whole colony.',
  });

  // ---------- furnace towers ----------

  const PITCH = 110, TOP = 206, FOOT = 26, RUNS = 7, REACH = 13.5, half = y => 26 - 5 * y / 215;
  const glow = { pos: [], uv: [], s: [], idx: [] }, belts = [], signs = [];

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
  for (let i = 0; i < 5; i++) tower((i - 2) * PITCH, i + 1);
  const END = 2 * PITCH;
  for (const s of [-1, 1]) for (const w of [-24, 24]) {
    const g = G0(s * END, w) + 1;
    K.tie(Q(s * (END + 21), g + 200, w * .88), wx(s * (END + 128), w * 1.6), wz(s * (END + 128), w * 1.6), .6, 1);
    K.winch(wx(s * (END + 126), w * 1.6 + 18), wz(s * (END + 126), w * 1.6 + 18), YAW + Math.PI / 2);
  }

  // ---------- gas header and tanks ----------

  const HU = END + 66;
  for (let u = -HU; u <= HU; u += 22) {
    const g = G0(u, 55);
    for (const w of [50.5, 59.5]) K.bar(Q(u, g - 2, w), Q(u, 0, w).setY(g + 13), .5, { seg: 5 });
    K.beam(Q(u, g + 8.2, 49), Q(u, g + 8.2, 61), .9, .9);
    if (u < HU) for (let j = 0; j < 4; j++) K.bar(Q(u, g + 9.6 + (j === 3 ? 1 : 0), 51.5 + j * 2.4), Q(u + 22, G0(u + 22, 55) + 9.6 + (j === 3 ? 1 : 0), 51.5 + j * 2.4), j === 3 ? 1.6 : .8, { color: j === 1 ? YEL : FOIL, gloss: .5, seg: 8 });
  }
  for (let i = 0; i < 6; i++) {
    const u = (i - 2.5) * PITCH, w = 98, g = G0(u, w), c = Q(u, g + 23, w);
    K.add(new THREE.SphereGeometry(15, 28, 18), { color: FOIL, gloss: .55, kind: 2, at: c });
    ring(10, a => { K.bar(Q(u + Math.cos(a) * 14.6, g - 2, w + Math.sin(a) * 14.6), Q(u + Math.cos(a) * 14.6, g + 22, w + Math.sin(a) * 14.6), .6); K.bar(Q(u + Math.cos(a) * 14.6, g, w + Math.sin(a) * 14.6), Q(u + Math.cos(a + .628) * 14.6, g + 14, w + Math.sin(a + .628) * 14.6), .2, { seg: 4 }); }, .3);
    K.drum(c.x, g + 22.2, c.z, 16.6, 16.6, .5, { seg: 28 });
    K.drum(c.x, g + 23.4, c.z, 15.35, 15.35, 1.5, { seg: 28, color: YEL, open: true });
    K.drum(c.x, g + 37, c.z, 3, 2.4, 3, { seg: 12, color: DARK });
    K.bar(Q(u, g + 39, w), Q(u, g + 39, 58.7), .8, { color: FOIL, gloss: .5 });
    K.bar(Q(u, g + 39.6, 58.7), Q(u, g + 11, 58.7), .8, { color: FOIL, gloss: .5 });
    K.lampBulb(Q(u, g + 40, w), .9);
    ring(26, a => N.bar(Q(u + Math.cos(a) * 16.4, g + 22.7, w + Math.sin(a) * 16.4), Q(u + Math.cos(a) * 16.4, g + 23.9, w + Math.sin(a) * 16.4), .06, { seg: 3 }));
    N.drum(c.x, g + 23.9, c.z, 16.45, 16.45, .12, { seg: 26, color: YEL, open: true });
    ring(6, a => K.bar(Q(u + Math.cos(a) * 12, g + 7, w + Math.sin(a) * 12), Q(u + Math.cos(a) * 12, g + 7.8, w + Math.sin(a) * 12), .5, { color: HUE.white, glow: 2.2 }));
    pool(u, w, 40, .34, [.85, .9, 1]);
    signs.push([Q(u, g + 30, w + 14.6), 7, 7, -.55, i + 1]);
  }

  // ---------- the works at the row's foot ----------

  // Workshops and crew halls make a street in front of the tanks. The middle stays open for the tally board.

  for (let i = 0; i < 20; i++) {
    const u = (i - 9.5) * 27, w = 176 + (i % 3) * 5;
    if (Math.abs(u) < 52) continue;
    K.hall(wx(u, w), wz(u, w), i % 4 ? 60 : 72, YAW, { color: [HUE.block, 0x6c6861, 0x807b72][i % 3] });
    pool(u, w + 42, 26, .5);
    if (i % 2) box(K, u + 13.5, G0(u + 13.5, w) - 2, w - 8, 3.4, 9 + rnd() * 5, 7, { color: DARK, win: .8 });
    if (i % 4 === 1) K.fin(wx(u, w - 36), G0(u, w - 36) + 6, wz(u, w - 36), 18, 4).bar(Q(u, G0(u, w - 36) - 1, w - 36), Q(u, G0(u, w - 36) + 6.4, w - 36), .4);
  }

  // Crew cans stand in a rack at the east end.

  for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) {
    if (j === 2 && i === 3) continue;
    const u = 330 + i * 12, g = G0(348, 90), y = g + 6 + j * 11;
    K.can(Q(u, y, 72), Q(u, y, 102), {});
    if (!i) for (const w of [74, 87, 100]) K.beam(Q(323, y - 5.2, w), Q(373, y - 5.2, w), 1, 1, {});
  }
  for (const u of [323.5, 336, 348, 360, 372.5]) for (const w of [73, 101]) K.bar(Q(u, G0(u, w) - 2, w), Q(u, G0(348, 90) + 36, w), .5);
  pool(348, 118, 60, .5);

  // The tally board, and the shift bell in its yellow frame.

  const bg = G0(0, 160);
  for (const u of [-22, 22]) { K.beam(Q(u, bg - 3, 160), Q(u, bg + 32, 160), 1.6, 1.6, { color: YEL }); K.beam(Q(u, bg - 3, 148), Q(u, bg + 26, 159), 1, 1, {}); }
  box(K, 0, bg + 9, 160, 48, 24, 1.6, { color: DARK });
  box(K, 0, bg + 33.2, 160, 49, .8, 3, { color: YEL });
  for (let u = -20; u <= 20; u += 8) K.bar(Q(u, bg + 34, 160), Q(u, bg + 34, 164), .15, { seg: 4 }).bar(Q(u, bg + 34, 164), Q(u, bg + 33.4, 164.6), .45, { color: HUE.white, glow: 3 });
  signs.push([Q(0, bg + 21, 161.1), 46, 22, 0, 0]);
  pool(0, 180, 44, .4, [1, .85, .6]);

  const BU = 52, BW = 214, by = G0(BU, BW);
  for (const u of [-9, 9]) for (const w of [-1, 1]) K.beam(Q(BU + u * 1.15, by - 2, BW + w * 8), Q(BU + u, by + 25, BW + w * .6), 1.4, 1.4, { color: YEL });
  K.beam(Q(BU - 11, by + 25, BW), Q(BU + 11, by + 25, BW), 2.2, 2.2, { color: YEL });
  box(K, BU, by - 3, BW, 28, 3.6, 24, { color: DARK });
  for (const u of [-11, 11]) K.bar(Q(BU + u, by + .6, BW + 9), Q(BU + u, by + 1.4, BW + 9), .5, { color: HUE.amber, glow: 2.6 });
  pool(BU, BW, 40, .55, [1, .7, .36]);
  const bell = K.part(S => {
    const pts = [[0, 0], [2.2, -.2], [3, -1.4], [3.3, -5], [4.2, -8.4], [5.8, -10.6], [5.4, -10.9], [3.4, -8], [2.6, -4]].map(p => new THREE.Vector2(...p));
    S.add(new THREE.LatheGeometry(pts, 26), { color: 0x7d6a45, gloss: .8 });
    S.drum(0, -9.2, 0, 4.65, 4.45, .5, { seg: 26, color: YEL });
    S.bar(new V(0, 1.6, 0), new V(0, -11, 0), .35, {}).drum(0, -12.4, 0, 1, 1, 1.8, { seg: 10, color: IRON, gloss: .7 });
  });
  bell.position.copy(Q(BU, by + 22.6, BW)); bell.rotation.order = 'YXZ';

  // The shift road runs past the bell. Lamp masts, derricks and stores line it.

  for (let u = -340; u < 420; u += 20) {
    const y = k => Math.max(G0(k, 244), G0(k, 256)) + .25;
    K.beam(Q(u, y(u) - 1.4, 250), Q(u + 20.3, y(u + 20.3) - 1.4, 250), 13, 3, { color: 0x3a3b3c, gloss: .5 });
    for (const w of [243.2, 256.8]) K.beam(Q(u, y(u) - 1.3, w), Q(u + 20.3, y(u + 20.3) - 1.3, w), 1, 3.6, { color: HUE.block, kind: 3 });
    K.bar(Q(u, y(u) + .4, 256.8), Q(u, y(u) + .9, 256.8), .3, { color: HUE.amber, glow: 2.4, seg: 6, open: false });
    if (u % 60 === 20) { const g = G0(u, 260); K.bar(Q(u, g - 2, 260), Q(u, g + 11, 260), .28, { seg: 5 }).bar(Q(u, g + 11, 260), Q(u, g + 11.6, 255), .2, { seg: 4 }); box(K, u, g + 11.1, 254.4, 1.6, .4, .9, { color: HUE.white, glow: 3 }); pool(u, 252, 34, .55, [1, .82, .56]); }
  }
  const derrick = (u, w, turn) => {
    const g = G0(u, w), top = Q(u, g + 45, w), tip = Q(u + Math.cos(turn) * 36, g + 34, w + Math.sin(turn) * 36), hook = tip.clone().setY(g + 11);
    box(K, u, g - 2, w, 9, 4, 9, { color: DARK });
    for (const [a, b] of [[-1, -1], [1, -1], [0, 1.2]]) K.bar(Q(u + a * 1.6, g, w + b * 1.6), Q(u + a * .5, g + 45, w + b * .5), .3, { color: YEL, seg: 5 }).bar(Q(u + a * 1.6, g + 8, w + b * 1.6), tip.clone().add(new V(0, b * .5, 0)), .24, { color: YEL, seg: 4 });
    for (let y = 4; y < 44; y += 4) N.bar(Q(u - 1.4, g + y, w - 1.3), Q(u + 1.2, g + y + 3, w - 1), .12, { seg: 4 });
    K.bar(top, tip, .15, { color: HUE.tie, seg: 4 }).bar(tip, hook, .12, { color: HUE.tie, seg: 4 });
    ring(3, a => K.tie(top, wx(u + Math.cos(a) * 40, w + Math.sin(a) * 40), wz(u + Math.cos(a) * 40, w + Math.sin(a) * 40), .1), turn + .5);
    K.lampBulb(top, .8);
    return K.box(hook.x, hook.y - 4, hook.z, 11, 4, 5, { color: FOIL, kind: 2, yaw: YAW + .5 });
  };
  derrick(-330, 116, .7); derrick(412, 150, 2.4);

  // Spare bends, chute sections and stacked trays wait in the yards.

  const yard = (u0, w0) => {
    for (let i = 0; i < 9; i++) { const u = u0 + (i % 3) * 12, w = w0 + (i / 3 | 0) * 14, g = G0(u, w); if (i % 2) K.bar(Q(u, g + 2.6, w - 5), Q(u, g + 2.6, w + 5), 3.4, { color: i % 3 ? DARK : FOIL, gloss: .5, seg: 12, open: false }); else for (let k = 0; k < 2 + i % 3; k++) box(K, u, g - .6 + k * 1.5, w, 6.4, 1.1, 9 - k * .4, { color: k % 2 ? IRON : FOIL, gloss: .5 }); }
    pool(u0 + 12, w0 + 14, 44, .45);
  };
  yard(-318, 146); yard(384, 178); yard(96, 268);
  { const g = G0(-60, 268); for (let i = 0; i < 5; i++) K.anchor(wx(-250 + i * 130, 276), wz(-250 + i * 130, 276), Q(-250 + i * 130, g + 40, 200), .4); }

  // ---------- soil galleries ----------


  // One gallery brings soil from the plough's east winch, the other feeds the hoists along the back of the row.

  const line = (a, b, h, o) => {
    const tops = K.trestle(a, b, h, { w: 5, t: 3.4, color: 0x47494b, ...o }), n = tops.length;
    for (let i = 0; i < n - 1; i++) {
      const p = tops[i].clone().lerp(tops[i + 1], .5);
      K.beam(tops[i].clone().add(new V(0, 1.3, 0)), tops[i + 1].clone().add(new V(0, 1.3, 0)), 5.5, .5, { color: YEL });
      K.beam(p.clone().lerp(tops[i], .5).add(new V(0, .3, 0)), p.clone().lerp(tops[i + 1], .5).add(new V(0, .3, 0)), 5.3, .9, { color: HUE.amber, glow: .9 });
      if (i % 2) K.pool(p.x, p.z, 34, .36);
    }
    return tops;
  };
  const back = new V(wx(-END - 60, -62), 0, wz(-END - 60, -62));
  line(new V(EAST + 24, 0, LINE - 40), back, 18);
  line(back, new V(wx(END + 20, -56), 0, wz(END + 20, -56)), 15);
  { const g = G0(-END - 60, -62); K.box(back.x, g - 3, back.z, 22, 30, 22, { yaw: YAW, color: 0x47494b, win: 1.1, kind: 2 }).box(back.x, g + 13, back.z, 22.8, 1.5, 22.8, { yaw: YAW, color: YEL }); }

  // The trays' track round the row: a low basalt bank with a dark ribbon on it.

  const loop = new THREE.CatmullRomCurve3([[-270, 38], [0, 38], [270, 38], [318, 12], [316, -56], [262, -92], [0, -92], [-268, -92], [-318, -60], [-320, 10]].map(([u, w]) => Q(u, 0, w)), true, 'catmullrom', .5);
  const TN = 160, track = loop.getSpacedPoints(TN).slice(0, TN);
  for (const p of track) p.y = Math.max(at(p.x, p.z), at(p.x + 3, p.z), at(p.x - 3, p.z)) + .5;
  for (let k = 0; k < 3; k++) { const y = track.map(p => p.y); track.forEach((p, i) => { p.y = Math.max(y[i], (y[(i + 1) % TN] + y[i] + y[(i + TN - 1) % TN]) / 3); }); }
  track.forEach((p, i) => { const q = track[(i + 1) % TN], d = new V(0, -1.6, 0); K.beam(p.clone().add(d), q.clone().add(d), 7, 3.2, { color: 0x34332f, gloss: .2 }); K.beam(p.clone(), q.clone(), 4, .34, { color: 0x121316, gloss: .8 }); });
  const trays = K.copies(S => {
    S.box(0, .3, 0, 3, .4, 6, { color: FOIL, gloss: .5 }).box(0, .7, 0, 2.5, 1.3, 5.2, { color: 0x3c3a36, gloss: 0, kind: 3 });
    for (const a of [-1, 1]) for (const b of [-1, 1]) S.add(new THREE.OctahedronGeometry(.24), { color: HUE.amber, glow: 3, at: [a * 1.4, .9, b * 2.9] });
  }, Array.from({ length: 56 }, () => new THREE.Matrix4()), { moving: true });

  // ---------- the plough ----------

  // Two winch towers on rails, 2 km apart. Each leans on a back tie against the pull of the chain.

  const winch = (x, s) => {
    const g = Math.max(at(x - 12, LINE), at(x + 12, LINE), at(x, LINE - 14), at(x, LINE + 14)) + 3, p = (a, y, b) => new V(x + a, g + y, LINE + b), h = y => lerp(17, 3.4, y / 80);
    for (const a of [-1, 1]) {
      for (let z = LINE - 250; z < LINE + 330; z += 30) { const e = P(x + a * 17, .9, z), f = P(x + a * 17, .9, z + 30); K.beam(e, f, 1.2, 1.6, { gloss: .7 }); K.box(x + a * 17, e.y - 3, z, 6, 2.6, 4, { color: DARK }); }
      for (const b of [-1, 1]) {
        K.beam(p(a * 17, 1, b * 17), p(a * 3.4, 80, b * 3.4), 1.9, 1.9, { color: YEL, gloss: .3 });
        K.box(x + a * 17, g - 1.8, LINE + b * 17, 5, 5, 13, { color: DARK });
        for (const c of [-4, 0, 4]) K.bar(p(a * 17 - 1.2, -.6, b * 17 + c), p(a * 17 + 1.2, -.6, b * 17 + c), 1.7, { seg: 10, open: false, gloss: .6 });
      }
    }
    const ys = [5, 24, 41, 56, 69, 79];
    ys.forEach((y, i) => {
      const r = h(y), y1 = ys[i + 1], r1 = h(y1 ?? y);
      for (const [a, b, c, d] of [[-1, 1, 1, 1], [-1, -1, 1, -1], [-1, -1, -1, 1], [1, -1, 1, 1]]) {
        K.beam(p(a * r, y, b * r), p(c * r, y, d * r), .9, 1.1, { color: YEL });
        if (y1) { K.bar(p(a * r, y, b * r), p(c * r1, y1, d * r1), .32, { color: YEL, seg: 4 }); K.bar(p(c * r, y, d * r), p(a * r1, y1, b * r1), .32, { color: YEL, seg: 4 }); }
      }
    });
    K.box(x, g + 80, LINE, 11, 3, 11, { color: DARK }).box(x, g + 83, LINE, 8, 5, 8, { color: 0x505254, win: 1.4 });
    K.add(new THREE.TorusGeometry(4.6, .6, 5, 20), { gloss: .7, at: p(0, 92, 0) });
    ring(6, a => K.bar(p(0, 92, 0), p(Math.cos(a) * 4.6, 92 + Math.sin(a) * 4.6, 0), .2, { seg: 4 }));
    K.lampBulb(p(0, 96.8, 0), 1.5);

    // The drum, its cabin and the fairlead the chain leaves from.

    K.bar(p(-s * 3, 12, -8), p(-s * 3, 12, 8), 6, { gloss: .75, seg: 20, open: false });
    for (const b of [-9, 9]) K.bar(p(-s * 3, 12, b - .5), p(-s * 3, 12, b + .5), 7.4, { color: YEL, seg: 20, open: false }).box(x - s * 3, g + 2, LINE + b * 1.12, 6, 10, 1.2, { color: DARK });
    K.box(x, g + 2.6, LINE, 32, 1.2, 32, { color: DARK });
    K.box(x + s * 11, g + 3.8, LINE + 12, 9, 6, 7, { color: FOIL, win: 1.8 });
    K.beam(p(s * 14, 14, 0), p(s * 24, 14, 0), 2, 2, { color: YEL }).bar(p(s * 24, 14, -1.5), p(s * 24, 14, 1.5), 1.8, { color: DARK, seg: 12, open: false });
    for (const b of [-1, 1]) K.beam(p(s * 14, 5, b * 6), p(s * 23, 14, b), .8, .8, { color: YEL });
    for (const b of [-60, 60]) K.tie(p(-s * 3, 78, 0), x - s * 118, LINE + b, .6, 1);
    for (const a of [-1, 1]) for (const b of [-1, 1]) K.bar(p(a * 11, 25.6, b * 11), p(a * 12, 24.6, b * 12), .8, { color: HUE.white, glow: 3.2 });
    K.pool(x, LINE, 110, .3, [1, .9, .74]); K.pool(x + s * 60, LINE, 70, .3, [1, .9, .74]);
    return p(s * 24, 12.4, 0);
  };
  const reelW = winch(WEST, 1), reelE = winch(EAST, -1);
  K.bar(reelW.clone().add(new V(-24, 79.6, 0)), reelE.clone().add(new V(24, 79.6, 0)), .45, { color: HUE.tie, seg: 5 });

  const sledge = S => {
    for (const b of [-3.3, 3.3]) S.box(0, -.8, b, 14, 1.7, 1.3, { color: DARK, gloss: .5 });
    S.box(0, .9, 0, 12, 2.2, 6.6, { color: YEL, gloss: .25 }).box(1.5, 3.1, -.6, 7, 2, 5, { color: IRON, kind: 2 });
    S.box(-4.4, 3.1, -1, 2.6, 2.4, 3, { color: FOIL }).box(-4.4, 3.8, -2.6, 2.2, 1.1, .3, { color: HUE.amber, glow: 1.6 });
    S.beam(new V(0, -1.4, -5.4), new V(0, 1.6, -4), 11, .5, { color: IRON, gloss: .8 });
    S.beam(new V(0, 1.6, 1), new V(0, 7, 6.4), 2.6, 1.6, { color: YEL }).bar(new V(-1.5, 3, 2.6), new V(1.5, 3, 2.6), 2, { color: DARK, seg: 12, open: false });
    S.bar(new V(3.6, 5, -1), new V(3.6, 9.4, -1), .16, { seg: 4 }).add(new THREE.OctahedronGeometry(.95, 1), { color: 0xffffff, glow: 3.4, at: [3.6, 9.8, -1] });
    S.box(3.6, 5.2, -3.4, 3, .9, .4, { color: 0xffffff, glow: 2.2 });
  };
  const M4 = () => new THREE.Matrix4(), sledges = K.copies(sledge, Array.from({ length: SLEDGES }, M4), { moving: true });
  const cables = K.copies(S => S.add(new THREE.CylinderGeometry(1, 1, 1, 5, 1, true), { color: HUE.tie }), Array.from({ length: SLEDGES + 1 }, M4), { moving: true });

  // Spoil banks: long low ridges along x. The fresh ones are dark, the old ones pale. Their normals lean only a little,
  // so the side away from the sun keeps half its light and the lines stay soft from far off.

  const ridge = (z, x0, x1, wide, high, color) => {
    const pos = [], nor = [], n = Math.round((x1 - x0) / 36), row = i => { const x = lerp(x0, x1, i / n), k = i && i < n ? .92 + rnd() * .16 : 0, dz = (rnd() - .5) * 1.5; return [[x, at(x, z - wide / 2) - 1.4, z - wide / 2 + dz], [x, at(x, z) + high * k - (k ? 0 : 1.4), z + wide * .38 + dz], [x, at(x, z + wide / 2) - 1.4, z + wide / 2 + dz]]; };
    let a = row(0);
    for (let i = 1; i <= n; i++) { const b = row(i); for (const j of [0, 1]) { pos.push(...a[j], ...a[j + 1], ...b[j], ...b[j], ...a[j + 1], ...b[j + 1]); for (let k = 0; k < 6; k++) nor.push(0, j ? .958 : .989, j ? .287 : -.148); } a = b; }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    K.add(g, { color, gloss: 0 });
  };
  const LAND = LINE + V0 * V0 / G;
  for (let z = LAND + 6, i = 0; z < 1120; z += 34, i++) ridge(z, -6900 - rnd() ** 2 * 240, -5160 + rnd() ** 2 * 230, 30, 1.1 + rnd() * .3, i < 3 ? 0x67625a : 0x7b766d);
  for (let z = LINE + 34; z < LAND - 20; z += 34) ridge(z, -6940 - rnd() * 40, -5120 + rnd() * 40, 11, .5, 0x6f6b63);
  for (let z = -1390; z < -560; z += 58) ridge(z, -7000 - rnd() * 190, -5250 + rnd() * 330, 26, .7, 0x7d786f);

  // ---------- moving light and soil ----------

  const uni = { ...K.light, uFar: { value: 0 }, uPx: { value: .001 } }, mesh = (g, m) => { const o = new THREE.Mesh(g, m); o.userData.noShadow = true; o.frustumCulled = false; K.group.add(o); return o; };
  const attr = (g, k, a, n) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, n));
  {
    const g = new THREE.BufferGeometry();
    attr(g, 'position', glow.pos, 3); attr(g, 'aS', glow.s, 3); g.setIndex(glow.idx);
    mesh(g, new THREE.ShaderMaterial({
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

  // The thrown soil. Every grain keeps the speed its sledge had when it left, so an arc stays a plane while the chain
  // runs evenly and shears when it turns. aA: age share, side, sledge, grain seed (0 for the ribbon).

  {
    const g = new THREE.BufferGeometry(), a = [], idx = [], O = [], SEG = 72, GRAINS = K.quality === 'low' ? 120 : 330;
    for (let i = 0; i < SLEDGES; i++) {
      const x = (WEST + EAST) / 2 + (i - (SLEDGES - 1) / 2) * GAP;
      for (let k = 0; k <= SEG; k++) for (const v of [-1, 1]) { O.push(x, at(x, LINE) + 7, LINE + 6.4); a.push(k / SEG, v, i, 0); if (k < SEG && v < 0) { const b = a.length / 4 - 1; idx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); } }
      for (let k = 0; k < GRAINS; k++) { const b = a.length / 4, r = .01 + rnd() * .98, q = rnd(); for (const v of [-2, -1, 1, 2]) { O.push(x, at(x, LINE) + 7, LINE + 6.4); a.push(q, v, i, r); } idx.push(b, b + 1, b + 2, b, b + 2, b + 3); }
    }
    attr(g, 'position', O, 3); attr(g, 'aA', a, 4); g.setIndex(idx);
    const f = n => n.toFixed(4);
    mesh(g, new THREE.ShaderMaterial({
      uniforms: uni, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: `attribute vec4 aA; varying vec4 vA; varying vec3 vP; varying float vK, vF; varying vec2 vQ; uniform float uTime, uPx, uFar;
        float h1(float n) { return fract(sin(n * 91.7) * 4375.5); }
        void main() {
          float age = aA.w > 0. ? fract(aA.x + uTime / ${f(FLIGHT + 1.2)}) * ${f(FLIGHT + 1.2)} : aA.x * ${f(FLIGHT + 1.2)};
          float e = mod(uTime - age + ${f(LEAD)}, ${f(2 * LEG)}), back = step(${f(LEG)}, e), l = e - back * ${f(LEG)}, p = min(l / ${f(CROSS)}, 1.), dir = back * 2. - 1.;
          float x = dir * ${f(SWAY)} * cos(3.14159265 * p), vx = -dir * ${f(SWAY * Math.PI / CROSS)} * sin(3.14159265 * p);
          float on = smoothstep(0., 1., l - 1. - aA.z * .9) * (1. - smoothstep(0., 1., l - ${f(CROSS - 16)} - aA.z * 1.2));
          float v = ${f(V0 * Math.SQRT1_2)}, j = aA.w > 0. ? 1. : 0.;
          vec3 jit = j * (vec3(h1(aA.w), h1(aA.w + 3.), h1(aA.w + 7.)) - .5) * vec3(.62, .5, .7);
          vec3 c = position + vec3(x + (vx + jit.x) * age, (v + jit.y) * age - ${f(G / 2)} * age * age, (v + jit.z) * age), d = normalize(vec3(vx, v - ${f(G)} * age, v));
          vec3 eye = c - cameraPosition;
          float far = length(eye), w = (j > 0. ? .1 + .1 * h1(aA.w + 5.) : 1. + age * .13), W = max(w, far * uPx * (j > 0. ? .7 : mix(.85, 1.05, uFar)));
          vec3 side = normalize(cross(d, eye));
          if (j > 0.) c += (side * sign(aA.y) + d * (abs(aA.y) > 1.5 ? 1. : -1.)) * W;
          else c += side * aA.y * W;
          vQ = vec2(sign(aA.y), abs(aA.y) > 1.5 ? 1. : -1.);

          // From far off the arcs thin out in brightness, every second one is fainter, and the falling half fades.

          vF = smoothstep(400., 1400., far);
          float part = mix(1., mix(1., .55, mod(aA.z, 2.)) * mix(1., .4, smoothstep(.4, .65, age / ${f(FLIGHT)})), vF);
          vA = vec4(uTime - age, aA.y, aA.z, aA.w); vP = c; vK = on * part * pow(w / W, j > 0. ? .8 : .6);
          gl_Position = projectionMatrix * viewMatrix * vec4(c, 1.);
        }`,
      fragmentShader: `varying vec4 vA; varying vec3 vP; varying float vK, vF; varying vec2 vQ; uniform float uFar, uTime; ${SUNLIT}
        float h2(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 4375.5); }
        float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
        void main() {
          float e = mod(vA.x, 997.), k = vK;
          if (vA.w > 0.) k *= smoothstep(1., .25, length(vQ));
          else {

            // Two layers of fine streaks slide past each other, and the edges fade to nothing.

            float v = abs(vA.y), t = n2(vec2(e * .55, vA.y * 5. + vA.z * 9.)), s = n2(vec2(e * 1.3 + uTime * .45, vA.y * 13. + vA.z * 5.));
            k *= mix(smoothstep(.15, .85, t * .6 + s * .5) * pow(max(1. - v, 0.), .8), (.8 + .4 * t) * (1. - v * v), vF);
          }
          float sun = sunlit(vP);
          gl_FragColor = vec4(vec3(.78, .78, .76) * (.03 + sun * mix(.8, 1.9, vF)), clamp(k, 0., 1.) * mix(.35, .92, sun));
        }`,
    }));
  }

  // ---------- painted signs ----------

  // One canvas holds the tally board and the stencil numbers 1 to 6. The last gauge counts the day's grams.

  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 640;
  const cx = cv.getContext('2d'), tex = new THREE.CanvasTexture(cv), type = (s, x, y, px, c = '#e6e2d8', al = 'left') => { cx.font = `700 ${px}px "Arial Narrow", Arial, sans-serif`; cx.textAlign = al; cx.fillStyle = c; cx.fillText(s, x, y); };
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  cx.fillStyle = '#101113'; cx.fillRect(0, 0, 1024, 640);
  cx.fillStyle = '#e3c22b'; cx.fillRect(0, 0, 1024, 82);
  type('SLOWFALL', 28, 64, 64, '#121212'); type('TALLY OF ALL SHIFTS', 996, 58, 38, '#121212', 'right');
  type('SOIL BAKED, TONNES', 28, 128, 34); type('386 204 118', 996, 190, 92, '#ffb561', 'right');
  type('HELIUM-3 WON, KILOGRAMS', 28, 246, 34); type('1 931', 996, 308, 92, '#ffb561', 'right');
  type('WON TODAY, GRAMS', 28, 366, 34);
  cx.fillStyle = '#4a4a46'; cx.fillRect(24, 204, 976, 3); cx.fillRect(24, 322, 976, 3);
  for (let i = 0; i < 6; i++) type(`${i + 1}`, 85 + i * 170, 625, 150, '#a09c92', 'center');
  let shown = -1;
  const gauge = t => { const n = Math.floor(t * 2); if (n === shown) return; shown = n; cx.fillStyle = '#101113'; cx.fillRect(500, 340, 510, 130); type((214 + n * .001).toFixed(3), 996, 450, 118, '#fff4e0', 'right'); tex.needsUpdate = true; };
  gauge(0);
  {
    const pos = [], uv = [], idx = [];
    for (const [c, w, h, tilt, id] of signs) {
      const b = pos.length / 3, [u0, u1, v0, v1] = id ? [((id - 1) * 170 + 15) / 1024, ((id - 1) * 170 + 155) / 1024, 0, 150 / 640] : [0, 1, 160 / 640, 1];
      for (const [a, k] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const lean = Math.sin(tilt) * h / 2 * k; pos.push(c.x + ru * a * w / 2 - rw * lean, c.y + Math.cos(tilt) * h / 2 * k, c.z + rw * a * w / 2 + ru * lean); uv.push(a > 0 ? u1 : u0, k > 0 ? v1 : v0); }
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    const g = new THREE.BufferGeometry();
    attr(g, 'position', pos, 3); attr(g, 'uv', uv, 2); g.setIndex(idx); g.computeVertexNormals();
    mesh(g, K.lit(new THREE.MeshStandardMaterial({ map: tex, roughness: .8 }), { emit: 'totalEmissiveRadiance += diffuseColor.rgb * .3;', key: 'slowfall signs' })).frustumCulled = true;
  }

  // ---------- motion ----------

  const buckets = K.copies(S => S.box(0, 0, 0, 4, 2.8, 3, { color: IRON, gloss: .4 }).box(0, 2.6, 0, 4.4, .5, 3.4, { color: YEL }), Array.from({ length: belts.length * 40 }, M4), { moving: true });
  const m = M4(), q = new THREE.Quaternion(), q0 = new THREE.Quaternion().setFromAxisAngle(new V(0, 1, 0), -YAW), one = new V(1, 1, 1), s = new V(), a = new V(), b = new V(), c = new V(), up = new V(0, 1, 0), fwd = new V(0, 0, 1);
  const rope = (i, r) => { c.subVectors(b, a); s.set(r, c.length(), r); q.setFromUnitVectors(up, c.normalize()); cables.setMatrixAt(i, m.compose(c.addVectors(a, b).multiplyScalar(.5), q, s)); };
  const LINK = reelW.distanceTo(reelE);

  const move = (t, near) => {
    const off = sway(t);
    a.copy(reelW);
    for (let i = 0; i <= SLEDGES; i++) {
      if (i < SLEDGES) { const x = (WEST + EAST) / 2 + (i - (SLEDGES - 1) / 2) * GAP + off, y = at(x, LINE), tilt = Math.atan2(at(x + 7, LINE) - at(x - 7, LINE), 14); q.setFromAxisAngle(fwd, tilt); sledges.setMatrixAt(i, m.compose(c.set(x, y + .4, LINE), q, one)); b.set(x - 7, y + 1.8, LINE); } else b.copy(reelE);
      rope(i, .3);
      a.copy(b); if (i < SLEDGES) a.x += 14;
    }
    sledges.instanceMatrix.needsUpdate = cables.instanceMatrix.needsUpdate = true;
    if (!near) return;
    for (let i = 0; i < belts.length; i++) for (let k = 0; k < 40; k++) {
      const [p0, p1, p2, p3] = belts[i], f = (k / 40 + t * .0085 + i * .013) % 1;
      if (f < .48) c.lerpVectors(p0, p1, f / .48); else if (f < .5) c.lerpVectors(p1, p2, (f - .48) / .02); else if (f < .98) c.lerpVectors(p2, p3, (f - .5) / .48); else c.lerpVectors(p3, p0, (f - .98) / .02);
      buckets.setMatrixAt(i * 40 + k, m.compose(c, q0, one));
    }
    buckets.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < 56; i++) {
      const f = (((i >> 3) / 7 + (i % 8) * .0062 + t * .0035) % 1) * TN, j = Math.floor(f), p = track[j], n = track[(j + 1) % TN];
      c.lerpVectors(p, n, f - j); c.y += .2; q.setFromAxisAngle(up, Math.atan2(n.x - p.x, n.z - p.z));
      trays.setMatrixAt(i, m.compose(c, q, one));
    }
    trays.instanceMatrix.needsUpdate = true;
  };
  move(0, true);

  return {
    update(t, dt, cam, d) {
      uni.uFar.value = THREE.MathUtils.smoothstep(d, 1200, 5000);
      uni.uPx.value = 2 / (cam.projectionMatrix.elements[5] * innerHeight * Math.min(devicePixelRatio, 2));
      move(t, d < 3500);

      // The bell rings the shift in and fades over a minute.

      const r = t % 90;
      bell.rotation.set(.62 * Math.exp(-r / 26) * Math.sin(r * TAU / 6.5), -YAW, 0);
      if (d < 900) gauge(t);
    },
  };
}
