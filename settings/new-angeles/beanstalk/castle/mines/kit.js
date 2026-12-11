// The mines' own build kit. Static geometry goes into bins by material key, in castle space, and merges into one mesh
// per key at the end. Each vertex then takes a floodlight term from the district's lamps, so Farside structures read
// by their own lamps while the sun leaves them in shadow. parts.js shapes still fill the bins through scratch modules.
//
//   kit(ctx) -> { bins, frame, groundY, scratch, commit, put, box, sweep, skin, onRock, posts, decal, signs,
//                 finish, lit, bake }
//   domeGeo(r, detail, cut, rand, lon0)   a geodesic dome with per-panel UVs into the dome atlas and a rust tint
//   domeAtlas(rand)                       { map, emissive } panel textures: cream, rust streaks, windows, patches
//   signAtlas(rand)                 { tex, rects } the district's signs on one canvas

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const V = THREE.Vector3;

// Adds lamp light to the emissive term: emissive += albedo × flood, where flood is a per-vertex color.

const floodHook = shader => {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute vec3 flood;\nvarying vec3 vFlood;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFlood = flood;');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vFlood;')
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vFlood;');
};

export function kit(ctx) {
  const { rock, parts } = ctx, bins = {};

  // A site frame on the rock. up 'normal' follows the surface normal averaged over span meters; up 'resident' levels
  // floors to -y with local +x away from the tether. end 'roof' puts local y = height on the surface.

  function frame(θ, φ, { span = 100, up = 'normal', sink = 0, yaw = 0, end = 'floor', height = 0, X: xHint } = {}) {
    const { p, n } = rock.surface(θ, φ, span);
    const Y = up === 'resident' ? new V(0, -1, 0) : n.clone();
    let X = xHint ? xHint.clone().addScaledVector(Y, -xHint.dot(Y)) : up === 'resident' ? new V(p.x, 0, p.z) : new V(0, 1, 0).cross(n);
    if (X.lengthSq() < 1e-6) X = new V(1, 0, 0);
    X.normalize();
    const Z = new V().crossVectors(X, Y);
    const M = new THREE.Matrix4().makeBasis(X, Y, Z);
    if (yaw) M.multiply(new THREE.Matrix4().makeRotationY(yaw));
    const o = p.clone().addScaledVector(n, -sink);
    if (end === 'roof') o.addScaledVector(Y, -height);
    M.setPosition(o);
    const inv = M.clone().invert();
    return { M, inv, p, n, X: new V().setFromMatrixColumn(M, 0), Y: new V().setFromMatrixColumn(M, 1), Z: new V().setFromMatrixColumn(M, 2),
      at: (x, y, z) => new V(x, y, z).applyMatrix4(M), dir: (x, y, z) => new V(x, y, z).transformDirection(M) };
  }

  // The ground's local height under local (x, z) in a frame.

  const _g = new V();
  function groundY(F, x, z) {
    _g.set(x, 0, z).applyMatrix4(F.M);
    const d = _g.clone().normalize();
    return d.multiplyScalar(rock.radius(d)).applyMatrix4(F.inv).y;
  }

  // A scratch module collects parts.js shapes in a frame's local space; commit moves them into the bins.

  const scratch = () => parts.mod('mines', { district: 'mines', rand: ctx.rng, open: false });
  function commit(m, M) {
    for (const [k, list] of Object.entries(m.bins)) for (const g of list) (bins[k] ??= []).push(M ? g.applyMatrix4(M) : g);
  }
  const put = (key, g) => (bins[key] ??= []).push(g.index ? g.toNonIndexed() : g);

  // A box in castle space with axes X, Y, Z (unit) and sizes w, h, d along them. UVs in meters.

  const _m = new THREE.Matrix4();
  function box(key, c, X, Y, Z, w, h, d) {
    const g = new THREE.BoxGeometry(w, h, d).toNonIndexed();
    const uv = g.attributes.uv, p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i));
      uv.setXY(i, ax > .5 ? p.getZ(i) : p.getX(i), ay > .5 ? p.getZ(i) : p.getY(i));
    }
    put(key, g.applyMatrix4(_m.makeBasis(X, Y, Z).setPosition(c)));
  }

  // A box section swept along a path: P points, U up vectors (unit), w wide, h high, starting b over the path.
  // Faces: top, sides and, with bottom, the underside. UVs run in meters along and across.

  function sweep(key, P, U, w, h, b = 0, { bottom = false, sides = true, top = true } = {}) {
    const pos = [], nor = [], uv = [], S = [], T = new V(), s = new V();
    let len = 0;
    const L = [0];
    for (let i = 0; i < P.length; i++) {
      T.copy(P[Math.min(P.length - 1, i + 1)]).sub(P[Math.max(0, i - 1)]);
      S.push(new V().crossVectors(T, U[i]).normalize());
      if (i) L.push(len += P[i].distanceTo(P[i - 1]));
    }
    const C = (i, x, y) => new V().copy(P[i]).addScaledVector(S[i], x).addScaledVector(U[i], y);
    const quad = (a, b2, c, d, n0, n1, u0, u1, v0, v1) => {
      for (const [p, n, t] of [[a, n0, [u0, v0]], [b2, n1, [u1, v0]], [c, n1, [u1, v1]], [a, n0, [u0, v0]], [c, n1, [u1, v1]], [d, n0, [u0, v1]]]) {
        pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); uv.push(...t);
      }
    };
    const hw = w / 2;
    for (let i = 0; i < P.length - 1; i++) {
      const j = i + 1, u0 = L[i], u1 = L[j];
      if (top) quad(C(i, hw, b + h), C(j, hw, b + h), C(j, -hw, b + h), C(i, -hw, b + h), U[i], U[j], u0, u1, hw, -hw);
      if (sides) {
        quad(C(i, hw, b), C(j, hw, b), C(j, hw, b + h), C(i, hw, b + h), S[i], S[j], u0, u1, b, b + h);
        quad(C(j, -hw, b), C(i, -hw, b), C(i, -hw, b + h), C(j, -hw, b + h), s.copy(S[j]).negate().clone(), s.copy(S[i]).negate().clone(), u1, u0, b, b + h);
      }
      if (bottom) quad(C(i, -hw, b), C(j, -hw, b), C(j, hw, b), C(i, hw, b), s.copy(U[i]).negate().clone(), s.copy(U[j]).negate().clone(), u0, u1, -hw, hw);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    put(key, g);
    return { S, L };
  }

  // A strip between two polylines A and B (castle points), facing along N[i]. Winding follows N.

  function skin(key, A, B, N) {
    const pos = [], nor = [], uv = [], e1 = new V(), e2 = new V(), f = new V();
    let u = 0;
    for (let i = 0; i < A.length - 1; i++) {
      const j = i + 1, du = A[j].distanceTo(A[i]);
      let q = [[A[i], N[i], u, 0], [A[j], N[j], u + du, 0], [B[j], N[j], u + du, B[j].distanceTo(A[j])], [B[i], N[i], u, B[i].distanceTo(A[i])]];
      f.crossVectors(e1.subVectors(q[1][0], q[0][0]), e2.subVectors(q[2][0], q[0][0]));
      if (f.dot(N[i]) < 0) q = [q[0], q[3], q[2], q[1]];
      for (const k of [0, 1, 2, 0, 2, 3]) { const [p, n, a, b] = q[k]; pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); uv.push(a, b); }
      u += du;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    put(key, g);
  }

  // The rock under a castle point: { p, n, d } with d the unit direction from the center.

  const D = Math.PI / 180;
  function onRock(q, span = 0) {
    const d = q.clone().normalize(), { p, n } = rock.surface(Math.acos(-d.y) / D, Math.atan2(d.z, d.x) / D, span);
    return { p, n, d };
  }

  // Square posts from each listed path point down to the rock and 4 m into it, where the path stands over 2 m clear.

  function posts(key, P, U, every, size, from = 0) {
    const d = new V(), side = new V(), fwd = new V();
    for (let i = from; i < P.length; i += every) {
      d.copy(P[i]).normalize();
      const clear = P[i].length() - rock.radius(d);
      if (clear < 2) continue;
      fwd.copy(P[Math.min(P.length - 1, i + 1)]).sub(P[Math.max(0, i - 1)]).normalize();
      side.crossVectors(fwd, U[i]).normalize();
      const h = clear + 4, c = P[i].clone().addScaledVector(U[i], -h / 2);
      box(key, c, fwd.clone().crossVectors(U[i], side).normalize(), U[i], side, size, h, size);
    }
  }

  // A flat sign on a face: c the center, f the face normal, up the text's up before it is laid on the face, w by h
  // meters, rect the atlas rectangle [u0, v0, u1, v1]. k scales the color (above 1 glows). The text sits off along f.

  const signs = { pos: [], uv: [], col: [] };
  function decal(c, f, up, w, h, rect, k = 1, list = signs) {
    const n = f.clone().normalize(), u = up.clone().addScaledVector(n, -up.dot(n)).normalize(), r = new V().crossVectors(u, n);
    const P = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];
    for (const [a, b] of P) {
      const p = c.clone().addScaledVector(r, a * w / 2).addScaledVector(u, b * h / 2);
      list.pos.push(p.x, p.y, p.z);
      list.uv.push(a < 0 ? rect[0] : rect[2], b < 0 ? rect[1] : rect[3]);
      list.col.push(k, k, k);
    }
  }

  // Merges the bins into one mesh per key and bakes each vertex's floodlight from lamps. mats maps keys to
  // materials; lit ones get the flood hook and the sun shadow.

  function finish(group, mats, lamps, ambient = {}) {
    const meshes = {};
    for (const [k, list] of Object.entries(bins)) {
      if (!mats[k]) { console.warn('mines: no material for', k); continue; }
      const lit = !mats[k].isMeshBasicMaterial, a = ambient[k];
      for (const x of list) {
        const keep = ['position', 'normal', 'uv', ...(mats[k].vertexColors ? ['color'] : [])];
        for (const n of Object.keys(x.attributes)) if (!keep.includes(n)) x.deleteAttribute(n);
        if (!lit) continue;

        // Each piece bakes only the lamps whose reach meets its bounds.

        x.computeBoundingSphere();
        const { center, radius } = x.boundingSphere, near = lamps.filter(l => l.p.distanceTo(center) < radius + (l.range ?? 200));
        const f = bake(x, near);
        if (a) for (let i = 0; i < f.length; i++) f[i] += a[i % 3];
        x.setAttribute('flood', new THREE.BufferAttribute(f, 3));
      }
      const g = mergeGeometries(list);
      if (!g) { console.error('mines: cannot merge', k); continue; }
      const mesh = new THREE.Mesh(g, mats[k]);
      mesh.name = `mines:${k}`;
      mesh.userData.static = true;
      group.add(mesh);
      meshes[k] = mesh;
    }
    return meshes;
  }

  // Floodlight on a vertex: the rock's lamp law (rock.gen.js bake) without occlusion, times a share of the sun's
  // strength on a lit material.

  function bake(g, lamps) {
    const P = g.attributes.position.array, N = g.attributes.normal.array, out = new Float32Array(P.length);
    const L = lamps.map(l => ({ p: l.p, c: l.color, pw: (l.power ?? 1) * 1.8 * (l.k ?? 1), r: l.range ?? 200, r2: (l.range ?? 200) ** 2 }));
    for (let i = 0; i < P.length; i += 3) {
      const x = P[i], y = P[i + 1], z = P[i + 2];
      for (const l of L) {
        const lx = l.p.x - x, ly = l.p.y - y, lz = l.p.z - z, d2 = lx * lx + ly * ly + lz * lz;
        if (d2 >= l.r2) continue;
        const d = Math.sqrt(d2), nl = (N[i] * lx + N[i + 1] * ly + N[i + 2] * lz) / Math.max(1e-3, d);
        if (nl <= 0) continue;
        const q = 1 - d2 / l.r2, e = l.pw * nl * q * q / (1 + (d * 3 / l.r) ** 2);
        out[i] += e * l.c[0]; out[i + 1] += e * l.c[1]; out[i + 2] += e * l.c[2];
      }
    }
    return out;
  }

  // A lit material for the bins: MeshStandardMaterial with the flood hook and the sun shadow.

  function lit(color, o = {}) {
    const m = new THREE.MeshStandardMaterial({ color, roughness: .6, metalness: .2, ...o });
    m.onBeforeCompile = floodHook;
    return ctx.patch(m);
  }

  return { bins, frame, groundY, scratch, commit, put, box, sweep, skin, onRock, posts, decal, signs, finish, lit, bake };
}

