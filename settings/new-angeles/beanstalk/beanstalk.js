// The Beanstalk tab: the tether's stops in the map's menu, the ride up to Midway Station, Midway itself, and the
// ride back down. A trip runs in three phases:
//   city: the map draws the frame. This module flies the map's camera to the docked pod, boards it and rides it.
//   space: the map rests, and this module draws the far scene and the near scene round the climber.
//   midway: the map rests, and this module draws Midway with its own orbit, labels and card.
// Two steps dissolve: boarding the pod, and the step from city to space. The last frame of one is copied and fades
// out over the first frames of the next. The city stays in memory for the trip.

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { OFFWORLD } from '../../../engine/offworld.js';
import { NEAR, camera, controls, labels, renderer, scene } from '../../../engine/render.js';
import { CENTRE } from '../../../engine/core.js';
import { CENTRE_API } from '../../../engine/api.js';
import { groundAt } from '../../../engine/relief.js';
import { flyTo } from '../../../engine/ui.js';
import { space } from './space.js';
import { midway } from './station.js';
import { AIM, BEATS, DEPART, DOCKED, END, ENTER, HANDOVER, climb, podFrame } from './climb.js';
import { explore } from './midway.js';

const smooth = THREE.MathUtils.smoothstep, clamp = THREE.MathUtils.clamp, $ = id => document.getElementById(id);
const FADE = .7, FLY = 2.4, BACK = 2.6;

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
    <li><span class="dot"></span><div><b>Midway Station</b><small>35,786 km · geostationary · 30 s</small></div><button id="bsGo">Ride up</button></li>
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
  S = { far, mw, up, ex, composer, near, bloom, cityFrame };
  $('bsPlaces').innerHTML = [...mw.places].sort((a, b) => a.pri - b.pri).map(p => `<button class="leaf" data-i="${mw.places.indexOf(p)}"><i style="background:#bfefff"></i>${p.name}</button>`).join('');
  $('bsPlaces').onclick = e => { const b = e.target.closest('.leaf'); if (b) ex.select(mw.places[b.dataset.i]); };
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
  $('bsHome').onclick = () => S.ex.home();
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

// ---------- trips ----------

let trip = null;
const W = new THREE.Vector3(), _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _o = new THREE.Object3D();
const G = () => groundAt(CENTRE.x, CENTRE.y);
const fmt = h => h < 1e4 ? `${Math.round(h).toLocaleString('en-US')} m` : h < 1e6 ? `${(h / 1000).toFixed(1)} km` : `${Math.round(h / 1000).toLocaleString('en-US')} km`;
const show = (ids, on) => { for (const id of ids) $(id).hidden = !on; };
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
  OFFWORLD.active = true;
  Object.assign(OFFWORLD, { frame, tick, after });
  controls.enabled = false;
  NEAR.floor = .4;
  labels.domElement.style.display = 'none';
  scene.add(S.cityFrame);
  mode('ride');
  show(['bsHud', 'bsCap', 'bsBar'], true);
}

// Back in the city. A ride down that ran to the end has already flown back to where the trip began. Any other end
// flies there now.

function finish(arrived = false) {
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
  if (arrived) return controls.target.copy(from.T);
  controls.target.copy(camera.position).add(camera.getWorldDirection(_v).multiplyScalar(300));
  flyTo(from.T, from.C.distanceTo(from.T), from.C.clone().sub(from.T).normalize(), 1.8);
}

// At Midway the camera stays where the pod brought it, and the station's orbit takes over from there.

function arrive() {
  const { up, ex, mw, near } = S;
  trip.phase = 'midway';
  up.pose(END, up.heightAt(END));
  up.shell.visible = true;
  ex.enter(up.cam.position.clone().setY(up.cam.position.y + mw.dockY), up.cam.quaternion, up.pod);
  near.scene = ex.scene; near.camera = ex.cam;
  renderer.localClippingEnabled = true;
  show(['bsHud', 'bsCap', 'bsBar'], false);
  mode('midway');
  ctx?.show();
}
function leaveMidway() {
  const { up, ex, mw, near } = S;
  ex.exit();
  near.scene = up.scene; near.camera = up.cam;
  up.scene.add(mw.group, up.pod);
  up.pod.position.set(0, 0, 0);
}

