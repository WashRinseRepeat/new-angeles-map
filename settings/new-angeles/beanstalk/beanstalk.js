// The Beanstalk tab: the tether's stops in the map's menu, the ride up to Midway Station, Midway itself, and the
// ride back down. A trip runs in three phases:
//   city: the map draws the frame. This module flies the map's camera to the docked pod, boards it and rides it.
//   space: the map rests, and this module draws the far scene and the near scene round the climber.
//   midway: the map rests, and this module draws Midway with its own orbit, labels and card.
// Boarding the pod dissolves: the last frame outside is copied and fades out over the first frames inside. The
// step between city and space happens inside a cloud deck that hides it. The city stays in memory for the trip.
// The ride down ends with the camera leaving the pod for a view over the top of the Root, where the map takes over.

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { OFFWORLD } from '../../../engine/offworld.js';
import { NEAR, camera, controls, labels, renderer, scene } from '../../../engine/render.js';
import { CENTRE } from '../../../engine/core.js';
import { CENTRE_API } from '../../../engine/api.js';
import { groundAt, softAt } from '../../../engine/relief.js';
import { flyTo } from '../../../engine/ui.js';
import { space } from './space.js';
import { midway } from './station.js';
import { AIM, BEATS, DEPART, DOCKED, END, ENTER, GLIDE, HANDOVER, HS, IN, climb, podFrame } from './climb.js';
import { explore } from './midway.js';

const smooth = THREE.MathUtils.smoothstep, smoother = THREE.MathUtils.smootherstep, clamp = THREE.MathUtils.clamp, $ = id => document.getElementById(id);
const FADE = .7, FLY = 2.4;

// Bloom on the ride, in the dock bay, where bright walls fill the view, and at Midway. The glide from the bay
// blends into Midway's, so the orbit takes over with no step.

const BLOOM = {
  ride: { strength: .85, radius: .55, threshold: .62 },
  bay: { strength: .3, radius: .25, threshold: .8 },
  midway: { strength: .7, radius: .5, threshold: .68 },
};

// Where the ride down ends: the eye and a point ahead on its line of sight, in meters east, up and south of the
// Root's ground.

const LAND = { C: new THREE.Vector3(-11.6, 1062.7, 56.6), T: new THREE.Vector3(-39.9, 1042, 92.3) };

// ---------- page ----------

document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: new URL('beanstalk.css', import.meta.url).href }));
document.body.insertAdjacentHTML('beforeend', `
<div id="bsHud" class="panel bs" hidden><div id="bsAlt"></div><div id="bsTo"></div></div>
<div id="bsCap" class="bs" hidden><h2></h2><p></p></div>
<div id="bsBar" class="panel bs" hidden><button id="bsSkip">Skip the ride</button><button id="bsStop">Cancel ride</button></div>
<div id="bsLabels" class="bs" hidden></div>
<div id="bsCard" class="panel bs" hidden><button class="x" aria-label="Close">×</button><h3></h3><p></p>
  <div class="note">Name and facts from Shadow of the Beanstalk. Shape and placement invented.</div></div>`);

// The tab's body in the map's menu: the stops, and in their place Midway's own controls while there.

const TAB = `
<div class="bsStops">
  <ol>
    <li class="later"><span class="dot"></span><div><b>The Castle</b><small>70,000 km · counterweight</small></div><span class="tag">Later</span></li>
    <li><span class="dot"></span><div><b>Midway Station</b><small>35,786 km · geostationary · ${Math.round(END)} s</small></div><button id="bsGo">Ride up</button></li>
    <li class="here"><span class="dot"></span><div><b>The Root</b><small>New Angeles</small></div><span class="tag">You are here</span></li>
  </ol>
  <p class="beyond">Shuttles to Heinlein on the Moon leave from the Castle. Later.</p>
</div>
<div class="bsMid">
  <div class="row"><button id="bsHome">Home</button><button id="bsDown">Ride down</button></div>
  <small>Drag to turn. Right-drag or two fingers slide along the tether. Landmarks worth seeing inside open as you come close.</small>
  <div class="hd">Midway Station · 35,786 km</div>
  <div id="bsPlaces"></div>
</div>`;

