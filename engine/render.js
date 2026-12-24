// Renderer, scene, camera, post-processing, fog, labels and the ground surfaces.

import * as THREE from 'three';
import { MapControls } from 'three/addons/controls/MapControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { FullScreenQuad, Pass } from 'three/addons/postprocessing/Pass.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CENTRE, CENTRE_R, CITY, DX, DZ, rng } from './core.js';
import { CLOCK, SETTING } from './setting.js';
import { LOTS, RELIEF, groundAt as groundY, lakeLevel, lotFaces } from './relief.js';
import { TessellateModifier } from 'three/addons/modifiers/TessellateModifier.js';
import { EDGE_GLSL, EDGE_U } from './edge.js';
import { depthTexture, floatDepth, reversed } from './depth.js';
import { PART, split } from './chunks.js';
import { CLAIMED, fallsGeometry, mistGeometry, riverGeometry, rockGeometry } from './rivers.js';

// ---------- renderer ----------

// The scene renders into the composer's own target, so the canvas only receives the output pass and needs no MSAA.

export const renderer = new THREE.WebGLRenderer({ antialias: false });
renderer.domElement.addEventListener('webglcontextlost', () => console.warn(`WebGL context lost at ${renderer.domElement.width} × ${renderer.domElement.height} pixels`));
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.appendChild(renderer.domElement);

export const labels = new CSS2DRenderer();
labels.setSize(innerWidth, innerHeight);
labels.domElement.className = 'labels';
Object.assign(labels.domElement.style, { position: 'fixed', top: '0', pointerEvents: 'none' });
document.body.appendChild(labels.domElement);

// The pack sets the look: fog and sky colour, the sky and ground light, and the moon. A pack's look.sky is a gradient,
// [zenith, horizon, below] as hex colours, wrapped round the scene. Without it the sky is the fog colour. Under a clock,
// daylight.js draws the sky instead.

function skyTexture([top, mid, low]) {
  const c = document.createElement('canvas');
  c.width = 4; c.height = 256;
  const g = c.getContext('2d'), grad = g.createLinearGradient(0, 0, 0, 256), hex = v => `#${new THREE.Color(v).getHexString()}`;
  grad.addColorStop(0, hex(top)); grad.addColorStop(.48, hex(mid)); grad.addColorStop(.52, hex(mid)); grad.addColorStop(1, hex(low ?? mid));
  g.fillStyle = grad; g.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c);
  t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const LOOK = SETTING.look, CAM = SETTING.camera;
export const scene = new THREE.Scene();
export const FOG = new THREE.Color(LOOK.fog);
scene.background = LOOK.sky && !CLOCK ? skyTexture(LOOK.sky) : FOG;
scene.fog = new THREE.Fog(FOG, ...LOOK.fogStart);

// Fog distances are tuned for a close view and grow with the camera's distance from its target.

export const FOG_BASE = { ...LOOK.fogBase };
export const hemi = new THREE.HemisphereLight(...LOOK.hemi);
scene.add(hemi);
export const moon = new THREE.DirectionalLight(LOOK.moon[0], LOOK.moon[1]);
moon.position.set(...LOOK.moon[2]);
scene.add(moon);

// The pack sets the lens, the start view and the zoom and tilt limits.

export const camera = new THREE.PerspectiveCamera(CAM.fov, innerWidth / innerHeight, CAM.near, CAM.far);
camera.position.set(...CAM.position);
export const controls = new MapControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.target.set(...CAM.target);
controls.maxPolarAngle = Math.PI * CAM.maxPolar;
controls.minDistance = CAM.minDistance;
controls.maxDistance = CAM.maxDistance;

// Direct manipulation, as in Google Maps. Nothing eases.
// - One finger or the left or middle mouse button grabs the ground. The point under it stays under it.
// - Two fingers pan, pinch-zoom and twist about their midpoint.
// - Two fingers side by side that slide up or down together tilt the view.
// MapControls keeps the mouse's right-button rotate and wheel zoom.

controls.enablePan = false;
controls.mouseButtons.MIDDLE = -1;
controls.touches = { ONE: -1, TWO: -1 };
const GROUND = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), grabRay = new THREE.Raycaster(), ndc = new THREE.Vector2();
const UP = new THREE.Vector3(0, 1, 0), orbit = new THREE.Spherical();
const groundAt = (x, y, out) => {
  const r = renderer.domElement.getBoundingClientRect();
  ndc.set((x - r.left) / r.width * 2 - 1, -(y - r.top) / r.height * 2 + 1);
  grabRay.setFromCamera(ndc, camera);
  if (RELIEF) GROUND.constant = -controls.target.y;
  const p = grabRay.ray.intersectPlane(GROUND, out);
  return p && p.distanceTo(camera.position) < CAM.groundReach ? p : null;
};
const grab = new THREE.Vector3(), now = new THREE.Vector3(), shift = new THREE.Vector3();
const pA = new THREE.Vector3(), pB = new THREE.Vector3(), cA = new THREE.Vector3(), cB = new THREE.Vector3();
const touches = new Map(), pivot = new THREE.Vector3();
let grabbing = false, mode = null, first = null, prev = null;

// An open card locks the orbit on its subject. Drags and one finger then turn the view, pinches and the wheel
// zoom toward the target, and nothing pans.

export const LOCK = { on: false };
export function lockCamera(on) {
  LOCK.on = on;
  controls.mouseButtons.LEFT = on ? THREE.MOUSE.ROTATE : THREE.MOUSE.PAN;
  controls.mouseButtons.MIDDLE = on ? THREE.MOUSE.DOLLY : -1;
  controls.touches = on ? { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_ROTATE } : { ONE: -1, TWO: -1 };
  grabbing = false; mode = null; touches.clear();
}

// Several moves can arrive in one frame, so the next ray needs the moved camera at once. A drag slides the view
// level, and on a relief the frame loop lifts it with the ground.

const settle = () => { camera.lookAt(controls.target); camera.updateMatrixWorld(); };
const panTo = (x, y, from) => {
  if (!groundAt(x, y, now)) return;
  shift.subVectors(from, now).setY(0);
  camera.position.add(shift);
  controls.target.add(shift);
  settle();
};
const pair = () => {
  const [a, b] = touches.values();
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(b.x - a.x, b.y - a.y), a: Math.atan2(b.y - a.y, b.x - a.x), ax: a.x, ay: a.y, bx: b.x, by: b.y };
};

// A two-finger gesture picks its mode once both fingers have moved. A phone holds back a finger's first 15 px or so and
// then reports them at once, one finger after the other, so a finger that seems still gets LATE ms to follow. Fingers
// up to 50° from level that both go up or both go down tilt.

const LATE = 150;
let moved = 0;
const pickMode = (cur, at) => {
  const ax = cur.ax - first.ax, ay = cur.ay - first.ay, bx = cur.bx - first.bx, by = cur.by - first.by, a = Math.hypot(ax, ay), b = Math.hypot(bx, by);
  if (Math.max(a, b) < 6) return null;
  moved ||= at;
  if (Math.min(a, b) < 6) return at - moved > LATE ? 'map' : null;
  const upright = Math.abs(ay) > Math.abs(ax) && Math.abs(by) > Math.abs(bx);
  return Math.abs(Math.sin(first.a)) < .77 && upright && ay * by > 0 ? 'tilt' : 'map';
};
const twoFingers = cur => {
  if (mode === 'tilt') {
    orbit.setFromVector3(shift.subVectors(camera.position, controls.target));
    orbit.phi = THREE.MathUtils.clamp(orbit.phi - (cur.y - prev.y) * .006, .05, controls.maxPolarAngle);
    camera.position.copy(controls.target).add(shift.setFromSpherical(orbit));
    settle();
    return;
  }

  // The ground points under the fingers at the last move (pA, pB) and now (cA, cB) define one ground similarity.
  // Moving the camera by it puts both grabbed points back under the fingers, at any tilt.

  if (!groundAt(prev.ax, prev.ay, pA) || !groundAt(prev.bx, prev.by, pB) || !groundAt(cur.ax, cur.ay, cA) || !groundAt(cur.bx, cur.by, cB)) return;
  const span = cA.distanceTo(cB), dist = camera.position.distanceTo(controls.target);
  if (span < .01) return;
  const k = THREE.MathUtils.clamp(pA.distanceTo(pB) / span, controls.minDistance / dist, controls.maxDistance / dist);
  const turn = Math.atan2(cA.z - cB.z, cA.x - cB.x) - Math.atan2(pA.z - pB.z, pA.x - pB.x);
  for (const v of [camera.position, controls.target]) v.sub(cA).multiplyScalar(k).applyAxisAngle(UP, turn).add(pA);
  settle();
};

const el = renderer.domElement;
el.addEventListener('pointerdown', e => {
  if (!controls.enabled || LOCK.on) return;
  if (e.button === 1) e.preventDefault();
  if (e.pointerType !== 'touch') { grabbing = e.button < 2 && !!groundAt(e.clientX, e.clientY, grab); return; }
  touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
  grabbing = touches.size === 1 && !!groundAt(e.clientX, e.clientY, grab);
  if (touches.size === 2) { mode = null; moved = 0; first = prev = pair(); }
});
el.addEventListener('pointermove', e => {
  if (!controls.enabled || LOCK.on) return;
  if (e.pointerType !== 'touch') { if (grabbing) panTo(e.clientX, e.clientY, grab); return; }
  if (!touches.has(e.pointerId)) return;
  touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (touches.size === 1 && grabbing) return panTo(e.clientX, e.clientY, grab);
  if (touches.size !== 2) return;
  const cur = pair();
  if (!mode && (mode = pickMode(cur, e.timeStamp))) prev = cur;
  if (mode) { twoFingers(cur); prev = cur; }
});

// Lifting one of two fingers hands the pan to the finger that stays.

const release = e => {
  grabbing = false;
  if (!touches.delete(e.pointerId)) return;
  mode = null;
  if (touches.size === 1) { const [t] = touches.values(); grabbing = !!groundAt(t.x, t.y, grab); }
};
el.addEventListener('pointerup', release);
el.addEventListener('pointercancel', release);

// Trackpads, as on a MacBook: two fingers slide the map, a pinch zooms about the cursor, and ⌥ with two fingers
// turns and tilts. Browsers send the slide as a wheel event and the pinch as a wheel event with ctrlKey.
// Safari also sends pinch and twist as gesture events. A mouse wheel keeps MapControls' zoom.
// A mouse wheel sends notches: line steps, whole steps of 40 px or more, or in Chrome on macOS multiples of
// 4.000244140625 px. Under fractional display scaling Chrome's whole steps carry float noise, as -120.00000204 at
// 140 %, so a step within .001 px of a whole number counts. A trackpad slide starts with small pixel steps or a
// sideways part. Each burst of wheel events keeps the device it started with, so a slow trackpad tail never turns
// into a zoom.

const MAC_NOTCH = 4.000244140625;
const notch = e => e.deltaMode !== 0 || e.deltaY !== 0 && (e.deltaY % MAC_NOTCH === 0
  || Math.abs(e.deltaY - Math.round(e.deltaY)) < .001 && Math.abs(e.deltaY) >= 40);
