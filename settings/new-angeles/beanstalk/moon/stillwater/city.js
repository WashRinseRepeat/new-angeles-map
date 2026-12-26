// The city between the landmarks: bolster halls in rows on a round street plan, shaft lids, can stacks, yards, trams,
// freight belts and roads. An empty strip, the Clear, runs east and west past the first landing site, so nothing shades
// it at sunrise. INVENTED.

import { slim, slimOf } from './plumb.js';

export const site = { x: 0, z: 0 };

// Ground the landmarks need for themselves: x, z, radius.

export const KEEP = [[0, 4400, 760], [2300, -900, 330], [1500, -2400, 460], [1400, 2300, 170], [1540, 2620, 260], [-1950, 350, 130], [-1434, 350, 190], [3000, 2900, 560], [-2400, -2700, 480], [-2350, 2500, 560], [-2950, 1850, 420], [-1750, 3150, 400], [-4300, -300, 420], [5600, 1400, 700], [-2221, 608, 42], [-2340, 600, 42], [-2286, 484, 42], [-2393, 435, 42], [-2300, 350, 42], [-2393, 265, 42], [-2286, 216, 42], [-2340, 100, 42], [-2221, 92, 42]];

// Tram lines from point to point, x and z. The line to the launch track branches off just west of the Gyre's stop.

export const LINES = [[[250, 1020], [1180, 2160]], [[1180, 2160], [480, 4290]], [[1180, 2160], [1800, 2160]], [[1800, 2160], [2700, 2780]], [[-1030, -180], [-1434, 60]], [[-1434, 60], [-2000, -20]], [[-2000, -20], [-2600, -60]], [[-2600, -60], [-4180, -280]], [[-700, -780], [-1900, -2350]], [[-1900, -2350], [-2500, -2230]], [[-2500, -2230], [-3000, -2400]], [[-3000, -2400], [-3900, -2700]], [[-3900, -2700], [-5200, -4950]], [[830, -640], [1935, -721]], [[1935, -721], [2060, -730]], [[1935, -721], [1900, -1400]], [[1900, -1400], [1880, -2300]], [[1030, 200], [4950, 1400]], [[-740, 745], [-1820, 1900]]];

// The same lines joined into runs. from is the run that a branch leaves. stop marks an end that no landmark serves.

const RUNS = [
  { pts: [[250, 1020], [1180, 2160], [480, 4290]] },
  { pts: [[1180, 2160], [1800, 2160], [2700, 2780]], from: 0, stop: true },
  { pts: [[-1030, -180], [-1434, 60], [-2000, -20], [-2600, -60], [-4180, -280]], stop: true },
  { pts: [[-700, -780], [-1900, -2350], [-2500, -2230], [-3000, -2400], [-3900, -2700], [-5200, -4950]] },
  { pts: [[830, -640], [1935, -721], [2060, -730]] },
  { pts: [[1935, -721], [1900, -1400], [1880, -2300]], from: 4, stop: true },
  { pts: [[1030, 200], [4950, 1400]] },
  { pts: [[-740, 745], [-1820, 1900]], stop: true },
];

// Freight belts from the furnaces: north to the launch track, and south to the port.

const BELTS = [[[-4450, -790], [-4060, -1800], [-3950, -3100], [-4500, -4200], [-5150, -4760]], [[-4180, 210], [-3980, 1150], [-3700, 2500], [-3000, 3560], [-1900, 4230], [-790, 4460]]];

const CLEAR = [1250, 1550], LOOP = 1050, HALL = 114, PITCH = 27;