// ---------- scenes, built when the tab first opens ----------

let S = null, ctx = null, building = null;
async function build() {
  await new Promise(r => setTimeout(r, 30));
  const far = space(), mw = midway();
  const up = climb(mw, far, CENTRE_API.dock ?? 400, camera.fov), ex = explore(mw, far, renderer.domElement, camera.fov);
  const composer = new EffectComposer(renderer), near = new RenderPass(up.scene, up.cam), bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .85, .55, .62);
  near.clear = false; near.clearDepth = true;
  composer.addPass(new RenderPass(far.scene, far.camera));
  composer.addPass(near);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  // The map's copy of the pod's frame, which the rider sees until the city gives way to space.

  const cityFrame = new THREE.Group().add(podFrame());
  cityFrame.visible = false;
  // The ride down reaches LAND as the pod's eye passes its height, so the camera never sinks below it.

  let a = DEPART, b = HANDOVER;
  for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (up.heightAt(m) + IN.y < LAND.C.y) a = m; else b = m; }
  S = { far, mw, up, ex, composer, near, bloom, cityFrame, landT: (a + b) / 2 };
  $('bsPlaces').innerHTML = [...mw.places].sort((a, b) => a.pri - b.pri).map(p => `<button class="leaf" data-i="${mw.places.indexOf(p)}"><i style="background:#bfefff"></i>${p.name}</button>`).join('');
  $('bsPlaces').onclick = e => { const b = e.target.closest('.leaf'); if (b) { ex.select(mw.places[b.dataset.i]); if (phone()) shut(); } };
  await Promise.all([far.ready, renderer.compileAsync(up.scene, up.cam), renderer.compileAsync(far.scene, far.camera)]);
}

// nav.js calls open each time the tab opens, with the tab's body and the menu's hooks: stop ends the map's own
// tours and cards, show opens the tab.

export function open(body, hooks) {
  ctx = hooks;
  if (body.childElementCount) return;
  body.innerHTML = TAB;
  $('bsGo').disabled = true; $('bsGo').textContent = 'Loading…';
  $('bsGo').onclick = () => S && !trip && start();
  $('bsHome').onclick = () => { S.ex.home(); if (phone()) shut(); };
  $('bsDown').onclick = rideDown;
  building ??= build().then(() => { $('bsGo').disabled = false; $('bsGo').textContent = 'Ride up'; });
}

// ---------- the dissolve: a copy of the last frame fades over the next ----------

const shot = { tex: null, size: new THREE.Vector2() };
const fadeMat = new THREE.ShaderMaterial({
  uniforms: { uTex: { value: null }, uA: { value: 1 } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
  fragmentShader: 'uniform sampler2D uTex; uniform float uA; varying vec2 vUv; void main() { gl_FragColor = vec4(texture2D(uTex, vUv).rgb, uA); }',
  transparent: true, depthTest: false, depthWrite: false,
});
const fadeScene = new THREE.Scene(), fadeCam = new THREE.OrthographicCamera();
fadeScene.add(Object.assign(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), fadeMat), { frustumCulled: false }));
function grab() {
  renderer.getDrawingBufferSize(shot.size);
  if (shot.tex?.image.width !== shot.size.x || shot.tex?.image.height !== shot.size.y) { shot.tex?.dispose(); shot.tex = new THREE.FramebufferTexture(shot.size.x, shot.size.y); }
  renderer.setRenderTarget(null);
  renderer.copyFramebufferToTexture(new THREE.Vector2(), shot.tex);
  fadeMat.uniforms.uTex.value = shot.tex;
}
function laySnapshot(a) {
  if (a <= 0) return;
  fadeMat.uniforms.uA.value = a;
  const auto = renderer.autoClear;
  renderer.autoClear = false;
  renderer.setRenderTarget(null);
  renderer.render(fadeScene, fadeCam);
  renderer.autoClear = auto;
}

// ---------- the cloud deck over the step between city and space ----------

// Around HANDOVER the view passes through a cloud deck, lit from below by the city. Small wisps fly past for a
// second, then haze thickens to a full cover for about a second, which hides the swap, and it all thins out the
// same way. The clouds shrink toward the point straight below as the pod rises, and grow out of it on the way down.

