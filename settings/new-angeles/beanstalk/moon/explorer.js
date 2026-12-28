// Exploring the colony on the Moon. The camera moves freely over the ground, as over New Angeles: drag slides, right-
// drag turns and tilts, the wheel zooms, and two fingers do all of it. A label flies to its landmark and opens its card, and
// closing the card flies back. It gives beanstalk.js the same calls as midway.js explore().

import * as THREE from 'three';
import { MapControls } from 'three/addons/controls/MapControls.js';
import { EARTH, EARTH_WIDE, RM, SUN } from './ground.js';
import { DOME } from './floor.js';
import { DISTRICTS, SITES } from './layout.js';
import { panels } from '../panels.js';
import { trackpad } from '../../../../engine/trackpad.js';

const { clamp, smootherstep: smoother } = THREE.MathUtils, $ = id => document.getElementById(id);

// Labels of minor places wait until the camera is this close, in meters. NEAR is the camera's least distance from its
// pivot, unless the open card's place sets its own (min).

const MINOR = 7000, NEAR = 70;
const HEADS = new Set(Object.values(DISTRICTS).map(d => d.head));

export function explore(body, far, canvas, fov) {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(fov, innerWidth / innerHeight, 2, 4e6), ctl = new MapControls(cam, canvas);
  Object.assign(ctl, { enabled: false, enableDamping: true, dampingFactor: .08, minDistance: NEAR, maxDistance: body.maxDistance ?? 15000, maxPolarAngle: 88.5 * Math.PI / 180, zoomToCursor: true });
  const hands = twoFingers(cam, ctl, canvas, () => !!chosen);
  trackpad(canvas, cam, ctl, { locked: () => !!chosen, groundAt: hands.groundAt, slide: hands.slide });
  const earth = EARTH.clone().multiplyScalar(384400), under = new THREE.Vector3(), v = new THREE.Vector3(), home = { pos: new THREE.Vector3(), quat: new THREE.Quaternion() };
  let still = 0, moved = new THREE.Vector3(), aimed = new THREE.Vector3(), ride = null, fly = null, chosen = null, before = null, dragged = false, down = null, shift = 0;

  const homeView = () => { body.home(cam.aspect, home); const h = body.homeView(cam.aspect); return { C: home.pos.clone(), T: new THREE.Vector3(h.tx, 60, h.tz) }; };
  const now = () => ({ C: cam.position.clone(), T: ctl.target.clone() });

  // The eye at dist from the pivot T: azimuth 0 looks north from the south, pol is from straight up, in degrees.

  const eye = (T, { dist = 900, az = 25, pol = 72 } = {}) => {
    const a = az * Math.PI / 180, b = pol * Math.PI / 180;
    return new THREE.Vector3(Math.sin(b) * Math.sin(a), Math.cos(b), Math.sin(b) * Math.cos(a)).multiplyScalar(dist).add(T);
  };
  const to = ({ C, T }) => { fly = { from: now(), C: C.clone(), T: T.clone(), t: 0, d: clamp(.9 + cam.position.distanceTo(C) / 4500, 1.1, 2.6) }; };

  // ---------- labels and card ----------

  const layer = Object.assign(document.createElement('div'), { className: 'bsLabels bs', hidden: true }), card = $('bsCard');
  layer.dataset.body = 'moon';
  document.body.append(layer);
  const covers = panels();
  for (const p of body.places) p.pri = HEADS.has(p.name) ? .5 : p.pri ?? 1;
  const labels = body.places.map(p => {
    const text = p.label ?? p.name;
    const el = Object.assign(document.createElement('div'), { className: `lbl off${p.pri > 1 ? ' minor' : ''}`, textContent: text });
    el.onclick = () => dragged || p === chosen || select(p);
    layer.append(el);
    return { p, el, w: text.length * 6.6 + 10, d: 0, on: false };
  });
  // An open card locks the orbit on its place, as in New Angeles (lockCamera in engine/render.js): a drag or one finger
  // turns the view round it, a pinch or the wheel zooms toward it, and nothing pans.

  const lock = on => {
    ctl.mouseButtons.LEFT = on ? THREE.MOUSE.ROTATE : THREE.MOUSE.PAN;
    ctl.touches.ONE = on ? THREE.TOUCH.ROTATE : THREE.TOUCH.PAN;
    ctl.touches.TWO = on ? THREE.TOUCH.DOLLY_ROTATE : -1;
    Object.assign(ctl, { enablePan: !on, zoomToCursor: !on });
  };
  function select(p, back = false) {

    // On a ride the card opens without a flight, and the cab's view holds on its place.

    if (ride?.on) {
      chosen = p;
      if (card) card.hidden = !p;
      ride.focus(p ? p.look ?? p.at : null);
      if (p) fill(p);
      return;
    }
    if (p && !chosen) before = now();
    if (!p && back && before) to(before);
    if (!p) before = null;
    chosen = p;
    lock(!!p);
    if (card) card.hidden = !p;
    if (!p) return;
    const T = p.look ?? p.at;
    to({ T, C: eye(T, { ...p.view, dist: Math.max(p.view?.dist ?? 900, p.min ?? NEAR) }) });
    fill(p);
  }
  // A card opened on a ride docks to the ride's panel, as in New Angeles (dock in engine/ui.js). --up and --in are how
  // far the panel reaches up and in from the window's bottom right corner.

  // The cab then holds the place in the middle of what the card and the panel leave free: left of them where the card
  // stands beside the panel, above them where it stands over it.

  function dock() {
    const rp = document.getElementById('mRide'), b = rp && !rp.hidden && rp.getBoundingClientRect();
    card?.classList.toggle('docked', !!b);
    if (b) { card.style.setProperty('--up', `${innerHeight - b.top}px`); card.style.setProperty('--in', `${innerWidth - b.left}px`); }
    const c = card?.getBoundingClientRect(), W = innerWidth, H = innerHeight;
    if (c?.width) ride.aim(c.left > W * .35 ? [c.left / W - 1, 0] : [0, 1 - Math.min(c.top, b?.top ?? H) / H]);
  }
  function fill(p) {
    if (!card) return;
    card.classList.remove('min');
    card.querySelector('.cmin').textContent = '–';
    card.querySelector('.kicker').textContent = ['Heinlein', p.area ?? DISTRICTS[p.district]?.title].filter(t => t && t !== p.name).join(' · ');
    card.querySelector('h2').textContent = p.name;
    card.querySelector('.type').textContent = p.lore?.kicker ?? p.kicker ?? '';
    card.querySelector('.sum').replaceChildren(...[p.lore?.text ?? p.text ?? ''].flat().map(t => Object.assign(document.createElement('p'), { textContent: t })));
    card.querySelector('.body').scrollTop = 0;
  }

  // Labels: the chosen one first, then the districts' main places, other landmarks and minor places. Within each, labels
  // already showing come first, then the nearest. A main place or one on the outskirts near the edge of a narrow
  // screen slides its text in, and the dot stays on the place.

  // Under Lunacent's dome a rider sees the names of the places in it alone.

  const domed = ({ x, z }) => Math.hypot(x - SITES.lunacent.x, z - SITES.lunacent.z) < DOME;
  function place() {
    const home = ride?.on && domed(cam.position);
    const shown = [...covers()], rp = ride?.on && document.getElementById('mRide');
    for (const el of rp ? [rp, chosen && card] : []) if (el && !el.hidden) { const b = el.getBoundingClientRect(); shown.push([b.left, b.top, b.right, b.bottom]); }
    cam.updateMatrixWorld();
    for (const l of labels) l.d = cam.position.distanceTo(l.p.at);
    labels.sort((a, b) => (a.p === chosen ? -1 : b.p === chosen ? 1 : a.p.pri - b.p.pri || b.on - a.on || a.d - b.d));
    for (const l of labels) {
      v.copy(l.p.at).project(cam);
      const px = (v.x + 1) / 2 * innerWidth, half = l.w / 2 + 5, slides = l.p.pri < 1 || l.p.district === 'outskirts', x = slides && Math.abs(v.x) < 1 ? clamp(px, half, innerWidth - half) : px;
      const y = (1 - v.y) / 2 * innerHeight, r = [x - l.w / 2 - 4, y - 24, x + l.w / 2 + 4, y + 2];
      const behind = v.z > 1 || Math.abs(v.x) > 1.3 || Math.abs(v.y) > 1.3, mine = l.p === chosen;
      const edge = r[0] < 0 || r[2] > innerWidth || r[1] < 0 || r[3] > innerHeight;
      const off = behind || (!mine && home && !domed(l.p.at)) || (!mine && (edge || (l.p.pri > 1 && l.d > MINOR)));
      l.on = !off && !shown.some(s => r[0] < s[2] && r[2] > s[0] && r[1] < s[3] && r[3] > s[1]);
      l.el.classList.toggle('off', !l.on);
      l.el.classList.toggle('on', mine);
      if (l.on) shown.push(r);
      if (slides) l.el.style.setProperty('--dx', `${(px - x).toFixed(1)}px`);
      if (!behind) l.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
    }
  }

  // Any press or wheel stops a flight, so the visitor always has the camera. A second finger makes the press a drag.

  const held = new Set();
  const press = e => { fly = null; held.add(e.pointerId); dragged = held.size > 1; down = held.size > 1 ? null : { x: e.clientX, y: e.clientY, l: hit }; hit = null; };
  const lift = e => {
    if (!held.delete(e.pointerId) || !down) return;
    dragged = e.type === 'pointercancel' || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6;
    if (!dragged && down.l) select(down.l.p);
    down = null;
  };

  // A press or a wheel on a label goes on to the canvas, so a drag, a pinch or a zoom can start there. The canvas takes
  // the pointer first, so the controls see its moves and its lift even when another finger is already down. The label
  // gets no click, so lift() picks it.

  let hit = null;
  let tap = null;
  layer.addEventListener('pointerdown', e => {
    hit = labels.find(l => l.el === e.target && e.button === 0);
    tap = ride?.on && hit && !ride.leaving() ? { l: hit, id: e.pointerId, x: e.clientX, y: e.clientY } : null;
    if (ride?.on) hit = null;
    try { canvas.setPointerCapture(e.pointerId); } catch {}
    canvas.dispatchEvent(new PointerEvent('pointerdown', e));
  });
  addEventListener('pointerup', e => { if (tap?.id === e.pointerId && ride?.on && !ride.leaving() && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) <= 5) select(tap.l.p); tap = null; });
  addEventListener('pointercancel', () => { tap = null; });
  layer.addEventListener('wheel', e => { e.preventDefault(); canvas.dispatchEvent(new WheelEvent('wheel', e)); }, { passive: false });
  layer.addEventListener('contextmenu', e => e.preventDefault());
  const keys = e => { if (e.key === 'Escape' && chosen && !e.target.closest?.('input, textarea, select')) select(null, true); }, wheel = () => { fly = null; };
  const listen = add => { const f = add ? 'addEventListener' : 'removeEventListener'; canvas[f]('pointerdown', press); window[f]('pointerup', lift); window[f]('pointercancel', lift); hands[add ? 'on' : 'off'](); window[f]('keydown', keys); canvas[f]('wheel', wheel, { passive: true }); };

  // The colony and the sky for the camera as it stands. In the tunnel the sky goes dark.

  function draw(dt, t) {
    body.update(t, dt, cam);
    far.scene.visible = !ride?.inside();
    return { sun: far.sail(cam, { earth, sun: body.sun ?? SUN, block: { at: under.set(-cam.position.x, -RM - cam.position.y, -cam.position.z).divideScalar(1000), r: RM / 1000 - 1.5 }, belt: 0, wide: EARTH_WIDE, stars: .8 }) };
  }

  // A tube-lev ride (ride.js) takes the camera from here and hands it back at the view the visitor left. An open card
  // shuts first, and its own way back counts as that view.

  const lend = on => { ctl.enabled = !on; listen(!on); layer.hidden = on; };
  async function board(on) {
    ride = await (await import('./ride.js')).tubeRide(body, scene, cam, canvas, {
      ...on,
      start(r) { lend(true); on.start?.(r); },
      stop({ C, T }) { if (chosen) select(null); cam.position.copy(C); ctl.target.copy(T); ctl.update(); far.scene.visible = true; lend(false); on.stop?.(); },
    });
    return ride;
  }
  function depart(o = {}) {
    if (!ride || ride.on) return;
    const back = before ?? now();
    select(null);
    fly = down = null; held.clear(); shift = 0;
    cam.clearViewOffset();
    ride.start({ back, ...o });
  }

  return {
    scene, cam, ctl, layer, select, board, depart,
    get ride() { return ride; },
    home() { select(null); to(homeView()); },

    // Seconds since the last touch, or since the view last moved.

    get still() { return still; },

    // Where the camera stands, for the guided tour (engine/onboard.js).

    look: () => ({ t: ctl.target.clone(), d: cam.position.distanceTo(ctl.target), a: ctl.getAzimuthalAngle(), p: ctl.getPolarAngle() }),

    // A district's view from layout.js, drawn back on a narrow screen.

    view(w) {
      select(null);
      const T = new THREE.Vector3(w.tx, body.at(w.tx, w.tz) + 60, w.tz);
      to({ T, C: eye(T, { ...w, dist: Math.min(ctl.maxDistance, cam.aspect < .8 && w.tall || w.dist * Math.max(1, .8 / cam.aspect)) }) });
    },
    save: now,
    restore({ C, T }) { fly = null; cam.position.copy(C); ctl.target.copy(T); ctl.update(); },
    // pos and quat are the flight's last view. The pivot goes where that view meets the ground, so nothing jumps. Then
    // the eye backs off from the pad while the ferry sinks into its hangar, so the visitor sees the camera is theirs.
    // Any press or wheel stops it.

    enter(pos, quat) {
      scene.add(body.group);
      body.group.visible = true;
      cam.aspect = innerWidth / innerHeight;
      const h = homeView();
      const look = quat && new THREE.Vector3(0, 0, -1).applyQuaternion(quat), run = look && look.y < -.02 ? Math.min(6000, (pos.y - body.at(pos.x, pos.z) - 40) / -look.y) : 1500;
      this.restore(look ? { C: pos, T: pos.clone().addScaledVector(look, run) } : h);
      if (look && body.port) {
        const T = body.port.clone().setY(body.port.y + 40);
        fly = { from: now(), C: pos.clone().sub(T).multiplyScalar(1.6).add(T), T, t: 0, d: 2.2, hop: 0 };
      }
      ctl.enabled = true;
      if (card) {
        card.querySelector('.close').onclick = () => select(null, true);
        card.querySelector('.cmin').onclick = e => { e.currentTarget.textContent = card.classList.toggle('min') ? '+' : '–'; };
      }
      listen(true);
      layer.hidden = false;
    },
    exit() { ride?.release(); ctl.enabled = false; fly = down = null; held.clear(); select(null); listen(false); layer.hidden = true; shift = 0; cam.clearViewOffset(); },
    resize() { cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); },

    // The current light mode's exposure and bloom. The flight ends on the same values.

    exposure: () => { const e = body.tune?.exposure.value ?? 1; return ride?.exposure(e) ?? e; },
    bloom: o => { Object.assign(o, body.bloom); return ride?.bloom(o) ?? o; },
    frame(dt, t) {
      const bored = () => { const { s } = ride.state, { path, windows } = ride; return path.sample(s).under && !windows.some(w => Math.abs(w.s - s) < w.len); };
      if (ride?.on) {
        ride.frame(dt);
        if (ride.on) {

          // The cab shows place names as New Angeles does, unless the rider turned them off. In a tunnel they hide, up
          // to its mouth, except at a window. Hidden names turn off, so none of
          // them shows for a moment when the rest come back.

          const view = draw(dt, t);
          if (chosen && ride.leaving()) select(null);
          if (chosen) dock();
          layer.hidden = !ride.labels() || ride.inside() || ride.under() || bored();
          if (!layer.hidden) place(); else if (labels.some(l => l.on)) for (const l of labels) { l.on = false; l.el.classList.add('off'); }
          return view;
        }
      }
      still = held.size || fly || moved.distanceToSquared(cam.position) + aimed.distanceToSquared(ctl.target) > 1e-4 ? 0 : still + dt;
      moved.copy(cam.position); aimed.copy(ctl.target);
      if (fly) {
        fly.t = Math.min(1, fly.t + dt / fly.d);
        const k = smoother(fly.t, 0, 1), hop = (fly.hop ?? 1) * Math.sin(Math.PI * k) * Math.min(500, fly.from.C.distanceTo(fly.C) * .12);
        cam.position.lerpVectors(fly.from.C, fly.C, k).y += hop;
        ctl.target.lerpVectors(fly.from.T, fly.T, k);
        if (fly.t >= 1) fly = null;
      }

      // A flight cut short by a touch or the wheel eases the pivot the rest of the way to the open card's place.

      if (chosen && !fly) { v.subVectors(chosen.look ?? chosen.at, ctl.target).multiplyScalar(Math.min(1, dt * 5)); ctl.target.add(v); cam.position.add(v); }

      // The pivot stays over the colony and on its ground, and the eye stays off the ground.

      const T = ctl.target, r = Math.hypot(T.x, T.z), reach = body.reach ?? 8500;
      if (r > reach) { v.set(T.x, 0, T.z).multiplyScalar(reach / r - 1); T.add(v); cam.position.add(v); }

      // A camera closer than the limit, after a card with a smaller one, may back off but come no closer.

      ctl.minDistance = fly ? 0 : Math.min(chosen?.min ?? NEAR, cam.position.distanceTo(T));
      ctl.update();
      const floor = body.at(cam.position.x, cam.position.z) + 5;
      if (cam.position.y < floor) cam.position.y = floor;
      cam.near = clamp((cam.position.y - floor) * .07, 1.2, 60);

      // On a phone an open card covers the lower screen, so the view shifts up and the place shows above it, as in New
      // Angeles. A minimized card leaves the view centered.

      shift += ((chosen && innerWidth < 700 && !card?.classList.contains('min') ? innerHeight * .17 : 0) - shift) * Math.min(1, dt * 5);
      if (shift > .5) cam.setViewOffset(innerWidth, innerHeight, 0, shift, innerWidth, innerHeight);
      else if (cam.view?.enabled) { shift = 0; cam.clearViewOffset(); }
      cam.updateProjectionMatrix();
      const view = draw(dt, t);
      place();
      return view;
    },
  };
}

