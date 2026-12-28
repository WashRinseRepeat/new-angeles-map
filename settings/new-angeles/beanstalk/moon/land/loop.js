// The rides of plan.json: a tube, trains, stations and tunnels for each. The first one is the Tube-lev Loop, 21 km past
// almost every place of Heinlein. It crosses Lunacent at street level inside the dome, and runs 5 km underground from
// there through Harriman's cavern to Haas-Bioroid's vaults.
// Tube-lev is canon; the rides, their routes, their tunnels and all shapes here are INVENTED. ride-path.js turns each
// route into heights.
//
// Above ground a ride is the lines' glass tube (city.js). At each portal it runs down a trench into a hood with
// pressure doors, and goes on as a bore through the rock. station.js builds each stop, and one model for the stops of an
// interchange. Sights underground are modules in under/ (HEINLEIN.md). A line ends in a buffer behind its first and last stops.
//
// Harriman's cavern and the first MOUTH meters behind each hood build with the colony, because both show from above ground.
// The rest of the underground builds later, in pieces: the bore in lengths of CHUNK meters, each sight and each stop.
//
// build() returns { rides, ride(id), inside(cam), under(on), guest(o), late, raise(piece, rest, seat), update }, and path,
// lane and portals of the ride "loop".
// Each ride is { id, name, color, closed, path, lane, portals, stops, music }. inside is true while the camera rides in a
// bore behind closed doors, riding while it is anywhere in a tube. under(true) then hides what stands above ground.
// guest({ id, s, dir, open }) shows the train that a rider waits for: its first car's middle, its way along the ride and how
// far its doors stand open. guest(null) takes it away. late lists the pieces to come as { name, spans: [{ ride, s0, len }] },
// in the order in which they build. raise() builds one.

import * as THREE from 'three';
import { PLAN, SITES } from '../layout.js';
import { concourse } from '../floor.js';
import { COVER, TAIL, interchanges, network, passes, rampOf, ridePaths, ridesOf, shallows, trackEnds } from '../ride-path.js';
import { PACE, END_DWELL } from '../ride-time.js';
import * as station from '../station.js';
import { room } from '../under/service.js';
import { STRATA } from '../under/sealed.js';
import { CAR, DOORS, car, head, tail } from '../train.js';
import { LINE, R, pylon, tubeGlass } from './city.js';
import { crossing } from './cinch.js';

const { OPEN: HALL, SPAN } = station;

export const site = { x: 0, z: 0, accent: LINE };

const { PI, abs, asin, cos, floor, hypot, max, min, round, sin, sqrt } = Math, TAU = PI * 2, V = THREE.Vector3, M4 = THREE.Matrix4;
const sat = v => min(1, max(0, v)), ease = k => k * k * (3 - 2 * k);

// The bore's radius, and the heights of the guideway's top and the walkways, from the tube's center.

const BORE = 6.4, RAIL = -2.7, WALK = -2.3, EDGE = 3.9, FOOT = asin(WALK / BORE);

// The trains keep to one lane, meters to the right of the ride's direction. The ride has the other. MID is the way from a
// train's middle to the middle of its first car, and FREE the free track between two trains at a stop.

const LANE = 1.95, SPEED = 70, CARS = 5, GAP = CAR, MID = GAP * (CARS - 1) / 2, FREE = 20;

// How the bore is cut into pieces. A mouth ends behind its pressure doors, which stay shut until the bore near them stands.

const MOUTH = 13, CHUNK = 800;

// The trench's half width and its floor under the tube's center.

const WIDE = 8.6, FLOOR = -4.7;

// The gap in the ground reaches RIM meters past the walls, and a piece of it may lie BOW meters off the bend's middle, so
// its edge stays under the coping.

const RIM = .8, BOW = .7;

// A door starts to open for a car this far away and is open at half of that. It shuts once the train is past.

const OPENS = 170, SHUTS = [25, 85];

// ---------- helpers ----------

// Places in a ride's frame. off(q, u, h) lies u to the right of q and h up.

const off = (q, u, h) => new V(q.x + q.r[0] * u, q.y + h, q.z + q.r[1] * u), yawOf = q => Math.atan2(-q.dir[0], q.dir[2]);
const turned = (q, u = 0, h = 0, way = 1, scale = 1) => { const f = new V(...q.dir).multiplyScalar(way), x = new V().crossVectors(new V(0, 1, 0), f).normalize(); return new M4().makeBasis(x, new V().crossVectors(f, x), f).scale(new V(scale, scale, scale)).setPosition(off(q, u, h)); };

// Sweeps a section [side, height] along the points qs.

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

// ---------- the trains' timetable ----------

// Trains run against the ride's direction and stand at each stop. A loop carries time-shifted copies of one timetable,
// a line one shuttle that runs end to end and back. place(t) gives a train's middle c, its way, 1 along the ride
// and -1 against it, and how far its doors are open. when(s) is the time its front passes s on the way against. room is the least time between two trains.

function timing({ len, closed, stops }, from, to) {
  if (closed && !stops.length) return { period: len / SPEED, room: 0, place: t => ({ c: len + MID - t * SPEED, way: -1, open: 0 }), when: s => (len - s) / SPEED };
  const ACC = PACE.brake, ta = SPEED / ACC, da = SPEED * ta / 2, legs = [], ring = d => ((d % len) + len) % len;
  const time = D => (D < 2 * da ? 2 * sqrt(D / ACC) : 2 * ta + (D - 2 * da) / SPEED);
  const reach = (D, t) => { const T = time(D), h = min(t, T - t), d = D < 2 * da || h < ta ? ACC * h * h / 2 : da + SPEED * (h - ta); return t <= T / 2 ? d : D - d; };
  const until = (D, d) => { const e = min(d, D - d), h = D < 2 * da || e < da ? sqrt(2 * max(0, e) / ACC) : ta + (e - da) / SPEED; return d <= D / 2 ? h : time(D) - h; };
  const halts = closed || stops.length > 1 ? stops : [{ s: from + TAIL }, { s: to - TAIL }], down = [...halts].reverse(), tour = closed ? down : [...down, ...halts.slice(1, -1)];
  let period = 0;
  const leg = (T, o) => { legs.push({ at: period, T, ...o }); period += T; };
  tour.forEach((h, i) => {
    const next = tour[(i + 1) % tour.length], end = !closed && (h === halts[0] || h === halts.at(-1)), way = closed || i < down.length - 1 ? -1 : 1, D = closed ? ring(h.s - next.s) || len : abs(h.s - next.s);
    leg(h.dwell ?? END_DWELL, { s: h.s, D: 0, way, turn: end });
    leg(time(D), { s: h.s, D, way });
  });
  const runs = legs.filter(l => l.D && l.way < 0);
  return {
    period, room: max(...halts.map(h => h.dwell ?? END_DWELL)) + 2 * sqrt(2 * (CARS * GAP + FREE) / ACC),

    // When a train comes to a stand at s on its way there, 1 or -1, or null.

    arrives: (s, way) => legs.find(l => !l.D && l.s === s && (l.turn ? -l.way : l.way) === way)?.at ?? null,

    // A shuttle turns in the middle of its wait.

    place(t) {
      t = ((t % period) + period) % period;
      const l = legs.findLast(l => l.at <= t), u = t - l.at;
      return { c: l.s + l.way * (l.D ? reach(l.D, u) : 0), way: l.turn && u < l.T / 2 ? -l.way : l.way, open: l.D ? 0 : sat(min(u, l.T - u) / .8) };
    },
    when(s) {
      const d = l => (closed ? ring(l.s - s - MID) : l.s - s - MID), l = runs.find(l => d(l) >= 0 && d(l) <= l.D) ?? (d(runs[0]) < 0 ? runs[0] : runs.at(-1));
      return l.at + until(l.D, min(l.D, max(0, d(l))));
    },
  };
}

