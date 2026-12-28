// Painted geometry for the traffic district's own meshes: craft, tube-cars, canisters and the construction
// platforms. A painter collects parts.js shapes in bins by paint key, then bakes them into one geometry whose vertex
// colors, glow and window weights come from the key. One lit material draws all of it, so each mover type or the
// whole set of platforms costs one draw call. Every shape here is INVENTED.
//
//   painter(THREE, rand) -> m       a scratch module for parts.js shapes (box, cyl, rod, arc, disc) plus m.ball,
//                                   m.cone, m.capsule; m.bake(flood) -> BufferGeometry
//   material(THREE, parts, patch, rand) -> MeshStandardMaterial
//   craft(THREE, parts) -> { spaxi, ore, car, can, pod }   geometries, +x forward, +y up
//   platform(THREE, parts, kind, rand, lamps) -> BufferGeometry   kind 0 hull jig, 1 ring jig, 2 smelter; dock at +x
//
// flood: { lamps: [[x, y, z]], gain, fall, cap }. Each lamp adds gain · cos / (1 + (d / fall)²) of the paint's
// color as glow, capped at cap times the color, so a part in the dark reads by pools of its own lamps. No shadowing
// between parts.

import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { pieces } from '../../../landmarks/pod.js';

// Paint keys: base color (sRGB hex), glow (linear, added as light), window weight (the ribbon texture's share),
// flood weight, and the plate texture's scale (deck plates run four times larger).

const PAINT = {
  white: [0xf2f3f4, 0, 0], plain: [0xc4cad0, 0, 0], dark: [0x3a424c, 0, 0], solar: [0x22346a, 0, 0, .15],
  deck: [0x6c737a, 0, 0, 1, .25], gold: [0xd4a548, 0, 0], copper: [0xb06a40, 0, 0], rust: [0xa0603a, 0, 0],
  orange: [0xe0761e, 0, 0], hazard: [0xe8b820, 0, 0], band: [0x58606a, 0, 1], glass: [0x0c1218, [.25, .55, 1.1], 0],
  lamp: [0, [2.6, 2.45, 2.15], 0], warm: [0, [3.2, 1.75, .85], 0], win: [0, [1.3, .95, .55], 0],
  red: [0, [3, .25, .16], 0], green: [0, [.3, 2.6, .55], 0], blue: [0, [.45, .95, 2.4], 0], dim: [0, [.55, .62, .7], 0],
};

