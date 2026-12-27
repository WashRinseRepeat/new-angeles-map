// One stop of a tube-lev ride. Shapes, shops and layout INVENTED; the stop's name comes from plan.json.
//
// Above ground the tube opens into a glass vault that swells over two platforms, on splayed legs. A lift shaft on each
// side runs down to an entrance dome, and one shaft carries a mast in the ride's color. Underground the bore widens
// into a hall cut into the rock, with the same platforms under steel hoops.
//
// build(K, q) takes the track's frame at the stop: q = { name, x, y, z, dir, r, under, s, rideColor, glass }. glass is
// the loop's glass buffers, which take the station's panes. With q.path (the ride's path) the station follows the
// track's bend and slope, without it the station is straight. It returns { update(t, dt, cam), doors(side, k) }. doors
// opens the gates of one lane, side -1 left or 1 right of travel, k 0 to 1.
// The gates beside the camera open by themselves while its train stands still.
//
// interchange(K, { kind, stops }) builds the stops of several rides that share a name as one model (see there).
//
// Local axes as in stage() (under/service.js): x to the left of travel, y up from the tube's center, z ahead.

import * as THREE from 'three';
import { stage, person } from './under/service.js';
import { R as TUBE } from './land/city.js';

// LEN is the platforms' length. The station replaces the tube's glass, or the whole bore, over SPAN. OPEN says the same
// for the bore as a hint's OPEN does; the guideway goes on through. WIDE is the half width of ground a surface stop
// covers. GATES are the platform gates along z for a train that stands with its middle at the stop.

export const LEN = 70, SPAN = 78, WIDE = 34;
export const OPEN = { len: SPAN, sides: 'both', lo: -7, hi: 14, guide: true, walk: false };
export const GATES = [-18.8, -11.4, -2.8, 4.6, 13.2, 20.6];

const V = THREE.Vector3, { PI, abs, cos, sin, floor, max, min, hypot } = Math, TAU = PI * 2;
const END = SPAN / 2, EDGE = 3.5, FLOOR = -1.9, NEAR = 1000, INSIDE = 620;
const STEEL = 0x8a949a, DARK = 0x20252a, IVORY = 0xd8d2c4, WARM = 0xffd9a0, BRASS = 0xc89a4a, LEAF = 0x3f8a4a;
const COATS = [0x2e4a78, 0xa83a34, 0xd8a040, 0x4a7a5a, 0x8a5aa8, 0xc8c4bc, 0x30343c, 0xe07038, 0x2a8a92, 0xd06a90];

// Each platform's lift stands LIFT meters off the middle, behind the platform on the left and ahead on the right. The
// stop's outer sign and the tea bar take the other end.

const LIFT = 15, lz = s => -s * LIFT, SIGN = 10, BAR = 9.3;
const range = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);

// The surface vault's half width and crown height at z. It narrows to the tube at both ends.

const swell = z => max(0, 1 - (z / END) ** 2), wide = z => 6.6 + 6.6 * swell(z) ** .8, crown = z => 5.6 + 8.2 * swell(z);
// The tunnel hall: straight walls to SPRING, then the rock.

const HALL = 13.5, SPRING = 3.4, ROOF = 10.5;

// Where a sign goes in a hall that bends. The bend only shifts shapes sideways, so a wall along the track turns with it and
// a board across the track does not.

const sign = (R, x, y, z, yaw) => ({ at: R.on(x, y, z), yaw: yaw - abs(sin(yaw)) * Math.atan(R.on(0, 0, z + .5).x - R.on(0, 0, z - .5).x) });

// The floor of an island's footbridge, clear of the trains.

const BRIDGE = 4.2;

// A straight flight of stairs from a to b, w wide, with lit rails. People walk it up and down.

function flight(R, a, b, w, hue, people, K) {
  const { S } = R, n = Math.round((b.y - a.y) / .18), f = b.clone().sub(a).setY(0).normalize(), u = new V(f.z, 0, -f.x), at = (k, h, x) => a.clone().lerp(b, k).setY(a.y + (b.y - a.y) * h).addScaledVector(u, x), rows = [];
  for (let i = 0; i <= n; i++) { rows.push([-w / 2, w / 2].map(x => at(i / n, i / n, x))); if (i < n) rows.push([-w / 2, w / 2].map(x => at(i / n, (i + 1) / n, x))); }
  skin(S, rows, { color: 0xb4afa4, kind: 2 });
  for (const x of [-w / 2, w / 2]) {
    const up = (k, h) => at(k, k, x).add(new V(0, h, 0));
    S.beam(up(0, -.12), up(1, -.12), .12, .5, { color: DARK, gloss: .6 }).beam(up(0, 1), up(1, 1), .08, .08, { color: STEEL, gloss: 1 }).beam(up(0, .16), up(1, .16), .15, .06, { color: hue, glow: 1.4 });
    for (const k of range(0, 1, 5)) S.bar(up(k, 0), up(k, 1), .035, { color: STEEL, seg: 4 });
  }
  for (let i = 0; i < 2; i++) people.push([at(.04, .04, (i - .5) * w * .4).toArray(), at(.96, .96, (i - .5) * w * .4).toArray(), { speed: .5 + K.rnd() * .2, color: COATS[floor(K.rnd() * COATS.length)], d: [K.rnd(), K.rnd(), 0, 0] }]);
}

// A skin through rows of points.

function skin(S, rows, look) {
  const pos = [];
  for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i + 1 < rows[j].length; i++) {
    const a = rows[j][i], b = rows[j + 1][i], c = rows[j][i + 1], d = rows[j + 1][i + 1];
    for (const p of [a, b, c, c, b, d]) pos.push(p.x, p.y, p.z);
  }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return S.add(g, look);
}

// Adds a pane to the loop's glass, so all vaults and tubes draw as one mesh.

function pane(glass, G) {
  const base = glass.pos.length / 3;
  for (const k of ['pos', 'nor', 't', 'w']) for (const v of G[k]) glass[k].push(v);
  for (const i of G.idx) glass.idx.push(base + i);
}

export default function build(K, q) { return station(K, q); }

// What an interchange changes in a station, all optional. cap(z): the most height over the track for a roof under another
// deck. flat: a shallow hull or trough, over another roof. links: { s, z } where a corridor meets a platform's back wall.
// inner[s]: { half(z), first, meets(z), dy }, a side that is one half of an island. mid: z of the shared middle of the
// roof. bridge[s]: z of a footbridge's stairs. clear(p, foot): whether a leg may pass a point. name: the ride's name.
// others: the other rides, [{ name, hue }]. lean: fewer people and things. bare: no signs, mast or pad outside, the cores have
// them.

async function station(K, q, o = {}) {
  o = { cap: () => 99, links: [], inner: {}, mid: 0, bridge: {}, clear: () => true, others: [], ...o };
  const hue = new THREE.Color(q.rideColor ?? 0x9fdcff).getHex(), [dx, dy, dz] = q.dir;
  const path = q.path ?? { sample: s => ({ x: q.x + dx * (s - q.s), y: q.y + dy * (s - q.s), z: q.z + dz * (s - q.s), dir: q.dir }) };
  const R = stage(K, { ...q, path }, q.under ? {
    side: -1, amb: [[.1, .1, .115], [.06, .055, .055]], haze: [.014, .015, .02], thick: .005,
    lights: [
      { at: [0, 8, 0], c: [.8, .95, 1.2], r: 6, every: 13 }, { at: [7.6, 3, 0], c: [1.5, 1.05, .62], r: 3.2, every: 13 }, { at: [-7.6, 3, 0], c: [1.5, 1.05, .62], r: 3.2, every: 13 },
      { at: [12.6, -.6, 6.5], c: [1.2, .7, .35], r: 2.6, every: 13 }, { at: [-12.6, -.6, 6.5], c: [1.2, .7, .35], r: 2.6, every: 13 }, { at: [0, -4.4, 0], c: [.2, .5, .6], r: 2.2, every: 6 },
    ],
  } : {
    side: -1, amb: [[.26, .27, .3], [.17, .155, .14]], haze: [0, 0, 0], thick: .00001,
    lights: [{ at: [0, 9, 0], c: [1, 1, 1.1], r: 8, every: 13 }, { at: [7, 3.2, 0], c: [1.6, 1.15, .7], r: 3.6, every: 13 }, { at: [-7, 3.2, 0], c: [1.6, 1.15, .7], r: 3.6, every: 13 }],
  });

  // The hall and its people hang in a group of their own, so the loop's switch and this one do not fight.

  const holder = new THREE.Group();
  K.group.remove(R.group);
  holder.add(R.group);
  K.group.add(holder);

  const lifts = q.under ? await cavern(K, R, q, hue, o) : await surface(K, R, q, hue, holder, o);
  await K.rest();
  const gates = await furnish(K, R, q, hue, lifts, o);
  await R.done();

  // The camera's place in the station, and its speed along the track.

  const inv = R.group.matrix.clone().invert(), here = new V(), was = new V(1e9, 0, 0), k = { '-1': 0, 1: 0 }, held = { '-1': 0, 1: 0 }, reach = q.under ? 420 : INSIDE;
  return {
    holder,
    doors(side, open) { held[side] = open; },
    update(t, dt, cam) {
      const c = cam.position, d = hypot(c.x - q.x, c.y - q.y, c.z - q.z);
      R.group.visible = d < reach && (!q.under || K.cut?.a.w > 0 || c.y < K.at(c.x, c.z));
      if (lifts.detail) lifts.detail.visible = d < NEAR;
      if (!R.group.visible) { was.set(1e9, 0, 0); return; }
      here.copy(c).applyMatrix4(inv);
      const still = dt > 0 && abs(here.z - was.z) < .4 * dt && abs(here.x) < EDGE && abs(here.y) < 3 && abs(here.z) < END;
      was.copy(here);
      let moved = false;
      for (const s of [-1, 1]) {
        const want = max(held[s], still && here.x * -s > 0 ? 1 : 0), to = want > k[s] ? min(want, k[s] + dt / 1.1) : max(want, k[s] - dt / 1.1);
        if (to !== k[s]) { k[s] = to; moved = true; }
      }
      if (moved) gates(k);
    },
  };
}

// ---------- both kinds: platforms, gates, boards, seats and people ----------

