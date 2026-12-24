// Large static meshes cut into chunks, so the view and the sun's shadow map skip the chunks they do not see. The land,
// its woods and its props reach many kilometres, while the shadow map covers a square of 1.4 km at most and a street view
// a small wedge. Chunks share the source's geometry data and material, and draw the same pixels.

import * as THREE from '../vendor/three/build/three.module.js';

// The side of a square, in metres, for the pieces that span a whole city.

export const PART = 1000;

// Parts too small to see from afar. Each shows within the prop range (showTiles).

export const NEARBY = [];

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

// split(mesh, size) cuts a static mesh, which has no transform of its own, in place into squares of size metres. The mesh
// stays in the scene as the parent of its parts, so hiding or flagging it reaches them all, and draws nothing itself. The
// parts share its vertices and one index sorted by square, and each draws its own stretch of that index. One more child
// draws the whole index. showTiles shows either that one or the parts. userData.whole of a child is the mesh. SPLITS
// holds each split mesh with its children, so a mesh that goes for good must leave it.

export const SPLITS = new Map();
const NOTHING = new THREE.BufferGeometry();
export function split(mesh, size) {
  const src = mesh.geometry, at = src.attributes.position, P = at.array, old = src.index?.array, n = (old ? old.length : at.count) / 3;
  const cells = new Map(), of = new Uint32Array(n), v = (t, c) => (old ? old[t * 3 + c] : t * 3 + c) * 3;
  for (let t = 0; t < n; t++) {
    const a = v(t, 0), b = v(t, 1), c = v(t, 2), key = Math.floor((P[a] + P[b] + P[c]) / 3 / size) * 65536 + Math.floor((P[a + 2] + P[b + 2] + P[c + 2]) / 3 / size);
    let cell = cells.get(key);
    if (!cell) cells.set(key, cell = { id: cells.size, n: 0, box: new THREE.Box3() });
    of[t] = cell.id; cell.n++;
    for (const k of [a, b, c]) { const { min, max } = cell.box; min.x = Math.min(min.x, P[k]); max.x = Math.max(max.x, P[k]); min.y = Math.min(min.y, P[k + 1]); max.y = Math.max(max.y, P[k + 1]); min.z = Math.min(min.z, P[k + 2]); max.z = Math.max(max.z, P[k + 2]); }
  }
  if (cells.size < 2) return mesh;
  const list = [...cells.values()], index = new (at.count > 65535 ? Uint32Array : Uint16Array)(n * 3), next = [];
  let start = 0;
  for (const cell of list) { next.push(cell.start = start); start += cell.n * 3; }
  for (let t = 0; t < n; t++) { const o = next[of[t]]; next[of[t]] += 3; for (let c = 0; c < 3; c++) index[o + c] = v(t, c) / 3; }
  const shared = new THREE.BufferAttribute(index, 1);
  shared.onUploadCallback = (src.index ?? at).onUploadCallback;
  const box = new THREE.Box3();
  for (const cell of list) box.union(cell.box);
  const [all, ...parts] = [{ start: 0, n, box }, ...list].map(cell => {
    const geo = new THREE.BufferGeometry();
    for (const [name, a] of Object.entries(src.attributes)) geo.setAttribute(name, a);
    geo.setIndex(shared);
    geo.setDrawRange(cell.start, cell.n * 3);
    geo.boundingBox = cell.box;
    geo.boundingSphere = cell.box.getBoundingSphere(new THREE.Sphere());
    const part = new THREE.Mesh(geo, mesh.material);
    part.renderOrder = mesh.renderOrder;
    part.layers.mask = mesh.layers.mask;
    part.matrixAutoUpdate = false;
    part.userData.whole = mesh;
    mesh.add(part);
    return part;
  });
  all.visible = false;
  SPLITS.set(mesh, { mesh, all, parts });
  mesh.geometry = NOTHING;
  return mesh;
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
