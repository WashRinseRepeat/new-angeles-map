// L'Hôtel Tycho. A glass conservatory stands on the rim of its crater, with winged vaults to both sides and six tiers of
// rooms that step down over the edge. An arboretum floats above the glass on a field that three needles
// hold. Below the tiers a lower house steps down the slope to the Melange Loop's stop, round a tall glass atrium. Water and guests cross the open gap between the two gardens in a column of light. The hotel and its arboretum are canon; every shape is INVENTED.
// This file builds its own tube-lev halt. The city's line meets the platform's outer end at [1000, 13955], north.

import { PLAN, RELIEF, SITES } from '../layout.js';
import { person } from './tranquility.js';
import { figure, hopper } from './arena.js';
import { embers } from './melange.js';
import { ico } from '../solid.js';

export const site = { ...SITES.tycho, accent: 0x8fe0b0 };

// ---------- helpers for the three resorts (tycho, clubluna, clarke) ----------

// Plants, gathered as loose triangles with their own colors. into(S, look) adds them to a set of shapes.

export function garden(K) {
  const { THREE, rnd, TAU } = K, pos = [], col = [], c = new THREE.Color(), ball = new THREE.IcosahedronGeometry(1, 1).attributes.position;
  const paint = (hex, n, k = 1) => { c.set(hex).multiplyScalar(k); for (let i = 0; i < n; i++) col.push(c.r, c.g, c.b); }, pick = a => a[Math.floor(rnd() * a.length)];
  const G = {
    // A round clump of leaves, darker underneath.

    blob(x, y, z, r, h, hex) {
      const p = Array.from({ length: 12 }, () => .8 + rnd() * .4);
      for (let i = 0; i < ball.count; i += 3) {
        let up = 0;
        for (let k = i; k < i + 3; k++) { const a = ball.getX(k), b = ball.getY(k), d = ball.getZ(k), w = p[Math.abs(Math.round(a * 5 + b * 7 + d * 11)) % 12]; pos.push(x + a * r * w, y + b * h * w, z + d * r * w); up += b / 3; }
        paint(hex, 3, (.62 + .38 * up) * (.8 + rnd() * .35));
      }
    },

    // A leaf blade in a few pieces from a point outward: length len, rise up, fall droop, half width w.

    blade(x, y, z, a, len, up, droop, w, hex, tip = hex, cuts = 4) {
      const cx = Math.cos(a), sz = Math.sin(a), q = t => [x + cx * len * t, y + up * t - droop * t * t, z + sz * len * t, w * Math.sin(Math.PI * (.12 + .86 * t))];
      for (let i = 0; i < cuts; i++) {
        const A = q(i / cuts), B = q((i + 1) / cuts), v = ([X, Y, Z, W], k) => [X - sz * W * k, Y - Math.abs(k) * W * .4, Z + cx * W * k];
        for (const k of [-1, 1]) { pos.push(...v(A, 0), ...v(B, 0), ...v(B, k), ...v(A, 0), ...v(B, k), ...v(A, k)); paint(i === cuts - 1 ? tip : hex, 6, .8 + .4 * i / cuts + k * .08); }
      }
    },
    stem(x, y, z, x1, y1, z1, r, hex) {
      for (let i = 0; i < 4; i++) { const a = i / 4 * TAU, b = (i + 1) / 4 * TAU, A = [x + Math.cos(a) * r, y, z + Math.sin(a) * r], B = [x + Math.cos(b) * r, y, z + Math.sin(b) * r], C = [x1 + Math.cos(b) * r * .6, y1, z1 + Math.sin(b) * r * .6], D = [x1 + Math.cos(a) * r * .6, y1, z1 + Math.sin(a) * r * .6]; pos.push(...A, ...B, ...C, ...A, ...C, ...D); paint(hex, 6); }
    },

    // Low gravity lets palms and trees grow tall and thin.

    palm(x, y, z, h = 14) {
      const a = rnd() * TAU, b = h * .16, X = x + Math.cos(a) * b, Z = z + Math.sin(a) * b, n = 9;
      G.stem(x, y, z, (x + X) / 2 - Math.cos(a) * b * .2, y + h * .55, (z + Z) / 2 - Math.sin(a) * b * .2, h * .022, 0x8a6f4c);
      G.stem((x + X) / 2 - Math.cos(a) * b * .2, y + h * .55, (z + Z) / 2 - Math.sin(a) * b * .2, X, y + h, Z, h * .016, 0x9a8058);
      for (let i = 0; i < n; i++) G.blade(X, y + h, Z, i / n * TAU + rnd() * .3, h * (.36 + rnd() * .12), h * (.1 + (i % 3) * .08), h * .34, h * .05, pick([0x4f9a3c, 0x67b04a, 0x3f8636]), 0x9fd066, 3);
    },
    tree(x, y, z, h = 13, colors = [0x4a8f3a, 0x6aa84a, 0x8cc25a]) {
      G.stem(x, y, z, x, y + h * .75, z, h * .025, 0x7a6248);
      for (let i = 0; i < 3; i++) { const a = rnd() * TAU, r = h * (i ? .17 : 0); const X = x + Math.cos(a) * r, Y = y + h * (.92 - i * .15), Z = z + Math.sin(a) * r, c = pick(colors), R = h * (.24 - i * .03); G.blob(X, Y, Z, R * .62, h * .09, c); for (let k = 0; k < 9; k++) G.blade(X, Y - h * .02, Z, k * .7 + rnd(), R * (1 + rnd() * .5), h * (.03 + (k % 3) * .055), h * .09, R * .3, c, colors[(k + 1) % colors.length], 2); }
    },
    // A shrub of leaf blades, with a few glowing blossoms on most.

    bush(x, y, z, r = 2.4, hex = 0) {
      const leaf = hex || pick([0x3f7f36, 0x5c9a40, 0x8fb84e, 0x2f7450]), tip = pick([0x9fd066, 0xb8e070, 0x7fc057]), n = 9;
      for (let i = 0; i < n; i++) G.blade(x, y, z, i * .7 + rnd() * .5, r * (.5 + rnd() * .6), r * (.5 + (i % 3) * .5), r * .5, r * .22, leaf, tip, 2);
      if (!hex && rnd() < .75) { const c = pick([0xff8ab0, 0xffb45a, 0xfff0d0, 0xb89aff, 0xff6a6a]); for (let i = 0; i < 6; i++) { const a = rnd() * TAU, d = r * (.2 + rnd() * .7), X = x + Math.cos(a) * d, Y = y + r * (.7 + rnd() * .6), Z = z + Math.sin(a) * d, w = r * .11; for (let k = 0; k < 4; k++) { const b = k * Math.PI / 2 + a, e = b + 1.1; pos.push(X, Y, Z, X + Math.cos(b) * w, Y + w * .5, Z + Math.sin(b) * w, X + Math.cos(e) * w, Y + w * .5, Z + Math.sin(e) * w); paint(c, 3, 2.6); } } }
    },

    // A tree fern: a rough trunk under a wide crown of drooping fronds.

    crown(x, y, z, h = 8) { G.stem(x, y, z, x, y + h, z, h * .05, 0x5a4636); for (let i = 0; i < 12; i++) G.blade(x, y + h, z, i / 12 * TAU + rnd() * .2, h * (.55 + rnd() * .15), h * (.14 + (i % 3) * .09), h * .36, h * .06, pick([0x3f8a3a, 0x57a044]), 0xc6ea86, 3); },
    fern(x, y, z, s = 3) { for (let i = 0; i < 6; i++) G.blade(x, y, z, i + rnd() * .5, s, s * .9, s * .7, s * .16, pick([0x57a044, 0x7fc057]), 0xb8e070); },

    // Jinteki's lunar foliage: silver blades with red tips, out in the vacuum.

    lunar(x, y, z, s = 3) { s *= pick([.6, .95, .95, 1.6]); const n = 5 + Math.floor(rnd() * 3), t = pick([0xff5a4a, 0xff7a6a, 0xf04a7a]); for (let i = 0; i < n; i++) G.blade(x, y - .2, z, i / n * TAU + rnd() * .7, s * (.35 + rnd() * .4), s * (.9 + rnd() * .7), s * .1, s * .11, pick([0x9fb0ac, 0x7f9896, 0xb6c0b8]), t, 2); },
    into(S, look = {}) {
      if (!pos.length) return;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      S.add(g, { kind: 0, glow: .3, gloss: 0, ...look });
      pos.length = col.length = 0;
    },
  };
  return G;
}

// Curved clear glass that K.glass does not make: vaults, bowls and lofts. grid(n, m, f, tint) adds a sheet of points
// f(i / n, j / m). mesh() closes the set into one transparent mesh.

export function panes(K) {
  const { THREE } = K, geos = [], c = new THREE.Color();
  return {
    grid(n, m, f, tint = 0xffc890, k = 1) {
      const pos = [], idx = [], col = [];
      c.set(tint).multiplyScalar(k);
      for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const p = f(i / n, j / m); pos.push(p.x, p.y, p.z); col.push(c.r, c.g, c.b); if (i < n && j < m) { const a = i * (m + 1) + j, b = a + m + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); } }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
      geos.push(g.toNonIndexed());
    },
    mesh() {
      const g = new THREE.BufferGeometry();
      for (const k of ['position', 'normal', 'color']) { const a = new Float32Array(geos.reduce((n, q) => n + q.attributes[k].array.length, 0)); let i = 0; for (const q of geos) { a.set(q.attributes[k].array, i); i += q.attributes[k].array.length; } g.setAttribute(k, new THREE.BufferAttribute(a, 3)); }
      const m = new THREE.MeshStandardMaterial({ color: 0x141c1a, roughness: .12, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide });
      K.lit(m, {
        key: 'resort glass', pools: 0, emit: `
          vec3 eg = normalize(cameraPosition - vWP); float fr = pow(max(1. - abs(dot(normalize(vWN), eg)), 0.), 3.);
          vec3 rg = reflect(-eg, normalize(vWN) * sign(dot(normalize(vWN), eg)));
          totalEmissiveRadiance = vColor * (.05 + .55 * fr) * mix(.16, 1., uNight) * uGlass + vec3(.02, .03, .04) * (.2 + fr) + vec3(.6, .72, 1.) * smoothstep(.9985, .9995, dot(rg, normalize(uEarth))) * .6;
          diffuseColor.a = clamp(.06 + .55 * fr, 0., .7) * mix(.35, 1., smoothstep(40., 260., distance(cameraPosition, vWP)));`,
      });
      const mesh = new THREE.Mesh(g, m);
      mesh.renderOrder = 3; mesh.userData.noShadow = true;
      K.group.add(mesh);
      return mesh;
    },
  };
}

// A curved block: the ring sector between radii r0 and r1, angles a0 and a1 (x = cos, z = sin) and heights y0 and y1.

export function band(S, THREE, cx, cz, r0, r1, a0, a1, y0, y1, o = {}, n = 24) {
  const pos = [], q = (r, i, y) => { const a = a0 + (a1 - a0) * i / n; return [cx + Math.cos(a) * r, y, cz + Math.sin(a) * r]; }, quad = (a, b, c, d) => pos.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (let i = 0; i < n; i++) {
    quad(q(r0, i, y1), q(r0, i + 1, y1), q(r1, i + 1, y1), q(r1, i, y1)); quad(q(r1, i, y0), q(r1, i, y1), q(r1, i + 1, y1), q(r1, i + 1, y0));
    quad(q(r0, i + 1, y0), q(r0, i + 1, y1), q(r0, i, y1), q(r0, i, y0)); quad(q(r0, i, y0), q(r1, i, y0), q(r1, i + 1, y0), q(r0, i + 1, y0));
  }
  if (a1 - a0 < 6.28) for (const [i, k] of [[0, 1], [n, -1]]) { const e = [q(r0, i, y0), q(r0, i, y1), q(r1, i, y1), q(r1, i, y0)]; quad(...(k > 0 ? e : e.reverse())); }
  S.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)), o);
}

// A ribbed glass vault along path(u) = { x, z, nx, nz } (n points across), w half wide and h high, from height y(u).

