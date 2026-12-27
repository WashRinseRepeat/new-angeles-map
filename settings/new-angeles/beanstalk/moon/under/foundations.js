// A stretch where the loop's bore cuts through the colony's first mining works: a mined chamber with a buried drill head
// on a shelf, an ore chute, a grid of footings, rock pillars, pipes and older tunnels behind grilles. The works, their
// names and dates are INVENTED.

import * as THREE from 'three';
import { HUE } from '../kit.js';
import { workings } from './sealed.js';
import { ico } from '../solid.js';

const V = THREE.Vector3, { sin, cos, asin, sqrt, max, min, abs, floor, exp, PI } = Math, TAU = PI * 2;

export const OPEN = { len: 170, sides: 'both', lo: -6.4, hi: 6.4, walk: true };

// The bore runs E to each side of the anchor and opens to the chamber from X0 to X1, LO to HI up its wall. The chamber's
// plan reaches SPAN to each side and DEEP back. Past the opening FRONT meters of rock stay behind the bore. The floor
// rises at BENCH from FLOOR to the SHELF the drill lies on, and a spoil ramp crosses the bench at RAMP.

const E = 85, X0 = -70, X1 = 70, LO = -2.35, HI = 5.8, SPAN = 110, FRONT = 22, DEEP = 84, N = 3.3;
const FLOOR = -5, SHELF = -1, BENCH = 42, RAMP = -16, ROOF = 19, DRILL = [10, 2.8, 60], SIZE = 1.5, LIP = [-15, 1.7, 8.4];
const AX = new V(-.5, .06, -.86).normalize(), SW = [AX.z, -AX.x].map(n => n / Math.hypot(AX.x, AX.z));
const f3 = n => n.toFixed(3);

