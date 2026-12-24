// Soft ground. Kits lay soil patches here instead of hard slabs. Every patch paints into one canvas, a blur
// feathers the edges and joins near neighbours, and one surface draws the result with a noisy rim.
// generate() resets the list to its base, calls buildSoil at the end, and mark and undo keep its length.

import * as THREE from 'three';
import { S } from './state.js';
import { CITY } from './core.js';
import { SURFACE, surface } from './render.js';
import { RELIEF, terrainAt } from './relief.js';
import { PART, SPLITS, split } from './chunks.js';

// PX is metres per texel and BLUR the feather in metres. The canvas holds colour divided by TOP, so the
// dark soil tones keep their precision in 8 bits.

const PX = 2, BLUR = 3, TOP = .12, Y = .14;
export const SOIL = [];

// A patch is a rectangle in the current lot frame, like a prop box. rgb is linear, like a prop colour.

export function soil(x, z, w, d, rgb, ry = 0) {
  const F = S.FRAME;
  if (F) {
    const dx = x - F.cx, dz = z - F.cz;
    x = (F.tx ?? F.cx) + dx * F.c + dz * F.s;
    z = (F.tz ?? F.cz) - dx * F.s + dz * F.c;
    ry += F.a;
  }
  SOIL.push([x, z, w, d, ry, rgb]);
}

let mesh = null;
// A rebuild keeps the mesh's visibility, so the soil stays hidden while a layer such as the undercity shows.

let shown = true;

// Under the growing city (rise.js) an early soil stays hidden, so its picture never goes to the graphics card.

export function buildSoil(hidden = false) {
  if (mesh) {
    shown = mesh.visible;
    mesh.material.map.dispose(); for (const o of [mesh, ...mesh.children]) o.geometry.dispose(); mesh.removeFromParent();
    SPLITS.delete(mesh);
    SURFACE.splice(SURFACE.indexOf(mesh), 1);
    mesh = null;
  }
  if (!SOIL.length) return;

  // The canvas covers only the patches' extent plus the feather, on the city's texel grid, so a pack with a few
  // patches in one corner does not pay for a city-wide texture.

  const [cx, cz] = CITY.origin, pad = BLUR * 3;
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const [x, z, w, d] of SOIL) {
    const r = Math.hypot(w, d) / 2 + pad;
    x0 = Math.min(x0, x - r); z0 = Math.min(z0, z - r); x1 = Math.max(x1, x + r); z1 = Math.max(z1, z + r);
  }
  const ox = Math.max(cx, cx + Math.floor((x0 - cx) / PX) * PX), oz = Math.max(cz, cz + Math.floor((z0 - cz) / PX) * PX);
  const W = Math.ceil((Math.min(x1, cx + CITY.dims[0]) - ox) / PX), H = Math.ceil((Math.min(z1, cz + CITY.dims[1]) - oz) / PX);
  const dx = W * PX, dz = H * PX;
  if (W < 1 || H < 1) return;
  const paint = document.createElement('canvas');
  paint.width = W; paint.height = H;
  const g = paint.getContext('2d');
  g.setTransform(1 / PX, 0, 0, 1 / PX, -ox / PX, -oz / PX);
  const css = rgb => `rgb(${rgb.map(c => Math.min(255, Math.round(c / TOP * 255))).join(',')})`;
  for (const [x, z, w, d, ry, rgb] of SOIL) {
    g.save();
    g.translate(x, z); g.rotate(-ry);
    g.fillStyle = css(rgb);
    g.fillRect(-w / 2, -d / 2, w, d);
    g.restore();
  }

  // The blur runs on a second canvas. A browser without canvas filters keeps the hard paint, softened by
  // the texture's own filtering.

  const soft = document.createElement('canvas');
  soft.width = W; soft.height = H;
  const s = soft.getContext('2d');
  s.filter = `blur(${BLUR / PX}px)`;
  s.drawImage(paint, 0, 0);
  paint.width = 0;

  const map = new THREE.CanvasTexture(soft);
  map.anisotropy = 4;
  const mat = new THREE.MeshStandardMaterial({ map, color: new THREE.Color(TOP, TOP, TOP), roughness: .75, metalness: .35,
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  mat.visible = !hidden;
  const geo = RELIEF ? onGround(ox, oz, dx, dz) : new THREE.PlaneGeometry(dx, dz).rotateX(-Math.PI / 2).translate(ox + dx / 2, Y, oz + dz / 2);
  mesh = new THREE.Mesh(geo, mat);
  split(surface(mesh), PART).visible = shown;

  // The rim: alpha passes a noisy threshold, so a patch edge wanders like a field margin instead of a ruler line.

  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = sh => {
    prev(sh);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        float soilNoise(vec2 p) {
          vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
          float a = fract(sin(dot(i, vec2(127.1, 311.7))) * 43758.5), b = fract(sin(dot(i + vec2(1, 0), vec2(127.1, 311.7))) * 43758.5);
          float c = fract(sin(dot(i + vec2(0, 1), vec2(127.1, 311.7))) * 43758.5), d = fract(sin(dot(i + vec2(1, 1), vec2(127.1, 311.7))) * 43758.5);
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        float n = soilNoise(vHole / 9.) * .65 + soilNoise(vHole / 3.) * .35;
        diffuseColor.a = smoothstep(.3, .6, sampledDiffuseColor.a + (n - .5) * .5);
        if (diffuseColor.a < .01) discard;`);
  };
}

// On a relief the soil is a grid of C metre cells laid on the land, one cell wherever a patch or its feather
// reaches, with the same texture coordinates as the flat plane.
// ponytail: a cell across a terrace edge slopes between the two levels; use smaller cells if that shows.

const C = 6;
function onGround(ox, oz, dx, dz) {
  const W = Math.ceil(dx / C), H = Math.ceil(dz / C), on = new Uint8Array(W * H), pad = BLUR * 2 + C;
  for (const [x, z, w, d, ry] of SOIL) {
    const c = Math.cos(ry), s = Math.sin(ry), r = Math.hypot(w, d) / 2 + pad, hw = w / 2 + pad, hd = d / 2 + pad;
    const i0 = Math.max(0, Math.floor((x - r - ox) / C)), i1 = Math.min(W - 1, Math.floor((x + r - ox) / C));
    const j0 = Math.max(0, Math.floor((z - r - oz) / C)), j1 = Math.min(H - 1, Math.floor((z + r - oz) / C));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const ex = ox + (i + .5) * C - x, ez = oz + (j + .5) * C - z;
      if (Math.abs(ex * c - ez * s) < hw && Math.abs(ex * s + ez * c) < hd) on[j * W + i] = 1;
    }
  }
  const at = new Int32Array((W + 1) * (H + 1)).fill(-1), pos = [], uv = [], idx = [];
  const v = (i, j) => {
    const k = j * (W + 1) + i;
    if (at[k] < 0) {
      const x = ox + Math.min(i * C, dx), z = oz + Math.min(j * C, dz);
      at[k] = pos.length / 3;
      pos.push(x, terrainAt(x, z) + Y, z);
      uv.push((x - ox) / dx, 1 - (z - oz) / dz);
    }
    return at[k];
  };
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (on[j * W + i]) {
    const a = v(i, j), b = v(i + 1, j), c = v(i, j + 1), d = v(i + 1, j + 1);
    idx.push(a, c, b, b, c, d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}