async function furnish(K, R, q, hue, { side: breadth, tall }, o) {
  const { S } = R, { rnd } = K, p3 = (x, y, z) => new V(x, y, z), people = [], E = LEN / 2, zs = range(-E, E, 14);
  const pick = a => a[floor(rnd() * a.length)], linked = s => o.links.some(l => l.s === s);
  const free = (s, z) => (o.inner[s] || linked(s) || abs(z - lz(s)) > 4.6) && abs(z - s * BAR) > 4.6 && !o.links.some(l => l.s === s && abs(z - l.z) < 4.8) && !(o.bridge[s] && z * o.bridge[s] > 0 && abs(z) > 11 && abs(z) < 28);
  const someone = (x, y, z, ax, az, o = {}) => people.push([[x, y, z], [x + ax, y, z + az], { speed: 0, color: pick(COATS), d: [rnd(), rnd() ** 1.4, rnd() < .3 ? 1 : 0, 0], ...o }]);
  const plate = (s, a, b, y, look, from = -E, to = E) => skin(S, range(from, to, max(1, Math.round((to - from) / 5))).map(z => [p3(s * a(z), y, z), p3(s * b(z), y, z)]), look), is = v => () => v;

  // A low board across the platform with one ride's name in its color, on both faces.

  const board = (x, y, z, n, text, color) => {
    S.box(x, y, z, n, .4, .16, { color: 0x101a22, gloss: .9 }).box(x - n / 2 + .2, y + .08, z, .22, .24, .2, { color, glow: 1.6 });
    for (const f of [-1, 1]) S.letters(text, { ...sign(R, x + .18, y + .2, z + f * .11, f > 0 ? 0 : PI), size: min(.26, (n - .8) / (text.length * .72)), color, mode: 'lit', glow: 1.6 });
  };

  for (const s of [-1, 1]) {
    const side = z => breadth(s, z), narrow = o.inner[s] && side(0) < 9.4;

    // The floor with its lit edge, a hazard band and a line of the ride's color.

    plate(s, is(EDGE), side, FLOOR, { color: 0xb4afa4, kind: 12, gloss: 1.1 });
    skin(S, zs.map(z => [p3(s * EDGE, FLOOR, z), p3(s * EDGE, FLOOR - .5, z), p3(s * (EDGE + 1.1), FLOOR - 1, z)]), { color: 0x5a6064, kind: 2 });
    plate(s, is(EDGE + .02), is(EDGE + .16), FLOOR + .02, { color: 0xfff0d0, glow: 1.5 });
    plate(s, is(EDGE + .5), is(EDGE + .85), FLOOR + .02, { color: 0xf0b92a, kind: 7 });
    plate(s, is(EDGE + 1.05), is(EDGE + 1.17), FLOOR + .02, { color: hue, glow: .7 });
    S.box(s * (EDGE - .03), FLOOR - .28, 0, .05, .12, LEN, { color: hue, glow: 1.4 });

    // Glass rails along the edge between the gates. A lit header marks each gate.

    const gate = GATES.map(z => z * s).sort((a, b) => a - b), x = s * (EDGE + .3), cuts = [-E, ...gate.flatMap(z => [z - .95, z + .95]), E];
    for (let i = 0; i < cuts.length; i += 2) {
      const a = cuts[i], b = cuts[i + 1], n = max(1, Math.round((b - a) / 3));
      S.box(x, FLOOR + 1.16, (a + b) / 2, .09, .07, b - a, { color: STEEL, gloss: 1 }).box(x, FLOOR, (a + b) / 2, .1, .14, b - a, { color: DARK });
      for (const z of range(a, b, n)) S.box(x, FLOOR, z, .08, 1.2, .08, { color: STEEL, gloss: .9 });
      R.air([x, FLOOR + .65, (a + b) / 2], [0, 0, (b - a) / 2], [0, .5, 0], 0xb8e4f4, 2, .06);
    }
    gate.forEach((z, i) => {
      for (const d of [-1, 1]) S.box(x, FLOOR, z + d * 1.02, .16, 2.5, .14, { color: DARK, gloss: .8 }).box(x + s * .09, FLOOR + .3, z + d * 1.02, .03, 1.9, .05, { color: hue, glow: 1.3 });
      S.box(x, FLOOR + 2.5, z, .2, .28, 2.2, { color: DARK, gloss: .8 }).box(x + s * .11, FLOOR + 2.55, z + .5, .03, .16, .8, { color: 0x40ff90, glow: 1.7 });
      S.letters(`${s > 0 ? 'A' : 'B'}${i + 1}`, { ...sign(R, x + s * .13, FLOOR + 2.64, z - .5, -s * PI / 2), size: .18, color: 0xffffff, mode: 'lit', glow: 1.4 });
      plate(s, is(EDGE + 1.3), is(EDGE + 2.6), FLOOR + .015, { color: 0x6f8f94, kind: 12 }, z - .9, z + .9);
    });

    // Name boards behind the platform, turned to the trains, with the ride's color under the name.

    for (const z of [-27 * s, -2 * s, 23 * s]) {
      if (narrow || (o.lean && !free(s, z)) || (o.inner[s] && z * s < 0) || o.links.some(l => l.s === s && abs(z - l.z) < q.name.length * .21 + 3.4)) continue;
      const bx = s * (min(side(z), HALL) - 1.15), n = max(5.5, q.name.length * .42 + 1.4);
      S.box(bx, FLOOR + 2.25, z, .2, 1.05, n, { color: 0x101a22, gloss: .9 }).box(bx - s * .02, FLOOR + 2.2, z, .22, .1, n, { color: hue, glow: 1.7 });
      S.letters(q.name, { ...sign(R, bx - s * .13, FLOOR + 2.86, z, s * PI / 2), size: .5, color: 0xffffff, mode: 'lit', glow: 1.6 });
      for (const d of [-.36, .36]) S.box(bx, FLOOR, z + d * n, .12, 2.3, .12, { color: STEEL, gloss: .9 });
    }

    // Boards across the platform on hangers from the ribs, high enough to read from the cab over the gates.

    for (const z of [-16, 16]) {
      if (narrow || o.bridge[s] * z > 0) continue;
      const x0 = s * 7.1, y = FLOOR + 5.1;
      S.box(x0, y, z, 4.4, .8, .2, { color: 0x101a22, gloss: .9 }).box(x0, y - .08, z, 4.4, .07, .24, { color: hue, glow: 1.6 });
      for (const d of [-1.8, 1.8]) S.bar(p3(x0 + d, y + .8, z), p3(x0 + d, tall(x0 + d, z), z), .035, { color: STEEL, seg: 4 });
      for (const f of [-1, 1]) S.letters(q.name, { ...sign(R, x0, y + .4, z + f * .13, f > 0 ? 0 : PI), size: min(.5, 4 / (q.name.length * .72)), color: 0xffffff, mode: 'lit', glow: 1.5 });
      if (o.name) board(x0, y - .5, z, 4.4, o.name, hue);
    }

    // The name over the track at each end, on both faces, in view from the cab on a phone too.

    {
      const z = s * 30, n = min(7, q.name.length * .6 + 1.4), size = min(.7, (n - .8) / (q.name.length * .72)), y = min(q.under ? 5.7 : 6.2, tall(0, z, true) - size - .7);
      S.box(0, y, z, n, size + .5, .2, { color: 0x101a22, gloss: .9 }).box(0, y - .1, z, n, .09, .24, { color: hue, glow: 1.6 });
      for (const d of [-.4, .4]) S.bar(p3(d * n, y + size + .5, z), p3(d * n, tall(d * n, z), z), .035, { color: STEEL, seg: 4 });
      for (const f of [-1, 1]) S.letters(q.name, { ...sign(R, 0, y + size / 2 + .25, z + f * .13, f > 0 ? 0 : PI), size, color: 0xffffff, mode: 'lit', glow: 1.5 });
    }

    // Seats, planters, screens and lamps, clear of the lift at the middle.

    for (let z = -31; z <= 31; z += 6.2) {
      const w = min(side(z), HALL), back = s * (w - 1.5), kind = Math.round((z + 31) / 6.2) % 5;
      if (!free(s, z)) continue;
      if (w < EDGE + 4.6) { if (w >= EDGE + 3 && !o.inner[s]) S.drum(s * (w - .8), FLOOR, z, .4, .5, .8, { seg: 8, color: IVORY }).add(new THREE.IcosahedronGeometry(.75, 1), { color: LEAF, glow: .2, kind: 4, at: [s * (w - .8), FLOOR + 1.35, z] }); continue; }
      if (kind === 0 || kind === 3) {
        S.box(back, FLOOR + .4, z, .75, .1, 3.4, { color: 0x9a5a34, gloss: .8 }).box(back + s * .4, FLOOR + .62, z, .09, .5, 3.4, { color: 0x9a5a34, gloss: .8 }).box(back, FLOOR + .3, z, .5, .05, 3.2, { color: WARM, glow: 1 });
        for (const d of [-1.3, 1.3]) S.box(back, FLOOR, z + d, .5, .4, .1, { color: DARK });
        for (const d of [-1, 0, 1]) if (rnd() < (o.lean ? .25 : .62)) someone(back, FLOOR, z + d, -s * .05, 0, { d: [rnd(), rnd(), 0, 2] });
      } else if (kind === 1) {
        S.box(back, FLOOR, z, 1.2, .7, 3, { color: IVORY, kind: 2, gloss: .4 }).box(back, FLOOR + .68, z, 1, .06, 2.8, { color: 0x3a2a20 });
        for (const d of [-.9, .1, 1]) { const h = 1.5 + rnd() * 1.3; S.drum(back, FLOOR + .7, z + d, .05, .03, h, { seg: 5, color: 0x6a4a34 }).add(new THREE.IcosahedronGeometry(.5 + rnd() * .3, 1).scale(1, .7, 1), { color: LEAF, glow: .22, kind: 4, at: [back, FLOOR + .8 + h, z + d] }); }
      } else if (kind === 2) {
        const c = pick([0xff5ac8, 0x50e0ff, 0xffa030, 0x9aff6a]);
        S.box(back, FLOOR, z, .35, 2.7, 2.2, { color: DARK, gloss: .9 }).box(back - s * .19, FLOOR + .5, z, .04, 1.9, 1.9, { color: c, glow: .9, kind: 9, gloss: rnd() }).box(back, FLOOR + 2.7, z, .42, .08, 2.3, { color: c, glow: 1.5 });
        someone(back - s * 1.5, FLOOR, z + .3, s * .05, 0);
      } else {
        const c = pick([0xa83a4a, 0x2a6a8a, 0xd8a030]);
        for (const d of [-.7, .7]) S.box(back, FLOOR, z + d, 1, 2.1, 1.25, { color: c, kind: 2, gloss: .8 }).box(back - s * .52, FLOOR + .85, z + d, .04, 1, .95, { color: WARM, glow: .8, kind: 9, gloss: rnd() });
      }
    }
    for (let z = -32.5; z <= 32.5; z += 13) {
      if (narrow || (o.lean && !free(s, z))) continue;
      const lx = s * min(7.3, side(z) - 1.4);
      S.drum(lx, FLOOR, z, .16, .1, .5, { seg: 8, color: DARK, gloss: .8 }).drum(lx, FLOOR + .5, z, .06, .05, 3.6, { seg: 6, color: STEEL, gloss: .9 }).add(new THREE.SphereGeometry(.34, 12, 8), { color: 0xffe2b4, glow: 2.1, at: [lx, FLOOR + 4.35, z] });
      R.air([lx, FLOOR + 4.35, z], [0, 0, 1.6], [0, 1.6, 0], WARM, 3, .3);
    }

    // A tea bar on each platform, with its cook and guests.

    if (!narrow && (!o.lean || s > 0) && !o.links.some(l => l.s === s && abs(l.z - s * BAR) < 5)) {
      const z = s * BAR, back = s * (min(side(z), HALL) - 1.9), front = back - s * 1.2;
      S.box(back + s * .5, FLOOR, z, 1.7, 2.9, 4.6, { color: 0x5a2a20, kind: 2 }).box(front, FLOOR, z, .12, 1.05, 4.4, { color: 0xc8502a, kind: 12, gloss: 1 }).box(front - s * .12, FLOOR + 1.05, z, .7, .08, 4.7, { color: 0xb87a44, gloss: .8 });
      S.box(front - s * .1, FLOOR + 2.75, z, 1.7, .12, 5, { color: 0xb0382a, gloss: .3 }).box(front - s * .95, FLOOR + 2.62, z, .06, .14, 5, { color: WARM, glow: 1.7 }).box(back - s * .4, FLOOR + 1.35, z, .06, 1.1, 3.8, { color: WARM, glow: .9, kind: 9, gloss: rnd() });
      S.letters(s > 0 ? 'Tea 茶' : 'Noodles', { ...sign(R, front - s * .98, FLOOR + 3.12, z, s * PI / 2), size: .42, color: 0xff9a4a, mode: 'lit', glow: 1.9 });
      for (const d of [-1.5, -.5, .5, 1.5]) { S.drum(front - s * .85, FLOOR, z + d, .05, .05, .62, { seg: 5, color: STEEL }).drum(front - s * .85, FLOOR + .6, z + d, .21, .21, .07, { seg: 9, color: 0xd84a2a }); if (rnd() < .6) someone(front - s * .85, FLOOR + .22, z + d, s * .05, 0, { d: [rnd(), rnd(), 0, 2] }); }
      someone(back - s * .75, FLOOR, z + .8, -s * .05, 0, { color: 0xf0f0ea, d: [.2, .4, 1, 0] });
    }

    // Passengers: some wait at the gates, some walk, some talk in pairs.

    for (const z of gate) for (let i = o.lean ? floor(rnd() * (o.bare ? 1.7 : 2.9)) - 1 : floor(rnd() * 3); i >= 0; i--) someone(s * min(EDGE + 1.5 + rnd() * .9, side(z) - .4), FLOOR, z + (rnd() - .5) * 2.4, -s * .05, (rnd() - .5) * .03);
    if (o.inner[s]?.first) island(s, o.inner[s], side);
    if (narrow) continue;
    if (o.bridge[s] && !o.inner[s]) flight(R, p3(s * 7.3, FLOOR, o.bridge[s] - Math.sign(o.bridge[s]) * 11.4), p3(s * 7.3, BRIDGE, o.bridge[s] - Math.sign(o.bridge[s]) * 1.2), 1.8, hue, people, K);
    for (let i = 0; i < (o.lean ? 2 : 5); i++) { const z = -24 + rnd() * 30, L = 10 + rnd() * 12; someone(s * (6 + rnd() * .5), FLOOR, z, 0, L, { speed: .9 + rnd() * .6, d: [rnd(), rnd(), 0, 0] }); }
    for (const z of o.lean ? [-17 * s] : [-17, 16.5]) { someone(s * 7.6, FLOOR, z, .05, .02); someone(s * 7.6 + .9, FLOOR, z + .3, -.05, -.02); }
  }

  // The middle of an island, built once for both rides: columns that branch under the roof, boards that name each ride,
  // plants, the bridge's stairs, and people who change trains.

  function island(s, { half, others }, side) {
    const m = z => p3(s * half(z), FLOOR, z), wide = 2 * (half(0) - EDGE), bz = o.bridge[s] ?? 99, steps = wide > 4.4 && abs(bz) < 99, sg = Math.sign(bz);
    if (wide < 2.4) return;
    for (const z of [-30, -10, 10, 30]) {
      if (o.inner[s].dy || (steps && z * sg > 11 && z * sg < 28)) continue;
      const p = m(z), h = tall(p.x, z, true) - FLOOR, k = min(3, half(z) * .4);
      S.drum(p.x, FLOOR, z, .5, .3, .5, { seg: 10, color: DARK, gloss: .8 }).drum(p.x, FLOOR + .5, z, .28, .22, h - 3, { seg: 10, color: IVORY, gloss: .6 }).drum(p.x, FLOOR + 2.4, z, .33, .33, .12, { seg: 10, color: hue, glow: 1.6 }).drum(p.x, FLOOR + 2.6, z, .33, .33, .12, { seg: 10, color: others[0].hue, glow: 1.6 });
      for (const [x, d] of [[-k, -2.4], [k, -2.4], [-k, 2.4], [k, 2.4]]) S.bar(p3(p.x, FLOOR + h - 2.6, z), p3(p.x + x, FLOOR + h - .05, z + d), .1, { color: IVORY, seg: 5 });
    }
    for (const z of [-20, 0, 20]) {
      if (steps && z * sg > 11) continue;
      const { x } = m(z), n = min(max(4.2, q.name.length * .34 + 1), wide + 1.4), all = [[o.name, hue], ...others.map(b => [b.name, b.hue])].filter(([t]) => t), h = .85 + all.length * .42;
      S.box(x, FLOOR + 4.9 - h, z, n, h, .18, { color: 0x101a22, gloss: .9 });
      for (const d of [-.4, .4]) S.bar(p3(x + d * n, FLOOR + 4.9, z), p3(x + d * n, tall(x, z, true), z), .035, { color: STEEL, seg: 4 });
      for (const f of [-1, 1]) {
        const put = (text, y, size, color) => S.letters(text, { ...sign(R, x, FLOOR + y, z + f * .13, f > 0 ? 0 : PI), size, color, mode: 'lit', glow: 1.6 });
        put(q.name, 4.45, min(.44, (n - .8) / (q.name.length * .76)), 0xffffff);
        all.forEach(([t, c], i) => { put(t, 3.86 - i * .42, .25, c); });
      }
    }
    for (const z of [-34, -25, -15, -5, 5, 15, 25, 34]) {
      const x = m(z).x - (o.inner[s].dy ? s * .9 : 0);
      if (wide < 3.6 || (steps && z * sg > 11 && z * sg < 28)) continue;
      S.box(x, FLOOR, z, 1.1, .6, 3, { color: IVORY, kind: 2, gloss: .4 }).box(x, FLOOR + .5, z, 1.5, .1, 3.3, { color: 0x9a5a34, gloss: .8 }).box(x, FLOOR + .06, z, 1.2, .06, 3.1, { color: WARM, glow: 1.2 });

      // The planters beside a rider who changes trains hold low shrubs, so the train coming in stays in view.

      for (const d of [-.8, .7]) { const g = abs(z) === 5 ? .2 + rnd() * .2 : 1.2 + rnd(); S.drum(x, FLOOR + .6, z + d, .05, .03, g, { seg: 5, color: 0x6a4a34 }).add(new THREE.IcosahedronGeometry(.55 + rnd() * .2, 1).scale(.9, .7, 1), { color: LEAF, glow: .22, kind: 4, at: [x, FLOOR + .6 + g, z + d] }); }
    }
    for (const z of [-22, -7, 7, 22]) { const { x } = m(z), z1 = steps && z === 22 * sg ? 9 * sg : z; S.drum(x, FLOOR, z1, .06, .05, 3.9, { seg: 6, color: STEEL, gloss: .9 }).add(new THREE.SphereGeometry(.3, 12, 8), { color: 0xffe2b4, glow: 2.1, at: [x, FLOOR + 4, z1] }); }
    if (steps) flight(R, m(bz - sg * 11.4), m(bz - sg * 1.2).setY(BRIDGE), 1.6, hue, people, K);
    if (wide > 3.6 && !o.inner[s].dy) for (const z of [-12, -2, 9, 1]) people.push([[s * (EDGE + .8), FLOOR, z], [s * (2 * half(z) - EDGE - .8), FLOOR + (o.inner[s].dy ?? 0), z + 1], { speed: .8 + rnd() * .5, color: pick(COATS), d: [rnd(), rnd(), 0, 0] }]);

    // A wall between floors at two heights, with a rail on it and a short stair on the lower side.

    const { dy } = o.inner[s];
    if (dy) {
      const hi = FLOOR + max(0, dy), lo = FLOOR + min(0, dy), n = abs(dy) * 1.8, x = z => s * (half(z) - Math.sign(dy) * .85);
      if (wide > 3.4) { flight(R, p3(x(-3), lo, -3), p3(x(-3 + n), hi, -3 + n), 1.3, hue, people, K); S.box(x(-2.2 + n), hi - .2, -2.2 + n, 1.7, .2, 1.6, { color: 0xb4afa4, kind: 2 }); }
      for (let j = 0; j < 26; j++) if (abs((zs[j] + zs[j + 1]) / 2 - n + 2.2) > 1.9) S.beam(p3(s * half(zs[j]), hi + 1, zs[j]), p3(s * half(zs[j + 1]), hi + 1, zs[j + 1]), .06, .06, { color: STEEL, gloss: 1 }).bar(p3(s * half(zs[j]), hi, zs[j]), p3(s * half(zs[j]), hi + 1, zs[j]), .035, { color: STEEL, seg: 4 });
    }
    if (dy) skin(S, zs.map(z => [FLOOR, FLOOR + dy].map(y => p3(s * half(z), y, z))), { color: 0x5a6064, kind: 2 });
  }

  await K.rest();
  if (people.length) await R.movers(person, people);

  // Gate leaves: two to a gate, each slides into the rail beside it.

  const list = [], leaves = [];
  for (const s of [-1, 1]) for (const g of GATES) for (const d of [-1, 1]) { const z = g * s + d * .46, p = [s * (EDGE + .3), FLOOR, z]; list.push([p, p, { mode: 2, phase: 0, d: [0, 0, 1, 0] }]); leaves.push({ s, d, z }); }
  const m = await R.movers(n => { for (const y of [.14, 1.08]) n.box(0, y, 0, .07, .08, .9, { color: STEEL, gloss: .9 }); for (const z of [-.42, .42]) n.box(0, .1, z, .07, 1.05, .07, { color: STEEL, gloss: .9 }); n.box(0, .45, 0, .05, .3, .78, { color: hue, glow: .5 }); }, list);
  const iA = m.geometry.attributes.iA;

  // k holds how far the gates right (1) and left (-1) of travel stand open. x runs to the left, so the sides swap.

  return k => { leaves.forEach(({ s, d, z }, i) => iA.setZ(i, z + d * .9 * k[-s])); iA.needsUpdate = true; };
}

