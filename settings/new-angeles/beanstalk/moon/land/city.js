// The colony between the landmarks: tube-lev lines, satellite dome clusters, gravel groundroads, conveyor beds, pads,
// masts, solar fields and old foundations, and the traffic on and over them. The lines follow HEINLEIN.md's Layout.
// Routes between the stations, cluster sites and all shapes are INVENTED.

import * as THREE from 'three';
import { SITES } from '../layout.js';

export const site = { x: 0, z: 0, accent: 0x9fdcff };

const { PI, abs, sin, cos, hypot, min, max, round, floor, ceil, exp, sqrt } = Math, D = PI / 180, TAU = PI * 2;
const sat = v => min(1, max(0, v)), mix = (a, b, k) => a + (b - a) * k;

// ---------- where the lines end ----------

// Each end is [x, z, height of the tube's center over the ground]. They meet the stations the landmarks built.

const S = SITES, toward = (a, b, r) => { const L = hypot(b.x - a.x, b.z - a.z); return [a.x + (b.x - a.x) / L * r, a.z + (b.z - a.z) / L * r]; };
const polar = (s, deg, r) => [s.x + sin(deg * D) * r, s.z - cos(deg * D) * r];
const turned = (x, z, dx, dz, a, b) => { const L = hypot(dx, dz), fx = dx / L, fz = dz / L; return [x + fz * a + fx * b, z - fx * a + fz * b]; };
const U = [.9306, .3662], fmEnd = (k, dx, dz) => { const L = hypot(dx, dz), v = 30 * sin(k * 3.1) * (1 - .35), x = S.framauro.x + U[0] * 214 * k - U[1] * v, z = S.framauro.z + U[1] * 214 * k + U[0] * v; return [x + dx / L * 63, z + dz / L * 63, 4.6]; };
const SHIELD = { x: S.sprawl.starshield[0], z: S.sprawl.starshield[1] }, STOP = { x: S['melange-se'].station[0], z: S['melange-se'].station[1] };
const deck = (s, a, b, to) => { const [x, z] = turned(s.x, s.z, SHIELD.x - S.sprawl.x, SHIELD.z - S.sprawl.z, a, b); return [...toward({ x, z }, to, 24), 5]; };
const dock = (deg, to) => { const [x, z] = polar(S.docklands, deg, 1385); return [...toward({ x, z }, to, 24), 5]; };

const ENDS = {
  lunaKaguya: [...toward(S.lunacent, S.kaguya, 802), 4.6], lunaDocks: [...toward(S.lunacent, S.framauro, 802), 4.6], lunaMelange: [...toward(S.lunacent, S.hbrd, 802), 4.6],
  lunaSun: [...toward(S.lunacent, S.sunwoods, 802), 3.4], lunaArena: [...toward(S.lunacent, S.arena, 802), 3.4], lunaHarriman: [...toward(S.lunacent, S.harriman, 802), 3.4],
  arena: [S.arena.x + 210.6, S.arena.z + 113.6, 5], sunwoods: [S.sunwoods.x + 402.6, S.sunwoods.z - 129, 5],
  hbSouth: [S.hbrd.x + sin(.4) * 445, S.hbrd.z + cos(.4) * 445, 4.4], hbEast: [S.hbrd.x + sin(2.03) * 445, S.hbrd.z + cos(2.03) * 445, 4.4],
  portNorth: [...polar(S.kaguya, .8, 2015), 7], portWest: [...polar(S.kaguya, 289.9, 2015), 7], portEast: [...polar(S.kaguya, 123.3, 2015), 7],
  sunEast: [S.bluesun.x + cos(20 * D) * 498, S.bluesun.z + sin(20 * D) * 498, 4.4], sunWest: [S.bluesun.x + cos(163 * D) * 498, S.bluesun.z + sin(163 * D) * 498, 4.4],
  jinEast: [...toward(S.jinteki, S.bluesun, 376), 9.4], jinSouth: [...toward(S.jinteki, S.tranquility, 401), 9.4], jinWest: [...toward(S.jinteki, S.tsuki, 376), 9.4],
  tranq: [...toward({ x: S.tranquility.x + 72, z: S.tranquility.z - 535 }, { x: S.tranquility.x + 72 + S.jinteki.x - S.tranquility.x, z: S.tranquility.z - 535 + S.jinteki.z - S.tranquility.z }, 31), 9.4],
  tsuki: [...toward(S.tsuki, S.jinteki, 283), 9.4],
  fmEast: fmEnd(1, 4025, 1700), fmWest: fmEnd(-1, -2925, -1050),
  docksEast: dock(109.7, S.framauro), docksSouth: dock(211.4, S.sprawl),
  sprawlNorth: deck(S.sprawl, -14, -482, S.docklands), sprawlSouth: deck(S.sprawl, 52, 470, SHIELD),
  melange: [...toward({ x: polar(S.melange, 243, 676)[0], z: polar(S.melange, 243, 676)[1] }, S.hbrd, 20), 6],
  seGate: [...toward({ x: polar(S['melange-se'], 303, 2950)[0], z: polar(S['melange-se'], 303, 2950)[1] }, { x: 4400, z: 5000 }, 19), 6],
};
{ const [x, z] = turned(SHIELD.x, SHIELD.z, S.sprawl.x - SHIELD.x, S.sprawl.z - SHIELD.z, 58, 365); ENDS.shield = [...toward({ x, z }, S.sprawl, 24), 5]; }
const E = ENDS, xz = e => [e[0], e[1]];

// The foot of Mons Wolff's cable car: d meters across the slope, r down from the summit.

const foot = (d, r) => [S.monswolff.x + sin(.39) * r + cos(.39) * d, S.monswolff.z + cos(.39) * r - sin(.39) * d];

// Junctions, where a branch leaves a line, and the ends of the spurs.

const JUNCTION = { north: [1420, -4650], sea: [4760, 5170], west: [-6260, -1870] };
const OUT = { lovell: [9560, -4060], wolff: foot(-4, 2416), agarum: [13120, 1380], tycho: [1000, 13955], club: [10166, 10184], clarke: [-13199, -4500], stopEast: [STOP.x + 640, STOP.z + 540], stopWest: [STOP.x - 430, STOP.z + 300], xian: [-11652, 6208], leon: [-9572, -10046] };

// Every line: its points, the height of its two ends, cars per train, and the stretches (shares of the length) that run
// between lit banks. dead lines are dark and broken. twin is meters between trains, more on the long spurs.

const LINES = [
  { name: 'port', pts: [xz(E.lunaKaguya), [2595, -300], [2680, 700], xz(E.portNorth)], ends: [E.lunaKaguya[2], 7], cars: 5, twin: 900, cut: [[.3, .52]] },
  { name: 'docks', pts: [xz(E.lunaDocks), [1180, -2010], [300, -2420], xz(E.fmEast)], ends: [4.6, 4.6], cars: 4, twin: 1100, cut: [[.56, .74]] },
  { name: 'docks2', pts: [xz(E.fmWest), [-2350, -3620], xz(E.docksEast)], ends: [4.6, 5], cars: 4, twin: 1100 },
  { name: 'sprawl', pts: [xz(E.docksSouth), JUNCTION.west, xz(E.sprawlNorth)], ends: [5, 5], cars: 3, twin: 1200, poor: true },
  { name: 'shield', pts: [xz(E.sprawlSouth), xz(E.shield)], ends: [5, 5], cars: 2, twin: 900, poor: true },
  { name: 'labs', pts: [xz(E.lunaMelange), [1960, -3350], JUNCTION.north, [820, -5700], xz(E.hbSouth)], ends: [4.6, 4.4], cars: 4, twin: 1300, over: [[2245, -2360, 9]], cut: [[.62, .8]] },
  { name: 'melange', pts: [xz(E.hbEast), [1900, -7300], [4100, -8900], xz(E.melange)], ends: [4.4, 6], cars: 4, twin: 1700, cut: [[.4, .55]] },
  { name: 'sun', pts: [xz(E.lunaSun), [1560, -830], xz(E.sunwoods)], ends: [3.4, 5], cars: 2, twin: 900 },
  { name: 'arena', pts: [xz(E.arena), [1640, -2110], xz(E.lunaArena)], ends: [5, 3.4], cars: 2, twin: 900 },
  { name: 'power', pts: [xz(E.portWest), xz(E.sunEast)], ends: [7, 4.4], cars: 3, twin: 900 },
  { name: 'garden', pts: [xz(E.sunWest), [-1450, 2960], [-2250, 3150], xz(E.jinEast)], ends: [4.4, 9.4], cars: 3, twin: 1100 },
  { name: 'home', pts: [xz(E.jinSouth), [-3240, 4500], [-3230, 6000], xz(E.tranq)], ends: [9.4, 9.4], cars: 4, twin: 1100, cut: [[.4, .66]] },
  { name: 'temple', pts: [xz(E.jinWest), [-4700, 3700], xz(E.tsuki)], ends: [9.4, 9.4], cars: 2, twin: 1200 },
  { name: 'fields', pts: [xz(E.portEast), JUNCTION.sea, xz(E.seGate)], ends: [7, 6], cars: 3, twin: 1200, cut: [[.12, .3]] },
  { name: 'lovell', pts: [JUNCTION.north, [2650, -5000], [3750, -5620], [5000, -5450], [7300, -4500], OUT.lovell], ends: [11, 9], cars: 2, twin: 3600, far: true },
  { name: 'wolff', pts: [[820, -5700], [-300, -5950], [-1500, -7900], [-4300, -10700], [-4500, -12000], [-3000, -12800], foot(-560, 2490), foot(-130, 2426), OUT.wolff], ends: [11, 5], cars: 2, twin: 5200, far: true },
  { name: 'club', pts: [OUT.stopEast, [7850, 10440], [8850, 10180], [9480, 9790], [9860, 9890], OUT.club], ends: [9, 5.6], cars: 2, twin: 3200, far: true },
  { name: 'tycho', pts: [OUT.stopWest, [4600, 11100], [2500, 12400], [1100, 13350], OUT.tycho], ends: [9, 5.6], cars: 2, twin: 3600, far: true },
  { name: 'clarke', pts: [JUNCTION.west, [-7900, -2500], [-10300, -3450], [-12300, -4440], OUT.clarke], ends: [11, 5.6], cars: 2, twin: 3600, far: true },
  { name: 'agarum', pts: [JUNCTION.sea, [5700, 4000], [7600, 3150], [10000, 2650], [11900, 1700], OUT.agarum], ends: [11, 9], cars: 1, twin: 9000, far: true, guard: true },
  { name: 'xiangong', pts: [[-6470, 4440], [-8300, 5600], [-10400, 6120], OUT.xian], ends: [5, 5], dead: true, far: true },
  { name: 'leonovsk', pts: [[-5400, -5440], [-6900, -7600], OUT.leon], ends: [5, 5], dead: true, far: true },
  { name: 'ruins', pts: [[-4440, 7990], [-5700, 8250], [S.ruins.x + cos(-22 * D) * 394, S.ruins.z + sin(-22 * D) * 394]], ends: [5, 6], dead: true, far: true },
];

