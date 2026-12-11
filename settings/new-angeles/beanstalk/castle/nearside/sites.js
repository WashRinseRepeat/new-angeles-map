// Nearside's static sites, built into the kit's shared sets (kit.js). Every shape, size and placement is INVENTED at
// the sourcebook art's scale (PLAN §1, §3.1). Each builder returns what the district needs for its card, its view
// and its movers.

import * as THREE from 'three';
import { mergeAll, noWin, drumUV } from './kit.js';

const V = THREE.Vector3, D = Math.PI / 180, TAU = Math.PI * 2;
const COOL = [.8, .9, 1], WHITE = [1, .94, .84], WARM = [1, .74, .45], GOLD = [1, .78, .4];

// ---------- High Frontier ----------

// A glass slab 600 m tall leaning 10° toward the tether, on a podium cut into the slope, with a gold-lit ballroom
// drum near its Earth end. The slidewalk to the terminal and the club runs under the rock; a row of skylights marks
// it.

const SILVER = 0xc9cdd2, WHITE_C = 0xe6e8ea, REGOLITH = 0x6a6c72, PLAIN_C = 0x87919c, COPPER_C = 0xb06a40, DARK_C = 0x2b323b;

export function highFrontier(K, L, site) {
  const F = K.frame(site.θ, site.φ), R = K.rng;
  const H = 600, W = 150, T = 46, TILT = -10 * D;

  // Podium: three tiers stepping down the slope (x is downhill), each seated 14 m over the ground at its downhill
  // face, so its uphill side sinks into the rock and the face stands about 24 m. Footings fill the ground that falls
  // away under its corners. Floodlit faces with windows; the front tier carries the entrance and the sign on a dark
  // panel. The slab stands on the middle tier.

  const TIERS = [{ x: -48, w: 56, d: 120 }, { x: 8, w: 56, d: 140 }, { x: 62, w: 52, d: 124 }];
  for (const t of TIERS) { t.f = t.x + t.w / 2; t.y = F.ground(t.f, 0) + 14; }
  for (let i = 1; i < 3; i++) TIERS[i].y = Math.min(TIERS[i].y, TIERS[i - 1].y - 4);
  for (const [i, t] of TIERS.entries()) {
    F.plinth(SILVER, t.w, t.d, t.x, 0, t.y - 14, { sink: 4, cell: 20 });
    F.box(SILVER, t.w, 14, t.d, t.x, t.y - 7, 0);
    F.box('band', t.w - 8, 10, t.d - 16, t.x - 4, t.y + 4.8, 0);
    F.box('keel', t.w - 2, 1.4, t.d - 10, t.x - 4, t.y - .3, 0);
    for (const s of [-1, 1]) F.box('lamp', 2, 2, 2, t.f - 6, t.y + .6, s * (t.d / 2 - 6));
    if (i < 2) for (let k = 0; k < 6; k++) L.dot(F.at(t.f + 1, t.y - 2, (k / 5 - .5) * (t.d - 20)), WARM.map(c => c * 1.6), 0, 1.8);
  }
  const y0 = TIERS[1].y, P = TIERS[2], fx = P.f;
  F.box('dark', .8, 11, 74, fx + .4, P.y - 7, 0);
  K.signs.add(F, 'hf', 8, fx + 1.3, P.y - 7, 0, 0);
  for (const s of [-1, 1]) {
    F.box('warm', .6, 1.6, 22, fx + .5, P.y - 12.4, s * 48);
    F.box('gold', 8, 1.2, 30, fx + 4, P.y - 11, s * 48);
    L.lamp(F.at(fx + 40, F.ground(fx + 40, s * 50) + 20, s * 50), WHITE, .35, 160);
  }

  // The slab in its own leaning frame S: x across its thickness, y up its height, z along its width. Copper floor
  // bands every 150 m; beacons on the crown. Glass and frame cast no shadow (kit.js).

  const S = F.sub(new THREE.Matrix4().makeRotationZ(-TILT).setPosition(0, y0 - 8, 0)), BR = K.ballroom;
  const frame = (color, w, h, d, x, y, z) => BR.put(S, noWin(new THREE.BoxGeometry(w, h, d).translate(x, y, z)), color);
  K.glass.put(S, new THREE.BoxGeometry(T, H, W).translate(0, H / 2, 0));
  for (let i = 0; i < 7; i++) {
    const z = -W / 2 + 12 + i * (W - 24) / 6;
    for (const s of [-1, 1]) frame(PLAIN_C, 2.4, H - 30, 1.6, s * (T / 2 + 1), H / 2 - 5, z);
  }
  for (const yb of [150, 300, 450]) frame(COPPER_C, T + 2.4, 4, W + 2.4, 0, yb, 0);
  frame(PLAIN_C, T + 4, 14, W + 4, 0, H + 7, 0);
  frame(DARK_C, T - 8, 10, W - 20, 0, H + 18, 0);
  for (const s of [-1, 1]) for (const e of [-1, 1]) L.beacon(S.at(s * (T / 2 + 1), H + 16, e * (W / 2 + 1)), [4, .35, .25], 1.3);
  L.beacon(S.at(0, H + 26, 0), [4, 4, 4], 1.7);

  // Switching windows and far speckle on both broad faces.

  for (const s of [-1, 1]) {
    for (let i = 0; i < 70; i++) L.window(S, s * (T / 2 + .3), 20 + (R() * 140 | 0) * 4, (R() - .5) * (W - 30), s > 0 ? 0 : Math.PI, 3.2, 2);
    for (let i = 0; i < 26; i++) L.dot(S.at(s * (T / 2 + 2), 30 + R() * (H - 60), (R() - .5) * (W - 20)), COOL.map(c => c * (1.2 + R())), 1800, 1.6);
  }

  // The ballroom drum, level, threaded on the slab near its top: gold glazing and rims, and a dark skylight with a
  // gold mullion star over warm chandeliers, facing Earth. It goes into the ballroom set, which casts no shadow.

  const yd = y0 - 8 + 520 * Math.cos(TILT), xd = 520 * Math.sin(TILT), rd = 86, ys = yd + 26;
  const ring = (r0, r1, a, b, color, seg = 64) => BR.put(F, noWin(new THREE.CylinderGeometry(r1, r0, b - a, seg, 1).translate(xd, (a + b) / 2, 0)), color);
  ring(rd - 6, rd, yd - 12, yd - 4, 0x363c44);
  ring(rd, rd, yd - 4, yd - 1, 0xd9a441);
  BR.put(F, drumUV(new THREE.CylinderGeometry(rd - 1, rd - 1, 18, 64, 1, true).translate(xd, yd + 8, 0), rd - 1, 18), 0x9aa4b0);
  ring(rd, rd + 1, yd + 17, yd + 20, 0xd9a441);
  ring(rd, rd - 10, yd + 20, ys, 0x87919c);
  ring(rd - 10, rd - 10, ys - .4, ys + .2, 0x1c2026);
  BR.put(F, noWin(new THREE.RingGeometry(rd - 14, rd - 10, 64).rotateX(-Math.PI / 2).translate(xd, ys + .5, 0)), 0xd9a441);
  ring(7, 7, ys, ys + 1.2, 0xd9a441, 16);
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; BR.put(F, noWin(new THREE.BoxGeometry(rd - 12, .7, 1).rotateY(-a).translate(xd + Math.cos(a) * (rd - 12) / 2, ys + .45, Math.sin(a) * (rd - 12) / 2)), 0xd9a441); }
  for (const [r, n] of [[24, 6], [52, 10]]) for (let i = 0; i < n; i++) { const a = (i + .5) / n * TAU; L.dot(F.at(xd + Math.cos(a) * r, ys + 1, Math.sin(a) * r), GOLD.map(c => c * 2.4), 0, 3); }
  for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; L.dot(F.at(xd + Math.cos(a) * (rd + 3), yd + 8, Math.sin(a) * (rd + 3)), GOLD.map(c => c * 2.6), 0, 2.2); }

  // Outside lifts on the inward face: two shafts with cars (movers).

  const lifts = [-38, 38].map(z => {
    frame(DARK_C, 3, H - 40, 6, -(T / 2 + 2), H / 2, z);
    return { S, x: -(T / 2 + 4.5), z, y0: 18, y1: H - 40 };
  });

  // Slidewalk skylights: dark glass strips flush with the rock along the buried tubes to the terminal rim and
  // toward the club.

  const along = new V();
  for (const [to, n] of [[site.walkTerminal, 18], [site.walkClub, 22]]) {
    const pt = k => [site.θ + (to[0] - site.θ) * k, site.φ + (to[1] - site.φ) * k];
    for (let i = 1; i <= n; i++) {
      const k = i / (n + 1), a = K.rock.surface(...pt(k - .02), 20).p, b = K.rock.surface(...pt(k + .02), 20).p;
      const P = K.frameN(...pt(k), along.subVectors(b, a), .9);
      P.box('plain', 12, 1.6, 3.4, 0, -.2, 0);
      K.glass.put(P, new THREE.BoxGeometry(10, .6, 2.2).translate(0, .7, 0));
      if (i % 4 === 0) L.dot(P.at(0, 2.5, 0), [1.2, 1.8, 2.4], 0, 1.8);
    }
  }
  return { F, S, top: S.at(0, H, 0), base: F.at(0, y0, 0), drum: F.at(xd, yd + 10, 0), lifts, H, y0 };
}

