// The ground map's settings, and on a relief the grid its surface is laid on. Nothing here touches the page, so a worker
// lays the grid (landjob.js) while the page goes on.

import * as THREE from '../vendor/three/build/three.module.js';
import { CITY } from './core.js';
import { pack } from './geodata.js';
import { RELIEF, terrainAt, wallPlan } from './relief.js';
import { SETTING } from './setting.js';

export const G = SETTING.look.groundMap && {
  px: .75, paved: { main: 7, major: 5 }, pavedSites: [], track: 3.5, cell: .38, mesh: 1.25, lod: [[700, 2], [1600, 4]], lodError: .5, wall: [.3, .28, .25], edge: 0, gardens: [],
  cobble: [.24, .22, .2], earth: [.2, .16, .11], yard: [.17, .14, .1], grass: [.1, .15, .06], ...SETTING.look.groundMap,
};

// On a relief the ground is a grid in 48 m tiles, laid only where a ward or a street is near, each vertex at the
// ground's height there. Lot edges fall between vertices, so the grid leans across them for a cell; the retaining
// walls stand over that lean.
//
// Far from the camera the grid gets coarser. Tiles group into chunks of 8 by 8, and the index buffer holds each
// chunk once per level of detail. A level merges cells by a stride that divides a tile's cells. A tile takes the
// coarser cells only where they stay within lodError of the full grid, so lot platforms, walls and moat banks keep
// every cell. A skirt hangs under each tile edge whose two sides can differ, so no crack opens between levels.
// Coarse cells keep the full grid's normals, so the light does not jump when a chunk changes level.