// ---------- above ground ----------

async function surface(K, R, q, hue, holder, o) {
  const top = z => min(crown(z - o.mid), max(5, o.cap(z))), edge = (s, z) => o.inner[s]?.half(z) ?? wide(z), open = s => !o.inner[s];
  const vault = (z, a) => {
    const s = a < PI / 2 ? 1 : -1, k = abs(cos(a));
    if (open(s) || k < 1e-6) return [cos(a) * wide(z), FLOOR + sin(a) ** .85 * (top(z) - FLOOR)];
    const m = edge(s, z), t = 1 - abs(PI / 2 - a) / (PI / 2), u = 1 - t;
    return [s * m * u, top(z) + min(3, m * .2) * u * u * (3 - 2 * u) * swell(z - o.mid)];
  };
  const { HUE } = K, w3 = (x, y, z) => R.on(x, y, z).applyMatrix4(R.group.matrix), detail = new THREE.Group(), D = [];
  const detailed = fill => { const m = K.part(fill); K.group.remove(m); detail.add(m); };
  holder.add(detail);

  // The glass: the vault, and the two lift shafts. aT and aW drive the tube's rings of light (tubeGlass).

  const G = { pos: [], nor: [], t: [], w: [], idx: [] };
  const sheet = (rows, t) => rows.forEach((row, j) => {
    const at = G.pos.length / 3;
    row.forEach((p, i) => { const a = row[max(0, i - 1)], b = row[min(row.length - 1, i + 1)], c = rows[max(0, j - 1)][i], e = rows[min(rows.length - 1, j + 1)][i], n = b.clone().sub(a).cross(e.clone().sub(c)).normalize(); G.pos.push(p.x, p.y, p.z); G.nor.push(n.x, n.y, n.z); G.t.push(...t(j, i)); G.w.push(1e6, 1e6); });
    if (j) for (let i = 0; i + 1 < row.length; i++) { const a = at - row.length + i, b = at + i; G.idx.push(a, b, a + 1, a + 1, b, b + 1); }
  });
  const zs = range(-END, END, 26), N = 16, arc = (z, n = N, d = 0) => range(0, PI, n).map(a => { const [x, y] = vault(z, a); return w3(x * (1 + d / 12), y + d * sin(a), z); });
  sheet(zs.map(z => arc(z)), (j, i) => [zs[j] + 6, i / N * .5, 1]);

  // The hull under the platforms, with a line of the ride's color and a line of white light.

  const deep = o.flat ? -4.5 : -5.3, belly = o.flat ? -3.9 : -4.2, hull = [[1, FLOOR], [1.03, FLOOR - .25], [1.03, FLOOR - 1.1], [.82, belly], [.42, deep]];
  for (const s of [-1, 1]) {
    if (!open(s)) { skin(K, zs.map(z => [[edge(s, z), belly], [wide(z) * .42, deep]].map(([x, y]) => w3(s * x, y, z))), { color: HUE.crete, kind: 4, gloss: .2 }); continue; }
    skin(K, zs.map(z => hull.map(([k, y]) => w3(s * wide(z) * k, y, z))), { color: HUE.crete, kind: 4, gloss: .2 });
    skin(K, zs.map(z => [FLOOR - .42, FLOOR - .78].map(y => w3(s * (wide(z) * 1.03 + .05), y, z))), { color: hue, glow: 1.3 });
    skin(K, zs.map(z => [[.8, belly - .04], [.74, belly - (o.flat ? .16 : .22)]].map(([k, y]) => w3(s * wide(z) * k, y, z))), { color: HUE.amber, glow: 1.3 });
  }
  skin(K, zs.map(z => [-1, 1].map(s => w3(s * wide(z) * .42, deep, z))), { color: 0x8d8f8e, kind: 2 });

  // Ribs every 6 m, a spine and two purlins.

  const rib = (S, z, r, look, d = 0, n = 12) => { const p = arc(z, n, d); for (let i = 0; i < n; i++) S.beam(p[i], p[i + 1], r, r * 1.3, look); };
  for (let z = -36; z <= 36; z += 6) rib(K, z, z % 12 ? .3 : .5, { color: HUE.rib, gloss: .5 }, .12, 10);
  for (const [a, r, look] of [[PI / 2, .34, { color: hue, glow: 1.4, px: 1.2, sr: .34 }], [PI * .3, .14, { color: HUE.rib, gloss: .5 }], [PI * .7, .14, { color: HUE.rib, gloss: .5 }]])
    for (let j = 0; j + 1 < zs.length; j++) { const p = [zs[j], zs[j + 1]].map(z => { const [x, y] = vault(z, a); return w3(x, y + .3, z); }); K.bar(p[0], p[1], r, { seg: 5, ...look }); }

  // Glass down the middle of an island where the other ride's half does not stand beside it.

  for (const s of [-1, 1]) if (!open(s)) for (let j = 0; j < 26; j++) {
    const z = [zs[j], zs[j + 1]];
    if (z.every(o.inner[s].meets)) continue;
    sheet(z.map(z => [FLOOR, vault(z, s > 0 ? 0 : PI)[1]].map(y => w3(s * edge(s, z), y, z))), (j, i) => [j * 3, i, 1]);
    K.beam(w3(s * edge(s, z[0]), FLOOR, z[0]), w3(s * edge(s, z[0]), vault(z[0], s > 0 ? 0 : PI)[1], z[0]), .2, .2, { color: HUE.rib, gloss: .5 });
  }

  // Bulkheads at both ends, round the tube's mouth.

  for (const e of [-1, 1]) {
  const foot = s => (open(s) ? hull.slice(2).map(([k, y]) => [s * wide(END) * k, y]) : [[s * max(edge(s, e * END), TUBE + .4), belly], [s * wide(END) * .42, deep]]);
  const plate = new THREE.Shape([...range(0, PI, 18).map(a => { const [x, y] = vault(e * END, a); return [x, o.lean && abs(x) < TUBE + 1 ? max(y, TUBE + .5) : y]; }), ...foot(-1), ...foot(1).reverse()].map(p => new THREE.Vector2(...p)));
  plate.holes.push(new THREE.Path().absarc(0, 0, TUBE - .05, 0, TAU, true));
    const put = (g, look) => { const o = R.on(0, 0, e * END); K.add(g.translate(o.x, o.y, o.z).applyMatrix4(R.group.matrix), look); };
    put(new THREE.ExtrudeGeometry(plate, { depth: .9, bevelEnabled: false, curveSegments: 24 }).translate(0, 0, -.45), { color: HUE.crete, kind: 4, gloss: .2 });
    put(new THREE.TorusGeometry(TUBE + .32, .3, 6, 32).translate(0, 0, e * .5), { color: hue, glow: 1.9 });
    put(new THREE.TorusGeometry(TUBE + .12, .3, 6, 32).translate(0, 0, -e * .5), { color: 0x8d8f8e, gloss: .6 });
  }

  // Splayed legs where the ground is far enough below, with a brace and a foot.

  const low = (x, z) => { const p = w3(x, 0, z); return K.at(p.x, p.z) - p.y; };
  for (const z of [-24, 0, 24]) {
    const drop = deep + .1 - low(0, z);
    if (drop < 1.5) continue;
    const foot = min(12, 3.4 + drop * .32), feet = [];
    for (const s of [-1, 1]) {
      const reach = [foot, foot + 4, foot + 8, foot + 13, 4].map(x => (open(s) ? x : min(x, max(4, edge(s, z) - 2)))).find(x => range(0, 1, 12).every(t => o.clear(w3(s * (4 + (x - 4) * t), deep + .4 + (low(s * x, z) - deep) * t, z), t === 1)));
      if (!reach) continue;
      feet.push(s);
      const a = w3(s * 4, deep + .4, z), x = s * reach, b = w3(x, low(x, z) - .6, z), f = b.clone();
      K.beam(a, b, 1.3, 1.9, { color: 0xb4aea2, kind: 4 }).box(f.x, K.at(f.x, f.z) - .5, f.z, 3.6, 1.3, 3.6, { color: 0x77736b, kind: 4, yaw: -Math.atan2(q.dir[0], q.dir[2]) });
    }
    if (drop > 5 && feet.length === 2 && !o.flat) { const t = .55, x = 4 + (foot - 4) * t, y = -4.9 + (low(0, z) + 4.9) * t; K.beam(w3(-x, y, z), w3(x, y, z), .8, 1, { color: 0x8d8f8e, kind: 2 }); }
    const p = w3(0, 0, z); K.pool(p.x, p.z, 38, .22, [.75, .85, 1]);
  }
  await K.rest();

  // A lift shaft on each side: glass from the entrance dome up past the platform, with a covered link into the vault.

  const X = 17.2, r = 2.2, TOP = 5.2, lifts = [];
  for (const s of [-1, 1]) {
    if (!open(s) || o.links.some(l => l.s === s)) continue;
    const Z = lz(s), wz = wide(Z), g = low(s * X, Z), c = (y, x = s * X, z = 0) => w3(x, y, Z + z), n = max(2, Math.round((TOP - g) / 4)), ring = (y, k = r) => Array.from({ length: 17 }, (_, i) => c(y, s * X + cos(i / 16 * TAU) * k, sin(i / 16 * TAU) * k));
    sheet(range(g + 1, TOP, n).map(y => ring(y)), (j, i) => [j * 6, i / 16, 1]);
    for (let i = 0; i < 4; i++) { const a = PI / 4 + i * PI / 2, u = [s * X + cos(a) * r, sin(a) * r]; K.bar(c(g, u[0], u[1]), c(TOP, u[0], u[1]), .16, { color: HUE.rib, gloss: .5, seg: 5 }); }
    K.bar(c(g + 1, s * (X + r), 0), c(TOP, s * (X + r), 0), .12, { color: hue, glow: 1.8, seg: 4, px: 1 });
    K.bar(c(TOP), c(TOP + .5), r + .5, { color: HUE.crete, kind: 4, seg: 16, open: false }).bar(c(TOP + .5), c(TOP + 1.7), r + .1, { r1: .6, color: HUE.crete, kind: 4, seg: 16, open: false }).bar(c(TOP + .14), c(TOP + .36), r + .58, { color: hue, glow: 2, seg: 16 });

    // The link: a short white corridor with a lit frame at the vault.

    const l0 = s * (wz - .6), l1 = s * (X - r + .3);
    skin(K, [l0, l1].map(x => [[-1.7, FLOOR - .1], [-1.7, 1], [-1, 1.7], [1, 1.7], [1.7, 1], [1.7, FLOOR - .1], [-1.7, FLOOR - .1]].map(([z, y]) => c(y, x, z))), { color: HUE.crete, kind: 4 });
    for (const z of [-1.76, 1.76]) K.beam(c(.1, l0, z), c(.1, l1, z), .06, .5, { color: WARM, glow: 1.3 });

    // The entrance dome with its airlock, and lamps along the way to the pad.

    const e = c(0), out = c(0, s * (X + 8), 0), way = K.face(out.x - e.x, out.z - e.z);
    if (g < -8) K.dome(e.x, e.z, 6.6, { type: 'geo', h: .5, collar: 2.4, color: HUE.crete, ring: true, ringColor: hue, seg: 20 });
    const door = c(0, s * (X + (g < -8 ? 6.9 : 2.6)), 0);
    K.lock(door.x, door.z, way, { s: .62 });
    K.pool(e.x, e.z, 34, .36, [1, .78, .5]);
    const mark = c(0, s * (X + 15), 0);
    K.pool(mark.x, mark.z, 20, .22, [1, .78, .5]);
    lifts.push([s * X, g, s, Z]);
    await K.rest();
  }

  // The mast on the left shaft: rings of the ride's color that grow smaller toward the ruby light.

  const S0 = open(1) ? 1 : -1;
  if (lifts.some(l => l[2] === S0) && !o.bare) {
    const c = y => w3(S0 * X, y, lz(S0)), H = 31;
    K.bar(c(TOP + 1.2), c(H), .55, { r1: .12, color: HUE.rib, gloss: .5, seg: 8, px: 1 });
    for (let i = 0; i < 5; i++) { const y = 11 + i * 3.7, R0 = 2.5 - i * .42, p = c(y); K.add(new THREE.TorusGeometry(R0, .17, 5, 24).rotateX(PI / 2), { color: hue, glow: 1.6, at: p }); for (const a of [0, PI / 2]) K.bar(p.clone().add(new V(cos(a) * R0, 0, sin(a) * R0)), p.clone().add(new V(-cos(a) * R0, 0, -sin(a) * R0)), .06, { color: HUE.rib, seg: 4 }); }
    K.beacon(c(H + .4), HUE.ruby, { size: 1.4, mode: 'pulse', rate: .4 });
  }

  // The stop's name along both flanks of the hull, over the ride's color.

  const size = min(2.1, 22 / (q.name.length * .74));
  for (const s of [-1, 1]) {
    if (!open(s) || o.bare) continue;
    const p = w3(s * 13.8, -2.7, s * SIGN), a = w3(s * 14.8, -2.7, s * SIGN), yaw = K.face(a.x - p.x, a.z - p.z), out = p.clone().lerp(a, .2), n = q.name.length * size * .74 + 3;
    p.y -= size / 2 + .55;
    D.push([s, n, p, yaw]);
    K.box(...p, n, size + 1.1, .3, { color: 0x101a22, gloss: .6, yaw });
    K.letters(q.name, { at: out.clone().setY(p.y + size / 2 + .55), yaw, size, color: 0xffffff, mode: 'lit', glow: 1.9 });
    if (o.name) [{ name: o.name, hue }, ...o.others].forEach((e, i) => { const y = p.y - 1.1 - i * 1.3; K.box(p.x, y - .6, p.z, 12, 1.2, .24, { color: 0x101a22, gloss: .6, yaw }).letters(e.name, { at: out.clone().setY(y), yaw, size: min(.85, 11 / (e.name.length * .74)), color: e.hue, mode: 'lit', glow: 1.6 }); });
  }

  // The pad beside the left dome, with a parked rover.

  const pad = w3(X + 6, 0, 8), py = (o.bare || !open(1)) ? null : K.pad(pad.x, pad.z, 8.5, { mark: 'cross', light: 'emerald', n: 10, h: 1 }) ?? K.at(pad.x, pad.z) + 1;
  detailed(S => {
    for (let z = -36; z <= 36; z += 6) rib(S, z, .12, { color: z % 12 ? WARM : hue, glow: .9 }, -.22);
for (const [s, n, p, yaw] of D) { for (const y of [-.12, size + 1.1]) S.box(p.x, p.y + y, p.z, n, .12, .4, { color: hue, glow: 1.3, yaw }); for (const z of [-n * .32, n * .32]) S.beam(w3(s * 10.5, -2.7, s * SIGN + z), w3(s * 13.8, -2.7, s * SIGN + z), .3, .5, { color: 0x5a6064 }); }

    // Hull frames, pipes and handrails along the walkway for repair crews.

    for (const s of [-1, 1]) {
      if (!open(s)) continue;
      for (let z = -33; z <= 33; z += 6) { const h = hull.slice(1).map(([k, y]) => w3(s * (wide(z) * k + .12), y - .05, z)); for (let i = 0; i + 1 < h.length; i++) S.beam(h[i], h[i + 1], .4, .3, { color: 0xb4aea2, kind: 4 }); }
      if (!o.flat) for (const [k, y, t, c] of [[.66, -4.9, .2, 0x9c5a34], [.58, -5.1, .14, 0x7f8b92]]) for (let j = 1; j + 2 < zs.length; j++) S.bar(w3(s * wide(zs[j]) * k, y, zs[j]), w3(s * wide(zs[j + 1]) * k, y, zs[j + 1]), t, { color: c, gloss: .5, seg: 6 });

      // Guide lamps from the airlock outward.

      if (lifts.some(l => l[2] === s)) for (let i = 0; i < 5; i++) for (const z of [-2.4, 2.4]) { const p = w3(s * (X + 9.5 + i * 2.4), 0, lz(s) + z), y = K.at(p.x, p.z); S.box(p.x, y - .2, p.z, .22, 1, .22, { color: 0x3c4043 }).box(p.x, y + .8, p.z, .3, .16, .3, { color: HUE.amber, glow: 2.4 }); }
    }

    if (py === null) return;

    // The rover: a cabin on six wheels, with headlights.

    const T = new THREE.Matrix4().makeRotationY(Math.atan2(q.dir[0], q.dir[2]) + .5).setPosition(pad.x, py + .1, pad.z), v = (x, y, z) => new V(x, y, z).applyMatrix4(T), slab = (x, y, z, w, h, d, look) => S.beam(v(x, y, z - d / 2), v(x, y, z + d / 2), w, h, look);
    slab(0, 1.9, .2, 2.5, 1.7, 4.6, { color: HUE.chalk, kind: 2, gloss: .4 }); slab(0, 1.05, 0, 2.1, .4, 5.6, { color: DARK }); slab(0, 2.2, 2.55, 2.2, .8, .16, { color: 0x9fdcff, glow: .8 }); slab(0, 2.85, -.6, 1.6, .24, 2.4, { color: 0x7f8b92 }); slab(0, 2.15, 0, 2.58, .16, 4.2, { color: hue, glow: 1 });
    for (const x of [-1.35, 1.35]) { for (const z of [-1.9, 0, 1.9]) S.bar(v(x - .28, .62, z), v(x + .28, .62, z), .62, { color: 0x1b1d20, seg: 12, open: false }).bar(v(x - .3, .62, z), v(x + .3, .62, z), .26, { color: 0x9aa0a4, seg: 8, open: false }); slab(x * .6, 1.2, 2.85, .4, .26, .1, { color: 0xffffff, glow: 3.4 }); }
  });

  pane(q.glass, G);

  // Inside the shafts: floors, doors at the platform, and a cabin that glides between ground and platform.

  const { S } = R;
  for (const [x, g, s, Z] of lifts) {
    const w = wide(Z);
    S.box((s * w + x) / 2 - s * .6, FLOOR - .06, Z, abs(x) - w + 1.4, .08, 3.2, { color: 0xb4afa4, kind: 12, gloss: 1 });
    for (const z of [-1.55, 1.55]) S.box(s * (w - 1), FLOOR, Z + z, .3, 3, .3, { color: DARK, gloss: .8 }).box(s * (w - 1.16), FLOOR + .2, Z + z, .04, 2.6, .1, { color: hue, glow: 1.6 });
    S.box(s * (w - 1), FLOOR + 3, Z, .4, .5, 3.4, { color: DARK, gloss: .8 });
    S.letters('Exit 出口', { ...sign(R, s * (w - 1.22), FLOOR + 3.25, Z, s * PI / 2), size: .34, color: 0x70ffa0, mode: 'lit', glow: 1.6 });
  }
  if (lifts.length) await cabins(R, lifts.map(([x, g, , z]) => [x, g + .6, z]), hue);
  return { detail, side: (s, z) => (open(s) ? wide(z) - .35 : edge(s, z)), tall: (x, z) => (open(Math.sign(x)) ? FLOOR + sin(Math.acos(min(1, abs(x) / wide(z)))) ** .85 * (top(z) - FLOOR) : top(z)) - .1 };
}