// Gravel groundroads and conveyor beds, from point to point. rough roads have no lamps.

const ROADS = [
  { pts: [[-3650, 3690], [-3740, 3200], [-3420, 2500], [-3340, 1300], [-1900, 1500], [-300, 1650], [700, 700], [1500, 60], [2050, -640]] },
  { pts: [[2760, -640], [2900, 300], [2830, 1200], [2760, 1800]] },
  { pts: [[3420, -1500], [3880, -2100], [3820, -3900], [4160, -5100], [4240, -5630]] },
  { pts: [[4480, -6370], [5000, -7300], [5700, -8450], [5950, -8900]] },
  { pts: [[1880, -1140], [600, -1240], [-1300, -1050], [-3300, -900], [-5200, -150], [-6380, -60]] },
  { pts: [[-7750, 1930], [-7300, 2900], [-6500, 3700], [-6330, 4010]] },
  { pts: [[-1560, -3480], [-2300, -3950], [-2960, -4080]] },
  { pts: [[-4400, 8080], [-5600, 8800], [-7340, 9560]], rough: true },
  { pts: [[STOP.x + 400, STOP.z + 440], [7600, 11050], [9300, 10900], [10010, 10900]], rough: true },
];
const BELTS = [[[5980, -8880], [5350, -7300], [5250, -4700], [5380, -2600], [4700, -900], [4420, 900], [4120, 2360]], [[5760, 4860], [5100, 4350], [4570, 4150]]];