// ---------- Casino Club ----------

// The surface shows only a gold entry dome on a drum. The hall lies 20 m under the rock beside it, under its own
// flat stamp (site.hall), laid out square to castle axes so the rock's box cut fits it, its long side along z. Its
// contents are 'room' only, so they draw nothing until the box opens.

export function casinoClub(K, L, site, ctx) {
  const F = K.frame(site.θ, site.φ), R = K.rng;
  const { lo } = F.span(104, 104, 0, 0), y0 = F.ground(0, 0) + 6, rb = 50;
  F.cyl('plain', rb + 2, rb + 2, lo - 8, y0 - 3, 0, 0, 24);
  F.cyl('keel', rb + 3, rb + 3, y0 - 3, y0, 0, 0, 24);
  F.cyl('hull', rb - 3, rb - 3, y0, y0 + 9, 0, 0, 48, 'gold');
  F.cyl('gold', rb - 1, rb - 1, y0 + 9, y0 + 11, 0, 0, 48);
  F.put('gold', new THREE.SphereGeometry(rb - 4, 48, 14, 0, TAU, 0, Math.PI / 2).scale(1, .55, 1).translate(0, y0 + 11, 0));
  const top = y0 + 11 + (rb - 4) * .55;

  // Copper ribs on the dome, washed by four floodlights at its foot.

  for (let i = 0; i < 12; i++) {
    const a = i / 12 * TAU, pts = [];
    for (let k = 0; k <= 8; k++) { const b = k / 8 * Math.PI / 2; pts.push([Math.cos(a) * Math.cos(b) * (rb - 3.6), y0 + 11 + Math.sin(b) * (rb - 3.6) * .55 + .3, Math.sin(a) * Math.cos(b) * (rb - 3.6)]); }
    F.tube('copper', pts, .7);
  }
  for (let i = 0; i < 4; i++) {
    const a = (i + .5) / 4 * TAU, x = Math.cos(a) * (rb + 6), z = Math.sin(a) * (rb + 6);
    F.box('dark', 2, 2, 2, x, y0 + 1, z);
    F.box('lamp', 1.6, .8, 1.6, x, y0 + 2.3, z);
    L.lamp(F.at(x * 1.3, y0 + 14, z * 1.3), GOLD, .3, 120);
  }
  F.cyl('glass', 7, 7, top - 1, top + 6, 0, 0, 16);
  F.cyl('gold', 8, 2, top + 6, top + 10, 0, 0, 16);
  L.beacon(F.at(0, top + 11, 0), [4, 3.4, 2.2], 1.7);

  // Entrance pavilion and sign, with a lit canopy and an airlock. The pavilion stands on the contour side, so its
  // footing stays short; P turns the frame to face -z.

  const P = F.sub(new THREE.Matrix4().makeRotationY(Math.PI / 2));
  P.plinth('plain', 36, 40, rb + 12, 0, y0 - 3);
  P.box('hull', 22, 10, 30, rb + 10, y0 + 2, 0, 0, 'gold');
  P.box('gold', 24, 1.4, 32, rb + 10, y0 + 7.7, 0);
  P.box('gold', 9, 1, 36, rb + 25, y0 + 7.4, 0);
  P.box('warm', 8, .3, 32, rb + 25, y0 + 6.75, 0);
  P.box('dark', .8, 6, 12, rb + 21.4, y0 + 1, 0);
  P.box('hazard', 1, 1, 14, rb + 21.6, y0 + 4.6, 0);
  P.box('gold', 2, 8, 44, rb + 21.6, y0 + 13, 0);
  K.signs.add(P, 'casino', 6.4, rb + 22.8, y0 + 13, 0, 0);
  L.puff(P.at(rb + 23, y0 + 1, 0), P.dir(1, 0, 0));
  L.lamp(P.at(rb + 38, y0 + 12, 0), WARM, .55, 140);

  // A ring of marquee lamps round the drum that chase slowly.

  const ring = Array.from({ length: 24 }, (_, i) => { const a = i / 24 * TAU; return L.dot(F.at(Math.cos(a) * (rb + 3.4), y0 + 1, Math.sin(a) * (rb + 3.4)), WARM.map(c => c * 3), 0, 2.2); });
  L.each(t => { for (let i = 0; i < ring.length; i++) { const k = .35 + .65 * Math.max(0, Math.cos((i / ring.length - t * .12) * TAU * 3)) ** 6; L.tint(ring[i], 3.2 * k, 2.3 * k, 1.4 * k); } });

  // ---------- the hall ----------

  // The ground over the hall's footprint (half sizes HX on castle x, HZ on z), sampled along +y. The ceiling sits
  // 20 m under the mean ground and at least 6 m under the lowest point.

  const c = ctx.rock.surface(site.hall.θ, site.hall.φ, 60).p, HX = 44, HZ = 66, HH = 24;
  const up = new V(0, 1, 0), o = new V();
  let deep = -Infinity, high = Infinity, sum = 0, n = 0;
  for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
    o.set(c.x + i * HX / 2, c.y - 1500, c.z + j * HZ / 2);
    const s = ctx.rock.raycast(o, up, 3000);
    if (s == null) continue;
    const y = o.y + s;
    deep = Math.max(deep, y); high = Math.min(high, y); sum += y; n++;
  }
  const mean = sum / n, ceil = Math.max(mean + 20, deep + 6), floor = ceil + HH;

  // The label and the card's pivot sit just above the rock over the hall, so the rock does not hide them. The
  // hall's frame: local x along castle +z (toward the dome's far side), y residents' up, z along castle +x.

  o.set(c.x, c.y - 1500, c.z);
  const mid = c.y - 1500 + (ctx.rock.raycast(o, up, 3000) ?? 1500), at = new V(c.x, Math.min(mean, mid) - 8, c.z);
  const Hf = K.frameOf(new THREE.Matrix4().makeRotationX(Math.PI).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2)).setPosition(c.x, floor, c.z));
  const hall = ctx.mod('casino-hall', { open: false, palette: 'gold' });
  hallRooms(hall, Hf, HZ, HX, HH, R);
  const box = new THREE.Box3(new V(c.x - HX - 6, high - 30, c.z - HZ - 6), new V(c.x + HX + 6, floor + 3, c.z + HZ + 6));
  return { F, hall, box, at, depth: { cover: ceil - mean, shaft: ceil - high }, entry: P.at(rb + 20, y0 + 6, 0), domeTop: F.at(0, top, 0) };
}