// Lift cabins, each with riders, between y and the platform.

function cabins(R, list, hue, top = FLOOR - .16) {
  return R.movers(n => {
    n.drum(0, 0, 0, 1.75, 1.75, .16, { seg: 16, color: DARK }).drum(0, 2.6, 0, 1.75, 1.5, .25, { seg: 16, color: STEEL, gloss: .8 }).drum(0, 2.54, 0, 1.4, 1.4, .05, { seg: 14, color: 0xfff0d8, glow: 1.8 }).drum(0, .16, 0, 1.78, 1.78, .1, { seg: 16, open: true, color: hue, glow: 1.6 });
    for (let i = 0; i < 6; i++) { const a = (i + .5) / 6 * TAU; n.box(cos(a) * 1.7, .1, sin(a) * 1.7, .09, 2.5, .09, { color: STEEL, gloss: .9 }); }
    for (const [x, z, c] of [[-.6, .3, 0xa83a34], [.5, -.5, 0x2e4a78], [.3, .8, 0xd8a040]]) n.drum(x, .16, z, .17, .15, .8, { seg: 6, color: 0x23262c }).drum(x, .94, z, .17, .24, .55, { seg: 7, color: c }).add(new THREE.IcosahedronGeometry(.13, 1), { color: 0x9a6a4c, at: [x, 1.66, z] });
  }, list.map(([x, y, z], i) => [[x, y, z], [x, top, z], { mode: 1, speed: 1.9, phase: i * .5, d: [0, 0, 1, 0] }]));
}

