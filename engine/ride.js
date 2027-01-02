// Maglev ride: district stations on the loop and the lines, and a train the camera rides on.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { S } from './state.js';
import { SETTING } from './setting.js';
import { CENTRE, CENTRE_R, CITY, hash, lerp, rng, sdPoly, slugOf, smooth } from './core.js';
import { NEAR, camera, controls, labels, renderer, scene } from './render.js';
import { FOOTPRINTS, GHOSTS, HALL, PILLARS, ROUTES, decksNear, onFootprint, STATIONS, STATION_LEN, TRAFFIC, cab, carriage, clearGhosts, ghostCar, routeU, sweep, uploadTrains } from './transport.js';
import { groundAt, softAt } from './relief.js';
import { TUNNELS } from './generator.js';
import { GLOWS, beam, glow, glows, prop, puff, put, textSign } from './instances.js';
import { rideSound, stopSound } from './ridesound.js';
import { audio, musicOn, tune } from './music.js';
import { PATHS, REVIEW } from './paths.js';
import { FADE, dissolver } from './dissolve.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const districtAt = (x, z) => CITY.districts.find(d => sdPoly(x, z, d.poly) > 0);
const short = d => d?.name.replace(/\s+District$/i, '');

// The loop route takes the pack's loop name. A line takes the name of the district at its far end, a ring the
// district it circles. A centre spur takes the pack's name for it, in city.json's spur order. A route that
// already has a name keeps it.

const MAGLEV = SETTING.transport.maglev;
const districtOf = R => short(districtAt(R.curve.getPointAt(1).x, R.curve.getPointAt(1).z)) ?? 'Outer';
export const routeName = R => R.name ?? (R.loop ? MAGLEV.loopName : R.root ? MAGLEV.spurNames[ROUTES.indexOf(R) - 1]
  : `${districtOf(R)} ${R.closed ? 'Loop' : 'Line'}`);
for (const R of ROUTES) { R.name = routeName(R); R.stops = STATIONS.filter(st => st.route === R).sort((a, b) => a.s - b.s); }

// A ring that stops at the centre station lists its stops from there.

for (const R of ROUTES) {
  const i = R.closed ? R.stops.findIndex(st => st.name === MAGLEV.centreStation.name) : -1;
  if (i > 0) R.stops.push(...R.stops.splice(0, i));
}

// ---------- stations ----------
// Each station builds in a frame on the track: z runs along the line, x across it, y from the deck top.
// Platforms run from x 3.4 to 9.4 on both sides, 64 m long, with their floor at the train's floor (y 1).

const HALF = STATION_LEN / 2, SIDES = [-1, 1];

// A unit is one build in one frame: a station, a shared double-track kit or an interchange tower. Its band holds
// samples of every route but its own, in its frame, each with the cosine of its heading to the frame's z. A piece
// that reaches within 6 m of such a deck and 5 m above or below it is left out. A long piece along the line splits
// in halves down to 4 m, and a pillar splits in height down to 2 m, and each keeps the parts that clear.
// UNITS keeps each unit's frame and the boxes it laid, frame-local with y from the deck top. A lollipop counts
// as its own track only on the stretch its stations stand on, the stem or the balloon. So a station by the
// switch keeps clear of the other stretch.

export const UNITS = [];
let y0 = 0, gap = 0, unit = null;
const wayOf = (R, s) => s <= R.balloon.loopFrom ? 0 : 1;
function band(own, at) {
  const { tx, tz, c, s } = S.FRAME, out = [];
  for (const R of ROUTES) if (!own.includes(R) || R.balloon) {
    const P = R.path, n = P.length, mine = own.includes(R) ? at.filter(st => st.route === R).map(st => wayOf(R, st.s)) : [];
    for (let i = 0; i < (P.closed ? n : n - 1); i++) {
      const a = P[i], b = P[(i + 1) % n], L = Math.hypot(b.x - a.x, b.z - a.z), k = Math.ceil(L / 2);
      if (Math.hypot(a.x - tx, a.z - tz) > 140) continue;
      if (mine.length && mine.includes(i < R.balloon.m ? 0 : 1)) continue;
      const h = Math.abs(((b.x - a.x) * s + (b.z - a.z) * c) / (L || 1));
      for (let j = 0; j <= k; j++) {
        const X = a.x + (b.x - a.x) * j / k - tx, Z = a.z + (b.z - a.z) * j / k - tz;
        out.push([X * c - Z * s, a.y + (b.y - a.y) * j / k - y0, X * s + Z * c, h]);
      }
    }
  }
  return out;
}
const hits = (B, [x0, x1, b0, b1, z0, z1]) => B.some(([x, y, z]) =>
  Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1)) < 6 && b1 > y - 5 && b0 < y + 5);
function begin(kind, name, own, f, at) {
  S.FRAME = { cx: 0, cz: 0, ...f };
  y0 = f.y0;
  unit = { kind, name, own, f, parts: [], band: band(own, at) };
  UNITS.push(unit);
}
function end() { delete unit.band; unit = null; gap = 0; S.FRAME = null; }
function piece(x, y, z, sx, sy, sz, ry, draw, cut = '') {
  const c = Math.abs(Math.cos(ry)), s = Math.abs(Math.sin(ry)), hx = (c * sx + s * sz) / 2, hz = (s * sx + c * sz) / 2;
  const b = [x - hx, x + hx, y - sy / 2, y + sy / 2, z - hz, z + hz];
  if (!hits(unit.band, b)) { unit.parts.push(b); return draw(y, z, sy, sz); }
  if (cut === 'z' && sz > 4 && !ry) for (const d of [-1, 1]) piece(x, y, z + d * sz / 4, sx, sy, sz / 2, 0, draw, cut);
  if (cut === 'y' && sy > 2) for (const d of [-1, 1]) piece(x, y + d * sy / 4, z, sx, sy / 2, sz, ry, draw, cut);
  return -1;
}

// A shared kit builds on the midline of double track. gap moves each piece out by half the track spacing, so a
// side's pieces land on that track's outer platform, and a piece across the middle widens to span both tracks.

const out = x => x + Math.sign(x) * gap;
const wide = (x, sx) => Math.abs(x) < sx / 2 ? [x, sx + 2 * gap] : [out(x), sx];
const A = {
  box: (x, y, z, sx, sy, sz, rgb, ry = 0, rx = 0) => { [x, sx] = wide(x, sx); return piece(x, y, z, sx, sy, sz, ry, (y, z, sy, sz) => prop('box', x, y0 + y, z, sx, sy, sz, rgb, ry, rx), rx ? '' : 'z'); },
  cyl: (x, y, z, d, h, rgb, rx = 0) => { x = out(x); return rx ? piece(x, y, z, d, d, h, 0, (y, z, _, h) => prop('cyl', x, y0 + y, z, d, h, d, rgb, 0, rx), 'z')
    : piece(x, y, z, d, h, d, 0, (y, _, h) => prop('cyl', x, y0 + y, z, d, h, d, rgb, 0, rx), 'y'); },
  cone: (x, y, z, d, h, rgb) => { x = out(x); return piece(x, y, z, d, h, d, 0, () => prop('cone', x, y0 + y, z, d, h, d, rgb)); },
  glw: (x, y, z, sx, sy, sz, rgb, ry = 0) => { [x, sx] = wide(x, sx); return piece(x, y, z, sx, sy, sz, ry, (y, z, sy, sz) => glow(x, y0 + y, z, sx, sy, sz, rgb, ry), 'z'); },
  ball: (x, y, z, d, rgb) => { x = out(x); return piece(x, y, z, d, d, d, 0, () => put(GLOWS.sphere, x, y0 + y, z, d, d, d, 0, 0, rgb)); },
  beam: (a, b, t, rgb, kind) => {
    const [ax, ay, az] = a, [bx, by, bz] = b, p = [out(ax), ay, az], q = [out(bx), by, bz];
    return piece((p[0] + q[0]) / 2, (ay + by) / 2, (az + bz) / 2, Math.abs(q[0] - p[0]) + t, Math.abs(by - ay) + t, Math.abs(bz - az) + t, 0,
      () => beam([p[0], y0 + ay, az], [q[0], y0 + by, bz], t, rgb, kind));
  },
  text: (t, x, y, z, w, rgb, ry) => { x = out(x); return piece(x, y, z, w, w / 4, .1, ry, () => textSign(t, x, y0 + y, z, w, w / 4, ry, rgb)); },
  puff: (x, y, z, r) => { x = out(x); return piece(x, y, z, 2 * r, 2 * r, 2 * r, 0, () => puff(x, y0 + y, z, r, [.16, .16, .17])); },
  blink: (x, y, z, s, rgb) => { x = out(x); return piece(x, y, z, s, s, s, 0, () => S.flicker.push([glows, glow(x, y0 + y, z, s, s, s, rgb), rgb, Math.random() * 10, true])); },
  ring: (x, y, z, s, rx, rgb) => { s += 2 * gap; return piece(x, y, z, s, s, .1, 0, () => put(GLOWS.ring, x, y0 + y, z, s, s, s, 0, rx, rgb)); },
};
const along = (step, fn, from = -HALF + step / 2, to = HALF) => { for (let z = from; z < to; z += step) fn(z); };

