// The loops' terminal, 14 m below ground, where the Grand Loop and the Center Loop stop inside the Root. It is a low hall
// that bends round the foot of the well. A wide mouth opens to the well, and a raised walk leads from there to the glass
// lifts (gate.js). All of it is INVENTED. The engine lays the tracks, tunnels.js the tunnels up to the wall.

import { HALL, ROUTES, STATIONS } from '../../../../engine/transport.js';
import { BACK, CELLAR, MOUTH, PIT, WALK, WAY, turn } from './frame.js';
import { AD_KINDS, AT, SHOP_KINDS, SIGN_KINDS, cell } from './atlas.js';
import { sign } from './gate.js';

const DARK = [.1, .105, .125], STEEL = [.24, .25, .29], STONE = [.3, .265, .23], LIGHT = [1.15, 1, .8], CYAN = [.25, 1, 1.6], YELLOW = [.95, .55, .05], GLASS = [.08, .16, .2];
const deg = d => d * Math.PI / 180;

// The platforms are PLAT meters long each way from the stop's middle, from NEAR to FAR beside the track. PASS is the angle of
// the footbridge and OVER its height, which leaves the trains 1.5 m.

const PLAT = 32, NEAR = 3.4, FAR = 9.4, PASS = deg(158), OVER = -8.4;

// openings are the places where the tracks come through the wall, from tunnels.js: a middle p, a direction t, its normal n and
// half a width hw. The y of p is a world height.

