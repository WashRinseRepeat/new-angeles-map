// The flight from the Castle to the Moon, and back, as a leg of beanstalk.js. One unbroken shot in 90 seconds:
//   0-16    the ferry leaves its berth nose first, lights its drive, swings round the Castle and leaves it, seen looking back
//   16-41   down the tether to Earth under a steady burn. Earth shrinks while the ferry pings it
//   41-58   a slow turn through empty sky to the Moon, which grows until it fills the view. The drive goes out, the ferry
//           turns tail first (FLIP), and the drive lights again and brakes
//   58-68   behind the Moon: no sun, no Earth, no echo, only stars
//   68-90   Earth rises, then the sun. The ferry comes in low over the colony, brakes lying level, stands upright over
//           the pad and lands at Starport Kaguya. The visitor gets the camera 0.3 s after touchdown (END).
//
// The port then lowers the ferry into its hangar (land/kaguya.js), and that runs on under the explorer. On a flight home
// the clock runs down: the view glides to the port, the hangar brings the ferry up, the ferry stands still, the engines
// light (IGNITE), and it lifts off at TOUCH. It climbs on a path of its own, nose first, that joins the way in at JOIN.
// It turns once, at FLIP, then brakes tail first and backs into its berth in the pose it left in.
//
// In lunar night (moon.light 'earth') the sun never rises: Earth comes up nearly full, the colony's lights spread over
// the dark plain, and the whole Moon on the way shows its night side with Heinlein's lights on it.
//
// Two sets of axes. Until SWITCH the trip runs in the Castle's: meters from the rock's center, y up the tether. From
// SWITCH it runs in the colony's (ground.js). The switch happens in the dark behind the Moon, where the eye has only
// the stars and the black edge of the ground, and both stand still through it: the stars turn with the axes, and
// height, pitch and speed carry over.
//
// The ferry holds its place in the picture while the universe turns behind it. So the camera is the view direction
// (a chain of targets, LOOK) and the distance from the ferry (AWAY). The ferry's own shape is in ferry.js.
// Distances and sizes of Earth, the Moon and the tether are true. Times and the path are INVENTED.

import * as THREE from 'three';
import { MOON, MOON_WIDE, R as RE, SUN } from '../space.js';
import { tether } from '../midway.js';
import { glowMaterial } from '../castle/port/ships.js';
import { burn, burnLight, ferryShip } from './ferry.js';
import { EARTH as EARTH_M, EARTH_WIDE, RM, SUN as SUN_M, bearing } from './ground.js';
import { RK, globe as makeGlobe } from './globe.js';
import { capped } from './kit.js';

const { smoothstep: smooth, smootherstep: smoother, clamp, lerp } = THREE.MathUtils, D = Math.PI / 180, V = THREE.Vector3;

export const SWITCH = 65, LIMB = 61.5, TOUCH = 89.6, END = TOUCH + .3, JOIN = 70, IGNITE = TOUCH + 2.8, STILL = IGNITE + 1.6, GLIDE = 4.5, EARLY = 1.5;

// The ferry turns end over end during FLIP and coasts at an even speed. The drive burns from BURN to CUT and from RELIT
// on. A flight home runs the same marks backward.

const FLIP = [43.2, 48.8], BURN = 3.4, CUT = 42.9, RELIT = 48.9;
const LIGHT = 299792.458, ALTK = 70002.55, ANCHOR = -2550;

// Review chapters by start second, latest first. chapter() adds the flight home's pad steps before BACK.

const OUT = [[TOUCH, 'Touchdown'], [85.6, 'Turning upright'], [76.4, 'Braking to land'], [68, 'Earthrise'], [58, 'Behind the Moon'], [RELIT, 'Braking at the Moon'], [CUT, 'Turning tail first'], [16, 'Down the tether'], [0, 'Leaving the Castle']];
const BACK = [[68, 'Climb'], [58, 'Behind the Moon'], [RELIT, 'Leaving the Moon'], [CUT, 'Turning tail first'], [16, 'Braking to the Castle'], [BURN, 'Round the Castle'], [0, 'Backing into the berth']];

// A cubic through keys [t, value] that never overshoots.

function keyed(keys) {
  const n = keys.length, x = keys.map(k => k[0]), y = keys.map(k => k[1]), d = [], m = [];
  for (let i = 0; i < n - 1; i++) d[i] = (y[i + 1] - y[i]) / (x[i + 1] - x[i]);
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]);
  m[0] = d[0]; m[n - 1] = d[n - 2];
  return t => {
    if (t <= x[0]) return y[0];
    if (t >= x[n - 1]) return y[n - 1];
    let i = 0;
    while (t > x[i + 1]) i++;
    const h = x[i + 1] - x[i], s = (t - x[i]) / h, a = s * s * (3 - 2 * s), b = s * (1 - s);
    return y[i] * (1 - a) + y[i + 1] * a + h * b * (m[i] * (1 - s) - m[i + 1] * s);
  };
}

