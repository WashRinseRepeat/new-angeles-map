// The tube-lev rides, seen from the cab. A ride takes over the Moon explorer's camera (explorer.js) and gives it back. It
// stops at its stations. A line turns back at its ends. At an interchange the rider can change to another ride. The rides, their names and the timetables are INVENTED. The
// paths come from the rides' builder (land/loop.js), or straight from plan.json while that place is missing.

import * as THREE from 'three';
import { cabGeos } from '../../../../engine/carshape.js';
import { WIDE } from './train.js';
import { DISTRICTS, PLAN, SITES } from './layout.js';
import { concourse } from './floor.js';
import { interchanges, network, ridePaths, ridesOf, sameName } from './ride-path.js';
import { about } from '../menu.js';
import { PACE, SPAN, timetable } from './ride-time.js';
import { OPEN as HALL } from './station.js';
import { PATHS } from '../../../../engine/paths.js';

const { clamp, lerp, smoothstep: smooth, smootherstep: smoother } = THREE.MathUtils, { abs, asin, atan2, cos, exp, hypot, max, min, PI, sin, sqrt } = Math;
const near = (a, b) => a + atan2(sin(b - a), cos(b - a));

// ---------- the cab ----------
// New Angeles' cab (engine/carshape.js) stands in for the rider's car, as wide as the other trains (train.js), in the
// car's own frame: +z ahead, +x to the left, the eye at the origin over the car's middle. Seats, ribs and door outlines
// show behind and below, half see-through, and a faint glass nose ahead. It is unlit, so it looks the same on the surface
// and in the tunnel. Each part fades out within FADE meters of the eye, as New Angeles' near plane clips it there, so
// no wall or rib stands across the view. All of it draws in one call with one material and one program.

const NEAR = 1, FADE = [2.2, 3.2], LOW = .7;
function cabCar() {
  const G = cabGeos(), pos = [], col = [], at = new THREE.Vector3(WIDE, 1, 1), lift = new THREE.Vector3(0, -LOW, 0);

  // Each part's color, unlit for the night (a number scales the part's own colors), and its opacity as in New Angeles.
  // The interior draws after the walls round it, so the walls show behind the seats. A triangle that reaches into the
  // fade splits across its longest side until no side is over half a meter, so the fade stays smooth. One wholly
  // inside it is left out.

  const parts = [[G.hull, [.16, .19, .23], .5], [G.glass, [.23, .31, .38], .08], [G.ribs, [.05, .18, .26], 1], [G.lights, [.55, .52, .45], .5], [G.floor, .4, .85], [G.seats, .32, .5]];
  const tri = (v, c, k) => {
    const d = [0, 1, 2].map(i => v[i].distanceTo(v[(i + 1) % 3])), i = d.indexOf(Math.max(...d)), j = (i + 1) % 3, o = (i + 2) % 3;
    const mid = v[0].clone().add(v[1]).add(v[2]).divideScalar(3), r = Math.max(...v.map(p => p.distanceTo(mid))), e = mid.length();
    if (e + r <= FADE[0]) return;
    if (d[i] <= .5 || e - r >= FADE[1]) { v.forEach((p, n) => { pos.push(p.x, p.y, p.z); col.push(...c[n], k * smooth(p.length(), ...FADE)); }); return; }
    const m = v[i].clone().lerp(v[j], .5), cm = c[i].map((x, n) => (x + c[j][n]) / 2);
    tri([v[i], m, v[o]], [c[i], cm, c[o]], k);
    tri([m, v[j], v[o]], [cm, c[j], c[o]], k);
  };
  for (const [g0, look, k] of parts) {
    const g = g0.index ? g0.toNonIndexed() : g0, P = g.attributes.position, C = g.attributes.color;
    const vert = n => new THREE.Vector3().fromBufferAttribute(P, n).multiply(at).add(lift), color = n => (Array.isArray(look) ? look : [C.getX(n), C.getY(n), C.getZ(n)].map(x => x * look));
    for (let n = 0; n < P.count; n += 3) tri([vert(n), vert(n + 1), vert(n + 2)], [color(n), color(n + 1), color(n + 2)], k);
  }
  const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, forceSinglePass: true, opacity: 0 });
  const mesh = new THREE.Mesh(geo, mat), g = new THREE.Group().add(mesh);
  mesh.renderOrder = 60;
  mesh.frustumCulled = false;
  g.rotation.order = 'YXZ';
  g.visible = false;
  return { group: g, show(k) { g.visible = k > .01; mat.opacity = k; } };
}

// ---------- the ride ----------

// The rider's head turns to a sight on one side: up to a degrees, over the meters before and after the hint's anchor.
// ahead marks a sight that faces only the ride's own direction. aside and on place it in meters from the anchor,
// to the side and ahead: the view then follows the sight itself, up to a degrees.

const GLANCE = {
  service: { a: 50, in: [-150, -55], out: [45, 135] }, sealed: { a: 45, in: [-85, -25], out: [30, 90] },
  foundations: { a: 75, in: [-150, -66], out: [40, 125], aside: 57, on: 10 }, vault: { a: 68, in: [-70, -8], out: [18, 70] },
  cistern: { a: 62, in: [-150, -65], out: [45, 130] }, lavatube: { a: 75, in: [-115, -45], out: [20, 90], aside: 94, on: 9 },
  crossbore: { a: 75, in: [-150, -70], out: [25, 100], aside: 63, on: 0 }, seam: { a: 50, in: [-125, -45], out: [40, 120] },
  docks: { a: 60, in: [-150, -60], out: [40, 125] }, tanks: { a: 96, in: [-150, -80], out: [14, 90], aside: 80, on: 0 },
  smelter: { a: 120, in: [-150, -70], out: [25, 95], aside: 50, on: 0 },
};

// Through the Cinch the view follows the town's middle and dips to the garden, both in degrees. At a stop in the bowl it
// turns to face the middle and dips deeper.

const TOWN = { a: 88, dip: 5, in: [-480, -240], out: [60, 400] }, DECK = { a: 170, dip: 15, in: [-380, -110], out: [50, 330] };

// Above ground the view follows the place a sight names, from the meters before to the meters after the point where the
// ride passes it. REACH is the farthest a place may stand from the ride. LIFT caps the look up at a place, in degrees.

const PLACE = { a: 95, in: [-760, -330], out: [30, 300] }, REACH = 2600, LIFT = 32;

// The view leaves a place right over the track before the ride passes under it.

const OVER = { in: [-420, -200], out: [-60, 40] };

// The seconds from the arrival (in) and the departure (out) in which the view turns to a shuttle at Starport Kaguya, and the
// highest it looks up, in radians.

