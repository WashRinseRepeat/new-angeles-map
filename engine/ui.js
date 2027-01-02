// Layers, labels, pins, the place card, the tuning panel and the frame loop. Entry point.

import * as THREE from 'three';
import { updateFireworks } from './fireworks.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { S, H } from './state.js';
import { CENTRE, CENTRE_PLACE, CENTRE_R, CITY, CORES, DENSITY, PLACES, SITE, STANDALONE, STYLES, centroidOf, density, lerp, styleAt } from './core.js';
import { SETTING, inPack } from './setting.js';
import { EXTRAS, FOG, FOG_BASE, LOCK, OPT, PICK, QUALITY, QUALITY_LEVELS, SHADOWS, SURFACE, U, STEADY, aoPass, applyQuality, bloom, camera, compileScene, composer, controls, fadeTwin, flatGeo, hemi, label, labelRoot, labels, lockCamera, moon, recheckWarm, redrawShadows, renderer, scene, startCompile, inTurn, oneByOne, twinOf, warm } from './render.js';
import { GLOW_U, SHAPES, TILE, TILES, glows, pools, put, showTiles, signs, untile, yawAt } from './instances.js';
import { ARCHETYPES, ARCH_BASE, ARCH_WEIGHTS, MERGED_MAT, TALLY, decor, insidePoly, merged } from './grammar.js';
import { aboard, endCut, rideDrawn, rideFocus, rideTick, riding } from './ride.js';
import { OFFWORLD } from './offworld.js';
import { REVIEW } from './paths.js';
import { mountMusic } from './music.js';
import { TRAFFIC, centre, hwCars, hwTraffic, moveCars, nearHighway, track, uploadUsed } from './transport.js';
import { BLOCK_MAX, CITYTUNE, FRAMES, QUERY, SC, SITES, buildState, fillBytes, frontOf, generate } from './generator.js';
import { packed } from './citycache.js';
import { FOCUS, LANDMARKS, LANDMARK_LABELS } from './api.js';
import { initNav, layerCards } from './nav.js';
import { practicing } from './onboard.js';
import { clicked } from './pick.js';
import { DAY, FOG_HOLD, tick } from './daylight.js';
import { movePeople } from './people.js';
import { moveBoats } from './boats.js';
import './groundmap.js';
import { READY } from './landjob.js';
import { RELIEF, softAt } from './relief.js';

// ---------- layers: a horizontal slice through the city ----------

// The all layer clips above the tallest tower. A pack layer, such as New Angeles' undercity, lives in its own module.
// It exports group, labels and build(), loads on first use and builds once.

const PACK_LAYERS = SETTING.layers ?? {}, LAYER_MODS = {}, SKY = scene.background;
const FOG0 = FOG.clone();
export const LAYERS = { all: SETTING.scale.layerTop,
  ...Object.fromEntries(Object.entries(PACK_LAYERS).map(([k, l]) => [k, l.clip])) };
export const clipPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 1e5);
export let layer = 'all', clipTop = LAYERS.all, cutOpen = false;
let shownPlace = null;

// A pack layer's module loads and builds on first use. Layers that share a module share its build.
// The first build waits one frame, so the button shows its busy state while it runs.

export async function loadLayer(name) {
  const L = PACK_LAYERS[name];
  if (!L || LAYER_MODS[name]?.group.children.length) return LAYER_MODS[name];
  document.body.classList.add('busy');
  await new Promise(r => setTimeout(r, 50));
  const mod = LAYER_MODS[name] ??= await import(inPack(L.module));
  mod.build();
  document.body.classList.remove('busy');
  layerCards(name, mod);
  return mod;
}
export function setLayer(name) {
  const L = PACK_LAYERS[name];
  if (L && !LAYER_MODS[name]?.group.children.length) return loadLayer(name).then(() => setLayer(name));

  // A card on another level closes quietly: a dungeon place's card, or any card when the view goes underground.

  if (shownPlace && (shownPlace.layer ?? 'all') !== name && (shownPlace.layer || L?.underground)) hideCard();
  layer = name;
  for (const m of SURFACE) m.visible = !L;
  redrawShadows();

  // Several layers may share one module, each with its own clip, such as the levels of a dungeon.

  for (const mod of new Set(Object.values(LAYER_MODS))) {
    mod.group.visible = mod === LAYER_MODS[name];
    for (const el of mod.labels) el.obj.visible = mod === LAYER_MODS[name];
  }
  U.uMistBase.value = L?.mistBase ?? 0;
  scene.background = L?.background != null ? new THREE.Color(L.background) : SKY;
  FOG_HOLD.color = L?.underground && L.background != null ? new THREE.Color(L.background) : null;
  FOG.copy(FOG_HOLD.color ?? FOG0); scene.fog.color.copy(FOG);
  if (DAY) DAY.lit = null;
  document.body.classList.toggle('underground', !!L?.underground);
  for (const b of document.querySelectorAll('[data-layer]')) b.classList.toggle('on', b.dataset.layer === name);
}
for (const b of document.querySelectorAll('[data-layer]')) b.onclick = () => setLayer(b.dataset.layer);
if (LAYERS[QUERY.get('layer')] !== undefined) { setLayer(QUERY.get('layer')); clipTop = LAYERS[QUERY.get('layer')]; }

// ---------- labels, pins, card ----------


export const QUARTER_LABELS = [];
const LABEL = SETTING.scale.labels;
for (const q of CITY.quarters ?? []) {
  const c = centroidOf(q.poly);
  QUARTER_LABELS.push(label(q.name, 'district quarter', new THREE.Vector3(c[0], LABEL.quarterY, c[1])));
}
export const DISTRICT_LABELS = new Map();
for (const d of CITY.districts) {
  const c = d.poly.reduce((a, [x, z]) => [a[0] + x / d.poly.length, a[1] + z / d.poly.length], [0, 0]);
  DISTRICT_LABELS.set(d.id, label(d.name.replace(/\s+District$/i, ''), 'district', new THREE.Vector3(c[0], LABEL.districtY, c[1])));
}

// A pin holds a campaign place and its label. It draws nothing; the label marks the place.

export const pins = [];
for (const p of [...PLACES, CENTRE_PLACE].filter(p => p?.top)) {
  const pin = new THREE.Object3D();
  pin.userData = { place: p, base: p.top.y + (p === CENTRE_PLACE ? SETTING.centre.pinLift : LABEL.pinLift) };
  pin.position.copy(p.top);
  pin.position.y += p.ground ?? 0;
  pins.push(pin);
  const el = label(p.title, 'place', new THREE.Vector3(p.top.x, pin.userData.base + 6, p.top.z), p.color);
  el.place = p;
  pin.userData.label = el;
}

export const card = document.getElementById('card');

// Minimizing keeps only the title, so the map stays clear on a phone. A new selection opens the card in full.

const cMin = document.getElementById('cMin');
cMin.onclick = () => { cMin.textContent = card.classList.toggle('min') ? '+' : '–'; cMin.ariaLabel = card.classList.contains('min') ? 'Expand card' : 'Minimize card'; };
document.getElementById('close').onclick = () => {
  card.style.display = 'none';
  shownPlace = null;
  rideFocus(null);
  if (home && !riding()) flyCam(home.t, home.c);
  home = null;
};

// The maglev panel and the audio tour's player hold the card's corner, so the card docks to the one that shows.

const players = ['ride', 'atour'].map(id => document.getElementById(id));
function dock() {
  const p = players.find(el => el.offsetHeight), b = p?.getBoundingClientRect();
  card.classList.toggle('docked', !!p);
  if (p) { card.style.setProperty('--up', `${innerHeight - b.top}px`); card.style.setProperty('--in', `${innerWidth - b.left}px`); }
}
const docking = new ResizeObserver(dock);
players.forEach(el => docking.observe(el));
addEventListener('resize', dock);

// A tour that takes the camera closes the card quietly, without the flight back.

export function hideCard() {
  card.style.display = 'none';
  shownPlace = home = null;
}
// The spike runs from the repo root locally and as /map/ next to the built site.

export const LOCAL = location.pathname.includes('/spikes/');
if (STANDALONE) document.getElementById('back').hidden = true;
else if (LOCAL) document.getElementById('back').href = 'http://localhost:1313/';

// A selected place fills the view from its street side. Closing the card flies back to the view before.

let home = null;

// True when a building stands on the line from the camera spot to within r of the target.

const sight = new THREE.Raycaster(), seen = new THREE.Vector3();
export function blocked(at, dir, dist, r) {
  sight.set(seen.copy(at).addScaledVector(dir, dist), dir.clone().negate());
  sight.far = dist - r;
  const walls = new Set(Object.values(SHAPES).map(s => s.material));
  const solid = TILES.filter(t => !t.detail && walls.has(t.mesh.material)).map(t => t.mesh);
  if (merged) solid.push(merged);
  return sight.intersectObjects(solid, false).length > 0;
}
// The card camera aims at the middle of the place, so the orbit turns about it. face, a world direction from the
// place toward the camera, overrides the place's own front.

export function viewPlace(p, dur, face) {
  const h = p.top.y, f = p.frame, g = p.ground ?? 0;
  if (!f) return flyTo(new THREE.Vector3(p.top.x, g + h * .5, p.top.z), THREE.MathUtils.clamp(h * 2.6, 150, 1600), null, dur);
  const half = Math.min(camera.fov, 2 * THREE.MathUtils.radToDeg(Math.atan(Math.tan(camera.fov * Math.PI / 360) * (camera.aspect || 1)))) * Math.PI / 360;
  const cap = f.face ? 400 : 120, r = Math.max(Math.hypot(Math.min(f.w, cap), Math.min(f.d, cap)) / 2, h * .6);
  const { x, z } = f.face ? { x: f.face[0], z: f.face[1] } : PLACES.includes(p) ? { x: 0, z: 1 } : frontOf(f), dir = new THREE.Vector3(x * f.c + z * f.s, .75, -x * f.s + z * f.c).normalize();
  const dist = THREE.MathUtils.clamp(r / Math.sin(half) * 1.1, 60, 1600), at = new THREE.Vector3(f.cx, g + h * .5, f.cz);

  // A tower between the camera and the place tilts the view steeper, up to almost top-down.

  if (face) dir.copy(face).normalize();
  const flat = new THREE.Vector2(dir.x, dir.z).normalize();
  for (const up of face ? [] : [.75, 1.5, 3, 8]) {
    dir.set(flat.x, up, flat.y).normalize();
    if (!blocked(at, dir, dist, r)) break;
  }

  flyTo(at, dist, dir, dur);
}
function cardPicture(p) {
  const img = document.getElementById('cImg');
  img.hidden = !p.img || !SITE;
  if (!img.hidden) { img.onerror = () => { img.hidden = true; }; img.src = `${LOCAL ? '/public/' : '../'}${p.img}`; }
}

