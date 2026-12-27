// The Plumb. The city council. Shapes, names and text are INVENTED.

export const site = { x: -1434, z: 350, accent: 0xd9a441 };

const ALU = 0xa2a6ab, GOLD = 0xd9a441, ORANGE = 0xd4551a, BOTTLE = 0x1c6b45, SILVER = 0xb8bcc2, WARM = 0xffc27a;

// The hall's radius at height h over its point, in JavaScript and in GLSL.

const HALL = 150, WIDE = 35, BELT = 56;
const girth = h => WIDE * Math.sin(Math.PI * (h / HALL) ** .703) ** (h < BELT ? 1.25 : 1.7);
const GIRTH = `float girth(float h) { h = clamp(h, .01, 149.9); return 35. * pow(max(sin(3.14159 * pow(h / 150., .703)), 1e-4), h < 56. ? 1.25 : 1.7); }`;

// One round of the council's day in seconds: a quake at 0, the car goes down and up, the hall comes to rest, a vote.
// The hall swings with a period of 116 seconds. drift is the white dot's place on the disc.

const ROUND = 232, REACH = 13;
const DRIFT = `vec2 drift(float c) { float e = ${REACH.toFixed(1)} * smoothstep(0., 14., c) * exp(-c / 62.) * (1. - smoothstep(120., 168., c)), a = c * .054165; return e * vec2(sin(a), .55 * sin(a + .9)); }`;

// Keeps thin bars at least a few pixels wide. The attribute aSlim holds a bar's radius, its least width in pixels and
// the distance past which it shrinks away. 0 keeps it at every distance, with lit edges far off if it glows at all. -1
// lets it swing with the hall.

export const slimOf = parts => { const a = new Float32Array(parts.reduce((n, g) => n + g.attributes.position.count, 0) * 3); let i = 0; for (const g of parts) for (let k = g.attributes.position.count; k--; i += 3) if (g.slim) a.set(g.slim, i); return a; };
export function slim(mat, tall, more = '') {
  const was = mat.onBeforeCompile;
  mat.onBeforeCompile = s => {
    was(s);
    s.uniforms.uTall = tall;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aSlim; uniform float uTall;').replace('#include <project_vertex>', `
      if (aSlim.x > 0.) {
        float away = -(modelViewMatrix * vec4(position, 1.)).z, wide = max(aSlim.x, aSlim.y * max(away, 0.) / (projectionMatrix[1][1] * uTall));
        if (aSlim.z > 0.) wide *= 1. - smoothstep(aSlim.z, aSlim.z * 1.25, away);
        transformed += normalize(normal) * (wide - aSlim.x);
        vLook.y *= clamp(aSlim.x / max(wide, .01), .55, 1.);
        if (abs(aSlim.z) < .5 && aLook.y > .12) vLook.y = mix(vLook.y, 1.1, smoothstep(1500., 4500., away));
        ${more}
      }
      #include <project_vertex>`);
  };
  return mat;
}

