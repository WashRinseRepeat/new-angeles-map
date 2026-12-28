// A tube-lev stop in the Cinch's open bowl. The town's air fills the bowl, so the stop has no walls and no roof. On the
// side of the center a narrow balcony with a glass floor leaves the view down to the garden free. The wide platform with
// seats and signs lies on the other side of the track. Stairs at one end lead under the track, a footbridge runs from
// the outermost stop to the street, and a short one joins two rides' stops. All shapes are INVENTED.
//
// deck() draws into the bridge's own shapes S. q(s, side, up) is a point beside the track, away the side (1 right, -1
// left of travel) that faces the terrace wall. It returns { parts, doors(side, k, from, to), update(dt, cam) } with the
// gates as in station.js.

import { GATES, LEN } from '../station.js';
import { CAR } from '../train.js';

// The deck's length, the height of its floor over the tube's center, the platforms' inner edge, and the outer edges of the
// balcony and the platform.

export const LONG = 74;
const FLOOR = -1.9, EDGE = 3.5, NEAR = 6.9, FAR = 10.4, LOW = -10.2;

// The glass of the floors and rails: nearly clear, brighter at a low angle.

export const clear = THREE => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
  vertexShader: 'varying vec2 vU; varying vec3 vP, vN; void main() { vU = uv; vP = position; vN = normal; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
  fragmentShader: 'varying vec2 vU; varying vec3 vP, vN; void main() { float f = pow(clamp(1. - abs(dot(normalize(vN), normalize(cameraPosition - vP))), 0., 1.), 4.); gl_FragColor = vec4(mix(vec3(.12, .2, .22), vec3(.6, .66, .62), f), .05 + .22 * f); }',
});

