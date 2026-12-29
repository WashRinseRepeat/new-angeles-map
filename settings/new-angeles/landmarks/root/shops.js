// The Root's inner wall between the ribs: shops on galleries low down, then hotel and office windows up to the throat
// (choice 5A). A gallery's shops share one front, STEP m tall, and the walkway before them reaches 4.5 m into the shaft.

import { BAYS, CUPS, FIRST, FLOOR, LOBBY, ROOMS, SHOPS, STEP, TAU, WINDOW, inWindow, turn, wallR, windowHalf } from './frame.js';
import { ROOM_KINDS, SHOP_KINDS, SIGN_KINDS, cell } from './atlas.js';

const DARK = [.1, .105, .125], STEEL = [.24, .25, .29], EDGE = [.8, .53, .3], WARM = [1.15, .8, .5], RAIL = [.42, .44, .48], CYAN = [.25, 1, 1.6];
const WALLS = [[.5, .33, .19], [.55, .41, .27], [.36, .43, .48], [.5, .28, .18], [.45, .38, .52], [.34, .47, .39], [.52, .36, .3], [.54, .46, .3]];
const D = TAU / BAYS, mid = i => (i + .5) * D;

export const galleries = [];
for (let y = FIRST; y < SHOPS; y += STEP) galleries.push(y);

// front is the radius of a level's shop fronts, set by the inner wall at the level's top, where the column is narrowest.

export const front = (y, h = STEP) => wallR(y + h), edge = y => front(y) - 4.5;

// Shops stand in every bay that no window, rib or closed() takes. glass is the kit for the see-through rails, and glint
// notes what the polished floor reflects: an angle range, a height range and a color.

