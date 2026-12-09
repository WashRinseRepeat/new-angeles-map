// The Beanstalk tab: a panel with the tether's stops, the ride up to Midway Station, Midway itself, and the ride
// back down. A trip runs in three phases:
//   city: the map draws the frame, and this module puts the map's camera on the climb's keys round the tour pod.
//   space: the map rests, and this module draws the far scene and the near scene round the pod.
//   midway: the map rests, and this module draws Midway with its own orbit, labels and card.
// The step from city to space dissolves: the last frame of one phase is copied and fades out over the first frames
// of the next. The city stays in memory for the trip.

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { OFFWORLD } from '../../../engine/offworld.js';
import { NEAR, camera, controls, labels, renderer } from '../../../engine/render.js';
import { CENTRE } from '../../../engine/core.js';
import { CENTRE_API } from '../../../engine/api.js';
import { groundAt } from '../../../engine/relief.js';
import { flyTo } from '../../../engine/ui.js';
import { space } from './space.js';
import { midway } from './station.js';
import { BEATS, DOCKED, END, HANDOVER, climb } from './climb.js';
import { explore } from './midway.js';

const smooth = THREE.MathUtils.smoothstep, clamp = THREE.MathUtils.clamp, $ = id => document.getElementById(id);
const FADE = .8, BLEND = 1.6;

// ---------- page ----------

document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: new URL('beanstalk.css', import.meta.url).href }));
document.body.insertAdjacentHTML('beforeend', `
<div id="bsBoard" class="panel bs" hidden>
  <header><b>Beanstalk</b><button id="bsClose" aria-label="Close">×</button></header>
  <ol>
    <li class="later"><span class="dot"></span><div><b>The Castle</b><small>70,000 km · counterweight</small></div><span class="tag">Later</span></li>
    <li><span class="dot"></span><div><b>Midway Station</b><small>35,786 km · geostationary · 30 s</small></div><button id="bsGo">Ride up</button></li>
    <li class="here"><span class="dot"></span><div><b>The Root</b><small>New Angeles</small></div><span class="tag">You are here</span></li>
  </ol>
  <p class="beyond">Shuttles to Heinlein on the Moon leave from the Castle. Later.</p>
</div>
<div id="bsHud" class="panel bs" hidden><div id="bsAlt"></div><div id="bsTo"></div></div>
<div id="bsCap" class="bs" hidden><h2></h2><p></p></div>
<div id="bsBar" class="panel bs" hidden><button id="bsSkip">Skip</button><button id="bsStop">Leave the pod</button></div>
<div id="bsMid" class="panel bs" hidden>
  <div class="kicker">Midway Station · 35,786 km</div>
  <button id="bsHome">Home</button><button id="bsDown">Ride down</button>
  <small>Drag to turn. Right-drag or two fingers slide along the tether. Landmarks worth seeing inside open as you come close.</small>
</div>
<div id="bsLabels" class="bs" hidden></div>
<div id="bsCard" class="panel bs" hidden><button class="x" aria-label="Close">×</button><h3></h3><p></p>
  <div class="note">Name and facts from Shadow of the Beanstalk. Shape and placement invented.</div></div>`);

// ---------- scenes, built when the panel first opens ----------

let S = null;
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
  S = { far, mw, up, ex, composer, near, bloom };
  await Promise.all([far.ready, renderer.compileAsync(up.scene, up.cam), renderer.compileAsync(far.scene, far.camera)]);
}
let building = null;

export function open() {
  if (OFFWORLD.active) return;
  const board = $('bsBoard');
  board.hidden = !board.hidden;
  if (board.hidden) return;
  if (!S) {
    $('bsGo').disabled = true; $('bsGo').textContent = 'Loading…';
    building ??= build().then(() => { $('bsGo').disabled = false; $('bsGo').textContent = 'Ride up'; });
  }
}
$('bsClose').onclick = () => { $('bsBoard').hidden = true; };
$('bsGo').onclick = () => S && start();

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
const W = new THREE.Vector3(), _v = new THREE.Vector3(), _q = new THREE.Quaternion();
const G = () => groundAt(CENTRE.x, CENTRE.y);
const fmt = h => h < 1e4 ? `${Math.round(h).toLocaleString('en-US')} m` : h < 1e6 ? `${(h / 1000).toFixed(1)} km` : `${Math.round(h / 1000).toLocaleString('en-US')} km`;
const show = (ids, on) => { for (const id of ids) $(id).hidden = !on; };

