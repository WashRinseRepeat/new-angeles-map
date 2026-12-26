// The ride along the tube-lev loop, seen from the cab. It takes over the Moon explorer's camera (explorer.js) and gives
// it back. The loop, its name and the timetable are INVENTED. The path comes from the loop's builder (land/loop.js),
// or straight from plan.json while that place is missing.

import * as THREE from 'three';
import { DISTRICTS, PLAN, SITES } from './layout.js';
import { ridePath } from './ride-path.js';
import { OPEN, SPAN, timetable } from './ride-time.js';

const { clamp, lerp, smoothstep: smooth, smootherstep: smoother } = THREE.MathUtils, { abs, asin, atan2, cos, exp, hypot, max, min, PI, sin, sqrt } = Math;
const near = (a, b) => a + atan2(sin(b - a), cos(b - a));

// ---------- the cab ----------
// The front of the car around the rider's eye, in the car's own frame: +z ahead, +x to the left, the eye at the origin.
// It is unlit, so it looks the same on the surface and in the tunnel. All of it stands past the near plane.

const NEAR = 1;
function cabFrame() {
  const g = new THREE.Group(), box = new THREE.BoxGeometry(1, 1, 1), mats = [];
  const bar = (color, a, b, w, h) => {
    const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, fog: false }), o = new THREE.Mesh(box, m), A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
    o.position.addVectors(A, B).multiplyScalar(.5);
    o.up.set(0, 1, .001);
    o.lookAt(B);
    o.scale.set(w, h, A.distanceTo(B));
    o.renderOrder = 60;
    mats.push(m);
    g.add(o);
  };
  const hull = 0x10151b, edge = 0x3d4a57, line = new THREE.Color(.35, .95, 1.15), warm = new THREE.Color(1.1, .62, .22);
  for (const s of [-1, 1]) {
    bar(hull, [s * 1.2, -.8, 1.62], [s * .94, .82, 1.5], .11, .16);
    bar(edge, [s * 1.14, -.8, 1.66], [s * .88, .82, 1.54], .02, .03);
    bar(hull, [s * 1.26, -.74, 1.7], [s * 1.4, -.74, -2.6], .16, .34);
    bar(hull, [s * 1, .86, 1.5], [s * 1.2, .9, -2.6], .3, .12);
    bar(hull, [s * 1.4, -.8, -1.3], [s * 1.12, .9, -1.3], .14, .2);
    bar(line, [s * 1.17, -.56, 1.5], [s * 1.31, -.56, -2.6], .016, .016);
  }
  bar(hull, [-1.1, .86, 1.52], [1.1, .86, 1.52], .3, .24);
  bar(edge, [-1, .735, 1.4], [1, .735, 1.4], .02, .015);
  bar(hull, [-1.35, -.86, 1.75], [1.35, -.86, 1.75], .5, .5);
  bar(edge, [-1.25, -.605, 1.62], [1.25, -.605, 1.62], .26, .015);
  bar(line, [-1.1, -.6, 1.5], [1.1, -.6, 1.5], .014, .014);
  for (let k = 0; k < 9; k++) bar(k === 6 ? warm : line, [-.2 + k * .05, -.592, 1.62], [-.178 + k * .05, -.592, 1.62], .012, .006);
  g.rotation.order = 'YXZ';
  g.visible = false;
  return { group: g, show(k) { g.visible = k > .01; for (const m of mats) m.opacity = k; } };
}

// ---------- the ride ----------

// The rider's head turns to a sight on one side: up to a degrees, over the meters before and after the hint's anchor.
// ahead marks a sight that faces only the ride's own direction. aside and on place it in meters from the anchor,
// to the side and ahead: the view then follows the sight itself, up to a degrees.

const GLANCE = {
  service: { a: 50, in: [-85, -30], out: [25, 75] }, sealed: { a: 45, in: [-60, -14], out: [12, 55], ahead: true, aside: 18, on: 35 },
  foundations: { a: 50, in: [-85, -28], out: [22, 70] }, vault: { a: 68, in: [-70, -8], out: [18, 70] },
};

// Above ground the view follows the place a sight names, from the meters before to the meters after the point where the
// loop passes it. REACH is the farthest a place may stand from the loop.

const PLACE = { a: 95, in: [-760, -330], out: [30, 300] }, REACH = 2600;

// Each window's plain name on the panel.