// The end of a line's track at q: in each lane a striped beam with two red lamps, in front of a closed wall. way points
// along the route out of the line.

function buffer(S, q, way, deep) {
  const m = turned(q, 0, 0, -way), put = (g, o) => S.add(g.applyMatrix4(m), o), box = (x, y, z, w, h, d, o) => put(new THREE.BoxGeometry(w, h, d).translate(x, y, z), o), r = deep ? BORE + .1 : R + .3, steel = { color: 0x3c4043, gloss: .5 };
  put(new THREE.CylinderGeometry(r, r, .8, 32).rotateX(PI / 2).translate(0, 0, -.4), { color: deep ? 0x6d6a64 : 0x7f868b, kind: deep ? 4 : 2, gloss: .2 });
  put(new THREE.TorusGeometry(r - 1, .14, 6, 40).translate(0, 0, .1), { color: LINE, glow: 1.6 });
  if (!deep) put(new THREE.CylinderGeometry(r, r, 4.5, 32, 1, true).rotateX(PI / 2).translate(0, 0, 2.2), { color: 0x7f868b, kind: 2, gloss: .4 });
  for (const u of [-LANE, LANE]) {
    for (const e of [-.8, .8]) { box(u + e, -1.85, 5.4, .3, 1.9, .5, steel); put(new THREE.BoxGeometry(.24, .24, 3.4).rotateX(-.5).translate(u + e, -1.85, 3.9), steel); }
    box(u, -.95, 5.7, 2.5, .75, .4, { color: 0xf0b92a, kind: 7, glow: .35 });
    for (const e of [-.85, .85]) put(new THREE.CylinderGeometry(.2, .2, .2, 12).rotateX(PI / 2).translate(u + e, -.32, 5.75), { color: 0xff2a22, glow: 4 });
  }
}

const beam = [[0, -3.9], [-3.6, RAIL], [-3.1, RAIL], [-3.05, RAIL + .28], [-2.8, RAIL + .28], [-2.75, RAIL], [-1.15, RAIL], [-1.1, RAIL + .28], [-.85, RAIL + .28], [-.8, RAIL], [.8, RAIL], [.85, RAIL + .28], [1.1, RAIL + .28], [1.15, RAIL], [2.75, RAIL], [2.8, RAIL + .28], [3.05, RAIL + .28], [3.1, RAIL], [3.6, RAIL], [0, -3.9]];
const strips = [[-3.45, RAIL + .06], [0, RAIL + .06], [3.45, RAIL + .06]];

// Half a pressure door, left (-1) or right (1), that slides into the rock, with stripes on its edge and a red lamp row.

const half = s => { const shape = new THREE.Shape(); shape.moveTo(0, RAIL + .3); for (let i = 0; i <= 16; i++) { const a = -PI / 2 + PI * i / 16; const x = cos(a) * (BORE + .1), y = sin(a) * (BORE + .1); if (y > RAIL + .3) shape.lineTo(x, y); else if (sin(-PI / 2 + PI * (i + 1) / 16) * (BORE + .1) > RAIL + .3) shape.lineTo(Math.sqrt((BORE + .1) ** 2 - (RAIL + .3) ** 2), RAIL + .3); } shape.closePath(); const g = new THREE.ExtrudeGeometry(shape, { depth: .9, bevelEnabled: false }).translate(0, 0, -.45); return s < 0 ? g.rotateY(PI) : g; };
const leaf = (HUE, s) => n => {
  n.add(half(s), { color: 0x9aa0a4, kind: 2, gloss: .5 });
  for (const f of [-1, 1]) {
    n.box(s * .75, RAIL + .4, f * .5, 1.3, 8.2, .12, { color: HUE.hazard, kind: 7, glow: .3 });
    n.box(s * 3.2, 3.2, f * .52, 2.6, .34, .16, { color: HUE.red, glow: 2.2 });
    for (const h of [-1.2, 1]) n.box(s * 3.4, h, f * .52, 3.4, .3, .2, { color: 0x5b6165, gloss: .6 }).box(s * 4.6, h - .5, f * .54, .5, 1.3, .3, { color: 0x3c4043, gloss: .6 });
  }
};

// ---------- cells ----------

// A mesh along all the rides is cut into cells of size meters in plan, so that only the cells in view draw. The cells
// share the mesh's vertices. Each keeps its sphere in reach.

const cellOf = (x, z, d) => `${floor(x / d)},${floor(z / d)}`;
function cells(mesh, size) {
  const g = mesh.geometry, P = g.attributes.position.array, idx = g.index?.array, n = idx ? idx.length : P.length / 3, lists = new Map(), out = new THREE.Group();
  for (let i = 0; i < n; i += 3) {
    const a = idx ? idx[i] : i, key = cellOf(P[a * 3], P[a * 3 + 2], size);
    if (!lists.has(key)) lists.set(key, []);
    lists.get(key).push(a, idx ? idx[i + 1] : i + 1, idx ? idx[i + 2] : i + 2);
  }
  for (const list of lists.values()) {
    const c = new THREE.BufferGeometry(), lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (const k in g.attributes) c.setAttribute(k, g.attributes[k]);
    c.setIndex(new THREE.BufferAttribute(new Uint32Array(list), 1));
    for (const i of list) for (let k = 0; k < 3; k++) { const x = P[i * 3 + k]; if (x < lo[k]) lo[k] = x; if (x > hi[k]) hi[k] = x; }
    c.boundingSphere = new THREE.Box3(new V(...lo), new V(...hi)).getBoundingSphere(new THREE.Sphere());
    const m = new THREE.Mesh(c, mesh.material);
    Object.assign(m.userData, mesh.userData);
    m.renderOrder = mesh.renderOrder;
    m.userData.reach = c.boundingSphere;
    out.add(m);
  }
  out.name = mesh.name;
  return out;
}

// ---------- one ride ----------

// Adds a ride's shapes to the kit and its glass, rock, hoops and pylons to all, which build() turns into one mesh each.

