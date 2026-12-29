// The sky lobby in the ring round the Root, INVENTED. The shaft opens here on a wide floor that runs out to the viewing
// deck's windows, with places to eat on it. Two hotel galleries look down on it. The Root's ribs pass it as free columns.

import { BAYS, LOBBY, ROOMS, STEP, TAU } from './frame.js';
import { AT, cell } from './atlas.js';
import { blob } from './shops.js';

const DARK = [.1, .105, .125], STEEL = [.24, .25, .29], PALE = [.5, .47, .43], STONE = [.4, .34, .28], RAIL = [.42, .44, .48];
const LIGHT = [1.15, 1, .8], WARM = [1.15, .8, .5], CYAN = [.25, 1, 1.6];
const EDGE = 29.4, GALLERIES = [[LOBBY.y0 + STEP, 44], [LOBBY.y0 + 2 * STEP, 42]], D = TAU / BAYS;

export function lobby(K, glass, r) {
  const { y0: Y, y1: TOP, r: W } = LOBBY, { pol } = K, R = (a, b) => a + (b - a) * r();
  const ROOF = Y + STEP - .8, FAR = [.3, .34, .42];

  const rail = (q, y) => {
    glass.wall(0, TAU, q + .2, q + .2, y + .05, y + 1, 96, [.1, .15, .18], { emit: true });
    for (const [o, out] of [[.15, false], [.25, true]]) K.wall(0, TAU, q + o, q + o, y + 1, y + 1.1, 96, RAIL, { out });
  };

  // ---------- the floor ----------
  // Its edge is a bright hoop, which marks the lobby from the hall below.

  for (const [a, b, c] of [[EDGE, 40, PALE], [40, 52, STONE], [52, 66, STONE], [66, 82, STONE], [82, W, FAR]]) K.ring(0, TAU, a, b, Y, 96, c);
  for (const [q, w, c] of [[40, .3, WARM], [52, .2, LIGHT], [66, .2, LIGHT], [82, .3, CYAN.map(v => v * .6)]]) K.ring(0, TAU, q, q + w, Y + .03, 96, c.map(v => v * .7), { emit: true });
  K.ring(0, TAU, EDGE, 30.6, Y - 1.4, 96, DARK, { down: true });
  K.wall(0, TAU, EDGE, EDGE, Y - 1.4, Y + .1, 96, STEEL);
  K.wall(0, TAU, EDGE - .05, EDGE - .05, Y - 1.2, Y - .7, 96, LIGHT, { emit: true }); K.wall(0, TAU, EDGE - .05, EDGE - .05, Y - .3, Y - .1, 96, CYAN, { emit: true });
  rail(EDGE, Y);

  // ---------- the deck's windows ----------
  // Behind them a painted night city stands in for the view, as in the hall.

  const [u0, v0, u1, v1] = cell('city', 0), [t0, , t1] = cell('city', 1), V = v => v0 + (v1 - v0) * v;
  for (let k = 0; k < 16; k++) { const [a, b] = k % 2 ? [t0, t1] : [u0, u1]; K.wall(k * TAU / 16, (k + 1) * TAU / 16, W, W, Y + .5, ROOF, 6, [1.3, 1.3, 1.5], { emit: true, uv: [a, V(.28), b, V(.62)] }); }
  K.wall(0, TAU, W - .1, W - .1, Y, Y + .5, 96, WARM, { emit: true });
  for (let k = 0; k < 72; k++) { const a = k / 72 * TAU; K.wall(a - .35 / W, a + .35 / W, W - .4, W - .4, Y, ROOF, 1, STEEL); }
  K.wall(0, TAU, W - .3, W - .3, Y + 5.6, Y + 6, 96, STEEL);

  // ---------- the ceiling and its columns ----------

  for (const [a, b] of [[GALLERIES[0][1], 60], [60, 78], [78, W]]) K.ring(0, TAU, a, b, ROOF, 96, [.36, .34, .33], { down: true });
  for (const [q, w] of [[50, .7], [64, .5], [78, .5], [92, .5]]) K.ring(0, TAU, q, q + w, ROOF - .05, 96, LIGHT, { emit: true, down: true });
  for (let k = 0; k < 16; k++) { const p = pol(72, (k + .5) / 16 * TAU, 0); K.drum(p[0], p[2], Y, ROOF, .8, 8, PALE, { open: true }); K.drum(p[0], p[2], Y + 7.4, Y + 7.7, .86, 8, WARM, { emit: true, open: true }); }

  // ---------- places to eat ----------
  // Eight open fronts stand between the ribs, each with its name and tables before it.

  for (let k = 0; k < 8; k++) {
    const a = k * TAU / 8, q = 60, w = 6.5 / q, s = [1.35, 1.35, 1.35];
    K.wall(a - w, a + w, q, q, Y + .1, Y + 5, 2, [1.15, 1.15, 1.15], { emit: true, uv: cell('shop', k) });
    K.arc(a - w - .008, a + w + .008, q - 1.6, q + 4, Y + 5, Y + 7, 3, DARK);
    K.wall(a - 4 / q, a + 4 / q, q - 1.7, q - 1.7, Y + 5.1, Y + 6.9, 2, s, { emit: true, uv: cell('sign', [0, 17, 1, 24, 25, 10, 3, 29][k]) });
    for (const e of [-1, 1]) K.arc(a + e * w - .008, a + e * w + .008, q - 1.5, q + 4, Y, Y + 5, 1, STEEL);
    for (let j = 0; j < 6; j++) { const p = pol(R(51, 56), a + (j - 2.5) * .035, 0); K.drum(p[0], p[2], Y + .7, Y + .78, .7, 6, [.5, .36, .22]); K.drum(p[0], p[2], Y + .95, Y + 1.15, .14, 5, WARM, { emit: true }); K.box(p[0], p[2], Y, Y + .7, .14, .14, a, DARK, { stand: true }); }
  }

  // A tree in a lit bed stands on each side of a rib.

  for (let k = 0; k < 16; k++) {
    const [x, , z] = pol(37, (k + .5) / 16 * TAU, 0), h = R(4.5, 6.5);
    K.drum(x, z, Y, Y + .7, 1.9, 12, [.44, .3, .18]); K.drum(x, z, Y + .12, Y + .3, 1.95, 12, WARM, { emit: true, open: true });
    K.tube([[x, Y + .7, z], [x + .2, Y + h * .6, z - .1], [x, Y + h, z]], .17, 5, [.3, .2, .13]);
    for (let j = 0; j < 5; j++) { const b = j / 5 * TAU, o = j ? 1.3 : 0; blob(K, r, x + Math.cos(b) * o, Y + h + (j % 3) * .6, z + Math.sin(b) * o, R(1.2, 1.7)); }
  }

  // ---------- the hotel galleries ----------

  GALLERIES.forEach(([y, E], g) => {
    const F = E + 3.4, next = GALLERIES[g + 1]?.[1] ?? ROOMS.find(q => q.y === TOP).E, roof = y + STEP - .8;
    K.ring(0, TAU, E, F, y, 96, STONE); K.wall(0, TAU, E, E, y - .8, y, 96, STEEL); K.wall(0, TAU, E - .05, E - .05, y - .55, y - .3, 96, WARM, { emit: true });
    K.wall(0, TAU, F, F, y, y + STEP, BAYS, DARK);
    K.ring(0, TAU, next, F, g ? TOP - .62 : roof, 96, [.34, .32, .3], { down: true }); K.ring(0, TAU, F - 1.6, F - 1.1, (g ? TOP - .62 : roof) - .05, 96, LIGHT, { emit: true, down: true });
    rail(E, y);
    for (let i = 0; i < BAYS; i++) {
      const k = r() < .85 ? R(.8, 1.4) : .06;
      K.wall((i + .1) * D, (i + .9) * D, F - .1, F - .1, y + .4, y + 6, 1, [k * 1.1, k * .92, k * .74], { emit: true, uv: cell('room', Math.floor(r() * 8)) });
      if (i % 2) K.wall(i * D - .4 / F, i * D + .4 / F, F - .4, F - .4, y, y + STEP - .8, 1, PALE);
    }
    for (let k = 0; k < 4; k++) { const a = k * TAU / 4 + TAU / 16 * (g ? 2 : 0), w = 7 / E; K.wall(a - w, a + w, E - .4, E - .4, y - .95, y + .8, 3, [1.5, 1.5, 1.5], { emit: true, uv: cell('way', AT[g ? 'HOTELS' : k % 2 ? 'VIEWING DECK' : 'SKY LOBBY']) }); }
  });
}
