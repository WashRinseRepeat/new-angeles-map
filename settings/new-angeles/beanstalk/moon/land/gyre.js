// The Gyre, Heinlein's flying hall. The place, its shapes, name and text are INVENTED.

import { SITES } from '../layout.js';
import { figure } from './arena.js';
import { oct } from '../solid.js';

export const site = { ...SITES.gyre, accent: 0xf0705a };

// The ring's axis has radius R, the tube has radius r, and the ring tilts by TILT toward the south. Angle a runs along
// the ring: 0 is east, a quarter turn is the high north end. The draft and the flyers travel with growing a.

const R = 110, r = 32, PINCH = 27.4, TILT = 35 * Math.PI / 180, SEGS = 36, FLYERS = 64, LAP = 60, BUNCH = .45;
const S = Math.sin(TILT), C = Math.cos(TILT), f1 = v => v.toFixed(5);

const RING = `
  uniform vec3 uC; uniform vec4 uF[${FLYERS}]; uniform float uSkin;
  const vec3 E2 = vec3(0., ${f1(S)}, ${f1(-C)}), EN = vec3(0., ${f1(C)}, ${f1(S)});
  vec3 air(float x) { return mix(vec3(.2, .5, 1.), vec3(1., .34, .03), smoothstep(-.42, .42, x / ${f1(R)})); }`;

