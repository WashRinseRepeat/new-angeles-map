// Large static meshes cut into chunks, so the view and the sun's shadow map skip the chunks they do not see. The land,
// its woods and its props reach many kilometres, while the shadow map covers a square of 1.4 km at most and a street view
// a small wedge. Chunks share the source's geometry data and material, and draw the same pixels.

import * as THREE from 'three';

// chunkGrid(mesh, n, k) cuts a PlaneGeometry mesh of n by n cells into k by k meshes. They share the vertices; each has
// its own part of the index and its own bounds.

export function chunkGrid(mesh, n, k = 8) {
  const { geometry: src, material } = mesh, idx = src.index.array, pos = src.attributes.position, out = [];
  const cut = Array.from({ length: k + 1 }, (_, i) => Math.round(i * n / k));
  for (let b = 0; b < k; b++) for (let a = 0; a < k; a++) {
    const w = cut[a + 1] - cut[a], h = cut[b + 1] - cut[b], part = new Uint32Array(w * h * 6);
    if (!part.length) continue;
    for (let j = 0; j < h; j++) { const s = ((cut[b] + j) * n + cut[a]) * 6; part.set(idx.subarray(s, s + w * 6), j * w * 6); }
    const geo = new THREE.BufferGeometry(), box = new THREE.Box3(), v = new THREE.Vector3();
    for (const [name, at] of Object.entries(src.attributes)) geo.setAttribute(name, at);
    geo.setIndex(new THREE.BufferAttribute(part, 1));
    for (let j = cut[b]; j <= cut[b + 1]; j++) for (let i = cut[a]; i <= cut[a + 1]; i++) box.expandByPoint(v.fromBufferAttribute(pos, j * (n + 1) + i));
    geo.boundingBox = box;
    geo.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
    const chunk = new THREE.Mesh(geo, material);
    chunk.renderOrder = mesh.renderOrder;
    out.push(chunk);
  }
  return out;
}

// chunkInstances(mesh, size) sorts an instanced mesh's instances into squares of size metres, one mesh each.

export function chunkInstances(mesh, size) {
  const cells = new Map(), m = mesh.instanceMatrix.array, c = mesh.instanceColor?.array;
  for (let i = 0; i < mesh.count; i++) {
    const k = `${Math.floor(m[i * 16 + 12] / size)},${Math.floor(m[i * 16 + 14] / size)}`;
    if (!cells.has(k)) cells.set(k, []);
    cells.get(k).push(i);
  }
  return [...cells.values()].map(list => {
    const o = new THREE.InstancedMesh(mesh.geometry, mesh.material, list.length);
    if (c) o.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(list.length * 3), 3);
    list.forEach((i, j) => {
      o.instanceMatrix.array.set(m.subarray(i * 16, i * 16 + 16), j * 16);
      if (c) o.instanceColor.array.set(c.subarray(i * 3, i * 3 + 3), j * 3);
    });
    o.computeBoundingSphere();
    return o;
  });
}