// The site index brings the pictures, sometimes after a ?focus= link has opened the card.

export const refreshPicture = () => { if (shownPlace) cardPicture(shownPlace); };

export function select(p) {

  // A dungeon place opens on its own level. Any other card opens in the town when the view is underground.
  // A card that changes the level keeps no view to fly back to, so closing it stays on the new level.

  const want = p.layer ?? (PACK_LAYERS[layer]?.underground ? 'all' : layer), jump = want !== layer;
  if (jump) setLayer(want);
  if (card.style.display !== 'block' && !riding()) home = jump ? null : { t: controls.target.clone(), c: camera.position.clone() };

  // Campaign places carry a slug, a page and, from the site index, a picture cut to the card. District and
  // landmark cards may have neither, can hold several paragraphs, and bring their own camera move.

  const link = document.getElementById('cLink');
  cardPicture(p);
  document.getElementById('cDist').textContent = (p.district ?? '').replace(/\s+District$/i, '');
  document.getElementById('cTitle').textContent = p.title;
  document.getElementById('cType').textContent = p.type ?? '';
  const sum = document.getElementById('cSum');
  sum.replaceChildren(...[p.summary ?? ''].flat().map(t => Object.assign(document.createElement('p'), { textContent: t })));
  const href = p.link ?? (p.slug && SITE && `${LOCAL ? 'http://localhost:1313/locations/' : '../locations/'}${p.slug}/`);
  link.hidden = !href;
  if (href) link.href = href;
  card.classList.remove('min'); cMin.textContent = '–';
  card.style.display = 'block';
  dock();
  card.querySelector('.body').scrollTop = 0;
  shownPlace = p;

  // On the train the camera stays aboard and turns to follow the place.

  if (riding()) rideFocus(p);
  else if (p.view) p.view(); else viewPlace(p);

  // The orbit locks on where the card's camera lands. A place or landmark also thins out what stands in front,
  // on the map and on the train.

  lockAt = riding() ? null : (fly?.toT ?? controls.target).clone();
  fadeOn = !!p.top;
  if (fadeOn) focusOn(p);
}
let lockAt = null, fadeOn = false, tourFocus = false;

// The fade box wraps a place's lot up to its top, or the pack's box round the centre. A place without a lot gets
// a 20 m box.

function focusOn(p) {
  const F = U.uFocus.value, B = U.uFocusB.value, K = U.uFocusK.value, C = SETTING.centre.fade;
  if (p === 'centre') { F.set(CENTRE.x, C.y, CENTRE.y, C.edge); B.set(...C.half); K.x = 1; K.y = 0; return; }
  const f = p.frame, h = Math.max(p.top.y, 10);
  F.set(f?.cx ?? p.top.x, (p.ground ?? 0) + h / 2, f?.cz ?? p.top.z, 12);
  B.set(f ? Math.min(f.w, BLOCK_MAX) / 2 - 2 : 10, h / 2, f ? Math.min(f.d, BLOCK_MAX) / 2 - 2 : 10);
  K.x = f?.c ?? 1; K.y = f?.s ?? 0;
}

// An audio tour names the subject of each shot: a place, 'centre' or null.

export function tourFade(s) {
  tourFocus = !!s;
  if (s) focusOn(s);
}

// The compass needle points to map north, world -z. A click turns the view north up about the same target.

const needle = document.getElementById('needle'), UP_Y = new THREE.Vector3(0, 1, 0);
let spin = null, needleDeg = null;
document.getElementById('compass').onclick = () => {
  const o = camera.position.clone().sub(controls.target);
  spin = { t: 0, turn: -Math.atan2(o.x, o.z) };
};
function turnCompass(dt) {
  if (spin) {
    const e = x => 1 - (1 - x) ** 3, t = Math.min(1, spin.t + dt / .8);
    camera.position.sub(controls.target).applyAxisAngle(UP_Y, spin.turn * (e(t) - e(spin.t))).add(controls.target);
    spin.t = t;
    if (t >= 1) spin = null;
  }
  const deg = Math.round(THREE.MathUtils.radToDeg(Math.atan2(camera.position.x - controls.target.x, camera.position.z - controls.target.z)));
  if (deg !== needleDeg) needle.setAttribute('transform', `rotate(${needleDeg = deg} 22 22)`);
}

export let fly = null;
export const flying = () => !!fly;
const flyCam = (toT, toC, dur = 1.2) => { fly = { t: 0, dur, fromT: controls.target.clone(), toT, fromC: camera.position.clone(), toC }; };
export function flyTo(target, dist = 150, dir = null, dur = 1.2) {
  if (!dir) { dir = camera.position.clone().sub(controls.target).normalize(); dir.y = Math.max(dir.y, .55); dir.normalize(); }
  flyCam(target.clone(), target.clone().addScaledVector(dir, dist), dur);
}

// A ?focus= link starts near its subject (api.js), and nav.js opens the card once the texts are in.

if (FOCUS) { controls.target.set(...FOCUS.look); camera.position.set(...FOCUS.eye); camera.lookAt(controls.target); }

// An audio tour sets STEER.tour while one of its moves places the camera.

export const STEER = { tour: false };

// ?view=x,y,z,tx,ty,tz opens the map at a camera pose, as Copy values writes it (pos, then target). The pose
// holds as given, below ground too, until the user drags or zooms.

const VIEW = QUERY.get('view')?.split(',').map(Number);
let held = VIEW?.length === 6 && VIEW.every(Number.isFinite);
export const releaseView = () => { held = false; };
if (held) { camera.position.set(...VIEW.slice(0, 3)); controls.target.set(...VIEW.slice(3)); camera.lookAt(controls.target); }

window.spike = { setLayer, look: (x, y, z, d = 60) => { controls.target.set(x, y, z); camera.position.set(x - d * .5, y + d * .8, z + d * .6); controls.update(); }, H, generate, renderer, composer, TILES: () => TILES, untile, getSites: () => SITES, scene, CITY, density, styleAt, STYLES, getMerged: () => merged, TALLY, ARCHETYPES, SHAPES, select, PLACES, CENTRE_PLACE, camera, controls, track, FRAMES, nearHighway, CENTRE, CENTRE_R, SETTING, fillBytes,
  // The build's state as the city cache stores it (meta JSON and packed arrays), so a check can compare two loads.
  cityState: () => packed(buildState()) };

export const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
export let down = null;
// A second finger turns the touch into a gesture, so lifting it never selects.

// Touching the map stops a flight, so gestures never fight it.

renderer.domElement.addEventListener('pointerdown', e => { down = e.isPrimary ? [e.clientX, e.clientY] : null; fly = spin = null; held = false; });
renderer.domElement.addEventListener('wheel', () => { fly = null; held = false; }, { passive: true });

// Labels thin out where they would crowd. Every sixth frame each label is projected to the screen and accepted in
// priority order: the open card's place, district names, quarters, campaign places, then landmarks, nearest first.
// A label whose box overlaps an accepted one fades out. Places and landmarks also fade beyond their range, so
// they appear as the camera comes closer.

let declutterTick = 0;
const labelCam = new THREE.Matrix4();
const PLACE_RANGE = LABEL.place, MARK_RANGE = LABEL.landmark, _lp = new THREE.Vector3();
const RIDE_RANGE = { place: 1400, landmark: 1400, quarter: 1400, ...LABEL.ride };
// A label's width is read once, because each read after a class change forces a layout. Fonts that finish
// loading later change the widths, so they are read again then.

let widthGen = 0;
document.fonts?.ready.then(() => { widthGen++; });
function declutter() {
  const cands = [], W = innerWidth, Hgt = innerHeight;
  const add = (el, rank, range) => {
    if (!el || el.classList.contains('off') || !el.obj.visible) return;
    const d = el.obj.position.distanceTo(camera.position);
    _lp.copy(el.obj.position).project(camera);
    if (d > range || _lp.z > 1) { el.classList.add('faded'); return; }
    cands.push({ el, rank: el.place && el.place === shownPlace ? -1 : rank, d, x: (_lp.x + 1) / 2 * W, y: (1 - _lp.y) / 2 * Hgt });
  };
  // On a ride only labels near the line show, and district names hide.

  const R = riding() ? RIDE_RANGE : null;
  if (spotTimer) add(spot, -1, Infinity);
  for (const el of DISTRICT_LABELS.values()) add(el, 0, R ? -1 : Infinity);
  for (const el of QUARTER_LABELS) add(el, 1, R?.quarter ?? LABEL.quarter);
  for (const pin of pins) add(pin.userData.label, 2, R?.place ?? PLACE_RANGE);
  for (const el of LANDMARK_LABELS) add(el, 3, R?.landmark ?? MARK_RANGE);
  cands.sort((a, b) => a.rank - b.rank || a.d - b.d);
  const taken = [];
  for (const c of cands) {
    if (c.el.__g !== widthGen || !c.el.__w) { c.el.__w = c.el.offsetWidth; c.el.__g = widthGen; }
    const w = c.el.__w || 90, h = 16;
    const box = [c.x - w / 2 - 4, c.y - h / 2 - 3, c.x + w / 2 + 4, c.y + h / 2 + 3];
    const clear = c.rank < 0 || !taken.some(t => box[0] < t[2] && box[2] > t[0] && box[1] < t[3] && box[3] > t[1]);
    c.el.classList.toggle('faded', !clear);
    if (clear) taken.push(box);
  }
}

// Labels let pointers and wheel through to the map, so they never block a gesture. A tap selects the label under it, or
// the nearest one within REACH pixels.