export function painter(THREE, rand = Math.random) {
  const bins = {};
  const m = {
    bins, rand,
    put(k, g) {
      if (!PAINT[k]) throw new Error(`traffic kit: no paint ${k}`);
      g = g.index ? g.toNonIndexed() : g;
      for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(a)) g.deleteAttribute(a);
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      (bins[k] ??= []).push(g);
    },

    // Low-poly shapes the kit lacks: a ball scaled (sx, sy, sz), a cone from r0 at y0 to r1 at y1 along a unit
    // axis, a capsule along x.

    ball(r, x, y, z, key, sx = 1, sy = 1, sz = 1, w = 12, h = 7) { m.put(key, uv(new THREE.SphereGeometry(r, w, h).scale(sx, sy, sz).translate(x, y, z))); },
    cone(r0, r1, len, p, dir, key, seg = 12, open = false) {
      const g = new THREE.CylinderGeometry(r1, r0, len, seg, 1, open).translate(0, len / 2, 0);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...dir).normalize()));
      m.put(key, uv(g.translate(...p)));
    },
    capsule(r, len, x, y, z, key, seg = 10) { m.put(key, uv(new THREE.CapsuleGeometry(r, len, 3, seg).rotateZ(Math.PI / 2).translate(x, y, z))); },

    // Runs make(scratch) and moves its shapes in through the Matrix4 mat, for kit shapes built round the y axis.

    into(mat, make) {
      const s = painter(THREE, rand);
      make(s);
      for (const [k, list] of Object.entries(s.bins)) for (const g of list) m.put(k, g.applyMatrix4(mat));
    },

    // One geometry: position, normal, uv (meters), color, aGlow, aWin. flood bakes lamplight into the plain paints.

    bake(flood) {
      const list = [];
      for (const [k, geos] of Object.entries(bins)) {
        const [hex, gl, win, fw = 1, us = 1] = PAINT[k], c = new THREE.Color(hex), gw = gl || [0, 0, 0];
        for (const g of geos) {
          const n = g.attributes.position.count, C = new Float32Array(n * 3), G = new Float32Array(n * 3), W = new Float32Array(n).fill(win);
          for (let i = 0; i < n * 3; i += 3) { C[i] = c.r; C[i + 1] = c.g; C[i + 2] = c.b; G[i] = gw[0]; G[i + 1] = gw[1]; G[i + 2] = gw[2]; }
          if (flood && !gl && !win && fw > 0) lit(g, C, G, flood, fw);
          if (us !== 1) { const u = g.attributes.uv.array; for (let i = 0; i < u.length; i++) u[i] *= us; }
          g.setAttribute('color', new THREE.BufferAttribute(C, 3));
          g.setAttribute('aGlow', new THREE.BufferAttribute(G, 3));
          g.setAttribute('aWin', new THREE.BufferAttribute(W, 1));
          list.push(g);
        }
      }
      const out = mergeGeometries(list);
      out.computeBoundingSphere();
      return out;
    },
  };

  // UVs in meters along each face's main axis, so plates keep their size.

  const uv = g => {
    g = g.index ? g.toNonIndexed() : g;
    const p = g.attributes.position, nn = g.attributes.normal, a = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) {
      const ax = Math.abs(nn.getX(i)), ay = Math.abs(nn.getY(i)), az = Math.abs(nn.getZ(i));
      const [u, v] = ay > ax && ay > az ? [p.getX(i), p.getZ(i)] : ax >= az ? [p.getZ(i), p.getY(i)] : [p.getX(i), p.getY(i)];
      a[i * 2] = u; a[i * 2 + 1] = v;
    }
    g.setAttribute('uv', new THREE.BufferAttribute(a, 2));
    return g;
  };
  m.uv = uv;
  return m;
}

// The lit material: vertex color on hull plates, ribbon windows where aWin is set, aGlow added as light.

export function material(THREE, parts, patch, rand) {
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true, map: parts.plates(rand), emissive: 0xffffff, emissiveIntensity: 1.3,
    emissiveMap: parts.ribbons('cool', rand), roughness: .5, metalness: .35,
  });
  mat.map.repeat.multiplyScalar(.5);
  mat.name = 'traffic craft';
  mat.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader
      .replace('void main() {', 'attribute vec3 aGlow;\nattribute float aWin;\nvarying vec3 vGlow;\nvarying float vWin;\nvoid main() {\n  vGlow = aGlow;\n  vWin = aWin;');
    sh.fragmentShader = sh.fragmentShader
      .replace('void main() {', 'varying vec3 vGlow;\nvarying float vWin;\nvoid main() {')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance = totalEmissiveRadiance * vWin + vGlow;');
  };
  return patch(mat);
}

// Floodlight on one part: glow = color · min(cap, w · gain · Σ cos / (1 + (d / fall)²)), slightly warm.

function lit(g, C, G, { lamps, gain = .4, fall = 45, cap = 1 }, w) {
  const p = g.attributes.position, n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    let f = 0;
    for (const [x, y, z] of lamps) {
      const dx = x - p.getX(i), dy = y - p.getY(i), dz = z - p.getZ(i), d = Math.hypot(dx, dy, dz) || 1;
      f += Math.max(0, (dx * n.getX(i) + dy * n.getY(i) + dz * n.getZ(i)) / d) / (1 + (d / fall) ** 2);
    }
    f = Math.min(cap, f * gain * w);
    G[i * 3] = C[i * 3] * f; G[i * 3 + 1] = C[i * 3 + 1] * f * .96; G[i * 3 + 2] = C[i * 3 + 2] * f * .9;
  }
}