// The pack's station kits dress the bare platforms, one kit per district. A district without one takes the
// pack's default kit. The pack's interchange kit draws the tower at a crossing.

const KITS = MAGLEV.stations?.(A, { HALF, LEN: STATION_LEN, SIDES, along }) ?? {};
const kitOf = st => KITS[st.id] ?? KITS[MAGLEV.defaultStation];

// Boards at the back of each platform carry the station name, facing the track below the rider's eye line.

function nameBoards(name, rgb, board, sides) {
  for (const s of sides) for (const z of [-16, 16]) {
    A.box(s * 9.15, 3, z, .15, 1.9, 7.6, board);
    A.text(name.toUpperCase(), s * 9.05, 3, z, 7, rgb, -s * Math.PI / 2);
  }
}

// A station's frame sits on its track: z along the line, x across it, y from the deck top.

const frameOf = st => {
  const R = st.route, p = R.curve.getPointAt(st.u), t = R.curve.getTangentAt(st.u), a = Math.atan2(t.x, t.z);
  return { tx: p.x, tz: p.z, a, c: Math.cos(a), s: Math.sin(a), y0: p.y };
};
const toLocal = (f, x, z) => { const X = x - f.tx, Z = z - f.tz; return [X * f.c - Z * f.s, X * f.s + Z * f.c]; };
const toWorld = (f, x, z) => [f.tx + x * f.c + z * f.s, f.tz - x * f.s + z * f.c];

// A platform side keeps its strip, x 3.4 to 9.4 and 4 m of headroom, clear of every other route's band. It also
// drops where another route runs over or under the strip for 8 m or more within 20° of its heading, from 15 m
// under the deck to 15 m over it. So double track drops its middle platforms on one level or two, and a
// crossing deck 10 m above or below leaves both sides.

const strip = s => [s > 0 ? 3.4 : -9.4, s > 0 ? 9.4 : -3.4, -.6, 4, -HALF, HALF];
const COS20 = Math.cos(Math.PI / 9);
const faces = s => {
  const [x0, x1, , , z0] = strip(s), bins = new Set();
  for (const [x, y, z, h] of unit.band) if (h > COS20 && x > x0 && x < x1 && z > z0 && z < -z0 && Math.abs(y) < 15) bins.add(Math.floor((z - z0) / 4));
  return bins.size >= 2;
};
const toStrip = (st, x, z) => {
  const [lx, lz] = toLocal(st.f, x, z);
  return Math.min(...SIDES.filter((s, k) => st.sides[k]).map(s => {
    const [x0, x1, , , z0, z1] = strip(s);
    return Math.hypot(Math.max(x0 - lx, 0, lx - x1), Math.max(z0 - lz, 0, lz - z1));
  }));
};

// Whether box b, in frame f, meets any piece of unit u. The box turns into u's frame as the box round its corners.

function meets(u, f, [x0, x1, b0, b1, z0, z1]) {
  const P = [[x0, z0], [x0, z1], [x1, z0], [x1, z1]].map(([x, z]) => toLocal(u.f, ...toWorld(f, x, z)));
  const X0 = Math.min(...P.map(p => p[0])), X1 = Math.max(...P.map(p => p[0])), Z0 = Math.min(...P.map(p => p[1])), Z1 = Math.max(...P.map(p => p[1]));
  const dy = f.y0 - u.f.y0;
  return u.parts.some(([a0, a1, c0, c1, e0, e1]) => a0 < X1 && a1 > X0 && e0 < Z1 && e1 > Z0 && c0 < b1 + dy && c1 > b0 + dy);
}

// A crossing pair gets a tower beside both platforms, from the ground to 5 m over the upper deck, clear of every
// route's band and of both stations' pieces. It stands where the walks from it to the two platforms are shortest,
// and a walk runs to each. The unit keeps the tower's box in tower.

function interchange(lo, up, K) {
  begin('interchange', lo.name, [], lo.f, []);
  const all = unit.band, dh = up.f.y0 - lo.f.y0;
  let best = null;
  for (let x = -30; x <= 30; x++) for (let z = -HALF; z <= HALF; z++) {
    const [wx, wz] = toWorld(lo.f, x, z), dl = toStrip(lo, wx, wz), du = toStrip(up, wx, wz);
    const box = [x - 2.5, x + 2.5, -y0, dh + 5, z - 2.5, z + 2.5];
    if (dl < 2.5 || du < 2.5 || hits(all, box) || [lo, up].some(st => meets(st.unit, lo.f, box))) continue;
    const k = dl + du + Math.hypot(x, z) * .01;
    if (!best || k < best.k) best = { k, x, z };
  }
  unit.own = [lo.route, up.route];
  unit.band = band(unit.own, [lo, up]);
  if (best) {
    unit.tower = [best.x - 2.5, best.x + 2.5, -y0, dh + 5, best.z - 2.5, best.z + 2.5];

    // A station without a platform takes no walk.

    const near = (st, y) => {
      const [wx, wz] = toWorld(lo.f, best.x, best.z), [lx, lz] = toLocal(st.f, wx, wz), s = SIDES.find((s, k) => st.sides[k] && Math.sign(lx) === s) ?? SIDES.find((s, k) => st.sides[k]);
      if (!s) return null;
      const [x0, x1, , , z0, z1] = strip(s), [px, pz] = toWorld(st.f, Math.min(x1, Math.max(x0, lx)), Math.min(z1, Math.max(z0, lz)));
      return [...toLocal(lo.f, px, pz), y];
    };
    K.build(rng(hash(Math.round(lo.f.tx), 79)), { x: best.x, z: best.z, low: -y0, high: dh, walks: [near(lo, 0), near(up, dh)].filter(Boolean) });
  }
  end();
}

// A stilt stands from the ground to the platform underside. Where another deck passes under the platform within
// 3.5 m in plan, the stilt moves 4 or 8 m along the platform to reach the platform, else ends on that deck's
// underside (deck - 1.2). A stilt on a landmark moves the same way to clear it, else drops. A landmark never gives
// way to a stilt.
// PLATFORMS lists each platform side that takes stilts, with the landmark that took a stilt from it, if any.

export const PLATFORMS = [];
function stiltAt(x, z) {
  const F = S.FRAME, wx = F.tx + x * F.c + z * F.s, wz = F.tz - x * F.s + z * F.c, g = groundAt(wx, wz), top = y0 - .6;
  const under = decksNear(wx, wz, 3.5).filter(q => q.y - .5 < top && q.y + 3.3 > g), y1 = under.length ? Math.min(...under.map(q => q.y)) - 1.2 : top;
  return { x, z, wx, wz, g, y1, top, ok: y1 - g >= 2, foot: onFootprint(wx, wz) };
}
function stilts(st, side) {
  const x = side * 7, kept = [], row = { station: st.name, route: st.route.name, side, foot: null };
  PLATFORMS.push(row);
  along(16, z => {
    const s = stiltAt(x, z);
    if (!s.ok) return;
    if (!s.foot && s.y1 === s.top) return kept.push(s);
    const moved = [4, -4, 8, -8].map(d => z + d).filter(z => Math.abs(z) <= HALF - 2 && !kept.some(k => Math.abs(k.z - z) < 4))
      .map(z => stiltAt(x, z)).find(m => m.ok && !m.foot && m.y1 === m.top);
    if (moved) kept.push(moved);
    else if (!s.foot) kept.push(s);
    else row.foot = FOOTPRINTS.find(f => onFootprint(s.wx, s.wz, [f]))?.name;
  });
  for (const s of kept) {
    prop('cyl', x, (s.g + s.y1) / 2, s.z, 1.4, s.y1 - s.g, 1.4, [.06, .065, .075]);
    PILLARS.push({ kind: 'stilt', x: s.wx, z: s.wz, r: .7, y0: s.g, y1: s.y1, top: s.top, station: st.name, route: st.route.name, side, lz: s.z });
  }
}

// A station in the Beanstalk hall stands deep underground. The hall dresses it, so it takes no kit and no stilts. A
// station with house stands inside its landmark, which dresses it too.

const deepAt = f => !!HALL && f.y0 < groundAt(f.tx, f.tz) - 6;
export function buildStations() {
  S.ABS = true;
  for (const st of STATIONS) {
    st.f = frameOf(st);
    begin('station', st.name, [st.route], st.f, [st]);
    st.unit = unit;
    st.sides = SIDES.map(s => !hits(unit.band, strip(s)) && !faces(s));
    const K = kitOf(st), sides = SIDES.filter((s, k) => st.sides[k]), deep = st.house || deepAt(st.f);
    for (const s of sides) {
      A.box(s * 6.4, .2, 0, 6, 1.6, STATION_LEN, K.deck);
      A.glw(s * 3.5, 1.03, 0, .12, .05, STATION_LEN, K.edge.map(v => v * .45));
      if (!deep) stilts(st, s);
    }
    nameBoards(st.name, K.sign, K.board, sides);
    if (!deep && !st.of && !STATIONS.some(o => o.of === st)) K.build(rng(hash(Math.round(st.f.tx), 77)), st.sides);
    end();
  }

  // Double track takes one kit across both platforms, on the midline between the two tracks.

  for (const tw of STATIONS.filter(o => o.of)) {
    const m = tw.of, [lx, lz] = toLocal(m.f, tw.f.tx, tw.f.tz), [mx, mz] = toWorld(m.f, lx / 2, lz / 2);
    const ts = m.f.c * tw.f.c + m.f.s * tw.f.s > 0 ? tw.sides : [...tw.sides].reverse();
    begin('shared', m.name, [m.route, tw.route], { ...m.f, tx: mx, tz: mz }, [m, tw]);
    gap = Math.abs(lx) / 2;
    if (!deepAt(m.f)) kitOf(m).build(rng(hash(Math.round(m.f.tx), 77)), lx > 0 ? [m.sides[0], ts[1]] : [ts[0], m.sides[1]]);
    end();
  }
  for (const st of STATIONS) if (st.cross && st.f.y0 < st.cross.f.y0 && KITS.interchange) interchange(st, st.cross, KITS.interchange);
  S.ABS = false;
}