const REACH = 10;
const labelAt = (x, y) => {
  if (document.body.classList.contains('editing')) return null;
  let best = null, least = REACH;
  for (const el of labels.domElement.querySelectorAll('.place, .link')) {
    if (el.classList.contains('faded') || !el.place) continue;
    const r = el.getBoundingClientRect(), d = Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom));
    if (r.width && d < least) { best = el; least = d; }
  }
  return best;
};

// A click on the city itself answers too. A landmark or a campaign place opens its card, and any other building or
// street shows its neighborhood's name for two seconds, 20 px over the pointer and clear of the screen's sides.

const spot = label('', 'district quarter spot faded', new THREE.Vector3());
let spotTimer = 0;
function showName(text, at) {
  const px = 2 * Math.tan(camera.fov * Math.PI / 360) * at.distanceTo(camera.position) / innerHeight;
  spot.textContent = text; spot.__w = 0; spot.style.display = '';
  const half = spot.offsetWidth / 2 + 8, x = (at.clone().project(camera).x + 1) / 2 * innerWidth;
  const shift = Math.max(half - x, Math.min(0, innerWidth - half - x));
  spot.obj.position.set(shift * px, 20 * px, 0).applyQuaternion(camera.quaternion).add(at);
  spot.classList.remove('faded');
  clearTimeout(spotTimer);
  spotTimer = setTimeout(() => { spotTimer = 0; spot.classList.add('faded'); }, 2000);
}
renderer.domElement.addEventListener('pointerup', async e => {
  if (!down || OFFWORLD.active || practicing() || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
  const x = e.clientX, y = e.clientY, el = labelAt(x, y);
  if (el) return select(el.place);
  ptr.set(x / innerWidth * 2 - 1, -y / innerHeight * 2 + 1);
  ray.setFromCamera(ptr, camera);
  if (riding() || layer !== 'all' || document.body.classList.contains('editing')) {
    const hit = ray.intersectObjects([centre, decor], true).find(h => h.object.userData.place);
    return hit && select(hit.object.userData.place);
  }
  if (e.button) return;

  // A new press drops the answer still on its way. The building of the open card stays as the visitor turned it, and a
  // minimized card opens again.

  const press = down, { place, name, at } = await clicked(ray, x, y);
  if (down !== press) return;
  if (!place) { if (name) showName(name, at); } else if (place.title !== shownPlace?.title) select(place);
  else if (card.classList.contains('min')) cMin.click();
});

export const blendInput = document.getElementById('blend');
blendInput.oninput = () => {
  U.uBlend.value = +blendInput.value;
  document.getElementById('bv').textContent = blendInput.value;
  generate(U.uBlend.value);
};

// ---------- tuning panel (temporary) ----------

// A row is [key, name, min, max, step, default, info, apply, rebuild]. Groups show as tabs. A row with rebuild set
// rebuilds the city when its slider is released. The i pill shows the row's info, and the search box finds rows
// in every group.

const T = SETTING.look.tune, BOOST = SETTING.centre.boost;
export const TUNE = {
  Light: [
    ['exposure', 'Exposure', .3, 2.5, .05, T.exposure, 'Brightness of the whole image.', v => { renderer.toneMappingExposure = v; }],
    ['sky', 'Sky light', 0, 4, .1, T.sky, 'Soft light from the sky on every surface.', v => { hemi.intensity = v; }],
    ['moon', 'Moonlight', 0, 3, .1, T.moon, 'Light from one direction. It shades the sides of buildings.', v => { moon.intensity = v; }],
    ['windows', 'Window light', 0, 3, .05, T.windows, 'Brightness of lit windows.', v => { U.uWin.value = v; }],
    ['sparkle', 'Far window sparkle', 0, 1, 1, T.sparkle ?? 1, '1 keeps far windows as lit points. 0 fades them into an even glow.', v => { U.uSparkle.value = v; }],
    ['edges', 'Tower edge glow', 0, 3, .05, T.edges, 'Glow along tower edges and roof lines.', v => { U.uEdge.value = v; }],
    ['neon', 'Neon signs', 0, 3, .05, T.neon, 'Brightness of neon signs.', v => { signs.material.color.setScalar(v); }],
    ['glows', 'Street and roof lights', 0, 3, .05, T.glows, 'Brightness of street lamps and roof lights.', v => { glows.material.color.setScalar(v); }],
    ['pools', 'Light pools on the ground', 0, 3, .05, T.pools, 'Brightness of the light that lamps throw on the ground.', v => { pools.material.color.setScalar(v); }],
    ['bloomStrength', 'Bloom strength', 0, 2, .05, T.bloomStrength, 'How strongly bright lights bleed into a glow.', v => { bloom.strength = v; }],
    ['bloomThreshold', 'Bloom threshold', .2, 2, .05, T.bloomThreshold, 'How bright a pixel must be before it glows. Lower makes more of the city glow.', v => { bloom.threshold = v; }],
    ['bloomRadius', 'Bloom radius', 0, 1, .05, T.bloomRadius, 'How far the glow spreads.', v => { bloom.radius = v; }],
    ['steadyBloom', 'Steady bloom', 0, 1, 1, T.steadyBloom ?? 1, '1 samples each bloom pixel nine times, so thin lights glow evenly as the camera moves.', v => { STEADY.value = v; }],
    ['wideStrips', 'Wide light strips', 0, 1, 1, T.wideStrips ?? 1, '1 widens thin light strips across the screen, up to 2.5 times, and dims them to match, so they break into fewer dashes.', v => { GLOW_U.uWide.value = v; }],
  ],
  Air: [
    ['fogNear', 'Fog start (m)', 0, 3000, 50, T.fogNear, 'Distance from the camera where the fog begins.', v => { FOG_BASE.near = v; }],
    ['fogFar', 'Fog end (m)', 500, 9000, 100, T.fogFar, 'Distance where the fog hides everything.', v => { FOG_BASE.far = v; }],
    ['mist', 'Street mist', 0, 1.5, .02, T.mist, 'Thickness of the mist that lies in the streets.', v => { U.uMist.value = v; }],
    ['mistBase', 'Mist height (m)', -20, 60, 1, T.mistBase, 'Height of the top of the street mist.', v => { U.uMistBase.value = v; }],
  ],

  // A traffic slider shows only when the setting has that traffic. The pack's tune may set cars and speed.

  Traffic: [
    ['cars', 'Street cars', 0, 1, .02, T.cars ?? 1, 'Share of street car slots that have a car.', v => { TRAFFIC.ground = v; }],
    SETTING.transport.hover && ['hover', 'Hovercars', 0, 1, .02, 1, 'Share of hovercar slots that have a car.', v => { TRAFFIC.hover = v; }],
    CITY.highways?.length && ['highway', 'Highway traffic', 0, 1, .02, 1, 'Share of highway slots that have a car.', v => { TRAFFIC.highway = v; }],
    ['speed', 'Traffic speed', 0, 3, .05, T.speed ?? 0.3, 'Speed of all traffic.', v => { TRAFFIC.speed = v; }],
  ].filter(Boolean),

  // A pack with a clock gets the hour and the length of a day. Under the clock, the hour sets the Light rows it
  // covers whenever it moves.

  ...DAY && { Time: [
    ['hour', 'Time of day', 0, 23.75, .25, DAY.hour, 'The hour. Sun, moon, sky, shadows, windows and lanterns follow it.', v => { DAY.hour = v; }],
    ['cycle', 'Day length (min)', 0, 60, 1, DAY.cycle, 'Minutes for a whole day. At 0 the clock stands still.', v => { DAY.cycle = v; }],
  ] },

  // Skyline and Lots rows change how the city builds.

  Skyline: [
    CORES.length && ['cores', 'Skyline clusters', 0, 2.5, .05, DENSITY.cores, 'Scales the peaks of the density cores. Higher grows taller, denser clusters with low ground between them. At 0 only the noise remains.', v => { DENSITY.cores = v; }, true],
    ['grain', 'Tall next to low', 0, 4, .1, DENSITY.grain, 'Widens the fine 70 m noise in the density field. Higher puts tall and low lots side by side more often.', v => { DENSITY.grain = v; }, true],
    ['skew', 'Height skew', .6, 3, .05, CITYTUNE.skew, 'Shapes the heights of one-building lots. Higher keeps most of them low and makes the tall ones rarer. Lower evens them out.', v => { CITYTUNE.skew = v; }, true],
    ['needles', 'Needle towers', 0, .2, .005, CITYTUNE.needles, 'The share of lots in every district that grow one slim tower, whatever the district\'s own heights. Odd tower shapes apply to them too.', v => { CITYTUNE.needles = v; }, true],
    ['needleTop', 'Needle height (m)', 80, 800, 10, CITYTUNE.needleTop, 'The tallest a needle grows. Each needle stands 35% to 100% of this, and most stay in the lower half. Building height and the centre lift do not change it.', v => { CITYTUNE.needleTop = v; }, true],
    ['tallInfill', 'Infill towers from (m)', 15, 80, 1, SC.tallInfill, 'A one-building small lot taller than this becomes a tower. Its height still follows the district, so low districts only get towers of about 50 m.', v => { SC.tallInfill = v; }, true],
    ['shapes', 'Odd tower shapes', 0, 5, .1, CITYTUNE.shapes, 'Scales the odds of the special tower shapes (ziggurat, split, launch, kowloon and screens) against the plain stacked tower. Only generic towers take them, which is mostly Rutherford and the needles.',
      v => { for (const k in ARCH_BASE) if (k !== 'grammar') ARCH_WEIGHTS[k] = ARCH_BASE[k].map(w => w * v); }, true],
    BOOST.k && ['boost', 'Lift near the centre', 0, 3, .05, BOOST.k, 'Raises buildings close to the centre. The lift fades with distance.', v => { BOOST.k = v; }, true],
    BOOST.k && ['boostReach', 'Lift reach (m)', 100, 3000, 50, BOOST.r, 'How far the centre lift reaches. At this distance the lift falls to about a third.', v => { BOOST.r = v; }, true],
  ].filter(Boolean),
  Lots: [
    ['smallLot', 'Small lot width (m)', 8, 30, 1, SC.smallLot, 'Lots narrower than this take a small kit or one building. Wider lots take a full kit from the district tiers.', v => { SC.smallLot = v; }, true],
    ['small', 'Small kit share', 0, 1.5, .05, CITYTUNE.small, 'Scales the share of small lots that take their district\'s small kits. The rest get one plain building.', v => { CITYTUNE.small = v; }, true],
  ],
};

// The pack's city dials go first in their group, Lots unless the row names another. Each sets CITYTUNE[key].

for (const [key, name, min, max, step, def, info = '', group = 'Lots'] of [...SETTING.kits.cityTune].reverse()) {
  (TUNE[group] ??= []).unshift([key, name, min, max, step, def, info, v => { CITYTUNE[key] = v; }, true]);
}
export const TUNE_KEY = `${SETTING.storage}-map-tune`;
export let saved = {};
try { saved = JSON.parse(localStorage.getItem(TUNE_KEY)) || {}; } catch {}

// ?time= and ?cycle= win over a stored hour and day length.

if (DAY && /[?&](time|cycle)=/.test(location.search)) { delete saved.hour; delete saved.cycle; }
export const tuned = {};
export const sliders = document.getElementById('sliders'), tabs = document.getElementById('ttabs');
export const resets = [];
export const rebuild = () => generate(U.uBlend.value);

// Only changed values are stored, so a new default reaches every browser.

const DEFS = {};
const store = () => {
  const changed = Object.fromEntries(Object.entries(tuned).filter(([k, v]) => v !== DEFS[k]));
  try { localStorage.setItem(TUNE_KEY, JSON.stringify(changed)); } catch {}
};

// The search box sits above the tabs. The info bubble floats over the page next to its pill.

const find = Object.assign(document.createElement('input'), { type: 'search', id: 'tfind', placeholder: 'Find a setting' });
const bubble = Object.assign(document.createElement('div'), { id: 'tinfo', role: 'tooltip', hidden: true });
tabs.before(find);
document.body.appendChild(bubble);
const showInfo = (pill, text) => {
  bubble.textContent = text;
  bubble.hidden = false;
  const b = pill.getBoundingClientRect(), h = bubble.offsetHeight;
  bubble.style.left = `${Math.max(8, Math.min(b.left - 12, innerWidth - bubble.offsetWidth - 8))}px`;
  bubble.style.top = `${b.bottom + 6 + h < innerHeight ? b.bottom + 6 : b.top - 6 - h}px`;
};
addEventListener('pointerdown', e => { if (!e.target.closest?.('#tune .i')) bubble.hidden = true; });

let open;
const show = box => {
  open = box;
  for (const b of tabs.children) b.classList.toggle('on', b.box === box);
  for (const g of sliders.children) g.hidden = g !== box;
};
find.oninput = () => {
  const q = find.value.trim().toLowerCase();
  sliders.classList.toggle('finding', !!q);
  for (const el of sliders.querySelectorAll('.slider')) el.hidden = !!q && !el.dataset.find.includes(q);
  if (!q) return show(open);
  for (const g of sliders.children) g.hidden = !g.querySelector('.slider:not([hidden])');
};

// Adds a tab of sliders. A part of the map that loads later, such as the Castle, adds its own tab when it is built.

export function tuneGroup(group, rows) {
  const box = document.createElement('div'), tab = document.createElement('button');
  box.className = 'group';
  box.hidden = !!open;
  box.innerHTML = `<h4>${group}</h4>`;
  tab.textContent = group;
  tab.box = box;
  tab.onclick = () => {
    if (find.value) { find.value = ''; find.oninput(); }
    show(box);
  };
  tabs.appendChild(tab);
  sliders.appendChild(box);

  // A changed row shows a reset arrow, and its tab counts the changed rows.

  const count = () => { tab.dataset.n = box.querySelectorAll('.changed').length; };
  for (const [key, name, min, max, step, def, info, apply, regen] of rows) {
    const el = document.createElement('div');
    el.className = 'slider';
    el.dataset.find = `${name} ${info}`.toLowerCase();
    el.innerHTML = `<span>${name}</span><button class="i" aria-label="About ${name}">i</button><button class="undo" title="Back to ${def}">↺</button>`
      + `<output></output><input type="range" min="${min}" max="${max}" step="${step}" aria-label="${name}">`;
    const input = el.querySelector('input'), out = el.querySelector('output'), pill = el.querySelector('.i');
    const text = `${info} Range ${min} to ${max}, default ${def}.${regen ? ' The city rebuilds when you release the slider.' : ''}`;
    const set = v => {
      tuned[key] = v; input.value = v; out.textContent = v; apply(v);
      el.classList.toggle('changed', v !== def);
      count();
    };
    input.oninput = () => {
      if (regen) out.textContent = input.value;
      else set(+input.value);
    };
    input.onchange = () => {
      set(+input.value);
      if (regen) rebuild();
      store();
    };
    el.querySelector('.undo').onclick = () => {
      set(def);
      if (regen) rebuild();
      store();
    };
    pill.onpointerenter = () => showInfo(pill, text);
    pill.onpointerleave = e => { if (e.pointerType === 'mouse') bubble.hidden = true; };
    pill.onclick = () => showInfo(pill, text);
    DEFS[key] = def;
    resets.push(() => set(def));
    set(saved[key] ?? def);
    box.appendChild(el);
  }
  if (group === 'Air') {
    const fogInput = document.createElement('label');
    fogInput.className = 'slider';
    fogInput.dataset.find = 'fog and sky colour';
    fogInput.innerHTML = '<span>Fog and sky colour</span><input type="color" value="#' + FOG.getHexString() + '">';
    fogInput.querySelector('input').oninput = e => { FOG.set(e.target.value); scene.fog.color.copy(FOG); };
    box.appendChild(fogInput);
  }
  if (rows.some(row => row[8])) box.insertAdjacentHTML('beforeend', '<div class="note">The city rebuilds when you release a slider.</div>');
  return box;
}
for (const [group, rows] of Object.entries(TUNE)) tuneGroup(group, rows);
show(tabs.firstChild.box);

// A pack with a clock also shows the hour in a slider above Smooth edges. It drives the Time tab's slider, so the
// two stay in step and the hour is stored like any tuned value. A running clock moves both twice a second.

const hourInput = sliders.querySelector('input[aria-label="Time of day"]');
if (hourInput) {
  document.body.insertAdjacentHTML('beforeend', '<label id="clock" title="Time of day"><button class="play" type="button"></button>'
    + '<output></output><input type="range" min="0" max="23.75" step=".25" aria-label="Hour"></label>');
  const clock = document.querySelector('#clock input'), clockText = document.querySelector('#clock output');
  const play = document.querySelector('#clock .play'), run = DAY.cycle || 4;
  const show = () => {
    const text = `${Math.floor(DAY.hour)}:${String(Math.floor(DAY.hour % 1 * 60)).padStart(2, '0')}`;
    clock.value = hourInput.value = DAY.hour;
    clockText.textContent = hourInput.previousElementSibling.textContent = text;
    play.textContent = DAY.cycle ? '❚❚' : '▶';
    play.setAttribute('aria-label', DAY.cycle ? 'Stop the day' : 'Run the day');
  };

  // The button runs the day, four minutes a day unless the pack's cycle says otherwise, or stops it.

  play.onclick = () => { DAY.cycle = DAY.cycle ? 0 : run; show(); };
  clock.oninput = () => { hourInput.value = clock.value; hourInput.oninput(); show(); };
  clock.onchange = () => hourInput.onchange();
  hourInput.addEventListener('input', show);
  show();
  setInterval(() => { if (DAY.cycle) show(); }, 500);
}
if (Object.values(TUNE).flat().some(([k, , , , , def, , , regen]) => regen && (saved[k] ?? def) !== def)) rebuild();
document.getElementById('treset').onclick = () => {
  resets.forEach(f => f());
  saved = {};
  rebuild();
  try { localStorage.removeItem(TUNE_KEY); } catch {}
};

// Copy values also copies the camera view, so a bug report can name the exact spot.

document.getElementById('tcopy').onclick = () => {
  const v = a => a.toArray().map(n => Math.round(n * 10) / 10);
  const view = { pos: v(camera.position), target: v(controls.target), quality: QUALITY.level, size: [innerWidth, innerHeight], dpr: renderer.getPixelRatio() };
  navigator.clipboard.writeText(JSON.stringify({ ...tuned, fog: '#' + FOG.getHexString(), view }));
};

const fit = () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight); labels.setSize(innerWidth, innerHeight);
  labelCam.identity(); S.owed = true;
  if (OPT.budget || QUALITY.ss > 1) applyQuality(QUALITY.level);
};
addEventListener('resize', fit);

