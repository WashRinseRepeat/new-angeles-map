// The colony seen from far off. Every landmark leaves a low-poly copy of its big shapes here, and all copies draw as
// three batches: solid shapes, thin wires and glass. Past its far distance a landmark's own meshes hide and its copy
// shows (colony.js).

import * as THREE from 'three';
import { glassMat } from './glass.js';
import { lit } from './kit.js';
import { sphere } from './solid.js';

const _v = new THREE.Vector3(), _s = new THREE.Vector3();

// Shapes smaller than SMALL meters across are under a pixel or two from the far distance. Wires shorter than WIRE drop out.

const SMALL = 13, WIRE = 45;

// Attributes are stores of 32-bit floats that grow.

class Store {
  a = new Float32Array(3072); n = 0;
  room(k) { if (this.n + k > this.a.length) { const a = new Float32Array(Math.max(this.a.length * 2, this.n + k)); a.set(this.a.subarray(0, this.n)); this.a = a; } }
  add(list) { this.room(list.length); this.a.set(list, this.n); this.n += list.length; }
}

// Clusters a geometry's vertices on a grid of cell meters. Each cell keeps its first vertex, so corners stay on the
// shape. Triangles that collapse or repeat go. Pushes the kept vertices' values into out[name].

function thin(g, names, cell, out, m4 = null) {
  const p = g.attributes.position, idx = g.index?.array, n = idx ? idx.length : p.count, P = p.array, few = n <= 96, cells = [], first = few ? null : new Map(), kept = [], seen = new Set(), to = names.map(k => { const a = g.attributes[k]; return { o: out[k], from: a.array, s: a.itemSize, at: k === 'position', a: m4 && a.itemSize === 3 && k !== 'color' ? a : null }; }), id = [0, 0, 0], v = [0, 0, 0], c = g.boundingSphere.center;
  const slot = i => {
    const key = (Math.round((P[i * 3] - c.x) / cell) + 4096) * 67108864 + (Math.round((P[i * 3 + 1] - c.y) / cell) + 4096) * 8192 + Math.round((P[i * 3 + 2] - c.z) / cell) + 4096;
    if (few) { const s = cells.indexOf(key); if (s >= 0) return s; cells.push(key); return kept.push(i) - 1; }
    let s = first.get(key);
    if (s === undefined) { first.set(key, s = kept.length); kept.push(i); }
    return s;
  };
  for (let t = 0; t < n; t += 3) {
    for (let k = 0; k < 3; k++) { v[k] = idx ? idx[t + k] : t + k; id[k] = slot(v[k]); }
    if (id[0] === id[1] || id[1] === id[2] || id[0] === id[2]) continue;
    const [i, j, l] = id, lo = Math.min(i, j, l), hi = Math.max(i, j, l), key = lo * 2 ** 34 + (i + j + l - lo - hi) * 2 ** 17 + hi;
    if (seen.has(key)) continue;
    seen.add(key);
    for (const { o, from, s, at, a } of to) {
      o.room(s * 3);
      for (let k = 0; k < 3; k++) {
        const i = at ? kept[id[k]] : v[k];
        if (a) { _v.fromBufferAttribute(a, i); if (at) _v.applyMatrix4(m4); else _v.transformDirection(m4); o.a[o.n++] = _v.x; o.a[o.n++] = _v.y; o.a[o.n++] = _v.z; } else for (let q = i * s, e = q + s; q < e; q++) o.a[o.n++] = from[q];
      }
    }
  }
}

const LOOK = ['position', 'normal', 'color', 'aLook'], GLASS = ['position', 'normal', 'aDome', 'aShape', 'aAxis', 'aTint'], SIZE = { aLook: 4, aDome: 4, aShape: 4, aAxis: 4, aFar: 1 };

// The share of a landmark's far light that applies at this distance.

const RAMP = 'mix(1., aFar, smoothstep(7000., 13000., length((modelViewMatrix * vec4(position, 1.)).xyz)))';
const blank = names => Object.fromEntries(names.map(k => [k, new Store()]));
const pack = out => { const g = new THREE.BufferGeometry(); for (const [k, o] of Object.entries(out)) g.setAttribute(k, new THREE.BufferAttribute(o.a.slice(0, o.n), SIZE[k] ?? 3)); return g; };
const radius = g => (g.boundingSphere ?? sphere(g)).radius;
const cellOf = r => Math.min(26, Math.max(6, r * .14));

export function farSet(light) {
  const solid = [], wires = [], panes = [];
  let batches = [];
  return {

    // Takes a landmark's merged-to-be shapes, its standing copies ({ g, places }) and its glass. glow scales its
    // windows, lamps and glass from far off, so the change from near to far shows no jump. slot is its number, which add returns.

    async add(slot, parts, copies, glass, glow = 1, rest = () => {}) {
      const a = blank(LOOK), w = { ...blank(LOOK), aSlim: new Store() }, p = blank(GLASS);
      for (const g of parts) {
        await rest();
        const r = radius(g);
        if (!g.slim) { if (r * 2 > SMALL) thin(g, LOOK, cellOf(r), a); continue; }
        if (r * 2 < WIRE || g.slim[2]) continue;
        for (const k of LOOK) w[k].add(g.attributes[k].array);
        for (let i = g.attributes.position.count; i--;) w.aSlim.add(g.slim);
      }
      for (const { g, places } of copies) for (const m of places) {
        await rest();
        const r = radius(g) * _s.setFromMatrixScale(m).x;
        if (r * 2 > SMALL) thin(g, LOOK, cellOf(r) * radius(g) / r, a, m);
      }
      for (const g of glass) thin(g, GLASS, Math.max(8, radius(g) * .13), p);
      for (const o of [a, w, p]) { const n = o.position.n / 3; o.aFar = { a: new Float32Array(n).fill(glow), n }; }
      solid[slot] = pack(a); wires[slot] = pack(w); panes[slot] = pack(p);
      return slot;
    },

    // The three batches. They cast no shadow.

    async meshes(rest = () => {}) {
      const std = () => {
        const m = lit(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }), light, { look: true, key: 'kit far' }), was = m.onBeforeCompile;
        m.onBeforeCompile = s => { was(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aFar;').replace('vLook = aLook;', `vLook = aLook; vLook.xy *= ${RAMP};`); };
        return m;
      }, glassy = glassMat(light);
      glassy.vertexShader = `attribute float aFar;\n${glassy.vertexShader.replace(/}\s*$/, `  vShape.y *= ${RAMP};\n}`)}`;
      batches = [];
      for (const [gs, mat] of [[solid, std()], [wires, std()], [panes, glassy]]) {
        const real = Array.from(gs, g => (g?.attributes.position.count ? g : null)), n = real.reduce((s, g) => s + (g ? g.attributes.position.count : 0), 0);
        if (!n) continue;
        const m = new THREE.BatchedMesh(gs.length, n, 0, mat), ids = [];
        for (const g of real) { await rest(); ids.push(g ? m.addGeometry(g) : -1); }
        m.userData.noShadow = true;
        m.frustumCulled = false;
        batches.push({ m, ids });
      }
      solid.length = wires.length = panes.length = 0;
      const last = batches.at(-1)?.m;
      if (last?.material.transparent) last.renderOrder = 2;
      return batches.map(b => b.m);
    },
    show(i, on) { for (const b of batches) if (b.ids[i] >= 0) b.m.setVisibleAt(b.ids[i], on); },
  };
}