export const padLike = e => e.ctrlKey || e.deltaX !== 0 || !notch(e);
const zoomAbout = (p, k) => {
  const dist = camera.position.distanceTo(controls.target);
  k = THREE.MathUtils.clamp(k, controls.minDistance / dist, controls.maxDistance / dist);
  for (const v of [camera.position, controls.target]) v.sub(p).multiplyScalar(k).add(p);
  settle();
};
const turnAbout = (p, a) => {
  for (const v of [camera.position, controls.target]) v.sub(p).applyAxisAngle(UP, a).add(p);
  settle();
};
let pad = false, padUntil = 0, gesture = null;
addEventListener('wheel', e => {
  if (e.target !== el || !controls.enabled) return;
  const t = performance.now();
  if (t > padUntil) pad = padLike(e);
  padUntil = t + 250;
  controls.enableZoom = !pad;
  if (!pad) return;
  e.preventDefault();

  // While locked, a pinch zooms toward the target and a slide turns the view. turnAbout gets a copy of the
  // target, because it moves the target too.

  if (e.ctrlKey) {
    if (LOCK.on) zoomAbout(pivot.copy(controls.target), Math.exp(e.deltaY * .01));
    else if (!gesture && groundAt(e.clientX, e.clientY, grab)) zoomAbout(grab, Math.exp(e.deltaY * .01));
    return;
  }
  if (e.altKey || LOCK.on) {
    turnAbout(pivot.copy(controls.target), e.deltaX * .005);
    orbit.setFromVector3(shift.subVectors(camera.position, controls.target));
    orbit.phi = THREE.MathUtils.clamp(orbit.phi - e.deltaY * .004, .05, controls.maxPolarAngle);
    camera.position.copy(controls.target).add(shift.setFromSpherical(orbit));
    settle();
    return;
  }
  if (groundAt(e.clientX, e.clientY, grab)) panTo(e.clientX - e.deltaX, e.clientY - e.deltaY, grab);
}, { capture: true, passive: false });
el.addEventListener('gesturestart', e => { e.preventDefault(); gesture = { s: 1, r: 0 }; });
el.addEventListener('gesturechange', e => {
  e.preventDefault();
  if (!gesture || !controls.enabled || !(LOCK.on ? pivot.copy(controls.target) : groundAt(e.clientX, e.clientY, grab))) return;
  const at = LOCK.on ? pivot : grab;
  zoomAbout(at, gesture.s / e.scale);
  turnAbout(at, (e.rotation - gesture.r) * Math.PI / 180);
  gesture = { s: e.scale, r: e.rotation };
});
el.addEventListener('gestureend', e => { e.preventDefault(); gesture = null; });

export const composer = new EffectComposer(renderer);
const scenePass = new RenderPass(scene, camera);
composer.addPass(scenePass);

// A pack's look.depth: 'float' draws the scene with a reversed float depth (engine/depth.js). The passes that read the
// depth take its GLSL from DEPTH, whichever kind it is.

export const DEPTH = floatDepth(renderer, LOOK.depth === 'float');
if (DEPTH.on) {
  const render = scenePass.render.bind(scenePass);
  scenePass.render = (...a) => { DEPTH.stack(scene, holed, twinOf); DEPTH.begin(); try { render(...a); } finally { DEPTH.end(); } };
}

// Cloud layers live in their own small scene, so the main pass skips them and the cloud pass walks only
// them. They march at half resolution or less into their own target and stop where the scene's depth says a building
// or a mountain is in the way. Both composer targets carry depth, because the buffers swap.

// A switch in the settings panel trades pixels for frame rate, apart from the quality levels.
// budget caps the frame at BUDGET pixels, the size of a 4K screen. Levels that render above the screen's own
// pixels, such as ultra, keep their resolution up to SUPER pixels. Firefox drops the WebGL context on a full 4K
// screen at ultra (5760 × 3240), and the city goes black. applyQuality puts a change into effect.

export const OPT = { budget: false };
const BUDGET = 3840 * 2160, SUPER = 14e6;

// Clouds are soft, so their target holds at most CLOUD_PIXELS. A large screen marches no more cloud pixels
// than a 4K screen does at a quarter of its resolution.

const CLOUD_PIXELS = 1.1e6;

// ?clear=1 is a test view for screenshots: far fog, no clouds, no street mist.

export const CLEAR = new URLSearchParams(location.search).get('clear') === '1';
export const CLOUD_SCENE = new THREE.Scene();
CLOUD_SCENE.matrixWorldAutoUpdate = false;
CLOUD_SCENE.visible = !CLEAR;
export const CLOUD_U = { uDepth: { value: null }, uLowRes: { value: new THREE.Vector2(1, 1) }, uNear: { value: camera.near }, uFar: { value: camera.far } };
for (const t of [composer.renderTarget1, composer.renderTarget2]) t.depthTexture = depthTexture(t.width, t.height, DEPTH.on);

class CloudPass extends Pass {
  constructor() {
    super();
    this.needsSwap = false;
    this.rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
  }
  setSize(w, h) {
    for (const t of [composer.renderTarget1, composer.renderTarget2]) Object.assign(t.depthTexture.image, { width: t.width, height: t.height });
    const div = Math.max(2, Math.sqrt(w * h / CLOUD_PIXELS));
    this.rt.setSize(Math.max(1, Math.round(w / div)), Math.max(1, Math.round(h / div)));
    CLOUD_U.uLowRes.value.set(this.rt.width, this.rt.height);
  }
  render(r, writeBuffer, readBuffer) {
    CLOUD_U.uDepth.value = readBuffer.depthTexture;

    // Rides pull the near plane in, so the depth decode follows the camera each frame.

    CLOUD_U.uNear.value = camera.near; CLOUD_U.uFar.value = camera.far;
    const clear = r.getClearAlpha(), color = r.getClearColor(new THREE.Color());
    r.setRenderTarget(this.rt);
    r.setClearColor(0, 0);
    r.clear(true, false, false);
    r.render(CLOUD_SCENE, camera);
    r.setClearColor(color, clear);
    r.setRenderTarget(readBuffer);
  }
}
// ---------- contact shadows ----------

// A pack whose look.ao is set darkens creases: where walls meet the ground, narrow lanes and under eaves. The pass
// reads the scene's depth, so it draws nothing again. At low resolution each pixel rebuilds its position and
// facing from depth and tests 16 points in the half sphere above it; points behind the depth there count as
// covered. A 4 × 4 blur that skips pixels at other depths smooths the noise. The output pass multiplies the
// frame by it (see there). It fades out towards reach, skips pixels past it, and is off at low quality.
// look.ao keys, with their defaults: radius 2.5 (metres), strength .7, reach 500 (metres from the camera),
// scale .5 (AO texels per CSS pixel along each side, at most half the device pixels; 1 is twice as fine).

const AO = LOOK.ao && { radius: 2.5, strength: .7, reach: 500, scale: .5, ...LOOK.ao };
const AO_U = { tAO: { value: null }, uAOLow: { value: new THREE.Vector2(1, 1) }, uAORatio: { value: 2 }, uAOTexel: { value: new THREE.Vector2() }, uAOk: { value: 0 }, uAOReach: { value: AO?.reach ?? 0 } };
const QUAD_VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const VIEW_GLSL = `
  uniform sampler2D tDepth; uniform mat4 uInv;
  vec3 viewAt(vec2 uv) { vec4 v = uInv * vec4(${DEPTH.on ? 'uv * 2. - 1., texture2D(tDepth, uv).r' : 'vec3(uv, texture2D(tDepth, uv).r) * 2. - 1.'}, 1.); return v.xyz / v.w; }`;

class AOPass extends Pass {
  constructor() {
    super();
    this.needsSwap = false;
    const r = rng(7), K = [];
    for (let i = 0; i < 16; i++) {
      const v = new THREE.Vector3(r() * 2 - 1, r() * 2 - 1, r()).normalize(), t = (i + 1) / 16;
      K.push(v.multiplyScalar(.15 + .85 * t * t));
    }
    this.scale = AO.scale;
    this.raw = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });

    // The blurred target keeps each texel's distance in g for the upsample.

    this.soft = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false, type: THREE.HalfFloatType });
    this.u = { tDepth: { value: null }, uInv: { value: new THREE.Matrix4() }, uProj: { value: new THREE.Matrix4() },
      uK: { value: K }, uTexel: { value: new THREE.Vector2() }, uLow: { value: new THREE.Vector2() },
      uAO: { value: new THREE.Vector3(AO.radius, AO.strength, AO.reach) }, tAO: { value: null } };
    const quad = (fragmentShader, extra = {}) => new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: QUAD_VS,
      fragmentShader, depthTest: false, depthWrite: false, ...extra }));

    // Each pixel reads depth at the centre of a full resolution texel, as a half resolution pixel falls between two.
    // Facing comes from the nearer of each pair of neighbours, so it holds at silhouettes. The depth margin grows
    // with distance, so flat ground does not cover itself.

    this.ao = quad(`
      ${VIEW_GLSL}
      uniform mat4 uProj; uniform vec3 uK[16], uAO; uniform vec2 uTexel; varying vec2 vUv;
      void main() {
        vec2 uv = (floor(vUv / uTexel) + .5) * uTexel;
        if (${DEPTH.far('texture2D(tDepth, uv).r')}) { gl_FragColor = vec4(1.); return; }
        vec3 p = viewAt(uv);
        if (-p.z >= uAO.z) { gl_FragColor = vec4(1.); return; }
        vec3 l = viewAt(uv - vec2(uTexel.x, 0.)), r = viewAt(uv + vec2(uTexel.x, 0.));
        vec3 d = viewAt(uv - vec2(0., uTexel.y)), u = viewAt(uv + vec2(0., uTexel.y));
        vec3 n = normalize(cross(abs(r.z - p.z) < abs(p.z - l.z) ? r - p : p - l, abs(u.z - p.z) < abs(p.z - d.z) ? u - p : p - d));
        if (dot(n, p) > 0.) n = -n;
        vec2 f = mod(gl_FragCoord.xy, 4.);
        float a = (f.x + f.y * 4.) * .3927;
        vec3 spin = normalize(vec3(cos(a), sin(a), .6));
        float hit = 0.;
        for (int i = 0; i < 16; i++) {
          vec3 s = reflect(uK[i], spin);
          if (dot(s, n) < 0.) s = -s;
          vec3 q = p + s * uAO.x;
          vec4 c = uProj * vec4(q, 1.);
          vec2 at = c.xy / c.w * .5 + .5;
          float z = viewAt(at).z;
          hit += step(q.z + .03 * uAO.x - .002 * p.z, z) * smoothstep(0., 1., uAO.x / abs(p.z - z));
        }
        float ao = mix(1. - hit / 16., 1., smoothstep(uAO.z * .6, uAO.z, -p.z));
        gl_FragColor = vec4(vec3(ao), 1.);
      }`);
    this.blur = quad(`
      ${VIEW_GLSL}
      uniform sampler2D tAO; uniform vec2 uLow; uniform vec3 uAO; varying vec2 vUv;
      void main() {
        float z = viewAt(vUv).z, sum = 0., w = 0.;
        if (-z >= uAO.z) { gl_FragColor = vec4(1., 6e4, 0., 1.); return; }
        for (int i = -2; i < 2; i++) for (int j = -2; j < 2; j++) {
          vec2 at = vUv + (vec2(i, j) + .5) / uLow;
          float k = 1. / (1. + abs(viewAt(at).z - z) * 4.);
          sum += texture2D(tAO, at).r * k; w += k;
        }
        gl_FragColor = vec4(sum / w, -z, 0., 1.);
      }`);
  }
  setSize(w, h) {
    const div = Math.max(2, renderer.getPixelRatio() / this.scale);
    this.raw.setSize(Math.max(1, Math.round(w / div)), Math.max(1, Math.round(h / div)));
    this.soft.setSize(this.raw.width, this.raw.height);
    this.u.uTexel.value.set(1 / w, 1 / h);
    this.u.uLow.value.set(this.raw.width, this.raw.height);
    AO_U.uAOLow.value.set(this.raw.width, this.raw.height);
    AO_U.uAORatio.value = w / this.raw.width;
    AO_U.uAOTexel.value.set(1 / w, 1 / h);
  }
  render(r, writeBuffer, readBuffer) {
    // The nearest thing in view is at least as far as the frame's lowest ray takes to fall to 150 m over the target.
    // When even that is past reach, the pass would only multiply the frame by one, so it skips.

    const rise = camera.position.y - controls.target.y, fall = Math.asin(Math.min(1, rise / camera.position.distanceTo(controls.target)));
    const nearest = (rise - 150) / Math.sin(Math.min(Math.PI / 2, fall + THREE.MathUtils.degToRad(camera.fov / 2)));
    if (!QUALITY.ao || nearest > AO.reach) return;
    const U = this.u;
    U.tDepth.value = readBuffer.depthTexture;
    U.uProj.value.copy(camera.projectionMatrix);
    if (DEPTH.on) reversed(camera.projectionMatrix, U.uInv.value).invert(); else U.uInv.value.copy(camera.projectionMatrixInverse);
    r.setRenderTarget(this.raw); this.ao.render(r);
    U.tAO.value = this.raw.texture;
    r.setRenderTarget(this.soft); this.blur.render(r);
    AO_U.tAO.value = this.soft.texture;
    this.ran = true;
  }
}
export const aoPass = AO ? new AOPass() : null;
if (aoPass) composer.addPass(aoPass);
const clouds = new CloudPass();
composer.addPass(clouds);
export const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), ...LOOK.bloom);
composer.addPass(bloom);