const cloudMat = new THREE.ShaderMaterial({
  uniforms: { uK: { value: 0 }, uW: { value: 0 }, uZ: { value: 0 }, uAspect: { value: 1 }, uC: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
  fragmentShader: `
    uniform float uK, uW, uZ, uAspect;
    uniform vec2 uC;
    varying vec2 vUv;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      f = f * f * (3. - 2. * f);
      return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y);
    }
    float fbm(vec2 p) {
      float v = 0., a = .5;
      for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + 17.1; a *= .5; }
      return v;
    }
    void main() {
      vec2 p = (vUv - .5) * vec2(uAspect, 1.) - uC;
      float a = fbm(p * exp(uZ * .8) * 1.6 + 3.1), b = fbm(p * exp(uZ * 1.5) * 3.2 + 9.4);
      float d = mix(a, b, .4);
      float wisp = smoothstep(.6 - .5 * uK, .85 - .35 * uK, d);
      float alpha = mix(uK * (.2 + .8 * wisp), 1., smoothstep(.75, 1., uK));
      float below = exp(-dot(p, p) * 1.2);
      vec3 col = mix(vec3(.04, .04, .08), vec3(.44, .34, .48), smoothstep(.22, .82, d)) + vec3(.2, .12, .1) * below * d;

      // Small wisps at three depths in an endless zoom: each grows fourfold and fades, and a new one takes its place.

      float puff = 0.;
      for (int i = 0; i < 3; i++) {
        float ph = uZ * 1.2 + float(i) / 3., f = fract(ph), cyc = floor(ph);
        float c = fbm(p * 5. * exp2(2. * f) + vec2(cyc * 7.3, cyc * 3.1 + float(i) * 11.));
        puff += smoothstep(.64, .8, c) * sin(3.14159 * f);
      }
      puff = clamp(puff, 0., 1.) * .7 * uW;
      float A = puff + alpha * (1. - puff);
      vec3 C = (vec3(.46, .37, .5) * puff + col * alpha * (1. - puff)) / max(A, 1e-4);
      gl_FragColor = vec4(C, A);
    }`,
  transparent: true, depthTest: false, depthWrite: false,
});
const cloudScene = new THREE.Scene(), _n = new THREE.Vector3(), _cq = new THREE.Quaternion();
cloudScene.add(Object.assign(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), cloudMat), { frustumCulled: false }));
function cloud(cam) {
  const dt = Math.abs(trip.t - HANDOVER), k = 1 - smooth(dt, .45, 1.45), w = 1 - smooth(dt, 1.6, 2.45);
  if (w <= 0) return;
  _n.set(0, -1, 0).applyQuaternion(_cq.copy(cam.quaternion).invert());
  const f = Math.tan(cam.fov * Math.PI / 360) / .5, z = Math.max(-_n.z, .05);
  const u = cloudMat.uniforms;
  u.uC.value.set(_n.x / z / f, _n.y / z / f).clampLength(0, 3);
  u.uK.value = k; u.uW.value = w; u.uZ.value = trip.t - HANDOVER; u.uAspect.value = innerWidth / innerHeight;
  const auto = renderer.autoClear;
  renderer.autoClear = false;
  renderer.setRenderTarget(null);
  renderer.render(cloudScene, fadeCam);
  renderer.autoClear = auto;
}

// ---------- trips ----------

let trip = null;
const W = new THREE.Vector3(), _v = new THREE.Vector3(), _o = new THREE.Object3D();
const G = () => groundAt(CENTRE.x, CENTRE.y);
const fmt = h => h < 1e4 ? `${Math.round(h).toLocaleString('en-US')} m` : h < 1e6 ? `${(h / 1000).toFixed(1)} km` : `${Math.round(h / 1000).toLocaleString('en-US')} km`;

// A hidden caption turns transparent, so a stale one never fades out over the next trip's first frames.

const show = (ids, on) => { for (const id of ids) { $(id).hidden = !on; if (!on && id === 'bsCap') $(id).style.opacity = 0; } };
const mode = m => {
  document.body.classList.toggle('focus', m === 'ride');
  document.body.classList.toggle('offworld', m === 'ride');
  document.body.classList.toggle('midway', m === 'midway');
};

