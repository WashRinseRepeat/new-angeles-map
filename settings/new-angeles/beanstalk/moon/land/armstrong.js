// Armstrong Base, the Space Expeditionary Corps' fort, and the Battleground beside it. The books give the gray stone
// fist, the slab turrets, silos, courses and the sealed war machines. Exact shapes and the plan are INVENTED.
// Local meters: x east, z south of the site's center.

import { SITES } from '../layout.js';
import { person } from './tranquility.js';
import { oct } from '../solid.js';

export const site = { ...SITES.armstrong, accent: 0x8a9bb0 };

const COLD = 0xdcebff, COOL = [.72, .86, 1.1], STONE = [0x5a5b5c, 0x626262, 0x505254, 0x696866], DARK = 0x24262a, STEEL = 0x8f9298;

// The outer wall's corners, clockwise from the northwest. The road passes between GATE and the next corner.

const WALL = [[-330, -235], [-125, -345], [170, -330], [372, -190], [410, 60], [322, 300], [278, 384], [202, 384], [-20, 372], [-290, 285], [-395, 30]], GATE = 6;

// The sunken road, as rectangles from the keep to the open ground: x0, x1, z0, z1. It turns twice.

const ROAD = [[103, 117, 150, 297], [117, 247, 283, 297], [233, 247, 297, 470]], DEEP = 12, RAMP = [330, 466];

// The Battleground: its center, its half size, and the turn that lays its aisles along the low sunlight.

const BG = { x: -1330, z: 330, half: 560, turn: -8 * Math.PI / 180 };

