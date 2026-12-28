// Midway Station. Names and facts come from Shadow of the Beanstalk (p. 198 on). Every shape, size and position
// is invented. Local origin is the station's center on the tether; +y runs up the tether toward the Castle, so
// Earth lies below.
//
// A thick deck round the tether is the station's ground. Landmarks stand on it like city blocks, with pylons
// above it and a trunk below it. Every landmark is its own module with its own materials, so one can be cut
// open on its own. The module kit is in parts.js. The landmarks and the deck's top live in midway/, one file each.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { climber, hullMaterial, litMaterial, lod } from '../landmarks/pod.js';
import { TAU, D, rand, seed, pause, spans, WIDE, windows, plates, ribbons, markers, mod, finish, std, glow, tri, arc, box, ball, cyl, trim, radial, polar, slot, outline, rod, disc, fin,
  beads, dome, funnel, at, room, floors, sphereFloors, boxFloors, geo, quads } from './parts.js';
import { kick } from '../landmarks/beanstalk.js';
import { exosphere } from './midway/exosphere.js';
import { hotels } from './midway/hotels.js';
import { orbital } from './midway/orbital.js';
import { casinoRing } from './midway/casino.js';
import { nbn } from './midway/nbn.js';
import { deck } from './midway/deck.js';
import { satellites } from './midway/satellites.js';

// ---------- districts ----------

// Station Down and, mirrored, Station Up: three tiers that step in toward the far end, round a dock bay that a
// climber rises into through a flared mouth. v counts meters from the trunk toward the mouth. The bay is BAY
// wide in radius and the mouth MOUTH. A docked climber's frame sits at DOCK_V in Station Down and at UP_V in
// Station Up, where it hangs toward the roof. The core shaft (shaft()) leaves the bay's roof through a hole HOLE
// wide in radius, which runs on through the hub. All of it is invented.

const BAY = 34, MOUTH = 52, DOCK_V = 66, UP_V = 92, HOLE = 20;

function down(m, y, up = false) {
  const s = up ? -1 : 1, Y = v => y - s * v;
  const ys = (a, b) => [Math.min(Y(a), Y(b)), Math.max(Y(a), Y(b))];
  const ring = (r0, r1, v0, v1, wall = 'hull', cap = 'keel') => arc(m, r0, r1, ...ys(v0, v1), 0, TAU, wall, cap);
  const each = (n, f, a0 = 0) => { for (let k = 0; k < n; k++) f((a0 + k * 360 / n) * D); };
  const studs = (n, r, v, size, key, a0 = 0) => each(n, a => radial(m, a, r - size / 2, r + size / 2, Y(v), size, size, key), a0);

  // Tier 1, the concourse drum under the trunk: a gallery band between plated walls, ribs, and a girder ring
  // with floodlights under its overhang.

  ring(HOLE, 150, 0, 14); ring(HOLE, 150, 14, 28, 'band'); ring(HOLE, 150, 28, 50);
  floors(m, 30, 148, ...ys(0, 50), 0, TAU, 10);
  trim(m, 150, ...ys(.5, 2.5), 0, TAU, 'dim');
  each(24, a => radial(m, a, 149, 155, Y(25), 3, 49, 'keel'), 7.5);
  ring(132, 138, 50, 53, 'keel');
  studs(12, 135, 53.8, 1.2, 'lamp', 15);

  // Tier 2, the arrival halls: two gallery bands and ribs. Its first 6 m roof the bay.

  ring(HOLE, 120, 50, 56); ring(BAY + 2, 120, 56, 62); ring(BAY + 2, 120, 62, 72, 'band');
  ring(BAY + 2, 120, 72, 78); ring(BAY + 2, 120, 78, 88, 'band'); ring(BAY + 2, 120, 88, 95);
  trim(m, 120, ...ys(50.5, 52.5), 0, TAU, 'dim');
  each(16, a => radial(m, a, 119, 124, Y(72.5), 2.5, 43, 'keel'), 11.25);
  ring(96, 102, 95, 97.5, 'keel');
  studs(10, 99, 98.3, 1.2, 'lamp');

  // Tier 3, the docking collar: control rooms over dark hull, eight clamp housings with amber strips and red
  // beacons, approach lights round the mouth, and four beacon booms.

  ring(BAY + 2, 80, 95, 104, 'band'); ring(BAY + 2, 80, 104, 110, 'keel'); ring(MOUTH, 80, 110, 122, 'keel');
  trim(m, 80, ...ys(95.5, 97.5), 0, TAU, 'dim'); trim(m, 80, ...ys(119.5, 121.5), 0, TAU, 'dim');
  m.tips = [];
  each(8, a => {
    radial(m, a, 79, 86, Y(109), 12, 20, 'keel');
    radial(m, a, 86, 86.6, Y(109), 2, 16, 'warm');
    m.tips.push(polar(a / D, 87.5, Y(119)));
  }, 22.5);
  each(4, a => {
    radial(m, a, 69, 71, Y(136), 2, 28, 'keel');
    m.tips.push(polar(a / D, 70, Y(151.5)));
  }, 45);

  // The mouth flares from MOUTH to BAY, with amber lights round its lip and white ones where it meets the bay.

  funnel(m, MOUTH, Y(122), BAY, Y(110), 'keel');
  const l = Math.hypot(MOUTH - BAY, 12), nr = -12 / l, nv = (MOUTH - BAY) / l;
  for (const [f, n, k] of [[.12, 20, 'warm'], [.88, 12, 'lamp']]) studs(n, MOUTH + (BAY - MOUTH) * f + nr * .6, 122 - 12 * f + nv * .6, .9, k);

  // The bay: dark plated walls, one gallery that looks in on the docked pods, two lit rings, and lamps under its
  // roof. A berth on each face of the tether: two arms hold a climber's frame, and a gangway with a boarding lip
  // reaches the port on its pod's outer side.

  for (const [a, b, k] of [[56, 84, 'keel'], [84, 90, 'band'], [90, 110, 'keel']]) ring(BAY, BAY + 2, a, b, k);
  for (const v of [66, 104]) trim(m, BAY, ...ys(v - .5, v + .5), 0, TAU, 'dim');
  studs(12, 24, 56.8, 1.2, 'lamp');
  studs(8, BAY - .8, 100, 1.2, 'lamp', 22.5);
  const berth = Y(up ? UP_V : DOCK_V);
  for (const f of [1, -1]) {
    for (const sx of [-1, 1]) {
      box(m, BAY - 7.9, 3, 3, sx * (BAY + 7.9) / 2, berth, f * 3.2, 'keel');
      box(m, BAY - 12, .6, .6, sx * (BAY + 12) / 2, berth + 1.9, f * 3.2, 'warm');
    }
    box(m, 4, 4, BAY - 18.3, 0, berth - 21.65, f * (BAY + 18.3) / 2, 'band');
    box(m, 1, .6, BAY - 19, 0, berth - 23.95, f * (BAY + 19) / 2, 'warm');
    box(m, 2.4, .3, 4, 0, berth - 23.5, f * 16.6, 'keel');
  }
  if (up) return;

  // A warm light beside the gangway lights the docked pod's outer side. It stands clear of the path the camera
  // takes out of the pod.

  const light = new THREE.PointLight(0xffc890, 160, 60);
  light.position.set(16, Y(DOCK_V) - 30, 20);
  m.group.add(light);
}


