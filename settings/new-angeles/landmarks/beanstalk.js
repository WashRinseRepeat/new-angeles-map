// The Beanstalk landmark. The Root megastructure, the plaza around it, the tether and its climbers.
// Local origin is the Root at ground level. Directions use angle a with (x, z) = (cos a, sin a).
// The city lies west (a = PI) and south (a = PI / 2). Utilities and freight sit on the north and east.

import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { HALL } from '../../../engine/transport.js';
import { camera } from '../../../engine/render.js';
import { hall } from './hall.js';
import { beanpod, climber, hullMaterial, litMaterial, lod } from './pod.js';
import { BODY, CROWN, LEGS, columnR, legA, legOf, webHalf } from './root-shape.js';

const TAU = Math.PI * 2;

// The climbers' thrust: it reaches KICK_A m/s² within KICK_T seconds and holds it, up to v m/s. A pod leaves its
// dock at once and gains speed fast; run backwards, it brakes just as hard. y(s) is the height gained after s
// seconds, at(h) the seconds to gain h.

const KICK_A = 60, KICK_T = .3;
export function kick(v = Infinity) {
  const A = KICK_A, T = KICK_T, v1 = A * T / 2, y1 = A * T * T / 6, TV = T + (v - v1) / A;
  const yv = TV === Infinity ? 0 : y1 + v1 * (TV - T) + A / 2 * (TV - T) ** 2;
  const y = s => s <= T ? A / (6 * T) * s ** 3 : s <= TV ? y1 + v1 * (s - T) + A / 2 * (s - T) ** 2 : yv + v * (s - TV);
  const at = h => {
    let lo = 0, hi = 1;
    while (y(hi) < h) hi *= 2;
    for (let k = 0; k < 50; k++) { const m = (lo + hi) / 2; if (y(m) < h) lo = m; else hi = m; }
    return hi;
  };
  return { y, at };
}

