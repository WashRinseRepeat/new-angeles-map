// The visitor gate at 40.5 m, level with the Southwest Line's terminal, and the glass lifts that lead up to it from the
// loops' terminal. A visitor walks through three scanner frames and over the bridge into the pod that waits there. The
// bridge across the well brings travelers from the down pods. All of it is INVENTED. clock.js moves the gangways, the lifts'
// cars and the hatches in the well's floor, and movers() draws them.

import { BRIDGE, DECKS, FLOOR, HOLE, LANE, LIFT, MOUTH, PIT, SLOT, TAU, WALK, WAY } from './frame.js';
import { AT, cell } from './atlas.js';
import { bridge, hatch, lift } from './clock.js';
import { arm } from './well.js';

const DARK = [.1, .105, .125], STEEL = [.24, .25, .29], PALE = [.5, .47, .43], LIGHT = [1.15, 1, .8], CYAN = [.25, 1, 1.6], SCAN = [.35, 1.7, .9], YELLOW = [.95, .55, .05], GLASS = [.08, .16, .2];

// The bridge falls from the floor's rim to the doorstep of the pod's lower deck.

const RIM = -25.6, EDGE = -23.2, TIP = -4.8, SILL = 39.62, top = FLOOR + .18, deckY = x => x < EDGE ? top : top + (SILL - top) * (x - EDGE) / (TIP - EDGE), UP = FLOOR + 4.4;

// sign is a lit board that reads the right way round for a viewer on the side its normal n points to.

export const sign = (K, [x, y, z], [nx, nz], w, way, k = 1.3, h = w / 8) => {
  const q = u => [x + nz * u * w / 2, z - nx * u * w / 2], [a, b] = [q(-1), q(1)];
  K.quad([a[0], y, a[1]], [b[0], y, b[1]], [b[0], y + h, b[1]], [a[0], y + h, a[1]], [k, k, k], { emit: true, uv: way });
};

