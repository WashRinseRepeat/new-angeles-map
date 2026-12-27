// The tube-lev loop's bridge through Harriman's shaft: a glass tube hung between the levels Grow and Harvest. It leaves
// the rock through one sleeve, crosses the cut and the elevator spindle, and enters the wall through another. The
// bridge, the hall in the spindle, its name and the water ring are INVENTED.

import { crossing, belowMat, slope, LOOP_R as R } from '../land/harriman.js';

const LAP = 5, GROW = -94, HARVEST = -124;

// The crossing is longer before the spindle than after it, so mid is the opening's center in meters past the anchor.

export const OPEN = (a, at) => {
  const c = at && crossing(at);
  return c ? { len: c.s1 - c.s0 + 2 * LAP, mid: (c.s0 + c.s1) / 2 - c.s, sides: 'both', lo: -9, hi: 9, guide: false } : null;
};

const GLASS_V = `
  attribute vec3 aG; varying vec3 vG, vWP, vN;
  void main() { vG = aG; vWP = (modelMatrix * vec4(position, 1.)).xyz; vN = normal; gl_Position = projectionMatrix * viewMatrix * vec4(vWP, 1.); }`;

// aG is (meters along, turn round the pipe, kind): 0 the tube, 1 water, 2 a flat pane.

const GLASS_F = `
  uniform float uTime; varying vec3 vG, vWP, vN;
  void main() {
    vec3 n = normalize(vN), v = normalize(cameraPosition - vWP);
    float f = pow(clamp(1. - abs(dot(n, v)), 0., 1.), 2.5), seam = 1. - smoothstep(.0, max(fwidth(vG.y) * 1.2, .003), abs(fract(vG.y * 8.) - .5) / 8.);
    vec3 c = mix(vec3(.10, .17, .22), vec3(.42, .55, .62), f);
    float a = .035 + .3 * f + .22 * seam;
    if (vG.z > 1.5) { a = .06 + .3 * f + .1 * smoothstep(.93, 1., sin(dot(vWP, vec3(.35, .5, .35)))); }
    else if (vG.z > .5) {
      float w = sin(vG.x * 1.3 + uTime * 1.1 + sin(vG.y * 19. + uTime * .7) * 1.6), k = pow(clamp(.5 + .5 * w, 0., 1.), 6.);
      c = mix(vec3(.02, .26, .32), vec3(.12, .72, .78), f) + vec3(.25, .6, .55) * k * .5;
      a = .3 + .4 * f + .15 * k;
    }
    gl_FragColor = vec4(c, a);
  }`;

