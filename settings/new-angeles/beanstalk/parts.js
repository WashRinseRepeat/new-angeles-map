// The module kit that Midway (station.js) and the Castle (castle/) build with. Every shape is invented.
//
//   mod(name, { district, open, accent, palette, shared, rand })   a module: a group, geometry bins by material key,
//     m.tips ([x, y, z, size] beacons) and m.cars (lift cars). See mod() for the options.
//   box, ball, cyl, arc, trim, radial, outline, rod, disc, fin, beads, dome, funnel   shapes into a module's bins
//   room, floors, sphereFloors, boxFloors   lit rooms, shown only where a module is cut open
//   geo, quads, tri, polar, slot, at   geometry helpers and placement
//   canvasTex, windows(palette), plates, ribbons(palette), markers, hazard, seams, streaks   textures; PALETTES
//   stencil(text, { color, bg, font })   sign text on a transparent canvas texture
//   finish(modules, { patch, tex, tipMat }) -> { update(t) }   materials, one mesh per key, section twins, tips, cars
//   std, glow, GLOWS, SECTION, ROCKCUT   material helpers, the glow keys and the section colors
//   WIDE, spans(g)   the glow keys held at least a pixel wide, and the part offsets their shader needs
//   rand, seed(n), stream(n)   the kit's stream (station.js seeds it) and new seeded streams
//   pause(wait)   awaits wait() and puts the kit's stream back where it was
//
// Material keys are listed above finish(). Randomness: a module draws from m.rand. Midway's modules share the
// kit's stream. A module with a district gets its own stream, seeded from its district and name, unless opts.rand
// passes one in (such as a district's ctx.rng).

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const TAU = Math.PI * 2, D = Math.PI / 180;

// ---------- random ----------

const next = s => { let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
let s0 = 1;
export const rand = () => next(s0 = s0 + 0x6d2b79f5 | 0);
export const seed = n => { s0 = n; };

// A build that yields to the browser keeps its place in the kit's stream, so another build that draws from it
// meanwhile never changes the first build's numbers.

export async function pause(wait) {
  const s = s0;
  await wait();
  s0 = s;
}

export function stream(n) {
  let s = n | 0;
  return () => next(s = s + 0x6d2b79f5 | 0);
}
const hash = str => { let h = 0x811c9dc5; for (const c of str) h = Math.imul(h ^ c.codePointAt(0), 16777619); return h >>> 0; };

// ---------- textures ----------

export function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...repeat);
  t.anisotropy = 8;
  return t;
}

// Window palettes: lit window colors, the floor line every 16 m, and the ribbon windows' runs. midway is Midway's
// own. The Castle's floodlit districts use cool, its homes warm, the shuttle port amber and the Lunar Club gold.

export const PALETTES = {
  midway: { win: ['#ffd9a0', '#ffe9c8', '#7ff3ff', '#ffd0f0', '#fff3d8'], line: '#7ff3ff', ribbon: ['#ffd9a0', '#ffe2b8', '#fff0d8', '#9ff0ff', '#ffc890'] },
  cool: { win: ['#eef6ff', '#d4e8ff', '#fff8ec', '#b4dcff', '#ffffff'], line: '#a8d4ff', ribbon: ['#eef6ff', '#d4e8ff', '#fff4e0', '#b4dcff', '#ffffff'] },
  warm: { win: ['#ffd9a0', '#ffe2b8', '#fff0d8', '#ffc890', '#ffe9c8'], line: '#ffb878', ribbon: ['#ffd9a0', '#ffe2b8', '#fff0d8', '#ffc890', '#ffb070'] },
  amber: { win: ['#ffb347', '#ffc870', '#ffa030', '#ffd9a0', '#ff9a40'], line: '#ff9a40', ribbon: ['#ffb347', '#ffc870', '#ffa030', '#ffd9a0', '#ff9a40'] },
  gold: { win: ['#ffc845', '#ffd76a', '#ffb92e', '#ffe08a', '#f0b040'], line: '#ffc845', ribbon: ['#ffc845', '#ffd76a', '#ffb92e', '#ffe08a', '#f0b040'] },
};
const pal = p => PALETTES[p] ?? p;

// Windows on a 4 m grid. UVs run in meters, so one tile covers 64 by 32 m.

export const windows = (palette = 'midway', r = rand) => canvasTex(256, 128, g => {
  const { win: cols, line } = pal(palette);
  g.fillStyle = '#000'; g.fillRect(0, 0, 256, 128);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 16; x++) if (r() < .3) {
    g.globalAlpha = .35 + r() * .65;
    g.fillStyle = cols[r() * cols.length | 0];
    g.fillRect(x * 16 + 3, y * 16 + 5, 10, 6);
  }
  g.globalAlpha = .45; g.fillStyle = line;
  for (let y = 0; y < 8; y += 4) g.fillRect(0, y * 16 + 14, 256, 1);
}, [1 / 64, 1 / 32]);

// Hull plates in rows 4 m high, each plate 3 to 9 m long in its own shade, with dark seams, hatches and grime.
// One tile covers 32 m.