// ---------- timetable: every maglev train runs one ----------
// A loop carries a train per 800 m. They run one way round, time-shifted copies of one timetable, so they never meet
// between stations. At a stop the next train arrives only after the last one has dwelt and pulled a train length and
// GAP clear, so a loop's headway holds its longest dwell plus two such runs, and long dwells thin the fleet.
// Each line is single track and carries one shuttle that runs end to end and back. A lollipop's shuttle runs out
// the stem, round the balloon the same way every trip, back down the stem and reverses at the root.
// Every train stops at each station with its centre on the platform's centre.

const CAR = 11.8, CARS = 5, TL = CAR * CARS, VMAX = 41.6, ACC = 2.8, DWELL = 3, END_DWELL = 12, GAP = 20, SPEEDS = [.5, 1, 3, 8];
const DA = VMAX * VMAX / (2 * ACC), TA = VMAX / ACC;

// A pack stop's dwell, in seconds, replaces DWELL at its stations.

const DWELLS = new Map((MAGLEV.stops ?? []).filter(s => s.dwell).map(s => [s.name, s.dwell]));
const dwellAt = st => DWELLS.get(st?.name) ?? DWELL;
const runTime = D => D < 2 * DA ? 2 * Math.sqrt(D / ACC) : 2 * TA + (D - 2 * DA) / VMAX;
function runDist(D, t) {
  const T = runTime(D), h = Math.min(t, T - t);
  const near = D < 2 * DA || h < TA ? .5 * ACC * h * h : DA + VMAX * (h - TA);
  return t <= T / 2 ? near : D - near;
}

// A timetable is a cycle of dwells and runs. A line's cycle starts on arrival at its first end and is
// symmetric about the middle of that dwell, so time END_DWELL − t finds the same spot facing the other way.
// A lollipop's cycle runs like a loop's. Its last run goes on past the route's end at the switch and back down
// the stem to the root platform, so it runs a ring of length R.balloon.ring.

const cyc = R => R.closed || !!R.balloon;

// A lollipop train keeps its car order through the root reverse, so on odd trips car 0 runs at the rear.

const carEnd = (R, t) => R.balloon && Math.floor(t / R.P) % 2 ? -1 : 1;
function timetable(R) {
  const L = R.len, segs = [];
  if (R.balloon) R.balloon.ring = R.len + R.balloon.land - 2 * R.stops[0].s;
  if (cyc(R)) {
    const ring = R.balloon?.ring ?? L;
    R.stops.forEach((st, i) => {
      const nx = R.stops[(i + 1) % R.stops.length], end = R.balloon && !i;
      segs.push({ T: end ? Math.max(END_DWELL, dwellAt(st)) : dwellAt(st), at: st.s, st, end }, { from: st.s, fromSt: st, D: ((nx.s - st.s) % ring + ring) % ring || ring, dir: 1, to: { st: nx } });
    });
  } else {

    // A station within 120 m of a line's end is its terminus. Otherwise the train turns at the bare end. At a platform
    // closer to the end than half a train, the train stands as far out as the track lets it.

    const e0 = 8 + TL / 2, e1 = L - 8 - TL / 2, way = R.stops.map(st => ({ s: THREE.MathUtils.clamp(st.s, e0, e1), st }));
    if (!way.length || way[0].s - e0 > 120) way.unshift({ s: e0 });
    if (e1 - way.at(-1).s > 120) way.push({ s: e1 });
    way[0].end = way.at(-1).end = true;
    const path = [...way, ...way.slice(1, -1).reverse()];
    path.forEach((w, i) => {
      const nx = path[(i + 1) % path.length];
      segs.push({ T: w.end ? END_DWELL : dwellAt(w.st), at: w.s, st: w.st, end: w.end }, { from: w.s, D: Math.abs(nx.s - w.s), dir: Math.sign(nx.s - w.s), to: nx });
    });
  }
  for (const g of segs) g.T ??= runTime(g.D);
  segs.forEach((g, i) => { g.dir ??= segs[i + 1].dir; });
  R.segs = segs;
  R.P = segs.reduce((a, g) => a + g.T, 0);
}

// Where a train is at timetable time tau: its centre c, heading dir, and the segment it is in. The checks use it
// to set up a meeting of two trains.

export function state(R, tau) {
  let t = ((tau % R.P) + R.P) % R.P;
  for (const g of R.segs) {
    if (t < g.T) return { c: g.D == null ? g.at : g.from + g.dir * runDist(g.D, t), dir: g.dir, g };
    t -= g.T;
  }
  return { c: R.segs[0].at, dir: R.segs[0].dir, g: R.segs[0] };
}

// Only a route with a station runs a train, because a timetable needs a stop.

const RUNS = ROUTES.filter(R => R.stops.length);
RUNS.forEach((R, i) => {
  timetable(R);
  R.t = i * 37;
  const headway = Math.max(...R.segs.filter(g => g.D == null).map(g => g.T)) + 2 * Math.sqrt(2 * (TL + GAP) / ACC);
  R.trains = Array.from({ length: R.closed ? Math.max(1, Math.min(Math.round(R.len / 800), Math.floor(R.P / headway))) : 1 }, () => Array.from({ length: CARS }, (_, j) => carriage(!j ? 1 : j === CARS - 1 ? -1 : 0)));
});

const _a = V(0, 0, 0), _b = V(0, 0, 0), _f = V(0, 0, 0), _e = V(0, 0, 0), _T = V(0, 0, 0);
// Past a lollipop's end, s runs back down the stem from the switch.

const at = (R, s, out) => R.curve.getPointAt(routeU(R, (R.balloon && s > R.len ? R.balloon.land - (s - R.len) : s) / R.len), out);

// ---------- tours ----------
// A tour rides through several lines. It names the stations it must pass in order, each optionally on a given
// route, and a search finds the track between them. The search never turns back. It changes track only where
// a line's end meets another track, and only where the turn there is under about 107°. The legs join into one
// open route that stops at every station on the way. A tour's single train is the only one on the tracks while
// it runs. The pack lists the tours and the music each one plays.

const TOURS_DEF = MAGLEV.tours ?? [];

// Nodes are the stations and the junctions. A line's end node knows the heading that leaves the line there. A
// lollipop's end links to its own stem at the switch.

function network() {
  const nodes = ROUTES.map(() => []);
  const node = (R, s, st) => {
    const n = { R, s, st, links: [], t: R.curve.getTangentAt(routeU(R, s / R.len)) };
    nodes[ROUTES.indexOf(R)].push(n);
    return n;
  };
  for (const st of STATIONS) node(st.route, st.s, st);
  for (const R of ROUTES) if (!R.closed) for (const e of [0, R.len]) {
    const p = R.curve.getPointAt(e / R.len);
    let best = null;
    for (const O of ROUTES) if (O !== R || R.balloon) for (let u = 0; u <= 1; u += 2 / O.len) {
      const q = O.curve.getPointAt(u), d = Math.hypot(q.x - p.x, q.z - p.z);
      if (O === R && Math.abs(u * O.len - e) < 100) continue;
      if (d < 12 && (!best || d < best.d)) best = { d, O, s: u * O.len };
    }
    if (!best) continue;
    const a = node(R, e), b = node(best.O, best.s);
    a.out = e ? 1 : -1;
    a.links.push(b); b.links.push(a);
  }
  for (const list of nodes) list.sort((p, q) => p.s - q.s);
  return nodes;
}

// Dijkstra over (node, heading) from the start states to the first node that matches. Moves run along the
// node's route in its heading, leave a line at its end onto the track it meets, or enter a line inward.

function search(nodes, starts, match) {
  const key = (n, d) => `${ROUTES.indexOf(n.R)}:${n.s}:${d}`, dist = new Map(), prev = new Map(), open = [];
  for (const [n, d] of starts) { dist.set(key(n, d), 0); open.push([0, n, d]); }
  while (open.length) {
    open.sort((p, q) => p[0] - q[0]);
    const [c, n, d] = open.shift(), k = key(n, d);
    if (c > dist.get(k)) continue;
    if (c > 0 && match(n)) {
      const path = [[n, d]];
      for (let p = prev.get(k); p; p = prev.get(key(...p))) path.unshift(p);
      return path;
    }
    const list = nodes[ROUTES.indexOf(n.R)], i = list.indexOf(n), L = n.R.len, steps = [];
    let j = i + d;
    if (n.R.closed) j = (j + list.length) % list.length;
    if (j >= 0 && j < list.length && list[j] !== n) steps.push([list[j], d, ((list[j].s - n.s) * d % L + L) % L || L]);
    const turn = (p, dp, q, dq) => (p.t.x * q.t.x + p.t.z * q.t.z) * dp * dq > -.3;
    if (n.out === d) for (const b of n.links) for (const e of [1, -1]) if (turn(n, d, b, e)) steps.push([b, e, 0]);
    for (const b of n.links) if (b.out && turn(n, d, b, -b.out)) steps.push([b, -b.out, 0]);
    for (const [m, e, w] of steps) {
      const mk = key(m, e);
      if (c + w < (dist.get(mk) ?? Infinity)) { dist.set(mk, c + w); prev.set(mk, [n, d]); open.push([c + w, m, e]); }
    }
  }
  return null;
}

