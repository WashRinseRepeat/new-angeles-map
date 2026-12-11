// Challenger Memorial Shuttle Port: a tall amber slot cut into the Farside half of the flank, with two stacked bays,
// four ferry berths, transfer tubes to buried waiting compartments and the gold Lunar Club. Beside it stand a small
// shipyard and a light mag-lev line. The port, its ferry service, the Lunar Club, the shipyard and the line come from
// Shadow of the Beanstalk (p. 205) and The Worlds of Android (p. 35). Shapes, sizes, placement, the seven memorial
// lamps, signs, apron dressing, interiors and all motion are invented.
//
// Frames. S is the slot's: origin on the apron plane on the slot's axis, Z out of the rock along that axis, Y along
// the slot toward Farside (+y, 14° off), X across it. R (buried rooms), T (mag-lev station) and CAB (yard cab) are
// residents' frames, their +y residents' up (-y). Movers and lights work in castle space. The site sits at θ 104°,
// φ 150°, 10° round from the plan's φ 140°, because φ 140° straddles a facet crease that tilts the ground 20° and more.

import { MOON } from '../space.js';
import { NOSE, slowBow, slowBoat, expressShip, glowMaterial, fleet, builder, tube } from './port/ships.js';
import { lights as makeLights, plume as makePlume, signs as makeSigns } from './port/fx.js';

const SITE = { θ: 104, φ: 150 }, YARD = { θ: 118, φ: 168 };

// The cut is W × H at its floor, DEPTH under the apron. The liner's inner faces stand at ±IW and ±IH, the back wall's
// face at BACK, and the mullion between the bays spans ±MUL.

const W = 220, H = 500, DEPTH = 120, IW = 106, IH = 246, BACK = -118, MUL = 25;
const BERTHS = [[-54, -132, 'slow'], [54, -132, 'express'], [-54, 132, 'slow'], [54, 132, 'slow']];

// Residents read toward -X with the upper bay (-Y) first, so each bay numbers its +X berth first.

const berthNo = ([x, y]) => (y < 0 ? 0 : 2) + (x > 0 ? 1 : 2);

export const STAMPS = [
  { kind: 'flat', θ: SITE.θ, φ: SITE.φ, r: 290, depth: 0, edge: 160 },
  { kind: 'slot', θ: SITE.θ, φ: SITE.φ, w: W, h: H, depth: DEPTH, edge: 10 },
  { kind: 'flat', θ: YARD.θ, φ: YARD.φ, r: 150, depth: 0, edge: 70 },
];

const TEXT = {
  port: 'Ferries to Starport Kaguya on the Moon. The express shuttle takes a day or more, the slow boat weeks.',
  club: 'The port\'s one exclusive waiting lounge. The rest of the port is plain and worn from constant use.',
  yard: 'The port\'s small shipyard. Crews refit ferries on the frame.',
  lamps: 'Seven lamps at the mouth, one for each crew member of the space shuttle Challenger.',
};
const CANON = 'Name and facts from Shadow of the Beanstalk. Shape, size and placement invented.';
const NOTE = {
  yard: 'The shipyard is from Shadow of the Beanstalk. Its work, shape, size and placement are invented.',
  lamps: 'Invented. The port is named for the lost shuttle Challenger (Shadow of the Beanstalk); its crew of seven is real history.',
};

const median = a => a.slice().sort((x, y) => x - y)[a.length >> 1];
const hash = n => { const s = Math.sin(n * 12.9898) * 43758.5453; return s - Math.floor(s); };

