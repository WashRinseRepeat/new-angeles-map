// The Slack. The scrap quarter. Shapes, names and text are INVENTED.
// Four craters hold a web of sagging cable between crooked masts. Homes hang from it and sway in the vertex shader.

export const site = { x: -2500, z: 2500, accent: 0xffffff };

// Craters: x, z, radius, depth, rim masts, hanging homes.

const G = 1.25, BOWLS = [[-2350, 2500, 420, 120, 17, 80], [-2950, 1850, 300, 90, 14, 64], [-1750, 3150, 260, 80, 9, 26], [-3150, 2850, 210, 60, 7, 14]];

const PAINT = [0xb23a28, 0x1f8a84, 0xd09a24, 0xa9a294, 0xb23a28, 0x1f8a84, 0xd09a24, 0x7d7d79, 0xc85f2c, 0x4d6f9c, 0x7d8f45, 0xc98a92];
const GLOW = [[1, .3, .52], [.35, 1, .42], [1, .47, .12], [1, .85, .62], [1, .6, .25]];
const FLOOR_GLOW = [GLOW[0], GLOW[2], GLOW[3], GLOW[4], GLOW[2], GLOW[4], GLOW[3]];
const SULFUR = 0xa8a058, FOIL = 0x8f8d84, RUST = 0x6b4a38;

// A freight cage lands on the market every CAGE seconds and the web around it bobs.

const CAGE = 26;