export default async function build(K, a) {
  const { rnd } = K, W = workings(K, a, {
    key: 'founds', hoops: [.62, .78, .95], fog: [.0085, .0095, .011], haze: .0058,

    // The survey's scanner draws a green line across the drill's face.

    glsl: `float sweep = vP.x * ${f3(SW[0])} + vP.z * ${f3(SW[1])} - ${f3(SW[0] * DRILL[0] + SW[1] * DRILL[2])} - 6. * sin(uTime * .5);
      c += vec3(.12, 1.3, .55) * exp(-sweep * sweep * 10.) * smoothstep(9.8, 8., distance(vP, vec3(${DRILL.join(', ')})));`,
    lamps: [
      { p: [0, 3.1, 49], c: [4.3, 4, 3.5], r: 34, dir: [.67, -.02, .74], cone: .72 },
      { p: [22, 3.1, 50], c: [2.6, 3.5, 4.3], r: 32, dir: [-.77, -.02, .64], cone: .72 },
      { p: [-45, 10.5, 26], c: [3.2, 2.2, 1.15], r: 38 },
      { p: [-10, 8, 15], c: [3, 2, 1], r: 22 },
      { p: [30, 9.5, 24], c: [3, 2.1, 1.1], r: 32 },
      { p: [37, 7, 54], c: [3.2, 2.2, 1.2], r: 34 },
      { p: [-34, 11, 60], c: [2.6, 1.8, .95], r: 36 },
      { p: [68, 7, 64], c: [2.6, 1.7, .8], r: 30, on: '(.85 + .15 * sin(uTime * 2.1) * sin(uTime * 5.3))' },
      { p: [-79, 1.4, 11], c: [1.6, 1, .45], r: 7 },
      { p: [79, 1.6, 12], c: [.5, 1.2, 1], r: 7, on: '(.75 + .25 * sin(uTime * 1.3))' },
    ],
  });
  const { D: S, B } = W, bore = y => sqrt(max(B * B - y * y, 0)), concrete = { color: 0x9c968c, kind: 22 }, rust = { color: 0x6a6866, kind: 23, gloss: .5 }, steel = { color: 0x4c5254, kind: 23, gloss: .5 }, rock = { color: 0xffffff, kind: 20 };
  const bump = (x, y, z) => .3 * sin(x * .7 + y * 1.1 + z * .3) + .22 * sin(x * 1.9 - z * 1.5 + 2) + .14 * sin(y * 3.1 + x * 2.7 + z * 2.2);
  const v = (x, y, z) => new V(x, y, z), clamp01 = t => min(1, max(0, t)), smooth = t => { t = clamp01(t); return t * t * (3 - 2 * t); };

  // Long parts go in pieces of about 10 m, so they follow the loop's curve.

  const run = (x0, x1, f, n = Math.ceil((x1 - x0) / 10)) => { for (let i = 0; i < n; i++) f(x0 + (x1 - x0) * i / n, x0 + (x1 - x0) * (i + 1) / n); };

  // The shapes merge into a mesh at the end of each part of the build, so no step runs long.

  const flush = async () => { await K.rest(); W.mesh(S); await K.rest(); };

  // ---------- the bore ----------

  // The wall, with holes for the chamber and the two older tunnels. Cells are 2 m long, 1 m round the tunnels.

  const mouths = [{ x: -79, y: .8, r: 2.3 }, { x: 79, y: 1, r: 2.3 }];
  const pos = [], cell = (x0, x1, t0, t1) => { const q = (x, t) => [x, B * sin(t), B * cos(t)], A = q(x0, t0), C = q(x1, t0), D = q(x0, t1), F = q(x1, t1); for (const p of [A, D, C, C, D, F]) pos.push(...p); };
  const T0 = asin(LO / B), T1 = asin(HI / B), rows = [], xs = [];
  for (let i = 0; i < 32; i++) rows.push(T1 + (TAU - T1 + T0) * i / 32);
  for (let i = 0; i <= 24; i++) rows.push(T0 + TAU + (T1 - T0) * i / 24);
  for (let x = -E; x < E; x += mouths.some(m => abs(x - m.x) < 4.5) ? 1 : 2) xs.push(x);
  xs.push(E);
  const hole = (x, y) => (x > X0 && x < X1) || mouths.some(m => (x - m.x) ** 2 + (y - m.y) ** 2 < m.r ** 2);
  for (const [x0, x1] of [[-E, -E / 2], [-E / 2, 0], [0, E / 2], [E / 2, E]]) {
    pos.length = 0;
    for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < rows.length - 1; j++) {
      const near = j >= 32, y = B * sin((rows[j] + rows[j + 1]) / 2);
      if (xs[i] < x0 || xs[i] >= x1 || near && hole((xs[i] + xs[i + 1]) / 2, y)) continue;
      cell(xs[i], xs[i + 1], rows[j], rows[j + 1]);
    }
    S.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)), { color: 0xffffff, kind: 21 });
    await flush();
  }

  // The hoops and the crown light run on in step with the loop's own. Across the opening they are bare rings.

  const at = (t, r) => [r * sin(t), r * cos(t)];
  for (let s = Math.ceil((a.s - E + .1) / 12) * 12; s < a.s + E; s += 12) {
    const x = s - a.s, big = s % 72 === 0, w = big ? .7 : .34, o = { color: 0xc4e4ff, glow: big ? 1.5 : .95 };
    W.arch(S, x, w + .5, B - .1, B + .3, T0 - .02, PI - T0 + .02, 40, at, { color: 0x3c4246, gloss: .5 });
    W.arch(S, x, w, B - .2, B - .1, T0, PI - T0, 40, at, o);
  }
  run(-E + .2, E - .2, (x0, x1) => S.box((x0 + x1) / 2, B - .32, 0, x1 - x0, .3, .7, { color: 0x3c4246, gloss: .4 }).box((x0 + x1) / 2, B - .4, 0, x1 - x0, .1, .3, { color: 0xc4e4ff, glow: 1.6 }));
  for (const e of [-E + .4, E - .4]) W.arch(S, e, .8, B - .3, B + .5, T0 - .02, PI - T0 + .02, 40, at, concrete);

  // Steel stringers hold the open side, and a rail runs along the walkway. Its posts stand 6 m apart, so they do not
  // flicker past at speed.

  for (const y of [LO + .15, HI]) run(X0, X1, (x0, x1) => S.beam(v(x0, y, bore(y) + .1), v(x1, y, bore(y) + .1), .3, .3, steel));
  for (const h of [.55, 1.05]) run(X0, X1, (x0, x1) => S.bar(v(x0, LO + h, 5.75), v(x1, LO + h, 5.75), .03, { color: HUE.hazard, gloss: .4 }));
  for (let x = X0 + 1; x < X1; x += 6) S.bar(v(x, LO, 5.75), v(x, LO + 1.05, 5.75), .03, { color: HUE.hazard, gloss: .4 });
  await flush();

  // ---------- the chamber ----------

  // Its plan: the back wall is a rounded rectangle, back(x) deep. Past the opening the rock in front ramps out to FRONT.
  // Floor and roof run 2 m under the walls round them.

  const back = x => FRONT + (DEEP - FRONT) * (1 - min(1, abs(x) / SPAN) ** N) ** (1 / N);
  const front = (x, z0) => z0 + (FRONT - z0) * clamp01((abs(x) - X1 - 2) / 8);
  const rise = (x, z) => smooth((z - BENCH + 1.2 * bump(x * .35, 0, 1)) / (2.4 + 9 * exp(-(((x - RAMP) / 6) ** 2))) + .5);
  const ground = (x, z) => FLOOR + (SHELF - FLOOR) * rise(x, z) + .14 * bump(x, 0, z)
    + 2.4 * exp(-((x - LIP[0]) ** 2 + (z - LIP[2] - 3) ** 2) / 12)
    + 3.6 * exp(-((x - DRILL[0] - 2) ** 2 / 48 + (z - DRILL[2] + 3) ** 2 / 30))
    + 2.2 * exp(-((x - DRILL[0] - 5) ** 2 / 40 + (z - BENCH - 2) ** 2 / 22))
    + 2 * exp(-(((back(x) - z) / 6) ** 2));
  const roof = (x, z) => HI + (ROOF + 1.6 * bump(x * .4, 2, z * .4) - 4 * (abs(x) / SPAN) ** 4 - 3 * ((z - 46) / 40) ** 4 - HI) * smooth((z - bore(HI)) / 14);

  W.sheet(S, 112, 48, (p, q) => { const x = -112 + 224 * p, z0 = front(x, bore(LO)), z = z0 + (back(x) + 2.5 - z0) * q; return [x, ground(x, z), z]; }, { color: 0x87817a, kind: 24 });
  await flush();
  W.sheet(S, 74, 30, (p, q) => { const x = -111 + 222 * p, z0 = front(x, bore(HI)), z = z0 + (back(x) + 2.5 - z0) * q; return [x, roof(x, z), z]; }, rock);
  await flush();

  // The back and end walls round the plan, with holes for the older tunnels.

  const portals = [{ x: 42, r: 2.6 }, { x: 68, r: 2.4 }].map(o => ({ ...o, y: SHELF + 1.6 + o.r * .75, z: back(o.x) - 1.4 }));
  const outline = t => { const c = cos(t), s = sin(t); return [SPAN * Math.sign(c) * abs(c) ** (2 / N), FRONT + (DEEP - FRONT) * abs(s) ** (2 / N)]; };
  const warp = p => p < .25 ? p * 1.2 : p < .65 ? .3 + (p - .25) * .5 : .5 + (p - .65) / .7;
  holed(S, 150, 24, (p, q) => {
    const [x, z] = outline(warp(p) * PI), y0 = ground(x, z) - 1.5, y1 = roof(x, z) + 2, y = y0 + (y1 - y0) * q, dx = x / SPAN, dz = (z - FRONT) / (DEEP - FRONT), l = Math.hypot(dx, dz) || 1, k = 1.3 * bump(x * .5, y * .6, z * .5) + .5;
    return [x + dx / l * k, y, z + dz / l * k];
  }, ([x, y, z]) => portals.some(o => (x - o.x) ** 2 + (y - o.y) ** 2 < (o.r + .35) ** 2 && abs(z - o.z) < 4), rock);
  await flush();

  // Rock in front of the chamber past each end of the opening: a slanted jamb from the bore, then a straight wall.

  for (const e of [-1, 1]) W.sheet(S, 30, 20, (p, q) => {
    const yb = FLOOR - 1.5 + (ROOF + 3 - FLOOR) * q, z0 = yb > LO && yb < HI ? bore(yb) : bore(yb < 0 ? LO : HI), u = min(1, p / .3), w = max(0, (p - .3) / .7);
    const x = e * (X1 + 8 * u + (SPAN + 3 - X1 - 8) * w), z = z0 + (FRONT - z0) * u, y = max(ground(x, z) - 1.5, min(roof(x, z) + 2, yb));
    return [x + e * (.5 + .9 * bump(z, y, x)) * min(1, p * 20) * (1 - u * .6), y, z + (.6 + bump(x * .6, y * .7, 3)) * w];
  }, rock);

  // The apron under the walkway, sliced concrete with its bars showing.

  W.sheet(S, 70, 4, (p, q) => [X0 + (X1 - X0) * p, LO + .1 + (FLOOR - LO - .4) * q, bore(LO) + .15 + .5 * q], concrete);
  await flush();

  // ---------- footings and pillars ----------

  // A grid of footings under columns holds up the first hall's beams. Its first row is cut by the bore: flat faces, bars
  // bent out of them.

  const bars = (x, y, z, w, h, n, dir = -1) => { for (let i = 0; i < n; i++) { const p = v(x + (rnd() - .5) * w, y + rnd() * h, z - dir * .35), m = p.clone().add(v((rnd() - .5) * .15, (rnd() - .5) * .1, dir * (.6 + rnd() * .3))), q = m.clone().add(v((rnd() - .5) * .5, -.1 - rnd() * .45, dir * .1)); S.bar(p, m, .028, { ...rust, seg: 5 }).bar(m, q, .028, { ...rust, seg: 5 }); } };
  const column = (x, z, broken = 0) => {
    const f = ground(x, z), y1 = broken ? f + 6 : roof(x, z) + .5;
    S.box(x, f - .5, z, 3, 1.5, 3, concrete).box(x, f + 1, z, 2.2, .5, 2.2, concrete);
    S.box(x, f + 1.5, z, 1.3, y1 - f - 1.5, 1.3, concrete);
    if (broken) for (let i = 0; i < 9; i++) { const c = v(x + (i % 3 - 1) * .45, y1, z + (floor(i / 3) - 1) * .45), d = c.clone().add(v((rnd() - .5) * .2, .5 + rnd() * .7, (rnd() - .5) * .2)); S.bar(c, d, .03, { ...rust, seg: 5 }).bar(d, d.clone().add(v((rnd() - .5) * 1.2, .1 + rnd() * .2, (rnd() - .5) * 1.2)), .03, { ...rust, seg: 5 }); }
    else S.box(x, y1 - .5, z, 2.4, .7, 2.4, concrete);
    S.box(x, f + 2.4, z, 1.36, .5, 1.36, { color: HUE.hazard, kind: 7 });
  };
  const GX = [-66, -52, -38, -24];
  for (const x of GX) for (const z of [20, 32]) column(x, z, (x === -38 && z === 20) || (x === -24 && z === 32));
  for (const [z, x0] of [[20, -77.5], [32, -66.6]]) { S.beam(v(x0, 8.6, z), v(-20, 8.6, z), .9, 1.2, concrete); bars(-20, 8.1, z, .1, .9, 8, -1); }
  for (const x of GX) S.beam(v(x, 8.6, x > -30 ? 19.4 : 7), v(x, 8.6, 32.6), 1.2, .9, concrete);
  for (const [x, w] of [[-66, 2.4], [-52, 2.8], [-38, 3.2], [44, 3.6]]) {
    W.sheet(S, 1, 14, (p, q) => { const y = LO + (HI - LO) * q; return [x + (p - .5) * w, y, bore(y) + .02]; }, concrete);
    for (const e of [-.5, .5]) W.sheet(S, 1, 16, (p, q) => { const y = FLOOR + (roof(x, 9) + 1 - FLOOR) * q, z0 = bore(min(HI, max(LO, y))) + .02; return [x + e * w, y, z0 + (9 - z0) * p]; }, concrete);
    W.sheet(S, 1, 1, (p, q) => [x + (p - .5) * w, FLOOR + (roof(x, 9) + 1 - FLOOR) * q, 9], concrete);
    for (let i = 0; i < 9; i++) { const y = LO + .5 + i * .84, z = bore(y); for (let k = 0; k < 5; k++) S.bar(v(x + (k - 2) * w * .21, y, z + .2), v(x + (k - 2) * w * .21, y, z - .035), .05, { color: 0x7a3a1c, gloss: .5, seg: 7, open: false }); if (i % 3 === 1) bars(x, y, z, w * .8, .4, 3); }
  }

  // Pillars of rock the miners left standing, flared where they meet floor and roof.

  for (const [i, [x, z, r]] of [[46, 31, 3.8], [56, 54, 5.5], [88, 44, 6], [-90, 50, 6], [-48, 64, 5]].entries()) W.sheet(S, 14, 9, (p, q) => {
    const t = p * TAU, y0 = ground(x, z) - 1.5, y1 = roof(x, z) + 2, y = y0 + (y1 - y0) * q, rr = r * (1 + .6 * (exp(-q * 7) + exp(-(1 - q) * 6))) * (1 + .16 * bump(cos(t) * 3 + i * 5, q * 4, sin(t) * 3));
    return [x + rr * cos(t), y, z + rr * sin(t) * .85];
  }, rock);

  // Blocks fallen from the roof lie about the floor.

  for (let i = 0, n = 0; i < 60 && n < 26; i++) {
    const x = -66 + rnd() * 136, z = 13 + rnd() * 27, r = .5 + rnd() ** 2 * 1.6;
    if (GX.some(c => abs(c - x) < 4) || abs(x - LIP[0]) < 6 || abs(x - 46) < 7 || abs(x - 44) < 4 && z < 15) continue;
    n++; S.add(ico(r, 0).scale(1.3, .6, .9).rotateY(rnd() * 3), { color: 0xffffff, kind: 20, at: [x, ground(x, z) + r * .2, z] });
  }
  await flush();

  // ---------- the drill head ----------

  // A cutter wheel 13 m across lies where it stopped, half under its own spoil, its shield running back into the rock.

  const Q = [new V(0, 1, 0), new V(), new V()], ax = AX, k = SIZE;
  Q[1].crossVectors(ax, Q[0]).normalize(); Q[0].crossVectors(Q[1], ax);
  const wheel = (T, o) => {
    const p = (t, r, f = 0) => o.clone().addScaledVector(Q[1], r * k * cos(t)).addScaledVector(Q[0], r * k * sin(t)).addScaledVector(ax, f * k), rod = (A, C, r, q) => T.bar(A, C, r * k, { seg: 16, open: false, ...q });
    rod(p(0, 0, -1), p(0, 0, 0), 4.3, { color: 0x5f5a52, kind: 23, gloss: .5, seg: 40 });
    for (let i = 0; i < 40; i++) { const t = i / 40 * TAU, u = (i + 1) / 40 * TAU; T.beam(p(t, 4.45, -.35), p(u, 4.45, -.35), .5 * k, 1.5 * k, { color: 0xb87a24, kind: 23, gloss: .5 }); if (i % 2) T.beam(p(t, 4.6, .35), p(t, 4.6, -1), .3 * k, .3 * k, { color: 0x8a8a86, gloss: .8 }); }
    for (let s = 0; s < 6; s++) {
      const t = s / 6 * TAU + .2;
      T.beam(p(t, .8, .15), p(t, 4.3, .15), .95 * k, .55 * k, { color: 0xc4852a, kind: 23, gloss: .5 });
      for (let j = 0; j < 5; j++) { const r = 1.15 + j * .72, e = j % 2 ? .1 : -.1, A = p(t + e / r, r, .62), n = .07 * k; T.bar(A.clone().addScaledVector(Q[1], -n * sin(t)).addScaledVector(Q[0], n * cos(t)), A.clone().addScaledVector(Q[1], n * sin(t)).addScaledVector(Q[0], -n * cos(t)), .3 * k, { color: 0xb4b4b0, gloss: 1, seg: 18, open: false }); T.beam(p(t, r - .3, .42), p(t, r + .3, .42), .5 * k, .18 * k, { color: 0x2e2c2a }); }
      const m = t + PI / 6;
      T.beam(p(m, 1.5, .03), p(m, 4, .03), 1.05 * k, .1 * k, { color: 0x100e0d }); for (const e of [-.58, .58]) T.beam(p(m + e / 2.6, 1.6, .1), p(m + e / 3.8, 4.1, .1), .1 * k, .26 * k, { color: 0x8a8a86, gloss: .8 });
    }
    rod(p(0, 0, 0), p(0, 0, .75), 1.0, { color: 0xc4852a, kind: 23, gloss: .5, r1: .7 * k }); rod(p(0, 0, .7), p(0, 0, .95), .42, { color: 0xb4b4b0, gloss: 1 });
    for (let i = 0; i < 8; i++) { const t = i / 8 * TAU; rod(p(t, .72, .5), p(t, .72, .72), .07, { color: 0x2e2c2a, seg: 6 }); }
  };
  const O = v(...DRILL), H = K.deep();
  wheel(H, O);
  for (let i = 0; i < 7; i++) { const A = O.clone().addScaledVector(ax, (-1.6 - i * 2.3) * k), C = A.clone().addScaledVector(ax, -2.1 * k); S.bar(A, C, 4.35 * k, { color: 0x6c7270, kind: 23, gloss: .4, seg: 40, open: true }).bar(C, C.clone().addScaledVector(ax, -.2 * k), 4.55 * k, { ...steel, seg: 40, open: true }); }
  for (let i = 0; i < 10; i++) { const t = i / 10 * TAU, p = f => O.clone().addScaledVector(Q[1], 4.55 * k * cos(t)).addScaledVector(Q[0], 4.55 * k * sin(t)).addScaledVector(ax, f * k); S.bar(p(-1.8), p(-9), .13 * k, { color: 0x9a9a96, gloss: .8, seg: 7 }); }

  await K.rest();

  // ---------- the ore chute ----------

  // It comes down through the roof and the bore cut it off at the wall. A trickle still falls from it.

  const c0 = v(-8, roof(-8, 34) + .5, 34), c1 = v(...LIP), cd = c1.clone().sub(c0).normalize(), cr = new V().crossVectors(cd, new V(0, 1, 0)).normalize(), cu = new V().crossVectors(cr, cd), cp = (t, r, h) => c0.clone().lerp(c1, t).addScaledVector(cr, r).addScaledVector(cu, h), ore = { color: 0xb0762c, kind: 23, gloss: .45 };
  S.beam(cp(0, 0, 0), cp(1, 0, 0), 2.6, .12, ore);
  for (const e of [-1, 1]) { S.beam(cp(0, e * 1.3, .7), cp(1, e * 1.3, .7), .1, 1.5, ore).beam(cp(0, e * 1.36, 1.45), cp(1, e * 1.36, 1.45), .26, .14, steel); for (let i = 0; i <= 8; i++) S.beam(cp(i / 8, e * 1.4, 0), cp(i / 8, e * 1.4, 1.4), .14, .12, steel); }
  for (let i = 0; i <= 8; i++) S.beam(cp(i / 8, -1.4, -.12), cp(i / 8, 1.4, -.12), .14, .16, steel);
  for (let i = 0; i < 90; i++) { const t = rnd(), q = cp(t, (rnd() - .5) * 2.2, .15); S.add(ico(.1 + rnd() * .24, 0), { color: [0x77736b, 0x8f7d66, 0x3c3c42][i % 3], kind: 22, at: q }); }
  for (const t of [.25, .55, .85]) for (const e of [-1, 1]) { const A = cp(t, e * 1.5, -.2), f = v(A.x + e * .5, ground(A.x + e * .5, A.z) - .3, A.z); S.beam(A, f, .26, .26, rust); if (e > 0) S.beam(cp(t, -1.5, -.4), v(f.x, f.y + 1.1, f.z), .1, .1, rust); }
  for (let i = 0; i < 48; i++) { const t = rnd() * TAU, r = sqrt(rnd()) * 4.2, x = LIP[0] + cos(t) * r, z = LIP[2] + 3 + sin(t) * r, s = .08 + rnd() ** 2 * .3; if (z > 7) S.add(ico(s, 0), { color: [0x8a857c, 0x9d8a70, 0x5c5c62][i % 3], kind: 22, at: [x, ground(x, z) + s * .1, z] }); }
  await flush();

  // ---------- pipes and trays, sliced open ----------

  // Each runs out of the rock and ends at the bore in a clean ring. Some still carry a stub on this side.

  const stub = (x, t, r, color, out = .16) => {
    const p = d => v(x, (B - d) * sin(t), (B - d) * cos(t)), o = { color, kind: 23, gloss: .5, seg: 22, open: true };
    S.bar(p(-.3), p(out), r, o).bar(p(-.3), p(out), r * .84, o).bar(p(-.05), p(.05 + r * r * .09), r * .86, { color: 0x080809, seg: 22, open: false });
    for (let i = 0; i < 22; i++) { const q = i => { const e = i / 22 * TAU, c = p(out + .005); return v(c.x + r * .92 * cos(e), c.y + r * .92 * sin(e) * cos(t), c.z - r * .92 * sin(e) * sin(t)); }; S.beam(q(i), q(i + 1), .05, r * .17, { color: 0xc4beb0, gloss: .9 }); }
  };
  for (const [x, y, r, c] of [[-83.6, 2.6, .62, 0x7a8a86], [-82.6, 3.2, .36, 0x9a5a34], [-83.9, 1.1, .24, 0x4a6a8a], [-83.2, .5, .24, 0x4a6a8a], [-75.6, -.9, .7, 0x8a8a7a], [-74, -1.4, .3, 0x9a5a34], [-73.9, 0, .22, 0xb08a2c], [-72.9, -.7, .22, 0xb08a2c],
    [71.6, 2.6, .8, 0x7a8a86], [73.6, 3.4, .34, 0x9a5a34], [71.4, .4, .26, 0x4a6a8a], [72.5, .3, .26, 0x4a6a8a], [73.6, .4, .26, 0x4a6a8a], [83, -.6, .55, 0x8a8a7a], [83.4, 1.4, .3, 0xb08a2c]]) stub(x, asin(y / B), r, c);

  // Cable trays with their cut cables fanned out.

  for (const [x, y] of [[-72, 2.9], [75.1, 2], [-83.4, -1.5]]) {
    const z = bore(y); S.box(x, y - .25, z + .2, 1.5, .06, .9, steel).box(x - .75, y - .25, z + .2, .06, .34, .9, steel).box(x + .75, y - .25, z + .2, .06, .34, .9, steel);
    for (let i = 0; i < 11; i++) { const p = v(x - .6 + i * .12, y - .14 + (i % 3) * .07, z + .4), q = v(p.x, p.y, z - .28), dx = (rnd() - .5) * .8, dy = .35 + rnd() * .8, c = [0x161618, 0x4a201c, 0x222c38, 0x4a3c1c, 0x161618][i % 5], o = { color: c, gloss: .3, seg: 6 }, bend = t => v(q.x + dx * t * t, q.y + .1 * sin(t * PI) - dy * t * t, q.z - .3 * sin(t * 1.9)); S.bar(p, q, .04, o); for (let j = 0; j < 6; j++) S.bar(bend(j / 6), bend((j + 1) / 6), .04, o); S.bar(bend(1), bend(1.07), .025, { color: 0xc07a44, gloss: 1, seg: 6 }); }
  }

  await K.rest();

  // Stray blocks of sliced concrete and lengths of old rail in the far wall.

  for (const [x, t, w, h] of [[-70, 2.75, 5, .36], [-36, 2.55, 3.4, .5], [-14, 3.05, 6, .22], [13, 2.7, 4.4, .42], [40, 2.95, 3, .34], [67, 2.6, 5.4, .46], [-81, 3.1, 3, .4], [-52, 3.2, 2.6, .3], [25, 3.15, 3.4, .3], [80, 3.2, 4, .3]]) {
    const f = (x, t, r = B - .05) => [x, r * sin(t), r * cos(t)];
    W.sheet(S, 4, 8, (p, q) => f(x + (p - .5) * w, t + (q - .5) * h + .03 * sin(p * 9)), concrete);
    for (let i = 0; i < w * 1.6; i++) for (const j of [-.3, 0, .3]) { const p = f(x + (i / 1.6 + .3 - w / 2) * .94, t + j * h, B), q = f(x + (i / 1.6 + .3 - w / 2) * .94, t + j * h, B - .1); S.bar(v(...p), v(...q), .055, { color: 0x7a3a1c, gloss: .5, seg: 7, open: false }); }
  }
  for (const [x, t, r] of [[-51, 2.8, .5], [-48.6, 2.72, .28], [-2, 2.75, .6], [2, 2.68, .3], [3.4, 2.8, .3], [54, 2.75, .7], [56.5, 2.66, .3], [57.8, 2.78, .3], [79, 2.75, .4], [-26, 2.9, .75], [-23, 2.8, .3], [-22.5, 2.93, .22], [30, 2.7, .45], [32.2, 2.78, .26], [32.2, 2.66, .2]]) stub(x, t, r, 0x8a6a4a);
  await flush();

  // ---------- the older tunnels ----------

  // Two leave the bore beside the opening.

  for (const [i, m] of mouths.entries()) {
    const z0 = bore(m.y), at = (t, r) => [m.x + r * cos(t), m.y + r * sin(t)];
    W.sheet(S, 40, 3, (p, q) => { const [x, y] = at(p * TAU, m.r + .75 - q * .75), z = bore(min(abs(y), 6)); return [x, y, z - (q > .9 ? .16 : q < .1 ? 0 : .16)]; }, concrete);
    W.sheet(S, 26, 14, (p, q) => { const [x, y] = at(p * TAU, m.r * (1 + .1 * bump(p * 20, q * 9, i))), z = bore(min(abs(y), 6)); return [x + q * q * 3 * (i ? 1 : -1), max(y, m.y - 1.7), z - .15 + q * 12]; }, rock);
    for (const x of [-2, -1.5, -1, -.5, 0, .5, 1, 1.5, 2]) { const h = sqrt(m.r ** 2 - x * x); S.bar(v(m.x + x, m.y - h, bore(m.y - h) - .05), v(m.x + x, m.y + h, bore(m.y + h) - .05), .055, { ...rust, seg: 7 }); }
    for (const y of [-1.2, 0, 1.2]) { const h = sqrt(m.r ** 2 - y * y); S.beam(v(m.x - h, m.y + y, bore(m.y + y) - .02), v(m.x + h, m.y + y, bore(m.y + y) - .02), .06, .14, rust); }
    for (const q of [2.5, 6, 9.5]) for (const e of [-1, 1]) { S.beam(v(m.x + e * 1.9 + (i ? .2 : -.2) * q * .3, m.y - 1.7, z0 + q), v(m.x + e * 1.6 + (i ? .2 : -.2) * q * .3, m.y + 1.6, z0 + q), .2, .2, rust); if (e > 0) S.beam(v(m.x - 1.8 + (i ? .06 : -.06) * q, m.y + 1.6, z0 + q), v(m.x + 1.8 + (i ? .06 : -.06) * q, m.y + 1.6, z0 + q), .2, .22, rust); }
    for (const e of [-.5, .5]) S.beam(v(m.x + e, m.y - 1.6, z0 + .3), v(m.x + e + (i ? 1.4 : -1.4), m.y - 1.6, z0 + 10), .08, .12, { ...rust, gloss: .8 });
    S.add(ico(.12, 1), { color: i ? 0x9affd8 : 0xffb561, glow: 2, at: [m.x, m.y + 1.3, z0 + 4.6] });
    W.halo([m.x, m.y + 1.3, z0 + 4.5], i ? [.05, .16, .12] : [.2, .11, .04], 1.6);
  }

  // Two more run on from the back of the chamber, behind grilles, each with its lamp a little way in.

  for (const [i, o] of portals.entries()) {
    const ring = (t, r) => [o.x + r * cos(t), max(o.y + r * sin(t), o.y - o.r * .75)];
    W.sheet(S, 28, 2, (p, q) => { const [x, y] = ring(p * TAU, o.r + 1 - q * 1); return [x, y, o.z - .3 * q]; }, concrete);
    W.sheet(S, 28, 1, (p, q) => { const [x, y] = ring(p * TAU, o.r + 1); return [x, y, o.z + 3.5 * q]; }, rock);
    W.sheet(S, 20, 6, (p, q) => { const [x, y] = ring(p * TAU, o.r * (1 + .08 * bump(p * 20, q * 9, i))); return [x + q * q * 4 * (i ? 1 : -1), y, o.z + q * 14]; }, rock);
    for (let j = -4; j <= 4; j++) { const x = j * o.r / 4.6, h = sqrt(o.r ** 2 - x * x); S.bar(v(o.x + x, o.y - o.r * .75, o.z - .1), v(o.x + x, o.y + h, o.z - .1), .06, { ...rust, seg: 6 }); }
    for (const y of [-.8, .6]) { const h = sqrt(o.r ** 2 - y * y); S.beam(v(o.x - h, o.y + y, o.z - .14), v(o.x + h, o.y + y, o.z - .14), .08, .16, rust); }
    const lp = [o.x + (i ? 1.2 : -1.2), o.y + o.r * .5, o.z + 7];
    S.add(ico(.16, 1), { color: i ? 0xffb561 : 0x9affd8, glow: 2.4, at: lp });
    W.halo(lp, i ? [.24, .13, .05] : [.06, .2, .15], 2.6);
  }

  // A short ore train stands where the rails from the first tunnel end. Its lead car has jumped the stop and tipped.

  { const o = portals[0], rail = (x0, z0, z1) => run(z1, z0, (a, b) => S.bar(v(x0, ground(x0, a) + .12, a), v(x0, ground(x0, b) + .12, b), .06, { ...steel, seg: 5 }), 6);
    for (const e of [-.5, .5]) rail(o.x + e, o.z + 4, 47.5);
    for (let z = 48; z < o.z + 3; z += 1.4) S.box(o.x, ground(o.x, z) - .05, z, 1.6, .14, .26, { color: 0x3a3430 });
    S.box(o.x, ground(o.x, 47.2), 47.2, 1.9, .9, .5, { color: HUE.hazard, kind: 7 });
    const car = (x, z, yaw, tip = 0) => {
      const y = ground(x, z) + .3, c = cos(yaw), s = sin(yaw), q = (a, h, b) => { const u = a * cos(tip) - h * sin(tip); return v(x + c * u + s * b, y + a * sin(tip) + h * cos(tip), z - s * u + c * b); };
      S.beam(q(0, .1, -1.7), q(0, .1, 1.7), 1.7, .2, rust);
      for (const e of [-1, 1]) { S.beam(q(e * .82, .2, -1.7), q(e * .82, 1.35, -1.7), .12, .12, rust).beam(q(e * .82, .2, 1.7), q(e * .82, 1.35, 1.7), .12, .12, rust); S.beam(q(e * .85, .75, -1.75), q(e * .85, .75, 1.75), .08, 1.15, { color: 0x7a5a3a, kind: 23, gloss: .4 }); S.beam(q(-.85, .75, e * 1.75), q(.85, .75, e * 1.75), 1.15, .08, { color: 0x7a5a3a, kind: 23, gloss: .4 }); }
      for (let i = 0; i < 5; i++) S.add(ico(.35 + rnd() * .2, 0), { color: [0x8f7d66, 0x5c5c62][i % 2], kind: 22, at: q((rnd() - .5) * 1.1, 1.1, (rnd() - .5) * 2.6) });
      for (const a of [-1, 1]) for (const b of [-1.1, 1.1]) S.bar(q(a * .72, 0, b), q(a * .92, 0, b), .3, { color: 0x2a2a2c, seg: 10, open: false });
    };
    car(o.x, 56, 0); car(o.x, 60.2, 0); car(o.x, 64.4, .03);
    car(o.x - 1.6, 50.2, .5, 1.25);
    for (let i = 0; i < 14; i++) { const x = o.x - 3 + rnd() * 2.6, z = 48 + rnd() * 3.4, r = .15 + rnd() * .3; S.add(ico(r, 0), { color: [0x8f7d66, 0x5c5c62, 0x77736b][i % 3], kind: 22, at: [x, ground(x, z) + r * .3, z] }); }
  }

  await K.rest();

  // ---------- lamps, signs, people ----------

  // Cage lamps on sagging wires, and two flood lamps on stands by the drill.

  for (const [x, y, z, w] of [[-45, 10.5, 26, 1], [-10, 8, 15, 1], [30, 9.5, 24, 1], [-34, 11, 60, 1], [37, 7, 54, 1], [68, 7, 64, 1]]) {
    S.bar(v(x, y + .15, z), v(x, roof(x, z) + 1, z), .03, { color: 0x1c1c1c }).add(new THREE.ConeGeometry(.5, .4, 14, 1, true), { ...steel, at: [x, y + .1, z] }).add(ico(.2, 1), { color: w ? 0xffc27a : 0xbfe0ff, glow: 3, at: [x, y - .12, z] });
    W.halo([x, y - .12, z], w ? [.4, .24, .1] : [.12, .2, .3], 3);
    W.cone([x, y - .12, z], [0, -1, 0], 12, 6.5, w ? [.075, .048, .022] : [.03, .045, .06]);
  }
  for (const [p, q] of [[[-71, 12, 24], [-45, 11, 26]], [[-45, 11, 26], [-10, 8.6, 15]], [[-10, 8.6, 15], [30, 10.1, 24]], [[30, 10.1, 24], [37, 7.6, 54]], [[-45, 11, 26], [-34, 11.6, 60]], [[30, 10.1, 24], [62, 13, 26]], [[-34, 11.6, 60], [37, 7.6, 54]], [[37, 7.6, 54], [68, 7.6, 64]]]) S.sag(v(...p), v(...q), .035, .03, 14, { color: 0x1c1c1c });
  for (const [x, z, dir] of [[0, 49, [.67, -.02, .74]], [22, 50, [-.77, -.02, .64]]]) {
    const s = v(x, ground(x, z), z), h = 4.1, d = v(...dir);
    for (let i = 0; i < 3; i++) S.bar(s.clone().add(v(cos(i * 2.1) * .9, 0, sin(i * 2.1) * .9)), s.clone().add(v(0, 1.6, 0)), .04, steel);
    S.bar(s.clone().add(v(0, 1.5, 0)), s.clone().add(v(0, h, 0)), .05, steel);
    const side = v(-d.z, 0, d.x).normalize();
    for (const e of [-.4, .4]) { const l = s.clone().add(v(0, h, 0)).addScaledVector(side, e); S.beam(l, l.clone().addScaledVector(d, .25), .6, .42, { color: 0x2c2e30 }); S.beam(l.clone().addScaledVector(d, .26), l.clone().addScaledVector(d, .31), .5, .32, { color: 0xdceeff, glow: 3 }); }
    const f = s.clone().add(v(0, h, 0)).addScaledVector(d, .4);
    W.halo([f.x, f.y, f.z], [.24, .3, .34], 2.2); W.cone([f.x, f.y, f.z], dir, 13, 5, [.05, .062, .07]);
  }

  // Signs. The names and the year are INVENTED.

  W.sign('WORKS 1', [-52, 3.35, bore(3.35) - .1], [0, -1], { size: .62, color: 0x3a2018 });
  W.sign('FIRST SHIFT 2051', [-52, 2.55, bore(2.55) - .1], [0, -1], { size: .24, color: 0x3a2018 });
  W.sign('OLD WORKS. NO ENTRY', [-79, 3.62, bore(3.62) - .24], [0, -1], { size: .26, color: 0xf0c84a, back: 0x24282a });
  W.sign('OLD WORKS. NO ENTRY', [79, 3.82, bore(3.82) - .24], [0, -1], { size: .26, color: 0xf0c84a, back: 0x24282a });
  W.sign('HERITAGE SURVEY', [6, -1.5, 5.95], [0, -1], { size: .2, color: 0xdceeff, glow: .8, back: 0x1c3a4a });

  // A survey crew looks the drill over: one on the scaffold, one by the spoil, one by the cases.

  const px = .5, pz = 53.5, py = ground(px, pz);
  for (const x of [0, 2.4]) for (const z of [0, 1.3]) S.bar(v(px + x, py - .3, pz + z), v(px + x, py + 6.4, pz + z), .05, { color: 0xc8c4b8, gloss: .6 });
  for (const h of [2.1, 4.2, 6.2]) for (const z of [0, 1.3]) S.bar(v(px, py + h, pz + z), v(px + 2.4, py + h, pz + z), .04, { color: 0xc8c4b8, gloss: .6 });
  S.box(px + 1.2, py + 4.2, pz + .65, 2.5, .08, 1.35, { color: 0x8a6a3c }).bar(v(px, py, pz), v(px + 2.4, py + 4.2, pz), .035, { color: 0xc8c4b8 });
  S.add(ico(.13, 1), { color: 0xdceeff, glow: 3, at: [px + 2.2, py + 5, pz - .3] }); W.halo([px + 2.2, py + 5, pz - .35], [.12, .16, .2], 1.4);
  W.person(S, px + 1.5, py + 4.28, pz + .6, -.6, { arm: 1.5 });
  W.person(S, 16, ground(16, 52), 52, 2.9, { suit: 0xc8b48a, trim: 0x3a8ca0, bend: .5, arm: .8 });
  W.person(S, 9, ground(9, 47), 47, -2.6, { suit: 0xd8d2c4, trim: 0x3a8ca0, arm: .1 });
  for (const [x, z, c] of [[7.4, 48.4, 0x3f5a70], [6.4, 48.8, 0xb87a24], [7, 48.5, 0x54605a]]) S.box(x, ground(x, z) + (c === 0x54605a ? .8 : .05), z, .9, .75, .65, { color: c, kind: 2, gloss: .4, yaw: x });

  await flush();
  const turning = W.mesh(H, DRILL), spin = W.turn(DRILL[0], ax.x, ax.y, ax.z);

  // The surveyor who holds the scanner.

  const M = K.deep(), mx = 4.5, mz = 48, my = ground(mx, mz);
  W.person(M, mx, my, mz, -.35, { suit: 0xd8d2c4, trim: 0x2cff8a, arm: 1.1 });
  const man = W.mesh(M, [mx, my, mz]), sway = man.position.clone(), yup = new V(0, 1, 0);

  // Grains that trickle from the chute's cut lip. They move in one small plain mesh, so the hall's material needs no
  // instanced variant.

  const G = K.deep(), lip = cp(1, 0, .1), grains = [];
  for (let i = 0; i < 60; i++) G.add(ico(.04, 0), { color: 0xa89878, kind: 24, at: [lip.x, lip.y, lip.z] });
  const fall = W.mesh(G), gp = fall.geometry.attributes.position, lp = W.spot(lip.x, lip.y, lip.z), drop = lip.y - ground(lip.x, lip.z + .5);
  const shape = gp.array.slice(0, gp.array.length / 60).map((n, j) => n - [lp.x - a.x, lp.y - a.y, lp.z - a.z][j % 3]);
  fall.frustumCulled = false;
  for (let i = 0; i < 60; i++) grains.push([rnd(), (rnd() - .5) * 1.8, rnd() * .5, .6 + rnd() * .9]);

  for (let i = 0; i < 220; i++) { const x = X0 + rnd() * (X1 - X0), z = 7 + rnd() * 45; W.mote([x, ground(x, z) + .5 + rnd() * 13, z], [.17, .135, .09]); }

  // The wheel creeps, as it does when the survey turns it by hand. Moon gravity lets the grains fall slowly.

  const side = W.turn(lip.x, cr.x, cr.y, cr.z), out = W.turn(lip.x, cd.x, 0, cd.z), T = sqrt(2 * drop / 1.62);
  return W.done(t => {
    turning.setRotationFromAxisAngle(spin, .5 * (t * .09 + .12 * sin(t * .7)));
    man.position.copy(sway).addScaledVector(yup, .02 * sin(t * 1.3)); man.setRotationFromAxisAngle(yup, .22 * sin(t * .45));
    const q = gp.array, n = shape.length;
    grains.forEach(([p, r, f, s], i) => {
      const u = (t / T + p + .2 * sin(p * 40)) % 1, d = u * T, c = [lp.x - a.x + side.x * r + out.x * (f + d * .35), lp.y - a.y + side.y * r - .81 * d * d, lp.z - a.z + side.z * r + out.z * (f + d * .35)];
      for (let j = 0; j < n; j++) q[i * n + j] = c[j % 3] + shape[j] * s;
    });
    gp.needsUpdate = true;
  });
}

// A sheet like W.sheet, without the cells whose middle cut(point) takes.

function holed(S, nu, nv, f, cut, o) {
  const g = new THREE.BufferGeometry(), pos = [], idx = [];
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) pos.push(...f(i / nu, j / nv));
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const p = i * (nv + 1) + j, q = p + nv + 1;
    if (cut([0, 1, 2].map(k => (pos[p * 3 + k] + pos[(q + 1) * 3 + k]) / 2))) continue;
    idx.push(p, q, p + 1, p + 1, q, q + 1);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return S.add(g, o);
}