// Bloom is a wide blur, so it renders at CSS pixels whatever the pixel ratio. At full device pixels it took half
// the frame on a large high-DPI screen.

const bloomSize = bloom.setSize.bind(bloom);
bloom.setSize = (w, h) => bloomSize(w / renderer.getPixelRatio(), h / renderer.getPixelRatio());

// Bloom's blur spreads one NaN or Inf pixel into a black box, so its bright-pass turns any such pixel to 0.
// The test is written so a NaN fails it.

bloom.materialHighPassFilter.fragmentShader = bloom.materialHighPassFilter.fragmentShader.replace(
  'vec4 texel = texture2D( tDiffuse, vUv );',
  'vec4 texel = texture2D( tDiffuse, vUv ); if (!(abs(texel.r) + abs(texel.g) + abs(texel.b) + abs(texel.a) < 6e4)) texel = vec4(0.);');

// Steady bloom (tuning panel switch, on by default). The bright pass runs at a quarter of the device pixels or
// less, so one tap per pixel lands on or between thin light strips as the camera moves, and their glow flickers.
// It takes 3 × 3 taps over the pixel's footprint and thresholds each, so a thin strip feeds the glow evenly.

export const STEADY = { value: 1 };
bloom.highPassUniforms.uSteady = STEADY;
bloom.materialHighPassFilter.fragmentShader = bloom.materialHighPassFilter.fragmentShader
  .replace('uniform float smoothWidth;', `uniform float smoothWidth, uSteady;
    vec4 brightTap(vec2 uv, vec4 outputColor) {
      vec4 t = texture2D(tDiffuse, uv);
      if (!(abs(t.r) + abs(t.g) + abs(t.b) + abs(t.a) < 6e4)) t = vec4(0.);
      float a = smoothstep(luminosityThreshold, luminosityThreshold + smoothWidth, dot(t.xyz, vec3(.299, .587, .114)));
      return mix(outputColor, t, a);
    }`)
  .replace('gl_FragColor = mix( outputColor, texel, alpha );', `gl_FragColor = mix( outputColor, texel, alpha );
    if (uSteady > .5) {
      vec2 px = fwidth(vUv) / 3.;
      vec4 sum = vec4(0.);
      for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) sum += brightTap(vUv + vec2(i, j) * px, outputColor);
      gl_FragColor = sum / 9.;
    }`);

// The output pass adds the bloom and lays the clouds over the frame before tone mapping, so neither needs a
// full-screen pass of its own. Bloom's own additive blend is switched off, and the output adds the same
// rgb × alpha. Clouds stay under the bloom threshold, so bloom loses nothing by skipping them. Each of the
// four nearest cloud texels counts by its bilinear weight, cut down when the scene depth at its centre
// differs from the depth here, so cloud never bleeds across a near silhouette. Clear sky skips that.
// The output pass also applies ambient occlusion, because it can read the scene's depth. A pass that draws into the
// frame cannot read the frame's own depth. The four nearest AO texels count the same way, but a texel counts fully
// while its distance differs from the distance here by no more than the surface's own slope across a texel. The
// slope comes from the nearer neighbour on each axis, so it holds at silhouettes. Where all four lie at other depths,
// as on a thin pole, the nearest in depth wins. Bloom takes the frame before the shade.

bloom.blendMaterial.visible = false;
const output = new OutputPass();
Object.assign(output.uniforms, AO_U, { tBloom: { value: bloom.renderTargetsHorizontal[0].texture }, uBloom: { value: 1 }, tCloud: { value: clouds.rt.texture }, tDepth: { value: null }, uLow: CLOUD_U.uLowRes, uNear: CLOUD_U.uNear, uFar: CLOUD_U.uFar });
output.material.fragmentShader = output.material.fragmentShader
  .replace('uniform sampler2D tDiffuse;', 'uniform sampler2D tDiffuse, tBloom, tCloud, tDepth, tAO; uniform vec2 uLow, uAOLow, uAOTexel; uniform float uBloom, uNear, uFar, uAOk, uAORatio, uAOReach;')
  .replace('varying vec2 vUv;', `varying vec2 vUv;
    float dist(vec2 uv) { return ${DEPTH.dist('texture2D(tDepth, uv).r', 'uNear', 'uFar')}; }
    vec4 clouds() {
      vec4 c = texture2D(tCloud, vUv);
      if (c.a < .002) return c;
      float z = dist(vUv);
      vec2 p = vUv * uLow - .5, i = floor(p), f = p - i;
      vec4 sum = vec4(0.); float wsum = 0.;
      for (int k = 0; k < 4; k++) {
        vec2 o = vec2(mod(float(k), 2.), floor(float(k) / 2.)), uv = (i + o + .5) / uLow;
        float w = mix(1. - f.x, f.x, o.x) * mix(1. - f.y, f.y, o.y) / (.002 + abs(dist(uv) - z) / z);
        sum += texture2D(tCloud, uv) * w; wsum += w;
      }
      return sum / max(wsum, 1e-6);
    }
    float shade() {
      if (uAOk <= 0.) return 1.;
      float d = dist(vUv);
      if (d >= uAOReach || texture2D(tAO, vUv).r > .998) return 1.;
      vec2 t = uAOTexel;
      float gx = min(abs(dist(vUv + vec2(t.x, 0.)) - d), abs(d - dist(vUv - vec2(t.x, 0.))));
      float gy = min(abs(dist(vUv + vec2(0., t.y)) - d), abs(d - dist(vUv - vec2(0., t.y))));
      float tol = max(.01 * d, min(max(gx, gy), .1 * d) * uAORatio);
      vec2 p = vUv * uAOLow - .5, i = floor(p), f = p - i;
      float sum = 0., w = 0., best = 1e9, near = 1.;
      for (int k = 0; k < 4; k++) {
        vec2 o = vec2(mod(float(k), 2.), floor(float(k) / 2.)), s = texture2D(tAO, (i + o + .5) / uAOLow).rg;
        float e = abs(s.g - d) / tol, c = mix(1. - f.x, f.x, o.x) * mix(1. - f.y, f.y, o.y) / (1. + e * e * e * e);
        sum += s.r * c; w += c;
        if (e < best) { best = e; near = s.r; }
      }
      return mix(1., w > 1e-3 ? sum / w : near, uAOk);
    }`)
  .replace('gl_FragColor = texture2D( tDiffuse, vUv );', `vec4 c = clouds(), b = texture2D(tBloom, vUv);
    gl_FragColor = texture2D( tDiffuse, vUv );
    gl_FragColor.rgb = (gl_FragColor.rgb * shade() + uBloom * b.rgb * b.a) * (1. - c.a) + c.rgb;`);
const outputRender = output.render.bind(output);
output.render = (r, writeBuffer, readBuffer, ...rest) => {
  output.uniforms.tDepth.value = readBuffer.depthTexture;
  output.uniforms.uBloom.value = bloom.enabled ? QUALITY.glow : 0;
  output.uniforms.uAOk.value = aoPass?.enabled && aoPass.ran ? AO.strength : 0;
  if (aoPass) aoPass.ran = false;
  outputRender(r, writeBuffer, readBuffer, ...rest);
};
composer.addPass(output);

// SMAA smooths jagged edges in the final image. Only the ultra level turns it on.

const smaa = new SMAAPass(innerWidth, innerHeight);
smaa.enabled = false;
composer.addPass(smaa);

// Quality levels trade sharpness, bloom, traffic and prop range for frame rate. Auto starts at medium on touch
// screens and steps down when frames drop. cars scales street and highway traffic; detail is the prop range in metres,
// which the pack sets per level; fog scales the fog distances, and tiles past the fog stop drawing.
// Ultra is picked by hand. It renders at 1.5 times the screen's pixel ratio, up to 3, and adds SMAA.

const DETAIL = SETTING.scale.detail;
export const QUALITY_LEVELS = {
  ultra: { dpr: 3, ss: 1.5, smaa: true, bloom: true, cars: 1, detail: DETAIL.ultra, fog: 1 },
  high: { dpr: 2, bloom: true, cars: 1, detail: DETAIL.high, fog: 1 },
  medium: { dpr: 1.5, bloom: true, cars: .55, detail: DETAIL.medium, fog: .85 },
  low: { dpr: 1, bloom: false, cars: .3, detail: DETAIL.low, fog: .6 },
};

// ?clear=1 pushes the fog 50 times further out.

if (CLEAR) for (const l of Object.values(QUALITY_LEVELS)) l.fog *= 50;
export const QUALITY = { mode: 'auto', level: matchMedia('(pointer: coarse)').matches ? 'medium' : 'high', ...QUALITY_LEVELS.high };

// Extras are costly touches that auto quality sheds before it steps a level down, such as the Castle rock's bump
// shadows. Each has live(), true while it costs frame time, and set(on). shed marks one auto turned off. A level
// change brings them all back.

export const EXTRAS = [];

// PICK holds the viewer's custom choices from the graphics panel. They win over the level's own values.
// Ambient occlusion and shadows are on at every level but low. glow scales the bloom. The window hears map-quality after each change.

export const PICK = {};
export function applyQuality(level) {
  Object.assign(QUALITY, { ss: 1, smaa: false, glow: 1, ao: level !== 'low', shadows: level !== 'low' }, QUALITY_LEVELS[level], PICK, { level });
  let dpr = Math.min(devicePixelRatio * QUALITY.ss, QUALITY.dpr);
  if (OPT.budget && QUALITY.ss <= 1) dpr = Math.min(dpr, Math.sqrt(BUDGET / (innerWidth * innerHeight)));
  if (QUALITY.ss > 1) dpr = Math.max(1, Math.min(dpr, Math.sqrt(SUPER / (innerWidth * innerHeight))));
  renderer.setPixelRatio(dpr);
  composer.setPixelRatio(dpr);
  bloom.enabled = QUALITY.bloom;
  smaa.enabled = QUALITY.smaa;
  for (const x of EXTRAS) if (x.shed) { x.shed = false; x.set(true); }
  dispatchEvent(new Event('map-quality'));
}
applyQuality(QUALITY.level);

const LIGHT = { dir: [.4, .8, .3], colour: [1, 1, 1], base: .45, up: .25, sun: .4, ...LOOK.buildingLight };
export const U = {
  uTime: { value: 0 }, uFog: { value: FOG }, uFogNear: { value: LOOK.fogStart[0] }, uFogFar: { value: LOOK.fogStart[1] },
  uBlend: { value: SETTING.styles.blend }, uCentre: { value: CENTRE }, uCentreR: { value: CENTRE_R },
  uMist: { value: LOOK.mist }, uWin: { value: 1 }, uSparkle: { value: 1 }, uEdge: { value: 1 }, uClipTop: { value: 1e5 }, uMistBase: { value: 0 },

  // The building shader's light: a base level, a share from straight up and a share from the light direction, in the
  // light colour. The pack's look.buildingLight sets them. The defaults are the engine's night values.

  uLightDir: { value: new THREE.Vector3(...LIGHT.dir) }, uLightCol: { value: new THREE.Vector3(...LIGHT.colour) },
  uLightK: { value: new THREE.Vector3(LIGHT.base, LIGHT.up, LIGHT.sun) },
  uFocus: { value: new THREE.Vector4(0, 0, 0, 1) }, uFocusB: { value: new THREE.Vector3(1, 1, 1) }, uFocusK: { value: new THREE.Vector3(1, 0, 0) },
};

