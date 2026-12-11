// The Orbital Luxury Hotel and Resort, on the deck between the core and Casino Grande. Name and facts from
// Shadow of the Beanstalk. Everything else is invented: the suite tower with its gold lantern, the five terraced
// garden pavilions, the tranquility garden and pods, and the arrival court with its fountain.
//
// The module's frame has +x pointing away from the tether. The site stays inside radius 110 round the deck's
// plaza ring. The tower stands at the site's outer edge, clear of the collar, so its lantern rises past it.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const CARD = 'The five-star choice for layovers, with tranquility chambers.';

// The suite tower stands at TX on the x axis. BODY is its outline as [radius, height] points, from the podium
// roof to the flared top under the sky lounge. A sky garden opens the tower between GAP heights.

const TX = 90, GAP = [196, 216];
const BODY = [[18, 23.5], [15.5, 196], [15.5, 216], [17.5, 384], [20, 400]];
const bodyR = y => {
  for (let i = 1; i < BODY.length; i++) {
    const [r0, y0] = BODY[i - 1], [r1, y1] = BODY[i];
    if (y <= y1) return r0 + (r1 - r0) * (y - y0) / (y1 - y0);
  }
  return BODY.at(-1)[0];
};

// Five pavilions round the back step down toward the garden, each over 38 degrees, with passages between them.
// Each step is [inner radius, outer radius, top].

const PAVILIONS = [80, 130, 180, 230, 280], HALF = 19;
const STEPS = [[60, 71, 14], [71, 82, 25], [82, 94, 37], [94, 106, 50]];

// The tranquility garden's center.

const GX = -24;

// The hotel's name in gold on a dark panel, w by h meters, facing -x.