export function gate(K, glass, house) {

  // Both bridges share one shape. s is 1 for the way in and -1 for the way out, turned half round.

  for (const s of [1, -1]) {
    const p = (x, y, z) => [s * x, y, s * (LANE + z)], w = BRIDGE.half, X = [RIM, EDGE, -18.5, -14, -BRIDGE.x];
    for (let i = 1; i < X.length; i++) {
      const [a, b] = [X[i - 1], X[i]], [ya, yb] = [deckY(a), deckY(b)];
      for (const [z0, z1] of [[-w, 0], [0, w]]) { K.level(p(a, ya, z0), p(b, yb, z0), p(b, yb, z1), p(a, ya, z1), PALE); K.level(p(a, ya - .5, z0), p(b, yb - .5, z0), p(b, yb - .5, z1), p(a, ya - .5, z1), STEEL, { down: true }); }
      for (const z of [-w, w]) {
        for (const f of [z > 0, z < 0]) K.quad(p(a, ya - .5, z), p(b, yb - .5, z), p(b, yb, z), p(a, ya, z), STEEL, { flip: f });
        const e = z * 1.004; for (const f of [z > 0, z < 0]) K.quad(p(a, ya - .34, e), p(b, yb - .34, e), p(b, yb - .16, e), p(a, ya - .16, e), LIGHT, { emit: true, flip: f });
        if (a > -24) { glass.quad(p(a, ya, z), p(b, yb, z), p(b, yb + 1.1, z), p(a, ya + 1.1, z), GLASS, { emit: true }); K.tube([p(a, ya + 1.12, z), p(b, yb + 1.12, z)], .07, 5, [.6, .62, .66]); }
      }
    }
    K.level(p(-10.1, deckY(-10.1) + .03, -w), p(-9.6, deckY(-9.6) + .03, -w), p(-9.6, deckY(-9.6) + .03, w), p(-10.1, deckY(-10.1) + .03, w), YELLOW);
    for (const z of [-w + .4, w - .4]) K.tube([p(-24.2, FLOOR - 4.5, z), p(-13, deckY(-13) - .5, z)], .22, 6, STEEL);

    // Two service arms reach from the rim to the pod.

    for (const deg of [66, 114]) arm(K, (deg + (s < 0 ? 180 : 0)) * TAU / 360, HOLE + 2.4, FLOOR, FLOOR + 5.4, false, 8.4);

    // The way in has three scanner frames and the way out one plain portal.

    const frames = s > 0 ? [-36.5, -33, -29.5] : [-29.5];
    for (const x of frames) {
      const line = k => [[x, FLOOR, -3.1 * k], [x, FLOOR + 3.3 * k, -3.1 * k], [x, FLOOR + 4.6 * k, -1.8 * k], [x, FLOOR + 4.6 * k, 1.8 * k], [x, FLOOR + 3.3 * k, 3.1 * k], [x, FLOOR, 3.1 * k]].map(q => p(...q));
      K.tube(line(1), .3, 8, STEEL);
      K.tube(line(.91), .06, 4, s > 0 ? SCAN : LIGHT, { emit: true });
      if (s > 0) { K.level(p(x - .5, FLOOR + .03, -2.6), p(x + .5, FLOOR + .03, -2.6), p(x + .5, FLOOR + .03, 2.6), p(x - .5, FLOOR + .03, 2.6), SCAN.map(v => v * .06), { emit: true }); for (const z of [-3.1, 3.1]) K.box(p(x, 0, z)[0], p(x, 0, z)[2], FLOOR, FLOOR + 1.1, 1.3, .8, 0, DARK, { stand: true }); }
    }
    for (const z of [-3.1, 3.1]) {
      for (let i = 0; i < frames.length; i++) { const a = frames[i] + .3, b = (frames[i + 1] ?? -25.2) - .3; glass.quad(p(a, FLOOR, z), p(b, FLOOR, z), p(b, FLOOR + 1.3, z), p(a, FLOOR + 1.3, z), GLASS, { emit: true }); K.tube([p(a, FLOOR + 1.32, z), p(b, FLOOR + 1.32, z)], .06, 5, [.6, .62, .66]); }
    }
    const far = frames[0];
    for (const [d, n] of [[-.42, -1], [.42, 1]]) { const c = p(far + d, FLOOR + 5.15, 0); sign(K, c, [n * s, 0], 9, cell('way', s > 0 ? (d < 0 ? AT['GATE A'] : AT['SOUTHWEST LINE']) : AT.ARRIVALS)); }
    if (s > 0) { const c = p(far - .42, FLOOR + 6.4, 0); sign(K, c, [-1, 0], 9, cell('way', AT['PODS TO MIDWAY'])); }
    const b = p(far, 0, 0); K.box(b[0], b[2], FLOOR + 5, FLOOR + (s > 0 ? 7.7 : 6.45), .7, 9.4, 0, DARK); for (const z of [-2.4, 2.4]) { const c = p(far, 0, z); K.box(c[0], c[2], FLOOR + 4.5, FLOOR + 5.1, .2, .2, 0, STEEL); }
  }

  // Chevrons of light in the floor lead from the terminal's front through the scanners.

  if (house) {
    const [ax, az] = house.at(-6, 0), path = [[ax, az], [ax * .97 - 1, (az + LANE) / 2 + 3], [-41.5, LANE + 3], [-38.6, LANE]], step = 3.2;
    let left = 0;
    for (let i = 1; i < path.length; i++) {
      const [x0, z0] = path[i - 1], [x1, z1] = path[i], L = Math.hypot(x1 - x0, z1 - z0), t = [(x1 - x0) / L, (z1 - z0) / L], n = [-t[1], t[0]];
      for (let d = left; d < L; d += step) for (const s of [-1, 1]) { const q = (u, v) => [x0 + t[0] * (d + u) + n[0] * v * s, FLOOR + .035, z0 + t[1] * (d + u) + n[1] * v * s]; K.level(q(.7, 0), q(1.3, 0), q(.6, 1.1), q(0, 1.1), [1.05, .98, .85], { emit: true }); }
      left = (left - L) % step; if (left < 0) left += step;
    }
  }

  // ---------- lifts ----------
  // Each shaft stands free in the well on four posts, braced to every deck. It has a landing at the walk below and one at
  // the visitor floor.

  for (const a of LIFT.at) {
    const [x, , z] = K.pol(LIFT.r, a, 0), R = LIFT.rad + .25, out = [Math.cos(a), Math.sin(a)], on = [-out[1], out[0]];
    K.drum(x, z, PIT, WALK, R + .15, 16, STEEL);
    for (let k = 0; k < 4; k++) { const b = a + (k + .5) * TAU / 4; K.box(x + Math.cos(b) * R, z + Math.sin(b) * R, WALK, UP, .26, .26, b, STEEL, { stand: true }); }
    for (let k = 0; k < 12; k++) {
      const p = k / 12 * TAU, q = (k + 1) / 12 * TAU, c = [x + Math.cos(p) * R, z + Math.sin(p) * R], d = [x + Math.cos(q) * R, z + Math.sin(q) * R];
      glass.quad([c[0], WALK + 3, c[1]], [d[0], WALK + 3, d[1]], [d[0], FLOOR, d[1]], [c[0], FLOOR, c[1]], [.035, .07, .09], { emit: true });
      for (const y of [WALK + 3, ...DECKS.slice(0, 3), FLOOR + 3.2]) { K.quad([d[0], y, d[1]], [c[0], y, c[1]], [c[0], y + .3, c[1]], [d[0], y + .3, d[1]], STEEL); K.quad([c[0], y, c[1]], [d[0], y, d[1]], [d[0], y + .3, d[1]], [c[0], y + .3, c[1]], STEEL); }
    }
    for (const y of DECKS) K.box(x + out[0] * (R + 2.1), z + out[1] * (R + 2.1), y - .5, y - .2, 4.4, .5, a, STEEL);
    K.drum(x, z, UP, UP + .8, R + .3, 16, DARK); K.drum(x, z, UP + .2, UP + .42, R + .36, 16, CYAN, { emit: true, open: true });

    // The landing at the visitor floor bridges the rim.

    const c0 = LIFT.r + LIFT.rad + .1, c1 = HOLE + 1.6, m = K.pol((c0 + c1) / 2, a, 0);
    K.box(m[0], m[2], top - .4, top, c1 - c0, 2.9, a, PALE); K.box(m[0], m[2], top - .3, top - .12, c1 - c0 - .2, 2.96, a, LIGHT, { emit: true });
    for (const s of [-1, 1]) { const g = q => [x + out[0] * q + on[0] * s * 1.42, z + out[1] * q + on[1] * s * 1.42], e = g(LIFT.rad), f = g(5.2); glass.quad([e[0], top, e[1]], [f[0], top, f[1]], [f[0], top + 1.1, f[1]], [e[0], top + 1.1, e[1]], GLASS, { emit: true }); K.tube([[e[0], top + 1.12, e[1]], [f[0], top + 1.12, f[1]]], .06, 5, [.6, .62, .66]); }
    const o = LIFT.rad + .62; sign(K, [x + out[0] * o, UP - .72, z + out[1] * o], out, 4.4, cell('way', AT['LIFTS TO THE LOOPS']));
  }

  // ---------- the walk ----------
  // A raised walk leads from the loops' terminal between the cargo pods and round to the lifts.

  const a0 = MOUTH.a, a1 = LIFT.at.at(-1) + .09, r0 = LIFT.r + LIFT.rad + .1, r1 = HOLE + .3, e = Math.asin(WAY / 47), w0 = a0 - WAY / r1;
  K.arc(w0, a1, r0, r1, PIT, WALK, 40, [.3, .3, .32]);
  for (let q = r1 - .4; q < 47.4; q += 4) { const c = K.pol(q + 2, a0, 0); K.box(c[0], c[2], PIT, WALK + .01, 4, 2 * WAY, a0, [.3, .3, .32], { stand: true }); }
  const u = [Math.cos(a0), Math.sin(a0)], v = [-u[1], u[0]], rail = (pts) => { for (let i = 1; i < pts.length; i++) glass.quad([pts[i - 1][0], WALK, pts[i - 1][1]], [pts[i][0], WALK, pts[i][1]], [pts[i][0], WALK + 1.1, pts[i][1]], [pts[i - 1][0], WALK + 1.1, pts[i - 1][1]], GLASS, { emit: true }); K.tube(pts.map(p => [p[0], WALK + 1.12, p[1]]), .06, 5, [.6, .62, .66]); K.tube(pts.map(p => [p[0], WALK - .2, p[1]]), .07, 4, CYAN, { emit: true }); };
  const at = (q, s) => [u[0] * q + v[0] * s, u[1] * q + v[1] * s], bend = (q, f, t, n) => Array.from({ length: n + 1 }, (_, i) => { const b = f + (t - f) * i / n; return [Math.cos(b) * q, Math.sin(b) * q]; });
  rail([at(47 * Math.cos(e), -WAY), at(34, -WAY), at(r1, -WAY)]);
  rail([at(47 * Math.cos(e), WAY), at(34, WAY), ...bend(r1, a0 + Math.asin(WAY / r1), a1, 22)]);
  rail(bend(r0, w0, LIFT.at[0] - .1, 12));
}