// Samples every leg every 3 m into one polyline and keeps the stations it passes, then builds the route.
// A tour starts and ends 60 m past its end stations, so the train fits the platform.

function buildTour(nodes, def) {
  const want = ([name, on]) => n => n.st?.name === name && (!on || n.R.name === on);
  const first = nodes.flat().find(want(def.via[0]));
  if (!first) return null;
  let path = [[first, 1]];
  for (const stop of def.via.slice(1)) {
    const tail = path.at(-1), p = search(nodes, path.length > 1 ? [tail] : [[first, 1], [first, -1]], want(stop));
    if (!p) return null;
    path = path.length > 1 ? [...path, ...p.slice(1)] : p;
  }
  const legs = [];
  for (let k = 1; k < path.length; k++) {
    const [n, d] = path[k - 1], [m] = path[k];
    if (m.R === n.R && !n.links.includes(m)) legs.push({ R: n.R, a: n.s, D: ((m.s - n.s) * d % n.R.len + n.R.len) % n.R.len, d });
  }
  const pad = (g, front) => {
    const room = g.R.closed ? 60 : front ? (g.d > 0 ? g.a : g.R.len - g.a) : (g.d > 0 ? g.R.len - g.a - g.D : g.a - g.D);
    return Math.min(60, room);
  };
  const f = pad(legs[0], true), b = pad(legs.at(-1), false);
  legs[0].a -= legs[0].d * f; legs[0].D += f;
  legs.at(-1).D += b;
  const pts = [], cum = [0], passed = [];
  for (const g of legs) {
    const n = Math.max(1, Math.ceil(g.D / 3)), base = pts.length;
    for (let k = 0; k <= n; k++) {
      const p = at(g.R, g.a + g.d * g.D * k / n, V(0, 0, 0));
      if (pts.length && p.distanceTo(pts.at(-1)) < .5) continue;

      // A junction point can sit a metre past the line's end. Samples that would step back there drop out.

      while (pts.length > 1 && (p.x - pts.at(-1).x) * (pts.at(-1).x - pts.at(-2).x) + (p.z - pts.at(-1).z) * (pts.at(-1).z - pts.at(-2).z) < 0) { pts.pop(); cum.pop(); }
      if (pts.length) cum.push(cum.at(-1) + p.distanceTo(pts.at(-1)));
      pts.push(p);
    }
    for (const st of g.R.stops) {
      const L = g.R.len, along = g.R.closed ? ((st.s - g.a) * g.d % L + L) % L : (st.s - g.a) * g.d;
      if (along >= 0 && along <= g.D) passed.push({ st, i: Math.min(pts.length - 1, base + Math.round(along / g.D * n)) });
    }
  }

  // A 21 m moving average rounds the corners where lines meet, so the camera does not snap round them.

  const soft = pts.map((p, i) => {
    if (i < 3 || i > pts.length - 4) return p;
    const q = V(0, 0, 0);
    for (let k = -3; k <= 3; k++) q.add(pts[i + k]);
    return q.divideScalar(7);
  });
  const curve = new THREE.CatmullRomCurve3(soft);
  curve.arcLengthDivisions = pts.length * 2;
  const R = { name: def.name, music: def.music, tour: true, closed: false, curve, path: pts, len: curve.getLength() };

  // A station that repeats within 400 m is a second platform of the same interchange, so the train runs through. A
  // tour's stop keeps its line's station, which holds the platforms.

  R.stops = [];
  for (const { st, i } of passed.sort((p, q) => p.i - q.i)) {
    const s = cum[i] * R.len / cum.at(-1);
    if (R.stops.some(o => o.name === st.name && s - o.s < 400)) continue;
    R.stops.push({ id: st.id, name: st.name, route: R, s, u: s / R.len, line: st });
  }
  timetable(R);
  R.t = 0;
  R.trains = [Array.from({ length: CARS }, (_, j) => carriage(!j ? 1 : j === CARS - 1 ? -1 : 0))];
  for (const m of R.trains[0]) { m.position.set(0, -1e4, 0); m.lookAt(V(0, -1e4, 1)); }
  return R;
}
export const TOURS = (() => {
  const nodes = network();
  return TOURS_DEF.map(d => buildTour(nodes, d) ?? console.warn('tour without a path', d.name)).filter(Boolean);
})();
// The lines a visitor can board. A tour that takes a route's name stands in for it.

export const LINES = [...ROUTES.filter(R => R.stops.length && !TOURS.some(T => T.name === R.name)), ...TOURS];

// A closed route runs backwards when R.sign is -1. The heading flips with it.

const trainState = (R, k) => {
  const o = state(R, R.t + k * R.P / R.trains.length);
  if (cyc(R)) o.dir *= R.sign ?? 1;
  return o;
};
// The traffic slider's default, 0.3, runs the timetables at their own pace.
// The rider's line holds still while the camera flies in to board.

// On a tour only the tour's train runs. The other trains drop out of sight when it starts and come back when
// it ends, and a tour's train drops out when its tour ends. The cab takes the place of the ridden lead car, and
// the ridden train's other cars draw half see-through. After a line change the train the rider left does too, with its
// cab until the camera is clear of it, and turns solid on the way to the new platform. When the train turns back, the cab
// also stays at the old end until the camera is out. On a change from or to a tour, the train the rider left stays in
// sight the same way.

const placeCar = (R, m, j, c, e) => {
  const s = c + e * (TL / 2 - CAR / 2 - j * CAR);
  at(R, s, _a); at(R, s + e * 2, _b);
  m.position.copy(_a).y += 2.4; _b.y += 2.4; m.lookAt(_b);
};
let shownRuns = [], trainTick = 0;
const _g = new THREE.Matrix4(), hideCar = m => { m.position.set(0, -1e4, 0); m.lookAt(_b.set(0, -1e4, 1)); };

// driveTrain(R, c, dir) takes the one train of an open line off its timetable and sets its centre c meters along the line,
// facing dir. A landmark's ride calls it every frame. freeTrain(R) puts the timetable where the train stands and lets it run on.

const driven = new Map();
export function driveTrain(R, c, dir) {
  driven.set(R, { c, dir });
  R.trains[0].forEach((m, j) => placeCar(R, m, j, c, dir));
  uploadTrains();
}
export function freeTrain(R) {
  const d = driven.get(R);
  if (!d) return;
  driven.delete(R);
  let best = Infinity;
  for (let t = 0; t < R.P; t += .05) {
    const o = state(R, t), off = Math.abs(o.c - d.c) + (o.dir === d.dir ? 0 : 1e4);
    if (off < best) { best = off; R.t = t; }
  }
}
const turning = (e, dir) => ride.dir && ride.dir !== dir && ride.face !== e || ride.blend?.flip && ride.blend.t < ride.blend.dur * .3;
function moveTrains(dt) {
  const left = ride?.wait && ride.blend ? ride.left : null, gone = left ? ride.blend.t / ride.blend.dur : 0, inCab = left && gone < .4;
  const runs = ride?.R.tour ? [ride.R] : [...RUNS];
  if (left && !runs.includes(left)) runs.push(left);
  for (const R of shownRuns) if (!runs.includes(R)) for (const cars of R.trains) cars.forEach(hideCar);
  shownRuns = runs;
  clearGhosts(); trainTick++;
  for (const g of GHOSTS.flat()) g.material.opacity = .5 + .5 * smooth(.5, .95, gone);
  for (const R of runs) {
    if (driven.has(R)) continue;
    R.t += dt * TRAFFIC.speed / .3 * (ride?.R === R ? (ride.boarding || ride.paused ? 0 : ride.mul) : 1) * (cyc(R) ? R.sign ?? 1 : 1);
    R.trains.forEach((cars, k) => {

      // A train far from the camera takes its new place every second frame, and beyond 3,500 m every fourth. A step
      // stays under a pixel that way.

      const far = cars[0].position.distanceToSquared(camera.position);
      if (ride?.R !== R && R !== left && (trainTick + k) % (far > 3500 ** 2 ? 4 : far > 1500 ** 2 ? 2 : 1)) return;
      const { c, dir } = trainState(R, k), e = dir * carEnd(R, R.t + k * R.P / R.trains.length);
      const lead = ride?.R === R && !ride.wait && !k && turning(e, dir) ? cars.length - 1 : 0;
      cars.forEach((m, j) => {
        placeCar(R, m, j, c, e);
        if (k || R !== left && (ride?.R !== R || ride.wait)) return;
        if (j === lead) { cab.position.copy(m.position); cab.quaternion.copy(m.quaternion); }
        _g.copy(m.matrix);
        hideCar(m);
        if (j !== lead || left && !inCab) ghostCar(_g, !j || j === cars.length - 1, m.lamp);
      });
    });
  }
  cab.visible = !!ride && (!ride.wait || !!inCab);
  uploadTrains();
}