export default function build(K) {
  const { THREE, V, HUE, P, at, rnd, lerp, ring, TAU } = K, [X, Z] = K.center, Y = at(X, Z), { smoothstep } = THREE.MathUtils;
  K.place({
    name: 'The Plumb', kicker: 'The city council', at: P(X, 300, Z), view: { dist: 1180, az: 24, pol: 93 },
    text: 'The council meets in a hall on a single cable. No vote may begin until the hall hangs still. The company owns the winch.',
  });

  const far = K.near(2200);
  const FX = -1950, FZ = 350, FY = at(FX, FZ);
  const TIP = new V(X, Y + 737, Z), POINT = 630, TOP = 480;

  // ---------- helpers ----------

  // A closed skin turned round a vertical axis. pts are [radius, height] pairs.

  const turned = (S, x, y, z, pts, seg, o) => S.add(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), seg), { ...o, at: [x, y, z] });

  // A ring road that follows the ground, with a curb on each side.

  const road = (cx, cz, r0, r1, n) => {
    const pos = [], q = (r, a) => { const x = cx + r * Math.cos(a), z = cz + r * Math.sin(a); return [x, at(x, z) + .45, z]; }, rows = Math.max(2, Math.round((r1 - r0) / 5));
    ring(n, a => { const b = a + TAU / n; for (let k = 0; k < rows; k++) { const s = lerp(r0, r1, k / rows), e = lerp(r0, r1, (k + 1) / rows); pos.push(...q(s, a), ...q(s, b), ...q(e, b), ...q(s, a), ...q(e, b), ...q(e, a)); } });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    const nn = g.attributes.normal;
    for (let i = 0; i < nn.count; i++) if (nn.getY(i) < 0) nn.setXYZ(i, -nn.getX(i), -nn.getY(i), -nn.getZ(i));
    K.add(g, { color: 0x6a6864, gloss: .3, kind: 2, glow: .13 });
    for (const r of [r0, r1]) ring(n, a => { const b = a + TAU / n, u = new V(...q(r, a)), v = new V(...q(r, b)); u.y -= .5; v.y -= .5; K.beam(u, v, .8, 2, { color: HUE.block, glow: .16 }); });
  };

  // A number of bars on a plate, at p, that faces yaw. One digit, h meters high.

  const SEG = ['1110111', '0010010', '1011101', '1011011', '0111010', '1101011', '1101111', '1010010', '1111111', '1111011'];
  const digit = (S, p, n, h, right, up, o) => {
    const w = h * .5, c = (x, y) => p.clone().addScaledVector(right, x * w).addScaledVector(up, y * h);
    const L = [[0, 1, 1, 1], [0, .5, 0, 1], [1, .5, 1, 1], [0, .5, 1, .5], [0, 0, 0, .5], [1, 0, 1, .5], [0, 0, 1, 0]];
    [...SEG[n]].forEach((on, i) => { if (+on) S.beam(c(L[i][0], L[i][1]), c(L[i][2], L[i][3]), h * .11, h * .11, o); });
  };

  // ---------- the boom ----------

  const FOOT = new V(FX, FY - 12, FZ), HEAD = new V(X - 10, TIP.y, Z), axis = HEAD.clone().sub(FOOT), LONG = axis.length();
  axis.normalize();
  const side = new V(0, 0, 1), out = new V().crossVectors(side, axis).normalize(), BAYS = 26, U0 = .035, U1 = .965;
  const girthOf = u => lerp(4.5, 37, Math.sin(Math.PI * u) ** .85);
  const on = (u, a, r = girthOf(u)) => FOOT.clone().addScaledVector(axis, LONG * u).addScaledVector(side, Math.cos(a) * r).addScaledVector(out, Math.sin(a) * r);
  const U = i => lerp(U0, U1, i / BAYS), A = k => (k + .5) / 6 * TAU;

  // The boom's lattice, the backstays and the cable keep a least width on screen, so they stay whole from far away.

  const wires = [], wire = (a, b, r, px, gone, o) => wires.push(S => { S.bar(a, b, r, { open: true, ...o }); S.parts.at(-1).slim = [r, px, gone]; });

  for (let i = 0; i <= BAYS; i++) {
    const u = U(i), heavy = i % 5 === 3;
    for (let k = 0; k < 6; k++) {
      const a = on(u, A(k)), b = on(u, A(k + 1)), east = Math.max(0, -Math.sin(A(k))), wash = .05 + .2 * east;
      wire(a, b, heavy ? 1.7 : .8, 1, heavy ? 0 : 2000, { color: ALU, gloss: .5, glow: heavy ? .3 : .1 });
      if (i % 2) wire(a, on(u, 0, 3), .55, 1, 1600, { color: ALU, gloss: .4, glow: .05, seg: 4 });
      (heavy ? K : far).add(new THREE.OctahedronGeometry(heavy ? 1.9 : .9, 0), { color: heavy ? HUE.white : WARM, glow: heavy ? 2.4 : 1.5, at: on(u, A(k), girthOf(u) + 2.4) });
      if (i === BAYS) continue;
      const v = U(i + 1), c = on(v, A(k)), d = on(v, A(k + 1));
      wire(a, c, 2.8, 1.7, 0, { color: east ? 0x888b90 : 0x4c4f53, gloss: .12, glow: wash, seg: 8 });
      wire((i + k) % 2 ? a : b, (i + k) % 2 ? d : c, .85, 1, 2200, { color: ALU, gloss: .5, glow: wash * .5 });
      far.bar((i + k) % 2 ? b : a, (i + k) % 2 ? c : d, .4, { color: SILVER, gloss: .4, seg: 4 });

      // Close up every main tube carries a light ladder of two thin tubes and their lacing.

      const w = on(u, A(k) - .07, girthOf(u) * .9), y = on(v, A(k) - .07, girthOf(v) * .9), w2 = on(u, A(k) + .07, girthOf(u) * .9), y2 = on(v, A(k) + .07, girthOf(v) * .9);
      far.bar(w, y, .4, { color: SILVER, seg: 4 }).bar(w2, y2, .4, { color: SILVER, seg: 4 });
      for (let j = 0; j < 3; j++) {
        const m = a.clone().lerp(c, (j + .5) / 3);
        far.bar(w.clone().lerp(y, j / 3), m, .22, { color: SILVER, seg: 3 }).bar(m, w2.clone().lerp(y2, (j + 1) / 3), .22, { color: SILVER, seg: 3 });
      }
    }
  }

  // The lift shaft runs through the middle. Its lit bands are the stops.

  K.bar(on(U0, 0, 0), on(U1, 0, 0), 3, { color: 0x8d9196, gloss: .5, seg: 10, glow: .05 });
  for (let i = 0; i < BAYS * 2; i++) {
    const u = lerp(U0, U1, (i + .5) / BAYS / 2), h = i % 2 ? .0022 : .0042;
    K.bar(on(u - h, 0, 0), on(u + h, 0, 0), 3.35, { color: HUE.amber, glow: i % 2 ? .9 : 1.2, seg: 10, open: true });
  }
  for (let i = 0; i < 150; i++) {
    const u = lerp(.05, .95, i / 150), c = on(u, 0, 0).add(new V(0, 0, i % 2 ? 4.4 : -4.4));
    far.drum(c.x, c.y, c.z, 1.5, 1.5, .35, { seg: 6, color: GOLD });
  }

  // White slats shade the sunward face of the lower half.

  for (let i = 3; i < 13; i++) for (let j = 0; j < 9; j++) {
    const c = on(lerp(U(i), U(i + 1), (j + .5) / 9), -Math.PI / 2, girthOf(U(i + .5)) * .87 + 1.4);
    far.beam(c.clone().add(new V(0, 0, -7)), c.clone().add(new V(0, 0, 7)), 2, .25, { color: HUE.chalk, gloss: .1 });
  }

  // The pins at both ends, and the collars that take the backstays.

  for (const [a, b, r0, r1] of [[U0, .012, 5.4, 3], [U1, .994, 5.4, 3]]) {
    K.bar(on(a, 0, 0), on(b, 0, 0), r0, { r1, color: ALU, gloss: .7, seg: 14, open: false, glow: .05 });
    K.bar(on(a, 0, 0), on(a + (b - a) * .18, 0, 0), 7, { color: GOLD, gloss: .6, seg: 14, open: false, glow: .12 });
  }

  // ---------- the pit under the boom ----------

  K.hole(FX, FZ, 60);
  const pit = [[60.5, 2.3], [58.5, 2.4], [58, -3], [48, -3.3], [47.6, -9], [38, -9.3], [37.6, -15], [28, -15.3], [27.6, -21], [18, -21.3], [17.4, -29], [0, -29.3]];
  turned(K, FX, FY, FZ, pit.reverse(), 48, { color: 0x2b2c30, gloss: .35, kind: 2 });
  turned(K, FX, FY, FZ, [[60, 2.32], [63, 2.2], [72, -4]], 48, { color: HUE.block, kind: 3, gloss: 0 });
  for (const [r, y] of [[58.3, 2.7], [47.8, -2.8], [37.8, -8.8], [27.8, -14.8]]) turned(K, FX, FY, FZ, [[r + .25, y], [r + .25, y + .45], [r - .35, y + .45], [r - .35, y]], 64, { color: r > 58 ? GOLD : WARM, glow: r > 58 ? .5 : 1.1 });
  K.drum(FX, FY - 30, FZ, 15, 11.5, 13, { color: HUE.iron, gloss: .6, seg: 28 });
  turned(K, FX, FY - 17, FZ, [[11.5, 0], [13.5, 0], [13.5, 6.5], [11.2, 6.5]], 28, { color: GOLD, gloss: .6, glow: .1 });
  K.add(new THREE.SphereGeometry(10.8, 28, 18), { color: ALU, gloss: .9, glow: .08, at: FOOT });
  ring(12, a => { K.beam(P(FX + 14 * Math.cos(a), 0, FZ + 14 * Math.sin(a)).setY(FY - 13), new V(FX + 27 * Math.cos(a), FY - 17, FZ + 27 * Math.sin(a)), 1.6, 4, { color: HUE.iron, gloss: .5 }); });
  ring(8, (a, i) => {
    const c = Math.cos(a), s = Math.sin(a);
    K.box(FX + 64 * c, FY + 2, FZ + 64 * s, 1, 7, 1, { color: HUE.iron }).add(new THREE.OctahedronGeometry(1, 1), { color: WARM, glow: 2.2, at: [FX + 63 * c, FY + 9.6, FZ + 63 * s] });
    K.pool(FX + 78 * c, FZ + 78 * s, 40, .8);
    if (i % 2) for (let j = 0; j < 18; j++) far.box(FX + (58 - j * 2.1) * c, FY + 1.6 - j * 1.17, FZ + (58 - j * 2.1) * s, 2.2, .5, 5, { yaw: a, color: HUE.block });
  });
  road(FX, FZ, 74, 86, 56);

  // ---------- the head ----------

  const head = HEAD;
  for (const w of [-3.6, 3.6]) {
    K.beam(on(.985, 0, 0).add(new V(0, 0, w)), head.clone().add(new V(1.5, 1, w)), 1.4, 8, { color: ALU, gloss: .6, glow: .06 });
  }
  K.add(new THREE.CylinderGeometry(10, 10, 2.4, 36).rotateX(Math.PI / 2), { color: SILVER, gloss: .8, glow: .06, at: head });
  K.add(new THREE.TorusGeometry(10, 1.1, 6, 36), { color: GOLD, gloss: .6, glow: .3, at: head });
  ring(8, a => K.bar(head.clone().add(new V(Math.cos(a) * 2, Math.sin(a) * 2, 1.7)), head.clone().add(new V(Math.cos(a) * 9, Math.sin(a) * 9, 1.7)), .5, { color: HUE.iron, seg: 5 }));

  // A round lookout and the winch house sit just under the head.

  const nest = on(.945, 0, 0);
  for (const [r, y, h, o] of [[17, -1, 1.4, { color: ALU, glow: .08 }], [15.6, .5, 4, { color: HUE.amber, glow: 1 }], [17.4, 4.6, 1.2, { color: GOLD, glow: .16 }], [9, 5.9, 5, { color: 0x7d8186, win: 1.2 }], [10, 11, .8, { color: ALU }]]) K.drum(nest.x, nest.y + y, nest.z, r, r, h, { seg: 28, gloss: .5, ...o });
  ring(28, a => K.box(nest.x + 15.7 * Math.cos(a), nest.y + .3, nest.z + 15.7 * Math.sin(a), .5, 4.4, .5, { color: HUE.iron, yaw: a }));
  ring(7, a => K.bar(new V(nest.x + 15 * Math.cos(a), nest.y - .8, nest.z + 15 * Math.sin(a)), nest.clone().add(new V(-9 + 3 * Math.cos(a), -15, 3 * Math.sin(a))), .6, { color: ALU, glow: .05 }));

  // The cable's load lamp, six meters across, in its cage on the mast.

  const lamp = new V(X - 10, TIP.y + 27, Z);
  K.bar(head.clone().add(new V(0, 9, 0)), lamp.clone().add(new V(0, -4, 0)), 1.3, { r1: .8, color: ALU, glow: .06, open: false, seg: 8 });
  K.add(new THREE.IcosahedronGeometry(3, 2), { kind: 1, glow: 3, at: lamp });
  ring(6, a => { const c = Math.cos(a) * 4.2, s = Math.sin(a) * 4.2; K.bar(lamp.clone().add(new V(c * .3, -4.6, s * .3)), lamp.clone().add(new V(c, 0, s)), .28, { color: HUE.iron }).bar(lamp.clone().add(new V(c, 0, s)), lamp.clone().add(new V(c * .2, 5, s * .2)), .28, { color: HUE.iron }); });
  K.bar(lamp.clone().add(new V(0, 4.6, 0)), lamp.clone().add(new V(0, 24, 0)), .5, { r1: .15, color: ALU, glow: .1 });

  // ---------- nine backstays ----------

  const drums = [], UPY = new V(0, 1, 0);
  for (let i = 0; i < 9; i++) {
    const k = i - 4, phi = Math.PI + k * .19, r = 350 + (i % 2 ? 95 : 0) + Math.abs(k) * 6, x = FX + r * Math.cos(phi), z = FZ + r * Math.sin(phi);
    const u = .935 - Math.abs(k) * .062, node = on(u, Math.PI / 2 - Math.sign(k) * .5, girthOf(u) + .4), sock = K.anchor(x, z, node, 2.1, { gloss: .35 });
    for (let j = 0; j < 5; j++) wire(sock.clone().lerp(node, j / 5), sock.clone().lerp(node, (j + 1) / 5), 1.4, .8, 0, { color: 0x6f6e58, gloss: .2, glow: .1 });
    K.bar(node, sock.clone().lerp(node, .955), 2.6, { color: GOLD, gloss: .6, glow: .15, seg: 8 });
    K.bar(sock, sock.clone().lerp(node, .018), 2.4, { r1: 1.3, color: HUE.iron, gloss: .6, seg: 8 });
    K.bar(on(u, 0, 0), node, 1.5, { color: ALU, glow: .06 });
    for (let j = 1; j < 13; j++) far.add(new THREE.OctahedronGeometry(1.15, 0), { kind: 1, glow: 2, at: sock.clone().lerp(node, j / 13).add(new V(0, 2, 0)) });

    // The block's yard: a winch, its cabin, the block's number and a lamp.

    const dir = new V(node.x - x, 0, node.z - z).normalize(), cross = new V(-dir.z, 0, dir.x), yaw = Math.atan2(cross.z, cross.x);
    const w = new V(x, 0, z).addScaledVector(cross, 23), wy = at(w.x, w.z);
    drums.push({ p: new V(w.x, wy + 6.2, w.z), q: new THREE.Quaternion().setFromAxisAngle(UPY, -yaw), i });
    for (const e of [-1, 1]) K.box(w.x + cross.x * 5.4 * e, wy - 2, w.z + cross.z * 5.4 * e, 1.4, 11, 7, { color: HUE.basalt, yaw });
    K.box(w.x - dir.x * 11, wy - 1.5, w.z - dir.z * 11, 9, 7.5, 6, { color: HUE.foil, win: 1.3, yaw, kind: 2 });
    K.bar(new V(w.x, wy + 9, w.z), sock.clone().addScaledVector(cross, 6), .35, { color: HUE.tie });
    const m = w.clone().addScaledVector(dir, 13), my = at(m.x, m.z);
    K.bar(new V(m.x, my - 1, m.z), new V(m.x, my + 12, m.z), .35, { color: HUE.iron }).add(new THREE.OctahedronGeometry(1, 0), { color: WARM, glow: 2.6, at: [m.x, my + 12.6, m.z] });
    K.pool(m.x, m.z, 44, .45);
    const n = new V(x, at(x, z) + 6, z).addScaledVector(cross, 13.1).addScaledVector(dir, -9);
    digit(far, n, i + 1, 6, dir.clone().negate(), UPY, { color: GOLD, glow: .8 });
  }

  // The company's winch house takes the hoist line that runs from the head down the back of the boom.

  {
    const wx = FX - 112, wy = at(wx, FZ), top = new V(wx + 2, wy + 20, FZ);
    drums.push({ p: new V(wx, wy + 11, FZ), q: new THREE.Quaternion().setFromAxisAngle(UPY, -Math.PI / 2), i: 9, k: 2 });
    for (const w of [-2.6, 2.6]) K.bar(top.clone().add(new V(0, 0, w)), HEAD.clone().add(new V(-9, 4, w * .5)), .5, { color: 0x8d8d70, gloss: .4, glow: .16 });
    for (const e of [-1, 1]) {
      K.beam(new V(wx - 13, wy - 2, FZ + e * 11.4), new V(wx, wy + 13, FZ + e * 11.4), 2.4, 3, { color: HUE.iron, gloss: .5, glow: .05 }).beam(new V(wx + 13, wy - 2, FZ + e * 11.4), new V(wx, wy + 13, FZ + e * 11.4), 2.2, 2.8, { color: HUE.iron, gloss: .5, glow: .05 });
      K.box(wx, wy - 2, FZ + e * 17.5, 34, 13, 8, { color: HUE.foil, win: 1.2, kind: 2 }).box(wx, wy + 11.15, FZ + e * 17.5, 35, 1, 9, { color: GOLD, glow: .25 });
    }
    K.box(wx - 24, wy - 2, FZ, 15, 21, 44, { color: 0x6d7074, win: 1.3, kind: 2 }).box(wx - 24, wy + 19.2, FZ, 16.4, 1.2, 45.4, { color: ALU, glow: .06 }).box(wx - 24, wy + 20.6, FZ - 9, 9, 6, 14, { color: HUE.foil, win: 1.5 });
    for (let j = 0; j < 5; j++) K.fin(wx - 24, wy + 21.2, FZ + 3 + j * 4, 13, 5);
    K.pool(wx + 20, FZ, 60, .7);
  }

  // Bolster halls for the riggers and two derricks stand round the pit.

  for (const a of [.62, .95, 1.28, 1.61, 1.94]) for (const e of [-1, 1]) {
    const x = FX + 110 * Math.cos(a * e), z = FZ + 110 * Math.sin(a * e);
    K.hall(x, z, 36, a * e + Math.PI / 2);
    K.pool(FX + 88 * Math.cos(a * e), FZ + 88 * Math.sin(a * e), 26, .6);
  }
  for (const [x, z, a] of [[FX - 60, FZ + 98, .5], [FX - 60, FZ - 98, -.7]]) {
    const y = at(x, z), m = new V(x, y + 46, z), j = new V(x + 36 * Math.cos(a), y + 34, z + 36 * Math.sin(a)), heel = new V(x, y + 8, z);
    K.bar(new V(x, y - 2, z), m, .9, { r1: .5, color: ALU, glow: .06, seg: 6 }).spindle(heel, j, .9, { color: GOLD, glow: .1, seg: 6 }).bar(m, j, .16, { color: HUE.tie, glow: .1 });
    K.bar(j, j.clone().setY(y + 12), .14, { color: HUE.tie, glow: .1 }).box(j.x, y + 8, j.z, 6, 4, 3, { color: HUE.foil, kind: 2 });
    K.lampBulb(m, .8);
    ring(3, b => K.tie(m, x + 24 * Math.cos(b), z + 24 * Math.sin(b), .14, .3), a + Math.PI / 3);
  }
  const spool = K.copies(S => {
    const roll = g => g.rotateZ(Math.PI / 2);
    S.add(roll(new THREE.CylinderGeometry(4.2, 4.2, 9, 20)), { color: HUE.iron, gloss: .7 });
    for (let j = -3; j <= 3; j++) S.add(roll(new THREE.CylinderGeometry(4.55, 4.55, .62, 18, 1, true)), { color: 0x8a8a66, gloss: .5, at: [j * 1.15, 0, 0] });
    for (const e of [-1, 1]) { S.add(roll(new THREE.CylinderGeometry(5.6, 5.6, .5, 20)), { color: GOLD, gloss: .5, glow: .1, at: [e * 4.45, 0, 0] }); for (let j = 0; j < 6; j++) S.add(new THREE.BoxGeometry(.4, 3.4, .9).translate(e * 4.75, 3.2, 0).rotateX(j / 6 * TAU), { color: HUE.basalt }); S.add(roll(new THREE.CylinderGeometry(1.5, 1.5, .5, 12)), { color: HUE.iron, gloss: .7, at: [e * 4.85, 0, 0] }); }
  }, drums.map(d => (d.s = new V(1, 1, 1).multiplyScalar(d.k ?? 1), new THREE.Matrix4().compose(d.p, d.q, d.s))), { moving: true });

  // ---------- the hall ----------

  // Everything that hangs turns round the sheave. Heights count from the hall's point.

  const hang = new THREE.Group(), h0 = -POINT;
  hang.position.copy(TIP);
  K.group.add(hang);
  const body = K.part(S => {
    const lathe = (pts, seg, o) => turned(S, 0, h0, 0, pts, seg, o), skin = (a, b, n, off = 0) => Array.from({ length: n + 1 }, (_, i) => { const h = lerp(a, b, i / n); return [Math.max(.6, girth(h) + off), h]; });
    for (let i = 1; i < 14; i++) S.add(new THREE.OctahedronGeometry(.8, 0), { color: WARM, glow: 2.2, at: [0, -TOP * i / 14, 0] });

    // The point with its lamp, and the sleeve where the car docks.

    lathe([[.7, .4], ...skin(2, 12, 8)], 28, { color: ALU, gloss: .8, glow: .1 });
    S.add(new THREE.IcosahedronGeometry(1.1, 1), { color: 0xffffff, glow: 5, at: [0, h0, 0] });
    for (const h of [4, 7, 10]) lathe([[girth(h) + .1, h - .3], [girth(h) + .7, h], [girth(h) + .1, h + .3]], 28, { color: GOLD, glow: .5 });
    lathe([[girth(128) + .4, 128], [4.6, 132], [3.2, 142], [3.2, 151], [1.2, 154], [.4, 160]], 20, { color: ALU, gloss: .7, glow: .1 });
    for (const h of [134, 139, 144, 149]) lathe([[4, h], [4, h + 1.2]], 20, { color: HUE.amber, glow: 1.5 });

    // Floor edges. Every third one carries two rows of glass beads, which the glass below draws.

    for (let f = 0; f <= 12; f++) { const h = 41 + f * 7, r = girth(h); lathe([[r - .5, h - .5], [r + 1.1, h - .4], [r + 1.1, h + .4], [r - .5, h + .5]], 48, { color: f % 3 ? ALU : GOLD, gloss: .6, glow: .12 }); }
    for (const h of [41, 62, 83, 104]) { const r = girth(h + 3.2); lathe([[r - .3, h + 3], [r + .55, h + 3.05], [r + .55, h + 3.3], [r - .3, h + 3.35]], 36, { color: GOLD, gloss: .6, glow: .12 }); }

    // Gold fins stand off the glass from point to sleeve.

    ring(24, a => {
      const c = Math.cos(a), s = Math.sin(a), n = 18, pos = [], e = .22;
      const deep = h => .5 + 2.9 * Math.sin(Math.PI * Math.min(1, h / 132)) ** .7;
      const q = (h, o, w) => { const r = girth(h) + o; return [r * c - w * s, h0 + h, r * s + w * c]; };
      for (let i = 0; i < n; i++) {
        const u = lerp(12, 128, i / n), v = lerp(12, 128, (i + 1) / n);
        for (const w of [-e, e]) { const A1 = q(u, .3, w), B1 = q(u, deep(u), w), C1 = q(v, deep(v), w), D1 = q(v, .3, w); pos.push(...A1, ...B1, ...C1, ...A1, ...C1, ...D1); }
        const B2 = q(u, deep(u), -e), B3 = q(u, deep(u), e), C2 = q(v, deep(v), -e), C3 = q(v, deep(v), e);
        pos.push(...B2, ...B3, ...C3, ...B2, ...C3, ...C2);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      S.add(g, { color: 0x7a5418, gloss: .55, glow: .3 });
    }, .04);

    // The ring balcony at the widest point.

    lathe([[35, BELT - 1.6], [43, BELT - .5], [44, BELT - .3], [44, BELT + .5], [35, BELT + .5]], 72, { color: ALU, gloss: .5, glow: .1 });
    lathe([[44.1, BELT - .2], [44.5, BELT - .2], [44.5, BELT + .35], [44.1, BELT + .35]], 72, { color: GOLD, glow: .9 });
    lathe([[43.7, BELT + 1.7], [43.9, BELT + 1.7], [43.9, BELT + 1.95], [43.7, BELT + 1.95]], 72, { color: SILVER, glow: .3 });
    ring(48, a => { const c = Math.cos(a), s = Math.sin(a); S.box(43.8 * c, h0 + BELT + .4, 43.8 * s, .16, 1.4, .16, { color: SILVER, glow: .2 }).bar(new V(35 * c, h0 + BELT - 7, 35 * s), new V(42.6 * c, h0 + BELT - .9, 42.6 * s), .3, { color: GOLD, glow: .2, seg: 4 }); });
    ring(24, a => S.add(new THREE.OctahedronGeometry(.55, 0), { color: WARM, glow: 2.6, at: [40 * Math.cos(a), h0 + BELT - 1.7, 40 * Math.sin(a)] }), .1);

    for (let i = 0; i < 46; i++) { const a = rnd() * TAU, w = 38 + rnd() * 5; S.box(w * Math.cos(a), h0 + BELT + .6, w * Math.sin(a), .5, 1.7, .6, { yaw: a, color: [0x9a9a96, 0x5a3a30, 0x35506a, 0xc9b48a][i % 4], glow: .3 }); }

    // The council chamber: a lit bowl of seats behind clear glass, over a floor of glass.

    const tiers = [[0, 14.4], [13.6, 14.4]];
    for (let i = 0; i < 7; i++) tiers.push([13.6 + i * 1.55, 14.4 + i * 1.5 + 1.5], [13.6 + (i + 1) * 1.55, 14.4 + i * 1.5 + 1.5]);
    lathe(tiers, 48, { color: 0x6b4526, glow: .32 });
    lathe([[0, 14.75], [12.6, 14.75]], 48, { color: 0xffeccb, glow: 1.15 });
    for (let i = 1; i <= 7; i++) lathe([[13.5 + i * 1.55, 14.4 + i * 1.5 + .2], [13.5 + i * 1.55, 14.4 + i * 1.5 + .5]], 48, { color: HUE.amber, glow: .7 });
    lathe([[24.6, 26], [25.2, 28.2]], 48, { color: GOLD, glow: .5 });
    lathe([[0, 39.6], [30, 39.6]], 48, { color: 0x4a3826, glow: .3 });
    for (const r of [8, 15, 22, 28]) lathe([[r - .4, 39.1], [r + .4, 39.1]], 48, { color: WARM, glow: 1.1 });
    S.bar(new V(0, h0 + 30, 0), new V(0, h0 + 40, 0), .5, { color: GOLD, glow: .6, seg: 8, r1: 3 });
    lathe([[4.2, 16.2], [6.4, 16.2]], 32, { color: 0xffd79a, glow: 1.5 });
    lathe([[6.4, 16.2], [6.3, 14.9]], 32, { color: 0x2a1c12, glow: .3 });
    ring(13, a => S.box(7.6 * Math.cos(a), h0 + 14.9, 7.6 * Math.sin(a), .8, 1.9, .9, { yaw: a, color: 0x2a3140, glow: .3 }));
    for (let i = 0; i < 6; i++) ring(26 + i * 4, a => { if (rnd() < .72) S.box((14.4 + i * 1.55) * Math.cos(a), h0 + 15.95 + i * 1.5, (14.4 + i * 1.55) * Math.sin(a), .5, 1.2, .6, { yaw: a, color: [0x33405a, 0x5a2f2a, 0x2f4a3c, 0x6a5a40][rnd() * 4 | 0], glow: .35 }); }, i * .1);
    ring(24, a => { for (let j = 0; j < 7; j++) { const u = 12 + j * 4, v = u + 4, c = Math.cos(a), s = Math.sin(a); S.bar(new V((girth(u) + .15) * c, h0 + u, (girth(u) + .15) * s), new V((girth(v) + .15) * c, h0 + v, (girth(v) + .15) * s), .22, { color: ALU, glow: .2, seg: 4 }); } }, .04 + TAU / 48);
    for (const h of [20, 27, 34]) lathe([[girth(h) - .1, h - .14], [girth(h) + .3, h - .14], [girth(h) + .3, h + .14], [girth(h) - .1, h + .14]], 48, { color: ALU, glow: .2 });
  });
  hang.add(body);

  const uSwing = { value: new THREE.Vector2() }, uRound = { value: 0 }, uVote = { value: 0 };

  // The one cable, and the mesh of everything thin.

  for (let j = 0; j < 12; j++) wire(new V(X, TIP.y - TOP * (j + 1) / 12, Z), new V(X, TIP.y - TOP * j / 12, Z), .3, 2.2, -1, { color: 0x9a968d, glow: .5 });
  const uTall = { value: 800 }, size = new THREE.Vector2(), wireMat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide });
  wireMat.userData.uniforms = { uSwing };
  slim(K.lit(wireMat, { look: true, key: 'plumb wires' }), uTall, `if (aSlim.z < 0.) transformed.xz += uSwing * (${TIP.y.toFixed(2)} - position.y) / ${POINT.toFixed(1)};`);
  const litWire = wireMat.onBeforeCompile;
  wireMat.onBeforeCompile = s => { litWire(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec2 uSwing;'); };
  let thin = null;
  const net = K.part(S => { for (const w of wires) w(S); thin = slimOf(S.parts); });
  net.geometry.setAttribute('aSlim', new THREE.BufferAttribute(thin, 3));
  net.material = wireMat;
  net.userData.noShadow = false;
  net.onBeforeRender = r => { uTall.value = r.getDrawingBufferSize(size).y; };

  // Twelve floors of glass. The lit rooms follow the hall as it swings.

  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0a1211, roughness: .13, metalness: 0 });
  glassMat.userData.uniforms = { uSwing };
  K.lit(glassMat, {
    key: 'plumb hall', head: `uniform vec2 uSwing; uniform vec3 uSun; ${GIRTH}`,
    emit: `
      vec2 q = vWP.xz - vec2(${X.toFixed(1)}, ${Z.toFixed(1)}) - uSwing * (${TIP.y.toFixed(2)} - vWP.y) / ${POINT.toFixed(1)};
      float h = vWP.y - ${(TIP.y - POINT).toFixed(2)}, rad = max(length(q), 2.), a = atan(q.y, q.x) / 6.28318, fl = (h - 41.) / 7., low = fract(fl / 3.) * 21.;
      float pf = clamp(fwidth(h) / 7., .001, 1.), pa = (length(vec2(dFdx(q.x), dFdy(q.x))) + length(vec2(dFdx(q.y), dFdy(q.y)))) * 48. / (6.28318 * rad);
      vec3 d = normalize(vWP - cameraPosition), nr = vec3(q.x / rad, 0., q.y / rad), along = vec3(-nr.z, 0., nr.x), up = normalize(vec3(0., 1., 0.) + nr * (girth(h + .5) - girth(h - .5))), N = normalize(nr - up * dot(nr, up));

      // Each room is a box behind the glass: a back wall with a door, side walls, a floor, and a ceiling with lamps.

      vec2 id = floor(vec2(a * 16., fl)), f = fract(vec2(a * 16., fl));
      float W = 6.28318 * rad / 16., x0 = f.x * W, y0 = f.y * 7., dn = max(-dot(d, nr), .1), dt = dot(d, along);
      float tx = (dt > 0. ? W - x0 : x0) / max(abs(dt), .001), ty = (d.y > 0. ? 7. - y0 : y0) / max(abs(d.y), .001), tz = 8. / dn, far = min(tx, min(ty, tz)), deep = far * dn / 8., x = x0 + dt * far, y = y0 + d.y * far;
      float one = cell(id), two = cell(id + 41.), lit_ = mix(.06, .55 + .6 * two, step(.24, one));
      vec3 tint = mix(vec3(1., .58, .27), vec3(1., .82, .6), two), c;
      if (far == tz) c = tint * (.55 + .5 * smoothstep(0., 6., y)) * (1. - .7 * step(abs(x - W * (.3 + .4 * one)), 1.) * step(y, 3.2)) * (1. - .5 * step(y, 1.3)) * (.8 + .3 * cell(vec2(floor(x / 1.6), id.y)));
      else if (far == ty && d.y > 0.) c = tint * (.3 + 1.9 * smoothstep(.16, .1, abs(fract(x / 4.) - .5)) * smoothstep(.12, .2, deep) * smoothstep(.8, .7, deep));
      else if (far == ty) c = vec3(.17, .085, .04) * (1.3 - deep);
      else c = tint * vec3(.42, .34, .28) * (1.2 - .6 * deep);
      c = mix(c * lit_, tint * .5 * lit_, smoothstep(.12, .4, pf));
      float bar_ = min(abs(fract(a * 48.) - .5), .5), sill = min(f.y, 1. - f.y) * 7.;
      c *= mix(smoothstep(.46 + .5 * pa, .46 - .5 * pa, bar_), .9, smoothstep(.3, 1., pa)) * mix(smoothstep(.3, .5, sill), .85, smoothstep(.1, .4, pf));

      // The glass mirrors the bright plain below the horizon and the black sky above it, most at a low angle.

      vec3 R = reflect(d, N);
      float F = .03 + .55 * pow(clamp(1. + dot(d, N), 0., 1.), 5.);
      c = mix(c, vec3(.3, .28, .25) * smoothstep(.02, -.03, R.y) * (.6 + .4 * smoothstep(-.4, 0., R.y)), F);

      // Two rows of round beads sit over every third floor.

      if (low > .6 && low < 3. && h < 110.) {
        float n = floor(6.28318 * girth(h - low + 1.8) / 1.2), row = floor((low - .6) / 1.2), s = a * n + row * .5;
        vec2 p = vec2(fract(s) - .5, fract((low - .6) / 1.2) - .5) * 2.04;
        float k = dot(p, p), fine = 1. - smoothstep(.35, 1., fwidth(h));
        vec3 glass = row < .5 ? vec3(.85, .2, .03) : vec3(.05, .4, .2), Nb = normalize(along * p.x + up * p.y + N * sqrt(max(1. - k, 0.)));
        vec3 ball = glass * (.1 + .5 * max(dot(Nb, uSun), 0.) + .28 * max(-Nb.y, 0.)) + vec3(1., .92, .8) * 1.2 * pow(max(dot(reflect(d, Nb), uSun), 0.), 40.) + vec3(.5) * pow(max(dot(reflect(d, Nb), normalize(vec3(.3, .75, .6))), 0.), 50.);
        c = mix(glass * .22, k < 1. ? ball : vec3(.03, .02, .01), fine);
      }
      totalEmissiveRadiance += c;`,
  });
  const litGlass = glassMat.onBeforeCompile;
  glassMat.onBeforeCompile = s => { litGlass(s); s.fragmentShader = s.fragmentShader.replace('directLight.color *= sunlit', 'directLight.color *= .2 * sunlit'); };
  const skinPts = Array.from({ length: 35 }, (_, i) => { const h = lerp(40, 129, i / 34); return new THREE.Vector2(girth(h), h - POINT); });
  const skin = new THREE.Mesh(new THREE.LatheGeometry(skinPts, 72), glassMat);
  skin.userData.noShadow = true;
  hang.add(skin);

  // A plain core inside the hall throws its shadow west over the plain.

  turned(K, X, TIP.y - POINT, Z, Array.from({ length: 12 }, (_, i) => { const h = lerp(46, 108, i / 11); return [Math.max(1, girth(h) - 11), h]; }), 16, { color: HUE.basalt });

  const clear = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 vN, vE; void main() { vec4 w = modelMatrix * vec4(position, 1.); vN = mat3(modelMatrix) * normal; vE = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: 'varying vec3 vN, vE; void main() { float f = 1. - abs(dot(normalize(vN), normalize(vE))); gl_FragColor = vec4(mix(vec3(.012, .02, .02), vec3(.15, .18, .2), f * f * f), 1.); }',
  });
  const pane = (pts, seg) => { const m = new THREE.Mesh(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), seg), clear); m.userData.noShadow = true; m.renderOrder = 5; return m; };
  hang.add(pane(Array.from({ length: 13 }, (_, i) => { const h = lerp(12, 40, i / 12); return [girth(h), h - POINT]; }), 48));

  // The glass car on the cable.

  const car = K.part(S => {
    for (const [r, y, h, o] of [[2.2, 0, .8, { color: GOLD, glow: .3 }], [2.9, .8, 1, { color: ALU, glow: .1 }], [2.7, 1.9, 5.4, { color: HUE.amber, glow: 1.2 }], [2.95, 7.4, .9, { color: ALU, glow: .1 }], [1.4, 8.3, 2.4, { color: GOLD, glow: .3 }]]) S.drum(0, y, 0, r, r, h, { seg: 16, ...o });
    ring(8, a => S.box(2.85 * Math.cos(a), 1.7, 2.85 * Math.sin(a), .2, 5.8, .2, { color: HUE.iron, yaw: a }));
    S.add(new THREE.OctahedronGeometry(.7, 0), { color: 0xffffff, glow: 3, at: [0, 11.4, 0] });
  });
  hang.add(car);

  // ---------- the disc and the gallery ----------

  const D = Y - 7;
  K.hole(X, Z, 152);
  const black = new THREE.MeshStandardMaterial({ color: 0x060607, roughness: .22, metalness: .1 });
  black.userData.uniforms = { uSwing, uRound, uVote };
  K.lit(black, {
    key: 'plumb disc', head: `uniform vec2 uSwing; uniform float uRound, uVote; ${GIRTH} ${DRIFT}
      float line(float d, float w) { float px = clamp(fwidth(d), .01, 4.); return smoothstep(px, 0., abs(d) - w) * min(1., w * 2.2 / px + .08); }
      float seg(vec2 p, vec2 a, vec2 b) { vec2 e = b - a; return length(p - a - e * clamp(dot(p - a, e) / max(dot(e, e), 1e-5), 0., 1.)); }`,
    emit: `
      vec2 p = vWP.xz - vec2(${X.toFixed(1)}, ${Z.toFixed(1)});
      float r = length(p), px = max(length(vec2(dFdx(p.x), dFdy(p.x))) + length(vec2(dFdx(p.y), dFdy(p.y))), .02), silver = 0.;
      for (int i = 1; i < 6; i++) silver += line(r - float(i) * 19., i == 5 ? .5 : .22) * (i == 5 ? 1.4 : .8);
      float a = atan(p.y, p.x) / 6.28318, tick = abs(fract(a * 72.) - .5) / 72. * 6.28318 * r;
      silver += step(97., r) * step(r, fract(floor(a * 72. + .5) / 6. + .01) < .1 ? 104. : 100.) * line(6.28318 * r / 144. - tick, .16);
      silver += line(min(abs(p.x), abs(p.y)), .1) * step(8., r) * step(r, 95.) * .4;

      // Each loop is the path the dot drew in one great quake of the past.

      for (int i = 0; i < 6; i++) {
        float n = float(i), t = n * 1.13 + .4; vec2 q = mat2(cos(t), -sin(t), sin(t), cos(t)) * (p - 2.5 * vec2(sin(n * 4.), cos(n * 7.)));
        vec2 s = vec2(17. + n * 10.5, 9. + n * 8.); float k = length(q / s), g = length(q / (s * s)) / max(k, 1e-3);
        silver += line((k - 1.) / max(g, 1e-3), i == 4 ? .2 : .1) * (i == 4 ? 1. : .55);
      }
      vec3 e = vec3(.62, .66, .72) * silver * .34;

      // The dot, and the path it drew in the last half minute.

      float trail = 0.; vec2 was = drift(uRound);
      for (int i = 1; i < 13; i++) { float c = uRound - float(i) * 2.6; if (c < 0.) break; vec2 now = drift(c); trail = max(trail, line(seg(p, was, now), .28) * (1. - float(i) / 13.)); was = now; }
      float d = length(p - drift(uRound));
      e += vec3(1., .95, .86) * (trail * .8 + 3.4 * smoothstep(1.7 + px, 1.7, d) + .5 * exp(-d * .22) + .06 * exp(-d * .05));
      e += vec3(1., .97, .92) * uVote * (1.5 * line(r - 106.5, 1.1) + .1 * exp(-abs(r - 106.5) * .3));

      // The polished stone mirrors the hall above it.

      vec3 look = normalize(vWP - cameraPosition), R = vec3(look.x, abs(look.y), look.z);
      float s = -dot(p - uSwing, R.xz) / max(dot(R.xz, R.xz), 1e-5), h = vWP.y + R.y * s - ${(TIP.y - POINT).toFixed(2)}, w = length(p - uSwing + R.xz * s), sh = .13 + .8 * pow(max(1. - R.y, 0.), 4.);
      if (s > 0. && h > 0. && h < 150.) {
        float in_ = smoothstep(0., 2. + px, girth(h) - w), fl = fract((h - 41.) / 7.);
        vec3 c = h < 12. ? vec3(.3) : h < 40. ? vec3(1., .68, .36) * .8 : vec3(1., .66, .36) * .55 * smoothstep(.05, .2, fl) * smoothstep(1., .85, fl);
        e += c * in_ * sh * 1.6;
        e += vec3(1., .75, .3) * sh * smoothstep(1.6, .4, abs(h - 56.)) * smoothstep(0., 2., 44. - w);
      }
      totalEmissiveRadiance += e;`,
  });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(111, 96).rotateX(-Math.PI / 2).translate(X, D, Z), black);
  K.group.add(disc);

  // Steps for the public rise from the disc's edge under a glass roof. The wall behind them is half in the ground.

  const steps = [[110, -9], [110, -5.6], [112, -5.6], [112, -6.4]];
  for (let i = 0; i < 9; i++) steps.push([115 + i * 3.4, -6.4 + i * 1.05], [115 + i * 3.4, -5.35 + i * 1.05]);
  steps.push([149, 3.05]);
  turned(K, X, Y, Z, steps, 96, { color: 0x8a6a48, glow: .16 });
  for (let i = 0; i < 9; i += 1) turned(K, X, Y, Z, [[114.8 + i * 3.4, -5.95 + i * 1.05], [114.8 + i * 3.4, -5.6 + i * 1.05]], 96, { color: HUE.amber, glow: i % 2 ? .8 : 1.2 });
  turned(K, X, Y, Z, [[149, 2], [149, 9.4], [151.5, 10.4], [154.5, 9.6], [155, 6.5], [175, -7]], 96, { color: HUE.block, kind: 3, gloss: 0 });
  turned(K, X, Y, Z, [[148.7, 3.3], [148.7, 6.6]], 96, { color: WARM, glow: .55 });
  turned(K, X, Y, Z, [[151.6, 10.7], [151.6, 11.2], [152.6, 11.2], [152.6, 10.7]], 96, { color: GOLD, glow: .8 });
  turned(K, X, Y, Z, [[109.2, -6.6], [109.2, -5.2], [110.4, -5.2], [110.4, -5.7]], 96, { color: SILVER, gloss: .7, glow: .25 });
  const roof = Array.from({ length: 9 }, (_, i) => { const a = i / 8 * Math.PI / 2; return [lerp(149.5, 111.6, 1 - Math.sin(a)) , -5.3 + 15.4 * Math.sin(a) ** .55]; });
  const cover = pane(roof, 96);
  cover.position.set(X, Y, Z);
  K.group.add(cover);
  ring(72, (a, i) => { const c = Math.cos(a), s = Math.sin(a), q = ([r, h]) => new V(X + (r + .1) * c, Y + h + .25, Z + (r + .1) * s); for (let j = 0; j < 8; j++) (i % 2 ? far : K).bar(q(roof[j]), q(roof[j + 1]), i % 6 ? .2 : .5, { color: i % 6 ? SILVER : ALU, glow: .1, seg: 4 }); });
  for (const j of [3, 5]) ring(72, a => { const b = a + TAU / 72, [r, h] = roof[j]; K.bar(new V(X + r * Math.cos(a), Y + h + .3, Z + r * Math.sin(a)), new V(X + r * Math.cos(b), Y + h + .3, Z + r * Math.sin(b)), .18, { color: SILVER, glow: .1, seg: 4 }); });

  // The public on the street and on the steps.

  for (let i = 0; i < 110; i++) { const a = (rnd() * 8 | 0) / 8 * TAU + TAU / 16 + (rnd() - .5) * (rnd() < .6 ? .12 : .7), r = 179 + rnd() * 10, x = X + r * Math.cos(a), z = Z + r * Math.sin(a); far.box(x, at(x, z) + .4, z, .55, 1.7, .6, { yaw: a, color: [HUE.chalk, 0xb06a3a, 0x7a94a8][i % 3], glow: .3 }); }

  for (let i = 0; i < 260; i++) { const j = rnd() * 9 | 0, a = rnd() * TAU, r = 116.4 + j * 3.4 + rnd(); far.box(X + r * Math.cos(a), Y - 5.3 + j * 1.05, Z + r * Math.sin(a), .5, 1.65, .7, { yaw: a, color: [0x9a9a96, 0x5a3a30, 0x35506a, 0xc9b48a][i % 4], glow: .25 }); }

  // Outside, ribs hold the bank and a lit walk runs behind narrow windows under the rim.

  ring(96, (a, i) => {
    const c = Math.cos(a), s = Math.sin(a), b = a + TAU / 192, k = rnd();
    K.beam(new V(X + 154 * c, Y + 8, Z + 154 * s), new V(X + 174.5 * c, Y - 5.6, Z + 174.5 * s), i % 4 ? .7 : 1.5, i % 4 ? 1.2 : 2.6, { color: i % 4 ? HUE.iron : ALU, gloss: .4, glow: i % 4 ? .05 : .12 });
    K.box(X + 154.95 * Math.cos(b), Y + 7, Z + 154.95 * Math.sin(b), .5, 1.5, 7.4, { yaw: b, color: k > .85 ? 0xcfe0ff : HUE.amber, glow: .45 + .75 * k });
    if (i % 2) K.box(X + 176.2 * c, at(X + 176.2 * c, Z + 176.2 * s) - .5, Z + 176.2 * s, .8, 1.9, 5, { yaw: a, color: HUE.basalt }).box(X + 176.75 * c, at(X + 176.2 * c, Z + 176.2 * s) + .7, Z + 176.75 * s, .12, .3, 4.4, { yaw: a, color: GOLD, glow: 1.1 });
  });

  // ---------- the street round the gallery ----------

  road(X, Z, 178, 190, 96);
  ring(8, (a, i) => {
    const b = a + TAU / 16, c = Math.cos(b), s = Math.sin(b), p = r => new V(X + r * c, 0, Z + r * s), q = p(172), qy = Math.max(at(q.x, q.z), Y - 1);

    // A porch tunnel leads through the bank to the seats.

    const e = p(177), f = p(150);
    K.can(new V(f.x, Y + 5.2, f.z), new V(e.x, qy + 3, e.z), { r: 4.6, light: 1.5 });
    K.bar(new V(e.x, qy + 3, e.z), new V(e.x + c * .5, qy + 3, e.z + s * .5), 3.4, { color: HUE.amber, glow: 1.3, seg: 18, open: false });
    K.bar(new V(e.x - c * .4, qy + 3, e.z - s * .4), new V(e.x + c * 2, qy + 3, e.z + s * 2), 5.2, { color: i % 2 ? HUE.iron : GOLD, seg: 18, open: true });
    K.pool(X + 184 * c, Z + 184 * s, 46, .8);

    // Between the porches, offices lie along the bank.

    for (const e of [-1, 1]) {
      const g = a + e * .085, m = new V(X + 165 * Math.cos(g), Y + 4.6, Z + 165 * Math.sin(g)), l = new V(-Math.sin(g), 0, Math.cos(g));
      K.can(m.clone().addScaledVector(l, -9), m.clone().addScaledVector(l, 9), { light: 1.1 });
      for (const w of [-6, 6]) K.box(m.x + l.x * w, Y - 3, m.z + l.z * w, 11, 5, 1.6, { yaw: g, color: HUE.basalt });
    }
  });
  ring(48, (a, i) => {
    const c = Math.cos(a), s = Math.sin(a), x = X + 176 * c, z = Z + 176 * s, y = at(x, z);
    K.bar(new V(x, y - 1, z), new V(x, y + 9, z), .22, { color: HUE.iron, seg: 5 }).bar(new V(x, y + 9, z), new V(x + 3 * c, y + 9.6, z + 3 * s), .18, { color: HUE.iron, seg: 4 }).add(new THREE.OctahedronGeometry(.6, 1), { color: WARM, glow: 2.4, at: [x + 3 * c, y + 9.2, z + 3 * s] });
    if (i % 2) K.pool(x + 6 * c, z + 6 * s, 30, .7);
    else K.tie(new V(X + 153.4 * c, Y + 9.8, Z + 153.4 * s), X + 171 * c, Z + 171 * s, .14, .3);
  }, TAU / 96);

  const turn = new THREE.Quaternion(), roll = new V(1, 0, 0), pose = new THREE.Matrix4();
  return {
    // t seconds, dt since the last frame, cam the camera, d its distance from the center.

    update(t, dt, cam, d) {
      const c = ((t % ROUND) + ROUND) % ROUND, e = REACH * smoothstep(c, 0, 14) * Math.exp(-c / 62) * (1 - smoothstep(c, 120, 168)), a = c * .054165;
      const k = POINT / (POINT + 114), x = e * Math.sin(a) * k, z = e * .55 * Math.sin(a + .9) * k;
      hang.rotation.set(-z / POINT, 0, x / POINT);
      uSwing.value.set(x, z);
      uRound.value = c;
      uVote.value = smoothstep(c, 176, 184) * (1 - smoothstep(c, 224, 231));
      car.position.y = lerp(-12, -TOP + 11, smoothstep(c, 4, 88) * (1 - smoothstep(c, 96, 172)));
      for (const w of drums) {
        turn.setFromAxisAngle(roll, .9 * Math.sin(t * .23 + w.i * 2.1) + .5 * Math.sin(t * .71 + w.i));
        spool.setMatrixAt(w.i, pose.compose(w.p, turn.premultiply(w.q), w.s));
      }
      spool.instanceMatrix.needsUpdate = true;
    },
  };
}
