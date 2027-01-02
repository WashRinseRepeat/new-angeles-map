// Narrated audio tours. An episode is an MP3 plus the cue file podcast/render.py writes next to it: every spoken
// line for the subtitles, and every camera cue. The audio clock drives the camera, so pause, seek and playback
// speed keep both in step.

import * as THREE from 'three';
import { CENTRE_API } from './api.js';
import { CENTRE, STANDALONE } from './core.js';
import { groundAt } from './relief.js';
import { SETTING } from './setting.js';
import { camera, controls } from './render.js';
import { SHAPES, TILES } from './instances.js';
import { merged } from './grammar.js';
import { LOCAL, STEER, blocked, flying, flyTo, hideCard, tourFade, viewPlace } from './ui.js';
import { fireworks } from './fireworks.js';
import { clearStoryFx, storyFx, updateStoryFx } from './storyfx.js';
import { PATHS } from './paths.js';

// Episodes come from the setting pack. Session podcasts belong to the archive site, so the public copy keeps
// only the guide.

export const EPISODES = SETTING.audio.episodes.filter(e => !STANDALONE || !e.session);
// ui.js imports this module through nav.js, so its exports are read on use, not at load.

const src = e => `${STANDALONE ? 'audio/' : LOCAL ? '/static/podcasts/' : '../podcasts/'}${e.path ?? `tour/${e.id}`}-en`;

// Speeds match the archive's podcast player, and both share one saved choice.

const SPEEDS = [.8, 1, 1.25, 1.5, 1.75, 2], SPEED_KEY = 'podcast-speed';
const UP = new THREE.Vector3(0, 1, 0), DRIFT = .03;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// The start view of the map frames the whole city.

const WIDE_T = V(...SETTING.camera.target), WIDE_C = V(...SETTING.camera.position);
const WIDE_DIR = WIDE_C.clone().sub(WIDE_T).normalize(), WIDE_D = WIDE_C.distanceTo(WIDE_T);

const $ = id => document.getElementById(id);
const bar = $('atour'), sub = $('atSub'), seek = $('atSeek'), speedBtn = $('atSpeed'), cc = $('atCC'), followBtn = $('atFollow');
const audio = new Audio();
audio.preload = 'auto';

let lookedAt = 0, rate = 1, hooks = null, ep = null, cams = [], fxs = [], lines = [], fired = -1, quick = false, follow = true, drift = true, spin = 1, anim = null, raf = 0, last = 0, savedAt = 0, label = '', heard = 0, cut = false;
// nav.js calls this while it still loads, so the restore waits until every module is ready.

export const initAudioTour = h => { hooks = h; setTimeout(restore); };

// A phone may unload the page while the browser is in the background. The episode that was playing comes back
// paused at the saved spot, unless the listener closed it or a link points somewhere else. ?listen=<id> opens
// that episode paused.

const ACTIVE = `${SETTING.storage}-tour-active`;
const setActive = id => { try { id ? localStorage.setItem(ACTIVE, id) : localStorage.removeItem(ACTIVE); } catch {} };
function restore() {
  const q = new URLSearchParams(location.search), asked = EPISODES.find(x => x.id === q.get('listen'));
  if (asked && q.has('at')) return startAudioTour(asked, false, false).then(() => jump(+q.get('at')));
  if (asked) return startAudioTour(asked, true, false);
  let id = null;
  try { id = localStorage.getItem(ACTIVE); } catch {}
  const e = EPISODES.find(x => x.id === id);
  if (e && resumeAt(e) && !q.has('focus')) startAudioTour(e, true, false);
}

// A cue reads `verb "Name" t=6 az=40`: a verb, an optional place name and numeric options. t is the length in audio seconds.

const parse = c => {
  const o = Object.fromEntries([...c.cue.matchAll(/(\w+)=(-?[\d.]+)/g)].map(m => [m[1], +m[2]]));
  return { ...o, t: c.t, verb: c.cue.split(/\s+/)[0], name: c.cue.match(/"([^"]+)"/)?.[1], dur: o.t ?? 3 };
};
// Moves play on the audio clock, so seeking and speed changes land on the right frame. pose(e, C, T) sets the
// camera C and its target T for progress e. The first `blend` seconds ease in from wherever the camera was.
// The setting pack adds its own moves and the player's label for each of them.

