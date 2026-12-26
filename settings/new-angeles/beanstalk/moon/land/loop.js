// The Tube-lev loop: one closed tube past almost every place of Heinlein, 21 km round, with 5 km underground from
// Lunacent through Harriman's cavern to Haas-Bioroid's vaults. Tube-lev is canon; the loop, its route, its tunnel and all
// shapes here are INVENTED. The route is the ride section of plan.json, ride-path.js turns it into heights.
//
// Above ground it is the lines' glass tube (city.js). At each portal it runs down a trench into a hood with
// pressure doors, and goes on as a bore through the rock. Sights underground are modules in under/ (HEINLEIN.md).
//
// build() returns { path, lane, inside(cam), under(on), update }. inside is true while the camera rides in the bore behind
// closed doors, riding while it is anywhere in the tube. under(true) then hides what stands above ground.

import * as THREE from 'three';
import { PLAN } from '../layout.js';
import { COVER, network, ridePath } from '../ride-path.js';
import { STRATA } from '../under/sealed.js';
import { carNear, noseNear, tailNear } from '../train.js';
import { LINE, R, pylon, tramCar, tramNose, tramTail, tubeGlass } from './city.js';

export const site = { x: 0, z: 0, accent: LINE };

const { PI, abs, asin, cos, floor, hypot, max, min, round, sin } = Math, TAU = PI * 2;
const sat = v => min(1, max(0, v)), ease = k => k * k * (3 - 2 * k);

// The bore's radius, and the heights of the guideway's top and the walkways, from the tube's center.

const BORE = 6.4, RAIL = -2.7, WALK = -2.3, EDGE = 3.9, FOOT = asin(WALK / BORE);

// The trains keep to one lane, meters to the right of the ride's direction. The ride has the other.

const LANE = 1.95, SPEED = 70, CARS = 3, GAP = 16;

// The trench's half width and its floor under the tube's center.

const WIDE = 8.6, FLOOR = -4.7;

// A door starts to open for a car this far away and is open at half of that. It shuts once the train is past.

const OPENS = 170, SHUTS = [25, 85];

