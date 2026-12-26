// The colony between the landmarks: tube-lev lines, satellite dome clusters, gravel groundroads, conveyor beds, pads,
// masts, solar fields and old foundations, and the traffic on and over them. The lines follow HEINLEIN.md's Layout.
// Routes between the stations, cluster sites and all shapes are INVENTED.

import * as THREE from 'three';
import { SITES, TRACK } from '../layout.js';
import { hopper } from './arena.js';
import { dress, embers, figure, glows } from './melange.js';
import { person } from './tranquility.js';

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
  fmEast: fmEnd(1, S.lunacent.x - S.framauro.x, S.lunacent.z - S.framauro.z), fmWest: fmEnd(-1, S.docklands.x - S.framauro.x, S.docklands.z - S.framauro.z),
  docksEast: dock(109.7, S.framauro), docksSouth: dock(211.4, S.sprawl),
  sprawlNorth: deck(S.sprawl, -14, -482, S.docklands), sprawlSouth: deck(S.sprawl, 52, 470, SHIELD),
  melange: [...toward({ x: polar(S.melange, 243, 676)[0], z: polar(S.melange, 243, 676)[1] }, S.hbrd, 20), 6],
  seGate: [...toward({ x: polar(S['melange-se'], 303, 2950)[0], z: polar(S['melange-se'], 303, 2950)[1] }, { x: 4060, z: 3620 }, 19), 6],
};
{ const [x, z] = turned(SHIELD.x, SHIELD.z, S.sprawl.x - SHIELD.x, S.sprawl.z - SHIELD.z, 58, 365); ENDS.shield = [...toward({ x, z }, S.sprawl, 24), 5]; }
const E = ENDS, xz = e => [e[0], e[1]];

// The foot of Mons Wolff's cable car: d meters across the slope, r down from the summit.

const foot = (d, r) => [S.monswolff.x + sin(.39) * r + cos(.39) * d, S.monswolff.z + cos(.39) * r - sin(.39) * d];

// Junctions, where a branch leaves a line, and the ends of the spurs.

const JUNCTION = { north: [1300, -3150], lab: [1060, -3560], sea: [4060, 3620], west: [-3355, -1600] };
const OUT = { lovell: [7410, -2210], wolff: foot(-4, 2416), agarum: [8920, 780], tycho: [700, 8555], club: [8866, 8334], clarke: [-7999, -2800], stopEast: [STOP.x + 640, STOP.z + 540], stopWest: [STOP.x - 430, STOP.z + 300], xian: [-6852, 3708], leon: [-5972, -6446] };

// Every line: its points, the height of its two ends, cars per train, and the stretches (shares of the length) that run
// between lit banks. over lifts it across another line, a belt or the launch track (x, z, meters). dead lines are dark
// and broken. twin is meters between trains, more on the long spurs.

const LINES = [
  { name: 'port', pts: [xz(E.lunaKaguya), [2100, -170], [2120, 130], xz(E.portNorth)], ends: [E.lunaKaguya[2], 7], cars: 5, twin: 900, cut: [[.25, .6]] },
  { name: 'docks', pts: [xz(E.lunaDocks), [800, -1530], [250, -1740], xz(E.fmEast)], ends: [4.6, 4.6], cars: 4, twin: 1100, cut: [[.5, .72]] },
  { name: 'docks2', pts: [xz(E.fmWest), [-930, -2410], xz(E.docksEast)], ends: [4.6, 5], cars: 4, twin: 1100 },
  { name: 'sprawl', pts: [xz(E.docksSouth), JUNCTION.west, xz(E.sprawlNorth)], ends: [5, 5], cars: 3, twin: 1200, poor: true },
  { name: 'shield', pts: [xz(E.sprawlSouth), xz(E.shield)], ends: [5, 5], cars: 2, twin: 900, poor: true },
  { name: 'labs', pts: [xz(E.lunaMelange), [1540, -2620], JUNCTION.north, JUNCTION.lab, xz(E.hbSouth)], ends: [4.6, 4.4], cars: 4, twin: 1300, over: [[1720, -2160, 9]] },
  { name: 'melange', pts: [xz(E.hbEast), [1750, -4720], [2750, -5420], xz(E.melange)], ends: [4.4, 6], cars: 4, twin: 1700, cut: [[.4, .6]] },
  { name: 'sun', pts: [xz(E.lunaSun), [1240, -860], xz(E.sunwoods)], ends: [3.4, 5], cars: 2, twin: 900 },
  { name: 'arena', pts: [xz(E.arena), [1250, -1750], xz(E.lunaArena)], ends: [5, 3.4], cars: 2, twin: 900 },
  { name: 'power', pts: [xz(E.portWest), xz(E.sunEast)], ends: [7, 4.4], cars: 3, twin: 900 },
  { name: 'garden', pts: [xz(E.sunWest), [-1190, 1640], [-1400, 1720], xz(E.jinEast)], ends: [4.4, 9.4], cars: 3, twin: 1100 },
  { name: 'home', pts: [xz(E.jinSouth), [-1830, 2800], [-1780, 3600], xz(E.tranq)], ends: [9.4, 9.4], cars: 4, twin: 1100, cut: [[.35, .66]] },
  { name: 'temple', pts: [xz(E.jinWest), [-2920, 2260], xz(E.tsuki)], ends: [9.4, 9.4], cars: 2, twin: 1200 },
  { name: 'fields', pts: [xz(E.portEast), JUNCTION.sea, xz(E.seGate)], ends: [7, 6], cars: 3, twin: 1200 },
  { name: 'lovell', pts: [JUNCTION.north, [1950, -2690], [2700, -2560], [3700, -2750], [4900, -3050], [6200, -2960], [7000, -2560], OUT.lovell], ends: [11, 9], cars: 2, twin: 3600, far: true, over: [[3960, -2820, 13]] },
  { name: 'wolff', pts: [JUNCTION.lab, [300, -3640], [-80, -4300], [-60, -5300], [-420, -6400], [-850, -7220], [-1240, -7760], foot(-560, 2490), foot(-130, 2426), OUT.wolff], ends: [11, 5], cars: 2, twin: 5200, far: true, over: [[-840, -7200, 34]] },
  { name: 'club', pts: [OUT.stopEast, [6400, 8900], [7450, 8880], [8300, 8480], OUT.club], ends: [9, 5.6], cars: 2, twin: 3200, far: true },
  { name: 'tycho', pts: [OUT.stopWest, [3700, 8350], [2250, 8180], [1050, 8060], OUT.tycho], ends: [9, 5.6], cars: 2, twin: 3600, far: true },
  { name: 'clarke', pts: [JUNCTION.west, [-4700, -1650], [-6300, -1850], [-7450, -2690], OUT.clarke], ends: [11, 5.6], cars: 2, twin: 3600, far: true },
  { name: 'agarum', pts: [JUNCTION.sea, [4420, 2900], [5300, 2330], [6600, 2230], [8000, 1700], OUT.agarum], ends: [11, 9], cars: 1, twin: 9000, far: true, guard: true, over: [[4450, 2880, 13]] },
  { name: 'xiangong', pts: [[-4170, 2565], [-5200, 3350], [-6200, 3700], OUT.xian], ends: [5, 5], dead: true, far: true },
  { name: 'leonovsk', pts: [[-3625, -4090], [-4750, -5200], OUT.leon], ends: [5, 5], dead: true, far: true },
  { name: 'ruins', pts: [[-2790, 5065], [-3450, 5200], [S.ruins.x + cos(-22 * D) * 394, S.ruins.z + sin(-22 * D) * 394]], ends: [5, 6], dead: true, far: true },
];

// Gravel groundroads and conveyor beds, from point to point. rough roads have no lamps.

const ROADS = [
  { pts: [[-2400, 2115], [-2470, 1700], [-2050, 1330], [-1200, 1170], [-500, 780], [100, 300], [700, 0], [1200, -290], [1525, -440]] },
  { pts: [[2235, -440], [2340, -150], [2310, 150], [2260, 475]] },
  { pts: [[2895, -1300], [3300, -1800], [3350, -2700], [3110, -3300], [2990, -3555]] },
  { pts: [[3230, -4295], [3450, -4650], [3700, -5000], [3850, -5250]] },
  { pts: [[1355, -940], [1050, -1180], [500, -1240], [-300, -1350], [-1400, -1440], [-2600, -1240], [-2950, -1150], [-3205, -1060]] },
  { pts: [[-4250, 505], [-4330, 1050], [-4230, 1700], [-4030, 2135]] },
  { pts: [[-560, -2505], [-850, -2720], [-1185, -2730]] },
  { pts: [[-2750, 5155], [-3400, 5520], [-4115, 5710]], rough: true },
  { pts: [[STOP.x + 400, STOP.z + 440], [6300, 9200], [7700, 9320], [8710, 9050]], rough: true },
];
const BELTS = [[[3880, -5230], [4080, -4500], [4000, -3400], [3900, -2300], [3560, -1200], [3440, 0], [3520, 700], [3695, 1035]], [[4760, 3160], [4500, 2920], [4145, 2825]]];

// The launch track's direction, breech to muzzle.

const BED = [TRACK.to[0] - TRACK.from[0], TRACK.to[1] - TRACK.from[1]].map((d, i, a) => d / hypot(...a));