const SHOW = { in: [-.6, 1.4], out: [.5, 3.5], lift: .8 };

// Each window's plain name on the panel.

const HINTS = {
  service: 'Harriman service levels', station: 'Lower Columbiad, an underground stop', harriman: 'Lower levels of Harriman Dome',
  sealed: 'Sealed side tunnel', foundations: 'Old mining foundations', vault: 'Haas-Bioroid vault hall', cinch: 'The Cinch, a terraced crater town',
  cistern: 'Water cistern', lavatube: 'Natural lava tube', crossbore: 'Freight bore', seam: 'Ilmenite seam',
  docks: 'Kaguya freight docks', tanks: 'Helium-3 tank farm', smelter: 'Melange smelter',
};
const SPEEDS = [.5, 1, 3, 8], BOARD = 2.4, LEAVE = 2, TURN = 2.2, WALK = 1.6;

// A rider who changes rides waits on the platform: ASIDE meters from the tube's center on the side of the rider's lane, EYES
// over the center, beside the middle of the train's first car, between two gates (GATES in station.js). AWAIT is the
// wait in seconds.

const ASIDE = 5.1, EYES = -.15, AWAIT = 8;

// The rider's car runs LANE meters right of the tube's center, seen along the route, so left of it below 0, as the
// trains of the other lines do. The eye sits EYE meters over the center, LOW over the car's middle, at its windows.

const LANE = -1.95, EYE = .1;

// Exposure and bloom underground, the same in both light modes.

const DEEP = { exposure: 1, strength: .5, radius: .5, threshold: .8 };

const $ = id => document.getElementById(id), svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const PAUSE = '<path class="solid" d="M7 5h3.6v14H7zM13.4 5H17v14h-3.6z"/>', PLAY = '<path class="solid" d="M8 4.8v14.4L19.5 12z"/>';

// on.start(ride) and on.stop() run as the ride takes the camera and as it lets go. on.cut(f) runs f under a dissolve, or returns
// false if it cannot.
// on.slow() is true where a frame takes too long to build the tunnel beside it. on.sound(v) gets the speed each frame, 1 at the top speed of 1x, and on.hush() ends the sound. on.depart(o) boards as the
// explorer does, for review mode.

