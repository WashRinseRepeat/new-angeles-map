// The Docklands: the lawless edge, a crater packed with half-built domes, patched habitats, factory hubs and pads. The
// club stands under a broken lattice dome in the middle, the cable web hangs in the northwest, Weyland's freeport
// fills the east, the Voronin Brothers' dome guards the south and Stormriders sits by the southwest road.
// Shapes, the plan and the club's name are INVENTED. The web comes from Stillwater's Slack.

import { CanvasTexture, Color, Euler, Matrix4, Quaternion, SRGBColorSpace, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SITES } from '../layout.js';
import { haze } from './tycho.js';
import { live } from './arena.js';

export const site = { ...SITES.docklands, accent: 0xff3d6e };

export const PAINT = [0xb23a28, 0x1f8a84, 0xd09a24, 0xa9a294, 0x8a3a2c, 0x2a6f78, 0x7d7d79, 0xc85f2c, 0x4d6f9c, 0x6f7d45];
const RUST = 0x6b4a38, SOOT = 0x34322f, GRIME = [0x6e685c, 0x5c574e, 0x7a6f5e, 0x504c46, 0x6a5a48];
const NEON = [0xff2f7a, 0x28e0c8, 0xff7a1e, 0xc6ff3a, 0x8a5cff, 0xffd23a];
const rgb = c => [(c >> 16 & 255) / 255, (c >> 8 & 255) / 255, (c & 255) / 255].map(v => v ** 1.6 + .04);

// ---------- pieces shared with the Surface Sprawl ----------

// A local frame on the ground at x, z: a runs to the right of the front, b to the front, h up.

export function spot(K, x, z, yaw = 0, y = K.at(x, z), bounce = 0) {
  const { V } = K, f = new V(-Math.sin(yaw), 0, Math.cos(yaw)), r = new V(Math.cos(yaw), 0, Math.sin(yaw));
  const p = (a, b, h = 0) => new V(x + r.x * a + f.x * b, y + h, z + r.z * a + f.z * b);
  return {
    x, z, y, yaw, f, r, p,
    box: (a, b, h, w, hh, d, o = {}, S = K) => { const q = p(a, b, h); return S.box(q.x, q.y, q.z, w, hh, d, { yaw, glow: bounce, ...o }); },
    drum: (a, b, h, r0, r1, hh, o = {}, S = K) => { const q = p(a, b, h); return S.drum(q.x, q.y, q.z, r0, r1, hh, { glow: bounce, ...o }); },
    turn: (a, b, t = 0) => { const q = p(a, b); return spot(K, q.x, q.z, yaw + t, y, bounce); },
  };
}

// A block of containers, na by nb stacks, up to top high. Lit ones are homes.

export function stacks(K, L, a, b, na, nb, top, colors, { lit = 0, along = 13.6 } = {}) {
  const { rnd } = K;
  for (let i = 0; i < na; i++) for (let j = 0; j < nb; j++) {
    const n = Math.max(0, Math.round(top * (.35 + .75 * rnd())));
    for (let k = 0; k < n; k++) {
      const w = i * along + a + (rnd() - .5) * .5, d = j * 3.4 + b, c = colors[Math.floor(rnd() * colors.length)];
      L.box(w, d, k * 2.95 - (k ? 0 : .6), 12.2, k ? 2.7 : 3.3, 2.6, { color: c, kind: 2, gloss: .15, win: rnd() < lit ? 1.3 : 0 });
    }
  }
}

// A gantry crane over a yard: two lattice frames, a girder, a trolley with its load, and red lamps. live leaves the
// trolley to hoists() and returns where the load hangs: place(across -1 to 1) gives the point under the girder.

export function gantry(K, L, a, b, span, h, color, reach = 26, live = false) {
  const { V, HUE } = K, up = v => new V(0, v, 0);
  for (const s of [-1, 1]) {
    for (const e of [-1, 1]) K.lattice(L.p(a + s * span / 2, b + e * 9, -.5), L.p(a + s * span / 2, b + e * 2.4, h), { w: 2.6, r: .3, color, px: 1.1, sides: 4 });
    L.box(a + s * span / 2, b, 0, 3.4, 2.2, 24, { color: HUE.hazard, kind: 7 });
  }
  for (const e of [-1, 1]) K.lattice(L.p(a - span / 2 - reach, b + e * 2.4, h + 1), L.p(a + span / 2 + reach, b + e * 2.4, h + 1), { w: 3.6, r: .34, color, px: 1.2, sides: 4 });
  if (!live) {
    const t = a + (K.rnd() - .5) * span * .8, q = L.p(t, b, h - 1);
    L.box(t, b, h - 3.4, 6, 3, 7.4, { color: HUE.hazard, win: 1.6 });
    for (const e of [-1, 1]) K.bar(q.clone().addScaledVector(L.r, e * 2), L.p(t + e * 2, b, h * .5 + 2.8), .12, { px: .8 });
    L.box(t, b, h * .5, 12.2, 2.7, 2.6, { color: 0x3a6fb0, kind: 2 });
  }

  // Work lamps wash the legs, a lit stair climbs one of them and a cabin hangs beside it.

  for (const s of [-1, 1]) for (const e of [-1, 1]) for (const k of [.3, .62]) L.box(a + s * (span / 2 + 1.7), b + e * (9 - 6.6 * k), h * k, .5, 5, .7, { color, glow: .9 });
  for (let k = 0; k < 5; k++) K.beam(L.p(a - span / 2 - 2.6, b + (k % 2 ? 4 : -4), h * k / 5 + 1), L.p(a - span / 2 - 2.6, b + (k % 2 ? -4 : 4), h * (k + 1) / 5 + 1), 1.2, .3, { color: 0x7d8286 });
  L.box(a - span / 2 + 5, b, h - 6, 4, 4, 5, { color: 0xc9ced2, kind: 2 }); L.box(a - span / 2 + 7.1, b, h - 5, .3, 2, 4, { color: HUE.amber, glow: 1.6 });
  L.box(a, b + 4.6, h + 1, span + 16, .3, 1.4, { color: 0x6a6c70 }); L.box(a, b + 5.2, h + 2.1, span + 16, .12, .12, { color: HUE.hazard });
  for (const s of [-1, 1]) K.beacon(L.p(a + s * (span / 2 + reach), b, h + 4).add(up(0)), HUE.ruby, { size: 1.5, rate: .4 });
  for (const s of [-.3, .3]) K.beacon(L.p(a + s * span, b, h - 1.4), HUE.white, { size: 1.3, mode: 'steady' });
  const A = L.p(a - span * .32, b), D = L.r.clone().multiplyScalar(span * .64), foot = A.y, yaw = Math.PI / 2 - L.yaw;
  return { top: foot + h - 1, foot, yaw, x: A.x, z: A.z, dx: D.x, dz: D.z };
}

// Runs the load i of a live gantry.

export function work(lifts, i, g, t, T, ph) {
  const u = t / T + ph, c = hoistCycle(u - Math.floor(u));
  lifts.lift(i, g.x + g.dx * c[0], g.foot + 9 + (g.top - g.foot - 20) * c[1], g.z + g.dz * c[0], g.yaw, g.top);
}

// A wall along [x, z] points with a lamp strip on its crest. gate holds the index of the open side.

export function rampart(K, pts, h, t, { color = K.HUE.block, kind = 2, strip = K.HUE.red, glow = 1.6, gate = -1, close = true, wire = true } = {}) {
  const { V, at } = K, n = pts.length;
  for (let i = 0; i < (close ? n : n - 1); i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % n], L = Math.hypot(bx - ax, bz - az), m = Math.max(1, Math.round(L / 28)), yaw = Math.atan2(bz - az, bx - ax);
    if (i !== gate) for (let k = 0; k < m; k++) {
      const x = ax + (bx - ax) * (k + .5) / m, z = az + (bz - az) * (k + .5) / m, y = at(x, z);
      K.box(x, y - 3, z, L / m + .1, h + 3, t, { color, kind, yaw });
      K.box(x, y - 3, z, L / m + .3, 5, t * 1.5, { color: SOOT, kind: 3, gloss: 0, yaw });
      K.box(x, y + h + .15, z, L / m - 1.4, .4, t * .4, { color: strip, glow, yaw });
    }
    if (wire && i !== gate) for (const e of [2, 3.2]) K.bar(new V(ax, at(ax, az) + h + e, az), new V(bx, at(bx, bz) + h + e, bz), .07, { px: .7, gone: 1600 });
    K.box(ax, at(ax, az) - 3, az, t * 2.1, h + 5.6, t * 2.1, { color, kind, yaw });
  }
}

// A watch tower: four raked legs, a glazed cabin with a wide roof, a searchlight.

export function watch(K, x, z, h, yaw, { color = K.HUE.iron, trim = K.HUE.red, beam = [.8, .9, 1], live = false } = {}) {
  const { HUE } = K, L = spot(K, x, z, yaw);
  for (const a of [-1, 1]) for (const b of [-1, 1]) K.bar(L.p(a * 4.4, b * 4.4, -1), L.p(a * 2.4, b * 2.4, h), .4, { color, px: 1 });
  for (let k = 1; k < 4; k++) { const w = 8.8 - 4 * k / 4; for (const s of [-1, 1]) { L.box(0, s * w / 2, h * k / 4, w, .35, .35, { color }); L.box(s * w / 2, 0, h * k / 4 + .4, .35, .35, w, { color }); } }
  L.drum(0, 0, h, 3.4, 4.6, 1.6, { color, seg: 8 });
  L.drum(0, 0, h + 1.6, 4.3, 4.9, 2.6, { color: HUE.amber, glow: 1.5, seg: 8 });
  L.drum(0, 0, h + 4.2, 6, 4.4, .9, { color: SOOT, seg: 8 });
  L.drum(0, 0, h + 5.25, 4.6, 4.6, .4, { color: trim, glow: 1.8, seg: 8 });
  K.bar(L.p(0, 0, h + 5), L.p(0, 0, h + 13), .16, { px: 1 });
  K.beacon(L.p(0, 0, h + 13.4), trim, { size: 1.3, rate: .5 });
  K.beacon(L.p(0, 5.4, h + 1.2), 0xe8f2ff, { size: 2.4, mode: 'steady' });
  if (!live) { const g = L.p(0, 30); K.pool(g.x, g.z, 34, .32, beam); }
  L.drum(0, 0, h + .1, 5.6, 5.6, .35, { color: SOOT, seg: 8 }); for (let k = 0; k < 8; k++) { const t = (k + .5) / 8 * K.TAU; L.box(Math.cos(t) * 5.3, Math.sin(t) * 5.3, h + .3, .14, 1.2, .14, { color: trim }); }
  for (let k = 0; k < 6; k++) L.box(-1.1, 0, h * k / 6, .12, h / 6, .12, { color }); L.box(0, 0, 0, 3.2, 2.8, 3.2, { color, kind: 2 });
  return L.p(0, 5.4, h + 1.2);
}

// A hopper on its legs, nose to the front, about 20 m long at s 1.

export function hopper(K, L, a, b, h, { s = 1, color = 0xb8b4a8, trim = 0xd09a24, dark = false } = {}) {
  const { HUE, THREE, V } = K, q = (x, y, z) => L.p(a + x * s, b + z * s, h + y * s);
  const rib = [[-9, 1.6, 1.4, 4.4], [-5, 2.9, 2.2, 4.4], [2.5, 3, 2.3, 4.2], [7, 2, 1.5, 3.7], [10.5, .5, .4, 3.2]], pos = [];
  const pt = (i, j) => { const [z, w, t, y] = rib[i], [x, v] = [[1, -.35], [.62, 1], [-.62, 1], [-1, -.35], [-.55, -1], [.55, -1]][j % 6]; return q(x * w, y + v * t, z); };
  for (let i = 0; i < 4; i++) for (let j = 0; j < 6; j++) { const A = pt(i, j), B = pt(i, j + 1), C = pt(i + 1, j), D = pt(i + 1, j + 1); pos.push(...A, ...B, ...C, ...B, ...D, ...C); }
  for (let j = 0; j < 6; j++) pos.push(...pt(0, j), ...pt(0, (j + 1) % 6), ...q(0, 4.4, -9));
  K.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)), { color, kind: 2, gloss: dark ? .6 : .3 });
  K.beam(q(0, 5.35, 4.7), q(0, 4.65, 7.6), 2 * s, .7 * s, { color: dark ? 0x9fe8ff : HUE.amber, glow: 1.4 });
  for (const e of [-1, 1]) {
    K.beam(q(e * 2.6, 5, -4), q(e * 6.6, 5.6, -5), 3.4 * s, .5 * s, { color: trim });
    K.bar(q(e * 6.8, 5.6, -8), q(e * 6.8, 5.6, -1.5), 1.35 * s, { color, seg: 10, kind: 2, open: false });
    K.bar(q(e * 6.8, 5.6, -8.5), q(e * 6.8, 5.6, -7.9), .9 * s, { color: 0x7fb8ff, glow: dark ? .4 : 1.2, seg: 10, open: false });
    for (const z of [-6, 4]) { K.bar(q(e * 2, 3, z), q(e * 4.6, .2, z * 1.1), .22 * s, { seg: 5 }); L.drum(a + e * 4.6 * s, b + z * 1.1 * s, h, .9 * s, .9 * s, .3 * s, { seg: 8 }); }
    K.beacon(q(e * 6.8, 7.2, -4), e > 0 ? HUE.emerald : HUE.ruby, { size: .5 * s, rate: .7 });
  }
}

// A flat stealth ship: a folded dart with no lamps on its upper side.

export function dart(K, L, { trim = 0xffb020 } = {}) {
  const { THREE } = K, v = { n: [0, 13, 2.6], l: [-10.5, -8, 2.4], r: [10.5, -8, 2.4], t: [0, -4, 5.6], c: [0, 5, 4.4], tl: [-3.4, -10, 3.6], tr: [3.4, -10, 3.6], b: [0, -2, 1.5] }, q = k => L.p(...v[k]);
  const faces = ['ncl', 'nrc', 'ctl', 'crt', 't tl l', 't r tr', 't tr tl', 'nlb', 'nbr', 'b l tl', 'b tr r', 'b tl tr'].map(f => f.includes(' ') ? f.split(' ') : [...f]);
  K.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(faces.flatMap(f => f.flatMap(k => q(k).toArray())), 3)), { color: 0x343c46, gloss: .65 });
  K.beam(L.p(-1.2, 7.4, 4), L.p(1.2, 7.4, 4), .9, .35, { color: 0x9fe8ff, glow: 1.2 }); for (const e of [-1, 1]) { K.beam(q('n'), L.p(e * 10.5, -8, 2.4), .22, .22, { color: trim, glow: .9 }); K.beam(L.p(e * 3, -7, 4.2), L.p(e * 6, -11, 7.4), .3, 2.6, { color: 0x2c3138, gloss: .5 }); K.beam(L.p(e * 1.8, -10.1, 3.3), L.p(e * 1.8, -10.6, 3.3), 1.8, .8, { color: 0x7fb8ff, glow: .8 }); K.bar(L.p(e * 4, -5, 2), L.p(e * 4.6, -5, 0), .25, { seg: 5 }); }
  K.bar(L.p(0, 7, 2.2), L.p(0, 7.6, 0), .25, { seg: 5 });
}

// Weyland's mark here: a stalk through three rings in a hoop. Drawn in the plane that faces the front. INVENTED.

export function weyland(K, L, a, b, h, r, { color = K.HUE.bluesun, glow = 2.6 } = {}) {
  const { THREE } = K, hoop = (R, t, sy, y) => { const g = new THREE.TorusGeometry(R, t, 5, 36).scale(1, sy, 1).translate(0, y, 0).rotateY(-L.yaw); K.add(g, { color, glow, at: L.p(a, b, h) }); };
  hoop(r, r * .07, 1, 0); hoop(r * .24, r * .05, .4, r * .5); hoop(r * .38, r * .05, .4, 0); hoop(r * .55, r * .05, .4, -r * .5);
  K.beam(L.p(a, b, h - r * .96), L.p(a, b, h + r * .96), r * .1, r * .1, { color, glow });
}

// An armored carrier with six wheels.

export function carrier(K, L, a, b, t = 0, { color = 0x5a6068, trim = K.HUE.bluesun } = {}) {
  const Q = L.turn(a, b, t), { HUE } = K;
  Q.box(0, 0, 1.1, 3.6, 1.7, 8.6, { color, kind: 2, gloss: .4 });
  Q.box(0, -.8, 2.8, 2.9, 1.1, 5.4, { color, gloss: .4 });
  Q.box(0, 2.02, 3, 2.4, .5, .3, { color: 0xcfe4ff, glow: 1.6 });
  Q.box(0, -1.5, 3.95, 1.6, .7, 1.8, { color: SOOT });
  K.bar(Q.p(0, -.6, 4.3), Q.p(0, 3, 4.6), .14, { px: .6, gone: 900 });
  Q.box(0, 0, 1.9, 3.7, .3, 8.7, { color: trim, glow: .5 });
  for (const s of [-1, 1]) for (const z of [-3, 0, 3]) K.bar(Q.p(s * 1.3, z, .75), Q.p(s * 2.2, z, .75), .85, { color: 0x1b1b1c, seg: 9, open: false });
  for (const s of [-1, 1]) K.beacon(Q.p(s * 1.2, 4.5, 1.8), HUE.white, { size: .45, mode: 'steady' });
}

// The four kinds of building that fill open ground, on a frame L and about w meters wide: a sawtooth shed, a patched
// dome, a works with chimneys, and a steel skeleton nobody finished.

export function pieces(K) {
  const { V, HUE, rnd, TAU } = K, pick = a => a[Math.floor(rnd() * a.length)], span = (a, b) => a + (b - a) * rnd();
  const shed = (L, w, d) => {
    const c = pick(GRIME), h = span(9, 17), n = Math.max(2, Math.round(d / 11));
    L.box(0, 0, -2, w, h + 2, d, { color: c, kind: rnd() < .5 ? 5 : 2, win: .7 });
    for (let i = 0; i < n; i++) { const b = (i + .5) / n * d - d / 2; K.beam(L.p(-w * .47, b - 1, h + 1), L.p(w * .47, b - 1, h + 1), d / n * .6, 2.8, { color: pick(GRIME), kind: 2 }); L.box(0, b + d / n * .22, h + .3, w * .86, 1.7, .4, { color: HUE.amber, glow: rnd() < .3 ? .1 : span(.8, 1.8) }); }
    L.box(0, d / 2 + .3, -.4, Math.min(9, w * .4), 7, .7, { color: HUE.hazard, kind: 7 });
    if (rnd() < .5) { L.drum(w * .3, -d * .3, h, 1.6, 1.3, span(8, 18), { color: RUST, seg: 8 }); K.beacon(L.p(w * .3, -d * .3, h + 19), HUE.ruby, { size: 1 }); }
    if (rnd() < .3) K.letters(pick(['SCRAP', 'PARTS', 'SUITS', 'WELD', 'AIR', 'TOW', 'FUEL', 'RENT', 'EAT', 'BEDS']), { at: L.p(0, d / 2 + .1, h - 1.5), yaw: L.yaw, size: 3.2, mode: 'lit', color: pick(NEON), back: 0x1a1a1c });
  };
  const hab = (L, w) => {
    const r = w * .4, d = K.dome(L.x, L.z, r, { poor: true, type: pick(['geo', 'geo', 'hex']), locks: 1, win: 1, ring: rnd() < .5 ? 1.2 : 0, ringColor: pick([HUE.amber, HUE.amber, ...NEON]) });
    for (let i = 0; i < 3; i++) { const t = rnd() * TAU, Q = L.turn(Math.cos(t) * r * 1.15, Math.sin(t) * r * 1.15, t); Q.box(0, 0, -1, span(5, 9), span(4, 7), span(5, 8), { color: pick(PAINT), kind: 5, win: rnd() < .6 ? 1.5 : 0 }); }
    for (let i = 0; i < 3; i++) { const t = rnd() * TAU, b = span(.4, .9), q = new V(L.x + Math.cos(t) * r * Math.cos(b), d.top + d.H * Math.sin(b), L.z + Math.sin(t) * r * Math.cos(b)); K.box(q.x, q.y - 1.6, q.z, span(3, 6), 2.6, span(3, 6), { color: pick(PAINT), kind: 5, yaw: rnd() * 3 }); }
    if (rnd() < .4) { K.bar(new V(L.x, d.apex - 1, L.z), new V(L.x, d.apex + 9, L.z), .15, { px: .9 }); K.beacon(new V(L.x, d.apex + 9.4, L.z), pick([HUE.ruby, HUE.emerald, HUE.amber]), { size: 1.1, rate: .4 }); }
  };
  const works = (L, w) => {
    const h = span(20, 34);
    L.box(0, 0, -2, w * .62, h, w * .5, { color: SOOT, kind: 2, win: .8 }); L.box(0, 0, h - 1.8, w * .56, 1, w * .44, { color: RUST }); L.box(0, w * .26, 3, w * .5, 2.2, .8, { color: 0xff7a2a, glow: 1.8 });
    for (const s of [-1, 1]) { L.drum(s * w * .4, w * .1, -1, w * .09, w * .09, h * .7, { color: pick(GRIME), kind: 5, seg: 10, open: true }); L.drum(s * w * .4, w * .1, h * .7 - 1, w * .09, w * .02, 3, { color: RUST, seg: 10, open: true }); K.bar(L.p(s * w * .4, w * .1, h * .5), L.p(s * w * .2, 0, h * .6), .9, { color: RUST }); }
    for (const a of [-.16, .02, .2]) { L.drum(w * a, -w * .14, h - 2, 2.4, 1.7, span(14, 34), { color: RUST, seg: 10 }); L.drum(w * a, -w * .14, h + 6, 2.7, 2.7, 1.2, { color: 0xff5a1e, glow: 1, seg: 10 }); }
    K.lattice(L.p(-w * .3, -w * .2, h), L.p(w * .55, -w * .3, h + 26), { w: 3, r: .3, color: RUST, px: 1.2 }); K.beacon(L.p(w * .55, -w * .3, h + 28), HUE.ruby, { size: 1.6 }); K.pool(L.x, L.z, w * 1.1, .7, [1, .45, .15]);
  };
  const bones = (L, w) => {
    const n = 2, f = 2 + Math.floor(rnd() * 4), s = w * .8 / n, q = (i, j, k) => L.p((i - n / 2) * s, (j - n / 2) * s, k * 6 - .5);
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) { const top = Math.max(1, f - Math.floor(rnd() * 3)); K.bar(q(i, j, 0), q(i, j, top + .4), .45, { color: RUST, px: 1.1, seg: 4 }); for (let k = 1; k <= top; k++) { if (i < n) K.bar(q(i, j, k), q(i + 1, j, k), .35, { color: 0x7a6a58, seg: 4, px: .9 }); if (j < n) K.bar(q(i, j, k), q(i, j + 1, k), .35, { color: 0x7a6a58, seg: 4, px: .9 }); } }
    for (let k = 1; k < f; k++) if (rnd() < .8) L.box(span(-.1, .1) * w, span(-.1, .1) * w, k * 6 - .3, s * span(1, 2.6), .5, s * span(1, 2.6), { color: pick(GRIME), kind: 5 });
    for (let k = 0; k < 2; k++) L.box(span(-.2, .2) * w, span(-.2, .2) * w, Math.floor(rnd() * f) * 6 + .4, 8, 4, 5, { color: pick(PAINT), kind: 2, win: 1.8 });
    K.beacon(q(0, 0, f + .6), HUE.amber, { size: 1.1, mode: 'flicker' });
  };
  return { shed, hab, works, bones };
}

// ---------- motion, people and effects, shared with the Surface Sprawl ----------

// Lets the builders above draw into another set of shapes S. Lamps turn into small glowing boxes there.

export const onto = (K, S) => Object.assign(Object.create(K), S, {
  beacon: (p, c, { size = .8 } = {}) => S.box(p.x, p.y, p.z, size * .7, size * .7, size * .7, { color: c, glow: 2.6 }), pool() {}, letters: () => 0,
});

// A line through pts, cut into even steps. ride keeps it that many meters over the ground. get(u, o) writes the point
// at the share u into o: x, y, z, yaw (0 faces south, as rotation.y) and slope.

export function path(K, pts, { closed = true, ride = null, n = 160, bend = .5 } = {}) {
  const c = new K.THREE.CatmullRomCurve3(pts, closed, 'catmullrom', bend), q = c.getSpacedPoints(n), yaw = [], step = c.getLength() / n;
  if (ride !== null) for (const p of q) p.y = K.at(p.x, p.z) + ride;
  for (let i = 0; i <= n; i++) { const a = q[closed ? (i + n - 1) % n : Math.max(0, i - 1)], b = q[closed ? (i + 1) % n : Math.min(n, i + 1)], x = b.x - a.x, z = b.z - a.z; yaw.push(Math.hypot(x, z) > step * .5 ? Math.atan2(x, z) : null); }
  const first = yaw.find(v => v !== null) ?? 0;
  for (let i = 0; i <= n; i++) { yaw[i] ??= i ? yaw[i - 1] : first; if (i) while (yaw[i] - yaw[i - 1] > Math.PI) yaw[i] -= K.TAU; if (i) while (yaw[i] - yaw[i - 1] < -Math.PI) yaw[i] += K.TAU; }
  return { L: step * n, get(u, o) {
    const k = Math.min(.99999, closed ? u - Math.floor(u) : Math.max(0, u)) * n, i = Math.floor(k), f = k - i, a = q[i], b = q[i + 1];
    o.x = a.x + (b.x - a.x) * f; o.y = a.y + (b.y - a.y) * f; o.z = a.z + (b.z - a.z) * f; o.yaw = yaw[i] + (yaw[i + 1] - yaw[i]) * f; o.slope = (b.y - a.y) / step;
    return o;
  } };
}

// Sets copy i of an instanced mesh to the place o.

const _m = new Matrix4(), _q = new Quaternion(), _e = new Euler(), _p = new Vector3(), _s = new Vector3(), _d = new Vector3(), _c = new Color(), _w = {};
const YUP = new Vector3(0, 1, 0);
export function pose(mesh, i, o, { s = 1, pitch = 0, roll = 0, lift = 0, tall = s } = {}) {
  mesh.setMatrixAt(i, _m.compose(_p.set(o.x, o.y + lift, o.z), _q.setFromEuler(_e.set(pitch, o.yaw, roll, 'YXZ')), _s.set(s, tall, s)));
}

// The welders at a spot work in turns. The shader below keeps the same clock.

const welding = (t, ph) => { const k = t * .07 + ph; return k - Math.floor(k) < .6; };

// Moving light in three draws. cone is a searchlight, a beam or a gas trail from a point along a direction. disc is a
// spot of light or, with ring 1, a ring of dust on the ground. dot is a lamp in the air. welds are [x, y, z] spots with
// an arc that flickers and sparks that fall slowly.

