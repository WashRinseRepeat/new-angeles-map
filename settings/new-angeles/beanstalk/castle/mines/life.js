// The mines' movers: ore trains, the excavator arm, the bioroid EVA crew, airlock puffs and the district's light
// points (lamps, beacons, helmet and train lamps), each one draw call. No allocation per frame.

import * as THREE from 'three';

const V = THREE.Vector3;

// Fixed-size light points, so lamps read as round dots from far off. add() returns an index; set() moves a point
// and tint() recolors it. Colors above 1 feed the bloom.

export function lights(group, max) {
  const pos = new Float32Array(max * 3), col = new Float32Array(max * 3), g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
  const dot = document.createElement('canvas');
  dot.width = dot.height = 32;
  const dg = dot.getContext('2d'), rg = dg.createRadialGradient(16, 16, 0, 16, 16, 16);
  rg.addColorStop(0, '#fff'); rg.addColorStop(.3, 'rgba(255,255,255,.7)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
  dg.fillStyle = rg; dg.fillRect(0, 0, 32, 32);
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ size: 4.6, sizeAttenuation: false, vertexColors: true, map: new THREE.CanvasTexture(dot),
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  pts.name = 'mines:lights';
  pts.frustumCulled = false;
  group.add(pts);
  let n = 0;
  g.setDrawRange(0, 0);
  return {
    add(p, c) { pos.set([p.x, p.y, p.z], n * 3); col.set(c, n * 3); g.setDrawRange(0, ++n); return n - 1; },
    set(i, p) { pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z; },
    tint(i, r, gg, b) { col[i * 3] = r; col[i * 3 + 1] = gg; col[i * 3 + 2] = b; },
    dirty() { g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true; },
  };
}

// A path with arc lengths, for movers. at(s, p, t) writes the point and unit tangent at arc length s.

export function track(P) {
  const L = [0];
  for (let i = 1; i < P.length; i++) L.push(L[i - 1] + P[i].distanceTo(P[i - 1]));
  const len = L[L.length - 1];
  return {
    len,
    at(s, p, t, u, U) {
      s = Math.min(len, Math.max(0, s));
      let lo = 0, hi = L.length - 1;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (L[m] <= s) lo = m; else hi = m; }
      const k = (s - L[lo]) / Math.max(1e-6, L[hi] - L[lo]);
      p.copy(P[lo]).lerp(P[hi], k);
      t.copy(P[hi]).sub(P[lo]).normalize();
      if (u) u.copy(U[lo]).lerp(U[hi], k).normalize();
    },
  };
}

// Vertex-colored geometry from boxes [w, h, d, x, y, z, color].

function boxes(list) {
  const geos = list.map(([w, h, d, x, y, z, c]) => {
    const g = new THREE.BoxGeometry(w, h, d).translate(x, y, z).toNonIndexed(), n = g.attributes.position.count, col = new THREE.Color(c);
    g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => [col.r, col.g, col.b][i % 3]), 3));
    g.deleteAttribute('uv');
    return g;
  });
  const out = new THREE.BufferGeometry(), cat = k => { const a = []; for (const g of geos) a.push(...g.attributes[k].array); return new THREE.Float32BufferAttribute(a, 3); };
  out.setAttribute('position', cat('position'));
  out.setAttribute('normal', cat('normal'));
  out.setAttribute('color', cat('color'));
  return out;
}

// Movers take a share of their own albedo as light, as if the district's floodlight found them wherever they are.

