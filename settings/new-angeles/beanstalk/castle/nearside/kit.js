// Nearside's building kit. Every static part goes into one of two shared module sets, so the whole district draws
// one mesh per material key: 'ns' (cool windows) and 'gold' (gold windows, for High Frontier's ballroom and the
// Casino Club). A frame is a resident-level place on the rock: local +y is residents' up (-y in castle space), +x
// points away from the tether, and the shapes of a frame take their UVs in frame meters, so window rows stay level.
// A number in place of a material key puts the part into the floodlit set (flood below) in that color.
//
//   kit(ctx) -> { frame(θ, φ, { yaw, sink }), frameN(θ, φ, along), frameOf(matrix), set(key), signs, solarMat, glass, flood, ballroom }
//   frame   -> { M, at(x, y, z), dir(x, y, z), ground(x, z), sub(matrix), put(key, geo, set), box, cyl, plinth, tube }

import * as THREE from 'three';

const V = THREE.Vector3, D = Math.PI / 180, TAU = Math.PI * 2;
const PALETTE = { ns: 'cool', gold: 'gold' };

// A lit material that also takes a share k of its own color as light, as if the district's floodlights found it.
// Call it before ctx.patch, which keeps this hook.

export const selfLit = (m, k, key) => {
  m.onBeforeCompile = s => {
    s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * ${k.toFixed(3)};`);
  };
  m.customProgramCacheKey = () => key;
  return m;
};

// UV spots that sample no window: a dark spot between windows, for roofs, rims and plain faces.

const NOWIN = [.3, .25];
export const noWin = g => { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, ...NOWIN); g.userData.uv = true; return g; };

// Drum UVs in meters round and up a cylinder of radius r and height h, caps without windows.

export const drumUV = (g, r, h) => {
  const uv = g.attributes.uv, n = g.attributes.normal;
  for (let i = 0; i < uv.count; i++) {
    if (Math.abs(n.getY(i)) > .7) uv.setXY(i, ...NOWIN);
    else uv.setXY(i, uv.getX(i) * TAU * r, uv.getY(i) * h);
  }
  g.userData.uv = true;
  return g;
};

// Points across a w by d footprint, centered, turned by ry, for ground samples.

const FOOT = [[0, 0], [-.5, -.5], [.5, -.5], [-.5, .5], [.5, .5], [0, -.5], [0, .5], [-.5, 0], [.5, 0]];
const turn = (u, v, ry) => [u * Math.cos(ry) + v * Math.sin(ry), -u * Math.sin(ry) + v * Math.cos(ry)];

export function kit(ctx) {
  const { parts, rock } = ctx, sets = new Map();
  const set = (key = 'ns') => {
    if (!sets.has(key)) sets.set(key, ctx.mod(`nearside-${key}`, { shared: key, open: false, palette: PALETTE[key] ?? 'cool', rand: ctx.rng }));
    return sets.get(key);
  };

  function frameOf(M) {
    const N = new THREE.Matrix3().getNormalMatrix(M), inv = M.clone().invert(), _o = new V(), _d = new V();
    const F = {
      M, inv,
      at: (x, y, z, out = new V()) => out.set(x, y, z).applyMatrix4(M),
      dir: (x, y, z, out = new V()) => out.set(x, y, z).applyMatrix3(N).normalize(),
      local: (p, out = new V()) => out.copy(p).applyMatrix4(inv),

      // The rock's height in this frame under local (x, z), by a ray down from top. Rock that rises past top
      // reads as top.

      ground(x, z, top = 500) {
        const s = rock.raycast(F.at(x, top, z, _o), F.dir(0, -1, 0, _d), top + 900);
        return s == null ? -900 : top - s;
      },
      sub: L => frameOf(M.clone().multiply(L)),

      // Geometry in frame meters into a set's bin.

      put(key, g, s = 'ns') {
        if (typeof key === 'number') return flood.put(F, g, key);
        parts.tri(g, key); g.applyMatrix4(M); set(s).put(key, g); return g;
      },
      raw(key, g, s = 'ns') { g.applyMatrix4(M); set(s).put(key, g); return g; },
      box: (key, w, h, d, x, y, z, ry = 0, s) => F.put(key, new THREE.BoxGeometry(w, h, d).rotateY(ry).translate(x, y, z), s),
      cyl: (key, r0, r1, y0, y1, x = 0, z = 0, seg = 0, s) =>
        F.put(key, new THREE.CylinderGeometry(r1, r0, y1 - y0, seg || Math.max(12, Math.ceil(Math.max(r0, r1) / 3)), 1).translate(x, (y0 + y1) / 2, z), s),

      // A tube of radius r through points [x, y, z], for ribs, rails and cables.

      tube(key, pts, r, s, seg = 0) {
        const c = new THREE.CatmullRomCurve3(pts.map(p => new V(...p)));
        return F.put(key, new THREE.TubeGeometry(c, seg || Math.max(4, pts.length * 3), r, 5), s);
      },

      // Ground under a w by d footprint at (x, z), turned by ry: the lowest and highest samples.

      span(w, d, x, z, ry = 0) {
        let lo = Infinity, hi = -Infinity;
        for (const [u, v] of FOOT) {
          const [a, b] = turn(u * w, v * d, ry), g = F.ground(x + a, z + b);
          lo = Math.min(lo, g); hi = Math.max(hi, g);
        }
        return { lo, hi };
      },

      // A footing under a w by d footprint up to top, in cells no wider than cell, each down to its own ground,
      // so a slope gets a stepped plinth rather than one tall wall. Returns the lowest bottom.

      plinth(key, w, d, x, z, top, { ry = 0, cell = 30, sink = 6, s } = {}) {
        const nu = Math.max(1, Math.ceil(w / cell)), nv = Math.max(1, Math.ceil(d / cell)), cw = w / nu, cd = d / nv;
        let low = top;
        for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
          const [a, b] = turn((i + .5) * cw - w / 2, (j + .5) * cd - d / 2, ry), g = F.span(cw, cd, x + a, z + b, ry).lo - sink;
          if (g >= top - .5) continue;
          F.box(key, cw, top - g, cd, x + a, (top + g) / 2, z + b, ry, s);
          low = Math.min(low, g);
        }
        return low;
      },
    };
    return F;
  }

  function frame(θ, φ, { yaw = 0, sink = 0 } = {}) {
    const o = new THREE.Object3D();
    ctx.seat(o, θ, φ, { up: 'resident', sink, yaw: yaw * D });
    o.updateMatrix();
    const F = frameOf(o.matrix.clone());
    F.θ = θ; F.φ = φ;
    return F;
  }

  // A frame on the surface's normal at (θ, φ), local +x along the castle direction along, sunk by sink.

  function frameN(θ, φ, along, sink = 0) {
    const { p, n } = rock.surface(θ, φ, 20), x = along.clone().addScaledVector(n, -along.dot(n)).normalize();
    return frameOf(new THREE.Matrix4().makeBasis(x, n, new V().crossVectors(x, n)).setPosition(p.addScaledVector(n, -sink)));
  }

  // ---------- signs ----------

  // One atlas for every sign, so all of them draw in one call. Text reads upright in the default camera
  // (castle +y up). INVENTED looks.

  const SIGNS = [
    ['hf', 'HIGH FRONTIER', '#f4f1e8', '600 120px "DIN Condensed", "Arial Narrow", Arial, sans-serif'],
    ['casino', 'CASINO CLUB', '#ffd36a', 'italic 700 120px Georgia, "Times New Roman", serif'],
    ['med', 'MEDICAL', '#ffffff', '700 120px "DIN Condensed", "Arial Narrow", Arial, sans-serif'],
    ['habsA', 'HABS A', '#dfeeff', '700 120px "DIN Condensed", "Arial Narrow", Arial, sans-serif'],
    ['habsB', 'HABS B', '#dfeeff', '700 120px "DIN Condensed", "Arial Narrow", Arial, sans-serif'],
  ];
  const canvas = document.createElement('canvas'), g2 = canvas.getContext('2d'), rects = {};
  canvas.width = 1024; canvas.height = 1024;
  let y = 0;
  for (const [k, text, color, font] of SIGNS) {
    g2.font = font;
    const w = Math.min(1000, Math.ceil(g2.measureText(text).width) + 24), h = 140;
    g2.fillStyle = color; g2.textAlign = 'center'; g2.textBaseline = 'middle';
    g2.fillText(text, 512, y + h / 2 + 6);
    rects[k] = { u0: (512 - w / 2) / 1024, u1: (512 + w / 2) / 1024, v0: 1 - (y + h) / 1024, v1: 1 - y / 1024, aspect: w / h };
    y += h + 8;
  }

  // A red cross on a white field for the medical pad sign.

  g2.fillStyle = '#ffffff'; g2.fillRect(8, y, 140, 140);
  g2.fillStyle = '#e8202a'; g2.fillRect(8 + 50, y + 14, 40, 112); g2.fillRect(8 + 14, y + 50, 112, 40);
  rects.cross = { u0: 8 / 1024, u1: 148 / 1024, v0: 1 - (y + 140) / 1024, v1: 1 - y / 1024, aspect: 1 };
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const signMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, color: new THREE.Color(2.2, 2.2, 2.2), depthWrite: false });
  const signGeos = [];

  // A sign h meters tall in frame F, centered at (x, y, z), facing local direction a (radians round y, 0 = +x).
  // Its top points toward local -y (castle +y), so it reads upright in the default camera.

  const signs = {
    rects,
    add(F, k, h, x, y, z, a = 0) {
      const r = rects[k], w = h * r.aspect, g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) ? r.u1 : r.u0, uv.getY(i) ? r.v1 : r.v0);
      g.rotateZ(Math.PI).rotateY(Math.PI / 2 - a).translate(x, y, z).applyMatrix4(F.M);
      signGeos.push(g);
    },
    mesh() {
      if (!signGeos.length) return null;
      const g = mergeAll(signGeos), m = new THREE.Mesh(g, signMat);
      m.name = 'nearside:signs';
      m.userData.casts = false;
      m.renderOrder = 2;
      return m;
    },
  };

  // ---------- solar panels ----------

  // Dark blue cells in a thin dark frame, one tile per 12 m panel bay. Faces that are not the cell face sample
  // SOLAR_BACK, inside a cell.

  const cells = parts.canvasTex(128, 128, g => {
    g.fillStyle = '#4a5058'; g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      g.fillStyle = `rgb(${20 + (i * 7 + j * 3) % 7},${32 + (i + j) % 5 * 3},${66 + (i * 3 + j) % 7 * 4})`;
      g.fillRect(i * 32 + 1, j * 32 + 1, 30, 30);
    }
  }, [1 / 12, 1 / 12]);
  const solarMat = ctx.patch(new THREE.MeshStandardMaterial({ map: cells, roughness: .3, metalness: .45, color: 0x8090b0 }));

  // Curtain wall for High Frontier and the habs' window bands: dark blue-green glass with a cool window grid, one draw
  // call. It casts no shadow, so High Frontier's slab does not lay a black slab of night at its own foot.

  const glassGeos = [], glassMat = ctx.patch(new THREE.MeshStandardMaterial({
    color: 0x2a3c46, metalness: .6, roughness: .26, map: parts.plates(ctx.rng), emissive: 0xffffff, emissiveMap: parts.windows('cool', ctx.rng), emissiveIntensity: 1.8,
  }));
  const glass = {
    put(F, g) { parts.tri(g, 'hull'); glassGeos.push(g.applyMatrix4(F.M)); },
    raw(g) { glassGeos.push(g); },
    mesh() {
      const m = new THREE.Mesh(mergeAll(glassGeos), glassMat);
      m.name = 'nearside:glass';
      m.userData.casts = false;
      return m;
    },
  };

  // Floodlit sets: pale plates with a window grid, lit a little by themselves. Vertex colors tint each part. flood
  // (cool windows) holds white wards, silver cladding and regolith-gray terrace roofs. ballroom (gold windows, gold
  // metal) holds High Frontier's drum and the slab's frame, and casts no shadow, so the tower does not throw a disc
  // of night on its own foot. One draw call each.

  const _c = new THREE.Color();
  const paint = (g, color) => {
    _c.set(color).convertSRGBToLinear();
    const n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n * 3; i += 3) { a[i] = _c.r; a[i + 1] = _c.g; a[i + 2] = _c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    return g;
  };
  const floodSet = (name, { palette = 'cool', metalness = .2, roughness = .62, k = .16, casts = true } = {}) => {
    const geos = [], mat = ctx.patch(selfLit(new THREE.MeshStandardMaterial({
      vertexColors: true, roughness, metalness, map: parts.plates(ctx.rng), emissive: 0xffffff, emissiveMap: parts.windows(palette, ctx.rng), emissiveIntensity: 1.9,
    }), k, `nearside-${name}`));
    return {
      put(F, g, color) { if (!g.userData.uv) parts.tri(g, 'hull'); geos.push(paint(g, color).applyMatrix4(F.M)); return g; },
      raw(g, color) { geos.push(paint(g, color)); return g; },
      mesh() {
        if (!geos.length) return null;
        const m = new THREE.Mesh(mergeAll(geos, ['position', 'normal', 'uv', 'color']), mat);
        m.name = `nearside:${name}`;
        if (casts) m.userData.static = true;
        else m.userData.casts = false;
        return m;
      },
    };
  };
  const flood = floodSet('flood'), ballroom = floodSet('ballroom', { palette: 'gold', metalness: .5, roughness: .35, k: .1, casts: false });

  return { frame, frameN, frameOf, set, signs, signMat, solarMat, glass, flood, ballroom, parts, rock, rng: ctx.rng };
}

// Merges position, normal and uv of non-indexed or indexed geometries into one.

export function mergeAll(list, keys = ['position', 'normal', 'uv']) {
  const geos = list.map(g => (g.index ? g.toNonIndexed() : g));
  const out = new THREE.BufferGeometry();
  for (const k of keys) {
    if (!geos.every(g => g.attributes[k])) continue;
    const size = geos[0].attributes[k].itemSize, n = geos.reduce((a, g) => a + g.attributes[k].count, 0), arr = new Float32Array(n * size);
    let o = 0;
    for (const g of geos) { arr.set(g.attributes[k].array, o); o += g.attributes[k].array.length; }
    out.setAttribute(k, new THREE.BufferAttribute(arr, size));
  }
  return out;
}

export { V, D, TAU };