// Vertex-colored boxes and discs for the hall, all unlit: a carpet, screen walls showing camera feeds of Earth,
// ships and the surface, floating tables with players and clone dealers, chandeliers and a bar. INVENTED layout.

function hallRooms(m, Hf, HW, HD, HH, R) {
  const parts = [];
  const paint = (g, c) => {
    g = g.index ? g.toNonIndexed() : g;
    const n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) a.set(typeof c === 'function' ? c(i, g) : c, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    g.deleteAttribute('uv');
    parts.push(g);
    return g;
  };
  const cube = (w, h, d, x, y, z, c, rx = 0, ry = 0) => paint(new THREE.BoxGeometry(w, h, d).rotateX(rx).rotateY(ry).translate(x, y, z), c);

  // Carpet in a soft check, gold border, dark walls.

  for (let i = 0; i < 12; i++) for (let j = 0; j < 8; j++) {
    const k = (i + j) % 2 ? .19 : .15;
    cube(HW * 2 / 12, .6, HD * 2 / 8, -HW + (i + .5) * HW * 2 / 12, -.3, -HD + (j + .5) * HD * 2 / 8, [k, k * .16, k * .22]);
  }
  for (const s of [-1, 1]) { cube(HW * 2 + 2, .7, 1.4, 0, -.2, s * (HD - 1), [.55, .4, .12]); cube(1.4, .7, HD * 2, s * (HW - 1), -.2, 0, [.55, .4, .12]); }
  for (const s of [-1, 1]) { cube(HW * 2 + 2, HH, 1, 0, HH / 2, s * (HD + .5), [.018, .02, .03]); cube(1, HH, HD * 2 + 2, s * (HW + .5), HH / 2, 0, [.018, .02, .03]); }

  // Screens: dark frames with a feed each, in a band round all four walls.

  const feed = (cx, cy, z, s, w, h, kind, along) => {
    const T = (x, y, zz) => along ? [cx + x * s, cy + y, z + zz * s] : [z + zz * s, cy + y, cx + x * s];
    const put = (g, c) => { g.rotateY(along ? (s > 0 ? Math.PI : 0) : (s > 0 ? -Math.PI / 2 : Math.PI / 2)); const p = T(0, 0, 0); g.translate(...p); paint(g, c); };
    put(new THREE.PlaneGeometry(w + 1, h + 1).translate(0, 0, .3), [.06, .055, .05]);
    if (kind === 0) {
      put(new THREE.PlaneGeometry(w, h).translate(0, 0, .4), [.002, .003, .01]);
      put(new THREE.CircleGeometry(h * .42, 40).translate(0, 0, .5), [.015, .025, .06]);
      put(new THREE.RingGeometry(h * .4, h * .44, 40, 1, -.6, 1.4).translate(0, 0, .55), [.45, .7, 1.3]);
      for (let i = 0; i < 18; i++) { const a = R() * TAU, r = Math.sqrt(R()) * h * .36; put(new THREE.PlaneGeometry(.35, .35).translate(Math.cos(a) * r, Math.sin(a) * r, .56), [1.2, .7, .3]); }
    } else if (kind === 1) {
      put(new THREE.PlaneGeometry(w, h).translate(0, 0, .4), [.004, .004, .008]);
      const x = (R() - .5) * w * .5, y = (R() - .5) * h * .4;
      put(new THREE.PlaneGeometry(w * .28, h * .12).translate(x, y, .5), [.55, .57, .6]);
      put(new THREE.PlaneGeometry(w * .06, h * .2).translate(x - w * .1, y, .52), [.4, .42, .45]);
      put(new THREE.CircleGeometry(h * .06, 12).translate(x - w * .16, y, .54), [.5, .8, 1.6]);
    } else {
      put(new THREE.PlaneGeometry(w, h).translate(0, 0, .4), (i, g) => { const yy = g.attributes.position.getY(i); return yy < 0 ? [.09, .085, .08] : [.003, .003, .006]; });
      for (let i = 0; i < 6; i++) put(new THREE.PlaneGeometry(.4, .4).translate((R() - .5) * w * .8, -h * .25 + (R() - .5) * h * .3, .5), [1.4, 1.2, .9]);
    }
  };
  for (const s of [-1, 1]) for (const [row, y] of [[0, 8.5], [1, 18]]) {
    for (let i = 0; i < 9; i++) feed(-HW + 9 + i * (HW * 2 - 18) / 8, y, s * (HD - .1), s, 12.4, 8, (i + row + (s > 0 ? 1 : 0)) % 3, true);
    for (let i = 0; i < 6; i++) feed(-HD + 8 + i * (HD * 2 - 16) / 5, y, s * (HW - .1), s, 12.4, 8, (i + row * 2) % 3, false);
  }

  // Tables: roulette wheels and craps tables, some on the floor, some floating on tethers. Players and dealers.

  const people = [[.04, .04, .05], [.5, .08, .1], [.1, .2, .45], [.45, .42, .4], [.6, .5, .1], [.25, .05, .3]];
  for (let i = 0; i < 16; i++) {
    const x = -HW + 14 + (i % 4) * (HW * 2 - 28) / 3 + (R() - .5) * 6, z = -HD + 12 + (i / 4 | 0) * (HD * 2 - 24) / 3 + (R() - .5) * 5;
    const y = i % 3 === 0 ? 7 + R() * 8 : 1.2, roulette = i % 2 === 0;
    if (roulette) {
      paint(new THREE.CylinderGeometry(3.4, 3.4, .5, 24).translate(x, y, z), [.04, .2, .08]);
      paint(new THREE.CylinderGeometry(3.7, 3.7, .3, 24).translate(x, y - .1, z), [.5, .34, .1]);
      paint(new THREE.CylinderGeometry(1, 1, .3, 16).translate(x, y + .3, z), [.35, .15, .05]);
    } else {
      cube(8, .5, 4, x, y, z, [.04, .2, .08]);
      cube(8.6, .3, 4.6, x, y - .1, z, [.5, .34, .1]);
    }
    if (y > 2) cube(.1, y - .3, .1, x, (y - .3) / 2, z, [.5, .4, .15]);
    cube(.7, 1.8, .45, x + (roulette ? 0 : 4.6), y + .9, z, [.02, .02, .025]);
    cube(.3, .7, .05, x + (roulette ? 0 : 4.6), y + 1.2, z + .25, [.9, .9, .88]);
    for (let k = 0; k < 4; k++) {
      const a = R() * TAU, r = roulette ? 4.4 : 3.2, float = y > 2 ? (R() - .5) * 2 : 0;
      cube(.6, 1.7, .4, x + Math.cos(a) * r, y + .8 + float, z + Math.sin(a) * r, people[R() * people.length | 0], (R() - .5) * (y > 2 ? 1.4 : .1), a);
    }
  }

  // Chandeliers and the bar.

  for (let i = 0; i < 6; i++) {
    const x = -HW * .62 + (i % 3) * HW * .62, z = (i < 3 ? -1 : 1) * HD * .42;
    paint(new THREE.CylinderGeometry(4, 1.4, 3, 12).translate(x, HH - 5, z), [1, .82, .5]);
    for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; cube(.5, 1.6, .5, x + Math.cos(a) * 5, HH - 6.5, z + Math.sin(a) * 5, [1.1, .95, .7]); }
    cube(.15, 4, .15, x, HH - 1.5, z, [.4, .3, .1]);
  }
  cube(4, 1.6, HD * 1.2, HW - 6, .8, 0, [.45, .3, .08]);
  cube(1, 5, HD * 1.2, HW - 2.5, 3.5, 0, [.12, .07, .04]);
  for (let k = 0; k < 40; k++) cube(.3, .9, .3, HW - 3.2, 2.5 + (k % 3) * 1.4, -HD * .58 + (k / 3 | 0) * HD * 1.16 / 13, [[.6, .2, .1], [.2, .5, .2], [.7, .6, .3]][k % 3]);

  // The lift from the dome lands at the hall's dome end.

  cube(8, HH, 8, -HW + 6, HH / 2, 0, [.5, .42, .25]);
  cube(5, HH - 4, .3, -HW + 10.2, HH / 2, 0, [1.3, 1.1, .7]);
  const g = mergeAll(parts.map(p => p.applyMatrix4(Hf.M)), ['position', 'normal', 'color']);
  m.put('room', g);
  m.interior = true;
}

