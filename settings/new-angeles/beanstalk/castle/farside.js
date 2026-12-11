// Farside, the side that never sees Earth: the launch bowl at the pole, the Farside Docking Ports with their comb
// pier and helium-3 catcher, the dormitories and a fusion reactor. Farside lies in the rock's shadow and reads by its
// own floodlight, windows and beacons. Names and facts come from Shadow of the Beanstalk (SotB:7360, 7436) and The
// Worlds of Android (NAD06:3092, 4178). The ringed bowl and the comb pier follow the sourcebook art. Every shape,
// size and placement here is INVENTED at the art's scale (PLAN §3.1).
//
// Frames. The docks' site frame S: origin on the apron at θ 140°, φ 240°, Y out of the rock (radial), X east (φ
// grows), Z toward the Farside pole. Each cavern has its own frame on its slot stamp's axis, origin at the floor
// center. The pier has its own frame (y along the pier). The bowl works in castle space round +y. Dorms hang from the
// rock with residents' up (-y); the reactor follows the ground.
//
// Movers, lights and timing live in farside/life.js; the kit (bins, flood, glow) in farside/kit.js.

import * as THREE from 'three';
import { kit } from './farside/kit.js';
import { life } from './farside/life.js';

const V = THREE.Vector3, M4 = THREE.Matrix4, D = Math.PI / 180, TAU = Math.PI * 2;
const dir = (θ, φ) => new V(Math.sin(θ * D) * Math.cos(φ * D), -Math.cos(θ * D), Math.sin(θ * D) * Math.sin(φ * D));
const angles = d => [Math.acos(-d.y) / D, ((Math.atan2(d.z, d.x) / D) + 360) % 360];

// ---------- sites (INVENTED) ----------

// Docks: the apron is a plane LEVEL from the center along the site's axis.

const DOCK = { θ: 140, φ: 240, level: 2380, r: 455, edge: 170 };
const SY = dir(DOCK.θ, DOCK.φ), SX = new V(-Math.sin(DOCK.φ * D), 0, Math.cos(DOCK.φ * D)), SZ = new V().crossVectors(SX, SY);
const SO = SY.clone().multiplyScalar(DOCK.level);
const S = new M4().makeBasis(SX, SY, SZ).setPosition(SO);
const sp = (x, y, z) => new V(x, y, z).applyMatrix4(S);

// Caverns in the site frame: center x, z, width w along their own x, length h along z, depth, yaw (deg), the
// share of the cavern under the hood. The open mouth (-z) takes a 42 m freighter; the rest lies under rock. C1
// opens into the storage bay behind its +z wall.

const CAVES = [
  { x: -60, z: 205, w: 190, h: 120, depth: 105, yaw: 0, hood: .58 },
  { x: -235, z: -10, w: 150, h: 124, depth: 95, yaw: 12, hood: .6 },
  { x: 292, z: 118, w: 170, h: 118, depth: 100, yaw: -18, hood: .62 },
  { x: 128, z: -232, w: 150, h: 124, depth: 92, yaw: 25, hood: .6 },
].map(c => {
  const d = sp(c.x, 0, c.z).normalize(), [θ, φ] = angles(d);
  return { ...c, θ, φ, c: d };
});

// The pier's root on the apron (site frame) and its height. The slab rises from SLAB0 to SLAB1, the catcher's mast
// to MAST, and the cradle rests at REST on the pier's axis.

const PIER = { x: 40, z: -20, slab: [60, 1020], w: 180, t: 40, mast: 1190, rest: 1208, rail: 38 };

// The bowl at the Farside pole: a flat to LEVEL, a spherical cap R across and DEPTH deep, and the launch line's bore.

const BOWL = { level: 2560, r: 450, depth: 250, bore: 46, boreDepth: 160 };
const BOWL_RS = (BOWL.r ** 2 + BOWL.depth ** 2) / (2 * BOWL.depth), BOWL_CY = BOWL.level - BOWL.depth + BOWL_RS;
const bowlY = ρ => BOWL_CY - Math.sqrt(BOWL_RS * BOWL_RS - Math.min(ρ, BOWL_RS - 1) ** 2);
const RINGS = [120, 195, 265, 335, 400];

// Lobes that break the apron's round outline: site x, z, radius, drop below the apron plane.

const LOBES = [[-380, -330, 170, 8], [430, 270, 150, 12], [-440, 230, 150, 6]].map(([x, z, r, drop]) => {
  const c = sp(x, 0, z).normalize(), [θ, φ] = angles(c);
  return { x, z, r, θ, φ, level: DOCK.level / c.dot(SY) - drop, drop };
});

const DORM = { θ: 132, φ: 275 }, REACTOR = { θ: 150, φ: 330 };

export const STAMPS = [
  { kind: 'flat', θ: 180, φ: 0, r: 560, level: BOWL.level, edge: 220 },
  { kind: 'bowl', θ: 180, φ: 0, r: BOWL.r, depth: BOWL.depth },
  { kind: 'pit', θ: 180, φ: 0, r: BOWL.bore, depth: BOWL.boreDepth, edge: 8 },
  ...LOBES.map(l => ({ kind: 'flat', θ: l.θ, φ: l.φ, r: l.r, level: l.level, edge: 60 })),
  { kind: 'flat', θ: DOCK.θ, φ: DOCK.φ, r: DOCK.r, level: DOCK.level, edge: DOCK.edge },
  ...CAVES.map(c => ({ kind: 'slot', θ: c.θ, φ: c.φ, w: c.w, h: c.h, depth: c.depth, yaw: c.yaw, edge: 10 })),
  { kind: 'flat', θ: DORM.θ, φ: DORM.φ, r: 170, depth: 0, edge: 90 },
  { kind: 'flat', θ: REACTOR.θ, φ: REACTOR.φ, r: 170, depth: 4, edge: 80 },
];

