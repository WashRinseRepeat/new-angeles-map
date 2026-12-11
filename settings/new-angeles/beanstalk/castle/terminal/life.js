// The terminal's life, in castle space. Timing, looks and counts are invented.
//
//   passenger pods   Midway's climber lanes: two in on the tether's +z face, two out on its -z face (life 3). They
//                    rise through the bay's ceiling doors into the well, and come down through them
//   cargo pods       He-3 pods leave the yard every 60 s down the ramp and run down the heavy track (life 4)
//   slingshot pods   climb the heavy track fast from Midway and switch into the core without stopping
//   bay              three cranes lift pods between floors, crews walk the floors, welding flashes (life 17)
//   yard             a gantry moves off the next cargo pod before it leaves
//   windows          a few terminal windows switch every few seconds (life 24)
//   lamps            dock approach chase (26), escape-pod racks (33), beacons (25), airlock puffs (32), all one
//                    Points
//
// life(ctx, hull) takes hull()'s curves and tips and returns { update(t), hold(on, t), clip }. clip lists the
// materials the terminal's cut clips.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { F, cp } from './hull.js';

// The Root's beanpod and climber shapes, copied from landmarks/hall.js, which would load the city's engine with
// it. A beanpod is a capsule r in radius and 2 h tall with lit window bands, a cyan stripe and a beacon, its clamps
// on -x. A climber is a drive frame on the ribbon's +z face with one pod hanging below it, scaled as the Root's.

function beanpod(C, r = 6, h = 10.5) {
  const part = (g, rgb) => {
    g = g.index ? g.toNonIndexed() : g;
    g.deleteAttribute('uv');
    if (rgb) g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => rgb).flat(), 3));
    return g;
  };
  const box = (w, bh, d, x, y, z) => new THREE.BoxGeometry(w, bh, d).translate(x, y, z);
  const body = mergeGeometries([new THREE.CapsuleGeometry(r, 2 * (h - r), 8, 24), ...[-4, 4].map(y => box(1.6, 3, 2.4, -r - .6, y, 0))].map(g => part(g)));
  const lit = mergeGeometries([
    ...[-1.5, 3].map(y => part(new THREE.CylinderGeometry(r + .08, r + .08, 1.6, 32, 1, true).translate(0, y, 0), C.WARM)),
    part(box(.3, 9, 1.6, r + .05, -1, 0), C.CYAN), part(box(1.4, 1.4, 1.4, 0, h + .6, 0), C.WHITE),
  ]);
  return { body, lit, r, h };
}

function climber(C) {
  const S = .7, P = beanpod(C, 6 * 1.3, 10.5 * 1.3), PY = -6 * S - P.h, PZ = P.r + 2.3;
  const box = (w, h, d, x, y, z, rgb) => {
    const g = new THREE.BoxGeometry(w * S, h * S, d * S).translate(x * S, y * S, z).toNonIndexed();
    g.deleteAttribute('uv');
    if (rgb) g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => rgb).flat(), 3));
    return g;
  };
  const hang = g => g.clone().rotateY(-Math.PI / 2).translate(0, PY, PZ);
  const body = mergeGeometries([
    box(22, 6, 3, 0, 0, 3.2), ...[-8.4, 8.4].map(x => box(5, 9, 6, x, 0, .8 * S)), box(18, 3, 7, 0, 4.4, 5),
    box(4, 3, (PZ - 3) / S, 0, -4.5, (PZ + 3) / 2), hang(P.body),
  ]);
  const lit = mergeGeometries([
    box(17, .6, .4, 0, 6, 5 + 3.5 * S + .15, C.WHITE), box(.8, .8, .8, -11.4, 0, 3.2, [3, .2, .1]), box(.8, .8, .8, 11.4, 0, 3.2, C.GREEN),
    ...[-1, 1].map(s => box(.3, 7, 4, s * 10.95, 0, .8 * S, C.WARM)), hang(P.lit),
  ]);
  return { body, lit };
}

