// Club Luna. Four clear domes hold a lagoon, a bath, a ballroom and an aviary among gene-grown gardens. A skyrunning
// track loops between them with gaps to jump, two frozen waves serve the grav-surfers, and lit hoops mark a hopper race
// over the plain. A garden wall hides the clone servants' quarters. The club and its sports are canon; all shapes are
// INVENTED.
// This file builds its own tube-lev halt. The city's line meets the platform's outer end at [10166, 10184], northwest.

import { SITES } from '../layout.js';
import { figure, hopper, trails } from './arena.js';
import { band, garden, halt, panes, strollers, vault, water } from './tycho.js';
import { ico, oct } from '../solid.js';

export const site = { ...SITES.clubluna, accent: 0x5ff0e0 };

// The domes: center from the site's, radius, height share, light inside.

const LAGOON = [-40, 0, 125, .5, 0xffc88a], BATH = [180, -95, 78, .62, 0x6fe8ff], BALL = [130, 122, 60, .72, 0xffa0d0], AVIARY = [-205, 112, 44, .85, 0xc8ff9a];

// The skyrun's line: x, z and height. GAPS are the jumps, as shares of the lap.

const RUN = [[-60, 160, 18], [36, 150, 30], [130, 208, 46], [226, 152, 32], [240, 44, 22], [150, 20, 40], [90, -62, 30], [76, -172, 54], [-40, -178, 30], [-172, -132, 20], [-228, 0, 38], [-128, 134, 24]], GAPS = [.1, .27, .47, .64, .83], GAP = .011;

// The hopper course: x, z and height of its hoops' line.

const RACE = [[-120, 520, 24], [150, 640, 30], [420, 600, 60], [640, 380, 40], [600, 120, 26], [780, -120, 50], [660, -420, 34], [360, -520, 28], [120, -420, 60], [-140, -560, 34], [-470, -560, 28], [-560, -90, 26], [-690, 160, 56], [-560, 460, 34]];

