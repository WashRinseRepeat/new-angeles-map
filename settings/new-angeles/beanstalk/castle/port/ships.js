// The Challenger Memorial Ferry's ships and their schedule. The service, its express fusion shuttles and its slow
// boats come from Shadow of the Beanstalk (p. 205); every shape, size, time and path here is invented.
//
// Ship frame: +z is the nose, +y the dorsal side. Every hull ends in its docking collar at z = NOSE. Hulls carry a
// glow attribute, so windows and nav lights shine from the same lit material (glowMaterial).
//
// Motion (castle space, +y away from Earth). A ship let go from the Castle falls outward at about .04 G along +y.
//   Slow boat: backs out of its berth on thrusters, lets go, and drifts off on a long curve with no burn, turning
//   its nose the way it falls.
//   Express: backs out, flips end for end, drifts out on thrusters, then lights its fusion drive about 3 km out
//   and dwindles.
//   Arrivals run the same paths backwards, so an express arrives on a braking burn.

import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const NOSE = 48, G = .392;
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---------- geometry ----------

// Parts merged into one geometry with color and glow per vertex. add(g, color, glow) takes any three.js geometry.

export function builder(THREE) {
  const list = [];
  return {
    add(g, color, glow = 0) {
      g = g.index ? g.toNonIndexed() : g;
      if (g.attributes.uv) g.deleteAttribute('uv');
      const n = g.attributes.position.count, c = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) c.set(color, i * 3);
      g.setAttribute('color', new THREE.BufferAttribute(c, 3));
      g.setAttribute('glow', new THREE.BufferAttribute(new Float32Array(n).fill(glow), 1));
      list.push(g);
      return g;
    },
    geo: () => mergeGeometries(list),
  };
}

// A cylinder along z from z0 to z1, centered on (x, y). arc: [start, length] in radians round z for a partial shell.

export const tube = (THREE, r0, r1, z0, z1, x = 0, y = 0, seg = 20, arc = null) =>
  new THREE.CylinderGeometry(r1, r0, z1 - z0, seg, 1, !!arc, ...(arc ?? [])).rotateX(Math.PI / 2).translate(x, y, (z0 + z1) / 2);

// The same faces seen from the other side, for open shells.

export function inside(THREE, g) {
  g = g.index ? g.toNonIndexed() : g.clone();
  const p = g.attributes.position.array, n = g.attributes.normal.array;
  for (let i = 0; i < p.length; i += 9) for (let k = 0; k < 3; k++) { const t = p[i + 3 + k]; p[i + 3 + k] = p[i + 6 + k]; p[i + 6 + k] = t; const u = n[i + 3 + k]; n[i + 3 + k] = n[i + 6 + k]; n[i + 6 + k] = u; }
  for (let i = 0; i < n.length; i++) n[i] = -n[i];
  return g;
}

const HULL = [.82, .8, .76], DARK = [.2, .21, .23], COPPER = [.72, .43, .26], CREAM = [.7, .56, .4], SILVER = [.9, .92, .95];
const GOLD = [.86, .64, .28], PANEL = [.6, .63, .66], WIN = [1, .78, .48], RED = [1, .16, .1], GREEN = [.2, 1, .35], WHITE = [1, 1, 1];

// A slow boat's bow: docking collar, nose dome, passenger drum with window bands, copper rings and RCS pods.
// m moves each part (the shipyard builds a bow on its frame); win is the windows' glow.

export function slowBow(THREE, b, m = null, win = 2.4) {
  const add = (g, c, gl) => b.add(m ? g.applyMatrix4(m) : g, c, gl), T = (...a) => tube(THREE, ...a);
  add(T(3.6, 3.6, 44, NOSE), DARK);
  add(new THREE.SphereGeometry(12, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, .38).translate(0, 0, 40), HULL);
  add(T(12, 12, 18, 40), HULL);
  for (const [z, w] of [[25.5, 1.3], [30.5, 1.3], [35.5, 1.3]]) for (const s of [Math.PI / 2 - 1.05, Math.PI * 1.5 - 1.05]) add(T(12.15, 12.15, z, z + w, 0, 0, 20, [s, 2.1]), WIN, win);
  for (const z of [16.6, 40]) add(T(13, 13, z, z + 1.6), COPPER);
  for (const [x, y] of [[12.4, 0], [-12.4, 0], [0, 12.4], [0, -12.4]]) add(new THREE.BoxGeometry(1.6, 1.6, 2.4).translate(x, y, 37), DARK);
}

// A slow boat, about 100 m: the bow, cargo cans round a spine, a tank and small attitude rockets aft, radiator
// fins over and under.