// ---------- the ride ----------
// The rider boards train 0 of the station's route. Boarding shifts that route's clock, so the train is
// standing at the station when the camera lands. Only this viewer's city sees the shift.

let ride = null, exit = null, drag = null, shown = '';
export const riding = () => !!(ride || exit), aboard = () => !!ride;
const FLOOR = NEAR.floor;
const setNear = n => { NEAR.floor = n; };

// Where route R runs through the tunnelled lot ps, as its two ends { s, p } or null: s in metres along the route,
// p the portal there. The points where the lot's portals meet the line give the ends.

function through(R, ps) {
  R.samples ??= R.curve.getSpacedPoints(Math.ceil(R.len / 3));
  const n = R.samples.length - 1;
  const ss = ps.flatMap(p => p.at.flatMap(q => {
    let best = 64, s = null;
    R.samples.forEach((o, i) => { const d = (o.x - q.x) ** 2 + (o.y - q.y) ** 2 + (o.z - q.z) ** 2; if (d < best) { best = d; s = i / n * R.len; } });
    if (s == null) return [];

    // A finer pass puts the lining's end on the facade.

    let fine = s;
    for (let u = s - 3; u <= s + 3; u += .25) { at(R, u, _a); const d = (_a.x - q.x) ** 2 + (_a.y - q.y) ** 2 + (_a.z - q.z) ** 2; if (d < best) { best = d; fine = u; } }
    return [{ s: fine, p }];
  })).sort((u, v) => u.s - v.s);
  return ss.length > 1 && ss.at(-1).s - ss[0].s < 300 ? [ss[0], ss.at(-1)] : null;
}

// A tube from a to b along route R, its ends cut to the facades of portals pa and pb. A facade meets the line at
// a slant, so the tube runs on past each end, and every vertex outside a facade slides back along the line onto it.

const tube = (R, { s: a, p: pa }, { s: b, p: pb }) => {
  const over = p => 3.4 * Math.sqrt(1 - p.cos ** 2) / p.cos + .5, a0 = a - over(pa), b0 = b + over(pb), path = [];
  for (let s = a0; s < b0; s += 2) path.push(at(R, s, V(0, 0, 0)));
  path.push(at(R, b0, V(0, 0, 0)));
  const g = sweep(path, [[-3.4, -3.4], [3.4, -3.4], [3.4, 6], [-3.4, 6]], false), pos = g.attributes.position;
  for (const [p, s, k] of [[pa, a, -1], [pb, b, 1]]) {
    at(R, s, _a); at(R, s + k, _b).sub(_a);
    const tn = _b.x * p.nx + _b.z * p.nz, r2 = (over(p) + 6) ** 2;
    if (tn < .2) continue;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i), d = (x - p.x) * p.nx + (z - p.z) * p.nz;
      if (d > 0 && (x - _a.x) ** 2 + (z - _a.z) ** 2 < r2) pos.setXYZ(i, x - _b.x * d / tn, pos.getY(i) - _b.y * d / tn, z - _b.z * d / tn);
    }
  }
  g.computeVertexNormals();
  return g;
};

// ---------- tunnel linings ----------
// A black tube lines each tower tunnel from portal to portal, so a rider sees no rooms, only the lit mouth
// ahead. The tower's facade opens inside the tube's ends, so from outside the tunnel shows through to the far
// mouth. A mouth the facade cannot open gets a black inset that faces out and hides the windows. Lamps on the
// walls show the speed. The tubes merge into one mesh, and the insets into another.
//
// The city builds in slices while frames run, so each frame lines the tunnels the build added since the last
// one. A new build starts the linings over.

const LINING = new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.DoubleSide }), LINING_OUT = new THREE.MeshBasicMaterial({ color: 0x020305 });
const lamps = new THREE.InstancedMesh(new THREE.BoxGeometry(.25, .18, 1.6), new THREE.MeshBasicMaterial({ color: new THREE.Color(.22, .55, .75) }), 2000);
const linings = new THREE.Group(), INSET = new THREE.PlaneGeometry(1, 1);
const tubes = new THREE.Mesh(new THREE.BufferGeometry(), LINING), insets = new THREE.Mesh(new THREE.BufferGeometry(), LINING_OUT);
const TUBES = [], INSETS = [];
lamps.count = 0; lamps.frustumCulled = false;
linings.add(tubes, insets);
scene.add(linings, lamps);
let liningKey, lined = 0;
function lineTunnels() {
  const key = TUNNELS[0] ?? null;
  if (key !== liningKey || lined > TUNNELS.length) { liningKey = key; lined = 0; TUBES.length = INSETS.length = lamps.count = 0; }
  else if (lined === TUNNELS.length) return;
  const o = new THREE.Object3D(), f = new THREE.Object3D();
  for (const ps of TUNNELS.slice(lined)) {
    for (const R of RUNS) {
      const ends = through(R, ps);
      if (!ends) continue;
      const [a, b] = ends.map(e => e.s);
      TUBES.push(tube(R, ...ends));
      for (let s = a + 4; s < b - 2 && lamps.count < 1998; s += 8) for (const k of [-1, 1]) {
        at(R, s, _a); at(R, s + 1, _b);
        const sx = (_b.z - _a.z) * 3.2 * k, sz = (_a.x - _b.x) * 3.2 * k, n = Math.hypot(_b.x - _a.x, _b.z - _a.z) || 1;
        o.position.set(_a.x + sx / n, _a.y + 3, _a.z + sz / n);
        o.lookAt(_b.x + sx / n, _a.y + 3, _b.z + sz / n);
        o.updateMatrix();
        lamps.setMatrixAt(lamps.count++, o.matrix);
      }
    }
    for (const p of ps) if (p.kind === 'maglev' && !p.open) {
      f.position.set(p.x + p.nx * .12, p.y + 1.3, p.z + p.nz * .12);
      f.rotation.set(0, Math.atan2(p.nx, p.nz), 0);
      f.scale.set(p.w, 9.8, 1);
      f.updateMatrix();
      INSETS.push(INSET.clone().applyMatrix4(f.matrix));
    }
  }
  lined = TUNNELS.length;
  for (const [m, gs] of [[tubes, TUBES], [insets, INSETS]]) {
    m.geometry.dispose();
    m.geometry = gs.length ? mergeGeometries(gs) : new THREE.BufferGeometry();
    m.visible = gs.length > 0;
  }
  lamps.instanceMatrix.needsUpdate = true;
}

// The camera sits in the lead car, .5 m ahead of its centre and 2.7 m above the track, so the floor shows low
// ahead and the eye clears the decks beside the line. The heading runs along a chord to AHEAD m on, so the rider
// looks into a curve. The view looks at a clicked place, or else where the rider's yaw and pitch turn it off the
// heading. It eases toward that aim, so a change never jumps. The cab hull turns with the track's heading over the
// car, eased over HULL m of track, and snaps round only when the train reverses.

const _d = V(0, 0, 0), AHEAD = 20, EASE = 5, HULL = 6;
const yawTo = (R, a, b) => { at(R, a, _a); at(R, b, _b); return Math.hypot(_b.x - _a.x, _b.z - _a.z) > 1 ? Math.atan2(_b.x - _a.x, _b.z - _a.z) : null; };
function pose(C, T, dt = 1) {
  // On a lollipop the rider keeps the same car after the root reverse and rides the next trip backwards, at the
  // glass end that is now at the rear. Odd trips seat the camera there, facing back, so the view never turns.

  const { R } = ride, { c, dir } = trainState(R, 0), end = carEnd(R, R.t), e = dir * end, s = c + e * (TL / 2 - CAR / 2);
  at(R, s, _a); at(R, s + e * 2, _b);
  _f.subVectors(_b, _a).normalize();
  C.copy(_a).addScaledVector(_f, .5).y += 2.7;
  const pitch = Math.asin(_f.y), near = Math.atan2(_f.x, _f.z), k = 1 - Math.exp(-dt * EASE);
  ride.head = yawTo(R, s, s + e * AHEAD) ?? near;
  _f.set(Math.sin(ride.head), 0, Math.cos(ride.head));
  const car = yawTo(R, s - e * CAR / 2, s + e * CAR / 2) ?? near;
  const flip = ride.dir && ride.dir !== dir && ride.face !== e, stays = turning(e, dir);
  if (ride.face !== e) Object.assign(ride, { face: e, hull: car, hs: s });
  const kh = 1 - Math.exp(-Math.abs(s - ride.hs) / HULL);
  ride.hs = s;
  ride.hull += (car - ride.hull - Math.round((car - ride.hull) / (2 * Math.PI)) * 2 * Math.PI) * kh;
  cab.rotation.set(stays ? pitch : -pitch, ride.hull + (stays ? Math.PI : 0), 0, 'YXZ');
  const Y = ride.head + ride.yaw, P = ride.pitch - .06;
  if (ride.focus) _d.subVectors(ride.focus, C).normalize();
  else _d.set(Math.sin(Y) * Math.cos(P), Math.sin(P), Math.cos(Y) * Math.cos(P));
  ride.aim ??= _d.clone();
  ride.aim.lerp(_d, k).normalize();
  T.copy(ride.aim).multiplyScalar(40).add(C);
  if (ride.dir !== dir) {
    if (ride.dir) ride.blend ??= { fromC: ride.eye.clone(), fromT: ride.look.clone(), t: 0, dur: 1.2, flip, ...turnWalk(R) };
    ride.dir = dir;
  }
}

