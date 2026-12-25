// Tinfall. The power plant. Shapes, names and text are INVENTED.

export const site = { x: 1500, z: -2400, accent: 0x7a4fc0 };

// Curtain i hangs at z = Z + CZ(i) and leaves its lip LIP(i) above the plant's floor. Curtain 0 is the front one, to the
// south. One curtain at a time shuts for OFF seconds, a new one every TURN seconds.

// The curtains' clock repeats after WRAP seconds: five service rounds and forty shots. Every pattern in them has a whole
// number of beats in that time, so the repeat does not show.

const N = 5, HALF = 298, G = 1.62, TROUGH = 7, OFF = 15, TURN = 64, CZ = i => 104 - i * 52, LIP = i => 88 + i * 15, WRAP = N * TURN * 5;

const FLOW = `
  float open(float t0, float id) { float c = mod(t0 - id * ${TURN}., ${N * TURN}.); return step(${OFF}., c); }
  float surge(float t0) { float s = mod(t0, SHOT); return smoothstep(0., .7, s) * exp(-s * .95); }`;

export default function build(K) {
  const { THREE, V, HUE, P, at, rnd, lerp, ring, TAU } = K, [X, Z] = K.center, Y = at(X, Z);
  K.place({
    name: 'Tinfall', kicker: 'The power plant', at: P(X, 185, Z), view: { get dist() { return innerWidth < innerHeight ? 1250 : 880; }, az: 54, pol: 84 },
    text: 'Molten tin falls through open space in five curtains and carries the reactors\' heat away.',
  });
  const flow = FLOW.replace(/SHOT/g, `${K.SHOT}.`), BROWN = 0x5c4238, PURPLE = 0x4a3a48, CERAMIC = 0xb4aa9a, f1 = v => v.toFixed(1), SILVER = 0xb9bcc0;

  // ---------- curtains ----------

  // Two sheets per curtain, 3 m apart, give it depth from the side. The index holds both draw orders, north to south
  // and south to north, and update() picks the one that suits the camera.

  const pos = [], info = [], order = [];
  for (let i = N - 1; i >= 0; i--) for (const s of [-1, 1]) {
    const b = pos.length / 3, h = LIP(i) - TROUGH, y = Y + LIP(i), z = Z + CZ(i) + s * 1.5;
    for (const [x, d] of [[-HALF, 0], [HALF, 0], [HALF, h], [-HALF, h]]) { pos.push(X + x, y - d, z); info.push(x + (s + 1) * 400, d, i, h); }
    order.push([b, b + 2, b + 1, b, b + 3, b + 2]);
  }
  const cg = new THREE.BufferGeometry();
  cg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  cg.setAttribute('aC', new THREE.Float32BufferAttribute(info, 4));
  cg.setIndex([...order.flat(), ...order.slice().reverse().flat()]);
  const curtains = new THREE.Mesh(cg, new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'attribute vec4 aC; varying vec4 vC; varying vec3 vP; void main() { vC = aC; vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float uTime; varying vec4 vC; varying vec3 vP;
      ${flow}
      float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float noise(vec2 p, float n) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); float a = mod(i.y, n), b = mod(i.y + 1., n); return mix(mix(hash(vec2(i.x, a)), hash(vec2(i.x + 1., a)), f.x), mix(hash(vec2(i.x, b)), hash(vec2(i.x + 1., b)), f.x), f.y); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y); }
      void main() {
        // A drop that is d below the lip left it sqrt(2 d / g) seconds ago. Everything is a pattern in that moment t0, so
        // it speeds up and stretches on the way down.

        float x = vC.x, d = max(vC.y, 0.), fall = sqrt(2. * d / ${G}), t0 = uTime - fall, id = vC.z;
        float on = open(t0, id);
        if (on < .5) discard;
        float v = sqrt(2. * ${G} * d) + .6, px = max(fwidth(vC.x), length(vec2(dFdx(vC.y), dFdy(vC.y)))), seed = id * 57.;
        float heat = exp(-fall / 5.), band = surge(t0 + .7 * hash(vec2(floor(x / 6.), id)) * .3 - .9 * noise(vec2(x / 34. + seed, 3.)));
        float veil = noise(vec2(x / 21. + seed, t0 * .55), ${f1(WRAP * .55)}), thread = noise(vec2(x / 1.9 + seed, t0 * .5), ${f1(WRAP * .5)}), clump = noise(vec2(x / 4.2 + seed, t0 * 2.6), ${f1(WRAP * 2.6)});
        float fine = 1. - smoothstep(.6, 2.4, px), body = .52 + .5 * veil;
        body *= mix(1., .45 + 1.1 * thread, .35 + .5 * fine);
        body *= mix(1., .55 + .9 * clump, 1. - smoothstep(2., 7., px * 3. / max(v * .4, 1.)));

        // Close up the sheet breaks into single drops before a haze of the drops behind them. A drop is a short streak
        // along its fall. Cool ones are gray metal with a highlight on one side.

        float drops = (1. - smoothstep(.05, 1.1, px)) * smoothstep(0., 3., d), cool = 1. - smoothstep(.16, .5, heat), metal = 0., shine = 0.;
        if (drops > 0.) {
          float col0 = floor(x / .62), n = ${f1(WRAP * 5)} + floor(${f1(WRAP * 4)} * hash(vec2(col0, id + 11.))), beat = n / ${f1(WRAP)};
          vec2 g = vec2(x / .62, t0 * beat + hash(vec2(col0, id)) * 90.), c = floor(g), f = fract(g) - .5;
          c.y = mod(c.y, n);
          float size = (.09 + .15 * hash(c + 3.)) * step(.16, hash(c + 21.)), len = v * .022, soft = max(px, .02);
          vec2 m = vec2(f.x * .62, f.y * v / beat) + (vec2(hash(c), hash(c + 7.)) - .5) * vec2(.34, .5 * v / beat);
          m.y = sign(m.y) * max(abs(m.y) - len, 0.);
          float one = smoothstep(size + soft, size - soft, length(m)) * step(.01, size);
          metal = one * cool * drops;
          shine = smoothstep(size * .55 + soft * .5, 0., length(m - vec2(-.4, .3) * size)) * metal;
          body = mix(body, .5 * body + mix(2.1, 1.1, cool) * one, drops);
        }
        vec3 col = mix(vec3(.05, .043, .046), vec3(.62, .045, .012), smoothstep(.09, .34, heat));
        col = mix(col, vec3(1.05, .27, .04), smoothstep(.32, .95, heat));
        col += vec3(1., .42, .1) * band * (.25 + .75 * heat) * 1.1;
        col *= .45 + .75 * body;
        col = mix(col, vec3(.028, .027, .031) + col * .22, metal * .9) + vec3(.2, .17, .165) * shine;
        float lip = exp(-d / 1.6);
        col += vec3(1., .42, .09) * lip * .8;
        float a = clamp(mix(.62, .95, smoothstep(.05, .6, heat)) * (.35 + body) + lip + band * .5, 0., .97);
        a *= mix(1., clamp(.25 + body, 0., 1.), drops);
        a *= smoothstep(${HALF}., ${HALF - 3}., abs(x > 400. ? x - 800. : x));
        gl_FragColor = vec4(col, a);
      }`,
  }));
  curtains.userData.noShadow = true;
  curtains.renderOrder = 4;
  K.group.add(curtains);

  // Drops that hit the pool bounce up and fall back slowly.

  const DROPS = 1500, dp = new Float32Array(DROPS * 3), dr = new Float32Array(DROPS * 4);
  for (let i = 0; i < DROPS; i++) { const c = i % N; dp.set([X + (rnd() * 2 - 1) * (HALF - 4), Y + TROUGH, Z + CZ(c) + (rnd() - .5) * 5], i * 3); dr.set([rnd(), 2 + 4 * rnd() ** 2, (rnd() - .5) * 1.8, c], i * 4); }
  const dg = new THREE.BufferGeometry();
  dg.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  dg.setAttribute('aR', new THREE.BufferAttribute(dr, 4));
  const splash = new THREE.Points(dg, new THREE.ShaderMaterial({
    uniforms: { uTime: curtains.material.uniforms.uTime }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec4 aR; uniform float uTime; varying float vK; ${flow}
      void main() {
        float life = ${f1(WRAP)} / floor(${f1(WRAP * G / 2)} / aR.y + .5), s = fract(uTime / life + aR.x) * life, on = open(uTime - s - 12., aR.w);
        vec4 m = viewMatrix * vec4(position + vec3(aR.z * .4 * s, aR.y * s - ${G / 2} * s * s, aR.z * s), 1.);
        gl_Position = projectionMatrix * m;
        float size = 330. / -m.z;
        gl_PointSize = clamp(size, 1.2, 9.); vK = on * smoothstep(.3, 2.2, size) * (1. - .6 * s / life);
      }`,
    fragmentShader: 'varying float vK; void main() { float r = length(gl_PointCoord - .5); gl_FragColor = vec4(vec3(1.5, .4, .1) * vK * smoothstep(.5, .2, r), 1.); }',
  }));
  splash.frustumCulled = false;
  splash.userData.noShadow = true;
  splash.renderOrder = 5;
  K.group.add(splash);

  // ---------- iron ----------

  // The curtains light the iron near them. uLit holds the strength of each one's upper part.

  const uLit = { value: new Float32Array(N).fill(1) }, iron = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide });
  iron.userData.uniforms = { uLit, uO: { value: new V(X, Y, Z) } };
  K.lit(iron, {
    look: true, key: 'tinfall iron', head: `uniform float uLit[${N}]; uniform vec3 uO;`, emit: `
    vec3 p = vWP - uO, n = normalize(vWN) * (gl_FrontFacing ? 1. : -1.), red = vec3(0.);
    for (int i = 0; i < ${N}; i++) {
      float f = float(i), top = 88. + 15. * f;
      vec3 to = vec3(clamp(p.x, -${HALF}., ${HALF}.) - p.x, clamp(p.y, top - 50., top - 2.) - p.y, 104. - 52. * f - p.z);
      float l = max(length(to), .5), low = clamp((top - p.y) / 90., 0., 1.);
      red += mix(vec3(1., .3, .06), vec3(1., .14, .03), low) * uLit[i] * (.07 + .93 * max(dot(n, to / l), 0.)) / (1. + l * l / 1100.);
    }
    totalEmissiveRadiance += (diffuseColor.rgb + .015) * red * 2.3;`,
  });

  const near = K.near(620), pools = [];

  const plant = K.part(A => {
    // The end towers. Four tapered legs carry five machine houses that step up to the north, one for each truss.

    for (const k of [-1, 1]) {
      const cx = X + k * 320, top = z => { const i = Math.min(N - 1, Math.max(0, Math.round((104 - z) / 52))); return LIP(i) - 3; };
      const zs = [122, 44, -44, -122], leg = [];
      zs.forEach((dz, j) => {
        const h = top(dz), y = at(cx, Z + dz), g = new THREE.CylinderGeometry(8.2, 13, h + 3, 4, 1).rotateY(Math.PI / 4);
        A.add(g, { color: j % 2 ? PURPLE : BROWN, kind: 2, gloss: .45, at: [cx, y - 3 + (h + 3) / 2, Z + dz] });
        A.box(cx, y - 2.5, Z + dz, 30, 6, 30, { color: HUE.basalt, kind: 2 });
        for (const s of [-1, 1]) A.box(cx + k * 9.3, y + 18, Z + dz + s * 3, .8, h - 34, .6, { color: HUE.amber, glow: .5 });
        for (const [u, w] of [[-13, -13], [13, -13], [-13, 13], [13, 13]]) A.lampBulb(new V(cx + u, y + 3.5, Z + dz + w), .6);
        leg.push([dz, h, y]);
      });
      for (let j = 0; j < 3; j++) {
        const [z0, h0, y0] = leg[j], [z1, h1, y1] = leg[j + 1], a = Z + z0, b = Z + z1, m = Math.min(h0, h1);
        for (const e of [-6, 6]) {
          A.beam(new V(cx + e, y0 + 8, a), new V(cx + e, y1 + m * .52, b), 2.2, 3, { color: BROWN });
          A.beam(new V(cx + e, y1 + 8, b), new V(cx + e, y0 + m * .52, a), 2, 2.7, { color: BROWN });
          A.beam(new V(cx + e, y0 + m * .54, a), new V(cx + e, y1 + m - 4, b), 2.2, 3, { color: PURPLE });
          A.beam(new V(cx + e, y1 + m * .54, b), new V(cx + e, y0 + m - 4, a), 2, 2.7, { color: PURPLE });
        }
        A.box(cx, y0 + m * .53 - 1.5, (a + b) / 2, 17, 3, z0 - z1, { color: HUE.iron, kind: 2 });
      }
      for (let i = 0; i < N; i++) {
        const y = Y + LIP(i), z = Z + CZ(i);
        A.box(cx, y - 4, z, 42, 5, 53.4, { color: PURPLE, kind: 2 });
        A.box(cx, y + .8, z - 1, 36, 15, 40, { color: BROWN, kind: 2, win: .55, gloss: .4 });
        for (let q = 0; q < 6; q++) { A.box(cx + k * 18.5, y + .9, z - 18 + q * 7, 1.4, 14, 1.1, { color: HUE.iron }); A.box(cx - 15 + q * 6, y + .9, z + 19.4, 1, 14, 1.2, { color: HUE.iron }); }
        for (let q = 0; q < 4; q++) A.box(cx - k * 9 + (q - 1.5) * 4, y + 16.8, z + 10, 2.4, 2.6, 9, { color: HUE.chalk });
        A.box(cx, y + 15.6, z - 1, 39, 1.4, 43, { color: HUE.iron, kind: 2 });
        A.box(cx + k * 6, y + 16.8, z - 6, 14, 5, 18, { color: PURPLE, kind: 2 });
        A.drum(cx - k * 9, y + 16.8, z - 4, 4, 3.4, 7, { color: HUE.foil, seg: 14, gloss: .5 });
        A.box(cx, y - 2.4, z + 27.1, 40, 1.5, .5, { color: K.accent, glow: .8 });
        number(A, i + 1, new V(cx - k * 5, y + 3.2, z + 20.6), 9);
        A.lampBulb(new V(cx + k * 17, y + 17, z + 18), .9);

        // Stays hold the tower against the pull of its truss.

        const s = new V(cx + k * 20, y - 1, z), ax = cx + k * (92 + i * 14), az = z + (i - 2) * 6;
        for (const e of [-9, 9]) A.tie(s.clone().add(new V(0, 0, e)), ax, az + e, .5, .8);
        pools.push([ax, az, 26, .5, 0]);
      }
      A.box(cx, Y + LIP(N - 1) + 21, Z + CZ(N - 1) - 6, 1.2, 26, 1.2, { color: HUE.iron });
      A.lampBulb(new V(cx, Y + LIP(N - 1) + 47, Z + CZ(N - 1) - 6), 1.6);

      // The riser: hot pipes climb the outside of the tower from step to step.

      for (const e of [0, 7]) {
        const px = cx - k * (e - 3), pts = [new V(px, Y + 12 + e, Z + 158)];
        for (let i = 0; i < N; i++) pts.push(new V(px, Y + LIP(i) - 9 - e * .4, Z + CZ(i) + 32), new V(px, Y + LIP(i) - 9 - e * .4, Z + CZ(i) - 12));
        if (e) for (let i = 0; i < pts.length - 1; i++) { A.bar(pts[i], pts[i + 1], 2.1, { color: 0x6e463a, gloss: .5, seg: 10 }); A.add(new THREE.SphereGeometry(2.25, 10, 6), { color: 0x6e463a, gloss: .5, at: pts[i + 1] }); }
        else { A.bar(pts[0], pts[1], 2.5, { color: 0x6e463a, gloss: .5, seg: 12 }); for (let i = 1; i < 6; i++) { const q = pts[0].clone().lerp(pts[1], i / 6), u = pts[1].clone().sub(pts[0]).normalize(); A.bar(q.clone().addScaledVector(u, -.6), q.clone().addScaledVector(u, .6), 3.2, { color: HUE.basalt, seg: 12, open: false }); } }
      }
    }

    // The five trusses. Each carries the hot header, its slot and a walkway with lamps.

    for (let i = 0; i < N; i++) {
      const y0 = Y + LIP(i) + 4, y1 = y0 + 11, z = Z + CZ(i), W = 5, B = 18, L = 302;
      for (const s of [-1, 1]) for (const y of [y0, y1]) A.beam(new V(X - L, y, z + s * W), new V(X + L, y, z + s * W), 1.7, 1.7, { color: PURPLE, gloss: .4 });
      for (let b = 0; b <= B; b++) {
        const x = X + lerp(-L + 4, L - 4, b / B), xn = X + lerp(-L + 4, L - 4, (b + 1) / B);
        for (const s of [-1, 1]) { A.beam(new V(x, y0, z + s * W), new V(x, y1, z + s * W), .9, .9, { color: BROWN }); if (b < B) A.beam(new V(b % 2 ? x : xn, y0, z + s * (W + .1)), new V(b % 2 ? xn : x, y1, z + s * (W + .1)), .8, .8, { color: BROWN }); }
        A.beam(new V(x, y1 + .2, z - W), new V(x, y1 + .2, z + W), .8, .8, { color: BROWN });
        A.beam(new V(x, y0 - .2, z - W), new V(x, y0 - .2, z + W), .8, .8, { color: BROWN });
        if (b < B) A.beam(new V(x, y0 - .1, z), new V(x, y0 - 2.4, z), 1, 1, { color: BROWN });
        if (b % 2 === 1) A.box(x, y1 + 1, z + 3, .9, .9, .9, { color: HUE.amber, glow: 2.6 });
      }
      A.bar(new V(X - L, Y + LIP(i) + 2.2, z), new V(X + L, Y + LIP(i) + 2.2, z), 2, { color: 0x7a4a38, gloss: .4, seg: 10 });
      for (const s of [-1, 1]) A.beam(new V(X - HALF, Y + LIP(i) + .3, z + s * 2.4), new V(X + HALF, Y + LIP(i) + .3, z + s * 2.4), .5, 1.8, { color: CERAMIC, glow: .05 });

      // The trough: pale ceramic walls on piers, a pool of dull red tin, and a bank of frozen spill along its foot.

      const T = HALF + 5;
      for (const s of [-1, 1]) A.beam(new V(X - T, Y + TROUGH - 1, z + s * 8), new V(X + T, Y + TROUGH - 1, z + s * 8), 1.4, 6.4, { color: CERAMIC, kind: 2 });
      A.box(X, Y + TROUGH - 4, z, T * 2 - 1, 1, 15, { color: CERAMIC });
      A.box(X, Y + TROUGH - 2.7, z, T * 2 - 2, .7, 14.4, { color: 0xc23a12, glow: .3, gloss: .1 });
      for (const k of [-1, 1]) A.box(X + k * (T + .6), Y + TROUGH - 4.3, z, 1.6, 6.9, 17.8, { color: CERAMIC, kind: 2 });
      for (let b = 0; b <= 16; b++) { const x = X + lerp(-T + 6, T - 6, b / 16), y = at(x, z); A.box(x, y - 2, z, 3, Y + TROUGH - 3.6 - y + 2, 15.4, { color: HUE.basalt }); }
      for (const s of [-1, 1]) beach(i, z, s, T);
    }

    // The caged bridge between the third and the fourth curtain hangs from both trusses.

    const by = Y + 46, bz = Z + (CZ(2) + CZ(3)) / 2;
    A.beam(new V(X - 306, by, bz), new V(X + 306, by, bz), 4, .8, { color: HUE.iron, kind: 2 });
    for (const s of [-1, 1]) A.beam(new V(X - 306, by + 1.5, bz + s * 2), new V(X + 306, by + 1.5, bz + s * 2), .16, .16, { color: HUE.chalk });
    for (let b = 0; b <= 12; b++) { const x = X + lerp(-280, 280, b / 12); for (const [i, s] of [[2, 1], [3, -1]]) A.bar(new V(x, by, bz + s * 2), new V(x, Y + LIP(i) + 4, Z + CZ(i) - s * 5), .14, { color: HUE.tie, seg: 4 }); A.box(x, by + 3, bz, .5, .4, .5, { color: HUE.white, glow: 2.4 }); }

    // Three reactor halls lie half buried in front, each bound by twelve hoops with a violet ring.

    const hz = Z + 222;
    for (const k of [-1, 0, 1]) {
      const hx = X + k * 150, y = at(hx, hz) + 3;
      A.add(new THREE.CylinderGeometry(24.6, 24.6, 90, 40, 1).rotateX(Math.PI / 2), { color: HUE.block, kind: 3, gloss: .1, at: [hx, y, hz] });
      for (let i = 0; i < 12; i++) {
        const z = hz - 41 + i * 7.45;
        A.add(new THREE.TorusGeometry(25.3, 1.25, 4, 24, Math.PI * 1.16).rotateZ(-Math.PI * .08), { color: i % 3 ? BROWN : PURPLE, gloss: .55, at: [hx, y, z] });
        A.add(new THREE.TorusGeometry(26.7, .3, 3, 24, Math.PI * 1.1).rotateZ(-Math.PI * .05), { color: 0x8a55e8, glow: 1.9, at: [hx, y, z] });
        for (const s of [-1, 1]) A.box(hx + s * 27, at(hx + s * 27, z) - 1.5, z, 5, 5, 4, { color: HUE.basalt });
      }
      for (const s of [-1, 1]) A.add(new THREE.SphereGeometry(24.6, 28, 5, 0, TAU, 0, Math.PI / 2).scale(1, .3, 1).rotateX(s * Math.PI / 2), { color: HUE.iron, kind: 2, gloss: .4, at: [hx, y, hz + s * 44.8] });

      // The south end has a lit lock under a hood, a ring of ports and the hall's number.

      const f = hz + 52, g = at(hx, f);
      A.box(hx, g - 1, f, 17, 12, 13, { color: HUE.basalt, kind: 2 });
      A.box(hx, g + .4, f + 6.4, 9, 8.6, .6, { color: HUE.amber, glow: 1.1 });
      for (const u of [-4.6, -1.5, 1.5, 4.6]) A.box(hx + u, g, f + 6.8, .4, 9.2, .5, { color: HUE.basalt });
      for (const u of [3, 6, 9]) A.box(hx, g + u, f + 6.9, 9.6, .35, .6, { color: HUE.basalt });
      A.box(hx, g + 11.2, f + 3, 21, 1.2, 14, { color: PURPLE, kind: 2 });
      number(A, k + 2, new V(hx, g + 13.4, f + 6.6), 6);
      for (let i = 0; i < 9; i++) { const a = lerp(.12, .88, i / 8) * Math.PI; if (Math.abs(i - 4) > 0) A.bar(new V(hx + Math.cos(a) * 19, y + Math.sin(a) * 19, hz + 48), new V(hx + Math.cos(a) * 19, y + Math.sin(a) * 19, hz + 50.4), 1.5, { color: HUE.amber, glow: 1.6, seg: 12, open: false }); }
      pools.push([hx, f + 24, 44, 1, 0]);

      // Hot pipes leave the back of the hall for the header.

      for (const s of [-11, 11]) { const a = new V(hx + s, y + 12, hz - 46), b = new V(hx + s, Y + 14, Z + 158); A.bar(a, b, 2.5, { color: 0x6e463a, gloss: .5, seg: 12 }); }
    }
    for (const [dy, dz, q] of [[14, 158, 2.7], [20.5, 158, 2]]) {
      A.bar(new V(X - 334, Y + dy, Z + dz), new V(X + 334, Y + dy, Z + dz), q, { color: 0x6e463a, gloss: .5, seg: 12 });
      for (let i = 0; i <= 26; i++) A.bar(new V(X - 325 + i * 25, Y + dy, Z + dz), new V(X - 323.8 + i * 25, Y + dy, Z + dz), q * 1.25, { color: HUE.basalt, seg: 8, open: false });
    }
    for (let i = 0; i <= 13; i++) { const x = X - 318 + i * 49, z = Z + 158, y = at(x, z); for (const s of [-1, 1]) A.beam(new V(x, y - 2, z + s * 6), new V(x, Y + 24, z + s * 3.6), 1.1, 1.1, { color: HUE.iron }); for (const h of [10.4, 17.9, 23.6]) A.beam(new V(x, Y + h, z - 5), new V(x, Y + h, z + 5), 1, 1, { color: HUE.iron }); if (i % 2) A.box(x, Y + 24.4, z + 3.6, 1, .9, 1, { color: HUE.amber, glow: 2.8 }); }

    // Ranks of white fins stand on both flanks, clear of the stays.

    for (const k of [-1, 1]) for (let j = 0; j < 8; j++) {
      const z = Z - 330 + j * 24, x0 = X + k * 210;
      A.bar(P(x0 - 60, 6, z), P(x0 + 60, 6, z), .9, { color: HUE.iron, seg: 8 });
      for (let i = 0; i < 5; i++) { const x = x0 - 50 + i * 25; A.fin(x, at(x, z) + 6.7, z, 23, 15); A.box(x, at(x, z) - 1.5, z, 1.2, 7.6, 2.4, { color: HUE.basalt }); }
      A.box(x0 + 66, at(x0 + 66, z) - 1, z, 6, 11, 8, { color: HUE.iron, kind: 2, win: .9 });
      if (j % 2) pools.push([x0 + 74, z, 30, .7, 0]);
    }

    // The control houses, crew cans and halls on the south side.

    const sz = Z + 330;
    for (const k of [-1, 1]) {
      const x = X + k * 75, y = at(x, sz - 26);
      A.box(x, y - 2, sz - 26, 34, 14, 18, { color: BROWN, kind: 2, win: 1.2 });
      A.box(x, y + 12.2, sz - 25, 28, 6, 13, { color: HUE.iron, kind: 2 });
      A.box(x, y + 13.6, sz - 18.3, 25, 3, .4, { color: HUE.amber, glow: 1.3 });
      A.box(x, y + 18.4, sz - 25, 31, 1, 16, { color: PURPLE, kind: 2 });
      for (let i = 0; i < 3; i++) { const cx = X + k * (232 + i * 16), y = at(cx, sz - 50); A.can(new V(cx, y + 3.6, sz - 76), new V(cx, y + 3.6, sz - 28)); }
      for (let i = 0; i < (k > 0 ? 3 : 4); i++) A.hall(X + k * (298 + i * 28), sz - 44, 60, 0);
      pools.push([x, sz - 6, 40, 1, 0], [X + k * 248, sz - 14, 40, .7, 0], [X + k * 340, sz - 6, 46, .7, 0]);
    }
    for (let i = 0; i < 16; i++) { const x = X - 300 + i * 40, z = sz + 2, y = at(x, z); A.box(x, y - 1, z, .6, 9, .6, { color: HUE.basalt }); A.box(x, y + 8.1, z + 1, 1.2, .7, 2.6, { color: HUE.amber, glow: 2.8 }); pools.push([x, z + 2, 26, .7, 0]); }

    // The tram stop stands beside the line from the south, level with its deck. A ramp leads down to the lamp-lined road.

    const px = X + 379, pz = sz + 9, py = at(px + 6, pz) + 12.55;
    A.box(px, py - 1.1, pz, 9, 1.1, 44, { color: HUE.iron, kind: 2 });
    for (const k of [-1, 1]) {
      A.box(px + k * 4.68, py - .95, pz, .3, .75, 44, { color: 0x8a55e8, glow: 1.9 });
      for (const u of [-17, 0, 17]) { A.bar(P(px + k * 4, -2, pz + u), new V(px + k * 3, py - 1, pz + u), .55, { seg: 5 }); A.box(px + k * 3.7, py, pz + u, .4, 5, .4, { color: HUE.basalt }); }
      A.box(px + k * 2.4, py + 4.5, pz, .5, .2, 36, { color: HUE.amber, glow: 2.2 });
      A.bar(new V(px - 5, py + 1.1, pz + k * 2.4), P(px - 40, 1.7, pz + k * 2.4), .12, { color: HUE.chalk, seg: 4 });
    }
    A.box(px, py + 5, pz, 10, .7, 40, { color: PURPLE, kind: 2 });
    A.box(px, py + 5.85, pz, 1.2, .5, 40.5, { color: 0x8a55e8, glow: 1.4 });
    A.box(px + .6, py + .15, pz + 12, 2.4, 3, 11, { color: HUE.foil, kind: 2, win: 1.2 });
    A.beam(new V(px - 4.3, py - .55, pz), P(px - 41, .15, pz), 5, .7, { color: HUE.iron });
    A.bar(P(px - 20, -1.5, pz), new V(px - 20, py - 6.6, pz), .6, { seg: 5 });
    pools.push([px, pz, 46, .9, 0]);
    for (let x = px - 40; x > X - 392; x -= 9) A.beam(P(x, .05, pz), P(x - 8.6, .05, pz), 6.4, .7, { color: HUE.basalt, gloss: .6 });

    // Two derricks serve the halls, with winches at the corners.

    for (const k of [-1, 1]) {
      const x = X + k * 75, z = Z + 196, b = P(x, -2, z), m = P(x, 58, z), tip = m.clone().add(new V(k * -26, 2, 22));
      A.spindle(b, m, 1.3, { color: HUE.foil });
      A.beam(P(x, 14, z), tip, 1.4, 1.8, { color: HUE.iron });
      A.bar(m, tip, .16, { color: HUE.tie });
      for (const [u, w] of [[-34, -14], [34, -14], [0, 44]]) A.tie(m, x + u, z + w, .14, .33);
      A.bar(tip, tip.clone().add(new V(0, -26, 0)), .1, { color: HUE.tie });
      A.box(tip.x, tip.y - 30, tip.z, 7, 4, 4, { color: 0x8a55e8, glow: .12, kind: 2 });
      A.lampBulb(m, .8);
      A.winch(x + k * 14, z + 8, k);
      for (const w of [-150, 150]) A.winch(X + k * 372, Z + w, 0);
    }

    // The leftover heat leaves for the Gyre in one long pipe on trestles.

    // It dips where it passes under the tram line.

    const a = { x: X + 340, z: Z + 150 }, b = { x: 2476, z: -983 }, cut = k => ({ x: lerp(a.x, b.x, k), z: lerp(a.z, b.z, k) }), post = { w: 1.4, t: .8, color: HUE.iron };
    const tops = [...A.trestle(a, cut(.017), 7, post), ...A.trestle(cut(.036), cut(.121), 3.6, post), ...A.trestle(cut(.14), b, 7, post)];
    for (let i = 0; i < tops.length - 1; i++) A.bar(tops[i].clone().add(new V(0, 3, 0)), tops[i + 1].clone().add(new V(0, 3, 0)), 2.5, { color: 0x6e463a, gloss: .5, seg: 10 });
    for (let i = 2; i < tops.length; i += 4) { const q = tops[i]; A.box(q.x, q.y + 5.6, q.z, 1.2, .8, 1.2, { color: HUE.amber, glow: 2.4 }); }
    A.bar(new V(X + 334, Y + 14, Z + 158), tops[0].clone().add(new V(0, 3, 0)), 2.5, { color: 0x6e463a, seg: 10 });
  });
  plant.material = iron;
  plant.userData.noShadow = false;

  // The beach: spilled tin that froze against the trough. It falls from the wall to a ragged outer edge. Red cracks
  // still glow near the wall, and drips hang down the trough's face.

  function beach(i, z, s, T) {
    const n = 72, pos = [], col = [], tin = new THREE.Color(), wave = (x, k) => Math.sin(x * .071 + k) + .7 * Math.sin(x * .193 + k * 2.3) + .5 * Math.sin(x * .47 + k * 4.1), seed = i * 7.3 + s * 2, hue = v => Math.abs(Math.sin(v * 12.9898 + seed)) ** 2;
    const top = x => 1.25 + .28 * wave(x * 1.4, seed + 1), pt = (b, j) => {
      const x = X - T + b / n * 2 * T, wide = 6.1 + 1.05 * wave(x - X, seed), u = [0, .36, .72, 1][j], zz = z + s * (7.6 + u * wide);
      return new V(x, at(x, zz) + [1, .82, .4, -.12][j] * top(x - X), zz);
    };
    for (let b = 0; b < n; b++) for (let j = 0; j < 3; j++) { const p = pt(b, j), q = pt(b + 1, j), u = pt(b, j + 1), w = pt(b + 1, j + 1); s > 0 ? pos.push(...p, ...u, ...q, ...q, ...u, ...w) : pos.push(...p, ...q, ...u, ...q, ...w, ...u); for (const [c, e] of s > 0 ? [[b, j], [b, j + 1], [b + 1, j], [b + 1, j], [b, j + 1], [b + 1, j + 1]] : [[b, j], [b + 1, j], [b, j + 1], [b + 1, j], [b + 1, j + 1], [b, j + 1]]) { tin.set([0xa8482a, 0xa89c98, 0xccc8c6, 0x74625c][e]).multiplyScalar(.5 + .8 * hue(c * 1.7 + e * 5)); col.push(tin.r, tin.g, tin.b); } }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    near.add(g, { gloss: .9, glow: .34 });
    for (let c = 0; c < 15; c++) {
      const b = 2 + c * 4.6 + rnd() * 1.2, w = .09 + rnd() * .07;
      const on = (b, u) => { const k = Math.floor(b), f = u * 3, j = Math.min(2, Math.floor(f)); return pt(k, j).lerp(pt(k + 1, j), b - k).lerp(pt(k, j + 1).lerp(pt(k + 1, j + 1), b - k), f - j); };
      let p = on(b, .16);
      for (let k = 1; k < 4; k++) { const q = on(b + k * .22, .16 + k * .05 + rnd() * .16); near.bar(p, q, w, { color: 0xff2a08, glow: 1.4, seg: 3, open: true }); p = q; }
      const x = X - T + 8 + c * 39 + rnd() * 16, y = Y + TROUGH + 1.9, h = 2.5 + rnd() * 4.6;
      near.bar(new V(x, y, z + s * 8.75), new V(x, y - h, z + s * 8.85), .34 + rnd() * .2, { r1: .1, color: SILVER, glow: .16, gloss: .85, seg: 5, open: true });
    }
  }

  // A number made of flat bars, in violet light.

  function number(A, n, p, h) {
    const w = h * .5, t = h * .13, SEG = [[0, h, 1], [w / 2, h * .75, 0], [w / 2, h * .25, 0], [0, 0, 1], [-w / 2, h * .25, 0], [-w / 2, h * .75, 0], [0, h / 2, 1]], ON = ['012345', '12', '01346', '01236', '1256', '02356'][n];
    for (const c of ON) { const [x, y, flat] = SEG[+c]; A.box(p.x + x, p.y + y - (flat ? t : h * .4) / 2, p.z, flat ? w * .86 : t, flat ? t : h * .4, .5, { color: 0x9a6af0, glow: 1.6 }); }
  }

  // ---------- near ----------

  // The cage of the bridge, its crew, and rails with crew along the front trough.

  const by = Y + 46, bz = Z + (CZ(2) + CZ(3)) / 2;
  for (let b = 0; b <= 75; b++) { const x = X - 300 + b * 8; for (const s of [-1, 1]) near.beam(new V(x, by, bz + s * 2), new V(x, by + 3.6, bz + s * 1.4), .12, .12, { color: HUE.iron }); near.beam(new V(x, by + 3.6, bz - 1.4), new V(x, by + 3.6, bz + 1.4), .12, .12, { color: HUE.iron }); }
  const crew = (x, y, z) => { near.box(x, y - .1, z, .55, 1.3, .4, { color: rnd() < .5 ? HUE.chalk : 0x8a55e8, yaw: rnd() * 6 }); near.box(x, y + 1.25, z, .42, .5, .42, { color: HUE.amber, glow: .6 }); };
  for (let i = 0; i < 14; i++) crew(X - 260 + i * 40 + rnd() * 20, by + .5, bz + (rnd() - .5) * 2);
  for (let i = 0; i < 40; i++) {
    const x = X - 293 + i * 15, z = Z + CZ(0) + 17, y = at(x, z);
    near.box(x, y - .6, z, .2, 1.9, .2, { color: HUE.iron });
    if (i < 39) near.beam(new V(x, y + 1.2, z), new V(x + 15, at(x + 15, z) + 1.2, z), .14, .14, { color: K.accent, glow: .7 });
    if (i % 3 === 0) { const w = z + 5 + rnd() * 12; crew(x + 4, at(x + 4, w), w); }
    if (i % 4 === 1) { near.box(x, y - .5, z + 4, 2.6, 2.2, 2, { color: PURPLE, kind: 2 }); near.box(x, y + 1.9, z + 4.6, 1.8, .16, .7, { color: 0x9a6af0, glow: 1.4 }); }
  }
  for (let i = 0; i < 24; i++) { const x = X + (rnd() - .5) * 420, z = Z + 292 + rnd() * 48; crew(x, at(x, z), z); }

  // Trays of cast tin bars wait beside the control houses.

  for (let i = 0; i < 12; i++) { const x = X - 44 + i * 8, z = Z + 318, y = at(x, z); near.box(x, y + .3, z, 6, .4, 3, { color: HUE.iron }); for (let j = 0; j < 3; j++) near.box(x - 1.8 + j * 1.8, y + .8, z, 1.3, .8, 2.4, { color: SILVER, gloss: .9 }); }

  // ---------- light on the ground ----------

  for (const [x, z, q, k] of pools) K.pool(x, z, q, k * .8);
  for (let i = 0; i < N; i++) for (let b = -4; b <= 4; b++) K.pool(X + b * 72, Z + CZ(i) + 24, 84, .3, [1, .2, .045]);
  for (let b = -3; b <= 3; b++) K.pool(X + b * 95, Z + 190, 150, .34, [1, .24, .06]);
  for (let b = -3; b <= 3; b++) K.pool(X + b * 95, Z - 170, 130, .26, [1, .18, .04]);

  const open = (t, i) => (((t - i * TURN) % (N * TURN)) + N * TURN) % (N * TURN) >= OFF ? 1 : 0, count = order.length * 6;
  return {
    // The clock stays small, so the pattern keeps its precision. It keeps step with the shots.

    update(t, dt, cam, d) {
      const s = ((t % WRAP) + WRAP) % WRAP + 120;
      curtains.material.uniforms.uTime.value = s;
      curtains.geometry.setDrawRange(cam.matrixWorld.elements[10] > 0 ? 0 : count, count);
      splash.visible = d < 1600;
      for (let i = 0; i < N; i++) { const on = (open(s - 1, i) + open(s - 4, i) + open(s - 7, i)) / 3, q = K.shot(s - 2); uLit.value[i] += (on * (1 + 1.1 * Math.exp(-q * .5)) - uLit.value[i]) * Math.min(1, dt * 3); }
    },
  };
}