const HINTS = {
  service: 'Lunacent service levels', station: 'Lower Columbiad, an underground stop', harriman: 'Lower levels of Harriman Dome',
  sealed: 'Sealed side tunnel', foundations: 'Old mining foundations', vault: 'Haas-Bioroid vault hall',
};
const SPEEDS = [.5, 1, 3, 8], BOARD = 2.4, LEAVE = 2, TURN = 2.2;

// The rider's car runs LANE meters right of the tube's center, seen along the loop, so left of it below 0, as the
// trains of the other lines do. The eye sits EYE meters over the center, at the car's windows.

const LANE = -1.95, EYE = .1;

// Exposure and bloom underground, the same in both light modes.

const DEEP = { exposure: 1, strength: .5, radius: .5, threshold: .8 };

const $ = id => document.getElementById(id), svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const PAUSE = '<path class="solid" d="M7 5h3.6v14H7zM13.4 5H17v14h-3.6z"/>', PLAY = '<path class="solid" d="M8 4.8v14.4L19.5 12z"/>';

// on.start() and on.stop() run as the ride takes the camera and as it lets go. on.cut(f) runs f under a dissolve, or returns
// false if it cannot.
// on.sound(v) gets the speed each frame, 1 at the top speed of 1x, and on.hush() ends the sound.

