// Clarke Tower. One slender tower of dark glass stands alone on the plain. Three white blades rise from the ground, twist
// round the shaft and close over a lit glass crown like a bud. A private pad reaches out halfway up. The name is canon;
// the tower and everything round it are INVENTED.
// This file builds its own tube-lev halt. The city's line meets the platform's outer end at [-13199, -4500], east.

import { SITES } from '../layout.js';
import { figure, hopper } from './arena.js';
import { band, garden, halt, haze, panes, strollers, water } from './tycho.js';
import { trails, rover, live, air } from './arena.js';
import { foliage, drops } from './sunwoods.js';
import { grove } from './jinteki.js';

export const site = { ...SITES.clarke, accent: 0xffd49a };

// Heights run as u, a share of TALL. SHAFT and BLADE give radii in meters at u. OPEN lists the open floors: from u, to u, what is there.

const TALL = 430, SHAFT = [[0, 27], [.1, 21], [.35, 16], [.6, 14], [.8, 16], [.92, 22], [1, 28]], BLADE = [[0, 108], [.02, 84], [.05, 60], [.09, 42], [.14, 31], [.35, 19], [.6, 17], [.8, 19.5], [.92, 26], [1, 34], [1.06, 39], [1.12, 36], [1.18, 25], [1.24, 9], [1.27, 3]], OPEN = [[.115, .16, 'lobby'], [.33, .37, 'garden'], [.455, .49, 'bar'], [.62, .66, 'garden'], [.79, .835, 'pool']], DECKS = OPEN.filter(o => o[2] === 'garden');

// The homes. pane(a, b, y0, y1, home, bay) adds a wall of glass from a to b, seen from its left. Three bays share a room.
// The shader looks into rooms 7 m deep: a back wall with shelves, art or a screen, furniture, lamps, curtains and people.

function homes(K) {
  const { THREE } = K, pos = [], nor = [], at = [], who = [];
  return {
    pane(a, b, y0, y1, home, bay) {
      const dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz) || 1, h = y1 - y0;
      for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { pos.push(a.x + dx * u, y0 + h * v, a.z + dz * u); nor.push(-dz / L, 0, dx / L); at.push(((bay % 3) + u) * L, v * h); who.push(L, h, home, Math.floor(bay / 3)); }
    },
    mesh() {
      const g = new THREE.BufferGeometry();
      for (const [k, a, n] of [['position', pos, 3], ['normal', nor, 3], ['aAt', at, 2], ['aWho', who, 4]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n));
      const m = K.lit(new THREE.MeshStandardMaterial({ color: 0x10161c, roughness: .9, side: THREE.DoubleSide }), {
        key: 'clarke homes', pools: 0, head: 'varying vec2 vAt; varying vec4 vWho;', emit: `
          vec3 N = normalize(vWN), E = normalize(vWP - cameraPosition);
          if (dot(N, E) > 0.) N = -N;
          vec3 T = normalize(vec3(N.z, 0., -N.x));
          float W = vWho.x * 3., Hh = vWho.y, px = length(fwidth(vAt)), sharp = 1. - smoothstep(.35, 1.5, px);
          vec2 id = vWho.zw + vec2(3., 11.); float a = cell(id), b = cell(id + 7.3), c = cell(id + 15.1), d = cell(id + 23.7);
          vec3 lamp = a < .5 ? vec3(1., .72, .42) : a < .7 ? vec3(1., .85, .66) : a < .85 ? vec3(.62, .8, 1.) : vec3(1., .5, .34);
          float on = b < .16 ? .07 : .6 + .5 * b;
          float dn = max(-dot(E, N), .1), dt = dot(E, T), dy = E.y;
          float tx = (dt > 0. ? W - vAt.x : vAt.x) / max(abs(dt), .001), ty = (dy > 0. ? Hh - vAt.y : vAt.y) / max(abs(dy), .001), tz = 7. / dn, t = min(tx, min(ty, tz));
          vec2 q = vec2(vAt.x + dt * t, vAt.y + dy * t); float deep = t * dn;
          vec3 wall = mix(vec3(.5, .42, .36), vec3(.34, .4, .46), step(.6, c)), I = wall * (.34 + .3 * q.y / Hh);

          // Back wall: books on lit shelves, a big picture, or a screen that flickers.

          if (t == tz) {
            float u = q.x / W;
            if (c < .4) { vec2 s = vec2(q.x / .42, q.y / 1.05), i = floor(s); float in_ = step(.12, u) * step(u, .88) * step(q.y, 5.2); I = mix(I, mix(vec3(.05, .035, .03), .25 + .75 * vec3(cell(i), cell(i + 3.), cell(i + 9.)), step(fract(s.y), .35 + .4 * cell(i + 5.))) * .55 + vec3(.5, .32, .16) * smoothstep(.75, 1., fract(s.y)), in_); }
            else if (c < .7) { vec2 p = (q - vec2(W * (.3 + .4 * d), 3.)) / vec2(2.2, 1.3); if (max(abs(p.x), abs(p.y)) < 1.) { float r = length(p + vec2(d - .5, b - .5)); I = mix(vec3(d, .25 + .4 * b, .7 - .5 * d), vec3(.95, .85, .7), step(.45, fract(r * 1.6 + d))) * .9; } }
            else { vec2 p = (q - vec2(W * .5, 2.7)) / vec2(2.6, 1.4); float f = .55 + .45 * sin(uTime * 3.1 + a * 40.) * sin(uTime * 7.7 + b * 30.); if (max(abs(p.x), abs(p.y)) < 1.) I = mix(vec3(.2, .5, 1.1), vec3(1., .55, .7), cell(floor(p * 2.) + floor(uTime * .7 + a * 9.))) * (.6 + .7 * f); else I += vec3(.1, .2, .4) * f * exp(-1.5 * max(abs(p.x) - 1., abs(p.y) - 1.)); }
          } else if (t == ty) {
            if (dy > 0.) { float cove = smoothstep(.5, .1, abs(abs(q.x / W - .5) - .36) * 6.); I = wall * .8 + lamp * cove * 1.6; }
            else I = vec3(.2, .13, .08) * (.8 + .3 * step(.5, fract(q.x * .8))) + lamp * .2;
          }

          // Furniture stands in a plane halfway in: a sofa or a table, a plant, a lamp on a stem.

          vec2 m = vec2(vAt.x + dt * 3.4 / dn, vAt.y + dy * 3.4 / dn);
          float seat = W * (.3 + .34 * d), lampX = W * (.12 + .7 * b);
          if (deep > 3.4 && m.x > 0. && m.x < W) {
            float x = abs(m.x - seat), sofa = max(step(x, 2.3) * step(m.y, .8), step(x, 2.1) * step(m.y, 1.5)) * step(0., m.y);
            I = mix(I, mix(vec3(.3, .09, .08), vec3(.1, .2, .27), step(.5, d)) * (.5 + .5 * m.y), sofa);
            I = mix(I, vec3(.05, .04, .035), step(abs(m.x - lampX), .06) * step(m.y, 2.9));
            vec2 s = (m - vec2(lampX, 3.2)) / vec2(.6, .42); I = mix(I, lamp * 1.6, step(max(abs(s.x) + .25 * s.y, abs(s.y)), 1.));
            I += lamp * .9 * exp(-.55 * dot(m - vec2(lampX, 3.), m - vec2(lampX, 3.)));
            float leaf = length((m - vec2(W - 1.1, 2.)) / vec2(.9, 1.3)); I = mix(I, vec3(.06, .17, .07) * (1. + cell(floor(m * 5.))), step(leaf + .3 * sin(atan(m.y - 2., m.x - W + 1.1) * 9.), .8));
          }

          // People walk slowly to and fro behind the glass, or stand and look out.

          vec2 h = vec2(vAt.x + dt * 1.6 / dn, vAt.y + dy * 1.6 / dn);
          for (int i = 0; i < 2; i++) { float s = cell(id + float(i) * 31. + 2.), go = W * (.5 + .36 * sin(uTime * (.05 + .06 * s) + s * 50.)); vec2 p = h - vec2(go, 0.); float man = max(step(abs(p.x), .3 - .04 * p.y) * step(p.y, 2.) * step(0., p.y), step(length((p - vec2(0., 2.35)) / vec2(.24, .3)), 1.)); if (s > .45 && deep > 1.6) I = mix(I, vec3(.05, .04, .05) + lamp * .08, man); }

          // Curtains hang at the ends of a room, and some are drawn across it.

          float side = min(vAt.x, W - vAt.x), hem = d > .8 ? W * .32 : .35 + 1.5 * b, cloth = step(side, hem) * step(.3, c + a * .5), fold = .6 + .4 * sin(vAt.x * 9. + sin(vAt.y * .6) * .8);
          I = mix(I, mix(vec3(.8, .66, .5), lamp, .4) * fold * (.3 + .22 * vAt.y / Hh), cloth * .85);

          // Frames, then the sky in the glass.

          float edge = max(step(vWho.x * .5 - abs(mod(vAt.x, vWho.x) - vWho.x * .5), .1), max(step(vAt.y, .16), step(Hh - vAt.y, .22)));
          vec3 far_ = lamp * (.24 + .3 * cell(id + floor(vAt.x / vWho.x) + 40.)) * mix(1.25, .75, vAt.y / Hh);
          I = mix(far_, I * mix(vec3(1.), lamp * 1.25, .6) * 1.1, sharp) * on;
          I = mix(I, vec3(.02), edge * sharp);
          totalEmissiveRadiance += I * mix(.68, 1.05, uNight) + vec3(.1, .15, .24) * pow(1. - dn, 4.);`,
      });
      const was = m.onBeforeCompile;
      m.onBeforeCompile = s => { was(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aAt; attribute vec4 aWho; varying vec2 vAt; varying vec4 vWho;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = aAt; vWho = aWho;'); };
      const mesh = new THREE.Mesh(g, m); K.group.add(mesh); return mesh;
    },
  };
}

// The court's water: dark, lit from its rims, with slow rings round each jet. It shows the tower as one long streak that
// the ripples break up. jets are [x, z] points; r0 and r1 are the radii of the water's rims.

function mirror(K, { tower: [tx, ty, tz, tr, th], jets, r0, r1 }) {
  const { THREE } = K, pos = [], n = jets.length;
  return {
    sheet(a0, a1) { const N = 28, M = 6, p = (i, j) => { const a = a0 + (a1 - a0) * i / N, r = r0 + (r1 - r0) * j / M; return [tx + Math.cos(a) * r, ty + 1.72, tz + Math.sin(a) * r]; }; for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) pos.push(...p(i, j), ...p(i, j + 1), ...p(i + 1, j), ...p(i + 1, j), ...p(i, j + 1), ...p(i + 1, j + 1)); },
    mesh() {
      const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => i % 3 === 1 ? 1 : 0), 3));
      const m = K.lit(new THREE.MeshStandardMaterial({ color: 0x04080b, roughness: .9, side: THREE.DoubleSide }), {
        key: 'clarke court', pools: 0, head: `uniform vec4 uTower; uniform vec3 uRim; uniform vec2 uJet[${n}];`, emit: `
          vec3 E = normalize(vWP - cameraPosition); vec2 w = vWP.xz; float px = length(fwidth(w)), fine = 1. - smoothstep(.4, 3., px);
          vec2 s = vec2(sin(w.x * .23 + uTime * .45 + sin(w.y * .16)), sin(w.y * .27 - uTime * .38 + sin(w.x * .19))) * .5 + fine * .5 * vec2(sin(w.x * 1.1 + w.y * .5 - uTime * .9), sin(w.y * 1.3 - w.x * .4 + uTime * .8));
          float ringed = 0.; for (int i = 0; i < ${n}; i++) { vec2 d = w - uJet[i]; float r = length(d), k = sin(r * 1.1 - uTime * 1.6) * exp(-r * .1); s += d / max(r, .5) * k * 1.2; ringed += max(k, 0.); }
          vec3 N = normalize(vec3(s.x * .035, 1., s.y * .035)), R = reflect(E, N);
          float fr = .06 + .94 * pow(1. - max(dot(-E, N), 0.), 3.), R0 = length(w - uTower.xz), rim = exp(-(R0 - uRim.x) * .22) + exp(-(uRim.y - R0) * .22);
          vec2 q = w * .4 + s; float web = pow(1. - abs(sin(q.x + sin(q.y * 1.3)) * cos(q.y * .9 + sin(q.x))), 6.);
          vec3 C = vec3(.006, .035, .05) + vec3(.02, .16, .2) * (rim * .8 + .1) * (.7 + .9 * web * fine) + vec3(.35, .24, .12) * rim * .35 + vec3(.12, .2, .24) * ringed * .35;
          float flat_ = max(length(R.xz), .001); vec2 dir = R.xz / flat_, to = uTower.xz - w; float along = dot(to, dir), off = abs(to.x * dir.y - to.y * dir.x), h = vWP.y + R.y / flat_ * along - uTower.y;
          if (along > 0.) {
            float up = clamp(h / uRim.z, 0., 1.), wide = uTower.w * mix(1.5, 1., up), storey = .7 + .3 * smoothstep(-.3, .3, sin(h * .748 + s.x * 1.6)) * fine;
            C += vec3(1., .58, .26) * (exp(-pow((off + s.x * 3.) / wide * 1.5, 2.)) * storey * .55 + exp(-off / 45.) * .06) * smoothstep(-6., 12., h) * (1. - .85 * smoothstep(uRim.z * .5, uRim.z * 1.15, h)) * (.35 + .65 * fr);
            C += vec3(1., .8, .52) * exp(-pow(off / 34., 2.) - pow((h - uRim.z * 1.1) / 46., 2.)) * 1.5 * (.35 + .65 * fr);
          }
          C += vec3(.6, .72, 1.) * smoothstep(.988, .9995, dot(R, normalize(uEarth))) * .8;
          totalEmissiveRadiance += C * mix(.8, 1., uNight);`,
      });
      m.userData.uniforms = { uTower: { value: new THREE.Vector4(tx, ty, tz, tr) }, uRim: { value: new THREE.Vector3(r0, r1, th) }, uJet: { value: jets.map(([x, z]) => new THREE.Vector2(x, z)) } };
      const was = m.onBeforeCompile;
      m.onBeforeCompile = s => { was(s); s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular = min(reflectedLight.directSpecular * .25, vec3(.08));'); };
      const mesh = new THREE.Mesh(g, m); mesh.userData.noShadow = true; K.group.add(mesh); return mesh;
    },
  };
}