export default async function build(K) {
  const { THREE, V, HUE, P, at, rnd, lerp, ring, TAU } = K, [X, Z] = K.center, UP = new V(0, 1, 0);
  const near = K.near(1900), G = (x, z) => at(X + x, Z + z), W = (x, h, z) => new V(X + x, G(x, z) + h, Z + z);
  const pool = (x, z, r, k = 1, rgb = COOL) => K.pool(X + x, Z + z, r, k, rgb), red = (p, o = {}) => K.beacon(p, HUE.red, { size: 1.1, mode: 'pulse', rate: .35, ...o });
  const clamp = k => Math.min(1, Math.max(0, k)), ease = k => k * k * (3 - 2 * k), _c = new THREE.Color();

  // Builds a small shape at each matrix in the near layer.

  const each = (fill, places) => { for (const m of places) { const n = near.parts.length; fill(near); for (const g of near.parts.slice(n)) g.applyMatrix4(m); } };

  // ---------- cast stone ----------

  // Collects quads with their own color and glow, wound so that they face out, and adds them as one shape.

  const quads = () => {
    const pos = [], glow = [], col = [];
    return {
      quad(p, out, g, c) {
        const n = p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0])), idx = n.dot(out) < 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3];
        _c.set(c);
        for (const k of idx) { pos.push(p[k].x, p[k].y, p[k].z); glow.push(Array.isArray(g) ? g[k] : g); col.push(_c.r, _c.g, _c.b); }
      },
      fan(pts, y, g, c) {
        _c.set(c);
        const a = pts.map(([x, z]) => new V(x, y, z));
        for (let i = 1; i < a.length - 1; i++) {
          const n = a[i].clone().sub(a[0]).cross(a[i + 1].clone().sub(a[0])).y;
          for (const v of n > 0 ? [a[0], a[i], a[i + 1]] : [a[0], a[i + 1], a[i]]) { pos.push(v.x, v.y, v.z); glow.push(g); col.push(_c.r, _c.g, _c.b); }
        }
      },
      flush(S, o = {}) {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
        S.add(g, { kind: 3, gloss: .06, ...o });
        const l = S.parts.at(-1).attributes.aLook;
        glow.forEach((v, i) => l.setY(i, v));
      },
    };
  };

  // Moves a convex polygon's sides in by d.

  const outward = pts => { const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cz = pts.reduce((s, p) => s + p[1], 0) / pts.length; return pts.map((p, i) => { const q = pts[(i + 1) % pts.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); let nx = (q[1] - p[1]) / L, nz = -(q[0] - p[0]) / L; if (nx * (p[0] - cx) + nz * (p[1] - cz) < 0) { nx = -nx; nz = -nz; } return [nx, nz]; }); };
  const inset = (pts, ns, d) => pts.map((p, i) => { const a = ns[(i + pts.length - 1) % pts.length], b = ns[i], k = d / (1 + a[0] * b[0] + a[1] * b[1]); return [p[0] - (a[0] + b[0]) * k, p[1] - (a[1] + b[1]) * k]; });

  // A battered mass of cast blocks over a convex polygon (local meters), standing on height y. Each course is a height,
  // or [height, 'slit'] for a recessed band of cold windows. wash is the lamp light on the wall's foot. Returns its top.

  const Q = quads(), hash = a => { const s = Math.sin(a * 12.9898) * 43758.5453; return s - Math.floor(s); };
  const mass = (poly, y, courses, o = {}) => {
    const { batter = .16, len = 14, wash = .55, reach = 24, rough = 1.1, roof = 0x7a7974, ledge = 0, fit = 0 } = o, pts = poly.map(([x, z]) => [X + x, Z + z]), ns = outward(pts), n = pts.length;
    let d = 0, h0 = 0;
    const light = (h, u) => wash * Math.max(0, 1 - h / reach) ** 1.6 * (.45 + .55 * Math.cos(u * Math.PI) ** 2);
    courses.forEach((c, ci) => {
      const [h, slit] = Array.isArray(c) ? c : [c], over = Array.isArray(courses[ci - 1]), foot = ci ? 0 : 5, y0 = y + h0, y1 = y0 + h, d1 = d + (slit ? 0 : batter * h);
      const lo = inset(pts, ns, d - batter * foot), hi = inset(pts, ns, d1), bl = inset(pts, ns, d + (slit ? 2.6 : 1.3)), bh = inset(pts, ns, d1 + (slit ? 2.6 : 1.3));
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n, out = new V(ns[i][0], 0, ns[i][1]), L = Math.hypot(pts[j][0] - pts[i][0], pts[j][1] - pts[i][1]), N = Math.max(1, Math.round(L / (len * (.85 + .3 * (ci % 2)))));
        const at2 = (q, u, yy, j2) => new V(lerp(q[i][0], q[j][0], u) + out.x * j2, yy, lerp(q[i][1], q[j][1], u) + out.z * j2);
        Q.quad([at2(bl, 0, y0 - foot, 0), at2(bl, 1, y0 - foot, 0), at2(bh, 1, y1, 0), at2(bh, 0, y1, 0)], out, 0, slit ? 0x15171a : 0x1c1d20);
        if (slit) {
          const m = Math.max(2, Math.round(L / 5.5));
          for (let k = 0; k <= m; k++) { const u = k / m, a = at2(bl, u, y0 - .1, 1.2), b = at2(bl, u, y1 + .1, 1.2); K.beam(a, b, k % 3 ? .7 : 1.9, .9, { color: DARK }); }

          // Panes in several tones behind armored shutters. Some shutters are half down and some are shut.

          for (let k = 0; k < m; k++) {
            const v = hash(k * 3.1 + i * 7.7 + ci * 13 + pts[0][0]), low = v < .3 ? 0 : v < .55 ? .5 : 1, u0 = k / m + .06 / m, u1 = (k + 1) / m - .06 / m, tone = v > .86 ? 0xffc98a : v > .74 ? 0xa8c4ff : COLD, g = [.34, .46, .56, .62][Math.floor(v * 40) % 4], yy = y0 + .25 + (h - .5) * low;
            if (low) Q.quad([at2(bl, u0, y0 + .25, .25), at2(bl, u1, y0 + .25, .25), at2(bl, u1, yy, .25), at2(bl, u0, yy, .25)], out, g, tone);
            if (low < 1) { const q = (u, w) => at2(bl, u, lerp(yy, y1 - .1, w), .7); for (const w of [.16, .5, .84]) K.beam(q(u0, w), q(u1, w), .5, (y1 - yy) * .3, { color: 0x4d5055, kind: 2, gloss: .4 }); }
          }
          continue;
        }
        for (let k = 0; k < N; k++) {
          const u0 = k / N, u1 = (k + 1) / N, g = .13 / L, a = k ? u0 + g : 0, b = k < N - 1 ? u1 - g : 1, jut = k && k < N - 1 ? rnd() * rough : 0, color = STONE[Math.floor(rnd() * 4)], s = L / 26;
          const A = at2(lo, a, y0 - foot + .1, jut), B = at2(lo, b, y0 - foot + .1, jut), C = at2(hi, b, y1 - .1, jut), D = at2(hi, a, y1 - .1, jut), A1 = at2(bl, a, y0 - foot, 0), B1 = at2(bl, b, y0 - foot, 0), C1 = at2(bh, b, y1 - .1, -.3), D1 = at2(bh, a, y1 - .1, -.3);
          const e = over ? .3 : 0;
          Q.quad([A, B, C, D], out, [light(h0, a * s) + e, light(h0, b * s) + e, light(h0 + h, b * s), light(h0 + h, a * s)], color);
          Q.quad([D, C, C1, D1], UP, 0, color);
          const side = new V(D.x - C.x, 0, D.z - C.z);
          if (k) Q.quad([A, D, D1, A1], side, 0, color);
          if (k < N - 1) Q.quad([B, C, C1, B1], side.clone().negate(), 0, color);
          if (over) Q.quad([A, B, B1, A1], new V(0, -1, 0), .8, color);
        }

        // Fittings on the lower 60 m: joint rails, blast shutters, cable runs with clamps, vents and small gun mounts.

        if (!fit || L < 16 || h0 > 60 || h < 5 || (fit > 1 && ci === 3 && out.x > .8)) continue;
        const wall = (u, yy, j2) => at2(lo, u, y0 - foot, j2 + rough * .6).lerp(at2(hi, u, y1, j2 + rough * .6), (yy - y0 + foot) / (y1 - y0 + foot)), m = Math.max(1, Math.round(L / 10));
        K.beam(wall(.03, y1 - .5, .2), wall(.97, y1 - .5, .2), .7, .6, { color: 0x3c3f43, gloss: .4 }); near.beam(wall(.03, y0 + h * .5, .1), wall(.97, y0 + h * .5, .1), .5, .25, { color: 0x34363a });
        for (let k = 0; k < m; k++) {
          const v = hash(k * 5.3 + i * 3.1 + ci * 17 + pts[0][1]), u = (k + .5) / m, w = 2.3 / L, p = (e, yy, j2) => wall(u + e * w, yy, j2), mid = y0 + h * .52;
          if (v < .3) { for (let s = 0; s < 4; s++) near.beam(p(-1, mid - 2.1 + s * 1.3, .55), p(1, mid - 2.1 + s * 1.3, .55), .55, 1.14, { color: s ? 0x73777c : 0x5b5f64, kind: 2, gloss: .45 }); for (const e of [-1.16, 1.16]) near.beam(p(e, mid - 3, .5), p(e, mid + 3, .5), .9, .7, { color: DARK }); near.beam(p(-.5, mid - 3.3, .8), p(.5, mid - 3.3, .8), .5, .3, { color: 0xffb060, glow: .9 }); }
          else if (v < .52) { for (const e of [-.4, 0, .4]) near.bar(p(e, y0 + .2, .45), p(e, y1 - .3, .45), e ? .28 : .42, { color: e ? 0x3a3d41 : 0x7c6a4a, seg: 6 }); for (const g of [.2, .5, .8]) near.beam(p(-.75, y0 + h * g, .6), p(.75, y0 + h * g, .6), .8, .4, { color: 0x5b5f64, gloss: .4 }); }
          else if (v < .68) { near.beam(p(-.8, mid, .7), p(.8, mid, .7), 1.6, 3.2, { color: 0x4a4d51, kind: 2 }); for (let s = 0; s < 4; s++) near.beam(p(-.7, mid - 1.1 + s * .75, 1.6), p(.7, mid - 1.1 + s * .75, 1.6), .4, .2, { color: 0x8a8e92 }); near.beam(p(.95, mid + 1.2, 1), p(1.1, mid + 1.2, 1), .4, .4, { color: HUE.red, glow: 1.5 }); }
          else if (v < .8 && h0 > 8) { const o = new V(out.x, .06, out.z), a = p(0, mid, .6), side = new V(-out.z, 0, out.x); near.beam(p(-.8, mid - 1.6, 1), p(.8, mid - 1.6, 1), 3.4, .7, { color: 0x3c3f43 }); near.add(new THREE.SphereGeometry(1.7, 10, 7), { color: 0x6d7176, kind: 2, gloss: .5, at: a.clone().addScaledVector(out, 1) }); for (const e of [-.5, .5]) { const b = a.clone().addScaledVector(out, 2).addScaledVector(side, e); near.bar(b, b.clone().addScaledVector(o, 5), .26, { color: STEEL, gloss: .7, seg: 6 }); } }
        }
      }
      h0 += h; d = d1 + (slit ? 0 : ledge);
    });
    Q.fan(inset(pts, ns, d + .9), y + h0 - .55, 0, roof);
    return y + h0 - .55;
  };

  // A solid between two rings of points, foot and top, with its top closed.

  const loft = (S, a, b, o = {}) => {
    const pos = [], c = a.concat(b).reduce((s, p) => s.add(p), new V()).multiplyScalar(1 / (a.length + b.length)), tri = (p, q, r) => { const n = q.clone().sub(p).cross(r.clone().sub(p)), f = n.dot(p.clone().sub(c)) >= 0; for (const v of f ? [p, q, r] : [p, r, q]) pos.push(v.x, v.y, v.z); };
    for (let i = 0; i < a.length; i++) { const j = (i + 1) % a.length; tri(a[i], a[j], b[j]); tri(a[i], b[j], b[i]); }
    for (let i = 1; i < b.length - 1; i++) tri(b[0], b[i], b[i + 1]);
    if (o.under) for (let i = 1; i < a.length - 1; i++) tri(a[0], a[i], a[i + 1]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    return S.add(g, o);
  };
  const quadR = (x0, x1, z0, z1, y, dz = 0) => [new V(x0, y, dz - z0), new V(x1, y, dz - z1), new V(x1, y, dz + z1), new V(x0, y, dz + z0)];
  const rect = (x0, x1, z0, z1, c = 6) => [[x0 + c, z0], [x1 - c, z0], [x1, z0 + c], [x1, z1 - c], [x1 - c, z1], [x0 + c, z1], [x0, z1 - c], [x0, z0 + c]];

  // ---------- the fist ----------

  let Y = -1e9;
  for (let x = -120; x <= 200; x += 40) for (let z = -130; z <= 170; z += 30) Y = Math.max(Y, G(x, z));
  Y += .5;
  const palm = mass(rect(-128, 60, -122, 112, 22), Y, [10, 10, [3.8, 1], 12, 12, [3, 1], 8], { batter: .18, ledge: .6, wash: 1.35, reach: 36, fit: 1 });

  await K.rest();

  // Four knuckles, each folded: a lower joint that stands out east, and a taller one set back over it.

  const tops = [];
  [[-98, 42, 34, 16], [-36, 51, 40, 24], [27, 47, 38, 20], [85, 38, 30, 12]].forEach(([z, a, b, c], i) => {
    const w = i % 3 ? 29 : 27, lo = mass([[52, z - w], [126, z - w], [144, z - w + 13], [148, z], [144, z + w - 13], [126, z + w], [52, z + w]], Y, [9, 9, [3.6, 1], (a - 20) / 2, (a - 20) / 2], { batter: .13, rough: .9, wash: 1.45, reach: 36, fit: 2 });
    const hi = mass([[14, z - w + 4], [96, z - w + 4], [113, z - w + 14], [113, z + w - 14], [96, z + w - 4], [14, z + w - 4]], lo - 1, [b * .3, b * .3, [3, 1], b * .4, c * .55], { batter: .15, wash: 1.2, reach: 28, fit: 1 });
    for (const k of [-1, 1]) red(new V(X + 104, hi + 1.4, Z + z + k * (w - 18)), { phase: i / 4, size: 2.4 });
    tops.push([X + 96, hi + 3, Z + z]);

    // A lit line along the parapet draws the knuckle's outline at night, with a second one on the lower joint.

    { const e = .15 * (hi - lo), q = [[20 + e, w - 4 - e], [96 - e * .8, w - 4 - e], [113 - e, w - 14 - e * .5], [113 - e, -(w - 14 - e * .5)], [96 - e * .8, -(w - 4 - e)], [20 + e, -(w - 4 - e)]].map(([u, v]) => new V(X + u, hi + 1, Z + z + v)); for (let k = 0; k < 5; k++) K.beam(q[k], q[k + 1], .9, .7, { color: COLD, glow: 1.9, px: 1.4 }); }
    K.box(X + 141, lo + .2, Z + z, .7, .6, w * 1.05, { color: COLD, glow: 1.1 });
    for (let k = -3; k <= 3; k++) near.box(X + 108 - .15 * (hi - lo), hi - 1, Z + z + k * 5, 2.4, 2.6, 2.6, { color: 0x55575a, kind: 3 });
    for (let k = 0; k < 7; k++) near.box(X + 62 + rnd() * 34, hi, Z + z + (rnd() - .5) * 26, 2 + rnd() * 3, 1 + rnd() * 2.6, 2 + rnd() * 3, { color: [0x46484c, 0x5e6064, 0x3a3c40][k % 3], kind: 2, gloss: .3 });
    for (let k = 0; k < 6; k++) { const a = new V(X + 132, lo - 16, Z + z - 12.5 + k * 5); near.bar(a, a.clone().add(new V(1.5, 15, 0)), .35, { color: 0x55585c, seg: 6 }); }

    // Gun ports in the lower joint's nose, and a floodlight under each.

    for (const k of [-10, 10]) { K.box(X + 139, lo + 1, Z + z + k, 9, 3.4, 5, { color: 0x3a3c40, kind: 2, gloss: .4 }); K.bar(new V(X + 143, lo + 2.8, Z + z + k), new V(X + 155, lo + 3.2, Z + z + k), .8, { color: STEEL, gloss: .7, seg: 8, open: false }); }
    K.box(X + 60, hi, Z + z - 5, 16, 3.2, 11, { color: 0x46484c, kind: 2, gloss: .3 }).box(X + 34, hi, Z + z + 4, 9, 2, 9, { color: 0x3a3c40, kind: 2 });
  });

  await K.rest();

  // Stenciled numbers on the noses, readable from the parade ground.

  [-98, -36, 27, 85].forEach((z, i) => { for (const [s, txt, size] of [[1, `0${i + 1}`, 9], [-1, 'SXC', 5]]) K.letters(txt, { at: new V(X + 144.6, Y + 27, Z + z + s * 8), yaw: K.face(.97, .24 * s), size, color: i === 2 ? 0xe0a53a : 0xd6d8d6 }); });

  // The thumb lies across the south side, low, with the main gate in its flank.

  const thumb = mass([[8, 104], [150, 100], [186, 118], [192, 140], [176, 164], [30, 166], [4, 148]], Y, [9, 9, 12], { batter: .14, wash: 1.35, reach: 30, fit: 1 });
  mass([[34, 116], [128, 114], [140, 128], [130, 146], [36, 148]], thumb - 1, [7, [2.6, 1], 7], { batter: .2, wash: .4, reach: 9 });

  // The wrist: a long low hall that runs back into the ground.

  mass(rect(-262, -118, -76, 66, 14), Y, [8, 8], { batter: .3, len: 18 });
  mass(rect(-320, -250, -58, 48, 12), Math.max(Y - 5, G(-285, 0)), [9], { batter: .45, len: 18 });
  for (let i = 0; i < 5; i++) { K.box(X - 236 + i * 25, Y + 15, Z - 40 + (i % 2) * 8, 12, 3.4, 20, { color: 0x4c4e52, kind: 2, gloss: .3 }); K.fin(X - 232 + i * 24, Y + 15, Z + 32, 17, 6); K.fin(X - 232 + i * 24, Y + 15, Z + 40, 17, 6); }

  // Floodlights round the keep's foot.

  for (const [x, z] of [[166, -100], [170, -40], [170, 22], [166, 76], [212, 120], [204, 158], [60, -148], [0, -148], [-70, -146], [-150, -100], [-210, -96], [-150, 92], [-210, 86], [-60, 134], [30, 186], [160, 190]]) pool(x, z, 46, .55);

  pool(20, 20, 470, .3); pool(BG.x, BG.z, 640, .04);

  // The command tower on the palm, its masts, dishes and the turning radar.

  const cmd = mass(rect(-92, -36, -44, 8, 8), palm - 1, [8, [3, 1], 7, [3, 1], 6], { batter: .1, wash: .5, reach: 9, len: 11 });
  const mast = (x, y, z, h, w) => {
    const a = new V(X + x, y, Z + z), b = a.clone().add(new V(0, h, 0));
    K.lattice(a, b, { w, r: .28, px: 1.1, sides: 4 });
    for (const k of [.45, .72, 1]) red(a.clone().lerp(b, k).add(new V(0, 1, 0)), { mode: 'blink', size: k === 1 ? 1.7 : 1, phase: k });
    for (const k of [.55, .8]) { const p = a.clone().lerp(b, k); K.beam(p.clone().add(new V(-w * 1.6, 0, 0)), p.clone().add(new V(w * 1.6, 0, 0)), .5, .5, { px: 1 }); K.box(p.x + w * 1.6, p.y - 2, p.z, 1.6, 4.4, 2.2, { color: STEEL, gloss: .4 }).box(p.x - w * 1.6, p.y - 2, p.z, 1.6, 4.4, 2.2, { color: STEEL, gloss: .4 }); }
    return b;
  };
  mast(-78, cmd, -30, 62, 4); mast(-50, cmd, -4, 40, 3); mast(-108, palm, 74, 48, 3.4);
  const dish = (x, y, z, r, yaw) => {
    const g = new THREE.SphereGeometry(r * 1.4, 20, 5, 0, TAU, 0, .8).rotateX(Math.PI).translate(0, r * 1.4, 0).rotateX(.75).rotateY(-yaw);
    K.drum(X + x, y, Z + z, r * .4, r * .28, r * .8, { seg: 8, color: 0x46484c }).add(g, { color: 0xa5a8ab, gloss: .25, at: [X + x, y + r * .75, Z + z] });
  };
  dish(-100, palm, 40, 9, 3.3); dish(-78, palm, 92, 7, 3.3); dish(-20, palm, -92, 8, 3); dish(-300, G(-300, -120), -120, 14, 3.2);
  for (const [x, z, r] of [[-98, -86, 11], [-68, -100, 7]]) K.dome(X + x, Z + z, r, { type: 'geo', h: .85, y: palm, collar: 3, color: 0x9b9d9e });
  const radar = K.part(S => { S.box(0, 0, 0, 1.4, 5, 1.4, { color: STEEL }); S.box(0, 4, 0, 24, 6.5, 1, { color: 0x55585c, kind: 2, gloss: .4 }); S.box(0, 5, -1.4, 18, 3, 1.4, { color: DARK }); });
  radar.position.set(X - 42, cmd, Z - 32);

  // Steel letters on the tower and over the gate.

  K.letters('SXC', { at: new V(X - 34.5, cmd - 6, Z - 18), yaw: K.face(1, 0), size: 9, color: 0xe9eef4, mode: 'lit', glow: .9, back: 0x2b2d31 });
  K.letters('SXC', { at: new V(X - 64, cmd - 6, Z + 10.5), yaw: 0, size: 9, color: 0xe9eef4, mode: 'lit', glow: .9, back: 0x2b2d31 });

  // ---------- the sunken road ----------

  const G0 = G(240, 400), floorAt = z => lerp(G0 - DEEP, G0 - .6, clamp((z - RAMP[0]) / (RAMP[1] - RAMP[0])));
  for (const [x0, x1, z0, z1] of ROAD) K.hole(X + (x0 + x1) / 2, Z + (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2);
  const slope = (x0, x1, z0, z1) => { const f = (x, z, h) => new V(X + x, floorAt(z) + h, Z + z); loft(K, [f(x0, z0, -2), f(x0, z1, -2), f(x1, z1, -2), f(x1, z0, -2)], [f(x0, z0, 0), f(x0, z1, 0), f(x1, z1, 0), f(x1, z0, 0)], { color: 0x3a3c40, gloss: .45 }); };
  slope(102, 118, 148, 298); slope(118, 248, 282, 298); slope(232, 248, 298, 330); slope(232, 248, 330, 469);

  // Retaining walls with a cold lamp strip, a curb above ground, and ribs. side turns the wall's outer face.

  const wall = (xa, za, xb, zb, side) => {
    const L = Math.hypot(xb - xa, zb - za), ux = (xb - xa) / L, uz = (zb - za) / L, nx = -uz * side, nz = ux * side, n = Math.ceil(L / 14);
    for (let i = 0; i < n; i++) {
      const p = (k, d, h) => { const x = lerp(xa, xb, k / n) + nx * d, z = lerp(za, zb, k / n) + nz * d; return new V(X + x, h, Z + z); }, a = p(i, .9, 0), b = p(i + 1, .9, 0), top = Math.max(at(a.x, a.z), at(b.x, b.z)) + 1.3, low = Math.min(floorAt(a.z - Z), floorAt(b.z - Z)) - 2, h = top - low;
      K.beam(a.clone().setY(low + h / 2), b.clone().setY(low + h / 2), 2.2, h, { color: 0x4a4c50, kind: 3, gloss: .1 });
      K.beam(p(i, -.35, floorAt(a.z - Z) + 1.6), p(i + 1, -.35, floorAt(b.z - Z) + 1.6), .3, .4, { color: COLD, glow: 2.2 });
      const f = p(i + .5, -.5, 0), fy = floorAt(f.z - Z);
      if (top - fy > 5) K.box(f.x, fy - 1, f.z, .9 + Math.abs(nz) * .3, top - fy + .4, .9 + Math.abs(nx) * .3, { color: 0x5a5c60 });
    }
  };
  wall(103, 158, 103, 297, 1); wall(117, 158, 117, 283, -1); wall(102, 297, 233, 297, 1); wall(117, 283, 247, 283, -1); wall(233, 298, 233, 470, 1); wall(247, 282, 247, 470, -1);
  const gate = (x, z, w, h, turn) => {
    const c = new V(X + x, floorAt(z), Z + z), a = turn ? new V(0, 0, 1) : new V(1, 0, 0), o = (u, v, d) => c.clone().addScaledVector(a, u).add(new V(turn ? d : 0, v, turn ? 0 : d));
    for (const k of [-1, 1]) K.beam(o(k * (w / 2 - .7), -1, 0), o(k * (w / 2 - .7), h, 0), 2, 3.2, { color: HUE.hazard, kind: 7, gloss: .2 });
    K.beam(o(-w / 2, h, .1), o(w / 2, h, .1), 3.6, 2, { color: 0x6a6c70, gloss: .5 });
    for (const k of [-1, 1]) red(o(k * (w / 2 - .7), h + 1.6, .2), { mode: 'steady', size: .7 });
  };
  gate(124, 290, 14, 9, true); gate(226, 290, 14, 9, true); gate(240, 322, 14, 9, false);

  // The main gate: a steel door in a lit frame at the trench's end, a dark lintel, and the base's name.

  {
    const gx = X + 110, y = floorAt(160), H = 10, z = Z + 173;
    K.box(gx, y - 1, z - 8, 30, Y + 14 - y, 9, { color: 0x3d3f43, kind: 3 });
    K.box(gx, y, z - 3.2, 12, H, 1, { color: 0x5c5f64, gloss: .55, kind: 2, glow: .35 });
    for (const v of [2.2, 4.6, 7]) K.box(gx, y + v, z - 2.5, 11.4, .5, .5, { color: STEEL, gloss: .6, glow: .25 });
    for (const k of [-1, 1]) { K.box(gx + k * 6.6, y - 1, z - 3, 1.6, H + 2, 2.4, { color: HUE.hazard, kind: 7 }); K.box(gx + k * 5.5, y + .3, z - 1.9, .4, H - .8, .4, { color: COLD, glow: 2.6 }); red(new V(gx + k * 9, Y + 12.4, z - 3), { mode: 'steady' }); }
    K.box(gx, y + H + .3, z - 2.8, 15.4, 2, 3, { color: 0x6a6c70, gloss: .5 });
    K.letters('ARMSTRONG BASE', { at: new V(gx, Y + 9.6, z - 3.4), yaw: 0, size: 3, color: 0xe9eef4, mode: 'lit', glow: 1.5 });
  }

  // The short list: troopers who finished Asphyxiation Alley, cut into a lit slab by the gate. Names INVENTED.

  {
    const x = X + 58, z = Z + 172, y = at(x, z);
    K.box(x, y - 1, z, 34, 15, 3, { color: 0x3b3d41, kind: 3 }).box(x, y - .4, z + 4, 34, .7, 1, { color: COLD, glow: 2 });
    ['A. OKONKWO', 'J. REINHOLT', 'M. DUARTE', 'S. VANCE', 'L. TAMURA', 'R. OYELARAN', 'P. KESSLER'].forEach((t, i) => K.letters(t, { at: new V(x + (i % 2 ? 1.5 : -15), y + 11.8 - Math.floor(i / 2) * 3, z + 1.6), size: 1.6, align: 'left', color: 0xe9eef4, mode: 'lit', glow: .8 }));
    pool(58, 182, 26, .7);
  }

  // ---------- the outer wall and its turrets ----------

  const turrets = [];
  WALL.forEach((a, i) => {
    const b = WALL[(i + 1) % WALL.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, out = [uz, -ux], n = Math.max(1, Math.round((L - 24) / 58));
    if (i !== GATE) for (let k = 0; k < n; k++) {
      const s0 = 10 + (L - 20) * k / n, s1 = 10 + (L - 20) * (k + 1) / n, q = (s, d) => [a[0] + ux * s + out[0] * d, a[1] + uz * s + out[1] * d], p0 = q(s0, 0), p1 = q(s1, 0), y = Math.max(G(...p0), G(...p1), G(...q((s0 + s1) / 2, 0)));
      mass([q(s0, 6), q(s1 + .3, 6), q(s1 + .3, -5), q(s0, -5)], y, [6.5, 5.5], { batter: .22, len: 19, wash: 1, reach: 15 });
      const m = q((s0 + s1) / 2, 15);
      pool(m[0], m[1], 32, .5);
      K.box(X + m[0] - out[0] * 9.6, y + 7.5, Z + m[1] - out[1] * 9.6, 2.4, .8, 1.4, { yaw: K.face(...out), color: COLD, glow: 3 });
    }
    const y = Math.max(G(a[0], a[1]), G(a[0] + 12, a[1]), G(a[0], a[1] + 12), G(a[0] - 12, a[1] - 12)), t = Math.atan2(a[1], a[0]), r = i === GATE || i === GATE + 1 ? 15 : 18;
    const top = mass(Array.from({ length: 6 }, (_, k) => [a[0] + Math.cos(t + k / 6 * TAU) * r, a[1] + Math.sin(t + k / 6 * TAU) * r]), y, [8, [2.2, 1], 7], { batter: .16, wash: .6 });
    turrets.push([a[0], top, a[1], t]);
    pool(a[0] * 1.06, a[1] * 1.06, 46, .55);
  });

  // An inner ring of four turrets stands free on low plinths round the keep.

  for (const [x, z] of [[225, -70], [205, 40], [-40, -205], [-200, 170]]) turrets.push([x, mass(Array.from({ length: 6 }, (_, k) => [x + Math.cos(k / 6 * TAU) * 13, z + Math.sin(k / 6 * TAU) * 13]), G(x, z) + .5, [7], { batter: .3 }), z, Math.atan2(z, x)]);

  // The turret: a wedge of flat slabs that turns on its plinth, two long barrels and a red eye. Its front is +x.

  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), v4 = new V(), one = new V(1, 1, 1), zero = new V(0, 0, 0);
  // The turrets' floodlights lead from far off.

  for (const [x, y, z] of turrets) K.beacon(new V(X + x, y + 7, Z + z), COLD, { mode: 'steady', size: .9, px: 4.5, far: .8 });
  const guns = K.copies(S => {
    S.drum(0, -.4, 0, 10.5, 10, 1.6, { seg: 20, color: 0x3a3c40, gloss: .4 });
    loft(S, quadR(-10, 10, 7.5, 5.5, 1.2), quadR(-7.5, 1.5, 4.6, 3.6, 9.5), { color: 0x77797c, gloss: .25, kind: 2 });
    for (const k of [-1, 1]) { loft(S, quadR(-8, 8.5, 1, 1, 1.4, k * 8.2), quadR(-6, 3, .9, .9, 7.6, k * 7), { color: 0x5e6064, gloss: .25, kind: 2 }); S.bar(new V(5, 4.2, k * 2.7), new V(25, 5.8, k * 2.7), .75, { color: STEEL, gloss: .7, seg: 8, open: false }); S.bar(new V(20.5, 5.43, k * 2.7), new V(25.4, 5.84, k * 2.7), 1.15, { color: 0x34363a, seg: 8, open: false }); }
    S.box(5.2, 5.6, 0, 1.6, 1.3, 1.8, { color: HUE.red, glow: 5 }).box(-6, 9.3, 0, 2, 2.4, 2, { color: 0x34363a });
  }, turrets.map(() => m4), { moving: true });
  const aim = t => { turrets.forEach(([x, y, z, a], i) => { const u = (t / 38 + i * .37) % 1, turn = .9 * (ease(clamp(u / .22)) - ease(clamp((u - .5) / .22))) - .45; guns.setMatrixAt(i, m4.compose(v4.set(X + x, y, Z + z), q4.setFromAxisAngle(UP, -(a + turn)), one)); }); guns.instanceMatrix.needsUpdate = true; };
  aim(0);

  // The bridge over the road between the gate turrets.

  K.box(X + 240, G0 + 6, Z + 384, 62, 6, 12, { color: 0x5d5f62, kind: 3 }).box(X + 240, G0 + 5.4, Z + 390.4, 40, .5, .5, { color: COLD, glow: 2.4 });
  K.letters('ALL VEHICLES HALT', { at: new V(X + 240, G0 + 9, Z + 390.1), size: 2.2, color: 0xe9eef4, mode: 'lit', glow: 1.3 });
  pool(240, 420, 40, .8); pool(240, 480, 44, .6);

  // ---------- inside the wall ----------

  // Barracks: low slabs banked with soil, a lit slit along each, in two bent rows.

  for (const [x, z, l, yaw] of [[-300, 110, 74, .35], [-250, 142, 74, .35], [-330, -110, 66, -.5], [-280, -160, 80, -.5], [-215, -195, 70, -.5], [-120, 250, 84, .12], [-20, 262, 84, .12], [-150, 300, 70, .12]]) {
    const y = G(x, z) - .5, c = Math.cos(yaw), s = Math.sin(yaw), q = (u, v, h) => new V(X + x + c * u - s * v, y + h, Z + z + s * u + c * v), r4 = (u, v, h) => [q(-u, -v, h), q(u, -v, h), q(u, v, h), q(-u, v, h)];
    loft(K, r4(l / 2 + 7, 17, -1), r4(l / 2, 9, 6), { color: 0x77756f, kind: 3, gloss: 0 });
    loft(K, r4(l / 2 - 1, 8, 5), r4(l / 2 - 3, 7, 9.4), { color: 0x66686a, kind: 3, gloss: .05 });
    for (const k of [-1, 1]) K.beam(q(-l / 2 + 5, k * 7.7, 7.4), q(l / 2 - 5, k * 7.7, 7.4), .7, 1, { color: COLD, glow: 1.7 });
    K.lock(q(l / 2 + 3, 0, 0).x, q(l / 2 + 3, 0, 0).z, K.face(c, s), { s: .95, color: 0x8a8c8e, kind: 2 });
    const e = q(l / 2 + 16, 0, 0); K.pool(e.x, e.z, 26, .55, COOL);
  }

  // Two pads for the hoppers on duty, with ruby lights, and a hangar cut into a bank.

  const pads = [[268, -178, 28], [196, -238, 22]].map(([x, z, r]) => { const y = K.pad(X + x, Z + z, r, { mark: 'cross', light: 'ruby' }); pool(x, z, r * 2.2, .5); return new V(X + x, y, Z + z); });
  mass([[60, -290], [140, -282], [132, -226], [52, -234]], G(96, -258) + .5, [7, 6], { batter: .35, len: 16 });
  K.box(X + 90, G(90, -230) - .5, Z - 228, 46, 9, 4, { yaw: .13, color: 0x3a3c40, kind: 2 }).box(X + 89, G(90, -230) - .5, Z - 225.6, 38, 7.4, 1, { yaw: .13, color: COLD, glow: .7 });
  pool(88, -208, 44, .8);

  // Armed rovers parked in the open, ready to roll, and tanks of breathing gas.

  const rover = S => { loft(S, quadR(-4, 4.6, 1.8, 1.6, 1.1), quadR(-3.6, 2.2, 1.5, 1.2, 3), { color: 0x7d8084, gloss: .3 }); S.box(1.4, 2.2, 0, 1.6, .8, 2.7, { color: COLD, glow: .8 }); for (const x of [-2.8, 0, 2.8]) for (const k of [-1, 1]) S.add(new THREE.CylinderGeometry(1, 1, .9, 7).rotateX(Math.PI / 2), { color: 0x26282b, at: [x, 1, k * 2.1] }); S.bar(new V(-2, 3.6, 0), new V(3, 4, 0), .22, { color: STEEL, seg: 4 }); S.box(-2, 2.9, 0, 1.6, 1.1, 1.4, { color: 0x55585c }); };
  const parked = [];
  for (let i = 0; i < 22; i++) { const x = 20 + (i % 11) * 7.4 - (i > 10 ? 6 : 0), z = 318 + Math.floor(i / 11) * 17; parked.push(new THREE.Matrix4().compose(W(x, 0, z), new THREE.Quaternion().setFromAxisAngle(UP, 1.35), one)); }
  each(rover, parked);
  await K.rest();
  pool(20, 326, 40, .5); pool(72, 326, 40, .6);
  for (let i = 0; i < 7; i++) { const x = 226 + (i % 4) * 15, z = 110 + Math.floor(i / 4) * 17 + i * 3, y = G(x, z); K.drum(X + x, y - 1, Z + z, 6, 6, 11, { seg: 16, color: 0x8d8f91, kind: 2, gloss: .35 }).drum(X + x, y + 10, Z + z, 6, 2, 3, { seg: 16, color: 0x7d8083, gloss: .35 }); }
  K.tube([[X + 190, Z + 128], [X + 214, Z + 118]], 2, { color: 0x8a8c8e, kind: 2, nodes: false, band: 0 });

  // The parade ground: a slab with painted lanes, companies formed up on it, and munition bunkers banked with soil.

  {
    const px = 316, pz = 130, y = Math.max(G(px - 36, pz - 60), G(px + 36, pz + 60), G(px, pz), G(px + 36, pz - 60), G(px - 36, pz + 60)), yaw = .14, c = Math.cos(yaw), s = Math.sin(yaw), q = (u, v, h) => new V(X + px + c * u - s * v, y + h, Z + pz + s * u + c * v);
    K.box(X + px, y - 4, Z + pz, 78, 4.6, 132, { yaw, color: 0x5f6164, kind: 2, gloss: .15 });
    for (let i = 0; i <= 8; i++) K.beam(q(-34, -60 + i * 15, .75), q(34, -60 + i * 15, .75), .5, .1, { color: HUE.paint });
    const men = [];
    for (let co = 0; co < 6; co++) for (let i = 0; i < 40; i++) men.push(new THREE.Matrix4().makeRotationY(-yaw).setPosition(q((co % 2 ? 6 : -28) + (i % 10) * 2.4, -52 + Math.floor(co / 2) * 45 + Math.floor(i / 10) * 2.6, .65)));
    each(S => { S.box(0, 0, 0, .5, 1.8, .7, { color: 0xb9bdc2 }).box(0, 1.8, 0, .5, .5, .5, { color: 0xe8b25a, glow: .8 }); }, men);
    for (const [u, v] of [[-44, -40], [-44, 40], [44, -40], [44, 40]]) { const p = q(u, v, 0); K.bar(p, p.clone().add(new V(0, 15, 0)), .28, { px: 1.1 }).box(p.x, p.y + 15, p.z, 3, .5, 3, { color: COLD, glow: 4 }); K.pool(p.x - Math.sign(u) * 18, p.z, 52, .6, COOL); }
  }
  for (const [x, z, yaw] of [[262, -20, .1], [296, -62, .25], [318, -108, .4], [-300, -40, 1.4], [-150, 190, .2]]) {
    const y = G(x, z) - .5, c = Math.cos(yaw), s = Math.sin(yaw), r4 = (u, v, h) => [[-u, -v], [u, -v], [u, v], [-u, v]].map(([a, b]) => new V(X + x + c * a - s * b, y + h, Z + z + s * a + c * b));
    loft(K, r4(21, 16, -1), r4(11, 7, 7.5), { color: 0x83817a, kind: 3, gloss: 0 });
    K.box(X + x - s * 13, y, Z + z + c * 13, 11, 6, 4, { yaw, color: 0x66686a, kind: 3 }).box(X + x - s * 15.2, y + .4, Z + z + c * 15.2, 7, 4.6, .5, { yaw, color: HUE.hazard, kind: 7 });
    pool(x - s * 26, z + c * 26, 26, .6);
  }

  // Yard lamps on thin masts.

  for (const [x, z] of [[170, 215], [60, 215], [270, 210], [300, 30], [280, -90], [130, -190], [-20, -165], [-120, -260], [-210, -110], [-310, 20], [-210, 90], [-90, 175], [150, 330], [-60, 330], [-220, 240]]) {
    const y = G(x, z);
    K.bar(new V(X + x, y - 1, Z + z), new V(X + x, y + 17, Z + z), .28, { color: HUE.iron, px: 1.1 }).box(X + x, y + 17, Z + z, 4, .8, 1.6, { color: 0x46484c }).box(X + x, y + 16.6, Z + z, 3.4, .4, 1.3, { color: COLD, glow: 4 });
    pool(x, z, 40, .6);
  }

  // ---------- missile silos ----------

  // Lids lie flush in the soil in three arcs north of the wall. One opens, waits and shuts again.

  const lids = [];
  for (let r = 0; r < 3; r++) for (let i = 0; i < 9 - r; i++) { const a = (-128 + (i + r * .5) * 12.5) * Math.PI / 180, R = 425 + r * 58; lids.push([Math.cos(a) * R, Math.sin(a) * R]); }
  const OPEN = 6;
  lids.forEach(([x, z], i) => {
    const y = G(x, z);
    K.drum(X + x, y - 1.5, Z + z, 13, 12.2, 2.1, { seg: 24, color: 0x6e6f70, kind: 3 });
    K.add(new THREE.CylinderGeometry(9.6, 9.6, .8, 24, 1, true), { color: HUE.hazard, kind: 7, at: [X + x, y + .7, Z + z] });
    if (i !== OPEN) { K.drum(X + x, y + .1, Z + z, 9.4, 8.4, 1.4, { seg: 24, color: 0x7f8286, gloss: .5, kind: 2 }); K.box(X + x, y + 1.3, Z + z, 16, .45, .5, { color: DARK }); }
    red(new V(X + x + 11, y + 1.6, Z + z), { mode: i === OPEN ? 'blink' : 'steady', size: .8, gone: i === OPEN ? 0 : 4500 });
    pool(x, z, 24, .22, [1.1, .25, .2]);
  });

  // The ready silo inside the wall: its lid lifts, a missile rises on its lift, waits and sinks again.

  const RS = [322, 2], ry = G(...RS), rlid = K.part(S => { S.drum(10, 0, 0, 10.4, 9.6, 2.2, { seg: 28, color: 0x7f8286, gloss: .5, kind: 2 }); S.box(10, 2.2, 0, 17, .6, 1.2, { color: HUE.hazard, kind: 7 }); S.box(10, 2.2, 0, 1.2, .6, 17, { color: DARK }); S.drum(10, -.3, 0, 8, 8, .3, { seg: 24, color: 0x5a4038, glow: .12 }); });
  K.drum(X + RS[0], ry - 1.5, Z + RS[1], 17, 15, 2.6, { seg: 28, color: 0x6e6f70, kind: 2 }); K.drum(X + RS[0], ry + 1.1, Z + RS[1], 12.4, 12.4, .5, { seg: 28, color: HUE.hazard, kind: 7 }); K.drum(X + RS[0], ry + 1.55, Z + RS[1], 9.6, 9.6, .2, { seg: 24, color: 0xff6a3a, glow: 1 });
  rlid.position.set(X + RS[0] - 10, ry + 1.7, Z + RS[1]);
  for (let k = 0; k < 12; k++) { const a = k / 12 * TAU; K.beacon(new V(X + RS[0] + Math.cos(a) * 15, ry + 1.6, Z + RS[1] + Math.sin(a) * 15), HUE.red, { mode: 'chase', rate: .6, phase: k / 12, size: 1 }); }
  for (const s of [-1, 1]) { const x = X + RS[0], z = Z + RS[1] + s * 21; K.box(x, ry - 1, z, 7, 5.5, 5, { color: 0x4c4e52, kind: 2, gloss: .3 }); K.box(x + 3.6, ry + 1.6, z, .2, 1, 3.4, { color: COLD, glow: .6 }); K.bar(new V(x - 2, ry + 4, z), new V(x - 2, ry + 13, z), .25, { color: STEEL, px: 1 }); K.box(x - 2, ry + 13, z, 2, .5, 2, { color: COLD, glow: 3 }); }
  pool(...RS, 44, .8, [1, .5, .34]);
  const missile = K.part(S => { S.drum(0, 0, 0, 2.4, 2.4, 17, { seg: 16, color: 0xd8dadc, gloss: .4, kind: 2 }); S.drum(0, 17, 0, 2.4, .3, 6, { seg: 16, color: 0xb8382c, gloss: .4 }); for (const h of [3, 11]) S.drum(0, h, 0, 2.46, 2.46, 1, { seg: 16, open: true, color: 0x26282b }); for (let k = 0; k < 4; k++) S.box(Math.cos(k * TAU / 4) * 3, 0, Math.sin(k * TAU / 4) * 3, k % 2 ? .3 : 2.6, 4, k % 2 ? 2.6 : .3, { color: 0x5b5f64 }); });
  missile.position.set(X + RS[0], ry - 24, Z + RS[1]);

  // Walkers eleven meters tall stride their beat between the keep and the wall, each with a lamp on its chin.

  const WALK = 4, body = K.copies(S => {
    S.box(0, 6.6, 0, 3, 1.6, 4.2, { color: 0x3a3d41, kind: 2 }); loft(S, quadR(-3.4, 3.2, 2.4, 1.9, 8), quadR(-3, 1.6, 1.9, 1.3, 11.4), { color: 0x858a8f, kind: 2, gloss: .4, under: 1 }); S.box(2.5, 8.9, 0, 1.5, .8, 2.6, { color: 0xffb060, glow: 1.4 }); S.box(-3.4, 8.4, 0, 1.4, 2.6, 3.4, { color: 0x4a4d51 });
    for (const s of [-1, 1]) { S.box(0, 8.6, s * 3, 2.6, 1.8, 1.4, { color: 0x5b5f64, kind: 2 }); S.bar(new V(1, 9.4, s * 3.1), new V(6, 9.2, s * 3.1), .4, { color: DARK, seg: 7, open: false }); S.box(-1.4, 11.2, s * 1.4, 2, 1.3, 1, { color: 0x4a4d51 }); }
    S.box(3, 7.6, 0, .6, .5, 1.6, { color: COLD, glow: 5 }); S.box(-1, 11.4, 0, .5, 1.2, .5, { color: HUE.red, glow: 3 });
  }, Array.from({ length: WALK }, () => new THREE.Matrix4()), { moving: true }), legs = K.copies(S => { S.bar(new V(0, 0, 0), new V(-1.2, -3.4, 0), .75, { color: 0x6d7176, seg: 8, open: false }); S.bar(new V(-1.2, -3.4, 0), new V(.2, -6.4, 0), .55, { color: STEEL, seg: 8, open: false }); S.box(.5, -7, 0, 3.4, .7, 2.2, { color: 0x3a3d41 }); S.box(-1.4, -3.9, 0, 1.4, 1.2, 1.5, { color: HUE.hazard, kind: 7 }); }, Array.from({ length: WALK * 2 }, () => new THREE.Matrix4()), { moving: true });
  const BEAT = new THREE.CatmullRomCurve3([[300, -150], [352, -100], [372, -46], [372, 6], [346, 42], [286, 54], [236, 40], [230, -20], [236, -80], [262, -112]].map(([x, z]) => new V(X + x, 0, Z + z)), true), beatL = BEAT.getLength(), bd = new V(), hip = new V(), turn = new THREE.Quaternion(), swing = new THREE.Quaternion(), FWD = new V(0, 0, 1);

  // Two companies march past in column, three rows of eight to a block.

  const MARCH = 96, company = K.copies(S => { S.box(0, .8, 0, .6, 1.1, .85, { color: 0xc4c8cc }); S.box(0, 0, 0, .35, .8, .6, { color: 0x55585c }); S.box(0, 1.9, 0, .5, .5, .5, { color: 0xe8b25a, glow: .9 }); S.bar(new V(.2, 1.2, .5), new V(-.3, 2.6, .5), .08, { color: DARK, seg: 4 }); }, Array.from({ length: MARCH }, () => new THREE.Matrix4()), { moving: true, dist: 1900 });
  const muster = t => {
    const u = (t % 48) / 48, up = ease(clamp((u - .12) / .12)) - ease(clamp((u - .78) / .12)), rise = ease(clamp((u - .28) / .16)) - ease(clamp((u - .6) / .16));
    rlid.rotation.z = 1.85 * up; missile.position.y = ry - 24 + 23 * rise; missile.visible = rise > .01;
    for (let i = 0; i < WALK; i++) {
      const s = (t * 3.4 + i * beatL / WALK) % beatL; BEAT.getPointAt(s / beatL, v4); BEAT.getTangentAt(s / beatL, bd); turn.setFromAxisAngle(UP, -Math.atan2(bd.z, bd.x)); const ph = s / 4.6 * Math.PI, y = at(v4.x, v4.z) + .3 * Math.abs(Math.cos(ph));
      v4.y = y; body.setMatrixAt(i, m4.compose(v4, turn, one));
      for (const k of [0, 1]) { hip.set(0, 7.2, k ? 1.9 : -1.9).applyQuaternion(turn).add(v4); swing.setFromAxisAngle(FWD, .42 * Math.sin(ph + k * Math.PI)); legs.setMatrixAt(i * 2 + k, m4.compose(hip, q4.copy(turn).multiply(swing), one)); }
    }
    for (let i = 0; i < MARCH; i++) {
      const block = Math.floor(i / 24), row = Math.floor(i % 24 / 4), file = i % 4, s = ((t * 1.7 + block * 26 + row * 2.6) % 232 + 232) % 232, back = s > 116, z = back ? 116 - (s - 116) : s, x = 205 + (back ? 9 : 0) + file * 1.9 - 3, px = X + x, pz = Z - 92 + z;
      company.setMatrixAt(i, m4.compose(v4.set(px, at(px, pz) + .1 * Math.abs(Math.sin(t * 5 + file)), pz), q4.setFromAxisAngle(UP, back ? Math.PI / 2 : -Math.PI / 2), one));
    }
    body.instanceMatrix.needsUpdate = legs.instanceMatrix.needsUpdate = company.instanceMatrix.needsUpdate = true;
  };
  const [sx, sz] = lids[OPEN], sy = G(sx, sz);
  K.drum(X + sx, sy + .2, Z + sz, 9, 9, .3, { seg: 24, color: 0xff6a3a, glow: 1.6 }).drum(X + sx, sy + .4, Z + sz, 3, .4, 5.5, { seg: 12, color: 0xd8dadc, gloss: .5 });
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; K.beacon(new V(X + sx + Math.cos(a) * 11, sy + 1.2, Z + sz + Math.sin(a) * 11), HUE.red, { mode: 'chase', rate: .7, phase: i / 16, size: 1.3 }); }
  const lid = K.part(S => { S.drum(9.4, 0, 0, 9.6, 8.8, 1.6, { seg: 24, color: 0x7f8286, gloss: .5, kind: 2 }); S.box(9.4, 1.5, 0, 16, .45, .5, { color: DARK }); });
  lid.position.set(X + sx - 9.4, sy + .6, Z + sz);

  // ---------- Asphyxiation Alley ----------

  // A mock dome, torn on purpose: bare ribs, some panels still on, a street of blank blocks inside, alarm light.

  {
    const ax = 455, az = 392, R = 64, n = 16, m = 6, y = G(ax, az) - .3, H = R * .66, pt = (k, j, s = 1) => { const a = k / n * TAU, b = j / m * Math.PI / 2; return new V(X + ax + Math.cos(a) * R * s * Math.cos(b), y + 3 + H * s * Math.sin(b), Z + az + Math.sin(a) * R * s * Math.cos(b)); };
    K.frame(X + ax, Z + az, R, { h: .66, ribs: n, rings: m, done: .85, color: 0x6a6d72, w: .7, px: 1.4, lamps: false, y });
    const torn = (k, j) => Math.hypot(((k + 6) % n) - 8.6, (j - 2.2) * 1.2) < 2.7;
    for (let k = 0; k < n; k++) for (let j = 0; j < m - 1; j++) {
      if (torn(k, j) || rnd() < .22) continue;
      const p = [pt(k + .04, j + .04, 1.012), pt(k + .96, j + .04, 1.012), pt(k + .96, j + .96, 1.012), pt(k + .04, j + .96, 1.012)], tip = rnd() < .14 ? 4 : 0;
      p[2].y -= tip; p[3].y -= tip * .4;
      const A = quads(); A.quad(p, p[0].clone().sub(new V(X + ax, y - 20, Z + az)), 0, [0xb7b4aa, 0xa6a49c, 0x8f8e88][Math.floor(rnd() * 3)]); A.flush(K, { kind: 5 });
    }
    mass(Array.from({ length: 12 }, (_, k) => [ax + Math.cos(k / 12 * TAU) * (R + 4), az + Math.sin(k / 12 * TAU) * (R + 4)]), y, [2.6], { batter: .5, len: 40, wash: .3, roof: 0x55534f });
    for (const [x, z, w, h, d, yaw] of [[-26, -16, 18, 17, 15, .1], [-30, 14, 16, 11, 20, .1], [-4, -30, 17, 23, 13, .1], [2, 22, 20, 14, 14, .1], [24, -14, 15, 19, 18, .1], [28, 14, 14, 9, 16, .3]]) {
      const wx = X + ax + x, wz = Z + az + z, cut = h * (.55 + rnd() * .3);
      K.box(wx, y + 1.8, wz, w, cut, d, { yaw, color: 0x9a978f, kind: 5, win: .55 });
      K.box(wx - w * .16, y + 1.8, wz - d * .1, w * .62, h, d * .74, { yaw, color: 0x85837c, kind: 5, win: .55 });
      K.box(wx + w * .3, y + 1.8 + cut, wz + d * .3, w * .2, h * .18, d * .3, { yaw: yaw + .2, color: 0x74726c, kind: 5 });
      K.box(wx, y + 1.8, wz, 3, 3.4, d + .5, { yaw, color: HUE.red, glow: 1.6 });
      red(new V(X + ax + x, y + h + 3, Z + az + z), { mode: 'blink', rate: 1.1, size: 1.3 });
    }
    for (let i = 0; i < 16; i++) { const a = rnd() * TAU, r = 14 + rnd() * 60; K.box(X + ax + Math.cos(a) * r, y + (r < 60 ? 1.7 : -.2), Z + az + Math.sin(a) * r, 2 + rnd() * 6, .5 + rnd() * 1.4, 2 + rnd() * 4, { yaw: rnd() * 3, color: 0x7d7b75, kind: 5 }); }
    pool(ax, az, 86, 2.2, [1.5, .28, .2]); pool(ax + 20, az + 60, 40, .6);
    K.lock(X + ax - 48, Z + az + 52, K.face(-1, 1), { s: 1.5, color: 0x9a9b9c });
    K.letters('ASPHYXIATION ALLEY', { at: new V(X + ax + 8, y + 6.4, Z + az + R + 10), size: 3.6, color: 0xffd9c8, mode: 'lit', glow: 1.6, back: 0x2a1a1a });
    for (const k of [-1, 1]) K.bar(new V(X + ax + 8 + k * 17, y - 1, Z + az + R + 9.6), new V(X + ax + 8 + k * 17, y + 6, Z + az + R + 9.6), .4, { color: HUE.iron });
  }

  // ---------- the low-gravity course ----------

  // Walls, towers and hoops spaced for jumps of thirty meters, in three painted lanes south of the wall.

  const hops = [];
  for (let l = 0; l < 3; l++) {
    const z0 = 440 + l * 30, path = [];
    for (let i = 0; i < 10; i++) {
      const x = 150 - i * 34 - l * 9, z = z0 + Math.sin(i * 1.4 + l) * 3, k = (i * 5 + l * 3) % 6, y = G(x, z), wx = X + x, wz = Z + z;
      let h = 0;
      if (k === 0) { h = 11; K.box(wx, y - 1, wz, 2.2, h + 1, 17, { color: 0x66686a, kind: 3 }).box(wx, y + h - 1.6, wz, 2.6, 1.2, 17.4, { color: HUE.hazard, kind: 7 }); }
      if (k === 1) { h = 17; for (const s of [-1, 1]) for (const e of [-1, 1]) K.bar(new V(wx + e * 4, y - 1, wz + s * 4), new V(wx + e * 3, y + h - .6, wz + s * 3), .35, { color: HUE.iron, px: 1 }); K.box(wx, y + h - .8, wz, 9, .9, 9, { color: STEEL, kind: 2 }).box(wx, y + h * .5, wz, 8, .6, 8, { color: 0x55585c }); red(new V(wx, y + h + 1, wz), { size: .7, mode: 'steady' }); }
      if (k === 2) { h = 9; K.add(new THREE.TorusGeometry(6, .5, 5, 20).rotateY(Math.PI / 2), { color: 0xdde2e8, glow: .5, at: [wx, y + 10, wz] }); K.box(wx, y - 1, wz, 1.2, 5.6, 1.2, { color: HUE.iron }); }
      if (k === 3) { h = 6; for (let s = 0; s < 4; s++) K.drum(wx - 9 + s * 6, y - 1, wz + (s % 2 ? 4 : -4), 1.3, 1.1, 3 + s * 2, { seg: 8, color: 0x7a7c80 }); }
      if (k === 4) { h = 14; for (const s of [-1, 1]) K.box(wx, y - 1, wz + s * 7, 1.6, h + 1, 1.6, { color: 0x55585c }); for (let s = 0; s < 6; s++) K.bar(new V(wx, y + 2 + s * 2.3, wz - 7), new V(wx, y + 2 + s * 2.3, wz + 7), .16, { color: HUE.tie, px: .8, gone: 2500 }); }
      if (k === 5) { h = 5; loft(K, [[-8, -7], [8, -7], [8, 7], [-8, 7]].map(([a, b]) => new V(wx + a, y - 1, wz + b)), [[-5, -6], [-1, -6], [-1, 6], [-5, 6]].map(([a, b]) => new V(wx + a, y + h, wz + b)), { color: 0x66686a, kind: 3 }); }
      path.push(new V(wx, y + h + (k === 2 ? 0 : .2), wz));
      if (i % 3 === 1) { pool(x, z, 30, .5); }
    }
    for (const e of [-13, 13]) for (let i = 0; i < 9; i++) K.beam(W(150 - i * 36 - l * 9, .3, z0 + e), W(128 - i * 36 - l * 9, .3, z0 + e), .5, .3, { color: COLD, glow: 1.6, px: .8 });
    hops.push(path);
  }
  const suit = S => { S.box(0, .7, 0, .55, 1.1, .8, { color: 0xb9bdc2 }).box(-.35, .9, 0, .4, .9, .7, { color: 0x55585c }).box(0, 1.8, 0, .5, .5, .5, { color: 0xe8b25a, glow: .8 }).box(0, 0, -.22, .3, .8, .28, { color: 0x8a8e94 }).box(0, 0, .22, .3, .8, .28, { color: 0x8a8e94 }); };
  const TROOP = 33, DRILL = 54, squad = K.copies(S => { suit(S); S.box(-.1, 2.2, 0, .3, .28, .3, { color: COLD, glow: 7 }); }, Array.from({ length: TROOP + DRILL }, () => m4), { moving: true, dist: 1900 });

  // ---------- the live-fire range ----------

  const RX = -432, RZ = -215, rd = new V(-.83, 0, -.56), rs = new V(.56, 0, -.83), rp = (d, s, h) => { const x = RX + rd.x * d + rs.x * s, z = RZ + rd.z * d + rs.z * s; return W(x, h, z); };
  for (let i = 0; i <= 12; i++) { const s = (i - 6) * 11; K.beam(rp(-6, s, -1), rp(-6, s, 5.4), 1, 1, { color: 0x4a4c50 }); if (i < 12) { K.beam(rp(4, s + 3, .8), rp(4, s + 8, .8), 1.4, 1.8, { color: 0x6e6f70, kind: 3 }); for (const d of [70, 130, 190]) { const p = rp(d + (i * 37) % 30, s + 5.5, 0); K.box(p.x, p.y, p.z, .4, 3.6, 2.4, { yaw: -.6, color: 0xe6e2d8, glow: .25 }); } } }
  K.beam(rp(-6, -67, 5.8), rp(-6, 67, 5.8), 9, .8, { color: 0x55585c, kind: 2 }); K.beam(rp(-1.8, -66, 5), rp(-1.8, 66, 5), .3, .3, { color: COLD, glow: 2.4 });
  loft(K, [rp(236, -76, -2), rp(236, 76, -2), rp(280, 80, -2), rp(280, -80, -2)], [rp(254, -66, 15), rp(254, 66, 15), rp(262, 66, 15), rp(262, -66, 15)], { color: 0x7a7872, kind: 3, gloss: 0 });
  for (const s of [-40, 0, 40]) { for (const d of [0, 110, 215]) { const p = rp(d, s, 0); K.pool(p.x, p.z, 38, .42, COOL); } }
  for (const s of [-74, 74]) red(rp(240, s, 12), { mode: 'blink', size: 1.4 });
  const BOLT = 10, bolts = K.copies(S => S.box(0, -.12, 0, 9, .24, .24, { color: 0xff5a3a, glow: 6 }), Array.from({ length: BOLT }, () => m4), { moving: true, dist: 1500 });

  // ---------- groundroads ----------

  // Packed gravel with low banks and marker posts: one to the Jinteki side of the colony, one to the Battleground.

  const track = (pts, w) => {
    const c = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new V(x, 0, z)), false, 'centripetal'), n = Math.round(c.getLength() / 22), P2 = c.getSpacedPoints(n), side = i => { const a = P2[Math.max(0, i - 1)], b = P2[Math.min(n, i + 1)], t = b.clone().sub(a).normalize(); return new V(-t.z, 0, t.x); }, A = quads();
    const rows = P2.map((p, i) => { const s = side(i), y = Math.max(...[-w, 0, w].map(k => G(p.x + s.x * k, p.z + s.z * k))) + .35; return [-1.35, -1, 1, 1.35].map((k, j) => new V(X + p.x + s.x * w * k, j % 3 ? y : y - 2.2, Z + p.z + s.z * w * k)); });
    for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) A.quad([rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]], UP, 0, j === 1 ? 0x8f8c84 : 0x7c7971);
    A.flush(K, { gloss: 0, kind: 0 });
    const N = K.parts.at(-1).attributes.normal;
    for (let i = 0; i < N.count; i++) N.setXYZ(i, .29, .957, 0);
    P2.forEach((p, i) => { if (i % 4 !== 2) return; const s = side(i), k = i % 8 === 2 ? 1 : -1, b = W(p.x + s.x * w * 1.3 * k, 0, p.z + s.z * w * 1.3 * k); K.bar(b, b.clone().add(new V(0, 4, 0)), .16, { px: 1, gone: 3000 }); K.beacon(b.add(new V(0, 4.4, 0)), COLD, { mode: 'steady', size: .8, far: .4, gone: i % 8 === 2 ? 0 : 4500 }); K.pool(b.x, b.z, 17, .3, COOL); });
    return rows.map(r => r[1].clone().add(r[2]).multiplyScalar(.5));
  };
  const out = track([[240, 466], [262, 530], [400, 556], [560, 540], [612, 400], [600, 120], [628, -420], [700, -1100], [690, -1700], [650, -1960]], 6);
  const west = track([[238, 470], [190, 566], [40, 590], [-300, 520], [-560, 440], [-800, 330]], 6);
  const convoy = K.copies(S => { rover(S); for (const k of [-1, 1]) S.box(4.4, 1.5, k * 1.1, .4, .5, .6, { color: COLD, glow: 6 }); S.box(-4.2, 1.6, 0, .3, .4, 2.4, { color: HUE.red, glow: 4 }); }, Array.from({ length: 7 }, () => m4), { moving: true, dist: 5000 });

  // ---------- the Battleground ----------

  const cb = Math.cos(BG.turn), sb = Math.sin(BG.turn), bg = (u, v) => [BG.x + u * cb - v * sb, BG.z + u * sb + v * cb];

  // Dead machines under clear sealant. The film catches Earth, the sun and a passing drone's lamp in broken glints.

  const sweep = { value: new V(0, -1e4, 0) }, filmMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .58, metalness: .15, side: THREE.DoubleSide });
  filmMat.userData.uniforms = { uSweep: sweep };
  K.lit(filmMat, { key: 'sealant', head: 'uniform vec3 uSweep, uSun;', emit: `
    vec3 n = normalize(vWN), eye = normalize(cameraPosition - vWP);
    if (dot(n, eye) < 0.) n = -n;
    float far_ = distance(cameraPosition, vWP), fine = 1. - smoothstep(500., 2200., far_);
    vec2 q = floor(vec2(dot(vWP, vec3(.9, .5, .2)), dot(vWP, vec3(-.2, .6, .9))) / 1.1);
    vec3 w = vec3(cell(q), cell(q + 17.), cell(q + 41.)) - .5;
    vec3 r = normalize(reflect(-eye, normalize(n + w * .3 * fine)));
    float f = .2 + .8 * pow(max(1. - max(dot(n, eye), 0.), 0.), 3.);
    vec3 film = vec3(.34, .43, .56) * f * smoothstep(-.15, .7, r.y) * mix(.28, .5, uNight) * (1. - .8 * smoothstep(2500., 4500., far_));
    film += vec3(.75, .9, 1.15) * pow(max(dot(r, normalize(uEarth)), 0.), 18.) * mix(.35, .9, uNight);
    film += vec3(1., .86, .66) * min(pow(max(dot(r, normalize(uSun)), 0.), 20.) * .9, .55) * (1. - uNight) * sunlit(vWP);
    vec3 d = uSweep - vWP; float dd = length(d);
    film += vec3(.85, 1., 1.2) * (1. - smoothstep(20., 130., dd)) * (.35 + .5 * max(dot(n, d / dd), 0.) + 2. * pow(max(dot(r, d / dd), 0.), 14.));
    totalEmissiveRadiance += film;` });

  const TINT = [0x8b8f86, 0x7c8188, 0x9a958a, 0x6f7468], tank = S => {
    for (const k of [-1, 1]) loft(S, quadR(-5.6, 5.2, .9, .9, 0, k * 3.4), quadR(-7, 7, .9, .9, 2.3, k * 3.4), { color: 0x5b5e60 });
    loft(S, quadR(-6.4, 6.8, 2.8, 2.4, 1.2), quadR(-6, 3.4, 2.5, 2, 3.4), { color: 0xc4c6c4 });
    loft(S, quadR(-4, 2.6, 2.3, 1.7, 3.3), quadR(-3.2, .8, 1.5, 1.1, 5.2), { color: 0xd6d8d6 });
    S.bar(new V(1, 4.2, 0), new V(10.6, 4.9, 0), .34, { color: 0x9a9c9c, seg: 4 });
  }, carrier = S => {
    loft(S, quadR(-6.6, 6.6, 2, 2, .5), quadR(-6.6, 6.2, 1.9, 1.9, 2.4), { color: 0x6a6d6e });
    loft(S, quadR(3.2, 6.4, 1.8, 1.7, 2.4), quadR(3.4, 5.2, 1.6, 1.5, 4.9), { color: 0xc8caca });
    const b = quadR(-6.4, 2.6, 1.9, 1.9, 0), t = quadR(-6.4, 2.6, 1.9, 1.9, 0); for (const p of b) p.y = 3 + (p.x + 6.4) * .3; for (const p of t) p.y = 6 + (p.x + 6.4) * .3; loft(S, b, t, { color: 0xb2b6b4, under: true });
  }, hopper = S => {
    const hexa = (r, y, sx = 1.5) => Array.from({ length: 6 }, (_, i) => new V(Math.cos(i / 6 * TAU) * r * sx, y, Math.sin(i / 6 * TAU) * r));
    loft(S, hexa(2.2, 2.6), hexa(3.6, 4.6), { color: 0xb4b8ba, under: true }); loft(S, hexa(3.6, 4.6), hexa(1.7, 7.4, 1.8), { color: 0xd2d6d8 });
    for (const a of [.7, 2.44, 3.84, 5.58]) S.bar(new V(Math.cos(a) * 3.2, 3.8, Math.sin(a) * 2.6), new V(Math.cos(a) * 8, 0, Math.sin(a) * 6), .3, { color: 0x8a8e90, seg: 3 });
    for (const k of [-1, 1]) loft(S, quadR(-2.6, 3, .8, .6, 3.6, k * 5.2), quadR(-2.6, 2, .7, .5, 5.2, k * 5.2), { color: 0x9a9ea0, under: true });
  }, shells = S => {
    for (let r = 0; r < 4; r++) for (let i = 0; i < 4 - r; i++) { const z = (i - (3 - r) / 2) * 1.5, y = .75 + r * 1.28; S.add(new THREE.CylinderGeometry(.72, .72, 4.4, 6, 1, true).rotateZ(Math.PI / 2), { color: r % 2 ? 0xa39a6a : 0x8e906e, at: [0, y, z] }); S.add(new THREE.ConeGeometry(.72, 2.2, 6, 1, true).rotateZ(-Math.PI / 2), { color: 0xb8b2a0, at: [3.3, y, z] }); }
  };

  // Companies stand in blocks, four across and six deep, nose to the sun. Kinds: tank, carrier, hopper, shells, wreck yard.

  const kinds = { t: [tank, 23, 14.5], c: [carrier, 21, 11.5], h: [hopper, 27, 22], s: [shells, 24, 17] }, tarps = [], PLAN = ['_th_', 'ttch', 'cw_t', 'thtt', 'csst', '_tc_'], SHIFT = [40, 0, 0, -34, 18, -20], lots = { t: [], c: [], h: [], s: [] };
  const BW = BG.half * 2 / 4, BD = BG.half * 2 / 6;
  PLAN.forEach((row, j) => [...row].forEach((k, i) => {
    if (!lots[k]) return;
    const [, du, dv] = kinds[k], nu = Math.floor((BW - 38) / du), nv = Math.floor((BD - 22) / dv), u0 = -BG.half + (i + .5) * BW + SHIFT[j], v0 = -BG.half + (j + .5) * BD;
    for (let a = 0; a < nu; a++) for (let b = 0; b < nv; b++) {
      const u = u0 + (a - (nu - 1) / 2) * du, v = v0 + (b - (nv - 1) / 2) * dv, edge = Math.hypot(u / BG.half, v / BG.half);
      if (rnd() < .075 || rnd() < (edge - 1.02) * 3) continue;
      const [x, z] = bg(u, v);
      if (k !== 's' && rnd() < .05) { tarps.push([x, z, k]); continue; }
      lots[k].push(new THREE.Matrix4().compose(W(x, -.2, z), new THREE.Quaternion().setFromAxisAngle(UP, -BG.turn + (rnd() - .5) * .05), k === 's' ? v4.set(1.5, 1.5, 1.5).clone() : one));
    }
  }));
  // One tank stands in the aisle under work lights while a crew sprays a fresh coat on it. Others wear a tarp and ropes.

  const [wx, wz] = bg(-140, 0), WY = G(wx, wz);
  lots.t.push(new THREE.Matrix4().compose(W(wx, .3, wz), new THREE.Quaternion().setFromAxisAngle(UP, -BG.turn), one));
  for (const [u, v] of [[-13, -8], [13, -8], [-13, 8], [13, 8]]) { const a = new V(X + wx + u, WY - .3, Z + wz + v), b = a.clone().add(new V(0, 9, 0)); K.bar(a, b, .16, { color: HUE.hazard, px: 1 }); K.box(b.x, b.y, b.z, 1.8, 1, 1.8, { color: HUE.white, glow: 2.2 }); }
  K.pool(X + wx, Z + wz, 34, .6, [1, .95, .85]);
  for (const v of [-6.4, 6.4]) { for (let u = -9; u <= 9; u += 3) K.bar(new V(X + wx + u, WY, Z + wz + v), new V(X + wx + u, WY + 5.4, Z + wz + v), .1, { color: 0xb8a060, px: .7, gone: 900 }); for (const h of [2.6, 5.2]) K.box(X + wx, WY + h, Z + wz + v, 19, .16, 1.6, { color: 0x8a6a44 }); }
  await K.rest();
  for (const [u, v, h, a] of [[-5, 6.4, 2.76, Math.PI], [3, -6.4, 5.36, 0], [7, 6.4, 5.36, Math.PI], [-10, 0, 0, 1.57]]) { person(K, K, X + wx + u, WY + h, Z + wz + v, a, 0xd8803a, { head: 0xe8e0d0, h: 1.05 }); const d = new V(Math.sin(a), 0, Math.cos(a)), q = new V(X + wx + u, WY + h + 1.2, Z + wz + v); K.bar(q, q.clone().addScaledVector(d, 1.2), .07, { color: DARK }); for (let i = 0; i < 4; i++) K.beacon(q.clone().addScaledVector(d, 1.5 + i * .5), 0x5a7a94, { size: .4 + i * .22, mode: 'flicker', phase: i * .23, gone: 3000 }); }
  for (let i = 0; i < 7; i++) K.drum(X + wx + 17 + (i % 3) * 1.9, WY - .1, Z + wz - 3 + (i / 3 | 0) * 1.9, .8, .8, 2.2, { seg: 10, color: i % 2 ? 0x3a7ab0 : 0xc8c8c4, gloss: .5 });
  for (const [x, z, k] of tarps) {
    const y = G(x, z) - .2, c = Math.cos(-BG.turn), sn = Math.sin(-BG.turn), [l, h, w] = k === 't' ? [7.6, 5.6, 4.8] : k === 'c' ? [7.2, 6.4, 3] : [6, 7.8, 6], R0 = [[1.12, 0], [1.03, .3], [.8, .72], [.35, 1]].map(([r, v]) => Array.from({ length: 12 }, (_, i) => { const a = i / 12 * TAU, f = q => Math.sign(q) * Math.abs(q) ** .6, u = f(Math.cos(a)) * l * r * (v ? .95 + rnd() * .1 : 1), t = f(Math.sin(a)) * w * r; return new V(X + x + c * u + sn * t, y + h * v * (v > .5 ? .92 + rnd() * .12 : 1), Z + z - sn * u + c * t); }));
    for (let i = 0; i < 3; i++) loft(K, R0[i], R0[i + 1], { color: [0x6f6a52, 0x5a6258, 0x7a6f5c][(x * 7 | 0) & 1], gloss: .12 });
    for (let i = 0; i < 12; i += 3) for (let j = 0; j < 3; j++) K.bar(R0[j][i], R0[j + 1][i], .09, { color: 0xc8b88a, px: .6, gone: 700 });
  }

  const film = (m, tint = true) => { m.material = filmMat; if (tint) for (let i = 0; i < m.count; i++) m.setColorAt(i, _c.set(TINT[Math.floor(rnd() * 4)]).multiplyScalar(.8 + .5 * rnd())); return m; };
  for (const k of Object.keys(lots)) film(K.copies(kinds[k][0], lots[k]));

  // Close to the camera the machines gain their fine parts, and each stands in a clear shell that has run into the dust.

  const star = (S, x, y, z, r, side) => { const p = []; for (let i = 0; i < 10; i++) { const q = k => { const a = k / 10 * TAU + TAU / 4, l = k % 2 ? r * .42 : r; return side ? [x + Math.cos(a) * l, y + Math.sin(a) * l, z] : [x + Math.sin(a) * l, y, z + Math.cos(a) * l]; }; p.push(x, y, z, ...q(i), ...q(i + 1)); } S.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)), { color: 0xf0f0ea, glow: 0 }); };
  const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 4: 'fgbc', 7: 'abc', 8: 'abcdefg' }, digits = (S, text, x, y, z, h, face) => [...text].forEach((ch, i) => { for (const g of SEG[ch]) { const w = h * .5, t = h * .16, [u, v, a, b] = { a: [0, h, w, t], b: [w / 2, h * .75, t, h / 2], c: [w / 2, h * .25, t, h / 2], d: [0, 0, w, t], e: [-w / 2, h * .25, t, h / 2], f: [-w / 2, h * .75, t, h / 2], g: [0, h / 2, w, t] }[g]; S.box(x + face * (u + i * h * .85), y + v - b / 2, z, a, b, .06, { color: 0xf0f0ea }); } });
  const wheel = (S, x, y, z, r) => { S.add(new THREE.CylinderGeometry(r, r, .3, 11).rotateX(Math.PI / 2), { color: 0x34363a, at: [x, y, z] }); S.add(new THREE.CylinderGeometry(r * .45, r * .45, .42, 7).rotateX(Math.PI / 2), { color: 0x9a9c9c, at: [x, y, z] }); };
  const fine = {
    t: S => {
      for (const k of [-1, 1]) {
        for (let i = 0; i < 6; i++) wheel(S, -4.6 + i * 1.85, .85, k * 4.36, .78);
        for (let i = 0; i < 17; i++) S.box(-6.6 + i * .82, 2.28, k * 3.4, .5, .16, 1.95, { color: 0x3a3c3e }); for (const e of [-1, 1]) for (let i = 0; i < 3; i++) S.box(e * (5.7 + i * .5), .5 + i * .62, k * 3.4, .4, .4, 1.95, { color: 0x3a3c3e });
        for (let i = 0; i < 4; i++) S.box(-4.6 + i * 2.9, 1.72, k * 4.42, 2.7, .95, .12, { color: i === 1 ? 0xb8a24a : 0xb4b6b2 });
        S.box(-1.4, 3.75, k * 2.12, 2.4, .32, .12, { color: 0xd8b03a }); S.box(6.3, 2.5, k * 1.9, .3, .4, .5, { color: 0xe8f0ff, gloss: 1 }); S.box(-5, 3.4, k * 1.5, 1.8, .7, 1.2, { color: 0x7a7a62 }); S.bar(new V(-6.2, 2.6, k * 1.4), new V(-7.2, 2.9, k * 1.4), .26, { color: 0x4a4038, seg: 7 });
      }
      digits(S, '417', -3.9, 1.85, 4.52, .7, 1); digits(S, '417', 3.9 - 4, 1.85, -4.52, .7, -1); star(S, 3.6, 3.36, 0, .9, false);
      S.drum(-1.6, 5.15, .5, .62, .58, .26, { seg: 10, color: 0x8a8c8a }).drum(-1.6, 5.4, .5, .5, .3, .1, { seg: 10, color: 0x5a5c5c }); S.bar(new V(-1, 5.7, -.6), new V(1.4, 5.8, -.6), .08, { color: DARK, seg: 5 }).box(-1.2, 5.2, -.6, .5, .6, .3, { color: DARK }); S.bar(new V(9.6, 4.83, 0), new V(10.9, 4.92, 0), .52, { color: 0x5a5c5e, seg: 9 }).bar(new V(1, 4.2, 0), new V(3.4, 4.36, 0), .55, { color: 0x7a7c7c, seg: 9 }); S.bar(new V(-3, 5, 1), new V(-3.4, 8.6, 1.1), .03, { color: DARK, seg: 3 });
      for (let i = 0; i < 5; i++) S.box(-4.6, 3.42, -1.1 + i * .55, 2.2, .1, .24, { color: 0x3a3c3e });
    },
    c: S => {
      for (const k of [-1, 1]) { for (const x of [-5, -3.1, 2.6, 5]) wheel(S, x, .95, k * 2.15, .95); S.box(-1.6, .9, k * 2.1, 2.2, .9, .4, { color: 0x7a7a62 }); S.box(4.4, 3.5, k * 1.72, 1.2, .8, .1, { color: 0x1c2028, gloss: 1 }); for (let i = 0; i < 6; i++) S.bar(new V(-5.6 + i * 1.5, 4.6 + i * .45, k * 1.95), new V(-5.6 + i * 1.5, 4.6 + i * .45, k * 1.99), .55, { color: 0x4a4c4e, seg: 8, open: false }); }
      for (let u = 0; u < 4; u++) for (let v = 0; v < 3; v++) { const y = 5.75 + 0 * v - v * .9, z = -1.35 + u * .9; S.bar(new V(2.5, y + 2.5, z), new V(2.95, y + 2.64, z), .36, { color: 0xb8463a, r1: .06, seg: 8, open: false }); }
      S.box(6, 3.6, 0, .1, .9, 2.8, { color: 0x1c2028, gloss: 1 }); S.box(6.55, 1.3, 0, .2, .6, 3.4, { color: 0x5a5c5e }); S.box(-1.8, 6.6, 0, 1.6, .1, 3.8, { color: 0xd8b03a }); star(S, 4.4, 4.98, 0, .6, false); digits(S, '208', -4, 1.4, 1.98, .8, 1); digits(S, '208', 0, 1.4, -1.98, .8, -1);
    },
    h: S => {
      for (const k of [-1, 1]) { for (const e of [0, 1]) { const a = k * (.7 + e * 1.74); S.drum(Math.cos(a) * 8, -.05, Math.sin(a) * 6, .9, .7, .25, { seg: 8, color: 0x55585a }); S.bar(new V(Math.cos(a) * 5, 1.2, Math.sin(a) * 3.8), new V(Math.cos(a) * 5.2, 3.8, Math.sin(a) * 4), .14, { color: 0xc8b07a, seg: 5 }); } S.bar(new V(-2.9, 4.4, k * 5.2), new V(-3.9, 4.4, k * 5.2), .75, { r1: .9, color: 0x3a3c40, seg: 10 }); S.bar(new V(3, 4.1, k * 5.2), new V(5, 4.1, k * 5.2), .16, { color: DARK, seg: 5 }); S.box(0, 4.3, k * 3.9, 1.6, .5, 1.6, { color: 0x7a7c80 }); S.box(1.2, 5.6, k * 2.2, 2.2, .7, .2, { color: 0x141a24, gloss: 1 }); for (let i = 0; i < 4; i++) S.box(-3 + i * .5, 5.9, k * 1.9, .22, .8, .2, { color: 0x3a3c40 }); }
      S.box(3.9, 5.4, 0, .9, .9, 1.7, { color: 0x141a24, gloss: 1 }); S.drum(0, 2, 0, 1.3, 1.1, .8, { seg: 10, color: 0x3a3c40 }); star(S, -.6, 7.45, 0, .9, false); S.box(-4.6, 4.4, 0, .5, .3, 3, { color: 0xd8b03a }); S.bar(new V(-1, 7.4, .5), new V(-1.4, 10, .5), .04, { color: DARK, seg: 3 }); digits(S, '72', -2.4, 4.4, 5.95, .7, 1);
    },
  };
  const CLOSE = 64, SIZE = { t: [8, 6.1, 5], c: [7.6, 7.4, 3.1], h: [6.6, 8.4, 6.4] }, closeUp = Object.keys(fine).map(k => { const m = K.copies(fine[k], Array.from({ length: CLOSE }, () => m4), { moving: true }); m.material = filmMat; m.count = 0; return { k, m, from: lots[k], a: m.instanceMatrix.array }; });
  await K.rest();
  const shellGeo = () => {
    const pr = [[1.42, .004], [1.2, .012], [1.06, .05], [1.02, .2], [.98, .42], [.84, .62], [.58, .84], [.3, .97], [0, 1]], p = [], n = 28, at3 = (i, j) => { const a = i / n * TAU, f = q => Math.sign(q) * Math.abs(q) ** .62, w = j < 2 ? 1 + .09 * Math.sin(a * 3 + 1) + .07 * Math.sin(a * 7) : 1 + (j < 6 ? .035 * Math.max(0, Math.sin(a * 11)) : 0); return [f(Math.cos(a)) * pr[j][0] * w, pr[j][1], f(Math.sin(a)) * pr[j][0] * w]; };
    for (let j = 0; j < pr.length - 1; j++) for (let i = 0; i < n; i++) p.push(...at3(i, j), ...at3(i, j + 1), ...at3(i + 1, j), ...at3(i + 1, j), ...at3(i, j + 1), ...at3(i + 1, j + 1));
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g;
  };
  const coat = new THREE.InstancedMesh(shellGeo(), new THREE.ShaderMaterial({
    uniforms: { uSun: K.light.uSun, uEarth: K.light.uEarth, uNight: K.light.uNight, uSweep: sweep }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 vP, vN, vL; void main() { vL = position; vec4 p = modelMatrix * instanceMatrix * vec4(position, 1.); vP = p.xyz; mat3 m = mat3(instanceMatrix); vN = m * (normal / vec3(dot(m[0], m[0]), dot(m[1], m[1]), dot(m[2], m[2]))); gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: `uniform vec3 uSun, uEarth, uSweep; uniform float uNight; varying vec3 vP, vN, vL;
      void main() {
        vec3 e = normalize(cameraPosition - vP), n = normalize(normalize(vN) + .13 * vec3(sin(vP.y * 3.1 + vP.x * 1.7), sin(vP.x * 2.3 + vP.z), sin(vP.z * 2.9 - vP.y * 2.)));
        float f = pow(max(1. - max(dot(n, e), 0.), 0.), 3.); vec3 r = reflect(-e, n), d = uSweep - vP; float dd = length(d);
        float drip = smoothstep(.35, .05, vL.y) * pow(.5 + .5 * sin(atan(vL.z, vL.x) * 23.), 6.);
        vec3 c = vec3(.34, .46, .62) * f * mix(.75, .6, uNight) + vec3(.05, .06, .075) * drip;
        c += vec3(.7, .88, 1.15) * smoothstep(.93, .985, dot(r, normalize(uEarth))) * mix(.3, .8, uNight);
        c += vec3(1., .88, .7) * smoothstep(.95, .99, dot(r, normalize(uSun))) * (1. - uNight) * .8;
        c += vec3(.8, .95, 1.2) * (1. - smoothstep(20., 110., dd)) * (pow(max(dot(r, d / dd), 0.), 12.) + .1);
        gl_FragColor = vec4(c * (1. - smoothstep(130., 190., distance(cameraPosition, vP))), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }), CLOSE * 3);
  coat.count = 0; coat.frustumCulled = false; coat.userData.noShadow = true; coat.renderOrder = 2; K.group.add(coat);

  // Fills the close-up sets with the machines nearest to the camera. The radius shrinks until they fit.

  const seen = new V(1e9, 0, 0);
  const closest = c => {
    if (seen.distanceToSquared(c) < 25) return;
    seen.copy(c);
    let n = 0;
    for (const { k, m, from, a } of closeUp) {
      let i = 0;
      for (let R = 190; ; R *= .85) { i = 0; for (const M of from) { const e = M.elements; if ((e[12] - c.x) ** 2 + (e[13] - c.y) ** 2 + (e[14] - c.z) ** 2 < R * R) { if (i === CLOSE) { i = -1; break; } a.set(e, i++ * 16); } } if (i >= 0) break; }
      m.count = i; m.instanceMatrix.needsUpdate = true;
      const [sx, sy, sz] = SIZE[k], b = coat.instanceMatrix.array;
      for (let j = 0; j < i; j++, n++) for (let q = 0; q < 16; q++) b[n * 16 + q] = a[j * 16 + q] * (q < 4 ? sx : q < 8 ? sy : q < 12 ? sz : 1);
    }
    coat.count = n; coat.instanceMatrix.needsUpdate = true;
  };

  // Three assault landers on cradles in the middle of the field. Crews drill boarding on them.

  const hull = S => {
    const sec = (x, w, h, y) => Array.from({ length: 8 }, (_, i) => { const a = (i + .5) / 8 * TAU; return new V(x, y + Math.sin(a) * h, Math.cos(a) * w); }), S8 = [[-46, 7, 6, 13], [-40, 12, 8, 13], [-6, 14, 9, 13.5], [22, 11, 8, 13], [40, 6, 4.6, 11.4], [50, 1.4, 1.2, 10]];
    for (let i = 0; i < 5; i++) loft(S, sec(...S8[i]), sec(...S8[i + 1]), { color: i % 2 ? 0xc2c6c8 : 0xaeb3b6 });
    loft(S, sec(...S8[1]), sec(...S8[0]), { color: 0x777b7e });
    for (const k of [-1, 1]) { loft(S, [new V(-38, 13, k * 11), new V(8, 13, k * 12), new V(-14, 9, k * 30), new V(-36, 9, k * 30)], [new V(-38, 15, k * 11), new V(6, 15, k * 12), new V(-16, 10.4, k * 30), new V(-36, 10.4, k * 30)], { color: 0x9da2a5, under: true }); S.bar(new V(-52, 10, k * 5), new V(-42, 11.5, k * 5), 3.8, { r1: 2.4, seg: 10, color: 0x6a6e72 }); for (const x of [-28, 16]) S.beam(new V(x, -1, k * 11), new V(x, 9, k * 7), 2, 2, { color: 0x6a6d70 }); }
    loft(S, quadR(-34, -14, 3.4, 3, 20), quadR(-32, -24, .8, .6, 34), { color: 0xb6babd });
  };
  const wrecks = [[-140, -95, .25], [10, -92, -.1], [150, -112, .15]].map(([u, v, a]) => { const [x, z] = bg(u, v); pool(x, z, 80, .35); return new THREE.Matrix4().compose(W(x, 0, z), new THREE.Quaternion().setFromAxisAngle(UP, -BG.turn + a), one); });
  film(K.copies(hull, wrecks), false);

  // Their fine parts: canopy, panel ribs, portholes, engine rings, markings, and a boarding tower with recruits on it.

  const crewed = S => {
    for (const x of [-34, -26, -18, -10, -2, 6, 14, 22, 30]) { const w = x < -6 ? 13.4 : lerp(14, 8, clamp((x + 6) / 46)), h = x < -6 ? 8.8 : lerp(9, 6.2, clamp((x + 6) / 46)), y = 13.3; for (let i = 0; i < 12; i++) { const q = k => { const a = k / 12 * TAU; return new V(x, y + Math.sin(a) * h * .99, Math.cos(a) * w * .99); }; S.beam(q(i), q(i + 1), .5, .5, { color: 0x6a6e72, gloss: .4 }); } }
    for (const k of [-1, 1]) {
      for (let i = 0; i < 9; i++) S.box(-30 + i * 6.4, 15.6, k * (13.2 - Math.max(0, i - 5) * 1.1), 1.7, 1.3, 1.2, { color: i % 4 === 1 ? 0xffd9a0 : 0x10151c, glow: i % 4 === 1 ? 1.4 : 0, gloss: 1 });
      for (const [r, x] of [[3.9, -52], [3.4, -48]]) S.add(new THREE.TorusGeometry(r, .35, 6, 16).rotateY(TAU / 4), { color: 0x3a3c40, at: [x, 10 + (x + 52) * .15, k * 5] }); S.add(new THREE.CircleGeometry(3.3, 16).rotateY(-TAU / 4), { color: 0x141416, at: [-51.6, 10, k * 5] });
      for (let i = 0; i < 4; i++) S.box(-31 + i * 6, 12.9 - i * .1, k * (17 + i * 1.5), 4.6, .3, 5, { color: i % 2 ? 0x7a7f83 : 0x8a8f93, kind: 2 }); S.beam(new V(-37.5, 10, k * 28), new V(-15, 10, k * 29.6), .5, 1.6, { color: 0xd8b03a }); S.beam(new V(38, 13.6, k * 3.4), new V(44, 12.2, k * 2.6), 1.8, 1.4, { color: 0x10151c, gloss: 1 }); S.bar(new V(30, 9.4, k * 5.4), new V(41, 9.2, k * 4.4), .45, { color: 0x3a3c40, seg: 7 });
      S.box(-27, 24, k * 3, 7, 5, .3, { color: 0xb8463a }); S.box(-27, 26, k * 3.1, 5, .8, .3, { color: 0xf0f0ea });
    }
    for (const x of [16, 22]) for (const z of [15, 21]) S.bar(new V(x, -.4, z), new V(x, 12, z), .2, { color: HUE.hazard }); for (const h of [4, 8, 11.6]) S.box(19, h, 18, 7, .3, 7, { color: 0x6a6c70, kind: 2 }); S.box(19, 11.6, 13, 4, .3, 5, { color: 0x6a6c70 }); S.box(19, 11.9, 11.6, 3.4, 4.4, .8, { color: 0xffd9a0, glow: 1.2 }); for (let i = 0; i < 12; i++) S.box(19 + (i % 4) * 1.2, i, 22 + (i % 4), 2.4, .2, .8, { color: 0x55585c });
    for (let i = 0; i < 11; i++) person(K, S, 13 + (i % 4) * 3.4, i < 7 ? 0 : i < 9 ? 11.9 : 8.3, i < 7 ? 25 + (i / 4 | 0) * 2.4 : 16 + i % 3 * 1.6, Math.PI, 0xb9bdc2, { head: 0xe8b25a });
  };
  each(crewed, wrecks);

  // Lamp posts at the crossings of the aisles, the red posts of the fence, and a hut for the guards.

  for (let i = 0; i <= 4; i++) for (let j = 0; j <= 6; j++) {
    if ((j < 1 || j > 5) && (i < 1 || i > 3)) continue;
    const [x, z] = bg(-BG.half + i * BW + (SHIFT[Math.min(j, 5)] + SHIFT[Math.max(j - 1, 0)]) / 2, -BG.half + j * BD), a = W(x, 0, z), b = a.clone().add(new V(0, 13, 0));
    K.bar(a, b, .22, { px: 1, color: HUE.iron }).box(b.x, b.y, b.z, 2.6, .5, 1.2, { color: COLD, glow: 2 });
    pool(x, z, 62, .2);
  }
  const EDGE = [[-230, -600], [330, -604], [380, -410], [600, -380], [604, 180], [560, 420], [340, 420], [270, 596], [-310, 590], [-350, 400], [-590, 390], [-636, 0], [-600, -400], [-260, -410]];
  EDGE.forEach((p, i) => {
    const q = EDGE[(i + 1) % EDGE.length], n = Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 62);
    for (let k = 0; k < n; k++) { const [x, z] = bg(lerp(p[0], q[0], k / n), lerp(p[1], q[1], k / n)), a = W(x, -1, z); K.bar(a, a.clone().add(new V(0, 6, 0)), .3, { color: 0x4a4c50, px: 1 }); red(a.add(new V(0, 6.6, 0)), { mode: 'steady', size: .7, gone: k || i % 3 ? 3500 : 0 }); }
  });
  {
    const [x, z] = bg(BG.half + 40, 30), y = G(x, z);
    K.box(X + x, y - .5, Z + z, 9, 5, 14, { color: 0x66686a, kind: 3 }).box(X + x + 4.7, y + 2.6, Z + z, .3, 1.2, 11, { color: COLD, glow: 1.8 });
    K.letters('NOTHING HERE IS SCRAP', { at: new V(X + x - 4.6, y + 7, Z + z), yaw: K.face(-1, 0), size: 2, color: 0xe9eef4, mode: 'lit', glow: 1.2, back: 0x2b2d31 });
    pool(x, z, 44, .6);
  }

  // ---------- drones and hoppers on patrol ----------

  const DR = 9, drones = K.copies(S => { S.add(oct(1.6, 0).scale(1.4, .5, 1), { color: 0x4a4d52, gloss: .5 }); S.box(1.6, -.7, 0, .8, .7, .8, { color: COLD, glow: 6 }).box(-1.8, .2, 0, .6, .6, .6, { color: HUE.red, glow: 5 }); }, Array.from({ length: DR }, () => m4), { moving: true });
  const HOP = 3, hoppers = K.copies(S => { hopper(S); S.drum(0, 1.6, 0, 1.4, 2, 1, { seg: 8, color: 0xa8d0ff, glow: 2.4 }).box(0, 7.4, 0, .9, .8, .9, { color: HUE.red, glow: 5 }).box(4.6, 5, 0, .8, .8, 2.4, { color: COLD, glow: 2 }); }, Array.from({ length: HOP }, () => m4), { moving: true });

  // ---------- searchlights ----------

  // Six beams from the gate turrets and the knuckles, each with its bright spot on the ground, in one draw. from and to
  // are the lamp and the spot.

  const BEAMS = 6, beamFrom = new THREE.InstancedBufferAttribute(new Float32Array(BEAMS * 3), 3), beamTo = new THREE.InstancedBufferAttribute(new Float32Array(BEAMS * 3), 3), lampAt = [turrets[GATE], turrets[GATE + 1]].map(([x, y, z]) => [X + x, y + 11, Z + z]).concat(tops);
  {
    const p = [], n = 20; for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU; for (const [q, v] of [[a, 0], [b, 0], [b, 1], [a, 0], [b, 1], [a, 1]]) p.push(q, v, 0); for (const [q, v] of [[a, 0], [a, 1], [b, 1]]) p.push(q, v, 1); }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aFrom', beamFrom); g.setAttribute('aTo', beamTo); g.instanceCount = BEAMS;
    lampAt.forEach((q, i) => beamFrom.setXYZ(i, ...q));
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: `attribute vec3 aFrom, aTo; varying vec3 vN, vP; varying vec2 vK;
        void main() {
          vec3 d = aTo - aFrom; float L = length(d), R = L * .05; d /= L; vec3 x = normalize(cross(d, vec3(0., 1., 0.))), y = cross(x, d), o = x * cos(position.x) + y * sin(position.x), p;
          if (position.z < .5) { p = aFrom + d * L * position.y + o * mix(1.1, R, position.y); vN = o; }
          else { vec3 h = normalize(vec3(d.x, 0., d.z)); p = aTo + vec3(0., 1.6, 0.) + (x * cos(position.x) + h * sin(position.x) * min(1. / max(-d.y, .1), 3.2)) * R * 1.25 * position.y; vN = vec3(0., 1., 0.); }
          vK = position.yz; vP = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
        }`,
      fragmentShader: `varying vec3 vN, vP; varying vec2 vK;
        void main() {
          float e = abs(dot(normalize(vN), normalize(cameraPosition - vP)));
          gl_FragColor = vec4(vec3(.72, .87, 1.1) * (vK.y < .5 ? .22 * pow(e, 1.6) * (1. - .8 * vK.x) : .55 * pow(max(1. - vK.x, 0.), 1.3)), 1.);
        }` }));
    m.frustumCulled = false; m.userData.noShadow = true; K.group.add(m);
  }
  const search = t => {
    for (let i = 0; i < BEAMS; i++) { const g = i < 2, a = g ? 0 : [-1.05, -.35, .3, .85][i - 2] + .42 * Math.sin(t * .21 + i * 1.9), r = g ? 0 : 330 + 70 * Math.sin(t * .16 + i * 2.7), x = g ? X + 240 + (i ? 1 : -1) * 60 * Math.sin(t * .27 + i) : X + 90 + Math.cos(a) * r, z = g ? Z + 500 + 55 * Math.sin(t * .19 + i * 2) : Z + Math.sin(a) * r; beamTo.setXYZ(i, x, at(x, z), z); }
    beamTo.needsUpdate = true;
  };

  Q.flush(K);

  K.place({
    name: 'Armstrong Base', kicker: 'SXC garrison', district: site.district, at: W(70, 34, 20), view: { dist: 620, az: 78, pol: 75 }, pri: 1,
    text: [
      "Armstrong Base is the Space Expeditionary Corps' garrison on the Moon, with five thousand soldiers. Its keep is cast from melted Moon rock in the shape of a clenched fist. Four gun towers form the knuckles, a command tower with a turning radar stands on the palm, and the main gate opens under the thumb. No tube-lev line comes here. Visitors arrive on a sunken groundroad, and the turrets turn to follow them down.",
      'The treaty forbids the garrison to police Heinlein, so the soldiers train. Companies march on the parade ground, and walkers eleven meters tall patrol between the keep and the outer wall. South of the wall is a low-gravity course with jumps of thirty meters.',
      'The torn dome by the road, full of red alarm light, is a training ground called Asphyxiation Alley. A squad goes in with one tank of air each while other soldiers shoot at them. Few get through without being ruled dead. Those who do have their names cut into a lit slab by the gate, and A. Okonkwo is at the top.',
    ],
  });
  {
    const [x, z] = bg(-150, 60);
    K.place({
      name: 'The Battleground', kicker: 'War surplus, sealed', district: site.district, pri: 2, at: W(x, 10, z), view: { dist: 620, az: -68, pol: 74 },
      text: [
        "After the War, the army parked its machines here for storage. Tanks, rocket carriers, combat hoppers and stacks of shells stand in rows more than a kilometer long. All of them are coated in clear sealant, which glints when a drone's lamp passes. The paint underneath is still good, and you can read the serial numbers. A lit sign by the guard hut says NOTHING HERE IS SCRAP.",
        'Armstrong Base looks after the field. A drone flies the aisles to look for cuts in the coating, and a crew with work lights sprays a fresh layer where it finds one. Recruits practice boarding on three assault landers that sit on cradles in the middle. Everything else stands with its nose toward the sunrise and its fuel tanks empty.',
      ],
    });
  }

  // ---------- motion ----------

  const onRoad = (rows, k) => { const f = clamp(k) * (rows.length - 1.001), i = Math.floor(f), a = rows[i], b = rows[i + 1]; v4.lerpVectors(a, b, f - i); return Math.atan2(b.z - a.z, b.x - a.x); };
  return {
    // t seconds, dt since the last frame, cam the camera, d its distance from the center.

    update(t, dt, cam, d) {
      aim(t);
      const field = Math.hypot(cam.position.x - X - BG.x, cam.position.z - Z - BG.z) < 1000; if (field) closest(cam.position);
      coat.visible = field; for (const c of closeUp) c.m.visible = field;
      search(t);
      radar.rotation.y = t * .5; if (d < 5000) muster(t);
      const u = (t % 60) / 60;
      lid.rotation.z = 1.75 * (ease(clamp((u - .1) / .12)) - ease(clamp((u - .7) / .12)));
      for (let i = 0; i < DR; i++) {
        if (i < 6) { const a = t * .045 + i / 6 * TAU, r = 455 + 24 * Math.sin(a * 5 + i), x = X + Math.cos(a) * r, z = Z + Math.sin(a) * r * .94; m4.compose(v4.set(x, at(x, z) + 26 + 4 * Math.sin(t * .6 + i), z), q4.setFromAxisAngle(UP, -a - Math.PI / 2), one); } else {
          const span = BG.half * 2, w = t * 13 + i * 1900, row = Math.floor(w / span), back = row % 2, [x, z] = bg((w % span - BG.half) * (back ? -1 : 1), -BG.half + ((row * 5 + i * 2) % 7) * BD), y = G(x, z) + 24;
          m4.compose(v4.set(X + x, y, Z + z), q4.setFromAxisAngle(UP, -BG.turn + (back ? Math.PI : 0)), one);
          if (i === 6) sweep.value.copy(v4);
        }
        drones.setMatrixAt(i, m4);
      }
      drones.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < 7; i++) {
        const w = i < 4, k = ((t / (w ? 190 : 150) + (w ? i * .03 + (i > 1 ? .45 : 0) : .3 + i * .035)) % 2 + 2) % 2, back = k > 1, a = onRoad(w ? out : west, back ? 2 - k : k), s = back ? -2.4 : 2.4;
        v4.x -= Math.sin(a) * s; v4.z += Math.cos(a) * s;
        convoy.setMatrixAt(i, m4.compose(v4, q4.setFromAxisAngle(UP, -a + (back ? Math.PI : 0)), one));
      }
      convoy.instanceMatrix.needsUpdate = true;

      // A patrol jumps from pad to pad over the fort in one long arc.

      for (let i = 0; i < HOP; i++) {
        const w = (t / 70 + i / HOP) % 1, k = clamp(w * 2.6), a = pads[0], bx = i === 1 ? X - 240 : pads[1].x, bz = i === 1 ? Z + 330 : pads[1].z, by = i === 1 ? at(bx, bz) : pads[1].y, up = i === 1 ? 170 : 90, off = i === 2 ? 14 : i ? 0 : -12;
        const f = (Math.floor(t / 70 + i / HOP) % 2) ? 1 - k : k;
        hoppers.setMatrixAt(i, m4.compose(v4.set(lerp(a.x, bx, f) + off, lerp(a.y, by, f) + up * 4 * k * (1 - k), lerp(a.z, bz, f)), q4.setFromAxisAngle(UP, i), one));
      }
      hoppers.instanceMatrix.needsUpdate = true;
      if (d > 3000) return;
      for (let i = 0; i < TROOP; i++) {
        const p = hops[i % 3], w = ((t / 3.4 + i * 2.77) % 11 + 11) % 11, j = Math.floor(w), k = w - j;
        if (j >= 9) { m4.compose(p[0], q4.identity(), zero); } else { v4.lerpVectors(p[j], p[j + 1], k); v4.y += 9 * 4 * k * (1 - k); m4.compose(v4, q4.setFromAxisAngle(UP, Math.PI), one); }
        squad.setMatrixAt(i, m4);
      }

      // The drill squad marches three abreast round the yard in front of the knuckles.

      for (let i = 0; i < DRILL; i++) {
        const lane = i % 3, s = (t * 1.5 + 400 - Math.floor(i / 3) * 2.5) % 400, r = 11 + (lane - 1) * 1.7, half = 200 - Math.PI * 11, east = s < 200, u = east ? s : s - 200;
        let x, z, a;
        if (u < half) { x = r; z = u - half / 2; a = 0; } else { a = (u - half) / 11; x = r * Math.cos(a); z = half / 2 + r * Math.sin(a); }
        if (!east) { x = -x; z = -z; a += Math.PI; }
        const px = X + 176 + x, pz = Z - 8 + z;
        squad.setMatrixAt(TROOP + i, m4.compose(v4.set(px, at(px, pz) + .1 + .09 * Math.abs(Math.sin(t * 4.2 + (i % 2))), pz), q4.setFromAxisAngle(UP, -a - Math.PI / 2), one));
      }
      squad.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < BOLT; i++) {
        const w = t * .9 + i * .413, shot = Math.floor(w), k = (w - shot) * 2.2, s = ((shot * 7 + i * 5) % 12 - 5.5) * 11;
        if (k > 1) m4.compose(v4.set(X, -500, Z), q4.identity(), zero); else m4.compose(rp(6 + k * 235, s, 2.6), q4.setFromAxisAngle(UP, Math.atan2(-rd.z, rd.x)), one);
        bolts.setMatrixAt(i, m4);
      }
      bolts.instanceMatrix.needsUpdate = true;
    },
  };
}