export async function tubeRide(body, scene, cam, canvas, on = {}) {
  const api = body.town.built.find(b => b.name === 'loop')?.api, path = api?.path ?? ridePath(PLAN, body.at), lane = api?.lane ?? LANE;

  // The windows: how long each hint opens the bore (OPEN in under/). A hint without a file has none.

  const windows = (await Promise.all(path.hints.map(async h => {
    const open = await import(`./under/${h.kind}.js`).then(m => m.OPEN, () => null), o = typeof open === 'function' ? open(h, body.at) : open;
    return o && { s: h.s + (o.mid ?? 0), len: o.len, kind: h.kind };
  }))).filter(Boolean);
  const clock = timetable(path, windows), cab = cabFrame(), { len } = path;
  const along = (a, b) => ((b - a) % len + len) % len, apart = (a, b) => min(along(a, b), along(b, a));
  let ride = null, drag = null;

  // ---------- the pose ----------
  // The eye looks down a chord to a point ahead, farther on at speed, so it looks into a bend. Both ends run
  // smoothly along the loop, so the view needs no easing of its own.

  const A = new THREE.Vector3(), B = new THREE.Vector3(), E = new THREE.Vector3(), F = new THREE.Vector3(), Q = new THREE.Euler(0, 0, 0, 'YXZ');
  function seat(s, out) {
    const p = path.sample(s), [dx, , dz] = p.dir, l = hypot(dx, dz) || 1;
    return out.set(p.x - dz / l * lane, p.y + EYE, p.z + dx / l * lane);
  }
  function heading(s, dir) {
    seat(s, A); seat(s + dir * (18 + .45 * clock.speed(s)), B).sub(A);
    return { yaw: atan2(-B.x, -B.z), pitch: atan2(B.y, hypot(B.x, B.z)) };
  }

  // The glance at the sights beside the track, in radians to the left of the car's heading.

  const looks = path.hints.filter(h => GLANCE[h.kind] && windows.some(w => w.kind === h.kind)).map(h => ({ ...GLANCE[h.kind], s: h.s, side: h.side }));
  const places = path.sights.filter(o => !path.sample(o.s).under).flatMap(o => {
    const card = body.town.places.find(p => p.name === o.name)?.at, p = path.sample(o.s), c = card ?? Object.values(SITES).sort((a, b) => hypot(a.x - p.x, a.z - p.z) - a.r - hypot(b.x - p.x, b.z - p.z) + b.r)[0], n = path.near(c.x, c.z);
    return n.dist > REACH || n.dist < 20 ? [] : [{ x: c.x, z: c.z, s: apart(n.s, o.s) < 700 && !path.sample(n.s).under ? n.s : o.s }];
  });

  // The angle from the car's heading to a point, to the left. soft() bends an angle to its limit without a corner.

  const soft = (v, a) => a * Math.tanh(v / a);
  const toward = (s, dir, x, z) => { const p = seat(s, F), h = heading(s, dir).yaw; return near(0, atan2(p.x - x, p.z - z) - h); };
  function glance(s, dir) {
    let yaw = 0, sum = 0, turn = 0;
    for (const o of places) {
      const d = dir > 0 ? along(o.s, s) : along(s, o.s), k = d > len / 2 ? d - len : d, w = smoother(k, ...PLACE.in) * (1 - smoother(k, ...PLACE.out));
      if (w > 0) { turn += w * soft(toward(s, dir, o.x, o.z) * 180 / PI, PLACE.a) * PI / 180; sum += w; }
    }
    yaw = turn / max(1, sum);
    for (const o of looks) {
      if (o.ahead && dir < 0) continue;
      const d = dir > 0 ? along(o.s, s) : along(s, o.s), k = d > len / 2 ? d - len : d;
      const a = o.aside ? soft(atan2(o.aside, max(o.on - k, .1)) * 180 / PI, o.a) : o.a;
      yaw -= dir * o.side * a * PI / 180 * smoother(k, ...o.in) * (1 - smoother(k, ...o.out));
    }
    return yaw;
  }

  // The view at the ride's place: the eye in E, and the car's heading, on the way round while it turns back.

  function view() {
    const r = ride, h = heading(r.s, r.dir);
    h.look = glance(r.s, r.dir);
    if (r.turn < 1) {
      const o = heading(r.s, -r.dir), k = smoother(r.turn, 0, 1);
      h.yaw = o.yaw + (((h.yaw - o.yaw) % (2 * PI) + 2 * PI) % (2 * PI)) * k;
      h.pitch = lerp(o.pitch, h.pitch, k);
      h.look = lerp(glance(r.s, -r.dir), h.look, k);
    }
    seat(r.s, E);
    return h;
  }

  // How far the light has turned to the tunnel's own, from 0 to 1, over the first 90 m behind a portal.

  function deep() {
    const p = path.sample(ride.s);
    if (!p.under) return 0;
    return smooth(min(...path.portals.map(q => apart(q.s, ride.s))), 5, 90);
  }

  // ---------- one frame ----------

  function frame(dt) {
    const r = ride;
    if (r.exit) {
      const x = r.exit, k = smoother(x.t = min(1, x.t + dt / LEAVE), 0, 1);
      fly(x.from, x.to, k);
      cab.show(1 - smooth(x.t, 0, .12));
      if (x.t >= 1) release();
      return;
    }

    // The car waits while the rider boards. A pause, a new speed and a turn all ease the clock's rate.

    r.turn = min(1, r.turn + dt / TURN);
    if (r.blend) r.blend.t = min(1, r.blend.t + dt / BOARD);
    const want = r.paused || r.blend?.t < .8 ? 0 : r.dir * r.mul, was = r.rate;
    r.rate += (want - r.rate) * (1 - exp(-dt * 2.6));
    if (abs(want - r.rate) < .002) r.rate = want;
    r.t += (was + r.rate) / 2 * dt;
    r.s = clock.place(r.t);

    // The look off the heading eases back once the drag has ended for a second.

    if (!drag) r.idle += dt;
    if (r.idle > 1) { const k = exp(-dt * 1.6 * smooth(r.idle, 1, 2)); r.yaw *= k; r.pitch *= k; }
    r.ey += (r.yaw - r.ey) * (1 - exp(-dt * 14)); r.ep += (r.pitch - r.ep) * (1 - exp(-dt * 14));

    const h = view();
    cab.group.position.copy(E);
    cab.group.rotation.set(-h.pitch, h.yaw + PI, 0);
    const to = { C: E, yaw: h.yaw + h.look + r.ey, pitch: clamp(h.pitch + r.ep, -1.3, 1.3) };
    if (r.blend) {
      fly(r.blend.from, to, smoother(r.blend.t, 0, 1));
      cab.show(smooth(r.blend.t, .9, 1));
      if (r.blend.t >= 1) r.blend = null;
    } else {
      cab.show(1);
      cam.position.copy(E);
      cam.quaternion.setFromEuler(Q.set(to.pitch, to.yaw, 0));
    }
    cam.near = NEAR;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    on.sound?.(abs(r.rate) * clock.speed(r.s) / OPEN);
    hud();
  }

  // Between the explorer's view and the cab: the place moves on a low arc and the view turns the short way round.

  function fly(a, b, k) {
    cam.position.lerpVectors(a.C, b.C, k).y += sin(PI * k) * min(400, a.C.distanceTo(b.C) * .12);
    cam.quaternion.setFromEuler(Q.set(lerp(a.pitch, b.pitch, k), lerp(a.yaw, near(a.yaw, b.yaw), k), 0));
    cam.near = NEAR;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
  }
  const facing = () => { Q.setFromQuaternion(cam.quaternion, 'YXZ'); return { C: cam.position.clone(), yaw: Q.y, pitch: Q.x }; };

  // ---------- start and exit ----------

  // back is the explorer's view to return to. at starts the car that many meters along the loop. cut skips the flight in.

  function start({ back, at = 0, paused = false, cut = false }) {
    if (ride) return;
    ride = { back, t: clock.time(at), s: at, dir: 1, mul: 1, rate: 0, paused, turn: 1, yaw: 0, pitch: 0, ey: 0, ep: 0, idle: 9, blend: cut ? null : { t: 0, from: facing() } };
    scene.add(cab.group);
    listen(true);
    panel.hidden = false;
    shown = '';
    hint(); showPause(); showSpeed();
    on.start?.();
    frame(0);
  }

  // Under the ground the way back would cross rock, so the view dissolves instead.

  function leave() {
    if (!ride || ride.exit || ride.going) return;
    drag = null;
    panel.hidden = true;
    if (path.sample(ride.s).under && !ride.blend) { ride.going = true; if (!on.cut?.(release)) release(); return; }
    on.hush?.();
    const { C, T } = ride.back, d = T.clone().sub(C);
    ride.exit = { t: 0, from: facing(), to: { C: C.clone(), yaw: atan2(-d.x, -d.z), pitch: asin(clamp(d.y / d.length(), -1, 1)) } };
  }
  function release() {
    if (!ride) return;
    const { back } = ride;
    ride = drag = null;
    panel.hidden = true;
    cab.show(0);
    cab.group.removeFromParent();
    listen(false);
    on.hush?.();
    on.stop?.(back);
  }

  // ---------- the panel ----------

  document.getElementById('mRide')?.remove();
  const panel = Object.assign(document.createElement('div'), { id: 'mRide', className: 'panel', hidden: true });
  panel.innerHTML = `
    <p id="mHint" hidden>Drag to look around</p>
    <div class="hd"><div><div class="kicker">Tube-lev loop</div><h2 id="mNext"></h2><div id="mWhere"></div></div>
      <button id="mExit" aria-label="Leave the train" title="Leave the train">${svg('<path d="M7 7l10 10M17 7L7 17"/>')}</button></div>
    <div class="track" id="mTrack" aria-hidden="true"><i class="done"></i><i class="train"></i></div>
    <div class="bar"><button id="mPause"></button><button id="mSpeed"></button>
      <button id="mFlip">${svg('<path d="M7 20V9a5 5 0 0 1 10 0v7M13 12.5l4 4 4-4"/>')}<span>Turn back</span></button></div>`;
  document.body.append(panel);
  const showPause = () => { $('mPause').classList.toggle('on', ride.paused); $('mPause').innerHTML = ride.paused ? `${svg(PLAY)}<span>Resume</span>` : `${svg(PAUSE)}<span>Pause</span>`; };
  const showSpeed = () => { const b = $('mSpeed'); b.classList.toggle('on', ride.mul !== 1); b.ariaLabel = `Speed ${ride.mul}×. Change the speed`; b.innerHTML = `<b>${ride.mul}×</b><span>Speed</span>`; };
  $('mExit').onclick = leave;
  $('mPause').onclick = () => { if (ride) { ride.paused = !ride.paused; showPause(); } };
  $('mSpeed').onclick = () => { if (ride) { ride.mul = SPEEDS[(SPEEDS.indexOf(ride.mul) + 1) % SPEEDS.length]; showSpeed(); } };

  // The car brakes to a stop while the cab swings round to the other end of the line, then runs back.

  $('mFlip').onclick = () => { if (ride && ride.turn >= 1) { ride.dir *= -1; ride.turn = 0; } };

  const far = m => (m < 1000 ? `${Math.max(10, Math.round(m / 10) * 10)} m` : `${(m / 1000).toFixed(1)} km`);
  function where(close) {
    const { s } = ride, w = windows.find(q => apart(q.s, s) < q.len / 2 + 40) ?? path.hints.find(q => !windows.some(o => o.kind === q.kind) && apart(q.s, s) < 60);
    if (w) return HINTS[w.kind] ?? w.kind;
    const p = path.sample(s);
    if (p.under) return `${Math.max(1, Math.round(p.ground - p.y))} m underground`;
    if (close) return '';
    let best = 500, name = null;
    for (const q of Object.values(SITES)) { const d = hypot(q.x - p.x, q.z - p.z) - q.r; if (d < best && DISTRICTS[q.district]) { best = d; name = DISTRICTS[q.district].title; } }
    return name ? `${name} district` : 'Over open ground';
  }
  let shown = '', hudAt = 0, runAt = 0;
  function hud() {
    if (shown && performance.now() - hudAt < 250) return;
    hudAt = performance.now();
    const { s, dir } = ride, ahead = q => (dir > 0 ? along(s, q.s) : along(q.s, s)), list = [...path.sights].sort((a, b) => ahead(a) - ahead(b)), next = list[0], prev = list.at(-1), here = list.find(q => apart(q.s, s) < SPAN), then = here === next ? list[1] : next;
    if (!next) {
      const txt = where();
      $('mTrack').style.setProperty('--p', dir > 0 ? s / len : 1 - s / len);
      if (txt !== shown) { shown = txt; $('mNext').textContent = 'Tube-lev loop'; $('mWhere').textContent = txt; }
      return;
    }
    const gap = dir > 0 ? along(prev.s, next.s) || len : along(next.s, prev.s) || len, k = clamp(1 - ahead(next) / gap, 0, 1);
    $('mTrack').classList.toggle('jump', k < runAt);
    $('mTrack').style.setProperty('--p', runAt = k);
    const txt = here && then ? [`Passing ${here.name.replace(/^The /, 'the ')}`, `Next: ${then.name}, ${far(ahead(then))}`] : [`Next: ${next.name}`, [far(ahead(next)), where(ahead(next) < 500)].filter(Boolean).join(' · ')];
    if (txt.join('|') === shown) return;
    shown = txt.join('|');
    [$('mNext').textContent, $('mWhere').textContent] = txt;
  }

  // The hint to look around shows until the rider has dragged the view once. New Angeles' rides share it.

  function hint(done) {
    let looked = !!done;
    try { if (done) localStorage.setItem('rideLooked', '1'); looked ||= !!localStorage.getItem('rideLooked'); } catch {}
    $('mHint').hidden = looked;
  }

  // ---------- input ----------
  // A drag turns the view as if it grabbed the world. A second finger changes nothing.

  const press = e => { if (!drag && e.button === 0) { drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { canvas.setPointerCapture(e.pointerId); } catch {} } };
  const move = e => {
    if (!ride || drag?.id !== e.pointerId) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && hypot(dx, dy) <= 5) return;
    if (!drag.moved) { drag.moved = true; hint(true); }
    look(dx * .005, dy * .004);
    drag.x = e.clientX; drag.y = e.clientY;
  };
  const lift = e => { if (drag?.id === e.pointerId) drag = null; };
  const look = (y, p) => { ride.yaw = clamp(ride.yaw + y, -PI, PI); ride.pitch = clamp(ride.pitch + p, -1.2, 1.2); ride.idle = 0; };
  const keys = e => {
    if (!ride || e.target.matches?.('input, textarea, select')) return;
    const turn = { ArrowLeft: [.12, 0], ArrowRight: [-.12, 0], ArrowUp: [0, .08], ArrowDown: [0, -.08] }[e.key];
    if (turn) { e.preventDefault(); look(...turn); }
    if (e.key === 'Escape') leave();
  };
  function listen(add) {
    const f = add ? 'addEventListener' : 'removeEventListener';
    canvas[f]('pointerdown', press);
    window[f]('pointermove', move); window[f]('pointerup', lift); window[f]('pointercancel', lift); window[f]('keydown', keys);
  }

  return {
    path, clock, windows, start, leave, release, frame,
    get on() { return !!ride; },
    get state() { return ride; },
    inside: () => !!ride && !ride.exit && !ride.blend && !!(api?.inside?.(cam) ?? false),

    // The light mode's exposure and bloom, turned to the tunnel's own underground.

    exposure: e => (ride && !ride.exit ? lerp(e, DEEP.exposure, deep()) : e),
    bloom(o) { if (ride && !ride.exit) { const k = deep(); for (const p of ['strength', 'radius', 'threshold']) o[p] = lerp(o[p], DEEP[p], k); } return o; },
  };
}
