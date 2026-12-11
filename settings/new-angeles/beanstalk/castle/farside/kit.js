// Farside's static kit. Farside lies in the rock's shadow, so its structures read by their own floodlights: every
// static vertex carries the light of the district's lamps, baked once (flood), on top of the sun, the sky and the
// sun shadow. Geometry goes into bins by material key, in castle space, and each bin merges into one mesh.
//
//   kit(ctx) -> { at(matrix), put(key, geometry, matrix), glowAt(matrix, fx), lamp(l), finish(group) }
//     at(matrix)        a scratch module for parts.js helpers (box, cyl, arc, rod, beads, disc, ...) that lands its
//                       shapes through matrix. Glow keys (lamp, warm, red, green, white, neon, dim, glass, amber,
//                       blue, heat) go to the glow mesh; m.fx = [channel, phase] tags the next glow shapes.
//     lamp(l)           a floodlight: baked onto the rock (ctx.lamp) and onto every static vertex here
//     finish(group)     bakes the flood, merges the bins, adds the meshes; returns { glow, lamps, update(gains, t) }
//
// Lit keys: hull (plates, cool windows), slab (plates, sparse windows in 8 m bays), band (dark plates, dim ribbon
// windows), plain (plates), dark (unlit frame), keel (dark plates, marker lights), hazard (yellow and black), rust
// (streaked metal), rock (cut rock), vcol (vertex colors with a glow attribute, for berthed craft).
// Glow channels: 0 steady; 1-15 multiply by gains[ch] (set each frame); phase is free for the caller's use.

import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Linear glow colors, as parts.js glows after its sRGB decode, times their strength.

const GLOW = {
  lamp: [1, .88, .67, 2.6], warm: [1, .4, .12, 3.2], red: [1, .04, .02, 3], green: [.2, 1, .14, 2.5], white: [1, 1, 1, 3],
  neon: [.74, .85, 1, 4], dim: [.74, .85, 1, 1.3], glass: [.16, .45, 1, .9], amber: [1, .36, .06, 3], blue: [.35, .55, 1, 2.6],
  heat: [1, .2, .1, .07], coil: [.55, .8, 1, 1.6],
};
export const GLOW_KEYS = Object.keys(GLOW), FLOOD = 3;

// Soft cap on summed flood, so light hulls under overlapping lamps keep their shading.

export const softCap = (r, g, b, out, i = 0, CAP = 3.5) => {
  const m = Math.max(r, g, b), k = m > 0 ? CAP * Math.tanh(m / CAP) / m : 0;
  out[i] = r * k; out[i + 1] = g * k; out[i + 2] = b * k;
  return out;
};

// The pier slab's windows: one in four lit, on 8 m bays, so the plated face reads as silver with a window grid.
// UVs run in meters; one tile covers 64 by 32 m.

function slabWindows(P, r) {
  const cols = ['#eef6ff', '#d4e8ff', '#fff4e0', '#ffe2b8'];
  return P.canvasTex(256, 128, g => {
    g.fillStyle = '#000'; g.fillRect(0, 0, 256, 128);
    for (let y = 0; y < 4; y++) for (let x = 0; x < 8; x++) if (r() < .25) {
      g.globalAlpha = .45 + r() * .55;
      g.fillStyle = cols[r() * cols.length | 0];
      g.fillRect(x * 32 + 6, y * 32 + 11, 20, 10);
    }
  }, [1 / 64, 1 / 32]);
}

