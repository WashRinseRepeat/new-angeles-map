// The open well under the visitor floor (choice 6A). Logistics decks ring it from FLOOR down to PIT, 14 m below ground. Here
// pods take on helium-3 and cargo before they rise to the gate. The well stays 48 m wide and the decks end 2 m behind
// its rim, so the eye runs down past every deck. A slot in the floor lets the pods through from the galleries below, where
// the tether is anchored. The hatches that close it move (interior.js).

import { BACK, DECKS, DEEP, FLOOR, HOLE, MOUTH, PIT, SLOT, TAU, turn } from './frame.js';

const DARK = [.11, .12, .14], STEEL = [.26, .28, .32], DECK = [.22, .23, .25], YELLOW = [.95, .55, .05], CAN = [.4, .43, .48];
const COOL = [.62, .82, 1], HELIUM = [.12, .55, 1.5], AMBER = [1.5, .62, .08], CYAN = [.25, 1, 1.6];
const EDGE = HOLE + 2;

// Cargo pods lie on cradles at the bottom, nose to the tether, clear of the way to the loops' terminal. Each is [x, y, z, angle], for interior.js to draw.

export const LYING = Array.from({ length: 10 }, (_, k) => { const a = (k + .25) * TAU / 10; return [Math.cos(a) * 35.8, PIT + 5.6, Math.sin(a) * 35.8, a]; });