export async function tubeRide(body, scene, cam, canvas, on = {}) {
  const [api, port] = ['loop', 'kaguya'].map(n => body.town.built.find(b => b.name === n)?.api), cab = cabCar();

  // R is the ride on now, or the last one. to(a, b) is the way from a to b along it, the shorter way round on a loop and
  // below 0 when b lies behind.

  let R = null, ride = null, drag = null, boarded = false, cuts = 0;
  const to = (a, b, { len, closed } = R.path) => (closed ? b - a - len * Math.round((b - a) / len) : b - a), apart = (a, b, path) => abs(to(a, b, path));

  const bare = () => { const paths = ridePaths(PLAN, body.at, network(PLAN, body.at).all); return ridesOf(PLAN).map((r, i) => ({ ...r, path: paths[i] })); };
  const built = api?.rides ?? bare();

  // Every ride with its timetable and what its riders look at. windows holds how long each hint opens the bore (OPEN in
  // under/). A hint without a file has none. A hint that a stop's hall cuts into is not built (land/loop.js), so it is left out.

  const rides = await Promise.all(built.map(async ({ id, name, color, music, path, lane = LANE }) => {
    const halls = path.stops.filter(o => path.sample(o.s).under), cut = new Set();
    const windows = (await Promise.all(path.hints.map(async h => {
      const open = await import(`./under/${h.kind}.js`).then(m => m.OPEN, () => null), o = typeof open === 'function' ? open(h, body.at) : open;
      if (o && halls.some(q => h.kind !== 'cinch' && apart(q.s, h.s + (o.mid ?? 0), path) < (HALL.len + o.len) / 2)) return void cut.add(h);
      return o && { s: h.s + (o.mid ?? 0), len: o.len, kind: h.kind };
    }))).filter(Boolean), hints = path.hints.filter(h => !cut.has(h));
    return { id, name, color, music, path, lane, windows, hints, clock: timetable(path, windows), looks: hints.filter(h => GLANCE[h.kind] && windows.some(w => w.kind === h.kind)).map(h => ({ ...GLANCE[h.kind], s: h.s, side: h.side })), places: [...placesOf(path), ...windows.filter(w => w.kind === 'cinch').map(w => { const o = path.stops.find(o => apart(o.s, w.s, path) < w.len / 2); return { ...(o ? DECK : TOWN), x: SITES.cinch.x, z: SITES.cinch.z, s: o?.s ?? w.s }; })] };
  }));

  R = rides[0];

  // The other rides that share a stop of the ride on now, as { R, stop }.

  const joins = interchanges(rides.map(r => r.path)).map(i => i.stops.map(({ ride, s }) => ({ R: rides[ride], stop: rides[ride].path.stops.find(o => o.s === s) })));
  const changesAt = stop => (joins.find(i => i.some(o => o.stop === stop)) ?? []).filter(o => o.stop !== stop);

  // ---------- the pose ----------
  // The eye looks down a chord to a point ahead, farther on at speed, so it looks into a bend. Both ends run
  // smoothly along the route, so the view needs no easing of its own. Past a line's end the chord runs straight on.

  const A = new THREE.Vector3(), B = new THREE.Vector3(), E = new THREE.Vector3(), F = new THREE.Vector3(), Q = new THREE.Euler(0, 0, 0, 'YXZ');
  function seat(s, out) {
    const { path, lane } = R, p = path.sample(s), [dx, , dz] = p.dir, l = hypot(dx, dz) || 1;
    return out.set(p.x - dz / l * lane, p.y + EYE, p.z + dx / l * lane);
  }
  function heading(s, dir) {
    seat(s, A); seat(s + dir * (18 + .45 * R.clock.speed(s)), B).sub(A);
    return { yaw: atan2(-B.x, -B.z), pitch: atan2(B.y, hypot(B.x, B.z)) };
  }

  // The places a ride's sights name above the ground, each where the ride passes it.

  function placesOf(path) { return path.sights.filter(o => !path.sample(o.s).under).flatMap(o => {
    const card = body.town.places.find(p => p.name === o.name)?.at, p = path.sample(o.s), c = card ?? Object.values(SITES).sort((a, b) => hypot(a.x - p.x, a.z - p.z) - a.r - hypot(b.x - p.x, b.z - p.z) + b.r)[0], n = path.near(c.x, c.z);
    return n.dist > REACH || n.dist < 20 ? [] : [{ x: c.x, y: card?.y, z: c.z, ...(card && n.dist < 40 && OVER), s: apart(n.s, o.s, path) < 700 && !path.sample(n.s).under ? n.s : o.s }];
  }); }

  // The angle from the car's heading to a point, to the left. soft() bends an angle to its limit without a corner.

  const soft = (v, a) => a * Math.tanh(v / a);
  const toward = (s, dir, x, z) => { const p = seat(s, F), h = heading(s, dir).yaw; return near(0, atan2(p.x - x, p.z - z) - h); };

  // The glance at the sights beside the track, in radians to the left of the car's heading and down. A place with a
  // card also lifts the view toward the card's point, up to LIFT degrees, except under a station's roof. A stop in Starport
  // Kaguya's terminal has none. A sight in skip
  // is left out, and every sight in view goes into seen.

  function glance(s, dir, skip, seen) {
    let yaw = 0, sum = 0, turn = 0, dip = 0;
    for (const o of R.places) {
      const k = dir * to(o.s, s), w = smoother(k, ...(o.in ?? PLACE.in)) * (1 - smoother(k, ...(o.out ?? PLACE.out)));
      if (w <= 0) continue;
      seen?.add(o);
      if (skip?.has(o)) continue;
      const up = o.y == null ? 0 : (() => { const p = seat(s, F); return (atan2(o.y - p.y, hypot(o.x - p.x, o.z - p.z)) - heading(s, dir).pitch) * smooth(min(...R.path.stops.map(q => (concourse(body.at, SITES, q.x, q.z) === null ? apart(q.s, s) : 1e9)), 1e9), 40, 100); })();
      turn += w * soft(toward(s, dir, o.x, o.z) * 180 / PI, o.a ?? PLACE.a) * PI / 180; sum += w;
      dip += w * ((o.dip ?? 0) - soft(up * 180 / PI, LIFT)) * PI / 180;
    }
    yaw = turn / max(1, sum);
    dip /= max(1, sum);
    for (const o of R.looks) {
      if (o.ahead && dir < 0) continue;
      const k = dir * to(o.s, s), w = smoother(k, ...o.in) * (1 - smoother(k, ...o.out));
      if (w <= 0) continue;
      seen?.add(o);
      if (skip?.has(o)) continue;
      const a = o.aside ? soft(atan2(o.aside, max(o.on - k, .1)) * 180 / PI, o.a) : o.a;
      yaw -= dir * o.side * a * PI / 180 * w;
    }
    return [yaw, dip];
  }

  // The seconds since the rider's train last came to a stand at a stop on its way 1 or -1, and until it does again. A loop
  // knows only the way it runs now.

  function times(stop, way) {
    const { clock, path: { closed } } = R, k = ride.sign;
    if (closed && way !== k) return null;
    const ago = wrap(k * (ride.t - clock.arrives(stop, way)), clock.round);
    return [ago, clock.round - ago];
  }

  // At a stop in Starport Kaguya's terminal the view turns to the shuttle that lifts off as the train arrives (SHOW, in
  // seconds from the arrival and from the departure).

  const terminal = path => path.stops.find(o => !o.under && concourse(body.at, SITES, o.x, o.z) !== null);
  function shuttle(h, s, dir) {
    const o = port?.watch && terminal(R.path), t = o && apart(o.s, s) < 700 && times(o, dir), ago = t && (t[1] < 1 ? -t[1] : t[0]), w = t ? smoother(ago, ...SHOW.in) * (1 - smoother(ago - o.dwell, ...SHOW.out)) : 0;
    if (w <= 0) return;
    const { dir: [x, , z] } = R.path.sample(o.s), q = port.watch(o.x, o.z, x * dir, z * dir);
    if (!q) return;
    const yaw = toward(s, dir, q.x, q.z), p = seat(s, F), up = atan2(q.y - p.y, hypot(q.x - p.x, q.z - p.z));
    h.look = lerp(h.look, yaw, w);
    h.dip = lerp(h.dip, h.pitch - soft(up, SHOW.lift), w);
  }

  // The view at the ride's place: the eye in E, and the car's heading, on the way round while it turns back.

  function view() {
    const r = ride, h = heading(r.s, r.dir), seen = r.seen = new Set();
    [h.look, h.dip] = glance(r.s, r.dir, r.skip, seen);
    if (r.turn < 1) {
      const o = heading(r.s, -r.dir), k = smoother(r.turn, 0, 1);
      h.yaw = o.yaw + (((h.yaw - o.yaw) % (2 * PI) + 2 * PI) % (2 * PI)) * k;
      h.pitch = lerp(o.pitch, h.pitch, k);
      const [look, dip] = glance(r.s, -r.dir, r.skip, seen);
      h.look = lerp(look, h.look, k);
      h.dip = lerp(dip, h.dip, k);
    }
    shuttle(h, r.s, r.dir);
    seat(r.s, E);
    return h;
  }

  // How far the light has turned to the tunnel's own, from 0 to 1, over the first 90 m behind a portal. The rider's place
  // is the platform during a wait.

  const place = () => ride.wait?.stop.s ?? ride.s;
  function deep() {
    const { path } = R, s = place();
    if (!path.sample(s).under) return 0;
    return smooth(min(...path.portals.map(q => apart(q.s, s))), 5, 90);
  }

  // ---------- pieces of the tunnel still to come ----------

  // The underground builds after the colony, in pieces (late in land/loop.js). A train leaves a stop only once every piece
  // before the next stop stands, and SIGHT meters of the bore past both stops. Between two stops, where a link may start,
  // the same holds for the whole way between them. missing(o, a, b) lists the pieces of a ride from a to b.

  const SIGHT = 600;
  const missing = ({ id, path }, a, b) => (api?.late ?? []).filter(p => p.spans.some(o => o.ride === id && (b - a >= path.len || abs(to((a + b) / 2, o.s0 + o.len / 2, path)) < (b - a + o.len) / 2)));

  // The way from s to the nearest stop toward dir. A train that stands leaves out its own stop.

  function reach(s, dir, stands) {
    const { path: { closed, len, stops } } = R;
    return min(len, ...stops.map(o => { const d = dir * to(s, o.s); return abs(d) < 3 ? (stands ? len : 0) : d > 0 ? d : closed ? d + len : len; }));
  }
  // Whether the train must wait before it goes step seconds on.

  function gated(step) {
    if (!api?.late?.length) return false;
    const { s, dir } = ride, { stands } = R.clock.state(ride.t);
    if (stands && !ride.held && (!step || R.clock.state(ride.t + step + Math.sign(step) * .02).stands)) return false;
    const ahead = reach(s, dir, stands) + SIGHT, back = stands ? SIGHT : reach(s, -dir) + SIGHT;
    return missing(R, ...(dir > 0 ? [s - back, s + ahead] : [s - ahead, s + back])).length > 0;
  }

  // What a rider who arrives at s must find: the bore round a place underground, or the whole ride where frames are slow.

  const around = (o, s) => (on.slow?.() ? missing(o, 0, o.path.len) : o.path.sample(s).under ? missing(o, s - SIGHT, s + SIGHT) : []);

  // The order for the builder: what lies ahead of the train first, then the rest of its ride.

  const rank = p => { const o = ride && p.spans.find(o => o.ride === R.id); if (!o) return ride ? 1e9 : 0; const d = ride.dir * to(place(), o.s0 + o.len / 2); return d > -SIGHT ? d : R.path.len + d; };

  // ---------- one frame ----------

  function frame(dt) {
    const r = ride;
    if (r.exit) {
      const x = r.exit, k = smoother(x.t = min(1, x.t + dt / LEAVE), 0, 1);
      fly(x.from, x.to, k);
      cab.show(1 - smooth(x.t, 0, .12));
      if (x.t >= 1) release();
      return;
    }

    if (r.wait) return waiting(dt);

    // The car waits while the rider boards. A pause, a new speed and a turn all ease the clock's rate.

    r.turn = min(1, r.turn + dt / TURN);
    if (r.again && r.turn >= 1) { r.again = false; $('mFlip').click(); }
    if (r.blend) r.blend.t = min(1, r.blend.t + dt / BOARD);
    const want = r.paused || r.blend?.t < .8 ? 0 : r.sign * r.mul, was = r.rate;
    r.rate += (want - r.rate) * (1 - exp(-dt * 2.6));
    if (abs(want - r.rate) < .002) r.rate = want;
    const step = (was + r.rate) / 2 * dt;
    const held = gated(step);
    if (held !== r.held) shown = '';
    if (r.held = held) r.rate = 0; else r.t += step;
    const now = R.clock.state(r.t), dir = now.dir * r.sign;
    r.s = now.s;
    if (r.train && !(r.blend?.t < .7)) { r.train = null; api?.guest?.(null); }

    // At the end of a line the cab swings round to the way back while the train waits. A turn already running ends first.

    if (dir !== r.dir && r.turn >= 1) { r.dir = dir; r.turn = 0; }

    // The look off the heading eases back once the drag has ended for a second.

    if (!drag) r.idle += dt;
    if (r.idle > 1) { const k = exp(-dt * 1.6 * smooth(r.idle, 1, 2)); r.yaw *= k; r.pitch *= k; }
    const h = view();

    // The rider's own look wins. A drag takes over the view where the glance has it, and glances ease back in 2 s after it.
    // The sights in view when the rider took over stay skipped until the ride has passed them.

    r.gw ??= 1;
    if (r.idle < 2 && r.gw > 0) { const y = h.look * r.gw, p = h.dip * r.gw; r.yaw += y; r.ey += y; r.pitch -= p; r.ep -= p; r.gw = 0; r.skip = new Set(r.seen); }
    else if (r.idle >= 2) r.gw += (1 - r.gw) * (1 - exp(-dt * 1.2));
    for (const o of r.skip ?? []) if (!r.seen.has(o)) r.skip.delete(o);

    // A place whose card the rider opened holds the view, as in New Angeles. It stands at r.off, the middle of the part
    // of the screen that the card and the panel leave free (x and y from -1 to 1). The view eases in world angles
    // (fa, fp), so the place stays put while the cab turns. A drag or an arrow key lets go.

    if (r.focus) {
      F.copy(r.focus).sub(E);
      const t = Math.tan(cam.fov * PI / 360), [ox, oy] = r.off ?? [0, 0], k = 1 - exp(-dt * 3), yaw = h.yaw + h.look * r.gw, pitch = h.pitch - h.dip * r.gw;
      r.fa ??= yaw + r.ey; r.fp ??= pitch + r.ep;
      r.fa += (near(r.fa, atan2(-F.x, -F.z) + Math.atan(ox * t * cam.aspect)) - r.fa) * k;
      r.fp += (clamp(atan2(F.y, hypot(F.x, F.z)) - Math.atan(oy * t), -1.2, 1.2) - r.fp) * k;
      r.yaw = r.ey = near(r.ey, r.fa - yaw); r.pitch = r.ep = r.fp - pitch; r.idle = 0;
    }
    r.ey += (r.yaw - r.ey) * (1 - exp(-dt * 14)); r.ep += (r.pitch - r.ep) * (1 - exp(-dt * 14));
    cab.group.position.copy(E);
    cab.group.rotation.set(-h.pitch, h.yaw + PI, 0);
    const to = { C: E, yaw: h.yaw + h.look * r.gw + r.ey, pitch: clamp(h.pitch - h.dip * r.gw + r.ep, -1.3, 1.3) };
    if (r.blend) {
      fly(r.blend.from, to, smoother(r.blend.t, 0, 1));
      cab.show(smooth(r.blend.t, .9, 1));
      if (r.blend.t >= 1) r.blend = null;
    } else {
      cab.show(1);
      cam.position.copy(E);
      cam.quaternion.setFromEuler(Q.set(to.pitch, to.yaw, 0));
    }
    cam.near = NEAR;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    on.sound?.(now.stands ? 0 : abs(r.rate) * R.clock.speed(r.s) / max(PACE.open, PACE.tunnel));
    hud();
  }

  // Between the explorer's view and the cab: the place moves on a low arc and the view turns the short way round.

  function fly(a, b, k) {
    cam.position.lerpVectors(a.C, b.C, k).y += sin(PI * k) * min(400, a.C.distanceTo(b.C) * .12);
    cam.quaternion.setFromEuler(Q.set(lerp(a.pitch, b.pitch, k), lerp(a.yaw, near(a.yaw, b.yaw), k), 0));
    cam.near = NEAR;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
  }
  const facing = () => { Q.setFromQuaternion(cam.quaternion, 'YXZ'); return { C: cam.position.clone(), yaw: Q.y, pitch: Q.x }; };

  // ---------- line changes ----------

  // A change moves the rider to the other ride's platform to wait. Each way the new train can leave is an option, with the
  // clock's sign for it. The way closest to the old heading comes first. A move through rock dissolves. came is the way the
  // train comes in, against its way out at a line's ends.

  function change({ R: to, stop }) {
    if (!ride || ride.wait || ride.exit || ride.going) return;
    const old = heading(ride.s, ride.dir).yaw, [x, , z] = to.path.sample(stop.s).dir, ends = to.path.stops, dirs = to.path.closed ? [1, -1] : [1, -1].filter(d => stop !== (d > 0 ? ends.at(-1) : ends[0]));
    const opts = dirs.map(dir => { const sign = to.path.closed ? dir : 1; return { dir, sign, came: !to.path.closed && [ends[0], ends.at(-1)].includes(stop) ? -dir : dir, dot: -dir * (x * sin(old) + z * cos(old)) }; }).sort((a, b) => b.dot - a.dot);
    const { y } = to.path.sample(stop.s), rock = R.path.sample(ride.s).under || stop.under, far = rock && abs(y - R.path.sample(ride.s).y) > 8 || around(to, stop.s).length > 0;
    const move = () => {
      if (!ride) return;
      R = to;
      Object.assign(ride, { going: false, veil: true, held: false, paused: false, blend: null, turn: 1, rode: false, last: null, yaw: 0, pitch: 0, ey: 0, ep: 0, idle: 9, gw: 1, focus: null, fa: null, fp: null, wait: { stop, opts, i: 0 } });
      showPause();
      waiting(0, true, far);
      on.start?.(R);
    };
    if (!far) return move();
    ride.going = true;
    if (!on.cut?.(move)) move();
  }

  // Starts the chosen train so that it comes in AWAIT seconds from now. The rider looks back down the track at it.

  function summon(cut = false) {
    const r = ride, w = r.wait, o = w.opts[w.i], p = R.path.sample(w.stop.s), [x, , z] = p.dir, l = hypot(x, z), side = Math.sign(R.lane) * ASIDE;
    r.sign = o.sign;
    r.rate = o.sign * r.mul;

    // The train's arrival on the clock. A clock that runs backwards reaches the stop at its departure time.

    r.t = R.clock.leaves(w.stop, o.dir) - (o.sign < 0 ? 0 : w.stop.dwell) - o.sign * AWAIT * r.mul;
    w.C = new THREE.Vector3(p.x - z / l * side, p.y + EYES, p.z + x / l * side);
    seat(w.stop.s - o.came * 60, B).sub(w.C);
    w.yaw = atan2(-B.x, -B.z);
    w.move = { t: cut ? 1 : 0, from: facing() };
  }

  // One frame of the wait. The rider boards once the train stands, through a dissolve, because a flight to the seat would cross
  // the car's side. A drag turns the head as in the cab.

  function waiting(dt, first = false, cut = false) {
    if (first) { shown = ''; summon(cut); }
    const r = ride, w = r.wait, want = r.paused || r.going ? 0 : r.sign * r.mul, was = r.rate;
    r.rate += (want - r.rate) * (1 - exp(-dt * 2.6));
    r.t += (was + r.rate) / 2 * dt;
    const now = R.clock.state(r.t), here = now.stands && now.stop === w.stop, dir = now.dir * r.sign;
    r.s = now.s;
    if (!drag) r.idle += dt;
    r.ey += (r.yaw - r.ey) * (1 - exp(-dt * 14)); r.ep += (r.pitch - r.ep) * (1 - exp(-dt * 14));
    w.move.t = min(1, w.move.t + dt / WALK);
    cab.show(0);
    fly(w.move.from, { C: w.C, yaw: w.yaw + r.ey, pitch: clamp(r.ep, -1.3, 1.3) }, smoother(w.move.t, 0, 1));
    r.dir = here ? w.opts[w.i].dir : dir;
    r.train = { id: R.id, s: r.s, dir: w.opts[w.i].came, open: here ? 1 : 0 };
    api?.guest?.(r.train);
    on.sound?.(0);
    if (here && w.move.t >= 1 && !r.going) {
      const board = () => { if (ride === r) Object.assign(r, { going: false, wait: null, rate: 0, yaw: 0, pitch: 0, ey: 0, ep: 0 }); };
      r.going = true;
      r.rate = 0;
      if (!on.cut?.(board)) board();
    }
    hud();
  }

  // ---------- start and exit ----------

  // back is the explorer's view to return to, and id the ride. The train leaves a stop 1 s after the rider boards, the first
  // stop if stop names none. At Starport Kaguya it waits its full time, so the rider sees the shuttle. at starts it that many meters along the route instead. cut skips the flight in. way is 1 along
  // the route or -1 against it. Without it a loop runs along the route and a line toward its farther end.

  // Where the tunnel round the start is still to come, the view dissolves to it, and the old picture stays until it
  // stands (blind).

  let asked = false;
  function start(o) {
    const { back, ride: id, stop, at = null, way = 0, paused = false, cut = false, veil = false } = o;
    if (ride || asked && !veil) return;
    asked = false;
    R = rides.find(r => r.id === id) ?? rides[0];
    const { clock, path: { stops, closed } } = R, i = max(0, stops.findIndex(o => o.name === stop)), from = at == null || stop ? stops[i] : null;
    const go = !closed && from && (!i || from === stops.at(-1)) ? (i ? -1 : 1) : way || (closed || !from || 2 * from.s < stops[0].s + stops.at(-1).s ? 1 : -1), sign = closed ? go : 1;
    const stay = from && from === terminal(R.path) ? from.dwell - .1 : 1;
    const t = !from ? clock.when(at ?? 0, go) : sign < 0 ? clock.leaves(from) - from.dwell + stay : clock.leaves(from, go) - stay, now = clock.state(t), { s } = now, dir = now.dir * sign;
    if (!veil && around(R, s).length && on.cut?.(() => start({ ...o, cut: true, veil: true }))) { asked = true; return; }
    ride = { back, t, s, dir, sign, veil, held: false, mul: 1, rate: 0, paused, turn: 1, yaw: 0, pitch: 0, ey: 0, ep: 0, idle: 9, gw: 1, blend: cut ? null : { t: 0, from: facing() } };
    boarded = true;
    api?.aboard?.({ get id() { return R.id; }, get cuts() { return cuts; }, times });
    try { quiet = localStorage.getItem('rideLabels') === 'off'; } catch {}
    showLabels();
    scene.add(cab.group);
    listen(true);
    panel.hidden = false;
    shown = '';
    hint(); showPause(); showSpeed();
    on.start?.(R);
    frame(0);
  }

  // Under the ground the way back would cross rock, so the view dissolves instead.

  function leave() {
    if (!ride || ride.exit || ride.going) return;
    drag = null;
    panel.hidden = true;
    if (R.path.sample(place()).under && !ride.blend) { ride.going = true; if (!on.cut?.(release)) release(); return; }
    on.hush?.();
    const { C, T } = ride.back, d = T.clone().sub(C);
    ride.exit = { t: 0, from: facing(), to: { C: C.clone(), yaw: atan2(-d.x, -d.z), pitch: asin(clamp(d.y / d.length(), -1, 1)) } };
  }
  function release() {
    asked = false;
    if (!ride) return;
    const { back } = ride;
    api?.guest?.(null);
    api?.aboard?.(null);
    ride = drag = null;
    panel.hidden = true;
    cab.show(0);
    cab.group.removeFromParent();
    listen(false);
    on.hush?.();
    on.stop?.(back);
  }

  // ---------- the pace ----------

  // Rebuilds one ride's timetable after a change of PACE. The rider's train stays where it is, or keeps the rest of its
  // stop. A moving train keeps its speed, and the clock's rate then eases it to the new one.

  function rebuild(o) {
    const r = o === R ? ride : null, old = o.clock, now = r && old.state(r.t), clock = o.clock = timetable(o.path, o.windows);
    for (const el of document.querySelectorAll(`[data-lap="${o.id}"]`)) el.textContent = about(o);
    if (!r) return;
    const { stop, dir, stands, s } = now;
    if (stands && stop) r.t = clock.leaves(stop, dir) - (((old.leaves(stop, dir) - r.t) % old.round) + old.round) % old.round;
    else {
      r.t = clock.when(s, dir);
      r.rate *= max(old.speed(s), 1) / max(clock.speed(s), 1);
    }
  }

  // A rebuild takes long enough on a phone to stall a slider drag. The current ride's is at once, the others' follow when
  // the slider rests, and done runs after them.

  let due = 0;
  function retime(done) {
    const first = R;
    clearTimeout(due);
    rebuild(first);
    due = setTimeout(() => { for (const o of rides) if (o !== first) rebuild(o); done(); }, 250);
  }

  // The Tube-lev tab of the settings, with each ride's lap time under its sliders. The settings load on the map's page
  // alone, so they are imported here.

  import('../../../../engine/ui.js').then(({ tuneGroup }) => {
    const laps = Object.assign(document.createElement('div'), { className: 'note' });
    const list = () => { laps.textContent = `One ${rides.every(o => o.path.closed) ? 'lap' : 'trip'}: ${rides.map(o => `${o.name} ${(o.clock.total / 60).toFixed(1)} min`).join(', ')}.`; };
    const row = (key, name, min, max, step, info, to, at) => [key, name, min, max, step, to[at], info, v => {
      if (to[at] === v) return;
      to[at] = v;
      retime(list);
    }];
    tuneGroup('Tube-lev', [
      row('moonLevOpen', 'Speed on the surface', 60, 160, 5, 'How fast the tube-lev cruises above ground, in meters per second. 120 is 432 km/h.', PACE, 'open'),
      row('moonLevTunnel', 'Speed in tunnels', 50, 140, 5, 'How fast the tube-lev cruises underground, in meters per second.', PACE, 'tunnel'),
      row('moonLevSight', 'Speed past surface sights', 40, 160, 5, 'The speed near a place worth seeing above ground. At the cruising speed or above, the train does not slow down.', PACE, 'sight'),
      row('moonLevGlimpse', 'Seconds at a tunnel window', 2, 8, .5, 'How long the train takes to pass a window from a tunnel into a cavern.', PACE, 'glimpse'),
      row('moonLevWindowMax', 'Fastest past a tunnel window', 20, 120, 5, 'Caps the speed past the windows from a tunnel into a cavern. It matters most at the two longest, Harriman\'s shaft and the Cinch.', PACE.slow, 1),
      row('moonLevBrake', 'Braking and speeding up', 2, 8, .25, 'How hard the train brakes into a stop and pulls away from it, in meters per second squared. Speed changes between stretches pull 1.75 times as hard.', PACE, 'brake'),
    ]).append(laps);
    list();
  });

  // ---------- the panel ----------

  document.getElementById('mRide')?.remove();
  const panel = Object.assign(document.createElement('div'), { id: 'mRide', className: 'panel rp', hidden: true });
  panel.innerHTML = `
    <p id="mLook" class="hint" hidden>Drag to look around</p>
    <div class="hd"><div><div class="kicker" id="mLine"></div><h2 id="mNext"></h2><div id="mWhere" class="where"></div></div>
      <button id="mExit" class="exit" aria-label="Leave the train" title="Leave the train">${svg('<path d="M7 7l10 10M17 7L7 17"/>')}</button></div>
    <div class="track" id="mTrack" aria-hidden="true"><i class="done"></i><i class="train"></i></div>
    <div id="mChange" class="change" hidden></div>
    <div class="bar"><button id="mPause"></button><button id="mSpeed"></button>
      <button id="mFlip">${svg('<path d="M7 20V9a5 5 0 0 1 10 0v7M13 12.5l4 4 4-4"/>')}<span>Turn back</span></button>
      <button id="mLabels" class="labels">${svg('<path d="M4 6.5h9.5L20 12l-6.5 5.5H4z"/><path d="M8 12h.01"/><path class="off" d="M4 3l16 18"/>')}<span>Labels</span></button></div>`;
  document.body.append(panel);
  const showPause = () => { $('mPause').classList.toggle('on', ride.paused); $('mPause').innerHTML = ride.paused ? `${svg(PLAY)}<span>Resume</span>` : `${svg(PAUSE)}<span>Pause</span>`; };
  const showSpeed = () => { const b = $('mSpeed'); b.classList.toggle('on', ride.mul !== 1); b.ariaLabel = `Speed ${ride.mul}×. Change the speed`; b.innerHTML = `<b>${ride.mul}×</b><span>Speed</span>`; };
  // Place labels can hide while riding, as in New Angeles. The choice shares New Angeles' key, and leaving the train shows
  // them again.

  let quiet = false;
  try { quiet = localStorage.getItem('rideLabels') === 'off'; } catch {}
  const showLabels = () => { $('mLabels').setAttribute('aria-pressed', !quiet); $('mLabels').querySelector('span').textContent = quiet ? 'Labels off' : 'Labels'; };
  showLabels();
  $('mLabels').onclick = () => { quiet = !quiet; try { localStorage.setItem('rideLabels', quiet ? 'off' : 'on'); } catch {} showLabels(); };
  $('mExit').onclick = leave;
  $('mPause').onclick = () => { if (ride) { ride.paused = !ride.paused; showPause(); } };
  $('mSpeed').onclick = () => { if (ride) { ride.mul = SPEEDS[(SPEEDS.indexOf(ride.mul) + 1) % SPEEDS.length]; showSpeed(); } };

  // During a wait the button picks the train the other way. On board, the car brakes to a stop while the cab swings round,
  // then runs back. A press during the turn counts once the turn ends. A loop runs its clock backwards. A line's clock
  // moves to the same place on the way back, and its rate turns negative, so the car first runs on.

  $('mFlip').onclick = () => {
    const w = ride?.wait;
    if (w) { if (w.opts.length > 1 && !ride.going) { w.i = 1 - w.i; summon(); } return; }
    if (!ride || R.clock.state(ride.t).end) return;
    if (ride.turn < 1) { ride.again = !ride.again; return; }
    if (R.path.closed) ride.sign *= -1;
    else { ride.t = R.clock.flip(ride.t); ride.rate *= -1; }
    ride.dir *= -1;
    ride.turn = 0;
  };

  const stationName = name => (/\bstation$/i.test(name.trim()) ? name : `${name} station`);
  const far = m => (m < 1000 ? `${Math.max(10, Math.round(m / 10) * 10)} m` : `${(m / 1000).toFixed(1)} km`);
  function where(close) {
    const { s } = ride, { path, windows, hints } = R, w = windows.find(q => apart(q.s, s) < q.len / 2 + 40) ?? hints.find(q => !windows.some(o => o.kind === q.kind) && apart(q.s, s) < 60);
    if (w) return HINTS[w.kind] ?? w.kind;
    const p = path.sample(s);
    if (p.under) return `${Math.max(1, Math.round(p.ground - p.y))} m underground`;
    if (close) return '';
    let best = 500, name = null;
    for (const q of Object.values(SITES)) { const d = hypot(q.x - p.x, q.z - p.z) - q.r; if (d < best && DISTRICTS[q.district]) { best = d; name = q.district; } }
    return !name ? 'Over open ground' : name === 'outskirts' ? DISTRICTS[name].title : `${DISTRICTS[name].title} district`;
  }
  let shown = '', hudAt = 0, runAt = 0;
  function hud(wrapped = false) {
    if (shown && performance.now() - hudAt < 250) return;
    hudAt = performance.now();
    const { s, dir } = ride, { path, name } = R, { closed, len, stops, sights } = path, { stands, stop, end } = R.clock.state(ride.t), way = q => dir * to(s, q.s);

    // The meters to each mark ahead of the train and behind it. A train stands up to 2 m off its stop, so within 3 m
    // a mark is behind only if the train stood there last, or its clock says that the train has just left.

    if (stands) ride.last = stop; else if (ride.last && abs(way(ride.last)) > 3) ride.last = null;
    const marks = stops.length ? stops : sights, passed = q => { const t = stops.length && times(q, dir); return t && t[0] < t[1]; }, left = q => { const d = way(q); return abs(d) > 3 ? d : q === ride.last || passed(q) ? -1e-3 : 0; };
    const ahead = q => { const d = left(q); return d >= 0 ? d : closed ? d + len : Infinity; }, behind = q => { const d = -left(q); return d > 0 ? d : closed ? d + len : Infinity; };
    const least = (list, f) => list.reduce((a, q) => (f(q) < a.d ? { q, d: f(q) } : a), { q: null, d: Infinity }), next = least(marks, ahead), prev = least(marks, behind), pass = sights.find(q => apart(q.s, s) < SPAN && !(stops.length && [next.q, prev.q].some(o => o && sameName(o.name, q.name))));
    const togo = next.q ? next.d : dir > 0 ? len - s : s, gone = prev.q ? prev.d : dir > 0 ? s : len - s;

    // The train's mark runs from the last stop, or sight, to the next. It stays at the end of its way while the train stands.

    if (!stands && ride.rate) ride.rode = true;
    const p = stands ? +!!ride.rode : clamp(gone / (gone + togo || 1), 0, 1), coming = `Next: ${next.q?.name ?? 'end of the line'}`, passing = pass && `Passing ${pass.name.replace(/^The /, 'the ')}`;
    $('mTrack').classList.toggle('jump', p < runAt);
    $('mTrack').style.setProperty('--p', runAt = p);
    const w = ride.wait, others = stands && !w ? changesAt(stop) : [];
    const txt = ride.held || wrapped ? [stands && stop ? stationName(stop.name) : coming, 'Building the tunnel ahead. The train goes on in a moment.']
      : w ? [stationName(w.stop.name), `Waiting for the ${name} train`]
      : stands ? [stop ? stationName(stop.name) : 'End of the line', end && stop ? `End of the line · ${coming}` : coming]
      : !marks.length && closed ? [name, where()]
      : !stops.length && pass && next.q ? [passing, `${coming}, ${far(togo)}`]
      : [coming, [far(togo), stops.length && passing || where(togo < 500)].filter(Boolean).join(' · ')];
    $('mFlip').disabled = w ? w.opts.length < 2 : end;
    const key = [name, ...txt, ...others.map(o => o.R.id)].join('|');
    if (key === shown) return;
    shown = key;
    panel.style.setProperty('--c', R.color ?? 'var(--accent)');
    $('mLine').textContent = name;
    $('mChange').hidden = !others.length;
    $('mChange').replaceChildren(...others.map(o => {
      const b = Object.assign(document.createElement('button'), { textContent: `Change to ${o.R.name}`, onclick: () => change(o) });
      b.style.setProperty('--c', o.R.color);
      return b;
    }));
    [$('mNext').textContent, $('mWhere').textContent] = txt;
  }

  // The hint to look around shows until the rider has dragged the view once. New Angeles' rides share it.

  function hint(done) {
    let looked = !!done;
    try { if (done) localStorage.setItem('rideLooked', '1'); looked ||= !!localStorage.getItem('rideLooked'); } catch {}
    $('mLook').hidden = looked;
  }

  // Letting go of a place brings the look back within half a turn, so the ease back to the heading takes the short way.

  function unfocus() {
    if (!ride?.focus) return;
    const w = near(0, ride.yaw) - ride.yaw;
    Object.assign(ride, { focus: null, fa: null, fp: null, yaw: ride.yaw + w, ey: ride.ey + w });
  }

  // ---------- input ----------
  // A drag turns the view as if it grabbed the world. A second finger changes nothing.

  const press = e => { if (!drag && e.button === 0) { drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; if (ride) ride.idle = 0; try { canvas.setPointerCapture(e.pointerId); } catch {} } };
  const move = e => {
    if (!ride || drag?.id !== e.pointerId) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && hypot(dx, dy) <= 5) return;
    if (!drag.moved) { drag.moved = true; hint(true); }
    look(dx * .005, dy * .004);
    drag.x = e.clientX; drag.y = e.clientY;
  };
  const lift = e => { if (drag?.id === e.pointerId) drag = null; };
  const look = (y, p) => { unfocus(); ride.yaw = clamp(ride.yaw + y, -PI, PI); ride.pitch = clamp(ride.pitch + p, -1.2, 1.2); ride.idle = 0; };
  const keys = e => {
    if (!ride || e.target.matches?.('input, textarea, select')) return;
    const turn = { ArrowLeft: [.12, 0], ArrowRight: [-.12, 0], ArrowUp: [0, .08], ArrowDown: [0, -.08] }[e.key];
    if (turn) { e.preventDefault(); look(...turn); }
    if (e.key === 'Escape') leave();
  };
  function listen(add) {
    const f = add ? 'addEventListener' : 'removeEventListener';
    canvas[f]('pointerdown', press);
    window[f]('pointermove', move); window[f]('pointerup', lift); window[f]('pointercancel', lift); window[f]('keydown', keys);
  }

  // ---------- review ----------
  // Review mode (engine/review.js) pauses and scrubs a ride over one round of its clock: a loop's lap, or a line's way
  // out and back. Its seconds run the way the train goes, so a loop ridden against the route counts its clock down. A
  // stop's tick marks the train's arrival there. Ticks are cached per clock, so a retimed ride gets new ones. The ride stays on
  // the scrubber through its dissolves.

  const wrap = (v, n) => ((v % n) + n) % n, ticked = new WeakMap();
  const ticks = () => {
    const c = R.clock, k = ride.sign;
    if (!ticked.has(c)) ticked.set(c, {});
    const all = ticked.get(c);
    if (!all[k]) {
      const { round, state } = c, out = [];
      let was = null;
      for (let u = 0; u < round; u += .5) {
        const { stands, stop } = state(k * u), at = stands ? stop : null;
        if (at && at !== was) out.push({ t: u, name: at.name });
        was = at;
      }
      all[k] = out;
    }
    return all[k];
  };
  // A link's t holds at the pace it was made with. At another pace the train goes to the link's place s, heading h.

  const linkAt = q => {
    const t = +q.get('t') || 0, s = q.get('s'), c = R.clock;
    if (s == null || abs(c.state(ride.sign * t).s - +s) < 1) return t;
    return wrap(ride.sign * c.when(+s, +q.get('h') || 1), c.round);
  };
  PATHS.tubelev = {
    kind: 'tubelev',
    live: () => !!ride && !ride.exit,
    name: () => `${R.name}${ride.sign < 0 ? ' (reverse)' : ''}`,
    sub: () => $('mNext').textContent,
    len: () => R.clock.round,
    at: () => wrap(ride.sign * ride.t, R.clock.round),
    paused: () => !!ride.paused,
    pause(on) { if (!!ride.paused !== on) $('mPause').click(); },
    seek(u) {
      if (ride.going) return;
      ride.t += ride.sign * (u - PATHS.tubelev.at());
      cuts++;
      const now = R.clock.state(ride.t);
      Object.assign(ride, { s: now.s, dir: now.dir * ride.sign, rate: 0, blend: null, wait: null, going: false, turn: 1, again: false, last: null, rode: false });
      shown = '';
      this.pause(true);
    },
    ticks,
    stop: () => leave(),
    link: () => { const now = R.clock.state(ride.t); return { beanstalk: 'moon', ride: R.id, t: +PATHS.tubelev.at().toFixed(2), dir: ride.sign, s: +now.s.toFixed(1), h: now.dir }; },

    // A page opened on this link boards the ride itself (RIDE_LINK in beanstalk.js), so the first start waits for that.

    async start(q) {
      const id = q.get('ride'), mine = () => !!ride && R.id === id && !ride.exit;
      if (!rides.some(r => r.id === id)) throw new Error(`no tube-lev ride ${id}`);
      if (!boarded && new URLSearchParams(location.search).get('ride') === id) for (let i = 0; i < 1200 && !mine(); i++) await new Promise(ok => setTimeout(ok, 100));
      if (!mine()) { if (ride) release(); (on.depart ?? start)({ ride: id, cut: true }); for (let i = 0; i < 100 && !ride; i++) await new Promise(ok => setTimeout(ok, 50)); }
      if (!ride) throw new Error(`the ${id} ride did not start`);
      ride.sign = R.path.closed && +q.get('dir') < 0 ? -1 : 1;
      PATHS.tubelev.seek(linkAt(q));
    },
  };

  return {
    rides, start, leave, release, frame,

    // The changes at a stop, and one change, for the checks.

    changesAt, change,

    // Compiles the cab's material before the first ride. compile(scene) compiles a scene for the frames' target.

    warm(compile) { const sc = new THREE.Scene().add(cab.group), done = compile(sc); sc.remove(cab.group); return done; },

    // The ride on now, or the last one, for the checks.

    get now() { return R; }, get path() { return R.path; }, get clock() { return R.clock; }, get windows() { return R.windows; },
    get on() { return !!ride; },

    // The place an open card shows, or null, where on the screen it should stand, and whether the rider wants place
    // labels.

    focus(at) { if (!ride) return; if (at && !ride.wait) ride.focus = at.clone(); else unfocus(); },
    aim(off) { if (ride) ride.off = off; },

    // Whether the rider is leaving the train, and whether the rider stands below ground on a platform or while boarding.

    leaving: () => !!ride && (!!ride.exit || panel.hidden),

    // For the tunnel's late pieces: whether the picture before the ride must stay, whether the train waits, whether the rider
    // looks round, and the order of the pieces.

    get blind() {
      if (!ride?.veil || ride.exit) return false;
      ride.veil = around(R, place()).length > 0;
      if (ride.veil) hud(true); else shown = '';
      return ride.veil;
    },
    get held() { return !!ride?.held; },
    get looking() { return !!drag || !!ride && ride.idle < .4; },
    rank,
    under: () => !!ride && !!(ride.wait || ride.blend) && R.path.sample(place()).under,
    labels: () => !quiet,
    get state() { return ride; },
    inside: () => !!ride && !ride.exit && !ride.blend && !(ride.wait?.move.t < 1) && !!(api?.inside?.(cam) ?? false),

    // The light mode's exposure and bloom, turned to the tunnel's own underground.

    exposure: e => (ride && !ride.exit ? lerp(e, DEEP.exposure, deep()) : e),
    bloom(o) { if (ride && !ride.exit) { const k = deep(); for (const p of ['strength', 'radius', 'threshold']) o[p] = lerp(o[p], DEEP[p], k); } return o; },
  };
}
