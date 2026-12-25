// The Straightedge. The launch track. Shapes, names and text are INVENTED.
// Places on the track are given as s, the meters from the breech, and off, the meters to its south side.

export const site = { x: 4400, z: -3350, accent: 0x2456c9 };

const B = [-5450, -5100], L = Math.hypot(9850, 1750), AX = 9850 / L, AZ = 1750 / L, YAW = Math.atan2(AZ, AX);
const RISE = .0036, Y0 = -9.5, line = s => Y0 + RISE * s;
const RUN = 8, COLLAR = 9672, SPAR = 58, BAY = 24, RM = 1737400;
const COPPER = 0xc06a35, COBALT = 0x2456c9;

// Large faces turned to the low sun use these darker tones, so they stay under the bloom.

const CHALK = 0x8e8a80, FOIL = 0x74746f;

// How the track is lit at s: x is the white pulse, y the cobalt charge that fills it before the next shot.

const GLOW = `
  float since(float s) { return mod(uTime, 40.) - ${RUN.toFixed(1)} * sqrt(clamp(s, 0., ${L.toFixed(1)}) / ${L.toFixed(1)}); }
  vec2 run(float s) {
    float t = mod(uTime, 40.), a = since(s), hit = step(0., a);
    float fill = smoothstep(0., 260., clamp((t - 10.) / 27., 0., 1.) * ${(L + 260).toFixed(1)} - s);
    return vec2(hit * exp(-a / .22), hit * exp(-a / 1.8) + .5 * max(fill, 1. - hit) + .2);
  }`;