// ---------- medical facility ----------

// A white drum tower with a red-cross pad cantilevered off its Earth end, and a curved ward wing wrapped round its
// downhill side, linked by glass bridges. The wing is level, so its ends run into the rising slope.

export function medical(K, L, site) {
  const F = K.frame(site.θ, site.φ), R = K.rng;
  const DR = 40, DH = 64, db = F.ground(0, 0) - 8, dt = db + DH;

  // The drum: floodlit white with a window grid, white rims, vertical ribs, a plinth on its downhill side.

  F.plinth(WHITE_C, DR * 1.7, DR * 1.7, 0, 0, db + 1, { cell: 20 });
  F.put(WHITE_C, drumUV(new THREE.CylinderGeometry(DR, DR, DH, 64, 1, true).translate(0, db + DH / 2, 0), DR, DH));
  F.put(WHITE_C, noWin(new THREE.CircleGeometry(DR, 48).rotateX(-Math.PI / 2).translate(0, dt, 0)));
  for (const y of [db + 2, db + 24, db + 44, dt - 1]) F.put(0xd4d6d8, noWin(new THREE.CylinderGeometry(DR + 1, DR + 1, 2, 64, 1, true).translate(0, y, 0)));
  for (let i = 0; i < 24; i++) {
    const a = (i + .5) / 24 * TAU;
    if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < .5) continue;
    F.put(0xd4d6d8, noWin(new THREE.BoxGeometry(1.4, DH - 4, 1.2).translate(DR + .5, 0, 0).rotateY(-a).translate(0, db + DH / 2, 0)));
  }
  F.cyl('plain', DR - 6, DR - 12, dt, dt + 5, 0, 0, 48);
  for (let k = 0; k < 4; k++) F.box('plain', 10, 4, 8, -14 + (k % 2) * 20, dt + 7, -12 + (k >> 1) * 24);

  // Switching windows round the drum, clear of the sign's face (a near 0).

  for (let k = 0; k < 40; k++) {
    const a = (R() - .5) * TAU, y = db + 6 + (R() * 14 | 0) * 4;
    if (Math.abs(a) < .5 && y > dt - 26) continue;
    L.window(F, Math.cos(a) * (DR + .3), y, Math.sin(a) * (DR + .3), a, 3, 1.8);
  }

  // The sign panel on the drum's downhill face: MEDICAL and a red cross.

  F.box('dark', 1, 12, 48, DR + 2.2, dt - 14, 0);
  for (const z of [-16, 16]) F.box('dark', 6, 2, 2, DR - 1, dt - 14, z);
  K.signs.add(F, 'med', 8, DR + 3.1, dt - 14, -6, 0);
  K.signs.add(F, 'cross', 9, DR + 3.1, dt - 14, 17, 0);

  // The pad on a cantilever off the drum's Earth end: a plate with a hazard rim, a red cross, green corner lamps.

  const padX = DR + 18, py = dt + 3;
  F.box('plain', 46, 1.4, 46, padX, py - .7, 0);
  F.box('hazard', 48, .8, 48, padX, py - 1.2, 0);
  F.box('red', 30, .3, 7, padX, py + .2, 0);
  F.box('red', 7, .32, 30, padX, py + .2, 0);
  for (const z of [-14, 14]) {
    F.box('dark', 40, 2.4, 2.4, DR - 2, py - 2.6, z);
    const g = new THREE.BoxGeometry(1.6, 1.6, Math.hypot(30, 22)).rotateY(Math.PI / 2).rotateZ(Math.atan2(22, 30)).translate(DR + 9, py - 13, z);
    F.put('dark', g);
  }
  for (const s of [-1, 1]) for (const e of [-1, 1]) { F.box('green', 1.2, .8, 1.2, padX + s * 21, py + .4, e * 21); L.dot(F.at(padX + s * 21, py + 1, e * 21), [.6, 3.4, .6], 0, 2.2); }
  L.beacon(F.at(-DR + 8, dt + 16, 0), [4, .35, .25], 1);
  F.box('dark', 1.2, 10, 1.2, -DR + 8, dt + 10, 0);

  // The ward wing: an arc of radius 112 m round the drum, 28 m deep, from -62° to 62° round its downhill side, its
  // roof 12 m over the drum's foot. Its walls run on down to the falling ground. Floodlit white with a window grid,
  // a rim at the roof.

  const WR = 112, WD = 28, WH = 34, A = 62 * D, wt = db + 12, wb = wt - WH, wf = wb - 44, N = 50;
  const q = K.parts.quads(), roof = K.parts.quads(), rim = K.parts.quads();
  const pt = (a, r, y) => [Math.cos(a) * r, y, Math.sin(a) * r];
  for (let i = 0; i < N; i++) {
    const a0 = -A + i / N * 2 * A, a1 = -A + (i + 1) / N * 2 * A, u0 = a0 * WR, u1 = a1 * WR;
    for (const [r, s] of [[WR + WD / 2, 1], [WR - WD / 2, -1]]) {
      const n0 = [Math.cos(a0) * s, 0, Math.sin(a0) * s], n1 = [Math.cos(a1) * s, 0, Math.sin(a1) * s];
      q.quad([[pt(a0, r, wf), n0, [u0, wf]], [pt(a1, r, wf), n1, [u1, wf]], [pt(a1, r, wt), n1, [u1, wt]], [pt(a0, r, wt), n0, [u0, wt]]]);
    }
    roof.quad([[pt(a0, WR - WD / 2, wt), [0, 1, 0], [0, 0]], [pt(a1, WR - WD / 2, wt), [0, 1, 0], [0, 0]], [pt(a1, WR + WD / 2, wt), [0, 1, 0], [0, 0]], [pt(a0, WR + WD / 2, wt), [0, 1, 0], [0, 0]]]);
    for (const r of [WR - WD / 2 - .6, WR + WD / 2 + .6]) {
      const o = r > WR ? 1 : -1;
      rim.quad([[pt(a0, r, wt - 2), [Math.cos(a0) * o, 0, Math.sin(a0) * o], [0, 0]], [pt(a1, r, wt - 2), [Math.cos(a1) * o, 0, Math.sin(a1) * o], [0, 0]], [pt(a1, r, wt + 1), [Math.cos(a1) * o, 0, Math.sin(a1) * o], [0, 0]], [pt(a0, r, wt + 1), [Math.cos(a0) * o, 0, Math.sin(a0) * o], [0, 0]]]);
    }
  }
  for (const a of [-A, A]) {
    const t = [-Math.sin(a) * Math.sign(a), 0, Math.cos(a) * Math.sign(a)];
    q.quad([[pt(a, WR - WD / 2, wf), t, [0, wf]], [pt(a, WR + WD / 2, wf), t, [WD, wf]], [pt(a, WR + WD / 2, wt), t, [WD, wt]], [pt(a, WR - WD / 2, wt), t, [0, wt]]]);
  }
  const own = g => (g.userData.uv = true, g);
  F.put(WHITE_C, own(q.geo()));
  F.put(0xd4d6d8, noWin(roof.geo()));
  F.put(0xd4d6d8, noWin(rim.geo()));
  for (let k = 0; k < 30; k++) {
    const a = (R() * 2 - 1) * A * .95, y = wb + 2 + (R() * 8 | 0) * 4;
    L.window(F, Math.cos(a) * (WR + WD / 2 + .3), y, Math.sin(a) * (WR + WD / 2 + .3), a, 3, 1.8);
  }
  for (let k = 0; k < 16; k++) { const a = (R() * 2 - 1) * A; L.dot(F.at(Math.cos(a) * (WR + WD / 2 + 2), wb + 4 + R() * (WH - 8), Math.sin(a) * (WR + WD / 2 + 2)), COOL.map(c => c * 1.8), 1600, 1.6); }

  // Glass bridges from the drum to the wing, and roof plant on the wing.

  for (const a of [-.55, 0, .55]) {
    const len = WR - WD / 2 - DR, mid = DR + len / 2, y = wt - 8;
    K.glass.put(F, new THREE.BoxGeometry(len + 2, 6, 10).translate(mid, y, 0).rotateY(-a));
  }
  for (let k = 0; k < 6; k++) { const a = (k / 5 - .5) * A * 1.4; F.box(k % 2 ? 'plain' : 'dark', 10, 3, 12, Math.cos(a) * WR, wt + 1.5, Math.sin(a) * WR, -a); }

  // Floodlights on the rock in front of the wing and at the drum's foot.

  for (const a of [-.5, .5]) { const x = Math.cos(a) * (WR + 50), z = Math.sin(a) * (WR + 50); L.lamp(F.at(x, F.ground(x, z) + 20, z), WHITE, .45, 170); }
  L.lamp(F.at(DR + 30, db + 16, 0), COOL, .3, 120);
  L.puff(F.at(Math.cos(A) * (WR + WD / 2 + 1), wb + 8, Math.sin(A) * (WR + WD / 2 + 1)), F.dir(Math.cos(A), 0, Math.sin(A)));
  return { F, pad: F.at(padX, py + 1, 0), padFrame: F, padX, padY: py, at: F.at(WR * .45, (db + dt) / 2, 0) };
}

