// The Vista Hotel round the trunk near Station Down, and Freefall under the deck's rim. Names and the card facts
// come from Shadow of the Beanstalk. Every shape, sub-name and feature here is invented.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const VISTA = 'The largest mid-range hotel, close to Down, with views of Earth.';
const FREEFALL = 'A zero-G restaurant behind a huge glass wall that looks down on Earth.';

// A 5 by 7 pixel font for the signs.

const FONT = {
  V: ['X...X', 'X...X', 'X...X', 'X...X', 'X...X', '.X.X.', '..X..'],
  I: ['XXX', '.X.', '.X.', '.X.', '.X.', '.X.', 'XXX'],
  S: ['.XXXX', 'X....', 'X....', '.XXX.', '....X', '....X', 'XXXX.'],
  T: ['XXXXX', '..X..', '..X..', '..X..', '..X..', '..X..', '..X..'],
  A: ['.XXX.', 'X...X', 'X...X', 'XXXXX', 'X...X', 'X...X', 'X...X'],
  H: ['X...X', 'X...X', 'X...X', 'XXXXX', 'X...X', 'X...X', 'X...X'],
  O: ['.XXX.', 'X...X', 'X...X', 'X...X', 'X...X', 'X...X', '.XXX.'],
  E: ['XXXXX', 'X....', 'X....', 'XXXX.', 'X....', 'X....', 'XXXXX'],
  L: ['X....', 'X....', 'X....', 'X....', 'X....', 'X....', 'XXXXX'],
};

