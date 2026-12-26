// Heinlein's shared shapes: plascrete domes, tube corridors, airlocks, landing pads, dome frameworks and trusses. They
// join every shape set of the kit (kit.js), so they merge into the landmark's mesh. Meters, x east, y up, z south.
// The shapes follow the art of Worlds of Android and Shadow of the Beanstalk loosely; exact forms are INVENTED.

import * as THREE from 'three';

const V = THREE.Vector3, TAU = Math.PI * 2, UP = new V(0, 1, 0);

// The yaw whose front faces the direction dx, dz (a shape's front is (-sin yaw, 0, cos yaw)).

export const face = (dx, dz) => Math.atan2(-dx, dz);

// Guide light colors by name.

export const GUIDE = { ruby: 0xff2a44, emerald: 0x2cff8a, white: 0xfff2dc, amber: 0xffa64a, violet: 0x9a5cff, blue: 0x4aa0ff };

export function more(S, { at, rnd, HUE, lights }) {
  const M = {

    // An opaque plascrete dome on a collar wall. geo: faceted, cut from an icosphere. rib: smooth with meridian ribs.
    // hex: a shallow faceted dome on a hexagonal footprint. h is the height as a share of r.

    dome(x, z, r, o = {}) {
      const { type = 'geo', h = type === 'hex' ? .42 : type === 'rib' ? .5 : .62, poor = false, color = poor ? HUE.patch : HUE.crete, kind = poor ? 5 : 4,
        collar = Math.max(1.6, r * .09), locks = 0, ring = 0, ringColor = HUE.amber, win = 0, y = at(x, z) - .4, yaw = rnd() * TAU, ribs = 16, gloss = .12, seg = r < 14 ? 16 : r < 28 ? 24 : r < 40 ? 32 : 40 } = o;
      const H = r * h, top = y + collar, look = { color, kind, gloss };
      let g;
      if (type === 'geo') {
        const ico = new THREE.IcosahedronGeometry(1, r < 25 ? 2 : r < 70 ? 4 : 6), src = (ico.index ? ico.toNonIndexed() : ico).rotateY(yaw), p = src.attributes.position, out = [];
        for (let i = 0; i < p.count; i += 3) {
          if (Math.max(p.getY(i), p.getY(i + 1), p.getY(i + 2)) < .01) continue;
          for (let k = i; k < i + 3; k++) out.push(p.getX(k) * r, Math.max(p.getY(k), 0) * H, p.getZ(k) * r);
        }
        g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
      } else {
        const n = type === 'hex' ? 4 : 10, pts = [];
        for (let i = 0; i <= n; i++) { const a = i / n * Math.PI / 2; pts.push(new THREE.Vector2(Math.max(r * Math.cos(a), 1e-3), H * Math.sin(a))); }
        g = new THREE.LatheGeometry(pts, type === 'hex' ? 6 : seg, type === 'hex' ? yaw : 0).toNonIndexed();
        if (type === 'hex') g.deleteAttribute('normal');
        if (type === 'rib') for (let k = 0; k < ribs; k++) {
          const a = k / ribs * TAU, w = Math.max(.25, r * .018), q = i => { const b = i / n * Math.PI / 2, rr = r * Math.cos(b) + w * .35; return new V(x + Math.sin(a) * rr, top - .3 + H * Math.sin(b) + w * .35 * Math.sin(b), z + Math.cos(a) * rr); };
          for (let i = 0; i < n - 1; i++) S.beam(q(i), q(i + 1), w, w, { color: o.ribColor ?? HUE.rib, gloss: .4, kind: 2 });
        }
      }
      S.add(g, { ...look, at: [x, top - .3, z] });
      const hex = type === 'hex';
      S.add(new THREE.CylinderGeometry(r * (hex ? 1.035 : 1.022), r * (hex ? 1.05 : 1.035), collar + .4, hex ? 6 : seg, 1, true, hex ? yaw : 0).translate(0, (collar + .4) / 2, 0), { ...look, win, at: [x, y, z] });
      if (ring) S.add(new THREE.CylinderGeometry(r * (hex ? 1.04 : 1.026) + .1, r * (hex ? 1.04 : 1.026) + .1, .45, hex ? 6 : seg, 1, true, hex ? yaw : 0).translate(0, top - .6, 0), { color: ringColor, glow: ring, kind: 6, at: [x, 0, z] });
      const ways = typeof locks === 'number' ? Array.from({ length: locks }, (_, i) => yaw + i / locks * TAU) : locks;
      for (const a of ways) M.lock(x + Math.cos(a) * r * .98, z + Math.sin(a) * r * .98, face(Math.cos(a), Math.sin(a)), { s: Math.min(1.4, Math.max(.5, r / 30)), color, kind, y });
      return { x, z, y, top, apex: top - .3 + H, r, H };
    },

    // A pressurized corridor along the ground through [x, z] points (or vectors), ribbed every rib m, with a lit band
    // on top, optional window strips and hex junction nodes at its bends and ends. plain has no ribs and fewer sides.

    tube(points, r = 2.2, o = {}) {
      const { color = HUE.crete, kind = 4, plain = false, rib = plain ? 0 : 9, band = 1.1, bandColor = HUE.amber, windows = false, nodes = true, lift = r * .82, ends = true } = o;
      const pts = points.map(p => Array.isArray(p) ? p : [p.x, p.z]), seg = plain ? 8 : r < 3 ? 10 : 14, Y = (x, z) => at(x, z) + lift;
      for (let i = 0; i < pts.length - 1; i++) {
        const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(L / 30)), side = new V(-(bz - az) / L, 0, (bx - ax) / L);
        const c = k => { const x = ax + (bx - ax) * k, z = az + (bz - az) * k; return new V(x, Y(x, z), z); };
        for (let j = 0; j < n; j++) {
          const A = c(j / n), B = c((j + 1) / n), u = B.clone().sub(A).normalize(), A1 = A.clone().addScaledVector(u, -.3), B1 = B.clone().addScaledVector(u, .3);
          S.bar(A1, B1, r, { color, kind, gloss: .18, seg, open: true });
          if (band) S.beam(A1.clone().add(new V(0, r * .97, 0)), B1.clone().add(new V(0, r * .97, 0)), r * .2, r * .1, { color: bandColor, glow: band, kind: 6 });
          if (windows) for (const w of [-1, 1]) {
            const m = A.clone().lerp(B, .5).addScaledVector(side, w * r * .97).add(new V(0, r * .15, 0));
            S.beam(m.clone().addScaledVector(u, -L / n * .36), m.clone().addScaledVector(u, L / n * .36), r * .1, r * .22, { color: HUE.amber, glow: (windows === true ? 1.3 : windows) * (.5 + .7 * rnd()), kind: 6 });
          }
        }
        if (rib > 0) for (let k = rib / 2; k < L - r * 1.5; k += rib) {
          if (k < r * 1.5) continue;
          const A = c(k / L), B = c(Math.min(1, (k + .6) / L)), u = B.clone().sub(A).normalize();
          S.bar(A.clone().addScaledVector(u, -.3), A.clone().addScaledVector(u, .3), r * 1.08, { color: HUE.iron, gloss: .35, seg, open: false });
        }
      }
      if (nodes) pts.forEach(([x, z], i) => { if (ends || (i > 0 && i < pts.length - 1)) M.dome(x, z, r * 1.9, { type: 'hex', h: .45, collar: lift + r * .9, color, kind, yaw: 0, y: at(x, z) - .3 }); });
      return M;
    },

    // An airlock module: a chamber with a heavy door in a hazard-striped frame and a red lamp over it. s scales it.

    lock(x, z, yaw = 0, o = {}) {
      const { s = 1, color = HUE.crete, kind = 4, y = at(x, z) - .3 } = o, f = new V(-Math.sin(yaw), 0, Math.cos(yaw)), rt = new V(Math.cos(yaw), 0, Math.sin(yaw));
      const at_ = (fw, side) => [x + f.x * fw + rt.x * side, z + f.z * fw + rt.z * side];
      S.box(x, y, z, 5 * s, 4.6 * s, 8 * s, { color, kind, yaw, gloss: .15 });
      const [dx, dz] = at_(4.25 * s, 0);
      S.box(dx, y, dz, 4.8 * s, 4.3 * s, .7 * s, { color: HUE.hazard, kind: 7, yaw });
      const [ex, ez] = at_(4.8 * s, 0);
      S.box(ex, y + .3 * s, ez, 3 * s, 3.4 * s, .3 * s, { color: HUE.iron, kind: 2, gloss: .45, yaw });
      const [lx, lz] = at_(4.75 * s, 0);
      S.box(lx, y + 4.45 * s, lz, .9 * s, .35 * s, .3 * s, { color: HUE.red, glow: 3, yaw });
      return M;
    },

    // A landing pad: a low disc with a painted mark and guide lights round its rim that chase each other.

    pad(x, z, r, o = {}) {
      const { color = HUE.pad, h = .7, mark = 'ring', paint = HUE.paint, light = 'white', n = Math.round(Math.min(40, Math.max(8, r * .9))), rate = .35, y = at(x, z) - .25 } = o;
      const T = y + h, look = { color: paint, gloss: .05 };
      S.drum(x, y, z, r * 1.03, r, h, { seg: 40, color, gloss: .2, kind: 2 });
      if (mark === 'ring' || mark === 'h' || mark === 'cross') S.add(new THREE.RingGeometry(r * .7, r * .76, 48).rotateX(-Math.PI / 2), { ...look, at: [x, T + .12, z] });
      if (mark === 'h') { for (const k of [-1, 1]) S.box(x + k * r * .2, T + .1, z, r * .07, .1, r * .5, look); S.box(x, T + .1, z, r * .4, .1, r * .07, look); }
      if (mark === 'cross') { S.box(x, T + .1, z, r * .08, .1, r * .9, look); S.box(x, T + .1, z, r * .9, .1, r * .08, look); }
      for (let i = 0; i < n; i++) { const a = i / n * TAU; lights.beacon(new V(x + Math.cos(a) * r * .98, T + .4, z + Math.sin(a) * r * .98), GUIDE[light] ?? light, { size: Math.max(.35, r * .02), mode: 'chase', phase: i / n, rate }); }
      return T;
    },

    // An unfinished dome framework: ribs and hoops up to where the builders got, done 0 to 1, with work lamps on the
    // highest joints and a footing ring.

    frame(x, z, r, o = {}) {
      const { h = .55, ribs = 16, rings = 6, done = .6, color = HUE.iron, w = Math.max(.3, r * .01), px = 1.2, lamps = true, y = at(x, z) - .3 } = o, H = r * h;
      const pt = (k, j) => { const a = k / ribs * TAU, b = j / rings * Math.PI / 2; return new V(x + Math.cos(a) * r * Math.cos(b), y + 1.2 + H * Math.sin(b), z + Math.sin(a) * r * Math.cos(b)); };
      const reach = Array.from({ length: ribs }, () => Math.round(rings * Math.min(1, Math.max(0, done + (rnd() - .5) * .7))));
      const look = { color, gloss: .4, px };
      S.drum(x, y - .6, z, r * 1.04, r * 1.02, 1.8, { seg: 48, open: true, color: HUE.block, kind: 3 });
      reach.forEach((m, k) => {
        for (let j = 0; j < m; j++) S.bar(pt(k, j), pt(k, j + 1), w, look);
        if (lamps && m > 0 && m < rings) lights.beacon(pt(k, m).add(new V(0, .8, 0)), GUIDE.amber, { size: .6, mode: rnd() < .3 ? 'flicker' : 'steady' });
      });
      for (let j = 1; j < rings; j++) for (let k = 0; k < ribs; k++) if (reach[k] >= j && reach[(k + 1) % ribs] >= j) S.bar(pt(k, j), pt((k + 1) % ribs, j), w * .8, look);
      return { x, z, y, top: y + 1.2, apex: y + 1.2 + H, r, H };
    },

    // A truss between two points: sides chords (3 or 4) w apart, with zigzag diagonals.

    lattice(a, b, o = {}) {
      const { w = 2, r = .12, color = HUE.iron, px = 1, sides = 3, gloss = .4 } = o, d = b.clone().sub(a), L = d.length(), u = d.clone().normalize();
      const s1 = new V().crossVectors(u, Math.abs(u.y) > .95 ? new V(1, 0, 0) : UP).normalize(), s2 = new V().crossVectors(u, s1);
      const off = Array.from({ length: sides }, (_, c) => { const t = c / sides * TAU + Math.PI / 2; return s1.clone().multiplyScalar(Math.cos(t) * w * .58).addScaledVector(s2, Math.sin(t) * w * .58); });
      const n = Math.max(1, Math.round(L / w)), look = { color, gloss, px };
      for (const q of off) S.bar(a.clone().add(q), b.clone().add(q), r, { ...look, seg: 5 });
      const q = (i, c) => a.clone().addScaledVector(u, L * i / n).add(off[c % sides]);
      for (let i = 0; i < n; i++) for (let c = 0; c < sides; c++) S.bar(q(i, c + i % 2), q(i + 1, c + 1 - i % 2), r * .6, { ...look, seg: 4 });
      return M;
    },
  };
  return M;
}
