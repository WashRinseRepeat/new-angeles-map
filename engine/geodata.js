// A geometry as plain arrays, which a worker can hand to the page. Its bounds come along, so the page measures nothing.

import * as THREE from '../vendor/three/build/three.module.js';

export function pack(geo) {
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  const { boundingBox: b, boundingSphere: s } = geo;
  return { at: Object.entries(geo.attributes).map(([name, a]) => [name, a.array, a.itemSize]), index: geo.index?.array ?? null,
    box: [...b.min, ...b.max], ball: [...s.center, s.radius] };
}
export function unpack({ at, index, box, ball }) {
  const geo = new THREE.BufferGeometry();
  for (const [name, array, size] of at) geo.setAttribute(name, new THREE.BufferAttribute(array, size));
  if (index) geo.setIndex(new THREE.BufferAttribute(index, 1));
  geo.boundingBox = new THREE.Box3(new THREE.Vector3(...box.slice(0, 3)), new THREE.Vector3(...box.slice(3)));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(...ball.slice(0, 3)), ball[3]);
  return geo;
}

// STAND_IN is an empty geometry. A mesh with it holds a material's place in the scene, so the material's program
// compiles while a worker still works out the shapes.

export const STAND_IN = new THREE.BufferGeometry();
