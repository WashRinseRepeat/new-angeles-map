// The terminal's structure: one openable module. Every shape, size and placement here is invented.
//
// Frame F: origin on the anchor plane (castle y = F.Y0) on the tether axis, local +y toward Earth, which is the
// residents' up. So v counts meters from the rock toward Earth, and every roof faces Earth. Angles are castle φ in
// degrees: a point (r, φ, v) sits at castle (r cos φ, Y0 - v, r sin φ). The module group turns half a turn about x,
// so local z is castle -z and the kit's angle a is -φ.

import * as THREE from 'three';

// Tiers T1-T4 step in toward Earth: radius R and top V. V5 is the dock face, where the mouth opens. The bay is the
// shaft above the mouth. Pods stop at BERTH and rise through the ceiling doors at DOORS into the well (radius WELL)
// to HATCH. JUNCTION is where the cargo ramp meets the heavy track. The launch switch stands on the LAUNCH_PHI
// meridian. LEVELS are the Maintenance Bay's floors.

export const F = {
  Y0: -2556,
  R1: 548, R2: 420, R3: 290, R4: 160,
  V1: 6, V2: 120, V3: 238, V4: 336, V5: 450,
  MOUTH: 74, BAY: 44, WELL: 34, FUNNEL: 424, BERTH: 386, DOORS: 335, HATCH: 300, JUNCTION: 575,
  BAY_PHI: [270, 360], YARD_PHI: [12, 56], TOWER: { φ: 200, r: 486 }, SIGN_PHI: 120, LAUNCH_PHI: 333,
  LEVELS: [22, 62, 102, 142, 182, 222, 262], CRANES: [285, 315, 345],
  RAIL: { x: 10, w: 2.4, z: [6, -8] },
};

const D = Math.PI / 180, TAU = Math.PI * 2;

// Castle point for (r, φ, v), and the same in the module's frame.

export const cp = (r, φ, v, out = new THREE.Vector3()) => out.set(r * Math.cos(φ * D), F.Y0 - v, r * Math.sin(φ * D));
const lp = (r, φ, v) => [r * Math.cos(φ * D), v, -r * Math.sin(φ * D)];

// Paths as castle (r, φ, v).
//   SPUR     a cargo pod's center: hoisted from its yard slot to the girder, then down the ramp past the tiers'
//            corners onto the heavy track's downbound rail, where pods ride at castle (24.5, 8)
//   GIRDER   the ramp's girder, 22 m rockward of the pods that hang under it, ending on the downbound rail
//   SWITCH   a slingshot pod's center, from the upbound rail at castle (20.5, -10.5) out to the launch portal

export const SPUR = [[568, 33, 268], [588, 33, 300], [586, 33, 334], [470, 30, 362], [340, 26, 416], [220, 22, 470], [110, 19, 518], [44, 18, 550], [25.8, 18, F.JUNCTION], [25.8, 18, F.JUNCTION + 60]];
const GIRDER = [[592, 33, 312], [470, 30, 340], [340, 26, 394], [220, 22, 448], [110, 19, 496], [44, 18, 528], [16, 28, F.JUNCTION - 20], [11.7, 31, F.JUNCTION + 30]];
export const SWITCH = [[23, 333, 200], [23, 333, 150], [42, 333, 110], [78, 333, 72], [98, 333, 44], [100, 333, 15], [100, 333, -30]];
export const curveOf = pts => new THREE.CatmullRomCurve3(pts.map(([r, φ, v]) => new THREE.Vector3(r * Math.cos(φ * D), v, r * Math.sin(φ * D))), false, 'centripetal');

// The shell: pale silver plate on the tier walls, roofs, dock face, funnel and shaft, with polar UVs so its seams
// run round the tiers. wash is floodlight, 1 at a wall's foot and fading up it; roofs face the sun and take none.
// tone darkens the plate, so the dock face's lamps and markings stand out. terminal.js gives the shell its material.