// Under a clock, the clouds take the hour's light and the water's glint the sun's or moon's colour. Without one,
// their shaders keep their fixed colours.

if (CLOCK) Object.assign(U, { uCloudLit: { value: new THREE.Vector3(.28, .31, .4) }, uCloudGlow: { value: 1 },
  uCloudSun: { value: 0 }, uGlint: { value: new THREE.Vector3(.16, .19, .24) } });

// ---------- small props at a distance ----------

// A pack whose scale.propFade is set drops each small prop (under 20 m) at a distance that suits its size, instead of
// dropping all of them at the prop range. A prop 1 m in size goes at the prop range, and others at the range times
// their size to the power propFade: at .6, a crate of 30 cm at half the range and a tree of 8 m at three and a half
// times. A prop's size is the mean of its two longest sides. Over the last stretch it shrinks to nothing, so it
// never blinks out. instances.js sorts each tile's props by size and draws only as many as show (showProps); this is
// the part in the vertex shader. Only the engine's prop shapes carry aProp, so the shadow pass, which draws every caster
// with one material, shrinks nothing else. uEye is the camera in every pass, since there cameraPosition is the sun's.

export const PROP_FADE = SETTING.scale.propFade ?? 0, PROP_MAX = 20;
export const PROP_U = { uEye: { value: camera.position }, uPropRange: { value: 1 } };
export function shrinkProps(s) {
  shadowUniforms(s);
  Object.assign(s.uniforms, PROP_U);
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aProp; uniform vec3 uEye; uniform float uPropRange;')
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 propS = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        float propHi = max(propS.x, max(propS.y, propS.z)), propLo = min(propS.x, min(propS.y, propS.z));
        if (aProp > .5 && propHi < ${PROP_MAX.toFixed(1)}) transformed *= smoothstep(1., 1.3, uPropRange
          * pow(sqrt(propHi * (propS.x + propS.y + propS.z - propHi - propLo)), ${PROP_FADE.toFixed(3)}) / distance(uEye, (modelMatrix * instanceMatrix[3]).xyz));
      #endif`);
}

// ---------- sun shadows ----------

// A pack whose look.shadows is set gets shadows from the building light's direction. Buildings, kit props, trees
// and the hills cast them into a depth map that follows the view. Buildings lose the sun share of their light in
// shadow, and the ground darkens by look.shadows.strength. Without look.shadows no shader carries the code.
// look.shadows keys, with their defaults: size 2048 (map side in pixels), reach 700 (largest half width in metres),
// strength .55, live false (true redraws every frame, so traffic casts too), soft 0 (penumbra in metres for each
// metre between caster and ground; 0 keeps edges hard) and blur 4 (the widest penumbra in metres).

export const SHADOWS = LOOK.shadows && { size: 2048, reach: 700, strength: .55, live: false, soft: 0, blur: 4, ...LOOK.shadows };
export const SHADOW_LAYER = 7;

// redrawShadows() has the next frame draw the whole shadow map again, after a change that no camera move goes with.

export let redrawShadows = () => {};
const SUN_DEPTH = 4000;

// shadowAt gives 1 in light and 0 in full shadow. It offsets the point along its normal by about a texel against
// acne and fades to light at the map's edge. Pixels past the edge skip the taps. Hard shadows take nine hardware-filtered taps.
// Soft shadows harden where they touch their caster (PCSS): the gap between the casters and the point, times soft,
// sizes the penumbra. 8 to 16 taps find the casters and their mean depth, and 10 to 32 taps in a disc the size of the
// penumbra count the light, more for a wider disc. An edge no wider than three map pixels takes its 9 taps at once.
// Each pixel turns its discs by its own angle, so the taps' pattern breaks into fine grain instead of rings. The taps
// step round by the golden angle as they move out. A table of their places costs more than the steps on some GPUs.

// Every loop has a fixed count and a whole-number counter, so the compiler can unroll it, and a wider disc takes the
// next longer loop. With a count worked out per pixel, or a float counter, a street view took twice as long on an M3.

// Most points lie well inside light or shadow, and two small maps settle those. The zone map holds the least and the
// greatest depth within blur metres of a point. If all of that lies on one side of the point, so would every tap. If
// not, its least depth is the highest caster near by, and no penumbra here is wider than that one's. So the search
// stays within it, and the near map answers the same question for the few map pixels that are left.

const ZONE_CELL = 4;
const taps = (n, radius, body) => `for (int i = 0; i < ${n}; i++) {
        to = GOLDEN * to;
        float d = texture(uShadowMap, p.xy + to * sqrt((float(i) + .5) / ${n}.) * ${radius}).r;
        ${body}
      }`;
const findTaps = n => taps(n, 'most', 'float on = step(d, z); sum += d * on; found += on;');
const litTaps = (n, radius) => `${taps(n, radius, 'lit += step(z, d);')}
      lit /= ${n}.;`;
const SHADOW_HEAD = `
  #define SHADOWS
  uniform mat4 uShadowMat; uniform vec4 uShadowK, uShadowS; uniform vec3 uShadowC;
  vec4 shadowPos(vec3 w, vec3 n) { vec4 p = uShadowMat * vec4(w + n * uShadowK.y, 1.); p.xyz = p.xyz * .5 + .5; return p; }
  float shadowEdge(vec4 p) { return smoothstep(.42, .5, max(abs(p.x - uShadowC.x), abs(p.y - uShadowC.y)) * uShadowC.z); }`;
export const SHADOW_GLSL = !SHADOWS ? '' : SHADOWS.soft ? `${SHADOW_HEAD}
  uniform highp sampler2D uShadowMap, uShadowZone, uShadowNear;
  const mat2 GOLDEN = mat2(-.73737, .67549, -.67549, -.73737);
  float shadowAt(vec3 w, vec3 n) {
    vec4 p = shadowPos(w, n);
    if (p.z >= 1. || shadowEdge(p) >= 1.) return 1.;
    float z = p.z - uShadowK.w, texel = uShadowK.z, wide = uShadowS.x * uShadowS.z * uShadowS.y;
    vec2 zone = texture(uShadowZone, p.xy).rg;
    if (zone.x >= z) return 1.;
    if (zone.y < z) return shadowEdge(p);
    float least = 1.5 * texel, most = clamp((z - zone.x) * wide, least, uShadowS.w * uShadowS.y);
    if (most <= ${ZONE_CELL.toFixed(1)} * texel) {
      zone = texture(uShadowNear, p.xy).rg;
      if (zone.x >= z) return 1.;
      if (zone.y < z) return shadowEdge(p);
      most = clamp((z - zone.x) * wide, least, most);
    }
    float a = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))) * 6.283, sum = 0., found = 0., lit = 0.;
    vec2 to = vec2(cos(a), sin(a));
    if (most < 3. * texel) {
      ${litTaps(9, 'most')}
      return mix(lit, 1., shadowEdge(p));
    }
    if (most < 4. * texel) {
      ${findTaps(8)}
    } else if (most < 6. * texel) {
      ${findTaps(12)}
    } else {
      ${findTaps(16)}
    }
    float pen = found < .5 ? least : clamp((z - sum / found) * wide, least, most);
    if (pen < 2.5 * texel) {
      ${litTaps(10, 'pen')}
    } else if (pen < 5. * texel) {
      ${litTaps(20, 'pen')}
    } else {
      ${litTaps(32, 'pen')}
    }
    return mix(lit, 1., shadowEdge(p));
  }` : `${SHADOW_HEAD}
  uniform highp sampler2DShadow uShadowMap;
  float shadowAt(vec3 w, vec3 n) {
    vec4 p = shadowPos(w, n);
    if (p.z >= 1. || shadowEdge(p) >= 1.) return 1.;
    float s = 0.;
    for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++)
      s += texture(uShadowMap, vec3(p.xy + vec2(i, j) * uShadowK.z, p.z - uShadowK.w));
    return mix(s / 9., 1., shadowEdge(p));
  }`;

// Hard shadows compare depth in the texture unit with bilinear filtering. Soft ones read raw depth.