async function lay(K, ride, path, index, all) {
  const { HUE, P, at, group, quality } = K, low = quality === 'low', { len, closed } = path, { D, keep, glass, posts, taken, below, late, line, primer } = all, { name } = ride;

  // s wraps on a loop and runs on on a line. ahead(a, b) is the way from a to b, below 0 only on a line.

  const wrap = s => (closed ? ((s % len) + len) % len : s), ahead = (a, b) => { const d = wrap(b - a); return closed && len - d < 1e-3 ? 0 : d; }, signed = (a, b) => { const d = ahead(a, b); return closed && d > len / 2 ? d - len : d; }, apart = (a, b) => abs(signed(a, b)), has = (s0, n, s) => { const d = ahead(s0, s); return d >= 0 && d < n; };

  // A point of the ride with r, the level unit vector to the right of travel.

  // Platforms, walls and the bore ask for the same points, so spot() keeps them.

  const met = new Map();
  const spot = s => { let p = met.get(s); if (!p) met.set(s, p = locate(s)); return { ...p }; };
  const locate = s => { const p = path.sample(s), l = hypot(p.dir[0], p.dir[2]); p.s = s; p.r = [-p.dir[2] / l, p.dir[0] / l]; p.h = p.y - p.ground; return p; };
  const steps = (s0, length, step) => { const n = max(1, round(length / step)); return Array.from({ length: n + 1 }, (_, i) => spot(s0 + length * i / n)); };

  // The parts of a stretch that the gaps { s0, len } leave, as [start, length].

  function split(s0, length, gaps) {
    const cuts = gaps.map(o => [ahead(s0, o.s0), ahead(s0, o.s0) + o.len]).filter(([a]) => a < length).sort((a, b) => a[0] - b[0]), out = [];
    let k = 0;
    for (const [a, b] of cuts) { if (a > k) out.push([s0 + k, a - k]); k = max(k, b); }
    if (length > k) out.push([s0 + k, length - k]);
    return out;
  }

  // ---------- portals ----------

  // From open to deep: the trench starts where the tube meets the dust, the hood stands where the bore's crown is
  // still over the ground, and the ground closes over the bore at the end. into is 1 when the ride goes under there.

  const kept = path.spans.filter(t => !t.shallow);
  if (kept.length < path.spans.length) console.warn(`${name}: ${path.spans.length - kept.length} tunnel(s) too shallow for a portal`);
  // Under Lunacent's floor the land lies lower, so the gap in it runs on to bare, where the bore is under the land too.

  const portals = path.portals.filter(p => kept.some(t => t.s0 === p.s || t.s1 === p.s)).map(p => {
    const { s } = p, { into, open, hood, shut, find } = rampOf(path, p), to = k => s + into * k;
    return { s, x: spot(s).x, z: spot(s).z, into, open: to(open), hood: to(hood), deep: to(shut), bare: to(max(shut, find(-COVER.depth, at.land))), door: to(hood + 9), long: shut - open, k: 0 };
  });

  // A platform needs a level place of its own, so a stop in a portal's trench or behind its doors gets none. Trains pass
  // it, and the ride and the atlas leave it out.

  const stops = path.stops.filter(o => {
    const p = portals.find(p => { const a = spot(p.open), b = p.long + 10; return p.into > 0 ? has(a.s - SPAN / 2, b + SPAN, o.s) : has(a.s - b - SPAN / 2, b + SPAN, o.s); });
    if (p) console.warn(`${name}: the stop "${o.name}" is too close to a portal for a platform`);
    return !p;
  });
  path = { ...path, stops };
  const [from, to] = trackEnds(path);

  // A line may start or end underground, with no portal there.

  const spans = kept.map(({ s0, s1 }) => {
    const a = portals.find(p => p.into > 0 && apart(p.s, s0) < 1), b = portals.find(p => p.into < 0 && apart(p.s, s1) < 1), start = a ? wrap(a.hood) : from;
    return { a, b, s0: start, length: ahead(start, b ? b.hood : to) };
  });
  const depth = s => { for (const t of spans) if (has(t.s0, t.length, s)) return { t, k: ahead(t.s0, s) }; return null; };

  // ---------- the stops ----------

  // A stop that hangs in the Cinch's bowl is part of that hint, which builds its deck and hands back its gates.

  const hung = crossing(at)?.all.find(c => c.ride === ride.id)?.deck;
  const stands = stops.map(o => ({ ...o, under: !!depth(o.s), hung: !!hung && abs(o.s - hung.s) < 1 }));
  const decks = stands.filter(o => !o.under).map(o => ({ s0: wrap(o.s - SPAN / 2), len: SPAN })), gaps = stands.filter(o => o.under && !o.hung).map(o => ({ ...HALL, s0: wrap(o.s - HALL.len / 2), side: 0, hall: true })), live = [];

  // ---------- the trains ----------

  const clock = timing(path, from, to), fleet = closed ? max(1, min(round(len / (low ? 5200 : 3000)), floor(clock.period / max(clock.room, 1)))) : 1, beat = clock.period / fleet, trains = Array.from({ length: fleet }, (_, k) => (k + .43) * beat + index * 37);

  // The wave of light ahead of each train (tubeGlass in city.js) takes the trains' timetable as meters at full speed.

  const gap = SPEED * beat;
  let wave = null;
  const lead = s => { const w = SPEED * (clock.when(s) - index * 37), lap = SPEED * clock.period; return wave = wave === null ? w : w + round((wave - w) / lap) * lap; };

  // ---------- above ground: tube, guideway, pylons ----------

  const airs = [];
  if (closed) spans.forEach((t, i) => { const s0 = wrap(t.b.hood); airs.push({ s0, length: ahead(s0, spans[(i + 1) % spans.length].a.hood) || len }); });
  else { let k = from; for (const t of spans) { if (t.s0 > k) airs.push({ s0: k, length: t.s0 - k }); k = t.s0 + t.length; } if (to > k) airs.push({ s0: k, length: to - k }); }
  if (closed && !spans.length) airs.push({ s0: 0, length: len });
  const SEG = low ? 10 : 16;

  // The points of a stretch that the tube and the guideway need: 12 m apart in bends and up to 48 m on straights, where
  // the points left out lie within 6 cm of the line. The wave of light keeps its place within 3 m.

  function sparse(qs) {
    const out = [qs[0]], off = (a, b, i) => { const p = qs[a], q = qs[b], o = qs[i], k = (i - a) / (b - a), m = n => abs(p[n] + (q[n] - p[n]) * k - o[n]); return max(m('x'), m('y'), m('z')) > .06 || (o.w !== undefined && m('w') > 3); };
    for (let a = 0; a < qs.length - 1;) {
      let b = a + 1;
      while (b < qs.length - 1 && b - a < 4) { let bad = false; for (let i = a + 1; i <= b; i++) bad ||= off(a, b + 1, i); if (bad) break; b++; }
      out.push(qs[a = b]);
    }
    return out;
  }
  for (const { s0, length } of airs) {
    const open = split(s0, length, decks).map(([a, n]) => { wave = null; return sparse(steps(a, n, 12).map(q => Object.assign(q, { w: q.s + lead(q.s) }))); });
    for (const qs of open) {
      let base = -1;
      for (const q of qs) {
        const start = glass.pos.length / 3, { w } = q;
        for (let k = 0; k <= SEG; k++) { const a = k / SEG * TAU, c = cos(a), s = sin(a); glass.pos.push(q.x + q.r[0] * c * R, q.y + s * R, q.z + q.r[1] * c * R); glass.nor.push(q.r[0] * c, s, q.r[1] * c); glass.t.push(q.s, k / SEG, 1); glass.w.push(-gap, w); }
        if (base >= 0) for (let k = 0; k < SEG; k++) { const a = base + k, b = start + k; glass.idx.push(a, b, a + 1, a + 1, b, b + 1); }
        base = start;
      }
    }
    await K.rest();
    const all = sparse(steps(s0, length, 12));
    sweep(K, all, beam, { color: 0x878c90, gloss: 0 });
    for (const [u, h] of strips) sweep(K, all, [[u - .07, h], [u + .07, h]], { color: LINE, glow: u ? .7 : .35 });
    for (const qs of open) for (let i = 0; i + 1 < qs.length; i++) { if (i % 60 === 0) await K.rest(); K.bar(off(qs[i], 0, R + .15), off(qs[i + 1], 0, R + .15), .28, { color: LINE, glow: 1.9, px: 1.15, seg: 3, open: true }); }

    // A pylon every 72 m, moved along where a station stands or another line, ride, belt or road passes below. One more
    // carries each end of a line.

    const places = [];
    for (let s = s0 + 30; s < s0 + length - 20; s += 72) places.push([0, 12, -12, 24, -24].map(k => s + k));
    if (!closed) { if (s0 === from) places.push([from + 6]); if (s0 + length === to) places.push([to - 6]); }
    places.forEach((list, i) => {
      const q = list.map(spot).find(q => q.h > 4.4 && !stands.some(o => apart(o.s, q.s) < SPAN / 2 + 4) && !taken(path, q.x, q.z, 13));
      if (!q) return;
      posts.push([q.x, q.ground, q.z, q.h, Math.atan2(...q.r)]);
      if (q.h > 26) { K.lattice(new V(q.x, q.ground - 1, q.z), off(q, 0, -3.6), { w: 7, r: .34, px: .8, color: 0x8d8f8e }); K.beacon(off(q, 0, -5), HUE.amber, { size: 1.4, mode: 'steady' }); }
      if (q.h < 24 && i % 2 === 0) K.pool(q.x, q.z, 46, .26, [.62, .84, 1]);
    });
    await K.rest();
  }
  if (!closed) for (const [s, way] of [[from, -1], [to, 1]]) { const deep = spans.some(t => (way < 0 ? !t.a : !t.b)); buffer(deep ? D : K, spot(s), way, deep); }

  // ---------- the trench and the hood ----------

  for (const p of portals) {
    await K.rest();
    const { into } = p, on = k => spot(p.hood + into * k), run = (a, b, step = 6) => { const s0 = p.hood + into * a, s1 = p.hood + into * b; return steps(min(s0, s1), abs(s1 - s0), step); };
    const cut = abs(p.hood - p.open), cover = abs(p.deep - p.hood), bare = abs(p.bare - p.hood), rim = (h = 0) => (q, u) => at(q.x + q.r[0] * u, q.z + q.r[1] * u) - q.y + h;

    // The gap in the ground, in oriented pieces. The ground takes a limited number of them for the whole colony (HOLES in
    // ground.js), so each piece runs on as far as the bend allows.

    for (let a = -cut; a < bare;) {
      const p = on(a), piece = b => { const q = on(b), l = hypot(q.x - p.x, q.z - p.z), x = (q.x - p.x) / l, z = (q.z - p.z) / l; let lo = 0, hi = 0; for (let k = a; k < b; k += 4) { const o = on(k), d = (o.x - p.x) * -z + (o.z - p.z) * x; lo = min(lo, d); hi = max(hi, d); } return { q, l, x, z, mid: (lo + hi) / 2, bow: (hi - lo) / 2 }; };
      let b = min(bare, a + 12), g = piece(b);
      while (b < bare) { const next = piece(min(bare, b + 4)); if (next.bow > BOW) break; b = min(bare, b + 4); g = next; }
      K.hole((p.x + g.q.x) / 2 - g.z * g.mid, (p.z + g.q.z) / 2 + g.x * g.mid, WIDE + RIM, g.l / 2 + .3, Math.atan2(-g.x, g.z));
      a = b;
    }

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
    K.letters(name.toUpperCase(), { at: word, yaw, size: min(1.3, 24 / name.length), color: 0xdff2ff, mode: 'lit', glow: 2 });
    K.beacon(off(on(4), 0, top + 2.4), HUE.ruby, { size: 2, mode: 'pulse', rate: .4 });
    K.pool(q.x, q.z, 70, .5, [.62, .84, 1]);

    // Where the pressure doors stand (leaf), and the striped rings before and behind them.

    p.home = turned(spot(p.door));
    for (const k of [-.75, .75]) { const ring = new THREE.RingGeometry(BORE - .5, BORE + .05, 40, 1, FOOT, PI - 2 * FOOT); D.add(ring.applyMatrix4(turned(spot(p.door + k))), { color: HUE.hazard, kind: 7, glow: .35 }); }
  }

  // ---------- the hints ----------

  // Each sight underground says which stretch of the bore it replaces. A missing one leaves the bore closed.

  // A stop's hall takes the place of a sight that it would cut into.

  for (const h of path.hints) {
    if (!depth(h.s)) continue;
    const a = { ...h, path, at, bore: BORE };
    let mod;
    try { mod = await import(`../under/${h.kind}.js`); } catch (e) { console.warn(`${name}: no sight "${h.kind}" (${e.message})`); continue; }
    try {
      const open = typeof mod.OPEN === 'function' ? mod.OPEN(a, at) : mod.OPEN;
      if (!open) continue;
      const s0 = wrap(h.s + (open.mid ?? 0) - open.len / 2), right = open.sides === 'left' ? -h.side : h.side;
      if (gaps.some(o => o.hall && (has(s0, open.len, o.s0) || has(o.s0, o.len, s0)))) continue;
      const soon = h.kind === 'harriman', kept = soon ? null : mod.prep?.(K, a), join = api => live.push({ ...api, at: { x: h.x, z: h.z } });
      if (kept === null && !soon) continue;
      let api = !soon;
      if (soon) await below(async () => { api = await mod.default(K, a); if (api) join(api); });
      else for (const o of kept?.stands ?? []) primer.add(o);
      if (api) { gaps.push({ s0, len: open.len, kind: h.kind, side: open.sides === 'both' ? 0 : right, lo: max(FOOT, asin(max(-1, open.lo / BORE))), hi: asin(min(1, open.hi / BORE)), sill: open.lo < WALK, guide: open.guide ?? h.kind !== 'harriman', walk: open.walk ?? h.kind === 'foundations' });
        if (!soon) late.push({ name: h.kind, spans: [{ ride: ride.id, s0, len: open.len }], gap: gaps.at(-1), make: async K => { const api = await mod.default(K, a, kept); return api && (() => join(api)); } });
      }
    } catch (e) { console.error(`${name}: sight "${h.kind}"`, e); }
    await K.rest();
  }

  // ---------- the bore ----------

  // Builds the bore from s0 on: its wall, the lights, pipes and walkways, the guideway and the hoops. D takes the shapes,
  // group the wall and the hoops. A gap in shut gets closed instead, for a sight or a stop that did not build.

  async function dig({ D, group, rest }, s0, length, shut = null) {
    const cut = (skip = () => true) => split(s0, length, gaps.filter(o => o !== shut && skip(o))), inGap = s => gaps.find(o => o !== shut && has(o.s0, o.len, s)), part = shut?.side;
    for (const [s1, n] of cut(o => !o.side)) {
      const sides = gaps.filter(o => o.side && o !== shut && has(s1, n, o.s0)).concat(part ? shut : []), marks = new Set([0, n]);
      for (let k = 4; k < n - 1; k += 4) marks.add(k);

      // Every piece between the same two halls has the same points round its rings, so the pieces meet without a crack.

      const run = spans.flatMap(t => split(t.s0, t.length, gaps.filter(o => !o.side))).find(([a, m]) => has(a, m, s1 + .01)), kin = run ? gaps.filter(o => o.side && has(...run, o.s0)) : sides;
      for (const o of sides) { marks.add(ahead(s1, o.s0)); marks.add(min(n, ahead(s1, o.s0) + o.len)); }
      const ks = [...marks].sort((a, b) => a - b), turns = [...new Set([...Array.from({ length: 25 }, (_, i) => FOOT + (PI - 2 * FOOT) * i / 24), ...kin.flatMap(o => (o.side > 0 ? [o.lo, o.hi] : [PI - o.lo, PI - o.hi]))])].sort((a, b) => a - b);
      const wall = { pos: [], b: [], idx: [] };
      let base = -1;
      for (const [i, k] of ks.entries()) {
        const q = spot(s1 + k), start = wall.pos.length / 3;
        for (const a of turns) { const p = off(q, cos(a) * BORE, sin(a) * BORE); wall.pos.push(p.x, p.y, p.z); wall.b.push(wrap(q.s), a, q.r[0], q.r[1]); }
        if (base >= 0) for (let j = 0; j + 1 < turns.length; j++) {
          const mk = (ks[i - 1] + k) / 2, ma = (turns[j] + turns[j + 1]) / 2;
          const open = sides.find(o => { const d = mk - ahead(s1, o.s0), a = o.side > 0 ? ma : PI - ma; return d > 0 && d < o.len && a > o.lo && a < o.hi; });
          if (part ? open !== shut : open) continue;
          const a = base + j, b = start + j; wall.idx.push(a, b, a + 1, a + 1, b, b + 1);
        }
        base = start;
        if (i % 8 === 7) await rest();
      }
      if (wall.idx.length) group.add(line.rock(wall));
      await rest();

      // The crown light.

      if (part) continue;
      const qs = steps(s1, n, 6);
      sweep(D, qs, [[-.45, 6.3], [-.3, 5.95], [.3, 5.95], [.45, 6.3]], { color: LINE, glow: 1.7 });
      sweep(D, qs, [[-.75, 6.33], [-.55, 5.85], [-.45, 5.85], [-.45, 6.3]], { color: 0x4b5054, gloss: .5 });
      sweep(D, qs, [[.75, 6.33], [.55, 5.85], [.45, 5.85], [.45, 6.3]], { color: 0x4b5054, gloss: .5 });
      await rest();
    }

    // Two pipes with their brackets, and a cable tray.

    const round_ = (u, h, r, n = 6) => Array.from({ length: n + 1 }, (_, i) => [u + cos(i / n * TAU) * r, h + sin(i / n * TAU) * r]);
    for (const [s1, n] of cut()) {
      const qs = steps(s1, n, 6);
      sweep(D, qs, round_(-4.75, 3.7, .32), { color: 0x9c5a34, kind: 2, gloss: .5 });
      await rest();
      sweep(D, qs, round_(-5.25, 2.9, .2), { color: 0x7f8b92, gloss: .6 });
      await rest();
      sweep(D, qs, [[5.6, 2.6], [4.9, 2.5], [4.9, 2.8]], { color: 0x54585a, gloss: .4 });
      sweep(D, qs, round_(5.2, 2.72, .16, 4), { color: 0x23262a });
      await rest();
    }

    // Where the floor ends at an open bridge, a wall closes the space under it.

    if (!shut) for (const o of gaps.filter(o => !o.guide)) for (const s of [o.s0, o.s0 + o.len]) if (abs(signed(s0, s)) < .01 || has(s0, length - .01, s)) {
      const n = 24, low = -PI - FOOT, sill = new THREE.Shape([...Array.from({ length: n + 1 }, (_, i) => { const a = low + (FOOT - low) * i / n; return new THREE.Vector2(cos(a) * BORE, sin(a) * BORE); }), new THREE.Vector2(EDGE, WALK), new THREE.Vector2(EDGE, RAIL), new THREE.Vector2(-EDGE, RAIL), new THREE.Vector2(-EDGE, WALK)]);
      D.add(new THREE.ExtrudeGeometry(sill, { depth: .5, bevelEnabled: false }).translate(0, 0, -.25).applyMatrix4(turned(spot(s))), { color: 0x4b5054, kind: 2, gloss: .3 });
      for (const f of [-1, 1]) for (const u of [-1, 1]) D.add(new THREE.BoxGeometry(BORE * cos(FOOT) - EDGE, .3, .04).translate(u * (EDGE + BORE * cos(FOOT)) / 2, WALK - .2, f * .27).applyMatrix4(turned(spot(s))), { color: HUE.hazard, kind: 7, glow: .35 });
      for (const f of [-1, 1]) D.add(new THREE.BoxGeometry(EDGE * 2, .08, .04).translate(0, RAIL - .1, f * .27).applyMatrix4(turned(spot(s))), { color: HUE.amber, glow: 1.5 });
      await rest();
    }

    // The walkways with their lit edges and a handrail, and the channel for the guideway. Another piece has what a gap in
    // shut never held back.

    if (!shut || !part && !shut.walk) for (const [s1, n] of cut(o => !o.side && !o.walk)) {
      const qs = steps(s1, n, 6);
      sweep(D, qs, [[-EDGE, WALK], [-EDGE, FLOOR + .3], [EDGE, FLOOR + .3], [EDGE, WALK]], { color: 0x4a4844, kind: 3, gloss: 0 });
      for (const s of [-1, 1]) {
        sweep(D, qs, [[s * EDGE, WALK], [s * 6.02, WALK]], { color: 0x8a857b, kind: 2, gloss: .2 });
        sweep(D, qs, [[s * EDGE, WALK + .02], [s * (EDGE + .28), WALK + .02]], { color: HUE.hazard, kind: 7, glow: .3 });
        sweep(D, qs, [[s * (EDGE - .02), WALK - .1], [s * (EDGE - .02), WALK - .25]], { color: HUE.amber, glow: 1.5 });
      }
      await rest();
    }
    if (!shut || !shut.guide) for (const [s1, n] of cut(o => !o.guide)) {
      const qs = steps(s1, n, 6);
      for (let i = 0; i < qs.length - 1; i += 20) { sweep(D, qs.slice(i, i + 21), beam, { color: 0x63686c, gloss: .4 }); await rest(); }
      for (const [u, h] of strips) sweep(D, qs, [[u - .07, h], [u + .07, h]], { color: LINE, glow: u ? .7 : .35 });
      await rest();
    }

    // Hoops stand every 24 m of the loop, a big one every 72 m. Beside a window only the far half stays.

    const sets = new Map();
    for (let s = Math.ceil(s0 / 24 - 1e-6) * 24; s < s0 + length - 1e-6; s += 24) {
      const o = inGap(s), half = o => (o.side > 0 ? 'left' : 'right');
      if (o && !o.side || spans.some(t => [t.a, t.b].some(p => p && apart(p.door, s) < 2))) continue;
      const key = `${round(wrap(s) / 24) % 3 ? 'small' : 'big'} ${part ? (part > 0 ? 'right' : 'left') : o ? half(o) : 'all'}`;
      sets.has(key) ? sets.get(key).push(turned(spot(s))) : sets.set(key, [turned(spot(s))]);
    }
    for (const [key, list] of sets) { group.add(line.hoops(key, list)); await rest(); }
  }

  // The bore's pieces: the mouths now, and lengths that no gap crosses later. Each piece is { s0, len }.

  const mouths = [], chunks = [];
  for (const t of spans) {
    const cuts = new Set([0, t.length]);
    if (t.a) cuts.add(MOUTH);
    if (t.b) cuts.add(t.length - MOUTH);
    for (const o of gaps) if (has(t.s0, t.length, o.s0)) cuts.add(ahead(t.s0, o.s0));
    const ks = [...cuts].sort((a, b) => a - b);
    for (let i = 0; i + 1 < ks.length; i++) {
      const a = ks[i], b = ks[i + 1], n = max(1, Math.ceil((b - a) / CHUNK - .25)), first = t.a && !i || t.b && i === ks.length - 2, o = gaps.find(o => abs(signed(o.s0, t.s0 + a)) < .01), head = o ? min(o.len, b - a) : 0;

      // A gap stays whole, at the start of its piece.

      const at = k => (k ? max(a + head, a + (b - a) * k / n) : a);
      for (let k = 0; k < n; k++) if (at(k + 1) > at(k)) (first ? mouths : chunks).push({ s0: t.s0 + at(k), len: at(k + 1) - at(k) });
    }
  }
  for (const m of mouths) await dig({ D, group: all.bore, rest: K.rest }, m.s0, m.len);
  const chunk = ({ s0, len }, shut = null) => ({ name: 'bore', bore: true, spans: [{ ride: ride.id, s0: wrap(s0), len }], make: async K => { await dig({ D: K.deep(), group: K.group, rest: K.rest }, s0, len, shut); return () => {}; } });
  late.push(...chunks.map(c => chunk(c)));

  // A door that opens for a train shows the surface as far along the bore as a straight line reaches in it.

  for (const p of portals) {
    const a = path.sample(p.door), bow = k => { const b = path.sample(p.door + p.into * k), m = path.sample(p.door + p.into * k / 2); return hypot((a.x + b.x) / 2 - m.x, (a.y + b.y) / 2 - m.y, (a.z + b.z) / 2 - m.z); };
    for (p.sight = 100; p.sight < 1500 && bow(p.sight) < BORE * 2; p.sight += 20);
  }

  const { id, color, music } = ride;
  return {
    ride, path, wrap, signed, spot, depth, portals, live, stands, trains, clock, gaps, fill: o => chunk({ s0: o.s0, len: o.len }, o), gapH: gaps.find(o => o.kind === 'harriman'), has,
    api: { id, name, color, closed, path, lane: -LANE, stops, music: { ...music, key: music?.key ?? `moon-${id}` }, portals: portals.map(p => ({ s: wrap(p.s), hood: wrap(p.hood), door: wrap(p.door), sight: p.sight, into: p.into })) },
  };
}