const mix = (a, b, e) => a + (b - a) * e;
const ease = e => e < .5 ? 2 * e * e : 1 - (-2 * e + 2) ** 2 / 2;
const smooth = (a, b, x) => { const k = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
const LABELS = SETTING.audio.labels ?? {};

const MOVES = {

  // Circles a map point (x, z) at height y like an orbit, for shots wider than any one place: the whole city,
  // a landmark against the hills. It defaults to the city's centre. el2 and r2 tilt and pull in or out on the way.
  // A quoted name is only the player's label.

  sky: c => {
    const O = V(c.x ?? WIDE_T.x, c.y ?? WIDE_T.y, c.z ?? WIDE_T.z), r0 = c.r ?? 3000;
    return { O, blend: c.blend ?? 3, pose(e, C, T) {
      const k = ease(e), a = ((c.az ?? 0) + (c.turn ?? 30) * k) * Math.PI / 180, el = mix(c.el ?? .6, c.el2 ?? c.el ?? .6, k);
      C.copy(V(Math.cos(a), el, Math.sin(a)).normalize().multiplyScalar(mix(r0, c.r2 ?? r0, k)).add(O));
      T.copy(O);
    } };
  },

  // Circles a place from compass angle az through turn degrees, tilting from el to el2, at distance r.
  // el is the height of the view direction, as in a view cue, so 2 looks steeply down and .15 looks up.

  orbit: c => {
    const p = hooks.find(c.name);
    if (!p) return null;
    const h = p.top.y, O = V(p.frame?.cx ?? p.top.x, (p.ground ?? 0) + h * .35, p.frame?.cz ?? p.top.z), r = c.r ?? THREE.MathUtils.clamp(h * 2.2, 220, 1400);
    return { O, blend: c.blend ?? 3, pose(e, C, T) {
      const k = ease(e), a = (c.az ?? 0) + (c.turn ?? 40) * k, el = mix(c.el ?? .5, c.el2 ?? c.el ?? .5, k);
      C.copy(V(Math.cos(a * Math.PI / 180), el, Math.sin(a * Math.PI / 180)).normalize().multiplyScalar(r).add(O));
      T.copy(O);
    } };
  },

  // Holds the camera where an orbit would start and turns the view: turn degrees sideways (positive to the right),
  // tilt degrees up (negative looks down). It starts looking at the place.

  pan: c => {
    const p = hooks.find(c.name);
    if (!p) return null;
    const h = p.top.y, O = V(p.frame?.cx ?? p.top.x, (p.ground ?? 0) + h * .35, p.frame?.cz ?? p.top.z), r = c.r ?? THREE.MathUtils.clamp(h * 2.2, 220, 1400);
    const a = (c.az ?? 0) * Math.PI / 180, C0 = V(Math.cos(a), c.el ?? .5, Math.sin(a)).normalize().multiplyScalar(r).add(O);
    const look = O.clone().sub(C0), yaw0 = Math.atan2(look.z, look.x), pitch0 = Math.atan2(look.y, Math.hypot(look.x, look.z));
    return { O, blend: c.blend ?? 3, pose(e, C, T) {
      const k = ease(e), yaw = yaw0 + (c.turn ?? 0) * k * Math.PI / 180, pitch = pitch0 + (c.tilt ?? 0) * k * Math.PI / 180;
      C.copy(C0);
      T.set(Math.cos(yaw) * Math.cos(pitch), Math.sin(pitch), Math.sin(yaw) * Math.cos(pitch)).multiplyScalar(r).add(C0);
    } };
  },

  // Slides the camera without turning it, past the spot where an orbit would start: side metres to the right
  // (negative left), push metres forward (negative back) and rise metres up. The place is centred halfway through.

  dolly: c => {
    const p = hooks.find(c.name);
    if (!p) return null;
    const h = p.top.y, O = V(p.frame?.cx ?? p.top.x, (p.ground ?? 0) + h * .35, p.frame?.cz ?? p.top.z), r = c.r ?? THREE.MathUtils.clamp(h * 2.2, 220, 1400);
    const a = (c.az ?? 0) * Math.PI / 180, C0 = V(Math.cos(a), c.el ?? .5, Math.sin(a)).normalize().multiplyScalar(r).add(O);
    const fwd = O.clone().sub(C0).setY(0).normalize(), right = V(-fwd.z, 0, fwd.x);
    const move = fwd.multiplyScalar(c.push ?? 0).add(right.multiplyScalar(c.side ?? 0)).add(V(0, c.rise ?? 0, 0));
    return { O, blend: c.blend ?? 3, pose(e, C, T) {
      const k = ease(e);
      C.copy(C0).addScaledVector(move, k - .5);
      T.copy(O).addScaledVector(move, k - .5);
    } };
  },

  // Spirals up a tower, looking in at it, and ends above its crown looking out over the skyline.

  spiral: c => {
    const p = hooks.find(c.name);
    if (!p) return null;
    const h = p.top.y, g = p.ground ?? 0, cx = p.frame?.cx ?? p.top.x, cz = p.frame?.cz ?? p.top.z, r = c.r ?? 160;
    return { blend: 3, pose(e, C, T) {
      const k = ease(e), a = ((c.az ?? 0) + (c.turns ?? 1) * 360 * k) * Math.PI / 180, y = g + mix(h * .25, h + 90, k);
      C.set(cx + Math.cos(a) * r, y, cz + Math.sin(a) * r);
      T.set(cx, mix(y - 10, g + h * .6, smooth(.75, 1, e)), cz).lerp(V(cx - Math.cos(a) * r * 4, g + h * .4, cz - Math.sin(a) * r * 4), smooth(.8, 1, e));
    } };
  },
};

// The pack's moves read the centre landmark's api on use, because api.js fills it while it loads.

Object.assign(MOVES, SETTING.audio.moves?.({ V, mix, ease, smooth, CENTRE, WIDE_T, camera, groundAt, find: name => hooks.find(name),
  get landmark() { return CENTRE_API; } }));

// Moves may tilt past the map's angle limit and fly far out, so the limits relax while one plays.

const LIMITS = { maxPolarAngle: controls.maxPolarAngle, maxDistance: controls.maxDistance };
const FREE = { maxPolarAngle: Math.PI * .8, maxDistance: SETTING.camera.tourDistance };
const _C = V(0, 0, 0), _T = V(0, 0, 0), _P = { y: null };

// True when a building stands on the camera's side of the line from C to its target T. The far 40 % is the
// place's own ground, so its own building does not count.

const walled = (C, T) => { const d = C.distanceTo(T); return d > 1 && blocked(T, C.clone().sub(T).normalize(), d, d * .4); };

// Cues were framed for one city plan. A move whose camera would pass behind a tower takes the first change that
// clears its whole path and keeps it: a small lift, then a turn round its place O with or without one, then a big
// lift. A move without a place is only lifted.

const LOW = 8, change = (turn, lift) => ({ turn: THREE.MathUtils.degToRad(turn), lift });
const SMALL = [[0], [15, -15], [30, -30], [45, -45], [60, -60]].flatMap(turns => [0, 25, 50].flatMap(lift => turns.map(a => change(a, lift))));
const BIG = [100, 150, 200, 300].map(lift => change(0, lift));
const shift = ({ O, turn, lift }, C, T) => {
  if (turn) for (const v of [C, T]) v.sub(O).applyAxisAngle(UP, turn).add(O);
  C.y += lift;
};

// The first search also keeps the space left and right of a changed view clear half way to the target, so no wall
// beside the camera fills the shot. The camera itself never crosses a wall on its path. Of the small changes, one whose
// ease from the spot before crosses none comes first. A jump (ease false) skips that test, and so does a long flight.

function reframe(m, ease) {
  const at = s => { const C = V(0, 0, 0), T = V(0, 0, 0); m.pose(Math.min(1, s / m.dur), C, T, {}); return [C, T, s]; };
  const steps = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => at(a + (b - a) * i / n));
  const path = steps(0, m.dur, 5), O = m.O ?? path[0][1], near = ease && m.fromC.distanceTo(O) < 400;
  const along = steps(m.blend, Math.max(m.blend, m.dur), 40), into = near ? steps(0, m.blend, 16) : [];
  const hit = wallsNear(O, [...path.flatMap(([C, T]) => [C, T.clone().lerp(C, .4)]), ...near ? [m.fromC] : []]), c = V(0, 0, 0), t = V(0, 0, 0), side = V(0, 0, 0);
  const free = (o, way) => way.every(([C, T, s], i) => {
    side.copy(c);
    shift({ O: m.O, ...o }, c.copy(C), t.copy(T));
    if (s < m.blend) c.lerpVectors(m.fromC, c, smooth(0, m.blend, s));
    return !i || c.distanceTo(side) < .05 || !hit(side, c);
  });
  const clear = (o, wide) => path.every(([C, T]) => {
    shift({ O: m.O, ...o }, c.copy(C), t.copy(T));
    if (c.y - groundAt(c.x, c.z) < LOW || hit(c, side.lerpVectors(t, c, .4))) return false;
    return !wide || [-.125, .125].every(k => !hit(c, side.set(t.z - c.z, 0, c.x - t.x).multiplyScalar(k).addScaledVector(c, .5).addScaledVector(t, .5)));
  });
  const small = SMALL.filter(o => m.O || !o.turn);
  let spare;
  for (const o of small) if (clear(o, o !== small[0]) && free(o, along)) {
    if (o === small[0] || free(o, into)) return o;
    spare ??= o;
  }
  return spare ?? [...small, ...BIG].find(o => clear(o) && free(o, along)) ?? BIG.at(-1);
}