const D = Math.PI / 180;
const ease = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const fract = x => x - Math.floor(x);
const hash = n => fract(Math.sin(n * 127.1 + 311.7) * 43758.5453);

// Points: size in meters; a point never draws smaller than 2.5 px, and small lamps dim as they shrink below that.
// A negative size marks a beacon, which keeps its full brightness far off. Size 0 hides the point.

const POINT_VS = /* glsl */`
attribute float size;
attribute vec3 tint;
uniform float uScale;
varying vec3 vTint;
#include <clipping_planes_pars_vertex>
void main() {
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.);
  gl_Position = projectionMatrix * mvPosition;
  float px = abs(size) * uScale / max(-mvPosition.z, 1.);
  vTint = tint * (size < 0. ? 1. : clamp(px / 2.5, .03, 1.));
  gl_PointSize = size == 0. ? 0. : clamp(px, 2.5, 80.);
  #include <clipping_planes_vertex>
}`;
const POINT_FS = /* glsl */`
varying vec3 vTint;
#include <clipping_planes_pars_fragment>
void main() {
  #include <clipping_planes_fragment>
  vec2 q = gl_PointCoord - .5;
  float a = max(0., 1. - dot(q, q) * 4.);
  gl_FragColor = vec4(vTint * a * a, 1.);
}`;