// ---------- underground ----------

async function cavern(K, R, q, hue, o) {
  const { S } = R, p3 = (x, y, z) => new V(x, y, z), zs = range(-END, END, 26), N = 18;
  const noise = (a, b) => { const v = sin(a * 12.9 + b * 78.2 + (q.s % 97)) * 43758.5; return v - floor(v); };

  // Walls and roof: tiles to shoulder height, then the rock as drills left it, darker toward the crown.

  const open = s => !o.inner[s], edge = (s, z) => o.inner[s]?.half(z) ?? HALL, roof = z => min(ROOF, max(4.5, o.cap(z))), spring = z => min(SPRING, roof(z) - 1.9), low = range(-END, END, 26).some(z => roof(z) < ROOF), base = o.flat ? -4.9 : -7;
  const prof = z => range(0, PI, N).map(a => {
    const s = a < PI / 2 ? 1 : -1;
    return open(s) || abs(cos(a)) < 1e-6 ? [cos(a) * HALL, spring(z) + sin(a) ** .8 * (roof(z) - spring(z))] : [s * edge(s, z) * abs(PI / 2 - a) / (PI / 2), roof(z)];
  });
  const rock = zs.map((z, j) => prof(z).map(([x, y], i) => { const k = (i && i < N ? .2 + 1.1 * noise(i, j) : .1) * (roof(z) < ROOF ? .3 : 1), l = hypot(x, y - 1); return p3(i && i < N ? x + x / l * k : open(i ? -1 : 1) ? x + x / l * k : x, y + (y - 1) / l * k, z); }));
  for (let i = 0; i < N; i++) skin(S, rock.map(r => [r[i], r[i + 1]]), { color: [0x8f8a80, 0x9a8f7e, 0x7d7a76, 0x5f5e60, 0x6f6a64][min(4, floor(min(i, N - 1 - i) / 1.8))], kind: 8, gloss: .15 });
  for (const s of [-1, 1]) {
    // The wall breaks where a corridor comes in. A lintel goes on over it.

    const doors = o.links.filter(l => l.s === s).map(l => l.z).sort((a, b) => a - b), cuts = [-END, ...doors.flatMap(z => [z - 1.9, z + 1.9]), END];
    if (open(s)) for (let i = 0; i < cuts.length; i += 2) {
      const a = cuts[i], b = cuts[i + 1], c = (a + b) / 2, zz = range(a, b, max(1, Math.round((b - a) / 3)));
      skin(S, zz.map(z => [p3(s * HALL, FLOOR + .9, z), p3(s * HALL, spring(z) + .1, z)]), { color: 0xaab4b2, kind: 12, gloss: 1.2 });
      skin(S, zz.map(z => [p3(s * (HALL - .16), FLOOR - .1, z), p3(s * (HALL - .16), FLOOR + .9, z)]), { color: 0x2f4a52, kind: 12, gloss: 1.2 });
      S.box(s * (HALL - .1), FLOOR + .88, c, .3, .12, b - a, { color: BRASS, gloss: 1 }).box(s * (HALL - .08), FLOOR + 1.35, c, .1, .16, b - a, { color: hue, glow: 1.2 });
    }
    for (const d of doors) skin(S, range(d - 1.9, d + 1.9, 2).map(z => [p3(s * HALL, FLOOR + 3.3, z), p3(s * HALL, spring(z) + .1, z)]), { color: 0xaab4b2, kind: 12, gloss: 1.2 });
    if (open(s) && !low) S.box(s * (HALL - .1), SPRING - .02, 0, .5, .3, SPAN, { color: IVORY, kind: 2 }).box(s * (HALL - .42), SPRING + .3, 0, .16, .08, SPAN, { color: WARM, glow: 1.7 });
    else if (open(s)) for (let j = 0; j < 26; j++) for (const [x, y, w, h, look] of [[.1, .13, .5, .3, { color: IVORY, kind: 2 }], [.42, .34, .16, .08, { color: WARM, glow: 1.7 }]]) S.beam(p3(s * (HALL - x), spring(zs[j]) + y, zs[j]), p3(s * (HALL - x), spring(zs[j + 1]) + y, zs[j + 1]), w, h, look);
    if (!open(s)) for (let j = 0; j < 26; j++) if (![zs[j], zs[j + 1]].every(o.inner[s].meets)) skin(S, [zs[j], zs[j + 1]].map(z => [FLOOR - .3, roof(z) + .2].map(y => p3(s * edge(s, z), y, z))), { color: 0x7d7a76, kind: 8 });

    // The track's trough.

    S.box(s * (EDGE + 1.1), base, 0, .3, -1.8 - base, SPAN, { color: 0x4a4e52, kind: 8 });
    for (const z of [-END + 2, END - 2]) { const w = edge(s, z); S.box(s * (EDGE + w) / 2, FLOOR - .3, z, w - EDGE, .3, 4, { color: 0xb4afa4, kind: 12, gloss: 1 }).box(s * (EDGE + w) / 2, FLOOR, z + Math.sign(z) * -1.9, max(.2, w - EDGE - .4), 1.1, .1, { color: STEEL, kind: 5 }); }

    // The stop's name on both walls, between two hoops.

    const size = min(.8, 5.4 / (q.name.length * .74));
    if (open(s) && !low && doors.every(d => abs(d - s * 16.25) > 5)) S.letters(q.name, { ...sign(R, s * (HALL - .22), FLOOR + 3.7, s * 16.25, s * PI / 2), size, color: 0xfff2dc, mode: 'lit', glow: 1.5 });
  }
  S.box(0, base, 0, 2 * EDGE + 2.4, .4, SPAN, { color: 0x33373a, kind: 8 });

  // Steel hoops from floor to floor, with light on their inner edge.

  for (let z = -32.5; z <= 32.5; z += 6.5) {
    const big = Math.round(z / 6.5) % 2 === 0, leg = s => (open(s) && !o.links.some(l => l.s === s && abs(l.z - z) < 2.3) ? [[s * (HALL - .3), FLOOR]] : []), foot = s => (open(s) ? [[s * (HALL - .3), spring(z)]] : [[s * edge(s, z), roof(z) - .28]]), pts = [...leg(1), ...foot(1), ...prof(z).slice(1, -1).map(([x, y]) => [x * .965, y - .28]), ...foot(-1), ...leg(-1)];
    for (let i = 0; i + 1 < pts.length; i++) {
      const [a, b] = [pts[i], pts[i + 1]].map(p => p3(...p, z));
      S.beam(a, b, big ? .7 : .35, big ? .6 : .4, { color: big ? IVORY : 0x5a5f63, kind: 2, gloss: .6 });
      if (big && i && i < pts.length - 2) { const k = v => v.clone().multiplyScalar(.968).setZ(z); S.beam(k(a), k(b), .16, .1, { color: hue, glow: 1.5 }); }
    }
  }

  // A lantern of thin fins hangs along the crown.

  for (let z = -32; z <= 32; z += 1.6) { if (roof(z) < ROOF - 1) continue; const h = .7 + .45 * sin(z * .42), y = 7.6; S.box(0, y - h, z, 3.2 - h, h, .12, { color: 0xe8e2d4, glow: .32, gloss: .5 }); }
  if (!low) S.box(0, 7.7, 0, .5, .3, 66, { color: DARK, gloss: .8 }).box(0, 7.62, 0, 1.6, .08, 66, { color: 0xdff2ff, glow: 1.6 });
  else for (let z = -30; z < 30; z += 3) { const y = z => min(7.7, roof(z) - .75); S.beam(p3(0, y(z), z), p3(0, y(z + 3), z + 3), 1.6, .1, { color: 0xdff2ff, glow: 1.6 }); }
  for (let z = -26; z <= 26; z += 13) if (roof(z) > ROOF - 1) for (const x of [-.2, .2]) S.bar(p3(x, 8, z), p3(x * 6, 10.4, z), .05, { color: STEEL, seg: 4 });

  // End walls round the bore's mouths, with a steel collar.

  for (const e of [-1, 1]) {
    const out = s => max(6.5, edge(s, e * END) * (open(s) ? 1.08 : 1)), bottom = o.flat ? -6.5 : -7, wall = new THREE.Shape([...prof(e * END).map(([x, y]) => [min(out(1), max(-out(-1), x * 1.08)), low ? max(6.6, y + 1.2) : y + 1.2]), [-out(-1), bottom], [out(1), bottom]].map(p => new THREE.Vector2(...p)));
    wall.holes.push(new THREE.Path().absarc(0, 0, 6.42, 0, TAU, true));
    S.add(new THREE.ExtrudeGeometry(wall, { depth: .5, bevelEnabled: false, curveSegments: 36 }), { color: 0x7d7a76, kind: 8, at: [0, 0, e > 0 ? END - .3 : -END - .2] });
    S.add(new THREE.TorusGeometry(6.75, .42, 6, 40), { color: STEEL, kind: 2, gloss: .8, at: [0, 0, e * (END - .4)] }).add(new THREE.TorusGeometry(6.62, .1, 5, 40), { color: hue, glow: 1.8, at: [0, 0, e * (END - .85)] });
  }

  // Lift shafts by both walls, glass and light, through the roof toward the surface.

  const X = HALL - 2.5, shafts = [-1, 1].filter(s => open(s) && !o.links.some(l => l.s === s));
  for (const s of shafts) {
    const Z = lz(s);
    for (let i = 0; i < 6; i++) { const a = (i + .5) / 6 * TAU; S.box(s * X + cos(a) * 1.98, FLOOR, Z + sin(a) * 1.98, .12, 14, .12, { color: STEEL, gloss: .9 }); }
    for (const y of [2.1, 5.2, 8.2]) S.drum(s * X, y, Z, 2.06, 2.06, .16, { seg: 18, open: true, color: IVORY, gloss: .6 }).drum(s * X, y - .1, Z, 2.05, 2.05, .07, { seg: 18, open: true, color: hue, glow: 1.6 });
    S.box(s * (X - 2.05), FLOOR + 2.7, Z, .25, .5, 2.4, { color: DARK, gloss: .8 });
    S.letters('Exit 出口', { ...sign(R, s * (X - 2.2), FLOOR + 2.95, Z, s * PI / 2), size: .32, color: 0x70ffa0, mode: 'lit', glow: 1.6 });
    R.air([s * X, 6, Z], [0, 0, 2.2], [0, 7, 0], 0xcfe8ff, 0, .35);
  }
  if (shafts.length) await cabins(R, shafts.reverse().map(s => [s * X, 12, lz(s)]), hue);
  return { side: (s, z) => (open(s) ? HALL - .15 : edge(s, z)), tall: (x, z, over) => min(over ? 99 : 6, roof(z) - .15) };
}