export function slowBoat(THREE) {
  const b = builder(THREE), T = (...a) => tube(THREE, ...a);
  slowBow(THREE, b);
  b.add(new THREE.BoxGeometry(6, 6, 54).translate(0, 0, -11), DARK);
  [[10.5, 10.5], [-10.5, 10.5], [10.5, -10.5], [-10.5, -10.5]].forEach(([x, y], i) => {
    b.add(T(6.5, 6.5, -28, 12, x, y, 14), i % 3 ? HULL : CREAM);
    b.add(T(6.8, 6.8, -6, -4.6, x, y, 14), COPPER);
  });
  b.add(new THREE.SphereGeometry(10, 16, 10).scale(1, 1, 1.1).translate(0, 0, -38), HULL);
  for (let i = 0; i < 3; i++) { const a = i * 2.094; b.add(T(1.2, 3, -52, -46, 4.5 * Math.cos(a), 4.5 * Math.sin(a), 10), DARK); }
  for (const s of [1, -1]) b.add(new THREE.BoxGeometry(.6, 16, 26).translate(0, s * 24, -6), PANEL);
  b.add(new THREE.BoxGeometry(1.4, 1.4, 1.4).translate(-13.2, 0, 30), RED, 4);
  b.add(new THREE.BoxGeometry(1.4, 1.4, 1.4).translate(13.2, 0, 30), GREEN, 4);
  b.add(new THREE.BoxGeometry(1.4, 1.4, 1.4).translate(0, 0, -49.5), WHITE, 3);
  return b.geo();
}

// An express fusion shuttle, about 110 m: a slim passenger hull forward, a shadow shield, a long truss with tanks
// and two radiator wings, a reactor and a magnetic nozzle aft.

export function expressShip(THREE) {
  const b = builder(THREE), T = (...a) => tube(THREE, ...a);
  b.add(T(3, 3, 44, NOSE), DARK);
  b.add(new THREE.SphereGeometry(9, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, .6).translate(0, 0, 42), SILVER);
  b.add(T(9, 9, 22, 42), SILVER);
  for (const s of [Math.PI / 2 - 1.2, Math.PI * 1.5 - 1.2]) b.add(T(9.12, 9.12, 33, 34.6, 0, 0, 20, [s, 2.4]), WIN, 2.6);
  b.add(T(9.12, 9.12, 39, 40, 0, 0, 20, [Math.PI - .7, 1.4]), [.85, .95, 1], 2.2);
  b.add(T(9.3, 9.3, 22, 24.2), GOLD);
  b.add(T(11.5, 11.5, 17.6, 19.6), DARK);
  b.add(new THREE.BoxGeometry(4, 4, 62).translate(0, 0, -11), DARK);
  for (const s of [1, -1]) b.add(T(4.6, 4.6, -32, -6, 0, s * 7, 14), SILVER);
  for (const s of [1, -1]) {
    b.add(new THREE.BoxGeometry(32, .6, 38).translate(s * 25, 0, -6), PANEL);
    for (let k = 0; k < 4; k++) b.add(new THREE.BoxGeometry(.5, .9, 38).translate(s * (13 + k * 8), 0, -6), DARK);
    b.add(new THREE.BoxGeometry(1.4, 1.4, 1.4).translate(s * 41.6, 0, -6), s < 0 ? RED : GREEN, 4);
  }
  b.add(new THREE.SphereGeometry(8, 16, 10).translate(0, 0, -44), [.5, .52, .55]);
  const nozzle = T(10, 4, -58, -50, 0, 0, 20, [0, Math.PI * 2]);
  b.add(nozzle, DARK);
  b.add(inside(THREE, nozzle), [.55, .7, 1], .5);
  b.add(new THREE.TorusGeometry(9.6, 1.1, 8, 28).translate(0, 0, -56), COPPER);
  b.add(new THREE.BoxGeometry(1.4, 1.4, 1.4).translate(0, 9.6, -40), WHITE, 3);
  return b.geo();
}

// A lit standard material that adds color × glow to its emission, so one mesh carries hull and lights.

export function glowMaterial(THREE, opts = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .35, roughness: .5, ...opts });
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float glow;\nvarying float vGlow;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = glow;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlow;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * vGlow;');
  };
  m.customProgramCacheKey = () => 'portGlow';
  return m;
}

// Nav and drive lights per ship type, ship frame: [x, y, z, r, g, b, blink period or 0].