if (SHADOWS) {
  const N = SHADOWS.size, map = new THREE.DepthTexture(N, N);
  if (!SHADOWS.soft) map.compareFunction = THREE.LessEqualCompare;
  map.minFilter = map.magFilter = SHADOWS.soft ? THREE.NearestFilter : THREE.LinearFilter;
  const target = new THREE.WebGLRenderTarget(N, N, { depthTexture: map });
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, SUN_DEPTH), dir = new THREE.Vector3(), turn = new THREE.Quaternion();
  const back = new THREE.Quaternion(), at = new THREE.Vector3();
  cam.layers.set(SHADOW_LAYER);

  // The camera turns to face along the light whenever the light moves, as under a clock. Its up is the world's up,
  // except for a light from near overhead.

  const aim = () => {
    dir.copy(U.uLightDir.value).normalize();
    cam.position.set(0, 0, 0);
    cam.up.set(0, Math.abs(dir.y) > .9 ? 0 : 1, Math.abs(dir.y) > .9 ? -1 : 0);
    cam.lookAt(-dir.x, -dir.y, -dir.z);
    turn.copy(cam.quaternion); back.copy(turn).invert();
  };
  const caster = new THREE.MeshBasicMaterial({ colorWrite: false });
  if (PROP_FADE) caster.onBeforeCompile = shrinkProps;

  // The near map has a cell for every ZONE_CELL map pixels, with the least and greatest depth in it and the cells round
  // it. The zone map is ZONE_CELL times coarser and reaches blur metres round each cell. Both are made anew whenever
  // the shadow map changes. A GPU that cannot draw into float textures gets a constant that settles nothing, and
  // every point takes its taps.

  const zoneOK = SHADOWS.soft && renderer.getContext().getExtension('EXT_color_buffer_float'), NEARS = N / ZONE_CELL, ZONES = NEARS / ZONE_CELL;
  const zoneMap = n => new THREE.WebGLRenderTarget(zoneOK ? n : 1, zoneOK ? n : 1, { format: THREE.RGFormat, type: THREE.FloatType,
    minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false, generateMipmaps: false });
  const cells = zoneMap(NEARS), nears = zoneMap(NEARS), zones = [zoneMap(ZONES), zoneMap(ZONES)];
  const none = new THREE.DataTexture(new Float32Array([-1, 2]), 1, 1, THREE.RGFormat, THREE.FloatType);
  none.needsUpdate = true;
  const zonePass = (body, uniforms = {}) => new FullScreenQuad(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false,
    uniforms: { tMap: { value: null }, ...uniforms }, vertexShader: 'void main() { gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `uniform highp sampler2D tMap; uniform ivec2 uStep; uniform int uReach;
      vec2 z = vec2(9., -9.);
      void take(vec2 d) { z = vec2(min(z.x, d.x), max(z.y, d.y)); }
      void main() { ivec2 at = ivec2(gl_FragCoord.xy), top = textureSize(tMap, 0) - 1; ${body} gl_FragColor = vec4(z, 0., 1.); }` }));
  const block = read => `for (int j = 0; j < ${ZONE_CELL}; j++) for (int i = 0; i < ${ZONE_CELL}; i++) take(texelFetch(tMap, at * ${ZONE_CELL} + ivec2(i, j), 0).${read});`;
  const gather = zonePass(block('rr')), coarsen = zonePass(block('rg'));
  const round = zonePass('for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) take(texelFetch(tMap, clamp(at + ivec2(i, j), ivec2(0), top), 0).rg);');
  const spread = zonePass('for (int i = -uReach; i <= uReach; i++) take(texelFetch(tMap, clamp(at + uStep * i, ivec2(0), top), 0).rg);',
    { uStep: { value: new THREE.Vector2() }, uReach: { value: 1 } });
  const pass = (quad, from, to) => { quad.material.uniforms.tMap.value = from; renderer.setRenderTarget(to); quad.render(renderer); };
  const zone = () => {
    if (!zoneOK) return;
    const u = spread.material.uniforms;
    u.uReach.value = Math.ceil(SHADOWS.blur * U.uShadowS.value.y * ZONES);
    pass(gather, map, cells);
    pass(round, cells.texture, nears);
    pass(coarsen, cells.texture, zones[0]);
    u.uStep.value.set(1, 0); pass(spread, zones[0].texture, zones[1]);
    u.uStep.value.set(0, 1); pass(spread, zones[1].texture, zones[0]);
    renderer.setRenderTarget(null);
  };
  Object.assign(U, { uShadowMap: { value: map }, uShadowMat: { value: new THREE.Matrix4() },
    uShadowK: { value: new THREE.Vector4(SHADOWS.strength, 0, 1 / N, 0) },
    uShadowS: { value: new THREE.Vector4(SUN_DEPTH, 0, SHADOWS.soft, SHADOWS.blur) },
    uShadowZone: { value: zoneOK ? zones[0].texture : none }, uShadowNear: { value: zoneOK ? nears.texture : none }, uShadowC: { value: new THREE.Vector3(.5, .5, 1) } });

  // Opaque lit meshes cast, except the flat ground. Unlit materials are lights and glows. What moves (userData.moves)
  // casts only on a live map, as a still one redraws seldom. A building material says so in userData.casts, as
  // most shader materials (water, beams, labels) must not.

  const casts = o => {
    const m = o.material;
    if (!o.isMesh || Array.isArray(m) || !m.visible || m.transparent || SURFACE.includes(o.userData.whole ?? o)) return false;
    if (o.userData.moves) return SHADOWS.live;
    return !m.isMeshBasicMaterial && (!m.isShaderMaterial || m.userData.casts);
  };

  // Shadows cover a square round the view's target, from 150 m up to reach as the camera pulls back. The map covers a
  // tenth more on each side and stays put until the target has moved most of that margin, so a pan redraws it once
  // in many frames, while shadowEdge fades the shadows out round the target itself. The map moves in whole texels
  // and its size in 50 m steps, so edges do not crawl. It also redraws for what the city adds: every 60 frames after
  // the camera moved or while the city settles, else every 120, and at once after redrawShadows().

  // On a live map what stands still goes into a map of its own, drawn that seldom. Each frame starts from a copy of it
  // and draws only what moves on top. What moves says so in userData.moves, and a mesh found somewhere else than at
  // the last look counts as moving from then on. Casters are picked every frame while the city settles after
  // loading, then every 30 frames.

  const MARGIN = 1.1, KEEP = .08, MOVES_LAYER = 8;
  const still = SHADOWS.live && new THREE.WebGLRenderTarget(N, N, { depthTexture: new THREE.DepthTexture(N, N) });
  let key = '', age = 0, frames = 0, cleared = false;
  const _aimed = new THREE.Vector3(), held = new THREE.Vector3(), seen = new THREE.Vector3(), places = new WeakMap();
  redrawShadows = () => { key = ''; };
  addEventListener('map-quality', redrawShadows);

  const pick = () => scene.traverse(o => {
    if (!o.isMesh || o.layers.isEnabled(MOVES_LAYER) || !casts(o)) return;
    let moves = o.userData.moves;
    if (SHADOWS.live && !moves) {
      const was = places.get(o);
      if (!was) places.set(o, o.matrixWorld.clone());
      else if (!was.equals(o.matrixWorld)) { was.copy(o.matrixWorld); moves = frames > 600; }
    }
    if (moves) { o.layers.disable(SHADOW_LAYER); o.layers.enable(MOVES_LAYER); key = ''; } else o.layers.enable(SHADOW_LAYER);
  });
  const cast = (into, layer) => {
    const bg = scene.background;
    scene.background = null; scene.overrideMaterial = caster; cam.layers.set(layer);
    renderer.setRenderTarget(into);
    renderer.render(scene, cam);
    scene.background = bg; scene.overrideMaterial = null;
  };
  const gl = renderer.getContext();
  const copy = (from, to) => {
    for (const t of [from, to]) if (!renderer.properties.get(t).__webglFramebuffer) renderer.setRenderTarget(t);
    renderer.setRenderTarget(to);
    renderer.state.bindFramebuffer(gl.READ_FRAMEBUFFER, renderer.properties.get(from).__webglFramebuffer);
    gl.blitFramebuffer(0, 0, N, N, 0, 0, N, N, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    renderer.state.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
  };

  // With shadows off the map holds far depth, so every point reads as lit, and it is not drawn again.

  const draw = () => {
    if (!QUALITY.shadows) {
      if (!cleared) { renderer.setRenderTarget(target); renderer.clear(); renderer.setRenderTarget(null); zone(); cleared = true; key = ''; }
      return;
    }
    cleared = false;
    if (frames < 600 || frames % 30 === 0) pick();
    frames++;
    if (!dir.equals(_aimed.copy(U.uLightDir.value).normalize())) aim();
    const r = Math.ceil(Math.min(Math.max(camera.position.distanceTo(controls.target) * 1.1, 150), SHADOWS.reach) / 50) * 50;
    const R = r * MARGIN, texel = 2 * R / N, k = `${r},${dir.x},${dir.y},${dir.z}`;
    at.copy(controls.target).applyQuaternion(back);
    const fits = k === key && Math.max(Math.abs(at.x - held.x), Math.abs(at.y - held.y)) < r * KEEP && Math.abs(at.z - held.z) < 200;
    const due = !fits || ++age >= (frames > 600 && seen.equals(camera.position) ? 120 : 60);
    if (!fits) held.set(Math.round(at.x / texel) * texel, Math.round(at.y / texel) * texel, at.z);
    U.uShadowC.value.set(.5 + (at.x - held.x) / (2 * R), .5 + (at.y - held.y) / (2 * R), MARGIN);
    if (due) {
      key = k; age = 0; seen.copy(camera.position);
      at.copy(held).applyQuaternion(turn);
      cam.position.copy(at).addScaledVector(dir, SUN_DEPTH / 2);
      Object.assign(cam, { left: -R, right: R, top: R, bottom: -R });
      cam.updateProjectionMatrix();
      cam.updateMatrixWorld();
      U.uShadowMat.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
      U.uShadowK.value.y = texel * 1.5;
      U.uShadowK.value.w = .3 / SUN_DEPTH;
      U.uShadowS.value.y = 1 / (2 * R);
      cast(still || target, SHADOW_LAYER);
    }
    if (still) {
      copy(still, target);
      const clears = renderer.autoClear;
      renderer.autoClear = false;
      cast(target, MOVES_LAYER);
      renderer.autoClear = clears;
    }
    renderer.setRenderTarget(null);
    if (due || still) zone();
  };
  const render = composer.render.bind(composer);
  composer.render = (...a) => { draw(); render(...a); };
}

// ---------- shader programs ----------

// A program is built for the target it draws into: the canvas takes tone mapping and sRGB, the composer's target
// neither. So a compile ahead of time runs with the composer's target set, or it builds programs that no frame uses.

const aimed = f => {
  const was = renderer.getRenderTarget();
  renderer.setRenderTarget(composer.readBuffer);
  try { return f(); } finally { renderer.setRenderTarget(was); }
};
export const compileScene = (object = scene, into = scene) => aimed(() => renderer.compileAsync(object, camera, into === object ? null : into).catch(() => {}));

// startCompile only starts the driver and returns at once, for a program that nothing waits for.

export const startCompile = object => aimed(() => { renderer.compile(object, camera, scene); });

// warmScene starts the driver on what the scene holds so far, while the city is still being built. Those materials
// check their program again at the last compile, since a build may still change them.

const early = new Set();
export function warmScene() {
  if (oneByOne()) { warm(scene); return; }
  aimed(() => { for (const m of renderer.compile(scene, camera)) early.add(m); });
}

// inTurn(f) hands over one small piece of work, unless the graphics side still has AHEAD pieces to finish. Then it
// returns false. So the growing city never waits longer than those few pieces take, on any device.

const AHEAD = 2, fences = [];
export function inTurn(f) {
  const gl = renderer.getContext();
  while (fences.length && gl.getSyncParameter(fences[0], gl.SYNC_STATUS) === gl.SIGNALED) gl.deleteSync(fences.shift());
  if (fences.length >= AHEAD) return false;
  f();
  fences.push(gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0));
  gl.flush();
  return true;
}

// A browser without parallel compiling, such as Firefox, compiles on the thread that also draws the growing city
// (rise.js), so a batch of programs would stop the picture. While the city grows there, warm() queues what an object
// holds, and the page hands over one new program at a time. One mesh stands for all that share a material and a kind of
// instancing. as() may give another material to compile for it, takes() picks materials, and first puts them ahead of
// the rest. warm() resolves when all it asked for is through.

export const oneByOne = () => !!globalThis.RISE?.still && !renderer.extensions.has('KHR_parallel_shader_compile');

let queue = new Map(), warming = false;
const turn = new MessageChannel();
export function warm(object, { as = m => m, takes = () => true, first = false } = {}) {
  const asked = new Map(), waits = [];
  object.traverse(o => {
    for (const m of [o.material ?? []].flat()) if (takes(o, m)) asked.set(`${as.name}|${m.uuid}|${!!o.isInstancedMesh}|${!!o.instanceColor}`, { o, m, as });
  });
  for (const [key, e] of asked) { e.after = queue.get(key)?.after ?? []; waits.push(new Promise(done => e.after.push(done))); }
  queue = new Map(first ? [...asked, ...[...queue].filter(([key]) => !asked.has(key))] : [...queue, ...asked]);
  if (!warming && queue.size) { warming = true; turn.port2.postMessage(0); }
  return Promise.all(waits);
}

// One compile() call takes many materials whose programs exist, up to the first that needs a new one.

function warmSome() {
  const { programs } = renderer.info, n = programs.length, end = performance.now() + 6;
  const each = f => {
    for (const [key, { o, m, as, after }] of queue) {
      const was = o.material;
      queue.delete(key);
      try { o.material = as(m); f(o); } finally { o.material = was; for (const done of after) done(); }
      if (programs.length !== n || performance.now() > end) return;
    }
  };
  aimed(() => { for (const m of renderer.compile({ traverse: each, traverseVisible: () => {} }, camera, scene)) early.add(m); });
}
turn.port1.onmessage = () => {
  const went = inTurn(warmSome);
  if (!queue.size) warming = false;
  else if (went) turn.port2.postMessage(0);
  else setTimeout(() => turn.port2.postMessage(0), 4);
};
export function recheckWarm() {
  for (const m of early) m.needsUpdate = true;
  early.clear();
}

// ---------- near plane ----------

// The depth buffer's precision falls with the square of distance over the near plane. A fixed near of a few metres
// leaves only about 13 cm of depth steps at 2.5 km, so a roof deck 20 cm above its wall top fights it, and the
// pattern crawls while the camera moves. Before each frame the near plane moves out to most of the gap between the
// camera and the nearest bounding box of the scene and the cloud decks. A point at that distance lies at least
// that far times the cosine of the frustum's widest corner angle along the view, so nothing in view is clipped.
// NEAR.floor is the least near plane; a ride lowers it. A mesh flagged userData.sky follows the camera and is skipped.
// Boxes are cached per mesh. An instanced mesh recomputes its box when its count changes, and when only its
// matrices change, as traffic's do every frame, about every twentieth frame. A tile that draws only some of its instances
// gives them all in userData.full, so its box stays. Traffic moves a few metres in that time,
// on roads whose own boxes lie as near, and the plane keeps a fifth of the gap spare.
// NEAR.hold leaves the camera's projection alone, for a tool that sets its own, such as gen/topdown.mjs.
// NEAR.prime(o) fills the box cache for o's visible meshes ahead of the frame that needs them, such as the first
// city frame after a ride.

export const NEAR = { floor: camera.near, hold: false };
{
  const boxes = new WeakMap(), _b = new THREE.Box3(), hazed = [], seen = new THREE.Vector3(Infinity, 0, 0);
  let clear = Infinity, frame = 0;
  const boxOf = o => {
    if (!(o.isMesh || o.isLine || o.isPoints) || o.userData.sky) return null;
    let b = boxes.get(o);
    if (o.isInstancedMesh) {
      if (!o.count) return null;
      const v = o.instanceMatrix.version, shown = o.count, count = o.userData.full ?? shown;
      if (b?.count !== count || b.v !== v && frame - b.at > 15 + o.id % 8) {
        o.count = count; o.computeBoundingBox(); o.count = shown;
        boxes.set(o, b = { count, v, at: frame, box: o.boundingBox.clone() });
      }
      return b.box;
    }
    const pos = o.geometry.attributes.position;
    if (!pos) return null;
    if (b?.key !== pos.version || b.geo !== o.geometry) { if (pos.array && (b || !o.geometry.boundingBox)) o.geometry.computeBoundingBox(); boxes.set(o, b = { key: pos.version, geo: o.geometry }); }
    return o.geometry.boundingBox;
  };

  // An object that lies past the haze's end shows as plain haze, so it sits out the frame, as the city's tiles do. The
  // haze goes by depth into the picture. A material with its own hook or shader may mix it another way, so it counts only
  // with userData.hook, a hook that leaves the haze alone, or userData.hazes, a shader that ends in plain haze.

  const ahead = new THREE.Vector3(), PLAIN = THREE.Material.prototype.onBeforeCompile;
  const depthOf = ({ min, max }) => {
    const e = camera.position, x = ahead.x > 0 ? min.x : max.x, y = ahead.y > 0 ? min.y : max.y, z = ahead.z > 0 ? min.z : max.z;
    return (x - e.x) * ahead.x + (y - e.y) * ahead.y + (z - e.z) * ahead.z;
  };
  const hazes = m => m.isShaderMaterial ? m.userData.hazes : m.fog && (m.onBeforeCompile === PLAIN || m.onBeforeCompile === m.userData.hook);
  const near = o => {
    const b = boxOf(o);
    if (!b) return;
    const w = _b.copy(b).applyMatrix4(o.matrixWorld), d = w.distanceToPoint(camera.position), m = o.material;
    if (d < clear) clear = d;
    if (d > scene.fog.far && hazes(m) && !o.children.length && depthOf(w) > scene.fog.far) hazed.push(o);
  };
  NEAR.hazed = hazed;
  NEAR.prime = o => { if (!DEPTH.on) o.traverseVisible(boxOf); };
  const corner = new THREE.Vector3();
  const render = composer.render.bind(composer);
  composer.render = (...a) => {
    if (NEAR.hold) return render(...a);

    // A float depth stays fine at any distance, so the near plane rests at its floor.

    if (DEPTH.on) {
      if (camera.near !== NEAR.floor) { camera.near = NEAR.floor; camera.updateProjectionMatrix(); }
      return render(...a);
    }

    // The scan runs every fourth frame, or at once when the camera has come a third of the way to the nearest thing.
    // Between scans the gap shrinks by the way the camera went. Turning keeps every distance but not every depth, so
    // the hazed objects wait for the next scan.

    frame++;
    const gone = seen.distanceTo(camera.position);
    if (frame % 4 === 0 || !(gone < clear * .35)) {
      hazed.length = 0;
      clear = Infinity; camera.getWorldDirection(ahead); seen.copy(camera.position);
      scene.traverseVisible(near);
      CLOUD_SCENE.traverseVisible(near);
    }
    const gap = clear - seen.distanceTo(camera.position);
    let cos = 1;
    for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      corner.set(x, y, -1).applyMatrix4(camera.projectionMatrixInverse);
      cos = Math.min(cos, -corner.z / corner.length());
    }
    const n = Math.min(Math.max(NEAR.floor, gap * cos * .8), camera.far / 4);
    if (n < camera.near || n > camera.near * 1.01) { camera.near = n; camera.updateProjectionMatrix(); }
    const out = hazed.filter(o => o.visible);
    for (const o of out) o.visible = false;
    render(...a);
    for (const o of out) o.visible = true;
  };
}

// Every lit built-in material (standard, lambert, phong) loses its direct light in shadow and keeps its sky light. A
// face turned away from the light, or one under a sun or moon that is down, has no direct light and skips the lookup.
// The shadow code goes into three's own light chunks, and the base material's compile hook hands it the shadow
// uniforms, so kit props, trees, grass, stalls and the hills receive shadows, and shade themselves, with no change
// to their materials. A material with its own compile hook calls shadowUniforms itself.

export function shadowUniforms(s) {
  if (SHADOWS) Object.assign(s.uniforms, { uShadowMap: U.uShadowMap, uShadowMat: U.uShadowMat, uShadowK: U.uShadowK, uShadowS: U.uShadowS, uShadowZone: U.uShadowZone, uShadowNear: U.uShadowNear, uShadowC: U.uShadowC });
}
if (SHADOWS) {
  const C = THREE.ShaderChunk;
  C.shadowmap_pars_vertex += '\nvarying vec3 vShW;';
  C.shadowmap_vertex += `
    vec4 shW = vec4(transformed, 1.);
    #ifdef USE_INSTANCING
      shW = instanceMatrix * shW;
    #endif
    vShW = (modelMatrix * shW).xyz;`;
  C.lights_pars_begin += `\nvarying vec3 vShW;\n${SHADOW_GLSL}`;
  C.lights_fragment_end += `
    if (dot(reflectedLight.directDiffuse + reflectedLight.directSpecular, vec3(1.)) > 0.) {
      float shLit = shadowAt(vShW, inverseTransformDirection(normal, viewMatrix));
      reflectedLight.directDiffuse *= shLit;
      reflectedLight.directSpecular *= shLit;
    }`;
  THREE.Material.prototype.onBeforeCompile = shadowUniforms;
}

// An open card thins out what stands between the camera and its subject. The subject is a box: centre
// uFocus.xyz, half sizes uFocusB, turned by the cosine and sine in uFocusK.xy. A pixel drops out when the ray
// from the camera through it hits the box farther on, so the thinned window takes the subject's outline.
// The box grows by uFocus.w for the window's edge, which thins half as much. An ordered 4 × 4 dither keeps
// about 30% of the pixels. Ground-level pixels, the subject itself and anything within 15 m of the camera, such
// as the train on a ride, stay solid. uFocusK.z eases the effect in and out; at 0 the test returns at once.

export const FOCUS_GLSL = `
  uniform vec4 uFocus; uniform vec3 uFocusB, uFocusK;
  float focusB2(vec2 a) { a = mod(floor(a), 2.); return fract(a.x * .5 + a.y * .75); }
  float focusHit(vec3 o, vec3 inv, vec3 b) {
    vec3 t0 = (-b - o) * inv, t1 = (b - o) * inv, lo = min(t0, t1), hi = max(t0, t1);
    float tn = max(max(lo.x, lo.y), lo.z), tf = min(min(hi.x, hi.y), hi.z);
    return tn > 1. && tf > tn ? 1. : 0.;
  }
  bool focusCut(vec3 w) {
    if (uFocusK.z <= 0. || w.y < 2. || distance(w, cameraPosition) < 15.) return false;
    vec2 cs = uFocusK.xy;
    vec3 o = cameraPosition - uFocus.xyz, q = w - uFocus.xyz;
    o = vec3(o.x * cs.x - o.z * cs.y, o.y, o.x * cs.y + o.z * cs.x);
    q = vec3(q.x * cs.x - q.z * cs.y, q.y, q.x * cs.y + q.z * cs.x);
    if (all(lessThan(abs(q), uFocusB + 2.))) return false;
    vec3 inv = 1. / (q - o + 1e-5);
    float fade = uFocusK.z * .5 * (focusHit(o, inv, uFocusB + uFocus.w * .4) + focusHit(o, inv, uFocusB + uFocus.w));
    return focusB2(gl_FragCoord.xy * .5) * .25 + focusB2(gl_FragCoord.xy) >= 1. - .7 * fade;
  }
`;

// A discard in a shader costs the GPU its early depth test, even when it never runs. So built-in materials keep
// no cut, and an open card swaps their meshes to twins that carry it. A twin shares its original's colours and
// runs the original's own onBeforeCompile first.

const BASE_KEY = THREE.Material.prototype.customProgramCacheKey, TWINS = new WeakMap(), ORIGINALS = new WeakMap();
export const twinOf = m => ORIGINALS.get(m) ?? m;
export function fadeTwin(m) {
  if (TWINS.has(m)) return TWINS.get(m);
  const t = m.clone(), prev = m.onBeforeCompile, key = m.customProgramCacheKey === BASE_KEY ? () => prev.toString() : m.customProgramCacheKey.bind(m);
  for (const k of ['color', 'emissive']) if (m[k]) t[k] = m[k];
  t.onBeforeCompile = (s, r) => {
    prev.call(t, s, r);
    s.uniforms.uFocus = U.uFocus; s.uniforms.uFocusB = U.uFocusB; s.uniforms.uFocusK = U.uFocusK;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFocusW;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 focusW = vec4(transformed, 1.);
        #ifdef USE_INSTANCING
          focusW = instanceMatrix * focusW;
        #endif
        vFocusW = (modelMatrix * focusW).xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vFocusW;\n${FOCUS_GLSL}`)
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (focusCut(vFocusW)) discard;');
  };
  t.customProgramCacheKey = () => `${key()}|fade`;
  TWINS.set(m, t); ORIGINALS.set(t, m);
  return t;
}
export const FOG_GLSL = `
  uniform vec3 uFog; uniform float uFogNear, uFogFar, uMist, uMistBase, uClipTop;
  vec3 fogged(vec3 c, vec3 w) {
    float dist = distance(cameraPosition, w);
    float mist = exp(-max(w.y - uMistBase, 0.) / 14.) * uMist * smoothstep(40., 600., dist);
    return mix(c, uFog * 1.2, clamp(smoothstep(uFogNear, uFogFar, dist) + mist, 0., 1.));
  }
`;

