// The ride from the Root's dock to Midway Station Down. The camera flies to the docked pod, boards it, and rides
// inside it, facing the middle of New Angeles. Near the top it tilts up to the station and stays with the pod
// until it docks. The first stretch, to 8 km, runs in the city itself: beanstalk.js puts the map's camera on this
// pose. Above it this module's near scene takes over: the tether, the pod, satellites and Midway in meters round
// the climber, drawn over space.js's far scene. Times are seconds from the click. Heights are meters over the
// Root's ground, and the near scene's origin is the climber on the tether.

import * as THREE from 'three';
import { climber } from '../landmarks/hall.js';
import { GEO, SUN } from './space.js';

const TAU = Math.PI * 2;
const smooth = THREE.MathUtils.smoothstep, lerp = THREE.MathUtils.lerp;
export const HS = GEO * 1000, HC = 70000e3;

// The camera reaches the pod by ENTER and the pod leaves at DEPART. The city stretch ends at HANDOVER, where the
// map's view of the city matches the top-down render on the globe. From TURN0 the rider looks up from Earth and
// turns west. At CUT the view steps outside the pod, facing the tether, tilts up it to the station by RISEN and
// draws back until PULLED to where Midway's orbit takes over. The pod docks at DOCKED, and Midway opens at END.

export const ENTER = 3, DEPART = 4, HANDOVER = 10.5, TURN0 = 22, CUT = 24.4, RISEN = 26.8, PULLED = 31.5, DOCKED = 33, END = 34;

export const BEATS = [
  [0, 'Earth Station', 'Boarding at the Root.'],
  [DEPART, 'Leaving the Root', 'New Angeles falls away.'],
  [7, 'Through the clouds', 'The city lights them from below.'],
  [12, 'The night side', 'City lights trace the coasts.'],
  [19.5, 'First light', 'The sun clears Earth\'s southern limb.'],
  [CUT, 'Midway Station', '35,786 km up.'],
];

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
const LIFT = -10 * Math.PI / 180;

// Outside, the view draws back from OUT_0 to OUT_1, on the city's side of the tether, and looks at LOOK_Y on
// the tether in station meters, between Midway Station Down and the platform.