export const plates = (r = rand) => canvasTex(256, 256, g => {
  g.fillStyle = '#9aa2ab'; g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    for (let x = -(r() * 40 | 0); x < 256;) {
      const w = 24 + r() * 48 | 0, v = 128 + r() * 80 | 0;
      g.fillStyle = `rgb(${v},${v + 5},${v + 12})`; g.fillRect(x, y, w, 32);
      g.fillStyle = 'rgba(20,26,34,.85)'; g.fillRect(x, y, 2, 32);
      if (r() < .18) { g.strokeStyle = 'rgba(30,38,48,.7)'; g.strokeRect(x + 6, y + 7, 10 + r() * 12 | 0, 12); }
      x += w;
    }
    g.fillStyle = 'rgba(20,26,34,.9)'; g.fillRect(0, y, 256, 2);
    g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(0, y + 2, 256, 1);
  }
  for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(30,24,20,${.05 + r() * .1})`; g.fillRect(r() * 256, r() * 256, 2 + r() * 6, 20 + r() * 60); }
}, [1 / 32, 1 / 32]);

// Ribbon windows: a strip 2.5 m high every 8 m, mullions every 1.5 m, lit in runs with dark gaps. One tile covers
// 64 by 16 m.

export const ribbons = (palette = 'midway', r = rand) => canvasTex(256, 64, g => {
  const cols = pal(palette).ribbon;
  g.fillStyle = '#000'; g.fillRect(0, 0, 256, 64);
  for (const y of [11, 43]) for (let x = 0; x < 256;) {
    const w = 16 + r() * 48 | 0;
    if (r() < .82) { g.globalAlpha = .55 + r() * .45; g.fillStyle = cols[r() * cols.length | 0]; g.fillRect(x, y, w, 10); }
    x += w;
  }
  g.globalAlpha = 1; g.fillStyle = '#000';
  for (let x = 0; x < 256; x += 6) g.fillRect(x, 0, 1, 64);
}, [1 / 64, 1 / 16]);

// Marker lights for dark hull: a few small lamps and hatch strips on a black tile 64 m across.

export const markers = (r = rand) => canvasTex(256, 256, g => {
  g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 9; i++) { g.fillStyle = ['#fff3d8', '#ffb070', '#ff5040', '#9ff0ff'][r() * 4 | 0]; g.fillRect(r() * 252 | 0, r() * 252 | 0, 2, 2); }
  for (let i = 0; i < 2; i++) { g.fillStyle = '#ffc890'; g.fillRect(r() * 220 | 0, r() * 250 | 0, 12 + r() * 12 | 0, 2); }
}, [1 / 64, 1 / 64]);

// Yellow and black stripes at 45°, each 1 m wide along a face. One tile covers 8 m.

export const hazard = () => canvasTex(64, 64, g => {
  g.fillStyle = '#16171a'; g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#f0c02c';
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) if ((x + y) % 16 < 8) g.fillRect(x, y, 1, 1);
}, [1 / 8, 1 / 8]);

// Hull panels: a 6 m grid of pale plates, never staggered, inside ring frames and stringers every 24 m. Many cells
// merge into 12 m plates. A plate is a quilted shield with a raised border and bolts, or a hatch, a vent grille,
// a dark radiator or a sensor cluster. One tile covers 48 m.

export const seams = (r = rand) => canvasTex(512, 512, g => {
  const C = 64, FRAME = 4 * C, dark = a => `rgba(34,38,46,${a})`;
  g.fillStyle = '#d6d9dd'; g.fillRect(0, 0, 512, 512);
  const bolts = (x, y, w, h) => {
    g.fillStyle = dark(.55);
    for (let t = 6; t < w - 4; t += 14) { g.fillRect(x + t, y + 3, 2, 2); g.fillRect(x + t, y + h - 5, 2, 2); }
    for (let t = 6; t < h - 4; t += 14) { g.fillRect(x + 3, y + t, 2, 2); g.fillRect(x + w - 5, y + t, 2, 2); }
  };
  const plate = (x, y, w, h, tone) => {
    const v = tone + (r() * 14 - 7) | 0, kind = r();
    g.fillStyle = `rgb(${v},${v + 3},${v + 7})`; g.fillRect(x, y, w, h);
    g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(x + 8, y + 8, w - 16, 1); g.fillRect(x + 8, y + 8, 1, h - 16);
    g.fillStyle = dark(.18); g.fillRect(x + 8, y + h - 9, w - 16, 1); g.fillRect(x + w - 9, y + 8, 1, h - 16);
    if (kind < .07) {
      const hw = 18 + r() * 14 | 0, hh = 22 + r() * 12 | 0, hx = x + (w - hw) / 2 | 0, hy = y + (h - hh) / 2 | 0;
      g.fillStyle = dark(.07); g.fillRect(hx, hy, hw, hh);
      g.strokeStyle = dark(.4); g.lineWidth = 2; g.strokeRect(hx + 1, hy + 1, hw - 2, hh - 2);
      g.fillStyle = '#d9a83c'; g.fillRect(hx + hw - 6, hy + 4, 3, 6);
    } else if (kind < .13) {
      g.fillStyle = dark(.3);
      for (let t = y + 16; t < y + h - 16; t += 6) g.fillRect(x + 16, t, w - 32, 2);
    } else if (kind < .17) {
      g.fillStyle = '#aab1ba'; g.fillRect(x + 6, y + 6, w - 12, h - 12);
      g.fillStyle = 'rgba(30,34,40,.22)'; for (let t = x + 8; t < x + w - 8; t += 3) g.fillRect(t, y + 6, 1, h - 12);
    } else if (kind < .23) {
      for (let k = 0; k < 3; k++) {
        const sx = x + 12 + r() * (w - 30) | 0, sy = y + 12 + r() * (h - 30) | 0, sz = 4 + r() * 5 | 0;
        g.fillStyle = dark(.3); g.fillRect(sx, sy, sz, sz);
      }
    }
    bolts(x, y, w, h);
    g.fillStyle = dark(.8); g.fillRect(x, y, w, 2); g.fillRect(x, y, 2, h);
  };

  // Each 24 m bay takes its own tone, so the frames read as structure. Cells merge into 12 m plates within it.

  for (let by = 0; by < 512; by += FRAME) for (let bx = 0; bx < 512; bx += FRAME) {
    const tone = 206 + r() * 22 | 0, used = new Set();
    for (let cy = 0; cy < 4; cy++) for (let cx = 0; cx < 4; cx++) {
      if (used.has(cy * 4 + cx)) continue;
      const q = r(), free = cx < 3 && !used.has(cy * 4 + cx + 1), big = free && cy < 3 && q < .22;
      const w = big || (free && q < .5) ? 2 : 1, h = big || (cy < 3 && q > .84) ? 2 : 1;
      for (let a = 0; a < h; a++) for (let b = 0; b < w; b++) used.add((cy + a) * 4 + cx + b);
      plate(bx + cx * C, by + cy * C, w * C, h * C, tone);
    }
  }

  // Ring frames and stringers: a dark rib with a lit edge.

  for (let t = 0; t < 512; t += FRAME) {
    g.fillStyle = dark(.92); g.fillRect(0, t, 512, 5); g.fillRect(t, 0, 5, 512);
    g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(0, t + 5, 512, 1); g.fillRect(t + 5, 0, 1, 512);
  }
  for (let i = 0; i < 10; i++) { g.fillStyle = `rgba(60,50,40,${.03 + r() * .05})`; g.fillRect(r() * 512, r() * 512, 4 + r() * 10, 40 + r() * 120); }
}, [1 / 48, 1 / 48]);

// Weathered metal: dark seams every 8 m, with runs of rust streaking down from them. One tile covers 32 m.

export const streaks = (r = rand) => canvasTex(128, 128, g => {
  g.fillStyle = '#8a8580'; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 90; i++) {
    const x = r() * 128 | 0, y = (r() * 4 | 0) * 32 + 2, h = 6 + r() * 40, v = r();
    g.fillStyle = v < .55 ? `rgba(120,52,22,${.25 + r() * .5})` : v < .85 ? `rgba(70,34,18,${.2 + r() * .4})` : `rgba(200,120,70,${.2 + r() * .3})`;
    g.fillRect(x, y, 1 + r() * 3 | 0, h);
  }
  for (let y = 0; y < 128; y += 32) { g.fillStyle = 'rgba(30,20,16,.85)'; g.fillRect(0, y, 128, 2); }
}, [1 / 32, 1 / 32]);

// Text for signs on a transparent canvas, one line per \n. Use it as the map of a plane opts.height tall and
// height × texture.userData.aspect wide.

export function stencil(text, { color = '#f2efe6', bg = null, font = '700 96px "DIN Condensed", "Arial Narrow", Arial, sans-serif', pad = .25 } = {}) {
  const lines = String(text).split('\n'), c = document.createElement('canvas'), g = c.getContext('2d');
  const px = parseFloat(/(\d+(?:\.\d+)?)px/.exec(font)?.[1] ?? 96), lh = px * 1.1, m = px * pad;
  g.font = font;
  c.width = Math.ceil(Math.max(...lines.map(l => g.measureText(l).width)) + m * 2);
  c.height = Math.ceil(lines.length * lh + m * 2);
  if (bg) { g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); }
  g.font = font; g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
  lines.forEach((l, i) => g.fillText(l, c.width / 2, m + lh * (i + .5)));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.userData.aspect = c.width / c.height;
  return t;
}

// ---------- geometry ----------

export function geo(P, N, UV) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
  return g;
}

// Quads from four [point, normal, uv] corners in order round the face. The winding follows the normal.

export function quads() {
  const P = [], N = [], UV = [];
  const push = c => { for (const [p, n, uv] of c) { P.push(...p); N.push(...n); UV.push(...uv); } };
  return {
    quad(c) {
      const [a, b, cc, d] = c.map(k => new THREE.Vector3(...k[0]));
      const f = cc.clone().sub(a).cross(d.clone().sub(b));
      const q = f.dot(new THREE.Vector3(...c[0][1])) >= 0 ? c : [c[0], c[3], c[2], c[1]];
      push([q[0], q[1], q[2]]); push([q[0], q[2], q[3]]);
    },
    geo: () => geo(P, N, UV),
  };
}

// A module: one landmark or one piece of frame, with geometry bins by material key. opts:
//   district  the Castle district it belongs to. Its modules default to the cool palette and a pale accent.
//   open      it can be cut open, so it keeps its section twins and rooms. Default: true unless shared.
//   accent    the color of its neon and dim keys. palette: its windows (PALETTES).
//   shared    a key. Modules with the same key and district merge their bins into one mesh per material key, named
//             '<district>/<key>:<material key>'. They cannot open.
//   rand      its random stream (see the top of this file).

export function mod(name, { district = null, open, accent, palette, shared = null, rand: r } = {}) {
  const m = {
    name, district, group: new THREE.Group(), bins: {}, interior: false, parts: [], shared, open: open ?? !shared,
    accent: accent ?? (district ? 0xdfeeff : 0x7ff3ff), palette: palette ?? (district ? 'cool' : 'midway'),
    rand: r ?? (district ? stream(hash(`${district}/${name}`)) : rand),
  };
  if (shared && open) console.warn(`parts: shared module ${name} cannot open`);
  if (district) m.group.name = name;
  m.put = (key, g) => {
    g = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
    (m.bins[key] ??= []).push(g);
  };
  return m;
}

// A closed ring sector between radii r0 and r1, heights y0 and y1 and angles a0 to a1, with x = r cos a and
// z = r sin a. Closed, so a clip plane shows its section.

export function arc(m, r0, r1, y0, y1, a0 = 0, a1 = TAU, wall = 'hull', cap = 'plain', under = cap) {
  const full = a1 - a0 >= TAU - 1e-6, seg = Math.max(6, Math.ceil((a1 - a0) * r1 / 12));
  const W = quads(), C = quads(), U = under === cap ? C : quads(), pt = (r, a, y) => [r * Math.cos(a), y, r * Math.sin(a)];
  for (let i = 0; i < seg; i++) {
    const a = a0 + (a1 - a0) * i / seg, b = a0 + (a1 - a0) * (i + 1) / seg;
    const na = [Math.cos(a), 0, Math.sin(a)], nb = [Math.cos(b), 0, Math.sin(b)], neg = v => v.map(x => -x);
    W.quad([[pt(r1, a, y0), na, [a * r1, y0]], [pt(r1, b, y0), nb, [b * r1, y0]], [pt(r1, b, y1), nb, [b * r1, y1]], [pt(r1, a, y1), na, [a * r1, y1]]]);
    if (r0 > 0) W.quad([[pt(r0, a, y0), neg(na), [a * r0, y0]], [pt(r0, b, y0), neg(nb), [b * r0, y0]], [pt(r0, b, y1), neg(nb), [b * r0, y1]], [pt(r0, a, y1), neg(na), [a * r0, y1]]]);
    for (const [y, n, Q] of [[y1, [0, 1, 0], C], [y0, [0, -1, 0], U]]) {
      Q.quad([pt(r0, a, y), pt(r1, a, y), pt(r1, b, y), pt(r0, b, y)].map(p => [p, n, [p[0], p[2]]]));
    }
  }
  if (!full) for (const [a, s] of [[a0, -1], [a1, 1]]) {
    const n = [-Math.sin(a) * s, 0, Math.cos(a) * s];
    C.quad([pt(r0, a, y0), pt(r1, a, y0), pt(r1, a, y1), pt(r0, a, y1)].map(p => [p, n, [Math.hypot(p[0], p[2]), p[1]]]));
  }
  m.put(wall, W.geo()); m.put(cap, C.geo());
  if (U !== C) m.put(under, U.geo());
}

// UVs in meters, projected along each face's main axis, so windows and plates keep their size. On window
// materials, faces that look up or down sample one dark spot between windows, so roofs and undersides stay plain.

export function tri(g, key) {
  const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2), lit = key === 'hull' || key === 'band';
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    const [u, v] = ay > ax && ay > az ? (lit ? [.3, .25] : [p.getX(i), p.getZ(i)]) : ax >= az ? [p.getZ(i), p.getY(i)] : [p.getX(i), p.getY(i)];
    uv[i * 2] = u; uv[i * 2 + 1] = v;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}
export const box = (m, w, h, d, x, y, z, key = 'hull', ry = 0) => m.put(key, tri(new THREE.BoxGeometry(w, h, d).rotateY(ry).translate(x, y, z), key));
export const ball = (m, r, x, y, z, key = 'hull', sx = 1, sy = 1) => m.put(key, tri(new THREE.SphereGeometry(r, 40, 20).scale(sx, sy, sx).translate(x, y, z), key));
export const cyl = (m, r0, r1, y0, y1, key = 'hull', x = 0, z = 0) =>
  m.put(key, tri(new THREE.CylinderGeometry(r1, r0, y1 - y0, Math.max(16, Math.ceil(Math.max(r0, r1) / 3))).translate(x, (y0 + y1) / 2, z), key));
export const trim = (m, r, y0, y1, a0 = 0, a1 = TAU, key = 'neon') => arc(m, r - .8, r + .8, y0, y1, a0, a1, key, key);
export const radial = (m, a, r0, r1, y, w, h, key = 'hull') => {
  const r = (r0 + r1) / 2;
  m.put(key, tri(new THREE.BoxGeometry(r1 - r0, h, w).rotateY(-a).translate(r * Math.cos(a), y, r * Math.sin(a)), key));
};
export const polar = (deg, r, y) => [r * Math.cos(deg * D), y, r * Math.sin(deg * D)];

// A point at angle a (radians), radius r, t meters to the side and height y.

export const slot = (a, r, t, y) => [r * Math.cos(a) - t * Math.sin(a), y, r * Math.sin(a) + t * Math.cos(a)];

// A lit edge round a w by d roof at height y, turned by ry round its center.

export function outline(m, w, d, x, y, z, key = 'neon', ry = 0) {
  for (const [bw, bd, ox, oz] of [[w, .8, 0, d / 2], [w, .8, 0, -d / 2], [.8, d, w / 2, 0], [.8, d, -w / 2, 0]]) {
    m.put(key, new THREE.BoxGeometry(bw, .8, bd).translate(ox, 0, oz).rotateY(ry).translate(x, y, z));
  }
}

// A rod of radius r from p to q, for cables and struts.

export function rod(m, p, q, r, key = 'dark') {
  const a = new THREE.Vector3(...p), b = new THREE.Vector3(...q), d = b.clone().sub(a), len = d.length();
  const g = new THREE.CylinderGeometry(r, r, len, 6).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  m.put(key, g.translate(...a.add(b).multiplyScalar(.5).toArray()));
}

// A flat ring face round (x, z) at height y that looks up or down.

export function disc(m, r0, r1, y, up, key, x = 0, z = 0) {
  const g = new THREE.RingGeometry(r0, r1, Math.max(24, Math.ceil(TAU * r1 / 12)), 1);
  m.put(key, tri(g.rotateX(up ? -Math.PI / 2 : Math.PI / 2).translate(x, y, z), key));
}

// A slab w wide on the ray at angle a, its side profile given as [r, y] points.

export function fin(m, pts, w, a, key = 'keel') {
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([r, y]) => new THREE.Vector2(r, y))), { depth: w, bevelEnabled: false });
  m.put(key, tri(g.translate(0, 0, -w / 2).rotateY(-a), key));
}

// Cubes s across, every step meters from p to q, for lamp rows on cables and edges.

export function beads(m, p, q, step, s, key = 'lamp') {
  const n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) / step));
  for (let i = 0; i <= n; i++) box(m, s, s, s, ...p.map((v, k) => v + (q[k] - v) * i / n), key);
}

// A dome of radius r on a flat base at height y, closed so a cut shows its section.

export function dome(m, r, y, sy, key = 'hull') {
  m.put(key, tri(new THREE.SphereGeometry(r, 48, 16, 0, TAU, 0, Math.PI / 2).scale(1, sy, 1).translate(0, y, 0)));
  m.put('plain', new THREE.CircleGeometry(r, 48).rotateX(Math.PI / 2).translate(0, y, 0));
}

// An open cone from radius r0 at height y0 to r1 at y1, seen from inside, such as a dock's flared mouth.

export function funnel(m, r0, y0, r1, y1, key) {
  const Q = quads(), seg = 48, l = Math.hypot(r1 - r0, y1 - y0);
  let nr = -(y1 - y0) / l, ny = (r1 - r0) / l;
  if (nr > 0) { nr = -nr; ny = -ny; }
  const P = (r, y, a) => [[r * Math.cos(a), y, r * Math.sin(a)], [nr * Math.cos(a), ny, nr * Math.sin(a)], [a * r, y]];
  for (let i = 0; i < seg; i++) {
    const a = i / seg * TAU, b = (i + 1) / seg * TAU;
    Q.quad([P(r0, y0, a), P(r0, y0, b), P(r1, y1, b), P(r1, y1, a)]);
  }
  m.put(key, Q.geo());
}

// Puts a module at angle a (radians), height y and radius r, its local +x pointing away from the tether.

export const at = (m, a, y, r) => { m.group.position.set(r * Math.cos(a), y, r * Math.sin(a)); m.group.rotation.y = -a; };

// ---------- interiors ----------

// Rooms: lit boxes of mixed colors. They show only where a module is cut open.

const ROOM = [[1, .85, .6], [1, .95, .85], [.5, .95, 1], [1, .5, .8], [.6, 1, .6]];
export function room(m, w, h, d, x, y, z, ry = 0) {
  const g = new THREE.BoxGeometry(w, h, d).rotateY(ry).translate(x, y, z).toNonIndexed();
  const c = ROOM[m.rand() * ROOM.length | 0], k = .6 + m.rand() * 1.6, n = g.attributes.position.count;
  g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => c[i % 3] * k), 3));
  m.put('room', g);
}

// Floors every step meters inside a ring sector, with rooms on them.

export function floors(m, r0, r1, y0, y1, a0 = 0, a1 = TAU, step = 9) {
  m.interior = true;
  for (let y = y0 + step; y < y1 - 2; y += step) {
    arc(m, r0 + 1, r1 - 1, y, y + .8, a0, a1, 'deck', 'deck');
    const n = Math.ceil((a1 - a0) * (r0 + r1) / 2 / 14);
    for (let i = 0; i < n; i++) if (m.rand() < .55) {
      const a = a0 + (a1 - a0) * (i + .5) / n, r = r0 + 4 + m.rand() * (r1 - r0 - 8);
      room(m, 6 + m.rand() * 5, step * .55, 5, r * Math.cos(a), y + .8 + step * .28, r * Math.sin(a), -a);
    }
  }
}

// Floors as stacked discs inside a sphere of radius r.

export function sphereFloors(m, r, step = 8) {
  m.interior = true;
  for (let y = -r + step; y < r - 2; y += step) {
    const rr = Math.sqrt(r * r - y * y) - 2;
    m.put('deck', new THREE.CylinderGeometry(rr, rr, .8, 40).translate(0, y, 0));
    for (let i = 0; i < 8; i++) if (m.rand() < .6) { const a = i * TAU / 8 + m.rand() * .3, q = rr * (.3 + m.rand() * .6); room(m, 6, step * .55, 5, q * Math.cos(a), y + .4 + step * .28, q * Math.sin(a), -a); }
  }
}

// Floors inside a box.

export function boxFloors(m, w, h, d, x, y, z, step = 8) {
  m.interior = true;
  for (let k = -h / 2 + step; k < h / 2 - 2; k += step) {
    box(m, w - 2, .8, d - 2, x, y + k, z, 'deck');
    for (let i = 0; i < Math.round(w / 12); i++) if (m.rand() < .6) room(m, 7, step * .55, d * .4, x - w / 2 + 6 + i * 12, y + k + .4 + step * .28, z + (m.rand() - .5) * d * .3);
  }
}

// ---------- finishing ----------

// Material keys a module can fill. Solid keys get a section twin, so a cut shows a face; glows do not.
//   hull: plates with lit windows. band: darker plates with ribbon windows. plain: bare plates. keel: dark plates
//   with marker lights, for undersides and frames. dark: unlit structure. deck: floors. room: lit rooms.
//   glass, green, neon (the module's accent), dim (accent, faint), white, warm (amber), lamp (floodlight), red.
//   street: faint amber for lit paving. lawn: dark grass with a faint green glow.
//   The Castle adds gold, copper and rust metal, hazard (yellow and black stripes), shell (pale blast-shell plates)
//   and rockcut (bare rock, whose cut face shows ROCKCUT).

export const GLOWS = ['neon', 'white', 'dim', 'glass', 'green', 'warm', 'lamp', 'red', 'street'];
export const SECTION = 0x3c5770, ROCKCUT = 0x2e2924;
export const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .55, metalness: .25, ...o });
export const glow = (color, k) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k) });

// Small lights. A lamp, bead or strip thinner than a pixel breaks up and blinks as the camera moves. The glow keys in
// WIDE hold each part at least 1.25 CSS pixels and 1.5 device pixels across, at most WIDE_MAX times its size, and
// dim it by the square root of the widening, so it stays bright enough to bloom. spans(g) finds each connected part
// of a non-indexed geometry and its three main axes, and stores every vertex's offset from the part's center along
// each axis (aSpan0 to aSpan2). The vertex shader stretches each offset to half the size it needs on screen, so no
// vertex moves more than about a pixel. An axis that faces the camera keeps its size. A build may run spans() on a
// module's glow bins early, in its own slices, and finish() then skips those geometries.

export const WIDE = ['neon', 'white', 'dim', 'green', 'warm', 'lamp', 'red'];
const WIDE_MAX = 4, wideU = { uWideH: { value: 800 }, uWidePx: { value: 1.5 } }, bufSize = new THREE.Vector2(), spanned = new WeakSet();

function axes3(c) {
  const v = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (let sweep = 0; sweep < 8; sweep++) for (const [p, q] of [[0, 1], [0, 2], [1, 2]]) {
    if (Math.abs(c[p][q]) < 1e-9) continue;
    const th = (c[q][q] - c[p][p]) / (2 * c[p][q]), t = Math.sign(th || 1) / (Math.abs(th) + Math.hypot(th, 1));
    const co = 1 / Math.hypot(t, 1), s = t * co, rot = (a, b) => { const x = a(), y = b(); return [co * x - s * y, s * x + co * y]; };
    for (let k = 0; k < 3; k++) [c[k][p], c[k][q]] = rot(() => c[k][p], () => c[k][q]);
    for (let k = 0; k < 3; k++) [c[p][k], c[q][k]] = rot(() => c[p][k], () => c[q][k]);
    for (let k = 0; k < 3; k++) [v[k][p], v[k][q]] = rot(() => v[k][p], () => v[k][q]);
  }
  return [0, 1, 2].map(j => new THREE.Vector3(v[0][j], v[1][j], v[2][j]));
}

export function spans(g) {
  if (spanned.has(g)) return g;
  spanned.add(g);
  g.computeBoundingBox();
  const P = g.attributes.position.array, n = P.length / 3, { min, max } = g.boundingBox;
  const q = Math.max(1e-3, (Math.max(max.x - min.x, max.y - min.y, max.z - min.z) + 1) / 131000);
  const id = new Int32Array(n), first = [], up = [], seen = new Map();
  const find = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };

  // Corners closer than q (a millimeter in most parts) are one corner. Triangles join their corners into parts.

  for (let i = 0; i < n; i++) {
    const key = (Math.round((P[3 * i] - min.x) / q) * 131072 + Math.round((P[3 * i + 1] - min.y) / q)) * 131072 + Math.round((P[3 * i + 2] - min.z) / q);
    let u = seen.get(key);
    if (u === undefined) { seen.set(key, u = up.length); up.push(u); first.push(i); }
    id[i] = u;
  }
  for (let i = 0; i + 2 < n; i += 3) { const r = find(id[i]); up[find(id[i + 1])] = r; up[find(id[i + 2])] = find(id[i]); }

  // Each part's center and the spread of its corners about it, whose eigenvectors are its axes.

  const U = up.length, root = Int32Array.from({ length: U }, (_, u) => find(u)), sum = new Float64Array(U * 4), C = new Float64Array(U * 9);
  for (let u = 0; u < U; u++) { const r = root[u], i = first[u]; for (let a = 0; a < 3; a++) sum[4 * r + a] += P[3 * i + a]; sum[4 * r + 3]++; }
  for (let u = 0; u < U; u++) {
    const r = root[u], i = first[u], d = [0, 1, 2].map(a => P[3 * i + a] - sum[4 * r + a] / sum[4 * r + 3]);
    for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) C[9 * r + 3 * a + b] += d[a] * d[b];
  }
  const axes = new Map(), S = [0, 1, 2].map(() => new Float32Array(n * 3)), d = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const r = root[id[i]];
    if (!axes.has(r)) axes.set(r, axes3([0, 1, 2].map(a => [0, 1, 2].map(b => C[9 * r + 3 * a + b]))));
    d.set(P[3 * i] - sum[4 * r] / sum[4 * r + 3], P[3 * i + 1] - sum[4 * r + 1] / sum[4 * r + 3], P[3 * i + 2] - sum[4 * r + 2] / sum[4 * r + 3]);
    axes.get(r).forEach((e, a) => { const t = d.dot(e); S[a][3 * i] = e.x * t; S[a][3 * i + 1] = e.y * t; S[a][3 * i + 2] = e.z * t; });
  }
  S.forEach((s, a) => g.setAttribute(`aSpan${a}`, new THREE.BufferAttribute(s, 3)));
  return g;
}

// Makes a glow material widen its parts as above. Before it draws, the mesh sets the frame's height and the width it
// needs, both in device pixels.

function widen(mat) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, wideU);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aSpan0, aSpan1, aSpan2;\nuniform float uWideH, uWidePx;\nvarying float vWideDim;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vWideDim = 1.;
        vec3 wideC = position - aSpan0 - aSpan1 - aSpan2;
        vec4 wideW = modelMatrix * vec4(wideC, 1.);
        float wideZ = -(viewMatrix * wideW).z;
        if (wideZ > 0.) {
          float need = uWidePx * 2. * wideZ / (projectionMatrix[1][1] * uWideH), area = 1.;
          vec3 wideV = normalize(cameraPosition - wideW.xyz);
          vec3 sp[3]; sp[0] = aSpan0; sp[1] = aSpan1; sp[2] = aSpan2;
          for (int i = 0; i < 3; i++) {
            float e = 2. * length(sp[i]);
            if (e < 1e-4) continue;
            float k = clamp(need / e, 1., ${WIDE_MAX.toFixed(1)});
            k = mix(k, 1., abs(dot(normalize(mat3(modelMatrix) * sp[i]), wideV)));
            transformed += sp[i] * (k - 1.);
            area *= k;
          }
          vWideDim = inversesqrt(area);
        }`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vWideDim;')
      .replace('vec4 diffuseColor = vec4( diffuse, opacity );', 'vec4 diffuseColor = vec4( diffuse * vWideDim, opacity );');
  };
  return mat;
}
const wideFrame = renderer => {
  const t = renderer.getRenderTarget();
  wideU.uWideH.value = t ? t.height : renderer.getDrawingBufferSize(bufSize).y;
  wideU.uWidePx.value = Math.max(1.5, 1.25 * renderer.getPixelRatio());
};