// ---------- resident habs ----------

// Terraces cut into the slope. Rows run along contours (constant θ) 1.3° to 2.4° apart, each in runs of 4 to 12
// bays (26 m) with gaps, so the ends stagger. A run splits into level segments wherever the ground under it changes
// by more than 12 m, so every floor is level to residents' up. A segment is a glass window band whose roof, a
// regolith-gray tread, reaches back to the rock; some carry a set-back band of ribbon windows. A segment stops
// where the rock does not close behind its roof within 40 m. Slab blocks and old cylinder modules stand among the
// terraces, which keep clear of them.

const NOWIN = [.3, .25];

export function habs(K, L, spec, rock) {
  const R = K.rng, { θ0, θ1, φ0, φ1, slabs = [], drums = [], sign } = spec, span = (φ1 - φ0 + 360) % 360 || 360;
  const noise = (θ, φ) => Math.sin(θ * .9 + φ * .21) + Math.sin(φ * .53 - θ * .4 + 2) * .7 + Math.sin(φ * 1.7 + θ * 1.3) * .35;
  const O = K.frameOf(new THREE.Matrix4()), Y = new V(0, 1, 0), RUP = new V(0, -1, 0), _q = new V(), _d = new V();
  const clear = [];
  let blocks = 0;

  // Slab blocks: hull towers on stepped footings with lamp crowns. The first carries the zone's sign.

  const out = [];
  for (const [i, s] of slabs.entries()) {
    const F = K.frame(s.θ, s.φ, { yaw: s.yaw ?? 0 }), w = s.w ?? 26, d = s.d ?? 76, hgt = s.h, g = F.ground(0, 0) + 4;
    F.plinth('hull', w + 10, d + 10, 0, 0, g);
    F.box('hull', w, hgt, d, 0, g + hgt / 2, 0);
    F.box('plain', w + 2, 6, d + 2, 0, g + hgt + 3, 0);
    F.box('lamp', w + 2.4, .8, .8, 0, g + hgt + 1, d / 2 + 1.2);
    F.box('lamp', w + 2.4, .8, .8, 0, g + hgt + 1, -d / 2 - 1.2);
    const sy = g + hgt - 10, sw = i || !sign ? 0 : 7 * K.signs.rects[sign].aspect / 2 + 3;
    if (sw) { F.box('dark', .8, 10, sw * 2, w / 2 + .4, sy, 0); K.signs.add(F, sign, 7, w / 2 + 1.2, sy, 0, 0); }
    for (let k = 0; k < 14; k++) {
      const x = (R() < .5 ? 1 : -1) * (w / 2 + .3), y = g + 6 + (R() * (hgt - 10) / 4 | 0) * 4, z = (R() - .5) * (d - 10);
      if (x > 0 && Math.abs(z) < sw && Math.abs(y - sy) < 7) continue;
      L.window(F, x, y, z, x > 0 ? 0 : Math.PI, 3, 1.8);
    }
    for (let k = 0; k < 10; k++) L.dot(F.at(w / 2 + 2, g + 4 + R() * (hgt - 8), (R() - .5) * d), COOL.map(c => c * (1.3 + R())), 1700, 1.6);
    L.beacon(F.at(0, g + hgt + 8, 0), [4, .35, .25]);
    L.lamp(F.at(w / 2 + 30, g + 10, 0), COOL, .25, 110, 0);
    out.push({ F, top: F.at(0, g + hgt, 0) });
    clear.push({ p: F.at(0, g, 0), r: d / 2 + 45 });
  }

  // Old construction modules: cylinders on their sides, ringed with bands, on short legs.

  for (const c of drums) {
    const F = K.frame(c.θ, c.φ, { yaw: c.yaw ?? 0 }), g = F.ground(0, 0) + 6, r = c.r ?? 11, l = c.l ?? 64;
    const S = F.sub(new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, g + r + 4, 0));
    S.cyl('plain', r, r, -l / 2, l / 2, 0, 0, 20);
    for (const y of [-l / 2 + 8, -l / 6, l / 6, l / 2 - 8]) S.cyl('band', r + .4, r + .4, y - 3, y + 3, 0, 0, 20);
    S.cyl('dark', r * .6, r * .6, -l / 2 - 3, -l / 2, 0, 0, 12);
    for (const z of [-l / 3, l / 3]) F.plinth('dark', 6, 6, 0, z, g + 4.5, { cell: 6 });
    L.puff(S.at(0, -l / 2 - 3, 0), F.dir(0, 0, -1));
    clear.push({ p: F.at(0, g, 0), r: l / 2 + 40 });
  }

  // The rock's height (castle y) under a point, along residents' down (+y).

  function groundY(p) {
    const s = rock.raycast(_q.set(p.x, p.y - 400, p.z), Y, 1200);
    return s == null ? p.y + 80 : p.y - 400 + s;
  }

  // How far inward from p, at castle height y, until the rock closes over a roof: from s0 to max, or -1.

  function depth(p, o, y, max = 40, s0 = 4) {
    for (let s = s0; s < max; s += 3) {
      _q.set(p.x - o.x * s, y, p.z - o.z * s);
      if (_q.length() < rock.radius(_d.copy(_q).normalize()) + 1) return s + 3;
    }
    return -1;
  }

  // Rows and runs. Each run keeps one castle height Y, the rock's height where it starts, and follows that contour:
  // its bays sit where the ground crosses Y, so the ground under a run stays level and the run bends with the rock.

  const yAt = (θ, φ) => { _d.set(Math.sin(θ * D) * Math.cos(φ * D), -Math.cos(θ * D), Math.sin(θ * D) * Math.sin(φ * D)); return _d.y * rock.radius(_d); };
  function contour(Y, φ, θg) {
    let a = θg - 2.5, b = θg + 2.5;
    if (yAt(a, φ) > Y || yAt(b, φ) < Y) return null;
    for (let i = 0; i < 14; i++) { const m = (a + b) / 2; if (yAt(m, φ) < Y) a = m; else b = m; }
    return (a + b) / 2;
  }
  for (let θ = θ0 + .6 + R() * .6; θ <= θ1 - .8; θ += 1.3 + R() * 1.1) {
    const p0 = rock.surface(θ, φ0, 30).p, step = 26 / Math.hypot(p0.x, p0.z) / D, n = Math.floor(span / step);
    for (let i = R() * 5 | 0; i < n;) {
      const len = Math.min(n - i, 5 + (R() * 12 | 0)), edge = Math.min(i, n - i - len) / n;
      if (noise(θ, φ0 + (i + len / 2) * step) + edge * 6 > -.4) run(θ, Array.from({ length: len }, (_, k) => φ0 + (i + k) * step));
      i += len + 1 + (R() * 5 | 0);
    }
  }

  // A run: bays on the contour, 5 m out from the surface, split where a slab or drum stands (measured across
  // residents' up, so a tall slab clears the terraces above its foot too), or where the contour leaves the zone or
  // jumps.

  function run(θr, φs) {
    const Y = yAt(θr, φs[0]);
    let pts = [], θp = θr;
    for (const φ of φs) {
      const θ = contour(Y, φ, θp);
      if (θ == null || θ < θ0 || θ > θ1 || Math.abs(θ - θp) > 1.2) { segment(pts, Y); pts = []; if (θ == null) continue; }
      θp = θ;
      const { p } = rock.surface(θ, φ, 30), o = new V(p.x, 0, p.z).normalize(), f = p.clone().addScaledVector(o, 5);
      if (θ < θ0 || θ > θ1 || clear.some(c => Math.hypot(c.p.x - f.x, c.p.z - f.z) < c.r)) { segment(pts, Y); pts = []; continue; }
      pts.push({ p, o, f, g: groundY(f) });
    }
    segment(pts, Y);
  }
  function segment(pts, Y) {
    if (pts.length >= 3) build(pts, Y, 16 + (R() < .3 ? 8 : 0) + (R() * 2 | 0) * 4, R() < .55 ? 8 + (R() * 2 | 0) * 4 : 0, 2);
  }

  // A level segment: the roof sits h1 m over the contour, and the window band runs down to the ground in front.
  // Points with no rock behind the roof split it.

  function build(pts, Y, h1, h2, tries) {
    const T = Y - h1, top2 = T - h2;
    for (const q of pts) q.back = depth(q.f, q.o, T + .5);
    if (pts.some(q => q.back < 0)) {
      if (!tries) return;
      let cur = [];
      for (const q of pts) {
        if (q.back >= 0) { cur.push(q); continue; }
        if (cur.length >= 3) build(cur, Y, h1, h2, tries - 1);
        cur = [];
      }
      if (cur.length >= 3) build(cur, Y, h1, h2, tries - 1);
      return;
    }
    blocks += pts.length;
    let u = 0, set = h2 > 0;
    for (const [k, q] of pts.entries()) {
      if (k) u += q.f.distanceTo(pts[k - 1].f);
      q.u = u; q.base = q.g + 6;
      q.back2 = set && q.back > 16 ? depth(q.f, q.o, top2 + .5, 40, 12) : -1;
      if (q.back2 < 0) set = false;
    }

    // Quad strips: the window band (UV v = -y, so window rows line up on every terrace), the treads and the
    // set-back band.

    const at = (q, off, y) => [q.f.x - q.o.x * off, y, q.f.z - q.o.z * off];
    const W = K.parts.quads(), B = K.parts.quads(), C = K.parts.quads(), up = [0, -1, 0];
    for (let k = 0; k + 1 < pts.length; k++) {
      const a = pts[k], b = pts[k + 1], n = a.o.clone().add(b.o).normalize().toArray();
      W.quad([[at(a, 0, a.base), n, [a.u, -a.base]], [at(b, 0, b.base), n, [b.u, -b.base]], [at(b, 0, T), n, [b.u, -T]], [at(a, 0, T), n, [a.u, -T]]]);
      C.quad([[at(a, 0, T), up, NOWIN], [at(b, 0, T), up, NOWIN], [at(b, b.back, T), up, NOWIN], [at(a, a.back, T), up, NOWIN]]);
      if (set) {
        B.quad([[at(a, 10, T + 1), n, [a.u, -T - 1]], [at(b, 10, T + 1), n, [b.u, -T - 1]], [at(b, 10, top2), n, [b.u, -top2]], [at(a, 10, top2), n, [a.u, -top2]]]);
        C.quad([[at(a, 10, top2), up, NOWIN], [at(b, 10, top2), up, NOWIN], [at(b, b.back2, top2), up, NOWIN], [at(a, a.back2, top2), up, NOWIN]]);
      }
    }
    for (const [q, nb] of [[pts[0], pts[1]], [pts[pts.length - 1], pts[pts.length - 2]]]) {
      const t = q.f.clone().sub(nb.f).normalize().toArray();
      W.quad([[at(q, 0, q.base), t, [0, -q.base]], [at(q, q.back, q.base), t, [q.back, -q.base]], [at(q, q.back, T), t, [q.back, -T]], [at(q, 0, T), t, [0, -T]]]);
      if (set) B.quad([[at(q, 10, T + 1), t, [0, -T - 1]], [at(q, q.back2, T + 1), t, [q.back2, -T - 1]], [at(q, q.back2, top2), t, [q.back2, -top2]], [at(q, 10, top2), t, [0, -top2]]]);
    }
    K.glass.raw(W.geo());
    if (set) O.raw('band', B.geo());
    K.flood.raw(C.geo(), REGOLITH);

    // Dark glass roof bays, switching windows, far speckle and warm porch lamps along the tread's edge.

    for (const [k, q] of pts.entries()) {
      const fr = K.frameOf(new THREE.Matrix4().makeBasis(q.o, RUP, new V().crossVectors(q.o, RUP)).setPosition(q.f));
      const top = q.f.y - T, gl = q.f.y - q.g;
      if (R() < .12 && q.back > 20) K.glass.put(fr, new THREE.BoxGeometry(8, .8, 14).translate(-q.back * .55, top + .3, 0));
      if (R() < .45) L.window(fr, .3, top - 3 - (R() * Math.max(1, (top - gl) / 4 - 1) | 0) * 4, (R() - .5) * 20, 0, 3, 1.8);
      if (R() < .75) L.dot(fr.at(2, gl + 3 + R() * (top - gl - 4), (R() - .5) * 24), COOL.map(c => c * (1.4 + R())), 1500, 1.8);
      if (k % 2) L.dot(fr.at(1.2, top - 1.4, 0), WARM.map(c => c * 1.5), 0, 1.7);
    }
  }
  return { blocks, slabs: out };
}

