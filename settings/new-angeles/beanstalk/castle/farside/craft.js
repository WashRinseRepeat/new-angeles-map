// Farside's craft and moving fittings. Every shape is invented. Drives follow Shadow of the Beanstalk: heavy freighters
// run ion drives, so they brake on a dim blue glow and white RCS puffs, not chemical flares.
//
// Craft frame: +z is the nose (or the axis of a canister, cradle or dish), +y the dorsal side. Hulls carry color and
// glow per vertex.
//
//   builder(THREE)                         -> { add(geometry, color, glow), geo() }
//   freighter(THREE, rand), tug(THREE), canister(THREE), collar(THREE), finger(THREE), dish(THREE)   geometries
//   NAV                                    nav and drive light spots per craft, craft frame
//   movers(THREE, list, patch)             one mesh for every mover: list [geometry], one part each. Returns
//                                          { mesh, set(i, matrix, flood), hide(i), flush() }; set takes a castle-space
//                                          matrix and the floodlight irradiance [r, g, b] at the part

import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function builder(THREE) {
  const list = [];
  return {
    add(g, color, glow = 0) {
      g = g.index ? g.toNonIndexed() : g;
      if (g.attributes.uv) g.deleteAttribute('uv');
      const n = g.attributes.position.count, c = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) c.set(color, i * 3);
      g.setAttribute('color', new THREE.BufferAttribute(c, 3));
      g.setAttribute('glow', new THREE.BufferAttribute(new Float32Array(n).fill(glow), 1));
      list.push(g);
      return g;
    },
    geo: () => mergeGeometries(list),
  };
}