// ---------- interchanges ----------

// interchange(K, { kind, stops }) builds the stops of several rides as one model. Each stop is a frame as build() takes,
// lowest first for 'stacked'. A frame's rideName, or its path's name, names the ride on the signs. Layout INVENTED.
//
// stacked: a station for each ride, joined by round cores. A core stands in a wedge between two tracks, with a spiral
// stair round a glass lift, and a corridor to the nearest platform of each ride. The core opposite serves the other two
// platforms. Over ground a core is a glass tower down to an entrance, under ground a shaft in the rock.
// side: each ride builds its half of one wide vault or hall, with an island between the tracks and a footbridge.
//
// Returns { update(t, dt, cam), doors(i, side, k), below }. i is the place in stops. below lists the groups that only
// show under ground.

const CORE = 6.2, STAIR = 4.75;
const pathOf = q => q.path ?? { sample: s => ({ x: q.x + q.dir[0] * (s - q.s), y: q.y + q.dir[1] * (s - q.s), z: q.z + q.dir[2] * (s - q.s), dir: q.dir }) };
const flat = d => { const l = hypot(d[0], d[2]); return [d[0] / l, d[2] / l]; };

// Where a world point lies in a stop's frame: x left of the stop's heading, z ahead, as in stage().

const local = (q, x, z) => { const [a, b] = flat(q.dir), u = x - q.x, v = z - q.z; return [u * b - v * a, u * a + v * b]; };
const world = (q, x, z) => { const [a, b] = flat(q.dir); return [q.x + x * b + z * a, q.z - x * a + z * b]; };

// The track's own point at z in the stop's frame: how far it bends to the left, and its height.

function rail(q, z) {
  const p = pathOf(q);
  let s = z, o;
  for (let i = 0; i < 4; i++) { o = p.sample(q.s + s); s += z - local(q, o.x, o.z)[1]; }
  o = p.sample(q.s + s);
  return { x: local(q, o.x, o.z)[0], y: o.y };
}

// A world point against a stop's track: l to the left, z ahead.

const beside = (q, x, z) => { const [a, b] = local(q, x, z); return { l: a - rail(q, max(-90, min(90, b))).x, z: b }; };
const breadthOf = (q, z) => (abs(z) > END ? (q.under ? 7 : 5) : q.under ? HALL + 1 : wide(z));

export async function interchange(K, { kind, stops }) {
  const info = stops.map(q => ({ hue: new THREE.Color(q.rideColor ?? 0x9fdcff).getHex(), name: q.rideName ?? q.path?.name ?? '' }));
  const { opts, cores, bridges } = kind === 'side' ? abreast(K, stops, info) : crossed(K, stops, info), parts = [], below = [], lives = [];
  for (let i = 0; i < stops.length; i++) { const api = await station(K, stops[i], opts[i]); parts.push(api); if (stops[i].under) below.push(api.holder); await K.rest(); }
  for (const c of cores) for (const g of await core(K, c)) { lives.push(g); if (g.under) below.push(g.group); await K.rest(); }
  for (const b of bridges) { const g = await footbridge(K, b); lives.push(g); if (g.under) below.push(g.group); }
  return {
    below,
    doors(i, side, k) { parts[i].doors(side, k); },
    update(t, dt, cam) {
      // From the hall below, the rooms above the ground do not draw.

      const c = cam.position, deep = below.length > 0 && c.y < K.at(c.x, c.z) - 2;
      parts.forEach((p, i) => { p.update(t, dt, cam); p.holder.visible = stops[i].under || !deep; });
      for (const g of lives) { g.update(cam); g.group.visible = g.under || !deep; }
    },
  };
}

// Shows a part's stage by the rules of a station.

function part(K, R, q, under) {
  const group = new THREE.Group();
  K.group.remove(R.group);
  group.add(R.group);
  K.group.add(group);
  return { group, under, update({ position: c }) { R.group.visible = hypot(c.x - q.x, c.y - q.y, c.z - q.z) < (under ? 420 : INSIDE) && (!under || K.cut?.a.w > 0 || c.y < K.at(c.x, c.z)); } };
}

// ---------- stacked ----------

function crossed(K, stops, info) {
  const opts = stops.map((q, i) => ({ name: info[i].name, links: [], lean: true, bare: true, flat: i > 0 && stops[i - 1].under === q.under })), cores = [];

  // A roof stays under the deck that crosses it, and rises again past the deck's edge.

  stops.forEach((q, i) => {
    const over = stops.slice(i + 1).filter(u => u.under === q.under);
    if (!over.length) return;
    const memo = new Map();
    opts[i].cap = z => {
      const key = Math.round(z * 100);
      if (!memo.has(key)) {
        let cap = 99;
        const t = rail(q, z), w = q.under ? HALL + 1 : wide(z);
        for (const u of over) for (const x of range(-w, w, 8)) {
          const [a, b] = world(q, t.x + x, z), k = beside(u, a, b), near = max(abs(k.l) - breadthOf(u, k.z), 0);
          cap = min(cap, rail(u, max(-90, min(90, k.z))).y - t.y - (q.under ? 5.5 : 5.1) + 1.1 * max(0, near - 1));
        }
        memo.set(key, cap);
      }
      return memo.get(key);
    };
  });

  // The legs of an upper deck miss the stations and tubes below.

  stops.forEach((q, i) => {
    if (i && !q.under) opts[i].clear = (p, foot) => stops.slice(0, i).every(b => {
      if (b.under) return true;
      const k = beside(b, p.x, p.z), w = breadthOf(b, k.z) + (foot ? 3 : 1);
      return abs(k.l) > w || p.y > rail(b, max(-90, min(90, k.z))).y + (abs(k.z) < END ? min(crown(k.z), opts[stops.indexOf(b)].cap(k.z)) : 5) + 1;
    }) && cores.every(c => hypot(p.x - c.x, p.z - c.z) > CORE + 1.5);
  });
  for (let i = 0; i + 1 < stops.length; i++) {
    const lo = stops[i], up = stops[i + 1], spots = [];

    // A corridor comes in between two ribs or hoops.

    const post = (q, z) => { const step = q.under ? 6.5 : 6; return 1.5 * max(0, 2.2 - abs(z - Math.round(z / step) * step)); };
    for (let x = -70; x <= 70; x += 2) for (let z = -60; z <= 60; z += 2) {
      const p = world(lo, x, z), a = beside(lo, ...p), b = beside(up, ...p), da = abs(a.l) - breadthOf(lo, a.z) - CORE, db = abs(b.l) - breadthOf(up, b.z) - CORE;
      if (abs(a.z) > 28 || abs(b.z) > 28 || min(da, db) < 1.6 || max(da, db) > 45) continue;
      if (stops.some(q => { const k = beside(q, ...p); return abs(k.z) < END + CORE && abs(k.l) < breadthOf(q, k.z) + CORE + 1.4; }) || cores.some(c => hypot(c.x - p[0], c.z - p[1]) < 2 * CORE + 3)) continue;

      // The upper corridor passes no roof of the lower station.

      const e = world(up, b.l - Math.sign(b.l) * (abs(b.l) - breadthOf(up, b.z)) + rail(up, b.z).x, b.z);
      if (lo.under === up.under && range(0, 1, 8).some(t => { const k = beside(lo, p[0] + (e[0] - p[0]) * t, p[1] + (e[1] - p[1]) * t); return abs(k.l) < breadthOf(lo, k.z) + 1.5 && abs(k.z) < END + 2; })) continue;
      spots.push({ p, a, b, sa: Math.sign(a.l), sb: Math.sign(b.l), k: max(0, da - 3) + max(0, db - 3) + .3 * (da + db) + post(lo, a.z) + post(up, b.z) + .06 * (abs(a.z) + abs(b.z)) });
    }
    const best = f => spots.filter(f).reduce((m, o) => (!m || o.k < m.k ? o : m), null), one = best(() => true);
    if (!one) { console.warn(`${lo.name}: no place for a tower between ${info[i].name} and ${info[i + 1].name}`); continue; }
    const far = o => hypot(o.p[0] - one.p[0], o.p[1] - one.p[1]) > 2 * CORE + 3, two = best(o => far(o) && o.sa !== one.sa && o.sb !== one.sb) ?? best(o => far(o) && (o.sa !== one.sa || o.sb !== one.sb));
    for (const c of [one, two]) {
      if (!c) continue;
      const ends = [[lo, c.a, i], [up, c.b, i + 1]].map(([q, k, j]) => { opts[j].links.push({ s: Math.sign(k.l), z: k.z }); return { q, s: Math.sign(k.l), z: k.z, at: world(q, rail(q, k.z).x + Math.sign(k.l) * (q.under ? HALL + .2 : wide(k.z) - .6), k.z), y: rail(q, k.z).y + FLOOR, ...info[j] }; });
      cores.push({ x: c.p[0], z: c.p[1], ends, name: lo.name, mast: c === one && !up.under, clear: stops, glass: lo.glass });
    }
  }
  return { opts, cores, bridges: [] };
}

// One core. A stair winds up counterclockwise from landing to landing round the lift. Each landing keeps a gap before
// the stair's arrival, so nobody bumps a head.

