// The colony seen from far off. Every landmark leaves a low-poly copy of its big shapes here, and all copies draw as
// three batches: solid shapes, thin wires and glass. Past its far distance a landmark's own meshes hide and its copy
// shows (colony.js).

import * as THREE from 'three';
import { glassMat } from './glass.js';
import { lit } from './kit.js';
import { Store, thin } from './shape.js';
import { sphere } from './solid.js';

const GLASS = ['position', 'normal', 'aDome', 'aShape', 'aAxis', 'aTint'], SIZE = { aLook: 4, aDome: 4, aShape: 4, aAxis: 4, aFar: 1 };

// The share of a landmark's far light that applies at this distance.

const RAMP = 'mix(1., aFar, smoothstep(7000., 13000., length((modelViewMatrix * vec4(position, 1.)).xyz)))';
const geometry = arrays => { const g = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(arrays)) g.setAttribute(k, new THREE.BufferAttribute(a, SIZE[k] ?? 3)); return g; };

export function farSet(light) {
  const solid = [], wires = [], panes = [];
  let batches = [];
  return {

    // Takes a landmark's glass and the job (send() in solid.js) that makes the far copy of its solid shapes and wires. glow
    // scales its windows, lamps and glass from far off, so the change from near to far shows no jump. slot is its number.

    async add(slot, job, glass, glow = 1) {
      const p = Object.fromEntries(GLASS.map(k => [k, new Store()]));
      for (const g of glass) { const { center, radius } = g.boundingSphere ?? sphere(g); thin({ index: g.index?.array, center, attributes: g.attributes }, GLASS, Math.max(8, radius * .13), p); }
      panes[slot] = geometry({ ...Object.fromEntries(Object.entries(p).map(([k, s]) => [k, s.a.slice(0, s.n)])), aFar: new Float32Array(p.position.n / 3).fill(glow) });
      [solid[slot], wires[slot]] = (await job).far.map(geometry);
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