// Gathers the walls in the space a move can turn through: no farther from O than its spots and no lower. It returns
// a test for the line from a to b. Each building part fills a unit box under its matrix. The lot-shaped towers are
// triangles in one mesh.

const WALLS = new Set(Object.values(SHAPES).map(s => s.material));
function wallsNear(O, spots) {
  const far = Math.max(...spots.map(p => Math.hypot(p.x - O.x, p.z - O.z))), low = Math.min(...spots.map(p => p.y)), parts = [], tris = [];
  for (const { mesh, detail } of TILES) {
    if (detail || !WALLS.has(mesh.material)) continue;
    if (!mesh.boundingSphere) mesh.computeBoundingSphere();
    const { center, radius } = mesh.boundingSphere, a = mesh.instanceMatrix.array;
    if (Math.hypot(center.x - O.x, center.z - O.z) > radius + far) continue;
    for (let k = 0; k < mesh.count * 16; k += 16) {
      const top = a[k + 13] + (Math.abs(a[k + 1]) + Math.abs(a[k + 5]) + Math.abs(a[k + 9])) / 2, reach = (Math.hypot(a[k], a[k + 2]) + Math.hypot(a[k + 8], a[k + 10])) / 2;
      if (top > low && Math.hypot(a[k + 12] - O.x, a[k + 14] - O.z) < far + reach) parts.push(new THREE.Matrix4().fromArray(a, k).invert());
    }
  }
  const P = merged?.geometry.attributes.position.array ?? [], box = new THREE.Box3(V(O.x - far, low, O.z - far), V(O.x + far, 1e5, O.z + far));
  for (let k = 0; k < P.length; k += 9) {
    const t = new THREE.Triangle(V(P[k], P[k + 1], P[k + 2]), V(P[k + 3], P[k + 4], P[k + 5]), V(P[k + 6], P[k + 7], P[k + 8]));
    if (box.intersectsTriangle(t)) tris.push(t);
  }
  const p = V(0, 0, 0), q = V(0, 0, 0), ray = new THREE.Ray();
  const through = () => {
    let from = 0, to = 1;
    for (const k of ['x', 'y', 'z']) {
      const d = q[k] - p[k] || 1e-9, u = (-.5 - p[k]) / d, v = (.5 - p[k]) / d;
      from = Math.max(from, Math.min(u, v)); to = Math.min(to, Math.max(u, v));
    }
    return from < to;
  };
  return (a, b) => {
    if (parts.some(m => (p.copy(a).applyMatrix4(m), q.copy(b).applyMatrix4(m), through()))) return true;
    ray.set(a, q.subVectors(b, a).normalize());
    return tris.some(t => ray.intersectTriangle(t.a, t.b, t.c, false, p) && p.distanceTo(a) < a.distanceTo(b));
  };
}