export function vault(K, glass, path, L, w, h, y, { tint = 0xffc890, k = 1, rib = .5, step = 9, band: line = 0xffc890 } = {}) {
  const { V } = K, n = Math.max(2, Math.round(L / step)), M = 10, pt = (u, b, g = 0) => { const p = path(u), c = Math.cos(b) * (w + g); return new V(p.x + p.nx * c, y + 2.4 + Math.sin(b) * (h + g), p.z + p.nz * c); }, look = { color: 0x9aa09c, kind: 6, glow: .4, gloss: .5 };
  glass.grid(n * 2, M, (u, v) => pt(u, v * Math.PI), tint, k);
  for (let i = 0; i <= n; i++) for (let j = 0; j < M; j++) K.beam(pt(i / n, j / M * Math.PI), pt(i / n, (j + 1) / M * Math.PI), rib, rib, look);
  for (const b of [.55, Math.PI / 2, Math.PI - .55]) for (let i = 0; i < n; i++) K.beam(pt(i / n, b), pt((i + 1) / n, b), rib * .7, rib * .7, look);
  for (const s of [0, Math.PI]) for (let i = 0; i < n; i++) { const a = pt(i / n, s, .6), b = pt((i + 1) / n, s, .6), d = new V(0, -1.3, 0); K.beam(a.clone().add(d), b.clone().add(d), 1.6, 2.8, { color: 0x8f8c84, kind: 4 }); const e = s ? -1 : 1, p = path((i + .5) / n), o = new V(p.nx * e, .9, p.nz * e); K.beam(a.clone().add(d).add(o), b.clone().add(d).add(o), .3, .4, { color: line, glow: 1.6, kind: 6 }); }
}

// A tube-lev halt: a white platform under a hooped canopy. yaw points down the line, away from the resort. The city's
// line meets its outer end, 23 m from x, z.

export function halt(K, x, z, yaw, tint = 0xffd9a0) {
  const { V, HUE } = K, f = new V(-Math.sin(yaw), 0, Math.cos(yaw)), r = new V(Math.cos(yaw), 0, Math.sin(yaw)), y = K.at(x, z), q = (a, b, h) => new V(x, y + h, z).addScaledVector(f, a).addScaledVector(r, b);
  K.box(x, y - 1, z, 16, 3, 46, { color: HUE.crete, kind: 4, yaw });
  for (const s of [-1, 1]) K.beam(q(-22, s * 7.6, 2.15), q(22, s * 7.6, 2.15), .4, .3, { color: tint, glow: 1.8, kind: 6 });
  for (let i = 0; i <= 8; i++) for (let j = 0; j < 7; j++) { const a = j / 7 * Math.PI, b = (j + 1) / 7 * Math.PI, u = -20 + i * 5; K.beam(q(u, Math.cos(a) * 7, 2 + Math.sin(a) * 7), q(u, Math.cos(b) * 7, 2 + Math.sin(b) * 7), .45, .45, { color: 0x8f8e88, gloss: .5 }); }
  for (const a of [.7, Math.PI / 2, Math.PI - .7]) K.beam(q(-20, Math.cos(a) * 6.6, 2 + Math.sin(a) * 6.6), q(20, Math.cos(a) * 6.6, 2 + Math.sin(a) * 6.6), .5, .3, { color: tint, glow: 1.8, kind: 6 });
  K.pool(x, z, 55, .9, [1, .82, .55]);
}

// Windows with a room behind each: walls, a lamp, furniture, curtains, now and then somebody at home. pane adds a flat
// wall of them from a to b (b to the right, seen from outside) between heights y0 and y1, with n rooms across and
// floors storeys. mesh() closes the set into one mesh.

export function rooms(K) {
  const { THREE } = K, pos = [], nor = [], uv = [], box = [], col = [], c = new THREE.Color();
  let seed = 0;
  return {
    pane(a, b, y0, y1, { n = 1, floors = 1, tint = 0xffc890, k = 1 } = {}) {
      const dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz) || 1, q = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]];
      c.set(tint); seed = (seed + 1) % 97;
      for (const [u, v] of q) { pos.push(a.x + dx * u, y0 + (y1 - y0) * v, a.z + dz * u); nor.push(-dz / L, 0, dx / L); uv.push(u * n, v * floors); box.push(L / n, (y1 - y0) / floors, seed, k); col.push(c.r, c.g, c.b); }
    },
    mesh(parent = K.group) {
      const g = new THREE.BufferGeometry(), set = (k, a, n) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, n));
      set('position', pos, 3); set('normal', nor, 3); set('aCell', uv, 2); set('aBox', box, 4); set('color', col, 3);
      const m = K.lit(new THREE.MeshStandardMaterial({ color: 0x14181c, roughness: 1, vertexColors: true, side: THREE.DoubleSide }), {
        key: 'resort rooms', pools: 0, head: 'varying vec2 vCell; varying vec4 vBox;', emit: `
          vec3 N = normalize(vWN), E = normalize(vWP - cameraPosition);
          if (dot(N, E) > 0.) N = -N;
          vec3 T = vec3(N.z, 0., -N.x);
          vec2 id = floor(vCell) + vBox.z * vec2(17., 31.), f = fract(vCell), wh = vBox.xy;
          float px = length(fwidth(vCell * wh)), on = cell(id), hue = cell(id + 5.), who = cell(id + 9.);
          float dn = max(-dot(E, N), .08), dt = dot(E, T), x0 = f.x * wh.x, y0 = f.y * wh.y;
          float tx = (dt > 0. ? wh.x - x0 : x0) / max(abs(dt), .001), ty = (E.y > 0. ? wh.y - y0 : y0) / max(abs(E.y), .001), tz = 5. / dn, t = min(tx, min(ty, tz));
          vec2 q = vec2(x0 + dt * t, y0 + E.y * t); float k = t * dn / 5.;
          vec3 wall = mix(vec3(.75, .62, .5), vec3(.6, .7, .78), step(.7, hue));
          vec3 c = wall * .55;
          if (t == tz) {
            float art = step(abs(q.x - wh.x * (.3 + .4 * hue)), .7) * step(abs(q.y - 2.2), .45), bed = step(abs(q.x - wh.x * (.7 - .4 * hue)), 1.3) * step(q.y, .95);
            c = mix(c, vec3(hue, .4, 1. - hue) * .9, art); c = mix(c, vec3(.35, .12 + .2 * who, .16), bed);
          } else if (t == ty) c = E.y > 0. ? wall * (.5 + 2.4 * step(abs(q.x - wh.x * .5), .35)) : vec3(.3, .2, .13) * (1. + .3 * step(.5, fract(q.x * 1.6)));
          vec2 lampAt = vec2(wh.x * (.2 + .6 * who), 1.7);
          c += vec3(1., .8, .5) * 1.5 * exp(-3. * dot(q - lampAt, q - lampAt)) * step(.3, k);
          vec2 man = (vec2(x0 + dt * 2. / dn, y0 + E.y * 2. / dn) - vec2(wh.x * (.35 + .3 * hue), .9)) / vec2(.3, .95);
          if (who > .55 && t * dn > 2. && dot(man, man) < 1.) c = vec3(.08, .06, .07);
          float hem = .03 + .17 * hue, side = min(f.x, 1. - f.x);
          if (side < hem) c = mix(wall, vec3(.8, .5, .4), who) * (.42 + .16 * sin(x0 * 16.));
          float frame = max(step(side * wh.x, .14), max(step(min(f.y, 1. - f.y) * wh.y, .16), step(abs(fract(f.x * 3.) - .5), .02)));
          float close = 1. - smoothstep(.12, .7, px), lamp = on < .78 ? .55 + .7 * cell(id + 3.) : .06;
          vec3 near = c * 1.5 * (1. - .9 * frame) * lamp, away = vec3(.55) * mix(.55, lamp, 1. - smoothstep(2., 6., px));
          totalEmissiveRadiance += vColor * mix(away, near, close) * vBox.w * mix(.7, 1.1, uNight);`,
      });
      const was = m.onBeforeCompile;
      m.onBeforeCompile = s => { was(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aCell; attribute vec4 aBox; varying vec2 vCell; varying vec4 vBox;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCell = aCell; vBox = aBox;'); };
      const mesh = new THREE.Mesh(g, m);
      parent.add(mesh);
      return mesh;
    },
  };
}

// Still or slowly swelling water that glows from below. sheet adds a grid of points f(u, v), swell its wave's height in
// meters. tower = [x, y, z, radius, height, crown radius] mirrors one lit tower in it. mesh() closes the set into one mesh.