// ---------- what moves ----------
// Every moving box shares one instanced mesh. put(x, y, z, w, h, d, angle, color) sets the next one, with y its middle.

export const MOVERS = 4 + 2 * 3 + LIFT.at.length * 5;
// reach sets the south gangway for a ride.

export function movers(t, put, reach = bridge(t, 1)) {
  const [SX, SZ] = SLOT, len = SZ - 3.9;
  for (const s of [1, -1]) {
    const out = s > 0 ? reach : bridge(t, s);
    const o = hatch(t, s) * (SX + .1);
    for (const k of [-1, 1]) put(k * (SX / 2 + o), PIT - .3, s * (3.9 + len / 2), SX, .5, len, 0, [.15, .16, .18]);
    const x = -BRIDGE.x - BRIDGE.reach / 2 + 1 + out * (BRIDGE.reach - .7), w = BRIDGE.half - .25, tilt = Math.atan2(deckY(-5) - deckY(-6), 1);
    put(s * x, deckY(x) - .1, s * LANE, BRIDGE.reach, .16, 2 * w, s > 0 ? 0 : Math.PI, [.6, .56, .5], tilt);
    for (const z of [-w, w]) put(s * x, deckY(x) + 1, s * (LANE + z), BRIDGE.reach, .1, .1, s > 0 ? 0 : Math.PI, [1.4, 1.1, .7], tilt);
  }
  LIFT.at.forEach((a, k) => {
    const y = WALK + (top - WALK) * lift(t, k), x = Math.cos(a) * LIFT.r, z = Math.sin(a) * LIFT.r;
    put(x, y - .1, z, 2.6, .2, 2.6, -a, [.5, .47, .43]); put(x, y + 2.75, z, 2.6, .24, 2.6, -a, [.3, .3, .33]); put(x, y + 2.58, z, 2, .08, 2, -a, [2, 1.8, 1.45]);
    for (const s of [-1, 1]) put(x - Math.sin(a) * s * 1.25, y + 1.3, z + Math.cos(a) * s * 1.25, .16, 2.6, .16, -a, s > 0 ? [.35, 1.5, 2.2] : [.35, 1.5, 2.2]);
  });
}
