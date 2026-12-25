// Deadweight. The garrison. Shapes, names and text are INVENTED.

export const site = { x: 3000, z: 2900, accent: 0xdcebff };

// Half sizes of the slab at its foot and its top, the slit's height, and the five courses above it.

const FOOT = [200, 120], TOP = [230, 150], SLIT = 8, COURSES = 5, RISE = 6;

// The sunken road, as rectangles from the fort to the open ground: x0, x1, z0, z1. It turns twice.

const ROAD = [[-67, -53, 108, 247], [-53, 77, 233, 247], [63, 77, 247, 420]], DEEP = 12, RAMP = [300, 418], GATE = -60;
const COLD = 0xdcebff, COAL = 0x2b2d31;

export default function build(K) {
  const { THREE, V, HUE, P, at, rnd, lerp, ring, TAU } = K, [X, Z] = K.center;
  let Y = -1e9;
  for (let i = -5; i <= 5; i++) for (let j = -4; j <= 4; j++) Y = Math.max(Y, at(X + i * 40, Z + j * 30));
  Y += .8;
  const S0 = Y + SLIT, ROOF = COURSES * RISE;
  K.place({
    name: 'Deadweight', kicker: 'The garrison', at: P(X, 40, Z), view: { dist: 560, az: 30, pol: 77 },
    text: 'Six million tonnes of rubble float on the air of the rooms below. The army uses no ties, because a tie can be cut. The soldiers came for the war and never went home.',
  });

  // A block between two quads of four corners, foot and top, both in the same turn.

  const block = (S, a, b, o = {}) => {
    const pos = [], q = (p, r, s, t) => { for (const k of [p, r, s, p, s, t]) pos.push(k.x, k.y, k.z); };
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; q(a[i], a[j], b[j], b[i]); }
    q(b[0], b[1], b[2], b[3]); if (o.under) q(a[3], a[2], a[1], a[0]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    return S.add(g, o);
  };

  // Gives the last shape a glow that fades from its foot to its top.

  const fade = (S, y0, y1, g0, g1 = 0) => { const { position: p, aLook: l } = S.parts[S.parts.length - 1].attributes; for (let i = 0; i < p.count; i++) l.setY(i, lerp(g0, g1, Math.min(1, Math.max(0, (p.getY(i) - y0) / (y1 - y0))))); };

  // The four sides, as the outward direction and the direction along the wall. along runs to the half length.

  const SIDES = [[new V(0, 0, 1), new V(1, 0, 0), 0, 1], [new V(1, 0, 0), new V(0, 0, -1), 1, 0], [new V(0, 0, -1), new V(-1, 0, 0), 0, 1], [new V(-1, 0, 0), new V(0, 0, 1), 1, 0]];

  const near = K.near(900);

  // ---------- the slab ----------

  // One cast block of a course: its face, its ends and its underside. The slit lights the undersides, less with each
  // course, and the faces stay dark.

  const LEAN = 1.4, STEP = (TOP[0] - FOOT[0] - COURSES * LEAN) / (COURSES - 1), UNDER = [7, 4.6, 3.2, 2.2, 1.5], FACE = [2.2, 1.4, 1, .7, .5];
  const stone = (S, a, b, c) => {
    const pos = [], glow = [], q = (g, p, r, s, t) => [0, 1, 2, 0, 2, 3].forEach(k => { const v = [p, r, s, t][k]; pos.push(v.x, v.y, v.z); glow.push(g[k]); });
    q([FACE[c], FACE[c], .1, .1], a[1], a[2], b[2], b[1]);
    q([.2, .5, .1, .1], a[0], a[1], b[1], b[0]); q([.5, .2, .1, .1], a[2], a[3], b[3], b[2]);
    q([UNDER[c], UNDER[c], UNDER[c] * .75, UNDER[c] * .75], a[3], a[2], a[1], a[0]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    S.add(g, { color: [0x2a2b2e, 0x2d2e31, 0x27282b, 0x303134][Math.floor(rnd() * 4)], kind: 3, gloss: .06 });
    const l = S.parts.at(-1).attributes.aLook;
    glow.forEach((v, i) => l.setY(i, v));
  };

  // It rides on the air, so it is one moving part. Its origin is the foot of the first course.

  const stamps = [], slab = K.part(S => {
    S.box(0, .2, 0, FOOT[0] * 2 - 3, ROOF - 1.4, FOOT[1] * 2 - 3, { color: 0x17181b });
    S.box(0, -.6, 0, FOOT[0] * 2 - 5, .6, FOOT[1] * 2 - 5, { color: COLD, glow: .4 });
    for (let c = 0; c < COURSES; c++) {
      const y0 = c * RISE + .12, y1 = (c + 1) * RISE - .12, lo = FOOT.map(v => v + c * (STEP + LEAN)), hi = lo.map(v => v + LEAN);
      for (const [n, s, ox, sx] of SIDES) {
        const L0 = sx ? lo[0] : lo[1], L1 = sx ? hi[0] : hi[1], D0 = ox ? lo[0] : lo[1], D1 = ox ? hi[0] : hi[1], N = Math.round(L1 * 2 / (13 + c % 2 * 3)), cuts = Array.from({ length: N + 1 }, (_, i) => (i / N + (i && i < N ? (rnd() - .5) * .5 / N : 0)) * 2 - 1);
        for (let i = 0; i < N; i++) {
          const last = i === N - 1, j = i && !last ? rnd() * 2 : 0, u0 = cuts[i], u1 = cuts[i + 1], gap = .28, end0 = i ? gap : 0, end1 = last ? 0 : -gap, r0 = i ? rnd() * .8 : 0, r1 = last ? 0 : rnd() * .8, p = (u, L, D, y, g) => s.clone().multiplyScalar(u * L + g).addScaledVector(n, D).setY(y);
          stone(S, [p(u0, L0, D0 - 7.6, y0, end0), p(u0, L0, D0 + j, y0 + r0, end0), p(u1, L0, D0 + j, y0 + r1, end1), p(u1, L0, D0 - 7.6, y0, end1)], [p(u0, L1, D1 - 7.6, y1, end0), p(u0, L1, D1 + j, y1, end0), p(u1, L1, D1 + j, y1, end1), p(u1, L1, D1 - 7.6, y1, end1)], c);
          if (c === 1 && i % 3 === 1) stamps.push([p((u0 + u1) / 2, L0, D0 + j, y0, 0), p((u0 + u1) / 2, L1, D1 + j, y1, 0), s, n]);
        }
      }
    }

    // The roof's low parapet and the gun drums' beds.

    for (const [n, s, ox, sx] of SIDES) { const L = (sx ? TOP[0] : TOP[1]) - 2, D = (ox ? TOP[0] : TOP[1]) - 3, a = s.clone().multiplyScalar(-L).addScaledVector(n, D).setY(ROOF + .5), b = s.clone().multiplyScalar(L - 4).addScaledVector(n, D).setY(ROOF + .5); S.beam(a, b, 2.4, 2, { color: 0x6a6c70, gloss: .3 }); }
    for (const x of [-1, 1]) for (const z of [-1, 1]) { S.drum(x * 184, ROOF - 1, z * 106, 24, 22, 2.8, { color: 0x3c3e42, seg: 40, gloss: .3 }); ring(20, a => S.box(x * 184 + Math.cos(a) * 20.4, ROOF + 1.6, z * 106 + Math.sin(a) * 20.4, .8, .7, .8, { color: HUE.iron })); }
  });
  slab.position.set(X, S0, Z);

  // The bare roof is raked rubble in broad beds. Its shader draws packed stones, and loose ones lie on top, each with
  // the long shadow of the low sun.

  const roofMat = K.lit(new THREE.MeshStandardMaterial({ color: 0x64625e, roughness: 1 }), { key: 'garrison roof', head: `
    vec4 stones(vec2 p) {
      vec2 g = floor(p), f = fract(p), o = vec2(0.); float a = 9., b = 9., id = 0.;
      for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 c = vec2(x, y), r = c + .1 + .8 * vec2(cell(g + c), cell(g + c + 57.)) - f; float d = dot(r, r); if (d < a) { b = a; a = d; o = r; id = cell(g + c + 113.); } else b = min(b, d); }
      return vec4(o, sqrt(b) - sqrt(a), id);
    }` }), litRoof = roofMat.onBeforeCompile;
  roofMat.onBeforeCompile = s => {
    litRoof(s);
    s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `
      float px = max(length(fwidth(vWP.xz)), 1e-4), big_ = 1. - smoothstep(.5, 2.2, px), small_ = 1. - smoothstep(.2, .8, px);
      vec4 A = stones(vWP.xz / 3.1), B = stones(vWP.xz / 1.07 + 9.);
      vec2 bed = abs(fract((vWP.xz - vec2(${X.toFixed(1)}, ${Z.toFixed(1)})) / vec2(46., 50.)) - .5) * vec2(46., 50.);
      diffuseColor.rgb *= mix(.8, (.45 + .7 * A.w) * smoothstep(.0, .22, A.z), big_) * mix(.9, (.7 + .4 * B.w) * smoothstep(0., .2, B.z), small_) * mix(1., .45, step(min(23. - bed.x, 25. - bed.y), .7));`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      if (vWN.y > .5) normal = normalize((viewMatrix * vec4(normalize(vec3(0., 1., 0.) - vec3(A.x, 0., A.y) * .26 * big_ - vec3(B.x, 0., B.y) * .2 * small_), 0.)).xyz);`);
  };
  const roof = new THREE.Mesh(new THREE.BoxGeometry(TOP[0] * 2 - 3, 1, TOP[1] * 2 - 3).translate(0, ROOF - .5, 0), roofMat);
  roof.userData.noShadow = true;
  slab.add(roof);
  const spots = [], m0 = new THREE.Matrix4();
  while (spots.length < 230) { const x = (rnd() * 2 - 1) * 220, z = (rnd() * 2 - 1) * 140; if (Math.hypot(Math.abs(x) - 184, Math.abs(z) - 106) < 32) continue; const k = .8 + 1.5 * rnd() ** 3; spots.push(m0.clone().makeScale(k, k, k).setPosition(x, ROOF, z)); }
  slab.add(K.copies(S => {
    S.add(new THREE.OctahedronGeometry(1, 0).applyMatrix4(new THREE.Matrix4().makeRotationY(.5)).scale(1.1, .75, .9), { color: 0x3c3b39, gloss: 0, at: [0, .25, 0] });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([.3, .22, -.8, -11, .22, .2, .3, .22, .8], 3)); S.add(g, { color: 0x08080a, gloss: 0 });
  }, spots, { moving: true }));

  // Its shadow comes from a smaller block inside it, so the flat roof does not shade itself. The drums do the same.

  const inside = (a, b, y) => [[-a, b], [a, b], [a, -b], [-a, -b]].map(([x, z]) => new V(X + x, S0 + y, Z + z));
  block(K, inside(FOOT[0] - 5, FOOT[1] - 5, .5), inside(TOP[0] - 9, TOP[1] - 9, ROOF - 3), { color: 0x17181b });
  for (const x of [-1, 1]) for (const z of [-1, 1]) K.drum(X + x * 184, S0 + ROOF - 3, Z + z * 106, 13, 9, 7, { seg: 16, color: 0x34363a });

  // Four squat gun drums that turn together.

  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), v4 = new V(), one = new V(1, 1, 1), UP = new V(0, 1, 0);
  const guns = K.copies(S => {
    S.drum(0, 0, 0, 16.5, 15.4, 3.6, { seg: 32, color: 0x4b4d51, gloss: .45, kind: 2 });
    S.drum(0, 3.6, 0, 15.4, 11.5, 2.4, { seg: 32, color: 0x585a5e, gloss: .5 });
    S.box(9, 1, 0, 14, 4, 10, { color: 0x34363a, gloss: .4 });
    for (const z of [-2.6, 2.6]) { S.bar(new V(12, 3.2, z), new V(37, 4.6, z), 1.15, { color: 0x6b6d70, gloss: .7, seg: 12, open: false }); S.bar(new V(33.6, 4.41, z), new V(37.6, 4.63, z), 1.6, { color: 0x34363a, seg: 12, open: false }); }
    for (const a of [2.2, 3.14, 4.08]) S.add(new THREE.OctahedronGeometry(.75, 1), { color: HUE.red, glow: 4, at: [Math.cos(a) * 11, 6.3, Math.sin(a) * 11] });
    S.box(-8, 5.6, 0, 5, 1.2, 7, { color: 0x34363a });
  }, Array.from({ length: 4 }, () => m4), { moving: true });

  // ---------- the slit ----------

  K.box(X, Y - 17, Z, FOOT[0] * 2 - 2, 17, FOOT[1] * 2 - 2, { color: HUE.basalt, gloss: .35 });
  for (const [n, s, ox, sx] of SIDES) {
    const L = sx ? FOOT[0] : FOOT[1], D = ox ? FOOT[0] : FOOT[1], c = new V(X, Y, Z), p = (u, d, y) => c.clone().addScaledVector(s, u).addScaledVector(n, d).setY(Y + y), N = Math.round(L / 5.4);

    // The rooms' cold windows stand behind the piers, between dark posts.

    for (const [u0, u1] of n.z > 0 ? [[-L + 10, GATE - 10], [GATE + 10, L - 10]] : [[-L + 10, L - 10]]) K.beam(p(u0, D - 10, 3.7), p(u1, D - 10, 3.7), .6, 6.6, { color: COLD, glow: 1.3 });
    for (let i = 0; i <= N; i++) K.beam(p(lerp(-L + 10, L - 10, i / N), D - 9.2, -.4), p(lerp(-L + 10, L - 10, i / N), D - 9.2, 7.6), .8, .8, { color: 0x15161a });
    K.beam(p(-L + 10, D - 9, 2.2), p(L - 10, D - 9, 2.2), .5, .5, { color: 0x15161a });
    const n1 = sx ? 19 : 11;
    for (let i = 0; i < n1; i++) {
      const u = lerp(-L + 6, L - 6, (i + .5) / n1), f = p(u, D - 4.4, -.3);
      if (n.z > 0 && Math.abs(u - GATE) < 12) continue;
      K.drum(f.x, f.y, f.z, 3.4, 2.7, 1.6, { seg: 8, color: 0x3a3c40 }); K.drum(f.x, f.y + 1.6, f.z, 2.5, 2.5, 5, { seg: 12, color: 0x55575b, gloss: .4 });
      K.drum(f.x, f.y + 6.6, f.z, 3.3, 3.3, .8, { seg: 12, color: 0xb9bcc0, gloss: .85 });
    }
    for (let u = -L + 10; u < L; u += 24) { const q = p(u, D + 9, 0); K.pool(q.x, q.z, 34, .42, [.72, .86, 1.1]); }

    // A sloped foot of slag leads from the plinth to the ground.

    const a = [p(-L - 9, D + 9, -7), p(L + 9, D + 9, -7)], b = [p(-L + 1, D - 1, -.5), p(L - 1, D - 1, -.5)];
    const cuts = n.z > 0 ? [[-1, (-68.5 + L) / (2 * L) * 2 - 1], [(-51.5 + L) / (2 * L) * 2 - 1, 1]] : [[-1, 1]];
    for (const [k0, k1] of cuts) { const g = (q, k) => q[0].clone().lerp(q[1], (k + 1) / 2), x = (k, q) => { const v = g(q, k); if (cuts.length > 1 && Math.abs(k) < 1) v.x = X + k * L; return v; }; block(K, [x(k0, a).addScaledVector(n, -10), x(k0, a), x(k1, a), x(k1, a).addScaledVector(n, -10)], [x(k0, b).addScaledVector(n, -1), x(k0, b), x(k1, b), x(k1, b).addScaledVector(n, -1)], { color: 0x36383c, kind: 3, gloss: .1 }); fade(K, Y - 5, Y - .5, .6, 7); }
  }

  // ---------- the sunken road ----------

  const G = at(X, Z + 260), floorAt = z => lerp(G - DEEP, G - .6, Math.min(1, Math.max(0, (z - RAMP[0]) / (RAMP[1] - RAMP[0]))));
  for (const [x0, x1, z0, z1] of ROAD) K.hole(X + (x0 + x1) / 2, Z + (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2);
  const slope = (x0, x1, z0, z1, o) => { const f = (x, z, h) => new V(X + x, floorAt(z) + h, Z + z); block(K, [f(x0, z0, -2), f(x0, z1, -2), f(x1, z1, -2), f(x1, z0, -2)], [f(x0, z0, 0), f(x0, z1, 0), f(x1, z1, 0), f(x1, z0, 0)], o); };
  const deck = { color: 0x3a3c40, gloss: .45 };
  slope(-68, -52, 107, 248, deck); slope(-52, 78, 232, 248, deck); slope(62, 78, 248, 300, deck); slope(62, 78, 300, 419, deck);

  // Retaining walls with a cold lamp strip, a curb above ground, and ribs. a and b are the wall's ends.

  const wall = (xa, za, xb, zb, side) => {
    const L = Math.hypot(xb - xa, zb - za), ux = (xb - xa) / L, uz = (zb - za) / L, nx = -uz * side, nz = ux * side, n = Math.ceil(L / 14);
    for (let i = 0; i < n; i++) {
      const p = (k, d, h) => { const x = lerp(xa, xb, k / n) + nx * d, z = lerp(za, zb, k / n) + nz * d; return new V(X + x, h, Z + z); }, a = p(i, .9, 0), b = p(i + 1, .9, 0), top = Math.max(at(a.x, a.z), at(b.x, b.z)) + 1.3, low = Math.min(floorAt(a.z - Z), floorAt(b.z - Z)) - 2, h = top - low;
      K.beam(a.clone().setY(low + h / 2), b.clone().setY(low + h / 2), 2.2, h, { color: 0x2c2e32, kind: 3, gloss: .15 });
      const f = p(i + .5, -.5, 0), fy = floorAt(f.z - Z);
      K.beam(p(i, -.35, floorAt(a.z - Z) + 1.6), p(i + 1, -.35, floorAt(b.z - Z) + 1.6), .3, .35, { color: COLD, glow: 1.7 });
      if (top - fy > 5) K.box(f.x, fy - 1, f.z, .9 + Math.abs(nz) * .3, top - fy + .4, .9 + Math.abs(nx) * .3, { color: 0x4a4c50 });
    }
  };
  wall(-67, 108, -67, 247, 1); wall(-53, 108, -53, 233, -1); wall(-68, 247, 63, 247, 1); wall(-53, 233, 77, 233, -1); wall(63, 248, 63, 420, 1); wall(77, 232, 77, 420, -1);

  // The gate under the slab, blast doors at both turns, and the guardroom at the ramp's mouth.

  const gate = (x, z, w, h, turn) => {
    const y = floorAt(z), c = new V(X + x, y, Z + z), a = turn ? new V(0, 0, 1) : new V(1, 0, 0), o = (u, v, d) => c.clone().addScaledVector(a, u).add(new V(turn ? d : 0, v, turn ? 0 : d));
    for (const k of [-1, 1]) K.beam(o(k * (w / 2 - .7), -1, 0), o(k * (w / 2 - .7), h, 0), 2, 3.2, { color: 0x6a6c70, gloss: .5 });
    K.beam(o(-w / 2, h, .1), o(w / 2, h, .1), 3.6, 2, { color: 0x6a6c70, gloss: .5 });
    for (const k of [-1, 1]) K.add(new THREE.OctahedronGeometry(.5, 1), { color: HUE.red, glow: 3.5, at: o(k * (w / 2 - .7), h + 1.6, .2) });
  };
  gate(-46, 240, 14, 9, true); gate(56, 240, 14, 9, true); gate(70, 290, 14, 9, false);

  // The main gate: a steel door four meters back in a lit frame, under a dark lintel that fills the slit's bay.

  {
    const y = floorAt(125), o = (u, v, d) => new V(X + GATE + u, y + v, Z + d), STEEL = 0x9a9da2, H = 9.4, sill = Y + SLIT - y;
    K.box(X + GATE, y + H + .6, Z + 121.5, 24, sill - H - 1.4, 8, { color: 0x1b1c1f, gloss: .2, kind: 2 });
    K.box(X + GATE, y - 1, Z + 119.6, 14, H + 2, 1.6, { color: 0x5c5f64, gloss: .55, kind: 2, glow: .5 });
    for (const v of [2.2, 4.6, 7]) K.box(X + GATE, y + v, Z + 120.6, 11.6, .5, .5, { color: STEEL, gloss: .6, glow: .25 });
    K.box(X + GATE, y, Z + 120.6, .5, H, .3, { color: 0x101113 });
    for (const k of [-1, 1]) {
      K.beam(o(k * 6.3, -1, 125.6), o(k * 6.3, H + .6, 125.6), 1.4, 1.6, { color: STEEL, gloss: .6, glow: .55 });
      K.beam(o(k * 5.75, .3, 123.2), o(k * 5.75, H - .3, 123.2), .3, .5, { color: COLD, glow: 2.4 });
      K.add(new THREE.OctahedronGeometry(.6, 1), { color: HUE.red, glow: 3.5, at: o(k * 8.4, H + 2.4, 126) });
    }
    K.beam(o(-7, H + .2, 125.6), o(7, H + .2, 125.6), 1.6, 1.4, { color: STEEL, gloss: .6, glow: .55 });
    K.beam(o(-5.6, H - .6, 123.2), o(5.6, H - .6, 123.2), .5, .3, { color: COLD, glow: 2.4 });

    // The lamps in the frame light the road.

    const g = new THREE.PlaneGeometry(13, 34, 4, 6).rotateX(-Math.PI / 2);
    K.add(g, { color: 0x6b7076, gloss: .3, at: [X + GATE, y + .17, Z + 143] });
    const { position: p, aLook: l } = K.parts.at(-1).attributes;
    for (let i = 0; i < p.count; i++) l.setY(i, 1.5 * Math.max(0, 1 - Math.hypot((p.getX(i) - X - GATE) / 9, (p.getZ(i) - Z - 126) / 33)) ** 1.3);

    // The steel rule on the right-hand pillar shows how high the slab rides today.

    const rx = X + GATE + 9.6, ry = Y - 1.2, rz = Z + 125.7;
    K.box(rx, ry - .6, rz - 1.2, 3.4, 9.7, 1.6, { color: 0x1b1c1f, gloss: .3 }).box(rx, ry, rz - .2, 1.7, 9, .3, { color: 0xe4e7ea, gloss: .3, glow: .5 });
    for (let i = 0; i < 18; i++) K.box(rx + (i % 2 ? .4 : .15), ry + .2 + i * .5, rz + .12, i % 2 ? .9 : 1.4, .16, .12, { color: 0x0c0d0f });
    K.box(rx - 1.5, ry + 7.1, rz + .1, 1.5, .5, .5, { color: HUE.red, glow: 2.6 });
  }

  // ---------- the bare strip and its edge ----------

  // Posts with cold lamps mark the strip's edge. Blocks with their mass on them close it to wheels.

  const RX = 470, RZ = 450, edge = a => { const c = Math.cos(a), s = Math.sin(a), k = (Math.abs(c) ** 5 + Math.abs(s) ** 5) ** -.2; return [X + c * k * (RX - 48 * Math.abs(s * c) * 2), Z + s * k * (RZ - 48 * Math.abs(s * c) * 2)]; };
  ring(76, (a, i) => {
    const [x, z] = edge(a), y = at(x, z), [x2, z2] = edge(a + TAU / 76), road = Math.abs(x - X - 70) < 16 && z > Z;
    if (road) return;
    K.bar(new V(x, y - 1, z), new V(x, y + 7, z), .35, { color: HUE.iron, open: false }); K.box(x, y + 7, z, 1.1, .9, 1.1, { color: COLD, glow: 2.6 });
    if (i % 2 === 0) K.pool(x, z, 20, .3, [.72, .86, 1.1]);
    for (const k of [.2, .4, .6, .8]) { const bx = lerp(x, x2, k), bz = lerp(z, z2, k); if (Math.abs(bx - X - 70) < 13 && bz > Z) continue; K.box(bx, at(bx, bz) - .6, bz, 4.4, 3 + rnd() * .7, 3, { yaw: a + rnd() * .3, color: HUE.basalt, gloss: .3 }); }
  });

  // Watch posts on the strip's corners, each with a searchlight. Two pools in line make a long oval.

  for (const a of [.62, 2.52, 3.76, 5.66]) {
    const [ex, ez] = edge(a), x = lerp(X, ex, .93), z = lerp(Z, ez, .93), y = at(x, z), yaw = Math.atan2(Z - z, X - x);
    K.drum(x, y - 1.5, z, 7.5, 6, 4.5, { seg: 10, color: HUE.basalt, gloss: .3 }); K.drum(x, y + 3, z, 3, 2.4, 13, { seg: 10, color: 0x4b4d51, gloss: .4 }); K.drum(x, y + 16, z, 4.6, 5.4, 3.4, { seg: 10, color: 0x3a3c40 });
    K.drum(x, y + 17, z, 5.25, 5.45, 1.3, { seg: 10, open: true, color: COLD, glow: 1.1 }); K.drum(x, y + 19.4, z, 6, 5, .9, { seg: 10, color: 0x4b4d51 });
    K.add(new THREE.OctahedronGeometry(.7, 1), { color: HUE.red, glow: 4, at: [x, y + 21.2, z] });
    for (let k = 0; k < 4; k++) K.pool(x + Math.cos(yaw + .5) * (62 + k * 13), z + Math.sin(yaw + .5) * (62 + k * 13), 22 + (k === 1 || k === 2 ? 6 : 0), .36, [.75, .88, 1.15]);
    K.pool(x, z, 22, .5, [.72, .86, 1.1]);
  }

  // The guardroom and its yard: cans, a mast, fins and a barrier where the ramp meets the ground.

  for (const [x0, x1, z] of [[92, 128, 424], [92, 116, 438], [12, 48, 430]]) { const a = P(X + x0, 4, Z + z), b = P(X + x1, 4, Z + z); b.y = a.y; K.can(a, b, { light: 1.2 }); for (const p of [a, b]) K.box(p.x, p.y - 6.4, p.z, 4, 4, 5, { color: HUE.basalt }); }
  for (const k of [0, 1, 2]) K.fin(X + 30, at(X + 30, Z + 408 - k * 7) - .3, Z + 408 - k * 7);
  const bx = X + 60, bz = Z + 426, by = at(bx, bz);
  K.box(bx, by - 1, bz, 3, 5, 3, { color: 0x4b4d51 }); K.beam(new V(bx, by + 3, bz + .2), new V(bx + 21, by + 3, bz + .2), .5, .6, { color: COLD, glow: .7 });
  K.pool(bx + 10, bz, 30, .55, [.72, .86, 1.1]); K.pool(X + 100, Z + 431, 30, .5, [.72, .86, 1.1]);
  for (let u = 0; u < 5; u++) { const z = Z + 424 + u * 12, w = (d, x) => P(X + 70 + x, .15, z + d); K.beam(w(.1, 0), w(11.9, 0), 12, .9, { color: 0x2b2c2f, gloss: .5 }); for (const v of [-6.6, 6.6]) K.beam(w(.1, v), w(11.9, v), .8, 1.7, { color: 0x4b4d51 }); }

  // Every third block of the second course carries its mass in tonnes, in plain stencil strokes.

  const STROKES = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'], LINE = { a: [0, 2, 1, 2], b: [1, 2, 1, 1], c: [1, 1, 1, 0], d: [0, 0, 1, 0], e: [0, 0, 0, 1], f: [0, 1, 0, 2], g: [0, 1, 1, 1] };
  for (const [lo, hi, s, n] of stamps) {
    const up = hi.clone().sub(lo).normalize(), out = new V().crossVectors(s, up), o = lo.clone().lerp(hi, .5).add(new V(X, S0, Z)).addScaledVector(out, out.dot(n) > 0 ? .3 : -.3);
    [...String(1200 + Math.floor(rnd() * 780))].forEach((c, i) => { for (const k of STROKES[+c]) { const [x0, y0, x1, y1] = LINE[k], q = (x, y) => o.clone().addScaledVector(s, (i - 1.5) * 1.9 + (x - .5) * 1.1).addScaledVector(up, (y - 1) * 1.2); near.beam(q(x0, y0), q(x1, y1), .22, .22, { color: HUE.chalk, glow: .5 }); } });
  }

  // Close by: sentries' rails, sentries and parked trolleys.

  for (const s of [-1, 1]) for (let i = 0; i < 36; i++) { const x = lerp(-196, 196, i / 36), z = s * 118.2; if (s > 0 && x > -80 && x < -38) continue; near.bar(new V(X + x, Y - .3, Z + z), new V(X + x, Y + 1.1, Z + z), .06, { seg: 4 }); near.bar(new V(X + x, Y + 1.1, Z + z), new V(X + x + 10.8, Y + 1.1, Z + z), .06, { seg: 4 }); }
  for (let i = 0; i < 46; i++) { const u = lerp(-190, 190, rnd()), s = rnd() < .5 ? -1 : 1; near.box(X + u, Y - .1, Z + s * (106 + rnd() * 4), .55, 1.8, .45, { color: [0x5a6068, 0x3f444a, 0x787c82][i % 3], yaw: rnd() * 3 }); }
  for (let i = 0; i < 12; i++) { const z = Z + 252 + (i % 6) * 6, x = X + (i < 6 ? 66 : 74); near.box(x, floorAt(z - Z) + .1, z, 2, 1.2 + rnd(), 3.4, { color: [0x55606a, 0x6b6d70, 0x474b50][i % 3] }); }

  // ---------- patrol hoppers ----------

  // They rise from the ramp in one long jump over the fort and land on its north side, then jump back.

  const HOP = 4, CYCLE = 64, hoppers = K.copies(S => {
    S.drum(0, 1.8, 0, 2.6, 2, 1.8, { seg: 8, color: 0x6b6d70, gloss: .5 }); S.drum(0, 3.6, 0, 1.7, 1, 1.4, { seg: 8, color: COLD, glow: .8 });
    ring(4, a => S.bar(new V(Math.cos(a) * 1.8, 2.4, Math.sin(a) * 1.8), new V(Math.cos(a) * 4, 0, Math.sin(a) * 4), .22, { color: HUE.iron, seg: 5 }));
    S.drum(0, .9, 0, .5, 1.1, .9, { seg: 8, color: 0xa8d0ff, glow: 2.6 }); S.box(0, 5, 0, .6, .6, .6, { color: HUE.red, glow: 4 });
  }, Array.from({ length: HOP }, () => m4), { moving: true });

  const ease = k => k * k * (3 - 2 * k), clamp = k => Math.min(1, Math.max(0, k)), A = new V(X + 100, at(X + 100, Z + 390) + .2, Z + 390), B = new V(X - 40, at(X - 40, Z - 300) + .2, Z - 300);
  return {
    // t seconds, dt since the last frame, cam the camera, d its distance from the center.

    update(t, dt, cam, d) {
      const ride = .12 + .07 * Math.sin(t * .31) + .05 * Math.sin(t * .83 + 1);
      slab.position.y = S0 + ride;

      // The drums turn for 14 seconds, wait, and turn back.

      const u = (t % 48) / 48, turn = 1.25 * (ease(clamp(u / .3)) - ease(clamp((u - .5) / .3)));
      for (let i = 0; i < 4; i++) { const sx = i & 1 ? 1 : -1, sz = i & 2 ? 1 : -1; guns.setMatrixAt(i, m4.compose(v4.set(X + sx * 184, S0 + ride + ROOF + 1.95, Z + sz * 106), q4.setFromAxisAngle(UP, (sx > 0 ? 0 : Math.PI) + (sx * sz > 0 ? -.6 : .6) + turn), one)); }
      guns.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < HOP; i++) {
        const w = (t / CYCLE + i / HOP) % 1, back = w > .5, k = clamp((w % .5) * 2.4), side = (i - 1.5) * 16;
        v4.lerpVectors(back ? B : A, back ? A : B, k); v4.x += side; v4.y += 150 * 4 * k * (1 - k);
        hoppers.setMatrixAt(i, m4.makeTranslation(v4.x, v4.y, v4.z));
      }
      hoppers.instanceMatrix.needsUpdate = true;
    },
  };
}