// Two fingers move the view as over New Angeles (twoFingers in engine/render.js): they slide, zoom and twist it with
// the ground under them, and tilt it when both go up or both go down. MapControls keeps the mouse and the single finger,
// and both fingers while a card is open (locked).

const LATE = 150, STEEP = 1.1, UP = new THREE.Vector3(0, 1, 0);

function twoFingers(cam, ctl, canvas, locked) {
  const pts = new Map(), ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(UP.clone()), was = new THREE.Vector3(), is = new THREE.Vector3(), wasB = new THREE.Vector3(), isB = new THREE.Vector3(), arm = new THREE.Vector3(), orbit = new THREE.Spherical(), right = new THREE.Vector3(), ahead = new THREE.Vector3();
  let first = null, prev = null, mode = null, moved = 0;
  ctl.touches.TWO = -1;

  const pair = () => {
    const [a, b] = pts.values();
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(b.x - a.x, b.y - a.y), a: Math.atan2(b.y - a.y, b.x - a.x), ax: a.x, ay: a.y, bx: b.x, by: b.y };
  };

  // The gesture picks tilt or map once both fingers have moved, or LATE ms after the first one did.

  const pick = (c, at) => {
    const ax = c.ax - first.ax, ay = c.ay - first.ay, bx = c.bx - first.bx, by = c.by - first.by, a = Math.hypot(ax, ay), b = Math.hypot(bx, by);
    if (Math.max(a, b) < 6) return null;
    moved ||= at;
    if (Math.min(a, b) < 6) return at - moved > LATE ? 'map' : null;
    return Math.abs(Math.sin(first.a)) < .77 && Math.abs(ay) > Math.abs(ax) && Math.abs(by) > Math.abs(bx) && ay * by > 0 ? 'tilt' : 'map';
  };

  // The point of the pivot's level under the screen point. Near the horizon it lies too far off to hold on to.

  const ground = (x, y, out) => {
    ray.setFromCamera(ndc.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2), cam);
    plane.constant = -ctl.target.y;
    return ray.ray.intersectPlane(plane, out) && out.distanceTo(cam.position) < 3 * cam.position.distanceTo(ctl.target);
  };

  // A slide by dx, dy pixels, on the ground: as far as one finger's drag in MapControls, 2 x distance x tan(fov / 2) per
  // screen height.

  const slid = (dx, dy, out) => {
    const step = 2 * cam.position.distanceTo(ctl.target) * Math.tan(cam.fov * Math.PI / 360) / canvas.clientHeight;
    right.setFromMatrixColumn(cam.matrixWorld, 0).setY(0).normalize();
    ahead.crossVectors(UP, right);
    return out.set(0, 0, 0).addScaledVector(right, dx * step).addScaledVector(ahead, -dy * step);
  };
  const move = c => {
    const T = ctl.target;
    if (mode === 'tilt') {
      orbit.setFromVector3(arm.subVectors(cam.position, T));
      orbit.phi = clamp(orbit.phi - (c.y - prev.y) * .006, .05, ctl.maxPolarAngle);
      cam.position.copy(T).add(arm.setFromSpherical(orbit));
    } else {

      // From above, the ground under both fingers stays under them. A low view would turn a plain twist into a zoom that
      // way, and a slide toward the horizon into a leap of kilometers. There the fingers' own angle and spread turn and
      // zoom it about the ground between them, or about the pivot where the horizon is too close, and a slide moves the
      // map as far as one finger's drag does.

      let k = prev.d / Math.max(c.d, 1), turn = c.a - prev.a;
      if (ctl.getPolarAngle() < STEEP && ground(prev.ax, prev.ay, was) && ground(prev.bx, prev.by, wasB) && ground(c.ax, c.ay, is) && ground(c.bx, c.by, isB)) {
        k = was.distanceTo(wasB) / Math.max(is.distanceTo(isB), .01);
        turn = Math.atan2(is.z - isB.z, is.x - isB.x) - Math.atan2(was.z - wasB.z, was.x - wasB.x);
      } else {
        if (!ground(c.x, c.y, was)) was.copy(T);
        slid(c.x - prev.x, c.y - prev.y, is).add(was);
      }
      const dist = cam.position.distanceTo(T);
      k = clamp(k, ctl.minDistance / dist, ctl.maxDistance / dist);
      for (const p of [cam.position, T]) p.sub(is).multiplyScalar(k).applyAxisAngle(UP, turn).add(was);
    }
    cam.lookAt(T);
    cam.updateMatrixWorld();
  };

  const start = e => {
    if (e.pointerType !== 'touch' || locked()) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 2) { mode = null; moved = 0; first = prev = pair(); }
  };
  const drag = e => {
    const p = pts.get(e.pointerId);
    if (!p) return;
    p.x = e.clientX; p.y = e.clientY;
    if (pts.size !== 2) return;
    const c = pair();
    if (!mode && (mode = pick(c, e.timeStamp))) prev = c;
    if (mode) { move(c); prev = c; }
  };
  // Lifting one of two fingers hands the pan to the finger that stays, as in New Angeles. MapControls drops to no
  // gesture when a finger lifts, so the staying finger is lifted and pressed again on the canvas alone.

  const end = e => {
    const two = pts.size === 2;
    pts.delete(e.pointerId);
    mode = null;
    if (pts.size === 2) first = prev = pair();
    if (!two || pts.size !== 1 || e.type !== 'pointerup' || locked()) return;
    const [[id, p]] = pts, o = { pointerId: id, pointerType: 'touch', isPrimary: true, clientX: p.x, clientY: p.y, button: 0, buttons: 1 };
    canvas.dispatchEvent(new PointerEvent('pointerup', { ...o, buttons: 0 }));
    canvas.dispatchEvent(new PointerEvent('pointerdown', o));
    pts.set(id, p);
  };
  const listen = f => { canvas[f]('pointerdown', start); window[f]('pointermove', drag); window[f]('pointerup', end); window[f]('pointercancel', end); };

  // For the trackpad: the ground under a screen point, or the pivot near the horizon, and a slide by a wheel event.

  const groundAt = (x, y, out) => ground(x, y, out) ? out : out.copy(ctl.target);
  const slide = e => {
    slid(-e.deltaX, -e.deltaY, arm);
    cam.position.sub(arm);
    ctl.target.sub(arm);
    cam.updateMatrixWorld();
  };
  return { groundAt, slide, on: () => listen('addEventListener'), off: () => { pts.clear(); listen('removeEventListener'); } };
}