// ---------- dressing for the frame and its landmarks, all invented ----------

// The kit for the landmark files in midway/. reseed() restarts parts.js's stream, so each landmark draws its own
// numbers and a change to one never moves another.

const KIT = { TAU, D, rand: () => rand(), geo, quads, arc, tri, box, ball, cyl, trim, radial, polar, slot, outline, rod, disc, fin, beads, dome, at, room, floors,
  sphereFloors, boxFloors };
const reseed = seed;

// Under the deck, three Earthview galleries (an invented name) hang in rings. They have windows on both faces
// and warm light round the inner foot, which faces a rider arriving up the tether. Twenty-four keel girders,
// deepest at the hub, cross them and end past the rim in lamps and beacons. Tanks, radiators, service pods and
// antenna masts hang in the bays between.

const GALLERIES = [[335, 385, -60], [425, 470, -54], [512, 552, -48]];

function underside(m) {
  for (const [r0, r1, y] of GALLERIES) {
    arc(m, r0, r1, y, -29, 0, TAU, 'band', 'keel');
    trim(m, r0, y + .6, y + 2.2, 0, TAU, 'warm');
  }
  for (let k = 0; k < 24; k++) {
    const deg = k * 15 + 7.5, a = deg * D;
    fin(m, [[245, -100], [640, -60], [640, -29], [318, -29]], 12, a);
    box(m, 1.5, 6, 5, ...polar(deg, 641, -46), 'lamp', -a);
    m.tips.push([...polar(deg, 643, -63), 2]);
  }

  // The bays between girders, in three bands between and beyond the galleries. Freefall and NBN's dishes take
  // some of them.

  for (let k = 0; k < 24; k++) for (const [r, span] of [[405, 36], [491, 38], [576, 44]]) {
    const deg = k * 15, a = deg * D;
    if ((r === 491 && (deg === 15 || deg === 30)) || (r === 576 && deg >= 105 && deg <= 255)) continue;
    const pick = rand();
    if (pick < .3) {
      for (const t of [-11, 11]) {
        m.put('plain', tri(new THREE.CapsuleGeometry(7, 26, 3, 10).rotateX(Math.PI / 2).rotateY(-a).translate(...slot(a, r + t, 0, -44)), 'plain'));
        for (const s of [-10, 10]) box(m, 2, 9, 2, ...slot(a, r + t, s, -33), 'keel', -a);
        box(m, 3, 1.6, 3, ...slot(a, r + t, 0, -51.4), 'warm', -a);
      }
    } else if (pick < .55) {
      for (const t of [-12, 0, 12]) {
        box(m, span * .8, 23, 1.6, ...slot(a, r, t, -41.4), 'dark', -a);
        box(m, span * .8 + .4, 1.6, 2, ...slot(a, r, t, -52.7), 'warm', -a);
      }
    } else if (pick < .78) {
      box(m, 16, 12, 20, ...slot(a, r, 0, -42), 'hull', -a);
      box(m, 4, 7, 4, ...slot(a, r, 0, -33), 'keel', -a);
      box(m, 6, 1.6, 6, ...slot(a, r, 0, -48.6), 'lamp', -a);
    } else {
      for (const [t, len] of [[-6, 28 + rand() * 14], [0, 40 + rand() * 18], [6, 24 + rand() * 12]]) {
        box(m, 1.8, len, 1.8, ...slot(a, r, t, -29.5 - len / 2), 'dark', -a);
        m.tips.push([...slot(a, r, t, -31.4 - len), 1.2]);
      }
      box(m, 10, 3, 16, ...slot(a, r, 0, -31), 'keel', -a);
    }
  }
}

