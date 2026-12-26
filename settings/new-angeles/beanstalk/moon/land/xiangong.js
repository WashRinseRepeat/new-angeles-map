// Xiangong City Ruins: China's lunar colony, crushed in the War. A cage of bare dome ribs stands over a broken city.
// Its tall tower snapped, and the upper half lies across the dome wall. The plan, the shapes, the Chinese name
// on the signs and the jade rabbit are INVENTED.

import { SITES } from '../layout.js';

export const site = { ...SITES.xiangong, accent: 0xd99a7a };

// ---------- wreckage ----------

// Parts of the three War sites (this file, leonovsk.js, beachhead.js), on top of the kit. Angles run from east toward
// south, in radians. mid and close are the distances in m from the site's center within which its two detail layers show.

export const WAR = { crete: 0xa49d90, inner: 0x54514d, torn: 0xc9c6be, frost: 0xc6dbe8, rust: 0x6b4a38, steel: 0x4a4847, soil: 0x857f76 };

export function war(K, { mid = 1700, close = 800 } = {}) {
  const { THREE, V, P, at, rnd, lerp, TAU } = K, _c = new THREE.Color(), near = K.near(mid), fine = K.near(close);
  const span = (a, b) => lerp(a, b, rnd()), pick = l => l[Math.floor(rnd() * l.length)], wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), step = THREE.MathUtils.smoothstep;
  const SOIL_TONE = [1.2, .5], quad = (l, a, b, c, d) => l.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, a.x, a.y, a.z, c.x, c.y, c.z, d.x, d.y, d.z);
  const soup = (l, o, S = K, n) => { if (!l.length) return; const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(l, 3)); if (n) g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); S.add(g, o); };
  const noise = (a, k) => .5 * Math.sin(a * 3 + k) + .3 * Math.sin(a * 7 + k * 2.1) + .2 * Math.sin(a * 13 + k * 3.7);
  const bumps = (x, z) => .5 * Math.sin(x * .31 + 1.3 * Math.sin(z * .17)) + .5 * Math.sin(z * .37 + 1.7 * Math.sin(x * .23));

  // A frame of its own: shapes built round a local origin, then turned and moved. rx, ry, rz tilt it, ry clockwise.
  // to(S) is the same frame on another layer.

  function local(x, y, z, { ry = 0, rx = 0, rz = 0, s = 1, S = K } = {}) {
    return frame(new THREE.Matrix4().compose(new V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, -ry, rz, 'YXZ')), new V(s, s, s)), S, s);
  }
  function frame(M, S = K, s = 1) {
    const add = (g, o) => { S.add(g.applyMatrix4(M), o); return F; };
    const F = {
      M, add, S, to: T => frame(M, T, s), pt: (a, b, c) => new V(a, b, c).applyMatrix4(M),
      sub: (a, b, c, { ry = 0, rx = 0, rz = 0 } = {}) => frame(M.clone().multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, -ry, rz, 'YXZ')).setPosition(a, b, c)), S, s),
      box: (a, b, c, w, h, d, o) => add(new THREE.BoxGeometry(w, h, d).translate(a, b + h / 2, c), o),
      drum: (a, b, c, r0, r1, h, o = {}) => add(new THREE.CylinderGeometry(r1, r0, h, o.seg ?? 12, 1, !!o.open).translate(a, b + h / 2, c), o),
      ball: (a, b, c, r, o = {}, sx = 1, sy = 1, sz = 1) => add(new THREE.SphereGeometry(r, o.seg ?? 10, 7).scale(sx, sy, sz).translate(a, b, c), o),
      bar: (p, q, r, o = {}) => { S.bar(new V(...p).applyMatrix4(M), new V(...q).applyMatrix4(M), r * s, o.r1 ? { ...o, r1: o.r1 * s } : o); return F; },
      wheel: (a, b, c, r, w, o) => add(new THREE.CylinderGeometry(r, r, w, 12).rotateZ(Math.PI / 2).translate(a, b, c), o),
    };
    return F;
  }

  // A plate bent along its depth, d long.

  const curl = (w, d, t, bend) => { const g = new THREE.BoxGeometry(w, t, d, 1, 1, 4), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + bend * (p.getZ(i) / d * 2) ** 2); g.computeVertexNormals(); return g; };

  // A sector of a ring: floors, kerbs and partitions of round buildings.

  function wedge(S, x, z, r0, r1, a0, a1, y0, y1, o) {
    const q = (r, a, y) => new V(x + Math.cos(a) * r, y, z + Math.sin(a) * r), l = [], [A, B, C, D] = [q(r0, a0, y1), q(r1, a0, y1), q(r1, a1, y1), q(r0, a1, y1)], [a, b, c, d] = [q(r0, a0, y0), q(r1, a0, y0), q(r1, a1, y0), q(r0, a1, y0)];
    quad(l, A, D, C, B); quad(l, a, b, c, d); quad(l, a, d, D, A); quad(l, c, b, B, C); quad(l, b, a, A, B); quad(l, d, c, C, D);
    soup(l, o, S);
  }

  // ---------- broken domes ----------

  // A great dome's cell as it was built: small ribbed panes in a lattice of mullions. Panes near a torn edge are gone or
  // scorched, some are blown to a ring of splinters you see through, and bars there bend outward.

  let ps = 11; const prn = () => { ps = (ps * 16807) % 2147483647; return ps / 2147483647; };
  const TONES = [[0x84938c, 2], [0x707e77, 2], [0x555a56, 5], [0x2c2a28, 5]], lots = TONES.map(() => ({ o: [], n: [] })), shards = [];
  function paned(c, open, skin, core) {
    const U = 4, W = 3, on = (s, t, off = 0) => skin(lerp(lerp(c[0][0], c[1][0], s), lerp(c[3][0], c[2][0], s), t), lerp(lerp(c[0][1], c[1][1], s), lerp(c[3][1], c[2][1], s), t), off);
    const edge = (s, t) => Math.min(open[0] ? t : 9, open[1] ? 1 - s : 9, open[2] ? 1 - t : 9, open[3] ? s : 9), here = Array.from({ length: U }, () => []);
    for (let i = 0; i < U; i++) for (let j = 0; j < W; j++) {
      const e = edge((i + .5) / U, (j + .5) / W), q = prn(), kind = here[i][j] = e < .2 ? q < .34 ? 0 : q < .72 ? 2 : 1 : q < .1 ? 0 : q < .36 ? 2 : 1;
      if (!kind) continue;
      const s0 = (i + .03) / U, s1 = (i + .97) / U, t0 = (j + .04) / W, t1 = (j + .96) / W, lot = lots[e < .2 ? prn() < .55 ? 3 : 2 : prn() * 2.6 | 0];
      const put = (list, a, b, d, l) => { const N = b.clone().sub(a).cross(d.clone().sub(a)).normalize(); if (N.dot(a.clone().sub(core)) < 0) { N.negate(); [b, d] = [d, b]; } list.push(a.x, a.y, a.z, b.x, b.y, b.z, d.x, d.y, d.z); if (l) for (let k = 0; k < 3; k++) l.push(N.x, N.y, N.z); };
      if (kind === 1) {

        // A whole pane sags a little and is ribbed down its height.

        const dip = -.5 * prn(), n = 5; for (let k = 0; k < n; k++) { const a = lerp(s0, s1, k / n), b = lerp(s0, s1, (k + 1) / n), h0 = k % 2 ? dip : dip - .7, h1 = k % 2 ? dip - .7 : dip, A = on(a, t0, h0), B = on(b, t0, h1), C = on(b, t1, h1), D = on(a, t1, h0); put(lot.o, A, B, C, lot.n); put(lot.o, A, C, D, lot.n); }
        if (prn() < .4) { let a = lerp(s0, s1, prn()), b = t0; for (let k = 0; k < 4; k++) { const a1 = Math.min(s1, Math.max(s0, a + (prn() - .5) * .12)), b1 = b + (t1 - t0) / 4, p = on(a, b, .12), q1 = on(a1, b1, .12), w = on(a + .012 * (4 - k) / 2, b, .12); put(shards, p, q1, w); a = a1; b = b1; } }
        if (prn() < .16) { const a = lerp(s0, s1, .3 + prn() * .4), b = lerp(t0, t1, .3 + prn() * .4); for (let k = 0; k < 7; k++) { const g = k / 7 * TAU, g1 = (k + 1) / 7 * TAU, z0 = .022 + prn() * .02; put(shards, on(a, b, .14), on(a + Math.cos(g) * z0, b + Math.sin(g) * z0 * 1.6, .14), on(a + Math.cos(g1) * z0, b + Math.sin(g1) * z0 * 1.6, .14)); } }
      } else {
        const rim = [], n = 5; for (const [a, b, g, h] of [[s0, t0, s1, t0], [s1, t0, s1, t1], [s1, t1, s0, t1], [s0, t1, s0, t0]]) for (let k = 0; k < n; k++) rim.push([lerp(a, g, k / n), lerp(b, h, k / n)]);
        rim.forEach(([a, b], k) => { if (prn() < .22) return; const [g, h] = rim[(k + 1) % rim.length], m = .12 + prn() ** 2 * .75, x1 = lerp((a + g) / 2, (s0 + s1) / 2, m) , y1 = lerp((b + h) / 2, (t0 + t1) / 2, m); put(lot.o, on(a, b, -.2), on(g, h, -.2), on(x1, y1, -.2 - prn()), lot.n); });
      }
    }

    // The mullions: a bar on every pane's edge that has a pane beside it, and stumps where the last one went.

    const bar = (S, a, b, bend, w) => { const m = on((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, .5 + bend), A = on(...a, .5), B = on(...b, .5); if (bend < .2) S.beam(A, B, w, w * 1.5, { color: 0x8d8f88, kind: 2, gloss: .4 }); else { S.beam(A, m, w, w * 1.5, { color: 0x5b524a, gloss: .3 }); if (prn() < .6) S.beam(m, B, w, w * 1.5, { color: 0x5b524a, gloss: .3 }); } };
    for (let i = 0; i <= U; i++) for (let j = 0; j < W; j++) if (here[i]?.[j] || here[i - 1]?.[j] || prn() < .4) bar(i % 2 ? near : K, [i / U, j / W], [i / U, (j + 1) / W], edge(i / U, (j + .5) / W) < .15 ? prn() * 4 : 0, i % 2 ? .4 : .7);
    for (let i = 0; i < U; i++) for (let j = 0; j <= W; j++) if (here[i][j] || here[i][j - 1] || prn() < .4) bar(near, [i / U, j / W], [(i + 1) / U, j / W], edge((i + .5) / U, j / W) < .15 ? prn() * 4 : 0, .4);
  }
  const panesDone = () => { lots.forEach((l, k) => { soup(l.o, { color: TONES[k][0], kind: TONES[k][1], gloss: k < 2 ? .35 : .05 }, K, l.n); soup(l.o.flatMap((_, m) => m % 9 ? [] : [0, 1, 2, 6, 7, 8, 3, 4, 5].map(q => l.o[m + q])), { color: 0x3a423f, kind: 2, glow: .02 }, K, l.n.map(v => -v)); l.o.length = l.n.length = 0; }); soup(shards, { color: 0x141413 }, near); shards.length = 0; };

  // A grid of cells, of which kept(a, v) leaves some. v runs from the wall's top (0) to the crown (1). Cells next to a
  // hole have torn edges. Ribs stand on where cells are gone, for ribsTo(a) of their height. warp(p, a, v) moves points.

  function shell(x, z, R, H, { NA = 30, NV = 7, wall = 8, kept, ribs = 1, ribsTo = () => 1, out = WAR.crete, inner = WAR.inner, kind = 5, rib = 0x3c3b3b, rw = 1.6, px = 0, thick = 1.6, gate = () => 1, floor = 0x37352f, warp = p => p, fray = 1, litter = 1, panes = 0 } = {}) {
    const Y = at(x, z) - 1, pos = { o: [], i: [], r: [] }, nor = { o: [], i: [] }, torn = [];
    const skin = (a, v, off = 0) => { const b = v * Math.PI / 2; return warp(new V(x + Math.cos(a) * (R + off) * Math.cos(b), Y + wall + (H + off) * Math.sin(b), z + Math.sin(a) * (R + off) * Math.cos(b)), a, v); };
    const grid = Array.from({ length: NA }, (_, i) => Array.from({ length: NV }, (_, j) => kept((i + .5) / NA * TAU, (j + .5) / NV))), has = (i, j) => j >= 0 && j < NV && grid[(i + NA) % NA][j];
    const jit = Array.from({ length: NA }, () => Array.from({ length: NV + 1 }, () => [span(-.24, .24), span(-.26, .26)]));
    const corner = (i, j) => { const e = j > 0 && j < NV && !(has(i, j) && has(i - 1, j) && has(i, j - 1) && has(i - 1, j - 1)) ? jit[(i + NA) % NA][j] : [0, 0]; return [(i + e[0] * fray) / NA * TAU, (j + e[1] * fray) / NV]; };
    for (let i = 0; i < NA; i++) for (let j = 0; j < NV; j++) {
      if (!has(i, j)) continue;
      const c = [corner(i, j), corner(i + 1, j), corner(i + 1, j + 1), corner(i, j + 1)], line = [], near4 = [[i, j - 1, 0, -1], [i + 1, j, 1, 0], [i, j + 1, 0, 1], [i - 1, j, -1, 0]];
      near4.forEach(([m, n, da, dv], e) => {
        const p = c[e], q = c[(e + 1) % 4], rip = n >= 0 && n < NV && !has(m, n); line.push([p, rip]);
        if (rip) for (const t of [.22, .5, .76]) { const o = span(-.2, .3) * fray; line.push([[lerp(p[0], q[0], t) + da * o / NA * TAU, lerp(p[1], q[1], t) + dv * o / NV], true]); }
        if (rip && torn.length < 400) torn.push([lerp(p[0], q[0], .5), lerp(p[1], q[1], .5)]);
      });
      if (panes) { paned(c, near4.map(([m, n]) => n >= 0 && n < NV && !has(m, n)), skin, new V(x, Y - R * .4, z)); continue; }
      const mid = [(c[0][0] + c[2][0]) / 2, (c[0][1] + c[2][1]) / 2], C = skin(...mid), D = skin(...mid, -thick), N = skin(...corner(i, j)).sub(skin(...corner(i + 1, j + 1))).cross(skin(...corner(i, j + 1)).sub(skin(...corner(i + 1, j)))).normalize();
      if (N.dot(C.clone().sub(new V(x, Y - R * .4, z))) < 0) N.negate();

      // A porthole in every third whole panel near the wall, some of them blown.

      if (R < 200 && j === 1 && i % 3 === 0 && !line.some(l => l[1])) { const m = new THREE.Matrix4().compose(C.clone().addScaledVector(N, .1), new THREE.Quaternion().setFromUnitVectors(new V(0, 0, 1), N), new V(1, 1, 1)), f = frame(m, near), w = R * .034; f.add(new THREE.TorusGeometry(w, w * .16, 4, 10), { color: 0x6d6a64, gloss: .5 }); f.add(new THREE.CircleGeometry(w, 10).translate(0, 0, .1), { color: 0x0f1214, gloss: rnd() < .5 ? .9 : 0 }); }
      line.forEach(([p, rip], k) => {
        const q = line[(k + 1) % line.length][0], a = skin(...p), b = skin(...q), a1 = skin(...p, -thick), b1 = skin(...q, -thick);
        pos.o.push(C.x, C.y, C.z, b.x, b.y, b.z, a.x, a.y, a.z); pos.i.push(D.x, D.y, D.z, a1.x, a1.y, a1.z, b1.x, b1.y, b1.z);
        for (let m = 0; m < 3; m++) { nor.o.push(N.x, N.y, N.z); nor.i.push(-N.x, -N.y, -N.z); }
        if (rip) quad(pos.r, a, b, b1, a1);
      });
    }
    if (panes) panesDone();
    soup(pos.o, { color: out, kind, gloss: .1 }, K, nor.o); soup(pos.i, { color: inner, kind: 2, gloss: .1, glow: .03 }, K, nor.i); soup(pos.r, { color: WAR.torn, gloss: .2 });
    const look = { color: rib, gloss: .4, ...(px ? { px } : {}) }, bent = (a, v) => skin(a + .5 * (v - .5) * noise(a * 2, 4) * .18, v, .7);
    for (let i = 0; i < NA; i += ribs) {
      const a = i / NA * TAU, top = ribsTo(a);
      for (let j = 0; j < NV; j++) {
        if ((j + 1) / NV > top + .001) { if (j / NV <= top) { const p = bent(a, j / NV), q = p.clone().add(new V(Math.cos(a) * span(-5, 9), span(3, 9), Math.sin(a) * span(-5, 9)).multiplyScalar(R / 160)); K.bar(p, q, rw * .7, { ...look, seg: 4 }); } break; }
        K.bar(bent(a, j / NV), bent(a, (j + 1) / NV), rw * lerp(1, .55, j / NV), { ...look, seg: 4 });
      }
    }
    for (let j = 1; j < NV; j++) for (let i = 0; i < NA; i++) { const a0 = i / NA * TAU, a1 = (i + 1) / NA * TAU, m = Math.min(ribsTo(Math.floor(i / ribs) * ribs / NA * TAU), ribsTo((Math.floor(i / ribs) + 1) * ribs / NA * TAU)); if (j / NV <= m && (has(i, j) || has(i, j - 1) || (rnd() < .86 && m > 0))) K.bar(bent(a0, j / NV), bent(a1, j / NV), rw * .5, { ...look, seg: 4 }); }

    // The collar wall: a plinth, buttresses, a coping and a pipe round its foot.

    const n = Math.max(20, Math.round(R / 3.2));
    for (let i = 0; i < n; i++) {
      const a = (i + .5) / n * TAU, k = gate(a), h = wall * k * (k < 1 ? span(.3, 1.1) : 1) + .4 + k, q = [x + Math.cos(a) * (R + .6), z + Math.sin(a) * (R + .6)], w = TAU * R / n + .7, put = (S, off, y, b, t, d, o) => S.box(x + Math.cos(a) * (R + off), y, z + Math.sin(a) * (R + off), b, t, d, { yaw: a - Math.PI / 2, ...o });
      if (k <= 0) continue;
      K.box(q[0], Y - 1, q[1], w, h + 1, 3.4, { color: k < 1 ? 0x5d5852 : out, kind: 5, yaw: a - Math.PI / 2 });
      put(near, 2.7, Y - 1, w, 2.4, 1.4, { color: 0x55514b, kind: 5 });
      if (i % 2) put(near, 2.8, Y - 1, 1.6, h * .92 + 1, 2, { color: 0x6b665e, kind: 5 });
      if (k < 1) { for (let m = 0; m < 3; m++) { const b = a + span(-.5, .5) * TAU / n, p = new V(x + Math.cos(b) * (R + .6), Y + h - .6, z + Math.sin(b) * (R + .6)); near.bar(p, p.clone().add(new V(span(-1.4, 1.4), span(1, 3), span(-1.4, 1.4))), .12, { color: WAR.rust, seg: 4 }); } continue; }
      put(near, .7, Y + h - .1, w, .7, 4.4, { color: 0x7d776d, kind: 2 });
      if (i % 4 === 2) put(near, 2.0, Y + h * .45, w * .5, 1.6, .5, { color: 0x17181a, gloss: .6 });
      if (rnd() < .8) put(near, 3.8, Y + 1.7, w + .3, .7, .7, { color: i % 9 ? 0x74706a : 0x8c3429, gloss: .4 });
    }
    K.drum(x, Y - .4, z, R - 1, R - 1, 1.9, { seg: Math.max(20, n >> 1), color: floor, kind: 3 });

    // What hangs from the torn edges: cables with a dead lamp or a hook, and sheets that never quite came off.

    const m = Math.min(torn.length, Math.round(R / 5 * litter));
    for (let i = 0; i < m; i++) {
      const [a, v] = torn[Math.floor((i + rnd()) / m * torn.length)], p = skin(a, v, -thick), drop = Math.min(p.y - Y - 3, span(4, 22));
      if (drop < 3) continue;
      if (i % 3) { const e = p.clone().add(new V(span(-1, 1), -drop, span(-1, 1))); near.sag(p, e, .09, 0, 1, { px: .7, gone: 900, color: 0x232323 }); near.box(e.x, e.y - 1, e.z, .8, 1.1, .8, { color: i % 2 ? 0x8a8478 : WAR.rust }); }
      else { const s = span(2.4, 6); near.add(curl(s, s * 1.7, .16, span(-1.6, 1.6)).translate(0, 0, s * .8).rotateX(span(.7, 1.5)).rotateY(-a + Math.PI / 2 + span(-.5, .5)), { color: pick([out, WAR.torn, 0x6d6a64]), kind: 2, at: p }); }
    }
    return { skin, has, torn, Y: Y + 1.5 };
  }

  // What each dome was for: furniture round the middle of the floor. f is a frame on the floor, r the free radius.

  const PLANT = [0x5a4a2c, 0x4c4a2a, 0x6a5636], USE = {
    hydro(f, r) { for (let i = -2; i <= 2; i++) { const L = Math.sqrt(1 - (i / 3.2) ** 2) * r * .8, X = i * r / 3; for (const y of [.8, 3, 5.2]) { const a = rnd() < .2 ? L * .5 : 0; f.box(X, y, a / 2, 3, .35, L * 2 - a, { color: 0x9aa09c, kind: 2 }); for (let z = -L + 1.5 + a; z < L; z += 3.1) if (rnd() < .7) f.add(new THREE.ConeGeometry(span(.5, 1.1), span(.7, 1.7), 5).translate(X + span(-.6, .6), y + 1, z), { color: pick(PLANT) }); } for (let z = -L; z <= L; z += L / 2) for (const s of [-1, 1]) f.box(X + s * 1.4, 0, z, .25, 7.6, .25, { color: 0x6f7472 }); f.box(X, 7.6, 0, .7, .3, L * 1.9, { color: 0xb8a0d8, glow: i ? 0 : .7 }); } },
    bunks(f, r) { for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) { if (Math.hypot(i, j) > 3.4 || rnd() < .12) continue; const g = f.sub(i * r / 3.7, 0, j * r / 3.7, { ry: span(-.1, .1), rz: rnd() < .15 ? 1.4 : 0 }); for (const y of [.7, 2.8, 4.9]) { g.box(0, y, 0, 2.2, .3, 4.6, { color: 0x6a6f70 }); if (rnd() < .7) g.box(0, y + .3, span(-.3, .3), 1.9, .3, 3.8, { color: pick([0x7a3b34, 0x55616e, 0x8a8272, 0x4f5a48]) }); } for (const a of [-1, 1]) for (const b of [-1, 1]) g.box(a * 1.1, 0, b * 2.3, .18, 6, .18, { color: 0x4f5454 }); } },
    clinic(f, r) { for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, g = f.sub(Math.cos(a) * r * .72, 0, Math.sin(a) * r * .72, { ry: a - Math.PI / 2 }); g.box(0, .9, 0, 1.6, .4, 3.6, { color: 0xc8ccc6 }); g.box(0, 1.3, 1.4, 1.3, .3, .7, { color: 0x9fb0aa }); for (const s of [-1, 1]) g.box(s * .7, 0, 0, .15, .9, 3, { color: 0x6f7472 }); g.box(-2.4, 0, 0, .15, 4.6, .15, { color: 0x8a8f8c }); if (i % 3) g.box(-2.4, 1.2, 1, .08, 3.3, span(1, 4), { color: 0x7fa39a }); g.box(1.8, 0, 1.6, .9, 1.7, .9, { color: 0xa7aca8 }); }
      f.drum(0, 0, 0, 3.4, 3.4, .5, { color: 0x8c9692 }); f.box(0, .5, 0, 2, 1.2, 4.6, { color: 0xb8bdb8 }); f.bar([5, 0, 0], [4, 8, 0], .3, { color: 0x8a8f8c }); f.bar([4, 8, 0], [0, 6.4, 0], .22, { color: 0x8a8f8c }); f.drum(0, 5.6, 0, 1.6, .7, .8, { color: 0xc8ccc6 }); for (const [w, d] of [[5, 1.5], [1.5, 5]]) f.box(0, .55, 9, w, .2, d, { color: 0x3a8a5c }); },
    command(f, r) { f.drum(0, 0, 0, 6, 6.4, 2.2, { color: 0x4c5154, seg: 8 }); f.drum(0, 2.2, 0, 5.4, 5.4, .2, { color: 0x3f7f78, glow: .35, seg: 8 }); for (let i = 0; i < 16; i++) { if (i % 5 === 4) continue; const a = i / 16 * TAU, g = f.sub(Math.cos(a) * r * .6, 0, Math.sin(a) * r * .6, { ry: a + Math.PI / 2 }); g.box(0, 0, 0, 3.8, 2.1, 1.8, { color: 0x565c5e, kind: 2 }); g.add(new THREE.BoxGeometry(3.4, 1.9, .2).rotateX(-.3).translate(0, 3.2, -.5), { color: i === 6 ? 0x7fd6a0 : 0x101417, glow: i === 6 ? 1.1 : 0, gloss: .8 }); g.box(span(-1, 1), 0, 2.6, 1.2, 1.3, 1.2, { color: 0x33373a }); g.box(.1, 1.3, 3.1, 1.2, 1.5, .2, { color: 0x33373a }); } f.bar([9, 0, -4], [3, 17, -2], .4, { color: WAR.steel }); f.add(new THREE.SphereGeometry(5, 12, 4, 0, TAU, 0, .9).rotateX(.9).translate(3, 15, -2), { color: 0x8d8a82, kind: 2 }); },
    market(f, r) { for (let i = 0; i < 18; i++) { const a = i / 18 * TAU, q = r * (i % 2 ? .82 : .5), g = f.sub(Math.cos(a) * q, 0, Math.sin(a) * q, { ry: a - Math.PI / 2 + span(-.2, .2), rz: rnd() < .15 ? .3 : 0 }); g.box(0, 0, 0, 5, 1.8, 2, { color: pick([0x6b4d38, 0x5d6468, 0x7a6a4a]) }); for (const s of [-1, 1]) g.box(s * 2.5, 0, 1.6, .18, 5, .18, { color: 0x5b5751 }); if (rnd() < .8) for (let k = 0; k < 5; k++) g.add(new THREE.BoxGeometry(1.1, .12, 4.2).rotateX(.26).translate(-2.2 + k * 1.1, 4.9, .4), { color: k % 2 ? 0xb9b0a0 : [0x9a3b2c, 0x3e6a62, 0x8a6a2f][i % 3] }); for (let k = 0; k < 3; k++) g.box(span(-2, 2), 1.8, span(-.6, .6), .7, span(.3, .9), .7, { color: pick([0xa07a3a, 0x7a8f86, 0x9a5a44]) }); } f.drum(0, 0, 0, 4.4, 4, 1.4, { color: 0x857c70, seg: 8 }); f.drum(0, 1.4, 0, 1, .7, 6, { color: 0x857c70, seg: 8 }); f.ball(0, 8.4, 0, 1.5, { color: 0x8f6a34, gloss: .7 }); },
    school(f, r) { for (let i = -3; i <= 3; i++) for (let j = -2; j <= 3; j++) { if (Math.hypot(i, j) > 3.6 || rnd() < .15) continue; const g = f.sub(i * r / 4.6, 0, j * r / 4.6, { ry: span(-.4, .4), rx: rnd() < .14 ? 1.5 : 0 }); g.box(0, 1.4, 0, 2.6, .2, 1.5, { color: 0x9a8a62 }); for (const s of [-1, 1]) g.box(s * 1.1, 0, 0, .15, 1.4, 1.2, { color: 0x5f6a66 }); g.box(0, 0, 1.7, 1, .9, 1, { color: pick([0xa5483a, 0x3f7a78, 0xb08a3c]) }); } const g = f.sub(0, 0, -r * .72); g.box(0, 1.6, 0, 15, 5.4, .4, { color: 0x23382f }); g.box(0, 1.2, .3, 15.6, .4, .9, { color: 0x9a8a62 }); for (const s of [-1, 1]) g.box(s * 6, 0, -.4, .4, 7, .4, { color: 0x5f6a66 }); f.drum(-6, 0, -r * .5, 1.2, .3, 1.8, { color: 0x6a5636 }); f.ball(-6, 3.4, -r * .5, 1.9, { color: 0x3a6a8a, gloss: .6 }); },
    baths(f, r) { const q = r * .55; f.drum(0, 0, 0, q + 2, q + 1.6, 1.6, { color: 0x8f9c98, seg: 8 }); f.drum(0, 1.62, 0, q, q, .1, { color: 0x9fc2cc, seg: 24, gloss: .9 }); for (let k = 0; k < 26; k++) { const a = rnd() * TAU, d = q * Math.sqrt(rnd()) * .9; f.bar([Math.cos(a) * d, 1.4, Math.sin(a) * d], [Math.cos(a) * d * 1.1, span(2.6, 6), Math.sin(a) * d * 1.1], span(.3, .9), { r1: .05, color: WAR.frost, gloss: .85, seg: 5 }); } for (let k = 0; k < 8; k++) { const a = (k + .5) / 8 * TAU, x = Math.cos(a) * (q + 4), z = Math.sin(a) * (q + 4); f.drum(x, 0, z, 1, .8, k % 3 ? 9 : 3.4, { color: 0x9a3b2c, seg: 8 }); if (k % 3) f.box(x, 9, z, 2.6, .8, 2.6, { color: 0x6f7d74 }); } },
    works(f, r) { crawler(f.sub(-r * .3, 0, -2, { ry: .4 }), { dead: 1 }); crawler(f.sub(r * .34, .8, r * .2, { ry: 2, rz: .4 }), { dead: 1 }); for (const s of [-1, 1]) { f.bar([s * r * .7, 0, -4], [s * r * .7, 13, -4], .5, { color: 0xa07a2a, seg: 4 }); } f.box(0, 13, -4, r * 1.5, 1.4, 1.2, { color: 0xa07a2a, kind: 2 }); f.box(4, 11, -4, 2.4, 2, 2.4, { color: 0x4c5052 }); f.bar([4, 11, -4], [4, 5, -4], .1, { color: 0x232323 }); for (let k = 0; k < 9; k++) { const a = span(.4, 2.6); f.box(Math.cos(a) * r * .8, 0, -Math.sin(a) * r * .8, span(1.6, 4), span(1.2, 3), span(1.4, 2.6), { color: pick([0x8c3429, 0x59636a, 0x6b5a3a]), kind: 2 }); } },
  };

  // Floors of a wrecked dome: a gallery or two round the wall with rooms, rails and stairs, gone on the side that was hit.

  function rooms(x, z, r, H, wall, { hit = 0, bad = 1, use = 'bunks', levels = r > 66 ? 3 : 2, tint = [0x7a7268, 0x5f7075, 0x7d4a3c] } = {}) {
    const Y = at(x, z) + .5, inside = h => h < wall ? r - 4 : r * Math.sqrt(Math.max(0, 1 - ((h - wall) / H) ** 2)) - 4, FH = 6.4, S = near;
    USE[use](local(x, Y, z, { ry: hit, S }), r * .52);
    let was = null;
    for (let l = 1; l <= levels; l++) {
      const y = Y + l * FH, ro = Math.min(inside(l * FH + 5.4), r - 4), ri = r * (.56 + .06 * l), n = Math.max(10, Math.round(TAU * ro / 9.5)), d = TAU / n;
      if (ro - ri < 5) break;
      for (let i = 0; i < n; i++) {
        const a = i * d, m = a + d / 2, off = Math.abs(wrap(m - hit)); if (off < bad * (.42 + .16 * l) || rnd() < .06) continue;
        const edge = off < bad * (.42 + .16 * l) + .4, q = edge ? span(.4, .9) : 1, c = (k, b) => [x + Math.cos(b) * k, z + Math.sin(b) * k], [px, pz] = c(ri + .6, a);
        wedge(S, x, z, ri, lerp(ri, ro, q), a, a + d, y - .7, y, { color: 0x7f7a71, kind: 2 }); wedge(S, x, z, ri - .3, ri + .2, a, a + d, y - 1.1, y + .15, { color: 0xa39d90 });
        S.box(px, y - FH, pz, .9, FH - .7, .9, { color: 0x5b5751, yaw: a });
        if (edge) for (let k = 0; k < 3; k++) { const [u, w] = c(lerp(ri, ro, q), a + d * rnd()); S.bar(new V(u, y - .4, w), new V(u + span(-1, 1) + Math.cos(a) * 2, y - span(-.6, 2.4), w + span(-1, 1) + Math.sin(a) * 2), .09, { color: WAR.rust, seg: 3 }); }
        if (rnd() < .72) for (const h of [.7, 1.4]) fine.bar(new V(...[c(ri, a)[0], y + h, c(ri, a)[1]]), new V(...[c(ri, a + d)[0], y + h - (rnd() < .1 ? .7 : 0), c(ri, a + d)[1]]), .05, { color: 0x8a8f8c, seg: 3 });
        if (rnd() < .6) wedge(S, x, z, lerp(ri, ro, .4), ro * q + r * (1 - q) * .5, a, a + .45 / r, y, y + span(1.8, 5), { color: pick(tint), kind: 5 });
        if (rnd() < .5 && !edge) { wedge(S, x, z, lerp(ri, ro, .42), lerp(ri, ro, .46), a, a + d * span(.4, 1), y, y + span(2.4, 4.8), { color: pick(tint), kind: 5 }); const [u, w] = c(lerp(ri, ro, .405), m); S.box(u, y, w, 1.6, 2.6, .3, { color: 0x17181a, yaw: m - Math.PI / 2 }); }
        else if (rnd() < .7) { const [u, w] = c(lerp(ri, ro, .7 * q), m); S.box(u, y, w, span(1, 3), span(.7, 2), span(.8, 1.6), { color: pick([0x59636a, 0x7a5a3a, 0x8a8272, ...tint]), yaw: rnd() * 6 }); }
      }

      // A stair along the gallery's inner edge, opposite the hole.

      const s = hit + Math.PI + (l % 2 ? .5 : -.5), dir = l % 2 ? 1 : -1; for (let k = 0; k < 12; k++) { const b = s + dir * k * 1.1 / ri; S.box(x + Math.cos(b) * (ri - 1.8), y - FH + k * FH / 12, z + Math.sin(b) * (ri - 1.8), 1.3, .3, 2.2, { color: 0x8a857b, yaw: b - Math.PI / 2 }); }
      was = y;
    }
    return was;
  }

  // A wrecked dome with its rooms. fate: 'torn' open on one side, 'flat' fallen in, 'split' in two halves that lean apart,
  // 'punched' by one shell, 'dark' and nearly whole. hit is the bearing of the blow, bad how much went with it.

  function wreck(x, z, r, { fate = 'torn', hit = 0, bad = 1.5, use, lit = 0, h = .7, wall = 9, NA = 26, NV = 7, seed = rnd() * 9, chips = 26, tint, ...o } = {}) {
    const H = r * h, e = [Math.cos(hit), Math.sin(hit)], f = [-e[1], e[0]], away = a => Math.abs(wrap(a - hit)), base = at(x, z) - 1 + wall, side = p => (p.x - x) * f[0] + (p.z - z) * f[1];
    const hole = (a, v, w = bad, at0 = .7, tall = .75) => Math.hypot(wrap(a - hit) / w, (v - at0) / tall) > 1 + .35 * noise(a + v * 4, seed);
    const F = {
      torn: { kept: (a, v) => hole(a, v) && rnd() > .04, ribsTo: a => away(a) < bad * .6 ? span(.05, .5) : 1, gate: a => away(a) < bad * .3 ? .4 : 1 },
      flat: { kept: (a, v) => v < .3 ? rnd() > .3 : noise(a * 1.4 + v * 6, seed) < .3 && rnd() > .1, ribsTo: a => .35 + .65 * Math.abs(noise(a * 2, seed)), gate: a => .55 + .45 * step(noise(a * 2, seed), -.2, .3),
        warp: (p, a, v) => { const k = step(v, .05, .5); p.y = lerp(p.y, base - 3 + H * (.14 + .12 * noise(a * 1.5 + v * 5, seed)), k); return p; } },
      split: { kept: (a, v) => { const b = v * Math.PI / 2; return Math.abs(Math.sin(a - hit) * Math.cos(b)) > .13 + .07 * noise(v * 6 + Math.sign(Math.cos(a - hit)) * 2, seed) && rnd() > .03; }, ribsTo: a => Math.min(Math.abs(Math.sin(a - hit)), 1) < .2 ? span(.2, .5) : .9, gate: a => Math.abs(Math.sin(a - hit)) < .13 ? .15 : 1,
        warp: (p, a, v) => { const s = Math.sign(Math.sin(a - hit)) || 1, d = side(p), t = v * r * .17; p.x += f[0] * s * t; p.z += f[1] * s * t; p.y -= Math.abs(d) / r * v * r * .1; return p; } },
      punched: { kept: (a, v) => hole(a, v, bad * .5, .5, .3) && rnd() > .015, ribsTo: a => away(a) < bad * .22 ? .3 : 1, gate: () => 1 },
      dark: { kept: (a, v) => !(v > .5 && noise(a * 1.7 + v * 3, seed) > .62) && rnd() > .025, gate: () => 1 },
    }[fate];
    const q = shell(x, z, r, H, { NA, NV, wall, px: .9, rw: 1.4, ...F, ...o });
    rooms(x, z, r, fate === 'flat' ? H * .3 : H, wall, { hit, bad: fate === 'dark' ? .3 : fate === 'flat' ? 2 : bad, use, tint, ...(fate === 'flat' ? { levels: 1 } : {}) });
    if (lit) { K.pool(x, z, r * .8, lit, [1, .74, .46]); for (const k of [0, 2.2]) { const p = P(x + Math.cos(k) * r * .3, 0, z + Math.sin(k) * r * .3); near.bar(p, p.clone().add(new V(0, 7, 0)), .14, { color: WAR.steel }); near.box(p.x, p.y + 7, p.z, 1.6, .5, 1, { color: 0xfff0d0, glow: 2.4 }); K.beacon(p.clone().add(new V(0, 7, 0)), 0xffd9a0, { size: .8, mode: k ? 'flicker' : 'steady' }); } }
    const a = hit + Math.PI * .8, L = near.lock ? [x + Math.cos(a) * (r + 6), z + Math.sin(a) * (r + 6)] : null;
    if (L) near.lock(...L, K.face(Math.cos(a), Math.sin(a)), { s: .9, color: 0x807a70 });
    if (chips) rubble(x + e[0] * r, z + e[1] * r, r * .8, chips, { a: hit, w: 1, s0: .7, s1: 3.6, colors: [o.out ?? WAR.crete, 0x4d4a46, 0x625e57] });
    return q;
  }

  // ---------- ground ----------

  // Turned soil (craters, trenches) is one mesh whose tone follows the ground in both lights and which
  // fades out at its foot. Soot and prints are a
  // second one, dark and see-through, that fades out at its rims.

  const dirt = { p: [], n: [], c: [] }, soot = { p: [], c: [] }, FLARE = { uFlare: { value: new THREE.Vector4(0, 0, 0, 0) }, uTone: { value: 1 } };
  function soil(pos, col, nor) { for (const [l, a] of [[dirt.p, pos], [dirt.n, nor], [dirt.c, col]]) for (const x of a) l.push(x); }
  function ground() {
    if (dirt.p.length) {
      const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', dirt.p, 3], ['normal', dirt.n, 3], ['color', dirt.c, 4]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n));
      const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, transparent: true, alphaTest: .02 }); mat.userData.uniforms = FLARE;
      const m = new THREE.Mesh(g, K.lit(mat, { key: 'warsoil', pools: 0, head: 'uniform vec4 uFlare; uniform float uTone;', emit: 'totalEmissiveRadiance += diffuseColor.rgb / uTone * poolLight(vWP.xz) * 2.2 * clamp(normalize(vWN).y, 0., 1.); vec3 q = uFlare.xyz - vWP; float d2 = dot(q, q); totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .42, .24) * .75 * uFlare.w * max(dot(normalize(vWN), normalize(q)), 0.) * 9e3 / (d2 + 4e3);' }));
      m.onBeforeRender = () => { FLARE.uTone.value = lerp(SOIL_TONE[0], SOIL_TONE[1], K.light.uNight.value); m.material.color.setScalar(FLARE.uTone.value); };
      K.group.add(m);
    }
    if (soot.p.length) {
      const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(soot.p, 3)).setAttribute('color', new THREE.Float32BufferAttribute(soot.c, 4));
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }));
      m.userData.noShadow = true; m.renderOrder = 1; K.group.add(m);
    }
  }
  const dark = (pts, ks) => pts.forEach((p, i) => { soot.p.push(p.x, p.y, p.z); soot.c.push(.011, .010, .009, ks[i]); });

  // A shell crater: a raised lip round a dark bowl that stays just above the ground.

  function crater(x, z, r, deep = 1) {
    const n = Math.max(20, Math.min(36, Math.round(r * 1.8))), k = rnd() * 9, h = Math.min(4.6, r * .19), rings = [[0, .16, .3], [.3, .18, .32], [.55, .3, .4], [.78, h * .5, .58], [.92, h * .92, .8], [1.04, h, .95], [1.2, h * .62, 1], [1.45, h * .2, 1], [1.95, .1, 1]], M = rings.length;
    const v = (i, j) => { const a = i / n * TAU, [q, up] = rings[j], w = 1 + (.17 * noise(a, k) + .05 * Math.sin(a * 11 + k)) * Math.min(1, q * 1.5), X = x + Math.cos(a) * r * q * w, Z = z + Math.sin(a) * r * q * w; return new V(X, at(X, Z) + (j > 2 && j < M - 1 ? up * (1 + .45 * noise(a, k + 2)) : up), Z); };
    const G = rings.map((_, j) => Array.from({ length: n }, (_, i) => v(i, j))), g = (i, j) => G[j][(i + n) % n], e = (i, j) => j ? g(i + 1, j).clone().sub(g(i - 1, j)).cross(g(i, Math.min(M - 1, j + 1)).clone().sub(g(i, j - 1))).normalize() : new V(0, 1, 0), N = rings.map((_, j) => Array.from({ length: n }, (_, i) => { const q = e(i, j); return q.y < 0 ? q.negate() : q; }));
    const pos = [], col = [], nor = [];
    for (let j = 0; j < M - 1; j++) for (let i = 0; i < n; i++) for (const [p, q] of [[i, j], [i + 1, j], [i + 1, j + 1], [i, j], [i + 1, j + 1], [i, j + 1]]) { const a = g(p, q), b = N[q][p % n], t = lerp(1, rings[q][2], deep); _c.set(WAR.soil).multiplyScalar(t); pos.push(a.x, a.y, a.z); nor.push(b.x, b.y, b.z); col.push(_c.r, _c.g, _c.b, q < M - 2 ? 1 : q < M - 1 ? .75 : 0); }
    soil(pos, col, nor);
  }

  // Soot on the ground: dark in the middle, a ragged outline and a few broad faint streaks.

  function scorch(x, z, r, k = .62) {
    const n = Math.max(28, Math.min(64, Math.round(r))), s = rnd() * 9, R = [0, .18, .36, .54, .7, .85, 1], pt = (i, j) => { const a = i / n * TAU, w = .72 + .2 * noise(a, s) + .28 * Math.max(0, Math.sin(a * 4 + s * 3 + Math.sin(a * 2))) ** 3 * R[j]; return P(x + Math.cos(a) * r * R[j] * w, .14, z + Math.sin(a) * r * R[j] * w); }, al = (i, j) => k * (1 - R[j]) ** 1.25 * (.86 + .22 * Math.sin(i / n * TAU * 9 + s * 5 + j)), row = R.map((_, j) => Array.from({ length: n }, (_, i) => pt(i, j)));
    for (let j = 0; j < 6; j++) for (let i = 0; i < n; i++) { const m = (i + 1) % n; dark([row[j][i], row[j + 1][m], row[j + 1][i], row[j][i], row[j][m], row[j + 1][m]], [al(i, j), al(m, j + 1), al(i, j + 1), al(i, j), al(m, j), al(m, j + 1)]); }
  }

  // A worn strip through [x, z] points, w wide, soft at its sides, and a line of bootprints along it.

  function strip(pts, w, k = .4) {
    for (let i = 0; i < pts.length - 1; i++) {
      const [a, b] = [pts[i], pts[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = [-(b[1] - a[1]) / L * w / 2, (b[0] - a[0]) / L * w / 2], e = (p, s) => P(p[0] + n[0] * s, .16, p[1] + n[1] * s);
      for (const s of [-1, 1]) dark(s > 0 ? [e(a, 0), e(a, 1), e(b, 1), e(a, 0), e(b, 1), e(b, 0)] : [e(a, 0), e(b, -1), e(a, -1), e(a, 0), e(b, 0), e(b, -1)], s > 0 ? [k, 0, 0, k, 0, k] : [k, 0, 0, k, k, 0]);
    }
  }
  function print(x, z, a, s, k = .8) {
    const c = Math.cos(a), d = Math.sin(a), q = (u, v) => P(x + c * u - d * v, .18, z + d * u + c * v);
    for (const [u0, u1, w] of [[-.1, .5, .22], [-.5, -.22, .18]]) dark([q(u0 * s, -w * s), q(u0 * s, w * s), q(u1 * s, w * s), q(u0 * s, -w * s), q(u1 * s, w * s), q(u1 * s, -w * s)], [k, k, k, k, k, k]);
  }

  // Loose wreckage that lies flat and half sunk: lumps, plates, bent bars and curved sheets, thick near the center.
  // a and w narrow it to a fan.

  function rubble(x, z, r, n, { a = 0, w = Math.PI, s0 = .8, s1 = 4, colors = [0x4d4a46, 0x625e57, WAR.torn], r0 = 0, S = near } = {}) {
    for (let i = 0; i < n; i++) {
      const b = a + (rnd() + rnd() - 1) * w, q = r0 + (r - r0) * rnd() ** 1.4, X = x + Math.cos(b) * q, Z = z + Math.sin(b) * q, s = span(s0, s1) * (1 - .55 * q / r) * (rnd() < .15 ? 1.4 : .8), y = at(X, Z), t = i % 7, color = pick(colors), turn = rnd() * 6;
      if (t < 4) { const g = t % 2 ? new THREE.BoxGeometry(s * 1.7, s * .7, s * 1.2) : new THREE.IcosahedronGeometry(s * .8, 0).scale(1.2, .6, .9), p = g.attributes.position, k = rnd() * 9; for (let j = 0; j < p.count; j++) { const m = 1 + .22 * Math.sin(p.getX(j) * 7 + p.getY(j) * 5 + p.getZ(j) * 3 + k); p.setXYZ(j, p.getX(j) * m, p.getY(j) * m, p.getZ(j) * m); } g.computeVertexNormals(); S.add(g.rotateX(span(-.14, .14)).rotateY(turn), { color, gloss: .1, kind: t % 2 ? 5 : 3, at: [X, y + s * .16, Z] }); }
      else if (t < 6) S.add(curl(s * 1.5, s * 2.2, .14, span(.1, .4) * s).rotateZ(span(-.15, .15)).rotateY(turn), { color, kind: 2, gloss: .25, at: [X, y + .1, Z] });
      else { const p = new V(X, y + .1, Z), m = p.clone().add(new V(Math.cos(turn) * s, s * .5, Math.sin(turn) * s)), e = m.clone().add(new V(Math.cos(turn + .8) * s, -s * .3, Math.sin(turn + .8) * s)); S.bar(p, m, .1 + s * .03, { color: WAR.rust, seg: 4 }); S.bar(m, e, .1 + s * .03, { color: WAR.rust, seg: 4 }); }
    }
  }

  // ---------- trenches ----------

  // Trenches along [x, z] lines: { line, w, h, cut } with half width w and bank height h. All lines share one height
  // profile over the distance to the nearest trench, so joints run open. cut(i) names legs a shell filled in. kit adds
  // duckboards, revetments, sandbags, ladders and stores.

  async function trenches(list, { kit = false, dist = 640 } = {}) {
    const runs = list.map(({ line, w = 3, h = 2.8, cut = () => false }) => {
      let p = [], f = []; line.slice(1).forEach((b, i) => { const a = line[i], m = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3)); for (let k = 0; k < m; k++) { p.push([lerp(a[0], b[0], k / m), lerp(a[1], b[1], k / m)]); f.push(cut(i) ? 1 : 0); } }); p.push(line.at(-1)); f.push(f.at(-1));
      for (let k = 0; k < 3; k++) { const s = (l, i, g) => i && i < l.length - 1 ? g(l[i - 1], l[i], l[i + 1]) : l[i]; p = p.map((_, i) => s(p, i, (a, b, c) => [(a[0] + 2 * b[0] + c[0]) / 4, (a[1] + 2 * b[1] + c[1]) / 4])); f = f.map((_, i) => s(f, i, (a, b, c) => (a + b + c) / 3)); }
      return { p, f, w, h };
    });
    const near2 = (x, z) => { let best = [9, null, 0]; for (const r of runs) for (let i = 0; i < r.p.length - 1; i += 10) { const c = r.p[i]; if (Math.abs(c[0] - x) + Math.abs(c[1] - z) > 90) continue; for (let j = i; j < Math.min(i + 10, r.p.length - 1); j++) { const a = r.p[j], b = r.p[j + 1], u = b[0] - a[0], v = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * u + (z - a[1]) * v) / (u * u + v * v || 1))), d = Math.hypot(x - a[0] - u * t, z - a[1] - v * t) / r.w; if (d < best[0]) best = [d, r, j]; } } return best; };
    const COL = [-4.4, -3.3, -2.6, -2.05, -1.7, -1.4, -1.15, -.95, 0, .95, 1.15, 1.4, 1.7, 2.05, 2.6, 3.3, 4.4], pos = [], col = [], nor = [], bits = { duck: [], wall: [], bags: [] }, M = COL.length;
    for (const r of runs) {
      const n = r.p.length, dir = r.p.map((_, i) => { const a = r.p[Math.max(0, i - 1)], b = r.p[Math.min(n - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; });
      const rows = [];
      for (const [i, p] of r.p.entries()) { if (i % 4 === 0) await K.rest(); rows.push(COL.map(c => {
        const x = p[0] - dir[i][1] * c * r.w, z = p[1] + dir[i][0] * c * r.w, [d, q, j] = near2(x, z), f = q.f[j], end = Math.min(1, (Math.min(j, q.p.length - 1 - j) + 1) / 4), up = step(d, .96, 1.62) * (1 - step(d, 1.7, 4.2)), b = bumps(x, z), hh = q.h * (1 - .55 * f) * (.4 + .6 * end) * (1 + .26 * b), fill = f * q.h * .32 * (1 + .5 * b) * (1 - step(d, .8, 2));
        return { v: P(x, .16 + up * hh + fill - .06 * step(d, 3.5, 4.4), z), a: 1 - step(d, 2.7, 4.2), t: lerp(.4 + .25 * f, 1, step(d, .9, 1.75)) * (1 + .05 * b) };
      })); }
      await K.rest();
      const N = rows.map((row, i) => row.map((_, j) => { const q = rows[Math.min(n - 1, i + 1)][j].v.clone().sub(rows[Math.max(0, i - 1)][j].v).cross(row[Math.min(M - 1, j + 1)].v.clone().sub(row[Math.max(0, j - 1)].v)).normalize(); return q.y < 0 ? q.negate() : q; }));
      for (let i = 0; i < n - 1; i++) for (let j = 0; j < M - 1; j++) for (const [a, b] of [[i, j], [i, j + 1], [i + 1, j + 1], [i, j], [i + 1, j + 1], [i + 1, j]]) { const q = rows[a][b], m = N[a][b]; pos.push(q.v.x, q.v.y, q.v.z); nor.push(m.x, m.y, m.z); _c.set(WAR.soil).multiplyScalar(q.t); col.push(_c.r, _c.g, _c.b, q.a); }
      if (!kit) continue;
      for (let i = 1; i < n - 1; i++) {
        if (i % 8 === 0) await K.rest();
        const p = r.p[i], [dx, dz] = dir[i], yaw = Math.atan2(-dx, dz), y = at(...p), put = (l, c, h, turn, s = 1, tilt = 0) => l.push(new THREE.Matrix4().compose(new V(p[0] - dz * c, y + h, p[1] + dx * c), new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, -yaw + turn, 0, 'YXZ')), new V(1, s, 1)));
        if (r.f[i] > .3) { if (rnd() < .5) rubble(...p, r.w * 1.6, 4, { s0: .5, s1: 1.8, colors: [WAR.torn, 0x4d4a46, WAR.rust], S: fine }); continue; }
        if (rnd() < .86) put(bits.duck, span(-.2, .2), .3, span(-.04, .04));
        for (const s of [-1, 1]) {
          const free = Math.min(near2(p[0] - dz * s * r.w * 1.5, p[1] + dx * s * r.w * 1.5)[0], 2) > 1.35; if (!free) continue;
          if (rnd() < .74) put(bits.wall, s * r.w * 1.12, .1, s * Math.PI / 2, r.h / 3 * span(.8, 1.05), span(-.05, .05));
          if (rnd() < .4) put(bits.bags, s * r.w * 1.56, r.h * (.92 + .2 * bumps(p[0] - dz * s * r.w * 1.56, p[1] + dx * s * r.w * 1.56)), span(-.1, .1));
        }
        const f = local(p[0], y + .3, p[1], { ry: yaw, S: fine }), s = i % 2 ? 1 : -1, side = r.w * .62 * s;
        if (i % 11 === 4) { for (const k of [-.4, .4]) f.bar([side, 0, k], [side + s * 1.6, r.h + .7, k], .07, { color: 0x8a8f8c, seg: 4 }); for (let k = 1; k < 8; k++) f.bar([side + s * 1.6 * k / 8, (r.h + .7) * k / 8, -.4], [side + s * 1.6 * k / 8, (r.h + .7) * k / 8, .4], .05, { color: 0x8a8f8c, seg: 3 }); }
        if (i % 9 === 2) for (let k = 0; k < 4; k++) f.box(side * 1.1, k === 3 ? .8 : 0, -1.4 + k * 1 - (k === 3 ? 1.6 : 0), .8, .7, span(.7, 1), { color: pick([0x5d6153, 0x7a6a4a, 0x5a4a38]), kind: 2 });
        if (i % 13 === 7) f.box(side * 1.05, 0, 0, 1.2, .7, 5, { color: 0x5b564e, kind: 5 });
        if (i % 17 === 9) { f.box(s * r.w * 1.05, 0, 0, .5, 2.5, 2.2, { color: 0x15161a }); for (const k of [-1.2, 1.2]) f.box(s * r.w * 1.02, 0, k, .6, 2.7, .3, { color: 0x6b5a3a }); f.box(s * r.w * 1.02, 2.6, 0, .7, .35, 3, { color: 0x6b5a3a }); f.box(s * r.w * .98, 1, .4, .1, .5, .5, { color: 0xc9882e }); }
        if (i % 23 === 12) { f.ball(side * .5, .18, .6, .24, { color: 0xc8c6ba, gloss: .5 }); f.box(side * .3, 0, -.3, .5, .3, .9, { color: 0x4f5548 }); }
        if (i < n - 2) { const q = r.p[i + 1], c = r.w * .98; fine.bar(new V(p[0] - dz * c, y + 1.9 - (i % 2 ? .25 : 0), p[1] + dx * c), new V(q[0] - dir[i + 1][1] * c, at(...q) + 1.9 - (i % 2 ? 0 : .25), q[1] + dir[i + 1][0] * c), .05, { color: 0x1d1d1f, seg: 3 }); }
      }
    }
    await K.rest();
    soil(pos, col, nor);
    if (!kit) return;
    await K.rest();

    // Shapes that repeat by the hundred, without the faces nobody sees.

    const slab = (S, x, y, z, w, h, d, o, keep) => { const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(), q = {}; for (const k of ['position', 'normal']) q[k] = keep.flatMap(f => [...g.attributes[k].array.slice(f * 18, f * 18 + 18)]); S.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(q.position, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(q.normal, 3)).translate(x, y, z), o); };
    K.copies(S => { for (let k = 0; k < 4; k++) slab(S, 0, .1, -1.1 + k * .74, 2.2, .14, .5, { color: k % 2 ? 0x77736b : 0x68645d, kind: 2 }, [2, 4, 5]); }, bits.duck, { dist });
    K.copies(S => { slab(S, 0, 1.4, 0, 2.8, 2.8, .14, { color: 0x6a665f, kind: 5 }, [2, 4]); for (const y of [.9, 1.9]) slab(S, 0, y, .1, 2.8, .16, .1, { color: 0x4f4c47 }, [2, 4]); slab(S, -1.4, 1.6, .16, .22, 3.3, .22, { color: WAR.rust }, [0, 1, 2, 4]); }, bits.wall, { dist });
    K.copies(S => { for (let k = 0; k < 4; k++) slab(S, (k % 2) * .1, .22 + (k === 3 ? .4 : 0), k === 3 ? -.4 : -1 + k, .85, .46, .94, { color: [0x8a8272, 0x7d7667, 0x918977, 0x847c6c][k] }, [0, 1, 2, 4, 5]); }, bits.bags, { dist });
  }

  // Water froze as it left a burst tank: a fan of white blades.

  function frost(x, z, a, r, n = 40, h = 12) {
    for (let i = 0; i < n; i++) { const b = a + (rnd() + rnd() - 1) * .7, q = r * rnd(), k = h * span(.3, 1) * (1 - .6 * q / r), p = P(x + Math.cos(b) * q, -1, z + Math.sin(b) * q); K.bar(p, p.clone().add(new V(Math.cos(b) * k * 1.3 + span(-2, 2), k + 1, Math.sin(b) * k * 1.3 + span(-2, 2))), span(.8, 2.2) * h / 12, { r1: .08, color: WAR.frost, gloss: .85, glow: .05, seg: 5, open: false }); }
  }

  // Signs on tilted or fallen plates; upright ones can use K.letters. Each site draws its words on one small canvas.
  // add(text, { M or at + yaw, size, color, down, plate, fail }) hangs a sign, on a plate of that color if given.
  // done() makes one mesh, plus one each for signs that glow (lit) and signs that fail (fail). Returns the failing one.

  function signs() {
    const list = [], C = 96, W = 1024;
    return {
      add(text, o) { list.push({ text, size: 4, color: '#2b2f33', yaw: 0, ...o }); },
      done() {
        const cv = document.createElement('canvas'), g = cv.getContext('2d'); cv.width = cv.height = W;
        g.textBaseline = 'middle'; g.textAlign = 'center';
        const sets = [[[], []], [[], []], [[], []]]; let X = 0, Y = 0, bad = null;
        for (const s of list) {
          g.font = `700 ${C * .8}px "PingFang SC", "Hiragino Sans GB", "Noto Sans CJK SC", "Arial Narrow", Arial, sans-serif`;
          const chars = [...s.text], cw = Math.ceil(g.measureText(s.text).width + 12), w = s.down ? C * chars.length : cw, q = s.size, set = sets[s.lit ? 1 : s.fail ? 2 : 0];
          if (X + w > W) { X = 0; Y += C; }
          g.fillStyle = s.color;
          if (s.down) chars.forEach((c, i) => g.fillText(c, X + C * (i + .5), Y + C / 2)); else g.fillText(s.text, X + w / 2, Y + C / 2);
          const M = s.M ?? new THREE.Matrix4().makeRotationY(-s.yaw).setPosition(s.at), cell = (u0, u1, x0, x1, y0, y1) => {
            for (const [a, b, u, t] of [[x0, y0, u0, 0], [x1, y0, u1, 0], [x1, y1, u1, 1], [x0, y0, u0, 0], [x1, y1, u1, 1], [x0, y1, u0, 1]]) { const p = new V(a, b, 0).applyMatrix4(M); set[0].push(p.x, p.y, p.z); set[1].push(u / W, 1 - (Y + C * (1 - t)) / W); }
          };
          if (s.down) chars.forEach((c, i) => cell(X + C * i, X + C * (i + 1), -q / 2, q / 2, -q * (i + 1), -q * i)); else cell(X, X + w, -q * w / C / 2, q * w / C / 2, 0, q);
          if (s.plate !== undefined) {
            const f = frame(M), pw = s.down ? q * 1.16 : q * w / C + q * .3, ph = s.down ? q * chars.length + q * .2 : q * 1.1, y = s.down ? -ph + q * .1 : -q * .05;
            f.box(0, y, -.32, pw, ph, .4, { color: s.plate, kind: 2 }); const n = f.to(near); for (const k of [-1, 1]) { n.box(k * pw / 2, y - .1, -.3, .3, ph + .2, .6, { color: WAR.rust }); n.box(0, k > 0 ? y + ph - .1 : y - .1, -.3, pw, .3, .6, { color: WAR.rust }); }
            for (let k = 0; k < 5; k++) n.box(span(-.45, .45) * pw, y + span(.1, .8) * ph, -.1, span(.15, .5), span(.15, .5), .06, { color: 0x0c0c0d });
            if (s.posts) for (const k of [-1, 1]) f.box(k * pw * .4, y - s.posts, -.6, .5, s.posts + ph * .7, .4, { color: WAR.steel });
          }
          X += w + 4;
        }
        const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
        sets.forEach(([p, uv], k) => {
          if (!p.length) return;
          const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.computeVertexNormals();
          const mat = k ? new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, side: THREE.DoubleSide }) : K.lit(new THREE.MeshStandardMaterial({ map, alphaTest: .4, side: THREE.DoubleSide, roughness: .9 }), { key: 'war' });
          const m = new THREE.Mesh(geo, mat); m.userData.noShadow = true; K.group.add(m); if (k === 2) bad = m;
        });
        return bad;
      },
    };
  }

  // ---------- the living ----------

  // A figure in a patched suit, its front toward +z of the frame. People here stand 2.7 m tall, so they read from the air.

  function suit(f, { c = 0x9a9c94, trim = 0xd9813a, pose = 'stand', lamp = 2.6 } = {}) {
    const o = { color: c, seg: 6, open: false }, hip = pose === 'sit' ? .55 : pose === 'kneel' ? .56 : .95, bend = pose === 'kneel' ? .24 : pose === 'walk' ? .14 : pose === 'cut' ? .1 : 0, up = hip + .68;
    for (const s of [-1, 1]) {
      const x = s * .15, [k, t] = pose === 'sit' ? [[x, hip, .5], [x, .1, .54]] : pose === 'kneel' ? (s > 0 ? [[x, .56, .42], [x, .1, .44]] : [[x, .12, .06], [x, .1, -.42]]) : pose === 'walk' ? [[x, .56, s * .24 + .1], [x, .12 + (s < 0 ? .16 : 0), s * .34 - .06]] : [[x, .52, .04], [x * 1.25, .1, 0]];
      f.bar([x, hip, 0], k, .13, o); f.bar(k, t, .12, o); f.box(t[0], t[1] - .1, t[2] + .05, .2, .16, .36, { color: 0x34363a });
      const e = pose === 'cut' ? [[s * .38, up - .25, .24], [s * .14, up - .16, .58]] : pose === 'kneel' ? [[s * .36, up - .3, .32], [s * .12, up - .5, .58]] : pose === 'carry' || pose === 'sit' ? [[s * .4, up - .34, .06], [s * .22, up - .4, .42]] : [[s * .4, up - .36, s * (pose === 'walk' ? -.12 : 0)], [s * .42, up - .66, s * (pose === 'walk' ? -.2 : 0) + .1]];
      f.bar([s * .27, up - .06, bend], e[0], .1, o); f.bar(e[0], e[1], .09, o); f.box(e[1][0], e[1][1] - .08, e[1][2], .15, .16, .15, { color: trim });
    }
    f.bar([0, hip - .06, 0], [0, up, bend], .25, { ...o, r1: .28, seg: 8 }); f.bar([0, hip, 0], [0, hip + .1, .02], .28, { color: 0x34363a, seg: 8 });
    f.box(0, hip + .12, bend * .7 - .4, .5, .66, .28, { color: 0xb6b4a8, kind: 2 }); f.box(0, hip + .5, bend * .7 - .55, .4, .12, .06, { color: trim });
    f.ball(0, up + .22, bend + .02, .25, { color: 0xd8d6ca, gloss: .4 }); f.ball(0, up + .22, bend + .12, .19, { color: 0x6a4a18, gloss: 1 }, 1, .8, 1);
    f.box(.2, up + .36, bend + .16, .1, .1, .1, { color: 0xfff0d0, glow: lamp });
    if (pose === 'cut') { f.bar([.1, up - .16, .5], [.02, up - .1, 1], .04, { color: 0x2a2a2c }); f.sub(0, 0, 0).bar([-.1, up - .2, .5], [-.4, .3, -.2], .03, { color: 0x2a2a2c }); }
    if (pose === 'carry') { f.box(0, up - .62, .52, .75, .42, .5, { color: 0x8a6a2f, kind: 2 }); }
    return f;
  }
  const SUITS = [[0x9a9c94, 0xd9813a], [0x7f8a92, 0xe0b040], [0xa08a72, 0x4aa0a0], [0x8a8f7a, 0xc04a34], [0xb0aca0, 0x5a80c0]];
  function person(x, z, ry, { pose = 'stand', h = 0, y = at(x, z), n = Math.floor(rnd() * 5), S = fine, lamp } = {}) { const f = local(x, y + h, z, { ry, s: 1.4, S }), [c, trim] = SUITS[n]; suit(f, { c, trim, pose, lamp }); K.beacon(f.pt(.2, pose === 'sit' || pose === 'kneel' ? 1.7 : 2, .3), 0xfff0d0, { size: .34, mode: 'steady' }); return f; }

  // A six-wheeled crawler: cab, load bed, winch and roll bars. dead ones have lost their lamps and a wheel.

  function crawler(f, { c = 0x8a6a2f, dead = 0 } = {}) {
    f.box(0, 1.5, 0, 3.4, .7, 11, { color: 0x3a3b3c }); f.box(0, 2.2, -1.8, 4.6, .4, 7.2, { color: c, kind: 2 });
    for (const s of [-1, 1]) { f.box(s * 2.2, 2.6, -1.8, .2, 1.3, 7.2, { color: c, kind: 2 }); for (const z of [-4.2, 0, 4]) { if (dead && s > 0 && z === 0) continue; f.wheel(s * 2.7, 1.3, z, 1.35, 1.1, { color: 0x1d1d1f }); f.wheel(s * 3.2, 1.3, z, .6, .3, { color: 0x77736b }); f.box(s * 2.7, 2.75, z, 1.3, .15, 2.6, { color: c }); } f.bar([s * 2, 2.2, 1.9], [s * 1.8, 5.4, 2.2], .12, { color: 0x55565a }); f.bar([s * 1.8, 5.4, 2.2], [s * 1.8, 5.2, 4.2], .12, { color: 0x55565a }); }
    f.box(0, 2.2, 3.6, 4, 2.3, 2.8, { color: 0x4c5052, kind: 2 }); f.add(new THREE.BoxGeometry(3.4, 1.4, .2).rotateX(-.25).translate(0, 3.7, 5.05), { color: 0x15181b, gloss: .9 }); f.box(0, 5.3, 3.2, 4, .25, 2.4, { color: c });
    f.box(0, 2.6, -5.6, 1.6, 1.4, .9, { color: 0x77736b }); for (let k = 0; k < 6; k++) f.box(span(-1.6, 1.6), 2.6, span(-4.6, 1), span(.6, 1.6), span(.6, 1.5), span(.8, 2), { color: pick([0x7a5a3a, 0x59636a, 0x8c3429, 0xb0703a]), kind: 2 });
    for (const s of [-1, 1]) f.box(s * 1.4, 2.5, 5.1, .6, .4, .2, dead ? { color: 0x222222 } : { color: 0xfff0d0, glow: s > 0 ? 3 : .2 });
    f.bar([-1.7, 5.5, 2.2], [-1.9, 9, 2], .05, { color: 0x77736b });
    return f;
  }

  // A scavengers' camp: inflated tents lit from inside, a work lamp on a pole, a string of bulbs, sorted scrap, a crawler
  // and people. folk false leaves them out.

  function camp(x, z, yaw, { rgb = [1, .66, .34], k = .5, r = 80, tents = 1, folk = true } = {}) {
    const f = local(x, at(x, z), z, { ry: yaw }), g = f.to(near), h = f.to(fine);
    for (let i = 0; i < tents; i++) {
      const a = i * 9, b = i * 3; f.add(new THREE.CapsuleGeometry(3.4, 8, 5, 14).rotateX(Math.PI / 2).translate(a, 1.6, b), { color: [0xd9813a, 0x6f8f9a, 0xb9a98a][i % 3], glow: .5, kind: 6 });
      for (const q of [-4, -1.4, 1.4, 4]) g.add(new THREE.TorusGeometry(3.46, .16, 4, 14, Math.PI).translate(a, 1.6, b + q), { color: 0x4a3a2c });
      g.box(a, -.3, 8 + b, 2.6, 3.4, 1.6, { color: 0x3a3b3c, kind: 2 }); g.box(a, .1, 8.85 + b, 1.5, 2.3, .1, { color: 0xffb561, glow: .8 }); g.box(a, 3.2, 8.7 + b, 3, .2, 1.2, { color: 0x8a6a2f });
      for (const s of [-1, 1]) for (const q of [-3, 3]) h.bar([a + s * 3.2, 2.6, b + q], [a + s * 6, 0, b + q * 1.2], .05, { color: 0x8a8f8c, seg: 3 });
      g.drum(a - 4.4, 0, b - 5, .7, .7, 2.2, { color: 0x9aa09c, gloss: .5 }); g.drum(a - 4.4, 0, b - 6.7, .7, .7, 2.2, { color: 0x7a8f96, gloss: .5 });
    }
    f.bar([-6, 0, 4], [-6, 11, 4], .22, { color: WAR.steel, px: 1, gone: 2500 }); for (const q of [[-1.6, .8], [1.2, 1.4], [0, -1.8]]) g.bar([-6 + q[0], 0, 4 + q[1]], [-6, 3.4, 4], .1, { color: WAR.steel });
    f.box(-6, 11, 4, 1.8, .7, 1.2, { color: 0xfff4e0, glow: 3 });
    const bulb = [[-6, 10, 4], [tents * 9 - 5, 6.4, 2]]; g.bar([bulb[1][0], 0, 2], bulb[1], .14, { color: WAR.steel }); near.sag(f.pt(...bulb[0]), f.pt(...bulb[1]), .05, .08, 8, { px: .5, gone: 700, color: 0x232323 });
    for (let i = 1; i < 8; i++) { const t = i / 8, L = Math.hypot(bulb[1][0] + 6, 3.6, 2), p = f.pt(lerp(-6, bulb[1][0], t), lerp(10, 6.4, t) - L * .08 * 4 * t * (1 - t) - .3, lerp(4, 2, t)); K.beacon(p, 0xffb561, { size: .3, mode: i === 5 ? 'flicker' : 'steady' }); }
    for (let i = 0; i < 9; i++) g.box(span(-14, -8), -.2, span(-6, 8), span(1.4, 3), span(1.2, 2.8), span(1.4, 2.6), { color: pick([0x7a5a3a, 0x59636a, 0x8a8272]), kind: 2 });
    for (let i = 0; i < 12; i++) h.bar([span(-13, -8), span(.2, 1), 11 + i * .3], [span(-7, -2), span(.2, 1.2), 11 + i * .3], span(.08, .22), { color: pick([0xb0703a, 0x8a8f8c, WAR.rust]), seg: 5 });
    for (let i = 0; i < 8; i++) h.add(curl(2.6, 3.4, .12, span(.1, .4)).rotateY(span(-.2, .2)), { color: pick([0x9aa09c, 0x8fa598, 0xa49d90]), kind: 2 , at: [1.5, .3 + i * .3, 14] });
    g.box(-1, 0, 5.5, 3, 1, 1.4, { color: 0x59636a, kind: 2 }); h.drum(-1.4, 1, 5.5, .3, .22, .5, { color: 0xb0a890 }); h.box(-.2, 1, 5.4, .8, .5, .6, { color: 0x2a2d30 });
    g.bar([-10, 0, -9], [-10, 8, -9], .1, { color: 0x8a8f8c }); g.add(new THREE.SphereGeometry(1.7, 12, 4, 0, TAU, 0, .9).rotateX(1).translate(-10, 7.4, -8.6), { color: 0xb6b4a8 });
    crawler(f.sub(6, 0, -12, { ry: 2.9, S: near }).to(near));
    if (folk) for (const [a, b, t, pose] of [[-2.8, 6.8, 2.6, 'sit'], [-.2, 8, 3.3, 'stand'], [-4.6, 13, .6, 'kneel']]) { const p = f.pt(a, 0, b); person(p.x, p.z, yaw + t, { pose }); if (pose === 'sit') h.box(a, 0, b, .8, .5, .8, { color: 0x7a5a3a }); }
    K.beacon(f.pt(-6, 10.6, 4.8), 0xffc987, { size: 1.2, mode: 'steady' });
    K.pool(x, z, r, k, rgb);
  }

  // ---------- motion ----------

  // Everything that moves shares three meshes: figures (two poses in step), soft discs of light on the ground, and point
  // sprites (lamps that move or change, then sparks that fall on lunar arcs). tick(t, d) runs them.

  const walkers = [], lamps = [], discs = [], bursts = [], ticks = [], G = 1.62;

  // A person who walks to and fro along pts [x, z, h], h above the ground, or V points. speed in m/s; rest in s at each end.

  function walk(pts, { speed = 1.1, rest = 6, phase = rnd() * 200, spot = 3.4, color = 0xffe2b0 } = {}) {
    const c = new THREE.CatmullRomCurve3(pts.map(p => p.isVector3 ? p : P(p[0], p[2] ?? 0, p[1])), false, 'centripetal'); c.arcLengthDivisions = 80;
    walkers.push({ c, free: pts[0].isVector3, L: c.getLength(), speed, rest: rest * speed, phase, lamp: lamp(new V(), color, .5), disc: spot ? disc(0, 0, spot, color, .5) : null });
  }
  function lamp(p, color, size, k = 1) { const l = { p: p.clone(), c: new THREE.Color(color), size, k }; lamps.push(l); return l; }
  function disc(x, z, r, color, k = 1) { const d = { x, z, r, y: at(x, z), c: new THREE.Color(color), k }; discs.push(d); return d; }

  // Sparks: for len of every period seconds, n of them leave p along dir and fall. Its lamp and disc flash with them.

  function sparks(p, dir, { period = 8, len = 2.6, n = 80, speed = 2.8, color = 0xcfe0ff, floor = at(p.x, p.z), spot = 7 } = {}) {
    const b = { p, dir, period, len, n, speed, phase: rnd() * period, fall: p.y - floor, lamp: lamp(p, color, 1.1, 0), disc: spot ? disc(p.x, p.z, spot, color, 0) : null }; bursts.push(b); return b;
  }
  const flash = (b, t) => { const u = (t + b.phase) % b.period; return u < b.len ? .55 + .45 * Math.sin(t * 61) * Math.sin(t * 37) : 0; };

  const POINT_V = `
    attribute vec4 aS, aD; attribute vec3 aC; uniform float uT, uTall; varying vec3 vC;
    void main() {
      vec3 p = position; float k = 1.;
      if (aD.w > 0.) {
        float u = mod(uT + aS.y, aS.z), age = u - aS.w, life = aD.w;
        p += aD.xyz * age; p.y -= .81 * age * age;
        k = step(0., age) * step(age, life) * pow(1. - clamp(age / life, 0., 1.), 1.2) * 2.4;
      }
      vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv;
      float px = aS.x * uTall * projectionMatrix[1][1] * .5 / max(-mv.z, .1), s = clamp(px * 1.8, aD.w > 0. ? 2.4 : 2.6, 420.);
      gl_PointSize = k > .004 ? s : 0.; if (k < .004) gl_Position = vec4(2., 2., 2., 1.);
      vC = aC * k * 2.4 * clamp(px * 1.8 / s, .3, 1.);
    }`;

  function live() {
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), p = new V(), a = new V(), one = new V(1, 1, 1), off = new THREE.Matrix4().makeScale(0, 0, 0);
    let folk = null, glow = null, pts = null, cur, aC, aP;
    if (walkers.length) folk = [1, -1].map(s => K.copies(S => { const g = local(0, 0, 0, { S }); g.M.makeScale(s * 1.4, 1.4, 1.4); suit(g, { c: 0x9a9890, pose: 'walk' }); }, walkers.map(() => new THREE.Matrix4()), { moving: true }));
    if (discs.length) {
      const g = new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2);
      glow = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, vertexShader: 'varying vec2 vQ; varying vec3 vC; void main() { vQ = position.xz; vC = instanceColor; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 vQ; varying vec3 vC; void main() { float r = max(1. - length(vQ), 0.); gl_FragColor = vec4(vC * r * r * .5, 1.); }' }), discs.length);
      discs.forEach((d, i) => glow.setColorAt(i, d.c)); glow.frustumCulled = false; glow.userData.noShadow = true; glow.renderOrder = 2; K.group.add(glow);
    }
    if (lamps.length) {
      const P0 = [], S0 = [], D0 = [], C0 = [], w = new V();
      for (const l of lamps) { P0.push(l.p.x, l.p.y, l.p.z); S0.push(l.size, 0, 1, 0); D0.push(0, 0, 0, 0); C0.push(l.c.r * l.k, l.c.g * l.k, l.c.b * l.k); }
      for (const b of bursts) for (let i = 0; i < b.n; i++) {
        w.set(span(-1, 1), span(-.7, 1), span(-1, 1)).normalize().multiplyScalar(.75).add(b.dir).multiplyScalar(b.speed * span(.4, 1.2));
        const land = (w.y + Math.sqrt(w.y * w.y + 2 * G * Math.max(b.fall, .1))) / G; P0.push(b.p.x, b.p.y, b.p.z); S0.push(span(.1, .22), b.phase, b.period, rnd() * b.len); D0.push(w.x, w.y, w.z, Math.min(land, span(1.2, 4))); const hot = rnd(); C0.push(1.2, lerp(.55, 1.1, hot), lerp(.2, 1.2, hot));
      }
      const g = new THREE.BufferGeometry(); for (const [k, v, n] of [['position', P0, 3], ['aS', S0, 4], ['aD', D0, 4], ['aC', C0, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, n));
      aP = g.attributes.position; aC = g.attributes.aC; for (const x of [aP, aC]) { x.usage = THREE.DynamicDrawUsage; x.addUpdateRange(0, lamps.length * 3); }
      pts = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 }, uTall: K.light.uTall }, vertexShader: POINT_V, fragmentShader: 'varying vec3 vC; void main() { float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vC * ((1. - smoothstep(.2, 1., r)) * .7 + 1.8 * (1. - smoothstep(0., .4, r))), 1.); }', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      pts.frustumCulled = false; pts.userData.noShadow = true; pts.renderOrder = 3; K.group.add(pts);
    }
    return (t, d = 0) => {
      for (const f of ticks) f(t);
      for (const b of bursts) { const k = flash(b, t); b.lamp.k = k * 1.6; if (b.disc) b.disc.k = k * 1.4; }
      const seen = d < 2200;
      for (let i = 0; i < walkers.length; i++) {
        const w = walkers[i], R = w.L + w.rest, s = (t * w.speed + w.phase) % (2 * R), back = s >= R, u = Math.min(1, Math.max(0, (back ? s - R : s) / w.L)), v = back ? 1 - u : u, going = u < 1;
        w.c.getPointAt(v, p); w.c.getPointAt(Math.min(1, v + .01), a); if (v > .985) { w.c.getPointAt(.98, a); a.subVectors(p, a); } else a.sub(p); if (back) a.negate();
        const hop = going ? Math.abs(Math.sin(t * 2.4 + i)) * .22 : 0, y = (w.free ? p.y : Math.max(p.y, at(p.x, p.z))) + hop, turn = Math.atan2(a.x, a.z) + (going ? 0 : .7 * Math.sin(t * .5 + i));
        e.set(.06, turn, 0); q.setFromEuler(e); M.compose(p.setY(y), q, one);
        const foot = Math.floor((t * 2.4 + i) / Math.PI) % 2; if (seen) for (let k = 0; k < 2; k++) folk[k].setMatrixAt(i, k === foot ? M : off);
        w.lamp.p.set(.28, 2.8, .48).applyMatrix4(M); if (w.disc) { w.disc.x = p.x + Math.sin(turn) * 3; w.disc.z = p.z + Math.cos(turn) * 3; w.disc.y = w.free ? y - hop : at(w.disc.x, w.disc.z); }
      }
      if (folk) for (const m of folk) { m.visible = seen; if (seen) m.instanceMatrix.needsUpdate = true; }
      if (glow) { discs.forEach((d, i) => { M.makeScale(d.r, 1, d.r).setPosition(d.x, d.y + .25, d.z); glow.setMatrixAt(i, M); _c.copy(d.c).multiplyScalar(d.k); glow.setColorAt(i, _c); }); glow.instanceMatrix.needsUpdate = glow.instanceColor.needsUpdate = true; }
      if (pts) { lamps.forEach((l, i) => { aP.setXYZ(i, l.p.x, l.p.y, l.p.z); aC.setXYZ(i, l.c.r * l.k, l.c.g * l.k, l.c.b * l.k); }); aP.needsUpdate = aC.needsUpdate = true; pts.material.uniforms.uT.value = t; }
    };
  }

  // A soft light that lies on the ground, draped over its relief, whose strength changes: set(k). r is its radius, color a hex
  // or linear [r, g, b], fall its strength over 0 (middle) to 1 (rim).

  function wash(x, z, r, color, { rings = 8, n = 28, fall = u => (1 - u) ** 2 } = {}) {
    const p = [], k = [], pt = (i, j) => P(x + Math.cos(i / n * TAU) * r * j / rings, .3, z + Math.sin(i / n * TAU) * r * j / rings), f = j => fall(j / rings);
    for (let j = 0; j < rings; j++) for (let i = 0; i < n; i++) { quad(p, pt(i, j), pt(i, j + 1), pt(i + 1, j + 1), pt(i + 1, j)); k.push(f(j), f(j + 1), f(j + 1), f(j), f(j + 1), f(j)); }
    const m = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)).setAttribute('color', new THREE.Float32BufferAttribute(k.flatMap(v => [v, v, v]), 3)), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }));
    const base = Array.isArray(color) ? new THREE.Color().setRGB(...color) : new THREE.Color(color); m.userData.noShadow = true; m.renderOrder = 2; K.group.add(m); m.visible = false;
    return v => { m.visible = v > .004; m.material.color.copy(base).multiplyScalar(v); };
  }

  return { span, pick, wrap, step, quad, soup, noise, local, frame, curl, wedge, near, fine, shell, rooms, wreck, crater, scorch, strip, print, rubble, trenches, frost, signs, suit, person, crawler, camp, ground, walk, lamp, disc, sparks, wash, live, ticks, FLARE };
}