export default function build(K) {
  const { THREE, V, HUE, P, at, rnd, lerp, TAU, group, quality } = K, { PI, abs, sin, cos, hypot, min, max, round, floor } = Math;
  const sat = v => min(1, max(0, v)), M4 = THREE.Matrix4;
  const segGap = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], k = sat(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)); return hypot(x - a[0] - dx * k, z - a[1] - dz * k); };
  const inKeep = (x, z, m = 0) => KEEP.some(([kx, kz, r]) => hypot(x - kx, z - kz) < r + m);
  const outside = z => max(CLEAR[0] - z, z - CLEAR[1]);

  // ---------- lamps ----------

  // Every lamp of the city is one point: position, then size in meters, brightness and kind (0 street, 1 load lamp, 2 white).

  const dots = [], posts = [], lamp = (x, y, z, size = 1, k = 1, kind = 0) => dots.push(x, y, z, size, k, kind);
  const WARM = [1, .66, .34], COOL = [.86, .9, 1];

  // Districts differ: some sectors burn bright, some lie dark, and all fade toward the city's edge.

  const hash = (a, b) => { const v = sin(a * 127.1 + b * 311.7) * 43758.5453; return v - floor(v); };
  const lum = (x, z) => { const r = hypot(x, z); return (.4 + .8 * hash(floor((Math.atan2(z, x) / TAU + 1) * 16), floor(r / 420))) * lerp(1.15, .65, sat((r - 1050) / 2300)); };

  // A pool of lamp light. Where pools overlap, each new one gets only the light that is still missing.

  const lights = new Map(), FULL = 2.8, CELL = 64;
  const pool = (x, z, r, k, rgb = WARM) => {
    const i = floor(x / CELL), j = floor(z / CELL);
    let sum = 0;
    for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const l of lights.get((i + a) * 4096 + j + b) ?? []) { const d = max(0, 1 - hypot(l[0] - x, l[1] - z) / l[2]), q = d * d; sum += l[3] * q * (1 + 5 * q * d); }
    k = min(k, (FULL - sum) / 6);
    if (k < .03) return;
    const c = i * 4096 + j;
    if (!lights.has(c)) lights.set(c, []);
    lights.get(c).push([x, z, r, k]);
    K.pool(x, z, r, k, rgb);
  };

  // A street lamp with its post. wide marks the avenues, which stay bright from far away.

  const street = (x, z, cool = false, r = 34, k = .4, wide = false) => {
    if (inKeep(x, z) || outside(z) < 4 || TALL.some(([a, b, q]) => hypot(x - a, z - b) < q * .6)) return;
    const y = at(x, z), l = wide ? 1 : lum(x, z);
    posts.push([x, y, z]);
    lamp(x, y + 7.8, z, 1.1, wide ? 1.8 : l, (cool ? 2 : 0) + (wide ? 3 : 0));
    pool(x, z, r, k * (wide ? 1.15 : .35 + .65 * l), cool ? COOL : WARM);
  };

  // Ground under the tall works: x, z, radius.

  const TALL = [];

  // ---------- paths, roads and trestles ----------

  // A line of evenly spaced points with a height for each. rise(x, z, i, n) is the height over the ground.

  function path(pts, step, rise, even = 0) {
    const out = [];
    for (let i = 0; i + 1 < pts.length; i++) {
      const [a, b] = [pts[i], pts[i + 1]], n = max(1, round(hypot(b[0] - a[0], b[1] - a[1]) / step));
      for (let k = i ? 1 : 0; k <= n; k++) out.push([lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n)]);
    }
    const n = out.length, g = out.map(([x, z]) => at(x, z)), X = new Float32Array(n), Y = new Float32Array(n), Z = new Float32Array(n), S = new Float32Array(n), H = new Float32Array(n);
    out.forEach(([x, z], i) => {
      let s = 0, w = 0;
      for (let k = -even; k <= even; k++) { const j = i + k; if (j < 0 || j >= n) continue; const q = even + 1 - abs(k); s += g[j] * q; w += q; }
      const e = min(i, n - 1 - i) / max(1, even);
      X[i] = x; Z[i] = z; H[i] = rise(x, z, i, n); Y[i] = lerp(g[i], s / w, sat(e)) + H[i];
      S[i] = i ? S[i - 1] + hypot(x - X[i - 1], z - Z[i - 1]) : 0;
    });
    return { X, Y, Z, S, H, n, len: S[n - 1] };
  }

  // A road that lies on the ground, w wide, with sunk sides. ok(x, z, i) leaves gaps. Pieces under 60 m are left out.
  // curb(i) adds a raised curb on both sides.

  const dark = new THREE.Color(0x33353a), plate = new THREE.Color();
  function ribbon(pts, w, lift, o, ok = () => true, curb = null) {
    const pos = [], col = [], n = pts.length, ends = [];
    plate.set(o.color);
    let run = [];
    const flush = () => {
      let len = 0;
      for (let i = 1; i < run.length; i++) len += hypot(run[i].x - run[i - 1].x, run[i].z - run[i - 1].z);
      if (len >= 60) {
        ends.push(run[0], run.at(-1));
        for (let i = 1; i < run.length; i++) {
          const [a, b] = [run[i - 1], run[i]], up = curb && curb(a.i) && curb(b.i), A = up ? a.high : a.low, B = up ? b.high : b.low;
          for (let k = 0; k + 1 < A.length; k++) { pos.push(...A[k], ...A[k + 1], ...B[k], ...B[k], ...A[k + 1], ...B[k + 1]); const c = up && k !== 3 ? dark : plate; for (let q = 0; q < 6; q++) col.push(c.r, c.g, c.b); }
        }
      }
      run = [];
    };
    for (let i = 0; i < n; i++) {
      const [x, z] = pts[i];
      if (!ok(x, z, i)) { flush(); continue; }
      const a = pts[max(0, i - 1)], b = pts[min(n - 1, i + 1)], L = hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L;
      const e = (s, h) => { const ex = x + nx * s, ez = z + nz * s; return [ex, at(ex, ez) + h, ez]; }, d = w / 2, foot = -1.4;
      run.push({
        x, z, i, low: [e(-d - .5, foot), e(-d, lift), e(d, lift), e(d + .5, foot)],
        high: curb && [e(-d - .6, foot), e(-d - .6, lift + 1), e(-d, lift + 1), e(-d, lift), e(d, lift), e(d, lift + 1), e(d + .6, lift + 1), e(d + .6, foot)],
      });
    }
    flush();
    if (!pos.length) return ends;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    K.add(g, o);
    return ends;
  }

  // Kind 4 is a road of six-sided cast plates, drawn by the city's shader.

  const ROAD = { color: 0x434446, gloss: .4, kind: 4 };

  // A round plate where roads meet or end.

  function pad(x, z, lift = 1.4, r = 12) {
    const pos = [], q = (a, s, h) => { const px = x + cos(a) * s, pz = z + sin(a) * s; return [px, at(px, pz) + h, pz]; };
    for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, b = (i + 1) / 16 * TAU, A = q(a, r, lift), B = q(b, r, lift); pos.push(...q(0, 0, lift), ...B, ...A, ...A, ...B, ...q(a, r + .5, -1.4), ...B, ...q(b, r + .5, -1.4), ...q(a, r + .5, -1.4)); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    K.add(g, ROAD);
  }

  // Where a line dips under the Clear, the strip above it stays untouched. On each side the line runs into a wedge of
  // soil with a dark mouth. w and h are the mouth's width and height, off its middle beside the line.

  function under(p, w, h, off = 0) {
    for (let i = 1; i < p.n; i++) {
      const m = h * .2, a = p.H[i - 1], b = p.H[i];
      if ((a < m) === (b < m)) continue;
      const k = (m - a) / (b - a), s = b < a ? 1 : -1, dx = (p.X[i] - p.X[i - 1]) * s, dz = (p.Z[i] - p.Z[i - 1]) * s, L = hypot(dx, dz), ux = dx / L, uz = dz / L, sx = -uz * s, sz = ux * s, long = h * 5.2;
      const x = lerp(p.X[i - 1], p.X[i], k) + sx * off, z = lerp(p.Z[i - 1], p.Z[i], k) + sz * off;
      const q = (e, f, y) => { const px = x + sx * e + ux * f, pz = z + sz * e + uz * f; return new V(px, at(px, pz) + y, pz); }, d = w / 2, pos = [], quad = (...c) => { for (const v of [c[0], c[1], c[2], c[0], c[2], c[3]]) pos.push(v.x, v.y, v.z); };

      // The roof falls back to the ground, and wing walls slope down beside the road.

      quad(q(-d, 0, h), q(d, 0, h), q(d, long, .1), q(-d, long, .1));
      for (const e of [-1, 1]) { quad(q(e * d, 0, h), q(e * d, long, .1), q(e * (d + 1), long, -.4), q(e * (d + h * 1.3), 0, -.4)); quad(q(e * d, 0, h), q(e * (d + h * 1.3), 0, -.4), q(e * (d + 3), -h * 1.5, -.4), q(e * (d + .6), -h * 1.5, .2)); }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.computeVertexNormals();
      K.add(g, { color: HUE.block, kind: 3, gloss: 0 });
      for (const e of [-1, 1]) { K.beam(q(e * d, .2, -1), q(e * d, .2, h), 1.1, 1.6, { color: HUE.basalt, gloss: .3 }); K.beam(q(e * (d - .9), 1.4, .8), q(e * (d - .9), 1.4, h - 1.2), .25, .3, { color: HUE.amber, glow: 1.8 }); }
      K.beam(q(-d - .5, .2, h), q(d + .5, .2, h), 1.6, 1.4, { color: HUE.basalt, gloss: .3 }).beam(q(-d + 1, 1.2, h - 1), q(d - 1, 1.2, h - 1), .3, .3, { color: HUE.amber, glow: 1.8 });
      K.beam(q(-d, long * .45, h * .2), q(d, long * .45, h * .2), .4, h * .7, { color: 0x0b0b0c, gloss: 0 });
      const l = q(0, -10, 0);
      pool(l.x, l.z, 34, .3, WARM);
    }
  }
  const dip = (top, ramp) => (x, z) => lerp(-7, top, THREE.MathUtils.smoothstep(outside(z), -10, ramp));

  // Turns the corners of a line into arcs of radius R.

  function bend(pts, R) {
    const out = [pts[0]], mid = [];
    for (let i = 1; i + 1 < pts.length; i++) {
      const [a, b, c] = [pts[i - 1], pts[i], pts[i + 1]], l = hypot(b[0] - a[0], b[1] - a[1]), k = hypot(c[0] - b[0], c[1] - b[1]), ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, vx = (c[0] - b[0]) / k, vz = (c[1] - b[1]) / k;
      const cross = ux * vz - uz * vx, turn = Math.atan2(abs(cross), ux * vx + uz * vz), e = Math.sign(cross) || 1, r = min(R, .45 * min(l, k) / Math.tan(turn / 2 + 1e-4)), t = r * Math.tan(turn / 2), n = max(2, round(r * turn / 10));
      const ox = -uz * e * r, oz = ux * e * r, cx = b[0] - ux * t + ox, cz = b[1] - uz * t + oz, spin = f => { const g = e * turn * f, C = cos(g), S = sin(g); return [cx - ox * C + oz * S, cz - ox * S - oz * C]; };
      if (r * turn < 6) { out.push(b); mid.push(b); continue; }
      for (let j = 0; j <= n; j++) out.push(spin(j / n));
      mid.push(spin(.5));
    }
    out.push(pts.at(-1));
    return { pts: out, mid };
  }

  // A deck on trestles, closed at both ends. Trestles stand at least 20 m apart, and none stands under a station.

  function tramLine(p, wide = 3.4) {
    const deck = [], g = new THREE.BufferGeometry(), cap = c => deck.push(...c[0], ...c[1], ...c[2], ...c[0], ...c[2], ...c[3]);
    let was = null, leg = -99, count = 0;
    for (let i = 0; i < p.n; i++) {
      const a = max(0, i - 1), b = min(p.n - 1, i + 1), L = hypot(p.X[b] - p.X[a], p.Z[b] - p.Z[a]), sx = -(p.Z[b] - p.Z[a]) / L, sz = (p.X[b] - p.X[a]) / L, t = new V(p.X[i], p.Y[i], p.Z[i]);
      if (p.H[i] > 3 && p.S[i] - leg > 19.5 && !HUBS.some(h => hypot(h.x - t.x, h.z - t.z) < 20)) {
        leg = p.S[i];
        for (const k of [-1, 1]) K.bar(P(t.x + sx * 4 * k, -2, t.z + sz * 4 * k), new V(t.x + sx * 1.2 * k, t.y - .6, t.z + sz * 1.2 * k), .55, { seg: 3 });
        if (count++ % (hypot(t.x, t.z) > 3500 ? 5 : 2) === 1) lamp(t.x + sx * 1.9, t.y + .9, t.z + sz * 1.9, .7, .55, 2);
      }
      const c = [[-1, -.6], [-1, .5], [1, .5], [1, -.6], [-1, -.6]].map(([u, h]) => [t.x + sx * u * wide / 2, t.y + h, t.z + sz * u * wide / 2]);
      if (i && min(p.H[i], p.H[i - 1]) > -4) for (let k = 0; k < 4; k++) deck.push(...was[k], ...c[k], ...was[k + 1], ...was[k + 1], ...c[k], ...c[k + 1]);
      if (!i || i === p.n - 1) cap(c);
      was = c;
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(deck, 3));
    g.computeVertexNormals();
    K.add(g, { color: HUE.iron, gloss: .5 });
    under(p, 14, 9, 4.7);
  }

  // A station on a round deck where a branch leaves a line. The trams pass between its posts.

  function hub({ x, z, y }) {
    K.drum(x, y - 1, z, 12, 13, 1.35, { seg: 24, color: HUE.iron, gloss: .4 }).drum(x, y - .55, z, 13.15, 13.15, .5, { seg: 24, open: true, color: HUE.amber, glow: 1.1 });
    K.drum(x, y + 7.2, z, 11.5, 3, 2.6, { seg: 20, color: 0x55585b, kind: 2 }).drum(x, y + 6.9, z, 11.7, 11.7, .5, { seg: 20, open: true, color: HUE.basalt }).drum(x, y + 7, z, 7, 7, .15, { seg: 20, color: HUE.amber, glow: .9 });
    for (let i = 0; i < 6; i++) { const a = (i + .5) / 6 * TAU, c = cos(a), s = sin(a); K.bar(P(x + c * 11.5, -2, z + s * 11.5), new V(x + c * 9, y - .8, z + s * 9), .8, { seg: 6 }).bar(new V(x + c * 10.5, y, z + s * 10.5), new V(x + c * 10.5, y + 7.2, z + s * 10.5), .3, { seg: 4 }); lamp(x + c * 12.6, y + 1.4, z + s * 12.6, .8, 1, 2); }
    K.box(x + 6, at(x + 6, z - 14) - 1, z - 14, 3.4, y + 5 - at(x + 6, z - 14), 3.4, { color: HUE.foil, kind: 2, win: 1 });
    lamp(x, y + 11, z, 1.8, 1.8, 1);
    pool(x, z, 44, .2, WARM);
  }

  // The last stop of a line: the deck runs into an open tube with a lit end wall. Waiting rooms stand beside it, level
  // with the deck, and a lift goes down to the ground.

  function stop(p) {
    const n = p.n - 1, x = p.X[n], z = p.Z[n], y = p.Y[n] + .5, L = hypot(x - p.X[n - 1], z - p.Z[n - 1]), ux = (x - p.X[n - 1]) / L, uz = (z - p.Z[n - 1]) / L, q = (f, s, h) => new V(x + ux * f + uz * s, y + h, z + uz * f - ux * s), yaw = Math.atan2(-ux, uz);
    K.bar(q(-31, 0, 1.9), q(1, 0, 1.9), 4.7, { seg: 16, open: true, color: 0x6d6f70, kind: 2, gloss: .3 });
    for (const f of [-31, -15, .5]) K.bar(q(f - .5, 0, 1.9), q(f + .5, 0, 1.9), 5.1, { seg: 16, open: true, color: HUE.iron, gloss: .5 });
    K.bar(q(.3, 0, 1.9), q(1, 0, 1.9), 4.6, { seg: 16, open: false, color: 0xc98a4a, glow: .7 }).beam(q(1.2, -3.4, 1.9), q(1.2, 3.4, 1.9), .3, 1.6, { color: HUE.amber, glow: 1.9 }).beam(q(1.3, 0, -2.4), q(1.3, 0, 6.2), .5, .5, { color: HUE.iron });
    for (const s of [-1, 1]) K.beam(q(-29, s * 4.5, 2.7), q(-1, s * 4.5, 2.7), .5, 1.1, { color: HUE.amber, glow: 1.3 }).beam(q(-30, s * 2.9, 5.2), q(0, s * 2.9, 5.2), .3, .3, { color: HUE.white, glow: 1.8 });
    K.beam(q(-29, 8, -.35), q(-1, 8, -.35), 7, .7, { color: HUE.iron, gloss: .4 }).beam(q(-29, 11.6, .1), q(-1, 11.6, .1), .3, .5, { color: HUE.amber, glow: 1.5 });
    canFlat(q(-15, 16.4, 0).x, y + 2.6, q(-15, 16.4, 0).z, ux, uz);
    K.bar(q(-27.4, 16.4, 2.6), q(-26.8, 16.4, 2.6), 4.6, { seg: 12, open: false, color: HUE.iron }).beam(q(-27.6, 14.6, 3.2), q(-27.6, 18.2, 3.2), .3, 1.5, { color: HUE.amber, glow: 1.5 });
    for (const f of [-25, -5]) { for (const s of [-5, 5]) { const a = q(f, s * 1.5, 0); K.bar(P(a.x, -2, a.z), q(f, s, -.6), .7, { seg: 5 }); } const a = q(f, 21, 0); K.bar(P(a.x, -2, a.z), q(f, 17, -1.2), .7, { seg: 5 }); K.beam(q(f, -3, -1.6), q(f, 20, -1.6), 1, 1.2, { color: HUE.iron }); }
    const l = q(3.4, 8, 0), g = at(l.x, l.z);
    K.box(l.x, g - 1, l.z, 4, y + 5 - g, 4, { yaw, color: HUE.foil, kind: 2, win: 1.1 }).box(l.x, g - .5, l.z, 6, 1.2, 6, { yaw, color: HUE.basalt });
    for (const f of [-30, 1]) { const a = q(f, 11.6, 0); lamp(a.x, y + 3, a.z, 1.1, 1.4, 5); }
    lamp(q(-15, 0, 0).x, y + 8.4, q(-15, 0, 0).z, 1.6, 1.8, 1);
    pool(x + ux * 14, z + uz * 14, 40, .26, WARM);
  }

  // ---------- the lines ----------

  // Bends have a radius of 75 m, and 45 m where a station covers them. A branch starts at its station's deck.

  const HUBS = [], lines = [], circle = Array.from({ length: 241 }, (_, i) => [cos(i / 240 * TAU) * LOOP, sin(i / 240 * TAU) * LOOP]);
  const loop = path(circle, 28, () => 12, 3), belts = BELTS.map(b => path(new THREE.CatmullRomCurve3(b.map(([x, z]) => new V(x, 0, z))).getSpacedPoints(60).map(v => [v.x, v.z]), 24, dip(.75, 60)));
  loop.Y[loop.n - 1] = loop.Y[0];
  const heightOn = (p, x, z) => { let b = 0, d = 1e9; for (let i = 0; i < p.n; i++) { const e = hypot(p.X[i] - x, p.Z[i] - z); if (e < d) { d = e; b = i; } } return p.Y[b]; };
  RUNS.forEach((r, i) => {
    const joint = RUNS.some(o => o.from === i), pts = r.pts.map(v => [...v]);
    if (r.from !== undefined) pts[0] = [HUBS.at(-1).x, HUBS.at(-1).z];
    const c = bend(pts, joint ? 45 : 75), p = path(c.pts, 24, dip(12, 170), 4), lift = (r.from === undefined ? heightOn(loop, ...pts[0]) : HUBS.at(-1).y) - p.Y[0];
    for (let k = 0; k < p.n; k++) p.Y[k] += lift * (1 - sat(p.S[k] / 160));
    if (joint) HUBS.push({ x: c.mid[0][0], z: c.mid[0][1], y: heightOn(p, ...c.mid[0]) });
    lines.push(p);
  });
  [...lines, loop].forEach(p => tramLine(p));
  HUBS.forEach(hub);
  for (const p of belts) {
    ribbon(Array.from(p.X, (x, i) => [x, p.Z[i]]), 5, .5, { color: 0x141518, gloss: .8 }, (x, z, i) => p.H[i] > -.4);
    under(p, 9, 6);
    for (let i = 0; i < p.n; i += 3) { const j = min(i, p.n - 2), L = p.S[j + 1] - p.S[j]; street(p.X[i] - (p.Z[j + 1] - p.Z[j]) / L * 6, p.Z[i] + (p.X[j + 1] - p.X[j]) / L * 6, true, 26, .16); }
  }

  // The plate road beside each tram line, with its lamps. It starts on the Loop road and shares the line's portals.

  // The bands of the round plan: inner radius and the width of the street outside it.

  const SECT = 24, bands = [];
  for (let r = 1078, i = 0; r < 3450; i++) { const w = i % 3 === 2 ? 40 : 24; bands.push({ r, w }); r += 120 + w; }
  const crossing = r => bands.some(b => abs(r - b.r - 117 - b.w / 2) < 16);
  lines.forEach((p, i) => {
    const pts = [], hs = [], branch = RUNS[i].from !== undefined;
    for (let k = 0; k < p.n; k++) {
      const a = max(0, k - 1), b = min(p.n - 1, k + 1), L = hypot(p.X[b] - p.X[a], p.Z[b] - p.Z[a]), o = lerp(7, 14, sat((p.H[k] - 1) / 8));
      pts.push([p.X[k] - (p.Z[b] - p.Z[a]) / L * o, p.Z[k] + (p.X[b] - p.X[a]) / L * o]); hs.push(p.H[k]);
    }
    if (!branch) { const [a, b] = pts, ra = hypot(...a), rb = hypot(...b), k = (LOOP + 14.5 - ra) / (rb - ra); pts[0] = [lerp(a[0], b[0], k), lerp(a[1], b[1], k)]; }
    const ends = ribbon(pts, 9, i % 2 ? 1.2 : 1, ROAD, (x, z, k) => !inKeep(x, z, -40) && hs[k] > -.5, k => k > 1 && !crossing(hypot(...pts[k])) && !HUBS.some(h => hypot(h.x - pts[k][0], h.z - pts[k][1]) < 40));
    for (const e of ends) if (hs[e.i] > 6) pad(e.x, e.z, i % 2 ? 1.37 : 1.42);

    // Outside the city the lamps are sparse and dim.

    for (let k = 1, s = -99; k < p.n; k++) { const out = hypot(p.X[k], p.Z[k]) > 3500; if (p.S[k] - s < (out ? 140 : 60) || hs[k] <= 1) continue; s = p.S[k]; const o = 6.6 / 14; street(pts[k][0] + (pts[k][0] - p.X[k]) * o, pts[k][1] + (pts[k][1] - p.Z[k]) * o, true, out ? 28 : 38, out ? .2 : .45, !out); }
  });
  for (const h of HUBS) { const [x, z] = [h.x, h.z]; for (const p of lines) if (hypot(p.X[0] - x, p.Z[0] - z) < 1) pad(x, z, 1.6, 16); }

  // Ground that halls and yards leave to the lines.

  const SEGS = lines.flatMap(p => { const s = []; for (let i = 0; i < p.n - 1; i += 3) { const j = min(p.n - 1, i + 3); s.push([[p.X[i], p.Z[i]], [p.X[j], p.Z[j]]]); } return s; });
  for (const p of belts) for (let i = 0; i + 4 < p.n; i += 4) SEGS.push([[p.X[i], p.Z[i]], [p.X[i + 4], p.Z[i + 4]]]);
  const free = (x, z, m = 24) => !inKeep(x, z, 12) && outside(z) > 6 && hypot(x, z) > 965 && abs(hypot(x, z) - LOOP) > 17 && !TALL.some(([a, b, r]) => hypot(x - a, z - b) < r + 8) && !HUBS.some(h => hypot(x - h.x, z - h.z) < 40) && !SEGS.some(([a, b]) => segGap(x, z, a, b) < m);
  for (const r of RUNS) if (r.stop) TALL.push([...r.pts.at(-1), 44]);

  // ---------- halls ----------

  const halls = [], units = [], bx = new V(), by = new V(), bz = new V();
  const basis = (sx, sz, side, fx, fz, along) => { bz.set(fx, along, fz).normalize(); bx.set(sx, side, sz); by.crossVectors(bz, bx).normalize(); bx.crossVectors(by, bz).normalize(); return new M4().makeBasis(bx, by, bz); };

  // One hall at x, z with its axis along fx, fz. It lies on the plane of its ground, and stays away where that is rough.

  function hall(x, z, fx, fz, len, kind, on) {
    const sx = fz, sz = -fx, h = [];
    for (const v of [-1, 0, 1]) for (const u of [-1, 0, 1]) {
      const px = x + fx * v * len / 2 + sx * u * 12, pz = z + fz * v * len / 2 + sz * u * 12;
      if (!free(px, pz)) return false;
      h.push(at(px, pz));
    }
    const mid = h.reduce((a, b) => a + b) / 9, al = (h[6] + h[7] + h[8] - h[0] - h[1] - h[2]) / 3 / len, si = (h[2] + h[5] + h[8] - h[0] - h[3] - h[6]) / 3 / 24;
    let off = 0;
    for (let i = 0; i < 9; i++) off = max(off, abs(h[i] - mid - (floor(i / 3) - 1) * al * len / 2 - (i % 3 - 1) * si * 12));
    if (off > 2.4 || abs(si) > .3) return false;
    const m = basis(sx, sz, si, fx, fz, al), y = mid - .3, seed = rnd();
    halls.push({ m: m.clone().scale(new V(1, 1, len)).setPosition(x, y, z), v: [len, seed, kind, on] });
    for (const k of len > 80 ? [-1, 1] : [1]) {
      const q = k > 0 ? m.clone() : basis(-sx, -sz, -si, -fx, -fz, -al), c = len > 80 ? len / 4 : 0;
      units.push({ m: q.setPosition(x + fx * c * k, y + al * c * k, z + fz * c * k), kind, seed: rnd() });
      const e = new V(-11.8, 5.2, 57 / 2 + 1.6).applyMatrix4(q);
      lamp(e.x, e.y, e.z, .8, .5, 1);
      if (rnd() < .5) { const d = new V(0, 0, 36).applyMatrix4(q); pool(d.x, d.z, 26, .3 * lum(d.x, d.z), WARM); }
    }
    return true;
  }

  // ---------- small works ----------

  const cans = [], loads = [], spots = { lids: [], yards: 0 };
  const canUp = (x, y, z) => cans.push(new M4().makeRotationY(rnd() * TAU).setPosition(x, y, z));
  const canFlat = (x, y, z, dx, dz) => cans.push(basis(dz, -dx, 0, dx, dz, 0).multiply(new M4().makeRotationX(PI / 2)).setPosition(x - dx * 12, y, z - dz * 12));

  // A straight tie to a small anchor block with its load lamp.

  function tie(a, x, z, r = .3, s = 1) {
    const y = at(x, z), yaw = Math.atan2(-(a.x - x), a.z - z);
    K.box(x, y - 1, z, 3.4 * s, 1 + 2.4 * s, 4.6 * s, { yaw, color: HUE.basalt, gloss: .3 });
    K.bar(new V(x, y + 2 * s, z), a, r, { color: HUE.tie, gloss: .1, seg: 3 });
    lamp(x, y + 2.4 * s + .7, z, .9, .8, 1);
  }

  // Upright pressure cans in a tight cluster, one to three high, with a lamp on the tallest.

  function stack(x, z, fx, fz, tall) {
    const n = 3, spot = [[0, 0], [10.6, 0], [5.3, 9.2], [-5.3, 9.2], [15.9, 9.2]];
    let y = Infinity;
    for (let i = 0; i < n; i++) y = min(y, at(x + spot[i][0], z + spot[i][1]));
    let top = 0;
    for (let i = 0; i < n; i++) {
      const px = x + spot[i][0], pz = z + spot[i][1], h = max(1, tall - i);
      for (let k = 0; k < h; k++) canUp(px, y - 1.5 + k * 24.4, pz);
      if (h > top) { top = h; spot.top = [px, pz]; }
    }
    const [tx, tz] = spot.top, t = new V(tx, y - 1.5 + top * 24.4, tz);
    K.bar(t, t.clone().add(new V(0, 9, 0)), .35, { seg: 4 });
    lamp(tx, t.y + 9.5, tz, 1.4, 1.5, 1);
    if (top > 1) for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + .5; tie(t.clone().add(new V(cos(a) * 4, -1, sin(a) * 4)), x + 4 + cos(a) * 26, z + 5 + sin(a) * 26, .22, .8); }
    pool(x + 4, z + 5, 30, .16, WARM);
  }

  // A shaft lid: a low ring wall with a lit skin under dark ribs, tied down all round. Homes lie below it.

  function lid(x, z, fx, fz) {
    let y = -Infinity;
    for (let i = 0; i < 8; i++) y = max(y, at(x + cos(i / 8 * TAU) * 16, z + sin(i / 8 * TAU) * 16));
    y += 1.4;
    K.drum(x, y - 7, z, 18.5, 16.4, 8.2, { seg: 20, color: HUE.block, open: true, kind: 3 });
    K.drum(x, y + .9, z, 16.2, 3, 2.6, { seg: 20, open: true, color: 0xffa95c, glow: .75 }).drum(x, y + 3.2, z, 3.3, 2.6, 1.6, { seg: 8, color: HUE.iron });
    for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, c = cos(a), s = sin(a); K.bar(new V(x + c * 16.6, y + 1.3, z + s * 16.6), new V(x + c * 3, y + 3.9, z + s * 3), .5, { seg: 3, color: HUE.basalt }); }
    for (let i = 0; i < 5; i++) { const a = (i + .25) / 5 * TAU; tie(new V(x + cos(a) * 16.6, y + 1.8, z + sin(a) * 16.6), x + cos(a) * 25, z + sin(a) * 25, .25, .8); }
    lamp(x, y + 5.6, z, 1.4, 1, 0);
    pool(x, z, 74, .4, [1, .66, .36]);
    spots.lids.push([x, z]);
  }

  // A guyed mast with a boom. Its load hangs on a cable and swings.

  function derrick(x, z, a) {
    const b = P(x, -2, z), t = P(x, 45, z), tip = new V(x + cos(a) * 34, t.y - 9, z + sin(a) * 34), heel = P(x, 7, z).add(new V(cos(a), 0, sin(a)));
    K.bar(b, t, 1, { r1: .6, seg: 6, color: HUE.iron }).beam(heel, heel.clone().lerp(tip, .84), 1.3, 1.6, { color: HUE.iron }).beam(heel.clone().lerp(tip, .84), tip, 1.3, 1.6, { color: 0xa8a49b }).bar(t, tip, .18, { seg: 3, color: HUE.tie }).drum(x, b.y, z, 5, 4, 4, { seg: 10, color: HUE.basalt });
    for (let i = 0; i < 4; i++) { const q = a + PI / 4 + i * PI / 2; tie(t, x + cos(q) * 38, z + sin(q) * 38, .25, 1.2); }
    lamp(t.x, t.y + 1, t.z, 1.6, 1.6, 1); lamp(tip.x, tip.y - 1.5, tip.z, 1.3, 1.6, 2);
    pool(tip.x, tip.z, 34, .2, COOL);
    loads.push({ x: tip.x, y: tip.y - 1, z: tip.z, L: max(8, tip.y - at(tip.x, tip.z) - 8), a, k: rnd() * TAU });
  }

  // A winch drum on its stand with a small lit cabin.

  function winch(x, z, yaw) {
    const y = at(x, z), c = cos(yaw), s = sin(yaw), a = new V(x, y + 4.4, z), ax = new V(c * 2.6, 0, s * 2.6);
    K.bar(a.clone().sub(ax), a.clone().add(ax), 2.3, { seg: 10, open: true, color: HUE.iron, gloss: .7 });
    for (const k of [-1, 1]) K.bar(a.clone().addScaledVector(ax, k * .9), a.clone().addScaledVector(ax, k), 3.1, { seg: 10, open: false, color: HUE.iron, gloss: .5 }).box(x + c * 3.2 * k, y - 1, z + s * 3.2 * k, .6, 6.4, 3.4, { yaw, color: HUE.basalt });
    K.box(x - s * 5.5, y - .8, z + c * 5.5, 3, 3.8, 3, { yaw, color: HUE.foil, win: 1 });
    lamp(x, y + 8, z, .9, .8, 1);
  }

  // A row of white radiator fins on a spine. They stand edge-on to the sun.

  function fins(x, z, n) {
    for (let i = 0; i < n; i++) { const pz = z + (i - (n - 1) / 2) * 4.5; K.fin(x, at(x, pz) + 1.6, pz, 20, 4); }
    K.beam(P(x, 1.2, z - n * 2.3), P(x, 1.2, z + n * 2.3), .9, .9, { color: HUE.iron });
  }

  // A freight lock: an 8 m door in a deep lit frame, with a brush arch in front of it. f points out of the door.

  function lock(x, z, fx, fz) {
    const yaw = Math.atan2(-fx, fz), y = at(x, z), b = (s, h, f, w, t, d, o) => K.box(x + fz * s + fx * f, y + h, z - fx * s + fz * f, w, t, d, { yaw, ...o });
    b(0, -2, -9, 17, 14.5, 14, { color: HUE.foil, kind: 2, win: .9 });
    for (const k of [-1, 1]) { b(k * 5, -1.5, -.8, 1.8, 11.6, 3, { color: HUE.basalt }); b(k * 4.6, -1, 5, .9, 9, 1, { color: HUE.iron }); b(k * 4.6, -1, 9, .9, 9, 1, { color: HUE.iron }); }
    b(0, 8.8, -.6, 11.6, 1.6, 3.2, { color: HUE.basalt }); b(0, .1, -1.7, 8.1, 8.6, .4, { color: 0xc98a4a, glow: .55, kind: 2 });
    b(0, 8.2, 5, 10, .8, 1.2, { color: HUE.iron }); b(0, 8.2, 9, 10, .8, 1.2, { color: HUE.iron }); b(0, 9.2, 1.25, 7, .5, .3, { color: HUE.white, glow: 2.2 });
    pool(x + fx * 12, z + fz * 12, 26, .24, COOL);
  }

  // A yard in place of a row of halls. s runs along the row and f along its depth.

  function yard(cx, cz, fx, fz, wide) {
    const q = (s, f) => [cx + fz * s + fx * f, cz - fx * s + fz * f], ok = (s, f, m = 26) => { const p = q(s, f); return free(...p, m) && p; };
    let p;
    if (p = ok(0, 0, 45)) { derrick(...p, Math.atan2(fz, fx) + (rnd() - .5)); spots.yards++; }
    for (const k of [-1, 1]) {
      if (p = ok(k * wide * .32, 34)) lock(...p, fx, fz);
      if (p = ok(k * wide * .2, -34)) winch(...p, Math.atan2(fz, fx));
      if (p = ok(k * wide * .3, -30)) stack(...p, fx, fz, 1 + floor(rnd() * 2));
      if (p = ok(k * wide * .44, -4)) fins(...p, 7);
      for (let i = 0; i < 4; i++) if (p = ok(k * (wide * .17 + i * 10.5), 4)) canFlat(p[0], at(...p) + 4, p[1], fx, fz);
      if (p = ok(k * wide * .17 + k * 15.7, 4)) canFlat(p[0], at(...p) + 12, p[1], fx, fz);
      if (p = ok(k * wide * .1, 44)) street(...p, true, 30, .22);
    }
  }

  RUNS.forEach((r, i) => { if (r.stop) stop(lines[i]); });

  // ---------- tall works ----------

  // Five uneven clusters give the city its outline. Their bars keep a least width on screen. Each part is
  // [kind, height, east, south] from its cluster's middle.

  const PALE = 0x9b978e, tallBar = (a, b, r, px, gone, o) => { K.bar(a, b, r, { open: true, seg: 4, color: PALE, gloss: .05, glow: .1, ...o }); K.parts.at(-1).slim = [r, px, gone]; };
  const guys = (x, z, tops, reach, turn) => { for (let i = 0; i < 3; i++) { const a = turn + i / 3 * TAU, gx = x + cos(a) * reach, gz = z + sin(a) * reach; K.box(gx, at(gx, gz) - 1, gz, 5, 4, 7, { yaw: a + PI / 2, color: HUE.basalt }); lamp(gx, at(gx, gz) + 4, gz, 1, 1, 1); for (const h of tops) tallBar(P(gx, 2.4, gz), P(x, h, z), .35, .9, 3200, { color: 0x8a8870, seg: 3, glow: .12 }); } };
  const crown = (x, y, z) => { K.add(new THREE.OctahedronGeometry(2.2, 1), { kind: 1, glow: 3, at: [x, y + 2, z] }); lamp(x, y + 2, z, 5, 3, 1); };

  function mast(x, z, h) {
    const n = round(h / 16), w = i => lerp(6, 2.4, i / n), q = (i, k) => P(x + cos(k / 3 * TAU + .4) * w(i), h * i / n, z + sin(k / 3 * TAU + .4) * w(i));
    for (let k = 0; k < 3; k++) {
      tallBar(q(0, k).add(new V(0, -2, 0)), q(n, k), .7, 1.5, 0, { color: k ? PALE : HUE.iron, glow: .14 });
      for (let i = 1; i <= n; i++) { tallBar(q(i, k), q(i, k + 1), .3, .8, 1300, { seg: 3, color: HUE.foil }); tallBar(q(i - 1, k + i % 2), q(i, k + (i + 1) % 2), .3, .8, 1300, { seg: 3, color: HUE.foil }); }
    }
    for (const f of [.45, .8]) K.drum(x, at(x, z) + h * f, z, 7.5, 7.5, 1, { seg: 10, color: HUE.iron }).drum(x, at(x, z) + h * f + 1, z, 4.6, 4.6, 3.4, { seg: 10, color: HUE.foil, win: 1.4 });
    K.drum(x, at(x, z) - 2, z, 10, 8, 5, { seg: 10, color: HUE.basalt });
    guys(x, z, [h * .45, h * .97], h * .3, 1.1);
    crown(x, at(x, z) + h, z);
  }
  function crane(x, z, h) {
    const a = 2.6 + hash(x, z), y = at(x, z), t = new V(x, y + h, z), heel = new V(x + cos(a) * 2, y + h * .16, z + sin(a) * 2), tip = new V(x + cos(a) * h * .55, y + h * .86, z + sin(a) * h * .55);
    tallBar(new V(x, y - 2, z), t, 1.9, 1.7, 0, { seg: 8, color: PALE, kind: 2 }); tallBar(heel, tip, 1.5, 1.5, 0, { seg: 6, color: HUE.foil }); tallBar(t, tip, .3, .9, 3000, { seg: 3, color: 0x8a8870 }); tallBar(t, heel.clone().lerp(tip, .5), .3, .9, 3000, { seg: 3, color: 0x8a8870 });
    tallBar(tip, tip.clone().setY(y + h * .3), .22, .9, 2400, { seg: 3, color: HUE.tie }); K.box(tip.x, y + h * .3 - 7, tip.z, 13, 7, 8, { color: HUE.foil, kind: 2 }).box(tip.x, y + h * .3 - 4, tip.z, 13.4, .8, 8.4, { color: HUE.amber, glow: 1.4 });
    K.box(x - cos(a) * 9, y - 1, z - sin(a) * 9, 9, 9, 8, { yaw: a, color: HUE.foil, kind: 2, win: 1.2 }).drum(x, y - 2, z, 9, 7, 5, { seg: 10, color: HUE.basalt }).drum(x, y + h * .62, z, 4.5, 4.5, 3.5, { seg: 10, color: HUE.iron, win: 1.2 });
    guys(x, z, [h * .98], h * .32, a + PI / 3);
    crown(x, y + h, z); lamp(tip.x, tip.y - 2, tip.z, 2.5, 1.8, 5);
  }
  function tower(x, z, n) {
    const y = at(x, z) - 1.5, h = n * 24.4;
    for (let i = 0; i < 2; i++) for (let k = 0; k < (i ? max(2, n - 3) : n); k++) canUp(x + i * 11, y + k * 24.4, z + i * 3);
    for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + .9, c = cos(a) * 6.6, s = sin(a) * 6.6; tallBar(new V(x + c, y - 1, z + s), new V(x + c, y + h + 4, z + s), .7, 1.6, 0, { color: i === 2 ? PALE : HUE.iron, glow: .14 }); }
    for (let k = 1; k <= n; k++) K.drum(x, y + k * 24.4 - 1.2, z, 7.4, 7.4, .9, { seg: 8, color: PALE });
    guys(x, z, [h * .95], h * .34, .3);
    crown(x, y + h + 5, z);
  }
  const WORKS = [
    [2230, 2330, ['mast', 205, 0, 0], ['tower', 6, -150, -40], ['crane', 112, 110, 120]],
    [-1290, 2060, ['tower', 8, 0, 0], ['mast', 180, 130, 90], ['crane', 125, -110, 110], ['tower', 5, 170, -70]],
    [2860, 850, ['mast', 220, 0, 0], ['crane', 145, -150, 60], ['tower', 5, 90, 130]],
    [700, 3240, ['crane', 150, 0, 0], ['tower', 7, 130, 60], ['mast', 184, 40, 170]],
    [2060, -1500, ['tower', 7, 0, 0], ['mast', 190, 120, -110], ['crane', 110, 110, 70]],
  ];
  const plan = [];
  for (const [wx, wz, ...parts] of WORKS) for (const [what, size, ox, oz] of parts) {
    for (let k = 0; k < 90; k++) {
      const a = k * 2.4, r = 9 * Math.sqrt(k), x = wx + ox + cos(a) * r, z = wz + oz + sin(a) * r, q = hypot(x, z);
      if (!free(x, z, 34) || crossing(q) || hypot(x + 1434, z - 350) < 760 || abs(at(x + 9, z) - at(x - 9, z)) > 4) continue;
      TALL.push([x, z, 22]); plan.push([what, x, z, size]);
      break;
    }
  }
  for (const [what, x, z, size] of plan) ({ mast, crane, tower })[what](x, z, size);

  // ---------- the plan ----------

  // A row of halls side by side. cx, cz is its middle and f the way the halls point. Returns how many stand.

  function row(cx, cz, fx, fz, wide, { lidShare = .26, yardShare = .06, depth = HALL } = {}) {
    const n = floor(wide / PITCH), kind = rnd() < .07 ? 1 : rnd() < .12 ? 2 : 0;
    if (n > 5 && rnd() < yardShare && free(cx, cz, 60)) { yard(cx, cz, fx, fz, wide); return 6; }
    const hole = n > 6 && depth > 80 && rnd() < lidShare ? 1 + floor(rnd() * (n - 4)) : -9;
    let up = 0;
    for (let i = 0; i < n; i++) {
      const s = (i - (n - 1) / 2) * PITCH, x = cx + fz * s, z = cz - fx * s;
      if (i >= hole && i < hole + 3) {
        if (i !== hole + 1) continue;
        const g = [-1, 1].map(k => at(x + fx * k * 20, z + fz * k * 20));
        if (free(x, z, 48) && abs(g[0] - g[1]) < 6) {
          lid(x, z, fx, fz);
          const k = rnd() < .5 ? 1 : -1;
          if (free(x + fx * k * 40, z + fz * k * 40, 40)) stack(x + fx * k * 40, z + fz * k * 40, fx, fz, hypot(x, z) < 1700 ? 2 + floor(rnd() * 2) : 1 + floor(rnd() * 2));
          if (free(x - fx * k * 42 + fz * 14, z - fz * k * 42 - fx * 14)) winch(x - fx * k * 42 + fz * 14, z - fz * k * 42 - fx * 14, Math.atan2(fz, fx));
          if (free(x - fx * k * 44 - fz * 16, z - fz * k * 44 + fx * 16)) fins(x - fx * k * 44 - fz * 16, z - fz * k * 44 + fx * 16, 4);
          up += 3;
        }
        continue;
      }
      const kd = rnd() < .95 ? kind : 1;
      if (depth > 80 && hall(x, z, fx, fz, HALL, kd, rnd())) { up++; continue; }
      const had = up;
      for (const k of depth > 80 ? [-1, 1] : [1]) up += hall(x + (depth > 80 ? fx * 28.5 * k : 0), z + (depth > 80 ? fz * 28.5 * k : 0), fx * k, fz * k, 54, kd, rnd()) ? .5 : 0;
      if (up === had && free(x, z, 22)) { if (rnd() < .4) fins(x, z, 3); else if (rnd() < .3) winch(x, z, Math.atan2(fz, fx)); pool(x, z, 34, .2, WARM); }
    }
    return up;
  }

  const near = (x, z) => min(...LINES.map(([a, b]) => segGap(x, z, a, b)));
  const front = (x, z) => abs(x) < 2300 && z > 1096 && z < 1704, built = bands.map(() => []);
  const arc = (r, a, b, step = 28) => { const n = max(2, round((b - a) * r / step)); return Array.from({ length: n + 1 }, (_, i) => { const f = lerp(a, b, i / n); return [cos(f) * r, sin(f) * r]; }); };
  const open = (x, z) => !inKeep(x, z, 4) && !front(x, z) && outside(z) > 8;
  const STEP = TAU / SECT;

  for (let s = 0; s < SECT * 2; s++) { const f = (s + .5) / SECT / 2 * TAU; row(cos(f) * 1000, sin(f) * 1000, cos(f), sin(f), 108, { depth: 54 }); }
  bands.forEach((b, i) => {
    const rc = b.r + 57, m = max(1, round(TAU * rc / SECT / 300));
    for (let s = 0; s < SECT; s++) for (let k = 0; k < m; k++) {
      const f = (s + (k + .5) / m) * STEP, x = cos(f) * rc, z = sin(f) * rc;
      if (front(x, z)) continue;
      const share = rc < 1850 ? 1 : near(x, z) < 330 ? 1.15 - (rc - 1850) / 2600 : .28 - (rc - 1850) / 2400;
      if (rnd() > share) continue;
      if (row(x, z, cos(f), sin(f), TAU * rc / SECT / m - 24) >= 2) built[i].push([(s + k / m) * STEP, (s + (k + 1) / m) * STEP, s * m + k, m]);
    }
  });

  // Rows that face the Clear on both sides, and the straight streets behind them.

  for (const [z, f] of [[CLEAR[0] - 72, 1], [CLEAR[1] + 72, -1]]) {
    for (let x = -2150; x < 2300; x += 268) if (hypot(x, z) > 1150 && rnd() < 1.1 - abs(x) / 4000) row(x, z, 0, f, 244, { yardShare: .05 });
    const pts = Array.from({ length: 208 }, (_, i) => [-2170 + i * 21, z - f * 72]);
    ribbon(pts, 11, .75, ROAD, (x, y) => !inKeep(x, y, 4) && hypot(x, y) > 1064);
    for (let i = 0; i < pts.length; i += 2) if (hypot(...pts[i]) > 1080) street(pts[i][0], pts[i][1] - f * 7, false, 34, .4, i % 4 === 0);
    for (let i = 0; i < 90; i++) { const x = -2200 + i * 50, e = z + f * 66; if (!inKeep(x, e)) lamp(x, at(x, e) + 1.2, e, .7, .7, 2); }
  }

  // Streets between the bands, and the avenues that run out from the Loop.

  const ringStreet = (i, f0, f1) => {
    const r = bands[i].r + 114 + (bands[i].w + 6) / 2, wide = bands[i].w > 30, n = round((f1 - f0) * r / 46);
    ribbon(arc(r, f0, f1), wide ? 16 : 10, .55, ROAD, open);
    for (let k = 0; k < n; k++) { const f = lerp(f0, f1, k / n), q = r + (k % 2 ? 1 : -1) * (wide ? 10 : 6.6), x = cos(f) * q, z = sin(f) * q; if (open(x, z)) street(x, z, false, wide ? 44 : 34, wide ? .5 : .4, wide); }
  };
  const stands = (i, f) => !!built[i]?.some(([a, b]) => f > a && f < b);
  bands.forEach((b, i) => {
    for (const [f0, f1] of built[i]) {
      ringStreet(i, f0, f1);
      if (i && !stands(i - 1, (f0 + f1) / 2)) ringStreet(i - 1, f0, f1);
      for (const f of stands(i, f1 + .01) ? [f0] : [f0, f1]) {
        ribbon(Array.from({ length: 6 }, (_, k) => { const q = lerp(b.r - (i ? 14 : 4), b.r + 128, k / 5); return [cos(f) * q, sin(f) * q]; }), 9, .8, ROAD, (x, z) => open(x, z) && free(x, z, 27));
        for (const k of [20, 62, 104]) { const q = b.r + k, x = cos(f) * q - sin(f) * 6, z = sin(f) * q + cos(f) * 6; if (open(x, z)) street(x, z); }
      }
    }
  });
  ribbon(arc(LOOP + 14.5, 0, TAU), 7, .3, ROAD);
  for (let i = 0; i < 144; i++) { const f = i / 144 * TAU; street(cos(f) * (LOOP + 19.5), sin(f) * (LOOP + 19.5), i % 4 === 0, 36, .36, true); }

  // ---------- the halls' mesh ----------

  // The far shape is a smooth vault of 30 triangles. Its shader draws the pinches, the end windows and the door.

  const EDGE = [[-17, -3.2], [-12.2, 1.6], [-10.6, 5.2], [-6.4, 8.9], [0, 10], [6.4, 8.9], [10.6, 5.2], [12.2, 1.6], [17, -3.2]];
  function vault() {
    const pos = [], nor = [], end = [], n = EDGE.length;
    const N = EDGE.map((p, i) => { const a = EDGE[max(0, i - 1)], b = EDGE[min(n - 1, i + 1)], l = hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
    const put = (i, z, e) => { pos.push(EDGE[i][0], EDGE[i][1], z); nor.push(...(e ? [0, 0, e] : [N[i][0], N[i][1], 0])); end.push(e ? 1 : 0); };
    for (let i = 0; i + 1 < n; i++) for (const [j, z] of [[i, -.5], [i, .5], [i + 1, -.5], [i + 1, -.5], [i, .5], [i + 1, .5]]) put(j, z, 0);
    for (const e of [-1, 1]) for (let i = 1; i + 1 < n; i++) for (const j of e > 0 ? [0, i + 1, i] : [0, i, i + 1]) put(j, e * .5, e);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('aEnd', new THREE.Float32BufferAttribute(end, 1));
    return g;
  }
  const VARY = 'varying vec3 vL, vAx; varying vec4 vI; varying float vEnd;';
  const hallMat = K.lit(new THREE.MeshStandardMaterial({ roughness: .95, side: THREE.DoubleSide }), {
    key: 'halls', head: VARY, emit: `
      float zz = vL.z + vI.x * .5, soft = max(fwidth(zz), 1e-4), roof = smoothstep(2., 3.4, vL.y) * (1. - step(.5, vEnd));
      totalEmissiveRadiance += diffuseColor.rgb * texture2D(uPools, vWP.xz / 16000. + .5).rgb * 2.2 * exp(-max(vL.y, 0.) / 5.);
      float warm = fract(vI.y * 7.3);
      vec3 tint = mix(vec3(1., .6, .27), vec3(.85, .9, 1.), step(.86, warm));
      if (vEnd > .5) {
        vec2 p = vL.xy;
        float e = max(length(fwidth(p)), .02), a = 1. - smoothstep(1.9 - e * .5, 1.9 + e * .5, length(p - vec2(0., 6.4)));
        vec2 q = abs(p - vec2(0., 2.3)) - vec2(2.6, 2.1), s = abs(vec2(abs(p.x) - 6.8, p.y - 3.4)) - vec2(1.5, .7);
        float door = 1. - smoothstep(-e * .5, e * .5, max(q.x, q.y)), side = 1. - smoothstep(-e * .5, e * .5, max(s.x, s.y));
        float g = mix(a * 2.4 + door * .5 + side * 1.5 * step(.35, fract(vI.w * 5.)), .34, smoothstep(2., 7., e));
        totalEmissiveRadiance += tint * g * step(.12, vI.w);
      } else {
        float lens = (1. - smoothstep(.7, .9 + soft * .3, abs(vL.x))) * (1. - smoothstep(.9, 1.1, abs(mod(zz, 12.) - 9.))) * step(.45, cell(vec2(floor(zz / 12.), floor(vI.y * 91.))));
        totalEmissiveRadiance += tint * roof * mix(lens * 1.7, mix(.025, .2, step(.66, vI.w)) * smoothstep(3., 9., vL.y) * (.35 + 1.2 * cell(floor(vWP.xz / 330.))), smoothstep(.7, 2.5, soft));
        if (vI.z > .5 && vI.z < 1.5) {
          vec2 c = vec2(zz / 6., atan(vL.x, vL.y) * 2.2), f = abs(fract(c) - .5);
          float net = 1. - .8 * (1. - smoothstep(.6, 2., soft)) * max(smoothstep(.43, .47, f.x), smoothstep(.45, .485, f.y));
          totalEmissiveRadiance += vec3(1., .5, .17) * roof * net * (.05 + .3 * pow(cell(floor(c) + floor(vI.y * 40.)), 2.)) * (.5 + .6 * vI.w);
        }
      }`,
  }), litCompile = hallMat.onBeforeCompile;
  hallMat.onBeforeCompile = s => {
    litCompile(s);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute float aEnd; attribute vec4 aHall; ${VARY}`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvL = position * vec3(1., 1., aHall.x); vI = aHall; vEnd = aEnd; vAx = normalize((viewMatrix * modelMatrix * vec4(instanceMatrix[2].xyz, 0.)).xyz);');
    s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `
        float zc = vL.z + vI.x * .5, pz = max(fwidth(zc), 1e-4), fz = fract(zc / 6.), top = smoothstep(1.4, 3., vL.y) * (1. - step(.5, vEnd)), seen = 1. - smoothstep(1., 3.6, pz);
        vec3 skin = vI.z > 1.5 ? vec3(.36, .36, .34) : vI.z > .5 ? vec3(.10, .065, .035) : vec3(.215, .2, .175);
        if (vEnd > .5) skin = vec3(.085, .085, .09);
        skin *= (.76 + .42 * fract(vI.y * 13.7)) * mix(.4, 1.1, max(smoothstep(.5, 8.5, vL.y), vEnd));
        skin *= mix(1., .8 + .36 * cell(floor(vec2(zc, atan(vL.x, vL.y) * 9.) / vec2(2.4, 1.2))), 1. - smoothstep(.4, 1.6, pz));
        skin *= 1. - .55 * top * seen * smoothstep(.84, 1., abs(fz - .5) * 2.);
        diffuseColor.rgb = skin;`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal - vAx * .5 * cos(3.14159 * fz) * top * seen);');
  };
  {
    const g = vault(), m = new THREE.InstancedMesh(g, hallMat, halls.length);
    g.setAttribute('aHall', new THREE.InstancedBufferAttribute(new Float32Array(halls.flatMap(h => h.v)), 4));
    halls.forEach((h, i) => m.setMatrixAt(i, h.m));
    m.frustumCulled = false;
    group.add(m);
  }

  // ---------- cans ----------

  const stacks = K.copies(n => {
    n.drum(0, 0, 0, 4.5, 4.5, 24, { seg: 9, open: true, color: HUE.foil, kind: 2, gloss: .3, win: .75 }).drum(0, 23.6, 0, 4.5, .05, 1.5, { seg: 9, color: HUE.iron, open: true });
    for (const y of [11.7, 22.9]) n.drum(0, y, 0, 5, 4.9, .9, { seg: 9, open: true, color: HUE.iron });
  }, cans);

  // ---------- what is close to the camera ----------

  const NEAR = quality === 'low' ? 18 : 26, zero = new M4().makeScale(0, 0, 0), blank = () => Array.from({ length: NEAR }, () => zero);
  const poles = K.copies(n => { n.bar(new V(0, -1, 0), new V(0, 7.5, 0), .17, { seg: 5, color: HUE.iron }).box(0, 7.3, 0, 1.1, .22, 1.1, { color: HUE.iron }).box(0, -.6, 0, .9, 1.1, .9, { color: HUE.basalt }); }, Array.from({ length: 72 }, () => zero), { moving: true });
  const fittings = K.copies(n => {
    for (let i = 1; i < 10; i++) {
      const z = (i / 10 - .5) * 56.6;
      for (let j = 1; j < 7; j++) for (const e of [-1, 1]) {
        const [a, b] = [EDGE[j], EDGE[j + 1]], q = ([x, y], k, w) => [x * k, y * k + .05, z + w], g = new THREE.BufferGeometry();
        const A = q(a, 1.035, 0), B = q(b, 1.035, 0), C = q(a, 1, .42 * e), D = q(b, 1, .42 * e);
        g.setAttribute('position', new THREE.Float32BufferAttribute(e > 0 ? [...A, ...B, ...C, ...C, ...B, ...D] : [...A, ...C, ...B, ...B, ...C, ...D], 3));
        n.add(g, { color: HUE.tie, gloss: .1 });
      }
      for (const k of [-1, 1]) { n.box(k * 13.1, -.6, z, 1.5, 2.8, 1.2, { color: HUE.basalt }); if (i % 3 === 1) n.add(new THREE.OctahedronGeometry(.28), { kind: 1, glow: 2.4, at: [k * 13.1, 2.7, z] }); }
    }
    n.drum(0, 0, 0, 2.7, 2.7, 3, { seg: 14, open: true, color: HUE.basalt }).parts.at(-1).rotateX(PI / 2).translate(0, 6.4, 28.3);
    n.drum(0, 0, 0, 2.05, 2.05, .2, { seg: 14, color: HUE.amber, glow: 1.6 }).parts.at(-1).rotateX(PI / 2).translate(0, 6.4, 28.75);
    n.box(0, -1, 29, 5.2, 5.2, .4, { color: HUE.iron, kind: 2 });
    for (const k of [-1, 1]) n.box(k * 3, -1, 29.4, .8, 5.8, 1.8, { color: HUE.basalt }).box(k * 6.8, 2.7, 28.9, 3, 1.4, .3, { color: HUE.amber, glow: 1.3 }).box(k * 6.8, 2.3, 29, 3.6, .3, .7, { color: HUE.iron });
    n.box(0, 4.75, 29.6, 6.9, .7, 2.3, { color: HUE.basalt }).box(0, 4.4, 30.55, 3.6, .25, .25, { color: HUE.white, glow: 2.4 }).box(0, -1, 32, 5.4, 1.25, 5, { color: 0x2a2b2e });
    for (let i = 0; i < 3; i++) n.box(9.2, .9 + i * 2.1, 29.5, 2.2, .25, 1.6, { color: HUE.iron });
    n.box(-10, 1, 29.5, 1.6, 2.4, 1.6, { color: HUE.foil, kind: 2 }).bar(new V(-9.6, 3, 29.5), new V(-3, 9, 28.8), .22, { seg: 5, color: HUE.foil });
    n.box(2.6, 9.7, 6, 2.2, 1.7, 3, { color: HUE.foil, kind: 2 }).drum(-2.4, 9.6, -9, .8, .8, 2.4, { seg: 8, color: HUE.iron });
  }, blank(), { moving: true });
  const crew = K.copies(n => {
    n.box(-.24, 0, 0, .3, .95, .36, { color: HUE.chalk }).box(.24, 0, .15, .3, .95, .36, { color: HUE.chalk }).box(0, .9, 0, .8, .8, .5, { color: HUE.chalk }).box(0, .95, -.42, .62, .85, .36, { color: HUE.foil });
    n.box(-.55, .95, .12, .22, .7, .3, { color: HUE.chalk }).box(.55, .95, .12, .22, .7, .3, { color: HUE.chalk }).add(new THREE.OctahedronGeometry(.36, 1), { color: HUE.chalk, at: [0, 1.98, 0] });
    n.box(0, 1.85, .27, .4, .26, .16, { color: HUE.amber, glow: 1.2 }).box(.3, 2.2, .1, .14, .14, .2, { color: HUE.white, glow: 4 });
  }, Array.from({ length: 26 }, () => zero), { moving: true });

  // ---------- things that move ----------

  const convoys = [], trains = [];

  // Each tram shuttles on its own stretch of a line, so no two meet.

  lines.forEach((p, i) => { const n = max(1, round(p.len / 1100)); for (let k = 0; k < n; k++) trains.push({ p, off: k * .37 + i * .17, cars: 2, from: p.len * k / n, len: p.len / n }); });

  for (let k = 0; k < 5; k++) trains.push({ p: loop, off: k / 5, cars: 3, round: true });
  const ringPath = path(arc(bands[2].r + 137, PI * 1.03, TAU * .985, 24), 24, () => 1.4);
  for (const p of belts) for (let k = 0; k < 7; k++) convoys.push({ p, off: k / 7, cars: 10 + k * 5 % 6, round: true, lane: 0 });
  for (let k = 0; k < 6; k++) convoys.push({ p: ringPath, off: k / 6, cars: 4, round: true, lane: k % 2 ? 4 : -4 });
  const count = a => a.reduce((n, c) => n + c.cars, 0);
  const trams = K.copies(n => {
    n.box(0, .9, 0, 3, 3, 14, { color: HUE.foil, gloss: .5 }).box(0, 3.75, 0, 2.2, .7, 13, { color: HUE.iron }).box(0, .35, 0, 1.6, .8, 12.4, { color: HUE.basalt });
    for (const k of [-1, 1]) n.box(k * 1.56, 2.1, 0, .16, 1.1, 12.6, { color: HUE.amber, glow: 1.9 }).box(0, 1.8, k * 7.06, 2, 1.3, .16, { color: HUE.white, glow: 2.2 });
  }, Array.from({ length: count(trains) }, () => zero), { moving: true });
  const trays = K.copies(n => {
    n.box(0, 0, 0, 3.2, .4, 6, { color: HUE.iron, gloss: .5 }).box(0, .3, -.2, 2.5, 1.5, 4.4, { color: HUE.block });
    for (const z of [-2.85, 2.85]) n.box(0, .32, z, 3, .22, .22, { color: HUE.white, glow: 2.6 });
  }, Array.from({ length: count(convoys) }, () => zero), { moving: true });

  // A crate on a cable 30 m long. Each one is stretched to the height of its boom.

  const crates = K.copies(n => {
    n.bar(new V(0, -26, 0), new V(0, 0, 0), .14, { seg: 3, color: HUE.tie }).box(0, -30, 0, 7, 3.6, 4, { color: HUE.foil, kind: 0 }).box(0, -26.3, 0, 7.6, .4, .6, { color: HUE.iron });
    for (const k of [-1, 1]) n.box(k * 3.2, -29.2, 2.1, .5, .5, .3, { color: HUE.amber, glow: 3 });
  }, loads.length ? loads.map(() => zero) : [zero], { moving: true });

  // ---------- the lamps' mesh ----------

  const lampSize = new THREE.Vector2(), uH = { value: 800 };
  {
    const n = dots.length / 6, pos = new Float32Array(n * 3), a = new Float32Array(n * 3), g = new THREE.BufferGeometry();
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { pos[i * 3 + k] = dots[i * 6 + k]; a[i * 3 + k] = dots[i * 6 + 3 + k]; }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aLamp', new THREE.BufferAttribute(a, 3));
    const pts = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: { uH, uTime: K.light.uTime }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec3 aLamp; varying vec3 vC; uniform float uH, uTime;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.);
          gl_Position = projectionMatrix * mv;
          float px = aLamp.x * uH * projectionMatrix[1][1] * .5 / max(-mv.z, .1), size = max(px * 1.5, 2.1);
          float w = fract(uTime / 75. + position.x / 11000.), band = smoothstep(0., .02, w) * (1. - smoothstep(.05, .09, w));
          bool main_ = aLamp.z > 2.5; float kind = main_ ? aLamp.z - 3. : aLamp.z;
          vec3 c = kind < .5 ? vec3(1., .64, .3) : kind > 1.5 ? vec3(.86, .92, 1.) : mix(vec3(1., .42, .05) * .75, vec3(1.3, 1.2, 1.) * 2.2, band);
          gl_PointSize = size;

          // Side street lamps past 1.8 km fade with the square of the distance. Avenue and load lamps keep a floor.

          float back = 1800. / max(-mv.z, 1800.), low = main_ || abs(kind - 1.) < .1 ? .16 : .16 * back * back;
          vC = c * aLamp.y * 2.6 * clamp(px * 1.5 / size, low, 1.);
        }`,
      fragmentShader: 'varying vec3 vC; void main() { float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vC * (1. - smoothstep(.45, 1., r)), 1.); }',
    }));
    pts.userData.noShadow = true;
    pts.frustumCulled = false;
    pts.onBeforeRender = r => { uH.value = r.getDrawingBufferSize(lampSize).y; };
    group.add(pts);
  }
  // The kit's material, with the lamps' light from the ground on it. Roads get cast plates 5 m across, glossy in the
  // middle and matte at the joints.

  const cityMat = slim(K.lit(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }), { look: true, key: 'city', head: `
    vec4 hexes(vec2 p) { p /= 5.; vec2 r = vec2(1., 1.7320508), h = r * .5, a = mod(p, r) - h, b = mod(p - h, r) - h, g = dot(a, a) < dot(b, b) ? a : b; vec2 q = abs(g); return vec4(max(dot(q, vec2(.5, .8660254)), q.x), p - g, 0.); }`,
    emit: 'totalEmissiveRadiance += diffuseColor.rgb * texture2D(uPools, vWP.xz / 16000. + .5).rgb * (.12 + 2. * max(normalize(vWN).y, 0.)) * step(vLook.y, .01);' }), uH), slimCompile = cityMat.onBeforeCompile;
  cityMat.onBeforeCompile = s => {
    slimCompile(s);
    s.fragmentShader = s.fragmentShader.replace('if (vLook.w > 2.5) tone', 'if (vLook.w > 2.5 && vLook.w < 3.5) tone')
      .replace('vec3 own = vColor;', `vec3 own = vColor;
        float plate_ = 0., seam = 0., wear = 0.;
        if (vLook.w > 3.5 && vWN.y > .5) {
          vec4 q = hexes(vWP.xz);
          float px = max(length(fwidth(vWP.xz)) / 5., 1e-4);
          plate_ = 1. - smoothstep(.12, .45, px); seam = smoothstep(.45 - px * .5, .475 + px * .5, q.x); wear = cell(floor(q.yz * 2. + .5));
          own *= mix(1., mix(.8 + .5 * wear, .3, seam), plate_);
        }`)
      .replace('float roughnessFactor = mix(.95, .28, vLook.z);', 'float roughnessFactor = mix(mix(.95, .28, vLook.z), mix(.34 + .2 * wear, .95, smoothstep(.25, .45, seam + .3 * wear)), plate_);');
  };
  stacks.material = cityMat;
  const thin = slimOf(K.parts), town = new THREE.Mesh(K.geometry(), cityMat);
  town.geometry.setAttribute('aSlim', new THREE.BufferAttribute(thin, 3));
  group.add(town);

  // ---------- motion ----------

  const m = new M4(), pos = new V(), fx = new V(), fy = new V(), fz = new V(), last = new V(1e9, 0, 0), eye = new V(), look = new V();
  const best = new Int32Array(NEAR), dist = new Float32Array(NEAR), beat = [], people = [];
  for (let i = 0; i < 1500; i++) {
    const b = bands[floor(rnd() * 5)], f = rnd() * TAU, r = b.r + 114 + (b.w + 6) / 2 + (rnd() < .5 ? -7.6 : 7.6), x = cos(f) * r, z = sin(f) * r;
    if (open(x, z) && free(x, z, 12)) beat.push({ x, z, dx: -sin(f), dz: cos(f), L: 14 + rnd() * 26, k: rnd() * 50 });
  }
  for (let i = 0; i < 26; i++) people.push(null);

  // Puts the matrix of a point s meters along p into m.

  function along(p, s, lane, lift) {
    let lo = 0, hi = p.n - 1;
    while (hi - lo > 1) { const c = lo + hi >> 1; if (p.S[c] <= s) lo = c; else hi = c; }
    const k = sat((s - p.S[lo]) / (p.S[hi] - p.S[lo]));
    fz.set(p.X[hi] - p.X[lo], p.Y[hi] - p.Y[lo], p.Z[hi] - p.Z[lo]).normalize();
    fx.set(fz.z, 0, -fz.x).normalize(); fy.crossVectors(fz, fx);
    pos.set(lerp(p.X[lo], p.X[hi], k), lerp(p.Y[lo], p.Y[hi], k) + lift, lerp(p.Z[lo], p.Z[hi], k)).addScaledVector(fx, lane);
    return m.makeBasis(fx, fy, fz).setPosition(pos);
  }
  function fleet(mesh, list, t, speed, gap, lift) {
    let n = 0;
    for (let j = 0; j < list.length; j++) {
      const c = list[j], room = (c.len ?? c.p.len) - (c.round ? 0 : gap * c.cars);
      let s = t * speed / room + c.off;
      if (c.round) s = (s - floor(s)) * room;
      else { s = abs(((s / 1.3) % 2 + 2) % 2 - 1); s = sat(s * 1.16 - .08); s = s * s * (3 - 2 * s) * room; }
      for (let k = 0; k < c.cars; k++) mesh.setMatrixAt(n++, along(c.p, c.round ? (s + k * gap) % room : c.from + s + (k + .5) * gap, c.lane ?? 0, lift));
    }
    mesh.instanceMatrix.needsUpdate = true;
  }

  // Dresses the halls nearest to a point ahead of the camera.

  function dress(cam) {
    cam.getWorldDirection(look);
    eye.copy(cam.position).addScaledVector(look, 90);
    if (eye.distanceToSquared(last) < 144) return;
    last.copy(eye);
    let n = 0;
    for (let i = 0; i < units.length; i++) {
      const e = units[i].m.elements, d = (e[12] - eye.x) ** 2 + (e[13] - eye.y) ** 2 + (e[14] - eye.z) ** 2;
      if (d > 36e4 || n === NEAR && d >= dist[n - 1]) continue;
      let k = n < NEAR ? n++ : n - 1;
      while (k && dist[k - 1] > d) { dist[k] = dist[k - 1]; best[k] = best[k - 1]; k--; }
      dist[k] = d; best[k] = i;
    }
    fittings.count = n;
    for (let i = 0; i < n; i++) fittings.setMatrixAt(i, units[best[i]].m);
    let w = 0;
    for (const reach of [160, 420]) for (let i = 0; i < posts.length && w < 72; i++) {
      const [x, y, z] = posts[i], d = Math.hypot(x - eye.x, y - eye.y, z - eye.z);
      if (d < reach && d >= reach - 260) poles.setMatrixAt(w++, m.makeTranslation(x, y, z));
    }
    poles.count = w;
    poles.instanceMatrix.needsUpdate = fittings.instanceMatrix.needsUpdate = true;
    let q = 0;
    for (let i = 0; i < beat.length && q < 26; i++) if ((beat[i].x - eye.x) ** 2 + (beat[i].z - eye.z) ** 2 < 62500) people[q++] = beat[i];
    crew.count = q;
  }

  return {
    update(t, dt, cam) {
      dress(cam);
      fleet(trams, trains, t, 34, 14.8, .55);
      fleet(trays, convoys, t, 15, 8.5, .1);
      for (let i = 0; i < loads.length; i++) {
        const l = loads[i], a = sin(t * TAU / 30 + l.k) * .1, s = l.L / 30;
        fx.set(cos(l.a), 0, sin(l.a)); fy.set(-fx.x * sin(a), cos(a), -fx.z * sin(a)); fz.crossVectors(fx, fy); fx.crossVectors(fy, fz);
        crates.setMatrixAt(i, m.makeBasis(fx, fy.multiplyScalar(s), fz).setPosition(l.x, l.y, l.z));
      }
      crates.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < crew.count; i++) {
        const b = people[i], c = ((t * 1.5 + b.k) / b.L % 2 + 2) % 2, u = c < 1 ? c : 2 - c, w = c < 1 ? 1 : -1, x = b.x + b.dx * (u - .5) * b.L, z = b.z + b.dz * (u - .5) * b.L;
        fz.set(b.dx * w, 0, b.dz * w); fx.set(fz.z, 0, -fz.x); fy.set(0, 1, 0);
        crew.setMatrixAt(i, m.makeBasis(fx, fy, fz).setPosition(x, at(x, z) + .1 + abs(sin(t * 1.9 + b.k)) * .55, z));
      }
      crew.instanceMatrix.needsUpdate = true;
    },
  };
}
