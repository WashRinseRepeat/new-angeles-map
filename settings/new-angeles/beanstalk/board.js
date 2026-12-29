// Boarding the Beanstalk in the Root, and leaving it there.
// Up: the camera leaves the map, passes the Root's west side and drops behind the front of a Southwest Line train. The
// train brakes into the terminal through the gatehouse. The camera flies on out of the terminal into the hall, watches a
// pod rise from the well to the visitor gate, looks up the hall, and goes through the scanners and over the bridge into
// the pod. The pod starts slowly, climbs past the shops and windows and leaves through the crown. The climb (climb.js)
// takes over above it at the same height and speed, where beanstalk.js rides on.
// Down: the same way back, on the same face. The camera leaves with the train and pulls up past the Root's west side to
// the map's start view, where the map takes over.
// The interior (landmarks/root/interior.js) swaps with the city by its own rule: in the gatehouse behind a closed curtain,
// and at the crown's opening while the rider looks up at the sky. pops counts swaps anywhere else. Heights are meters
// over the Root's ground, as in climb.js; places are x and z from the Root and y in world meters. The way, the times and
// the camera's moves are INVENTED.

import * as THREE from 'three';
import { CENTRE_API } from '../../../engine/api.js';
import { CENTRE } from '../../../engine/core.js';
import { groundAt } from '../../../engine/relief.js';
import { driveTrain, freeTrain } from '../../../engine/ride.js';
import { DOOR, HANG, R as PR } from '../landmarks/pod.js';
import { GATE, JOIN, SLOW, up as clockUp } from '../landmarks/root/clock.js';
import { CROWN } from '../landmarks/root-shape.js';
import { EYE, houseFrame } from '../landmarks/root-station.js';
import { IN } from './climb.js';

const smooth = THREE.MathUtils.smoothstep, smoother = THREE.MathUtils.smootherstep, clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
const D2R = Math.PI / 180, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

// TAIL is the stretch past the join where the view blends into the climb's. LAUNCH.slow picks the start from the gate: 1
// is the slow start of the hall's other pods, SLOW seconds to the join, and 0 the older launch, QUICK seconds. It is a
// trial, so the tuning panel's Ride tab switches it.

export const TAIL = 1.5, LAUNCH = { slow: 1 };
const QUICK = 6.6, SKY = 12;

// The rider boards to BACK, in from the pod's middle, where the cabin's window shows in its frame. As the pod climbs the
// rider steps up to the glass, so the frame leaves the view before the shops end.

const BACK = { x: -1.2, z: .9, from: GATE + 2, to: GATE + 75 };

// A cubic through keys { t, v: [...] } at their times. Inner keys take a slope from both neighbours, weighted by
// the gaps, so uneven gaps do not overshoot. End keys rest unless a key sets its slope m.

function keyed(keys) {
  const n = keys.length, D = keys[0].v.length;
  const m = keys.map((k, i) => {
    if (k.m) return k.m;
    if (i === 0 || i === n - 1) return new Array(D).fill(0);
    const a = keys[i - 1], b = keys[i + 1], ha = k.t - a.t, hb = b.t - k.t;
    return k.v.map((v, j) => ((v - a.v[j]) / ha * hb + (b.v[j] - v) / hb * ha) / (ha + hb));
  });
  return (t, out = []) => {
    if (t <= keys[0].t || t >= keys[n - 1].t) { const k = keys[t <= keys[0].t ? 0 : n - 1]; for (let j = 0; j < D; j++) out[j] = k.v[j]; return out; }
    let i = 0;
    while (t > keys[i + 1].t) i++;
    const a = keys[i], b = keys[i + 1], h = b.t - a.t, u = (t - a.t) / h, u2 = u * u, u3 = u2 * u;
    const h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = 3 * u2 - 2 * u3, h11 = u3 - u2;
    for (let j = 0; j < D; j++) out[j] = h00 * a.v[j] + h10 * h * m[i][j] + h01 * b.v[j] + h11 * h * m[i + 1][j];
    return out;
  };
}