export function shops(K, glass, r, { closed, way, glint }) {
  const R = (a, b) => a + (b - a) * r(), pick = n => Math.floor(r() * n);
  let last = -1;
  const shop = (i, y, h, F, deep, tall) => {
    const a0 = i * D, a1 = a0 + D, kind = (last = (last + 1 + pick(SHOP_KINDS - 1)) % SHOP_KINDS), c = WALLS[kind], open = r() < (y < 100 ? .94 : .8), k = open ? R(.8, 1.35) : .06, B = F + deep, g = .35 / F;
    const lit = v => c.map(q => q * k * v);
    K.wall(a0 + g, a1 - g, B, B, y, y + tall, 1, [k, k, k], { emit: true, uv: cell('shop', kind) });
    glint(a0, a1, y, y + tall, c.map(q => q * k * .9));

    // The room before the picture: side walls, ceiling and floor, brighter toward the back.

    for (const [a, s] of [[a0 + g, 1], [a1 - g, -1]]) K.quad(K.pol(F, a, y), K.pol(B, a, y), K.pol(B, a, y + tall), K.pol(F, a, y + tall), [lit(.2), lit(.42), lit(.55), lit(.3)], { emit: true, flip: s < 0 });
    K.quad(K.pol(F, a1 - g, y + .02), K.pol(B, a1 - g, y + .02), K.pol(B, a0 + g, y + .02), K.pol(F, a0 + g, y + .02), [lit(.3), lit(.5), lit(.5), lit(.3)], { emit: true });
    K.quad(K.pol(F, a0 + g, y + tall), K.pol(B, a0 + g, y + tall), K.pol(B, a1 - g, y + tall), K.pol(F, a1 - g, y + tall), [lit(.6), lit(1.2), lit(1.2), lit(.6)], { emit: true });
    if (open) K.wall(a0 + D * .2, a1 - D * .2, F + 1.4, F + 1.4, y + tall - .5, y + tall - .32, 1, [1.7, 1.4, 1.05], { emit: true });

    // Piers, the lintel, two glazing bars, and tables or racks set out in front of some.

    K.arc(a0 - g, a0 + g, F - .35, F + 1, y, y + h - .8, 1, STEEL);
    K.wall(a0, a1, F, F, y + tall, y + h - .5, 1, DARK);
    K.ring(a0, a1, F, F + .5, y + tall, 1, DARK, { down: true });
    const door = a0 + D * R(.25, .6);
    for (const a of [door, door + 1.9 / F, a1 - D * .12]) K.wall(a - .05 / F, a + .05 / F, F + .06, F + .06, y, y + tall, 1, DARK);
    K.wall(a0 + g, a1 - g, F + .07, F + .07, y + 2.7, y + 2.85, 1, DARK);
    if (!open) return;
    const w = Math.min(D * .72, R(4, 6.4) / F), m = mid(i) + R(-.06, .06) * D, t = w * F / 4, sy = y + tall + (h - .8 - tall - t) / 2, s = R(1, 1.8);
    K.wall(m - w / 2, m + w / 2, F - .14, F - .14, sy, sy + t, 1, [s, s, s], { emit: true, uv: cell('sign', pick(SIGN_KINDS)) });
    if (r() < .5) {
      const q = [[.5, .1, .08], [.08, .28, .34], [.5, .34, .1], [.2, .14, .36]][pick(4)], a = a0 + g, b = a1 - g, y0 = y + tall - .1;
      K.quad(K.pol(F - 1.5, b, y0 - .55), K.pol(F, b, y0 + .3), K.pol(F, a, y0 + .3), K.pol(F - 1.5, a, y0 - .55), q); K.quad(K.pol(F - 1.5, a, y0 - .58), K.pol(F, a, y0 + .26), K.pol(F, b, y0 + .26), K.pol(F - 1.5, b, y0 - .58), q.map(v => v * 2.2), { emit: false });
    }
    if (y > 100) return;
    for (let j = pick(3); j > 0; j--) {
      const a = a0 + D * R(.12, .88), p = K.pol(F - R(1, 1.9), a, 0);
      if (r() < .5) { K.drum(p[0], p[2], y + .7, y + .78, .5, 6, [.5, .36, .22]); K.box(p[0], p[2], y, y + .7, .1, .1, a, DARK, { stand: true }); }
      else K.box(p[0], p[2], y, y + R(.8, 1.7), .6, R(.8, 1.5), a, [[.4, .2, .1], [.14, .3, .22], [.36, .34, .3]][pick(3)], { stand: true });
    }
  };

  // ---------- the ground row round the visitor floor ----------

  {
    const y = FLOOR, h = FIRST - FLOOR, F = front(y, h);

    // Plain walls close the bays beside the terminal, up to its house. way() tells where the house stands.

    for (let i = 0; i < BAYS; i++) if (closed(mid(i))) {
      for (let j = 0; j < 12; j++) if (!way((i + (j + .5) / 12) * D, F)) K.wall((i + j / 12) * D, (i + (j + 1) / 12) * D, F, F, y, FIRST - .7, 1, STEEL);
      for (const q of [.2, .5, .8]) if (!way((i + q) * D, F)) K.wall((i + q) * D - .004, (i + q) * D + .004, F - .05, F - .05, y + 1, FIRST - 2.5, 1, EDGE, { emit: true });
    }
    for (let i = 0; i < BAYS; i++) if (!closed(mid(i))) {
      shop(i, y, h, F, 3.6, 6.4);
      K.arc(i * D + .002, (i + 1) * D - .002, F - 2.6, F - .36, y + 7, y + 7.3, 1, STEEL);
      K.wall(i * D + .004, (i + 1) * D - .004, F - 2.62, F - 2.62, y + 7.08, y + 7.2, 1, EDGE, { emit: true });
      K.ring(i * D + D * .1, (i + 1) * D - D * .1, F - 1.9, F - 1.5, y + 6.98, 1, WARM, { emit: true, down: true });
    }
  }

  // ---------- galleries ----------

  for (const y of galleries) {
    const F = front(y), E = edge(y), B = F + 3.6, near = y < 100;
    for (let i = 0; i < BAYS; i++) {
      const a0 = i * D, a1 = a0 + D, m = mid(i), far = Math.min(...WINDOW.gaps.map(k => Math.abs(turn(m - (k + 1) * TAU / 8)))) - D / 2, view = far < windowHalf(y) / wallR(y) - 1e-3, W = view ? E + 1.8 : B;
      K.ring(a0, a1, E, W, y, 2, [.36, .33, .3]); K.ring(a0, a1, E, W, y - .7, 2, DARK, { down: true });
      K.wall(a0, a1, E, E, y - .7, y, 2, STEEL); K.wall(a0, a1, E - .05, E - .05, y - .5, y - .34, 2, near ? EDGE : EDGE.map(v => v * .7), { emit: true });
      if (view) {
        K.wall(a0, a1, W, W, y - .7, y, 2, STEEL, { out: true });

        // A dark sill closes the foot of the tall window.

        if (y === FIRST) for (const down of [false, true]) K.ring(a0, a1, W, wallR(y) + 1.3, down ? y - .7 : y, 2, DARK, { down });
      } else {
        K.ring(a0 + D * .16, a0 + D * .84, E + 1.5, E + 1.9, y - .73, 1, near ? WARM : WARM.map(v => v * .7), { emit: true, down: true });
        shop(i, y, STEP, F, 3.6, 5.4);
      }
      for (const [w, o] of view && near ? [[E + .2, 0], [W - .2, 1]] : [[E + .2, 0]]) {
        if (near) glass.wall(a0, a1, w, w, y + .05, y + 1, 2, [.1, .15, .18], { emit: true });
        K.wall(a0, a1, w - .05, w - .05, y + 1, y + 1.1, 2, RAIL); K.wall(a0, a1, w + .05, w + .05, y + 1, y + 1.1, 2, RAIL, { out: true });
        if (near) for (const a of [a0, m]) K.wall(a - .05 / E, a + .05 / E, w - .03, w - .03, y, y + 1, 1, RAIL);
      }
      if (!view && near && r() < .22) {
        const a = m + R(-.2, .2) * D, p = K.pol(E + .85, a, 0); K.box(p[0], p[2], y, y + .55, .7, 2.4, a, [.3, .28, .26], { stand: true });
        for (let j = -1; j < 2; j++) blob(K, r, ...K.pol(E + .8, a + j * .75 / E, y + 1), .62);
      }
    }
  }

  // ---------- hotel and office windows ----------
  // Two rows to a ledge. Neighbors on a floor often belong to the same hotel or firm, so kinds and lights run on. Above the
  // sky ring the floors are plainer, with a hoop of light at every fifth. In the cup they are hotel suites on planted
  // terraces.

  for (const { y, F, E: e, G } of ROOMS) {
    const plain = y > LOBBY.y0, cup = y >= CUPS, hoop = plain && !cup && (y - LOBBY.y1) % (5 * STEP) === 4 * STEP, E = hoop ? e - .8 : e;
    K.ring(0, TAU, E, G, y, BAYS, [.3, .3, .32]); K.ring(0, TAU, E, G, y - .6, BAYS, DARK, { down: true });
    K.wall(0, TAU, E, E, y - .6, y, BAYS, STEEL);
    if (hoop) K.wall(0, TAU, E - .05, E - .05, y - .5, y - .1, BAYS, CYAN, { emit: true });
    else if (cup || (y - SHOPS) % (2 * STEP) === 0) K.wall(0, TAU, E - .05, E - .05, y - .42, y - .24, BAYS, EDGE.map(v => v * (cup ? 1.3 : .8)), { emit: true });
    K.wall(0, TAU, F, F, y, y + STEP - .6, BAYS, DARK);
    for (let f = 0; f < 2; f++) {
      const y0 = y + .9 + f * 4.75, y1 = y0 + 3.3;
      let office = r() < .4, on = true;
      for (let i = 0; i < BAYS; i++) {
        if (r() < .16) office = !office;
        if (r() < (on ? cup ? .15 : .3 : cup ? .8 : .52)) on = !on;
        const firm = !cup && office, a0 = i * D + .55 / F, a1 = (i + 1) * D - .55 / F, k = on ? R(.6, 1.35) * (firm ? .9 : 1) : .045, tint = firm ? [k * .82, k * .95, k * 1.12] : [k * 1.1, k * .92, k * .74];
        K.wall(a0, a1, F - .1, F - .1, y0, y1, 1, tint, { emit: true, uv: cell('room', (firm ? 8 : 0) + pick(ROOM_KINDS / 2)) });
        if (y < 200) { K.ring(a0 - .003, a1 + .003, F - .5, F, y0 - .12, 1, STEEL); K.wall(a0 - .003, a1 + .003, F - .5, F - .5, y0 - .3, y0 - .12, 1, STEEL); }
      }
    }
    if (!plain) { for (let i = 0; i < BAYS; i++) K.arc(i * D - .3 / F, i * D + .3 / F, F - .55, F, y, y + STEP - .6, 1, STEEL); continue; }
    for (let i = 0; i < BAYS; i += 2) K.wall(i * D - .35 / F, i * D + .35 / F, F - .4, F - .4, y, y + STEP - .6, 1, STEEL);

    // A terrace has a rail and hedges.

    if (!cup) continue;
    for (const [o, out] of [[.15, false], [.25, true]]) K.wall(0, TAU, E + o, E + o, y + .95, y + 1.05, BAYS, RAIL, { out });
    glass.wall(0, TAU, E + .2, E + .2, y + .05, y + .95, BAYS, [.1, .15, .18], { emit: true });
    const deep = F - E;
    if (deep > 2) for (let i = 0; i < BAYS; i += 2) blob(K, r, ...K.pol(E + 1 + R(0, deep * .2), mid(i) + R(-.3, .3) * D, y + .6), Math.min(1.5, deep * .3) * R(.8, 1.2));
  }
}

// blob is a small round bush, or a part of a tree's crown.

export function blob(K, r, x, y, z, s) {
  const n = 6, m = 4, at = (i, j) => { const u = i / n * TAU, v = (j / m - .5) * Math.PI, q = s * (1 + .16 * Math.sin(i * 2.4 + j * 1.9 + x)); return [x + Math.cos(u) * Math.cos(v) * q, y + Math.sin(v) * q * .85, z + Math.sin(u) * Math.cos(v) * q]; }, g = .75 + .5 * r();
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) K.quad(at((i + 1) % n, j), at(i, j), at(i, j + 1), at((i + 1) % n, j + 1), [.12 * g, .34 * g, .11 * g]);
}