export function water(K, { tower = null } = {}) {
  const { THREE } = K, pos = [], col = [], lift = [], c = new THREE.Color();
  return {
    sheet(n, m, f, { tint = 0x1c9aa0, k = 1, swell = 0 } = {}) {
      c.set(tint).multiplyScalar(k);
      const p = (i, j) => { const q = f(i / n, j / m); return [q.x, q.y, q.z]; };
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { pos.push(...p(i, j), ...p(i + 1, j), ...p(i, j + 1), ...p(i + 1, j), ...p(i + 1, j + 1), ...p(i, j + 1)); for (let q = 0; q < 6; q++) { col.push(c.r, c.g, c.b); lift.push(swell); } }
    },
    disc(x, y, z, r, o = {}) { this.sheet(o.swell ? 40 : 32, o.swell ? 14 : 2, (u, v) => ({ x: x + Math.cos(u * K.TAU) * r * v, y, z: z + Math.sin(u * K.TAU) * r * v * (o.squash ?? 1) }), o); },
    mesh(parent = K.group) {
      const g = new THREE.BufferGeometry(), set = (k, a, n) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)), [tx, ty, tz, tr, th, tc] = tower ?? [0, 0, 0, 0, 0, 0];
      set('position', pos, 3); set('color', col, 3); set('aLift', lift, 1); set('normal', pos.map((_, i) => i % 3 === 1 ? 1 : 0), 3);
      const m = K.lit(new THREE.MeshStandardMaterial({ color: 0x05080a, roughness: .9, vertexColors: true, side: THREE.DoubleSide }), {
        key: 'resort water', pools: 0, head: 'varying vec3 vLift; uniform vec4 uTower; uniform vec2 uCrown;', emit: `
          vec3 E = normalize(vWP - cameraPosition), N = vec3(0., 1., 0.);
          if (vLift.z > 0.) { N = normalize(cross(dFdx(vWP), dFdy(vWP))); if (N.y < 0.) N = -N; }
          float px = length(fwidth(vWP.xz)), near = 1. - smoothstep(.3, 2.5, px);
          vec2 w = vWP.xz, d1 = w - floor(w / 37.) * 37. - 18.5; float ring = length(d1), rip = sin(ring * 1.5 - uTime * 1.5) * exp(-ring * .09);
          N = normalize(N + vec3(d1.x, 0., d1.y) / max(ring, .5) * rip * .035 * near);
          vec2 q = w * .55; q += .7 * vec2(sin(q.y * 1.3 + uTime * .5), cos(q.x * 1.1 - uTime * .4)); q += .4 * vec2(sin(q.y * 2.7 - uTime * .6), cos(q.x * 2.3 + uTime * .5));
          float web = pow(1. - abs(sin(q.x) * cos(q.y * .9)), 5.);
          float fr = .04 + .96 * pow(max(1. - max(dot(-E, N), 0.), 0.), 4.);
          totalEmissiveRadiance += vColor * (mix(.62, .42 + .85 * web, near) + .5 * vLift.x) * (1. - .7 * fr) * mix(.6, 1., uNight);
          vec3 R = reflect(E, N); float flat_ = max(length(R.xz), .001); vec2 dir = R.xz / flat_, to = uTower.xz - w;
          float along = dot(to, dir), off = abs(to.x * dir.y - to.y * dir.x), h = vWP.y + R.y / flat_ * along - uTower.y;
          if (uTower.w > 0. && along > 0. && h > 0.) {
            float shaft = (1. - smoothstep(uTower.w * .8, uTower.w * 1.1, off)) * step(h, uCrown.x) * (.35 + .65 * step(.4, fract(h / 8.4))), top = exp(-pow(off / uCrown.y, 2.) - pow((h - uCrown.x - 40.) / 48., 2.) * 1.6);
            totalEmissiveRadiance += (vec3(1., .66, .34) * shaft * .55 + vec3(1., .78, .5) * top * 1.7) * (.25 + .75 * fr);
          }
          totalEmissiveRadiance += vec3(.6, .72, 1.) * smoothstep(.99, .9995, dot(R, normalize(uEarth))) * .8;`,
      });
      m.userData.uniforms = { uTower: { value: new THREE.Vector4(tx, ty, tz, tr) }, uCrown: { value: new THREE.Vector2(th, tc || 1) } };
      const was = m.onBeforeCompile;
      m.onBeforeCompile = s => {
        was(s);
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aLift; varying vec3 vLift; uniform float uTime;').replace('#include <begin_vertex>', `#include <begin_vertex>
          { float a = sin(position.x * .21 + position.z * .09 - uTime * .55), b = sin(position.x * .1 - position.z * .27 + uTime * .4); vLift = vec3(aLift > 0. ? a * .6 + b * .4 : 0., 0., aLift); transformed.y += aLift * (.6 + a * .6 + b * .4); }`).replace('vec4 wp0 = vec4(position, 1.)', 'vec4 wp0 = vec4(transformed, 1.)');

        // The low sun would turn the whole sheet white at a grazing view, so its glint is held down.

        s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular = min(reflectedLight.directSpecular * .25, vec3(.08));');
      };
      const mesh = new THREE.Mesh(g, m); mesh.userData.noShadow = true;
      parent.add(mesh);
      return mesh;
    },
  };
}

// Soft light without a source: columns, cones, fans and field rings, all in one additive mesh. grid adds a
// sheet of points f(u, v) of strength k(u, v). beat is [phase, rate, depth] of its pulse, soft fades its rims.

export function haze(K) {
  const { THREE } = K, geos = { position: [], normal: [], color: [], aBeat: [] }, c = new THREE.Color();
  return {
    grid(n, m, f, hex, k = () => 1, { beat = [0, 0, 0], soft = 0 } = {}) {
      const pos = [], idx = [], g = new THREE.BufferGeometry();
      for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const p = f(i / n, j / m); pos.push(p.x, p.y, p.z); if (i < n && j < m) { const a = i * (m + 1) + j, b = a + m + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); } }
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); c.set(hex);
      const N = g.attributes.normal;
      for (const i of idx) { const s = k(Math.floor(i / (m + 1)) / n, i % (m + 1) / m); geos.position.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); geos.normal.push(N.getX(i), N.getY(i), N.getZ(i)); geos.color.push(c.r * s, c.g * s, c.b * s); geos.aBeat.push(...beat, soft); }
    },
    mesh(parent = K.group, copies = 0) {
      const g = new THREE.BufferGeometry(), m = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, forceSinglePass: true });
      for (const [k, a] of Object.entries(geos)) g.setAttribute(k, new THREE.Float32BufferAttribute(a, k === 'aBeat' ? 4 : 3));
      m.onBeforeCompile = s => {
        s.uniforms.uTime = K.light.uTime; s.uniforms.uNight = K.light.uNight;
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aBeat; varying vec4 vBeat; varying vec3 vHN, vHP;').replace('#include <begin_vertex>', `#include <begin_vertex>
          vBeat = aBeat; vec4 hp = vec4(position, 1.); vec3 hn = normal;
          #ifdef USE_INSTANCING
            hp = instanceMatrix * hp; hn = mat3(instanceMatrix) * hn;
          #endif
          vHP = (modelMatrix * hp).xyz; vHN = mat3(modelMatrix) * hn;`);
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vBeat; varying vec3 vHN, vHP; uniform float uTime, uNight;').replace('#include <opaque_fragment>', `
          float hf = abs(dot(normalize(vHN), normalize(cameraPosition - vHP)));
          outgoingLight *= mix(1., hf * hf * 1.7, vBeat.w) * (1. - vBeat.z * (.5 + .5 * sin(6.2832 * (uTime * vBeat.y - vBeat.x)))) * mix(.45, 1., uNight) * smoothstep(4., 50., distance(cameraPosition, vHP));
          #include <opaque_fragment>`);
      };
      m.customProgramCacheKey = () => 'moon haze';
      const mesh = copies ? new THREE.InstancedMesh(g, m, copies) : new THREE.Mesh(g, m);
      mesh.renderOrder = 4; mesh.userData.noShadow = true; if (copies) mesh.frustumCulled = false;
      parent.add(mesh);
      return mesh;
    },
  };
}

// People who walk to and fro. paths: [{ at: [points], v speed, phase, color }]. They rest at both ends and turn.
// Call the result with (t, d) each frame. They show within dist meters of the landmark.

export function strollers(K, paths, { s = 1.5, trim = 0xffe0a0, arms = 0, glow = .2, dist = 1300, extra = null } = {}) {
  const { THREE } = K, m = new THREE.Matrix4(), c = new THREE.Color(), blank = paths.map(() => new THREE.Matrix4());
  const crowd = K.copies(S => { figure(S, K, 0, 0, 0, 0, { s, color: 0xffffff, trim, arms, glow }); extra?.(S, s); }, blank, { moving: true });
  const ways = paths.map(({ at: p, v = 1.3, phase = 0, color = 0xf0ece2 }, i) => { const run = [0]; for (let k = 1; k < p.length; k++) run.push(run[k - 1] + p[k].distanceTo(p[k - 1])); crowd.setColorAt(i, c.set(color)); return { p, run, L: run.at(-1), v, phase }; });
  return (t, d) => {
    crowd.visible = d < dist;
    if (!crowd.visible) return;
    for (let i = 0; i < ways.length; i++) {
      const { p, run, L, v, phase } = ways[i], w = (((t * v / (L * 1.3) + phase) % 2) + 2) % 2, back = w > 1, u = Math.min(1, Math.max(0, (back ? 2 - w : w) * 1.3 - .15)), l = u * L;
      let k = 1; while (k < p.length - 1 && run[k] < l) k++;
      const a = p[k - 1], b = p[k], f = (l - run[k - 1]) / (run[k] - run[k - 1] || 1), e = back ? -1 : 1;
      crowd.setMatrixAt(i, m.makeRotationY(Math.atan2((b.x - a.x) * e, (b.z - a.z) * e)).setPosition(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f + (u > 0 && u < 1 ? Math.abs(Math.sin(l * .9)) * .22 * s : 0), a.z + (b.z - a.z) * f));
    }
    crowd.instanceMatrix.needsUpdate = true;
  };
}

// ---------- the hotel ----------

// The lower house faces the tube-lev. Seven blocks of three floors step down the slope from the lowest tier to a lobby
// level with the stop's platforms. A glass atrium leans against their middle between two inclined lifts, and a glazed
// bridge runs to the station. Ribs and lit soffits carry the tiers that reach out past the house on both sides.
// on(rho, s, y) gives points along the rim. halves, front and top describe the tiers, and edge(k, u) is a tier's front.

const HOUSE = { blocks: 7, h: 18.4, step: 11.3, half: 60, taper: 3.6, atrium: 13.5, lobby: 13.6 };