export function kit(ctx) {
  const { THREE, parts: P } = ctx;
  const bins = {}, lamps = [], rand = ctx.rng;
  const keep = ['position', 'normal', 'uv', 'color', 'glow'];

  function put(key, g, mat, fx) {
    g = g.index ? g.toNonIndexed() : g.clone();
    for (const k of Object.keys(g.attributes)) if (!keep.includes(k)) g.deleteAttribute(k);
    if (mat) g.applyMatrix4(mat);
    const n = g.attributes.position.count;
    if (GLOW[key]) {
      const [r, gg, b, k] = GLOW[key], c = new Float32Array(n * 3), f = new Float32Array(n * 2);
      for (let i = 0; i < n; i++) { c[i * 3] = r * k; c[i * 3 + 1] = gg * k; c[i * 3 + 2] = b * k; f[i * 2] = fx?.[0] ?? 0; f[i * 2 + 1] = fx?.[1] ?? 0; }
      for (const a of ['normal', 'uv', 'color', 'glow']) if (g.attributes[a]) g.deleteAttribute(a);
      g.setAttribute('aCol', new THREE.BufferAttribute(c, 3));
      g.setAttribute('aFx', new THREE.BufferAttribute(f, 2));
      (bins.glow ??= []).push(g);
      return;
    }
    if (key === 'vcol') { if (!g.attributes.glow) g.setAttribute('glow', new THREE.BufferAttribute(new Float32Array(n), 1)); if (g.attributes.uv) g.deleteAttribute('uv'); }
    else { for (const a of ['color', 'glow']) if (g.attributes[a]) g.deleteAttribute(a); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); }
    (bins[key] ??= []).push(g);
  }

  // A scratch module for the parts.js helpers. Each helper calls m.put(key, geometry) in the module's local frame.

  const at = (mat = null) => {
    const m = { rand, fx: null, bins: {}, interior: false, put: (k, g) => put(k, g, mat, m.fx) };
    return m;
  };

  // ---------- materials ----------

  const tex = {
    plate: P.plates(P.stream(0xfa51de)), win: P.windows('cool', P.stream(0xfa51df)), ribbon: P.ribbons('cool', P.stream(0xfa51e0)),
    marks: P.markers(P.stream(0xfa51e1)), hazard: P.hazard(), rust: P.streaks(P.stream(0xfa51e2)),
    slab: slabWindows(P, P.stream(0xfa51e3)),
  };

  // Flood: per-vertex irradiance from the district's lamps, added before the indirect light resolves.

  const flooded = (m, name, glow = false) => {
    m.onBeforeCompile = s => {
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec3 flood;\nvarying vec3 vFlood;${glow ? '\nattribute float glow;\nvarying float vGlow;' : ''}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>\nvFlood = flood;${glow ? '\nvGlow = glow;' : ''}`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vFlood;${glow ? '\nvarying float vGlow;' : ''}`)
        .replace('#include <lights_fragment_end>', 'irradiance += vFlood;\n#include <lights_fragment_end>')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>${glow ? '\ntotalEmissiveRadiance += vColor.rgb * vGlow;' : ''}`);
    };
    m.customProgramCacheKey = () => `farside-${name}`;
    m.name = `farside ${name}`;
    return ctx.patch(m);
  };
  const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .55, metalness: .25, ...o });
  const MAT = {
    hull: () => std(0x9aa4b0, { map: tex.plate, emissive: 0xffffff, emissiveMap: tex.win, emissiveIntensity: 2 }),
    slab: () => std(0xa4adb8, { map: tex.plate, metalness: .35, emissive: 0xffffff, emissiveMap: tex.slab, emissiveIntensity: 1 }),
    band: () => std(0x48505a, { map: tex.plate, emissive: 0xffffff, emissiveMap: tex.ribbon, emissiveIntensity: .8 }),
    plain: () => std(0x87919c, { map: tex.plate }),
    dark: () => std(0x2b323b, { roughness: .8 }),
    keel: () => std(0x363c44, { map: tex.plate, metalness: .45, emissive: 0xffffff, emissiveMap: tex.marks, emissiveIntensity: 2.5 }),
    hazard: () => std(0xffffff, { map: tex.hazard, roughness: .6, metalness: .1, emissive: 0xffffff, emissiveMap: tex.hazard, emissiveIntensity: .25 }),
    rust: () => std(0xb0805e, { map: tex.rust, metalness: .2, roughness: .85 }),
    rock: () => std(0x2e2a26, { roughness: .95, metalness: 0 }),
    vcol: () => std(0xffffff, { vertexColors: true, metalness: .35, roughness: .5 }),
  };

  // Glow: unlit vertex colors. Channels 1-15 scale by uGain, so coil rings pulse and lanes chase in one draw call.

  const glowMat = new THREE.ShaderMaterial({
    uniforms: { uGain: { value: new Float32Array(16).fill(1) } },
    vertexShader: /* glsl */`
      attribute vec3 aCol;
      attribute vec2 aFx;
      uniform float uGain[16];
      varying vec3 vC;
      void main() {
        int ch = int(aFx.x + .5);
        vC = aCol * (ch > 0 ? uGain[ch] : 1.);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vC;
      void main() { gl_FragColor = vec4(vC, 1.); }`,
  });
  glowMat.name = 'farside glow';

  // ---------- flood bake ----------

  // The rock's lamp falloff (rock.gen.js bake), as irradiance. FLOOD lifts it over the sun's 2.2 at the lamp's foot,
  // because plated metal is darker than the art's floodlit silver.

  function bake(g) {
    const p = g.attributes.position.array, n = g.attributes.normal.array, out = new Float32Array(p.length);
    const L = lamps.map(l => ({ x: l.p.x, y: l.p.y, z: l.p.z, r: l.range, r2: l.range * l.range, k: l.power * 2.2 * FLOOD, c: l.color }));
    g.computeBoundingSphere();
    const bs = g.boundingSphere, near = L.filter(l => Math.hypot(l.x - bs.center.x, l.y - bs.center.y, l.z - bs.center.z) < l.r + bs.radius);
    for (let i = 0; i < p.length; i += 3) {
      let r = 0, gg = 0, b = 0;
      for (const l of near) {
        const dx = l.x - p[i], dy = l.y - p[i + 1], dz = l.z - p[i + 2], d2 = dx * dx + dy * dy + dz * dz;
        if (d2 >= l.r2) continue;
        const d = Math.sqrt(d2), nl = (n[i] * dx + n[i + 1] * dy + n[i + 2] * dz) / Math.max(d, 1e-3);
        if (nl <= 0) continue;
        const q = 1 - d2 / l.r2, e = l.k * nl * q * q / (1 + 9 * d2 / l.r2);
        r += e * l.c[0]; gg += e * l.c[1]; b += e * l.c[2];
      }
      softCap(r, gg, b, out, i);
    }
    g.setAttribute('flood', new THREE.BufferAttribute(out, 3));
  }

  function finish(group) {
    const meshes = {};
    for (const [key, list] of Object.entries(bins)) {
      const g = mergeGeometries(list);
      if (!g) { console.error(`farside: the ${key} bin mixes attributes`); continue; }
      let mat;
      if (key === 'glow') mat = glowMat;
      else { bake(g); mat = flooded(MAT[key](), key, key === 'vcol'); }
      const mesh = new THREE.Mesh(g, mat);
      mesh.name = `farside:${key}`;
      mesh.userData.static = key !== 'glow';
      if (key === 'glow') mesh.userData.casts = false;
      group.add(mesh);
      meshes[key] = mesh;
    }
    return { meshes, gains: glowMat.uniforms.uGain.value };
  }

  return {
    at, put, lamps, finish,
    lamp(l) { lamps.push(l); ctx.lamp(l); },
    tex,
  };
}