// A phone turned while the map loads has another size by now.

if (renderer.domElement.clientWidth !== innerWidth || renderer.domElement.clientHeight !== innerHeight) fit();

// ---------- loop ----------

export const clock = new THREE.Clock();
export const _p = new THREE.Vector3(), _t = new THREE.Vector3();
export const waving = [];
decor.traverse(m => { if (m.userData.wave) waving.push(m); });
const fpsEl = document.getElementById('fps');

// SHOTS holds callbacks that read the canvas right after a frame is drawn, while it still holds the picture.

export const SHOTS = [];
const shoot = () => { while (SHOTS.length) SHOTS.shift()(renderer.domElement); };

// The tuning panel shows the camera as ?view=x,y,z,tx,ty,tz. The target sits 50 m ahead along the view,
// so the pose holds on a ride too, where the orbit target is not used. A click copies the link.

const tune = document.getElementById('tune'), viewEl = document.getElementById('tview'), _d = new THREE.Vector3();
export const viewText = () => {
  const r = n => Math.round(n * 10) / 10, t = camera.getWorldDirection(_d).multiplyScalar(50).add(camera.position);
  return [...camera.position.toArray(), ...t.toArray()].map(r).join(',');
};
viewEl.onclick = () => { const u = new URL(location.href); u.searchParams.set('view', viewText()); navigator.clipboard.writeText(u.href); };