export function life(ctx, { curve, sw, tips }) {
  const { group } = ctx, R = ctx.rng;
  const std = (color, o = {}) => ctx.patch(new THREE.MeshStandardMaterial({ color, roughness: .55, metalness: .4, ...o }));
  const inst = (geo, mat, n) => {
    const o = new THREE.InstancedMesh(geo, mat, n);
    o.frustumCulled = false;
    o.userData.moves = true;
    group.add(o);
    return o;
  };
  const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _m = new THREE.Matrix4(), _e = new THREE.Euler(), _c = new THREE.Color();
  const UP = new THREE.Vector3(0, 1, 0), HIDE = new THREE.Matrix4().makeScale(0, 0, 0);

  // A matrix at castle point p, turned so local +x points along castle φ, scaled by (sx, sy, sz).

  const pose = (mesh, i, p, φ, sx = 1, sy = 1, sz = 1) => {
    _q.setFromAxisAngle(UP, -φ * D);
    mesh.setMatrixAt(i, _m.compose(p, _q, _s.set(sx, sy, sz)));
  };

  // ---------- passenger pods ----------
  // As Midway's lanes: a climber brakes over APPROACH seconds from RUN meters, waits at its berth, is lifted through
  // the ceiling doors to the hatch and stays there until the doors shut under it. An outbound climber waits at the
  // hatch while the doors open, comes down, waits and leaves. Each lane sends one every PERIOD. The doors open at
  // second OPEN of every 20, for the lifts on both faces at once.

  const CL = climber({ WARM: [1.7, 1.25, .8], WHITE: [2.4, 2.4, 2.6], CYAN: [.35, 1.4, 2.2], GREEN: [.3, 2.2, .7] });
  const BERTH = F.Y0 - F.BERTH, HATCH = F.Y0 - F.HATCH, APPROACH = 22, WAIT = 9.5, LIFT = 5, PERIOD = 40, RUN = 7000, OPEN = 10, SWING = 1.5;
  const LANES = [
    { face: 1, inbound: true, t0: 0 }, { face: 1, inbound: true, t0: 20 },
    { face: -1, inbound: false, t0: 10 }, { face: -1, inbound: false, t0: 30 },
  ].map(l => ({ ...l, held: false, resumed: -Infinity, u: -1 }));
  const climbBody = inst(CL.body, std(0x2a313e, { metalness: .7, roughness: .42, flatShading: true }), LANES.length);
  const climbLit = inst(CL.lit, new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color().setScalar(1.6) }), LANES.length);
  let heldAt = -Infinity;

  // u runs along an inbound pod's day: approach, wait, lift, then it sits at the hatch until the doors shut. An
  // outbound pod runs it backwards after SWING seconds at the hatch.

  const UP0 = APPROACH + WAIT, UP1 = UP0 + LIFT, SHUT = UP1 + SWING;
  function laneY(l, t) {
    const s = ((t - l.t0) % PERIOD + PERIOD) % PERIOD;
    l.u = -1;
    if (l.held || t - s < l.resumed) return null;
    const u = l.inbound ? s : UP1 + SWING - s;
    if (u < 0 || u > SHUT) return null;
    l.u = u;
    if (u < APPROACH) return BERTH - RUN * (1 - u / APPROACH) ** 3;
    if (u < UP0) return BERTH;
    return BERTH + (HATCH - BERTH) * ease((u - UP0) / LIFT);
  }

  // ---------- free pods: cargo, slingshot, crane loads ----------
  // One beanpod shape. Cargo pods are 1.3 times larger. The lit parts take a tint per pod: cargo runs dim, a
  // slingshot pod bright.

  const BP = beanpod({ WARM: [1.7, 1.25, .8], WHITE: [2.4, 2.4, 2.6], CYAN: [.35, 1.4, 2.2] }, 7.8, 13.65);
  const NC = F.CRANES.length, CARGO = 0, SLING = 1, CRANE = 2, NPOD = 2 + NC;
  const podBody = inst(BP.body, std(0xaeb6c0, { metalness: .5, roughness: .45 }), NPOD);
  const podLit = inst(BP.lit, new THREE.MeshBasicMaterial({ vertexColors: true }), NPOD);
  for (let i = 0; i < NPOD; i++) podLit.setColorAt(i, _c.setRGB(...(i === CARGO ? [.45, .38, .3] : i === SLING ? [1.5, 1.6, 1.8] : [1, 1, 1])));

  // The ramp and the switch, sampled once: castle x and z, and v.

  const NS = 240, ramp = curve.getSpacedPoints(NS), end = ramp[NS], NW = 120, swp = sw.getSpacedPoints(NW), SWL = sw.getLength();

  // ---------- bay cranes, the yard gantry, crews and the ceiling doors: unit boxes ----------
  // Per crane: the trolley between its rails, a boom to its load and a hook block. Then the yard gantry's two legs,
  // beam and hoist, then the crews, then the two door leaves, which slide along z into the ceiling.

  const CREW = F.LEVELS.length * 3, YARD = NC * 3, DOOR = YARD + 4 + CREW, NBOX = DOOR + 2;
  const boxes = inst(new THREE.BoxGeometry(1, 1, 1), std(0x5d6670, { roughness: .6 }), NBOX);
  const crew = Array.from({ length: CREW }, (_, i) => ({ v: F.LEVELS[i / 3 | 0], φ0: 274 + R() * 80, span: 4 + R() * 8, w: .02 + R() * .03, ph: R() * 6.3 }));
  const CRANE_LEVELS = [[1, 4], [2, 5], [3, 6]];

  // ---------- windows that switch ----------
  // Quads on the window grid of the hull material (centers at 4k + 2 m along the wall and down it), dark or lit.

  const wins = [];
  const onGrid = (r, v0, v1, ok) => {
    for (let n = 0; n < 400 && wins.length < 90; n++) {
      const φ = R() * 268 + 1, u = Math.round((-φ * D * r - 2) / 4) * 4 + 2, v = Math.round((v0 + R() * (v1 - v0) - 2) / 4) * 4 + 2, φg = -u / r / D;
      if (ok(φg, v)) wins.push({ φ: φg, r: r + .45, v, p: 5 + R() * 9, ph: R() * 20, on: -1 });
      if (wins.length >= [30, 60, 90][[F.R1, F.R2, F.R3].indexOf(r)]) break;
    }
  };
  const offRib = (φ, step, a0) => Math.abs(((φ - a0) % step + step) % step - step / 2) < step / 2 - .5;
  onGrid(F.R1, 48, 92, φ => offRib(φ, 7.5, 3.75));
  onGrid(F.R2, 130, 206, (φ, v) => offRib(φ, 10, 5) && !(φ > 88 && φ < 154 && v > 142));
  onGrid(F.R3, 274, 316, φ => offRib(φ, 15, 7.5));
  const winMesh = inst(new THREE.PlaneGeometry(2.5, 1.5), new THREE.MeshBasicMaterial({ color: 0xffffff }), wins.length);
  wins.forEach((w, i) => {
    cp(w.r, w.φ, w.v, _p);
    _q.setFromAxisAngle(UP, (90 - w.φ) * D);
    winMesh.setMatrixAt(i, _m.compose(_p, _q, _s.set(1, 1, 1)));
    winMesh.setColorAt(i, _c.setRGB(.02, .02, .025));
  });

  // ---------- lamps ----------

  const L = [];
  const lamp = (p, size, kind, data = {}) => { L.push({ p: p.clone(), size, kind, ...data }); return L.length - 1; };

  // Escape-pod racks: a green lamp beside every hatch.

  const esc0 = L.length;
  for (const v of [101, 109]) for (let φ = 1; φ < 269; φ += 6 / F.R1 / D) lamp(cp(F.R1 + 2.2, φ + .22, v + .6, _p), 1.1, 'esc');
  const escN = L.length - esc0;

  // Dock approach: two rows on the dock face either side of the inbound lane, from the rim in to the mouth, clear
  // of the chevrons, and a ring at the rim. The chase runs toward the mouth on both rows. The tether itself
  // carries no lamps, as in New Angeles.

  const chase0 = L.length;
  for (const φ of [76, 104]) for (let i = 0; i < 10; i++) lamp(cp(140 - i * 6.4, φ, F.V5 + 1.6, _p), 6, 'chase', { i: i + 2.4 });
  for (let k = 0; k < 24; k++) lamp(cp(F.R4 - 2, k * 15 + 7.5, F.V5 + 1.6, _p), 1.8, 'ring');
  const chase1 = L.length;

  // Beacons, red and white, at drifting periods, with the hull's tips among them.

  const beacon0 = L.length, tower = cp(F.TOWER.r, F.TOWER.φ, 0);
  for (const [p, white] of [
    ...[0, 90, 180, 270].map(φ => [cp(F.R4 + 6, φ, F.V5 + 1), true]),
    ...[15, 60, 105, 150, 195, 240].map(φ => [cp(F.R1 + 4, φ, F.V2 + 2), false]),
    [cp(614, 13, 252), false], [cp(614, 55, 252), false],
    [new THREE.Vector3(16, F.Y0 - F.JUNCTION - 26, 0), true], [new THREE.Vector3(tower.x, F.Y0 - 420, tower.z), false],
    ...tips.map(([x, y, z]) => [new THREE.Vector3(x, y, z), false]),
  ]) lamp(p, -2.6, 'beacon', { white, period: [1, 1.3, 1.7][L.length % 3], ph: R() });

  // Airlock hatches: a puff of eight specks every nine seconds at one of them.

  const HATCHES = [[cp(553, 303, 146), 303], [cp(613, 40, 256), 40], [cp(F.TOWER.r + 31, F.TOWER.φ, 396), F.TOWER.φ], [cp(282, 150, F.V4 + 2), 150]];
  const puff0 = L.length;
  for (let j = 0; j < 8; j++) lamp(_p.set(0, 0, 0), 0, 'puff', { d: new THREE.Vector3(R() - .5, R() - .5, R() - .5).normalize() });

  // Welding: eight sources that hop between the bay's pods.

  const weld0 = L.length;
  for (let j = 0; j < 8; j++) lamp(_p.set(0, 0, 0), 1.5, 'weld');

  // Crew headlamps and the pods' nose lights.

  const crew0 = L.length;
  for (let j = 0; j < CREW; j++) lamp(_p.set(0, 0, 0), .7, 'crew');
  const noseC = lamp(_p.set(0, 0, 0), -1.8, 'nose'), noseS = lamp(_p.set(0, 0, 0), -3.2, 'nose');

  const pos = new Float32Array(L.length * 3), tint = new Float32Array(L.length * 3), size = new Float32Array(L.length);
  L.forEach((l, i) => { l.p.toArray(pos, i * 3); size[i] = l.size; });
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  pg.setAttribute('tint', new THREE.BufferAttribute(tint, 3));
  pg.setAttribute('size', new THREE.BufferAttribute(size, 1));
  const pmat = new THREE.ShaderMaterial({
    uniforms: { uScale: { value: 900 } }, vertexShader: POINT_VS, fragmentShader: POINT_FS,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, clipping: true,
  });
  const points = new THREE.Points(pg, pmat);
  points.frustumCulled = false;
  points.userData.casts = false;
  const _v2 = new THREE.Vector2();
  points.onBeforeRender = (r, s, cam) => { r.getDrawingBufferSize(_v2); pmat.uniforms.uScale.value = _v2.y / (2 * Math.tan((cam.fov ?? 45) * D / 2)); };
  group.add(points);
  const set = (i, r, g, b) => { tint[i * 3] = r; tint[i * 3 + 1] = g; tint[i * 3 + 2] = b; };
  const at = (i, p) => p.toArray(pos, i * 3);
  for (let i = 0; i < escN; i++) set(esc0 + i, .15, 1.1, .35);
  let red = -1;

  // ---------- update ----------

  function update(t) {
    // Passenger pods.

    let arriving = false, held = false;
    for (let i = 0; i < LANES.length; i++) {
      const l = LANES[i], y = laneY(l, t);
      if (l.inbound && l.u > APPROACH - 14 && l.u < APPROACH) arriving = true;
      held ||= l.held;
      if (y == null) { climbBody.setMatrixAt(i, HIDE); climbLit.setMatrixAt(i, HIDE); continue; }
      _q.setFromAxisAngle(UP, l.face > 0 ? 0 : Math.PI);
      _m.compose(_p.set(0, y, 0), _q, _s.set(1, 1, 1));
      climbBody.setMatrixAt(i, _m); climbLit.setMatrixAt(i, _m);
    }
    climbBody.instanceMatrix.needsUpdate = climbLit.instanceMatrix.needsUpdate = true;
    if (held && t - heldAt < 32) arriving = true;

    // Cargo pod: stands in its yard slot while the gantry moves off, is hoisted to the ramp, rides it down, then
    // speeds down the heavy track.

    const τc = fract((t + 5) / 60) * 60;
    let cx, cv, cz, cs = 1.3;
    if (τc < 30) {
      const k = τc < 8 ? 0 : ease((τc - 8) / 22) * NS, j = Math.min(NS - 1, k | 0), f = k - j;
      cx = ramp[j].x + (ramp[j + 1].x - ramp[j].x) * f; cv = ramp[j].y + (ramp[j + 1].y - ramp[j].y) * f; cz = ramp[j].z + (ramp[j + 1].z - ramp[j].z) * f;
    } else { cx = end.x; cz = end.z; cv = end.y + 6 * (τc - 30) ** 2; }
    if (τc > 59.5) cs = 0;
    _p.set(cx, F.Y0 - cv, cz);
    pose(podBody, CARGO, _p, Math.atan2(cz, cx) / D, cs, cs, cs); pose(podLit, CARGO, _p, Math.atan2(cz, cx) / D, cs, cs, cs);
    at(noseC, _p.set(cx, F.Y0 - cv - 18, cz));
    const fade = τc < 30 ? 0 : 1 - ease((τc - 50) / 9);
    set(noseC, 1.6 * fade, 1.15 * fade, .7 * fade);

    // Slingshot pod: up the heavy track's other rail, fast, through the bay and the well, then along the switch and
    // into the launch portal without slowing further.

    const τs = fract((t + 17) / 50) * 50, V0 = swp[0].y, VEL = .25 * (F.JUNCTION + 8000 - V0) / 16;
    const d = τs < 16 ? -1 : VEL * (τs - 16);
    if (d < SWL) {
      if (d < 0) {
        const u = τs / 16, v = V0 + (F.JUNCTION + 8000 - V0) * (.25 * (1 - u) + .75 * (1 - u) ** 2);
        _p.set(20.5, F.Y0 - v, -10.5);
      } else {
        const k = d / SWL * NW, j = Math.min(NW - 1, k | 0), f = k - j, a = swp[j], b = swp[j + 1];
        _p.set(a.x + (b.x - a.x) * f, F.Y0 - a.y - (b.y - a.y) * f, a.z + (b.z - a.z) * f);
      }
      pose(podBody, SLING, _p, F.LAUNCH_PHI); pose(podLit, SLING, _p, F.LAUNCH_PHI);
      at(noseS, _p.setY(_p.y + 15));
      set(noseS, 1.6, 2.4, 3.2);
    } else {
      podBody.setMatrixAt(SLING, HIDE); podLit.setMatrixAt(SLING, HIDE);
      set(noseS, 0, 0, 0);
    }

    // Bay cranes: each lifts a pod between two floors. It pulls the pod out past the face, hoists it, and sets it
    // back in. Its boom rides at the pod's Earth end.

    for (let k = 0; k < NC; k++) {
      const φc = F.CRANES[k], τ = fract((t + k * 16) / 48) * 48, A = F.LEVELS[CRANE_LEVELS[k][0]], B = F.LEVELS[CRANE_LEVELS[k][1]];
      let ρ = 520, lev = A;
      if (τ < 6) ρ = 520;
      else if (τ < 10) ρ = 520 + 46 * ease((τ - 6) / 4);
      else if (τ < 22) { ρ = 566; lev = A + (B - A) * ease((τ - 10) / 12); }
      else if (τ < 26) { lev = B; ρ = 566 - 46 * ease((τ - 22) / 4); }
      else if (τ < 32) lev = B;
      else if (τ < 36) { lev = B; ρ = 520 + 46 * ease((τ - 32) / 4); }
      else if (τ < 44) { ρ = 566; lev = B + (A - B) * ease((τ - 36) / 8); }
      else ρ = 566 - 46 * ease((τ - 44) / 4);
      const c = lev + 13.85, vb = c + 17;
      pose(podBody, CRANE + k, cp(ρ, φc, c, _p), φc); pose(podLit, CRANE + k, _p, φc);
      pose(boxes, k * 3, cp(558, φc, vb, _p), φc, 3, 3, 49);
      pose(boxes, k * 3 + 1, cp((558 + ρ) / 2, φc, vb, _p), φc, Math.abs(558 - ρ) + 4, 2, 2);
      pose(boxes, k * 3 + 2, cp(ρ, φc, c + 15, _p), φc, 4, 3, 4);
    }

    // Yard gantry: over the outgoing pod while it stands, off along the rows before it is hoisted, and back over
    // the slot for the next one.

    const goal = Math.floor((t + 5) / 60) % 2 ? 19 : 47;
    const φg = τc < 1 ? 33 : τc < 7.5 ? 33 + (goal - 33) * ease((τc - 1) / 6.5) : τc < 48 ? goal : goal + (33 - goal) * ease((τc - 48) / 10);
    pose(boxes, YARD, cp(430, φg, 276.5, _p), φg, 4, 47, 4);
    pose(boxes, YARD + 1, cp(598, φg, 276.5, _p), φg, 4, 47, 4);
    pose(boxes, YARD + 2, cp(514, φg, 301, _p), φg, 176, 5, 5);
    pose(boxes, YARD + 3, cp(568, φg, 296, _p), φg, 8, 6, 8);

    // Crews walk the floors' lips, each with a headlamp.

    for (let j = 0; j < CREW; j++) {
      const c = crew[j], φ = c.φ0 + c.span * Math.sin(t * c.w + c.ph);
      pose(boxes, YARD + 4 + j, cp(538, φ, c.v + .9, _p), φ, .5, 1.8, .7);
      at(crew0 + j, cp(538, φ, c.v + 1.7, _p));
      set(crew0 + j, 1.1, 1.1, 1);
    }
    // Ceiling doors: two leaves, each covering one face's half of the opening, slide along z into the ceiling while
    // the pods pass. The heavy track's side of the opening stays open.

    const τd = fract((t - OPEN) / 20) * 20, open = τd < SWING ? ease(τd / SWING) : τd < SWING + LIFT ? 1 : τd < SWING * 2 + LIFT ? 1 - ease((τd - SWING - LIFT) / SWING) : 0;
    for (const s of [1, -1]) pose(boxes, DOOR + (s > 0 ? 0 : 1), _p.set(-12.75, F.Y0 - F.DOORS, s * (F.WELL / 2 + .5 + open * (F.WELL + 1))), 0, F.WELL + 8.5, 1.2, F.WELL + 1);
    boxes.instanceMatrix.needsUpdate = podBody.instanceMatrix.needsUpdate = podLit.instanceMatrix.needsUpdate = true;

    // Windows.

    let dirty = false;
    for (let i = 0; i < wins.length; i++) {
      const w = wins[i], on = hash(Math.floor((t + w.ph) / w.p) + i * 7.13) < .5 ? 1 : 0;
      if (on === w.on) continue;
      w.on = on; dirty = true;
      winMesh.setColorAt(i, on ? _c.setRGB(2.1, 1.7, 1.15) : _c.setRGB(.02, .02, .025));
    }
    if (dirty) winMesh.instanceColor.needsUpdate = true;

    // Escape-pod racks: green, one red now and then.

    const r = Math.floor(t / 7), want = hash(r * 3.7) < .6 && fract(t / 7) < .6 ? esc0 + (hash(r) * escN | 0) : -1;
    if (want !== red) {
      if (red >= 0) set(red, .15, 1.1, .35);
      if (want >= 0) set(want, 2.4, .12, .05);
      red = want;
    }

    // Approach chase while a pod brakes in, steady otherwise.

    for (let i = chase0; i < chase1; i++) {
      const l = L[i];
      let b = l.kind === 'ring' ? 1 : .3;
      if (arriving && l.kind === 'chase') b = .4 + 8 * Math.max(0, 1 - fract(t * 1.1 - l.i * .075) * 3.5);
      else if (arriving) b = 1.8;
      set(i, b, b * .52, b * .14);
    }

    // Beacons.

    for (let i = beacon0; i < puff0; i++) {
      const l = L[i], b = fract(t / l.period + l.ph) < .1 ? 6 : .06;
      if (l.white) set(i, b, b, b); else set(i, b, b * .1, b * .05);
    }

    // Airlock puff.

    const age = fract(t / 9) * 9, hn = HATCHES.length, hp = HATCHES[(Math.floor(t / 9) % hn + hn) % hn][0];
    for (let j = 0; j < 8; j++) {
      const i = puff0 + j, l = L[i];
      if (age > 1.2) { size[i] = 0; continue; }
      at(i, _p.copy(hp).addScaledVector(l.d, 2 + age * 7));
      size[i] = 2 + age * 9;
      const k = (1 - age / 1.2) * .9;
      set(i, .75 * k, .85 * k, k);
    }

    // Welding.

    for (let j = 0; j < 8; j++) {
      const i = weld0 + j, slot = Math.floor(t / 5 + j * .37) * 13 + j, lev = F.LEVELS[hash(slot) * 7 | 0], φ = 272 + hash(slot + .5) * 86;
      at(i, cp(512, φ, lev + 6 + hash(slot + .7) * 18, _p));
      const b = hash(Math.floor(t * 18) + j * 31) > .5 && fract(t / 5 + j * .37) < .7 ? 5 : 0;
      set(i, .7 * b, .85 * b, 1.3 * b);
    }
    pg.attributes.position.needsUpdate = pg.attributes.tint.needsUpdate = pg.attributes.size.needsUpdate = true;
  }

  return {
    update,

    // While on, the inbound lanes on the rider's face stay empty. Letting go at t starts them afresh, so the next
    // pod comes from far off.

    hold(on, t) {
      for (const l of LANES) if (l.inbound) { if (l.held && !on) l.resumed = t; l.held = on; }
      if (on) heldAt = t;
    },
    clip: [podBody.material, podLit.material, boxes.material, winMesh.material, pmat],
  };
}