// A pylon in keel plates with five ribbon-windowed office bands, lit at its crown.

function pylon(m, deg) {
  radial(m, deg * D, 75, 250, 180, 60, 360, 'keel');
  for (const y of [56, 120, 184, 248, 312]) radial(m, deg * D, 73.5, 251.2, y, 61.6, 18, 'band');
  radial(m, deg * D, 250, 252, 180, 4, 330, 'dim');
  for (const t of [-28, 28]) box(m, 6, 4, 4.6, ...slot(deg * D, 248, t, 357.4), 'lamp', -deg * D);
}

// A brace runs from the trunk up under the hub's second tier. Keel plates wrap a ribbon-windowed core, and a
// lamp row runs along its outer edge.

function brace(m, deg) {
  const a = deg * D;
  fin(m, [[86, -520], [122, -520], [172, -150], [86, -150]], 36, a);
  fin(m, [[86, -500], [112, -500], [153, -200], [86, -200]], 37.6, a, 'band');
  beads(m, polar(deg, 125, -505), polar(deg, 171.6, -160), 26, 2.4, 'warm');
  for (const t of [-15, 15]) m.tips.push([...slot(a, 120, t, -523), 1.6]);
}

// The Ops hub steps out in six tiers toward the deck. Each tier has ribbon windows, every other one a lit foot,
// and keel brackets carry each ledge.

function hub(m) {
  const Y = [-180, -155, -130, -105, -80, -55, -29], R = Y.slice(1).map(y => 110 + 1.4 * (Math.min(y, -30) + 180));
  for (let i = 0; i < 6; i++) {
    arc(m, HOLE, R[i], Y[i], Y[i + 1] + (i < 5 ? 1 : 0), 0, TAU, 'band', 'keel');
    if (i % 2) trim(m, R[i], Y[i] + .6, Y[i] + 2.2, 0, TAU, 'dim');
    if (i) for (let k = 0; k < 12; k++) fin(m, [[R[i - 1] - 2, Y[i] + 1], [R[i] - 3, Y[i] + 1], [R[i - 1] - 2, Y[i] - 16]], 5, (k * 30 + 15 * (i % 2)) * D);
  }
}

// Lift shafts run up the trunk and the core, each with two cyan rails and keel fins between them. Cars ride
// the rails, and midway() moves them.

function lifts(m) {
  m.cars = [];
  const shaft = (deg, r, y0, y1, n) => {
    const a = deg * D;
    for (const t of [-5, 5]) box(m, 1.6, y1 - y0 + 8, 1.6, ...slot(a, r + .8, t, (y0 + y1) / 2), 'dim', -a);
    for (let i = 0; i < n; i++) m.cars.push({ a, r: r + 4, y0, y1, period: 34 + rand() * 20, phase: i / n + rand() * .2 });
  };
  for (const deg of [0, 60, 120, 180, 240, 300]) {
    shaft(deg, 90, -730, -190, 2);
    radial(m, (deg + 30) * D, 88, 95, -540, 3, 690, 'keel');
  }
  for (const deg of [0, 120, 240]) {
    shaft(deg, 75, 10, 350, 2);
    shaft(deg, 75, 418, 610, 1);
  }
}