export async function build(ctx) {
  const { parts: P, rock } = ctx, K = kit(ctx);

  // ---------- helpers ----------

  // A box from a to b, w wide and h high, its height toward up (castle space or any frame the module maps from).

  const _x = new V(), _y = new V(), _z = new V();
  const beam = (m, key, a, b, w, h, up) => {
    _z.copy(b).sub(a);
    const len = _z.length();
    _z.normalize();
    _x.crossVectors(up, _z);
    if (_x.lengthSq() < 1e-8) _x.set(1, 0, 0).cross(_z);
    _x.normalize();
    _y.crossVectors(_z, _x);
    m.put(key, P.tri(new THREE.BoxGeometry(w, h, len).applyMatrix4(new M4().makeBasis(_x, _y, _z).setPosition(a.clone().add(b).multiplyScalar(.5))), key));
  };

  // A six-sided solid from four bottom and four top corners, each four in order round the face.

  const hexa = (m, key, c) => {
    const Q = P.quads(), mid = c.reduce((s, p) => s.add(p), new V()).multiplyScalar(1 / 8);
    const face = idx => {
      const q = idx.map(i => c[i]), n = new V().subVectors(q[2], q[0]).cross(new V().subVectors(q[3], q[1])).normalize();
      const f = q.reduce((s, p) => s.add(p), new V()).multiplyScalar(.25);
      if (n.dot(f.sub(mid)) < 0) n.negate();
      Q.quad(q.map(p => [p.toArray(), n.toArray(), [0, 0]]));
    };
    for (const f of [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]) face(f);
    m.put(key, P.tri(Q.geo(), key));
  };

  const pts = [], beacon = (p, period) => pts.push({ kind: 'beacon', p: p.clone(), period });

  // ---------- the bowl ----------

  // Five silver coil rings stepped down the bowl, their coils dim until a launch pulses them.

  const bowl = K.at(null), B = bowlY;
  const SPOKES = 6;
  RINGS.forEach((ρ, k) => {
    const y0 = B(ρ - 8) - 5, y1 = B(ρ + 8) + 22 + k * 2;
    P.arc(bowl, ρ - 7, ρ + 7, y0, y1, 0, TAU, 'plain', 'plain');
    bowl.fx = [1 + k, 0];
    P.arc(bowl, ρ - 7.6, ρ - 7.2, y1 - 14, y1 - 6, 0, TAU, 'coil', 'coil');
    P.arc(bowl, ρ + 7.2, ρ + 7.6, y1 - 4, y1 - 2, 0, TAU, 'coil', 'coil');
    bowl.fx = null;
  });

  // Rim: a ring 15 m proud of the polar flat, work lamps every 24 m inside it, beacons at the spokes' ends.

  const rimY0 = B(440) - 8, rimY1 = BOWL.level + 15;
  P.arc(bowl, 448, 470, rimY0, rimY1, 0, TAU, 'keel', 'plain');
  for (let k = 0; k < 117; k++) { const a = k / 117 * TAU; P.box(bowl, 1, 1.4, 2.4, Math.cos(a) * 447.2, rimY1 - 8, Math.sin(a) * 447.2, 'lamp', -a); }

  // Muzzle: the launch line's mouth in the bowl's floor, a collar round it and a lined bore with coil bands.

  const floor = B(0), boreBot = floor - BOWL.boreDepth + 1;
  P.arc(bowl, BOWL.bore - 1, BOWL.bore + 10, boreBot - 2, B(BOWL.bore) + 4, 0, TAU, 'keel', 'dark');
  P.disc(bowl, 0, BOWL.bore, boreBot, true, 'dark');
  P.arc(bowl, BOWL.bore + 2, 84, B(84) - 8, floor + 30, 0, TAU, 'plain', 'dark');
  P.arc(bowl, BOWL.bore + 2, 52, floor + 30, floor + 32, 0, TAU, 'hazard', 'hazard');
  bowl.fx = [6, 0];
  for (let y = boreBot + 16; y < floor - 4; y += 22) P.arc(bowl, BOWL.bore - 1.6, BOWL.bore - 1.2, y, y + 4, 0, TAU, 'coil', 'coil');
  P.arc(bowl, BOWL.bore + 1.2, BOWL.bore + 2, floor + 18, floor + 26, 0, TAU, 'coil', 'coil');
  bowl.fx = null;

  // Spoke trusses from the collar to the rim, resting on each ring's top: an 18 m deck, a chord under it, a lit
  // catwalk down its middle and lit panels as in the art.

  const ringTop = ρ => B(ρ + 8) + 22 + RINGS.indexOf(ρ) * 2, up = new V(0, 1, 0), _n = new V(), _sd = new V();
  for (let s = 0; s < SPOKES; s++) {
    const a = s / SPOKES * TAU + .26, u = new V(Math.cos(a), 0, Math.sin(a));
    const stops = [[84, floor + 32], ...RINGS.map(ρ => [ρ, ringTop(ρ)]), [459, rimY1]];
    for (let i = 0; i + 1 < stops.length; i++) {
      const [r0, y0] = stops[i], [r1, y1] = stops[i + 1];
      const p0 = u.clone().multiplyScalar(r0).setY(y0), p1 = u.clone().multiplyScalar(r1).setY(y1);
      const d = _n.subVectors(p1, p0).normalize().clone();
      _sd.crossVectors(up, d).normalize();
      _n.crossVectors(d, _sd).normalize();
      p0.y += 3 * _n.y - .1; p1.y += 3 * _n.y - .1;
      const off = (p, k) => p.clone().addScaledVector(_n, k);
      beam(bowl, 'plain', p0, p1, 18, 6, up);
      beam(bowl, 'dark', off(p0, -4.4), off(p1, -4.4), 6, 3, up);
      beam(bowl, 'dim', off(p0, 3.3), off(p1, 3.3), .8, .4, up);
      for (const k of [-.22, .22]) {
        const mid = off(p0.clone().lerp(p1, .5 + k), 3.4);
        for (const side of [-1, 1]) {
          const c = mid.clone().addScaledVector(_sd, side * 5.5);
          beam(bowl, 'band', c.clone().addScaledVector(d, -7), c.clone().addScaledVector(d, 7), 5, .6, up);
        }
      }
    }
    beacon(u.clone().multiplyScalar(459).setY(rimY1 + 4), [1, 1.3, 1.7][s % 3]);
  }
  for (let s = 0; s < 8; s++) {
    const a = s / 8 * TAU;
    K.lamp({ p: new V(Math.cos(a) * 425, B(425) + 70, Math.sin(a) * 425), color: [.78, .86, 1], power: .7, range: 430 });
  }
  for (let s = 0; s < 6; s++) {
    const a = s / 6 * TAU + .78, ρ = s % 2 ? 300 : 225;
    K.lamp({ p: new V(Math.cos(a) * ρ, floor + 150, Math.sin(a) * ρ), color: [.85, .9, 1], power: .6, range: 280 });
  }
  K.lamp({ p: new V(0, floor + 110, 0), color: [.8, .88, 1], power: .5, range: 300 });

  // The polar flat round the rim bristles as in the art's bottom view: plant blocks, tank clusters, pipe runs to
  // the rim, flood masts and three tall lattice masts.

  const pole = (ρ, a) => new V(Math.cos(a) * ρ, BOWL.level, Math.sin(a) * ρ);
  const flat = (ρ, a) => K.at(new M4().makeRotationY(-a).setPosition(pole(ρ, a)));
  for (const [a, ρ, w, h, d, key] of [[.35, 520, 60, 26, 40, 'keel'], [2.25, 515, 48, 34, 36, 'hull'], [3.3, 530, 70, 20, 30, 'keel'], [4.25, 512, 40, 40, 40, 'plain'], [5.35, 525, 56, 24, 44, 'keel']]) {
    const m = flat(ρ, a);
    P.box(m, d, h + 3, w, 0, h / 2 - 3, 0, key);
    P.box(m, d * .5, 8, w * .4, -d * .1, h + 2, w * .1, 'dark');
  }
  for (const [a, ρ] of [[1.6, 520], [3.85, 520], [5.85, 515]]) {
    const m = flat(ρ, a);
    for (const [x, z, r, h] of [[0, -16, 11, 30], [0, 14, 11, 26], [-24, 0, 9, 22]]) {
      P.cyl(m, r, r, -3, h, 'plain', x, z);
      P.dome(K.at(new M4().makeRotationY(-a).setPosition(pole(ρ, a)).multiply(new M4().makeTranslation(x, h, z))), r, 0, .35, 'plain');
    }
    K.lamp({ p: pole(ρ + 40, a).setY(BOWL.level + 60), color: [1, .72, .42], power: .5, range: 170 });
  }
  for (let k = 0; k < 12; k++) {
    const a = k / 12 * TAU + .12, m = K.at(null);
    for (const o of [-4, 4]) {
      const n = new V(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(o);
      P.rod(m, pole(471, a).add(n).setY(BOWL.level + 2).toArray(), pole(k % 3 ? 530 : 550, a).add(n).setY(BOWL.level + 2).toArray(), 1.8, 'rust');
    }
  }
  for (const [a, h] of [[.95, 170], [2.95, 140], [4.85, 155]]) {
    const b = pole(540, a), m = K.at(null);
    for (let k = 0; k < 3; k++) {
      const q = k / 3 * TAU, f = new V(Math.cos(q) * 7, 0, Math.sin(q) * 7);
      P.rod(m, b.clone().add(f).setY(BOWL.level - 3).toArray(), b.clone().addScaledVector(f, .3).setY(BOWL.level + h).toArray(), 1.1, 'dark');
    }
    for (let y = 24; y < h - 10; y += 24) { const rr = 7 - 4.9 * y / h; P.arc(K.at(new M4().makeTranslation(b.x, 0, b.z)), rr - 1.4, rr + .4, BOWL.level + y, BOWL.level + y + 1.2, 0, TAU, 'dark', 'dark'); }
    beacon(b.clone().setY(BOWL.level + h + 3), [1.7, 1.3, 1][Math.round(h) % 3]);
  }
  for (let k = 0; k < 4; k++) {
    const a = k / 4 * TAU + .55, b = pole(495, a), m = K.at(null);
    P.rod(m, b.clone().setY(BOWL.level - 3).toArray(), b.clone().setY(BOWL.level + 44).toArray(), 1.3, 'dark');
    P.box(K.at(new M4().makeRotationY(-a).setPosition(b)), 3, 3, 8, 0, 45, 0, 'dark');
    K.lamp({ p: b.clone().setY(BOWL.level + 48), color: [1, .74, .46], power: .6, range: 260 });
  }

  // ---------- the docks ----------

  const site = K.at(S);

  // Each cavern: the slot's frame, liner walls up to the apron, a plated floor, the hood over most of it, a coping
  // round the open mouth, a gantry along it and lane lights along its long sides. The throat under the hood is lit;
  // the mouth stays dark.

  const caves = CAVES.map((cv, i) => {
    const c = cv.c, ex = new V(-c.z, 0, c.x).normalize(), ey = new V().crossVectors(ex, c).normalize();
    const cy = Math.cos(cv.yaw * D), sy = Math.sin(cv.yaw * D);
    const xa = ex.clone().multiplyScalar(cy).addScaledVector(ey, sy), za = ey.clone().multiplyScalar(cy).addScaledVector(ex, -sy);
    const level = DOCK.level / c.dot(SY) - cv.depth, F = c.clone().multiplyScalar(level);
    const Fm = new M4().makeBasis(xa, c, za).setPosition(F);
    const fp = (x, y, z) => new V(x, y, z).applyMatrix4(Fm);

    // Height of the apron plane over the floor at (x, z) in this frame, and the slot wall's slant to the rim.

    const yAp = (x, z) => (DOCK.level - F.dot(SY) - x * xa.dot(SY) - z * za.dot(SY)) / c.dot(SY);
    const slant = h => (level + h) / level;
    return { ...cv, i, xa, za, level, F, Fm, fp, yAp, slant, m: K.at(Fm) };
  });

  for (const cv of caves) {
    const { m, w, h, yAp, slant } = cv, hw = w / 2, hh = h / 2, T = 14, zf = cv.zf = hh - cv.hood * h;

    // Liner: four slabs whose inner faces follow the slot's walls (planes through the rock's center) and whose tops
    // sit 1.5 m over the apron. Rock-colored, since the caverns are cut rock.

    const wall = (side, axis) => {
      const c8 = [];
      for (const top of [false, true]) {
        const pts4 = [];
        for (const [u, o] of [[-1, 0], [1, 0], [1, T], [-1, T]]) {
          let x, z, y;
          if (axis === 'x') { z = u * (hh + T); x = side * (hw - 1 + o); } else { x = u * (hw + T); z = side * (hh - 1 + o); }
          y = top ? yAp(x, z) + 1.5 : -5;
          if (top) { if (axis === 'x') x = side * ((hw - 1) * slant(y) + o); else z = side * ((hh - 1) * slant(y) + o); }
          pts4.push(new V(x, y, z));
        }
        c8.push(...pts4);
      }
      hexa(m, 'rock', c8);
    };
    wall(-1, 'x'); wall(1, 'x'); wall(-1, 'z'); wall(1, 'z');

    // Ledges on the walls every 25 m, so the depth reads. Lamp bands on the back wall and strips on the long walls
    // light the throat under the hood; dim strips mark the open mouth.

    for (let y = 25; y < cv.depth - 10; y += 25) for (const s of [-1, 1]) {
      P.box(m, 3, 2, h - 4, s * (hw * slant(y) - 2.4), y, 0, 'dark');
      P.box(m, w - 4, 2, 3, 0, y, s * (hh * slant(y) - 2.4), 'dark');
    }
    for (const s of [-1, 1]) {
      P.box(m, 1, 1.4, hh - zf - 6, s * (hw - 2.2), 9, (zf + hh) / 2 - 1, 'lamp');
      P.box(m, 1, 1.4, zf + hh - 6, s * (hw - 2.2), 9, (zf - hh) / 2 + 1, 'dim');
    }
    for (const y of [16, 46]) P.box(m, w - 12, 2, 1, 0, y, (hh - 2.2) * slant(y), 'lamp');
    P.box(m, w - 10, 1.4, 1, 0, 9, -hh + 2.2, 'dim');

    // Floor: a plated deck with a hazard border and two berth pads.

    P.box(m, w - 4, 2, h - 4, 0, 1, 0, 'plain');
    for (const s of [-1, 1]) {
      P.box(m, w - 8, .4, 2, 0, 2.2, s * (hh - 5), 'hazard');
      P.box(m, 2, .4, h - 12, s * (hw - 5), 2.2, 0, 'hazard');
    }

    // Hood over the back of the cavern: a rock roof flush with the apron, a hazard strip on its front edge that
    // follows the apron's slope, lamp beads under that edge.

    const zb = hh + 16, onAp = (key, x0, x1, z0, z1, y0, y1) => {
      const c8 = [];
      for (const y of [y0, y1]) for (const [x, z] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]) c8.push(new V(x, yAp(x, z) + y, z));
      hexa(m, key, c8);
    };
    onAp('rock', -hw - 16, hw + 16, zf, zb, -7, 2.5);
    onAp('hazard', -hw - 15, hw + 15, zf + .1, zf + 3.1, 2.6, 3.2);
    P.beads(m, [-hw + 6, yAp(-hw, zf) - 8, zf + 2], [hw - 6, yAp(hw, zf) - 8, zf + 2], 12, 1.6, 'lamp');

    // Coping on the three open sides, and a gantry bridge along the mouth by one long wall, with its trolley.

    for (const s of [-1, 1]) {
      const x = s * (hw * slant(cv.depth) + 6);
      const a = new V(x, yAp(x, -hh) + 2.5, -hh - 10), b = new V(x, yAp(x, zf) + 2.5, zf);
      beam(m, 'plain', a, b, 12, 3, new V(0, 1, 0));
    }
    {
      const z = -hh * slant(cv.depth) - 6;
      beam(m, 'plain', new V(-hw - 16, yAp(-hw, z) + 2.5, z), new V(hw + 16, yAp(hw, z) + 2.5, z), 12, 3, new V(0, 1, 0));
    }
    const gx = (cv.i ? 1 : -1) * (hw - 14);
    const g0 = new V(gx, yAp(gx, -hh - 8) + 12, -hh - 8), g1 = new V(gx, yAp(gx, zf) + 12, zf);
    beam(m, 'plain', g0, g1, 7, 9, new V(0, 1, 0));
    for (const p of [g0, g1]) P.box(m, 10, p.y + 2, 10, p.x, p.y / 2 - 1, p.z, 'dark');
    const tz = (zf - hh) / 2;
    P.box(m, 14, 6, 12, gx, yAp(gx, tz) + 7, tz, 'hazard');
    P.rod(m, [gx, yAp(gx, tz) + 4, tz], [gx, 40, tz], .6, 'dark');
    beacon(cv.fp(gx, g0.y + 6, g0.z), 1.3);
    cv.lanes = [-1, 1].map(s => {
      const x = s * (hw * slant(cv.depth) + 15);
      return Array.from({ length: 9 }, (_, k) => { const z = -hh - 50 + k * (hh + 40 + zf) / 8; return cv.fp(x, yAp(x, z) + 3, z); });
    });

    // Floodlight: two lamps in the throat, one by each long wall, and a work light on the apron. C1's repair berth
    // in the mouth has its own work light.

    for (const s of [-1, 1]) K.lamp({ p: cv.fp(s * (hw - 25), 34, zf + (hh - zf) * .45), color: s > 0 ? [1, .72, .42] : [.85, .9, 1], power: .9, range: 230 });
    K.lamp({ p: cv.fp(0, yAp(0, -hh - 40) + 45, -hh - 40), color: [1, .7, .4], power: .5, range: 260 });
    if (!cv.i) K.lamp({ p: cv.fp(0, 62, zf - 22), color: [.85, .9, 1], power: .45, range: 170 });
  }

  // ---------- the storage bay behind C1 ----------

  // A hall under the hill, through a closed hangar door in C1's back wall. Rock is its ceiling; the explorer cuts the
  // rock away round it to show the berthed ship, the gantry cranes and the dorm windows on its west wall and far end.

  const C1 = caves[0], HALL = { x0: -80, x1: 80, z0: C1.h / 2 + 4, z1: C1.h / 2 + 214, y1: 82 };
  C1.hall = HALL;
  {
    const { m } = C1;
    const midX = (HALL.x0 + HALL.x1) / 2, midZ = (HALL.z0 + HALL.z1) / 2, L = HALL.z1 - HALL.z0, W = HALL.x1 - HALL.x0;
    P.box(m, W, 2, L, midX, 1, midZ, 'plain');
    for (const s of [-1, 1]) {
      P.box(m, 10, HALL.y1 + 6, L, s * (W / 2 + 5), HALL.y1 / 2 - 2, midZ, 'rock');
      P.box(m, 2, 1.4, L - 6, s * (W / 2 - 1.2), 10, midZ, 'lamp');
      P.box(m, 2, 1.4, L - 6, s * (W / 2 - 1.2), 60, midZ, 'lamp');
    }

    // Two gantry cranes on rails along the hall's walls.

    for (const s of [-1, 1]) P.box(m, 4, 4, L, s * (W / 2 - 4), HALL.y1 - 10, midZ, 'dark');
    for (const z of [HALL.z0 + 50, HALL.z1 - 70]) {
      P.box(m, W - 4, 6, 8, midX, HALL.y1 - 12, z, 'hazard');
      P.box(m, 12, 6, 12, midX + (z > midZ ? -24 : 30), HALL.y1 - 18, z, 'dark');
      P.rod(m, [midX + (z > midZ ? -24 : 30), HALL.y1 - 20, z], [midX + (z > midZ ? -24 : 30), 34, z], .5, 'dark');
    }

    // The far wall: dormitory and workshop windows in five rows, a lit control gallery and a hatch.

    P.box(m, W + 20, HALL.y1 + 6, 12, midX, HALL.y1 / 2 - 2, HALL.z1 + 6, 'hull');
    P.box(m, W - 20, 8, 6, midX, 30, HALL.z1 - 3, 'dark');
    P.box(m, W - 24, 1, 6.4, midX, 28, HALL.z1 - 3, 'lamp');

    // The hangar door between the pit and the hall: two closed leaves in a frame, a lit seam between them.

    const zD = C1.h / 2 - 1.5;
    P.box(m, 150, 6, 10, 0, 92, zD, 'plain');
    for (const s of [-1, 1]) {
      P.box(m, 8, 92, 10, s * 75, 46, zD, 'plain');
      P.box(m, 70, 86, 4, s * 36, 45, zD - 4, 'keel');
    }
    P.box(m, 1.4, 84, 1, 0, 45, zD - 6.2, 'lamp');
    P.box(m, 140, 1.2, 1, 0, 3, zD - 6.2, 'hazard');

    K.lamp({ p: C1.fp(midX, 60, HALL.z0 + 40), color: [.85, .9, 1], power: .7, range: 220 });
    K.lamp({ p: C1.fp(midX, 50, HALL.z1 - 60), color: [1, .78, .5], power: .3, range: 180 });
  }

  // Rooms behind the dorm windows: an openable module, so they show only while the rock is cut open.

  const bay = ctx.mod('Farside storage bay', { open: true });
  C1.Fm.decompose(bay.group.position, bay.group.quaternion, bay.group.scale);
  const ROOMC = [[1, .85, .6], [1, .95, .85], [.6, .9, 1], [.9, .78, .6]];
  const room = g => {
    const c = ROOMC[bay.rand() * ROOMC.length | 0], k2 = .3 + bay.rand() * .45, n = g.attributes.position.count;
    g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => c[i % 3] * k2), 3));
    bay.put('room', g);
  };
  for (let r = 0; r < 5; r++) for (let k = 0; k < 9; k++) if (bay.rand() < .8) room(new THREE.BoxGeometry(14, 10, 8).translate(HALL.x0 + 12 + k * 17, 14 + r * 14, HALL.z1 - 4.5).toNonIndexed());
  for (let r = 0; r < 4; r++) for (let k = 0; k < 10; k++) if (bay.rand() < .75) room(new THREE.BoxGeometry(8, 9, 14).translate(HALL.x0 + 4.5, 18 + r * 12, HALL.z0 + 30 + k * 17).toNonIndexed());
  bay.interior = true;
  bay.group.updateMatrix();

  // The cut round the hall: 12 m past its walls, from under its floor to just over the rock above it. The card's
  // pivot sits over C1's hood, inside the box, so the card opens the cut.

  const top = { y: 0 }, _q = new V();
  for (let i = 0; i <= 6; i++) for (let j = 0; j <= 6; j++) {
    _q.copy(C1.fp(HALL.x0 - 12 + (HALL.x1 - HALL.x0 + 24) * i / 6, 0, HALL.z0 - 16 + (HALL.z1 - HALL.z0 + 28) * j / 6)).normalize();
    top.y = Math.max(top.y, _q.multiplyScalar(rock.radius(_q)).sub(C1.F).dot(C1.c) + 6);
  }
  const hallBox = new THREE.Box3();
  for (const x of [HALL.x0 - 12, HALL.x1 + 12]) for (const y of [-6, top.y]) for (const z of [HALL.z0 - 16, HALL.z1 + 12]) hallBox.expandByPoint(C1.fp(x, y, z));
  const hallAt = C1.fp(-30, C1.yAp(-30, HALL.z0 - 4) + 40, HALL.z0 - 4);
  hallBox.expandByPoint(hallAt);

  // ---------- the comb pier ----------

  // The pier leans from the apron's normal toward +y, toward McNair (-x) and away from C1 (-z), so it stands out
  // past the rock's upper-left limb in the home view and its head hangs over open apron. It turns on its own axis
  // so its arms lie square to the home camera (HOME, the direction castle.js's home view looks from) and the comb
  // reads broadside there. Its frame: y along the pier, x along the arms, z toward the rail face. A root block,
  // square to the apron and turned with the pier, holds the slab's foot and the housing of the shaft the canisters
  // ride down into. The slab's floors lean with the pier, as a structure, not a home.

  const HOME = new V(-.492, -.227, .841);
  const PA = SY.clone().addScaledVector(new V(0, 1, 0), .45).addScaledVector(SX, -.4).addScaledVector(SZ, -.5).normalize();
  const PX = new V().crossVectors(PA, HOME).normalize(), PZ = new V().crossVectors(PX, PA);
  const Pm = new M4().makeBasis(PX, PA, PZ).setPosition(sp(PIER.x, 0, PIER.z)), pp = (x, y, z) => new V(x, y, z).applyMatrix4(Pm);
  const pier = K.at(Pm), { w: PW, t: PT } = PIER, hw = PW / 2, ht = PT / 2;
  const RX = PX.clone().addScaledVector(SY, -PX.dot(SY)).normalize(), RZ = new V().crossVectors(RX, SY);
  const Rm = new M4().makeBasis(RX, SY, RZ).setPosition(sp(PIER.x, 0, PIER.z)), root = K.at(Rm), Ri = Rm.clone().invert();

  // The root block covers the slab's foot and the shaft housing's footprint with 16 m to spare.

  const foot = new THREE.Box3();
  for (const x of [-PIER.w / 2, PIER.w / 2]) for (const [y, z] of [[60, -PIER.t / 2], [60, PIER.t / 2], [90, 10], [170, 10], [90, PIER.rail + 30], [170, PIER.rail + 30]]) foot.expandByPoint(pp(x * (y > 60 ? 46 / 90 : 1), y, z).applyMatrix4(Ri));
  const RW = foot.max.x - foot.min.x + 32, RD = foot.max.z - foot.min.z + 32, RCx = (foot.min.x + foot.max.x) / 2, RCz = (foot.min.z + foot.max.z) / 2;
  P.box(root, RW, 150, RD, RCx, 35, RCz, 'keel');
  P.box(root, RW + 12, 8, RD + 12, RCx, 108, RCz, 'dark');
  P.box(root, RW + 20, 4, RD + 20, RCx, 2, RCz, 'dark');
  for (const s of [-1, 1]) {
    P.box(root, RW + 20, .4, 3, RCx, 4.35, RCz + s * (RD / 2 + 8.5), 'hazard');
    P.box(root, 3, .4, RD + 14, RCx + s * (RW / 2 + 8.5), 4.35, RCz, 'hazard');
  }
  for (const s of [-1, 1]) P.box(root, 4, 120, RD - 20, RCx + s * (RW / 2 + 1), 50, RCz, 'keel');
  K.lamp({ p: new V(RCx - RW / 2 - 30, 70, RCz).applyMatrix4(Rm), color: [1, .72, .42], power: .6, range: 220 });
  K.lamp({ p: new V(RCx + RW / 2 + 30, 70, RCz).applyMatrix4(Rm), color: [.85, .9, 1], power: .6, range: 220 });

  const H0 = 90, H1 = 170, HX = 46, HZ0 = 10, HZ1 = PIER.rail + 30, SH = 16;
  P.box(pier, HX * 2, H1 - H0, PIER.rail - SH - HZ0, 0, (H0 + H1) / 2, (HZ0 + PIER.rail - SH) / 2, 'keel');
  P.box(pier, HX * 2, H1 - H0, HZ1 - PIER.rail - SH, 0, (H0 + H1) / 2, (HZ1 + PIER.rail + SH) / 2, 'keel');
  for (const s of [-1, 1]) P.box(pier, HX - SH, H1 - H0, SH * 2, s * (HX + SH) / 2, (H0 + H1) / 2, PIER.rail, 'keel');
  P.box(pier, SH * 2, 2, SH * 2, 0, H0 + 12, PIER.rail, 'dark');
  for (const s of [-1, 1]) {
    P.box(pier, SH * 2 + 4, .6, 2, 0, H1 + .3, PIER.rail + s * (SH + 1), 'hazard');
    P.box(pier, 2, .6, SH * 2, s * (SH + 1), H1 + .3, PIER.rail, 'hazard');
  }

  // The slab: plated, lit window faces, pilasters on its edges, dark floor bands and a chamfered head.

  const [Y0, Y1] = PIER.slab;
  P.box(pier, PW, Y1 - Y0, PT, 0, (Y0 + Y1) / 2, 0, 'slab');
  for (const s of [-1, 1]) {
    P.box(pier, 8, Y1 - Y0 + 4, PT + 4, s * (hw + 2), (Y0 + Y1) / 2, 0, 'plain');
    P.box(pier, 3, Y1 - Y0 - 40, 2, s * (hw - 14), (Y0 + Y1) / 2 + 10, ht + 1, 'dark');
  }
  for (let y = Y0 + 120; y < Y1 - 20; y += 140) P.box(pier, PW + 6, 5, PT + 3, 0, y, 0, 'dark');
  hexa(pier, 'plain', [
    new V(-hw - 6, Y1, -ht - 2), new V(hw + 6, Y1, -ht - 2), new V(hw + 6, Y1, ht + 2), new V(-hw - 6, Y1, ht + 2),
    new V(-hw + 40, Y1 + 40, -ht + 2), new V(hw - 40, Y1 + 40, -ht + 2), new V(hw - 40, Y1 + 40, ht - 2), new V(-hw + 40, Y1 + 40, ht - 2),
  ]);

  // Rails for the cradle on the slab's +z face, from the catcher down to the housing.

  for (const s of [-1, 1]) P.box(pier, 3, PIER.mast - H1, 4, s * 10, (PIER.mast + H1) / 2, ht + 2.2, 'dark');
  P.beads(pier, [0, H1 + 10, ht + 1.2], [0, PIER.mast - 10, ht + 1.2], 40, 1.4, 'lamp');

  // The mast above the slab, the catcher's guide booms and the tug bay.

  P.box(pier, 46, PIER.mast - Y1 - 30, 22, 0, (Y1 + 40 + PIER.mast - 10) / 2 - 10, 0, 'keel');
  for (const [x, z] of [[-18, -8], [18, -8], [-18, 8], [18, 8]]) P.rod(pier, [x, Y1 + 30, z], [x, PIER.mast, z], 1.8, 'plain');
  P.arc(pier, 0, 26, PIER.mast - 4, PIER.mast + 2, 0, TAU, 'plain', 'dark');
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2 + Math.PI / 4, c = Math.cos(a), s = Math.sin(a);
    P.rod(pier, [c * 24, PIER.mast, s * 24], [c * 62, PIER.mast + 70, s * 62], 1.6, 'plain');
    P.box(pier, 4, 4, 4, c * 62, PIER.mast + 70, s * 62, 'dark');
    beacon(pp(c * 62, PIER.mast + 74, s * 62), [1, 1.3, 1.7, 1.3][k]);
  }
  const BAY = { x: 70, y: PIER.mast - 80 };
  P.box(pier, 44, 30, 36, BAY.x, BAY.y, 0, 'keel');
  P.box(pier, 40, 2, 32, BAY.x + 2, BAY.y - 14, 0, 'warm');
  P.box(pier, 58, 10, 10, (BAY.x + 23) / 2 - 2, BAY.y + 12, 0, 'plain');
  P.beads(pier, [26, BAY.y + 17.8, 0], [46, BAY.y + 17.8, 0], 5, 1.2, 'lamp');

  // The comb: five pairs of docking arms, silver trusses with lit panels, a clamp block and docking collar at each
  // end, and small craft at two of them.

  const ARMS = [[400, 175, 160], [530, 190, 200], [660, 160, 150], [790, 200, 185], [920, 165, 170]];
  const armEnds = [];
  for (const [y, la, lb] of ARMS) for (const [s, L] of [[-1, la], [1, lb]]) {
    const x0 = s * (hw + 4), x1 = s * (hw + 4 + L), xe = x1 + s * 13;
    P.box(pier, L, 20, 22, (x0 + x1) / 2, y, 0, 'plain');
    P.box(pier, L, 3, 3, (x0 + x1) / 2, y - 16, 7, 'dark');
    P.box(pier, L, 3, 3, (x0 + x1) / 2, y - 16, -7, 'dark');
    for (let k = 1; k < L / 22; k++) {
      const x = x0 + s * k * 22;
      for (const z of [-7, 7]) P.rod(pier, [x, y - 9, z], [x - s * 11, y - 16, z], .8, 'dark');
      if (k % 2) P.box(pier, 16, 4, 24, x, y + 12.2, 0, 'band');
    }
    P.box(pier, 30, 28, 30, xe, y, 0, 'keel');
    P.cyl(pier, 9, 9, y - 5, y + 5, 'dark', xe, 19);
    P.box(pier, 6, 6, 1, xe, y + 10, 15.6, 'lamp');
    armEnds.push(pp(xe, y, 0));
    beacon(pp(xe, y + 18, 0), [1.3, 1.7, 1][armEnds.length % 3]);
    K.lamp({ p: pp((x0 + x1) / 2, y + 50, 50), color: [.85, .9, 1], power: .3, range: 190 });
    K.lamp({ p: pp((x0 + x1) / 2, y + 50, -50), color: [1, .78, .5], power: .25, range: 190 });
  }

  // Floods on the slab's faces, and the catcher's work lights.

  for (const y of [200, 440, 680, 920]) for (const z of [-1, 1]) K.lamp({ p: pp(0, y, z * 110), color: z > 0 ? [1, .74, .46] : [.82, .9, 1], power: .8, range: 330 });
  K.lamp({ p: pp(0, PIER.mast + 30, 70), color: [.85, .9, 1], power: .6, range: 200 });
  K.lamp({ p: pp(0, PIER.rest - 30, 60), color: [.9, .92, 1], power: .8, range: 150 });
  for (const s of [-1, 1]) beacon(pp(s * (hw - 4), Y1 + 4, 0), 1.7);

  // ---------- apron dressing ----------

  // Floodlight masts round the apron, a pipe rack and two dish masts at its edge.

  const MASTS = [[-140, -150], [-330, 120], [120, 300], [350, -90], [-40, -330], [290, 260]];
  for (const [x, z] of MASTS) {
    P.rod(site, [x, -4, z], [x, 46, z], 1.4, 'dark');
    P.box(site, 8, 3, 4, x, 47, z, 'dark');
    P.box(site, 6, 1.6, .6, x, 47, z + 2.2, 'lamp');
    K.lamp({ p: sp(x, 50, z), color: [1, .72, .42], power: .9, range: 300 });
  }
  for (const [a, b] of [[[-150, 60], [-150, -75]], [[150, 40], [180, -150]]]) {
    for (const o of [-4, 4]) P.rod(site, [a[0] + o, 5, a[1]], [b[0] + o, 5, b[1]], 2, 'rust');
  }
  const DISHES = [sp(-372, 0, -150), sp(366, 0, -10)];
  for (const p of DISHES) { const l = p.clone().applyMatrix4(S.clone().invert()); P.rod(site, [l.x, -4, l.z], [l.x, 38, l.z], 2, 'dark'); P.box(site, 12, 4, 12, l.x, 38, l.z, 'plain'); }

  // Tank farms, plant modules and an antenna cluster on the apron's free ground, for Farside's bristling skyline.

  const tank = (x, z, r, h, key) => {
    P.cyl(site, r, r, -3, h, key, x, z);
    P.dome(K.at(new M4().makeTranslation(x, h, z).premultiply(S)), r, 0, .35, 'plain');
    P.arc(K.at(new M4().makeTranslation(x, 0, z).premultiply(S)), r - .2, r + .6, h * .6, h * .6 + 2, 0, TAU, 'dark', 'dark');
  };
  for (const [x, z, r, h, key] of [[-138, -270, 13, 28, 'plain'], [-104, -268, 13, 34, 'rust'], [-122, -300, 11, 24, 'plain'], [330, -205, 16, 34, 'rust'], [362, -230, 14, 30, 'plain'], [300, -240, 12, 26, 'plain']]) tank(x, z, r, h, key);
  for (const [x, z] of [[-121, -284], [331, -222]]) K.lamp({ p: sp(x, 70, z), color: [1, .72, .42], power: .5, range: 170 });
  P.box(site, 46, 22, 28, -300, 9, 232, 'hull');
  P.box(site, 32, 14, 22, -336, 5, 198, 'keel');
  P.box(site, 22, 30, 22, -268, 13, 196, 'plain');
  P.box(site, 30, 16, 42, -396, 6, 60, 'keel');
  P.box(site, 18, 8, 18, -396, 18, 60, 'hull');
  for (const [a, b] of [[[-300, 232], [-336, 198]], [[-268, 196], [-300, 232]], [[-396, 60], [-336, 198]]]) P.rod(site, [a[0], 12, a[1]], [b[0], 12, b[1]], 2.2, 'rust');
  for (const [x, z, h] of [[186, 336, 92], [206, 322, 64], [172, 318, 54]]) {
    P.rod(site, [x, -4, z], [x, h, z], 1.6, 'dark');
    for (let y = 18; y < h - 6; y += 18) P.box(site, 9, 1, 1, x, y, z, 'dark');
    beacon(sp(x, h + 2, z), [1, 1.7, 1.3][Math.round(h) % 3]);
  }
  K.lamp({ p: sp(-320, 60, 215), color: [.85, .9, 1], power: .5, range: 170 });

  // Mid-size fill between the caverns and out on the lobes: container stacks, two portal cranes and longer pipe
  // runs. Each piece stands on the rock under it, sunk 3 m.

  const ground = (x, z) => { _q.copy(sp(x, 0, z)).normalize(); return _q.multiplyScalar(rock.radius(_q)).sub(SO).dot(SY); };
  const onRock = (x, z, yaw = 0) => K.at(new M4().makeRotationY(yaw).setPosition(x, ground(x, z) - 3, z).premultiply(S));
  const BOXC = ['rust', 'plain', 'keel', 'rust', 'plain'];
  const stack = (x, z, yaw, rows, cols) => {
    const m = onRock(x, z, yaw);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const tiers = 1 + (rand() * 3 | 0);
      for (let t = 0; t < tiers; t++) P.box(m, 12, 6, 5.6, c * 13 - cols * 6.5, 3 + t * 6.15, r * 6.4, BOXC[rand() * BOXC.length | 0]);
    }
  };
  const rand = ctx.rng;
  for (const [x, z, yaw, rows, cols] of [[-230, 105, .3, 4, 4], [-30, -245, -.4, 3, 5], [255, -40, 1.2, 4, 3], [-430, -370, .7, 3, 4], [475, 300, -.5, 3, 3], [-480, 250, .2, 3, 4]]) stack(x, z, yaw, rows, cols);
  for (const [x, z, yaw] of [[-225, 135, .3], [262, -12, 1.2]]) {
    const m = onRock(x, z, yaw);
    for (const s of [-1, 1]) for (const f of [-1, 1]) P.rod(m, [s * 30, 0, f * 9], [s * 30, 58, f * 2], 1.4, 'hazard');
    P.box(m, 72, 6, 8, 0, 60, 0, 'hazard');
    P.box(m, 10, 6, 12, 8, 54.2, 0, 'dark');
    P.rod(m, [8, 51, 0], [8, 18, 0], .4, 'dark');
    beacon(new V(0, 64, 0).applyMatrix4(new M4().makeTranslation(x, ground(x, z) - 3, z).premultiply(S)), 1.3);
  }
  for (const [x, z] of [[-230, 120], [255, -25], [-440, -350], [-470, 240], [470, 285]]) K.lamp({ p: sp(x, ground(x, z) + 55, z), color: [1, .72, .42], power: .5, range: 190 });
  for (const [a, b] of [[[-150, 60], [-185, 150]], [[-150, -75], [-115, -255]], [[180, -150], [300, -200]], [[150, 40], [200, 55]]]) {
    for (const o of [-4, 4]) P.rod(site, [a[0] + o, 5, a[1]], [b[0] + o, 5, b[1]], 2, 'rust');
  }

  // ---------- the dormitories ----------

  // Six blocks hang from the rock on a terrace. Residents' up is -y, so each block hangs from its roof with its
  // floors at the outer end, where its windows are lit: hanging lanterns. A collar buries each roof in the rock.

  const dorms = [], DB = [[-1.8, -2.6, 150], [-1.8, 0, 120], [-1.8, 2.6, 165], [.4, -1.3, 110], [.4, 1.3, 140], [2.4, 0, 100]];
  const hatches = [];
  for (const [dθ, dφ, len] of DB) {
    const o = new THREE.Object3D(), W = 34;
    ctx.seat(o, DORM.θ + dθ, DORM.φ + dφ, { up: 'resident', end: 'roof', height: len, sink: 6 });
    o.updateMatrix();
    const m = K.at(o.matrix), lit = Math.round(len * .42);
    P.box(m, W, lit, W, 0, lit / 2, 0, 'hull');
    P.box(m, W, len - lit, W, 0, lit + (len - lit) / 2, 0, 'keel');
    P.box(m, W + 2, 3, W + 2, 0, lit, 0, 'dark');
    P.box(m, W + 10, 80, W + 10, 0, len + 34, 0, 'dark');
    P.box(m, W + 1, 2.5, W + 1, 0, 5.5, 0, 'warm');
    P.box(m, W + 2, 2, W + 2, 0, .85, 0, 'dark');
    for (const [x, z] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) P.box(m, 2.4, len - 6, 2.4, x * (W / 2 + .6), len / 2 + 2, z * (W / 2 + .6), 'plain');
    const foot = new V(0, -18, 0).applyMatrix4(o.matrix);
    K.lamp({ p: foot, color: [1, .78, .52], power: .55, range: 150 });
    beacon(new V(W / 2, -1.5, W / 2).applyMatrix4(o.matrix), [1, 1.3, 1.7][dorms.length % 3]);
    hatches.push({ p: new V(W / 2 + .5, 8, 0).applyMatrix4(o.matrix), n: new V(1, 0, 0).transformDirection(o.matrix) });
    dorms.push({ o, len, foot });
  }

  // Walkway tubes between neighbouring blocks at a third of their length.

  for (const [a, b] of [[0, 1], [1, 2], [3, 4], [0, 3], [2, 4], [3, 5], [4, 5]]) {
    const A = new V(0, dorms[a].len * .66, 0).applyMatrix4(dorms[a].o.matrix), Bv = new V(0, dorms[b].len * .66, 0).applyMatrix4(dorms[b].o.matrix);
    const k = K.at(null);
    beam(k, 'plain', A, Bv, 5, 5, new V(0, 1, 0));
  }

  // ---------- the reactor ----------

  // A helium-3 fusion plant on a terrace: the containment drum, the turbine hall and two radiator wings that glow a
  // dull red. It follows the ground, since it is machinery, so its hall carries no window grid. INVENTED placement
  // and look.

  const ro = new THREE.Object3D();
  ctx.seat(ro, REACTOR.θ, REACTOR.φ, { up: 'normal', sink: 4 });
  ro.updateMatrix();
  const R = K.at(ro.matrix), rp = (x, y, z) => new V(x, y, z).applyMatrix4(ro.matrix);
  P.box(R, 190, 14, 130, 0, 0, 0, 'dark');
  P.cyl(R, 44, 44, 4, 74, 'plain');
  P.dome(R, 44, 74, .5, 'plain');
  P.arc(R, 43, 45.4, 30, 38, 0, TAU, 'rust', 'dark');
  for (const y of [14, 54]) P.arc(R, 43.6, 46, y, y + 3, 0, TAU, 'rust', 'dark');
  P.box(R, 130, 34, 44, 0, 21, 78, 'keel');
  P.box(R, 134, 3, 48, 0, 39.5, 78, 'dark');
  for (const x of [-40, 0, 40]) P.cyl(R, 7, 6, 38, 64, 'rust', x, 92);
  for (const s of [-1, 1]) {
    P.rod(R, [s * 40, 50, 0], [s * 250, 58, 0], 4, 'dark');
    P.rod(R, [s * 40, 30, 8], [s * 120, 54, 4], 2.4, 'rust');
    for (let k = 0; k < 4; k++) {
      const x = s * (86 + k * 46);
      for (const side of [-1, 1]) {
        const tilt = side * -.35, put = (key, g) => R.put(key, P.tri(g.rotateX(tilt).translate(x, 58 + 28 * Math.sin(.35), side * 28 * Math.cos(.35)), key));
        put('dark', new THREE.BoxGeometry(40, 1.2, 56));
        for (let z = -22; z <= 22; z += 11) put('heat', new THREE.BoxGeometry(36, 1.6, 6).translate(0, 0, z));
      }
      P.box(R, 3, 3, 104, x - s * 21, 58 + 14, 0, 'dark');
    }
    beacon(rp(s * 252, 64, 0), [1.3, 1.7][s > 0 ? 0 : 1]);
  }
  K.lamp({ p: rp(0, 120, -60), color: [.85, .9, 1], power: .7, range: 260 });
  K.lamp({ p: rp(0, 60, 140), color: [1, .72, .42], power: .5, range: 180 });
  for (const s of [-1, 1]) K.lamp({ p: rp(s * 190, 30, 0), color: [1, .3, .14], power: .08, range: 200 });
  hatches.push({ p: rp(65.5, 10, 78), n: new V(1, 0, 0).transformDirection(ro.matrix) });
  const rDish = [rp(-70, 0, -60), rp(80, 0, -55)];
  for (const p of rDish) { const l = p.clone().applyMatrix4(ro.matrix.clone().invert()); P.rod(R, [l.x, -2, l.z], [l.x, 34, l.z], 1.8, 'dark'); P.box(R, 10, 4, 10, l.x, 34, l.z, 'plain'); }

  // ---------- movers and life ----------

  const L = life(ctx, K, {
    caves, pier: { Pm, pp, rest: PIER.rest, rail: PIER.rail, top: PIER.mast, root: H1, bay: pp(BAY.x, BAY.y, 0) },
    bowl: { floor, ring: RINGS, bore: BOWL.bore }, pts, armEnds, hatches,
    dishes: [
      { p: sp(...DISHES[0].clone().applyMatrix4(S.clone().invert()).setY(42).toArray()), n: SY.clone(), yaw: .4 },
      { p: sp(...DISHES[1].clone().applyMatrix4(S.clone().invert()).setY(42).toArray()), n: SY.clone(), yaw: 2.2 },
      { p: rp(-70, 38, -60), n: new V(0, 1, 0).transformDirection(ro.matrix), yaw: 1.1 },
      { p: rp(80, 38, -55), n: new V(0, 1, 0).transformDirection(ro.matrix), yaw: 3.4 },
    ],
  });

  const made = K.finish(ctx.group);
  L.attach(made);

  // ---------- places and views ----------

  const orbit = (d, dist) => { d = d.clone().normalize(); return { az: Math.atan2(d.z, d.x), pol: Math.acos(THREE.MathUtils.clamp(d.y, -1, 1)), dist }; };
  const sd = (x, y, z) => new V(x, y, z).transformDirection(S);
  ctx.place({
    name: 'Farside Docking Ports', label: 'Docking Ports', pri: 1,
    text: 'Caverns cut into the rock for bulky freighters, with storage bays behind them. Helium-3 from the Moon comes in here.',
    note: 'Name and facts from Shadow of the Beanstalk. Shape, size and placement invented.',
    m: bay, at: hallAt, box: hallBox, normal: SY.clone(), view: orbit(sd(.15, .72, .68), 880),
  });
  ctx.place({
    name: 'Helium-3 pier', label: 'Helium-3 pier', pri: 1,
    text: 'Helium-3 canisters slung from the Moon are caught at its tip and carried down into the docks.',
    note: 'Name invented. Helium-3 deliveries from Shadow of the Beanstalk and The Worlds of Android. The comb shape follows the sourcebook art. Catcher, size and placement invented.',
    at: pp(0, 640, 0), normal: SY.clone(), view: orbit(PZ.clone().addScaledVector(SY, .6).addScaledVector(PX, .25), 2300),
  });
  ctx.place({
    name: 'Beanpod Launching Facility', label: 'Launch bowl', pri: 1,
    text: 'The far end of the launch line. Cargo pods from the tether run through the rock\'s core and shoot out here.',
    note: 'Name from the Shadow of the Beanstalk map, the launch line through the core from its text. The ringed bowl follows the sourcebook art. Coil rings, size and placement invented.',
    at: new V(0, floor + 40, 0), normal: new V(0, 1, 0), view: { dist: 1700, pol: .62, az: 2.3 },
  });
  const dormAt = dorms.reduce((s, d) => s.add(new V(0, d.len * .5, 0).applyMatrix4(d.o.matrix)), new V()).multiplyScalar(1 / dorms.length);
  const dn = rock.surface(DORM.θ, DORM.φ, 80).n;
  ctx.place({
    name: 'Dormitories', label: 'Dormitories', pri: 2,
    text: 'Dock technicians live here for months at a time, in blocks that hang from the rock.',
    note: 'The dormitories are from Shadow of the Beanstalk. Shape, size and placement invented.',
    at: dormAt, normal: dn, view: orbit(dn.clone().add(new V(0, .9, 0)), 650),
  });
  const rn = new V(0, 1, 0).transformDirection(ro.matrix);
  ctx.place({
    name: 'Reactor', label: 'Reactor', pri: 2,
    text: 'Fusion power for Farside. Its radiator wings shed waste heat with a dull red glow.',
    note: 'Helium-3 fusion as station power is from The Worlds of Android. This reactor, its look and placement are invented.',
    at: rp(0, 40, 0), normal: rn, view: orbit(rn.clone().add(new V(0, 0, -.6).transformDirection(ro.matrix)), 900),
  });
  const hero = sp(-110, 420, -60);
  ctx.view({ name: 'Farside docks', ...orbit(PZ.clone().addScaledVector(SY, .9).addScaledVector(PX, -.45), 2700), px: hero.x, py: hero.y, pz: hero.z });
  ctx.view({ name: 'Launch bowl', dist: 2600, pol: .95, az: 2.6, px: 0, py: floor + 200, pz: 0 });

  return { update: L.update };
}