async function core(K, c) {
  const { ends: [lo, up] } = c, ground = K.at(c.x, c.z), F = flat(lo.q.dir), frame = { x: c.x, y: lo.y, z: c.z, dir: [F[0], 0, F[1]], s: 0 };
  const turn = (x, z) => { const [a, b] = local(frame, x, z); return Math.atan2(b, a); }, levels = [lo, up].map(e => ({ y: e.y - lo.y, a: turn(...e.at), d: hypot(e.at[0] - c.x, e.at[1] - c.z), e }));

  // The way out at the ground stands over the lower hall, or below the lower platform when that is high enough. Its
  // door looks away from every track.

  const g = ground - lo.y, exit = !up.q.under && (lo.q.under || g < -4.4);
  if (exit) {
    const free = a => { const [x, z] = world(frame, cos(a) * 16, sin(a) * 16); return min(...c.clear.filter(q => !q.under).map(q => { const k = beside(q, x, z); return abs(k.l) - breadthOf(q, k.z); })); };
    levels.push({ y: g + .5, a: range(0, TAU, 32).reduce((m, a) => (free(a) > free(m) ? a : m), 0), d: CORE + 1.4, exit: true });
    levels.sort((a, b) => a.y - b.y);
  }
  const mod = a => ((a % TAU) + TAU) % TAU, flights = [];
  levels[0].in = levels[0].a - .95;
  for (let i = 0; i + 1 < levels.length; i++) {
    const a = levels[i], b = levels[i + 1], rise = b.y - a.y, from = a.in + 2.05, d = mod(b.a - .95 - from), n = max(0, Math.round((rise / (.52 * STAIR) - d) / TAU)), way = d + TAU * (rise / ((d + TAU * n) * STAIR) > .9 ? n + 1 : n);
    flights.push({ from, way, y0: a.y, rise });
    b.in = from + way;
  }
  const top = levels.at(-1).y + 5, out = [], cut = lo.q.under && !up.q.under ? g - .6 : null;
  if (lo.q.under) out.push(await shaft(true, -.4, cut ?? top + 1));
  if (!up.q.under) out.push(await shaft(false, cut ?? min(levels[0].y, g) - .3, top));
  return out;

  // The core between the heights y0 and y1, in rock or in glass.

  async function shaft(under, y0, y1) {
    const h = y1 - y0, n = min(6, max(2, Math.round(h / 8))), lights = range(y0 + 3, y1 - 1.6, n - 1).map(y => ({ at: [0, y, 0], c: [1.1, .95, .8], r: 6.5 }));
    const R = stage(K, { ...frame, path: pathOf(frame) }, { side: -1, amb: under ? [[.12, .12, .13], [.07, .065, .06]] : [[.26, .27, .3], [.17, .155, .14]], haze: under ? [.01, .011, .014] : [0, 0, 0], thick: under ? .003 : .00001, lights });
    const { S } = R, live = part(K, R, { x: c.x, y: lo.y + (y0 + y1) / 2, z: c.z }, under), people = [], coat = () => COATS[floor(K.rnd() * COATS.length)];
    const p = (a, r, y) => new V(cos(a) * r, y, sin(a) * r), W = (a, r, y) => p(a, r, y).applyMatrix4(R.group.matrix), here = levels.filter(l => l.y > y0 - .2 && l.y < y1), hues = [lo.hue, up.hue];

    // Landings, with a lit rim and a rail along the gap.

    here.forEach(l => {
      const bottom = l === levels[0], a0 = bottom ? 0 : l.in, a1 = bottom ? TAU : l.in + 4.6, as = range(a0, a1, bottom ? 32 : 24), hue = l.e?.hue ?? WARM;
      skin(S, as.map(a => [p(a, 2.15, l.y), p(a, CORE - .05, l.y)]), { color: 0xb4afa4, kind: 12, gloss: 1.1 });
      skin(S, as.map(a => [p(a, 2.15, l.y - .3), p(a, CORE - .05, l.y - .3)]), { color: IVORY, kind: 2 });
      skin(S, as.map(a => [p(a, 2.15, l.y), p(a, 2.15, l.y - .3)]), { color: hue, glow: .7 });
      if (!bottom) { S.bar(p(a1, 2.3, l.y + 1.05), p(a1, CORE - .2, l.y + 1.05), .05, { color: STEEL, seg: 5 }).beam(p(a1, 2.3, l.y - .15), p(a1, CORE - .1, l.y - .15), .1, .3, { color: hue, glow: 1.3 }); for (const r of [2.3, 3.6, 4.9, 6]) S.bar(p(a1, r, l.y), p(a1, r, l.y + 1.05), .04, { color: STEEL, seg: 4 }); }
      for (const [d, r] of [[.5, 3], [1.5, 3.1], [2.9, 4.6], [3.1, 4.9]]) if (K.rnd() < .7) { const a = l.in + d, q = p(a, r, l.y); people.push([q.toArray(), p(a + (d === 2.9 ? .1 : d > 3 ? -.1 : 0), r - .05, l.y).toArray(), { speed: 0, color: coat(), d: [K.rnd(), K.rnd(), 0, 0] }]); }
      if (l.e) {
        const other = l.e === lo ? up : lo, text = other.name && `${other === up ? 'Up' : 'Down'} to ${other.name}`, a = l.a;

        // The door: a lit frame, the ride's name inside it and the way to the other ride over the platform's end.

        const door = (r, k, rows) => {
          const u = new V(cos(a), 0, sin(a)), v = new V(-sin(a), 0, cos(a)), o = u.clone().multiplyScalar(r), yaw = -Math.atan2(u.x * k, u.z * k), at = (x, y, d = 0) => o.clone().addScaledVector(v, x).addScaledVector(u, d).setY(l.y + y);
          for (const x of [-1.72, 1.72]) S.beam(at(x, 0), at(x, 3), .3, .3, { color: DARK, gloss: .8 }).beam(at(x, .2, k * .17), at(x, 2.8, k * .17), .1, .05, { color: rows[0][1], glow: 1.6 });
          S.beam(at(-2.6, 3.62), at(2.6, 3.62), .24, .95, { color: 0x101a22, gloss: .9 });
          rows.forEach(([text, color], i) => { if (text) S.letters(text, { at: at(0, 3.84 - i * .4, k * .14), yaw, size: min(i ? .26 : .32, 4.7 / (text.length * .72)), color, mode: 'lit', glow: 1.7 }); });
        };
        door(CORE - .35, -1, [[l.e.name || c.name, l.e.hue], [c.name, 0xffffff]]);
        door(l.d + (l.e.q.under ? .5 : .1), 1, [[text || 'Exit', other.hue], [c.name, 0xffffff]]);

        // The corridor to the platform.

        const u = [cos(a), sin(a)], arch = [[-1.75, -.12], [-1.75, 2.2], [-1.1, 3.1], [1.1, 3.1], [1.75, 2.2], [1.75, -.12]], q = (r, [x, y]) => new V(u[0] * r - u[1] * x, l.y + y, u[1] * r + u[0] * x), rs = range(CORE - .5, l.d, max(1, Math.round((l.d - CORE) / 5)));
        skin(S, rs.map(r => [[-1.75, 0], [1.75, 0]].map(x => q(r, x))), { color: 0xb4afa4, kind: 12, gloss: 1 });
        for (const x of [-1.62, 1.62]) S.beam(q(rs[0], [x, .12]), q(l.d, [x, .12]), .08, .08, { color: other.hue, glow: 1.4 }).beam(q(rs[0], [x, 2.25]), q(l.d, [x, 2.25]), .1, .07, { color: WARM, glow: 1.6 });
        skin(under ? S : K, rs.map((r, i) => (i ? r : CORE)).map(r => arch.map(([x, y]) => { const w = q(r, [x * 1.02, y]); return under ? w : w.applyMatrix4(R.group.matrix); })), { color: under ? 0xaab4b2 : K.HUE.crete, kind: under ? 12 : 4 });
        if (!under) {
          const w = (r, x) => q(r, x).applyMatrix4(R.group.matrix);
          for (const x of [-1.84, 1.84]) K.beam(w(CORE, [x, 1.5]), w(l.d - .3, [x, 1.5]), .06, .5, { color: WARM, glow: 1.3 });
          skin(K, rs.map(r => [[-1.9, -.14], [-1.3, -.8], [1.3, -.8], [1.9, -.14]].map(x => w(r, x))), { color: K.HUE.rib, kind: 2 });

          // A brace from the core to the deck's edge.

          if (l.y - g > 9) K.beam(w(CORE - .1, [0, -5.5]), w(l.d, [0, -1.6]), .5, .9, { color: 0xb4aea2, kind: 4 });
        }
      }
    });

    // The stair, cut to this part of the core.

    for (const f of flights) {
      const n = Math.round(f.rise / .175), k0 = max(0, (y0 - f.y0) / f.rise), k1 = min(1, (y1 - f.y0) / f.rise), i0 = Math.ceil(k0 * n), i1 = floor(k1 * n);
      if (i1 - i0 < 3) continue;
      const a = i => f.from + f.way * i / n, y = i => f.y0 + f.rise * i / n, rows = [], seg = max(2, Math.round(f.way * (i1 - i0) / n / .3)), at = range(i0, i1, seg), hue = f.y0 < -.1 ? WARM : hues[flights.indexOf(f) % 2];
      for (let i = i0; i < i1; i++) rows.push([p(a(i), 3.7, y(i)), p(a(i), 5.8, y(i))], [p(a(i), 3.7, y(i + 1)), p(a(i), 5.8, y(i + 1))]);
      skin(S, rows, { color: 0xc4beb0, kind: 2 });
      skin(S, at.map(i => [p(a(i), 3.66, y(i) - .32), p(a(i), 5.84, y(i) - .32)]), { color: IVORY, kind: 2 });
      for (const r of [3.66, 5.84]) {
        skin(S, at.map(i => [p(a(i), r, y(i) + .22), p(a(i), r, y(i) - .32)]), { color: DARK, gloss: .7 });
        skin(S, at.map(i => [p(a(i), r + (r < 4 ? -.02 : .02), y(i) + .02), p(a(i), r + (r < 4 ? -.02 : .02), y(i) - .12)]), { color: hue, glow: 1.5 });
        for (let j = 0; j < seg; j++) S.bar(p(a(at[j]), r, y(at[j]) + 1.05), p(a(at[j + 1]), r, y(at[j + 1]) + 1.05), .045, { color: STEEL, seg: 4, gloss: 1 }).bar(p(a(at[j]), r, y(at[j])), p(a(at[j]), r, y(at[j]) + 1.05), .03, { color: STEEL, seg: 3 });
      }

      // People walk short chords of the stair.

      const chord = .55 * n / f.way, room = floor((i1 - i0) / chord);
      for (let j = 0; j < min(4, room); j++) { const i = i0 + (j + .5) * (i1 - i0 - chord) / min(4, room), r = 4.4 + K.rnd() * .7; people.push([p(a(i), r, y(i) + .05).toArray(), p(a(i + chord), r, y(i + chord) + .05).toArray(), { speed: .55, color: coat(), d: [K.rnd(), K.rnd(), 0, 0] }]); }
    }

    // The lift: a cage of bars and lit hoops round one glass cabin, which runs the whole core.

    for (let i = 0; i < 6; i++) { const a = (i + .5) / 6 * TAU; S.bar(p(a, 2, y0), p(a, 2, y1), .07, { color: STEEL, seg: 4, gloss: .9 }); }
    for (const l of here) for (const [y, look] of [[2.9, { color: IVORY, gloss: .6 }], [2.76, { color: l.e?.hue ?? WARM, glow: 1 }]]) S.drum(0, l.y + y, 0, 2.08, 2.08, .14, { seg: 18, open: true, ...look });
    for (let y = y0 + 4; y < y1 - 1; y += 4) if (here.every(l => abs(l.y + 2.8 - y) > 1)) S.drum(0, y, 0, 2.05, 2.05, .1, { seg: 18, open: true, color: 0xcfe8ff, glow: .8 });
    await cabins(R, [[0, levels[0].y + .02, 0]], up.hue, levels.at(-1).y + .02);
    if (people.length) await R.movers(person, people);

    // The outer wall, open at the corridors.

    const doors = here.filter(l => !l.exit), slot = 1.8 / CORE, as = [...range(0, TAU, 28), ...doors.flatMap(l => [mod(l.a - slot), mod(l.a + slot)])].sort((a, b) => a - b), ys = [...range(y0, y1, max(2, Math.round(h / 4))), ...doors.flatMap(l => [l.y - .1, l.y + 3.1])].filter(y => y >= y0 && y <= y1).sort((a, b) => a - b);
    const hole = (a, y) => doors.some(l => abs(mod(a - l.a + PI) - PI) < slot && y > l.y - .1 && y < l.y + 3.1), base = under ? y0 : max(y0, exit ? g + 3.9 : g);
    if (under) {
      const rough = (i, j) => { const v = sin((i % 28) * 12.9 + j * 78.2) * 43758.5; return v - floor(v); };
      for (let j = 0; j + 1 < ys.length; j++) for (let i = 0; i + 1 < as.length; i++) if (as[i + 1] - as[i] > 1e-4 && ys[j + 1] - ys[j] > 1e-4 && !hole((as[i] + as[i + 1]) / 2, (ys[j] + ys[j + 1]) / 2)) skin(S, [ys[j], ys[j + 1]].map(y => [as[i], as[i + 1]].map(a => p(a, CORE, y))), { color: [0x8f8a80, 0x9a8f7e, 0x7d7a76, 0x86817a][floor(rough(i, j) * 4)], kind: 8, gloss: .15 });
      for (let y = y0 + 6; y < y1 - .5; y += 6) if (doors.every(l => y < l.y - .8 || y > l.y + 4.4)) S.add(new THREE.TorusGeometry(CORE - .1, .2, 5, 32).rotateX(PI / 2), { color: IVORY, kind: 2, at: [0, y, 0] }).add(new THREE.TorusGeometry(CORE - .3, .06, 4, 32).rotateX(PI / 2), { color: hues[Math.round(y / 6) & 1], glow: 1.7, at: [0, y - .25, 0] });
      skin(S, range(0, TAU, 28).map(a => [p(a, 0, y0), p(a, CORE, y0)]), { color: 0x33373a, kind: 8 });
      if (cut === null) { skin(S, range(0, TAU, 28).map(a => [p(a, 0, y1 + .8), p(a, CORE + .1, y1)]), { color: 0x7d7a76, kind: 8 }); S.drum(0, y1 - .5, 0, 3.2, 3.2, .12, { seg: 24, color: 0xdff2ff, glow: 1.4 }); }
    } else await tower(R, p, W, { y1, base, as, hole, doors, mod });
    await R.done();
    return live;
  }

  // The outside of a tower: glass between ribs, a ring in each ride's color, the names, an entrance and a mast.

  async function tower(R, p, W, { y1, base, as, hole, doors, mod }) {
    const { HUE } = K, pos = [], nor = [], aT = [], idx = [], ys = [...range(base, y1, max(2, Math.round((y1 - base) / 4))), ...doors.flatMap(l => [l.y - .1, l.y + 3.1])].filter(y => y >= base).sort((a, b) => a - b), n = as.length;
    ys.forEach(y => as.forEach(a => { pos.push(...W(a, CORE, y)); nor.push(...p(a, 1, 0).transformDirection(R.group.matrix)); aT.push(y, a / TAU, 1); }));
    for (let j = 0; j + 1 < ys.length; j++) for (let i = 0; i + 1 < n; i++) if (!hole((as[i] + as[i + 1]) / 2, (ys[j] + ys[j + 1]) / 2)) { const a = j * n + i, b = a + n; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    pane(c.glass, { pos, nor, t: aT, w: Array(pos.length / 3 * 2).fill(1e6), idx });
    const ring = (y, r, look, t = .2) => K.add(new THREE.TorusGeometry(r, t, 5, 32).rotateX(PI / 2), { ...look, at: W(0, 0, y) });
    for (let i = 0; i < 10; i++) { const a = (i + .5) / 10 * TAU, near = doors.filter(l => abs(mod(a - l.a + PI) - PI) < .36).map(l => l.y); let y = base; for (const d of near) { if (d - .2 > y) K.bar(W(a, CORE + .08, y), W(a, CORE + .08, d - .2), .2, { color: HUE.rib, gloss: .5, seg: 5 }); y = d + 3.2; } K.bar(W(a, CORE + .08, y), W(a, CORE + .08, y1), .2, { color: HUE.rib, gloss: .5, seg: 5 }); }
    for (const e of doors) { ring(e.y - .3, CORE + .2, { color: HUE.crete, kind: 4 }, .34); ring(e.y + 3.5, CORE + .22, { color: e.e.hue, glow: 1.9 }, .16); }

    // The roof, and the stop's name with every ride's under it, on two faces away from the decks.

    K.bar(W(0, 0, y1), W(0, 0, y1 + .7), CORE + .5, { color: HUE.crete, kind: 4, seg: 28, open: false }).bar(W(0, 0, y1 + .7), W(0, 0, y1 + 2.6), CORE - .4, { r1: 1.4, color: HUE.crete, kind: 4, seg: 28, open: false });
    ring(y1 + .35, CORE + .56, { color: up.hue, glow: 2 }, .13);
    const words = c.name.split(' '), half = words.length > 1 && c.name.length > 15 ? Math.ceil(words.length / 2) : words.length, rows = [...[words.slice(0, half), words.slice(half)].filter(w => w.length).map(w => [w.join(' '), 0xffffff, 1.3]), ...[up, lo].map(e => [e.name, e.hue, 1])].filter(([t]) => t), bw = max(...rows.map(([t, , s]) => t.length * s * .74)) + 2.4, bh = rows.reduce((h, [, , s]) => h + s * 1.45, .7), y = y1 + 1.5;
    for (const f of [0, 1]) {
      const [x, z] = world(frame, 0, 0), out = levels.find(l => l.exit)?.a ?? mod(Math.atan2(-sin(levels[0].a) - sin(levels.at(-1).a), -cos(levels[0].a) - cos(levels.at(-1).a))), d = W(out + f * PI, 1, 0).sub(new V(x, lo.y, z)).setY(0), yaw = K.face(d.x, d.z), at = h => new V(x, lo.y + y + h, z).addScaledVector(d, .32);
      let h = bh - .35;
      for (const [text, color, s] of rows) { h -= s * .72; K.letters(text, { at: at(h), yaw, size: s, color, mode: 'lit', glow: 1.25 }); h -= s * .73; }
      if (!f) { K.box(x, lo.y + y, z, bw, bh, .4, { color: 0x101a22, gloss: .6, yaw }); [lo, up].forEach((e, i) => K.box(x, lo.y + y + (i ? bh : -.16), z, bw, .16, .5, { color: e.hue, glow: 1.5, yaw })); }
    }

    // The entrance: a drum with an airlock, and lamps on the way to it.

    const door = levels.find(l => l.exit);
    if (door) {
      K.bar(W(0, 0, g - 1.5), W(0, 0, g + 3.4), CORE + 1.3, { color: HUE.crete, kind: 4, seg: 28, open: true }).bar(W(0, 0, g + 3.4), W(0, 0, g + 4), CORE + 1.3, { r1: CORE + .1, color: HUE.crete, kind: 4, seg: 28, open: true });
      ring(g + 3.3, CORE + 1.36, { color: WARM, glow: 1.8 }, .12);
      const o = W(door.a, CORE + 2.2, 0), f = W(door.a, CORE + 9, 0);
      K.lock(o.x, o.z, K.face(f.x - o.x, f.z - o.z), { s: .62 });
      K.pool(o.x, o.z, 34, .36, [1, .78, .5]);
      for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const l = W(door.a + s * 2.4 / (CORE + 6 + i * 2.6), CORE + 6 + i * 2.6, 0), y = K.at(l.x, l.z); K.box(l.x, y - .2, l.z, .22, 1, .22, { color: 0x3c4043 }).box(l.x, y + .8, l.z, .3, .16, .3, { color: HUE.amber, glow: 2.4 }); }
    }

    // The mast carries a ring for each ride in turn.

    if (c.mast) {
      const m0 = y1 + 1.5 + bh, H = m0 + 17;
      K.bar(W(0, 0, y1 + 2), W(0, 0, H), .5, { r1: .12, color: HUE.rib, gloss: .5, seg: 8, px: 1 });
      for (let i = 0; i < 4; i++) { ring(m0 + 2.4 + i * 3.6, 2.4 - i * .45, { color: i % 2 ? up.hue : lo.hue, glow: 1.6 }, .17); K.bar(W(0, 2.4 - i * .45, m0 + 2.4 + i * 3.6), W(PI, 2.4 - i * .45, m0 + 2.4 + i * 3.6), .06, { color: HUE.rib, seg: 4 }); }
      K.beacon(W(0, 0, H + .4), HUE.ruby, { size: 1.4, mode: 'pulse', rate: .4 });
    }
  }
}