function resize() {
  if (!S) return;
  S.composer.setPixelRatio(renderer.getPixelRatio());
  S.composer.setSize(innerWidth, innerHeight);
  S.up.cam.aspect = innerWidth / innerHeight; S.up.cam.updateProjectionMatrix();
  S.ex.resize();
}
addEventListener('resize', resize);

function start() {
  $('bsBoard').hidden = true;
  resize();
  trip = {
    dir: 1, t: 0, phase: 'city', fade: Infinity, beat: -1,
    from: { C: camera.position.clone(), T: controls.target.clone(), Q: camera.quaternion.clone() },
    keep: { near: NEAR.floor, exposure: renderer.toneMappingExposure, local: renderer.localClippingEnabled },
  };
  OFFWORLD.active = true;
  Object.assign(OFFWORLD, { frame, tick, after });
  controls.enabled = false;
  NEAR.floor = .4;
  labels.domElement.style.display = 'none';
  document.body.classList.add('focus', 'offworld');
  show(['bsHud', 'bsCap', 'bsBar'], true);
}

// Back in the city: the map gets its camera, and the view flies to where the trip set off.

function finish() {
  const { from, keep } = trip;
  if (trip.phase === 'midway') S.ex.exit();
  trip = null;
  Object.assign(OFFWORLD, { active: false, frame: null, tick: null, after: null });
  CENTRE_API.pod?.(null);
  controls.enabled = true;
  NEAR.floor = keep.near;
  renderer.toneMappingExposure = keep.exposure;
  renderer.localClippingEnabled = keep.local;
  labels.domElement.style.display = '';
  camera.up.set(0, 1, 0);
  document.body.classList.remove('focus', 'offworld');
  show(['bsHud', 'bsCap', 'bsBar', 'bsMid'], false);
  controls.target.copy(camera.position).add(camera.getWorldDirection(_v).multiplyScalar(300));
  const d = from.C.distanceTo(from.T);
  flyTo(from.T, d, from.C.clone().sub(from.T).normalize(), 1.8);
}

function arrive() {
  trip.phase = 'midway';
  S.ex.enter(S.up.cam.position.clone().setY(S.up.cam.position.y + S.mw.dockY));
  S.near.scene = S.ex.scene; S.near.camera = S.ex.cam;
  renderer.localClippingEnabled = true;
  show(['bsHud', 'bsCap', 'bsBar'], false);
  show(['bsMid'], true);
}

function rideDown() {
  S.ex.exit();
  S.near.scene = S.up.scene; S.near.camera = S.up.cam;
  S.up.scene.add(S.mw.group);
  trip.blend = { P: S.ex.cam.position.clone().setY(S.ex.cam.position.y - S.mw.dockY), Q: S.ex.cam.quaternion.clone() };
  Object.assign(trip, { dir: -1, t: END, phase: 'space', beat: -1 });
  show(['bsMid'], false);
  show(['bsHud', 'bsCap', 'bsBar'], true);
}

$('bsHome').onclick = () => S.ex.home();
$('bsDown').onclick = rideDown;
$('bsSkip').onclick = () => {
  if (!trip) return;
  if (trip.dir < 0) return finish();
  if (trip.phase === 'city') { trip.phase = 'space'; CENTRE_API.pod?.(null); }
  trip.t = END;
};
$('bsStop').onclick = () => trip && finish();
addEventListener('keydown', e => { if (e.key === 'Escape' && trip && trip.phase !== 'midway') finish(); });

// Captions on the way up follow the beats. The way down has two. A new caption waits .3 s of trip time while the
// old one fades.