// ---------- the city ----------

export default async function build(K) {
  const { THREE, V, P, at, rnd, lerp, TAU } = K, [X, Z] = K.center, W = war(K, { mid: 1500, close: 900 }), { span, pick, wrap, local, frame, near, fine } = W, D = Math.PI / 180;
  const sign = W.signs(), JADE = 0x8fa598, WALL = 0x9b9284, VERMILION = 0x9a3b2c, DARK = 0x141518, GOLD = 0xb08a3c;

  K.place({
    name: 'Xiangong City Ruins', kicker: 'Ruins of the War', district: site.district, at: P(X, 120, Z),
    view: { get dist() { return innerWidth < innerHeight ? 1800 : 1100; }, az: 14, pol: 69 },
    text: [
      'China built its lunar colony at Xiangong City, and the War left it in ruins. Bare ribs are all that is left of the great dome. The central tower had eighteen tiers with flared eaves until it snapped, and its upper half now lies across the dome wall. Stripped apartment blocks lean over the old streets, and smaller domes stand cracked around the edge.',
      'The fighting began when rebels seized the launch track. Commandos took it back, Beijing sent an army, and the war here went on for years after the air was gone. The avenue still runs in from the south, past pairs of stone lions and through a gate whose name board hangs by one end.',
      'Scavengers are the only people here now. They camp under the ribs and sell the metal they cut in the Docklands. A woman runs a tea stall under paper lanterns in front of the tower, and she serves in cups from the city museum.',
    ],
  });

  // ---------- the great dome ----------

  // The panes are gone but for a few shards low on the wall. The ribs stand highest in the northeast. The tower fell to
  // the west-southwest (FALL) and took that side with it.

  const C = [X, Z - 60], R = 330, H = 178, FALL = 153 * D, T = [C[0] + 20, C[1] - 40], u = [Math.cos(FALL), Math.sin(FALL)];
  const hurt = a => Math.abs(wrap(a - FALL - .04));
  const great = W.shell(...C, R, H, {
    NA: 48, NV: 10, wall: 16, ribs: 2, rw: 2.7, px: 1.3, thick: .8, out: 0xa8bdb6, inner: 0x7d918b, kind: 2, rib: 0xb9b6ab, floor: 0x46423c, fray: 1.5, panes: 1,
    kept: (a, v) => hurt(a) > .95 && (rnd() < .5 * Math.max(0, .72 - v * 1.9) || (v < .75 && W.noise(a * 1.7, 2) + .2 * W.noise(v * 9, a) > .42 + v * .4)),
    ribsTo: a => { const h = hurt(a); return h < .55 ? .04 + .1 * rnd() : h < 1.15 ? span(.1, .34) : h < 1.75 ? span(.28, .62) : Math.min(1, .62 + .2 * (h - 1.6) + .22 * W.noise(a * 3, 1)); },
    gate: a => hurt(a) < .3 ? .2 : hurt(a) < .62 ? .6 : Math.abs(wrap(a - Math.PI / 2)) < .07 ? 0 : 1,
  });

  await K.rest();

  // The avenue's portal through the wall: a frame, a blast door stuck half open and hazard stripes.

  { const f = local(C[0], at(C[0], C[1] + R) - 1, C[1] + R), n = f.to(near); for (const s of [-1, 1]) { f.box(s * 25, 0, 0, 7, 25, 9, { color: 0x857c70, kind: 5 }); n.box(s * 20.8, 0, 3.4, 1.4, 19, 1.4, { color: 0xc8962a, kind: 7 }); n.box(s * 25, 25, 0, 9, 1.4, 11, { color: JADE }); }
    f.box(0, 20, 0, 58, 6, 8, { color: 0x857c70, kind: 5 }); n.box(0, 26, 0, 62, 1.6, 11, { color: JADE }); n.box(-15, 0, 0, 12, 19.6, 2.2, { color: 0x5b6062, kind: 2 }); n.box(-9.4, 0, 1.4, .8, 19, .6, { color: 0xc8962a, kind: 7 }); f.sub(17, 1, 9, { rx: -1.2, ry: .3 }).to(near).box(0, 0, 0, 12, 19, 2, { color: 0x5b6062, kind: 2 }); }

  // ---------- the tower ----------

  // Octagonal tiers with flared eaves, eighteen when it was whole. tier() builds number i from height y up in a frame.
  // Close up a tier has window bars, a balcony with a rail, brackets under the eaves and a bell at each corner.

  const TH = 27, wide = i => 50 - i * 2.1;
  const tier = (f, i, y, broken = 0) => {
    const r = wide(i), h = TH, body = { color: i % 4 === 3 ? 0x7f8d86 : WALL, kind: 4, seg: 8, gloss: .15 }, n = f.to(near), g = f.to(fine), half = Math.PI / 8;
    f.drum(0, y, 0, r * .86, r * .82, h - 3, body);
    for (let k = 0; k < 3; k++) f.drum(0, y + 4 + k * 6.6, 0, r * .885, r * .875, 2.7, { color: DARK, seg: 8, gloss: .5, open: true });
    for (let k = 0; k < 8; k++) {
      const a = (k + .5) / 8 * TAU, c = [Math.sin(a) * r * .87, Math.cos(a) * r * .87]; f.bar([c[0], y, c[1]], [c[0], y + h - 3, c[1]], 1.15, { color: VERMILION, seg: 4 });
      const m = k / 8 * TAU, L = r * .86 * Math.sin(half), e = n.sub(0, y, 0, { ry: -m }), d = r * .88 * Math.cos(half);
      for (const q of [-.75, -.5, -.25, 0, .25, .5, .75]) if (rnd() < .85) e.box(q * L, 3.4, d + .3, .35, 17, .35, { color: 0x6f2f25 });
      for (const q of [3.6, 10.2, 16.8]) e.box(0, q, d + .3, L * 1.9, .5, .7, { color: 0xb3a994 });
      if (rnd() < .6) e.box(span(-.7, .5) * L, 4 + pick([0, 6.6, 13.2]), d + .36, L * .24, 2.7, .2, { color: pick([0x8a7a5a, 0x5d6a66, 0x3b3f42]) });
      e.box(0, .4, d + 1.8, L * 2.1, .5, 3.6, { color: 0x857c70 }); if (!broken || rnd() < .4) { for (const q of [1.1, 2]) g.sub(0, y, 0, { ry: -m }).box(0, q, d + 3.4, L * 2.1, .16, .16, { color: VERMILION }); }
      if (broken) continue;
      for (const q of [-.7, -.23, .23, .7]) { e.box(q * L, h - 6.6, d + 1.6, .9, 1.1, 3.6, { color: 0x3e6a62 }); e.box(q * L, h - 5.6, d + 2.4, 2.4, .7, 1, { color: GOLD }); }
    }
    if (broken) return;
    f.drum(0, y + h - 4.4, 0, r * 1.16, r * .8, 4, { color: JADE, seg: 8, gloss: .3 });
    for (let k = 0; k < 8; k++) { const a = (k + .5) / 8 * TAU, c = q => [Math.sin(a) * r * q, Math.cos(a) * r * q], p = c(1.04), e = c(1.3); f.bar([p[0], y + h - 3.6, p[1]], [e[0], y + h - .4, e[1]], .9, { r1: .25, color: JADE, seg: 4 }); if (rnd() < .7) { const b = c(1.25); g.drum(b[0], y + h - 3.6, b[1], .7, .35, 1.4, { color: GOLD, gloss: .7, seg: 7 }); g.bar([b[0], y + h - 2.2, b[1]], [b[0], y + h - .8, b[1]], .07, { color: 0x2a2a2a, seg: 3 }); } for (const w of [-.24, -.12, 0, .12, .24]) { const q = b => [Math.sin(a + Math.PI / 8 + w * 1.4) * r * b, Math.cos(a + Math.PI / 8 + w * 1.4) * r * b], s = q(.8), z = q(1.1); n.bar([s[0], y + h - .3, s[1]], [z[0], y + h - 3.9, z[1]], .28, { color: 0x6f857a, seg: 3 }); } }
  };
  const base = at(...T);
  { const f = local(T[0], base - 1, T[1], { ry: .2, rz: .035, rx: -.02 }), n = f.to(near);
    f.drum(0, 0, 0, 74, 66, 7, { color: WALL, kind: 5, seg: 8 }); f.drum(0, 7, 0, 60, 54, 5, { color: 0x857c70, kind: 5, seg: 8 });
    for (let k = 0; k < 64; k++) { if (rnd() < .24) continue; const a = k / 64 * TAU, q = 63 * (Math.cos(Math.PI / 8) / Math.cos(((a + Math.PI / 8) % (Math.PI / 4)) - Math.PI / 8)); n.box(Math.sin(a) * q, 7, Math.cos(a) * q, .7, 2.6, .7, { color: 0xb3a994 }); }
    for (let k = 0; k < 10; k++) n.box(0, k * .7, 78 - k * 1.6, 18, .7, 2, { color: k % 2 ? 0x9d9484 : 0x8b8274 });
    for (const s of [-1, 1]) { n.box(s * 11, 0, 74, 3, 5, 6, { color: 0x857c70, kind: 5 }); n.add(new THREE.IcosahedronGeometry(1.7, 1).translate(s * 11, 6.6, 75), { color: 0x7d857c }); n.add(new THREE.IcosahedronGeometry(1.2, 1).translate(s * 11, 8.4, 76.4), { color: 0x7d857c }); }
    n.box(0, 12, 45.6, 14, 15, 1, { color: DARK }); n.box(0, 27, 46, 18, 2, 2.4, { color: GOLD }); for (const s of [-1, 1]) n.box(s * 8, 12, 46, 1.6, 15, 2, { color: VERMILION });
    for (let i = 0; i < 10; i++) tier(f, i, 11 + i * TH, i === 9);

    await K.rest();

    // The break: a crown of torn columns and floor plates above the last tier, with cables that hang down the front.

    const y = 11 + 10 * TH - 3;
    for (let k = 0; k < 34; k++) { const a = k / 34 * TAU, r = wide(10) * span(.6, .85), l = span(6, 40) * (.5 + .5 * Math.cos(a - 2)); f.bar([Math.sin(a) * r, y - 2, Math.cos(a) * r], [Math.sin(a) * r * 1.1 + span(-3, 3), y + 3 + l, Math.cos(a) * r * 1.1 + span(-3, 3)], .9, { r1: .35, color: k % 3 ? WAR.steel : VERMILION, seg: 4 }); }
    f.add(new THREE.CylinderGeometry(20, 22, 1.4, 8, 1, false, 1, 4.2).rotateX(.24).translate(0, y + 8, 0), { color: WAR.torn, kind: 2 }); f.add(new THREE.CylinderGeometry(17, 20, 1, 8, 1, false, 2, 2.6).rotateX(.4).translate(0, y + 20, 3), { color: 0x77736b, kind: 2 });
    for (let k = 0; k < 9; k++) { const a = span(-.9, .9), q = wide(10) * .8, p = f.pt(Math.sin(a) * q, y + 2, Math.cos(a) * q); near.sag(p, f.pt(Math.sin(a) * (q + 7), y - span(20, 70), Math.cos(a) * (q + 7)), .14, .03, 3, { px: .7, gone: 1600, color: 0x232323 }); } }

  // The upper half in three pieces along the fall: one leans on the stump's foot, one bridges the dome wall, and the
  // crown plowed into the plain. Floors show at each broken end.

  const lay = (d, h, tilt, i0, n, side = 0) => {
    const x = T[0] + u[0] * d - u[1] * side, z = T[1] + u[1] * d + u[0] * side, dir = new V(u[0] * Math.cos(tilt), Math.sin(tilt), u[1] * Math.cos(tilt)), q = new THREE.Quaternion().setFromUnitVectors(new V(0, 1, 0), dir);
    const f = frame(new THREE.Matrix4().compose(new V(x, at(x, z) + h, z), q, new V(1, 1, 1))), g = f.to(near);
    for (let k = 0; k < n; k++) tier(f, i0 + k, k * TH, k === n - 1 && i0 + k < 17);
    f.drum(0, -.4, 0, wide(i0) * .8, wide(i0) * .8, 1, { color: DARK, seg: 8 });
    for (let k = 0; k < 20; k++) { const a = k / 20 * TAU, r = wide(i0) * .78; f.bar([Math.sin(a) * r, 1, Math.cos(a) * r], [Math.sin(a) * r * 1.05 + span(-2, 2), -span(3, 14), Math.cos(a) * r + span(-2, 2)], .7, { r1: .25, color: WAR.torn, seg: 4 }); }
    for (let k = 0; k < 9; k++) g.box(span(-.5, .5) * wide(i0), -span(2, 5), span(-.5, .5) * wide(i0), span(3, 12), span(3, 6), span(.6, 1.2), { color: pick([0x7a6a4a, 0x5d6a66, 0x8c6f5c, 0x77736b]), kind: 5 });
    return f;
  };
  await K.rest();
  const lean = lay(82, 82, -.56, 10, 3), bridge = lay(226, 24, -.07, 13, 3, 6);
  await K.rest();
  { const f = lay(350, 19, -.07, 16, 2, -14), y = 2 * TH;
    f.drum(0, y, 0, 17, 5, 15, { color: JADE, seg: 8, gloss: .3 }); f.bar([0, y + 14, 0], [0, y + 62, 0], 1.6, { r1: .5, color: GOLD, gloss: .8, seg: 8 });
    for (let k = 0; k < 6; k++) f.drum(0, y + 20 + k * 5, 0, 5.4 - k * .6, 5.4 - k * .6, 1.3, { color: GOLD, gloss: .8, seg: 10 }); }

  // The furrow the crown plowed.

  await K.rest();
  await W.trenches([{ line: [262, 300, 340, 384, 428, 466].map((d, i) => { const k = -8 + (i % 2 ? 5 : -4); return [T[0] + u[0] * d - u[1] * k, T[1] + u[1] * d + u[0] * k]; }), w: 10, h: 5 }]);
  await K.rest();
  W.rubble(T[0] + u[0] * 230, T[1] + u[1] * 230, 170, 170, { s0: 1.5, s1: 6.5, colors: [0x4d4a46, WALL, JADE, 0x625e57] });

  // ---------- blocks under the dome ----------

  // Slab towers stripped to floors and columns. Each leans its own way, and the upper floors went on one side. The tea
  // stall keeps an open square in front of it, so it shows from the avenue.

  const STALL = [T[0] + 12, T[1] + 88];
  const clear = (x, z, m) => { const dx = x - T[0], dz = z - T[1], l = dx * u[0] + dz * u[1], s = Math.abs(-dx * u[1] + dz * u[0]); return Math.hypot(dx, dz) > 78 + m && (l < 0 || s > 40 + m) && Math.abs(x - X) > 16 + m * .6 && !(Math.abs(x - STALL[0]) < 36 + m && z > STALL[1] - 20 && z < STALL[1] + 58 + m); };
  const husk = (x, z, w, d, n, ry, o = {}) => {
    const f = local(x, at(x, z) - 1, z, { ry, rx: o.rx ?? span(-.05, .05), rz: o.rz ?? span(-.05, .05) }), g = f.to(fine), fh = 6.4, cut = Math.floor(n * span(.45, .8)), c = pick([WALL, 0x877f74, 0x8f9a94, 0xa0826c]), room = [0x7d5a4a, 0x5c7470, 0x8a7f58, 0x6a5f78];
    f.box(w * .1, 0, -d * .1, w * .26, n * fh * span(.9, 1.06), d * .34, { color: 0x6c675f, kind: 5 });
    for (let k = 0; k <= n; k++) {
      const q = k > cut ? span(.35, .75) : 1, sx = k > cut ? -w * (1 - q) / 2 : 0, y = k * fh;
      f.add(new THREE.BoxGeometry(w * q, .9, d).rotateZ(k > cut ? span(-.05, .02) : 0).translate(sx, y, 0), { color: 0x7b766d, kind: 2 });
      g.box(sx, y - .1, 0, w * q + .7, .35, d + .7, { color: 0xa79f90 });
      if (k > cut) for (let m = 0; m < 4; m++) { const b = sx + w * q / 2, e = span(-.45, .45) * d; g.bar([b, y, e], [b + span(1, 4), y - span(-1, 2.5), e + span(-1, 1)], .12, { color: WAR.rust, seg: 3 }); }
      if (k === n) continue;
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) if (a < 0 || k < cut) f.box(a * w * .47, y, b * d * .47, 1.3, fh, 1.3, { color: 0x5b5751 });
      if (rnd() < .7) g.box(sx + span(-.3, .3) * w * q, y + .4, 0, .4, fh * span(.4, .9), d * .8, { color: pick(room), kind: 5 });
      if (k < cut && rnd() < .045) { const p = f.pt(sx, y + 3, d * .3); g.box(sx, y + 5.6, d * .3, 2, .3, 1, { color: 0xffb561, glow: 2.4 }); g.box(sx, y + .5, d * .12, w * .6, 5.4, .2, { color: 0xb07a4a, glow: .55 }); K.beacon(p, 0xffb561, { size: 1, mode: rnd() < .3 ? 'flicker' : 'steady' }); }
      if (rnd() < .5) g.box(sx, y + .4, span(-.3, .3) * d, w * q * .7, fh * span(.4, .9), .4, { color: pick(room), kind: 5 });
      for (const [a, b] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
        if (!(rnd() < (k < cut ? .78 : .3) && (a <= 0 || k < cut))) continue;
        f.box(sx + a * w * q * .485, y + .45, b * d * .485, a ? .8 : w * q * .92, fh * .5, a ? d * .92 : .8, { color: c, kind: 5 });
        if (a) { if (rnd() < .5) g.box(sx + a * (w * q * .485 + .9), y + 1.2, span(-.3, .3) * d, 1.2, 1.4, 2, { color: 0xa7aca8, kind: 2 }); continue; }
        const m = Math.max(2, Math.round(w * q / 6)), v = w * q * .92 / m;
        for (let e = 0; e <= m; e++) if (rnd() < .8) g.box(sx + (e - m / 2) * v, y + 3.6, b * d * .485, .3, fh - 4.2, .4, { color: 0x5f6462 });
        if (rnd() < .45) { const e = sx + (Math.floor(rnd() * m) + .5 - m / 2) * v; g.box(e, y + .3, b * (d * .485 + 1.4), v * .86, .3, 2.4, { color: 0x8b8274 }); for (const h of [1.1, 1.9]) g.box(e, y + h, b * (d * .485 + 2.5), v * .86, .14, .14, { color: VERMILION }); if (rnd() < .4) g.box(e, y + .6, b * (d * .485 + 1.8), v * .5, 1.7, .06, { color: pick([0x9a4a44, 0x5a7a8a, 0xb0a468]) }); }
      }
    }
    g.box(-w * .46, 0, d * .52, .5, n * fh * .8, .5, { color: WAR.rust }); if (rnd() < .6) g.drum(-w * .2, n * fh + .8, 0, 2.2, 2.2, 3.4, { color: 0x7d8486, seg: 10 });
    return f;
  };
  const spots = [[-150, -210, 40, 26, 17], [-60, -250, 34, 24, 12], [80, -240, 44, 24, 22], [170, -170, 34, 28, 25], [235, -90, 36, 24, 14], [205, 20, 42, 26, 19], [130, 110, 34, 24, 11], [-240, -120, 34, 26, 10], [70, 190, 30, 24, 8], [-90, 190, 30, 22, 9], [-150, 140, 34, 22, 6]];
  spots.forEach(([x, z, w, d, n], i) => { const f = husk(C[0] + x, C[1] + z, w, d, n, Math.atan2(z, x) + Math.PI / 2, i === 3 ? { rz: .16, rx: .03 } : {}); if (i % 2 === 0) sign.add(['月光饭店', '人民医院', '第三区', '电影院', '氧气', '银行'][i / 2 % 6], { M: f.M.clone().multiply(new THREE.Matrix4().makeTranslation(w * .3, Math.min(n * 3.6, 60), d * .56 + 3)), size: 8, color: '#c4452f', down: true, plate: 0x2a2f30 }); });

  await K.rest();

  // Low houses on the city's grid: roofless walls round a dark floor, with doors, sills, a coping and what stood inside.

  for (let gx = -8; gx <= 8; gx++) for (let gz = -8; gz <= 8; gz++) {
    const x = C[0] + gx * 34 + span(-3, 3), z = C[1] + gz * 34 + span(-3, 3), w = span(17, 27), d = span(17, 27);
    if (Math.hypot(gx, gz) * 34 > R - 34 || !clear(x, z, 12) || spots.some(s => Math.hypot(C[0] + s[0] - x, C[1] + s[1] - z) < 34)) continue;
    const y = at(x, z) + .4, h = span(6, 20) * (rnd() < .2 ? 1.6 : 1), c = pick([WALL, 0x877f74, 0x7c837f, 0x8c6f5c]), yaw = span(-.06, .06), f = local(x, y, z, { ry: yaw }), g = f.to(fine);
    f.box(0, -1, 0, w - 1, 2.4, d - 1, { color: 0x2a2826 });
    for (const [a, b] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) if (rnd() < .86) {
      const L = a ? d - 1.6 : w + 1.2, k = h * span(.35, 1.05), e = f.sub(a * w / 2, 0, b * d / 2, { ry: K.face(a, b) }), v = e.to(fine); e.box(0, -1, 0, L, k, 1.4, { color: c, kind: 5 });
      if (k < 5) continue;
      await K.rest();
      v.box(0, k - 1.2, 0, L + .4, .5, 2, { color: 0xa79f90 }); const door = span(-.25, .25) * L; v.box(door, 1.4, .65, 2, 3, .3, { color: DARK }); v.box(door, 4.4, .9, 2.8, .3, 1, { color: VERMILION });
      await K.rest();
      for (const q of [-.36, .36]) if (Math.abs(q * L - door) > 3) { v.box(q * L, 2.4, .65, 2.4, 1.8, .3, { color: DARK, gloss: .5 }); v.box(q * L, 2.1, .9, 3, .3, .8, { color: 0xb3a994 }); v.box(q * L, 2.4, .85, .16, 1.8, .16, { color: 0x6f7472 }); }
    }
    if (rnd() < .5) g.box(span(-.2, .2) * w, 1, 0, .6, h * .4, d * .8, { color: pick([0x7d5a4a, 0x5c7470, 0x8a7f58]), kind: 5 });
    for (let k = 0; k < 3; k++) g.box(span(-.35, .35) * w, 1.2, span(-.35, .35) * d, span(1, 3), span(.7, 2.4), span(1, 2), { color: pick([0x6b4d38, 0x59636a, 0x8a8272, 0x9a3b2c]) });
    if (rnd() < .4) { const r = f.sub(0, h * .4, 0, { rz: span(-.7, .7) }); r.box(0, 0, 0, w * .9, .9, d * .8, { color: JADE, kind: 2 }); for (let k = -4; k <= 4; k++) r.to(fine).box(k * w * .1, .9, 0, .4, .35, d * .8, { color: 0x7b9185 }); }
  }
  W.rubble(...C, R - 20, 150, { s0: .8, s1: 4, colors: [0x4d4a46, WALL, JADE, 0xa8bdb6] });

  // ---------- eight lesser domes ----------

  // They stood round the great dome like the eight signs round a compass, on a ring corridor. Each had its own use, and no
  // two broke alike.

  const Q = 585, ring = [], USES = ['works', 'market', 'bunks', 'hydro', 'clinic', 'command', 'baths', 'school'], FATE = ['split', 'punched', 'torn', 'flat', 'dark', 'split', 'torn', 'flat'];
  for (let i = 0; i < 8; i++) {
    const a = (i + .5) / 8 * TAU, x = X + Math.cos(a) * Q, z = Z - 40 + Math.sin(a) * Q * .92, r = [86, 64, 78, 92, 60, 82, 70, 96][i], hit = [2.6, 1.2, .9, 2, 1.7, 5.2, 1, .4][i];
    ring.push([x, z, r]);
    W.wreck(x, z, r, { fate: FATE[i], hit, bad: [1.5, 1.9, 1.1, 2.7, .8, 2.2, 3, 1.6][i], use: USES[i], lit: [.7, .6, 0, 0, .5, 0, .6, 0][i], h: [.72, .8, .6, .7, .78, .66, .7, .74][i], out: [WAR.crete, 0x8e9a93, 0xa3917c][i % 3], rib: 0x5c5955 });
    await K.rest();
    const b = Math.PI / 2 - .5; if (i % 2 || i === 2) sign.add('一二三四五六七八'[i] + '号穹顶', { at: new V(x + Math.cos(b) * (r + 11), at(x, z) + 5, z + Math.sin(b) * (r + 11)), yaw: -.5, size: 6.4, color: '#7c2a20', plate: 0xb3a994, posts: 5 });
  }

  // Corridors lie in pieces, with torn collars. The run past the gate stops short of the avenue on both sides.

  const collar = (x, z, a) => { const f = local(x, at(x, z) + 3.4, z, { ry: a, S: near }); f.add(new THREE.TorusGeometry(5.3, .7, 5, 16), { color: 0x5b6062 }); for (let k = 0; k < 9; k++) { const b = rnd() * TAU; f.bar([Math.cos(b) * 5, Math.sin(b) * 5, 0], [Math.cos(b) * span(3, 6.4), Math.sin(b) * span(3, 6), span(1, 3.4)], .3, { r1: .08, color: WAR.torn, seg: 4 }); } f.add(new THREE.CircleGeometry(4.8, 14).translate(0, 0, .1), { color: 0x0c0d0f }); };
  const tubes = (a, b, r0, r1, n, open = () => true) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), e = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], p = q => [a[0] + e[0] * q, a[1] + e[1] * q]; let q = r0; for (let i = 0; i < n && q < L - r1; i++) { let l = Math.min(L - r1, q + span(34, 90)); const hit = [q, (q + l) / 2, l].some(v => !open(...p(v))); if (hit) while (l > q && !open(...p(l))) l -= 4; if (l - q > 10 && open(...p(q))) { K.tube([p(q), p(l)], 5, { band: 0, nodes: false, color: 0x8d8b85, kind: 5 }); if (l < L - r1 - 1) collar(...p(l), K.face(...e)); if (q > r0) collar(...p(q), K.face(-e[0], -e[1])); if (rnd() < .6) W.rubble(...p(l + 8), 18, 8, { s1: 2.6 }); } q = Math.max(l, q + 10) + (hit ? 4 : span(5, 34)); } };
  ring.forEach((a, i) => { tubes(a, ring[(i + 1) % 8], a[2] + 4, ring[(i + 1) % 8][2] + 4, i < 2 ? 40 : 9, i === 1 ? x => Math.abs(x - X) > 78 : i ? undefined : (x, z) => Math.hypot(x - X - 372, z - Z - 352) > 66); const r = [C[0], C[1], R]; if (i !== 3) tubes(a, r, a[2] + 4, R + 6, 5); });

  await K.rest();

  // ---------- the gate and the avenue ----------

  // A gate of three bays closes the avenue on the south. The right roof has come down, and the name board hangs by one end.

  const gz = Z + 452, gy = at(X, gz);
  { const f = local(X, gy - 1, gz), n = f.to(near), col = { color: VERMILION, kind: 5, seg: 12 };
    for (const [x, h] of [[-41, 34], [-17, 47], [17, 47], [41, 21]]) { f.drum(x, 0, 0, 3, 2.6, h, col); f.box(x, 0, 0, 10, 4.5, 14, { color: WALL, kind: 5 }); n.box(x, 4.5, 0, 8, 1.6, 11, { color: 0xb3a994 }); n.drum(x, 6.1, 0, 4, 3.4, 1.2, { color: 0xb3a994, seg: 12 }); n.box(x, 1.2, 7, 7, 2, .3, { color: 0x7d7668 }); if (h > 30) for (const y of [h - 4, h - 9]) n.drum(x, y, 0, 3.1, 3.1, .8, { color: GOLD, seg: 12, gloss: .6 }); for (const s of [-1, 1]) n.add(new THREE.CapsuleGeometry(1.3, 4, 3, 8).rotateX(s * .42).translate(x, 7.6, s * 5.4), { color: 0xa39a88 }); }
    const roof = (x, y, w, tilt = 0) => {
      const g = f.sub(x, y, 0, { rz: tilt }), m = g.to(near); g.box(0, -4, 0, w * .92, 4, 5, { color: 0x3e6a62, kind: 2 }); for (const s of [-1, 1]) g.add(new THREE.BoxGeometry(w * 1.12, .9, 9).rotateX(s * .52).translate(0, 2, s * 3.8), { color: JADE, gloss: .3 });
      g.bar([-w * .56, 4.4, 0], [w * .56, 4.4, 0], .9, { color: GOLD, gloss: .7 }); for (const s of [-1, 1]) g.bar([s * w * .55, 3.6, 0], [s * w * .66, 8.6, 0], 1, { r1: .3, color: JADE, seg: 5 });
      for (let k = Math.ceil(-w * .54 / 1.8); k <= w * .54 / 1.8; k++) for (const s of [-1, 1]) if (rnd() < .93) m.bar([k * 1.8, 4.5, s * .4], [k * 1.8, .1, s * 7.8], .34, { color: 0x7b9185, seg: 5 });
      for (let k = Math.ceil(-w * .42 / 4); k <= w * .42 / 4; k++) for (const s of [-1, 1]) { m.box(k * 4, -3.4, s * 3.6, .9, 1.2, 3, { color: VERMILION }); m.box(k * 4, -2.2, s * 4.6, 2.6, .8, 1, { color: GOLD }); m.box(k * 4, -1.4, s * 5.4, .9, .9, 2.4, { color: 0x4f8a80 }); }
      for (let k = 0; k < 4; k++) m.ball(w * (.3 + k * .06) * (tilt ? -1 : 1), 5.6, 0, .6, { color: GOLD, seg: 6 });
    };
    f.box(0, 34, 0, 36, 3, 4, { color: VERMILION, kind: 2 }); f.box(-29, 27, 0, 26, 3, 4, { color: VERMILION, kind: 2 }); for (const [x, y, w] of [[0, 34, 32], [-29, 27, 22]]) for (const s of [-1, 1]) for (let k = -3; k <= 3; k++) n.box(x + k * w / 7, y + .8, s * 2.05, w / 9, 1.5, .25, { color: k % 2 ? GOLD : 0x3e6a62 });
    roof(0, 51, 42); roof(-30, 37, 30); roof(34, 7, 30, -.62); W.rubble(X + 36, gz + 8, 24, 26, { s0: .5, s1: 2, colors: [JADE, VERMILION, WALL] });
    const g = f.sub(1, 40.5, 3.2, { rz: -.2 }), m = g.to(near); g.box(0, -4.6, 0, 30, 9.2, .8, { color: 0x1f3a37, glow: .12 }); for (const y of [-5, 4.4]) m.box(0, y, .2, 31, .8, 1.2, { color: GOLD }); for (const s of [-1, 1]) m.box(s * 15.2, -5, .2, .8, 10.2, 1.2, { color: GOLD }); f.to(near).bar([-14, 46, 3], [-13.6, 47.4, 3], .2, { color: 0x232323 });
    sign.add('仙宫城', { M: g.M.clone().multiply(new THREE.Matrix4().makeTranslation(0, -4.1, .7)), size: 8.2, color: '#a5843c', lit: true }); }

  // A scavengers' floodlight on the ground shows the name board.

  { const f = local(X + 6, at(X + 6, gz + 22), gz + 22); f.box(0, 0, 0, 1.6, 1.2, 1.2, { color: 0x3a3b3c }); f.box(0, .5, -.62, 1.3, .6, .1, { color: 0xfff0d0, glow: 3 }); K.pool(X, gz + 4, 46, .8, [1, .86, .66]); }

  // Paving with a carved middle strip, lantern posts and stone lions.

  K.beam(P(X, .1, gz + 40), P(X, .1, C[1] + R + 4), 26, .5, { color: 0x5f5b54, kind: 2 });
  for (let z = gz + 36; z > C[1] + R + 8; z -= 6) { for (const s of [-1, 1]) if (rnd() < .85) near.box(X + s * 8, at(X, z) + .3, z, 9.4, .22, 5.4, { color: pick([0x6d685f, 0x656058, 0x757066]), yaw: span(-.02, .02) }); near.box(X, at(X, z) + .3, z, 5, .34, 5.6, { color: 0x857d6d }); for (const s of [-1, 1]) near.box(X + s * 13.4, at(X, z) + .1, z, 1, .9, 5.8, { color: 0x8b8274 }); }
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) {
    const z = gz - 14 - i * 15, x = X + s * 19, y = at(x, z); if (z < C[1] + R + 8) continue;
    if (rnd() < .3) { local(x, y + 1.2, z, { ry: rnd() * 6, rx: Math.PI / 2 }).drum(0, 0, 0, 1.6, 1.3, 13, { color: WAR.crete, seg: 8 }); continue; }
    K.drum(x, y - .5, z, 1.7, 1.3, 14, { color: WAR.crete, seg: 8 }); K.drum(x, y + 13.6, z, 2.6, 1.2, 2.6, { color: JADE, seg: 8 }); near.box(x, y - .3, z, 4.4, 1.6, 4.4, { color: 0x857c70 }); near.drum(x, y + 10.4, z, 1.9, 1.9, 2.6, { color: 0x2a2320, seg: 8 }); for (let k = 0; k < 8; k++) near.box(x + Math.cos(k / 8 * TAU) * 1.95, y + 10.4, z + Math.sin(k / 8 * TAU) * 1.95, .3, 2.6, .3, { color: VERMILION });
  }

  // The jade rabbit sits west of the avenue with its pestle, cut in planes from gray-green stone. A crack runs from the
  // stump of the lost ear, which lies in the dust behind it.

  { const x = X - 92, z = Z + 398, f = local(x, at(x, z), z, { ry: -.45 }), n = f.to(near), J = [0x66736a, 0x5e6b63, 0x6e7a70], cut = { color: 0x39443e }, dust = { color: WAR.soil };
    const rock = (a, b, c, p, q, r, rx = 0, rz = 0, i = 0, o = {}) => { const g = new THREE.IcosahedronGeometry(1, 2).scale(p, q, r), t = g.attributes.position; for (let k = 0; k < t.count; k++) { const m = 1 + .035 * Math.sin(t.getX(k) * 2.3 + t.getY(k) * 1.7 + a) * Math.cos(t.getZ(k) * 1.9 + b); t.setXYZ(k, t.getX(k) * m, t.getY(k) * m, t.getZ(k) * m); } g.computeVertexNormals(); f.add(g.rotateX(rx).rotateZ(rz).translate(a, b, c), { color: J[i % 3], gloss: .12, kind: 0, ...o }); };
    f.drum(0, -1, 0, 27, 24, 6, { color: WALL, kind: 5, seg: 8 }); n.drum(0, 4.6, 0, 25.4, 25.4, .9, { color: 0xb3a994, seg: 8 }); n.drum(0, .4, 0, 28, 27.6, 1.2, { color: 0x857c70, seg: 8 });
    for (let k = 0; k < 24; k++) { const a = (k + .5) / 24 * TAU, q = 25.8; n.box(Math.sin(a) * q, 1.9, Math.cos(a) * q, 3.4, 1.8, .7, { color: k % 2 ? 0x7d7668 : 0xa39a88, yaw: -a }); if (k % 2) n.ball(Math.sin(a) * 23, 6, Math.cos(a) * 23, .7, { color: k === 5 ? 0xffc27a : 0x3a3d3c, glow: k === 5 ? 1.2 : 0, seg: 6 }); }
    rock(0, 20, -2, 13, 17, 13.5); rock(0, 27, 6, 8, 9, 7, 0, 0, 2); rock(0, 41, 4, 8.6, 8.2, 9.6, .1, 0, 1); rock(0, 38.4, 12.4, 4.6, 3.8, 3.8, 0, 0, 2); for (const s of [-1, 1]) { rock(s * 5.4, 38, 9, 3.6, 3.8, 3.6, 0, 0, 1); rock(s * 10, 11, 4, 6, 8.4, 11, 0, 0, s + 2); rock(s * 6.8, 7, 14, 3.8, 2.6, 7, 0, 0, 1); }
    rock(4, 58, -1, 2.5, 13, 3.4, -.2, -.08, 1); f.add(new THREE.BoxGeometry(1.4, 17, 1).rotateX(-.2).rotateZ(-.08).translate(4.2, 58, 1.8), cut);
    rock(-4, 49.4, .4, 2.6, 3.4, 3.2, -.2, 0, 1); for (let k = 0; k < 6; k++) f.add(new THREE.ConeGeometry(span(.6, 1.2), span(1.6, 3.6), 4).translate(-4 + span(-1.6, 1.6), 52.6 + span(0, 1), .3 + span(-1.8, 1.8)), { color: 0x9aa89c });
    for (const s of [-1, 1]) { f.add(new THREE.SphereGeometry(1.5, 10, 7).scale(.8, 1.15, .6).translate(s * 5.4, 43, 11.4), { color: 0x101412, gloss: .7 }); f.add(new THREE.BoxGeometry(4.4, 1.1, 1.8).rotateZ(s * -.28).translate(s * 4.9, 45.2, 11.4), { color: J[0] }); for (const q of [-.1, .12]) f.bar([s * 3, 38.4, 15.4], [s * 8.6, 38 + q * 14, 14.6], .16, { color: 0x9aa89c, seg: 3 }); }
    f.add(new THREE.OctahedronGeometry(1.2, 0).scale(1.2, .8, .7).translate(0, 40.4, 16), cut); f.box(0, 36.6, 16, .4, 2.6, .5, cut); for (const s of [-1, 1]) f.add(new THREE.BoxGeometry(2.6, .4, .5).rotateZ(s * .4).translate(s * 1.3, 36.6, 15.7), cut); f.box(0, 34.6, 15, 1.8, 1.8, .6, { color: 0x9aa89c });

    // Cloud scrolls cut into the flanks, the crack, chips, and dust on every upward face.

    for (const s of [-1, 1]) for (const [y, q, r] of [[24, 2, 3.4], [16, 6, 2.8], [18, -5, 3]]) for (const w of [1, .55]) n.add(new THREE.TorusGeometry(r * w, .28, 4, 14, 4.9).rotateY(s * Math.PI / 2).translate(s * (y > 20 ? 12.6 : 14.4 + (q > 0 ? .6 : -2)), y, q), cut);
    await K.rest();
    let c = [-4, 49, 6]; for (const e of [[-2.6, 46, 9.6], [-3.4, 42.6, 12.6], [-6.6, 40, 11.8], [-6, 36, 10.4], [-7.6, 30, 11], [-6, 25, 13.4], [-8.4, 20, 10.6]]) { f.bar(c, e, .26, { color: 0x1a211d, seg: 4 }); c = e; }
    f.add(new THREE.SphereGeometry(1, 12, 4, 0, TAU, 0, 1).scale(6.6, 8.5, 7.4).translate(.6, 41.1, 3), dust); for (const s of [-1, 1]) f.add(new THREE.SphereGeometry(1, 9, 3, 0, TAU, 0, .8).scale(5.4, 8.6, 9.4).translate(s * 10, 11.3, 4), dust);

    // The paws hold the pestle to one side of the mortar, clear of the face.

    f.drum(9, 5, 22, 5, 7, 9, { color: 0x4f5b54, seg: 10 }); f.drum(9, 13.4, 22, 7.4, 7.4, 1.2, { color: 0x77857b, seg: 10 }); f.bar([10, 12, 22], [14.6, 42, 14], 1.3, { color: 0x6d5c40, seg: 8 }); f.bar([14.2, 39, 14.8], [15.1, 45, 13.2], 2.1, { color: 0x5b4c34, seg: 8, open: false });
    rock(10.4, 28, 13, 3, 3, 7, .3, 0, 0); rock(4.4, 24, 16, 2.8, 2.8, 7.4, .2, 0, 2); rock(12.8, 30, 17.6, 2.8, 2.4, 2.8, 0, 0, 1); rock(11.4, 23.6, 19, 2.8, 2.4, 2.8, 0, 0, 1);
    const e = local(x - 34, at(x - 34, z - 20) + 1.8, z - 20, { ry: .8 }); e.add(new THREE.IcosahedronGeometry(1, 2).scale(3, 2.4, 10), { color: J[0] }); W.rubble(x - 24, z - 14, 18, 16, { s0: .4, s1: 1.8, colors: [J[0], J[2]] });
    K.pool(x + 6, z + 30, 60, .22, [.7, .95, .8]); }

  // ---------- the launch track ----------

  // The colony's track ran east from the port. Each side blew it up in turn. Magnet yokes stand over the rails every few
  // meters, and a canister still sits jammed on the first stretch.

  const track = [[430, 250], [880, 330]], TX = i => [X + lerp(track[0][0], track[1][0], i / 15), Z + lerp(track[0][1], track[1][1], i / 15)], dirT = Math.atan2(-(track[1][0] - track[0][0]), track[1][1] - track[0][1]);
  const yoke = (f, dead) => { for (const s of [-1, 1]) { f.box(s * 4.7, 0, 0, 1.5, 6.6, 1.7, { color: 0x5b6062, kind: 2 }); f.box(s * 3.7, 2.2, 0, .9, 2.6, 2.5, { color: dead ? 0x3a2a22 : 0xa0623a, gloss: .6 }); f.box(s * 4.7, 6.6, 0, 2, .5, 2.2, { color: 0xc8962a, kind: 7 }); } if (!dead) f.box(0, 6.4, 0, 9.6, 1.1, 1.3, { color: 0x4c5052 }); };
  const rails = (f, L) => { f.box(0, -2.4, L / 2, 9, 2.4, L, { color: 0x8a867c, kind: 2 }); for (const s of [-1, 1]) { f.box(s * 2.4, 0, L / 2, 1, 1.4, L, { color: 0x6d7274, gloss: .6 }); const n = f.to(near); n.box(s * 5.2, -1.6, L / 2, 1.5, .5, L, { color: 0x3a3d40 }); n.bar([s * 5.1, -.9, 0], [s * 5.1, -.9, L], .22, { color: 0x8c3429, seg: 5 }); n.bar([s * 5.6, -.9, 0], [s * 5.6, -.9, L], .22, { color: 0x232323, seg: 5 }); n.box(s * 4.4, -3.2, L / 2, .5, .8, L, { color: 0x5d5a53 }); } for (let z = 2; z < L; z += 3) f.to(near).box(0, -.05, z, 7, .3, .7, { color: 0x55524c }); };
  for (let i = 0; i < 15; i++) {
    const [ax, az] = TX(i), [bx, bz] = TX(i + 1), h = 15 + i * 1.6, gone = [4, 5, 9, 12, 13].includes(i), top = P(ax, h, az), end = P(bx, h + 1.6, bz), L = Math.hypot(bx - ax, bz - az);

    // A trussed pier of two raking legs.

    const y0 = at(ax, az), q = gone && i % 2 ? .45 : 1, g = local(ax, y0 - 1, az, { ry: dirT }), t = h * q - 2; for (const s of [-1, 1]) { for (const e of [-1, 1]) g.bar([s * 5.6, 0, e * 2], [s * lerp(5.6, 3.4, q), t, e * 1.2], .75, { color: 0x77726a, seg: 4 }); g.box(s * 5.6, 0, 0, 4, 2, 6.4, { color: 0x6b665e, kind: 5 }); }
    const m = Math.max(2, Math.round(t / 6)), n = g.to(near), x = k => 5.6 - 2.2 * k / m * q; for (let k = 0; k < m; k++) for (const e of [-1, 1]) { const w = 2 * e * .9; n.bar([-x(k), t * k / m, w], [x(k + 1), t * (k + 1) / m, w], .22, { color: 0x5f5b54, seg: 4 }); n.bar([x(k), t * k / m, w], [-x(k + 1), t * (k + 1) / m, w], .22, { color: 0x5f5b54, seg: 4 }); n.bar([-x(k + 1), t * (k + 1) / m, w], [x(k + 1), t * (k + 1) / m, w], .26, { color: 0x5f5b54, seg: 4 }); }
    if (q === 1) g.box(0, t - .6, 0, 9, 1.6, 4.4, { color: 0x77726a, kind: 2 });
    if (gone) {
      const p = new V(lerp(ax, bx, .84), 0, lerp(az, bz, .84) + 4); p.y = at(p.x, p.z) + 2; if (i !== 5) { const f = local(top.x, top.y, top.z, { ry: dirT, rx: Math.atan2(top.y - p.y, L * .84), rz: .12 }); rails(f, L * .8); for (let z = 5; z < L * .8; z += 9) yoke(f.sub(0, 0, z), 1); }
      for (const s of [-1, 1]) { let a = local(top.x, top.y, top.z, { ry: dirT }).pt(s * 2.4, .7, -2); const f = local(top.x, top.y, top.z, { ry: dirT }); for (let k = 1; k < 5; k++) { const b = f.pt(s * 2.4 + s * k * .6, .7 - k * k * .55, -2 + k * 3); near.bar(a, b, .45, { color: 0x6d7274, seg: 4 }); a = b; } }
      W.rubble(ax + 14, az, 18, 14, { s0: .6, s1: 2.6, colors: [0x8a867c, WAR.steel, 0xa0623a] }); continue;
    }
    const f = local(top.x, top.y, top.z, { ry: dirT, rx: -Math.atan2(end.y - top.y, L) }); rails(f, L); for (let z = 3; z < L; z += 6) yoke((z % 12 < 4 ? f : f.to(near)).sub(0, 0, z), rnd() < .2);
    await K.rest();
    if (i === 2) { const c = f.sub(.3, 3.4, 17, { rz: .5, ry: .06 }); c.bar([0, 0, -6], [0, 0, 6], 2.5, { color: 0x9aa09c, kind: 2, seg: 14, open: false }); c.bar([0, 0, 6], [0, 0, 8.6], 2.5, { r1: 1, color: 0xc8962a, seg: 14, open: false }); for (const z of [-5, 0, 5]) c.to(near).bar([0, 0, z - .4], [0, 0, z + .4], 2.7, { color: 0x4c5052, seg: 14, open: false }); }
  }

  // The port: a pad with a shell hole and a dead shuttle, a second pad broken in two, a burst terminal hall and a control
  // tower that fell across the apron.

  const pad = (x, z, r) => { const y = K.pad(x, z, r, { color: 0x55534f, mark: 'ring', paint: 0x8a8478, light: 0x2a2a2a, n: 6 }) ?? at(x, z) + 3; for (let k = 0; k < 30; k++) { const a = k / 30 * TAU; if (rnd() < .2) continue; near.box(x + Math.cos(a) * (r + 1.6), at(x, z) - .5, z + Math.sin(a) * (r + 1.6), 2, 3.4, 2.4, { color: 0x6b665e, kind: 5, yaw: a }); if (k % 5 === 0) { const e = P(x + Math.cos(a) * (r + 7), 0, z + Math.sin(a) * (r + 7)); near.box(e.x, e.y, e.z, 2.4, 2.8, 2.4, { color: 0x8c3429, kind: 2, yaw: a }); near.bar(e, e.clone().add(new V(span(-2, 2), 11, span(-2, 2))), .16, { color: 0x77736b }); } } return y; };
  { const x = X + 372, z = Z + 352, y = pad(x, z, 52), hole = local(x + 22, y + .15, z - 18); hole.add(new THREE.CircleGeometry(13, 15).rotateX(-Math.PI / 2), { color: 0x0b0b0c }); for (let k = 0; k < 18; k++) { const a = k / 18 * TAU + span(-.1, .1), q = 12.6; hole.add(new THREE.BoxGeometry(span(2, 6), .7, span(3, 5)).rotateZ(span(.25, .8)).rotateY(-a).translate(Math.cos(a) * q, span(.2, 1.6), Math.sin(a) * q), { color: 0x6b6862, kind: 5 }); }

    // The shuttle: a blunt hull on its belly, one wing gone, ribs bare where the skin burned off.

    const f = local(x - 14, y + 3.6, z + 8, { ry: .7, rz: -.12, rx: .04 }), n = f.to(near), c = { color: 0x9b9a92, kind: 2, seg: 14, open: false };
    f.bar([0, 1.4, -4], [0, 1.4, 14], 5, c); f.bar([0, 1.4, 14], [0, .6, 23], 5, { ...c, r1: 1.8 }); f.add(new THREE.BoxGeometry(6, 1.6, 3).rotateX(.5).translate(0, 5, 16.4), { color: 0x14171a, gloss: .9 }); f.box(13, -1.4, -6, 18, 1, 11, { color: 0x85847d, kind: 2 }); f.add(new THREE.BoxGeometry(1, 11, 8).rotateX(-.35).translate(0, 9, -17), { color: 0x85847d, kind: 2 });
    for (let k = 0; k < 5; k++) f.add(new THREE.TorusGeometry(4.9, .4, 5, 14, k % 2 ? Math.PI * 2 : 4.4).translate(0, 1.4, -6 - k * 3), { color: 0x4f4b46 }); for (const a of [.3, 1.4, 2.4, 3.6, 5]) f.bar([Math.cos(a) * 4.8, 1.4 + Math.sin(a) * 4.8, -4], [Math.cos(a) * 4.8, 1.4 + Math.sin(a) * 4.8, -19], .28, { color: 0x4f4b46, seg: 4 });
    for (const s of [-1, 1]) f.drum(0, 0, 0, .1, .1, .1, { color: 0x222222 }).sub(s * 2.6, 1.4, -20, { rx: Math.PI / 2 }).drum(0, -4, 0, 2.6, 1.3, 4, { color: 0x2a2a2c, open: true }); for (let k = 0; k < 6; k++) n.box(5.02, 1.8, -2 + k * 2.6, .2, 1.1, 1.3, { color: DARK, gloss: .8 }); n.box(0, 6.3, 4, 1.4, .3, 15, { color: 0x9a3b2c });
    sign.add('仙-14', { M: f.M.clone().multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(5.15, 2.8, 5)), size: 2.4, color: '#8c2f22' }); W.scorch(x - 60, z + 40, 46); }
  { const x = X + 560, z = Z + 470; pad(x, z, 40); W.crater(x + 26, z + 14, 24); W.scorch(x + 26, z + 14, 60); W.rubble(x + 26, z + 14, 50, 34, { colors: [0x55534f, 0x6b6862, WAR.rust] }); }
  { const x = X + 462, z = Z + 424, f = local(x, at(x, z) - 1, z, { ry: .5 }), n = f.to(near); f.box(0, 0, 0, 30, 3, 64, { color: 0x6b665e, kind: 5 }); for (let k = 0; k <= 8; k++) { const z0 = -32 + k * 8, whole = k < 3 || k === 7; f.add(new THREE.TorusGeometry(15, .7, 5, 14, whole ? Math.PI : span(.8, 2)).translate(0, 3, z0), { color: 0x9b9284 }); if (whole && k < 8) f.add(new THREE.CylinderGeometry(15.2, 15.2, 7.8, 14, 1, true, 0, k === 7 ? 1.6 : 3).rotateZ(Math.PI / 2).rotateY(Math.PI / 2).translate(0, 3, z0 + 4), { color: 0xa39a88, kind: 5 }); }
    for (const s of [-1, 1]) for (let k = 0; k < 16; k++) if (rnd() < .7) n.box(s * 14.6, 3, -30 + k * 4, .4, span(2, 6), 3.2, { color: 0x2b3133, gloss: .6 }); for (let k = 0; k < 7; k++) for (const s of [-1, 1]) if (rnd() < .8) { n.box(s * 5, 3, -26 + k * 8, 1.4, .9, 6, { color: 0x5a80a0 }); n.box(s * 5.8, 3.9, -26 + k * 8, .3, 1, 6, { color: 0x5a80a0 }); } n.box(0, 3, -29, 14, 2, 2, { color: 0x7d5a4a }); n.box(0, 10, -30, 16, 5, .6, { color: 0x101417, gloss: .7 }); for (let k = 0; k < 5; k++) n.box(-1, 11 + k * .8, -29.6, 11, .3, .1, { color: k === 2 ? 0xffb561 : 0x3a4040, glow: k === 2 ? .9 : 0 });
    const t = local(x - 34, at(x - 34, z + 30) + 4, z + 30, { ry: 1.9, rx: 1.5 }), tn = t.to(near); t.drum(0, 0, 0, 5, 4, 52, { color: 0xa39a88, kind: 5, seg: 10 }); t.drum(0, 50, 0, 5, 9, 5, { color: 0x857c70, kind: 5, seg: 10 }); t.drum(0, 55, 0, 9, 10, 5, { color: 0x15181b, gloss: .8, seg: 10 }); t.drum(0, 60, 0, 10.6, 8, 2, { color: JADE, seg: 10 }); t.bar([0, 62, 0], [1, 76, 1], .4, { color: WAR.rust }); for (let k = 0; k < 10; k++) { const a = k / 10 * TAU; tn.bar([Math.sin(a) * 9.1, 55, Math.cos(a) * 9.1], [Math.sin(a) * 10.1, 60, Math.cos(a) * 10.1], .35, { color: 0x857c70, seg: 4 }); tn.box(Math.sin(a) * 4.7, 6 + k * 4.2, Math.cos(a) * 4.7, 1, 1.6, 1, { color: DARK }); } W.rubble(x - 34, z + 30, 26, 24, { s1: 3 }); }

  await K.rest();

  // ---------- ground ----------

  for (const [x, z, r] of [[-430, 330, 26], [-300, 420, 17], [-560, 60, 21], [250, 500, 18], [170, 400, 12], [480, 150, 19], [-120, 520, 14], [640, -120, 24], [-30, -480, 28], [-240, -440, 18], [330, -420, 20], [720, 420, 17], [-700, -220, 23], [-760, 330, 15], [60, 600, 19], [-620, 520, 21]]) { W.scorch(X + x, Z + z, r * 3); W.crater(X + x, Z + z, r); }
  W.frost(X + 380, Z - 330, .9, 70, 46, 15); W.frost(X - 330, Z + 230, 2.2, 54, 34, 11);

  // The dead stop on the edge that faces Tsuki-no-Miyako, its tram tipped off the platform.

  { const a = -19 * D, f = local(X + Math.cos(a) * 862, at(X + Math.cos(a) * 862, Z + Math.sin(a) * 862) - 1, Z + Math.sin(a) * 862, { ry: K.face(Math.cos(a), Math.sin(a)) }), n = f.to(near);
    f.box(0, 0, 0, 44, 5, 34, { color: 0x6f6a62, kind: 5 }); n.box(0, 5, 16, 44, .3, 1.4, { color: 0xc8962a, kind: 7 }); for (const s of [-1, 1]) for (const d of [-12, 12]) f.box(s * 18, 5, d, 1.6, s > 0 && d > 0 ? 5 : 13, 1.6, { color: VERMILION });
    f.add(new THREE.BoxGeometry(48, 1.2, 38).rotateZ(-.09).rotateX(.1).translate(0, 16, 0), { color: JADE, kind: 2 }); for (let k = -3; k <= 3; k++) { n.box(k * 5, 5, -9, 3, .8, 1.2, { color: 0x6b4d38 }); if (k % 2) n.box(k * 5, 5, 3, 1.2, 3.6, .6, { color: 0x8a867c }); }
    f.bar([-13, 9, 25], [9, 8, 31], 4, { color: 0x7d8486, kind: 2, seg: 14, open: false }); for (let k = 0; k < 6; k++) n.box(lerp(-11, 7, k / 5), 9.2, lerp(25.6, 30.4, k / 5) - 3.4, 2, 1.6, 1.4, { color: DARK, gloss: .8, yaw: .26 });
    tubes([X + Math.cos(a) * 836, Z + Math.sin(a) * 836], ring[7], 0, ring[7][2] + 4, 5); }

  // ---------- the living ----------

  // Three camps, and the tea stall on its square before the tower. Rope lamps show the way up the leaning piece.

  W.camp(X + 62, gz + 34, .5, { tents: 2, k: .8, r: 105 });
  W.camp(T[0] + u[0] * 384 + 38, T[1] + u[1] * 384 + 62, 2.4, { k: .5, r: 80 });
  W.camp(ring[1][0] + 100, ring[1][1] - 34, -.6, { k: .42, r: 70, rgb: [.75, .9, 1] });
  { const [x, z] = STALL, y = at(x, z), f = local(x, y, z), n = f.to(near), red = 0xb54a34, wood = 0x5a4030;
    f.box(0, -.4, 0, 17, 1, 11, { color: 0x6b5a46, kind: 2 }); f.box(0, .6, 2.6, 13, 2.3, 1.6, { color: wood, kind: 2 }); n.box(0, 2.9, 2.8, 13.8, .3, 2.4, { color: 0x8a6440 }); n.box(0, .8, 3.45, 12.4, 1.8, .1, { color: 0x9a3b2c }); for (let k = -2; k <= 2; k++) n.box(k * 2.5, 1, 3.55, 1.9, 1.4, .06, { color: 0xc8a050 });
    for (const s of [-1, 1]) for (const d of [-4.4, 5]) f.bar([s * 7.6, .4, d], [s * 7.6, d > 0 ? 6.4 : 8.4, d], .22, { color: wood }); for (let k = 0; k < 9; k++) f.add(new THREE.BoxGeometry(1.95, .14, 11).rotateX(.2).translate(-7.6 + k * 1.9, 7.5, .4), { color: k % 2 ? 0xc9bda4 : red }); for (let k = 0; k < 17; k++) n.box(-8 + k, 5.7, 5.8, .8, .8, .08, { color: k % 2 ? red : 0xc9bda4 });

    // Shelves of cups, jars, the kettle on its red element, and steam that freezes on the pipe.

    f.box(0, .6, -4, 14, 5.8, .4, { color: 0x453328 }); for (const h of [2, 3.4, 4.8]) { n.box(0, h, -3.5, 13, .16, 1, { color: 0x8a6440 }); for (let k = 0; k < 13; k++) if (rnd() < .85) n.drum(-6 + k, h + .16, -3.4, .22, .34, span(.4, .8), { color: pick([0xe6e2d6, 0x7fa6b8, 0xb8483a, 0x4a7a64, 0xd8b25a]), seg: 7, gloss: .6 }); }
    await K.rest();
    n.drum(-2.4, 3.2, 2.6, .8, .8, .14, { color: 0xff4a20, glow: 3, seg: 12 }); n.ball(-2.4, 4, 2.6, .72, { color: 0xc8cccc, gloss: .9, seg: 12 }); n.bar([-1.9, 4, 2.6], [-1.2, 4.5, 2.6], .13, { r1: .08, color: 0xc8cccc }); n.add(new THREE.TorusGeometry(.6, .07, 5, 10, Math.PI).translate(-2.4, 4.5, 2.6), { color: 0x2a2320 }); for (let k = 0; k < 6; k++) n.drum(1 + k * .8, 3.2, 2.8 + (k % 2) * .5, .18, .28, .36, { color: k % 2 ? 0xe6e2d6 : 0x7fa6b8, seg: 7 }); n.drum(5.4, 3.2, 2.4, .5, .5, 1, { color: 0x3f7a66, seg: 8 });
    n.drum(8.8, 0, -3, .9, .9, 3, { color: 0x9aa09c, seg: 10, gloss: .5 }); n.bar([8.8, 3, -3], [7, 4.4, -3.4], .1, { color: 0x77736b });
    for (const [a, b] of [[-4, 7.6], [-1.4, 8.2], [3.4, 7.4], [9, 13], [12, 15], [-9, 14]]) n.box(a, 0, b, 1.2, .95, 1.2, { color: pick([0x7a5a3a, 0x59636a, 0x8a6a2f]) }); n.drum(10.6, 0, 13.4, 1.5, 1.5, .2, { color: 0x8a6440 }); n.drum(10.6, .2, 13.4, .2, .2, 1.4, { color: wood }); n.drum(10.6, 1.6, 13.4, 1.6, 1.6, .16, { color: 0x8a6440, seg: 12 });

    // Paper lanterns on two strings, and a rug swept clean of dust.

    n.box(0, .02, 13, 20, .3, 12, { color: 0x7a3029 }); n.box(0, .06, 13, 17, .3, 9.4, { color: 0x9a6a3a }); for (const s of [-1, 1]) f.bar([s * 14, 0, 19], [s * 14, 8.6, 19], .2, { color: wood });
    for (const s of [-1, 1]) { const a = new V(x + s * 7.6, y + 7, z + 5), b = new V(x + s * 14, y + 8.4, z + 19); near.sag(a, b, .05, .07, 5, { px: .5, gone: 800, color: 0x232323 }); for (let k = 1; k < 4; k++) lantern(a, b, k / 4, .07); } { const a = new V(x - 14, y + 8.4, z + 19), b = new V(x + 14, y + 8.4, z + 19); near.sag(a, b, .05, .07, 7, { px: .5, gone: 800, color: 0x232323 }); for (let k = 1; k < 7; k++) lantern(a, b, k / 7, .07); }
    function lantern(a, b, t, sag) { const p = a.clone().lerp(b, t); p.y -= a.distanceTo(b) * sag * 4 * t * (1 - t) + .9; near.add(new THREE.SphereGeometry(.72, 10, 7).scale(1, .85, 1), { color: 0xff4a28, glow: 1.3, at: p }); for (const s of [-1, 1]) near.drum(p.x, p.y + s * .62 - .08, p.z, .36, .36, .16, { color: 0xc8a050, seg: 8 }); near.drum(p.x, p.y - 1.3, p.z, .08, .08, .6, { color: 0xc8a050, seg: 4 }); K.beacon(p, 0xff6a3a, { size: .7, mode: 'steady' }); }
    W.person(x - 2.2, z + .6, 0, { h: .6, n: 4 }); W.person(x - 1.4, z + 8.2, Math.PI, { pose: 'sit', n: 1, h: .4 }); W.person(x + 12, z + 15, -.6 + Math.PI, { pose: 'sit', n: 2, h: .4 }); W.person(x - 11, z + 11, 2.2, { pose: 'carry', n: 3 });
    f.box(0, 8.6, 5, 7, 7.2, .5, { color: 0x2a1512 }); sign.add('茶', { at: new V(x, y + 8.9, z + 5.4), size: 6.8, color: '#ff5a3c', lit: true }); for (const s of [-1, 1]) f.box(s * 3.6, 8.5, 5.1, .2, 7.4, .5, { color: 0xff5a3c, glow: 1.6 }); for (const h of [8.4, 15.8]) f.box(0, h, 5.1, 7.4, .2, .5, { color: 0xff5a3c, glow: 1.6 });
    K.pool(x, z + 20, 120, .5, [1, .42, .22]); K.beacon(new V(x + 5, y + 6, z + 5), 0xff8a4a, { size: .8, mode: 'flicker' }); }

  // The rope way: posts and lamps up the fallen piece, where two people come and go through the broken end.

  const way = []; for (let k = 0; k < 10; k++) { const h = lerp(4, 74, k / 9), r = wide(10 + Math.floor(h / TH)) * .9, s = lean.pt(0, h, 0), up = s.clone().add(new V(0, r * 1.02, 0)); way.push(up); near.bar(up.clone().add(new V(2, -1, 2)), up.clone().add(new V(2, 1.6, 2)), .1, { color: 0x77736b }); K.beacon(up.clone().add(new V(2, 1.7, 2)), 0xffb561, { size: .7, mode: k === 6 ? 'flicker' : 'steady' }); if (k) near.sag(way[k - 1].clone().add(new V(2, 1.3, 2)), up.clone().add(new V(2, 1.3, 2)), .05, .06, 3, { px: .5, gone: 700, color: 0xb0a068 }); }
  W.walk(way, { speed: .9, spot: 2.6 }); W.walk(way, { speed: .8, phase: 90, spot: 2.6 });
  const by = Array.from({ length: 5 }, (_, k) => bridge.pt(0, 6 + k * 15, 0).add(new V(0, wide(14) * .93, 0))); W.walk(by, { speed: .7, spot: 2.6 });
  W.walk([[X + 4, gz + 30], [X - 5, gz], [X + 3, Z + 340], [X + 2, Z + 250], [X + 8, Z + 150], [STALL[0] - 6, STALL[1] + 40], [STALL[0] - 5, STALL[1] + 14]], { speed: 1.5 });
  W.walk([[X + 60, gz + 24], [X + 20, gz + 26], [X - 50, Z + 440], [X - 74, Z + 428]], { speed: 1.1 });
  W.walk([[X + 330, Z + 420], [X + 346, Z + 376, 2.4], [X + 392, Z + 380, 2.4], [X + 440, Z + 404]], { speed: 1.2 });
  W.walk([[ring[2][0] + 20, ring[2][1] - 14, 2], [ring[2][0] - 16, ring[2][1] + 6, 2], [ring[2][0] - 6, ring[2][1] + 24, 2]], { speed: .7 });
  { const f = local(X + 40, at(X + 40, Z + 326), Z + 326, { ry: .4, S: near }); W.crawler(f); W.person(X + 47, Z + 330, -1.2, { pose: 'carry' }); W.person(X + 34, Z + 334, 2.6); W.strip([[X + 62, gz + 20], [X + 52, Z + 420], [X + 42, Z + 370], [X + 40, Z + 330]], 7, .3); }

  // Scavengers work all over the city by heaters, work lamps and headlamps. Their light runs a few of its old signs.

  { let q = 5; const r = () => { q = (q * 16807) % 2147483647; return q / 2147483647; }, lot = [];
    for (let k = 0; k < 400 && lot.length < 24; k++) { const gx = Math.floor(r() * 17) - 8.5, gz = Math.floor(r() * 17) - 8.5, x = C[0] + gx * 34, z = C[1] + gz * 34; if (Math.hypot(gx, gz) * 34 > R - 40 || lot.some(o => Math.hypot(o[0] - x, o[1] - z) < 74) || Math.hypot(x - T[0], z - T[1]) < 84 || spots.some(s => Math.hypot(C[0] + s[0] - x, C[1] + s[1] - z) < 26)) continue; lot.push([x, z]); }
    const TINT = [[0xffa050, [1, .58, .28]], [0xffe2b8, [1, .84, .62]], [0xff5a34, [1, .36, .2]], [0x7fe8d0, [.4, .95, .85]], [0xffb561, [1, .66, .34]]];
    lot.forEach(([x, z], k) => {
      const [hex, rgb] = TINT[k % 5], ry = r() * TAU, f = local(x, at(x, z) + .4, z, { ry }), g = f.to(near), hot = k % 2 === 0;
      f.bar([-3, 0, 2], [-3, 10, 2], .2, { color: WAR.steel, px: .8, gone: 1600 }); f.box(-3, 10, 2, 2, .7, 1.2, { color: hex, glow: 3 }); for (const [a, b] of [[-1.5, 1], [1.4, 1.2], [0, -1.7]]) g.bar([-3 + a, 0, 2 + b], [-3, 3.2, 2], .09, { color: WAR.steel });
      if (hot) { g.drum(0, 0, 0, 1, 1.1, 1.7, { color: 0x4a3a30, seg: 9 }); f.drum(0, 1.7, 0, .95, .8, .3, { color: 0xff5a20, glow: 3, seg: 9 }); }
      for (let i = 0; i < 6; i++) g.box((r() - .5) * 14, 0, 4 + r() * 6, 1.4 + r() * 1.6, 1 + r() * 1.6, 1.3 + r() * 1.4, { color: [0x7a5a3a, 0x59636a, 0x8c3429, 0xb0703a][r() * 4 | 0], kind: 2, yaw: r() * 3 });
      for (let i = 0; i < 2 + k % 2; i++) { const a = r() * TAU, d = 2.6 + r() * 2, p = f.pt(Math.cos(a) * d, 0, Math.sin(a) * d); W.person(p.x, p.z, Math.atan2(p.x - x, p.z - z) + Math.PI, { n: k % 5, pose: ['stand', 'kneel', 'sit', 'carry'][(k + i) % 4] }); }
      K.beacon(f.pt(-3, 10.4, 2.8), hex, { size: 1.1, mode: k % 6 === 5 ? 'flicker' : 'steady' }); K.pool(x, z, 58 + r() * 26, .7, rgb);
    });

    await K.rest();

    // Signs that still draw current, on the towers' faces toward the avenue and on posts in the streets.

    const face = (x, z, y, text, o) => { sign.add(text, { at: new V(x, y, z), yaw: 0, plate: 0x1b1614, ...o }); K.pool(x, z + 14, 44, .5, o.rgb); };
    [['面馆', 0, '#ff5a3c', [1, .34, .2]], ['旅社', 1, '#ffc24a', [1, .72, .3]], ['药房', 0, '#5affa8', [.3, 1, .6]], ['氧气站', 1, '#6ad8ff', [.4, .8, 1]], ['茶楼', 0, '#ff5a3c', [1, .34, .2]], ['当铺', 1, '#ffc24a', [1, .72, .3]], ['夜市', 0, '#ff7ac0', [1, .4, .7]]].forEach(([t, down, color, rgb], k) => {
      const [x, z] = [[-58, 236], [60, 232], [-118, 60], [108, 176], [160, 60], [-196, 40], [46, 128]][k], y = at(C[0] + x, C[1] + z), size = 7; face(C[0] + x, C[1] + z, y + (down ? 27 : 14), t, { size, color, rgb, down: !!down, lit: k !== 3, fail: k === 3 });
      for (const o of [-3, 3]) K.box(C[0] + x + o, y - 1, C[1] + z - .8, .5, 27, .5, { color: WAR.steel }); });

    // Emergency lamps still burn on some of the great tower's floors, and squatters have lit a few rooms.

    const f = local(T[0], base - 1, T[1], { ry: .2, rz: .035, rx: -.02 });
    for (let i = 0; i < 9; i++) for (let k = 0; k < 8; k++) { const m = k / 8 * TAU, w = wide(i), L = w * .86 * Math.sin(Math.PI / 8), d = w * .88 * Math.cos(Math.PI / 8), e = f.sub(0, 11 + i * TH, 0, { ry: -m }); if ((i * 3 + k) % 4 === 1) e.box(0, TH - 7.6, d + 2.6, L * 1.5, .5, .5, { color: i % 3 ? 0xff5a34 : 0xffb561, glow: 1.5 }); for (let j = 0; j < 6; j++) if (r() < .3) e.box((-.62 + j * .25) * L, 4 + 6.6 * (r() * 3 | 0), d + .2, L * .19, 2.5, .3, { color: [0xffb561, 0xffa050, 0xffe0b0, 0x7fe8d0][r() * 4 | 0], glow: .5 + r() * .8 }); }
  }

  // Cutters: one takes a rib off the great dome's wall, one opens a corridor, and one works high in the broken tower.

  { const a = 1.05, p = great.skin(a, 0, 3), y = p.y + .6; near.box(p.x, y - 1, p.z, 7, .4, 3, { color: 0xa07a2a, yaw: a - Math.PI / 2 }); for (const s of [-1, 1]) near.bar(new V(p.x + s * 3, y - 1, p.z), new V(p.x + s * 3, y - 18, p.z), .16, { color: 0xa07a2a }); const w = W.person(p.x, p.z, a + Math.PI / 2 - Math.PI / 2, { y: y - .6, pose: 'cut' }); W.sparks(w.pt(0, 1.5, 1.1), new V(.3, .2, .8), { period: 8, len: 2.8, n: 110, floor: at(p.x, p.z), spot: 11 }); }
  { const f = local(T[0], base - 1, T[1], { ry: .2, rz: .035, rx: -.02 }), p = f.pt(10, 11 + 10 * TH - 2, 24); W.sparks(p, new V(.2, .1, .9), { period: 9.4, len: 2.2, n: 100, speed: 3.4, floor: p.y - 120, spot: 0 }); K.beacon(p.clone().add(new V(-1, 1, -1)), 0xfff0d0, { size: .5, mode: 'steady' }); }
  { const x = X + 118, z = ring[1][1] + 8, w = W.person(x, z, Math.PI, { pose: 'cut' }); W.sparks(w.pt(0, 1.5, 1.4), new V(-.4, .5, .7), { period: 6.6, len: 2.4, n: 100 }); }
  for (const [x, z] of [[-430, -40], [-300, 160]]) K.pool(X + x, Z + z, 110, .16, [.55, .75, 1]);
  sign.done(); W.ground();
  const tick = W.live();
  return { update(t, dt, cam, d) { tick(t, d); } };
}