// Shared water look for lakes and the sea: swell and ripple normals, moon glint, sky reflection,
// sparse sparkles that read as reflected lights, and a foam line where shallow says the shore is.
// Sparkles smaller than a pixel fade out so they do not shimmer at a distance.

export const WATER_GLSL = `
  uniform vec3 uMoonDir, uWaterBase;${CLOCK ? ' uniform vec3 uGlint;' : ''}
  float wHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  vec3 waterColor(vec3 w, float shallow, float warm) {
    vec2 p = w.xz;
    float t = uTime;
    vec3 n = normalize(vec3(
      sin(p.x * .021 + t * .5) * .05 + sin((p.x + p.y) * .047 - t * .7) * .03 + sin(p.x * .19 + p.y * .07 + t * 1.9) * .012,
      1.,
      sin(p.y * .017 - t * .4) * .05 + sin((p.x - p.y) * .039 + t * .6) * .03 + sin(p.y * .23 - p.x * .05 - t * 2.3) * .012));
    vec3 v = normalize(cameraPosition - w);
    float spec = pow(max(dot(reflect(-uMoonDir, n), v), 0.), 60.);
    float fres = pow(1. - max(dot(n, v), 0.), 4.);
    vec3 col = uWaterBase + uFog * fres * .45 + ${CLOCK ? 'uGlint' : 'vec3(.16, .19, .24)'} * spec;
    vec2 cell = floor(p / 5.);
    float h = wHash(cell), tw = .5 + .5 * sin(t * (2. + h * 3.) + h * 40.);
    float sharp = 1. - smoothstep(.6, 2.5, max(fwidth(p.x), fwidth(p.y)));
    vec2 f = fract(p / 5.) - .5 + (vec2(wHash(cell + 7.), wHash(cell + 13.)) - .5) * .5;
    float glint = step(.97 - warm * .05, h) * tw * sharp * smoothstep(.16, 0., length(f * vec2(1., .3)));
    col += mix(vec3(.5, .6, .8), vec3(1., .62, .3), warm) * glint * .35;
    float foam = shallow * (.55 + .45 * sin(t * 1.3 + p.x * .05 + p.y * .03 + h * 2.));
    col += vec3(.1, .12, .14) * foam;
    return col;
  }
`;