// Builds each module's materials and meshes. Every module that is not shared gets its own materials and one mesh
// per key, and if it can open, its rooms and a hidden section twin for each solid mesh. Each set of shared modules
// gets one material set (from its first module) and one mesh per key, in its first module's parent, with no rooms
// or sections. Tips become one instanced mesh of blinking red beacons per module or shared set, and cars one
// instanced mesh per module.
// opts.tex brings textures ({ win, plate, ribbon, marks }) for the midway palette, opts.tipMat the beacons'
// material, and opts.patch(material) runs on every lit material made here. m.own lists materials a module made
// itself, which clip with it. Returns { tipMat, lifts, update(t) }, where update moves the cars and blinks the tips.

export function finish(modules, { patch, tex, tipMat } = {}) {
  const T = new Map(), R = stream(0x5ca1e);
  let base, hazardTex, seamTex, rustTex;
  const texOf = p => {
    if (!T.has(p)) T.set(p, p === 'midway' && tex ? tex : { win: windows(p, stream(hash(`win/${p}`))), ribbon: ribbons(p, stream(hash(`ribbon/${p}`))), ...(base ??= { plate: plates(R), marks: markers(R) }) });
    return T.get(p);
  };
  tipMat ??= new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff3a2a).multiplyScalar(5) });

  const lifts = [], lit = (mats, k, make) => { const m = mats[k] = make(); patch?.(m); };
  function materials(m, bins = m.bins) {
    const { win, plate, ribbon, marks } = texOf(m.palette);
    const mats = {}, L = (k, make) => lit(mats, k, make);
    L('hull', () => std(0x9aa4b0, { map: plate, emissive: 0xffffff, emissiveMap: win, emissiveIntensity: 2 }));
    L('plain', () => std(0x87919c, { map: plate }));
    L('dark', () => std(0x2b323b, { roughness: .8 }));
    L('deck', () => std(0x3a4552, { emissive: 0x0e1c2a }));
    L('keel', () => std(0x363c44, { map: plate, roughness: .55, metalness: .45, emissive: 0xffffff, emissiveMap: marks, emissiveIntensity: 2.5 }));
    L('band', () => std(0x48505a, { map: plate, emissive: 0xffffff, emissiveMap: ribbon, emissiveIntensity: 2.2 }));
    Object.assign(mats, {
      room: new THREE.MeshBasicMaterial({ vertexColors: true }),
      glass: glow(0x6fb6ff, .9),
      green: glow(0x7dff6a, 2.5),
      neon: glow(m.accent, 4), white: glow(0xffffff, 3), dim: glow(m.accent, 1.3),
      warm: glow(0xffa860, 3.2), lamp: glow(0xfff1d6, 2.6), red: glow(0xff3a2a, 3),
      street: glow(0xffb070, 1.15),
    });
    for (const k of WIDE) widen(mats[k]);
    L('lawn', () => std(0x1a2e1c, { emissive: 0x2e8a3c, emissiveIntensity: .55, roughness: .9 }));

    // The Castle's keys, made only where a module uses them.

    const has = k => k in bins;
    if (has('gold')) L('gold', () => std(0xd9a441, { map: seamTex ??= seams(R), metalness: .55, roughness: .3, emissive: 0x3c2806 }));
    if (has('copper')) L('copper', () => std(0xb06a40, { map: seamTex ??= seams(R), metalness: .45, roughness: .4 }));
    if (has('rust')) L('rust', () => std(0xb0805e, { map: rustTex ??= streaks(R), metalness: .2, roughness: .85 }));
    if (has('hazard')) L('hazard', () => std(0xffffff, { map: hazardTex ??= hazard(), roughness: .6, metalness: .1, emissive: 0xffffff, emissiveMap: hazardTex, emissiveIntensity: .25 }));
    if (has('shell')) L('shell', () => std(0xc6c8ca, { map: seamTex ??= seams(R), roughness: .65, metalness: .15 }));
    if (has('rockcut')) L('rockcut', () => std(0x2b2926, { roughness: .95, metalness: 0 }));
    return mats;
  }
  const tipsOf = (list, parent) => {
    const tips = new THREE.InstancedMesh(new THREE.SphereGeometry(1.6, 6, 4), tipMat, list.length), o = new THREE.Object3D();
    list.forEach(([x, y, z, s = 1], i) => { o.position.set(x, y, z); o.scale.setScalar(s); o.updateMatrix(); tips.setMatrixAt(i, o.matrix); });
    parent.add(tips);
  };
  const merge = (m, k, list) => {
    if (WIDE.includes(k)) list.forEach(spans);
    const g = mergeGeometries(list);
    if (!g) console.error(`parts: ${m.name} mixes attributes in its ${k} bin, which is left out`);
    return g;
  };
  const cars = m => {
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff1d6).multiplyScalar(3.4) });
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(6, 9, 8), mat, m.cars.length);
    mesh.frustumCulled = false;
    m.group.add(mesh); m.clip.push(mat);
    lifts.push([mesh, m.cars]);
  };

  const sets = new Map();
  for (const m of modules) {
    if (m.shared) {
      const key = m.district ? `${m.district}/${m.shared}` : m.shared;
      if (!sets.has(key)) sets.set(key, []);
      sets.get(key).push(m);
      continue;
    }
    m.mats = materials(m);
    m.section = new THREE.MeshBasicMaterial({ color: SECTION, side: THREE.BackSide });
    if (m.open && 'rockcut' in m.bins) m.rockSection = new THREE.MeshBasicMaterial({ color: ROCKCUT, side: THREE.BackSide });
    m.sections = new THREE.Group();
    m.sections.visible = false;
    for (const [k, list] of Object.entries(m.bins)) {
      const inner = k === 'room' || k === 'deck', g = (!inner || m.open) && merge(m, k, list);
      if (!g) continue;
      const mesh = new THREE.Mesh(g, m.mats[k]);
      if (WIDE.includes(k)) mesh.onBeforeRender = wideFrame;
      mesh.userData.static = true;
      if (k === 'glass') mesh.userData.casts = false;
      if (inner) mesh.visible = false;
      (inner ? (m.inner ??= []) : []).push(mesh);
      m.group.add(mesh);
      if (m.open && !GLOWS.includes(k) && !inner) m.sections.add(new THREE.Mesh(g, k === 'rockcut' ? m.rockSection : m.section));
    }
    m.group.add(m.sections);
    m.clip = [...Object.values(m.mats), m.section, ...(m.rockSection ? [m.rockSection] : []), ...(m.edge ? [m.edge] : []), ...(m.own ?? [])];
    if (m.tips) tipsOf(m.tips, m.group);

    // Lift cars, one instanced mesh per module. They clip with it when it opens.

    if (m.cars) cars(m);
  }

  // Shared sets: each module's bins move into its first module's parent, through the module's own transform.

  const rel = new THREE.Matrix4(), inv = new THREE.Matrix4(), v = new THREE.Vector3();
  for (const [key, list] of sets) {
    const head = list[0], root = head.group.parent ?? head.group, bins = {}, tips = [];
    root.updateWorldMatrix(true, false);
    inv.copy(root.matrixWorld).invert();
    for (const m of list) {
      m.group.updateWorldMatrix(true, false);
      rel.multiplyMatrices(inv, m.group.matrixWorld);
      for (const [k, geos] of Object.entries(m.bins)) if (k !== 'room' && k !== 'deck') for (const g of geos) (bins[k] ??= []).push(g.clone().applyMatrix4(rel));
      for (const [x, y, z, s] of m.tips ?? []) tips.push([...v.set(x, y, z).applyMatrix4(rel).toArray(), s]);
    }
    const mats = materials(head, bins);
    for (const m of list) {
      Object.assign(m, { mats, clip: [], sections: new THREE.Group(), inner: [] });
      if (m.cars) cars(m);
    }
    for (const [k, geos] of Object.entries(bins)) {
      const g = merge(head, k, geos);
      if (!g) continue;
      const mesh = new THREE.Mesh(g, mats[k]);
      if (WIDE.includes(k)) mesh.onBeforeRender = wideFrame;
      mesh.name = `${key}:${k}`;
      mesh.userData.static = true;
      if (k === 'glass') mesh.userData.casts = false;
      root.add(mesh);
    }
    if (tips.length) tipsOf(tips, root);
  }

  // A module's parts open with it.

  for (const m of modules) for (const p of m.parts) m.clip.push(...p.clip);

  const car = new THREE.Object3D();
  return {
    tipMat, lifts,

    // Each car waits at both ends of its shaft and eases between them. Tips blink together.

    update(t) {
      for (const [mesh, list] of lifts) {
        for (let i = 0; i < list.length; i++) {
          const c = list[i], u = (t / c.period + c.phase) % 1, k = Math.min(1, Math.max(0, ((u < .5 ? u * 2 : 2 - u * 2) - .12) / .76));
          car.position.set(c.r * Math.cos(c.a), c.y0 + (c.y1 - c.y0) * k * k * (3 - 2 * k), c.r * Math.sin(c.a));
          car.rotation.y = -c.a;
          car.updateMatrix();
          mesh.setMatrixAt(i, car.matrix);
        }
        mesh.instanceMatrix.needsUpdate = true;
      }
      tipMat.color.setRGB(Math.sin(t * 2.2) > .3 ? 5 : .2, .3, .2);
    },
  };
}