export function flight(body, moon, far, fov) {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(fov, innerWidth / innerHeight, 1, 4e6);
  scene.name = 'flight';

  // ---------- the way out, in the Castle's axes ----------

  // The berth, out of the port's slot, round the sunlit side of the rock and off toward the Moon. dir is the line of
  // flight, up points away from the sun, and side lies across both.

  const at = (θ, φ, r) => new V(Math.sin(θ * D) * Math.cos(φ * D), -Math.cos(θ * D), Math.sin(θ * D) * Math.sin(φ * D)).multiplyScalar(r);
  const c = at(104, 150, 1), Y = new V(0, -1, 0).cross(c).normalize().cross(c).normalize(), X = Y.clone().cross(c);
  const face = body?.rock ? body.rock.radius(c) + 120 : 2230;
  const berth = c.clone().multiplyScalar(face - 46).addScaledVector(X, 54).addScaledVector(Y, -132);
  const start = at(84, 8, 6800), span = 380760e3, center = MOON.clone().multiplyScalar(span);
  const up = SUN.clone().addScaledVector(MOON, -SUN.dot(MOON)).normalize().negate();

  // The line from start touches the orbit at tangent, so dir and up are square to each other there and the ferry enters
  // the orbit without a step.

  const LOW = 80e3, toMoon = center.clone().sub(start), far0 = toMoon.length(), rise0 = Math.asin((RM + LOW) / far0);
  toMoon.divideScalar(far0);
  up.addScaledVector(toMoon, -up.dot(toMoon)).normalize();
  const dir = toMoon.clone().multiplyScalar(Math.cos(rise0)).addScaledVector(up, Math.sin(rise0)), run = far0 * Math.cos(rise0);
  up.multiplyScalar(Math.cos(rise0)).addScaledVector(toMoon, -Math.sin(rise0));
  const side = new V().crossVectors(dir, up);
  const curve = new THREE.CatmullRomCurve3([
    berth, berth.clone().addScaledVector(c, 90), berth.clone().addScaledVector(c, 420), at(100, 128, 3350), at(88, 92, 3900), at(82, 48, 4900), start, start.clone().addScaledVector(dir, 2600),
  ], false, 'centripetal');
  curve.arcLengthDivisions = 900;
  const lens = curve.getLengths(), cEnd = (() => { let u = 1; for (let i = 0; i < 40; i++) u = clamp(u - (curve.getPoint(u).sub(start).dot(dir)) / 2600 * .14, 0, 1); return u; })();
  const arc = lens[Math.round(cEnd * 900)], total = arc + run;

  // How far the ferry has come, in meters. The keys run on a scale that is even for both ends, so it creeps out of
  // the berth, rushes through the emptiness and slows toward the Moon.

  const near = 20, slow = 1.2e5, squash = s => Math.log((s + near) / (total - s + slow)), open = u => { const e = Math.exp(u); return (e * (total + slow) - near) / (1 + e); };
  const gone = keyed([[0, 0], [1, .4], [4.2, 170], [7, 1700], [9.6, 5600], [12, 13e3], [14.5, 7e4], [17.5, 9e5], [21, 1.05e7], [25.5, 4.4e7], [33, 1.13e8], [38, 1.69e8], [42, 2.18e8], [45.5, 2.62e8],
    [49, 3.06e8], [53, 3.475e8], [57, 3.735e8], [59.5, 3.79e8], [LIMB, total]].map(([t, s]) => [t, squash(s)]));
  const PSI = (open(gone(LIMB)) - open(gone(LIMB - .02))) / .02 / (RM + LOW);
  const _p = new V(), _q = new V(), _r = new V();
  function outward(t, p) {
    if (t >= LIMB) {
      const a = (t - LIMB) * PSI;
      return p.copy(center).addScaledVector(up, Math.cos(a) * (RM + LOW)).addScaledVector(dir, Math.sin(a) * (RM + LOW));
    }
    const s = Math.max(0, open(gone(t)));
    if (s >= arc) return p.copy(start).addScaledVector(dir, s - arc);
    return curve.getPoint(curve.getUtoTmapping(0, s), p);
  }

  // A flight home starts at home on the clock. rested is where the hangar stands then, in seconds after touchdown (20.5 is
  // shut), unless review mode pins it. The hangar needs lift seconds to bring the ferry up, and starts and stops softly. It
  // starts EARLY seconds before the view's glide ends.

  let homeward = false, rested = 20.5, lift = 0, home = STILL, pinned = null;
  const hangar = () => Math.min(20.5, (port?.since?.() ?? 1e3) + .6);
  function prepare() {
    rested = pinned ?? hangar();
    lift = rested / 2 + 2 * Math.min(1, rested / 3);
    home = STILL + lift + GLIDE - EARLY;
  }
  function raised(t) {

    // From lift-off on the pit cools, which the port reads from a time before touchdown.

    if (t <= STILL) return -.01 - 3 * (t > TOUCH ? 1 - throttle(t) : 1 - Math.exp((t - TOUCH) / 3));
    const a = Math.min(1, (t - STILL) / lift), s = Math.min(.5, 2 / lift), ramp = x => (x < s ? x * x / (2 * s) : x - s / 2) / (1 - s);
    return Math.max(.001, rested * (a > 1 - s ? 1 - ramp(1 - a) : ramp(a)) - .6 * Math.exp(-(home - t) / .6));
  }

  // ---------- the way in, in the colony's axes ----------

  // From the southwest along a great circle, over ground the sun has not reached, to the pad. gap is the distance to
  // the pad along the ground and high the height over it.

  const port = moon.town.built.find(b => b.name === 'kaguya')?.api;
  const PAD = moon.port, FROM = bearing(moon.town.approach, 0), GO = FROM.clone().negate();
  const REST = port?.rest ?? 108, a0 = 47 * D * RM, v0 = PSI * RM;
  const gap = keyed([[SWITCH, a0], [68, a0 - 3 * v0], [71, 5.6e5], [74, 2.6e5], [76.4, 8.8e4], [78.6, 2.5e4], [80.6, 7e3], [82.4, 1800], [83.8, 450], [84.8, 110], [85.6, 15], [86.2, 0]].map(([t, x]) => [t, Math.log(x + 60)]));
  const high = keyed([[SWITCH, LOW], [66, LOW], [70, 7.4e4], [74, 3.4e4], [76.4, 1.35e4], [78.6, 5400], [80.6, 2300], [82.4, 900], [83.8, 420], [84.8, 280],
    [85.6, 225], [86.5, REST + 77], [87, REST + 56], [87.6, REST + 35.5], [88.2, REST + 19.6], [88.8, REST + 8.5], [89.2, REST + 3.7], [TOUCH, REST]].map(([t, x]) => [t, Math.log(x)]));

  // The way home, in steps of DT seconds from lift-off to JOIN: distance, height and the nose's angle over the level. The
  // ferry climbs straight up, then pitches over, and its nose always points along the path. Two factors, one on the
  // speed and one on the pitch, bring the path to the way in at JOIN.

  const DT = .02, N = Math.round((TOUCH - JOIN) / DT), away0 = t => Math.exp(gap(t)) - 60, high0 = t => Math.exp(high(t));
  const climb = (() => {
    const vx = (away0(JOIN - .05) - away0(JOIN + .05)) / .1, vh = (high0(JOIN - .05) - high0(JOIN + .05)) / .1, V1 = Math.hypot(vx, vh), G1 = Math.atan2(vh, vx), T1 = TOUCH - JOIN;
    function run(a, b) {
      const v = keyed([[0, Math.log(4)], [1.2, Math.log(26)], [2.6, Math.log(110)], [T1 * .5, Math.log(4000) + a], [T1 * .78, Math.log(4.2e4) + a], [T1, Math.log(V1)]]), out = [];
      let x = 0, h = REST;
      for (let i = 0; i <= N; i++) {
        const u = i * DT, g = lerp(Math.PI / 2, G1, smoother(u, 2.6, b)), s = (Math.exp(v(u)) - 4 * Math.exp(-u * 3)) * DT;
        out.push([x, h, g]);
        x += s * Math.cos(g); h += s * Math.sin(g);
      }
      return out;
    }
    const X1 = away0(JOIN), H1_ = high0(JOIN), fit2 = (f, lo, hi) => { for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (f(m) > 0) hi = m; else lo = m; } return (lo + hi) / 2; };
    const push = b => fit2(a => run(a, b)[N][0] - X1, -4, 4), bend = fit2(b => run(push(b), b)[N][1] - H1_, 5, T1), out = run(push(bend), bend);

    // What the search leaves over spreads along the path.

    const ex = X1 / out[N][0], eh = (H1_ - REST) / (out[N][1] - REST);
    return out.map(([x, h, g]) => [x * ex, REST + (h - REST) * eh, g]);
  })();

  // The ferry's distance from the pad, its height and, on the way home, its nose's angle.

  function way(t) {
    if (!homeward || t <= JOIN) return { x: Math.max(0, away0(t)), h: high0(t), g: null };
    const u = clamp((TOUCH - t) / DT, 0, N - 1e-6), i = Math.floor(u), f = u - i, a = climb[i], b = climb[i + 1];
    return { x: lerp(a[0], b[0], f), h: lerp(a[1], b[1], f), g: lerp(a[2], b[2], f) };
  }
  function inward(t, p) {
    const { x, h } = way(t), a = x / RM;
    return p.copy(PAD).addScaledVector(FROM, Math.sin(a) * (RM + h)).setY(PAD.y + h * Math.cos(a) - 2 * RM * Math.sin(a / 2) ** 2);
  }

  // Up at a point in the colony's axes, and the way to the pad along the ground.

  const upAt = (p, v) => v.set(p.x, p.y + RM, p.z).normalize();

  // ---------- the ferry ----------

  const ship = new THREE.Group(), hull = new THREE.Mesh(ferryShip(THREE), glowMaterial(THREE, { roughness: .55, metalness: .12 })), jet = burn(THREE);
  ship.name = 'ferry';

  // The hull's sunlit white stays under the bloom's threshold. Near the Moon at night it takes half the Earthlight.

  const keyShare = { value: 1 }, paint = hull.material.onBeforeCompile;
  hull.material.onBeforeCompile = s => {
    paint(s);
    s.uniforms.uKeyShare = keyShare;
    burnLight(s, jet);
    s.fragmentShader = capped(s.fragmentShader, .3, .2).replace('#include <common>', '#include <common>\nuniform float uKeyShare;')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directDiffuse *= uKeyShare;\nreflectedLight.directSpecular = min(reflectedLight.directSpecular * uKeyShare, vec3(.1));');
  };
  hull.material.customProgramCacheKey = () => 'ferry hull';
  ship.add(hull, ...jet.meshes);
  const spark = glint([2.6, 2.3, 1.8], 15);
  const sun = new THREE.DirectionalLight(0xfff0dc, 2.6), sky = new THREE.HemisphereLight(0x33476e, 0x141414, .3), night = () => moon.light === 'earth';

  // At night the sky's sun stands opposite Earth and under the horizon where the camera is, so Earth shows nearly full
  // and the sun's disc stays hidden. The whole Moon's own sun puts Heinlein on its night side, with a thin crescent in
  // the west. Both INVENTED for the look.

  const NIGHT_GLOBE = new V(-.5, 0, -.866), skySun = new V(), _n = new V();
  function nightSun(p, out) {
    const u = upAt(p, _n), e = out.copy(EARTH_M).negate(), alt = Math.asin(clamp(e.dot(u), -1, 1));
    const dip = Math.acos(Math.min(1, RM / Math.hypot(p.x, p.y + RM, p.z))), want = Math.min(alt - 18 * D, -dip - 6 * D);
    e.addScaledVector(u, -e.dot(u)).normalize();
    return e.multiplyScalar(Math.cos(want)).addScaledVector(u, Math.sin(want));
  }

  // Once the colony shows, these two hide and the colony's own lights carry theirs too (moon.share).

  scene.add(ship, spark, sun, sun.target, sky);

  // A soft dot that keeps its size on screen, in pixels.

  function glint(rgb, px) {
    const g = document.createElement('canvas').getContext('2d');
    g.canvas.width = g.canvas.height = 64;
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, '#fff'); r.addColorStop(.16, 'rgba(255,255,255,.75)'); r.addColorStop(.4, 'rgba(255,255,255,.12)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(g.canvas), color: new THREE.Color(...rgb), sizeAttenuation: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    s.userData.px = px;
    s.frustumCulled = false;
    return s;
  }
  const fit = (s, k = 1) => s.scale.setScalar(s.userData.px * k * 2 * Math.tan(cam.fov * D / 2) / innerHeight);

  // Its attitude at t: nose out of the berth, then along the path, then tail first for the braking burns. Every turn is an
  // angle about one of the ship's own axes, so no turn has two shortest ways. Its back points to the picture's upright
  // from the berth on. A flight home turns once too, so it backs into the berth.

  const _m = new THREE.Matrix4(), _x = new V(), _y = new V(), _z = new V(), _u = new V(), _n0 = new V(), _n1 = new V(), _lv = new V(), qt = new THREE.Quaternion();
  const Y1 = new V(0, 1, 0), W = .2, WO = .7, CAP = 12 * D;
  const noseAlong = (z, u, q) => {
    _m.makeBasis(_x.crossVectors(u, z).normalize(), _y.crossVectors(z, _x).normalize(), z);
    return q.setFromRotationMatrix(_m);
  };
  function nose(t) {
    const x0 = Math.exp(gap(t - W)), x1 = Math.exp(gap(t + W)), h0 = high0(t - W), h1 = high0(t + W);
    return way(t).g ?? lerp(CAP * Math.tanh(Math.atan2(Math.max(0, h0 - h1), Math.max(1e-3, x0 - x1)) / CAP), Math.PI / 2, smoother(t, 85.6, 88.6));
  }
  function attitude(t, q) {
    if (t < SWITCH) {
      outward(t + WO, _n1).sub(outward(Math.max(0, t - WO), _n0));
      if (_n1.lengthSq() < 1e-6) _n1.copy(c);
      noseAlong(_n1.normalize(), upright(t, _lv), q);
      return q.multiply(qt.setFromAxisAngle(Y1, Math.PI * smoother(t, ...FLIP)));
    }

    // Tail first down the path and within CAP of level while it brakes, then upright once it hangs over the pad. On the
    // way home the nose leads.

    const a = nose(t);
    inward(t, _n0);
    upAt(_n0, _lv);
    _n1.copy(GO).addScaledVector(_lv, -GO.dot(_lv)).normalize();
    _z.copy(_n1).multiplyScalar(-Math.cos(a)).addScaledVector(_lv, Math.sin(a));
    _n0.copy(_n1).multiplyScalar(Math.sin(a)).addScaledVector(_lv, Math.cos(a));
    return noseAlong(_z, _n0, q);
  }

  // How hard the ship starts or stops a turn, about its own axes, in radians per second squared.

  const q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), torque = new V();
  function turning(t, q) {
    const e = .12;
    if (Math.abs(t - SWITCH) <= e) return torque.set(0, 0, 0);
    attitude(Math.max(0, t - e), q0).invert().multiply(q);
    attitude(t + e, q2);
    q1.copy(q).invert().multiply(q2);
    const a = q0.w < 0 ? -2 : 2, b = q1.w < 0 ? -2 : 2;
    return torque.set(q1.x * b - q0.x * a, q1.y * b - q0.y * a, q1.z * b - q0.z * a).divideScalar(e * e);
  }

  // Throttle by time. The drive pushes from BURN to CUT and from RELIT down to the pad. It is hardest where the speed
  // changes most, eases off for the last hundreds of meters and pulses as the ferry feels for the cradle.

  const push = keyed([[BURN, .6], [9, .66], [10.6, 1], [21, 1], [26, .84], [CUT, .84], [RELIT, 1], [59, 1], [62, .86], [68, .86], [74, 1], [TOUCH, 1]]);
  const down = keyed([[82, 1], [84.5, .75], [86, .7], [87.6, .62], [88.6, .7], [89.1, .55], [TOUCH - .25, .5], [TOUCH + .1, 0]]);

  // The drive lights in steps, x seconds after its first spark: the igniters spark, weak flashes catch, and the thrust
  // builds with a flutter. The pad's ignition is long and reaches full at lift-off. In flight a short one does.

  const flash = (x, at, k, w) => k * Math.exp(-(((x - at) / w) ** 2)), flutter = (x, k, n) => .12 * Math.sin(x * n) * k * (1 - k);
  function onPad(t) {
    const x = (IGNITE - t) / (IGNITE - TOUCH), k = smooth(x, .36, .96);
    return x <= 0 ? 0 : clamp(flash(x, .16, .16, .035) + flash(x, .25, .24, .035) + flash(x, .33, .3, .035) + .1 * smooth(x, .26, .4) + .9 * k * k + flutter(x, k, 70), 0, 1);
  }
  function catches(x) {
    const k = smooth(x, .6, 1.7);
    return x <= 0 ? 0 : clamp(flash(x, .16, .34, .05) + flash(x, .4, .55, .06) + .12 * smooth(x, .36, .6) + .88 * k * k + flutter(x, k, 46), 0, 1);
  }

  // Seconds since the last ignition in flight, on either way.

  const lit = t => (homeward ? (t > FLIP[0] ? 9 : CUT - t) : t < FLIP[1] ? t - BURN : t - RELIT);
  const sparks = t => (homeward && t > TOUCH ? smooth(IGNITE - t, -.25, .1) * (1 - smooth(IGNITE - t, 1, 1.6)) : smooth(lit(t), -.15, .05) * (1 - smooth(lit(t), .6, 1.1)));
  function throttle(t) {
    if (homeward && t > TOUCH) return onPad(t);
    const off = homeward ? Math.max(smooth(t, BURN, BURN + 1.4) * (1 - smooth(t, CUT, CUT + .01)), smooth(t, RELIT, RELIT + .8)) : t < FLIP[1] ? 1 - smooth(t, CUT - .8, CUT) : 1;
    return push(t) * off * catches(lit(t)) * (homeward ? 1 : down(t));
  }

  // How far the ship flies into its own exhaust: 1 while it brakes tail first at speed, less once it hangs over the pad or
  // creeps to the berth, 0 while its nose leads. The look changes in the middle of the turn, when the drive is out.

  const braking = t => (homeward ? (1 - smooth(t, 45, 47)) * lerp(.75, 1, smooth(t, BURN, 9)) : smooth(t, 45, 47) * lerp(1, .75, smooth(t, 85.2, 88.4)));

  // How hot the nozzle still is.

  function heat(t) {
    let k = 0;
    for (let i = 0; i < 12; i++) k = Math.max(k, throttle(t - (homeward ? -1 : 1) * i * .4) * Math.exp(-i * .14));
    return homeward ? k : k * (1 - smooth(t, TOUCH - .6, TOUCH));
  }

  // ---------- far marks, in kilometers ----------

  const marks = new THREE.Group(), globe = makeGlobe(far.moon.material.uniforms.uMap.value);
  const thread = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(33 * 3), 3)),
    new THREE.LineBasicMaterial({ color: new THREE.Color(.42, .72, 1), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  thread.frustumCulled = false;
  const castleDot = glint([1.5, 1.25, .9], 9), midwayDot = glint([1.2, 1.2, 1.1], 7), rootDot = glint([1, .85, .6], 7), answer = glint([1.2, 2.2, 3.4], 26);
  marks.add(globe.mesh, thread, castleDot, midwayDot, rootDot, answer);
  marks.visible = false;
  far.scene.add(marks);

  // ---------- the Castle's layer ----------

  const castle = new THREE.Scene(), castleCam = new THREE.PerspectiveCamera(fov, 1, 1, 1e5), rope = tether(-ALTK * 1000, ANCHOR, ALTK * 1000);
  castle.add(rope.mesh);
  let castleOn = false, mode = 'out';
  scene.onBeforeRender = r => {
    if (!castleOn) return;
    const auto = r.autoClear;
    r.autoClear = false;
    r.render(castle, castleCam);
    r.clearDepth();
    r.autoClear = auto;
  };

  // ---------- the camera ----------

  // Where the eye looks, as [start of the turn, end of the turn, target]. Between turns it holds the target.

  const LOOK = [
    [-1, 0, 'berth'], [3.4, 8, 'rock'], [15.5, 22, 'earth'], [33.5, 39, 'empty'], [39, 45.5, 'moon'], [56.5, 62, 'edge'],
  ];
  const target = { berth: v => v.copy(c).negate(), empty: v => v.copy(side), edge: v => v.copy(dir) };
  target.rock = v => v.copy(_p).negate().addScaledVector(up, 260);
  target.earth = v => v.set(0, -(ALTK + RE) * 1000, 0).sub(_p);
  target.moon = v => v.copy(center).sub(_p);
  const _a = new V(), _b = new V(), view = new V();

  // Turns a to b by share k along the shorter arc.

  function swing(a, b, k, out) {
    const w = Math.acos(clamp(a.dot(b), -1, 1));
    if (w < 1e-4) return out.copy(b);
    return out.copy(a).multiplyScalar(Math.sin((1 - k) * w) / Math.sin(w)).addScaledVector(b, Math.sin(k * w) / Math.sin(w)).normalize();
  }
  function looking(t, out) {
    let i = LOOK.length - 1;
    while (i > 0 && t < LOOK[i][0]) i--;
    target[LOOK[i][2]](_b).normalize();
    if (!i) return out.copy(_b);
    const [t0, t1] = LOOK[i];
    if (t >= t1) return out.copy(_b);
    target[LOOK[i - 1][2]](_a).normalize();
    return swing(_a, _b, smoother(t, t0, t1), out);
  }

  // The eye's distance from the ferry, and the ferry's place in the picture in shares of that distance: right, up.

  const away = keyed([[0, 175], [4, 230], [9, 420], [14, 240], [22, 210], [30, 600], [38, 800], [44, 740], [52, 420], [58, 230], [SWITCH, 210], [72, 230], [78, 260], [82, 360], [86, 380], [END, 370], [END + 9, 370]].map(([t, x]) => [t, Math.log(x)]));
  const PLACE = { x: keyed([[0, .06], [4, .1], [14, -.16], [34, -.12], [45, .14], [58, .05], [78, -.1], [END, 0]]), y: keyed([[0, -.02], [9, -.1], [22, .13], [34, .02], [45, -.14], [62, -.2], [80, -.2], [86, -.08], [END, 0]]) };
  const right = new V(), over = new V(), off = new V(), eye = new V();

  function frameShip(t, p, look, vertical) {
    right.crossVectors(look, vertical).normalize();
    over.crossVectors(right, look);
    const d = Math.exp(away(t)), x = PLACE.x(t) * lerp(1, Math.min(1, cam.aspect / 1.2), smooth(t, 66, 72) * (1 - smooth(t, 80, 85)));
    off.copy(look).multiplyScalar(-d).addScaledVector(right, -d * x).addScaledVector(over, -d * PLACE.y(t));
    eye.copy(p).add(off);
    _m.makeBasis(right, over, _z.copy(look).negate());
    cam.quaternion.setFromRotationMatrix(_m);
  }

  // The picture's upright follows the tether by the Castle, and points off the sun on the way, so the Moon ends up
  // underfoot.

  const upright = (t, v) => swing(_a.set(0, 1, 0), up, smooth(t, 20, 40), v);

  // On the way in the view runs along the path and a little down, then left to Earth as it rises, right to the sun,
  // and last to the colony. Yaw is clockwise from the way of flight and pitch is over the local level, in degrees.

  const yaw = keyed([[SWITCH, 0], [66.5, 0], [69.3, -12], [71, -9], [73.6, 16], [77, 6], [80.5, -4], [END, -6], [END + 9, -6]]), pitch = keyed([[SWITCH, -8], [68, -11], [70.5, -12.5], [74, -15], [78, -17], [82, -15], [END, -20], [END + 9, -20]]);

  // In lunar night there is no sun to turn to. The view stays between Earth and the colony, and level enough to hold
  // both, so the lights come over the horizon under a risen Earth.

  const yawN = keyed([[SWITCH, 0], [66.5, 0], [69.3, -12], [72, -13], [75, -10], [79, -13], [84, -14], [END, -8], [END + 9, -8]]), pitchN = keyed([[SWITCH, -8], [68, -9], [72, -9.5], [78, -10], [82, -11.5], [END, -19], [END + 9, -19]]);

  // A narrow screen cannot hold both, so there the view turns from the Earthrise to the lights.

  const yawP = keyed([[SWITCH, 0], [66.5, 0], [69.6, -26], [71.8, -25], [75.2, 4], [78, -2], [82, -8], [END, -6], [END + 9, -6]]);
  let goal = null;

  function pose(t) {
    mode = t < SWITCH ? 'out' : 'in';
    if (mode === 'out') {
      outward(t, _p);
      looking(t, view);
      if (t >= LIMB - 5) {

        // Close to the Moon the view settles 8° under the local level.

        const lv = _u.copy(_p).sub(center).normalize(), fwd = _r.copy(dir).addScaledVector(lv, -dir.dot(lv)).normalize(), k = smoother(t, LIMB - 4.5, LIMB + 1);
        fwd.multiplyScalar(Math.cos(8 * D)).addScaledVector(lv, -Math.sin(8 * D));
        swing(_a.copy(view), fwd, k, view);
        frameShip(t, _p, view, _q.lerpVectors(up, lv, k).normalize());
      } else frameShip(t, _p, view, upright(t, _q));
    } else {
      inward(t, _p);
      const lv = upAt(_p, _u).clone(), fwd = _r.copy(GO).addScaledVector(lv, -GO.dot(lv)).normalize(), rt = _q.crossVectors(fwd, lv), y = (!night() ? yaw : cam.aspect < .8 ? yawP : yawN)(t) * D, a = (night() ? pitchN : pitch)(t) * D;
      view.copy(fwd).multiplyScalar(Math.cos(y) * Math.cos(a)).addScaledVector(rt, Math.sin(y) * Math.cos(a)).addScaledVector(lv, Math.sin(a));
      frameShip(t, _p, view, lv);

      // A flight home starts at the visitor's own view and glides to the port as the hangar opens. A flight out ends
      // at the port, with the ferry on its way down and the city behind it.

      const k = goal ? smoother(t, home - GLIDE, home) : 0;
      if (k > 0) {
        const h = goal;
        eye.lerp(h.pos, k);
        const floor = moon.at(eye.x, eye.z) + 40;
        if (eye.y < floor) eye.y = floor;
        cam.quaternion.slerp(h.quat, k);
      }
    }
    if (mode === 'out') cam.position.copy(off); else cam.position.copy(eye);
    return cam;
  }

  // ---------- the signal ----------

  // On the way the ferry pings Earth. The answer spark on Earth comes after the time light
  // really takes.

  const earthKm = t => (t < SWITCH ? _q.set(_p.x, _p.y + (ALTK + RE) * 1000, _p.z).length() / 1000 - RE : 376300);
  const PINGS = [23.5, 27.5, 31.5, 35.5, 40, 44.5, 49].map(t => { outward(t, _p); return { t, lag: earthKm(t) / LIGHT }; });

  // ---------- each frame ----------

  const sunQ = new THREE.Quaternion(), earthAt = new V(), moonAt = new V();

  // The stars' turn from the Castle's axes to the colony's: what the camera saw in one just before SWITCH it sees in
  // the other just after.

  (() => {
    pose(SWITCH - 1e-6);
    const q0 = cam.quaternion.clone();
    pose(SWITCH);
    sunQ.copy(cam.quaternion).multiply(q0.invert());
  })();

  function update(t, now, h, dt) {
    const k = throttle(t), out = mode === 'out';
    cam.near = out ? Math.max(1, Math.exp(away(t)) * .2) : clamp((cam.position.y - moon.at(cam.position.x, cam.position.z)) * .06, 1.5, 400);
    cam.near = Math.min(cam.near, Math.exp(away(t)) * .25);
    cam.far = out ? 2e4 : 4e6;
    cam.updateProjectionMatrix();

    // The ferry's attitude and place. From touchdown on the port's own ferry stands in the cradle and this one hides.

    attitude(t, ship.quaternion);
    if (out) ship.position.set(0, 0, 0); else ship.position.copy(_p);
    const clear = out ? 1e6 : way(t).h;

    // The plume raises dust only as far as it points down.

    if (!out) port?.landing?.(homeward ? raised(t) : t - TOUCH, k * Math.sin(nose(t)) ** 2, clear - REST, homeward);
    hull.visible = t < (homeward ? STILL : TOUCH);
    const px = 110 / Math.max(1, cam.position.distanceTo(ship.position)) / (2 * Math.tan(cam.fov * D / 2)) * innerHeight;
    jet.set(k, heat(t), sparks(t), braking(t), now, hull.visible ? turning(t, ship.quaternion) : torque.set(0, 0, 0), clear);
    const blink = PINGS.find(p => t >= p.t && t < p.t + .5);
    fit(spark, 1 + 1.4 * (blink ? 1 - (t - blink.t) / .5 : 0));
    spark.position.copy(ship.position);
    spark.material.opacity = (1 - smooth(px, 14, 40)) * (out ? 1 : .6) + (blink ? .8 * (1 - (t - blink.t) / .5) : 0);

    // The sky.

    // Behind the Moon there is no light. In lunar night the ground and the ferry brighten as Earth rises. In sunrise
    // the ferry waits for the first sunlit ground.

    const rise = out ? 1 : night() ? smooth(t, SWITCH, 71) : smooth(t, 69, 73), lit = shade(t) * rise;
    if (!out) moon.dawn(night() ? rise : 1, lit);
    sun.position.copy(ship.position).addScaledVector(out ? SUN : night() ? moon.uniforms.uSun.value : SUN_M, 1000);
    sun.color.setHex(!out && night() ? 0xb4caff : 0xfff0dc);
    sun.target.position.copy(ship.position);
    marks.visible = out;
    if (!out && moon.group.parent !== scene) scene.add(moon.group);
    moon.group.visible = !out;
    let view;
    if (out) {
      const ex = _p.x + off.x, ey = _p.y + off.y, ez = _p.z + off.z;
      earthAt.set(-ex / 1000, -ALTK - RE - ey / 1000, -ez / 1000);
      moonAt.set((center.x - ex) / 1000, (center.y - ey) / 1000, (center.z - ez) / 1000);
      globe.mesh.position.copy(moonAt);
      const U = globe.mesh.material.uniforms;
      if (night()) U.uSun.value.copy(NIGHT_GLOBE); else U.uSun.value.copy(globe.own(SUN));
      U.uLamp.value = night() ? 1.7 : 1;
      U.uDay.value = night() ? 1 - smooth(t, 59, 63.5) : 1;
      U.uEarth.value.copy(globe.own(_a.copy(earthAt).sub(moonAt).normalize()));

      // The Castle's sky draws the Moon seven times too wide. It shrinks to its true size while the eye looks away.

      const true_ = Math.asin(Math.min(1, RK / moonAt.length())), wide = 1 - smooth(t, 9, 14);
      globe.mesh.visible = wide <= 0;
      view = far.sail(cam, { earth: earthAt, block: { at: moonAt, r: RK }, moon: wide > 0 ? lerp(Math.tan(true_) / Math.tan(MOON_WIDE), 1, wide) : 0, stars: lerp(1, 1.2, smooth(t, 60, 64)), belt: .09 });
      trail(t, ex, ey, ez);
      castleCam.position.set(ex, ey, ez);
      const dc = castleCam.position.length();
      castleOn = !!body && dc < 3e6;
      if (castleOn) {
        castleCam.quaternion.copy(cam.quaternion);
        castleCam.fov = cam.fov; castleCam.aspect = cam.aspect;
        castleCam.near = clamp(body.nearest(castleCam.position) * .3, .8, 4e5);
        castleCam.far = dc + 2e5;
        castleCam.updateProjectionMatrix(); castleCam.updateMatrixWorld();
        rope.update();
        body.update(castleT += dt, dt, castleCam);
      }
      rope.mesh.visible = dc < 3e6;
    } else {
      castleOn = false;
      earthAt.copy(EARTH_M).multiplyScalar(384400);
      moonAt.set(-cam.position.x, -RM - cam.position.y, -cam.position.z).divideScalar(1000);
      view = far.sail(cam, { earth: earthAt, sun: night() ? nightSun(cam.position, skySun) : SUN_M, block: { at: moonAt, r: RK - 1.5 }, q: sunQ, belt: 0, wide: EARTH_WIDE, stars: lerp(1.2, night() ? 1 : .8, smooth(t, 69, 74)) });
      moon.update(now, dt, cam);
    }
    sun.intensity = (out ? 2.4 : night() ? .9 : 1.7) * lit;
    sky.intensity = lerp(.05, .32, lit);
    sun.visible = sky.visible = out;
    if (!out) moon.share(sun, sky);
    keyShare.value = !out && night() ? .5 : 1;

    // The exposure ends on the explorer's, so the handover shows no step.

    if (!out) return lerp(night() ? 1.15 : lerp(1.15, .95, view), moon.tune.exposure.value, smooth(t, 80, END));
    return castleOn && dNear() < 3e4 ? body.exposure(castleCam, view) : lerp(1.15, .95, view);
  }
  const dNear = () => castleCam.position.length();

  // The share of sun on the ferry: none in the Moon's shadow.

  function shade(t) {
    if (mode === 'out') {
      const o = _a.copy(_p).sub(center), s = o.dot(SUN);
      return s > 0 ? 1 : smooth(o.addScaledVector(SUN, -s).length(), RM - 2e4, RM + 6e4);
    }
    const L = night() ? EARTH_M : SUN_M, o = _a.set(_p.x, _p.y + RM, _p.z), s = o.dot(L);
    return s > 0 ? 1 : smooth(o.addScaledVector(L, -s).length(), RM - 2e4, RM + 2e4);

  }

  // The tether as a hair of light from the Castle to Earth, with sparks at the Castle, Midway and the Root.

  function trail(t, ex, ey, ez) {
    const a = thread.geometry.attributes.position, d = Math.hypot(ex, ey, ez) / 1000;
    for (let i = 0; i <= 32; i++) a.setXYZ(i, -ex / 1000, -ALTK * i / 32 - ey / 1000 - 2.55, -ez / 1000);
    a.needsUpdate = true;
    thread.material.opacity = .5 * smooth(d, 200, 2500) * (1 - .8 * smooth(d, 3e4, 2.6e5));
    const dot = (s, y, k) => { s.position.set(-ex / 1000, y - ey / 1000, -ez / 1000); s.material.opacity = k; fit(s); };
    const f = 1 - .7 * smooth(d, 5e4, 3e5);
    dot(castleDot, 0, smooth(d, 400, 2500) * f);
    dot(midwayDot, 35786 - ALTK, .8 * smooth(d, 1500, 9000) * f);
    dot(rootDot, -ALTK + 20, .55 * smooth(d, 3000, 2e4) * f);
    const p = PINGS.find(q => t >= q.t + q.lag && t < q.t + q.lag + .7);
    answer.visible = !!p;
    if (p) { dot(answer, -ALTK + 20, 1 - (t - p.t - p.lag) / .7); fit(answer, .6 + .8 * (t - p.t - p.lag) / .7); }
  }

  // The Castle's clock runs on from its explorer's. While the flight runs, the port leaves this berth empty.

  let castleT = 0;
  const ferry = body?.group.getObjectByName('port')?.userData.ferry;
  const km = n => `${Math.round(n).toLocaleString('en-US')} km`;
  return {
    name: 'moon', bottom: 'castle', top: 'moon', scene, cam, TOP: END, glide: true,

    // A flight home starts later than a flight out ends. The hangar's state then sets how much later.

    get END() { return homeward ? home : END; },
    glideEnd() { prepare(); return home; },
    BEATS: [], DOWN: [], globe, curve,
    heightAt: () => 0,
    pose, update, attitude,

    // The flight's chapters, which the review scrubber marks on its track.

    chapter(t, dir) {
      const list = dir > 0 ? OUT : [[home - GLIDE, 'Glide to the port'], [STILL, 'Hangar rises'], [IGNITE, 'On the pad'], [TOUCH, 'Ignition'], ...BACK];
      return list.find(([at]) => t >= at)?.[1] ?? list.at(-1)[1];
    },

    // A flight home starts from the explorer's own view.

    glideTo(pos = null, quat = null) { goal = pos && { pos: pos.clone(), quat: quat.clone() }; },
    arrival() { pose(END); return { pos: cam.position.clone(), quat: cam.quaternion.clone(), pod: null }; },
    stage(clock = 0, way = 1) {
      if (body) { castle.add(body.group); body.group.position.set(0, 0, 0); body.group.visible = true; }
      castleT = clock; homeward = way < 0;
      if (homeward) prepare(); else home = STILL;
      ferry?.(true);
      moon.town.berth(true);
    },

    leave() { marks.visible = false; moon.group.visible = true; ferry?.(false); moon.town.berth(false); goal = null; homeward = false; pinned = null; },

    // The explorer takes over at the port, so the leg's clock is the way out's again.

    landed() { goal = null; homeward = false; pinned = null; },

    // Review mode replays a route from its start, so it pins the hangar's state the route began with until the trip
    // next reaches a stop.

    hangar, pin(v) { pinned = v; },
    hold() {},
    bloom(t, o) {
      const near = 1 - smooth(t, 2, 6), end = smooth(t, 72, 82), b = moon.bloom;
      Object.assign(o, { strength: lerp(lerp(.6, .3, near), b.strength, end), radius: lerp(lerp(.5, .25, near), b.radius, end), threshold: lerp(lerp(.72, .8, near), b.threshold, end) });
    },
    hud(t, d) {
      if (t >= TOUCH) return { big: '0 m', small: d > 0 ? 'Landed' : t < IGNITE ? 'Engines lighting' : t < STILL || rested < 6 ? 'On the pad' : 'Rising from the hangar' };

      // Round the Moon the readout counts the ferry's height over the port.

      if (t >= SWITCH) {
        const h = Math.max(0, way(t).h - REST);
        return { big: h < 995 ? `${Math.round(h / 10) * 10} m` : h < 9950 ? `${(h / 1000).toFixed(1)} km` : km(h / 1000), small: t < 68 ? 'above the Moon · no signal' : 'above the Moon' };
      }
      const e = earthKm(t);
      if (t > LIMB) return { big: km(e), small: 'Behind the Moon · no signal' };
      return { big: km(e), small: t > 21 ? `Signal to Earth and back: ${(2 * e / LIGHT).toFixed(1)} s` : 'from Earth' };
    },
  };
}