// ---------- the domes ----------

// Panel atlas: 4 × 8 cells on a 512 × 1024 canvas. Rows 0-3 hold panels that point up, rows 4-7 the same kinds
// pointing down, so every panel's top edge faces the dome's apex and its streaks run down. Kinds 0-7 cream,
// 8-11 cream with rust-brown streaks from the top seam, 12-13 window panels, 14 rust-brown, 15 a gray patch.

const CELL = 128, SIZE = 512, ROWS = 8;
const TRI_UP = [[.08, .9], [.92, .9], [.5, .1]], TRI_DOWN = [[.08, .1], [.92, .1], [.5, .9]];
const RUST = [122, 70, 48];
export function domeAtlas(r) {
  const make = () => { const c = document.createElement('canvas'); c.width = SIZE; c.height = SIZE * 2; return c; };
  const col = make(), emi = make(), g = col.getContext('2d'), e = emi.getContext('2d');
  g.fillStyle = '#2e2926'; g.fillRect(0, 0, SIZE, SIZE * 2);
  e.fillStyle = '#000'; e.fillRect(0, 0, SIZE, SIZE * 2);
  const path = (q, x, y, tri, inset = 0) => {
    const cx = x + CELL * .5, cy = y + CELL * (tri === TRI_UP ? .63 : .37);
    q.beginPath();
    tri.forEach(([u, v], i) => { const px = x + u * CELL, py = y + v * CELL, ix = px + (cx - px) * inset, iy = py + (cy - py) * inset; i ? q.lineTo(ix, iy) : q.moveTo(ix, iy); });
    q.closePath();
  };
  for (let c = 0; c < 32; c++) {
    const k = c % 16, tri = c < 16 ? TRI_UP : TRI_DOWN, x = (c % 4) * CELL, y = (c / 4 | 0) * CELL;
    const cream = [232 + r() * 14, 222 + r() * 12, 198 + r() * 12].map(v => v | 0);
    const base = k < 12 ? cream : k < 14 ? [200, 194, 180] : k === 14 ? RUST.map(v => v + r() * 14 | 0) : [176, 174, 168];
    g.save(); path(g, x, y, tri, .04); g.clip();
    const grad = g.createLinearGradient(x, y, x, y + CELL);
    grad.addColorStop(0, `rgb(${base.map(v => Math.min(255, v + 8))})`); grad.addColorStop(1, `rgb(${base.map(v => v - 18)})`);
    g.fillStyle = grad; g.fillRect(x, y, CELL, CELL);

    // Rust streaks start at the top seam and run down, some past the panel's foot. They narrow as they fall.

    if (k >= 8 && k <= 14) for (let i = 0; i < (k === 14 ? 10 : 5 + r() * 6 | 0); i++) {
      const sx = x + 14 + r() * 100, len = 40 + r() * 100, w = 3 + r() * 6, a = .4 + r() * .45;
      const sg = g.createLinearGradient(0, y, 0, y + len);
      sg.addColorStop(0, `rgba(${RUST.map(v => v + r() * 20 | 0)},${a})`); sg.addColorStop(1, `rgba(${RUST},0)`);
      g.fillStyle = sg; g.fillRect(sx, y, w, len); g.fillRect(sx + w * .3, y + len * .3, w * .4, len * .7);
    }
    for (let i = 0; i < 5; i++) { g.fillStyle = `rgba(60,44,34,${.03 + r() * .05})`; g.fillRect(x + r() * CELL, y + r() * CELL, 6 + r() * 20, 10 + r() * 30); }
    if (k === 15) { g.strokeStyle = 'rgba(60,58,54,.6)'; g.lineWidth = 2; g.strokeRect(x + 46, y + (tri === TRI_UP ? 62 : 34), 36, 30); }

    // Window panels: a dark band of small lit windows.

    if (k === 12 || k === 13) {
      const wy = y + (tri === TRI_UP ? 66 : 28);
      g.fillStyle = '#3a3a3c'; g.fillRect(x + 22, wy, 84, 34);
      e.save(); path(e, x, y, tri, .04); e.clip();
      for (let row = 0; row < 3; row++) for (let cc = 0; cc < 9; cc++) if (r() < .78) {
        e.fillStyle = ['#ffd9a0', '#ffe9c8', '#fff3d8', '#ffc890'][r() * 4 | 0];
        e.globalAlpha = .55 + r() * .45;
        e.fillRect(x + 26 + cc * 9, wy + 3 + row * 11, 6, 7);
      }
      e.restore(); e.globalAlpha = 1;
    }
    g.restore();

    // Seam: a light edge inside the dark lattice line.

    path(g, x, y, tri, .04); g.strokeStyle = 'rgba(255,250,236,.35)'; g.lineWidth = 2; g.stroke();
  }
  const tex = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  return { map: tex(col), emissive: tex(emi) };
}