export default async function build(K) {
  await K.rest();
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

  await K.rest();

  // One clear tube for all lines. aT holds meters along the line, the turn round the tube, and 1 on a live line.

  const trainsOn = p => max(1, round(p.len / p.l.twin / (low ? 1.6 : 1))), SPEED = 95;
  const glass = { pos: [], nor: [], t: [], w: [], idx: [] }, pylons = [], SEG = 8;
  for (const p of lines) {
    const { l } = p;
    const n0 = l.dead ? 1 : trainsOn(p), gap0 = (p.len + 16 * l.cars) / n0;
    let base = -1;
    for (let i = 0; i < p.n; i++) {
      const torn = l.dead && (sin(p.S[i] * .013 + p.len) + sin(p.S[i] * .031) > .55), [sx, sz] = sideOf(p, i), start = glass.pos.length / 3;
      if (torn) { base = -1; if (rnd() < .3) { const x = p.X[i] + span(-7, 7), z = p.Z[i] + span(-7, 7); K.add(new THREE.CylinderGeometry(R, R, span(6, 14), 9, 1, true, 0, span(2, 4)).rotateX(PI / 2 + span(-.2, .2)).rotateY(span(0, 6)), { color: 0x77797a, kind: 5, at: [x, at(x, z) + 2, z] }); } }
      else {
        for (let k = 0; k <= SEG; k++) { const a = k / SEG * TAU, c = cos(a), s = sin(a); glass.pos.push(p.X[i] + sx * c * R, p.Y[i] + s * R, p.Z[i] + sz * c * R); glass.nor.push(sx * c, s, sz * c); glass.t.push(p.S[i], k / SEG, l.dead ? 0 : l.poor ? .8 : 1); glass.w.push(gap0, p.len); }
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
      await K.rest();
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
    g.setAttribute('aW', new THREE.Float32BufferAttribute(glass.w, 2));
    g.setIndex(glass.idx);
    const mat = K.lit(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .22, metalness: 0, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }), {
      key: 'levtube', head: 'varying vec3 vT; varying vec2 vW; float hoop, clear_;', emit: `
        float lamps = .55 + .45 * cos(vT.y * 6.2832 - 1.5708), live = vT.z;
        totalEmissiveRadiance += mix(vec3(.42, .72, 1.), vec3(1., .74, .45), .25 + .5 * step(vT.z, .9)) * live * lamps * (1. - .8 * hoop) * mix(.03, .1, uNight) * uGlass;

        // A wave of light runs along the rings ahead of each train.

        float up = mod(vT.x - uTime * ${SPEED.toFixed(1)}, vW.x), down = mod(vW.y - vT.x - uTime * ${SPEED.toFixed(1)} - .43 * vW.x, vW.x);
        totalEmissiveRadiance += vec3(.45, .85, 1.) * hoop * live * (exp(-up / 55.) + exp(-down / 55.)) * mix(.55, .9, uNight);`,
    }), was = mat.onBeforeCompile;
    mat.onBeforeCompile = s => {
      was(s);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aT; attribute vec2 aW; varying vec3 vT; varying vec2 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvT = aT; vW = aW;');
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
  await K.rest();
  const walk = path([[2478, -2109], [2095, -2162], [1710, -2162], [1400, -2060], [1149, -1917]], 24, () => 2.6), taken = [];
  // Sites, Starshield, the Battleground and the launch track's bed.

  const inSite = (x, z, m) => { for (const k in S) { const s = S[k]; if (hypot(x - s.x, z - s.z) < s.r + m) return true; } return hypot(x - SHIELD.x, z - SHIELD.z) < 480 + m || (x > S.armstrong.x - 2000 - m && x < S.armstrong.x - 700 + m && z > S.armstrong.z - 300 - m && z < S.armstrong.z + 950 + m) || (abs((z - TRACK.from[1]) * BED[0] - (x - TRACK.from[0]) * BED[1]) < 350 + m && x > TRACK.to[0] - 300 && x < TRACK.from[0] + 400); };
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

  const sign = (text, o) => K.letters(text, { ...o, at: Array.isArray(o.at) ? new V(...o.at) : o.at });
  const domes = [], clusters = [], welds = [], grains = [], walkers = [], doors = [];

  // Lamp light round a dome's foot, strongest a little way out, so the shell keeps its own tone.

  const skirt = (x, z, r, k = 1, rgb = WARM) => { const n = 7, a0 = rnd() * TAU; for (let i = 0; i < n; i++) { const a = a0 + i / n * TAU, d = r * span(1.3, 1.6); K.pool(x + cos(a) * d, z + sin(a) * d, r * span(.7, 1.15), .23 * k * span(.6, 1.3), rgb); } K.pool(x, z, r * 3.4, .1 * k, rgb); };

  // Points on a dome d: a round it, b up from its rim in radians, off meters over the shell.

  const shell = d => (a, b, off = 0) => new V(d.x + cos(a) * (d.r + off) * cos(b), d.top - .3 + (d.H + off) * sin(b), d.z + sin(a) * (d.r + off) * cos(b));

  // A welder's light at p: a flickering disc and sparks that fall slowly.

  const weld = (p, r = 5) => {
    const phase = rnd() * 9, period = span(2, 3.2);
    welds.push({ p, r, rgb: [1.3, 1.9, 3.2], mode: 'spark', period, phase }, { p, r: r * .22, rgb: [5, 6, 8], mode: 'spark', period, phase });
    for (let i = 0; i < 9; i++) { const a = rnd() * TAU, v = span(.6, 2.4); grains.push({ p, v: [cos(a) * v, span(.2, 1.9), sin(a) * v], period, phase: phase - rnd() * .8, life: span(1, 2.4), size: .2, rgb: [3.4, 1.9, .7] }); }
  };

  // A vent that breathes frost: pale grains that rise and hang in the low gravity.

  const frost = (p, k = 1, n = 16, period = 7) => { for (let i = 0; i < n; i++) { const a = rnd() * TAU, s = span(.2, 1.1) * k; grains.push({ p, v: [cos(a) * s, span(3.4, 5.4) * k ** .5, sin(a) * s], period, phase: i / n * period, life: span(4.5, 6.8), size: span(3, 6) * k, rgb: [.09, .12, .16] }); } };

  // A six-wheeled rover, parked. f is a frame.

  function parked(S_, x, z, yaw, color = 0xc9c4b6) {
    const F = frame(x, z, yaw), bx = (a, b, h, w, t, l, o) => { const q = F.p(a, b, h); S_.box(q.x, q.y, q.z, w, t, l, { yaw, ...o }); };
    bx(0, 0, .9, 3, 1.7, 7.4, { color, kind: 2, gloss: .3 }); bx(0, 1.6, 2.6, 2.7, 1.4, 3, { color: 0x39424e, gloss: .7 }); bx(0, 3.15, 3, 2.2, .7, .1, { color: 0xffe2b0, glow: 1.2 }); bx(0, -1.6, 2.6, 2.4, 1.1, 3, { color: 0x7d6a4a });
    for (const s of [-1, 1]) { for (const e of [-2.6, 0, 2.6]) bx(s * 1.75, e, 0, .8, 1.9, 1.9, { color: HUE.basalt }); bx(s, 3.72, 1.5, .5, .4, .1, { color: HUE.white, glow: 3 }); }
  }

  // The kinds of cluster. Each takes c = { x, z, r, wall, kind, poor, dim, show }, show the bearing of its best side, and returns its main dome. Trades and names are INVENTED.

  const NAMES = { green: ['CRESS HOUSE', 'TALL BEANS', 'WET FARM', 'FIRST SALAD', 'TOMATO DOME'], shop: ['COLD WELD', 'PUMP WORKS', 'TREAD SHOP', 'VALVE & SONS', 'HULL REPAIR'], homes: ['HOLLOW FLATS', 'NINE BUNKS', 'DUSTSIDE', 'LOW ROOMS', 'EARTHVIEW'], tanks: ['O2 STORE', 'COOLANT', 'COLD FARM', 'WATER BANK', 'LN2 DEPOT'], market: ['NOODLES', 'HOT TEA', 'SALVAGE', 'LAST AIR', 'NIGHT MARKET'] };
  const TONES = [0xc9c2b2, 0x8a8f94, 0x7c6f5c, 0xa39a86], FLAT = [HUE.amber, HUE.amber, 0xffd9a0, 0xff7a9a, 0x5fd8d0, 0x9fc4ff];
  const BUILD = {
    green({ x, z, r, wall, dim, yaw }) {
      const d = K.glass(x, z, r, { h: .5, ribs: 12, rings: 2, tint: 0xffb0d8, glow: .35, collar: max(3, r * .13), collarColor: wall, collarGlow: 1.6 * dim }), y = d.top - 1, F = frame(x, z, yaw, y), step = r * .25, w = step * .62;
      K.drum(x, d.y, z, r * .97, r * .97, y - d.y, { seg: 32, color: 0x3b332b });
      for (let i = -3; i <= 3; i++) {
        const a = i * step, L = sqrt((r * .9) ** 2 - (abs(a) + w / 2) ** 2) - 2.5; if (L < 4) continue;
        const leaf = [0x3f9a36, 0x7cc04a, 0x2f7d44, 0xa8cc52][(i + 9) % 4];
        for (const s of [-1, 1]) {
          const q = F.p(a, s * (L / 2 + 2)); K.box(q.x, y, q.z, w, 1.1, L, { color: 0x6d6f6c, kind: 2, yaw }).box(q.x, y + 1.1, q.z, w * .9, 1 + (i + 3) % 3 * .5, L - .6, { color: leaf, kind: 3, glow: .38, yaw });
          K.beam(F.p(a, s * 2.4, 6.4), F.p(a, s * (L + 1), 6.4), w * .2, .3, { color: 0xff58c4, glow: 1.7 * dim });
        }
        detail(x, z, n => { for (let b = 3; b < L; b += 1.3) for (const s of [-1, 1]) { const q = F.p(a + span(-.42, .42) * w, s * b, 2.2 + (i + 3) % 3 * .5), k = span(.45, .95); n.add(new THREE.IcosahedronGeometry(k, 0).scale(1, 1.3, 1), { color: rnd() < .8 ? leaf : 0xc6e070, glow: .5, at: q }); if (rnd() < .2) n.add(new THREE.OctahedronGeometry(.3), { color: 0xff5a3a, glow: 1.6, at: [q.x + .7, q.y + .9, q.z + .5] }); } });
      }
      K.drum(x, y, z, r * .08, r * .06, r * .4, { seg: 12, color: 0x9fd8e0, glow: .4 }).drum(x, y + r * .4, z, r * .13, r * .1, r * .05, { seg: 12, color: HUE.foil });
      detail(x, z, n => { for (let k = 0; k < 5; k++) { const q = F.p(span(-1.4, 1.4), span(-.7, .7) * r, 0); person(K, n, q.x, y, q.z, rnd() * 6, pick([0xd8d0b8, 0x4f8f5a, 0xc87a4a]), { h: 1.15 }); } });
      return { ...d, clear: true };
    },
    shop({ x, z, r, wall, kind, dim, poor, show, name }) {
      const d = K.dome(x, z, r, { type: 'geo', ring: 1.8 * dim, ringColor: HUE.amber, win: 1.4 * dim, collar: r * .16, color: poor ? 0x8f897d : 0xa39c8d, poor, h: .55 });
      const W = r * 1.15, H = r * .5, L = r * .95, yaw = face(cos(show), sin(show)), B = frame(x + cos(show) * r * 1.5, z + sin(show) * r * 1.5, yaw), bx = (a, b, h, w, t, l, o) => { const q = B.p(a, b, h); K.box(q.x, q.y, q.z, w, t, l, { yaw, ...o }); }, look = { color: wall, kind };
      bx(0, 2, -3, W + 6, 3.6, L + 14, { color: 0x6f6b64, kind: 2 }); bx(0, 0, H, W + 3, 2, L + 2, { color: 0x8c8678, kind: 2 }); bx(0, -L / 2, 0, W, H, 1.6, look);
      for (const s of [-1, 1]) { bx(s * W / 2, 0, 0, 2, H, L, look); bx(s * W / 2, L / 2 + .3, .6, 2.6, H, 1, { color: HUE.hazard, kind: 7 }); bx(s * W * .47, 0, H * .3, .3, H * .4, L * .8, { color: 0xffa850, glow: .5 }); }
      bx(0, L / 2 + .3, H - 1.6, W, 2.2, 1, { color: HUE.hazard, kind: 7 }); bx(0, -L / 2 + 1, 1, W - 4, H - 2, .4, { color: 0xffa24a, glow: .5 * dim });
      for (let i = 0; i < 6; i++) bx((i - 2.5) * W * .15, -L / 2 + 1.8, .6, W * .1, H * span(.25, .7), 1.6, { color: pick([0x3c4650, 0x7a3b2a, 0x555048]), kind: 2 });
      for (const a of [-.3, 0, .3]) bx(a * W, 0, H - .9, 1, .4, L * .8, { color: 0xffe6bc, glow: 2.6 * dim });
      bx(0, L * .12, H * .78, W - 3, 1.6, 2.4, { color: 0xe08a1e, kind: 2 }); bx(W * .16, L * .12, H * .62, 2.6, H * .16, 2.6, { color: 0x9a5a16 });
      for (const a of [-.28, .04, .3]) { bx(a * W, -L * .05, H + 2, W * .16, H * .1, L * .7, { color: 0x6f7376, kind: 2 }); bx(a * W, -L * .05, H * 1.1 + 2, W * .12, .4, L * .62, { color: 0xffc27a, glow: .7 * dim }); }
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) bx(s * (W / 2 + .9), (i - 1.5) * L * .27, 0, 1.4, H + 1, 2, { color: 0x7d7a72, kind: 2 });
      bx(-W * .44, -L * .3, H, W * .07, H * .5, W * .07, { color: 0x8a4a32, kind: 2 });
      const s = r / 23, m = B.p(0, 0, .7); hopper(K, K, m.x, m.y, m.z, yaw + .5, { s, color: 0xbfb8a8, trim: 0x3a8cff });
      weld(B.p(-W * .1, L * .2, 5 * s), r * .1); weld(B.p(W * .13, -L * .05, 3.6 * s), r * .07);
      detail(x, z, n => {
        for (let i = 0; i < 9; i++) { const q = B.p(span(-.45, .45) * W, L * span(.55, .95)); n.box(q.x, at(q.x, q.z) - .2, q.z, span(1.2, 3), span(1, 2.6), span(1.2, 3), { color: pick([0x8a4a32, 0x5d6f7c, 0xa9a59c, 0xc08a2a]), kind: 2, yaw: rnd() * 3 }); }
        for (const [a, b] of [[-.1, .3], [.2, .02], [.3, .3], [-.32, -.1]]) { const q = B.p(a * W, b * L, .7); person(K, n, q.x, q.y, q.z, rnd() * 6, 0xe07a24, { h: 1.15 }); }
        for (const a of [-1, 1]) for (let j = 0; j < 5; j++) { const q = B.p(a * W * .4, L * .1, .7 + j * 2.4); n.box(q.x, q.y, q.z, 4, .25, 3, { color: HUE.iron, yaw }); }
      });
      const o = B.p(0, L * .8); K.pool(o.x, o.z, W * .9, .7, [1, .62, .3]);
      return { ...d, sign: [B.p(0, L / 2 + 1, H + 2.4 + r * .05), yaw] };
    },
    homes({ x, z, r, wall, kind, dim, poor }) {
      const n = r > 34 ? 4 : 3, h = r * .19, clad = pick([0x8a5a42, 0x6f7f86, 0x8f7d5c, 0x7a6f86]), y0 = at(x, z) - 1; let y = y0, R = r;
      for (let i = 0; i < n; i++, R = r * (1 - .19 * i)) {
        const Y = y, Q = R, m = floor(TAU * Q / 5.4);
        K.drum(x, Y, z, Q * 1.01, Q * .985, h, { seg: 32, color: i % 2 ? clad : poor ? 0x7f786c : 0x8d877b, kind });
        K.drum(x, Y + h - .5, z, Q + 1.1, Q + 1.1, .9, { seg: 32, color: 0x6f7072, kind: 2 }).drum(x, Y + h - .9, z, Q + .5, Q + .5, .4, { seg: 32, open: true, color: i % 2 ? 0xffc890 : 0xff9a5a, glow: 1 * dim });
        for (let j = 0; j < m; j++) for (let e = 0; e < 2; e++) { if (rnd() < (poor ? .55 : .36)) continue; const a = (j + e * .5) / m * TAU, q = Q * .998 + .12; K.box(x + cos(a) * q, Y + h * (.16 + e * .4), z + sin(a) * q, 3, h * .24, .5, { color: pick(FLAT), glow: span(.2, .85) * dim, yaw: face(cos(a), sin(a)) }); }
        mid(x, z, S_ => { for (let j = 0; j < m; j += 2) { const a = j / m * TAU, q = Q - r * .05; if (i < n - 1 && j % 4) S_.box(x + cos(a) * q, Y + h + .4, z + sin(a) * q, 4, .9, 1.4, { color: 0x5c5a55, kind: 2, yaw: face(cos(a), sin(a)) }); S_.box(x + cos(a) * (Q + .3), Y, z + sin(a) * (Q + .3), .8, h, 1, { color: 0x77756e, kind: 2, yaw: face(cos(a), sin(a)) }); } });
        detail(x, z, S_ => { for (let j = 0; j < m; j++) { const p = k => { const a = k / m * TAU; return new V(x + cos(a) * (Q + .9), Y + h + 1.5, z + sin(a) * (Q + .9)); }; S_.bar(p(j), p(j + 1), .08, { seg: 3, color: HUE.rib }); if (j % 2 === 0 && j % 4 && i < n - 1) for (let k = 0; k < 4; k++) { const a = (j + (k - 1.5) * .16) / m * TAU, c = Q - r * .05; S_.add(new THREE.IcosahedronGeometry(span(.6, 1), 0).scale(1, 1.4, 1), { color: pick([0x3f8a3a, 0x6fae48, 0x2f7050, 0xd86a8a]), glow: .4, at: [x + cos(a) * c, Y + h + 1.7, z + sin(a) * c] }); } if (j % 5 === 1 && i < n - 1) { const a = (j + .4) / m * TAU; person(K, S_, x + cos(a) * (Q - 2), Y + h + .4, z + sin(a) * (Q - 2), rnd() * 6, pick([0x5a7390, 0xa05a50, 0xc8963c]), { h: 1.1 }); } } });
        y += h;
      }
      const d = K.dome(x, z, r * .42, { type: 'geo', y: y - .3, ring: 2 * dim, win: 1.6 * dim, color: wall, poor });
      return { ...d, wide: true };
    },
    tanks({ x, z, r, wall, kind, dim, poor }) {
      const d = K.dome(x, z, r * .52, { type: 'geo', ring: 1.8 * dim, ringColor: 0x7fd0ff, win: 1.5 * dim, color: wall, poor }), n = 6, off = rnd() * TAU, q = r * .23;
      for (let k = 0; k < n; k++) {
        const a = off + k / n * TAU, X = x + cos(a) * r * .98, Z = z + sin(a) * r * .98, y = at(X, Z), color = [0xc3cacb, 0xb7a98c, 0x8fa0a8][k % 3], R = q * (k % 2 ? .82 : 1), c = [X, y + R * 1.45, Z];
        K.add(new THREE.SphereGeometry(R, 18, 12), { color, kind: 2, gloss: .5, glow: .08, at: c }).drum(X, c[1] - R * .1, Z, R * 1.02, R * 1.02, R * .2, { seg: 18, open: true, color: k % 3 ? 0x5fc4ff : 0xff9a3a, glow: 1.3 * dim });
        for (let j = 0; j < 6; j++) { const e = j / 6 * TAU; K.bar(new V(X + cos(e) * R * .95, y - 1, Z + sin(e) * R * .95), new V(X + cos(e) * R * .9, c[1], Z + sin(e) * R * .9), R * .06, { seg: 5, color: 0x6f7376 }); }
        K.bar(new V(X, c[1] + R, Z), new V(x + cos(a) * r * .4, d.top + r * .1, z + sin(a) * r * .4), r * .022, { color: 0x9aa4a8, gloss: .5 });
        mid(x, z, S_ => { S_.drum(X, c[1] + R * .92, Z, R * .3, R * .3, R * .14, { seg: 10, color: 0x6f7376 }); for (let j = 0; j < 9; j++) { const e = off + j * .22, f = j / 9 * 1.5; S_.box(X + cos(e) * (R * cos(f) + .4), c[1] + R * sin(f), Z + sin(e) * (R * cos(f) + .4), 2, .3, 1.4, { color: HUE.iron, yaw: face(cos(e), sin(e)) }); } S_.drum(X, y - .5, Z, R * 1.35, R * 1.35, 1, { seg: 18, color: 0x6a665f, kind: 2 }); });
        if (k % 3 === 0) { const A = a + PI / n, sx = x + cos(A) * r * .92, sz = z + sin(A) * r * .92, sy = at(sx, sz), h = r * span(.8, 1.05); K.drum(sx, sy - 1, sz, r * .05, r * .032, h, { seg: 10, color: 0xb0b6b8, kind: 2 }); for (const f of [.6, .8, .96]) K.drum(sx, sy + h * f, sz, r * .05, r * .05, r * .03, { seg: 10, open: true, color: HUE.ruby, glow: 1.2 }); frost(new V(sx, sy + h, sz), r / 36); }
      }
      K.pool(x, z, r * 1.6, .35, [.5, .8, 1]);
      return { ...d, wide: true };
    },
    market({ x, z, r, wall, dim, yaw, name }) {
      const hue = pick([0xff4f8a, 0x35e0d0, 0xffb02a, 0x7a8cff]), d = K.glass(x, z, r, { h: .36, ribs: 8, rings: 1, tint: hue, glow: .5, collar: max(3, r * .12), collarColor: wall, collarGlow: 2 * dim }), y = d.top - 1.2, top = d.top + d.H;
      K.drum(x, d.y, z, r * .97, r * .97, y - d.y, { seg: 32, color: 0x57504a, kind: 2 }).drum(x, y, z, r * .06, r * .05, d.H * .7, { seg: 10, color: HUE.iron }).drum(x, y + d.H * .45, z, r * .1, r * .15, d.H * .28, { seg: 10, color: 0xffc070, glow: 1.8 });
      for (const [R, m] of [[r * .74, floor(r * .62)], [r * .42, floor(r * .34)]]) for (let j = 0; j < m; j++) {
        if (rnd() < .14) continue; const a = j / m * TAU, X = x + cos(a) * R, Z = z + sin(a) * R, w = TAU * R / m * .72, yw = face(-cos(a), -sin(a)), c = pick([0xd8432e, 0x2aa79a, 0xf0a02c, 0x7a55c8, 0xd8d0b8, 0x3a78c8]);
        K.box(X, y, Z, w, 1.4, 2.4, { color: 0x6a5a48, kind: 2, yaw: yw }).box(X, y + 3.2, Z, w * 1.1, .4, 4, { color: c, glow: .45, yaw: yw }).box(X, y + 2.6, Z, w * .8, .3, .4, { color: 0xffe0b0, glow: 2.4, yaw: yw });
        detail(x, z, n => { for (let i = 0; i < 4; i++) n.box(X + span(-.35, .35) * w * -sin(a), y + 1.4, Z + span(-.35, .35) * w * cos(a), .7, span(.3, .9), .7, { color: pick([0xff8a3a, 0x9fd04a, 0xe8e0c8, 0xd84a6a, 0x5ab8ff]), glow: .5, yaw: rnd() }); const k = R - span(3, 5), b = a + span(-.06, .06); person(K, n, x + cos(b) * k, y, z + sin(b) * k, yw + PI + span(-.6, .6), pick([0x5a7390, 0xa05a50, 0xd0c8b4, 0xc8963c, 0x6f8a62]), { h: 1.15 }); });
      }
      for (let k = 0; k < 8; k++) { const a = k / 8 * TAU, p = [new V(x, y + d.H * .72, z), new V(x + cos(a) * r * .8, y + d.H * .32, z + sin(a) * r * .8)]; K.sag(p[0], p[1], .1, .1, 5, { color: k % 2 ? 0xffd08a : hue, glow: 2, px: .7, gone: 2500, seg: 3 }); }
      sign(name, { at: [x, top + r * .3, z], yaw, size: r * .3, color: hue, mode: 'holo', glow: 1.5 }); sign(name, { at: [x, top + r * .3, z], yaw: yaw + PI, size: r * .3, color: hue, mode: 'holo', glow: 1.5 });
      for (const s of [-1, 1]) { const F = frame(x, z, yaw, top); K.bar(F.p(s * r * .2, 0, -r * .05), F.p(s * r * .2, 0, r * .12), .3, { px: .8 }); }
      K.pool(x, z, r * 2, .3, hue === 0x35e0d0 ? [.3, 1, .9] : hue === 0x7a8cff ? [.5, .6, 1] : [1, .5, .4]);
      return { ...d, clear: true, signed: true };
    },
  };

  // A cluster: a main building of one of the kinds, an arm to a far dome, modules, and a halt on the nearest line. poor ones
  // are patched and dim. size is the main building's radius.

  let turnOf = 0;
  const RICH = ['green', 'homes', 'shop', 'market', 'tanks'], POOR = ['homes', 'shop', 'tanks', 'homes', 'market'];
  function cluster(x, z, r, { poor = false, dim = 1, type = (poor ? POOR : RICH)[turnOf++ % 5] } = {}) {
    const [d, p, i] = nearLine(x, z), live = p && !p.l.dead && d < 900, lx = live ? p.X[i] : x + span(-1, 1), lz = live ? p.Z[i] : z + span(-1, 1), yaw = face(lx - x, lz - z), F = frame(x, z, yaw), tone = poor ? { poor } : {}, wall = poor ? HUE.patch : pick([0xb3aea2, 0xc0b9aa, 0x9fa3a4]), kind = poor ? 5 : 4;
    const s = rnd() < .5 ? -1 : 1, toLine = Math.atan2(lz - z, lx - x), show = toLine + s * 1.05, name = NAMES[type][clusters.filter(c => c.type === type).length % 5], was = K.parts.length;
    const main = BUILD[type]({ x, z, r, wall, kind, poor, dim, show, yaw, name }), on = shell(main), H = main.H;
    domes.push(main); claim(x, z, r * 2.4); clusters.push({ x, z, r, type, show });

    // Cool light climbs the walls from their foot, so a cluster in a crater's shadow keeps its shape.

    for (const g of K.parts.slice(was)) { const l = g.attributes.aLook, v = g.attributes.position; if (l.getW(0) < 4 || l.getW(0) > 5 || l.getY(0)) continue; const c = g.attributes.color; for (let k = 0; k < l.count; k++) { l.setY(k, .05 + .15 * exp(-max(v.getY(k) - main.y, 0) / (r * .3))); c.setXYZ(k, c.getX(k) * .97, c.getY(k), c.getZ(k) * 1.06); } }
    skirt(x, z, r, type === 'homes' ? dim * .6 : dim, type === 'green' ? [.62, .4, .52] : type === 'tanks' ? COOL : WARM);
    if (r > 34 && !main.clear) K.crew(x, z, main, { n: 4 + round(r / 14) });

    // The crown: a cap with vents, a lamp ring and the beacon.

    const cap = main.r * .17;
    if (!main.clear) { K.drum(x, main.apex - .8, z, cap, cap * .85, main.r * .07 + .8, { seg: 12, color: 0x6f7376, kind: 2 }).drum(x, main.apex - .5, z, cap * 1.04, cap * 1.04, .5, { seg: 12, open: true, color: LINE, glow: 1.4 * dim }); mid(x, z, n => { for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; n.box(x + cos(a) * cap * .6, main.apex + main.r * .07, z + sin(a) * cap * .6, cap * .28, cap * .3, cap * .4, { color: k % 2 ? HUE.foil : 0x8a4a32, yaw: face(cos(a), sin(a)) }); } }); }
    const peak = (main.apex ?? main.top + H) + main.r * .07;
    if (type !== 'market') { K.bar(new V(x, peak - 1, z), new V(x, peak + 5, z), .3, { px: .8, gone: 4000 }); K.beacon(new V(x, peak + 5, z), HUE.ruby, { size: 1, mode: 'blink', rate: .35 }); }

    // Plates in other tones, seams, pipes, hatches and a painted number on an opaque shell.

    if (!main.clear) {
      mid(x, z, n => { for (let k = 0; k < 16; k++) { const a = rnd() * TAU, b = span(.05, .95), l = span(.08, .2); n.beam(on(a, b, .1), on(a, b + l, .1), main.r * span(.1, .24), .5, { color: pick(poor ? [0x7c6f5c, 0x8a4a32, 0x6d675d] : TONES), kind, glow: .07 }); } });
      if (type !== 'homes') { const m = 4 + floor(rnd() * 3); for (let k = 0; k < m; k++) { const a = show + PI / 2 + k / m * 4.2, e = span(.4, .8); for (let j = 0; j < 2; j++) K.beam(on(a, mix(.12, e, j / 2), .3), on(a, mix(.12, e, (j + .8) / 2), .3), main.r * .05, .4, { color: rnd() < .8 ? HUE.amber : 0xcfe6ff, glow: 1.4 * dim * (.6 + .6 * rnd()) }); } }
      detail(x, z, n => dress(K, main, { bays: 7, turn: rnd() * 6, color: poor ? 0x6a5f50 : 0x747a80, S: n }));
    }
    if (!main.signed) { const w = type === 'shop' ? r * .09 : r * .11, [at_, y_] = main.sign ?? (type === 'tanks' ? [new V(x, peak + w, z), yaw] : [(q => new V(q.x, type === 'homes' ? at(q.x, q.z) + r * .27 : main.top + r * .1, q.z))(F.p(0, r * 1.07 + 1.5)), yaw]); sign(name, { at: at_, yaw: y_, size: w, color: type === 'green' ? 0x9dff8a : type === 'tanks' ? 0x8fd4ff : type === 'homes' ? 0xffc890 : 0xffa040, mode: 'lit', glow: 1.05, ...(type === 'homes' ? { around: r * 1.07 + 1.5 } : { back: 0x1b1d20 }) }); if (type !== 'homes') sign(name, { at: at_.clone().add(new V(sin(y_) * .5, 0, -cos(y_) * .5)), yaw: y_ + PI, size: w, color: type === 'green' ? 0x9dff8a : type === 'tanks' ? 0x8fd4ff : 0xffa040, mode: 'lit', glow: 1, back: 0x1b1d20 }); if (type === 'green') for (const e of [-1, 1]) { const q = F.p(e * r * .3, r * 1.07 + 1.2); K.bar(P(q.x, 0, q.z), new V(q.x, at_.y, q.z), .3, { color: HUE.iron }); } }

    // Modules at the foot: hex pods, lit cabins and upright cans.

    const pods = type === 'homes' || type === 'tanks' ? 0 : 5, off = show + PI * .5;
    if (pods) mid(x, z, n => { for (let k = 0; k < pods; k++) { const a = off + k * .75, X = x + cos(a) * r * 1.09, Z = z + sin(a) * r * 1.09, w = r * span(.13, .23), y = at(X, Z) - .4, yw = face(cos(a), sin(a)), t = k % 3; if (t === 0) n.drum(X, y, Z, w * 1.05, w, r * .13, { seg: 6, open: true, color: wall, kind, win: 1.3 * dim }).drum(X, y + r * .13, Z, w, w * .45, w * .42, { seg: 6, color: poor ? HUE.patch : 0xb9b9a8, kind }); else if (t === 1) n.box(X, y, Z, w * 1.5, w * .9, w * 1.7, { color: pick(TONES), kind, win: 1.2 * dim, yaw: yw }).box(X, y + w * .9, Z, w * 1.6, .5, w * 1.8, { color: 0x6f7376, kind: 2, yaw: yw }); else n.drum(X, y, Z, w * .5, w * .5, w * 2, { seg: 12, color: HUE.foil, kind: 2, gloss: .5 }).drum(X, y + w * 1.4, Z, w * .52, w * .52, .5, { seg: 12, open: true, color: LINE, glow: 1.4 }); } });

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
      if (ok) { arm(mix(x, q.x, k0), mix(z, q.z, k0), q.x, q.z, max(1.8, r * .06), { kind, color: 0xa39f95, band: 1.3 * dim, windows: false, rib: 84 }); domes.push(K.dome(q.x, q.z, r2, { type: r2 < 18 ? 'hex' : 'geo', ring: 1.5 * dim, win: 1.3 * dim, color: poor ? HUE.patch : pick(TONES), ...tone })); skirt(q.x, q.z, r2, .9 * dim); claim(q.x, q.z, r2 * 1.6); }
    }

    // Gantries by the works, barrels of living space or glowing seed beds by the rest.

    const S1 = -s, g = F.p(S1 * r * 2.05, -r * .35), clear = (a, m) => !nearPath(lines, a.x, a.z, m, 1) && !nearPath(roads, a.x, a.z, m, 1) && !nearPath(belts, a.x, a.z, m, 1) && !inSite(a.x, a.z, m);
    if (r > 28 && (type === 'shop' || type === 'tanks') && clear(g, r * 1.0)) { mid(g.x, g.z, n => gantries(n, g.x, g.z, yaw + span(-.3, .3), r * 1.5, r * 1.9, { n: 6 + round(r / 12), color: type === 'shop' ? 0xb08a4a : 0xa9adae })); K.pool(g.x, g.z, r * 1.5, .3, WARM); }
    else if (type !== 'tanks') for (let k = 0, all = type === 'green' ? 4 : 2 + floor(rnd() * 2); k < all; k++) {
      const b = F.p(S1 * r * (1.5 + k * .42), span(-.3, .3) * r); if (!clear(b, 26)) continue;
      const L = r * span(.8, 1.3), w = r * .34; mid(b.x, b.z, n => { barrel(b.x, b.z, yaw + (k === all - 1 ? .2 : 0), w, L, { color: type === 'green' ? 0x7d8f86 : wall, kind, win: dim, S_: n }); if (type === 'green') { const f = frame(b.x, b.z, yaw + (k === all - 1 ? .2 : 0)); for (const e of [-.3, .3]) n.beam(f.p(e * w, -L * .46, w * .52), f.p(e * w, L * .46, w * .52), w * .12, .3, { color: 0xff58c4, glow: .8 * dim }); } if (k === 0) n.tube([[mix(x, b.x, .6), mix(z, b.z, .6)], [b.x, b.z]], 1.8, { nodes: false, rib: 30, kind, color: wall }); });
    }

    // Close up: airlocks, tanks, lockers, lamp posts, cables, a rover and people at work.

    const rim = main.wide ? r * (type === 'homes' ? 1.02 : 1.3) : r * 1.06, gate = toLine - s * .55, gx = x + cos(gate) * rim, gz = z + sin(gate) * rim, gy = at(gx, gz), ls = min(1.5, max(.9, r / 34));
    doors.push({ p: new V(gx + cos(gate) * 5.02 * ls, gy, gz + sin(gate) * 5.02 * ls), yaw: face(cos(gate), sin(gate)), s: ls, phase: rnd() * 11 });
    { const D = doors.at(-1); for (let k = 0; k < 14; k++) { const a = gate + span(-.7, .7), v = span(1.4, 3.6); grains.push({ p: new V(D.p.x, gy + span(.4, 3) * ls, D.p.z), v: [cos(a) * v, span(-.1, .8), sin(a) * v], period: 11, phase: D.phase - rnd() * .5, life: span(1.4, 2.8), size: span(1.6, 3.4), rgb: [.13, .16, .2] }); } }
    for (let k = 0, n = 3 + floor(rnd() * 4); k < n; k++) walkers.push({ x, z, R: r * (type === 'tanks' ? 1.45 : 1.3) + span(2, 14), a: k < 2 ? gate + span(-.3, .3) : rnd() * TAU, w: span(.12, .4), v: span(1, 1.7), f: rnd() * 9 });
    if (!main.clear) { const a = toLine - s * .9 + span(-.3, .3), b = span(.35, .8); weld(on(a, b, 1), r * .1); detail(x, z, n => { for (const e of [-.035, .035]) { const v = on(a + e, b - .03, .1); person(K, n, v.x, v.y, v.z, rnd() * 6, HUE.hazard, { h: 1.2, head: 0xe8e8e8 }); } const c = on(a, b - .06, .3); n.box(c.x, c.y - 1, c.z, main.r * .16, .6, 3, { color: HUE.hazard, kind: 7, yaw: face(cos(a), sin(a)) }); for (const e of [-.05, .05]) n.bar(on(a + e, b - .06, .4), on(a + e, 1.4, .5), .08, { seg: 3 }); }); }
    detail(x, z, n => {
      n.lock(gx, gz, face(cos(gate), sin(gate)), { s: ls, kind, color: wall });
      const A = gate - s * .32, R = rim + 9; parked(n, x + cos(A) * R, z + sin(A) * R, face(cos(A), sin(A)) + .4, pick([0xc9c4b6, 0xb0502c, 0x3f6f8a]));
      for (let k = 0; k < 4; k++) { const a = gate + s * (.5 + k * .9), R0 = rim * .98, R1 = r * span(1.45, 1.8); let was = null; for (let j = 0; j <= 6; j++) { const e = a + sin(j * 1.3 + k) * .03 + j * .02, m = mix(R0, R1, j / 6), v = P(x + cos(e) * m, .18, z + sin(e) * m); if (was) n.bar(was, v, .16, { seg: 4, color: [0x2a2b2e, 0x7a2c22, 0x8a6a2a][k % 3] }); was = v; } n.box(was.x, was.y - .4, was.z, 1.6, 2, 1.1, { color: HUE.crete, kind: 4, yaw: a }).box(was.x, was.y + 1.6, was.z, .5, .3, .5, { color: k % 2 ? HUE.emerald : HUE.amber, glow: 3 }); }
      for (let k = 0; k < 9; k++) { const a = rnd() * TAU, d = r * span(1.35, 1.9), X = x + cos(a) * d, Z = z + sin(a) * d, Y = at(X, Z); if (k % 3 === 0) for (let j = 0; j < 3; j++) { const Q = [X + cos(a + 1.57) * j * 4.4, Z + sin(a + 1.57) * j * 4.4]; n.drum(Q[0], at(...Q) - .4, Q[1], 1.8, 1.8, 6, { seg: 12, color: HUE.foil, kind: 2, gloss: .5 }).drum(Q[0], at(...Q) + 5.5, Q[1], 1.8, .5, .9, { seg: 12, color: HUE.foil }); } else if (k % 3 === 1) { n.box(X, Y - .2, Z, 1.6, 2.2, 1, { color: HUE.hazard, kind: 7, yaw: a }).box(X + 2, Y - .2, Z, 1.2, 1.4, 1.2, { color: HUE.red, yaw: a }); } else { n.bar(P(X, -.5, Z), P(X, 6, Z), .12, { seg: 5 }).box(X, Y + 6, Z, 1.6, .25, .6, { color: HUE.white, glow: 3, yaw: a }); } }
    });
    return main;
  }

  // A round junction hall where two lines meet: the tubes run in through its wall. A glazed platform runs round it, and its crown pulses when a train passes.

  const halls = [];
  function junction([x, z], name, h = 11) {
    const y = at(x, z) - .6, m = K.dome(x, z, 34, { type: 'rib', collar: h + 9, h: .42, ring: 1.6, ringColor: LINE, win: 0, ribs: 12, y, color: 0x9a9b98 });
    K.drum(x, y, z, 52, 44, 4, { seg: 36, color: 0x9d9a92, kind: 4 }).drum(x, y + 4, z, 44.3, 44.3, .5, { seg: 36, open: true, color: HUE.amber, glow: 1.1 });
    K.drum(x, y + 6, z, 41, 41, 1, { seg: 36, color: 0x6f7376, kind: 2 }).drum(x, y + 13, z, 41.6, 40, 1.2, { seg: 36, color: 0xa7a59d, kind: 4 }).drum(x, y + 12.6, z, 40.6, 40.6, .4, { seg: 36, open: true, color: LINE, glow: 1.5 }).drum(x, y + 7, z, 36, 36, 6, { seg: 36, open: true, color: 0xffb46a, glow: .42 });
    for (let k = 0; k < 48; k++) { const a = k / 48 * TAU; K.box(x + cos(a) * 40.4, y + 7, z + sin(a) * 40.4, .35, 6, .5, { color: 0x55595c, yaw: face(cos(a), sin(a)) }); if (k % 4 === 0) K.box(x + cos(a) * 36.4, y + 8.6, z + sin(a) * 36.4, 5.5, 2.4, .4, { color: [0x6ac8ff, 0xffd23a, 0xff6a8a][k / 4 % 3], glow: .9, yaw: face(cos(a), sin(a)) }); }
    detail(x, z, n => { for (let k = 0; k < 64; k++) { const a = rnd() * TAU, R = span(37.4, 39.4); person(K, n, x + cos(a) * R, y + 7, z + sin(a) * R, rnd() * 6, pick([0x5a7390, 0xa05a50, 0xd0c8b4, 0x4a4a54, 0xc8963c]), { h: 1.2, sit: k % 5 === 0 }); } for (let k = 0; k < 10; k++) { const a = k / 10 * TAU + .2, R = 50; n.bar(P(x + cos(a) * R, -1, z + sin(a) * R), P(x + cos(a) * R, 8, z + sin(a) * R), .16, { seg: 5 }).box(x + cos(a) * R, at(x + cos(a) * R, z + sin(a) * R) + 8, z + sin(a) * R, 1.8, .3, 1, { color: HUE.white, glow: 2, yaw: a }); } parked(n, x + 50, z + 30, 1, 0xb0502c); parked(n, x + 57, z + 27, 1.2); });
    for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + .4; K.lock(x + cos(a) * 43, z + sin(a) * 43, face(cos(a), sin(a)), { s: 1.1, y: y + .6 }); }
    for (let k = 0; k < 4; k++) { const a = k * PI / 2 + .6; sign(name, { at: [x + cos(a) * 36.6, y + 17.4, z + sin(a) * 36.6], yaw: face(cos(a), sin(a)), size: 2.8, color: 0xcfeaff, mode: 'lit', glow: .85, back: 0x15181c }); }
    K.pool(x, z, 120, .5, COOL); K.beacon(new V(x, m.apex + 2, z), HUE.white, { size: 1.6, mode: 'pulse', rate: .3 }); claim(x, z, 60); domes.push(m); halls.push({ x, z, y: m.top, apex: m.apex, k: 0 });
  }
  junction(JUNCTION.north, 'NORTH CROSS'); junction(JUNCTION.sea, 'SEA CROSS'); junction(JUNCTION.west, 'WEST CROSS'); junction(JUNCTION.lab, 'LAB CROSS');

  // The stops of the outskirts that have no stop of their own: a hall with a barrel of glass lamps, a round waiting dome and a lock toward the place.

  function halt([x, z], to, guard = false) {
    const L = hypot(to.x - x, to.z - z), u = [(to.x - x) / L, (to.z - z) / L], yaw = face(...u), F = frame(x, z, yaw), c = F.p(0, 24);
    K.box(c.x, at(c.x, c.z) - 1.5, c.z, 26, 5, 46, { color: HUE.crete, kind: 4, yaw }); barrel(c.x, c.z, yaw, 22, 44, { win: 1.6 }); const q = F.p(0, 24, 3); K.box(q.x, F.y + 3, q.z, 18, 11, 40, { color: 0x39424e, win: 1.7, yaw });
    for (let i = -2; i <= 2; i++) { const o = F.p(0, 24 + i * 9, 3), pt = b => { const a = b * PI; return F.p(cos(a) * 12, 24 + i * 9, 4 + sin(a) * 15); }; for (let j = 0; j < 7; j++) K.beam(pt(j / 7), pt((j + 1) / 7), .8, .8, { color: guard ? 0xff6a5a : LINE, glow: 1.3 }); }
    const w = F.p(28, 22); K.dome(w.x, w.z, 15, { type: 'hex', ring: 1.6, win: 1.3, collar: 5 }); const l = F.p(0, 52); K.lock(l.x, l.z, yaw, { s: 1.6 }); K.pool(x + u[0] * 24, z + u[1] * 24, 110, 1.2, guard ? [1, .55, .45] : COOL); claim(x, z, 70);
    if (guard) for (const s of [-1, 1]) { const t = F.p(s * 40, 60); K.drum(t.x, at(t.x, t.z) - 1, t.z, 5, 3.4, 18, { seg: 8, color: 0x55585c, kind: 2 }).drum(t.x, at(t.x, t.z) + 17, t.z, 5, 5, 3, { seg: 8, color: HUE.iron, win: 1.6 }); K.beacon(P(t.x, 22, t.z), HUE.ruby, { size: 1.6 }); }
  }
  await K.rest();
  halt(OUT.lovell, S.lovell); halt(OUT.agarum, S.agarum, true);
  halt(OUT.stopEast, STOP); halt(OUT.stopWest, STOP);

  // The walking corridor from Harriman Dome to Angel Arena passes Lunacent's north side under the line to the labs.

  K.tube(Array.from({ length: ceil(walk.n / 3) + 1 }, (_, i) => { const k = min(walk.n - 1, i * 3); return [walk.X[k], walk.Z[k]]; }), 3, { rib: 72, windows: true, nodes: false, bandColor: LINE, color: 0xa39f95 });
  for (const k of [.3, .62]) { const i = round(walk.n * k), x = walk.X[i], z = walk.Z[i]; K.dome(x, z, 12, { type: 'hex', collar: 7, win: 1.6, ring: 1.6, ringColor: LINE, locks: 2 }); K.pool(x, z, 50, .7, COOL); }

  // ---------- the clusters ----------

  // Hand-set ones in the small craters, then a scatter along the lines that thins out away from Lunacent.

  for (const [x, z, r, o] of [[2150, -3350, 78, {}], [-1000, 2750, 40, { poor: true, dim: .8 }], [-2600, 7600, 52, { dim: .8 }], [10300, -2500, 34, { dim: .7 }]]) cluster(x, z, r, o);
  await K.rest();
  const heart = [1800, -1500];
  const town = lines.filter(p => !p.l.dead && !p.l.guard), plain = town.filter(p => !p.l.far);
  const scatter = async (list, most, odds) => {
    for (let k = 0, made = 0; k < 9000 && made < most; k++) {
      const p = list[floor(rnd() * list.length)], i = floor(rnd() * p.n), a = rnd() * TAU, out = 90 + 420 * rnd() ** 1.6, x = p.X[i] + cos(a) * out, z = p.Z[i] + sin(a) * out, d = hypot(x - heart[0], z - heart[1]);
      if (rnd() > odds(d)) continue;
      const r = mix(62, 26, sat(d / 6500)) * span(.55, 1.15), poor = x < -2200 && z < 2000 || (hypot(x - S.tranquility.x, z - S.tranquility.z) < 1600) || rnd() < .12;
      if (!free(x, z, r * 1.9, { line: r * 1.35 + 14, tilt: r * .6 })) continue;
      cluster(x, z, r, { poor, dim: poor ? .75 : 1 }); made++;
      await K.rest();
    }
  };
  await K.rest();
  await scatter(town, low ? 18 : 27, d => exp(-d / 1600)); await scatter(plain, low ? 14 : 24, () => 1); await scatter(town, 8, d => +(d > 4500));

  // ---------- groundroads ----------

  // Gravel between low banks, with lamp posts. The road's own material takes the lamps' light as the ground does.

  const roadG = [], posts = [];
  for (const p of roads) {
    const { rough } = p.r, w = rough ? 4 : 6;
    const g = sweep(p, [[-w - 3, -.7], [-w, .85], [-2.4, .5], [2.4, .5], [w, .85], [w + 3, -.7]], null, { ground: true }, null), n = g.attributes.position.count, col = new Float32Array(n * 3), look = new Float32Array(n * 4), c = new THREE.Color();
    await K.rest();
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
    await K.rest();
    const near = made < 14, x = near ? span(-5400, 5400) : span(-9000, 10000), z = near ? span(-5600, 6200) : span(-10000, 10000), [d] = nearLine(x, z);
    if (d < 260 || d > (near ? 1100 : 2600) || !free(x, z, 46, { tilt: 5 })) continue;
    pad(x, z, span(17, 27), made++ % 2 ? 'emerald' : 'ruby');
  }
  for (let k = 0, made = 0; k < 2500 && made < 110; k++) {
    const a = rnd() * TAU, d = 1700 + 9300 * sqrt(rnd()), x = 200 + cos(a) * d, z = -400 + sin(a) * d;
    if (max(abs(x), abs(z)) > 12000 || !free(x, z, 14, { tilt: 9 })) continue;
    const h = span(8, 16), hue = made % 3 === 2 ? HUE.amber : made % 3 ? HUE.emerald : HUE.ruby;
    K.bar(P(x, -1, z), P(x, h, z), .22, { px: .8, gone: 3000, seg: 4 }); K.beacon(P(x, h + .6, z), hue, { size: 2.4, mode: 'blink', rate: span(.25, .6) });
    K.pool(x, z, 26, .5, made % 3 === 2 ? [1, .66, .3] : made % 3 ? [.2, 1, .5] : [1, .25, .3]); made++;
  }

  // ---------- comm masts, solar fields, old foundations ----------

  for (let k = 0, made = 0; k < 3000 && made < 9; k++) {
    const x = span(-6500, 7000), z = span(-6800, 7000);
    if (!free(x, z, 40, { tilt: 8 }) || nearLine(x, z)[0] > 1500) continue;
    const h = span(85, 150), top = P(x, h, z); claim(x, z, 60); made++;
    K.lattice(P(x, -1, z), top, { w: 4.4, r: .2, px: .8 }); K.drum(x, at(x, z) - 1, z, 9, 7, 4, { seg: 6, color: HUE.crete, kind: 4, win: 1 });
    await K.rest();
    for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + k; K.bar(P(x, h * .8, z), P(x + cos(a) * h * .45, 0, z + sin(a) * h * .45), .08, { px: .5, gone: 3500, seg: 3 }); K.add(new THREE.SphereGeometry(5.5, 12, 4, 0, TAU, 0, .95).rotateX(PI / 2 + .2).rotateY(a), { color: HUE.chalk, gloss: .3, at: [x + sin(a) * -2, at(x, z) + h * (.55 + i * .13), z + cos(a) * -2] }); }
    for (const f of [.5, 1]) K.beacon(P(x, h * f + 1, z), HUE.ruby, { size: 2.6, mode: 'pulse', rate: .4, phase: 0 }); K.pool(x, z, 70, .7, [1, .4, .4]);
  }
  for (let k = 0, made = 0; k < 3000 && made < 8; k++) {
    const x = span(-5500, 7000), z = span(-5500, 7000);
    if (!free(x, z, 130, { tilt: 14 }) || nearLine(x, z)[0] > 1300) continue;
    claim(x, z, 150); made++;
    const cols = 4 + floor(rnd() * 4), rows = 5 + floor(rnd() * 5);
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { if (rnd() < .08) continue; const X = x + (i - (cols - 1) / 2) * 34, Z = z + (j - (rows - 1) / 2) * 23 + sin(i * 2.1 + k) * 3, y = at(X, Z); const w = face(.93, -.36), f = [-sin(w), cos(w)]; K.add(new THREE.BoxGeometry(17, 12, .5).rotateX(-.3).rotateY(-w), { color: 0x3558b4, gloss: .85, kind: 2, at: [X, y + 8.6, Z] }); K.bar(new V(X, y - 1, Z), new V(X, y + 8, Z), .6, { seg: 4 }); K.box(X - f[0] * 1.9, y + 14.2, Z - f[1] * 1.9, 17, .35, .5, { color: 0x6aa4ff, glow: 1.5, kind: 6, yaw: w }); }
    K.dome(x + cols * 17 + 26, z, 11, { type: 'hex', win: 1.4, ring: 1.4, ringColor: HUE.bluesun }); K.pool(x, z, 150, .25, [.5, .7, 1]); K.pool(x + cols * 17 + 26, z, 50, .8, WARM);
  }

  // Footings of the first refineries: ring walls, slabs and stub columns, half under dust. Nobody hauled them off.
  // They are drawn within 3.5 km.

  for (let k = 0, made = 0; k < 3000 && made < 11; k++) {
    const x = span(-5000, 5500), z = span(-6000, 6000);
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
  await K.rest();
  const postM = K.copies(n => { n.bar(new V(0, -1, 0), new V(0, 8, 0), .2, { seg: 5, open: true }).beam(new V(0, 8, 0), new V(0, 8.4, 3), .3, .3).box(0, 8.1, 2.8, .8, .25, 1.4, { color: HUE.white, glow: 2.6 }); },
    posts.map(([x, y, z, yaw]) => new M4().compose(new V(x, y, z), q4.setFromAxisAngle(up, -yaw), one)), { moving: false });

  // Tube-lev cars, ore trays, rovers.

  const trains = [], trays = [], rovers = [];
  for (const p of lines) if (!p.l.dead) for (const way of [1, -1]) { const n = trainsOn(p); for (let k = 0; k < n; k++) trains.push({ p, off: (k + (way > 0 ? 0 : .43)) / n, cars: p.l.cars, way, lane: way * 1.95 }); }
  for (const p of belts) { const n = round(p.len / 90); for (let k = 0; k < n; k++) trays.push({ p, off: k / n, cars: 1, way: 1, lane: 0 }); }
  for (const p of roads) if (!p.r.rough) { const n = max(1, round(p.len / 900)); for (const way of [1, -1]) for (let k = 0; k < n; k++) rovers.push({ p, off: (k + rnd() * .5) / n, cars: 1, way, lane: way * 2.6 }); }
  const many = (list, fill) => K.copies(fill, Array.from({ length: list.reduce((s, c) => s + c.cars, 0) }, () => zero), { moving: true });
  const carM = many(trains, n => {
    n.box(0, -1.5, 0, 2.7, 1.1, 15, { color: 0x878e94, gloss: .6, kind: 2 }).box(0, .75, 0, 2.7, .35, 15, { color: 0x878e94, gloss: .6 }).box(0, 1.1, 0, 1.9, .4, 14, { color: 0x5c6468 }).box(0, -.4, 0, 2, 1.15, 14.6, { color: 0xffc98a, glow: .55 }).box(0, 1.5, 0, .4, .12, 13, { color: 0xbfd8ff, glow: 1.6, kind: 6 });
    for (const s of [-1, 1]) {
      for (let k = 0; k < 6; k++) { const z = -6 + k * 2.4; n.box(s * 1.28, -.4, z - 1.2, .2, 1.15, k % 3 ? .35 : 1, { color: 0x6d7479 }); if (k * 5 % 6 < 4) n.box(s * 1.05, -.4, z + (k % 2 ? .3 : -.2), .2, .62, .55, { color: 0x15161a }).box(s * 1.05, .22, z + (k % 2 ? .3 : -.2), .2, .3, .3, { color: 0x15161a }); }
      n.box(s * 1.37, -.75, 0, .06, .16, 14.6, { color: LINE, glow: 1.1 });
    }
  });

  // Each train wears its line's color on the nose and a red lamp at its tail.

  const ends = () => trains.map(() => ({ cars: 1 })), noseM = many(ends(), n => {
    const g = new THREE.BoxGeometry(2.7, 2.3, 4).translate(0, -.35, 9.4), v = g.attributes.position; for (let i = 0; i < v.count; i++) if (v.getZ(i) > 9) { v.setX(i, v.getX(i) * .6); v.setY(i, v.getY(i) > 0 ? .1 : -1.4); } g.computeVertexNormals();
    n.add(g, { color: 0xffffff, gloss: .6, glow: .3 }).box(0, -.25, 9.6, 1.9, .5, 3, { color: 0x10151b, gloss: .9 }); for (const s of [-1, 1]) n.box(s * .55, -1.15, 11.35, .5, .3, .12, { color: 0xffffff, glow: 4 }).box(s * 1.4, -1.3, 7, .08, .5, 5, { color: 0xffffff, glow: .9 });
  }), tailM = many(ends(), n => { n.box(0, -.9, -7.7, 2.2, .35, .3, { color: 0xff2a22, glow: 3.4 }).box(0, .3, -7.65, .9, .2, .2, { color: 0xff2a22, glow: 2.4 }); });
  { const c = new THREE.Color(), HUES = [0x2f8fff, 0xffa81e, 0xff4a5a, 0x3fd08a, 0xb06aff, 0xff7a2a, 0x30c8d8]; trains.forEach((q, i) => noseM.setColorAt(i, c.set(q.p.l.guard ? 0xff3030 : HUES[lines.indexOf(q.p) % 7]))); }

  const trayM = many(trays, n => { n.box(0, 0, 0, 3.4, .6, 7, { color: HUE.iron }).add(new THREE.IcosahedronGeometry(1.9, 0).scale(1, .7, 1.7), { color: 0x4a443a, at: [0, 1, 0] }).box(0, .4, 3.4, 3, .4, .4, { color: 0xffb050, glow: 3 }); });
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
  // Beside the lines, in turn: a service hut, switch boxes, a lamp mast with a sign, a parked rover, stacked pipe. A cable
  // trough follows the line, and every sixth pylon carries its number.

  for (const p of lines) if (!p.l.dead) {
    const step = p.l.far ? 7 : 4;
    for (let i = 5, k = 0; i < p.n - 5; i += step, k++) {
      if (inCut(p.l, p.S[i] / p.len) > 0 || p.Y[i] - p.G[i] > 24 || p.Y[i] - p.G[i] < 6) continue;
      const [sx, sz] = sideOf(p, i), e = k % 4 < 2 ? 1 : -1, q = (d, a = 0) => [p.X[i] + sx * e * d + sz * a, p.Z[i] + sz * e * d - sx * a], yaw = face(-sx * e, -sz * e), t = k % 5, c = q(13), id = `${p.l.name[0]}${i}`;
      if (nearPath(roads, ...c, 12, 2) || taken.some(([a, b, r]) => hypot(a - c[0], b - c[1]) < r * .55)) continue;
      detail(...c, n => {
        const y = at(...c), bx = (d, a, h, w, t_, l, o) => { const v = q(d, a); n.box(v[0], at(...v) + h, v[1], w, t_, l, { yaw, ...o }); };
        if (t === 0) { bx(14, 0, -.6, 9, 5, 6, { color: HUE.crete, kind: 4, win: .8 }); bx(14, 0, 4.4, 10, .6, 7, { color: 0x6f7376, kind: 2 }); bx(10.8, 0, 0, 2, 3, .3, { color: 0xffb870, glow: 1.1 }); bx(14, 3, 5, 1.6, 1.4, 1.6, { color: HUE.foil, kind: 2 }); }
        if (t === 1 || t === 3) for (let j = 0; j < 3; j++) { bx(11, j * 2.6, -.3, 1.8, 2.4 + j % 2, 1.2, { color: j % 2 ? 0x5d6f7c : HUE.patch, kind: 2 }); bx(10.3, j * 2.6, 1.6, .3, .25, .1, { color: j % 2 ? HUE.emerald : HUE.amber, glow: 3 }); }
        if (t === 2) parked(n, ...c, yaw + 1.3, [0xc9c4b6, 0xb0502c, 0x3f6f8a][k % 3]);
        if (t === 4) for (let j = 0; j < 6; j++) { const a = q(12 + j % 3 * 1.3 + (j > 2 ? .65 : 0), -5), b = q(12 + j % 3 * 1.3 + (j > 2 ? .65 : 0), 5), h = .6 + (j > 2 ? 1.1 : 0); n.bar(P(a[0], h, a[1]), P(b[0], h, b[1]), .6, { seg: 8, color: 0x8d8f8e }); }
        if (t === 3) { const v = q(12, -5); n.bar(P(v[0], -1, v[1]), P(v[0], 7, v[1]), .16, { seg: 5 }).box(v[0], y + 6.8, v[1], 2, .3, 1, { color: HUE.white, glow: 2.4, yaw }); }
        for (let j = i; j < min(p.n - 1, i + step); j++) { const [ax, az] = sideOf(p, j), [bx_, bz] = sideOf(p, j + 1); n.beam(P(p.X[j] + ax * e * 8.4, .1, p.Z[j] + az * e * 8.4), P(p.X[j + 1] + bx_ * e * 8.4, .1, p.Z[j + 1] + bz * e * 8.4), 1.1, .7, { color: 0x8a857a, kind: 2 }); }
      });
      if (t % 5 === 3 || t === 1) { const v = q(12, -5); sign(t === 1 ? id : `${p.l.name} ${floor(p.S[i] / 100)}`, { at: t === 1 ? [q(9.9, 2.6)[0], at(...c) + 3.4, q(9.9, 2.6)[1]] : [v[0], at(...v) + 5.2, v[1]], yaw, size: 1.1, color: 0xffc46a, mode: 'lit', glow: 1.3, back: 0x15181c }); }
      if (t === 3) K.pool(...q(12, -5), 22, .5, WARM); else if (t === 0) K.pool(...q(8), 20, .5, WARM);
    }
  }

  // A repair gang has one bank of the labs' line open: lamps on masts, a crane rover, barriers and welders on the tube.

  {
    const p = lines.find(q => q.l.name === 'labs'), i = round(p.n * .71), [sx, sz] = sideOf(p, i), q = (d, a = 0) => [p.X[i] + sx * d - sz * a, p.Z[i] + sz * d + sx * a], yaw = face(-sx, -sz);
    for (const a of [-16, 0, 15]) weld(vec(p, i, R + .4).add(new V(-sz * a, 0, sx * a)), 6);
    for (const a of [-26, 26]) { const m = q(30, a); K.bar(P(m[0], -1, m[1]), P(m[0], 14, m[1]), .25, { px: .8 }); for (let k = -1; k <= 1; k++) K.box(m[0] - sz * k * 1.6, at(...m) + 13, m[1] + sx * k * 1.6, 1.3, 1, .5, { color: HUE.white, glow: 4, yaw }); K.pool(...q(18, a * .7), 46, .9, [1, .9, .75]); }
    detail(p.X[i], p.Z[i], n => {
      parked(n, ...q(30, 4), yaw + 1.5, HUE.hazard); parked(n, ...q(38, -14), yaw + .4);
      const a = P(...[q(30, 6)[0], 3, q(30, 6)[1]]), b = vec(p, i, 14).add(new V(sx * 4, 0, sz * 4)); n.lattice(a, b, { w: 1.6, r: .12, color: HUE.hazard }); n.bar(b, b.clone().add(new V(0, -7, 0)), .1, { seg: 4 }).box(b.x, b.y - 8.6, b.z, 4, 1.6, 6, { color: 0x9fc4d8, gloss: .6, yaw });
      for (let k = 0; k < 11; k++) { const v = q(22 + sin(k) * 2, (k - 5) * 5); n.box(v[0], at(...v), v[1], 3.4, 1.3, .3, { color: HUE.hazard, kind: 7, yaw }).box(v[0], at(...v) + 1.3, v[1], .3, .35, .3, { color: k % 2 ? HUE.red : HUE.amber, glow: 3 }); }
      for (const k of [-15, -2, 2, 13]) { const v = vec(p, i, R).add(new V(-sz * k, 0, sx * k)); person(K, n, v.x, v.y, v.z, rnd() * 6, 0xe07a24, { h: 1.2, head: 0xe8e8e8, sit: true }); }
      for (let k = 0; k < 7; k++) { const v = q(span(16, 34), span(-24, 24)); person(K, n, v[0], at(...v), v[1], rnd() * 6, k % 2 ? 0xe07a24 : 0xd8d4c8, { h: 1.2, head: 0xe8e8e8 }); }
    });
  }

  // Sparks, frost and weld light of all clusters, one draw each.

  const fx = [glows(K, welds), embers(K, grains)], WALK = 40, footM = K.copies(n => figure(n, { suit: 0xc4beb0, trim: 0xd07a2a, lamp: 5 }), Array.from({ length: WALK }, () => zero), { moving: true }), doorM = many(doors.map(() => ({ cars: 1 })), n => { n.box(0, 0, 0, 2.7, 3.2, .16, { color: 0xffd9a0, glow: 1.9 }); });
  await K.rest();
  const crownM = many(halls.map(() => ({ cars: 1 })), n => { n.drum(0, -1.6, 0, 9, 8, 1.4, { seg: 24, open: true, color: 0xffffff, glow: 1 }); }), tint = new THREE.Color();
  halls.forEach((h, i) => { crownM.setMatrixAt(i, new M4().makeTranslation(h.x, h.apex, h.z)); crownM.setColorAt(i, tint.setScalar(.2)); });
  const near = [];
  await K.rest();
  for (const { seen, list } of cells.values()) { const m = await K.part(async n => { for (const d of list) { await K.rest(); d.fill(n); } }), b = new THREE.Box2().setFromPoints(list.map(d => new THREE.Vector2(d.x, d.z))); m.traverse(o => { o.userData.noShadow = seen < 2000; }); m.visible = seen > 2000; near.push({ m, b, seen }); }

  // The merged shapes in four quarters, so the renderer skips what lies behind the camera.

  const quarters = [[], [], [], []], bulk = K.parts.splice(0);
  await K.rest();
  for (const g of bulk) { if (g.slim) { K.parts.push(g); continue; } g.computeBoundingSphere(); const c = g.boundingSphere.center; quarters[(c.x > 1400 ? 1 : 0) + (c.z > -1500 ? 2 : 0)].push(g); }
  for (const q of quarters) if (q.length) await K.rest(), K.part(n => { for (const g of q) n.parts.push(g); }).userData.noShadow = false;

  // ---------- motion ----------

  const m = new M4(), pos = new V(), fxx = new V(), fy = new V(), fz = new V(), flat = new THREE.Vector2(), a = new V(), b = new V();
  function along(p, s, lane, lift, way) {
    let lo = 0, hi = p.n - 1;
    while (hi - lo > 1) { const c = lo + hi >> 1; if (p.S[c] <= s) lo = c; else hi = c; }
    const k = sat((s - p.S[lo]) / (p.S[hi] - p.S[lo]));
    fz.set(p.X[hi] - p.X[lo], p.Y[hi] - p.Y[lo], p.Z[hi] - p.Z[lo]).normalize();
    fxx.set(fz.z, 0, -fz.x).normalize();
    pos.set(mix(p.X[lo], p.X[hi], k), mix(p.Y[lo], p.Y[hi], k) + lift, mix(p.Z[lo], p.Z[hi], k)).addScaledVector(fxx, lane);
    if (way < 0) { fxx.negate(); fz.negate(); }
    fy.crossVectors(fz, fxx);
    return m.makeBasis(fxx, fy, fz).setPosition(pos);
  }

  // The nearest clusters' people lope to and fro on their beats, and each main lock opens for a moment with a puff of vapor.

  const feet = walkers.map(w => ({ w, d: 0 }));
  function life(t, cam) {
    const c = cam.position, on = c.y < 2200;
    for (const o of [...fx, footM, doorM]) o.visible = on;
    if (!on) return;
    for (const f of feet) f.d = hypot(f.w.x - c.x, f.w.z - c.z);
    const list = feet.filter(f => f.d < 900).sort((a, b) => a.d - b.d).slice(0, WALK);
    for (let i = 0; i < WALK; i++) {
      if (i >= list.length) { footM.setMatrixAt(i, zero); continue; }
      const { w } = list[i], L = w.w * w.R, u = (t * w.v + w.f * 20) % (2 * L), k = u < L ? u / L : 2 - u / L, a = w.a + (k - .5) * w.w, way = u < L ? 1 : -1, x = w.x + cos(a) * w.R, z = w.z + sin(a) * w.R;
      footM.setMatrixAt(i, m.makeRotationY(Math.atan2(-sin(a) * way, cos(a) * way)).scale(one.setScalar(1.15)).setPosition(x, at(x, z) + .25 * abs(sin(t * 2.4 + w.f)), z));
    }
    footM.instanceMatrix.needsUpdate = true;
    doors.forEach((q, i) => { const u = (t + q.phase) % 11, k = u < 4 ? sat(u / .7) * sat((4 - u) / .7) : 0; doorM.setMatrixAt(i, k ? m.compose(q.p, q4.setFromAxisAngle(up, -q.yaw), one.set(q.s, q.s * k, q.s)) : zero); });
    doorM.instanceMatrix.needsUpdate = true;
  }

  // Each convoy runs from end to end and starts again. Its cars hide while they are past an end.

  function fleet(mesh, list, t, speed, gap, lift, heads = false) {
    let n = 0, j = 0;
    for (const c of list) {
      const full = c.p.len + gap * c.cars, f = t * speed / full + c.off, s = (f - floor(f)) * full;
      for (let k = 0; k < c.cars; k++) { const d = s - k * gap, out = d < 9 || d > c.p.len - 9; mesh.setMatrixAt(n++, out ? zero : along(c.p, c.way > 0 ? d : c.p.len - d, c.lane, lift, c.way));
        if (!heads || k && k < c.cars - 1) continue;
        if (!k) { noseM.setMatrixAt(j, out ? zero : m); if (!out) for (const h of halls) h.k = max(h.k, 1 - hypot(pos.x - h.x, pos.z - h.z) / 260); }
        if (k === c.cars - 1) tailM.setMatrixAt(j, out ? zero : m);
      }
      j++;
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
  return {
    clusters,
    update(t, dt, cam) {
      for (const h of halls) h.k = 0;
      fleet(carM, trains, t, SPEED, 16, -.6, true); noseM.instanceMatrix.needsUpdate = tailM.instanceMatrix.needsUpdate = true;
      halls.forEach((h, i) => crownM.setColorAt(i, tint.setRGB(.55, .85, 1).multiplyScalar(.25 + 2.2 * h.k * (.6 + .4 * sin(t * 9))))); crownM.instanceColor.needsUpdate = true;
      life(t, cam);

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