export default function build(K) {
  const { V, HUE, P, at, rnd, group, quality, face } = K, low = quality === 'low', M4 = THREE.Matrix4;
  const span = (a, b) => a + rnd() * (b - a), pick = a => a[floor(rnd() * a.length)];
  const LINE = 0x9fdcff, WARM = [1, .72, .42], COOL = [.62, .84, 1], R = 4.8;

  // ---------- paths ----------

  // Rounds the corners of a line of points.

  const curve = (pts, step) => {
    if (pts.length === 2) { const n = max(1, round(hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]) / step)); return Array.from({ length: n + 1 }, (_, i) => [mix(pts[0][0], pts[1][0], i / n), mix(pts[0][1], pts[1][1], i / n)]); }
    const c = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new V(x, 0, z)), false, 'centripetal'), L = c.getLength();
    c.arcLengthDivisions = max(200, round(L / 10)); c.updateArcLengths();
    return c.getSpacedPoints(max(2, round(L / step))).map(p => [p.x, p.z]);
  };

  // A path with a height for each point. The line bridges hollows narrower than reach meters and then smooths out, so it
  // crosses small craters on tall legs. rise(u, x, z) is the height over that line. ends pins both ends to the stations.

  function path(pts, step, rise, { reach = 0, ends = null } = {}) {
    const out = curve(pts, step), n = out.length, g = out.map(([x, z]) => at(x, z)), W = round(reach / step), X = new Float32Array(n), Y = new Float32Array(n), Z = new Float32Array(n), Sm = new Float32Array(n), G = new Float32Array(n);
    const win = (a, w, f) => a.map((_, i) => { let v = a[i]; for (let k = max(0, i - w); k <= min(n - 1, i + w); k++) v = f(v, a[k]); return v; });
    let y = W ? win(win(g, W, max), W, min) : g;
    for (let pass = 0; pass < (reach ? 3 : 0); pass++) y = y.map((_, i) => { let s = 0, w = 0; for (let k = -2; k <= 2; k++) { const j = min(n - 1, max(0, i + k)); s += y[j] * (3 - abs(k)); w += 3 - abs(k); } return s / w; });
    out.forEach(([x, z], i) => { X[i] = x; Z[i] = z; Sm[i] = i ? Sm[i - 1] + hypot(x - X[i - 1], z - Z[i - 1]) : 0; });
    const len = Sm[n - 1];
    out.forEach(([x, z], i) => {
      let v = max(y[i], g[i] - .5) + rise(Sm[i] / len, x, z);
      if (ends) for (const [e, s] of [[0, Sm[i]], [1, len - Sm[i]]]) { const k = sat(s / 170), q = k * k * (3 - 2 * k), foot = (e ? g[n - 1] : g[0]) + ends[e]; v = mix(max(foot, g[i] + min(ends[e], 4.4)), v, q); }
      Y[i] = v; G[i] = g[i];
    });
    return { X, Y, Z, S: Sm, G, n, len };
  }
  const sideOf = (p, i) => { const a = max(0, i - 1), b = min(p.n - 1, i + 1), x = p.X[b] - p.X[a], z = p.Z[b] - p.Z[a], L = hypot(x, z) || 1; return [-z / L, x / L]; };

  // Sweeps a cross section [side, height] along a path between two of its points. ground sets the height from the land.

  function sweep(p, sec, look, { from = 0, to = p.n - 1, ground = false } = {}, K_ = K) {
    const pos = [];
    let was = null;
    for (let i = from; i <= to; i++) {
      const [sx, sz] = sideOf(p, i), c = sec.map(([u, h]) => { const x = p.X[i] + sx * u, z = p.Z[i] + sz * u; return [x, (ground ? at(x, z) : p.Y[i]) + h, z]; });
      if (was) for (let k = 0; k + 1 < sec.length; k++) pos.push(...was[k], ...c[k], ...was[k + 1], ...was[k + 1], ...c[k], ...c[k + 1]);
      was = c;
    }
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    return K_ ? K_.add(g, look) : g;
  }
  const vec = (p, i, h = 0) => new V(p.X[i], p.Y[i] + h, p.Z[i]);

  // ---------- the tube-lev lines ----------

  const inCut = (l, u) => { for (const [a, b] of l.cut ?? []) { const e = 150 / l.len0; if (u > a && u < b) return sat(min(u - a, b - u) / e); } return 0; };
  const lines = LINES.map(l => {
    l.len0 = l.pts.slice(1).reduce((s, q, i) => s + hypot(q[0] - l.pts[i][0], q[1] - l.pts[i][1]), 0);
    const p = path(l.pts, l.far ? 48 : 36, (u, x, z) => { let h = mix(l.dead ? 6 : 11, 3.6, inCut(l, u)); for (const [a, b, up] of l.over ?? []) h += up * exp(-(((x - a) ** 2 + (z - b) ** 2) / 150 ** 2)); return h; }, { reach: l.dead ? 120 : 260, ends: l.ends });
    return Object.assign(p, { l });
  });

  // One clear tube for all lines. aT holds meters along the line, the turn round the tube, and 1 on a live line.

  const glass = { pos: [], nor: [], t: [], idx: [] }, pylons = [], SEG = 8;
  for (const p of lines) {
    const { l } = p;
    let base = -1;
    for (let i = 0; i < p.n; i++) {
      const torn = l.dead && (sin(p.S[i] * .013 + p.len) + sin(p.S[i] * .031) > .55), [sx, sz] = sideOf(p, i), start = glass.pos.length / 3;
      if (torn) { base = -1; if (rnd() < .3) { const x = p.X[i] + span(-7, 7), z = p.Z[i] + span(-7, 7); K.add(new THREE.CylinderGeometry(R, R, span(6, 14), 9, 1, true, 0, span(2, 4)).rotateX(PI / 2 + span(-.2, .2)).rotateY(span(0, 6)), { color: 0x77797a, kind: 5, at: [x, at(x, z) + 2, z] }); } }
      else {
        for (let k = 0; k <= SEG; k++) { const a = k / SEG * TAU, c = cos(a), s = sin(a); glass.pos.push(p.X[i] + sx * c * R, p.Y[i] + s * R, p.Z[i] + sz * c * R); glass.nor.push(sx * c, s, sz * c); glass.t.push(p.S[i], k / SEG, l.dead ? 0 : l.poor ? .8 : 1); }
        if (base >= 0) for (let k = 0; k < SEG; k++) { const a = base + k, b = start + k; glass.idx.push(a, b, a + 1, a + 1, b, b + 1); }
        base = start;
      }
      const h = p.Y[i] - p.G[i], cut = inCut(l, p.S[i] / p.len);
      if (i % (l.far && l.name !== 'wolff' ? 3 : 2) === 1 && i < p.n - 1 && h > 4.2 && cut < .5 && !(torn && rnd() < .5)) {
        pylons.push([p.X[i], p.G[i], p.Z[i], h, Math.atan2(sx, sz), torn]);

        // Tall ones, over the small craters, get a truss between the legs.

        if (h > 26 && !l.dead) { K.lattice(new V(p.X[i], p.G[i] - 1, p.Z[i]), vec(p, i, -3.6), { w: 7, r: .34, px: .8, color: 0x8d8f8e }); K.beacon(vec(p, i, -5), HUE.amber, { size: 1.4, mode: 'steady' }); }
      }
      if (!l.dead && h < 24 && i % (l.far ? 6 : 3) === 1) K.pool(p.X[i], p.Z[i], l.far ? 34 : 46, (l.far ? .16 : .26) * (l.poor ? .7 : 1), COOL);
    }

    // The guideway inside, the crown light on top, and the lit banks of the low stretches.

    sweep(p, [[-3.6, -2.7], [3.6, -2.7], [0, -3.9], [-3.6, -2.7]], { color: l.dead ? 0x55544f : 0x63686c, gloss: .4, kind: 0 });
    if (!l.dead) for (let i = 0; i + 1 < p.n; i++) {
      K.bar(vec(p, i, R + .15), vec(p, i + 1, R + .15), .28, { color: l.guard ? 0xff5a4a : l.poor ? 0xffc98a : LINE, glow: l.far ? 1.1 : 1.9, kind: 0, px: l.far ? .7 : 1.15, seg: 3, open: true });
    }
    for (const [a, b] of l.cut ?? []) {
      const from = ceil(a * p.n) + 2, to = floor(b * p.n) - 2;
      for (const s of [-1, 1]) {
        sweep(p, [[s * 24, -1], [s * 14, 4.4], [s * 10.6, 5.2]], { color: 0x6d6a64, kind: 3, gloss: 0 }, { from, to, ground: true });
        sweep(p, [[s * 10.6, 5.2], [s * 9.6, 5.2], [s * 9, -.6]], { color: HUE.crete, kind: 4, gloss: .1 }, { from, to, ground: true });
        for (let i = from; i < to; i++) { const [sx, sz] = sideOf(p, i), [tx, tz] = sideOf(p, i + 1), q = (j, x, z, h) => P(p.X[j] + x * s * 9.2, h, p.Z[j] + z * s * 9.2); K.bar(q(i, sx, sz, 3.9), q(i + 1, tx, tz, 3.9), .22, { color: HUE.amber, glow: 2, px: .9, seg: 3, open: true }); }
      }
      for (let i = from; i < to; i += 2) K.pool(p.X[i], p.Z[i], 46, .34, WARM);
    }

    // A portal at each end: a steel collar with a lit rim, so the tube has a mouth to dock.

    for (const [i, j] of [[0, 1], [p.n - 1, p.n - 2]]) {
      const a = vec(p, i), u = vec(p, j).sub(a).normalize(), q = k => a.clone().addScaledVector(u, k);
      K.bar(q(-1.6), q(4), R * 1.12, { color: l.dead ? 0x55544f : HUE.iron, kind: 2, gloss: .4, seg: 18, open: false });
      if (!l.dead) K.bar(q(4), q(4.7), R * 1.16, { color: LINE, glow: 1.6, seg: 18, open: true });
    }
  }
  const nearLine = (x, z) => { let d = 1e9, hit = null; for (const p of lines) for (let i = 0; i < p.n; i += 2) { const q = hypot(p.X[i] - x, p.Z[i] - z); if (q < d) { d = q; hit = [p, i]; } } return [d, ...(hit ?? [])]; };

  {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(glass.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(glass.nor, 3));
    g.setAttribute('aT', new THREE.Float32BufferAttribute(glass.t, 3));
    g.setIndex(glass.idx);
    const mat = K.lit(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .22, metalness: 0, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }), {
      key: 'levtube', head: 'varying vec3 vT; float hoop, clear_;', emit: `
        float lamps = .55 + .45 * cos(vT.y * 6.2832 - 1.5708), live = vT.z;
        totalEmissiveRadiance += mix(vec3(.42, .72, 1.), vec3(1., .74, .45), .25 + .5 * step(vT.z, .9)) * live * lamps * (1. - .8 * hoop) * mix(.03, .1, uNight) * uGlass;`,
    }), was = mat.onBeforeCompile;
    mat.onBeforeCompile = s => {
      was(s);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aT; varying vec3 vT;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvT = aT;');
      s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `
        {
          float px = max(fwidth(vT.x), 1e-4), d = abs(fract(vT.x / 12. + .5) - .5) * 12., big = step(abs(fract(vT.x / 72. + .5) - .5) * 72., 6.), w = mix(.35, .9, big);
          hoop = mix(1. - smoothstep(w, w + px, d), w / 6., smoothstep(2., 7., px));
          float pa = max(fwidth(vT.y), 1e-5), e = abs(fract(vT.y * 6.) - .5) / 6.;
          hoop = max(hoop, (1. - smoothstep(.0035, .0035 + pa, e)) * (1. - smoothstep(.004, .02, pa)));
          float f = pow(1. - abs(dot(normalize(vWN), normalize(cameraPosition - vWP))), 2.5);
          diffuseColor.rgb = mix(vec3(.2, .3, .36), vec3(.5, .52, .53), hoop) * mix(.45, 1., step(.1, vT.z));
          diffuseColor.a = mix(.07 + .4 * f, .95, hoop);
        }`);
    };
    const m = new THREE.Mesh(g, mat);
    m.renderOrder = 2;
    m.userData.noShadow = true;
    group.add(m);
  }

  // ---------- ground that is taken ----------

  const roads = ROADS.map(r => Object.assign(path(r.pts, 21, () => 0), { r })), belts = BELTS.map(b => path(b, 30, () => 9, { reach: 200 }));
  const walk = path([[3003, -2309], [2620, -2362], [2235, -2362], [1800, -2392], [1374, -2367]], 24, () => 2.6), taken = [];
  // Sites, Starshield, the Battleground and the launch track's bed.

  const inSite = (x, z, m) => { for (const k in S) { const s = S[k]; if (hypot(x - s.x, z - s.z) < s.r + m) return true; } return hypot(x - SHIELD.x, z - SHIELD.z) < 480 + m || (x > -6300 - m && x < -5000 + m && z > 5350 - m && z < 6600 + m) || (abs((z + 10950) - (x - 500) * .134) < 350 + m && x > -3900 && x < 5000); };
  const nearPath = (list, x, z, d, step) => list.some(p => { for (let i = 0; i < p.n; i += step) if (hypot(p.X[i] - x, p.Z[i] - z) < d) return true; return false; });
  const steep = (x, z, r) => { let a = 1e9, b = -1e9; for (let i = 0; i < 8; i++) { const h = at(x + cos(i / 8 * TAU) * r, z + sin(i / 8 * TAU) * r); a = min(a, h); b = max(b, h); } return b - a; };
  const free = (x, z, r, { line = r + 16, tilt = r * .2 } = {}) => !inSite(x, z, r + 20) && !taken.some(([a, b, q]) => hypot(a - x, b - z) < q + r) && !nearPath(lines, x, z, line, 1) && !nearPath(roads, x, z, r + 12, 2) && !nearPath(belts, x, z, r + 14, 1) && !nearPath([walk], x, z, r + 8, 1) && steep(x, z, r) < tilt;
  const claim = (x, z, r) => taken.push([x, z, r]);

  // ---------- details that show only near the camera ----------

  // One mesh for each square of ground, 3 km wide for what shows within 1.3 km and 5 km wide for what shows within 3.5.
  // detail(x, z, fill) and mid(x, z, fill) add shapes to the square of a point.

  const cells = new Map();
  const keep = (size, seen) => (x, z, fill) => { const k = `${size} ${floor(x / size)} ${floor(z / size)}`; if (!cells.has(k)) cells.set(k, { seen, list: [] }); cells.get(k).list.push({ x, z, fill }); };
  const detail = keep(3000, 1300), mid = keep(5000, 3500);

  // ---------- parts ----------

  // A frame at x, z turned by yaw: p(side, forward, height) is a point on level ground y.

  const frame = (x, z, yaw, y = at(x, z)) => { const f = [-sin(yaw), cos(yaw)], r = [cos(yaw), sin(yaw)]; return { yaw, y, p: (a, b, h = 0) => new V(x + r[0] * a + f[0] * b, y + h, z + r[1] * a + f[1] * b) }; };

  // A barrel-roofed module, w wide and l long, with ribs and a lit end.

  function barrel(x, z, yaw, w, l, { color = HUE.crete, kind = 4, win = .8, S_ = K } = {}) {
    const F = frame(x, z, yaw, at(x, z) - .5), g = new THREE.CylinderGeometry(w / 2, w / 2, l, 10, 1, false, -PI / 2, PI).rotateX(-PI / 2).scale(1, .8, 1).rotateY(-yaw), q = F.p(0, 0, w * .22);
    S_.add(g, { color, kind, gloss: .15, at: q });
    S_.box(x, F.y, z, w, w * .24, l, { color, kind, win, yaw });
    const e = F.p(0, l / 2 + .15, w * .16); S_.box(e.x, e.y, e.z, w * .5, w * .22, .3, { color: HUE.amber, glow: .9, yaw });
  }

  // A web of pale gantries over the ground, as round the domes in the book's art: long beams on legs that cross at odd
  // angles, with a crane rail and modules hung in them.

  function gantries(S_, x, z, yaw, w, l, { n = 9, color = 0xb9b7ae } = {}) {
    const F = frame(x, z, yaw), leg = (q, r = .5) => { const g = P(q.x, -1, q.z); if (q.y > g.y + 1) S_.bar(g, q, r, { color, seg: 4 }); };
    for (const [a, b, u, v] of [[-.24, -.2, .4, .5], [.22, .18, .42, .46]]) { const q = F.p(a * w, b * l); S_.box(q.x, at(q.x, q.z) - 1.4, q.z, u * w, 2.6, v * l, { color: 0x8b887f, kind: 2, yaw: yaw + a * .3 }); }
    for (let i = 0; i < n; i++) {
      const long = i % 3 !== 0, a = long ? span(-.5, .5) * w : -w / 2, b = long ? -l / 2 * span(.5, 1) : span(-.5, .5) * l, h = 7 + i % 3 * 3.2, s = span(-.35, .35), A = F.p(a, b, h), B = long ? F.p(a + s * w * .8, l / 2 * span(.5, 1), h) : F.p(w / 2, b + s * l * .5, h);
      A.y = max(A.y, at(A.x, A.z) + 4); B.y = max(B.y, at(B.x, B.z) + 4);
      S_.beam(A, B, 2.4, .9, { color, kind: 2, gloss: .25 });
      const L = A.distanceTo(B), m = max(1, round(L / 45));
      for (let k = 0; k <= m; k++) leg(A.clone().lerp(B, k / m));
      if (i % 2) for (let k = 1; k < 4; k++) { const q = A.clone().lerp(B, k / 4 + span(-.08, .08)); S_.box(q.x, q.y - 4.6, q.z, span(5, 8), 3.8, span(6, 11), { color: pick([HUE.crete, HUE.patch, 0x8f9498]), kind: 4, win: .8, yaw: face(B.x - A.x, B.z - A.z) }); }
      if (i % 2 === 0) S_.bar(A.clone().add(new V(0, .8, 0)), B.clone().add(new V(0, .8, 0)), .26, { color: i % 4 ? HUE.amber : HUE.white, glow: 1.6, seg: 3 });
    }
  }

  // A segmented corridor: thick collars on a slim tube, ending at a small dome.

  function arm(ax, az, bx, bz, r, o = {}) {
    K.tube([[ax, az], [bx, bz]], r, { plain: true, rib: 21, nodes: false, windows: 1.5, ...o });
  }

  // A cluster: a main dome with pods at its foot, an arm to a far dome, barrels, gantries and a halt on the nearest line.
  // poor clusters are patched and dim. size is the main dome's radius.

  const domes = [];

  // Lamp light round a dome's foot, strongest a little way out, so the shell keeps its own tone.

  const skirt = (x, z, r, k = 1, rgb = WARM) => { const n = 7, a0 = rnd() * TAU; for (let i = 0; i < n; i++) { const a = a0 + i / n * TAU, d = r * span(1.3, 1.6); K.pool(x + cos(a) * d, z + sin(a) * d, r * span(.7, 1.15), .23 * k * span(.6, 1.3), rgb); } K.pool(x, z, r * 3.4, .1 * k, rgb); };
  function cluster(x, z, r, { poor = false, dim = 1, type = r > 36 && rnd() < .3 ? 'rib' : 'geo' } = {}) {
    const [d, p, i] = nearLine(x, z), live = p && !p.l.dead && d < 900, lx = live ? p.X[i] : x + span(-1, 1), lz = live ? p.Z[i] : z + span(-1, 1), yaw = face(lx - x, lz - z), F = frame(x, z, yaw), tone = poor ? { poor } : {}, wall = poor ? HUE.patch : HUE.crete, kind = poor ? 5 : 4;
    const main = K.dome(x, z, r, { type, ring: 2 * dim, ringColor: pick([HUE.amber, HUE.amber, 0xffd9a0, LINE]), win: 1.5 * dim, collar: r * .16, ribs: 7, color: poor ? 0x8f897d : pick([0xb3aea2, 0xa29e94, 0xbab3a3]), ...tone });
    domes.push(main); claim(x, z, r * 2.4);
    skirt(x, z, r, dim);
    if (r > 34) K.crew(x, z, main, { n: 4 + round(r / 14) });
    K.beacon(new V(x, main.apex + 3, z), HUE.ruby, { size: 1, mode: 'blink', rate: .35 });
    K.bar(new V(x, main.apex - 1, z), new V(x, main.apex + 3, z), .3, { px: .8, gone: 4000 });

    // Lit slots up the dome's flanks: gores of windows that show the levels inside.

    const slots = 5 + floor(rnd() * 3), H = main.H;
    for (let k = 0; k < slots; k++) { const a = k / slots * TAU + rnd(), pt = e => { const c = cos(e), q = r * c * 1.004 + .25; return new V(x + cos(a) * q, main.top - .3 + H * sin(e) * 1.004, z + sin(a) * q); }; const e0 = .12, e1 = span(.5, .9); for (let j = 0; j < 2; j++) K.beam(pt(mix(e0, e1, j / 2)), pt(mix(e0, e1, (j + .8) / 2)), r * .05, .4, { color: rnd() < .8 ? HUE.amber : 0xcfe6ff, glow: 1.5 * dim * (.6 + .6 * rnd()) }); }

    // Pods at the foot, drawn within 3.5 km.

    const pods = 5 + floor(rnd() * 3), off = rnd() * TAU;
    mid(x, z, n => { for (let k = 0; k < pods; k++) { const a = off + k / pods * TAU, q = [x + cos(a) * r * 1.08, z + sin(a) * r * 1.08]; const w = r * span(.16, .23), y = at(...q) - .4; n.drum(q[0], y, q[1], w * 1.05, w, r * .13, { seg: 6, open: true, color: wall, kind, win: 1.3 * dim }).drum(q[0], y + r * .13, q[1], w, w * .45, w * .42, { seg: 6, color: poor ? HUE.patch : 0xc6c6b2, kind }); } });

    // The halt: a corridor to the line and a lift to a stage under the tube.

    if (live) {
      const u = [(lx - x) / d, (lz - z) / d], e = [lx - u[0] * 9, lz - u[1] * 9], ty = p.Y[i];
      if (d > r + 30) { arm(x + u[0] * r, z + u[1] * r, ...e, 2.6, { kind, color: 0xa39f95, bandColor: poor ? HUE.amber : LINE, windows: false, rib: 150 }); }
      const gy = at(...e), h = max(5, ty + 3 - gy); K.box(e[0], gy - 1, e[1], 8, h + 1, 7, { color: wall, kind, win: 1.6, yaw }).box(e[0], gy + h, e[1], 11, .7, 10, { color: HUE.iron, kind: 2, yaw });
      K.box(e[0], gy + h - .7, e[1], 11.3, .4, 10.3, { color: LINE, glow: 1.4, yaw }); K.pool(...e, 34, .9, COOL);
    }

    // The far dome on its arm, away from the line.

    const turn = span(-.9, .9) + PI, far = r * span(2.6, 3.6), q = F.p(sin(turn) * far, cos(turn) * far), r2 = r * span(.28, .42), k0 = (r * .98) / far;
    {
      const ok = !nearPath(lines, q.x, q.z, r2 + 14, 1) && !nearPath(roads, q.x, q.z, r2 + 12, 1) && !inSite(q.x, q.z, r2 + 10);
      if (ok) { arm(mix(x, q.x, k0), mix(z, q.z, k0), q.x, q.z, max(1.8, r * .06), { kind, color: 0xa39f95, band: 1.3 * dim, windows: false, rib: 84 }); domes.push(K.dome(q.x, q.z, r2, { type: r2 < 18 ? 'hex' : 'geo', ring: 1.5 * dim, win: 1.3 * dim, ...tone })); skirt(q.x, q.z, r2, .9 * dim); claim(q.x, q.z, r2 * 1.6); }
    }

    // Gantries on one side, barrels on the other.

    const s = rnd() < .5 ? -1 : 1, g = F.p(s * r * 2.05, -r * .35), clear = (a, m) => !nearPath(lines, a.x, a.z, m, 1) && !nearPath(roads, a.x, a.z, m, 1) && !nearPath(belts, a.x, a.z, m, 1) && !inSite(a.x, a.z, m);
    if (r > 28 && clear(g, r * 1.0)) { mid(g.x, g.z, n => gantries(n, g.x, g.z, yaw + span(-.3, .3), r * 1.5, r * 1.9, { n: 6 + round(r / 12) })); K.pool(g.x, g.z, r * 1.5, .3, WARM); }
    for (let k = 0, all = 2 + floor(rnd() * 3); k < all; k++) { const b = F.p(-s * r * (1.45 + k * .42), span(-.3, .3) * r); if (!clear(b, 26)) continue; mid(b.x, b.z, n => { barrel(b.x, b.z, yaw + (k === all - 1 ? .2 : 0), r * .34, r * span(.8, 1.3), { color: wall, kind, win: dim, S_: n }); if (k === 0) n.tube([[mix(x, b.x, .6), mix(z, b.z, .6)], [b.x, b.z]], 1.8, { nodes: false, rib: 30, kind, color: wall }); }); }

    // Close up: airlocks, tanks, lockers, ladders on the dome, lamp posts and tracks.

    detail(x, z, n => {
      for (let k = 0; k < 3; k++) { const a = off + (k * 2 + .5) / pods * TAU; n.lock(x + cos(a) * r * 1.06, z + sin(a) * r * 1.06, face(cos(a), sin(a)), { s: min(1.3, r / 34), kind, color: wall }); }
      for (let k = 0; k < 9; k++) { const a = rnd() * TAU, d = r * span(1.3, 1.9), X = x + cos(a) * d, Z = z + sin(a) * d, Y = at(X, Z); if (k % 3 === 0) for (let j = 0; j < 3; j++) { const Q = [X + cos(a + 1.57) * j * 4.4, Z + sin(a + 1.57) * j * 4.4]; n.drum(Q[0], at(...Q) - .4, Q[1], 1.8, 1.8, 6, { seg: 12, color: HUE.foil, kind: 2, gloss: .5 }).drum(Q[0], at(...Q) + 5.5, Q[1], 1.8, .5, .9, { seg: 12, color: HUE.foil }); } else if (k % 3 === 1) { n.box(X, Y - .2, Z, 1.6, 2.2, 1, { color: HUE.hazard, kind: 7, yaw: a }).box(X + 2, Y - .2, Z, 1.2, 1.4, 1.2, { color: HUE.red, yaw: a }); } else { n.bar(P(X, -.5, Z), P(X, 6, Z), .12, { seg: 5 }).box(X, Y + 6, Z, 1.6, .25, .6, { color: HUE.white, glow: 3, yaw: a }); } }
      for (const a of [off + 1, off + 3.4]) for (const w of [-.5, .5]) { let was = null; for (let j = 0; j <= 8; j++) { const e = j / 8 * 1.45, c = r * cos(e) * 1.004 + .5, v = new V(x + cos(a) * c - sin(a) * w, main.top + H * sin(e) + .4, z + sin(a) * c + cos(a) * w); if (was) n.bar(was, v, .07, { seg: 4, color: HUE.iron }); was = v; } }
      for (let k = 0; k < 3; k++) { const a = rnd() * TAU, e = span(.4, 1.1), c = r * cos(e), X = x + cos(a) * c, Z = z + sin(a) * c, Y = main.top + H * sin(e) + .8; n.box(X, Y - .4, Z, 3.4, 1, 2.2, { color: HUE.hazard, kind: 7, yaw: face(cos(a), sin(a)) }).bar(new V(X, Y, Z), new V(X + cos(a) * 2, Y + 4, Z + sin(a) * 2), .2, { color: HUE.hazard }).box(X + cos(a) * 2, Y + 4, Z + sin(a) * 2, .7, .5, .7, { color: HUE.white, glow: 4 }); }
    });
    return main;
  }

  // A round junction hall where two lines meet: the tubes run in through its wall.

  function junction([x, z], h = 11) {
    const y = at(x, z) - .6, m = K.dome(x, z, 34, { type: 'rib', collar: h + 9, h: .42, ring: 2.6, ringColor: LINE, win: 1.7, ribs: 12, y });
    K.drum(x, y, z, 52, 44, 4, { seg: 36, color: HUE.crete, kind: 4 }).drum(x, y + 4, z, 44.3, 44.3, .5, { seg: 36, open: true, color: HUE.amber, glow: 1.4 });
    for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + .4; K.lock(x + cos(a) * 35, z + sin(a) * 35, face(cos(a), sin(a)), { s: 1.3, y: y + 4 }); }
    K.pool(x, z, 120, 1.3, COOL); K.beacon(new V(x, m.apex + 2, z), HUE.white, { size: 1.6, mode: 'pulse', rate: .3 }); claim(x, z, 60); domes.push(m);
  }
  junction(JUNCTION.north); junction(JUNCTION.sea); junction(JUNCTION.west); junction([820, -5700]);

  // The stops of the outskirts that have no stop of their own: a hall with a barrel of glass lamps, a round waiting dome and a lock toward the place.

  function halt([x, z], to, guard = false) {
    const L = hypot(to.x - x, to.z - z), u = [(to.x - x) / L, (to.z - z) / L], yaw = face(...u), F = frame(x, z, yaw), c = F.p(0, 24);
    K.box(c.x, at(c.x, c.z) - 1.5, c.z, 26, 5, 46, { color: HUE.crete, kind: 4, yaw }); barrel(c.x, c.z, yaw, 22, 44, { win: 1.6 }); const q = F.p(0, 24, 3); K.box(q.x, F.y + 3, q.z, 18, 11, 40, { color: 0x39424e, win: 1.7, yaw });
    for (let i = -2; i <= 2; i++) { const o = F.p(0, 24 + i * 9, 3), pt = b => { const a = b * PI; return F.p(cos(a) * 12, 24 + i * 9, 4 + sin(a) * 15); }; for (let j = 0; j < 7; j++) K.beam(pt(j / 7), pt((j + 1) / 7), .8, .8, { color: guard ? 0xff6a5a : LINE, glow: 1.3 }); }
    const w = F.p(28, 22); K.dome(w.x, w.z, 15, { type: 'hex', ring: 1.6, win: 1.3, collar: 5 }); const l = F.p(0, 52); K.lock(l.x, l.z, yaw, { s: 1.6 }); K.pool(x + u[0] * 24, z + u[1] * 24, 110, 1.2, guard ? [1, .55, .45] : COOL); claim(x, z, 70);
    if (guard) for (const s of [-1, 1]) { const t = F.p(s * 40, 60); K.drum(t.x, at(t.x, t.z) - 1, t.z, 5, 3.4, 18, { seg: 8, color: 0x55585c, kind: 2 }).drum(t.x, at(t.x, t.z) + 17, t.z, 5, 5, 3, { seg: 8, color: HUE.iron, win: 1.6 }); K.beacon(P(t.x, 22, t.z), HUE.ruby, { size: 1.6 }); }
  }
  halt(OUT.lovell, S.lovell); halt(OUT.agarum, S.agarum, true);
  halt(OUT.stopEast, STOP); halt(OUT.stopWest, STOP);

  // The walking corridor from Harriman Dome to Angel Arena passes Lunacent's north side under the line to the labs.

  K.tube(Array.from({ length: ceil(walk.n / 3) + 1 }, (_, i) => { const k = min(walk.n - 1, i * 3); return [walk.X[k], walk.Z[k]]; }), 3, { rib: 72, windows: true, nodes: false, bandColor: LINE, color: 0xa39f95 });
  for (const k of [.3, .62]) { const i = round(walk.n * k), x = walk.X[i], z = walk.Z[i]; K.dome(x, z, 12, { type: 'hex', collar: 7, win: 1.6, ring: 1.6, ringColor: LINE, locks: 2 }); K.pool(x, z, 50, .7, COOL); }

  // ---------- the clusters ----------

  // Hand-set ones in the small craters, then a scatter along the lines that thins out away from Lunacent.

  for (const [x, z, r, o] of [[4600, -3300, 78, {}], [-2350, 2500, 40, { poor: true, dim: .8 }], [-1500, 11000, 52, { dim: .8 }], [10500, 1500, 34, { dim: .7 }]]) cluster(x, z, r, o);
  const heart = [2300, -1700];
  const town = lines.filter(p => !p.l.dead && !p.l.guard), plain = town.filter(p => !p.l.far);
  const scatter = (list, most, odds) => {
    for (let k = 0, made = 0; k < 9000 && made < most; k++) {
      const p = list[floor(rnd() * list.length)], i = floor(rnd() * p.n), a = rnd() * TAU, out = 90 + 420 * rnd() ** 1.6, x = p.X[i] + cos(a) * out, z = p.Z[i] + sin(a) * out, d = hypot(x - heart[0], z - heart[1]);
      if (rnd() > odds(d)) continue;
      const r = mix(62, 26, sat(d / 9000)) * span(.55, 1.15), poor = x < -3800 && z < 3000 || (hypot(x - S.tranquility.x, z - S.tranquility.z) < 2500) || rnd() < .12;
      if (!free(x, z, r * 1.9, { line: r * 1.35 + 14, tilt: r * .6 })) continue;
      cluster(x, z, r, { poor, dim: poor ? .75 : 1 }); made++;
    }
  };
  scatter(town, low ? 18 : 27, d => exp(-d / 2200)); scatter(plain, low ? 14 : 24, () => 1); scatter(town, 8, d => +(d > 5000));

  // ---------- groundroads ----------

  // Gravel between low banks, with lamp posts. The road's own material takes the lamps' light as the ground does.

  const roadG = [], posts = [];
  for (const p of roads) {
    const { rough } = p.r, w = rough ? 4 : 6;
    const g = sweep(p, [[-w - 3, -.7], [-w, .85], [-2.4, .5], [2.4, .5], [w, .85], [w + 3, -.7]], null, { ground: true }, null), n = g.attributes.position.count, col = new Float32Array(n * 3), look = new Float32Array(n * 4), c = new THREE.Color();
    for (let i = 0; i < n; i++) { const band = floor(i / 6) % 5; c.set([0xa8a298, 0x918b81, 0xb0aa9f, 0x918b81, 0xa8a298][band]); col.set([c.r, c.g, c.b], i * 3); look.set([0, 0, 0, 3], i * 4); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aLook', new THREE.BufferAttribute(look, 4)); roadG.push(g);
    if (rough) continue;
    for (let i = 4; i < p.n - 2; i += 5) { const s = i % 2 ? 1 : -1, [sx, sz] = sideOf(p, i), x = p.X[i] + sx * s * (w + 2.4), z = p.Z[i] + sz * s * (w + 2.4); posts.push([x, at(x, z), z, face(-sx * s, -sz * s)]); K.beacon(P(p.X[i] + sx * s * (w - .4), 8.1, p.Z[i] + sz * s * (w - .4)), 0xffc98a, { size: 1.3, mode: 'steady', far: .5, gone: posts.length % 2 ? 0 : 4200 }); K.pool(p.X[i] + sx * s * 3, p.Z[i] + sz * s * 3, 38, .24, WARM); }
  }
  {
    const n = roadG.reduce((s, g) => s + g.attributes.position.count, 0), g = new THREE.BufferGeometry();
    for (const [k, size] of [['position', 3], ['normal', 3], ['color', 3], ['aLook', 4]]) { const a = new Float32Array(n * size); let o = 0; for (const q of roadG) { a.set(q.attributes[k].array, o); o += q.attributes[k].array.length; } g.setAttribute(k, new THREE.BufferAttribute(a, size)); }
    const m = new THREE.Mesh(g, K.lit(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }), { look: true, key: 'cityroad', pools: 9 }));
    m.userData.noShadow = true;
    group.add(m);
  }

  // ---------- conveyor beds ----------

  // A belt in a low gantry on legs, with a lit edge. The ore rides in open trays.

  for (const p of belts) {
    sweep(p, [[-2.6, 1.6], [-2.6, -.4], [2.6, -.4], [2.6, 1.6]], { color: 0x8a7a5c, kind: 2, gloss: .3 });
    for (let i = 0; i + 1 < p.n; i++) { const [sx, sz] = sideOf(p, i), [tx, tz] = sideOf(p, i + 1), q = (j, x, z) => vec(p, j, 1.8).add(new V(x * 2.7, 0, z * 2.7)); K.bar(q(i, sx, sz), q(i + 1, tx, tz), .2, { color: 0xffa63c, glow: 1.5, px: .9, seg: 3, open: true });
      if (i % 2) for (const s of [-1, 1]) K.bar(P(p.X[i] + sx * s * 4, -1, p.Z[i] + sz * s * 4), vec(p, i, -.3).add(new V(sx * s * 1.8, 0, sz * s * 1.8)), .4, { color: 0x6c6250, seg: 4 });
      if (i % 6 === 2) K.pool(p.X[i], p.Z[i], 40, .5, [1, .66, .3]); }
    for (let i = 14; i < p.n - 4; i += 26) { const [sx, sz] = sideOf(p, i), yaw = face(sx, sz), y = p.G[i]; K.box(p.X[i], y - 1, p.Z[i], 12, p.Y[i] - y + 9, 9, { color: 0x9a8a68, kind: 5, win: 1.2, yaw }).box(p.X[i], p.Y[i] + 8, p.Z[i], 14, 1, 11, { color: 0x6c6250, kind: 2, yaw }); K.beacon(vec(p, i, 11), 0xffa63c, { size: 1.6, mode: 'pulse' }); K.pool(p.X[i], p.Z[i], 60, .8, [1, .66, .3]); }
    for (const [i, j] of [[0, 1], [p.n - 1, p.n - 2]]) { const y = p.G[i], yaw = face(p.X[j] - p.X[i], p.Z[j] - p.Z[i]); K.box(p.X[i], y - 1, p.Z[i], 20, p.Y[i] - y + 13, 18, { color: 0x9a8a68, kind: 5, win: 1.2, yaw }).drum(p.X[i], p.Y[i] + 11, p.Z[i], 10, 6, 5, { seg: 8, color: 0x6c6250, kind: 2 }); K.pool(p.X[i], p.Z[i], 80, .9, [1, .66, .3]); }
  }

  // ---------- pads round the edges, beacons on the plain ----------

  const pads = [];
  function pad(x, z, r, light) {
    const top = K.pad(x, z, r, { light, mark: pick(['h', 'cross', 'ring']), h: 1.6 }), a = rnd() * TAU, d = r + 46, q = [x + cos(a) * d, z + sin(a) * d], c = light === 'ruby' ? [1, .3, .35] : [.3, 1, .6];
    K.dome(...q, 13, { type: 'hex', ring: 1.5, win: 1.4 }); K.tube([[x + cos(a) * (r + 6), z + sin(a) * (r + 6)], q], 1.8, { nodes: false, rib: 30, windows: true }); K.lock(x + cos(a) * (r + 7), z + sin(a) * (r + 7), face(-cos(a), -sin(a)), { s: .8 });
    K.pool(x, z, r * 2.6, .55, c); K.pool(...q, 44, .9, WARM); claim(x, z, r + 60);
    const m = [x + cos(a + 1.2) * (r + 12), z + sin(a + 1.2) * (r + 12)]; K.bar(P(m[0], -1, m[1]), P(m[0], 18, m[1]), .35, { px: .9 }); K.beacon(P(m[0], 19, m[1]), light === 'ruby' ? HUE.ruby : HUE.emerald, { size: 2.2, mode: 'pulse', rate: .5 });
    pads.push(new V(x, top, z));
  }
  for (let k = 0, made = 0; k < 4000 && made < 24; k++) {
    const near = made < 14, x = near ? span(-8600, 7600) : span(-12500, 12800), z = near ? span(-8600, 9200) : span(-12500, 12500), [d] = nearLine(x, z);
    if (d < 260 || d > (near ? 1100 : 2600) || !free(x, z, 46, { tilt: 5 })) continue;
    pad(x, z, span(17, 27), made++ % 2 ? 'emerald' : 'ruby');
  }
  for (let k = 0, made = 0; k < 2500 && made < 110; k++) {
    const a = rnd() * TAU, d = 2500 + 12800 * sqrt(rnd()), x = 200 + cos(a) * d, z = -400 + sin(a) * d;
    if (max(abs(x), abs(z)) > 15800 || !free(x, z, 14, { tilt: 9 })) continue;
    const h = span(8, 16), hue = made % 3 === 2 ? HUE.amber : made % 3 ? HUE.emerald : HUE.ruby;
    K.bar(P(x, -1, z), P(x, h, z), .22, { px: .8, gone: 3000, seg: 4 }); K.beacon(P(x, h + .6, z), hue, { size: 2.4, mode: 'blink', rate: span(.25, .6) });
    K.pool(x, z, 26, .5, made % 3 === 2 ? [1, .66, .3] : made % 3 ? [.2, 1, .5] : [1, .25, .3]); made++;
  }

  // ---------- comm masts, solar fields, old foundations ----------

  for (let k = 0, made = 0; k < 3000 && made < 9; k++) {
    const x = span(-9500, 9000), z = span(-9500, 9500);
    if (!free(x, z, 40, { tilt: 8 }) || nearLine(x, z)[0] > 1500) continue;
    const h = span(85, 150), top = P(x, h, z); claim(x, z, 60); made++;
    K.lattice(P(x, -1, z), top, { w: 4.4, r: .2, px: .8 }); K.drum(x, at(x, z) - 1, z, 9, 7, 4, { seg: 6, color: HUE.crete, kind: 4, win: 1 });
    for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + k; K.bar(P(x, h * .8, z), P(x + cos(a) * h * .45, 0, z + sin(a) * h * .45), .08, { px: .5, gone: 3500, seg: 3 }); K.add(new THREE.SphereGeometry(5.5, 12, 4, 0, TAU, 0, .95).rotateX(PI / 2 + .2).rotateY(a), { color: HUE.chalk, gloss: .3, at: [x + sin(a) * -2, at(x, z) + h * (.55 + i * .13), z + cos(a) * -2] }); }
    for (const f of [.5, 1]) K.beacon(P(x, h * f + 1, z), HUE.ruby, { size: 2.6, mode: 'pulse', rate: .4, phase: 0 }); K.pool(x, z, 70, .7, [1, .4, .4]);
  }
  for (let k = 0, made = 0; k < 3000 && made < 8; k++) {
    const x = span(-7000, 8000), z = span(-7500, 9000);
    if (!free(x, z, 130, { tilt: 14 }) || nearLine(x, z)[0] > 1300) continue;
    claim(x, z, 150); made++;
    const cols = 4 + floor(rnd() * 4), rows = 5 + floor(rnd() * 5);
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { if (rnd() < .08) continue; const X = x + (i - (cols - 1) / 2) * 34, Z = z + (j - (rows - 1) / 2) * 23 + sin(i * 2.1 + k) * 3, y = at(X, Z); const w = face(.93, -.36), f = [-sin(w), cos(w)]; K.add(new THREE.BoxGeometry(17, 12, .5).rotateX(-.3).rotateY(-w), { color: 0x3558b4, gloss: .85, kind: 2, at: [X, y + 8.6, Z] }); K.bar(new V(X, y - 1, Z), new V(X, y + 8, Z), .6, { seg: 4 }); K.box(X - f[0] * 1.9, y + 14.2, Z - f[1] * 1.9, 17, .35, .5, { color: 0x6aa4ff, glow: 1.5, kind: 6, yaw: w }); }
    K.dome(x + cols * 17 + 26, z, 11, { type: 'hex', win: 1.4, ring: 1.4, ringColor: HUE.bluesun }); K.pool(x, z, 150, .25, [.5, .7, 1]); K.pool(x + cols * 17 + 26, z, 50, .8, WARM);
  }

  // Footings of the first refineries: ring walls, slabs and stub columns, half under dust. Nobody hauled them off.
  // They are drawn within 3.5 km.

  for (let k = 0, made = 0; k < 3000 && made < 11; k++) {
    const x = span(-6500, 7000), z = span(-8500, 7500);
    if (!free(x, z, 80, { tilt: 14 }) || nearLine(x, z)[0] > 900) continue;
    claim(x, z, 90); made++;
    const F = frame(x, z, rnd() * 6), old = { color: 0x7b766c, kind: 5, gloss: 0 }, q = F.p(28, 28);
    mid(x, z, n => {
      for (const [a, b, r] of [[-34, 10, 24], [-34, 10, 15], [26, -26, 17]]) { const q = F.p(a, b); n.drum(q.x, at(q.x, q.z) - 1, q.z, r + 1, r, 2.6, { seg: 28, open: true, ...old }).drum(q.x, at(q.x, q.z) - 1, q.z, r - 1.6, r - 1.6, 2.6, { seg: 28, open: true, ...old }); }
      for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { if (rnd() < .2) continue; const q = F.p(8 + i * 13, 14 + j * 14); n.box(q.x, at(q.x, q.z) - 1, q.z, 2.6, 2 + rnd() ** 2 * 13, 2.6, { ...old, yaw: F.yaw }); }
      n.box(q.x, at(q.x, q.z) - 1.2, q.z, 52, 1.7, 40, { ...old, color: 0x6a665f, yaw: F.yaw });
      const A = F.p(-34, 10), t = P(A.x, 3, A.z), h = span(16, 30); for (let i = 0; i < 5; i++) if (rnd() < .7) n.bar(P(t.x + cos(i * 1.257) * 15, 0, t.z + sin(i * 1.257) * 15), P(t.x + cos(i * 1.257) * 15, h * span(.3, 1), t.z + sin(i * 1.257) * 15), .5, { color: 0x4d4034, seg: 5 });
    });
    K.beacon(P(q.x, 5, q.z), HUE.amber, { size: 1.2, mode: 'flicker' }); K.pool(q.x, q.z, 46, .5, WARM);
  }

  // ---------- meshes that repeat ----------

  const zero = new M4().makeScale(0, 0, 0), q4 = new THREE.Quaternion(), up = new V(0, 1, 0), one = new V(1, 1, 1);

  // A pylon 1 m high, stretched to its height: two splayed legs, a cross beam and a saddle.

  K.copies(n => {
    for (const s of [-1, 1]) { const g = new THREE.BoxGeometry(1.2, 1.06, 1.6).translate(0, .47, 0), v = g.attributes.position; for (let i = 0; i < v.count; i++) v.setX(i, v.getX(i) + s * (5.2 - 2.6 * v.getY(i))); g.computeVertexNormals(); n.add(g, { color: 0x8d8f8e, kind: 2, gloss: .3 }); }
    n.box(0, .98, 0, 8.4, .02, 2, { color: HUE.iron, kind: 0, gloss: .4 });
  }, pylons.map(([x, y, z, h, yaw, torn]) => new M4().compose(new V(x, y, z), q4.setFromEuler(new THREE.Euler(torn ? .12 : 0, yaw - PI / 2, 0)), new V(1, h - 3.2, 1))));
  const postM = K.copies(n => { n.bar(new V(0, -1, 0), new V(0, 8, 0), .2, { seg: 5, open: true }).beam(new V(0, 8, 0), new V(0, 8.4, 3), .3, .3).box(0, 8.1, 2.8, .8, .25, 1.4, { color: HUE.white, glow: 2.6 }); },
    posts.map(([x, y, z, yaw]) => new M4().compose(new V(x, y, z), q4.setFromAxisAngle(up, -yaw), one)), { moving: false });

  // Tube-lev cars, ore trays, rovers.

  const trains = [], trays = [], rovers = [];
  for (const p of lines) if (!p.l.dead) for (const way of [1, -1]) { const n = max(1, round(p.len / p.l.twin / (low ? 1.6 : 1))); for (let k = 0; k < n; k++) trains.push({ p, off: (k + (way > 0 ? 0 : .43)) / n, cars: p.l.cars, way, lane: way * 1.95 }); }
  for (const p of belts) { const n = round(p.len / 90); for (let k = 0; k < n; k++) trays.push({ p, off: k / n, cars: 1, way: 1, lane: 0 }); }
  for (const p of roads) if (!p.r.rough) { const n = max(1, round(p.len / 900)); for (const way of [1, -1]) for (let k = 0; k < n; k++) rovers.push({ p, off: (k + rnd() * .5) / n, cars: 1, way, lane: way * 2.6 }); }
  const many = (list, fill) => K.copies(fill, Array.from({ length: list.reduce((s, c) => s + c.cars, 0) }, () => zero), { moving: true });
  const carM = many(trains, n => {
    n.box(0, -1.5, 0, 2.7, 2.6, 15, { color: 0xe4e6e6, gloss: .6 }).box(0, 1.1, 0, 1.9, .5, 14, { color: 0xbfd8ff, glow: 1.5 });
    n.box(0, -.4, 0, 2.86, 1, 13.8, { color: 0xffe2b0, glow: 2.2 }).box(0, -1, 0, 2, 1.1, 15.3, { color: HUE.white, glow: 4 });
  }), trayM = many(trays, n => { n.box(0, 0, 0, 3.4, .6, 7, { color: HUE.iron }).add(new THREE.IcosahedronGeometry(1.9, 0).scale(1, .7, 1.7), { color: 0x4a443a, at: [0, 1, 0] }).box(0, .4, 3.4, 3, .4, .4, { color: 0xffb050, glow: 3 }); });
  const roverM = many(rovers, n => {
    n.box(0, 1.2, 0, 3, 1.8, 7.4, { color: 0xc9c4b6, kind: 2, gloss: .3 }).box(0, 3, 1.6, 2.7, 1.4, 3, { color: 0x39424e, win: 0, gloss: .7 }).box(0, 3.4, 3.15, 2.2, .7, .1, { color: 0xffe2b0, glow: 1.6 });
    for (const s of [-1, 1]) { for (const e of [-2.6, 0, 2.6]) n.add(new THREE.CylinderGeometry(1, 1, .8, 6).rotateZ(PI / 2), { color: HUE.basalt, at: [s * 1.7, 1, e] }); n.box(s * 1, 1.8, 3.75, .6, .5, .12, { color: HUE.white, glow: 5 }).box(s * 1, 1.8, -3.75, .5, .4, .12, { color: HUE.red, glow: 3 }); }

    // The headlamps' light on the road ahead.

    n.add(new THREE.CircleGeometry(1, 10).rotateX(-PI / 2).scale(3.4, 1, 11), { color: 0xffe0b0, glow: .22, at: [0, .32, 15] });
  });

  // ---------- flights ----------

  // Hoppers jump from pad to pad on ballistic arcs. Shuttles climb from Kaguya and drop to it. A flight is
  // [from, to, height of the arc, seconds, share of the time in the air, phase, hull size].

  const flights = [];
  for (let k = 0; k < (low ? 9 : 16); k++) { const a = pads[k % pads.length], b = pads[(k * 5 + 3) % pads.length]; if (a === b) continue; const d = a.distanceTo(b); flights.push([a, b, min(1500, 140 + d * .17), 30 + d / 90, .78, rnd(), 1]); }
  for (let k = 0; k < 7; k++) { const a = k / 7 * TAU + .5, A = P(S.kaguya.x + cos(a) * 520, 60, S.kaguya.z + sin(a) * 520), B = new V(A.x + cos(a) * 4200, 5200 + k * 330, A.z + sin(a) * 3300); flights.push(k % 2 ? [A, B, -900, 74, .8, k / 7, 2.4] : [B, A, -900, 82, .8, k / 7, 2.4]); }
  const flyAt = (f, u, o) => o.set(mix(f[0].x, f[1].x, u), mix(f[0].y, f[1].y, u) + 4 * f[2] * u * (1 - u), mix(f[0].z, f[1].z, u));
  const airU = (f, t) => { const u = (((t / f[3] + f[5]) % 1) + 1) % 1 / f[4]; return u > 1 ? -1 : f[2] < 0 ? (f[1].y > f[0].y ? u ** 1.7 : 1 - (1 - u) ** 1.7) : u; };

  // The hopper: a squat hull on four legs over a bell, with a lit cabin.

  const hopM = many(flights.map(() => ({ cars: 1 })), n => {
    n.drum(0, 1, 0, 3.4, 2.4, 3, { seg: 8, color: 0xd8d6cc, kind: 2, gloss: .5 }).drum(0, 4, 0, 2.4, 1.2, 1.6, { seg: 8, color: 0x39424e, gloss: .8 }).drum(0, 4.2, 0, 2.35, 2, .5, { seg: 8, open: true, color: 0xffe2b0, glow: 2 }).drum(0, -.6, 0, 1.9, .9, 1.7, { seg: 10, open: true, color: HUE.basalt });
    n.drum(0, -5.5, 0, .1, 1.3, 5, { seg: 8, open: true, color: 0xa8ccff, glow: 3.4 });
    for (let i = 0; i < 4; i++) { const a = i * PI / 2 + .78; n.bar(new V(cos(a) * 2.8, 2.4, sin(a) * 2.8), new V(cos(a) * 5, -2, sin(a) * 5), .22, { seg: 4 }); }
  });

  // Their trails. A trail thins and fades near the camera, so none draws as a bar across the picture.

  {
    const N = 64, pos = [], nxt = [], uv = [], w = [], idx = [], a = new V(), b = new V();
    flights.forEach((f, j) => { for (let i = 0; i <= N; i++) { flyAt(f, i / N, a); flyAt(f, (i + 1) / N, b); for (const s of [-1, 1]) { pos.push(a.x, a.y, a.z); nxt.push(b.x, b.y, b.z); uv.push(i / N, s); w.push(f[3], f[4], f[5], f[2] < 0 ? (f[1].y > f[0].y ? 2 : 3) : 1); } if (i < N) { const o = (j * (N + 1) + i) * 2; idx.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); } } });
    const g = new THREE.BufferGeometry();
    for (const [k, v, n] of [['position', pos, 3], ['aNext', nxt, 3], ['aU', uv, 2], ['aF', w, 4]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, n));
    g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { uTime: K.light.uTime, uTall: K.light.uTall, uNight: K.light.uNight }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec3 aNext; attribute vec2 aU; attribute vec4 aF; uniform float uTime, uTall; varying vec3 vA; varying float vS, vK;
        void main() {
          float u = fract(uTime / aF.x + aF.z) / aF.y, on = step(u, 1.12), h = min(u, 1.);
          h = aF.w > 2.5 ? 1. - pow(1. - h, 1.7) : aF.w > 1.5 ? pow(h, 1.7) : h;
          vec4 p = modelViewMatrix * vec4(position, 1.), q = modelViewMatrix * vec4(aNext, 1.);
          vec2 d = normalize(q.xy / max(-q.z, .1) - p.xy / max(-p.z, .1) + 1e-6);
          float back = (h - aU.x) * aF.x * aF.y, far = max(-p.z, 0.) / projectionMatrix[1][1], wide = max(min((aF.w > 1.5 ? 5. : 2.) + back * .2, .005 * far), 1.1 * far / uTall);
          p.xy += vec2(-d.y, d.x) * aU.y * wide;
          vA = vec3(back, on * (1. - smoothstep(1., 1.12, u)), aF.w); vS = aU.y; vK = mix(1., .3, smoothstep(1200., 3200., -p.z)) * smoothstep(250., 1100., -p.z);
          gl_Position = projectionMatrix * p;
        }`,
      fragmentShader: `varying vec3 vA; varying float vS, vK; uniform float uNight;
        void main() { float back = max(vA.x, 0.), life = vA.z > 1.5 ? 26. : 13., k = step(0., vA.x) * pow(max(1. - back / life, 0.), 3.) * vA.y * vK; gl_FragColor = vec4(mix(vec3(.62, .74, .95), vec3(1., .86, .66), exp(-back * .9)) * k * (1. - vS * vS) * (.32 + .9 * exp(-back * 1.1)), 1.); }`,
    }));
    m.frustumCulled = false; m.userData.noShadow = true; group.add(m);
  }

  // ---------- close details ----------

  // Along the lines: a service walk with a rail, joint boxes and ladders on every other pylon.

  for (const p of lines) if (!p.l.far) for (let i = 3; i < p.n - 2; i += 4) detail(p.X[i], p.Z[i], n => {
    const [sx, sz] = sideOf(p, i), h = p.Y[i] - p.G[i]; if (h < 7) return;
    const q = (j, s, y) => { const [ax, az] = sideOf(p, j); return vec(p, j, y).add(new V(ax * s, 0, az * s)); };
    for (let j = i - 2; j < i + 2; j++) { n.beam(q(j, 5.8, -3.4), q(j + 1, 5.8, -3.4), 1.6, .2, { color: HUE.iron, kind: 2 }).bar(q(j, 6.5, -2.2), q(j + 1, 6.5, -2.2), .05, { seg: 4, color: HUE.hazard }); }
    n.box(p.X[i] + sx * 5, p.G[i] - .3, p.Z[i] + sz * 5, 2.4, 2.6, 1.8, { color: HUE.crete, kind: 4, yaw: face(sx, sz) }).box(p.X[i] + sx * 5, p.G[i] + 2.3, p.Z[i] + sz * 5, .5, .4, .5, { color: LINE, glow: 3 });
    for (const w of [-.35, .35]) n.bar(q(i, 6.2, -3.4).add(new V(sz * w, 0, -sx * w)), P(p.X[i] + sx * 6.6 + sz * w, 0, p.Z[i] + sz * 6.6 - sx * w), .06, { seg: 4 });
  });
  const near = [...cells.values()].map(({ seen, list }) => { const m = K.part(n => list.forEach(d => d.fill(n))), b = new THREE.Box2().setFromPoints(list.map(d => new THREE.Vector2(d.x, d.z))); m.traverse(o => { o.userData.noShadow = seen < 2000; }); m.visible = seen > 2000; return { m, b, seen }; });

  // The merged shapes in four quarters, so the renderer skips what lies behind the camera.

  const quarters = [[], [], [], []], bulk = K.parts.splice(0);
  for (const g of bulk) { if (g.slim) { K.parts.push(g); continue; } g.computeBoundingSphere(); const c = g.boundingSphere.center; quarters[(c.x > 1400 ? 1 : 0) + (c.z > -1500 ? 2 : 0)].push(g); }
  for (const q of quarters) if (q.length) K.part(n => { for (const g of q) n.parts.push(g); }).userData.noShadow = false;

  // ---------- motion ----------

  const m = new M4(), pos = new V(), fx = new V(), fy = new V(), fz = new V(), flat = new THREE.Vector2(), a = new V(), b = new V();
  function along(p, s, lane, lift, way) {
    let lo = 0, hi = p.n - 1;
    while (hi - lo > 1) { const c = lo + hi >> 1; if (p.S[c] <= s) lo = c; else hi = c; }
    const k = sat((s - p.S[lo]) / (p.S[hi] - p.S[lo]));
    fz.set(p.X[hi] - p.X[lo], p.Y[hi] - p.Y[lo], p.Z[hi] - p.Z[lo]).normalize();
    fx.set(fz.z, 0, -fz.x).normalize();
    pos.set(mix(p.X[lo], p.X[hi], k), mix(p.Y[lo], p.Y[hi], k) + lift, mix(p.Z[lo], p.Z[hi], k)).addScaledVector(fx, lane);
    if (way < 0) { fx.negate(); fz.negate(); }
    fy.crossVectors(fz, fx);
    return m.makeBasis(fx, fy, fz).setPosition(pos);
  }

  // Each convoy runs from end to end and starts again. Its cars hide while they are past an end.

  function fleet(mesh, list, t, speed, gap, lift) {
    let n = 0;
    for (const c of list) {
      const full = c.p.len + gap * c.cars, f = t * speed / full + c.off, s = (f - floor(f)) * full;
      for (let k = 0; k < c.cars; k++) { const d = s - k * gap; mesh.setMatrixAt(n++, d < 9 || d > c.p.len - 9 ? zero : along(c.p, c.way > 0 ? d : c.p.len - d, c.lane, lift, c.way)); }
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
  return {
    update(t, dt, cam) {
      fleet(carM, trains, t, 95, 16, -.6);

      // Rovers, ore trays and lamp posts are under a pixel wide from high up.

      const close = cam.position.y < 3500;
      for (const o of [roverM, trayM, postM]) o.visible = close;
      if (close) { fleet(trayM, trays, t, 9, 9, .2); fleet(roverM, rovers, t, 17, 9, .5); }
      flights.forEach((f, i) => {
        const u = airU(f, t);
        if (u < 0) { hopM.setMatrixAt(i, zero); return; }
        flyAt(f, u, a); flyAt(f, min(1, u + .01), b).sub(a).normalize();
        fy.set(b.x * .35, 1, b.z * .35).normalize();
        hopM.setMatrixAt(i, m.compose(a, q4.setFromUnitVectors(up, fy), one.setScalar(f[6])));
      });
      hopM.instanceMatrix.needsUpdate = true;
      flat.set(cam.position.x, cam.position.z);
      for (const c of near) c.m.visible = c.b.distanceToPoint(flat) < c.seen && cam.position.y < c.seen * 1.4;
    },
  };
}