export function well(K, r, top) {
  const { pol } = K, tops = [FLOOR - 1.6, ...DECKS.map(y => y - .8)];

  // The back wall holds roller doors between columns, some of them open on a lit store.

  for (const [i, y] of [...DECKS, PIT].entries()) {
    const top = tops[i], low = y === PIT, gap = a => low && Math.abs(turn(a - MOUTH.a)) < MOUTH.half + .08;
    K.wall(low ? MOUTH.a + MOUTH.half : 0, low ? MOUTH.a - MOUTH.half + TAU : TAU, BACK, BACK, y, top, 72, DARK);
    for (let k = 0; k < 24; k++) {
      const a = (k + .5) / 24 * TAU, open = r() < .4, w = 3.1 / BACK;
      if (gap(a)) continue;
      K.wall(a - w, a + w, BACK - .12, BACK - .12, y, y + 5.4, 2, open ? [[.12, .14, .16], [.12, .14, .16], [.42, .5, .58], [.42, .5, .58]] : [.34, .35, .36], { emit: open });
      if (!open) for (let j = 1; j < 6; j++) K.wall(a - w, a + w, BACK - .16, BACK - .16, y + j * .9, y + j * .9 + .1, 1, DARK);
      else { const p = pol(BACK - 1.6, a + (r() - .5) * .05, 0); K.box(p[0], p[2], y, y + 1 + r() * 2, 2.2, 2.6, a, [[.5, .28, .08], [.16, .3, .36], [.4, .4, .42]][k % 3], { stand: true }); }
      K.wall(a - w - .012, a + w + .012, BACK - .2, BACK - .2, y + 5.4, y + 5.75, 2, k % 3 ? YELLOW : [.4, .42, .46]);
      if (k % 2 && !(low && LYING.some(p => Math.abs(turn(p[3] - a - TAU / 48)) < .2))) { const c = pol(40, a + TAU / 48, 0); K.box(c[0], c[2], y, top, 1.3, 1.3, a, STEEL, { stand: true }); K.box(c[0], c[2], y + .8, y + 1.5, 1.42, 1.42, a, YELLOW); }
      K.ring(a - .1, a + .1, 36, 36.5, top - .06, 1, COOL, { emit: true, down: true });
    }
  }

  // ---------- decks: edge light, rail and the helium racks ----------

  for (const y of DECKS) {
    K.ring(0, TAU, EDGE, BACK, y, 72, DECK); K.ring(0, TAU, EDGE, BACK, y - .8, 72, DARK, { down: true });
    K.wall(0, TAU, EDGE, EDGE, y - .8, y, 96, STEEL); K.wall(0, TAU, EDGE - .05, EDGE - .05, y - .58, y - .3, 96, COOL, { emit: true });
    K.ring(0, TAU, EDGE + .1, EDGE + .7, y + .02, 72, YELLOW.map(v => v * .8));
    for (const h of [.55, 1.1]) { K.wall(0, TAU, EDGE + .2, EDGE + .2, y + h - .05, y + h + .05, 72, YELLOW); K.wall(0, TAU, EDGE + .28, EDGE + .28, y + h - .05, y + h + .05, 72, YELLOW, { out: true }); }
    for (let k = 0; k < 48; k++) { const p = pol(EDGE + .24, k / 48 * TAU, 0); K.box(p[0], p[2], y, y + 1.1, .09, .09, 0, YELLOW, { stand: true }); }
    for (let k = 0; k < 64; k++) {
      if (k % 8 === 0 || k % 8 === 7) continue;
      const a = (k + .5) / 64 * TAU;
      for (const rr of [30.4, 32.9]) {
        const [x, , z] = pol(rr, a, 0);
        K.drum(x, z, y + .35, y + 3.7, .92, 8, CAN); K.drum(x, z, y + 2.75, y + 3.05, .96, 8, HELIUM, { emit: true, open: true });
        if (rr < 31 && k % 3 === 0) K.drum(x, z, y + .75, y + .87, .95, 8, AMBER, { emit: true, open: true });
      }
    }
    for (let k = 0; k < 8; k++) for (const h of [.25, 3.3]) K.arc(k * TAU / 8 + .1, (k + 1) * TAU / 8 - .1, 29.2, 34, y + h, y + h + .12, 6, STEEL);
  }

  // ---------- the bottom ----------

  // The floor leaves the slot open. Its inner edge follows the slot's sides, and its corners get points of their own.

  const [SX, SZ] = SLOT, rim = a => Math.min(SX / Math.abs(Math.cos(a) || 1e-9), SZ / Math.abs(Math.sin(a) || 1e-9)), corner = Math.atan2(SZ, SX);
  const turns = [...Array.from({ length: 72 }, (_, k) => k / 72 * TAU), corner, Math.PI - corner, Math.PI + corner, TAU - corner].sort((a, b) => a - b); turns.push(TAU);
  for (let k = 1; k < turns.length; k++) {
    const p = turns[k - 1], q = turns[k], e = 1.1;
    K.level(pol(rim(p) * e, p, PIT), pol(rim(q) * e, q, PIT), pol(20, q, PIT), pol(20, p, PIT), DECK);
    K.level(pol(rim(p), p, PIT + .05), pol(rim(q), q, PIT + .05), pol(rim(q) * e, q, PIT + .05), pol(rim(p) * e, p, PIT + .05), k % 4 < 2 ? YELLOW : DARK);
  }
  for (const [q0, q1] of [[20, 29], [29, 38], [38, BACK]]) K.ring(0, TAU, q0, q1, PIT, 72, DECK);
  for (const [q, w, c] of [[20.6, .35, YELLOW], [25, .16, CYAN]]) K.ring(0, TAU, q, q + w, PIT + .04, 72, c, { emit: c === CYAN });

  // The shaft below the slot, with rings of light and the galleries' lit doors.

  for (const [x, z, w, a] of [[0, SZ, SX, Math.PI], [0, -SZ, SX, 0], [SX, 0, SZ, Math.PI / 2], [-SX, 0, SZ, -Math.PI / 2]]) {
    const c = Math.cos(a), n = Math.sin(a), at = (u, y, o = 0) => [x + c * u - n * o, y, z + n * u + c * o];
    for (let y = PIT; y > DEEP + 1; y -= 8.6) {
      const y0 = Math.max(DEEP, y - 8.6);
      K.quad(at(-w, y0), at(w, y0), at(w, y), at(-w, y), DARK);
      K.quad(at(-w, y0 + 1, .06), at(w, y0 + 1, .06), at(w, y0 + 1.25, .06), at(-w, y0 + 1.25, .06), COOL.map(v => v * .8), { emit: true });
      if (w > SX) for (const u of [-9.5, 9.5]) { K.quad(at(u - 3, y0 + 1.6, .05), at(u + 3, y0 + 1.6, .05), at(u + 3, y0 + 6, .05), at(u - 3, y0 + 6, .05), [.14, .17, .2], { emit: true }); K.quad(at(u - 3.2, y0 + 6, .07), at(u + 3.2, y0 + 6, .07), at(u + 3.2, y0 + 6.3, .07), at(u - 3.2, y0 + 6.3, .07), AMBER.map(v => v * .6), { emit: true }); }
    }
  }
  K.level([-SX, DEEP, -SZ], [SX, DEEP, -SZ], [SX, DEEP, SZ], [-SX, DEEP, SZ], DECK);

  // The ribbon runs from its anchor to the crown, dark between ribs, with a line of light down each edge cable. The
  // map's own tether goes on from there.

  for (let y = DEEP + 6; y < top; y += 8) {
    const y1 = Math.min(top, y + 8);
    K.box(0, 0, y, y1, 10.5, 2.6, 0, [.2, .215, .24]);
    for (const x of [-3.6, -1.2, 1.2, 3.6]) K.box(x, 0, y, y1, .7, 3.3, 0, [.27, .29, .33]);
    for (const x of [-5.88, 5.88]) { K.drum(x, 0, y, y1, 1.3, 8, [.2, .22, .25], { open: true }); for (const z of [-1.32, 1.32]) K.box(x, z, y, y1, .26, .16, 0, CYAN, { emit: true }); }
  }
  for (let y = PIT + 14; y < top; y += 24) K.box(0, 0, y, y + .5, 13.6, 3.6, 0, [.4, .42, .46]);

  // The tether's anchor: a stepped collar and a ring of light.

  for (const [q, y0, y1, c] of [[8.3, 0, 3.6, STEEL], [7.4, 3.6, 6.4, DARK]]) K.drum(0, 0, DEEP + y0, DEEP + y1, q, 32, c);
  K.drum(0, 0, DEEP + 2.9, DEEP + 3.2, 8.38, 32, CYAN, { emit: true, open: true });
  for (const [x, y, z, a] of LYING) for (const o of [-7, 0, 7]) {
    const c = [x + Math.cos(a) * o, z + Math.sin(a) * o];
    K.box(c[0], c[1], PIT, y - 4.1, 1, 6.4, a, STEEL, { stand: true });
    for (const s of [-1, 1]) K.box(c[0] - Math.sin(a) * s * 3.6, c[1] + Math.cos(a) * s * 3.6, PIT, y - 1.6, 1, .7, a, YELLOW, { stand: true });
  }

  // ---------- loading arms ----------
  // Yellow arms reach from two decks to the pods' lanes south and north of the tether. Those on the upper deck carry the
  // helium hoses and those on the lower one the cargo grips. Each stops 1 m short of a pod's hull.

  for (const deg of [40, 140, 220, 320]) for (const [j, y] of [[0, DECKS[1]], [1, DECKS[2]]]) arm(K, (deg + (j ? 14 * (deg % 80 ? 1 : -1) : 0)) * TAU / 360, EDGE + 1, y, y + (j ? 3.2 : -.8), !j);
}

