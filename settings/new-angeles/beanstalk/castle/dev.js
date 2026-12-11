// The Castle on its own, without the city, for building and checking it. The far scene, the Castle and the trip's
// bloom, with an orbit round a pivot. URL parameters:
//   only=club,terminal   build only these districts (default all)
//   orbit=az,pol,dist,px,py,pz   radians and meters, as Midway's orbit
//   view=x,y,z,tx,ty,tz  camera and a point it looks at, in castle meters
//   up=res               residents' view: Earth overhead
//   t=seconds            start time for the movers
//   clean=1              no HUD
// Drag turns, right-drag or Shift-drag slides the pivot along y, the wheel zooms. window.dev drives it from scripts
// (castle/shot.mjs).

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { space, SUN } from '../space.js';
import { castle, DISTRICTS } from './castle.js';
import { tripBloom } from '../midway.js';

const q = new URLSearchParams(location.search), num = s => s.split(',').map(Number);
const only = q.get('only') !== null ? q.get('only').split(',').filter(Boolean) : DISTRICTS;
if (q.get('clean')) document.body.classList.add('clean');

const renderer = new THREE.WebGLRenderer({ antialias: false });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = .95;
renderer.localClippingEnabled = true;
document.body.prepend(renderer.domElement);

const far = space(), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 1, 1e5);
const composer = new EffectComposer(renderer), near = new RenderPass(scene, cam);
near.clear = false; near.clearDepth = true;
const bloom = tripBloom(renderer, .7, .5, .68);
composer.addPass(new RenderPass(far.scene, far.camera));
composer.addPass(near);
composer.addPass(bloom);
composer.addPass(new OutputPass());

const body = await castle({ only });
scene.add(body.group);
await body.prepare(renderer);

// The light rig, unless the Castle brings its own.

let rig = false;
body.group.traverse(o => { if (o.isLight) rig = true; });
if (!rig) {
  const sun = new THREE.DirectionalLight(0xfff0dc, 2.2);
  sun.position.copy(SUN).multiplyScalar(1e4);
  scene.add(sun, new THREE.HemisphereLight(0x33476e, 0x1a1208, .3));
}

// ---------- orbit ----------

const o = { ...body.home, px: 0, pz: 0 }, pivot = new THREE.Vector3();
let view = null;
if (q.get('orbit')) { const [az, pol, dist, px = 0, py = 0, pz = 0] = num(q.get('orbit')); Object.assign(o, { az, pol, dist, px, py, pz }); }
if (q.get('view')) view = num(q.get('view'));
if (q.get('up') === 'res') cam.up.set(0, -1, 0);

const pts = new Map();
let slide = false;
addEventListener('pointerdown', e => { pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); slide = e.button === 2 || e.shiftKey; view = null; });
addEventListener('pointermove', e => {
  const p = pts.get(e.pointerId);
  if (!p) return;
  const dx = e.clientX - p.x, dy = e.clientY - p.y;
  p.x = e.clientX; p.y = e.clientY;
  if (slide) o.py += dy * o.dist * .0018;
  else { o.az += dx * .005; o.pol = THREE.MathUtils.clamp(o.pol - dy * .005, .02, Math.PI - .02); }
});
addEventListener('pointerup', e => pts.delete(e.pointerId));
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('wheel', e => { o.dist = THREE.MathUtils.clamp(o.dist * Math.exp(e.deltaY * .0012), 20, 8e4); view = null; }, { passive: true });
addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight);
  cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix();
});

const _d = new THREE.Vector3();
function place() {
  if (view) {
    cam.position.set(view[0], view[1], view[2]);
    cam.lookAt(view[3], view[4], view[5]);
  } else {
    pivot.set(o.px, o.py, o.pz);
    cam.position.set(Math.sin(o.pol) * Math.cos(o.az), Math.cos(o.pol), Math.sin(o.pol) * Math.sin(o.az)).multiplyScalar(o.dist).add(pivot);
    cam.lookAt(pivot);
  }

  // The near plane sits at a share of the distance to the rock or to the pivot, whichever is closer, as in the
  // explorer. Close views keep their detail, far views keep their depth, and parts off the rock stay whole.

  const r = cam.position.length(), arm = view ? cam.position.distanceTo(_d.set(view[3], view[4], view[5])) : o.dist;
  cam.near = THREE.MathUtils.clamp(Math.min(body.nearest(cam.position), arm) * .3, .3, 400);
  cam.far = r + 2e4;
  cam.updateProjectionMatrix();
}

