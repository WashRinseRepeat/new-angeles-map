// Peakworks: an ice drillers' camp on the central peak of the great crater. Terraces step up the north slope to two
// derricks, an inclined railway climbs to a beacon mast on the summit, and tankers drive a lamp-lit haul road under the
// tube-lev to four rigs on the crater floor. Place, shapes, names and text are INVENTED.
//
// The floor lies in shadow in both light modes, so lamps carry the camp: floodlit walls, the railway's string of lamps,
// the rigs and the tankers' headlights.

import { SITES } from '../layout.js';
import { hopper, rover } from './arena.js';
import { effects } from './docklands.js';
import { GRIME, OCHRE, embers, figure, haze, heap, train } from './melange.js';
import { flood } from './monswolff.js';

export const site = { ...SITES.peakworks, accent: OCHRE };

const WARM = 0xffc27a, FROST = 0x93a5af, RUST = 0x7a4a30, PATCH = 0xa1917a, POOL = [1, .7, .4];

// The haul road from the yard at the camp's foot, under the tube-lev and along its left side.

const ROAD = [[6318, -915], [6400, -942], [6520, -935], [6680, -905], [6845, -880], [6960, -770], [7050, -590], [7128, -370], [7205, -130], [7270, 90], [7330, 300], [7378, 420]];

// The rigs on the floor, and the way each one's cabin faces.

const RIGS = [[6985, -905, 1.1], [7205, -430, 1.5], [7010, 150, -1.6], [7418, 285, 1.5]];

// The terraces from the lowest up, then the landing deck east of the railway: the ends of the front edge, its bow downhill, the depth and the deck's height.

const DECKS = [{ x0: 6085, x1: 6262, z: -806, bow: 16, d: 52, y: -141 }, { x0: 6062, x1: 6240, z: -725, bow: 13, d: 46, y: -100 }, { x0: 6074, x1: 6214, z: -640, bow: 9, d: 48, y: -66 }, { x0: 6272, x1: 6336, z: -768, bow: 5, d: 44, y: -128 }];

// The highest ground of the peak.

const summit = at => { let best = null; for (let x = 6110; x <= 6250; x += 5) for (let z = -480; z <= -320; z += 5) { const y = at(x, z); if (!best || y > best.y) best = { x, y, z }; } return best; };

