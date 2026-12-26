// A stretch where the loop's bore cuts through the colony's first mining works: a sliced hall with a buried drill head,
// an ore chute, footings, pipes and older tunnels behind grilles. The works, their names and dates are INVENTED.

import * as THREE from 'three';
import { HUE } from '../kit.js';
import { workings } from './sealed.js';

const V = THREE.Vector3, { sin, cos, asin, sqrt, max, min, abs, floor, PI } = Math, TAU = PI * 2;

export const OPEN = { len: 96, sides: 'both', lo: -6.4, hi: 6.4, walk: true };

// The hall behind the wall: X0 to X1 along the ride, from its floor to its roof, back to DEEP.

const X0 = -22, X1 = 25, FLOOR = -5, ROOF = 9.5, DEEP = 44, LO = -2.35, HI = 4.9, DRILL = [15, .2, 21];

export default async function build(K, a) {
  const { rnd } = K, W = workings(K, a, {
    key: 'founds', hoops: [.62, .78, .95], fog: [.0085, .0095, .011], haze: .009,

    // The survey's scanner draws a green line over the drill.

    glsl: `float sweep = vP.x * .5 - vP.z * .86 + 10.6 - 4. * sin(uTime * .5);
      c += vec3(.12, 1.3, .55) * exp(-sweep * sweep * 90.) * smoothstep(6.2, 5., distance(vP, vec3(15., .2, 21.)));`,
    lamps: [
      { p: [2, 6.8, 12], c: [3.2, 2.2, 1.15], r: 15 },
      { p: [9, 5.6, 27], c: [3.4, 2.1, 1], r: 17 },
      { p: [-13, 5.4, 25], c: [2.6, 1.7, .85], r: 15 },
      { p: [6, 2.4, 40], c: [1.1, 1.5, 1.9], r: 14 },
      { p: [10.5, -3.2, 14.5], c: [1.5, 1.75, 1.9], r: 8, on: '(.8 + .2 * sin(uTime * 2.1) * sin(uTime * 5.3))' },
      { p: [-34, 1.4, 11], c: [1.6, 1, .45], r: 7 },
      { p: [36, 1.6, 12], c: [.5, 1.2, 1], r: 7, on: '(.75 + .25 * sin(uTime * 1.3))' },
    ],
  });
  const { D: S, B } = W, bore = y => sqrt(max(B * B - y * y, 0)), concrete = { color: 0x9c968c, kind: 22 }, rust = { color: 0x6a6866, kind: 23, gloss: .5 }, steel = { color: 0x4c5254, kind: 23, gloss: .5 };
  const bump = (x, y, z) => .3 * sin(x * .7 + y * 1.1 + z * .3) + .22 * sin(x * 1.9 - z * 1.5 + 2) + .14 * sin(y * 3.1 + x * 2.7 + z * 2.2);
  const v = (x, y, z) => new V(x, y, z);

  // ---------- the bore ----------

  // The wall, with holes for the hall and the two older tunnels. cut(x, y) is true inside a hole.

  const mouths = [{ x: -34, y: .8, r: 2.3 }, { x: 36, y: 1, r: 2.3 }];
  const pos = [], cell = (x0, x1, t0, t1) => { const q = (x, t) => [x, B * sin(t), B * cos(t)], A = q(x0, t0), C = q(x1, t0), D = q(x0, t1), E = q(x1, t1); for (const p of [A, D, C, C, D, E]) pos.push(...p); };
  const T0 = asin(LO / B), T1 = asin(HI / B), rows = [];
  for (let i = 0; i < 40; i++) rows.push(T1 + (TAU - T1 + T0) * i / 40);
  for (let i = 0; i <= 24; i++) rows.push(T0 + TAU + (T1 - T0) * i / 24);
  const hole = (x, y) => (x > X0 && x < X1) || mouths.some(m => (x - m.x) ** 2 + (y - m.y) ** 2 < m.r ** 2);
  for (let x = -48; x < 48; x++) for (let j = 0; j < rows.length - 1; j++) {
    const near = j >= 40, y = B * sin((rows[j] + rows[j + 1]) / 2);
    if (near && hole(x + .5, y)) continue;
    cell(x, x + 1, rows[j], rows[j + 1]);
  }
  S.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)), { color: 0xffffff, kind: 21 });

  // The hoops and the crown light run on in step with the loop's own. In the hall they are bare rings.

  for (let s = Math.ceil((a.s - 47.9) / 12) * 12; s < a.s + 48; s += 12) {
    const x = s - a.s, big = s % 72 === 0, w = big ? .7 : .34, o = { color: 0xc4e4ff, glow: big ? 1.5 : .95 }, at = (t, r) => [r * sin(t), r * cos(t)];
    W.arch(S, x, w + .5, B - .1, B + .3, T0 - .02, PI - T0 + .02, 48, at, { color: 0x3c4246, gloss: .5 });
    W.arch(S, x, w, B - .2, B - .1, T0, PI - T0, 48, at, o);
  }
  S.box(0, B - .32, 0, 95.8, .3, .7, { color: 0x3c4246, gloss: .4 }).box(0, B - .4, 0, 95.8, .1, .3, { color: 0xc4e4ff, glow: 1.6 });
  for (const e of [-47.6, 47.6]) W.arch(S, e, .8, B - .3, B + .5, T0 - .02, PI - T0 + .02, 48, (t, r) => [r * sin(t), r * cos(t)], concrete);

  // Steel stringers hold the open side, and a rail runs along the walkway.

  for (const y of [LO + .15, .1, HI]) for (let x = X0; x < X1; x += 1) if (y !== .1) S.beam(v(x, y, bore(y) + .1), v(x + 1.02, y, bore(y) + .1), .3, .3, steel);
  for (const h of [.55, 1.05]) S.bar(v(X0, LO + h, 5.75), v(X1, LO + h, 5.75), .03, { color: HUE.hazard, gloss: .4 });
  for (let x = X0 + 1; x < X1; x += 2) S.bar(v(x, LO, 5.75), v(x, LO + 1.05, 5.75), .03, { color: HUE.hazard, gloss: .4 });

  await K.rest();

  // ---------- the hall ----------

  const heap = (x, z) => FLOOR + .12 * bump(x, 0, z) + 2.6 * Math.exp(-((x + 4.2) ** 2 + (z - 12) ** 2) / 10) + 2.4 * Math.exp(-((x - DRILL[0] - 3) ** 2 / 30 + (z - DRILL[2] - 5) ** 2 / 26)) + 1.6 * Math.exp(-(((z - DEEP) / 5) ** 2));
  const roof = (x, z) => ROOF + 1.4 * bump(x * .5, 2, z * .5) - .015 * (x * x) * .3;
  W.sheet(S, 60, 52, (p, q) => { const x = X0 - 1 + (X1 - X0 + 2) * p, z = bore(LO) + (DEEP - bore(LO)) * q; return [x, heap(x, z), z]; }, { color: 0x87817a, kind: 24 });
  W.sheet(S, 44, 40, (p, q) => { const x = X0 - 1 + (X1 - X0 + 2) * p, z = bore(HI) + (DEEP + 1 - bore(HI)) * q, k = min(1, q * 5); return [x, HI + (roof(x, z) - HI) * k, z]; }, { color: 0xffffff, kind: 20 });
  const back = x => DEEP + 1.6 * bump(x, 0, 0);
  W.sheet(S, 44, 18, (p, q) => { const x = X0 - 1 + (X1 - X0 + 2) * p, y = FLOOR - 1 + (ROOF + 3 - FLOOR) * q; return [x, y, back(x) + .9 * bump(x, y, 3)]; }, { color: 0xffffff, kind: 20 });
  for (const [x, e] of [[X0, -1], [X1, 1]]) W.sheet(S, 40, 18, (p, q) => { const y = FLOOR - 1 + (ROOF + 3 - FLOOR) * q, z0 = y > LO && y < HI ? bore(y) : bore(y < 0 ? LO : HI), z = z0 + (DEEP + 1 - z0) * p; return [x + e * (.5 + .9 * bump(z, y, x)) * min(1, p * 6), y, z]; }, { color: 0xffffff, kind: 20 });

  // The apron under the walkway, sliced concrete with its bars showing.

  W.sheet(S, 60, 4, (p, q) => [X0 + (X1 - X0) * p, LO + .1 + (FLOOR - LO - .4) * q, bore(LO) + .15 + .5 * q], concrete);

  // A row of footings under columns. The first row is cut by the bore: flat faces, bars bent out of them.

  const bars = (x, y, z, w, h, n, dir = -1) => { for (let i = 0; i < n; i++) { const p = v(x + (rnd() - .5) * w, y + rnd() * h, z - dir * .35), m = p.clone().add(v((rnd() - .5) * .15, (rnd() - .5) * .1, dir * (.6 + rnd() * .3))), q = m.clone().add(v((rnd() - .5) * .5, -.1 - rnd() * .45, dir * .1)); S.bar(p, m, .028, { ...rust, seg: 5 }).bar(m, q, .028, { ...rust, seg: 5 }); } };
  const column = (x, z, y1, broken = 0) => {
    S.box(x, FLOOR - .5, z, 3, 1.5, 3, concrete).box(x, FLOOR + 1, z, 2.2, .5, 2.2, concrete);
    S.box(x, FLOOR + 1.5, z, 1.3, y1 - FLOOR - 1.5, 1.3, concrete);
    if (broken) for (let i = 0; i < 9; i++) { const c = v(x + (i % 3 - 1) * .45, y1, z + (floor(i / 3) - 1) * .45), d = c.clone().add(v((rnd() - .5) * .2, .5 + rnd() * .7, (rnd() - .5) * .2)); S.bar(c, d, .03, { ...rust, seg: 5 }).bar(d, d.clone().add(v((rnd() - .5) * 1.2, .1 + rnd() * .2, (rnd() - .5) * 1.2)), .03, { ...rust, seg: 5 }); }
    else S.box(x, y1 - .5, z, 2.4, .7, 2.4, concrete);
    S.box(x, FLOOR + 2.4, z, 1.36, .5, 1.36, { color: HUE.hazard, kind: 7 });
  };
  for (const [x, z, b] of [[-19, 17, 0], [-16, 29, 0], [-4, 29, 0], [-4, 38, 0], [4, 36, 1], [20, 33, 0], [-16, 39, 0]]) column(x, z, b ? 1.5 : ROOF + .4, b);
  for (const [z, x0, x1] of [[17, -23, -14], [29, -23, 25], [38, -23, 1]]) { S.beam(v(x0, 8.6, z), v(x1, 8.6, z), .9, 1.2, concrete); if (x1 < 20) bars(x1, 8.1, z, .1, .9, 8, -1); }
  for (const [x, w] of [[-20.7, 2.4], [-12, 2.8], [21.5, 3.6]]) {
    W.sheet(S, 1, 14, (p, q) => { const y = LO + (HI - LO) * q; return [x + (p - .5) * w, y, bore(y) + .02]; }, concrete);
    for (const e of [-.5, .5]) W.sheet(S, 1, 14, (p, q) => { const y = LO + (HI - LO) * q; return [x + e * w, y, bore(y) + .02 + p * 2.6]; }, concrete);
    W.sheet(S, 1, 1, (p, q) => [x + (p - .5) * w, FLOOR + (ROOF - FLOOR) * q, 9], concrete);
    for (let i = 0; i < 9; i++) { const y = LO + .5 + i * .74, z = bore(y); for (let k = 0; k < 5; k++) S.bar(v(x + (k - 2) * w * .21, y, z + .2), v(x + (k - 2) * w * .21, y, z - .035), .05, { color: 0x7a3a1c, gloss: .5, seg: 7, open: false }); if (i % 3 === 1) bars(x, y, z, w * .8, .4, 3); }
  }

  await K.rest();

  // ---------- the drill head ----------

  // A cutter wheel 9 m across lies where it stopped, half under its own spoil, with its shield behind it.

  const Q = [new V(0, 1, 0), new V(), new V()], ax = new V(-.86, .05, -.5).normalize();
  Q[1].crossVectors(ax, Q[0]).normalize(); Q[0].crossVectors(Q[1], ax);
  const wheel = (T, o) => {
    const p = (t, r, f = 0) => o.clone().addScaledVector(Q[1], r * cos(t)).addScaledVector(Q[0], r * sin(t)).addScaledVector(ax, f), rod = (A, C, r, k) => T.bar(A, C, r, { seg: 16, open: false, ...k });
    rod(p(0, 0, -1), p(0, 0, 0), 4.3, { color: 0x5f5a52, kind: 23, gloss: .5, seg: 40 });
    for (let i = 0; i < 40; i++) { const t = i / 40 * TAU, u = (i + 1) / 40 * TAU; T.beam(p(t, 4.45, -.35), p(u, 4.45, -.35), .5, 1.5, { color: 0xb87a24, kind: 23, gloss: .5 }); if (i % 2) T.beam(p(t, 4.6, .35), p(t, 4.6, -1), .3, .3, { color: 0x8a8a86, gloss: .8 }); }
    for (let s = 0; s < 6; s++) {
      const t = s / 6 * TAU + .2;
      T.beam(p(t, .8, .15), p(t, 4.3, .15), .95, .55, { color: 0xc4852a, kind: 23, gloss: .5 });
      for (let k = 0; k < 5; k++) { const r = 1.15 + k * .72, e = k % 2 ? .1 : -.1, A = p(t + e / r, r, .62); T.bar(A.clone().addScaledVector(Q[1], -.07 * sin(t)).addScaledVector(Q[0], .07 * cos(t)), A.clone().addScaledVector(Q[1], .07 * sin(t)).addScaledVector(Q[0], -.07 * cos(t)), .3, { color: 0xb4b4b0, gloss: 1, seg: 18, open: false }); T.beam(p(t, r - .3, .42), p(t, r + .3, .42), .5, .18, { color: 0x2e2c2a }); }
      const m = t + PI / 6;
      T.beam(p(m, 1.5, .03), p(m, 4, .03), 1.05, .1, { color: 0x100e0d }); for (const e of [-.58, .58]) T.beam(p(m + e / 2.6, 1.6, .1), p(m + e / 3.8, 4.1, .1), .1, .26, { color: 0x8a8a86, gloss: .8 });
    }
    rod(p(0, 0, 0), p(0, 0, .75), 1.0, { color: 0xc4852a, kind: 23, gloss: .5, r1: .7 }); rod(p(0, 0, .7), p(0, 0, .95), .42, { color: 0xb4b4b0, gloss: 1 });
    for (let i = 0; i < 8; i++) { const t = i / 8 * TAU; rod(p(t, .72, .5), p(t, .72, .72), .07, { color: 0x2e2c2a, seg: 6 }); }
  };
  const O = v(...DRILL), H = K.deep();
  wheel(H, O);
  for (let k = 0; k < 4; k++) { const A = O.clone().addScaledVector(ax, -1.6 - k * 2.3), C = A.clone().addScaledVector(ax, -2.1); S.bar(A, C, 4.35, { color: 0x6c7270, kind: 23, gloss: .4, seg: 40, open: true }).bar(C, C.clone().addScaledVector(ax, -.2), 4.55, { ...steel, seg: 40, open: true }); }
  for (let i = 0; i < 10; i++) { const t = i / 10 * TAU, p = f => O.clone().addScaledVector(Q[1], 4.55 * cos(t)).addScaledVector(Q[0], 4.55 * sin(t)).addScaledVector(ax, f); S.bar(p(-1.8), p(-7), .13, { color: 0x9a9a96, gloss: .8, seg: 7 }); }

  // ---------- the ore chute ----------

  // It comes down through the roof at the back, and the bore cut it off at the wall. A trickle still falls from it.

  const c0 = v(3.5, 9.5, 24), c1 = v(-4.2, 1.7, 8.2), cd = c1.clone().sub(c0).normalize(), cr = new V().crossVectors(cd, new V(0, 1, 0)).normalize(), cu = new V().crossVectors(cr, cd), cp = (t, r, h) => c0.clone().lerp(c1, t).addScaledVector(cr, r).addScaledVector(cu, h), ore = { color: 0xb0762c, kind: 23, gloss: .45 };
  S.beam(cp(0, 0, 0), cp(1, 0, 0), 2.6, .12, ore);
  for (const e of [-1, 1]) { S.beam(cp(0, e * 1.3, .7), cp(1, e * 1.3, .7), .1, 1.5, ore).beam(cp(0, e * 1.36, 1.45), cp(1, e * 1.36, 1.45), .26, .14, steel); for (let i = 0; i <= 12; i++) S.beam(cp(i / 12, e * 1.4, 0), cp(i / 12, e * 1.4, 1.4), .14, .12, steel); }
  for (let i = 0; i <= 12; i++) S.beam(cp(i / 12, -1.4, -.12), cp(i / 12, 1.4, -.12), .14, .16, steel);
  for (let i = 0; i < 90; i++) { const t = rnd(), q = cp(t, (rnd() - .5) * 2.2, .15); S.add(new THREE.IcosahedronGeometry(.1 + rnd() * .24, 0), { color: [0x77736b, 0x8f7d66, 0x3c3c42][i % 3], kind: 22, at: q }); }
  for (const t of [.22, .55, .86]) for (const e of [-1, 1]) { const A = cp(t, e * 1.5, -.2), f = v(A.x + e * .5, FLOOR, A.z); S.beam(A, f, .26, .26, rust); if (e > 0) S.beam(cp(t, -1.5, -.4), v(f.x, FLOOR + .8, f.z), .1, .1, rust); }
  for (let i = 0; i < 48; i++) { const t = rnd() * TAU, r = sqrt(rnd()) * 4.2, x = -4.2 + cos(t) * r, z = 11 + sin(t) * r, k = .08 + rnd() ** 2 * .3; if (z > 7) S.add(new THREE.IcosahedronGeometry(k, 0), { color: [0x8a857c, 0x9d8a70, 0x5c5c62][i % 3], kind: 22, at: [x, heap(x, z) + k * .1, z] }); }

  // ---------- pipes and trays, sliced open ----------

  // Each runs out of the rock and ends at the bore in a clean ring. Some still carry a stub on this side.

  const stub = (x, t, r, color, out = .16) => {
    const p = d => v(x, (B - d) * sin(t), (B - d) * cos(t)), o = { color, kind: 23, gloss: .5, seg: 22, open: true };
    S.bar(p(-.3), p(out), r, o).bar(p(-.3), p(out), r * .84, o).bar(p(-.05), p(.05 + r * r * .09), r * .86, { color: 0x080809, seg: 22, open: false });
    for (let i = 0; i < 22; i++) { const q = i => { const e = i / 22 * TAU, c = p(out + .005); return v(c.x + r * .92 * cos(e), c.y + r * .92 * sin(e) * cos(t), c.z - r * .92 * sin(e) * sin(t)); }; S.beam(q(i), q(i + 1), .05, r * .17, { color: 0xc4beb0, gloss: .9 }); }
  };
  for (const [x, y, r, c] of [[-45, 2.6, .62, 0x7a8a86], [-43.4, 2.9, .36, 0x9a5a34], [-42.6, 2.1, .24, 0x4a6a8a], [-41.8, 2.85, .24, 0x4a6a8a], [-27.6, -.9, .7, 0x8a8a7a], [-26, -1.4, .3, 0x9a5a34], [-25.9, 0, .22, 0xb08a2c], [-24.9, -.7, .22, 0xb08a2c],
    [28.4, 2.6, .8, 0x7a8a86], [30.4, 3, .34, 0x9a5a34], [28.1, .7, .26, 0x4a6a8a], [29.2, .6, .26, 0x4a6a8a], [30.3, .7, .26, 0x4a6a8a], [43, -.6, .55, 0x8a8a7a], [44.6, -.2, .3, 0xb08a2c]]) stub(x, asin(y / B), r, c);

  // Two cable trays with their cut cables fanned out.

  for (const [x, y] of [[-29.4, 2.7], [41.2, 2.5], [-39.6, -1.2]]) {
    const z = bore(y); S.box(x, y - .25, z + .2, 1.5, .06, .9, steel).box(x - .75, y - .25, z + .2, .06, .34, .9, steel).box(x + .75, y - .25, z + .2, .06, .34, .9, steel);
    for (let i = 0; i < 11; i++) { const p = v(x - .6 + i * .12, y - .14 + (i % 3) * .07, z + .4), q = v(p.x, p.y, z - .28), dx = (rnd() - .5) * .8, dy = .35 + rnd() * .8, c = [0x161618, 0x4a201c, 0x222c38, 0x4a3c1c, 0x161618][i % 5], o = { color: c, gloss: .3, seg: 6 }, bend = t => v(q.x + dx * t * t, q.y + .1 * sin(t * PI) - dy * t * t, q.z - .3 * sin(t * 1.9)); S.bar(p, q, .04, o); for (let k = 0; k < 6; k++) S.bar(bend(k / 6), bend((k + 1) / 6), .04, o); S.bar(bend(1), bend(1.07), .025, { color: 0xc07a44, gloss: 1, seg: 6 }); }
  }

  // Stray blocks of sliced concrete and lengths of old rail in the far wall.

  for (const [x, t, w, h] of [[-38, 2.75, 5, .36], [-20, 2.55, 3.4, .5], [-8, 3.05, 6, .22], [7, 2.7, 4.4, .42], [22, 2.95, 3, .34], [37, 2.6, 5.4, .46], [-45, 3.1, 3, .4], [-29, 3.2, 2.6, .3], [13.5, 3.15, 3.4, .3], [44, 3.2, 4, .3]]) {
    const f = (x, t, r = B - .05) => [x, r * sin(t), r * cos(t)];
    W.sheet(S, 4, 8, (p, q) => f(x + (p - .5) * w, t + (q - .5) * h + .03 * sin(p * 9)), concrete);
    for (let i = 0; i < w * 1.6; i++) for (const k of [-.3, 0, .3]) { const p = f(x + (i / 1.6 + .3 - w / 2) * .94, t + k * h, B), q = f(x + (i / 1.6 + .3 - w / 2) * .94, t + k * h, B - .1); S.bar(v(...p), v(...q), .055, { color: 0x7a3a1c, gloss: .5, seg: 7, open: false }); }
  }
  for (const [x, t, r] of [[-28, 2.8, .5], [-26.6, 2.72, .28], [-1, 2.75, .6], [1.1, 2.68, .3], [1.9, 2.8, .3], [30, 2.75, .7], [31.4, 2.66, .3], [32.1, 2.78, .3], [44, 2.75, .4], [-14.2, 2.9, .75], [-12.8, 2.8, .3], [-12.5, 2.93, .22], [16.6, 2.7, .45], [17.8, 2.78, .26], [17.8, 2.66, .2]]) stub(x, t, r, 0x8a6a4a);

  await K.rest();

  // ---------- the older tunnels ----------

  for (const [i, m] of mouths.entries()) {
    const z0 = bore(m.y), at = (t, r) => [m.x + r * cos(t), m.y + r * sin(t)];
    W.sheet(S, 40, 3, (p, q) => { const [x, y] = at(p * TAU, m.r + .75 - q * .75), z = bore(min(abs(y), 6)); return [x, y, z - (q > .9 ? .16 : q < .1 ? 0 : .16)]; }, concrete);
    W.sheet(S, 26, 14, (p, q) => { const [x, y] = at(p * TAU, m.r * (1 + .1 * bump(p * 20, q * 9, i))), z = bore(min(abs(y), 6)); return [x + q * q * 3 * (i ? 1 : -1), max(y, m.y - 1.7), z - .15 + q * 15]; }, { color: 0xffffff, kind: 20 });
    for (const x of [-2, -1.5, -1, -.5, 0, .5, 1, 1.5, 2]) { const h = sqrt(m.r ** 2 - x * x); S.bar(v(m.x + x, m.y - h, bore(m.y - h) - .05), v(m.x + x, m.y + h, bore(m.y + h) - .05), .055, { ...rust, seg: 7 }); }
    for (const y of [-1.2, 0, 1.2]) { const h = sqrt(m.r ** 2 - y * y); S.beam(v(m.x - h, m.y + y, bore(m.y + y) - .02), v(m.x + h, m.y + y, bore(m.y + y) - .02), .06, .14, rust); }
    for (const q of [2.5, 6, 9.5]) for (const e of [-1, 1]) { S.beam(v(m.x + e * 1.9 + (i ? .2 : -.2) * q * .3, m.y - 1.7, z0 + q), v(m.x + e * 1.6 + (i ? .2 : -.2) * q * .3, m.y + 1.6, z0 + q), .2, .2, rust); if (e > 0) S.beam(v(m.x - 1.8 + (i ? .06 : -.06) * q, m.y + 1.6, z0 + q), v(m.x + 1.8 + (i ? .06 : -.06) * q, m.y + 1.6, z0 + q), .2, .22, rust); }
    for (const e of [-.5, .5]) S.beam(v(m.x + e, m.y - 1.6, z0 + .3), v(m.x + e + (i ? 1.4 : -1.4), m.y - 1.6, z0 + 11), .08, .12, { ...rust, gloss: .8 });
    S.add(new THREE.IcosahedronGeometry(.12, 1), { color: i ? 0x9affd8 : 0xffb561, glow: 2, at: [m.x, m.y + 1.3, z0 + 4.6] });
    W.halo([m.x, m.y + 1.3, z0 + 4.5], i ? [.05, .16, .12] : [.2, .11, .04], 1.6);
  }

  // ---------- lamps, signs, people ----------

  // Cage lamps on a sagging wire, and two flood lamps on a stand by the drill.

  for (const [x, y, z, w] of [[2, 7, 12, 1], [9, 5.8, 27, 1], [-13, 5.6, 25, 1], [6, 2.6, 40, 0]]) {
    S.bar(v(x, y + .15, z), v(x, ROOF + 1, z), .025, { color: 0x1c1c1c }).add(new THREE.ConeGeometry(.42, .34, 14, 1, true), { ...steel, at: [x, y + .1, z] }).add(new THREE.IcosahedronGeometry(.17, 1), { color: w ? 0xffc27a : 0xbfe0ff, glow: 3, at: [x, y - .1, z] });
    W.halo([x, y - .1, z], w ? [.4, .24, .1] : [.12, .2, .3], 2.4);
    W.cone([x, y - .1, z], [0, -1, 0], 9, 5, w ? [.075, .048, .022] : [.03, .045, .06]);
  }
  for (const [p, q] of [[[-22, 6.4, 25], [-13, 6, 25]], [[-13, 6, 25], [9, 6.2, 27]], [[9, 6.2, 27], [25, 7, 25]], [[-22, 7, 12], [2, 7.3, 12]], [[2, 7.3, 12], [25, 6.6, 12]]]) S.sag(v(...p), v(...q), .03, .03, 10, { color: 0x1c1c1c });
  { const s = v(10.5, heap(10.5, 14), 14); for (let i = 0; i < 3; i++) S.bar(s.clone().add(v(cos(i * 2.1) * .7, 0, sin(i * 2.1) * .7)), s.clone().add(v(0, 1.3, 0)), .035, steel); S.bar(s.clone().add(v(0, 1.2, 0)), s.clone().add(v(0, 2.3, 0)), .04, steel);
    for (const e of [-.35, .35]) { const l = s.clone().add(v(e * .5, 2.3, -e)); S.beam(l, l.clone().add(v(.12, .06, .2)), .5, .34, { color: 0x2c2e30 }); S.beam(l.clone().add(v(.13, .06, .21)), l.clone().add(v(.16, .08, .25)), .42, .26, { color: 0xdceeff, glow: 3 }); }
    W.halo([s.x + .2, s.y + 2.4, s.z + .4], [.2, .26, .3], 1.6); W.cone([s.x + .2, s.y + 2.4, s.z + .3], [.35, .05, .8], 9, 3.6, [.05, .062, .07]); }

  // Signs. The names and the year are INVENTED.

  W.sign('WORKS 1', [-12, 3.35, bore(3.35) - .1], [0, -1], { size: .62, color: 0x3a2018 });
  W.sign('FIRST SHIFT 2051', [-12, 2.55, bore(2.55) - .1], [0, -1], { size: .24, color: 0x3a2018 });
  W.sign('OLD WORKS. NO ENTRY', [-34, 3.62, bore(3.62) - .24], [0, -1], { size: .26, color: 0xf0c84a, back: 0x24282a });
  W.sign('OLD WORKS. NO ENTRY', [36, 3.82, bore(3.82) - .24], [0, -1], { size: .26, color: 0xf0c84a, back: 0x24282a });
  W.sign('HERITAGE SURVEY', [-15.4, -1.5, 5.95], [0, -1], { size: .2, color: 0xdceeff, glow: .8, back: 0x1c3a4a });

  // A survey crew looks the drill over: one on the scaffold, one below it, one by the heap.

  const px = 9.2, pz = 17.4, py = heap(px, pz);
  for (const x of [0, 2.4]) for (const z of [0, 1.3]) S.bar(v(px + x, py - .3, pz + z), v(px + x, py + 4.2, pz + z), .045, { color: 0xc8c4b8, gloss: .6 });
  for (const h of [2.1, 3.2, 4.1]) for (const z of [0, 1.3]) S.bar(v(px, py + h, pz + z), v(px + 2.4, py + h, pz + z), .035, { color: 0xc8c4b8, gloss: .6 });
  S.box(px + 1.2, py + 2.1, pz + .65, 2.5, .08, 1.35, { color: 0x8a6a3c }).bar(v(px, py, pz), v(px + 2.4, py + 2.1, pz), .03, { color: 0xc8c4b8 });
  W.person(S, px + 1.5, py + 2.18, pz + .6, -.9, { arm: 1.5 });
  W.person(S, -8, heap(-8, 11), 11, 2.6, { suit: 0xc8b48a, trim: 0x3a8ca0, bend: .5, arm: .8 });
  W.person(S, 5.4, FLOOR + .1, 9, -2.9, { suit: 0xd8d2c4, trim: 0x3a8ca0, arm: .1 });
  for (const [x, z, c] of [[3.4, 10.4, 0x3f5a70], [4.4, 10.8, 0xb87a24], [3.8, 10.5, 0x54605a]]) S.box(x, FLOOR + (c === 0x54605a ? .8 : .05), z, .9, .75, .65, { color: c, kind: 2, gloss: .4, yaw: x });

  await K.rest();
  W.mesh(S);
  const turning = W.mesh(H, DRILL), spin = W.turn(DRILL[0], ax.x, ax.y, ax.z);

  // The surveyor who holds the scanner.

  const M = K.deep(), mx = 7.2, mz = 13.8, my = heap(mx, mz);
  W.person(M, mx, my, mz, -.75, { suit: 0xd8d2c4, trim: 0x2cff8a, arm: 1.1 });
  const man = W.mesh(M, [mx, my, mz]), sway = man.position.clone(), yup = new V(0, 1, 0);

  // Grains that trickle from the chute's cut lip.

  const G = K.deep(), lip = cp(1, 0, .1), grains = [];
  G.add(new THREE.IcosahedronGeometry(.04, 0), { color: 0xa89878, kind: 24 });
  const one = W.mesh(G, [0, 0, 0]), fall = new THREE.InstancedMesh(one.geometry, W.mat, 60), m4 = new THREE.Matrix4();
  one.removeFromParent();
  fall.frustumCulled = false;
  const lp = W.spot(lip.x, lip.y, lip.z), drop = lip.y - heap(lip.x, lip.z + .5);
  for (let i = 0; i < 60; i++) grains.push([rnd(), (rnd() - .5) * 1.8, rnd() * .5, .6 + rnd() * .9]);
  S.group.add(fall);

  for (let i = 0; i < 150; i++) { const x = X0 + rnd() * (X1 - X0), z = 7 + rnd() * 26; W.mote([x, FLOOR + .5 + rnd() * 11, z], [.17, .135, .09]); }

  // The wheel creeps, as it does when the survey turns it by hand. Moon gravity lets the grains fall slowly.

  const side = W.turn(lip.x, cr.x, cr.y, cr.z), out = W.turn(lip.x, cd.x, 0, cd.z), T = sqrt(2 * drop / 1.62);
  return W.done(t => {
    turning.setRotationFromAxisAngle(spin, .5 * (t * .09 + .12 * sin(t * .7)));
    man.position.copy(sway).addScaledVector(yup, .02 * sin(t * 1.3)); man.setRotationFromAxisAngle(yup, .22 * sin(t * .45));
    grains.forEach(([p, r, f, k], i) => { const u = (t / T + p + .2 * sin(p * 40)) % 1, d = u * T; m4.makeScale(k, k, k).setPosition(lp.x + side.x * r + out.x * (f + d * .35), lp.y + side.y * r - .81 * d * d, lp.z + side.z * r + out.z * (f + d * .35)); fall.setMatrixAt(i, m4); });
    fall.instanceMatrix.needsUpdate = true;
  });
}