function lowerHouse(K, { on, rho0, halves, front, top, edge, glass, suites, G, N, WARM }) {
  const { THREE, V, at, rnd, lerp } = K, { blocks: B, h: H, step, atrium: A } = HOUSE, STONE = { color: 0x8f8779, glow: .09 }, DECK = { color: 0x8d8475, gloss: .2, glow: .1 }, PALE = { color: 0x8f8e88, kind: 6, glow: .4, gloss: .5 };

  // A curved slab from front a(u) to back b(u), between heights y0 and y1. faces names the sides to draw: top, bottom,
  // front, ends.

  const slab = (a, b, y0, y1, u0, u1, o, faces = 'tbfe', m = Math.max(2, Math.round((u1 - u0) / 4))) => {
    const pos = [], q = (u, r, y) => { const p = on(r, u, y); return [p.x, p.y, p.z]; }, quad = (a, b, c, d) => pos.push(...a, ...b, ...c, ...a, ...c, ...d), has = c => faces.includes(c);
    for (let i = 0; i < m; i++) {
      const u = lerp(u0, u1, i / m), v = lerp(u0, u1, (i + 1) / m), a0 = a(u), a1 = a(v), b0 = Math.max(a0, b(u)), b1 = Math.max(a1, b(v));
      if (has('t')) quad(q(u, a0, y1), q(v, a1, y1), q(v, b1, y1), q(u, b0, y1));
      if (has('b')) quad(q(u, b0, y0), q(v, b1, y0), q(v, a1, y0), q(u, a0, y0));
      if (has('f')) quad(q(u, a0, y0), q(v, a1, y0), q(v, a1, y1), q(u, a0, y1));
    }
    if (has('e')) for (const [u, e] of [[u0, 1], [u1, 0]]) { const c = [q(u, b(u), y0), q(u, a(u), y0), q(u, a(u), y1), q(u, b(u), y1)]; quad(...(e ? c : c.reverse())); }
    K.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)), o);
  };
  const off = (f, d) => u => f(u) + d, line = (f, d, y, u0, u1, k = 1.5, w = .25, h = .4, faces = 'bf') => slab(off(f, d), off(f, d + w), y, y + h, u0, u1, { color: WARM, glow: k }, faces);

  // A rib: a stone fin whose curved, lit edge runs from the front of a floor at height y down to the ground.

  const rib = (u, tip, y, foot, w = 1.1) => {
    const g = on(foot, u), end = at(g.x, g.z) - 2, n = 8, pos = [], a = u / rho0, side = new V(Math.cos(a) * w / 2, 0, Math.sin(a) * w / 2);
    if (y - end < 7) return;
    const c = t => { const r = (1 - t) ** 2 * tip + 2 * t * (1 - t) * (foot - 1) + t * t * foot, h = (1 - t) ** 2 * y + 2 * t * (1 - t) * lerp(y, end, .22) + t * t * end; return on(r, u, h); }, back = t => { const p = c(t), q = c(Math.min(1, t + .02)), o = c(Math.max(0, t - .02)), d = q.sub(o).normalize(), k = lerp(2.2, 3.6, t); return t === 0 ? on(tip + 5, u, y) : p.add(new V(0, -d.z * k, d.y * k)); }, push = (...p) => { for (const v of p) pos.push(v.x, v.y, v.z); };
    for (let i = 0; i < n; i++) {
      const p = c(i / n), q = c((i + 1) / n), P = back(i / n), Q = back((i + 1) / n);
      for (const e of [-1, 1]) { const m = v => v.clone().addScaledVector(side, e), f = [m(p), m(q), m(Q), m(P)]; if (e < 0) f.reverse(); push(f[0], f[1], f[2], f[0], f[2], f[3]); }
      K.beam(p, q, w * 1.5, .7, { color: 0xa9a598, gloss: .3, glow: .12 });
      if (i < 5) K.beam(p.clone().add(new V(0, -.5, .3)), q.clone().add(new V(0, -.5, .3)), .3, .25, { color: WARM, glow: 1.9 - i * .25, kind: 6 });
    }
    K.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)), { ...STONE, glow: .14 });
  };

  // ---------- under the tiers ----------

  halves.forEach((s, k) => {
    const y = top(k) - 7.7, f = u => edge(k, u), back = () => front(k) + 24.5, inner = k < 5 ? halves[k + 1] - 6 : 0;
    slab(off(f, 1.6), back, y - .1, y, -s, s, { color: 0xa08a6c, glow: .2 }, 'b');
    for (const [d, g] of [[4.5, 1.2], [9.5, .7]]) line(f, d, y - .35, -s + 4, s - 4, g, .4, .2);
    if (k < 5) for (const e of [-1, 1]) { const n = Math.max(2, Math.round((s - 7 - inner) / 9)); for (let i = 0; i < n; i++) { const u = e * lerp(inner + 3, s - 7, i / (n - 1)); rib(u, f(u) + 2.4, y, front(k) + 15); }

      // A gallery of suites hangs behind the ribs, and lamps light the ground at their feet.

      const a = e * (inner + 8), b = e * (s - 5), [u0, u1] = e > 0 ? [a, b] : [b, a], m = Math.round((u1 - u0) / 6), R = front(k) + 19.5, g = on(R, (u0 + u1) / 2), deep = y - at(g.x, g.z) > 17 ? 2 : 1;
      for (let i = 0; i < m; i++) suites.pane(on(R, lerp(u0, u1, i / m)), on(R, lerp(u0, u1, (i + 1) / m)), y - 5.8 * deep, y - .4, { floors: deep, tint: i % 2 ? 0xffc890 : 0xffb478, k: .9 });
      slab(() => R - 1.6, () => R + 8, y - 5.8 * deep - .8, y - 5.8 * deep, u0 - 1, u1 + 1, DECK, 'tbfe'); line(() => R - 1.8, 0, y - 5.8 * deep - .7, u0 - 1, u1 + 1, 1.2);
      const l = on(front(k) + 8, (u0 + u1) / 2); K.pool(l.x, l.z, 30, .45, [1, .78, .48]);
    }
  });

  // ---------- blocks ----------

  const TOP = top(5) - 7.6, F = j => front(5) + 7 - step * j, half = j => HOUSE.half - HOUSE.taper * j, smooth = THREE.MathUtils.smoothstep;
  const wave = j => u => { const s = half(j), e = Math.min(1, Math.max(0, (Math.abs(u) - s + 16) / 16)); return F(j) - 6 * Math.abs(Math.sin(Math.PI * (u / 34 + j / 2))) ** .8 * smooth(Math.abs(u), A, A + 12) * (1 - e) + 8 * (1 - Math.sqrt(1 - e * e)); };
  for (let j = 0; j < B; j++) {
    const s = half(j), f = wave(j), y1 = TOP - H * j, y0 = y1 - H, back = () => F(j) + 32, n = Math.round(s * 2 / 6);
    slab(off(f, 1.7), back, y0, y1, -s, s, STONE, 'fbe');
    for (let i = 0; i < n; i++) {
      const u = -s + 2 * s * i / n, v = u + 2 * s / n;
      suites.pane(on(f(u) + 1.5, u), on(f(v) + 1.5, v), y0 + .3, y1 - 1.2, { floors: 3, tint: [0xffc890, 0xffb478, 0xffe0bc, 0xffa890][(i * 7 + j * 3) % 4], k: 1.05 });
      if (i && Math.abs(u) > A) K.beam(on(f(u) + .7, u, y0), on(f(u) + .7, u, y1 - .9), .45, 2, { color: 0xb9b3a6 });
    }
    for (const g of [1, 2]) { const y = y0 + g * (H - .9) / 3; slab(off(f, -.7), off(f, 1.7), y - .35, y + .15, -s + 1, s - 1, DECK); line(f, -.85, y - .3, -s + 1, s - 1, 1, .15, .25, 'f'); }

    // The ends have rooms and balconies too, back to where the slope cuts them off.

    for (const e of [-1, 1]) {
      const a = f(s) + 1.5, q = d => on(a + d, e * (s + .15)), out = (d, y) => on(a + d, e * (s + .8), y);
      for (let i = 0; i < 4; i++) suites.pane(q((e > 0 ? i : i + 1) * 6), q((e > 0 ? i + 1 : i) * 6), y0 + .3, y1 - 1.2, { floors: 3, tint: i % 2 ? 0xffc890 : 0xffe0bc, k: 1 });
      for (const g of [0, 1, 2]) { const y = y0 + g * (H - .9) / 3 - .1; K.beam(out(-1, y), out(25, y), 1.7, .5, DECK); K.beam(on(a - 1, e * (s + 1.75), y), on(a + 25, e * (s + 1.75), y), .15, .25, { color: WARM, glow: 1, kind: 6 }); }
    }

    // The terrace in front of a block roofs the block below it.

    const low = j < B - 1 ? wave(j + 1) : () => F(B), w = j < B - 1 ? half(j + 1) + .2 : half(j) - 2;
    slab(off(low, -2.2), back, y0 - .9, y0, -w, w, DECK); line(low, -2.5, y0 - .7, -w, w); line(low, .9, y0 - 1.2, -w + 1, w - 1, 1.3);
    slab(off(low, -2.1), off(low, -2), y0 + .1, y0 + 1.2, -w, w, { color: 0x9fd0ea, glow: .5, kind: 6, gloss: .8 }, 'f');
    for (const e of [-1, 1]) {
      const u0 = Math.min(e * (A + 4), e * (w - 9)), u1 = Math.max(e * (A + 4), e * (w - 9));
      slab(off(low, .2), off(low, 2.6), y0, y0 + 1, u0, u1, { color: 0x4f5a44 }, 'tfe');
      for (let i = 0; i < 4; i++) { const u = lerp(u0, u1, (i + rnd()) / 4), p = on(low(u) + 1.4, u); N.lunar(p.x, y0 + .9, p.z, 2.8 + rnd() * 1.6); }
      for (const g of [.3, .8]) { const p = on(low(lerp(u0, u1, g)) + 5, lerp(u0, u1, g)); K.drum(p.x, y0, p.z, .12, .12, 2.6, { seg: 5, color: 0x6a665c }); K.drum(p.x, y0 + 2.6, p.z, .55, .35, .6, { seg: 6, color: WARM, glow: 2.4, kind: 6 }); }
    }
    if (j < B - 1) for (const u of [-8, 0, 8]) { const p = on(F(j + 1) + 3 + rnd() * 3, u + rnd() * 2); if (u) G.palm(p.x, y0, p.z, 9 + rnd() * 3); else G.bush(p.x, y0, p.z, 3); }
  }

  // ---------- atrium ----------

  const FOOT = TOP - H * B, face = y => F(0) - 3.5 - step * (TOP - y) / H, hull = (v, y, g = 0) => on(face(y) - 5 * Math.cos(v * Math.PI / 2) - g, v * (A + g * .4), y), rows = B * 3;
  glass.grid(12, rows, (u, v) => hull(u * 2 - 1, lerp(TOP, FOOT, v)), WARM, 1.8);
  for (let i = 0; i <= 6; i++) for (let j = 0; j < B; j++) K.beam(hull(i / 3 - 1, TOP - H * j), hull(i / 3 - 1, TOP - H * (j + 1)), i % 6 ? .4 : 1, i % 6 ? .6 : 1.4, { ...PALE, color: 0xd9c8a4, glow: .8 });
  for (let r = 3; r < rows; r += 3) { const y = lerp(TOP, FOOT, r / rows); for (let i = 0; i < 6; i++) K.beam(hull(i / 3 - 1, y, .3), hull((i + 1) / 3 - 1, y, .3), .6, .7, { color: WARM, glow: 1.5, kind: 6 }); }

  // A chandelier of glass drops hangs through the atrium.

  for (let i = 0; i < 56; i++) { const y = lerp(TOP - 6, FOOT + 4, i / 55), a = i * 2.4, r = 1.2 + 1.6 * rnd(), p = on(face(y) - 1.5, 0, y); K.add(ico(.55 + rnd() * .35, 0), { color: i % 4 ? 0xffd8a0 : 0xd8fbff, glow: 2.2, kind: 6, at: [p.x + Math.cos(a) * r, y, p.z + Math.sin(a) * r * .6] }); }

  // Inclined lifts climb both sides of the glass.

  const rail = (e, y) => on(face(y) - 1.6, e * (A + 2.6), y);
  for (const e of [-1, 1]) for (const d of [-1.3, 1.3]) { const x = new V(d, 0, 0); K.beam(rail(e, TOP).add(x), rail(e, FOOT - 11).add(x), .4, .6, { color: 0x8f8e88, gloss: .5 }); K.beam(rail(e, TOP).add(x).add(new V(0, 0, .4)), rail(e, FOOT - 11).add(x).add(new V(0, 0, .4)), .14, .14, { color: 0xd8fbff, glow: 1.3, kind: 6 }); }
  const cars = K.copies(S => { S.box(0, 0, 0, 3.6, .5, 3.4, { color: 0x8f8e88 }).box(0, .5, 0, 3.3, 3.1, 3.1, { color: 0xffd090, glow: .75, kind: 6 }).box(0, 3.6, 0, 3.7, .5, 3.5, { color: 0x8f8e88 }); for (const x of [-1.65, 0, 1.65]) S.box(x, .5, 1.6, .18, 3.1, .18, { color: 0x4a4640 }); }, Array.from({ length: 4 }, () => new THREE.Matrix4()), { moving: true });

  // ---------- lobby ----------

  const L = FOOT - HOUSE.lobby, W = half(B - 1) - 4, door = u => F(B) + 1 + 9 * Math.max(0, (Math.abs(u) - W + 12) / 12) ** 2, apron = u => F(B) - 9 + 14 * smooth(Math.abs(u), 12, W + 3);
  slab(apron, () => F(B) + 34, L - 1.4, L, -W - 3, W + 3, { color: 0xb0a48c, gloss: .5, glow: .12 }); line(apron, -.25, L - 1, -W - 3, W + 3, 1.8, .25, .5); slab(off(apron, .2), off(apron, .3), L, L + 1.1, -W - 3, -5.5, { color: 0x9fd0ea, glow: .4, kind: 6 }, 'f'); slab(off(apron, .2), off(apron, .3), L, L + 1.1, 5.5, W + 3, { color: 0x9fd0ea, glow: .4, kind: 6 }, 'f');
  slab(() => F(B) + 14, () => F(B) + 34, L, FOOT - .9, -W, W, { color: 0x9a7448, glow: .26 }, 'f'); slab(() => F(B) + 13, () => F(B) + 34, L, FOOT - .9, -W - .2, W + .2, STONE, 'e');
  for (let i = 0; i < 10; i++) suites.pane(on(F(B) + 13.7, lerp(-W, W, i / 10)), on(F(B) + 13.7, lerp(-W, W, (i + 1) / 10)), L + 7, FOOT - 1.4, { tint: i % 2 ? 0xffc890 : 0xffe0bc });
  slab(() => F(B) + 10.5, () => F(B) + 14, L + 6.2, L + 6.8, -W, W, DECK); line(() => F(B) + 10.3, 0, L + 6.3, -W, W, 1.6);
  glass.grid(22, 3, (u, v) => { const a = lerp(-W, W, u); return on(door(a), a, lerp(L, FOOT - .9, v)); }, WARM, 1.2);
  for (let i = 0; i <= 12; i++) { const u = lerp(-W, W, i / 12); if (i !== 6) K.beam(on(door(u), u, L), on(door(u), u, FOOT - .9), .5, 1, PALE); if (i % 2) { K.beam(on(F(B) + 13.6, u, L), on(F(B) + 13.6, u, L + 6), 2.6, .5, { color: 0xffd9a0, glow: .8 }); } else { const p = on(F(B) + 9, u); K.drum(p.x, L, p.z, .8, .8, FOOT - L - .9, { seg: 10, color: 0xd9d2c2, glow: .15 }); K.drum(p.x, FOOT - 3, p.z, 2.4, .9, 2, { seg: 10, color: WARM, glow: .9 }); } }
  for (const u of [-25, -16, 16, 25]) { const p = on(F(B) + 6, u); K.drum(p.x, L, p.z, 2.4, 2, 1, { seg: 12, color: 0xd9d2c2, glow: .12 }); G.palm(p.x, L + 1, p.z, 9.5); G.bush(p.x, L + 1, p.z, 2); }

  // The canopy over the doors carries the name.

  const lip = u => F(B) - 10.5 + 9 * (Math.abs(u) / 18) ** 2;
  slab(lip, () => F(B) + 2, FOOT - 1.3, FOOT - .4, -18, 18, { color: 0xb0aa9c, glow: .12 }); line(lip, -.3, FOOT - 1.1, -18, 18, 2); for (const d of [2.5, 5.5]) line(lip, d, FOOT - 1.45, -15, 15, 1.2, .35, .2);
  K.letters('TYCHO', { at: on(F(B) - 11, 0, FOOT + 2.4), yaw: 0, size: 4.2, mode: 'lit', color: 0xfff0d0 });
  for (const u of [-W, -W * .6, -W * .2, W * .2, W * .6, W]) rib(u, apron(u) + 1.5, L - 1.4, F(B) + 5, 1.4);

  // The glazed bridge ends at the platform's edge. It follows the plan, and a stop too far off gets none.

  const spot = PLAN.rides?.flatMap(r => r.stops.filter(o => o.name === "L'Hôtel Tycho").map(o => [o.at, r.pts.reduce((a, b) => (Math.hypot(b[0] - o.at[0], b[1] - o.at[1]) < Math.hypot(a[0] - o.at[0], a[1] - o.at[1]) ? b : a))]))[0];
  if (spot) {
    const [[x, z], p] = spot, y = at(p[0], p[1]) + p[2] - 1.9, a = on(F(B) - 8, 0, L), c = new V(x, y, z - 4), d = c.clone().sub(a).setY(0), run = d.length() - 14.5;
    if (run > 4 && run < 60 && Math.abs(y - L) < 8) {
      d.normalize(); const r = new V(-d.z, 0, d.x), q = (t, b, h) => a.clone().addScaledVector(d, run * t).addScaledVector(r, Math.cos(b) * 3.8).add(new V(0, lerp(0, y - L, t) + h + Math.sin(b) * 4.6, 0)), n = Math.max(2, Math.round(run / 4));
      K.beam(q(0, Math.PI / 2, -5.3), q(1, Math.PI / 2, -5.3), 8, 1.2, { color: 0xb0a48c, glow: .12 }); glass.grid(n, 8, (u, v) => q(u, v * Math.PI, 0), WARM, 1);
      for (let i = 0; i <= n; i++) for (let k = 0; k < 6; k++) K.beam(q(i / n, k / 6 * Math.PI, 0), q(i / n, (k + 1) / 6 * Math.PI, 0), .3, .4, PALE);
      for (const b of [0, Math.PI]) K.beam(q(0, b, .2), q(1, b, .2), .3, .4, { color: WARM, glow: 1.8, kind: 6 });
    }
  }

  // ---------- slope gardens ----------

  // Planted ledges run on from the terraces along the slope, each at the height where it leaves the house.

  const contour = (u, y) => { let a = 940, b = 1130; for (let i = 0; i < 14; i++) { const m = (a + b) / 2, p = on(m, u); if (at(p.x, p.z) < y) a = m; else b = m; } return a; };
  for (let j = 1; j < 5; j++) for (const e of [-1, 1]) {
    const y = TOP - H * j, a = half(j) + 1, b = a + 62 - j * 7 + (j % 2) * 9, [u0, u1] = e > 0 ? [a, b] : [-b, -a], n = 12, rim = Array.from({ length: n + 1 }, (_, i) => contour(lerp(u0, u1, i / n), y)), c = u => { const t = Math.min(n - .001, Math.max(0, (u - u0) / (u1 - u0) * n)), i = Math.floor(t); return lerp(rim[i], rim[i + 1], t - i); }, lip = u => c(u) - 5 + 4 * smooth(Math.abs(u), b - 14, b);
    slab(lip, off(c, 3), y - 9, y - .1, u0, u1, { color: 0x857c6c, glow: .07 }, 'tfe', n); slab(off(lip, -.5), off(lip, .8), y - .5, y + .5, u0, u1, DECK, 'tbfe', n); slab(off(lip, -.4), off(lip, -.1), y - 1, y - .7, u0, u1, { color: WARM, glow: 1.5 }, 'bf', n);
    for (let i = 0; i < 7; i++) { const u = lerp(u0 + 3, u1 - 6, (i + rnd() * .7) / 7), p = on(c(u) - 2 + rnd() * 1.5, u); N.lunar(p.x, y - .2, p.z, 3 + rnd() * 2.4); }
    for (const g of [.2, .7]) { const u = lerp(u0, u1, g), p = on(c(u) - 3.4, u); K.drum(p.x, y, p.z, .12, .12, 2.4, { seg: 5, color: 0x6a665c }); K.drum(p.x, y + 2.4, p.z, .55, .35, .6, { seg: 6, color: WARM, glow: 2.4, kind: 6 }); }
  }

  for (const [u, rho, r, k] of [[0, F(B), 46, .8], [-48, F(4), 44, .35], [50, F(4), 44, .35]]) { const p = on(rho, u); K.pool(p.x, p.z, r, k, [1, .78, .48]); }

  const m4 = new THREE.Matrix4();
  return {
    update(t, d) {
      cars.visible = d < 1600; if (!cars.visible) return;
      for (let i = 0; i < 4; i++) { const p = (t / 46 + (i >> 1) * .5 + (i % 2) * .23) % 1, u = THREE.MathUtils.smootherstep(p < .5 ? p * 2 : 2 - p * 2, .04, .96), c = rail(i % 2 ? 1 : -1, lerp(FOOT - 11, TOP - 6, u)); cars.setMatrixAt(i, m4.makeTranslation(c.x, c.y, c.z + 1.2)); }
      cars.instanceMatrix.needsUpdate = true;
    },
  };
}