// Under a roof the camera cannot hop over the train to its other end. In a station with house it steps out onto the
// platform, turns, walks along the train and steps in again. indoors tells whether a point lies below ground or in such a
// station. The walk ends before the train leaves, at each speed of the ride.

const indoors = p => p.y < groundAt(p.x, p.z) - 6 || STATIONS.some(({ f, house }) => house && Math.hypot(p.x - f.tx, p.z - f.tz) < 36 && p.y > f.y0 - 2 && p.y < f.y0 + 11);
function turnWalk(R) {
  const { st: stop } = trainState(R, 0).g, st = stop?.line ?? stop;
  if (!st?.house) return null;
  const side = SIDES.find((s, k) => st.sides[k]) ?? 1;
  return { dur: Math.min(3.2, 5 / ride.mul), walk: V(st.f.c, 0, -st.f.s).multiplyScalar(side * 5.6) };
}
function walkAlong(b, w) {
  const { walk } = b, yaw = (p, q) => Math.atan2(q.x - p.x, q.z - p.z), pitch = (p, q) => Math.asin(THREE.MathUtils.clamp((q.y - p.y) / (p.distanceTo(q) || 1), -1, 1));
  const y0 = yaw(b.fromC, b.fromT), y1 = yaw(_e, _T), P = lerp(pitch(b.fromC, b.fromT), pitch(_e, _T), w), TAU = 2 * Math.PI;

  // The view turns past the platform, so the train never fills it.

  const way = Math.sign(Math.sin(Math.atan2(walk.x, walk.z) - y0)) || 1, d = ((y1 - y0) * way % TAU + TAU) % TAU;
  const y = y0 + way * (d > 5.5 ? d - TAU : d) * smooth(.04, .6, w);
  _e.lerpVectors(b.fromC, _e, smooth(.12, .9, w)).addScaledVector(walk, smooth(0, .22, w) - smooth(.8, 1, w));
  _T.set(Math.sin(y) * Math.cos(P), Math.sin(P), Math.cos(y) * Math.cos(P)).multiplyScalar(40).add(_e);
}

// ---------- the cut ----------
// A flight between the map and a covered platform would pass through roofs, and the city and the interior would swap in
// view. Such a flight dissolves instead: the old view holds for one more frame, and its copy fades over the new one.
//   t      seconds into the fade, null while the old view holds
//   held   seconds of holding. With no frame drawn for HOLD seconds the view changes at once
//   under  the opacity of an earlier copy, when a new cut starts before the last one ends
//   veil   a copy of the map labels, which are HTML over the canvas. It fades out in place while the live labels fade in
//   w, h   the window size when the cut started. A resized window scales the copied labels as the copied frame scales

const HOLD = .5, NEARBY = 60, { snap, lay } = dissolver();
let cut = null;
function startCut() {
  const live = labels.domElement, old = cut?.veil, veil = document.createElement('div'), copy = live.cloneNode(false);
  veil.className = 'veil';
  copy.append(...[...live.children].filter(e => e.style.display !== 'none' && !e.matches('.off, .faded')).map(e => e.cloneNode(true)));
  if (old) veil.append(old);
  veil.append(copy);
  live.after(veil);
  cut = { t: null, held: 0, under: !cut ? 0 : cut.t == null ? cut.under : 1 - cut.t / FADE, veil, copy, w: innerWidth, h: innerHeight };
  Object.assign(live.style, { transition: 'none', opacity: 0 });
}
export function endCut() {
  if (!cut) return;
  cut.veil.remove();
  Object.assign(labels.domElement.style, { transition: '', opacity: '' });
  cut = null;
}
function tickCut(dt) {
  if (!cut) return;
  if (cut.t == null) { if ((cut.held += dt) >= HOLD) endCut(); }
  else if (cut.shown) cut.t += dt;
}
const holds = () => !!cut && cut.t == null, fades = () => !!cut && cut.t < FADE;

// Runs right after each city frame is drawn.

export function rideDrawn() {
  if (!cut) return;
  if (cut.t == null) { lay(cut.under); snap(); cut.t = 0; return; }
  lay(1 - cut.t / FADE);
  cut.shown = true;
  labels.domElement.style.opacity = cut.t / FADE;
  cut.veil.style.opacity = 1 - cut.t / FADE;
  if (innerWidth !== cut.w || innerHeight !== cut.h) {
    const k = Math.max(innerWidth / cut.w, innerHeight / cut.h);
    Object.assign(cut.copy.style, { transformOrigin: '0 0', transform: `translate(${(innerWidth - cut.w * k) / 2}px, ${(innerHeight - cut.h * k) / 2}px) scale(${k})` });
  }
  if (cut.t >= FADE) endCut();
}

// Tells whether a flight needs a cut: an end lies under a roof, or the way between
// passes a tunnel or the centre's interior.

const _p = V(0, 0, 0), _q = V(0, 0, 0);
function needsCut(fromC, fromT, C, T, hop) {
  if (indoors(fromC) || indoors(C)) return true;
  for (let i = 0; S.covers && i <= 64; i++) {
    const w = i / 64;
    _q.lerpVectors(fromT, T, w).sub(_p.lerpVectors(fromC, C, w)).normalize();
    _p.y += hop(w);
    if (S.covers(_p, _q)) return true;
  }
  return false;
}

// Where a cut leaves the rider over the map. By the centre landmark the view stands back on the rider's side of it, so no
// wall fills the screen. The target lies on the smooth ground, where the map holds it (ui.js), so the view stays put.

const off = p => Math.hypot(p.x - CENTRE.x, p.z - CENTRE.y), byCentre = p => !!S.covers && off(p) < CENTRE_R;
function surface({ fromC: c, toC, toT }, f) {
  const d = off(c);
  if (!byCentre(c) && !byCentre(toC)) { const up = softAt(toT.x, toT.z) - toT.y; toT.y += up; toC.y += up; return; }
  const out = d > 1 ? _d.set(c.x - CENTRE.x, 0, c.z - CENTRE.y).divideScalar(d) : _d.set(-f.x, 0, -f.z);
  toT.set(CENTRE.x, softAt(CENTRE.x, CENTRE.y), CENTRE.y);
  toC.copy(toT).addScaledVector(out, 800).y += 450;
}

// A clicked place holds the view while its card is open. Letting go keeps the view where it points.

export function rideFocus(p) {
  if (!ride) return;
  if (p?.top) ride.focus = V(p.frame?.cx ?? p.top.x, p.top.y * .45, p.frame?.cz ?? p.top.z);
  else release();
}
function release() {
  if (!ride?.focus) return;
  ride.focus = null;
  ride.yaw = Math.atan2(ride.aim.x, ride.aim.z) - ride.head;
  ride.pitch = THREE.MathUtils.clamp(Math.asin(ride.aim.y) + .06, -1.2, 1.2);
}

export function startRide(st, way) {
  exit = null;
  const R = st.route;

  // On a line the ride sets off towards the farther end, or the way asked for. The train leaves 1 s after the camera
  // boards. A loop run backwards starts at the dwell's start and plays the clock in reverse.

  const dir = way ? way : cyc(R) || st.s < R.len / 2 ? 1 : -1, back = cyc(R) && dir < 0;
  let t0 = 0;
  for (const g of R.segs) { if (g.st === st && g.dir === (back ? 1 : dir)) { t0 += back ? 1 : g.T - 1; break; } t0 += g.T; }
  R.t = t0 + (back ? -.01 : .01);
  if (ride) ride.R.sign = 1;
  R.sign = back ? -1 : 1;
  ride = { R, dir: 0, boarding: true, yaw: 0, pitch: 0, mul: ride?.mul ?? 1, blend: { fromC: camera.position.clone(), fromT: controls.target.clone(), t: 0, dur: 2.4 } };
  controls.enabled = false;
  setNear(.4);
  showPause();
  showSpeed();
  document.body.classList.add('focus');
  $('ride').hidden = false;
  hint();
  music(R);
}

// ---------- line changes ----------
// An interchange is a station of another line with the same name within 70 m. At the Beanstalk the Southwest Line stops
// 61 m from the loops.

export const changesAt = st => {
  if (!st?.route) return [];
  const p = st.route.curve.getPointAt(st.u), near = R => R.stops.find(o => o.name === st.name && R.curve.getPointAt(o.u).distanceTo(p) < 70);
  return LINES.filter(R => R.name !== st.route.name).map(R => ({ st: near(R), R })).filter(c => c.st);
};

// A change moves the rider to the new platform to wait. Each way the new train can leave is an option, as a
// clock time t at the platform and, on a loop, a sign. The way closest to the old heading comes first. While the
// camera still flies in to board, the change waits as next, so the view never cuts through a building.