const selfLit = k => shader => {
  shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * ${k.toFixed(3)};`);
};
const mover = (patch, { lit = .3, ...o } = {}) => {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .75, metalness: .3, ...o });
  m.onBeforeCompile = selfLit(lit);
  m.customProgramCacheKey = () => `minesSelfLit${lit}`;
  return patch(m);
};

// ---------- ore trains ----------

// Trains of cars on a double track: out on A, back on B. Both ends turn inside sheds, so each train runs a loop.
// A and B are tracks along the same path; U the up vectors.

export function trains(group, patch, L, A, B, U, { count = 3, cars = 6, pitch = 12.5, speed = 4 } = {}) {
  const ta = track(A), tb = track(B), len = Math.min(ta.len, tb.len), loop = len * 2;
  // A covered ore car: rust-brown hopper with ribs, a gray lid, dark bogies and couplers.

  const geo = boxes([
    [10.6, 3.6, 4.4, 0, 2.6, 0, 0x6e4632], [10.2, .8, 4.0, 0, 4.8, 0, 0x5e636a], [1.2, 3, 4.6, 4.6, 2.6, 0, 0x4a3226], [1.2, 3, 4.6, -4.6, 2.6, 0, 0x4a3226],
    ...[-2.6, 0, 2.6].map(x => [.5, 3.4, 4.7, x, 2.6, 0, 0x55382a]),
    [2.4, 1.2, 3.2, 3.4, .6, 0, 0x22262b], [2.4, 1.2, 3.2, -3.4, .6, 0, 0x22262b], [1.4, .5, .6, 5.9, 1.4, 0, 0x3a3e44],
  ]);
  const mesh = new THREE.InstancedMesh(geo, mover(patch, { lit: .45 }), count * cars);
  mesh.name = 'mines:trains';
  mesh.userData.moves = true;
  mesh.frustumCulled = false;
  group.add(mesh);
  const heads = [], tails = [];
  for (let i = 0; i < count; i++) { heads.push(L.add(new V(), [5, 4.6, 3.6])); tails.push(L.add(new V(), [3, .25, .2])); }
  const p = new V(), t = new V(), u = new V(), z = new V(), m = new THREE.Matrix4(), q = new V();
  const place = s => {
    s = ((s % loop) + loop) % loop;
    if (s < len) ta.at(s, p, t, u, U); else { tb.at(loop - s, p, t, u, U); t.negate(); }
  };
  return t0 => {
    for (let i = 0; i < count; i++) {
      const head = t0 * speed + i * loop / count;
      for (let k = 0; k < cars; k++) {
        place(head - k * pitch);
        z.crossVectors(t, u).normalize();
        u.crossVectors(z, t);
        m.makeBasis(t, u, z).setPosition(p);
        mesh.setMatrixAt(i * cars + k, m);
        if (k === 0) L.set(heads[i], q.copy(p).addScaledVector(t, 5.6).addScaledVector(u, 3));
        if (k === cars - 1) L.set(tails[i], q.copy(p).addScaledVector(t, -5.6).addScaledVector(u, 3));
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
}

// ---------- the excavator ----------

// A long arm on a turret at the pit rim, in frame F (axes X, Y, Z, origin at the turret's foot): it swings into the
// pit, digs, lifts and swings back to the hopper over about a minute. Parts are scaled unit boxes.

export function excavator(group, patch, F, L, { yaw0 = 0, reach = 1 } = {}) {
  const parts = [[24, 10, 20, 0x6a6e74], [66, 6, 6, 0xb88a22], [46, 4.6, 4.6, 0xa87c1e], [12, 9, 10, 0x3c3a36], [14, 9, 16, 0x4a4d52]];
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mover(patch, { vertexColors: false, color: 0xffffff, lit: .4 }), parts.length);
  parts.forEach(([, , , c], i) => mesh.setColorAt(i, new THREE.Color(c)));
  mesh.name = 'mines:excavator';
  mesh.userData.moves = true;
  mesh.frustumCulled = false;
  group.add(mesh);
  const lamp = L.add(new V(), [4, 3.6, 3]);
  const o = new V(), fwd = new V(), side = new V(), a = new V(), b = new V(), d = new V(), up = new V(), c = new V(), m = new THREE.Matrix4(), s = new V(), qt = new THREE.Quaternion();
  const seg = (i, from, to, w, h) => {
    d.subVectors(to, from);
    const len = d.length();
    d.multiplyScalar(1 / len);
    up.crossVectors(side, d).normalize();
    m.makeBasis(d, up, side);
    qt.setFromRotationMatrix(m);
    c.addVectors(from, to).multiplyScalar(.5);
    m.compose(c, qt, s.set(len, h, w));
    mesh.setMatrixAt(i, m);
  };
  return t => {
    const u = t * Math.PI * 2 / 64, dig = .5 - .5 * Math.sin(u);
    const ψ = yaw0 + Math.sin(u) * reach, β = .15 + .55 * (1 - dig), γ = -1.15 - .6 * dig;
    fwd.copy(F.X).multiplyScalar(Math.cos(ψ)).addScaledVector(F.Z, Math.sin(ψ));
    side.crossVectors(fwd, F.Y).normalize();
    o.copy(F.o).addScaledVector(F.Y, 9);
    m.makeBasis(fwd, F.Y, side);
    qt.setFromRotationMatrix(m);
    mesh.setMatrixAt(0, m.compose(o, qt, s.set(24, 10, 20)));
    mesh.setMatrixAt(4, m.compose(c.copy(o).addScaledVector(fwd, -14).addScaledVector(F.Y, 1.5), qt, s.set(14, 9, 16)));
    a.copy(o).addScaledVector(F.Y, 6).addScaledVector(fwd, 8);
    b.copy(a).addScaledVector(fwd, 66 * Math.cos(β)).addScaledVector(F.Y, 66 * Math.sin(β));
    seg(1, a, b, 6, 6);
    c.copy(b).addScaledVector(fwd, 46 * Math.cos(γ)).addScaledVector(F.Y, 46 * Math.sin(γ));
    a.copy(c);
    seg(2, b, a, 4.6, 4.6);
    d.copy(a).addScaledVector(fwd, 5).addScaledVector(F.Y, -5);
    c.copy(d);
    seg(3, a, c, 10, 9);
    L.set(lamp, c.copy(o).addScaledVector(F.Y, 8).addScaledVector(fwd, 12));
    mesh.instanceMatrix.needsUpdate = true;
  };
}

// ---------- the EVA crew ----------

// Bioroids in EVA suits crawl hand over hand along a guide cable P (U the surface normals), out and back. Each suit
// lies along the cable, belly to the rock, with a helmet lamp.

export function crew(group, patch, L, P, U, { count = 8, gap = 5, speed = .3 } = {}) {
  const tr = track(P), geo = boxes([
    [.55, 1.5, .5, 0, 0, 0, 0xe8e6e0], [.5, .5, .5, 0, 1.05, 0, 0xf2f0ea], [.3, .2, .05, 0, 1.08, .27, 0x1c2430],
    [.6, .8, .3, 0, .1, -.38, 0xe06a1c], [.2, .9, .2, -.17, -1.1, 0, 0xd8d6d0], [.2, .9, .2, .17, -1.1, 0, 0xd8d6d0],
    [.16, .8, .16, -.4, .5, .15, 0xd8d6d0], [.16, .8, .16, .4, .5, .15, 0xd8d6d0],
  ]);
  const mesh = new THREE.InstancedMesh(geo, mover(patch, { lit: .35 }), count);
  mesh.name = 'mines:crew';
  mesh.userData.moves = true;
  mesh.frustumCulled = false;
  group.add(mesh);
  const lamps = Array.from({ length: count }, () => L.add(new V(), [2.2, 2.3, 2.1]));
  const p = new V(), t = new V(), u = new V(), x = new V(), m = new THREE.Matrix4(), q = new V();
  const span = tr.len - gap * count - 4, period = span / speed * 2;
  return time => {
    for (let i = 0; i < count; i++) {

      // Each crawls in pulses, a reach and a pull every 2.4 s.

      const ph = time + i * .35, s = ((ph % period) / period), base = (s < .5 ? s * 2 : 2 - s * 2) * span;
      const pulse = .6 * Math.sin(ph * Math.PI * 2 / 2.4);
      tr.at(2 + base + i * gap + pulse, p, t, u, U);
      if (s >= .5) t.negate();
      p.addScaledVector(u, .45);
      L.set(lamps[i], q.copy(p).addScaledVector(t, 1.2).addScaledVector(u, .2));
      u.negate();
      x.crossVectors(t, u).normalize();
      m.makeBasis(x, t, u).setPosition(p);
      mesh.setMatrixAt(i, m);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
}

// ---------- airlock puffs ----------

// A white puff of vented air at each airlock in turn: it swells and fades over 3 s. sites: [{ p, n }].

export function puffs(group, sites, every = 26) {
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 6), mat, sites.length);
  mesh.name = 'mines:puffs';
  mesh.userData.moves = true;
  mesh.frustumCulled = false;
  for (let i = 0; i < sites.length; i++) mesh.setColorAt(i, new THREE.Color(0));
  group.add(mesh);
  const m = new THREE.Matrix4(), c = new THREE.Color(), p = new V();
  return t => {
    for (let i = 0; i < sites.length; i++) {
      const s = sites[i], k = ((t + i * every * .37) % every) / 3;
      if (k > 1) { m.makeScale(0, 0, 0); c.setRGB(0, 0, 0); } else {
        const r = 2 + 9 * Math.sqrt(k);
        m.makeScale(r, r, r).setPosition(p.copy(s.p).addScaledVector(s.n, 2 + 14 * k));
        c.setScalar(.55 * (1 - k) * (1 - k));
      }
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, c);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
  };
}