export default async function build(K) {
  const { THREE, V, HUE, P, at, rnd, ring, TAU, lerp } = K, [X, Z] = K.center, [rim] = RELIEF.craters, near = K.near(1000), glass = panes(K), G = garden(K), N = garden(K), suites = rooms(K), field = haze(K), pond = water(K);
  const cz = Z + 150, Y = at(X, cz), R = 88, LEVEL = Y + 126, WARM = 0xffc27a, GREEN = 0xc8ff9a, WHITE = { color: 0x8f8c84, kind: 4 };
  K.place({
    name: "L'Hôtel Tycho", kicker: 'Hotel on the crater rim', district: site.district, at: new V(X, Y + 62, cz + 40), view: { dist: 600, az: 24, pol: 72 },
    text: [
      "L'Hôtel Tycho is the most expensive hotel on the Moon. Its glass conservatory stands on the rim of a crater, full of palms and tree ferns around a round pool. An arboretum floats above the roof in a clear bowl, held up by a field between three tall needles. Water falls slowly from the bowl to the pool in a column of light, with a glass lift beside it.",
      'The suites step down over the rim in six tiers, and every terrace looks across the crater. Clone waiters serve breakfast out there at any hour, since the night lasts two weeks. The silver shrubs outside the glass are a Jinteki breed that grows in vacuum, and guests like to walk the lamp-lit path between them in rented suits. For a drink, most people go to the round bar at the end of the glass pier, which hangs over the drop.',
    ],
  });

  // Points along the rim: s meters east of the axis, rho from the crater's center.

  const on = (rho, s, y = 0) => { const a = s / rho; return new V(rim.x + Math.sin(a) * rho, y, rim.z - Math.cos(a) * rho); }, rho0 = rim.z - cz, arc = (S, r0, r1, s, y0, y1, o, n) => band(S, THREE, rim.x, rim.z, r0, r1, -Math.PI / 2 - s / rho0, -Math.PI / 2 + s / rho0, y0, y1, o, n);

  // ---------- conservatory ----------

  K.glass(X, cz, R, { h: .62, ribs: 24, rings: 3, tint: WARM, glow: 2.4, ribGlow: .8, ribColor: 0x8f9490, collar: 4, win: .9 });
  K.drum(X, Y - .5, cz, R * .99, R * .99, 1.6, { seg: 48, color: 0x39452a, gloss: 0 });
  K.pool(X, cz, 110, 1, [1, .84, .5]);

  // Two planted terraces ring the pool. Paths cut them on the four axes.

  for (const [r0, r1, h] of [[62, 82, 5.5], [38, 54, 3]]) for (let i = 0; i < 4; i++) {
    const a0 = i * TAU / 4 + .13, a1 = (i + 1) * TAU / 4 - .13;
    band(K, THREE, X, cz, r0, r1, a0, a1, Y + .9, Y + h, { color: 0xa39b8a, win: 0 }, 14); band(K, THREE, X, cz, r0 + 1, r1 - 1, a0 + .02, a1 - .02, Y + h - .4, Y + h + .3, { color: 0x34481f, gloss: 0 }, 14);
    band(K, THREE, X, cz, r0 - .25, r0 - .05, a0, a1, Y + h - .9, Y + h - .5, { color: WARM, glow: 2, kind: 6 }, 14);
    for (let k = 0; k < (r0 > 50 ? 9 : 6); k++) { const a = lerp(a0 + .06, a1 - .06, (k + rnd() * .6) / 9 * (r0 > 50 ? 1 : 1.4)), r = lerp(r0 + 3, r1 - 5, rnd()), x = X + Math.cos(a) * r, z = cz + Math.sin(a) * r, room = Math.sqrt(Math.max(.1, 1 - (r / R) ** 2)) * R * .62; if (k % 3) G.palm(x, Y + h, z, Math.min(room * .8, 13 + rnd() * 12)); else G.tree(x, Y + h, z, Math.min(room * .8, 12 + rnd() * 7)); }
    await K.rest();
    for (let k = 0; k < 14; k++) { const a = lerp(a0 + .05, a1 - .05, rnd()), r = lerp(r0 + 2, r1 - 2.5, rnd()); [G.bush, G.fern, G.bush, G.crown][k % 4](X + Math.cos(a) * r, Y + h, cz + Math.sin(a) * r, k % 4 === 3 ? 5 + rnd() * 4 : 1.8 + rnd() * 1.8); }
  }
  K.drum(X, Y + .6, cz, 26, 26, 1.4, { seg: 40, color: 0xa39b8a }); pond.disc(X, Y + 2.1, cz, 24.8, { tint: 0x22a09a });
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + .2, r = 30; near.drum(X + Math.cos(a) * r, Y + 1.1, cz + Math.sin(a) * r, 1.3, 1.3, .8, { seg: 10, color: 0xffffff, glow: .4 }); figure(near, K, X + Math.cos(a + .07) * 31.5, Y + 1.1, cz + Math.sin(a + .07) * 31.5, rnd() * TAU, { color: [0xf4f0e6, 0x7a2f4a, 0x2b4a6a][i % 3], trim: 0xffe9b0 }); }

  // A gallery circles inside the glass, halfway up.

  band(K, THREE, X, cz, 60, 64, 0, TAU, Y + 24, Y + 24.7, { color: 0xb0aa9c }, 48); band(K, THREE, X, cz, 64.1, 64.4, 0, TAU, Y + 24.1, Y + 24.5, { color: WARM, glow: 2.2, kind: 6 }, 48);
  ring(12, a => K.bar(new V(X + Math.cos(a) * 62, Y + 5, cz + Math.sin(a) * 62), new V(X + Math.cos(a) * 62, Y + 24, cz + Math.sin(a) * 62), .35, { color: 0xb0aa9c }));

  // ---------- wings ----------

  // A vault runs along the rim to each side and ends in a round glasshouse: a winter garden west, a pool hall east.

  for (const e of [-1, 1]) {
    const path = u => { const s = e * lerp(86, 206, u), p = on(rho0, s), a = s / rho0; return { x: p.x, z: p.z, nx: Math.sin(a), nz: -Math.cos(a) }; };
    vault(K, glass, path, 120, 17, 19, Y - .4, { tint: WARM, k: .9 });
    const q = on(rho0, e * 238), qy = at(q.x, q.z);
    K.glass(q.x, q.z, 36, { h: .7, ribs: 16, tint: e > 0 ? 0x7fe8ff : 0xffb0a0, glow: 1.5, ribGlow: .5 });
    K.pool(q.x, q.z, 60, 1.3, e > 0 ? [.55, .95, 1] : [1, .75, .6]);
    band(K, THREE, rim.x, rim.z, rho0 - 16, rho0 + 16, -Math.PI / 2 + (e > 0 ? 84 : -208) / rho0, -Math.PI / 2 + (e > 0 ? 208 : -84) / rho0, Y - 1, Y + 1.1, { color: 0x4a5a36 }, 14);
    band(K, THREE, rim.x, rim.z, rho0 - 2.4, rho0 + 2.4, -Math.PI / 2 + (e > 0 ? 84 : -208) / rho0, -Math.PI / 2 + (e > 0 ? 208 : -84) / rho0, Y + .8, Y + 1.3, { color: 0xffe2b4, glow: .7 }, 14);
    for (let i = 0; i < 26; i++) { const p = on(rho0 + (i % 2 ? 1 : -1) * (6 + rnd() * 7), e * lerp(90, 202, (i + rnd()) / 26)); if (i % 3 === 0) G.palm(p.x, Y + 1, p.z, 9 + rnd() * 4); else if (i % 3 === 1) G.tree(p.x, Y + 1, p.z, 8 + rnd() * 3, [0xe88aa0, 0x6aa84a, 0xf2b8c0]); else G.fern(p.x, Y + 1, p.z, 3); }
    if (e > 0) { pond.disc(q.x, qy + 2.3, q.z, 25, { tint: 0x2cb4c0 }); K.drum(q.x, qy + 1, q.z, 26, 26, 1.2, { seg: 36, color: 0xa39b8a }); K.drum(q.x, qy - .4, q.z, 34, 34, 2, { seg: 36, color: 0xa39b8a }); K.drum(q.x, qy + 1, q.z, 5, 4.4, 5, { seg: 14, color: 0xb0aa9c }); G.palm(q.x, qy + 6, q.z, 12); }
    else { K.drum(q.x, qy - .4, q.z, 34, 34, 2, { seg: 36, color: 0x3d4a2a }); for (let i = 0; i < 22; i++) { const a = rnd() * TAU, r = 5 + rnd() * 24; if (i % 2) G.tree(q.x + Math.cos(a) * r, qy + 1.6, q.z + Math.sin(a) * r, 9 + rnd() * 5, [0xff9ab0, 0xffc4cc, 0xe8708c]); else G.bush(q.x + Math.cos(a) * r, qy + 1.6, q.z + Math.sin(a) * r, 2.6); } }
  }

  // ---------- room terraces ----------

  // Each tier is one deep floor of suites behind a deck. The decks carry lunar foliage and bubble pools.

  // Its front swells in bays, which shift by half a bay from tier to tier, and both ends round off.

  const HALF = [172, 156, 138, 116, 90, 60], BAY = 54, front = k => rim.z - (Z + 274) - 22 * k, top = k => Y + 4.5 - 7.6 * k;
  const edgeOf = (k, u) => { const s = HALF[k], e = Math.min(1, Math.max(0, (Math.abs(u) - s + 20) / 20)); return front(k) - 8.5 * Math.abs(Math.sin(Math.PI * (u / BAY + k / 2))) ** .8 * (1 - e) + 21 * (1 - Math.sqrt(1 - e * e)); };
  HALF.forEach((s, k) => {
    const F = front(k), T = top(k), n = Math.round(s * 2 / 6), edge = u => edgeOf(k, u);
    const strip = (d0, d1, y0, y1, o, from = -s, to = s, m = Math.round((to - from) / 4)) => {
      const pos = [], q = (i, r, y) => { const p = on(r, lerp(from, to, i / m), y); return [p.x, p.y, p.z]; }, quad = (a, b, c, d) => pos.push(...a, ...b, ...c, ...a, ...c, ...d);
      for (let i = 0; i < m; i++) { const f = [i, i + 1].map(v => edge(lerp(from, to, v / m))), b = d1 === null ? [F + 24.5, F + 24.5] : f.map(v => v + d1), a = f.map(v => v + d0); quad(q(i, a[0], y1), q(i + 1, a[1], y1), q(i + 1, b[1], y1), q(i, b[0], y1)); quad(q(i, a[0], y0), q(i + 1, a[1], y0), q(i + 1, a[1], y1), q(i, a[0], y1)); if (d1 !== null) quad(q(i + 1, b[1], y0), q(i, b[0], y0), q(i, b[0], y1), q(i + 1, b[1], y1)); else quad(q(i, b[0], y0), q(i + 1, b[1], y0), q(i + 1, a[1], y0), q(i, a[0], y0)); }
      K.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)), o);
    };
    strip(1.6, null, T - 7.6, T - .9, { color: 0x8f8779, glow: .09 });
    strip(-2.2, null, T - .9, T, { color: 0x8d8475, gloss: .2, glow: .1 });
    strip(-2.5, -2.25, T - .7, T - .25, { color: WARM, glow: 1.5 });
    strip(1.2, 1.5, T - 1.5, T - 1.2, { color: 0xffb468, glow: 1.3 });
    strip(-2.1, -2, T + .1, T + 1.2, { color: 0x9fd0ea, glow: .5, kind: 6, gloss: .8 });
    if (k) arc(K, F + 13, F + 13.6, s - 14, T + .1, T + .25, { color: 0xffb866, glow: 1, kind: 6 }, 30);

    // Life on the deck: breakfast for two, loungers, lamps and a parasol of thin foil now and then.

    for (let i = 0, m = Math.round(s / 7.5); i < m; i++) {
      const u = lerp(-s + 22, s - 22, (i + .5) / m), a = on(F + 9.5 + (i % 2) * 3, u, T), q = (dx, dz) => [a.x + dx, a.z + dz], put = i % 4;
      near.bar(a, a.clone().add(new V(0, 2.6, 0)), .08, { color: 0x6a665c }); near.drum(a.x, T + 2.6, a.z, .5, .3, .5, { seg: 8, color: WARM, glow: 2.6, kind: 6 });
      if (put < 2) { near.drum(q(2.6, 0)[0], T, a.z, .2, 1.1, .95, { seg: 10, color: 0xd9d2c2, glow: .12 }); near.drum(q(2.6, 0)[0], T + .95, a.z, .3, .3, .25, { seg: 6, color: 0xffb060, glow: 2 }); for (const e of [-1, 1]) { near.box(a.x + 2.6 + e * 1.8, T, a.z, .8, .6, .8, { color: 0x7a4a34 }); if ((i + e) % 3) figure(near, K, a.x + 2.6 + e * 1.8, T + .1, a.z, e * Math.PI / 2, { s: 1.15, color: [0xe8e2d4, 0xb04a5a, 0x3f6a9a, 0xd8a040][(i + e + 4) % 4], trim: 0xffe9b0, glow: .2 }); } }
      else { for (const e of [0, 2.4]) { near.box(a.x + 2 + e, T + .35, a.z, 1.1, .3, 3, { color: 0xc9bfa8 }); near.box(a.x + 2 + e, T + .5, a.z - 1.3, 1.1, .9, .3, { color: 0xc9bfa8 });
          if ((i + e) % 2 < 1.2) { const c = [0xb04a5a, 0x3f6a9a, 0xe8e2d4, 0xd8a040][i % 4]; near.box(a.x + 2 + e, T + .65, a.z - .3, .6, .3, .9, { color: c, glow: .2 }).box(a.x + 2 + e, T + .65, a.z + .7, .5, .22, 1.2, { color: 0xc09a7c, glow: .15 }).box(a.x + 2 + e, T + .8, a.z - 1, .32, .32, .32, { color: 0xc09a7c, glow: .15 }); } } if (put === 2) { near.bar(new V(a.x + 3.2, T, a.z), new V(a.x + 3.2, T + 4, a.z), .07); near.add(new THREE.ConeGeometry(2.8, 1.1, 10), { color: [0xe8b85a, 0xd8705a, 0x7fc0b0][k % 3], glow: .35, at: [a.x + 3.2, T + 4.2, a.z] }); } }
    }
    for (let i = 0; i < n; i++) {
      const u = -s + (i + .5) * 2 * s / n, m = (edge(u + .5) - edge(u - .5)), yaw = u / rho0 - Math.atan(m); if (Math.abs(m) > 2.2) continue;
const e0 = on(edge(u - s / n) + 1.4, u - s / n), e1 = on(edge(u + s / n) + 1.4, u + s / n);
      suites.pane(e0, e1, T - 7, T - 1.5, { tint: [0xffc890, 0xffb478, 0xffe0bc, 0xffa890][(i * 7 + k * 3) % 4], k: 1.15 });
      const f = on(edge(u + s / n) - .1, u + s / n, T - 7.6); K.box(f.x, f.y, f.z, .4, 6.8, 3.4, { yaw, color: 0xb9b3a6 });
    }
    for (let i = 0, m = Math.round(s / 11); i < m; i++) { const w = s / m * .7, u = lerp(-s + 16, s - 16, (i + .5) / m); strip(1, 5.4, T + .1, T + 1.1, { color: 0x4f5a44, gloss: 0 }, u - w, u + w, 4); for (let j = 0; j < 6; j++) { const v = u + (j / 5 - .5) * w * 1.7, p = on(edge(v) + 2 + rnd() * 2.6, v); N.lunar(p.x, T + 1, p.z, 2.4 + rnd() * 1.8); } }
    if (k % 2) for (const u of [-.62, .1, .7]) { const p = on(F + 9, u * s); K.glass(p.x, p.z, 7, { y: T - .1, h: .62, ribs: 8, rings: 1, collar: 1, tint: 0x7fe8ff, glow: 1.6 }); pond.disc(p.x, T + 1, p.z, 5.9, { tint: 0x38c8d0, k: 1.3 }); }
    else for (const u of [-.76, -.34, .04, .36, .8]) { const q = (a, v) => on(F + 8.4 + v * 3.6, u * s + (a - .5) * 9, T + .5); pond.sheet(8, 4, q, { tint: 0x4fd8e8, k: 1.3 }); for (const [a, b] of [[q(0, 0), q(1, 0)], [q(1, 0), q(1, 1)], [q(1, 1), q(0, 1)], [q(0, 1), q(0, 0)]]) { K.beam(a, b, .7, 1.1, { color: 0xb9b3a6, glow: .1 }); K.beam(a.clone().setY(T + 1.1), b.clone().setY(T + 1.1), .16, .12, { color: 0x9ff0ff, glow: 1.4 }); } const c = q(.3, .5); person(K, near, c.x, T - .3, c.z, rnd() * 6, 0xc09a7c); }
  });
  await K.rest();
  for (let i = -2; i <= 2; i++) { const p = on(front(5) - 8, i * 48); K.pool(p.x, p.z, 52, .2, [1, .76, .44]); }

  // The slope below: boulders left by the impact, silver shrubs in their lee, and a lamp-lit path down to the floor.

  for (let i = 0; i < 90; i++) {
    const u = lerp(-190, 190, rnd()), p = on(front(5) - 14 - rnd() * 95 - Math.max(0, Math.abs(u) - 60) * -.7, u), rho = Math.hypot(p.x - rim.x, p.z - rim.z), under = Math.abs(u) < 130 && rho > front(5) - (Math.abs(u) < HOUSE.half + 6 ? 90 : 16), w = 1.4 + rnd() ** 3 * 8, g = new THREE.IcosahedronGeometry(w, 1), v = g.attributes.position;
    for (let k = 0; k < v.count; k++) { const d = .78 + .4 * Math.abs(Math.sin(v.getX(k) * 2.1 / w + v.getY(k) * 3.3 / w + v.getZ(k) * 2.7 / w + i)); v.setXYZ(k, v.getX(k) * d, v.getY(k) * d * .7, v.getZ(k) * d); }
    g.computeVertexNormals(); if (!under) K.add(g, { color: K.HUE.soil, kind: 10, at: [p.x, at(p.x, p.z) + w * .15, p.z] });
    if (i % 2 && !under) for (let k = 0; k < 3; k++) { const x = p.x + (k - 1) * 2.4, z = p.z + w * .8 + 1 + rnd(); N.lunar(x, at(x, z), z, 1.8 + rnd() * 2.4); }
  }
  { const way = i => { const p = on(front(5) - 24 - i * 4, 20 * Math.sin(i * .62) + lerp(46, 100, Math.min(1, i / 4))); return new V(p.x, at(p.x, p.z) + .25, p.z); };
    await K.rest();
    for (let i = 0; i < 24; i++) { K.beam(way(i), way(i + 1), 2.6, .5, { color: 0x8b8375 }); const p = way(i), q = way(i + 1), e = i % 2 ? 1 : -1, x = p.x - (q.z - p.z) * .4 * e, z = p.z + (q.x - p.x) * .4 * e; near.bar(new V(x, p.y - .5, z), new V(x, p.y + 1.6, z), .1, { color: 0x6a665c }); K.beacon(new V(x, p.y + 1.8, z), 0xffc27a, { size: .55 }); if (i % 3 === 0) K.pool(x, z, 15, .7, [1, .76, .44]); } }

  // The glass pier: a round bar at its end, over the drop.

  { const T = top(5) - .6, a = on(front(5) + 4, 0, T), b = on(front(5) - 58, 0, T), foot = on(front(5) - 14, 0); foot.y = at(foot.x, foot.z) - 2;
    K.beam(a, b, 7, 1.4, { color: 0xa9a598, gloss: .4 }); for (const e of [-1, 1]) { K.beam(a.clone().add(new V(e * 3.7, .2, 0)), b.clone().add(new V(e * 3.7, .2, 0)), .3, .5, { color: WARM, glow: 2, kind: 6 }); K.beam(foot.clone().add(new V(e * 21, 0, 0)), b.clone().add(new V(e * 3, -1, -6)), 1.6, 2.4, { color: 0xaab0ae, gloss: .4 }); }
    K.drum(b.x, T - 5, b.z, 5, 15.4, 5.6, { seg: 28, color: 0xa9a598, gloss: .4 }); K.drum(b.x, T - 2.2, b.z, 13.6, 15.7, .5, { seg: 28, open: true, color: WARM, glow: 2, kind: 6 });
    K.glass(b.x, b.z, 15, { y: T + .5, h: .55, ribs: 12, rings: 1, collar: 1, tint: WARM, glow: 1.8 }); K.drum(b.x, T + .6, b.z, 4.4, 4.4, 1.5, { seg: 18, color: 0xffb060, glow: 1.4, kind: 6 });
    ring(8, t => figure(near, K, b.x + Math.cos(t) * 8, T + .7, b.z + Math.sin(t) * 8, rnd() * TAU, { color: [0x1d2430, 0xf0e6d6][rnd() < .5 ? 0 : 1], trim: WARM })); }

  // ---------- arboretum ----------

  // One part, built round its own center, so all of it bobs and turns together.

  const D = 58, DEEP = 25, CROWN = LEVEL - DEEP - 3, sky = panes(K), A = garden(K), white = { color: 0x8f8e88, kind: 6, glow: .45, gloss: .5 };
  const bowl = (a, v, g = 0) => { const b = v * Math.PI / 2; return new V(Math.cos(a) * Math.cos(b) * (D + g), -.5 - Math.sin(b) * (DEEP + g), Math.sin(a) * Math.cos(b) * (D + g)); }, vaulted = (a, v, g = 0) => { const b = v * Math.PI / 2; return new V(Math.cos(a) * Math.cos(b) * (D + g), 3 + Math.sin(b) * (D * .58 + g), Math.sin(a) * Math.cos(b) * (D + g)); };
  const air = new THREE.Group(); air.position.set(X, LEVEL, cz); K.group.add(air);
  sky.grid(48, 8, (u, v) => bowl(u * TAU, v * .92), GREEN, 1.6); sky.grid(48, 10, (u, v) => vaulted(u * TAU, v), GREEN, 1.3);
  air.add(sky.mesh(), K.part(S => {
    const lace = (n, m, f, w) => { for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) S.beam(f(i / n * TAU, j / m), f(i / n * TAU, (j + 1) / m), w, w * 1.6, white); };
    lace(24, 7, (a, v) => bowl(a, v * .92), .5); lace(24, 8, (a, v) => vaulted(a, v * .97), .45);
    for (const f of [a => bowl(a, .3), a => bowl(a, .6), a => vaulted(a, .28), a => vaulted(a, .58)]) for (let i = 0; i < 48; i++) S.beam(f(i / 48 * TAU), f((i + 1) / 48 * TAU), .4, .5, white);
    band(S, THREE, 0, 0, D - .8, D + .8, 0, TAU, -.6, 3, WHITE, 60);
    S.drum(0, -DEEP - 3.5, 0, 5, 9, 4.5, { seg: 20, color: 0x8f8e88, gloss: .6 }); S.drum(0, -DEEP - .9, 0, 9.3, 9.3, .7, { seg: 20, open: true, color: GREEN, glow: 2.4, kind: 6 }); S.drum(0, -DEEP - 4, 0, 3.6, 3.6, .6, { seg: 20, color: 0xd8fbff, glow: 2 });

    // Beds stand on a clear floor. Their undersides glow, and roots hang into the bowl.

    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; band(S, THREE, 0, 0, 14, 34, a + .1, a + TAU / 6 - .1, .4, 2.4, { color: 0x3f5a26 }, 8); band(S, THREE, 0, 0, 15, 33, a + .13, a + TAU / 6 - .13, -.4, .2, { color: 0xdcf2a0, glow: .8, kind: 6 }, 8); }
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; band(S, THREE, 0, 0, 38, 55, a + .05, a + TAU / 9 - .05, .4, 2.2, { color: 0x35501f }, 6); band(S, THREE, 0, 0, 39, 54, a + .07, a + TAU / 9 - .07, -.4, .2, { color: 0xcdeb90, glow: .6, kind: 6 }, 6); }
    for (let i = 0; i < 40; i++) { const a = rnd() * TAU, r = i < 16 ? 18 + rnd() * 13 : 41 + rnd() * 10, x = Math.cos(a) * r, z = Math.sin(a) * r, h = Math.min(26, .82 * D * .58 * Math.sqrt(1 - (r / D) ** 2)); if (i % 4) A.tree(x, 2, z, h * (.65 + rnd() * .3), [0x5fae3e, 0x8fd05a, 0xb8dc6a, 0xf0a8b8]); else A.palm(x, 2, z, h * .85); }
    for (let i = 0; i < 70; i++) { const a = rnd() * TAU, r = rnd() < .4 ? 16 + rnd() * 16 : 40 + rnd() * 13; (i % 3 ? A.bush : A.fern)(Math.cos(a) * r, 2, Math.sin(a) * r, 1.8 + rnd() * 1.6); }
    for (let i = 0; i < 60; i++) { const a = rnd() * TAU, r = 16 + rnd() * 34, l = (3 + rnd() * 9) * (1 - r / 64); A.stem(Math.cos(a) * r, -.4, Math.sin(a) * r, Math.cos(a) * (r - 2), -.4 - l * 1.4, Math.sin(a) * (r - 2), .22, 0x9fbf6a); }
    ring(14, a => { S.box(Math.cos(a) * 36, 0, Math.sin(a) * 36, .3, 3, .3, { color: 0x6a665c }); S.drum(Math.cos(a) * 36, 3, Math.sin(a) * 36, .5, .3, .5, { seg: 8, color: WARM, glow: 2.6, kind: 6 }); if (rnd() < .7) figure(S, K, Math.cos(a + .1) * 36, .3, Math.sin(a + .1) * 36, rnd() * TAU, { s: 1.2, color: [0xe8e2d4, 0xb04a5a, 0x3f6a9a][Math.floor(rnd() * 3)], glow: .2 }); });
    S.add(ico(2.4, 2), { color: 0xfff0c0, glow: 5, at: [0, 31, 0] });

    // A promenade ring rides outside the bowl, with a rail and field plates on its underside.

    band(S, THREE, 0, 0, D + 5, D + 8, 0, TAU, .3, 1.9, { color: 0x8f8e88, gloss: .5 }, 60); band(S, THREE, 0, 0, D + 8.1, D + 8.4, 0, TAU, .7, 1.5, { color: GREEN, glow: 2.6, kind: 6 }, 60); band(S, THREE, 0, 0, D + 7.8, D + 7.9, 0, TAU, 1.9, 3.1, { color: 0x9fd0ea, glow: .4, kind: 6 }, 60);
    ring(24, a => { const c = Math.cos(a), s = Math.sin(a); S.beam(new V(c * D, 1.2, s * D), new V(c * (D + 5.5), 1.1, s * (D + 5.5)), .7, .6, white); S.drum(c * (D + 6.5), -.4, s * (D + 6.5), 1.2, 1.6, .7, { seg: 8, color: GREEN, glow: 1.6, kind: 6 }); });
    A.into(S);
  }));

  await K.rest();

  // Three needles reach for the ring and stop short of it. The field between them pulses.

  ring(3, a => {
    const c = Math.cos(a), s = Math.sin(a), q = (r, y) => new V(X + c * r, y, cz + s * r), g = at(X + c * 104, cz + s * 104), steps = 9, knee = u => q(104 + 14 * Math.sin(Math.PI * u) - 22 * u * u, lerp(g - 1, LEVEL + 14, u));
    for (let i = 0; i < steps; i++) { const w = lerp(3.4, 1, i / steps); K.beam(knee(i / steps), knee((i + 1) / steps), w * 1.7, w, { color: 0x8f8e88, gloss: .5 }); }
    for (const u of [.25, .5, .75]) { const p = knee(u); K.drum(p.x, p.y, p.z, 3.4 - u * 1.8, 3.4 - u * 1.8, .7, { seg: 12, color: GREEN, glow: 1.8, kind: 6 }); }
    K.beam(knee(.9), q(D + 19, LEVEL + 1), 1.2, 1.2, { color: 0x8f8e88 }); K.bar(q(D + 20, LEVEL + 1.1), q(D + 17.5, LEVEL + 1.1), 2.6, { r1: 3.6, color: 0xeaffd8, glow: 3, kind: 6, seg: 14, open: false });
    K.drum(X + c * 104, g - 1, cz + s * 104, 8, 6, 3, { seg: 16, ...WHITE }); K.beacon(knee(1).add(new V(0, 1, 0)), HUE.white, { size: 1.6, mode: 'pulse', rate: .25, phase: a });
    for (let k = 0; k < 4; k++) field.grid(16, 2, (u, v) => { const r = 3 + k * 1.6 + v * .9, b = u * TAU; return q(D + 17 - k * 2.2, LEVEL + 1.1 + Math.sin(b) * r).add(new V(-s * Math.cos(b) * r, 0, c * Math.cos(b) * r)); }, 0x9dff9a, (u, v) => (1 - .18 * k) * (v === .5 ? 1.3 : 0), { beat: [k * .22 + a, .5, .9] });
  }, Math.PI / 2 + Math.PI / 3);
  for (let k = 0; k < 3; k++) field.grid(60, 2, (u, v) => new V(X + Math.cos(u * TAU) * (D + 6 + v * 7), LEVEL - 5 - k * 6, cz + Math.sin(u * TAU) * (D + 6 + v * 7)), 0x7dff9a, (u, v) => v === .5 ? .5 - k * .14 : 0, { beat: [k * .25, .25, .8] });

  // The arboretum's light falls on the conservatory's roof.

  field.grid(48, 8, (u, v) => { const r = v * 62, b = u * TAU; return new V(X + Math.cos(b) * r, Y + 5 + R * .62 * Math.sqrt(1 - (r / R) ** 2), cz + Math.sin(b) * r); }, 0x9dff8a, (u, v) => .13 * (1 - v) ** 1.3, { beat: [0, 1 / 14, .3] });

  // ---------- stem ----------

  // The stem ends in a lit mouth. Above it there is only a column of light up to the bowl.

  const FOOT = Y + 2.4, MOUTH = CROWN - 17;
  glass.grid(20, 6, (u, v) => new V(X + Math.cos(u * TAU) * 3.6, lerp(FOOT, MOUTH, v), cz + Math.sin(u * TAU) * 3.6), 0x8fe8ff, 1.4);
  for (let i = 0; i < 4; i++) { const a = i / 4 * TAU, x = X + Math.cos(a) * 3.7, z = cz + Math.sin(a) * 3.7; K.bar(new V(x, FOOT, z), new V(x, MOUTH, z), .22, { color: 0x8f8e88, kind: 6, glow: .5 }); }
  for (let y = FOOT + 10; y < MOUTH - 4; y += 11) K.drum(X, y, cz, 4, 4, .5, { seg: 20, open: true, color: 0xd8fbff, glow: 1.4, kind: 6 });
  K.drum(X, MOUTH - 1.5, cz, 4.2, 8, 2, { seg: 24, open: true, color: 0x8f8e88, gloss: .6 }); K.drum(X, MOUTH + .4, cz, 8.1, 8.1, .5, { seg: 24, open: true, color: 0xd8fbff, glow: 2.4 });
  field.grid(24, 4, (u, v) => new V(X + Math.cos(u * TAU) * lerp(8, 4, v), lerp(MOUTH, CROWN + 1, v), cz + Math.sin(u * TAU) * lerp(8, 4, v)), 0x8fe8ff, (u, v) => .34 - .12 * v, { soft: 1, beat: [0, .4, .25] });

  // Water drops through the gap and the stem at the Moon's pace, and a lift car climbs beside it.

  const DROPS = 54, fall = Math.sqrt(2 * (CROWN - FOOT) / 1.62), m4 = new THREE.Matrix4(), drops = K.copies(S => S.add(ico(1, 1), { color: 0x9fe8ff, glow: 1.5, gloss: .9 }), Array.from({ length: DROPS }, () => new THREE.Matrix4()), { moving: true });
  const beads = Array.from({ length: DROPS }, (_, i) => ({ u: (Math.floor(i / 3) + rnd() * .5) / (DROPS / 3), a: rnd() * TAU, r: rnd() * 2, s: .35 + rnd() * .75 }));

  // Mist rises where they land, with a faint bow in it. Petals drift down under the glass, and butterflies wander between the beds.

  const spray = embers(K, Array.from({ length: 70 }, (_, i) => { const a = rnd() * TAU, v = .4 + rnd() * 1.6; return { p: new V(X + Math.cos(a) * 2, FOOT + .5, cz + Math.sin(a) * 2), v: [Math.cos(a) * v, 1.6 + rnd() * 2.6, Math.sin(a) * v], period: 5, phase: i / 70 * 5, life: 4.6, size: i % 3 ? 3.4 : .4, rgb: i % 3 ? [.05, .085, .09] : [.8, 1.5, 1.7] }; }));
  [0xff5a5a, 0xffb04a, 0xf4f07a, 0x6adf7a, 0x5aa8ff, 0xb07aff].forEach((c, i) => field.grid(28, 1, (u, v) => { const b = Math.PI * u, r = 15.6 - i * .55 - v * .55; return new V(X + Math.cos(b) * r, FOOT + .4 + Math.sin(b) * r, cz + 7); }, c, u => .16 * Math.sin(Math.PI * u) ** .6, { beat: [0, .07, .5] }));
  const FLY = 90, wing = K.copies(S => { for (const e of [-1, 1]) S.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -.5, e * 1.1, .15, -.75, e * .9, .1, .55, 0, 0, -.5, e * .9, .1, .55, 0, 0, .5], 3)), { color: 0xffffff, glow: .85 }); }, Array.from({ length: FLY }, () => new THREE.Matrix4()), { moving: true }), hues = [0xffb0c8, 0xffd0dc, 0xffe8b0, 0x8ac8ff, 0xffa040, 0xc8a0ff];
  const flies = Array.from({ length: FLY }, (_, i) => { wing.setColorAt(i, new THREE.Color(hues[i % 6])); return { a: rnd() * TAU, r: 14 + rnd() * 58, h: rnd(), v: .5 + rnd(), petal: i % 6 < 3 }; }), e3 = new THREE.Euler(), q3 = new THREE.Quaternion(), v3 = new V(), s3 = new V();
  const flutter = t => { flies.forEach((f, i) => { const roof = R * .62 * Math.sqrt(1 - (f.r / R) ** 2) - 6, a = f.a + (f.petal ? .1 * Math.sin(t * .3 + i) : t * .05 * f.v + .3 * Math.sin(t * .7 + i)), y = f.petal ? roof * (1 - (t * .03 * f.v + f.h) % 1) : 6 + (roof - 12) * .5 * f.h + 1.6 * Math.sin(t * 1.3 * f.v + i), k = f.petal ? .42 : .6; q3.setFromEuler(f.petal ? e3.set(t * .7 * f.v + i, t * .4, t * .5 + i) : e3.set(.2, -a, Math.sin(t * 11 + i) * .25)); wing.setMatrixAt(i, m4.compose(v3.set(X + Math.cos(a) * f.r, Y + 3 + y, cz + Math.sin(a) * f.r), q3, s3.set(k * (f.petal ? .6 : .55 + .45 * Math.abs(Math.sin(t * 9 * f.v + i))), k, k))); }); wing.instanceMatrix.needsUpdate = true; };
  const car = K.part(S => { S.drum(0, 0, 0, 1.5, 1.5, 3.4, { seg: 12, color: 0xffe2b0, glow: 1.8, kind: 6 }); S.drum(0, 3.4, 0, 1.7, 1.2, .6, { seg: 12, color: 0x8f8e88 }); });

  // ---------- arrival side ----------

  // The halt stands north. A glazed walk runs through a round hall to the lobby, between parterres of lunar foliage in
  // arcs.

  const HZ = Z - 112;
  halt(K, X, Z - 322, Math.PI);
  K.tube([[X, Z - 298], [X, HZ - 16]], 3.4, { windows: true, nodes: false, bandColor: WARM });
  K.tube([[X, HZ + 16], [X, cz - R - 20]], 3.4, { windows: true, nodes: false, bandColor: WARM });
  K.glass(X, HZ, 19, { h: .62, tint: WARM, glow: 2.4, ribs: 12, rings: 1, ribGlow: .7 }); K.drum(X, Y - .3, HZ, 18, 18, 2, { seg: 28, color: 0xcfc6b0, glow: .1 }); G.palm(X, Y + 1.8, HZ, 9); ring(6, a => G.bush(X + Math.cos(a) * 11, Y + 1.8, HZ + Math.sin(a) * 11, 2.6)); K.pool(X, HZ, 44, 1.1);
  K.lock(X, cz - R - 12, Math.PI, { s: 1.7 });
  for (const e of [-1, 1]) K.beam(new V(X + e * 16, Y - 1, cz - R - 18), new V(X + e * 13, Y + 17, cz - R - 18), 1.4, 1.4, { color: 0x8f8e88 });
  band(K, THREE, X, cz, R + 10, R + 26, -Math.PI / 2 - .3, -Math.PI / 2 + .3, Y + 17, Y + 18.2, { color: 0x8f8e88, gloss: .4 }, 12); band(K, THREE, X, cz, R + 26.1, R + 26.4, -Math.PI / 2 - .3, -Math.PI / 2 + .3, Y + 17.3, Y + 17.9, { color: WARM, glow: 2.2, kind: 6 }, 12);
  K.letters('TYCHO', { at: new V(X, Y + 22.4, cz - R - 25), yaw: Math.PI, size: 6.5, mode: 'lit', color: 0xfff0d0 });
  K.letters('TYCHO', { at: on(front(0) - 1, 0, top(0) + 4.4), yaw: 0, size: 4.4, mode: 'lit', color: 0xfff0d0 });
  for (const [r0, r1] of [[106, 114], [122, 128], [138, 150], [160, 165]]) for (const e of [-1, 1]) {
    const a0 = -Math.PI / 2 + (e > 0 ? .14 : -1.02), a1 = a0 + .88, g = Y + .3;
    band(K, THREE, X, cz, r0, r1, a0, a1, g - 2, g + 1, { color: 0xb9b3a6, kind: 2 }, 12); band(K, THREE, X, cz, r0 - .3, r0 - .1, a0, a1, g + .3, g + .6, { color: 0xffb0a0, glow: 1.6, kind: 6 }, 12);
    for (let i = 0; i < (r1 - r0) * 2.3; i++) { const a = lerp(a0 + .02, a1 - .02, rnd()), r = lerp(r0 + 1, r1 - 1, rnd()); N.lunar(X + Math.cos(a) * r, g + 1, cz + Math.sin(a) * r, 3 + rnd() * 3.4); }
  }
  for (const e of [-1, 1]) K.pool(X + e * 90, cz - 105, 80, .9, [1, .66, .58]);
  for (let i = 0; i < 4; i++) for (const e of [-1, 1]) { const z = HZ + 28 + i * 27, x = X + e * 15; K.bar(P(x, 0, z), P(x, 5, z), .18, { color: HUE.iron }); K.beacon(P(x, 5.4, z), 0xffd9a0, { size: .7 }); if (i % 2) K.pool(x, z, 26, .8); for (let j = 0; j < 3; j++) { const px = x + e * (4 + j * 4), pz = z + 8 + rnd() * 14; N.lunar(px, at(px, pz), pz, 2.4 + rnd() * 3); } }

  await K.rest();

  // Stray shrubs run on along the foot of the glass.

  for (let i = 0; i < 90; i++) { const e = rnd() < .5 ? -1 : 1, p = on(rho0 + (rnd() < .5 ? 22 + rnd() * 14 : -24 - rnd() * 8), e * lerp(70, 220, rnd())); N.lunar(p.x, at(p.x, p.z), p.z, 1.8 + rnd() * 3.4); }

  // Pads and parked hoppers.

  for (const [x, z, r, light] of [[X - 128, Z - 40, 24, 'emerald'], [X + 128, Z - 46, 24, 'emerald'], [X + 196, Z + 14, 15, 'white']]) { const T = K.pad(x, z, r, { light, mark: 'h' }); K.pool(x, z, r * 1.8, 1, [.85, 1, .85]); if (x > X) hopper(K, K, x, T + .25, z, 1.2 + r * .1, { s: r / 16, color: 0xf4f1e8, trim: WARM }); }
  for (const e of [-1, 1]) K.tube([[X + e * 104, Z - 32], [X + e * 66, Z + 66], [X + e * 60, cz - 66]], 2.4, { windows: true, bandColor: WARM });

  await K.rest();
  const house = lowerHouse(K, { on, rho0, halves: HALF, front, top, edge: edgeOf, glass, suites, G, N, WARM });

  G.into(K); N.into(K, { glow: .6, gloss: .2 });
  await K.rest();
  glass.mesh(); suites.mesh(); field.mesh(); pond.mesh();

  // Clone waiters walk the decks and guests stroll the pool's rim.

  const walks = [];
  for (let k = 1; k < 6; k++) for (const e of [-1, 1]) walks.push({ at: [.08, .3, .55, .78].map(u => on(front(k) + 16, e * u * HALF[k], top(k))), v: 1.6, phase: k * .37 + e * .2, color: 0xe9e6de });
  const guests = [];
  for (let k = 0; k < 6; k++) guests.push({ at: Array.from({ length: 7 }, (_, i) => new V(X + Math.cos(k + i * .28) * 33.5, Y + 1.1, cz + Math.sin(k + i * .28) * 33.5)), v: 1, phase: k * .31, color: [0xb04a5a, 0x3f6a9a, 0xd8a040][k % 3] });
  const waiters = strollers(K, walks, { s: 1.2, arms: 1, extra: S => { S.box(0, 1.62, .78, .9, .06, .6, { color: 0xd8dcdc, gloss: .9, glow: .2 }).box(-.2, 1.68, .75, .14, .3, .14, { color: 0xffc070, glow: 1.4 }).box(.18, 1.68, .8, .2, .16, .2, { color: 0xffffff, glow: .5 }); } }), stroll = strollers(K, guests, { s: 1.2 }), people = (t, d) => { waiters(t, d); stroll(t, d); };
  return {
    update(t, dt, cam, d) {
      const lift = 1.8 * Math.sin(t * TAU / 14), HEAD = CROWN + lift;
      air.position.y = LEVEL + lift; air.rotation.y = t * .012;
      people(t, d); house.update(t, d);
      const on = d < 3500; drops.visible = car.visible = on; if (!on) spray.visible = wing.visible = false;
      if (!on) return;
      beads.forEach((b, i) => { const u = (t / fall + b.u) % 1, w = b.s * (1.25 - .4 * u), r = b.r * (.4 + .6 * u); drops.setMatrixAt(i, m4.makeScale(w, b.s * (1.2 + 1.8 * u), w).setPosition(X + Math.cos(b.a) * r, HEAD - (HEAD - FOOT) * u * u, cz + Math.sin(b.a) * r)); });
      spray.visible = wing.visible = d < 1500; if (wing.visible) flutter(t);
      drops.instanceMatrix.needsUpdate = true;
      const k = (t % 70) / 35, u = THREE.MathUtils.smootherstep(k > 1 ? 2 - k : k, .06, .94);
      car.position.set(X + 5.8, lerp(FOOT, HEAD - 4, u), cz);
    },
  };
}