const NAV = {
  slow: [[-13.2, 0, 30, 2.4, .25, .2, 0], [13.2, 0, 30, .3, 2.4, .5, 0], [0, 0, -50, 3, 3, 3, 1.5]],
  express: [[-41.6, 0, -6, 2.4, .25, .2, 0], [41.6, 0, -6, .3, 2.4, .5, 0], [0, 9.6, -40, 3, 3, 3, 1.2]],
};

// ---------- the fleet ----------

// berths: [{ B, out, X, Y, up, kind, period, at, land, side, burn }] in castle space. B is the docked ship's center,
// out the slot's axis, X and Y the slot's sides, up the residents' up for the docked attitude. at is the time of the
// first departure, period the berth's cycle and land the time in the cycle at which the next ship docks.
// lights is fx.lights(); base its first free index. plumes: two fx.plume() for express drives.

export function fleet(THREE, { berths, lights, base, plumes, materials, slowGeo, expressGeo }) {
  const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m = new THREE.Matrix4();
  const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), _s = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);

  // Nose along dir, dorsal side as close to up as it can be.

  const noseAlong = (dir, up, q) => {
    _z.copy(dir).normalize();
    _x.crossVectors(up, _z);
    if (_x.lengthSq() < 1e-6) _x.set(1, 0, 0).cross(_z);
    _x.normalize();
    _y.crossVectors(_z, _x);
    return q.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
  };
  for (const b of berths) {
    b.qDock = noseAlong(_w.copy(b.out).negate(), b.up, new THREE.Quaternion());
    b.qFlip = new THREE.Quaternion().setFromAxisAngle(b.X, Math.PI).multiply(b.qDock);
    b.qBurn = noseAlong(b.burn, b.up, new THREE.Quaternion());
    b.qBurnIn = noseAlong(b.burnIn, b.up, new THREE.Quaternion());
    b.P1 = b.B.clone().addScaledVector(b.out, 140);
  }

  // fx: what a ship shows besides its hull. puff is the age (0..1) of an RCS or airlock puff at local z = puffZ,
  // firing along local +z (dir 1) or -z (dir -1); plume is the drive's strength.

  const fx = { puff: -1, puffZ: 0, dir: 1, plume: 0 };
  const rcs = (τ, every, z, dir) => { const a = (τ % every) / .9; if (a < 1) { fx.puff = a; fx.puffZ = z; fx.dir = dir; } };

  // Where a slow boat is τ seconds after it leaves berth b. Returns false once it is gone.

  function slow(b, τ, p, q, side) {
    if (τ <= 0) { p.copy(b.B); q.copy(b.qDock); return true; }
    if (τ < 70) {
      p.copy(b.B).addScaledVector(b.out, 140 * (τ / 70) ** 2);
      q.copy(b.qDock);
      rcs(τ, 6, NOSE - 6, 1);
      return true;
    }
    const u = τ - 70;
    if (u > 280) return false;
    p.copy(b.P1).addScaledVector(b.out, 4 * u).addScaledVector(UP, .5 * G * u * u).addScaledVector(b.X, side * .004 * u * u);
    _v.copy(b.out).multiplyScalar(4).addScaledVector(UP, G * u).addScaledVector(b.X, side * .008 * u);
    q.copy(b.qDock).slerp(noseAlong(_v, b.up, _q), smooth(0, 90, u));
    return true;
  }

  // Where an express is τ seconds after it leaves berth b, along burn.

  function express(b, τ, p, q, burn, qBurn) {
    if (τ <= 0) { p.copy(b.B); q.copy(b.qDock); return true; }
    if (τ < 40) { p.copy(b.B).addScaledVector(b.out, 140 * smooth(0, 40, τ)); q.copy(b.qDock); rcs(τ, 2.4, NOSE - 4, 1); return true; }
    if (τ < 64) {
      p.copy(b.P1);
      q.setFromAxisAngle(b.X, Math.PI * smooth(40, 64, τ)).multiply(b.qDock);
      rcs(τ, 2, (τ | 0) % 4 < 2 ? NOSE - 4 : -50, (τ | 0) % 4 < 2 ? 1 : -1);
      return true;
    }
    if (τ < 144) {
      const u = τ - 64;
      p.copy(b.P1).addScaledVector(burn, .25 * u * u).addScaledVector(UP, .5 * G * u * u);
      q.copy(b.qFlip).slerp(qBurn, smooth(0, 30, u));
      if (u < 30) rcs(u, 3, -50, -1);
      return true;
    }
    const u = τ - 144;
    if (u > 160) return false;
    p.copy(b.P1).addScaledVector(burn, 1600 + 40 * u + 1.5 * u * u).addScaledVector(UP, 1254 + 31.4 * u + .5 * G * u * u);
    q.copy(qBurn);
    fx.plume = smooth(0, 4, u) * (1 - smooth(130, 160, u));
    return true;
  }

  // ---------- meshes ----------

  const slowN = berths.filter(b => b.kind === 'slow').length * 2, expN = berths.filter(b => b.kind === 'express').length * 2;
  const slowMesh = new THREE.InstancedMesh(slowGeo, materials.ship, slowN), expMesh = new THREE.InstancedMesh(expressGeo, materials.ship, expN);
  for (const m of [slowMesh, expMesh]) { m.frustumCulled = false; m.userData.moves = true; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); }

  // Puff particles: eight directions in a cone round +z, fixed, so no allocation per frame.

  const PUFF = Array.from({ length: 8 }, (_, i) => {
    const a = i * 2.39996, r = .35 + .5 * ((i * 7) % 8) / 8;
    return new THREE.Vector3(r * Math.cos(a), r * Math.sin(a), 1).normalize();
  });
  const PER = 3 + 8, pos = new THREE.Vector3(), quat = new THREE.Quaternion();
  let plumeUsed = 0;

  // Draws ship i (instance k of mesh) at pos and quat, with its lights and puffs from fx; or hides it.

  function draw(mesh, k, i, kind, shown, t) {
    const L = base + i * PER;
    if (!shown) {
      mesh.setMatrixAt(k, zero);
      for (let j = 0; j < PER; j++) lights.off(L + j);
      return;
    }
    _m.compose(pos, quat, _s.set(1, 1, 1));
    mesh.setMatrixAt(k, _m);
    const nav = NAV[kind];
    for (let j = 0; j < 3; j++) {
      const [x, y, z, r, g, bb, blink] = nav[j];
      _v.set(x, y, z).applyMatrix4(_m);
      if (!blink || (t + i * .37) % blink < .12) lights.set(L + j, _v.x, _v.y, _v.z, r, g, bb, 2.2, blink ? 2.6 : 2); else lights.off(L + j);
    }
    for (let j = 0; j < 8; j++) {
      if (fx.puff < 0) { lights.off(L + 3 + j); continue; }
      const a = fx.puff, f = (1 - a) * (1 - a) * 1.4;
      _w.copy(PUFF[j]).multiplyScalar(fx.dir).applyQuaternion(quat);
      _v.set(0, 0, fx.puffZ).applyMatrix4(_m).addScaledVector(_w, 2 + 16 * Math.sqrt(a));
      lights.set(L + 3 + j, _v.x, _v.y, _v.z, f, f, f * 1.05, 3 + 9 * a, 0);
    }
    if (fx.plume > 0 && plumeUsed < plumes.length) {
      const pl = plumes[plumeUsed++], s = .6 + .4 * fx.plume;
      pl.mesh.position.set(0, 0, -57).applyMatrix4(_m);
      pl.mesh.quaternion.copy(quat);
      pl.mesh.scale.set(13 * s, 13 * s, 520 * s);
      pl.set(1.6 * fx.plume);
    }
  }

  return {
    meshes: [slowMesh, expMesh],
    count: (slowN + expN) * PER,
    update(t) {
      plumeUsed = 0;
      let si = 0, ei = 0, i = 0;
      for (const b of berths) {
        const u = ((t - b.at) % b.period + b.period) % b.period, mesh = b.kind === 'slow' ? slowMesh : expMesh;
        for (let leg = 0; leg < 2; leg++) {
          fx.puff = -1; fx.plume = 0;

          // Leg 0 leaves at u = 0. Leg 1 is the next ship, flying the path backwards to dock at u = land, and
          // waiting docked until the cycle starts again.

          const τ = leg === 0 ? u : b.land - u, shown = leg === 0 ? u < b.span : u > b.land - b.span;
          let ok = false;
          if (shown) ok = b.kind === 'slow' ? slow(b, τ, pos, quat, leg ? -b.side : b.side)
            : express(b, τ, pos, quat, leg ? b.burnIn : b.burn, leg ? b.qBurnIn : b.qBurn);
          if (leg === 1 && u > b.land) { pos.copy(b.B); quat.copy(b.qDock); ok = true; fx.puff = -1; }
          draw(mesh, b.kind === 'slow' ? si++ : ei++, i++, b.kind, ok, t);
        }
      }
      for (let k = plumeUsed; k < plumes.length; k++) plumes[k].set(0);
      slowMesh.instanceMatrix.needsUpdate = expMesh.instanceMatrix.needsUpdate = true;
    },
  };
}
