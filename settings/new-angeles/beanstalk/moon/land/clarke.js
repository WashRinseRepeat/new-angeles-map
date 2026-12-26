// Clarke Tower. One slender tower of dark glass stands alone on the plain. Three white blades rise from the ground, twist
// round the shaft and close over a lit glass crown like a bud. A private pad reaches out halfway up. The name is canon;
// the tower and everything round it are INVENTED.
// This file builds its own tube-lev halt. The city's line meets the platform's outer end at [-13199, -4500], east.

import { SITES } from '../layout.js';
import { figure, hopper } from './arena.js';
import { band, garden, halt, haze, panes, rooms, strollers, water } from './tycho.js';

export const site = { ...SITES.clarke, accent: 0xffd49a };

// Heights run as u, a share of TALL. SHAFT and BLADE give radii in meters at u. DECKS are the open garden floors.

const TALL = 430, SHAFT = [[0, 27], [.1, 21], [.35, 16], [.6, 14], [.8, 16], [.92, 22], [1, 28]], BLADE = [[0, 108], [.02, 84], [.05, 60], [.09, 42], [.14, 31], [.35, 19], [.6, 17], [.8, 19.5], [.92, 26], [1, 34], [1.06, 39], [1.12, 36], [1.18, 25], [1.24, 9], [1.27, 3]], DECKS = [[.33, .37], [.62, .66]];

