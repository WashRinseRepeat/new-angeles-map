// The ride from the Root's dock to Midway Station Down. The camera flies to the docked pod, boards it, and rides
// inside it, facing the middle of New Angeles. Near the top it turns to the tether and looks up it as the pod
// rises into Station Down's dock bay, then backs out of the pod to Midway's home view. The first stretch, to 8 km, runs in the city itself: beanstalk.js puts the map's camera on this
// pose. Above it this module's near scene takes over: the tether, the pod, satellites and Midway in meters round
// the climber, drawn over space.js's far scene. Times are seconds from the click. Heights are meters over the
// Root's ground, and the near scene's origin is the climber on the tether.

import * as THREE from 'three';
import { climber } from '../landmarks/hall.js';
import { GEO, SUN } from './space.js';
import { homeView } from './midway.js';

const TAU = Math.PI * 2;
const smooth = THREE.MathUtils.smoothstep, lerp = THREE.MathUtils.lerp;
export const HS = GEO * 1000, HC = 70000e3;

// The camera reaches the pod by ENTER and the pod leaves at DEPART. The city stretch ends at HANDOVER, where the
// map's view of the city matches the top-down render on the globe. From TURN0 the rider looks up from Earth, and
// from PAN turns to the tether. Midway comes into sight at SIGHT, and the pod docks in the bay at DOCKED. From
// GLIDE the view backs out of the pod to Midway's home, and Midway opens at END.

export const ENTER = 3, DEPART = 4, HANDOVER = 10.5, TURN0 = 22.6, PAN = 24.8, SIGHT = 27.4, DOCKED = 33, GLIDE = 33.8, END = 39.5;

// The ride shows no captions. beanstalk.js captions the change of pods at Midway itself.

export const BEATS = [];

// The climber's colours match the map's own climbers.

const RGB = { WARM: [1.7, 1.25, .8], WHITE: [2.4, 2.4, 2.6], CYAN: [.35, 1.4, 2.2], GREEN: [.3, 2.2, .7] };
const POD = climber(THREE, RGB);

// The rider sits inside the pod, on the side facing AIM, the middle of the city in meters east and south of the
// Root. At the dock the rider looks due south, through the wide gap between the Root's fins, and turns to AIM
// as the pod clears them. IN is the eye and PODC the pod's centre, both from the climber.

export const AIM = new THREE.Vector3(-1300, 0, 2700);
const PODC = new THREE.Vector3(...POD.pod);
const AIM_H = new THREE.Vector3(AIM.x, 0, AIM.z).normalize();
export const IN = PODC.clone().addScaledVector(AIM_H, 3.6).add(new THREE.Vector3(0, 1.6 - (POD.h - POD.r), 0));
const YAW = Math.atan2(-(AIM.x - IN.x), -(AIM.z - IN.z)), AIM_D = Math.hypot(AIM.x - IN.x, AIM.z - IN.z), BACK = YAW - Math.PI;
const GAP = Math.atan2(.052, -.9986);

// Pitches the rider holds: up the tether toward the station, and at the berth's arms once docked. Once docked the
// view also turns SIDE off the tether, to look across the bay.

const ZENITH = 76 * Math.PI / 180, BERTH = 24 * Math.PI / 180, SIDE = -50 * Math.PI / 180;

// The glass pod's frame, seen from inside: rings where the walls meet the domes, mullions up the walls and ribs
// over both domes. All of it is thin and faint, so the view shows through. Both the map and the near scene show a
// copy.

export function podFrame() {
  const g = new THREE.Group(), r = POD.r - .08, half = POD.h - POD.r;
  const faint = { transparent: true, depthWrite: false, fog: false };
  const dark = new THREE.MeshBasicMaterial({ color: 0x0c1016, opacity: .16, ...faint });
  for (const y of [-half, half]) g.add(new THREE.Mesh(new THREE.TorusGeometry(r, .04, 6, 72).rotateX(Math.PI / 2).translate(0, y, 0), dark));
  for (let k = 0; k < 12; k++) {
    const a = k / 12 * Math.PI * 2;
    g.add(new THREE.Mesh(new THREE.BoxGeometry(.08, 2 * half, .08).translate(r * Math.cos(a), 0, r * Math.sin(a)), dark));
    for (const s of [1, -1]) g.add(new THREE.Mesh(new THREE.TorusGeometry(r, .04, 5, 18, Math.PI / 2).scale(1, s, 1).rotateY(-a).translate(0, s * half, 0), dark));
  }
  g.position.copy(PODC);
  return g;
}

// A cubic through the keys that never overshoots (Fritsch–Carlson).

