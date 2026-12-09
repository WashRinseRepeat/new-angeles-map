// The climb from the Root's dock to Midway Station Down, in 30 seconds. The first stretch, to 8 km, runs in the city
// itself: beanstalk.js puts the map's camera on these keys round the tour pod. Above it this module's near scene
// takes over: the tether, the pod, satellites and Midway in meters round the pod, drawn over space.js's far scene.
// Times are seconds from the dock. Heights are meters over the Root's ground.

import * as THREE from 'three';
import { GEO, R, SUN } from './space.js';

const TAU = Math.PI * 2, D = Math.PI / 180;
const smooth = THREE.MathUtils.smoothstep, lerp = THREE.MathUtils.lerp;
export const HS = GEO * 1000, HC = 70000e3;

// The city stretch ends at HANDOVER, where the map's view of the city matches the top-down render on the globe.
// The pod docks at DOCKED, and the camera pulls out until END.

export const HANDOVER = 5.2, DOCKED = 30, END = 33;

export const BEATS = [
  [0, 'Leaving the Root', 'New Angeles falls away.'],
  [1.2, 'Through the clouds', 'The city lights them from below.'],
  [6.5, 'The night side', 'City lights trace the coasts.'],
  [16, 'First light', 'The sun clears Earth\'s northern limb.'],
  [21, 'Midway Station', '35,786 km up.'],
];

// Camera keys: time, radius round the tether, azimuth, height over the pod, and where it looks. The city lies
// west (-x) and south (+z) of the Root.

const CAM = [
  [0, 60, 200, 20, [-.55, -.35, .75]],
  [1.6, 80, 222, 10, [-.65, -.1, .75]],
  [3, 110, 250, 30, [-.6, -.45, .66]],
  [HANDOVER, 150, 280, 50, [-.45, -.8, .4]],
  [6.5, 180, 300, 50, [-.35, -.9, .25]],
  [8.5, 200, 315, 40, [-.75, -.22, .62]],
  [11, 160, 330, 60, [-.25, -.92, .3]],
  [14.5, 160, 350, 50, 'earth'],
  [17.5, 170, 372, 40, 'limb'],
  [19.5, 170, 380, 40, 'limb'],
  [21.5, 120, 395, -20, 'station'],
  [24, 200, 410, -60, 'station'],
  [26.5, 900, 425, -700, 'station'],
  [28.5, 1100, 438, -200, 'dock'],
  [31, 2300, 460, 900, 'station'],
  [END, 2400, 466, 1700, 'station'],
];