// Auto quality: four slow half-second windows in a row shed a live extra (EXTRAS in render.js) or, with none left,
// step down a level; twelve fast ones step back up, never above the level auto started at. Hidden tabs are
// skipped, because the browser throttles them.

const ORDER = ['low', 'medium', 'high'], START = QUALITY.level;
let slow = 0, fast = 0;
// A trip off the map draws its own scenes, so its frame rate says nothing about the city's. Its level holds still
// until the trip ends, and slow frames there only shed extras. While stops build behind the map, their work slows the
// frames, so auto quality rests and its counts start again after.

let wasOff = false;
function autoQuality(fps) {
  if (OFFWORLD.active !== wasOff) { wasOff = OFFWORLD.active; slow = fast = 0; }
  if (QUALITY.mode !== 'auto' || document.hidden || (OFFWORLD.building && !OFFWORLD.active)) { slow = fast = 0; return; }
  slow = fps < 28 ? slow + 1 : 0;
  fast = fps > 52 && !OFFWORLD.active ? fast + 1 : 0;
  const k = ORDER.indexOf(QUALITY.level);
  if (slow >= 4) {
    slow = 0;
    const extra = EXTRAS.find(x => !x.shed && x.live());
    if (extra) { extra.shed = true; extra.set(false); }
    else if (!OFFWORLD.active && k > 0) applyQuality(ORDER[k - 1]);
  }
  if (fast >= 12 && k < ORDER.indexOf(START)) { applyQuality(ORDER[k + 1]); fast = 0; }
}
let fpsN = 0, fpsT = 0;

// three draws a transparent double-sided mesh twice, back faces then front, and resolves its program both times.
// One pass draws the same pixels when the blend is additive without depth writes, or when the mesh is flat.

const isFlat = g => { g.boundingBox ?? g.computeBoundingBox(); const s = g.boundingBox.getSize(_p); return Math.min(s.x, s.y, s.z) < 1e-4; };
const users = new Map();
scene.traverse(o => { if (o.material?.transparent && o.material.side === THREE.DoubleSide) users.set(o.material, [...users.get(o.material) ?? [], o]); });
for (const [m, os] of users) {
  if ((m.blending === THREE.AdditiveBlending && !m.depthWrite) || os.every(o => isFlat(o.geometry))) m.forceSinglePass = true;
}

// While a card thins the view, opaque built-in meshes off the ground draw with their fadeTwin. The list is taken
// fresh each time, and tiles a city rebuild brings under an open card join it. Twins compile after the first frame, so
// the first card does not stall.

let swapped = null, joined = null;
const thins = ({ material: m }) => m && !Array.isArray(m) && m.visible && !m.transparent && !m.isShaderMaterial && twinOf(m) === m;
const swapIn = o => { swapped.push([o, o.material]); o.material = fadeTwin(o.material); };
function thin(on) {
  if (on && swapped && joined !== TILES) { joined = TILES; for (const { mesh } of TILES) if (thins(mesh)) swapIn(mesh); }
  if (on === !!swapped) return;
  if (!on) { for (const [o, m] of swapped) o.material = m; swapped = null; return; }
  const ground = new Set(), list = [];
  for (const s of SURFACE) s.traverse(o => ground.add(o));
  scene.traverse(o => { if (o.isMesh && !ground.has(o) && thins(o)) list.push(o); });
  swapped = []; joined = TILES;
  list.forEach(swapIn);
}
await Promise.all(READY);
performance.mark('na:compile0');
recheckWarm();
if (oneByOne()) warm(scene).then(() => { performance.mark('na:warm'); return warm(scene, { as: fadeTwin, takes: hasTwin }); }).then(() => performance.mark('na:twins'));
else compileScene();
performance.mark('na:compile1');

// Twins would double the shaders the first frame waits for, so they compile once the map shows, a few at each idle
// moment. One mesh stands for all that share a material and a kind of instancing. A card opened sooner compiles the
// twins it needs itself. With oneByOne() they follow the scene's own programs in the queue.

let twins = oneByOne() ? 1 : 0;
const twinsSoon = () => { twins ||= setTimeout(warmTwins, 1500); };
function hasTwin(o, m) { return o.isMesh && !Array.isArray(o.material) && m.visible && !m.transparent && !m.isShaderMaterial && !SURFACE.includes(o.userData.whole ?? o); }
function warmTwins() {
  const todo = new Map();
  scene.traverse(o => {
    const m = o.material;
    if (o.isMesh && m && !Array.isArray(m) && m.visible && !m.transparent && !m.isShaderMaterial && !SURFACE.includes(o.userData.whole ?? o))
      todo.set(`${m.uuid}|${!!o.isInstancedMesh}|${!!o.instanceColor}`, o);
  });
  const list = [...todo.values()], idle = window.requestIdleCallback ?? (f => setTimeout(() => f({ timeRemaining: () => 8 }), 50));
  const step = d => {
    if (!swapped) do {
      const o = list.pop(), m = o?.material;
      if (!o) return performance.mark('na:twins');
      if (Array.isArray(m) || !o.parent) continue;
      o.material = fadeTwin(m);
      startCompile(o);
      o.material = m;
    } while (list.length && d.timeRemaining() > 6);
    if (list.length) idle(step); else performance.mark('na:twins');
  };
  idle(step);
}

// followLabels moves the readable labels the way CSS2DRenderer does, and hides the ones that leave its depth range.
// A label stays in the list for half a second after it fades, so it moves while it fades out.

const readable = [], _screen = new THREE.Matrix4(), _spot = new THREE.Vector3();
function followLabels() {
  const { width, height } = labels.getSize();
  _screen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  for (const o of readable) {
    _spot.setFromMatrixPosition(o.matrixWorld).applyMatrix4(_screen);
    const inside = Math.abs(_spot.z) <= 1;
    o.element.style.display = inside ? '' : 'none';
    if (inside) o.element.style.transform = `translate(${-100 * o.center.x}%,${-100 * o.center.y}%)translate(${((_spot.x + 1) * width / 2).toFixed(2)}px,${((1 - _spot.y) * height / 2).toFixed(2)}px)`;
  }
}

// While the growing city (rise.js) covers the map, send() hands the graphics card what the next picture needs. A browser
// does the graphics work of a whole page on one thread, so a long call here would stop the growing city. Each call sends
// one piece: about LOT bytes of geometry, or one strip of a large texture, or a few small textures. gather() lists what
// is missing. left says that more may follow.

const LOT = 4e6, STRIP = 2e6, sentShapes = new WeakSet(), sentMaps = new WeakMap(), _view = new THREE.Frustum(), NONE = [], NO_DRAW = { start: 0, count: 0 };
let left = !!globalThis.RISE, shapes = [], maps = [], strips = null, through = null, sending = false;
const buffers = ({ geometry: g, instanceMatrix, instanceColor }) => [...Object.values(g.attributes), g.index, instanceMatrix, instanceColor].map(a => a?.data ?? a).filter(a => a && !sentShapes.has(a));
const unsent = t => t?.isTexture && !t.isRenderTargetTexture && t.version > 0 && sentMaps.get(t) !== t.version && renderer.properties.get(t).__version !== t.version;
const weight = t => { const i = Array.isArray(t.image) ? t.image[0] : t.image; return (i?.width ?? 1) * (i?.height ?? 1) * (i?.depth ?? 1) * 4 * (t.isCubeTexture ? 6 : 1); };

// blind runs draw() while three draws nothing. three still uploads the attributes in view, and see gets each material.
// An index goes up only when its geometry draws, so husk draws nothing with it.

const husk = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false })), indexed = new WeakSet();
function blind(draw, see = () => {}) {
  const real = renderer.renderBufferDirect;
  renderer.renderBufferDirect = (c, s, g, m) => {
    see(m);
    if (!g.index || indexed.has(g.index)) return;
    indexed.add(g.index);
    husk.geometry.index = g.index;
    real(c, s, husk.geometry, husk.material, husk, NO_DRAW);
  };
  composer.renderToScreen = false;
  try { draw(); } finally { renderer.renderBufferDirect = real; composer.renderToScreen = true; renderer.setRenderTarget(null); }
}

// A map is kept as the place that holds it, so one that a build replaces meanwhile is never sent.

