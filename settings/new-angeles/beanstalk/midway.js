// Exploring Midway Station. The tether stays vertical and Earth stays below, so the station reads like a tower
// and the camera never rolls. Drag turns round a pivot, right-drag, Shift-drag or two fingers slide it along the
// tether, and the wheel or a pinch zooms. A label flies the pivot to its landmark. Up close, a landmark worth
// seeing inside opens by itself, cut on the side facing the camera.

import * as THREE from 'three';
import { GEO, SUN } from './space.js';

const clampN = THREE.MathUtils.clamp, $ = id => document.getElementById(id);

export function explore(mw, far, canvas, fov) {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(fov, 1, 1, 4e5);

  // Midway holds the first light: the sun just past Earth's northern limb lights the station from below, and the
  // side away from it shows only its own lights.

  const sun = new THREE.DirectionalLight(0xfff0dc, 2.2);
  sun.position.copy(SUN).multiplyScalar(1000);
  scene.add(sun, new THREE.HemisphereLight(0x33476e, 0x1a1208, .45));
  const { top, bottom } = mw, span = top - bottom;

  // The tether runs through the station's core, as wide as the climb's ribbon, with a thread that stays visible
  // far off. The thread stops short of the station, where a line one pixel wide would flicker between the decks.

  scene.add(new THREE.Mesh(new THREE.BoxGeometry(10.5, 4e5, 2.6), new THREE.MeshStandardMaterial({ color: 0x3a4652, roughness: .5, metalness: .4 })));
  const thread = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints([-GEO * 1000, bottom - 60, top + 60, 3.4e7].map(y => new THREE.Vector3(0, y, 0))),
    new THREE.LineBasicMaterial({ color: new THREE.Color(.35, .75, 1).multiplyScalar(1.6), transparent: true, opacity: .5 }));
  thread.frustumCulled = false;
  scene.add(thread);

  // ---------- an orbit round a pivot that slides along the tether or sits on a landmark ----------

  const PIVOT = 700;

  const homeOf = () => ({ az: 1.3, pol: mw.home.pol, dist: span * mw.home.k * Math.max(1, .9 / cam.aspect), px: 0, py: mw.home.py, pz: 0 });
  const ctl = homeOf(), goal = homeOf(), pts = new Map(), pivot = new THREE.Vector3(), v = new THREE.Vector3();
  let slide = false, pinch = 0, on = false;

  // The orbit keeps its polar angle off the poles. A start past those limits, such as the pod's view up into the
  // station, keeps its angle until a drag brings it back inside.

  const POL = [.15, Math.PI - .15];
  const turnBy = dy => { goal.pol = clampN(goal.pol - dy * .005, Math.min(POL[0], goal.pol), Math.max(POL[1], goal.pol)); };
  const slideBy = dy => { goal.py = clampN(goal.py + dy * goal.dist * .0018, bottom - 200, top + 200); };
  const handlers = {
    contextmenu: e => e.preventDefault(),
    pointerdown: e => {
      canvas.setPointerCapture(e.pointerId);
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY });
      slide = e.button === 2 || e.shiftKey;
      if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); }
    },
    pointermove: e => {
      const p = pts.get(e.pointerId);
      if (!p) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      p.x = e.clientX; p.y = e.clientY;
      if (pts.size === 2) {
        const [a, b] = [...pts.values()], n = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch) goal.dist = clampN(goal.dist * pinch / n, 40, 16000);
        pinch = n;
        slideBy(dy * .5);
      } else if (slide) slideBy(dy);
      else { goal.az += dx * .005; turnBy(dy); }
    },
    pointerup: e => { pts.delete(e.pointerId); pinch = 0; },
    pointercancel: e => { pts.delete(e.pointerId); pinch = 0; },
    wheel: e => { e.preventDefault(); goal.dist = clampN(goal.dist * Math.exp(e.deltaY * .0012), 40, 16000); },
    keydown: e => {
      if (e.target.closest?.('input, textarea, select')) return;
      const k = { ArrowUp: 40, KeyW: 40, ArrowDown: -40, KeyS: -40 }[e.code], a = { ArrowLeft: .08, KeyA: .08, ArrowRight: -.08, KeyD: -.08 }[e.code];
      if (k) goal.py = clampN(goal.py + k, bottom - 200, top + 200);
      if (a) goal.az += a;
    },
  };

  // ---------- labels and card ----------

  const layer = $('bsLabels'), card = $('bsCard');
  const labels = mw.places.map(p => {
    const el = document.createElement('div');
    el.className = `lbl${p.pri > 1 ? ' minor' : ''}`;
    el.textContent = p.name;
    el.onclick = () => select(p);
    layer.append(el);
    return { p, el, w: p.name.length * 6.6 + 10 };
  });
  let chosen = null;

  // Landmarks under the deck are seen from below, the rest from a little above.

  function select(p) {
    chosen = p;
    card.hidden = !p;
    if (!p) return;
    const size = !p.m ? 700 : p.open ? 460 : p.pri > 1 ? 420 : 620;
    Object.assign(goal, { px: p.at.x, py: p.at.y, pz: p.at.z, dist: size, pol: p.at.y < mw.under ? 1.95 : 1.25, az: Math.atan2(p.at.z, p.at.x) + .45 });
    card.querySelector('h3').textContent = p.name;
    card.querySelector('p').textContent = p.text;
  }
  card.querySelector('.x').onclick = () => select(null);

  // ---------- landmarks that open up close ----------

  // A landmark worth seeing inside opens when the camera is close and the pivot sits in or near it. The smallest
  // such landmark wins, so Ops opens inside the concourse's bounds. The cut runs through its center, or through
  // the room itself when it sits inside the station.

  const openable = mw.places.filter(p => p.open), openPlane = new THREE.Plane(), openAt = new THREE.Vector3();
  let opened = null;
  function open(p) {
    const m = p?.m ?? null;
    if (m === opened) return;
    for (const o of opened ? [opened, ...opened.parts] : []) { o.sections.visible = false; for (const i of o.inner ?? []) i.visible = false; }
    for (const mat of opened?.clip ?? []) { mat.clippingPlanes = []; mat.needsUpdate = true; }
    opened = m;
    if (!p) return;
    p.inside ? openAt.copy(p.at) : p.box.getCenter(openAt);
    for (const mat of m.clip) { mat.clippingPlanes = [openPlane]; mat.needsUpdate = true; }
    for (const o of [m, ...m.parts]) { o.sections.visible = true; for (const i of o.inner ?? []) i.visible = true; }
  }
  const size = b => b.getSize(v).lengthSq();
  function autoOpen() {
    const hit = ctl.dist < (opened ? 900 : 720) && openable.filter(p => p.box.containsPoint(pivot)).sort((a, b) => size(a.box) - size(b.box))[0];
    open(hit || null);
    if (!opened) return;
    openPlane.normal.set(cam.position.x - openAt.x, 0, cam.position.z - openAt.z).normalize().negate();
    openPlane.constant = -openPlane.normal.dot(openAt);
  }

  // ---------- frame ----------

  // Labels: the chosen one first, then landmarks before minor places, then labels already showing, nearest first.
  // A label that would overlap a placed one fades out until it has room. Showing labels go first, so two labels
  // that overlap do not take turns. Minor labels wait until the camera is close. Each label moves by a transform,
  // set from this frame's camera.

  const order = labels.map(l => ({ l, d: 0, on: false })), shown = [];
  function place() {
    shown.length = 0;
    cam.updateMatrixWorld();
    for (const o of order) o.d = cam.position.distanceTo(o.l.p.at);
    order.sort((a, b) => (a.l.p === chosen ? -1 : b.l.p === chosen ? 1 : a.l.p.pri - b.l.p.pri || b.on - a.on || a.d - b.d));
    for (const o of order) {
      const { p, el, w } = o.l;
      v.copy(p.at).project(cam);
      const x = (v.x + 1) / 2 * innerWidth, y = (1 - v.y) / 2 * innerHeight, rect = [x - w / 2 - 4, y - 24, x + w / 2 + 4, y + 2];
      const hit = shown.some(r => rect[0] < r[2] && rect[2] > r[0] && rect[1] < r[3] && rect[3] > r[1]);
      const behind = v.z > 1 || Math.abs(v.x) > 1.3 || Math.abs(v.y) > 1.3;
      o.on = !behind && !hit && !(p.pri > 1 && p !== chosen && ctl.dist > 1600) && !(p.inside && opened !== p.m);
      el.classList.toggle('off', !o.on);
      el.classList.toggle('on', p === chosen);
      if (behind) continue;
      if (o.on) shown.push(rect);
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
    }
  }

  return {
    scene, cam,
    home() { Object.assign(goal, homeOf()); select(null); },
    select,

    // Takes over from a camera at pos, turned by quat, in station coordinates, and holds that view: the orbit's
    // pivot is the point on the line of sight nearest the tether, and the view moves only when the visitor moves
    // it. The docked pod joins the station. Without a camera the view starts at home.

    enter(pos, quat, pod) {
      on = true;
      scene.add(mw.group);
      mw.group.position.set(0, 0, 0);
      mw.group.visible = true;
      if (pod) { scene.add(pod); pod.position.set(0, mw.dockY, 0); }
      cam.aspect = innerWidth / innerHeight;
      cam.updateProjectionMatrix();
      if (pos) {
        v.set(0, 0, -1).applyQuaternion(quat);
        const flat = v.x * v.x + v.z * v.z, s = flat > 1e-4 ? clampN(-(pos.x * v.x + pos.z * v.z) / flat, 40, 4000) : PIVOT;
        pivot.copy(pos).addScaledVector(v, s);
        v.copy(pos).sub(pivot);
        Object.assign(ctl, { px: pivot.x, py: pivot.y, pz: pivot.z, dist: s, pol: Math.acos(clampN(v.y / s, -1, 1)), az: Math.atan2(v.z, v.x) });
      } else Object.assign(ctl, homeOf());
      Object.assign(goal, ctl);
      for (const [k, f] of Object.entries(handlers)) (k === 'keydown' ? window : canvas).addEventListener(k, f, { passive: !['wheel', 'contextmenu'].includes(k) });
      layer.hidden = false;
    },
    exit() {
      on = false;
      select(null); open(null);
      for (const [k, f] of Object.entries(handlers)) (k === 'keydown' ? window : canvas).removeEventListener(k, f);
      layer.hidden = true;
      pts.clear();
    },
    resize() { cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); },

    // Steps the orbit and the station. Returns the far scene's view, for the exposure.

    frame(dt, now) {
      const k = 1 - Math.exp(-dt * 6);
      for (const key of Object.keys(ctl)) ctl[key] += (goal[key] - ctl[key]) * k;
      pivot.set(ctl.px, ctl.py, ctl.pz);
      cam.position.set(Math.sin(ctl.pol) * Math.cos(ctl.az), Math.cos(ctl.pol), Math.sin(ctl.pol) * Math.sin(ctl.az)).multiplyScalar(ctl.dist).add(pivot);
      cam.lookAt(pivot);
      cam.near = clampN(ctl.dist * .004, .5, 20);
      cam.updateProjectionMatrix();
      autoOpen();
      mw.update(now);
      const view = far.update(cam, GEO * 1000 + cam.position.y);
      if (on) place();
      return view;
    },
  };
}
