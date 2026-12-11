// Port McNair's ten counter-missile banks, each with thirty Star Sparrow interceptors (SotB). The turret, its
// sweep, the status lamp and the cell-light test are INVENTED. So are the sites: ten points spread over the whole
// rock by farthest-point sampling, each at least 300 m clear of every other district's site (PLAN §3.1) and off the
// equator's escape-pod band. The first faces the home view and carries the card.
//
// Static plinths go into the district's kit, lit by each bank's own lamp. The turning heads are one instanced mesh,
// and their thirty cells a second one that shares the heads' instance matrices, so a test lights cells with no
// per-cell matrix work.
//
//   banks(ctx, glow, first, kit, material) -> { sites, card, update(t, cam) }
//   glow points first .. first + 9 are the status lamps. kit is mcnair/kit.js, material craft.js's craftMaterial.

import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SUN } from '../../space.js';

export const SITES = [
  [97, 120.4], [82.3, 298.9], [142.5, 19.8], [54.3, 36.9], [67.7, 207.1],
  [145.6, 191.6], [24.7, 271.9], [39.5, 138.8], [107.6, 248.7], [102.7, 65.7],
];

// A test every TEST seconds, at the next bank in turn, starting with the card's bank. Cells light one by one. A
// camera within NEAR meters of the card's bank starts a test there too, at most every AGAIN seconds.

const TEST = 150, STEP = .3, HOLD = 1.6, MAST = 11.7, LAMP = 26, NEAR = 900, AGAIN = 40;

