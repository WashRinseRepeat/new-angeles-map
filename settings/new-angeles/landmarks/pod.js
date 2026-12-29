// The beanpod, the cabin that rides the Beanstalk. Every pod on the map comes from here: the hall and the Root, the
// rides, Midway, the Castle and the two pods in Chakana. It imports no engine code, so the Castle can load it alone.
// The shape is INVENTED: a white capsule 22 m tall and 9 m wide, three decks with a ring of windows each, a cyan
// ring at the top and two lit doors. A cargo pod is the same hull with cargo doors in place of the windows and the doors.
//
//   pieces({ kind, detail })   -> [{ g, key }]          raw geometry by paint key, for a caller with its own paint
//   beanpod({ kind, detail })  -> { body, lit, r, h }   painted geometry round the pod's middle, +y up
//   climber({ detail })        -> { body, lit, pod, r, h }   a drive frame with a pod below it
//   hullMaterial(o), litMaterial(o)                     the pod's two materials. Both read the vertex colors
//   fadePod(mats, k)                                    fades those materials to opacity k
//   lod([body, lit], near, far)                         swaps two InstancedMeshes' geometry by the camera's distance
//
// kind is 'cabin' or 'cargo'. detail is 'near' (about 2,600 triangles), 'far' (750) or 'rows' (250, for pods parked by the
// hundred). In a pod's own frame +x faces away from the tether. The hall's door faces
// +z and the port, the door the gangways reach at Midway and the Castle, faces +x.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// DECKS are the floors' heights from the pod's middle. A window runs from SILL to HEAD over its floor. HANG is the
// pod's middle in the climber's frame and SEAT the rider's eye from there: up from the middle, and out toward the view.

export const R = 4.5, H = 11, DECKS = [-5.6, -1.2, 3.2], SILL = 1, HEAD = 2.7, HANG = [0, -17.85, 10.1], SEAT = { y: -4.25, out: 3.6 };
export const DOOR = { half: .24, y: -4.1, h: 2.8 };

// A cargo pod's arms reach REACH meters from its middle, onto a rail that stands 10.8 m from it.

export const REACH = 10.4;

export const GLOW = { WARM: [1.7, 1.25, .8], WHITE: [2.4, 2.4, 2.6], CYAN: [.35, 1.4, 2.2], GREEN: [.3, 2.2, .7] };
const PAINT = {
  hull: [.6, .62, .66], steel: [.05, .058, .072], dark: [.022, .026, .034], post: [.75, .36, .02], leaf: [.4, .42, .46],
  window: GLOW.WARM, door: [1.9, 1.65, 1.25], port: [1.9, 1.65, 1.25], cyan: GLOW.CYAN, amber: [1.3, .62, .08], white: GLOW.WHITE, warm: GLOW.WARM, green: GLOW.GREEN, red: [3, .2, .1],
};
const LIT = new Set(['window', 'door', 'port', 'cyan', 'amber', 'white', 'warm', 'green', 'red']);
const DETAIL = {
  near: { seg: 32, cap: 6, tube: 4, panes: 20 },
  far: { seg: 18, cap: 3, tube: 0, panes: 20 },
  rows: { seg: 10, cap: 2, tube: 0, panes: 10 },
};
const TAU = Math.PI * 2, OUT = .09;

// A panel on the hull from angle a - w to a + w and height y0 to y1, off m proud. Angles run from the door.

function panel(a, w, y0, y1, off, seg = 1) {
  const g = new THREE.PlaneGeometry(1, y1 - y0, seg, 1), p = g.attributes.position, n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const b = a + p.getX(i) * 2 * w, s = Math.sin(b), c = Math.cos(b);
    p.setXYZ(i, s * (R + off), p.getY(i) + (y0 + y1) / 2, c * (R + off)); n.setXYZ(i, s, 0, c);
  }
  return g;
}
const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

export function pieces({ kind = 'cabin', detail = 'near' } = {}) {
  const { seg, cap, tube, panes } = DETAIL[detail], out = [], put = (key, g) => out.push({ g, key });
  const ring = (key, y, t, off) => put(key, tube
    ? new THREE.TorusGeometry(R + off, t, tube, seg).rotateX(Math.PI / 2).translate(0, y, 0)
    : new THREE.CylinderGeometry(R + off + t, R + off + t, 2.4 * t, seg, 1, true).translate(0, y, 0));
  put('hull', new THREE.CapsuleGeometry(R, 2 * (H - R), cap, seg));
  if (detail !== 'rows') for (const y of DECKS) ring('steel', y - .15, .13, .08);
  ring('cyan', 7.3, .13, .1);

  if (kind === 'cargo') {
    // Four pairs of tall doors in a dark frame, an amber lamp over each, and two arms that reach the heavy track's rail.

    for (let k = 0; k < 4; k++) {
      const a = k * TAU / 4;
      put('dark', panel(a, .42, -5.5, 5.6, OUT, 4));
      if (detail === 'rows') { put('leaf', panel(a, .36, -5.1, 5.2, OUT + .08, 4)); continue; }
      for (const s of [-1, 1]) {
        put('leaf', panel(a + s * .2, .17, -5.2, 5.3, OUT + .06, 2));
        put('post', panel(a + s * .45, .03, -5.5, 5.6, OUT + .03));
      }
      put('amber', panel(a, .3, 5.85, 6.15, OUT));
    }
    if (detail !== 'rows') for (const y of [-4, 4]) put('steel', box(REACH - R + .5, 1.6, 1.6, -(REACH + R - .5) / 2, y, 0));
    return out;
  }

  // Panes stand half a step off each door's middle, so they clear its frame, and one stands before the rider's seat.

  const step = TAU / panes, w = .125 * 20 / panes;
  DECKS.forEach((d, i) => {
    for (let k = 0; k < panes; k++) {
      const a = (k + .5) * step;
      if (i === 0 && Math.min(a, TAU - a, Math.abs(a - TAU / 4)) - w < DOOR.half + .06) continue;
      put('window', panel(a, w, d + SILL, d + HEAD, OUT));
    }
  });
  for (const [key, a] of [['door', 0], ['port', TAU / 4]]) {
    put(key, panel(a, DOOR.half, DOOR.y - DOOR.h / 2, DOOR.y + DOOR.h / 2, OUT + .01, 2));
    if (detail !== 'rows') for (const s of [-1, 1]) put('post', panel(a + s * (DOOR.half + .03), .03, DOOR.y - DOOR.h / 2 - .1, DOOR.y + DOOR.h / 2 + .2, OUT + .06));
  }
  return out;
}