// ---------- craft ----------

export function craft(THREE, parts) {
  const { box, rod } = parts, out = {};

  // Spaxi: a blunt short-range taxi, 18 m nose to tail, with solar wings and twin ion nozzles (SotB). White hull,
  // an orange band, a lit cabin and a glazed nose. Nav lights at the wing tips.

  let m = painter(THREE);
  box(m, 12, 4.6, 6.6, 0, 3.2, 0, 'white');
  box(m, 4.2, 3.6, 5.6, 7.6, 3, 0, 'white');
  box(m, .3, 1.5, 4.4, 9.85, 3.4, 0, 'glass');
  box(m, 12.2, .9, 6.8, 0, 3.6, 0, 'orange');
  box(m, 7, .5, 4.4, -.5, 5.75, 0, 'plain');
  for (const s of [-1, 1]) {
    for (let k = 0; k < 4; k++) box(m, 1.3, .8, .2, 3.6 - k * 2.4, 2.4, s * 3.42, 'warm');
    box(m, 9.5, .4, .6, 0, .3, s * 2.4, 'dark');
    for (const x of [-3.5, 3.5]) box(m, .5, 1.2, .5, x, 1, s * 2.4, 'dark');
    box(m, 1.6, .4, 3.2, -1, 4, s * 4.9, 'dark');
    box(m, 3.6, .25, 8.6, -1, 4, s * 10.6, 'solar');
    box(m, .5, .5, .5, -1, 4, s * 15.1, s > 0 ? 'green' : 'red');
  }
  box(m, 2.4, 3.6, 5, -7.2, 3.2, 0, 'dark');
  for (const z of [-1.4, 1.4]) { m.cone(.9, .6, 1.4, [-8.3, 3.2, z], [-1, 0, 0], 'dark', 10, true); box(m, .1, 1.1, 1.1, -9.75, 3.2, z, 'blue'); }
  box(m, .4, .4, .4, -8.6, 5.2, 0, 'lamp');
  out.spaxi = m.bake();

  // Ore shuttle: a cab, a spine and a rust-red c-con ore canister in a frame, 34 m long, on four legs 6.4 m long.

  m = painter(THREE);
  box(m, 7, 5.4, 7.6, 13, 0, 0, 'white');
  box(m, .3, 1.6, 6, 16.6, .6, 0, 'glass');
  box(m, 7.2, 1, 7.8, 13, -1.2, 0, 'orange');
  box(m, 30, 2.2, 2.2, -1, 0, 0, 'dark');
  m.capsule(4.6, 14, -2, 0, 0, 'rust', 10);
  for (const x of [-7, -2, 3]) m.into(new THREE.Matrix4().makeRotationZ(Math.PI / 2).setPosition(x, 0, 0), q => parts.arc(q, 4.7, 5.3, -.5, .5, 0, Math.PI * 2, 'dark', 'dark'));
  for (const x of [-11, 7]) for (const [y, z] of [[5, 5], [5, -5], [-5, 5], [-5, -5]]) rod(m, [x, y * .9, z * .9], [x + (x < 0 ? -2 : 2), 0, 0], .35, 'dark');
  box(m, 1, 1.2, 11, -2, 0, 0, 'hazard');
  box(m, 4, 4.4, 5, -16, 0, 0, 'dark');
  for (const [y, z] of [[1.2, 1.2], [1.2, -1.2], [-1.2, 1.2], [-1.2, -1.2]]) { m.cone(.8, .5, 1.2, [-18, y, z], [-1, 0, 0], 'dark', 8, true); box(m, .1, .9, .9, -19.25, y, z, 'blue'); }
  for (const s of [-1, 1]) box(m, 6, .3, 4, -14, 0, s * 4.6, 'plain');
  box(m, .5, .5, .5, 16.8, 2.9, 0, 'lamp');
  for (const x of [-11, 7]) for (const z of [-1, 1]) { rod(m, [x, -3.4, z * 3.6], [x + (x < 0 ? -1.2 : 1.2), -6.1, z * 5.4], .3, 'dark'); box(m, 2, .3, 2, x + (x < 0 ? -1.2 : 1.2), -6.25, z * 5.4, 'dark'); }
  out.ore = m.bake();

  // Tube-car: a capsule 30 m long with a lit window band and a red tail lamp, nose along +x.

  m = painter(THREE);
  m.capsule(2.7, 24, 0, 0, 0, 'white', 12);
  for (const s of [-1, 1]) box(m, 20, 1.1, .2, 0, .5, s * 2.72, 'warm');
  box(m, 22, .5, 5.8, 0, -2.1, 0, 'dark');
  box(m, .6, .6, .6, -15.2, 0, 0, 'red');
  box(m, .6, .6, .6, 15.2, 0, 0, 'lamp');
  out.car = m.bake();

  // He-3 canister: a white cryotank 13 m long with a yellow band.

  m = painter(THREE);
  m.capsule(2.3, 8.4, 0, 0, 0, 'white', 10);
  box(m, 1.6, 4.8, 4.8, 0, 0, 0, 'hazard');
  out.can = m.bake();

  // Slingshot pod: the shared cargo pod, nose along +x.

  m = painter(THREE);
  const PAINTS = { hull: 'white', steel: 'dark', dark: 'dark', post: 'hazard', leaf: 'white', cyan: 'blue', amber: 'warm' };
  for (const { g, key } of pieces({ kind: 'cargo' })) m.put(PAINTS[key], m.uv(g.rotateZ(-Math.PI / 2)));
  out.pod = m.bake();
  return out;
}

