// The Root's hall above the visitor floor: the great ribs, the tall windows between the legs, the ring of departures, the
// furniture of the floor, the terminal's front and the throat under the crown's opening.

import { CROWN } from '../root-shape.js';
import { CUPS, DOME, FLOOR, FIRST, HOLE, OPEN, RIM, SHOPS, STEP, TAU, THROAT, WINDOW, wallR, windowHalf } from './frame.js';
import { AT, cell } from './atlas.js';
import { blob, edge, front } from './shops.js';

const DARK = [.1, .105, .125], STEEL = [.24, .25, .29], PALE = [.5, .47, .43], LIGHT = [1.15, 1, .8], CYAN = [.25, 1, 1.6];

export const TOP = CROWN;

export function shell(K, glass, r, { house, glint }) {
  const { pol } = K;

  // ---------- ribs ----------
  // Eight great ribs stand behind the legs and run from the floor to the throat. Each carries a line of light. They pass the
  // sky ring's lobby as free columns and lean out with the cup.

  const inner = y => y < FIRST ? edge(FIRST) - 1.4 : y < SHOPS - 5.5 ? edge(Math.min(y, SHOPS - 10.5)) - 1.4 : y > CUPS ? wallR(y - STEP) - 2.4 : wallR(y) - 3.2;
  const heights = [FLOOR, FIRST]; for (let y = FIRST + STEP; y < THROAT; y += STEP) heights.push(y); heights.push(THROAT);
  for (let k = 0; k < 8; k++) {
    const a = (k + .5) * TAU / 8;
    for (let j = 1; j < heights.length; j++) {
      const y0 = heights[j - 1], y1 = heights[j], i0 = inner(y0), i1 = inner(y1), h = y => 1.75 - .6 * (y - FLOOR) / 280, w0 = h(y0) / i0, w1 = h(y1) / i1, o0 = wallR(y0) + 3, o1 = wallR(y1) + 3;
      K.quad(pol(i0, a - w0, y0), pol(i0, a + w0, y0), pol(i1, a + w1, y1), pol(i1, a - w1, y1), STEEL);
      for (const s of [-1, 1]) {
        const b0 = a + s * w0, b1 = a + s * w1, c0 = a + s * w0 * i0 / o0, c1 = a + s * w1 * i1 / o1;
        K.quad(pol(i0, b0, y0), pol(o0, c0, y0), pol(o1, c1, y1), pol(i1, b1, y1), STEEL, { flip: s < 0 });
              }
      K.quad(pol(i0 - .06, a - .13 / i0, y0), pol(i0 - .06, a + .13 / i0, y0), pol(i1 - .06, a + .13 / i1, y1), pol(i1 - .06, a - .13 / i1, y1), LIGHT.map(v => v * .8), { emit: true });
    }
    glint(a - .02, a + .02, FLOOR, THROAT, [.5, .42, .34]);
  }

  // ---------- the tall windows ----------
  // The panes show a painted night city, so nothing outside has to draw. Around each arch a dark spandrel closes the wall
  // up to the shops.

  const rad = y => wallR(y) + 1, ROWS = 27, dy = (WINDOW.y1 - WINDOW.y0) / ROWS, [u0, v0, u1, v1] = cell('city', 0), [t0, , t1] = cell('city', 1);
  for (const k of WINDOW.gaps) {
    const a = (k + 1) * TAU / 8, A = k % 2 ? [t0, t1] : [u0, u1], N = 12;
    for (let j = 0; j < ROWS; j++) {
      const y0 = WINDOW.y0 + dy * j, y1 = y0 + dy, h0 = windowHalf(y0), h1 = windowHalf(Math.min(y1, WINDOW.y1 - .05)) * (j === ROWS - 1 ? 0 : 1), at = (s, h, y, o = 0) => pol(rad(y) + o, a + s * h / rad(y), y);
      const V = y => v0 + (v1 - v0) * (y - WINDOW.y0) / (WINDOW.y1 - WINDOW.y0), U = m => A[0] + (A[1] - A[0]) * (m + 13.5) / 27, b = y => { const q = 1.35 - .6 * (y - WINDOW.y0) / 44; return [q, q, q * 1.15]; };
      for (let i = 0; i < N; i++) {
        const s0 = i / N * 2 - 1, s1 = (i + 1) / N * 2 - 1;
        K.quad(at(s0, h0, y0), at(s1, h0, y0), at(s1, h1, y1), at(s0, h1, y1), [b(y0), b(y0), b(y1), b(y1)], { emit: true, uv: [U(s0 * h0), V(y0), U(s1 * h0), V(y1)] });
      }
      for (const s of [-1, 1]) {
        const wide = TAU / 16 * .98;
        K.quad(pol(rad(y0) + .4, a + s * h0 / rad(y0), y0), pol(rad(y0) + .4, a + s * wide, y0), pol(rad(y1) + .4, a + s * wide, y1), pol(rad(y1) + .4, a + s * h1 / rad(y1), y1), DARK, { flip: s < 0 });
      }
      glint(a - h0 / 62, a + h0 / 62, y0, y1, [.2, .24, .62]);
    }
    // Above the arch a plain wall reaches the next gallery and carries a hotel's name.

    const y2 = FIRST + 5 * STEP - .7, [s0, q0, s1, q1] = cell('sign', [6, 30, 14, 30, 6][k]), R = rad(y2) + .1;
    K.wall(a - TAU / 16 * .98, a + TAU / 16 * .98, rad(WINDOW.y1) + .4, rad(y2) + .4, WINDOW.y1, y2, 8, DARK);
    K.wall(a - 5 / R, a + 5 / R, R, R, y2 - 3.6, y2 - 1.1, 4, [1.5, 1.5, 1.5], { emit: true, uv: [s0, q0, s1, q1] });
    const line = o => { const L = []; for (let j = 0; j <= 20; j++) L.push([-1, j]); for (let j = 19; j >= 0; j--) L.push([1, j]); return L.map(([s, j]) => { const y = WINDOW.y0 + (WINDOW.y1 - WINDOW.y0) * Math.sin(j / 20 * Math.PI / 2), h = j === 20 ? 0 : windowHalf(y); return pol(rad(y) - o, a + s * h / rad(y), y); }); };
    K.tube(line(.7), .75, 6, STEEL); K.tube(line(1.55), .13, 4, LIGHT, { emit: true });
    for (const s of [-.6, -.2, .2, .6]) {
      const x = s * 13.5, L = [];
      for (let j = 0; j <= 9; j++) { const y = WINDOW.y0 + (WINDOW.y1 - WINDOW.y0) * (.4 + .6 * Math.sqrt(1 - s * s)) * j / 9; L.push(pol(rad(y) - .25, a + x / rad(y), y)); }
      K.tube(L, .22, 4, DARK);
    }
  }

  // ---------- the floor's edge and furniture ----------

  K.arc(0, TAU, HOLE, HOLE + 1.1, FLOOR - 1.6, FLOOR + .16, 96, PALE);
  K.wall(0, TAU, HOLE - .06, HOLE - .06, FLOOR - 1, FLOOR - .62, 96, CYAN, { emit: true });
  K.ring(0, TAU, HOLE + 1, wallR(FLOOR) + 4, FLOOR - 1.55, 96, DARK, { down: true });
  for (const [a, b] of RIM) { const n = Math.ceil((b - a) * 15.3); glass.wall(a, b, HOLE + .7, HOLE + .7, FLOOR + .16, FLOOR + 1.1, n, [.1, .2, .26], { emit: true }); K.arc(a, b, HOLE + .62, HOLE + .78, FLOOR + 1.1, FLOOR + 1.2, n, [.6, .62, .66]); for (let k = 0; k <= n; k += 2) { const p = pol(HOLE + .7, a + (b - a) * k / n, 0); K.box(p[0], p[2], FLOOR + .1, FLOOR + 1.1, .08, .08, 0, STEEL, { stand: true }); } }

  // Trees in lit round beds with a bench round each, information pillars and two kiosks. The south side stays free for
  // the gate and the southwest for the way in.

  const free = a => [Math.PI / 2, .75 * Math.PI].every(b => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) > .3);
  for (let k = 0; k < 16; k++) {
    const a = (k + .5) / 16 * TAU;
    if (!free(a)) continue;
    const [x, , z] = pol(k % 2 ? 50 : 41, a, 0);
    if (k % 2) {
      K.drum(x, z, FLOOR, FLOOR + .5, 2.5, 14, [.44, .3, .18]); K.drum(x, z, FLOOR + .5, FLOOR + .85, 1.7, 12, PALE);
      for (let j = 0; j < 14; j++) { const p = j / 14 * TAU, q = (j + 1) / 14 * TAU; K.quad([x + Math.cos(q) * 2.35, FLOOR + .03, z + Math.sin(q) * 2.35], [x + Math.cos(q) * 2.9, FLOOR + .03, z + Math.sin(q) * 2.9], [x + Math.cos(p) * 2.9, FLOOR + .03, z + Math.sin(p) * 2.9], [x + Math.cos(p) * 2.35, FLOOR + .03, z + Math.sin(p) * 2.35], [1.2, .8, .45], { emit: true }); }
      const h = 5 + r() * 2;
      K.tube([[x, FLOOR + .8, z], [x + .2, FLOOR + h * .6, z - .1], [x + .1, FLOOR + h, z + .2]], .17, 5, [.3, .2, .13]);
      for (let j = 0; j < 7; j++) { const b = j / 7 * TAU, q = j ? 1.5 : 0; blob(K, r, x + Math.cos(b) * q, FLOOR + h + (j % 3) * .7, z + Math.sin(b) * q, 1.35 + r() * .5); }
    } else {
      K.box(x, z, FLOOR, FLOOR + 3.4, .5, 1.7, a, DARK, { stand: true });
      const [e0, f0, e1, f1] = cell('board'), q = (e1 - e0) / 2;
      for (const s of [-1, 1]) { const g = pol((k % 2 ? 50 : 41) + s * .28, a, 0), t = [-Math.sin(a) * .75 * s, Math.cos(a) * .75 * s]; K.quad([g[0] - t[0], FLOOR + 2.4, g[2] - t[1]], [g[0] + t[0], FLOOR + 2.4, g[2] + t[1]], [g[0] + t[0], FLOOR + 2.75, g[2] + t[1]], [g[0] - t[0], FLOOR + 2.75, g[2] - t[1]], [1.4, 1.4, 1.4], { emit: true, flip: s > 0, uv: s > 0 ? [e0 + q * .6, f0, e0, f1] : [e0, f0, e0 + q * .6, f1] }); }
    }
  }

  // ---------- the ring of departures ----------

  const Y = FLOOR + 36, RR = 28, [b0, c0, b1, c1] = cell('board');
  K.arc(0, TAU, RR - .25, RR + .25, Y - .5, Y, 96, STEEL); K.arc(0, TAU, RR - .25, RR + .25, Y + 5.5, Y + 6, 96, STEEL);
  for (const y of [Y - .32, Y + 5.68]) for (const o of [0, 1]) K.wall(0, TAU, RR + (o ? .3 : -.3), RR + (o ? .3 : -.3), y, y + .16, 96, CYAN, { emit: true, out: !!o });
  for (let k = 0; k < 2; k++) for (const out of [true, false]) K.wall(k * Math.PI + .4, (k + 1) * Math.PI + .4, RR + (out ? .1 : -.1), RR + (out ? .1 : -.1), Y, Y + 5.5, 48, [1.1, 1.1, 1.1], { emit: true, out, uv: [b0, c0, b1, c1] });
  for (let k = 0; k < 8; k++) { const a = (k + .5) * TAU / 8; K.tube([pol(RR, a, Y + 6), pol(edge(112.5) - 1, a, 113)], .11, 4, STEEL); }

  // ---------- the terminal's front ----------
  // The station house (root-station.js) stands open to the hall. A portal of light frames its end, with the line's name
  // over it, and a ramp leads from the platforms down to the floor.

  if (house) {
    const { at, x0, w, y, a } = house, p3 = (x, z, h) => { const p = at(x, z); return [p[0], h, p[1]]; }, top = y + 11;
    const face = (z0, z1, a0, a1, c, o, e = {}) => K.quad(p3(x0 - o, z0, a0), p3(x0 - o, z1, a0), p3(x0 - o, z1, a1), p3(x0 - o, z0, a1), c, e);
    for (const s of [-1, 1]) { const p = at(x0 - .5, s * (w - .9)); K.box(p[0], p[1], FLOOR, top, 1.2, 1.8, a, STEEL, { stand: true }); face(s * (w - 1.9) - .12, s * (w - 1.9) + .12, FLOOR, top - 1.9, LIGHT, 1.12, { emit: true }); }
    { const p = at(x0 - .5, 0); K.box(p[0], p[1], top - 1.9, top + .5, 1.2, 2 * w, a, STEEL); }
    face(-w + 1.9, w - 1.9, top - 2.02, top - 1.9, LIGHT, 1.12, { emit: true });
    face(-6.4, 6.4, top - 1.55, top + .05, [1.3, 1.3, 1.3], 1.16, { emit: true, uv: cell('line') });
    const Y0 = FLOOR, Y1 = y + 1, X0 = -4.6, h = x => Y0 + .02 + (Y1 - Y0 - .02) * (x - X0) / (4 - X0), slab = (a0, a1, z0, z1) => K.level(p3(a0, z0, h(a0)), p3(a1, z0, h(a1)), p3(a1, z1, h(a1)), p3(a0, z1, h(a0)), [.3, .27, .24]);
    for (let z = -9.9; z < 9.8; z += 3.3) { slab(X0, -1.6, z, z + 3.3); slab(-1.6, 1.4, z, z + 3.3); if (Math.abs(z + 1.65) > 3.3) slab(1.4, 4, z, z + 3.3); }
    for (const s of [-1, 1]) K.quad(p3(X0, s * 9.9, Y0), p3(x0, s * 9.9, Y0), p3(x0, s * 9.9, h(x0)), p3(X0, s * 9.9, Y0 + .02), PALE, { flip: s < 0 });

    // Inside the house the line's guideway and the two platforms draw here, because the city's own sit out with the city.

    const run = (x1, x2, z1, z2, yy, c, o) => { for (let x = x1; x < x2 - .1; x += 4) K.level(p3(x, z1, y + yy), p3(Math.min(x2, x + 4), z1, y + yy), p3(Math.min(x2, x + 4), z2, y + yy), p3(x, z2, y + yy), c, o); };
    const side = (x1, x2, z, y1, y2, c, s, o) => { for (let x = x1; x < x2 - .1; x += 4) { const e = Math.min(x2, x + 4); K.quad(p3(x, z, y + y1), p3(e, z, y + y1), p3(e, z, y + y2), p3(x, z, y + y2), c, { ...o, flip: s > 0 }); } };
    const WALL = [.4, .39, .4], q = (x, z) => p3(x, z, y + 10.85);
    for (let x = -1.4; x < 67.9; x += 3.47) for (const z of [-7.9, 0]) K.level(q(x, z), q(x + 3.47, z), q(x + 3.47, z + 7.9), q(x, z + 7.9), WALL, { down: true });
    for (const x of [.4, 4.4]) K.level(p3(x, -9.8, y + 10.8), p3(x + .22, -9.8, y + 10.8), p3(x + .22, 9.8, y + 10.8), p3(x, 9.8, y + 10.8), LIGHT.map(v => v * .8), { emit: true, down: true });
    run(1.6, 96, -3.3, 3.3, 0, [.2, .2, .22]);
    for (const s of [-1, 1]) {
      const c = at(48, s * 1.7); K.box(c[0], c[1], y, y + .7, 94, .8, a, STEEL, { stand: true });
      run(4, 68, s * 3.4, s * 9.9, 1, [.34, .3, .26]); run(4, 68, s * 3.9, s * 4.25, 1.02, [.7, .55, .2]);

      // Pale panels line the house. Its own frames of light start at x 8, and two more stand before them. Shop fronts stand
      // between the frames, except where the station has its name boards.

      side(-1.4, 68, s * 9.85, 0, 8.6, WALL, s);
      for (let x = -1.4; x < 67.9; x += 3.47) K.quad(p3(x, s * 9.85, y + 8.6), p3(x + 3.47, s * 9.85, y + 8.6), p3(x + 3.47, s * 7.9, y + 10.85), p3(x, s * 7.9, y + 10.85), WALL, { flip: s > 0 });
      for (const x of [.4, 4.4]) { side(x, x + .22, s * 9.8, 1.2, 8.6, LIGHT.map(v => v * .8), s, { emit: true }); }
      for (const [i, x] of [12, 28, 36, 44, 60].entries()) {
        const front = (h, y0, y1, o, c, uv) => { const e = s > 0 ? 1 : -1, l = [x + e * h, x - e * h]; K.quad(p3(l[0], s * o, y + y0), p3(l[1], s * o, y + y0), p3(l[1], s * o, y + y1), p3(l[0], s * o, y + y1), c, { emit: true, uv }); };
        front(3, 1.2, 4.95, 9.8, [1.05, 1.05, 1.05], cell('shop', (i * 3 + (s > 0 ? 1 : 4)) % 8)); front(1.9, 5.45, 6.4, 9.72, [1.4, 1.4, 1.4], cell('sign', (i * 7 + (s > 0 ? 3 : 12)) % 32));
      }
      for (const flip of [false, true]) K.quad(p3(1.4, s * 3.3, y), p3(4, s * 3.3, y), p3(4, s * 3.3, h(4)), p3(1.4, s * 3.3, h(1.4)), [.3, .3, .32], { flip });
      side(4, 68, s * 3.4, 0, 1, [.3, .3, .32], s); side(4, 68, s * 3.38, .82, .94, CYAN.map(v => v * .5), s, { emit: true });
    }
  }

  // ---------- the throat ----------

  // The wall lines the inside of the crown's ring (beanstalk.js), so the throat looks the same when both draw.
  // A dark wall behind the top rooms closes the gap under the ceiling, where the city would show through.

  const y0 = THROAT, R0 = wallR(y0), R1 = OPEN - .04;
  K.ring(0, TAU, OPEN, R0 + 2.6, y0, 64, DARK, { down: true }); K.wall(0, TAU, R0 + 2.5, R0 + 2.5, y0 - 3, y0, 64, DARK); K.wall(0, TAU, R1, R1, y0, DOME.y, 64, [.12, .13, .16]);
  K.ring(0, TAU, DOME.r - .2, OPEN + 1.9, DOME.y - .02, 64, DARK, { down: true });
  for (let k = 0; k < 24; k++) {
    const a = k / 24 * TAU;
    K.arc(a - .022, a + .022, OPEN - .5, R1, y0, TOP, 1, STEEL);
    K.wall(a + TAU / 48 - .008, a + TAU / 48 + .008, R1 - .06, R1 - .06, y0 + 3, TOP - 4, 1, [.5, .8, 1.05], { emit: true });
  }
  for (const y of [y0 - .1, y0 + 8, y0 + 16, TOP - .8]) K.arc(0, TAU, OPEN - .4, OPEN - .1, y, y + .4, 64, y === y0 + 8 || y === y0 + 16 ? CYAN.map(v => v * .7) : LIGHT, { emit: true });

  // The plaza's name hangs in the throat, once over each quarter.

  for (let k = 0; k < 4; k++) { const a = k * TAU / 4, w = 9 / OPEN; K.wall(a - w, a + w, OPEN - .6, OPEN - .6, y0 + 10.4, y0 + 12.65, 4, [1.3, 1.3, 1.3], { emit: true, uv: cell('way', AT['PLAZA DEL CIELO']) }); }

  // The plaza's underside closes the cup: steel beams run from the ribs' heads to the opening, with rings of light between.

  for (let k = 0; k < 24; k++) { const a = k / 24 * TAU, w = k % 3 ? .35 : .8; K.arc(a - w / 36, a + w / 36, OPEN + .6, R0, y0 - (k % 3 ? .7 : 1.3), y0, 1, STEEL); }
  K.arc(0, TAU, OPEN - .5, OPEN + .6, y0 - 1.5, y0, 64, PALE); K.wall(0, TAU, OPEN - .56, OPEN - .56, y0 - 1.1, y0 - .7, 64, LIGHT, { emit: true });
  for (const [q, w, c] of [[OPEN + 4, .5, LIGHT], [OPEN + 9, .35, CYAN.map(v => v * .7)], [OPEN + 14, .5, LIGHT]]) K.ring(0, TAU, q, q + w, y0 - .06, 64, c, { emit: true, down: true });
}