export default async function build(K) {
  const { THREE, V, HUE, P, at, rnd, ring, TAU, lerp, face } = K, [X, Z] = K.center, Y = at(X, Z), near = K.near(900), glass = panes(K), flats = homes(K), glowing = haze(K), G = garden(K), leaves = foliage(K), D = drops(K), F = live(K), A = air(K), cherry = grove(K, 900), N = garden(K), WARM = 0xffc27a, WHITE = 0x7f7d78, WALK = 0, wx = Math.cos(WALK), wz = Math.sin(WALK), walk = (r, side = 0) => [X + wx * r - wz * side, Z + wz * r + wx * side];
  K.place({
    name: 'Clarke Tower', kicker: 'Residence on the plain', district: site.district, at: new V(X, Y + 235, Z), view: { dist: 780, az: 4, pol: 80 },
    text: [
      'Clarke Tower is a luxury apartment tower that stands alone on the plain, with one home to a floor. Three white blades rise from the ground, twist around a slim shaft of dark glass and close over a lit crown. A pulse of light climbs them, and pilots can pick out the tower from far away. The residents also own the plain around it, and the only neighbors they have allowed are a ring of villas under small garden domes.',
      'Trees and bamboo grow on two open floors of the shaft, and the crown has a pool where the waves rise slowly and stand taller than the swimmers. Residents land on a pad at the end of a long arm halfway up, so many of them never see the lobby. Their guests take the spur line from the Docklands and walk in. The doorman turns away anyone who is not on his list.',
    ],
  });

  // Planting: loose shrubs, trees with leaf crowns, and bamboo. They replace the round clumps of the resort's garden.

  const GREEN = [0x5c9a44, 0x86bd58, 0x3f7f3a, 0xa8d070], ROSE = [0xe88aa8, 0xf6b4c6, 0xd86a8a];
  G.bush = (x, y, z, r = 2.4) => leaves.clump(new V(x, y + r * .4, z), r * .8, r * .6, 9, rnd() < .25 ? ROSE : GREEN, .5);
  G.tree = (x, y, z, h = 13) => { const a = rnd() * TAU; G.stem(x, y, z, x, y + h * .72, z, h * .022, 0x7a6248); for (let i = 0; i < 3; i++) { const q = i ? h * .16 : 0; leaves.clump(new V(x + Math.cos(a + i * 2.6) * q, y + h * (.9 - i * .14), z + Math.sin(a + i * 2.6) * q), h * .17, h * .1, 12, GREEN, .5); } };
  const bamboo = (x, y, z, h, n = 5) => { for (let i = 0; i < n; i++) { const a = rnd() * TAU, r = Math.sqrt(rnd()) * h * .12, H = h * (.7 + rnd() * .3), px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, lx = px + (rnd() - .5) * h * .14, lz = pz + (rnd() - .5) * h * .14; G.stem(px, y, pz, lx, y + H, lz, h * .011, 0x9cc25a); for (let k = 0; k < 7; k++) { const u = .42 + k * .09; G.blade(lerp(px, lx, u), y + H * u, lerp(pz, lz, u), rnd() * TAU, h * .15, h * .03, h * .07, h * .017, 0x7fb84a, 0xb8e070, 2); } } };

  // A smooth curve through a table of [u, r].

  const curve = tab => { const c = new THREE.CatmullRomCurve3(tab.map(([u, r]) => new V(u, r, 0)), false, 'centripetal').getPoints(240); return u => { let i = 1; while (i < c.length - 1 && c[i].x < u) i++; const a = c[i - 1], b = c[i]; return lerp(a.y, b.y, Math.min(1, Math.max(0, (u - a.x) / (b.x - a.x || 1)))); }; };
  // The walk to the halt leaves at bearing WALK, midway between two blades.

  const R = curve(SHAFT), B = curve(BLADE), twist = u => u * 1.5 + WALK + Math.PI / 3, H = u => Y + u * TALL, pt = (r, a, u, dy = 0) => new V(X + Math.cos(a) * r, H(u) + dy, Z + Math.sin(a) * r);
  const skin = (u, a, g = 0) => pt((R(u) + g) * (1 + .09 * Math.cos(3 * (a - twist(u)))), a, u);
  const sheet = (n, m, f, o) => { const pos = [], idx = []; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const p = f(i / n, j / m); pos.push(p.x, p.y, p.z); if (i < n && j < m) { const a = i * (m + 1) + j, b = a + m + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); K.add(g, o); };

  // ---------- shaft ----------

  const parts = [...OPEN, [1]].map(([a], i) => [i ? OPEN[i - 1][1] : 0, a]);
  const FLOOR = 8.4 / TALL, SEG = 21, LAMPS = [0xffc27a, 0xffe2b0, 0xff9f6a, 0xffd0c0, 0xcfe0ff, 0xffb45a, 0xf0c8ff];
  let storey = 0;
  for (const [a, b] of parts) {
    sheet(Math.round((b - a) * 60), 42, (i, j) => skin(lerp(a, b, i), j * TAU, -1.6), { color: 0x141b22, gloss: .6 });
    for (let u = a; u < b - FLOOR * .6; u += FLOOR, storey++) {
      const plant = storey % 9 === 8, y0 = H(u) + .7, y1 = H(u) + 7.6, hue = LAMPS[storey * 3 % 7], at2 = (j, g) => skin(u + FLOOR / 2, j / SEG * TAU, g);

      // Every ninth storey is plant: dark, with upright louvers.

      if (plant) { for (let j = 0; j < 63; j++) { const p = at2(j / 3, .4); p.y = y0 - .7; K.beam(p, p.clone().setY(y1 + .8), .5, 1, { color: 0x3a4046, gloss: .5 }); } continue; }

      // One home to a storey: a deep terrace, a full wall of glass, a rail, and what its owner put outside.

      const shy = storey * 5 % 7 === 0;
      for (let j = 0; j < SEG; j++) flats.pane(at2(j + 1, -.9), at2(j, -.9), y0, y1, storey + (shy ? 200 : 0), j);
      await K.rest();
      const lip = (g0, g1, dy0, dy1, o, S = K) => { const p = []; for (let j = 0; j < 42; j++) { const [A, B, C, D] = [skin(u, j / 42 * TAU, g0), skin(u, (j + 1) / 42 * TAU, g0), skin(u, (j + 1) / 42 * TAU, g1), skin(u, j / 42 * TAU, g1)]; A.y = B.y = H(u) + dy0; C.y = D.y = H(u) + dy1; for (const q of [A, B, C, A, C, D]) p.push(q.x, q.y, q.z); } S.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)), o); };
      lip(-1.6, 2.2, .7, .7, { color: 0x4f4b44, gloss: 0 }); lip(-1.6, 2.2, -.1, -.1, { color: 0x6a6862, kind: 6, glow: .16, gloss: 0 }); lip(2.2, 2.2, -.1, .7, { color: 0x6f6d68, kind: 6, glow: .14, gloss: 0 }); lip(2.1, 2.1, .8, 2, { color: 0x4f6474, kind: 6, glow: .5, gloss: 0 }, near); lip(2.24, 2.24, .1, .3, { color: hue, glow: .8, kind: 6 });
      await K.rest();
      for (let k = 0; k < 9; k++) { const c = (k + storey * .37) * SEG / 9, p = at2(c, 1); p.y = H(u) + .7; if (storey % 3 === 0) G.bush(p.x, p.y, p.z, 1.1 + rnd() * .7); else if (storey % 3 === 1 && k % 2) G.palm(p.x, p.y, p.z, 5.4); else if (k % 4 === storey % 4) figure(near, K, p.x, p.y, p.z, face(p.x - X, p.z - Z), { s: 1.2, color: [0xe9e4da, 0xb04a5a, 0x3f6a9a][k % 3], glow: .3 }); else if (k % 3 === 0) near.drum(p.x, p.y, p.z, .3, .3, .5, { seg: 6, color: hue, glow: 3 }); }
    }
    for (const u of [a, b]) { sheet(1, 42, (i, j) => { const p = skin(u, j * TAU, .8); if (!i) { p.x = X; p.z = Z; } return p; }, { color: WHITE, gloss: .4 }); for (const off of [-1.4, .2]) sheet(1, 42, (i, j) => { const p = skin(u, j * TAU, 1); p.y += off + i * 1.1; return p; }, { color: WARM, glow: 2, kind: 6 }); }
  }

  // Lit seams run up the shaft between the blades.

  ring(3, a => { for (let i = 0; i < 60; i++) { const u = i / 60, w = (i + 1) / 60; if (OPEN.some(([p, q]) => w > p && u < q)) continue; K.bar(skin(u, a + twist(u) + Math.PI / 3, .5), skin(w, a + twist(w) + Math.PI / 3, .5), .4, { color: WARM, glow: 1.2, px: 1, kind: 6 }); } });

  // The garden floors: the shaft narrows to its core behind clear glass, with trees all round.

  for (const [a, b] of DECKS) {
    ring(3, t => { const p = pt(R(a) - 4.4, t + .2, a, 1); cherry.tree(p.x, p.y, p.z, 10); });
    sheet(1, 20, (i, j) => pt(5.5, j * TAU, lerp(a, b, i)), { color: 0xffd9a4, glow: .42 });
    glass.grid(3, 42, (i, j) => skin(lerp(a, b, i), j * TAU, -.4), 0xd8ff9a, 2);
    for (let i = 0; i < 16; i++) { const t = i / 16 * TAU, p = pt(R(a) - 4, t, a, 1); if (i % 2) bamboo(p.x, p.y, p.z, 10, 4); else G.fern(p.x, p.y, p.z, 3.4); }
  }

  // The other open floors: a sky lobby with a hall of hanging lights, a double-height bar, and a pool whose ripples play
  // on the ceiling over it.

  const tide = water(K), GUEST = [0xe9e4da, 0xb04a5a, 0x3f6a9a, 0xd8a040, 0x2f8f78];
  for (const [a, b, kind] of OPEN) {
    if (kind === 'garden') continue;
    const y = H(a) + 1, top = H(b) - 1.6, r = Math.min(R(a), R(b)) - .6, tint = { lobby: 0xffc88a, bar: 0xff6a4a, pool: 0x4ad8e8 }[kind], guest = (t, q, yaw, o = {}) => figure(near, K, X + Math.cos(t) * q, y, Z + Math.sin(t) * q, yaw ?? face(Math.cos(t), Math.sin(t)), { s: 1.3, color: GUEST[Math.floor(rnd() * 5)], trim: 0xffe9b0, glow: .3, ...o });
    glass.grid(3, 42, (i, j) => skin(lerp(a, b, i), j * TAU, -.2), kind === 'pool' ? 0x9fe8ff : 0xffe0b0, 1.6);
    await K.rest();
    for (let j = 0; j < 14; j++) { const t = j / 14 * TAU; K.bar(skin(a, t, -.1), skin(b, t, -.1), .22, { color: 0xcfc8ba, gloss: .6 }); }
    if (kind === 'lobby') {
      K.drum(X, y - .3, Z, r, r, .35, { seg: 40, color: 0xb9ad98, gloss: .7, glow: .12 }); sheet(1, 24, (i, j) => pt(5.5, j * TAU, lerp(a, b, i)), { color: 0xc89a62, glow: .4 });
      for (let i = 0; i < 40; i++) { const t = i * 2.39996, q = 7 + (r - 9) * Math.sqrt(i / 40), l = 3 + 4 * (.5 + .5 * Math.sin(i * 1.3)); near.bar(new V(X + Math.cos(t) * q, top, Z + Math.sin(t) * q), new V(X + Math.cos(t) * q, top - l, Z + Math.sin(t) * q), .04, { color: 0xe0ad58, seg: 3 }); K.add(new THREE.OctahedronGeometry(.5, 0).scale(.8, 1.7, .8), { color: 0xffe6b8, glow: 2.6, at: [X + Math.cos(t) * q, top - l, Z + Math.sin(t) * q] }); }
      ring(3, t => { near.add(new THREE.CylinderGeometry(3, 3, 1.4, 14, 1, false, 0, 2.2).rotateY(-t), { color: 0x4a2f22, gloss: .5, at: [X + Math.cos(t) * 9, y + .7, Z + Math.sin(t) * 9] }); guest(t, 8.4); bamboo(X + Math.cos(t + 1) * (r - 2.6), y, Z + Math.sin(t + 1) * (r - 2.6), 9, 5); });
    } else if (kind === 'bar') {
      K.drum(X, y - .3, Z, r, r, .35, { seg: 40, color: 0x2a1a18, gloss: .8, glow: .1 }); K.drum(X, y, Z, 5.4, 5.4, top - y, { seg: 24, color: 0x1c1210 });
      for (let v = 0; v < 6; v++) { K.add(new THREE.CylinderGeometry(5.9, 5.9, .12, 30, 1, true), { color: 0xff9a5a, glow: 1.6, at: [X, y + 2.2 + v * 1.5, Z] }); for (let i = 0; i < 34; i++) { const t = (i + v * .4) / 34 * TAU; near.drum(X + Math.cos(t) * 5.8, y + 2.3 + v * 1.5, Z + Math.sin(t) * 5.8, .16, .1, .9, { seg: 5, color: [0xffa63a, 0x6ad0a0, 0xe8e0ff, 0xe0405a, 0x5aa0e0][(i * 3 + v) % 5], glow: .9 }); } }
      band(K, THREE, X, Z, 8, 9, 0, TAU, y, y + 1.5, { color: 0x6a2f22, gloss: .6 }, 30); K.add(new THREE.CylinderGeometry(9.05, 9.05, .16, 30, 1, true), { color: 0xff7a4a, glow: 1.8, at: [X, y + .3, Z] });
      ring(12, (t, i) => { near.drum(X + Math.cos(t) * 10, y, Z + Math.sin(t) * 10, .35, .35, .9, { seg: 8, color: 0xc99a4a, gloss: .7 }); if (i % 3) guest(t + .05, 10.2, face(-Math.cos(t), -Math.sin(t))); K.box(X + Math.cos(t) * 8.6, top - 3.4, Z + Math.sin(t) * 8.6, .5, .8, .5, { color: 0xffb070, glow: 3 }); near.bar(new V(X + Math.cos(t) * 8.6, top, Z + Math.sin(t) * 8.6), new V(X + Math.cos(t) * 8.6, top - 2.6, Z + Math.sin(t) * 8.6), .04, { seg: 3, color: 0x3a2a20 }); });
    } else {
      K.drum(X, y - .3, Z, r, r, .6, { seg: 40, color: 0xe4dccb, gloss: .4, glow: .1 }); tide.sheet(44, 6, (u, v) => new V(X + Math.cos(u * TAU) * lerp(6, r - 4.6, v), y + .5, Z + Math.sin(u * TAU) * lerp(6, r - 4.6, v)), { tint: 0x28c4dc, k: 1.1, swell: .3 });
      tide.sheet(44, 4, (u, v) => new V(X + Math.cos(u * TAU) * lerp(5.6, r, v), top + .6, Z + Math.sin(u * TAU) * lerp(5.6, r, v)), { tint: 0x7ae8f4, k: 1.5 }); sheet(1, 24, (i, j) => pt(5.5, j * TAU, lerp(a, b, i)), { color: 0x2a7486, glow: .16 }); for (let v = 1; v < 6; v++) K.add(new THREE.CylinderGeometry(5.7, 5.7, .16, 30, 1, true), { color: 0x9af0ff, glow: 1.2, at: [X, lerp(y, top, v / 6), Z] });
      band(K, THREE, X, Z, r - 4.6, r - 4.2, 0, TAU, y + .2, y + .7, { color: 0xffffff, glow: .8 }, 40);
      ring(11, (t, i) => { const q = r - 2.2, x = X + Math.cos(t) * q, z = Z + Math.sin(t) * q; if (i % 4 === 0) { G.palm(x, y, z, 9); return; } near.box(x, y + .35, z, 1, .3, 2.6, { yaw: face(Math.cos(t), Math.sin(t)), color: [0xf0e8d8, 0xe8806a][i % 2], glow: .2 }); if (i % 2) guest(t + .12, q); });
      for (let i = 0; i < 6; i++) { const t = i * 1.1 + .4, q = lerp(8, r - 7, (i * .618) % 1); F.put({ move: 'spin', to: new V(X, 0, Z), mrate: (i % 2 ? 1 : -1) * .008, mamp: .05 }, S => { S.add(new THREE.IcosahedronGeometry(.36, 1), { color: 0xb07a5a, glow: .2, at: [X + Math.cos(t) * q, y + .8, Z + Math.sin(t) * q] }); S.add(new THREE.CapsuleGeometry(.26, 1, 2, 6).rotateX(Math.PI / 2).rotateY(-t), { color: 0xc8906a, glow: .2, at: [X + Math.cos(t) * q, y + .55, Z + Math.sin(t) * q] }); }); }
    }
    A.glow(new V(X, (y + top) / 2, Z), 34, tint, { k: .16, rate: .08 });
  }

  // ---------- blades and crown ----------

  // Each blade is a tapered bar, deep at the root and thin at the tip, with a light line down both edges.

  const TOP = 1.27, rows = 84;
  ring(3, a => {
    const q = (u, out, w) => { const t = a + twist(Math.min(u, 1.1)), r = B(u) + out, d = w / Math.max(r, 2); return pt(r, t + d, u, u === 0 ? -3 : 0); }, deep = u => lerp(9, 1.2, Math.min(1, u / TOP) ** .7), wide = u => lerp(5, 1, u / TOP), U = i => TOP * (i / rows) ** 1.35;
    const C = [[0, -1], [1, -1], [1, 1], [0, 1], [0, -1]];
    sheet(rows, 4, (i, j) => { const u = U(i * rows), [o, s] = C[Math.round(j * 4)]; return q(u, o * deep(u), s * wide(u)); }, { color: WHITE, gloss: .35, kind: 6, glow: .12 });
    for (const s of [-1, 1]) for (let i = 0; i < rows; i += 1) { const u = U(i), w = U(i + 1); K.bar(q(u, deep(u) + .1, s * wide(u)), q(w, deep(w) + .1, s * wide(w)), .3, { color: 0xffe2b8, glow: 1.1, px: .9, kind: 6 }); }
    const f = q(0, 4, 0); K.drum(f.x, at(f.x, f.z) - 1, f.z, 13, 10, 3.2, { seg: 20, color: WHITE, kind: 4 }); K.pool(f.x, f.z, 46, .7, [1, .82, .55]);
    K.beacon(q(TOP, 0, 0).add(new V(0, 2, 0)), HUE.white, { size: 2, mode: 'pulse', rate: .2 });
  });

  // The crown: a glass drop with a garden, a pool and a tall lamp of rings inside.

  const drop = v => [lerp(1, 1.215, v), 29.5 * Math.pow(Math.max(0, 1 - v * v), .62) * (1 + .22 * Math.sin(Math.PI * Math.min(1, v * 1.5)))];
  glass.grid(16, 48, (v, j) => { const [u, r] = drop(v); return pt(Math.max(r, .05), j * TAU, u, .8); }, 0xffd090, 3.6);
  ring(15, a => { for (let i = 0; i < 12; i++) { const [u, r] = drop(i / 12), [w, s] = drop((i + 1) / 12); K.bar(pt(r + .1, a, u, .8), pt(Math.max(s, .1) + .1, a, w, .8), .28, { color: 0xfff2dc, kind: 6, glow: .9, gloss: .5 }); } });
  { const y = H(1) + 1.2; K.drum(X, y, Z, 27, 27, .9, { seg: 40, color: 0x55703a }); K.drum(X, y + .5, Z, 17, 17, 1.2, { seg: 36, color: 0xece4d2 }); tide.disc(X, y + 1.4, Z, 16.2, { tint: 0x2cc0d0, k: 1.2, swell: 1.5 });
    for (let i = 0; i < 9; i++) { const r = 11 * Math.sin(Math.PI * (i + 1) / 10) + 1; K.add(new THREE.CylinderGeometry(r, r * .9, 1.6, 28, 1, true), { color: 0xffdca0, glow: 1.8, at: [X, y + 18 + i * 6, Z] }); }
    K.bar(new V(X, y + 2, Z), new V(X, y + 78, Z), .5, { color: 0xfff0d0, glow: 2, kind: 6 });
    await K.rest();
    for (let i = 0; i < 22; i++) { const a = i / 22 * TAU, r = 21 + (i % 2) * 2.5; const h = 11 + rnd() * 7; if (i % 4 === 1) cherry.tree(X + Math.cos(a) * r, y + .9, Z + Math.sin(a) * r, h); else (i % 2 ? G.palm : bamboo)(X + Math.cos(a) * r, y + .9, Z + Math.sin(a) * r, h); }
    ring(9, a => figure(near, K, X + Math.cos(a) * 18.6, y + .9, Z + Math.sin(a) * 18.6, rnd() * TAU, { color: WHITE, trim: WARM })); }

  // ---------- pad ----------

  // The arm leaves the shaft between two blades and tapers to a hanging disc.

  const PU = .5, pa = twist(PU) + Math.PI / 3 - TAU / 3, dir = new V(Math.cos(pa), 0, Math.sin(pa)), out = (r, dy = 0) => new V(X, H(PU) + dy, Z).addScaledVector(dir, r), hub = out(66);
  sheet(8, 4, (i, j) => { const w = lerp(4.6, 2.2, i), h = lerp(9, 1.6, i ** .7), c = [[-1, 0], [1, 0], [1, -1], [-1, -1], [-1, 0]][Math.round(j * 4)]; return out(lerp(12, 58, i), c[1] * h - .3).add(new V(-dir.z * w * c[0], 0, dir.x * w * c[0])); }, { color: WHITE, gloss: .4 });
  for (const e of [-1, 1]) { K.beam(out(13, .2).add(new V(-dir.z * 4.4 * e, 0, dir.x * 4.4 * e)), out(52, .2).add(new V(-dir.z * 2.6 * e, 0, dir.x * 2.6 * e)), .3, .5, { color: WARM, glow: 2.2, kind: 6 }); K.bar(skin(PU + .12, pa, .5), out(56).add(new V(-dir.z * 9 * e, 0, dir.x * 9 * e)), .22, { color: 0xdfe6ea, px: 1 }); }
  const deck = K.pad(hub.x, hub.z, 17, { y: hub.y - .2, light: 'emerald', mark: 'h', n: 22 });
  K.drum(hub.x, hub.y - 5.4, hub.z, 5, 16.8, 5.2, { seg: 28, color: WHITE, gloss: .4 }); K.drum(hub.x, hub.y - 1.4, hub.z, 16.6, 17.4, .5, { seg: 28, open: true, color: 0x9affc4, glow: 2.4, kind: 6 });

  // ---------- foot ----------

  // A low glass skirt over the lobby garden, and a black mirror court inlaid with light.

  const SK = 70;
  K.glass(X, Z, SK, { h: .4, ribs: 24, rings: 2, tint: WARM, glow: 3, ribGlow: .8, collar: 3.4, win: .8, pierce: [[X, Z, 24]] });
  K.drum(X, Y - .5, Z, SK * .99, SK * .99, 1.4, { seg: 44, color: 0x3f4f2c }); K.pool(X, Z, 120, 1.6, [1, .82, .5]);
  band(K, THREE, X, Z, 30, 40, 0, TAU, Y + .4, Y + 1.4, { color: 0x5c503e, glow: .05 }, 40);
  await K.rest();
  for (let i = 0; i < 54; i++) { const a = i * 2.39996, r = 43 + rnd() * 20, h = 28 * Math.sqrt(1 - (r / SK) ** 2) * .8, x = X + Math.cos(a) * r, z = Z + Math.sin(a) * r; if (i % 6 === 0) G.palm(x, Y + .9, z, h); else if (i % 6 === 3) cherry.tree(x, Y + .9, z, h * .85); else if (i % 3 === 1) bamboo(x, Y + .9, z, h * .8, 6); else G.bush(x, Y + .9, z, 2.6); }
  for (let i = 0; i < 170; i++) { const a = i * 2.39996 + 1, r = 42 + 24 * Math.sqrt(rnd()), x = X + Math.cos(a) * r, z = Z + Math.sin(a) * r; if (i % 3) G.bush(x, Y + .8, z, 1.5 + rnd() * 1.4); else G.fern(x, Y + .8, z, 2 + rnd()); }
  band(K, THREE, X, Z, SK + 3, 136, 0, TAU, Y - 3, Y + .9, { color: 0x0d1015, gloss: .15 }, 64);
  for (const [r, w] of [[136.1, .5], [118, .35], [96, .35]]) band(K, THREE, X, Z, r, r + w, 0, TAU, Y + .6, Y + 1.15, { color: 0xffd9a0, glow: 1.8, kind: 6 }, 64);
  ring(48, (a, i) => { if (i % 8 < 5) K.beam(new V(X + Math.cos(a) * 76, Y + 1, Z + Math.sin(a) * 76), new V(X + Math.cos(a) * (i % 2 ? 95 : 117), Y + 1, Z + Math.sin(a) * (i % 2 ? 95 : 117)), .35, .3, { color: 0xffcf90, glow: 1.2, kind: 6 }); });
  // Six shallow pools lie round the court. Each mirrors the lit shaft and has a jet that rises slowly and falls slower,
  // with lamps that drift on the water.

  const POOLS = [[.27, .84], [1.26, 2.02], [2.12, 2.9], [3.38, 4.16], [4.26, 5.02], [5.44, 6.01]], jets = POOLS.map(([a, b]) => { const m = (a + b) / 2; return [X + Math.cos(m) * 107, Z + Math.sin(m) * 107]; }), court = mirror(K, { tower: [X, Y, Z, 19, TALL], jets, r0: 84, r1: 131 });
  POOLS.forEach(([a0, a1], n) => {
    const jet = new V(jets[n][0], Y + 1.8, jets[n][1]);
    K.drum(jet.x, Y + 1.5, jet.z, 1.6, 1.1, .8, { seg: 14, color: 0xc99a4a, gloss: .7 }); A.beam(jet, jet.clone().add(new V(0, 17, 0)), .3, 2.2, 0xffe2b8, { k: 1 }); A.glow(jet.clone().add(new V(0, 6, 0)), 15, 0xffc88a, { k: .2, rate: .09 });
    for (let i = 0; i < 90; i++) { const a = i * 2.39996, v = .35 + (i % 5) * .22, up = 5.2 - (i % 5) * .45; D.arc(jet, new V(Math.cos(a) * v, up, Math.sin(a) * v), { phase: (i * .618) % 1, size: .55, color: i % 3 ? 0xffe6c0 : 0xcfeaff, k: 1.2 }); }
    for (let i = 0; i < 6; i++) { const a = lerp(a0 + .06, a1 - .06, (i + .5) / 6), r = i % 2 ? 92 : 122, p = new V(X + Math.cos(a) * r, Y + 1.75, Z + Math.sin(a) * r), to = new V(Math.sin(i * 2.1) * 3, 0, Math.cos(i * 1.7) * 3), o = { move: 'shuttle', to, mphase: i * .17, mrate: .021 }; F.put(o, S => { S.drum(p.x, p.y, p.z, 1, 1.2, .25, { seg: 10, color: 0x6a4a2c }); S.drum(p.x, p.y + .25, p.z, .7, .55, 1.3, { seg: 8, color: [0xffc27a, 0xffe0b0, 0xffa0a8][i % 3], glow: 2.4 }); }); A.wave(p.clone().add(new V(0, .12, 0)), 9, 0xffb868, { ...o, k: .5, rate: .07, amp: 1.5, phase: i / 6 }); }
    court.sheet(a0, a1);
    for (const [r0, r1] of [[82.6, 84], [131, 132.4]]) band(K, THREE, X, Z, r0, r1, a0 - .01, a1 + .01, Y - .5, Y + 2, { color: 0x8f8b80, kind: 4 }, 18);
    for (const a of [a0, a1]) K.beam(new V(X + Math.cos(a) * 83, Y + 1.2, Z + Math.sin(a) * 83), new V(X + Math.cos(a) * 132, Y + 1.2, Z + Math.sin(a) * 132), 1.4, 1.6, { color: 0x8f8b80, kind: 4 });
    band(K, THREE, X, Z, 84.05, 84.25, a0, a1, Y + 1.74, Y + 1.95, { color: 0xffcf90, glow: 2 }, 18); band(K, THREE, X, Z, 130.8, 130.98, a0, a1, Y + 1.74, Y + 1.95, { color: 0xffcf90, glow: 2 }, 18);
    for (let i = 0; i < 3; i++) { const a = lerp(a0, a1, (i + .5) / 3), r = 96 + i % 2 * 22, x = X + Math.cos(a) * r, z = Z + Math.sin(a) * r; near.drum(x, Y + 1.7, z, 1.1, .3, 1.2, { seg: 10, color: 0x8f8b80 }); glowing.grid(10, 5, (u, v) => new V(x + Math.cos(u * TAU) * (.3 + 3 * v * v), Y + 2.8 + 11 * Math.sin(v * 2.5), z + Math.sin(u * TAU) * (.3 + 3 * v * v)), 0xffd9a0, (u, v) => .5 * (1 - v), { soft: .6, beat: [i / 3 + a, .22, .6] }); }
    band(near, THREE, X, Z, 133.4, 135.6, a0, a1, Y + .6, Y + 2.6, { color: 0x3c4c30, gloss: 0 }, 18); band(near, THREE, X, Z, 133.2, 133.35, a0, a1, Y + .9, Y + 1.2, { color: 0xffcf90, glow: 1.6 }, 18);
  });

  // Paving inlaid with a star of brass, for whoever waits here.

  ring(36, (a, i) => { if (i % 6 === 0) return; near.beam(new V(X + Math.cos(a) * 74, Y + 1, Z + Math.sin(a) * 74), new V(X + Math.cos(a + .1) * 82, Y + 1, Z + Math.sin(a + .1) * 82), .3, .16, { color: 0xc99a4a, gloss: .8, glow: .3 }); near.beam(new V(X + Math.cos(a) * 74, Y + 1, Z + Math.sin(a) * 74), new V(X + Math.cos(a - .1) * 82, Y + 1, Z + Math.sin(a - .1) * 82), .3, .16, { color: 0xc99a4a, gloss: .8, glow: .3 }); });

  // The entrance: a canopy on two blades, a carpet beside the tube, the doorman, and guests he has not let in.

  {
    const q = (r, s, h) => { const [x, z] = walk(r, s); return new V(x, Y + h, z); }, yaw = face(wx, wz);
    for (const e of [-1, 1]) { K.beam(q(SK + 8, e * 13, 10.6), q(106, e * 9, 12.4), 9, .8, { color: WHITE, gloss: .4 }); K.beam(q(SK + 8, e * 17.4, 10.4), q(106, e * 13.4, 12.2), .4, .6, { color: WARM, glow: 2.4 }); K.beam(q(98, e * 13, .5), q(96, e * 11.6, 11.6), .8, 1.6, { color: WHITE }); for (let i = 0; i < 12; i++) { const p = q(80 + i * 2.2, e * (13.4 - i * .3), 10 + i * .13); near.box(p.x, p.y, p.z, .5, .3, .5, { color: 0xffe8c0, glow: 4 }); } }
    K.beam(q(SK + 6, 10, 1.06), q(136, 10, 1.06), 5, .14, { color: 0x7a1f2c }); for (const e of [-2.6, 2.6]) K.beam(q(SK + 6, 10 + e, 1.1), q(136, 10 + e, 1.1), .2, .2, { color: 0xe0ad58, glow: 1 });
    for (let i = 0; i < 8; i++) for (const e of [-3.4, 3.4]) { const p = q(88 + i * 6, 10 + e, .9); near.drum(p.x, p.y, p.z, .35, .1, 1.5, { seg: 8, color: 0xe0ad58, gloss: .8, glow: .3 }); if (i) near.beam(p.clone().add(new V(0, 1.2, 0)), q(82 + i * 6, 10 + e, 2.1), .08, .14, { color: 0x7a1f2c }); }
    const m = q(86, 7.6, 1); figure(near, K, m.x, m.y, m.z, yaw, { s: 1.35, color: 0x1f2c4a, trim: 0xffd070, glow: .5 }); near.drum(m.x, m.y + 2.6, m.z, .3, .3, .5, { seg: 10, color: 0x7a1f2c });
    await K.rest();
    const COATS = [0xe9e4da, 0xb04a5a, 0x3f6a9a, 0xd8a040, 0x2f8f78]; for (let i = 0; i < 9; i++) { const p = q(100 + i * 3.6 + rnd() * 2, 8.6 + rnd() * 3, 1); figure(near, K, p.x, p.y, p.z, yaw + Math.PI + (rnd() - .5) * 1.6, { s: 1.25, color: COATS[i % 5], trim: 0xffe9b0, glow: .3 }); if (i % 3 === 0) near.box(p.x + 1, p.y, p.z + .4, .8, 1, .4, { color: 0x5a3a2a }); }
    const [hx, hz] = walk(196, 48), T = K.pad(hx, hz, 15, { light: 'white', mark: 'ring' }); hopper(K, K, hx, T + .2, hz, yaw + 2.4, { s: 1.5, color: 0x1d2228, trim: 0xe0ad58 }); K.pool(hx, hz, 34, .8); figure(near, K, hx - 8, T + .1, hz - 5, yaw, { s: 1.35, color: 0x2b2f36, trim: 0xffd070, glow: .5 });
  }
  band(K, THREE, X, Z, 139, 149, WALK + .16, TAU + WALK - .16, Y - 4, Y + 1.2, { color: 0xb9b3a6, kind: 2 }, 60); band(K, THREE, X, Z, 149.1, 149.4, WALK + .16, TAU + WALK - .16, Y + .5, Y + .9, { color: 0xffb0a0, glow: 1.4, kind: 6 }, 60);
  for (let i = 0; i < 230; i++) { const a = WALK + lerp(.18, TAU - .18, rnd()), r = 140 + rnd() * 8; N.lunar(X + Math.cos(a) * r, Y + 1.1, Z + Math.sin(a) * r, 2.6 + rnd() * 3.6); }
  ring(10, a => K.pool(X + Math.cos(a) * 146, Z + Math.sin(a) * 146, 48, .65, [1, .72, .56]));

  // A glazed walk with lamps leads from the tube-lev halt over the court, through a white portal.

  halt(K, ...walk(278), face(wx, wz), WARM);
  K.tube([walk(254), walk(SK + 12)], 3.2, { windows: true, nodes: false, bandColor: WARM }); { const [x, z] = walk(SK + 5); K.lock(x, z, face(wx, wz), { s: 1.6, y: Y + .6 }); }
  for (let i = 0; i < 6; i++) for (const e of [-1, 1]) { const [x, z] = walk(160 + i * 17, e * 12); K.bar(P(x, 0, z), P(x, 5, z), .18); K.beacon(P(x, 5.4, z), 0xffd9a0, { size: .7 }); if (i % 2) K.pool(x, z, 24, .8); }
  const post = (side, y) => { const [x, z] = walk(154, side); return new V(x, Y + y, z); };
  for (const e of [-1, 1]) K.beam(post(e * 17, -2), post(e * 14, 15), 2, 2, { color: WHITE }); K.beam(post(-16, 15), post(16, 15), 2.4, 2, { color: WHITE });
  { const [x, z] = walk(155.4); K.letters('CLARKE', { at: new V(x, Y + 19.2, z), yaw: face(wx, wz), size: 5, mode: 'lit', color: 0xffe9c8, track: .2 }); }

  // Staff and plant to the west: small plascrete domes, a tank row and a service pad.

  const crew = [[-196, -40, 20], [-232, -8, 15], [-200, 26, 13]].map(([x, z, r]) => K.dome(X + x, Z + z, r, { type: 'rib', ring: 1, win: .9, locks: 1 }));
  K.tube([[crew[0].x + 19, crew[0].z + 4], [X - SK - 4, Z - 6]], 2.2, { nodes: false }); K.tube(crew.map(c => [c.x, c.z]), 1.9, { nodes: false });
  for (let i = 0; i < 5; i++) { const x = X - 178 + i * 11, z = Z - 88 - i * 4; K.drum(x, at(x, z) - 1, z, 4.4, 4.4, 9, { seg: 16, color: HUE.crete, kind: 4 }); K.drum(x, at(x, z) + 8, z, 4.4, 1, 1.6, { seg: 16, color: HUE.foil }); }
  { const x = X - 226, z = Z - 82, T = K.pad(x, z, 17, { light: 'ruby', mark: 'cross' }); hopper(K, K, x, T + .25, z, 2.2, { s: 1.1, color: HUE.patch }); K.pool(x, z, 34, .8, [1, .7, .6]); K.pool(X - 205, Z - 6, 60, .9); }

  N.into(K, { glow: .6, gloss: .2 });
  // The crown carries a soft halo, so the tower reads as a torch from far off.

  for (const [q, k] of [[16, .16], [30, .055], [46, .03], [64, .018], [84, .011], [106, .007]]) glowing.grid(24, 14, (u, v) => new V(X + Math.cos(u * TAU) * Math.sin(v * Math.PI) * q, H(1.1) + Math.cos(v * Math.PI) * q * 1.35, Z + Math.sin(u * TAU) * Math.sin(v * Math.PI) * q), 0xffb866, () => k, { soft: 1, beat: [0, .1, .25] });
  await K.rest();
  K.beacon(new V(X, H(1.1), Z), 0xffd090, { size: 5 });

  // A ring of villas under garden domes stands out on the plain, each with its own path, lamps and hopper pad.

  const VILLA = Array.from({ length: 13 }, (_, i) => WALK + .42 + i * (TAU - .84) / 12).filter(a => Math.abs(Math.atan2(Math.sin(a - Math.PI), Math.cos(a - Math.PI))) > .42);
  VILLA.forEach((a, i) => {
    const d = 262 + (i * 7 % 5) * 17, c = Math.cos(a), s = Math.sin(a), x = X + c * d, z = Z + s * d, r = 17 + i * 5 % 7, y = at(x, z), yaw = face(-c, -s), g = v => rnd() * v - v / 2;
    K.glass(x, z, r, { h: .52, ribs: 12, rings: 1, tint: i % 3 ? WARM : 0xb8f0c8, glow: 1.1, ribGlow: .5, collar: 2.4, win: .8 }); K.drum(x, y - .4, z, r * .98, r * .98, 1, { seg: 28, color: 0x46582f, glow: .08 });
    for (const [w, h, e, o] of [[r * .8, 3.4, r * .5, 0], [r * .5, 3, r * .42, 3.4]]) { K.box(x, y + .6 + o, z, w, h, e, { yaw, color: WHITE, gloss: .3, glow: .08 }); K.box(x - c * (e / 2 + .1), y + 1.3 + o, z - s * (e / 2 + .1), w * .84, h * .6, .2, { yaw, color: LAMPS[i % 7], glow: 1.1 }); K.box(x, y + .6 + o + h, z, w + 1.4, .35, e + 1.6, { yaw, color: 0x3a3632 }); }
    for (let k = 0; k < 9; k++) { const b = k / 9 * TAU + i, q = r * (.66 + rnd() * .14), tx = x + Math.cos(b) * q, tz = z + Math.sin(b) * q; if (k % 3) G.tree(tx, y + .6, tz, r * .3); else G.bush(tx, y + .6, tz, 1.8); }
    K.pool(x, z, r * 1.9, .6, [1, .78, .5]); K.lock(x - c * (r + 1.5), z - s * (r + 1.5), yaw, { s: .9 });
    for (let k = 0, n = Math.floor((d - r - 156) / 9); k < n; k++) { const q = 152 + k * 9; for (const e of [-3, 3]) { const lx = X + c * q - s * e, lz = Z + s * q + c * e; K.bar(P(lx, 0, lz), P(lx, 1.2, lz), .2, { color: 0xffd9a0, glow: 1.6, px: .8 }); } K.box(X + c * q, at(X + c * q, Z + s * q) - .3, Z + s * q, 4.4, .5, 7, { yaw, color: 0x6d6a64, kind: 2 }); }
    if (i % 2 === 0) { const e = r + 20, px = x - s * e + c * 6, pz = z + c * e + s * 6, T = K.pad(px, pz, 9, { light: i % 4 ? 'emerald' : 'white', mark: 'ring', n: 10 }); if (i % 4 === 0) hopper(K, K, px, T + .2, pz, rnd() * 6, { s: .9, color: [0xe6e2d8, 0x7a1f2c, 0x1d2228][i % 3], trim: 0xe0ad58 }); K.pool(px, pz, 22, .5); }
  });
  await K.rest();

  // A drive circles the tower beyond the villas, with a lamp every few meters and low stone figures along it.

  const DRIVE = 352, drive = (a, r = DRIVE) => P(X + Math.cos(a) * r, 0, Z + Math.sin(a) * r);
  for (let i = 0; i < 120; i++) { const a = i / 120 * TAU, p = drive(a), yaw = face(-Math.sin(a), Math.cos(a)); K.box(p.x, p.y - .5, p.z, 7, .8, 18.6, { color: 0x5f5c56, kind: 2, yaw }); if (i % 3) continue; const q = drive(a, DRIVE + 6); K.bar(q, q.clone().add(new V(0, 4.2, 0)), .16, { color: 0xb8b0a0, px: .8 }); K.box(q.x, q.y + 4.2, q.z, 1.4, .4, 1.4, { color: 0xffd9a0, glow: 2.8 }); if (i % 12 === 0) K.pool(q.x, q.z, 44, .5, [1, .8, .55]); }
  for (let i = 0; i < 15; i++) { const a = (i + .5) / 15 * TAU, p = drive(a, DRIVE - 17), h = 9 + i % 3 * 3; K.drum(p.x, p.y - .5, p.z, 3.4, 3, 1.3, { seg: 16, color: 0x8f8b80, kind: 4 }); for (let k = 0; k < 9; k++) { const t = k * .5 + i, q = 1.7 * Math.sin(Math.PI * (k + 1) / 11), w = (k + 1) * .5 + i, e = 1.7 * Math.sin(Math.PI * (k + 2) / 11); for (const s of [0, Math.PI]) K.beam(new V(p.x + Math.cos(t + s) * q, p.y + .8 + k * h / 9, p.z + Math.sin(t + s) * q), new V(p.x + Math.cos(w + s) * e, p.y + .8 + (k + 1) * h / 9, p.z + Math.sin(w + s) * e), .5, .5, { color: s ? 0xd8d2c4 : 0xc99a4a, gloss: .6, kind: 6, glow: .15 }); } K.box(p.x, p.y + .8, p.z, .8, .4, .8, { color: 0xffe2b0, glow: 3 }); K.pool(p.x, p.z, 20, .6, [1, .82, .55]); }

  G.into(K); leaves.mesh(); cherry.done();
  await K.rest();
  glass.mesh(); flats.mesh(); glowing.mesh(); court.mesh(); tide.mesh(); F.done(1600); A.done(2200);
  const wet = D.done();

  // ---------- motion ----------

  // Glass lifts climb the seams with a trail of light under them. A resident's hopper comes in, waits on the pad and
  // leaves.

  const PULSES = 48, pulses = K.copies(S => S.add(new THREE.CapsuleGeometry(.55, 5, 3, 6), { color: 0xffffff, glow: 3 }), Array.from({ length: PULSES }, () => new THREE.Matrix4()), { moving: true }), warm = new THREE.Color(), track = Array.from({ length: 3 }, (_, i) => Array.from({ length: 121 }, (_, n) => { const u = TOP * n / 120, a = i * TAU / 3, p = pt(B(u) + lerp(9, 1.2, Math.min(1, u / TOP) ** .7) + .6, a + twist(Math.min(u, 1.1)), u); return p; })), spot = new V();
  const people = strollers(K, [...Array.from({ length: 12 }, (_, i) => ({ at: Array.from({ length: 9 }, (_, k) => { const a = i * .53 + k * .06; return new V(X + Math.cos(a) * 137.6, Y + 1.1, Z + Math.sin(a) * 137.6); }), v: .8 + (i % 3) * .2, phase: i * .29, color: GUEST[i % 5] })), ...Array.from({ length: 6 }, (_, i) => ({ at: Array.from({ length: 7 }, (_, k) => { const a = i * 1.05 + .3 + k * .09; return new V(X + Math.cos(a) * 78, Y + 1, Z + Math.sin(a) * 78); }), v: 1, phase: i * .4, color: [0xe9e4da, 0xb04a5a, 0x3f6a9a][i % 3] })), { at: [walk(90, 10), walk(130, 10)].map(([x, z]) => new V(x, Y + 1.1, z)), v: 1.2, color: 0xd8a040 }], { s: 1.25 });
  const CARS = 6, blank = Array.from({ length: CARS }, () => new THREE.Matrix4()), m4 = new THREE.Matrix4(), cars = K.copies(S => { for (const y of [-2.2, 2]) S.drum(0, y, 0, 1.7, 1.7, .4, { seg: 12, color: 0xe0ad58, gloss: .7 }); S.drum(0, 2.5, 0, 1.5, .6, .6, { seg: 12, color: 0xffe2b0, glow: 3 }); S.drum(0, -1.8, 0, .9, .9, 3.8, { seg: 10, color: 0xffcf90, glow: .9 }); for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; S.box(Math.cos(a) * 1.55, -1.9, Math.sin(a) * 1.55, .14, 4, .14, { color: 0xf0e2c4, glow: .6 }); } for (const k of [0, 2.4, 4.2]) figure(S, K, Math.cos(k) * 1.05, -1.8, Math.sin(k) * 1.05, 0, { s: 1.1, color: 0x2a2430 }); }, blank, { moving: true }), tail = trails(K, blank.map(() => 0xffb45a), 16), ride = (i, t, o) => { const k = (((t / (38 + i * 5) + i * .37) % 2) + 2) % 2, u = lerp(.02, .97, THREE.MathUtils.smootherstep(k > 1 ? 2 - k : k, 0, 1)); return o.copy(skin(u, i * TAU / 3 + twist(u) + Math.PI / 3, 1.6)); };
  const ship = K.part(S => hopper(S, K, 0, 0, 0, 0, { s: 1.5, color: 0x23282f, trim: WARM })), far = new V(700, 260, 420), smooth = THREE.MathUtils.smootherstep;

  // Its landing lights shine down while it moves. Six rovers go round the drive.

  const down = haze(K); down.grid(16, 6, (u, v) => new V(Math.cos(u * TAU) * (.4 + v * 7), 1 - v * 26, Math.sin(u * TAU) * (.4 + v * 7) + 2), 0xd8ecff, (u, v) => .3 * (1 - v) ** 1.6, { soft: 1 }); const lights = down.mesh(ship);
  const DRIVERS = 6, drivers = K.copies(S => rover(S, K, 0, 0, 0, 0, { s: 1.1, color: 0x2b2f38 }), Array.from({ length: DRIVERS }, () => new THREE.Matrix4()), { moving: true });

  // Four guests' hoppers circle in from the plain, one behind the other, and climb away again past the crown.

  const GUESTS = 4, guests = K.copies(S => { hopper(S, K, 0, 0, 0, 0, { s: 1.4, color: 0xd8d4ca, trim: WARM }); S.add(new THREE.IcosahedronGeometry(.9, 0), { color: 0xffe2b0, glow: 4, at: [0, 1, 9] }); }, Array.from({ length: GUESTS }, () => new THREE.Matrix4()), { moving: true }), gp = new V(), gq = new V(), turn = new THREE.Matrix4();
  const lane = (k, o) => { const a = k * TAU * 1.25 + .9, r = lerp(170, 640, (2 * k - 1) ** 2); return o.set(X + Math.cos(a) * r, Y + 60 + 330 * k * k + 120 * (1 - k) ** 2, Z + Math.sin(a) * r); };
  return {
    update(t, dt, cam, d) {
      const on = d < 5000; cars.visible = ship.visible = guests.visible = on; tail.mesh.visible = d < 2600; wet.visible = drivers.visible = d < 1400; F.show(d); A.show(d); people(t, d);

      // A pulse of light climbs the three blades every twelve seconds and fades out at the tip.

      const head = t / 12 % 1 * 1.25;
      for (let i = 0; i < PULSES; i++) { const n = Math.floor(i / 3), u = Math.max(0, head - n * .012), x = Math.min(119.99, u * 120), k = Math.floor(x), T = track[i % 3], g = 1 - n / 16; spot.lerpVectors(T[k], T[k + 1], x - k); pulses.setMatrixAt(i, m4.makeScale(1 + d / 1600, 1, 1 + d / 1600).setPosition(spot)); pulses.setColorAt(i, warm.setRGB(1, .74, .42).multiplyScalar(u > 0 && u < 1 ? g * g : 0)); }
      pulses.instanceMatrix.needsUpdate = pulses.instanceColor.needsUpdate = true;
      if (!on) return;
      for (let i = 0; i < CARS; i++) { ride(i, t, spot); cars.setMatrixAt(i, m4.makeTranslation(spot.x, spot.y, spot.z)); if (tail.mesh.visible) tail.put(i, (j, o) => ride(i, t - j * .22, o), cam, .9 * (1 + d / 900)); }
      cars.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < GUESTS; i++) { const k = (t / 96 + i / GUESTS) % 1; lane(k, gp); lane(Math.min(1.01, k + .01), gq); const e = Math.min(1, 8 * k, 8 * (1 - k)); guests.setMatrixAt(i, turn.makeRotationY(Math.atan2(gq.x - gp.x, gq.z - gp.z)).scale(gq.set(e, e, e)).setPosition(gp)); }
      guests.instanceMatrix.needsUpdate = true;
      if (drivers.visible) { for (let i = 0; i < DRIVERS; i++) { const e = i % 2 ? -1 : 1, a = e * t * .022 + i * TAU / DRIVERS, x = X + Math.cos(a) * (DRIVE + e * 1.7), z = Z + Math.sin(a) * (DRIVE + e * 1.7); drivers.setMatrixAt(i, m4.makeRotationY(-a + (e > 0 ? 0 : Math.PI)).setPosition(x, at(x, z) + .3, z)); } drivers.instanceMatrix.needsUpdate = true; }
      const c = t % 90, k = c < 25 ? 1 - smooth(c, 0, 25) : c < 60 ? 0 : smooth(c, 60, 85), way = c < 40 ? 1 : -1;
      ship.position.set(hub.x + far.x * k * k, deck + .25 + far.y * Math.sqrt(k) * (.3 + .7 * k), hub.z + way * far.z * k * k);
      lights.visible = k > .0005 && k < .5;
      ship.rotation.y = -Math.atan2(-far.x, way * far.z) + (way > 0 ? Math.PI : 0);
    },
  };
}
