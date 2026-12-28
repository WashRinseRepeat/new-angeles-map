// The flight and the colony on their own, without the city. URL parameters:
//   t=seconds        start there, paused
//   home=1           the flight home: the clock runs down from the hangar to the Castle
//   view=x,y,z,tx,ty,tz   a still of the colony
//   castle=0         leave the Castle out, for a quick start
//   only=lunacent,city  build these parts of the colony only
//   moonlight=earth  lunar night under a nearly full Earth (default sun)
//   clean=1          no controls
// window.dev drives it from scripts (moon/shot.mjs).

import * as THREE from 'three';
import { MapControls } from 'three/addons/controls/MapControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { space } from '../space.js';
import { tripBloom } from '../midway.js';
import { SWITCH, flight } from './flight.js';
import { moon as makeMoon } from './moon.js';

const q = new URLSearchParams(location.search), num = s => s.split(',').map(Number), $ = id => document.getElementById(id);
if (q.get('clean')) document.body.classList.add('clean');
const renderer = new THREE.WebGLRenderer({ antialias: false });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.localClippingEnabled = true;
document.body.prepend(renderer.domElement);

const far = space();
await far.ready;
const moon = await makeMoon(renderer, { only: q.get('only')?.split(',') ?? null, light: q.get('moonlight') === 'earth' ? 'earth' : 'sun' });
await moon.finish();
await moon.halls();
let body = null;
if (q.get('castle') !== '0') {
  const { castle } = await import('../castle/castle.js');
  body = await castle({});
  await body.prepare(renderer);
}
const leg = flight(body, moon, far, 50), way = q.get('home') === '1' ? -1 : 1;
await leg.globe.bake(renderer);
leg.stage(0, way);
const homeView = () => moon.home(innerWidth / innerHeight, { pos: new THREE.Vector3(), quat: new THREE.Quaternion() });
if (way < 0) { const h = homeView(); leg.glideTo(h.pos, h.quat); }
$('time').max = leg.END;

const free = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 2, 4e6), ctl = new MapControls(free, renderer.domElement);
ctl.maxPolarAngle = 88 * Math.PI / 180; ctl.minDistance = 60; ctl.maxDistance = moon.maxDistance; ctl.enableDamping = true; ctl.enabled = false;
const world = new THREE.Scene();
const composer = new EffectComposer(renderer), near = new RenderPass(leg.scene, leg.cam), bloom = tripBloom(renderer, .6, .5, .72);
near.clear = false; near.clearDepth = true;
composer.addPass(new RenderPass(far.scene, far.camera, null, new THREE.Color(0), 1));
composer.addPass(near);
composer.addPass(bloom);
composer.addPass(new OutputPass());