// The core shaft takes the tether through the station from Station Down's bay roof to Station Up's, so a chained
// ride's pod passes straight through. Its wall stands SHAFT.r from the tether, a meter clear of the farthest pod
// on either face (17.9 m), and ends 0.4 m inside both roofs. A lamp ring on a rib every SHAFT.step meters lights it,
// amber every fourth and amber at both ends, with a red ring at the Operations Center's level, the station's
// middle. Six teal guide rails run its length, clear of the pods' sectors round +z and -z. Window bands look into
// the Transfer Concourse where the shaft runs through the trunk and the core. Glows go into m; the wall, ribs, sills
// and rail bodies go into w under 'wall', 'rib' and 'rail', and the windows under 'win', for shaftMeshes(). All of
// it is invented.

export const SHAFT = { r: 18.9, y0: -955.6, y1: 675.6, step: 30, at: 20 };

function shaft(m, w) {
  const { r, y0, y1, step, at } = SHAFT, h = y1 - y0, mid = (y0 + y1) / 2;

  // Rings go round in eighths, so their faces stay within 0.3% of their radius.

  const round = (r0, r1, a, b, key) => { for (let i = 0; i < 8; i++) arc(w, r0, r1, a, b, i * TAU / 8, (i + 1) * TAU / 8, key, key); };
  round(r, r + .6, y0, y1, 'wall');
  const lamps = (y, key, n = 12, a0 = 15) => {
    round(r - .4, r + .3, y - .7, y + .7, 'rib');
    for (let k = 0; k < n; k++) radial(m, (a0 + k * 360 / n) * D, r - .6, r - .3, y, 2.2, .5, key);
  };
  for (let y = at + step * Math.ceil((y0 + 12 - at) / step), k = 0; y < y1 - 12; y += step, k++) lamps(y, y === -100 ? 'red' : k % 4 ? 'lamp' : 'warm');
  for (const y of [y0 + 4, y1 - 4]) lamps(y, 'warm', 24, 7.5);
  for (const deg of [0, 25, 155, 180, 205, 335]) {
    radial(w, deg * D, r - .5, r + .2, mid, 1.2, h, 'rail');
    radial(m, deg * D, r - .62, r - .48, mid, .35, h, 'dim');
  }

  // Each window band centers on a strip of the ribbon windows (one every 8 m, at 4 m past each 8).

  for (const [a, b] of [[-900, -180], [0, 620]]) for (let y = at + step / 2 + step * Math.ceil((a - at) / step); y < b - 6; y += 2 * step) {
    const c = Math.round((y - 4) / 8) * 8 + 4;
    round(r - .15, r + .1, c - 1.5, c + 1.5, 'win');
    for (const s of [1, -1]) round(r - .35, r + .1, ...(s > 0 ? [c + 1.5, c + 1.8] : [c - 1.8, c - 1.5]), 'rib');
  }
}

// The shaft's wall, ribs and rail bodies draw unlit: plates that the lamp rings seem to light, brightest within a
// few meters of a ring, with the keel's marker lights. Faces that look away from the tether stay dark. Every scene
// that draws the station (each ride's, each explorer's) then shows the shaft the same under its own lights. While a
// pod rides through, speed(v) blurs the plates and the markers, so they never strobe. The windows show the ribbon
// windows' lit strips.

const SHAFT_VERT = `
  varying vec2 vUv;
  varying vec3 vP, vN;
  void main() {
    vUv = uv; vP = position; vN = normal;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  }`;
const SHAFT_FRAG = `
  uniform sampler2D uPlate, uMarks;
  uniform vec3 uTint;
  uniform float uVel;
  varying vec2 vUv;
  varying vec3 vP, vN;
  void main() {
    float d = abs(fract((vP.y - ${SHAFT.at.toFixed(1)}) / ${SHAFT.step.toFixed(1)} + .5) - .5) * ${SHAFT.step.toFixed(1)};
    float inward = step(dot(vN.xz, vP.xz), 0.), blur = smoothstep(30., 160., abs(uVel));
    vec3 plate = mix(texture2D(uPlate, vUv / 32.).rgb, vec3(.36), blur);
    float lit = mix(.2, .28 + 1.1 * exp(-d * d / 30.), inward);
    vec3 c = plate * uTint * lit + texture2D(uMarks, vUv / 64.).rgb * 2.5 * inward * (1. - blur);
    gl_FragColor = vec4(c, 1.);
  }`;

