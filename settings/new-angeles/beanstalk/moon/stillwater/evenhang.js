// The Evenhang. A deep housing shaft. Shapes, names and text are INVENTED.

export const site = { x: 1400, z: 2300, accent: 0x1fa79a };

// The shaft, the wedge that opens beside it, and the hanging floors. Angles run round the shaft from the wedge's axis.

const R = 45.5, WEDGE = [.401, .916, .71, 200], HALF = Math.acos(.71) + .003, GAP = .83;
const FLOORS = 56, STEP = 7, FIRST = -17, DEEP = -452, BASIN = -438, WELL = 18, BAYS = 28;

// The five guide blades leave the wedge free, and a gate stands between each two of them. Gate 0 is on the street.

const BLADE = i => .97 + i * (Math.PI * 2 - 1.94) / 4, GATE = i => i ? BLADE(i - .5) : 0;

// The lamp takes DAY seconds from top to bottom and the way back up. It sinks for the first SINK of that time.

const DAY = 240, SINK = .84;

// One texture holds all letters. A letter's quad carries its place on the sheet in aLook.x and aLook.z.

const GLYPHS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ:-.+';
function sheet(THREE) {
  const c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = 1024; c.height = 640;
  g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 640);
  g.fillStyle = '#fff'; g.font = '700 118px "Arial Narrow", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  [...GLYPHS].forEach((s, i) => g.fillText(s, (i % 8 + .5) * 128, (Math.floor(i / 8) + .54) * 128, 112));
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 8;
  return t;
}

const BELOW_V = `
  attribute vec4 aLook; varying vec4 vLook; varying vec3 vWP, vN, vC; varying float vId;
  void main() {
    vec4 p = vec4(position, 1.); vec3 n = normal; vId = 0.;
    #ifdef USE_INSTANCING
      p = instanceMatrix * p; n = mat3(instanceMatrix) * n; vId = float(gl_InstanceID);
    #endif
    p = modelMatrix * p;
    vWP = p.xyz; vN = mat3(modelMatrix) * n; vC = color; vLook = aLook;
    gl_Position = projectionMatrix * viewMatrix * p;
  }`;

// kind: 0 plain, 1 home fronts, 2 rooms cut open, 3 rock, 4 cloth, 6 water, 7 letters, 8 the lamp.

const BELOW_F = `
  uniform vec4 uAt; uniform vec2 uAxis; uniform float uTime, uLamp, uDay; uniform sampler2D uText;
  varying vec4 vLook; varying vec3 vWP, vN, vC; varying float vId;
  float cell(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float wave(float x) { return sin(x) * .5 + sin(x * 2.3 + 1.7) * .3 + sin(x * 5.1 + .4) * .2; }
  void main() {
    vec3 n = normalize(vN) * (gl_FrontFacing ? 1. : -1.), L = vec3(uAt.x, uLamp, uAt.z) - vWP;
    vec2 q = vWP.xz - uAt.xz;
    float d = length(L), dy = abs(L.y), r = length(q), depth = uAt.y - vWP.y, ang = atan(dot(q, vec2(-uAxis.y, uAxis.x)), dot(q, uAxis));
    float near = smoothstep(82., 12., dy), kind = vLook.w;
    vec3 sun = mix(vec3(1., .95, .86), vec3(1., .42, .12), smoothstep(6., 58., dy));
    vec3 day = sun * uDay * near * (.18 + .82 * max(dot(n, L / d), 0.)) * 2.3 / (1. + d * d / 4200.);
    vec3 night = vec3(1., .6, .32) * .085, c;
    if (kind < .5) c = vC * (day + night + vLook.y);
    else if (kind < 1.5) {
      vec2 g = vec2(((ang < 0. ? ang + 6.28319 : ang) - ${GAP.toFixed(3)}) * ${(BAYS / (2 * Math.PI - 2 * GAP)).toFixed(4)}, vLook.x * 2.), id = vec2(floor(g.x) + vId * 41., floor(g.y)), f = fract(g);
      vec3 wall = mix(vC, vC * vec3(1.15, .8, .62), cell(id.xx * vec2(1., 0.) + 3.)) * (.75 + .5 * cell(vec2(id.x, 5.)));
      float pane = step(.14, f.x) * step(f.x, .86) * step(g.y < 1. ? .06 : .24, f.y) * step(f.y, .8), bar = step(.03, abs(f.x - .5)), h = cell(id + 7.);
      float open = smoothstep(52., 40., dy) * uDay, lit = step(.36, h) * (.5 + .9 * cell(id + 19.));
      vec3 lamp = mix(vec3(1., .56, .22), mix(vec3(1., .78, .5), vec3(.35, .85, .8), step(.93, cell(id + 23.))), cell(id + 29.));
      c = wall * (day + night) * (1. - .55 * pane) + pane * bar * lamp * lit * mix(1.25, .3, open);
    } else if (kind < 2.5) {
      vec2 id = vec2(vId * 13. + 1., vLook.x);
      float on = step(.16, cell(id)) * (.45 + .75 * cell(id + 4.));
      vec3 hue = mix(vec3(1., .55, .22), vec3(1., .8, .55), cell(id + 8.));
      hue = mix(hue, vec3(.45, .85, .85), step(.94, cell(id + 15.)));
      c = vC * (hue * (on * vLook.y + .08) + day * .6);
    } else if (kind < 3.5) {
      float cutFace = step(${(R + .4).toFixed(1)}, r), slope = step(.3, abs(n.y)), side = sign(ang), along = cutFace > .5 ? r * .03 * side : ang * 2., y = depth + wave(along) * 3. + wave(along * 3.7) * .8;
      float px = max(length(fwidth(vec2(r, depth))), .02), fine = 1. - smoothstep(.25, 1.1, px), wide = 1. - smoothstep(1.2, 5., px);

      // Lava flows in three tones, each with its own columns, and thin baked soil between them.

      float flow = floor(y / 17. + .35 * wave(y * .021)), tone = mix(.62, 1.5, floor(cell(vec2(flow, 4.)) * 3.) / 2.), edge = abs(fract(y / 17. + .35 * wave(y * .021)) - .5) * 17.;
      float w = 2.6 + 2.4 * cell(vec2(flow, 8.)), col = r * cutFace + ang * 45. * (1. - cutFace) + wave(y * .2 + flow) * .4, crack = smoothstep(.5 - .12 / w - px / w * .5, .5, abs(fract(col / w) - .5));
      tone *= mix(1., .78 + .44 * cell(vec2(floor(col / w), flow)), wide) * (1. - .55 * crack * wide);
      tone *= 1. - .22 * fine * step(.42, abs(fract(col / 1.2) - .5)) * step(.4, cell(vec2(floor(col / 1.2), floor(depth / 9.))));
      vec3 rock = mix(vec3(.036, .034, .035), vec3(.045, .037, .031), step(.5, cell(vec2(flow, 2.)))) * tone;
      rock += vec3(.024, .016, .011) * smoothstep(7.6 - px, 8.3, edge);

      // Loose ground with cut boulders lies on top.

      vec2 bq = vec2(r * side + 400., y) / vec2(8.3, 6.1), bi = floor(bq), bf = fract(bq) - .3 - .4 * vec2(cell(bi), cell(bi + 7.));
      float stone = smoothstep(.02, -.02 - px * .1, length(bf * vec2(.8 + .5 * cell(bi + 1.), 1.3)) + .05 * wave(atan(bf.y, bf.x) * 2. + bi.x) - .3 * pow(cell(bi + 3.), 2.));
      rock = mix(rock, mix(vec3(.075, .07, .064), vec3(.1, .094, .087) * (.55 + .75 * cell(bi + 5.)), stone), smoothstep(30., 25., y) * cutFace);
      rock *= 1. - .5 * slope * step(.75, fract(depth / 14.));
      float spill = exp(-max(r - ${R.toFixed(1)}, 0.) / 17.) * step(12., depth);
      c = rock * (.75 + spill * vec3(6.5, 3.6, 1.7)) + rock * day * (1. - cutFace) * 3. + rock * sun * uDay * smoothstep(120., 0., dy) * spill * 7.;

      // Two lit service tunnels run out from the shaft, with pipes and a lamp every ten meters.

      float tq = min(abs(depth - 92.), abs(depth - 260.)), far = depth < 180. ? 128. : 96., th = depth < 180. ? depth - 92. : depth - 260.;
      if (cutFace > .5 && slope < .5 && tq < 5.2 && r < far + 1.2) {
        float in1 = step(tq, 4.2) * step(r, far), lx = (fract(r / 10.) - .5) * 10., pipe = step(abs(th + 2.2), .5) + step(abs(th + .9), .3);
        c = mix(vec3(.11, .105, .1), vec3(.5, .27, .11) * (.22 + 1.5 * exp(-(lx * lx + (th + 3.4) * (th + 3.4)) / 9.)) * (1. - .5 * step(2.9, th)) * (1. - .6 * min(pipe, 1.) * fine) + vec3(1.2, .8, .45) * step(abs(lx), .7) * step(abs(th + 3.7), .3), in1);
      }
    } else if (kind < 4.5) {
      float h = cell(vec2(floor(vLook.x) + vId * 17., 2.));
      vec3 cloth = h < .22 ? vec3(.62, .12, .07) : h < .4 ? vec3(.75, .45, .08) : h < .55 ? vec3(.07, .32, .3) : h < .7 ? vec3(.55, .5, .42) : h < .85 ? vec3(.1, .16, .4) : vec3(.42, .1, .28);
      if (cell(vec2(floor(vLook.x) + vId * 17., 9.)) < vLook.y) discard;
      c = cloth * (day * 1.3 + night * 3.);
    } else if (kind < 6.5) {
      float w = .5 + .5 * sin(dot(q, uAxis) * .35 + sin(dot(q, uAxis.yx) * .12 + uTime * .2) * .8 + uTime * .3);
      c = vec3(.006, .013, .028) + vec3(1., .5, .2) * .05 * (.6 + .4 * w) * smoothstep(30., 12., r) + sun * uDay * smoothstep(190., 0., dy) * .5 * pow(max(1. - r / 26., 0.), 2.) * (.8 + .2 * w);
    } else if (kind < 7.5) {
      if (texture2D(uText, vec2(vLook.x, vLook.z)).r < .45) discard;
      c = vC * vLook.y * (1. + 1.6 * uDay * smoothstep(30., 8., dy));
    } else {
      if (vWP.y > uAt.y - 8.) discard;
      c = vC * vLook.y * mix(vec3(.02, .007, .002), vec3(1., .93, .8), uDay) + vC * night;
    }
    gl_FragColor = vec4(c, 1.);
  }`;