// ---------- all rides ----------

export default async function build(K) {
  const { HUE, at, group, quality } = K, low = quality === 'low', zero = new M4().makeScale(0, 0, 0), net = network(PLAN, at), paths = ridePaths(PLAN, at, net.all);
  await K.rest();
  const D = K.deep(), keep = new Set([D.group]), glass = { pos: [], nor: [], t: [], w: [], idx: [] }, posts = [], primer = new THREE.Group(), late = [];
  primer.name = 'primer';
  group.add(primer);
  keep.add(primer);

  // Whether another line, ride, belt or road passes within d meters of a point of the ride with this path.

  const ways = [...net.lines, ...net.belts, net.walk, ...net.roads].map(p => ({ p })).concat(paths.flatMap(own => shallows(own).map(p => ({ p, own }))));
  const decks = paths.flatMap(own => own.stops.filter(o => !o.under).map(o => ({ own, x: o.x, z: o.z, dir: own.sample(o.s).dir })));
  const taken = (path, x, z, d) => ways.some(({ p, own }) => own !== path && passes(p, x, z, d)) || decks.some(o => { const [a, , b] = o.dir, dx = x - o.x, dz = z - o.z; return o.own !== path && abs(dx * a + dz * b) < SPAN / 2 + 4 && abs(dz * a - dx * b) < station.WIDE; });

  // The view of the group before and after tells which parts belong underground.

  async function below(make) { const was = new Set(group.children); try { await make(); } finally { for (const o of group.children) if (!was.has(o)) keep.add(o); } }

  // One hoop from angle a to b: a steel rib with a strip of light on its inner face. A big one has a collar and lamps.

  const hoop = (a, b, big) => n => {
    const r = big ? .5 : .3, w = big ? 1.1 : .42, arc = (r0, r1, w, o) => { const s = new THREE.Shape(), m = 14, q = (i, r) => { const t = a + (b - a) * i / m; return [cos(t) * r, sin(t) * r]; }; for (let i = 0; i <= m; i++) s[i ? 'lineTo' : 'moveTo'](...q(i, r1)); for (let i = m; i >= 0; i--) s.lineTo(...q(i, r0)); n.add(new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }).translate(0, 0, -w / 2), o); };
    arc(BORE - r, BORE + .02, w, { color: big ? 0x7e8386 : 0x5a5f63, kind: 2, gloss: .5 });
    arc(BORE - r - .06, BORE - r + .02, w * .45, { color: LINE, glow: big ? 1.9 : 1.1 });
    if (big) for (const s of [-1, 1]) if (s > 0 ? a < .1 : b > PI - .1) n.box(s * 5.5, -.6, 0, .5, 1.5, .9, { color: 0xc33b2a, gloss: .4 }).box(s * 5.2, -.1, 0, .1, .5, .5, { color: HUE.white, glow: 2 });
  };
  // Every length of the bore shares the rock's material and the hoops' shapes. A hoop's key names its size and which part of
  // the ring stands. In a hoop's own frame x points to the left of travel.

  const ARC = { all: [FOOT, PI - FOOT], right: [PI / 2, PI - FOOT], left: [FOOT, PI / 2] }, rings = new Map();
  let rockMat = null;
  const line = {
    hoops(key, list) {
      const [size, side] = key.split(' ');
      if (!rings.has(key)) { const o = K.copies(hoop(...ARC[side], size === 'big'), [zero], { deep: true }); group.remove(o); rings.set(key, o); }
      const m = new THREE.InstancedMesh(rings.get(key).geometry, rings.get(key).material, list.length);
      list.forEach((q, i) => m.setMatrixAt(i, q));
      K.whiten(m).computeBoundingSphere();
      m.userData.noShadow = true;
      return line.reach(m, m.boundingSphere);
    },

    // The rock: layers of gray dust, tan breccia and dark basalt that lie level while the bore cuts down through them,
    // drill grooves, and the light of the hoops, the crown strip and the car's own lamps.

    rock({ pos, b, idx }) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('aB', new THREE.Float32BufferAttribute(b, 4));
      g.setIndex(idx);
      g.computeBoundingSphere();
      rockMat ??= new THREE.ShaderMaterial({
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
    
            float d = abs(fract(s / 24. + .5) - .5) * 24., D = abs(fract(s / 72. + .5) - .5) * 72.;
            float hoop = exp(-d / 1.3) * .85 + .1, big = exp(-D / 4.) * 1.5, up = max(sin(a), 0.);
            vec3 light = vec3(.55, .8, 1.) * (hoop + big) + vec3(.6, .82, 1.) * (.05 + .6 * up * up * up) + vec3(1., .7, .42) * .55 * exp(-max(sin(a) + .36, 0.) * 5.);
            vec3 to = cameraPosition - vP; float far = length(to);
            light += vec3(1., .93, .8) * uHead * 1.5 * exp(-far / 26.) * smoothstep(3., 14., far);
            gl_FragColor = vec4(col * light * .5, 1.);
          }`,
      });
      const m = new THREE.Mesh(g, rockMat);
      m.userData.noShadow = true;
      return line.reach(m, g.boundingSphere);
    },
    reach(m, ball) { m.userData.reach = ball; return m; },
  };

  // The hoops' shapes and the stand-ins for the underground stops link their programs now.

  for (const side of ['all', 'left', 'right']) for (const size of ['small', 'big']) { line.hoops(`${size} ${side}`, [zero]); await K.rest(); }
  if (paths.some(p => p.stops.some(o => p.sample(o.s).under))) for (const o of room(K, { ...paths[0].stops[0], ...paths[0].sample(paths[0].stops[0].s), path: paths[0] }, { side: 1, lights: Array(8).fill({ at: [0, 0, 0], c: [0, 0, 0], r: 1 }), amb: [[0, 0, 0], [0, 0, 0]], haze: [0, 0, 0], thick: 0 }).stands) primer.add(o);

  // The parts of the bore, each with the sphere that holds it. Those of the mouths hang in tunnel.

  const bore = [], tunnel = new THREE.Group(), rides = [];
  tunnel.name = 'bore';
  group.add(tunnel);
  keep.add(tunnel);
  for (const [i, ride] of ridesOf(PLAN).entries()) rides.push(await lay(K, ride, paths[i], i, { D, keep, glass, posts, taken, below, late, line, primer, bore: tunnel }));
  bore.push(...tunnel.children);

  // ---------- the stations ----------

  // The stops of an interchange share one model. Its doors() takes the stop's index first, and below lists its groups
  // underground. Any other stop gets a station of its own.

  // A model that lies underground whole builds later.

  const halls = [], placed = new Set(), frame = (L, o) => ({ ...L.spot(o.s), name: o.name, under: o.under, rideName: L.ride.name, rideColor: L.ride.color, path: L.path, at, bore: BORE, glass });
  async function stand(list, make) {
    const under = list.some(({ o }) => o.under), was = new Set(group.children);
    if (list.every(({ o }) => o.under)) {
      for (const { o } of list) placed.add(o);
      late.push({ name: 'stop', spans: list.map(({ L, o }) => ({ ride: L.ride.id, s0: L.wrap(o.s - HALL.len / 2), len: HALL.len })), gap: list.map(({ L, o }) => [L, L.gaps.find(g => g.hall && L.has(g.s0, g.len, o.s))]), make: async K => {
        const api = await make(K);
        return api && (() => halls.push({ api, under, stops: list.map(({ L, o }, i) => ({ L, s: o.s, doors: (...a) => (list.length > 1 ? api.doors?.(i, ...a) : api.doors?.(...a)) })) }));
      } });
      return;
    }
    try {
      const api = await make(K);
      if (api) halls.push({ api, under, stops: list.map(({ L, o }, i) => ({ L, s: o.s, doors: (...a) => (list.length > 1 ? api.doors?.(i, ...a) : api.doors?.(...a)) })) });
      if (under) for (const o of api?.below ?? group.children.filter(o => !was.has(o))) keep.add(o);
      for (const { o } of list) placed.add(o);
    } catch (e) { console.error(`${list[0].L.ride.name}: the stop "${list[0].o.name}"`, e); }
    await K.rest();
  }
  if (station.interchange) for (const { kind, stops } of interchanges(rides.map(L => L.path))) {
    const list = stops.map(({ ride, s }) => ({ L: rides[ride], o: rides[ride].stands.find(o => o.s === s) }));
    if (list.some(({ o }) => o.hung)) continue;
    await stand(list, K => station.interchange(K, { kind, stops: list.map(({ L, o }) => frame(L, o)) }));
  }

  // The deck of a stop that hangs in the Cinch's bowl comes with the hint, later, and so do its gates.

  for (const L of rides) for (const o of L.stands) if (o.hung) halls.push({ api: {}, under: true, stops: [{ L, s: o.s, doors: (...a) => L.live.find(l => l.doors)?.doors(...a) }] });

  // A stop in Starport Kaguya's terminal stands on the concourse, under the dome's own air, so it needs no roof.

  const indoors = (o, L) => { const q = o.under ? null : concourse(at, SITES, o.x, o.z); return q === null || L.spot(o.s).y < q ? null : Object.create(K, { at: { value: Object.assign((x, z) => concourse(at, SITES, x, z) ?? at(x, z), { land: at }) } }); };
  for (const L of rides) for (const o of L.stands) if (!o.hung && !placed.has(o)) await stand([{ L, o }], K => { const hall = indoors(o, L); return hall ? station.default(hall, { ...frame(L, o), roofless: true }) : station.default(K, frame(L, o)); });

  const g = new THREE.BufferGeometry();
  for (const [name, list, size] of [['position', glass.pos, 3], ['normal', glass.nor, 3], ['aT', glass.t, 3], ['aW', glass.w, 2]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
  g.setIndex(glass.idx);
  const tube = new THREE.Mesh(g, tubeGlass(K, SPEED, .12));
  tube.renderOrder = 2;
  tube.userData.noShadow = true;
  group.add(tube);
  const q4 = new THREE.Quaternion();
  if (posts.length) K.copies(pylon, posts.map(([x, y, z, h, yaw]) => new M4().compose(new V(x, y, z), q4.setFromEuler(new THREE.Euler(0, yaw - PI / 2, 0)), new V(1, h - 3.2, 1))));

  // ---------- the trains ----------

  // Each has a set of cars above ground and one below, because the two take their light in different ways. Cars below
  // ground draw only where the bore does, or less than SEEN meters away.

  const trains = rides.flatMap(L => L.trains.map(phase => ({ L, phase }))), n0 = trains.length, portals = rides.flatMap(L => L.portals), many = (fill, n, deep) => { const m = K.copies(fill, Array.from({ length: n }, () => zero), { moving: true, deep }); m.frustumCulled = false; keep.add(m); return m; };
  const sets = [false, true].map(deep => ({ car: many(car, (n0 + 1) * (CARS - 2), deep), head: many(head, n0 + 1, deep), tail: many(tail, n0 + 1, deep) }));
  const leaves = [-1, 1].map(s => ({ s, m: many(leaf(HUE, s), portals.length, true) }));
  const SEEN = 1500;

  // How far a door is open for a car q meters before it, on its way there. A train is long, so its tail counts too. A
  // line's shuttle comes from both sides, so its doors go by the distance to its nearest end alone.

  const parts = (q, long) => (q > 0 ? ease(sat((OPENS - q) / (OPENS / 2))) : 1 - ease(sat((-q - long - SHUTS[0]) / (SHUTS[1] - SHUTS[0]))));
  const door = (L, p, c) => { const q = L.signed(p.door, c); return L.path.closed ? parts(q - MID, CARS * GAP) : ease(sat((OPENS + MID - abs(q)) / (OPENS / 2))); };

  // ---------- where the camera is ----------

  // The camera counts as in a tube within TIGHT meters of its center. Close to Harriman's open cutaway a visitor may fly
  // there too, so that stretch counts only for a camera that came along the bore. eye holds the nearest ride L.

  const TIGHT = 7.5, eye = { L: null, s: 0, d: 1e9, in: null };
  let was = false;
  function look(cam) {
    const c = cam.position;
    eye.d = 1e9;
    for (const L of rides) { const p = L.path.near(c.x, c.z), d = hypot(p.dist, p.y - c.y); if (d < eye.d) { eye.d = d; eye.s = p.s; eye.L = L; } }
    eye.in = eye.d < TIGHT ? eye.L.depth(eye.s) : null;
    return eye;
  }
  function inside(cam) {
    const { in: d, s, L } = look(cam);
    const clear = p => { if (!p) return true; const q = p.into * L.signed(p.door, s); return q > (p.into > 0 ? 95 : OPENS + 12) && !(p.train > 0 && q < p.sight); };
    const open = K.cut?.a.w > 0 && L?.gapH && L.has(L.gapH.s0, L.gapH.len, s) && !was;
    return was = !!d && !open && clear(d.t.a) && clear(d.t.b);
  }

  // The bore draws only for a camera inside, near a portal, or over a sight that is open to the sky.

  const near = (c, list, far) => c.y < far && list.some(q => hypot(q.x - c.x, q.z - c.z) < far), sights = () => rides.flatMap(L => L.live);

  // The trains draw at no size in the first frames, so the first real one finds its shapes on the GPU.

  const m = new M4(), shift = new M4(), first = (rides.find(L => L.api.id === 'loop') ?? rides[0])?.api;

  // While a piece within 600 m of a door is still to come, a black disc closes the end of the mouth behind the door, since
  // the ground shows no rock there. The trains run through it.

  const bare = (L, p) => late.some(({ spans }) => spans.some(o => o.ride === L.ride.id && abs(L.signed(p.door, o.s0 + o.len / 2)) < o.len / 2 + 600));
  const ends = rides.flatMap(L => L.portals.map(p => ({ L, p, home: turned(L.spot(p.hood + p.into * (MOUTH - .1))) })));
  const black = many(n => n.add(new THREE.CircleGeometry(BORE + .05, 40), { color: 0x000000 }), ends.length, true);
  let raised = 0, warm = 3, hidden = false, guest = null;

  // The guideways and stations above ground draw whole from over HIGH meters, where most of them are in view, and in
  // cells of PLOT meters from lower down. land holds [whole, cells].

  const HIGH = 1500, PLOT = 8000, land = [];

  // The pieces come in the order in which the train meets them, ride by ride.

  const turnOf = p => rides.findIndex(L => L.ride.id === p.spans[0].ride) * 1e6 + p.spans[0].s0;
  late.sort((a, b) => turnOf(a) - turnOf(b));

  // The stops in Starport Kaguya's terminal, for its shuttles (calls()). A rider's own train counts in place of the ride's others.

  const inPort = rides.flatMap(L => L.path.stops.filter(o => !o.under && concourse(at, SITES, o.x, o.z) !== null).map(o => ({ L, o, dir: L.path.sample(o.s).dir }))), past = (v, n) => ((v % n) + n) % n;
  let aboard = null;
  return {
    path: first?.path, lane: first?.lane, portals: first?.portals, inside, rides: rides.map(L => L.api), ride: id => rides.find(L => L.api.id === id)?.api,
    get riding() { return eye.d < TIGHT; },
    guest(o) { const L = o && rides.find(L => L.api.id === o.id); guest = L ? { L, c: o.s - o.dir * MID, way: o.dir, open: o.open, s: o.s, u: -LANE } : null; },
    late,

    // Builds one piece in a kit of its own. seat(group) puts its meshes on the graphics card before it shows. If a sight or
    // a stop fails, plain bore closes its gap.

    async raise(piece, rest = () => {}, seat = () => {}) {
      const n = K.again(900 + raised++, rest);
      let join = null;
      try {
        join = await piece.make(n);
        if (join) {
          const { group: g, waits } = await n.finish({ far: false });
          await Promise.all(waits);
          g.name = piece.name;
          g.traverse(o => { o.userData.noShadow = true; });
          if (piece.bore) g.traverse(o => { if (o.geometry) bore.push(line.reach(o, o.boundingSphere ?? o.geometry.boundingSphere)); });
          await seat(g);
          join();
          group.add(g);
          keep.add(g);
        }
      } catch (e) { console.error(`${piece.spans[0].ride}: ${piece.name}`, e); join = null; }
      if (!join && piece.gap) late.push(...(piece.name === 'stop' ? piece.gap : [[rides.find(L => L.ride.id === piece.spans[0].ride), piece.gap]]).filter(([, o]) => o).map(([L, o]) => L.fill(o)));
      late.splice(late.indexOf(piece), 1);
      if (!late.length) group.remove(primer);
    },

    // The ride with the visitor on board, or null: { id, cuts, times(stop, way) }. times gives the seconds since its train last
    // came to a stand at a stop on its way 1 or -1, and until it does again. cuts counts the jumps of its clock.

    aboard(o) { aboard = o; },

    // The trains' arrivals at the terminal at t: [{ x, z, dir, ago, to, cuts }], one for each stop and way, dir the way in x and z.

    calls: t => inPort.flatMap(({ L, o, dir: [x, , z] }) => [1, -1].flatMap(way => {
      const own = aboard?.id === L.api.id, at = own ? null : L.clock.arrives?.(o.s, way) ?? null, n = L.clock.period;
      const times = own ? aboard.times(o, way) : at === null ? null : [min(...L.trains.map(p => past(t + p - at, n))), min(...L.trains.map(p => n - past(t + p - at, n)))];
      return times ? [{ x: o.x, z: o.z, dir: [x * way, z * way], ago: times[0], to: times[1], cuts: own ? aboard.cuts : -1 }] : [];
    })),
    packed() {
      const big = o => o.isMesh && !o.isInstancedMesh && o.geometry.attributes.position.count > 20000;
      for (const o of group.children.filter(o => big(o) && o.material === K.mat)) { const g = cells(o, PLOT); group.add(g); land.push([o, g]); }
    },
    under(on) { hidden = on; for (const o of group.children) if (!keep.has(o)) o.visible = !on; },
    update(t, dt, cam) {
      const c = cam.position, { in: d, s, d: away, L: mine } = look(cam), close = d || near(c, portals, 900) || K.cut?.a.w > 0 && near(c, sights().map(l => l.at), 1200);
      D.group.visible = !!close;
      for (const o of bore) { const { center, radius } = o.userData.reach; o.visible = !!close && center.distanceTo(c) < radius + SEEN; }
      if (rockMat) rockMat.uniforms.uHead.value = d ? 1 : 0;
      for (const [whole, cut] of land) { whole.visible = !hidden && c.y >= HIGH; cut.visible = !hidden && c.y < HIGH; }
      for (const o of trains) Object.assign(o, o.L.clock.place(t + o.phase));

      for (const L of rides) for (const p of L.portals) {
        p.train = 0;
        for (const o of trains) if (o.L === L) p.train = max(p.train, door(L, p, o.c));
        p.k = max(p.train, away < TIGHT && mine === L ? parts(L.signed(s, p.door), 10) : 0);
      }
      for (const { m: o, s } of leaves) { portals.forEach((p, i) => o.setMatrixAt(i, m.copy(p.home).multiply(shift.makeTranslation(s * p.k * 6.5, 0, 0)))); o.instanceMatrix.needsUpdate = true; }
      if (black.visible) { black.visible = late.length > 0; ends.forEach(({ L, p, home }, i) => black.setMatrixAt(i, bare(L, p) ? home : zero)); black.instanceMatrix.needsUpdate = true; }
      if (warm-- > 0) return;
      for (const F of sets) F.car.count = F.head.count = F.tail.count = 0;
      for (const { L, c: mid, way, u = LANE } of guest ? [...trains, guest] : trains) {
        for (let i = 0; i < CARS; i++) {
          const q = L.spot(mid + way * (MID - i * GAP)), deep = L.depth(q.s) ? 1 : 0;
          m.copy(turned(q, u, -.6, way));
          const F = sets[deep], o = !i ? F.head : i === CARS - 1 ? F.tail : F.car;
          if (deep ? !close && hypot(q.x - c.x, q.y - c.y, q.z - c.z) > SEEN : hidden) continue;
          o.setMatrixAt(o.count++, m);
        }
      }
      for (const S of sets) for (const o of [S.car, S.head, S.tail]) o.instanceMatrix.needsUpdate = true;
      for (const h of sights()) h.update?.(t, dt, cam);

      // The gates of a lane open with the doors of the train behind them. The train a rider waits for stands with its
      // first car at the stop, so only the gates from its first door to its last open.

      for (const { api, stops, under } of halls) {
        if (hidden && !under) continue;
        for (const { L, s, doors } of stops) {
          const h = guest?.L === L ? L.signed(s, guest.s) : 1e9;
          if (abs(h) < 6) { const a = h + guest.way * DOORS[0], b = h - guest.way * (2 * MID + DOORS[0]); doors(-1, guest.open, min(a, b) - .5, max(a, b) + .5); } else doors(-1, 0);
          doors(1, trains.reduce((k, o) => (o.L === L && abs(L.signed(s, o.c)) < 1 ? max(k, o.open) : k), 0));
        }
        api.update?.(t, dt, cam);
      }
    },
  };
}