function shellKit() {
  const P = [], N = [], UV = [], W = [], K = [], A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
  const quad = (c, tone = 1) => {
    A.fromArray(c[2][0]).sub(B.fromArray(c[0][0]));
    C.fromArray(c[3][0]).sub(B.fromArray(c[1][0]));
    const q = A.cross(C).dot(B.fromArray(c[0][1])) >= 0 ? c : [c[0], c[3], c[2], c[1]];
    for (const i of [0, 1, 2, 0, 2, 3]) { const [p, n, uv, w] = q[i]; P.push(...p); N.push(...n); UV.push(...uv); W.push(w); K.push(tone); }
  };
  const span = (φ0, φ1, r) => { const a0 = -φ1 * D, a1 = -φ0 * D; return [a0, a1, Math.max(6, Math.ceil((a1 - a0) * r / 12))]; };
  const at = (r, a, v) => [r * Math.cos(a), v, r * Math.sin(a)];
  const FR = [0, .08, .25, .55, 1], WASH = [1, .72, .42, .2, .08];
  return {

    // A wall at radius r, facing out (or in), its wash from prof at FR of its height.

    wall(r, v0, v1, φ0, φ1, { inward = false, prof = WASH, k = 1 } = {}) {
      const [a0, a1, seg] = span(φ0, φ1, r), s = inward ? -1 : 1;
      for (let i = 0; i < seg; i++) {
        const a = a0 + (a1 - a0) * i / seg, b = a0 + (a1 - a0) * (i + 1) / seg;
        for (let j = 0; j < FR.length - 1; j++) {
          const va = v0 + (v1 - v0) * FR[j], vb = v0 + (v1 - v0) * FR[j + 1];
          quad([[a, va, prof[j]], [b, va, prof[j]], [b, vb, prof[j + 1]], [a, vb, prof[j + 1]]].map(([t, v, w]) => [at(r, t, v), [s * Math.cos(t), 0, s * Math.sin(t)], [t * r, v], w * k]));
        }
      }
    },

    // A flat ring from r0 to r1 at height v, facing Earth.

    roof(r0, r1, v, φ0, φ1, w = 0, tone = 1) {
      const [a0, a1, seg] = span(φ0, φ1, r1), rm = (r0 + r1) / 2;
      for (let i = 0; i < seg; i++) {
        const a = a0 + (a1 - a0) * i / seg, b = a0 + (a1 - a0) * (i + 1) / seg;
        quad([[r0, a], [r1, a], [r1, b], [r0, b]].map(([r, t]) => [at(r, t, v), [0, 1, 0], [t * rm, r], w]), tone);
      }
    },

    // A cone from (rA, vA) to (rB, vB), seen from inside, such as the dock's funnel.

    cone(rA, vA, rB, vB, w) {
      const [a0, a1, seg] = span(0, 360, Math.max(rA, rB)), l = Math.hypot(rB - rA, vB - vA);
      let nr = -(vB - vA) / l, ny = (rB - rA) / l;
      if (nr > 0) { nr = -nr; ny = -ny; }
      for (let i = 0; i < seg; i++) {
        const a = a0 + (a1 - a0) * i / seg, b = a0 + (a1 - a0) * (i + 1) / seg;
        quad([[rA, vA, a], [rB, vB, a], [rB, vB, b], [rA, vA, b]].map(([r, v, t]) => [at(r, t, v), [nr * Math.cos(t), ny, nr * Math.sin(t)], [t * r, v], w]));
      }
    },
    geo() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
      g.setAttribute('wash', new THREE.Float32BufferAttribute(W, 1));
      g.setAttribute('tone', new THREE.Float32BufferAttribute(K, 1));
      return g;
    },
  };
}

