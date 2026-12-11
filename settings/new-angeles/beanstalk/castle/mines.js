// Challenger Mines, on the Farside flank: three geodesic habitat domes on pedestals, headframes, covered conveyors and
// a lit ore rail to the Alpha Prospecting Processing Facility, the Humanity Labor offices, and the old carbon quarry
// with its disused mass-driver trench and the Lights Out tunnels. Names and facts come from Shadow of the Beanstalk
// (SotB:7428, 7452) and The Worlds of Android (NAD06:596, 3088, 3158-3160). Every shape, size and placement here is
// INVENTED at the sourcebook art's scale (PLAN §3.1).
//
// The site sits in Farside shadow, so the district reads by its own lamps. Static parts merge into one mesh per
// material and take a baked floodlight term (mines/kit.js). Movers are in mines/life.js.

import * as THREE from 'three';
import { kit, domeGeo, domeAtlas, signAtlas } from './mines/kit.js';
import { lights, trains, excavator, crew, puffs } from './mines/life.js';

const V = THREE.Vector3, D = Math.PI / 180;

// ---------- sites (θ from the Nearside pole, φ round it, degrees) ----------

const DOMES = [
  { name: 'dome1', θ: 128, φ: 77, r: 130, detail: 7 },
  { name: 'dome2', θ: 131, φ: 90.5, r: 110, detail: 6 },
  { name: 'dome3', θ: 127.5, φ: 101.5, r: 80, detail: 4 },
];
const ALPHA = { θ: 118.6, φ: 56, r: 190 };
const UNION = { θ: 148, φ: 80 };
const QUARRY = { θ: 112, φ: 15 };
const PIT = { θ: 124.5, φ: 67.5, r: 55 };
const HEADS = [{ θ: 126.5, φ: 58.5 }, { θ: 126.5, φ: 112 }];

// The ore rail, east end (loading shed) to west end (Alpha Prospecting's unloading shed).

const RAIL = [[122.8, 110], [122.4, 92], [121.2, 76], [119.6, 64], [118.8, 58.5]];

// The mass driver's straight trench at the quarry's lip. Its line keeps the floor at least 12 m under the ground
// on both walls, and both ends sit at nearly the same radius.

const DRIVER = { from: [88, 9], to: [90, 25], width: 44, depth: 20 };

// The Lights Out tunnel mouths: slots cut at the feet of the quarry's old bench cliffs. Each entry is the cliff
// foot (θ, φ) and the yaw in degrees that turns the slot's +y into the cliff; both come from probing the benched
// quarry. Mouth 1 carries the SXC gate.

const MOUTHS = [[111.5, 4.45, 91], [109.65, 8.45, 124], [106.4, 15, 180], [119.1, 16.05, -2]];
const SLOT = { w: 40, h: 50, depth: 8, edge: 3 };

export const STAMPS = [
  ...DOMES.map(d => ({ kind: 'flat', θ: d.θ, φ: d.φ, r: d.r * 1.15, depth: 6, edge: 40 })),
  { kind: 'flat', θ: ALPHA.θ, φ: ALPHA.φ, r: ALPHA.r, depth: 4, edge: 45 },
  ...HEADS.map(h => ({ kind: 'flat', θ: h.θ, φ: h.φ, r: 60, depth: 4, edge: 30 })),
  { kind: 'pit', θ: PIT.θ, φ: PIT.φ, r: PIT.r, depth: 26, edge: 16 },
  ...RAIL.slice(1).map((p, i) => ({ kind: 'trench', from: RAIL[i], to: p, width: 24, depth: 4, edge: 12 })),
  { kind: 'bench', θ: QUARRY.θ, φ: QUARRY.φ, r: 700, depth: 80, steps: 6 },
  ...MOUTHS.map(([θ, φ, yaw]) => ({ kind: 'slot', θ, φ, yaw, w: SLOT.w, h: SLOT.h, depth: SLOT.depth, edge: SLOT.edge })),
  { kind: 'trench', from: DRIVER.from, to: DRIVER.to, width: DRIVER.width, depth: DRIVER.depth, edge: 8, straight: true },
];

// Axes X, U, Z round an up vector U, for boxes in castle space.

const ortho = U => { const X = new V(0, 1, 0).cross(U); if (X.lengthSq() < 1e-6) X.set(1, 0, 0); X.normalize(); return [X, U, new V().crossVectors(X, U)]; };

const slerp = (a, b, t, out = new V()) => {
  const w = a.angleTo(b);
  if (w < 1e-6) return out.copy(a);
  return out.copy(a).multiplyScalar(Math.sin((1 - t) * w) / Math.sin(w)).addScaledVector(b, Math.sin(t * w) / Math.sin(w));
};