function nameplate(text, w, h) {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = Math.round(1024 * h / w);
  const g = c.getContext('2d');
  g.fillStyle = '#07090d'; g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = '#c99a4a'; g.lineWidth = 6; g.strokeRect(10, 10, c.width - 20, c.height - 20);
  g.font = `500 ${c.height * .5 | 0}px Georgia, 'Times New Roman', serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffd890';
  g.fillText(text.split('').join(String.fromCharCode(8202)), c.width / 2, c.height * .54);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const mat = new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color().setScalar(1.5) });
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h).rotateY(-Math.PI / 2), mat);
}

export function orbital(M, P, K) {
  const { TAU, D, arc, box, radial, fin, rod, disc, polar, at, tri, rand } = K;
  const m = M('The Orbital Luxury Hotel and Resort');
  const put = (key, g) => m.put(key, tri(g, key));
  const frustum = (r0, r1, y0, y1, key, seg = 48, x = 0, z = 0) => put(key, new THREE.CylinderGeometry(r1, r0, y1 - y0, seg).translate(x, (y0 + y1) / 2, z));
  const near = (deg, r, y, x0 = 0) => { const [x, yy, z] = polar(deg, r, y); return [x + x0, yy, z]; };

  // Tranquility pods: glowing eggs, each on a gold ring, or with a gold belt where they hang in the air. Pods and
  // the water share one material, which breathes slowly.

  const pods = [];
  const pod = (x, y, z, r, sy = 1.4, belt = false) => {
    const c = y + r * sy - .25;
    pods.push(new THREE.SphereGeometry(r, 20, 12).scale(1, sy, 1).translate(x, c, z));
    m.put('dim', new THREE.TorusGeometry(belt ? r : r * .9, .22, 6, 24).rotateX(Math.PI / 2).translate(x, belt ? c : y + .2, z));
  };
  const tree = (x, y, z, s = 1) => {
    put('keel', new THREE.CylinderGeometry(.35 * s, .55 * s, 6 * s, 6).translate(x, y + 3 * s - .2, z));
    put('lawn', new THREE.IcosahedronGeometry(3.6 * s, 1).scale(1, 1.25, 1).translate(x, y + 9 * s, z));
  };

  // The ground: a plinth over the deck's street rings, with a keel edge.

  arc(m, 0, 110, -.3, 1.2, 0, TAU, 'keel', 'plain');

  // The suite tower: a podium, then ribbon-windowed floors that narrow to a waist and flare again, sixteen keel
  // fins with gold edges on every other one, plain ledges and a balcony slab under every ribbon of windows.

  frustum(22, 22, 1, 24, 'band', 48, TX);
  frustum(23, 23, 23.5, 25.2, 'plain', 48, TX);
  frustum(21, 20, 24.7, 34, 'keel', 48, TX);
  frustum(18, 15.5, 33.5, GAP[0] + .5, 'band', 48, TX);
  frustum(15.5, 17.5, GAP[1] - .5, 384.5, 'band', 48, TX);
  frustum(17.5, 20, 384, 400, 'band', 48, TX);
  for (const y of [100, 300]) { const r = bodyR(y) + 1.6; frustum(r, r, y - 1.5, y + 1.5, 'plain', 48, TX); }
  for (let y = 42.4; y < 384; y += 8) if ([100, 300].every(l => Math.abs(y - l) > 3) && (y < GAP[0] - 3 || y > GAP[1] + 3)) { const r = bodyR(y) + .9; frustum(r, r, y - .2, y + .2, 'plain', 48, TX); }
  for (let k = 0; k < 16; k++) for (const part of [BODY.slice(0, 2), BODY.slice(2)]) {
    const a = (k * 22.5 + 11.25) * D, ring = (d0, d1) => [...part.map(([r, y]) => [r + d1, y]), ...part.map(([r, y]) => [r + d0, y]).reverse()];
    const fx = g => g.translate(TX, 0, 0);
    m.put('keel', tri(fx(new THREE.ExtrudeGeometry(new THREE.Shape(ring(-.6, 1.1).map(([r, y]) => new THREE.Vector2(r, y))), { depth: .9, bevelEnabled: false }).translate(0, 0, -.45).rotateY(-a)), 'keel'));
    if (k % 2) m.put('dim', fx(new THREE.ExtrudeGeometry(new THREE.Shape(ring(1, 1.35).map(([r, y]) => new THREE.Vector2(r, y))), { depth: .45, bevelEnabled: false }).translate(0, 0, -.225).rotateY(-a)));
  }

  // The sky garden at the waist: a lawn round a keel core under a lit soffit, with pods and small trees, ringed by
  // sixteen slim gold columns.

  const [g0, g1] = GAP;
  frustum(20, 20, g0 - .5, g0 + 2, 'plain', 48, TX);
  frustum(20, 20, g1 - 2, g1 + .5, 'plain', 48, TX);
  frustum(8, 8, g0 + 1.5, g1 - 1.5, 'keel', 24, TX);
  frustum(18.5, 18.5, g0 + 1.6, g0 + 2.4, 'lawn', 48, TX);
  for (let k = 0; k < 16; k++) put('dim', new THREE.CylinderGeometry(.3, .3, g1 - g0 - 3.8, 6).translate(...near(k * 22.5 + 11.25, 19.3, (g0 + g1) / 2, TX)));
  for (let k = 0; k < 8; k++) box(m, 1.2, .3, 1.2, ...near(k * 45, 14, g1 - 2.1, TX), 'warm');
  for (let k = 0; k < 6; k++) {
    pod(...near(k * 60 + 30, 13.5, g0 + 2.4, TX), 1.9);
    tree(...near(k * 60, 13.5, g0 + 2.4, TX), .5);
  }

  // Sky pods: seven tranquility chambers on gold-lined arms, climbing the tower in a spiral between its fins.

  for (const [k, y] of [64, 108, 152, 240, 284, 328, 360].entries()) {
    const deg = 45 + k * 45, r = bodyR(y), a = deg * D;
    const arm = new THREE.BoxGeometry(10.5, 1.8, 2.4).translate(r + 4.25, y, 0).rotateY(-a).translate(TX, 0, 0);
    m.put('plain', tri(arm, 'plain'));
    m.put('dim', new THREE.BoxGeometry(8.5, .3, 1).translate(r + 4.75, y - 1, 0).rotateY(-a).translate(TX, 0, 0));
    pod(...near(deg, r + 13, y - 5.2, TX), 4.2, 1.25, true);
  }

  // The sky lounge: a dark drum with gold panes under an overhanging roof.

  frustum(19.5, 19.5, 399.5, 414, 'keel', 48, TX);
  for (let k = 0; k < 18; k++) box(m, 2.8, 9, .5, ...near(k * 20, 19.85, 407, TX), 'dim', -k * 20 * D + Math.PI / 2);
  frustum(21.5, 21.5, 413.5, 416, 'plain', 48, TX);

  // The lantern: a gold globe on a neck inside a cage of sixteen keel ribs, under a spire with a gold tip.

  frustum(4, 4, 415.5, 424, 'plain', 16, TX);
  m.put('dim', new THREE.SphereGeometry(10.5, 32, 16).translate(TX, 433.5, 0));
  for (let k = 0; k < 16; k++) {
    const out = [], inn = [];
    for (let i = 0; i <= 10; i++) {
      const f = i / 10 * Math.PI / 2, c = Math.cos(f), s = Math.sin(f), n = Math.hypot(c / 16, s / 41);
      const r = 4 + 16 * c, y = 415.5 + 41 * s;
      out.push([r, y]); inn.unshift([r - 1.1 * c / 16 / n, y - 1.1 * s / 41 / n]);
    }
    const g = new THREE.ExtrudeGeometry(new THREE.Shape([...out, ...inn].map(([r, y]) => new THREE.Vector2(r, y))), { depth: .9, bevelEnabled: false });
    m.put('keel', tri(g.translate(0, 0, -.45).rotateY(-(k * 22.5 + 11.25) * D).translate(TX, 0, 0), 'keel'));
  }
  frustum(5, 5, 453.5, 459, 'plain', 24, TX);
  frustum(2.4, .3, 458.5, 505, 'plain', 12, TX);
  m.put('warm', new THREE.SphereGeometry(1.4, 12, 8).translate(TX, 505.6, 0));
  m.tips = [[TX, 509, 0, 1.4]];

  // The arrival court at the tower's foot: a gold-trimmed porte-cochere with the hotel's name, a lit doorway, and
  // a drive round a fountain with a gold armillary.

  box(m, 26, 1.4, 30, 63, 12.7, 0, 'plain');
  for (const [w, d, x, z] of [[26, .8, 63, 15], [26, .8, 63, -15], [.8, 30, 50, 0]]) box(m, w, .8, d, x, 12.7, z, 'dim');
  for (const z of [-12, 12]) {
    put('plain', new THREE.CylinderGeometry(.9, .9, 11.1, 10).translate(53, 6.65, z));
    box(m, 2.2, .6, 2.2, 53, 11.6, z, 'dim');
  }
  for (let x = 55; x <= 67; x += 6) for (const z of [-8, 0, 8]) box(m, 1.4, .3, 1.4, x, 11.75, z, 'warm');
  box(m, 1.2, 10, 11, 68, 6.2, 0, 'warm');
  for (const z of [-6.2, 6.2]) box(m, .6, 11.2, .6, 67.1, 6.8, z, 'warm');
  box(m, .6, .6, 13, 67.1, 12.1, 0, 'warm');
  box(m, 1, 4.9, 25, 51, 15.65, 0, 'keel');
  const plate = nameplate('THE ORBITAL', 23.6, 4.2);
  plate.position.set(50.35, 15.8, 0);
  m.group.add(plate);

  const FX = 34;
  disc(m, 13, 19, 1.35, true, 'plain', FX, 0);
  for (const r of [11.5, 10]) put('plain', new THREE.CylinderGeometry(r, r, 1.4, 40, 1, true).translate(FX, 1.7, 0));
  disc(m, 10, 11.5, 2.4, true, 'plain', FX, 0);
  pods.push(new THREE.CircleGeometry(10, 40).rotateX(-Math.PI / 2).translate(FX, 2, 0));
  put('plain', new THREE.CylinderGeometry(1, 1.4, 5.4, 12).translate(FX, 4.5, 0));
  for (const ry of [40, -40, 90]) {
    const g = new THREE.TorusGeometry(5.5, .3, 8, 48);
    m.put('dim', ry === 90 ? g.rotateX(Math.PI / 2).translate(FX, 12.6, 0) : g.rotateY(ry * D).translate(FX, 12.6, 0));
  }
  rod(m, [FX, 7, 0], [FX, 18.1, 0], .22, 'plain');
  m.put('warm', new THREE.SphereGeometry(1.2, 16, 10).translate(FX, 12.6, 0));
  for (let k = 0; k < 16; k++) {
    const b = k / 16 * TAU, x = FX + 19.6 * Math.cos(b), z = 19.6 * Math.sin(b);
    if (x > 47) continue;
    box(m, .6, 1, .6, x, 1.7, z, 'warm');
  }

  // The front lawns between the tower and the pavilions: tree avenues on the diagonals and gold banners.

  for (const s of [-1, 1]) {
    for (const r of [64, 76, 88, 100]) tree(...polar(s * 45, r, 1.2), .85 + rand() * .25);
    for (const deg of [24, 32]) {
      const [x, , z] = polar(s * deg, 104, 0);
      rod(m, [x, 1, z], [x, 24, z], .3, 'plain');
      box(m, .2, 9, 3.2, x, 18, z + s * 1.9, 'dim', -s * deg * D);
    }
  }

  // The tranquility garden in the middle: a glowing dome under gold ribs, a ring of large pods, paths and trees.

  put('lawn', new THREE.CylinderGeometry(34, 34, .6, 48).translate(GX, 1.3, 0));
  pods.push(new THREE.SphereGeometry(8, 32, 12, 0, TAU, 0, Math.PI / 2).translate(GX, 1.4, 0));
  for (let k = 0; k < 6; k++) m.put('dim', new THREE.TorusGeometry(8.15, .25, 6, 32, Math.PI).rotateY(k * 30 * D).translate(GX, 1.4, 0));
  m.put('warm', new THREE.SphereGeometry(.8, 10, 6).translate(GX, 9.9, 0));
  for (let k = 0; k < 4; k++) box(m, 24, .2, 2, ...near(k * 90 + 45, 21.5, 1.65, GX), 'dim', -(k * 90 + 45) * D);
  box(m, 31, .2, 2, 0, 1.65, 0, 'dim');
  for (let k = 0; k < 8; k++) pod(...near(k * 45 + 22.5, 22, 1.6, GX), 3.2, 1.45);
  for (let k = 1; k < 7; k++) tree(...near(k * 45 + 22.5, 29.5, 1.6, GX), .8 + rand() * .2);

  // The pavilions: suites behind terraces, planters and pods on each terrace, small lamps at the edges, keel
  // pilasters on the back wall.

  for (const c of PAVILIONS) {
    const a0 = (c - HALF) * D, a1 = (c + HALF) * D;
    STEPS.forEach(([r0, r1, h], i) => {
      arc(m, r0, r1, .9, h, a0, a1, 'band', 'plain');
      for (const d of [-12, 0, 12]) box(m, 2.4, .9, 7, ...polar(c + d, r1 - (i < 3 ? 2.2 : 6), h + .4), 'lawn', -(c + d) * D);
      pod(...polar(c + (i % 2 ? 6 : -6), (r0 + r1) / 2 - 1, h), 2.2);
      if (i === 3) pod(...polar(c - 6, (r0 + r1) / 2 - 1, h), 2.2);
      for (let d = -15; d <= 15; d += 7.5) box(m, .5, .9, .5, ...polar(c + d, r0 + .5, h + .4), 'warm');
    });
    for (let k = -3; k <= 3; k++) radial(m, (c + k * 5.4) * D, 105.5, 107.5, 25.95, 1.6, 50.1, 'keel');
  }

  // Pods and water: one mesh, its glow breathing over eight seconds.

  const glow = new THREE.Color(0xb89cff), mat = new THREE.MeshBasicMaterial({ color: glow.clone() });
  m.group.add(new THREE.Mesh(mergeGeometries(pods), mat));
  m.own = [mat, plate.material];
  m.tick = t => mat.color.copy(glow).multiplyScalar(1 + .3 * Math.sin(t * TAU / 8));

  at(m, 0, 0, 215);
  K.claims.push({ x: 215, z: 0, r: 125 });
  P('The Orbital Luxury Hotel and Resort', m, [TX, 260, 0], CARD, 1, '', 'Upper deck');
}