export async function hull(P, m, quality, idle = async () => {}) {
  const R = m.rand, la = φ => -φ * D, S = shellKit(), tips = [];
  const ring = (r0, r1, v0, v1, φ0, φ1, wall, cap = wall, under = cap) => P.arc(m, r0, r1, v0, v1, -φ1 * D, -φ0 * D, wall, cap, under);
  const rad = (φ, r0, r1, v, w, h, key) => P.radial(m, la(φ), r0, r1, v, w, h, key);
  const bx = (w, h, d, r, φ, v, key, turn = 0) => P.box(m, w, h, d, ...lp(r, φ, v), key, (φ + turn) * D);
  const tip = (r, φ, v, s = 1) => tips.push([...lp(r, φ, v), s]);

  // Skins: bands 0.6 m proud of a wall and 0.3 m proud of its shell, so no two faces share a plane.

  const skin = (r, v0, v1, φ0, φ1, key) => ring(r - 1, r + .6, v0, v1, φ0, φ1, key);
  const OUT = [0, 270];

  // Floodlights at a wall's foot, on the roof below it, aimed up the wall.

  const flood = (r, v, φ0, φ1, step) => { for (let φ = φ0 + step / 2; φ < φ1; φ += step) rad(φ, r + 1.4, r + 3.4, v + .9, 2.4, 1.4, 'lamp'); };

  // ---------- plinth and tiers ----------
  // The plinth sinks 40 m into the rock and shows an 18 m lip round the top tier. Each tier is a solid ring under a
  // silver shell: its wall washed by floodlights at its foot, its roof lit by the sun. The ring's own wall and roof
  // sit just inside the shell.

  ring(0, 566, -40, 8, 0, 360, 'keel', 'keel', 'dark');
  S.roof(F.R1 + .6, 565.7, 8.3, ...OUT); S.roof(550.3, 565.7, 8.3, ...F.BAY_PHI);
  flood(F.R1, 8, ...OUT, 4);

  // T1 holds the upper halls, a few office sectors with full window grids, and the escape-pod racks near its Earth
  // end. Copper hairlines run round T1 and T2, as on the drum in the book art.

  const cu = (r, v, φ0 = 0, φ1 = 270) => P.trim(m, r + .6, v - .7, v + .7, -φ1 * D, -φ0 * D, 'copper');
  ring(8, F.R1, F.V1, F.V2, ...OUT, 'dark', 'plain', 'dark');
  S.wall(F.R1 + .3, F.V1, F.V2, ...OUT); S.roof(F.R2 + .3, F.R1 - 1, F.V2 + .3, ...OUT);
  skin(F.R1, 30, 44, ...OUT, 'band'); skin(F.R1, 96, 120.4, ...OUT, 'plain');
  for (const [φ0, φ1] of [[40, 118], [152, 232]]) skin(F.R1, 58, 84, φ0, φ1, 'hull');
  for (const v of [26, 49, 53, 90]) cu(F.R1, v);
  for (let φ = 3.75; φ < 270; φ += 7.5) rad(φ, F.R1 - 2, F.R1 + 4, 63.4, 2.4, 114.8, 'keel');

  // T2, the concourse: shopfronts in gold glass on the side the visitor sees first. terminal.js hangs the sign above
  // them on a dark band.

  ring(8, F.R2, F.V2 - 2, F.V3, ...OUT, 'dark', 'plain', 'dark');
  S.wall(F.R2 + .3, F.V2, F.V3, ...OUT); S.roof(F.R3 + .3, F.R2 - 1, F.V3 + .3, ...OUT);
  flood(F.R2, F.V2 + .3, ...OUT, 4);
  skin(F.R2, 134, 144, ...OUT, 'band'); skin(F.R2, 210, 226, ...OUT, 'band'); skin(F.R2, 228, 238.4, ...OUT, 'plain');
  for (const v of [129, 131.4, 206]) cu(F.R2, v);
  for (let φ = 5; φ < 270; φ += 10) if (φ < 90 || φ > 152) rad(φ, F.R2 - 2, F.R2 + 4, 178.4, 2.4, 120.8, 'keel');
  ring(F.R2 - 1, F.R2 + .9, 146, 168, 90, 152, 'gold');
  for (let φ = 91.2; φ < 151; φ += 1.6) {
    const k = R();
    if (k > .2) rad(φ, F.R2 + .8, F.R2 + 1.3, 157, 4.6, 16, k < .7 ? 'dim' : 'warm');
    if (R() < .35) rad(φ, F.R2 + .8, F.R2 + 1.5, 144 - R() * 2, 2 + R() * 6, 1.2, 'neon');
  }

  // Two embarkation wings hang from the concourse's roof and reach past its edge, like the arms on the drum in the
  // book art. A ribbon of windows down each side, a silver head with lamp segments and a beacon.

  for (const φ of [172, 248]) {
    bx(186, 54, 46, 380, φ, 263, 'keel');
    bx(180, 18, 46.6, 380, φ, 268, 'band');
    bx(14, 58, 50, 474, φ, 263, 'plain');
    for (let k = 0; k < 5; k++) bx(.6, 4, 3, 481.2, φ, 247 + k * 8, 'lamp');
    tip(482, φ, 292);
  }

  // T3, the arrival halls. The well up the axis opens through it.

  ring(F.WELL, F.R3, F.V3 - 2, F.V4, ...OUT, 'dark', 'plain', 'dark');
  S.wall(F.R3 + .3, F.V3, F.V4, ...OUT); S.roof(F.R4 + .3, F.R3 - 1, F.V4 + .3, ...OUT);
  flood(F.R3, F.V3 + .3, ...OUT, 5);
  skin(F.R3, 252, 272, ...OUT, 'band'); skin(F.R3, 320, 336.4, ...OUT, 'plain');
  cu(F.R3, 276);
  for (let φ = 7.5; φ < 270; φ += 15) rad(φ, F.R3 - 2, F.R3 + 4, 286.4, 2.4, 100.8, 'keel');

  // T4, the dock collar: a gallery band, eight silver clamp housings with amber lamps and beacons. Its inner wall is
  // the bay. The lower ring carries the dock face, where the funnel opens.

  ring(120, F.R4, F.V4 - 2, F.FUNNEL, 0, 360, 'dark', 'plain', 'dark');
  ring(F.BAY, 121, F.V4 - 3, F.FUNNEL + 2, 0, 360, 'dark', 'plain', 'plain');
  ring(F.MOUTH, F.R4 - .5, F.FUNNEL - 2, F.V5, 0, 360, 'dark', 'plain', 'plain');
  S.wall(F.R4 + .3, F.V4, F.V5 + .3, 0, 360); S.roof(F.MOUTH + 8, 146, F.V5 + .3, 0, 360, 0, .3); S.roof(146, F.R4 + .3, F.V5 + .3, 0, 360);
  S.roof(F.R4 + .3, 203.7, F.V4 + .3, ...F.BAY_PHI);
  flood(F.R4, F.V4 + .3, 0, 360, 6);
  skin(F.R4, 344, 366, 0, 360, 'band'); skin(F.R4, 366, 374, 0, 360, 'plain'); skin(F.R4, 404, 420, 0, 360, 'band');
  cu(F.R4, 342.6, 0, 360);
  for (let φ = 22.5; φ < 360; φ += 45) {
    rad(φ, F.R4 - 1, F.R4 + 12, 400, 14, 44, 'plain');
    for (let k = 0; k < 4; k++) rad(φ, F.R4 + 12, F.R4 + 12.6, 384 + k * 10, 2, 4, 'lamp');
    tip(F.R4 + 13, φ, 424);
  }
  ring(F.MOUTH, F.MOUTH + 8, 449, 451.2, 0, 360, 'hazard');

  // Approach chevrons on the dock face, between the lanes, pointing in.

  for (const φ of [45, 135, 225, 315]) for (const r of [90, 112, 134]) for (const s of [-1, 1]) {
    const [x, , z] = lp(r, φ, 0), ψ = (φ + s * 35) * D;
    P.box(m, 16, 1.6, 3.2, x + 8 * Math.cos(ψ), 450.4, z - 8 * Math.sin(ψ), 'hazard', ψ);
  }

  await idle();

  // ---------- the bay ----------
  // The funnel, the shaft and its ceiling in the shell, lit by the bay's lamps. Two berths, one on each face of the
  // tether. An arm from the -x wall holds each climber's frame, a gangway reaches its pod's door, and a gallery looks
  // in. The +x side stays clear for the heavy track. Pods rise through the ceiling doors (life.js) into the well.

  S.cone(F.MOUTH, F.V5, F.BAY - .3, F.FUNNEL, .06);
  S.wall(F.BAY - .3, F.V4, F.FUNNEL, 0, 360, { inward: true, prof: [.12, .14, .16, .18, .18] });
  S.roof(F.WELL, F.BAY - .3, F.V4 + .3, 0, 360, .1);
  P.trim(m, F.BAY - .3, 351, 361, 0, TAU, 'band');
  for (let φ = 15; φ < 360; φ += 30) rad(φ, F.BAY - 1.6, F.BAY + .5, 341, 1.2, 1.2, 'lamp');
  for (const f of [1, -1]) {
    P.box(m, F.BAY - 7.9, 3, 3, -(F.BAY + 7.9) / 2, F.BERTH, f * 3.2, 'keel');
    P.box(m, F.BAY - 12, .6, .6, -(F.BAY + 12) / 2, F.BERTH - 1.9, f * 3.2, 'warm');
    P.box(m, 4, 4, F.BAY - 18.3, 0, F.BERTH + 18.85, f * (F.BAY + 18.3) / 2, 'band');
    P.box(m, 1, .6, F.BAY - 19, 0, F.BERTH + 21.15, f * (F.BAY + 19) / 2, 'warm');
  }
  ring(F.WELL, F.WELL + 4, F.V4, F.V4 + .9, 0, 360, 'hazard');
  for (const v of [250, 275, 300]) for (let φ = 15; φ < 360; φ += 30) rad(φ, F.WELL - .8, F.WELL + .4, v, 1.4, 1, 'warm');

  // The heavy track: twin rails on the tether's +x edge, down at castle z +6 and up at z -8, from the collar down
  // past the junction. Below it terminal.js adds the long run. The junction housing stays on the rails' tether side.

  for (const z of F.RAIL.z) P.box(m, F.RAIL.w, F.JUNCTION + 80, F.RAIL.w, F.RAIL.x, (F.JUNCTION + 80) / 2 - 10, -z, 'dark');
  for (let v = F.FUNNEL + 10; v < F.JUNCTION + 60; v += 30) P.box(m, 1.2, 1.2, 18, F.RAIL.x - .6, v, 1, 'dark');
  P.box(m, 8, 46, 22, 10, F.JUNCTION, 1, 'keel');
  P.beads(m, [6, F.JUNCTION - 23, 12.4], [6, F.JUNCTION + 23, 12.4], 8, .9, 'warm');
  tip(14, 0, F.JUNCTION + 24);

  // ---------- anchor collar and the launch switch (seen in the cut) ----------
  // Clamps ring the tether where it meets the rock. The upbound rail runs on past the bay into the switch, which
  // curves it out from the tether to the launch line's portal in the plinth, through three coil rings. A pod stands
  // on a siding beside it.

  ring(8, 40, 4, 22, 0, 360, 'dark'); ring(8, 46, 30, 48, 0, 360, 'copper'); ring(8, 40, 56, 70, 0, 360, 'dark');
  for (let φ = 0; φ < 360; φ += 45) rad(φ, 10, 62, 38, 8, 64, 'keel');
  const sw = curveOf(SWITCH), swp = sw.getSpacedPoints(36).map(c => { const r = Math.hypot(c.x, c.z), k = (r - 10.5) / r; return [c.x * k, c.y, -c.z * k]; });
  for (let i = 1; i < swp.length; i++) P.rod(m, swp[i - 1], swp[i], 1.3, 'dark');
  for (let i = 2; i < swp.length; i += 3) P.box(m, 1.2, 1.2, 1.2, swp[i][0], swp[i][1], swp[i][2] + 2.2, 'lamp');
  const [lx, , lz] = lp(100, F.LAUNCH_PHI, 0), torus = (r, t, v, key) => m.put(key, P.tri(new THREE.TorusGeometry(r, t, 8, 40).rotateX(Math.PI / 2).translate(lx, v, lz), key));
  for (const v of [18, 34, 50]) { torus(16, 2.6, v, 'keel'); torus(12.6, 1.1, v, 'warm'); }
  torus(18, 3, 10, 'keel'); torus(14, .8, 12.5, 'lamp');
  P.disc(m, 0, 12.8, 8.4, true, 'dark', lx, lz);
  for (let k = 0; k < 12; k++) { const a = k * TAU / 12; P.box(m, 1.4, 1.4, 1.4, lx + 19.4 * Math.cos(a), 10, lz + 19.4 * Math.sin(a), 'lamp'); }
  const [px, , pz] = lp(140, F.LAUNCH_PHI + 9, 0);
  m.put('hull', P.tri(new THREE.CapsuleGeometry(7.8, 11.7, 2, 10).translate(px, 52, pz), 'hull'));
  m.put('dim', new THREE.CylinderGeometry(7.95, 7.95, 1.6, 10, 1, true).translate(px, 55, pz));
  P.rod(m, lp(128, F.LAUNCH_PHI + 9, 20), lp(128, F.LAUNCH_PHI + 9, 110), 1.1, 'dark');
  P.rod(m, lp(128, F.LAUNCH_PHI + 9, 110), swp[12], 1.1, 'dark');

  await idle();

  // ---------- Maintenance Bay (φ 270-360) ----------
  // A multilevel hangar open to space: a back core, seven floors of standing pods, columns between the crane bays,
  // closed end walls, crane rails and lamps under every floor's lip. The cranes, crews and light pools are life.js's.

  const [b0, b1] = F.BAY_PHI;
  ring(8, 204, 4, F.V3, b0 + .3, b1 - .3, 'hull', 'plain', 'plain');
  ring(F.WELL, 204, F.V3 - 2, F.V4, b0 + .3, b1 - .3, 'hull', 'plain', 'plain');
  ring(200, 550, 6, 22, b0, b1, 'dark', 'keel', 'keel');
  for (const v of F.LEVELS.slice(1)) ring(200, 550, v - 3, v, b0, b1, 'dark', 'keel', 'keel');
  ring(200, 550, 300, 318, b0, b1, 'keel', 'plain', 'dark');
  S.roof(204.3, 549, 318.3, b0, b1);
  for (let φ = b0 + 3.75; φ < b1; φ += 7.5) rad(φ, 548, 554, 162, 5, 313, 'keel');
  for (const v of [...F.LEVELS.slice(1), 300]) for (let φ = b0 + 1.5; φ < b1; φ += 3) rad(φ, 545, 549, v - 3.8, 1.2, 1.2, 'lamp');
  for (const φ of F.CRANES) for (const s of [-1, 1]) rad(φ + s * 2.5, 556, 560, 162, 2.2, 312, 'dark');
  [273.75, 288.75, 296.25, 318.75, 326.25, 348.75].forEach((φ, k) => {
    const v0 = F.LEVELS[k] + 4;
    P.rod(m, lp(551, φ, v0), lp(551, φ + 7.5, v0 + 32), .9, 'dark');
  });

  // End walls close the hangar's sides, with lamp slits and a hazard frame round the hangar's mouth.

  for (const φ of [b0, b1]) {
    rad(φ, 204, 551, 160, 3, 316, 'keel');
    for (let v = 40; v < 300; v += 40) rad(φ, 530, 546, v, 3.6, .8, 'lamp');
    rad(φ, 549, 552, 160, 3.6, 316.6, 'hazard');
  }

  // Pods on the floors, standing toward Earth, in two rows, their cabins lit while crews work in them. Slots in
  // front of each crane stay empty for its load. A few stand stripped to their frames.

  const pod = new THREE.CapsuleGeometry(7.8, 11.7, 2, 10), band = new THREE.CylinderGeometry(7.95, 7.95, 1.6, 10, 1, true);
  const stand = (r, φ, v, key = 'plain') => {
    const [x, , z] = lp(r, φ, 0), y = v + 13.85;
    if (key === 'frame') {
      for (const s of [-1, 1]) P.box(m, 1.2, 26, 1.2, x + s * 5, y, z, 'dark');
      P.box(m, 11, 1.2, 1.2, x, y - 8, z, 'dark'); P.box(m, 11, 1.2, 1.2, x, y + 8, z, 'dark');
      return;
    }
    m.put('hull', P.tri(pod.clone().translate(x, y, z), 'hull'));
    m.put('dim', band.clone().translate(x, y + 3, z));
  };
  const rows = quality === 'low' ? [520] : [520, 432];
  for (const v of F.LEVELS) for (const r of rows) {
    const step = 34 / r / D;
    for (let φ = b0 + step * .7; φ < b1 - step * .5; φ += step) {
      if (r === 520 && F.CRANES.some(c => Math.abs(c - φ) < 3.2)) continue;
      const k = R();
      if (k < .1) continue;
      stand(r, φ, v, k < .16 ? 'frame' : 'plain');
    }
  }

  // ---------- cargo yard (φ 12-56) ----------
  // A deck cantilevered off the concourse, struts down to T1's roof, gantry rails, and He-3 pods standing in rows.
  // The slot at φ 33 on the outer row is the next pod out; life.js stands it there.

  const [y0, y1] = F.YARD_PHI;
  ring(416, 612, F.V3 - 2, 250, y0, y1, 'keel', 'plain', 'keel');
  S.roof(416.3, 611.7, 250.3, y0, y1);
  for (const r of [430, 598]) ring(r - 2, r + 2, 249, 253.5, y0 + 1, y1 - 1, 'dark');
  for (const φ of [y0 + 2, 22, 34, 46, y1 - 2]) P.rod(m, lp(604, φ, 240), lp(540, φ, 116), 2.6, 'keel');
  for (const φ of [y0 + 1.5, y1 - 1.5]) for (const r of [440, 600]) {
    P.box(m, 2, 30, 2, ...lp(r, φ, 264), 'dark');
    P.box(m, 3, 3, 3, ...lp(r, φ, 280.5), 'lamp');
  }
  const cargo = new THREE.CapsuleGeometry(10.1, 15.2, 2, 10), hoop = new THREE.CylinderGeometry(10.3, 10.3, 2.4, 10, 1, true);
  for (const r of [462, 515, 568]) for (let φ = y0 + 4; φ < y1 - 2; φ += 4.6) {
    if (r === 568 && Math.abs(φ - 33) < 2.4) continue;
    if (R() < .12) continue;
    const [x, , z] = lp(r, φ, 0), y = 250 + 17.9;
    m.put('plain', P.tri(cargo.clone().translate(x, y, z), 'plain'));
    for (const dy of [-8, 0, 8]) m.put('copper', P.tri(hoop.clone().translate(x, y + dy, z), 'copper'));
  }

  // The ramp: a box girder from the yard down past the tiers' corners to the heavy track, a rail under it for the
  // pods, lamps along it, pylons to the deck and struts to the tiers and the dock face.

  const gc = curveOf(GIRDER), gp = gc.getSpacedPoints(48).map(c => [c.x, c.y, -c.z]);
  for (let i = 1; i < gp.length; i++) {
    P.rod(m, gp[i - 1], gp[i], 2.4, 'keel');
    P.rod(m, [gp[i - 1][0], gp[i - 1][1] + 3.4, gp[i - 1][2]], [gp[i][0], gp[i][1] + 3.4, gp[i][2]], .9, 'dark');
  }
  for (let i = 2; i < gp.length - 2; i += 3) P.box(m, 1.4, 1.4, 1.4, gp[i][0], gp[i][1] + 5, gp[i][2], 'lamp');
  for (const [r, φ, v, r2, φ2, v2] of [
    [598, 29.5, 314, 598, 29.5, 251], [598, 36.5, 314, 598, 36.5, 251], [490, 30, 336, 490, 30, 251],
    [340, 26, 394, 291, 26, 318], [340, 26, 394, 330, 26, 239], [220, 22, 448, 161, 22, 430], [220, 22, 448, 250, 22, 337],
    [110, 19, 496, 110, 19, 451], [110, 19, 496, 150, 19, 451], [44, 18, 528, 90, 18, 451],
  ]) P.rod(m, lp(r, φ, v), lp(r2, φ2, v2), 1.6, 'keel');
  P.box(m, 4, 4, 76, ...lp(598, 33, 314), 'keel', 33 * D);

  // ---------- traffic control tower (φ 200, invented) ----------
  // A shaft hangs from T1's roof toward Earth, with the control cab at its end and masts past it.

  const T = F.TOWER;
  bx(24, 268, 24, T.r, T.φ, 250, 'hull');
  bx(34, 12, 34, T.r, T.φ, 124, 'keel');
  for (const v of [180, 260, 340]) bx(28, 3, 28, T.r, T.φ, v, 'keel');
  const [tx, , tz] = lp(T.r, T.φ, 0);
  P.cyl(m, 30, 30, 382, 406, 'band', tx, tz);
  P.cyl(m, 31, 24, 406, 418, 'keel', tx, tz);
  P.cyl(m, 22, 30.2, 372, 382.4, 'keel', tx, tz);
  P.cyl(m, 31.2, 31.2, 393.2, 394.8, 'copper', tx, tz);
  for (const [dx, dz, top] of [[9, 0, 476], [-6, 7, 452], [-5, -8, 440]]) {
    P.rod(m, [tx + dx, 417, tz + dz], [tx + dx, top, tz + dz], .9, 'dark');
    tips.push([tx + dx, top + 1.5, tz + dz, 1.2]);
  }
  for (let k = 0; k < 12; k++) { const a = k * TAU / 12; P.box(m, 1.4, 1.4, 1.4, tx + 30.6 * Math.cos(a), 381, tz + 30.6 * Math.sin(a), 'lamp'); }

  await idle();

  // ---------- roofs ----------
  // Plant, radiator plates and huts on the Earth-facing roofs, sunk a meter in. Lamp studs at the roof edges.

  const clutter = (n, r0, r1, v, keep) => {
    for (let i = 0; i < n; i++) {
      const φ = R() * 270, r = r0 + R() * (r1 - r0);
      if (!keep(φ, r)) continue;
      const w = 6 + R() * 22, d = 6 + R() * 16, h = 3 + R() * 11, k = R();
      if (k < .2) { const fh = 14 + R() * 10; bx(1.2, fh, 18 + R() * 10, r, φ, v + fh / 2 - 1, 'plain', 90); }
      else bx(w, h, d, r, φ, v + h / 2 - 1, k < .85 ? 'plain' : 'keel', R() * 20);
    }
  };
  clutter(70, 436, 536, F.V2, φ => Math.abs(φ - T.φ) > 6);
  clutter(40, 304, 408, F.V3, () => true);
  clutter(24, 172, 280, F.V4, () => true);
  for (const [r, v, n] of [[F.R1 - 3, F.V2 + .4, 90], [F.R2 - 3, F.V3 + .4, 70], [F.R3 - 3, F.V4 + .4, 48]]) {
    for (let k = 0; k < n; k++) { const φ = (k + .5) * 270 / n; rad(φ, r - .6, r + .6, v, 1.2, 1.2, 'lamp'); }
  }
  for (const φ of [30, 120, 210]) tip(F.R1 - 6, φ, F.V2 + 14);
  for (const φ of [y0 + 1.5, y1 - 1.5]) tip(606, φ, 282);

  // Girders, skylights and tank clusters on the roofs and the bay's Earth face, so they read from an arriving pod.

  for (const [r0, r1, v, step, φ0, φ1] of [[424, 546, F.V2, 6, 0, 270], [294, 418, F.V3, 8, 0, 270], [164, 288, F.V4, 12, 0, 270], [214, 546, 318, 6, b0, b1]]) {
    for (let φ = φ0 + step / 2; φ < φ1; φ += step) rad(φ, r0, r1, v + 1.2, 2.4, 3, 'plain');
    for (let φ = φ0 + step; φ < φ1; φ += step * 2) if (R() < .7) {
      const r = r0 + 14 + R() * (r1 - r0 - 40);
      rad(φ, r, r + 10 + R() * 14, v + .3, 3, .8, 'dim');
    }
  }
  for (const [r, φ, v, n] of [[500, 75, F.V2, 3], [480, 165, F.V2, 4], [470, 250, F.V2, 3], [360, 25, F.V3, 3], [350, 200, F.V3, 2]]) {
    for (let k = 0; k < n; k++) {
      const [x, , z] = lp(r, φ + (k - (n - 1) / 2) * 2.6, 0), h = 18 + R() * 16;
      P.cyl(m, 8, 8, v - 1, v + h, 'plain', x, z);
      P.cyl(m, 8.4, 8.4, v + h * .6, v + h * .6 + 1.6, 'copper', x, z);
    }
  }

  // Escape-pod racks: two rows of hatches round T1's rim. Their lamps are life.js's.

  for (const v of [101, 109]) for (let φ = 1; φ < 269; φ += 6 / F.R1 / D) bx(1.4, 1.6, 1.6, F.R1 + 1, φ, v, 'dark');

  await idle();

  // ---------- interiors (shown only in the cut) ----------

  inside(P, m);

  // Tips become castle points for life.js's beacons, which the cut clips.

  return { curve: curveOf(SPUR), sw, shell: S.geo(), tips: tips.map(([x, y, z, s]) => [x, F.Y0 - y, -z, s]) };
}