const TILE = 48, CHUNK = 8;
function draped() {
  const keep = new Set(), key = (i, j) => `${i},${j}`, pad = 45;
  const near = (x, z, r) => {
    for (let i = Math.floor((x - r) / TILE); i <= Math.floor((x + r) / TILE); i++)
      for (let j = Math.floor((z - r) / TILE); j <= Math.floor((z + r) / TILE); j++) keep.add(key(i, j));
  };
  for (const L of Object.values(CITY.streets).flat()) for (const [x, z] of L) near(x, z, 12);
  for (const { poly } of CITY.districts) {
    const xs = poly.map(p => p[0]), zs = poly.map(p => p[1]);
    for (let i = Math.floor((Math.min(...xs) - pad) / TILE); i <= Math.floor((Math.max(...xs) + pad) / TILE); i++)
      for (let j = Math.floor((Math.min(...zs) - pad) / TILE); j <= Math.floor((Math.max(...zs) + pad) / TILE); j++) {
        const cx = (i + .5) * TILE, cz = (j + .5) * TILE;
        if (inPoly(poly, cx, cz) || poly.some(([x, z]) => Math.abs(x - cx) < TILE / 2 + pad && Math.abs(z - cz) < TILE / 2 + pad)) keep.add(key(i, j));
      }
  }
  const n = Math.round(TILE / G.mesh), step = TILE / n;
  const levels = [{ from: 0, s: 1 }];
  for (const [from, k] of G.lod) {
    let s = Math.min(n, Math.max(1, Math.round(k)));
    while (n % s) s--;
    if (s > levels.at(-1).s) levels.push({ from, s });
  }

  // Lattice vertices, shared across tiles. Cells split along the same diagonal as a PlaneGeometry.

  // ids holds each lattice point's vertex plus one, 0 for none yet, over the box of the kept tiles.

  const tiles = [...keep].map(k => { const [i, j] = k.split(',').map(Number); return { i, j }; });
  let i0 = Infinity, i1 = -Infinity, j0 = Infinity, j1 = -Infinity;
  for (const { i, j } of tiles) { i0 = Math.min(i0, i); i1 = Math.max(i1, i); j0 = Math.min(j0, j); j1 = Math.max(j1, j); }
  const I0 = i0 * n, J0 = j0 * n, JW = (j1 - j0 + 1) * n + 1, ids = new Int32Array(((i1 - i0 + 1) * n + 1) * JW), xyz = [];
  const vid = (I, J) => {
    const k = (I - I0) * JW + J - J0;
    if (!ids[k]) {
      xyz.push(I * step, terrainAt(I * step, J * step) + .03, J * step);
      ids[k] = xyz.length / 3;
    }
    return ids[k] - 1;
  };
  const H = (I, J) => xyz[vid(I, J) * 3 + 1];
  const cells = (out, i, j, s) => {
    for (let u = 0; u < n; u += s) for (let v = 0; v < n; v += s) {
      const I = i * n + u, J = j * n + v, a = vid(I, J), b = vid(I, J + s), c = vid(I + s, J + s), d = vid(I + s, J);
      out.push(a, b, d, b, c, d);
    }
  };
  const fine = [];
  for (const t of tiles) cells(fine, t.i, t.j, 1);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
  geo.setIndex(fine);
  geo.computeVertexNormals();
  const nrm = [...geo.attributes.normal.array];

  // A tile's error at a stride is the furthest any full-grid vertex lies from the coarse cells' surface.

  const err = (i, j, s) => {
    let e = 0;
    for (let cu = 0; cu < n; cu += s) for (let cv = 0; cv < n; cv += s) {
      const I = i * n + cu, J = j * n + cv, ha = H(I, J), hb = H(I, J + s), hc = H(I + s, J + s), hd = H(I + s, J);
      for (let u = 0; u <= s; u++) for (let v = 0; v <= s; v++) {
        const fu = u / s, fv = v / s;
        const flat = fu + fv <= 1 ? ha + (hd - ha) * fu + (hb - ha) * fv : hc + (hb - hc) * (1 - fu) + (hd - hc) * (1 - fv);
        e = Math.max(e, Math.abs(H(I + u, J + v) - flat));
      }
    }
    return e;
  };
  const byKey = new Map(), chunks = new Map();
  for (const t of tiles) {
    t.s = [1];
    for (let l = 1; l < levels.length; l++) t.s[l] = err(t.i, t.j, levels[l].s) <= G.lodError ? levels[l].s : t.s[l - 1];
    const ck = key(Math.floor(t.i / CHUNK), Math.floor(t.j / CHUNK));
    t.chunk = ck;
    byKey.set(key(t.i, t.j), t);
    if (!chunks.has(ck)) chunks.set(ck, { tiles: [], box: new THREE.Box3(), range: [] });
    chunks.get(ck).tiles.push(t);
  }

  // Two sides of an edge differ by at most twice lodError, so a skirt that deep closes any gap. It faces out of its
  // tile and takes its top's normal.

  const D = 2 * G.lodError + .1, lows = new Map();
  const low = v => {
    let w = lows.get(v);
    if (w === undefined) {
      lows.set(v, w = xyz.length / 3);
      xyz.push(xyz[v * 3], xyz[v * 3 + 1] - D, xyz[v * 3 + 2]);
      nrm.push(nrm[v * 3], nrm[v * 3 + 1], nrm[v * 3 + 2]);
    }
    return w;
  };
  const EDGES = [[-1, 0, 0, 0, 0, 1], [1, 0, 1, 0, 0, 1], [0, -1, 0, 0, 1, 0], [0, 1, 0, 1, 1, 0]];
  const skirts = (out, t, l) => {
    const s = t.s[l];
    for (const [ox, oz, eu, ev, du, dv] of EDGES) {
      const u = byKey.get(key(t.i + ox, t.j + oz));
      if (!u || (u.chunk === t.chunk && u.s[l] === s)) continue;
      const I0 = t.i * n + eu * n, J0 = t.j * n + ev * n, flip = -dv * ox + du * oz < 0;
      for (let k = 0; k < n; k += s) {
        let a = vid(I0 + du * k, J0 + dv * k), b = vid(I0 + du * (k + s), J0 + dv * (k + s));
        if (flip) [a, b] = [b, a];
        out.push(a, low(a), b, b, low(a), low(b));
      }
    }
  };
  const index = [], list = [...chunks.values()].sort((a, b) => a.tiles[0].j - b.tiles[0].j || a.tiles[0].i - b.tiles[0].i);
  for (let l = 0; l < levels.length; l++) for (const c of list) {
    const start = index.length;
    for (const t of c.tiles) { cells(index, t.i, t.j, t.s[l]); skirts(index, t, l); }
    c.range[l] = [start, index.length - start];
  }
  for (const c of list) {
    for (const t of c.tiles) c.box.union(new THREE.Box3().set({ x: t.i * TILE, y: Infinity, z: t.j * TILE }, { x: (t.i + 1) * TILE, y: -Infinity, z: (t.j + 1) * TILE }));
    for (let k = c.range[0][0]; k < c.range[0][0] + c.range[0][1]; k++) { const y = xyz[index[k] * 3 + 1]; c.box.min.y = Math.min(c.box.min.y, y); c.box.max.y = Math.max(c.box.max.y, y); }
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  geo.setIndex(index);
  return { geo: pack(geo), chunks: list.map(({ box, range }) => ({ box: [...box.min, ...box.max], range })), levels };
}
const inPoly = (P, x, z) => {
  let a = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [xi, zi] = P[i], [xj, zj] = P[j];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) a = !a;
  }
  return a;
};

export const groundMesh = () => RELIEF ? { grid: draped(), walls: wallPlan() } : null;
