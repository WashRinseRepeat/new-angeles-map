// The Cinch crossing: a tube-lev ride leaves the rock through a terrace wall, runs through the town's open bowl in a
// glass tube and enters the far wall, or ends in the bowl. The tube hangs from the roof's net on cables that pinch to one line above each
// yoke, and a tie under each second yoke holds it down, as the town's own cables hold the roof. The bridge, its numbers
// and the pressure doors at both mouths are INVENTED.

import { bowl, crossing } from '../land/cinch.js';
import { LINE, R } from '../land/city.js';
import { stand } from '../kit.js';
import { LONG, clear, deck } from './cinch-deck.js';

const LAP = 5, SLEEVE = 14, FACE = 11, YOKE = 48;

// The ride's own crossing of the bowl.

const mine = (a, at) => crossing(at)?.all.find(c => { const p = c.path.sample(a.s); return Math.hypot(p.x - a.x, p.z - a.z) < 2 && Math.abs(p.y - a.y) < 2; }) ?? null;

export const OPEN = (a, at) => {
  const c = at && mine(a, at);
  return c ? { len: c.s1 - c.s0 + LAP * (c.ends[0] + c.ends[1]), mid: (c.s0 + c.s1 + LAP * (c.ends[1] - c.ends[0])) / 2 - a.s, sides: 'both', lo: -9, hi: 9, guide: false } : null;
};