function resize() {
  if (!S) return;
  S.composer.setPixelRatio(renderer.getPixelRatio());
  S.composer.setSize(innerWidth, innerHeight);
  S.up.cam.aspect = innerWidth / innerHeight; S.up.cam.updateProjectionMatrix();
  S.ex.resize();
}
addEventListener('resize', resize);

function start() {
  ctx?.stop();
  resize();
  trip = {
    dir: 1, t: 0, phase: 'city', entered: false, fade: Infinity, beat: -1,
    from: { C: camera.position.clone(), T: controls.target.clone(), Q: camera.quaternion.clone() },
    keep: { near: NEAR.floor, exposure: renderer.toneMappingExposure, local: renderer.localClippingEnabled },
  };
  S.up.glideTo();
  S.mw.hold(true);
  OFFWORLD.active = true;
  Object.assign(OFFWORLD, { frame, tick, after });
  controls.enabled = false;
  NEAR.floor = .4;
  labels.domElement.style.display = 'none';
  scene.add(S.cityFrame);
  mode('ride');
  show(['bsHud', 'bsCap', 'bsBar'], true);
}

// Back in the city. A ride down that ran to the end is already where the map takes over ('here'). Skipping the
// ride down flies to the same view ('land'). Any other end flies back to where the trip began.

function finish(how = 'back') {
  const { from, keep } = trip;
  if (trip.phase === 'midway') leaveMidway();
  trip = null;
  Object.assign(OFFWORLD, { active: false, frame: null, tick: null, after: null });
  CENTRE_API.pod?.(null);
  scene.remove(S.cityFrame);
  controls.enabled = true;
  NEAR.floor = keep.near;
  renderer.toneMappingExposure = keep.exposure;
  renderer.localClippingEnabled = keep.local;
  labels.domElement.style.display = '';
  camera.up.set(0, 1, 0);
  mode('');
  show(['bsHud', 'bsCap', 'bsBar'], false);
  if (how === 'here') return;
  const { C, T } = how === 'land' ? landing() : from;
  controls.target.copy(camera.position).add(camera.getWorldDirection(_v).multiplyScalar(300));
  flyTo(T, C.distanceTo(T), C.clone().sub(T).normalize(), 1.8);
}

// The map keeps its orbit target on the smooth ground, so LAND's target is where the line of sight meets it.

const landing = () => {
  const root = new THREE.Vector3(CENTRE.x, G(), CENTRE.y), C = LAND.C.clone().add(root), d = LAND.T.clone().add(root).sub(C).normalize();
  const above = s => C.y + d.y * s > softAt(C.x + d.x * s, C.z + d.z * s);
  let a = 0, b = 20;
  while (b < 2e4 && above(b)) { a = b; b += 20; }
  for (let i = 0; i < 20; i++) { const m = (a + b) / 2; if (above(m)) a = m; else b = m; }
  return { C, T: C.clone().addScaledVector(d, b) };
};

// At Midway the camera stays where the ride brought it, and the station's orbit takes over from there.

function arrive() {
  const { up, ex, near } = S, h = up.heightAt(END);
  trip.phase = 'midway';
  up.pose(END, h);
  ex.enter(up.cam.position.clone().setY(up.cam.position.y - (HS - h)), up.cam.quaternion, up.pod);
  near.scene = ex.scene; near.camera = ex.cam;
  renderer.localClippingEnabled = true;
  show(['bsHud', 'bsCap', 'bsBar'], false);
  mode('midway');
  if (phone()) shut(); else ctx?.show();
}

// On a phone the menu would cover the station, so at Midway it stays shut until the visitor taps the tab, and it
// shuts again when they pick a place, as the map's own menu does.

const phone = () => matchMedia('(max-width: 600px)').matches;
const shut = () => { const b = document.querySelector('#nav [data-tab=offworld].on'); if (b) b.click(); };
function leaveMidway() {
  const { up, ex, mw, near } = S;
  ex.exit();
  renderer.localClippingEnabled = trip.keep.local;
  near.scene = up.scene; near.camera = up.cam;
  up.scene.add(mw.group, up.pod);
  up.pod.position.set(0, 0, 0);
  up.pod.visible = true;
}

