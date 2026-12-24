// The city's outer edge frays over look.edge metres, so it ends on a ragged line instead of the traced outline.
// Broad bays up to look.bays.depth widths deep bend the long straight stretches of the outline, scaled by each
// district's share (?bay=0 turns them off). edgeAt(x, z) is the distance in
// from the outer edge as a share of that width, less the bay and fray noise. The city ends where it falls below
// zero. Borders between districts and the coast stay solid. The ground, blocks, lots, streets and the pack's forest
// all cut at the same line.

import * as THREE from '../vendor/three/build/three.module.js';
import { AREAS, CITY, smooth, vnoise } from './core.js';
import { SETTING } from './setting.js';

export const EDGE = SETTING.look.edge ?? 0;

// Distance to the nearest zero cell, in thirds of a raster cell (3-4 chamfer). Two passes, so it stays fast on
// the whole city raster. chamferSteps yields after each row, so a sliced build can pause in it.

export const finish = it => { let r; while (!(r = it.next()).done); return r.value; };
export const chamfer = (m, W, D) => finish(chamferSteps(m, W, D));
export function* chamferSteps(m, W, D) {
  const d = new Uint16Array(W * D);
  for (let i = 0; i < W * D; i++) d[i] = m[i] ? 65000 : 0;
  yield;
  for (let j = 0; j < D; j++, yield) for (let i = 0; i < W; i++) {
    const k = j * W + i;
    if (!d[k]) continue;
    let v = d[k];
    if (i) v = Math.min(v, d[k - 1] + 3);
    if (j) {
      v = Math.min(v, d[k - W] + 3);
      if (i) v = Math.min(v, d[k - W - 1] + 4);
      if (i < W - 1) v = Math.min(v, d[k - W + 1] + 4);
    }
    d[k] = v;
  }
  for (let j = D - 1; j >= 0; j--, yield) for (let i = W - 1; i >= 0; i--) {
    const k = j * W + i;
    if (!d[k]) continue;
    let v = d[k];
    if (i < W - 1) v = Math.min(v, d[k + 1] + 3);
    if (j < D - 1) {
      v = Math.min(v, d[k + W] + 3);
      if (i < W - 1) v = Math.min(v, d[k + W + 1] + 4);
      if (i) v = Math.min(v, d[k + W - 1] + 4);
    }
    d[k] = v;
  }
  return d;
}

// The mask is a raster at S metres per cell, padded past the districts. A byte of 128 is the cut line.

const S = 3, P = EDGE + 12, BAYS = SETTING.look.bays ?? {}, BAY = +(new URLSearchParams(location.search).get('bay') ?? BAYS.depth ?? 0), OX = CITY.origin[0] - P, OZ = CITY.origin[1] - P;
const W = EDGE ? Math.ceil((CITY.dims[0] + 2 * P) / S) : 1, D = EDGE ? Math.ceil((CITY.dims[1] + 2 * P) / S) : 1;
const MASK = new Uint8Array(W * D).fill(255);