function shaftMeshes(w, { plate, marks, ribbon }, uVel) {
  const mat = tint => new THREE.ShaderMaterial({ uniforms: { uPlate: { value: plate }, uMarks: { value: marks }, uTint: { value: new THREE.Color(tint) }, uVel },
    vertexShader: SHAFT_VERT, fragmentShader: SHAFT_FRAG });
  const mats = { wall: mat(0x5d6878), rib: mat(0x8a95a4), rail: mat(0x3a424d), win: new THREE.MeshBasicMaterial({ map: ribbon, color: new THREE.Color(1.5, 1.5, 1.5) }) };
  return Object.entries(w.bins).map(([k, list]) => Object.assign(new THREE.Mesh(mergeGeometries(list), mats[k]), { name: `Core shaft:${k}` }));
}

const CONCOURSE = 'A cylindrical hall thirty meters wide inside the station. Every passenger crosses it between Down and Up.';
const OPS = 'A spherical room deep in the hub. Ops runs every pod past the halfway point.';

// The frame's own trims and rails glow a deep teal, faint enough to stay out of the bloom.

const TEAL = 0x3fa8b8;

async function platform(M, P, K, step) {
  const RD = 600;
  const frame = M('frame', TEAL);

  // The core shaft runs between the dock bays' roofs.

  const sw = mod('Core shaft walls');
  shaft(M('Core shaft', TEAL), sw);

  // The deck: a disc thirty meters thick, the station's ground, with a rim of buildings.

  arc(frame, 75, RD, -30, 0, 0, TAU, 'plain', 'keel', 'dark');
  arc(frame, RD, RD + 34, -44, 26, 0, TAU, 'hull', 'plain', 'keel'); trim(frame, RD + 34, 21, 24, 0, TAU, 'dim'); trim(frame, RD + 34, -41, -38, 0, TAU, 'dim');
  frame.tips = [];
  underside(frame);

  // Three pylons carry a collar round the upper core. Three braces run from the trunk up to the hub.

  for (const a of [60, 180, 300]) pylon(frame, a);
  arc(frame, 75, 270, 360, 410); trim(frame, 270, 403, 406, 0, TAU, 'dim');
  for (let k = 0; k < 12; k++) frame.tips.push([...polar(k * 30 + 15, 271, 412), 1.6]);
  for (const a of [30, 150, 270]) brace(frame, a);
  await step();

  // The trunk below and the core above hold the Transfer Concourse. The hub under the deck holds Ops.

  const tm = M('Transfer Concourse', TEAL, true);
  arc(tm, 20, 90, -900, -180); floors(tm, 22, 88, -900, -180, 0, TAU, 15);
  arc(tm, 20, 75, 0, 620); floors(tm, 22, 73, 0, 620, 0, TAU, 15);
  for (let y = -860; y < 600; y += 120) if (y < -200 || y > 20) trim(tm, y < 0 ? 90 : 75, y, y + 1.5, 0, TAU, 'dim');
  lifts(tm);
  await step();

  const hm = M('Operations Center', TEAL, true);
  hub(hm);
  hm.interior = true;
  for (let y = -166; y < -40; y += 14) {
    if (Math.abs(y + 100) < 32) continue;
    const r = 104 + 210 * (y + 180) / 150;
    arc(hm, HOLE, r, y - .4, y + .4, 0, TAU, 'deck', 'deck');
    for (let i = 0; i < 12; i++) if (rand() < .55) { const a = i * TAU / 12 + rand() * .3, q = 30 + rand() * (r - 45); room(hm, 9, 7, 6, q * Math.cos(a), y + 4.4, q * Math.sin(a), -a); }
  }
  ball(hm, 28, 0, -100, 175, 'plain');
  hm.put('neon', new THREE.TorusGeometry(28.4, .7, 6, 48).rotateX(Math.PI / 2).translate(0, -100, 175));
  hm.put('deck', new THREE.CylinderGeometry(25, 25, .8, 40).translate(0, -108, 175));
  for (let k = 0; k < 10; k++) { const a = k * TAU / 10; room(hm, 6, 3, 2, 17 * Math.cos(a), -106, 175 + 17 * Math.sin(a), -a); }
  room(hm, 8, 8, 8, 0, -100, 175);

  const dn = M('Midway Station Down', TEAL); down(dn, -900);
  const upm = M('Midway Station Up', TEAL); down(upm, 620, true);
  await step();

  // The landmarks, each from its own file in midway/, with its own random stream. Each claims the deck ground it
  // stands on, so the blocks keep clear of it.

  const kit = { ...KIT, frame, dishMat: K.dishMat, claims: [], step };
  reseed(101); exosphere(M, P, kit); await step();
  reseed(102); hotels(M, P, kit); await step();
  reseed(103); orbital(M, P, kit); await step();
  reseed(104); casinoRing(M, P, kit); await step();
  reseed(105); nbn(M, P, kit); await step();

  // The spaceport: berths round the rim, each with a spaxi.

  const sp = M('Spaceport', TEAL);
  for (let k = 0; k < 16; k++) {
    const a = (k * 22.5 + 11.25) * D;
    radial(sp, a, RD + 34, RD + 118, 6, 18, 10, 'plain'); radial(sp, a, RD + 116, RD + 119, 6, 19, 11, 'dim');
    sp.put('plain', new THREE.CapsuleGeometry(3, 7, 4, 8).rotateZ(Math.PI / 2).rotateY(-a).translate((RD + 96) * Math.cos(a), 17, (RD + 96) * Math.sin(a)));

    // Edge lamps lead in to each berth, with a beacon at its end.

    for (let r = RD + 44; r < RD + 114; r += 17) for (const t of [-8, 8]) box(sp, 1.6, 1.6, 1.6, ...slot(a, r, t, 11.6), 'warm', -a);
    frame.tips.push([...polar(a / D, RD + 121, 6), 2]);
  }

  // The rest of the deck fills with streets, parks, plazas and blocks. The signs of its commercial half glow
  // pink in a module of their own.

  await step();
  reseed(106); await deck(kit, M('Deck signs', 0xff4fb4));
  await step();

  P('Midway Station Down', dn, [0, -1040, 0], 'Every beanpod from Earth stops here: arrival zones, maintenance bays, security screening.', 1, '', 'Docks');
  P('Midway Station Up', upm, [0, 760, 0], 'The Castle end. Slingshot pods for Luna and Mars leave from here.', 1, '', 'Docks');
  P('Spaceport', sp, polar(270, 700, 30), 'Shuttles to the other stations in geosynchronous orbit.', 2, '', 'Docks');
  P('Transfer Concourse', tm, [0, -520, 0], CONCOURSE, 2, 'in', 'Core');
  P('Operations Center', hm, [0, -100, 175], OPS, 1, 'in', 'Core');
  return {
    dockY: -900 - DOCK_V, mouth: -900 - 122, under: -40,

    // Home looks at the station's middle from the south-southwest, its lit side, far enough to take it whole.

    home: { az: 2, pol: 1.22, py: -140, dist: 3000, moonTurn: .26 },

    // Berths are a docked climber's height. A climber at hatch is lifted out of sight above the bay's roof. dir
    // points from the bay along the tether, away from the station.

    berths: { down: { berth: -900 - DOCK_V, hatch: -920, dir: -1 }, up: { berth: 620 + UP_V, hatch: 668, dir: 1 } },
    shaft: sw,
  };
}