export async function build(ctx) {
  const { THREE, parts: P, rock, dirAt } = ctx, V = THREE.Vector3, M4 = THREE.Matrix4;

  // ---------- frames ----------

  const c = dirAt(SITE.θ, SITE.φ, new V()), Y = new V(0, -1, 0).cross(c).normalize().cross(c).normalize(), X = Y.clone().cross(c);

  // The apron is the flat stamp's plane. Samples round the slot give its distance from the center.

  const floor = rock.radius(c), R0 = floor + DEPTH, Ls = [];
  for (const [x, y] of [[170, -150], [170, 0], [170, 150], [-170, -150], [-170, 0], [-170, 150], [0, 300], [0, -300], [130, 290], [-130, -290]]) {
    const d = c.clone().multiplyScalar(R0).addScaledVector(X, x).addScaledVector(Y, y).normalize();
    Ls.push(rock.radius(d) * d.dot(c));
  }
  const L = median(Ls), O = c.clone().multiplyScalar(L), S = new M4().makeBasis(X, Y, c).setPosition(O), Si = S.clone().invert();
  const sp = (x, y, z) => new V(x, y, z).applyMatrix4(S), sd = (x, y, z) => new V(x, y, z).transformDirection(S);
  const RES = new V(0, -1, 0);

  const R = (() => {
    const o = sp(0, 0, BACK - 30), xr = new V(c.x, 0, c.z).normalize(), yr = RES.clone(), zr = xr.clone().cross(yr);
    return new M4().makeBasis(xr, yr, zr).setPosition(o);
  })();
  const Ri = R.clone().invert(), toR = (x, y, z) => sp(x, y, z).applyMatrix4(Ri);
  const pose = (m, mat) => mat.decompose(m.group.position, m.group.quaternion, m.group.scale);

  // ---------- helpers ----------

  const bx = (m, key, x0, x1, y0, y1, z0, z1) => P.box(m, x1 - x0, y1 - y0, z1 - z0, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, key);
  const put = (m, key, g) => m.put(key, P.tri(g, key));
  const cz = (m, key, r, z0, z1, x, y, seg = 24) => put(m, key, tube(THREE, r, r, z0, z1, x, y, seg));
  const cx = (m, key, r, x0, x1, y, z, seg = 16) => put(m, key, tube(THREE, r, r, x0, x1, 0, 0, seg).rotateY(Math.PI / 2).translate(0, y, z));
  const shipMat = ctx.patch(glowMaterial(THREE));

  // A box from a to b, w wide and h high, its height toward up.

  const _x = new V(), _y = new V(), _z = new V();
  const beam = (m, key, a, b, w, h, up) => {
    _z.copy(b).sub(a);
    const len = _z.length();
    _z.normalize();
    _x.crossVectors(up, _z).normalize();
    _y.crossVectors(_z, _x);
    m.put(key, P.tri(new THREE.BoxGeometry(w, h, len).applyMatrix4(new M4().makeBasis(_x, _y, _z).setPosition(a.clone().add(b).multiplyScalar(.5))), key));
  };

  // Two triangles from four corners in order round the face, wound to face n.

  const quadGeo = (q, n) => {
    const [a, b, cc, d] = q[2].clone().sub(q[0]).cross(q[3].clone().sub(q[1])).dot(n) >= 0 ? q : [q[0], q[3], q[2], q[1]];
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([a, b, cc, a, cc, d].flatMap(v => v.toArray()), 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: 6 }, () => n.toArray()).flat(), 3));
    return g;
  };

  // A chamfered frame round a 2hw × 2hh opening, from a profile of [offset out of the opening, z] points taken up the
  // inner face first, and one color per profile segment. Each side splits into panels about step long, each its own
  // shade, so baked light pools show.

  const framePanels = (b, hw, hh, prof, cols, step = 12) => {
    const K = [[1, 1], [-1, 1], [-1, -1], [1, -1]], OUT = [[0, 1], [-1, 0], [0, -1], [1, 0]];
    const at = (o, z, k) => new V(K[k][0] * (hw + o), K[k][1] * (hh + o), z);
    let seed = 0;
    for (let i = 0; i < prof.length - 1; i++) {
      const [o0, z0] = prof[i], [o1, z1] = prof[i + 1], l = Math.hypot(o1 - o0, z1 - z0), no = -(z1 - z0) / l, nz = (o1 - o0) / l;
      for (let k = 0; k < 4; k++) {
        const k2 = (k + 1) % 4, n = new V(no * OUT[k][0], no * OUT[k][1], nz);
        const a0 = at(o0, z0, k), b0 = at(o0, z0, k2), a1 = at(o1, z1, k), b1 = at(o1, z1, k2), m = Math.max(1, Math.round(a1.distanceTo(b1) / step));
        for (let j = 0; j < m; j++) {
          const s = .9 + .18 * hash(++seed);
          b.add(quadGeo([a0.clone().lerp(b0, j / m), a0.clone().lerp(b0, (j + 1) / m), a1.clone().lerp(b1, (j + 1) / m), a1.clone().lerp(b1, j / m)], n), cols[i].map(v => v * s));
        }
      }
    }
  };

  // Each vertex glows by the lamps it faces: Lambert with the rock bake's falloff and a faint floor, capped so lit
  // metal reads as floodlit and not as a light source. lamps: [{ p, power, range }] in the geometry's frame.

  const bake = (g, lamps, cap) => {
    const p = g.attributes.position, n = g.attributes.normal, gl = g.attributes.glow;
    for (let i = 0; i < p.count; i++) {
      let e = .03;
      for (const L of lamps) {
        const lx = L.p.x - p.getX(i), ly = L.p.y - p.getY(i), lz = L.p.z - p.getZ(i), d = Math.hypot(lx, ly, lz);
        const nl = (n.getX(i) * lx + n.getY(i) * ly + n.getZ(i) * lz) / Math.max(d, 1e-3);
        if (nl <= 0 || d >= L.range) continue;
        const q = 1 - (d / L.range) ** 2;
        e += L.power * nl * q * q / (1 + (3 * d / L.range) ** 2);
      }
      gl.setX(i, Math.max(gl.getX(i), Math.min(cap, e)));
    }
    return g;
  };

  // Lit rooms with their own colors, shown only when the rock is cut open.

  const room = (m, w, h, d, x, y, z, col, k = 1) => {
    const g = new THREE.BoxGeometry(w, h, d).translate(x, y, z).toNonIndexed(), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) a.set([col[0] * k, col[1] * k, col[2] * k], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    m.put('room', g);
    m.interior = true;
  };
  const pipe = (m, a, b, r, col) => {
    const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r, r, d.length(), 12, 1).toNonIndexed();
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V(0, 1, 0), d.clone().normalize())).translate(...a.clone().add(b).multiplyScalar(.5).toArray());
    const n = g.attributes.position.count, cc = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) cc.set(col, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(cc, 3));
    m.put('room', g);
  };

  // An orbit view of dir (castle space) at dist.

  const orbit = (d, dist) => { d = d.clone().normalize(); return { az: Math.atan2(d.z, d.x), pol: Math.acos(THREE.MathUtils.clamp(d.y, -1, 1)), dist }; };

  // ---------- the slot ----------

  const slot = ctx.mod('shuttle port', { shared: 'port', open: false, palette: 'amber', accent: 0xd89a2a });
  pose(slot, S);

  // The frame, the mullion and the memorial plinth are one mesh of matte gray panels in S. The amber point light sits
  // below their faces, so the masts' light is baked into their vertices.

  // The frame's top carries a pale band along its outer edge, so the edge catches the masts' light.

  const fb = builder(THREE), FR = [.4, .41, .44], EDGE = [.66, .66, .68];
  framePanels(fb, IW, IH, [[-1, -30], [-1, 8], [15, 8], [18, 8], [30, 2], [44, -4], [46, -16], [46, -30]], [FR, FR, EDGE, FR, FR, FR, FR]);
  for (const s of [1, -1]) {
    bx(slot, 'hazard', -IW + 1, IW - 1, s * (IH - 1) - (s > 0 ? 0 : 3), s * (IH - 1) + (s > 0 ? 3 : 0), 8, 8.3);
    bx(slot, 'hazard', s > 0 ? IW - 1 : -IW - 2, s > 0 ? IW + 2 : -IW + 1, -IH + 2, IH - 2, 8, 8.3);
  }


  // The liner has pale plated end walls, side walls lit by the amber windows of the waiting galleries over the
  // berths, and a back wall of ribbon windows. Each bay's floor (residents' down is +Y) has lit lanes.

  for (const s of [1, -1]) {
    const x0 = s > 0 ? IW : -IW - 6, x1 = s > 0 ? IW + 6 : -IW;
    bx(slot, 'shell', x0, x1, -IH - 6, IH + 6, -124, -112);
    bx(slot, 'hull', x0, x1, -IH - 6, IH + 6, -112, -34);
    bx(slot, 'shell', x0, x1, -IH - 6, IH + 6, -34, -25);
    bx(slot, 'shell', -IW, IW, s > 0 ? IH : -IH - 6, s > 0 ? IH + 6 : -IH, -124, -25);
  }
  bx(slot, 'band', -IW - 6, IW + 6, -IH - 6, IH + 6, -128, BACK);
  for (const [y0, y1, z1] of [[-MUL - .6, -MUL, 0], [IH - .6, IH, -26]]) for (let x = -IW + 12; x < IW - 8; x += 22) bx(slot, 'street', x, x + 1.6, y0, y1, BACK + .6, z1);

  // The mullion between the bays is a frame bar 50 m wide, set into the side and back walls.

  fb.add(new THREE.BoxGeometry(2 * IW + 2, 2 * MUL, 4 - BACK + 2, 18, 4, 10).translate(0, 0, (4 + BACK - 2) / 2), FR);

  // The Lunar Club's gold band crosses the mullion's face. Two rows of gallery windows sit on a gold plate between
  // trims, most lit gold (the accent's dim glow), some amber, some dark.

  bx(slot, 'gold', -100, 100, -8, 8, 3.6, 4.3);
  for (const [y0, y1] of [[-6, -1.6], [1.2, 5.6]]) for (let x = -96; x <= 96; x += 7) {
    const h = hash(x * 3.1 + y0);
    if (h > .2) bx(slot, h > .45 ? 'dim' : 'street', x - 2.6, x + 2.6, y0, y1, 4.1, 4.7);
  }
  for (const y of [-8.1, 8.1]) bx(slot, 'gold', -101, 101, y - .5, y + .5, 3.8, 4.9);

  // Berths: a docking collar on the back wall, clamps, lamps, and a boarding tube from the near side wall.

  for (const [bxp, byp, kind] of BERTHS) {
    cz(slot, 'shell', 8, BACK - .5, -106, bxp, byp);
    cz(slot, 'hazard', 8.8, -107.4, -106.6, bxp, byp);
    for (const [dx, dy] of [[11, 0], [-11, 0], [0, 11], [0, -11]]) {
      bx(slot, 'dark', bxp + dx - 1.6, bxp + dx + 1.6, byp + dy - 1.6, byp + dy + 1.6, BACK, -110);
      bx(slot, 'warm', bxp + dx * 1.25 - .8, bxp + dx * 1.25 + .8, byp + dy * 1.25 - .8, byp + dy * 1.25 + .8, BACK, BACK + 1.6);
    }
    const s = Math.sign(bxp), end = bxp + s * (kind === 'slow' ? 13.5 : 10.5), zt = kind === 'slow' ? -86 : -91;
    cx(slot, 'shell', 3.2, Math.min(end, s * IW), Math.max(end, s * IW), byp, zt);
    for (const dz of [-3.6, 3.6]) bx(slot, 'warm', Math.min(end, s * IW) + 2, Math.max(end, s * IW) - 2, byp - .4, byp + .4, zt + dz - .3, zt + dz + .3);
    bx(slot, 'dark', s * IW - s * 6 - 3, s * IW - s * 6 + 3, byp - 4, byp + 4, zt - 4, zt + 4);

    // Service arm from the end wall, with a flood at its tip.

    const yw = byp > 0 ? IH : -IH, y1 = byp + Math.sign(byp) * 34;
    bx(slot, 'dark', bxp - 1.5, bxp + 1.5, Math.min(yw, y1), Math.max(yw, y1), -46.5, -43.5);
    bx(slot, 'lamp', bxp - 2, bxp + 2, y1 - 1, y1 + 1, -48, -43);

    // Approach lights along the near side wall, at the berth's height.

    for (let z = -110; z <= -10; z += 12.5) bx(slot, 'warm', s * (IW - .6) - .6, s * (IW - .6) + .6, byp - .6, byp + .6, z - .6, z + .6);
  }

  // Bay corners: amber light strips where walls meet, floods on the side walls, and a crane beam across each bay.

  for (const sy of [1, -1]) {
    for (const yy of [sy * (MUL + .6), sy * (IH - .6)]) for (const sx of [1, -1]) bx(slot, 'warm', sx * (IW - .6) - .6, sx * (IW - .6) + .6, yy - .6, yy + .6, BACK, -26);
    for (const sx of [1, -1]) for (const yy of [sy * 60, sy * 200]) for (const z of [-36, -100]) bx(slot, 'lamp', sx * (IW - .75) - .75, sx * (IW - .75) + .75, yy - 2, yy + 2, z - 1, z + 1);
    bx(slot, 'dark', -1.5, 1.5, sy > 0 ? MUL : -IH, sy > 0 ? IH : -MUL, -31.5, -28.5);
    bx(slot, 'shell', -4, 4, sy * 140 - 6, sy * 140 + 6, -34, -26);
    for (const xx of [-60, 60]) beam(slot, 'dark', new V(0, sy * (MUL + 20), -30), new V(xx * .2, sy * (MUL + 60), BACK + 1), 1.2, 1.2, new V(1, 0, 0));
  }

  // The memorial is seven lamps on a stone plinth on the frame's Farside bar, with a small gold plaque.

  const memY = IH + 12, MEM = [];
  fb.add(new THREE.BoxGeometry(200, 8, 1.6, 16, 1, 1).translate(0, memY, 8.4), [.4, .41, .43]);
  for (let k = 0; k < 7; k++) {
    const x = -90 + 30 * k;
    bx(slot, 'dark', x - .7, x + .7, memY - .7, memY + .7, 9.2, 18.2);
    bx(slot, 'lamp', x - 1.3, x + 1.3, memY - 1.3, memY + 1.3, 17.6, 20.2);
    MEM.push(sp(x, memY, 19));
  }
  bx(slot, 'gold', -7, 7, IH + 6, IH + 7.6, 8, 8.5);

  // Floodlight masts round the frame light the apron amber, with a beacon on each corner mast.

  const BEACONS = [], MASTS = [], MS = [];
  for (const [sx, sy] of [[1, 1], [-1, 1], [-1, -1], [1, -1], [1, 0], [-1, 0]]) {
    const x = sx * (IW + 38), y = sy * (IH + 38);
    bx(slot, 'dark', x - .8, x + .8, y - .8, y + .8, -4, 34);
    bx(slot, 'warm', x - 2.2, x + 2.2, y - 2.2, y + 2.2, 34, 36);
    MS.push(new V(x + sx * 6, y + sy * 6, 40));
    MASTS.push(sp(x + sx * 6, y + sy * 6, 40));
    if (sy) BEACONS.push([sp(x, y, 37.6), [2.6, .2, .12], 1.3, BEACONS.length * .31]);
  }
  const FL = [...MS.map(p => ({ p, power: .4, range: 320 })), { p: new V(0, 0, 40), power: .15, range: 330 }, { p: new V(0, memY, 24), power: .3, range: 90 }];
  const frameMesh = new THREE.Mesh(bake(fb.geo(), FL, .22), shipMat);
  frameMesh.name = 'port frame';
  S.decompose(frameMesh.position, frameMesh.quaternion, frameMesh.scale);
  ctx.group.add(frameMesh);

  // The apron carries a dashed amber guide line beside the frame, two tug pads with hazard borders, and two
  // equipment sheds past the mag-lev line. All of it stands on the -X side, because the cut boxes open the rock on
  // the +X side. There the masts' floods leave light pools (POOLS).

  for (let y = -230; y < 230; y += 24) bx(slot, 'street', -162.6, -161.4, y, y + 14, -.4, .3);
  const PADS = [[-252, -150], [-252, -88]], SHEDS = [[-252, -20], [-252, 130]], POOLS = [[236, -170], [244, -50], [240, 70], [232, 185]];
  for (const [x, y] of PADS) {
    for (const s of [1, -1]) {
      bx(slot, 'hazard', x - 12, x + 12, y + s * 15 - .8, y + s * 15 + .8, -.4, .35);
      bx(slot, 'hazard', x + s * 12 - .8, x + s * 12 + .8, y - 14.2, y + 14.2, -.4, .35);
    }
    bx(slot, 'dark', x - 4, x + 4, y - 5, y + 5, -.5, 3);
  }
  for (const [x, y] of SHEDS) {
    bx(slot, 'shell', x - 6, x + 6, y - 10, y + 10, -1, 7);
    bx(slot, 'lamp', x - .8, x + .8, y - .8, y + .8, 7.2, 8);
  }

  // The mag-lev station stands beside the slot, on the side that faces the shipyard. A platform canopy covers the
  // line, and a pressurized hall of four blocks steps down the apron, its floors level for residents (frame T).

  const STA = [-184, 30];
  bx(slot, 'dark', STA[0] - 26, STA[0] - 14, STA[1] - 46, STA[1] + 46, 13, 14.5);
  for (const y of [STA[1] - 40, STA[1], STA[1] + 40]) bx(slot, 'dark', STA[0] - 25, STA[0] - 23, y - 1, y + 1, 0, 13);
  BEACONS.push([sp(STA[0] - 20, STA[1] + 38, 15), [2.6, 2.6, 2.6], 1.7, .2]);
  const station = ctx.mod('port station', { shared: 'port', open: false, palette: 'amber' });
  {
    const tz = new V(c.x, 0, c.z).normalize(), kz = -RES.dot(c) / tz.dot(c);
    pose(station, new M4().makeBasis(RES.clone().cross(tz), RES, tz).setPosition(sp(STA[0], STA[1], 0)));
    [[-40, 10], [-20, 13], [0, 9], [20, 12]].forEach(([ya, top], i) => {
      const hw = i % 2 ? 13.6 : 14, yb = ya + 20;
      bx(station, 'hull', -hw, hw, ya - .5, yb + .5, kz * ya - 3, kz * yb + top);
    });
  }

  // ---------- shipyard ----------

  const cY = dirAt(YARD.θ, YARD.φ, new V()), LYs = [];
  {
    const e1 = new V(0, 1, 0).cross(cY).normalize(), e2 = cY.clone().cross(e1), r0 = rock.radius(cY);
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4, d = cY.clone().multiplyScalar(r0).addScaledVector(e1, 90 * Math.cos(a)).addScaledVector(e2, 90 * Math.sin(a)).normalize();
      LYs.push(rock.radius(d) * d.dot(cY));
    }
    LYs.push(r0);
  }
  const OY = cY.clone().multiplyScalar(median(LYs)), toPort = O.clone().sub(OY);
  const yx = toPort.addScaledVector(cY, -toPort.dot(cY)).normalize(), yz = yx.clone().cross(cY);
  const YM = new M4().makeBasis(yx, cY, yz).setPosition(OY), yp = (x, y, z) => new V(x, y, z).applyMatrix4(YM);

  // The yard is one floodlit mesh: Farside gets no sun, so its lamps are baked into each vertex's glow.

  const yb = builder(THREE), GR = [.3, .31, .33], PL = [.66, .68, .71], CU = [.72, .43, .26], WM = [1, .74, .42], LW = [1, .95, .85], CR = [.7, .56, .4];
  const ybox = (x0, x1, y0, y1, z0, z1, col, glow = 0) => yb.add(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), col, glow);
  const yrod = (a, b, r, col) => {
    const d = new V(...b).sub(new V(...a));
    yb.add(new THREE.CylinderGeometry(r, r, d.length(), 6).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V(0, 1, 0), d.clone().normalize())).translate(...new V(...a).add(new V(...b)).multiplyScalar(.5).toArray()), col);
  };
  const YLAMPS = [];
  for (const [x, z] of [[70, 36], [-70, 36], [-70, -36], [70, -36]]) {
    ybox(x - 3, x + 3, -3, 62, z - 3, z + 3, GR);
    ybox(x - 1.5, x + 1.5, 62.2, 63.4, z - 1.5, z + 1.5, LW, 2.2);
    YLAMPS.push({ p: new V(x * .9, 61, z * .9), power: .4, range: 230 });
    BEACONS.push([yp(x, 64.5, z), [2.6, .2, .12], 1, BEACONS.length * .23]);
  }
  YLAMPS.push({ p: new V(0, 4, 30), power: .3, range: 90 }, { p: new V(0, 4, -30), power: .3, range: 90 });
  for (const z of [36, -36]) {
    ybox(-78, 78, 58, 61, z - 2.5, z + 2.5, GR);
    for (let x = -70; x < 70; x += 35) yrod([x, 2, z], [x + 35, 57, z], .9, GR);
  }
  for (const x of [70, -70]) ybox(x - 2, x + 2, 57, 60, -33, 33, GR);
  for (let x = -100; x <= 100; x += 20) for (const z of [-50, 50]) ybox(x - .8, x + .8, 0, .6, z - .8, z + .8, WM, 2.4);

  // A slow boat (ships.js) sits on three saddles. Its bow is finished, with dim windows. Its aft section is bare
  // copper ribs and stringers round the spine, with the first plates on. Scaffold decks stand beside it, and two
  // cargo cans wait on the pad.

  const HY = 30, HR = 12;
  slowBow(THREE, yb, new M4().makeRotationY(Math.PI / 2).setPosition(-18, HY, 0), .5);
  yb.add(tube(THREE, HR, HR, -16, 0, 0, 0, 20, [-.9, 1.8]).rotateY(Math.PI / 2).translate(0, HY, 0), [.58, .6, .63]);
  for (let k = 0; k < 7; k++) yb.add(new THREE.TorusGeometry(HR - .3, .7, 6, 28).rotateY(Math.PI / 2).translate(-44 + k * 7, HY, 0), CU);
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; ybox(-46, 0, HY + (HR - .8) * Math.sin(a) - .5, HY + (HR - .8) * Math.sin(a) + .5, (HR - .8) * Math.cos(a) - .5, (HR - .8) * Math.cos(a) + .5, GR); }
  ybox(-50, 0, HY - 3, HY + 3, -3, 3, GR);
  for (const x of [-30, -6, 12]) { ybox(x - 3, x + 3, -2, HY - HR + 2, -7, 7, GR); ybox(x - 3.4, x + 3.4, HY - HR + 1, HY - HR + 2.6, -9, 9, PL); }
  for (const z of [-19, 19]) for (const y of [16, 30, 44]) ybox(-48, 2, y - .3, y + .3, z - 2.5, z + 2.5, GR);
  for (const z of [-21.5, 21.5]) for (const x of [-48, -23, 2]) ybox(x - .4, x + .4, -2, 46, z - .4, z + .4, GR);
  for (const x of [-28, 16]) {
    yb.add(tube(THREE, 6.5, 6.5, -18, 18, 0, 0, 14).rotateY(Math.PI / 2).translate(x, 7.6, -38), CR);
    yb.add(tube(THREE, 6.8, 6.8, -1, 1, 0, 0, 14).rotateY(Math.PI / 2).translate(x, 7.6, -38), CU);
    for (const dx of [-12, 12]) ybox(x + dx - 1.5, x + dx + 1.5, -.5, 2.2, -42, -34, GR);
  }

  // Control cab on the corner tower nearest the port. Its floors are level for residents (CAB), so it hangs off the
  // tower; its front faces out of the rock, with two rows of warm windows all round.

  const cu = RES.clone().transformDirection(new M4().extractRotation(YM).invert()), cd = new V(0, 1, 0).addScaledVector(cu, -cu.y).normalize(), ca = cu.clone().cross(cd);
  const CAB = new M4().makeBasis(ca, cu, cd).setPosition(70, 54, 36);
  const cbox = (x0, x1, y0, y1, z0, z1, col, glow = 0) => yb.add(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2).applyMatrix4(CAB), col, glow);
  cbox(-7, 7, -4, 4, -5, 5, PL);
  for (const y of [-2.6, 1.2]) cbox(-7.15, 7.15, y, y + 1.4, -5.15, 5.15, WM, 2.6);
  const HATCH = new V(4.5, -2.6, 5.3).applyMatrix4(CAB);

  // The yard group holds the static yard mesh and the gantry. YLAMPS bakes both.

  const yard = new THREE.Group();
  yard.name = 'shipyard';
  YM.decompose(yard.position, yard.quaternion, yard.scale);
  ctx.group.add(yard);

  // ---------- mag-lev line ----------

  // From the yard's port end, over the rock on low pylons, past the station and into a portal toward the core.

  const sta = [sp(STA[0] - 34, STA[1] + 70, 0), sp(STA[0] - 34, STA[1] - 60, 0)];
  const portalS = [-230, -390], portalAt = sp(...portalS, 0);
  const ctl = [yp(118, 0, -40), yp(200, 0, -60), sta[0], sta[1], sp(portalS[0] + 10, portalS[1] + 60, 0), portalAt];
  const RAIL = [], _d = new V();
  for (let i = 0; i < ctl.length - 1; i++) {
    const a = ctl[i].clone().normalize(), b = ctl[i + 1].clone().normalize(), n = Math.max(2, Math.ceil(ctl[i].distanceTo(ctl[i + 1]) / 12));
    for (let k = i ? 1 : 0; k <= n; k++) { _d.copy(a).lerp(b, k / n).normalize(); RAIL.push({ d: _d.clone(), g: rock.radius(_d) }); }
  }
  const NR = RAIL.length;
  for (let i = 0; i < NR; i++) { let hi = -Infinity; for (let k = Math.max(0, i - 3); k <= Math.min(NR - 1, i + 3); k++) hi = Math.max(hi, RAIL[k].g); RAIL[i].hi = hi + 9; }
  for (let i = 0; i < NR; i++) { let s = 0, n = 0; for (let k = Math.max(0, i - 3); k <= Math.min(NR - 1, i + 3); k++) { s += RAIL[k].hi; n++; } RAIL[i].p = RAIL[i].d.clone().multiplyScalar(s / n); }

  // The last stretch dips into the portal.

  for (let i = NR - 6; i < NR; i++) RAIL[i].p.addScaledVector(RAIL[i].d, -2.2 * (i - (NR - 7)));
  const rail = ctx.mod('mag-lev line', { shared: 'port', open: false });
  for (let i = 0; i < NR - 1; i++) {
    const a = RAIL[i].p, b = RAIL[i + 1].p;
    beam(rail, 'dark', a, b, 3.4, 1.6, RAIL[i].d);
    beam(rail, 'shell', a.clone().addScaledVector(RAIL[i].d, 1.1), b.clone().addScaledVector(RAIL[i + 1].d, 1.1), 1.4, .6, RAIL[i].d);
    if (i % 4 === 0 && i < NR - 8) {
      const g = RAIL[i].d.clone().multiplyScalar(RAIL[i].g - 4);
      beam(rail, 'dark', g, a.clone().addScaledVector(RAIL[i].d, -.8), 1.8, 1.8, new V(0, 0, 1).cross(RAIL[i].d).normalize());
    }
    if (i % 3 === 1) P.box(rail, 1.1, 1.1, 1.1, ...a.clone().addScaledVector(RAIL[i].d, 2.2).toArray(), 'warm');
  }
  {
    const d0 = RAIL[0].d, f = RAIL[1].p.clone().sub(RAIL[0].p).normalize();
    beam(rail, 'keel', RAIL[0].p.clone().addScaledVector(f, -6).addScaledVector(d0, -1), RAIL[0].p.clone().addScaledVector(f, 3).addScaledVector(d0, -1), 7, 6, d0);
    beam(rail, 'hazard', RAIL[0].p.clone().addScaledVector(f, -6.4).addScaledVector(d0, -1), RAIL[0].p.clone().addScaledVector(f, -6).addScaledVector(d0, -1), 6, 4, d0);
    const g0 = d0.clone().multiplyScalar(RAIL[0].g - 4);
    beam(rail, 'dark', g0, RAIL[0].p.clone().addScaledVector(d0, -3), 6, 6, new V(0, 0, 1).cross(d0).normalize());
  }
  const RLEN = [0];
  for (let i = 1; i < NR; i++) RLEN.push(RLEN[i - 1] + RAIL[i].p.distanceTo(RAIL[i - 1].p));

  // The portal is an unpressurized headhouse sunk into the rock where the line goes under, with a dark mouth and a
  // lamp row. It follows the track.

  const portal = ctx.mod('mag-lev portal', { shared: 'port', open: false });
  {
    const n = rock.surface(...(() => { const d = portalAt.clone().normalize(); return [Math.acos(-d.y) * 180 / Math.PI, Math.atan2(d.z, d.x) * 180 / Math.PI]; })(), 60).n;
    const f = RAIL[NR - 1].p.clone().sub(RAIL[NR - 8].p).normalize(), fz = f.addScaledVector(n, -f.dot(n)).normalize(), fx = n.clone().cross(fz);
    pose(portal, new M4().makeBasis(fx, n, fz).setPosition(RAIL[NR - 3].d.clone().multiplyScalar(rock.radius(RAIL[NR - 3].d))));
    bx(portal, 'keel', -16, 16, -24, 14, -6, 30);
    bx(portal, 'dark', -6, 6, -6, 8, -6.4, -6);
    bx(portal, 'warm', -12, 12, 10, 11.2, -6.6, -6);
    BEACONS.push([new V(0, 15, 12).applyMatrix4(new M4().compose(portal.group.position, portal.group.quaternion, new V(1, 1, 1))), [2.6, .2, .12], 1.7, .5]);
  }

  // ---------- buried rooms ----------

  // A cluster of small waiting compartments in the rock beside the slot, stacked along it and linked by an inclined
  // lift tube. Transfer tubes run from every berth's boarding tube: straight through the side wall from the near
  // berths, behind the back wall from the far ones. The Lunar Club is the gold lounge beside the mullion, at the end
  // of its gallery. A passage runs under the slot to the mag-lev station. All rooms are level for residents (R), and
  // open toward +x, the side a cut shows.

  const inside = ctx.mod('port rooms', { district: 'port' });
  pose(inside, R);
  const WORN = [[.95, .64, .32], [.7, .68, .62], [.85, .56, .28], [.42, .52, .58]], TUBE = [.07, .075, .09], WALL = [.13, .13, .15];
  const rp = (x, y, z) => toR(x, y, z), CX = 196;
  const rb = (x0, x1, y0, y1, z0, z1, col) => room(inside, x1 - x0, y1 - y0, z1 - z0, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, col);

  // A waiting cabin in R spans x0..x1 deep and z0..z1 wide, with its floor at y0. It has a floor, a back wall,
  // partitions, a ceiling light and rows of benches, tinted col and dimmed by q.

  const cabin = (x0, x1, y0, z0, z1, col, q) => {
    const C = k => col.map(v => v * q * k), zm = (z0 + z1) / 2;
    rb(x0, x1, y0, y0 + .3, z0, z1, C(.3));
    rb(x0, x0 + .4, y0 + .3, y0 + 4.8, z0, z1, C(.6));
    for (const z of [z0, z1 - .3]) rb(x0 + .4, x1, y0 + .3, y0 + 4.8, z, z + .3, WALL);
    rb(x0 + 1, x1 - 1, y0 + 4.3, y0 + 4.6, zm - .4, zm + .4, C(1.8));
    for (let x = x0 + 2.5; x < x1 - 1.5; x += 3) rb(x - .45, x + .45, y0 + .3, y0 + 1.2, z0 + 1, z1 - 1, C(.22));
  };

  // A compartment of n decks round S point (x, y, z): w across the slot, d deep, cabins on each deck.

  const compartment = (x, y, z, n, w, d, seed) => {
    const ctr = rp(x, y, z), h = n * 7, k = Math.max(2, Math.round(w / 9));
    for (let f = 0; f < n; f++) {
      const yy = ctr.y - h / 2 + f * 7;
      P.box(inside, d, .8, w, ctr.x, yy, ctr.z, 'deck');
      for (let i = 0; i < k; i++) {
        if (hash(i * 3 + f * 17 + seed) < .2) continue;
        const z0 = ctr.z - w / 2 + i * w / k;
        cabin(ctr.x - d / 2 + 1, ctr.x + d / 2 - 1, yy + .5, z0 + .2, z0 + w / k - .2, WORN[(i + f + seed) % 4], .8 + hash(i + f * 5 + seed) * .6);
      }
    }
    P.box(inside, d, .8, w, ctr.x, ctr.y + h / 2, ctr.z, 'deck');
  };
  compartment(CX, -132, -84, 3, 40, 18, 1);
  compartment(CX, 132, -84, 3, 40, 18, 2);
  compartment(CX, -200, -66, 2, 30, 16, 3);
  compartment(CX, 200, -66, 2, 30, 16, 4);
  compartment(CX, 64, -70, 2, 30, 16, 5);

  // The Lunar Club (layout invented) has two gold levels. Each has a lit window wall toward the slot (-z), a bar
  // along the back wall, and lounge seats round low tables under warm ceiling lights.

  {
    const k = rp(CX, 0, -48), x0 = k.x - 11, x1 = k.x + 11, z0 = k.z - 23, z1 = k.z + 23;
    const GOLD = [.95, .62, .2], DARKG = [.28, .17, .06], PANE = [2.3, 1.7, .7], SEAT = [.5, .14, .08];
    for (let f = 0; f < 2; f++) {
      const y0 = k.y - 8 + f * 8;
      P.box(inside, 22, .8, 46, k.x, y0 - .5, k.z, 'deck');
      rb(x0, x1, y0, y0 + .3, z0, z1, [.32, .18, .07]);
      rb(x0, x0 + .4, y0 + .3, y0 + 6.6, z0, z1, GOLD.map(v => v * .7));
      for (let z = z0 + 3; z < z1 - 2; z += 5) rb(x0 + .4, x0 + .7, y0 + 4.4, y0 + 5.2, z - .4, z + .4, [2.8, 2, .9]);
      rb(x0 + .4, x1, y0 + .3, y0 + 6.6, z1 - .3, z1, DARKG);
      rb(x0 + .4, x1, y0 + .3, y0 + 6.6, z0, z0 + .3, [.12, .08, .03]);
      for (let x = x0 + 1.5; x < x1 - 1; x += 3.6) rb(x, x + 2.8, y0 + 1, y0 + 5.6, z0 + .1, z0 + .45, PANE);
      rb(x0 + 1.6, x0 + 3, y0 + .3, y0 + 1.5, z0 + 4, z1 - 4, GOLD.map(v => v * 1.5));
      rb(x0 + .4, x0 + .8, y0 + 2.4, y0 + 2.8, z0 + 4, z1 - 4, [2.4, 1.5, .5]);
      for (let x = x0 + 8; x < x1 - 2; x += 6) for (let z = z0 + 6; z < z1 - 4; z += 8) {
        for (const dz of [-1.8, 1.8]) rb(x - 1.2, x + 1.2, y0 + .3, y0 + 1.1, z + dz - .9, z + dz + .9, SEAT);
        rb(x - .5, x + .5, y0 + .3, y0 + .9, z - .5, z + .5, GOLD);
      }
      for (let z = z0 + 6; z < z1 - 4; z += 8) rb(x0 + 4, x1 - 3, y0 + 6.1, y0 + 6.4, z - .3, z + .3, [2.6, 2, 1]);
    }
    P.box(inside, 22, .8, 46, k.x, k.y + 8 - .5, k.z, 'deck');
  }

  // Lift tube along the slot, the station passage under the slot, and the transfer tubes.

  const route = (pts, r) => { for (let i = 0; i < pts.length - 1; i++) pipe(inside, rp(...pts[i]), rp(...pts[i + 1]), r, TUBE); };
  route([[CX + 26, -222, -72], [CX + 26, 222, -72]], 4.2);
  for (const y of [-200, -132, -2, 64, 132, 200]) route([[CX + 26, y, -72], [CX + 12, y, -72]], 2.4);
  route([[CX + 26, 30, -72], [CX + 26, 30, -142], [STA[0], 30, -142], [STA[0], STA[1], -30]], 3);
  P.box(inside, 22, 10, 22, ...rp(STA[0], STA[1], -24).toArray(), 'deck');
  for (const [bxp, byp, kind] of BERTHS) {
    const zt = kind === 'slow' ? -86 : -91;
    if (bxp > 0) route([[IW - 2, byp, zt], [CX - 18, byp, zt]], 3.2);
    else route([[-IW + 2, byp, zt], [-IW - 16, byp, zt], [-IW - 16, byp, -136], [CX - 10, byp, -136], [CX - 10, byp, -97]], 3.2);
  }

  // Where the rock cuts open: the cluster and the slot's near half, from the back wall's depth to under the apron.

  const portBox = new THREE.Box3(), clubBox = new THREE.Box3();
  for (const x of [-14, 238]) for (const y of [-232, 232]) for (const z of [-146, -6]) portBox.expandByPoint(sp(x, y, z));
  for (const x of [40, 226]) for (const y of [-46, 46]) for (const z of [-80, 8]) clubBox.expandByPoint(sp(x, y, z));

  // ---------- signs ----------

  // Slot signs face out of the slot (S +z), their tops toward castle +y (screen up in the default view).

  const up = new V(0, 1, 0).applyMatrix4(new M4().extractRotation(Si)), right = up.clone().cross(new V(0, 0, 1)).normalize();
  up.crossVectors(new V(0, 0, 1), right);
  const ySign = (() => {
    const M = Si.clone().multiply(YM);
    return { text: 'FERRY YARD', height: 2, color: [2, 1.7, 1.2], at: new V(0, -.6, 5.3).applyMatrix4(CAB).applyMatrix4(M), right: ca.clone().negate().transformDirection(M), up: cu.clone().negate().transformDirection(M) };
  })();
  const sign = makeSigns(THREE, [
    { text: 'CHALLENGER MEMORIAL SHUTTLE PORT', height: 9, color: [2.2, 2, 1.7], at: new V(0, -IH - 10, 8.5), right, up },
    { text: 'LUNAR CLUB', height: 11, color: [2.4, 1.8, .7], at: new V(0, -16.5, 4.5), right, up },
    ...BERTHS.map(b => ({ text: String(berthNo(b)), height: 12, color: [2.4, 1.8, .9], at: new V(b[0] - Math.sign(b[0]) * 22, b[1], BACK + .9), right, up })),
    ySign,
  ]);
  slot.group.add(sign);

  // ---------- movers ----------

  // Points: memorial lamps, beacons, 3 welding spots (a flash and 5 embers each), the car's 2 lamps, 8 airlock puff
  // motes, then the fleet's.

  const NS = 6, LS = 7 + BEACONS.length, LC = LS + 3 * NS, LP = LC + 2, LF = LP + 8;
  const pts = makeLights(THREE, LF + 8 * 11);
  const plumes = [makePlume(THREE), makePlume(THREE)];

  // The express burns for the Moon's side of the sky. The Moon stands almost straight behind the rock from here
  // (MOON · c ≈ -0.97), so the burn leans round the limb toward it.

  const moonT = MOON.clone().addScaledVector(c, -MOON.dot(c)).normalize();
  const burnOut = c.clone().addScaledVector(moonT, .8).addScaledVector(new V(0, 1, 0), .3).normalize();
  const burnIn = burnOut.clone().applyAxisAngle(c, -.4).normalize();
  const berths = BERTHS.map(([bxp, byp, kind], i) => ({
    kind, B: sp(bxp, byp, -105.5 + NOSE), out: c.clone(), X: X.clone(), Y: Y.clone(), up: Y.clone().negate(),
    side: [1, -1, .6, -.8][i], burn: burnOut, burnIn,
    ...(kind === 'slow' ? { period: 720, land: 300, span: 350, at: [15, 0, 255, 495][i] } : { period: 600, land: 520, span: 304, at: -30 }),
  }));
  const ships = fleet(THREE, {
    berths, lights: pts, base: LF, plumes, materials: { ship: shipMat },
    slowGeo: slowBoat(THREE), expressGeo: expressShip(THREE),
  });

  // Shipyard gantry: a bridge across the top rails with a trolley and hoist, moving between work stations.

  const gb = builder(THREE);
  gb.add(new THREE.BoxGeometry(5, 4, 82).translate(0, 63, 0), [.24, .25, .27]);
  gb.add(new THREE.BoxGeometry(9, 6, 10).translate(0, 59, 0), [.85, .62, .2]);
  gb.add(new THREE.BoxGeometry(.6, 12, .6).translate(0, 50, 0), [.2, .2, .2]);
  gb.add(new THREE.BoxGeometry(3, 1, 3).translate(0, 55.5, 0), [1, .95, .85], 3);
  const gantry = new THREE.Mesh(bake(gb.geo(), YLAMPS, .3), shipMat);
  gantry.userData.moves = true;
  yard.add(gantry, new THREE.Mesh(bake(yb.geo(), YLAMPS, .3), shipMat));

  // Mag-lev car: a short lit car on the line.

  const cb = builder(THREE);
  cb.add(new THREE.BoxGeometry(4.6, 4, 22), [.78, .8, .84]);
  for (const s of [1, -1]) cb.add(new THREE.BoxGeometry(.2, 1.2, 18).translate(s * 2.35, .5, 0), [1, .8, .5], 2.6);
  cb.add(new THREE.BoxGeometry(2.4, .8, .2).translate(0, .4, 11.05), [1, 1, .95], 3);
  cb.add(new THREE.BoxGeometry(2.4, .8, .2).translate(0, .4, -11.05), [1, .2, .15], 3);
  const car = new THREE.Mesh(cb.geo(), shipMat);
  car.userData.moves = true;
  car.matrixAutoUpdate = false;

  for (const o of [...ships.meshes, pts.points, ...plumes.map(p => p.mesh), car]) ctx.group.add(o);

  // ---------- light ----------

  const port = ctx.light?.points?.port;
  if (port) {
    port.position.copy(sp(0, 0, -16));
    port.color.set(0xffbe7a);
    port.intensity = 600;
    port.distance = 460;
    port.decay = 1;
  }
  const lamp = (p, color, power, range) => ctx.lamp({ p, color, power, range });
  for (const p of MASTS) lamp(p, [1, .6, .28], 1.7, 270);
  lamp(sp(0, 0, 40), [1, .6, .26], .6, 330);
  lamp(sp(0, memY, 24), [.85, .9, 1], .45, 90);
  lamp(sp(STA[0], STA[1], 24), [1, .85, .6], .5, 120);
  for (const [x, y] of PADS) lamp(sp(x, y, 16), [1, .75, .45], .3, 60);
  for (const [x, y] of SHEDS) lamp(sp(x, y, 14), [1, .85, .65], .35, 70);
  for (const [x, y] of POOLS) lamp(sp(x, y, 18), [1, .62, .3], .5, 110);
  lamp(RAIL[NR - 4].p.clone().addScaledVector(RAIL[NR - 4].d, 18), [1, .7, .35], .8, 130);
  for (let i = 4; i < NR - 10; i += 9) lamp(RAIL[i].p.clone().addScaledVector(RAIL[i].d, 3), [1, .8, .55], .22, 45);
  for (const x of [70, -70]) lamp(yp(x, 70, 0), [1, .8, .55], .35, 180);
  lamp(yp(0, 12, 0), [1, .7, .35], .25, 100);

  // ---------- places and views ----------

  const portAt = sp(0, 0, -40), clubAt = sp(150, 0, -20), memAt = sp(0, memY, 14), yardAt = yp(0, 40, 0);
  ctx.place({
    name: 'Challenger Memorial Shuttle Port', label: 'Shuttle Port', text: TEXT.port, note: CANON, pri: 1,
    m: inside, at: portAt, box: portBox, normal: c.clone(), view: orbit(sd(.45, -.3, .84), 1000),
  });
  ctx.place({
    name: 'Lunar Club', label: 'Lunar Club', text: TEXT.club, note: CANON, pri: 2,
    m: inside, at: clubAt, box: clubBox, normal: c.clone(), view: orbit(sd(.35, -.5, .79), 260),
  });
  ctx.place({ name: 'Shipyard', label: 'Shipyard', text: TEXT.yard, note: NOTE.yard, pri: 2, at: yardAt, normal: cY.clone(), view: orbit(cY.clone().multiplyScalar(.8).addScaledVector(yz, .5).addScaledVector(yx, .3), 520) });
  ctx.place({ name: 'Memorial lights', label: 'Memorial lights', text: TEXT.lamps, note: NOTE.lamps, pri: 2, at: memAt, normal: c.clone(), view: orbit(sd(.1, .35, .93), 230) });
  const hero = sp(-260, 60, -40);
  ctx.view({ name: 'Shuttle port', ...orbit(sd(.42, -.2, .88), 2300), px: hero.x, py: hero.y, pz: hero.z });

  // ---------- life ----------

  const _p = new V(), _m = new M4(), _t = new V(), _u = new V(), _e = new V(), _gi = new M4(), MEMC = sp(0, memY, 19), YC = yp(0, 30, 0);

  // Where the car is: along the line by distance, its nose along the rail and its roof away from the rock.

  const carAt = s => {
    s = THREE.MathUtils.clamp(s, 0, RLEN[NR - 1]);
    let lo = 0, hi = NR - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (RLEN[mid] <= s) lo = mid; else hi = mid; }
    const k = (s - RLEN[lo]) / Math.max(1e-6, RLEN[hi] - RLEN[lo]);
    _p.lerpVectors(RAIL[lo].p, RAIL[hi].p, k);
    _z.copy(RAIL[hi].p).sub(RAIL[lo].p).normalize();
    _y.lerpVectors(RAIL[lo].d, RAIL[hi].d, k).normalize();
    _p.addScaledVector(_y, 3.6);
    _x.crossVectors(_y, _z).normalize();
    _y.crossVectors(_z, _x);
    _m.makeBasis(_x, _y, _z).setPosition(_p);
  };

  // The car's day: yard to station, station to the portal and into the tunnel, back the same way. Seconds.

  const SPEED = 22, sStation = (() => { let best = 0, bd = Infinity; for (let i = 0; i < NR; i++) { const d = RAIL[i].p.distanceTo(sta[0].clone().lerp(sta[1], .5)); if (d < bd) { bd = d; best = i; } } return RLEN[best]; })();
  const legA = sStation / SPEED, legB = (RLEN[NR - 1] - sStation) / SPEED, CYCLE = 2 * (legA + legB) + 2 * 18 + 16 + 24;
  const ease = (a, b, x) => { const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const carS = t => {
    let u = ((t + 40) % CYCLE + CYCLE) % CYCLE;
    if (u < 16) return 0;
    u -= 16; if (u < legA) return sStation * ease(0, legA, u);
    u -= legA; if (u < 18) return sStation;
    u -= 18; if (u < legB) return sStation + (RLEN[NR - 1] - sStation) * ease(0, legB, u);
    u -= legB; if (u < 24) return -1;
    u -= 24; if (u < legB) return RLEN[NR - 1] - (RLEN[NR - 1] - sStation) * ease(0, legB, u);
    u -= legB; if (u < 18) return sStation;
    u -= 18; return sStation * (1 - ease(0, legA, u));
  };

  // Gantry work stations along the hull, and the hull points the welders work on.

  const GX = [-36, -16, 4, 20], SPOTS = [new V(), new V(-24, HY + 11, 4.3), new V(-35, HY + 4, 11)];

  return {
    update(t, dt, cam) {
      ships.update(t);

      // Memorial lamps and welding flashes dim with distance, so from far off the row does not merge into a bar and
      // the yard does not flare.

      let fm = 1, fy = 1;
      if (cam) {
        cam.updateMatrixWorld();
        _e.setFromMatrixPosition(cam.matrixWorld).applyMatrix4(_gi.copy(ctx.group.matrixWorld).invert());
        fm = THREE.MathUtils.clamp(900 / Math.max(1, _e.distanceTo(MEMC)), .15, 1);
        fy = THREE.MathUtils.clamp(900 / Math.max(1, _e.distanceTo(YC)), .1, 1);
      }
      const fp = Math.min(1, fy * 1.5);
      for (let k = 0; k < 7; k++) { const p = MEM[k]; pts.set(k, p.x, p.y, p.z, 1.9 * fm, 2 * fm, 2.2 * fm, 3, 1.2); }

      // Beacons blink at their own periods.

      for (let i = 0; i < BEACONS.length; i++) {
        const [p, col, per, ph] = BEACONS[i];
        if ((t + ph) % per < .14) pts.set(7 + i, p.x, p.y, p.z, col[0], col[1], col[2], 2.4, 3); else pts.off(7 + i);
      }

      // The gantry dwells at each station while the welders work, then moves on.

      const gu = (t % 60) / 15, gi = gu | 0, gf = gu - gi, g0 = GX[gi], g1 = GX[(gi + 1) % 4];
      const gx = gf < .6 ? g0 : g0 + (g1 - g0) * ease(.6, 1, gf);
      gantry.position.set(gx, 0, 0);
      SPOTS[0].set(gx + 2, HY + 7, (gi & 1 ? 1 : -1) * (gx + 2 > 0 ? HR + .5 : HR - 1.2));
      const welding = gf < .58;

      // Each spot shows a flickering blue-white arc flash and throws off orange embers.

      for (let k = 0; k < 3; k++) {
        const f = Math.floor(t * 20) + k * 31, on = (k === 0 ? welding : Math.sin(t * .37 + k * 2.1) > -.3) && hash(f) > .25;
        const L = LS + k * NS;
        _t.copy(SPOTS[k]).applyMatrix4(YM);
        if (on) { const b = (.7 + .5 * hash(f + 7)) * fy; pts.set(L, _t.x, _t.y, _t.z, 3 * b, 3.5 * b, 4.6 * b, 3, (6 + 4 * hash(f + 3)) * fp); } else pts.off(L);
        for (let j = 1; j < NS; j++) {
          const a = (t * 1.3 + j / (NS - 1) + k * .21) % 1, seed = Math.floor(t * 1.3 + j / (NS - 1) + k * .21) * 7 + j + k * 13;
          if (!on && a > .15) { pts.off(L + j); continue; }
          _u.set(hash(seed) - .5, hash(seed + 1) - .2, hash(seed + 2) - .5).multiplyScalar(18 * a);
          _t.copy(SPOTS[k]).add(_u).applyMatrix4(YM);
          const e = (1 - a) * 2.8 * fy;
          pts.set(L + j, _t.x, _t.y, _t.z, e, e * .5, e * .16, 1, 2.5 * fp);
        }
      }

      // The car, and its head and tail lights for far views.

      const s = carS(t);
      car.visible = s >= 0;
      if (s >= 0) {
        carAt(s);
        car.matrix.copy(_m);
        car.matrixWorldNeedsUpdate = true;
        _t.set(0, .4, 11.4).applyMatrix4(_m); pts.set(LC, _t.x, _t.y, _t.z, 2.4, 2.4, 2.2, 1.2, 1.6);
        _t.set(0, .4, -11.4).applyMatrix4(_m); pts.set(LC + 1, _t.x, _t.y, _t.z, 2.4, .3, .2, 1.2, 1.6);
      } else { pts.off(LC); pts.off(LC + 1); }

      // Airlock puff out of the yard cab's hatch every 23 s.

      const pa = (t % 23) / .9;
      for (let j = 0; j < 8; j++) {
        if (pa >= 1) { pts.off(LP + j); continue; }
        _u.copy(cd).addScaledVector(ca, Math.cos(j * 2.4) * .6).addScaledVector(cu, Math.sin(j * 2.4) * .6).multiplyScalar(2 + 10 * Math.sqrt(pa));
        _t.copy(HATCH).add(_u).applyMatrix4(YM);
        const f = (1 - pa) * (1 - pa) * 1.3;
        pts.set(LP + j, _t.x, _t.y, _t.z, f, f, f, 2 + 7 * pa, 0);
      }
      pts.done();
    },
  };
}
