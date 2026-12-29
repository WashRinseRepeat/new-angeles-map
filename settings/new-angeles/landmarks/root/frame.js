// The Root's interior: its shared measures and the kit that builds it. All of the interior is INVENTED, except that
// the books place shops, hotels and offices in the Root. Heights are above the Root's ground, angle a gives (cos a, sin a).
//
// The kit writes every solid and lit part into one mesh. A matte part gets the lamps' light baked into its corners, and a
// lit part (emit) keeps the color it is given. One texture (atlas.js) holds the shop windows, rooms and signs. Plain parts
// read its white cell.

import { CROWN, RING, coreR } from '../root-shape.js';

export const TAU = Math.PI * 2;

// FLOOR is the visitor floor and PIT the bottom of the well. HOLE is the well's radius. The first gallery stands clear of
// the terminal's roof. Shops go up to SHOPS and rooms from there to the throat, except in the sky ring. OPEN is the crown
// opening's radius. The throat runs from THROAT, the plaza's underside, up to the plaza.

export const FLOOR = 40.5, PIT = -14.3, HOLE = 24, DECKS = [29.5, 18.5, 7.5, -3.5], FIRST = 52.5, STEP = 10, SHOPS = 162.5, THROAT = CROWN - 27.1, OPEN = 27;
export const BAYS = 48;

// Inside the sky ring the shaft opens on a lobby (lobby.js). Its floor is LOBBY.y0 and its ceiling LOBBY.y1. The floor runs
// from the shaft's edge out to the deck's windows at LOBBY.r. The wall above stands LOBBY.wall from the tether.

export const LOBBY = { y0: 302.5, y1: 332.5, r: RING.r - 3, wall: coreR(RING.y1) - 5 };

// The Earth Station's glass dome stands over the crown's opening (dome.js). Pods pass through an iris round the tether,
// which opens from DOME.shut to DOME.port.

export const DOME = { r: 37.4, y: CROWN + 2, shut: 7.8, port: 17.5 };

// The pods come and go through a slot in the well's floor, SLOT meters either way from the tether along x and z. Below it a
// shaft runs down to DEEP, where the tether is anchored.

export const SLOT = [8.5, 15.6], DEEP = -66;

// The loops' terminal lies round the well's foot (loops.js), from the well's back wall BACK out to the loops' wall CELLAR.r.
// Its ceiling is CELLAR.top and it spans the angles a0 to a1. MOUTH is the opening to the well, half of it wide each side
// of its angle. WALK is the height of its floor and of the walk to the lifts. WAY is the walk's half width.

const deg = d => d * Math.PI / 180;
export const BACK = 47, WALK = -13, WAY = 2.5, CELLAR = { r: 100, top: -2.2, a0: deg(84), a1: deg(185) }, MOUTH = { a: deg(135), half: deg(11) };

// Four glass lifts stand in the well, LIFT.r from the tether. BRIDGE is the gangway to the pod at the gate: its deck runs
// along x at the lane's distance LANE, half meters wide each side, from the rim to x. The way out from the down pods is the same one
// turned half round.

export const LANE = 10.1, LIFT = { r: 19.5, rad: 2, at: [173, 187, 201, 215].map(deg) }, BRIDGE = { half: 2.7, x: 9.2, reach: 4.4 };

// The rim's rail stops at the bridges and at the lifts. Each gap is [from, to].

const side = d => Math.asin((LANE + d) / (HOLE + .7)), GAP = [Math.PI - side(BRIDGE.half + .1), Math.PI - side(-BRIDGE.half - .1)];
export const GAPS = [GAP, ...LIFT.at.map(a => [a - deg(3.6), a + deg(3.6)]), GAP.map(a => a + Math.PI)].sort((a, b) => a[0] - b[0]);
export const RIM = GAPS.map((g, i) => [g[1], (GAPS[i + 1] ?? [GAPS[0][0] + TAU])[0]]);

// The inner wall stands 5 m inside the column and the cup. Below the lobby the sky ring's funnel hides the column, so the
// shaft keeps 30 m there and the view up the hall reaches the dome.

export const wallR = y => y > LOBBY.y0 && y < LOBBY.y1 ? LOBBY.wall : Math.max(y > 250 && y <= LOBBY.y0 ? 30 : OPEN, coreR(Math.max(0, y)) - 5);