export default function build(K) {
  const { V, HUE, P, at, rnd, lerp, ring, TAU, THREE } = K, [X, Z] = K.center;
  const pick = a => a[Math.floor(rnd() * a.length)], span = (a, b) => a + (b - a) * rnd(), up = (p, h) => new V(p.x, p.y + h, p.z);
  const near = K.near(1500), [MX, MZ] = BOWLS[0], MY = at(MX, MZ);
  K.place({
    name: 'The Slack', kicker: 'The scrap quarter', at: new V(MX, MY + 62, MZ), view: { dist: 270, az: 30, pol: 78 },
    text: 'The company owns the ground, so the outlaws built a town that never touches it. This is the only place in the colony where the cables sag. No guard comes here without an invitation.',
  });

  // ---------- lamps and leaks: one set of points ----------

  const dots = { p: [], c: [], s: [] };
  const dot = (p, size = 1.5, k = 1, rgb = pick(GLOW)) => { dots.p.push(p.x, p.y, p.z); dots.c.push(rgb[0] * k, rgb[1] * k, rgb[2] * k); dots.s.push(size, 0); };
  const leak = p => { dots.p.push(p.x, p.y, p.z); dots.c.push(.5, .56, .62); dots.s.push(9, 1 + rnd()); };
  const string = (q, n, size = .9) => { const c = pick(GLOW); for (let i = 1; i < n; i++) dot(up(q(i / n), -.5), size, .8, rnd() < .75 ? c : pick(GLOW)); };

  // ---------- masts ----------

  // A three-legged lattice from a to b, w0 and w1 wide.

  const lattice = (S, a, b, w0, w1, color, bay = 11) => {
    const d = b.clone().sub(a), L = d.length(), n = Math.max(2, Math.round(L / bay)), u = d.normalize(), e = new V().crossVectors(u, Math.abs(u.y) > .9 ? new V(1, 0, 0) : new V(0, 1, 0)).normalize(), f = new V().crossVectors(u, e);
    const leg = (i, j) => { const w = lerp(w0, w1, i / n) * .58, t = j / 3 * TAU; return a.clone().addScaledVector(u, L * i / n).addScaledVector(e, Math.cos(t) * w).addScaledVector(f, Math.sin(t) * w); };
    for (let j = 0; j < 3; j++) S.bar(leg(0, j), leg(n, j), .46, { color, seg: 4, gloss: .35 });
    for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { S.bar(leg(i, j), leg(i + 1, j + 1), .24, { color, seg: 3 }); if (i % 2) S.bar(leg(i + 1, j), leg(i + 1, j + 1), .24, { color, seg: 3 }); }
  };

  // A scrap anchor: a crumbling sulfur block with a hook. It has no load lamp.

  const stake = (x, z, to) => {
    const y = at(x, z), yaw = Math.atan2(to.x - x, to.z - z), s = span(3, 5);
    K.box(x, y - 1.5, z, s * 1.5, s + 1.2, s, { color: SULFUR, kind: 3, gloss: 0, yaw: -yaw });
    near.box(x + 1, y + s - .5, z - .6, s * .7, 1.1, s * .5, { color: 0x8d8648, kind: 3, gloss: 0, yaw: -yaw + .5 });
    K.bar(new V(x, y + s - 1.2, z), new V(x, y + s + .7, z), .4, { gloss: .6, seg: 6 });
    return new V(x, y + s + .3, z);
  };

  const mast = (x, z, h, a, lean) => {
    const pts = [P(x, -2.5, z)], dir = new V(Math.cos(a) * lean, 1, Math.sin(a) * lean).normalize(), n = h > 60 ? 4 : 3;
    for (let i = 1; i <= n; i++) {
      pts.push(pts[i - 1].clone().addScaledVector(dir, (h + 2.5) / n));
      dir.add(new V(span(-.16, .16), 0, span(-.16, .16))).normalize();
    }
    const T = pts[n];
    for (let i = 0; i < n; i++) {
      const A = pts[i], B = pts[i + 1], kind = Math.floor(rnd() * 3), color = pick([HUE.iron, RUST, HUE.iron, ...PAINT.slice(0, 4)]), w = lerp(7.4, 3.6, i / n);
      if (kind === 0) { K.bar(A, B, w * .3, { color, seg: 9, r1: w * .25, gloss: .4, open: true }); K.bar(A.clone().lerp(B, .46), A.clone().lerp(B, .52), w * .42, { color: pick(PAINT), seg: 9, open: false }); }
      else lattice(K, A, B, w, w * .82, color, kind === 1 ? 11 : 9);
      if (i) { K.beam(A.clone().lerp(B, -.03), A.clone().lerp(B, .03), w * 1.15, w * 1.15, { color: HUE.basalt }); K.beam(A.clone().lerp(B, .035), A.clone().lerp(B, .05), w * 1.4, w * 1.4, { color: pick(PAINT) }); }
    }
    K.drum(T.x, T.y - .8, T.z, 1.9, 1.5, 1.8, { color: HUE.iron, gloss: .6, seg: 8 });
    dot(up(T, 2.2), 2.2, 1.3);

    // Some masts carry a lookout's hut below the top, or a crane boom that never came down.

    if (rnd() < .42) {
      const c = pts[n - 1].clone().lerp(T, .55), color = pick(PAINT);
      K.box(c.x, c.y, c.z, 7, 5, 5.5, { color, kind: 2, yaw: a });
      K.box(c.x, c.y + 5.15, c.z, 8.4, .5, 6.8, { color: pick(PAINT), yaw: a });
      K.box(c.x, c.y + 1.9, c.z, 7.4, 1.5, 4.3, { color: HUE.amber, glow: 1.1, yaw: a });
      dot(up(c, -1.2), 1.8);
    } else if (rnd() < .4) {
      const t = a + span(-1, 1), tip = T.clone().add(new V(Math.cos(t) * 26, 9, Math.sin(t) * 26));
      lattice(K, up(T, -6), tip, 2.6, 1.1, pick(PAINT), 5);
      K.bar(tip, up(tip, -13), .16, { color: HUE.tie, seg: 4 });
      K.box(tip.x, tip.y - 16, tip.z, 3, 3, 3, { color: pick(PAINT) });
    }

    // Two back stays hold the pull of the web.

    for (const k of [-.42, .42]) { const r = h * span(.62, .85), sx = x + Math.cos(a + k) * r, sz = z + Math.sin(a + k) * r; K.sag(stake(sx, sz, T), up(T, -1), .3, .03, 2, { seg: 3 }); }
    return T;
  };

  // ---------- what hangs: one swaying mesh, one more of small detail ----------

  const pins = [[], []];
  const count = S => S.parts.reduce((n, g) => n + g.attributes.position.count, 0);
  const homes = [], taken = [];

  const hangs = [];

  // Puts a home below point q. c is the middle of its body.

  const home = (q, drop, type, size, yaw) => hangs.push({ q, c: up(q, -drop), type, size, yaw, tilt: span(-.09, .09), paint: [pick(PAINT), pick(PAINT), pick(PAINT)], glow: pick(GLOW), ph: rnd() * TAU, r: [rnd(), rnd(), rnd(), rnd()] });

  const body = (S, N, o) => {
    const { q, c, type, size, yaw, tilt, paint: [c0, c1, c2], glow, r } = o, u = new V(Math.sin(yaw), tilt, Math.cos(yaw)).normalize(), s = new V(Math.cos(yaw), 0, -Math.sin(yaw)), h = s.clone().cross(u).multiplyScalar(-1);
    if (h.y < 0) h.multiplyScalar(-1);
    const p = (a, b, k) => c.clone().addScaledVector(u, a).addScaledVector(s, b).addScaledVector(h, k);
    const beam = (T, a, b, k, w, hh, len, look) => T.beam(p(a - len / 2, b, k), p(a + len / 2, b, k), w, hh, look);
    let hooks = [], low = -4;
    if (type === 'can') {
      const L = size, R = r[0] < .5 ? 4.5 : 3.6, n = Math.round(L / 6);
      S.bar(p(-L / 2, 0, 0), p(L / 2, 0, 0), R, { color: c0, kind: 2, gloss: .12, seg: 12, open: false });
      for (let i = 0; i <= n; i += n > 3 ? 2 : 1) S.bar(p((i / n - .5) * L - .3, 0, 0), p((i / n - .5) * L + .3, 0, 0), R * 1.09, { color: i % 2 ? HUE.iron : c1, seg: 12, open: true });
      const a = (Math.floor(r[1] * n) + .5) / n - .5;
      S.bar(p(a * L - 2.1, 0, 0), p(a * L + 2.1, 0, 0), R * 1.035, { color: c2, seg: 12, open: true });
      for (let i = 0; i < n; i++) for (const w of [-1, 1]) if ((i * 7 + w + Math.floor(r[2] * 9)) % 4) beam(S, ((i + .5) / n - .5) * L, w * R * 1.02, R * .12, .4, 1.5, 3.3, { color: i % 3 ? HUE.amber : 0xffdcae, glow: 1.5 });
      for (const w of [-1, 1]) { S.bar(p(w * L / 2, 0, 0), p(w * (L / 2 + 1.4), 0, 0), R * .72, { color: c1, seg: 9, r1: R * .55, open: true }); S.bar(p(w * (L / 2 + .9), 0, 0), p(w * (L / 2 + 1.2), 0, 0), R * .56, { color: w > 0 ? HUE.amber : HUE.basalt, glow: w > 0 ? .75 : 0, seg: 8, open: false }); }
      hooks = [p(-L * .36, 0, R), p(L * .36, 0, R)]; low = -R;
      beam(S, L * .1, R + 1.2, -R * .7, 3, .3, L * .5, { color: HUE.iron });
      for (let i = 0; i < 4; i += 3) N.bar(p(L * (i / 6 - .15), R + 2.6, -R * .7), p(L * (i / 6 - .15), R + 2.6, -R * .7 + 1.3), .07, { color: c2, seg: 4 });
      N.bar(p(-L * .15, R + 2.6, -R * .7 + 1.3), p(L * .35, R + 2.6, -R * .7 + 1.3), .07, { color: c2, seg: 4 });
      beam(N, -L * .3, .5, R + .5, 1.6, 1.1, 2.4, { color: c1, kind: 2 });
      beam(N, L * .05, -.6, R + .4, .9, .9, L * .4, { color: FOIL, gloss: .6 });
    } else if (type === 'crate') {
      const n = 1 + Math.floor(size / 8), L = 12;
      for (let i = 0; i < n; i++) {
        const a = (r[i % 4] - .5) * 5, col = [c0, c1, c2][i % 3], y = (n / 2 - i - .5) * 5.7;
        beam(S, a, 0, y, 5.4, 5, L, { color: col, kind: 2 });
        for (const e of [-1, 1]) beam(S, a + e * 4.6, 0, y, 5.8, 5.4, .7, { color: HUE.iron });
        for (const w of [-1, 1]) beam(S, a + w * 1.2, w * 2.75, y + .5, .4, 1.6, 4.6, { color: HUE.amber, glow: 1.2 + r[i % 4] * .7 });
        beam(S, a, 3.7, y - 2.4, 2, .3, L * .7, { color: HUE.basalt });
        if (i === 0) beam(S, a, 0, y + 2.95, 6.6, .4, L * .8, { color: FOIL, gloss: .5 });
        beam(N, a - 3.4, 2.8, y - .5, .3, 3, 1.6, { color: c1 });
        beam(N, a - 3.4, 4.3, y + 1.4, 2.6, .15, 3.2, { color: c2 });
        N.bar(p(a - L * .35, 4.6, y - 1.1), p(a + L * .35, 4.6, y - 1.1), .06, { color: HUE.chalk, seg: 4 });
      }
      low = -n * 2.85; hooks = [-1, 1].map(e => p((r[0] - .5) * 5 + e * 4.6, 0, (n / 2 - .5) * 5.7 + 2.7));
    } else if (type === 'tank') {
      const R = size / 4;
      const pts = []; for (let i = 0; i <= 6; i++) { const t = i / 6 * Math.PI; pts.push(new THREE.Vector2(Math.max(.01, Math.sin(t) * R), -Math.cos(t) * R + (i > 3 ? R * .7 : i < 3 ? -R * .7 : 0))); }
      S.add(new THREE.LatheGeometry(pts, 12).applyMatrix4(new THREE.Matrix4().makeBasis(s, h, u.clone().multiplyScalar(1))), { color: c0, kind: 2, gloss: .3, at: c });
      for (const [k, w, col, g] of [[R * .72, .5, HUE.iron, 0], [-R * .72, .5, HUE.iron, 0], [R * .1, .75, HUE.amber, 1.3], [-R * .32, .9, c1, 0]]) S.bar(p(0, 0, k - w), p(0, 0, k + w), R * 1.04, { color: col, glow: g, seg: 12, open: true });
      S.bar(p(0, 0, -R * .62), p(0, 0, -R * .5), R * 1.5, { color: HUE.iron, seg: 12, open: false });
      S.bar(p(0, 0, R * 1.6), p(0, 0, R * 1.95), R * .4, { color: c2, seg: 10, open: false });
      ring(7, t => N.bar(p(Math.cos(t) * R * 1.45, Math.sin(t) * R * 1.45, -R * .5), p(Math.cos(t) * R * 1.45, Math.sin(t) * R * 1.45, -R * .5 + 1.3), .07, { color: c2, seg: 4 }));
      hooks = [p(0, 0, R * 1.9)]; low = -R * 1.7;
    } else if (type === 'bucket') {
      const R = size / 3;
      S.bar(p(0, 0, -R), p(0, 0, R * .5), R * .62, { r1: R, color: c0, seg: 12, open: true, gloss: .3, kind: 2 });
      S.bar(p(0, 0, -R * .98), p(0, 0, -R * .8), R * .6, { color: RUST, seg: 12, open: false });
      S.bar(p(0, 0, R * .4), p(0, 0, R * .62), R * 1.08, { color: HUE.iron, seg: 12, open: true });
      S.bar(p(0, 0, R * .1), p(0, 0, R * .2), R * .86, { color: HUE.basalt, seg: 12, open: false });
      beam(S, 0, 0, R * .75, R * .9, R * .95, R * 1.05, { color: c1, kind: 2 });
      beam(S, 0, 0, R * .8, R * .96, R * .36, R * .7, { color: HUE.amber, glow: 1.4 });
      beam(S, 0, 0, R * 1.3, R * 1.3, .3, R * 1.4, { color: c2 });
      hooks = [p(-R, 0, R * .6), p(R, 0, R * .6), p(0, R, R * .6), p(0, -R, R * .6)]; low = -R;
    } else {
      // A length of cut hull: a half shell with ribs, two decks and tents inside. Its open side is a lit street.

      const L = size, R = 8.5, m = 7, a0 = -.3, a1 = Math.PI + .3, pos = [], pt = (j, e, rr = R) => { const t = lerp(a0, a1, j / m); return p(e * L / 2, Math.sin(t) * rr - 2.5, Math.cos(t) * rr); };
      for (let j = 0; j < m; j++) { const A = pt(j, -1), B = pt(j + 1, -1), C = pt(j, 1), D = pt(j + 1, 1); pos.push(...A, ...C, ...B, ...B, ...C, ...D); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      S.add(g, { color: c0, kind: 2, gloss: .3 });
      for (let i = 0, n = Math.round(L / 6); i <= n; i += 2) for (let j = 0; j < m; j++) S.beam(pt(j, i / n * 2 - 1, R + .4), pt(j + 1, i / n * 2 - 1, R + .4), .9, 1, { color: i % 2 ? HUE.iron : c1 });
      for (const k of [-4.6, 1.2]) beam(S, 0, .2, k, 10, .4, L * .96, { color: HUE.basalt });
      for (let i = 0, n = Math.floor(L / 7); i < n; i++) for (const k of [-4.4, 1.4]) {
        const a = (i + .5) / n * L - L / 2, col = [c1, c2, FOIL, c0][(i + (k > 0 ? 1 : 0)) % 4];
        beam(S, a, 1.6, k + 1.8, 4.2, 3.2, 5, { color: col }); beam(S, a, -.6, k + 1.6, .4, 1.8, 3.2, { color: HUE.amber, glow: 1.5 }); beam(N, a, -2, k + 3.2, 3, .15, 5.4, { color: col });
      }
      low = -9; hooks = [-1, 1].flatMap(e => [p(e * L * .4, 2, 8.4), p(e * L * .4, 0, 7.6)]);
      for (let i = 0; i < 5; i++) dot(p((i / 4 - .5) * L * .9, -4.6, .4), 1, .9, glow);
    }
    for (const k of hooks) S.bar(k, up(q, .1), .17, { color: HUE.tie, seg: 3 });
    N.bar(up(q, -.9), up(q, .9), .5, { color: HUE.iron, gloss: .7, seg: 6 });

    // One lamp hangs below every home and lights its underside.

    const l = p(0, 0, low - 2.4);
    N.bar(p(0, 0, low), l, .06, { seg: 3 });
    dot(l, 1.7, 1.25, glow);
    if (r[3] < .5) dot(p(size * .3, 2, low - .8), 1, .9);
    if (r[2] < .08) leak(p(size * .35, 3, 1));
  };

  // ---------- the web ----------

  const webs = BOWLS.map(([x, z, r, d, n, want], b) => {
    const floor = at(x, z), tops = [];
    for (let i = 0; i < n; i++) {
      const a = (i + span(-.22, .22)) / n * TAU + b, tall = span(.32, 1) * (b ? .85 : 1), k = r * span(.985, 1.05);
      tops.push(mast(x + Math.cos(a) * k, z + Math.sin(a) * k, lerp(30, 95, tall ** 1.3), a, span(-.2, .24)));
    }
    const lines = [], half = Math.floor(n / 2);
    for (let i = 0; i < n; i++) for (const [step, sag] of [[half, span(.075, .12)], [Math.max(2, half - 2), span(.06, .1)], [1, span(.05, .1)]]) {
      if (step === half - 2 && b > 1 && i % 2) continue;
      const A = tops[i], B = tops[(i + step) % n], long = step > 1;
      lines.push({ q: K.sag(A, B, long ? .5 : .3, sag, long ? 11 : 5, { seg: 3 }), long, L: A.distanceTo(B) });
    }

    // Short cross ties knot the long lines together.

    const long = lines.filter(l => l.long);
    for (let i = 0, made = 0; i < 900 && made < n * 3.5; i++) {
      const A = pick(long).q(span(.12, .88)), B = pick(long).q(span(.12, .88)), D = A.distanceTo(B);
      if (D < 14 || D > 62) continue;
      const q = K.sag(A, B, .22, span(.05, .16), 3, { seg: 3 }); made++;
      if (made % 3 === 0) string(q, Math.round(D / 7));
    }

    // Three long cut hulls hang close to the market with their open sides to the card's view, so sizes grow toward it.

    if (!b) for (const [a, far, h] of [[-.62, 74, 62], [2.02, 70, 46], [3.5, 84, 84]]) {
      const tx = MX + Math.cos(a) * far, tz = MZ + Math.sin(a) * far, near = q => Math.hypot(q.x - tx, q.z - tz), q = long.flatMap(l => Array.from({ length: 61 }, (_, i) => l.q(.2 + i * .01))).filter(q => q.y > MY + h + 16).sort((a, b) => near(a) - near(b))[0];
      if (!q) continue;
      const c = new V(q.x, MY + h, q.z);
      taken.push({ c, rad: 24, b }); home(q, q.y - c.y, 'hull', 36, 2.094 + span(-.25, .25));
    }

    // Homes hang where there is room, lower toward the middle.

    for (let i = 0, made = 0; i < 6000 && made < want; i++) {
      const l = pick(long), q = l.q(span(.1, .9)), R = Math.hypot(q.x - x, q.z - z) / r, type = made % 14 === 4 ? 'hull' : pick(['can', 'can', 'can', 'can', 'crate', 'crate', 'crate', 'tank', 'bucket']);
      const size = type === 'can' ? pick([12, 18, 18, 24]) : type === 'crate' ? span(2, 26) : type === 'hull' ? pick([24, 30, 36]) : span(12, 20);
      const g = at(q.x, q.z), room = q.y - g - 16, drop = 9 + Math.max(0, Math.min(room - 9, rnd() ** 1.5 * lerp(75, 26, Math.min(1, R))));
      if (room < 12 || R > .97) continue;
      const c = up(q, -drop), rad = Math.max(8, size * .56);
      if (!b && Math.hypot(c.x - MX, c.z - MZ) < 50 && c.y < MY + 116) continue;
      if (!b) { const a = (c.x - MX) * .5 + (c.z - MZ) * .866, w = Math.abs((c.x - MX) * .866 - (c.z - MZ) * .5); if (a > 0 && w < 30 + a * .16 && c.y < MY + 112 + a * .14) continue; }
      if (taken.some(o => o.c.distanceTo(c) < o.rad + rad + 3 || Math.hypot(o.c.x - c.x, o.c.z - c.z) < 7)) continue;
      taken.push({ c, rad, b }); made++;
      home(q, drop, type, size, rnd() * TAU);
      if (made % 5 === 0) K.pool(c.x, c.z, 90, .024, pick(FLOOR_GLOW));
    }
    for (let i = 0; i < 5; i++) { const a = rnd() * TAU, k = r * span(.1, .62); K.pool(x + Math.cos(a) * k, z + Math.sin(a) * k, r * .6, .02, pick(FLOOR_GLOW)); }
    return { tops, lines, floor };
  });

  // Soft tubes, net tunnels and rope bridges join neighbors.

  const bridge = (S, a, b, w = 1.5) => {
    const L = a.distanceTo(b), n = Math.max(4, Math.round(L / 11)), sag = .1, q = k => a.clone().lerp(b, k).add(new V(0, -L * sag * 4 * k * (1 - k), 0)), side = new V(b.z - a.z, 0, a.x - b.x).normalize().multiplyScalar(w);
    for (let i = 0; i < n; i++) {
      const A = q(i / n), B = q((i + 1) / n);
      S.beam(A, B, w * 1.8, .22, { color: i % 3 ? RUST : pick(PAINT) });
      for (const k of [-1, 1]) { S.bar(up(A, 1.5).addScaledVector(side, k), up(B, 1.5).addScaledVector(side, k), .13, { color: HUE.tie, seg: 3 }); near.bar(A.clone().addScaledVector(side, k * .9), up(A, 1.5).addScaledVector(side, k), .07, { color: HUE.tie, seg: 3 }); }
    }
    return q;
  };
  const joined = new Set();
  taken.forEach((o, i) => {
    const by = taken.map((p, j) => [p.c.distanceTo(o.c), j]).filter(([D, j]) => j !== i && D < 95 && taken[j].b === o.b).sort((a, b) => a[0] - b[0]).slice(0, i % 5 < 1 ? 2 : 1);
    for (const [D, j] of by) {
      const key = Math.min(i, j) * 1000 + Math.max(i, j), p = taken[j];
      if (joined.has(key)) continue;
      joined.add(key);
      const u = p.c.clone().sub(o.c).normalize(), a = o.c.clone().addScaledVector(u, 4), b = p.c.clone().addScaledVector(u, -4), kind = rnd();
      if (kind < .36) { const q = K.sag(a, b, 1.25, .09, 5, { color: pick([FOIL, HUE.chalk, 0xb89a62, ...PAINT.slice(0, 3)]), seg: 6, gloss: .15, open: true }); for (let k = 1; k < 7; k++) near.bar(q(k / 7 - .006), q(k / 7 + .006), 1.42, { color: HUE.basalt, seg: 6, open: true }); }
      else if (kind < .75) { const q = bridge(K, a, b); if (rnd() < .6) string(k => up(q(k), 2.4), Math.round(D / 6), .8); }
      else { const n = Math.round(D / 8), q = k => a.clone().lerp(b, k).add(new V(0, -D * .3 * k * (1 - k), 0)); for (let k = 1; k < n; k++) K.bar(q(k / n - .004), q(k / n + .004), 1.5, { color: HUE.tie, seg: 6, open: true }); for (let t = 0; t < 4; t++) { const w = new V(0, Math.cos(t / 4 * TAU + .8) * 1.4, 0).addScaledVector(new V(u.z, 0, -u.x).normalize(), Math.sin(t / 4 * TAU + .8) * 1.4); for (let k = 0; k < 3; k++) K.bar(q(k / 3).add(w), q((k + 1) / 3).add(w), .11, { color: HUE.tie, seg: 3 }); } }
    }
  });

  // Long bridges cross the ground between the craters, on masts of their own.

  let plate;
  for (const [i, j] of [[0, 1], [0, 2], [0, 3]]) {
    const [x0, z0, r0] = BOWLS[i], [x1, z1, r1] = BOWLS[j], a = Math.atan2(z1 - z0, x1 - x0), nearest = (w, x, z) => w.tops.reduce((m, t) => Math.hypot(t.x - x, t.z - z) < Math.hypot(m.x - x, m.z - z) ? t : m);
    const A = nearest(webs[i], x0 + Math.cos(a) * r0, z0 + Math.sin(a) * r0), B = nearest(webs[j], x1 - Math.cos(a) * r1, z1 - Math.sin(a) * r1), m = A.clone().add(B).multiplyScalar(.5), T = mast(m.x, m.z, 58, a + 1.2, .12);
    for (const [p, q0] of [[A, T], [T, B]]) {
      const c = K.sag(p, q0, .55, .09, 10), low = [up(p, -26), up(q0, -26)], g = Math.max(at(m.x, m.z), low[0].y - 40);
      low.forEach(l => { l.y = Math.max(l.y, at(l.x, l.z) + 14); });
      const w = bridge(K, low[0], low[1], 2); string(k => up(w(k), 2.6), 14, 1.1);
      for (let k = 1; k < 8; k++) K.bar(c(k / 8), w(k / 8), .13, { color: HUE.tie, seg: 3 });
      if (g) home(c(.36), 11, pick(['can', 'crate']), 14, rnd() * TAU);
    }
  }

  // ---------- the market: half a hull hung by its nose, one hand above the crater floor ----------

  // The hull is drawn 34 m wide and 78 m tall and built G times as large.

  const face = new V(.5, 0, .866), side = new V(.866, 0, -.5), foot = MY + 3.6, TALL = 78, WR = 17;
  const mk = (a, b, h) => new V(MX, foot + h * G, MZ).addScaledVector(side, (a + h * .07) * G).addScaledVector(face, b * G);
  const mbox = (S, a, b, h, w, hh, d, o) => S.beam(mk(a, b - d / 2, h + hh / 2), mk(a, b + d / 2, h + hh / 2), w * G, hh * G, o);
  const hullR = h => h < 6 ? lerp(WR * .72, WR, h / 6) : h < 50 ? WR : WR * Math.sqrt(Math.max(0, 1 - ((h - 50) / (TALL - 50)) ** 2 * .97));
  {
    const n = 20, m = 14, pos = [], col = [], c = new THREE.Color(), pt = (i, j) => { const h = i / n * TALL, r = hullR(h), t = j / m * Math.PI; return mk(Math.cos(t) * r, -Math.sin(t) * r, h); };
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      const A = pt(i, j), B = pt(i, j + 1), C = pt(i + 1, j), D = pt(i + 1, j + 1);
      pos.push(...A, ...B, ...C, ...B, ...D, ...C);
      c.set(i === 12 || i === 13 ? 0xb23a28 : i === 4 ? 0x1f8a84 : (i * 5 + j * 3) % 11 === 0 ? FOIL : (i * 3 + j) % 17 === 0 ? 0xd09a24 : HUE.chalk);
      for (let k = 0; k < 6; k++) col.push(c.r, c.g, c.b);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    K.add(g, { kind: 2, gloss: .3 });

    // A warm lining takes the stalls' light.

    const warm = [], tone = [], wall = (i, j) => { const h = i / n * TALL, r = hullR(h) * .972, t = j / m * Math.PI; return mk(Math.cos(t) * r, -Math.sin(t) * r, h); };
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < m; j++) { warm.push(...wall(i, j), ...wall(i, j + 1), ...wall(i + 1, j), ...wall(i, j + 1), ...wall(i + 1, j + 1), ...wall(i + 1, j)); c.set((i * 5 + j * 3) % 7 ? 0xa8623a : 0x8a4630).multiplyScalar(j < 2 || j > m - 3 ? 1.15 : .8); for (let k = 0; k < 6; k++) tone.push(c.r, c.g, c.b); }
    const lining = new THREE.BufferGeometry(); lining.setAttribute('position', new THREE.Float32BufferAttribute(warm, 3)); lining.setAttribute('color', new THREE.Float32BufferAttribute(tone, 3));
    K.add(lining, { glow: .7, gloss: 0 });
    for (let i = 0; i < n; i++) for (const s of [-1, 1]) K.beam(mk(s * hullR(i / n * TALL), .3, i / n * TALL), mk(s * hullR((i + 1) / n * TALL), .3, (i + 1) / n * TALL), 1.3, 1.3, { color: HUE.iron, gloss: .7 });
    for (let i = 0; i <= n; i += 2) for (let j = 0; j < m; j++) K.beam(pt(i, j).addScaledVector(face, -.3), pt(i, j + 1).addScaledVector(face, -.3), .9, .9, { color: HUE.iron });

    // Eleven decks, each with stalls, awnings and a string of lamps along its edge.

    for (let k = 0; k < 11; k++) {
      const h = 2 + k * 6, r = hullR(h + 4.5) - .7, gap = k === 4 || k === 8;
      if (r < 5) continue;

      // Two decks are cut away, so two halls stand double height.

      for (const [w, b, d] of [[r * 1.96, -r * .14, r * .34], [r * 1.66, -r * .42, r * .3], [r * 1.1, -r * .7, r * .28]]) if (!gap || b < -r * .5) mbox(K, 0, b, h, w, .5, d, { color: HUE.basalt });
      mbox(K, 0, -r * .84, h + .7, r * .9, 4.6, .4, { color: 0x8a4a30, glow: .9 });
      if (!gap) { const w = r * span(1.1, 1.9), a = span(-.12, .12) * r, d = span(3, 7.5); mbox(K, a, d * .5, h + .05, w, .35, d, { color: k % 2 ? RUST : HUE.iron }); for (const e of [-.42, .42]) K.bar(mk(a + e * w, d - .6, h + .2), mk(a + e * w * .9, .6, h + 5.6), .16, { color: HUE.tie, seg: 4 }); near.bar(mk(a - w * .48, d - .2, h + 1.5), mk(a + w * .48, d - .2, h + 1.5), .08, { color: HUE.chalk, seg: 4 }); }
      const c = pick(GLOW);
      for (let a = -r * .86, i = 0; a < r * .76; i++) {
        const w = span(3.6, 8.2), m = a + w / 2, col = pick(PAINT), g = pick([HUE.amber, 0xffd9a0, 0xff9a7a, HUE.amber]), back = gap ? -r * .72 : -r * .42, tall = gap ? span(4, 8.6) : span(3, 4.4);
        a += w + span(.4, 1.6);
        if (Math.abs(m) + w / 2 > r * (gap ? .62 : .9) || rnd() < .12) continue;
        mbox(K, m, back, h + .6, w, tall, r * .3, { color: col, glow: .2 });
        mbox(K, m, back + r * .16, h + 1.5, w * .8, tall * .5, .5, { color: g, glow: span(1.7, 2.3) });
        if (!gap) K.beam(mk(m, back + r * .18, h + tall + .4), mk(m, span(.4, 3.4), h + tall - span(.4, 1.3)), w * .96 * G, .2, { color: pick(PAINT), glow: .45 });
        mbox(near, m - w * .1, back + r * .27, h + .55, w * .6, 1, .8, { color: pick(PAINT), glow: .1 });
        for (let e = -w * .3; e < w * .2; e += 1.1) mbox(near, m + e, back + r * .27 + .1, h + 1.6, .45, span(.25, .6), .45, { color: pick(PAINT), glow: .3 });
        if (rnd() < .8) { const x = m + span(-1.6, 1.6), b = gap ? back + r * .4 : span(-.6, 2.2); mbox(near, x, b, h + .45, .5 / G, 1.3 / G, .4 / G, { color: pick([0xc9c4b4, 0xb86a3a, 0x6f8a94]), glow: .06 }); near.drum(...mk(x, b, h + .45 + 1.35 / G).toArray(), .24, .2, .4, { color: HUE.chalk, seg: 6 }); }
        if (rnd() < .6) dot(mk(m, .8, h + 4.6), .8, .7, rnd() < .6 ? c : pick(GLOW));
      }
    }

    // Lean-tos hang on the outside of the shell, and long cloths hang over the cut edge.

    for (const [e, h, w] of [[1, 12, 9], [1, 31, 12], [-1, 20, 11], [-1, 41, 8], [1, 47, 8]]) {
      const a = e * (WR + w / 2 - .4), col = pick(PAINT);
      mbox(K, a, -5, h, w, .6, 9, { color: RUST }); mbox(K, a, -5.4, h + .65, w * .8, 5, 7, { color: col, kind: 2, glow: .05 }); mbox(K, a, -5.2, h + 5.8, w, .4, 8.6, { color: pick(PAINT) }); mbox(K, a, -1.75, h + 2, w * .5, 2, .4, { color: HUE.amber, glow: 1.3 });
      K.bar(mk(a + e * w * .45, -5, h), mk(e * (WR - .5), -5, h - 8), .35, { color: HUE.iron }); K.bar(mk(a + e * w * .45, -5, h + 6), mk(e * (WR - .5), -5, h + 15), .15, { color: HUE.tie, seg: 4 });
      dot(mk(a + e * w * .4, -1, h - 1), 1.5, 1.1);
    }
    for (const [a, h, w, l, col] of [[-10, 57, 5, 13, 0xb23a28], [3, 60, 4, 20, 0x1f8a84], [9.5, 40, 4.4, 15, 0xd09a24], [-5, 32, 3.6, 11, 0xdcd4c2]]) mbox(K, a, 8.2, h - l, w, l, .15, { color: col, glow: .4 });

    // Landing pads stand on brackets beside the cut edge, one for each deck, each with a small lamp.

    for (let k = 0; k < 11; k++) for (const [s, o] of [[-1, 0], [1, 3]]) {
      const h = k * 6 + o, a = hullR(h) + .4;
      if (h < 5 || a < 8) continue;
      K.drum(...mk(s * (a + .5), -1.5, h).toArray(), 2.1, 2.1, .4, { color: pick(PAINT), glow: .12, seg: 9 });
      K.bar(mk(s * (a + 1.7), -1.5, h), mk(s * hullR(h - 2.4), -.2, h - 2.4), .24, { color: HUE.iron, seg: 4 });
      near.box(...mk(s * (a + 1.7), -.6, h + .3).toArray(), .4, .7, .4, { color: HUE.amber, glow: 2.4 });
    }

    // The engine skirt, dark and cold, ends one hand above the brass plate.

    K.drum(MX - face.x * 4, foot - 2.95, MZ - face.z * 4, 9.4, 6.8, 5.2, { color: 0x3a3634, seg: 18, open: true, gloss: .6 });
    for (const k of [0, 1.7, 3.3]) K.drum(MX - face.x * 4, foot - 2.8 + k, MZ - face.z * 4, 9.65 - k * .5, 9.55 - k * .5, .5, { color: RUST, seg: 18, open: true, gloss: .5 });

    // Eight lines carry it from the web's middle.

    const nose = mk(0, -1, TALL - 1), all = webs[0].lines.filter(l => l.long).flatMap(l => [.32, .42, .5, .58, .68].map(k => l.q(k))).filter(p => p.y > nose.y + 5).sort((a, b) => a.distanceTo(nose) - b.distanceTo(nose));
    all.slice(0, 9).forEach(p => K.bar(nose, p, .45, { color: HUE.tie, seg: 5 }));
    K.drum(nose.x, nose.y - 2, nose.z, 3.2, 1.6, 4.5, { color: HUE.iron, gloss: .7, seg: 10 });
    dot(up(nose, 5), 3, 1.4, GLOW[2]);
    K.pool(MX + face.x * 34, MZ + face.z * 34, 70, .3, [1, .6, .35]);
  }

  // The company's brass plate lies on the bare floor below it.

  {
    const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 1024; c.height = 320;
    g.fillStyle = '#b08a3e'; g.fillRect(0, 0, 1024, 320); g.strokeStyle = g.fillStyle = '#2a1f0c'; g.lineWidth = 10; g.strokeRect(24, 24, 976, 272);
    g.textAlign = 'center'; g.font = '700 92px "Arial Narrow", Arial, sans-serif'; g.fillText('PROPERTY OF', 512, 142); g.fillText('THE COMPANY', 512, 248);
    for (const [x, y] of [[52, 52], [972, 52], [52, 268], [972, 268]]) { g.beginPath(); g.arc(x, y, 11, 0, TAU); g.fill(); }
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
    const x = MX + face.x * 17, z = MZ + face.z * 17, y = Math.max(at(x, z), MY) + 1, tilt = 12 * Math.PI / 180, yaw = Math.atan2(face.x, face.z);
    plate = new THREE.Mesh(new THREE.PlaneGeometry(16, 5).rotateX(tilt - Math.PI / 2).rotateY(yaw), K.lit(new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffc890, emissiveIntensity: .9, roughness: .5, metalness: .3 }), { key: 'plate' }));
    plate.position.set(x, y, z); plate.userData.noShadow = true; K.group.add(plate);
    const n = new V(face.x * Math.sin(tilt), Math.cos(tilt), face.z * Math.sin(tilt)), u = new V(face.x * Math.cos(tilt), -Math.sin(tilt), face.z * Math.cos(tilt)), c0 = new V(x, y, z).addScaledVector(n, -.75);
    K.beam(c0.clone().addScaledVector(u, -2.7), c0.clone().addScaledVector(u, 2.7), 16.6, 1.2, { color: 0x6e5424, gloss: .5 });

    // A stall lamp on a bent arm shines on it.

    const foot = P(x + side.x * 10, -.5, z + side.z * 10), head = new V(x + side.x * 6.6, y + 5, z + side.z * 6.6);
    K.bar(foot, up(foot, 5.8), .16, { color: RUST, seg: 5 }); K.bar(up(foot, 5.8), head, .14, { color: RUST, seg: 5 });
    dot(up(head, -.4), 1.1, .9, GLOW[4]); K.pool(x, z, 15, .5, [1, .72, .42]);
  }

  // ---------- the gate: one ferry hull cut in two and wedged into the rim ----------

  const ga = Math.atan2(1900 - 2500, -1820 + 2350), go = new V(Math.cos(ga), 0, Math.sin(ga)), gs = new V(-go.z, 0, go.x), GR = BOWLS[0][2] * 1.02, gx = MX + go.x * GR, gz = MZ + go.z * GR, gy = at(gx, gz);
  const gp = (a, b, h) => new V(gx, gy + h, gz).addScaledVector(gs, a).addScaledVector(go, b);
  for (const s of [-1, 1]) {
    const n = 12, m = 10, H = 62, R = 14, lean = .2, pos = [], pt = (i, j, k = 0) => { const h = i / n * H, r = (h < 36 ? R : R * Math.sqrt(Math.max(.02, 1 - ((h - 36) / (H - 36)) ** 2))) + k, t = j / m * Math.PI; return gp(s * (11 + Math.sin(t) * r + h * lean), Math.cos(t) * r + s * 3, h - 4); };
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const A = pt(i, j), B = pt(i, j + 1), C = pt(i + 1, j), D = pt(i + 1, j + 1); pos.push(...A, ...B, ...C, ...B, ...D, ...C); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    K.add(g, { color: s > 0 ? 0xb23a28 : 0xb4ad9e, kind: 2, gloss: .15 });
    for (let i = 0; i <= n; i += 2) for (let j = 0; j < m; j++) K.beam(pt(i, j, .35), pt(i, j + 1, .35), 1, .9, { color: i === 6 ? 0xd09a24 : HUE.iron });
    for (let i = 0; i < n; i++) for (const j of [0, m]) K.beam(pt(i, j), pt(i + 1, j), 1.4, 1.4, { color: HUE.iron, gloss: .7 });
    for (let k = 0; k < 7; k++) {
      const h = 3 + k * 7, off = 11 + (h + 4) * lean, r = h < 34 ? 11.6 : 11.6 - (h - 34) * .45;
      K.beam(gp(s * (off + 4.4), s * 3 - r, h), gp(s * (off + 4.4), s * 3 + r, h), 9, .5, { color: HUE.basalt });
      for (const b of [-.5, 0, .5]) { K.beam(gp(s * (off + 6.2), s * 3 + b * r - r * .2, h + 2.2), gp(s * (off + 6.2), s * 3 + b * r + r * .2, h + 2.2), 4, 3.6, { color: pick(PAINT) }); K.beam(gp(s * (off + 4), s * 3 + b * r - r * .14, h + 2.4), gp(s * (off + 4), s * 3 + b * r + r * .14, h + 2.4), .5, 1.7, { color: HUE.amber, glow: 1.3 }); }
      for (let i = 0; i < 5; i++) dot(gp(s * off, s * 3 + (i / 4 - .5) * r * 1.8, h + 4.4), .9, .8);
    }
  }
  for (let i = 0; i < 5; i++) { const h = 24 + i * 7, q = K.sag(gp(-13 - h * .2, 8 - i * 4, h), gp(13 + h * .2, 8 - i * 4, h + 3), .18, .1, 6); string(q, 9, 1.2); }
  K.pool(gx, gz, 90, .17); K.pool(gx + go.x * 50, gz + go.z * 50, 60, .17);

  // A broad hung street runs from the gate down to the market's upper decks.

  {
    const q = bridge(K, gp(0, -6, 1.5), mk(9, 4, 50), 4.5);
    for (const s of [-1, 1]) string(k => up(q(k), 3.2).addScaledVector(gs, s * 4), 30, 1);
    for (let i = 1; i < 10; i++) { const p = q(i / 10), l = webs[0].lines.filter(l => l.long).map(l => l.q(.3 + (i % 4) * .13)).sort((a, b) => a.distanceTo(p) - b.distanceTo(p)).find(a => a.y > p.y + 8); if (l) for (const s of [-1, 1]) K.bar(p.clone().addScaledVector(gs, s * 4), l, .2, { color: HUE.tie, seg: 4 }); }
  }

  // ---------- the street edge ----------

  // A road of basalt plates leads from the gate to the tram stop, between scrap yards on stilts.

  const end = new V(-1836, 0, 1916), road = Math.hypot(end.x - gx, end.z - gz) - 14;
  for (let b = -8; b < road; b += 5.6) for (const a of [-5, 0, 5]) { const p = gp(a, b + (a ? 0 : 2.6), 0); K.add(new THREE.CylinderGeometry(2.75, 2.9, 2.2, 6), { color: HUE.basalt, gloss: .75, at: [p.x, at(p.x, p.z) - .8, p.z] }); }
  for (let b = 26, i = 0; b < road; b += 26, i++) { const s = i % 2 ? 1 : -1, p = gp(s * 10.5, b, 0), y = at(p.x, p.z); K.bar(new V(p.x, y - 1.5, p.z), new V(p.x - gs.x * s * 1.6, y + 8.5, p.z - gs.z * s * 1.6), .28, { color: pick(PAINT), seg: 6 }); dot(new V(p.x - gs.x * s * 1.6, y + 8.2, p.z - gs.z * s * 1.6), 1.5, .55, GLOW[i % 5]); K.pool(p.x, p.z, 26, .2, GLOW[i % 5]); }

  const yard = (x, z, yaw, w) => {
    const u = new V(Math.sin(yaw), 0, Math.cos(yaw)), s = new V(u.z, 0, -u.x), y = Math.max(...[-1, 0, 1].flatMap(a => [-1, 0, 1].map(b => at(x + (u.x * a + s.x * b) * w * .5, z + (u.z * a + s.z * b) * w * .5)))) + 3, p = (a, b, h) => new V(x, y + h, z).addScaledVector(u, a).addScaledVector(s, b);
    K.beam(p(-w / 2, 0, 0), p(w / 2, 0, 0), w * .62, .8, { color: HUE.iron, kind: 2 });
    for (const a of [-.46, 0, .46]) for (const b of [-.27, .27]) { const f = p(a * w, b * w, 0); K.bar(new V(f.x, at(f.x, f.z) - 2, f.z), f, .5, { color: RUST, seg: 6 }); }
    for (let i = 0; i < 4; i++) for (let k = 0, n = 1 + Math.floor(rnd() * 3); k < n; k++) K.beam(p((i - 1.7) * w * .24 - 5, -w * .17 + span(-1, 1), k * 5.2 + 3), p((i - 1.7) * w * .24 + 5, -w * .17 + span(-1, 1), k * 5.2 + 3), 4.8, 5, { color: pick(PAINT), kind: 2 });
    for (let i = 0; i < 3; i++) K.bar(p(-w * .3, w * .1 + i * 3.4, 2), p(w * .12, w * .1 + i * 3.4, 2), 1.5, { color: pick([RUST, HUE.iron, ...PAINT]), seg: 10, open: true });
    K.beam(p(w * .3, w * .16, 2.9), p(w * .3 + 7, w * .16, 2.9), 6, 5, { color: pick(PAINT), kind: 2 }); K.beam(p(w * .3 + 1, w * .16, 3.2), p(w * .3 + 6, w * .16, 3.2), 6.5, 1.6, { color: HUE.amber, glow: 1.2 });
    const j = p(0, 0, 0), m = p(0, w * .02, 0), T = up(m, 30), tip = p(w * .55, w * .1, 24);
    lattice(K, m, T, 2.4, 1.6, pick(PAINT), 8); lattice(K, up(m, 5), tip, 1.8, .8, pick(PAINT), 8); K.bar(T, tip, .15, { color: HUE.tie, seg: 4 }); K.bar(tip, up(tip, -14), .15, { color: HUE.tie, seg: 4 }); K.beam(up(tip, -16).addScaledVector(u, -2), up(tip, -16).addScaledVector(u, 2), 3, 3, { color: pick(PAINT) });
    dot(up(T, 1.4), 1.8, 1.3); dot(p(w * .3, w * .16, 7), 1.6, 1.2); dot(p(-w * .3, 0, 5), 1.4, 1);
    K.pool(j.x, j.z, w * 1.1, .6, pick(GLOW));
  };
  for (const [a, b, w] of [[48, 74, 44], [-46, 92, 40], [50, 160, 40], [-44, 176, 46]]) { const p = gp(a, b, 0); yard(p.x, p.z, Math.atan2(go.x, go.z), w); }
  for (const [x, z, t] of [[-2660, 2215, .8], [-1925, 2830, 2.3], [-2795, 2700, 1.2], [-2560, 1950, .4], [-2010, 3300, 1.8], [-3160, 2230, 2.7]]) yard(x, z, t, 38);
  for (const [a, b] of [[24, 40], [-25, 48], [26, 120], [-24, 138]]) { const p = gp(a, b, 0); K.winch(p.x, p.z, ga + 1.5, { color: RUST }); }

  // ---------- one mesh for the homes, one for their small detail ----------

  let small;
  const big = K.part(S => {
    small = K.part(N => { for (const o of hangs) { body(S, N, o); pins[0].push([count(S), o]); pins[1].push([count(N), o]); } });
  });
  delete big.userData.noShadow;
  [big, small].forEach((m, k) => {
    const n = m.geometry.attributes.position.count, pin = new Float32Array(n * 4);
    let i = 0;
    for (const [to, { q, ph }] of pins[k]) for (; i < to; i++) pin.set([q.x, q.y, q.z, ph], i * 4);
    m.geometry.setAttribute('aPin', new THREE.BufferAttribute(pin, 4));
  });
  const mat = K.lit(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }), {
    look: true, key: 'slack',

    // The lamps below throw their colors on the homes' undersides and flanks.

    emit: `vec3 bn = normalize(vWN); if (!gl_FrontFacing) bn = -bn;
      float hue = cell(floor(vWP.xz / 38.));
      vec3 lc = hue < .25 ? vec3(1., .4, .5) : hue < .45 ? vec3(.5, 1., .55) : vec3(1., .62, .34);
      totalEmissiveRadiance += own * lc * (.15 + .34 * smoothstep(.25, -1., bn.y));`,
  });
  const base = mat.onBeforeCompile;
  mat.onBeforeCompile = s => {
    base(s);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aPin; uniform float uTime;')
      .replace('vec4 wp0 = vec4(position, 1.);', `
        vec3 arm = transformed - aPin.xyz;
        float cage = mod(uTime, ${CAGE}.), far = distance(aPin.xz, vec2(${MX}., ${MZ}.));
        vec2 sw = vec2(sin(uTime * .41 + aPin.w), cos(uTime * .33 + aPin.w * 1.7)) * .013;
        transformed.xz += sw * -arm.y; transformed.y += dot(sw, arm.xz) + .7 * exp(-far / 130. - cage * .35) * sin(cage * 2.6 - far * .03);
        vec4 wp0 = vec4(transformed, 1.);`);
  };
  big.material = small.material = mat;

  // ---------- points ----------

  {
    // One stolen load lamp burns green over the market.

    dot(mk(WR + 1.6, 1, 52), 3.4, 1.8, [.2, 1, .35]);
    const g = new THREE.BufferGeometry(), size = new THREE.Vector2();
    g.setAttribute('position', new THREE.Float32BufferAttribute(dots.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(dots.c, 3)); g.setAttribute('aSize', new THREE.Float32BufferAttribute(dots.s, 2));
    const uH = { value: 800 }, m = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: { uTime: K.light.uTime, uH }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec3 color; attribute vec2 aSize; varying vec3 vC; varying float vPuff; uniform float uTime, uH;
        void main() {
          vec4 v = modelViewMatrix * vec4(position, 1.);
          float w = aSize.x, k = 1.; vPuff = step(.5, aSize.y);
          if (vPuff > .5) { float a = fract(uTime * .21 + aSize.y * 7.); w *= .15 + a; k = (1. - a) * .5 * step(.4, fract(uTime * .013 + aSize.y * 3.)); v.xyz += mat3(viewMatrix) * vec3(a * 5., -a * a * 2., a * 3.); }
          float px = w * 2.4 * projectionMatrix[1][1] * uH * .5 / -v.z, m = vPuff > .5 ? 0. : 2.6;
          gl_PointSize = clamp(px, m, 160.); vC = color * k * (vPuff > .5 ? 1. : 2.3 * clamp(px / m, .42, 1.) * mix(1., .2, smoothstep(2500., 8000., -v.z)));
          gl_Position = projectionMatrix * v;
        }`,
      fragmentShader: `varying vec3 vC; varying float vPuff;
        void main() { float r = length(gl_PointCoord - .5) * 2., a = max(1. - r, 0.); gl_FragColor = vec4(vPuff > .5 ? vC * a * a : vC * (a * a * .55 + smoothstep(.42, .28, r) * 1.6), 1.); }`,
    }));
    m.frustumCulled = false; m.userData.noShadow = true;
    m.onBeforeRender = r => { uH.value = r.getDrawingBufferSize(size).y; };
    K.group.add(m);
  }

  // ---------- baskets and the freight cage ----------

  const runs = [...webs[0].lines.filter(l => l.long).slice(0, 12), ...webs[1].lines.filter(l => l.long).slice(0, 9), ...webs[2].lines.filter(l => l.long).slice(0, 3)].map(({ q }, i) => ({ a: q(.04), m: q(.5), b: q(.96), T: 70 + i * 7 % 40, ph: i * .37 }));
  const M = new THREE.Matrix4(), baskets = K.copies(S => {
    S.bar(new V(0, .6, 0), new V(0, -3, 0), .1, { seg: 4 }); S.bar(new V(-.8, .5, 0), new V(.8, .5, 0), .5, { gloss: .7, seg: 6 });
    S.box(0, -5.4, 0, 2.6, 2.2, 3.6, { color: 0xd09a24 }); S.box(0, -4.9, 0, 2.75, .7, 2.6, { color: HUE.amber, glow: 2 }); S.box(0, -3.1, 0, 3, .2, 4, { color: 0xb23a28 });
  }, Array.from({ length: runs.length + 1 }, () => new THREE.Matrix4()), { moving: true });

  // The cage's rope runs over the market's face.

  const cage = mk(-6, 9, 0);

  return {
    update(t, dt, cam, d) {
      small.visible = d < 1500; plate.visible = d < 900;
      for (let i = 0; i < runs.length; i++) {
        const r = runs[i], k = .5 - .5 * Math.cos((t / r.T + r.ph) * TAU), a = (1 - k) * (1 - 2 * k), b = 4 * k * (1 - k), c = k * (2 * k - 1);
        M.makeTranslation(r.a.x * a + r.m.x * b + r.b.x * c, r.a.y * a + r.m.y * b + r.b.y * c - .8, r.a.z * a + r.m.z * b + r.b.z * c);
        baskets.setMatrixAt(i, M);
      }
      const s = (t % CAGE) / CAGE, lift = s < .3 ? 0 : s < .6 ? (s - .3) / .3 : s < .7 ? 1 : (1 - s) / .3, e = lift * lift * (3 - 2 * lift);
      M.makeScale(1.7, 1.7, 1.7).setPosition(cage.x, cage.y + 12 + e * 70 * G, cage.z);
      baskets.setMatrixAt(runs.length, M);
      baskets.instanceMatrix.needsUpdate = true;
    },
  };
}