export function build(H, group) {
  const THREE = H.THREE, U = H.U, r = H.rng ? H.rng(7177) : Math.random;
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

  // Geometry bins, merged into one mesh per material at the end.

  const bins = {};
  const add = (key, g, rgb) => {
    g = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (rgb) {
      const n = g.attributes.position.count, c = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) c.set(rgb, i * 3);
      g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    }
    (bins[key] ??= []).push(g);
    return g;
  };

  // Radial frame: build with +x pointing outward along angle a, then turn into place.

  const at = (g, a) => g.rotateY(-a);
  const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  const cyl = (rt, rb, h, seg, x, y, z, open = false) => new THREE.CylinderGeometry(rt, rb, h, seg, 1, open).translate(x, y, z);
  const _o = new THREE.Object3D();
  const beam = (a, b, w, h) => {
    const g = new THREE.BoxGeometry(w, h, a.distanceTo(b));
    _o.position.copy(a).add(b).multiplyScalar(.5); _o.lookAt(b); _o.updateMatrix();
    return g.applyMatrix4(_o.matrix);
  };
  const polar = (rad, a, y = 0) => V3(Math.cos(a) * rad, y, Math.sin(a) * rad);

  const WARM = [1.7, 1.25, .8], WHITE = [2.4, 2.4, 2.6], CYAN = [.35, 1.4, 2.2], SEA = [2.4, 1.5, .15],
    GREEN = [.3, 2.2, .7], DIM = [.5, .42, .32];

  // Root silhouette (root-shape.js): a concave carbosteel column held by four great legs and four slim ones, crowned by
  // the Plaza del Cielo.

  // Each gap between two legs faces a compass point. The south, southwest and west gaps stay free. Freight and power
  // take the north, northeast and east gaps.

  const gapA = k => (k + 1) * TAU / LEGS, OPEN = [1, 2, 3], FREIGHT = [6, 7, 5];

  // ---------- plaza deck ----------

  const S = 2048, R = H.CENTRE_R, px = v => (v + R) / (2 * R) * S;
  const drawPlaza = (g, lit) => {
    g.fillStyle = lit ? '#000' : '#0d1016'; g.fillRect(0, 0, S, S);
    g.lineWidth = lit ? 3 : 4;
    for (let rad = 20; rad < R; rad += 9) {
      g.strokeStyle = lit ? (rad % 27 === 2 ? 'rgba(40,120,190,.55)' : 'rgba(0,0,0,0)') : (rad % 18 ? '#141922' : '#1a202b');
      g.beginPath(); g.arc(px(0), px(0), rad / (2 * R) * S, 0, TAU); g.stroke();
    }
    for (let k = 0; k < 96; k++) {
      const a = k / 96 * TAU, main = k % 12 === 6;
      if (lit && !main) continue;
      g.strokeStyle = lit ? 'rgba(60,170,255,.8)' : (k % 4 ? '#12161e' : '#1b212c');
      g.lineWidth = main ? 5 : 3;
      g.beginPath(); g.moveTo(px(Math.cos(a) * 100), px(Math.sin(a) * 100)); g.lineTo(px(Math.cos(a) * 139), px(Math.sin(a) * 139)); g.stroke();
    }
    if (!lit) return;

    // Hazard rings at the security line.

    g.setLineDash([22, 22]); g.strokeStyle = 'rgba(255,190,20,.9)'; g.lineWidth = 7;
    g.beginPath(); g.arc(px(0), px(0), 136 / (2 * R) * S, 0, TAU); g.stroke();
    g.setLineDash([]); g.strokeStyle = 'rgba(80,200,255,.9)'; g.lineWidth = 4;
    g.beginPath(); g.arc(px(0), px(0), 129 / (2 * R) * S, 0, TAU); g.stroke();
  };
  const deckMat = new THREE.MeshStandardMaterial({
    map: H.canvasTexture(S, S, g => drawPlaza(g, false)), emissiveMap: H.canvasTexture(S, S, g => drawPlaza(g, true)),
    emissive: 0xffffff, emissiveIntensity: 1.3, roughness: .55, metalness: .3,
  });
  group.add(new THREE.Mesh(new THREE.CircleGeometry(R, 96).rotateX(-Math.PI / 2).translate(0, .25, 0), deckMat));

  // ---------- foundation and body ----------

  add('steel', cyl(124, 128, 3, 48, 0, 1.5, 0));
  add('steel', cyl(108, 113, 4, 48, 0, 5, 0));
  add('glow', cyl(124.3, 124.3, .5, 96, 0, 2.6, 0, true), CYAN);
  add('glow', cyl(108.3, 108.3, .4, 96, 0, 6.6, 0, true), WARM);

  const RINGS = [117, 171, 225, 279, 322], WU = 1 / 345, WV = 1 / BODY;
  const prof = [];
  for (let i = 0; i <= 28; i++) { const y = i * BODY / 28; prof.push(new THREE.Vector2(columnR(y), y)); }
  add('body', new THREE.LatheGeometry(prof, 48));

  // From CORE_Y up to the crown the legs, ribs and rings stand inside the hall's horn, so that part belongs to the core
  // (see the crown). split() sends each triangle to its bin.

  const CORE_Y = 220, split = (key, g) => {
    g = g.toNonIndexed();
    const p = g.attributes.position, out = [], mid = [];
    for (let i = 0; i < p.count; i += 3) { const y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3; (y > CORE_Y && y < CROWN ? mid : out).push(i); }
    for (const [k, list] of [[key, out], ['core' + key[0].toUpperCase() + key.slice(1), mid]]) {
      if (!list.length) continue;
      const part = new THREE.BufferGeometry();
      for (const name of Object.keys(g.attributes)) {
        const a = g.attributes[name], arr = new Float32Array(list.length * 3 * a.itemSize);
        list.forEach((i, j) => arr.set(a.array.subarray(i * a.itemSize, (i + 3) * a.itemSize), j * 3 * a.itemSize));
        part.setAttribute(name, new THREE.BufferAttribute(arr, a.itemSize));
      }
      add(k, part);
    }
  };

  // loft() stacks n rows of a cross-section between two heights. sec(y) lists convex corners as [radius, sideways],
  // from the inner corner on the -z side round the outside. uv follows the column's window grid.
  // only(i) picks sides, counted from the inner corner; without it the ends close too.

  const loft = (y0, y1, n, sec, only) => {
    const P = [], T = [], I = [], m = sec(y0).length;
    for (let j = 0; j <= n; j++) {
      const y = y0 + (y1 - y0) * j / n, S = sec(y);
      for (let i = 0, u = 0; i <= m; i++) {
        const [x, z] = S[i % m], q = S[(i + m - 1) % m];
        if (i) u += Math.hypot(x - q[0], z - q[1]);
        P.push(x, y, z); T.push(u * WU, y * WV);
      }
    }
    for (let j = 0; j < n; j++) for (let i = 0; i < m; i++) if (!only || only(i)) { const a = j * (m + 1) + i, b = a + m + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }
    const top = n * (m + 1);
    for (let i = 1; i < m - 1 && !only; i++) I.push(0, i, i + 1, top, top + i + 1, top + i);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I);
    const flat = g.toNonIndexed(); flat.computeVertexNormals();

    // Faces that lie flat take a dark spot of the window texture, which would smear across them.

    const N = flat.attributes.normal, uv = flat.attributes.uv;
    for (let i = 0; i < N.count; i++) if (Math.abs(N.getY(i)) > .55) uv.setXY(i, .1, 0);
    return flat;
  };
  const slab = (y0, y1, n, ri, ro, w) => loft(y0, y1, n, y => [[ri(y), -w(y)], [ro(y), -w(y)], [ro(y), w(y)], [ri(y), w(y)]]);
  const legSec = (L, grow = 0) => y => {
    const w = L.half(y) + grow, o = L.out(y) + grow * .5, f = L.face(y) + grow, i = L.in(y) - grow;
    return [[i, -w], [o, -w], [f, -w * .42], [f, w * .42], [o, w], [i, w]];
  };

  // ---------- legs ----------
  // A web ties each leg to the column. A great leg's web opens between heights A and D under round arches, and the leg
  // ends in a pointed shoulder above it. The leg's front and its bevels are plain steel, and dots run up it 7 m apart:
  // along both edges of a great leg's front, and up the middle of a slim one's.

  for (let k = 0; k < LEGS; k++) {
    const L = legOf(k), a = legA(k), web = y => webHalf(L, y), col = y => columnR(y) - 2, back = y => L.in(y) + 1;
    const n = L.great ? 44 : 20;
    split('body', at(loft(0, L.top, n, legSec(L), i => i < 1 || i > 3), a));
    split('steel', at(loft(0, L.top, n, legSec(L), i => i > 0 && i < 4), a));
    if (L.great) {
      const [A, B, C, D] = L.open, gap = y => L.in(y) - columnR(y), mid = y => columnR(y) + gap(y) / 2;
      const low = y => gap(y) / 2 * Math.sqrt(Math.max(0, 1 - ((B - y) / (B - A)) ** 2)), high = y => gap(y) / 2 * Math.sqrt(Math.max(0, 1 - ((y - C) / (D - C)) ** 2));
      split('body', at(slab(0, A, 14, col, back, web), a));
      for (const [y0, y1, w] of [[A, B, low], [C, D, high]]) {
        split('body', at(slab(y0, y1, 12, col, y => mid(y) - w(y), web), a));
        split('body', at(slab(y0, y1, 12, y => mid(y) + w(y), back, web), a));
      }

      // Lamps in the opening wash the column's flank and the leg's inner face.

      for (const [face, w, dir] of [[y => columnR(y) + 3.4, 11, 1], [y => L.in(y) - .3, 9, -1]]) {
        const P = [], K = [], n = 18, m = 6, lamp = (y, u) => { const v = (y - A) / (D - A), g = (1 - u * u) * (.75 * Math.exp(-v * 3) + .3 * Math.exp(-(1 - v) * 6)) * Math.min(1, v * 12, (1 - v) * 12); return [g * .95, g * .6, g * .32]; };
        for (let j = 0; j < n; j++) for (let i = 0; i < m; i++) {
          const y = [A + (D - A) * j / n, A + (D - A) * (j + 1) / n], u = [i / m * 2 - 1, (i + 1) / m * 2 - 1];
          for (const [f, g] of dir > 0 ? [[0, 0], [1, 0], [0, 1], [0, 1], [1, 0], [1, 1]] : [[0, 0], [0, 1], [1, 0], [0, 1], [1, 1], [1, 0]]) { P.push(face(y[f]), y[f], u[g] * w * L.half(y[f]) / 14); K.push(...lamp(y[f], u[g])); }
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.computeVertexNormals();
        split('wash', at(g, a));
      }
      split('body', at(slab(D, D + 20, 6, col, back, web), a));
      for (const [y, h, g] of [[56, 3, 1.4], [108, 3.4, 1.6], [168, 2.6, 1.3], [226, 3, 1.4]]) split('steel', at(loft(y, y + h, 1, legSec(L, g)), a));
    } else split('body', at(slab(0, L.top - 3, 20, col, back, web), a));
    for (let y = 6; y < L.top - 2; y += 7) for (const e of L.great ? [-1, 1] : [0]) {
      const c = Math.cos(a), n = Math.sin(a), x = L.face(y) + .5, z = e * L.half(y) * .42;
      const dot = add(y > CORE_Y ? 'coreChaser' : 'chaser', box(1.6, 1.6, 2.2, 0, 0, 0).rotateY(-a).translate(x * c - z * n, y, x * n + z * c));
      dot.attributes.uv.array.fill(2);
    }
    split('red', at(box(1.8, 1.8, 1.8, L.out(L.top) - 1, L.top + 1.4, 0), a));
    add('red', at(box(2, 2, 2, L.face(80) + 1.4, 80, 0), a));
  }

  // ---------- column: ribs, belts and rings ----------

  for (let k = 0; k < 16; k++)
    split('steel', at(slab(104, BODY, 24, y => columnR(y) - 1, y => columnR(y) + 2.6 + 2 * Math.max(0, (y - 250) / 90), () => 1.3), (k + .5) * TAU / 16));
  for (const y of RINGS) {
    const R0 = columnR(y) + 3.2, up = y > CORE_Y;
    add(up ? 'coreSteel' : 'steel', cyl(R0, R0, 2.6, 48, 0, y, 0));
    add(up ? 'coreGlow' : 'glow', cyl(R0 + .5, R0 + .5, .9, 64, 0, y, 0, true), CYAN);
  }

  // ---------- arches between the legs ----------
  // Tall fluted windows: warm on the five public sides, dark machine halls on the three freight sides.

  for (let k = 0; k < LEGS; k++) {
    const a = gapA(k), pub = !FREIGHT.includes(k), Y0 = 7, Y1 = 90, N = 14, M = 22, edge = [[], []], P = [], K = [];
    const half = y => { const v = (y - Y0) / (Y1 - Y0); return (columnR(y) * Math.sin(Math.PI / 8) - webHalf(legOf(0), y) - 1.5) * (v < .4 ? 1 : Math.sqrt(Math.max(0, 1 - ((v - .4) / .6) ** 2))); };
    const spot = (u, y, out = 1.8) => polar(columnR(y) + out, u * half(y) / columnR(y), y);
    for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) {
      const y0 = Y0 + (Y1 - Y0) * j / M, y1 = Y0 + (Y1 - Y0) * (j + 1) / M, u0 = i / N * 2 - 1, u1 = (i + 1) / N * 2 - 1;
      const b = (pub ? .84 : .16) * (.34 + .66 * (1 - j / M) ** 1.6) * (i % 2 ? .72 : 1), c = pub ? [b, b * .7, b * .42] : [b * .8, b * 1.1, b * 1.5];
      const q = [spot(u0, y0), spot(u0, y1), spot(u1, y0), spot(u1, y0), spot(u0, y1), spot(u1, y1)];
      for (const p of q) { P.push(p.x, p.y, p.z); K.push(...c); }
    }
    const pane = new THREE.BufferGeometry();
    pane.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); pane.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); pane.computeVertexNormals();
    add('glow', at(pane, a));
    for (let j = 0; j <= M; j++) { const y = Y0 + (Y1 - Y0) * j / M; edge[0].push(spot(-1, y)); if (j < M) edge[1].unshift(spot(1, y)); }
    const curve = new THREE.CatmullRomCurve3(edge.flat());
    add('steel', at(new THREE.TubeGeometry(curve, 72, 1.5, 6), a));
    if (pub) add('glow', at(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(edge.flat().map(p => p.clone().multiply(V3(1.018, 1, 1.018)))), 72, .3, 4), a), CYAN);
    for (const u of [-.72, -.43, -.14, .14, .43, .72]) {
      const top = Y0 + (Y1 - Y0) * (.4 + .6 * Math.sqrt(1 - u * u)) - 1.5, pts = [];
      for (let j = 0; j <= 10; j++) { const y = Y0 + (top - Y0) * j / 10; pts.push(polar(columnR(y) + 2, u * half(Y0) / columnR(y), y)); }
      for (let j = 0; j < 10; j++) add('steel', at(beam(pts[j], pts[j + 1], .9, 1.2), a));
    }
    for (const y of [24, 42, 60]) {
      const pts = [];
      for (let j = 0; j <= 8; j++) pts.push(spot(j / 4 - 1, y, 2.2));
      for (let j = 0; j < 8; j++) add('steel', at(beam(pts[j], pts[j + 1], 1, 1.2), a));
    }
  }

  // ---------- foot of the great legs: a gate in each front ----------

  for (let k = 0; k < LEGS; k += 2) {
    const L = legOf(k), a = legA(k), x = L.face(6);
    for (const s of [-1, 1]) add('steel', at(box(5, 15, 2, x + .5, 7.5, s * 6.2), a));
    add('steel', at(box(6, 2.4, 14.6, x + .8, 15.6, 0), a));
    add('glow', at(box(.4, 11, 9.6, x + 1, 6.6, 0), a), [.6, .42, .25]);
    for (const z of [-2.4, 0, 2.4]) add('steel', at(box(.6, 11, .4, x + 1.2, 6.6, z), a));
    add('glow', at(box(.4, .5, 12, x + 3.9, 14.6, 0), a), CYAN);
  }

  // ---------- crown: Plaza del Cielo, Earth Station dome, tensioners ----------
  // The core parts (coreSteel, coreGlow) close the hall's throat from above, or stand where the pod passes. A ride
  // that rises through the throat hides them (hall.js view).

  add('coreSteel', cyl(54, 28, 22, 48, 0, CROWN - 11, 0));
  add('coreSteel', cyl(54, 54, 2, 48, 0, CROWN + 1, 0));
  add('glow', new THREE.TorusGeometry(54.2, .35, 4, 96).rotateX(Math.PI / 2).translate(0, CROWN + 2.2, 0), WARM);
  add('glow', cyl(54.1, 50, .6, 96, 0, CROWN - 4, 0, true), CYAN);
  for (let k = 0; k < 20; k++) {
    const a = k / 20 * TAU + .1, h = 4 + r() * 6, rad = 40 + r() * 6;
    add('coreSteel', at(box(5, h, 9, rad, CROWN + 2 + h / 2, 0), a));
    add('coreGlow', at(box(.3, 1, 7, rad + 2.6, CROWN + 2 + h * .6, 0), a), WARM);
  }
  for (let k = 0; k < 8; k++) add('red', at(box(1.4, 1.4, 1.4, 54, CROWN + 3.5, 0), gapA(k)));

  // Tensioning machinery inside the dome: an anchor collar ringed by drums.

  add('coreSteel', cyl(11, 13, 10, 24, 0, CROWN + 7, 0));
  add('coreGlow', cyl(13.2, 13.2, .7, 48, 0, CROWN + 9, 0, true), CYAN);
  for (let k = 0; k < 6; k++) {
    const a = k / 6 * TAU;
    add('coreSteel', at(cyl(3.2, 3.2, 7, 16, 0, 0, 0).rotateX(Math.PI / 2).translate(17, CROWN + 6, 0), a));
    add('coreGlow', at(cyl(3.3, 3.3, .6, 16, 0, 0, 0, true).rotateX(Math.PI / 2).translate(17, CROWN + 6, 0), a), CYAN);
  }
  const domeR = 26;
  const glass = new THREE.MeshStandardMaterial({ color: 0x3a6a90, emissive: 0x10283c, roughness: .1, metalness: .4,
    transparent: true, opacity: .32, depthWrite: false, side: THREE.DoubleSide });
  add('glass', new THREE.SphereGeometry(domeR, 36, 14, 0, TAU, 0, Math.PI / 2).translate(0, CROWN + 2, 0));
  for (let k = 0; k < 12; k++)
    add('glow', new THREE.TorusGeometry(domeR + .2, .22, 4, 24, Math.PI).rotateY(k / 12 * Math.PI).translate(0, CROWN + 2, 0), k % 3 ? DIM : CYAN);
  for (const f of [.35, .65, .88])
    add('glow', new THREE.TorusGeometry(domeR * Math.cos(f * Math.PI / 2) + .2, .2, 4, 64).rotateX(Math.PI / 2).translate(0, CROWN + 2 + domeR * Math.sin(f * Math.PI / 2), 0), DIM);

  // ---------- ground: passenger halls and freight bays between the fins ----------

  const parked = [];
  for (let k = 0; k < LEGS; k++) {
    const a = gapA(k);
    if (FREIGHT.slice(0, 2).includes(k)) {
      // Freight bay: cargo pods on cradles under a gantry, queued for the internal lift.

      add('steel', at(box(26, .8, 40, 106, .6, 0), a));
      add('glow', at(box(.4, 12, 18, columnR(6) + 2.4, 7, 0), a), CYAN);
      for (const z of [-11, 0, 11]) {
        parked.push(new THREE.Matrix4().makeRotationY(-a).multiply(new THREE.Matrix4().makeTranslation(106, 6.7, z)).multiply(new THREE.Matrix4().makeRotationZ(-Math.PI / 2)));
        add('steel', at(box(3, 1.6, 6, 97, 1.6, z), a)); add('steel', at(box(3, 1.6, 6, 111, 1.6, z), a));
        add('glow', at(box(24, .15, .4, 106, 1.1, z), a), CYAN);
      }
      for (const x of [99, 112]) {
        add('steel', at(box(1.6, 18, 1.6, x, 9, -18), a)); add('steel', at(box(1.6, 18, 1.6, x, 9, 18), a));
        add('steel', at(box(2, 2, 38, x, 18, 0), a));
        add('glow', at(box(.8, .8, .8, x, 16.6, -9), a), SEA); add('glow', at(box(.8, .8, .8, x, 16.6, 9), a), SEA);
      }
      continue;
    }
    if (FREIGHT[2] === k || OPEN.includes(k)) continue;

    // Passenger hall: a low terminal block with a lit concourse and canopy.

    add('steel', at(box(22, 16, 40, 105, 8, 0), a));
    add('glow', at(box(.4, 7, 30, 116.2, 5.5, 0), a), WARM);
    add('glow', at(box(.4, .6, 36, 116.2, 12.5, 0), a), CYAN);
    add('steel', at(box(9, .9, 46, 120, 15.5, 0), a));
    add('glow', at(box(8, .2, 42, 120, 15, 0), a), DIM);
    for (let j = 0; j < 3; j++) add('glow', at(box(.3, 2, 9, 116.3, 21 + j * 6, (j - 1) * 4), a), r() > .5 ? WARM : CYAN);
  }

  // ---------- power and coolant: substations feeding superconducting conduits into the Root ----------

  const chaserRings = (curve, n, rad) => {
    for (let i = 1; i < n; i++) {
      const u = i / n, p = curve.getPointAt(u), tg = curve.getTangentAt(u);
      const g = new THREE.CylinderGeometry(rad, rad, .8, 10, 1, true);
      g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), tg)));
      add('chaser', g.translate(p.x, p.y, p.z));
    }
  };
  for (const k of FREIGHT) {
    const a = gapA(k);
    add('steel', at(box(9, 9, 22, 131, 4.5, 0), a));
    add('glow', at(box(.3, .6, 20, 135.6, 7.5, 0), a), CYAN);
    for (const z of [-7, 0, 7]) {
      add('steel', at(cyl(2.4, 2.4, 13, 14, 125, 6.5, z), a));
      for (const y of [4, 9]) add('glow', at(cyl(2.5, 2.5, .5, 14, 125, y, z, true), a), CYAN);
    }
    for (const z of [-2.5, 2.5]) {
      const pts = [V3(126, 13, z), V3(120, 26, z), V3(104, 38, z * .8), V3(columnR(42) + 2, 42, z * .6)].map(p => p.applyAxisAngle(V3(0, 1, 0), -a));
      const curve = new THREE.CatmullRomCurve3(pts);
      add('steel', new THREE.TubeGeometry(curve, 32, 1.4, 8));
      chaserRings(curve, 16, 1.7);
    }
  }

  // ---------- security ring: SEA wall, towers, sensor masts ----------

  const WALL = 141, NSEG = 72;
  for (let i = 0; i < NSEG; i++) {
    const a = (i + .5) / NSEG * TAU;

    // The great legs stand across the ring, so it stops at their sides.

    if ([0, 2, 4, 6].some(k => Math.abs(Math.sin((a - legA(k)) / 2)) * 2 * WALL < 17.5)) continue;
    const len = TAU * WALL / NSEG + .3;
    add('dark', at(box(1.8, 5, len, WALL, 2.5, 0), a));
    if (i % 2) add('glow', at(box(.3, .4, len * .6, WALL + .95, 4.2, 0), a), SEA);
    if (i % 6 === 0) {
      add('dark', at(box(4.5, 13, 4.5, WALL, 6.5, 0), a));
      add('glow', at(box(4.8, .7, 4.8, WALL, 12.2, 0), a), SEA);
      add('glow', at(box(1.4, .9, 1.4, WALL + 2.4, 10.5, 0), a), WHITE);
    }
    if (i % 18 === 9) {
      add('dark', at(box(1.2, 34, 1.2, WALL - 3, 17, 0), a));
      add('dark', at(cyl(3.5, 2.5, .8, 12, WALL - 3, 33, 0), a));
      add('red', at(box(1.4, 1.4, 1.4, WALL - 3, 35, 0), a));
    }
  }
  // ---------- materials and meshes ----------

  const winTex = H.canvasTexture(512, 1024, (g, w, h) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    for (let y = 6; y < h; y += 26) {
      for (let x = 0; x < w;) {
        const ww = 3 + r() * 14, lit = r();
        if (lit > .45) { g.fillStyle = lit > .96 ? 'rgba(120,200,255,.7)' : `rgba(255,${190 + r() * 40 | 0},${120 + r() * 60 | 0},${.25 + r() * .75})`; g.fillRect(x, y, ww, 9); }
        x += ww + 2 + r() * 10;
      }
    }
    for (let x = 0; x < w; x += 64) { g.fillStyle = 'rgba(90,180,255,.45)'; g.fillRect(x, 0, 2, h); }
  });
  winTex.wrapS = THREE.RepeatWrapping; winTex.repeat.set(4, 1);
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x2a313e, metalness: .7, roughness: .42, flatShading: true });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x171b22, metalness: .4, roughness: .7 });
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x232935, metalness: .65, roughness: .45, flatShading: true,
    emissive: 0xffffff, emissiveMap: winTex, emissiveIntensity: 1.25 });
  const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  const washMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const redMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, .15, .1) });

  // Chaser lights pulse inward toward the Root along the feeds. The leg dots carry uv 2, and their pulse climbs at an
  // even 82 m/s.

  const chaserMat = new THREE.ShaderMaterial({
    uniforms: { ...U, uColor: { value: new THREE.Color(.4, 1.5, 2.4) } },
    vertexShader: `varying vec3 vW; varying float vLeg; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vLeg = uv.x; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform vec3 uColor; uniform vec2 uCentre; uniform float uTime; varying vec3 vW; varying float vLeg; ${H.FOG_GLSL}
      void main(){
        if (vW.y > uClipTop) discard;
        float p = fract((vLeg > 1.5 ? -vW.y / 91. : length(vW.xz - uCentre) / 36.) + uTime * .9);
        gl_FragColor = vec4(fogged(uColor * (.3 + 2.4 * pow(p, 12.)), vW), 1.);
      }`,
  });

  // ---------- the tether: a buckyweave ribbon between two edge cables ----------

  // ribbon(y0, y1) builds the ribbon between two heights, in segments at most seg meters tall (150 m by default), so
  // the depth clamp below stays true along it. aEdge marks the cables (1) and the ribs (.5). The ribbon is 10.5 m
  // wide, with its edge cables at x = ±5.88. The tether fades out between FADE and T1. On a ride the fade moves up
  // with the rider (tether.lift), and the ribbon runs on to RIDE in longer segments, where the far plane is far off.

  const T0 = CROWN, T1 = 25000, FADE = 12000, RIDE = 120000;
  const ribbon = (y0, y1, seg = 150) => { const L = y1 - y0, n = Math.ceil(L / seg); return mergeGeometries([
    [new THREE.BoxGeometry(10.5, L, 2.6, 1, n), 0],
    [new THREE.CylinderGeometry(1.33, 1.33, L, 10, n, true).translate(-5.88, 0, 0), 1],
    [new THREE.CylinderGeometry(1.33, 1.33, L, 10, n, true).translate(5.88, 0, 0), 1],
    [new THREE.BoxGeometry(.84, L, 3.4, 1, n).translate(-2.45, 0, 0), .5],
    [new THREE.BoxGeometry(.84, L, 3.4, 1, n).translate(2.45, 0, 0), .5],
  ].map(([g, e]) => {
    g = g.toNonIndexed(); g.deleteAttribute('uv');
    g.setAttribute('aEdge', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(e), 1));
    return g.translate(0, (y0 + y1) / 2, 0);
  })); };

  // The vertex shader holds the tether's depth just inside the far plane, so the far plane never cuts it.

  const uVel = { value: 0 }, tetherShader = {
    uniforms: { ...U, uVel },
    vertexShader: `attribute float aEdge; varying vec3 vW, vN, vL; varying float vE;
      void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vL = position; vN = normalize(mat3(modelMatrix) * normal); vE = aEdge;
        gl_Position = projectionMatrix * viewMatrix * w; gl_Position.z = min(gl_Position.z, gl_Position.w * .99999); }`,
    fragmentShader: `uniform float uVel; varying vec3 vW, vN, vL; varying float vE; ${H.FOG_GLSL}
      #ifdef FADE
      uniform vec2 uFade;
      #endif
      void main(){
        if (vW.y > uClipTop) discard;
        float h = vW.y;
        vec3 n = normalize(vN);
        float lam = .55 + .45 * max(dot(n, normalize(vec3(.5, .3, .7))), 0.) + .25 * max(-n.x, 0.);
        float fh = max(fwidth(h), 1e-4), v = abs(uVel);
        float weave = mix(.86 + .14 * step(.5, fract(vL.x * .8 + step(.5, fract(h * .25)) * .5)), .93, smoothstep(1., 2., fh));
        vec3 c = vec3(.085, .095, .11) * lam * mix(weave, 1.25, step(.75, vE));

        // Segment collars every 60 m, node rings every 480 m, a faint glow on the edge cables. The weave and the marks
        // fade where they crowd on screen, as down the ribbon from a pod on it, and the marks fade as a ride speeds
        // up (uVel, m/s), before they strobe.

        float s = fract(h / 60.), node = fract(h / 480.);
        vec3 e = vec3(.35, .75, 1.2) * (1. - smoothstep(.006, .016, s)) * .9 * (1. - smoothstep(7., 15., fh)) * (1. - smoothstep(150., 900., v));
        e += vec3(1.4, 1.1, .7) * (1. - smoothstep(.002, .006, node)) * 2.5 * (1. - smoothstep(56., 120., fh)) * (1. - smoothstep(1500., 6000., v));
        e += step(.75, vE) * vec3(.06, .14, .24);
        e += step(.25, vE) * (1. - step(.75, vE)) * vec3(.05, .09, .14);

        // Keep the line legible through the fog: the surface fades, the lights only dim.

        float d = distance(cameraPosition, vW);
        float f = clamp(smoothstep(uFogNear, uFogFar, d), 0., 1.);
        c = mix(c, uFog, f * .65) + vec3(.01, .018, .028) * smoothstep(600., 5000., h);
        float a = 1.;
        #ifdef FADE
        a = 1. - smoothstep(uFade.x, uFade.y, h);
        if (a <= 0.) discard;
        #endif
        gl_FragColor = vec4(c + e * (1. - .55 * f), a);
      }`,
  };

  // The tether is opaque up to FADE. Above it a transparent copy fades into the sky.

  const tetherMat = new THREE.ShaderMaterial(tetherShader);
  const uFade = { value: new THREE.Vector2(FADE, T1) };
  const fadeMat = new THREE.ShaderMaterial({ ...tetherShader, uniforms: { ...tetherShader.uniforms, uFade }, defines: { FADE: '' }, transparent: true, depthWrite: false });
  const tether = new THREE.Mesh(ribbon(T0, FADE), tetherMat);
  const tetherTop = new THREE.Mesh(mergeGeometries([ribbon(FADE, T1), ribbon(T1, RIDE, 1000)]), fadeMat);
  for (const m of [tether, tetherTop]) { m.frustumCulled = false; group.add(m); }

  // Soft halo: an additive shell that brightens where the view grazes the tether's axis.

  const haloMat = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec3 vW, vN; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float uClipTop; varying vec3 vW, vN;
      void main(){
        if (vW.y > uClipTop) discard;
        float k = pow(abs(dot(normalize(vN), normalize(cameraPosition - vW))), 3.);
        float fade = exp(-(vW.y - 160.) / 2600.) * smoothstep(150., 220., vW.y);
        gl_FragColor = vec4(vec3(.25, .55, .9) * k * fade * .055, 1.);
      }`,
  });
  const halo = new THREE.Mesh(new THREE.CylinderGeometry(12.6, 12.6, 6000, 24, 1, true).translate(0, 160 + 3000, 0), haloMat);
  group.add(halo);

  // Searchlights from the security ring, sweeping the sky around the tether.

  const beamParts = [];
  for (let k = 0; k < 6; k++) {
    const a = k / 6 * TAU + .21;
    const g = new THREE.CylinderGeometry(34, 1.2, 1600, 16, 1, true).translate(0, 800, 0).rotateZ(-.32 - (k % 2) * .12).rotateY(-a).translate(...polar(WALL - 6, a, 13).toArray());
    beamParts.push(g.toNonIndexed());
    add('dark', at(cyl(1.6, 2.2, 13, 10, WALL - 6, 6.5, 0), a));
  }
  const beamMat = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: haloMat.vertexShader,
    fragmentShader: `uniform float uClipTop; varying vec3 vW, vN;
      void main(){
        if (vW.y > uClipTop) discard;
        float k = pow(abs(dot(normalize(vN), normalize(cameraPosition - vW))), 2.);
        gl_FragColor = vec4(vec3(.6, .8, 1.) * k * exp(-vW.y / 520.) * .05, 1.);
      }`,
  });
  const beams = new THREE.Mesh(mergeGeometries(beamParts), beamMat);
  beams.frustumCulled = false;
  group.add(beams);

  // ---------- climbers ----------
  // A climber clamps one face of the ribbon with a beanpod hanging below it. Up climbers ride the +z face, down
  // climbers the -z face. Each way, a climber leaves every GAP seconds, and FLEET climbers take turns.

  const mats = { body: bodyMat, coreBody: bodyMat, coreRed: redMat, wash: washMat, coreWash: washMat, steel: steelMat, dark: darkMat, glow: glowMat, red: redMat, chaser: chaserMat, glass, coreSteel: steelMat, coreGlow: glowMat, coreChaser: chaserMat };
  for (const [k, list] of Object.entries(bins)) {
    const m = new THREE.Mesh(mergeGeometries(list), mats[k]);
    if (k.startsWith('core')) m.userData.core = true;
    group.add(m);
  }
  const CLIMB = climber(), CLIMB_FAR = climber({ detail: 'far' }), podMat = hullMaterial(), podLitMat = litMaterial({ fog: false });
  const FLEET = 4, MOVING = 2 * FLEET, TOUR = MOVING, N = TOUR + 1;
  const climBody = new THREE.InstancedMesh(CLIMB.body, podMat, N);
  const climLit = new THREE.InstancedMesh(CLIMB.lit, podLitMat, N);
  lod([climBody, climLit], CLIMB, CLIMB_FAR);
  for (const m of [climBody, climLit]) { m.frustumCulled = false; m.userData.climbers = true; group.add(m); }

  // The freight bays' cargo pods draw only within 1500 m, where they are more than a few pixels long.

  const cargo = [podMat, podLitMat].map(m => new THREE.InstancedMesh(new THREE.BufferGeometry(), m, parked.length));
  lod(cargo, beanpod({ kind: 'cargo' }), beanpod({ kind: 'cargo', detail: 'far' }), 200);
  for (const m of cargo) { m.frustumCulled = false; parked.forEach((p, i) => m.setMatrixAt(i, p)); group.add(m); }

  const BASE = CROWN - 100, TOP = 9600, CLIMB_UP = kick(), TRIP = CLIMB_UP.at(TOP - BASE), GAP = 2 * TRIP / 7;
  const climbers = Array.from({ length: MOVING }, (_, k) => ({ up: k % 2 === 0, t0: (k >> 1) * GAP + (k % 2) * .037 * TRIP }));
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = V3(0, 0, 0), SC = V3(1, 1, 1), Y = V3(0, 1, 0);
  const place = (i, y, up, s) => {
    Q.setFromAxisAngle(Y, up ? 0 : Math.PI); P.set(0, y, 0); SC.setScalar(s);
    M.compose(P, Q, SC); climBody.setMatrixAt(i, M); climLit.setMatrixAt(i, M);
  };

  // The audio tour drives one extra climber up the +z face. It stays hidden until the tour places it. While it
  // rides, the other up climbers leave the ribbon, and they return when the tour lets the pod go. Only the tour
  // pod grows with height, so the ride camera keeps it in frame. The other climbers keep their true size.

  place(TOUR, 0, true, 0);
  let solo = false;
  const grown = y => 1 + Math.max(0, y - 400) / 1400;

  // ---------- the hall below the Root ----------
  // The rider underground sees the hall in place of the Root. The tether and its halo stay. The climbers give
  // way to the hall's beanpods, so the shaft opens on clear sky.

  const keep = new Set([tether, tetherTop, halo]), root = group.children.filter(o => !keep.has(o));
  const below = HALL && hall(H, { steel: steelMat, dark: darkMat, body: bodyMat, glow: glowMat, chaser: chaserMat, deck: deckMat,
    tether: tetherMat, ribbon, root, top: CROWN, kick, climber: CLIMB, climberFar: CLIMB_FAR, podHull: podMat, podLit: podLitMat, rgb: { WARM, WHITE, CYAN, SEA, GREEN, DIM } });
  // The hall's parts sit at world heights, so they undo the lift of the centre group on a relief.

  if (below) for (const o of [below.group, below.tunnel, below.mouths]) { o.position.y = -group.position.y; group.add(o); }

  // ---------- animation ----------

  return {
    hall: below,
    tether: {
      top: T1, fade: FADE, meshes: [tether, tetherTop],

      // A rider h meters over the Root's ground at v m/s keeps the ribbon solid to 3 km above it, and its marks fade
      // with the speed. The fading copy then writes depth, so its own faces hide each other beside the pod. null
      // puts all three back.

      lift(h, v = 0) {
        const y = h == null ? -Infinity : group.position.y + h;
        uFade.value.set(Math.max(FADE, y + 3000), Math.max(T1, y + 20000));
        uVel.value = h == null ? 0 : v;
        fadeMat.depthWrite = h != null;
      },
    },

    // The heights where the audio tours start a pod above the dome.

    top: CROWN + 52,
    dock: CROWN + 46,
    grown,
    pod(y, s) { solo = y != null; place(TOUR, y ?? 0, true, solo ? s ?? grown(y) : 0); },
    update(t) {
      for (const m of cargo) m.count = camera.position.distanceTo(group.position) < 1500 ? parked.length : 0;
      below?.update(t, camera);
      climbers.forEach((c, i) => {
        const u = ((t - c.t0) % (FLEET * GAP) + FLEET * GAP) % (FLEET * GAP) / TRIP, e = c.up ? u : 1 - u;

        // Climbers start and end inside the Root's body, out of sight. They kick off the dock on the kick()
        // curve, and a trip takes TRIP seconds (about 18 s). Down climbers run the same curve backwards, so they
        // brake hard into the dock. Between trips a climber waits unseen at BASE.

        if (u >= 1) place(i, BASE, c.up, 0);
        else place(i, BASE + CLIMB_UP.y(e * TRIP), c.up, solo && c.up ? 0 : 1);
      });
      climBody.instanceMatrix.needsUpdate = climLit.instanceMatrix.needsUpdate = true;
      const blink = (Math.sin(t * 2.6) > .55) ? 1 : .06;
      redMat.color.setRGB(3 * blink, .15 * blink, .1 * blink);
      beams.rotation.y = t * .05;
    },
  };
}