// The floors of rooms, each with the radius of its wall and of its ledge. In the cup every floor stands farther out than
// the one below, so its ledge is a terrace.

export const CUPS = 512.5, ROOMS = [];
for (let y = SHOPS; y < THROAT - 1; y += STEP) if (y < LOBBY.y0 || y >= LOBBY.y1) {
  const F = Math.min(wallR(y + .01), wallR(y + STEP)), under = y === LOBBY.y1 ? F : ROOMS.at(-1)?.F ?? F;
  ROOMS.push({ y, F, E: Math.min(F, under) - 1.1, G: Math.max(F, wallR(y + .01)) + .5 });
}

// The five public gaps between the legs open on a tall window. Gap k stands at 45° (k + 1).

export const WINDOW = { y0: FIRST, y1: 97, gaps: [0, 1, 2, 3, 4] };
export const windowHalf = y => {
  const v = (y - WINDOW.y0) / (WINDOW.y1 - WINDOW.y0);
  return v < 0 || v >= 1 ? 0 : 13.5 * (v < .4 ? 1 : Math.sqrt(1 - ((v - .4) / .6) ** 2));
};
export const turn = a => Math.atan2(Math.sin(a), Math.cos(a));
export const inWindow = (a, y, pad = 0) => WINDOW.gaps.some(k => Math.abs(turn(a - (k + 1) * TAU / 8)) * wallR(y) < windowHalf(y) + (windowHalf(y) ? pad : 0));

// The lamps that light the matte parts: rings of warm light under the galleries, cool light in the well and the throat,
// and the city's blue through the tall windows. Each is [x, y, z, r, g, b, reach squared].

const LAMPS = [], LEVEL = .52;
{
  const ring = (n, r, y, c, k, s) => { for (let i = 0; i < n; i++) { const a = (i + .5) / n * TAU; LAMPS.push([Math.cos(a) * r, y, Math.sin(a) * r, c[0] * k * LEVEL, c[1] * k * LEVEL, c[2] * k * LEVEL, s * s]); } };
  ring(10, 60, FLOOR + 9, [1, .74, .5], .5, 15);
  ring(8, 34, FLOOR + 16, [1, .8, .6], .3, 16);
  for (let y = FIRST + 7; y < SHOPS; y += STEP) ring(8, wallR(y) - 7, y, [1, .7, .44], .34, 11);
  for (let y = SHOPS + 8; y < THROAT; y += 20) ring(6, wallR(y) - 8, y, [.92, .84, .78], .3, 13);
  ring(6, 20, THROAT + 12, [.6, .85, 1], .7, 12);
  ring(12, 37, THROAT - 7, [1, .84, .62], .5, 13);
  for (const [n, r, c, k] of [[8, 35, [1, .8, .56], .5], [12, 54, [1, .78, .52], .5], [16, 74, [1, .8, .58], .4], [16, 90, [.6, .78, 1], .35]]) ring(n, r, LOBBY.y0 + 7, c, k, 13);
  ring(8, 36, LOBBY.y0 + 20, [1, .8, .56], .5, 13);
  for (const y of [PIT + 8, ...DECKS.map(d => d + 7.5)]) ring(8, 31, y, [.66, .85, 1], .42, 11);
  for (let a = CELLAR.a0 + deg(5); a < CELLAR.a1; a += deg(9)) for (const [r, c, k] of [[57, [1, .8, .58], .44], [77, [.8, .88, 1], .24], [93, [1, .84, .64], .4]]) LAMPS.push([Math.cos(a) * r, -5, Math.sin(a) * r, ...c.map(v => v * k * LEVEL), 110]);
  for (const y of [-26, -46]) ring(4, 7, y, [.5, .75, 1], .6, 10);
  for (const k of WINDOW.gaps) for (const y of [62, 80]) { const a = (k + 1) * TAU / 8, r = wallR(y) - 9; LAMPS.push([Math.cos(a) * r, y, Math.sin(a) * r, .12, .18, .4, 160]); }
}
const NEAR = new Map(), BIN = 8;
export const lamp = (x, y, z, c, k, reach) => { LAMPS.push([x, y, z, ...c.map(v => v * k * LEVEL), reach * reach]); NEAR.clear(); };
const lampsAt = y => {
  const k = Math.round(y / BIN);
  return NEAR.get(k) ?? NEAR.set(k, LAMPS.filter(l => Math.abs(l[1] - k * BIN) < 34)).get(k);
};