export default async function build(K) {
  const { V, HUE, P, at, rnd, group, quality } = K, M4 = THREE.Matrix4, low = quality === 'low', zero = new M4().makeScale(0, 0, 0);
  const net = network(PLAN, at), path = ridePath(PLAN, at, net.all), { len } = path, wrap = s => ((s % len) + len) % len;
  const ahead = (a, b) => wrap(b - a), apart = (a, b) => { const d = ahead(a, b); return min(d, len - d); };
  await K.rest();

  // A point of the loop with r, the level unit vector to the right of travel. off(q, u, h) lies u to the right and h up.

  const spot = s => { const p = path.sample(s), l = hypot(p.dir[0], p.dir[2]); p.s = s; p.r = [-p.dir[2] / l, p.dir[0] / l]; p.h = p.y - p.ground; return p; };
  const off = (q, u, h) => new V(q.x + q.r[0] * u, q.y + h, q.z + q.r[1] * u);
  const yawOf = q => Math.atan2(-q.dir[0], q.dir[2]);
  const turned = (q, u = 0, h = 0, way = 1, scale = 1) => { const f = new V(...q.dir).multiplyScalar(way), x = new V().crossVectors(new V(0, 1, 0), f).normalize(); return new M4().makeBasis(x, new V().crossVectors(f, x), f).scale(new V(scale, scale, scale)).setPosition(off(q, u, h)); };

  // Sweeps a section [side, height] along the loop from s0 for a length, in even steps.

  const steps = (s0, length, step) => { const n = max(1, round(length / step)); return Array.from({ length: n + 1 }, (_, i) => spot(s0 + length * i / n)); };
  function sweep(S, qs, sec, look) {
    const pos = [];
    let was = null;
    for (const q of qs) {
      const c = sec.map(([u, h]) => { const p = off(q, u, typeof h === 'function' ? h(q, u) : h); return [p.x, p.y, p.z]; });
      if (was) for (let k = 0; k + 1 < sec.length; k++) pos.push(...was[k], ...c[k], ...was[k + 1], ...was[k + 1], ...c[k], ...c[k + 1]);
      was = c;
    }
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    return S.add(g, look);
  }

  // ---------- portals ----------

  // From open to deep: the trench starts where the tube meets the dust, the hood stands where the bore's crown is
  // still over the ground, and the ground closes over the bore at the end. into is 1 when the ride goes under there.

  const kept = path.spans.filter(t => !t.shallow);
  if (kept.length < path.spans.length) console.warn(`loop: ${path.spans.length - kept.length} tunnel(s) too shallow for a portal`);
  const portals = path.portals.filter(p => kept.some(t => t.s0 === p.s || t.s1 === p.s)).map(({ s, down, out }) => {
    const into = down ? 1 : -1, find = (h, from = -min(400, out / 2)) => { let k = from; while (k < COVER.reach && path.sample(s + into * k).y - path.sample(s + into * k).ground > h) k += 1; return k; };
    const open = find(4.4), hood = find(-3.6), shut = find(-COVER.depth), to = k => s + into * k;
    return { s, x: path.sample(s).x, z: path.sample(s).z, into, open: to(open), hood: to(hood), deep: to(shut), door: to(hood + 9), long: shut - open, k: 0 };
  });
  const spans = kept.map(({ s0 }) => {
    const a = portals.find(p => p.into > 0 && apart(p.s, s0) < 1), b = portals.filter(p => p.into < 0).sort((p, q) => ahead(s0, p.s) - ahead(s0, q.s))[0];
    return { a, b, s0: wrap(a.hood), length: ahead(a.hood, b.hood) };
  });
  const depth = s => { for (const t of spans) { const k = ahead(t.s0, s); if (k < t.length) return { t, k }; } return null; };

  // ---------- above ground: tube, guideway, pylons ----------

  const airs = spans.length ? spans.map((t, i) => { const n = spans[(i + 1) % spans.length], s0 = wrap(t.b.hood); return { s0, length: ahead(s0, n.a.hood) || len }; }) : [{ s0: 0, length: len }];
  const beam = [[0, -3.9], [-3.6, RAIL], [-3.1, RAIL], [-3.05, RAIL + .28], [-2.8, RAIL + .28], [-2.75, RAIL], [-1.15, RAIL], [-1.1, RAIL + .28], [-.85, RAIL + .28], [-.8, RAIL], [.8, RAIL], [.85, RAIL + .28], [1.1, RAIL + .28], [1.15, RAIL], [2.75, RAIL], [2.8, RAIL + .28], [3.05, RAIL + .28], [3.1, RAIL], [3.6, RAIL], [0, -3.9]];
  const strips = [[-3.45, RAIL + .06], [0, RAIL + .06], [3.45, RAIL + .06]], n0 = low ? 4 : 7, gap = len / n0, SEG = low ? 10 : 16;
  const glass = { pos: [], nor: [], t: [], w: [], idx: [] }, posts = [];
  const others = [...net.lines, ...net.belts, net.walk, ...net.roads], taken = (x, z, d) => others.some(p => { for (let i = 0; i + 1 < p.n; i++) { const a = p.X[i], b = p.Z[i], dx = p.X[i + 1] - a, dz = p.Z[i + 1] - b, u = sat(((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz)); if (hypot(a + dx * u - x, b + dz * u - z) < d) return true; } return false; });
  for (const { s0, length } of airs) {
    const qs = steps(s0, length, 12);
    let base = -1;
    for (const q of qs) {
      const start = glass.pos.length / 3;
      for (let k = 0; k <= SEG; k++) { const a = k / SEG * TAU, c = cos(a), s = sin(a); glass.pos.push(q.x + q.r[0] * c * R, q.y + s * R, q.z + q.r[1] * c * R); glass.nor.push(q.r[0] * c, s, q.r[1] * c); glass.t.push(q.s, k / SEG, 1); glass.w.push(-gap, len); }
      if (base >= 0) for (let k = 0; k < SEG; k++) { const a = base + k, b = start + k; glass.idx.push(a, b, a + 1, a + 1, b, b + 1); }
      base = start;
    }
    await K.rest();
    sweep(K, qs, beam, { color: 0x878c90, gloss: 0 });
    for (const [u, h] of strips) sweep(K, qs, [[u - .07, h], [u + .07, h]], { color: LINE, glow: u ? .7 : .35 });
    for (let i = 0; i + 1 < qs.length; i++) { if (i % 60 === 0) await K.rest(); K.bar(off(qs[i], 0, R + .15), off(qs[i + 1], 0, R + .15), .28, { color: LINE, glow: 1.9, px: 1.15, seg: 3, open: true }); }

    // A pylon every 72 m, moved along where another line, a belt or a road passes below.

    for (let s = s0 + 30; s < s0 + length - 20; s += 72) {
      const q = [0, 12, -12, 24, -24].map(k => spot(s + k)).find(q => q.h > 4.4 && !taken(q.x, q.z, 13));
      if (!q) continue;
      posts.push([q.x, q.ground, q.z, q.h, Math.atan2(...q.r)]);
      if (q.h > 26) { K.lattice(new V(q.x, q.ground - 1, q.z), off(q, 0, -3.6), { w: 7, r: .34, px: .8, color: 0x8d8f8e }); K.beacon(off(q, 0, -5), HUE.amber, { size: 1.4, mode: 'steady' }); }
      if (q.h < 24 && (s - s0) % 144 < 72) K.pool(q.x, q.z, 46, .26, [.62, .84, 1]);
    }
    await K.rest();
  }
  const g = new THREE.BufferGeometry();
  for (const [name, list, size] of [['position', glass.pos, 3], ['normal', glass.nor, 3], ['aT', glass.t, 3], ['aW', glass.w, 2]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
  g.setIndex(glass.idx);
  const tube = new THREE.Mesh(g, tubeGlass(K, SPEED, .12));
  tube.renderOrder = 2;
  tube.userData.noShadow = true;
  group.add(tube);
  const q4 = new THREE.Quaternion();
  K.copies(pylon, posts.map(([x, y, z, h, yaw]) => new M4().compose(new V(x, y, z), q4.setFromEuler(new THREE.Euler(0, yaw - PI / 2, 0)), new V(1, h - 3.2, 1))));

  // ---------- the trench and the hood ----------

  const D = K.deep(), keep = new Set([D.group]);
  for (const p of portals) {
    await K.rest();
    const { into } = p, on = k => spot(p.hood + into * k), run = (a, b, step = 6) => { const s0 = p.hood + into * a, s1 = p.hood + into * b; return steps(min(s0, s1), abs(s1 - s0), step); };
    const cut = abs(p.hood - p.open), cover = abs(p.deep - p.hood), rim = (h = 0) => (q, u) => at(q.x + q.r[0] * u, q.z + q.r[1] * u) - q.y + h;

    // The gap in the ground, in oriented pieces that follow the bend.

    const n = Math.ceil((cut + cover) / 70), L = (cut + cover) / n;
    for (let i = 0; i < n; i++) { const q = on(-cut + (i + .5) * L); K.hole(q.x, q.z, WIDE + .5, L / 2 + .3, Math.atan2(-q.dir[0], q.dir[2])); }

    // Retaining walls with a coping, hazard stripes and a lamp rail, and the floor under the tube.

    const ditch = run(-cut - 6, 0);
    sweep(K, ditch, [[-WIDE - .2, FLOOR], [WIDE + .2, FLOOR]], { color: 0x6d6a64, kind: 3, gloss: 0 });
    for (const s of [-1, 1]) {
      sweep(K, ditch, [[s * WIDE, FLOOR - 1], [s * WIDE, rim(.7)], [s * (WIDE + 1.5), rim(.7)], [s * (WIDE + 1.7), rim(-1.2)]], { color: HUE.crete, kind: 4, gloss: .1 });
      sweep(K, ditch, [[s * (WIDE - .04), rim(-.1)], [s * (WIDE - .04), rim(.55)]], { color: HUE.hazard, kind: 7, glow: .12 });
      sweep(K, ditch, [[s * (WIDE - .12), rim(-.55)], [s * (WIDE - .12), rim(-.3)]], { color: HUE.amber, glow: 2 });
      for (let k = -cut + 8; k < -2; k += 12) { const q = on(k), top = rim(.6)(q, s * WIDE); K.beam(off(q, s * (WIDE - .3), FLOOR), off(q, s * (WIDE - .3), top), .9, .6, { color: 0x9b968a, kind: 4 }); }
      for (let k = -cut; k < cover; k += 24) { const q = on(k), a = off(q, s * (WIDE + 1), 0); K.pool(a.x, a.z, 26, .5, [1, .72, .42]); }
      for (const k of [-cut, -cut * .5]) { const q = on(k), a = off(q, s * (WIDE + 2.4), 0); K.bar(P(a.x, -1, a.z), P(a.x, 6, a.z), .16, { px: .8, seg: 5 }); K.beacon(P(a.x, 6.4, a.z), HUE.ruby, { size: .6, mode: 'pulse', rate: .5 }); }
    }

    // The hood: ribs of plascrete over the bore, lower toward the deep end, and a face with a round mouth.

    const q = on(0), dir = into, W = 15, top = 9.4, shell = run(0, cover + 5, 5), slope = h => (o, u) => { const k = sat(abs(o.s - p.hood) / (cover + 5)); return max(h * (1 - k) + (rim(-1.5)(o, u)) * k, rim(-1.5)(o, u)); };
    sweep(K, shell, [[-W - 3, rim(-1.5)], [-W, slope(4)], [-W + 5, slope(top)], [W - 5, slope(top)], [W, slope(4)], [W + 3, rim(-1.5)]], { color: HUE.crete, kind: 4, gloss: .15 });
    for (let k = 0; k <= cover; k += 6) { const o = on(k), t = slope(top + .5)(o, 0), m = slope(4.4)(o, W); if (t < rim(1)(o, 0)) break; for (const s of [-1, 1]) K.beam(off(o, s * (W + 3), rim(-1)(o, s * W)), off(o, s * (W + .2), m), 1.1, .9, { color: 0xb4aea2, kind: 4 }).beam(off(o, s * (W + .2), m), off(o, s * (W - 5), t), 1.1, .9, { color: 0xb4aea2, kind: 4 }); K.beam(off(o, 5 - W, t), off(o, W - 5, t), 1.1, .9, { color: 0xb4aea2, kind: 4 }); }
    const face = new THREE.Shape([[-W - 3, FLOOR - 1], [W + 3, FLOOR - 1], [W + 3, 2.6], [W, 4.4], [W - 5, top + .5], [5 - W, top + .5], [-W, 4.4], [-W - 3, 2.6]].map(a => new THREE.Vector2(...a))), mouth = [];
    for (let i = 0; i <= 32; i++) { const a = -.82 + (PI + 1.64) * i / 32; mouth.push(new THREE.Vector2(cos(a) * BORE, sin(a) * BORE)); }
    face.holes.push(new THREE.Path(mouth));
    const put = (g, k, o) => K.add(g.applyMatrix4(turned(on(k), 0, 0, -dir)), o);
    put(new THREE.ExtrudeGeometry(face, { depth: 1.2, bevelEnabled: false, curveSegments: 8 }), 0, { color: HUE.crete, kind: 4, gloss: .15 });
    const band = (r0, r1, z) => new THREE.RingGeometry(r0, r1, 40, 1, -.4, PI + .8).translate(0, 0, z);
    put(band(BORE + .5, BORE + 1.6, 1.26), 0, { color: HUE.hazard, kind: 7, glow: .35 });
    put(new THREE.TorusGeometry(BORE + .2, .22, 6, 40, PI + .8).rotateZ(-.4).translate(0, 0, 1.3), 0, { color: LINE, glow: 2.6 });
    for (const s of [-1, 1]) {
      const a = off(on(-1.6), s * 11.2, 6.2), b = off(on(-6), s * 8.4, 3);
      K.beam(a, a.clone().lerp(b, .12), 2.2, 1.2, { color: HUE.white, glow: 3.2 });
      for (const [u, h] of [[9.6, 1.6], [12.2, 1.6]]) { const c = off(on(-1.35), s * u, h); K.beam(c, off(on(-1.6), s * u, h), 1.5, 2.4, { color: HUE.amber, glow: .9 }); }
    }
    const word = off(on(-1.7), 0, 8.1), back = into > 0 ? 1 : -1, yaw = yawOf(q) + (back > 0 ? PI : 0);
    K.letters('TUBE-LEV LOOP', { at: word, yaw, size: 1.3, color: 0xdff2ff, mode: 'lit', glow: 2 });
    K.beacon(off(on(4), 0, top + 2.4), HUE.ruby, { size: 2, mode: 'pulse', rate: .4 });
    K.pool(q.x, q.z, 70, .5, [.62, .84, 1]);

    // The pressure doors: two leaves that slide into the rock, with stripes on their edges and a red lamp row.

    const d = spot(p.door), half = s => { const shape = new THREE.Shape(); shape.moveTo(0, RAIL + .3); for (let i = 0; i <= 16; i++) { const a = -PI / 2 + PI * i / 16; const x = cos(a) * (BORE + .1), y = sin(a) * (BORE + .1); if (y > RAIL + .3) shape.lineTo(x, y); else if (sin(-PI / 2 + PI * (i + 1) / 16) * (BORE + .1) > RAIL + .3) shape.lineTo(Math.sqrt((BORE + .1) ** 2 - (RAIL + .3) ** 2), RAIL + .3); } shape.closePath(); const g = new THREE.ExtrudeGeometry(shape, { depth: .9, bevelEnabled: false }).translate(0, 0, -.45); return s < 0 ? g.rotateY(PI) : g; };
    p.leaves = [-1, 1].map(s => {
      const m = K.part(n => {
        n.add(half(s), { color: 0x9aa0a4, kind: 2, gloss: .5 });
        for (const f of [-1, 1]) {
          n.box(s * .75, RAIL + .4, f * .5, 1.3, 8.2, .12, { color: HUE.hazard, kind: 7, glow: .3 });
          n.box(s * 3.2, 3.2, f * .52, 2.6, .34, .16, { color: HUE.red, glow: 2.2 });
          for (const h of [-1.2, 1]) n.box(s * 3.4, h, f * .52, 3.4, .3, .2, { color: 0x5b6165, gloss: .6 }).box(s * 4.6, h - .5, f * .54, .5, 1.3, .3, { color: 0x3c4043, gloss: .6 });
        }
      }, { deep: true });
      m.userData.home = turned(d);
      keep.add(m);
      return { m, s };
    });
    for (const k of [-.75, .75]) { const ring = new THREE.RingGeometry(BORE - .5, BORE + .05, 40, 1, FOOT, PI - 2 * FOOT); D.add(ring.applyMatrix4(turned(spot(p.door + k))), { color: HUE.hazard, kind: 7, glow: .35 }); }
  }

  // ---------- the hints ----------

  // Each sight underground says which stretch of the bore it replaces. A missing one leaves the bore closed.

  const gaps = [], live = [];
  for (const h of path.hints) {
    if (!depth(h.s)) continue;
    const a = { ...h, path, at, bore: BORE };
    let mod;
    try { mod = await import(`../under/${h.kind}.js`); } catch (e) { console.warn(`loop: no sight "${h.kind}" (${e.message})`); continue; }
    const before = new Set(group.children);
    try {
      const open = typeof mod.OPEN === 'function' ? mod.OPEN(a, at) : mod.OPEN, api = open && await mod.default(K, a);
      if (api) { live.push({ ...api, at: { x: h.x, z: h.z } }); const right = open.sides === 'left' ? -h.side : h.side, c = h.s + (open.mid ?? 0); gaps.push({ s0: wrap(c - open.len / 2), len: open.len, side: open.sides === 'both' ? 0 : right, lo: max(FOOT, asin(max(-1, open.lo / BORE))), hi: asin(min(1, open.hi / BORE)), sill: open.lo < WALK, guide: open.guide ?? h.kind !== 'harriman', walk: open.walk ?? h.kind === 'foundations' }); }
    } catch (e) { console.error(`loop: sight "${h.kind}"`, e); }
    for (const o of group.children) if (!before.has(o)) keep.add(o);
    await K.rest();
  }

  // The stretches of the bore between s and s + n that skip() does not take, as [start, length].

  function stretches(t, skip) {
    const cuts = gaps.filter(skip).map(o => [ahead(t.s0, o.s0), ahead(t.s0, o.s0) + o.len]).filter(([a]) => a < t.length).sort((a, b) => a[0] - b[0]), out = [];
    let k = 0;
    for (const [a, b] of cuts) { if (a > k) out.push([t.s0 + k, a - k]); k = max(k, b); }
    if (t.length > k) out.push([t.s0 + k, t.length - k]);
    return out;
  }
  const inGap = (s, f = () => true) => gaps.find(o => f(o) && ahead(o.s0, s) < o.len);

  // ---------- the bore ----------

  const wall = { pos: [], b: [], idx: [] }, hoops = { all: [], left: [], right: [] }, bigs = { all: [], left: [], right: [] };
  for (const t of spans) {
    for (const [s0, length] of stretches(t, o => !o.side)) {
      const sides = gaps.filter(o => o.side && ahead(s0, o.s0) < length), marks = new Set([0, length]);
      for (let k = 4; k < length - 1; k += 4) marks.add(k);
      for (const o of sides) { marks.add(ahead(s0, o.s0)); marks.add(min(length, ahead(s0, o.s0) + o.len)); }
      const ks = [...marks].sort((a, b) => a - b), turns = [...new Set([...Array.from({ length: 25 }, (_, i) => FOOT + (PI - 2 * FOOT) * i / 24), ...sides.flatMap(o => (o.side > 0 ? [o.lo, o.hi] : [PI - o.lo, PI - o.hi]))])].sort((a, b) => a - b);
      let base = -1;
      ks.forEach((k, i) => {
        const q = spot(s0 + k), start = wall.pos.length / 3;
        for (const a of turns) { const p = off(q, cos(a) * BORE, sin(a) * BORE); wall.pos.push(p.x, p.y, p.z); wall.b.push(wrap(q.s), a, q.r[0], q.r[1]); }
        if (base >= 0) for (let j = 0; j + 1 < turns.length; j++) {
          const mk = (ks[i - 1] + k) / 2, ma = (turns[j] + turns[j + 1]) / 2;
          if (sides.some(o => { const d = mk - ahead(s0, o.s0), a = o.side > 0 ? ma : PI - ma; return d > 0 && d < o.len && a > o.lo && a < o.hi; })) continue;
          const a = base + j, b = start + j; wall.idx.push(a, b, a + 1, a + 1, b, b + 1);
        }
        base = start;
      });
      await K.rest();

      // The crown light, two pipes with their brackets, and a cable tray.

      const qs = steps(s0, length, 6);
      sweep(D, qs, [[-.45, 6.3], [-.3, 5.95], [.3, 5.95], [.45, 6.3]], { color: LINE, glow: 1.7 });
      sweep(D, qs, [[-.75, 6.33], [-.55, 5.85], [-.45, 5.85], [-.45, 6.3]], { color: 0x4b5054, gloss: .5 });
      sweep(D, qs, [[.75, 6.33], [.55, 5.85], [.45, 5.85], [.45, 6.3]], { color: 0x4b5054, gloss: .5 });
    }
    const round_ = (u, h, r, n = 6) => Array.from({ length: n + 1 }, (_, i) => [u + cos(i / n * TAU) * r, h + sin(i / n * TAU) * r]);
    for (const [s0, length] of stretches(t, () => true)) {
      const qs = steps(s0, length, 6);
      sweep(D, qs, round_(-4.75, 3.7, .32), { color: 0x9c5a34, kind: 2, gloss: .5 });
      sweep(D, qs, round_(-5.25, 2.9, .2), { color: 0x7f8b92, gloss: .6 });
      sweep(D, qs, [[5.6, 2.6], [4.9, 2.5], [4.9, 2.8]], { color: 0x54585a, gloss: .4 });
      sweep(D, qs, round_(5.2, 2.72, .16, 4), { color: 0x23262a });
      await K.rest();
    }

    // Where the floor ends at an open bridge, a wall closes the space under it.

    for (const o of gaps.filter(o => !o.guide && ahead(t.s0, o.s0) < t.length)) for (const s of [o.s0, o.s0 + o.len]) {
      const n = 24, low = -PI - FOOT, sill = new THREE.Shape([...Array.from({ length: n + 1 }, (_, i) => { const a = low + (FOOT - low) * i / n; return new THREE.Vector2(cos(a) * BORE, sin(a) * BORE); }), new THREE.Vector2(EDGE, WALK), new THREE.Vector2(EDGE, RAIL), new THREE.Vector2(-EDGE, RAIL), new THREE.Vector2(-EDGE, WALK)]);
      D.add(new THREE.ExtrudeGeometry(sill, { depth: .5, bevelEnabled: false }).translate(0, 0, -.25).applyMatrix4(turned(spot(s))), { color: 0x4b5054, kind: 2, gloss: .3 });
      for (const f of [-1, 1]) for (const u of [-1, 1]) D.add(new THREE.BoxGeometry(BORE * cos(FOOT) - EDGE, .3, .04).translate(u * (EDGE + BORE * cos(FOOT)) / 2, WALK - .2, f * .27).applyMatrix4(turned(spot(s))), { color: HUE.hazard, kind: 7, glow: .35 });
      for (const f of [-1, 1]) D.add(new THREE.BoxGeometry(EDGE * 2, .08, .04).translate(0, RAIL - .1, f * .27).applyMatrix4(turned(spot(s))), { color: HUE.amber, glow: 1.5 });
    }

    // The walkways with their lit edges and a handrail, and the channel for the guideway.

    for (const [s0, length] of stretches(t, o => !o.side && !o.walk)) {
      const qs = steps(s0, length, 6);
      sweep(D, qs, [[-EDGE, WALK], [-EDGE, FLOOR + .3], [EDGE, FLOOR + .3], [EDGE, WALK]], { color: 0x4a4844, kind: 3, gloss: 0 });
      for (const s of [-1, 1]) {
        sweep(D, qs, [[s * EDGE, WALK], [s * 6.02, WALK]], { color: 0x8a857b, kind: 2, gloss: .2 });
        sweep(D, qs, [[s * EDGE, WALK + .02], [s * (EDGE + .28), WALK + .02]], { color: HUE.hazard, kind: 7, glow: .3 });
        sweep(D, qs, [[s * (EDGE - .02), WALK - .1], [s * (EDGE - .02), WALK - .25]], { color: HUE.amber, glow: 1.5 });
      }
      await K.rest();
    }
    for (const [s0, length] of stretches(t, o => !o.guide)) {
      const qs = steps(s0, length, 6);
      sweep(D, qs, beam, { color: 0x63686c, gloss: .4 });
      for (const [u, h] of strips) sweep(D, qs, [[u - .07, h], [u + .07, h]], { color: LINE, glow: u ? .7 : .35 });
      await K.rest();
    }

    // Hoops stand at even meters of the loop. Beside a window only the far half stays.

    for (let s = Math.ceil(t.s0 / 12) * 12; s < t.s0 + t.length; s += 12) {
      const o = inGap(s);
      if (o && !o.side || [t.a, t.b].some(p => apart(p.door, s) < 2)) continue;
      const m = round(wrap(s) / 12) % 6 ? hoops : bigs;
      m[o ? (o.side > 0 ? 'left' : 'right') : 'all'].push(turned(spot(s)));
    }
  }

  // One hoop from angle a to b: a steel rib with a strip of light on its inner face. A big one has a collar and lamps.

  const hoop = (a, b, big) => n => {
    const r = big ? .5 : .3, w = big ? 1.1 : .42, arc = (r0, r1, w, o) => { const s = new THREE.Shape(), m = 14, q = (i, r) => { const t = a + (b - a) * i / m; return [cos(t) * r, sin(t) * r]; }; for (let i = 0; i <= m; i++) s[i ? 'lineTo' : 'moveTo'](...q(i, r1)); for (let i = m; i >= 0; i--) s.lineTo(...q(i, r0)); n.add(new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }).translate(0, 0, -w / 2), o); };
    arc(BORE - r, BORE + .02, w, { color: big ? 0x7e8386 : 0x5a5f63, kind: 2, gloss: .5 });
    arc(BORE - r - .06, BORE - r + .02, w * .45, { color: LINE, glow: big ? 1.9 : 1.1 });
    if (big) for (const s of [-1, 1]) if (s > 0 ? a < .1 : b > PI - .1) n.box(s * 5.5, -.6, 0, .5, 1.5, .9, { color: 0xc33b2a, gloss: .4 }).box(s * 5.2, -.1, 0, .1, .5, .5, { color: HUE.white, glow: 2 });
  };
  const ribs = [];
  for (const [set, big] of [[hoops, false], [bigs, true]]) for (const [k, a, b] of [['all', FOOT, PI - FOOT], ['right', FOOT, PI / 2], ['left', PI / 2, PI - FOOT]]) {
    // In a hoop's own frame x points to the left of travel.
    const [lo, hi] = k === 'all' ? [a, b] : k === 'right' ? [PI / 2, PI - FOOT] : [FOOT, PI / 2];
    if (set[k].length) ribs.push(K.copies(hoop(lo, hi, big), set[k], { deep: true }));
  }

  for (const o of ribs) keep.add(o);

  // The rock: layers of gray dust, tan breccia and dark basalt that lie level while the bore cuts down through them,
  // drill grooves, and the light of the hoops, the crown strip and the car's own lamps.

  let rock = null;
  if (wall.idx.length) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(wall.pos, 3));
    g.setAttribute('aB', new THREE.Float32BufferAttribute(wall.b, 4));
    g.setIndex(wall.idx);
    rock = new THREE.Mesh(g, new THREE.ShaderMaterial({
      side: THREE.DoubleSide, uniforms: { uHead: { value: 0 } },
      vertexShader: 'attribute vec4 aB; varying vec4 vB; varying vec3 vP; void main() { vB = aB; vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
      fragmentShader: `
        varying vec4 vB; varying vec3 vP; uniform float uHead;
        float cell(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
${STRATA}
        void main() {
          float s = vB.x, a = vB.y, px = max(length(fwidth(vP)), 1e-3);

          // The layers of the old workings (under/sealed.js), level in the world, with stones and fine drill grooves.

          vec3 col = strata(s, vP.y, vec2(s, a * ${BORE.toFixed(1)}), px) * 1.1;
          float g = fract(s / .62 + a * .32), fade = 1. - smoothstep(.1, .5, px);
          col *= 1. - .4 * fade * smoothstep(.12, .0, min(g, 1. - g)) + .22 * fade * (g - .5);

          // Light: from the hoops, from the crown, and from the car.

          float d = abs(fract(s / 12. + .5) - .5) * 12., D = abs(fract(s / 72. + .5) - .5) * 72.;
          float hoop = exp(-d / 1.3) * .85 + .1, big = exp(-D / 4.) * 1.5, up = max(sin(a), 0.);
          vec3 light = vec3(.55, .8, 1.) * (hoop + big) + vec3(.6, .82, 1.) * (.05 + .6 * up * up * up) + vec3(1., .7, .42) * .55 * exp(-max(sin(a) + .36, 0.) * 5.);
          vec3 to = cameraPosition - vP; float far = length(to);
          light += vec3(1., .93, .8) * uHead * 1.5 * exp(-far / 26.) * smoothstep(3., 14., far);
          gl_FragColor = vec4(col * light * .5, 1.);
        }`,
    }));
    rock.name = 'bore';
    rock.userData.noShadow = true;
    rock.frustumCulled = false;
    group.add(rock);
    keep.add(rock);
  }

  // ---------- the trains ----------

  // Each has a set of cars above ground and one below, because the two take their light in different ways. Cars less than
  // CLOSE meters from the camera use the shapes of train.js, at most NEARS of them.

  const trains = Array.from({ length: n0 }, (_, k) => k), many = (fill, n, deep) => { const m = K.copies(fill, Array.from({ length: n }, () => zero), { moving: true, deep }); m.frustumCulled = false; keep.add(m); return m; };
  const sets = [false, true].map(deep => ({ car: many(tramCar, n0 * CARS, deep), nose: many(tramNose, n0, deep), tail: many(tramTail, n0, deep) }));
  const CLOSE = 150, NEARS = CARS * 2, fine = [false, true].map(deep => ({ car: many(carNear, NEARS, deep), nose: many(noseNear, NEARS, deep), tail: many(tailNear, NEARS, deep) }));
  { const c = new THREE.Color(0x8fe0ff); for (const { nose } of sets) trains.forEach(i => nose.setColorAt(i, c)); }
  const headOf = (k, t) => wrap(len - (t * SPEED + (k + .43) * gap));

  // How far a door is open for a car q meters before it, on its way there. A train is long, so its tail counts too.

  const parts = (q, long) => (q > 0 ? ease(sat((OPENS - q) / (OPENS / 2))) : 1 - ease(sat((-q - long - SHUTS[0]) / (SHUTS[1] - SHUTS[0]))));
  const signed = (a, b) => { const d = ahead(a, b); return d > len / 2 ? d - len : d; };

  // ---------- where the camera is ----------

  // A door that opens for a train shows the surface as far along the bore as a straight line reaches in it.

  for (const p of portals) {
    const a = path.sample(p.door), bow = k => { const b = path.sample(p.door + p.into * k), m = path.sample(p.door + p.into * k / 2); return hypot((a.x + b.x) / 2 - m.x, (a.y + b.y) / 2 - m.y, (a.z + b.z) / 2 - m.z); };
    for (p.sight = 100; p.sight < 1500 && bow(p.sight) < BORE * 2; p.sight += 20);
  }

  // The camera counts as in the tube within TIGHT meters of its center. Close to Harriman's open cutaway a visitor may fly
  // there too, so that stretch counts only for a camera that came along the bore.

  const TIGHT = 7.5, gapH = gaps.find(o => !o.guide), eye = { s: 0, d: 1e9, in: null };
  let was = false;
  function look(cam) {
    const c = cam.position, p = path.near(c.x, c.z);
    eye.s = p.s; eye.d = hypot(p.dist, p.y - c.y);
    eye.in = eye.d < TIGHT ? depth(p.s) : null;
    return eye;
  }
  function inside(cam) {
    const { in: d, s } = look(cam);
    const clear = p => { const q = p.into * signed(p.door, s); return q > (p.into > 0 ? 95 : OPENS + 12) && !(p.train > 0 && q < p.sight); };
    const open = K.cut?.a.w > 0 && gapH && ahead(gapH.s0, s) < gapH.len && !was;
    return was = !!d && !open && clear(d.t.a) && clear(d.t.b);
  }

  // The bore draws only for a camera inside, near a portal, or over a sight that is open to the sky.

  const near = (c, list, far) => c.y < far && list.some(q => hypot(q.x - c.x, q.z - c.z) < far);

  // The near trains draw at no size in the first frames, so the first real one finds its shapes on the GPU.

  const m = new M4(), shift = new M4();
  let warm = 3;
  return {
    path, lane: -LANE, inside, portals: portals.map(p => ({ s: wrap(p.s), hood: wrap(p.hood), door: wrap(p.door), sight: p.sight, into: p.into })),
    get riding() { return eye.d < TIGHT; },
    under(on) { for (const o of group.children) if (!keep.has(o)) o.visible = !on; },
    update(t, dt, cam) {
      const c = cam.position, { in: d, s, d: away } = look(cam), close = d || near(c, portals, 900) || K.cut?.a.w > 0 && near(c, live.map(l => l.at), 1200);
      if (rock) { rock.visible = D.group.visible = !!close; for (const o of ribs) o.visible = !!close; rock.material.uniforms.uHead.value = d ? 1 : 0; }

      for (const p of portals) {
        p.train = 0;
        for (const k of trains) p.train = max(p.train, parts(signed(p.door, headOf(k, t)), CARS * GAP));
        p.k = max(p.train, away < TIGHT ? parts(signed(s, p.door), 10) : 0);
        for (const { m, s } of p.leaves) { m.matrixAutoUpdate = false; m.matrix.copy(m.userData.home).multiply(shift.makeTranslation(s * p.k * 6.5, 0, 0)); m.matrixWorldNeedsUpdate = true; }
      }
      if (warm-- > 0) return;
      for (const F of fine) F.car.count = F.nose.count = F.tail.count = 0;
      for (const k of trains) {
        const head = headOf(k, t);
        for (let i = 0; i < CARS; i++) {
          const q = spot(head + i * GAP), deep = depth(q.s) ? 1 : 0;
          m.copy(turned(q, LANE, -.6, -1));
          const F = fine[deep], add = o => o.setMatrixAt(o.count++, m), by = F.car.count < NEARS && hypot(q.x - c.x, q.y - c.y, q.z - c.z) < CLOSE;
          if (by) { add(F.car); if (!i) add(F.nose); if (i === CARS - 1) add(F.tail); }
          sets.forEach((S, j) => { const o = j === deep && !by ? m : zero; S.car.setMatrixAt(k * CARS + i, o); if (!i) S.nose.setMatrixAt(k, o); if (i === CARS - 1) S.tail.setMatrixAt(k, o); });
        }
      }
      for (const S of [...sets, ...fine]) for (const o of [S.car, S.nose, S.tail]) o.instanceMatrix.needsUpdate = true;
      for (const h of live) h.update?.(t, dt, cam);
    },
  };
}