export default function build(K) {
  const { THREE, V, HUE, P, at, rnd, lerp, ring, TAU } = K, [X, Z] = K.center, Y = at(X, Z), cy = Y + 87;
  K.place({
    name: 'The Gyre', kicker: 'The flying hall', district: site.district, at: P(X, 145, Z), look: P(X, 78, Z),
    view: { get dist() { return innerWidth < innerHeight ? 1050 : 600; }, az: 60, pol: 78 },
    text: [
      'The Gyre is Heinlein\'s flying hall, a fabric ring 280 m across that leans on steel struts with its low edge in a trench. Its east half is heated and its west half is cooled, so the air inside turns in a slow circle by itself. The dark shapes that cross the skin are the shadows of people with wings on.',
      'At a sixth of a person\'s weight on Earth, arms and a pair of strap-on wings are enough. Flyers ride the warm air up the amber side, cross over the top and glide down the blue side, about a minute for a full lap. Ledges with nets under them line the outer wall for anyone who needs a rest. The green lamps down the middle mark a lane for couriers, and everyone else keeps out of it.',
      'Visitors come in through the round tower on the south side. The low halls in front rent wings, mend them and teach beginners, who start over the big net at the bottom of the ring. The first lesson is how to stop.',
    ],
  });

  const O = new V(X, cy, Z), E1 = new V(1, 0, 0), E2 = new V(0, S, -C), EN = new V(0, C, S), UP = new V(0, 1, 0), deg = Math.PI / 180;
  const out = a => E1.clone().multiplyScalar(Math.cos(a)).addScaledVector(E2, Math.sin(a)), along = a => E1.clone().multiplyScalar(-Math.sin(a)).addScaledVector(E2, Math.cos(a));
  const tube = (a, b, q) => O.clone().addScaledVector(out(a), R + Math.cos(b) * q).addScaledVector(EN, Math.sin(b) * q);

  // ---------- skin ----------

  // Every flyer has a phase in the lap, a place in the tube (angle, distance from the axis) and a wing size. The skin
  // shader reads the same numbers, so each shadow belongs to a flyer.

  const F = Array.from({ length: FLYERS }, (_, i) => new THREE.Vector4((i + .15 + rnd() * .7) / FLYERS, rnd() * TAU, 9 + rnd() * 12, .8 + rnd() * .5));
  const uniforms = { uC: { value: O }, uF: { value: F }, uSkin: { value: 1 } };
  const emit = `
    vec3 q = vWP - uC;
    float x = q.x, y = dot(q, E2), h = dot(q, EN), a = atan(y, x), b = atan(h, length(vec2(x, y)) - ${f1(R)});
    float u = abs(fract(a * ${f1(SEGS / TAU)}) - .5) * 2., ndv = abs(dot(normal, normalize(vViewPosition)));
    float px = max(length(fwidth(q)), 1e-3), lane = b * ${f1(24 / TAU)}, cord = abs(fract(lane) - .5);
    float drift = .8 + .2 * sin(a * 4. - uTime * .14 + b * 2.) * sin(b * 3. + a * 9. - uTime * .22);

    // The shadows of the flyers, blurred by their distance from the skin. From afar they are larger and darker.

    float lap = (a + ${f1(BUNCH)} * sin(a)) / ${f1(TAU)}, k0 = floor((lap - uTime / ${f1(LAP)}) * ${FLYERS}.), dark = 0., afar = smoothstep(220., 420., length(vViewPosition));
    for (int j = -2; j <= 2; j++) {
      vec4 f = uF[int(mod(k0 + float(j), ${FLYERS}.))];
      float d = fract(lap - uTime / ${f1(LAP)} - f.x + .5) - .5, z = d * ${f1(TAU * R)} / (1. + ${f1(BUNCH)} * cos(a));
      float s = b - f.y - .5 * sin(uTime * .11 + f.x * 40.); s = (fract(s / ${f1(TAU)} + .5) - .5) * ${f1(TAU * r)};
      float w = 15. * f.w * (1. + .6 * afar) * (.86 + .14 * sin(uTime * 1.7 + f.x * 90.)), k = clamp(abs(s) / w, 0., 1.), chord = mix(4.2, .7, k) * (1. + .6 * afar), lead = z + k * k * 5.;
      dark = max(dark, (1. - smoothstep(chord * .45, chord, abs(lead))) * (1. - smoothstep(.86, 1., abs(s) / w)) * mix(.45 + f.z / 42., 1., afar));
    }
    float glow = (.09 + 1.2 * ndv * ndv * ndv) * drift * (1. - .95 * dark) * mix(1., .3, u * u * u * u);
    float clear = mix(.95, .34, ndv * ndv);
    if (uSkin > .8) glow *= 1.12 / mix(1., clear, .62);
    glow *= 1. - .5 * (1. - smoothstep(.02, .035 + px * .1, cord)) * (1. - smoothstep(.5, 2.2, px));
    totalEmissiveRadiance += mix(air(x), mix(vec3(.5, .78, 1.), vec3(1., .43, .05), smoothstep(-.42, .42, x / 110.)), .75 * ndv * ndv * ndv * (1. - dark)) * glow * uSkin;
    if (uSkin > .8) diffuseColor.a = clear + dark * mix(-.25, .4, afar) * clear;`;
  const skinGeometry = () => {
    const pos = [], idx = [], N = 7, M = 36;
    for (let s = 0; s < SEGS; s++) {
      const base = pos.length / 3;
      for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) {
        const u = Math.sin((i / N - .5) * Math.PI), p = tube((s + .5 + u / 2) / SEGS * TAU, j / M * TAU, lerp(PINCH, r, Math.max(0, 1 - u ** 4) ** .7));
        pos.push(p.x, p.y, p.z);
      }
      for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const p = base + i * (M + 1) + j, n = p + M + 1; idx.push(p, n, p + 1, n, n + 1, p + 1); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  };
  const skin = skinGeometry(), cloth = (o, share, key) => {
    const m = new THREE.MeshStandardMaterial({ color: 0x3c2c1c, roughness: .5, metalness: 0, ...o });
    m.userData.uniforms = { ...uniforms, uSkin: { value: share } };
    return K.lit(m, { head: RING, emit, key });
  };
  const inner = new THREE.Mesh(skin, cloth({ side: THREE.BackSide }, .5, 'gyre skin')), outer = new THREE.Mesh(skin, cloth({ transparent: true }, 1, 'gyre skin'));
  inner.userData.noShadow = true;
  outer.renderOrder = 3;
  K.group.add(inner, outer);

  // ---------- iron ----------

  // The iron takes light from the ring: amber on the warm side, blue on the cold side.

  const iron = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide });
  iron.userData.uniforms = uniforms;
  K.lit(iron, {
    look: true, key: 'gyre iron', head: RING, emit: `
    vec3 q = vWP - uC;
    vec2 xy = vec2(q.x, dot(q, E2));
    float l = max(length(xy), .01), rho = l - ${f1(R)}, h = dot(q, EN), far = max(length(vec2(rho, h)) - 27., 0.);
    vec3 to = -normalize(vec3(xy.x / l, 0., 0.) * rho + E2 * (xy.y / l) * rho + EN * h);
    float hit = .3 + .7 * max(dot(normalize(vWN) * (gl_FrontFacing ? 1. : -1.), to), 0.);
    totalEmissiveRadiance += diffuseColor.rgb * air(q.x) * hit * 1.7 / (1. + far * far / 420.);`,
  });
  const near = K.near(520), ground = [];

  const frame = K.part(A => {
    // A pair of tension bands holds every pinch. Clamps join the pair, and a lamp marks its highest point.

    ring(SEGS, a => {
      const t = along(a), q = new THREE.Quaternion().setFromUnitVectors(new V(0, 0, 1), t);
      for (const k of [-1, 1]) A.add(new THREE.TorusGeometry(29.4, .8, 4, 36).applyQuaternion(q), { color: HUE.basalt, gloss: .5, at: tube(a, 0, 0).addScaledVector(t, k * .86) });
      ring(8, b => { const p = tube(a, b, 30.3); near.beam(p.clone().addScaledVector(t, -1.5), p.clone().addScaledVector(t, 1.5), .7, .7, { color: HUE.iron, gloss: .6 }); });
      A.lampBulb(tube(a, Math.PI / 2 - .3, 30.2), .7);

      // The launch ledge on the outer wall, inside, with its lamp and the net under it.

      const e = tube(a, 0, PINCH - 2.4), w = out(a);
      A.beam(e.clone().addScaledVector(t, -3.4), e.clone().addScaledVector(t, 3.4), 4.6, .5, { color: HUE.iron });
      A.beam(e.clone().addScaledVector(t, -3.4).addScaledVector(w, -2.5), e.clone().addScaledVector(t, 3.4).addScaledVector(w, -2.5), .5, .8, { color: K.accent, glow: .9 });
    });

    // The struts hold the high side from below, one pair on each step up the ring. A saddle spreads the load on the bands.

    const feet = { '-1': [], 1: [] };
    [[-8, 60], [22, 74], [50, 80], [78, 74]].forEach(([d, reach], i) => {
      for (const k of [-1, 1]) {
        const a = k > 0 ? d * deg : Math.PI - d * deg, t = along(a), dn = UP.clone().multiplyScalar(-1).addScaledVector(t, t.y).normalize(), top = tube(a, 0, 0).addScaledVector(dn, 31.6);
        const plan = new V(Math.cos(a), 0, -Math.sin(a) * .8).normalize(), fx = top.x + plan.x * reach * .55, fz = top.z + plan.z * reach * .5, foot = P(fx, 1.4, fz);
        A.beam(top.clone().addScaledVector(t, -11), top.clone().addScaledVector(t, 11), 5, 2.6, { color: HUE.basalt, gloss: .4 });
        for (const s of [-1, 1]) A.beam(top.clone().addScaledVector(t, s * 9.5), top.clone().addScaledVector(t, s * 9.5).addScaledVector(dn, -5), 6, 2.4, { color: HUE.iron });
        A.spindle(foot, top, foot.distanceTo(top) / 52, { color: 0x8b8d8e, gloss: .6, seg: 14 });
        A.drum(fx, at(fx, fz) - 2.5, fz, 8, 5.4, 4.6, { color: HUE.basalt, seg: 8, kind: 2 });
        ring(4, b => A.lampBulb(P(fx + Math.cos(b + .4) * 6.4, 1.2, fz + Math.sin(b + .4) * 6.4), .45));
        ground.push([fx, fz, 34, .9, k]);
        feet[k].push([foot, top]);

        // A spreader star holds four guys away from the long struts.

        if (i > 0) {
          const mid = foot.clone().lerp(top, .5), ax = top.clone().sub(foot).normalize(), s1 = new V().crossVectors(ax, UP).normalize(), s2 = new V().crossVectors(ax, s1);
          ring(3, b => { const tip = mid.clone().addScaledVector(s1, Math.cos(b) * 6).addScaledVector(s2, Math.sin(b) * 6); A.beam(mid, tip, .5, .9); for (const e of [foot, top]) K.bar(e.clone().lerp(mid, .06), tip, .13, { color: HUE.tie, px: 1, gone: 1600, seg: 4 }); });
        }
      }
    });
    for (const k of [-1, 1]) for (let i = 0; i < 3; i++) { const [f0, t0] = feet[k][i], [f1, t1] = feet[k][i + 1]; K.bar(f0, t1, .3, { color: HUE.tie, px: .9, seg: 4 }); K.bar(f1, t0, .3, { color: HUE.tie, px: .9, seg: 4 }); }

    // The stays run from the high side to anchor blocks, with a winch beside every second block.

    [[90, 112], [76, 116], [104, 116], [60, 104], [120, 104], [42, 92], [138, 92], [18, 84], [162, 84]].forEach(([d, reach], i) => {
      const a = d * deg, b = d > 90 ? 1 : -1;
      for (const k of [-1, 1]) {
        const top = tube(a + k * 5 * deg, .45, PINCH + 1), x = top.x + Math.cos(a) * reach + k * 11, z = top.z - Math.max(.25, Math.sin(a)) * reach;
        K.bar(A.anchor(x, z, top, .8), top, .55, { color: HUE.tie, gloss: .1, px: 1.1, seg: 5 });
        ground.push([x, z, 16, .5, b]);
      }
      if (i % 2 === 0) { const x = X + Math.cos(a) * (R + reach + 46), z = Z - Math.sin(a) * (R * C + reach + 44); A.winch(x, z, a); }
    });

    // The trench under the low edge: walls with a curb, a floor, ribs that cradle the tube and rows of lamps.

    const tz = Z + R * C, tw = 72, td = 31, deep = 15;
    K.hole(X, tz, tw, td);
    A.box(X, Y - deep, tz, tw * 2 + 3, 1, td * 2 + 3, { color: HUE.block, kind: 3 });
    for (const k of [-1, 1]) {
      for (let i = 0; i < 18; i++) { const x = X - tw + (i + .5) * 8, z = tz + k * (td + .9); A.box(x, Y - deep, z, 8.02, deep + at(x, z) - Y + 1.3 + (i % 2) * .16, 2.2, { color: HUE.basalt, kind: 2 }); }
      for (let i = 0; i < 8; i++) { const x = X + k * (tw + .9), z = tz - td + (i + .5) * 7.75; A.box(x, Y - deep, z, 2.2, deep + at(x, z) - Y + 1.4 + (i % 2) * .16, 7.8, { color: HUE.basalt, kind: 2 }); }
      for (let i = 0; i < 12; i++) A.box(X - 62 + i * 11.3, Y - 5, tz + k * (td - .45), 5, .5, .5, { color: i < 6 ? 0xa8ccff : HUE.amber, glow: 2.2 });
    }
    for (const d of [-120, -110, -100, -90, -80, -70, -60]) {
      const a = d * deg, p = tube(a, 0, 0), q = [];
      for (let i = 0; i <= 8; i++) { const b = (-155 + i * 16.25) * deg; q.push(new V(p.x, p.y + Math.sin(b) * (r + 2.4), p.z + Math.cos(b) * (r + 2.4))); }
      for (let i = 0; i < 8; i++) if (q[i].y < Y - 2) A.beam(q[i], q[i + 1], 1.5, 2.2, { color: HUE.iron });
      for (const i of [1, 3, 5]) A.beam(q[i], new V(q[i].x, Y - deep + .5, q[i].z + (i - 3) * 3), 1.3, 1.3, { color: HUE.iron });
    }

    // The entrance drum: a ring of upright pressure cans round a core, tied by the coral band, with a neck to the tube.

    const dz = Z + 154, dy = at(X, dz);
    A.drum(X, dy - 2, dz, 15, 14, 33, { color: HUE.basalt, kind: 2, seg: 24 });
    A.drum(X, dy + 31, dz, 11, 7, 5, { color: HUE.iron, kind: 2, seg: 24 });
    A.drum(X, dy + 36, dz, 5.6, 5.2, 3, { color: HUE.amber, glow: .9, seg: 24 });
    A.drum(X, dy + 39, dz, 7, 6.4, .9, { color: HUE.iron, seg: 24 });
    ring(12, (a, i) => {
      if (i === 3 || i === 9) return;
      const x = X + Math.cos(a) * 17, z = dz + Math.sin(a) * 17, h = 23 + (i % 3) * 3;
      A.drum(x, dy - 2, z, 4.4, 4.4, h, { color: 0x6c6a66, kind: 2, win: .9, seg: 16, gloss: .3 });
      A.drum(x, dy - 2 + h, z, 4.2, 2.2, 2.2, { color: 0x6c6a66, seg: 16 });
      for (const y of [6, 12, 18]) A.drum(x, dy + y, z, 4.75, 4.75, .5, { color: HUE.iron, seg: 16 });
    }, 0);
    A.add(new THREE.CylinderGeometry(22.1, 22.1, 2.4, 48, 1, true), { color: K.accent, glow: .3, at: [X, dy + 15, dz] });
    for (const y of [13.6, 16.4]) A.add(new THREE.TorusGeometry(22.1, .3, 4, 48).rotateX(Math.PI / 2), { color: HUE.iron, at: [X, dy + y, dz] });
    A.can(new V(X, dy + 14, dz - 12), new V(X, dy + 17, tz + 26), { r: 6.5, light: 1.4, color: 0x6c6a66 });

  });

  // ---------- yard ----------

  // The yard stands outside the ring's light and uses the kit's own material.

  {
    const A = K, dz = Z + 154, dy = at(X, dz);

    // The street door: a deep lit porch under a flat hood, with two rows of lamps that lead to it.

    A.box(X, dy - 1, dz + 17, 13, 12, 9, { color: HUE.basalt, kind: 2 });
    A.box(X, dy + .2, dz + 21.4, 8, 8, .6, { color: HUE.amber, glow: 1.1 });
    for (const u of [-4.2, -1.4, 1.4, 4.2]) A.box(X + u, dy - .5, dz + 21.8, .4, 8.9, .5, { color: HUE.basalt });
    for (const u of [2.6, 5.4, 8.1]) A.box(X, dy + u, dz + 21.9, 8.6, .3, .6, { color: HUE.basalt });
    A.box(X, dy + 11.2, dz + 20, 20, 1, 17, { color: HUE.iron, kind: 2 });
    A.box(X, dy + 10.3, dz + 28.7, 19, .7, .5, { color: K.accent, glow: 1.8 });
    for (const k of [-1, 1]) {
      A.box(X + k * 9, dy - 1, dz + 27.5, 1, 12.4, 1, { color: HUE.iron });
      for (let i = 0; i < 5; i++) { const x = X + k * 11, z = dz + 34 + i * 13, y = at(x, z); A.box(x, y - 1, z, .5, 6, .5, { color: HUE.basalt }); A.box(x, y + 5.1, z, 1.1, .8, 1.1, { color: HUE.amber, glow: 3 }); if (i % 2) ground.push([x, z, 22, .4, 1]); }
    }
    ground.push([X, dz + 36, 44, .35, 1]);

    // The hall's name stands on a rack over the porch and faces the tube-lev and the forecourt.

    for (const u of [-24, -12, 0, 12, 24]) A.beam(new V(X + u * .75, dy + 12, dz + 22), new V(X + u, dy + 23, dz + 25), .5, .5, { color: HUE.iron });
    for (const y of [15.2, 22.6]) A.box(X, dy + y, dz + 24.6, 56, .45, .5, { color: HUE.iron });
    K.letters('The Gyre', { at: new V(X, dy + 19, dz + 25), size: 7, color: 0xffa88e, mode: 'lit', glow: 1.1, back: 0x17120f });

    // Workshops for wings stand along the forecourt, half buried. Each has a coral arch and its trade over the door.

    const TRADES = ['Wing hire', 'Harness', 'First flight', 'Lockers', 'Repairs', 'Courier desk', 'Skins', 'Flight school'];

    for (const k of [-1, 1]) for (let i = 0; i < 4; i++) { const z = k < 0 ? Z + 214 : Z + 192 - i * 9; 
      const x = X + k * (58 + i * 30), y = at(x, z), e = z + 30;
      A.hall(x, z, 60, 0);
      for (const q of [0, -24]) A.add(new THREE.TorusGeometry(1, .035, 4, 20, Math.PI).scale(12.3, 10.4, 12), { color: K.accent, glow: q ? .5 : 1.3, at: [x, y - 1.5, e + q] });
      A.box(x, y + 6.4, e + .1, 13, 2.2, .5, { color: HUE.basalt });
      K.letters(TRADES[(k > 0 ? 0 : 4) + i], { at: new V(x, y + 7.5, e + .4), size: 1.25, color: 0xffe2b8, mode: 'lit', glow: 2.2 });
      ground.push([x, z + 36, 24, .55, 1]);
    }

    // The heat house takes the pipe from the power plant and feeds the warm half. Ranks of fins cool the other half.

    const hx = X + 176, hz = Z - 60, hy = at(hx, hz);
    A.box(hx, hy - 2, hz, 26, 17, 44, { color: HUE.iron, kind: 2, win: .9 });
    for (let i = 0; i < 4; i++) A.drum(hx - 5 + (i % 2) * 11, hy + 14.6, hz - 15 + i * 10, 3.6, 3.2, 9 + (i % 2) * 4, { color: 0x6a4a3c, gloss: .5, seg: 14 });
    for (const d of [-14, 4, 14]) { const e = tube(d * deg, -.6, PINCH), m = new V(hx - 15, hy + 9, hz + 14 - (d + 14) * 1.2); A.bar(m, m.clone().add(new V(4, 0, 0)), 2, { color: 0x6a4a3c, seg: 10 }); A.bar(m, new V(e.x + 6, hy + 9, m.z), 2, { color: 0x6a4a3c, seg: 10 }); A.bar(new V(e.x + 6, hy + 9, m.z), e, 2, { color: 0x6a4a3c, seg: 10 }); }
    for (let i = 0; i < 6; i++) A.box(hx + 13.2, hy + 3, hz - 17 + i * 7, .5, 6, 3, { color: 0xff8a3a, glow: 1.2 });
    ground.push([hx, hz + 30, 50, 1, 1], [hx + 24, hz, 40, .8, 1]);
    for (let j = 0; j < 5; j++) {
      const z = Z - 74 + j * 26, x = X - 178;
      A.bar(P(x - 38, 9, z), P(x + 36, 9, z), .8, { color: HUE.iron, seg: 8 });
      for (let i = 0; i < 3; i++) { A.fin(x - 26 + i * 24, at(x, z) + 9.6, z, 20, 9); for (const k of [-8, 8]) A.bar(P(x - 26 + i * 24 + k, -1.5, z), P(x - 26 + i * 24 + k, 9, z), .4); }
      A.box(x + 38, at(x + 38, z) - 1, z, 5, 12, 6, { color: HUE.iron, kind: 2, win: .8 });
      ground.push([x + 34, z + 8, 26, .6, -1]);
    }
    A.bar(P(X - 138, 8, Z - 76), P(X - 138, 8, Z + 32), 1.6, { color: HUE.foil, seg: 10 });
    A.bar(P(X - 138, 8, Z), tube(Math.PI, -.7, PINCH), 1.8, { color: HUE.foil, seg: 10 });
  }
  frame.material = iron;
  frame.userData.noShadow = false;

  // ---------- near ----------

  // The courier lane follows the tube's axis, a string of small green lamps.

  ring(144, a => near.add(oct(.42), { color: 0x54ff8a, glow: 3, at: tube(a, 0, 0) }));

  // Nets hang under the ledges.

  ring(SEGS, a => { for (let i = 0; i < 5; i++) near.bar(tube(a, -.35 - i * .3, PINCH - 1.6), tube(a + TAU / SEGS, -.35 - i * .3, PINCH - 1.6), .07, { color: HUE.tie, seg: 3 }); });

  // The perch bar at the top, and the children's net with its basket at the bottom.

  { const t = along(Math.PI / 2), p = tube(Math.PI / 2, Math.PI / 2, 21); near.bar(p.clone().addScaledVector(t, -7), p.clone().addScaledVector(t, 7), .22, { color: 0xfff0d0, gloss: 1, glow: .8 }); for (const k of [-6, 0, 6]) near.bar(p.clone().addScaledVector(t, k), p.clone().addScaledVector(t, k).add(new V(0, 7, 0)), .12, { color: HUE.iron }); }
  for (let i = -4; i <= 4; i++) { near.bar(new V(X - 16, cy - R * S - 14, Z + R * C + i * 4), new V(X + 16, cy - R * S - 14, Z + R * C + i * 4), .1, { color: K.accent, glow: .6, seg: 3 }); near.bar(new V(X + i * 4, cy - R * S - 13.9, Z + R * C - 16), new V(X + i * 4, cy - R * S - 13.9, Z + R * C + 16), .1, { color: K.accent, glow: .6, seg: 3 }); }
  near.box(X + 8, cy - R * S - 19, Z + R * C + 6, 1.6, 1.4, 1.6, { color: HUE.amber, glow: .7 });

  // Racks of folded wings stand along the forecourt, with people beside them.

  const WINGS = [0xe8201a, 0xf2efe6, 0x1c5cf0, 0xffbe10];
  for (const k of [-1, 1]) for (let i = 0; i < 4; i++) {
    const x = X + k * 22, z = Z + 192 + i * 13, y = at(x, z);
    near.box(x, y + 3.6, z, .3, .3, 9, { color: HUE.iron });
    for (const e of [-4.3, 4.3]) near.box(x, y - 1, z + e, .3, 4.7, .3, { color: HUE.iron });
    for (let j = 0; j < 7; j++) near.box(x, y + .7, z - 3.6 + j * 1.2, 1.5, 2.8, .16, { color: WINGS[(i + j * 3) % 4], glow: .22 });
  }
  for (let i = 0; i < 26; i++) {
    const x = X + (rnd() - .5) * 34, z = Z + 188 + rnd() * 48, y = at(x, z), yaw = rnd() * TAU, c = WINGS[i % 4];
    figure(near, K, x, y, z, yaw, { color: [HUE.chalk, K.accent, HUE.foil][i % 3], trim: HUE.amber });
    if (i % 3 === 0) for (const k of [-1, 1]) near.beam(new V(x + Math.cos(yaw) * k * .5, y + 2.3, z + Math.sin(yaw) * k * .5), new V(x + Math.cos(yaw) * k * .9, y + .3, z + Math.sin(yaw) * k * .9), .14, .8, { color: c, glow: .4 });
  }

  // Hop ledges climb the entrance drum and the two tallest struts' feet.

  for (let i = 0; i < 8; i++) { const a = (i % 2 ? .28 : -.28) + Math.PI / 2, y = at(X, Z + 154) + 14 + i * 2.5; near.box(X + Math.cos(a) * 15.6, y, Z + 154 + Math.sin(a) * 15.6, 3, .4, 3, { color: HUE.iron }); near.box(X + Math.cos(a) * 17.2, y + .1, Z + 154 + Math.sin(a) * 17.2, 3, .24, .3, { color: K.accent, glow: 1 }); }

  // ---------- far ----------

  // The far batch takes a plain ring in the two colors. The mesh itself never draws.

  const far = K.copies(A => {
    const g = new THREE.TorusGeometry(R, r, 8, 24).toNonIndexed().applyMatrix4(new THREE.Matrix4().makeBasis(E1, E2, EN.clone())), p = g.attributes.position, c = new Float32Array(p.count * 3), cold = new THREE.Color(.2, .5, 1), warm = new THREE.Color(1, .34, .03), k = new THREE.Color();
    for (let i = 0; i < p.count; i++) k.lerpColors(cold, warm, THREE.MathUtils.smoothstep(p.getX(i) / R, -.42, .42)).toArray(c, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    A.add(g, { glow: .2, at: O });
  }, [new THREE.Matrix4()]);
  far.visible = false;

  // ---------- light on the ground ----------

  for (const [x, z, q, k, side] of ground) K.pool(x, z, q, k * .8, side > 0 ? [1, .6, .26] : [.5, .72, 1]);
  ring(20, a => { const x = Math.cos(a); K.pool(X + x * R, Z - Math.sin(a) * R * C, 88 - 26 * Math.sin(a), .2 - .07 * Math.sin(a), x > .15 ? [1, .5, .16] : x < -.15 ? [.3, .55, 1] : [.7, .6, .6]); });

  // ---------- flyers and ribbons ----------

  const wing = A => {
    const tri = (...p) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p.flat(), 3)); return g; };
    for (const k of [-1, 1]) A.add(tri([0, 0, 1.3], [k * 3, 1, .9], [0, 0, -1.2], [k * 3, 1, .9], [k * 2.8, .9, -1.1], [0, 0, -1.2], [0, .05, -1.1], [k * .9, 0, -3.4], [0, 0, -2.6]), { color: 0xffffff, glow: 2 }).add(tri([k * 3.4, 1.06, 1.3], [k * 7, 1.5, -2.2], [k * 3.1, 1, -.9]), { color: 0xffffff, glow: 2.4 });
    A.bar(new V(0, -.2, 1.7), new V(0, -.2, -2), .32, { color: 0x30302e, seg: 5, open: false });
  };
  const m0 = new THREE.Matrix4(), flyers = K.copies(wing, F.map(() => m0), { moving: true }), tint = new THREE.Color();
  F.forEach((_, i) => flyers.setColorAt(i, tint.set(WINGS[i % 4])));
  flyers.material = K.mat;

  // Ribbons ride the draft. The vertex shader bends each strip round the ring.

  const RIB = 9, STEPS = 40, rp = [], ri = [];
  for (let i = 0; i < RIB; i++) for (let j = 0; j <= STEPS; j++) for (const k of [-1, 1]) { rp.push(i, j / STEPS, k); if (j < STEPS && k < 0) { const b = rp.length / 3 - 1; ri.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); } }
  const rg = new THREE.BufferGeometry();
  rg.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3));
  rg.setIndex(ri);
  const ribbons = new THREE.Mesh(rg, new THREE.ShaderMaterial({
    uniforms: { uC: uniforms.uC, uTime: K.light.uTime, uF: uniforms.uF }, side: THREE.DoubleSide,
    vertexShader: `${RING} uniform float uTime; varying vec3 vCol;
      void main() {
        float i = position.x, s = position.y, a = i * 2.4 + uTime * .055 - s * .34, b = i * 1.7 + .5 * sin(s * 7. - uTime * .9 + i) * s, q = 12. + mod(i * 5., 11.) + 1.6 * sin(s * 11. - uTime * 1.3) * s;
        vec3 o = vec3(cos(a), 0., 0.) + E2 * sin(a), p = uC + o * (${f1(R)} + cos(b) * q) + EN * sin(b) * q;
        p += (o * -sin(b) + EN * cos(b)) * position.z * 1.1 * (1. - s * .6);
        vCol = mix(vec3(.94, .3, .2), vec3(.9, .86, .8), mod(i, 2.)) * .8;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
      }`,
    fragmentShader: 'varying vec3 vCol; void main() { gl_FragColor = vec4(vCol, 1.); }',
  }));
  ribbons.frustumCulled = false;
  ribbons.userData.noShadow = true;
  K.group.add(ribbons);

  const e = m0.elements, fwd = new V(), side = new V(), up = new V(), o = new V(), p = new V();
  return {
    // Every flyer moves at a steady phase. The phase packs them on the climb and spreads them on the glide. The wings
    // grow a little with the camera's distance, so they still show from the card's view.

    update(t, dt, cam, d, off) {
      if (d > 2600) return;
      const grow = 1 + .5 * THREE.MathUtils.smoothstep(off, 220, 480);
      for (let i = 0; i < FLYERS; i++) {
        const f = F[i], lap = ((f.x + t / LAP) % 1) * TAU;
        let a = lap;
        for (let n = 0; n < 5; n++) a -= (a + BUNCH * Math.sin(a) - lap) / (1 + BUNCH * Math.cos(a));
        const b = f.y + .5 * Math.sin(t * .11 + f.x * 40), ca = Math.cos(a), sa = Math.sin(a), rad = R + Math.cos(b) * f.z, h = Math.sin(b) * f.z, flap = .25 + .85 * Math.sin(t * 1.7 + f.x * 90) * (ca > -.2 ? 1 : .25);
        o.copy(E1).multiplyScalar(ca).addScaledVector(E2, sa);
        p.copy(O).addScaledVector(o, rad).addScaledVector(EN, h);
        fwd.copy(E1).multiplyScalar(-sa).addScaledVector(E2, ca);
        up.copy(UP).addScaledVector(o, -.45);
        side.crossVectors(up, fwd).normalize();
        up.crossVectors(fwd, side);
        const w = f.w * grow;
        e[0] = side.x * w; e[1] = side.y * w; e[2] = side.z * w; e[4] = up.x * w * flap; e[5] = up.y * w * flap; e[6] = up.z * w * flap;
        e[8] = fwd.x * w; e[9] = fwd.y * w; e[10] = fwd.z * w; e[12] = p.x; e[13] = p.y; e[14] = p.z;
        flyers.setMatrixAt(i, m0);
      }
      flyers.instanceMatrix.needsUpdate = true;
    },
  };
}