// The build yields to the browser through wait() between its steps, so no step holds a frame long. Each step keeps
// its place in the kit's stream (pause in parts.js), so Midway comes out the same however its steps interleave.

export async function midway(wait = () => Promise.resolve()) {
  const step = () => pause(wait);
  seed(1);
  const win = windows(), plate = plates(), ribbon = ribbons(), marks = markers();
  seed(1);
  const ACCENT = { 'Casino Grande': 0xff4fb4, 'Derek Carlisle Residential Complex': 0xff4fb4, 'T. M. Gonzalez Mercantile Spire': 0xff4fb4,
    'The Orbital Luxury Hotel and Resort': 0xffc45f, 'Exosphere Luxury Condominiums': 0x7dff6a, 'NBN Branch Office': 0xffb43f, 'NBN broadcast arrays': 0xffb43f };
  const dishMat = std(0xdfe6ee, { roughness: .35 }), tipMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff3a2a).multiplyScalar(5) });

  const group = new THREE.Group(), modules = [], places = [];
  const M = (name, accent, open = false) => {
    const m = mod(name, { open, accent: accent ?? ACCENT[name] ?? (name.startsWith('NBN') ? 0xffb43f : 0x7ff3ff) });
    modules.push(m); group.add(m.group);
    return m;
  };
  // flag 'open': the landmark opens as the camera comes close. 'in': it also sits inside, so its label shows only then.

  const P = (name, m, at, text, pri, flag, district) => places.push({ name, m, local: new THREE.Vector3(...at), text, pri, inside: flag === 'in', open: !!flag, district });
  const plan = await platform(M, P, { dishMat }, step);

  // The glow bins' part offsets, in steps of about 150k corners, before finish() merges them.

  let corners = 0;
  for (const m of modules) for (const k of WIDE) for (const g of m.shared ? [] : m.bins[k] ?? []) {
    spans(g);
    if ((corners += g.attributes.position.count) > 15e4) { corners = 0; await step(); }
  }
  await step();

  // Materials and meshes per module, with a section twin for each solid mesh.

  // Every other red beacon stays, so the station blinks less.

  for (const m of modules) if (m.tips?.length > 1) m.tips = m.tips.filter((_, i) => i % 2 === 0);
  const kit = finish(modules, { tex: { win, plate, ribbon, marks }, tipMat });
  const shaftVel = { value: 0 };
  group.add(...shaftMeshes(plan.shaft, { plate, marks, ribbon }, shaftVel));
  await step();
  group.updateMatrixWorld(true);
  for (const p of places) p.at = p.m.group.localToWorld(p.local.clone());
  // An open place's box covers all its parts, such as the NBN lobby and its tower, so the cut runs through the whole.

  for (const p of places) if (p.open) {
    p.box = new THREE.Box3();
    for (const o of [p.m, ...p.m.parts]) p.box.expandByObject(o.group);
    p.box.expandByScalar(60);
  }

  // ---------- neighbors a kilometer or two out ----------
  // The satellites, from midway/satellites.js. Their spinning parts turn in update().

  const hood = new THREE.Group(), spin = [];
  group.add(hood);
  const hm = { plain: std(0x87919c, { map: plate }) };
  const sats = satellites({ tex: { win, plate, ribbon, marks }, tipMat, dishMat });
  await step();
  const { hilton, sheer, platforms, wheels } = sats;
  hood.add(sats.group);
  spin.push(...sats.spin);

  // ---------- shuttles ----------
  // Spaxies leave the spaceport's sixteen berths for the satellites and for stations far along the belt. Each
  // waits at its berth, flies out, waits and flies back. A light at its nose keeps a far one visible as a moving
  // point. The lights keep their size on screen, so from far off they would pile into one bright blob. They fade
  // out as the camera leaves the station, from 40 km to 120 km. Destinations past the satellites are invented.

  const SATS = [[hilton, 90], [sheer, 80], ...platforms.map(p => [p, 150]), ...wheels.map(w => [w, 260])];
  const shuttles = Array.from({ length: 30 }, (_, k) => {
    const a = ((k % 16) * 22.5 + 11.25) * D, from = new THREE.Vector3(740 * Math.cos(a), 30, 740 * Math.sin(a)), to = new THREE.Vector3();
    if (k < 12) {
      const [o, r] = SATS[k % SATS.length];
      to.copy(o.position).add(from.clone().sub(o.position).setLength(r));
    } else {
      const b = a + (rand() - .5) * 1.6, d = 9000 + rand() * 22000;
      to.set(d * Math.cos(b), d * (rand() - .5) * .25, d * Math.sin(b));
    }
    return { from, to, t0: rand() * 400, period: k < 12 ? 70 + rand() * 40 : 150 + rand() * 90, warm: rand() < .4 };
  });
  const SN = shuttles.length, capsule = new THREE.CapsuleGeometry(3, 8, 4, 8).rotateZ(Math.PI / 2);
  const hulls = new THREE.InstancedMesh(capsule, hm.plain, SN), lightPos = new Float32Array(SN * 3), lightCol = new Float32Array(SN * 3);
  const lightGeo = new THREE.BufferGeometry();
  lightGeo.setAttribute('position', new THREE.BufferAttribute(lightPos, 3));
  lightGeo.setAttribute('color', new THREE.BufferAttribute(lightCol, 3));
  const dot = document.createElement('canvas'); dot.width = dot.height = 32;
  const dg = dot.getContext('2d'), rg = dg.createRadialGradient(16, 16, 0, 16, 16, 16);
  rg.addColorStop(0, '#fff'); rg.addColorStop(.3, 'rgba(255,255,255,.7)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
  dg.fillStyle = rg; dg.fillRect(0, 0, 32, 32);
  const lights = new THREE.Points(lightGeo, new THREE.PointsMaterial({ size: 5, sizeAttenuation: false, vertexColors: true, map: new THREE.CanvasTexture(dot),
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  for (const o of [hulls, lights]) { o.frustumCulled = false; hood.add(o); }
  const hoodAt = new THREE.Vector3(), camAt = new THREE.Vector3();
  lights.onBeforeRender = (r, sc, cam) => {
    const d = cam.getWorldPosition(camAt).distanceTo(hood.getWorldPosition(hoodAt)), u = Math.min(1, Math.max(0, (d - 4e4) / 8e4));
    lights.material.opacity = 1 - u * u * (3 - 2 * u);
  };
  const ship = new THREE.Object3D(), dir = new THREE.Vector3(), ease = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };

  // ---------- climber traffic ----------
  // Climbers run the tether into and out of both bays on the Root's curve and at its pace: each lane sends one
  // every GAP seconds. Up climbers ride the +z face, down climbers the -z face. Into a bay, a climber brakes on
  // kick() run backwards, waits DWELL seconds at its berth and is lifted through the bay's roof into the station,
  // out of sight. Out of a bay, the same runs forwards. While the ride's own pod holds a lane's berth, that lane is
  // held, and climbers that set out before it lets go stay hidden. Lanes: 0 up into Down, 1 down out of Down, 2 up
  // out of Up, 3 down into Up.

  const CL = climber();
  const GAP = 5.1, FLEET = 4, RUN = 7000, KICK = kick(), BRAKE = KICK.at(RUN), DWELL = 1.5, LIFT = 3, TRIP = BRAKE + DWELL + LIFT;
  const LANES = [
    { face: 1, inbound: true, ...plan.berths.down, t0: 0 }, { face: -1, inbound: false, ...plan.berths.down, t0: GAP * .5 },
    { face: 1, inbound: false, ...plan.berths.up, t0: GAP * .25 }, { face: -1, inbound: true, ...plan.berths.up, t0: GAP * .75 },
  ].map(l => ({ ...l, held: false, resumed: -Infinity }));
  const CN = LANES.length * FLEET;
  const climbBody = new THREE.InstancedMesh(CL.body, hullMaterial(), CN);
  const climbLit = new THREE.InstancedMesh(CL.lit, litMaterial({ color: new THREE.Color().setScalar(1.6) }), CN);
  lod([climbBody, climbLit], CL, climber({ detail: 'far' }));
  for (const o of [climbBody, climbLit]) { o.frustumCulled = false; group.add(o); }
  const cq = new THREE.Quaternion(), cp = new THREE.Vector3(), cs = new THREE.Vector3(), cm = new THREE.Matrix4(), UP_AXIS = new THREE.Vector3(0, 1, 0);

  // Where climber k of a lane is at time t, or null while it is out of sight.

  function climberAt(lane, k, t) {
    const period = FLEET * GAP, t0 = lane.t0 + k * GAP, s = ((t - t0) % period + period) % period;
    if (lane.held || t - s < lane.resumed) return null;
    const u = lane.inbound ? s : TRIP - s;
    if (u < 0 || u > TRIP) return null;
    if (u < BRAKE) return lane.berth + lane.dir * KICK.y(BRAKE - u);
    if (u < BRAKE + DWELL) return lane.berth;
    return lane.berth + (lane.hatch - lane.berth) * ease((u - BRAKE - DWELL) / LIFT);
  }

  places.push(
    ...sats.places,
  );

  return {
    group, places, modules, lanes: LANES, dockY: plan.dockY, mouth: plan.mouth, berths: plan.berths, home: plan.home, under: plan.under,
    top: Math.max(...places.map(p => p.at.y)), bottom: Math.min(...places.map(p => p.at.y)),

    // Holds a climber lane (default 0, up into Station Down) while the ride's pod uses its berth. Letting go at
    // time t starts the lane afresh, so the next climber comes from far off.

    hold(on, t, lane = 0) { const l = LANES[lane]; if (l.held && !on) l.resumed = t; l.held = on; },

    // The speed in m/s of a pod riding through the core shaft, which blurs the shaft's walls.

    speed(v) { shaftVel.value = v; },
    update(t) {
      for (const m of modules) m.tick?.(t);
      for (const [m, axis, w] of spin) m.rotation[axis] = t * w;
      shuttles.forEach((s, i) => {
        const u = ((t + s.t0) % s.period) / s.period, out = u < .5, e = ease(((out ? u : 1 - u) - .08) / .38);
        ship.position.lerpVectors(s.from, s.to, e);
        dir.copy(out ? s.to : s.from).sub(s.from).normalize();
        if (!out) dir.copy(s.from).sub(s.to).normalize();
        ship.lookAt(dir.add(ship.position));
        ship.rotateY(-Math.PI / 2);
        ship.updateMatrix();
        hulls.setMatrixAt(i, ship.matrix);
        lightPos.set([ship.position.x, ship.position.y, ship.position.z], i * 3);
        const on = Math.sin(t * 5 + i * 1.7) > .2 ? 3 : .5;
        lightCol.set(s.warm ? [on, on * .7, on * .4] : [on, on, on], i * 3);
      });
      hulls.instanceMatrix.needsUpdate = lightGeo.attributes.position.needsUpdate = lightGeo.attributes.color.needsUpdate = true;
      LANES.forEach((lane, l) => {
        for (let k = 0; k < FLEET; k++) {
          const y = climberAt(lane, k, t), i = l * FLEET + k;
          cq.setFromAxisAngle(UP_AXIS, lane.face > 0 ? 0 : Math.PI);
          cm.compose(cp.set(0, y ?? 0, 0), cq, cs.setScalar(y == null ? 0 : 1));
          climbBody.setMatrixAt(i, cm); climbLit.setMatrixAt(i, cm);
        }
      });
      climbBody.instanceMatrix.needsUpdate = climbLit.instanceMatrix.needsUpdate = true;
      kit.update(t);
    },
  };
}