function apply(c) {
  const dur = quick ? .8 : c.dur / audio.playbackRate;
  anim = null; drift = true;
  CENTRE_API.pod?.(null);
  spin = c.spin ?? (cams.indexOf(c) % 2 ? -1 : 1);
  const move = MOVES[c.verb]?.(c);
  if (move) {
    anim = { ...move, t0: c.t, dur: c.dur, fromC: camera.position.clone(), fromT: controls.target.clone() };
    Object.assign(anim, reframe(anim, !quick));
    if (quick) anim.blend = Math.min(anim.blend, .6);
    drift = false;
  }
  else if (c.verb === 'view') {
    const p = hooks.find(c.name);
    if (p) viewPlace(p, dur, c.az == null ? null : V(Math.cos(c.az * Math.PI / 180), c.el ?? .5, Math.sin(c.az * Math.PI / 180)));
  }
  else if (c.verb === 'district') { const d = hooks.district(c.name); if (d) flyTo(d.target, d.dist, null, dur); }
  else if (c.verb === 'wide') flyTo(WIDE_T, WIDE_D, WIDE_DIR.clone(), dur);
  label = c.name ?? LABELS[c.verb] ?? label;
  quick = false;

  // A move the pack marks as a centre gaze thins out what stands in front of the centre. A place shot does so
  // only with fade=1, because a moving camera drags the thinned window across the buildings in front.

  const p = c.fade && hooks.find(c.name);
  tourFade(SETTING.audio.centreGaze?.includes(c.verb) ? (c.fade === 0 ? null : 'centre') : p?.top ? p : null);
}