export function prep({ THREE }) {
  const glass = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
    vertexShader: 'attribute float aTurn; varying float vT; varying vec3 vP, vN; void main() { vT = aTurn; vP = position; vN = normal; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying float vT; varying vec3 vP, vN;
      void main() {
        float f = pow(clamp(1. - abs(dot(normalize(vN), normalize(cameraPosition - vP))), 0., 1.), 3.), px = max(fwidth(vT), 1e-5), e = abs(fract(vT * 6. + .5) - .5) / 6.;
        float seam = (1. - smoothstep(.002, .002 + px, e)) * (1. - smoothstep(.004, .02, px));
        gl_FragColor = vec4(mix(vec3(.10, .15, .18), vec3(.45, .5, .5), f), .02 + .2 * f + .2 * seam);
      }`,
  });
  const panes = clear(THREE);
  return { glass, panes, stands: [stand(glass, { position: 3, normal: 3, aTurn: 1 }), stand(panes, { position: 3, normal: 3, uv: 2 })] };
}

export default async function build(K, a, { glass, panes } = prep(K)) {
  const hit = mine(a, K.at);
  if (!hit) return null;
  const { THREE, V, TAU, face } = K, B = bowl(K.at), { X, Y, Z } = B, { s0, s1 } = hit, { path } = a, { cos, sin, hypot, ceil, max, min, round } = Math;
  const STEEL = 0x5c6878, PALE = 0x9fb0c4, DARK = 0x2c333e, AMBER = 0xffb561, HAZARD = 0xffc21a, GREEN = 0x4fa35a, CRETE = 0xa39a88;

  // at(s) is the tube's frame: its center o, its heading t and its right r. q gives a point beside it.

  const frames = new Map();
  const at = s => { if (!frames.has(s)) { const p = path.sample(s), t = new V(...p.dir); frames.set(s, { o: new V(p.x, p.y, p.z), t, r: new V(-t.z, 0, t.x).normalize() }); } return frames.get(s); };
  const q = (s, side, up) => { const f = at(s); return f.o.clone().addScaledVector(f.r, side).add(new V(0, up, 0)); };
  const steps = (a, b, d) => { const n = max(1, round((b - a) / d)); return Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n); };
  const quads = (S, list, o) => {
    const pos = [];
    for (const [a, b, c, d] of list) for (const p of [a, b, c, a, c, d]) pos.push(p.x, p.y, p.z);
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    return S.add(g, o);
  };

  // A profile of [side, up] points drawn along the track.

  const sweep = (S, prof, a, b, o, d = 8) => {
    const l = [], n = steps(a, b, d);
    for (let i = 0; i + 1 < n.length; i++) for (let k = 0; k + 1 < prof.length; k++) l.push([q(n[i], ...prof[k]), q(n[i], ...prof[k + 1]), q(n[i + 1], ...prof[k + 1]), q(n[i + 1], ...prof[k])]);
    return quads(S, l, o);
  };
  const slab = (x0, x1, y0, y1) => [[x0, y0], [x0, y1], [x1, y1], [x1, y0], [x0, y0]];
  const circle = (r, n = 28) => Array.from({ length: n + 1 }, (_, i) => [cos(i / n * TAU) * r, sin(i / n * TAU) * r]);

  // A shape in a frame whose z points along way (1 with the ride), at s.

  const put = (S, g, s, way, o) => { const { o: c, r, t } = at(s), z = t.clone().multiplyScalar(way), x = r.clone().multiplyScalar(-way); return S.add(g.applyMatrix4(new THREE.Matrix4().makeBasis(x, new V().crossVectors(z, x), z).setPosition(c)), o); };
  const hoop = (S, s, r0, r1, d, o, n = 24) => { const g = new THREE.Shape(circle(r1, n).map(p => new THREE.Vector2(...p))); g.holes.push(new THREE.Path(circle(r0, n).map(p => new THREE.Vector2(...p)))); return put(S, new THREE.ExtrudeGeometry(g, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2), s, 1, o); };

  const signs = K.deep(), away = Math.sign((X - at(hit.s).o.x) * at(hit.s).r.x + (Z - at(hit.s).o.z) * at(hit.s).r.z) * -1;

  // tube(a, b) is the stretch between the sleeves, or up to the end of a line in the bowl. airs are the parts of it with
  // glass: a stop's deck lies open to the town's air. Yokes stand along the glass and at both ends of a deck.

  const hall = hit.deck, d0 = hall && hall.s - LONG / 2, d1 = hall && hall.s + LONG / 2, T0 = hit.ends[0] ? s0 + FACE : s0, T1 = hit.ends[1] ? s1 - FACE : s1;
  const airs = hall ? [[T0, d0], [d1, T1]].filter(([a, b]) => b - a > 6) : [[T0, T1]], glazed = s => airs.some(([a, b]) => s >= a && s <= b);
  const yokes = Array.from({ length: max(1, round((s1 - s0 - 80) / YOKE)) + 1 }, (_, i, n = max(1, round((s1 - s0 - 80) / YOKE))) => s0 + 40 + (s1 - s0 - 80) * i / n).filter(s => !hall || Math.abs(s - hall.s) > LONG / 2 + 20);
  if (hall) yokes.push(d0 - 3, d1 + 3);
  yokes.sort((a, b) => a - b);

  let gates = null;
  const S = K.deep(), main = S.group;
  {

    // The guideway is an open frame, so a rider sees the terraces and the garden between the rails.
    // A lit line on the crown shows the tube from afar, as on the lines above ground.

    const A = hit.ends[0] ? s0 - LAP : s0, E = hit.ends[1] ? s1 + LAP : s1;
    for (const [a, b] of [[A, T0], [T1, E]]) if (b > a) sweep(S, [[-3.6, -2.7], [3.6, -2.7], [3.3, -3.1], [0, -3.9], [-3.3, -3.1], [-3.6, -2.7]], a, b, { color: STEEL });
    for (const k of [-1, 1]) {
      sweep(S, slab(k * 1.95 - .6, k * 1.95 + .6, -3.2, -2.7), T0, T1, { color: STEEL });
      for (const e of [-.52, .52]) sweep(S, [[k * 1.95 + e - .05, -2.66], [k * 1.95 + e + .05, -2.66]], A, E, { color: LINE, glow: .8 });
      await K.rest();
      sweep(S, slab(k * 3.6 - .12, k * 3.6 + .12, -3.1, -2.5), A, E, { color: PALE });
      await K.rest();
    }
    await K.rest();
    for (let s = T0 + 4; s < T1; s += 4) S.beam(q(s, -3.6, -2.95), q(s, 3.6, -2.95), .34, .22, { color: DARK });
    for (const [a, b] of airs) steps(a, b, 12).forEach((s, i, n) => { if (i) S.bar(q(n[i - 1], 0, R + .15), q(s, 0, R + .15), .2, { color: LINE, glow: 1.4, px: 1.15, seg: 3, open: true }); });

    await K.rest();

    // A keel under the tube with a zigzag, and a string of lanterns along both edges.

    sweep(S, slab(-.3, .3, -6.6, -6.1), T0, T1, { color: STEEL });
    const zig = steps(T0, T1, 8);
    zig.forEach((s, i) => { if (i) for (const k of [-1, 1]) S.beam(q(zig[i - 1], i % 2 ? k * 3.6 : 0, i % 2 ? -3.1 : -6.2), q(s, i % 2 ? 0 : k * 3.6, i % 2 ? -6.2 : -3.1), .2, .2, { color: PALE }); });
    await K.rest();
    zig.forEach((s, i) => { if (i % 2 === 0 && glazed(s)) for (const k of [-1, 1]) { const p = q(s, k * 5.1, -2.9); S.beam(q(s, k * 3.6, -2.8), q(s, k * 5.1, -2.5), .12, .12, { color: PALE }); S.drum(p.x, p.y - .5, p.z, .26, .26, .6, { seg: 6, color: AMBER, glow: 1.2 }); } });
    await K.rest();

    // Slim hoops every 24 m, and a yoke at each hanger. Two cables leave the yoke, pinch under a collar and go on as one
    // line to the roof's net. Under each second yoke a tie goes down to the street or the garden.

    for (let s = s0 + 24; s < s1 - 16; s += 24) if (glazed(s) && !yokes.some(y => Math.abs(y - s) < 9)) {
      await K.rest();
      hoop(S, s, R + .02, R + .24, .5, { color: PALE }); hoop(S, s, R - .05, R + .01, .16, { color: LINE, glow: .9 });
    }
    for (const [i, s] of yokes.entries()) {
      await K.rest();
      const f = at(s), rad = hypot(f.o.x - X, f.o.z - Z), pinch = q(s, 0, 30), roof = new V(f.o.x, Y + B.roof(rad), f.o.z);
      hoop(S, s, R + .02, R + .6, 1.6, { color: STEEL }); hoop(S, s, R - .06, R + .01, .4, { color: AMBER, glow: 1.2 });
      for (const k of [-1, 1]) {
        S.beam(q(s, k * R, .2), q(s, k * 6.6, .2), 1.3, 1, { color: PALE });
        S.bar(q(s, k * 6.6, .4), pinch, .16, { color: 0xc8b890, glow: .25, seg: 5, px: .8 });
        S.beam(q(s, k * 6.5, .2), q(s, k * 7, .2), .5, .5, { color: GREEN, glow: 2 });
      }
      S.beam(q(s, away * 7, .2), q(s, away * 11.6, .2), .9, 2.6, { color: DARK });
      S.bar(pinch, roof, .24, { color: 0xc8b890, glow: .2, seg: 5, px: .8 });
      S.drum(pinch.x, pinch.y - 1.6, pinch.z, 1, .7, 3.2, { seg: 8, color: GREEN, glow: .5 });
      if (i % 2) {
        const low = q(s, 0, -20), foot = new V(f.o.x, Y + B.tread(rad), f.o.z);
        if (low.y - foot.y > 12) { for (const k of [-1, 1]) S.bar(q(s, k * 3.6, -3.1), low, .12, { color: 0xc8b890, glow: .25, seg: 5, px: .7 }); S.bar(low, foot, .2, { color: 0xc8b890, glow: .2, seg: 5, px: .7 }); S.drum(foot.x, foot.y, foot.z, 1.8, 1.4, 1.6, { seg: 8, color: CRETE }); }
      }
    }
    await K.rest();

    // The mouths: a lined sleeve in the rock, a collar over the hole in the terrace wall, and a frame on two legs. Its
    // pressure doors stand open on both sides of the tube.

    for (const [s, d] of [[s0, 1], [s1, -1]].filter((_, i) => hit.ends[i])) {
      const inn = s - d * SLEEVE, out = s + d * FACE, lo = min(inn, out), hi = max(inn, out);
      sweep(S, circle(6.2), lo, hi, { color: 0x6c7683 }, 5);
      await K.rest();
      sweep(S, circle(6.9), lo, hi, { color: STEEL }, 5);
      await K.rest();
      hoop(S, s, 6.8, 9, 11, { color: CRETE, kind: 4 });
      for (let k = 0; k < 6; k++) { hoop(S, inn + d * (2 + k * 4), 5.9, 6.25, .7, { color: PALE }); hoop(S, inn + d * (4 + k * 4), 6.05, 6.18, .24, { color: AMBER, glow: 1.6 }); }
      const W = 14.6, H = 8.6, plate = new THREE.Shape([[-W, -H + 2.6], [-W + 2.6, -H], [W - 2.6, -H], [W, -H + 2.6], [W, H - 2.6], [W - 2.6, H], [2.6 - W, H], [-W, H - 2.6]].map(p => new THREE.Vector2(...p)));
      plate.holes.push(new THREE.Path(circle(6.1, 36).map(p => new THREE.Vector2(...p))));
      const box = (x, y, z, w, h, l, o) => put(S, new THREE.BoxGeometry(w, h, l).translate(x, y, z), out, d, o);
      put(S, new THREE.ExtrudeGeometry(plate, { depth: 1.6, bevelEnabled: false }).translate(0, 0, -.8), out, d, { color: CRETE, kind: 4 });
      put(S, new THREE.RingGeometry(6.15, 7, 40).translate(0, 0, .86), out, d, { color: HAZARD, kind: 7, glow: .4 });
      put(S, new THREE.TorusGeometry(6.1, .16, 6, 40).translate(0, 0, .95), out, d, { color: LINE, glow: 2.2 });
      for (const k of [-1, 1]) {
        await K.rest();
        const half = new THREE.Shape();
        half.moveTo(0, -5.9); for (let i = 0; i <= 14; i++) { const a = -TAU / 4 + TAU / 2 * i / 14; half.lineTo(cos(a) * 5.9, sin(a) * 5.9); } half.closePath();
        const leaf = new THREE.ExtrudeGeometry(half, { depth: .9, bevelEnabled: false }).translate(0, 0, -.45);
        if (k < 0) leaf.rotateY(Math.PI);
        put(S, leaf.translate(k * 7.7, 0, 1.5), out, d, { color: 0x9aa0a4, kind: 2, gloss: .5 });
        box(k * 8.1, 0, 2, .7, 11, .16, { color: HAZARD, kind: 7, glow: .4 }); box(k * 10.4, 1.2, 2.02, 3, .3, .2, { color: 0xff4a3a, glow: 2 });
        for (const h of [-6.4, 6.4]) box(k * 10, h, 1.4, 8, .5, 1.4, { color: DARK });
        for (const h of [-3, 3]) box(k * 14.1, h, .95, .4, 1.8, .3, { color: AMBER, glow: 2.4 });
        const leg = q(out, k * 11.6, 0), foot = Y + B.tread(hypot(leg.x - X, leg.z - Z));
        S.beam(new V(leg.x, leg.y - H + 1, leg.z), new V(leg.x, foot - .5, leg.z), 2.2, 2.2, { color: CRETE, kind: 4 });
      }
      box(0, H + 1.2, 0, 21, 2.4, 1.2, { color: DARK });
      await K.rest();
    }
    if (hall) { await K.rest(); gates = await deck({ K, S, signs, hit, all: crossing(K.at), B, q, at, sweep, slab, quads, steps, away, glass: panes }); }
  }

  // Signs: the town's name where the sleeve starts, the next place on the ride over each mouth, and a number at each yoke.

  const sign = (text, s, up, way, size, color, { side = 0, ...o } = {}) => { const f = at(s); signs.letters(text, { at: q(s, side, up), yaw: face(f.t.x * way, f.t.z * way), size, color, mode: 'lit', glow: 1.4, ...o }); };
  const wrap = s => (path.closed === false ? s : ((s % path.len) + path.len) % path.len), next = (s, d) => [...path.sights, ...path.stops].map(o => ({ name: o.name, k: path.closed === false ? d * (o.s - s) : wrap(d * (o.s - s)) })).filter(o => o.k > 60 && o.name !== 'The Cinch').sort((a, b) => a.k - b.k)[0]?.name;
  for (const [s, d] of [[s0, 1], [s1, -1]].filter((_, i) => hit.ends[i])) {
    sign('THE CINCH', s - d * (SLEEVE - 1), 4.1, -d, .95, 0xffe2b0);
    const name = next(s, -d);
    if (name) sign(name.toUpperCase(), s + d * (FACE + 1.6), 9.8, d, min(1.4, 26 / name.length), 0xffe2b0);
  }
  yokes.forEach((s, i) => { for (const way of [-1, 1]) sign(String(901 + i), s + way * .7, .2, way, 1.6, 0xaef0b4, { glow: 1.2, side: 9.6 * away }); });

  // The glass, clear enough that the town shows in its own colors.

  {
    const pos = [], nor = [], turn = [], idx = [], N = 24;
    for (const [a, b] of airs) { const base = pos.length / 3; steps(a, b, 6).forEach((s, i) => circle(1, N).forEach(([u, v], k) => {
      const p = q(s, u * R, v * R), n = at(s).r;
      pos.push(p.x, p.y, p.z); nor.push(n.x * u, v, n.z * u); turn.push(k / N);
      if (i && k) { const b = base + i * (N + 1) + k, a = b - N - 1; idx.push(a - 1, b - 1, a, a, b - 1, b); }
    })); }
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)).setAttribute('aTurn', new THREE.Float32BufferAttribute(turn, 1));
    g.setIndex(idx);
    const m = new THREE.Mesh(g, glass);
    m.renderOrder = 4; m.frustumCulled = false; m.userData.noShadow = true;
    main.add(m);
  }

  // The bridge shows to a rider near the bowl, and from above ground while the camera is close enough to open the roof.

  if (gates) main.add(...gates.parts);
  return { doors: gates?.doors, update(t, dt, cam) { const c = cam.position, flat = hypot(c.x - X, c.z - Z), h = c.y - Y; main.visible = flat < 900 && h < 100 || h > flat * .25 && hypot(flat, h) < 2100; if (main.visible) gates?.update(dt, cam); } };
}
