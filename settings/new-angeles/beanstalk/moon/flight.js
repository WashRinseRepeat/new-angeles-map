// The flight from the Castle to the Moon, and back, as a leg of beanstalk.js. One unbroken shot in 90 seconds:
//   0-16    the ferry leaves its berth nose first, swings round the Castle and leaves it, seen looking back
//   16-41   down the tether to Earth, then the drive stops. Earth shrinks while the ferry pings it
//   41-58   a slow turn through empty sky to the Moon, which grows until it fills the view
//   58-68   behind the Moon: no sun, no Earth, no echo, only stars
//   68-90   Earth rises, then the sun, and the ferry comes in low over the colony and lands at Starport Kaguya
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
import { DRIVE, ferryShip } from './ferry.js';
import { plume as makePlume } from '../castle/port/fx.js';
import { EARTH as EARTH_M, EARTH_WIDE, RM, SUN as SUN_M, bearing } from './ground.js';
import { RK, globe as makeGlobe } from './globe.js';
import { capped } from './kit.js';

const { smoothstep: smooth, smootherstep: smoother, clamp, lerp } = THREE.MathUtils, D = Math.PI / 180, V = THREE.Vector3;

export const END = 90, SWITCH = 65, LIMB = 61.5;
const LIGHT = 299792.458, ALTK = 70002.55, ANCHOR = -2550;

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
  const LOW = 80e3, tangent = center.clone().addScaledVector(up, RM + LOW);
  const dir = tangent.clone().sub(start), run = dir.length();
  dir.divideScalar(run);
  up.addScaledVector(dir, -up.dot(dir)).normalize();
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
  const gone = keyed([[0, 0], [1, .4], [4.2, 170], [7, 1700], [9.6, 5600], [12, 13e3], [14.5, 7e4], [17.5, 9e5], [21, 1.05e7], [25.5, 4.4e7], [33, 1.15e8], [41, 2.05e8], [48, 2.95e8],
    [53, 3.48e8], [57, 3.735e8], [59.5, 3.79e8], [LIMB, total]].map(([t, s]) => [t, squash(s)]));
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

  // ---------- the way in, in the colony's axes ----------

  // From the southwest along a great circle, over ground the sun has not reached, to the pad. gap is the distance to
  // the pad along the ground and high the height over it.

  const TOUCH = 87.2, port = moon.town.built.find(b => b.name === 'kaguya')?.api;
  const PAD = moon.port, FROM = bearing(moon.town.approach, 0), GO = FROM.clone().negate();
  const a0 = 47 * D * RM, v0 = PSI * RM;
  const gap = keyed([[SWITCH, a0], [68, a0 - 3 * v0], [71, 7e5], [74, 2.6e5], [76.4, 8.8e4], [78.6, 2.7e4], [80.6, 8e3], [82.6, 2100], [84.4, 420], [85.8, 50], [86.6, 0]].map(([t, x]) => [t, Math.log(x + 60)]));
  const high = keyed([[SWITCH, LOW], [70, 7.4e4], [74, 3.4e4], [76.4, 1.35e4], [78.6, 5400], [80.6, 2300], [82.6, 900], [84.4, 370], [85.8, 165], [87.2, 108]].map(([t, x]) => [t, Math.log(x)]));
  function inward(t, p) {
    const x = Math.max(0, Math.exp(gap(t)) - 60), h = Math.exp(high(t)), a = x / RM;
    return p.copy(PAD).addScaledVector(FROM, Math.sin(a) * (RM + h)).setY(PAD.y + h * Math.cos(a) - 2 * RM * Math.sin(a / 2) ** 2);
  }

  // Up at a point in the colony's axes, and the way to the pad along the ground.

  const upAt = (p, v) => v.set(p.x, p.y + RM, p.z).normalize();

  // ---------- the ferry ----------

  const ship = new THREE.Group(), hull = new THREE.Mesh(ferryShip(THREE), glowMaterial(THREE, { roughness: .55, metalness: .12 })), jet = makePlume(THREE);

  // The hull's sunlit white stays under the bloom's threshold. Near the Moon at night it takes half the Earthlight.

  const keyShare = { value: 1 }, paint = hull.material.onBeforeCompile;
  hull.material.onBeforeCompile = s => {
    paint(s);
    s.uniforms.uKeyShare = keyShare;
    s.fragmentShader = capped(s.fragmentShader, .3, .2).replace('#include <common>', '#include <common>\nuniform float uKeyShare;')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directDiffuse *= uKeyShare;\nreflectedLight.directSpecular = min(reflectedLight.directSpecular * uKeyShare, vec3(.1));');
  };
  hull.material.customProgramCacheKey = () => 'ferry hull';
  jet.mesh.position.set(0, 0, DRIVE.z - 3);
  ship.add(hull, jet.mesh);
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

  // Its attitude: nose out of the berth, then along the path, then tail first for the braking burns. On a flight home
  // it comes into the berth nose first.

  const noseAlong = (z, u, q) => {
    _m.makeBasis(_x.crossVectors(u, z).normalize(), _y.crossVectors(z, _x).normalize(), z);
    return q.setFromRotationMatrix(_m);
  };
  const _m = new THREE.Matrix4(), _x = new V(), _y = new V(), _z = new V(), _u = new V(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion();

  // Throttle by time: leaving, braking at the Moon, and the long burn down to the pad.

  const throttle = t => Math.max(smooth(t, 10.2, 11.6) * (1 - smooth(t, 20, 21.4)), smooth(t, 54.4, 55.6) * (1 - smooth(t, 59.6, 60.6)), smooth(t, 72.5, 74) * (1 - smooth(t, 86.7, 87.3)));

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

  const away = keyed([[0, 175], [4, 230], [9, 420], [14, 240], [22, 210], [30, 600], [38, 800], [44, 740], [52, 420], [58, 230], [SWITCH, 210], [72, 230], [78, 260], [82, 380], [86, 520], [90, 700]].map(([t, x]) => [t, Math.log(x)]));
  const PLACE = { x: keyed([[0, .06], [4, .1], [14, -.16], [34, -.12], [45, .14], [58, .05], [78, -.1], [90, 0]]), y: keyed([[0, -.02], [9, -.1], [22, .13], [34, .02], [45, -.14], [62, -.2], [90, -.2]]) };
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

  const yaw = keyed([[SWITCH, 0], [66.5, 0], [69.3, -12], [71, -9], [73.6, 16], [77, 6], [80.5, -4], [90, -6]]), pitch = keyed([[SWITCH, -8], [68, -11], [70.5, -12.5], [74, -15], [78, -17], [82, -15], [90, -12]]);

  // In lunar night there is no sun to turn to. The view stays between Earth and the colony, and level enough to hold
  // both, so the lights come over the horizon under a risen Earth.

  const yawN = keyed([[SWITCH, 0], [66.5, 0], [69.3, -12], [72, -13], [75, -10], [79, -13], [84, -14], [90, -8]]), pitchN = keyed([[SWITCH, -8], [68, -9], [72, -9.5], [78, -10], [82, -10.5], [90, -11]]);

  // A narrow screen cannot hold both, so there the view turns from the Earthrise to the lights.

  const yawP = keyed([[SWITCH, 0], [66.5, 0], [69.6, -26], [71.8, -25], [75.2, 4], [78, -2], [82, -8], [90, -6]]);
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

      // A flight home starts at the visitor's own view and joins the ferry. A flight out ends at the port, with the
      // ferry in its cradle and the city behind it.

      const k = goal ? smoother(t, 85, END) : 0;
      if (k > 0) {
        const h = goal;
        eye.lerp(h.pos, k);
        const floor = moon.at(eye.x, eye.z) + 40;
        if (eye.y < floor) eye.y = floor;
        cam.quaternion.slerp(h.quat, smoother(t, 85, END - .3));
      }
    }
    if (mode === 'out') cam.position.copy(off); else cam.position.copy(eye);
    return cam;
  }

  // ---------- the signal ----------

  // While the drive is off the ferry pings Earth. The answer spark on Earth comes after the time light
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

    // The ferry's attitude and drive.

    const next = out ? outward(t + .02, _r) : inward(Math.min(t + .02, END), _r), v = _z.copy(next).sub(_p);
    if (v.lengthSq() < 1e-6) v.copy(out ? dir : GO);
    v.normalize();
    const lv = out ? upright(t, _q).clone() : upAt(_p, _q).clone();
    noseAlong(v.clone(), lv, qa);
    if (out) {
      noseAlong(homeward ? c.clone().negate() : c.clone(), Y.clone().negate(), qb);
      qa.slerpQuaternions(qb, qa.clone(), homeward ? smoother(t, 4.6, 9.6) : smoother(t, 2.6, 8.4));
      const flip = smoother(t, 49.5, 54);
      if (flip > 0) qa.premultiply(qb.setFromAxisAngle(side, Math.PI * flip));
    } else {
      const rt = _x.crossVectors(GO, lv).normalize().clone(), level = noseAlong(new V(0, 1, 0), GO.clone(), new THREE.Quaternion());
      qa.premultiply(qb.setFromAxisAngle(rt, Math.PI));
      qa.slerp(level, smoother(t, 78.5, 84.5));
    }
    ship.quaternion.copy(qa);
    if (out) ship.position.set(0, 0, 0);
    else {

      // The cradle takes the ship's weight, dips and sways.

      ship.position.copy(_p);
      const dip = port?.landing(t - TOUCH);
      if (dip) ship.position.add(dip);
    }
    const px = 110 / Math.max(1, cam.position.distanceTo(ship.position)) / (2 * Math.tan(cam.fov * D / 2)) * innerHeight;
    jet.set(1.5 * k * (.92 + .08 * Math.sin(now * 41)));
    jet.mesh.scale.set(DRIVE.w * .62, DRIVE.h * .9, 420 * (.5 + .5 * k));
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

  let castleT = 0, homeward = false;
  const ferry = body?.group.getObjectByName('port')?.userData.ferry;
  const km = n => `${Math.round(n).toLocaleString('en-US')} km`;
  return {
    name: 'moon', bottom: 'castle', top: 'moon', scene, cam, END, TOP: END, glide: true, BEATS: [], DOWN: [], globe, curve,
    heightAt: () => 0,
    pose, update,

    // A flight home starts from the explorer's own view.

    glideTo(pos = null, quat = null) { goal = pos && { pos: pos.clone(), quat: quat.clone() }; },
    arrival() { pose(END); return { pos: cam.position.clone(), quat: cam.quaternion.clone(), pod: null }; },
    stage(clock = 0, way = 1) {
      if (body) { castle.add(body.group); body.group.position.set(0, 0, 0); body.group.visible = true; }
      castleT = clock; homeward = way < 0;
      ferry?.(true);
      moon.town.berth(true);
    },

    leave() { marks.visible = false; moon.group.visible = true; ferry?.(false); moon.town.berth(false); goal = null; },
    hold() {},
    bloom(t, o) {
      const near = 1 - smooth(t, 2, 6), end = smooth(t, 72, 82), b = moon.bloom;
      Object.assign(o, { strength: lerp(lerp(.6, .3, near), b.strength, end), radius: lerp(lerp(.5, .25, near), b.radius, end), threshold: lerp(lerp(.72, .8, near), b.threshold, end) });
    },
    hud(t, d) {
      if (t >= TOUCH) return { big: '0 m', small: 'Landed' };

      // Round the Moon the readout counts the ferry's height over the port.

      if (t >= SWITCH) {
        const h = Math.max(0, Math.exp(high(t)) - Math.exp(high(TOUCH)));
        return { big: h < 995 ? `${Math.round(h / 10) * 10} m` : h < 9950 ? `${(h / 1000).toFixed(1)} km` : km(h / 1000), small: t < 68 ? 'above the Moon · no signal' : 'above the Moon' };
      }
      const e = earthKm(t);
      if (t > LIMB) return { big: km(e), small: 'Behind the Moon · no signal' };
      return { big: km(e), small: t > 21 ? `Signal to Earth and back: ${(2 * e / LIGHT).toFixed(1)} s` : 'from Earth' };
    },
  };
}