export function loops(K, glass, r, openings) {
  const { r: WALL, top: TOP, a0: A0, a1: A1 } = CELLAR, { pol } = K, off = [HALL.x, HALL.z];
  const stops = ['Grand Loop', 'Center Loop'].map(name => {
    const R = ROUTES.find(R => R.lap && R.name === name), st = STATIONS.find(s => s.route === R && s.name === 'The Beanstalk');
    if (!st) return null;
    const at = d => R.curve.getPointAt((((st.s + d) / R.len) % 1 + 1) % 1);
    const frame = d => { const p = at(d), f = at(d + 1), g = at(d - 1), L = Math.hypot(f.x - g.x, f.z - g.z), t = [(f.x - g.x) / L, (f.z - g.z) / L]; return { x: p.x - off[0], z: p.z - off[1], t, n: [-t[1], t[0]] }; };

    // The Grand Loop's platform lies toward the tether and the Center Loop's away from it.

    const m = frame(0), side = Math.sign(m.n[0] * m.x + m.n[1] * m.z) * (name === 'Grand Loop' ? -1 : 1);
    return { name, side, frame, pt: (d, lat, y) => { const f = frame(d); return [f.x + f.n[0] * lat * side, y, f.z + f.n[1] * lat * side]; } };
  }).filter(Boolean);
  if (stops.length < 2 || !openings.length) return;
  const [grand, centre] = stops, polar = p => [Math.hypot(p[0], p[2]), Math.atan2(p[2], p[0])];
  const through = (a, pad = .6) => openings.some(c => { const [x, , z] = pol(WALL, a, 0), dx = x - c.p.x, dz = z - c.p.z; return Math.abs(dx * c.n.x + dz * c.n.z) < c.hw + pad && Math.abs(dx * c.t.x + dz * c.t.z) < 22; });
  const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

  // ---------- floors ----------
  // The track bed lies level with the well's floor. The platforms and the concourse stand 1.3 m over it.

  for (let q = BACK; q < WALL; q += 53 / 6) K.ring(A0, A1, q, q + 53 / 6, PIT, 40, [.13, .13, .14]);
  for (const S of stops) {
    const grandSide = S === grand;
    for (let d = -PLAT - 8; d < PLAT + 8; d += 2) {
      const flat = Math.abs(d + 1) < PLAT, e0 = S.pt(d, flat ? NEAR : FAR, WALK), e1 = S.pt(d + 2, flat ? NEAR : FAR, WALK), rim = p => { const [, a] = polar(p); return pol(grandSide ? BACK : WALL, a, WALK); };
      const f0 = rim(S.pt(d, FAR, 0)), f1 = rim(S.pt(d + 2, FAR, 0)), N = 7;
      for (let k = 0; k < N; k++) { const s = .86 + .28 * r(); K.level(mix(e0, f0, k / N), mix(e1, f1, k / N), mix(e1, f1, (k + 1) / N), mix(e0, f0, (k + 1) / N), STONE.map(v => v * s)); }
      const face = (y0, y1, c, o = {}) => { const a = (p, y) => [p[0], y, p[2]]; for (const flip of [false, true]) K.quad(a(e0, y0), a(e1, y0), a(e1, y1), a(e0, y1), c, { ...o, flip }); };
      face(PIT, WALK, [.3, .3, .32]);
      if (!flat) continue;
      const line = (a, b, y, c, o) => K.level(S.pt(d, a, y), S.pt(d + 2, a, y), S.pt(d + 2, b, y), S.pt(d, b, y), c, o);
      line(NEAR, NEAR + .3, WALK + .02, [.75, .72, .66]); line(NEAR + .55, NEAR + .95, WALK + .02, YELLOW.map(v => v * .8));
      face(WALK - .2, WALK - .08, CYAN.map(v => v * .6), { emit: true });
    }

    // The ends of the raised floor close down to the track bed.

    for (const d of [-PLAT, PLAT]) for (const [a, b] of [[NEAR, FAR]]) for (const flip of [false, true]) K.quad(S.pt(d, a, PIT), S.pt(d, b, PIT), S.pt(d, b, WALK), S.pt(d, a, WALK), [.3, .3, .32], { flip });
    for (const d of [-PLAT - 8, PLAT + 8]) { const e = S.pt(d, FAR, 0), [, a] = polar(e), f = pol(grandSide ? BACK : WALL, a, 0); for (const flip of [false, true]) { K.quad([e[0], PIT, e[2]], [f[0], PIT, f[2]], [f[0], WALK, f[2]], [e[0], WALK, e[2]], [.3, .3, .32], { flip }); } glass.quad([e[0], WALK, e[2]], [f[0], WALK, f[2]], [f[0], WALK + 1.1, f[2]], [e[0], WALK + 1.1, e[2]], GLASS, { emit: true }); K.tube([[e[0], WALK + 1.12, e[2]], [f[0], WALK + 1.12, f[2]]], .06, 5, [.6, .62, .66]); }
  }

  // ---------- ceiling ----------
  // Beams run out from the well. Every second one carries a line of light, and a band of lit panels follows each platform.

  for (let q = BACK; q < WALL; q += 53 / 5) K.ring(A0, A1, q, q + 53 / 5, TOP, 40, [.16, .165, .19], { down: true });
  for (let a = A0 + deg(1), k = 0; a < A1; a += deg(3.5), k++) for (let q = BACK; q < WALL - 1; q += 53 / 4) {
    const c = pol(q + 53 / 8, a, 0); K.box(c[0], c[2], TOP - 1.05, TOP, 53 / 4, .55, a, STEEL);
    if (k % 2) K.box(c[0], c[2], TOP - 1.12, TOP - 1.05, 53 / 4 - 1.2, .16, a, LIGHT.map(v => v * .75), { emit: true });
  }
  for (const S of stops) for (let d = -36; d < 36; d += 4) {
    const q = (y, o = 0) => [S.pt(d + .25 - o, 5.2 - o, y), S.pt(d + 3.75 + o, 5.2 - o, y), S.pt(d + 3.75 + o, 7.8 + o, y), S.pt(d + .25 - o, 7.8 + o, y)];
    K.level(...q(TOP - 1.3), [.72, .64, .52], { emit: true, down: true }); K.level(...q(TOP - 1.24, .16), DARK, { down: true });
  }

  // ---------- walls ----------

  for (const [a, b] of [[A0, MOUTH.a - MOUTH.half], [MOUTH.a + MOUTH.half, A1]]) K.wall(a, b, BACK + .25, BACK + .25, PIT, TOP, Math.ceil((b - a) * 24), STEEL, { out: true });
  K.wall(MOUTH.a - MOUTH.half, MOUTH.a + MOUTH.half, BACK + .25, BACK + .25, -4.4, TOP, 6, STEEL, { out: true });
  for (const s of [-1, 1]) {
    const a = MOUTH.a + s * MOUTH.half, p = pol(BACK, a, 0); K.box(p[0], p[2], PIT, -4.3, 1.6, 1.2, a, STEEL, { stand: true });
    const q = pol(BACK + .85, a - s * .012, 0); K.box(q[0], q[2], WALK, -4.5, .12, .3, a, LIGHT, { emit: true });
    const e = pol(BACK, MOUTH.a + s * Math.asin((WAY + .1) / BACK), 0), f = pol(BACK, a, 0);
    glass.quad([e[0], WALK, e[2]], [f[0], WALK, f[2]], [f[0], WALK + 1.1, f[2]], [e[0], WALK + 1.1, e[2]], GLASS, { emit: true }); K.tube([[e[0], WALK + 1.12, e[2]], [f[0], WALK + 1.12, f[2]]], .06, 5, [.6, .62, .66]);
  }
  K.wall(MOUTH.a - MOUTH.half, MOUTH.a + MOUTH.half, BACK + .4, BACK + .4, -4.5, -4.35, 6, LIGHT, { out: true, emit: true });

  // Shop fronts line the well's side, with a sign over each.

  for (const [a, b] of [[MOUTH.a + MOUTH.half + .05, deg(170)], [deg(102), MOUTH.a - MOUTH.half - .05]]) {
    const n = Math.floor((b - a) * BACK / 6.2), D = (b - a) / n, R = BACK + .33;
    for (let k = 0; k < n; k++) {
      const m = a + (k + .5) * D, w = 2.6 / R, v = .8 + r() * .45, g = Math.min(D * .4, 2 / R);
      K.wall(m - w, m + w, R, R, WALK + .15, WALK + 4.2, 2, [v, v, v], { out: true, emit: true, uv: cell('shop', Math.floor(r() * SHOP_KINDS)) });
      K.wall(m - g, m + g, R + .12, R + .12, WALK + 4.75, WALK + 4.75 + g * R / 2, 2, [1.4, 1.4, 1.4], { out: true, emit: true, uv: cell('sign', Math.floor(r() * SIGN_KINDS)) });
      K.arc(m - w - .01, m + w + .01, R, R + 1.1, WALK + 4.3, WALK + 4.5, 2, DARK);
      const p = pol(R + .15, m + D / 2, 0); K.box(p[0], p[2], WALK, TOP, .5, .5, m, STEEL, { stand: true });
    }
  }

  // The outer wall is open where the tracks come in. Adverts and lit niches take turns along it.

  const N = 200, D = (A1 - A0) / N;
  for (let k = 0; k < N; k++) if (!through(A0 + (k + .5) * D)) K.wall(A0 + k * D, A0 + (k + 1) * D, WALL, WALL, PIT, TOP, 1, [.2, .2, .23]);

  // A steel collar holds the tunnels in each opening. It stands 8 m deep on both sides of the wall.

  for (const c of openings) {
    const a = Math.atan2(c.n.z, c.n.x), hi = PIT + .3 + 6;
    for (const s of [-1, 1]) for (const e of [-6, 0, 6]) K.box(c.p.x + c.n.x * s * (c.hw + 9 + e), c.p.z + c.n.z * s * (c.hw + 9 + e), PIT, TOP, 6, 16, a, [.2, .2, .23], { stand: true });
    K.box(c.p.x, c.p.z, hi, TOP, 2 * c.hw, 16, a, [.2, .2, .23]);
  }
  for (let a = A0 + deg(4), k = 0; a < A1 - deg(3); a += deg(6), k++) {
    if (through(a, 7)) continue;
    const ad = k % 2, w = (ad ? 7 : 4.6) / 2 / WALL, y = WALK + (ad ? 4.2 : 1.1), h = ad ? 3.5 : 4.6, v = ad ? 1.15 : .85;
    K.wall(a - w, a + w, WALL - .16, WALL - .16, y, y + h, 2, [v, v, v], { emit: true, uv: ad ? cell('ad', (k >> 1) % AD_KINDS) : cell('shop', k % SHOP_KINDS) });
    K.arc(a - w - .004, a + w + .004, WALL - .3, WALL, y - .25, y, 2, STEEL); K.arc(a - w - .004, a + w + .004, WALL - .3, WALL, y + h, y + h + .25, 2, STEEL);
    const p = pol(WALL - .3, a + deg(3), 0); K.box(p[0], p[2], PIT, TOP, .8, 1.1, a + deg(3), STEEL, { stand: true });
  }
  for (const [a, flip] of [[A0, false], [A1, true]]) for (let q = BACK; q < WALL - 1; q += 53 / 6) {
    const P = (s, y) => pol(s, a, y); K.quad(P(q, PIT), P(q + 53 / 6, PIT), P(q + 53 / 6, TOP), P(q, TOP), [.2, .2, .23], { flip });
    const e = a + (flip ? -1 : 1) * .0012, m = q + 53 / 12, E = (s, y) => pol(s, e, y); K.quad(E(m - .1, WALK), E(m + .1, WALK), E(m + .1, TOP - 1.4), E(m - .1, TOP - 1.4), LIGHT.map(v => v * .7), { emit: true, flip });
  }

  // ---------- columns and signs ----------

  const column = (x, z, a) => {
    K.box(x, z, WALK, TOP, 1.1, 1.1, a, STEEL, { stand: true }); K.box(x, z, WALK + 1.2, WALK + 1.6, 1.16, 1.16, a, YELLOW);
    for (const s of [0, 1, 2, 3]) { const b = a + s * Math.PI / 2; K.box(x + Math.cos(b) * .56, z + Math.sin(b) * .56, WALK + 2.1, TOP - 2.6, .08, .62, b, [.8, .72, .58], { emit: true }); }
  };
  for (const S of stops) {
    const lat = S === grand ? 11.2 : 10.6;
    for (const d of [-28, -14, 14, 28]) { const p = S.pt(d, lat, 0), f = S.frame(d); if (Math.abs(turn(polar(p)[1] - PASS)) > .07) column(p[0], p[2], Math.atan2(f.t[1], f.t[0])); }

    // Two boards hang over each platform, across the walk, and two more face the train.

    const way = cell('way', AT[S.name.toUpperCase()]), name = cell('way', AT['THE BEANSTALK']);
    for (const d of [-21, 21]) {
      const p = S.pt(d, 6.4, WALK + 5.4), f = S.frame(d);
      for (const s of [-1, 1]) sign(K, [p[0] + f.t[0] * .16 * s, p[1], p[2] + f.t[1] * .16 * s], [f.t[0] * s, f.t[1] * s], 5.2, way);
      K.box(p[0], p[2], p[1] - .08, p[1] + .73, .26, 5.4, Math.atan2(f.t[1], f.t[0]), DARK);
      for (const s of [-1, 1]) { const h = S.pt(d, 6.4 + 2 * s, 0); K.box(h[0], h[2], p[1] + .7, TOP - 1, .08, .08, 0, STEEL); }
    }
    for (const d of [-7, 7]) { const p = S.pt(d, FAR + .3, WALK + 4.9), f = S.frame(d), n = [-f.n[0] * S.side, -f.n[1] * S.side]; for (const s of [-1, 1]) sign(K, [p[0] + n[0] * .12 * s, p[1], p[2] + n[1] * .12 * s], [n[0] * s, n[1] * s], 7, name); K.box(p[0], p[2], p[1] - .1, p[1] + .98, .18, 7.2, Math.atan2(n[1], n[0]), DARK); for (const s of [-1, 1]) { const h = S.pt(d + s * 3, FAR + .3, 0); K.box(h[0], h[2], p[1] + .9, TOP, .1, .1, 0, STEEL); } }
  }
  const o = pol(BACK + .55, MOUTH.a, 0); sign(K, [o[0], -4.1, o[2]], [Math.cos(MOUTH.a), Math.sin(MOUTH.a)], 11, cell('way', AT['LIFTS TO THE PODS']), 1.4);

  // Benches stand back to back along the concourse.

  for (const d of [-22, -8, 8, 22]) for (const S of stops) { const p = S.pt(d, FAR + (S === grand ? 3.4 : .9), 0), f = S.frame(d); if (Math.abs(turn(polar(p)[1] - PASS)) < .1) continue; K.box(p[0], p[2], WALK + .4, WALK + .55, 4, 1, Math.atan2(f.t[1], f.t[0]), [.4, .27, .16]); K.box(p[0], p[2], WALK, WALK + .4, 3, .5, Math.atan2(f.t[1], f.t[0]), DARK, { stand: true }); }

  // ---------- the footbridge ----------
  // It leads from the concourse over both tracks to the Center Loop's platform.

  const w = 1.9, u = [Math.cos(PASS), Math.sin(PASS)], v = [-u[1], u[0]], at = (q, s, y) => [u[0] * q + v[0] * s, y, u[1] * q + v[1] * s], END = 97.6;
  const rail = (a, b) => { glass.quad(a, b, [b[0], b[1] + 1.1, b[2]], [a[0], a[1] + 1.1, a[2]], GLASS, { emit: true }); K.tube([[a[0], a[1] + 1.12, a[2]], [b[0], b[1] + 1.12, b[2]]], .06, 5, [.6, .62, .66]); };
  const stairs = (a, b, side) => {
    const n = 12;
    for (let k = 0; k < n; k++) { const p = mix(a, b, (k + .5) / n), y = WALK + (OVER - WALK) * (k + 1) / n, L = Math.hypot(b[0] - a[0], b[2] - a[2]) / n, h = Math.atan2(b[2] - a[2], b[0] - a[0]); K.box(p[0], p[2], y - .42, y, L * 1.02, 2 * w, h, STONE); K.box(p[0], p[2], y - .06, y - .02, L * 1.04, 2 * w + .02, h, [.8, .65, .42], { emit: true }); }
    for (const s of [-1, 1]) { const o = [side[0] * w * s, 0, side[1] * w * s]; rail([a[0] + o[0], WALK, a[2] + o[2]], [b[0] + o[0], OVER, b[2] + o[2]]); }
  };
  const foot = 57.4, head = 66.4;
  stairs(at(foot, 0, WALK), at(head, 0, OVER), v);
  for (let q = head; q < END; q += (END - head) / 6) { const c = at(q + (END - head) / 12, 0, 0); K.box(c[0], c[2], OVER - .5, OVER, (END - head) / 6, 2 * w, PASS, STONE); }
  for (const s of [-1, 1]) { K.tube([at(head, s * (w + .02), OVER - .25), at(END, s * (w + .02), OVER - .25)], .09, 4, LIGHT, { emit: true }); if (s > 0) rail(at(head, w, OVER), at(END, w, OVER)); }
  const turnAt = END - 2 * w; rail(at(head, -w, OVER), at(turnAt, -w, OVER)); rail(at(END, w, OVER), at(END, -w, OVER));
  const m = (turnAt + END) / 2, a = at(m, -w, OVER), b = at(m, -w - 9, WALK);
  stairs(b, a, u);
  for (const q of [head + .6, m]) { const c = at(q, 0, 0); for (const s of [-1.3, 1.3]) K.box(c[0] + v[0] * s, c[2] + v[1] * s, WALK, OVER - .5, .4, .4, PASS, STEEL, { stand: true }); }
  const g = at(head - 1, 0, OVER + 3.1); for (const s of [-1, 1]) sign(K, [g[0] + u[0] * .1 * s, g[1], g[2] + u[1] * .1 * s], [u[0] * s, u[1] * s], 4.4, cell('way', s < 0 ? AT['CENTER LOOP'] : AT['LIFTS TO THE PODS']));
}