// The ride down glides from wherever Midway's camera is into the docked pod, then runs the ride backwards. The
// pod is back in its berth, and the climbers behind it hold.

function rideDown() {
  if (trip?.phase !== 'midway') return;
  const { ex, mw, up } = S;
  up.glideTo(ex.cam.position, ex.cam.quaternion);
  mw.hold(true);
  leaveMidway();
  Object.assign(trip, { dir: -1, t: END, phase: 'space', entered: true, beat: -1 });
  mode('ride');
  show(['bsHud', 'bsCap', 'bsBar'], true);
}

$('bsSkip').onclick = () => {
  if (!trip) return;
  if (trip.dir < 0) return finish('land');
  if (trip.phase === 'city') { CENTRE_API.pod?.(null); S.cityFrame.visible = false; }
  Object.assign(trip, { phase: 'space', entered: true, t: END, fade: Infinity });
};
$('bsStop').onclick = () => trip && finish();
addEventListener('keydown', e => { if (e.key === 'Escape' && trip && trip.phase !== 'midway') finish(); });

// Captions on the way up follow the beats. The way down has two. A new caption waits .3 s of trip time while the
// old one fades.

const DOWN = [[0, 'Down the Beanstalk', 'Back to Earth.'], [0, 'New Angeles', 'The Root waits below.']];
function caption(dt) {
  const t = trip.t, b = trip.dir > 0 ? BEATS.findLastIndex(([bt]) => t >= bt) : t > 14 ? 0 : 1, cap = $('bsCap');
  if (b !== trip.beat) { trip.beat = b; trip.capWait = .3; cap.style.opacity = 0; }
  if (!(trip.capWait > 0) || (trip.capWait -= dt) > 0) return;
  const [, h, p] = (trip.dir > 0 ? BEATS : DOWN)[trip.beat];
  cap.querySelector('h2').textContent = h; cap.querySelector('p').textContent = p; cap.style.opacity = 1;
}
function hud(h) {
  const t = trip.t;
  $('bsAlt').textContent = fmt(h);
  $('bsTo').textContent = trip.dir > 0
    ? (t >= DOCKED ? 'Docked at Midway Station Down' : t > 17 ? `Midway in ${fmt(S.up.HD - h)}` : '')
    : (t > 14 ? `New Angeles in ${fmt(h)}` : '');
}

// ---------- frames ----------

// Every frame starts here. Time moves on, and the space and Midway phases draw the frame themselves.

function frame(dt, now) {
  if (trip.phase !== 'midway') trip.t = clamp(trip.t + dt * trip.dir, 0, END);
  trip.fade += dt;
  if (trip.phase === 'city') {
    if (trip.dir < 0 && (trip.landed || trip.t <= 0)) finish('here');
    return false;
  }
  const { up, ex, composer, bloom } = S;
  if (trip.phase === 'midway') {
    const view = ex.frame(dt, now);
    renderer.toneMappingExposure = THREE.MathUtils.lerp(1, .95, view.sun);
    Object.assign(bloom, BLOOM.midway);
    composer.render(dt);
    return true;
  }
  if (trip.dir > 0 && trip.t >= END) { arrive(); return frame(0, now); }
  const h = up.heightAt(trip.t);
  up.pose(trip.t, h);
  renderer.toneMappingExposure = up.update(trip.t, now, h, dt);
  const g = up.glare(), m = smooth(trip.t, GLIDE, END);
  for (const k in BLOOM.ride) bloom[k] = THREE.MathUtils.lerp(THREE.MathUtils.lerp(BLOOM.ride[k], BLOOM.bay[k], g), BLOOM.midway[k], m);
  composer.render(dt);
  laySnapshot(1 - trip.fade / FADE);
  cloud(up.cam);
  caption(dt); hud(h);

  // On the way down, the city takes over below HANDOVER, inside the cloud deck.

  if (trip.dir < 0 && trip.t <= HANDOVER) trip.phase = 'city';
  return true;
}