const HULL = [.62, .64, .66], DARK = [.16, .17, .19], PALE = [.78, .79, .8], WIN = [1, .86, .62], BLUE = [.45, .65, 1];
const CARGO = [[.5, .26, .14], [.42, .44, .47], [.72, .72, .7], [.26, .31, .4], [.62, .36, .14], [.35, .33, .3]];
const box = (THREE, w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const tubeZ = (THREE, r0, r1, z0, z1, x = 0, y = 0, seg = 16) => new THREE.CylinderGeometry(r1, r0, z1 - z0, seg).rotateX(Math.PI / 2).translate(x, y, (z0 + z1) / 2);

// A bulky ion freighter, about 100 m: a crew block forward, four bays of cargo cans round a spine, and a drive block
// aft with three ion nozzles and two short radiator wings. It is 42 m across the wings, so it fits a cavern's mouth.

export function freighter(THREE, rand) {
  const b = builder(THREE);
  b.add(box(THREE, 22, 13, 16, 0, 2, 40), HULL);
  b.add(box(THREE, 16, 6, 6, 0, 6, 47), PALE);
  b.add(box(THREE, 18, 1.4, .4, 0, 4, 48.3), WIN, 2.4);
  b.add(box(THREE, 18, 1.4, .4, 0, 0, 48.3), WIN, 1.6);
  for (const s of [-1, 1]) b.add(box(THREE, .4, 1.4, 10, s * 11.2, 3, 40), WIN, 1.8);
  b.add(box(THREE, 6, 6, 78, 0, 0, 2), DARK);
  for (const z of [26, 9, -8, -25]) {
    for (const [x, y] of [[-7, -7], [7, -7], [-7, 7], [7, 7]]) b.add(box(THREE, 12.5, 12.5, 15, x, y, z), CARGO[rand() * CARGO.length | 0]);
    b.add(box(THREE, 28, 2, 2, 0, 0, z + 8.2), DARK);
  }
  b.add(box(THREE, 22, 20, 16, 0, 0, -41), DARK);
  b.add(box(THREE, 14, 14, 6, 0, 0, -34), HULL);
  for (const x of [-7, 0, 7]) {
    b.add(tubeZ(THREE, 5, 3.4, -55, -49, x, 0), DARK);
    b.add(tubeZ(THREE, 3, 3, -55.3, -55.1, x, 0), BLUE, 1.2);
  }
  for (const s of [-1, 1]) {
    b.add(box(THREE, 10, .6, 18, s * 16, 0, -38), PALE);
    b.add(box(THREE, 6, 3, 3, s * 13, 0, -38), DARK);
    b.add(box(THREE, 3, 3, 3, s * 11, 9, 46), DARK);
  }
  b.add(box(THREE, 2, 14, 2, 0, 15, 36), DARK);
  return b.geo();
}

// A tug, about 20 m: a boxy body in SEA yellow, a lit cab, two grapple arms forward and four RCS quads.

export function tug(THREE) {
  const b = builder(THREE), Y = [.8, .6, .14];
  b.add(box(THREE, 10, 7, 14, 0, 0, 0), Y);
  b.add(box(THREE, 7, 3, 5, 0, 4.2, 3), PALE);
  b.add(box(THREE, 6, 1.2, .3, 0, 4.4, 5.6), WIN, 2.6);
  b.add(box(THREE, 8, 5, 3, 0, 0, -8.4), DARK);
  for (const s of [-1, 1]) {
    b.add(box(THREE, 1.2, 1.2, 9, s * 3.5, -1, 11), DARK);
    b.add(box(THREE, 3, 1.2, 1.2, s * 2.4, -1, 15.2), DARK);
    for (const z of [-5, 5]) b.add(box(THREE, 1.6, 1.6, 1.6, s * 5.8, 3, z), DARK);
  }
  return b.geo();
}

// A helium-3 cryotank from the Moon, 36 m: a white drum with yellow bands, domed ends and grip rings.

export function canister(THREE) {
  const b = builder(THREE), W = [.82, .83, .85], Yb = [.85, .62, .08];
  b.add(tubeZ(THREE, 6.5, 6.5, -15, 15, 0, 0, 24), W);
  for (const z of [-15, 15]) b.add(new THREE.SphereGeometry(6.5, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, .45, 1).rotateX(Math.sign(z) * Math.PI / 2).translate(0, 0, z), W);
  for (const z of [-9, 9]) b.add(tubeZ(THREE, 6.7, 6.7, z - 1.2, z + 1.2, 0, 0, 24), Yb);
  for (const z of [-15.5, 15.5]) b.add(tubeZ(THREE, 7.2, 7.2, z - .8, z + .8, 0, 0, 24), DARK);
  b.add(box(THREE, 1.2, 1.2, 1.2, 0, 6.6, 0), [1, 1, 1], 4);
  return b.geo();
}

// The catcher's cradle: a collar ring on the pier axis and four fingers that close round a canister. A finger
// pivots at its root on the collar's rim, points along +z and hooks in toward -x.

export function collar(THREE) {
  const b = builder(THREE), Yb = [.85, .62, .08];
  b.add(tubeZ(THREE, 13, 13, -2, 2, 0, 0, 28), DARK);
  b.add(tubeZ(THREE, 13.3, 13.3, -1, 1, 0, 0, 28), Yb);
  for (const a of [0, 1, 2, 3]) b.add(box(THREE, 4, 4, 6, 13 * Math.cos(a * Math.PI / 2 + Math.PI / 4), 13 * Math.sin(a * Math.PI / 2 + Math.PI / 4), -4), DARK);
  b.add(box(THREE, 1.4, 1.4, 1.4, 0, 14, 0), [1, .2, .1], 3);
  return b.geo();
}
export function finger(THREE) {
  const b = builder(THREE);
  b.add(box(THREE, 3, 4, 30, 0, 0, 15), PALE);
  b.add(box(THREE, 7, 3, 3, -2, 0, 29), DARK);
  b.add(box(THREE, 4, 5, 4, 0, 0, 0), DARK);
  return b.geo();
}

// A comms dish, 22 m across, looking along +z, on a yoke whose pivot is the origin.

export function dish(THREE) {
  const b = builder(THREE), pts = [];
  for (let i = 0; i <= 8; i++) { const r = 11 * i / 8; pts.push(new THREE.Vector2(r, r * r / 44)); }
  for (let i = 8; i >= 0; i--) { const r = 11 * i / 8; pts.push(new THREE.Vector2(r, r * r / 44 - .5)); }
  b.add(new THREE.LatheGeometry(pts, 24).rotateX(Math.PI / 2).translate(0, 0, 2), PALE);
  for (const a of [0, 2.1, 4.2]) b.add(new THREE.CylinderGeometry(.25, .25, 10, 4).rotateX(Math.PI / 2).rotateZ(a).translate(4 * Math.cos(a), 4 * Math.sin(a), 7), DARK);
  b.add(box(THREE, 1.6, 1.6, 2.4, 0, 0, 10.5), DARK);
  b.add(box(THREE, 4, 4, 3, 0, 0, 0), DARK);
  return b.geo();
}

// Light spots per craft, craft frame: [x, y, z, r, g, b, size, blink period (0 steady)].

export const NAV = {
  freighter: [[-11.4, 3, 40, 2.2, .1, .06, 3, 0], [11.4, 3, 40, .12, 2.2, .3, 3, 0], [0, 22.5, 36, 3, 3, 3, 3.5, 1.3], [0, -10, -41, 2.4, .2, .1, 3, 1.7]],
  tug: [[-5.2, 0, 0, 2.2, .1, .06, 1.6, 0], [5.2, 0, 0, .12, 2.2, .3, 1.6, 0], [0, 6, -2, 3, 2.6, 1, 1.8, .9]],
  ion: [[-7, 0, -57], [0, 0, -57], [7, 0, -57]],
  rcs: [[-12, 8, 44], [12, -6, 44], [-14, 6, -44], [14, -8, -44]],
};

// Every mover in one mesh. Each part's vertices carry its index; the vertex shader moves them by uPart[index] and
// lights them with the floodlight uPartFlood[index], so berthed craft match the static ones beside them.

export function movers(THREE, list, patch) {
  const n = list.length, geos = list.map((g, i) => {
    g = g.clone();
    g.setAttribute('part', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(i), 1));
    return g;
  });
  const geo = mergeGeometries(geos), mats = Array.from({ length: n }, () => new THREE.Matrix4().makeScale(0, 0, 0)), flood = Array.from({ length: n }, () => new THREE.Vector3());
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .35, roughness: .5 });
  m.onBeforeCompile = s => {
    s.uniforms.uPart = { value: mats };
    s.uniforms.uPartFlood = { value: flood };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nattribute float part;\nattribute float glow;\nuniform mat4 uPart[${n}];\nuniform vec3 uPartFlood[${n}];\nvarying float vGlow;\nvarying vec3 vFlood;`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\nint pi = int(part + .5);\nmat4 pm = uPart[pi];\nobjectNormal = mat3(pm) * objectNormal;\nvGlow = glow;\nvFlood = uPartFlood[pi];`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = (pm * vec4(transformed, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vGlow;\nvarying vec3 vFlood;')
      .replace('#include <lights_fragment_end>', 'irradiance += vFlood;\n#include <lights_fragment_end>')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * vGlow;');
  };
  m.customProgramCacheKey = () => `farside-movers-${n}`;
  m.name = 'farside movers';
  patch?.(m);
  const mesh = new THREE.Mesh(geo, m);
  mesh.name = 'farside movers';
  mesh.frustumCulled = false;
  mesh.userData.moves = true;
  return {
    mesh,
    set(i, mat, f) { mats[i].copy(mat); if (f) flood[i].set(f[0], f[1], f[2]); },
    hide(i) { mats[i].makeScale(0, 0, 0); },
  };
}