export function kit() {
  let P = new Float32Array(3 << 18), C = new Float32Array(3 << 18), T = new Float32Array(2 << 18), n = 0;
  const twice = a => { const b = new Float32Array(a.length * 2); b.set(a); return b; };
  const vert = (p, nx, ny, nz, c, emit, u, v) => {
    let r = c[0], g = c[1], b = c[2];
    if (!emit) {
      let R = .03, G = .032, B = .042;
      for (const l of lampsAt(p[1])) {
        const x = l[0] - p[0], y = l[1] - p[1], z = l[2] - p[2], d2 = x * x + y * y + z * z;
        if (d2 > 2600) continue;
        const f = Math.max(0, .18 + .82 * (x * nx + y * ny + z * nz) / Math.sqrt(d2 + .01)) * l[6] / (d2 + l[6] * .35) * (1 - d2 / 2600);
        R += l[3] * f; G += l[4] * f; B += l[5] * f;
      }
      r *= R; g *= G; b *= B;
    }
    const i = n * 3;
    P[i] = p[0]; P[i + 1] = p[1]; P[i + 2] = p[2]; C[i] = r; C[i + 1] = g; C[i + 2] = b; T[n * 2] = u; T[n * 2 + 1] = v;
    n++;
  };

  // quad takes four corners round the face, counterclockwise from its front. uv is [u0, v0, u1, v1] from corner a to
  // corner c. A list of four colors shades the corners. flip turns the front round.

  const quad = (a, b, c, d, col, { emit = false, uv = null, flip = false } = {}) => {
    if ((n + 6) * 3 > P.length) { P = twice(P); C = twice(C); T = twice(T); }
    const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], h = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    const g = Math.hypot(...e) > 1e-4 ? e : f, k = Math.hypot(...h) > 1e-4 ? h : f;
    let nx = g[1] * k[2] - g[2] * k[1], ny = g[2] * k[0] - g[0] * k[2], nz = g[0] * k[1] - g[1] * k[0];
    const L = (flip ? -1 : 1) * (Math.hypot(nx, ny, nz) || 1); nx /= L; ny /= L; nz /= L;
    const q = [a, b, c, d], many = Array.isArray(col[0]);
    for (const i of flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) vert(q[i], nx, ny, nz, many ? col[i] : col, emit, uv ? uv[i === 0 || i === 3 ? 0 : 2] : .99, uv ? uv[i < 2 ? 1 : 3] : .01);
  };
  const pol = (r, a, y) => [Math.cos(a) * r, y, Math.sin(a) * r];

  // wall is a curved sheet that faces the tether, or away from it with out. Its radius may differ at foot and top. A
  // viewer at the tether sees its uv run from left to right. ring is a flat ring that faces up, or down.

  const wall = (a0, a1, r0, r1, y0, y1, seg, col, o = {}) => {
    for (let i = 0; i < seg; i++) {
      const p = a0 + (a1 - a0) * i / seg, q = a0 + (a1 - a0) * (i + 1) / seg, B = o.uv, m = (o.out ? seg - 1 - i : i);
      const uv = B && [B[0] + (B[2] - B[0]) * m / seg, B[1], B[0] + (B[2] - B[0]) * (m + 1) / seg, B[3]];
      if (o.out) quad(pol(r0, q, y0), pol(r0, p, y0), pol(r1, p, y1), pol(r1, q, y1), col, { emit: o.emit, uv }); else quad(pol(r0, p, y0), pol(r0, q, y0), pol(r1, q, y1), pol(r1, p, y1), col, { emit: o.emit, uv });
    }
  };
  const ring = (a0, a1, r0, r1, y, seg, col, o = {}) => {
    for (let i = 0; i < seg; i++) {
      const p = a0 + (a1 - a0) * i / seg, q = a0 + (a1 - a0) * (i + 1) / seg;
      quad(pol(r0, q, y), pol(r1, q, y), pol(r1, p, y), pol(r0, p, y), col, { emit: o.emit, flip: o.down });
    }
  };

  // arc is a curved bar. It gets ends where it does not close.

  const arc = (a0, a1, r0, r1, y0, y1, seg, col, o = {}) => {
    wall(a0, a1, r0, r0, y0, y1, seg, col, o); wall(a0, a1, r1, r1, y0, y1, seg, col, { ...o, out: true });
    ring(a0, a1, r0, r1, y1, seg, col, o); ring(a0, a1, r0, r1, y0, seg, col, { ...o, down: true });
    if (a1 - a0 > TAU - 1e-6) return;
    quad(pol(r0, a0, y0), pol(r0, a0, y1), pol(r1, a0, y1), pol(r1, a0, y0), col, { emit: o.emit });
    quad(pol(r0, a1, y0), pol(r0, a1, y1), pol(r1, a1, y1), pol(r1, a1, y0), col, { emit: o.emit, flip: true });
  };

  // box stands on y0 with its middle at (x, z), turned by angle a: w along a, d across it. stand leaves out its underside.

  const box = (x, z, y0, y1, w, d, a, col, o = {}) => {
    const c = Math.cos(a), s = Math.sin(a), at = (u, v, y) => [x + c * u * w / 2 - s * v * d / 2, y, z + s * u * w / 2 + c * v * d / 2];
    const Q = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (let i = 0; i < 4; i++) { const p = Q[i], q = Q[(i + 1) % 4]; quad(at(...q, y0), at(...p, y0), at(...p, y1), at(...q, y1), col, { emit: o.emit }); }
    quad(at(-1, 1, y1), at(1, 1, y1), at(1, -1, y1), at(-1, -1, y1), col, { emit: o.emit });
    if (!o.stand) quad(at(-1, -1, y0), at(1, -1, y0), at(1, 1, y0), at(-1, 1, y0), col, { emit: o.emit });
  };

  // tube joins a list of points with a bar of so many sides.

  const X = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], N = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
  const tube = (pts, rad, sides, col, o = {}) => {
    let last = null;
    pts.forEach((p, i) => {
      const f = pts[Math.max(0, i - 1)], g = pts[Math.min(pts.length - 1, i + 1)], t = N([g[0] - f[0], g[1] - f[1], g[2] - f[2]]);
      const u = N(X(t, Math.abs(t[1]) > .9 ? [1, 0, 0] : [0, 1, 0])), v = X(t, u), now = [];
      for (let k = 0; k < sides; k++) { const h = (k + .5) / sides * TAU, c = Math.cos(h) * rad, s = Math.sin(h) * rad; now.push([0, 1, 2].map(j => p[j] + u[j] * c + v[j] * s)); }
      if (last) for (let k = 0; k < sides; k++) { const j = (k + 1) % sides; quad(last[k], last[j], now[j], now[k], col, { emit: o.emit }); }
      last = now;
    });
  };

  // level is a flat four-cornered plate that faces up, or down, whichever way its corners run.

  const level = (a, b, c, d, col, o = {}) => quad(a, b, c, d, col, { ...o, flip: ((b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) < 0) !== !!o.down });

  // drum is an upright cylinder with a lid.

  const drum = (x, z, y0, y1, r, sides, col, o = {}) => {
    const at = (k, y) => [x + Math.cos(k / sides * TAU) * r, y, z + Math.sin(k / sides * TAU) * r];
    for (let k = 0; k < sides; k++) {
      quad(at(k + 1, y0), at(k, y0), at(k, y1), at(k + 1, y1), col, { emit: o.emit });
      if (!o.open) quad([x, y1, z], at(k + 1, y1), at(k, y1), [x, y1, z], col, { emit: o.emit });
    }
  };
  return {
    quad, level, wall, ring, arc, box, tube, drum, pol, count: () => n / 3,
    geometry(THREE) {
      const g = new THREE.BufferGeometry();
      for (const [name, a, k] of [['position', P, 3], ['color', C, 3], ['uv', T, 2]]) g.setAttribute(name, new THREE.BufferAttribute(a.slice(0, n * k), k));
      return g;
    },
  };
}