export default function build(K) {
  const { THREE, V, HUE, P, at, rnd, ring, TAU, lerp, face } = K, [X, Z] = K.center, Y = at(X, Z), near = K.near(900), glass = panes(K), homes = rooms(K), glowing = haze(K), G = garden(K), N = garden(K), WARM = 0xffc27a, WHITE = 0x7f7d78, WALK = 0, wx = Math.cos(WALK), wz = Math.sin(WALK), walk = (r, side = 0) => [X + wx * r - wz * side, Z + wz * r + wx * side];
  K.place({
    name: 'Clarke Tower', kicker: 'Residence on the plain', district: site.district, at: new V(X, Y + 235, Z), view: { dist: 780, az: 4, pol: 80 },
    text: [
      'One apartment to a floor, and no window with another window in view.',
      'The residents bought the plain round the tower before they bought the tower. Their gardens hang in two open floors of the shaft, and the crown holds a pool where slow waves climb higher than the swimmers. Hoppers set down on the arm halfway up, so an owner can live here for years and never cross the lobby.',
      'Guests come by the spur line. The doorman knows which of them are expected. He lets the others admire the reflecting pools until the next tram back to the Docklands.',
    ],
  });

  // A smooth curve through a table of [u, r].

  const curve = tab => { const c = new THREE.CatmullRomCurve3(tab.map(([u, r]) => new V(u, r, 0)), false, 'centripetal').getPoints(240); return u => { let i = 1; while (i < c.length - 1 && c[i].x < u) i++; const a = c[i - 1], b = c[i]; return lerp(a.y, b.y, Math.min(1, Math.max(0, (u - a.x) / (b.x - a.x || 1)))); }; };
  // The walk to the halt leaves at bearing WALK, midway between two blades.

  const R = curve(SHAFT), B = curve(BLADE), twist = u => u * 1.5 + WALK + Math.PI / 3, H = u => Y + u * TALL, pt = (r, a, u, dy = 0) => new V(X + Math.cos(a) * r, H(u) + dy, Z + Math.sin(a) * r);
  const skin = (u, a, g = 0) => pt((R(u) + g) * (1 + .09 * Math.cos(3 * (a - twist(u)))), a, u);
  const sheet = (n, m, f, o) => { const pos = [], idx = []; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const p = f(i / n, j / m); pos.push(p.x, p.y, p.z); if (i < n && j < m) { const a = i * (m + 1) + j, b = a + m + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); K.add(g, o); };

  // ---------- shaft ----------

  const parts = [[0, DECKS[0][0]], [DECKS[0][1], DECKS[1][0]], [DECKS[1][1], 1]];
  const FLOOR = 8.4 / TALL, SEG = 21, LAMPS = [0xffc27a, 0xffe2b0, 0xff9f6a, 0xffd0c0, 0xcfe0ff, 0xffb45a, 0xf0c8ff];
  let storey = 0;
  for (const [a, b] of parts) {
    sheet(Math.round((b - a) * 60), 42, (i, j) => skin(lerp(a, b, i), j * TAU, -1.6), { color: 0x141b22, gloss: .6 });
    for (let u = a; u < b - FLOOR * .6; u += FLOOR, storey++) {
      const plant = storey % 9 === 8, y0 = H(u) + .7, y1 = H(u) + 7.6, hue = LAMPS[storey * 3 % 7], at2 = (j, g) => skin(u + FLOOR / 2, j / SEG * TAU, g);

      // Every ninth storey is plant: dark, with upright louvers.

      if (plant) { for (let j = 0; j < 63; j++) { const p = at2(j / 3, .4); p.y = y0 - .7; K.beam(p, p.clone().setY(y1 + .8), .5, 1, { color: 0x3a4046, gloss: .5 }); } continue; }

      // One home to a storey: a deep terrace, a full wall of glass, a rail, and what its owner put outside.

      const shy = storey * 5 % 7 === 0;
      for (let j = 0; j < SEG; j++) homes.pane(at2(j + 1, -.9), at2(j, -.9), y0, y1, { tint: hue, k: shy ? .25 : 1.05 });
      const lip = (g0, g1, dy0, dy1, o, S = K) => { const p = []; for (let j = 0; j < 42; j++) { const [A, B, C, D] = [skin(u, j / 42 * TAU, g0), skin(u, (j + 1) / 42 * TAU, g0), skin(u, (j + 1) / 42 * TAU, g1), skin(u, j / 42 * TAU, g1)]; A.y = B.y = H(u) + dy0; C.y = D.y = H(u) + dy1; for (const q of [A, B, C, A, C, D]) p.push(q.x, q.y, q.z); } S.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)), o); };
      lip(-1.6, 2.2, .7, .7, { color: 0x4f4b44, gloss: 0 }); lip(-1.6, 2.2, -.1, -.1, { color: 0x6a6862, kind: 6, glow: .16, gloss: 0 }); lip(2.2, 2.2, -.1, .7, { color: 0x6f6d68, kind: 6, glow: .14, gloss: 0 }); lip(2.1, 2.1, .8, 2, { color: 0x4f6474, kind: 6, glow: .5, gloss: 0 }, near); lip(2.24, 2.24, .1, .3, { color: hue, glow: .8, kind: 6 });
      for (let k = 0; k < 9; k++) { const c = (k + storey * .37) * SEG / 9, p = at2(c, 1); p.y = H(u) + .7; if (storey % 3 === 0) G.bush(p.x, p.y, p.z, 1.1 + rnd() * .7); else if (storey % 3 === 1 && k % 2) G.palm(p.x, p.y, p.z, 5.4); else if (k % 4 === storey % 4) figure(near, K, p.x, p.y, p.z, face(p.x - X, p.z - Z), { s: 1.2, color: [0xe9e4da, 0xb04a5a, 0x3f6a9a][k % 3], glow: .3 }); else if (k % 3 === 0) near.drum(p.x, p.y, p.z, .3, .3, .5, { seg: 6, color: hue, glow: 3 }); }
    }
    for (const u of [a, b]) { sheet(1, 42, (i, j) => { const p = skin(u, j * TAU, .8); if (!i) { p.x = X; p.z = Z; } return p; }, { color: WHITE, gloss: .4 }); for (const off of [-1.4, .2]) sheet(1, 42, (i, j) => { const p = skin(u, j * TAU, 1); p.y += off + i * 1.1; return p; }, { color: WARM, glow: 2, kind: 6 }); }
  }

  // Lit seams run up the shaft between the blades.

  ring(3, a => { for (let i = 0; i < 60; i++) { const u = i / 60, w = (i + 1) / 60; if (DECKS.some(([p, q]) => w > p && u < q)) continue; K.bar(skin(u, a + twist(u) + Math.PI / 3, .5), skin(w, a + twist(w) + Math.PI / 3, .5), .4, { color: WARM, glow: 1.2, px: 1, kind: 6 }); } });

  // The garden floors: the shaft narrows to its core behind clear glass, with trees all round.

  for (const [a, b] of DECKS) {
    sheet(1, 20, (i, j) => pt(5.5, j * TAU, lerp(a, b, i)), { color: 0xffd9a4, glow: .75 });
    glass.grid(3, 42, (i, j) => skin(lerp(a, b, i), j * TAU, -.4), 0xd8ff9a, 2);
    for (let i = 0; i < 16; i++) { const t = i / 16 * TAU, p = pt(R(a) - 4, t, a, 1); if (i % 2) G.tree(p.x, p.y, p.z, 9 + rnd() * 4, [0x6fbf4a, 0x9fd860, 0xf0a8b8]); else G.fern(p.x, p.y, p.z, 3.4); }
  }

  // ---------- blades and crown ----------

  // Each blade is a tapered bar, deep at the root and thin at the tip, with a light line down both edges.

  const TOP = 1.27, rows = 84;
  ring(3, a => {
    const q = (u, out, w) => { const t = a + twist(Math.min(u, 1.1)), r = B(u) + out, d = w / Math.max(r, 2); return pt(r, t + d, u, u === 0 ? -3 : 0); }, deep = u => lerp(9, 1.2, Math.min(1, u / TOP) ** .7), wide = u => lerp(5, 1, u / TOP), U = i => TOP * (i / rows) ** 1.35;
    const C = [[0, -1], [1, -1], [1, 1], [0, 1], [0, -1]];
    sheet(rows, 4, (i, j) => { const u = U(i * rows), [o, s] = C[Math.round(j * 4)]; return q(u, o * deep(u), s * wide(u)); }, { color: WHITE, gloss: .35, kind: 6, glow: .12 });
    for (const s of [-1, 1]) for (let i = 0; i < rows; i += 1) { const u = U(i), w = U(i + 1); K.bar(q(u, deep(u) + .1, s * wide(u)), q(w, deep(w) + .1, s * wide(w)), .3, { color: 0xffe2b8, glow: 1.1, px: .9, kind: 6 }); }
    const f = q(0, 4, 0); K.drum(f.x, at(f.x, f.z) - 1, f.z, 13, 10, 3.2, { seg: 20, color: WHITE, kind: 4 }); K.pool(f.x, f.z, 46, .7, [1, .82, .55]);
    K.beacon(q(TOP, 0, 0).add(new V(0, 2, 0)), HUE.white, { size: 2, mode: 'pulse', rate: .2 });
  });

  const tide = water(K);

  // The crown: a glass drop with a garden, a pool and a tall lamp of rings inside.

  const drop = v => [lerp(1, 1.215, v), 29.5 * Math.pow(Math.max(0, 1 - v * v), .62) * (1 + .22 * Math.sin(Math.PI * Math.min(1, v * 1.5)))];
  glass.grid(16, 48, (v, j) => { const [u, r] = drop(v); return pt(Math.max(r, .05), j * TAU, u, .8); }, 0xffd090, 3.6);
  ring(15, a => { for (let i = 0; i < 12; i++) { const [u, r] = drop(i / 12), [w, s] = drop((i + 1) / 12); K.bar(pt(r + .1, a, u, .8), pt(Math.max(s, .1) + .1, a, w, .8), .28, { color: 0xfff2dc, kind: 6, glow: .9, gloss: .5 }); } });
  { const y = H(1) + 1.2; K.drum(X, y, Z, 27, 27, .9, { seg: 40, color: 0x55703a }); K.drum(X, y + .5, Z, 17, 17, 1.2, { seg: 36, color: 0xece4d2 }); tide.disc(X, y + 1.4, Z, 16.2, { tint: 0x2cc0d0, k: 1.2, swell: 1.5 });
    for (let i = 0; i < 9; i++) { const r = 11 * Math.sin(Math.PI * (i + 1) / 10) + 1; K.add(new THREE.CylinderGeometry(r, r * .9, 1.6, 28, 1, true), { color: 0xffdca0, glow: 1.8, at: [X, y + 18 + i * 6, Z] }); }
    K.bar(new V(X, y + 2, Z), new V(X, y + 78, Z), .5, { color: 0xfff0d0, glow: 2, kind: 6 });
    for (let i = 0; i < 22; i++) { const a = i / 22 * TAU, r = 21 + (i % 2) * 2.5; (i % 2 ? G.palm : G.tree)(X + Math.cos(a) * r, y + .9, Z + Math.sin(a) * r, 11 + rnd() * 7); }
    ring(9, a => figure(near, K, X + Math.cos(a) * 18.6, y + .9, Z + Math.sin(a) * 18.6, rnd() * TAU, { color: WHITE, trim: WARM })); }

  // ---------- pad ----------

  // The arm leaves the shaft between two blades and tapers to a hanging disc.

  const PU = .5, pa = twist(PU) + Math.PI / 3 - TAU / 3, dir = new V(Math.cos(pa), 0, Math.sin(pa)), out = (r, dy = 0) => new V(X, H(PU) + dy, Z).addScaledVector(dir, r), hub = out(66);
  sheet(8, 4, (i, j) => { const w = lerp(4.6, 2.2, i), h = lerp(9, 1.6, i ** .7), c = [[-1, 0], [1, 0], [1, -1], [-1, -1], [-1, 0]][Math.round(j * 4)]; return out(lerp(12, 58, i), c[1] * h - .3).add(new V(-dir.z * w * c[0], 0, dir.x * w * c[0])); }, { color: WHITE, gloss: .4 });
  for (const e of [-1, 1]) { K.beam(out(13, .2).add(new V(-dir.z * 4.4 * e, 0, dir.x * 4.4 * e)), out(52, .2).add(new V(-dir.z * 2.6 * e, 0, dir.x * 2.6 * e)), .3, .5, { color: WARM, glow: 2.2, kind: 6 }); K.bar(skin(PU + .12, pa, .5), out(56).add(new V(-dir.z * 9 * e, 0, dir.x * 9 * e)), .22, { color: 0xdfe6ea, px: 1 }); }
  const deck = K.pad(hub.x, hub.z, 17, { y: hub.y - .2, light: 'emerald', mark: 'h', n: 22 });
  K.drum(hub.x, hub.y - 5.4, hub.z, 5, 16.8, 5.2, { seg: 28, color: WHITE, gloss: .4 }); K.drum(hub.x, hub.y - 1.4, hub.z, 16.6, 17.4, .5, { seg: 28, open: true, color: 0x9affc4, glow: 2.4, kind: 6 });

  // ---------- foot ----------

  // A low glass skirt over the lobby garden, and a black mirror court inlaid with light.

  const SK = 70;
  K.glass(X, Z, SK, { h: .4, ribs: 24, rings: 2, tint: WARM, glow: 3, ribGlow: .8, collar: 3.4, win: .8, pierce: [[X, Z, 24]] });
  K.drum(X, Y - .5, Z, SK * .99, SK * .99, 1.4, { seg: 44, color: 0x3f4f2c }); K.pool(X, Z, 120, 1.6, [1, .82, .5]);
  band(K, THREE, X, Z, 30, 40, 0, TAU, Y + .4, Y + 1.4, { color: 0xffdca8, glow: .5 }, 40);
  for (let i = 0; i < 54; i++) { const a = i * 2.39996, r = 43 + rnd() * 20, h = 28 * Math.sqrt(1 - (r / SK) ** 2) * .8, x = X + Math.cos(a) * r, z = Z + Math.sin(a) * r; if (i % 3 === 0) G.palm(x, Y + .9, z, h); else if (i % 3 === 1) G.tree(x, Y + .9, z, h * .85); else G.bush(x, Y + .9, z, 2.6); }
  band(K, THREE, X, Z, SK + 3, 136, 0, TAU, Y - 3, Y + .9, { color: 0x0d1015, gloss: .15 }, 64);
  for (const [r, w] of [[136.1, .5], [118, .35], [96, .35]]) band(K, THREE, X, Z, r, r + w, 0, TAU, Y + .6, Y + 1.15, { color: 0xffd9a0, glow: 1.8, kind: 6 }, 64);
  ring(48, (a, i) => { if (i % 8 < 5) K.beam(new V(X + Math.cos(a) * 76, Y + 1, Z + Math.sin(a) * 76), new V(X + Math.cos(a) * (i % 2 ? 95 : 117), Y + 1, Z + Math.sin(a) * (i % 2 ? 95 : 117)), .35, .3, { color: 0xffcf90, glow: 1.2, kind: 6 }); });
  // Six shallow pools lie round the court. Their black water mirrors the lit shaft.

  const lake = water(K, { tower: [X, Y, Z, 17, TALL, 34] }), INK = 0x0a1c24;
  for (const [a0, a1] of [[.27, .84], [1.26, 2.02], [2.12, 2.9], [3.38, 4.16], [4.26, 5.02], [5.44, 6.01]]) {
    lake.sheet(24, 5, (u, v) => { const a = lerp(a0, a1, u), r = lerp(84, 131, v); return new V(X + Math.cos(a) * r, Y + 1.72, Z + Math.sin(a) * r); }, { tint: INK, k: 1.6 });
    for (const [r0, r1] of [[82.6, 84], [131, 132.4]]) band(K, THREE, X, Z, r0, r1, a0 - .01, a1 + .01, Y - .5, Y + 2, { color: 0x8f8b80, kind: 4 }, 18);
    for (const a of [a0, a1]) K.beam(new V(X + Math.cos(a) * 83, Y + 1.2, Z + Math.sin(a) * 83), new V(X + Math.cos(a) * 132, Y + 1.2, Z + Math.sin(a) * 132), 1.4, 1.6, { color: 0x8f8b80, kind: 4 });
    band(K, THREE, X, Z, 84.05, 84.25, a0, a1, Y + 1.74, Y + 1.95, { color: 0xffcf90, glow: 2 }, 18); band(K, THREE, X, Z, 130.8, 130.98, a0, a1, Y + 1.74, Y + 1.95, { color: 0xffcf90, glow: 2 }, 18);
    for (let i = 0; i < 3; i++) { const a = lerp(a0, a1, (i + .5) / 3), r = 96 + i % 2 * 22, x = X + Math.cos(a) * r, z = Z + Math.sin(a) * r; near.drum(x, Y + 1.7, z, 1.1, .3, 1.2, { seg: 10, color: 0x8f8b80 }); glowing.grid(10, 5, (u, v) => new V(x + Math.cos(u * TAU) * (.3 + 3 * v * v), Y + 2.8 + 11 * Math.sin(v * 2.5), z + Math.sin(u * TAU) * (.3 + 3 * v * v)), 0xffd9a0, (u, v) => .5 * (1 - v), { soft: .6, beat: [i / 3 + a, .22, .6] }); }
    band(near, THREE, X, Z, 133.4, 135.6, a0, a1, Y + .6, Y + 2.6, { color: 0x3c4c30, gloss: 0 }, 18); band(near, THREE, X, Z, 133.2, 133.35, a0, a1, Y + .9, Y + 1.2, { color: 0xffcf90, glow: 1.6 }, 18);
  }

  // Paving inlaid with a star of brass, for whoever waits here.

  ring(36, (a, i) => { if (i % 6 === 0) return; near.beam(new V(X + Math.cos(a) * 74, Y + 1, Z + Math.sin(a) * 74), new V(X + Math.cos(a + .1) * 82, Y + 1, Z + Math.sin(a + .1) * 82), .3, .16, { color: 0xc99a4a, gloss: .8, glow: .3 }); near.beam(new V(X + Math.cos(a) * 74, Y + 1, Z + Math.sin(a) * 74), new V(X + Math.cos(a - .1) * 82, Y + 1, Z + Math.sin(a - .1) * 82), .3, .16, { color: 0xc99a4a, gloss: .8, glow: .3 }); });

  // The entrance: a canopy on two blades, a carpet beside the tube, the doorman, and guests he has not let in.

  {
    const q = (r, s, h) => { const [x, z] = walk(r, s); return new V(x, Y + h, z); }, yaw = face(wx, wz);
    for (const e of [-1, 1]) { K.beam(q(SK + 8, e * 13, 10.6), q(106, e * 9, 12.4), 9, .8, { color: WHITE, gloss: .4 }); K.beam(q(SK + 8, e * 17.4, 10.4), q(106, e * 13.4, 12.2), .4, .6, { color: WARM, glow: 2.4 }); K.beam(q(98, e * 13, .5), q(96, e * 11.6, 11.6), .8, 1.6, { color: WHITE }); for (let i = 0; i < 12; i++) { const p = q(80 + i * 2.2, e * (13.4 - i * .3), 10 + i * .13); near.box(p.x, p.y, p.z, .5, .3, .5, { color: 0xffe8c0, glow: 4 }); } }
    K.beam(q(SK + 6, 10, 1.06), q(136, 10, 1.06), 5, .14, { color: 0x7a1f2c }); for (const e of [-2.6, 2.6]) K.beam(q(SK + 6, 10 + e, 1.1), q(136, 10 + e, 1.1), .2, .2, { color: 0xe0ad58, glow: 1 });
    for (let i = 0; i < 8; i++) for (const e of [-3.4, 3.4]) { const p = q(88 + i * 6, 10 + e, .9); near.drum(p.x, p.y, p.z, .35, .1, 1.5, { seg: 8, color: 0xe0ad58, gloss: .8, glow: .3 }); if (i) near.beam(p.clone().add(new V(0, 1.2, 0)), q(82 + i * 6, 10 + e, 2.1), .08, .14, { color: 0x7a1f2c }); }
    const m = q(86, 7.6, 1); figure(near, K, m.x, m.y, m.z, yaw, { s: 1.35, color: 0x1f2c4a, trim: 0xffd070, glow: .5 }); near.drum(m.x, m.y + 2.6, m.z, .3, .3, .5, { seg: 10, color: 0x7a1f2c });
    const COATS = [0xe9e4da, 0xb04a5a, 0x3f6a9a, 0xd8a040, 0x2f8f78]; for (let i = 0; i < 9; i++) { const p = q(100 + i * 3.6 + rnd() * 2, 8.6 + rnd() * 3, 1); figure(near, K, p.x, p.y, p.z, yaw + Math.PI + (rnd() - .5) * 1.6, { s: 1.25, color: COATS[i % 5], trim: 0xffe9b0, glow: .3 }); if (i % 3 === 0) near.box(p.x + 1, p.y, p.z + .4, .8, 1, .4, { color: 0x5a3a2a }); }
    const [hx, hz] = walk(196, 48), T = K.pad(hx, hz, 15, { light: 'white', mark: 'ring' }); hopper(K, K, hx, T + .2, hz, yaw + 2.4, { s: 1.5, color: 0x1d2228, trim: 0xe0ad58 }); K.pool(hx, hz, 34, .8); figure(near, K, hx - 8, T + .1, hz - 5, yaw, { s: 1.35, color: 0x2b2f36, trim: 0xffd070, glow: .5 });
  }
  band(K, THREE, X, Z, 139, 149, WALK + .16, TAU + WALK - .16, Y - 4, Y + 1.2, { color: 0xb9b3a6, kind: 2 }, 60); band(K, THREE, X, Z, 149.1, 149.4, WALK + .16, TAU + WALK - .16, Y + .5, Y + .9, { color: 0xffb0a0, glow: 1.4, kind: 6 }, 60);
  for (let i = 0; i < 230; i++) { const a = WALK + lerp(.18, TAU - .18, rnd()), r = 140 + rnd() * 8; N.lunar(X + Math.cos(a) * r, Y + 1.1, Z + Math.sin(a) * r, 2.6 + rnd() * 3.6); }
  ring(10, a => K.pool(X + Math.cos(a) * 146, Z + Math.sin(a) * 146, 48, .65, [1, .72, .56]));

  // A glazed walk with lamps leads from the tube-lev halt over the court, through a white portal.

  halt(K, ...walk(278), face(wx, wz), WARM);
  K.tube([walk(254), walk(SK + 12)], 3.2, { windows: true, nodes: false, bandColor: WARM }); { const [x, z] = walk(SK + 5); K.lock(x, z, face(wx, wz), { s: 1.6, y: Y + .6 }); }
  for (let i = 0; i < 6; i++) for (const e of [-1, 1]) { const [x, z] = walk(160 + i * 17, e * 12); K.bar(P(x, 0, z), P(x, 5, z), .18); K.beacon(P(x, 5.4, z), 0xffd9a0, { size: .7 }); if (i % 2) K.pool(x, z, 24, .8); }
  const post = (side, y) => { const [x, z] = walk(154, side); return new V(x, Y + y, z); };
  for (const e of [-1, 1]) K.beam(post(e * 17, -2), post(e * 14, 15), 2, 2, { color: WHITE }); K.beam(post(-16, 15), post(16, 15), 2.4, 2, { color: WHITE });
  { const [x, z] = walk(155.4); K.letters('CLARKE', { at: new V(x, Y + 19.2, z), yaw: face(wx, wz), size: 5, mode: 'lit', color: 0xffe9c8, track: .2 }); }

  // Staff and plant to the west: small plascrete domes, a tank row and a service pad.

  const crew = [[-196, -40, 20], [-232, -8, 15], [-200, 26, 13]].map(([x, z, r]) => K.dome(X + x, Z + z, r, { type: 'rib', ring: 1, win: .9, locks: 1 }));
  K.tube([[crew[0].x + 19, crew[0].z + 4], [X - SK - 4, Z - 6]], 2.2, { nodes: false }); K.tube(crew.map(c => [c.x, c.z]), 1.9, { nodes: false });
  for (let i = 0; i < 5; i++) { const x = X - 178 + i * 11, z = Z - 88 - i * 4; K.drum(x, at(x, z) - 1, z, 4.4, 4.4, 9, { seg: 16, color: HUE.crete, kind: 4 }); K.drum(x, at(x, z) + 8, z, 4.4, 1, 1.6, { seg: 16, color: HUE.foil }); }
  { const x = X - 226, z = Z - 82, T = K.pad(x, z, 17, { light: 'ruby', mark: 'cross' }); hopper(K, K, x, T + .25, z, 2.2, { s: 1.1, color: HUE.patch }); K.pool(x, z, 34, .8, [1, .7, .6]); K.pool(X - 205, Z - 6, 60, .9); }

  N.into(K, { glow: .6, gloss: .2 });
  // The crown carries a soft halo, so the tower reads as a torch from far off.

  for (const [q, k] of [[16, .16], [30, .055], [46, .03], [64, .018], [84, .011], [106, .007]]) glowing.grid(24, 14, (u, v) => new V(X + Math.cos(u * TAU) * Math.sin(v * Math.PI) * q, H(1.1) + Math.cos(v * Math.PI) * q * 1.35, Z + Math.sin(u * TAU) * Math.sin(v * Math.PI) * q), 0xffb866, () => k, { soft: 1, beat: [0, .1, .25] });
  K.beacon(new V(X, H(1.1), Z), 0xffd090, { size: 5 });

  // A ring of villas under garden domes stands out on the plain, each with its own path, lamps and hopper pad.

  const VILLA = Array.from({ length: 13 }, (_, i) => WALK + .42 + i * (TAU - .84) / 12).filter(a => Math.abs(Math.atan2(Math.sin(a - Math.PI), Math.cos(a - Math.PI))) > .42);
  VILLA.forEach((a, i) => {
    const d = 262 + (i * 7 % 5) * 17, c = Math.cos(a), s = Math.sin(a), x = X + c * d, z = Z + s * d, r = 17 + i * 5 % 7, y = at(x, z), yaw = face(-c, -s), g = v => rnd() * v - v / 2;
    K.glass(x, z, r, { h: .52, ribs: 12, rings: 1, tint: i % 3 ? WARM : 0xb8f0c8, glow: 1.1, ribGlow: .5, collar: 2.4, win: .8 }); K.drum(x, y - .4, z, r * .98, r * .98, 1, { seg: 28, color: 0x46582f, glow: .08 });
    for (const [w, h, e, o] of [[r * .8, 3.4, r * .5, 0], [r * .5, 3, r * .42, 3.4]]) { K.box(x, y + .6 + o, z, w, h, e, { yaw, color: WHITE, gloss: .3, glow: .08 }); K.box(x - c * (e / 2 + .1), y + 1.3 + o, z - s * (e / 2 + .1), w * .84, h * .6, .2, { yaw, color: LAMPS[i % 7], glow: 1.1 }); K.box(x, y + .6 + o + h, z, w + 1.4, .35, e + 1.6, { yaw, color: 0x3a3632 }); }
    for (let k = 0; k < 9; k++) { const b = k / 9 * TAU + i, q = r * (.66 + rnd() * .14), tx = x + Math.cos(b) * q, tz = z + Math.sin(b) * q; if (k % 3) G.tree(tx, y + .6, tz, r * .3); else G.bush(tx, y + .6, tz, 1.8); }
    K.pool(x, z, r * 1.9, .6, [1, .78, .5]); K.lock(x - c * (r + 1.5), z - s * (r + 1.5), yaw, { s: .9 });
    for (let k = 0, n = Math.floor((d - r - 156) / 9); k < n; k++) { const q = 152 + k * 9; for (const e of [-3, 3]) { const lx = X + c * q - s * e, lz = Z + s * q + c * e; K.bar(P(lx, 0, lz), P(lx, 1.2, lz), .2, { color: 0xffd9a0, glow: 1.6, px: .8 }); } K.box(X + c * q, at(X + c * q, Z + s * q) - .3, Z + s * q, 4.4, .5, 7, { yaw, color: 0x6d6a64, kind: 2 }); }
    if (i % 2 === 0) { const e = r + 20, px = x - s * e + c * 6, pz = z + c * e + s * 6, T = K.pad(px, pz, 9, { light: i % 4 ? 'emerald' : 'white', mark: 'ring', n: 10 }); if (i % 4 === 0) hopper(K, K, px, T + .2, pz, rnd() * 6, { s: .9, color: [0xe6e2d8, 0x7a1f2c, 0x1d2228][i % 3], trim: 0xe0ad58 }); K.pool(px, pz, 22, .5); }
  });
  G.into(K);
  glass.mesh(); homes.mesh(); glowing.mesh(); lake.mesh(); tide.mesh();

  // ---------- motion ----------

  // Lift cars climb the seams. A resident's hopper comes in, waits on the pad and leaves.

  const PULSES = 48, pulses = K.copies(S => S.add(new THREE.CapsuleGeometry(.55, 5, 3, 6), { color: 0xffffff, glow: 3 }), Array.from({ length: PULSES }, () => new THREE.Matrix4()), { moving: true }), warm = new THREE.Color(), track = Array.from({ length: 3 }, (_, i) => Array.from({ length: 121 }, (_, n) => { const u = TOP * n / 120, a = i * TAU / 3, p = pt(B(u) + lerp(9, 1.2, Math.min(1, u / TOP) ** .7) + .6, a + twist(Math.min(u, 1.1)), u); return p; })), spot = new V();
  const people = strollers(K, [...Array.from({ length: 6 }, (_, i) => ({ at: Array.from({ length: 7 }, (_, k) => { const a = i * 1.05 + .3 + k * .09; return new V(X + Math.cos(a) * 78, Y + 1, Z + Math.sin(a) * 78); }), v: 1, phase: i * .4, color: [0xe9e4da, 0xb04a5a, 0x3f6a9a][i % 3] })), { at: [walk(90, 10), walk(130, 10)].map(([x, z]) => new V(x, Y + 1.1, z)), v: 1.2, color: 0xd8a040 }], { s: 1.25 });
  const CARS = 3, blank = Array.from({ length: CARS }, () => new THREE.Matrix4()), m4 = new THREE.Matrix4(), cars = K.copies(S => S.add(new THREE.CapsuleGeometry(1.5, 3, 3, 10), { color: 0xfff0d0, glow: 2.6 }), blank, { moving: true });
  const ship = K.part(S => hopper(S, K, 0, 0, 0, 0, { s: 1.5, color: 0x23282f, trim: WARM })), far = new V(700, 260, 420), smooth = THREE.MathUtils.smootherstep;

  // Four guests' hoppers circle in from the plain, one behind the other, and climb away again past the crown.

  const GUESTS = 4, guests = K.copies(S => { hopper(S, K, 0, 0, 0, 0, { s: 1.4, color: 0xd8d4ca, trim: WARM }); S.add(new THREE.IcosahedronGeometry(.9, 0), { color: 0xffe2b0, glow: 4, at: [0, 1, 9] }); }, Array.from({ length: GUESTS }, () => new THREE.Matrix4()), { moving: true }), gp = new V(), gq = new V(), turn = new THREE.Matrix4();
  const lane = (k, o) => { const a = k * TAU * 1.25 + .9, r = lerp(170, 640, (2 * k - 1) ** 2); return o.set(X + Math.cos(a) * r, Y + 60 + 330 * k * k + 120 * (1 - k) ** 2, Z + Math.sin(a) * r); };
  return {
    update(t, dt, cam, d) {
      const on = d < 5000; cars.visible = ship.visible = guests.visible = on; people(t, d);

      // A pulse of light climbs the three blades every twelve seconds and fades out at the tip.

      const head = t / 12 % 1 * 1.25;
      for (let i = 0; i < PULSES; i++) { const n = Math.floor(i / 3), u = Math.max(0, head - n * .012), x = Math.min(119.99, u * 120), k = Math.floor(x), T = track[i % 3], g = 1 - n / 16; spot.lerpVectors(T[k], T[k + 1], x - k); pulses.setMatrixAt(i, m4.makeScale(1 + d / 1600, 1, 1 + d / 1600).setPosition(spot)); pulses.setColorAt(i, warm.setRGB(1, .74, .42).multiplyScalar(u > 0 && u < 1 ? g * g : 0)); }
      pulses.instanceMatrix.needsUpdate = pulses.instanceColor.needsUpdate = true;
      if (!on) return;
      for (let i = 0; i < CARS; i++) { const k = (t / (46 + i * 9) + i * .37) % 2, u = lerp(.02, .97, smooth(k > 1 ? 2 - k : k, 0, 1)), p = skin(u, i * TAU / 3 + twist(u) + Math.PI / 3, 1.4); cars.setMatrixAt(i, m4.makeTranslation(p.x, p.y, p.z)); }
      cars.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < GUESTS; i++) { const k = (t / 96 + i / GUESTS) % 1; lane(k, gp); lane(Math.min(1.01, k + .01), gq); const e = Math.min(1, 8 * k, 8 * (1 - k)); guests.setMatrixAt(i, turn.makeRotationY(Math.atan2(gq.x - gp.x, gq.z - gp.z)).scale(gq.set(e, e, e)).setPosition(gp)); }
      guests.instanceMatrix.needsUpdate = true;
      const c = t % 90, k = c < 25 ? 1 - smooth(c, 0, 25) : c < 60 ? 0 : smooth(c, 60, 85), way = c < 40 ? 1 : -1;
      ship.position.set(hub.x + far.x * k * k, deck + .25 + far.y * Math.sqrt(k) * (.3 + .7 * k), hub.z + way * far.z * k * k);
      ship.rotation.y = -Math.atan2(-far.x, way * far.z) + (way > 0 ? Math.PI : 0);
    },
  };
}
