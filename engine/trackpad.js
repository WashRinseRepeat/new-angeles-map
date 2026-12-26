// Trackpads, as on a MacBook: two fingers slide the map, a pinch zooms about the cursor, and ⌥ with two fingers
// turns and tilts. Browsers send the slide as a wheel event and the pinch as a wheel event with ctrlKey.
// Safari also sends pinch and twist as gesture events. A mouse wheel keeps MapControls' zoom.
// A mouse wheel sends notches: line steps, whole steps of 40 px or more, or in Chrome on macOS multiples of
// 4.000244140625 px. Under fractional display scaling Chrome's whole steps carry float noise, as -120.00000204 at
// 140 %, so a step within .001 px of a whole number counts. A trackpad slide starts with small pixel steps or a
// sideways part. Each burst of wheel events keeps the device it started with, so a slow trackpad tail never turns
// into a zoom.

import * as THREE from 'three';

const { clamp } = THREE.MathUtils, UP = new THREE.Vector3(0, 1, 0);
const MAC_NOTCH = 4.000244140625;
const notch = e => e.deltaMode !== 0 || e.deltaY !== 0 && (e.deltaY % MAC_NOTCH === 0
  || Math.abs(e.deltaY - Math.round(e.deltaY)) < .001 && Math.abs(e.deltaY) >= 40);
export const padLike = e => e.ctrlKey || e.deltaX !== 0 || !notch(e);

// The city and the Moon share this. It acts while ctl is enabled. locked() is true while an open card holds the orbit,
// groundAt(x, y, out) finds the ground under a screen point, and slide(e) moves the map by a wheel event.

export function trackpad(el, camera, ctl, { locked, groundAt, slide }) {
  const at = new THREE.Vector3(), arm = new THREE.Vector3(), orbit = new THREE.Spherical();
  const settle = () => { camera.lookAt(ctl.target); camera.updateMatrixWorld(); };
  const zoomAbout = (p, k) => {
    const dist = camera.position.distanceTo(ctl.target);
    k = clamp(k, ctl.minDistance / dist, ctl.maxDistance / dist);
    for (const v of [camera.position, ctl.target]) v.sub(p).multiplyScalar(k).add(p);
    settle();
  };
  const turnAbout = (p, a) => {
    for (const v of [camera.position, ctl.target]) v.sub(p).applyAxisAngle(UP, a).add(p);
    settle();
  };

  // While locked, a pinch zooms toward the target and a slide turns the view. at is a copy of the target, because
  // zoomAbout and turnAbout move the target too.

  const hold = e => locked() ? at.copy(ctl.target) : groundAt(e.clientX, e.clientY, at);
  let pad = false, padUntil = 0, gesture = null;
  addEventListener('wheel', e => {
    if (e.target !== el || !ctl.enabled) return;
    const t = performance.now();
    if (t > padUntil) pad = padLike(e);
    padUntil = t + 250;
    ctl.enableZoom = !pad;
    if (!pad) return;
    e.preventDefault();
    if (e.ctrlKey) {
      if ((locked() || !gesture) && hold(e)) zoomAbout(at, Math.exp(e.deltaY * .01));
      return;
    }
    if (e.altKey || locked()) {
      turnAbout(at.copy(ctl.target), e.deltaX * .005);
      orbit.setFromVector3(arm.subVectors(camera.position, ctl.target));
      orbit.phi = clamp(orbit.phi - e.deltaY * .004, .05, ctl.maxPolarAngle);
      camera.position.copy(ctl.target).add(arm.setFromSpherical(orbit));
      settle();
      return;
    }
    slide(e);
  }, { capture: true, passive: false });
  el.addEventListener('gesturestart', e => { e.preventDefault(); gesture = { s: 1, r: 0 }; });
  el.addEventListener('gesturechange', e => {
    e.preventDefault();
    if (!gesture || !ctl.enabled || !hold(e)) return;
    zoomAbout(at, gesture.s / e.scale);
    turnAbout(at, (e.rotation - gesture.r) * Math.PI / 180);
    gesture = { s: e.scale, r: e.rotation };
  });
  el.addEventListener('gestureend', e => { e.preventDefault(); gesture = null; });
}
