// Exploring the colony on the Moon. The camera moves freely over the ground, as over New Angeles: drag slides, right-
// drag or two fingers turn and tilt, the wheel or a pinch zooms. A label flies to its landmark and opens its card, and
// closing the card flies back. It gives beanstalk.js the same calls as midway.js explore().

import * as THREE from 'three';
import { MapControls } from 'three/addons/controls/MapControls.js';
import { EARTH, EARTH_WIDE, RM, SUN } from './ground.js';
import { DISTRICTS } from './layout.js';
import { panels } from '../panels.js';

const { clamp, smootherstep: smoother } = THREE.MathUtils, $ = id => document.getElementById(id);

// Labels of minor places wait until the camera is this close, in meters. NEAR is the camera's least distance from its
// pivot, unless the open card's place sets its own (min).

const MINOR = 7000, NEAR = 70;
const HEADS = new Set(Object.values(DISTRICTS).map(d => d.head));

export function explore(body, far, canvas, fov) {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(fov, innerWidth / innerHeight, 2, 4e6), ctl = new MapControls(cam, canvas);
  Object.assign(ctl, { enabled: false, enableDamping: true, dampingFactor: .08, minDistance: NEAR, maxDistance: body.maxDistance ?? 15000, maxPolarAngle: 88.5 * Math.PI / 180, zoomToCursor: true });
  const earth = EARTH.clone().multiplyScalar(384400), under = new THREE.Vector3(), v = new THREE.Vector3(), home = { pos: new THREE.Vector3(), quat: new THREE.Quaternion() };
  let fly = null, chosen = null, before = null, dragged = false, down = null;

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
    el.onclick = () => dragged || select(p);
    layer.append(el);
    return { p, el, w: text.length * 6.6 + 10, d: 0, on: false };
  });
  function select(p, back = false) {
    if (p && !chosen) before = now();
    if (!p && back && before) to(before);
    if (!p) before = null;
    chosen = p;
    if (card) card.hidden = !p;
    if (!p) return;
    const T = p.look ?? p.at;
    to({ T, C: eye(T, { ...p.view, dist: Math.max(p.view?.dist ?? 900, p.min ?? NEAR) }) });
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
  // already showing come first, then the nearest. A main place near the edge of a narrow screen slides its text in, and
  // the dot stays on the place.

  function place() {
    const shown = [...covers()];
    cam.updateMatrixWorld();
    for (const l of labels) l.d = cam.position.distanceTo(l.p.at);
    labels.sort((a, b) => (a.p === chosen ? -1 : b.p === chosen ? 1 : a.p.pri - b.p.pri || b.on - a.on || a.d - b.d));
    for (const l of labels) {
      v.copy(l.p.at).project(cam);
      const px = (v.x + 1) / 2 * innerWidth, half = l.w / 2 + 5, x = l.p.pri < 1 && Math.abs(v.x) < 1 ? clamp(px, half, innerWidth - half) : px;
      const y = (1 - v.y) / 2 * innerHeight, r = [x - l.w / 2 - 4, y - 24, x + l.w / 2 + 4, y + 2];
      const behind = v.z > 1 || Math.abs(v.x) > 1.3 || Math.abs(v.y) > 1.3, mine = l.p === chosen;
      const edge = r[0] < 0 || r[2] > innerWidth || r[1] < 0 || r[3] > innerHeight;
      const off = behind || (!mine && (edge || (l.p.pri > 1 && l.d > MINOR)));
      l.on = !off && !shown.some(s => r[0] < s[2] && r[2] > s[0] && r[1] < s[3] && r[3] > s[1]);
      l.el.classList.toggle('off', !l.on);
      l.el.classList.toggle('on', mine);
      if (l.on) shown.push(r);
      if (l.p.pri < 1) l.el.style.setProperty('--dx', `${(px - x).toFixed(1)}px`);
      if (!behind) l.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
    }
  }

  // Any press or wheel stops a flight, so the visitor always has the camera.

  const press = e => { fly = null; down = [e.clientX, e.clientY]; }, lift = e => { dragged = !!down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6; };
  const keys = e => { if (e.key === 'Escape' && chosen && !e.target.closest?.('input, textarea, select')) select(null, true); }, wheel = () => { fly = null; };
  const listen = add => { const f = add ? 'addEventListener' : 'removeEventListener'; canvas[f]('pointerdown', press); window[f]('pointerup', lift); window[f]('keydown', keys); canvas[f]('wheel', wheel, { passive: true }); };

  return {
    scene, cam, layer, select,
    home() { select(null); to(homeView()); },

    // Where the camera stands, for the guided tour (engine/onboard.js).

    look: () => ({ t: ctl.target.clone(), d: cam.position.distanceTo(ctl.target), a: ctl.getAzimuthalAngle(), p: ctl.getPolarAngle() }),

    // A district's view from layout.js, drawn back on a narrow screen.

    view(w) {
      select(null);
      const T = new THREE.Vector3(w.tx, body.at(w.tx, w.tz) + 60, w.tz);
      to({ T, C: eye(T, { ...w, dist: Math.min(ctl.maxDistance, w.dist * Math.max(1, .8 / cam.aspect)) }) });
    },
    save: now,
    restore({ C, T }) { fly = null; cam.position.copy(C); ctl.target.copy(T); ctl.update(); },
    // pos and quat are the flight's last view. The pivot goes where that view meets the ground, so nothing jumps.

    enter(pos, quat) {
      scene.add(body.group);
      body.group.visible = true;
      cam.aspect = innerWidth / innerHeight;
      const h = homeView();
      const look = quat && new THREE.Vector3(0, 0, -1).applyQuaternion(quat), run = look && look.y < -.02 ? Math.min(6000, (pos.y - body.at(pos.x, pos.z) - 40) / -look.y) : 1500;
      this.restore(look ? { C: pos, T: pos.clone().addScaledVector(look, run) } : h);
      ctl.enabled = true;
      if (card) {
        card.querySelector('.close').onclick = () => select(null, true);
        card.querySelector('.cmin').onclick = e => { e.currentTarget.textContent = card.classList.toggle('min') ? '+' : '–'; };
      }
      listen(true);
      layer.hidden = false;
    },
    exit() { ctl.enabled = false; fly = null; select(null); listen(false); layer.hidden = true; },
    resize() { cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); },

    // The current light mode's exposure and bloom. The flight ends on the same values.

    exposure: () => body.tune?.exposure.value ?? 1,
    bloom: o => Object.assign(o, body.bloom),
    frame(dt, t) {
      if (fly) {
        fly.t = Math.min(1, fly.t + dt / fly.d);
        const k = smoother(fly.t, 0, 1), hop = Math.sin(Math.PI * k) * Math.min(500, fly.from.C.distanceTo(fly.C) * .12);
        cam.position.lerpVectors(fly.from.C, fly.C, k).y += hop;
        ctl.target.lerpVectors(fly.from.T, fly.T, k);
        if (fly.t >= 1) fly = null;
      }

      // The pivot stays over the colony and on its ground, and the eye stays off the ground.

      const T = ctl.target, r = Math.hypot(T.x, T.z), reach = body.reach ?? 8500;
      if (r > reach) { v.set(T.x, 0, T.z).multiplyScalar(reach / r - 1); T.add(v); cam.position.add(v); }

      // A camera closer than the limit, after a card with a smaller one, may back off but come no closer.

      ctl.minDistance = fly ? 0 : Math.min(chosen?.min ?? NEAR, cam.position.distanceTo(T));
      ctl.update();
      const floor = body.at(cam.position.x, cam.position.z) + 5;
      if (cam.position.y < floor) cam.position.y = floor;
      cam.near = clamp((cam.position.y - floor) * .07, 1.2, 60);
      cam.updateProjectionMatrix();
      body.update(t, dt, cam);
      const sun = far.sail(cam, { earth, sun: body.sun ?? SUN, block: { at: under.set(-cam.position.x, -RM - cam.position.y, -cam.position.z).divideScalar(1000), r: RM / 1000 - 1.5 }, belt: 0, wide: EARTH_WIDE, stars: .8 });
      place();
      return { sun };
    },
  };
}