if (EDGE) {
  const g = new OffscreenCanvas(W, D).getContext('2d', { willReadFrequently: true });
  g.setTransform(1 / S, 0, 0, 1 / S, -OX / S, -OZ / S);
  const path = poly => { g.beginPath(); poly.forEach(([x, z], i) => i ? g.lineTo(x, z) : g.moveTo(x, z)); };
  g.fillStyle = g.strokeStyle = '#fff';
  for (const d of AREAS) { path(d.poly); g.fill(); }
  g.lineWidth = EDGE * 2.4; g.lineCap = g.lineJoin = 'round';
  for (const L of CITY.coast ?? []) { path(L); g.stroke(); }
  const px = g.getImageData(0, 0, W, D).data, inside = new Uint8Array(W * D);
  const B = 4, BW = Math.ceil(W / B), BD = Math.ceil(D / B), city = new Uint8Array(BW * BD);
  for (let j = 0, i = 0; j < D; j++) for (let x = 0; x < W; x++, i++) if (inside[i] = px[i * 4] > 128) city[(j >> 2) * BW + (x >> 2)] = 1;
  const dist = chamfer(inside, W, D);

  // Bays fade out within a few widths of the coast and the highways, so a highway still ends in streets. Concentric
  // strokes on a coarse raster give that ramp cheaply.

  const C = 8, CW = Math.ceil(W / C), CD = Math.ceil(D / C);
  const c = new OffscreenCanvas(CW, CD).getContext('2d', { willReadFrequently: true });
  c.setTransform(1 / (S * C), 0, 0, 1 / (S * C), -OX / (S * C), -OZ / (S * C));
  c.strokeStyle = '#fff'; c.lineCap = c.lineJoin = 'round'; c.globalAlpha = 1 / 8;
  const lines = [...CITY.coast ?? [], ...(CITY.highways ?? []).map(h => h.pts)];
  for (let t = 0; t < 8; t++) {
    c.lineWidth = EDGE * (2.4 + 2 * (BAY + 1) * (1 - t / 8));
    c.beginPath();
    for (const L of lines) L.forEach(([x, z], i) => i ? c.lineTo(x, z) : c.moveTo(x, z));
    c.stroke();
  }
  const near = c.getImageData(0, 0, CW, CD).data;

  // Each district's bay share, painted on the same coarse raster and averaged over about 250 m of city, so the depth
  // changes smoothly where districts meet.

  c.globalAlpha = 1; c.fillStyle = '#000'; c.fillRect(-1e6, -1e6, 2e6, 2e6);
  for (const d of AREAS) {
    c.fillStyle = `rgb(${Math.round(255 * (BAYS[d.id] ?? BAYS.rest ?? 1))},255,0)`;
    c.beginPath(); d.poly.forEach(([x, z], i) => i ? c.lineTo(x, z) : c.moveTo(x, z)); c.fill();
  }
  const px2 = c.getImageData(0, 0, CW, CD).data, R = 5;
  let sum = new Float32Array(CW * CD), cnt = new Float32Array(CW * CD);
  for (let k = 0; k < CW * CD; k++) { cnt[k] = px2[k * 4 + 1] / 255; sum[k] = px2[k * 4] / 255 * cnt[k]; }
  const blur = (src, dx) => {
    const dst = new Float32Array(CW * CD);
    for (let j = 0; j < CD; j++) for (let i = 0; i < CW; i++) {
      let t = 0;
      for (let q = -R; q <= R; q++) {
        const u = i + q * dx, v = j + q * (1 - dx);
        if (u >= 0 && v >= 0 && u < CW && v < CD) t += src[v * CW + u];
      }
      dst[j * CW + i] = t;
    }
    return dst;
  };
  sum = blur(blur(sum, 1), 0); cnt = blur(blur(cnt, 1), 0);

  // The bay depth per coarse cell: the district share, the bay noise and the coast fade.

  const bays = new Float32Array(CW * CD);
  let reach = 1.96;
  for (let j = 0, k = 0; j < CD; j++) for (let i = 0; i < CW; i++, k++) {
    if (!cnt[k]) continue;
    const x = OX + (i + .5) * S * C, z = OZ + (j + .5) * S * C;
    bays[k] = BAY * sum[k] / cnt[k] * (1 - near[k * 4 + 3] / 255) * smooth(.3, .7, vnoise(x / 820 + 17, z / 820 + 3));
    reach = Math.max(reach, 1.96 + bays[k]);
  }

  // Bays reach in only from the open land around the city, never from gaps between districts. On a coarse raster a
  // cell is open land when no city lies within one cell of it, which closes thin gaps. A flood fill from the border
  // keeps the land joined to the outside, and a chamfer measures the distance to it.

  const out = new Uint8Array(BW * BD).fill(1);
  const open = k => { const i = k % BW, j = (k - i) / BW;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const u = i + di, v = j + dj;
      if (u >= 0 && v >= 0 && u < BW && v < BD && city[v * BW + u]) return false;
    }
    return true; };
  const todo = [];
  for (let i = 0; i < BW; i++) todo.push(i, (BD - 1) * BW + i);
  for (let j = 0; j < BD; j++) todo.push(j * BW, j * BW + BW - 1);
  while (todo.length) {
    const k = todo.pop();
    if (!out[k] || !open(k)) continue;
    out[k] = 0;
    const i = k % BW;
    if (i) todo.push(k - 1);
    if (i < BW - 1) todo.push(k + 1);
    if (k >= BW) todo.push(k - BW);
    if (k < (BD - 1) * BW) todo.push(k + BW);
  }
  const far = chamfer(out, BW, BD);

  // The fray takes off at most .95 and a bay at most its cell's depth, so a cell deeper than that stays at 255.

  for (let j = 0; j < D; j++) for (let i = 0, crow = (j >> 3) * CW, frow = (j >> 2) * BW; i < W; i++) {
    const k = j * W + i, a = dist[k] * S / 3 / EDGE;
    if (a >= reach) continue;
    const o = far[frow + (i >> 2)] * S * B / 3 / EDGE, bay = bays[crow + (i >> 3)];
    if (a >= 1.96 && o >= 1.96 + bay) continue;
    const x = OX + (i + .5) * S, z = OZ + (j + .5) * S;
    const n = .6 * vnoise(x / 110, z / 110) + .28 * vnoise(x / 34 + 5, z / 34 + 9) + .12 * vnoise(x / 11 + 3, z / 11 + 1);
    const v = Math.min(a, o - bay) - smooth(.3, .7, n) * .95;
    MASK[k] = Math.max(0, Math.min(255, Math.round(128 + v * 127)));
  }
}

export function edgeAt(x, z) {
  if (!EDGE) return 1;
  const i = Math.floor((x - OX) / S), j = Math.floor((z - OZ) / S);
  return i < 0 || j < 0 || i >= W || j >= D ? -1 : (MASK[j * W + i] - 128) / 127;
}

// Ground within r of a landmark or place stays solid, with a 30 m ramp back into the fray. KEEPS lists the circles,
// which the country's fields keep off.

export const KEEPS = [];
export function keep(x, z, r) {
  KEEPS.push([x, z, r]);
  if (!EDGE) return;
  const R = r + 30;
  for (let j = Math.max(0, Math.floor((z - R - OZ) / S)); j <= Math.min(D - 1, Math.floor((z + R - OZ) / S)); j++)
    for (let i = Math.max(0, Math.floor((x - R - OX) / S)); i <= Math.min(W - 1, Math.floor((x + R - OX) / S)); i++) {
      const d = Math.hypot(OX + (i + .5) * S - x, OZ + (j + .5) * S - z), k = j * W + i;
      MASK[k] = Math.max(MASK[k], Math.round(128 + 127 * Math.min(1, Math.max(0, (R - d) / 30)) * .6));
    }
  tex.needsUpdate = true;
}

const tex = new THREE.DataTexture(MASK, W, D, THREE.RedFormat, THREE.UnsignedByteType);
tex.magFilter = tex.minFilter = THREE.LinearFilter;
tex.needsUpdate = true;

export const EDGE_U = { uFray: { value: tex }, uFrayBox: { value: new THREE.Vector4(OX, OZ, 1 / (W * S), 1 / (D * S)) } };
export const EDGE_GLSL = `
  uniform sampler2D uFray; uniform vec4 uFrayBox;
  bool frayed(vec2 p) { return texture2D(uFray, (p - uFrayBox.xy) * uFrayBox.zw).r < .5; }`;