export default async function build(K) {
  const hit = crossing(K.at);
  if (!hit) return null;
  const { THREE, V, TAU, rnd, lerp, face } = K, { X, Y, Z, path, s: SC, s0, s1 } = hit, YC = Y + hit.y;
  const STEEL = 0x5c6878, PALE = 0x9fb0c4, DARK = 0x2c333e, LINE = 0x9fdcff, AMBER = 0xffb561, HAZARD = 0xffc21a;
  const UP = new V(0, 1, 0), pierced = hit.off < 15, tight = hit.off < 20, signs = K.deep();

  // at(s) is the tube's frame: its center o, its heading t and its right r. q gives a point beside it.

  const frames = new Map();
  const at = s => { if (!frames.has(s)) { const p = path.sample(s), t = new V(...p.dir); frames.set(s, { o: new V(p.x, p.y, p.z), t, r: new V(-t.z, 0, t.x).normalize() }); } return frames.get(s); };
  const q = (s, side, up) => { const f = at(s); return f.o.clone().addScaledVector(f.r, side).add(new V(0, up, 0)); };
  const reach = s => Math.hypot(at(s).o.x - X, at(s).o.z - Z);
  const steps = (a, b, d) => { const n = Math.max(1, Math.round((b - a) / d)); return Array.from({ length: n + 1 }, (_, i) => lerp(a, b, i / n)); };

  const quads = (S, list, o) => {
    const pos = [];
    for (const [a, b, c, d] of list) for (const p of [a, b, c, a, c, d]) pos.push(p.x, p.y, p.z);
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    return S.add(g, o);
  };

  // A profile of [side, up] points drawn along the track.

  const sweep = (S, prof, a, b, o, d = 4) => {
    const l = [], n = steps(a, b, d);
    for (let i = 0; i + 1 < n.length; i++) for (let k = 0; k + 1 < prof.length; k++) l.push([q(n[i], ...prof[k]), q(n[i], ...prof[k + 1]), q(n[i + 1], ...prof[k + 1]), q(n[i + 1], ...prof[k])]);
    return quads(S, l, o);
  };
  const slab = (x0, x1, y0, y1) => [[x0, y0], [x0, y1], [x1, y1], [x1, y0], [x0, y0]];
  const round = (r, n = 28, a0 = 0, a1 = TAU) => Array.from({ length: n + 1 }, (_, i) => { const a = lerp(a0, a1, i / n); return [Math.cos(a) * r, Math.sin(a) * r]; });

  // A hollow hoop round the tube, d meters long.

  const hoop = (S, s, r0, r1, d, o, n = 28) => {
    const l = [], a = s - d / 2, b = s + d / 2, p = round(1, n);
    for (let k = 0; k < n; k++) { const e = (s, r, k) => q(s, p[k][0] * r, p[k][1] * r); l.push([e(a, r1, k), e(a, r1, k + 1), e(b, r1, k + 1), e(b, r1, k)], [e(a, r0, k), e(a, r0, k + 1), e(b, r0, k + 1), e(b, r0, k)], [e(a, r0, k), e(a, r0, k + 1), e(a, r1, k + 1), e(a, r1, k)], [e(b, r0, k), e(b, r0, k + 1), e(b, r1, k + 1), e(b, r1, k)]); }
    return quads(S, l, o);
  };

  // A person 1.8 m tall standing at p, facing the level direction f. lean puts the arms on a rail, wave lifts one.

  const COATS = [0xe8764a, 0x4ab0a8, 0xe0b848, 0x8a78d8, 0xe0dcd0, 0x5a8ad0, 0xc85a6a], SKIN = [0xe0b090, 0x8a5a3c, 0xc88a5a, 0x5c3c2c];
  const person = (S, p, f, i, { pose = 'stand', like = {}, coat = COATS[i % 7] } = {}) => {
    f = f.clone().setY(0).normalize();
    const r = new V(-f.z, 0, f.x), e = (fw, sd, h) => p.clone().addScaledVector(f, fw).addScaledVector(r, sd).add(new V(0, h, 0)), skin = SKIN[i % 4], limb = (a, b, r0, r1, color, glow = .3) => S.bar(e(...a), e(...b), r0, { r1, color, glow, seg: 6, open: false, ...like });
    const step = pose === 'walk' ? .24 : .03, legs = i % 3 ? 0x343c50 : 0x5a4a40;
    for (const k of [-1, 1]) { limb([k * step, k * .12, .05], [0, k * .1, .92], .075, .11, legs, .16); limb([k * step - .06, k * .12, .05], [k * step + .18, k * .12, .05], .06, .05, 0x1c2028, .1); }
    limb([0, 0, .86], [0, 0, 1.2], .19, .17, coat); limb([0, 0, 1.2], [0, 0, 1.5], .17, .22, coat); limb([0, 0, 1.46], [0, 0, 1.62], .07, .06, skin);
    for (const k of [-1, 1]) {
      const up = pose === 'wave' && k > 0, el = pose === 'lean' ? [.24, k * .3, 1.1] : up ? [.1, .42, 1.62] : [-.05 + k * step * .6, k * .3, 1.16], hand = pose === 'lean' ? [.48, k * .16, 1.12] : up ? [.16, .4, 1.98] : pose === 'pad' ? [.34, k * .1, 1.2] : [.08 + k * step, k * .28, .88];
      limb([0, k * .23, 1.44], el, .065, .055, coat); limb(el, hand, .05, .04, skin);
    }
    S.add(new THREE.SphereGeometry(.125, 8, 6).scale(1, 1.2, 1), { color: skin, glow: .32, at: e(.02, 0, 1.74), ...like });
    S.add(new THREE.SphereGeometry(.14, 8, 4, 0, TAU, 0, 1.5), { color: i % 5 === 0 ? HAZARD : [0x2a1c16, 0x8a3a5a, 0xd8d0c0, 0x18181c][i % 4], glow: .2, at: e(-.01, 0, 1.77), ...like });
    if (pose === 'pad') { const c = e(.36, 0, 1.24); S.box(c.x, c.y, c.z, .34, .03, .24, { yaw: face(f.x, f.z), color: 0x8ae8ff, glow: 2, ...like }); }
    if (i % 4 === 1) limb([-.2, 0, 1], [-.22, 0, 1.42], .16, .15, 0x4a5a48, .2);
  };

  const ROPE = [], SIGN_AT = [], main = await K.part(async S => {

    // The guideway: a beam for each of the two lanes with lit slots, ties, and small lamps along its edges. Out in the shaft
    // it is an open frame, so a rider sees down between the rails.

    const A = s0 - LAP, B = s1 + LAP;
    for (const [a, b] of [[A, s0 + 8], [s1 - 8, B]]) sweep(S, [[-3.6, -2.7], [3.6, -2.7], [3.3, -3.1], [0, -3.9], [-3.3, -3.1], [-3.6, -2.7]], a, b, { color: 0x59616c, glow: .05 });
    for (const k of [-1, 1]) sweep(S, slab(k * 1.95 - .66, k * 1.95 + .66, -3.3, -2.7), s0 + 8, s1 - 8, { color: 0x59616c, glow: .05 });
    for (const k of [-1, 1]) {
      sweep(S, slab(k * 1.95 - .24, k * 1.95 + .24, -2.7, -2.5), A, B, { color: PALE, glow: .08 });
      for (const e of [-.52, .52]) sweep(S, slab(k * 1.95 + e - .04, k * 1.95 + e + .04, -2.71, -2.64), A, B, { color: LINE, glow: .8 });
      sweep(S, slab(k * 3.5 - .1, k * 3.5 + .1, -2.7, -2.3), A, B, { color: STEEL });
    }
    for (let s = Math.ceil(A / 3) * 3; s < B; s += 3) {
      sweep(S, slab(-3.5, 3.5, -2.95, -2.72), s - .2, s + .2, { color: DARK, glow: .1 }, 1);
      for (const k of [-1, 1]) { const p = q(s, k * 3.5, -2.28); S.box(p.x, p.y, p.z, .22, .1, .22, { color: s % 12 ? 0xffd9a0 : LINE, glow: 2.2 }); }
    }

    // Hoops every 24 m and wide ones every 72, as on the lines above ground, and the crown light.

    for (let s = Math.ceil((s0 + 9) / 24) * 24; s < s1 - 6; s += 24) { const wide = s % 72 === 0; hoop(S, s, R + .02, R + .3, wide ? 1.7 : .55, { color: wide ? PALE : 0x7f8d9e, glow: .14 }); hoop(S, s, R - .06, R + .01, wide ? .34 : .16, { color: LINE, glow: wide ? 1.1 : .9 }); }
    sweep(S, slab(-.2, .2, R - .2, R - .06), A, B, { color: 0xc4e2f4, glow: .75 }); sweep(S, slab(-.42, .42, R - .04, R + .3), s0, s1, { color: STEEL });

    await K.rest();

    // The carrying frame: an edge beam on each side, cross beams, and a zigzag down to one low chord.

    const F0 = s0 + 9, F1 = s1 - 9;
    for (const k of [-1, 1]) { sweep(S, slab(k * 5.2 - .25, k * 5.2 + .25, -3.9, -3.1), F0, F1, { color: STEEL }); sweep(S, slab(k * 5.47 - .04, k * 5.47 + .04, -3.6, -3.4), F0, F1, { color: AMBER, glow: 1.1 }); }
    sweep(S, slab(-.3, .3, -5.9, -5.4), F0, F1, { color: STEEL });
    { const n = steps(F0, F1, 6); n.forEach((s, i) => { S.beam(q(s, -5.2, -3.8), q(s, 5.2, -3.8), .3, .34, { color: PALE }); if (i) for (const k of [-1, 1]) { const a = i % 2 ? q(n[i - 1], k * 5.2, -3.8) : q(n[i - 1], 0, -5.6), b = i % 2 ? q(s, 0, -5.6) : q(s, k * 5.2, -3.8); S.beam(a, b, .22, .22, { color: PALE }); } }); }

    // The catwalk on the left: a grated floor, a rail with a light under the handrail, and glass (below) up to the rail.

    const walks = tight ? [[F0 + 4, SC - 14.5], [SC + 14.5, F1 - 3]] : [[F0 + 4, F1 - 3]], CW = [-8.7, -5.5], CY = -3.1;
    for (const [a, b] of walks) if (b - a > 6) {
      sweep(S, slab(CW[0], CW[1], CY - .22, CY), a, b, { color: 0x4a525e, glow: .06 });
      sweep(S, slab(CW[0] - .05, CW[0] + .07, CY + 1.05, CY + 1.13), a, b, { color: PALE, glow: .2 }); sweep(S, slab(CW[0] + .02, CW[0] + .08, CY + .96, CY + 1.02), a, b, { color: AMBER, glow: 1.8 });
      sweep(S, slab(CW[1] - .1, CW[1] - .02, CY + .02, CY + .1), a, b, { color: LINE, glow: 1.2 });
      for (const s of steps(a, b, 2.4)) S.beam(q(s, CW[0], CY), q(s, CW[0], CY + 1.08), .07, .07, { color: PALE });
      for (const s of steps(a + 1, b - 1, 6)) { S.beam(q(s, CW[1], CY - .8), q(s, CW[0], CY - .15), .16, .2, { color: STEEL }); S.beam(q(s - .9, 0, 0).setY(q(s, 0, CY + .01).y).addScaledVector(at(s).r, -8.2), q(s - .9, -6, CY + .01), .07, .03, { color: 0x20262e }); }
      for (const w of [a, b]) hoopDoor(S, w === a ? a + 1.2 : b - 1.2);
    }

    // A booth on the catwalk where walkers come and go.

    function hoopDoor(S, s) {
      const m = q(s, -7.1, CY), f = at(s), yaw = face(f.t.x, f.t.z);
      S.box(m.x, m.y, m.z, 3.3, 2.7, 2.4, { yaw, color: 0x7f8b9a, kind: 0, glow: .1 }); S.box(m.x, m.y + 2.7, m.z, 3.6, .25, 2.8, { yaw, color: DARK });
      for (const k of [-1, 1]) { const p = m.clone().addScaledVector(f.t, k * 1.22); for (const e of [-.36, .36]) { const g = p.clone().addScaledVector(f.r, e); S.box(g.x, g.y + .1, g.z, .64, 2.05, .06, { yaw, color: 0x55606e, glow: .12 }); S.box(g.x + f.t.x * k * .03, g.y + 1.05, g.z + f.t.z * k * .03, .38, .85, .06, { yaw, color: 0xffd9a0, glow: 1.2 }); } S.box(p.x, p.y + 2.3, p.z, 1.5, .16, .12, { yaw, color: 0x7affb0, glow: 2 }); }
    }
    const walk = { kind: 13 };
    walks.forEach(([a, b], w) => {
      for (let s = a + 3, i = 0; s + 22 < b; s += 23, i++) {
        const f = at(s + 9), back = (i + w) % 2, from = q(back ? s + 18 : s, -6.4 - .9 * (i % 2), CY), d = f.t.clone().setY(0).normalize().multiplyScalar(back ? -1 : 1);
        person(S, from, d, i * 3 + w, { pose: 'walk', like: { ...walk, win: Math.atan2(d.z, d.x), gloss: (i * .37) % 1 } });
        for (let k = 0; k < 3; k++) { const p = q(s + 5 + k * 1.3 + rnd(), CW[0] + .55, CY); if (rnd() < .75) person(S, p, f.r.clone().multiplyScalar(k === 1 ? 1 : -1), i * 5 + k, { pose: k === 1 ? (i % 2 ? 'wave' : 'pad') : 'lean' }); }
      }
    });

    await K.rest();

    // A gate every 24 m carries lamps. Out in the cut it hangs from brackets on the nearer rock face. Inside the cavern
    // its cables run up to Grow's rim or its hub.

    const PHI = Math.PI / 4, HALF = Math.acos(.407), gates = [];
    for (const s of steps(F0 + 5, F1 - 8, 24)) if (!tight || reach(s) > 21) gates.push(s);
    const lampAt = (S, p, o = {}) => S.box(p.x, p.y, p.z, .5, .22, .5, { color: 0xffe2b8, glow: 2.6, ...o });
    for (const s of gates) {
      const top = 6.1, r = reach(s), f = at(s), yaw = face(f.t.x, f.t.z), a = Math.atan2(f.o.z - Z, f.o.x - X);
      for (const k of [-1, 1]) {
        S.beam(q(s, k * 5.6, -4.2), q(s, k * 5.6, 3.4), .5, .6, { color: STEEL }); S.beam(q(s, k * 5.6, 3.2), q(s, k * 3.4, top), .5, .6, { color: STEEL });
        S.beam(q(s - .32, k * 5.9, -2.6), q(s - .32, k * 5.9, 3), .1, .06, { color: AMBER, glow: 1.6 });
        lampAt(S, q(s, k * 4.9, 4)); const j = q(s, k * 5.6, -.5); S.box(j.x, j.y, j.z, .9, .5, .9, { yaw, color: PALE });
      }
      S.beam(q(s, -3.6, top), q(s, 3.6, top), .5, .6, { color: STEEL }); S.beam(q(s, -3, top + .36), q(s, 3, top + .36), .12, .1, { color: LINE, glow: 1.4 });
      const side = [-1, 1].map(k => { const w = Math.atan2(Math.sin(a - PHI - k * HALF), Math.cos(a - PHI - k * HALF)); return { k, w, d: r * Math.abs(Math.sin(w)), c: r * Math.cos(w) }; }).sort((x, y) => x.d - y.d)[0];
      if (r > 64 && side.d < 60 && side.c > 58) {
        const b = PHI + side.k * HALF, foot = h => new V(X + Math.cos(b) * side.c, f.o.y + h, Z + Math.sin(b) * side.c), n = foot(0).sub(f.o).setY(0).normalize(), near = Math.sign(n.dot(f.r)) || 1, e = q(s, near * 5.6, top - .6), low = q(s, near * 5.6, -3.9);
        const wy = face(-n.x, -n.z), plate = (h, w, t) => { const p = foot(h).addScaledVector(n, -.4); S.box(p.x, p.y - t / 2, p.z, w, t, 1.2, { yaw: wy, color: PALE }); for (const i of [-1, 1]) for (const j of [-1, 1]) { const g = p.clone().addScaledVector(new V(-n.z, 0, n.x), i * w * .36).addScaledVector(n, -.7); S.box(g.x, g.y + j * t * .34 - .2, g.z, .5, .4, .4, { yaw: wy, color: DARK }); } };

        // The bracket is a braced arm, a strut from below, and two stays from high on the face.

        S.beam(e, foot(top - .6), .7, .8, { color: STEEL }); S.beam(low, foot(-3.9), .6, .6, { color: STEEL }); S.beam(low, foot(-17), .8, .8, { color: STEEL });
        const N = Math.max(2, Math.round(side.d / 7)); for (let i = 0; i < N; i++) { const u = lerp(0, 1, i / N), v = lerp(0, 1, (i + 1) / N), g = (h, k) => (h > 0 ? e : low).clone().lerp(foot(h), k); S.beam(g(i % 2 ? -3.9 : top - .6, u), g(i % 2 ? top - .6 : -3.9, v), .26, .26, { color: PALE }); if (i) lampAt(S, g(top - .6, u).add(new V(0, -.75, 0)), { color: i % 2 ? 0xff5a3a : 0xffe2b8 }); }
        plate(top - .6, 3.4, 3); plate(-3.9, 3, 2.4); plate(-17, 3, 3); plate(38, 3, 4);
        for (const k of [-3, 3]) S.bar(q(s, near * 5.6, top).addScaledVector(f.t, k * .3), foot(38).addScaledVector(f.t, k * .3), .13, { color: 0xc8d4e0, glow: .22, seg: 5 });
      } else for (const k of [-1, 1]) {
        const inner = r < 34, p = q(s, k * 5.2, top), h = inner ? new V(X + Math.cos(a + k * .5) * 13, Y + GROW - 2.4, Z + Math.sin(a + k * .5) * 13) : new V(X + Math.cos(a + k * .16) * 50, Y + GROW - 1.6, Z + Math.sin(a + k * .16) * 50);
        S.beam(q(s, k * 3.4, top), p, .4, .4, { color: STEEL }); S.bar(p, h, .14, { color: 0xc8d4e0, glow: .25, seg: 5 }); S.bar(h, h.clone().lerp(p, .1), .4, { color: PALE, seg: 6 });
      }
    }

    await K.rest();

    // Out in the cut: a roof with girders and lamps over it, and a ropeway (INVENTED) that takes cabins from Harvest's
    // rim to a landing on the slope.

    const pol = (a, r, y) => new V(X + Math.cos(PHI + a) * r, Y + y, Z + Math.sin(PHI + a) * r), roof = { kind: 16 }, top = -15, lid = [];
    for (let i = 0; i < 16; i++) for (let j = 0; j < 8; j++) { const a = lerp(-HALF, HALF, i / 16), b = lerp(-HALF, HALF, (i + 1) / 16), r = lerp(0, 272, j / 8), e = lerp(0, 272, (j + 1) / 8); lid.push([pol(a, r, top), pol(b, r, top), pol(b, e, top), pol(a, e, top)]); }
    quads(S, lid, { color: 0x30363f, ...roof });
    for (let i = 0; i <= 10; i++) { const a = lerp(-HALF + .02, HALF - .02, i / 10), p = pol(a, 46, top - 2), e = pol(a, 262, top - 2); S.beam(p, e, 1.6, 3.4, { color: STEEL, ...roof }); for (let r = 58; r < 262; r += 17) { const l = pol(a, r, top - 5.2); S.box(l.x, l.y, l.z, 1.5, .5, 1.5, { color: i % 2 ? 0xffe2b8 : 0xcfe6ff, glow: 2.4, ...roof }); } }
    for (let r = 70; r < 262; r += 24) for (let i = 0; i < 20; i++) S.beam(pol(lerp(-HALF, HALF, i / 20), r, top - 1.4), pol(lerp(-HALF, HALF, (i + 1) / 20), r, top - 1.4), .9, 1.8, { color: PALE, ...roof });

    // The ropeway runs beside the bridge, on whichever side of the cut's middle it is, and well clear of it.

    const out = path.sample(SC + (reach(s0) > reach(s1) ? s0 - SC : s1 - SC) * .6), lean = Math.atan2(out.z - Z, out.x - X) - PHI, wide = Math.max(reach(s0), reach(s1));
    if (wide > 120) {
      const a = lean - Math.sign(lean) * .36, from = pol(a * .86, 58, hit.y - 4), to = pol(a, 213, slope(213) + 13), sag = k => from.clone().lerp(to, k).add(new V(0, -18 * k * (1 - k), 0)), d = to.clone().sub(from).setY(0).normalize(), n = new V(-d.z, 0, d.x), yaw = face(d.x, d.z);
      ROPE.push(from.clone(), to.clone());
      for (const e of [-3.4, 3.4]) for (let i = 0; i < 24; i++) S.bar(sag(i / 24).addScaledVector(n, e), sag((i + 1) / 24).addScaledVector(n, e), .09, { color: 0xd0dae4, glow: .3, seg: 4 });
      for (let i = 0; i < 12; i++) {
        const e = i % 2 ? 3.4 : -3.4, like = { kind: 15, win: i % 2 ? .021 : -.021, gloss: i / 12 }, p = (l, sd, h) => from.clone().addScaledVector(d, l).addScaledVector(n, e + sd).add(new V(0, h, 0)), b = (l, sd, h, w, H, D, o) => { const c = p(l, sd, h); S.box(c.x, c.y, c.z, w, H, D, { yaw, ...like, ...o }); }, c = [0xe85a3a, 0x3a9ab8, 0xe8b83a][i % 3];
        b(0, 0, -7, 3.6, 1.5, 6.4, { color: c, glow: .35 }); b(0, 0, -5.5, .7, .7, 5, { color: 0xb8743a, glow: .5 }); b(0, 0, -3.95, 2.6, .12, 5.4, { color: 0xffe2b0, glow: 2 }); for (const s of [-1.6, 1.6]) { b(0, s, -5.5, .08, .5, 6, { color: c, glow: .4 }); b(0, s, -4, .1, .16, 6, { color: 0xffc070, glow: 1.4 }); } b(0, 0, -3.8, 3.7, .5, 6.6, { color: c, glow: .3 });
        for (const l of [-3, -1, 1, 3]) for (const s of [-1.7, 1.7]) b(l, s, -5.5, .2, 1.7, .22, { color: DARK });
        for (const [l, s] of [[-2, -.9], [0, .9], [1.8, -.6], [2.2, 1]]) person(S, p(l, s, -5.5), n.clone().multiplyScalar(Math.sign(s)), i + Math.round(l + 3), { like });
        S.beam(p(-1.2, 0, -3.4), p(0, 0, 0), .22, .22, { color: PALE, ...like }); S.beam(p(1.2, 0, -3.4), p(0, 0, 0), .22, .22, { color: PALE, ...like }); b(0, 0, -.2, .5, .5, 2.2, { color: STEEL });
        b(0, 0, -7.3, .5, .3, .5, { color: i % 2 ? 0x7affb0 : 0xff5a4a, glow: 2.6 });
      }

      // The landing on the slope, and the mast on Harvest's rim.

      const L = to.clone(), put = (l, sd, h, w, H, D, o) => { const c = L.clone().addScaledVector(d, l).addScaledVector(n, sd).add(new V(0, h, 0)); S.box(c.x, c.y, c.z, w, H, D, { yaw, ...o }); };
      put(6, 0, -9.4, 17, 1, 17, { color: STEEL }); put(7, 0, -22, 13, 12.6, 12, { color: 0x5a6070, kind: 1, win: 1.2 }); put(5, 0, 1.4, 17, 1, 18, { color: 0xc88a3a, glow: .15 }); put(13, 0, -8.4, 15, 9.8, 3, { color: 0x6a7484, kind: 1, win: 1.5 });
      for (const l of [-3, 12]) for (const s of [-7.6, 7.6]) put(l, s, -8.4, .8, 9.8, .8, { color: PALE }); put(-4.1, 0, 1.5, 16, .5, .3, { color: AMBER, glow: 2 }); for (const s of [-5, 0, 5]) put(2, s, .9, 1.6, .3, 9, { color: 0xffe2b8, glow: 1.8 });
      for (let i = 0; i < 7; i++) person(S, L.clone().addScaledVector(d, rnd() * 8).addScaledVector(n, (rnd() - .5) * 13).add(new V(0, -8.4, 0)), d.clone().negate(), i);
      for (const e of [-4.6, 4.6]) S.beam(from.clone().addScaledVector(n, e).setY(Y + HARVEST - 1), from.clone().addScaledVector(n, e * .9).add(new V(0, 1.4, 0)), .9, .9, { color: PALE }); S.beam(from.clone().addScaledVector(n, -5).add(new V(0, 1.2, 0)), from.clone().addScaledVector(n, 5).add(new V(0, 1.2, 0)), .9, 1, { color: STEEL });
    }

    // Two riggers on a cradle work at the rock face, with a welding spark.

    { const s = gates.find(s => s > s0 + 70) + 12, f = at(s), a = Math.atan2(f.o.z - Z, f.o.x - X) - PHI, k = Math.sign(a), r = reach(s), w = HALF - Math.abs(a);
      if (r > 80 && w > .05 && w < .45) {
        const g = pol(k * HALF, r * Math.cos(w), 0).setY(f.o.y - 1), n = g.clone().sub(f.o).setY(0).normalize(), t = new V(-n.z, 0, n.x), yaw = face(-n.x, -n.z), p = (l, d, h) => g.clone().addScaledVector(t, l).addScaledVector(n, -d).add(new V(0, h, 0)), b = (l, d, h, W, H, D, o) => { const c = p(l, d, h); S.box(c.x, c.y, c.z, W, H, D, { yaw, ...o }); };
        b(0, 1.6, -.3, 9, .3, 2.4, { color: HAZARD, glow: .2 }); b(0, 2.7, 1, 9, .12, .1, { color: HAZARD, glow: .6 }); for (const l of [-4.4, -1.5, 1.5, 4.4]) b(l, 2.7, 0, .12, 1.1, .12, { color: PALE });
        for (const l of [-4.2, 4.2]) S.bar(p(l, 1.4, 0), p(l, .8, 44), .07, { color: 0xd0dae4, glow: .3, seg: 4 });
        person(S, p(-1.6, 1.5, 0), n, 5, { pose: 'lean', coat: 0xff8a2a }); person(S, p(2.4, 1.8, 0), n, 8, { pose: 'pad', coat: 0xff8a2a }); b(-1.6, .6, 1, .3, .3, .3, { color: 0xd8f0ff, glow: 5, kind: 6, gloss: .4 }); b(-3.6, 1.6, 0, 1, .9, .8, { color: 0xc8443a, glow: .2 });
        for (const l of [-3.6, 3.6]) b(l, 2.2, 2.3, .7, .5, .3, { color: 0xffe2b8, glow: 2.6 });
      }
    }
    SIGN_AT.push(...gates);

    await K.rest();

    // The sleeves: a lined steel mouth that laps over the end of the bore, with ribs, a striped rim and a ring of lamps.

    for (const [s, d] of [[s0, 1], [s1, -1]]) {
      const inn = s - d * 14, out = s + d * 8, lo = Math.min(inn, out), hi = Math.max(inn, out);
      sweep(S, round(6.25), lo, hi, { color: 0x6c7683, glow: .05 }, 3); sweep(S, round(7), lo, hi, { color: STEEL }, 3);
      for (let k = 0; k < 6; k++) { hoop(S, inn + d * (1.6 + k * 4), 6, 7.25, .7, { color: PALE }); if (k % 2) hoop(S, inn + d * (3.4 + k * 4), 6.1, 6.24, .22, { color: AMBER, glow: 1.7 }); }
      hoop(S, out, 5.7, 7.9, 1.3, { color: PALE }); hoop(S, out + d * .7, 6.1, 6.35, .16, { color: LINE, glow: 2 });
      for (let i = 0; i < 28; i++) if (i % 2 === 0) for (const e of [.2, .75]) { const a = i / 28 * TAU, b = a + TAU / 30, w = (r, a) => q(out + d * .72, Math.cos(a) * r, Math.sin(a) * r); if (e < .5) quads(S, [[w(6.5, a), w(7.8, a + .1), w(7.8, b + .1), w(6.5, b)]], { color: HAZARD, glow: .55 }); }
      for (let i = 0; i < 10; i++) { const a = (i + .5) / 10 * TAU, w = (s, r) => q(s, Math.cos(a) * r, Math.sin(a) * r); S.beam(w(out - d * 6, 8.6), w(out - d * .4, 7.6), .5, .6, { color: STEEL }); lampAt(S, w(out + d * .2, 8.15), { color: i % 2 ? 0xffe2b8 : 0xffa04a }); }
      const g = q(out - d * 1, 0, 8.6), f = at(out); S.box(g.x, g.y, g.z, 9, 2.6, .8, { yaw: face(f.t.x, f.t.z), color: DARK });
    }

    // The hall in the spindle (INVENTED "Level 3 1/2"): the tube runs between the lifts, past two platforms with people
    // on them. Lit rings close the spindle above and below.

    if (pierced) {
      const C = new V(X, YC, Z), f = at(SC), out = f.o.clone().sub(C).setY(0), p = (a, r, h) => new V(X + Math.cos(a) * r, YC + h, Z + Math.sin(a) * r), h = (l, sd, up) => C.clone().add(out).addScaledVector(f.t.clone().setY(0).normalize(), l).addScaledVector(f.r, sd).add(new V(0, up, 0));
      const A0 = Math.PI / 4 + hit.turn;
      for (const k of [-1, 1]) {
        const y0 = k > 0 ? 8.4 : -10, low = HARVEST + 7.4 - hit.y, sill = k > 0 ? 8.02 : low > -12 && low < -5.5 ? low + .1 : -8.02;
        S.drum(X, YC + y0, Z, 9.8, 9.8, 1.6, { seg: 6, color: PALE }); S.drum(X, YC + (k > 0 ? 8.1 : -8.4), Z, 9.6, 9.6, .3, { seg: 24, color: DARK });
        for (const [r, c, g] of [[8.6, AMBER, 1.6], [6.4, 0xffe6b8, 1.1], [4.2, 0xffe6b8, .9], [2, 0xfff4dc, 1.4]]) S.add(new THREE.TorusGeometry(r, .16, 5, 36).rotateX(Math.PI / 2), { color: c, glow: g, at: [X, YC + sill, Z] });
        for (let i = 0; i < 12; i++) S.beam(p(i / 12 * TAU, 2.2, sill), p(i / 12 * TAU, 8.4, sill), .22, .2, { color: STEEL });
        if (k < 0) for (let i = 0; i < 6; i++) { const c = p(i / 6 * TAU + .3, 10.2, sill); S.drum(c.x, c.y, c.z, 1.1, 1.1, .7, { seg: 10, color: PALE }); S.drum(c.x, c.y + .7, c.z, .8, .8, .1, { seg: 10, color: 0x7af0e0, glow: 1.2 }); if (i % 2) person(S, p(i / 6 * TAU + .8, 10, sill), new V(rnd() - .5, 0, rnd() - .5), i, { pose: 'pad', coat: HAZARD }); }
      }
      for (let i = 0; i < 6; i++) {
        const a = A0 + i * TAU / 6, m = a + TAU / 12, c = p(m, 9.3, 0);

        // Guide rails beside each lift, and a column between two lifts where the tube leaves room.

        for (const k of [-1, 1]) S.beam(p(a + k * .11, 12.6, -8.3), p(a + k * .11, 12.6, 8.3), .09, .09, { color: LINE, glow: .35 });
        if (hit.gap(c.x, c.z) < R + 1.2) continue;
        S.beam(p(m, 9.3, -8.4), p(m, 9.3, 8.4), .9, .9, { color: PALE }); S.beam(p(m, 8.8, -8.2), p(m, 8.8, 8.2), .14, .2, { color: 0xffe2b0, glow: 1.8 });

        // An open hoist goes up and down between Harvest and Grow behind each column, with one person in it.

        const like = { kind: 12, win: 24, gloss: i * .23 % 1 }, e = p(m, 12.4, -14), n = new V(Math.cos(m), 0, Math.sin(m)), yaw = face(n.x, n.z), b = (l, d, h, w, H, D, o) => S.box(e.x - n.z * l + n.x * d, e.y + h, e.z + n.x * l + n.z * d, w, H, D, { yaw, ...like, ...o });
        b(0, 0, 0, 3, .3, 2.6, { color: HAZARD, glow: .3 }); b(0, 0, 3.1, 3.2, .4, 2.8, { color: 0xc85a3a, glow: .3 }); b(0, 0, 2.98, 2.2, .1, 1.8, { color: 0xffe6c0, glow: 2.4 }); b(0, 1.25, .3, 2.9, 2.7, .1, { color: 0xffc890, glow: .5 });
        for (const l of [-1.4, 1.4]) for (const d of [-1.2, 1.2]) b(l, d, .3, .16, 2.8, .16, { color: PALE }); b(0, -1.25, 1.2, 2.8, .1, .1, { color: AMBER, glow: 1.6 });
        person(S, e.clone().add(new V(0, .3, 0)), n.clone().negate(), i + 2, { pose: i % 2 ? 'stand' : 'pad', like }); b(.9, .4, .3, .8, .8, .8, { color: 0x3a8ab0, glow: .3 });
        for (const y of [-6, 0, 6]) S.drum(c.x, YC + y, c.z, .85, .85, .5, { seg: 8, color: STEEL });
      }
      for (const k of [-1, 1]) {
        const deck = [], back = [];
        for (let l = -7.6; l < 7.5; l += .8) { const w = v => Math.sqrt(Math.max(0, 9.4 ** 2 - v * v)), g = (l, sd, u) => h(l, k * sd, u), a = Math.max(5.3, w(l)), b = Math.max(5.3, w(l + .8)); deck.push([g(l, 5.2, -3.1), g(l, a, -3.1), g(l + .8, b, -3.1), g(l + .8, 5.2, -3.1)], [g(l, 5.2, -3.6), g(l, a, -3.6), g(l + .8, b, -3.6), g(l + .8, 5.2, -3.6)], [g(l, a, -3.6), g(l, a, -3.1), g(l + .8, b, -3.1), g(l + .8, b, -3.6)]); back.push([g(l, a - .1, -3.08), g(l, a - .1, -2.95), g(l + .8, b - .1, -2.95), g(l + .8, b - .1, -3.08)]); }
        quads(S, deck, { color: 0x6a5c50, glow: .16 }); quads(S, back, { color: AMBER, glow: 1.9 });
        S.beam(h(-7.4, k * 5.35, -3.02), h(7.4, k * 5.35, -3.02), .16, .08, { color: HAZARD, glow: 1.3 });

        // The lift door in the middle, its lamp, a bench and the people who wait.

        for (const e of [-1.5, 1.5]) S.beam(h(e, k * 9.2, -3.1), h(e, k * 9.2, .4), .3, .3, { color: PALE }); S.beam(h(-1.7, k * 9.2, .4), h(1.7, k * 9.2, .4), .4, .5, { color: PALE }); S.beam(h(-1.2, k * 9, .1), h(1.2, k * 9, .1), .14, .1, { color: k > 0 ? 0x7affb0 : 0xff6a4a, glow: 2.4 });
        S.beam(h(-5.2, k * 7.6, -2.7), h(-2.6, k * 8.2, -2.7), .5, .1, { color: 0xa8704a, glow: .2 });
        [[-5.6, 6.5, 'pad'], [-3.4, 6.9, 'stand'], [-1.1, 7.6, 'stand'], [.7, 6.6, 'wave'], [1.8, 8, 'stand'], [3.6, 6.7, 'pad'], [5.4, 6.3, 'stand']].forEach(([l, sd, pose], i) => person(S, h(l, k * sd, -3.1), i % 3 === 2 ? f.r.clone().multiplyScalar(k) : f.r.clone().multiplyScalar(-k).addScaledVector(f.t, (i % 2 - .5) * .9), i + (k > 0 ? 9 : 0), { pose }));
      }
    }

    await K.rest();

    // Fish crates ride Harvest's two belts, and hands work on the rim below the bridge.

    const ax = new V(Math.SQRT1_2, 0, Math.SQRT1_2);
    for (const [r, v, n] of [[22.8, .012, 12], [38.8, -.008, 20]]) for (let i = 0; i < n; i++) { const p = new V(X, Y + HARVEST + 4.1, Z).addScaledVector(ax, r), like = { kind: 14, win: v, gloss: i / n }; S.box(p.x, p.y, p.z, 1.7, .9, 1.5, { yaw: face(ax.x, ax.z), color: [0xd87a3a, 0x3a8ab0, 0xc8b04a][i % 3], glow: .35, ...like }); S.box(p.x, p.y + .9, p.z, 1.4, .12, 1.2, { yaw: face(ax.x, ax.z), color: 0xc8f4ff, glow: .8, ...like }); }
    for (let i = 0; i < 26; i++) { const b = at(i % 2 ? SC + 50 : SC - 50), a = Math.atan2(b.o.z - Z, b.o.x - X) + (rnd() - .5) * 1.5, p = new V(X + Math.cos(a) * 52.2, Y + HARVEST + 1.85, Z + Math.sin(a) * 52.2); person(S, p, new V(rnd() - .5, 0, rnd() - .5), i, { pose: i % 3 ? 'stand' : 'pad', coat: i % 2 ? HAZARD : 0x3ab0a0 }); }

    // The water ring that feeds both levels, with koi in it. Clamps hold it and pipes run up to Grow.

    const WR = 38, WY = hit.y + 9.7;
    for (let i = 0; i < 24; i++) {
      const a = i / 24 * TAU, c = new V(X + Math.cos(a) * WR, Y + WY, Z + Math.sin(a) * WR), g = new THREE.TorusGeometry(2.35, .16, 6, 20).rotateY(-a);
      S.add(g, { color: PALE, at: c }); S.bar(c.clone().add(new V(0, 2.3, 0)), c.clone().setY(Y + GROW - 1.4), .14, { color: PALE, seg: 5 });
      S.box(c.x, c.y + 2.3, c.z, .5, .4, .5, { color: LINE, glow: 1.6 });
    }
    for (const u of [-1, 1]) S.add(new THREE.TorusGeometry(WR + u * 1.6, .07, 4, 120).rotateX(Math.PI / 2), { color: 0x7af0e0, glow: 1.3, at: [X, Y + WY - 1.62, Z] });
    for (let i = 0; i < 54; i++) {
      const a = Math.floor(i / 6) / 9 * TAU + rnd() * .5, r = WR + (rnd() - .5) * 2.2, h = (rnd() - .5) * 2.2, v = [.05, .062, .045][i % 3], k = .8 + rnd() * .6, c = new V(X + Math.cos(a) * r, Y + WY + h, Z + Math.sin(a) * r), t = new V(-Math.sin(a), 0, Math.cos(a)), e = d => c.clone().addScaledVector(t, d * k), like = { kind: 10, win: v, color: [0xff7a2a, 0xf8f0e0, 0xffb02a, 0xf04a2a][i % 4], glow: .75, seg: 6, open: false };
      S.bar(e(.75), e(.2), .06 * k, { ...like, r1: .24 * k }); S.bar(e(.2), e(-.6), .24 * k, { ...like, r1: .05 * k });
      quads(S, [[e(-.5), e(-1.05).add(new V(0, .34 * k, 0)), e(-.85), e(-1.05).add(new V(0, -.34 * k, 0))], [e(.2).add(new V(0, .2 * k, 0)), e(-.1).add(new V(0, .42 * k, 0)), e(-.35), e(.1)]], { ...like, color: 0xffe0b0 });
    }
  });
  const mat = belowMat(K.light, K.at), root = new THREE.Group();
  ROPE.forEach((p, i) => mat.uniforms.uRope.value[i].copy(p));
  main.traverse(o => { if (o.isMesh) { o.material = mat; o.userData.noShadow = true; o.frustumCulled = false; } });
  K.group.add(root); root.add(main, signs.group);

  // Signs over the tube, read by a rider from either end.

  const sign = (text, s, side, up, to, size, color, o = {}) => { const f = at(s); signs.letters(text, { at: q(s, side, up).addScaledVector(f.t, to * -.5), yaw: face(-f.t.x * to, -f.t.z * to), size, color, mode: 'lit', glow: 1.4, ...o }); };
  sign('HARRIMAN', s0 + 7, 0, 9.9, -1, 1.5, 0xffd9a0); sign('HARRIMAN', s1 - 7, 0, 9.9, 1, 1.5, 0xffd9a0);
  if (pierced) for (const to of [1, -1]) {
    sign('LEVEL 3 1/2', SC - to * 10.4, 0, 6.9, to, 1.5, 0xffe2b0);
const g = SIGN_AT.filter(s => (SC - s) * to > 25 && Math.abs(SC - s) < 62).sort((a, b) => Math.abs(SC - a) - Math.abs(SC - b))[0] ?? SC - to * 44;
// A board hangs clear of the gate's posts, on one plate for both rows.

    const board = (dir, up, text, color) => sign(text, g - dir * .3, 9.3 * to, up, dir, 1.1, color, { align: dir * to > 0 ? 'left' : 'right' });
    { const f = at(g); signs.box(...q(g, 12.9 * to, .3).toArray(), 8.4, 4.1, 1.5, { yaw: face(-f.t.x, -f.t.z), color: 0x1c242e }); }
    board(to, 3.3, '3 GROW', 0x9aff7a); board(to, 1.4, '4 HARVEST', 0x7af0e0); board(-to, 3.3, '2 WATER', 0x8ab8ff); board(-to, 1.4, '5 SUBDOME', 0xffc080);
  }

  // Glass: the tube, the catwalk's screen and the water ring in one mesh.

  { const pos = [], nor = [], g = [], idx = [];
    const strip = (rows, n) => { for (const row of rows) for (const [p, m, k] of row) { pos.push(p.x, p.y, p.z); nor.push(m.x, m.y, m.z); g.push(...k); } const base = pos.length / 3 - rows.length * n; for (let i = 0; i + 1 < rows.length; i++) for (let k = 0; k + 1 < n; k++) { const a = base + i * n + k, b = a + n; idx.push(a, b, a + 1, a + 1, b, b + 1); } };
    const N = 25, prof = round(1, N - 1);
    const ring = []; for (let i = 0; i <= 120; i++) { const a = i / 120 * TAU, c = new V(Math.cos(a), 0, Math.sin(a)); ring.push(round(1, 14).map(([u, v], k) => { const m = c.clone().multiplyScalar(u).add(new V(0, v, 0)); return [new V(X, Y + hit.y + 9.7, Z).addScaledVector(c, 38).addScaledVector(m, 2.2), m, [a * 38, k / 14, 1]]; })); }
    strip(ring, 15);
    strip(steps(s0 + 7, s1 - 7, 3).map(s => prof.map(([u, v], k) => [q(s, u * R, v * R), at(s).r.clone().multiplyScalar(u).addScaledVector(UP, v), [s, k / (N - 1), 0]])), N);
    for (const [a, b] of tight ? [[s0 + 13, SC - 14.5], [SC + 14.5, s1 - 12]] : [[s0 + 13, s1 - 12]]) if (b > a) strip(steps(a, b, 6).map(s => [-3.1, -2.05].map(u => [q(s, -8.72, u), at(s).r, [s, 0, 2]])), 2);
    const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)).setAttribute('aG', new THREE.Float32BufferAttribute(g, 3)); geo.setIndex(idx);
    const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ vertexShader: GLASS_V, fragmentShader: GLASS_F, uniforms: { uTime: K.light.uTime }, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }));
    m.renderOrder = 3; m.userData.noShadow = true; m.frustumCulled = false;
    root.add(m);
  }

  const mid = at((s0 + s1) / 2).o;
  return { update(t, dt, cam) { root.visible = cam.position.distanceTo(mid) < 560; } };
}