// ---------- ground: city asphalt, pavement blocks, the centre plaza ----------

// A landmark that sinks below grade cuts a hole in the ground. Every ground surface discards fragments
// inside a hole rectangle: world centre, rotation (cos, sin) and half size, as two vec4 per hole.
// uHoleBox bounds every hole (min x, min z, max x, max z), so ground outside it skips the loop.

const HOLE_MAX = 32, HOLES = { uHoles: { value: Array.from({ length: HOLE_MAX * 2 }, () => new THREE.Vector4()) }, uHoleN: { value: 0 },
  uHoleBox: { value: new THREE.Vector4(1e9, 1e9, -1e9, -1e9) } };
const HOLE_GLSL = `
  uniform vec4 uHoles[${HOLE_MAX * 2}]; uniform int uHoleN; uniform vec4 uHoleBox; varying vec2 vHole;
  bool inHole(vec2 p) {
    if (any(lessThan(p, uHoleBox.xy)) || any(greaterThan(p, uHoleBox.zw))) return false;
    for (int i = 0; i < ${HOLE_MAX}; i++) {
      if (i >= uHoleN) break;
      vec4 a = uHoles[i * 2]; vec2 d = p - a.xy, h = uHoles[i * 2 + 1].xy;
      if (abs(d.x * a.z - d.y * a.w) < h.x && abs(d.x * a.w + d.y * a.z) < h.y) return true;
    }
    return false;
  }`;
export function addHole(x, z, a, w, d) {
  if (HOLES.uHoleN.value >= HOLE_MAX) return console.warn('ground hole limit reached');
  const i = HOLES.uHoleN.value++ * 2;
  HOLES.uHoles.value[i].set(x, z, Math.cos(a), Math.sin(a));
  HOLES.uHoles.value[i + 1].set(w / 2, d / 2, 0, 0);
  const r = Math.hypot(w, d) / 2 + 1, b = HOLES.uHoleBox.value;
  b.set(Math.min(b.x, x - r), Math.min(b.y, z - r), Math.max(b.z, x + r), Math.max(b.w, z + r));
}
const MAIN = /void main\s*\(\s*\)\s*\{/;
export function holed(mat) {
  mat.onBeforeCompile = sh => {
    shadowUniforms(sh);
    Object.assign(sh.uniforms, HOLES);
    sh.vertexShader = sh.vertexShader.replace(MAIN, m => `varying vec2 vHole;\n${m} vHole = (modelMatrix * vec4(position, 1.)).xz;`);
    sh.fragmentShader = sh.fragmentShader.replace(MAIN, m => `${HOLE_GLSL}\n${m} if (inHole(vHole)) discard;`);
  };
  mat.userData.hook = mat.onBeforeCompile;
  return mat;
}

// The city ground and blocks stop at the frayed outer edge (engine/edge.js).

Object.assign(U, EDGE_U);
function frayed(mat) {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = sh => {
    prev(sh);
    Object.assign(sh.uniforms, EDGE_U);
    sh.fragmentShader = sh.fragmentShader.replace(MAIN, m => `${EDGE_GLSL}\n${m} if (frayed(vHole)) discard;`);
  };
  mat.userData.hook = mat.onBeforeCompile;
}

// The ground draws after the rest of the opaque scene and before the flat layers (depth.js), so what stands on it covers
// it first and its shader runs only where it shows. three draws by material otherwise, and the ground's comes first.
// A group keeps its order, as three would move all it holds, and so does a clear surface such as the sea.

export const GROUND_LAST = .005;
export const SURFACE = [];
export const surface = m => {
  if (m.material) holed(m.material);
  if (m.isMesh && !m.material.transparent && !(m.material.polygonOffsetFactor < 0)) m.renderOrder ||= GROUND_LAST;
  SURFACE.push(m); scene.add(m);
  return m;
};

// A static mesh that nothing reads back drops its buffers from memory once the GPU holds them. Its bounds are kept
// first, for culling and the near plane.

const drop = function () { this.array = null; };
export function gpuOnly(geo) {
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  for (const a of [...Object.values(geo.attributes), geo.index]) a?.onUpload(drop);
  return geo;
}
export const toShape = poly => new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x, -z)));

// On a relief a flat surface is cut into triangles of at most 6 m and laid on the ground.

export function drape(geo) {
  if (!RELIEF) return geo;
  geo = new TessellateModifier(6, 8).modify(geo.index ? geo.toNonIndexed() : geo);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, pos.getY(i) + groundY(pos.getX(i), pos.getZ(i)));
  geo.computeVertexNormals();
  return geo;
}
export const flatGeo = (polys, y) => mergeGeometries(polys.map(p => new THREE.ShapeGeometry(toShape(p)))).rotateX(-Math.PI / 2).translate(0, y, 0);

// The pack sets the ground colours and the pulse of light rings on the plaza round the centre.

const GROUND_RGB = LOOK.ground, vec3 = c => `vec3(${c.join(', ')})`;

// The street and plaza surface has no lighting of its own, so under a clock it takes the hour's ground light.

if (CLOCK) U.uGroundLight = { value: 1 };
export const outerGround = surface(new THREE.Mesh(new THREE.PlaneGeometry(DX + 40, DZ + 40).rotateX(-Math.PI / 2),
  new THREE.MeshStandardMaterial({ color: GROUND_RGB.outer, roughness: 1, polygonOffset: true, polygonOffsetFactor: 4, polygonOffsetUnits: 4 })));
// On a relief a plate is a grid of 6 m cells laid on the ground, one per cell whose centre lies in the outlines.
// With holes (the blocks), it takes every cell that holds some plate, and a vertex inside a hole moves to the
// nearest point of that hole's edge, so the plate stops at the lots.
// ponytail: the outer outline keeps a 6 m stair; clip it the same way if it shows.