// A cubic through the keys that never overshoots (Fritsch–Carlson), and Catmull-Rom tangents for camera values.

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
function spline(xs, ys) {
  const n = xs.length, m = ys.map((_, i) => i === 0 || i === n - 1 ? 0 : (ys[i + 1] - ys[i - 1]) / (xs[i + 1] - xs[i - 1]));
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

  const KEYS = [[0, dock], [1, 600], [2, 1300], [3, 2600], [4.1, 4800], [HANDOVER, 8000], [6.2, 15e3], [8.5, 8e4], [11, 6e5],
    [14.5, 8e6], [17.5, 3.08e7], [19.5, 3.35e7], [21.5, HD - 1.2e6], [24, HD - 4e4], [26.5, HD - 3000], [28.5, HD - 60], [DOCKED, HD - .2]];
  const logit = h => Math.log(h) - Math.log(HD - h);
  const f = monotone(KEYS.map(k => k[0]), KEYS.map(k => logit(k[1])));
  const heightAt = t => HD / (1 + Math.exp(-f(t)));
  const CT = CAM.map(k => k[0]);
  const camR = spline(CT, CAM.map(k => k[1])), camA = spline(CT, CAM.map(k => k[2])), camY = spline(CT, CAM.map(k => k[3]));

  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(fov, 1, 4, 1e8);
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
        gl_FragColor = vec4(vec3(.085, .095, .11) * lam + e, 1.);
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
  const threadGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(6), 3));
  const thread = new THREE.Line(threadGeo, new THREE.LineBasicMaterial({ color: new THREE.Color(.35, .75, 1).multiplyScalar(1.6), transparent: true, opacity: .55 }));
  thread.frustumCulled = false;
  scene.add(ribbon, strips, thread);

  // The beanpod: twenty meters long, five across, three lit decks, clamped to the ribbon's +z face.

  const pod = new THREE.Group();
  pod.add(new THREE.Mesh(new THREE.CapsuleGeometry(2.5, 15, 8, 20), new THREE.MeshStandardMaterial({ color: 0xd7dde4, roughness: .35, metalness: .3 })));
  for (const y of [-4, 0, 4]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(2.56, 2.56, .7, 24, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd9a0).multiplyScalar(2.5) }));
    w.position.y = y; pod.add(w);
  }
  const clamp = new THREE.Mesh(new THREE.BoxGeometry(5, 7, 4), new THREE.MeshStandardMaterial({ color: 0x2b323b, roughness: .8 }));
  clamp.position.set(0, 6, -3.5); pod.add(clamp);
  const podLamp = new THREE.Mesh(new THREE.SphereGeometry(.5, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, .15, .1).multiplyScalar(6) }));
  podLamp.position.y = 10.4; pod.add(podLamp);
  pod.position.z = 7;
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

  const UP = new THREE.Vector3(0, 1, 0), NORTH = new THREE.Vector3(0, 0, -1);
  const look = new THREE.Vector3(), tmp = new THREE.Vector3(), stationAt = new THREE.Vector3(), dirs = [0, 1, 2, 3].map(() => new THREE.Vector3());
  function lookDir(spec, h, out) {
    if (Array.isArray(spec)) return out.set(...spec).normalize();
    if (spec === 'earth') return out.set(0, -.985, -.17).normalize();
    if (spec === 'limb') { const a = Math.asin(R / (R + h / 1000)) * .96; return out.set(0, -Math.cos(a), -Math.sin(a)); }
    if (spec === 'dock') return out.set(0, HS - h + mw.dockY - 60, 0).sub(cam.position).normalize();
    return out.copy(stationAt).sub(cam.position).normalize();
  }

  // Puts cam at time t, with the pod at the origin, and looks along a Catmull-Rom curve through the keys' look
  // directions, each resolved for this moment. The up vector turns north when the view looks almost straight down.

  function pose(t, h) {
    const r = camR(t), a = camA(t) * D;
    cam.position.set(r * Math.cos(a), camY(t), r * Math.sin(a));
    stationAt.set(0, HS - h, 0);
    let i = 0;
    while (i < CAM.length - 2 && t > CAM[i + 1][0]) i++;
    const P = [Math.max(0, i - 1), i, i + 1, Math.min(CAM.length - 1, i + 2)].map((k, j) => lookDir(CAM[k][4], h, dirs[j]));
    const t0 = CAM[i][0], t1 = CAM[i + 1][0], u = THREE.MathUtils.clamp((t - t0) / (t1 - t0), 0, 1), u2 = u * u, u3 = u2 * u;
    look.set(0, 0, 0)
      .addScaledVector(P[0], (-u3 + 2 * u2 - u) / 2).addScaledVector(P[1], (3 * u3 - 5 * u2 + 2) / 2)
      .addScaledVector(P[2], (-3 * u3 + 4 * u2 + u) / 2).addScaledVector(P[3], (u3 - u2) / 2).normalize();
    cam.up.copy(UP).lerp(NORTH, smooth(Math.abs(look.y), .85, .99)).normalize();
    cam.lookAt(tmp.copy(cam.position).add(look));
    return cam;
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
    threadGeo.attributes.position.array.set([0, -h, 0, 0, HC - h, 0]);
    threadGeo.attributes.position.needsUpdate = true;
    podLamp.visible = Math.sin(now * 3) > .3;

    for (let i = 0; i < SN; i++) {
      const s = sats[i], k = Math.sin(now * 2.4 + s.ph) > .6 ? 3 : 0;
      satPos.set([s.x, s.A - h, s.z], i * 3);
      satCol.set(s.red ? [k, .2 * k, .15 * k] : [k, k, k], i * 3);
    }
    satGeo.attributes.position.needsUpdate = satGeo.attributes.color.needsUpdate = true;
    satPts.material.opacity = smooth(h, 2e5, 6e5);

    const d = HS - h;
    mw.group.position.set(0, d, 0);
    mw.group.visible = d < 2.5e6;
    mw.update(now);
    glint.position.set(0, d, 0);
    glint.material.opacity = smooth(-d, -2.5e6, -1.2e6) * (1 - smooth(-d, -8e4, -2.5e4)) * (.3 + .7 * view.sun);
    sunLight.intensity = 3.2 * view.sun;
    moon.intensity = .5 * (1 - smooth(h, 2e4, 2e5));
    return lerp(lerp(1.1, 1.45, smooth(h, 2e4, 2e5)), .95, view.sun);
  }

  return { scene, cam, pod, heightAt, pose, update, HD, dockAt: HS + mw.dockY };
}