// ---------- construction site ----------

// A housing frame going up against the slope: floodlit silver cladding on the lower floors, bare columns and beams
// above, a stock pile of girders, floodlight masts and a tower crane whose jib, trolley and hook move (movers.js).
// The OCV works its top.

export function construction(K, L, site) {
  const F = K.frame(site.θ, site.φ, { yaw: site.yaw ?? 0 }), R = K.rng;
  const NX = 5, NZ = 9, P = 10, w = NX * P, d = NZ * P, g = F.ground(0, 0) + 4, H = 176, clad = 64, decks = 120;
  F.plinth(SILVER, w + 16, d + 16, 0, 0, g);
  for (const s of [-1, 1]) { F.box('hazard', w + 17, 1, 2, 0, g - .3, s * (d / 2 + 7.5)); F.box('hazard', 2, 1, d + 13, s * (w / 2 + 7.5), g - .3, 0); }
  F.box(SILVER, w, clad, d, 0, g + clad / 2, 0);
  for (let z = -d / 2 + 5; z < d / 2; z += 10) for (const y of [g + 1.2, g + clad + .6]) F.box('lamp', 1.2, .8, 3, w / 2 + 1.2, y, z);
  for (let i = 0; i <= NX; i++) for (let j = 0; j <= NZ; j++) {
    const x = -w / 2 + i * P, z = -d / 2 + j * P, edge = i === 0 || i === NX || j === 0 || j === NZ;
    const top = H - (edge ? 0 : 8) - ((i * 3 + j * 5) % 7) * (j > NZ - 3 ? 8 : 2);
    F.box('dark', 1.2, top - clad, 1.2, x, g + (clad + top) / 2, z);
  }
  for (let y = clad + 8; y <= H - 8; y += 8) {
    const full = y <= decks;
    for (let i = 0; i <= NX; i++) F.box('rust', .8, .9, full ? d : d * .6, -w / 2 + i * P, g + y, full ? 0 : -d * .2);
    for (let j = 0; j <= NZ; j += full ? 1 : 2) F.box('rust', w, .9, .8, 0, g + y, -d / 2 + j * P);
    if (full && y % 16 === 0) F.box('plain', w - 1, .5, d - 1, 0, g + y - .7, 0);
  }
  // The stock pile downhill, where the crane's hook drops for girders.

  const sx = w / 2 + 24, sz = d / 2 + 4, sg = F.ground(sx, sz) + 2;
  F.plinth('plain', 30, 34, sx, sz, sg);
  for (let k = 0; k < 8; k++) F.box('rust', 16, 1.8, 2.4, sx + (k % 2) * 6 - 3, sg + .9 + (k / 4 | 0) * 1.9, sz - 9 + (k % 4) * 4.5, .2);
  for (let k = 0; k < 3; k++) F.box('plain', 8, 3, 8, sx - 8, sg + 1.5 + k * 3.1, sz + 11);
  L.lamp(F.at(sx, sg + 30, sz), WHITE, .35, 120);

  // Floodlight masts at three corners.

  for (const [x, z] of [[w / 2 + 6, d / 2 + 6], [w / 2 + 6, -d / 2 - 6], [-w / 2 - 6, -d / 2 - 6]]) {
    F.box('dark', 1.4, 40, 1.4, x, g + 20, z);
    F.box('lamp', 5, 2, 3, x, g + 40, z);
    L.lamp(F.at(x * .7, g + 40, z * .7), WHITE, .6, 190);
  }

  // The tower crane's mast and slewing ring; the jib above it moves.

  // The tower crane stands beside the frame along the contour, its mast tied to the frame every 40 m.

  const cx = 0, cz = d / 2 + 16, cg = Math.min(g, F.ground(cx, cz) + 2), mast = H + 46 + g - cg;
  F.plinth('plain', 12, 12, cx, cz, cg);
  F.box('hazard', 4.4, mast, 4.4, cx, cg + mast / 2, cz);
  F.box('dark', 5.6, 3, 5.6, cx, cg + mast + 1.5, cz);
  for (let y = g + 40; y < g + H; y += 40) F.box('dark', 1, 1, 14, cx, y, d / 2 + 7);
  L.beacon(F.at(cx, cg + mast + 14, cz), [4, .35, .25], 1);
  const top = cg + mast + 3, ang = (x, z) => Math.atan2(z - cz, x - cx);
  L.puff(F.at(w / 2 + .5, g + 6, 0), F.dir(1, 0, 0));
  for (let k = 0; k < 14; k++) L.window(F, w / 2 + .3, g + 6 + (R() * 13 | 0) * 4, (R() - .5) * (d - 12), 0, 3, 1.8);
  const crane = { x: cx, z: cz, y: top, ψ0: ang(0, 0), ψ1: ang(sx, sz), drop: top - sg - 8 };
  return { F, g, w, d, H, clad, crane, top: F.at(0, g + H, 0), at: F.at(0, g + H * .5, 0) };
}