function gather() {
  scene.updateMatrixWorld();
  _view.setFromProjectionMatrix(_screen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  scene.traverseVisible(o => { if (o.geometry && o.layers.test(camera.layers) && (o.isSprite || !o.frustumCulled || _view.intersectsObject(o)) && buffers(o).length) shapes.push(o); });
  if (shapes.length) return true;
  const seen = new Set();
  blind(() => composer.render(), m => {
    if (seen.has(m)) return;
    seen.add(m);
    const own = renderer.properties.get(m).uniforms ?? m.uniforms ?? {};
    for (const [at, k] of [...Object.keys(m).map(k => [m, k]), ...Object.values(own).map(u => [u, 'value'])]) {
      const t = at?.[k];
      if (unsent(t) && !seen.has(t)) { seen.add(t); maps.push([at, k]); }
    }
  });
  return maps.length > 0;
}
function send() {
  if (strips) { sendStrip(); return; }
  let bytes = 0;
  if (shapes.length) {
    const part = [];
    while (shapes.length && bytes < LOT) {
      const o = shapes.shift();
      part.push(o);
      for (const a of buffers(o)) { sentShapes.add(a); bytes += a.array?.byteLength ?? 0; }
    }

    // The lot stands in for the whole scene. Children wait for their own lot.

    const all = scene.children, kids = part.map(o => o.children);
    scene.children = part;
    for (const o of part) o.children = NONE;
    try { blind(() => { renderer.setRenderTarget(composer.readBuffer); renderer.render(scene, camera); }); } finally { scene.children = all; part.forEach((o, i) => { o.children = kids[i]; }); }
    return;
  }
  while (maps.length && !strips) {
    const [at, k] = maps[0], t = at[k], size = unsent(t) ? weight(t) : 0;
    if (bytes && bytes + size > STRIP) return;
    maps.shift();
    if (size) { sentMaps.set(t, t.version); startStrips(t); bytes += size; }
  }
}
const resend = () => { shapes = []; maps = []; left = S.owed = true; };

// The pieces go out in tasks of their own, each once the graphics side is through with the last one.

function sendAll() {
  if (sending) return;
  sending = true;
  const more = () => shapes.length || maps.length || strips, step = () => {
    for (const t = performance.now(); more() && performance.now() - t < 6 && inTurn(send););
    if (more()) setTimeout(step, 2); else sending = false;
  };
  step();
}

// stopSending() leaves the rest to three, for a picture that has to show at once.

function stopSending() {
  if (strips) strips.t.needsUpdate = true;
  strips = null; shapes = []; maps = []; sending = false;
}

// A texture over STRIP bytes goes in strips. three makes the texture and sets it up, and startStrips() keeps
// the upload that three asks for. sendStrip() copies one strip into a small canvas and uploads that, because Firefox
// copies the whole canvas in each upload. Bitmaps must be opaque, because the small canvas rounds see-through colors.

function startStrips(t) {
  const gl = renderer.getContext(), { texSubImage2D, generateMipmap } = gl;
  let mips = false;
  gl.texSubImage2D = (...a) => {
    const from = a.at(-1), w = from.width ?? a[4], h = from.height ?? a[5], bytes = from.byteLength ?? w * h * 4;
    if (a[0] !== gl.TEXTURE_2D || t.mipmaps.length || bytes <= STRIP) return texSubImage2D.apply(gl, a);
    const rows = Math.min(h, Math.ceil(STRIP / (bytes / h)));
    strips = { t, from, w, h, rows, y: 0, version: t.version, format: a.at(-3), type: a.at(-2), small: null };
    if (from.byteLength) return;
    const c = document.createElement('canvas');
    c.width = w; c.height = rows;
    strips.small = c.getContext('2d');
    strips.small.globalCompositeOperation = 'copy';
  };
  gl.generateMipmap = kind => { if (strips) mips = true; else generateMipmap.call(gl, kind); };
  try { renderer.initTexture(t); } finally { Object.assign(gl, { texSubImage2D, generateMipmap }); }
  if (strips) Object.assign(strips, { mips, tex: renderer.properties.get(t).__webglTexture });
}
function sendStrip() {
  const gl = renderer.getContext(), { t, tex, from, w, h, rows, small, format, type } = strips, { state } = renderer;

  // A texture that has changed or gone since its first strip stops here. send() finds a changed one again.

  if (t.version !== strips.version || renderer.properties.get(t).__webglTexture !== tex) { strips = null; return; }

  // Firefox fills a new texture with zeros on the processor before its first strip, unless the graphics card cleared it.

  if (!strips.y) {
    const f = gl.createFramebuffer();
    state.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0]);
    state.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(f);
  }
  state.activeTexture(gl.TEXTURE0);
  state.bindTexture(gl.TEXTURE_2D, tex);
  if (strips.y >= h) {
    if (strips.mips) gl.generateMipmap(gl.TEXTURE_2D);
    strips = null;
  } else {

    // The last strip overlaps the one before, so each strip fills the small canvas. WebGL never flips a bitmap.

    const y = Math.min(strips.y, h - rows), flip = t.flipY && !(from instanceof ImageBitmap), row = from.length / h;
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, flip);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, t.premultiplyAlpha);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, t.unpackAlignment);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    small?.drawImage(from, 0, y, w, rows, 0, 0, w, rows);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, flip ? h - y - rows : y, w, rows, format, type, small ? small.canvas : from.subarray(y * row, (y + rows) * row));
    strips.y += rows;
  }
  state.unbindTexture();
}

// firsts() draws with the materials that have not drawn yet, up to the first one that needs a new program, and returns
// whether one did. So the programs only a picture asks for, such as the bloom's, also go out one at a time.

const drew = new WeakMap();
function firsts() {
  const real = renderer.renderBufferDirect, { programs } = renderer.info, n = programs.length, end = performance.now() + 12;
  let more = false;
  renderer.renderBufferDirect = (...a) => {
    const kind = (a[4].isInstancedMesh ? 1 : 0) + (a[4].instanceColor ? 2 : 0), done = drew.get(a[3]) ?? [];
    if (more || done.includes(kind)) return;
    drew.set(a[3], [...done, kind]);
    real(...a);
    more = programs.length !== n || performance.now() > end;
  };
  try { composer.render(); } finally { renderer.renderBufferDirect = real; }
  return more;
}

// The growing city asks for all that is still missing before it lets the map through.

if (globalThis.RISE) RISE.send = () => new Promise(ok => { resend(); through = ok; });

// Frames are capped at 60 per second. On faster screens the loop skips refreshes until a 60 Hz slot has passed.
// Time past the slot carries over, which keeps a 144 Hz screen near 60 instead of dropping to 48. A frame may come
// EARLY ms ahead of its slot, because refresh times jitter, and it then carries nothing over.