function hermite(xs, ys, m) {
  const n = xs.length;
  return x => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0;
    while (x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (3 * t2 - 2 * t3) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}
function monotone(xs, ys) {
  const n = xs.length, d = [], m = [];
  for (let i = 0; i < n - 1; i++) d[i] = (ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]);
  m[0] = d[0] * .3; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b;
    if (s > 9) { const k = 3 / Math.sqrt(s); m[i] = k * a * d[i]; m[i + 1] = k * b * d[i]; }
  }
  return hermite(xs, ys, m);
}

const VERT = `
  varying vec3 vW;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.);
    vW = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;

// The tether as both rides draw it: a dark buckyweave ribbon, woven in 1.25 m tapes, between two lit edge cables.
// Seen along its length from the pod it reads as a ribbon, not a flat sheet. The ribbon carries collars every 60 m
// and node rings every 480 m, and fades them as the pod speeds up, before they would strobe. The cables glow
// steadily, as in New Angeles, brighter with distance so they still read as lines where they narrow. ring()
// antialiases each ring by the meters a pixel spans and fades it where the rings crowd. set(y0, y1, base, speed)
// spans it from y0 to y1 in its layer's meters; base is the height over the Root at y = 0, and speed the pod's in
// m/s.

const RING = `
  float ring(float h, float P, float w) {
    float fw = max(fwidth(h), 1e-4), d = abs(fract(h / P + .5) - .5) * P;
    return (1. - smoothstep(w * .5, w * .5 + fw, d)) * min(1., w / fw) * (1. - smoothstep(P * .12, P * .25, fw));
  }`;
const RIBBON = {
  vertexShader: `
    varying vec3 vW, vN;
    varying float vX;
    void main() {
      vec4 w = modelMatrix * vec4(position, 1.);
      vW = w.xyz; vX = position.x + position.z; vN = normalize(mat3(modelMatrix) * normal);
      gl_Position = projectionMatrix * viewMatrix * w;
    }`,
  fragmentShader: `
    uniform float uPhase, uSpeed;
    varying vec3 vW, vN;
    varying float vX;
    ${RING}
    void main() {
      vec3 n = normalize(vN);
      float lam = .55 + .45 * max(dot(n, normalize(vec3(.5, .3, .7))), 0.) + .25 * max(-n.x, 0.);
      float q = vX * .8, fq = fwidth(q), tape = mix(.75 + .5 * smoothstep(.5 - fq, .5 + fq, fract(q)), 1., smoothstep(.2, .45, fq));
      float h = vW.y + uPhase;
      vec3 e = vec3(.35, .75, 1.2) * ring(h, 60., .6) * .9 * (1. - smoothstep(150., 900., uSpeed));
      e += vec3(1.4, 1.1, .7) * ring(h, 480., 1.9) * 2.5 * (1. - smoothstep(1200., 7000., uSpeed));
      gl_FragColor = vec4(vec3(.011, .013, .017) * lam * tape + e, 1.);
    }`,
};
const CABLE = {
  vertexShader: VERT,
  fragmentShader: `
    varying vec3 vW;
    void main() {
      gl_FragColor = vec4(vec3(.5, .95, 1.) * mix(.04, .2, smoothstep(30., 400., distance(vW, cameraPosition))), 1.);
    }`,
};
const RIBBON_GEO = new THREE.BoxGeometry(10.5, 1, 2.6), CABLE_GEO = new THREE.BoxGeometry(1, 1, 1);

export function ribbon() {
  const rib = new THREE.ShaderMaterial({ uniforms: { uPhase: { value: 0 }, uSpeed: { value: 0 } }, ...RIBBON });
  const cable = new THREE.ShaderMaterial(CABLE);
  const group = new THREE.Group();
  group.add(new THREE.Mesh(RIBBON_GEO, rib));
  for (const x of [-5.88, 5.88]) { const s = new THREE.Mesh(CABLE_GEO, cable); s.position.x = x; group.add(s); }
  return {
    group,
    set(y0, y1, base, speed) {
      group.visible = y1 > y0 + 1;
      if (!group.visible) return;
      for (const m of group.children) { m.position.y = (y0 + y1) / 2; m.scale.y = y1 - y0; }
      rib.uniforms.uPhase.value = base % 9600; rib.uniforms.uSpeed.value = speed;
    },
  };
}

// A stop's glint shrinks as a ride leaves the stop and grows as it nears it. Its size on screen falls as d^-0.75
// with the distance d, from s0 at d0, where the stop's own model takes over. Below about 1.5 px it keeps that size
// and dims instead. glintSize returns [scale, dim].

const GLINT_MIN = .0018;
export const glintSize = (d, d0, s0) => {
  const s = s0 * (d0 / Math.max(d, d0)) ** .75;
  return [Math.max(s, GLINT_MIN), Math.min(1, s / GLINT_MIN)];
};

const dot = () => {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, '#fff'); r.addColorStop(.2, 'rgba(255,255,255,.6)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
};

// mw is the station, far the far scene, dock the pod's start height and fov the map camera's.

export function climb(mw, far, dock, fov) {
  const HD = HS + mw.dockY;

  // Height runs on a logit curve, ln(h / (HD - h)), through keyed times. It grows by a steady factor per second
  // after the city stretch, and the gap to the dock shrinks by one near the end.

  // The pod creeps off the dock and gathers speed.

  const KEYS = [[DEPART, dock], [5, dock + 6], [6, dock + 60], [7, dock + 300], [8.2, 1600], [9.4, 4200], [HANDOVER, 8000],
    [11.6, 15e3], [13.6, 8e4], [15.8, 6e5], [18.6, 8e6], [21.4, 3.08e7], [23.2, 3.35e7], [25, HD - 1.2e6], [27.2, HD - 4e4],
    [29.4, HD - 3000], [31.4, HD - 60], [DOCKED, HD - .2]];
  const logit = h => Math.log(h) - Math.log(HD - h);
  const f = monotone(KEYS.map(k => k[0]), KEYS.map(k => logit(k[1])));
  const heightAt = t => HD / (1 + Math.exp(-f(t)));

  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(fov, 1, .5, 1e8);
  const sunLight = new THREE.DirectionalLight(0xfff0dc, 0);
  sunLight.position.copy(SUN).multiplyScalar(1000);
  const moon = new THREE.DirectionalLight(0x9db4ff, .5);
  moon.position.set(-600, 900, 300);
  scene.add(sunLight, moon, new THREE.HemisphereLight(0x2a3d66, 0x120c08, .35));

  // The tether: the ribbon and its cables for 20 km round the pod, and a thread from the Root to the Castle.

  const rib = ribbon();
  const threadGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(18), 3));
  const thread = new THREE.LineSegments(threadGeo, new THREE.LineBasicMaterial({ color: new THREE.Color(.35, .75, 1).multiplyScalar(1.6), transparent: true, opacity: .55 }));
  thread.frustumCulled = false;
  scene.add(rib.group, thread);

  // The map's climber, its pod and the pod's frame. While the rider is inside, the shell hides and only the frame
  // shows, so its lit stripe never glares beside the window. As it nears the dock its lights burn brighter than
  // the map's, so the pod still reads inside the bay from a few hundred meters.

  const pod = new THREE.Group(), shell = new THREE.Group();
  const podBody = new THREE.MeshStandardMaterial({ color: 0x2a313e, metalness: .7, roughness: .42, flatShading: true });
  const podLit = new THREE.MeshBasicMaterial({ vertexColors: true });
  shell.add(new THREE.Mesh(POD.body, podBody), new THREE.Mesh(POD.lit, podLit));
  pod.add(shell, podFrame());
  scene.add(pod);

  // Satellites with blinking lights between 300 and 30,000 km, a little off the tether, so they stream past.

  let seed = 3;
  const rand = () => { seed = seed + 0x6d2b79f5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const SN = 36, sats = [], satPos = new Float32Array(SN * 3), satCol = new Float32Array(SN * 3), dotTex = dot();
  for (let i = 0; i < SN; i++) {
    const A = 3e5 * 100 ** rand(), L = A * (.02 + rand() * .07), a = rand() * TAU;
    sats.push({ A, x: L * Math.cos(a), z: L * Math.sin(a), ph: rand() * 10, red: rand() < .4 });
  }
  const satGeo = new THREE.BufferGeometry();
  satGeo.setAttribute('position', new THREE.BufferAttribute(satPos, 3));
  satGeo.setAttribute('color', new THREE.BufferAttribute(satCol, 3));
  const satPts = new THREE.Points(satGeo, new THREE.PointsMaterial({ size: 3, sizeAttenuation: false, vertexColors: true, transparent: true, depthWrite: false, map: dotTex, alphaTest: .02 }));
  satPts.frustumCulled = false;
  scene.add(satPts);

  scene.add(mw.group);

  // A glint stands for Midway while it is too small to see. Its size follows the distance (glintSize).

  const glint = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, color: new THREE.Color(1, .95, .85).multiplyScalar(5), sizeAttenuation: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  glint.scale.setScalar(.022);
  scene.add(glint);

  // ---------- camera ----------

  // The rider faces AIM and follows the city down as the pod climbs, after the first turn from the gap. From
  // TURN0 the view lifts off Earth toward the station overhead. From PAN, with the view already high, it turns
  // half a turn west to look up the tether, so the ribbon's face never fills the view. As the pod rises into the
  // bay the view comes down to the berth and turns SIDE across the bay. It never rolls, so Midway's orbit can
  // take over from it.

  const ease = u => { u = THREE.MathUtils.clamp(u, 0, 1); return u * u * u * (u * (u * 6 - 15) + 10); };
  const cityPitch = h => -Math.atan2(h + IN.y, AIM_D);
  const euler = new THREE.Euler(0, YAW, 0, 'YXZ');
  function pose(t, h) {
    if (t > GLIDE) return glide(t, h);
    let pitch = cityPitch(h), yaw = lerp(GAP, YAW, ease((t - DEPART - .6) / 3));
    if (t > TURN0) {
      const dock = ease((t - 31.2) / (DOCKED - 31.2 + .6));
      pitch = lerp(lerp(pitch, ZENITH, ease((t - TURN0) / 3.4)), BERTH, dock);
      yaw = lerp(YAW, BACK, ease((t - PAN) / 3.6)) + SIDE * dock;
    }
    cam.position.copy(IN);
    shell.visible = false;
    cam.quaternion.setFromEuler(euler.set(pitch, yaw, 0));
    return cam;
  }

  // After docking the view backs out of the pod through its glass, keeping the pod in sight, drops out of the
  // bay's mouth and draws back to Midway's home view, where the station's orbit takes over. On the way down the
  // same path runs backwards from wherever the visitor left the orbit. Both curves run in station meters, through
  // the same number of points, so each aim belongs to the point it is seen from: the path the camera takes, aims
  // what it looks at. glideTo(pos, quat) sets the goal at the far end; with no pose it is Midway's home.

  const path = new THREE.CatmullRomCurve3([], false, 'centripetal'), aims = new THREE.CatmullRomCurve3([], false, 'centripetal');
  const _p = new THREE.Vector3(), _a = new THREE.Vector3(), _f = new THREE.Vector3();
  let goal = null, goalAspect = 0;
  function glideTo(pos = null, quat = null) {
    goal = pos && { pos: pos.clone(), quat: quat.clone() };
    goalAspect = 0;
  }
  function build() {
    let pos, look;
    if (goal) {
      pos = goal.pos;
      _f.set(0, 0, -1).applyQuaternion(goal.quat);
      const flat = _f.x * _f.x + _f.z * _f.z, s = flat > 1e-4 ? THREE.MathUtils.clamp(-(pos.x * _f.x + pos.z * _f.z) / flat, 40, 4000) : 700;
      look = pos.clone().addScaledVector(_f, s);
    } else {
      const v = homeView(mw, cam.aspect);
      look = new THREE.Vector3(v.px, v.py, v.pz);
      pos = new THREE.Vector3(Math.sin(v.pol) * Math.cos(v.az), Math.cos(v.pol), Math.sin(v.pol) * Math.sin(v.az)).multiplyScalar(v.dist).add(look);
    }
    goalAspect = cam.aspect;
    const dock = mw.dockY, mouth = mw.mouth, at = (v, y) => v.clone().setY(v.y + y);
    const eye = at(IN, dock), podc = at(PODC, dock), ahead = new THREE.Vector3(0, 0, -1).applyEuler(euler.set(BERTH, BACK + SIDE, 0));
    const back = new THREE.Vector3(0, 0, 1).applyEuler(euler.set(0, BACK + SIDE, 0)), out = (r, y) => back.clone().multiplyScalar(r).setY(y);

    // Between the bay and the far end the path keeps clear of the deck's rim.

    const r = Math.hypot(pos.x, pos.z), via = pos.clone().multiplyScalar(Math.max(1, 1150 / Math.max(r, 1))).setY((mouth - 290 + pos.y) / 2);
    path.points = [eye, at(podc, -6).addScaledVector(back, 16), out(46, mouth - 34), out(300, mouth - 290), via, pos];
    aims.points = [eye.clone().addScaledVector(ahead, 20), podc, podc, new THREE.Vector3(0, dock + 40, 0), look.clone().lerp(new THREE.Vector3(0, dock + 40, 0), .35), look];
  }

  // The shell fades in once the camera is a few meters outside the pod, so the glass never fills the view.

  function glide(t, h) {
    if (!goalAspect || (!goal && goalAspect !== cam.aspect)) build();
    const u = ease((t - GLIDE) / (END - GLIDE));
    path.getPoint(u, _p); aims.getPoint(u, _a);
    _f.subVectors(_a, _p);
    cam.position.copy(_p).setY(_p.y + HS - h);
    cam.quaternion.setFromEuler(euler.set(Math.atan2(_f.y, Math.hypot(_f.x, _f.z)), Math.atan2(-_f.x, -_f.z), 0));
    const off = Math.hypot(Math.hypot(cam.position.x - PODC.x, cam.position.z - PODC.z), Math.max(0, Math.abs(cam.position.y - PODC.y) - (POD.h - POD.r)));
    const k = smooth(off, POD.r + 4, POD.r + 10);
    shell.visible = k > 0;
    for (const m of [podBody, podLit]) { m.transparent = k < 1; m.opacity = k; }
    return cam;
  }

  // Outside the docked pod on the city's side, clear of the dock's cage, looking at it: u = 0 is 150 m out, u = 1
  // the last stop before boarding.

  const OUT_A = PODC.clone().addScaledVector(AIM_H, 150).add(new THREE.Vector3(0, 34, 0)), OUT_B = PODC.clone().addScaledVector(AIM_H, 58).add(new THREE.Vector3(0, 8, 0));
  const _m = new THREE.Matrix4();
  function outside(u, out) {
    out.position.lerpVectors(OUT_A, OUT_B, u);
    out.quaternion.setFromRotationMatrix(_m.lookAt(out.position, PODC, THREE.Object3D.DEFAULT_UP));
    return out;
  }

  // Moves the near scene to height h and the far scene under the camera. Returns the exposure. glare() says how
  // deep the camera is in the dock bay, from 0 outside to 1 inside, where the bloom must calm down.

  let lastH = null, glare = 0;
  function update(t, now, h, dt) {
    const view = far.update(cam, h + cam.position.y, cam.position.x, cam.position.z);
    const r0 = Math.max(-2e4, -h), r1 = Math.min(2e4, HC - h), d = HS - h;
    rib.set(r0, r1, h, lastH == null || !dt ? 0 : Math.abs(h - lastH) / dt);
    lastH = h;

    // The thread runs where the ribbon and Midway are not, so it never fights the ribbon's face for depth.

    const cuts = [[r0, r1], [d + mw.bottom - 60, d + mw.top + 60]].sort((a, b) => a[0] - b[0]), pts = threadGeo.attributes.position.array;
    let y = -h, k = 0;
    pts.fill(0);
    for (const [a, b] of [...cuts, [HC - h, HC - h]]) { if (a > y) { pts[k + 1] = y; pts[k + 4] = Math.min(a, HC - h); k += 6; } y = Math.max(y, b); }
    threadGeo.setDrawRange(0, k / 3);
    threadGeo.attributes.position.needsUpdate = true;

    for (let i = 0; i < SN; i++) {
      const s = sats[i], k = Math.sin(now * 2.4 + s.ph) > .6 ? 3 : 0;
      satPos.set([s.x, s.A - h, s.z], i * 3);
      satCol.set(s.red ? [k, .2 * k, .15 * k] : [k, k, k], i * 3);
    }
    satGeo.attributes.position.needsUpdate = satGeo.attributes.color.needsUpdate = true;
    satPts.material.opacity = smooth(h, 2e5, 6e5);

    mw.group.position.set(0, d, 0);
    podLit.color.setScalar(1 + 1.6 * smooth(cam.position.distanceTo(PODC), 30, 200));
    glare = 1 - smooth(Math.hypot(cam.position.x, cam.position.z, cam.position.y - (HD - h - 10)), 50, 220);
    mw.group.visible = d < 2.5e6;
    mw.update(now);
    const [gs, gk] = glintSize(Math.abs(d), 8e4, .022);
    glint.position.set(0, d, 0);
    glint.scale.setScalar(gs);
    glint.material.opacity = smooth(-d, -2.5e6, -1.2e6) * (1 - smooth(-d, -8e4, -2.5e4)) * (.3 + .7 * view.sun) * gk;
    sunLight.intensity = 3.2 * view.sun;
    moon.intensity = .5 * (1 - smooth(h, 2e4, 2e5));

    // The depth range follows what is near, so the station keeps its depth precision as it closes in.

    cam.far = THREE.MathUtils.clamp(d + 3e4, 4e4, 1e8);
    cam.near = cam.far > 1e6 ? 1 : .5;
    cam.updateProjectionMatrix();
    return lerp(lerp(1.1, 1.45, smooth(h, 2e4, 2e5)), .95, view.sun);
  }

  return { scene, cam, pod, shell, heightAt, pose, glideTo, outside, update, glare: () => glare, HD };
}