// Plays the current move at audio time t. The pod keeps climbing while the listener holds the camera.

function play(t) {
  const since = t - anim.t0, e = THREE.MathUtils.clamp(since / anim.dur, 0, 1);
  _P.y = null;
  anim.pose(e, _C, _T, _P);
  shift(anim, _C, _T);
  if (anim.pod) CENTRE_API.pod?.(_P.y);
  if (!follow) return;
  const w = anim.blend ? smooth(0, anim.blend, since) : 1;
  camera.position.lerpVectors(anim.fromC, _C, w);
  controls.target.lerpVectors(anim.fromT, _T, w);
}

// An effect cue reads `fx verb "Place" lx=0 lz=-6 y=3 wait=2`. lx and lz are metres in the place's own frame,
// so +lz points out of a landmark's front. y is metres over the place's ground. wait starts it that many seconds into the line that follows.

function fxAt(c) {
  const p = hooks.find(c.name);
  if (!p) return;
  const f = p.frame ?? {}, x0 = f.cx ?? p.top.x, z0 = f.cz ?? p.top.z, cs = f.c ?? 1, sn = f.s ?? 0, lx = c.lx ?? 0, lz = c.lz ?? 0;
  storyFx(c.verb, V(x0 + lx * cs + lz * sn, (p.ground ?? 0) + (c.y ?? 2), z0 - lx * sn + lz * cs), { ...c, t: c.own ? c.dur : undefined });
}