// ---------- side by side ----------

function abreast(K, stops, info) {
  const opts = stops.map((_, i) => ({ name: info[i].name, others: info.filter((_, k) => k !== i), inner: {}, bridge: {}, lean: true })), bridges = [];

  // Rides next to each other share an island. From the first stop's frame they stand in order from right to left.

  const row = stops.map((q, i) => ({ q, i, x: beside(stops[0], q.x, q.z).l })).sort((a, b) => a.x - b.x), all = row.reduce((s, { q }) => s + local(stops[0], q.x, q.z)[1], 0) / row.length;
  const mid = world(stops[0], 0, all);
  stops.forEach((q, i) => { opts[i].mid = local(q, ...mid)[1]; });
  const B = 25;
  row.slice(1).forEach((b, k) => {
    const a = row[k], first = min(a.i, b.i), dy = b.q.y - a.q.y;
    for (const [me, it] of [[a, b], [b, a]]) {
      const way = me.q.dir[0] * it.q.dir[0] + me.q.dir[2] * it.q.dir[2] < 0 ? 1 : -1, gap = z => way * beside(it.q, ...world(me.q, rail(me.q, z).x, z)).l / 2;
      const s = Math.sign(gap(0)), half = z => max(3.7, s * gap(z)), meets = z => { const [x, w] = world(me.q, rail(me.q, z).x, z); return abs(local(it.q, x, w)[1]) < END + .5; };
      opts[me.i].inner[s] = { half, meets, first: me.i === first, dy: abs(dy) > .2 ? it.q.y - me.q.y : 0, others: [info[it.i]] };
    }
    bridges.push({ a: a.q, b: b.q, ends: [k === 0, k === row.length - 2], hue: info[first].hue, names: [info[a.i], info[b.i]] });
  });

  // The bridge crosses the platforms at one end, where all of them reach.

  const [bx, bz] = world(stops[0], 0, all + B);
  stops.forEach((q, i) => { const z = beside(q, bx, bz).z; for (const s of [-1, 1]) opts[i].bridge[s] = z; });
  for (const b of bridges) b.z = [b.a, b.b].map(q => beside(q, bx, bz).z);
  return { opts, cores: [], bridges: bridges.map(b => ({ ...b, opts: [opts[stops.indexOf(b.a)], opts[stops.indexOf(b.b)]] })) };
}

// The footbridge over two tracks, with the stop's name and the rides' names on both faces.

async function footbridge(K, { a, b, ends, z, names, opts }) {
  const R = stage(K, { ...a, path: pathOf({ ...a, path: null, dir: [a.dir[0], 0, a.dir[2]] }) }, { side: -1, amb: [[.26, .27, .3], [.17, .155, .14]], haze: [0, 0, 0], thick: .0005, lights: [{ at: [0, 8, 0], c: [1, .95, .85], r: 9 }] });
  const { S } = R, live = part(K, R, a, a.under), at = (q, zz, x) => { const t = rail(q, zz), [u, w] = world(q, t.x + x, zz), [lx, lz] = local(a, u, w); return new V(lx, t.y - a.y + BRIDGE, lz); };
  const outer = o => (o.inner[1] ? -1 : 1), p = at(a, z[0], ends[0] ? outer(opts[0]) * 8.2 : 0), q = at(b, z[1], ends[1] ? outer(opts[1]) * 8.2 : 0), f = q.clone().sub(p).setY(0).normalize(), n = new V(f.z, 0, -f.x), side = (v, k, h) => v.clone().addScaledVector(n, k).add(new V(0, h, 0));
  S.beam(side(p, 0, -.2), side(q, 0, -.2), 2.4, .4, { color: 0xb4afa4, kind: 2 });
  for (const k of [-1.2, 1.2]) {
    S.beam(side(p, k, -.25), side(q, k, -.25), .16, .6, { color: DARK, gloss: .7 }).beam(side(p, k * 1.08, -.3), side(q, k * 1.08, -.3), .06, .14, { color: names[0].hue, glow: 1.6 }).beam(side(p, k * 1.08, -.05), side(q, k * 1.08, -.05), .06, .14, { color: names[1].hue, glow: 1.6 });
    for (const t of range(0, 1, Math.round(p.distanceTo(q) / 2.4))) { const v = p.clone().lerp(q, t); S.bar(side(v, k, 0), side(v, k, 1.05), .035, { color: STEEL, seg: 4 }); }

    // The rail breaks where the stairs come up.

    const l = p.distanceTo(q), gaps = k * Math.sign(n.z) * -Math.sign(z[0]) > 0 ? [ends[0] && .9, ends[1] && l - .9, opts[0].inner[outer(opts[0]) * -1].half(z[0]) + (ends[0] ? 8.2 : 0)].filter(Boolean).sort((x, y) => x - y) : [], cuts = [0, ...gaps.flatMap(g => [g - .95, g + .95]), l];
    for (let i = 0; i < cuts.length; i += 2) if (cuts[i + 1] - cuts[i] > .2) S.beam(side(p.clone().lerp(q, cuts[i] / l), k, 1.05), side(p.clone().lerp(q, cuts[i + 1] / l), k, 1.05), .07, .07, { color: STEEL, gloss: 1 });

    // Over each track, the ride's name on the bridge.

    [[a, z[0]], [b, z[1]]].forEach(([w, zz], i) => {
      const o = at(w, zz, 0), d = n.clone().multiplyScalar(Math.sign(k)), yaw = -Math.atan2(d.x, d.z), text = names[i].name || w.name, size = min(.42, 5.6 / (text.length * .72));
      S.beam(side(o, k * 1.14, .52).addScaledVector(f, -3.2), side(o, k * 1.14, .52).addScaledVector(f, 3.2), .1, .8, { color: 0x101a22, gloss: .9 });
      S.letters(text, { at: side(o, k * 1.22, .52), yaw, size, color: names[i].hue, mode: 'lit', glow: 1.7 });
    });
  }
  const people = range(.2, .85, 2).map((t, i) => { const v = p.clone().lerp(q, t), w = p.clone().lerp(q, 1 - t * .9); return [side(v, i * .5 - .5, 0).toArray(), side(w, i * .5 - .5, 0).toArray(), { speed: .8 + K.rnd() * .4, color: COATS[floor(K.rnd() * COATS.length)], d: [K.rnd(), K.rnd(), 0, 0] }]; });
  await R.movers(person, people);
  await R.done();
  return live;
}