export function changeLine(st) {
  if (!ride) return;
  if (ride.boarding) { ride.next = st; return; }
  const R = st.route, h = V(Math.sin(ride.head), 0, Math.cos(ride.head)), t = R.curve.getTangentAt(st.u).setY(0).normalize(), opts = [];
  let t0 = 0;
  for (const g of R.segs) {
    if (g.st === st && g.D == null) {
      if (R.closed) opts.push({ sign: 1, t: t0, way: 1 }, { sign: -1, t: t0 + g.T, way: -1 });
      else opts.push({ sign: 1, t: t0, way: g.dir, end: g.end });
    }
    t0 += g.T;
  }
  for (const o of opts) o.dot = o.way * t.dot(h);
  opts.sort((a, b) => b.dot - a.dot);
  ride.R.sign = 1;
  ride = { ...ride, R, left: ride.wait ? null : ride.R, paused: false, boarding: null, next: null, focus: null, wait: { st, opts, i: 0, t, C: V(0, 0, 0), T: V(0, 0, 0), h: V(0, 0, 0) } };
  showPause();
  waitFor();
  music(R);
}

// Times the chosen train to reach the platform in about 6 s, but before the train ahead could still stand there.
// The rider stands on the platform side nearest the camera and looks back down the track at the train coming in. At the
// end of a line the train comes in from the side it leaves to. A tour's stop takes the platforms of its line's station.

function waitFor() {
  const { R } = ride, w = ride.wait, o = w.opts[w.i], st = w.st, p = R.curve.getPointAt(st.u), g = R.segs.find(g => g.st === st && g.D == null);
  const lead = Math.max(0, Math.min(6 * TRAFFIC.speed / .3 * ride.mul, R.P / R.trains.length - g.T - 2));
  R.sign = o.sign;
  R.t = o.t - o.sign * lead;
  w.h.copy(w.t).multiplyScalar(o.way);
  const a = Math.atan2(w.t.x, w.t.z), c = Math.cos(a), sn = Math.sin(a), sides = SIDES.filter((s, k) => (st.line ?? st).sides[k]);
  const side = (sides.length ? sides : SIDES).map(s => [s, Math.hypot(p.x + s * 5.5 * c - camera.position.x, p.z - s * 5.5 * sn - camera.position.z)]).sort((x, y) => x[1] - y[1])[0][0];
  w.C.set(p.x + side * 5.5 * c, p.y + 2.7, p.z - side * 5.5 * sn);
  w.T.copy(p).addScaledVector(w.h, o.end ? 60 : -60).y += 2.7;
  ride.blend = { fromC: camera.position.clone(), fromT: controls.target.clone(), t: 0, dur: 1.6 };
}

// The rider's train centre along its route, the eye, and the lead car's centre and yaw, or null when not riding.

export const rideInfo = () => {
  if (!ride) return null;
  const { c, dir } = trainState(ride.R, 0), { x, y, z } = camera.position, f = V(0, 0, 1).applyQuaternion(cab.quaternion);
  return { route: ride.R.name, s: c, dir, waiting: !!ride.wait, eye: { x, y, z }, car: { x: cab.position.x, y: cab.position.y, z: cab.position.z, yaw: Math.atan2(f.x, f.z) } };
};
export function stopRide() {
  if (!ride) return;
  const { sign } = ride.R;

  // pose reads the train's way and writes the cab's turn state, so it runs before the route's sign resets.

  if (ride.wait) { _e.copy(ride.wait.C); _f.copy(ride.wait.h); } else pose(_e, _T);
  ride.R.sign = 1;
  const f = _f.clone(), toT = V(_e.x + f.x * 60, Math.max(0, _e.y - 20), _e.z + f.z * 60);
  exit = { fromC: camera.position.clone(), fromT: controls.target.clone(), toT, toC: toT.clone().addScaledVector(f, -240).setY(toT.y + 200), t: 0 };
  if (byCentre(exit.toC) || needsCut(exit.fromC, exit.fromT, exit.toC, toT, () => 0)) { exit.ride = { ...ride, sign }; surface(exit, f); startCut(); }
  ride = null;
  drag = null;
  document.body.classList.remove('focus');
  $('ride').hidden = true;
  showLabels();
  music(null);
  stopSound();
}

const _q4 = new THREE.Quaternion();

// Leaves a covered place under a cut. The held frame shows the trains as the rider saw them. After it the camera stands
// at the flight's end, and the map has it again while the copy fades.

function leave() {
  const { ride: r, fromC, fromT, toC, toT } = exit, held = holds();
  _q4.copy(cab.quaternion);
  if (held) { ride = r; r.R.sign = r.sign; }
  moveTrains(0);
  if (held) { ride = null; r.R.sign = 1; cab.quaternion.copy(_q4); }
  camera.position.copy(held ? fromC : toC);
  controls.target.copy(held ? fromT : toT);
  camera.lookAt(controls.target);
  if (!held) { exit = null; controls.enabled = true; setNear(FLOOR); }
}

// Runs after the map controls update, so the ride owns the camera for the frame.

export function rideTick(dt) {
  lineTunnels();
  tickCut(dt);
  if (exit?.ride) return leave();
  moveTrains(dt);
  if (exit) {
    exit.t += dt;
    const w = smooth(0, 1.4, exit.t);
    camera.position.lerpVectors(exit.fromC, exit.toC, w);
    controls.target.lerpVectors(exit.fromT, exit.toT, w);
    camera.lookAt(controls.target);
    if (w >= 1) { exit = null; controls.enabled = true; setNear(FLOOR); }
    return;
  }
  if (!ride) return;
  sound(dt);

  // The rider boards once the new train stands at the platform. The clock holds while the camera boards.

  if (ride.wait) {
    const { g } = trainState(ride.R, 0);
    if (g.D == null && g.st === ride.wait.st) Object.assign(ride, { wait: null, boarding: true, dir: 0, aim: null, face: 0, yaw: 0, pitch: 0, blend: { fromC: ride.eye.clone(), fromT: ride.look.clone(), t: 0, dur: 1.2 } });
  }
  if (ride.wait) { _e.copy(ride.wait.C); _T.copy(ride.wait.T); } else pose(_e, _T, dt);
  const b = ride.blend;
  if (b) {
    b.t += dt;
    let w = b.walk ? Math.min(1, b.t / b.dur) : smooth(0, b.dur, b.t);
    if (b.walk) walkAlong(b, w);
    else {
      // Under a roof the hop is 3 m at most and rises at once, so the camera leaves the train through its top.

      const far = b.fromC.distanceTo(_e) * .25;
      b.low ??= far * 4 < NEARBY && indoors(b.fromC) && indoors(_e);
      const hop = w => { const arc = Math.sin(w * Math.PI); return b.low ? Math.sqrt(Math.max(0, arc)) * Math.min(3, far) : arc * Math.min(400, far); };
      if (b.cut == null && (b.cut = !b.low && needsCut(b.fromC, b.fromT, _e, _T, hop))) startCut();
      showLabels();
      if (b.cut) {
        w = fades() ? 0 : 1;
        if (holds()) { _e.copy(b.fromC); _T.copy(b.fromT); }
      } else {
        _e.lerpVectors(b.fromC, _e, w); _T.lerpVectors(b.fromT, _T, w);
        const y = hop(w);
        _e.y += y; _T.y += y;
      }
    }
    if (w >= 1) ride.blend = ride.boarding = null;
  }
  camera.position.copy(_e);
  controls.target.copy(_T);
  camera.lookAt(_T);

  // The map controls move the camera before the next frame's ride, so a turn starts from these.

  (ride.eye ??= V(0, 0, 0)).copy(_e); (ride.look ??= V(0, 0, 0)).copy(_T);
  if (ride.next && !ride.boarding) changeLine(ride.next);
  hud();
}

// ---------- sound ----------
// The speed comes from the cab's move this frame. Passing is the distance to the nearest car of another
// route's train at the cab's height, so on the partner guideway. A loop train arrives on the frame it starts a
// dwell at a station other than the last one it stood at, so a flip at a platform never arrives twice. Only the
// loops run into the Beanstalk hall, so spurs and tours never announce.
// The rider on a platform hears none of it, and nobody does while the map's music is paused.

function sound(dt) {
  const { g } = trainState(ride.R, 0), hall = CITY.loops?.some(l => l.name === ride.R.name), stop = g.D == null ? g.st : null;
  const arrive = hall && !ride.wait && ride.st !== undefined && stop && stop !== ride.st ? stop.name : null;
  if (stop || ride.st === undefined) ride.st = stop;
  if (ride.wait) ride.at = null;
  const speed = ride.at && dt > 0 ? cab.position.distanceTo(ride.at) / dt : 0;
  (ride.at ??= V(0, 0, 0)).copy(cab.position);
  const ctx = audio();
  if (ctx) rideSound({ actx: ctx, out: ctx.destination, speed, arrive, muted: !musicOn() || !!ride.wait });
}

// ---------- music ----------
// Each route asks the map's player (music.js) for its own track, from podcast/music.py, on boarding. Leaving hands
// the music back to the map.

function music(R) {
  tune(R ? R.music ?? (R.root ? MAGLEV.centreMusic : R.name.toLowerCase().replace(/\s+/g, '-')) : null);
}

// ---------- HUD and input ----------

// The panel's text names the next stop. The line under it shows how far the train is between two stops, in the line's
// color. At an interchange, the buttons for the other lines come in above the controls, so the controls stay in place.