const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function tick(now) {
  raf = requestAnimationFrame(tick);
  const dt = Math.min(.1, (now - last) / 1000), t = audio.currentTime;
  last = now;

  // The newest cue at or before the playhead owns the camera.

  const i = cams.findLastIndex(c => c.t <= t + .05);
  if (i !== fired) { fired = i; if (i >= 0) follow ? apply(cams[i]) : flash(); }

  // Effects start when the playhead runs over their cue and age on the audio clock. A jump clears them.

  if (cut) { cut = false; clearStoryFx(); }
  else if (t > heard) {
    for (const c of fxs) if (c.t > heard && c.t <= t) fxAt(c);
    updateStoryFx(Math.min(t - heard, .1));
  }
  heard = t;
  Object.assign(controls, follow && (anim || flying()) ? FREE : LIMITS);
  STEER.tour = follow && !!anim;
  if (anim) play(t);
  else if (follow && drift && !audio.paused && !flying()) {

    // The drift turns back before it swings the camera behind a tower.

    if (now - lookedAt > 500) {
      lookedAt = now;
      const ahead = camera.position.clone().sub(controls.target).applyAxisAngle(UP, DRIFT * spin * 4 * audio.playbackRate).add(controls.target);
      if (walled(ahead, controls.target)) spin = -spin;
    }
    camera.position.sub(controls.target).applyAxisAngle(UP, DRIFT * spin * dt * audio.playbackRate).add(controls.target);
  }

  const line = lines.findLast(l => l.t <= t);
  const showSub = cc.getAttribute('aria-pressed') === 'true' && line && t < line.t + line.d + .4;
  sub.hidden = !showSub;
  if (showSub && sub.textContent !== line.text) sub.textContent = line.text;
  $('atStop').textContent = label;
  $('atTime').textContent = `${clock(t)} / ${clock(audio.duration || ep.min * 60)}`;
  if (document.activeElement !== seek) seek.value = t;
  $('atPlay').textContent = audio.ended ? '↺' : audio.paused ? '▶' : '❚❚';
  if (now - savedAt > 5000) { savedAt = now; save(); }
}

const KEY = () => `${SETTING.storage}-tour-${ep.id}`;
function save() { try { localStorage.setItem(KEY(), audio.ended ? '0' : String(audio.currentTime)); } catch {} }

// Where a listener left an episode, in seconds, or 0 when it is not worth resuming.

export function resumeAt(e) {
  let t = 0;
  try { t = +localStorage.getItem(`${SETTING.storage}-tour-${e.id}`) || 0; } catch {}
  return t > 10 && t < e.min * 60 - 15 ? t : 0;
}
// Some phones load nothing until play, so the jump waits for the file's length to be known.

function jump(t) {
  const go = () => { quick = true; fired = -2; cut = true; audio.currentTime = Math.max(0, t); };
  audio.readyState ? go() : audio.addEventListener('loadedmetadata', go, { once: true });
}

export async function startAudioTour(e, resume = false, autoplay = true) {
  stopAudioTour();
  hooks.onStart();
  ep = e;
  setActive(e.id);

  // ?v=2 skips copies that browsers cached before the tour files sent no-cache.

  audio.src = `${src(e)}.mp3?v=2`;
  audio.defaultPlaybackRate = audio.playbackRate = rate;
  if (autoplay) audio.play().catch(() => {});
  $('atKick').textContent = `${e.show ?? 'Audio guide'} · Episode ${e.n}`;
  $('atTitle').textContent = e.title;
  bar.hidden = false;
  startCC();
  follow = true; followBtn.hidden = true; label = ''; fired = -1; heard = 0;
  const data = await fetch(`${src(e)}.cues.json?v=2`, { cache: 'no-cache' }).then(r => r.json());
  cams = data.cams.map(parse);
  fxs = (data.fx ?? []).map(c => { const f = parse(c); return { ...f, t: f.t + (f.wait ?? 0), own: /\bt=/.test(c.cue) }; });
  lines = data.lines;
  seek.max = data.lines.at(-1).t + data.lines.at(-1).d + 1;
  $('atTicks').innerHTML = cams.map(c => `<i style="left:${c.t / seek.max * 100}%"></i>`).join('');
  if (resume && resumeAt(e)) jump(resumeAt(e));
  last = performance.now();
  raf = requestAnimationFrame(tick);
}
export function stopAudioTour() {
  if (!ep) return;
  save();
  audio.pause();
  cancelAnimationFrame(raf);
  bar.hidden = sub.hidden = true;
  ep = null; anim = null; STEER.tour = false;
  clearStoryFx();
  setActive(null);
  tourFade(null);
  CENTRE_API.pod?.(null);
  Object.assign(controls, LIMITS);
  hooks.onStop?.();
}

// Touching the map hands the camera to the listener. The audio keeps playing until they follow again.

const detach = () => { if (ep && follow) { follow = STEER.tour = false; followBtn.hidden = false; tourFade(null); } };
addEventListener('pointerdown', e => { if (e.target.tagName === 'CANVAS') detach(); }, true);
addEventListener('wheel', e => { if (e.target.tagName === 'CANVAS') detach(); }, { capture: true, passive: true });