// The city phase: the map has done its own camera work, and the trip sets the camera. Before boarding it flies
// from where the map was to the docked pod. In the pod it takes the climb's pose. On the way down the camera
// leaves the pod for LAND. The orbit target lies on what the camera looks at, so the map's fog fits the view.

function tick(dt) {
  if (trip?.phase !== 'city') return;
  const { up, cityFrame } = S, t = trip.t, h = up.heightAt(t);
  W.set(CENTRE.x, G() + h, CENTRE.y);
  cityFrame.position.copy(W);
  let inPod = trip.entered;
  if (trip.dir < 0) inPod = land(t, h);
  else if (trip.entered) {
    up.pose(Math.max(t, ENTER), h);
    camera.position.copy(up.cam.position).add(W);
    camera.quaternion.copy(up.cam.quaternion);
    controls.target.copy(aimGround());
  } else {
    const fly = smooth(t, 0, FLY), hop = Math.sin(fly * Math.PI) * Math.min(300, trip.from.C.distanceTo(W) * .2);
    up.outside(smooth(t, FLY, ENTER), _o);
    _o.position.add(W);
    camera.position.lerpVectors(trip.from.C, _o.position, fly).y += hop;
    camera.quaternion.slerpQuaternions(trip.from.Q, _o.quaternion, smooth(t, 0, FLY * .8));
    controls.target.copy(W).add(_v.set(0, -18, 10));
  }
  // Inside, the map's pod shrinks to nothing and only the frame shows. It keeps its place, so the other climbers
  // stay off the ribbon.

  cityFrame.visible = inPod;
  CENTRE_API.pod?.(h, inPod ? 1e-4 : 1);
  caption(dt); hud(trip.dir < 0 ? camera.position.y - G() : h);
  if (trip.dir > 0 && !trip.entered && t >= ENTER) trip.cut = true;
  if (trip.dir > 0 && t >= HANDOVER) trip.toSpace = true;
}

// On the way down the camera eases from the pod's eye onto LAND over the stretch from HANDOVER to S.landT, and
// turns from the pod's heading a little right onto LAND's. The pod goes on to the dock alone. Returns whether the
// eye is still in the pod.

const _e = new THREE.Euler(0, 0, 0, 'YXZ');
function land(t, h) {
  const { up } = S, w = smoother(HANDOVER - t, 0, HANDOVER - S.landT), L = trip.land ??= landing();
  up.pose(t, h);
  _v.copy(up.cam.position).add(W);
  camera.position.lerpVectors(_v, L.C, w);
  _e.setFromQuaternion(up.cam.quaternion, 'YXZ');
  const d = L.T.clone().sub(L.C), yaw = Math.atan2(-d.x, -d.z), pitch = Math.atan2(d.y, Math.hypot(d.x, d.z));
  const dy = Math.atan2(Math.sin(yaw - _e.y), Math.cos(yaw - _e.y));
  camera.quaternion.setFromEuler(_e.set(THREE.MathUtils.lerp(_e.x, pitch, w), _e.y + dy * w, 0, 'YXZ'));
  controls.target.lerpVectors(aimGround(), L.T, w);
  if (w >= 1) trip.landed = true;
  return camera.position.distanceTo(_v) < 4;
}
const _a = new THREE.Vector3(), aimGround = () => _a.set(CENTRE.x + AIM.x, groundAt(CENTRE.x + AIM.x, CENTRE.y + AIM.z), CENTRE.y + AIM.z);

// After the map has drawn a city frame. Boarding swaps outside for inside under a dissolve. On the way up past
// HANDOVER space takes over, inside the cloud deck. A fading snapshot and the deck lie over the frame.

function after() {
  if (trip?.phase !== 'city') return;
  if (trip.cut) {
    trip.cut = false;
    grab();
    trip.entered = !trip.entered; trip.fade = 0;
    return;
  }
  if (trip.toSpace) {
    trip.toSpace = false;
    CENTRE_API.pod?.(null);
    S.cityFrame.visible = false;
    trip.phase = 'space';
  }
  laySnapshot(1 - trip.fade / FADE);
  cloud(camera);
}