const $ = id => document.getElementById(id);
const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const PAUSE = '<path class="solid" d="M7 5h3.6v14H7zM13.4 5H17v14h-3.6z"/>', PLAY = '<path class="solid" d="M8 4.8v14.4L19.5 12z"/>';
$('ride').innerHTML = `
  <p id="rHint" class="hint" hidden>Drag to look around</p>
  <div class="hd">
    <div><div class="kicker" id="rLine"></div><h2 id="rNext"></h2><div id="rWhere" class="where"></div></div>
    <button id="rExit" class="exit" aria-label="Leave the train" title="Leave the train">${svg('<path d="M7 7l10 10M17 7L7 17"/>')}</button>
  </div>
  <div class="track" id="rTrack" aria-hidden="true"><i class="done"></i><i class="train"></i></div>
  <div id="rChange" class="change" hidden></div>
  <div class="bar">
    <button id="rPause"></button>
    <button id="rSpeed"></button>
    <button id="rFlip">${svg('<path d="M7 20V9a5 5 0 0 1 10 0v7M13 12.5l4 4 4-4"/>')}<span>Turn back</span></button>
    <button id="rLabels" class="labels">${svg('<path d="M4 6.5h9.5L20 12l-6.5 5.5H4z"/><path d="M8 12h.01"/><path class="off" d="M4 3l16 18"/>')}<span>Labels</span></button>
  </div>`;
$('ride').classList.add('rp');
const lineColor = R => MAGLEV.schematic?.lines[R.name]?.color ?? 'var(--accent)';
let hudAt = 0, runAt = 0;
function hud() {
  if (performance.now() - hudAt < 250) return;
  hudAt = performance.now();
  const R = ride.R, w = ride.wait, { g, c } = trainState(R, 0), back = cyc(R) && R.sign < 0, n = R.segs.length;
  const here = short(districtAt(camera.position.x, camera.position.z)), ch = !w && !ride.next && g.D == null ? changesAt(g.st) : [];
  const run = g.D == null ? R.segs[(R.segs.indexOf(g) + (back ? n - 1 : 1)) % n] : g;
  const next = `Next: ${(back ? run.fromSt : run.to.st)?.name ?? 'end of the line'}`;
  const [head, sub] = w ? [`${w.st.name} station`, `Waiting for the ${R.name} train`]
    : g.D != null ? [next, here ? `Passing through ${here}` : 'Over open ground']
    : [g.st ? `${g.st.name} station` : 'End of the line', g.end && g.st ? `End of the line · ${next}` : next];

  // The train's mark runs from the last stop to the next. It glides on, and jumps back for a new stretch.

  if (g.D != null) ride.rode = true;
  const gone = Math.abs(c - g.from) / g.D, p = g.D == null ? +!!ride.rode : back ? 1 - gone : gone;
  $('rTrack').classList.toggle('jump', p < runAt);
  $('rTrack').style.setProperty('--p', runAt = p);

  const txt = `${R.name}|${head}|${sub}|${ch.map(c => c.R.name)}|${w?.opts.length}`;
  if (txt === shown) return;
  shown = txt;
  $('ride').style.setProperty('--c', lineColor(R));
  [$('rLine').textContent, $('rNext').textContent, $('rWhere').textContent] = [R.name, head, sub];
  $('rFlip').disabled = w?.opts.length < 2;
  $('rChange').hidden = !ch.length;
  $('rChange').replaceChildren(...ch.map(c => {
    const b = document.createElement('button');
    b.textContent = `Change to ${c.R.name}`;
    b.style.setProperty('--c', lineColor(c.R));
    b.onclick = () => changeLine(c.st);
    return b;
  }));
}

$('rExit').onclick = stopRide;
$('rFlip').onclick = () => {
  if (!ride) return;
  const R = ride.R, w = ride.wait;
  if (w) { if (w.opts.length > 1) { w.i = 1 - w.i; waitFor(); } }
  else if (cyc(R)) R.sign = -(R.sign ?? 1);
  else R.t = END_DWELL - R.t % R.P;
};

// The hint to look around shows on every ride until the rider has dragged the view once.

let looked = false;
try { looked = !!localStorage.getItem('rideLooked'); } catch {}
function hint(done) {
  if (done && !looked) { looked = true; try { localStorage.setItem('rideLooked', '1'); } catch {} }
  $('rHint').hidden = looked;
}

// Map labels can hide while riding. The choice is remembered, and leaving the train shows them again.

let quiet = false;
try { quiet = localStorage.getItem('rideLabels') === 'off'; } catch {}
const showLabels = () => {
  labels.domElement.style.display = ride && quiet ? 'none' : '';
  $('rLabels').setAttribute('aria-pressed', !quiet);
  $('rLabels').querySelector('span').textContent = quiet ? 'Labels off' : 'Labels';
};
$('rLabels').onclick = () => {
  quiet = !quiet;
  try { localStorage.setItem('rideLabels', quiet ? 'off' : 'on'); } catch {}
  showLabels();
};
const showSpeed = () => {
  const b = $('rSpeed');
  b.value = ride.mul;
  b.ariaLabel = `Speed ${ride.mul}×. Change the speed`;
  b.classList.toggle('on', ride.mul !== 1);
  b.innerHTML = `<b>${ride.mul}×</b><span>Speed</span>`;
};
$('rSpeed').onclick = () => { if (!ride) return; ride.mul = SPEEDS[(SPEEDS.indexOf(ride.mul) + 1) % SPEEDS.length]; showSpeed(); };

// Pause stops the ridden line's trains, for screenshots. Other traffic keeps moving.

const showPause = () => {
  $('rPause').classList.toggle('on', !!ride.paused);
  $('rPause').innerHTML = ride.paused ? `${svg(PLAY)}<span>Resume</span>` : `${svg(PAUSE)}<span>Pause</span>`;
};
$('rPause').onclick = () => { if (!ride) return; ride.paused = !ride.paused; showPause(); };

// Dragging turns the view like grabbing the world. A press passes on to the map, so a tap still selects.
// Past 5 px it is a drag, which frees the view from a clicked place and keeps its release from the map.

const canvas = renderer.domElement;
addEventListener('pointerdown', e => { if (ride && e.target === canvas) drag = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY }; }, true);
addEventListener('pointermove', e => {
  if (!drag || !ride) return;
  if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) <= 5) return;
  if (!drag.moved) { drag.moved = true; release(); hint(true); }
  ride.yaw += (e.clientX - drag.x) * .005;
  ride.pitch = THREE.MathUtils.clamp(ride.pitch + (e.clientY - drag.y) * .004, -1.2, 1.2);
  drag.x = e.clientX; drag.y = e.clientY;
}, true);
addEventListener('pointerup', e => { if (drag?.moved) e.stopPropagation(); drag = null; }, true);
addEventListener('wheel', e => { if (ride && e.target === canvas) e.stopPropagation(); }, { capture: true, passive: true });
addEventListener('keydown', e => {
  if (!ride || e.target.matches?.('input, textarea, select')) return;
  const turn = { ArrowLeft: [.12, 0], ArrowRight: [-.12, 0], ArrowUp: [0, .08], ArrowDown: [0, -.08] }[e.key];
  if (turn) { e.preventDefault(); release(); ride.yaw += turn[0]; ride.pitch = THREE.MathUtils.clamp(ride.pitch + turn[1], -1.2, 1.2); }

  // With a card open, Escape closes the card alone (nav.js).

  if (e.key === 'Escape' && document.getElementById('card').style.display !== 'block') stopRide();
});

// ---------- review scrubbing ----------
// A ride's position is its timetable time within one cycle. A lollipop's cycle is two trips, because odd trips
// ride the car backwards. A seek keeps the cycle count, drops any blend or platform wait and snaps the view to the
// heading, so the paused frame shows the cab at that time.

const span = R => R.balloon ? 2 * R.P : R.P, mod = (a, n) => ((a % n) + n) % n;
PATHS.ride = {
  kind: 'ride',
  live: () => !!ride,
  name: () => ride.R.name,
  sub: () => $('rNext').textContent,
  len: () => span(ride.R),
  at: () => mod(ride.R.t, span(ride.R)),
  paused: () => !!ride.paused,
  pause(on) { if (!!ride.paused !== on) $('rPause').click(); },
  seek(s) {
    const R = ride.R;
    R.t += s - mod(R.t, span(R));
    Object.assign(ride, { wait: null, boarding: null, blend: null, aim: null, face: 0 });
    this.pause(true);
  },
  ticks() {
    const R = ride.R, out = [];
    let t = 0;
    for (let k = 0; k < span(R) / R.P; k++) for (const g of R.segs) { if (g.D == null && g.st) out.push({ t, name: g.st.name }); t += g.T; }
    return out;
  },
  stop: () => stopRide(),
  link: () => ({ ride: ride.R.name, at: +PATHS.ride.at().toFixed(2), dir: ride.R.sign ?? 1 }),
  async start(q) {
    const R = LINES.find(R => slugOf(R.name) === slugOf(q.get('ride')));
    if (!R) throw new Error(`no ride named ${q.get('ride')}`);
    startRide(R.stops[0]);
    if (cyc(R)) R.sign = +q.get('dir') < 0 ? -1 : 1;
    if (REVIEW.on || q.has('at')) PATHS.ride.seek(+q.get('at') || 0);
    PATHS.ride.pause(REVIEW.on);
  },
};