export default function build(K) {
  const { THREE, V, HUE, P, at, rnd, lerp, ring, TAU } = K, [X, Z] = K.center, TEAL = site.accent;
  let Y = -1e9;
  ring(48, a => { Y = Math.max(Y, at(X + Math.cos(a) * 48, Z + Math.sin(a) * 48)); });
  K.place({
    name: 'The Evenhang', kicker: 'A deep housing shaft', at: P(X, 10, Z), view: { dist: 560, az: 24, pol: 44 },
    text: 'Fifty-six floors hang from one lid that floats on the air inside. A lamp sinks past them once a day, so people give their address as an hour. Rent falls with every floor, and the dust gets thicker.',
  });
  const cut = K.cut ?? { a: new THREE.Vector4(), b: new THREE.Vector4() };
  cut.a.set(X, Z, R, 0);
  cut.b.set(...WEDGE);

  // Directions: dir(a) points outward at angle a from the wedge's axis. polar gives a world point, uv a point u meters
  // out along the axis and v meters beside it.

  const PHI = Math.atan2(WEDGE[1], WEDGE[0]), dir = a => new V(Math.cos(PHI + a), 0, Math.sin(PHI + a));
  const polar = (a, r, y) => new V(X + Math.cos(PHI + a) * r, y, Z + Math.sin(PHI + a) * r), local = (a, r, y) => new V(Math.cos(PHI + a) * r, y, Math.sin(PHI + a) * r);
  const uv = (u, v) => [X + WEDGE[0] * u - WEDGE[1] * v, Z + WEDGE[1] * u + WEDGE[0] * v];
  const foot = (a, r, h = 0) => { const p = polar(a, r, 0); p.y = at(p.x, p.z) + h; return p; };

  // ---------- shapes ----------

  // Triangles of the quads a, b, c, d.

  const quads = (S, list, o) => {
    const pos = [];
    for (const [a, b, c, d] of list) for (const p of [a, b, c, a, c, d]) pos.push(p.x, p.y, p.z);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    return S.add(g, o);
  };

  // A curved block between two radii, two heights and two angles. The top edge may lean by lean meters.

  const arc = (S, f, r0, r1, y0, y1, a0, a1, n, o = {}) => {
    const { lean = 0, ends = true, inner = true, under = false } = o, q = [];
    for (let i = 0; i < n; i++) {
      const a = lerp(a0, a1, i / n), b = lerp(a0, a1, (i + 1) / n);
      q.push([f(a, r1, y0), f(a, r1 + lean, y1), f(b, r1 + lean, y1), f(b, r1, y0)], [f(a, r0, y1), f(b, r0, y1), f(b, r1 + lean, y1), f(a, r1 + lean, y1)]);
      if (inner) q.push([f(b, r0, y0), f(b, r0, y1), f(a, r0, y1), f(a, r0, y0)]);
      if (under) q.push([f(a, r0, y0), f(a, r1, y0), f(b, r1, y0), f(b, r0, y0)]);
    }
    if (ends) q.push([f(a0, r0, y0), f(a0, r0, y1), f(a0, r1 + lean, y1), f(a0, r1, y0)], [f(a1, r1, y0), f(a1, r1 + lean, y1), f(a1, r0, y1), f(a1, r0, y0)]);
    return quads(S, q, o);
  };

  // Letters: p is the middle of the line, right and up its directions, h the letters' height, wide their stretch.

  const letters = (S, str, p, right, up, h, { color = HUE.chalk, glow = .5, kind = 5, wide = 1 } = {}) => {
    [...str].forEach((s, i) => {
      const k = GLYPHS.indexOf(s);
      if (k < 0) return;
      const w = h * .74 * wide, m = p.clone().addScaledVector(right, (i - (str.length - 1) / 2) * w * .84), q = (x, y) => m.clone().addScaledVector(right, x * w / 2).addScaledVector(up, y * h / 2);
      quads(S, [[q(-1, -1), q(1, -1), q(1, 1), q(-1, 1)]], { color, glow, kind });
      const l = S.parts[S.parts.length - 1].attributes.aLook, u0 = (k % 8 + .13) / 8, u1 = (k % 8 + .87) / 8, v1 = 1 - Math.floor(k / 8) / 5, v0 = v1 - 1 / 5;
      [[u0, v0], [u1, v0], [u1, v1], [u0, v0], [u1, v1], [u0, v1]].forEach(([a, b], j) => { l.setX(j, a); l.setZ(j, b); });
    });
  };

  // ---------- materials ----------

  // top dissolves inside the wedge. Its kind 4 is the glass eye, kind 5 a letter and kind -1 stays.

  const text = sheet(THREE), uEye = { value: 0 }, uLamp = { value: 0 }, uDay = { value: 0 };
  const topMat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide });
  topMat.userData.uniforms = { uText: { value: text }, uEye, uGate: { value: cut.a }, uGateDir: { value: cut.b } };
  const top = K.lit(topMat, {
    look: true, key: 'evenhang', head: 'uniform sampler2D uText; uniform float uEye; uniform vec4 uGate, uGateDir;',
    emit: `if (uGate.w > 0. && vLook.w > -.5) { vec2 q = vWP.xz - uGate.xy; float l = length(q); if (l < uGateDir.w * uGate.w && dot(q, uGateDir.xy) > uGateDir.z * l) discard; }
      if (vLook.w > 4.5) { if (texture2D(uText, vec2(vLook.x, vLook.z)).r < .45) discard; totalEmissiveRadiance = own * vLook.y; }
      else if (vLook.w > 3.5) totalEmissiveRadiance = mix(vec3(.10, .045, .015), vec3(2.6, 2.3, 1.9), uEye);`,
  });
  const below = new THREE.ShaderMaterial({
    vertexColors: true, side: THREE.DoubleSide, vertexShader: BELOW_V, fragmentShader: BELOW_F,
    uniforms: { uAt: { value: new THREE.Vector4(X, Y, Z, 0) }, uAxis: { value: new THREE.Vector2(WEDGE[0], WEDGE[1]) }, uTime: K.light.uTime, uLamp, uDay, uText: { value: text } },
  });

  // ---------- the lid ----------

  const lid = K.part(S => {
    S.drum(0, -8, 0, 44.3, 44.3, 11.6, { seg: 72, open: true, kind: 2, gloss: .45 });
    S.drum(0, 3.6, 0, 44.3, 41, 2.6, { seg: 72, kind: 2, gloss: .5, color: 0x6c6e70 });
    S.drum(0, 1.7, 0, 44.55, 44.55, 1.5, { seg: 72, open: true, color: TEAL, glow: .5, kind: -1 });
    S.add(new THREE.TorusGeometry(45.7, 1.25, 8, 72).rotateX(Math.PI / 2), { color: 0x24262a, gloss: .15, at: [0, .3, 0] });
    for (const [r, w] of [[11, .9], [26.5, .7], [39.6, .5]]) S.add(new THREE.TorusGeometry(r, w, 6, 60).rotateX(Math.PI / 2), { color: HUE.iron, gloss: .5, at: [0, 6.7, 0] });
    for (let i = 0; i < 24; i++) {
      const a = (i + .5) / 24 * TAU, u = local(a, 1, 0), s = new V(-u.z, 0, u.x), q = (r, k, y) => u.clone().multiplyScalar(r).addScaledVector(s, k).setY(y);
      const w = .55, A = [q(9.4, -w, 6), q(9.4, w, 6), q(9.4, w, 9.6), q(9.4, -w, 9.6)], B = [q(41.4, -w, 5.6), q(41.4, w, 5.6), q(41.4, w, 7), q(41.4, -w, 7)];
      quads(S, [[A[3], A[2], B[2], B[3]], [A[0], A[3], B[3], B[0]], [A[2], A[1], B[1], B[2]], [B[0], B[3], B[2], B[1]]], { color: 0x64666a, gloss: .5 });
      const e = local(a, 42.6, 5.2);
      S.lampBulb(e, .42);
    }

    // The glass eye over the well.

    S.drum(0, 6, 0, 9.2, 7.4, 4.6, { seg: 36, open: true, color: 0x7a7c7e, gloss: .6 });
    S.add(new THREE.SphereGeometry(7.3, 32, 8, 0, TAU, 0, Math.PI / 2).scale(1, .34, 1), { kind: 4, at: [0, 9.9, 0] });
    ring(12, a => { const u = new V(Math.cos(a), 0, Math.sin(a)); S.beam(u.clone().multiplyScalar(7.6).setY(10.5), u.clone().multiplyScalar(2.2).setY(12.7), .35, .35, { color: HUE.basalt }); });

    // The ceiling, and the two faces of the cut: skins, ribs and braces in front of lit plant decks.

    S.add(new THREE.RingGeometry(9, 44.2, 48, 1).rotateX(Math.PI / 2), { color: 0x55585b, kind: 2, at: [0, -8, 0] });
    for (const k of [-1, 1]) {
      const back = dir(k * (HALF + Math.PI / 2)), f = (r, y, b) => local(k * HALF, r, y).addScaledVector(back, b), slab = (r0, r1, y0, y1, b, o) => quads(S, [[f(r0, y0, b), f(r1, y0, b), f(r1, y1, b), f(r0, y1, b)]], o), steel = { color: 0x8f9396, gloss: .4, glow: .32 };
      for (let i = 0; i < 7; i++) for (const s of [0, 1]) slab(1 + i * 6.1, 7.1 + i * 6.1, s ? -.9 : -7.4, s ? 5.2 : -1.3, 2.6, { color: [0xd8a066, 0xb98852, 0xc9b08c, 0x8a6a48][(i * 3 + s) % 4], glow: .34 + .4 * rnd() });
      slab(0, 43.8, 5.2, 6, .05, steel); slab(0, 44.2, -8, -7.3, .05, steel); slab(0, 43.8, -1.3, -.8, .05, steel); slab(43.4, 44.2, -8, 4.4, .06, steel);
      slab(0, 43.4, -7.2, -6.9, .04, { color: TEAL, glow: .9 }); slab(0, 43.4, -.75, .2, 1.4, { color: 0x4a4038 });
      for (let i = 0; i < 8; i++) { slab(.8 + i * 6.1, 1.4 + i * 6.1, -7.3, 5.2, .08, steel); if (i < 7) { const o = i % 2 ? 5.2 : 0, q = r => 1.1 + i * 6.1 + r; S.beam(f(q(o), -7, .9), f(q(6.1 - o), -1.4, .9), .3, .3, steel).beam(f(q(o), -.6, .9), f(q(6.1 - o), 5, .9), .3, .3, steel); } }
      for (const [r, y, w] of [[10, -4.6, 1.5], [22.4, 2, 1.7], [34.6, -4.6, 1.5]]) S.add(new THREE.SphereGeometry(w, 10, 6), { color: 0xb8bcc0, gloss: .6, glow: .25, at: f(r, y, 2) });
    }

    // The name, one letter to a bay, across the lid from the street.

    [...'EVENHANG'].forEach((s, i) => { const a = Math.PI + (i - 3.5) / 24 * TAU, u = dir(a), r = u.clone().multiplyScalar(33.5).setY(7.9); letters(S, s, r, new V(-u.z, 0, u.x), u, 11, { glow: .8, wide: .8 }); });

    // Plant rooms, vents and chalk fins in the bays beside the name.

    for (let i = 4; i < 21; i++) {
      if (i > 7 && i < 17) continue;
      const a = i / 24 * TAU, p = local(a, 33, 6);
      if (i % 3 === 0) { S.box(p.x, 5.8, p.z, 6, 3.6, 8, { yaw: PHI + a - Math.PI / 2, kind: 2, win: 1.5, color: HUE.foil }); S.box(p.x, 9.4, p.z, 3, 1.2, 3, { yaw: PHI + a, color: HUE.basalt }); }
      else if (i % 3 === 1) for (const k of [-1, 0, 1]) { const f = local(a, 33 + k * 4, 0); S.box(f.x, 6.4, f.z, 7, 2.6, .25, { color: HUE.chalk, gloss: .1 }); }
      else for (const k of [30, 36]) { const f = local(a, k, 0); S.drum(f.x, 5.9, f.z, 1.7, 1.4, 2.2, { seg: 12, gloss: .5 }); S.drum(f.x, 8.1, f.z, .9, .9, .5, { seg: 10, color: HUE.amber, glow: 1.4 }); }
      const c = local(a, 19, 6);
      if (i % 2) S.box(c.x, 5.9, c.z, 2.2, 1.5, 6, { yaw: PHI + a - Math.PI / 2, color: HUE.basalt });
    }

    // Roller carriages that run on the blades' rails, and a brass pointer for the lid's height on the third blade.

    for (let i = 0; i < 5; i++) {
      const a = BLADE(i), u = dir(a), s = new V(-u.z, 0, u.x);
      S.beam(local(a, 38, 7.8), local(a, 45.4, 7.8), 5, 2.4, { color: HUE.basalt, gloss: .4 });
      for (const y of [6.7, 9.2]) S.bar(local(a, 46, y).addScaledVector(s, -2.2), local(a, 46, y).addScaledVector(s, 2.2), .95, { color: 0x8d8f92, gloss: .8, seg: 12, open: false });
    }
    S.beam(local(Math.PI, 45, 11).addScaledVector(dir(Math.PI / 2), 3), local(Math.PI, 49, 11).addScaledVector(dir(Math.PI / 2), 3), .5, 2.4, { color: 0xb88a3a, gloss: .8, glow: .35 });
  });
  lid.material = top;
  lid.position.set(X, Y, Z);

  // A lower drum inside the lid casts its shadow, so the flat top does not shade itself. It opens with the wedge.


  // ---------- collar and guide blades ----------

  // yard holds what stands on the wedge. It dissolves when the ground opens.

  const yardFill = [S => S.drum(X, Y - 5, Z, 42, 40, 8.6, { seg: 40, color: HUE.basalt })], G2 = HALF + .035;
  const collar = (S, a0, a1, n) => {
    arc(S, polar, 47.1, 55, Y - 4, Y + 4.4, a0, a1, n, { color: HUE.basalt, gloss: .3, win: 1.5, lean: -1.2 });
    arc(S, polar, 53.6, 60, Y - 4, Y + 1.1, a0, a1, n, { color: HUE.block, kind: 3, gloss: 0 });
    arc(S, polar, 47.4, 53.2, Y + 4.4, Y + 5, a0, a1, n, { color: TEAL, glow: .16, inner: true });
  };
  collar(K, G2, TAU - G2, 58);
  yardFill.push(S => collar(S, -G2 + .004, G2 - .004, 12));

  const near = K.near(700), HEIGHTS = [60, 75, 90, 105, 120];
  HEIGHTS.forEach((h, i) => {
    const a = BLADE(i), u = dir(a), s = new V(-u.z, 0, u.x), w = h * .27, T = 2.6, base = 47.6;
    const out = y => 3.6 + w * (1 - Math.min(1, Math.max(0, y / h))) ** 1.9, sh = new THREE.Shape(), N = 14;
    sh.moveTo(0, -4); sh.lineTo(0, h);
    for (let k = 0; k <= N; k++) sh.lineTo(out(h * (1 - k / N)), h * (1 - k / N));
    sh.lineTo(out(0), -4);
    for (let y = 9; y < h - 11; y += 13) {
      const y1 = y + 9.5, x0 = 4.2, w0 = out(y) - 1.9, w1 = out(y1) - 1.9;
      if (w1 - x0 < 1.4) break;
      const p = new THREE.Path(); p.moveTo(x0, y); p.lineTo(w0, y); p.lineTo(w1, y1); p.lineTo(x0, y1); sh.holes.push(p);
    }
    const g = new THREE.ExtrudeGeometry(sh, { depth: T, bevelEnabled: false, curveSegments: 1 }).translate(0, 0, -T / 2);
    g.applyMatrix4(new THREE.Matrix4().makeBasis(u, new V(0, 1, 0), s)).translate(X + u.x * base, Y, Z + u.z * base);
    K.add(g, { color: 0x64666a, gloss: .45, kind: 2 });
    const pt = (r, y, k = 0) => polar(a, base + r, Y + y).addScaledVector(s, k);

    // The teal edge, the guide rail, the tip, and marks every five meters with a number every twenty.

    for (let k = 0; k < N; k++) { const y0 = h * k / N, y1 = h * (k + 1) / N; K.beam(pt(out(y0) + .25, y0), pt(out(y1) + .25, y1), T + .7, .6, { color: TEAL, glow: .3 + .8 * (k + 1) / N }); }
    K.beam(pt(-.35, -2), pt(-.35, h + .5), T - .9, .7, { color: 0x9a9da0, gloss: .85 });
    K.beam(pt(-.8, h + .8), pt(4.4, h + .8), T + 1, 1.6, { color: HUE.basalt });
    K.lampBulb(pt(1.8, h + 1.7), 1.5);
    for (const k of [-1, 1]) {
      for (let y = 5; y < h; y += 5) { const L = y % 20 ? y % 10 ? 1.1 : 2 : 3.2; K.beam(pt(.3, y, k * (T / 2 + .16)), pt(.3 + L, y, k * (T / 2 + .16)), .2, .42, { color: HUE.chalk, glow: .85 }); }
      for (let y = 20; y < h; y += 20) yardFill.push(S => letters(S, String(y), pt(2, y + 2, k * (T / 2 + .3)), u.clone().multiplyScalar(k), new V(0, 1, 0), 2.8, { glow: .9 }));
    }

    // Bracing: a pair of spindle struts and ties to big anchor blocks, clear of the wedge.

    const away = i === 0 ? 1 : i === 4 ? -1 : 0, m = pt(out(h * .62) - .6, h * .62), tip = pt(2.6, h - 2);
    for (const k of [-1, 1]) {
      if (away === -k) continue;
      const f = foot(a + k * .42, 62 + h * .16, 0);
      K.box(f.x, f.y - 2, f.z, 7, 4.4, 7, { color: HUE.basalt, yaw: PHI + a + k * .42 }); K.spindle(f.clone().setY(f.y + 2.2), m, 1.5, { color: 0x7d7f82, gloss: .5 });
    }
    for (const k of away ? [away * .1, away * .34] : [-.17, .17]) {
      const f = polar(a + k, 104 + h * .12, 0);
      K.tie(tip, f.x, f.z, .32, .8);
      const n = polar(a + k + (away || 1) * .13, 108 + h * .12, 0);
      K.winch(n.x, n.z, PHI + a + Math.PI / 2);
      K.pool(n.x, n.z, 20, .3);
    }

    // Half-round ledges up the blade, a rail on its foot and small lamps.

    for (let y = 7, k = 1; y < h - 3; y += 2.5, k = -k) near.add(new THREE.CylinderGeometry(1.4, 1.4, .25, 8, 1, false, k > 0 ? 0 : Math.PI, Math.PI).rotateY(-PHI - a + Math.PI / 2).translate(0, 0, 0), { color: TEAL, at: pt(Math.min(3.2, out(y) - 1), y, k * (T / 2)) });
    for (let y = 12; y < h; y += 15) near.lampBulb(pt(out(y) + .9, y), .32);
  });

  // ---------- the ground round it ----------

  // Gatehouses between the blades with lit doors. The one on the street stands in the yard.

  for (let i = 0; i < 5; i++) {
    const a = GATE(i), u = dir(a), s = new V(-u.z, 0, u.x), yaw = PHI + a - Math.PI / 2, f = (r, y, k = 0) => polar(a, r, Y + y).addScaledVector(s, k);
    const gate = S => {
      S.beam(f(50, 4.4), f(70, 4.4), 15, 10.5, { color: HUE.basalt, gloss: .3, kind: 2 });
      S.beam(f(49, 10.6), f(71.4, 10.6), 17, 1.4, { color: HUE.iron, gloss: .4 });
      S.beam(f(70.2, 7.6), f(71, 7.6), 13.4, 1.5, { color: TEAL, glow: .5 });
      S.beam(f(70, 3.3), f(70.3, 3.3), 8.4, 6.4, { color: HUE.amber, glow: 1.05 });
      for (const k of [-4.6, 0, 4.6]) S.beam(f(70.1, 3.3, k), f(70.9, 3.3, k), .7, 6.8, { color: HUE.basalt });
      S.beam(f(70, 6.7), f(72.2, 6.7), 10.4, .5, { color: HUE.iron });
      for (const k of [-1, 1]) { S.beam(f(53, 4.6, k * 7.62), f(67, 4.6, k * 7.62), .3, 2.2, { color: HUE.amber, glow: 1 }); S.lampBulb(f(71, 11.2, k * 7.6), .5); }
    };
    if (i) gate(K); else yardFill.push(gate);
    const p = f(82, 0); K.pool(p.x, p.z, 34, .42);
    if (!i) continue;

    // Two pressure cans beside each gate, with pipes to the collar, and a bank of fins.

    for (const k of [-1, 1]) {
      const c = foot(a + k * .3, 84, 4.4), e = c.clone().addScaledVector(dir(a + k * .3 + Math.PI / 2), 24 * k);
      if (Math.abs(((a + k * .6 + 3 * Math.PI) % TAU) - Math.PI) < HALF + .14) continue;
      K.can(c, e.setY(c.y)); K.bar(c, polar(a + k * .3, 56, Y + 1.8), 1.1, { color: HUE.foil, seg: 8 });
      K.box(c.x, c.y - 7, c.z, 5, 5, 5, { color: HUE.basalt }); K.box(e.x, e.y - 7, e.z, 5, 5, 5, { color: HUE.basalt });
      K.pool(c.x, c.z, 24, .2);
    }
  }
  ring(20, a => { const p = polar(a, 64, 0); K.pool(p.x, p.z, 24, .2); });

  // Halls round the lid, then rows on both sides of the street. A hall on the wedge belongs to the yard.

  const hall = (S, a, r, len = 60) => { const p = polar(a, r, 0); S.hall(p.x, p.z, len, PHI + a + Math.PI / 2, { gloss: 0 }); const e = polar(a, r - len / 2 - 6, 0); K.pool(e.x, e.z, 22, .3); };
  for (let i = 0; i < 24; i++) {
    const a = (i + .5) / 24 * TAU, w = Math.abs(a > Math.PI ? a - TAU : a), blade = Math.min(...HEIGHTS.map((_, j) => Math.abs(a - BLADE(j))));
    if (w > HALF + .17 && blade > .27) hall(K, a, 139);
  }
  const edge = (u, v) => { const l = Math.hypot(u, v); return l < WEDGE[3] + 4 && u > WEDGE[2] * l; };
  for (let u = 106; u < 590; u += 33) for (const v of [-178, -112, -46, 46, 112, 178]) {
    const [x, z] = uv(u, v), c = [[-14, -34], [14, -34], [-14, 34], [14, 34], [0, 0]].map(([a, b]) => edge(u + a, v + b)), all = c.every(Boolean), none = !c.some(Boolean);
    if (!all && !none || none && (Math.hypot(u, v) < 185 || Math.hypot(x - 1540, z - 2620) > 252) || rnd() < .1) continue;
    const yaw = PHI + (v > 0 ? 0 : Math.PI), fill = S => S.hall(x, z, 60, yaw);
    if (all) yardFill.push(fill); else fill(K);
    const [px, pz] = uv(u, v - Math.sign(v) * 34);
    K.pool(px, pz, 30, .8);
  }

  // The street: a plate road with curbs and lamp posts from the gate to the south.

  const road = (S, u0, u1) => {
    for (let u = u0; u < u1 - 1; u += 12) {
      const w = (d, v, h) => { const [x, z] = uv(u + d, v); return P(x, h, z); };
      S.beam(w(.1, 0, .1), w(11.9, 0, .1), 9, .9, { color: 0x2b2c2f, gloss: .55 });
      for (const v of [-4.9, 4.9]) S.beam(w(.1, v, .2), w(11.9, v, .2), .7, 1.7, { color: HUE.block });
      if (((u - 74) / 12) % 3 === 0) for (const v of [-6.4, 6.4]) { S.bar(w(6, v, -1), w(6, v, 7), .16); S.beam(w(6, v, 7), w(6, v * .7, 7.2), .4, .3); S.lampBulb(w(6, v * .7, 6.2), .4); }
    }
  };
  yardFill.push(S => road(S, 74, 206));
  road(K, 206, 598);
  for (let u = 92; u < 598; u += 36) { const [x, z] = uv(u, 0); K.pool(x, z, 28, .7); }

  // A tram porch on the line that passes to the north, and two cable derricks.

  K.trestle(new V(X - 26, 0, Z - 74), new V(X - 26, 0, 2164), 12);
  K.can(P(X - 40, 17.4, Z - 72), P(X - 12, 17.4, Z - 72)); K.bar(P(X - 26, 14, Z - 72), polar(Math.PI, 54, Y + 4), 1.6, { color: HUE.foil, seg: 10 });
  const mast = (a, r, turn) => {
    const f = foot(a, r, -1), t = f.clone().setY(f.y + 46), j = t.clone().setY(f.y + 12).addScaledVector(dir(turn), 36).setY(f.y + 40), h = j.clone().setY(f.y + 15);
    K.drum(f.x, f.y - 1, f.z, 4, 3, 3, { color: HUE.basalt, seg: 12 }); K.spindle(f, t, 1.1); K.spindle(f.clone().setY(f.y + 10), j, .9); K.bar(t, j, .16, { color: HUE.tie }); K.bar(j, h, .14, { color: HUE.tie });
    K.box(h.x, h.y - 4, h.z, 7, 3, 4, { color: 0x9a7a4a, yaw: turn }); K.lampBulb(t, .6); K.lampBulb(j, .5);
    ring(3, b => { const q = f.clone().add(new V(Math.cos(b + turn) * 26, 0, Math.sin(b + turn) * 26)); K.tie(t, q.x, q.z, .12); });
  };
  mast(1.36, 104, 2.4); mast(-2.3, 104, -1.3);

  // Small things on the collar and by the gates: rails, crates and trolleys, notice boards.

  for (let i = 0; i < 90; i++) { const a = lerp(G2, TAU - G2, i / 89), p = polar(a, 58.9, Y + 1); near.bar(p, p.clone().setY(Y + 2.2), .07, { seg: 4 }); if (i < 89) near.bar(p.clone().setY(Y + 2.2), polar(lerp(G2, TAU - G2, (i + 1) / 89), 58.9, Y + 2.2), .07, { seg: 4, color: TEAL }); }
  for (let i = 0; i < 70; i++) {
    const a = lerp(G2 + .1, TAU - G2 - .1, rnd()), p = foot(a, 62.5 + rnd() * 9, -.2), s = .8 + rnd() * 1.4;
    if ([1, 2, 3, 4].some(j => Math.abs(a - GATE(j)) < .21)) continue;
    near.box(p.x, p.y, p.z, s * 1.4, s, s, { yaw: rnd() * 3, color: [0x8a6a44, HUE.foil, HUE.block, 0x6b3a2e, 0x3f5a58][i % 5] });
  }
  for (let i = 0; i < 26; i++) { const a = lerp(G2 + .1, TAU - G2 - .1, i / 25), p = foot(a, 74, 0); near.bar(p.clone().setY(p.y - 1), p.clone().setY(p.y + 6), .14, { seg: 5 }); near.lampBulb(p.clone().setY(p.y + 6), .4); }

  const yard = K.part(S => { for (const f of yardFill) f(S); });
  yard.material = top;
  yard.userData.noShadow = false;

  // Trays that carry new tenants' furniture up the street.

  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion().setFromAxisAngle(new V(0, 1, 0), -PHI), v4 = new V(), one = new V(1, 1, 1);
  const trays = K.copies(S => {
    S.box(0, 0, 0, 6, .4, 3, { color: HUE.foil, gloss: .5 });
    for (const x of [-2.7, 2.7]) for (const z of [-1.3, 1.3]) S.box(x, .4, z, .3, .3, .3, { color: HUE.lamp, glow: 2.6 });
    S.box(-1.2, .42, .2, 2, 1.7, 1.4, { color: 0x8a5a34 }); S.box(.9, .42, -.5, 1.4, .9, 1.3, { color: 0x2f6a66 }); S.box(1.3, .42, .8, .8, 2.1, .7, { color: 0xb8a888 });
  }, Array.from({ length: 14 }, () => m4), { moving: true });
  trays.material = top;

  // ---------- below ground ----------

  const under = [];
  const deep = K.part(S => {
    const rock = { kind: 3 }, q = [], END = WEDGE[3] + .6, ramp = r => r > 192 ? lerp(Y - 9, Y - .4, (r - 192) / 8) : lerp(Y + DEEP, Y - 9, (r - 62) / 130), nW = 24;
    for (const k of [-1, 1]) for (let i = 0; i < nW; i++) {
      const r0 = lerp(R, END, i / nW), r1 = lerp(R, END, (i + 1) / nW), a = k * HALF, low = r => Math.max(Y + DEEP - 2, ramp(r) - 3), hi = r => foot(a, r, -.08);
      q.push([polar(a, r0, low(r0)), polar(a, r1, low(r1)), hi(r1), hi(r0)]);
    }
    const prof = [R - .6, 62, 90, 116, 142, 168, 192, END + .2], hy = r => r <= 62 ? Y + DEEP : ramp(r);
    for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < 10; i++) { const a = lerp(-HALF, HALF, i / 10), b = lerp(-HALF, HALF, (i + 1) / 10); q.push([polar(a, prof[j], hy(prof[j])), polar(b, prof[j], hy(prof[j])), polar(b, prof[j + 1], hy(prof[j + 1])), polar(a, prof[j + 1], hy(prof[j + 1]))]); }
    for (let i = 0; i < 64; i++) { const a = lerp(HALF, TAU - HALF, i / 64), b = lerp(HALF, TAU - HALF, (i + 1) / 64); q.push([polar(a, R, Y + DEEP - 2), polar(b, R, Y + DEEP - 2), polar(b, R, Y - 1.5), polar(a, R, Y - 1.5)]); }
    quads(S, q, rock);
    arc(S, polar, R - 1.5, R + 1.4, Y + DEEP, Y + BASIN + 2, -HALF, HALF, 10, { color: 0x3a3b3e, glow: .12 });
    S.add(new THREE.CircleGeometry(R + .2, 48).rotateX(-Math.PI / 2), { kind: 6, at: [X, Y + BASIN, Z] });

    // The ties that carry the house, and the hours on both rock faces. Six o'clock is the first floor.

    for (let i = 0; i < 26; i++) { const a = lerp(GAP + .03, TAU - GAP - .03, i / 25); S.bar(polar(a, WELL - .35, Y + FIRST - STEP * FLOORS + 4), polar(a, WELL - .35, Y - 7), .17, { color: 0x6a6a48, seg: 5 }); }
    for (const k of [-1, 1]) for (const r of [21, 27.4, 34.4, 43.6]) S.bar(polar(k * (GAP + .012), r, Y + FIRST - .2), polar(k * (GAP + .012), r, Y - 7.6), .32, { color: 0x9a9a6a, glow: .3, seg: 5 });
    for (const k of [-1, 1]) {
      const a = k * (HALF - .0006), out = dir(a), s = dir(a - k * Math.PI / 2);
      for (let h = 0; h < 14; h++) {
        const y = Y + FIRST - STEP * 4 * h, p = polar(a, 61, y - 1).addScaledVector(s, .5);
        letters(S, String(6 + h), p, out.clone().multiplyScalar(-k), new V(0, 1, 0), 13, { kind: 7, color: TEAL, glow: 1.1, wide: 1.9 });
        S.beam(polar(a, R + .5, y - 1).addScaledVector(s, .4), polar(a, R + 4, y - 1).addScaledVector(s, .4), .3, .9, { color: TEAL, glow: 1 });
      }
    }
  });
  deep.material = below; under.push(deep);

  // One floor, seen from the well: a ledge with a cloth rail, two stories of homes, and the rooms where the cut runs.

  const places = Array.from({ length: FLOORS }, (_, i) => new THREE.Matrix4().makeTranslation(X, Y + FIRST - STEP * i, Z));
  const floors = K.copies(S => {
    const a0 = GAP, a1 = TAU - GAP, bay = i => lerp(a0, a1, i / BAYS), plaster = 0xd8b896, slab = 0x8a857c, F = 21.6, OUT = 44.4;
    arc(S, local, WELL, OUT, -.6, 0, a0, a1, BAYS, { color: slab, under: true, ends: true, glow: .03 });
    arc(S, local, F - 1.5, F + .2, 3.15, 3.4, a0, a1, BAYS, { color: slab, under: true, ends: true });
    const front = [], fins = [];
    for (let i = 0; i < BAYS; i++) {
      const a = bay(i), b = bay(i + 1);
      front.push([local(a, F, 0), local(b, F, 0), local(b, F, STEP - .6), local(a, F, STEP - .6)]);
      if (i % 2 === 0) fins.push([local(a, F - 1.9, 0), local(a, F, 0), local(a, F, STEP - .6), local(a, F - 1.9, STEP - .6)]);
      const cloth = (w, list) => { quads(S, list, { kind: 4 }); const l = S.parts[S.parts.length - 1].attributes.aLook; for (let k = 0; k < l.count; k++) { l.setX(k, w + .5); l.setY(k, list.length > 1 ? .5 : .12); } };
      cloth(i, [[local(a + .01, WELL + .1, .1), local(b - .01, WELL + .1, .1), local(b - .01, WELL + .1, 1.25), local(a + .01, WELL + .1, 1.25)]]);
      cloth(i + 50, [[local(a + .03, F - .1, 3), local(b - .03, F - .1, 3), local(b - .03, F - 2, 2.2), local(a + .03, F - 2, 2.2)], [local(a + .03, F - 1.4, 3.5), local(b - .03, F - 1.4, 3.5), local(b - .03, F - 1.45, 4.5), local(a + .03, F - 1.45, 4.5)]]);
    }
    for (let i = 0; i < BAYS; i++) {
      const a = bay(i), b = bay(i + 1);
      quads(S, [[local(a, WELL + .3, .12), local(b, WELL + .3, .12), local(b, F, .12), local(a, F, .12)]], { kind: 2, glow: .3, color: 0xb89878 });
      S.parts[S.parts.length - 1].attributes.aLook.array.forEach((_, n, A) => { if (n % 4 === 0) A[n] = 60 + i; });
    }
    quads(S, front, { kind: 1, color: plaster });
    const l = S.parts[S.parts.length - 1].attributes, base = l.position;
    for (let k = 0; k < l.aLook.count; k++) l.aLook.setX(k, base.getY(k) / (STEP - .6) * .998);
    quads(S, fins, { color: 0xa88a6c });

    // The cut rooms: a lit back wall six meters in, walls between rooms, and dark furniture.

    const walls = [F, 27.4, 32.4, 34.4, 39.6, OUT];
    for (const k of [-1, 1]) {
      const e = k > 0 ? a0 : a1, deepAt = r => e + k * 5.5 / r, flat = (r0, r1, y0, y1, o) => quads(S, [[local(deepAt(r0), r0, y0), local(deepAt(r1), r1, y0), local(deepAt(r1), r1, y1), local(deepAt(r0), r0, y1)]], o);
      for (let j = 0; j < walls.length - 1; j++) for (const s of [0, 1]) {
        const id = (k > 0 ? 0 : 20) + j * 2 + s, y0 = s * 3.4, y1 = s ? STEP - .6 : 3.15;
        flat(walls[j], walls[j + 1], y0, y1, { kind: 2, glow: j === 2 ? .9 : 1.45, color: [0xffffff, 0xe8d2b4, 0xc9d8d4, 0xf0c8a0][(j + s) % 4] });
        S.parts[S.parts.length - 1].attributes.aLook.array.forEach((_, n, A) => { if (n % 4 === 0) A[n] = id; });
        quads(S, [[local(e, walls[j] + .1, y0 + .12), local(e, walls[j + 1] - .1, y0 + .12), local(deepAt(walls[j + 1]), walls[j + 1] - .1, y0 + .12), local(deepAt(walls[j]), walls[j] + .1, y0 + .12)]], { kind: 2, glow: .62, color: 0xe0b890 });
        S.parts[S.parts.length - 1].attributes.aLook.array.forEach((_, n, A) => { if (n % 4 === 0) A[n] = id; });
        if (j !== 2) { const r = lerp(walls[j], walls[j + 1], .3 + .4 * rnd()), p = local(e + k * 3 / r, r, y0); S.box(p.x, p.y, p.z, 1.8, 1 + rnd(), 1, { yaw: PHI + e, color: 0x4a3426 }); }
      }
      arc(S, local, F, OUT, 3.15, 3.4, k > 0 ? e : e - 5.4 / 33, k > 0 ? e + 5.4 / 33 : e, 1, { color: slab, under: true });
      for (const r of walls) quads(S, [[local(e, r, 0), local(e + k * 5.5 / r, r, 0), local(e + k * 5.5 / r, r, STEP - .6), local(e, r, STEP - .6)]], { color: 0xb09a80, glow: .05 });
    }
  }, places, { moving: true });
  floors.material = below; under.push(floors);

  // The lamp on its cable. The shader cuts the cable at the lid. Cloth skirts catch people at every full hour.

  const lamp = K.part(S => {
    S.add(new THREE.IcosahedronGeometry(4.6, 2), { kind: 8, glow: 3.2, color: 0xffffff });
    ring(8, a => { for (let k = 0; k < 6; k++) { const q = j => { const b = -Math.PI / 2 + Math.PI * j / 6; return new V(Math.cos(a) * Math.cos(b) * 5.1, Math.sin(b) * 5.1, Math.sin(a) * Math.cos(b) * 5.1); }; S.beam(q(k), q(k + 1), .3, .3, { kind: 8, glow: 0, color: 0x3a3b3e }); } });
    S.drum(0, 4.8, 0, 2.4, .8, 2.4, { kind: 8, glow: .1, color: 0x55575a, seg: 12 });
    S.bar(new V(0, 7, 0), new V(0, 460, 0), .22, { kind: 8, glow: .12, color: 0x9a9a70 });
  });
  lamp.material = below; lamp.position.set(X, 0, Z); under.push(lamp);

  // People who drop and jump between ledges. Each has a place round the well, a speed and a start.

  const N = 60, folk = K.copies(S => { S.box(0, 0, 0, .9, 2, .7, { color: 0xffd9b0, glow: .45 }); }, Array.from({ length: N }, () => m4), { moving: true });
  folk.material = below; under.push(folk);
  const who = Array.from({ length: N }, (_, i) => { const a = lerp(GAP, TAU - GAP, rnd()), r = 9 + rnd() * 7.5; return { x: X + Math.cos(PHI + a) * r, z: Z + Math.sin(PHI + a) * r, h: rnd() * 380, v: (i % 3 ? -1 : 1) * (2.4 + rnd() * 2), s: 1 + rnd() * .4 }; });

  for (const m of under) { m.userData.noShadow = true; m.visible = false; m.frustumCulled = false; }

  let open = 0, want = 0;
  const smooth = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
  return {
    // t seconds, dt since the last frame, cam the camera, d its distance from the center.

    update(t, dt, cam, d) {
      if (d < 1300) want = 1; else if (d > 1500) want = 0;
      open = want > open ? Math.min(1, open + dt / 2) : Math.max(0, open - dt / 2);
      cut.a.w = smooth(0, 1, open);
      const u = (t / DAY + .3) % 1, down = Math.min(1, u / SINK), up = Math.max(0, (u - SINK) / (1 - SINK)), y0 = Y + FIRST + 1, y1 = Y + FIRST - STEP * FLOORS + 8;
      const y = u < SINK ? lerp(y0, y1, down) : lerp(y1, y0, smooth(0, 1, up));
      uLamp.value = y;
      uDay.value = smooth(0, .02, u) * (1 - smooth(SINK - .02, SINK, u));
      uEye.value = uDay.value * (.12 + .88 * smooth(150, 10, Y - y));
      const lift = .5 - .5 * Math.cos(u * TAU);
      lid.position.y = Y + lift;
      for (let i = 0; i < 14; i++) {
        const s = 598 - (t * 7 + i * 11) % 520, x = X + WEDGE[0] * s - WEDGE[1] * 2, z = Z + WEDGE[1] * s + WEDGE[0] * 2;
        trays.setMatrixAt(i, m4.compose(v4.set(x, at(x, z) + .95, z), q4, one));
      }
      trays.instanceMatrix.needsUpdate = true;
      const show = cut.a.w > 0;
      for (const m of under) m.visible = show;
      if (!show) return;
      floors.position.y = lift;
      lamp.position.y = y;
      for (let i = 0; i < N; i++) {
        const w = who[i], h = (((w.h + w.v * t) % 385) + 385) % 385;
        folk.setMatrixAt(i, m4.makeTranslation(w.x, Y + FIRST - 388 + h, w.z));
      }
      folk.instanceMatrix.needsUpdate = true;
    },
  };
}