// A new segment while the listener roams flashes the button that brings the tour back.

function flash() { followBtn.classList.remove('flash'); void followBtn.offsetWidth; followBtn.classList.add('flash'); }
followBtn.onclick = () => { hideCard(); follow = true; followBtn.hidden = true; quick = true; fired = -2; };

audio.addEventListener('ended', () => { save(); setActive(null); hooks.onStop?.(); fireworks(((pl) => pl?.top ? pl.top.y + (pl.ground ?? 0) : Math.max(0, controls.target.y))(hooks.find(label))); });
audio.addEventListener('pause', () => { if (ep) save(); });
$('atPlay').onclick = () => { if (audio.ended) jump(0); audio.paused ? audio.play() : audio.pause(); };
$('atClose').onclick = stopAudioTour;
$('atBack').onclick = () => jump(audio.currentTime - 15);
$('atFwd').onclick = () => jump(Math.min(audio.currentTime + 15, (audio.duration || 1e9) - .5));
seek.oninput = () => jump(+seek.value);

// Subtitles start on where the voice may go unheard: on a phone, or with the sound muted. A visitor's choice is
// remembered and wins.

const CC_KEY = `${SETTING.storage}-tour-cc`, PHONE = matchMedia('(pointer: coarse) and (max-width: 600px), (pointer: coarse) and (max-height: 500px)');
const setCC = on => { cc.setAttribute('aria-pressed', on); try { localStorage.setItem(CC_KEY, on ? '1' : '0'); } catch {} };
function startCC() {
  let chosen = null;
  try { chosen = localStorage.getItem(CC_KEY); } catch {}
  cc.setAttribute('aria-pressed', chosen ? chosen === '1' : PHONE.matches || audio.muted || !audio.volume);
}
cc.onclick = () => setCC(cc.getAttribute('aria-pressed') !== 'true');

// In a small window the subtitles stand on top of the player, which grows with a long title and the follow button, or on
// top of the card docked over it.

const stack = new ResizeObserver(() => requestAnimationFrame(() => {
  const top = Math.min(...[bar, $('card')].filter(el => el.offsetHeight).map(el => el.getBoundingClientRect().top));
  if (isFinite(top)) sub.style.setProperty('--player', `${innerHeight - top}px`);
}));
for (const el of [bar, $('card')]) stack.observe(el);
addEventListener('keydown', e => {
  if (!ep || e.key !== ' ' || e.target.matches?.('input, textarea, select, button')) return;
  e.preventDefault();
  $('atPlay').click();
});

// The speed button steps through the podcast player's speeds. The camera reads the rate on every move.

try { const v = +localStorage.getItem(SPEED_KEY); if (SPEEDS.includes(v)) rate = v; } catch {}
const showSpeed = () => { speedBtn.textContent = `${rate}×`; };
showSpeed();
speedBtn.onclick = () => {
  rate = SPEEDS[(SPEEDS.indexOf(rate) + 1) % SPEEDS.length];
  audio.defaultPlaybackRate = audio.playbackRate = rate;
  showSpeed();
  try { localStorage.setItem(SPEED_KEY, String(rate)); } catch {}
};

// Review mode scrubs an episode on the audio clock. ?listen=<id>&at=<s> opens it paused at that second.

PATHS.tour = {
  kind: 'tour',
  live: () => !!ep,
  name: () => `${ep.show ?? 'Audio guide'} · ${ep.title}`,
  sub: () => label,
  len: () => audio.duration || +seek.max || ep.min * 60,
  at: () => audio.currentTime,
  paused: () => audio.paused,
  pause(on) { on ? audio.pause() : audio.play().catch(() => {}); },
  seek(s) { audio.pause(); jump(s); },
  ticks: () => cams.filter(c => c.name).map(c => ({ t: c.t, name: c.name })),
  stop: () => stopAudioTour(),
  link: () => ({ listen: ep.id, at: +audio.currentTime.toFixed(2) }),
  async start(q) {
    const e = EPISODES.find(x => x.id === q.get('listen'));
    if (!e) throw new Error(`no episode ${q.get('listen')}`);
    if (ep !== e) await startAudioTour(e, false, false);
    jump(+q.get('at') || 0);
  },
};