export default function build(K) {
  const { THREE, V, HUE, P, at, rnd, TAU } = K, NX = -AZ, NZ = AX;
  const X = (s, off = 0) => B[0] + AX * s + NX * off, Z = (s, off = 0) => B[1] + AZ * s + NZ * off;
  const T = (s, off = 0, h = 0) => new V(X(s, off), line(s) + h, Z(s, off)), G = (s, off = 0, h = 0) => P(X(s, off), h, Z(s, off));
  const bx = (S, s, off, y, w, h, d, o = {}) => S.box(X(s, off), y, Z(s, off), w, h, d, { yaw: YAW, ...o });
  const pool = (s, off, r, k, rgb) => K.pool(X(s, off), Z(s, off), r, k, rgb);
  const chalk = { color: CHALK, gloss: .05 }, iron = { color: HUE.iron, gloss: .4 }, basalt = { color: HUE.basalt, gloss: .3 }, copper = { color: COPPER, gloss: .6 }, tie = { color: HUE.tie, gloss: .1, seg: 5 };
  const mark = { color: COBALT, glow: .8 }, amber = g => ({ color: HUE.amber, glow: g });

  K.place({
    name: 'The Straightedge', kicker: 'The launch track', at: T(9890, 0, 10),
    view: { get dist() { return innerWidth < innerHeight ? 290 : 190; }, get az() { return innerWidth < innerHeight ? 74 : 68; }, pol: 83 },
    text: 'The track is perfectly straight and the Moon is not. The ground curves away beneath it, so the far end stands in the air.',
  });

  const lamps = [];
  const lamp = (p, s, size = 1, hue = 0) => lamps.push([p, s, size, hue]);

  // ---------- one coil frame, 7 x 7 m, its foot at 0 and its slot centered 3.5 m up ----------

  // A box without the faces listed in drop: 0 east, 1 west, 2 top, 3 bottom, 4 south, 5 north in the track's own axes.

  function trim(S, x, y, z, w, h, d, drop, o) {
    const g = new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), all = [...g.index.array];
    g.setIndex(all.filter((_, i) => !drop.includes(i / 6 | 0)));
    return S.add(g, { ...o, at: [x, y, z] });
  }
  function frame(S, x = 0) {
    for (const k of [-1, 1]) {
      const inner = k > 0 ? 5 : 4;
      trim(S, x, 0, k * 3, 5, 7, 1, [3], iron);
      trim(S, x, 1.2, k * 2.05, 6.6, 4.6, .5, [2, 3], copper);
      trim(S, x, .9, k * 3.6, 2.2, 4.9, .5, [inner, 3], { color: 0x33353a, gloss: .5 });
      trim(S, x, 6.05, k * 3.62, 3.4, .32, .3, [0, 1, inner], { color: COBALT, glow: 1.6 });
      trim(S, x, k > 0 ? 5.95 : .15, 0, 4.6, .9, 4.9, [4, 5], iron);
      trim(S, x, k > 0 ? 5.25 : 1.25, 0, 6.3, .5, 3.4, [4, 5, k > 0 ? 2 : 3], copper);
    }
    trim(S, x, 7.15, 0, .7, .8, .7, [3], basalt);
    S.beam(new V(x + 3.4, 6.1, 4.1), new V(x + 20.6, 6.1, 4.1), 1.3, .12, chalk);
  }

  // A tie with a negative kind keeps about a pixel of width from far off, up to three times its real radius.

  const fine = r => ({ ...tie, kind: -r });

  // The frames and the muzzle take the pulse's light on their own skin. The works at the breech use the same
  // material for the light of their lamp rows.

  const skin = K.lit(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }), {
    look: true, key: 'straightedge', head: `${GLOW}`,
    emit: `vec2 g = run(dot(vWP.xz - vec2(${B[0]}., ${B[1]}.), vec2(${AX.toFixed(6)}, ${AZ.toFixed(6)})));
      vec2 off2 = vWP.xz - vec2(${B[0]}., ${B[1]}.);
      float side = dot(off2, vec2(${NX.toFixed(6)}, ${NZ.toFixed(6)})), up = vWP.y - (${Y0.toFixed(2)} + ${RISE} * dot(vWP.xz - vec2(${B[0]}., ${B[1]}.), vec2(${AX.toFixed(6)}, ${AZ.toFixed(6)}))) - 3.5;
      vec2 rad = vec2(side, up), face = vec2(dot(normalize(vWN), vec3(${NX.toFixed(6)}, 0., ${NZ.toFixed(6)})), normalize(vWN).y);
      float in_ = (1. - smoothstep(2., 9., length(rad))) * (.14 + .86 * smoothstep(.25, -.25, dot(face, normalize(rad + 1e-3))));
      totalEmissiveRadiance += in_ * (own + .05) * (g.x * vec3(2.6, 2.7, 3.) + g.y * vec3(.1, .22, .6));
      vec2 q = vWP.xz - vec2(${B[0]}., ${B[1]}.);
      vec3 l = vec3(dot(q, vec2(${AX.toFixed(6)}, ${AZ.toFixed(6)})), vWP.y, dot(q, vec2(${NX.toFixed(6)}, ${NZ.toFixed(6)}))), wn1 = normalize(vWN);
      if (l.x < 330. && l.x > -90.) {
        vec3 warm = vec3(0.);
        for (int i = 0; i < 4; i++) {
          float z = i == 0 ? -13. : i == 1 ? 43. : i == 2 ? 71. : 101., y = i == 0 ? -11. : i == 1 ? -13.7 : -1.;
          vec3 to = vec3(l.x < 36. && i > 0 ? 40. - l.x : 9.5 - mod(l.x - 44. + 9.5, 19.), y - l.y, z - l.z);
          float r2 = dot(to, to);
          warm += (.25 + .75 * abs(dot(wn1, to) / sqrt(r2 + .01))) / (1. + r2 / 34.);
        }
        totalEmissiveRadiance += own * warm * vec3(2.2, 1.5, .85) * (1. - step(.01, vLook.y));
      }`,
  });
  const compile = skin.onBeforeCompile;
  skin.onBeforeCompile = s => {
    compile(s);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec2 uView;').replace('#include <project_vertex>', `
      if (aLook.w < 0.) {
        float r = -aLook.w, want = 1.2 * distance((modelMatrix * vec4(transformed, 1.)).xyz, cameraPosition) / (projectionMatrix[1][1] * uView.y);
        transformed += normalize(normal) * (clamp(want, r, r * 3.) - r);
      }
      #include <project_vertex>`);
  };
  const mats = [], turn = new THREE.Matrix4().makeRotationY(-YAW);
  for (let s = 12; s < COLLAR - 12; s += BAY) { const p = T(s); mats.push(turn.clone().setPosition(p)); lamp(p.clone().add(new V(0, 8.4, 0)), s); }
  const frames = K.copies(S => frame(S), mats);
  frames.material = skin;

  // Four chords, two guide rails and a copper bus run the whole length. The return rail hangs on the south side.

  for (let s = 0; s < COLLAR; s += 403) {
    const e = Math.min(COLLAR, s + 402.9);
    for (const k of [-1, 1]) {
      for (const h of [.6, 6.4]) K.beam(T(s, k * 2.95, h), T(e, k * 2.95, h), .45, .45, iron);
      K.beam(T(s, k * .95, 2.2), T(e, k * .95, 2.2), .3, .4, { color: FOIL, gloss: .9 });
    }
    K.beam(T(s, -3.95, 1.6), T(e, -3.95, 1.6), .5, .7, copper);
    K.beam(T(s, 7, -1), T(e, 7, -1), 2.2, .5, basalt);
  }

  // ---------- trestles, and the causeway where the track runs close to the ground ----------

  const signs = [];
  for (let i = 0; i * 48 < 9540; i++) {
    const s = i * 48, gap = line(s) - at(X(s), Z(s)), label = (s * s / 2 / RM).toFixed(2);
    if (s < 1700) {
      const g = Math.min(...[-7, 7].flatMap(o => [0, 24, 48].map(d => at(X(s + d, o), Z(s + d, o))))) - 2, top = line(s) - 1.1;
      bx(K, s + 24, 0, g, 47.7, top - g, 10, { color: HUE.block, gloss: 0, kind: 3 });
      if (gap > 4) for (const k of [-1, 1]) for (const d of [0, 24]) { K.beam(G(s + d + 6, k * (6.2 + gap * .3), -2), T(s + d + 6, k * 5.1, -1.8), 3, 2, { color: HUE.block, kind: 3, gloss: 0 }); }
      for (const d of [0, 24]) bx(K, s + d, 7, line(s) - 3, 1, 1.9, 5, basalt);
      if (i % 3 == 0) signs.push([s, label, 0]);
      continue;
    }
    const w = 3.4 + gap * .24, n = Math.max(1, Math.round(gap / 14));
    for (const k of [-1, 1]) {
      const a = G(s, k * w, -2), b = T(s, k * 2.7, -1);
      K.beam(a, b, 2.2, .8, chalk);
      K.beam(a.clone().lerp(b, .55), a.clone().lerp(b, Math.min(.72, .55 + 1.8 / gap)), 2.6, 1.2, mark);
      bx(K, s, k * (w + .2), a.y - .6, 4.4, 3.4, 3.4, basalt);
      if (i % 2 && gap > 7) K.bar(G(s, k * w, 1.5), T(s + 48, k * 2.7, -1.2), .11, { ...tie, seg: 4 });
      if (i % 4 == 0 && gap > 7) K.tie(T(s, k * 3.4, -.6), X(s, k * (w + 15 + gap * .5)), Z(s, k * (w + 15 + gap * .5)), .13);
    }
    for (let j = 1; j <= n; j++) {
      const u = (j - .45) / n, a = G(s, -w), b = G(s, w), c = T(s, -2.7, -1), d = T(s, 2.7, -1), p = a.lerp(c, u), q = b.lerp(d, u);
      K.beam(p, q, .8, .5, chalk);
      if (j < n) K.beam(q, G(s, -w).lerp(c, (j + .55) / n), .45, .3, chalk);
    }
    bx(K, s, 1.6, line(s) - 1.65, 1.5, .6, 14, iron);
    signs.push([s, label, 1]);
    if (i % 8 == 0) pool(s, w + 5, 26, .45);
  }

  // ---------- the rim: abutment, collar, spars and stays ----------

  const c = COLLAR, cy = line(c) + 3.5, lip = 9594;
  bx(K, lip - 14, 0, at(X(lip - 14), Z(lip - 14)) - 6, 34, line(lip) - 1.4 - at(X(lip - 14), Z(lip - 14)) + 6, 13, basalt);
  bx(K, lip - 14, 0, line(lip) - 7, 36, 3, 14.6, chalk);
  for (const k of [-1, 1]) {
    bx(K, lip - 20, k * 13, at(X(lip - 20, k * 13), Z(lip - 20, k * 13)) - 5, 20, 21, 9, { ...basalt, win: 1.1 });
    bx(K, lip - 20, k * 13, at(X(lip - 20, k * 13), Z(lip - 20, k * 13)) + 16.2, 21, 1.5, 10, mark);
    const foot = G(lip + 24, k * 17, -4);
    K.spindle(foot, T(c - 3, k * 4, -2), 1.7, chalk);
    K.spindle(foot, T(lip + 26, k * 3.5, -.8), 1, iron);
    bx(K, lip + 23, k * 17, foot.y - 5, 12, 9, 9, basalt);
    K.lampBulb(foot.clone().add(new V(0, 5, 0)), 1);
  }
  K.beam(T(lip - 4, 0, -2.2), T(c - 3, 0, -2.2), 5.4, 1.4, iron);
  for (const k of [-1, 1]) {
    bx(K, c, k * 6, cy - 7.4, 8, 14.8, 2.6, basalt);
    bx(K, c, 0, k > 0 ? cy + 4.6 : cy - 7.2, 7.6, 2.6, 9.2, basalt);
    bx(K, c, k * 7.45, cy - 1.2, 7, 2.4, .6, amber(1));
    bx(K, c + 4.4, k * 5.6, cy - 6.6, .8, 13.2, 1, mark);
  }
  const arms = [[0, 1], [1, 0], [0, -1], [-1, 0]], tip = ([o, u], f = 1) => T(c, o * SPAR * f, 3.5 + u * SPAR * f);
  for (const [i, a] of arms.entries()) {
    K.spindle(tip(a, .12), tip(a), 1.75, chalk);
    K.bar(tip(a, .97), tip(a, 1.04), 1.5, { ...iron, seg: 10, open: false });
    K.bar(tip(a, .52), tip(a, .56), 1.95, { ...mark, seg: 10, open: false });
    K.lampBulb(tip(a, 1.05), 1.3);
    K.bar(tip(a), tip(arms[(i + 1) % 4]), .6, tie);
    lamp(tip(a, 1.06), c, 1.6, 1);
  }

  // The stays run from the spars back to large blocks on the rim, each with its winch.

  for (const [a, s, o] of [[arms[0], 9440, -34], [arms[0], 9440, 34], [arms[1], 9500, 104], [arms[3], 9500, -104], [arms[1], 9400, 58], [arms[3], 9400, -58]]) {
    K.tie(tip(a), X(s, o), Z(s, o), 1);
    K.winch(X(s - 15, o + 9 * Math.sign(o)), Z(s - 15, o + 9 * Math.sign(o)), YAW);
    pool(s - 8, o, 34, .8);
  }
  for (const k of [-1, 1]) K.tie(tip(arms[2]), X(lip + 20, k * 34), Z(lip + 20, k * 34), .5);

  // ---------- the overhang: 332 m of track with nothing under it ----------
  // Its frame has x along the track, y up and z south, with the origin at the collar.

  const O = c, reach = L - O;
  const muzzle = K.part(S => {
    const q = (x, o = 0, h = 0) => new V(x, h, o);
    for (let x = 18; x < reach - 6; x += BAY) frame(S, x);
    for (const k of [-1, 1]) {
      for (const h of [.6, 6.4]) S.beam(q(2, k * 2.95, h), q(reach, k * 2.95, h), .45, .45, iron);
      S.beam(q(2, k * .95, 2.2), q(reach + 3, k * .95, 2.2), .3, .4, { color: FOIL, gloss: .9 });
      S.box(reach, -1.8, k * 5.3, 5, 10.6, 1.8, chalk);
      S.box(reach, k > 0 ? 7.2 : -2, 0, 4.7, 1.8, 8.6, chalk);
      S.box(reach + 2.7, -1.2, k * 5.2, .5, 9.4, .7, { color: COBALT, glow: 2.2 });
      S.box(reach + 2.7, k > 0 ? 7.8 : -1.4, 0, .5, .7, 9.4, { color: COBALT, glow: 2.2 });
    }

    // A wide copper hood stands round the last coil and holds the ties. Its lit edge draws the mouth.

    for (const k of [-1, 1]) {
      S.box(reach - 6, -5, k * 7.7, 7, 17, 1.4, chalk);
      S.box(reach - 6, k > 0 ? 10.6 : -5, 0, 6.9, 1.4, 14, chalk);
      S.box(reach - 5.6, -3.6, k * 6.78, 6, 14.2, .4, copper);
      S.box(reach - 5.6, k > 0 ? 10.2 : -3.6, 0, 6, .4, 13.1, copper);
      S.box(reach - 2.2, -4.6, k * 7.7, .5, 16.2, .5, { color: COBALT, glow: 3 });
      S.box(reach - 2.2, k > 0 ? 11.1 : -4.6, 0, .5, .5, 14.9, { color: COBALT, glow: 3 });
      for (const h of [-3, 10]) S.beam(q(reach - 6, k * 5.6, h > 0 ? 8.6 : -1.6), q(reach - 6, k * 7.2, h), 1.2, 1.2, iron);
    }
    for (const [o, u] of arms) {
      const top = q(0, o * SPAR, 3.5 + u * SPAR);
      for (const [f, r] of [[.36, .26], [.68, .26], [1, .6]]) S.bar(top, q(f == 1 ? reach - 7 : reach * f, o * (f == 1 ? 8.4 : 3.3), 3.5 + u * (f == 1 ? 8.4 : 3.6)), r, fine(r));
    }
  });
  muzzle.material = skin;
  muzzle.userData.noShadow = false;
  muzzle.position.copy(T(O));
  muzzle.rotation.set(0, -YAW, RISE, 'YZX');
  for (let x = 18; x < reach - 6; x += BAY) lamp(T(O + x, 0, 8.4), O + x);
  for (const [o, u] of [[-6, -2], [6, -2], [6, 9.6], [-6, 9.6]]) lamp(T(L + 2, o, u), L, 1.7, 1);

  // ---------- the rim station, south of the track ----------

  const ry = at(X(9505, 60), Z(9505, 60));
  K.can(T(9478, 62, 0).setY(ry + 5), T(9550, 62, 0).setY(ry + 5));
  K.can(T(9502, 62, 0).setY(ry + 5), T(9502, 24, 0).setY(ry + 5));
  K.can(T(9530, 74, 0).setY(ry + 14.5), T(9530, 48, 0).setY(ry + 14.5), { light: 1.8 });
  for (const s of [9484, 9508, 9530, 9544]) bx(K, s, 62, at(X(s, 62), Z(s, 62)) - 3, 3, 5.5, 10, basalt);
  bx(K, 9530, 61, ry + 8.4, 7, 2.4, 7, iron);
  for (let i = 0; i < 4; i++) { const p = G(9458 - i * 9, 74, 3); K.beam(p, p.clone().add(new V(20, 0, 0)), .3, 4, chalk); K.bar(p.clone().add(new V(9, -5, 0)), p.clone().add(new V(9, 2, 0)), .3, iron); }

  // The lookout on the lip has a lit rail and faces the muzzle.

  const ly = Math.max(at(X(9560, 34), Z(9560, 34)), at(X(9590, 34), Z(9590, 34))) + 1;
  bx(K, 9576, 34, ly - 9, 40, 9, 13, { color: HUE.block, kind: 3, gloss: 0 });
  bx(K, 9601, 34, ly - .8, 14, .7, 9, iron);
  for (const k of [-1, 1]) bx(K, 9601, 34 + k * 4.2, ly + 1, 13.6, .22, .22, amber(1.6));
  bx(K, 9607.7, 34, ly + 1, .22, .22, 8.2, amber(1.6));
  pool(9505, 44, 70, .9); pool(9576, 34, 44, .9); pool(9470, 14, 40, .6); pool(9540, -40, 60, .55);

  // A derrick lifts spare coils from the tram road to the deck.

  const dk = G(9420, 30, 0), dt = dk.clone().add(new V(0, 45, 0)), jib = T(9446, 9, 0).setY(dk.y + 38);
  K.bar(dk.clone().add(new V(0, -2, 0)), dt, .7, { ...iron, seg: 6 });
  K.beam(dk.clone().add(new V(0, 6, 0)), jib, .9, 1.4, chalk);
  K.bar(dt, jib, .14, tie);
  K.bar(jib, jib.clone().add(new V(0, -10, 0)), .1, tie);
  for (const [s, o] of [[9396, 44], [9430, 60], [9398, 18]]) K.tie(dt, X(s, o), Z(s, o), .13);
  lamp(dt.clone().add(new V(0, 1, 0)), 9420, 1.2, 1);

  // Two lamp posts mark the notch in the far rim that the canisters leave through.

  for (const k of [-1, 1]) for (const s of [10850, 10980]) {
    const p = G(s, k * 36, -3), q = p.clone().setY(line(s) + 16);
    K.spindle(p, q, .9, chalk); K.box(p.x, p.y - 1, p.z, 6, 6, 6, basalt);
    lamp(q, L, 2, 0); pool(s, k * 36, 40, .5, [.3, .5, 1]);
  }

  // ---------- close detail ----------

  const person = (S, p, yaw = rnd() * TAU, suit = CHALK) => {
    const f = [Math.sin(yaw), -Math.cos(yaw)];
    for (const k of [-.17, .17]) S.box(p.x - f[1] * k, p.y, p.z + f[0] * k, .24, .85, .3, { color: suit, yaw });
    S.box(p.x, p.y + .82, p.z, .62, .72, .38, { color: suit, yaw });
    S.box(p.x - f[0] * .34, p.y + .85, p.z - f[1] * .34, .5, .75, .26, { color: HUE.iron, yaw });
    S.add(new THREE.IcosahedronGeometry(.27, 0), { color: suit, at: [p.x, p.y + 1.78, p.z] });
    S.box(p.x + f[0] * .19, p.y + 1.68, p.z + f[1] * .19, .3, .2, .16, { color: HUE.amber, glow: 1.5, yaw });
  };
  const n = K.near(1500);
  for (let i = 0; i < 14; i++) for (const k of [-1, 1]) n.box(X(9558 + i * 2.8, 34 + k * 6.1), ly, Z(9558 + i * 2.8, 34 + k * 6.1), .12, 1.1, .12, iron);
  for (const k of [-1, 1]) n.beam(T(9557, 34 + k * 6.1, 0).setY(ly + 1.15), T(9595, 34 + k * 6.1, 0).setY(ly + 1.15), .12, .12, chalk);
  for (const [s, o] of [[9604, 32], [9605, 35.5], [9596, 36], [9584, 31], [9582, 32.2], [9570, 37]]) person(n, T(s, o, 0).setY(s > 9595 ? ly - .1 : ly), YAW + Math.PI / 2);
  for (const [s, o] of [[9488, 46], [9490, 47.6], [9515, 40], [9462, 20], [9430, 44], [9447, -26], [9510, -92], [9408, 48]]) person(n, G(s, o));
  for (let i = 0; i < 9; i++) { const p = G(9470 + i * 14, 21 + (i % 2)); n.bar(p.clone().add(new V(0, -1, 0)), p.clone().add(new V(0, 3.6, 0)), .1, iron); n.box(p.x, p.y + 3.6, p.z, 1, .3, .5, { color: HUE.amber, glow: 2.4 }); }
  for (let i = 0; i < 5; i++) { const s = 9450 + i * 5.4; for (const k of [0, 1]) n.box(X(s, 41), at(X(s, 41), Z(s, 41)) - .3 + k * 1.5, Z(s, 41), 3.6 - k, 1.4, 3.6 - k, { ...copper, yaw: YAW }); }
  for (let i = 0; i < 24; i++) for (const k of [-1, 1]) n.box(X(lip - 31 + i * 1.5, k * 7.7), line(lip) - 3.9, Z(lip - 31 + i * 1.5, k * 7.7), .1, 1.1, .1, iron);
  for (const k of [-1, 1]) n.beam(T(lip - 32, k * 7.7, -2.7), T(lip + 4, k * 7.7, -2.7), .12, .12, chalk);

  // ---------- the works at the breech: power hall, breech house and loading yard ----------

  const hy = -14, W0 = 40, PITCH = 29, wheels = [], hub = hy + 14, yg = -20;
  const can = (S, a, b, r = 1.5) => {
    S.bar(a, b, r, { color: rnd() < .6 ? FOIL : CHALK, gloss: .4, seg: 9, open: false });
    S.bar(a.clone().lerp(b, .08), a.clone().lerp(b, .17), r * 1.07, { color: COBALT, seg: 9, open: true });
  };

  const works = K.part(S => {

    bx(S, W0 + 130, -50, hy - 8, 272, 10, 60, basalt);
    bx(S, W0 + 130, -50, hy + 2.2, 274, 1.6, 62, { color: HUE.block, kind: 3, gloss: 0 });
    for (let i = 0; i <= 9; i++) {
      const s = W0 + i * PITCH;
      bx(S, s, -50, hy + 1, 5, 24, 57, { color: FOIL, kind: 2 });
      for (const k of [-1, 1]) for (let j = 0; j < 3; j++) bx(S, s, -50 + k * 29.95, hy + 7 + j * 4, 1.5, 1.8, .5, amber(1.3));
      bx(S, s, -50, hy + 25.2, 5.6, 5, 40, { color: HUE.iron, kind: 2, gloss: .4 });
      for (const k of [-1, 1]) {
        S.beam(T(s, -50 + k * 28, 0).setY(hy + 25), T(s, -50 + k * 19, 0).setY(hy + 30), 4.4, 1.2, chalk);
        bx(S, s, -50 + k * 29.2, hy + 5, 3.4, 17, 1.2, chalk);
        bx(S, s, -50 + k * 30, hy + 19, 3.6, 1.5, 1, mark);
        lamp(T(s, -50 + k * 30.4, 0).setY(hy + 23.5), 0, 1.1, 1);
      }
      if (i == 9) break;
      for (const o of [-36, -64]) {
        wheels.push(T(s + PITCH / 2, o, 0).setY(hub));
        for (const k of [-1, 1]) {
          bx(S, s + PITCH / 2, o + k * 4.4, hy + 3, 5, 9.6, 1.6, basalt);
          S.bar(T(s + PITCH / 2, o + k * 3, 0).setY(hub), T(s + PITCH / 2, o + k * 5.4, 0).setY(hub), 1.7, { ...copper, seg: 12, open: false });
        }
        bx(S, s + PITCH / 2, o, hy + 3.9, 20, .5, 4.6, amber(1.1));
      }

      // A lit wall between the two rows shows each wheel as a dark, turning outline.

      bx(S, s + PITCH / 2, -50, hy + 3, 23.8, 22.5, 3, { color: HUE.basalt });
      for (const k of [-1, 1]) for (let j = 0; j < 4; j++) bx(S, s + PITCH / 2, -50 + k * 1.75, hy + 4.4 + j * 5.1, 23.2, 4.95, .5, { color: 0xff9a45, glow: .75 - j * .13 });
    }
    bx(S, W0 + 130, -50, hy + 30.4, 262, 4, 9, { color: HUE.basalt, kind: 2, gloss: .3 });
    for (const k of [-1, 1]) bx(S, W0 + 130, -50 + k * 4.75, hy + 31.6, 260, .7, .5, amber(1.2));
    for (let i = 0; i < 11; i++) bx(S, W0 + 12 + i * 23.6, -50, hy + 34.6, 19, 5.5, .3, chalk);
    for (let i = 0; i < 6; i++) {
      const s = W0 + 14 + i * 29, a = T(s, -20, 0).setY(hy + 9), b = T(s + 6, -3.6, 1.6);
      for (const d of [0, 2, 4]) { const m = T(s + d, -12, 0).setY(hy + 9); S.bar(T(s + d, -20.5, 0).setY(a.y), m, .55, { ...copper, seg: 7 }); S.bar(m, T(s + d + 5, -4, 1.6), .55, { ...copper, seg: 7 }); }
    }
    for (let i = 0; i < 7; i++) pool(W0 + 18 + i * 38, -14, 40, .55);
    for (let i = 0; i < 5; i++) pool(W0 + 26 + i * 52, -88, 46, .5);

    // The hall's east end has a freight door, two rows of windows and the district's band.

    const ee = W0 + 9 * PITCH + 2.7;
    bx(S, ee, -50, hy + 2.6, 1.6, 11, 13, basalt);
    bx(S, ee + .8, -50, hy + 3.4, .5, 8.6, 9.6, { color: 0xff9a45, glow: .7 });
    for (const k of [-1, 0, 1]) bx(S, ee + 1.1, -50 + k * 3.1, hy + 3.2, .4, 9, .5, basalt);
    bx(S, ee, -50, hy + 19, .9, 1.5, 54, mark);
    for (let i = 0; i < 10; i++) if (i < 3 || i > 6) for (const h of [7, 13]) bx(S, ee, -72.5 + i * 5, hy + h, .7, 1.8, 2.6, amber(h > 9 ? 1.2 : .8));
    for (const k of [-1, 1]) bx(S, ee, -50 + k * 10, hy + 1.6, 2.2, 23, 1.4, chalk);
    pool(ee + 14, -50, 36, .45);

    // The controller's tower looks down the whole track.

    bx(S, 8, -36, hy - 8, 17, 47, 17, { color: FOIL, kind: 2, win: 1.2 });
    bx(S, 8, -36, hy + 39.2, 21, 1.4, 21, chalk);
    bx(S, 8, -36, hy + 40.8, 18, 5, 18, amber(.9));
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 1.02], [0, -1.02]]) bx(S, 8 + a * 9.1, -36 + b * 9.1, hy + 40.8, 1, 5, 1, basalt);
    bx(S, 8, -36, hy + 46, 23, 2, 23, basalt);
    bx(S, 8, -36, hy + 30, 17.6, 1.5, 17.6, mark);
    S.bar(T(8, -36, 0).setY(hy + 48), T(8, -36, 0).setY(hy + 66), .35, chalk);
    lamp(T(8, -36, 0).setY(hy + 67), 0, 2, 1);

    // ---------- the breech house and the loading yard ----------

    for (const k of [-1, 1]) {
      bx(S, -38, k * 9.4, -24, 66, 33, 5.6, { color: HUE.basalt, kind: 2, gloss: .3, win: k > 0 ? .9 : .5 });
      bx(S, -4.4, k * 9.4, -18, 2, 25, 6.4, chalk);
      bx(S, -38, k * 12.5, 1.5, 60, 1.5, .7, mark);
    }
    bx(S, -38, 0, 9.2, 68, 4, 26, { color: FOIL, kind: 2 });
    bx(S, -4.2, 0, 4.2, 2.2, 3.4, 12.6, chalk);
    bx(S, -38, 0, 13.4, 30, 5, 14, { color: FOIL, win: 1.3 });
    bx(S, -38, 0, -22, 65, 11.5, 13, { color: HUE.block, kind: 3, gloss: 0 });
    bx(S, -40, 0, 5.4, 56, .5, 8, amber(1.1));
    bx(S, -71.6, 0, -9.5, 1, 16, 13, { color: HUE.iron, kind: 2 });

    bx(S, 150, 72, yg - 6, 230, 6.4, 62, { color: HUE.block, kind: 3, gloss: 0 });
    for (let r = 0; r < 3; r++) for (let i = 0; i < 13; i++) {
      const s = 60 + i * 14, o = 56 + r * 15;
      if (rnd() < .12) continue;
      const n = 1 + (rnd() * 3 | 0);
      for (let j = 0; j < n; j++) can(S, T(s - 4.5, o, 0).setY(yg + 2.6 + j * 3.4), T(s + 4.5, o, 0).setY(yg + 2.6 + j * 3.4));
      for (const k of [-1, 1]) for (const d of [-3, 3]) bx(S, s + d, o + k * 1.9, yg, .4, n * 3.4 + 1, .4, iron);
    }
    for (const s of [90, 190]) {
      for (const k of [-1, 1]) for (const d of [-6, 6]) S.beam(T(s + d, 71 + k * 29, 0).setY(yg - 1), T(s + d * .3, 71 + k * 27, 0).setY(yg + 22), 1.1, 1.1, chalk);
      bx(S, s, 71, yg + 22, 4.5, 3, 66, { ...chalk, kind: 2 });
      bx(S, s, 60, yg + 17.4, 6, 4, 6, { ...basalt, win: 1.4 });
      S.bar(T(s, 71, 0).setY(yg + 22), T(s, 71, 0).setY(yg + 13), .2, tie);
      lamp(T(s, 40, 0).setY(yg + 26), 0, 1.4, 1); lamp(T(s, 102, 0).setY(yg + 26), 0, 1.4, 1);
      pool(s, 71, 60, 1.1);
    }

    // The ramp lifts canisters from the yard to the breech.

    const r0 = T(40, 62, 0).setY(yg + 1), r1 = T(-34, 12, 0).setY(-5);
    for (const k of [-2.2, 2.2]) S.beam(r0.clone().add(new V(k, 0, -k)), r1.clone().add(new V(k, 0, -k)), .6, 1.4, iron);
    for (let i = 0; i < 6; i++) { const p = r0.clone().lerp(r1, i / 6 + .06), n = new V(6.5, 0, 0).applyAxisAngle(new V(0, 1, 0), -YAW - .6); can(S, p.clone().add(new V(0, 2.4, 0)).addScaledVector(n, -.65), p.clone().add(new V(0, 2.4, 0)).addScaledVector(n, .65)); S.beam(p.clone().setY(at(p.x, p.z) - 2), p, 1.4, 1.4, chalk); }
    pool(0, 36, 50, .9); pool(-38, 26, 40, .7);

    // The tram from the city ends at a raised stop beside the yard.

    const ty = at(X(272, 104), Z(272, 104)) + 12;
    S.can(T(250, 104, 0).setY(ty + 5.4), T(296, 104, 0).setY(ty + 5.4), { light: 1.1 });
    for (const s of [254, 272, 290]) for (const k of [-1, 1]) S.beam(G(s, 104 + k * 7, -2), T(s, 104 + k * 3, 0).setY(ty + 1.6), .9, .9, iron);
    K.trestle(G(250, 104), G(180, 92), 12);
    pool(272, 104, 50, .35);

    // Crew, rails, lamp posts, ladders and crates.

    for (let i = 0; i < 26; i++) person(S, T(46 + rnd() * 190, rnd() < .5 ? 48.5 : 63.5 + 15 * (rnd() * 2 | 0), 0).setY(yg + .4));
    for (const [s, o] of [[-14, 5], [-20, -5.4], [-30, 5.2]]) person(S, T(s, o, 0).setY(-10.4));
    for (let i = 0; i < 40; i++) { S.box(X(40 + i * 5.8, 41.4), yg + .4, Z(40 + i * 5.8, 41.4), .12, 1.1, .12, iron); }
    S.beam(T(38, 41.4, 0).setY(yg + 1.6), T(268, 41.4, 0).setY(yg + 1.6), .12, .12, chalk);
    for (let i = 0; i < 12; i++) { const p = T(44 + i * 19, 43, 0).setY(yg + .3); S.bar(p, p.clone().add(new V(0, 6, 0)), .12, iron); S.box(p.x, p.y + 6, p.z, 1.2, .3, .6, { color: HUE.amber, glow: 2.4 }); }
    for (let i = 0; i < 10; i++) { const s = W0 + i * PITCH; for (let j = 0; j < 6; j++) S.box(X(s, -19.4), hy + 4 + j * 3.4, Z(s, -19.4), 2, .15, .6, { ...iron, yaw: YAW }); }
    for (let i = 0; i < 20; i++) { const s = 66 + i * 9; S.box(X(s, -16), at(X(s, -16), Z(s, -16)) - .5, Z(s, -16), 2 + rnd() * 2, 1.4 + rnd() * 1.6, 2, { color: rnd() < .4 ? FOIL : HUE.block, yaw: YAW, win: rnd() < .2 ? 1.2 : 0 }); }
  });

  works.material = skin;
  works.userData.noShadow = false;

  // ---------- the painted plates: the gap on every trestle, chalk notes, and the shot board ----------

  const cv = document.createElement('canvas'), COLS = 8, ROWS = 32; cv.width = cv.height = 2048;
  const g2 = cv.getContext('2d'), cw = 2048 / COLS, ch = 2048 / ROWS, pos = [], uv = [], nor = [];
  let cells = 0;
  const cell = (text, bg, fg, font = 'bold 50px "Arial Narrow", Arial, sans-serif', x = .5) => {
    const i = cells++, cx = i % COLS * cw, cy_ = (i / COLS | 0) * ch;
    g2.fillStyle = bg; g2.fillRect(cx, cy_, cw, ch);
    g2.fillStyle = fg; g2.font = font; g2.textAlign = x == .5 ? 'center' : 'left'; g2.textBaseline = 'middle';
    g2.fillText(text, cx + cw * x, cy_ + ch * .54, cw * (x == .5 ? .92 : .84));
    return i;
  };
  const uvs = (i, share = 1) => { const u = i % COLS / COLS + .002, v = 1 - (i / COLS | 0) / ROWS - .001, w = share / COLS - .004, h = 1 / ROWS - .002; return [u, v - h, u + w, v - h, u + w, v, u, v - h, u + w, v, u, v]; };
  const quad = (p, w, h, side, i, share) => {
    const r = new V(AX * side, 0, AZ * side), a = p.clone().addScaledVector(r, -w / 2), b = p.clone().addScaledVector(r, w / 2), up = new V(0, h, 0), a1 = a.clone().add(up), b1 = b.clone().add(up);
    for (const q of [a, b, b1, a, b1, a1]) { pos.push(q.x, q.y, q.z); nor.push(NX * side, 0, NZ * side); }
    uv.push(...uvs(i, share));
  };
  const BOARD = 24, boardFont = 'bold 46px Menlo, Consolas, monospace';
  const digits = []; for (let i = 0; i < 10; i++) digits.push(cell(`${i}`, '#0b0c10', '#ffb561', boardFont, .03));
  const rows = [['SHOT', 'MASS 14.2 t'], ['CATCH 03:41', 'SKY CLEAR']].map(r => r.map(t => cell(t, '#0b0c10', '#ffb561', boardFont, .06)));
  while (cells < BOARD) cell('', '#0b0c10', '#0b0c10');
  for (const [s, text, high] of signs) {
    const i = cell(`${text} m`, '#d9d5cb', '#2456c9');
    for (const k of [-1, 1]) if (high) quad(T(s, k * 3.75, -2.6), 4.4, 1.1, k, i); else quad(T(s + 24, k * 5.2, -2.3), 4, 1, k, i);
  }
  const hand = '34px "Bradley Hand", "Segoe Print", "Comic Sans MS", cursive', last = signs.at(-1)[0];
  for (const [j, t] of ['Ines, 9 years', 'Tomasz B.', 'going home', 'Odile + Ravi', 'K. Mbeki-Lund', 'it was flat once', 'Yusra, shift 4', 'Old Pim'].entries()) for (const k of [-1, 1]) quad(T(last + (j % 2 ? 1.2 : -1.2), k * 3.77, -3.4 - (j >> 1) * .62), 2.3, .55, k, cell(t, '#d9d5cb', '#3a3c40', hand));
  for (const [j, t] of ['mind your head', 'back by Tuesday', 'heavy one', 'love, dock 3', 'not ice'].entries()) quad(T(66 + j * 28, 54.42, 0).setY(yg + 2.2), 3.6, .9, -1, cell(t, '#8f8f8b', '#f4f0e6', hand));

  // The shot board stands on the rim beside the cans and reads from the south. Its five digits change with each shot.

  const bp = T(9450, 98, 0).setY(at(X(9450, 98), Z(9450, 98)));
  for (const k of [-6.5, 6.5]) K.beam(bp.clone().add(new V(AX * k, -2, AZ * k)), bp.clone().add(new V(AX * k, 14, AZ * k)), .7, .7, iron);
  K.box(bp.x, bp.y + 5.4, bp.z, 17.4, 8.4, .5, { ...basalt, yaw: YAW });
  K.box(bp.x, bp.y + 14, bp.z, 18, .5, 1.6, { ...chalk, yaw: YAW });
  const on = (x, y) => new V(bp.x + AX * x + NX * .42, bp.y + y, bp.z + AZ * x + NZ * .42);
  quad(on(-4, 9.7), 8, 2, 1, rows[0][0]); const dStart = pos.length / 3;
  for (let i = 0; i < 6; i++) quad(on(.4 + i * 1.25, 9.7), 1.25, 2, 1, digits[0], .15);
  quad(on(-4, 6.2), 8, 2, 1, rows[0][1]); quad(on(4, 6.2), 8, 2, 1, rows[1][0]);
  pool(9450, 110, 34, .8);

  const pg = new THREE.BufferGeometry(), uvA = new THREE.Float32BufferAttribute(uv, 2);
  pg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)).setAttribute('uv', uvA);
  const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const plates = new THREE.Mesh(pg, K.lit(new THREE.MeshStandardMaterial({ map, roughness: .9 }), { key: 'plates', emit: 'totalEmissiveRadiance += diffuseColor.rgb * (vMapUv.y > .905 ? 1.5 : .16);' }));
  plates.userData.noShadow = true; plates.frustumCulled = false; K.group.add(plates);
  let shown = -1;
  const board = N => { shown = N; const d = String(118204 + N % 800000).padStart(6, '0'); for (let i = 0; i < 6; i++) uvA.array.set(uvs(digits[+d[i]], .15), (dStart + i * 6) * 2); uvA.needsUpdate = true; };

  // ---------- what moves ----------

  const flywheels = K.copies(S => {
    const ring = (r0, r1, w, o) => S.add(new THREE.LatheGeometry([[r0, -w], [r1, -w], [r1, w], [r0, w], [r0, -w]].map(p => new THREE.Vector2(...p)), 24).rotateX(Math.PI / 2), o);
    ring(8.4, 10.8, 1.7, { color: 0x33353a, gloss: .8 });
    ring(10.4, 11.1, .6, { color: COPPER, gloss: .8 });
    S.bar(new V(0, 0, -2.3), new V(0, 0, 2.3), 2.4, { color: HUE.basalt, gloss: .4, seg: 14, open: false });
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, d = new V(Math.cos(a), Math.sin(a), 0); S.beam(d.clone().multiplyScalar(2), d.clone().multiplyScalar(8.3), 1.6, .9, chalk); for (const k of [-1, 1]) S.add(new THREE.BoxGeometry(1.5, 1.5, .3).rotateZ(a), { color: COBALT, glow: 3, at: [d.x * 9.4, d.y * 9.4, k * 1.9] }); }
  }, wheels.map(p => turn.clone().setPosition(p)), { moving: true });

  const CARS = 40, carriers = K.copies(S => {
    S.box(0, .5, 0, 7.4, .6, 2.4, { color: FOIL, gloss: .5 });
    for (const x of [-3, 3]) { S.box(x, 1.2, 0, .6, .9, 2.6, iron); S.box(x * 1.16, 1.15, 1.1, .3, .3, .3, { color: HUE.amber, glow: 3 }); }
  }, Array.from({ length: CARS }, () => new THREE.Matrix4()), { moving: true });

  const shell = K.part(S => {
    S.bar(new V(-4.5, 3.5, 0), new V(3.6, 3.5, 0), 1.35, { color: CHALK, gloss: .5, seg: 14, open: false });
    S.bar(new V(3.5, 3.5, 0), new V(5, 3.5, 0), 1.35, { color: FOIL, r1: .6, gloss: .7, seg: 14, open: false });
    for (const x of [-3, 2]) S.bar(new V(x, 3.5, 0), new V(x + .7, 3.5, 0), 1.45, { ...mark, glow: 1.4, seg: 14, open: false });
  });
  shell.rotation.y = -YAW; shell.frustumCulled = false;

  // The line of light in the slot keeps at least a pixel and a half of width at any distance. The same mesh carries
  // the pulse's light on the ground beneath and the trail of the canister that has left.

  const rp = [], ra = [], quads = (a, b, c, d, A, B_, C, D) => { for (const q of [a, b, c, b, d, c]) rp.push(q.x, q.y, q.z); for (const q of [A, B_, C, B_, D, C]) ra.push(...q); };
  for (let i = 0; i < 417; i++) { const s = i * L / 417, e = (i + 1) * L / 417, a = T(s, 0, 3.5), b = T(e, 0, 3.5); quads(a, a, b, b, [s, -1, 0], [s, 1, 0], [e, -1, 0], [e, 1, 0]); }
  for (let s = 0; s < 9576; s += 24) for (const [o, p] of [[-28, 0], [0, 28]]) quads(G(s, o, .5), G(s, p, .5), G(s + 24, o, .5), G(s + 24, p, .5), [s, o / 28, 1], [s, p / 28, 1], [s + 24, o / 28, 1], [s + 24, p / 28, 1]);

  // The canister's trail: x is the share of the way from the muzzle to the spark.

  for (let i = 0; i < 12; i++) { const m = new V(), u = i / 12, e = (i + 1) / 12; quads(m, m, m, m, [u, -1, 2], [u, 1, 2], [e, -1, 2], [e, 1, 2]); }
  const own = { uView: { value: new THREE.Vector2(1, 1) }, uTime: K.light.uTime };
  skin.userData.uniforms = own;
  const rg = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(rp, 3)).setAttribute('aRun', new THREE.Float32BufferAttribute(ra, 3));
  const glowMat = o => new THREE.ShaderMaterial({ uniforms: own, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, ...o });
  const tipAt = T(L, 0, 3.5), V0 = 2 * L / RUN, MOUTH = `vec3(${tipAt.x.toFixed(2)}, ${tipAt.y.toFixed(2)}, ${tipAt.z.toFixed(2)})`, AXIS = `vec3(${AX.toFixed(6)}, ${RISE}, ${AZ.toFixed(6)})`;
  const ribbon = new THREE.Mesh(rg, glowMat({
    vertexShader: `attribute vec3 aRun; varying vec3 vRun; varying float vThin; uniform vec2 uView; uniform float uTime; ${GLOW}
      void main() {
        vRun = aRun; vThin = 1.;
        gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.);
        if (aRun.z < .5) {
          vec4 q = projectionMatrix * viewMatrix * vec4(position + vec3(${(AX * 4).toFixed(4)}, ${(RISE * 4).toFixed(4)}, ${(AZ * 4).toFixed(4)}), 1.);
          vec2 d = (q.xy / max(q.w, .1) - gl_Position.xy / max(gl_Position.w, .1)) * uView;
          d = d / max(length(d), 1e-5);
          float px = 1.1 * projectionMatrix[1][1] * uView.y * .5 / max(gl_Position.w, 1.), w = max(px, .8 + 1.5 * run(aRun.x).x);
          vThin = clamp(px / w, .5, 1.);
          gl_Position.xy += vec2(-d.y, d.x) * aRun.y * w * 2. / uView * gl_Position.w;
        } else if (aRun.z < 1.5) gl_Position.z -= .0004 * gl_Position.w;
        else {
          float a = since(${L.toFixed(1)});
          vec3 p = ${MOUTH} + ${AXIS} * ${V0.toFixed(1)} * clamp(a, 0., 3.) * aRun.x, e = p - cameraPosition;
          p += normalize(cross(${AXIS}, e) + 1e-4) * aRun.y * max(.9, 3.6 * length(e) / (projectionMatrix[1][1] * uView.y));
          vThin = step(0., a) * exp(-a / .7) * (.25 + .75 * aRun.x);
          gl_Position = vThin < .004 ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(p, 1.);
        }
      }`,
    fragmentShader: `varying vec3 vRun; varying float vThin; uniform float uTime; ${GLOW}
      void main() {
        float e = 1. - abs(vRun.y);
        if (vRun.z > 1.5) { gl_FragColor = vec4(vec3(2.2, 2.4, 3.2) * vThin * e * e, 1.); return; }
        vec2 g = run(vRun.x);
        vec3 c = vRun.z < .5 ? (g.x * vec3(5., 5.2, 6.) + g.y * vec3(.16, .5, 1.7)) * smoothstep(0., .7, e) * vThin : (g.x * vec3(.8, .85, 1.) + g.y * vec3(.006, .02, .07)) * e * e * .8;
        gl_FragColor = vec4(c, 1.);
      }`,
  }));
  const lp = [], ls = [];
  for (const [p, s, size, hue] of lamps) { lp.push(p.x, p.y, p.z); ls.push(s, size, hue); }
  lp.push(0, 0, 0, 0, 0, 0, 0, 0, 0); ls.push(0, 5, 2, L, 8, 3, 0, 7, 4);
  const pointG = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(lp, 3)).setAttribute('aRun', new THREE.Float32BufferAttribute(ls, 3));

  // hue 0 is a frame's lamp, 1 a steady cobalt lamp, 2 the canister that leaves as a spark, 3 the flash at
  // the muzzle and 4 the halo that runs with the pulse.

  const points = new THREE.Points(pointG, glowMat({
    vertexShader: `attribute vec3 aRun; varying vec3 vC; uniform vec2 uView; uniform float uTime; ${GLOW}
      void main() {
        vec3 p = position; vec2 g = run(aRun.x);
        float a = since(${L.toFixed(1)}), least = 1.6;
        vC = aRun.z < .5 ? vec3(.1, .3, 1.15) * (.5 + 3. * g.y) + g.x * vec3(4.) : vec3(.12, .36, 1.3) * 2.4;
        if (aRun.z > 1.5) {
          p = ${MOUTH};
          if (aRun.z < 2.5) { p += vec3(${AX.toFixed(6)}, ${RISE}, ${AZ.toFixed(6)}) * ${V0.toFixed(1)} * max(a, 0.); vC = vec3(5., 5.2, 6.) * step(0., a) * exp(-a / 6.); least = mix(9., 2.5, clamp(a / 6., 0., 1.)); }
          else if (aRun.z < 3.5) vC = vec3(1.5, 1.6, 2.1) * step(0., a) * exp(-a / .9);
          else {
            float u = mod(uTime, 40.) / ${RUN.toFixed(1)};
            p -= vec3(${AX.toFixed(6)}, ${RISE}, ${AZ.toFixed(6)}) * ${L.toFixed(1)} * (1. - u * u);
            vC = vec3(.9, 1., 1.4) * step(u, 1.) * smoothstep(0., .15, u); least = 13.;
          }
        }
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
        float px = aRun.y * projectionMatrix[1][1] * uView.y * .5 / max(gl_Position.w, 1.);
        gl_PointSize = min(max(px * 2., least), 160.);
        if (aRun.z < 1.5) vC *= clamp(px * 4., .3, 1.);
        if (dot(vC, vC) < 1e-4) gl_Position = vec4(2., 2., 2., 1.);
      }`,
    fragmentShader: 'varying vec3 vC; void main() { float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vC * pow(max(1. - r, 0.), 1.5) * 1.6, 1.); }',
  }));
  for (const m of [ribbon, points]) { m.userData.noShadow = true; m.frustumCulled = false; K.group.add(m); }

  // The wheels give up two thirds of their speed in a shot and win it back before the next. angle is the exact turn
  // since the start, so the motion needs no summing.

  const W = 2.4, LOW = .3, half = (1 + LOW) / 2 * RUN * W, whole = half + (1 + LOW) / 2 * (K.SHOT - RUN) * W;
  const angle = t => {
    const N = Math.floor(t / K.SHOT), u = t - N * K.SHOT, r = K.SHOT - RUN;
    return N * whole + (u < RUN ? W * (u - (1 - LOW) * u * u / 2 / RUN) : half + W * (LOW * (u - RUN) + (1 - LOW) * (u - RUN) ** 2 / 2 / r));
  };
  const m4 = new THREE.Matrix4(), spin = new THREE.Matrix4(), mid = T(150, 0), heart = P(site.x, 0, site.z), CX = X(0), CZ = Z(0);
  let last_ = -1;

  // The works at the breech and the close detail at the rim are never drawn together.

  function step(t, cam) {
    if (t === last_) return;
    last_ = t;
    const u = K.shot(t), N = Math.floor(t / K.SHOT), e = cam.position, far = e.distanceTo(mid);
    works.visible = e.distanceTo(heart) > 1500;
    flywheels.visible = far < 7000;
    const s0 = THREE.MathUtils.clamp((e.x - CX) * AX + (e.z - CZ) * AZ, 0, L), away = Math.hypot(e.x - X(s0), e.y - line(s0), e.z - Z(s0));
    plates.visible = away < 900;
    carriers.visible = away < 2600;
    if (shown !== N) board(N);
    if (flywheels.visible) {
      const a = angle(t);
      for (let i = 0; i < wheels.length; i++) { m4.copy(turn).multiply(spin.makeRotationZ(-a - i * .37)).setPosition(wheels[i]); flywheels.setMatrixAt(i, m4); }
      flywheels.instanceMatrix.needsUpdate = true;
    }
    if (carriers.visible) {
      for (let i = 0; i < CARS; i++) {
        const s = (((i * L / CARS - t * 45) % L) + L) % L;
        carriers.setMatrixAt(i, m4.copy(turn).setPosition(X(s, 7), line(s) - .7, Z(s, 7)));
      }
      carriers.instanceMatrix.needsUpdate = true;
    }

    // The next canister rolls out of the breech house in the last six seconds before its shot.

    const s = u < RUN ? L * (u / RUN) ** 2 : u > 34 ? -34 + 34 * THREE.MathUtils.smoothstep(u, 34, 39) : -34;
    shell.visible = away < 2600;
    shell.position.set(X(s), line(s), Z(s));
    const a = u - RUN, dip = a > 0 ? Math.exp(-a / 7) * Math.sin(a * .9) * .004 : 0;
    muzzle.rotation.z = RISE - dip;
  }
  const size = new THREE.Vector2();
  ribbon.onBeforeRender = (renderer, scene, cam) => { own.uView.value.copy(renderer.getDrawingBufferSize(size)); step(K.light.uTime.value, cam); };

  return {
    // t seconds, dt since the last frame, cam the camera, d its distance from the center.
    // Past the colony's reach from the muzzle, the line of light calls step itself, so the breech keeps running.

    update(t, dt, cam, d) { step(t, cam); },
  };
}