export function banks(ctx, glow, first, kit, material) {
  const { THREE, parts } = ctx, n = SITES.length, rng = ctx.rng;
  const { box, cyl, arc, rod, TAU } = parts;

  // ---------- plinths: seated on the rock along its normal, each lit by a lamp on its mast ----------

  const seat = new THREE.Object3D(), dark = [];
  const bases = SITES.map(([θ, φ]) => {
    ctx.seat(seat, θ, φ, { up: 'normal', sink: 2, yaw: rng() * TAU });
    const M = seat.matrix.clone(), m = kit.at(M);
    cyl(m, 19, 17, -14, 4.5, 'plain');
    for (let k = 0; k < 8; k++) box(m, 3, 7, 6, 16.4 * Math.cos(k * TAU / 8), 1, 16.4 * Math.sin(k * TAU / 8), 'dark', -k * TAU / 8);
    arc(m, 17.2, 18, -2, -.6, 0, TAU, 'hazard', 'hazard');
    cyl(m, 12.4, 12, 4.5, 6, 'dark');
    rod(m, [MAST, 4, -MAST], [MAST, LAMP - 2.4, -MAST], .5, 'dark');
    box(m, 2.2, 1.2, 2.2, MAST, LAMP - 2.4, -MAST, 'dark');
    kit.lamp({ p: new THREE.Vector3(MAST, 21, -MAST).applyMatrix4(M), color: [1, .8, .56], power: .9, range: 160 });

    // Banks out of the sun take a share of their lamp on the turning head.

    const up = new THREE.Vector3().setFromMatrixColumn(M, 1);
    dark.push(1 - THREE.MathUtils.smoothstep(up.dot(SUN), -.05, .3));
    return { matrix: M };
  });

  // ---------- heads: turntable, armored turret and the tilted thirty-cell box ----------

  const part = (g, c) => {
    g = g.index ? g.toNonIndexed() : g;
    g.deleteAttribute('uv');
    const a = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < a.length; i += 3) a.set(c, i);
    g.setAttribute('color', new THREE.Float32BufferAttribute(a, 3));
    return g;
  };
  const tilt = new THREE.Matrix4().makeRotationZ(.62).setPosition(2, 18, 0);
  const ARMOR = [.46, .48, .51], DARK = [.2, .22, .25], FACE = [.13, .14, .15], BAND = [.78, .6, .1];
  const headGeo = merge([
    part(new THREE.CylinderGeometry(9.5, 10.5, 3, 20).translate(0, 7.5, 0), DARK),
    part(new THREE.BoxGeometry(18, 9, 20).translate(0, 13.5, 0), ARMOR),
    part(new THREE.BoxGeometry(18.4, 1.2, 20.4).translate(0, 10.4, 0), BAND),
    ...[-1, 1].map(s => part(new THREE.BoxGeometry(21, 6.5, 1.4).translate(-1, 13, s * 10.9), DARK)),
    part(new THREE.BoxGeometry(9, 13, 15.4).applyMatrix4(tilt), ARMOR),
    part(new THREE.BoxGeometry(.4, 12.4, 14.8).translate(4.7, 0, 0).applyMatrix4(tilt), FACE),
    part(new THREE.BoxGeometry(9.6, 1.2, 16).translate(0, 7, 0).applyMatrix4(tilt), DARK),
    part(new THREE.CylinderGeometry(.6, .6, 8, 6).translate(-7, 21.5, 4), DARK),
    part(new THREE.SphereGeometry(1.8, 10, 6).translate(-7, 26, 4), [.75, .77, .8]),
  ]);

  // Cells: 6 across, 5 down, 0.15 m proud of the face plate. aCell numbers them from 0, row by row.

  const cells = [];
  for (let r = 0; r < 5; r++) for (let c = 0; c < 6; c++) {
    const g = new THREE.BoxGeometry(.3, 1.9, 1.9).translate(5.2, 4.8 - r * 2.4, -6 + c * 2.4).applyMatrix4(tilt).toNonIndexed();
    g.deleteAttribute('uv'); g.deleteAttribute('normal');
    g.setAttribute('aCell', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(r * 6 + c), 1));
    cells.push(g);
  }
  const cellGeo = merge(cells);

  function merge(list) {
    const g = mergeGeometries(list);
    g.computeBoundingSphere();
    return g;
  }

  const heads = new THREE.InstancedMesh(headGeo, material, n);
  heads.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
  dark.forEach((k, i) => heads.setColorAt(i, new THREE.Color(.1 + .32 * k, .1 + .33 * k, .1 + .36 * k)));
  const test = new THREE.InstancedBufferAttribute(new Float32Array(n), 1).setUsage(THREE.DynamicDrawUsage);
  cellGeo.setAttribute('aTest', test);
  const cellMat = new THREE.ShaderMaterial({
    vertexShader: /* glsl */`
      attribute float aCell, aTest;
      varying vec3 vCol;
      void main() {
        vec4 p = vec4(position, 1.);
        #ifdef USE_INSTANCING
          p = instanceMatrix * p;
        #endif
        gl_Position = projectionMatrix * modelViewMatrix * p;
        vCol = aCell + .5 < aTest ? vec3(1.1, 1.2, 1.35) : vec3(.07, .075, .085);
      }`,
    fragmentShader: /* glsl */`varying vec3 vCol; void main() { gl_FragColor = vec4(vCol, 1.); }`,
  });
  const lit = new THREE.InstancedMesh(cellGeo, cellMat, n);
  lit.instanceMatrix = heads.instanceMatrix;
  for (const o of [heads, lit]) { o.frustumCulled = false; o.userData.moves = true; ctx.group.add(o); }

  // Sweep: each head turns slowly back and forth round its plinth's axis, at its own pace.

  const sweep = SITES.map(() => ({ base: rng() * TAU, amp: .7 + rng() * .5, period: 48 + rng() * 34, phase: rng() * TAU }));
  const _m = new THREE.Matrix4(), _r = new THREE.Matrix4(), lamps = bases.map(b => new THREE.Vector3(MAST, LAMP, -MAST).applyMatrix4(b.matrix));

  // The test runs on one bank: thirty cells one by one, a hold, then dark. Its status lamp blinks meanwhile.

  const run = { k: 0, t0: 4, card: 4, slot: 0 }, DUR = 30 * STEP + HOLD;
  let card = null;

  function update(t, cam) {
    for (let i = 0; i < n; i++) {
      const s = sweep[i], yaw = s.base + s.amp * Math.sin(t * TAU / s.period + s.phase);
      heads.setMatrixAt(i, _m.multiplyMatrices(bases[i].matrix, _r.makeRotationY(yaw)));
    }
    heads.instanceMatrix.needsUpdate = true;

    const slot = Math.floor(t / TEST);
    if (t - run.t0 > DUR) {
      if (cam && t - run.card > AGAIN && cam.position.distanceTo(card) < NEAR) { run.k = 0; run.t0 = run.card = t; }
      else if (slot > run.slot) { run.k = slot % n; run.t0 = t; run.slot = slot; }
    }
    const u = t - run.t0, cells = u >= 0 && u < DUR ? Math.min(30, Math.floor(u / STEP) + 1) : 0;
    test.array.fill(0);
    test.array[run.k] = cells;
    test.needsUpdate = true;
    for (let i = 0; i < n; i++) {
      const on = i === run.k && cells > 0 ? (Math.sin(t * 9) > 0 ? 3.2 : .4) : 2.2 + .25 * Math.sin(t * 1.3 + i);
      glow.set(first + i, lamps[i], on, on * .55, on * .12, 3.2, 3.8);
    }
  }

  const [θ, φ] = SITES[0];
  card = new THREE.Vector3(0, 16, 0).applyMatrix4(bases[0].matrix);
  return { sites: SITES, bases, card: { θ, φ, at: card }, update };
}
