// Unmoored. Ruins of the war. Shapes, names and text are INVENTED.
// The roof tore off toward the northwest. The ring's southeast third still stands, with its rooms open to space.

export const site = { x: -2400, z: -2700, accent: 0x9db8c4 };

const R = 320, RIBS = 34, SEG = 12, PALE = 0x8f897b, TORN = 0xc9c6be, SCORCH = 0x121214, BLUE = 0x7fb0c6;

export default function build(K) {
  const { V, HUE, P, at, rnd, lerp, TAU, THREE } = K, [X, Z] = K.center;
  const span = (a, b) => a + (b - a) * rnd(), pick = a => a[Math.floor(rnd() * a.length)], up = (p, h) => new V(p.x, p.y + h, p.z);
  const near = K.near(1100), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  K.place({
    name: 'Unmoored', kicker: 'Ruins of the war', at: P(X - 70, 75, Z - 82), view: { get dist() { return innerWidth < innerHeight ? 900 : 700; }, az: 131, pol: 78 },
    text: 'Someone cut the ties along one side. Ruins on Earth fall in, and this one burst open. The company calls it an accident, and the families still leave lamps at the anchor blocks.',
  });

  // Angles run from east (0) over south to north. The standing third is centered on the southeast, the cut on the northwest.

  const STAND = .87, CUT = STAND + Math.PI, off = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  const out = a => new V(Math.cos(a), 0, Math.sin(a)), tan = a => new V(-Math.sin(a), 0, Math.cos(a));
  const paint = (list, n) => { const c = new THREE.Color(), col = new Float32Array(n * 3); return { set(i, hex, k = 1) { c.set(hex).multiplyScalar(k); col.set([c.r, c.g, c.b], i * 3); }, col }; };

  // A box beam bent along pts. s holds its side at each point, w and h its width and depth, shift moves it along its depth.

  const sweep = (S, pts, s, w, h, shift, color, o = {}) => {
    const n = pts.length, rings = pts.map((p, i) => {
      const d = pts[Math.min(n - 1, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize(), e = s[i], f = new V().crossVectors(e, d).normalize(), W = w(i / (n - 1)) / 2, H = h(i / (n - 1)) / 2, c = p.clone().addScaledVector(f, shift(i / (n - 1)));
      return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => c.clone().addScaledVector(e, a * W).addScaledVector(f, b * H));
    });
    const pos = [], tone = [], quad = (a, b, c, d, i, j) => { pos.push(...a, ...b, ...c, ...b, ...d, ...c); tone.push(i, i, j, i, j, j); };
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < 4; k++) quad(rings[i][k], rings[i][(k + 1) % 4], rings[i + 1][k], rings[i + 1][(k + 1) % 4], i, i + 1);
    for (const i of [0, n - 1]) quad(rings[i][0], rings[i][1], rings[i][3], rings[i][2], i, i);
    const g = new THREE.BufferGeometry(), c = paint(0, tone.length);
    tone.forEach((i, j) => c.set(j, color(i / (n - 1))));
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(c.col, 3));
    S.add(g, { gloss: .5, ...o });
  };

  // ---------- the ribs ----------

  // Every torn rib turns from its own radius toward the cut, more and more the closer it stands to it. STUMPS broke off
  // short, and the ribs in CROSS lean over each other.

  const ribs = [], STUMPS = { 9: 15, 13: 24, 20: 19, 25: 13 }, CROSS = { 15: .62, 16: -.62, 21: .7, 22: -.55 };
  for (let i = 0; i < RIBS; i++) {
    const a0 = i / RIBS * TAU + STAND, a = off(a0, STAND) > 1.02 ? a0 + span(-.05, .05) : a0, wreck = off(a0, STAND) > 1.02 ? clamp((off(a, STAND) - 1.02) / (Math.PI - 1.02), .01, 1) : 0, stands = wreck === 0, o = out(a), t = tan(a), base = P(X + o.x * R, -3, Z + o.z * R);
    const stump = STUMPS[i], L = stands ? span(76, 92) : stump ?? lerp(62, 164, Math.min(1, wreck * 1.15)) * span(.92, 1.06), n = SEG, pts = [base], sides = [], knee = lerp(.42, .12, wreck) + span(-.03, .06);
    const d = stands ? o : o.clone().lerp(out(CUT), .65 * wreck).normalize(), e0 = stands ? t : new V(-d.z, 0, d.x);

    // Standing ribs curve in, the way they carried the roof. The others stand up to a knee and then lie over: a little
    // beside the standing third, almost flat at the cut.

    const bend = stands ? -span(.75, 1) : stump ? span(.3, .8) : lerp(.28, .98, Math.min(1, wreck * 1.25)) + span(-.13, .13), twist = stands ? 0 : span(-.7, .7) * wreck, sway = stands ? 0 : CROSS[i] ?? span(-.2, .2);
    for (let k = 1; k <= n; k++) {
      const u = k / n, e = clamp((u - (stands ? .55 : knee)) / (stands ? .45 : .3), 0, 1), th = bend * (stands ? e * e : e * e * (3 - 2 * e)) + (stands ? 0 : .06 + .1 * wreck), side = sway * u;
      pts.push(pts[k - 1].clone().addScaledVector(d, Math.sin(th) * L / n).add(new V(0, Math.cos(th) * L / n, 0)).addScaledVector(e0, side * L / n));
    }
    for (let k = 0; k <= n; k++) sides.push(e0.clone().applyAxisAngle(d, twist * .4 * k / n).applyAxisAngle(new V(0, 1, 0), twist * (k / n) ** 2).normalize());

    // No tip goes below 7 m or above 115 m over the ground.

    for (const p of pts.slice(2)) p.y = clamp(p.y, at(p.x, p.z) + 7, base.y + 118);
    const w = u => lerp(7.4, 3.4, u) * (1 + .3 * wreck), deep = u => lerp(13.5, 4.6, u) * (1 + .3 * wreck), tone = u => u > .955 ? TORN : u < .16 ? (stands ? 0x4a4c4e : SCORCH) : !stands && u > .62 && u < .74 ? 0x2a2a2c : HUE.iron;
    sweep(K, pts, sides, w, () => 1.2, u => deep(u) / 2, tone); sweep(K, pts, sides, w, () => 1.2, u => -deep(u) / 2, tone);

    // Web plates between the two flanges leave holes, so the sky shows through.

    for (let k = 0; k < n; k++) {
      const f = new V().crossVectors(sides[k], pts[k + 1].clone().sub(pts[k]).normalize()), D = deep(k / n) / 2 - .3, A = pts[k], B = pts[k + 1], m = .3;
      K.beam(A.clone().addScaledVector(f, -D).lerp(B.clone().addScaledVector(f, -D), .04), A.clone().addScaledVector(f, D).lerp(B.clone().addScaledVector(f, D), .96), .7, 1.5, { color: tone(k / n), gloss: .4 });
      K.beam(A.clone().addScaledVector(f, -D), A.clone().addScaledVector(f, D), lerp(3.4, 1.6, k / n), .7, { color: tone(k / n), gloss: .4 });
      if (k < 4) for (const e of [-1, 1]) near.beam(A.clone().addScaledVector(sides[k], e * w(k / n) * .36).addScaledVector(f, D + .9), B.clone().addScaledVector(sides[k + 1], e * w(k / n) * .36).addScaledVector(f, D + .9), .35, .5, { color: 0x6b6d6f, gloss: .6 });
      if (k < 5) near.beam(A.clone().addScaledVector(f, m).addScaledVector(sides[k], -1.2), A.clone().addScaledVector(f, m).addScaledVector(sides[k], 1.2), 1.1, 1.1, { color: 0x3a3b3d });
    }

    // Bright splinters mark where the metal tore.

    const T = pts[n], u = T.clone().sub(pts[n - 1]).normalize();
    for (let k = 0; k < 4; k++) { const f = T.clone().addScaledVector(sides[n], span(-1.2, 1.2)).add(new V(0, span(-1.4, 1.4), 0)), e = f.clone().addScaledVector(u, span(3, 9)).add(new V(span(-2.4, 2.4), span(-1, 3), span(-2.4, 2.4))); K.bar(f, e, .55, { r1: .06, color: TORN, gloss: .9, seg: 4 }); }
    ribs.push({ a, stump, o, t, pts, wreck, stands, base, sides });

    // The ribs' feet stand in cast sockets. The rock under the torn ones is black.

    const y = at(base.x, base.z);
    K.box(base.x, y - 3, base.z, 19, 7.5, 12, { color: HUE.basalt, yaw: a, gloss: .3 });
    K.box(base.x, y + 4.7, base.z, 17, 1.1, 10, { color: stands ? HUE.block : 0x2a2624, yaw: a });
    for (const s of [-1, 1]) K.beam(P(base.x + o.x * 13 + t.x * s * 5, -1, base.z + o.z * 13 + t.z * s * 5), pts[0].clone().lerp(pts[1], 1).addScaledVector(o, 4), 1.2, 1.4, { color: tone(.3) });
  }

  // ---------- rags of the roof net ----------

  // Cloth and net between two edges a(u) and b(u). keep decides which of the cells are left.

  const rag = (S, a, b, nu, nv, belly, keep, color = PALE, dim = .55) => {
    const pt = (i, j) => { const u = i / nu, v = j / nv; return a(u).lerp(b(u), v).add(belly(u, v)); }, pos = [], col = [], c = new THREE.Color();
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const k = keep(i / nu, j / nv);
      if (k > 1) { const A = pt(i, j), B = pt(i + 1, j), C = pt(i, j + 1), D = pt(i + 1, j + 1); pos.push(...A, ...B, ...C); if (k > 1.25) pos.push(...B, ...D, ...C); c.set(color).multiplyScalar(span(dim, 1.05)); for (let q = 0; q < (k > 1.25 ? 6 : 3); q++) col.push(c.r, c.g, c.b); }
      if (k > .62) { S.bar(pt(i, j), pt(i, j + 1), .2, { color: HUE.tie, seg: 3 }); if (j % 2 === 0) S.bar(pt(i, j), pt(i + 1, j), .2, { color: HUE.tie, seg: 3 }); }
    }
    if (pos.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); S.add(g, { gloss: 0 }); }
  };
  const along = (r, u) => { const k = clamp(u, 0, 1) * SEG, i = Math.min(SEG - 1, Math.floor(k)); return r.pts[i].clone().lerp(r.pts[i + 1], k - i); };
  for (let i = 0; i < RIBS; i++) {
    const A = ribs[i], B = ribs[(i + 1) % RIBS];
    if (A.stands && B.stands) {
      // The standing third keeps a torn collar of roof over its rooms.

      rag(K, u => along(A, .62).lerp(along(B, .62), u), u => along(A, .97).lerp(along(B, .97), u), 6, 4, (u, v) => new V(0, -5 * Math.sin(Math.PI * u) * (.4 + v), 0), (u, v) => span(1.7, 2.1) - v * 1.15 - rnd() * .5);
    } else if (i % 3 !== 1) {
      if (A.stump) continue;
      const from = span(.5, .62), to = span(.86, .97), len = span(22, 48), top = u => along(A, lerp(from, to, u)), ground = (p, l) => { p.y = Math.max(p.y - l, at(p.x, p.z) + 1.2); return p; };

      // A rag hangs straight down from one rib. Every fourth one still spans to the next.

      if (i % 4 === 0 && !B.stump) rag(K, u => along(A, from).lerp(along(B, from), u), u => along(A, to).lerp(along(B, to), u), 7, 4, (u, v) => new V(0, -20 * Math.sin(Math.PI * u) * (.6 + .4 * v), 0), (u, v) => .5 + rnd() * .95);
      else rag(K, top, u => ground(top(u), len * (.45 + .55 * Math.sin(u * 9 + i) ** 2)), 6, 6, () => new V(), (u, v) => 1.75 - v * .75 - rnd() * .6);
    }
  }

  // ---------- the ring wall ----------

  for (let i = 0; i < RIBS; i++) {
    const A = ribs[i], B = ribs[(i + 1) % RIBS], w = Math.max(A.wreck, B.wreck), n = 5;
    for (let k = 0; k < n; k++) {
      const h = w ? span(1.5, 11) * (1 - .55 * w) : 12, u0 = (k + .02) / n, u1 = (k + .98) / n;
      if (w && rnd() < .16 + .3 * w) continue;
      const ang = u => A.a + u * TAU / RIBS, p0 = P(X + Math.cos(ang(u0)) * (R + 1), h / 2 - 2, Z + Math.sin(ang(u0)) * (R + 1)), p1 = P(X + Math.cos(ang(u1)) * (R + 1), h / 2 - 2, Z + Math.sin(ang(u1)) * (R + 1));
      K.beam(p0, p1, 3.4, h + 2, { color: w > .3 ? 0x3c3a38 : HUE.block, kind: 3, gloss: 0 });
      if (w && rnd() < .6) { const m = p0.clone().lerp(p1, .5); K.bar(up(m, h / 2), up(m, h / 2 + span(2, 7)).addScaledVector(A.o, span(1, 5)), .35, { color: TORN, gloss: .7, seg: 4 }); }
    }
  }

  // ---------- the rooms of the standing third ----------

  const FLOOR = 6.4, rooms = [];
  for (let i = 0; i < RIBS; i++) {
    const A = ribs[i], B = ribs[(i + 1) % RIBS];
    if (!A.stands || !B.stands) continue;
    const m = A.a + TAU / RIBS / 2, o = out(m), t = tan(m), W = 2 * R * Math.sin(Math.PI / RIBS) - 9, D = 19, y = at(X + o.x * (R - 14), Z + o.z * (R - 14)), edge = off(m, STAND) / 1.02;
    const p = (a, b, h) => new V(X + o.x * (R - 6 - b) + t.x * a, y + h, Z + o.z * (R - 6 - b) + t.z * a), floors = Math.round(lerp(9, 4.4, edge ** 2) + span(-.6, .6)), cells = 3 + i % 3;
    const box = (S, a, b, h, w, hh, d, o) => S.beam(p(a, b - d / 2, h + hh / 2), p(a, b + d / 2, h + hh / 2), w, hh, o);
    // Dims the glow of the shape just added to k of its value at the back wall.

    const fade = (S, k) => { const g = S.parts[S.parts.length - 1], q = g.attributes.position, l = g.attributes.aLook; for (let v = 0; v < q.count; v++) { const b = R - 6 - (q.getX(v) - X) * o.x - (q.getZ(v) - Z) * o.z; l.setY(v, l.getY(v) * lerp(k, 1, clamp(b / D, 0, 1) ** 1.5)); } };
    box(K, 0, D / 2, -3, W, 4.4, D, { color: HUE.basalt });
    for (let k = 0; k < floors; k++) {
      const h = 1.6 + k * FLOOR, last = k === floors - 1;
      for (let c = 0; c < cells; c++) {
        const w = W / cells, a = (c + .5 - cells / 2) * w, gone = last && rnd() < .5 || k > 2 && rnd() < .14;
        if (gone) { K.bar(p(a - w * .3, D * .5, h), p(a - w * .2, D + span(1, 5), h + span(1, 4)), .3, { color: TORN, gloss: .7, seg: 4 }); continue; }

        // The bright ground outside throws light into the rooms. It fades from the open edge toward the back.

        const blue = [BLUE, 0x86a9b8, 0x9db8c4, 0x7d9aa8, 0xa8aca4][(i * 3 + (c >> 1) + (k >> 1) * 2) % 5], depth = D - (rnd() < .45 ? span(2, 10) : 0);
        box(K, a, .5, h + .05, w * .97, FLOOR - .5, .7, { color: blue, glow: span(.1, .15), gloss: 0 }); fade(K, .85);
        box(K, a + w * (rnd() < .5 ? -.24 : .2), .95, h + .1, 1.9, 3.3, .3, { color: 0x0e0f10, gloss: 0 });
        K.beam(p(a - w / 2, .9, h + FLOOR / 2 - .1), p(a - w / 2, depth - 1, h + FLOOR / 2 - .1), .5, FLOOR - .55, { color: blue, glow: .11, gloss: 0 }); fade(K, .4);
        box(K, a, depth / 2 + .4, h + FLOOR - .45, w + .1, .55, depth, { color: HUE.block, glow: .1, gloss: 0 }); fade(K, .35);
        if (rnd() < .4) K.bar(p(a + span(-.4, .4) * w, depth - .4, h + FLOOR - .2), p(a + span(-.4, .4) * w, depth + span(2, 6), h + FLOOR - span(1, 5)), .26, { color: TORN, gloss: .8, seg: 4 });
        rooms.push(1);

        // Tables are still laid. The chairs lie at the open side, where the air pushed them.

        if (k < 7 && (k * 3 + c + i) % 6 === 0) {
          const tx = a + span(-1.5, 1.5), tb = span(5, 8);
          box(near, tx, tb, h + 1.05, 3.2, .14, 1.7, { color: 0xb9ab90, glow: .22 }); for (const e of [-1.3, 1.3]) box(near, tx + e, tb, h + .1, .14, .94, 1.3, { color: HUE.iron });
          for (const e of [-1, 0, 1]) box(near, tx + e, tb + .4, h + 1.2, .5, .06, .5, { color: HUE.chalk, glow: .3 });
          for (let q = 0; q < 2; q++) { const ca = a + (q - .5) * 3.4 + span(-.6, .6), cb = depth - span(1.2, 2.4); box(near, ca, cb, h + .12, .9, .9, .12, { color: 0x9a5a3a, glow: .16 }); box(near, ca, cb + .55, h + .12, .9, .12, .9, { color: 0x9a5a3a, glow: .16 }); }
          if (rnd() < .5) box(near, a + w * .3, 1.5, h + .1, 1.6, 2.6, 1, { color: PALE, glow: .12 });
          if (rnd() < .5) box(near, a - w * .15, .98, h + 2.4, 1.5, 1.1, .12, { color: pick([0xb23a28, 0xd09a24, 0xdcd4c2]), glow: .18 });
        }
      }
    }

    // Outside, the wall keeps its skin plates, its faded band and dead round windows.

    for (let c = 0; c < 6; c++) {
      const w = W / 6, a = (c + .5 - 3) * w, h = Math.max(8, floors * FLOOR - span(0, 9));
      box(K, a, -.35, 1, w * .94, h, .5, { color: [0x37393b, 0x44464a, 0x2f3032, 0x3d3a36][(c * 3 + i) % 4], kind: 2, gloss: .1 });
      if ((c * 5 + i) % 7) box(K, a, -.78, 13, w * .94, 1.5, .3, { color: 0x6f838d, gloss: 0 });
      for (let k = 1; k < Math.floor(h / FLOOR); k += 1) if ((c + k) % 2) { const q = p(a, -.6, k * FLOOR + 5); K.bar(q, q.clone().addScaledVector(o, .7), 1.5, { color: HUE.basalt, gloss: .15, seg: 8, open: false }); }
    }
  }

  // ---------- the anchor rows ----------

  // Rows of dead blocks, each with the stump of its cut tie. One tie still holds, and its lamp still burns.

  const LIVE = [X + 62, Z + 58], dir = out(CUT), row = tan(CUT);
  const block = (x, z, yaw, S = K) => {
    const s = 6.6, g = new THREE.BoxGeometry(s * .8, 4, s * 1.3), q = g.attributes.position, y = at(x, z);
    for (let i = 0; i < q.count; i++) if (q.getY(i) > 0 && q.getZ(i) > 0) q.setZ(i, -.4);
    g.computeVertexNormals();
    S.add(g.rotateY(yaw), { color: HUE.basalt, gloss: .35, at: [x, y + .9, z] });
    return new V(x, y + 2.7, z);
  };
  for (let i = -7; i <= 7; i++) for (let j = -8; j <= 8; j++) {
    const x = X + dir.x * i * 33 + row.x * j * 29 + (i % 2 ? row.x * 8 : 0), z = Z + dir.z * i * 33 + row.z * j * 29 + (i % 2 ? row.z * 8 : 0), r = Math.hypot(x - X, z - Z);
    if (r > R - 44 || Math.hypot(x - LIVE[0], z - LIVE[1]) < 19) continue;
    const yaw = Math.atan2(dir.x, dir.z), top = block(x, z, yaw), lean = new V(dir.x * span(.1, 1.2) + span(-.5, .5), span(.5, 1.4), dir.z * span(.1, 1.2) + span(-.5, .5)).normalize(), tip = top.clone().addScaledVector(lean, span(2.5, 7));
    K.bar(top.clone().addScaledVector(lean, -1), tip, .42, { color: HUE.tie, seg: 5 });
    for (let k = 0; k < 3; k++) K.bar(tip.clone().addScaledVector(lean, -.2), tip.clone().add(new V(span(-1, 1), span(.4, 1.6), span(-1, 1))), .16, { r1: .03, color: TORN, gloss: .8, seg: 3 });
        if (j % 2) near.box(top.x - dir.x * 2.2, top.y + .2, top.z - dir.z * 2.2, .9, .8, .9, { color: 0x33302a, yaw: .3 });

    // Some of the loose ties lie where they fell, in wide loops.

    if (rnd() < .2 && Math.hypot(x - LIVE[0], z - LIVE[1]) > 60) {
      let p = top.clone(), h = rnd() * TAU, turn = span(-.42, .42);
      for (let k = 0, n = 12; k < n; k++) { h += turn; turn += span(-.16, .16); const x1 = p.x + Math.cos(h) * 6.4, z1 = p.z + Math.sin(h) * 6.4, q = new V(x1, at(x1, z1) + .32, z1); K.bar(p, q, .42, { color: 0x5c5c42, seg: 3 }); p = q; }
    }
  }
  {
    // The live tie runs dead straight from its block to the crown of a standing rib.

    const [x, z] = LIVE, to = ribs[1].pts[10], b = K.anchor(x, z, to, .55);
    K.bar(b, to, .34, { color: 0x6a6a48, gloss: .2, seg: 6 });
    K.pool(x, z, 62, .7, [1, .5, .12]);
    K.add(new THREE.OctahedronGeometry(1.05, 1), { kind: 1, glow: 2.4, at: [x, at(x, z) + 6.6, z] });
    K.bar(P(x, 1, z), P(x, 5.7, z), .16, { color: HUE.iron, seg: 5 });

    // Boot prints come in from the tram side, go around the block and leave again.

    const step = (px, pz, h, k) => { const s = k % 2 ? .24 : -.24, bx = px - Math.sin(h) * s, bz = pz + Math.cos(h) * s; near.box(bx, at(bx, bz) - .1, bz, .52, .2, .2, { color: 0x24221f, yaw: h, gloss: 0 }); };
    for (let k = 0; k < 48; k++) { const a = k / 48 * TAU; step(x + Math.cos(a) * (8.5 + Math.sin(a * 3)), z + Math.sin(a) * (8.5 + Math.sin(a * 3)), a + Math.PI / 2, k); }
    for (let k = 0; k < 60; k++) step(x + 9 + k * 1.15, z - 2 + Math.sin(k * .07) * 5, .1, k);
  }

  // ---------- the debris fan ----------

  // Curved frames of roof, rib ends, wall panels and whole rooms lie on straight rays from the ring's middle.

  const plate = (x, z, s, kind, a) => {
    const y = at(x, z), o = out(a + span(-.5, .5)), t = new V(-o.z, 0, o.x), p = (u, v, h) => new V(x + o.x * u + t.x * v, y + h, z + o.z * u + t.z * v);
    if (kind === 0) {
      const r = 1.15 * s, pt = (i, j) => { const e = (i / 3 - .5) * 1.5; return p(Math.sin(e) * r, (j / 2 - .5) * s * 1.2, (Math.cos(e) - .74) * r * 1.4 - 1.2 + j * s * .09); };
      for (let i = 0; i <= 3; i++) K.beam(pt(i, 0), pt(i, 2), .8, .9, { color: HUE.iron, gloss: .5 });
      for (let j = 0; j <= 2; j++) for (let i = 0; i < 3; i++) K.beam(pt(i, j), pt(i + 1, j), .8, .9, { color: j ? HUE.iron : TORN, gloss: .5 });
      rag(K, u => pt(u * 3, .06), u => pt(u * 3, 1.94), 3, 2, () => new V(0, -.7, 0), () => .1 + (rnd() < .6 ? 1.3 : 0));
    } else if (kind === 1) { K.beam(p(-s, 0, -.8), p(s * .9, s * .2, s * .32), s * .16, s * .22, { color: HUE.iron, gloss: .5 }); K.beam(p(s * .85, s * .19, s * .3), p(s * 1.25, s * .34, s * .62), s * .08, s * .12, { color: TORN, gloss: .8 }); }
    else if (kind === 2) { K.beam(p(-s * .6, 0, s * .1), p(s * .6, 0, s * .34), s * .9, .7, { color: pick([0x4c4e50, HUE.iron, 0x71858f]), kind: 2, gloss: .1 }); K.beam(p(-s * .6, s * .3, s * .1 + 1), p(s * .6, s * .3, s * .34 + 1), .7, 1, { color: 0x3a3b3d }); }
    else { const w = s * .5; K.beam(p(-w, 0, w * .55), p(w, 0, w * .8), w * 1.5, .6, { color: BLUE, gloss: 0 }); K.beam(p(-w, 0, -w * .5), p(w, 0, -w * .3), w * 1.5, .6, { color: HUE.block }); for (const e of [-1, 1]) K.beam(p(-w * .95, e * w * .72, w * .05), p(w * .95, e * w * .72, w * .25), .5, w * 1.05, { color: BLUE, gloss: 0 }); K.beam(p(-w * .96, 0, w * .02), p(-w * .84, 0, w * .04), w * 1.4, w, { color: 0x6f9db4, gloss: 0 }); }
  };
  for (let i = 0; i < 27; i++) {
    const a = CUT + (i - 13) / 13 * .82 + span(-.012, .012), far = lerp(1600, 950, Math.abs(i - 13) / 13) * span(.8, 1);
    for (let r = R + span(35, 90); r < far; r += lerp(72, 190, r / 1600) * span(.75, 1.4)) {
      const x = X + Math.cos(a) * r, z = Z + Math.sin(a) * r, s = lerp(19, 5.5, (r / 1600) ** .6) * span(.7, 1.5), k = rnd();
      plate(x, z, s, k < .34 ? 0 : k < .62 ? 1 : k < .88 ? 2 : 3, a);
      for (let q = 0; q < 1; q++) { const e = r + span(8, 26), m = span(.7, 2); K.box(X + Math.cos(a) * e, at(X + Math.cos(a) * e, Z + Math.sin(a) * e) - m * .3, Z + Math.sin(a) * e, m * 1.8, m, m, { color: pick([HUE.iron, TORN, HUE.basalt]), yaw: rnd() * 3, gloss: .5 }); }
    }
  }

  // Three great pieces of the roof came down whole. Each lies with one edge dug into the ground and curls back toward the
  // ring. Its cloth holds in the middle and is torn along the outer edge. The largest is 260 by 180 m.

  for (const [da, r, w, l, curl, turn, cell] of [[.1, 690, 180, 260, .95, .12, 15], [-.42, 930, 84, 120, 1, -.3, 14], [.5, 600, 74, 104, 1.1, .35, 14]]) {
    const a = CUT + da, c = P(X + Math.cos(a) * r, 0, Z + Math.sin(a) * r), o = out(a + turn), t = new V(-o.z, 0, o.x), nu = Math.round(l / cell), nv = Math.round(w / cell), rho = w / curl;
    const pt = (u, v) => { const e = (u - .5) * 1.3, k = v * curl, q = c.clone().addScaledVector(t, Math.sin(e) * l / 1.3).addScaledVector(o, (Math.cos(e) - 1) * l / 1.3 + Math.sin(k) * rho); q.y = (at(q.x, q.z) + c.y * 3) / 4 + (1 - Math.cos(k)) * rho + v * w * .1 - 3.2; return q; };
    const lip = u => .8 + .13 * Math.sin(u * 9 + r) + .1 * Math.sin(u * 23 + r * 2), gone = (u, v) => v > lip(u) + .08, hole = (u, v) => Math.sin(u * 8.1 + r) + Math.sin(v * 6.3 + u * 4 + r * .7) > 1.42;

    // Every fourth rib is as deep as the ring's own ribs.

    for (let i = 0; i <= nu; i++) for (let j = 0; j < nv; j++) if (!gone(i / nu, j / nv)) K.beam(pt(i / nu, j / nv), pt(i / nu, (j + 1) / nv), i % 4 ? .9 : 3.2, i % 4 ? 1.2 : w / 48, { color: gone(i / nu, (j + 1) / nv) ? TORN : HUE.iron, gloss: .5 });
    for (let j = 0; j <= nv; j++) for (let i = 0; i < nu; i++) if (!gone(i / nu, j / nv) && !gone((i + 1) / nu, j / nv)) K.beam(pt(i / nu, j / nv), pt((i + 1) / nu, j / nv), .7, 1, { color: 0x4c4e50, gloss: .5 });
    rag(K, u => pt(u, 0), u => pt(u, 1), nu, nv, (u, v) => new V(0, 1.3, 0), (u, v) => gone(u, v + .5 / nv) || hole(u, v) ? .1 : v > lip(u) - .1 ? 1.1 + rnd() * .4 : 1.5, PALE, .84);

    // The dug edge pushed up a bank, and three furrows lead back toward the ring.

    const ridge = (f, n, h, b) => {
      const g = [], q = k => {
        const p = f(k / n), d = f(Math.min(1, (k + .5) / n)).sub(f(Math.max(0, (k - .5) / n))).normalize(), s = new V(-d.z, 0, d.x), m = Math.sin(Math.PI * clamp(k / n, .03, .97)) ** .7;
        return [-1, span(-.35, .35), 1].map((e, i) => { const v = p.clone().addScaledVector(s, e * b * (i === 1 ? 1 : lerp(.35, 1, m) * span(.55, 1.45))); v.y = at(v.x, v.z) + (i === 1 ? h * m * span(.25, 1.3) : -.3); return v; });
      };
      let was = q(0);
      for (let k = 1; k <= n; k++) { const now = q(k); for (const e of [0, 1]) g.push(...was[e], ...now[e], ...was[e + 1], ...was[e + 1], ...now[e], ...now[e + 1]); was = now; }
      const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.Float32BufferAttribute(g, 3)); K.add(m, { color: 0xb4b0a8, gloss: 0 });
    };
    ridge(u => pt(lerp(.02, .98, u), 0).addScaledVector(o, -3), 30, w * .026, w * .06);
    for (const u of [.24, .5, .77]) for (const s of [-1, 1]) { const p = pt(u, 0), len = w * span(.8, 1.15); ridge(k => p.clone().addScaledVector(o, -5 - k * len).addScaledVector(t, s * w * .05 * (1 - .4 * k) + Math.sin(k * 5 + u * 9) * w * .02), 18, w * .009, w * .036); }
  }

  // ---------- a pinch of dust ----------

  // Every few minutes one sunlit rib shifts in the heat and drops dust in a straight line.

  const from = ribs[Math.round(RIBS * .72)].pts[10], deep = from.y - at(from.x, from.z);
  const dust = K.part(S => { for (let i = 0; i < 26; i++) S.add(new THREE.TetrahedronGeometry(span(.12, .34)), { color: HUE.dust, gloss: 0, at: [span(-.5, .5), -rnd() * 9, span(-.5, .5)] }); });
  dust.visible = false;

  return {
    update(t, dt, cam, d) {
      const s = t % 170, fall = .81 * s * s;
      dust.visible = d < 1500 && fall < deep;
      if (dust.visible) dust.position.set(from.x, from.y - 2 - fall, from.z);
    },
  };
}