export async function build(ctx) {
  const { parts, rock, dirAt, group } = ctx, K = kit(ctx), R = ctx.rng, lamps = [];
  const LT = lights(group, 420), blink = [];

  // Lamps and light points never sit inside the rock: a point under the ground or less than 3 m over it rises
  // along its radius to 3 m.

  const lift = (p, h = 3) => { const d = p.clone().normalize(), g = rock.radius(d); return p.length() < g + h ? d.multiplyScalar(g + h) : p.clone(); };
  const SODIUM = [1, .72, .42], WHITE = [1, .9, .76], COOL = [.78, .88, 1], ORANGE = [1, .52, .2], DOT_NA = [1.2, .66, .24];
  const lamp = (p, color, power, range, dot = 2.6, k = 1) => {
    const l = { p: lift(p), color, power, range, k };
    lamps.push(l); ctx.lamp(l);
    if (dot) LT.add(l.p, color === SODIUM ? DOT_NA.map(c => c * dot / 2.6) : color.map(c => c * dot));
    return l;
  };
  const beacon = (p, color = [3.2, .3, .2], rate = 1.3, phase = R() * 6) => blink.push({ i: LT.add(lift(p, 1), color), color, rate, phase });
  const resUp = new V(0, -1, 0), puffSites = [];
  const atlas = signAtlas(R), rect = n => atlas.rects[n];

  // Text on a vertical face reads along the face's own vertical, turned toward castle +y (screen up in the default view).

  const txtUp = new V(0, 1, 0), vert = () => txtUp.clone();

  // The local direction in frame F that points toward Nearside along the ground.

  const toward = (F, w = resUp) => { const v = w.clone().transformDirection(F.inv); v.y = 0; return v.normalize(); };

  // ---------- domes ----------

  // Octagon faces sit at multiples of 45°, the buttress fins at 45° + k·90°, so the free faces are at k·90°.

  const snap90 = a => Math.round(a / (Math.PI / 2)) * Math.PI / 2;
  const domes = DOMES.map(d => {
    const F = K.frame(d.θ, d.φ, { span: d.r * 1.6 }), m = K.scratch(), r = d.r;
    const hp = r * .3, cy = hp + r * .4, base = -30, R0 = r * 1.06, R1 = r * .95;
    const rAt = y => R0 + (R1 - R0) * (y - base) / (hp - base);
    const ring = (y0, y1, key, closed) => m.put(key, parts.tri(new THREE.CylinderGeometry(rAt(y1), rAt(y0), y1 - y0, 8, 1, !closed).rotateY(Math.PI / 8).translate(0, (y0 + y1) / 2, 0), key));
    const nd = toward(F), ang = snap90(Math.atan2(nd.z, nd.x)), dn = new V(Math.cos(ang), 0, Math.sin(ang));

    // Pedestal: an octagon in three bands, the middle one with habitat windows, and four wedge buttresses that
    // cradle the dome, as the art draws it. Rust gathers on the dome's side a little left of the airlock.

    ring(base, r * .1, 'plate');
    ring(r * .1, r * .18, 'band');
    ring(r * .18, hp, 'plate', true);
    for (let k = 0; k < 4; k++) parts.fin(m, [[.84 * r, base + 8], [1.22 * r, base + 8], [1.22 * r, .1 * r], [1.06 * r, hp + .3 * r], [.9 * r, hp + .3 * r], [.84 * r, hp]], .16 * r, (k * 90 + 45) * D, 'plate');
    m.put('dome', domeGeo(r, d.detail, .42, R, ang + .9).translate(0, cy, 0));

    // A mast on top with a beacon, and uplights on the pedestal rim that wash the dome.

    parts.rod(m, [0, cy + r - 3, 0], [0, cy + r + 18, 0], .7, 'dark');
    beacon(F.at(0, cy + r + 19, 0));
    for (let k = 0; k < 6; k++) {
      const a = (k + .5) / 6 * Math.PI * 2, x = Math.cos(a) * (R1 + 2), z = Math.sin(a) * (R1 + 2);
      parts.box(m, 3, 1.6, 3, x, hp + .9, z, 'lamp');
      lamp(F.at(Math.cos(a) * (R1 + 9), hp + 6, Math.sin(a) * (R1 + 9)), WHITE, .22, r * 1.6, 0, 3.3);
    }

    // The airlock sits on the free face nearest Nearside, toward the rail, with hazard stripes round its door
    // and a lamp above.

    const r0 = rAt(0), ax = (x, y, z) => [dn.x * x - dn.z * z, y, dn.z * x + dn.x * z];
    parts.box(m, 30, 11, 15, ...ax(r0 + 9, 4.5, 0), 'plate', -ang);
    parts.box(m, 1.4, 12.6, 16.6, ...ax(r0 + 23.6, 4.5, 0), 'hazard', -ang);
    parts.box(m, .4, 6, 7, ...ax(r0 + 24.5, 4, 0), 'warm', -ang);
    parts.box(m, 2, 1.2, 4, ...ax(r0 + 25, 12, 0), 'lamp', -ang);
    lamp(F.at(...ax(r0 + 30, 14, 0)), WHITE, .6, 90);
    puffSites.push({ p: F.at(...ax(r0 + 25, 4, 0)), n: F.dir(dn.x, 0, dn.z) });

    // Four floodlight masts round the pad. Their pools light the pad and the pedestals' feet.

    for (let k = 0; k < 4; k++) {
      const a = ang + (k * 90 + 40) * D, x = Math.cos(a) * r * 1.34, z = Math.sin(a) * r * 1.34, gy = K.groundY(F, x, z), top = gy + r * .3 + 24;
      parts.box(m, 2.4, top - gy + 6, 2.4, x, (top + gy - 6) / 2, z, 'dark');
      parts.box(m, 7, 2.6, 3.6, x * .97, top + 1.4, z * .97, 'lamp', -a);
      lamp(F.at(x * .9, top, z * .9), WHITE, 1, r * 2.8, 2.6, .5);
    }

    // Dome numbers on the free faces either side of the airlock (INVENTED), resident-correct.

    const face = (β, y) => { const ap = rAt(y) * Math.cos(Math.PI / 8) + .5; return { c: F.at(Math.cos(β) * ap, y, Math.sin(β) * ap), n: F.dir(Math.cos(β), (R0 - R1) / (hp - base), Math.sin(β)) }; };
    const yS = (r * .18 + hp) / 2, hS = (hp - r * .18) * .5;
    for (const off of [-1, 1]) {
      const f = face(ang + off * Math.PI / 2, yS), s = rect(d.name);
      K.decal(f.c, f.n, vert(F.Y), hS * s.aspect, hS, s.rect, .9);
    }
    K.commit(m, F.M);
    return { ...d, F, hp, cy, rAt, dn, nd, ang, face, yS, hS, R0 };
  });

  // Protest marks (life 21): HUMAN FIRST sprayed on dome 2's pedestal, on the face above its airlock.

  {
    const d = domes[1], f = d.face(d.ang, d.yS), s = rect('spray'), h = d.hS * 1.1;
    K.decal(f.c, f.n, vert(d.F.Y), h * s.aspect, h, s.rect, .75);
  }

  // Links between the domes: lit habitat tubes in three straight runs on trestle posts, with collars at the
  // joints. Interior joints rise up to 10 m to clear low ground; under higher ground the tube runs as a tunnel.

  const height = q => q.length() - rock.radius(q.clone().normalize());
  const raise = (q, h) => q.addScaledVector(q.clone().normalize(), h);
  for (let i = 0; i < domes.length - 1; i++) {
    const a = domes[i], b = domes[i + 1];
    const pa = a.F.at(0, a.r * .14, 0), pb = b.F.at(0, b.r * .14, 0), dir = pb.clone().sub(pa).normalize();
    const J = [0, 1 / 3, 2 / 3, 1].map(t => pa.clone().addScaledVector(dir, a.R0 - 6).lerp(pb.clone().addScaledVector(dir, -(b.R0 - 6)), t));
    const lifted = [0, 0, 0, 0];
    for (let pass = 0; pass < 6; pass++) for (let s = 0; s < 3; s++) {
      let need = 0;
      for (let k = 1; k < 12; k++) need = Math.max(need, 8 - height(J[s].clone().lerp(J[s + 1], k / 12)));
      for (const j of [s, s + 1]) if (j > 0 && j < 3 && need > 0) { const h = Math.min(need, 10 - lifted[j]); if (h > 0) { raise(J[j], h); lifted[j] += h; } }
    }
    for (let s = 0; s < 3; s++) {
      const P = [J[s], J[s + 1]], U = P.map(q => q.clone().normalize());
      K.sweep('hull', P, U, 10, 8, -4, { bottom: true });
      const n = Math.max(1, Math.round(J[s].distanceTo(J[s + 1]) / 22)), Q = [], QU = [];
      for (let k = 1; k < n; k++) { const q = J[s].clone().lerp(J[s + 1], k / n); Q.push(q.addScaledVector(q.clone().normalize(), -4)); QU.push(q.clone().normalize()); }
      if (Q.length) K.posts('dark', Q, QU, 1, 3);
      if (s) {
        const t = J[s + 1].clone().sub(J[s - 1]).normalize(), u = J[s].clone().normalize(), z = new V().crossVectors(t, u).normalize();
        K.box('plate', J[s], t, new V().crossVectors(z, t), z, 5, 10.8, 12.8);
        K.posts('dark', [J[s].clone().addScaledVector(u, -5.4)], [u], 1, 4.4);
      }
    }
  }

  // ---------- the ore rail (life 18) ----------

  // The path runs on great circles between the waypoints, 6 m apart, on a graded bed: the upper envelope of the
  // ground, smoothed, so dips become trestles.

  const dirs = [];
  for (let s = 0; s < RAIL.length - 1; s++) {
    const a = dirAt(...RAIL[s]), b = dirAt(...RAIL[s + 1]), n = Math.ceil(a.angleTo(b) * 1900 / 6);
    for (let i = s ? 1 : 0; i <= n; i++) dirs.push(slerp(a, b, i / n));
  }
  const ground = dirs.map(d => rock.radius(d));
  let bed = ground.map((_, i) => Math.max(...ground.slice(Math.max(0, i - 5), i + 6)));
  for (let pass = 0; pass < 3; pass++) bed = bed.map((_, i) => { const w = bed.slice(Math.max(0, i - 6), i + 7); return w.reduce((x, y) => x + y) / w.length; });
  bed = bed.map((b, i) => Math.max(b, ground[i] + .8) + 1.2);
  const RP = dirs.map((d, i) => d.clone().multiplyScalar(bed[i])), RU = dirs.map(d => d.clone());
  const { S: RS } = K.sweep('dark', RP, RU, 17, 2.2, -1.8, { bottom: true });
  K.posts('dark', RP, RU, 4, 4);
  const side = (off, h = 0) => RP.map((p, i) => p.clone().addScaledVector(RS[i], off).addScaledVector(RU[i], h));
  const TA = side(4.6), TB = side(-4.6);
  for (const T of [TA, TB]) K.sweep('rust', T, RU, 3, .7, .4);

  // Lamp posts every 36 m on alternate edges of the bed's top (0.4 m over the path), a fixed-size dot each, and
  // sodium pools on the rock every 120 m.

  for (let i = 2, k = 0; i < RP.length - 2; i += 6, k++) {
    const off = k % 2 ? -7.6 : 7.6, foot = RP[i].clone().addScaledVector(RS[i], off).addScaledVector(RU[i], .4), top = foot.clone().addScaledVector(RU[i], 7.6);
    K.box('dark', foot.clone().addScaledVector(RU[i], 3.7), RS[i], RU[i], new V().crossVectors(RS[i], RU[i]), .6, 7.6, .6);
    K.box('lamp', top, RS[i], RU[i], new V().crossVectors(RS[i], RU[i]), 1.4, .8, 1.4);
    LT.add(top.clone().addScaledVector(RU[i], .8), DOT_NA.map(c => c * .95));
  }
  for (let i = 10; i < RP.length - 5; i += 20) lamp(RP[i].clone().addScaledVector(RU[i], 14), SODIUM, .55, 120, 0);

  // Sheds at both ends hide the trains' turn: the loading shed in the east, Alpha Prospecting's in the west.

  const shed = (i0, i1, key) => {
    const P = RP.slice(i0, i1 + 1), U = RU.slice(i0, i1 + 1);
    K.sweep(key, P, U, 24, 22, -8);
    const { S } = K.sweep('rust', P, U, 26, 1.6, 14.2);
    for (const off of [-12.6, 12.6]) K.sweep('warm', P.map((p, i) => p.clone().addScaledVector(S[i], off)), U, .8, .5, 11);
  };
  const last = RP.length - 1;
  shed(0, 14, 'plate');
  shed(last - 14, last, 'plate');
  for (const [i, j] of [[0, 1], [last, last - 1]]) {
    const t = RP[i].clone().sub(RP[j]).normalize();
    K.box('plate', RP[i].clone().addScaledVector(RU[i], 3).addScaledVector(t, .5), t, RU[i], new V().crossVectors(t, RU[i]).normalize(), 1.6, 23, 25.6);
  }

  // The loading station where the pit and the west headframe's conveyors drop ore into passing cars.

  const pitDir = dirAt(PIT.θ - 3.5, PIT.φ + 1);
  let iW = 20;
  RP.forEach((p, i) => { if (i > 20 && i < RP.length - 20 && p.angleTo(pitDir) < RP[iW].angleTo(pitDir)) iW = i; });
  const tW = RP[iW + 1].clone().sub(RP[iW - 1]).normalize(), zW = RS[iW];
  for (const off of [-12, 12]) K.box('rust', RP[iW].clone().addScaledVector(zW, off).addScaledVector(RU[iW], 5), tW, RU[iW], zW, 24, 14, 2.4);
  K.box('rust', RP[iW].clone().addScaledVector(RU[iW], 22), tW, RU[iW], zW, 28, 20, 26);
  K.box('plate', RP[iW].clone().addScaledVector(RU[iW], 32.6), tW, RU[iW], zW, 29, 1.4, 27);
  K.box('hazard', RP[iW].clone().addScaledVector(RU[iW], 11.4), tW, RU[iW], zW, 28.6, 1.4, 26.6);
  lamp(RP[iW].clone().addScaledVector(RU[iW], 40), WHITE, 1, 220, 2.6, .7);
  beacon(RP[iW].clone().addScaledVector(RU[iW], 34));
  const binTop = RP[iW].clone().addScaledVector(RU[iW], 30);

  // ---------- covered conveyors ----------

  // A straight gallery from a to b, lifted where the ground rises into it, on posts.

  const gallery = (a, b, w = 7, h = 6, key = 'rust') => {
    const n = Math.max(2, Math.ceil(a.distanceTo(b) / 8)), P = [], U = [];
    for (let k = 0; k <= n; k++) {
      const q = a.clone().lerp(b, k / n), { p, d } = K.onRock(q);
      P.push(q.length() < p.length() + 5 ? d.clone().multiplyScalar(p.length() + 5) : q);
      U.push(d);
    }
    K.sweep(key, P, U, w, h, -h / 2, { bottom: true });
    K.sweep('dark', P, U, w + .8, .6, h / 2);
    K.posts('dark', P, U, 3, 2.6, 1);
  };

  // ---------- headframes and the pit ----------

  const heads = HEADS.map(h => {
    const F = K.frame(h.θ, h.φ, { span: 80 }), m = K.scratch(), H = 92;
    const leg = (x, z, k) => [x * (1 - .52 * k), H * k, z * (1 - .5 * k)];
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) parts.rod(m, leg(11 * sx, 9 * sz, -.06), leg(11 * sx, 9 * sz, 1), 1.4, 'dark');
    for (let k = 0; k < 5; k++) {
      const a = k / 5, b = (k + 1) / 5;
      for (const s of [1, -1]) {
        parts.rod(m, leg(11 * s, 9, a), leg(11 * s, -9, b), .55, 'rust');
        parts.rod(m, leg(11, 9 * s, a), leg(-11, 9 * s, b), .55, 'rust');
      }
    }
    parts.box(m, 17, 6, 14, 0, H + 3, 0, 'plate');
    parts.box(m, 17.6, 1.2, 14.6, 0, H - .4, 0, 'hazard');
    for (const x of [-3.5, 3.5]) m.put('dark', new THREE.CylinderGeometry(8, 8, 1.6, 24).rotateX(Math.PI / 2).translate(x, H + 13, x > 0 ? 2.4 : -2.4));
    for (const z of [-5, 5]) parts.rod(m, [6, H, z], [44, -2, z * 1.4], 1.2, 'dark');

    // Hoist ropes from each sheave to the winder house and down the shaft.

    for (const x of [-3.5, 3.5]) {
      const z = x > 0 ? 2.4 : -2.4;
      parts.rod(m, [x + 1.5, H + 20.9, z], [40, 15.5, z * 1.6], .22, 'dark');
      parts.rod(m, [x - Math.sign(x) * 7.8, H + 13, z], [x - Math.sign(x) * 7.8, 4, z], .22, 'dark');
    }
    parts.box(m, 26, 18, 22, 52, 7, 0, 'hull');
    parts.box(m, 27, 1.4, 23, 52, 16.4, 0, 'plate');
    parts.box(m, 30, 16, 26, 0, 5, 0, 'rust');
    parts.box(m, 30.6, 1.4, 26.6, 0, 13.6, 0, 'hazard');
    parts.box(m, 8, 1.6, 4, 0, H + 7, 0, 'lamp');
    beacon(F.at(0, H + 22, 0));
    lamp(F.at(0, H - 6, 0), WHITE, 1.1, 190);
    lamp(F.at(52, 26, 0), WHITE, .5, 90, 0);

    // Tunnel mouths at the headframe's foot glow orange from the working levels below.

    for (const s of [-1, 1]) {
      const x = 2 * s * 16, z = 18 * s;
      parts.box(m, 12, 10, 3, x, 4, z, 'rockcut');
      parts.box(m, 7, 6, .4, x, 3.5, z + 1.7 * s, 'warm');
      lamp(F.at(x, 6, z + 10 * s), ORANGE, .8, 70, 0);
    }
    K.commit(m, F.M);
    return { F, top: F.at(0, 14, 0) };
  });

  const pitF = (() => {
    const pit = rock.surface(PIT.θ, PIT.φ, 120), rimDir = RP[iW].clone().sub(pit.p);
    rimDir.addScaledVector(pit.n, -rimDir.dot(pit.n)).normalize();
    const rim = K.onRock(pit.p.clone().addScaledVector(rimDir, PIT.r + 22), 30);
    return { o: rim.p.clone(), Y: rim.n.clone(), X: rimDir.clone().negate().addScaledVector(rim.n, rimDir.dot(rim.n)).normalize(), rimDir };
  })();
  pitF.Z = new V().crossVectors(pitF.X, pitF.Y);
  {

    // The excavator's plinth and the hopper beside it on the pit's rail side.

    const n = pitF.Y, x = pitF.X, z = pitF.Z;
    K.box('rust', pitF.o.clone().addScaledVector(n, 1), x, n, z, 32, 10, 28);
    const hop = pitF.o.clone().addScaledVector(x, 70 * Math.cos(1.25)).addScaledVector(z, 70 * Math.sin(1.25));
    for (const a of [-1.2, 1.9]) lamp(pitF.o.clone().addScaledVector(x, 40 + 60 * Math.cos(a)).addScaledVector(z, 60 * Math.sin(a)).addScaledVector(n, 30), WHITE, .9, 220, 2.6, .7);
    K.box('rust', hop.clone().addScaledVector(n, 10), x, n, z, 16, 24, 16);
    K.box('hazard', hop.clone().addScaledVector(n, 22.8), x, n, z, 16.6, 1.2, 16.6);
    lamp(hop.clone().addScaledVector(n, 34), WHITE, .9, 150);
    gallery(hop.clone().addScaledVector(n, 18), binTop);
    gallery(heads[0].top, binTop);
  }

  // The east headframe feeds the loading shed.

  gallery(heads[1].top, RP[6].clone().addScaledVector(RU[6], 14));

  // ---------- Alpha Prospecting Processing Facility ----------

  // The plant stands on its flat pad (r 190). The hall runs on from the end of the rail, so the trains unload
  // into it; tanks, spheres and a pipe rack flank it, and a retaining wall lines the pad's uphill cut.

  const alpha = (() => {
    const tEnd = RP[last].clone().sub(RP[last - 4]).normalize();
    const F = K.frame(ALPHA.θ, ALPHA.φ, { span: 200, X: tEnd }), m = K.scratch();
    const e = RP[last].clone().applyMatrix4(F.inv), ex = e.x, ez = e.z;
    const gy = (x, z) => Math.max(-14, K.groundY(F, x, z));
    const found = (w, d, x, z, top, key) => {
      const g = Math.min(...[[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]].map(([a, b]) => gy(x + a * w / 2, z + b * d / 2))) - 3;
      parts.box(m, w, top - g, d, x, (top + g) / 2, z, key);
      return g;
    };

    // The hall, its window bands, a stepped roof with a clerestory, roof units and skylights.

    const hx = ex + 94, hz = ez;
    found(180, 64, hx, hz, 46, 'plate');
    for (const y of [18, 34]) parts.box(m, 180.8, 6, 64.8, hx, y, hz, 'band');
    parts.box(m, 120, 16, 40, hx + 10, 53.5, hz + 4, 'plate');
    for (const z of [-31, 31]) parts.box(m, 181, 2, 3, hx, 46.6, hz + z, 'rust');
    for (const x of [-89, 89]) parts.box(m, 3, 2, 65, hx + x, 46.6, hz, 'rust');
    parts.box(m, 56, 14.4, 26, hx - 20, 68, hz + 4, 'band');
    for (let i = 0; i < 6; i++) parts.box(m, 7, 5, 9, hx + 76 + (i % 2) * 8.5, 48.5, hz - 20 + (i >> 1) * 17, i % 3 ? 'dark' : 'rust');
    for (let i = 0; i < 5; i++) parts.box(m, 3, .8, 34, hx + 18 + i * 11, 61.8, hz + 4, 'dim');

    // The unloading door where the rail meets the hall, and a lit loading dock on the long face.

    parts.box(m, .4, 18, 22, hx - 90.3, 9.5, hz, 'warm');
    for (const x of [-40, -14, 12]) parts.box(m, 12, 9, .4, hx + x, 5, hz + 32.3, 'warm');
    parts.box(m, 64, 1.2, 10, hx - 14, 12, hz + 37, 'plate');
    parts.box(m, 64.6, .8, .8, hx - 14, 12.6, hz + 42, 'hazard');
    lamp(F.at(hx - 14, 18, hz + 52), SODIUM, .6, 160, 0, .8);

    // Tanks on the far side with pipes into the hall, and a pipe rack along its face.

    for (let i = 0; i < 4; i++) {
      const x = hx - 45 + i * 30, z = hz - 74, g = gy(x, z) - 3;
      parts.cyl(m, 11, 11, g, 46, 'plate', x, z);
      parts.cyl(m, 11.6, 11.6, 30, 33, 'rust', x, z);
      parts.ball(m, 11, x, 46, z, 'plate', 1, .35);
      parts.rod(m, [x, 40, z + 10], [x, 40, hz - 32.5], 1.4, 'dark');
      lamp(F.at(x, 54, z - 16), WHITE, .35, 60, 0);
    }
    for (let x = -80; x <= 80; x += 20) {
      const g = gy(hx + x, hz - 46) - 2;
      parts.box(m, 1.4, 26 - g, 1.4, hx + x, (26 + g) / 2, hz - 46, 'dark');
      parts.box(m, 1.2, 1, 7, hx + x, 26.4, hz - 46, 'dark');
    }
    for (const [o, k] of [[-2.2, 'rust'], [0, 'plate'], [2.2, 'dark']]) parts.rod(m, [hx - 82, 27.8, hz - 46 + o], [hx + 82, 27.8, hz - 46 + o], .8, k);

    // Spheres on plinths beside the dock.

    for (let i = 0; i < 2; i++) {
      const x = hx + 40 + i * 36, z = hz + 70;
      found(14, 14, x, z, 8, 'dark');
      parts.ball(m, 15, x, 22, z, 'plate');
    }

    // The conveyor tower by the rail end feeds the hall roof through a covered gallery.

    const tx = ex + 26, tz = hz + 52, tg = gy(tx, tz) - 3;
    parts.box(m, 14, 86 - tg, 14, tx, (86 + tg) / 2, tz, 'rust');
    parts.box(m, 15, 1.4, 15, tx, 86.7, tz, 'plate');
    beacon(F.at(tx, 90, tz));
    beacon(F.at(hx - 20, 77, hz + 4));

    // Four floodlight masts round the yard.

    for (const [x, z] of [[hx - 100, hz - 56], [hx + 100, hz - 56], [hx - 100, hz + 56], [hx + 100, hz + 56]]) {
      const g = gy(x, z), top = 78;
      parts.box(m, 2.4, top - g + 6, 2.4, x, (top + g - 6) / 2, z, 'dark');
      parts.box(m, 6, 2.4, 3.4, x, top + 1.2, z, 'lamp');
      lamp(F.at(x, top, z), WHITE, 1, 320, 2.6, .7);
    }

    // A retaining wall where the pad cuts into rising ground, with a rust coping. It leaves the rail's way open.

    const aRail = Math.atan2(ez, ex);
    for (let a = 0; a < Math.PI * 2; a += 3 * D) {
      if (Math.abs(Math.atan2(Math.sin(a - aRail), Math.cos(a - aRail))) < 14 * D) continue;
      const h = Math.min(16, K.groundY(F, Math.cos(a) * 224, Math.sin(a) * 224) - 2);
      if (h < 6) continue;
      const x = Math.cos(a) * 196, z = Math.sin(a) * 196, ry = Math.atan2(-Math.cos(a), -Math.sin(a));
      parts.box(m, 10.7, h + 8, 4, x, (h - 8) / 2, z, 'plate', ry);
      parts.box(m, 11, 1.6, 5, x, h + .8, z, 'rust', ry);
    }
    K.commit(m, F.M);
    gallery(F.at(tx, 80, tz), F.at(hx - 62, 52, hz + 22), 7, 6);

    // The Alpha Prospecting mark (INVENTED look) on the hall face that looks toward home, between the window
    // bands, and along the roof's open strip for views from above.

    const s = rect('alpha'), toHome = new V(-5400, -2900, 9240).sub(F.at(hx, 30, hz)).normalize(), sz = F.Z.dot(toHome) > 0 ? 1 : -1;
    K.decal(F.at(hx, 26, hz + sz * 32.6), F.Z.clone().multiplyScalar(sz), vert(F.Y), 8.4 * s.aspect, 8.4, s.rect, 2.2);
    K.decal(F.at(hx - 10, 46.5, hz - 23.5), F.Y, F.Z.clone().multiplyScalar(F.Z.dot(txtUp) >= 0 ? 1 : -1), 11 * s.aspect, 11, s.rect, 1.8);
    puffSites.push({ p: F.at(hx + 92, 8, hz), n: F.X.clone() });
    return { F, at: F.at(hx, 30, hz) };
  })();

  // ---------- Humanity Labor offices ----------

  const union = (() => {
    const H = 44, F = K.frame(UNION.θ, UNION.φ, { up: 'resident', end: 'roof', height: H, span: 90, sink: 4 }), m = K.scratch();

    // A block hanging from the rock on a collar, floors level for residents, with a red banner (INVENTED look).
    // Its outer end, the lobby, has windows on every face, so the block reads as a lantern from outside.

    parts.box(m, 72, H, 46, 0, H / 2, 0, 'hull');
    parts.box(m, 52, 36, 34, 0, H + 17, 0, 'dark');
    K.box('hull', F.at(10, -6.5, 0), F.X, F.Y, F.Z, 54, 14, 36);
    parts.box(m, 73, 1.4, 47, 0, .2, 0, 'rust');
    parts.box(m, 55, 2, 37, 10, -11.6, 0, 'rust');
    parts.box(m, 10, 12, 12, -40, 8, 0, 'plate');
    for (const [x, z] of [[-30, -18], [-30, 18], [30, -18], [30, 18]]) parts.box(m, 3, 3, 3, x, -1.6, z, 'lamp');
    parts.rod(m, [24, -13.5, 10], [24, -40, 10], .5, 'dark');
    beacon(F.at(24, -41, 10));
    lamp(F.at(0, H + 2, 34), WHITE, .7, 140);
    lamp(F.at(40, H, 0), WHITE, .6, 120);
    lamp(F.at(10, -26, 0), WHITE, .5, 70, 0, 1.2);

    // A warm pool on the rock round the collar.

    lamp(F.at(-48, H - 10, 0), WHITE, .9, 170, 0, .3);
    K.commit(m, F.M);
    const s = rect('union'), w = 52;
    K.decal(F.at(36.6, H * .55, 0), F.X, vert(F.Y), w, w / s.aspect, s.rect, 1.1);
    puffSites.push({ p: F.at(-45.5, 8, 0), n: F.X.clone().negate() });
    return { F, at: F.at(0, H / 2, 0) };
  })();

  // ---------- the old carbon quarry, its mass-driver trench and Lights Out ----------

  const Q = rock.surface(QUARRY.θ, QUARRY.φ, 200);

  // The mass driver (NAD06:3160): a straight trench, rusted coil hoops over a guideway spine, lined walls and a
  // bulkhead at each end. The floor line is read back from the cut rock between 15% and 85% of its length, so the
  // parts follow the floor the rock actually has. Walls and hoops stand only where the ground on that side rises
  // well over the floor.

  const drv = (() => {
    const dA = dirAt(...DRIVER.from), dB = dirAt(...DRIVER.to), fl = k => { const d = slerp(dA, dB, k); return d.multiplyScalar(rock.radius(d)); };
    const f1 = fl(.15), f2 = fl(.85), T = f2.clone().sub(f1), span = T.length();
    T.normalize();
    const A = f1.clone().addScaledVector(T, -span * .15 / .7), B = f2.clone().addScaledVector(T, span * .15 / .7), len = A.distanceTo(B);
    const mid = A.clone().add(B).multiplyScalar(.5), U = mid.clone().normalize().addScaledVector(T, -mid.clone().normalize().dot(T)).normalize();
    const S = new V().crossVectors(T, U), n = Math.ceil(len / 10), P = [], UU = [], hw = DRIVER.width / 2;
    for (let i = 0; i <= n; i++) { P.push(A.clone().lerp(B, i / n).addScaledVector(U, .5)); UU.push(U); }
    K.sweep('dark', P, UU, 6, 3, 0);

    // Wall height on each side: the ground 10 m outside the wall over the floor. Runs break where it is low.

    const rise = (p, s) => { const q = p.clone().addScaledVector(S, s * (hw + 10)); return rock.radius(q.clone().normalize()) - q.length(); };
    const walls = { [-1]: P.map(p => rise(p, -1)), [1]: P.map(p => rise(p, 1)) };
    for (const s of [-1, 1]) {
      let lo = [], hi = [], N = [], cap = [], CN = [];
      const flush = () => { if (lo.length > 1) { K.skin('plate', lo, hi, N); K.skin('dark', hi, cap, CN); } lo = []; hi = []; N = []; cap = []; CN = []; };
      P.forEach((p, i) => {
        const h = walls[s][i];
        if (h < 5) return flush();
        const q = p.clone().addScaledVector(S, s * (hw + 1)), top = Math.min(h + 1.5, 40);
        lo.push(q.clone().addScaledVector(U, -3)); hi.push(q.clone().addScaledVector(U, top)); N.push(S.clone().multiplyScalar(-s));
        cap.push(q.clone().addScaledVector(U, top).addScaledVector(S, s * 3)); CN.push(U);
      });
      flush();
    }

    // Hoops every 36 m where both walls stand tall, some broken. The frame's y runs along the trench.

    const m = K.scratch(), M = new THREE.Matrix4().makeBasis(U, T, new V().crossVectors(U, T)).setPosition(A), tall = s => {
      const i = Math.round(s / len * n);
      return walls[-1][i] > 16 && walls[1][i] > 16;
    };
    for (let s = 30; s < len - 30; s += 36) {
      if (!tall(s)) continue;
      const broken = R() < .35, a0 = R() * 6.28, a1 = a0 + (broken ? 2.2 + R() * 2.6 : Math.PI * 2);
      parts.arc(m, 14, 19, s - 2.2, s + 2.2, a0, a1, 'rust', 'rust');
    }

    // An old launch carriage near B, the breech house at the head of the trench (A) and a bulkhead at each end.

    parts.box(m, 8, 30, 16, 6, len * .86, 0, 'rust');
    parts.box(m, 30, 36, 2 * hw - 4, 15, 20, 0, 'plate');
    parts.box(m, 1.4, 36.6, 2 * hw - 3.4, 30.4, 20, 0, 'rust');
    K.commit(m, M);
    const end = (p, t) => {
      const q = p.clone().addScaledVector(t, 12), h = Math.max(8, Math.min(40, rock.radius(q.clone().normalize()) - p.length() + 2));
      K.box('plate', p.clone().addScaledVector(U, h / 2 - 3).addScaledVector(t, 1.5), t, U, S, 3, h + 3, 2 * hw + 2);
    };
    end(A, T.clone().negate());
    end(B, T);
    beacon(A.clone().addScaledVector(U, 42).addScaledVector(T, 15), [3.2, .9, .2], .6);
    beacon(B.clone().addScaledVector(U, 12), [3.2, .9, .2], .6);
    for (let k = 1; k < 4; k++) {
      const s = k % 2 ? 1 : -1, g = K.onRock(A.clone().lerp(B, k / 4).addScaledVector(S, s * (hw + 26)), 20);
      lamp(g.p.clone().addScaledVector(g.n, 14), SODIUM, .45, 110);
    }
    for (let k = 1; k < 6; k += 2) lamp(A.clone().lerp(B, k / 6).addScaledVector(U, 18), SODIUM, .2, 90, 1.6, 4);
    return { A, B, mid: A.clone().lerp(B, .5), U };
  })();

  // Lights Out (SotB:7452): adit mouths in the quarry's old bench cliffs, airless and unlit. Each headwall stands
  // at true size against the back of its slot, with lined wing walls on the slot's sides as high as the ground
  // there. A gate, a stencil and one SXC beacon mark mouth 1; an SXC staging hut on its slot floor lights the face.

  const mouths = MOUTHS.map(([θ, φ, yaw], i) => {
    const c = dirAt(θ, φ), ex0 = new V(0, -1, 0).cross(c).normalize(), ey0 = new V().crossVectors(ex0, c).normalize();
    const Ys = ex0.clone().multiplyScalar(-Math.sin(yaw * D)).addScaledVector(ey0, Math.cos(yaw * D));
    const Z = Ys.clone().negate(), X = new V().crossVectors(c, Z), level = rock.radius(c);
    const M = new THREE.Matrix4().makeBasis(X, c, Z).setPosition(c.clone().multiplyScalar(level).addScaledVector(Ys, SLOT.h / 2 - 2));
    const at = (x, y, z) => new V(x, y, z).applyMatrix4(M), m = K.scratch();
    // The headwall is a block 10 m deep, so its back sinks into the cliff behind the slot.

    parts.box(m, 14, 29, 10, -15, 11.5, -3, 'plate');
    parts.box(m, 14, 29, 10, 15, 11.5, -3, 'plate');
    parts.box(m, 16, 12, 10, 0, 20, -3, 'plate');
    parts.box(m, 44.6, 1.4, 10.6, 0, 26.6, -3, 'rust');
    for (const x of [-7.4, 7.4]) parts.box(m, 1.2, 14, 10.2, x, 7, -3, 'rust');
    parts.box(m, 16, 1.2, 10.2, 0, 13.6, -3, 'rust');
    for (const x of [-8.8, 8.8]) parts.box(m, 1.6, 15.4, 1.6, x, 6.9, 2.9, 'rust');
    parts.box(m, 19.2, 1.6, 1.6, 0, 14.6, 2.9, 'rust');
    parts.box(m, 16, .6, 4, 0, .1, .6, 'dark');
    parts.box(m, 15, 13.4, .4, 0, 6.9, -7.6, 'void');
    if (i === 1) parts.box(m, 7, 9.5, .6, -3.3, 4.8, 1.6, 'hazard');

    // Wing walls in four 6 m steps, each as high as the ground beside it.

    for (const sx of [-1, 1]) for (let k = 0; k < 4; k++) {
      const z = 2 + k * 6 + 3, q = at(sx * 23, 0, z), h = Math.min(28, rock.radius(q.clone().normalize()) - level - 1);
      if (h < 3) continue;
      parts.box(m, 2, h + 3, 6.1, sx * 21.6, (h - 3) / 2, z, 'plate');
    }
    K.commit(m, M);

    // Unlit tunnels, but their portals catch a little light from the quarry floor.

    lamp(at(0, 8, 28), COOL, .25, 120, 0, 1.1);
    return { M, at, c: at(0, 8, 2), face: Z.clone(), up: c.clone() };
  });
  {
    const g = mouths[1], s = rect('gate'), h = 4.4;
    K.decal(g.at(0, 20, 2.15), g.face, vert(g.up), h * s.aspect, h, s.rect, 1);
    beacon(g.at(0, 29, 1), [.6, 1.4, 6], .45);

    // The staging hut on the slot floor in front of the gated mouth.

    const m = K.scratch(), M = g.M.clone().multiply(new THREE.Matrix4().makeTranslation(-11, 0, 40));
    parts.box(m, 16, 8, 10, 0, 2, 0, 'plate');
    parts.box(m, 16.6, 1, 10.6, 0, 4.6, 0, 'hazard');
    parts.box(m, 10, 1.6, .4, 0, 3.6, -5.25, 'warm');
    parts.rod(m, [5, 6, 0], [5, 30, 0], .6, 'dark');
    parts.box(m, 4, 2, 3, 5, 31, -1, 'lamp');
    K.commit(m, M);
    const hut = (x, y, z) => new V(x, y, z).applyMatrix4(M);
    lamp(hut(5, 30, -6), COOL, 1, 260, 2.6, .35);
    puffSites.push({ p: hut(-8.5, 3, 0), n: new V(-1, 0, 0).transformDirection(M) });
  }

  // A few old haul-road lamps on the quarry's rim, so its benches read from outside.

  for (const [θ, φ] of [[96, 2], [100, 32], [127, 30], [128, 2], [106, 8], [108, 26], [117, 4], [115, 30]]) {
    const { p, n } = rock.surface(θ, φ, 40);
    lamp(p.clone().addScaledVector(n, 16), SODIUM, .55, 300);
  }

  // ---------- the bioroid EVA crew (life 20) ----------

  const cable = (() => {
    const d = domes[1], start = d.F.at(d.dn.x * (d.R0 + 40), 0, d.dn.z * (d.R0 + 40));
    const heading = d.F.dir(Math.cos(d.ang + .9), 0, Math.sin(d.ang + .9)), P = [], U = [];
    for (let s = 0; s <= 190; s += 4) {
      const g = K.onRock(start.clone().addScaledVector(heading, s), 8);
      P.push(g.p.clone().addScaledVector(g.n, 1.1)); U.push(g.n);
    }
    K.sweep('dark', P, U, .3, .3, 0);
    for (let i = 0; i < P.length; i += 5) K.box('rust', P[i].clone().addScaledVector(U[i], -.6), ...ortho(U[i]), .6, 2.6, .6);
    const end = P[P.length - 1];
    K.box('dark', end.clone().addScaledVector(U[U.length - 1], 7), ...ortho(U[U.length - 1]), 1, 18, 1);
    beacon(end.clone().addScaledVector(U[U.length - 1], 17), [5, 3.6, .6], .9);
    lamp(end.clone().addScaledVector(U[U.length - 1], 12), COOL, .5, 70);
    return { P, U };
  })();

  // ---------- materials and meshes ----------

  // Plates are the kit's pale hull panels on a 6 m grid, so faces read as silver-white metal.

  const T = { plate: parts.seams(R), win: parts.windows('warm', R), rib: parts.ribbons('warm', R), rust: parts.streaks(R), haz: parts.hazard() };
  const dome = domeAtlas(R), glow = (c, k) => parts.glow(c, k);
  const mats = {
    plate: K.lit(0xd8d8d4, { map: T.plate, roughness: .5, metalness: .3 }),
    hull: K.lit(0xc8ccd0, { map: T.plate, emissive: 0xffffff, emissiveMap: T.win, emissiveIntensity: 2 }),
    band: K.lit(0x6a6f76, { map: T.plate, emissive: 0xffffff, emissiveMap: T.rib, emissiveIntensity: 2.2 }),
    dark: K.lit(0x2f343b, { roughness: .8 }),
    rust: K.lit(0xb0805e, { map: T.rust, metalness: .2, roughness: .85 }),
    rockcut: K.lit(0x2e2b28, { roughness: .95, metalness: 0 }),
    hazard: K.lit(0xffffff, { map: T.haz, roughness: .6, metalness: .1, emissive: 0xffffff, emissiveMap: T.haz, emissiveIntensity: .25 }),
    dome: K.lit(0xffffff, { map: dome.map, vertexColors: true, emissive: 0xffffff, emissiveMap: dome.emissive, emissiveIntensity: 1.4, roughness: .55, metalness: .15 }),
    lamp: glow(0xfff1d6, 2.6), warm: glow(0xffa860, 3.2), dim: glow(0xffc890, .9), void: new THREE.MeshBasicMaterial({ color: 0x000000 }),
  };
  K.finish(group, mats, lamps, { dome: [.07, .066, .058], plate: [.03, .03, .03], hull: [.025, .025, .025], rust: [.03, .028, .026] });

  // Signs on one mesh; the projection on dome 1 on its own, so it can flicker.

  const signMesh = (list, mat) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(list.pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(list.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(list.col, 3));
    const mesh = new THREE.Mesh(g, mat);
    mesh.userData.casts = false;
    group.add(mesh);
    return mesh;
  };
  const signs = signMesh(K.signs, new THREE.MeshBasicMaterial({ map: atlas.tex, vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  signs.name = 'mines:signs';

  // The projected HUMANITY LABOR sign (life 21) lies on dome 1 above its window ring, facing Nearside, thrown in
  // warm red from a protesters' projector on a mast out on the pad. Its text is resident-correct. The faint beam
  // shares the sign's mesh, so both cut out together.

  const proj = (() => {
    const d = domes[0], c = d.F.dir(d.nd.x * Math.cos(.32), Math.sin(.32), d.nd.z * Math.cos(.32)), up = txtUp.clone().addScaledVector(c, -txtUp.dot(c)).normalize();
    const right = new V().crossVectors(up, c), s = rect('project'), a = .46, b = a / s.aspect * 1.05, rr = d.r + 1.2, ctr = d.F.at(0, d.cy, 0);
    const list = { pos: [], uv: [], col: [] }, NX = 16, NY = 4, pt = (u, v) => c.clone().addScaledVector(right, u * a).addScaledVector(up, v * b).normalize().multiplyScalar(rr).add(ctr);
    const vtx = (p, u, v, k) => { list.pos.push(p.x, p.y, p.z); list.uv.push(u, v); list.col.push(...k); };
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const u0 = i / NX * 2 - 1, u1 = (i + 1) / NX * 2 - 1, v0 = j / NY * 2 - 1, v1 = (j + 1) / NY * 2 - 1;
      for (const [u, v] of [[u0, v0], [u1, v0], [u1, v1], [u0, v0], [u1, v1], [u0, v1]]) {
        vtx(pt(u, v), s.rect[0] + (u + 1) / 2 * (s.rect[2] - s.rect[0]), s.rect[1] + (v + 1) / 2 * (s.rect[3] - s.rect[1]), [1.25, .42, .3]);
      }
    }

    // The projector: a short mast on the pad, 150 m out from the dome along the sign's bearing.

    const out = d.F.dir(d.nd.x, 0, d.nd.z), foot = K.onRock(ctr.clone().addScaledVector(out, d.r + 150), 20), lens = foot.p.clone().addScaledVector(foot.n, 22);
    K.box('dark', foot.p.clone().addScaledVector(foot.n, 9), ...ortho(foot.n), 1.2, 26, 1.2);
    K.box('lamp', lens, ...ortho(foot.n), 3, 2, 3);
    LT.add(lens.clone().addScaledVector(foot.n, 1.6), [2.2, .7, .5]);
    const B = rect('beam').rect, um = (B[0] + B[2]) / 2, corners = [pt(-1, -1), pt(1, -1), pt(1, 1), pt(-1, 1)];
    for (let k = 0; k < 4; k++) {
      vtx(lens, um, B[3], [.04, .013, .009]);
      vtx(corners[k], B[0], B[1], [.016, .006, .004]);
      vtx(corners[(k + 1) % 4], B[2], B[1], [.016, .006, .004]);
    }
    const mesh = signMesh(list, new THREE.MeshBasicMaterial({ map: atlas.tex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    mesh.name = 'mines:projection';
    return mesh;
  })();

  // ---------- movers ----------

  const pf = (m) => ctx.patch(m);
  const moveTrains = trains(group, pf, LT, TA, TB, RU, { count: 3 });
  const moveArm = excavator(group, pf, pitF, LT, { yaw0: .62, reach: .62 });
  const moveCrew = crew(group, pf, LT, cable.P, cable.U);
  const movePuffs = puffs(group, puffSites);

  // ---------- places and views ----------

  // A card's orbit from a view direction v (castle space): the camera sits dist along v from the place.

  const along = (v, dist) => { v = v.clone().normalize(); return { dist, pol: Math.acos(v.y), az: Math.atan2(v.z, v.x) }; };
  const orbit = (at, dist, dPol = 0, dAz = .4) => { const n = at.clone().normalize(); return { dist, pol: Math.acos(n.y) + dPol, az: Math.atan2(n.z, n.x) + dAz }; };
  const mid = domes[1].F.at(0, domes[1].cy * .6, 0), alphaAt = alpha.at, unionAt = union.at;
  const CANON = 'Name and facts from Shadow of the Beanstalk. Shape, size and placement invented.';
  ctx.place({
    name: 'Challenger Mines', label: 'Mines', pri: 1, at: mid, view: orbit(mid, 1500, .25, .35),
    text: 'Domes over a maze of tunnels. Several companies dig here, Alpha Prospecting owns about a third, and more of the crews are bioroids every year.',
    note: `${CANON} Dome count from the book art; headframes, rail and dome numbers invented.`,
  });
  const lo = mouths[1];
  ctx.place({
    name: 'Lights Out', label: 'Lights Out', pri: 1, at: lo.c, normal: lo.face, view: along(lo.face.clone().addScaledVector(lo.up, .5).addScaledVector(new V().crossVectors(lo.up, lo.face), .25), 290),
    text: 'Abandoned mine tunnels, airless and unlit. SXC trainees find their way by suit radar while aggressor squads hunt them.',
    note: `${CANON} The tunnel mouths in the old quarry, the gate and the staging hut are invented.`,
  });
  ctx.place({
    name: 'Alpha Prospecting Processing Facility', label: 'Alpha Processing', pri: 2, at: alphaAt, view: orbit(alphaAt, 900, .2, -.35),
    text: 'Where the ore trains from the domes unload. Alpha Prospecting owns about a third of the mines and keeps buying claims.',
    note: 'Name from the Shadow of the Beanstalk map, ownership from its text. What the plant does, its shape, size and placement are invented.',
  });
  ctx.place({
    name: 'Humanity Labor', label: 'Humanity Labor', pri: 2, at: unionAt, view: along(unionAt.clone().normalize().addScaledVector(union.F.X, .9), 340),
    text: 'The local office of Humanity Labor, a union shop for human workers offworld.',
    note: 'Facts from The Worlds of Android (Farside offices). Shape, size and placement invented.',
  });
  const qAt = Q.p.clone();
  ctx.place({
    name: 'Old carbon quarry', label: 'Carbon quarry', pri: 2, at: qAt, view: orbit(qAt, 3600, -.05, .45),
    text: 'Carbon cut here went down to synchronous orbit to be woven into the Beanstalk. The benches are worked out now.',
    note: 'Name invented. The carbon stripped to weave the tether is from The Worlds of Android. Shape, size and placement invented.',
  });
  ctx.place({
    name: 'Mass-driver trench', label: 'Mass driver', pri: 2, at: drv.mid, normal: drv.U, view: { dist: 950, pol: Math.acos(drv.U.y) + .35, az: Math.atan2(drv.U.z, drv.U.x) - .55 },
    text: 'For the rock\'s last and most dangerous push into orbit, a magnetic launcher here threw part of it off as reaction mass.',
    note: 'Name invented. The magnetic launch is from The Worlds of Android. The trench, its hoops and its placement are invented.',
  });

  // The hero view looks up the flank from below the domes, so they stand on their pedestals against the stars,
  // with the rail, a headframe and the projection in frame.

  ctx.view({ name: 'Challenger Mines', dist: 1210, pol: 2.29, az: 1.58, px: -13, py: 1223, pz: 1407 });

  LT.dirty();
  return {
    update(t) {
      moveTrains(t);
      moveArm(t);
      moveCrew(t);
      movePuffs(t);
      for (const b of blink) { const k = Math.sin(t * b.rate * Math.PI * 2 + b.phase) > .55 ? 1 : .06; LT.tint(b.i, b.color[0] * k, b.color[1] * k, b.color[2] * k); }
      LT.dirty();

      // The projector cuts out now and then, as if someone keeps switching it off.

      const c = t % 53, off = c > 31 && c < 34.5 && Math.sin(t * 40) > -.6;
      proj.material.opacity = off ? .04 : .85 + .1 * Math.sin(t * 23);
    },
  };
}