function paint({ g, key }) {
  g = g.index ? g.toNonIndexed() : g;
  g.deleteAttribute('uv');
  const n = g.attributes.position.count, c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.set(PAINT[key], i * 3);
  return g.setAttribute('color', new THREE.BufferAttribute(c, 3));
}
const bake = (list, lit) => mergeGeometries(list.filter(p => LIT.has(p.key) === lit).map(paint));

export function beanpod(o) {
  const list = pieces(o);
  return { body: bake(list, false), lit: bake(list, true), r: R, h: H };
}

// A climber is a drive frame that clamps the ribbon, with one pod hanging below it. Its origin sits on the ribbon's
// axis and its frame on the +z face. The frame scales with the ribbon by CLIMBER_SCALE, so the grips close round the
// edge cables at x = ±5.88. A hanger holds the pod's top, and a spine runs down its tether side. Lit strips run on
// the grips and the frame, with a red light to port and a green one to starboard.

export const CLIMBER_SCALE = .7;
export function climber({ detail = 'near' } = {}) {
  const S = CLIMBER_SCALE, [, PY, PZ] = HANG, frame = [], grips = [];
  const fit = (key, w, h, d, x, y, z, into = frame) => into.push({ key, g: box(w * S, h * S, d * S, x * S, y * S, z) });
  fit('steel', 22, 6, 3, 0, 0, 3.2);
  fit('steel', 18, 3, 7, 0, 4.4, 5);
  fit('steel', 4, 3, (PZ - 1.7) / S, 0, -4.5, (PZ + 4.3) / 2);
  fit('white', 17, .6, .4, 0, 6, 5 + 3.5 * S + .15);
  fit('red', .8, .8, .8, -11.4, 0, 3.2); fit('green', .8, .8, .8, 11.4, 0, 3.2);
  frame.push({ key: 'steel', g: box(2.6, 4, 2.6, 0, PY + H + 1, PZ) }, { key: 'steel', g: box(2.4, 17.4, 2.2, 0, PY + 5.7, PZ - R - .8) });
  for (const s of [-1, 1]) { fit('steel', 5, 9, 6, s * 8.4, 0, .8 * S, grips); fit('warm', .3, 7, 4, s * 10.95, 0, .8 * S, grips); }
  const pod = pieces({ detail }).map(({ g, key }) => ({ key, g: g.rotateY(-Math.PI / 2).translate(0, PY, PZ) }));
  const copy = list => list.map(({ g, key }) => ({ key, g: g.clone() })), all = [...frame, ...pod];
  return {
    body: bake([...copy(grips), ...copy(all)], false), lit: bake([...grips, ...all], true), pod: HANG, r: R, h: H,
  };
}

export const hullMaterial = (o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .25, roughness: .45, ...o });
export const litMaterial = (o = {}) => new THREE.MeshBasicMaterial({ vertexColors: true, ...o });

// Fades a pod's materials to opacity k. three.js builds a solid and a see-through program, and picks one only when the
// material updates, so a flip without needsUpdate draws the pod solid at any opacity.

export function fadePod(mats, k) {
  for (const m of mats) {
    if (m.transparent !== k < 1) { m.transparent = k < 1; m.needsUpdate = true; }
    m.opacity = k;
  }
}

// Both meshes draw near while any pod stands within dist meters of the camera at a 50° view, and far otherwise. The
// swap shows from the next frame on.

const _p = new THREE.Vector3(), _c = new THREE.Vector3(), _m = new THREE.Matrix4();
export function lod(meshes, near, far, dist = 350) {
  const [body, lit] = meshes, set = g => { if (body.geometry !== g.body) { body.geometry = g.body; lit.geometry = g.lit; } };
  set(far);
  body.onBeforeRender = (r, s, cam) => {
    const D = dist * Math.tan(25 * Math.PI / 180) / Math.tan((cam.fov ?? 50) * Math.PI / 360);
    _c.setFromMatrixPosition(cam.matrixWorld).applyMatrix4(_m.copy(body.matrixWorld).invert());
    const a = body.instanceMatrix.array;
    let close = false;
    for (let i = 0; i < body.count && !close; i++) {
      const k = i * 16;
      close = (a[k] || a[k + 1] || a[k + 2]) && _p.set(a[k + 12], a[k + 13], a[k + 14]).distanceToSquared(_c) < D * D;
    }
    set(close ? near : far);
  };
}