const SLOT = 1000 / 60, EARLY = 2, flickered = new Map(), flickerOf = {}, FLICKER = SETTING.look.flicker, FOG_ZOOM = SETTING.scale.fogZoom;
let hwClock = 0, lastFrame = 0, lift = 0, coverTiles = null, settled = false, landY = null, landLayer = null;
renderer.setAnimationLoop(now => {

  // The opaque train map covers the 3D map, so the 3D map rests while it is open. The clock keeps ticking, so the
  // first frame after it closes takes a normal step.

  if (document.getElementById('trainmap')?.hidden === false) { clock.getDelta(); return; }
  const since = now - lastFrame;
  if (since < SLOT - EARLY) return;

  // While the growing city (rise.js) lies over the map, the map draws one picture and then stands still. Its other frames
  // send new data to the graphics card, and do not count as slow ones. Once the front runs (RISE.front), the map shows
  // through, so it draws at once if a picture is missing, or owed after new tiles or a new window size (S.owed).

  if (sending && (!RISE.still || RISE.front)) stopSending();
  if (globalThis.RISE?.still) {
    fpsN = fpsT = 0;
    if (coverTiles !== TILES) { coverTiles = TILES; resend(); }
    if (RISE.front) left = false;
    if (sending || !left && S.drawn && !(S.owed && RISE.front)) { clock.getDelta(); return; }
  }
  coverTiles = TILES;

  // A full-screen panel from the offworld module hides the map, so the map rests like it does under the train map.

  if (OFFWORLD.covered) { clock.getDelta(); return; }
  lastFrame = now - Math.max(0, (since + EARLY) % SLOT - EARLY);
  const dt = Math.min(clock.getDelta(), .1), t = clock.elapsedTime;

  // Frames per second, counted over half-second windows.

  fpsN++; fpsT += dt;
  if (fpsT > .5) {
    const fps = fpsN / fpsT;
    fpsEl.textContent = `${Math.round(fps)} fps · ${QUALITY.level}`;
    if (tune.open) viewEl.textContent = viewText();
    autoQuality(fps);
    fpsN = 0; fpsT = 0;
  }
  if (OFFWORLD.frame?.(dt, t)) { endCut(); return shoot(); }
  S.trafficT += dt * TRAFFIC.speed;
  U.uTime.value = t;

  if (aboard()) fly = null;
  if (fly) {
    fly.t = Math.min(1, fly.t + dt / fly.dur);
    const e = 1 - (1 - fly.t) ** 3;
    controls.target.lerpVectors(fly.fromT, fly.toT, e);
    camera.position.lerpVectors(fly.fromC, fly.toC, e);
    if (fly.t >= 1) fly = null;
  }

  // An open card holds the orbit on its subject, except while a tour, a ride or edit mode drives the camera.
  // A flight cut short by a touch eases the target the rest of the way.

  const locked = !!lockAt && card.style.display === 'block' && controls.enabled && !document.body.classList.contains('focus') && !document.body.classList.contains('editing');
  if (locked !== LOCK.on) lockCamera(locked);
  if (locked && !fly) { _t.subVectors(lockAt, controls.target).multiplyScalar(Math.min(1, dt * 5)); controls.target.add(_t); camera.position.add(_t); }

  // On a phone the card covers the lower third, so an open card shifts the view up and the place sits higher on
  // screen. A minimized card leaves the view centred. The orbit target stays on the place.

  lift += ((locked && innerWidth < 700 && !card.classList.contains('min') ? innerHeight * .17 : 0) - lift) * Math.min(1, dt * 5);
  if (lift > .5) camera.setViewOffset(innerWidth, innerHeight, 0, lift, innerWidth, innerHeight);
  else if (camera.view?.enabled) { lift = 0; camera.clearViewOffset(); }
  const k = U.uFocusK.value;
  const fading = tourFocus || fadeOn && (locked || riding() && card.style.display === 'block');
  k.z = THREE.MathUtils.clamp(k.z + (fading ? dt : -dt) / .3, 0, 1);
  thin(k.z > 0);
  turnCompass(dt);

  // On a relief the orbit's target rides on the smooth ground, so the camera climbs and falls with the town. A layer's
  // floor sets the target's height instead, or with follow its depth below the ground. The target moves with the
  // ground at once, so a drag leaves nothing to settle. Any other gap, as after a flight or a layer switch, settles
  // at once on the first frame and eases after that. A ride, a tour or an open card's lock steers the camera itself.

  if (RELIEF && !held && !fly && !riding() && !tourFocus && !STEER.tour && !locked) {
    const L = PACK_LAYERS[layer], g = L?.floor == null || L.follow ? softAt(controls.target.x, controls.target.z) : 0;
    const step = landY == null || layer !== landLayer ? 0 : g - landY;
    const dy = step + (g + (L?.floor ?? 0) - controls.target.y - step) * (settled ? Math.min(1, dt * 4) : 1);
    controls.target.y += dy; camera.position.y += dy; settled = true; landY = g; landLayer = layer;
  } else landY = null;
  if (held) held = !fly && !riding() && !tourFocus;
  if (!held) controls.update();
  clipTop += (LAYERS[layer] - clipTop) * Math.min(1, dt * 3);
  const top = layer === 'all' && clipTop > LAYERS.all - 10 ? 1e5 : clipTop;
  clipPlane.constant = top;
  U.uClipTop.value = top;

  // Back faces paint the cut-open insides while a low layer's clip is on. Otherwise they stay culled,
  // so a camera inside a building sees out, and the GPU skips half the building faces. The clip plane is on
  // only while cut open, because it compiles a discard into every built-in material.

  if ((top < 1e5) !== cutOpen) {
    cutOpen = top < 1e5;
    renderer.clippingPlanes = cutOpen ? [clipPlane] : [];
    for (const m of [...Object.values(SHAPES).map(s => s.material), MERGED_MAT]) { m.side = cutOpen ? THREE.DoubleSide : THREE.FrontSide; m.needsUpdate = true; }
  }

  moveCars(dt * TRAFFIC.speed);
  movePeople(dt);
  moveBoats(dt);

  // Highway cars sort by rank, so the shown ones come first. A car past the pack's near range moves every second
  // frame, about a metre at a time, and one past the fog only one frame in eight. c.skip holds which from its last move.

  const hwShow = TRAFFIC.highway * QUALITY.cars, far2 = (scene.fog.far + 300) ** 2, mid2 = SETTING.scale.traffic.highwayNear ** 2, cx = camera.position.x, cz = camera.position.z, turn = declutterTick & 7;
  hwCars.count = 0;
  hwClock += dt * TRAFFIC.speed;
  for (let i = 0; i < hwTraffic.length; i++) {
    const c = hwTraffic[i];
    if (c.rank >= hwShow) break;
    hwCars.count = i + 1;
    if (c.skip && (i + turn & c.skip)) continue;
    c.u = ((c.u + c.v * (hwClock - (c.t ?? hwClock))) % 1 + 1) % 1;
    c.t = hwClock;
    const P = c.h.path, n = P.length - 1, f = c.u * n, k = Math.floor(f), a = P[k];
    const d2 = (a.x - cx) ** 2 + (a.z - cz) ** 2;
    c.skip = d2 <= mid2 ? 0 : d2 <= far2 ? 1 : 7;
    const b = P[Math.min(k + 1, n)], sd = c.h.side[k];
    yawAt(hwCars, i, lerp(a.x, b.x, f - k) + sd.x * c.lane * 3.2, a.y + .4, lerp(a.z, b.z, f - k) + sd.z * c.lane * 3.2, b.x - a.x, b.z - a.z);
  }
  uploadUsed(hwCars);
  for (const l of LANDMARKS) l.update?.(t, dt);
  if (layer !== 'all') LAYER_MODS[layer]?.update?.(t, dt, PACK_LAYERS[layer]);
  rideTick(dt);
  OFFWORLD.tick?.(dt, t);
  updateFireworks(dt);
  for (const f of waving) f.rotation.y = Math.sin(t * 2.3) * .25;

  const zoom = camera.position.distanceTo(controls.target), away = Math.max(0, zoom - FOG_ZOOM.from);

  for (const el of LANDMARK_LABELS) el.obj.visible = layer === 'all';
  if (++declutterTick % 6 === 0) declutter();
  U.uFogNear.value = scene.fog.near = (FOG_BASE.near + away * FOG_ZOOM.near) * QUALITY.fog;
  U.uFogFar.value = scene.fog.far = (FOG_BASE.far + away * FOG_ZOOM.far) * QUALITY.fog;
  GLOW_U.uPx.value = 1 / renderer.domElement.height;
  const beat = (t * FLICKER.beat) % 1 < FLICKER.on;

  // Lights group by the mesh that draws them, so a hidden tile skips all its lights at once once they are in step.

  if (flickerOf.list !== S.flicker || flickerOf.n !== S.flicker.length || flickerOf.tiles !== TILES) {
    flickerOf.groups = new Map(); Object.assign(flickerOf, { list: S.flicker, n: S.flicker.length, tiles: TILES });
    for (const f of S.flicker) {
      const tm = f.tm ?? f[0];
      if (!flickerOf.groups.has(tm)) flickerOf.groups.set(tm, { lights: [], synced: false });
      flickerOf.groups.get(tm).lights.push(f);
    }
  }
  for (const [tm0, g] of flickerOf.groups) {
    if (!tm0.visible && g.synced) continue;
    g.synced = true;
    for (const f of g.lights) {

      // Beacons blink together on one city-wide beat. Broken neon keeps its own random stutter. A lantern stutters
      // the same way but only dims to its own level, f[5].
      // Only lights that switched get written, and each tile uploads one range that spans them.
      // A light on a tile that is not drawing waits; its stored state still matches its colour. Neon stutter
      // updates half the lights each frame, alternating.

      const i = f[1], rgb = f[2], ph = f[3], tm = f.tm ?? f[0], j = f.tm ? f.j : i;
      if (!tm.visible && f.tiles === TILES) continue;
      if (!f[4] && ((i + declutterTick) & 1) && f.tiles === TILES) continue;
      const on = f[4] ? beat : Math.sin(t * 13 + ph) + Math.sin(t * 7.3 + ph * 2) > FLICKER.stutter;
      if (f.on === on && f.tiles === TILES) continue;
      f.on = on; f.tiles = TILES;
      const at = tm.instanceColor, k = on ? 1 : f[5] ?? FLICKER.dim;
      at.array[j * 3] = rgb[0] * k; at.array[j * 3 + 1] = rgb[1] * k; at.array[j * 3 + 2] = rgb[2] * k;
      const js = flickered.get(at);
      if (js) js.push(j); else flickered.set(at, [j]);
    }
  }

  // Lights within 64 slots of each other share one upload range. A hidden tile keeps its ranges until it draws;
  // past 32 they fold into one span.

  for (const [at, js] of flickered) {
    js.sort((a, b) => a - b);
    let lo = js[0], hi = lo;
    for (const j of [...js.slice(1), Infinity]) {
      if (j - hi <= 64) { hi = j; continue; }
      at.addUpdateRange(lo * 3, (hi - lo) * 3 + 3);
      lo = hi = j;
    }
    const R = at.updateRanges;
    if (R.length > 32) {
      const s = Math.min(...R.map(r => r.start)), e = Math.max(...R.map(r => r.start + r.count));
      at.clearUpdateRanges(); at.addUpdateRange(s, e - s);
    }
    at.needsUpdate = true;
  }
  flickered.clear();
  showTiles();
  tick(dt);
  if (left && globalThis.RISE?.still) {
    if (gather()) { sendAll(); return; }
    if (!inTurn(() => { left = firsts(); }) || left) return;
    through?.();
    if (S.drawn) return;
  }
  if (!S.drawn) performance.mark('na:frame0');
  composer.render();
  S.owed = false;
  globalThis.RISE?.drew?.();
  OFFWORLD.after?.();
  rideDrawn();
  shoot();
  if (!S.drawn) { S.drawn = true; performance.mark('na:frame1'); requestAnimationFrame(() => { performance.mark('na:painted'); twinsSoon(); }); }

  // A label's place is a style of its element, which costs the browser more than the arithmetic. All labels are laid
  // out every sixth frame. Between those, only the readable ones follow the camera, and only when it moved.

  if (declutterTick % 6 === 0) {
    labels.render(labelRoot, camera); labelCam.copy(camera.matrixWorld);
    readable.length = 0;
    labelRoot.traverseVisible(o => {
      const el = o.element;
      if (!o.isCSS2DObject || el.style.display === 'none' || el.classList.contains('off')) return;
      if (!el.classList.contains('faded')) el.__lit = now;
      if (now - el.__lit < 500) readable.push(o);
    });
  } else if (!labelCam.equals(camera.matrixWorld)) { followLabels(); labelCam.copy(camera.matrixWorld); }
});
initNav();
performance.mark('na:shown');
if (globalThis.RISE?.still) twinsSoon();

(globalThis.RISE?.shows ?? Promise.resolve()).then(() => {
  document.getElementById('loading').classList.add('done');
  setTimeout(() => document.getElementById('loading').remove(), 700);
});
// The tuning panel, with the dev readouts, stays hidden until "?" is pressed; "?" again hides it. On a touch
// screen, four quick taps on the "?" button do the same.

const toggleTune = () => {
  const tune = document.getElementById('tune'), hud = document.getElementById('hud');
  tune.hidden = !tune.hidden;
  hud.classList.toggle('tuning', !tune.hidden);
  if (!tune.hidden) { hud.open = true; tune.open = true; }
};
addEventListener('keydown', e => {
  if (document.getElementById('trainmap')?.hidden === false) return;
  if (e.key === '?' && !/input|textarea|select/i.test(e.target.tagName)) toggleTune();
});

// The "?" button opens the help panel. Escape or a touch on the map closes it.

const helpBtn = document.getElementById('help'), helpPanel = document.getElementById('helpPanel');
let music = null;
const showHelp = on => { helpPanel.hidden = !on; helpBtn.setAttribute('aria-expanded', on); if (on) music?.show(false); };
let taps = 0, lastTap = 0;
helpBtn.onclick = () => {
  const now = performance.now();
  taps = now - lastTap < 500 ? taps + 1 : 1;
  lastTap = now;
  if (taps === 4) { taps = 0; showHelp(false); toggleTune(); return; }
  showHelp(helpPanel.hidden);
};
document.getElementById('helpClose').onclick = () => showHelp(false);
addEventListener('keydown', e => { if (e.key === 'Escape' && !helpPanel.hidden) showHelp(false); });
renderer.domElement.addEventListener('pointerdown', () => showHelp(false));

// The sliders button beside "?" opens the graphics panel. Quality picks a preset level, and auto moves the level
// with the frame rate. The controls under it show what the level sets. A change to one of them switches the preset
// to Custom, which holds the controls over the level then showing. Auto stops stepping under Custom.

const gfxBtn = Object.assign(document.createElement('button'), { id: 'gfx', title: 'Settings' });
gfxBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 7h11M18 7h3M3 17h4M11 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="9" cy="17" r="2"/></svg>';
Object.entries({ 'aria-label': 'Settings', 'aria-expanded': false, 'aria-controls': 'gfxPanel' }).forEach(([k, v]) => gfxBtn.setAttribute(k, v));
const gfxPanel = Object.assign(document.createElement('div'), { id: 'gfxPanel', className: 'panel', hidden: true });
gfxPanel.innerHTML = '<button id="gfxClose" aria-label="Close settings">×</button><h2>Settings</h2>';
helpBtn.after(gfxBtn, gfxPanel);
const row = (name, el) => { const l = document.createElement('label'); l.append(name, el); gfxPanel.append(l); };