export function effects(K, { cones = 1, discs = 1, dots = 1, welds = [] }) {
  const { THREE, light, at } = K, look = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide };
  const FADE = 'float far = min(1., pow(9000. / max(-mv.z, 1.), 1.5));';
  const cone = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, .1, 1, 18, 1, true).translate(0, .5, 0), new THREE.ShaderMaterial({
    ...look,
    vertexShader: `varying vec3 vC; varying float vY, vF;
      void main() {
        vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.), mv = viewMatrix * w;
        vec3 a = normalize(instanceMatrix[1].xyz), n = normalize(mat3(instanceMatrix) * vec3(position.x, 0., position.z)), v = normalize(cameraPosition - w.xyz);
        v -= a * dot(v, a) * .98; vF = dot(n, normalize(v)); vY = position.y; float len = length(instanceMatrix[1].xyz); ${FADE} vC = instanceColor * far * smoothstep(.1 * len, .7 * len, -mv.z); gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: 'varying vec3 vC; varying float vY, vF; void main() { float f = abs(vF); gl_FragColor = vec4(vC * f * f * f * pow(1. - vY, 1.6), 1.); }',
  }), cones);
  const flat = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), rings = new THREE.InstancedBufferAttribute(new Float32Array(discs), 1);
  flat.setAttribute('aRing', rings);
  const disc = new THREE.InstancedMesh(flat, new THREE.ShaderMaterial({
    ...look, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8,
    vertexShader: `attribute float aRing; varying vec3 vC; varying vec2 vU; varying float vR;
      void main() { vec4 mv = viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.); ${FADE} vC = instanceColor * far; vU = position.xz; vR = aRing; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec3 vC; varying vec2 vU; varying float vR;
      void main() { float r = length(vU), a = 1. - min(r, 1.), ring = smoothstep(.45, .85, r) * (1. - smoothstep(.85, 1., r)) + .1 * a; gl_FragColor = vec4(vC * mix(a * a * (1. + 2. * a), ring, vR), 1.); }`,
  }), discs);

  // One buffer of points: the lamps first, then an arc, a glow and the sparks of every weld.

  const N = 26, total = dots + welds.length * N, pos = new Float32Array(total * 3), col = new Float32Array(total * 3), vel = new Float32Array(total * 3), mode = new Float32Array(total * 4);
  welds.forEach((w, j) => {
    for (let i = 0; i < N; i++) {
      const k = dots + j * N + i, t = K.rnd() * K.TAU, v = 1 + 3.4 * K.rnd();
      pos.set(w, k * 3); mode.set([i ? i === 1 ? 9 : .3 : 1.6, j * .37 % 1, i > 1 ? 2 : 1, K.rnd()], k * 4);
      col.set(i > 1 ? [1.5, .75, .28] : i ? [.1, .16, .3] : [.9, 1.15, 1.7], k * 3);
      if (i > 1) vel.set([Math.cos(t) * v, K.rnd() * 4.5, Math.sin(t) * v], k * 3);
    }
  });
  const g = new THREE.BufferGeometry(), dyn = (n, a, s) => { const b = new THREE.BufferAttribute(a, s); g.setAttribute(n, b); return b; }, P0 = dyn('position', pos, 3), C0 = dyn('aCol', col, 3), M0 = dyn('aM', mode, 4); dyn('aV', vel, 3);
  const point = new THREE.Points(g, new THREE.ShaderMaterial({
    ...look, uniforms: { uTime: light.uTime, uTall: light.uTall },
    vertexShader: `attribute vec3 aCol, aV; attribute vec4 aM; uniform float uTime, uTall; varying vec3 vC;
      float h1(float x) { return fract(sin(x * 91.7) * 43758.5); }
      void main() {
        vec3 p = position; float k = 1.;
        if (aM.z > .5) k = step(fract(uTime * .07 + aM.y), .6);
        if (aM.z > 1.5) { float a = fract(uTime * .45 + aM.w); p += aV * a * 2.2; p.y -= .81 * a * a * 4.84; k *= (1. - a) * 1.4; }
        else if (aM.z > .5) k *= step(.38, h1(floor(uTime * 22.) + aM.y * 99.)) * (.6 + .8 * h1(floor(uTime * 31.) + aM.y * 7.));
        vec4 mv = viewMatrix * modelMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv;
        float px = aM.x * uTall * projectionMatrix[1][1] * .5 / max(-mv.z, .1), size = clamp(px * 1.8, 2.4, 160.); ${FADE}
        gl_PointSize = size; vC = aCol * k * 2.2 * clamp(px * 1.8 / size, .3, 1.) * far;
      }`,
    fragmentShader: 'varying vec3 vC; void main() { float r = length(gl_PointCoord - .5) * 2., a = max(1. - r, 0.); gl_FragColor = vec4(vC * (a + 1.6 * smoothstep(.62, .9, a)), 1.); }',
  }), );
  for (const m of [cone, disc]) for (let i = 0; i < m.count; i++) { m.setMatrixAt(i, _m.makeScale(0, 0, 0)); m.setColorAt(i, _c.setRGB(0, 0, 0)); }
  for (const m of [cone, disc, point]) { m.frustumCulled = false; m.userData.noShadow = true; m.renderOrder = 3; K.group.add(m); }

  const fx = {
    show(on) { cone.visible = disc.visible = point.visible = on; },
    n: { cone: 0, disc: 0, dot: 0 },
    take(kind, n = 1) { const i = fx.n[kind]; fx.n[kind] += n; return i; },
    cone(i, x, y, z, dx, dy, dz, len, r, R, G, B) { cone.setMatrixAt(i, _m.compose(_p.set(x, y, z), _q.setFromUnitVectors(YUP, _d.set(dx, dy, dz).normalize()), _s.set(r, len, r))); cone.setColorAt(i, _c.setRGB(R, G, B)); },
    disc(i, x, z, r, R, G, B, ring = 0, y = null) {
      const e = Math.min(r * .5, 12), h = y ?? at(x, z);
      if (y === null) _d.set(at(x - e, z) - at(x + e, z), 2 * e, at(x, z - e) - at(x, z + e)).normalize(); else _d.copy(YUP);
      disc.setMatrixAt(i, _m.compose(_p.set(x, h + .45, z), _q.setFromUnitVectors(YUP, _d), _s.set(r, 1, r))); disc.setColorAt(i, _c.setRGB(R, G, B)); rings.array[i] = ring;
    },
    dot(i, x, y, z, size, R, G, B) { pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z; col[i * 3] = R; col[i * 3 + 1] = G; col[i * 3 + 2] = B; mode[i * 4] = size; },

    // A pool that pulses with weld j.

    weld(i, j, t, r) { const [x, , z] = welds[j], k = welding(t, j * .37 % 1) ? .25 + .5 * Math.abs(Math.sin(t * 23 + j) * Math.sin(t * 7.3)) : 0; fx.disc(i, x, z, r, .5 * k, .7 * k, 1.1 * k); },
    flush() { cone.instanceMatrix.needsUpdate = cone.instanceColor.needsUpdate = disc.instanceMatrix.needsUpdate = disc.instanceColor.needsUpdate = rings.needsUpdate = P0.needsUpdate = C0.needsUpdate = M0.needsUpdate = true; },
  };
  return fx;
}

// Hoppers that leave their pads, fly a round and come back. Each has { path, T, rest, ph, s, tint, pad: [x, y, z, r] }:
// T seconds a round, the share rest of it parked. The pad glows white under a parked hopper, ruby while it is
// away and emerald when it comes in.

export function flights(K, fx, list) {
  const mesh = K.copies(S => { const M = onto(K, S); hopper(M, spot(M, 0, 0, 0, 0), 0, 0, 0, { color: 0xa8a49a, trim: 0xb8823a }); }, list.map(() => new Matrix4()), { moving: true });
  const f = list.map((o, i) => { mesh.setColorAt(i, _c.set(o.tint ?? 0xffffff)); return { rest: .25, ph: 0, s: 1.4, ...o, c: fx.take('cone', 2), d: fx.take('disc', 2), l: fx.take('dot', 3) }; });
  const run = (v, a = .16) => (v < a ? v * v / (2 * a) : v > 1 - a ? 1 - a - (1 - v) ** 2 / (2 * a) : v - a / 2) / (1 - a);
  return (t, on = true) => {
    mesh.visible = on;
    if (on) for (let i = 0; i < f.length; i++) {
      const o = f[i], k = t / o.T + o.ph, r = k - Math.floor(k), away = r > o.rest, v = away ? (r - o.rest) / (1 - o.rest) : 0, [px, py, pz, pr] = o.pad;
      o.path.get(run(v), _w);
      const speed = away ? Math.min(1, v / .16, (1 - v) / .16) : 0, high = _w.y - py, near = Math.max(0, 1 - Math.hypot(_w.x - px, _w.z - pz, high) / 90), sx = Math.sin(_w.yaw), cx = Math.cos(_w.yaw), s = o.s;
      pose(mesh, i, _w, { s, pitch: -Math.atan(_w.slope) * .35 * speed });
      const jet = away ? .35 + .65 * near : 0, flow = speed * (1 - near) * .6;
      fx.cone(o.c, _w.x, _w.y + 2.5 * s, _w.z, -sx * .25 * speed, -1, -cx * .25 * speed, 10 * s + 16 * near, 3.2 * s, .5 * jet, .75 * jet, 1.2 * jet);
      fx.cone(o.c + 1, _w.x - sx * 8 * s, _w.y + 5 * s, _w.z - cx * 8 * s, -sx, -_w.slope * .8 + .05, -cx, 40 + 150 * speed, 3 + 3 * s, .3 * flow, .42 * flow, .6 * flow);
      const kick = away ? Math.max(0, 1 - high / 55) * near : 0, puff = v < .5 ? Math.min(1, v * 9) : .75;
      fx.disc(o.d, px, pz, pr * (.7 + 1.5 * puff), .8 * kick, .74 * kick, .62 * kick, 1, py + .1);
      const back = v > .72 ? 1 : 0, blink = back ? .6 + .4 * Math.sin(t * 7) : .7;
      if (!away) fx.disc(o.d + 1, px, pz, pr * 1.02, .4, .37, .3, 1, py + .05); else fx.disc(o.d + 1, px, pz, pr * 1.02, (back ? .06 : .55) * blink, (back ? .55 : .05) * blink, (back ? .25 : .09) * blink, 1, py + .05);
      const on = t * .8 + i * .37, b = on - Math.floor(on) < .3 ? 1 : .12;
      for (const e of [-1, 1]) fx.dot(o.l + (e + 1) / 2, _w.x + cx * 7 * s * e, _w.y + 7.4 * s, _w.z - sx * 7 * s * e, 1.5, e < 0 ? .2 * b : b, e < 0 ? b : .1 * b, e < 0 ? .5 * b : .2 * b);
      fx.dot(o.l + 2, _w.x - sx * 9 * s, _w.y + 5 * s, _w.z - cx * 9 * s, 2.6 * s, .35 * jet, .6 * jet, 1.1 * jet);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
}

// People in suits, one draw for a whole landmark, drawn within dist meters of the camera. add puts one at the point p
// and returns its number; sway lets it shift its weight. Call build once, then update every frame.

export function crowd(K, { dist = 800 } = {}) {
  const who = [];
  let mesh = null;
  const moving = [];
  return {
    add(p, yaw = K.rnd() * K.TAU, { color = 0xd8d2c4, s = 1.15, sway = 0 } = {}) { who.push({ x: p.x, y: p.y, z: p.z, yaw: -yaw, color, s, sway, ph: K.rnd() * 9 }); return who.length - 1; },
    build() {
      const { HUE } = K, W = 0xe8e6e0, D = 0x54565a;
      mesh = K.copies(S => {
        for (const e of [-1, 1]) { S.box(e * .19, .12, 0, .25, .78, .28, { color: W, glow: .14 }); S.box(e * .19, 0, .06, .28, .16, .46, { color: D }); S.beam(new Vector3(e * .4, 1.5, 0), new Vector3(e * .5, .95, .2), .19, .19, { color: W, glow: .14 }); }
        S.box(0, .85, 0, .62, .72, .38, { color: W, glow: .14 }); S.box(0, .86, -.34, .5, .74, .32, { color: D }); S.box(0, .84, 0, .66, .1, .42, { color: D });
        S.add(new K.THREE.IcosahedronGeometry(.29, 1), { color: W, glow: .14, gloss: .5, at: [0, 1.8, 0] }); S.box(0, 1.7, .2, .36, .22, .13, { color: HUE.amber, glow: .9 }); S.box(.2, 1.32, .2, .1, .1, .06, { color: HUE.white, glow: 2.4 });
      }, who.map(() => new Matrix4()), { moving: true });
      who.forEach((o, i) => { pose(mesh, i, o, { s: o.s }); mesh.setColorAt(i, _c.set(o.color)); if (o.sway) moving.push(i); });
      return mesh;
    },
    update(t, cam) {
      mesh.visible = who.some(o => (o.x - cam.position.x) ** 2 + (o.y - cam.position.y) ** 2 + (o.z - cam.position.z) ** 2 < dist * dist);
      if (!mesh.visible) return false;
      for (const i of moving) { const o = who[i]; _w.x = o.x; _w.y = o.y; _w.z = o.z; _w.yaw = o.yaw + Math.sin(t * .5 + o.ph) * .5 * o.sway; pose(mesh, i, _w, { s: o.s, roll: Math.sin(t * 1.1 + o.ph) * .05 * o.sway }); }
      mesh.instanceMatrix.needsUpdate = true;
      return true;
    },
    set(i, o, look) { pose(mesh, i, o, look); },
  };
}

// A flatbed crawler with a container, its front to the south.

export const truck = S => {
  S.box(0, .9, -1, 3, .6, 10.4, { color: 0x4a4b4d }); S.box(0, 1.5, -2, 2.7, 2.7, 7.6, { color: 0xffffff, kind: 2 }); S.box(0, 1.5, 3.2, 2.9, 2.5, 2.4, { color: 0xd8d4c8, kind: 2 });
  S.box(0, 2.6, 4.3, 2.5, .9, .3, { color: 0xffd9a0, glow: 1.4 }); for (const e of [-1, 1]) { S.box(e * 1.1, 1.3, 4.45, .5, .4, .2, { color: 0xfff2dc, glow: 4 }); S.box(e * 1.2, 1.2, -6.3, .4, .3, .2, { color: 0xff2a1a, glow: 2.4 }); for (const z of [-5, -3.4, 2.8]) S.bar(new Vector3(e * 1.1, .7, z), new Vector3(e * 1.75, .7, z), .72, { color: 0x1b1b1c, seg: 8, open: false }); }
  S.box(0, 4.1, 3.2, 1.6, .25, .4, { color: 0xffa64a, glow: 2.4 });
};

// Lifts: loads on ropes under gantries and crane jibs. lift(i, x, y, z, yaw, top) hangs load i at y under a trolley at top.

export function hoists(K, n, colors) {
  const blank = () => Array.from({ length: n }, () => new Matrix4());
  const load = K.copies(S => { S.box(0, 0, 0, 2.6, 2.7, 12.2, { color: 0xffffff, kind: 2 }); for (const z of [-5.6, -2, 2, 5.6]) S.box(0, -.05, z, 2.75, 2.8, .3, { color: 0x8a8a8a }); S.box(0, 2.9, 0, 2, .6, 9, { color: 0xffc23a }); for (const e of [-1, 1]) S.box(0, 3.5, e * 3.6, .6, .8, .6, { color: 0xff3a22, glow: 2 }); }, blank(), { moving: true });
  const rope = K.copies(S => { for (const e of [-1, 1]) for (const z of [-3.6, 3.6]) S.box(e * .7, 0, z, .16, 1, .16, { color: 0x3a3a3c }); S.box(0, .95, 0, 5, .1, 9.4, { color: K.HUE.hazard, kind: 7 }); S.box(0, .93, 0, 2.4, .02, 4, { color: 0xfff0d0, glow: 3 }); }, blank(), { moving: true });
  for (let i = 0; i < n; i++) load.setColorAt(i, _c.set(colors[i % colors.length]));
  return {
    show(d) { load.visible = d < 1600; rope.visible = d < 560; },
    lift(i, x, y, z, yaw, top) { _w.x = x; _w.y = y; _w.z = z; _w.yaw = yaw; pose(load, i, _w); pose(rope, i, _w, { lift: 3.4, tall: top - y - 3.4 }); },
    flush() { load.instanceMatrix.needsUpdate = rope.instanceMatrix.needsUpdate = true; },
  };
}

// The load's round under a gantry from share 0 to 1: down, a wait, up, across and back. Returns [across, height].

const _h = [0, 0];
export function hoistCycle(k) {
  const s = x => x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x), dip = c => 1 - s((k - c + .13) / .08) + s((k - c - .05) / .08);
  _h[0] = s((k - .3) / .2) - s((k - .8) / .2); _h[1] = Math.min(dip(.16), dip(.66));
  return _h;
}

// Slewing crane jibs, 100 m from the mast to the tip at scale 1, drawn along +z.

export const jib = S => {
  const p = (y, z) => new Vector3(0, y, z);
  S.lattice(p(0, -28), p(3, 100), { w: 4, r: .42, color: 0xd09a24 }); S.bar(p(14, 0), p(3, 96), .22, { seg: 4 }); S.bar(p(14, 0), p(0, -26), .22, { seg: 4 }); S.lattice(p(-2, 0), p(14, 0), { w: 3, r: .4, color: 0xd09a24 });
  S.box(0, -7, -25, 6, 7, 7, { color: SOOT, kind: 2 }); S.box(3.4, -3, 2, 3.4, 3.6, 4.4, { color: 0xd09a24, win: 1.6 }); S.box(3.4, -2, 4.3, 2.8, 1.8, .2, { color: 0xffd9a0, glow: 1.6 });
  S.box(0, 4.4, 99, 1.6, 1.6, 1.6, { color: 0xff2a44, glow: 3 }); S.box(0, 14.4, 0, 1.6, 1.6, 1.6, { color: 0xff2a44, glow: 3 }); for (const z of [30, 60, 90]) S.box(0, -1.6 + z * .03, z, .9, .5, 2, { color: 0xfff0d0, glow: 2.6 });
};

// ---------- the crater ----------

const CAGE = 26, D2R = Math.PI / 180;
const SUITS = [0xd8d2c4, 0xc98a4a, 0x7fa0ac, 0xe6e0d2, 0xb84a3a, 0x6f7d5a, 0x9a8ab8];

// Eight wall paintings on one sheet: bold bands, suns, teeth and eyes over near black. INVENTED.

function murals() {
  const cv = document.createElement('canvas'), g = cv.getContext('2d'), hex = c => '#' + c.toString(16).padStart(6, '0'), C = 256;
  cv.width = C * 4; cv.height = C * 2;
  for (let i = 0; i < 8; i++) {
    const c = k => hex(NEON[(i + k) % NEON.length]);
    g.save(); g.translate(i % 4 * C, Math.floor(i / 4) * C); g.beginPath(); g.rect(0, 0, C, C); g.clip();
    g.fillStyle = '#17131f'; g.fillRect(0, 0, C, C); g.lineWidth = 15;
    for (let k = 0; k < 5; k++) { g.strokeStyle = c(k); g.beginPath(); if (i % 4 === 0) g.arc(128, 268, 50 + k * 34, Math.PI, 0); else if (i % 4 === 1) { g.moveTo(-10, 90 + k * 34); for (let x = 0; x <= 8; x++) g.lineTo(x * 34, 90 + k * 34 + (x % 2 ? -38 : 0)); } else if (i % 4 === 2) { g.moveTo(k * 56 - 20, C); g.bezierCurveTo(k * 56 + 70, 170, k * 56 - 80, 100, k * 56 + 30, 0); } else g.arc(128, 160, 14 + k * 24, k, k + 4.4); g.stroke(); }
    g.fillStyle = c(2); g.beginPath(); g.arc(128, 170, 30, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(136, 162, 9, 0, 7); g.fill();
    for (let k = 0; k < 9; k++) { g.fillStyle = c(k + 1); g.fillRect(16 + k * 26, 226, 15, 12 + k * 7 % 18); }
    g.restore();
  }
  const t = new CanvasTexture(cv); t.colorSpace = SRGBColorSpace; t.anisotropy = 4;
  return t;
}

// Every sign with a back plate gets a rear side: a frame, ribs, a brace, cables to the ground and a dim work lamp.
// Returns a kit whose letters() adds it to the shapes S.

function backed(K, S) {
  const { V, HUE } = K;
  return Object.assign(Object.create(K), {
    letters(text, o = {}) {
      const w = K.letters(text, o), { at: p, yaw = 0, size = 2, back = null, mode = 'plain', flat = false } = o;
      if (back === null || flat || mode === 'holo') return w;
      const W = w + size * .8, h = size * 1.8, y0 = p.y - size * .9, f = [-Math.sin(yaw), Math.cos(yaw)], r = [Math.cos(yaw), Math.sin(yaw)], q = (a, b, y) => new V(p.x + r[0] * a - f[0] * b, y0 + y, p.z + r[1] * a - f[1] * b), n = Math.max(2, Math.round(W / 4)), rust = { color: 0x7a5a44, glow: .07 };
      S.beam(q(-W / 2 + .1, .3, h / 2 - .02), q(W / 2 - .1, .3, h / 2 + .02), .12, h * .9, { color: 0x4a4138, glow: .1, kind: 2 });
      for (const y of [.12, h - .12]) S.beam(q(-W / 2, .5, y), q(W / 2, .5, y), .34, .3, rust);
      for (let i = 0; i <= n; i++) S.beam(q((i / n - .5) * W, .5, 0), q((i / n - .5) * W, .5, h), .26, .3, rust);
      for (let i = 0; i < n; i++) S.beam(q((i / n - .5) * W, .56, i % 2 ? .1 : h - .1), q(((i + 1) / n - .5) * W, .56, i % 2 ? h - .1 : .1), .14, .16, rust);
      S.beam(q(0, .4, h), q(0, 1.7, h + .5), .12, .12, rust); S.box(...q(0, 1.7, h + .3).toArray(), Math.min(2.4, W * .4), .22, .4, { yaw, color: 0xffc27a, glow: 1.5 }); S.beam(q(-W * .28, .39, h * .72), q(W * .28, .39, h * .72), .06, h * .42, { color: 0xffb060, glow: .16 });
      return w;
    },
  });
}

export default async function build(base) {
  const wood = base.near(1100), K = backed(base, wood);
  const { THREE, V, HUE, P, at, rnd, lerp, ring, TAU, face } = K, [X, Z] = K.center;
  const pick = a => a[Math.floor(rnd() * a.length)], span = (a, b) => a + (b - a) * rnd(), up = (p, h) => new V(p.x, p.y + h, p.z);
  const near = K.near(2000);

  const { shed, hab, works, bones } = pieces(K);

  // Detail that shows only near one place: fill builds it, dist is how far from p it still shows. welds, flying and
  // turning collect what moves; the effects are made at the end, when all of it is known.

  const gates = [], detail = (p, dist, fill) => { const m = K.part(fill); gates.push([m, p.clone(), dist]); return m; };
  const people = crowd(K), welds = [], weldAt = p => welds.push([p.x, p.y, p.z]), flying = [], turning = [], beams = [], lifting = [], rolling = [];

  // B gives the point at a bearing (degrees clockwise from north) and a distance from the crater's middle.

  const B = (deg, r) => [X + Math.sin(deg * D2R) * r, Z - Math.cos(deg * D2R) * r];
  const string = (q, n, size = .9, c = pick(NEON)) => { for (let i = 1; i < n; i++) K.beacon(up(q(i / n), -.5), rnd() < .7 ? c : pick(NEON), { size, mode: rnd() < .12 ? 'flicker' : 'steady' }); };
  const taken = [], keep = (x, z, r) => taken.push([x, z, r]);

  const CLUB = B(165, 90), WEB = B(302, 560), PORT = B(84, 575), VORONIN = B(203, 640), STORM = B(254, 855);
  keep(...CLUB, 215); keep(...WEB, 335); keep(...VORONIN, 205); keep(...STORM, 100);
  const pl = spot(K, ...PORT, face(X - PORT[0], Z - PORT[1]));
  for (const a of [-140, 0, 140]) for (const b of [-110, 90]) { const q = pl.p(a, b); keep(q.x, q.z, 125); }

  // ---------- the club: a flared carapace under a broken lattice dome ----------

  {
    const yaw = face(.55, .83), L = spot(K, ...CLUB, yaw), N = 14, A = 150, D = 108, pos = [[], []], shell = (t, k, h) => L.p(Math.cos(t) * A * k, Math.sin(t) * D * k, h);

    // The podium leans outward to a jagged rim. Some of its facets are neon panels.

    const horn = i => i % 7 === 3 || i % 7 === 5 ? 1.2 : 1, lv = [[.86, 0], [.9, 26], [1, 58]];
    const vert = (i, j) => shell((i + (j % 2) * .5) / N * TAU, lv[j][0] * (j === 2 ? horn(i % N) : 1), lv[j][1] + (j === 2 ? (horn(i % N) - 1) * 70 : 0));
    const tri = (a, b, c, o) => K.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c], 3)), o);

    // A neon facet: a dark tray, four panes of unequal brightness between proud mullions. Some hold a mural instead.

    const mural = { pos: [], uv: [] };
    let painted = 0;
    const facet = (t, m, out, s, art) => {
      const at = (v, k, d) => m.clone().lerp(v, k).addScaledVector(out, d), q = t.map(v => at(v, s, 1.5)), c = pick(NEON), e = q.map((v, i) => v.clone().add(q[(i + 1) % 3]).multiplyScalar(.5));
      tri(...t.map(v => at(v, s + .1, .7)), { color: 0x17181c, gloss: .5 });
      if (art) { const cell = painted % 8, u0 = (cell % 4) / 4, v0 = Math.floor(cell / 4) / 2; mural.pos.push(...q.flatMap(v => v.toArray())); mural.uv.push(u0 + .01, v0 + .02, u0 + .24, v0 + .02, u0 + .125, v0 + .48); }
      else for (const p of [[q[0], e[0], e[2]], [e[0], q[1], e[1]], [e[2], e[1], q[2]], [e[0], e[1], e[2]]]) { const o = p[0].clone().add(p[1]).add(p[2]).divideScalar(3); tri(...p.map(v => o.clone().lerp(v, .9)), { color: c, glow: rnd() < .15 ? .12 : span(.25, .85) }); }
      for (let i = 0; i < 3; i++) K.beam(at(t[i], s + .1, 2), at(t[(i + 1) % 3], s + .1, 2), 1.1, 1.1, { color: 0x8d949c, gloss: .6 });
    };
    for (let j = 0; j < 2; j++) for (let i = 0; i < N; i++) {
      const a = vert(i, j), b = vert(i + 1, j), c = vert(i, j + 1), d = vert(i + 1, j + 1), quad = j ? [[a, b, d], [a, d, c]] : [[a, b, c], [b, d, c]];
      for (const t of quad) {
        tri(...t, { color: pick([0x565b62, 0x484c53, 0x6a6e74]), kind: 2, gloss: .45 });
        if (rnd() < (j ? .9 : .6)) {
          const m = t[0].clone().add(t[1]).add(t[2]).divideScalar(3), out = new V(m.x - L.x, -10, m.z - L.z).normalize().multiplyScalar(.7), s = span(.5, .8);
          facet(t, m, out, s, j && ++painted % 3 === 0);
        }
      }
    }
    for (let i = 0; i < N; i++) K.beam(vert(i, 2), vert(i + 1, 2), 4, 4, { color: 0xaab0b6, glow: .16 });
    {
      const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(mural.pos, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(mural.uv, 2));
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: murals(), side: THREE.DoubleSide })); m.userData.noShadow = true; K.group.add(m);
    }

    // Two decks run round the wall: people queue for air on the lower one and look out from the upper one. A lattice
    // skirt stands under them, and round openings with proud rims look into the works behind.

    for (const [k, h, w] of [[.955, 27.5, 8], [.945, 13, 7]]) for (let i = 0; i < 48; i++) {
      const t0 = i / 48 * TAU, t1 = (i + 1.04) / 48 * TAU, a = shell(t0, k, h), b = shell(t1, k, h), o = k + w / 2 / 130, lip = (t, y) => shell(t, o, h + y);
      if (h < 20 && Math.abs(t0 - Math.PI / 2 - .12) < .2) continue;
      K.beam(a, b, w, .7, { color: 0x5c6167, kind: 2 }); K.beam(lip(t0, -.3), lip(t1, -.3), .5, 1, { color: i % 6 ? HUE.amber : NEON[1], glow: i % 5 === 2 ? .15 : .9 });
      for (const y of [1.3, 2.2]) near.bar(lip(t0, y), lip(t1, y), .1, { color: HUE.rib, seg: 4 }); near.bar(lip(t0, 0), lip(t0, 2.2), .12, { color: HUE.rib, seg: 4 });
      if (h > 20 && i % 3 === 0) K.beam(shell(t0, .9, h - 9), lip(t0, -.6), .8, 1.4, { color: 0x3c4046 });
      if (rnd() < .62) people.add(shell(t0, k + span(-.01, .015), h + .4), rnd() * TAU, { color: pick(SUITS), sway: 1 });
    }
    for (let i = 0; i < 56; i++) { const t = i / 56 * TAU, u = (i + 1) / 56 * TAU; if (Math.abs(t - Math.PI / 2 - .12) < .2) continue; for (const [a, b] of [[t, u], [u, t]]) K.bar(shell(a, .985, -1), shell(b, .95, 12.6), .4, { color: 0x9a9fa4, seg: 4, px: .8 }); K.beam(shell(t, .9, 5), shell(t + .08, .9, 5), 1, 2.2, { color: HUE.amber, glow: span(.3, 1.1) }); }
    for (let i = 0; i < 20; i++) {
      await K.rest();
      const t = (i + .5) / 20 * TAU, c = shell(t, .935, 20.4), yaw = face(Math.cos(t) * D * L.r.x + Math.sin(t) * A * L.f.x, Math.cos(t) * D * L.r.z + Math.sin(t) * A * L.f.z), put = (g, o, d = 0) => K.add(g.rotateY(-yaw), { ...o, at: c.clone().add(new V(-Math.sin(yaw) * d, 0, Math.cos(yaw) * d)) });
      put(new THREE.TorusGeometry(4.6, .8, 6, 22), { color: HUE.rib, gloss: .5 }); put(new THREE.CircleGeometry(4.4, 22), { color: 0xff9a4a, glow: i % 4 ? .28 : .9 }, -.3); for (const e of [0, 1]) put(new THREE.BoxGeometry(e ? 8.6 : .5, e ? .5 : 8.6, .5), { color: SOOT }, .1);
      put(new THREE.CylinderGeometry(1.6, 1.6, .7, 12).rotateX(Math.PI / 2), { color: 0x2a2c30, gloss: .6 }, .2);
    }

    // The floor inside: a honeycomb of light tiles, with booths and a tower of screens.

    L.drum(0, 0, 51, 60, 100, 4, { color: SOOT, seg: 28 });
    const tile = 6.4, tiles = [];
    for (let i = -14; i <= 14; i++) for (let j = -12; j <= 12; j++) {
      const a = (i + (j % 2) * .5) * tile * 1.76, b = j * tile * 1.52, r = Math.hypot(a / A, b / D);
      if (r > .9) continue;
      const g = new THREE.CircleGeometry(tile * .9, 6).rotateX(-Math.PI / 2).rotateY(-yaw).translate(...L.p(a, b, 55.6)).toNonIndexed(), n = g.attributes.position.count, v = [r, rnd(), Math.atan2(b, a), rnd()];
      g.setAttribute('aT', new THREE.Float32BufferAttribute(Array.from({ length: n * 4 }, (_, k) => v[k % 4]), 4)); tiles.push(g);
    }

    // The floor is lit from below. A slow wave of color runs outward and every tile jumps with the beat.

    {
      const m = new THREE.Mesh(mergeGeometries(tiles), new THREE.ShaderMaterial({
        uniforms: { uTime: K.light.uTime }, side: THREE.DoubleSide,
        vertexShader: 'attribute vec4 aT; varying vec4 vT; void main() { vT = aT; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: `uniform float uTime; varying vec4 vT;
          void main() {
            float beat = pow(1. - fract(uTime * 2.), 3.), bar = floor(uTime * .5), wave = .5 + .5 * sin(vT.x * 9. - uTime * 1.5 + sin(vT.z * 3. + uTime * .3));
            float jump = step(.72, fract(vT.y * 7.3 + bar * .381)) * beat, s = fract(uTime * .02 + vT.x * .25 + .04 * vT.w);
            vec3 hot = mix(vec3(1., .22, .03), vec3(1., .5, .08), vT.w), cool = .5 + .5 * cos(6.2832 * (s + vec3(0., .33, .67)));
            gl_FragColor = vec4(mix(hot, cool, .06 + .4 * wave * step(.66, vT.y)) * (.06 + .5 * wave * wave * (1.1 - vT.x) + 1.1 * jump), 1.);
          }`,
      }));
      m.userData.noShadow = true; K.group.add(m);
    }
    ring(30, (t, i) => { const r = span(.42, .84), q = L.turn(Math.cos(t) * A * r, Math.sin(t) * D * r, -t), h = span(6, 20); q.box(0, 0, 55, span(9, 16), h, span(7, 12), { color: pick(PAINT), kind: 2, win: 2, glow: .12 }); q.box(0, 0, 55.2 + h, 8, .5, 6, { color: pick(NEON), glow: 1.4 }); });
    L.drum(0, 0, 55, 11, 8, 6, { color: SOOT, seg: 10 }); L.drum(0, 0, 61, 4, 3, 44, { color: HUE.iron, seg: 8 });
    ring(5, (t, i) => { const q = L.p(Math.cos(t) * 7, Math.sin(t) * 7, 70 + i * 6); K.letters(['BREACH', 'LOUD', 'AIR', 'DANCE', 'BREACH'][i], { at: q, yaw: face(q.x - L.x, q.z - L.z), size: 4, mode: 'holo', color: NEON[i], back: NEON[i] }); });

    // White ribs cross both ways up to a hoop, and a small lattice dome stands on the hoop. A quarter of it is gone:
    // the ribs end in the air there.

    const M = 24, dome = (i, u) => { const t = i / M * TAU, k = u < 1 ? lerp(.98, .46, u) : .46 * Math.cos((u - 1) * Math.PI / 2 * .97), h = u < 1 ? 60 + 40 * Math.sin(u * Math.PI / 2 * .9) : 99.5 + 50 * Math.sin((u - 1) * Math.PI / 2); return shell(t, k, h); };
    const gone = (i, u) => { const t = ((i % M) + M) % M; return u > .3 + .2 * Math.abs(t - 10.6) && Math.abs(t - 10.6) < 5.4; };
    for (let i = 0; i < M; i++) for (const s of [-1, 1]) for (let k = 0; k < 10; k++) {
      const u0 = k / 5, u1 = (k + 1) / 5, i0 = i + s * u0 * 1.6, i1 = i + s * u1 * 1.6;
      if (gone(i0, u1)) { if (!gone(i0, u0)) { const a = dome(i0, u0), b = dome(i1, u0 + .1).add(new V(span(-3, 3), span(-5, 2), span(-3, 3))); K.bar(a, b, .9, { color: HUE.rib, seg: 5, px: 1 }); K.beacon(b, HUE.amber, { size: 1, mode: 'flicker' }); } break; }
      K.bar(dome(i0, u0), dome(i1, u1), u0 < 1 ? 1.7 : 1.1, { color: 0xaab0b6, glow: .16, seg: 5, px: 1.3 });
    }
    for (const u of [.36, 1, 1.5]) for (let i = 0; i < M; i++) if (!gone(i, u)) K.bar(dome(i, u), dome(i + 1, u), u === 1 ? 2.6 : 1, { color: 0xaab0b6, glow: .16, seg: 6, px: 1.1 });

    // Loose glass still sits in a few of the frames.

    for (let i = 0; i < M; i++) for (const u of [.36, .7, 1.1]) if (!gone(i, u + .3) && rnd() < .3) { const a = dome(i + .1, u), b = dome(i + .9, u), c = dome(i + .5, u + .28); tri(a, b, c, { color: 0x9fc4c8, glow: .25, gloss: .9 }); }

    // The front: a round sign on a pylon, hanging banners, a stair of light and a queue rail.

    const F = 118, s0 = L.p(22, F, 84);
    L.box(22, F - 5, 0, 13, 72, 11, { color: 0x3c4046, kind: 2, win: .6 }); for (const s of [-1, 1]) for (const e of [-1, 1]) L.box(22 + s * 6.7, F - 5 + e * 5.7, 0, 1.2, 73, 1.2, { color: HUE.rib, gloss: .5 }); for (let h = 8; h < 70; h += 8.4) L.box(22, F - 5, h, 14, .7, 12, { color: 0x8d949c });
    await K.rest();
    L.box(22, F + .7, 30, 11, 11, .5, { color: 0xc6ff3a, glow: .7 }); L.box(22, F + .8, 41.6, 11, 4, .5, { color: 0xffd23a, glow: .7 }); L.box(29, F - 5, 50, .5, 18, 9, { color: 0x3a8cff, glow: .7 }); K.letters('AIR', { at: L.p(22, F + 1.1, 35.5), yaw, size: 5, mode: 'lit', color: 0x16220a, glow: 0 });
    K.bar(L.p(22, F - 3, 84), L.p(22, F + .6, 84), 17, { color: 0xe8e4dc, glow: .22, seg: 36, open: false });
    K.bar(L.p(22, F - 2, 84), L.p(22, F + 1.1, 84), 15, { color: 0xf01e50, glow: .75, seg: 36, open: false });
    K.letters('B', { at: L.p(22, F + 1.3, 84), yaw, size: 17, mode: 'lit', color: 0xffffff, glow: 1.4 });
    K.bar(L.p(48, F - 14, 96), L.p(48, F - 11, 96), 9, { color: 0xffd23a, glow: .65, seg: 28, open: false });
    K.letters('O2', { at: L.p(48, F - 10.8, 96), yaw, size: 7, mode: 'lit', color: 0x401008, glow: .4 });
    K.bar(L.p(48, F - 14, 20), L.p(48, F - 14, 88), .7);
    {
      const w = K.letters('BREACH', { at: L.p(-46, F - 2, 45), yaw, size: 13, mode: 'lit', color: 0x3affe0, glow: 1.25, back: 0x14161a }) / 2 + 6, n = 44, run = (k, W, H) => { let s = k * 4 * (W + H); if (s < 2 * W) return [s - W, H]; s -= 2 * W; if (s < 2 * H) return [W, H - s]; s -= 2 * H; if (s < 2 * W) return [W - s, -H]; return [-W, s - 2 * W - H]; };
      L.box(-46, F - 3.2, 34, w * 2 + 3, 22, 1.4, { color: 0x22242a, gloss: .5 }); for (const h of [33.4, 55.6]) L.box(-46, F - 2.6, h, w * 2 + 4, 1.2, 2.4, { color: HUE.rib, gloss: .5 }); for (const s of [-1, 1]) K.lattice(L.p(-46 + s * w * .8, F - 5, 34), L.p(-46 + s * w * .7, F - 16, 27), { w: 1.6, r: .25, color: 0x8d949c });
      for (let i = 0; i < n; i++) { const [a, h] = run(i / n, w, 10.2); K.beacon(L.p(-46 + a, F - 1.6, 45 + h), i % 2 ? 0xffe2b0 : 0xff5a9a, { size: 1.1, mode: 'chase', phase: (i % 11) / 11, rate: .9 }); }
      for (let i = 0; i < 26; i++) { const k = i / 26, a = k < .3 ? -1 : k < .7 ? (k - .3) / .2 - 1 : 1, h = k < .3 ? k / .3 : k < .7 ? 1 : (1 - k) / .3; K.beacon(L.p(-14 + a * 13.4, F + 18.6, 1.5 + h * 13.8), 0xffd9a0, { size: 1, mode: 'chase', phase: (i % 13) / 13, rate: 1 }); }
    }
    for (const [a, txt, c] of [[-92, 'OPEN', 0], [-14, 'BAR', 2], [70, 'LOUD', 3]]) { [...txt].forEach((ch, i) => K.letters(ch, { at: L.p(a, F - 15 + (a > 0 ? -4 : 0), 48 - i * 7.6), yaw, size: 5.6, mode: 'lit', color: NEON[c], glow: 2.4 })); L.box(a, F - 16.2 + (a > 0 ? -4 : 0), 48 - txt.length * 7.6 + 2.6, 8, txt.length * 7.6 + 2, .9, { color: 0x1a1b20 }); K.bar(L.p(a - 4.6, F - 16.2, 0), L.p(a - 4.6, F - 16.2, 54), .35); }
    L.box(-14, F + 4, -1, 40, 21, 26, { color: 0x3c4046, kind: 2, win: 1 }); L.box(-14, F + 16.2, .5, 23, 12.6, 2, { color: 0x5a2f1c, glow: .5 }); L.box(-14, F + 17.4, .5, 9, 10, .4, { color: 0xffb060, glow: 1.2 });
    for (const a of [-10, -5.2, 5.2, 10]) L.box(-14 + a, F + 17.6, .5, .7, 12.4, .8, { color: 0x2a2c30 }); for (const s of [-1, 1]) L.box(-14 + s * 7.6, F + 17.5, 3, 3, 6, .3, { color: s > 0 ? NEON[4] : NEON[1], glow: .8 });
    L.box(-14, F + 21, 14, 34, .9, 10, { color: 0x2a2c30 }); L.box(-14, F + 21, 13.6, 30, .4, 7, { color: 0xffd9a0, glow: 1 }); L.box(-14, F + 4, 20.2, 42, 1.4, 28, { color: 0x8d949c }); for (const [a, b, w, h, d] of [[-9, -4, 9, 3.4, 7], [7, -5, 6, 5, 6], [10, 5, 8, 2.4, 5], [-10, 7, 7, 2, 6]]) { L.box(-14 + a, F + 4 + b, 21.4, w, h, d, { color: 0x565b62, kind: 2 }); L.box(-14 + a, F + 4 + b, 21.4 + h, w * .7, .3, d * .7, { color: a > 0 ? 0xff7a1e : 0x28e0c8, glow: .6 }); } K.beam(L.p(-24, F + 1, 22.6), L.p(-4, F + 9, 22.6), 1.2, 1.2, { color: 0xc85f2c }); K.beam(L.p(-30, F + 10, 22), L.p(4, F + 10, 22), .8, .8, { color: 0x8d949c }); for (let i = 0; i < 4; i++) L.box(-14, F + 24 + i * 1.6, -.5, 27 + i * 2, 1.7 - i * .4, 1.8, { color: 0x6a6e74, kind: 2 });
    for (const s of [-1, 1]) { L.box(-14 + s * 13, F + 34, -.5, 1, 2, 34, { color: 0xff2f7a, glow: 1.1 }); L.box(-14 + s * 15.2, F + 18, 0, 1.4, 17, 1.2, { color: 0xff2f7a, glow: 1.1 }); }

    // The queue folds twice between the ropes. Two of the door's staff stand apart from it.

    for (let i = 0; i < 38; i++) { const row = Math.floor(i / 13), k = i % 13, a = (row % 2 ? 6 - k : k - 6) * 1.55; people.add(L.p(-14 + a + span(-.3, .3), F + 34 + row * 4 + span(-.4, .4)), yaw + Math.PI + span(-.6, .6), { color: pick(SUITS), sway: 1.4 }); }
    for (const a of [-20.5, -7.5]) people.add(L.p(a, F + 30, .2), yaw, { color: 0x3a3c44, s: 1.5, sway: .5 });
    for (let r = 0; r < 4; r++) for (let k = 0; k < 6; k++) { const q = L.p(-14 + (k - 2.5) * 4.2, F + 32 + r * 4); near.box(q.x, q.y - .2, q.z, .25, 1.6, .25, { color: 0xd8c27a, glow: .2 }); if (k < 5) near.bar(up(q, 1.2), up(L.p(-14 + (k - 1.5) * 4.2, F + 32 + r * 4), 1.2), .07, { color: 0xc02a4a, glow: .5, seg: 4 }); }
    for (let i = 0; i < 6; i++) beams.push({ p: L.p(Math.cos(i * 1.05) * 26, Math.sin(i * 1.05) * 20, 58), c: rgb(NEON[i]), a: L.f.clone().multiplyScalar(.28).addScaledVector(L.r, -.62), ph: i * 1.7 });
    K.crew(...CLUB, 120, { y: L.y + 58, H: 70, n: 4 });

    // Food stalls and air sellers ring the plaza.

    ring(26, (t, i) => {
      if (Math.abs(t - Math.PI / 2 - .1) < .42) return;
      const Q = L.turn(Math.cos(t) * span(182, 206), Math.sin(t) * span(146, 172), Math.PI / 2 - t + Math.PI), c = pick(NEON);
      Q.box(0, 0, -.5, span(7, 13), span(4, 6), 6, { color: pick(PAINT), kind: 2, win: 1.3 }); Q.box(0, 3.4, 1.2, 6, 2, .5, { color: 0xffc98a, glow: 1.2 }); near.box(...Q.p(0, 4.2, .4).toArray(), 6.4, .9, 1, { color: 0x6a5a48, yaw: Q.yaw }); for (let k = 0; k < 6; k++) near.box(...Q.p(-2.5 + k, 4.2, 1.3).toArray(), .5, span(.3, .8), .5, { color: pick(PAINT), glow: .3, yaw: Q.yaw }); people.add(Q.p(span(-2, 2), 6.2), Q.yaw + Math.PI, { color: pick(SUITS), sway: 1 }); if (i % 2) people.add(Q.p(span(-3, 3), 8), rnd() * TAU, { color: pick(SUITS), sway: .6 }); K.beam(Q.p(0, 3.2, 5), Q.p(0, 7.4, 3.7), 9, .25, { color: c, glow: .9 });
      if (i % 3 === 0) K.letters(pick(['NOODLE', 'AIR', 'SUITS', 'PAWN', 'TEA', 'LUCK', 'DATA', 'RIDES']), { at: Q.p(0, 3.2, 8.4), yaw: Q.yaw, size: 3.4, mode: 'lit', color: c, back: 0x17181b });
      if (i % 2) { const q = Q.p(0, 10); K.pool(q.x, q.z, 26, .7, rgb(c)); }
    });

    // Two thin spires hold its signal and its warning lamps.

    for (const [a, b, h] of [[-190, -40, 230], [172, -60, 190]]) {
      const f = L.p(a, b), m = [0, .35, .7, 1].map(k => P(f.x, h * k, f.z));
      K.lattice(m[0], m[1], { w: 7, r: .5, sides: 4, px: 1.4 }); K.lattice(m[1], m[2], { w: 4, r: .4, px: 1.4 }); K.bar(m[2], m[3], .6, { px: 1.4, r1: .2 });
      K.drum(f.x, m[1].y, f.z, 7, 7, 3, { color: HUE.amber, glow: 1.2, seg: 10 }); K.drum(f.x, m[2].y, f.z, 5, 3, 4, { seg: 8 });
      for (const k of [1, 2, 3]) K.beacon(up(m[k], 5), HUE.ruby, { size: 2.2, rate: .4, phase: k * .2 });
    }
    for (const [a, b, r, k, c] of [[0, 150, 120, .3, 0], [-120, 80, 100, .32, 1], [130, 70, 100, .32, 2], [0, -140, 120, .32, 4], [-60, 190, 70, .35, 2]]) { const q = L.p(a, b); K.pool(q.x, q.z, r, k, rgb(NEON[c])); }
    K.place({
      name: 'The Docklands', kicker: 'Outside the domes', district: site.district, at: up(s0, 30), view: { dist: 980, az: 32, pol: 71 }, pri: 1,
      text: [
        "The Docklands are Heinlein's freight port and its lawless edge, packed into a crater west of the main domes. Nearly every machine shipped to the Moon is unloaded here. Developers once planned a second Lunacent on the site and put up warehouses, hopper pads and the ribs of several domes before the money moved elsewhere. The ribs are still bare.",
        'People sealed whatever would hold air. Homes, sheds and container stacks now fill the ground between the avenues, with ducts and tarps strung from one roof to the next. In the northwest, whole houses hang from a web of cables and sway when the freight cage lands. Hundreds of crews claim a corner each. The Wasters rob tourists, and some families own their own launch windows. The NAPD would need a warrant for every landlord on the way in, so it seldom comes.',
        'A club called Breach stands in the middle, under a lattice dome with a quarter of its frame missing. Neon panels cover its walls. The door staff check the seals on your suit before they take your coat.',
      ],
    });
  }

  // ---------- the Voronin Brothers' dome ----------

  // Lev and Matvei Voronin, and their father Grigori, are INVENTED.

  let palace;
  {
    const [x, z] = VORONIN, gate = face(X - x, Z - z), L = spot(K, x, z, gate), R = 98, GOLD = 0xc9a23a;
    K.drum(x, L.y - 2, z, R * 1.2, R * 1.1, 16, { color: SOOT, kind: 2, seg: 40, open: true });
    K.drum(x, L.y + 13.4, z, R * 1.1, R * 1.02, 1.2, { color: HUE.iron, seg: 40 });
    K.drum(x, L.y + 10, z, R * 1.125, R * 1.12, .8, { color: 0xff3a22, glow: 1.6, seg: 40, open: true });
    const g = K.glass(x, z, R, { y: L.y + 12, h: .66, tint: 0xc4dc3c, glow: 1.7, ribs: 20, rings: 3, fade: [3, 9] });

    // Ten armor plates stand round the glass like closed fingers.

    ring(10, t => {
      const pt = (u, w, o) => { const b = u * .95, rr = (R + o) * Math.cos(b), tt = t + w * lerp(.2, .1, u); return new V(x + Math.cos(tt) * rr, L.y + 14 + (R * .66 + o) * Math.sin(b), z + Math.sin(tt) * rr); }, pos = [];
      for (let i = 0; i < 5; i++) { const u = i / 5, v = (i + 1) / 5; for (const o of [3, 7]) pos.push(...pt(u, -1, o), ...pt(u, 1, o), ...pt(v, -1, o), ...pt(u, 1, o), ...pt(v, 1, o), ...pt(v, -1, o)); for (const s of [-1, 1]) pos.push(...pt(u, s, 3), ...pt(u, s, 7), ...pt(v, s, 3), ...pt(u, s, 7), ...pt(v, s, 7), ...pt(v, s, 3)); }
      pos.push(...pt(1, -1, 3), ...pt(1, 1, 3), ...pt(1, -1, 7), ...pt(1, 1, 3), ...pt(1, 1, 7), ...pt(1, -1, 7));
      K.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)), { color: 0x4c4a48, kind: 2, gloss: .55 });
      for (const s of [-1, 1]) for (let i = 0; i < 5; i++) K.beam(pt(i / 5, s, 7.2), pt((i + 1) / 5, s, 7.2), 1.6, 1.6, { color: GOLD, gloss: .8, glow: .3 });
      for (const u of [.2, .42, .64]) K.beam(pt(u, -.92, 7.6), pt(u, .92, 7.6), 2.2, 1.6, { color: 0x2e2d2c, gloss: .5 });
      K.beacon(pt(1, 0, 8.4), HUE.ruby, { size: 1.5, mode: 'pulse', rate: .25, phase: 0 });
    });

    // The house inside has one tower for each brother, equal to the meter.

    palace = K.part(S => {
      L.box(0, 0, 0, 84, 26, 40, { color: 0xd8ccae, win: 1.9, glow: .12 }, S); L.box(0, 0, 26.2, 88, 1.6, 44, { color: GOLD, gloss: .7 }, S);
      for (const s of [-1, 1]) { L.box(s * 32, 0, 20, 17, 26, 17, { color: 0xe0d4b8, win: 1.8 }, S); const q = L.p(s * 32, 0, 46.2), prof = [[8, 0], [10.4, 3], [9.6, 7], [5, 11.4], [1.6, 15], [.3, 20]].map(([r, y]) => new THREE.Vector2(r, y)); S.add(new THREE.LatheGeometry(prof, 14), { color: GOLD, glow: .5, gloss: .9, at: q }); }
      for (let i = -5; i <= 5; i++) L.box(i * 7, 21.4, 0, 1.8, 25, 2.4, { color: 0xefe6cc, glow: .15 }, S);
      ring(16, t => { const r = span(50, 82), q = L.p(Math.cos(t) * r, Math.sin(t) * r); S.drum(q.x, q.y - 1, q.z, .7, .5, 6, { color: RUST, seg: 5 }); S.add(new THREE.IcosahedronGeometry(span(4, 6.5), 1), { color: 0x5f9a34, glow: .5, gloss: 0, at: [q.x, q.y + 8, q.z] }); S.box(q.x + 3, q.y, q.z, .5, 1.6, .5, { color: 0xffe2a0, glow: 3 }); });
      for (const h of [8.4, 16.8]) L.box(0, 0, h, 85.5, .7, 41.5, { color: GOLD, glow: .5 }, S); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) L.box(s * 12, 26 + i * 4, .6, 4, .6, 3, { color: 0xffd9a0, glow: 1 }, S); L.box(0, 40, .4, 14, .5, 26, { color: 0x3ab0b8, glow: .6 }, S);
      S.drum(L.x, L.y - 2, L.z, R * .97, R * .97, 2.5, { color: 0x4a7030, glow: .3, gloss: 0, seg: 36 });
    });

    // The strip between the walls is raked in rings, so that a footprint shows.

    {
      const pos = [], n = 72;
      for (let r = R * 1.27; r < 170; r += 4.4) for (let i = 0; i < n; i++) { const t = i / n * TAU, u = (i + 1) / n * TAU, q = (t, r) => new V(x + Math.cos(t) * r, at(x + Math.cos(t) * r, z + Math.sin(t) * r) + .22, z + Math.sin(t) * r), a = q(t, r), b = q(u, r), c = q(t, r + 1.5), d = q(u, r + 1.5); pos.push(...a, ...b, ...c, ...b, ...d, ...c); }
      detail(new V(x, L.y, z), 950, S => S.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)), { color: 0x4e4a44, kind: 10 }));
    }

    // A second wall, gun towers and a single gate. Guards walk the wall in pairs.

    const RW = 176, pts = Array.from({ length: 12 }, (_, i) => { const t = (i - .5) / 12 * TAU, q = L.p(Math.sin(t) * RW, Math.cos(t) * RW); return [q.x, q.z]; });
    rampart(K, pts, 13, 3.6, { color: 0x55524e, strip: 0xff3a22, glow: 2, gate: 0 });
    pts.forEach(([a, b], i) => {
      if (i % 2) { watch(K, a, b, 26, face(a - x, b - z), { color: 0x55524e, trim: 0xff3a22, beam: [1, .5, .35] }); return; }
      const T = spot(K, a, b, face(a - x, b - z), at(a, b) + 18.6);
      T.drum(0, 0, 0, 4.6, 3.8, 2.6, { color: SOOT, seg: 8 }); T.box(0, 0, 2.6, 5, 3, 5.6, { color: 0x55524e, kind: 2 });
      for (const s of [-1, 1]) K.bar(T.p(s * 1.2, 2, 4.2), T.p(s * 1.2, 10, 5), .34, { px: .9 });
      K.beacon(T.p(0, 0, 6.4), HUE.ruby, { size: 1, mode: 'steady' });
    });
    for (const s of [-1, 1]) { L.box(s * 34, RW * .97, -2, 14, 26, 14, { color: 0x4c4a48, kind: 2 }); L.box(s * 34, RW * .97, 24.2, 16, 1.6, 16, { color: GOLD, gloss: .8 }); L.box(s * 34, RW * .97 + 7.3, 4, 5, 14, .5, { color: 0xff3a22, glow: 1.1 }); }
    L.box(0, RW * .97, 19, 56, 4.4, 5, { color: SOOT, kind: 2 }); K.letters('VORONIN', { at: L.p(0, RW * .97 + 2.6, 27), yaw: gate, size: 7, mode: 'lit', color: 0xffc85a, glow: 1.9, back: 0x201a16 });
    L.box(0, RW * .97, -.4, 53, 9, 2.4, { color: HUE.hazard, kind: 7 }); L.box(0, R * 1.18, -.5, 26, 13, 8, { color: HUE.iron, kind: 2 }); L.box(0, R * 1.18 + 4.3, 0, 16, 9.6, .8, { color: HUE.hazard, kind: 7 });
    for (const [a, b, t] of [[-22, 135, .4], [24, 140, -.3], [-70, 118, .9], [5, 189, 3.1], [6, 203, 3.1], [-52, 208, -.4]]) carrier(K, L, a, b, t, { color: 0x2e2c2a, trim: 0xff3a22 });
    pts.forEach(([ax, az], i) => { if (!i) return; const [bx, bz] = pts[(i + 1) % 12]; for (const k of [.36, .4]) { const gx = lerp(ax, bx, k), gz = lerp(az, bz, k); people.add(new V(gx, at(gx, gz) + 13.3, gz), face(gx - x, gz - z) + span(-.4, .4), { color: 0x4a4644, s: 1.35, sway: .5 }); } });
    for (const [a, b] of [[-8, 186], [-7, 184], [9, 184], [2, 197.5]]) people.add(L.p(a, b), rnd() * TAU, { color: 0x4a4644, s: 1.3, sway: .6 });
    rolling.push({ path: path(K, Array.from({ length: 16 }, (_, i) => { const t = i / 16 * TAU; return new V(x + Math.cos(t) * 192, 0, z + Math.sin(t) * 192); }), { ride: .1, bend: .5 }), T: 210, ph: .2, color: 0x6a4a40, s: 1.1 });
    const q = L.p(-150, -150), T = K.pad(q.x, q.z, 30, { light: 'ruby', mark: 'cross', h: 2 }); hopper(K, spot(K, q.x, q.z, gate + 2.2, T), 0, 0, 0, { s: 1.6, color: 0x33302e, trim: GOLD, dark: true }); keep(q.x, q.z, 55);
    K.pool(x, z, 175, .5, [1, .62, .25]); ring(8, t => K.pool(x + Math.cos(t) * 142, z + Math.sin(t) * 142, 52, .5, [1, .42, .22]));
    K.place({
      name: "Voronin Brothers' Dome", kicker: 'Private dome', district: site.district, at: new V(x, g.apex + 24, z), get look() { return innerWidth < innerHeight ? new V(x + 60, g.apex, z - 104) : this.at; }, view: { get dist() { return innerWidth < innerHeight ? 760 : 620; }, az: 150, pol: 66 }, pri: 2,
      text: [
        'Lev and Matvei Voronin live and work in this private dome on the south side of the Docklands. Ten armor plates edged in gold close round the glass like fingers. Between them you can see a pale house in a garden, with a gold-capped tower for each brother, both exactly the same height. An outer wall with gun turrets runs round it all, and the family name hangs in lit letters over the only gate.',
        'The brothers grew up at Leonovsk Station, where their father Grigori ran the mining consortium. Their company, Pestroka Technika, has a press office and hands out most of the helium-3 work for the old Russian bloc. Smaller crews in the crater pay the brothers a share every month. Guards walk the wall in pairs, and the strip of soil inside it is raked smooth so that footprints show.',
      ],
    });
  }

  // ---------- the Weyland freeport ----------

  {
    const L = spot(K, PORT[0], PORT[1], pl.yaw, pl.y, .085), W = 235, D = 185, BLUE = HUE.bluesun, STEEL = 0x5f6a76, CARGO = [0x3a5f8c, 0x2c4a6e, 0x6c7782, 0x8c959c, 0x3a5f8c, 0xb8bcc0];
    const pts = [[-W + 60, D], [-30, D], [30, D], [W - 60, D], [W, D - 60], [W, -D + 60], [W - 60, -D], [-W + 60, -D], [-W, -D + 60], [-W, D - 60]].map(([a, b]) => { const q = L.p(a, b); return [q.x, q.z]; });
    rampart(K, pts, 11, 2.6, { color: STEEL, strip: BLUE, glow: 2.2, gate: 1 });
    for (const [a, b] of [[-W, 20], [W, 20], [-W + 60, -D], [W - 60, -D], [-W + 60, D], [W - 60, D]]) { const q = L.p(a * 1.02, b * 1.02); watch(K, q.x, q.z, 24, face(q.x - L.x, q.z - L.z), { color: STEEL, trim: BLUE, beam: [.6, .8, 1] }); }

    // Lit lanes and boxes that wait for a buyer.

    for (const a of [-92, 12]) for (let b = -100; b < 144; b += 12) { const q = L.p(a, b); K.box(q.x, at(q.x, q.z) + .1, q.z, 1.2, .3, 9, { color: BLUE, glow: .8, yaw: L.yaw }); }
    for (const [a, b, txt] of [[-84, 118, 'LANE 1'], [22, 118, 'LANE 2'], [-108, 40, 'A1'], [-108, -44, 'A2'], [-108, -104, 'A3'], [22, 60, 'B1'], [22, -20, 'B2'], [100, 34, 'C4'], [0, 150, 'KEEP CLEAR']]) { const q = L.p(a, b); K.letters(txt, { at: P(q.x, .35, q.z), yaw: L.yaw, size: 6.5, flat: true, color: 0xd6dde2, glow: .25 }); }
    await K.rest();
    for (let a = -204; a <= -114; a += 15) for (const [b, d] of [[80, 44], [-10, 44], [-78, 44]]) { const q = L.p(a, b); K.box(q.x, at(q.x, q.z) + .05, q.z, .5, .25, d, { color: 0xd6dde2, yaw: L.yaw }); }
    stacks(K, L, 32, -98, 4, 5, 4, CARGO); stacks(K, L, 34, -30, 3, 11, 4, CARGO); stacks(K, L, -92, 128, 4, 8, 4, CARGO); stacks(K, L, 32, 30, 1, 14, 3, CARGO); stacks(K, L, 142, 60, 4, 6, 3, CARGO);

    // The control slab carries the mark. It leans back in three steps.

    for (const [a, w, h, d, y] of [[0, 92, 34, 34, -1], [6, 72, 34, 27, 33], [12, 50, 26, 20, 67]]) { L.box(a, -D + 48, y, w, h, d, { color: STEEL, kind: 2, win: 1.1, gloss: .4 }); L.box(a, -D + 48, y + h - .4, w + 2, .6, d + 2, { color: SOOT }); L.box(a, -D + 48, y + h + .4, w - 3, .5, d - 3, { color: BLUE, glow: 1.5 }); }
    for (const [a, w, d, y, h] of [[0, 92, 34, 0, 32], [6, 72, 27, 34, 32], [12, 50, 20, 68, 24]]) { for (let k = 0; k <= Math.round(w / 9); k++) for (const e of [-1, 1]) L.box(a - w / 2 + k * w / Math.round(w / 9), -D + 48 + e * d / 2, y, 1, h, 1.6, { color: 0x8893a0, gloss: .5 }); for (let v = 8.4; v < h; v += 8.4) L.box(a, -D + 48, y + v, w + 1.4, .7, d + 1.4, { color: 0x8893a0 }); }
    L.box(0, -D + 66, 0, 30, 9, 1.6, { color: 0xffe2b8, glow: .8 }); for (let k = -3; k <= 3; k++) L.box(k * 4.6, -D + 67, 0, .8, 9, .8, { color: 0x2a3038 }); L.box(0, -D + 71, 9, 36, 1, 11, { color: 0x8893a0 }); L.box(0, -D + 71, 8.6, 32, .4, 8, { color: 0xdcecff, glow: 1.2 }); for (const a of [-20, 34]) K.drum(...L.p(a, -D + 48, 68).toArray(), 4, 4, 5, { color: 0x8893a0, seg: 12 });
    L.box(-52, -D + 48, -1, 9, 112, 22, { color: SOOT, kind: 2 }); L.box(-52, -D + 59.6, 4, 1.4, 104, .8, { color: BLUE, glow: 2 });
    weyland(K, L, 12, -D + 62, 78, 13); L.box(12, -D + 60.4, 62, 32, 32, 3, { color: 0x15181d, gloss: .6 });
    K.letters('WEYLAND', { at: L.p(6, -D + 62.8, 52), yaw: L.yaw, size: 9.5, mode: 'lit', color: 0xdcecff, glow: 2.3, back: 0x15181d });
    K.letters('FREEPORT', { at: L.p(0, D + .8, 17.6), yaw: L.yaw, size: 5, mode: 'lit', color: 0x8cc4ff, back: 0x15181d });
    for (const s of [-1, 1]) L.box(s * 28, D, 0, 6, 22, 7, { color: STEEL, kind: 2 });
    L.box(0, D, 0, 50, 1.4, 1.2, { color: HUE.hazard, kind: 7 });
    K.beacon(L.p(-52, -D + 48, 114), HUE.ruby, { size: 2.4, rate: .4 });

    // Sealed yards under three gantries, two bonded vaults with ribbed roofs, two landing pads with lifters.

    for (const [a, b] of [[-196, 60], [-196, -30], [-196, -98]]) stacks(K, L, a, b, 6, 12, 6, CARGO);
    for (const b of [80, -10, -78]) { lifting.push(gantry(K, L, -162, b, 92, 44, 0x4a86d0, 14, true)); for (const a of [-206, -162, -118]) { const q = L.p(a, b + 20); K.pool(q.x, q.z, 44, .42, [.75, .88, 1]); } }
    for (const [a, b] of [[-40, 60], [-40, -30]]) {
      const SK = 0x8f98a1;
      L.box(a, b, -1, 70, 13.4, 58, { color: 0x4a525a, kind: 2 });
      for (let i = 0; i < 6; i++) {
        const c = b + i * 10 - 25;
        L.box(a, c, -1, 73, 15, 5, { color: SK, kind: 2 }); L.box(a, c, 14.1, 60, 3, 4.4, { color: 0x7a838c, kind: 2 }); L.box(a, c, 17.1, 58, .4, .8, { color: 0xdcecff, glow: 1.9 }); for (const e of [-1, 1]) L.box(a, c + e * 2.3, 14.3, 60, .5, .25, { color: 0x9cc8ff, glow: .8 });
        for (const e of [-1, 1]) { K.drum(...L.p(a + e * 26, c + 5, 12.4).toArray(), 1.5, 1.5, 3.4, { color: 0x6a737c, seg: 10 }); K.drum(...L.p(a + e * 26, c + 5, 15.8).toArray(), 2.2, .6, 1, { color: 0x9aa3ab, seg: 10 }); }

        // Dock doors on the long sides. Every other one stands open on a lit bay with a box in it.

        if (i < 5) for (const e of [-1, 1]) {
          const Q = L.turn(a + e * 35.2, c + 5, e > 0 ? -Math.PI / 2 : Math.PI / 2), open = (i + e + (b > 0)) % 2 === 0;
          Q.box(0, 0, -.5, 4.8, 7.4, .5, { color: BLUE, glow: .35 }); Q.box(0, .3, 0, 4.2, 6.4, .4, open ? { color: 0xffd7a0, glow: .75 } : { color: 0x59646e, kind: 2 }); Q.box(0, 2.2, 7.4, 5, .4, 4.4, { color: 0x9aa3ab }); Q.box(0, 2.2, 7.1, 4, .3, .8, { color: 0xeaf4ff, glow: 1.8 });
          if (open) { const p = Q.p(0, 7); K.pool(p.x, p.z, 17, .45, [1, .85, .6]); Q.box(0, 1.2, 0, 2.6, 2.6, 2, { color: pick(CARGO), kind: 2 }); people.add(Q.p(span(-2, 2), span(4, 7)), rnd() * TAU, { color: 0xffa23a, sway: 1 }); }
        }
      }
      for (const e of [-1, 0, 1]) { const open = e === (b > 0 ? 0 : 1); L.box(a + e * 22, b + 29.4, -.4, 15, 11, .8, { color: HUE.hazard, kind: 7 }); L.box(a + e * 22, b + 30, 0, 12.4, 9.6, .7, open ? { color: 0xffd7a0, glow: 1 } : { color: 0x59626b, kind: 2 }); if (open) { for (const k of [-3.4, 0, 3.4]) L.box(a + e * 22 + k, b + 30.8, 0, 2.6, k ? 5.4 : 2.7, 1.4, { color: pick(CARGO), kind: 2 }); const p = L.p(a + e * 22, b + 38); K.pool(p.x, p.z, 26, .5, [1, .85, .6]); } L.box(a + e * 22, b + 32.6, 11.2, 15, .5, 5.4, { color: 0x9aa3ab }); K.beacon(L.p(a + e * 22, b + 30.8, 12.8), BLUE, { size: 1.2, mode: 'steady' }); }
      K.letters(b > 0 ? 'BOND 1' : 'BOND 2', { at: L.p(a, b + 29.3, 14.6), yaw: L.yaw, size: 3.2, mode: 'lit', color: 0xcfe4ff, back: 0x15181d });
    }
    for (const [i, a, b, r] of [[0, 84, 95, 48], [1, 158, -20, 42]]) {
      const q = L.p(a, b), T = K.pad(q.x, q.z, r, { light: 'emerald', mark: 'h', h: 2.4, n: 30 }), Q = spot(K, q.x, q.z, L.yaw + i * .8, T);

      // A lifter: a girder cage on four legs with containers in its belly.

      for (const s of [-1, 1]) for (const e of [-1, 1]) { K.bar(Q.p(s * 15, e * 12, 0), Q.p(s * 11, e * 9, 17), .8, { color: HUE.chalk, px: 1 }); Q.drum(s * 15, e * 12, .1, 3, 2.4, .8, { seg: 10 }); Q.drum(s * 14, e * 12, 15, 2, 4, 9, { color: HUE.iron, seg: 12, gloss: .5 }); Q.drum(s * 14, e * 12, 24.2, 4.2, 2.6, 5, { color: HUE.chalk, seg: 12, kind: 2 }); }
      Q.box(0, 0, 17, 34, 5, 20, { color: 0xb8bcc0, kind: 2 }); Q.box(0, 0, 22.2, 26, 4, 14, { color: 0x3a5f8c, kind: 2 }); Q.box(0, 8.6, 23, 14, 2, 4, { color: HUE.amber, glow: 1.5 });
      stacks(K, Q, -7, -3.4, 2, 3, i ? 2 : 4, CARGO); K.beacon(Q.p(0, 0, 28), BLUE, { size: 1.8, rate: .6 }); K.pool(q.x, q.z, r * 1.7, .8, [.5, 1, .7]);
    }
    for (const a of [-24, 44]) carrier(K, L, a, 158 - Math.abs(a) * .3, a * .02);
    for (const [a, b] of [[-10, 160], [-60, 130], [40, 130], [-92, 70], [-92, 0], [-92, -70], [12, 70], [12, 0], [12, -70], [70, 10], [76, -60], [130, 40], [150, -110], [100, -120], [-40, -100], [30, -110], [-170, -140], [-216, 20], [200, 60]]) { const q = L.p(a, b); K.pool(q.x, q.z, 58, .36, [.6, .78, 1]); }
    for (const [a, b] of [[-104, 100], [-104, 20], [-104, -60], [22, 44], [22, -90], [120, 130], [104, 40], [206, -70]]) { K.bar(L.p(a, b, -1), L.p(a, b, 24), .35, { px: .9, color: 0x9aa3ab }); L.box(a, b, 24, 5, .6, 1.4, { color: 0x3c444c }); for (const e of [-1.6, 0, 1.6]) L.box(a + e, b + .8, 23.6, 1.1, .8, .5, { color: 0xeaf4ff, glow: 2.4 }); }

    // A cool line of light marks the edge of each container row.

    for (const [a, b, na, nb] of [[32, -98, 4, 5], [34, -30, 3, 11], [-92, 128, 4, 8], [32, 30, 1, 14], [142, 60, 4, 6], [110, -128, 5, 8], [-196, 60, 6, 12], [-196, -30, 6, 12], [-196, -98, 6, 12]]) for (const [e, y] of [[-1, 2.6], [nb, 2.6]]) { const z = b + e * 3.4 + (e < 0 ? 1.95 : -1.95); K.beam(L.p(a - 6, z, .5), L.p(a - 6 + na * 13.6, z, .5), .3, .3, { color: 0x8cc4ff, glow: 1.5, px: .8 }); for (let i = 0; i <= na; i++) { L.box(a - 6.8 + i * 13.6, z, -.4, .4, 9.4, .4, { color: 0x8a96a2 }); L.box(a - 6.8 + i * 13.6, z, 9, .7, .5, .7, { color: 0xdcecff, glow: 2 }); } }

    // Straddle carriers and flatbeds run the lanes round the bonded sheds, and dockers check seals.

    const lap = path(K, [[-89, -70], [-90, 20], [-88, 108], [-60, 118], [-10, 118], [9, 106], [10, 20], [9, -70], [-10, -84], [-60, -84]].map(([a, b]) => L.p(a, b)), { ride: .2, bend: .35 });
    for (let i = 0; i < 5; i++) rolling.push({ path: lap, T: 96, ph: i / 5 + .03 * (i % 2), color: pick([0x5f86b8, 0xb8c4cc, 0x3f6496]), s: 1.15 });
    await K.rest();
    for (const [a, b, t] of [[-108, 70, 0], [-108, -56, 0], [60, 62, 1.57]]) { const Q = L.turn(a, b, t), Y = 0xe0b030; for (const s of [-1, 1]) { for (const e of [-1, 1]) Q.box(s * 2.6, e * 4.6, .6, .7, 12, .7, { color: Y }); Q.box(s * 2.6, 0, .3, 1, 1.3, 11, { color: Y }); Q.box(s * 2.6, 0, 12, .8, 1, 11, { color: Y }); for (const e of [-4.4, -1.6, 1.6, 4.4]) K.bar(Q.p(s * 2.1, e, .7), Q.p(s * 3.1, e, .7), .7, { color: 0x1b1b1c, seg: 8, open: false }); } for (const e of [-4.6, 0, 4.6]) Q.box(0, e, 12.4, 6, .8, .8, { color: Y }); Q.box(0, 0, 5.4, 2.6, 2.7, 12.2, { color: 0x3a5f8c, kind: 2 }); Q.box(0, 0, 8.3, 2, .6, 9, { color: 0x3c444c }); Q.box(2.8, 5.8, 9, 2.4, 2.8, 2.4, { color: Y, win: 0 }); Q.box(2.8, 7.05, 9.9, 2, 1.4, .2, { color: 0xffe2b8, glow: 1.6 }); K.beacon(Q.p(0, 0, 14), 0xffa64a, { size: 1.4, rate: 1 }); }
    for (let i = 0; i < 26; i++) { const a = pick([-104, -104, 24, 24, 60, 104]), p = L.p(a + span(-4, 4), span(-100, 130)); people.add(P(p.x, 0, p.z), rnd() * TAU, { color: pick([0xffa23a, 0x5f86b8, 0xd8d2c4]), sway: 1 }); }
    stacks(K, L, 110, -128, 5, 8, 4, CARGO);
    K.place({
      name: 'Weyland Freeport', kicker: 'Bonded cargo', district: site.district, at: L.p(0, -30, 62), get look() { return innerWidth < innerHeight ? this.at.clone().add(new V(-110, -40, 49)) : this.at; }, view: { get dist() { return innerWidth < innerHeight ? 820 : 640; }, az: -66, pol: 67 }, pri: 2,
      text: [
        'Weyland runs this freeport as a customs-free yard, one of several it keeps in the Docklands under its own guards. Cargo inside the wall has not legally entered Luna. Containers land here, change owners two or three times and leave again without paying duty to anyone. Melange gets better rates than any other miner.',
        "A strip of blue light runs along the top of the wall, and a dark control slab rises over the yard in three steps with Weyland's rings on its face. Three gantries work the container rows. Straddle carriers circle the two ribbed bond sheds and pass through scan gates that sweep them with a sheet of blue light. Every box carries a numbered seal, and dockers log the number each time the box moves.",
      ],
    });
  }

  // ---------- Stormriders ----------

  {
    const [x, z] = STORM, yaw = face(.5, .866), L = spot(K, x, z, yaw), WHITE = 0xe4e0d4, BOLT = 0xffb020, n = 9, c0 = L.p(0, 20, 6), skin = (S, F, a, b, h, w, hh, d, o) => F.box(a, b, h, w, hh, d, o, S);
    const wall = (t, r = 17) => [Math.cos(t) * r, Math.sin(t) * (r - 4) + .5];

    // A half-round tent of plates with a rib over every joint and one painted stripe. The back is shut and the front is glass.

    for (let i = 0; i < n; i++) {
      const t = i / n * Math.PI, u = (i + 1) / n * Math.PI, a = L.p(wall(t)[0], 0, wall(t)[1]), b = L.p(wall(u)[0], 0, wall(u)[1]), m = a.clone().add(b).multiplyScalar(.5), s = a.clone().sub(b).normalize();
      K.add(new THREE.BoxGeometry(a.distanceTo(b) + .3, .7, 38).applyMatrix4(new THREE.Matrix4().makeBasis(s, new V().crossVectors(L.f, s), L.f)), { color: i === 4 ? BOLT : WHITE, kind: 4, at: m });
      for (let k = 0; k < 7; k++) { const e = (k / 6 - .5) * 37.6, q = w => L.p(wall(w, 17.6)[0], e, wall(w, 17.6)[1]); K.beam(q(t), q(u), .9, .8, { color: k % 6 ? 0x8d949c : 0x2c3138, gloss: .5 }); }
    }
    L.box(0, -18, -.5, 32, 9, .8, { color: WHITE, kind: 4, win: 1 }); L.box(0, -17.5, 8, 22, 4, .7, { color: WHITE, kind: 4 }); L.box(0, 0, -1.6, 35, 2, 41, { color: 0x4a4c50, kind: 2 });

    // Inside: a warm back wall, shelves of parcels, a counter with the price board over it, and Zee Finsk's crew.

    L.box(0, -1, .4, 29, 11.6, .5, { color: 0xc9905a, glow: .5 }); for (const a of [-8, 0, 8]) K.beam(L.p(a, 0, 11.2), L.p(a, 17, 11.2), .7, .3, { color: HUE.white, glow: 1.8 });
    L.box(0, 9, .4, 17, 1.3, 2, { color: 0x3a4450, kind: 2 }); L.box(0, 9, 1.7, 17.6, .25, 2.5, { color: BOLT, glow: .8 }); L.box(0, .4, 5, 18, 5.6, .4, { color: 0x14181e }); for (const [i, txt] of ['LUNACENT 40', 'KAGUYA 65', 'NO QUESTIONS 0'].entries()) K.letters(txt, { at: L.p(0, .6, 9.4 - i * 1.65), yaw, size: 1.15, mode: 'lit', color: i === 2 ? 0x7fe0c8 : 0xffd9a0, glow: 1.6 });
    for (const [a, b] of [[-4, 6.6], [3.4, 6.8]]) people.add(L.p(a, b, .4), yaw, { color: a < 0 ? 0xffb84a : 0x6f8a94, sway: .8 }); people.add(L.p(1.5, 11.6, .4), yaw + Math.PI, { color: 0xd8d2c4, sway: 1 });
    detail(c0, 700, S => {
      for (const s of [-1, 1]) for (const h of [.4, 3, 5.6]) { skin(S, L, s * 12.4, 7, h, 4.4, .25, 12, { color: 0x6a7078 }); for (let k = 0; k < 6; k++) skin(S, L, s * 12.4 + span(-.8, .8), 2 + k * 2, h + .25, span(1.4, 2.8), span(.9, 2), span(1, 1.6), { color: pick([0xb08a5a, WHITE, BOLT, 0x4a6478, 0xa8452e]) }); }
      for (let i = 0; i < 26; i++) skin(S, L, span(-17, 40), span(23, 30), 0, span(.5, 1.6), span(.5, 1.5), span(.5, 1.6), { color: pick([0xb08a5a, WHITE, 0x4a6478, BOLT]), yaw: yaw + rnd() });
    });
    for (const a of [-14.4, -11.2, 11.2, 14.4]) { const h = Math.sqrt(Math.max(0, 1 - (a / 17) ** 2)) * 12.6; L.box(a, 19, .3, .35, h, .5, { color: 0x2c3138 }); } for (const h of [4.2, 8.4]) L.box(0, 19, h, Math.sqrt(1 - (h / 13) ** 2) * 33, .3, .5, { color: 0x2c3138 });
    for (const s of [-1, 1]) L.box(s * 2.6, 19.8, 0, .7, 5, 1.4, { color: BOLT, glow: .8 }); L.box(0, 21, 5, 7.6, .5, 4, { color: 0x2c3138 }); L.box(0, 22, -.4, 8, .5, 7, { color: HUE.hazard, kind: 7 });
    K.letters('STORMRIDERS', { at: L.p(0, 20.6, 15.6), yaw, size: 2.6, mode: 'lit', color: 0xffd9a0, glow: 1.9, back: 0x1c2026 }); for (const s of [-1, 1]) L.box(s * 8, 19.6, 11, .5, 4.4, .5, { color: 0x2c3138 });
    const zig = [[1, 13], [-3.4, 5.5], [-.4, 5.5], [-1.6, -1], [3.6, 7.6], [.6, 7.6]].map(([a, h]) => L.p(a * .85, 21, 18.4 + h * .75)), tri = (a, b, c) => K.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c], 3)), { color: BOLT, glow: 1.9 });
    tri(zig[0], zig[1], zig[5]); tri(zig[1], zig[2], zig[5]); tri(zig[2], zig[4], zig[5]); tri(zig[2], zig[3], zig[4]);
    const h = L.p(-31, -4); K.dome(h.x, h.z, 12, { type: 'hex', ring: 1.6, win: 1 }); K.tube([[h.x, h.z], [L.p(-14, -4).x, L.p(-14, -4).z]], 2, { nodes: false, windows: true });

    // Two pads. The dart stays home under its cover of angles, and the other ship is out on a job most of the time.

    const top = [[-22, 50], [27, 52]].map(([a, b]) => { const q = L.p(a, b); return [q.x, K.pad(q.x, q.z, 18, { light: 'white', mark: 'ring', n: 16, h: 1.2 }), q.z]; });
    dart(K, spot(K, top[0][0], top[0][2], yaw + .3, top[0][1]), { trim: BOLT });
    { const [px, py, pz] = top[1], g = (a, b, h) => L.p(a, b, h); flying.push({ path: path(K, [new V(px, py, pz), new V(px, py + 16, pz), g(40, 90, 46), g(90, 330, 90), g(-60, 700, 150), g(-420, 640, 170), g(-330, 260, 90), g(-40, 110, 50), new V(px, py + 24, pz)]), T: 58, rest: .3, ph: .1, s: 1.15, tint: 0x5a6470, pad: [px, py, pz, 18] }); }

    // The service bay: a deck under a lamp frame, a ship on jacks with its belly open, a fuel cart and hoses.

    {
      const F = L.turn(50, 2, .25); F.box(0, 0, -1.4, 30, 1.9, 34, { color: 0x55585c, kind: 2 }); for (const a of [-14, 14]) { for (const b of [-15, 15]) F.box(a, b, 0, .9, 16, .9, { color: BOLT, kind: 2 }); F.box(a, 0, 16, 1.2, 1.2, 31, { color: 0x8d949c }); } for (const b of [-15, 0, 15]) { F.box(0, b, 16, 29, 1, 1, { color: 0x8d949c }); F.box(0, b, 15.4, 20, .4, .7, { color: HUE.white, glow: 1.8 }); }
      hopper(K, F, 0, 0, 3.4, { s: 1.05, color: 0x4a525c, trim: BOLT, dark: true }); for (const e of [-1, 1]) for (const b of [-6, 5]) { K.drum(...F.p(e * 2.6, b, .4).toArray(), 1, .5, 6, { color: HUE.hazard, seg: 8 }); F.box(e * 2.6, b, .4, 2.6, .4, 2.6, { color: 0x2c3138 }); }
      F.box(0, -2, 4.6, 2.4, .3, 5, { color: 0xffb060, glow: 1.4 }); weldAt(F.p(3.2, -4, 8)); for (const [a, b] of [[4.8, -4], [-3, 9], [-10, 2]]) people.add(F.p(a, b, .5), rnd() * TAU, { color: 0xffb84a, sway: .8 });
      const C = F.turn(-10, -9, .5); C.box(0, 0, .8, 3, .6, 6, { color: 0x2c3138 }); K.bar(C.p(0, -2.6, 2.6), C.p(0, 2.6, 2.6), 1.4, { color: 0xc85f2c, seg: 12, open: false }); for (const e of [-1, 1]) for (const b of [-2, 2]) K.bar(C.p(e, b, .7), C.p(e * 1.6, b, .7), .6, { color: 0x1b1b1c, seg: 8, open: false }); K.sag(C.p(0, 2.6, 2.6), F.p(-2.6, -3, 6.4), .16, .3, 6, { color: 0xc85f2c, px: .6 }); K.sag(C.p(0, 2.4, 1.6), F.p(-2.4, 2, 5), .12, .34, 6, { color: 0x2c3138, px: .6 });
      F.box(11, 8, .5, 2.4, 2.6, 5, { color: 0xa8452e, kind: 2 }); F.box(11, 8, 3.1, 2.6, .2, 5.2, { color: 0x8d949c }); const p = F.p(0, 6); K.pool(p.x, p.z, 34, .5, [.9, .95, 1]); K.letters('SERVICE', { at: F.p(0, 15.6, 17), yaw: F.yaw, size: 2, mode: 'lit', color: BOLT, glow: 1.6 });
    }
    K.bar(L.p(28, -8, 0), L.p(28, -8, 26), .3, { px: 1 }); K.add(new THREE.SphereGeometry(4, 12, 5, 0, TAU, 0, 1.1).rotateX(.9).rotateY(-yaw), { color: WHITE, at: L.p(28, -8, 25) }); K.beacon(L.p(28, -8, 30), BOLT, { size: 1.2, rate: .5 });
    stacks(K, L, 24, -26, 1, 3, 2, [WHITE, BOLT, 0x4a6478]); K.pool(x, z, 52, .5, [1, .8, .52]); { const q = L.p(0, 28), r = L.p(2, 56); K.pool(q.x, q.z, 32, .5, [1, .85, .6]); K.pool(r.x, r.z, 60, .3, [.9, .9, .7]); }
    K.place({
      name: 'Stormriders', kicker: 'Couriers', district: site.district, pri: 3, at: L.p(8, 24, 16), min: 40, view: { dist: 118, az: 24, pol: 74 },
      text: [
        'Stormriders is a small courier shop by the southwest road, and its customers trust it. It works out of a half-round tent of white plates with a yellow lightning bolt over the glass front. Inside are a counter, shelves of parcels and a price board. Lunacent costs 40, Kaguya costs 65, and no questions costs nothing.',
        'Zee Finsk used to fly packages for a corporation, then quit and opened the shop with a few friends. Their two dropships were rebuilt from the frame up to be hard to detect, and people they know in traffic control look the other way. Stormriders will not carry prisoners. A gang once tried to force them, and the next night a dropship shot its habitat open from end to end.',
      ],
    });
  }

  // ---------- unfinished domes ----------

  for (const [deg, r, R, done, h] of [[22, 560, 175, .62, .6], [143, 560, 118, .5, .62], [252, 505, 105, .72, .55], [48, 285, 78, .4, .7], [262, 250, 70, .85, .6]]) {
    const [x, z] = B(deg, r), f = K.frame(x, z, R, { h, ribs: Math.round(12 + R / 12), done, w: R * .009 + .2, px: 1.3, color: pick([0x8a8378, 0x9a5a3c, 0x77787a]) });
    keep(x, z, R * 1.12);

    // Its lower courses carry skin on one side. A camp lives on the floor, round the crane that was left.

    const lat = 5, ribs = Math.round(12 + R / 12), a0 = Math.floor(rnd() * ribs), pt = (k, j) => { const a = k / ribs * TAU, b = j / 6 * Math.PI / 2; return new V(x + Math.cos(a) * (R - 1) * Math.cos(b), f.y + 1.2 + (f.H - 1) * Math.sin(b), z + Math.sin(a) * (R - 1) * Math.cos(b)); }, skin = [];
    for (let i = 0; i < ribs * .55; i++) for (let j = 0; j < 3; j++) if (rnd() < .8 - j * .25) { const k = a0 + i; skin.push(...pt(k, j), ...pt(k + 1, j), ...pt(k, j + 1), ...pt(k + 1, j), ...pt(k + 1, j + 1), ...pt(k, j + 1)); }
    K.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(skin, 3)), { color: HUE.patch, kind: 5 });
    if (R > 100) for (const s of [0, 2.1, 4.2]) { const Q = spot(K, x + Math.cos(s + a0) * R * .5, z + Math.sin(s + a0) * R * .5, s); if (s) bones(Q, 40); else works(Q, 38); }
    const T = P(x, f.H * 1.35, z), j = rnd() * TAU, tip = T.clone().add(new V(Math.cos(j) * R * .8, 6, Math.sin(j) * R * .8)), tail = T.clone().add(new V(-Math.cos(j) * R * .25, 0, -Math.sin(j) * R * .25));
    K.lattice(P(x, -1, z), up(T, 8), { w: 4, r: .4, color: 0xd09a24, px: 1.3, sides: 4 }); if (R > 100) turning.push({ p: Object.assign(up(T, 7), { drop: f.H * .8 }), s: R * .8 / 100, a: j });
    else { K.lattice(tail, tip, { w: 3, r: .3, color: 0xd09a24, px: 1.2 }); K.bar(up(T, 8), tip, .15, { px: .9 }); K.box(tail.x, tail.y - 5, tail.z, 5, 5, 5, { color: SOOT }); K.bar(tip, up(tip, -R * .3), .12, { px: .8 }); K.beacon(tip, HUE.ruby, { size: 2, rate: .4 }); K.beacon(up(T, 10), HUE.ruby, { size: 2, rate: .4 }); }

    // Welders work on the ribs and hang planks where they stand.

    for (let k = 0; k < ribs * 2; k++) if (rnd() < .7) { const a = (k + .5) / ribs / 2 * TAU, b = Math.PI / 12; K.beacon(new V(x + Math.cos(a) * R * Math.cos(b) * 1.01, f.y + 2 + f.H * Math.sin(b), z + Math.sin(a) * R * Math.cos(b) * 1.01), k % 7 ? HUE.amber : HUE.white, { size: 1, mode: rnd() < .15 ? 'flicker' : 'steady' }); }
    K.crew(x, z, R, { n: Math.round(R / 14), y: f.y + 1.2, H: f.H });
    for (let i = 0, n = R > 100 ? 3 : 1; i < n; i++) { const a = Math.floor(rnd() * ribs) / ribs * TAU, b = Math.PI / 12 * (1 + i % 2 * 2), c = new V(x + Math.cos(a) * R * Math.cos(b), f.y + 1.2 + f.H * Math.sin(b), z + Math.sin(a) * R * Math.cos(b)); weldAt(c); K.box(c.x, c.y - 2.4, c.z, 7, .4, 4, { color: RUST, yaw: a + Math.PI / 2 }); people.add(up(c, -2), rnd() * TAU, { color: 0xffa23a, sway: .4 }); }
    for (let i = 0, n = Math.round(R / 4.5); i < n; i++) {
      const t = rnd() * TAU, d = R * span(.15, .82), L = spot(K, x + Math.cos(t) * d, z + Math.sin(t) * d, rnd() * TAU);
      if (i % 3) stacks(K, L, 0, 0, 1, 2, 3, PAINT, { lit: .6 }); else K.dome(L.x, L.z, span(7, 13), { poor: true, win: .8, ring: rnd() < .5 ? 1 : 0, ringColor: pick(NEON) });
      await K.rest();
      if (i % 4 === 0) K.pool(L.x, L.z, span(40, 70), .55, rgb(pick([NEON[0], NEON[2], HUE.amber, HUE.amber, NEON[1]])));
    }
  }

  // ---------- pads and skeletal landing ramps ----------

  // A round trip from the pad at a bearing and distance. With a ramp it rolls up the ramp and leaves over the rim.

  const RAMPS = [[358, 640, 1330, 120, 20], [128, 760, 1360, 95, 17], [272, 960, 1420, 80, 15], [66, 880, 1290, 70, 14]];
  const route = (deg, r, T, ramp) => {
    const p = B(deg, r), top = h => new V(p[0], T + h, p[1]), far = (d, q, h) => { const c = B(d, q); return new V(c[0], at(...c) + h, c[1]); }, out = [];
    if (ramp) { const [d, r0, r1, lift] = RAMPS.find(q => q[0] === ramp), a = far(d, r0, 0), b = far(d, r1, lift), on = (k, h) => { const v = a.clone().lerp(b, k); v.y += h; return v; }; out.push(far(d, r0 - 60, 30), on(.12, 7), on(.5, 7), on(.95, 8), far(d, r1 + 250, lift + 60), far(d + 14, r1 + 420, 170)); }
    else out.push(far(deg + 8, r + 240, 110), far(deg + 22, 1650, 170));
    return path(K, [top(0), top(20), top(46), ...out, far(deg + 32, 1500, 170), far(deg + 20, r + 220, 120), top(60), top(22)], { n: 260 });
  };
  for (const [i, [deg, r, R]] of [[352, 800, 38], [8, 850, 30], [52, 880, 34], [122, 860, 40], [158, 800, 32], [180, 860, 28], [276, 950, 36], [262, 760, 26], [32, 270, 24], [105, 270, 24], [222, 360, 28], [331, 200, 30]].entries()) {
    const [x, z] = B(deg, r), Y = at(x, z) + (i % 3 ? 3 : 14), light = i % 2 ? 'emerald' : 'ruby';
    keep(x, z, R + 14);
    ring(6, t => K.bar(new V(x + Math.cos(t) * R * .8, at(x, z) - 8, z + Math.sin(t) * R * .8), new V(x + Math.cos(t) * R * .8, Y, z + Math.sin(t) * R * .8), .9, { color: RUST }));
    const T = K.pad(x, z, R, { light: [0, 2, 3, 6, 10].includes(i) ? 'white' : light, mark: pick(['ring', 'h', 'cross']), y: Y, h: 1.4, color: 0x55524c }), L = spot(K, x, z, rnd() * TAU, T);
    const away = { 0: 358, 3: 128, 6: 272, 2: 0, 10: 0 }[i];
    if (away !== undefined) flying.push({ path: route(deg, r, T, away), T: 64 + i * 3, ph: i * .23, s: 1.5, tint: pick([0xc9c0b0, 0xb07a5a, 0x8fa0a8]), pad: [x, T, z, R] });
    else if (i % 3 !== 1) hopper(K, L, 0, 0, 0, { s: span(1.1, 1.7), color: pick([0x9a9488, 0x7a4a34, 0x5c6a70]), trim: pick(PAINT) });
    await K.rest();
    K.pool(x, z, R * 2, .7, light === 'ruby' ? [1, .3, .3] : [.3, 1, .55]); L.box(R + 5, 0, -T + at(x, z) - 1, 7, T - at(x, z) + 5, 9, { color: pick(GRIME), kind: 2, win: 1.2 });
  }
  for (const [deg, r0, r1, lift, w] of RAMPS) {
    const a = P(B(deg, r0)[0], 0, B(deg, r0)[1]), b0 = B(deg, r1), b = new V(b0[0], at(...b0) + lift, b0[1]), n = 14, u = b.clone().sub(a), flat = new V(u.z, 0, -u.x).normalize(), q = (k, s) => a.clone().addScaledVector(u, k).addScaledVector(flat, s * w / 2);
    for (const s of [-1, 1]) K.lattice(q(0, s), q(1, s), { w: 11, r: .7, color: 0x8a7a68, px: 1.5 });
    for (let k = 0; k <= n * 2; k++) { K.bar(q(k / n / 2, -1), q(k / n / 2, 1), .5, { color: 0x8a7a68, px: 1.1 }); if (k < n * 2 && (k < 7 || rnd() < .45)) K.beam(q(k / n / 2 + .003, 0), q((k + .9) / n / 2, 0), w * .82, .6, { color: pick(GRIME), kind: 2 }); }
    for (let k = 2; k <= n; k += 3) { const p0 = q(k / n, 0), g = at(p0.x, p0.z); if (p0.y - g > 12) for (const s of [-1, 1]) { const f = q(k / n, s * 2.2); K.lattice(new V(f.x, at(f.x, f.z) - 2, f.z), q(k / n, s), { w: 7, r: .45, color: 0x6e6458, px: 1.2 }); } }
    for (let k = 0; k <= 22; k++) for (const s of [-1, 1]) K.beacon(up(q(k / 22, s), 4.6), s > 0 ? HUE.emerald : HUE.ruby, { size: 1.5, mode: 'chase', phase: k / 22, rate: .35 });
    keep(...B(deg, r0 + 60), 34); keep(...B(deg, r0 + 150), 34); keep(...B(deg, r0), 30);
  }

  // ---------- avenues, corridors and the two tube-lev platforms ----------

  // The platforms stand on the rim and face Fra Mauro and the Surface Sprawl.

  const AV = [12, 66, 110, 148, 211, 243, 272, 330];
  for (const [deg, to, text] of [[109.7, 'framauro', 'DOCKLANDS EAST'], [211.4, 'sprawl', 'DOCKLANDS SOUTH']]) {
    const [x, z] = B(deg, 1385), yaw = face(SITES[to].x - x, SITES[to].z - z), L = spot(K, x, z, yaw);
    L.box(0, 0, -6, 54, 9, 22, { color: 0x6e685c, kind: 5 }); L.box(0, 0, 3.15, 50, .3, 18, { color: 0x3a3a3c, kind: 2 }); for (const s of [-1, 1]) { L.box(0, s * 10, 3.2, 52, .5, .8, { color: HUE.hazard, kind: 7 }); for (const a of [-20, 0, 20]) K.bar(L.p(a, s * 7, 3), L.p(a, s * 8.4, 13), .4, { color: RUST, px: 1 }); }
    L.box(0, 0, 13, 48, .9, 21, { color: 0x7a6f5e, kind: 2 }); L.box(0, 0, 12.4, 42, .4, 2, { color: 0xffd9a0, glow: 2.2 }); K.letters(text, { at: L.p(0, 10.6, 15.4), yaw, size: 2.6, mode: 'lit', color: 0xffc27a, back: 0x201d1a });
    const l = L.p(0, 15); K.lock(l.x, l.z, yaw, { s: 1.4 }); K.pool(x, z, 80, .9); K.beacon(L.p(26, 0, 17), HUE.ruby, { size: 1.6 });
    K.tube([1370, 1240, 1110, 980, 860, 760].map((r, i) => B(deg + (to === 'framauro' ? i * 5 : i * 5.6), r)), 3, { windows: true, color: HUE.patch, kind: 5, band: 1.4 });
    for (let r = 1080; r > 750; r -= 40) keep(...B(deg + (1370 - r) / 122 * (to === 'framauro' ? 5 : 5.6), r), 12);
    for (let r = 1300, i = 0; r > 800; r -= 100, i++) { const [a, b] = B(deg + (1370 - r) * .042 + 1.2, r); K.pool(a, b, 46, .55); }
  }
  const onWay = (x, z) => { const dx = x - X, dz = z - Z, r = Math.hypot(dx, dz), d = (Math.atan2(dx, -dz) / D2R + 360) % 360; return AV.some(a => Math.abs(Math.sin((d - a) * D2R)) * r < 15 && Math.cos((d - a) * D2R) > 0); };
  const free = (x, z, r) => taken.every(([a, b, R]) => Math.hypot(a - x, b - z) > R + r);
  for (const a of AV) for (let r = 60; r < 940; r += 20) {
    const [x, z] = B(a, r);
    if (!free(x, z, -8)) continue;
    const L = spot(K, x, z, face(Math.sin(a * D2R), -Math.cos(a * D2R)));
    L.box(0, 0, -1.4, 12, 1.7, 20.2, { color: 0x3b3a38, kind: 2, gloss: .3 });
    for (const s of [-1, 1]) L.box(s * 6.6, 0, -1, .6, 2.1, 17, { color: rnd() < .8 ? HUE.amber : pick(NEON), glow: rnd() < .15 ? .1 : 1.5 });
    if (r % 60 === 0) { K.bar(L.p(8, 0, 0), L.p(7, 0, 11), .24, { px: .9 }); K.beacon(L.p(6.6, 0, 11), 0xffb870, { size: 1.3, mode: rnd() < .2 ? 'flicker' : 'steady' }); K.pool(x, z, 44, .5, rgb(pick([HUE.amber, HUE.amber, 0xffa060, NEON[0], NEON[1]]))); }
  }

  // ---------- the packed ground ----------

  // Muna Assan's fuel yard: seven round tanks behind the freeport.

  {
    const [x, z] = B(108, 905), L = spot(K, x, z, face(X - x, Z - z));
    keep(x, z, 62);
    await K.rest();
    for (const [a, b] of [[-36, 0], [-12, 0], [12, 0], [36, 0], [-24, -21], [0, -21], [24, -21]]) { const q = L.p(a, b), y = at(q.x, q.z); K.add(new THREE.IcosahedronGeometry(9.5, 3), { color: 0xc4bca8, kind: 5, at: [q.x, y + 13, q.z] }); ring(5, t => K.bar(new V(q.x + Math.cos(t) * 8, y - 1, q.z + Math.sin(t) * 8), new V(q.x + Math.cos(t) * 8.4, y + 11, q.z + Math.sin(t) * 8.4), .4, { color: RUST })); K.add(new THREE.TorusGeometry(9.7, .3, 4, 24).rotateX(Math.PI / 2), { color: 0xff7a1e, glow: 1.3, at: [q.x, y + 13, q.z] }); }
    K.letters('FUEL', { at: L.p(0, 14, 28), yaw: L.yaw, size: 9, mode: 'lit', color: 0xff7a1e, glow: 2.4, back: 0x1c1613 }); for (const s of [-1, 1]) K.bar(L.p(s * 11, 13.6, -2), L.p(s * 11, 13.6, 24), .5); K.pool(x, z, 95, .7, [1, .5, .2]);
  }

  // One-off tall pieces break the crust: stacked hab towers, tank farms, smelters and hulls that people live in.

  const tower = (L, h) => {
    K.lattice(L.p(0, 0, -2), L.p(0, 0, h + 14), { w: 6, r: .6, color: RUST, sides: 4, px: 1.2 });
    for (let y = 0, k = 0; y < h; y += 6.2, k++) for (const e of [0, 1, 2]) { const t = e * TAU / 3 + k * .5, Q = L.turn(Math.sin(t) * 8.5, Math.cos(t) * 8.5, -t); if (rnd() < .12) continue; Q.box(0, 0, y, span(8, 12), 5.6, span(8, 11), { color: pick([...PAINT, ...GRIME]), kind: rnd() < .5 ? 5 : 2, win: rnd() < .8 ? 1.4 : 0 }); if (rnd() < .4) Q.box(0, 7, y + 5.2, 8, .3, 4.4, { color: pick(PAINT), glow: .2 }); if (rnd() < .3) Q.box(5, 5.6, y + .8, .9, 4.6, .5, { color: pick(NEON), glow: 1.4 }); }
    K.beacon(L.p(0, 0, h + 16), HUE.ruby, { size: 2, rate: .4 }); K.letters(pick(['BEDS', 'ROOMS', 'NO LEASE', 'AIR INCL.']), { at: L.p(0, 14.6, h * .55), yaw: L.yaw, size: 3.6, mode: 'lit', color: pick(NEON), glow: 1.8, back: 0x17181b });
  };
  const farm = L => { for (const [a, b, r, h] of [[-15, -8, 10, 26], [9, -13, 8, 34], [14, 9, 10, 22], [-8, 13, 7, 30]]) { const q = L.p(a, b, -1), c = pick(GRIME); K.drum(q.x, q.y, q.z, r, r, h, { color: c, kind: 5, seg: 20 }); K.drum(q.x, q.y + h, q.z, r, r * .3, 3, { color: RUST, seg: 20 }); for (const k of [.3, .62, .92]) K.drum(q.x, q.y + h * k, q.z, r + .4, r + .4, .7, { color: k > .9 ? HUE.amber : RUST, glow: k > .9 ? 1.2 : 0, seg: 20, open: true }); for (let i = 0; i < 9; i++) { const t = i * .32, u = t + .32; K.beam(new V(q.x + Math.cos(t) * (r + 1), q.y + h * i / 9, q.z + Math.sin(t) * (r + 1)), new V(q.x + Math.cos(u) * (r + 1), q.y + h * (i + 1) / 9, q.z + Math.sin(u) * (r + 1)), 1.4, .3, { color: 0x9a9f98 }); } } for (const h of [8, 11]) { K.beam(L.p(-15, -8, h), L.p(14, 9, h), 1, 1, { color: 0xc85f2c }); K.beam(L.p(9, -13, h + 1), L.p(-8, 13, h + 1), 1, 1, { color: RUST }); } K.pool(L.x, L.z, 60, .5, [1, .7, .4]); };
  const smelter = L => {
    L.box(0, 0, -2, 34, 20, 26, { color: SOOT, kind: 2, win: .6 }); L.drum(-6, 0, 16, 9, 5.4, 22, { color: 0x4a3a32, kind: 5, seg: 16 }); L.drum(-6, 0, 38, 5.6, 5.6, 1.2, { color: 0xff5a1e, glow: 2, seg: 16 }); for (const h of [22, 29]) L.drum(-6, 0, h, 9.4 - (h - 16) * .16, 9.2 - (h - 16) * .16, 1, { color: RUST, seg: 16 });
    for (const [a, h] of [[8, 46], [13, 38]]) { L.drum(a, -6, 12, 2.8, 2, h - 12, { color: RUST, seg: 12 }); L.drum(a, -6, h - 5, 2.6, 2.6, 1.4, { color: 0xd8d2c4, seg: 12 }); K.beacon(L.p(a, -6, h + 1), HUE.ruby, { size: 1.6, rate: .5 }); } L.box(0, 13.4, 1, 22, 7, .6, { color: 0xff6a22, glow: 1.3 }); for (let k = -2; k <= 2; k++) L.box(k * 5, 13.9, 0, 1, 9, 1, { color: SOOT }); K.beam(L.p(20, 16, 2), L.p(-4, 2, 34), 3.4, 2.4, { color: 0x7a6f5e, kind: 5 }); L.box(20, 18, -1, 14, 5, 10, { color: RUST, kind: 3 }); K.pool(...[L.p(0, 22)].flatMap(q => [q.x, q.z]), 60, .9, [1, .4, .12]);
  };
  const hulk = L => {
    const R = 9, n = 9, pos = [], rad = i => R * Math.min(1, .45 + i * .2) * (i > 7 ? .82 : 1), pt = (i, j) => { const t = j / 12 * TAU; return L.p(Math.cos(t) * rad(i), (i / n - .5) * 58, 7.4 + Math.sin(t) * rad(i)); }; for (let i = 0; i < n; i++) for (let j = 0; j < 12; j++) pos.push(...pt(i, j), ...pt(i, j + 1), ...pt(i + 1, j), ...pt(i, j + 1), ...pt(i + 1, j + 1), ...pt(i + 1, j));
    K.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)), { color: pick([0xb8b0a0, 0x8a4a34, 0x6f8a94]), kind: 2, gloss: .3 }); for (let i = 1; i < n; i += 2) for (let j = 0; j < 7; j++) K.beam(pt(i, j).add(new V(0, .3, 0)), pt(i, j + 1).add(new V(0, .3, 0)), 1, .9, { color: 0x4a4c50 });
    for (const e of [-1, 1]) { for (let k = 0; k < 7; k++) if (rnd() < .8) L.box(e * 8.9, -14 + k * 5.4, 7.4, .5, 1.8, 2.8, { color: rnd() < .8 ? HUE.amber : pick(NEON), glow: 1.4 }); L.box(e * 13, 4, -.5, 9, 5, 14, { color: pick(PAINT), kind: 5, win: 1.2 }); K.beam(L.p(e * 6, -24, 9), L.p(e * 17, -30, 15), 7, .8, { color: 0x8a8f94, kind: 2 }); } L.box(0, 29, 1, 9, 9, .8, { color: 0xffb060, glow: .9 }); for (const k of [-3, 0, 3]) L.box(k, 29.6, 0, .6, 11, .6, { color: SOOT }); L.box(0, 6, 15.6, 9, 4, 12, { color: pick(PAINT), kind: 5, win: 1.4 }); L.box(0, 32, 10.4, 12, .3, 7, { color: pick(PAINT), glow: .2 });
    K.bar(L.p(0, -8, 15), L.p(0, -8, 34), .25, { px: 1 }); K.beacon(L.p(0, -8, 34.5), pick(NEON), { size: 1.6, rate: .4 }); K.pool(L.x, L.z, 55, .55, [1, .7, .42]);
  };
  for (const [make, deg, r, keepR, h] of [[tower, 20, 330, 20, 64], [tower, 132, 345, 20, 52], [tower, 186, 420, 20, 78], [tower, 262, 640, 20, 58], [farm, 60, 270, 30], [farm, 226, 820, 30], [smelter, 160, 480, 30], [smelter, 238, 330, 30], [smelter, 340, 640, 30], [hulk, 96, 300, 32], [hulk, 172, 640, 32], [hulk, 38, 720, 32]]) {
    let [x, z] = B(deg, r); for (let k = 1; k < 24 && (!free(x, z, keepR) || onWay(x, z)); k++) [x, z] = B(deg + (k % 2 ? 1 : -1) * k * 2.2, r + k * 5);
    if (!free(x, z, keepR * .8)) continue;
    keep(x, z, keepR); make(spot(K, x, z, rnd() * TAU), h);
  }

  // The crust is made of clumps. Each is four to six homes, sheds and stacks with shared walls round a taller core, tied
  // by ducts, tarps and roof decks. Clear lanes run between them. Light is amber, with one neon color for each quarter
  // that has a landlord.

  const clump = (L, R, thin) => {
    const n = 4 + Math.floor(rnd() * 3), a0 = rnd() * TAU, parts = [], core = span(13, 24) * (thin ? .7 : 1), hue = pick(NEON);
    L.box(0, 0, -2.6, R * 1.5, 3, R * 1.5, { color: pick([0x6a665e, 0x7a7468, 0x5a5751, 0x857a68]), kind: 2, gloss: .1 });
    L.box(0, 0, -1, R * .62, core, R * .58, { color: pick(GRIME), kind: rnd() < .5 ? 5 : 2, win: .75 }); L.box(0, 0, core - 1.2, R * .66, .8, R * .62, { color: RUST }); L.box(span(-3, 3), span(-3, 3), core - .6, R * .24, span(3, 6), R * .22, { color: pick(PAINT), kind: 2, win: 1.3 });
    for (let j = 0; j < 4; j++) { const p = L.p(span(-.27, .27) * R, span(-.25, .25) * R, core - .5); near.box(p.x, p.y, p.z, span(1, 3), span(.8, 2.4), span(1, 3), { color: pick([...PAINT, 0x9a9f98, 0x9a9f98]), yaw: L.yaw }); } { const p = L.p(-R * .3, R * .1, core - .2), q = L.p(R * .3, R * .2, core - .2); near.beam(p, q, .7, .7, { color: 0xc85f2c }); for (const e of [-1, 1]) near.beam(L.p(e * R * .32, -R * .3, core + .6), L.p(e * R * .32, R * .3, core + .6), .15, .15, { color: 0x9a9f98 }); }
    if (rnd() < .5) { L.drum(R * .2, -R * .16, core - 1, 1.5, 1.2, span(6, 14), { color: RUST, seg: 8 }); }
    for (let i = 0; i < n; i++) {
      const t = a0 + (i + span(-.14, .14)) / n * TAU, d = R * span(.56, .72), w = R * span(.46, .74), k = R * span(.4, .62), h = span(5, 13) * (thin ? .8 : 1), Q = L.turn(Math.sin(t) * d, Math.cos(t) * d, -t + span(-.1, .1)), kind = rnd(), c = pick([...GRIME, ...GRIME, ...PAINT]);
      let top = h;
      if (kind < .2) { const D = K.dome(Q.x, Q.z, w * .52, { poor: true, type: pick(['geo', 'hex', 'hex']), win: 1, ring: rnd() < .5 ? 1 : 0, ringColor: pick([HUE.amber, HUE.amber, hue]) }); top = D.top - Q.y + D.H * .5; }
      else if (kind < .42) { const m = 2 + Math.floor(rnd() * 2), l = Math.round(k / 6); for (let y = 0; y < m; y++) for (let x = 0; x < l; x++) if (y < 1 || rnd() < .8) Q.box(span(-1, 1), (x - (l - 1) / 2) * 5.6, y * 5.2 - .5, w * span(.8, 1), 5, 5.3, { color: pick(PAINT), kind: 2, win: rnd() < .55 ? 1.2 : 0 }); top = m * 5.2 - .5; }
      else {
        Q.box(0, 0, -1.5, w, h + 1.5, k, { color: c, kind: rnd() < .6 ? 5 : 2, win: .7 }); Q.box(0, 0, h, w + .8, .6, k + .8, { color: pick([RUST, ...GRIME]) });
        if (kind < .62) for (let j = 0; j < 3; j++) { K.beam(Q.p(-w * .44, (j - 1) * k * .3, h + 1.2), Q.p(w * .44, (j - 1) * k * .3, h + 1.2), k * .2, 2.4, { color: pick(GRIME), kind: 2 }); Q.box(0, (j - 1) * k * .3 + k * .115, h + .8, w * .8, 1.2, .3, { color: HUE.amber, glow: rnd() < .4 ? .1 : span(.6, 1.4) }); }
        else { Q.box(span(-.2, .2) * w, span(-.2, .2) * k, h + .5, w * .36, span(2, 4), k * .34, { color: pick(PAINT), kind: 2, win: 1.2 }); if (rnd() < .5) Q.drum(-w * .3, k * .2, h + .4, 1.5, 1.5, 3, { color: RUST, seg: 8 }); }
      }
      Q.box(span(-.2, .2) * w, k / 2 + .4, -.4, 3.4, 4.4, .6, { color: rnd() < .5 ? HUE.hazard : hue, kind: rnd() < .5 ? 7 : 0, glow: .3 }); parts.push([Q, top, k]);
      if (rnd() < .3) Q.box(w * .34, k / 2 + .5, 2, 1.1, 4.6, .5, { color: hue, glow: 1.3 });
      if (rnd() < .06) K.letters(pick(['SCRAP', 'PARTS', 'SUITS', 'WELD', 'AIR', 'TOW', 'RENT', 'EAT', 'BEDS']), { at: Q.p(0, k / 2 + .5, Math.max(6, top - 1)), yaw: Q.yaw, size: 2.8, mode: 'lit', color: hue, glow: 1.9, back: 0x1a1a1c });
      for (let j = 0; j < 2; j++) { const q = Q.p(span(-.5, .5) * w, k / 2 + span(1.5, 4)); near.box(q.x, at(q.x, q.z) - .3, q.z, span(1, 2.6), span(1, 2.2), span(1, 2.6), { color: pick([...PAINT, ...GRIME]), kind: 2, yaw: rnd() * 3 }); }
      if (rnd() < .16) people.add(Q.p(span(-.4, .4) * w, k / 2 + span(3, 7)), rnd() * TAU, { color: pick(SUITS), sway: .8 });
    }

    // Neighbors share a duct or a tarp, and some hang a walkway on the core.

    parts.forEach(([Q, h], i) => {
      const [Q2, h2] = parts[(i + 1) % n], a = Q.p(0, 0, Math.max(2.4, h - 1.6)), b = Q2.p(0, 0, Math.max(2.4, h2 - 1.6)), t = rnd();
      if (t < .4) K.beam(a, b, 1.6, 1.6, { color: pick([RUST, 0x9a9f98, HUE.patch]) }); else if (t < .75) K.beam(up(a, 2.2), up(b, 2.2), span(4, 8), .2, { color: pick(PAINT), glow: .12 });
      if (rnd() < .4) K.beam(Q.p(0, 0, h - .3), L.p(0, 0, core - 2), 1.8, .5, { color: 0x8a8f94 });
      if (rnd() < .35) { const q = Q.p(0, 0, h + .4); K.bar(q, up(q, span(5, 11)), .16, { px: .9, seg: 4 }); K.beacon(up(q, 11), pick([HUE.ruby, HUE.amber, hue]), { size: 1, rate: .4 }); }
    });
  };
  const built = [];
  let made = 0, last = null;
  for (let r = 100; r < 1080; r += 80) for (let i = 0, n = Math.floor(TAU * r / 81); i < n; i++) {
    const deg = (i + (Math.floor(r / 80) % 2) * .5 + span(-.1, .1)) / n * 360, q = r + span(-9, 9), [x, z] = B(deg, q), out = Math.max(0, (q - 780) / 300);
    let R = span(33, 39) * (1 - out * .25);
    if (rnd() < out * .85) { last = null; continue; }
    if (onWay(x, z) || !free(x, z, R * .74)) { R = 17; if (onWay(x, z) || !free(x, z, R)) { last = null; continue; } }
    const L = spot(K, x, z, face(Math.sin(deg * D2R), -Math.cos(deg * D2R)) + span(-.2, .2), undefined, .085), g = B(deg + 360 / n * .5, q);
    if (R < 20) { if (rnd() < .5) hab(L, 34); else stacks(K, L, -4, -5, 1, 4, 4, [...PAINT, ...GRIME], { lit: .5 }); } else clump(L, R, out > .2);
    await K.rest();
    built.push([x, z, R < 20 ? 14 : R * 1.04]);

    // A pipe bridge over the lane to the last clump, a lamp in the lane, and light on the ground.

    if (last && R > 20 && rnd() < .45 && Math.hypot(last[0] - x, last[1] - z) < 120) { const a = P(last[0], 13, last[1]), b = P(x, 13, z); for (const e of [-.9, .9]) K.beam(up(a, e), up(b, e), .9, .9, { color: e > 0 ? 0xc85f2c : 0x9a9f98 }); if (rnd() < .4) string(k => up(a.clone().lerp(b, k), -1), 9, .8); }
    last = [x, z];
    K.pool(x + 14, z + 10, span(48, 74), span(.3, .55), rgb(rnd() < .8 ? pick([HUE.amber, 0xffa060, 0xff9040, 0xffc890]) : NEON[Math.floor(deg / 45) % 3])); made++;
    if (free(...g, 2)) { near.bar(P(g[0], -.5, g[1]), P(g[0], 9, g[1]), .16); K.beacon(P(g[0], 9.3, g[1]), pick([HUE.amber, 0xffd9a0, HUE.amber, ...NEON]), { size: 1, mode: rnd() < .2 ? 'flicker' : 'steady' }); K.pool(g[0], g[1], 34, .4, rgb(HUE.amber)); if (rnd() < .5) people.add(P(g[0] + 2, 0, g[1] + 1), rnd() * TAU, { color: pick(SUITS), sway: 1 }); }
  }

  // Flatbeds cross the crater by the avenues.

  for (const [i, a, b] of [[0, 12, 211], [1, 110, 330], [2, 66, 243]]) { const lane = (d, r, s) => { const [x, z] = B(d, r), t = d * D2R; return new V(x + Math.cos(t) * s, 0, z + Math.sin(t) * s); }; for (const [d, k] of [[a, 0], [b, .5], [a, .55], [b, .1]]) rolling.push({ path: path(K, [lane(d, 270, 3), lane(d, 480, 3), lane(d, 700, 3), lane(d, 890, 3), lane(d, 905, 0), lane(d, 890, -3), lane(d, 700, -3), lane(d, 480, -3), lane(d, 270, -3), lane(d, 255, 0)], { ride: .5, bend: .35, n: 200 }), T: 150 + i * 13, ph: k + i * .2, color: pick([0xa8452e, 0x2f7d78, 0xc08a2c, 0x8f8a80, 0x3a5f8c]), s: 1.1 }); }

  const web = cableWeb(K, { WEB, near, pick, span, up, string });

  await K.rest();

  // The street round the club: food stalls in rows, cable drums, parked hoppers, vents that steam, and lamps on wires overhead.

  const steam = haze(K), plaza = [];
  {
    let seed = 77; const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, some = a => a[r() * a.length | 0], [cx, cz] = CLUB, L0 = spot(K, cx, cz, face(.55, .83)), put = [], room = (q, m) => !onWay(q.x, q.z) && put.every(([x, z, e]) => Math.hypot(x - q.x, z - q.z) > e + m) && taken.every(([x, z, e]) => (x === cx && z === cz) || Math.hypot(x - q.x, z - q.z) > e * .66 + m), dim = c => new THREE.Color(c).multiplyScalar(.7);
    const door = t => Math.abs(t - Math.PI / 2 - .1) < .34;
    for (let i = 0; i < 2400 && put.length < 190; i++) {
      await K.rest();
      const t = r() * TAU, k = r(), q = L0.p(Math.cos(t) * lerp(200, 292, k), Math.sin(t) * lerp(168, 262, k)), kind = put.length % 15 < 9 ? 0 : [1, 1, 2, 3, 3, 4][put.length % 15 - 9], m = [4, 3, 11, 2.6, 5][kind];
      if (door(t) || !room(q, m)) continue;
      put.push([q.x, q.z, m]); plaza.push([q.x, q.z, m]);
      const Q = spot(K, q.x, q.z, L0.yaw + (r() < .7 ? Math.round(r() * 4) * Math.PI / 2 : r() * TAU), undefined, .1), b = (...a) => Q.box(...a, near), c = some(NEON), hue = some(PAINT);
      if (kind === 0) {

        // A stall: counter, back wall with goods, striped awning, a tube light and customers.

        Q.box(0, -1.7, -.4, 6, 3.6, .5, { color: hue, kind: 5 }); b(0, 1.2, -.3, 5.6, 1.5, 1.2, { color: some(GRIME), kind: 2 }); b(0, 1.2, 1.2, 6, .14, 1.6, { color: 0xb09a78 });
        for (let j = 0; j < 7; j++) b(-2.7 + j * .9, .9, 3.4 - Math.abs(j - 3) * .04, .9, .14, 5, { color: j % 2 ? 0xd8cfba : hue, glow: .22 }); for (const e of [-2.9, 2.9]) near.bar(Q.p(e, 3.1), Q.p(e, 3.1, 3.4), .1, { color: RUST, seg: 4 });
        Q.box(0, 1.6, 3.05, 5.4, .16, .2, { color: some([HUE.amber, 0xffd9a0, c]), glow: 2.2 }); Q.box(0, -1.3, 1.3, 5, 1.4, .2, { color: 0xffb870, glow: .7 });
        for (let j = 0; j < 8; j++) b(-2.5 + j * .7, 1.2, 1.34, .45, .3 + r() * .5, .6, { color: some([0xd86a3a, 0x8ab04a, 0xe8d8b0, 0x5a8ab0, 0xc84a5a]), glow: .35 });
        if (r() < .5) { Q.box(3.3, 2, 3, .3, 3, 1.3, { color: 0x15161a }); for (const e of [-.2, .2]) Q.box(3.3 + e, 2, 3.2, .1, 2.6, 1, { color: c, glow: 1.5 }); }
        people.add(Q.p(0, -.2), Q.yaw, { color: some(SUITS), sway: 1 }); for (let j = 0; j < 1 + r() * 2.4; j++) people.add(Q.p(-2 + j * 1.6 + r(), 3.4 + r() * 1.6), Q.yaw + Math.PI + r() - .5, { color: some(SUITS), sway: 1 });
        K.pool(q.x, q.z, 17, .5, rgb(r() < .7 ? HUE.amber : c));
      } else if (kind === 1) {

        await K.rest();

        // Cable drums, one on its side and one that serves as a table.

        const h = 1.5 + r() * .7; for (const e of [-1, 1]) near.bar(Q.p(e * .95, 0, h - .2), Q.p(e * 1.2, 0, h - .2), h, { color: 0x9a7a4e, seg: 16, open: false }); near.bar(Q.p(-.95, 0, h - .2), Q.p(.95, 0, h - .2), h * .72, { color: some([0x24262a, 0x9a3a24, 0x2f6a74]), seg: 14 });
        Q.drum(3, 1.4, -.1, .5, .5, 1.1, { color: 0x6a5a48, seg: 8 }, near); Q.drum(3, 1.4, 1, 1.3, 1.3, .16, { color: 0x9a7a4e, seg: 14 }, near); near.box(...Q.p(3, 1.4, 1.16).toArray(), .4, .4, .4, { color: 0xffc070, glow: 2 }); people.add(Q.p(3.2, 3.1), Q.yaw + Math.PI, { color: some(SUITS), sway: 1 });
        for (let j = 0; j < 4; j++) b(-3 - r() * 1.6, -2 + j * 1.3, -.2, 1 + r(), .9 + r() * 1.2, 1 + r() * .5, { color: some(PAINT), kind: 2 });
      } else if (kind === 2) {

        // A parked hopper with cones, a fuel cart and its mechanic.

        hopper(K, Q, 0, 0, 0, { s: .72, color: some([0xb8b4a8, 0xb23a28, 0x2a6f78, 0xd09a24]), trim: c }); for (let j = 0; j < 8; j++) { const a = j / 8 * TAU, p = Q.p(Math.cos(a) * 8, Math.sin(a) * 9, -.1); near.drum(p.x, p.y, p.z, .4, .08, 1, { seg: 6, color: 0xff7a2a, glow: .6 }); }
        Q.box(6, 3, 0, 2.2, 1.7, 3.2, { color: 0xd09a24, kind: 2 }); near.sag(Q.p(6, 3, 1.4), Q.p(1.6, 0, 2), .12, .2, 6, { color: 0x1c1c1e }); people.add(Q.p(4.4, .6), Q.yaw + 1.6, { color: 0xc85f2c, sway: .6 }); K.pool(q.x, q.z, 24, .5, rgb(c));
      } else if (kind === 3) {

        // A vent: a grated curb with a warm throat. Its steam rises straight and freezes away.

        Q.drum(0, 0, -.3, 2, 1.7, 1.3, { color: 0x6a665e, kind: 5, seg: 10 }); Q.drum(0, 0, 1, 1.3, 1.3, .1, { color: 0xff8a40, glow: .9, seg: 10 }, near); for (let j = -2; j <= 2; j++) b(j * .5, 0, 1.12, .12, .1, 2.6, { color: RUST });
        const f = r(); for (const [w, h, s] of [[.8, 9, .1], [1.5, 15, .055]]) steam.grid(9, 7, (u, v) => new V(q.x + Math.cos(u * TAU) * w * (1 + v * 2.4) + v * v * 3, q.y + 1 + v * h, q.z + Math.sin(u * TAU) * w * (1 + v * 2.4)), 0xffd9b8, (u, v) => s * (1 - v) ** 1.5, { soft: 1, beat: [f, .23, .7] });
      } else {

        // A crew on a break round a heater, on crates.

        Q.drum(0, 0, -.1, .8, .9, 1.4, { color: RUST, seg: 9 }); Q.drum(0, 0, 1.3, .8, .6, .3, { color: 0xff6a20, glow: 2.6, seg: 9 }); for (let j = 0; j < 5; j++) { const a = j / 5 * TAU + r() * .5; b(Math.cos(a) * 3.4, Math.sin(a) * 3.4, -.1, 1, .8, 1, { color: some(PAINT), kind: 2 }); people.add(Q.p(Math.cos(a) * 2.5, Math.sin(a) * 2.5), Q.yaw + a - Math.PI / 2, { color: some(SUITS), sway: 1 }); } K.pool(q.x, q.z, 18, .6, [1, .5, .22]);
      }
    }

    // Crates, pipes, planks and patched hoses lie about, and people cross between the stalls.

    for (let i = 0, n = 0; i < 1600 && n < 560; i++) {
      const t = r() * TAU, k = r(), q = L0.p(Math.cos(t) * lerp(166, 296, k), Math.sin(t) * lerp(130, 266, k)); if ((door(t) && k < .5) || put.some(([x, z, e]) => Math.hypot(x - q.x, z - q.z) < e + .4) || taken.some(([x, z, e]) => !(x === cx && z === cz) && Math.hypot(x - q.x, z - q.z) < e * .6)) continue;
      await K.rest();
      const y = at(q.x, q.z) - .1, yaw = r() * TAU, j = onWay(q.x, q.z) ? n++ % 2 : n++ % 6;
      if (j < 2) people.add(new V(q.x, y, q.z), yaw, { color: some(SUITS), sway: 1 });
      else if (j === 2) for (let e = 0; e < 3; e++) near.box(q.x + r() * 2.4, y + (e === 2 ? 1.1 : 0), q.z + r() * 2.4, 1 + r(), 1.1, 1 + r(), { color: some(PAINT), kind: 2, yaw: yaw + e, glow: .06 });
      else if (j === 3) for (let e = 0; e < 4; e++) near.bar(new V(q.x - Math.cos(yaw) * 3 - Math.sin(yaw) * e * .5, y + .35, q.z - Math.sin(yaw) * 3 + Math.cos(yaw) * e * .5), new V(q.x + Math.cos(yaw) * 3 - Math.sin(yaw) * e * .5, y + .35, q.z + Math.sin(yaw) * 3 + Math.cos(yaw) * e * .5), .22, { color: some([RUST, 0x9a9f98, 0x6a7a80]), seg: 6 });
      else if (j === 4) near.box(q.x, y, q.z, 5 + r() * 4, .22, 3 + r() * 3, { color: some(GRIME), kind: 2, yaw });
      else { near.drum(q.x, y, q.z, .6, .6, 1.5, { color: some(PAINT), seg: 9, glow: .06 }); near.drum(q.x + 1.4, y, q.z + .4, .6, .6, 1.5, { color: some(GRIME), seg: 9 }); near.box(q.x + .6, y + 1.5, q.z, .5, .5, .5, { color: 0xffc070, glow: 1.8 }); }
    }

    // Poles stand in two rings. Wires with lamps and pennants run from the wall of the club to the next blocks.

    const pole = Array.from({ length: 22 }, (_, i) => { const t = (i + .5) / 22 * TAU; return [t, L0.p(Math.cos(t) * 212, Math.sin(t) * 180), L0.p(Math.cos(t) * 282, Math.sin(t) * 250)]; }), top = (p, h) => P(p.x, h, p.z);
    const wire = (a, b, s) => { const len = a.distanceTo(b), n = Math.max(3, Math.round(len / 7)); near.sag(a, b, .07, .06, 8, { color: 0x1c1c1e, px: .6 }); for (let j = 1; j < n; j++) { const e = j / n, p = a.clone().lerp(b, e); p.y -= 4 * .06 * len * e * (1 - e) + .5; near.drum(p.x, p.y - .3, p.z, .5, .2, .4, { seg: 6, color: 0x2a2826 }); K.beacon(p, dim(j % 4 === s % 4 ? NEON[s % NEON.length] : 0xffc27a), { size: .55, mode: (j + s) % 11 ? 'steady' : 'flicker', gone: 900 }); } };
    pole.forEach(([t, a, b], i) => { if (onWay(a.x, a.z) || onWay(b.x, b.z)) return; for (const p of [a, b]) { K.bar(P(p.x, -.5, p.z), top(p, 12.6), .2, { color: RUST, px: .8 }); near.box(p.x, at(p.x, p.z) + 11, p.z, 1.1, 1.4, .8, { color: 0x6a5f52, kind: 2 }); } wire(top(a, 12), top(b, 12), i); const [, c, d] = pole[(i + 1) % 22]; if (!door(t)) wire(top(a, 12), top(i % 2 ? d : c, 11.5), i + 3); });
  }

  // The open ground between the blocks. Vignettes fill it where there is room, most of them near a street or a block.
  // They sit in square cells, and each cell shows only near the camera. INVENTED.

  const walks = [];
  {
    let seed = 4242; const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, some = a => a[r() * a.length | 0], put = [], cells = new Map(), CELL = 300, [cx, cz] = CLUB, SKIN = [0xb0785a, 0x7a4e38, 0xd0a080];
    const clear = (x, z, m) => !onWay(x, z) && built.every(([a, b, e]) => Math.hypot(a - x, b - z) > e + m) && put.every(([a, b, e]) => Math.hypot(a - x, b - z) > e + m) && taken.every(([a, b, e], i) => Math.hypot(a - x, b - z) > (i === 0 ? 292 : i === 1 ? 0 : i === 3 ? e * .7 : e) + m);
    const edge = (x, z) => built.reduce((m, [a, b, e]) => Math.min(m, Math.hypot(a - x, b - z) - e), 1e9), street = (x, z) => { const dx = x - X, dz = z - Z, R = Math.hypot(dx, dz), d = Math.atan2(dx, -dz) / D2R; return Math.min(...AV.map(a => Math.cos((d - a) * D2R) > 0 ? Math.abs(Math.sin((d - a) * D2R)) * R : 1e9)); };
    const body = (Q, a, b, t, S, { pose: how = 0, h = 0, color = some(SUITS) } = {}) => { const q = Q.turn(a, b, t), y = h + (how === 1 ? -.45 : 0), o = { color, glow: .2 }; if (how !== 1) for (const e of [-.2, .2]) q.box(e, 0, y, .26, .85, .3, { color: 0x4a4640, glow: .12 }, S); else q.box(0, .35, y + .85, .6, .28, .9, o, S); q.box(0, 0, y + .85, .64, .8, .42, o, S); for (const e of [-1, 1]) S.beam(q.p(e * .42, 0, y + 1.55), q.p(e * (how === 2 ? .8 : .5), how === 2 ? .5 : .28, y + (how === 2 ? 1.9 : 1)), .18, .18, o); q.box(0, 0, y + 1.7, .44, .46, .44, { color: how === 1 ? some(SKIN) : 0xe4ded0, glow: .22 }, S); q.box(0, .2, y + 1.8, .34, .2, .1, { color: HUE.amber, glow: 1.2 }, S); };
    const lampRow = (S, a, b, n) => { for (const p of [a, b]) S.bar(p.clone().setY(p.y - 4.6), p, .09, { color: RUST, seg: 4 }); let was = a; for (let i = 1; i <= n; i++) { const e = i / n, p = a.clone().lerp(b, e); p.y -= 4 * .9 * e * (1 - e); S.beam(was, p, .05, .05, { color: 0x1c1c1e }); if (i < n) S.box(p.x, p.y - .35, p.z, .3, .34, .3, { color: i % 3 ? 0xffc27a : some(NEON), glow: 2.8 }); was = p; } };
    const crates = (Q, a, b, n, S) => { for (let i = 0; i < n; i++) { const w = 1 + r() * .9; Q.box(a + (i % 3) * 1.7 + r() * .4, b + Math.floor(i / 3) % 2 * 1.6, i > 4 ? 1.4 : -.2, w, 1.5, w, { color: some(PAINT), kind: 2, glow: .08 }, S); } };
    const puff = (q, k) => { const f = r(); steam.grid(8, 5, (u, v) => new V(q.x + Math.cos(u * TAU) * .5 * (1 + v * 3) + v * 1.2, q.y + v * 7, q.z + Math.sin(u * TAU) * .5 * (1 + v * 3)), 0xffe0c0, (u, v) => k * (1 - v) ** 1.5, { soft: 1, beat: [f, .3, .6] }); };
    const make = [

      // A food stall: a counter under a striped awning, a pot that steams, goods on shelves, stools and customers.

      (Q, S) => {
        const c = some(NEON), hue = some(PAINT), b = (...a) => Q.box(...a, S);
        b(0, -1.7, -.4, 6.4, 3.8, .4, { color: hue, kind: 5, glow: .1 }); b(0, 1.2, -.3, 6, 1.5, 1.2, { color: some(GRIME), kind: 2 }); b(0, 1.2, 1.2, 6.4, .14, 1.7, { color: 0xb09a78, glow: .2 }); b(0, -1.4, 1.4, 5.4, 1.5, .2, { color: 0xffb060, glow: .9 }); b(0, 1.7, 3.2, 5.8, .18, .2, { color: 0xffe0b0, glow: 2.4 });
        for (let j = 0; j < 7; j++) S.beam(Q.p(-2.9 + j * .97, -1.9, 3.9), Q.p(-2.9 + j * .97, 3.4, 3.1), .94, .12, { color: j % 2 ? 0xe4dac4 : hue, glow: .28 }); for (const e of [-3.1, 3.1]) S.bar(Q.p(e, 3.2), Q.p(e, 3.2, 3.2), .09, { color: RUST, seg: 4 });
        for (let j = 0; j < 7; j++) b(-2.6 + j * .85, -1.3, 1.6, .5, .4 + r() * .5, .5, { color: some([0xd86a3a, 0x8ab04a, 0xe8d8b0, 0x5a8ab0, 0xc84a5a]), glow: .5 }); Q.drum(1.6, 1.1, 1.34, .55, .6, .6, { color: 0x9aa0a4, seg: 10, glow: .15 }, S); Q.drum(1.6, 1.1, 1.95, .5, .5, .06, { color: 0xffa050, seg: 10, glow: 1.6 }, S); puff(Q.p(1.6, 1.1, 2), .2);
        b(3.9, 1.2, 1.6, .3, 3.2, 1.4, { color: 0x15161a }); for (const e of [-.2, .2]) b(3.9 + e, 1.2, 1.8, .1, 2.8, 1.1, { color: c, glow: 1.7 });
        body(Q, 0, .1, 0, S); for (let j = 0; j < 3; j++) { Q.drum(-2 + j * 1.8, 2.9, -.1, .3, .3, .8, { color: 0x8a6a48, seg: 7 }, S); if (r() < .8) body(Q, -2 + j * 1.8, 2.9, Math.PI + r() - .5, S, { pose: j % 2, h: j % 2 ? .4 : 0 }); }
        lampRow(S, Q.p(-7, 5, 4.6), Q.p(7, 5.5, 4.8), 8); const p = Q.p(0, 4); K.pool(p.x, p.z, 13, .28, rgb(r() < .6 ? HUE.amber : c));
      },

      // A tarp stretched from a wall of crates: somebody lives or sells under it.

      (Q, S) => {
        const hue = some(PAINT); for (let i = 0; i < 6; i++) S.beam(Q.p(-4 + i * 1.6, -3, 3.6 - Math.sin(i * 1.3) * .2), Q.p(-4 + i * 1.6, 3, 2.5 + Math.sin(i * 2.1) * .3), 1.62, .1, { color: i % 3 === 1 ? some(PAINT) : hue, glow: .16 }); for (const e of [-4.7, 4.7]) { S.bar(Q.p(e, 3.1), Q.p(e, 3.1, 2.8), .1, { color: RUST, seg: 4 }); S.beam(Q.p(e, 3.1, 2.7), Q.p(e * 1.3, 6, 0), .06, .06, { color: 0xb0a890 }); }
        crates(Q, -4, -3.6, 6, S); crates(Q, 1, -3.4, 5, S); Q.box(0, .2, -.1, 3.4, .5, 1.8, { color: 0x6a5a48, glow: .1 }, S); Q.box(.6, .2, .45, .5, .7, .5, { color: 0xffc070, glow: 2.8 }, S); body(Q, -2.2, 1, 1.5, S, { pose: 1 }); body(Q, 2.6, .8, -1.4, S, { pose: 1 }); if (r() < .5) body(Q, 0, 4.6, Math.PI, S); K.pool(Q.x, Q.z, 11, .22, [1, .62, .3]);
      },

      // A cargo sled on lit skids, its load strapped down, with a porter who pushes and a pile that waits.

      (Q, S) => { const c = some(NEON); Q.box(0, 0, .5, 3, .5, 6.4, { color: 0x8a8f94, kind: 2, glow: .06 }, S); for (const e of [-1.5, 1.5]) Q.box(e, 0, .3, .24, .24, 6.6, { color: c, glow: 2.2 }, S); for (let i = 0; i < 5; i++) Q.box((i % 2 - .5) * 1.4, -2 + Math.floor(i / 2) * 1.9, 1, 1.3, 1.2 + r(), 1.7, { color: some(PAINT), kind: 2, glow: .1 }, S); for (const b of [-1.6, 1.4]) S.beam(Q.p(-1.5, b, 2.7), Q.p(1.5, b, 2.7), .2, .06, { color: HUE.hazard, glow: .3 }); S.beam(Q.p(0, 3.2, .8), Q.p(0, 4.4, 1.7), .1, .1, {}); body(Q, 0, 4.8, Math.PI, S, { pose: 2 }); body(Q, 4, 0, 1.6, S); crates(Q, 4.6, -3, 7, S); },

      // A dice game on a cable drum, seven people round one hanging lamp.

      (Q, S) => { Q.drum(0, 0, -.1, .7, .7, 1, { color: 0x6a5a48, seg: 9 }, S); Q.drum(0, 0, .9, 1.5, 1.5, .16, { color: 0x3f8a5a, glow: .5, seg: 14 }, S); for (let i = 0; i < 4; i++) Q.box(-.6 + i * .4, .2 * (i % 2 ? 1 : -1), 1.06, .16, .16, .16, { color: 0xffffff, glow: 1 }, S); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; body(Q, Math.sin(a) * 2.5, -Math.cos(a) * 2.5, a, S, { pose: i % 3 }); } S.bar(Q.p(3.6, -2.6), Q.p(3.6, -2.6, 5), .1, { color: RUST, seg: 4 }); S.beam(Q.p(3.6, -2.6, 5), Q.p(0, 0, 4.4), .07, .07, {}); Q.drum(0, 0, 4, .9, .2, .45, { color: 0x2f6a5a, seg: 10 }, S); Q.drum(0, 0, 3.9, .5, .5, .1, { color: 0xffe0a8, glow: 4, seg: 10 }, S); crates(Q, -5, -4, 4, S); K.pool(Q.x, Q.z, 11, .35, [1, .8, .48]); },

      // Oil drums, hoses and a neon sign on a post over a slick that shines.

      (Q, S) => { const c = some(NEON); Q.drum(0, 0, -.25, 4.6, 4.4, .36, { color: 0x15161a, gloss: 1, seg: 18 }, S); Q.drum(.8, .4, .1, 2.6, 2.6, .05, { color: c, glow: .3, gloss: 1, seg: 16 }, S); for (let i = 0; i < 5; i++) Q.drum(-5 + i * 1.3, -3.8 + (i % 2), -.1, .6, .6, 1.6, { color: some(PAINT), seg: 9, glow: .09 }, S); S.bar(Q.p(4.4, -3), Q.p(4.4, -3, 7), .14, { color: RUST, seg: 5 }); for (const [y, w] of [[6.2, 2.6], [5.4, 1.7], [4.6, 2.2]]) Q.box(4.4, -2.7, y, w, .3, .2, { color: c, glow: 2.6 }, S); body(Q, 5.6, 0, 1.2, S); if (r() < .6) body(Q, 5.2, 1.9, -1.8, S); K.pool(Q.x, Q.z, 12, .28, rgb(c)); },
    ];

    // The brawl ring: posts, ropes, two fighters under four lamps, and a crowd on crates.

    const brawl = (Q, S) => {
      Q.box(0, 0, -.3, 11, 1.1, 11, { color: 0x7a6a56, kind: 2, glow: .1 }, S); Q.box(0, 0, .8, 10.4, .08, 10.4, { color: 0xc8b088, glow: .3 }, S); for (const a of [-5.2, 5.2]) for (const b of [-5.2, 5.2]) { S.bar(Q.p(a, b, .8), Q.p(a, b, 7), .16, { color: 0xe5342b, seg: 6 }); S.beam(Q.p(a, b, 7), Q.p(a * .5, b * .5, 7.4), .14, .14, {}); Q.box(a * .5, b * .5, 7, 1.4, .3, 1.4, { color: 0xfff0d0, glow: 4 }, S); } for (const y of [1.6, 2.3, 3]) for (const [a, b, c, d] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) S.beam(Q.p(a * 5.2, b * 5.2, y), Q.p(c * 5.2, d * 5.2, y), .1, .1, { color: y > 2 && y < 2.5 ? 0xffd23a : 0xff2f7a, glow: 1.2 });
      body(Q, -.9, 0, -Math.PI / 2, S, { pose: 2, h: .86, color: 0xe5342b }); body(Q, .9, .2, Math.PI / 2, S, { pose: 2, h: .86, color: 0x3a8cff });
      for (let i = 0; i < 34; i++) { const a = i / 34 * TAU, q = 8.6 + (i % 3) * 1.5; if (i % 3 === 2) Q.box(Math.sin(a) * q, -Math.cos(a) * q, -.2, 1.2, .9, 1.2, { color: some(PAINT), kind: 2, glow: .06 }, S); body(Q, Math.sin(a) * q, -Math.cos(a) * q, a, S, { pose: i % 4 === 0 ? 2 : 0, h: i % 3 === 2 ? .7 : 0 }); } K.pool(Q.x, Q.z, 26, .6, [1, .8, .55]);
    };

    // Two rings first, near the streets that people walk, then the rest.

    const drop = (x, z, m, fill) => { put.push([x, z, m]); const k = `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`; if (!cells.has(k)) cells.set(k, []); cells.get(k).push([x, z, fill, r() * TAU]); };
    for (let i = 0, n = 0; i < 3000 && n < 3; i++) { const [x, z] = B(r() * 360, 300 + r() * 330); if (clear(x, z, 14) && street(x, z) < 70 && put.every(([a, b]) => Math.hypot(a - x, b - z) > 300)) { drop(x, z, 14, brawl); n++; } }
    const [lx, lz] = [X - 296, Z + 392];
    for (let i = 0; i < 26000 && put.length < 520; i++) {
      await K.rest();
      const deep = i < 5000, [x, z] = deep ? [lx + (r() - .5) * 330, lz + (r() - .5) * 330] : B(r() * 360, 250 + 600 * Math.sqrt(r())), k = put.length % 9;
      if (clear(x, z, 7.4) && (deep || street(x, z) < 48 || edge(x, z) < 22 || r() < .12)) drop(x, z, 7.4, make[k < 3 ? 0 : k < 5 ? 1 : k < 6 ? 2 : k < 7 ? 3 : k < 8 ? 4 : 2]);
    }

    // The plaza before the club's wall, up to the door's own path.

    { const L0 = spot(K, cx, cz, face(.55, .83)); for (let i = 0, n = 0; i < 3000 && n < 46; i++) { const t = r() * TAU, k = 1.12 + r() * .5, a = Math.cos(t) * 150 * k, b = Math.sin(t) * 108 * k, q = L0.p(a, b); if ((b > 0 && Math.abs(a + b * .1) < 15) || onWay(q.x, q.z) || [...plaza, ...put, ...built].some(([x, z, e]) => Math.hypot(x - q.x, z - q.z) < e + 6)) continue; drop(q.x, q.z, 6.4, make[[0, 3, 1, 4, 2][n++ % 5]]); } }

    // Tire marks run beside the streets and cross the open ground.

    const marks = [];
    await K.rest();
    for (let i = 0; i < 130; i++) { let [x, z] = i < 34 ? [lx + (r() - .5) * 260, lz + (r() - .5) * 260] : B(r() * 360, 260 + 560 * Math.sqrt(r())), a = r() * TAU, bend = (r() - .5) * .16; const pts = []; for (let k = 0; k < 13; k++) { if (built.some(([p, q, e]) => Math.hypot(p - x, q - z) < e) || taken.some(([p, q, e], n) => n !== 1 && n !== 0 && Math.hypot(p - x, q - z) < e * .9)) break; pts.push([x, z, a]); x += Math.sin(a) * 6; z += Math.cos(a) * 6; a += bend; } if (pts.length > 4) marks.push(pts); }
    for (const pts of marks) { const [x, z] = pts[pts.length >> 1], k = `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`; if (cells.has(k)) cells.get(k).push([x, z, (Q, S) => { for (let i = 1; i < pts.length; i++) for (const e of [-1.3, 1.3]) { const [ax, az, a] = pts[i - 1], [bx, bz, b] = pts[i]; S.beam(P(ax + Math.cos(a) * e, .04, az - Math.sin(a) * e), P(bx + Math.cos(b) * e, .04, bz - Math.sin(b) * e), .5, .08, { color: 0x514a41 }); } }, 0]); }
    await K.rest();
    for (const [k, list] of cells) { await K.rest(); const [i, j] = k.split(',').map(Number), x = (i + .5) * CELL, z = (j + .5) * CELL; detail(P(x, 0, z), 620, S => { for (const [a, b, fill, yaw] of list) fill(spot(K, a, b, yaw), S); }); }

    // Walkers go from stall to stall.

    const stops = put.filter(([, , m]) => m < 10);
    for (let i = 0; i < 60 && i < stops.length; i++) { if (i % 10 === 0) await K.rest(); const [x, z] = stops[i * 37 % stops.length], next = stops.filter(([a, b]) => { const d = Math.hypot(a - x, b - z); return d > 18 && d < 75; }), to = next.length ? next[i % next.length] : null; if (!to) continue; const d = Math.hypot(to[0] - x, to[1] - z), sx = -(to[1] - z) / d * 8, sz = (to[0] - x) / d * 8; walks.push({ a: P(x + sx, 0, z + sz), b: P(to[0] + sx, 0, to[1] + sz), d, ph: r() * 2, id: people.add(P(x, 0, z), 0, { color: some(SUITS) }) }); }
  }

  // The freeport's scan gates stand over the carriers' lane. A sheet of blue light sweeps through each one.

  await K.rest();
  const sweep = live(K);
  for (const [a, b, t] of [[-90, 52, 0], [-89, -34, 0], [10, 62, 0], [9.5, -30, 0], [-34, 118, Math.PI / 2]]) {
    const Q = pl.turn(a, b, t), o = { move: 'shuttle', to: new V(Q.f.x * 13, 0, Q.f.z * 13), mphase: (a + b) * .01, mrate: .11 };
    for (const f of [-7, 7]) { for (const e of [-6, 6]) { Q.box(e, f, -.5, 1.1, 9.5, 1.1, { color: 0x8a96a2, kind: 2, glow: .08 }); Q.box(e * .885, f, .4, .5, 8, 1.4, { color: HUE.bluesun, glow: 2 }); } Q.box(0, f, 8.8, 13.4, 1, 1.3, { color: 0x8a96a2, kind: 2, glow: .08 }); Q.box(0, f, 8.3, 10.6, .5, 1.5, { color: HUE.bluesun, glow: 2 }); }
    for (const e of [-6, 6]) Q.box(e, 0, 8.9, .6, .6, 14, { color: 0x8a96a2, glow: .08 });
    sweep.put(o, S => { const g = Q.turn(0, -6.5); S.beam(g.p(-5.4, 0, .5), g.p(5.4, 0, .5), .4, .12, { color: 0x9ad0ff, glow: 3 }); for (const e of [-5.4, 5.4]) S.beam(g.p(e, 0, .5), g.p(e, 0, 8.4), .2, .2, { color: 0x9ad0ff, glow: 3 }); });
    const p = Q.p(0, 0); K.pool(p.x, p.z, 26, .3, [.2, .5, 1]);
  }
  await K.rest();
  sweep.done(1500);
  await K.rest();
  steam.mesh();

  // ---------- everything that moves ----------

  await K.rest();
  people.build();

  await K.rest();

  // Guard drones patrol the freeport with a search cone each.

  const GUARDS = 5, guards = K.copies(S => { S.box(0, -.3, 0, 2.2, .8, 3, { color: 0x59646e, kind: 2, glow: .15 }); S.box(0, -.7, .8, 1, .5, 1, { color: 0xeaf4ff, glow: 4 }); for (const a of [-1, 1]) for (const b of [-1, 1]) { S.beam(new V(0, .1, 0), new V(a * 2.4, .3, b * 2.2), .2, .2, {}); S.drum(a * 2.4, .2, b * 2.2, 1.1, 1.1, .25, { seg: 12, color: HUE.bluesun, glow: 1.4 }); } }, Array.from({ length: GUARDS }, () => new THREE.Matrix4()), { moving: true });
  const lifts = hoists(K, lifting.length + turning.length, [0x3a6fb0, 0xb8bcc0, 0x3a5f8c, 0xa9a397, 0xc85f2c, 0xd8d2c4]);
  const jibs = turning.length ? K.copies(jib, turning.map(() => new THREE.Matrix4()), { moving: true }) : null;
  const wheels = K.copies(truck, rolling.map(() => new THREE.Matrix4()), { moving: true }), o = {};
  rolling.forEach((r, i) => wheels.setColorAt(i, new THREE.Color(r.color)));
  const fx = effects(K, { cones: beams.length + flying.length * 2 + GUARDS, discs: flying.length * 2 + rolling.length + welds.length + GUARDS, dots: flying.length * 3, welds });
  const beam0 = fx.take('cone', beams.length), lamp0 = fx.take('disc', rolling.length), weld0 = fx.take('disc', welds.length), fly = flights(K, fx, flying), guard0 = fx.take('cone', GUARDS), spot0 = fx.take('disc', GUARDS);

  return {
    update(t, dt, cam, d) {
      palace.visible = d < 6000;
      for (const [m, p, far] of gates) m.visible = cam.position.distanceTo(p) < far;
      web(t, dt, cam);
      for (const w of walks) { const u = (t * 1.1 / w.d + w.ph) % 2, k = u > 1 ? 2 - u : u; o.x = lerp(w.a.x, w.b.x, k); o.z = lerp(w.a.z, w.b.z, k); o.y = lerp(w.a.y, w.b.y, k) + Math.abs(Math.sin(k * w.d * .9)) * .3; o.yaw = Math.atan2(w.b.x - w.a.x, w.b.z - w.a.z) + (u > 1 ? Math.PI : 0); people.set(w.id, o, { s: 1.15 }); }
      people.update(t, cam); sweep.show(d);
      guards.visible = d < 2600;
      for (let i = 0; i < GUARDS; i++) { const a = t * .06 * (i % 2 ? 1 : -1) + i * 1.257, q = pl.p(Math.cos(a) * (120 + i * 18), Math.sin(a * 2 + i) * 110, 27 + i * 2 + Math.sin(t * .6 + i) * 1.5), sx = Math.sin(t * .5 + i * 2) * 13, sz = Math.cos(t * .37 + i) * 13, k = d < 2600 ? 1 : 0; o.x = q.x; o.y = q.y; o.z = q.z; o.yaw = a; pose(guards, i, o); fx.cone(guard0 + i, q.x, q.y - 1, q.z, sx, pl.y - q.y, sz, 34, 9, .16 * k, .28 * k, .48 * k); fx.disc(spot0 + i, q.x + sx, q.z + sz, 10, .22 * k, .36 * k, .58 * k); }
      guards.instanceMatrix.needsUpdate = true;
      fx.show(d < 7000); fly(t, d < 7000);
      lifting.forEach((g, i) => work(lifts, i, g, t, 34, i * .31));

      // Crane jibs sweep back and forth with a load that swings a little behind them.

      turning.forEach((c, i) => {
        const y = c.a + Math.sin(t * .045 + i * 2) * 1.1, swing = Math.cos(t * .045 + i * 2) * .035, r = c.s * (62 + 18 * Math.sin(t * .05 + i));
        o.x = c.p.x; o.y = c.p.y; o.z = c.p.z; o.yaw = y; pose(jibs, i, o, { s: c.s });
        const top = c.p.y + 1.5 * c.s; lifts.lift(lifting.length + i, c.p.x + Math.sin(y - swing) * r, top - c.p.drop * (.72 + .18 * Math.sin(t * .11 + i)), c.p.z + Math.cos(y - swing) * r, y + .4 * Math.sin(t * .2 + i), top);
      });
      if (turning.length) jibs.instanceMatrix.needsUpdate = true;
      lifts.show(d); lifts.flush(); wheels.visible = d < 2000; jibs.visible = d < 5000;
      rolling.forEach((r, i) => { r.path.get(t / r.T + r.ph, o); pose(wheels, i, o, { s: r.s ?? 1, pitch: -Math.atan(o.slope) }); fx.disc(lamp0 + i, o.x + Math.sin(o.yaw) * 15, o.z + Math.cos(o.yaw) * 15, 11, .55, .48, .36); });
      wheels.instanceMatrix.needsUpdate = true;

      // The beams dim for a camera that looks down from among them.

      const cx = cam.position.x - CLUB[0], cz = cam.position.z - CLUB[1], inside = cam.position.y > beams[0].p.y + 60 ? Math.min(1, Math.max(0, (Math.hypot(cx, cz) - 260) / 140)) : 1, dim = .5 * inside;
      beams.forEach((b, i) => { const s = Math.sin(t * .35 + b.ph) * .32, c = Math.cos(t * .27 + b.ph * 1.3) * .3; fx.cone(beam0 + i, b.p.x, b.p.y, b.p.z, b.a.x + s, 1, b.a.z + c, 260, 15, b.c[0] * dim, b.c[1] * dim, b.c[2] * dim); });
      welds.forEach((_, i) => fx.weld(weld0 + i, i, t, 34));
      fx.flush();
    },
  };
}

// ---------- the cable web ----------

// Crooked masts hold a web of sagging cable. Homes hang from it and sway in the vertex shader, and a market fills half
// a ship's hull that hangs by its nose. A freight cage lands on the market every CAGE seconds and the web bobs.

function cableWeb(K, { WEB, near, pick, span, up, string }) {
  const { THREE, V, HUE, P, at, rnd, lerp, ring, TAU } = K, [MX, MZ] = WEB, MY = at(MX, MZ), R0 = 322, G = 1.25, SULFUR = 0x8a8258, FOIL = 0x8f8d84;
  const dot = (p, size = 1.5, k = 1, c = pick(NEON)) => K.beacon(p, new THREE.Color(c).multiplyScalar(Math.min(k, 1.6)), { size: size * .8, mode: rnd() < .06 ? 'flicker' : 'steady' });

  // A scrap anchor: a crumbling block with a hook.

  const stake = (x, z, to) => {
    const y = at(x, z), yaw = Math.atan2(to.x - x, to.z - z), s = span(3, 5);
    K.box(x, y - 1.5, z, s * 1.5, s + 1.2, s, { color: SULFUR, kind: 3, gloss: 0, yaw: -yaw });
    near.box(x + 1, y + s - .5, z - .6, s * .7, 1.1, s * .5, { color: 0x8d8648, kind: 3, gloss: 0, yaw: -yaw + .5 });
    K.bar(new V(x, y + s - 1.2, z), new V(x, y + s + .7, z), .4, { gloss: .6, seg: 6 });
    return new V(x, y + s + .3, z);
  };

  const mast = (x, z, h, a, lean) => {
    const pts = [P(x, -2.5, z)], dir = new V(Math.cos(a) * lean, 1, Math.sin(a) * lean).normalize(), n = h > 60 ? 4 : 3;
    for (let i = 1; i <= n; i++) {
      pts.push(pts[i - 1].clone().addScaledVector(dir, (h + 2.5) / n));
      dir.add(new V(span(-.16, .16), 0, span(-.16, .16))).normalize();
    }
    const T = pts[n];
    for (let i = 0; i < n; i++) {
      const A = pts[i], B = pts[i + 1], kind = Math.floor(rnd() * 3), color = pick([HUE.iron, RUST, HUE.iron, ...PAINT.slice(0, 4)]), w = lerp(7.4, 3.6, i / n);
      if (kind === 0) { K.bar(A, B, w * .3, { color, seg: 9, r1: w * .25, gloss: .4, open: true }); K.bar(A.clone().lerp(B, .46), A.clone().lerp(B, .52), w * .42, { color: pick(PAINT), seg: 9, open: false }); }
      else K.lattice(A, B, { w: w * .92, r: .42, color, px: 1.2 });
      if (i) { K.beam(A.clone().lerp(B, -.03), A.clone().lerp(B, .03), w * 1.15, w * 1.15, { color: HUE.basalt }); K.beam(A.clone().lerp(B, .035), A.clone().lerp(B, .05), w * 1.4, w * 1.4, { color: pick(PAINT) }); }
    }
    K.drum(T.x, T.y - .8, T.z, 1.9, 1.5, 1.8, { color: HUE.iron, gloss: .6, seg: 8 });
    dot(up(T, 2.2), 2.2, 1.3);

    // Some masts carry a lookout's hut below the top, or a crane boom that never came down.

    if (rnd() < .42) {
      const c = pts[n - 1].clone().lerp(T, .55), color = pick(PAINT);
      K.box(c.x, c.y, c.z, 7, 5, 5.5, { color, kind: 2, yaw: a });
      K.box(c.x, c.y + 5.15, c.z, 8.4, .5, 6.8, { color: pick(PAINT), yaw: a });
      K.box(c.x, c.y + 1.9, c.z, 7.4, 1.5, 4.3, { color: HUE.amber, glow: 1.1, yaw: a });
      dot(up(c, -1.2), 1.8);
    } else if (rnd() < .4) {
      const t = a + span(-1, 1), tip = T.clone().add(new V(Math.cos(t) * 26, 9, Math.sin(t) * 26));
      K.lattice(up(T, -6), tip, { w: 2.2, r: .3, color: pick(PAINT), px: 1.1 });
      K.bar(tip, up(tip, -13), .16, { color: HUE.tie, seg: 4 });
      K.box(tip.x, tip.y - 16, tip.z, 3, 3, 3, { color: pick(PAINT) });
    }

    // Two back stays hold the pull of the web.

    for (const k of [-.42, .42]) { const r = h * span(.62, .85), sx = x + Math.cos(a + k) * r, sz = z + Math.sin(a + k) * r; K.sag(stake(sx, sz, T), up(T, -1), .3, .03, 2, { seg: 3 }); }
    return T;
  };

  // ---------- what hangs: one swaying mesh, one more of small detail ----------

  const pins = [[], []], count = S => S.parts.reduce((n, g) => n + g.attributes.position.count, 0), hangs = [], taken = [];

  // Puts a home below point q. c is the middle of its body.

  const home = (q, drop, type, size, yaw) => hangs.push({ q, c: up(q, -drop), type, size, yaw, tilt: span(-.09, .09), paint: [pick(PAINT), pick(PAINT), pick(PAINT)], glow: pick(NEON), ph: rnd() * TAU, r: [rnd(), rnd(), rnd(), rnd()] });

  const body = (S, N, o) => {
    const { q, c, type, size, yaw, tilt, paint: [c0, c1, c2], glow, r } = o, u = new V(Math.sin(yaw), tilt, Math.cos(yaw)).normalize(), s = new V(Math.cos(yaw), 0, -Math.sin(yaw)), h = s.clone().cross(u).multiplyScalar(-1);
    if (h.y < 0) h.multiplyScalar(-1);
    const p = (a, b, k) => c.clone().addScaledVector(u, a).addScaledVector(s, b).addScaledVector(h, k);
    const beam = (T, a, b, k, w, hh, len, look) => T.beam(p(a - len / 2, b, k), p(a + len / 2, b, k), w, hh, look);
    let hooks = [], low = -4;
    if (type === 'can') {
      const L = size, R = r[0] < .5 ? 4.5 : 3.6, n = Math.round(L / 6);
      S.bar(p(-L / 2, 0, 0), p(L / 2, 0, 0), R, { color: c0, kind: 2, gloss: .12, seg: 12, open: false });
      for (let i = 0; i <= n; i += n > 3 ? 2 : 1) S.bar(p((i / n - .5) * L - .3, 0, 0), p((i / n - .5) * L + .3, 0, 0), R * 1.09, { color: i % 2 ? HUE.iron : c1, seg: 12, open: true });
      const a = (Math.floor(r[1] * n) + .5) / n - .5;
      S.bar(p(a * L - 2.1, 0, 0), p(a * L + 2.1, 0, 0), R * 1.035, { color: c2, seg: 12, open: true });
      for (let i = 0; i < n; i++) for (const w of [-1, 1]) if ((i * 7 + w + Math.floor(r[2] * 9)) % 4) beam(S, ((i + .5) / n - .5) * L, w * R * 1.02, R * .12, .4, 1.5, 3.3, { color: i % 3 ? HUE.amber : 0xffdcae, glow: 1.5 });
      for (const w of [-1, 1]) { S.bar(p(w * L / 2, 0, 0), p(w * (L / 2 + 1.4), 0, 0), R * .72, { color: c1, seg: 9, r1: R * .55, open: true }); S.bar(p(w * (L / 2 + .9), 0, 0), p(w * (L / 2 + 1.2), 0, 0), R * .56, { color: w > 0 ? HUE.amber : HUE.basalt, glow: w > 0 ? .75 : 0, seg: 8, open: false }); }
      hooks = [p(-L * .36, 0, R), p(L * .36, 0, R)]; low = -R;
      beam(S, L * .1, R + 1.2, -R * .7, 3, .3, L * .5, { color: HUE.iron });
      for (let i = 0; i < 4; i += 3) N.bar(p(L * (i / 6 - .15), R + 2.6, -R * .7), p(L * (i / 6 - .15), R + 2.6, -R * .7 + 1.3), .07, { color: c2, seg: 4 });
      N.bar(p(-L * .15, R + 2.6, -R * .7 + 1.3), p(L * .35, R + 2.6, -R * .7 + 1.3), .07, { color: c2, seg: 4 });
      beam(N, -L * .3, .5, R + .5, 1.6, 1.1, 2.4, { color: c1, kind: 2 });
      beam(N, L * .05, -.6, R + .4, .9, .9, L * .4, { color: FOIL, gloss: .6 });
    } else if (type === 'crate') {
      const n = 1 + Math.floor(size / 8), L = 12;
      for (let i = 0; i < n; i++) {
        const a = (r[i % 4] - .5) * 5, col = [c0, c1, c2][i % 3], y = (n / 2 - i - .5) * 5.7;
        beam(S, a, 0, y, 5.4, 5, L, { color: col, kind: 2 });
        for (const e of [-1, 1]) beam(S, a + e * 4.6, 0, y, 5.8, 5.4, .7, { color: HUE.iron });
        for (const w of [-1, 1]) beam(S, a + w * 1.2, w * 2.75, y + .5, .4, 1.6, 4.6, { color: HUE.amber, glow: 1.2 + r[i % 4] * .7 });
        beam(S, a, 3.7, y - 2.4, 2, .3, L * .7, { color: HUE.basalt });
        if (i === 0) beam(S, a, 0, y + 2.95, 6.6, .4, L * .8, { color: FOIL, gloss: .5 });
        beam(N, a - 3.4, 2.8, y - .5, .3, 3, 1.6, { color: c1 });
        beam(N, a - 3.4, 4.3, y + 1.4, 2.6, .15, 3.2, { color: c2 });
        N.bar(p(a - L * .35, 4.6, y - 1.1), p(a + L * .35, 4.6, y - 1.1), .06, { color: HUE.chalk, seg: 4 });
      }
      low = -n * 2.85; hooks = [-1, 1].map(e => p((r[0] - .5) * 5 + e * 4.6, 0, (n / 2 - .5) * 5.7 + 2.7));
    } else if (type === 'tank') {
      const R = size / 4;
      const pts = []; for (let i = 0; i <= 6; i++) { const t = i / 6 * Math.PI; pts.push(new THREE.Vector2(Math.max(.01, Math.sin(t) * R), -Math.cos(t) * R + (i > 3 ? R * .7 : i < 3 ? -R * .7 : 0))); }
      S.add(new THREE.LatheGeometry(pts, 12).applyMatrix4(new THREE.Matrix4().makeBasis(s, h, u.clone().multiplyScalar(1))), { color: c0, kind: 2, gloss: .3, at: c });
      for (const [k, w, col, g] of [[R * .72, .5, HUE.iron, 0], [-R * .72, .5, HUE.iron, 0], [R * .1, .75, HUE.amber, 1.3], [-R * .32, .9, c1, 0]]) S.bar(p(0, 0, k - w), p(0, 0, k + w), R * 1.04, { color: col, glow: g, seg: 12, open: true });
      S.bar(p(0, 0, -R * .62), p(0, 0, -R * .5), R * 1.5, { color: HUE.iron, seg: 12, open: false });
      S.bar(p(0, 0, R * 1.6), p(0, 0, R * 1.95), R * .4, { color: c2, seg: 10, open: false });
      ring(7, t => N.bar(p(Math.cos(t) * R * 1.45, Math.sin(t) * R * 1.45, -R * .5), p(Math.cos(t) * R * 1.45, Math.sin(t) * R * 1.45, -R * .5 + 1.3), .07, { color: c2, seg: 4 }));
      hooks = [p(0, 0, R * 1.9)]; low = -R * 1.7;
    } else if (type === 'bucket') {
      const R = size / 3;
      S.bar(p(0, 0, -R), p(0, 0, R * .5), R * .62, { r1: R, color: c0, seg: 12, open: true, gloss: .3, kind: 2 });
      S.bar(p(0, 0, -R * .98), p(0, 0, -R * .8), R * .6, { color: RUST, seg: 12, open: false });
      S.bar(p(0, 0, R * .4), p(0, 0, R * .62), R * 1.08, { color: HUE.iron, seg: 12, open: true });
      S.bar(p(0, 0, R * .1), p(0, 0, R * .2), R * .86, { color: HUE.basalt, seg: 12, open: false });
      beam(S, 0, 0, R * .75, R * .9, R * .95, R * 1.05, { color: c1, kind: 2 });
      beam(S, 0, 0, R * .8, R * .96, R * .36, R * .7, { color: HUE.amber, glow: 1.4 });
      beam(S, 0, 0, R * 1.3, R * 1.3, .3, R * 1.4, { color: c2 });
      hooks = [p(-R, 0, R * .6), p(R, 0, R * .6), p(0, R, R * .6), p(0, -R, R * .6)]; low = -R;
    } else {
      // A length of cut hull: a half shell with ribs, two decks and tents inside. Its open side is a lit street.

      const L = size, R = 8.5, m = 7, a0 = -.3, a1 = Math.PI + .3, pos = [], pt = (j, e, rr = R) => { const t = lerp(a0, a1, j / m); return p(e * L / 2, Math.sin(t) * rr - 2.5, Math.cos(t) * rr); };
      for (let j = 0; j < m; j++) { const A = pt(j, -1), B = pt(j + 1, -1), C = pt(j, 1), D = pt(j + 1, 1); pos.push(...A, ...C, ...B, ...B, ...C, ...D); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      S.add(g, { color: c0, kind: 2, gloss: .3 });
      for (let i = 0, n = Math.round(L / 6); i <= n; i += 2) for (let j = 0; j < m; j++) S.beam(pt(j, i / n * 2 - 1, R + .4), pt(j + 1, i / n * 2 - 1, R + .4), .9, 1, { color: i % 2 ? HUE.iron : c1 });
      for (const k of [-4.6, 1.2]) beam(S, 0, .2, k, 10, .4, L * .96, { color: HUE.basalt });
      for (let i = 0, n = Math.floor(L / 7); i < n; i++) for (const k of [-4.4, 1.4]) {
        const a = (i + .5) / n * L - L / 2, col = [c1, c2, FOIL, c0][(i + (k > 0 ? 1 : 0)) % 4];
        beam(S, a, 1.6, k + 1.8, 4.2, 3.2, 5, { color: col }); beam(S, a, -.6, k + 1.6, .4, 1.8, 3.2, { color: HUE.amber, glow: 1.5 }); beam(N, a, -2, k + 3.2, 3, .15, 5.4, { color: col });
      }
      low = -9; hooks = [-1, 1].flatMap(e => [p(e * L * .4, 2, 8.4), p(e * L * .4, 0, 7.6)]);
      for (let i = 0; i < 5; i++) dot(p((i / 4 - .5) * L * .9, -4.6, .4), 1, .9, glow);
    }
    for (const k of hooks) S.bar(k, up(q, .1), .17, { color: HUE.tie, seg: 3 });
    N.bar(up(q, -.9), up(q, .9), .5, { color: HUE.iron, gloss: .7, seg: 6 });

    // One lamp hangs below every home and lights its underside.

    const l = p(0, 0, low - 2.4);
    N.bar(p(0, 0, low), l, .06, { seg: 3 });
    dot(l, 1.7, 1.25, glow);
    if (r[3] < .5) dot(p(size * .3, 2, low - .8), 1, .9);
    if (r[2] < .08) dot(p(size * .35, 3, 1), 1.6, 1, 0xcfe0ff);
  };

  // ---------- masts, lines and homes ----------

  const n = 15, tops = [], lines = [], half = 7;
  for (let i = 0; i < n; i++) {
    const a = (i + span(-.2, .2)) / n * TAU, x = MX + Math.cos(a) * R0, z = MZ + Math.sin(a) * R0;
    tops.push(mast(x, z, MY + lerp(105, 172, span(0, 1) ** 1.3) - at(x, z), a, span(-.12, .2)));
  }
  for (let i = 0; i < n; i++) for (const [step, sag] of [[half, span(.075, .11)], [half - 2, span(.06, .1)], [1, span(.05, .1)]]) {
    const A = tops[i], B = tops[(i + step) % n], long = step > 1;
    lines.push({ q: K.sag(A, B, long ? .5 : .3, sag, long ? 11 : 5, { seg: 3, px: 1 }), long });
  }
  const long = lines.filter(l => l.long);
  for (let i = 0, made = 0; i < 900 && made < n * 3.5; i++) {
    const A = pick(long).q(span(.12, .88)), B = pick(long).q(span(.12, .88)), D = A.distanceTo(B);
    if (D < 14 || D > 62) continue;
    const q = K.sag(A, B, .22, span(.05, .16), 3, { seg: 3, px: .8 });
    if (made++ % 2 === 0) string(q, Math.round(D / 7));
  }

  // Three cut hulls hang close to the market, their open sides to the southeast.

  for (const [a, far, h] of [[-.62, 74, 62], [2.02, 70, 46], [3.5, 84, 84]]) {
    const tx = MX + Math.cos(a) * far, tz = MZ + Math.sin(a) * far, off = q => Math.hypot(q.x - tx, q.z - tz), q = long.flatMap(l => Array.from({ length: 61 }, (_, i) => l.q(.2 + i * .01))).filter(q => q.y > MY + h + 16).sort((a, b) => off(a) - off(b))[0];
    if (!q) continue;
    const c = new V(q.x, MY + h, q.z);
    taken.push({ c, rad: 24 }); home(q, q.y - c.y, 'hull', 36, 2.094 + span(-.25, .25));
  }

  // Homes hang where there is room, lower toward the middle. The view of the market stays open.

  for (let i = 0, made = 0; i < 6000 && made < 50; i++) {
    const q = pick(long).q(span(.08, .92)), R = Math.hypot(q.x - MX, q.z - MZ) / R0, type = made % 14 === 4 ? 'hull' : pick(['can', 'can', 'can', 'can', 'crate', 'crate', 'crate', 'tank', 'bucket']);
    const size = type === 'can' ? pick([12, 18, 18, 24]) : type === 'crate' ? span(2, 26) : type === 'hull' ? pick([24, 30, 36]) : span(12, 20);
    const room = q.y - at(q.x, q.z) - 16, drop = 9 + Math.max(0, Math.min(room - 9, rnd() ** 1.5 * lerp(75, 26, Math.min(1, R))));
    if (room < 12 || R > .97) continue;
    const c = up(q, -drop), rad = Math.max(8, size * .56), a = (c.x - MX) * .5 + (c.z - MZ) * .866, w = Math.abs((c.x - MX) * .866 - (c.z - MZ) * .5);
    if (Math.hypot(c.x - MX, c.z - MZ) < 50 && c.y < MY + 116 || a > 0 && w < 30 + a * .16 && c.y < MY + 112 + a * .14) continue;
    if (taken.some(o => o.c.distanceTo(c) < o.rad + rad + 3 || Math.hypot(o.c.x - c.x, o.c.z - c.z) < 7)) continue;
    taken.push({ c, rad }); home(q, drop, type, size, rnd() * TAU);
    if (made++ % 3 === 0) K.pool(c.x, c.z, 80, .4, rgb(pick([...NEON, HUE.amber, HUE.amber])));
  }

  // Soft tubes, rope bridges and hoop tunnels join neighbors.

  const bridge = (S, a, b, w = 1.5) => {
    const L = a.distanceTo(b), n = Math.max(4, Math.round(L / 11)), sag = .1, q = k => a.clone().lerp(b, k).add(new V(0, -L * sag * 4 * k * (1 - k), 0)), side = new V(b.z - a.z, 0, a.x - b.x).normalize().multiplyScalar(w);
    for (let i = 0; i < n; i++) {
      const A = q(i / n), B = q((i + 1) / n);
      S.beam(A, B, w * 1.8, .22, { color: i % 3 ? RUST : pick(PAINT) });
      for (const k of [-1, 1]) { S.bar(up(A, 1.5).addScaledVector(side, k), up(B, 1.5).addScaledVector(side, k), .13, { color: HUE.tie, seg: 3 }); near.bar(A.clone().addScaledVector(side, k * .9), up(A, 1.5).addScaledVector(side, k), .07, { color: HUE.tie, seg: 3 }); }
    }
    return q;
  };
  const joined = new Set();
  taken.forEach((o, i) => {
    const by = taken.map((p, j) => [p.c.distanceTo(o.c), j]).filter(([D, j]) => j !== i && D < 95 && taken[j].b === o.b).sort((a, b) => a[0] - b[0]).slice(0, i % 5 < 1 ? 2 : 1);
    for (const [D, j] of by) {
      const key = Math.min(i, j) * 1000 + Math.max(i, j), p = taken[j];
      if (joined.has(key)) continue;
      joined.add(key);
      const u = p.c.clone().sub(o.c).normalize(), a = o.c.clone().addScaledVector(u, 4), b = p.c.clone().addScaledVector(u, -4), kind = rnd();
      if (kind < .36) { const q = K.sag(a, b, 1.25, .09, 5, { color: pick([FOIL, HUE.chalk, 0xb89a62, ...PAINT.slice(0, 3)]), seg: 6, gloss: .15, open: true }); for (let k = 1; k < 7; k++) near.bar(q(k / 7 - .006), q(k / 7 + .006), 1.42, { color: HUE.basalt, seg: 6, open: true }); }
      else if (kind < .75) { const q = bridge(K, a, b); if (rnd() < .6) string(k => up(q(k), 2.4), Math.round(D / 6), .8); }
      else { const n = Math.round(D / 8), q = k => a.clone().lerp(b, k).add(new V(0, -D * .3 * k * (1 - k), 0)); for (let k = 1; k < n; k++) K.bar(q(k / n - .004), q(k / n + .004), 1.5, { color: HUE.tie, seg: 6, open: true }); for (let t = 0; t < 4; t++) { const w = new V(0, Math.cos(t / 4 * TAU + .8) * 1.4, 0).addScaledVector(new V(u.z, 0, -u.x).normalize(), Math.sin(t / 4 * TAU + .8) * 1.4); for (let k = 0; k < 3; k++) K.bar(q(k / 3).add(w), q((k + 1) / 3).add(w), .11, { color: HUE.tie, seg: 3 }); } }
    }
  });


  // ---------- the market ----------

  // The hull is drawn 34 m wide and 78 m tall and built G times as large.

  const face = new V(.5, 0, .866), side = new V(.866, 0, -.5), foot = MY + 3.6, TALL = 78, WR = 17;
  const mk = (a, b, h) => new V(MX, foot + h * G, MZ).addScaledVector(side, (a + h * .07) * G).addScaledVector(face, b * G);
  const mbox = (S, a, b, h, w, hh, d, o) => S.beam(mk(a, b - d / 2, h + hh / 2), mk(a, b + d / 2, h + hh / 2), w * G, hh * G, o);
  const hullR = h => h < 6 ? lerp(WR * .72, WR, h / 6) : h < 50 ? WR : WR * Math.sqrt(Math.max(0, 1 - ((h - 50) / (TALL - 50)) ** 2 * .97));
  {
    const n = 20, m = 14, pos = [], col = [], c = new THREE.Color(), pt = (i, j) => { const h = i / n * TALL, r = hullR(h), t = j / m * Math.PI; return mk(Math.cos(t) * r, -Math.sin(t) * r, h); };
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      const A = pt(i, j), B = pt(i, j + 1), C = pt(i + 1, j), D = pt(i + 1, j + 1);
      pos.push(...A, ...B, ...C, ...B, ...D, ...C);
      c.set(i === 12 || i === 13 ? 0xb23a28 : i === 4 ? 0x1f8a84 : (i * 5 + j * 3) % 11 === 0 ? FOIL : (i * 3 + j) % 17 === 0 ? 0xd09a24 : HUE.chalk);
      for (let k = 0; k < 6; k++) col.push(c.r, c.g, c.b);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    K.add(g, { kind: 2, gloss: .3 });

    // A warm lining takes the stalls' light.

    const warm = [], tone = [], wall = (i, j) => { const h = i / n * TALL, r = hullR(h) * .972, t = j / m * Math.PI; return mk(Math.cos(t) * r, -Math.sin(t) * r, h); };
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < m; j++) { warm.push(...wall(i, j), ...wall(i, j + 1), ...wall(i + 1, j), ...wall(i, j + 1), ...wall(i + 1, j + 1), ...wall(i + 1, j)); c.set((i * 5 + j * 3) % 7 ? 0xa8623a : 0x8a4630).multiplyScalar(j < 2 || j > m - 3 ? 1.15 : .8); for (let k = 0; k < 6; k++) tone.push(c.r, c.g, c.b); }
    const lining = new THREE.BufferGeometry(); lining.setAttribute('position', new THREE.Float32BufferAttribute(warm, 3)); lining.setAttribute('color', new THREE.Float32BufferAttribute(tone, 3));
    K.add(lining, { glow: .7, gloss: 0 });
    for (let i = 0; i < n; i++) for (const s of [-1, 1]) K.beam(mk(s * hullR(i / n * TALL), .3, i / n * TALL), mk(s * hullR((i + 1) / n * TALL), .3, (i + 1) / n * TALL), 1.3, 1.3, { color: HUE.iron, gloss: .7 });
    for (let i = 0; i <= n; i += 2) for (let j = 0; j < m; j++) K.beam(pt(i, j).addScaledVector(face, -.3), pt(i, j + 1).addScaledVector(face, -.3), .9, .9, { color: HUE.iron });

    // Eleven decks, each with stalls, awnings and a string of lamps along its edge.

    for (let k = 0; k < 11; k++) {
      const h = 2 + k * 6, r = hullR(h + 4.5) - .7, gap = k === 4 || k === 8;
      if (r < 5) continue;

      // Two decks are cut away, so two halls stand double height.

      for (const [w, b, d] of [[r * 1.96, -r * .14, r * .34], [r * 1.66, -r * .42, r * .3], [r * 1.1, -r * .7, r * .28]]) if (!gap || b < -r * .5) mbox(K, 0, b, h, w, .5, d, { color: HUE.basalt });
      mbox(K, 0, -r * .84, h + .7, r * .9, 4.6, .4, { color: 0x8a4a30, glow: .9 });
      if (!gap) { const w = r * span(1.1, 1.9), a = span(-.12, .12) * r, d = span(3, 7.5); mbox(K, a, d * .5, h + .05, w, .35, d, { color: k % 2 ? RUST : HUE.iron }); for (const e of [-.42, .42]) K.bar(mk(a + e * w, d - .6, h + .2), mk(a + e * w * .9, .6, h + 5.6), .16, { color: HUE.tie, seg: 4 }); near.bar(mk(a - w * .48, d - .2, h + 1.5), mk(a + w * .48, d - .2, h + 1.5), .08, { color: HUE.chalk, seg: 4 }); }
      const c = pick(NEON);
      for (let a = -r * .86, i = 0; a < r * .76; i++) {
        const w = span(3.6, 8.2), m = a + w / 2, col = pick(PAINT), g = pick([HUE.amber, 0xffd9a0, 0xff9a7a, HUE.amber]), back = gap ? -r * .72 : -r * .42, tall = gap ? span(4, 8.6) : span(3, 4.4);
        a += w + span(.4, 1.6);
        if (Math.abs(m) + w / 2 > r * (gap ? .62 : .9) || rnd() < .12) continue;
        mbox(K, m, back, h + .6, w, tall, r * .3, { color: col, glow: .2 });
        mbox(K, m, back + r * .16, h + 1.5, w * .8, tall * .5, .5, { color: g, glow: span(1.7, 2.3) });
        if (!gap) K.beam(mk(m, back + r * .18, h + tall + .4), mk(m, span(.4, 3.4), h + tall - span(.4, 1.3)), w * .96 * G, .2, { color: pick(PAINT), glow: .45 });
        mbox(near, m - w * .1, back + r * .27, h + .55, w * .6, 1, .8, { color: pick(PAINT), glow: .1 });
        for (let e = -w * .3; e < w * .2; e += 1.1) mbox(near, m + e, back + r * .27 + .1, h + 1.6, .45, span(.25, .6), .45, { color: pick(PAINT), glow: .3 });
        if (rnd() < .8) { const x = m + span(-1.6, 1.6), b = gap ? back + r * .4 : span(-.6, 2.2); mbox(near, x, b, h + .45, .5 / G, 1.3 / G, .4 / G, { color: pick([0xc9c4b4, 0xb86a3a, 0x6f8a94]), glow: .06 }); near.drum(...mk(x, b, h + .45 + 1.35 / G).toArray(), .24, .2, .4, { color: HUE.chalk, seg: 6 }); }
        if (rnd() < .6) dot(mk(m, .8, h + 4.6), .8, .7, rnd() < .6 ? c : pick(NEON));
      }
    }

    // Lean-tos hang on the outside of the shell, and long cloths hang over the cut edge.

    for (const [e, h, w] of [[1, 12, 9], [1, 31, 12], [-1, 20, 11], [-1, 41, 8], [1, 47, 8]]) {
      const a = e * (WR + w / 2 - .4), col = pick(PAINT);
      mbox(K, a, -5, h, w, .6, 9, { color: RUST }); mbox(K, a, -5.4, h + .65, w * .8, 5, 7, { color: col, kind: 2, glow: .05 }); mbox(K, a, -5.2, h + 5.8, w, .4, 8.6, { color: pick(PAINT) }); mbox(K, a, -1.75, h + 2, w * .5, 2, .4, { color: HUE.amber, glow: 1.3 });
      K.bar(mk(a + e * w * .45, -5, h), mk(e * (WR - .5), -5, h - 8), .35, { color: HUE.iron }); K.bar(mk(a + e * w * .45, -5, h + 6), mk(e * (WR - .5), -5, h + 15), .15, { color: HUE.tie, seg: 4 });
      dot(mk(a + e * w * .4, -1, h - 1), 1.5, 1.1);
    }
    for (const [a, h, w, l, col] of [[-10, 57, 5, 13, 0xb23a28], [3, 60, 4, 20, 0x1f8a84], [9.5, 40, 4.4, 15, 0xd09a24], [-5, 32, 3.6, 11, 0xdcd4c2]]) mbox(K, a, 8.2, h - l, w, l, .15, { color: col, glow: .4 });

    // Landing pads stand on brackets beside the cut edge, one for each deck, each with a small lamp.

    for (let k = 0; k < 11; k++) for (const [s, o] of [[-1, 0], [1, 3]]) {
      const h = k * 6 + o, a = hullR(h) + .4;
      if (h < 5 || a < 8) continue;
      K.drum(...mk(s * (a + .5), -1.5, h).toArray(), 2.1, 2.1, .4, { color: pick(PAINT), glow: .12, seg: 9 });
      K.bar(mk(s * (a + 1.7), -1.5, h), mk(s * hullR(h - 2.4), -.2, h - 2.4), .24, { color: HUE.iron, seg: 4 });
      near.box(...mk(s * (a + 1.7), -.6, h + .3).toArray(), .4, .7, .4, { color: HUE.amber, glow: 2.4 });
    }

    // The engine skirt, dark and cold, ends one hand above the brass plate.

    K.drum(MX - face.x * 4, foot - 2.95, MZ - face.z * 4, 9.4, 6.8, 5.2, { color: 0x3a3634, seg: 18, open: true, gloss: .6 });
    for (const k of [0, 1.7, 3.3]) K.drum(MX - face.x * 4, foot - 2.8 + k, MZ - face.z * 4, 9.65 - k * .5, 9.55 - k * .5, .5, { color: RUST, seg: 18, open: true, gloss: .5 });

    // Eight lines carry it from the web's middle.

    const nose = mk(0, -1, TALL - 1), all = lines.filter(l => l.long).flatMap(l => [.32, .42, .5, .58, .68].map(k => l.q(k))).filter(p => p.y > nose.y + 5).sort((a, b) => a.distanceTo(nose) - b.distanceTo(nose));
    all.slice(0, 9).forEach(p => K.bar(nose, p, .45, { color: HUE.tie, seg: 5 }));
    K.drum(nose.x, nose.y - 2, nose.z, 3.2, 1.6, 4.5, { color: HUE.iron, gloss: .7, seg: 10 });
    dot(up(nose, 5), 3, 1.4, 0xff7a1e);
    K.pool(MX + face.x * 34, MZ + face.z * 34, 90, .9, [1, .6, .35]);
  }


  // Shacks stand on the floor under the web for those who cannot pay for a hook.

  for (let i = 0; i < 70; i++) {
    const a = rnd() * TAU, r = span(48, 300), x = MX + Math.cos(a) * r, z = MZ + Math.sin(a) * r, L = spot(K, x, z, rnd() * TAU);
    if ((x - MX) * .5 + (z - MZ) * .866 > 0 && Math.abs((x - MX) * .866 - (z - MZ) * .5) < 24) continue;
    if (i % 4) stacks(K, L, 0, 0, 1, 1 + i % 3, 2, PAINT, { lit: .5 }); else K.dome(x, z, span(6, 11), { poor: true, win: .8 });
    if (i % 5 === 0) K.pool(x, z, 46, .4, rgb(pick(NEON)));
  }

  // ---------- one mesh for the homes, one for their small detail ----------

  let small;
  const big = K.part(S => {
    small = K.part(N => { for (const o of hangs) { body(S, N, o); pins[0].push([count(S), o]); pins[1].push([count(N), o]); } });
  });
  delete big.userData.noShadow;
  [big, small].forEach((m, k) => {
    const n = m.geometry.attributes.position.count, pin = new Float32Array(n * 4);
    let i = 0;
    for (const [to, { q, ph }] of pins[k]) for (; i < to; i++) pin.set([q.x, q.y, q.z, ph], i * 4);
    m.geometry.setAttribute('aPin', new THREE.BufferAttribute(pin, 4));
  });
  const mat = K.lit(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }), {
    look: true, key: 'docklands',

    // The lamps below throw their colors on the homes' undersides and flanks.

    emit: `vec3 bn = normalize(vWN); if (!gl_FrontFacing) bn = -bn;
      float hue = cell(floor(vWP.xz / 38.));
      vec3 lc = hue < .25 ? vec3(1., .4, .5) : hue < .45 ? vec3(.5, 1., .55) : vec3(1., .62, .34);
      totalEmissiveRadiance += own * lc * (.15 + .34 * smoothstep(.25, -1., bn.y));`,
  });
  const base = mat.onBeforeCompile;
  mat.onBeforeCompile = s => {
    base(s);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aPin; uniform float uTime;')
      .replace('vec4 wp0 = vec4(position, 1.);', `
        vec3 arm = transformed - aPin.xyz;
        float cage = mod(uTime, ${CAGE}.), far = distance(aPin.xz, vec2(${MX.toFixed(1)}, ${MZ.toFixed(1)}));
        vec2 sw = vec2(sin(uTime * .41 + aPin.w), cos(uTime * .33 + aPin.w * 1.7)) * .013;
        transformed.xz += sw * -arm.y; transformed.y += dot(sw, arm.xz) + .7 * exp(-far / 130. - cage * .35) * sin(cage * 2.6 - far * .03);
        vec4 wp0 = vec4(transformed, 1.);`);
  };
  big.material = small.material = mat;


  // ---------- baskets and the freight cage ----------

  const runs = long.slice(0, 14).map(({ q }, i) => ({ a: q(.04), m: q(.5), b: q(.96), T: 70 + i * 7 % 40, ph: i * .37 }));
  const M = new THREE.Matrix4(), baskets = K.copies(S => {
    S.bar(new V(0, .6, 0), new V(0, -3, 0), .1, { seg: 4 }); S.bar(new V(-.8, .5, 0), new V(.8, .5, 0), .5, { gloss: .7, seg: 6 });
    S.box(0, -5.4, 0, 2.6, 2.2, 3.6, { color: 0xd09a24 }); S.box(0, -4.9, 0, 2.75, .7, 2.6, { color: HUE.amber, glow: 2 }); S.box(0, -3.1, 0, 3, .2, 4, { color: 0xb23a28 });
  }, Array.from({ length: runs.length + 1 }, () => new THREE.Matrix4()), { moving: true });

  const cage = mk(-6, 9, 0), mid = new V(MX, MY + 60, MZ);
  return (t, dt, cam) => {
      small.visible = cam.position.distanceTo(mid) < 1300;
      for (let i = 0; i < runs.length; i++) {
        const r = runs[i], k = .5 - .5 * Math.cos((t / r.T + r.ph) * TAU), a = (1 - k) * (1 - 2 * k), b = 4 * k * (1 - k), c = k * (2 * k - 1);
        M.makeTranslation(r.a.x * a + r.m.x * b + r.b.x * c, r.a.y * a + r.m.y * b + r.b.y * c - .8, r.a.z * a + r.m.z * b + r.b.z * c);
        baskets.setMatrixAt(i, M);
      }
      const s = (t % CAGE) / CAGE, lift = s < .3 ? 0 : s < .6 ? (s - .3) / .3 : s < .7 ? 1 : (1 - s) / .3, e = lift * lift * (3 - 2 * lift);
      M.makeScale(1.7, 1.7, 1.7).setPosition(cage.x, cage.y + 12 + e * 70 * G, cage.z);
      baskets.setMatrixAt(runs.length, M);
      baskets.instanceMatrix.needsUpdate = true;
  };
}
