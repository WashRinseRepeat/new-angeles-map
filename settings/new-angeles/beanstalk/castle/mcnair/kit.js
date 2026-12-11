// Port McNair's static kit. Farside gets no sun, so the docks read by their own floodlights: every lit vertex carries
// the light of the district's lamps, baked once, and its material adds that light on its own paint as emissive
// (emissive += albedo × flood). Geometry goes into bins by material key, in castle space, and each bin merges into
// one mesh.
//
//   kit(ctx) -> { at(matrix), put(key, geometry, matrix), lamp(l), lamps, tex, finish(group) }
//     at(matrix)     a scratch module for parts.js helpers (box, rod, beads, arc, cyl) that lands shapes through matrix
//     lamp(l)        { p, color, power, range, rock = true }, castle space: baked onto every lit vertex here, and
//                    onto the rock unless rock is false
//     finish(group)  merges the bins, bakes the flood and adds one mesh per key
//
// Lit keys follow parts.finish: hull (plates, cool windows), plain, dark, keel (dark plates, marker lights), hazard,
// rust. Glow keys: lamp, red, white, warm.

import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Lamp law: the rock's (rock.gen.js bake), times FLOOD, then a soft cap so pale plates under several lamps keep
// their shading.

const FLOOD = 2, CAP = 2.4;

export function kit(ctx) {
  const { THREE, parts: P } = ctx, bins = {}, lamps = [];
  const keep = ['position', 'normal', 'uv'];

  function put(key, g, mat) {
    g = g.index ? g.toNonIndexed() : g.clone();
    for (const k of Object.keys(g.attributes)) if (!keep.includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (mat) g.applyMatrix4(mat);
    (bins[key] ??= []).push(g);
  }
  const at = (mat = null) => ({ rand: ctx.rng, bins: {}, interior: false, put: (k, g) => put(k, g, mat) });

  // ---------- materials ----------

  const R = P.stream(0x3c4a12), tex = { plate: P.plates(R), win: P.windows('cool', R), marks: P.markers(R), hazard: P.hazard(), rust: P.streaks(R) };
  const flooded = (m, key) => {
    m.onBeforeCompile = s => {
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec3 flood;\nvarying vec3 vFlood;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFlood = flood;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vFlood;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vFlood;');
    };
    m.customProgramCacheKey = () => `mcnair-${key}`;
    m.name = `mcnair ${key}`;
    return ctx.patch(m);
  };
  const std = P.std;
  const MAT = {
    hull: () => std(0x9aa4b0, { map: tex.plate, emissive: 0xffffff, emissiveMap: tex.win, emissiveIntensity: 2 }),
    plain: () => std(0x8c96a1, { map: tex.plate }),
    dark: () => std(0x4a525c, { roughness: .8 }),
    keel: () => std(0x5d6670, { map: tex.plate, metalness: .4, emissive: 0xffffff, emissiveMap: tex.marks, emissiveIntensity: 2.5 }),
    hazard: () => std(0xffffff, { map: tex.hazard, roughness: .6, metalness: .1, emissive: 0xffffff, emissiveMap: tex.hazard, emissiveIntensity: .25 }),
    rust: () => std(0xb0805e, { map: tex.rust, metalness: .2, roughness: .85 }),
  };
  const GLOW = { lamp: [0xfff1d6, 2.6], red: [0xff3a2a, 3], white: [0xffffff, 3], warm: [0xffa860, 3.2] };

  // ---------- flood bake ----------

  function bake(g) {
    const p = g.attributes.position.array, n = g.attributes.normal.array, out = new Float32Array(p.length);
    g.computeBoundingSphere();
    const bs = g.boundingSphere;
    const L = lamps.filter(l => l.p.distanceTo(bs.center) < l.range + bs.radius)
      .map(l => ({ x: l.p.x, y: l.p.y, z: l.p.z, r2: l.range * l.range, k: (l.power ?? 1) * 2.4 * FLOOD, c: l.color }));
    for (let i = 0; i < p.length; i += 3) {
      let r = 0, gg = 0, b = 0;
      for (const l of L) {
        const dx = l.x - p[i], dy = l.y - p[i + 1], dz = l.z - p[i + 2], d2 = dx * dx + dy * dy + dz * dz;
        if (d2 >= l.r2) continue;
        const d = Math.sqrt(d2), nl = (n[i] * dx + n[i + 1] * dy + n[i + 2] * dz) / Math.max(d, 1e-3);
        if (nl <= 0) continue;
        const q = 1 - d2 / l.r2, e = l.k * nl * q * q / (1 + 9 * d2 / l.r2);
        r += e * l.c[0]; gg += e * l.c[1]; b += e * l.c[2];
      }
      const m = Math.max(r, gg, b), s = m > 0 ? CAP * Math.tanh(m / CAP) / m : 0;
      out[i] = r * s; out[i + 1] = gg * s; out[i + 2] = b * s;
    }
    g.setAttribute('flood', new THREE.BufferAttribute(out, 3));
  }

  function finish(group) {
    const meshes = {};
    for (const [key, list] of Object.entries(bins)) {
      const glow = GLOW[key];
      if (glow) for (const g of list) for (const a of ['normal', 'uv']) g.deleteAttribute(a);
      const g = mergeGeometries(list);
      if (!g) { console.error(`mcnair: the ${key} bin mixes attributes`); continue; }
      let mat;
      if (glow) mat = P.glow(...glow);
      else if (MAT[key]) { bake(g); mat = flooded(MAT[key](), key); }
      else { console.error(`mcnair: no material for ${key}`); continue; }
      const mesh = new THREE.Mesh(g, mat);
      mesh.name = `mcnair:${key}`;
      if (glow) mesh.userData.casts = false;
      else mesh.userData.static = true;
      group.add(mesh);
      meshes[key] = mesh;
    }
    return meshes;
  }

  return {
    at, put, lamps, finish, tex,
    lamp(l) {
      l = { color: [.85, .9, 1], power: 1, range: 200, ...l };
      lamps.push(l);
      if (l.rock !== false) ctx.lamp({ p: l.p, color: l.color, power: l.power, range: l.range });
    },
  };
}