export function hotels(M, P, K) {
  const { TAU, D, rand, arc, fin, box, rod, beads, cyl, ball, radial, polar, slot, at, floors } = K;

  // Letters on a board that faces away from the tether at angle a, read from outside. p is the pixel size.

  function letters(m, text, a, r, top, p, key) {
    const cols = [...text].reduce((n, c) => n + FONT[c][0].length + 1, -1);
    let c0 = 0;
    for (const ch of text) {
      FONT[ch].forEach((row, j) => [...row].forEach((on, i) => {
        if (on === 'X') box(m, .8, p, p, ...slot(a, r, (cols / 2 - c0 - i - .5) * p, top - (j + .5) * p), key, -a);
      }));
      c0 += FONT[ch][0].length + 1;
    }
  }

  // Vertex colors for own meshes, so one material lights several parts.

  const colored = (g, c) => {
    g = g.index ? g.toNonIndexed() : g;
    g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count * 3 }, (_, i) => c[i % 3]), 3));
    return g;
  };

  // Lounge glass seen from outside: a warm room behind dark panes, with lamps, tables and guests. One tile covers
  // 32 m.

  function loungeTex() {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#2a1a12'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 24; i++) {
      const x = rand() * 256, y = rand() * 256, cool = i < 4, r = cool ? 10 + rand() * 8 : 26 + rand() * 30;
      const grd = g.createRadialGradient(x, y, 0, x, y, r);
      grd.addColorStop(0, cool ? 'rgba(150,215,255,.45)' : 'rgba(255,190,125,.42)');
      grd.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grd;
      for (const [dx, dy] of [[0, 0], [256, 0], [-256, 0], [0, 256], [0, -256]]) g.fillRect(x + dx - r, y + dy - r, 2 * r, 2 * r);
    }
    for (let i = 0; i < 46; i++) {
      const x = rand() * 252 | 0, y = rand() * 252 | 0;
      g.fillStyle = 'rgba(12,8,6,.75)'; g.fillRect(x, y, 5 + rand() * 7 | 0, 3);
      g.fillStyle = 'rgba(255,228,185,.95)'; g.fillRect(x + 2, y - 2, 2, 2);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1 / 32, 1 / 32);
    t.anisotropy = 8;
    return t;
  }

  // A slab between heights y0 and y1 on the ray at angle a, its plan given as [r, t] points.

  function prism(m, pts, y0, y1, a, key) {
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([r, t]) => new THREE.Vector2(r, -t))), { depth: y1 - y0, bevelEnabled: false });
    m.put(key, K.tri(g.rotateX(-Math.PI / 2).translate(0, y0, 0).rotateY(-a), key));
  }

  // ---------- the Vista Hotel ----------
  // A plated drum hugs the trunk. Twelve room wings fan out from it like petals, each in three decks whose
  // pointed prows step back toward the trunk. Under each wing the Earthview lounges, glass on all sides, step
  // down toward Earth, and a rider sees them first on arrival. Lit masts on the drum's roof hold the wing tips on
  // stays strung with lamps. Lift lobbies sit at the shaft feet, and coral VISTA HOTEL signs span three gaps
  // between wings.

  const vm = M('Vista Hotel', 0xff7a5c), lounge = [], sink = { put: (k, g) => lounge.push(g) };
  vm.tips = [];

  // A wing's plan: 30 m wide at the drum, narrowing outward to a prow with its tip at r = tip. side(r) is the
  // half width along the straight part.

  const side = (r, inset = 0) => 15 - 3 * (r - 148) / 74 - inset;
  const petal = (tip, inset = 0, r0 = 148) => {
    const h = side(tip - 19, inset);
    return [[r0, -side(r0, inset)], [tip - 19, -h], [tip - 5, -h * .55], [tip, 0], [tip - 5, h * .55], [tip - 19, h], [r0, side(r0, inset)]];
  };

  // The drum, with pilasters and downlights between the wings. Its roof buries the trunk's white ring at y -740.

  arc(vm, 89, 152, -828, -736, 0, TAU, 'band', 'keel');
  for (let k = 0; k < 12; k++) {
    const a = k * 30 * D;
    radial(vm, a, 151.4, 153.6, -782, 3, 92, 'keel');
    box(vm, 1.2, 1.2, 1.2, ...polar(k * 30, 140, -828.4), 'lamp', -a);
  }

  // Lift lobbies enclose the shaft feet, so a car at its lowest stop waits inside. Sky bars sit between them,
  // clear of the trunk's ribs.

  for (let k = 0; k < 6; k++) {
    const a = k * 60 * D, b = a + 30 * D;
    box(vm, 23, 16, 20, ...slot(a, 100.5, 0, -729), 'band', -a);
    box(vm, .8, .8, 12, ...slot(a, 112.2, 0, -724), 'warm', -a);
    box(vm, 26, 8, 16, ...slot(b, 132, 0, -732.5), 'band', -b);
    box(vm, .8, .8, 12, ...slot(b, 145.2, 0, -729.4), 'warm', -b);
  }

  for (let k = 0; k < 12; k++) {
    const deg = 15 + k * 30, a = deg * D;

    // Three decks of rooms, each 0.3 m inside the one below, so their sides never meet in one plane. Each prow
    // is lit on its edge in the hotel's coral, and pilasters run up the straight sides.

    for (const [tip, y0, y1, inset] of [[241, -812, -770, 0], [216, -770.5, -758, .3], [192, -758.5, -746, .6]]) {
      prism(vm, petal(tip, inset), y0, y1, a, 'hull');
      box(vm, .8, y1 - y0 - 2, .8, ...polar(deg, tip + .25, (y0 + y1) / 2), 'dim', -a);
      for (const r of [166, 196, 218]) if (r < tip - 19) for (const s of [-1, 1]) {
        rod(vm, slot(a, r, s * (side(r, inset) + .3), y0 - .5), slot(a, r, s * (side(r, inset) + .3), y1 + 1), .6, 'keel');
      }
    }

    // A warm strip runs round the foot of each upper deck.

    for (const [tip, y, inset] of [[216, -769.6, .3], [192, -757.6, .6]]) {
      const pts = petal(tip, inset).map(([r, t]) => [r + (t ? 0 : .5), t + Math.sign(t) * .5]);
      for (let i = 0; i < pts.length - 1; i++) rod(vm, slot(a, pts[i][0], pts[i][1], y), slot(a, pts[i + 1][0], pts[i + 1][1], y), .35, 'warm');
    }

    // Floor ledges every 8 m along the lowest deck's sides.

    for (const s of [-1, 1]) for (let y = -804; y < -772; y += 8) rod(vm, slot(a, 152, s * (side(152) + .3), y), slot(a, 222, s * (side(222) + .3), y), .3, 'keel');

    // The Earthview lounges: two glass decks under the wing, the lower one under its outer half.

    prism(sink, petal(239.5, 1.2), -818, -811.5, a, 'glass');
    prism(sink, petal(237, 3, 182), -824, -817.5, a, 'glass');

    // Mullions under and round the lounge glass.

    for (let r = 158; r < 182; r += 8) rod(vm, slot(a, r, -side(r, 1.2) - .2, -818.2), slot(a, r, side(r, 1.2) + .2, -818.2), .35, 'keel');
    for (let r = 188; r < 218; r += 8) rod(vm, slot(a, r, -side(r, 3) - .2, -824.2), slot(a, r, side(r, 3) + .2, -824.2), .35, 'keel');
    rod(vm, slot(a, 152, 0, -818.2), slot(a, 182, 0, -818.2), .35, 'keel');
    rod(vm, slot(a, 182, 0, -824.2), slot(a, 235, 0, -824.2), .35, 'keel');
    for (const s of [-1, 1]) for (let r = 156; r < 220; r += 6) {
      rod(vm, slot(a, r, s * (side(r, 1.2) + .2), -818), slot(a, r, s * (side(r, 1.2) + .2), -812), .25, 'keel');
      if (r > 184) rod(vm, slot(a, r, s * (side(r, 3) + .2), -824), slot(a, r, s * (side(r, 3) + .2), -818), .25, 'keel');
    }

    // A lit mast on the drum's roof holds the wing tip on two stays strung with lamps.

    box(vm, 4, 34, 4, ...polar(deg, 144, -720), 'keel', -a);
    box(vm, .6, 28, 1.4, ...polar(deg, 146.2, -720), 'warm', -a);
    vm.tips.push([...polar(deg, 144, -701.4), 1.1]);
    for (const s of [-1, 1]) {
      const p = slot(a, 144, 0, -704), q = slot(a, 232, s * 6, -769);
      rod(vm, p, q, .8, 'keel');
      beads(vm, [p[0], p[1] + 1.2, p[2]], [q[0], q[1] + 1.2, q[2]], 12, 1.4, 'warm');
      box(vm, 2, 2, 2, q[0], q[1] - .2, q[2], 'keel', -a);
    }
  }

  const loungeMat = new THREE.MeshBasicMaterial({ map: loungeTex(), color: new THREE.Color(1.35, 1.35, 1.35) });
  vm.group.add(new THREE.Mesh(mergeGeometries(lounge), loungeMat));
  vm.own = [loungeMat];

  // Sign boards span the gaps between wings at 0, 120 and 240 degrees, their ends set into the wings' sides.

  for (const deg of [0, 120, 240]) {
    const a = deg * D;
    box(vm, 1.6, 34, 94, ...polar(deg, 214, -791), 'keel', -a);
    for (const y of [-774.6, -807.4]) box(vm, .6, .6, 90, ...polar(deg, 215, y), 'warm', -a);
    letters(vm, 'VISTA', a, 215.1, -776.8, 2.6, 'neon');
    letters(vm, 'HOTEL', a, 215.1, -797.4, 1.3, 'lamp');
  }
  P('Vista Hotel', vm, polar(120, 214, -768), VISTA, 1, '', 'Underside');

  // ---------- Freefall ----------
  // A pendant lamp under the rim, hung from girder 22.5 on a neck and four lit stays. A stepped shade holds the
  // kitchen and bar. Below it a glass bowl 112 m across, the huge glass wall, looks down on Earth. Inside, tables
  // drift round a lit spiral in zero G.

  const FA = 22.5, FR = 498, a = FA * D, EQ = -124, RG = 56;
  const fm = M('Freefall', 0xffb070);
  at(fm, a, 0, FR);

  // The shade, in three steps ribbed like pleats, with lamps under its rim.

  for (const [r, y0, y1, key] of [[34, -107, -100.5, 'keel'], [47, -115, -106.5, 'band'], [58, EQ, -114.5, 'keel']]) {
    arc(fm, 0, r, y0, y1, 0, TAU, key, 'keel');
    for (let k = 0; k < 24; k++) radial(fm, (k * 15 + 7.5) * D, r - .3, r + .9, (y0 + y1) / 2, .8, y1 - y0 + .6, 'keel');
  }
  floors(fm, 6, 44, EQ, -106.5, 0, TAU, 8);
  for (let k = 0; k < 30; k++) box(fm, 1, 1, 1, 56.9 * Math.cos(k * TAU / 30), EQ - .3, 56.9 * Math.sin(k * TAU / 30), 'lamp');
  fm.tips = [0, 1, 2, 3].map(k => [59.2 * Math.cos(k * TAU / 4 + .4), -119, 59.2 * Math.sin(k * TAU / 4 + .4), 1.2]);

  // The bowl's frame: meridians, three parallels and a ring round its lowest pane.

  const sp = (th, ph, r = RG + .45) => [r * Math.sin(th) * Math.cos(ph), EQ - r * Math.cos(th), r * Math.sin(th) * Math.sin(ph)];
  for (let k = 0; k < 16; k++) for (let i = 0; i < 8; i++) {
    const ph = k * TAU / 16, th = (90 - 75 * i / 8) * D, th2 = (90 - 75 * (i + 1) / 8) * D;
    rod(fm, sp(th, ph), sp(th2, ph), .35, 'keel');
  }
  for (const th of [62, 36, 15]) for (let k = 0; k < 32; k++) rod(fm, sp(th * D, k * TAU / 32), sp(th * D, (k + 1) * TAU / 32), .35, 'keel');

  // The spine hangs from the shade to a lamp orb.

  cyl(fm, 1.6, 1.6, -164.5, EQ + .5, 'keel');
  ball(fm, 2.8, 0, -166.3, 0, 'lamp');

  // The glass: nearly clear, brighter where it turns away from the eye.

  const glassMat = new THREE.ShaderMaterial({
    uniforms: { tint: { value: new THREE.Color(.5, .78, 1) } },
    vertexShader: `
      #include <clipping_planes_pars_vertex>
      varying vec3 vN; varying vec3 vV;
      void main() {
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.);
        vN = normalize(normalMatrix * normal); vV = -mvPosition.xyz;
        gl_Position = projectionMatrix * mvPosition;
        #include <clipping_planes_vertex>
      }`,
    fragmentShader: `
      #include <clipping_planes_pars_fragment>
      uniform vec3 tint; varying vec3 vN; varying vec3 vV;
      void main() {
        #include <clipping_planes_fragment>
        float f = pow(max(1. - abs(dot(normalize(vN), normalize(vV))), 0.), 4.);
        gl_FragColor = vec4(tint * (.015 + .55 * f), 1.);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, clipping: true,
  });
  const glass = new THREE.Mesh(new THREE.SphereGeometry(RG, 64, 24, 0, TAU, Math.PI / 2, Math.PI / 2).translate(0, EQ, 0), glassMat);

  // The spiral: two lit strands that taper from the shade to the orb, and turn.

  const helix = ph => new THREE.TubeGeometry(Object.assign(new THREE.Curve(), {
    getPoint(u, v = new THREE.Vector3()) { const r = 6.5 - 4.3 * u, b = ph + u * 4.5 * TAU; return v.set(r * Math.cos(b), EQ - .3 - 40 * u, r * Math.sin(b)); },
  }), 280, .4, 6, false);
  const spiralMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  const spiral = new THREE.Mesh(mergeGeometries([colored(helix(0), [3, 2.2, 1.4]), colored(helix(Math.PI), [1.2, 2.2, 2.8])]), spiralMat);

  // Tables float in a slow vortex round the spiral, each with a lamp and four diners. All turn together, so
  // they never meet, and each bobs and tilts on its own.

  const set = [colored(new THREE.CylinderGeometry(2.2, 2.2, .3, 14), [1.1, .72, .42]), colored(new THREE.SphereGeometry(.55, 8, 6).translate(0, .75, 0), [2.6, 1.8, 1])];
  for (let k = 0; k < 4; k++) {
    const b = k * TAU / 4 + .4;
    set.push(colored(new THREE.CapsuleGeometry(.32, .9, 2, 6).rotateZ(k % 2 ? .5 : -.5).translate(2.9 * Math.cos(b), .4, 2.9 * Math.sin(b)), [.3, .34, .42]));
  }
  const N = 54, tableMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  const tables = new THREE.InstancedMesh(mergeGeometries(set), tableMat, N);
  const sets = Array.from({ length: N }, (_, i) => {
    const y = -129 - 41 * i / (N - 1), R = Math.sqrt(RG * RG - (y - EQ) ** 2) - 7;
    return { y, rho: 11 + (R - 11) * (.35 + .65 * rand()), th: i * 2.4, ph: rand() * TAU };
  });
  for (const o of [tables, spiral, glass]) { o.frustumCulled = false; o.userData.noTile = true; fm.group.add(o); }
  fm.own = [glassMat, spiralMat, tableMat];
  const o = new THREE.Object3D();
  fm.tick = t => {
    sets.forEach((s, i) => {
      const th = s.th + t * .05;
      o.position.set(s.rho * Math.cos(th), s.y + .9 * Math.sin(t * .4 + s.ph), s.rho * Math.sin(th));
      o.rotation.set(.3 * Math.sin(t * .13 + s.ph), s.ph + t * .1, .3 * Math.cos(t * .11 + s.ph));
      o.updateMatrix();
      tables.setMatrixAt(i, o.matrix);
    });
    tables.instanceMatrix.needsUpdate = true;
    spiral.rotation.y = t * .25;
  };
  fm.tick(0);

  // The hanger, in the frame: a neck through girder 22.5 into the deck, and four stays strung with lamps out to
  // the galleries on either side.

  const [x, , z] = polar(FA, FR, 0);
  cyl(K.frame, 10, 10, -101, -29, 'keel', x, z);
  for (const y of [-96, -88]) cyl(K.frame, 11.2, 11.2, y, y + 2, 'keel', x, z);
  for (const [r, y] of [[448, -53.5], [532, -47.5]]) for (const s of [-1, 1]) {
    const p = slot(a, FR + (r < FR ? -20 : 20), s * 20, -101), q = slot(a, r, s * 22, y);
    rod(K.frame, p, q, 1.2, 'keel');
    beads(K.frame, [p[0], p[1] + 1.5, p[2]], [q[0], q[1] + 1.5, q[2]], 9, 1.2, 'warm');
    box(K.frame, 4, 2, 4, ...slot(a, r, s * 22, y - .5), 'keel', -a);
  }
  P('Freefall', fm, [0, -145, 0], FREEFALL, 2, '', 'Underside');
}