export async function deck({ K, S, signs, hit, all, B, q, at, sweep, slab, quads, steps, away, glass: clear }) {
  const { THREE, V, face } = K, { cos, sin, hypot, max, min, abs, round } = Math, { deck: hall } = hit, s0 = hall.s - LEN / 2, s1 = hall.s + LEN / 2, near = -away;
  const STEEL = 0x5c6878, PALE = 0x9fb0c4, DARK = 0x2c333e, AMBER = 0xffb561, WARM = 0xffd9a0, HAZARD = 0xffc21a, GREEN = 0x4fa35a, PAVE = 0x9a9080, glass = [];
  const pane = (a, b, c, d) => glass.push([a, b, c, d]), bar = (a, b, r, o) => S.bar(a, b, r, { seg: 4, ...o });
  const rail = (pts, o = {}) => pts.forEach((p, i) => {
    const up = h => p.clone().add(new V(0, h, 0));
    bar(p, up(1.08), o.slim ? .02 : .04, { color: PALE });
    if (i) { const w = pts[i - 1], u = h => w.clone().add(new V(0, h, 0)); bar(u(1.08), up(1.08), o.slim ? .018 : .045, { color: PALE }); pane(u(.1), up(.1), up(1), u(1)); }
  });

  // The balcony: a glass floor on slim joists, a thin line of light at its rim and a glass rail.

  const rows = steps(s0, s1, 5);
  rows.forEach((s, i) => {
    S.beam(q(s, near * EDGE, FLOOR - .14), q(s, near * NEAR, FLOOR - .1), .1, .2, { color: PALE });
    if (i) pane(q(rows[i - 1], near * EDGE, FLOOR), q(s, near * EDGE, FLOOR), q(s, near * NEAR, FLOOR), q(rows[i - 1], near * NEAR, FLOOR));
  });
  sweep(S, slab(near * EDGE - .14, near * EDGE + .14, FLOOR - .5, FLOOR + .02), s0, s1, { color: STEEL });
  sweep(S, slab(near * NEAR - .07, near * NEAR + .07, FLOOR - .1, FLOOR + .02), s0, s1, { color: PALE });
  sweep(S, [[near * (NEAR + .09), FLOOR - .09], [near * (NEAR + .09), FLOOR - .01]], s0, s1, { color: AMBER, glow: 1.2 });
  rail(rows.filter((_, i) => i % 2 === 0).map(s => q(s, near * NEAR, FLOOR)), { slim: true });

  await K.rest();

  // The platform: paving with a warning line, lamps under its rim, and the same rail behind it.

  const x = d => away * d;
  sweep(S, slab(x(EDGE), x(FAR), FLOOR - .5, FLOOR), s0, s1, { color: PAVE, kind: 4 });
  for (const [a, b, o] of [[EDGE + .02, EDGE + .16, { color: 0xfff0d0, glow: 1 }], [EDGE + .5, EDGE + .8, { color: HAZARD, kind: 7, glow: .2 }], [FAR - .5, FAR - .4, { color: AMBER, glow: .9 }]]) sweep(S, [[x(a), FLOOR + .02], [x(b), FLOOR + .02]], s0, s1, o);
  for (const k of [-1, 1]) sweep(S, [[k * (k === away ? FAR : NEAR) - k * .6, FLOOR - .52], [k * EDGE + k * .5, FLOOR - .52]], s0, s0 + .4, { color: DARK });
  steps(s0 + 3, s1 - 3, 9).forEach(s => {
    S.beam(q(s, x(EDGE), FLOOR - .7), q(s, x(FAR), FLOOR - .6), .3, .4, { color: STEEL });
    bar(q(s, x(EDGE + .3), FLOOR - 1), q(s, x(1.2), -6.2), .12, { color: PALE }); bar(q(s, near * (EDGE + .1), FLOOR - .4), q(s, near * 1.2, -6.2), .1, { color: PALE });
  });

  await K.rest();

  // Where the ride's own footbridges and stairs meet the rails, the rail stays open. gate(s, w) marks such a place.

  const top = all.pier && hypot(q(hall.s, 0, 0).x - B.X, q(hall.s, 0, 0).z - B.Z) > all.pier.r0 - 12, open = [s0 + 5, ...(top ? [hall.s] : [])];
  const back = steps(s0, s1, 3.5);
  let run = [];
  for (const s of back) { if (open.some(o => abs(o - s) < 3)) { if (run.length > 1) rail(run); run = []; } else run.push(q(s, x(FAR), FLOOR)); }
  if (run.length > 1) rail(run);

  // Low gate rails along both edges. The leaves slide in update().

  for (const k of [-1, 1]) {
    await K.rest();
    const cuts = [-LEN / 2, ...GATES.flatMap(z => [z - .95, z + .95]), LEN / 2];
    for (let i = 0; i < cuts.length; i += 2) {
      const [a, b] = [cuts[i], cuts[i + 1]].map(z => q(hall.s + z, k * (EDGE + .3), FLOOR)), u = h => [a, b].map(p => p.clone().add(new V(0, h, 0)));
      bar(...u(1.02), k === near ? .016 : .04, { color: PALE }); pane(u(.08)[0], u(.08)[1], u(.98)[1], u(.98)[0]);
      for (const p of [a, b]) S.beam(p, p.clone().add(new V(0, 1.06, 0)), k === near ? .05 : .1, .08, { color: DARK });
    }
    for (const z of GATES) S.beam(q(hall.s + z - .8, k * (EDGE + .75), FLOOR + .03), q(hall.s + z + .8, k * (EDGE + .75), FLOOR + .03), .5, .05, { color: GREEN, glow: .5 });
  }

  // Seats, planters and lamp posts along the platform, clear of the footbridge, and the town's name over them.

  for (let i = 0; i < 6; i++) {
    await K.rest();
    const z = hall.s + [-27, -18, -9, 9, 18, 27][i], a = q(z - 1.6, x(8.8), FLOOR), b = q(z + 1.6, x(8.8), FLOOR), lift = (p, h) => p.clone().add(new V(0, h, 0));
    if (i % 2) S.beam(lift(a, .45), lift(b, .45), .6, .1, { color: 0x8a5a34 }).beam(lift(a, .2), lift(b, .2), .3, .4, { color: DARK });
    else { S.beam(lift(a, .3), lift(b, .3), .9, .6, { color: 0xcfc6b2, kind: 4 }); for (let j = 0; j < 4; j++) S.add(new THREE.IcosahedronGeometry(.55 + (j % 2) * .2, 0), { color: [0x3f7a35, 0x56913f][j % 2], glow: .1, at: a.clone().lerp(b, .14 + j * .24).add(new V(0, .95, 0)) }); }
    const l = q(z + 3.2, x(9.7), FLOOR); bar(l, lift(l, 3.4), .07, { color: DARK }); S.drum(l.x, l.y + 3.4, l.z, .3, .22, .5, { seg: 8, color: WARM, glow: 2 });
  }
  const say = (text, s, side, up, way, size, color, o = {}) => { const f = at(s); signs.letters(text, { at: q(s, side, up), yaw: way === 'track' ? face(-f.r.x * away, -f.r.z * away) : face(f.t.x * way, f.t.z * way), size, color, mode: 'lit', glow: 1.4, ...o }); };
  for (const z of [-22, 22]) {
    await K.rest();
    const a = hall.s + z - 5, b = hall.s + z + 5;
    for (const s of [a, b]) bar(q(s, x(FAR - .1), FLOOR), q(s, x(FAR - .1), 2.4), .07, { color: DARK });
    S.beam(q(a, x(FAR - .1), 1.9), q(b, x(FAR - .1), 1.9), .2, 1.3, { color: 0x141b22 });
    say('THE CINCH', hall.s + z, x(FAR - .26), 1.95, 'track', .95, 0xffe2b0);
  }

  // The stairs at the start of the deck: a flight down from each side to a passage under the track.

  const flight = (a, b, w) => {
    const f = b.clone().sub(a).setY(0).normalize(), u = new V(f.z, 0, -f.x), n = max(2, round(abs(b.y - a.y) / .3)), list = [];
    for (let i = 0; i < n; i++) { const p = a.clone().lerp(b, i / n), r = a.clone().lerp(b, (i + 1) / n), l = (o, y, e) => new V(o.x + u.x * e * w / 2, y, o.z + u.z * e * w / 2); list.push([l(p, p.y, -1), l(p, p.y, 1), l(r, p.y, 1), l(r, p.y, -1)], [l(r, p.y, -1), l(r, p.y, 1), l(r, r.y, 1), l(r, r.y, -1)]); }
    quads(S, list, { color: PAVE, kind: 4 });
    for (const e of [-1, 1]) { const o = u.clone().multiplyScalar(e * w / 2); S.beam(a.clone().add(o).add(new V(0, -.25, 0)), b.clone().add(o).add(new V(0, -.25, 0)), .14, .5, { color: STEEL }); rail(steps(0, 1, .25).map(k => a.clone().lerp(b, k).add(o))); }
  };
  {
    const s = s0 + 5, end = s + 13, out = 1.5;
    for (const [k, w] of [[near, NEAR], [away, FAR]]) {
      await K.rest();
      S.beam(q(s - 1.4, k * (w + out), FLOOR - .2), q(s + 1.4, k * (w + out), FLOOR - .2), out * 2, .4, { color: PAVE, kind: 4 });
      flight(q(s + 1.4, k * (w + out), FLOOR), q(end, k * (w + out), LOW), 2.4);
      S.beam(q(end, k * (w + out), LOW - .2), q(end + 3, k * (w + out), LOW - .2), 3, .4, { color: PAVE, kind: 4 });
    }
    const a = q(end + 1.5, near * (NEAR + out), LOW), b = q(end + 1.5, away * (FAR + out), LOW);
    S.beam(a.clone().add(new V(0, -.2, 0)), b.clone().add(new V(0, -.2, 0)), 3, .4, { color: PAVE, kind: 4 });
    for (const e of [0, 3]) rail(steps(-NEAR - out, FAR + out, 3.5).map(k => q(end + e, away * k, LOW)));
    for (const k of [-4, 0, 4]) { const p = q(end + 1.5, k, -6.6); S.drum(p.x, p.y - .5, p.z, .24, .24, .5, { seg: 6, color: WARM, glow: 1.6 }); bar(q(end + .2, k, -6.3), q(end + .2, k, LOW), .07, { color: PALE }); bar(q(end + 2.8, k, -6.3), q(end + 2.8, k, LOW), .07, { color: PALE }); }
  }

  // A footbridge from a to b, w wide, with lamps on its rails and two keels.

  const walk = (a, b, w) => {
    const f = b.clone().sub(a).setY(0).normalize(), u = new V(f.z, 0, -f.x), n = max(2, round(a.distanceTo(b) / 8)), pts = e => Array.from({ length: n + 1 }, (_, i) => a.clone().lerp(b, i / n).addScaledVector(u, e));
    S.beam(a.clone().add(new V(0, -.15, 0)), b.clone().add(new V(0, -.15, 0)), w, .3, { color: PAVE, kind: 4 });
    for (const e of [-w / 2, w / 2]) {
      const p = pts(e); rail(p); S.beam(p[0].clone().add(new V(0, -.7, 0)), p[n].clone().add(new V(0, -.7, 0)), .2, .9, { color: STEEL });
      S.beam(p[0].clone().add(new V(0, 1.16, 0)), p[n].clone().add(new V(0, 1.16, 0)), .07, .05, { color: WARM, glow: 1 });
    }
    return pts;
  };
  const { X, Y, Z } = B;
  await K.rest();
  if (top) {
    const { a, r0, r1, y } = all.pier, from = q(hall.s, x(FAR), FLOOR), p = (r, h) => new V(X + cos(a) * r, Y + h, Z + sin(a) * r), pts = walk(from, p(r1, y), 4.4);
    for (const k of [.36, .72]) for (const e of [-2.4, 2.4]) { const i = round(k * (pts(0).length - 1)), o = pts(e)[i], r = r0 + (r1 - r0) * k; bar(o, new V(o.x, Y + B.roof(min(r, 740)), o.z), .14, { color: 0xc8b890, glow: .2, px: .7 }); }
    say('Way out 出口', hall.s, x(FAR - .1), 1.1, 'track', .5, 0x70ffa0);
    for (const e of [-2.5, 2.5]) bar(q(hall.s + e, x(FAR), FLOOR), q(hall.s + e, x(FAR), 1.6), .09, { color: DARK });
    S.beam(q(hall.s - 2.6, x(FAR), 1.6), q(hall.s + 2.6, x(FAR), 1.6), .3, .3, { color: DARK });
  } else {

    // The way over to the next stop outward, at the far end of both decks.

    const from = q(hall.s + 26, x(FAR), FLOOR), other = all.all.filter(c => c !== hit && c.deck).map(c => { const n = c.path.near(from.x, from.z); return { c, n, p: c.path.sample(n.s) }; }).sort((a, b) => a.n.dist - b.n.dist)[0];
    if (other && other.n.dist < 60 && abs(other.n.s - other.c.deck.s) < LEN / 2) { const { p, n } = other, k = NEAR / n.dist; walk(from, new V(p.x + (from.x - p.x) * k, p.y + FLOOR, p.z + (from.z - p.z) * k), 3); }
  }

  await K.rest();
  const pos = [], uv = [];
  for (const [a, b, c, d] of glass) { const w = a.distanceTo(b), h = b.distanceTo(c); for (const [p, u, v] of [[a, 0, 0], [b, w, 0], [c, w, h], [a, 0, 0], [c, w, h], [d, 0, h]]) { pos.push(p.x, p.y, p.z); uv.push(u, v); } }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  const panes = new THREE.Mesh(g, clear);
  panes.renderOrder = 5; panes.frustumCulled = false; panes.userData.noShadow = true;

  await K.rest();

  // The gate leaves, two to a gate. held is what the loop asks for, and the two gates beside a standing cab open too.

  const m = new THREE.Matrix4(), list = [-1, 1].flatMap(k => GATES.flatMap(z => [-1, 1].map(e => ({ k, z, e })))), base = list.map(({ k, z }) => { const { t, r } = at(hall.s + z), o = q(hall.s + z, k * (EDGE + .38), FLOOR); return new THREE.Matrix4().makeBasis(r.clone().negate(), new V(0, 1, 0), t.clone().setY(0).normalize()).setPosition(o); });
  const leaves = K.copies(n => { n.box(0, .1, 0, .05, .06, .84, { color: PALE }).box(0, .98, 0, .06, .06, .84, { color: PALE }).box(0, .1, 0, .03, .9, .06, { color: PALE }).box(0, .5, 0, .04, .1, .8, { color: AMBER, glow: .9 }); }, base, { moving: true, deep: true });
  leaves.frustumCulled = false;
  const ALL = [-Infinity, Infinity], k = { '-1': 0, 1: 0 }, held = { '-1': 0, 1: 0 }, span = { '-1': ALL, 1: ALL }, was = new V(1e9, 0, 0), shift = new THREE.Matrix4();
  const place = () => { list.forEach((o, i) => { const open = o.z > span[o.k][0] && o.z < span[o.k][1] ? k[o.k] : 0; leaves.setMatrixAt(i, m.copy(base[i]).multiply(shift.makeTranslation(0, 0, o.e * (.46 + .8 * open)))); }); leaves.instanceMatrix.needsUpdate = true; };
  place();
  return {
    parts: [panes],
    doors(side, open, from = -Infinity, to = Infinity) { held[side] = open; if (open > 0) span[side] = [from, to]; },
    update(dt, cam) {
      const c = cam.position, n = hit.path.near(c.x, c.z), f = at(hall.s), here = abs(n.s - hall.s) < LEN / 2 && n.dist < EDGE && abs(c.y - f.o.y) < 4, still = dt > 0 && here && c.distanceTo(was) < .4 * dt, side = (c.x - f.o.x) * f.r.x + (c.z - f.o.z) * f.r.z > 0 ? 1 : -1;
      was.copy(c);
      let moved = false;
      for (const s of [-1, 1]) {
        const mine = still && side === s, want = max(held[s], mine ? 1 : 0), to = want > k[s] ? min(want, k[s] + dt / 1.1) : max(want, k[s] - dt / 1.1);
        if (mine) span[s] = [n.s - hall.s - CAR / 2, n.s - hall.s + CAR / 2];
        if (to !== k[s]) { k[s] = to; moved = true; }
      }
      if (moved) place();
    },
  };
}