// The ride down eases from wherever Midway's camera is onto the ride's view, then runs the ride backwards.

function rideDown() {
  if (trip?.phase !== 'midway') return;
  const { ex, mw } = S;
  trip.back = { P: ex.cam.position.clone().setY(ex.cam.position.y - mw.dockY), Q: ex.cam.quaternion.clone() };
  leaveMidway();
  Object.assign(trip, { dir: -1, t: END, phase: 'space', entered: true, beat: -1 });
  mode('ride');
  show(['bsHud', 'bsCap', 'bsBar'], true);
}

$('bsSkip').onclick = () => {
  if (!trip) return;
  if (trip.dir < 0) return finish();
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
    if (trip.dir < 0 && trip.t <= 0) finish(true);
    return false;
  }
  const { up, ex, composer, bloom } = S;
  if (trip.phase === 'midway') {
    const view = ex.frame(dt, now);
    renderer.toneMappingExposure = THREE.MathUtils.lerp(1, .95, view.sun);
    bloom.strength = .7; bloom.radius = .5; bloom.threshold = .68;
    composer.render(dt);
    return true;
  }
  if (trip.dir > 0 && trip.t >= END) { arrive(); return frame(0, now); }

  // Stepping out of the pod, either way, dissolves: the frame from the old side is drawn once more and copied.

  const h = up.heightAt(trip.t), side = up.side(trip.t);
  if (trip.side && side !== trip.side) {
    up.pose(trip.t, h, trip.side);
    up.update(trip.t, now, h, dt);
    composer.render(dt);
    grab(); trip.fade = 0;
  }
  trip.side = side;
  up.pose(trip.t, h);

  // Leaving Midway, the view eases from where it was onto the ride's own.

  if (trip.back) {
    const w = smooth(END - trip.t, 0, BACK);
    up.cam.position.lerpVectors(trip.back.P, up.cam.position, w);
    up.cam.quaternion.slerpQuaternions(trip.back.Q, _q.copy(up.cam.quaternion), w);
    if (w >= 1) trip.back = null;
  }
  renderer.toneMappingExposure = up.update(trip.t, now, h, dt);
  bloom.strength = .85; bloom.radius = .55; bloom.threshold = .62;
  composer.render(dt);
  laySnapshot(1 - trip.fade / FADE);
  caption(dt); hud(h);

  // On the way down, the city takes over below HANDOVER. This frame becomes the snapshot it fades from.

  if (trip.dir < 0 && trip.t <= HANDOVER) { grab(); trip.phase = 'city'; trip.fade = 0; }
  return true;
}

// The city phase: the map has done its own camera work, and the trip sets the camera. Before boarding it flies
// from where the map was to the docked pod. In the pod it takes the climb's pose. The orbit target lies on what
// the camera looks at, so the map's fog fits the view.

function tick(dt) {
  if (trip?.phase !== 'city') return;
  const { up, cityFrame } = S, t = trip.t, h = up.heightAt(t);
  W.set(CENTRE.x, G() + h, CENTRE.y);
  cityFrame.position.copy(W);
  const board = trip.entered ? t <= ENTER && trip.dir < 0 : t >= ENTER && trip.dir > 0;
  if (trip.entered) {
    up.pose(Math.max(t, ENTER), h);
    camera.position.copy(up.cam.position).add(W);
    camera.quaternion.copy(up.cam.quaternion);
    controls.target.set(CENTRE.x + AIM.x, groundAt(CENTRE.x + AIM.x, CENTRE.y + AIM.z), CENTRE.y + AIM.z);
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

  cityFrame.visible = trip.entered;
  CENTRE_API.pod?.(h, trip.entered ? 1e-4 : 1);
  caption(dt); hud(h);
  if (board) trip.cut = true;
  if (trip.dir > 0 && t >= HANDOVER) trip.toSpace = true;
}

// After the map has drawn a city frame. Boarding, either way, swaps inside and outside under a dissolve. On the
// way up past HANDOVER the frame becomes the snapshot the space phase fades from. Otherwise a fading snapshot
// lies over the frame.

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
    grab();
    CENTRE_API.pod?.(null);
    S.cityFrame.visible = false;
    trip.phase = 'space'; trip.fade = 0;
    return;
  }
  laySnapshot(1 - trip.fade / FADE);
}