export default async function build(K) {
  const { THREE, V, HUE, P, at, rnd, lerp, TAU, rest } = K, near = K.near(1150), beam = { color: HUE.iron, gloss: .4 };
  const smooth = THREE.MathUtils.smoothstep;

  K.place({
    name: 'Peakworks', kicker: 'Ice drilling camp', district: site.district, at: new V(6165, 235, -430), look: new V(6200, -45, -610),
    view: { get dist() { return innerWidth < innerHeight ? 1050 : 640; }, az: 197, pol: 72 },
    text: [
      'Peakworks is a drilling camp on the central peak of the great crater. The rock here holds a little ice, and two derricks on the slope and four rigs on the crater floor drill for it around the clock. The crews live on three terraces cut into the north side, in cabins patched with whatever the last supply run brought. Now and then a bore blows off, and a plume of ice crystals rises over the lamps and falls back slowly.',
      'An inclined railway climbs from the yard to the beacon on the summit. It was built to carry pipe, but drillers coming off shift ride it to the top because the peak catches the sun while the camp below stays dark. Tankers haul the meltwater across the crater floor and pass under the tube-lev on the way. Their drivers know the timetable and race the cars to the crossing. They have never won.',
    ],
  });

  // ---------- terraces ----------

  // A point on deck k: u from its west end to its east end, v from the front edge to the back.

  const on = (k, u, v = 0, h = 0) => { const { x0, x1, z, bow, d, y } = DECKS[k]; return new V(lerp(x0, x1, u), y + h, z - bow * (1 - (u * 2 - 1) ** 2) + v * d); };
  const quad = (S, a, b, c, d, o) => { S.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([a, b, c, a, c, d].flatMap(p => [p.x, p.y, p.z]), 3)), o); };
  for (const [k, D] of DECKS.entries()) {
    const n = k < 3 ? 10 : 4, foot = p => new V(p.x, Math.min(at(p.x, p.z), D.y) - 4, p.z), wall = { color: PATCH, kind: 5, gloss: .05 };
    for (let i = 0; i < n; i++) {
      const a = on(k, i / n), b = on(k, (i + 1) / n), a1 = on(k, i / n, 1), b1 = on(k, (i + 1) / n, 1), fa = foot(a), fb = foot(b);

      // The wall leans out at its foot, and lamps under the deck's lip light it from above.

      fa.z -= (a.y - fa.y) * .16; fb.z -= (b.y - fb.y) * .16;
      const m = [a.clone().lerp(fa, .5), b.clone().lerp(fb, .5)];
      for (const [p, q, r, s, g0, g1] of [[a, b, m[1], m[0], .5, .2], [m[0], m[1], fb, fa, .2, .05]]) {
        quad(K, p, q, r, s, wall);
        const g = K.parts.at(-1), l = g.attributes.aLook, y = g.attributes.position;
        for (let j = 0; j < l.count; j++) l.setY(j, Math.abs(y.getY(j) - (j === 0 || j === 1 || j === 3 ? p.y : r.y)) < 9 && (j === 0 || j === 1 || j === 3) ? g0 : g1);
      }
      quad(K, a, a1, b1, b, { color: 0x6a645a, kind: 5, gloss: .05, glow: .07 });
      K.beam(a.clone().add(new V(0, -.7, -.5)), b.clone().add(new V(0, -.7, -.5)), 1.4, 1.8, { color: i % 3 === 1 ? OCHRE : GRIME, kind: 2 });
      K.beam(a.clone().add(new V(0, -2, -.8)), b.clone().add(new V(0, -2, -.8)), .5, .35, { color: WARM, glow: 2.4 });
      const c = a.clone().lerp(b, .5), t = foot(c), out = (c.y - t.y) * .16;
      K.beam(new V(c.x, c.y - 2, c.z - .6), new V(t.x, t.y, t.z - out - 1.6), 2.2, 3, { color: GRIME, kind: 5, glow: .1 });
      near.bar(a.clone().add(new V(0, 1.2, 0)), b.clone().add(new V(0, 1.2, 0)), .07, { ...beam, seg: 4 }).bar(a, a.clone().add(new V(0, 1.2, 0)), .07, { ...beam, seg: 4 });
    }
    for (const u of [0, 1]) { const a = on(k, u), b = on(k, u, 1), fa = foot(a); fa.z -= (a.y - fa.y) * .16; quad(K, a, b, foot(b), fa, { ...wall, glow: .08 }); }
    for (const u of [.12, .37, .62, .87]) { const p = on(k, u, -.25); K.pool(p.x, p.z - 8, 46, k < 3 ? .6 : .3, POOL); }
  }
  await rest();

  // Stairs zigzag from deck to deck along the walls.

  for (const [k, u0, u1] of [[0, .1, .3], [1, .12, .3]]) {
    const a = on(k, u0, .97, 0), b = on(k + 1, u1, 0, 0); b.z -= 2.4; a.z = Math.min(a.z, b.z - 4);
    const mid = new V(b.x + 20, (a.y + b.y) / 2, (a.z + b.z) / 2 - 1);
    for (const [p, q] of [[a, mid], [mid, b]]) { K.beam(p, q, 2.4, .5, { color: OCHRE, kind: 2, glow: .25 }); for (const e of [-1.1, 1.1]) near.bar(p.clone().add(new V(0, 1.4, e)), q.clone().add(new V(0, 1.4, e)), .08, { ...beam, seg: 4 }); }
    K.box(mid.x, mid.y - .4, mid.z, 5, .6, 4, { color: GRIME, kind: 2 }).bar(new V(mid.x, Math.min(at(mid.x, mid.z), mid.y - 2) - 1, mid.z), mid, .5, beam);
    K.beacon(mid.clone().add(new V(0, 3, 0)), WARM, { size: .8 });
  }

  // ---------- the camp ----------

  const yawAt = (k, u) => { const a = on(k, u - .02), b = on(k, u + .02); return K.face(-(a.z - b.z), -(b.x - a.x)); };

  // A bunk cabin on a deck: a patched can on cradles with an end door, a tank and a lamp.

  const cabin = (k, u, v, L, color, level = 0) => {
    const c = on(k, u, v, 4.4 + level * 7.6), t = yawAt(k, u), d = new V(Math.cos(t), 0, Math.sin(t)), a = c.clone().addScaledVector(d, -L / 2), b = c.clone().addScaledVector(d, L / 2);
    K.can(a, b, { r: 3.5, color, ring: GRIME, light: 1.7 });
    for (const p of [a, b]) K.bar(p, p.clone().addScaledVector(d, p === a ? -.8 : .8), 2.9, { color: GRIME, seg: 12, open: false });
    for (const e of [.2, .8]) { const p = a.clone().lerp(b, e); K.box(p.x, p.y - 4.4, p.z, 1.4, 2.6, 6, { color: GRIME, yaw: t }); }
    const p = b.clone().addScaledVector(d, .9); near.box(p.x, p.y - 2.2, p.z, .3, 3.6, 2.4, { color: HUE.hazard, kind: 7, yaw: t }).box(p.x, p.y + 1.8, p.z, .5, .4, 1.4, { color: WARM, glow: 3, yaw: t });
    near.bar(a.clone().add(new V(2, 3.9, 0)), a.clone().add(new V(2, 6.4, 0)), .5, { color: HUE.iron, seg: 8, open: false });
  };
  const tones = [0xb0a48c, 0x8f8474, OCHRE, 0xa79a88, RUST, 0x9b9488];
  let i = 0;
  for (const [k, u, v, L, up] of [[2, .13, .4, 26, 0], [2, .13, .4, 22, 1], [2, .34, .44, 24, 0], [2, .33, .78, 26, 0], [2, .33, .78, 20, 1], [1, .5, .72, 28, 0], [1, .5, .72, 24, 1], [1, .68, .74, 22, 0], [1, .06, .75, 20, 0], [0, .08, .82, 20, 0], [0, .16, .5, 26, 0], [0, .16, .5, 26, 1]]) cabin(k, u, v, L, tones[i++ % 6], up);

  // The mess dome, its porch and the sign over it.

  const m = on(2, .72, .5), mess = K.dome(m.x, m.z, 17, { type: 'geo', poor: true, h: .7, y: m.y, collar: 5, win: 1.3, ring: 2.2, locks: [-Math.PI / 2, Math.PI], yaw: .3 });
  flood(K, m.y, 14, .3);
  const s0 = on(2, .53, 0, 0), s1 = on(2, .95, 0, 0), sz = s0.clone().lerp(s1, .5);
  for (const p of [s0, s1]) K.lattice(p.clone().add(new V(0, 0, 2)), p.clone().add(new V(0, 21, 2)), { w: 1.6, r: .16 });
  K.beam(s0.clone().add(new V(0, 13, 2)), s1.clone().add(new V(0, 13, 2)), .6, .8, beam).beam(s0.clone().add(new V(0, 21, 2)), s1.clone().add(new V(0, 21, 2)), .6, .8, beam);
  K.letters('PEAKWORKS', { at: new V(sz.x, sz.y + 17, sz.z + 1.2), yaw: Math.PI, size: 5.6, color: 0xffa63c, mode: 'lit', glow: 1.8, track: .1 });
  await rest();

  // The landing deck, a workshop, pipe racks and a pump house.

  const h0 = on(3, .56, .5), py = K.pad(h0.x, h0.z, 17, { y: h0.y + .1, mark: 'h', light: 'amber', paint: OCHRE, color: 0x4d4942 });
  hopper(K, K, h0.x, py, h0.z, 2.5, { s: 1.35, color: 0xa79a88, trim: OCHRE });
  const w0 = on(3, .13, .62), shop = on(1, .5, .28), rack = on(0, .36, .16);
  K.box(w0.x, w0.y, w0.z, 9, 6.5, 14, { color: PATCH, kind: 5, win: 1.1 }).box(w0.x, w0.y + 6.5, w0.z, 10, .9, 15, { color: RUST, kind: 2 });
  K.box(shop.x, shop.y, shop.z, 20, 7, 10, { color: 0x8f8474, kind: 5 }).box(shop.x, shop.y + 7, shop.z, 21, 1, 11, { color: OCHRE, kind: 2 }).box(shop.x - 3, shop.y + .2, shop.z - 5.1, 8, 5, .3, { color: WARM, glow: 1.3 }).box(shop.x + 6, shop.y + 2.4, shop.z - 5.1, 4, 1.4, .3, { color: WARM, glow: 1.8 });
  for (let j = 0; j < 9; j++) K.bar(new V(rack.x - 11, rack.y + .8 + Math.floor(j / 3) * 1.3, rack.z - 1.4 + (j % 3) * 1.4), new V(rack.x + 11, rack.y + .8 + Math.floor(j / 3) * 1.3, rack.z - 1.4 + (j % 3) * 1.4), .6, { color: j % 4 ? 0x8a8780 : RUST, gloss: .5, seg: 7, open: false });

  // Melt tanks: frosted spheres on ring stands, lit from below, with a heater hall behind them.

  for (const [k, u, v, r] of [[0, .46, .5, 11], [0, .62, .5, 11], [0, .78, .5, 11], [1, .87, .5, 9]]) {
    const p = on(k, u, v), y = p.y + r * 1.25;
    K.add(new THREE.SphereGeometry(r, 22, 14), { color: FROST, gloss: .35, kind: 4, at: [p.x, y, p.z] }); flood(K, y - r, r * .9, .7);
    K.drum(p.x, p.y, p.z, r * .8, r * .72, r * .62, { seg: 18, open: true, color: GRIME, kind: 2 }).drum(p.x, y - .5, p.z, r * 1.03, r * 1.03, 1, { seg: 22, open: true, color: OCHRE, kind: 2 }).drum(p.x, p.y + r * .62, p.z, r * .74, r * .74, .5, { seg: 18, open: true, color: WARM, glow: 2.6 });
    K.bar(new V(p.x, y + r, p.z), new V(p.x, y + r + 4, p.z), .6, { color: HUE.iron, seg: 8 });
    near.drum(p.x, y + r - .4, p.z, 2.6, 2.6, .5, { seg: 14, color: HUE.iron });
  }
  const pipe = [on(0, .46, .16, 2), on(0, .92, .16, 2)]; for (const h of [0, 1.8]) K.bar(pipe[0].clone().add(new V(0, h, 0)), pipe[1].clone().add(new V(0, h, 0)), .7, { color: h ? OCHRE : FROST, gloss: .5, seg: 8 });

  // The meltwater line down to the yard.

  const yard = P(6318, 0, -915), down = [pipe[1], on(0, .99, -.02, 2), P(6272, 3, -845), P(6300, 3, -888), P(6322, 6, -900)];
  for (let j = 1; j < down.length; j++) K.bar(down[j - 1], down[j], .9, { color: OCHRE, gloss: .4, seg: 8 });

  // ---------- derricks ----------

  // A drill tower on four legs with a floor, a lit cabin, the block that rides the pipe and lamps up two legs. o is the
  // foot, H the height. The set S takes the shapes.

  const derrick = (S, o, H, w = 13, lamps = false) => {
    const q = (h, a, b) => { const r = lerp(w / 2, 1.8, h / H); return new V(o.x + a * r, o.y + h, o.z + b * r); }, legs = [[-1, -1], [1, -1], [1, 1], [-1, 1]], n = Math.round(H / 8);
    for (const [j, [a, b]] of legs.entries()) {
      const [c, d] = legs[(j + 1) % 4];
      S.beam(q(-3, a, b), q(H, a, b), .7, .7, { color: OCHRE, gloss: .3, glow: .12 });
      for (let e = 1; e <= n; e++) { const h0 = (e - 1) / n * H, h1 = e / n * H; S.beam(q(h1, a, b), q(h1, c, d), .4, .4, { ...beam, glow: .1 }).beam(e % 2 ? q(h0, a, b) : q(h0, c, d), e % 2 ? q(h1, c, d) : q(h1, a, b), .3, .3, { ...beam, glow: .1 }); if (j % 2 && e < n) { const p = q(h1, a, b); S.box(p.x, p.y, p.z, .8, .8, .8, { color: WARM, glow: 3.4 }); } }
    }
    S.box(o.x, o.y + 5, o.z, w * 1.5, 1.2, w * 1.5, { color: GRIME, kind: 2 }).box(o.x, o.y + 6.2, o.z, 3, 2, 3, { color: HUE.basalt });
    S.box(o.x, o.y + H, o.z, 5, 2, 5, { color: GRIME, kind: 2 }).box(o.x, o.y + H + 2, o.z, 1.2, 1.2, 1.2, { color: HUE.red, glow: 4 });
    S.box(o.x + w * .95, o.y + 6.2, o.z, 5, 4.4, 8, { color: PATCH, kind: 5, win: .8 }).box(o.x + w * .95, o.y + 8, o.z - 4.1, 3.6, 1.5, .3, { color: WARM, glow: 2 });
    for (const e of [-1, 1]) S.box(o.x + e * w * .7, o.y + 11.5, o.z - w * .72, 2.6, 1.3, .5, { color: 0xfff0d8, glow: 5 }).box(o.x + e * w * .7, o.y + 6, o.z - w * .72, .4, 5.6, .4, beam);
    for (const e of [-1, 0, 1]) S.bar(new V(o.x - w * .9, o.y + 6.4 + (e ? 0 : .8), o.z - 9 + e), new V(o.x - w * .9, o.y + 6.4 + (e ? 0 : .8), o.z + 9 + e), .45, { color: 0x8a8780, gloss: .6, seg: 6, open: false });
  };
  const tall = [on(1, .2, .5), on(0, .3, .62)], HIGH = [66, 58];
  tall.forEach((o, j) => derrick(K, o, HIGH[j], 15));

  // The rigs on the floor stand on skids over a patch of spoil, each with its tank, its heap and its lamps.

  const RIG = 62, feet = RIGS.map(([x, z]) => P(x, 0, z));
  const rig = S => {
    derrick(S, new V(0, 0, 0), RIG, 14);
    for (const e of [-1, 1]) S.box(e * 7, -2, 0, 3, 4, 26, { color: GRIME, kind: 2 });
    S.bar(new V(-17, 5, -8), new V(-17, 5, 10), 4, { color: FROST, gloss: .3, seg: 14, open: false }); flood(S, 0, 6, .4);
    S.box(-17, -2, -5, 6, 4, 1.4, { color: GRIME }).box(-17, -2, 7, 6, 4, 1.4, { color: GRIME }).box(-17, 9, 1, .8, .6, 15, { color: WARM, glow: 2.2 });
    S.box(17, -2, 14, 7, 7, 11, { color: 0x8f8474, kind: 5, win: .7 }).box(17, 3, 8.4, 4, 1.6, .3, { color: WARM, glow: 2 });
  };
  K.copies(rig, RIGS.map(([, , yaw], j) => new THREE.Matrix4().makeRotationY(-yaw).setPosition(feet[j])));
  RIGS.forEach(([x, z, yaw], j) => {
    const f = [-Math.sin(yaw), Math.cos(yaw)];
    heap(K, x - f[0] * 34 + 6, z - f[1] * 34, 15, 8, 0x6b6660); heap(K, x - f[0] * 30 - 16, z - f[1] * 40, 9, 5, 0x77726a);
    K.pool(x, z, 92, 1.15, POOL); K.pool(x + f[0] * 20, z + f[1] * 20, 40, 1, [1, .8, .56]);
    K.beacon(feet[j].clone().add(new V(0, RIG + 5, 0)), HUE.ruby, { size: 1.6, mode: 'blink', rate: .4, phase: j * .27 });
  });
  tall.forEach((o, j) => { K.beacon(o.clone().add(new V(0, HIGH[j] + 5, 0)), HUE.ruby, { size: 1.8, mode: 'blink', rate: .4, phase: .4 + j * .3 }); });
  await rest();

  // The blocks ride up and down their towers, one set for all.

  const wells = [...tall.map((o, j) => ({ o, H: HIGH[j] })), ...feet.map(o => ({ o, H: RIG }))];
  const block = K.copies(S => S.box(0, 0, 0, 3, 4, 3, { color: OCHRE, glow: .5 }).box(0, 1.2, -1.7, 1.8, 1, .3, { color: 0xfff0d8, glow: 4 }).box(0, 1.2, 1.7, 1.8, 1, .3, { color: 0xfff0d8, glow: 4 }).bar(new V(0, 0, 0), new V(0, -26, 0), .5, { color: 0xa9a7a0, gloss: .7, seg: 6 }), wells.map(() => new THREE.Matrix4()), { moving: true });

  // ---------- the inclined railway ----------

  // The line runs straight in plan. Its deck keeps between the ground and the hull over it, on trestles across the dips.

  const N = 72, A = new V(6306, 0, -884), PEAK = summit(at), B = new V(PEAK.x + 6, 0, PEAK.z - 24), hull = [], land = [];
  for (let j = 0; j <= N; j++) { const x = lerp(A.x, B.x, j / N), z = lerp(A.z, B.z, j / N), p = { j, y: at(x, z) + 4 }; land.push(p.y); while (hull.length > 1) { const [a, b] = hull.slice(-2); if ((b.y - a.y) * (p.j - a.j) <= (p.y - a.y) * (b.j - a.j)) hull.pop(); else break; } hull.push(p); }
  const rail = Array.from({ length: N + 1 }, (_, j) => { const k = Math.max(1, hull.findIndex(p => p.j >= j)), a = hull[k - 1], b = hull[k]; return new V(lerp(A.x, B.x, j / N), lerp(a.y, b.y, (j - a.j) / (b.j - a.j)), lerp(A.z, B.z, j / N)); });
  const mean = rail.map((_, j) => { let s = 0; for (let e = -9; e <= 9; e++) s += land[Math.min(N, Math.max(0, j + e))]; return s / 19; });
  rail.forEach((p, j) => { p.y = Math.max(land[j], lerp(p.y, mean[j], .6 * smooth(Math.min(j, N - j), 0, 9))); });
  for (let j = N - 9; j <= N; j++) rail[j].y = Math.max(rail[j].y, lerp(rail[j].y, PEAK.y + 1.6, smooth(j, N - 10, N - 1)));
  const side = new V(B.z - A.z, 0, A.x - B.x).normalize(), LAMPS = 26;
  for (let j = 0; j < N; j++) {
    const a = rail[j], b = rail[j + 1], g = at(a.x, a.z), off = (p, e, h = 0) => p.clone().addScaledVector(side, e).add(new V(0, h, 0));
    K.beam(a, b, 8.4, .8, { color: GRIME, kind: 2, glow: .1 });
    for (const e of [-3.2, -.9, .9, 3.2]) K.beam(off(a, e, .6), off(b, e, .6), .3, .3, { color: 0xb8b4aa, gloss: .8, glow: .1 });
    if (j % 2 === 0) { for (const e of [-1, 1]) K.beam(off(a, e * 3, -.4), new V(a.x, g - 3, a.z).addScaledVector(side, e * (3.4 + (a.y - g) * .16)), .9, .9, { color: OCHRE, glow: .1 }); for (let h = 9; h < a.y - g - 3; h += 10) K.beam(off(a, -3 - h * .16, -h), off(a, 3 + h * .16, -h), .5, .5, beam); }
  }
  for (let j = 0; j <= LAMPS; j++) {
    const u = j / LAMPS * N, k = Math.min(N - 1, Math.floor(u)), p = rail[k].clone().lerp(rail[k + 1], u - k), e = j % 2 ? 4.7 : -4.7;
    p.addScaledVector(side, e); K.bar(p, p.clone().add(new V(0, 4.4, 0)), .16, { ...beam, seg: 4 }); p.y += 4.8;
    K.beacon(p, WARM, { size: 1.5 }).beacon(p.clone().add(new V(0, 1.2, 0)), 0xfff0d8, { size: 1.7, mode: 'chase', phase: j / LAMPS, rate: .22 });
    if (j % 2 === 0) K.pool(p.x, p.z, 44, lerp(.7, .2, j / LAMPS), POOL);
  }

  // Two cars on one cable pass each other halfway.

  const cars = K.copies(S => {
    S.box(0, .9, 0, 2.6, 1, 13, { color: HUE.iron });
    for (const e of [-1, 0, 1]) S.box(0, 1.9 - e * 1.6, e * 4, 3.4, 4.4, 4.2, { color: OCHRE, kind: 2, glow: .15 }).box(0, 4 - e * 1.6, e * 4, 3.6, 1.5, 3, { color: 0xffe2b0, glow: 2.4 });
    S.box(0, 2.4, 6.9, 2.2, .7, .3, { color: 0xfff0d8, glow: 5 });
  }, [new THREE.Matrix4(), new THREE.Matrix4()], { moving: true });

  // The yard at the foot: a station shed, pipe racks and the tankers' filling arms.

  const yy = yard.y, box = (dx, y, dz, w, h, d, o) => K.box(6318 + dx, yy + y, -915 + dz, w, h, d, o);
  box(-14, -9, 34, 24, 17, 16, { color: PATCH, kind: 5, win: 1.1 }); box(-14, 8, 34, 26, 1.2, 18, { color: OCHRE, kind: 2 }); box(-14, 5.4, 25.8, 18, 1.2, .4, { color: WARM, glow: 2.2 });
  for (const dx of [-6, 16]) { box(dx, -6, -2, 1.6, 15, 1.6, { color: OCHRE }); box(dx, 9, -7, 1.6, 1.4, 12, { color: OCHRE }); box(dx, 8.4, -11, 1, .6, 3, { color: WARM, glow: 3.4 }); }
  const pile = P(6352, .7, -968); for (let j = 0; j < 14; j++) K.bar(new V(pile.x + (j % 5) * 1.5, pile.y + Math.floor(j / 5) * 1.3, pile.z), new V(pile.x + (j % 5) * 1.5, pile.y + Math.floor(j / 5) * 1.3, pile.z + 24), .65, { color: j % 4 ? 0x8a8780 : RUST, gloss: .5, seg: 7, open: false });
  K.pool(6318, -912, 80, .7, POOL);
  await rest();

  // ---------- the summit ----------

  const top = PEAK, tg = PEAK.y + 2.4;
  K.drum(top.x, tg - 3, top.z, 15, 16, 3, { seg: 9, color: PATCH, kind: 5 }).drum(top.x, tg - .8, top.z, 16.6, 16.6, 1.6, { seg: 9, open: true, color: OCHRE, kind: 2 }).drum(top.x, tg - 1.7, top.z, 16.4, 16.4, .5, { seg: 9, open: true, color: WARM, glow: 2.6 });
  for (let j = 0; j < 12; j++) { const a = j / 12 * TAU, x = top.x + Math.cos(a) * 17.5, z = top.z + Math.sin(a) * 17.5; K.beam(new V(top.x + Math.cos(a) * 14, tg - 1, top.z + Math.sin(a) * 14), new V(x, at(x, z) - 3, z), 1.6, 1.6, { color: GRIME, kind: 2, glow: .1 }); }
  K.beam(rail[N].clone().add(new V(0, .2, -1)), new V(lerp(rail[N].x, top.x, .5), tg - .6, lerp(rail[N].z, top.z, .5)), 8, 1, { color: GRIME, kind: 2 });
  K.box(top.x + 5, tg, top.z + 5, 12, 7, 11, { color: PATCH, kind: 5, win: 1.4, yaw: .3 }).box(top.x + 5, tg + 7, top.z + 5, 13, 1, 12, { color: OCHRE, kind: 2, yaw: .3 });
  const mast = new V(top.x - 6, tg, top.z - 3), tip = mast.clone().add(new V(0, 60, 0));
  K.lattice(mast, tip, { w: 4.4, r: .34, color: OCHRE, px: 1.4, sides: 4 });
  for (const h of [15, 30, 45]) { const p = mast.clone().add(new V(0, h, 0)); K.drum(p.x, p.y, p.z, 3.4, 3.4, .6, { seg: 12, color: GRIME }); K.beacon(p.clone().add(new V(0, 1, 0)), HUE.ruby, { size: 1.4 }); }
  for (let j = 0; j < 3; j++) { const a = j / 3 * TAU + .4; K.bar(tip.clone().add(new V(0, -8, 0)), new V(top.x + Math.cos(a) * 15, tg, top.z + Math.sin(a) * 15), .12, { color: HUE.tie, px: .9, seg: 4 }); }
  K.drum(tip.x, tip.y, tip.z, 3, 3, 3.6, { seg: 12, color: 0xfff0d8, glow: 3 }).drum(tip.x, tip.y + 3.6, tip.z, 3.8, 1, 2, { seg: 12, color: OCHRE });
  K.beacon(tip.clone().add(new V(0, 7, 0)), HUE.ruby, { size: 2.6, mode: 'pulse', rate: .25 });
  K.pool(top.x, top.z, 90, .22, POOL);

  // Floodlights on the slope keep the peak's shape in the dark.

  for (const [x, z, r, k] of [[6120, -520, 140, .2], [6235, -500, 130, .17], [6070, -590, 120, .24], [6320, -640, 120, .24], [6180, -430, 110, .14], [6010, -700, 110, .26]]) K.pool(x, z, r, k, [1, .78, .54]);

  // ---------- the haul road ----------

  const curve = new THREE.CatmullRomCurve3(ROAD.map(([x, z]) => new V(x, 0, z)), false, 'centripetal'), M = 130, line = curve.getSpacedPoints(M).map(p => P(p.x, .3, p.z)), across = j => { const d = line[Math.min(M, j + 1)].clone().sub(line[Math.max(0, j - 1)]); return new V(-d.z, 0, d.x).normalize(); };
  const pos = [], tone = [], rows = [[-13, 0], [-7, .14], [-4.5, .34], [-1, .1], [1, .1], [4.5, .34], [7, .14], [13, 0]];
  for (let j = 0; j < M; j++) for (let r = 1; r < rows.length; r++) for (const [a, b] of [[0, -1], [0, 0], [1, 0], [0, -1], [1, 0], [1, -1]]) { const [o, k] = rows[r + b], n = across(j + a), p = line[j + a]; pos.push(p.x + n.x * o, at(p.x + n.x * o, p.z + n.z * o) + .35, p.z + n.z * o); tone.push(.02, .018, .016, k * smooth(Math.min(j + a, M - j - a), 0, 5)); }
  const track = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('color', new THREE.Float32BufferAttribute(tone, 4)), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }));
  track.userData.noShadow = true; track.renderOrder = 1; K.group.add(track);
  const posts = [];
  for (let j = 4; j < M; j += 5) { const n = across(j), e = j % 10 < 5 ? 1 : -1, p = line[j]; posts.push(new THREE.Matrix4().makeRotationY(Math.atan2(-n.x * e, -n.z * e)).setPosition(P(p.x + n.x * e * 13, 0, p.z + n.z * e * 13))); K.beacon(P(p.x + n.x * e * 10.5, 8.6, p.z + n.z * e * 10.5), WARM, { size: 1.1 }); K.pool(p.x + n.x * e * 8, p.z + n.z * e * 8, 38, .8, POOL); }
  K.copies(S => S.bar(new V(0, -1, 0), new V(0, 9, 0), .2, { ...beam, seg: 5 }).beam(new V(0, 9, 0), new V(0, 9, 3), .3, .3, beam).box(0, 8.6, 2.6, .9, .35, 1.4, { color: WARM, glow: 4 }), posts);

  // ---------- what moves ----------

  // Six tankers run between the yard and the last rig, out on one side and back on the other.

  const RUN = curve.getLength(), CARS = 6, SPEED = 13, fx = effects(K, { cones: CARS + 2, discs: CARS, dots: 1 }), tanker = K.copies(S => {
    rover(S, K, 0, 0, 0, 0, { s: 2, color: OCHRE, lamp: 0xfff0d8 });
    S.bar(new V(0, 6, -7), new V(0, 6, 1), 2.7, { color: FROST, gloss: .4, seg: 14, open: false }).box(0, 8.8, -3, .7, .4, 7, { color: WARM, glow: 2.4 }).box(0, 7, 4, 3.6, .5, .5, { color: 0xffa63c, glow: 4 });
    flood(S, 1, 6, .25);
  }, Array.from({ length: CARS }, () => new THREE.Matrix4()), { moving: true });
  const p = new V(), d = new V(), e = new V(), mx = new THREE.Matrix4(), up = new V(0, 1, 0), x = new V(), y = new V();
  const along = (w, lane) => { const s = w * RUN, k = Math.min(M - 1, Math.floor(s / RUN * M)), n = across(k); return p.lerpVectors(line[k], line[k + 1], s / RUN * M - k).addScaledVector(n, lane); };
  function drive(t) {
    for (let j = 0; j < CARS; j++) {
      const w = ((t * SPEED / RUN + j * 2 / CARS + .13) % 2 + 2) % 2, back = w > 1, u = Math.min(back ? 2 - w : w, .9999), way = back ? -1 : 1, k = Math.min(M - 1, Math.floor(u * M));
      along(u, way * 4.2); d.subVectors(line[k + 1], line[k]).multiplyScalar(way).normalize();
      x.crossVectors(up, d).normalize(); y.crossVectors(d, x);
      tanker.setMatrixAt(j, mx.makeBasis(x, y, d).setPosition(p));
      e.copy(p).addScaledVector(d, 9).add(new V(0, 3.4, 0));
      fx.cone(j, e.x, e.y, e.z, d.x, d.y - .08, d.z, 62, 13, .8, .68, .46);
      fx.disc(j, p.x + d.x * 36, p.z + d.z * 36, 24, 1.1, .92, .62);
    }
    tanker.instanceMatrix.needsUpdate = true;
  }

  // Ice crystals blow off three wells in turn.

  const spray = [], puffs = [];
  for (const [j, k] of [0, 3, 1].entries()) {
    const { o, H } = wells[k];
    for (let n = 0; n < 90; n++) { const a = rnd() * TAU, w = rnd() * 1.7; spray.push({ p: new V(o.x, o.y + H * .3, o.z), v: [Math.cos(a) * w, 5 + rnd() * 6, Math.sin(a) * w], period: 27, phase: j * 9 + 27 - rnd() * 4, life: 9 + rnd() * 4, size: .9 + rnd() * .9, rgb: [.9, 1.05, 1.2] }); }
  }
  for (const [px, pz, h, r] of [[6120, -790, 22, 44], [6215, -800, 16, 40], [6140, -690, 26, 40], [6318, -910, 12, 40], ...RIGS.map(([a, b]) => [a, b, 20, 42])]) puffs.push([px, pz, h, r, .26, .8]);
  const mist = [embers(K, spray), haze(K, puffs)];

  // Crews on the decks and at the rigs.

  const lane = (a, b) => ({ pts: [a, b], n: 2, v: 1.1, hop: .4, gap: 17, phase: rnd() * 30 });
  const crew = train(K, S => figure(S, { suit: 0xc4b79c, lamp: 4 }), [lane(on(0, .1, .14), on(0, .9, .1)), lane(on(1, .1, .2), on(1, .9, .16)), lane(on(1, .4, .4), on(1, .8, .42)), lane(on(2, .08, .1), on(2, .92, .2)), lane(P(6296, 0, -930), P(6350, 0, -925)), ...RIGS.map(([a, b]) => lane(P(a - 24, 0, b - 20), P(a + 20, 0, b - 24)))]);
  for (const [k, u, v] of [[0, .92, .3], [0, .42, .85], [0, .7, .88], [1, .36, .3], [1, .72, .3], [1, .06, .4], [2, .5, .3], [2, .52, .75], [2, .93, .7], [3, .88, .2], [3, .2, .2]]) { const c = on(k, u, v); for (let j = 0; j < 5; j++) near.box(c.x + (rnd() - .5) * 12, c.y, c.z + (rnd() - .5) * 8, 2 + rnd() * 2, 1.4 + rnd() * 2, 2, { color: [OCHRE, 0x5d7480, 0x8f8474][j % 3], kind: 2, yaw: rnd() }); }

  // The railway's car k of the way up.

  const ride = (j, k) => { const u = k * (N - 3) + 1.5, i0 = Math.floor(u), a = rail[i0], b = rail[i0 + 1]; p.lerpVectors(a, b, u - i0).addScaledVector(side, j ? 2 : -2); p.y += .7; d.subVectors(b, a).setY(0).normalize(); cars.setMatrixAt(j, mx.makeBasis(x.crossVectors(up, d), up, d).setPosition(p)); };

  return {
    update(t, dt, cam, dist) {
      const w = (t / 78) % 1, k = smooth(w, .06, .46) - smooth(w, .56, .96);
      ride(0, k); ride(1, 1 - k); cars.instanceMatrix.needsUpdate = true;
      wells.forEach(({ o, H }, j) => { const c = (t / (34 + j * 3) + j * .31) % 1, h = c < .8 ? lerp(H * .86, H * .3, c / .8) : lerp(H * .3, H * .86, smooth(c, .8, 1)); block.setMatrixAt(j, mx.makeRotationY(t * 1.6 + j).setPosition(o.x, o.y + h, o.z)); });
      block.instanceMatrix.needsUpdate = true;
      drive(t);
      for (const j of [0, 1]) { const a = t * .35 + j * Math.PI; fx.cone(CARS + j, tip.x, tip.y + 2, tip.z, Math.cos(a), -.05, Math.sin(a), 340, 30, .75, .55, .3); }
      fx.flush();
      crew(t, dist < 1300);
      for (const o of mist) o.visible = dist < 2600;
    },
  };
}