export default async function build(K) {
  const { THREE, V, HUE, P, at, rnd, ring, TAU, lerp, face } = K, [X, Z] = K.center, Y = at(X, Z), near = K.near(1000), glass = panes(K), G = garden(K), N = garden(K), CREAM = 0x9a978e, WARM = 0xffc27a, AQUA = 0x5ff0ff;
  K.place({
    name: 'Club Luna', kicker: 'Resort and racing club', district: site.district, at: new V(X + 20, Y + 18, Z + 30), look: new V(X + 30, Y + 10, Z + 210), view: { dist: 780, az: 20, pol: 66 },
    text: [
      "Club Luna is a private resort for the Moon's rich, built around sport and warm water. Four clear domes stand among gene-grown gardens. The largest holds a lagoon with sand, islands and a clubhouse whose decks turn like a shell. The others hold a stepped bath, a ballroom with a floor of light and an aviary full of tall trees.",
      'The skyrunning track loops between the domes on pylons, with five gaps that runners clear in a single low-gravity stride. Grav-surfers practice on two great waves of white plascrete, where bands of light climb the face in place of water. Out on the plain, hoppers race through a course of lit hoops, and members bet on them from a glass-roofed stand beside the leaderboard. Clone servants rack the boards, warm the towels and learn the names of the children. They live in a plain gray row to the northwest, behind a planted wall that hides it from the guests.',
    ],
  });

  const disc = (x, z, r, y, h, o, S = K) => S.drum(X + x, y, Z + z, r, r, h, { seg: Math.min(56, Math.max(14, Math.round(r))), ...o });
  const sky = ([x, z, r, h], px, pz) => r * h * Math.sqrt(Math.max(.05, 1 - ((px - x) ** 2 + (pz - z) ** 2) / r / r));

  // ---------- domes ----------

  for (const [i, [x, z, r, h, tint]] of [LAGOON, BATH, BALL, AVIARY].entries()) {
    K.glass(X + x, Z + z, r, { h, y: Y - 1.5, ribs: [28, 20, 16, 12][i], rings: [3, 3, 2, 2][i], tint, glow: i === 2 ? 1.7 : 2.6, ribGlow: .75, collar: 4.4, win: .8, birds: i === 3 ? 1 : 0 });
    disc(x, z, r * .99, Y - 1, 2, { color: 0x465c30 });
    const c = new THREE.Color(tint); K.pool(X + x, Z + z, r * 1.35, i === 2 ? .3 : 1.3, [c.r, c.g, c.b].map(v => .35 + .65 * v));
  }
  const link = (a, b, w) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / d, uz = (b[1] - a[1]) / d, s = a[2] - 3, e = d - b[2] + 3; vault(K, glass, u => ({ x: X + a[0] + ux * lerp(s, e, u), z: Z + a[1] + uz * lerp(s, e, u), nx: -uz, nz: ux }), e - s, w, w * 1.1, Y - .6, { tint: WARM, step: 6 }); K.beam(new V(X + a[0] + ux * s, Y + .6, Z + a[1] + uz * s), new V(X + a[0] + ux * e, Y + .6, Z + a[1] + uz * e), w * 1.8, .8, { color: 0xffdca8, glow: .5 }); };
  link(LAGOON, BATH, 9); link(LAGOON, BALL, 9); link(LAGOON, AVIARY, 8); link(BATH, BALL, 7);

  // The lagoon: a bent sheet of water with sand, islands and the clubhouse on its north shore.

  const sea = water(K), [lx, lz] = LAGOON, blot = (x, z, r, y, o) => K.add(new THREE.CylinderGeometry(r, r, 1, 40).scale(1, 1, .72), { gloss: 0, ...o, at: [X + x, y, Z + z] }), WET = [[lx - 34, 26, 46], [lx + 22, 40, 50], [lx + 58, 14, 34]];
  WET.forEach(([x, z, r], i) => { blot(x, z, r + 6, Y + .72 + i * .02, { color: 0xeadfbd, glow: .12 }); blot(x, z, r, Y + 1.0 + i * .03, { color: 0x0a2c30 }); sea.sheet(36, 3, (u, v) => new V(X + x + Math.cos(u * TAU) * r * v, Y + 1.54 + i * .03, Z + z + Math.sin(u * TAU) * r * v * .72), { tint: 0x1fa8ac }); });
  for (const [x, z, r] of [[lx - 30, 26, 11], [lx + 40, 38, 13]]) { K.add(new THREE.SphereGeometry(r, 20, 6, 0, TAU, 0, Math.PI / 2).scale(1, .3, 1), { color: 0x56793a, at: [X + x, Y + 1.3, Z + z] }); for (let i = 0; i < 4; i++) G.palm(X + x + (rnd() - .5) * r, Y + 1.3 + r * .2, Z + z + (rnd() - .5) * r, 16 + rnd() * 14); }
  for (let i = 0; i < 6; i++) { const x = X + lx + 4 + (i % 3) * 13, z = Z + 58 + Math.floor(i / 3) * 12; near.drum(x, Y + 1.7, z, 4, 4, .5, { seg: 14, color: 0xc9a878 }); near.add(new THREE.ConeGeometry(4.6, 2.8, 10), { color: 0xf0d8a0, glow: .5, at: [x, Y + 6.4, z] }); near.bar(new V(x, Y + 2, z), new V(x, Y + 5.6, z), .2); figure(near, K, x + 1.8, Y + 2.2, z, rnd() * TAU, { color: 0xf4f0e6, trim: AQUA }); }

  // The clubhouse: open decks that turn as they climb, like a shell.

  for (let i = 0; i < 7; i++) {
    const a = i * .5 + .3, r = 34 - i * 3.9, x = lx - 6 + Math.cos(a) * i * 2.6, z = -62 + Math.sin(a) * i * 2.6, y = Y + 1 + i * 5.4;
    disc(x, z, r - 3.4, y - .3, 5.2, { color: 0xffc880, glow: .62 }); disc(x, z, r, y + 4.6, .8, { color: CREAM, gloss: .4 });
    K.drum(X + x, y + 4.8, Z + z, r + .3, r + .3, .4, { seg: Math.max(14, Math.round(r)), open: true, color: WARM, glow: 2, kind: 6 });
    await K.rest();
    for (let k = 0; k < 14; k++) { const b = k / 14 * TAU; K.box(X + x + Math.cos(b) * (r - 3.3), y, Z + z + Math.sin(b) * (r - 3.3), .5, 4.6, .5, { color: 0x4a3a2c, yaw: b }); if (k % 2 && i < 6) G.bush(X + x + Math.cos(b) * (r - 1.4), y + 5.4, Z + z + Math.sin(b) * (r - 1.4), 1.3); }
  }
  K.letters('CLUB LUNA', { at: new V(X + lx, Y + 13, Z + LAGOON[2] + 5), yaw: 0, size: 9, mode: 'lit', color: 0xffe9c8, track: .12 });
  for (const k of [-34, -17, 17, 34]) K.bar(new V(X + lx + k, Y - 1, Z + LAGOON[2] + 4.4), new V(X + lx + k, Y + 9, Z + LAGOON[2] + 4.4), .4, { color: CREAM });

  // The bath: stepped pools round a tower of falling water.

  const [bx, bz] = BATH;
  [[58, 3], [44, 7], [30, 12], [16, 18]].forEach(([r, h], i) => { disc(bx, bz, r, Y + .8, h, { color: 0xf0ece0, gloss: .3 }); sea.disc(X + bx, Y + h + 1.1, Z + bz, r - 1.4, { tint: 0x2ab0c4, k: 1.1 }); K.drum(X + bx, Y + .9, Z + bz, r + .3, r + .3, h - .8, { seg: Math.min(56, Math.max(14, r)), open: true, color: 0x8fe8ff, glow: .16 + i * .16 }); });
  disc(bx, bz, 3, Y + 18, 21, { color: 0xbff4ff, glow: 1.3, kind: 6 });

  // The ballroom: a floor of light under hanging lamps. The aviary: tall trees and perches.

  const [dx, dz] = BALL, [ax, az] = AVIARY;
  K.hole(X + dx, Z + dz, 57); disc(dx, dz, 57.6, Y + .7, 1, { color: 0x3a2434 });
  [[56, 51, 7], [50.4, 45, 4.4], [44.4, 37, 2.2]].forEach(([r0, r1, h], k) => {
    band(K, THREE, X + dx, Z + dz, r1, r0, 0, TAU, Y + .5, Y + h, { color: [0x5a3148, 0x6a3a50, 0x3c2438][k], gloss: .3 }, 48);
    K.drum(X + dx, Y + h - .45, Z + dz, r1 - .08, r1 - .08, .3, { seg: 48, open: true, color: 0xffb0d8, glow: 1.3 }); K.drum(X + dx, Y + h + 1, Z + dz, r1 + .3, r1 + .3, .16, { seg: 48, open: true, color: 0xf0c890, glow: .25 });

    // Tables with a lamp each, and guests beside them.

    const n = [26, 22, 18][k]; for (let i = 0; i < n; i++) { const a = (i + .5) / n * TAU + k, r = (r0 + r1) / 2, x = X + dx + Math.cos(a) * r, z = Z + dz + Math.sin(a) * r; if (i % 6 === 5) { G.bush(x, Y + h, z, 1.5); continue; }
      near.drum(x, Y + h, z, .5, 1.1, 1.1, { seg: 10, color: 0xe8d8d0 }); near.drum(x, Y + h + 1.1, z, .3, .2, .6, { seg: 6, color: 0xffcf90, glow: 1.6 });
      for (const e of [-1, 1]) if (rnd() < .8) figure(near, K, x - Math.sin(a) * 1.9 * e, Y + h, z + Math.cos(a) * 1.9 * e, face(Math.sin(a) * e, -Math.cos(a) * e), { s: 1.35, color: [0xf4f0e6, 0x3a2f4a, 0xd84a6a, 0x4a86a8][Math.floor(rnd() * 4)], trim: WARM, glow: .15 }); }
  });

  // The dance floor: rings of tiles that light in turn. In sunlight they glow low enough to keep their pattern.

  { const floor = new THREE.Mesh(new THREE.CircleGeometry(36.6, 56).rotateX(-Math.PI / 2).translate(X + dx, Y + 2.05, Z + dz), K.lit(new THREE.MeshStandardMaterial({ color: 0x1c0f1a, roughness: .35 }), { key: 'ballroom', pools: 0, emit: `
      vec2 q = vWP.xz - vec2(${(X + dx).toFixed(1)}, ${(Z + dz).toFixed(1)}); float r = length(q) / 3.05, i = floor(r), n = max(1., floor(6.2832 * (i + .5))), a = (atan(q.y, q.x) / 6.2832 + .5) * n, id = floor(a);
      vec2 f = vec2(fract(r), fract(a)), w = fwidth(vec2(r, r)) * 1.2 + .05; float tile = smoothstep(0., w.x, min(min(f.x, 1. - f.x), min(f.y, 1. - f.y)) - .03);
      float h = fract(sin(i * 12.98 + id * 78.23) * 4375.5), beat = pow(.5 + .5 * sin(uTime * 1.6 - i * .7 + h * 1.4), 3.), petal = .5 + .5 * cos(atan(q.y, q.x) * 6. + uTime * .35 - r * .5);
      vec3 c = mix(mix(vec3(.62, .05, .3), vec3(.85, .34, .1), h * h), vec3(.32, .08, .62), petal * .8);
      totalEmissiveRadiance += c * (.07 + tile * (.16 + .75 * beat)) * mix(.42, 1., uNight);` }));
    floor.userData.noShadow = true; K.group.add(floor); }

  // The band plays on a round stage under a shell of light.

  disc(dx, dz, 7.5, Y + 1.8, 1.5, { color: 0x2a1c2c, gloss: .6 }); K.drum(X + dx, Y + 2.9, Z + dz, 7.6, 7.6, .3, { seg: 32, open: true, color: 0xffd0a0, glow: 1.6 });
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, x = X + dx + Math.cos(a) * 4.6, z = Z + dz + Math.sin(a) * 4.6; figure(near, K, x, Y + 3.3, z, face(Math.cos(a), Math.sin(a)), { s: 1.5, color: 0xf4f0e6, trim: 0xffd27a, glow: .3, arms: 1 }); K.bar(new V(x, Y + 3.3, z), new V(X + dx + Math.cos(a) * 1.6, Y + 13, Z + dz + Math.sin(a) * 1.6), .16, { color: 0xffc890, glow: .8, seg: 5 }); }
  K.add(new THREE.TorusGeometry(2.6, .3, 6, 24).rotateX(Math.PI / 2), { color: 0xffe0b8, glow: 1.6, at: [X + dx, Y + 13, Z + dz] });
  for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 4 + i * 1.1, y = Y + 14 + (i * 7 % 12) + (1 - r / 34) * 10; K.add(oct(1.5, 1), { color: 0xffe0b8, glow: 3, kind: 6, at: [X + dx + Math.cos(a) * r, y, Z + dz + Math.sin(a) * r] }); }
  for (let i = 0; i < 18; i++) { const a = i * 2.39996, r = 5 + 7.6 * Math.sqrt(i), x = ax + Math.cos(a) * r, z = az + Math.sin(a) * r; G.tree(X + x, Y + 1, Z + z, Math.min(26, sky(AVIARY, x, z) * .82), [0x4f9a3c, 0x7fbf50, 0x3f8a58]); G.fern(X + x + 2, Y + 1, Z + z, 3); }

  // Planting in the big dome and the bath.

  const wet = (x, z) => WET.some(([a, b, r]) => Math.hypot(x - a, (z - b) / .72) < r + 7) || Math.hypot(x - lx + 6, z + 62) < 38;
  await K.rest();
  for (let i = 0, n = 0; i < 900 && n < 150; i++) { const a = rnd() * TAU, r = 118 * Math.sqrt(rnd()), x = lx + Math.cos(a) * r, z = lz + Math.sin(a) * r; if (wet(x, z)) continue; const h = Math.min(30, sky(LAGOON, x, z) * .8) * (.6 + rnd() * .4); n++; if (n % 5 < 2) G.palm(X + x, Y + 1, Z + z, h); else if (n % 5 === 2) G.tree(X + x, Y + 1, Z + z, h * .8, n % 3 ? undefined : [0xe88aa0, 0xf2b8c0]); else (n % 5 === 3 ? G.bush : G.fern)(X + x, Y + 1, Z + z, 2.4 + rnd() * 2); }
  ring(26, a => { const r = 67; G.palm(X + bx + Math.cos(a) * r, Y + 1, Z + bz + Math.sin(a) * r, 12 + rnd() * 5); });

  // ---------- skyrunning ----------

  const run = new THREE.CatmullRomCurve3(RUN.map(([x, z, h]) => new V(X + x, Y + h, Z + z)), true), LAP = run.getLength(), STEPS = Math.round(LAP / 7), gap = u => GAPS.some(g => u > g && u < g + GAP), side = u => { const t = run.getTangentAt(u % 1); return new V(-t.z, 0, t.x).normalize(); };
  for (let i = 0; i < STEPS; i++) {
    const u = i / STEPS, w = (i + 1) / STEPS; if (gap(u) || gap(w)) continue;
    const a = run.getPointAt(u), b = run.getPointAt(w % 1), s = side(u), t = side(w);
    await K.rest();
    K.beam(a, b, 7, .8, { color: 0xb4bcc0, gloss: .4 }); K.beam(a.clone().add(new V(0, -1.1, 0)), b.clone().add(new V(0, -1.1, 0)), 2.2, 1.6, { color: 0x9aa3a8, gloss: .5 });
    for (const k of [-3.7, 3.7]) K.beam(a.clone().addScaledVector(s, k).add(new V(0, .5, 0)), b.clone().addScaledVector(t, k).add(new V(0, .5, 0)), .35, .7, { color: AQUA, glow: 2.6, kind: 6, px: 1.4, sr: .3 });
    if (i % 7 === 3) { const g = at(a.x, a.z); K.spindle(new V(a.x, g - 1, a.z), a.clone().add(new V(0, -1.6, 0)), 1.1, { color: CREAM, gloss: .4 }); for (const k of [-1, 1]) K.bar(new V(a.x, lerp(g, a.y, .62), a.z), a.clone().addScaledVector(s, k * 3.2).add(new V(0, -.5, 0)), .35, { color: CREAM }); K.pool(a.x, a.z, 24, .55, [.5, .95, 1]); }
  }
  for (const g of GAPS) for (const [u, c] of [[g - .002, 0xffb040], [g + GAP + .002, 0x5fff9a]]) { const p = run.getPointAt((u + 1) % 1), s = side((u + 1) % 1); for (const k of [-1, 1]) { K.bar(p.clone().addScaledVector(s, k * 4), p.clone().addScaledVector(s, k * 4.6).add(new V(0, 9, 0)), .35, { color: c, glow: 2.4, kind: 6 }); K.beacon(p.clone().addScaledVector(s, k * 4.6).add(new V(0, 9.6, 0)), c, { size: 1, mode: 'pulse', rate: .5 }); } }

  // ---------- grav-surfing ----------

  // A wave: its face curls up and over along a bent crest. wave(u, v) runs along the crest and up the face.

  const waves = [[190, 318, .35, 150, 30], [40, 330, .1, 110, 22]].map(([x, z, yaw, L, H]) => {
    const g = at(X + x, Z + z) - 1, c = Math.cos(yaw), s = Math.sin(yaw);
    return (u, v, off = 0) => { const h = H * (.12 + .88 * Math.sin(Math.PI * Math.min(1, u * 1.08)) ** .7), a = v * 2.75, l = (u - .5) * L, b = 14 * Math.sin(Math.PI * u) - h * (Math.sin(a) * .95 - .55 * (1 - v)) + off * Math.sin(a), y = h * (1 - Math.cos(a)) * .62 + off * Math.cos(a); return new V(X + x + l * c - b * s, g + y + .8, Z + z + l * s + b * c); };
  });
  const deep = new THREE.Color(0x1f8fb8), foam = new THREE.Color(0xf6fbff), mix = new THREE.Color();
  for (const w of waves) for (const off of [-1.6]) {
    const n = 44, m = 14, pos = [], col = [], idx = [];
    for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const p = w(i / n, j / m, off); pos.push(p.x, p.y, p.z); mix.copy(deep).lerp(foam, off ? .85 : Math.min(1, .12 + (j / m) ** 1.5)); col.push(mix.r, mix.g, mix.b); if (i < n && j < m) { const a = i * (m + 1) + j, b = a + m + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    K.add(g, { gloss: .5, kind: 6, glow: off ? .08 : .22 });
  }
  // The waves never move, but bands of light climb their faces, darker in the troughs and thick with foam at the lip.

  const face3 = new THREE.MeshStandardMaterial({ color: 0x0c2c3c, roughness: .3, vertexColors: true, side: THREE.DoubleSide }), wavy = { p: [], n: [], u: [] };
  for (const [wi, w] of waves.entries()) { const n = 72, m = 22, g = new THREE.BufferGeometry(), p = [], u = [], idx = []; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const q = w(i / n, j / m); p.push(q.x, q.y, q.z); u.push(i / n * (wi ? 11 : 15), j / m, wi * 3.1); if (i < n && j < m) { const a = i * (m + 1) + j, b = a + m + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); } }
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(u, 3)); g.setIndex(idx); g.computeVertexNormals(); wavy.p.push(g.toNonIndexed()); }
  K.lit(face3, { key: 'club wave', pools: 0, emit: `
    vec3 k = vColor; float px = length(fwidth(vWP));
    float bend = .05 * sin(k.x * .62 + k.z) + .025 * sin(k.x * 1.37 - uTime * .25) + .012 * sin(k.x * 3.3 + uTime * .4), v = k.y + bend, run = v * 5. - uTime * .55 + k.z;
    float band_ = pow(.5 + .5 * sin(run * 6.2832), 3.), fine = pow(.5 + .5 * sin(v * 95. + 2.2 * sin(k.x * 2.6 + uTime * .3) - uTime * 1.1), 6.) * (1. - smoothstep(.3, 1.4, px));
    float lace = cell(floor(vec2(k.x * 9. + sin(v * 30.) * .6, v * 34. - uTime * 1.2))), foam = smoothstep(.68, 1., k.y) * (.45 + .55 * step(.42, lace));
    vec3 sea = mix(vec3(.004, .035, .085), vec3(.02, .3, .42), smoothstep(.05, .85, k.y));
    vec3 lightUp = sea * (.55 + 1.5 * band_) + vec3(.15, .65, .8) * fine * (.12 + .4 * band_) + vec3(.72, .92, 1.) * foam * .8;
    float rim2 = pow(max(1. - abs(dot(normalize(vWN), normalize(cameraPosition - vWP))), 0.), 3.);
    diffuseColor.rgb = vec3(.05, .16, .2); totalEmissiveRadiance = (lightUp + vec3(.1, .4, .5) * rim2 * .4) * mix(.75, 1., uNight);` });
  for (const g of wavy.p) { const o = new THREE.Mesh(g, face3); K.group.add(o); }

  // The boarding deck at the foot: a rack of boards, steps, a lit runout, and surfers who wait their turn.

  for (const [wi, w] of waves.entries()) {
    const a = w(.5, 0), b = w(.5, .12), d = new V(a.x - b.x, 0, a.z - b.z).normalize(), s = new V(d.z, 0, -d.x), o = a.clone().addScaledVector(d, 34), y = at(o.x, o.z) + 1.6, yaw = face(d.x, d.z), q = (f, k, h = 0) => new V(o.x + d.x * f + s.x * k, y + h, o.z + d.z * f + s.z * k), bx = (S, f, k, h, W, H, D, c) => { const p = q(f, k, h); S.box(p.x, p.y, p.z, W, H, D, { yaw, ...c }); };
    bx(K, 0, 0, -3, 44, 3, 13, { color: 0x9a8a6c, kind: 2 }); for (const e of [-6.6, 6.6]) bx(K, e, 0, -.4, 44, .4, .3, { color: AQUA, glow: 2 });
    for (let i = 0; i < 4; i++) for (const e of [-1, 1]) bx(near, -7.4 - i * 1.1, e * 12, -.5 - i * .4, 7, .4, 1.1, { color: 0xb9b0a0 });
    for (let i = 0; i < 16; i++) { const k = -17 + i * 2.2, c = [0xff6a4a, 0xffd23a, 0x5ff0ff, 0xf4f4f4, 0xd08aff][(i * 3 + wi) % 5]; near.add(new THREE.CapsuleGeometry(.55, 3, 3, 8).scale(1, 1, .28).rotateY(-yaw), { color: c, glow: .5, at: q(4.6, k, 2.4) }); } for (const h of [.9, 3.2]) near.bar(q(4.9, -18.5, h), q(4.9, 18.5, h), .14, { color: CREAM });
    for (let i = 0; i < 6; i++) { const p = q(-1.5 + i % 2 * 3, -15 + i * 5.6); figure(near, K, p.x, p.y, p.z, yaw + Math.PI + i % 3 * .5, { s: 1.5, color: [0xff6a4a, 0x2b4a6a, 0xf4f0e6][i % 3], trim: AQUA, arms: i % 2, glow: .4 }); }
    for (let k = -3; k <= 3; k++) for (let i = 0; i < 6; i++) { const f = -11 - i * 3.6, p = q(f, k * (2.2 + i * .9)); p.y = at(p.x, p.z) + .3; K.box(p.x, p.y, p.z, .5, .2, 2.2, { yaw, color: k ? 0x3fb0e0 : 0xdffbff, glow: 1.6 }); }
    for (const e of [-1, 1]) { const p = q(0, e * 21); K.bar(p, p.clone().add(new V(0, 9, 0)), .25, { color: CREAM }); K.beacon(p.clone().add(new V(0, 9.6, 0)), AQUA, { size: 1.1, mode: 'pulse', rate: .4, phase: e }); K.pool(p.x, p.z, 30, .9, [.5, .95, 1]); }
  }

  for (const w of waves) { for (const [v, c] of [[1, 0xdffbff], [0, AQUA]]) for (let i = 0; i < 30; i++) K.bar(w(i / 30, v, .25), w((i + 1) / 30, v, .25), v === 1 ? .4 : .22, { color: c, glow: 1.1, kind: 6, px: 1.2 }); const p = w(.5, 0); K.pool(p.x, p.z, 70, .7, [.45, .85, 1]);

    await K.rest();

    // Foam of plascrete balls rides the lip, ribs brace the back, and lit ripples run out from the foot.

    for (let i = 0; i < 90; i++) { const u = .06 + i / 90 * .88, q = w(u, 1 + rnd() * .03, -.8), r = (.5 + rnd() * 1.1) * (.4 + Math.sin(Math.PI * u) * .7); K.add(ico(r, 0), { color: 0xd8e2e6, glow: .4, kind: 6, at: [q.x, q.y, q.z] }); }
    for (let i = 1; i < 12; i++) for (let j = 0; j < 9; j++) K.beam(w(i / 12, j / 9, -2.3), w(i / 12, (j + 1) / 9, -2.3), .7, 1.3, { color: 0xb9c2c6, gloss: .4 });
    for (let k = 0; k < 4; k++) for (let i = 0; i < 24; i++) { const f = j => { const u = .06 + j / 24 * .88, a = w(u, 0), b = w(u, .12), d = new V(a.x - b.x, 0, a.z - b.z).normalize().multiplyScalar(5 + k * 8 + 1.6 * Math.sin(u * 20 + k * 2)); return a.add(d).setY(at(a.x, a.z) + .5); }; K.beam(f(i), f(i + 1), .5 - k * .08, .3, { color: [0xdffbff, AQUA, 0x3fb0e0, 0x2f7fb0][k], glow: 1.8 - k * .3, kind: 6 }); }
  }
  { const x = X + 262, z = Z + 250; K.glass(x, z, 17, { h: .6, tint: AQUA, glow: 2.4, ribs: 12, rings: 1 }); disc(262, 250, 16, at(x, z) - .3, 1.6, { color: 0xd8c4a0 }); for (let i = 0; i < 12; i++) K.box(x - 9 + i * 1.6, at(x, z) + 1.2, z - 5, .5, 5.6, 1.3, { color: [0xff6a4a, 0xffd23a, AQUA, 0xf4f4f4][i % 4], glow: .4 }); K.tube([[x - 12, z - 12], [X + dx + 42, Z + dz + 44]], 2.2, { windows: true, nodes: false, bandColor: AQUA }); }

  // ---------- hopper racing ----------

  const race = new THREE.CatmullRomCurve3(RACE.map(([x, z, h]) => P(X + x, h, Z + z)), true), COURSE = race.getLength(), HOOPS = 22, rings = [];
  for (let i = 0; i < HOOPS; i++) {
    const u = i / HOOPS, p = race.getPointAt(u), t = race.getTangentAt(u), s = new V(-t.z, 0, t.x).normalize(), up = new V().crossVectors(s, t).normalize(), r = i ? 14 : 20, c = i ? [HUE.ruby, HUE.emerald][i % 2] : 0xfff0c0, g = at(p.x, p.z);
    const q = (k, e = 0) => { const a = k / 6 * TAU + Math.PI / 6; return p.clone().addScaledVector(s, Math.cos(a) * (r + e)).addScaledVector(up, Math.sin(a) * (r + e)); };
    for (let k = 0; k < 6; k++) { K.beam(q(k, .9), q(k + 1, .9), 2.2, 1.4, { color: 0xe6ebee, gloss: .5 }); }
    rings.push(new THREE.Matrix4().makeBasis(s.clone().multiplyScalar(r / 14), up.clone().multiplyScalar(r / 14), t).setPosition(p));
    for (const k of [3, 5]) { const a = q(k, 1), b = new V(a.x, at(a.x, a.z) - 1, a.z); if (a.y > b.y + 2) K.bar(b, a, .7, { color: 0xb8bfc4, gloss: .4 }); }
    K.pool(p.x, p.z, 46, .75, i % 2 ? [.4, 1, .6] : [1, .4, .4]);
    if (g < p.y) for (let k = 1; k < 5; k++) for (const e of [-1, 1]) { const m = race.getPointAt((u + k / 5 / HOOPS) % 1), w = race.getTangentAt((u + k / 5 / HOOPS) % 1), x = m.x - w.z * 16 * e, z = m.z + w.x * 16 * e; K.beacon(P(x, .6, z), e > 0 ? HUE.emerald : HUE.ruby, { size: .8, mode: 'chase', rate: .5, phase: -k / 5 }); }
  }

  const hoops = K.copies(S => { for (let k = 0; k < 6; k++) { const q = (i, e) => new V(Math.cos(i / 6 * TAU + Math.PI / 6) * e, Math.sin(i / 6 * TAU + Math.PI / 6) * e, 0); S.bar(q(k, 13.5), q(k + 1, 13.5), .5, { color: 0xffffff, glow: 2.4, seg: 6 }); S.beam(q(k, 15.4), q(k + 1, 15.4), .3, 2.4, { color: 0xffffff, glow: .7 }); } }, rings);
  hoops.frustumCulled = false; rings.forEach((_, i) => hoops.setColorAt(i, new THREE.Color(0xffffff)));

  // The stand at the start hoop: three steps of seats under a tilted glass roof.

  { const x = X - 110, z = Z + 474, g = at(x, z);
    for (let i = 0; i < 4; i++) { K.box(x, g - 1, z - i * 7, 92 - i * 4, 3.4 + i * 3.2, 7, { color: 0xe8e2d4, kind: 4 }); K.box(x, g + 2.6 + i * 3.2, z - i * 7 + 3, 90 - i * 4, .4, .4, { color: WARM, glow: 2, kind: 6 }); for (let k = 0; k < 22 - i; k++) if (rnd() < .7) figure(near, K, x - 40 + k * 3.7, g + 2.4 + i * 3.2, z - i * 7 - 1, 0, { s: 1.6, glow: .45, color: [0xf4f0e6, 0x7a2f4a, 0x2b4a6a, 0xd8b04a][k % 4], trim: 0xffe9b0 }); }
    glass.grid(12, 4, (u, v) => new V(x + (u - .5) * 100, g + 15 + v * 12 + 3 * Math.sin(Math.PI * v), z + 10 - v * 40), WARM, 1.4);
    for (let i = 0; i <= 8; i++) K.beam(new V(x - 50 + i * 12.5, g - 1, z - 30), new V(x - 50 + i * 12.5, g + 27, z - 30), 1.2, 1.6, { color: CREAM }), K.beam(new V(x - 50 + i * 12.5, g + 27, z - 30), new V(x - 50 + i * 12.5, g + 15, z + 10), .9, 1.2, { color: CREAM });
    K.pool(x, z, 85, 1.1, [1, .82, .52]); K.tube([[x + 20, z - 32], [X + lx + 20, Z + 176], [X + lx + 6, Z + LAGOON[2] + 4]], 2.6, { windows: true, bandColor: WARM }); }

  // ---------- the start ----------

  // A gantry of five lamps counts the pack in, a leaderboard glows over the stand, and the pits line the lawn behind.

  const g0 = race.getPointAt(0), t0 = race.getTangentAt(0), s0 = new V(-t0.z, 0, t0.x).normalize(), COUNT = [];
  for (const e of [-1, 1]) { const f = g0.clone().addScaledVector(s0, e * 30), y = at(f.x, f.z); K.lattice(new V(f.x, y - 1, f.z), new V(f.x, g0.y + 27, f.z), { w: 2.6, r: .24, color: 0x9fa6ac }); K.drum(f.x, y - 1, f.z, 5, 4, 2.4, { seg: 8, color: CREAM, kind: 4 }); K.beacon(new V(f.x, g0.y + 28.5, f.z), 0xfff0c0, { size: 1.6, mode: 'pulse', rate: .5 }); }
  K.lattice(g0.clone().addScaledVector(s0, -30).setY(g0.y + 26), g0.clone().addScaledVector(s0, 30).setY(g0.y + 26), { w: 3, r: .26, color: 0x9fa6ac });
  for (let i = -2; i <= 2; i++) { const p = g0.clone().addScaledVector(s0, i * 7).setY(g0.y + 23.4); COUNT.push(new THREE.Matrix4().makeTranslation(p.x, p.y, p.z)); K.box(p.x, p.y - 2.2, p.z, 5, 4.6, 1.2, { color: 0x20242a, yaw: face(t0.x, t0.z) }); }
  const count = K.copies(S => S.add(new THREE.SphereGeometry(1.7, 12, 8), { color: 0xffffff, glow: 3 }), COUNT, { moving: true });
  COUNT.forEach((_, i) => count.setColorAt(i, new THREE.Color(0x400800)));
  { const x = X - 110, z = Z + 441, y = at(X - 110, Z + 474) + 37; K.box(x, y, z, 74, 25, 1.4, { color: 0x14181e, gloss: .5 }); for (const e of [0, 25]) K.box(x, y + e - .4, z + .5, 75.4, .8, 1.6, { color: AQUA, glow: 1.8 }); for (const e of [-30, -10, 10, 30]) K.bar(new V(x + e, y - 22, z), new V(x + e, y, z), .5, { color: CREAM });
    ['LAP 31   LUNA CUP', '1 ORSOLA   0.0', '2 TAMURA   0.4', '3 MBEKI   0.9'].forEach((w, i) => K.letters(w, { at: new V(x, y + 19.6 - i * 5.8, z + .8), yaw: 0, size: i ? 3.6 : 4.2, mode: 'holo', color: [0x9ff4ff, 0xff5a4a, 0xffc23a, 0x5aff9a][i], glow: 1.4 })); }
  for (let i = 0; i < 6; i++) {
    const x = X + 6 + i * 19, z = Z + 432 + i * 6, y = at(x, z) - .3, c = [0xff5a4a, 0xffc23a, 0x5aff9a, 0x5ab0ff, 0xd08aff, 0xf4f4f4][i], yaw = -.3, q = (f, s) => [x - Math.sin(yaw) * f + Math.cos(yaw) * s, z + Math.cos(yaw) * f + Math.sin(yaw) * s], put = (S, f, s, h, w, t, d, o) => S.box(q(f, s)[0], y + h, q(f, s)[1], w, t, d, { yaw, ...o });
    put(K, 6, 0, -.6, 19.4, 1.2, 34, { color: 0x4a4d51, kind: 2 }); put(K, -7, 0, .6, 17.6, 9, 1, { color: CREAM, kind: 4 }); for (const e of [-8.6, 8.6]) put(K, -1, e, .6, .8, 9, 13, { color: CREAM, kind: 4 }); put(K, 0, 0, 9.4, 19, 1, 16, { color: 0x8f9498, gloss: .4 }); put(K, 8.1, 0, 9.3, 19, 1.3, .4, { color: c, glow: 2.2 }); put(K, -6.3, 0, 2, 15, 5.6, .3, { color: 0xffe2b0, glow: .7 });
    if (i % 2 === 0) hopper(near, K, q(4, 0)[0], y + .7, q(4, 0)[1], yaw, { s: 1.2, color: c, trim: WARM }); else put(near, 13, 0, .65, 12, .1, 12, { color: c, glow: .25 });
    for (let k = 0; k < 4; k++) { put(near, -5, -6 + k * 3.6, .7, 1.8, 1.6 + k % 2 * 1.4, 1.2, { color: [0xc23a3a, 0x3a4a5a][k % 2], kind: 2 }); const p = q(9 + k * 2, k % 2 ? 6 : -6.4); if (k < 3) figure(near, K, p[0], y + .7, p[1], yaw + k * 2, { s: 1.35, color: c, trim: 0xffffff, arms: k % 2, glow: .3 }); }
    K.pool(q(12, 0)[0], q(12, 0)[1], 26, .7);
  }

  // Dashes of light on the dust mark the course between its hoops.

  for (let i = 0; i < 260; i++) { const u = i / 260, a = race.getPointAt(u), b = race.getPointAt((u + .0017) % 1), t = race.getTangentAt(u); for (const e of [-1, 1]) { const f = p => P(p.x - t.z * 15 * e, .35, p.z + t.x * 15 * e); K.beam(f(a), f(b), .9, .3, { color: e > 0 ? HUE.emerald : HUE.ruby, glow: 1.8, px: 1 }); } }

  // Lamp-lit walks join the domes, the stand and the surf, with silver shrubs along them and benches in the bays.

  for (const way of [[[-60, 128], [-70, 250], [-105, 430]], [[-20, 128], [40, 230], [90, 290], [150, 372]], [[-105, 330], [-20, 300], [40, 240]], [[190, 200], [240, 232]]]) {
    const c = new THREE.CatmullRomCurve3(way.map(([x, z]) => new V(X + x, 0, Z + z))), L = c.getLength(), n = Math.round(L / 6);
    for (let i = 0; i < n; i++) { const a = c.getPointAt(i / n), b = c.getPointAt((i + 1) / n), t = c.getTangentAt(i / n), y = p => at(p.x, p.z) + .15; K.beam(a.clone().setY(y(a)), b.clone().setY(y(b)), 5.4, .5, { color: i % 2 ? 0x8a857a : 0x7c776d, kind: 2 });
      await K.rest();
      const e = i % 2 ? 1 : -1, l = P(a.x - t.z * 3.6 * e, 0, a.z + t.x * 3.6 * e); if (i % 3 === 0) { near.bar(l, l.clone().add(new V(0, 3.6, 0)), .12, { color: CREAM }); K.beacon(l.clone().add(new V(0, 4, 0)), 0xffd9a0, { size: .7 }); if (i % 6 === 0) K.pool(l.x, l.z, 22, .8); } else for (let k = 0; k < 3; k++) { const x = a.x - t.z * (5 + k * 2) * e, z = a.z + t.x * (5 + k * 2) * e; N.lunar(x, at(x, z), z, 1.8 + rnd() * 2.4); }
      if (i % 9 === 4) { near.box(l.x, l.y + .5, l.z, 3, .4, 1, { color: 0xc9a878, yaw: face(t.x, t.z) + Math.PI / 2 }); near.box(l.x, l.y, l.z, 2.4, .5, .6, { color: CREAM, yaw: face(t.x, t.z) + Math.PI / 2 }); } }
  }

  // ---------- grounds ----------

  // The servants' row stands behind a planted wall to the northwest, lit by two bare lamps.

  for (let i = 0; i < 7; i++) K.hall(X - 330 + i * 27, Z - 236 + i * 5, 42, .18, { color: 0x6f6c66 });
  K.tube([[X - 310, Z - 208], [X - 200, Z - 200], [X + lx - 92, Z - 90]], 1.9, { color: HUE.patch, kind: 5, band: 0, bandColor: HUE.dust });
  for (const x of [-290, -210]) { const p = P(X + x, 0, Z - 200); K.bar(p, p.clone().add(new V(0, 9, 0)), .25); K.beacon(p.clone().add(new V(0, 9.4, 0)), 0xcfe0ff, { size: .9 }); K.pool(p.x, p.z, 44, .5, [.75, .88, 1]); }
  band(K, THREE, X + lx, Z, 196, 199, Math.PI + .28, Math.PI * 1.5 - .28, Y - 6, Y + 9, { color: CREAM, kind: 4 }, 22);
  band(K, THREE, X + lx, Z, 195.6, 195.8, Math.PI + .28, Math.PI * 1.5 - .28, Y + 7.6, Y + 8.1, { color: 0xffb0a0, glow: 1.8, kind: 6 }, 22);

  // Lunar foliage in long curved beds round the domes.

  for (const [r0, r1, a0, a1] of [[182, 192, Math.PI + .32, Math.PI * 1.5 - .32], [140, 150, 1.95, 2.5], [140, 152, 1.0, 1.35], [138, 148, 4.5, 5.2], [164, 172, 3.05, 3.4]]) {
    band(K, THREE, X + lx, Z, r0, r1, a0, a1, Y - 5, Y + 1, { color: 0xb9b3a6, kind: 2 }, 12); const m = (r0 + r1) / 2, a = (a0 + a1) / 2; K.pool(X + lx + Math.cos(a) * m, Z + Math.sin(a) * m, 60, .8, [1, .62, .56]);
    await K.rest();
    for (let i = 0; i < (a1 - a0) * 60; i++) { const b = lerp(a0, a1, rnd()), r = lerp(r0 + 1, r1 - 1, rnd()); N.lunar(X + lx + Math.cos(b) * r, Y + .9, Z + Math.sin(b) * r, 2.6 + rnd() * 3); }
  }

  // The members' pads on the south lawn, and the tube-lev halt, whose walk goes round the servants' row.

  for (const [x, z, r, l] of [[-200, 236, 25, 'emerald'], [-262, 214, 17, 'white'], [-150, 268, 17, 'white'], [-300, 262, 17, 'ruby']]) { const T = K.pad(X + x, Z + z, r, { light: l, mark: 'h' }); K.pool(X + x, Z + z, r * 1.9, .9, [.9, 1, .9]); if (r < 20) hopper(K, K, X + x, T + .25, Z + z, rnd() * TAU, { s: 1.15, color: [0xf4f1e8, 0x2b3038, 0xc23a3a][Math.abs(x) % 3], trim: AQUA }); }
  K.tube([[X - 196, Z + 212], [X + ax + 4, Z + az + 44]], 2.4, { windows: true, nodes: false, bandColor: WARM });
  halt(K, X - 318, Z - 300, face(-1, -1), WARM);
  K.tube([[X - 300, Z - 282], [X - 366, Z - 170], [X - 262, Z - 100], [X + lx - 118, Z - 44]], 2.8, { windows: true, bandColor: WARM, ends: false });

  G.into(K); N.into(K, { glow: .6, gloss: .2 });
  glass.mesh();

  // ---------- players ----------

  const lane = (...w) => w.map(([x, z]) => P(X + x, .4, Z + z)), people = strollers(K, [
    { at: lane([-64, 140], [-70, 250], [-104, 425]) }, { at: lane([-104, 425], [-70, 250], [-20, 140]), phase: .9, color: 0xd8b04a }, { at: lane([-22, 134], [40, 230], [90, 290], [148, 368]), phase: .4, color: 0x7a2f4a },
    { at: lane([148, 368], [90, 290], [40, 230]), phase: 1.4, color: 0x2b4a6a }, { at: lane([-105, 330], [-20, 300], [40, 240]), phase: .7 }, { at: lane([10, 456], [60, 470], [112, 488]), phase: .2, color: 0xff6a4a }, { at: lane([112, 484], [50, 466], [0, 450]), phase: 1.2, color: 0x5ab0ff },
  ].map(w => ({ v: 1.5, ...w })), { s: 1.6, dist: 1500 });
  sea.mesh();

  // Runners lap the track in long strides and leap its gaps. Surfers climb and drop on the waves. Five hoppers race as a
  // pack, and each hoop flashes when they go through.

  const RUNNERS = 6, SURF = 6, FLY = 5, m4 = new THREE.Matrix4(), qt = new THREE.Quaternion(), one = new V(), p = new V(), q = new V(), t3 = new V(), ZERO = new V(), UP = new V(0, 1, 0), turn = new THREE.Matrix4(), blank = n => Array.from({ length: n }, () => new THREE.Matrix4()), tone = new THREE.Color(), SUITS = [0xff7a5a, 0x5ff0ff, 0xffd23a, 0xf4f4f4, 0xd08aff, 0x7aff9a];

  // A body from joints, facing +z: hip to knees, feet, elbows and hands. legs and arms are [z, y] pairs, left then right.

  const body = (S, hip, lean, legs, arms) => {
    const w = { color: 0xffffff, glow: .7, seg: 6, open: false }, H = new V(0, hip, 0), C = new V(0, hip + .62, lean); S.bar(H, C, .17, { ...w, r1: .22 }); S.add(new THREE.SphereGeometry(.17, 8, 6), { color: 0xffe9c8, glow: 1.6, at: [0, hip + .98, lean * 1.35] }); S.box(0, hip + .3, -.12, .32, .4, .16, { color: 0xffc27a, glow: 2.4 });
    legs.forEach(([kz, ky, fz, fy], i) => { const x = i ? .12 : -.12, k = new V(x, ky, kz); S.bar(new V(x, hip, 0), k, .1, { ...w, r1: .08 }); S.bar(k, new V(x, fy, fz), .08, { ...w, r1: .05 }); });
    arms.forEach(([ez, ey, hz, hy], i) => { const x = i ? .28 : -.28, e = new V(x * 1.2, ey, ez); S.bar(new V(x, hip + .56, lean), e, .06, w); S.bar(e, new V(x, hy, hz), .05, w); });
  };
  const strideA = K.copies(S => body(S, .95, .22, [[.42, .72, .3, .28], [-.12, .5, -.62, .38]], [[-.2, 1.2, .1, 1.05], [.45, 1.25, .68, 1.5]]), blank(RUNNERS), { moving: true }), strideB = K.copies(S => body(S, 1, .22, [[-.12, .5, -.62, .4], [.42, .74, .32, .3]], [[.45, 1.3, .68, 1.55], [-.2, 1.2, .1, 1.08]]), blank(RUNNERS), { moving: true });
  const boards = K.copies(S => { S.add(new THREE.CapsuleGeometry(.36, 2, 3, 10).rotateX(Math.PI / 2).scale(1, .25, 1), { color: 0xffffff, glow: .5, at: [0, .12, 0] }); for (const e of [-1, 1]) S.box(e * .37, .08, 0, .07, .1, 2.2, { color: 0xffffff, glow: 4 }); S.box(0, -.12, 0, .5, .06, 2, { color: 0x8ff4ff, glow: 3 }); body(S, .85, .3, [[.5, .62, .55, .2], [-.4, .55, -.55, .2]], [[.6, 1.35, 1, 1.45], [-.3, 1.4, -.65, 1.5]]); }, blank(SURF), { moving: true });
  for (let i = 0; i < 6; i++) { strideA.setColorAt(i, tone.set(SUITS[i])); strideB.setColorAt(i, tone); boards.setColorAt(i, tone.set(SUITS[(i + 2) % 6])); }
  const RACERS = [0xff5a4a, 0xffc23a, 0x5aff9a, 0x5ab0ff, 0xd08aff], ships = K.copies(S => { hopper(S, K, 0, -3, 0, 0, { s: 1.3, color: 0xffffff, trim: 0xffffff }); for (const e of [-1, 1]) S.bar(new V(e * 3, .9, -4.2), new V(e * 3, .9, -8.6), .9, { r1: .1, color: 0xffe0b0, glow: 4, seg: 8 }); }, blank(FLY), { moving: true });
  RACERS.forEach((c, i) => ships.setColorAt(i, tone.set(c)));
  const tails = trails(K, [...Array(RUNNERS).fill(0x8ff4ff), ...Array(SURF).fill(0xffd27a), ...RACERS], 30);
  const runner = (i, t, o) => { const u = (((t * 13 / LAP + i / RUNNERS + .013 * i * i) % 1) + 1) % 1; run.getPointAt(u, o); o.y += .5; for (const g of GAPS) { const k = (u - g + .004) / (GAP + .008); if (k > 0 && k < 1) o.y += 18 * k * (1 - k); } return o; };
  const surfer = (i, t, o) => { const w = waves[i % 2], a = t * (.16 + i * .013) + i * 2.1; return o.copy(w(.5 + .4 * Math.sin(a), .42 + .34 * Math.sin(a * 3.1 + i), .5)); };
  const share = (i, t) => (((t * 58 / COURSE - i * .0045 + .003 * Math.sin(t * .17 + i * 2.3)) % 1) + 1) % 1;
  const flyer = (i, t, o) => { race.getPointAt(share(i, t), o); const a = i * 1.26 + t * .3; o.x += Math.cos(a) * 7; o.y += Math.sin(a * 1.3) * 5; return o; };
  const point = (f, i, t, mesh, k, s, roll = 0) => { f(i, t, p); f(i, t + .1, q); t3.subVectors(q, p).normalize(); qt.setFromRotationMatrix(turn.lookAt(t3, ZERO, UP)); if (roll) qt.multiply(bank.setFromAxisAngle(FORE, roll)); mesh.setMatrixAt(k, m4.compose(p, qt, one.setScalar(s))); }, bank = new THREE.Quaternion(), FORE = new V(0, 0, 1);

  // Couples turn on the ballroom floor, and long low-gravity steps lift them off it.

  const PAIRS = 34, CLOTHES = [0xf4f0e6, 0xff7aa8, 0x6ad8ff, 0xffc870, 0xb08aff], dance = K.copies(S => { figure(S, K, 0, 0, -.55, 0, { s: 1.6, color: 0xffffff, trim: WARM, arms: 1, glow: .28 }); figure(S, K, 0, 0, .55, Math.PI, { s: 1.5, color: 0xffffff, trim: AQUA, arms: 1, glow: .28 }); }, blank(PAIRS), { moving: true });
  for (let i = 0; i < PAIRS; i++) dance.setColorAt(i, tone.set(CLOTHES[i % 5]));
  const couple = (i, t) => { const r = 10.5 + 24 * Math.sqrt((i + .5) / PAIRS), a = i * 2.39996 + t * (.09 - r * .0012), up = Math.max(0, Math.sin(t * 1.1 + i * 1.3)); return m4.makeRotationY(t * (.7 + i % 3 * .12) + i).setPosition(X + dx + Math.cos(a) * r, Y + 2.1 + 1.5 * up * up, Z + dz + Math.sin(a) * r); };
  return {
    update(t, dt, cam, d, off) {
      dance.visible = d < 1300; if (dance.visible) { for (let i = 0; i < PAIRS; i++) dance.setMatrixAt(i, couple(i, t)); dance.instanceMatrix.needsUpdate = true; }
      const on = d < 3600; for (const o of [tails.mesh, strideA, strideB, boards, ships]) o.visible = on;
      if (!on) return;
      const grow = 1.3 + 1.7 * THREE.MathUtils.smoothstep(off, 250, 1100);
      for (let i = 0; i < RUNNERS; i++) { const a = Math.sin(t * 8 + i) > 0; point(runner, i, t, strideA, i, a ? grow : 0); point(runner, i, t, strideB, i, a ? 0 : grow); tails.put(i, (j, o) => runner(i, t - j * .16, o), cam, .5 * grow); }
      for (let i = 0; i < SURF; i++) { point(surfer, i, t, boards, i, grow * 1.2, .5 * Math.sin(t * .5 + i)); tails.put(RUNNERS + i, (j, o) => surfer(i, t - j * .16, o), cam, .5 * grow); }
      for (let i = 0; i < FLY; i++) { point(flyer, i, t, ships, i, 1.15, .35 * Math.sin(t * .6 + i * 1.7)); tails.put(RUNNERS + SURF + i, (j, o) => flyer(i, t - .1 - j * .11, o), cam, 1.1 * grow); }
      for (let i = 0; i < HOOPS; i++) { let f = 0; for (let k = 0; k < FLY; k++) { const e = ((share(k, t) - i / HOOPS) % 1 + 1) % 1 * COURSE; f = Math.max(f, Math.exp(-e / 40)); } hoops.setColorAt(i, tone.set(i ? [HUE.ruby, HUE.emerald][i % 2] : 0xfff0c0).multiplyScalar((i ? .55 : .28) + 2.2 * f)); }

      // The start lamps go red one by one as the pack comes round, then all green.

      const left = (1 - share(0, t)) * COURSE / 58, gone = share(0, t) * COURSE / 58; for (let i = 0; i < 5; i++) count.setColorAt(i, tone.set(gone < 6 ? 0x2cff8a : left < 6 - i ? 0xff2a1a : 0x240604));
      for (const o of [strideA, strideB, boards, ships]) o.instanceMatrix.needsUpdate = true;
      hoops.instanceColor.needsUpdate = count.instanceColor.needsUpdate = true; people(t, d);
    },
  };
}