const OUT_0 = AIM_H.clone().multiplyScalar(260).setY(-110), OUT_1 = AIM_H.clone().multiplyScalar(620).setY(-360), LOOK_Y = -700;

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

  // The tether, as wide as the map's: the ribbon and its lit edge cables for 20 km round the pod, and a thread
  // from the Root to the Castle. The edge bands sit at fixed heights, so they stream past; uPhase carries the
  // height modulo their spacing.

  // The ribbon shades like the map's own: buckyweave lit by its facing, collars every 60 m and node rings every
  // 480 m. Both fade as the pod speeds up, before they would strobe.

  const ribbonMat = new THREE.ShaderMaterial({
    uniforms: { uPhase: { value: 0 }, uSpeed: { value: 0 } },
    vertexShader: `varying vec3 vW, vN; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `
      uniform float uPhase, uSpeed;
      varying vec3 vW, vN;
      void main() {
        vec3 n = normalize(vN);
        float lam = .55 + .45 * max(dot(n, normalize(vec3(.5, .3, .7))), 0.) + .25 * max(-n.x, 0.);
        float h = vW.y + uPhase, s = fract(h / 60.), node = fract(h / 480.);
        vec3 e = vec3(.35, .75, 1.2) * (1. - smoothstep(.006, .016, s)) * .9 * (1. - smoothstep(150., 900., uSpeed));
        e += vec3(1.4, 1.1, .7) * (1. - smoothstep(.002, .006, node)) * 2.5 * (1. - smoothstep(1200., 7000., uSpeed));
        gl_FragColor = vec4(vec3(.03, .034, .04) * lam + e, 1.);
      }`,
  });
  const ribbon = new THREE.Mesh(new THREE.BoxGeometry(10.5, 1, 2.6), ribbonMat);
  const stripMat = new THREE.ShaderMaterial({
    uniforms: { uPhase: { value: 0 }, uT: { value: 0 } },
    vertexShader: VERT,
    fragmentShader: `
      uniform float uPhase, uT;
      varying vec3 vW;
      void main() {
        float y = vW.y + uPhase, f = fract(y / 400.);
        float band = 1. - smoothstep(0., .015, min(f, 1. - f));
        float chase = pow(fract(y / 1600. - uT * .35), 24.);
        gl_FragColor = vec4(vec3(.5, .95, 1.) * (.04 + 1.1 * band + 1.3 * chase), 1.);
      }`,
  });
  const strips = new THREE.Group();
  for (const x of [-5.88, 5.88]) { const s = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), stripMat); s.position.x = x; strips.add(s); }
  const threadGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(12), 3));
  const thread = new THREE.LineSegments(threadGeo, new THREE.LineBasicMaterial({ color: new THREE.Color(.35, .75, 1).multiplyScalar(1.6), transparent: true, opacity: .55 }));
  thread.frustumCulled = false;
  scene.add(ribbon, strips, thread);

  // The map's climber, its pod and the pod's frame. While the rider is inside, the shell hides and only the frame
  // shows, so its lit stripe never glares beside the window.

  const pod = new THREE.Group(), shell = new THREE.Group();
  shell.add(new THREE.Mesh(POD.body, new THREE.MeshStandardMaterial({ color: 0x2a313e, metalness: .7, roughness: .42, flatShading: true })));
  shell.add(new THREE.Mesh(POD.lit, new THREE.MeshBasicMaterial({ vertexColors: true })));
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

  // A glint stands for Midway while it is too small to see.

  const glint = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, color: new THREE.Color(1, .95, .85).multiplyScalar(5), sizeAttenuation: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  glint.scale.setScalar(.022);
  scene.add(glint);

  // ---------- camera ----------

  // The rider faces AIM and follows the city down as the pod climbs, after the first turn from the gap. Between TURN0 and CUT the view lifts off
  // Earth to just under the horizon and pans a quarter turn west. The lift leads, so the pan never spins Earth.
  // From CUT the view sits outside, draws back along the city's side and tilts from the horizon up to LOOK_Y.
  // The view never rolls, so Midway's orbit can take over from it. at forces inside ('in') or outside ('out')
  // for the frame before a cut.

  const ease = u => { u = THREE.MathUtils.clamp(u, 0, 1); return u * u * u * (u * (u * 6 - 15) + 10); };
  const cityPitch = h => -Math.atan2(h + IN.y, AIM_D);
  const euler = new THREE.Euler(0, YAW, 0, 'YXZ');
  const side = t => t >= CUT ? 'out' : 'in';
  function pose(t, h, at = side(t)) {
    let pitch = cityPitch(h), yaw = lerp(GAP, YAW, ease((t - DEPART - .6) / 3));
    if (t > TURN0) {
      const u = (t - TURN0) / (CUT - TURN0);
      pitch = lerp(pitch, LIFT, ease(u / .75));
      yaw = lerp(YAW, YAW - Math.PI / 2, ease((u - .2) / .8));
    }
    if (at === 'out') {
      const e = ease((t - CUT) / (PULLED - CUT));
      cam.position.lerpVectors(OUT_0, OUT_1, e);
      pitch = lerp(0, Math.atan2(HS - h + LOOK_Y - cam.position.y, Math.hypot(cam.position.x, cam.position.z)), ease((t - CUT) / (RISEN - CUT)));
      yaw = BACK;
    } else cam.position.copy(IN);
    shell.visible = at === 'out';
    cam.quaternion.setFromEuler(euler.set(pitch, yaw, 0));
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

  // Moves the near scene to height h and the far scene under the camera. Returns the exposure.

  let lastH = null;
  function update(t, now, h, dt) {
    const view = far.update(cam, h + cam.position.y, cam.position.x, cam.position.z);
    const y0 = Math.max(-2e4, -h), y1 = Math.min(2e4, HC - h);
    ribbon.position.y = strips.position.y = (y0 + y1) / 2;
    ribbon.scale.y = strips.scale.y = y1 - y0;
    stripMat.uniforms.uPhase.value = h % 1600;
    ribbonMat.uniforms.uPhase.value = h % 9600;
    ribbonMat.uniforms.uSpeed.value = lastH == null || !dt ? 0 : Math.abs(h - lastH) / dt;
    lastH = h;
    stripMat.uniforms.uT.value = now;
    const d = HS - h, gap0 = Math.min(HC - h, d + mw.bottom - 60), gap1 = Math.max(-h, d + mw.top + 60);
    threadGeo.attributes.position.array.set([0, -h, 0, 0, gap0, 0, 0, gap1, 0, 0, HC - h, 0]);
    threadGeo.attributes.position.needsUpdate = true;

    for (let i = 0; i < SN; i++) {
      const s = sats[i], k = Math.sin(now * 2.4 + s.ph) > .6 ? 3 : 0;
      satPos.set([s.x, s.A - h, s.z], i * 3);
      satCol.set(s.red ? [k, .2 * k, .15 * k] : [k, k, k], i * 3);
    }
    satGeo.attributes.position.needsUpdate = satGeo.attributes.color.needsUpdate = true;
    satPts.material.opacity = smooth(h, 2e5, 6e5);

    mw.group.position.set(0, d, 0);
    mw.group.visible = d < 2.5e6;
    mw.update(now);
    glint.position.set(0, d, 0);
    glint.material.opacity = smooth(-d, -2.5e6, -1.2e6) * (1 - smooth(-d, -8e4, -2.5e4)) * (.3 + .7 * view.sun);
    sunLight.intensity = 3.2 * view.sun;
    moon.intensity = .5 * (1 - smooth(h, 2e4, 2e5));

    // The depth range follows what is near, so the station keeps its depth precision as it closes in.

    cam.far = THREE.MathUtils.clamp(d + 3e4, 4e4, 1e8);
    cam.near = cam.far > 1e6 ? 1 : .5;
    cam.updateProjectionMatrix();
    return lerp(lerp(1.1, 1.45, smooth(h, 2e4, 2e5)), .95, view.sun);
  }

  return { scene, cam, pod, shell, heightAt, pose, side, outside, update, HD };
}