// Labels: the place and district names, and the stops' labels off-world. The choice persists per browser.

const LABELS_KEY = `${SETTING.storage}-map-labels`, labelsEl = Object.assign(document.createElement('input'), { type: 'checkbox', checked: true });
labelsEl.setAttribute('role', 'switch');
try { labelsEl.checked = localStorage.getItem(LABELS_KEY) !== 'off'; } catch {}
const showLabels = () => document.body.classList.toggle('nolabels', !labelsEl.checked);
labelsEl.onchange = () => { showLabels(); try { localStorage.setItem(LABELS_KEY, labelsEl.checked ? 'on' : 'off'); } catch {} };
showLabels();
row('Labels', labelsEl);
const qSel = document.getElementById('quality');
qSel.add(new Option('Custom', 'custom'));
qSel.parentNode.remove();
row('Quality', qSel);

// Resolution is the share of the screen's pixels the frame draws, up to 3 device pixels per pixel. A level can
// land between the listed shares, so the control adds that share as its own entry.
// View distance takes the fog range and prop range of the low, medium or high level.
// Glow scales the bloom the output pass adds, or turns bloom off. The other controls are on/off switches.

const share = () => Math.round(renderer.getPixelRatio() / devicePixelRatio * 100) / 100;
const VIEWS = ['low', 'medium', 'high'];
const KNOBS = [
  ['res', 'Resolution', [['0.5', '50%'], ['0.75', '75%'], ['1', '100%'], ['1.5', '150%'], ['2', '200%']].filter(([v]) => devicePixelRatio * v <= 3)],
  ['view', 'View distance', [['low', 'Near'], ['medium', 'Medium'], ['high', 'Far']]],
  ['glow', 'Glow', [['off', 'Off'], ['0.6', 'Subtle'], ['1', 'Normal'], ['1.6', 'Strong']]],
  ['smaa', 'Smooth edges'],
  ...aoPass ? [['ao', 'Corner shade']] : [],
  ...SHADOWS ? [['shadows', 'Shadows']] : [],
];
const shown = {
  res: () => String(share()),
  view: () => VIEWS.find(l => QUALITY_LEVELS[l].fog === QUALITY.fog && QUALITY_LEVELS[l].detail === QUALITY.detail) ?? 'high',
  glow: () => QUALITY.bloom ? String(QUALITY.glow) : 'off',
};
const valueOf = el => el.type === 'checkbox' ? (el.checked ? 'on' : 'off') : el.value;

// Smooth edges also raises Resolution to 150%, or to the highest share under it the screen allows, as ultra does.
// Turning it off puts back the resolution it raised, unless the viewer changed Resolution since.

let resBeforeSmaa = null;
const smaaRes = (on, res) => {
  if (!on) {
    if (resBeforeSmaa !== null) res.value = resBeforeSmaa;
    resBeforeSmaa = null;
    return;
  }
  const top = [...res.options].map(o => o.value).filter(v => +v <= 1.5).at(-1);
  if (+res.value < +top) { resBeforeSmaa = res.value; res.value = top; }
};

const knobs = KNOBS.map(([k, name, opts]) => {
  const el = document.createElement(opts ? 'select' : 'input');
  if (opts) el.innerHTML = opts.map(([v, t]) => `<option value="${v}">${t}</option>`).join('');
  else { el.type = 'checkbox'; el.setAttribute('role', 'switch'); }
  el.dataset.k = k;
  el.onchange = () => {
    if (k === 'smaa') smaaRes(el.checked, knobs.find(e => e.dataset.k === 'res'));
    if (k === 'res') resBeforeSmaa = null;
    pick = Object.fromEntries(knobs.map(e => [e.dataset.k, valueOf(e)]));
    pick.level = QUALITY.level;
    setMode('custom');
  };
  row(name, el);
  return el;
});
addEventListener('map-quality', () => {
  for (const el of knobs) {
    if (el.type === 'checkbox') { el.checked = !!QUALITY[el.dataset.k]; continue; }
    const v = shown[el.dataset.k]();
    if (![...el.options].some(o => o.value === v)) el.add(new Option(`${Math.round(v * 100)}%`, v), [...el.options].find(o => +o.value > +v));
    el.value = v;
  }
});

// The pixel cap works at every quality level and leaves the preset alone. It persists per browser.

const OPT_KEY = `${SETTING.storage}-map-opt`;
try { OPT.budget = !!JSON.parse(localStorage.getItem(OPT_KEY))?.budget; } catch {}
const capEl = Object.assign(document.createElement('input'), { type: 'checkbox', checked: OPT.budget });
capEl.setAttribute('role', 'switch');
capEl.onchange = () => {
  OPT.budget = capEl.checked;
  try { localStorage.setItem(OPT_KEY, JSON.stringify(OPT)); } catch {}
  applyQuality(QUALITY.level);
};
row('4K pixel cap', capEl);

// The preset and the custom controls persist per browser.

const QUALITY_KEY = `${SETTING.storage}-map-quality`, GFX_KEY = `${SETTING.storage}-map-gfx`;
let pick = {};
const save = () => { try { localStorage.setItem(QUALITY_KEY, qSel.value); localStorage.setItem(GFX_KEY, JSON.stringify(pick)); } catch {} };
const setMode = v => {
  if (v === 'custom' && !(pick.level in QUALITY_LEVELS)) v = 'auto';
  QUALITY.mode = qSel.value = v;
  for (const k in PICK) delete PICK[k];
  if (v === 'custom') {
    const view = QUALITY_LEVELS[VIEWS.includes(pick.view) ? pick.view : pick.level], glow = pick.glow ?? (pick.bloom === 'off' ? 'off' : '1');
    Object.assign(PICK, { ss: +pick.res, dpr: 3, fog: view.fog, detail: view.detail, bloom: glow !== 'off', glow: glow === 'off' ? 1 : +glow,
      smaa: pick.smaa === 'on', ao: pick.ao !== 'off', shadows: pick.shadows !== 'off' });
  }
  applyQuality(v === 'custom' ? pick.level : v === 'auto' ? START : v);
  save();
};
qSel.onchange = () => setMode(qSel.value);
let stored = 'auto';
try { stored = localStorage.getItem(QUALITY_KEY) || 'auto'; pick = JSON.parse(localStorage.getItem(GFX_KEY)) || {}; } catch {}
setMode([...qSel.options].some(o => o.value === stored) ? stored : 'auto');

const hint = text => gfxPanel.appendChild(Object.assign(document.createElement('p'), { className: 'hint', textContent: text }));
hint('Resolution is a share of the screen’s pixels.');
hint('').append(fpsEl);

const showGfx = on => { gfxPanel.hidden = !on; gfxBtn.setAttribute('aria-expanded', on); if (on) { showHelp(false); music?.show(false); } };
gfxBtn.onclick = () => showGfx(gfxPanel.hidden);
helpBtn.addEventListener('click', () => showGfx(false));
document.getElementById('gfxClose').onclick = () => showGfx(false);
addEventListener('keydown', e => { if (e.key === 'Escape') showGfx(false); });
renderer.domElement.addEventListener('pointerdown', () => showGfx(false));

// The ♪ button left of Settings opens the music player (music.js).

music = mountMusic(gfxPanel, () => { showHelp(false); showGfx(false); });
renderer.domElement.addEventListener('pointerdown', () => music?.show(false));

if (QUERY.has('edit') && /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) import('./edit.js');

// The tuning panel's Feedback button, or ?review=1, opens review mode (review.js): the feedback drawer and the path
// scrubber. Saving needs the dev server, or Nic's login on the live site.

// The public copy (standalone) has no notes service, so it shows no button.

const openReview = () => { REVIEW.on = true; import('./review.js').then(m => m.showReview()); };
const reviewBtn = document.getElementById('treview');
if (REVIEW.on) openReview();
// The button sits in the panel's title bar, so it shows while the panel or its sliders are folded. It shuts the tuning
// panel, which would sit under the drawer.

if (reviewBtn) {
  reviewBtn.hidden = !!document.querySelector('meta[name="standalone"]');
  document.querySelector('#hud > summary')?.append(reviewBtn);
  reviewBtn.onclick = e => { e.preventDefault(); if (!document.getElementById('tune').hidden) toggleTune(); openReview(); };
}

// On a touch screen the sliders ignore the finger (ui.css), so a vertical swipe scrolls the panel. A sideways drag along
// a slider's row moves its value from where it was.

document.getElementById('hud')?.addEventListener('pointerdown', e => {
  const s = e.target.closest?.('.slider, #hud > label')?.querySelector('input[type=range]');
  if (!matchMedia('(pointer: coarse)').matches || !s || e.target === s || e.button || e.target.closest('button')) return;
  const x0 = e.clientX, v0 = +s.value, per = (s.max - s.min) / s.getBoundingClientRect().width;
  let on = false;
  const move = m => {
    if (m.pointerId !== e.pointerId || !on && Math.abs(m.clientX - x0) < 8) return;
    on = true;
    s.value = Math.min(+s.max, Math.max(+s.min, v0 + (m.clientX - x0) * per));
    s.dispatchEvent(new Event('input', { bubbles: true }));
  };
  const off = u => {
    if (u.pointerId !== e.pointerId) return;
    removeEventListener('pointermove', move); removeEventListener('pointerup', off); removeEventListener('pointercancel', off);
    if (on) s.dispatchEvent(new Event('change', { bubbles: true }));
  };
  addEventListener('pointermove', move); addEventListener('pointerup', off); addEventListener('pointercancel', off);
});

// ?probe measures what each part of the scene costs on this device. ?probe=live shows frame times as you move,
// and ?probe=gpu times the GPU at fixed views. ?rise&probe=load tests the loading animation (loadprobe.js).

if (QUERY.has('probe') && QUERY.get('probe') !== 'load') import('./probe.js').then(m => ({ gpu: m.runGpuBench, live: m.runLive }[QUERY.get('probe')] ?? m.runProbe)());