// Yaw and pitch from one point to another, as the camera's YXZ angles.

const aim = (p, q) => { const dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2]; return [Math.atan2(-dx, -dz), Math.atan2(dy, Math.hypot(dx, dz))]; };
const key = (t, p, a, m) => ({ t, v: [...p, ...a], m });

// Keys turn their yaw the short way from the key before.

function unwrap(keys) {
  for (let i = 1; i < keys.length; i++) keys[i].v[3] = keys[i - 1].v[3] + wrap(keys[i].v[3] - keys[i - 1].v[3]);
  return keys;
}

// ---------- the boarding ----------
// board(up) sets up both runs; up is the climb (climb.js). It returns null without the interior or the line's terminal.

export function board(up) {
  const hall = CENTRE_API.interior, F = houseFrame();
  if (!hall || !F) return null;
  const OX = CENTRE.x, OZ = CENTRE.y, G = groundAt(OX, OZ), LINE = F.route;

  // The join: the climb's time tJ at JOIN meters. law(u) is the clamp's height u seconds after the gate. Its power makes
  // the speed at the join the climb's own.

  let a = 4, b = 13;
  for (let i = 0; i < 50; i++) { const m = (a + b) / 2; if (up.heightAt(m) < JOIN) a = m; else b = m; }
  const tJ = b, vJ = (up.heightAt(tJ + .005) - up.heightAt(tJ - .005)) / .01;
  const law = (u, T) => GATE + (JOIN - GATE) * clamp(u / T, 0, 1) ** (vJ * T / (JOIN - GATE));

  // tr(s, dy) lies dy over the line's deck, s meters from its end inside the Root. A train stands with its centre at STOP.

  const tr = (s, dy) => { const p = LINE.curve.getPointAt(clamp(s / LINE.len, 0, 1)); return [p.x - OX, p.y + dy, p.z - OZ]; }, STOP = F.stop;
  const soft = x => 12 * Math.log1p(Math.exp(clamp(x / 12, -40, 40)));
  const at = (x, y, z) => [x, G + y, z];

  // Where the rider stands in the cabin at the gate, the pod's door from outside and from just inside, and the lane of the
  // bridge in front of it.

  const LANE = HANG[2], sill = GATE + HANG[1] + DOOR.y + .25;
  const stand = at(BACK.x, GATE + IN.y, LANE + BACK.z);
  const atDoor = at(-PR - 1.6, sill, LANE), inDoor = at(-PR + .7, sill, LANE);

  // The rider faces the south window, straight out from the tether.

  const YAW = 0;

  // ---------- up ----------
  // Times in seconds from the click: over the train at TRAIN, through the gatehouse at GH, out of the terminal at HALL, at
  // the scanners at SCAN, in the cabin at SEAT, and the pod starts at KICK. The climb takes over at J. The pod reaches the
  // gate 6 s before KICK and the gangway draws back 1.4 s before it (clock.js).

  const U = { TRAIN: 2.7, GH: 4.6, HALL: 7.3, SCAN: 11.9, SEAT: 15.75, KICK: 15.9, DOOR: 14.6, get J() { return this.KICK + (LAUNCH.slow ? SLOW : QUICK); } };

  // Where the camera is along the line while it flies in and out. The train keeps its front 14 m ahead of the camera and
  // comes to rest, or starts, on its own.

  const inS = keyed([{ t: 0, v: [300 + 125 * U.TRAIN], m: [-125] }, { t: U.TRAIN, v: [300], m: [-125] }, { t: 3.95, v: [152], m: [-108] }, { t: U.GH, v: [92], m: [-74] }, { t: 5.2, v: [60], m: [-38] }, { t: 6.2, v: [28], m: [-26] }, { t: U.HALL, v: [2], m: [-20] }]);
  const _s = [], sIn = s => inS(s, _s)[0], trainIn = s => STOP + soft(sIn(s) - STOP + 15.5);

  function upKeys(from) {
    const on = [], v = (p, q, dt) => [...q.map((w, i) => (w - p[i]) / dt), 0, 0];
    const look = at(0, 47, 6);

    // The way passes the towers southwest of the Root, which stand up to 280 m. The view stays on the Root, and over the
    // train it looks at the gap between the legs.

    for (let t = U.TRAIN; t < U.HALL - .01; t += .23) {
      const s = sIn(t), dy = lerp(5.2, 7.5, smooth(s, 150, 300)), p = tr(s, dy), w = smooth(s, 40, 0);
      on.push(key(t, p, aim(p, tr(Math.max(s - 60, 0), dy - 1).map((c, i) => lerp(c, look[i], w ** .5)))));
    }
    const d = v(tr(sIn(U.TRAIN) + 2, 7.5), tr(sIn(U.TRAIN), 7.5), 2 / 125);
    on[0].m = [d[0], -20, d[2], 0, 0];
    const f = tr(2, 5.2), up1 = [-45, G + 44.2, 34], up2 = [-45, G + 43, 21.5];
    return unwrap([
      key(0, from.p, from.a),
      key(1.15, [-330, G + 560, -260], aim([-330, G + 560, -260], at(-20, 330, 60))),
      key(2.05, [-430, G + 190, 190], aim([-430, G + 190, 190], at(-20, 150, 20))),
      ...on,
      key(U.HALL, f, aim(f, at(0, 52, 6))),
      key(8.5, up1, aim(up1, at(0, 52, 8))),
      key(9.9, up2, [aim(up2, at(0, 50, 6))[0], 50 * D2R]),
      key(11, [-43, G + 42.5, 13], [-78 * D2R, 6 * D2R]),
      key(U.SCAN, at(-36.5, 42.3, LANE), [-Math.PI / 2, 1 * D2R]),
      key(13.1, at(-21.5, 42.15, LANE), [-Math.PI / 2, 2 * D2R]),
      key(14, atDoor, [-Math.PI / 2, 0]),
      key(14.35, inDoor, [-Math.PI / 2, 0]),
      key(U.SEAT, stand, [-Math.PI + YAW, hornPitch(stand[1] - G)]),
    ]);
  }

  // The rider's pitch by the eye's height e: level at the gate, up the shops and windows, higher through the throat, and
  // out over the crown, where it comes down to the city.

  const hornPitch = e => lerp(lerp(lerp(5, 27, smooth(e, 42, 130)), 42, smooth(e, CROWN - 60, CROWN - 6)), 0, smooth(e, CROWN + 12, CROWN + 80)) * D2R;

  // ---------- down ----------
  // Times from the run's start, TAIL seconds before the join. The pod brakes to the gate by CLAMP. The camera steps out,
  // looks up the hall, reaches the terminal by TERM and the open city by CITY, and is at the map's start view by END.

  const down = () => { const C = TAIL + (LAUNCH.slow ? SLOW : QUICK); return { CLAMP: C, TERM: C + 7.4, GH: C + 9.45, CITY: C + 10.3, END: C + 16 }; };
  const outS = D => keyed([{ t: D.TERM, v: [2], m: [16] }, { t: D.TERM + 1.15, v: [30], m: [32] }, { t: D.GH, v: [84], m: [60] }, { t: D.CITY, v: [150], m: [92] }, { t: D.END, v: [150 + 92 * (D.END - D.CITY)], m: [92] }]);

  function downKeys(L, D, along) {
    const c = D.CLAMP, on = [], end = [L.C.x - OX, L.C.y, L.C.z - OZ], look = [L.T.x - OX, L.T.y, L.T.z - OZ], fin = aim(end, look);
    for (let t = D.TERM + .2; t < D.CITY + .01; t += .23) {
      const s = along(t, _s)[0], p = tr(s, 5.2), q = tr(s + 60, 4.2);
      on.push(key(t, p, aim(p, q)));
    }
    const last = on.at(-1), s1 = along(last.t, _s)[0], yaw = k => last.v[3] + wrap(fin[0] - last.v[3]) * k, p1 = tr(s1 + 45, 34), f = tr(2, 5.2);
    return unwrap([
      key(c, stand, [Math.PI + YAW, hornPitch(stand[1] - G)]),
      key(c + 1.2, inDoor, [Math.PI / 2, 0]),
      key(c + 1.55, atDoor, [Math.PI / 2, 14 * D2R]),
      key(c + 2.4, at(-14, 41.8, LANE), [Math.PI / 2, 42 * D2R]),
      key(c + 3.2, at(-23, 42.2, LANE), [Math.PI / 2, 26 * D2R]),
      key(c + 4.2, at(-36.5, 42.3, LANE), [96 * D2R, 3 * D2R]),
      key(c + 5.2, at(-42.5, 42.8, 17), [165 * D2R, 6 * D2R]),
      key(c + 6.3, at(-37, 44, 36), aim(at(-37, 44, 36), tr(24, 4))),
      key(D.TERM, f, aim(f, tr(40, 4.6))),
      ...on,
      key(D.CITY + .75, p1, [yaw(.15), 2 * D2R]),
      key(D.CITY + 1.9, [-222, G + 200, 10], [yaw(.4), -8 * D2R]),
      key(D.CITY + 3.5, [lerp(-222, end[0], .32), lerp(G + 200, end[1], .5), lerp(10, end[2], .4)], [yaw(.8), -18 * D2R]),
      key(D.END, end, fin),
    ]);
  }

  // ---------- runs ----------
  // A run poses the map's camera for its clock s, places the rider's pod and the train, and gives the interior its time.
  // low says that the camera is by the Root or in it, where a cancelled run cuts back to the map. view is the map's camera
  // { C, T, Q } a run up starts from, or the view { C, T } a run down ends on.

  const _e = new THREE.Euler(0, 0, 0, 'YXZ'), _d = new THREE.Vector3(), out = [];
  function start(dir, cam, view) {
    const D = down(), T = D.CLAMP - TAIL, J = U.KICK + T;
    const run = { dir, s: 0, T, J, D, pops: 0, log: [], inside: null, low: false, keys: null, hop: 0, END: dir > 0 ? J + TAIL : D.END, land: dir > 0 ? null : view };
    if (dir > 0) {
      _e.setFromQuaternion(view.Q, 'YXZ');
      run.keys = keyed(upKeys({ p: [view.C.x - OX, view.C.y, view.C.z - OZ], a: [_e.y, _e.x] }));
    } else {
      run.along = outS(D);
      run.keys = keyed(downKeys(view, D, run.along));
    }
    return Object.assign(run, {
      // The climb's time while the run covers it, for the HUD and the hand back to beanstalk.js.
      t: () => (dir > 0 ? tJ + Math.max(0, run.s - J) : tJ + Math.max(0, TAIL - run.s)),
      pose: c => pose(run, c),
      stop: () => { hall.ride(null); hall.view(null); CENTRE_API.openCrown(false); freeTrain(LINE); },
    });
  }

  function pose(run, cam) {
    const { s, D, T, J } = run, upward = run.dir > 0, u = upward ? s - U.KICK : D.CLAMP - s;
    const riding = u > 0;
    let h = GATE;
    if (riding) h = horn(run, cam, u, u - T);
    else {
      run.keys(s, out);
      cam.position.set(OX + out[0], out[1], OZ + out[2]);
      cam.quaternion.setFromEuler(_e.set(out[4], out[3], 0));
    }
    cam.updateMatrixWorld();

    // The train.

    driveTrain(LINE, upward ? trainIn(Math.min(s, U.HALL)) : STOP + soft(run.along(s, _s)[0] - STOP - 15.5), upward ? -1 : 1);

    // The pod keeps the timetable up to the gate. Inside it the camera sees the cabin, and the hull is
    // off. Once the eye is at the glass the cabin goes too, before a higher view could reach its ceiling.

    const y = riding ? h : upward ? clockUp(u) : GATE, py = G + y + HANG[1], eye = cam.position, flat = Math.hypot(eye.x - OX - HANG[0], eye.z - OZ - HANG[2]);
    const door = upward ? smoother(s, U.KICK - 4.6, U.KICK - 4) - smoother(s, U.DOOR + .2, U.DOOR + .8) : smoother(s, D.CLAMP + .05, D.CLAMP + .5);
    const within = flat < PR && Math.abs(eye.y - py) < 13;
    hall.ride({
      t: upward ? u : D.CLAMP - T - TAIL + s - 40, alone: !upward, ...(!upward && { bridge: smoother(s, D.CLAMP + .1, D.CLAMP + .9) }),
      pod: within && y > BACK.to ? null : { y, door, within },
    });

    // The interior stays until the eye is clear of the plaza's low blocks, SKY meters over the crown, where the view holds
    // only sky. The dome and the cap over the opening give way to the pod.

    const e = cam.position.y - G, over = riding && e > CROWN - 40 && e < CROWN + SKY, isIn = over || hall.inside(cam.position, cam.getWorldDirection(_d));
    hall.view(over || null);
    CENTRE_API.openCrown(isIn || riding && e > 200 && e < CROWN + 130);
    if (run.inside != null && isIn !== run.inside) swap(run, cam, e);
    run.inside = isIn;
    run.low = isIn || e < 420 && Math.hypot(cam.position.x - OX, cam.position.z - OZ) < 700;
    return { h: y, eye: e };
  }

  // A swap is out of sight in the gatehouse, between its two curtains, and at the crown's opening while the view's lower
  // edge points over the horizon.

  function swap(run, cam, e) {
    const dx = cam.position.x - F.p.x, dz = cam.position.z - F.p.z, along = dx * Math.cos(F.a) + dz * Math.sin(F.a);
    const gate = e < 60 && along > EYE[0] - 8 && along < EYE[1] + 1, crown = e > CROWN && _e.setFromQuaternion(cam.quaternion, 'YXZ').x - cam.fov * D2R / 2 > 0;
    run.log.push([+run.s.toFixed(2), gate ? 'gatehouse' : crown ? 'crown' : 'open', +along.toFixed(1), +e.toFixed(1)]);
    if (!gate && !crown) run.pops++;
  }

  // On the start the eye rides in the pod, looking out and up the wall. d is the seconds past the join. Within the last
  // seconds before it and TAIL after it the view blends into the climb's own at the same time.

  function horn(run, cam, u, d) {
    const t = tJ + Math.max(0, d), h = d > 0 ? up.heightAt(t) : law(u, run.T);
    let yaw = Math.PI + YAW, pitch = hornPitch(h + IN.y);
    const k = 1 - smooth(h, BACK.from, BACK.to);
    cam.position.set(OX + lerp(IN.x, BACK.x, k), G + h + IN.y, OZ + lerp(IN.z, LANE + BACK.z, k));
    const w = smoother(d, -1.2, TAIL);
    if (w > 0) {
      up.pose(t, h);
      _e.setFromQuaternion(up.cam.quaternion, 'YXZ');
      yaw += wrap(_e.y - yaw) * w; pitch = lerp(pitch, _e.x, w);
      if (d > 0) cam.position.set(OX + up.cam.position.x, G + h + up.cam.position.y, OZ + up.cam.position.z);
    }
    cam.quaternion.setFromEuler(_e.set(pitch, yaw, 0));
    return h;
  }

  return { tJ, U, down, start, law };
}