// ---------- solar farm ----------

// Straight booms across the flank at staggered lengths and angles, held about 24 m off the rock on pylons, with
// panel pairs on both sides turned halfway between the sun and the open sky, so the arrays catch the sun and face
// the visitor. Panels are thin plates in one mesh with their own cell material and cast no shadow; booms and
// pylons go into the shared set.

export function solarFarm(K, L, site, rock) {
  const SUN = site.sun.clone().normalize(), geos = [], booms = [], tmp = new THREE.Matrix4(), O = K.frameOf(new THREE.Matrix4());
  const out = (θ, φ, h) => { const { p, n } = rock.surface(θ, φ, 160); return { p, n, q: p.clone().addScaledVector(n, h) }; };

  // One panel, 24 by 30 m: the cell face in meter UVs, every other face on a spot inside a cell.

  const plate = new THREE.BoxGeometry(24, 30, .5), pn = plate.attributes.normal, pp = plate.attributes.position, puv = plate.attributes.uv;
  for (let i = 0; i < puv.count; i++) puv.setXY(i, ...(pn.getZ(i) > .5 ? [pp.getX(i), pp.getY(i)] : [1.5, 1.5]));
  for (const [θa, φa, θb, φb] of site.booms) {
    const a = out(θa, φa, 24), b = out(θb, φb, 24), n = a.n.clone().add(b.n).normalize();

    // Lift the boom where the rock bulges under it.

    let lift = 0;
    for (let k = 1; k < 10; k++) {
      const q = a.q.clone().lerp(b.q, k / 10), d = q.clone().normalize(), g = rock.radius(d);
      lift = Math.max(lift, g + 22 - q.length());
    }
    a.q.addScaledVector(n, lift); b.q.addScaledVector(n, lift);
    const t = b.q.clone().sub(a.q), len = t.length();
    t.normalize();
    const face = SUN.clone().add(n).normalize();
    face.addScaledVector(t, -face.dot(t)).normalize();
    const x = new V().crossVectors(t, face);
    const B = K.frameOf(new THREE.Matrix4().makeBasis(x, t, face).setPosition(a.q));
    B.box('dark', 3.4, len, 3.4, 0, len / 2, 0);
    for (let y = 0; y <= len + 1; y += 50) B.box('plain', 5, 2, 5, 0, y, 0);
    for (const y of [0, len]) { B.box('lamp', 3, 3, 3, 0, y + (y ? 2.5 : -2.5), 0); L.beacon(B.at(0, y + (y ? 6 : -6), 0), [4, .35, .25]); }

    // Pylons from the rock to the boom at its ends and every 150 m.

    for (let y = 30; y < len; y += Math.max(120, (len - 60) / Math.round((len - 60) / 150))) {
      const top = B.at(0, Math.min(y, len - 30), 0), d = top.clone().normalize(), foot = d.clone().multiplyScalar(rock.radius(d) - 6);
      const hgt = top.distanceTo(foot), dir = top.clone().sub(foot).normalize();
      const rot = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new V(0, 1, 0), dir));
      O.put('dark', new THREE.CylinderGeometry(1.4, 2.2, hgt, 8).applyMatrix4(rot).translate(...foot.clone().addScaledVector(dir, hgt / 2).toArray()));
      O.put('plain', new THREE.CylinderGeometry(7, 9, 8, 10).applyMatrix4(rot).translate(...foot.clone().addScaledVector(dir, 2).toArray()));
    }

    // Panels: pairs every 34 m, each 30 m along the boom and 24 m across, on an arm.

    for (let y = 18; y < len - 14; y += 34) for (const sd of [-1, 1]) {
      tmp.makeBasis(x, t, face).setPosition(B.at(sd * 16, y, 0));
      geos.push(plate.clone().applyMatrix4(tmp));
      B.box('dark', 6, 1, 1, sd * 3.5, y, -.6);
    }
    L.lamp(a.p.clone().addScaledVector(a.n, 10), COOL, .2, 90, 0);
    booms.push({ B, len });
  }
  const mesh = new THREE.Mesh(mergeAll(geos), K.solarMat);
  mesh.name = 'nearside:solar';
  mesh.userData.static = true;
  mesh.userData.casts = false;
  return { mesh, booms };
}

// ---------- camera masts ----------

// Masts standing out of the rock along its normal: a footing, a pole and a pan head (a mover) with a red tally lamp.

export function masts(K, L, sites, ctx) {
  const out = [];
  for (const [θ, φ] of sites) {
    const o = new THREE.Object3D();
    ctx.seat(o, θ, φ, { up: 'normal', sink: 1, yaw: K.rng() * TAU });
    o.updateMatrix();
    const F = K.frameOf(o.matrix.clone());
    F.cyl('plain', 1.8, 1.3, -1.5, 1.2, 0, 0, 8);
    F.cyl('plain', .4, .32, 1, 11, 0, 0, 6);
    F.box('dark', 1.4, 2, 1, .9, 3, 0);
    F.box('dark', 1.2, .8, 1.2, 0, 11.2, 0);
    F.cyl('dark', .06, .06, 11, 15, -.5, .4, 4);
    out.push({ F, θ, φ });
  }
  return out;
}