// The interior, lit for the cut: warm floor slabs every 12 m with rooms in the terminal's own palette, lined walls
// so the far side reads lit, a tall concourse hall in T2 with shopfronts facing in, arrival platforms round the bay
// shaft in T4, and workshops in the bay's back core round the launch facility's hall. Rooms are vertex-colored boxes
// in the module's 'room' bin.

const WARM = [[1, .86, .62], [1, .93, .8], [.98, .78, .5], [.9, .92, 1], [1, .82, .58]];
const FLOOR = [.03, .025, .02], EDGE = [.01, .008, .006], LINE = [.02, .017, .014];

function inside(P, m) {
  const R = m.rand;
  m.interior = true;
  const colored = (g, rgb) => {
    g = g.index ? g.toNonIndexed() : g;
    g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count * 3 }, (_, i) => rgb[i % 3]), 3));
    m.put('room', g);
  };
  const room = (w, h, d, r, φ, v, rgb = WARM[R() * WARM.length | 0], k = .5 + R() * .6) => {
    const a = φ * D;
    colored(new THREE.BoxGeometry(d, h, w).rotateY(a).translate(r * Math.cos(a), v + h / 2, -r * Math.sin(a)), rgb.map(c => c * k));
  };

  // A floor slab from r0 to r1 at v: its top lit, its edges dark.

  const slab = (r0, r1, v, φ0, φ1) => {
    const a0 = -φ1 * D, a1 = -φ0 * D, seg = Math.max(6, Math.ceil((a1 - a0) * r1 / 14));
    const top = P.quads(), side = P.quads(), at = (r, a, y) => [r * Math.cos(a), y, r * Math.sin(a)];
    for (let i = 0; i < seg; i++) {
      const a = a0 + (a1 - a0) * i / seg, b = a0 + (a1 - a0) * (i + 1) / seg;
      top.quad([at(r0, a, v + .8), at(r1, a, v + .8), at(r1, b, v + .8), at(r0, b, v + .8)].map(p => [p, [0, 1, 0], [0, 0]]));
      side.quad([at(r0, a, v), at(r1, a, v), at(r1, b, v), at(r0, b, v)].map(p => [p, [0, -1, 0], [0, 0]]));
      for (const [r, s] of [[r1, 1], [r0, -1]]) side.quad([at(r, a, v), at(r, b, v), at(r, b, v + .8), at(r, a, v + .8)].map((p, j) => { const t = j === 0 || j === 3 ? a : b; return [p, [s * Math.cos(t), 0, s * Math.sin(t)], [0, 0]]; }));
    }
    colored(top.geo(), FLOOR); colored(side.geo(), EDGE);
  };

  // A lining just inside a wall, facing in, dim and warm with a bright line at each floor.

  const lining = (r, v0, v1, φ0, φ1, rgb = LINE) => {
    const a0 = -φ1 * D, a1 = -φ0 * D, seg = Math.max(6, Math.ceil((a1 - a0) * r / 14)), Q = P.quads();
    for (let i = 0; i < seg; i++) {
      const a = a0 + (a1 - a0) * i / seg, b = a0 + (a1 - a0) * (i + 1) / seg;
      Q.quad([[a, v0], [b, v0], [b, v1], [a, v1]].map(([t, y]) => [[r * Math.cos(t), y, r * Math.sin(t)], [-Math.cos(t), 0, -Math.sin(t)], [0, 0]]));
    }
    colored(Q.geo(), rgb);
  };

  // Floors with rooms from r0 to r1 between v0 and v1, every step meters, skipping the band from hall0 to hall1.

  const floors = (r0, r1, v0, v1, φ0, φ1, { step = 12, fill = .5, hall = [Infinity, -Infinity], cool = false } = {}) => {
    for (let v = v0 + step; v < v1 - 2; v += step) {
      if (v > hall[0] && v < hall[1]) continue;
      slab(r0, r1, v, φ0, φ1);
      const n = Math.ceil((φ1 - φ0) * D * (r0 + r1) / 2 / 18);
      for (let i = 0; i < n; i++) if (R() < fill) {
        const φ = φ0 + (φ1 - φ0) * (i + .5) / n, r = r0 + 8 + R() * (r1 - r0 - 16);
        room(10 + R() * 14, step * .55, 7 + R() * 8, r, φ, v + .8, cool ? WARM[3] : undefined);
      }
    }
  };
  const OUT = [0, 270], [b0, b1] = F.BAY_PHI;

  floors(20, F.R1 - 4, F.V1, F.V2, ...OUT);
  lining(F.R1 - 1.6, F.V1 + 2, F.V2, ...OUT);

  // T2: offices under and over the concourse hall, which spans 142 to 214. Its floor carries two shop rings facing
  // in, lit bright, and a lamp line under the hall's ceiling.

  floors(20, F.R2 - 4, F.V2, F.V3, ...OUT, { hall: [142, 214] });
  lining(F.R2 - 1.6, F.V2, F.V3, ...OUT);
  for (const [r, w] of [[F.R2 - 18, 6], [300, 4], [190, 4]]) {
    const n = Math.ceil(270 * D * r / 26);
    for (let i = 0; i < n; i++) if (R() < .8) room(14 + R() * 8, 7 + R() * 5, w + R() * 4, r, (i + .5) * 270 / n, 142.8, WARM[R() * 3 | 0], 1 + R() * .5);
  }
  for (const r of [380, 250, 120]) {
    const n = Math.ceil(270 * D * r / 30);
    for (let i = 0; i < n; i++) room(8, .6, 1.2, r, (i + .5) * 270 / n, 212.6, [1, .95, .85], 1.6);
  }

  // T3 arrival halls and T4's platforms round the shaft, each platform with a bright edge on the shaft.

  floors(F.WELL + 4, F.R3 - 4, F.V3, F.V4, ...OUT, { step: 14, fill: .45 });
  lining(F.R3 - 1.6, F.V3, F.V4, ...OUT);
  for (let v = F.V4 + 12; v < F.FUNNEL - 4; v += 12) {
    slab(F.BAY + 2, F.R4 - 4, v, 0, 360);
    for (let k = 0; k < 24; k++) room(9 + R() * 6, 6.6, 8, F.BAY + 30 + R() * 50, k * 15 + R() * 8, v + .8);
    for (let k = 0; k < 36; k++) room(7, .8, 1, F.BAY + 3.4, k * 10 + 5, v + .8, [1, .9, .7], 1.5);
  }
  lining(F.R4 - 1.6, F.V4, F.FUNNEL, 0, 360);

  // Back core workshops, cool white, round the launch facility's hall (φ 315-353, out to r 170, up to v 220). The
  // hall is dark plate with lamp lines, so the coils and the switch stand out in the cut.

  const L0 = F.LAUNCH_PHI - 18, L1 = F.LAUNCH_PHI + 20;
  floors(20, 202, F.V1, 220, b0, L0, { cool: true });
  floors(20, 202, F.V1, 220, L1, b1, { cool: true });
  floors(172, 202, F.V1, 220, L0, L1, { cool: true });
  floors(F.WELL + 4, 202, 216, F.V4, b0, b1, { cool: true });
  lining(202.4, F.V1, F.V4, b0, b1, [.05, .055, .065]);
  lining(170, 8, 220, L0, L1, [.04, .05, .065]);
  slab(20, 170, 8.6, L0, L1);
  for (const φ of [L0, L1]) for (let v = 30; v < 220; v += 30) room(1, 1, 130, 105, φ, v, [.85, .9, 1], 1.4);
  for (let v = 30; v < 220; v += 30) for (let k = 0; k < 9; k++) room(5, 1, 1, 168.6, L0 + (k + .5) * (L1 - L0) / 9, v, [.85, .9, 1], 1.4);
}
