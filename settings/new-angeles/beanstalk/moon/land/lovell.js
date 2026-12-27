// Lovell Overlook. Three copper observatory domes and an arcade close a court behind a glass reception hall. South of
// the hall, away from the Earth, terraces step down under the stars with glass pods for guests and a walk-in orrery.
// The shapes and the orrery are INVENTED.

import { SITES } from '../layout.js';
import { figure, hopper } from './arena.js';
import { flood, observatories, scope } from './monswolff.js';
import { garden, haze, strollers } from './tycho.js';
import { motes, slides } from './jinteki.js';
import { ico } from '../solid.js';

export const site = { ...SITES.lovell, accent: 0xffcf7a };

const GOLD = 0xe0ad58, CREAM = 0xcdc4b0, COPPER = 0x6fa798, NIGHT = 0x20283c, WARM = 0xffc271, BLUE = 0x86b4ff, SOFT = [1, .74, .42];

export default async function build(K) {
  const { THREE, V, at, lerp, TAU, face, ring, rnd } = K, [X, Z] = K.center, Y = at(X, Z), near = K.near(1300), N = garden(K), air = haze(K), gold = (glow = .1) => ({ color: GOLD, gloss: .8, glow });
  K.place({
    name: 'Lovell Overlook', kicker: 'Champagne and spectrographs', district: site.district, at: new V(X, Y + 34, Z + 50), view: { dist: 640, az: 26, pol: 66 },
    text: [
      'Lovell Overlook is a working observatory close enough to Heinlein for an evening out. Three copper domes and an arcade enclose a court with a star chart laid in gold, and the main telescope sends a thin laser up into the dark. In front stands a glass reception hall with a round bar. A locked glass wall separates the guests from the astronomers, who hold the key.',
      'Tube-lev cars bring wealthy guests from Lunacent in evening dress. They drink in the hall, walk under the turning brass rings of a giant orrery and go down to the terraces, which face away from the Earth so that its light does not drown the stars. The lowest terrace has heated glass pods for two, with lamps that go out completely and a long waiting list. Most of the research gets done after the last car has left.',
    ],
  });

  // A band round the point cx, cz between radii r0 and r1 and bearings a0 to a1 (0 south, a quarter turn east).

  const band = (S, cx, cz, r0, r1, y, h, a0, a1, o, r2 = r1) => {
    const p = [[r1, 0], [r2, h], [r0, h], [r0, 0]].map(q => new THREE.Vector2(...q)), g = new THREE.LatheGeometry(p, Math.max(3, Math.ceil((a1 - a0) * r1 / 8)), a0, a1 - a0).toNonIndexed();
    g.deleteAttribute('normal');
    return S.add(g, { ...o, at: [cx, y, cz] });
  };

  // ---------- the domes and the arcade ----------

  // All stand on one circle round the court. a is the bearing on it.

  const CZ = Z - 10, R = 128, o = (a, r = R, h = 0) => new V(X + Math.sin(a) * r, Y + h, CZ + Math.cos(a) * r), PI = Math.PI, SIDE = 1.83;
  const copper = { color: COPPER, wall: CREAM, kind: 2, gloss: .45, ribs: 4, ribColor: GOLD, inner: 0xa8641e, lamp: WARM, wash: .5 };
  const tier = (x, z, r, h, n) => {
    K.drum(x, Y - 1, z, r + 3, r + 2, 2.4, { seg: 48, color: 0xb9b1a0, kind: 4 });
    K.drum(x, Y + 1.2, z, r, r, h, { seg: 48, color: CREAM, kind: 4, win: .5 }); flood(K, Y, h, .4);
    for (let i = 0; i < n; i++) { const a = (i + .5) / n * TAU, c = [x + Math.sin(a) * (r + 1.4), z + Math.cos(a) * (r + 1.4)]; K.drum(c[0], Y + 1.3, c[1], .9, .75, h - .6, { seg: 8, color: CREAM, kind: 4 }); flood(K, Y, h, .55); }
    K.drum(x, Y + h + .9, z, r + 2.6, r + 3.2, 1.6, { seg: 48, color: CREAM, kind: 4 }); K.drum(x, Y + h + .4, z, r + 2.4, r + 2.4, .4, { seg: 48, open: true, color: WARM, glow: 2.2, kind: 6 });
    return Y + h + 2.5;
  };
  const M = o(PI), main = scope(K, K, M.x, tier(M.x, M.z, 60, 15, 30), M.z, 44, { ...copper, h: 16, win: .7, part: 'base' }), eyes = [{ ...main, r: 44, yaw: face(.5, .85) }];
  K.beacon(new V(M.x, main.top + 2.6, M.z), GOLD, { size: 1.4, mode: 'pulse', rate: .15 });
  for (const s of [-1, 1]) {
    const p = o(s * SIDE), d = scope(K, K, p.x, tier(p.x, p.z, 34, 10, 18), p.z, 26, { ...copper, h: 9, part: 'base' }); eyes.push({ ...d, r: 26, yaw: face(s > 0 ? .9 : -.1, .5) });
    K.beacon(new V(p.x, d.top + 2, p.z), GOLD, { size: 1.1, mode: 'pulse', rate: .15 });

    // The arcade: a lit gallery behind arches, under a flat roof with a gold edge.

    for (const [a0, a1] of [[SIDE + .27, PI - .47], [.98, SIDE - .27]]) {
      const lo = s > 0 ? a0 : -a1, hi = s > 0 ? a1 : -a0, n = Math.round((a1 - a0) * R / 8.5);
      band(K, X, CZ, R - 9, R + 9, Y - 1, 2.2, lo, hi, { color: 0xb9b1a0, kind: 4 });
      band(K, X, CZ, R - 5, R + 5, Y + 1.3, 9.4, lo, hi, { color: 0xffbd70, glow: .55 });
      band(K, X, CZ, R - 9, R + 9, Y + 11, 1.8, lo, hi, { color: CREAM, kind: 4 }, R + 10);
      band(K, X, CZ, R + 9.6, R + 10.2, Y + 12.2, .5, lo, hi, gold(.6));
      for (let i = 0; i <= n; i++) for (const e of [-7.6, 7.6]) {
        const a = lerp(lo, hi, i / n), q = o(a, R + e); K.drum(q.x, Y + 1.2, q.z, .8, .65, 9.9, { seg: 7, color: CREAM, kind: 4 }); flood(K, Y, 9, .5);
        if (i < n) { const f = k => o(lerp(a, lerp(lo, hi, (i + 1) / n), (1 - Math.cos(k / 6 * PI)) / 2), R + e, 7.6 + 3.2 * Math.sin(k / 6 * PI)); for (let k = 0; k < 6; k++) K.beam(f(k), f(k + 1), 1, .8, { color: CREAM, kind: 4, glow: .12 }); }
      }
    }
    const e = o(s * .93); K.drum(e.x, Y - 1, e.z, 15, 14, 12.5, { seg: 24, color: CREAM, kind: 4, win: .9 }); flood(K, Y, 10, .4);
    K.dome(e.x, e.z, 13, { type: 'rib', y: Y + 11, color: COPPER, kind: 2, ribs: 12, ribColor: GOLD, collar: 2, ring: 2, ringColor: WARM });
  }

  const domes = observatories(K, eyes, { ...copper, kind: 0, elev: .8, period: 32, turn: .9 });

  await K.rest();

  // The court: a star chart in gold on dark stone. The brightest stars are lamps.

  const court = Z - 66;
  K.drum(X, Y - .6, court, 54, 54, 1.2, { seg: 64, color: NIGHT, gloss: .6 });
  for (const r of [18, 34, 50]) band(K, X, court, r - .35, r + .35, Y + .7, .15, 0, TAU, gold(.7));
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; K.beam(new V(X + Math.sin(a) * 18.6, Y + .78, court + Math.cos(a) * 18.6), new V(X + Math.sin(a) * 49.4, Y + .78, court + Math.cos(a) * 49.4), .3, .12, gold(.5)); }
  for (let i = 0; i < 9; i++) {
    let a = rnd() * TAU, r = 8 + rnd() * 34, was = null;
    for (let k = 0; k < 5; k++) { const q = new V(X + Math.sin(a) * r, Y + 1.02, court + Math.cos(a) * r); K.drum(q.x, q.y, q.z, .8, .5, .3, { seg: 6, color: 0xdfeaff, glow: 2.4 }); if (was) K.beam(was, q, .16, .1, { color: 0xbcd0ff, glow: .6 }); was = q; a += (rnd() - .4) * .5; r = Math.min(48, Math.max(6, r + (rnd() - .5) * 16)); }
  }

  // ---------- the reception hall ----------

  // One glass dome over a round floor, a gallery on columns, a round bar and rings of lamps that hang from the crown.

  const HZ = Z + 62, HR = 74;
  K.drum(X, Y - 1, HZ, HR + 8, HR + 6, 3, { seg: 64, color: 0xb9b1a0, kind: 4 });
  K.drum(X, Y + 2.1, HZ, HR - 2, HR - 2, .4, { seg: 64, color: 0x4a2a1c, gloss: .6, glow: .16 });
  for (const [a, b] of [[60, 61], [40, 41], [25, 25.6]]) band(K, X, HZ, a, b, Y + 2.6, .15, 0, TAU, gold(.8));
  K.drum(X, Y + 2.6, HZ, 24, 24, .3, { seg: 48, color: 0xc99a5c, glow: .14 });
  band(K, X, HZ, 52, 68, Y + 11, 1.1, -2.6, 2.6, { color: CREAM, glow: .16, gloss: .3 });
  band(K, X, HZ, 51.6, 52, Y + 11.4, 1, -2.6, 2.6, { color: WARM, glow: 1 });
  ring(22, a => { if (Math.abs(((a + PI) % TAU) - PI) < 2.6) K.drum(X + Math.sin(a) * 54, Y + 2.5, HZ + Math.cos(a) * 54, .9, .7, 8.6, { seg: 8, color: GOLD, glow: .5 }); });
  for (const s of [-1, 1]) for (let i = 0; i < 14; i++) { const a = s * (2.62 + i * .012), r = 60 - i * 2; K.box(X + Math.sin(a) * r, Y + 2.4, HZ + Math.cos(a) * r, 7, 9 - i * .62, 2.1, { color: CREAM, glow: .18, yaw: face(-Math.sin(a), -Math.cos(a)) }); }
  band(K, X, HZ, 9, 12, Y + 2.9, 2.6, 0, TAU, { color: 0x6d3a1c, gloss: .7, glow: .4 }); band(K, X, HZ, 8.6, 12.4, Y + 5.6, .3, 0, TAU, { color: 0xffe0a8, glow: .42 });
  K.drum(X, Y + 2.9, HZ, 3, 1.2, 15, { seg: 10, color: GOLD, glow: .3 });
  for (const [r, h] of [[22, 25], [15, 21], [8, 17]]) { K.add(new THREE.TorusGeometry(r, .35, 6, 48).rotateX(PI / 2), { color: 0xffe3b0, glow: .55, at: [X, Y + h, HZ] }); ring(12, a => K.bar(new V(X + Math.sin(a) * r, Y + h, HZ + Math.cos(a) * r), new V(X, Y + 39, HZ), .06, { color: GOLD, px: .5, gone: 700, seg: 3 })); }
  ring(20, (a, i) => { const r = 32 + i % 2 * 13, x = X + Math.sin(a) * r, z = HZ + Math.cos(a) * r; K.drum(x, Y + 2.6, z, 1.8, 1.8, 1.1, { seg: 12, color: 0xfff0d8, glow: .3 }); });
  const guests = [];
  const GOWN = [0xd8344a, 0x2f63c8, 0xe9e4da, 0x1c1c22, 0x9a5cff, 0x2f8f78];
  for (let i = 0; i < 70; i++) { const a = rnd() * TAU, r = i % 4 ? 15 + rnd() * 33 : 54 + rnd() * 11, up = i % 4 === 0; if (up && Math.abs(((a + PI) % TAU) - PI) > 2.5) continue; guests.push(new V(X + Math.sin(a) * r + .7, Y + (up ? 12.1 : 2.6) + 2.7, HZ + Math.cos(a) * r)); figure(near, K, X + Math.sin(a) * r, Y + (up ? 12.1 : 2.6), HZ + Math.cos(a) * r, rnd() * TAU, { s: 1.5, color: GOWN[i % 6], trim: GOLD, glow: .5 }); }
  const D = K.glass(X, HZ, HR, { h: .5, tint: 0xffb45a, glow: 1.5, ribs: 24, rings: 3, ribColor: 0xf0cf95, ribGlow: .4, collar: 3, y: Y + 1.6, win: .6 });
  for (let k = 0; k < 12; k++) for (let i = 0; i < 9; i++) { const p = j => { const b = j / 9 * PI / 2, l = (HR + .9) * Math.cos(b), a = k / 12 * TAU; return new V(X + Math.sin(a) * l, D.top + Math.sin(b) * (D.H + .9), HZ + Math.cos(a) * l); }; K.bar(p(i), p(i + 1), .75, { ...gold(.2), px: 1.3, seg: 5, open: true }); }
  for (const b of [.42, .86]) K.add(new THREE.TorusGeometry((HR + .9) * Math.cos(b), .6, 5, 72).rotateX(PI / 2), { ...gold(.2), at: [X, D.top + Math.sin(b) * (D.H + .9), HZ] });
  K.drum(X, D.apex - .4, HZ, 7, 6, 1.6, { seg: 24, ...gold(.4) }); K.drum(X, D.apex + 1.2, HZ, .8, .1, 11, { seg: 6, ...gold(.6) });
  K.tube([[X, HZ - HR - 2], [X, court + 56]], 3, { nodes: false, windows: true, color: CREAM });
  for (const s of [-1, 1]) K.tube([[X + s * (HR + 3), HZ - 6], [o(s * .93, 116).x, o(s * .93, 116).z]], 2.6, { nodes: false, windows: true, color: CREAM });

  // ---------- the terraces ----------

  const T = [[84, 134, 6.2, 1.2], [134, 178, 3.8, 1.13], [178, 226, 1.6, 1.05]];
  for (const [r0, r1, h, a] of T) {
    band(K, X, HZ, r0, r1, Y - 4, h + 4, -a, a, { color: 0xa9a294, kind: 4 });
    band(K, X, HZ, r1 - 1.6, r1 + .8, Y + h + .1, .5, -a, a, { color: CREAM, kind: 4 }); band(K, X, HZ, r1 + .2, r1 + .5, Y + h - .5, .4, -a, a, { color: WARM, glow: 1.8, kind: 6 });
    for (const s of [-1, 1]) { const m = (r0 + r1) / 2; K.box(X + Math.sin(s * a) * m, Y - 3, HZ + Math.cos(a) * m, 2, h + 4.4, r1 - r0 + 1.6, { color: CREAM, kind: 4, yaw: -s * a }); }
  }
  for (const a of [-.75, -.25, .25, .75]) for (const [r, h0, h1] of [[134, 6.2, 3.8], [178, 3.8, 1.6]]) for (let i = 0; i < 6; i++) { const h = lerp(h0, h1, i / 6); K.box(X + Math.sin(a) * (r + 1 + i * 1.2), Y + h1 - .3, HZ + Math.cos(a) * (r + 1 + i * 1.2), 12, h - h1 + .35, 1.25, { color: CREAM, kind: 4, yaw: -a }); }

  // Every wedge of the terraces has a use, and no two neighbors share one.

  const PLAN = ['garden bar lounge stars dance garden pool'.split(' '), 'pool garden stars lounge garden stars bar'.split(' '), 'stars garden stars garden stars garden stars'.split(' ')], FLOOR = { garden: 0x3a3f3a, bar: 0x33241c, lounge: 0x3a3026, stars: NIGHT, dance: 0x2a1a2c, pool: 0x4a4a48 };
  const seat = (r, a, y, yaw = -a) => { const p = [X + Math.sin(a) * r, HZ + Math.cos(a) * r], q = (f, s) => [p[0] - Math.sin(yaw) * f + Math.cos(yaw) * s, p[1] + Math.cos(yaw) * f + Math.sin(yaw) * s]; return (f, s, h, w, t, d, o) => near.box(q(f, s)[0], y + h, q(f, s)[1], w, t, d, { yaw, ...o }); };
  const dots = (r0, r1, a0, a1, y) => {
    for (let c = 0; c < 4; c++) {
      let was = null, a = lerp(a0, a1, (c + .3) / 4), r = lerp(r0, r1, .2 + rnd() * .6);
      for (let k = 0; k < 6; k++) {
        const q = new V(X + Math.sin(a) * r, y + .12, HZ + Math.cos(a) * r); near.drum(q.x, q.y, q.z, k % 3 ? .4 : .75, .3, .2, { seg: 6, color: k === 2 ? 0xffd9a0 : 0xdfeaff, glow: 2 });
        if (was) near.beam(was, q, .22, .08, gold(1)); was = q; a = Math.min(a1, Math.max(a0, a + (rnd() - .3) * 7 / r)); r = Math.min(r1, Math.max(r0, r + (rnd() - .5) * 17));
      }
    }
  };
  for (const [j, [r0, r1, h, A]] of T.entries()) {
    const y = Y + h + .22, in0 = r0 + 4, in1 = r1 - 5, mid = (in0 + in1) / 2;
    PLAN[j].forEach((use, k) => {
      const a0 = lerp(-A, A, (k + .1) / 7), a1 = lerp(-A, A, (k + .9) / 7), a = (a0 + a1) / 2, at2 = (r, b, e = 0) => new V(X + Math.sin(b) * r, y + e, HZ + Math.cos(b) * r);
      band(K, X, HZ, in0, in1, Y + h + .12, .1, a0, a1, { color: FLOOR[use], gloss: .4 });
      for (const r of [in0 + .4, in1 - .4]) band(near, X, HZ, r - .12, r + .12, y, .08, a0, a1, gold(.9));
      if (use === 'stars') dots(in0 + 3, (j === 2 ? 196 : in1) - 3, a0 + .02, a1 - .02, y);
      if (use === 'garden') for (const [u, v] of [[.06, .3], [.42, .62], [.76, .95]]) {
        const p0 = lerp(in0, in1, u), p1 = lerp(in0, in1, v); if (j === 2 && p1 > 197) continue;
        band(near, X, HZ, p0, p1, y, 1, a0 + .03, a1 - .03, { color: 0x8f8877, kind: 4 }); band(near, X, HZ, p0 + .4, p1 - .4, y + .9, .25, a0 + .035, a1 - .035, { color: 0x2f3524, gloss: 0 }); band(near, X, HZ, p1 + .05, p1 + .2, y + .3, .25, a0 + .03, a1 - .03, { color: WARM, glow: 1.8 });
        for (let i = 0; i < 16; i++) { const b = lerp(a0 + .05, a1 - .05, (i + rnd()) / 16), q = at2(lerp(p0 + 1, p1 - 1, rnd()), b, 1); N.lunar(q.x, q.y, q.z, 1.8 + rnd() * 2.2); }
        if (u > .4 && u < .5) for (const b of [a0 + .07, a, a1 - .07]) { const q = at2((p0 + p1) / 2, b, 1); N.tree(q.x, q.y, q.z, 9 + rnd() * 3, [0xb9c8c0, 0xd7dfd6, 0x9fb4ae]); }
      }
      if (use === 'lounge') for (let i = 0; i < 6; i++) {
        const b = lerp(a0 + .05, a1 - .05, (i % 3 + .5) / 3), S = seat(lerp(in0, in1, i < 3 ? .3 : .72), b, y);
        for (const s of [-1.5, 1.5]) { S(0, s, .5, 1.5, .35, 4, { color: 0x8a3a44 }); S(-1.8, s, .7, 1.5, 1.3, .4, { color: 0x8a3a44 }); S(0, s, 0, 1.2, .5, 3.2, gold(.1)); }
        S(-.6, 0, 0, .8, 1, .8, gold(.3)); S(-.6, 0, 1, .4, .5, .4, { color: WARM, glow: 3 });
        if (i % 2) { const q = at2(lerp(in0, in1, i < 3 ? .3 : .72) - 1, b + .02); figure(near, K, q.x, y + .3, q.z, -b, { s: 1.4, color: GOWN[i], trim: GOLD, glow: .4 }); }
      }
      if (use === 'bar') {
        const c0 = a - (a1 - a0) * .32, c1 = a + (a1 - a0) * .32;
        band(near, X, HZ, mid - 1, mid + 1, y, 1.9, c0, c1, { color: 0x6d3a1c, gloss: .7, glow: .2 }); band(near, X, HZ, mid - 1.3, mid + 1.3, y + 1.9, .2, c0, c1, { color: 0xffe0a8, glow: 1.3 });
        band(near, X, HZ, mid - 8, mid - 7, y, 5, c0, c1, { color: 0x241a16 }); for (const e of [1.4, 2.6, 3.8]) for (let i = 0; i < 26; i++) { const q = at2(mid - 6.8, lerp(c0, c1, (i + .5) / 26), e); near.box(q.x, q.y, q.z, .35, .8, .35, { color: [0x8fe0b0, 0xffb060, 0xff6a5a, 0x9fc8ff][(i * 7 + e * 5 | 0) % 4], glow: 1.4 }); }
        band(near, X, HZ, mid - 8.6, mid + 4, y + 6.2, .5, c0 - .02, c1 + .02, { color: CREAM, gloss: .4 }); band(near, X, HZ, mid + 4, mid + 4.2, y + 6.2, .5, c0 - .02, c1 + .02, { color: WARM, glow: 2.4 });
        for (let i = 0; i < 9; i++) { const b = lerp(c0, c1, (i + .5) / 9), q = at2(mid + 2.8, b); near.drum(q.x, y, q.z, .3, .6, 1.3, { seg: 8, ...gold(.3) }); if (i % 3 !== 1) figure(near, K, at2(mid + 3.4, b).x, y + .1, at2(mid + 3.4, b).z, PI - b, { s: 1.45, color: GOWN[i % 6], trim: GOLD, glow: .4 }); if (i % 4 === 0) near.bar(at2(mid - 8, b), at2(mid - 8, b, 6.3), .2, gold(.3)); }
        for (const b of [c0 + .02, a, c1 - .02]) { const q = at2(mid - 4, b); figure(near, K, q.x, y, q.z, -b, { s: 1.45, color: 0xf0ece2, trim: WARM, glow: .3 }); }
      }
      if (use === 'dance') {
        for (let i = 0; i < 9; i++) for (let n = 0; n < 7; n++) { const b0 = lerp(a0 + .05, a1 - .05, i / 9), b1 = lerp(a0 + .05, a1 - .05, (i + .92) / 9), p = lerp(in0 + 4, in1 - 9, n / 7); band(near, X, HZ, p, p + 3.8, y, .15, b0, b1, { color: [0xff7ab8, 0xffc27a, 0x8fa0ff, 0x5a3a6a][(i * 3 + n * 5) % 4], glow: (i + n) % 2 ? .75 : .2 }); }
        for (let i = 0; i < 7; i++) { const c = at2(lerp(in0 + 7, in1 - 13, (i * .37) % 1), lerp(a0 + .07, a1 - .07, (i + .5) / 7)); for (const e of [-1, 1]) figure(near, K, c.x + e * .8, y + .15, c.z, e * -PI / 2, { s: 1.45, color: GOWN[(i + (e > 0 ? 3 : 0)) % 6], trim: GOLD, glow: .5, arms: 1 }); }
        band(near, X, HZ, in1 - 7, in1 - 2, y, 1, a - .06, a + .06, { color: 0x241a16, gloss: .7 }); for (let i = 0; i < 4; i++) { const q = at2(in1 - 4.5, a - .045 + i * .03, 1); figure(near, K, q.x, q.y, q.z, PI - a, { s: 1.45, color: 0x1c1c22, trim: GOLD, glow: .4, arms: 1 }); near.box(q.x - 1, q.y, q.z - 1.6, 1.5, 1.6, .8, { ...gold(.5), yaw: -a }); }
        for (let i = 0; i < 5; i++) { const b = lerp(a0 + .06, a1 - .06, i / 4), q = at2(mid - 4, b); air.grid(12, 4, (u, v) => new V(q.x + Math.cos(u * TAU) * lerp(5, .4, v), y + v * 15, q.z + Math.sin(u * TAU) * lerp(5, .4, v)), [0xff7ab8, 0xffc27a, 0x8fa0ff][i % 3], (u, v) => .1 + .3 * v, { soft: 1, beat: [i / 5, .4, .9] }); }
      }
      if (use === 'pool') {
        band(near, X, HZ, in0 + 3, in1 - 3, y, .9, a0 + .03, a1 - .03, { color: CREAM, kind: 4 }); band(near, X, HZ, in0 + 4, in1 - 4, y + .8, .2, a0 + .04, a1 - .04, { color: 0x0a1424, gloss: 1, glow: .3 }); for (const p of [in0 + 3.9, in1 - 4]) band(near, X, HZ, p, p + .15, y + .85, .25, a0 + .04, a1 - .04, { color: BLUE, glow: 2 });
        for (let i = 0; i < 40; i++) { const q = at2(lerp(in0 + 5, in1 - 5, rnd()), lerp(a0 + .05, a1 - .05, rnd()), 1.02); near.box(q.x, q.y, q.z, .3, .05, .3, { color: 0xdfeaff, glow: 1 + rnd() * 3 }); }
        for (const b of [a0 + .09, a, a1 - .09]) { const q = at2(mid, b, 1); near.drum(q.x, q.y, q.z, 1.2, .2, 3.4, { seg: 10, ...gold(.3) }); air.grid(10, 5, (u, v) => new V(q.x + Math.cos(u * TAU) * 3.4 * Math.sin(v * 2.6), q.y + 3 + 9 * Math.sin(v * PI * .8) , q.z + Math.sin(u * TAU) * 3.4 * Math.sin(v * 2.6)), 0x9fd0ff, (u, v) => .5 * (1 - v), { soft: .7, beat: [b, .3, .4] }); }
      }
    });

    await K.rest();

    // A glass balustrade closes each step's edge between the stairs.

    const cuts = [-A, -.75, -.25, .25, .75, A], half = 6.4 / r1;
    for (let i = 0; i < 5; i++) { const b0 = cuts[i] + (i ? half : .01), b1 = cuts[i + 1] - (i < 4 ? half : .01); band(near, X, HZ, r1 - .5, r1 - .4, y + .4, 1.7, b0, b1, { color: 0x8fb4d0, glow: .3, kind: 6, gloss: .9 }); band(near, X, HZ, r1 - .6, r1 - .3, y + 2.1, .16, b0, b1, gold(1)); for (let k = 0, n = Math.round((b1 - b0) * r1 / 4); k <= n; k++) { const b = lerp(b0, b1, k / n); near.bar(new V(X + Math.sin(b) * (r1 - .45), y, HZ + Math.cos(b) * (r1 - .45)), new V(X + Math.sin(b) * (r1 - .45), y + 2.1, HZ + Math.cos(b) * (r1 - .45)), .09, gold(.4)); } }
  }

  // Guests stroll along the steps' edges and round the hall's floor.

  const tour = (r, b0, b1, y, i) => ({ at: Array.from({ length: 9 }, (_, k) => new V(X + Math.sin(lerp(b0, b1, k / 8)) * r, y, HZ + Math.cos(lerp(b0, b1, k / 8)) * r)), v: 1.1 + i % 3 * .25, phase: i * .43, color: GOWN[i % 6] });
  const stroll = strollers(K, [...Array.from({ length: 5 }, (_, i) => tour(131 - i % 2 * 2, -1.1 + i * .42, -.6 + i * .42, Y + 6.8, i)), ...Array.from({ length: 5 }, (_, i) => tour(174.5, -1 + i * .4, -.5 + i * .4, Y + 4.3, i + 5)), ...Array.from({ length: 8 }, (_, i) => tour(29 + i % 3 * 7, i * .8, i * .8 + 1.5, Y + 2.7, i + 9))], { s: 1.5, trim: GOLD, glow: .4 });

  // Brass spyglasses along the middle terrace and suited guests beside them.

  for (let k = 0; k < 9; k++) {
    const a = lerp(-.95, .95, k / 8); if (Math.abs(a) < .2) continue;
    const x = X + Math.sin(a) * 168, z = HZ + Math.cos(a) * 168, y = Y + 4.1, d = new V(Math.sin(a), .55, Math.cos(a)).normalize(), c = new V(x, y + 4.6, z);
    K.drum(x, y, z, 1.6, .5, 4.2, { seg: 8, ...gold(.15) }); K.bar(c.clone().addScaledVector(d, -4), c.clone().addScaledVector(d, 4), .7, { ...gold(.35), r1: 1.05, seg: 12, open: false }); K.bar(c.clone().addScaledVector(d, 4.02), c.clone().addScaledVector(d, 4.1), .9, { color: 0xbfe2ff, glow: 1, seg: 12, open: false });
    figure(near, K, x - d.x * 5, y, z - d.z * 5, face(d.x, d.z), { s: 1.6, trim: BLUE, glow: .2 });
  }

  // Glass pods on the lowest terrace, each with a couch for two and a dim blue lamp.

  const spots = [];
  for (let k = 0; k < 11; k++) {
    const a = lerp(-.95, .95, k / 10), x = X + Math.sin(a) * 206, z = HZ + Math.cos(a) * 206;
    K.glass(x, z, 7.5, { h: .85, y: Y + 1.7, tint: BLUE, glow: .5, ribs: 8, rings: 1, ribColor: GOLD, ribGlow: .5, collar: 1.4, win: 0 });
    await K.rest();
    near.box(x, Y + 3, z, 6, .9, 5, { color: 0x7a2f3c, glow: .25, yaw: -a }); near.box(x - Math.sin(a) * 2.6, Y + 3.9, z - Math.cos(a) * 2.6, 6, 1.6, .9, { color: 0x7a2f3c, glow: .25, yaw: -a });
    if (k % 3) figure(near, K, x, Y + 3.4, z, -a, { s: 1.2, color: GOWN[k % 6], trim: GOLD, glow: .4 });
    K.pool(x, z, 24, .2, [.45, .62, 1]); spots.push(new THREE.Matrix4().makeTranslation(x, Y + 3, z));
  }

  // The lamps in the pods go out in a wave along the terrace, stay out for a while and come back.

  const dims = K.copies(S => { S.drum(0, 0, 0, 6.6, 6.6, .15, { seg: 24, color: 0xffffff, glow: .7 }); S.add(new THREE.TorusGeometry(7, .16, 5, 32).rotateX(PI / 2), { color: 0xffffff, glow: 2.4, at: [0, .3, 0] }); S.add(ico(.5, 1), { color: 0xffffff, glow: 4, at: [2.6, 1.6, 2.4] }); }, spots, { dist: 2600 }), hue = new THREE.Color();
  spots.forEach((_, i) => dims.setColorAt(i, hue.set(BLUE)));

  // ---------- the orrery ----------

  // Six brass rings turn round a lamp for the Sun, high enough to walk under. The inner three turn against the outer three.

  const OZ = HZ + 112, OY = Y + 40, tilt = .3, RINGS = [9, 13.5, 18.5, 23.5, 31, 38], O = new V(X, OY, OZ);
  K.drum(X, Y + 6.2, OZ, 13, 11, 1.6, { seg: 32, color: CREAM, kind: 4 }); K.drum(X, Y + 7.8, OZ, 9, 8, 1.4, { seg: 32, color: NIGHT, gloss: .6 }); K.drum(X, Y + 9.2, OZ, 2.6, .9, 30, { seg: 12, color: 0xa87f3c, gloss: .6, glow: .1 });
  for (const k of [0, 1, 2]) { const a = k / 3 * TAU; K.beam(new V(X + Math.sin(a) * 10, Y + 8, OZ + Math.cos(a) * 10), new V(X, Y + 24, OZ), .9, .9, gold(.2)); }
  const plane = (r, a) => new V(X + Math.sin(a) * r, OY + Math.cos(a) * r * Math.sin(tilt), OZ + Math.cos(a) * r * Math.cos(tilt)), lean = new THREE.Quaternion().setFromAxisAngle(new V(1, 0, 0), -tilt), turn = new THREE.Quaternion(), UP = new V(0, 1, 0);
  const wheels = [RINGS.slice(0, 3), RINGS.slice(3)].map((set, j) => {
    const m = K.part(S => {
      const f = (r, a, h = 0) => new V(Math.sin(a) * r, h, Math.cos(a) * r);
      for (const r of set) { const n = Math.round(r * 1.6); for (let k = 0; k < 64; k++) S.beam(f(r, k / 64 * TAU), f(r, (k + 1) / 64 * TAU), .42, .7, gold(.2)); for (let k = 0; k < n; k++) { const a = k / n * TAU, big = k % 6 === 0; S.beam(f(r - (big ? 1.1 : .5), a, .4), f(r + (big ? 1.1 : .5), a, .4), .18, .2, gold(big ? .7 : .35)); } }
      for (let k = 0; k < (j ? 5 : 3); k++) { const a = k / (j ? 5 : 3) * TAU; S.beam(f(j ? 19.5 : 5, a), f(set[2], a), .4, .5, gold(.2)); }
    });
    m.position.copy(O); return m;
  });

  // The planets carry their own faces: craters, swirls, seas, bands and rings, lit by the lamp in the middle.

  const BODY = [[4.4, 0, 0], [1.3, 1, 9], [1.8, 2, 13.5], [2.1, 3, 18.5], [1.6, 4, 23.5], [4.2, 5, 31], [3.2, 6, 38], [.6, 1, 0]], n = BODY.length, skin = new THREE.SphereGeometry(1, 36, 22).toNonIndexed(), disk = new THREE.RingGeometry(1.35, 2.25, 56, 3).rotateX(-Math.PI / 2 + .35).toNonIndexed(), globe = new THREE.BufferGeometry();
  globe.setAttribute('position', new THREE.Float32BufferAttribute([...skin.attributes.position.array, ...disk.attributes.position.array], 3)); globe.setAttribute('aRing', new THREE.Float32BufferAttribute([...new Array(skin.attributes.position.count).fill(0), ...new Array(disk.attributes.position.count).fill(1)], 1));
  globe.setAttribute('aId', new THREE.InstancedBufferAttribute(new Float32Array(BODY.map(b => b[1])), 1));
  const balls = new THREE.InstancedMesh(globe, new THREE.ShaderMaterial({
    uniforms: { uTime: K.light.uTime, uNight: K.light.uNight, uO: { value: O } }, side: THREE.DoubleSide,
    vertexShader: `attribute float aRing, aId; varying vec3 vP, vN, vW; varying float vR, vI;
      void main() { vP = position; vR = aRing; vI = aId; vec4 w = instanceMatrix * vec4(position * (aRing > .5 && abs(aId - 6.) > .5 ? 0. : 1.), 1.); vW = w.xyz; vN = position; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float uTime, uNight; uniform vec3 uO; varying vec3 vP, vN, vW; varying float vR, vI;
      float h(vec3 p) { p = fract(p * vec3(.1031, .103, .0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
      float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(h(i), h(i + vec3(1, 0, 0)), f.x), mix(h(i + vec3(0, 1, 0)), h(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h(i + vec3(0, 0, 1)), h(i + vec3(1, 0, 1)), f.x), mix(h(i + vec3(0, 1, 1)), h(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
      float fbm(vec3 p) { return .55 * n3(p) + .28 * n3(p * 2.1 + 7.) + .17 * n3(p * 4.3 + 3.); }
      void main() {
        float s = uTime * .25, cs = cos(s), sn = sin(s); vec3 q = vec3(vP.x * cs - vP.z * sn, vP.y, vP.x * sn + vP.z * cs), N = normalize(vN), E = normalize(cameraPosition - vW), L = normalize(uO - vW), c;
        if (vI < .5) { float f = fbm(q * 4. + uTime * .1), m = max(dot(N, E), 0.); gl_FragColor = vec4(mix(vec3(1., .36, .06), vec3(1., .78, .36), f * .7 + m * .4) * mix(.62, 1.15, uNight) * (.7 + .5 * f), 1.); return; }
        if (vR > .5) { float r = length(vP); c = mix(vec3(.72, .58, .38), vec3(.95, .85, .66), n3(vec3(r * 14., 1., 1.))) * (abs(r - 1.86) < .05 ? .12 : 1.); gl_FragColor = vec4(c * .62, 1.); return; }
        float f = fbm(q * 5. + vI * 9.), lat = q.y;
        vec3 rim = vec3(.5, .4, .25);
        if (vI < 1.5) c = mix(vec3(.3, .28, .26), vec3(.72, .68, .62), f);
        else if (vI < 2.5) c = mix(vec3(.85, .6, .3), vec3(1., .88, .62), fbm(vec3(q.x * 2., lat * 7. + q.x, q.z * 2.)));
        else if (vI < 3.5) { float land = smoothstep(.5, .56, fbm(q * 2.6 + 4.)); c = mix(vec3(.02, .14, .5), mix(vec3(.12, .4, .14), vec3(.6, .5, .28), f), land); c = mix(c, vec3(.95), max(smoothstep(.55, .7, fbm(q * vec3(3., 6., 3.) + uTime * .02)), smoothstep(.82, .9, abs(lat)))); rim = vec3(.3, .6, 1.4); }
        else if (vI < 4.5) { c = mix(vec3(.5, .16, .06), vec3(.95, .42, .2), f); c = mix(c, vec3(.95), smoothstep(.86, .9, lat)); }
        else if (vI < 5.5) { float b = lat * 9. + (f - .5) * 1.6; c = mix(vec3(.58, .32, .17), vec3(.97, .85, .68), smoothstep(-.35, .35, sin(b * 1.6))); vec2 d = vec2(atan(q.z, q.x) * 1.1, (lat + .32) * 2.4); c = mix(c, vec3(.8, .22, .1), 1. - smoothstep(.2, .32, length(d))); }
        else c = mix(vec3(.72, .55, .32), vec3(1., .88, .62), .5 + .5 * sin(lat * 15. + f));
        float lit = max(dot(N, L), 0.), edge = pow(max(1. - max(dot(N, E), 0.), 0.), 3.);
        gl_FragColor = vec4(c * (.1 + .85 * smoothstep(0., 1., lit * 1.2)) + rim * edge * (.12 + .5 * lit), 1.);
      }`,
  }), n), m = new THREE.Matrix4();
  balls.frustumCulled = false; balls.userData.noShadow = true; K.group.add(balls);

  // A spark runs along every ring. Gold motes drift through the hall and the guests raise their glasses.

  const few = i => (i * .618) % 1, rare = i => (i * .7549) % 1, lights = [], WAY = r => 1.1 / Math.sqrt(r) / TAU;
  RINGS.forEach((r, i) => { for (let k = 0; k < 7; k++) lights.push({ p: O, to: [r, tilt, WAY(r) * 2.6], mode: 'orbit', phase: i * .23 - k * .055 / Math.sqrt(r), size: 2.4 - k * .25, rgb: [1.7, 1.15, .45].map(v => v * (1 - k / 7)), day: .4 }); });
  lights.push({ p: O, to: [0, 0, 0], rate: .05, size: 34, rgb: [.2, .1, .03], day: .35 });
  for (let i = 0; i < 190; i++) { const a = few(i) * TAU, r = Math.sqrt(rare(i)) * 60; lights.push({ p: new V(X + Math.sin(a) * r, Y + 6 + 24 * few(i * 7) * (1 - r / 90), HZ + Math.cos(a) * r), to: [5, 3.5, 5], rate: .035, phase: rare(i * 3), size: .8, rgb: [1.5, .95, .35], day: .7 }); }
  guests.forEach((p, i) => lights.push({ p, to: [.12, .5, .12], rate: .11, phase: few(i) * .3, size: .75, rgb: [2, 1.5, .8], day: .8 }));
  const drift = motes(K, lights);

  // Constellations stand over the court. Each fades in, holds and gives way to the next.

  const rod = (a, b, w) => { const d = b.clone().sub(a), g = new THREE.BoxGeometry(w, w, d.length()); return g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V(0, 0, 1), d.normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); };
  const FIG = [[[0, 0], [.18, .1], [.36, .08], [.5, .2], [.8, .22], [.84, .02], [.54, -.02], [.5, .2]], [[0, .5], [.2, .2], [.45, .4], [.65, .08], [.9, .36]], [[.1, .6], [.3, .32], [.4, .3], [.5, .28], [.75, .55], [.5, .28], [.7, -.1], [.3, .32], [.2, -.06]], [[0, .2], [.25, .3], [.5, .25], [.7, .05], [.75, -.2], [.6, -.34], [.45, -.25]], [[.5, .7], [.5, .35], [.5, 0], [.5, -.3], [.5, .35], [.15, .42], [.5, .35], [.88, .25]]], sky = [];
  FIG.forEach((fig, i) => { const b0 = i / 5 * TAU + .4, pt = ([u, v]) => { const b = b0 + (u - .5) * 1.5, e = .6 + v * .6; return new V(X + Math.sin(b) * 44 * Math.cos(e), Y + 20 + 40 * Math.sin(e), court + Math.cos(b) * 44 * Math.cos(e)); }, o = { mode: 'breathe', rate: .045, phase: -i / 5 * .8, day: .75 }; fig.forEach((p, k) => { sky.push({ ...o, g: new THREE.OctahedronGeometry(.75 + .35 * few(k + i)), p: pt(p), rgb: [1.3, 1.7, 2.6] }); if (k) sky.push({ ...o, g: rod(pt(fig[k - 1]), pt(p), .16), rgb: [.35, .5, .95] }); }); });
  const chart = slides(K, sky);

  // The main telescope fires a laser guide star. The beam follows the dome.

  const E0 = .8, ray = slides(K, [8, 5, 2.5].map((w, i) => ({ g: new THREE.CylinderGeometry(w * .05, w * .09, 620, 8, 1, true).translate(0, 355, 0).rotateX(Math.PI / 2 - E0), mode: 'breathe', rate: .09, rgb: [[.02, .07, .035], [.04, .16, .08], [.2, .8, .4]][i] })));
  ray.position.copy(eyes[0].c);

  // ---------- arrivals ----------

  K.tube([[X - 379, Z - 52], [X - 240, Z - 52], [X - 160, Z - 44]], 3, { windows: true, color: CREAM });
  const berth = new V();
  for (const [x, z, r, s, c] of [[-222, -150, 28, 1.9, 0xf2ead8], [-150, -226, 24, 1.6, 0x2f3b58], [-262, 48, 24, 1.6, 0x8a2433]]) {
    const y = K.pad(X + x, Z + z, r, { mark: 'ring', paint: GOLD, light: 'amber', n: 18 }); if (x === -150) berth.set(X + x, y, Z + z); else hopper(K, K, X + x, y, Z + z, .6 + x, { s, color: c, trim: GOLD });
    const f = Math.hypot(x, z), q = z > 0 ? [-240, -52] : [o(-2.3, R + 9).x - X, o(-2.3, R + 9).z - Z], L = Math.hypot(q[0] - x, q[1] - z);
    K.tube([[X + x + (q[0] - x) / L * (r + 6), Z + z + (q[1] - z) / L * (r + 6)], [X + q[0], Z + q[1]]], 2, { nodes: f < 0, color: CREAM }); K.pool(X + x, Z + z, r * 2, .7, SOFT);
  }
  for (const [x, z, r, k] of [[0, -66, 90, .5], [0, 62, 160, .34], [M.x - X, -205, 90, .7], [165, -45, 100, .5], [-165, -45, 100, .5], [118, 76, 90, .5], [-118, 76, 90, .5]]) K.pool(X + x, Z + z, r, k, SOFT);
  for (let k = 0; k < 7; k++) { const a = lerp(-1.1, 1.1, k / 6); K.pool(X + Math.sin(a) * 190, HZ + Math.cos(a) * 190, 170, .16, SOFT); }

  N.into(near, { glow: .7, gloss: .3 }); air.mesh();

  // A gold-trimmed hopper brings guests in and leaves without them.

  const ship = K.part(S => hopper(S, K, 0, 0, 0, 0, { s: 1.7, color: 0x2f3b58, trim: GOLD })), smooth = THREE.MathUtils.smootherstep;
  const update = (t, dt, cam, d = 0) => {
    if (d < 3500) {
      BODY.forEach(([s, , r], i) => { const e = i === 7 ? plane(18.5, 2 * 2.1 + t * WAY(18.5) * TAU).add(new V(Math.sin(t * .9) * 3.6, .6, Math.cos(t * .9) * 3.6)) : r ? plane(r, (i - 1) * 2.1 + t * WAY(r) * TAU) : O; balls.setMatrixAt(i, m.makeScale(s, s, s).setPosition(e)); });
      balls.instanceMatrix.needsUpdate = true;
      wheels.forEach((w, j) => w.quaternion.copy(lean).multiply(turn.setFromAxisAngle(UP, t * (j ? -.07 : .16))));
    }
    drift.visible = d < 1500; chart.visible = d < 2500; balls.visible = d < 3500; ray.rotation.y = -domes.yaw(0, t);
    domes.update(t); stroll(t, d);
    for (let i = 0; i < spots.length; i++) { const k = (t / 26 + 1 - i / 11) % 1, on = 1 - smooth(k, .45, .5) + smooth(k, .93, 1); dims.setColorAt(i, hue.set(i % 3 ? BLUE : 0xffc27a).multiplyScalar(.02 + .98 * on)); }
    dims.instanceColor.needsUpdate = true;
    const c = (t + 70) % 90, k = c < 25 ? 1 - smooth(c, 0, 25) : c < 60 ? 0 : smooth(c, 60, 85), way = c < 40 ? 1 : -1;
    ship.position.set(berth.x - 640 * k * k, berth.y + 230 * Math.sqrt(k) * (.3 + .7 * k), berth.z - way * 420 * k * k);
    ship.rotation.y = Math.atan2(way * 640, 420) + (way > 0 ? 0 : 0);
  };
  update(0);
  return { update };
}