let t = +(q.get('t') ?? (way < 0 ? leg.END : 0)), playing = !q.has('t'), rate = 1, view = false, last = performance.now();
const earth = new THREE.Vector3(), under = new THREE.Vector3(), { EARTH: EK, EARTH_WIDE: EW } = await import('./ground.js');
function explore(on, pos, look) {
  view = on; ctl.enabled = on;
  if (!on) return;
  leg.pose(leg.END);
  free.position.copy(pos ?? leg.cam.position);
  if (look) ctl.target.copy(look); else { const h = moon.homeView(free.aspect); ctl.target.set(h.tx, 60, h.tz); }
  ctl.update();
}
function frame(now) {
  const dt = Math.min(.1, (now - last) / 1000);
  last = now;
  if (playing && !view) t = THREE.MathUtils.clamp(t + dt * rate * way, 0, leg.END);
  if (playing && !view && way > 0 && t >= leg.END) explore(true);
  if (view) {
    ctl.update();
    const floor = moon.at(free.position.x, free.position.z) + 6;
    if (free.position.y < floor) free.position.y = floor;
    world.add(moon.group);
    free.near = THREE.MathUtils.clamp((free.position.y - floor) * .08, 1, 60); free.updateProjectionMatrix();
    near.scene = world; near.camera = free;
    leg.leave(); moon.group.visible = true;
    far.sail(free, { earth: earth.copy(EK).multiplyScalar(384400), sun: moon.sun, block: { at: under.set(0, -1737.4 - free.position.y / 1000, 0), r: 1735.9 }, belt: 0, wide: EW, stars: .8 });
    moon.update(now / 1000, dt, free);
    renderer.toneMappingExposure = moon.tune.exposure.value;
    Object.assign(bloom, moon.bloom);
  } else {
    leg.pose(t);
    near.scene = leg.scene; near.camera = leg.cam;
    renderer.toneMappingExposure = leg.update(t, now / 1000, 0, dt);
    leg.bloom(t, bloom);
    const h = leg.hud(t, 1);
    $('hud').innerHTML = `<b>${h.big}</b>${h.small}`;
    $('time').value = t; $('clock').textContent = `${t.toFixed(1)} · ${leg.chapter(t, way)}`;
  }
  composer.render(dt);
}
$('play').onclick = () => { playing = !playing; $('play').textContent = playing ? 'Pause' : 'Play'; if (view) { explore(false); t = way < 0 ? leg.END : 0; } };
$('rate').onclick = () => { rate = rate === 4 ? 1 : rate * 2; $('rate').textContent = `${rate}×`; };
$('time').oninput = e => { t = +e.target.value; playing = false; $('play').textContent = 'Play'; explore(false); };
$('look').onclick = () => explore(true);
addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight);
  for (const c of [free, leg.cam]) { c.aspect = innerWidth / innerHeight; c.updateProjectionMatrix(); }
});
if (q.get('view')) { const [x, y, z, a, b, c] = num(q.get('view')); explore(true, new THREE.Vector3(x, y, z), new THREE.Vector3(a, b, c)); }
window.dev = {
  // Looks at the ferry alone from az, pol (degrees round its nose and back) at dist meters.

  ferry(az, pol, dist) {
    this.at(24); frame(performance.now());
    const s = leg.scene.children.find(o => o.isGroup), a = az * Math.PI / 180, b = pol * Math.PI / 180, c = leg.cam;
    const look = new THREE.Scene(), sun = new THREE.DirectionalLight(0xfff0dc, 2.6), key = new THREE.HemisphereLight(0x50688f, 0x26221e, .9);
    sun.position.set(6, 5, 7); look.add(sun, key); const g = s.clone(); g.quaternion.identity(); g.position.set(0, 0, 0); look.add(g);
    c.position.set(Math.sin(a) * Math.sin(b), Math.cos(b), Math.cos(a) * Math.sin(b)).multiplyScalar(dist); c.up.set(0, 1, 0); c.lookAt(0, 0, 0);
    near.scene = look; composer.render(0);
  },
  renderer, leg, moon, far, body, frame, way,

  // Shows the flight at second s. As on the live page, its end glides into the home view.

  at(s) {
    explore(false); t = s; playing = false;
    const h = homeView();
    leg.glideTo(h.pos, h.quat);
  },

  // The ferry's fastest turn on a way ('out' or 'home'), in degrees per frame at 60 fps, and when it comes. The step
  // at SWITCH, where the axes change, is left out.

  turns(w = 'out') {
    leg.stage(0, w === 'home' ? -1 : 1);
    const q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion();
    let peak = 0, at = 0;
    for (let f = 1; f <= leg.END * 60; f++) {
      const a = (f - 1) / 60, b = f / 60;
      if (a < SWITCH && b >= SWITCH) continue;
      leg.attitude(a, q0); leg.attitude(b, q1);
      const d = 2 * Math.acos(Math.min(1, Math.abs(q0.dot(q1)))) * 180 / Math.PI;
      if (d > peak) { peak = d; at = b; }
    }
    leg.stage(0, way);
    return { peak: +peak.toFixed(3), at: +at.toFixed(2) };
  },
  view(a) { explore(true, new THREE.Vector3(...a.slice(0, 3)), new THREE.Vector3(...a.slice(3))); },

  // Looks at target T (x, y, z) from dist meters at azimuth az (0 looks north from the south) and polar angle pol.

  orbit(T, { dist, az, pol }) {
    const a = az * Math.PI / 180, b = pol * Math.PI / 180;
    this.view([T.x + Math.sin(b) * Math.sin(a) * dist, T.y + Math.cos(b) * dist, T.z + Math.sin(b) * Math.cos(a) * dist, T.x, T.y, T.z]);
  },

  // A place's card view by its name. Returns false if no place has that name.

  card(name) { const p = moon.places.find(o => o.name === name); if (p) { ctl.minDistance = Math.min(60, p.min ?? 60); this.orbit(p.look ?? p.at, p.view); } return !!p; },

  // A view of a site from layout.js.

  async site(name, dist, az, pol) { const { SITES } = await import('./layout.js'), s = SITES[name]; if (!s) return false; this.orbit(new THREE.Vector3(s.x, moon.at(s.x, s.z) + 40, s.z), { dist, az, pol }); return true; },

  // The home view, and the light mode.

  home() { const h = moon.homeView(free.aspect), T = new THREE.Vector3(h.tx, 60, h.tz); this.orbit(T, { dist: h.dist, az: h.az * 180 / Math.PI, pol: h.pol * 180 / Math.PI }); },
  relight: mode => moon.relight(mode),
  info() { renderer.info.autoReset = false; renderer.info.reset(); frame(performance.now()); const { calls, triangles } = renderer.info.render; renderer.info.autoReset = true; return { calls, triangles, land: moon.ground.geometry.index.count / 3 }; },
};
(function loop() { frame(performance.now()); requestAnimationFrame(loop); })();
document.body.classList.remove('busy');
window.spike = true;