// arm stands on a deck of height y at angle a, q0 from the tether, and reaches to its pod's hull at height h. A helium arm
// carries a blue hose.

export function arm(K, a, q0, y, h, helium, lift = 7) {
  const s = Math.sin(a) > 0 ? 1 : -1, q = K.pol(q0, a, y), lane = [0, h, s * 10.1];
  const d = [q[0] - lane[0], q[2] - lane[2]], L = Math.hypot(...d), end = [lane[0] + d[0] / L * 5.6, h, lane[2] + d[1] / L * 5.6], el = [(q[0] + end[0]) / 2, y + lift, (q[2] + end[2]) / 2];
  K.drum(q[0], q[2], y, y + 2.2, 1.25, 10, STEEL); K.drum(q[0], q[2], y + 2.2, y + 2.7, 1, 10, YELLOW);
  K.tube([[q[0], y + 2.4, q[2]], el], .5, 6, YELLOW); K.drum(el[0], el[2], el[1] - .7, el[1] + .7, .8, 10, STEEL); K.tube([el, end], .36, 6, YELLOW);
  K.box(end[0], end[2], end[1] - .7, end[1] + .7, .8, 1.5, Math.atan2(d[1], d[0]), DARK); K.box(end[0], end[2], end[1] + .72, end[1] + .9, .5, .9, Math.atan2(d[1], d[0]), helium ? HELIUM : AMBER, { emit: true });
  if (helium) K.tube([[q[0] + .8, y + 2.6, q[2]], [(q[0] + el[0]) / 2, y + 3.4, (q[2] + el[2]) / 2], [el[0], y + 4.4, el[2]], [end[0], end[1] + .2, end[2]]], .17, 5, [.08, .3, .5]);
}