// ---------- construction platforms ----------

// Free-flying yards a few km off, fed by ore shuttles from the mines (NAD06). Built round the origin with the ore
// dock's mouth at +x (DOCK), so a shuttle comes in along -x. kind 0: a long truss with a ship hull going up in a
// jig. kind 1: a station ring half built round a hub. kind 2: a smelter with tanks, furnaces and radiators.

export const DOCK = [150, 0, 0];

export function platform(THREE, parts, kind, rand, lamps) {
  const { box, rod, arc } = parts, m = painter(THREE, rand), TAU = Math.PI * 2;
  const truss = (x0, x1, h, w, step, key = 'dark', r = .9) => {
    for (const [y, z] of [[h, w], [h, -w], [-h, w], [-h, -w]]) rod(m, [x0, y, z], [x1, y, z], r * 1.4, key);
    for (let x = x0; x < x1 - 1; x += step) {
      const b = Math.min(x + step, x1);
      for (const [y, z] of [[h, w], [-h, -w]]) { rod(m, [x, y, z], [x, y, -z], r, key); rod(m, [x, y, z], [x, -y, z], r, key); }
      rod(m, [x, h, w], [b, -h, w], r, key); rod(m, [x, -h, -w], [b, h, -w], r, key);
      rod(m, [x, h, -w], [b, h, w], r, key); rod(m, [x, -h, w], [b, -h, -w], r, key);
    }
  };

  // Every kind: the ore dock at +x, a hopper with a flared mouth, hazard collar and lamps; solar wings; a crew
  // block with lit windows; beacon posts.

  box(m, 34, 34, 34, 122, 0, 0, 'rust');
  box(m, 36, 4, 36, 122, 19, 0, 'dark');
  m.cone(9, 16, 12, [138.5, 0, 0], [1, 0, 0], 'dark', 16, true);
  const turn = (x, y = 0) => new THREE.Matrix4().makeRotationZ(Math.PI / 2).setPosition(x, y, 0);
  m.into(turn(150.4), q => arc(q, 16, 18, -1, 1, 0, TAU, 'hazard', 'hazard'));
  for (let k = 0; k < 4; k++) box(m, 1.2, 1.2, 1.2, 151.6, 19 * Math.cos(k * TAU / 4 + TAU / 8), 19 * Math.sin(k * TAU / 4 + TAU / 8), 'dim');

  if (kind === 0) {
    truss(-150, 104, 9, 9, 16);
    box(m, 40, 26, 30, -128, 0, 26, 'band');
    box(m, 42, 2, 32, -128, 14, 26, 'plain');
    box(m, 24, 18, 22, -128, 0, -24, 'plain');
    for (let x = -60; x <= 60; x += 10) m.into(turn(x, 44), q => arc(q, 27, 29.5, -1.2, 1.2, 0, TAU, 'dark', 'dark'));
    for (let x = -55; x <= 15; x += 10) m.into(turn(x, 44), q => arc(q, 29.8, 30.6, -5, 5, Math.PI * .1, Math.PI * (x < -30 ? 1.3 : .9), 'white', 'white'));
    box(m, 130, 4, 6, 0, 12, 0, 'dark');
    for (const x of [-40, 0, 40]) box(m, 4, 6, 56, x, 15, 0, 'dark');
    for (const x of [-70, 70]) { rod(m, [x, 9, 0], [x, 80, 0], 1.6, 'plain'); rod(m, [x, 80, -36], [x, 80, 36], 1.4, 'plain'); for (const z of [-36, 36]) rod(m, [x, 9, z * .3], [x, 80, z], 1.2, 'dark'); }
    box(m, 150, 3, 4, 0, 82, 0, 'plain');
    box(m, 10, 6, 8, 12, 76, 0, 'orange');
    for (const s of [-1, 1]) { box(m, 3, 3, 24, -40, 0, s * 18, 'dark'); box(m, 70, .6, 34, -40, 0, s * 48, 'solar'); box(m, 70, .6, 34, 40, 0, s * 48, 'solar'); box(m, 3, 3, 24, 40, 0, s * 18, 'dark'); }
  } else if (kind === 1) {
    truss(-40, 104, 7, 7, 16);
    m.ball(20, 0, 0, 0, 'plain', 1, 1, 1, 16, 10);
    box(m, 30, 18, 18, -30, 0, 0, 'band');
    for (let k = 0; k < 6; k++) {
      const a = k * TAU / 6;
      rod(m, [0, 18 * Math.cos(a), 18 * Math.sin(a)], [0, 92 * Math.cos(a), 92 * Math.sin(a)], 1.5, 'dark');
    }
    for (let k = 0; k < 24; k++) {
      const a0 = k * TAU / 24, a1 = (k + .92) * TAU / 24, done = k < 15;
      m.into(turn(0), q => done ? arc(q, 92, 100, -12, 12, a0, a1, 'band', 'plain') : arc(q, 95, 97, -10, 10, a0, a1, 'dark', 'dark'));
      m.into(turn(0), q => arc(q, 90, 102, -1, 1, a0, a1 + TAU / 240, 'dark', 'dark'));
    }
    for (const s of [-1, 1]) box(m, 60, .6, 30, -70, 0, s * 38, 'solar');
    box(m, 2, 2, 50, -70, 0, 0, 'dark');
  } else {
    truss(-120, 104, 8, 8, 16);
    for (const [x, z] of [[-90, 26], [-90, -26], [-56, 26], [-56, -26]]) m.ball(15, x, 0, z, 'white', 1, 1, 1, 14, 9);
    box(m, 46, 30, 34, 40, 0, 0, 'band');
    box(m, 48, 3, 36, 40, 16.5, 0, 'dark');
    for (const x of [26, 54]) m.cone(5, 3, 26, [x, 15, 0], [0, 1, 0], 'dark', 12);
    for (const x of [26, 54]) box(m, 7, 1, 7, x, 41.6, 0, 'warm');
    for (const s of [-1, 1]) for (const x of [-10, 10]) box(m, 14, 70, .6, x, s * 50, 0, 'plain');
    box(m, 30, 18, 18, -10, 0, 0, 'dark');
    for (const s of [-1, 1]) box(m, 60, .6, 30, -90, 0, s * 54, 'solar');
  }
  return m.bake({ lamps, gain: .35, fall: 45, cap: .9 });
}
