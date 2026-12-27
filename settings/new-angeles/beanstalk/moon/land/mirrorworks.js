// The Mirrorworks: a solar furnace that melts Melange's dust into glass blocks. Rings of mirrors stand round a tower with
// a white-hot mouth. An avenue toward the tube shows the casting line and the racks. The place, its shape and its story
// are INVENTED.
//
// Points are measured from the site's center: x east, z south. The tube passes about 256 m to the west.

import { SITES } from '../layout.js';
import { figure, rover } from './arena.js';
import { effects, path, pose } from './docklands.js';
import { OCHRE } from './melange.js';

export const site = { ...SITES.mirrorworks, accent: 0xffb050 };

const TX = 40, MOUTH = 60, HOT = 0xffd9a0, GLASS = 0x86cdbb, GOLD = [1, .74, .42], AVENUE = .44;

export default async function build(K) {
  const { THREE, V, HUE, at, rnd, lerp, TAU, light, face } = K, [X, Z] = K.center, Y = at(X + TX, Z), step = THREE.MathUtils.smoothstep;
  const p = (x, z, h = 0) => new V(X + x, at(X + x, Z + z) + h, Z + z), near = K.near(1300), west = face(-1, 0);
  const mouth = new V(X + TX, Y + MOUTH, Z), q = (a, r, h) => new V(X + TX + Math.cos(a) * r, Y + h, Z + Math.sin(a) * r);

  // ---------- the tower ----------

  K.drum(X + TX, Y - 2, Z, 21, 18, 5, { seg: 24, color: HUE.block, kind: 2 }).drum(X + TX, Y + 3, Z, 18.4, 18.4, .7, { seg: 24, color: OCHRE });
  K.drum(X + TX, Y + 2, Z, 10, 6, 46, { seg: 20, color: HUE.crete, kind: 4 });
  K.ring(6, a => {
    K.beam(q(a, 17, 2), q(a, 7, 34), 1.6, 3, { color: HUE.crete, kind: 4 }).beam(q(a, 7, 34), q(a, 9.4, 50), 1.3, 2.2, { color: HUE.crete, kind: 4 });
    K.beam(q(a, 17.9, 2.6), q(a, 8, 34), .5, .8, { color: OCHRE });
  }, .52);
  for (const [h, r] of [[18, 10.6], [33, 9.2]]) { K.drum(X + TX, Y + h, Z, r, r, .8, { seg: 24, color: HUE.iron }).drum(X + TX, Y + h + .8, Z, r - 1.6, r - 1.6, 2.6, { seg: 20, color: HUE.crete, win: 1.6 }); K.ring(16, a => near.bar(q(a, r - .3, h + .8), q(a, r - .3, h + 2), .06, { color: HUE.hazard, px: .7, gone: 700 })); }

  // The mouth glows all the way round behind a cage of pipes, under a hood with cooling fins.

  K.drum(X + TX, Y + 48, Z, 7, 11, 4, { seg: 24, color: HUE.basalt, gloss: .5 }).drum(X + TX, Y + 52, Z, 11.4, 11.4, .8, { seg: 24, color: HUE.hazard, kind: 7 });
  K.drum(X + TX, Y + 52.8, Z, 7.4, 7.4, 13.6, { seg: 24, open: true, color: HOT, glow: 6 });
  K.ring(18, a => K.bar(q(a, 9.4, 52.6), q(a, 9.4, 66.6), .3, { color: 0x3a2c22, seg: 5 }));
  for (const h of [57, 62]) K.add(new THREE.TorusGeometry(9.5, .28, 5, 30).rotateX(Math.PI / 2), { color: 0x3a2c22, at: [X + TX, Y + h, Z] });
  K.drum(X + TX, Y + 66.4, Z, 11.6, 11.6, 1.4, { seg: 24, color: HUE.basalt }).drum(X + TX, Y + 67.8, Z, 10.6, 5, 4, { seg: 24, color: HUE.crete, kind: 4 });
  K.ring(8, a => K.beam(q(a, 6, 70), q(a, 13, 73.5), .4, 4.4, { color: HUE.chalk }));
  K.lattice(new V(X + TX, Y + 71, Z), new V(X + TX, Y + 86, Z), { w: 1.4, r: .12, color: HUE.chalk, px: 1.2 }); K.beacon(new V(X + TX, Y + 87, Z), HUE.ruby, { rate: .5, size: 2, px: 4 });
  K.pool(X + TX, Z, 150, .55, [1, .66, .34]); K.pool(X + TX - 16, Z, 60, .7, [1, .6, .28]);

  // Dust rides a covered belt from the heap up to the tower's collar.

  const dust = { color: HUE.soil, kind: 10, gloss: 0 }, heap = p(178, 62), lift = [p(170, 56, 5), new V(X + TX + 9, Y + 46, Z + 3)];
  K.add(new THREE.ConeGeometry(27, 15, 28, 3).translate(0, 6.5, 0), { ...dust, at: [heap.x, heap.y - .4, heap.z] }).add(new THREE.ConeGeometry(17, 9, 22, 2).translate(0, 4, 0), { ...dust, at: [heap.x + 22, heap.y - .4, heap.z + 20] });
  K.beam(...lift, 4.4, .8, { color: HUE.iron }); for (const e of [-1, 1]) K.beam(lift[0].clone().add(new V(e, 1.5, e * 2)), lift[1].clone().add(new V(e, 1.5, e * 2)), .3, 2.4, { color: OCHRE });
  for (const k of [.2, .42, .64, .84]) { const m = lift[0].clone().lerp(lift[1], k), g = at(m.x, m.z) - 1; for (const e of [-1, 1]) K.bar(new V(m.x - e * 2, g, m.z - e * m.y * .1 + e * g * .1 - e * 3), m.clone().add(new V(-e, -.4, -e * 1.6)), .5, { color: HUE.iron, seg: 6 }); K.beacon(m.clone().add(new V(0, 3.4, 0)), HUE.amber, { mode: 'steady', size: .9 }); }
  K.box(lift[0].x, lift[0].y - 6, lift[0].z, 11, 8.6, 9, { color: OCHRE, kind: 2 }); K.pool(heap.x - 20, heap.z, 60, .5, GOLD);

  // ---------- the avenue: casting line, annealing hall, racks ----------

  const LINE = [TX - 17, -78], belt = p(0, 0).y, by = belt + 2.2;
  K.box(X + (LINE[0] + LINE[1]) / 2, belt - .4, Z, LINE[0] - LINE[1], 2.2, 5.6, { color: HUE.basalt, kind: 2 });
  for (const e of [-1, 1]) K.box(X + (LINE[0] + LINE[1]) / 2, belt + 1.9, Z + e * 2.7, LINE[0] - LINE[1], .7, .4, { color: HUE.hazard, kind: 7 });
  for (let x = LINE[0] - 10; x > LINE[1] + 6; x -= 21) { for (const e of [-1, 1]) K.beam(new V(X + x, belt - .5, Z + e * 5), new V(X + x, belt + 9.4, Z + e * 4), .6, .9, { color: HUE.iron }); K.beam(new V(X + x, belt + 9.4, Z - 4.6), new V(X + x, belt + 9.4, Z + 4.6), .8, .9, { color: OCHRE }); K.box(X + x, belt + 8.6, Z, .8, .5, 5, { color: HUE.white, glow: 2.4 }); K.pool(X + x, Z, 34, .5, [1, .6, .3]); }

  // The pour: a spout from the tower's foot, with glass that runs down into the first mold.

  K.box(X + TX - 17, belt + 6.6, Z, 9, 5, 7, { color: HUE.basalt, kind: 2 }).box(X + TX - 21.8, belt + 7.4, Z, .5, 2.4, 3.6, { color: HOT, glow: 6 });
  const pour = K.part(S => S.bar(new V(0, -4.4, 0), new V(0, 0, 0), .5, { r1: .75, color: 0xffb45a, glow: 6, seg: 10, open: false })); pour.position.set(X + TX - 22.6, belt + 8, Z);

  // Blocks leave the mold white-hot and cool on the way.

  const n = 11, blocks = K.copies(S => S.box(0, 0, 0, 3.6, 2.8, 3.6, { color: 0xffffff, glow: 1.6 }), Array.from({ length: n }, () => new THREE.Matrix4()), { moving: true }), hue = new THREE.Color(), m4 = new THREE.Matrix4();
  const COOL = [[0, 0xfff0c8, 3], [.22, 0xffa53c, 2.2], [.55, 0xff4a14, 1.2], [1, 0x8a1c08, .5]].map(([k, c, s]) => [k, new THREE.Color(c).multiplyScalar(s)]);
  const cool = k => { const i = Math.max(1, COOL.findIndex(c => c[0] >= k)), a = COOL[i - 1], b = COOL[i]; return hue.copy(a[1]).lerp(b[1], (k - a[0]) / (b[0] - a[0])); };

  // The annealing hall: an arched roof on ribs, open toward the tube, with a warm floor.

  const HX = -103, HW = 17, HL = 52, hy = at(X + HX, Z);
  for (let i = 0; i <= 6; i++) { const x = X + HX + (i / 6 - .5) * HL; for (let j = 0; j < 10; j++) { const a = j / 10 * Math.PI, b = (j + 1) / 10 * Math.PI; K.beam(new V(x, hy - .6 + Math.sin(a) * 15, Z + Math.cos(a) * HW), new V(x, hy - .6 + Math.sin(b) * 15, Z + Math.cos(b) * HW), 1.1, .9, { color: OCHRE }); } }
  { const g = new THREE.CylinderGeometry(1, 1, HL - 1, 26, 1, true, 0, Math.PI).rotateZ(Math.PI / 2); g.scale(1, 14.2, HW - .7); const a = g.attributes.position; if (a.getY(8) < 0) g.scale(1, -1, 1); g.computeVertexNormals(); K.add(g, { color: HUE.crete, kind: 5, at: [X + HX, hy - .6, Z] }); }
  K.box(X + HX, hy - .3, Z, HL - 2, .7, HW * 2 - 3, { color: HUE.pad }); for (const e of [-1, 1]) K.box(X + HX, hy + 10.6, Z + e * 4, HL - 6, .3, .7, { color: HUE.white, glow: 2 });
  for (const e of [-1, 1]) for (let i = 0; i < 4; i++) { K.box(X + HX - 16 + i * 10.5, hy + .4, Z + e * 9.5, 8, 5, 5.4, { color: 0x5b5148, kind: 2 }); K.box(X + HX - 16 + i * 10.5, hy + 1.6, Z + e * 6.7, 5.6, 2.4, .4, { color: [0xff7a28, 0xff9a40, 0xe2501a, 0xff8a30][i], glow: 2.4 }); }
  K.pool(X + HX, Z, 40, .8, GOLD); K.pool(X + HX - 34, Z, 46, .8, GOLD);
  K.letters('MIRRORWORKS', { at: new V(X + HX - HL / 2 - 1.2, hy + 17.4, Z), yaw: west, size: 4.6, color: 0xffc070, mode: 'lit', glow: 2.2, align: 'center' });
  for (const e of [-1, 1]) K.bar(new V(X + HX - HL / 2 - .6, hy + 13, Z + e * 9), new V(X + HX - HL / 2 - .6, hy + 17.6, Z + e * 9), .25, { color: HUE.iron });

  // Racks of finished blocks by the tube, under a traveling crane.

  const RX = [-152, -172, -192], cells = [];
  for (const x of RX) {
    for (let z = -54; z <= 54; z += 9) for (const e of [-1.9, 1.9]) K.beam(p(x + e, z, -1), p(x + e, z).setY(belt + 12.6), .4, .5, { color: OCHRE });
    for (let l = 0; l < 3; l++) { for (const e of [-1.9, 1.9]) K.beam(new V(X + x + e, belt + .8 + l * 4, Z - 54.4), new V(X + x + e, belt + .8 + l * 4, Z + 54.4), .3, .5, { color: HUE.iron }); for (let i = 0; i < 12; i++) if (rnd() < .86 - l * .16) cells.push(m4.clone().makeTranslation(X + x, belt + 1.15 + l * 4, Z - 49.5 + i * 9)); }
  }
  K.copies(S => { S.box(0, 0, 0, 3.4, 2.9, 5.6, { color: GLASS, gloss: 1, glow: .16 }); S.box(0, .5, 0, 2, 1.9, 6, { color: 0xc8fff2, gloss: 1, glow: .3 }); }, cells);
  for (const z of [-46, 0, 46]) for (const x of [-162, -182]) { K.box(X + x, belt + 13.4, Z + z, 1.2, .5, 3.4, { color: HUE.white, glow: 4 }).beam(new V(X + x - 8, belt + 14, Z + z), new V(X + x + 8, belt + 14, Z + z), .4, .4, { color: HUE.iron }); K.pool(X + x, Z + z, 30, .62, [.8, 1, .92]); }
  for (const e of [-1, 1]) K.beam(new V(X - 146, belt + 17, Z + e * 58), new V(X - 200, belt + 17, Z + e * 58), 1, 1.4, { color: HUE.iron }).beam(p(-146, e * 58, -1), new V(X - 146, belt + 17, Z + e * 58), .9, .9, { color: HUE.iron }).beam(p(-200, e * 58, -1), new V(X - 200, belt + 17, Z + e * 58), .9, .9, { color: HUE.iron });
  const crane = K.part(S => { S.box(0, 0, 0, 2.2, 1.8, 116, { color: OCHRE, kind: 2 }); for (const e of [-1, 1]) S.box(0, .4, e * 57, 5, 1.6, 2.6, { color: HUE.basalt }); }), trolley = K.part(S => { S.box(0, 1.8, 0, 3.4, 1.4, 4, { color: HUE.basalt }).box(-1.9, .6, 0, .4, 1, 2, { color: HUE.white, glow: 4 }); }), hook = K.part(S => { S.bar(new V(0, 0, 0), new V(0, 9, 0), .12, { color: HUE.iron, seg: 4 }).box(0, -.5, 0, 3.6, .5, 3, { color: HUE.hazard }).box(0, -3.4, 0, 3.4, 2.9, 5.6, { color: GLASS, gloss: 1, glow: .5 }); });

  // ---------- the mirrors ----------

  const mirrors = [];
  for (const [i, r] of [84, 106, 129, 153, 178, 204, 231].entries()) {
    const m = Math.round(r * TAU / 20.5);
    for (let k = 0; k < m; k++) {
      const a = (k + (i % 2) * .5) / m * TAU, x = TX + Math.cos(a) * r, z = Math.sin(a) * r;
      if (Math.abs(Math.atan2(Math.sin(a - Math.PI), Math.cos(a - Math.PI))) < AVENUE && Math.abs(z) < 68 || Math.abs(a - .33) < .2 || Math.abs(z) < 70 && x < -138) continue;
      mirrors.push({ a, r, at: p(x, z, 6.6), aim: new V(), ph: rnd() });
    }
  }
  const M = mirrors.length, posts = mirrors.map(o => new THREE.Matrix4().makeTranslation(o.at.x, o.at.y, o.at.z));
  K.copies(S => { S.drum(0, -7.4, 0, .6, .34, 7.2, { seg: 8, color: HUE.iron }).drum(0, -7, 0, 1.6, 1.4, .9, { seg: 10, color: HUE.block }); }, posts, { dist: 1900 });
  mirrors.forEach(o => K.beacon(o.at.clone().setY(o.at.y - 3.4), 0xffb861, { mode: 'chase', rate: .16, phase: (1 - o.r / 250) * .9 + .03 * Math.sin(o.a * 3), size: .8, px: 1.6, far: .5 }));
  const quad = [], cant = [];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { const x0 = -5.6 + i * 3.8, y0 = -3.9 + j * 4, x1 = x0 + 3.6, y1 = y0 + 3.8; quad.push(x0, y0, .3, x1, y0, .3, x1, y1, .3, x0, y0, .3, x1, y1, .3, x0, y1, .3); for (let k = 0; k < 6; k++) cant.push((1 - i) * .006 + .003 * Math.sin(i * 9 + j * 5), (.5 - j) * .008, i + j * 3); }
  const face3 = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(quad, 3)).setAttribute('aCant', new THREE.Float32BufferAttribute(cant, 3)).setAttribute('aPh', new THREE.InstancedBufferAttribute(new Float32Array(mirrors.map(o => o.ph)), 1));

  // A mirror shows what stands in its line of sight: black sky, the ground, the key light and the mouth. Now and then
  // one catches the light and flashes.

  const glass = new THREE.InstancedMesh(face3, new THREE.ShaderMaterial({
    uniforms: { ...light, uMouth: { value: mouth } }, side: THREE.DoubleSide,
    vertexShader: 'attribute vec3 aCant; attribute float aPh; varying vec3 vW, vN; varying vec2 vI; void main() { vec4 w = instanceMatrix * vec4(position, 1.); vW = w.xyz; vN = mat3(instanceMatrix) * normalize(vec3(aCant.xy, 1.)); vI = vec2(aPh, aCant.z); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform vec3 uSun, uMouth, uKeyCol; uniform float uNight, uTime; varying vec3 vW, vN; varying vec2 vI;
      void main() {
        vec3 v = normalize(cameraPosition - vW), n = normalize(vN);
        if (dot(n, v) < 0.) { gl_FragColor = vec4(mix(vec3(.045, .042, .038), vec3(.05, .064, .09), uNight) * (.7 + .3 * vI.y / 5.), 1.); return; }
        vec3 r = reflect(-v, n), m = uMouth - vW; float ground = smoothstep(.01, -.03, r.y), dm = dot(r, normalize(m)), hot = 11. / length(m);
        vec3 col = mix(vec3(.012, .015, .024), uKeyCol * .2 * mix(.45, .3, uNight), ground) + vec3(.02, .03, .045) * (.4 + .6 * r.y);
        col += vec3(1., .72, .38) * (smoothstep(1. - hot * hot, 1. - hot * hot * .3, dm) * 5. + .5 * pow(max(dm, 0.), 24.));
        col += mix(vec3(1., .93, .8) * 9., vec3(.6, .8, 1.2) * 2.4, uNight) * smoothstep(.9965, .9992, dot(r, uSun));
        float f = fract(uTime * .06 + vI.x), k = smoothstep(0., .012, f) * smoothstep(.06, .025, f);
        col += mix(vec3(1., .92, .78), vec3(.75, .86, 1.), uNight) * k * (4. + 2. * fract(vI.y * .37 + uTime * .8));
        gl_FragColor = vec4(col, 1.);
      }`,
  }), M);
  glass.frustumCulled = false; glass.userData.noShadow = glass.userData.far = true; K.group.add(glass);
  const back = K.copies(S => {
    for (const x of [-3.8, 0, 3.8]) S.box(x, -3.9, -.05, .3, 7.8, .5, { color: HUE.chalk });
    for (const y of [-2.2, 2]) S.box(0, y, -.3, 11.6, .4, .5, { color: HUE.chalk });
    S.bar(new V(-4.6, 0, -.7), new V(4.6, 0, -.7), .34, { color: OCHRE, seg: 6 }).box(0, -.7, -1.4, 1.5, 1.5, 1.3, { color: HUE.basalt }).box(0, -.2, -2.1, .7, .5, .2, { color: 0xffb861, glow: 2.6 });
  }, posts, { moving: true, dist: 2600 });
  back.instanceMatrix = glass.instanceMatrix;

  // Each mirror's front halves the angle between the key light and the mouth. A slow wave rocks them.

  const key = light.uSun.value.clone(), nrm = new V(), rt = new V(), upv = new V(), UP = new V(0, 1, 0);
  mirrors.forEach(o => o.aim.copy(mouth).sub(o.at).normalize());
  function turn(t) {
    for (let i = 0; i < M; i++) {
      const o = mirrors[i], w = Math.sin(t * .42 - o.r * .035 + o.a) ** 3;
      nrm.copy(o.aim).add(key).normalize(); nrm.y += .2 * w; nrm.x += .16 * w * Math.sin(o.a); nrm.z -= .16 * w * Math.cos(o.a); nrm.y = Math.max(nrm.y, .1); nrm.normalize();
      if (nrm.y > .985) { nrm.x -= .18; nrm.normalize(); }
      rt.crossVectors(UP, nrm).normalize(); upv.crossVectors(nrm, rt); glass.setMatrixAt(i, m4.makeBasis(rt, upv, nrm).setPosition(o.at));
    }
    glass.instanceMatrix.needsUpdate = true;
  }

  // ---------- yard ----------

  const quarters = p(-118, -46); K.tube([[X - 118, Z - 46], [X - 100, Z - 58], [X - 78, Z - 52]], 2.6, { windows: true, bandColor: HUE.amber }); K.dome(quarters.x, quarters.z, 8, { type: 'hex', h: .6, color: HUE.patch, poor: true, win: .8, ring: 1.4, ringColor: HUE.amber }); K.lock(X - 78, Z - 52, face(1, 0), { s: .7 }); K.pool(quarters.x, quarters.z, 26, .6, GOLD);
  for (let i = 0; i < 7; i++) { const c = p(-124 + (i % 4) * 5.4, 40 + Math.floor(i / 4) * 7); near.box(c.x, c.y - .2, c.z, 4.6, 2.6 + (i % 2), 5.6, { color: [OCHRE, 0x8d8778, 0x9a5a2c][i % 3], kind: 2, yaw: .06 * (i % 3) }); }
  for (const [x, z, f, arms, c] of [[8, 7, .4, 1, 0xd08a30], [-24, -7, 3.3, 0, 0xe8e4d8], [-60, 7.5, .1, 0, 0xd08a30], [-136, 8, 1.6, 1, 0xe8e4d8], [-141, -12, 1.9, 0, 0xd08a30], [-162, 20, 1.2, 0, 0xe8e4d8], [-163, 23, 4, 1, 0xd08a30], [-204, -30, 1.6, 0, 0xe8e4d8], [-110, -36, 2, 0, 0xe8e4d8]]) { const c0 = p(x, z); figure(near, K, c0.x, c0.y, c0.z, f, { s: 1.15, color: c, trim: HUE.amber, arms }); }
  const haul = path(K, [[-208, -76], [-208, 76], [-188, 88], [-140, 78], [-132, 30], [-133, -30], [-140, -74], [-186, -88]].map(([x, z]) => p(x, z)), { n: 200, bend: .4 }), cars = K.copies(S => rover(S, K, 0, 0, 0, 0, { s: 1.35, color: OCHRE, load: GLASS }), [new THREE.Matrix4(), new THREE.Matrix4()], { moving: true });
  const fx = effects(K, { cones: 2, discs: 4, dots: 0 }), o = {};

  // Soft halos round the mouth and the pour.

  const halo = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([...mouth, X + TX - 23, belt + 6, Z], 3)).setAttribute('aS', new THREE.Float32BufferAttribute([92, 30], 1)), new THREE.ShaderMaterial({
    uniforms: { uTall: light.uTall, uTime: light.uTime }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute float aS; uniform float uTall; void main() { vec4 mv = viewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = min(aS * uTall * projectionMatrix[1][1] * .5 / max(-mv.z, 1.), 900.); }',
    fragmentShader: 'uniform float uTime; void main() { float a = max(1. - 2. * length(gl_PointCoord - .5), 0.); gl_FragColor = vec4(vec3(1., .6, .26) * (a * a * a * .5 + a * a * .06) * (.92 + .08 * sin(uTime * 7.) * sin(uTime * 3.1)), 1.); }',
  }));
  halo.userData.noShadow = halo.userData.far = true; halo.frustumCulled = false; K.group.add(halo);

  // ---------- the card ----------

  K.place({
    name: 'Mirrorworks', kicker: 'Solar glass furnace', district: site.district, at: new V(X + TX, Y + 92, Z), look: new V(X - 20, Y + 22, Z), pri: 2, view: { dist: 470, az: -58, pol: 68 },
    text: [
      `The Mirrorworks melts lunar dust into glass. ${Math.round(M / 10) * 10} mirrors follow the sun and throw its light into the mouth of the tower, where dust from the Melange fields next door turns to liquid. It pours out at the foot, sets in square molds and cools for three days in the long hall. When the sun is down, the furnace runs on current from Blue Sun and the mirrors rehearse.`,
      'Builders all over Heinlein buy the pale green blocks for windows, floors and airlock steps. The seconds, with bubbles in them, go cheap to the Docklands, where people set lamps behind them. Everyone on the crew carries a dark visor clip, and new hands learn on the first morning why nobody walks between a mirror and the tower.',
    ],
  });
  turn(0);

  return { update(t, dt, cam, d = 0) {
    key.lerp(light.uSun.value, Math.min(1, (dt || .016) * 1.5)); if (d < 3200) turn(t);
    const live = d < 2400; for (const m of [cars, crane, trolley, hook, pour, blocks]) m.visible = live; fx.show(live); if (!live) return;
    for (let i = 0; i < n; i++) { const k = ((i + t * .11) / n) % 1; blocks.setMatrixAt(i, m4.makeTranslation(X + lerp(LINE[0] - 6, LINE[1] - 8, k), by, Z)); blocks.setColorAt(i, cool(k)); }
    blocks.instanceMatrix.needsUpdate = blocks.instanceColor.needsUpdate = true;
    const beat = (t * .11) % 1; pour.scale.set(1 + .12 * Math.sin(t * 9), 1, 1 + .12 * Math.cos(t * 8)); pour.visible = beat < .72;
    const cx = X - 172 + 20 * Math.sin(t * .11), cz = Z + 48 * Math.sin(t * .073 + 1); crane.position.set(cx, belt + 18.2, Z); trolley.position.set(cx, belt + 18, cz); hook.position.set(cx, belt + 17.4 - 1.6 * Math.sin(t * .21), cz);
    for (const i of [0, 1]) { haul.get(t / 95 + i * .5, o); pose(cars, i, o, { s: 1, pitch: -Math.atan(o.slope) }); const s = Math.sin(o.yaw), c = Math.cos(o.yaw); fx.cone(i, o.x + s * 4.6, o.y + 2.2, o.z + c * 4.6, s, -.08, c, 22, 3.6, .5, .44, .32); fx.disc(i, o.x + s * 16, o.z + c * 16, 9, .5, .44, .32); }
    cars.instanceMatrix.needsUpdate = true;
    const heat = .9 + .1 * Math.sin(t * 7) * Math.sin(t * 3.1); fx.disc(2, X + TX - 23, Z, 15, 1.1 * heat, .55 * heat, .18 * heat, 0, belt + 1.9); fx.disc(3, X + HX - 30, Z, 17, .5, .3, .13);
    fx.flush();
  } };
}