// A geodesic dome of radius r: an icosphere with flat panels, cut below y = -cut·r. Each panel maps to one atlas
// cell with its top toward the apex. Rust gathers low and on the side at azimuth lon0, as streak panels, a few
// rust-brown panels and a vertex tint that runs across the seams. Windows ring the lower third, as habitat decks.

export function domeGeo(r, detail, cut, rand, lon0 = 0) {
  const src = new THREE.IcosahedronGeometry(r, detail), P = src.attributes.position;
  const pos = [], nor = [], uv = [], col = [], a = new V(), b = new V(), c = new V(), n = new V(), m = new V(), dn = new V(), Y = new V(0, 1, 0);
  const field = p => { const lat = p.y / r, lon = Math.atan2(p.z, p.x); return Math.max(0, Math.min(1, .35 - lat * .8 + .4 * Math.cos(lon - lon0))); };
  for (let i = 0; i < P.count; i += 3) {
    a.fromBufferAttribute(P, i); b.fromBufferAttribute(P, i + 1); c.fromBufferAttribute(P, i + 2);
    m.copy(a).add(b).add(c).multiplyScalar(1 / 3);
    const lat = m.y / r;
    if (lat < -cut) continue;
    n.subVectors(b, a).cross(c.clone().sub(a)).normalize();
    if (n.dot(m) < 0) { const t = b.clone(); b.copy(c); c.copy(t); n.negate(); }
    const f = field(m), u = rand();
    let k;
    if (lat > -.3 && lat < .1 && u < .24) k = 12 + (rand() < .5 ? 1 : 0);
    else if (lat > .3 && lat < .45 && u < .05) k = 12;
    else if (u < f * .06) k = 14;
    else if (u < f * .62) k = 8 + (rand() * 4 | 0);
    else k = rand() < .012 ? 15 : rand() * 8 | 0;

    // Down the dome from this panel; the vertex furthest up gets the cell's apex, or for a panel pointing down
    // the lowest vertex gets the cell's foot.

    dn.copy(m).normalize().multiplyScalar(m.y / m.length()).sub(Y);
    if (dn.lengthSq() < 1e-9) dn.set(1, 0, 0); else dn.normalize();
    const V3 = [a, b, c], h = V3.map(v => -v.dot(dn)), order = [0, 1, 2].sort((i, j) => h[j] - h[i]);
    const up = h[order[0]] - h[order[1]] > h[order[1]] - h[order[2]], tri = up ? TRI_UP : TRI_DOWN, cell = k + (up ? 0 : 16);
    const slot = up ? { [order[0]]: 2, [order[1]]: 0, [order[2]]: 1 } : { [order[2]]: 2, [order[0]]: 0, [order[1]]: 1 };
    const x0 = (cell % 4) * CELL, y0 = (cell / 4 | 0) * CELL;
    V3.forEach((p, j) => {
      const [tu, tv] = tri[slot[j]], t = field(p) * .5;
      pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z);
      uv.push((x0 + tu * CELL) / SIZE, 1 - (y0 + tv * CELL) / (SIZE * 2));
      col.push(1 - t * .2, 1 - t * .45, 1 - t * .58);
    });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

// ---------- signs ----------

// The district's signs, one per row of a 1024 canvas. Names and looks are INVENTED except the group names, which are
// canon (Humanity Labor, Human First, Alpha Prospecting, SXC).

const SIGNS = {
  project: { text: 'HUMANITY LABOR', font: '800 92px "DIN Condensed", "Arial Narrow", Arial, sans-serif', color: '#ffffff', soft: true },
  spray: { text: 'HUMAN FIRST', font: 'italic 800 96px "Arial Narrow", Arial, sans-serif', color: '#d8231c', spray: true },
  alpha: { text: 'α  ALPHA PROSPECTING', font: '700 84px "DIN Condensed", "Arial Narrow", Arial, sans-serif', color: '#f4f1ea', bg: '#1c2a3c' },
  union: { text: 'HUMANITY LABOR · FARSIDE LOCAL', font: '700 64px "DIN Condensed", "Arial Narrow", Arial, sans-serif', color: '#fff4e6', bg: '#8c1c16' },
  gate: { text: 'SXC TRAINING AREA · NO ACCESS', font: '700 60px "DIN Condensed", "Arial Narrow", Arial, sans-serif', color: '#111', bg: '#f0c02c', stripes: true },
  dome1: { text: 'DOME 1', font: '700 90px "DIN Condensed", "Arial Narrow", Arial, sans-serif', color: '#2a2520' },
  dome2: { text: 'DOME 2', font: '700 90px "DIN Condensed", "Arial Narrow", Arial, sans-serif', color: '#2a2520' },
  dome3: { text: 'DOME 3', font: '700 90px "DIN Condensed", "Arial Narrow", Arial, sans-serif', color: '#2a2520' },
  beam: { beam: true },
};

export function signAtlas(rand) {
  const c = document.createElement('canvas'), W = 1024, ROW = 112;
  c.width = W; c.height = 1024;
  const g = c.getContext('2d'), rects = {};
  Object.entries(SIGNS).forEach(([name, s], i) => {
    const y0 = i * ROW + 4, h = ROW - 8;
    if (s.beam) {

      // A projector's beam: bright at the lens (top), fading toward the target and the edges.

      const w = 256, lg = g.createLinearGradient(0, y0, 0, y0 + h);
      lg.addColorStop(0, 'rgba(255,255,255,.9)'); lg.addColorStop(1, 'rgba(255,255,255,.12)');
      g.fillStyle = lg; g.fillRect(0, y0, w, h);
      rects[name] = { rect: [0, 1 - (y0 + h) / 1024, w / W, 1 - y0 / 1024], aspect: w / h };
      return;
    }
    g.font = s.font;
    const tw = Math.min(W - 40, g.measureText(s.text).width), w = tw + 40;
    if (s.bg) { g.fillStyle = s.bg; g.fillRect(0, y0, w, h); }
    if (s.stripes) {
      g.save(); g.beginPath(); g.rect(0, y0, w, h); g.rect(10, y0 + 14, w - 20, h - 28); g.clip('evenodd');
      g.fillStyle = '#16171a';
      for (let x = -h; x < w; x += 28) { g.beginPath(); g.moveTo(x, y0 + h); g.lineTo(x + 14, y0 + h); g.lineTo(x + 14 + h, y0); g.lineTo(x + h, y0); g.fill(); }
      g.restore();
    }
    g.font = s.font; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (s.spray) {
      for (let k = 0; k < 14; k++) { g.globalAlpha = .12; g.fillStyle = s.color; g.fillText(s.text, w / 2 + (rand() - .5) * 6, y0 + h / 2 + (rand() - .5) * 6, W - 40); }
      g.globalAlpha = .85; g.fillText(s.text, w / 2, y0 + h / 2, W - 40);
      g.globalAlpha = .6;
      for (let k = 0; k < 18; k++) g.fillRect(30 + rand() * (w - 60), y0 + h * .7, 2, 6 + rand() * 22);
      g.globalAlpha = 1;
    } else if (s.soft) {

      // Projected text: soft-edged, as light thrown onto a curved dome.

      g.fillStyle = s.color; g.shadowColor = s.color;
      for (const [blur, a] of [[18, .5], [6, .7], [0, .9]]) { g.shadowBlur = blur; g.globalAlpha = a; g.fillText(s.text, w / 2, y0 + h / 2 + 2, W - 40); }
      g.shadowBlur = 0; g.globalAlpha = 1;
    } else {
      g.fillStyle = s.color; g.fillText(s.text, w / 2, y0 + h / 2 + 2, W - 40);
    }
    rects[name] = { rect: [0, 1 - (y0 + h) / 1024, w / W, 1 - y0 / 1024], aspect: w / h };
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return { tex, rects };
}