const DOWN = [[0, 'Down the Beanstalk', 'Back to Earth.'], [0, 'New Angeles', 'The Root waits below.']];
function caption(dt) {
  const t = trip.t, b = trip.dir > 0 ? BEATS.findLastIndex(([bt]) => t >= bt) : t > 9 ? 0 : 1, cap = $('bsCap');
  if (b !== trip.beat) { trip.beat = b; trip.capWait = .3; cap.style.opacity = 0; }
  if (!(trip.capWait > 0) || (trip.capWait -= dt) > 0) return;
  const [, h, p] = (trip.dir > 0 ? BEATS : DOWN)[trip.beat];
  cap.querySelector('h2').textContent = h; cap.querySelector('p').textContent = p; cap.style.opacity = 1;
}
function hud(h) {
  const t = trip.t;
  $('bsAlt').textContent = fmt(h);
  $('bsTo').textContent = trip.dir > 0
    ? (t >= DOCKED ? 'Docked at Midway Station Down' : t > 13 ? `Midway in ${fmt(S.up.HD - h)}` : '')
    : (t > 9 ? `New Angeles in ${fmt(h)}` : '');
}

// ---------- frames ----------

// Every frame starts here. Time moves on, and the space and Midway phases draw the frame themselves.

function frame(dt, now) {
  if (trip.phase !== 'midway') trip.t = clamp(trip.t + dt * trip.dir, 0, END);
  trip.fade += dt;
  if (trip.phase === 'city') {
    if (trip.dir < 0 && trip.t <= 0) { finish(); return false; }
    return false;
  }
  const { up, ex, far, composer, bloom } = S;
  if (trip.phase === 'midway') {
    const view = ex.frame(dt, now);
    renderer.toneMappingExposure = THREE.MathUtils.lerp(1, .95, view.sun);
    bloom.strength = .7; bloom.radius = .5; bloom.threshold = .68;
    composer.render(dt);
    return true;
  }
  if (trip.dir > 0 && trip.t >= END) { arrive(); return frame(0, now); }

  const h = up.heightAt(trip.t);
  up.pose(trip.t, h);

  // Leaving Midway, the view eases from where it was onto the ride's keys.

  if (trip.blend) {
    const w = smooth(END - trip.t, 0, BLEND);
    up.cam.position.lerpVectors(trip.blend.P, up.cam.position, w);
    up.cam.quaternion.slerpQuaternions(trip.blend.Q, _q.copy(up.cam.quaternion), w);
    if (w >= 1) trip.blend = null;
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

// The city phase: the map has done its own camera work, and the trip sets the camera on the climb's keys. On the
// way up the view eases from where the map was. The orbit target lies ahead along the view, about as far as the
// ground, so the fog opens with height.

function tick(dt) {
  if (trip?.phase !== 'city') return;
  const { up } = S, t = trip.t, h = up.heightAt(t);
  up.pose(t, h);
  W.set(CENTRE.x, G() + h, CENTRE.y);
  camera.position.copy(up.cam.position).add(W);
  camera.quaternion.copy(up.cam.quaternion);
  if (trip.dir > 0 && t < BLEND) {
    const w = smooth(t, 0, BLEND), hop = Math.sin(w * Math.PI) * Math.min(400, trip.from.C.distanceTo(camera.position) * .25);
    camera.position.lerpVectors(trip.from.C, camera.position, w).y += hop;
    camera.quaternion.slerpQuaternions(trip.from.Q, _q.copy(camera.quaternion), w);
  }
  controls.target.copy(camera.position).add(camera.getWorldDirection(_v).multiplyScalar(clamp(h * 1.4, 400, 15000)));
  CENTRE_API.pod?.(h, 1);
  caption(dt); hud(h);
  if (trip.dir > 0 && t >= HANDOVER) trip.grab = true;
}

// After the map has drawn a city frame: on the way up past HANDOVER it becomes the snapshot the space phase fades
// from. On the way down the space snapshot fades over it.

function after() {
  if (trip?.phase !== 'city') return;
  if (trip.grab) {
    trip.grab = false;
    grab();
    CENTRE_API.pod?.(null);
    trip.phase = 'space'; trip.fade = 0;
    return;
  }
  laySnapshot(1 - trip.fade / FADE);
}