// ---------- frames ----------

// The movers' clock is performance.now, not the frame stamp, so a script that moves the page's clock moves them too.

const t0 = performance.now(), tStart = +(q.get('t') ?? 0);
let last = t0;
function frame(now) {
  const dt = Math.min(.1, (now - last) / 1000), t = tStart + (now - t0) / 1000;
  last = now;
  place();
  body.update(t, dt, cam);
  const v = far.update(cam, body.alt + cam.position.y, cam.position.x, cam.position.z);
  renderer.toneMappingExposure = body.exposure(cam, v.sun);
  const hint = body.stars?.(), stars = far.stars ?? far.scene.children.find(c => c.isPoints);
  if (typeof hint === 'number' && stars) stars.material.opacity = Math.max(stars.material.opacity, hint);
  composer.render(dt);
  hud(t);
}
function loop() { frame(performance.now()); requestAnimationFrame(loop); }

const hudEl = document.getElementById('hud'), f = n => +n.toFixed(3);
function hud(t) {
  if (document.body.classList.contains('clean')) return;
  hudEl.textContent = view ? `view=${view.join(',')}` : `orbit=${[o.az, o.pol, o.dist, o.px, o.py, o.pz].map(f).join(',')}`;
  hudEl.textContent += `\nt=${t.toFixed(1)}  only=${only.join(',') || '(rock)'}`;
}

// Draw calls and triangles of one frame.

function info() {
  renderer.info.autoReset = false;
  renderer.info.reset();
  frame(performance.now());
  const { calls, triangles } = renderer.info.render;
  renderer.info.autoReset = true;
  return { calls, triangles, programs: renderer.info.programs.length, geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures };
}

// Opens a place as the explorer does: the rock cut round its box, or its module cut by a plane facing the camera.
// slug names a place (shuttle-port); without one, the smallest place whose box holds the pivot opens when the camera
// is close enough. Returns the opened place's name, or null.

const openPlane = new THREE.Plane(), openAt = new THREE.Vector3(), _s = new THREE.Vector3();
const slugOf = s => s.replace(/\W+/g, '-').toLowerCase(), rockCut = p => !(p.open && p.m);
const inner = (m, on) => { for (const i of m?.inner ?? []) i.visible = on; };
let opened = null;
function open(slug) {
  if (opened && rockCut(opened)) { body.cut([]); inner(opened.m, false); }
  else if (opened) {
    for (const m of [opened.m, ...opened.m.parts]) { m.sections.visible = false; inner(m, false); }
    for (const mat of opened.m.clip ?? []) { mat.clippingPlanes = []; mat.needsUpdate = true; }
  }
  const at = view ? _d.set(view[3], view[4], view[5]) : pivot.set(o.px, o.py, o.pz), arm = cam.position.distanceTo(at);
  const size = b => b.getSize(_s).lengthSq(), boxed = body.places.filter(p => p.box);
  opened = slug ? boxed.find(p => slugOf(p.name) === slug) ?? null
    : arm < body.scale.open[0] ? boxed.filter(p => p.box.containsPoint(at)).sort((a, b) => size(a.box) - size(b.box))[0] ?? null : null;
  if (!opened) return null;
  if (rockCut(opened)) { body.cut([opened.box]); inner(opened.m, true); return opened.name; }
  opened.inside ? openAt.copy(opened.at) : opened.box.getCenter(openAt);
  openPlane.normal.copy(cam.position).sub(openAt).normalize().negate();
  openPlane.constant = -openPlane.normal.dot(openAt);
  for (const mat of opened.m.clip) { mat.clippingPlanes = [openPlane]; mat.needsUpdate = true; }
  for (const m of [opened.m, ...opened.m.parts]) { m.sections.visible = true; inner(m, true); }
  return opened.name;
}

await far.ready;
window.dev = {
  body, cam, renderer, composer, bloom, scene, far, o,
  setOrbit(a) { view = null; Object.assign(o, a); },
  setView(a) { view = a; },
  frame, info, open,
};
requestAnimationFrame(loop);
document.body.classList.remove('busy');
window.spike = true;