function snapOut(holes) {
  const B = 64, cells = new Map();
  holes.forEach((P, n) => {
    const xs = P.map(p => p[0]), zs = P.map(p => p[1]);
    for (let i = Math.floor(Math.min(...xs) / B); i <= Math.floor(Math.max(...xs) / B); i++)
      for (let j = Math.floor(Math.min(...zs) / B); j <= Math.floor(Math.max(...zs) / B); j++)
        (cells.get(`${i},${j}`) ?? cells.set(`${i},${j}`, []).get(`${i},${j}`)).push(n);
  });
  const inside = (P, x, z) => {
    let c = false;
    for (let i = 0, j = P.length - 1; i < P.length; j = i++)
      if ((P[i][1] > z) !== (P[j][1] > z) && x < P[j][0] + (P[i][0] - P[j][0]) * (z - P[j][1]) / (P[i][1] - P[j][1])) c = !c;
    return c;
  };
  return (x, z) => {
    const P = cells.get(`${Math.floor(x / B)},${Math.floor(z / B)}`)?.map(n => holes[n]).find(P => inside(P, x, z));
    if (!P) return null;
    let best = Infinity, out = null;
    P.forEach((a, i) => {
      const b = P[(i + 1) % P.length], dx = b[0] - a[0], dz = b[1] - a[1];
      const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
      const px = a[0] + dx * t, pz = a[1] + dz * t, d = (px - x) ** 2 + (pz - z) ** 2;
      if (d < best) { best = d; out = [px, pz]; }
    });
    return out;
  };
}
function gridGeo(polys, y, C = 6, holes = null) {
  const ps = polys.flat(), x0 = Math.min(...ps.map(p => p[0])), z0 = Math.min(...ps.map(p => p[1]));
  const W = Math.ceil((Math.max(...ps.map(p => p[0])) - x0) / C), D = Math.ceil((Math.max(...ps.map(p => p[1])) - z0) / C);
  const cv = new OffscreenCanvas(W, D), g = cv.getContext('2d');
  g.scale(1 / C, 1 / C); g.translate(-x0, -z0); g.fillStyle = '#fff';
  const fill = P => { g.beginPath(); P.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z))); g.closePath(); g.fill(); };
  polys.forEach(fill);
  if (holes) { g.fillStyle = '#000'; holes.forEach(fill); }
  const m = g.getImageData(0, 0, W, D).data, at = new Int32Array((W + 1) * (D + 1)).fill(-1), pos = [], idx = [];
  const snap = holes && snapOut(holes), keep = holes ? 0 : 127;
  const v = (i, j) => {
    const k = j * (W + 1) + i;
    if (at[k] < 0) {
      let x = x0 + i * C, z = z0 + j * C;
      const s = snap?.(x, z);
      if (s) [x, z] = s;
      at[k] = pos.length / 3; pos.push(x, groundY(x, z) + y, z);
    }
    return at[k];
  };
  for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) if (m[(j * W + i) * 4] > keep) {
    const a = v(i, j), b = v(i + 1, j), c = v(i, j + 1), d = v(i + 1, j + 1);
    idx.push(a, c, b, b, c, d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}
// A pack with look.groundMap draws the street and lot ground as one detailed surface (groundmap.js) instead.

// Outskirts have no paved streets: their ground mixes worn dirt, scrub and gravel by value noise, at the street
// ground's brightness.

const DIRT_GLSL = `
  float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vn(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + 1.), f.x), f.y);
  }
  vec3 dirt(vec3 col, vec2 p) {
    col = mix(col, vec3(.062, .05, .036), smoothstep(.3, .7, vn(p / 14.)));
    col = mix(col, vec3(.038, .052, .03), smoothstep(.55, .8, vn(p / 23. + 7.)) * .8);
    col = mix(col, vec3(.056, .055, .054), smoothstep(.6, .9, vn(p / 6. + 3.)) * .6);
    return col * (.85 + .3 * vn(p / 2.5));
  }

  // Crop rows 3 m apart along direction d, in patches of darker and lighter green.

  vec3 crops(vec3 col, vec2 p, vec2 d) {
    float u = dot(p, d), v = dot(p, vec2(-d.y, d.x)), tone = vn(vec2(u, v) / 40.);
    vec3 leaf = mix(vec3(.025, .05, .02), vec3(.05, .065, .025), tone);
    float row = smoothstep(.2, .45, abs(fract(v / 3.) - .5));
    return mix(dirt(col, p), leaf * (.8 + .3 * vn(p / 4.)), row * smoothstep(.15, .35, vn(vec2(u, v) / 25. + 5.)) * .9 + .1);
  }`;
// A ground plate: plain streets, dirt, or crop rows along angle a.

const plate = (polys, dirt, a = null, holes = null) => split(surface(new THREE.Mesh(gpuOnly(RELIEF ? gridGeo(polys, .03, 6, holes) : flatGeo(polys, .03)), new THREE.ShaderMaterial({
  userData: { hazes: true }, uniforms: U, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2,
  vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
  fragmentShader: `
    uniform float uTime, uCentreR; uniform vec2 uCentre; varying vec3 vW;
    ${FOG_GLSL}
    ${EDGE_GLSL}
    ${SHADOW_GLSL}
    ${CLOCK ? 'uniform float uGroundLight;' : ''}
    ${dirt ? DIRT_GLSL : ''}
    void main(){
      if (frayed(vW.xz)) discard;
      vec3 col = ${vec3(GROUND_RGB.streets)};
      ${a !== null ? `col = crops(col, vW.xz, vec2(${Math.cos(a).toFixed(4)}, ${(-Math.sin(a)).toFixed(4)}));` : dirt ? 'col = dirt(col, vW.xz);' : ''}
      float ds = distance(vW.xz, uCentre);
      if (ds < uCentreR) {
        col = ${vec3(GROUND_RGB.plaza)};
        float ring = 1. - smoothstep(0., .8, abs(mod(ds - uTime * 6., 16.) - 8.));
        col += ${vec3(SETTING.centre.glow)} * ring * .25 * (1. - ds / uCentreR);
      }
      #ifdef SHADOWS
        col *= mix(1., shadowAt(vW, vec3(0., 1., 0.)), uShadowK.x);
      #endif
      ${CLOCK ? 'col *= uGroundLight;' : ''}
      gl_FragColor = vec4(fogged(col, vW), 1.);
    }`,
}))), PART);
if (!LOOK.groundMap) {
  plate(CITY.districts.map(d => d.poly), false, null, CITY.blocks);
  const [farms, rest] = [true, false].map(f => (CITY.outskirts ?? []).filter(o => (o.ground === 'crops') === f));
  if (rest.length) plate(rest.map(o => o.poly), true);
  for (const o of farms) plate([o.poly], true, o.a);
}
// On a relief each block lies flat on its platform.

// On a relief each platform is one slab at its level, triangulated straight into one buffer. The slabs wait for
// relevelSlabs, which runs once the landmarks have levelled the platforms under them.

function slabGeo() {
  const pos = [], uv = [], idx = [];
  for (const l of LOTS) {
    const P = l.P.at(-1)[0] === l.P[0][0] && l.P.at(-1)[1] === l.P[0][1] ? l.P.slice(0, -1) : l.P, b = pos.length / 3;
    for (const [x, z] of P) { pos.push(x, .08 + l.level, z); uv.push(x, -z); }
    for (const t of THREE.ShapeUtils.triangulateShape(P.map(([x, z]) => new THREE.Vector2(x, -z)), [])) idx.push(b + t[0], b + t[1], b + t[2]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => i % 3 === 1 ? 1 : 0), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}
const SLABS = LOOK.groundMap ? null : surface(new THREE.Mesh(RELIEF ? new THREE.BufferGeometry() : flatGeo(CITY.blocks, .08),
  new THREE.MeshStandardMaterial({ color: GROUND_RGB.blocks[0], emissive: GROUND_RGB.blocks[1], roughness: .95, side: THREE.DoubleSide })));
if (SLABS) frayed(SLABS.material);
export function relevelSlabs() {
  if (!SLABS || !RELIEF) return;
  SLABS.geometry = gpuOnly(slabGeo());
  split(SLABS, PART);
  // Lot faces open with the ground over a sunken landmark or a tunnel hood.

  const mat = holed(new THREE.MeshStandardMaterial({ color: new THREE.Color(GROUND_RGB.blocks[0]).multiplyScalar(.8), roughness: .95, side: THREE.DoubleSide }));
  for (const { pos, idx } of lotFaces()) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    scene.add(new THREE.Mesh(gpuOnly(g), mat));
  }
}

// Inland water (the reservoir, the Waterways) and the big parks cut out of the street grid.
// Chaikin corner cutting rounds the traced outlines, so shores and park edges read as land, not polygons.

export function smoothPoly(P, n = 3) {
  for (let k = 0; k < n; k++) P = P.flatMap((a, i) => {
    const b = P[(i + 1) % P.length];
    return [[a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]];
  });
  return P;
}

U.uMoonDir = { value: new THREE.Vector3(...LOOK.moon[2]).normalize() };

// The water's own colour under its reflections. A pack's look.water lifts it, for a day mode.

U.uWaterBase = { value: new THREE.Vector3(...LOOK.water ?? [.004, .009, .016]) };
export const WATER_MAT = new THREE.ShaderMaterial({
  uniforms: U, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, side: THREE.DoubleSide,
  vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `
    uniform float uTime; varying vec3 vW;
    ${FOG_GLSL}
    ${WATER_GLSL}
    void main(){
      if (vW.y > uClipTop) discard;
      gl_FragColor = vec4(fogged(waterColor(vW, 0., 1.) + vec3(.01, .008, .005), vW), 1.);
    }`,
});

// A city may have no water or no greens. Each surface builds only when its list has an outline.

const STILL = (CITY.water ?? []).filter(w => !CLAIMED.has(w.name));
if (STILL.length) surface(new THREE.Mesh(RELIEF
  ? mergeGeometries(STILL.map(w => flatGeo([smoothPoly(w.poly)], lakeLevel(...w.poly[0]))))
  : flatGeo(STILL.map(w => smoothPoly(w.poly)), .12), WATER_MAT));

// Rivers with a direction (engine/rivers.js): the lakes' look on a sloped ribbon, its pattern carried downstream by
// travel time, so ripples and glints run faster where the current does. Faint streaks run with the current, and
// foam whitens the water below a fall. The ribbon draws one layer above the lakes. Without a rivers key nothing
// here is built.

const RIVER_GLSL = WATER_GLSL.replace(/vec3 waterColor\(vec3 w, float shallow, float warm\) \{\s*vec2 p = w\.xz;/,
  'vec3 waterColor(vec3 w, vec2 p, float shallow, float warm) {');
const NOISE_GLSL = `
  float rNoise(vec2 p) {
    vec2 i = floor(p), f = fract(p), u = f * f * (3. - 2. * f);
    return mix(mix(wHash(i), wHash(i + vec2(1, 0)), u.x), mix(wHash(i + vec2(0, 1)), wHash(i + vec2(1, 1)), u.x), u.y);
  }`;
const riverGeo = riverGeometry();
if (riverGeo) surface(new THREE.Mesh(riverGeo, new THREE.ShaderMaterial({
  uniforms: U, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8, side: THREE.DoubleSide,
  vertexShader: `attribute vec4 aFlow; attribute float aRank; varying vec3 vW; varying vec4 vFlow;
    void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vFlow = aFlow; gl_Position = projectionMatrix * viewMatrix * w;
      ${DEPTH.on ? 'gl_Position.z *= 1. + aRank * 5e-5;' : 'gl_Position.z -= aRank * 1e-6 * gl_Position.w;'} }`,
  fragmentShader: `
    uniform float uTime; varying vec3 vW; varying vec4 vFlow;
    ${FOG_GLSL}
    ${RIVER_GLSL}
    ${NOISE_GLSL}
    void main(){
      if (vW.y > uClipTop) discard;
      float run = vFlow.y - uTime, fast = clamp(vFlow.z / 3., 0., 1.);
      vec3 col = waterColor(vW, vec2(vFlow.x, run * vFlow.z), 0., 1.) + vec3(.01, .008, .005);
      float streak = rNoise(vec2(vFlow.x * .45, run * .35)) * .6 + rNoise(vec2(vFlow.x * 1.3 + 9., run * .9)) * .4;
      col += uFog * (.07 + .08 * fast) * smoothstep(.5, .85, streak);
      float foam = vFlow.w * smoothstep(.25, .75, rNoise(vec2(vFlow.x * .7, run * 1.6)) * .7 + vFlow.w * .45);
      col = mix(col, uFog * 1.05, clamp(foam, 0., .9));
      gl_FragColor = vec4(fogged(col, vW), 1.);
    }`,
})));

// A fall: the sheet, its streaks running down; mist rising in a loop at its foot; rock at its lip.

const fallGeo = fallsGeometry();
if (fallGeo) {
  surface(new THREE.Mesh(fallGeo, new THREE.ShaderMaterial({
    uniforms: U, side: THREE.DoubleSide,
    vertexShader: `attribute vec3 aFall; varying vec3 vW, vFall; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vFall = aFall; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `
      uniform float uTime; varying vec3 vW, vFall;
      ${FOG_GLSL}
      ${RIVER_GLSL}
      ${NOISE_GLSL}
      void main(){
        float down = vFall.y * vFall.y * vFall.z;
        float s = rNoise(vec2(vFall.x * .8, down * .15 - uTime * 2.4)) * .6 + rNoise(vec2(vFall.x * 2.6 + 5., down * .4 - uTime * 5.)) * .4;
        float white = clamp(.25 + .75 * vFall.y, 0., 1.) * (.35 + .65 * smoothstep(.3, .8, s));
        vec3 col = mix(uWaterBase * 2. + uFog * .12, uFog * 1.08, white);
        gl_FragColor = vec4(fogged(col, vW), 1.);
      }`,
  })));
  const mist = new THREE.Mesh(mistGeometry(), new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `attribute vec3 aMist; attribute float aSize; uniform float uTime, uFogNear, uFogFar; varying vec2 vUv; varying float vA;
      void main(){
        float ph = fract(uTime * .06 + aMist.z), s = aSize * (.6 + ph * .9);
        vec3 c = position + vec3(0., ph * aSize * 1.2, 0.);
        vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        vec3 w = c + (right * aMist.x + up * aMist.y) * s;
        vUv = aMist.xy; vA = sin(ph * 3.1416) * (1. - smoothstep(uFogNear, uFogFar, distance(cameraPosition, w)));
        gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
      }`,
    fragmentShader: `uniform vec3 uFog; varying vec2 vUv; varying float vA;
      void main(){ gl_FragColor = vec4(uFog * .16 * vA * smoothstep(1., .1, length(vUv)), 1.); }`,
  }));
  mist.frustumCulled = false;
  scene.add(mist);
  surface(new THREE.Mesh(rockGeometry(LOOK.rock ?? LOOK.land?.rock ?? [.4, .37, .33]), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true, side: THREE.DoubleSide })));
}
// Parks draw .1 m over the ground with a constant depth offset. A slope-scaled offset pulls them over the crop
// fields on them when seen low from afar.

if (CITY.parks?.length) surface(new THREE.Mesh(drape(flatGeo(CITY.parks.map(w => smoothPoly(w.poly)), .1)),
  new THREE.MeshStandardMaterial({ color: GROUND_RGB.parks[0], emissive: GROUND_RGB.parks[1], roughness: 1, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -1 })));

// ---------- diorama: the city sits on a slab above dark water ----------

export const slab = surface(new THREE.Mesh(new THREE.BoxGeometry(DX + 40, 80, DZ + 40).translate(0, -40.05, 0),
  new THREE.MeshStandardMaterial({ color: GROUND_RGB.slab, roughness: .9 })));
export const water = new THREE.Mesh(new THREE.PlaneGeometry(14000, 14000).rotateX(-Math.PI / 2),
  new THREE.MeshStandardMaterial({ color: GROUND_RGB.sea, roughness: .15, metalness: .6 }));
water.position.y = -18;
surface(water);

// Labels sit in their own group, so the label renderer walks only them and not the whole scene.

export const labelRoot = new THREE.Group();
scene.add(labelRoot);
export function label(text, cls, pos, color) {
  const el = document.createElement('div');
  el.className = cls; el.textContent = text;
  if (color) {
    const rgb = `rgb(${color.map(c => Math.min(255, c * 95)).join(',')})`;
    el.style.setProperty('--c', rgb);
    if (!cls.includes('place')) el.style.color = rgb;
  }
  const o = new CSS2DObject(el); o.position.copy(pos); o.position.y += groundY(pos.x, pos.z); labelRoot.add(o);
  el.obj = o;
  return el;
}
