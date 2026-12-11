// The satellites a few kilometers out from Midway Station: the Honeymoon Hilton, Sheer Heaven, two NBN platforms
// and two spin stations. Names and facts from Shadow of the Beanstalk (Midway chapter) and The Worlds of Android
// (p.102). Spin stations turn for a quarter or half g, and some are industrial assembly plants. The Hilton is a
// microgravity hotel whose free spaxies carry ten guests. Sheer Heaven is a small cylinder that spins on its long
// axis for up to half a g, with the best seats at its transparent ends. NBN's platforms carry antenna towers and
// dishes, banks of them aimed at Earth. Every shape, size and position is invented.
//
// The still parts of all satellites merge into one mesh per material key. Each spinning part is a module of its
// own, which station.js turns. The kit holds small glows at least a pixel wide (parts.js WIDE). Any glow key it
// leaves out dims here instead, where its parts get thinner than a pixel, so far lights don't crawl.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as K from '../parts.js';
import { dish, lattice } from './nbn.js';

const { TAU, mod, finish, std, tri, box, ball, cyl, rod, beads, canvasTex, stream } = K;
const PINK = 0xff4fb4, Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);

// Spin rate in rad/s for g gravities at radius r.

const spinFor = (g, r) => Math.sqrt(g * 9.81 / r);

// The thinnest side, in meters, of the features under each glow key. A key's light fades where that side gets
// narrower than about a pixel.

const FADE = { white: .8, warm: 2, neon: 3, lamp: 4.5, green: 4 };

const NOTE = 'Name and facts from Shadow of the Beanstalk. Shape, size and position invented.';
const TEXT = {
  hilton: 'A self-contained zero-G hotel for newlyweds, with gold-plated suction plumbing and velvet grab-loops in '
    + 'the halls. Its automated spaxies carry ten guests free to Midway and the other satellites. Troublemakers are '
    + 'booted at Midway and banned by biometrics.',
  sheer: 'A small cylinder that spins on its long axis for up to half a g, for diners who cannot face zero-G meals. '
    + 'Mid-range to expensive. The priciest seats sit at its transparent ends. Ballrooms for galas and receptions.',
  nbn: 'One of NBN\'s dedicated orbital platforms, covered with antenna towers and dishes that talk to every '
    + 'inhabited corner of the solar system. A sizable private security force keeps runners away.',
  spin: 'Spin gravity, a few kilometers from Midway. Most such stations top out at a quarter or half g. Not all '
    + 'serve tourists: some are industrial orbital assembly plants.',
};

// ---------- helpers ----------

const v = (...a) => new THREE.Vector3(...a);
const put = (m, key, g) => m.put(key, tri(g, key));

// A geometry built along y, stood from p to q.

function span(g, p, q) {
  const a = v(...p), b = v(...q);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(Y, b.clone().sub(a).normalize()));
  return g.translate(...a.add(b).multiplyScalar(.5).toArray());
}
const tube = (m, p, q, r, key, seg = 16) => put(m, key, span(new THREE.CylinderGeometry(r, r, v(...p).distanceTo(v(...q)), seg), p, q));
const band = (m, r, y0, y1, key, seg = 64) => put(m, key, new THREE.CylinderGeometry(r, r, y1 - y0, seg, 1, true).translate(0, (y0 + y1) / 2, 0));
const hoop = (m, r, t, y, key, seg = 64) => put(m, key, new THREE.TorusGeometry(r, t, 6, seg).rotateX(Math.PI / 2).translate(0, y, 0));

// Builds fn(t) into a scratch module, then moves its parts into m through matrix x.

function within(m, x, fn) {
  const t = mod('scratch', { rand: m.rand });
  fn(t);
  for (const [k, list] of Object.entries(t.bins)) for (const g of list) m.put(k, g.applyMatrix4(x));
}

// A square truss along x from x0 to x1, w wide (z) and h deep (y), with a frame and a diagonal on each side
// every bay.

function truss(m, x0, x1, y, z, w, h, bay, r, key = 'keel') {
  const n = Math.max(1, Math.round((x1 - x0) / bay)), C = [[-h, -w], [-h, w], [h, w], [h, -w]].map(([a, b]) => [y + a / 2, z + b / 2]);
  for (const [cy, cz] of C) rod(m, [x0, cy, cz], [x1, cy, cz], r, key);
  for (let i = 0; i <= n; i++) {
    const x = x0 + (x1 - x0) * i / n, x2 = x0 + (x1 - x0) * (i + 1) / n;
    C.forEach(([ay, az], k) => {
      const [by, bz] = C[(k + 1) % 4];
      rod(m, [x, ay, az], [x, by, bz], r * .7, key);
      if (i < n) rod(m, [x, ay, az], [x2, by, bz], r * .5, key);
    });
  }
}

// A flat solar wing lx by lz centered on (x, y, z): panels with gaps across its long side, a spar and edge rails.

function wing(m, panels, x, y, z, lx, lz) {
  const alongX = lx >= lz, L = alongX ? lx : lz, n = Math.max(2, Math.round(L / 14)), pw = (L - (n - 1) * 1.2) / n;
  for (let i = 0; i < n; i++) {
    const o = -L / 2 + pw / 2 + i * (pw + 1.2);
    panels.push(tri(new THREE.BoxGeometry(alongX ? pw : lx, .3, alongX ? lz : pw).translate(x + (alongX ? o : 0), y, z + (alongX ? 0 : o)), 'solar'));
  }
  const e = (s, t) => alongX ? [x + s * lx / 2, y, z + t * lz / 2] : [x + t * lx / 2, y, z + s * lz / 2];
  rod(m, e(-1, 0), e(1, 0), .55, 'keel');
  for (const t of [-1, 1]) rod(m, e(-1, t), e(1, t), .3, 'keel');
}

// A parked spaxi at p, nose along dir: a capsule hull, a lit cabin band and an engine ring.

function spaxi(m, p, dir, key = 'plain') {
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), v(...dir).normalize()), at = v(...p);
  const P = g => g.applyQuaternion(q).translate(at.x, at.y, at.z);
  put(m, key, P(new THREE.CapsuleGeometry(3, 7, 4, 10).rotateZ(Math.PI / 2)));
  m.put('white', P(new THREE.BoxGeometry(4, .8, 6.2).translate(2.2, 1.1, 0)));
  put(m, 'keel', P(new THREE.CylinderGeometry(2.4, 2.9, 1.2, 12).rotateZ(Math.PI / 2).translate(-7.3, 0, 0)));
}

// Dims a material's light where its features, w meters across, get thinner than about a pixel.

function fade(mat, w) {
  mat.onBeforeCompile = s => {
    s.uniforms.uFadeW = { value: w };
    s.vertexShader = 'varying vec3 vFadeP;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n  vFadeP = mvPosition.xyz;');
    s.fragmentShader = 'uniform float uFadeW;\nvarying vec3 vFadeP;\n' + s.fragmentShader.replace('#include <dithering_fragment>',
      'gl_FragColor.rgb *= smoothstep(.5, 1.6, uFadeW / max(length(fwidth(vFadeP)), 1e-4));\n  #include <dithering_fragment>');
  };
  mat.customProgramCacheKey = () => `fade${w}`;
}

// ---------- textures ----------

// Solar cells: dark blue cells in a lighter grid. One tile covers 8 m.

const solarTex = () => canvasTex(128, 128, g => {
  g.fillStyle = '#2a3a5c'; g.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
    const gr = g.createLinearGradient(0, y * 32, 0, y * 32 + 30);
    gr.addColorStop(0, '#16244a'); gr.addColorStop(1, '#0c1630');
    g.fillStyle = gr; g.fillRect(x * 32 + 1, y * 32 + 1, 30, 30);
  }
}, [1 / 8, 1 / 8]);

// Sheer Heaven's ends seen through the glass: dark tiers of tables lit by lamps, mullions and a hub.

const diningTex = r => canvasTex(512, 512, g => {
  const c = 256;
  g.fillStyle = '#06080d'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 6; i++) {
    const rr = 64 + i * 31;
    g.strokeStyle = '#2a2418'; g.lineWidth = 3; g.beginPath(); g.arc(c, c, rr + 14, 0, TAU); g.stroke();
    const n = Math.floor(TAU * rr / 20);
    for (let k = 0; k < n; k++) {
      if (r() < .18) continue;
      const a = (k + r() * .3) * TAU / n, x = c + rr * Math.cos(a), y = c + rr * Math.sin(a);
      g.globalAlpha = .55 + r() * .45;
      g.fillStyle = r() < .12 ? '#ffb0e0' : ['#ffd89a', '#ffe8c0', '#ffc070'][r() * 3 | 0];
      g.beginPath(); g.arc(x, y, 3.2 + r() * 1.6, 0, TAU); g.fill();
    }
    g.globalAlpha = 1;
  }
  g.strokeStyle = '#0b0e14'; g.lineWidth = 5;
  for (let k = 0; k < 12; k++) { const a = k * TAU / 12; g.beginPath(); g.moveTo(c + 40 * Math.cos(a), c + 40 * Math.sin(a)); g.lineTo(c + 252 * Math.cos(a), c + 252 * Math.sin(a)); g.stroke(); }
  g.fillStyle = '#1c222c'; g.beginPath(); g.arc(c, c, 40, 0, TAU); g.fill();
  g.strokeStyle = '#ffd89a'; g.globalAlpha = .7; g.lineWidth = 3; g.beginPath(); g.arc(c, c, 44, 0, TAU); g.stroke();
}, [1, 1]);

// The Hilton atrium's belt, wrapped twice round: pink glass panes in dark mullions, and the hotel's name twice
// per wrap on a dark band.

const atriumTex = () => canvasTex(1024, 256, g => {
  g.fillStyle = '#9c2f6c'; g.fillRect(0, 0, 1024, 256);
  for (let x = 0; x < 1024; x += 64) for (let y = 0; y < 256; y += 64) { g.fillStyle = `rgba(255,150,210,${.04 + (x * 7 + y * 3) % 5 * .03})`; g.fillRect(x, y, 64, 64); }
  g.fillStyle = '#1a0c14';
  for (let x = 0; x < 1024; x += 64) g.fillRect(x, 0, 6, 256);
  for (const y of [0, 62, 194, 250]) g.fillRect(0, y, 1024, 6);
  g.fillStyle = '#0b0710'; g.fillRect(0, 96, 1024, 64);
  g.font = '700 50px "DIN Condensed", "Arial Narrow", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#ffc6e8';
  for (const x of [256, 768]) g.fillText('HONEYMOON HILTON \u2665', x, 130);
}, [2, 1]);

// ---------- the Honeymoon Hilton ----------

// No spin, since it sells zero-G. A spine carries a pink glass atrium in gold hoops, two rings of suite pods with
// big round windows, a gold crown, solar wings above and a spaxi dock below, where three of its free spaxies wait.

function hilton(s, panels, signs) {
  cyl(s, 6, 6, -150, 132, 'plain');
  for (let y = -135; y <= 120; y += 15) if (Math.abs(y) > 40 && Math.abs(Math.abs(y) - 62) > 10) cyl(s, 7.2, 7.2, y - .8, y + .8, 'keel');

  // The atrium: gold poles, windowed upper and lower decks, and a belt of pink glass with the hotel's name, parted
  // by gold hoops.

  const zone = (t0, t1, seg = 24) => new THREE.SphereGeometry(33, 72, seg, 0, TAU, t0 * Math.PI / 180, (t1 - t0) * Math.PI / 180);
  for (const [t0, t1, key] of [[0, 28, 'gold'], [28, 69, 'hull'], [111, 152, 'hull'], [152, 180, 'gold']]) put(s, key, zone(t0, t1, 8));
  signs.push(zone(69, 111, 8));
  for (const lat of [-62, -42, -21, 21, 42, 62]) { const a = lat * Math.PI / 180; hoop(s, 33.4 * Math.cos(a), .9, 33.4 * Math.sin(a), 'gold'); }
  for (const sy of [-1, 1]) cyl(s, 12, 12, sy > 0 ? 30 : -38, sy > 0 ? 38 : -30, 'gold');

  // Two suite rings: a corridor torus on four spokes, twelve pods on necks, each with a window cap and a gold rim.

  for (const y of [-62, 62]) {
    put(s, 'band', new THREE.TorusGeometry(56, 4.5, 12, 72).rotateX(Math.PI / 2).translate(0, y, 0));
    hoop(s, 56, 1.2, y + 4.6, 'gold', 72);
    for (let k = 0; k < 4; k++) { const a = (k + .5) * TAU / 4, c = Math.cos(a), sn = Math.sin(a); tube(s, [6.5 * c, y, 6.5 * sn], [52 * c, y, 52 * sn], 2.2, 'keel', 10); }
    for (let k = 0; k < 12; k++) {
      const a = (k + (y > 0 ? .5 : 0)) * TAU / 12, c = Math.cos(a), sn = Math.sin(a), R = 72, r = 9;
      ball(s, r, R * c, y, R * sn, 'hull');
      tube(s, [60 * c, y, 60 * sn], [(R - r + .6) * c, y, (R - r + .6) * sn], 2.6, 'plain', 12);
      const cap = new THREE.SphereGeometry(r + .25, 24, 6, 0, TAU, 0, .5).rotateZ(-Math.PI / 2);
      s.put(y < 0 && k % 3 === 0 ? 'neon' : 'lamp', cap.rotateY(-a).translate(R * c, y, R * sn));
      const rim = (r + .25) * Math.sin(.5), off = (r + .25) * Math.cos(.5);
      put(s, 'gold', new THREE.TorusGeometry(rim, .45, 6, 32).rotateY(Math.PI / 2).translate(off, 0, 0).rotateY(-a).translate(R * c, y, R * sn));
    }
  }

  // The crown: a hull drum with a pink band, a gold spire and a pink lamp at its tip.

  cyl(s, 12, 12, 116, 130, 'hull');
  band(s, 12.3, 121.5, 124.5, 'neon', 48);
  put(s, 'gold', new THREE.ConeGeometry(9, 36, 32).translate(0, 130.3 + 18, 0));
  put(s, 'neon', new THREE.SphereGeometry(2.4, 12, 8).translate(0, 168.5, 0));

  // Solar wings on a beam, red lamps at their tips.

  box(s, 204, 2, 2, 0, 100, 0, 'keel');
  for (const sx of [-1, 1]) wing(s, panels, sx * 57, 100, 0, 86, 24);
  s.tips.push([-103, 100, 0, 1.2], [103, 100, 0, 1.2]);

  // Radiators under the lower ring, then the dock: a hull drum with three cradles, a spaxi in each.

  for (const sx of [-1, 1]) box(s, 40, 24, .6, sx * 28, -95, 0, 'plain');
  cyl(s, 16, 16, -138, -116, 'hull');
  for (const y of [-136, -118]) cyl(s, 17, 17, y - 1, y + 1, 'keel');
  put(s, 'keel', new THREE.CylinderGeometry(16, 6, 12, 32).translate(0, -144.2, 0));
  for (let k = 0; k < 3; k++) {
    const a = k * TAU / 3 + .4, c = Math.cos(a), sn = Math.sin(a);
    tube(s, [15 * c, -127, 15 * sn], [27 * c, -127, 27 * sn], 1.6, 'keel', 8);
    box(s, 6, 1.2, 7, 27 * c, -130.6, 27 * sn, 'keel', -a);
    spaxi(s, [34 * c, -127, 34 * sn], [c, 0, sn]);
    beads(s, [17.5 * c, -123.8, 17.5 * sn], [26 * c, -123.8, 26 * sn], 4, .8, 'white');
  }
}

// ---------- Sheer Heaven ----------

// A drum 32 m in radius that spins on its long axis (local y) for half a g at the hull. Hull windows, a ballroom
// belt, ribs and lamp strips turn with it, so the spin shows. Its domed ends are glass over tiers of tables. A
// still axle at one end holds the spaxi dock.

const SR = 32, SH = 55;

function sheer(s, d, ends) {
  band(d, SR, -SH, SH, 'hull');
  band(d, SR + 2.5, -12, 12, 'band');
  for (const y of [-12, 12]) { K.disc(d, SR - .4, SR + 2.5, y, y > 0, 'keel'); hoop(d, SR + 2.6, .9, y + Math.sign(y) * .5, 'keel'); }
  for (let k = 0; k < 12; k++) put(d, 'keel', new THREE.BoxGeometry(1.6, 2 * SH - 4, 1.6).translate(SR + .3, 0, 0).rotateY(k * TAU / 12));
  for (let k = 0; k < 3; k++) for (const sy of [-1, 1]) {
    d.put('warm', new THREE.BoxGeometry(.4, 38, 2).translate(SR + .4, sy * 34, 0).rotateY((4 * k + .5) * TAU / 12));
  }
  for (const y of [-SH, SH]) hoop(d, SR, 2.2, y, 'keel', 72);

  // The ends: shallow domes, 6 m proud, with the dining room's texture laid flat across them.

  const rb = SR - .5, bulge = 6, Rs = (rb * rb + bulge * bulge) / (2 * bulge), th = Math.asin(rb / Rs);
  for (const sy of [-1, 1]) {
    const g = new THREE.SphereGeometry(Rs, 64, 8, 0, TAU, 0, th).translate(0, SH + bulge - Rs, 0);
    if (sy < 0) g.rotateX(Math.PI);
    const p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, .5 + p.getX(i) / (2 * rb), .5 + sy * p.getZ(i) / (2 * rb));
    ends.push(g);
  }

  // The still axle: a dock at -y with a spaxi nosed in and white lead lights, a short cap at +y.

  cyl(s, 4.5, 4.5, -84, -58, 'plain');
  cyl(s, 8, 8, -86, -78, 'keel');
  for (let k = 0; k < 6; k++) { const a = k * TAU / 6; box(s, 1.2, 1.2, 1.2, 8.7 * Math.cos(a), -82, 8.7 * Math.sin(a), 'white'); }
  spaxi(s, [0, -92.9, 0], [0, 1, 0]);
  cyl(s, 3.5, 3.5, 58, 65, 'keel');
  box(s, 1.4, 1.4, 1.4, 0, 66, 0, 'white');
  s.tips.push([0, -82, 9.5, 1]);
}

// ---------- NBN platforms ----------

// A box truss L long under a deck. A control and security block stands at its middle with a lit hangar and two
// security cutters. Lattice towers and dishes aimed at the Moon, Mars and the Belt cover the deck. A bank of big
// dishes hangs under it, aimed at Earth. Solar wings reach out from both ends.

function platform(s, bowls, panels, L, r) {
  const top = 7.35;
  truss(s, -L / 2, L / 2, 0, 0, 26, 12, 16, .55);
  box(s, L, .8, 24, 0, 6.95, 0, 'keel');
  for (const sz of [-1, 1]) beads(s, [-L / 2 + 4, top + .5, sz * 11.4], [L / 2 - 4, top + .5, sz * 11.4], 10, .7, 'white');

  // The block: two lit levels, an amber crown band, roof plant and a hangar with a lit mouth.

  box(s, 50, 20, 30, 0, 17, 0, 'hull');
  box(s, 40, 8.3, 24, 0, 30.85, 0, 'band');
  box(s, 41, 2.4, 25, 0, 33.4, 0, 'warm');
  for (const [x, z, w, h] of [[-10, -4, 8, 4], [6, 5, 10, 3], [14, -6, 6, 5]]) box(s, w, h, w, x, 34.8 + h / 2, z, 'plain');
  box(s, 26, 14, 26, -40, 14, 0, 'keel');
  box(s, 20, 9, .4, -40, 12.5, 13.3, 'lamp');
  for (const sz of [-1, 1]) {
    tube(s, [-40, 10, sz * 13], [-40, 10, sz * 22], 1, 'keel', 8);
    spaxi(s, [-40, 10, sz * 26.5], [1, 0, 0], 'keel');
  }

  // Lattice towers, each with antenna arms and a white lamp; the two tallest carry red beacons.

  const towers = [];
  for (let x = -L / 2 + 22; x < L / 2 - 10; x += 34 + r() * 22) if (Math.abs(x) > 34 && Math.abs(x + 40) > 20) towers.push([x, (r() - .5) * 10, 38 + r() * 50]);
  const tall = [...towers].sort((a, b) => b[2] - a[2]).slice(0, 2);
  for (const t of towers) {
    const [x, z, h] = t;
    lattice(K, s, x, z, top, top + h, 3.6, 1.1, 3, 8, .4);
    for (const f of [.6, .82]) rod(s, [x - 7, top + h * f, z], [x + 7, top + h * f, z], .25, 'keel');
    rod(s, [x, top + h, z], [x, top + h + 9, z], .3, 'keel');
    if (tall.includes(t)) s.tips.push([x, top + h + 10, z, 1.2]);
    else box(s, 1, 1, 1, x, top + h + 9.6, z, 'white');
  }

  // Dishes on the deck, clear of the towers and the block.

  for (let x = -L / 2 + 16; x < L / 2 - 12; x += 18) {
    if (Math.abs(x) < 36 || Math.abs(x + 40) < 22 || towers.some(([tx]) => Math.abs(tx - x) < 13)) continue;
    const R = 6 + r() * 4;
    dish(K, s, bowls, [x, top, (r() - .5) * 4], R, 20 + r() * 50, r() * 360);
  }

  // The Earth bank under the truss, then the solar wings.

  for (let x = -L / 2 + 30; x <= L / 2 - 30; x += (L - 60) / 4) dish(K, s, bowls, [x, -6.55, 0], 15, -88, 90, true);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    wing(s, panels, sx * (L / 2 - 14), 0, sz * 54, 24, 80);
    rod(s, [sx * (L / 2 - 14), 0, sz * 13], [sx * (L / 2 - 14), 0, sz * 94], .7, 'keel');
  }
}

// ---------- spin stations ----------

// A wheel of n pressure hulls on radius R in the local xy plane, end to end with keel collars, on four spokes from
// a hub. It spins round local z. Every fifth hull is a farm with a green-lit glass belt.

function wheel(w, R, n, hr, farms) {
  const seg = TAU / n, len = 2 * R * Math.sin(seg / 2) - 9;
  for (let k = 0; k < n; k++) {
    const a = k * seg, c = Math.cos(a), sn = Math.sin(a), b = a + seg / 2;
    tube(w, [R * c + sn * len / 2, R * sn - c * len / 2, 0], [R * c - sn * len / 2, R * sn + c * len / 2, 0], hr, 'hull', 24);
    tube(w, [R * Math.cos(b) + Math.sin(b) * 6, R * Math.sin(b) - Math.cos(b) * 6, 0], [R * Math.cos(b) - Math.sin(b) * 6, R * Math.sin(b) + Math.cos(b) * 6, 0], hr * .65, 'keel', 16);
    if (farms && k % 5 === 2) for (const f of [-.3, -.1, .1, .3]) {
      const t0 = len * f - 2.5, t1 = len * f + 2.5;
      put(w, 'green', span(new THREE.CylinderGeometry(hr + .35, hr + .35, 5, 24, 1, true), [R * c - sn * t0, R * sn + c * t0, 0], [R * c - sn * t1, R * sn + c * t1, 0]));
    }
  }
  put(w, 'keel', new THREE.TorusGeometry(R - hr - 3, 1.1, 6, 96));
  for (let k = 0; k < 4; k++) {
    const a = (k + .5) * TAU / 4, c = Math.cos(a), sn = Math.sin(a);
    tube(w, [21 * c, 21 * sn, 0], [(R - hr + 1) * c, (R - hr + 1) * sn, 0], 3.4, 'plain', 12);
    for (const z of [-5, 5]) rod(w, [21 * c, 21 * sn, z], [(R - hr - 2) * c, (R - hr - 2) * sn, z], .6, 'keel');
  }
  tube(w, [0, 0, -18], [0, 0, 18], 20, 'hull', 32);
  for (const z of [-16, 16]) tube(w, [0, 0, z - 1], [0, 0, z + 1], 21, 'keel', 32);
}

// The still mast along local z through the hub, from its tail to a dock with a spaxi nosed in. Radiators and
// solar wings sit at zRad and zWing, and a red lamp at the tail unless tip is false.

function mast(s, panels, zTail, zDock, zWing, zRad, tip = true) {
  const f = Math.sign(zDock - zTail);
  tube(s, [0, 0, zTail], [0, 0, zDock], 6, 'plain');
  tube(s, [0, 0, zDock], [0, 0, zDock + f * 8], 10, 'keel', 24);
  for (let k = 0; k < 6; k++) { const a = k * TAU / 6; box(s, 1.2, 1.2, 1.2, 10.8 * Math.cos(a), 10.8 * Math.sin(a), zDock + f * 6, 'white'); }
  spaxi(s, [0, 0, zDock + f * 14.9], [0, 0, -f]);
  for (const sy of [-1, 1]) box(s, .6, 34, 30, 0, sy * 23, zRad, 'plain');
  for (const sx of [-1, 1]) wing(s, panels, sx * 50, 0, zWing, 80, 26);
  box(s, 186, 1.6, 1.6, 0, 0, zWing, 'keel');
  if (tip) s.tips.push([0, 0, zTail - f * 2, 1.2]);
}

// The industrial station's yard: a cage of four trusses along +z holding a hull half plated, under work lamps.

function yard(s, z0, z1) {
  const H = 34;
  for (const [x, y] of [[-H, -H], [H, -H], [H, H], [-H, H]]) beads(s, [x * 1.08, y * 1.08, z0], [x * 1.08, y * 1.08, z1], 15, 1, 'white');
  for (const [x, y] of [[-H, -H], [H, -H], [H, H], [-H, H]]) within(s, new THREE.Matrix4().makeTranslation(x, y, 0).multiply(new THREE.Matrix4().makeRotationY(-Math.PI / 2)), t => truss(t, z0, z1, 0, 0, 4, 4, 10, .4, 'plain'));
  for (let z = z0; z <= z1 + .1; z += (z1 - z0) / 4) {
    const C = [[-H, -H], [H, -H], [H, H], [-H, H]];
    C.forEach(([x, y], k) => rod(s, [x, y, z], [...C[(k + 1) % 4], z], .6, 'plain'));
  }
  const zm = (z0 + z1) / 2;
  tube(s, [0, 0, zm], [0, 0, z1 - 24], 14, 'band', 32);
  put(s, 'plain', new THREE.ConeGeometry(14, 22, 32).rotateX(Math.PI / 2).translate(0, 0, z1 - 24 + 11.1));
  for (let z = z0 + 16; z < zm; z += 8) put(s, 'keel', new THREE.TorusGeometry(14, .6, 6, 40).translate(0, 0, z));
  for (let k = 0; k < 8; k++) { const a = k * TAU / 8; rod(s, [14 * Math.cos(a), 14 * Math.sin(a), z0 + 16], [14 * Math.cos(a), 14 * Math.sin(a), zm], .45, 'keel'); }
  for (const sx of [-1, 1]) tube(s, [sx * 7, 0, z0 + 6], [sx * 7, 0, z0 + 16], 6, 'keel', 16);
  rod(s, [-H, H, zm - 20], [H, H, zm - 20], 1.2, 'keel');
  box(s, 6, 4, 6, 8, H - 3, zm - 20, 'keel');
  rod(s, [8, H - 5, zm - 20], [8, 15, zm - 20], .3, 'keel');
  for (const [x, y, z] of [[-H, -H, z0 + 30], [H, H, z0 + 30], [H, -H, z1 - 30], [-H, H, z1 - 30], [H, H, zm], [-H, -H, zm]]) box(s, 5, 5, 3, x * .9, y * .9, z, 'lamp');
}

// ---------- assembly ----------

// tex brings the station's textures ({ win, plate, ribbon, marks }), tipMat its beacon material and dishMat its
// dish white. Returns the group, each satellite's still group (for the spaxi routes and the places), the spinning
// parts as [object, axis, rad/s] and the places.

export function satellites({ tex, tipMat, dishMat }) {
  const r = stream(0x5a7e111e), group = new THREE.Group(), modules = [], bowls = [], panels = [], ends = [], signs = [];
  const still = (name, pos, quat) => {
    const m = mod(name, { shared: 'satellites', accent: PINK, rand: r });
    m.tips = [];
    m.group.position.set(...pos);
    if (quat) m.group.quaternion.copy(quat);
    m.group.updateMatrix();
    group.add(m.group); modules.push(m);
    return m;
  };
  const spinner = (name, parent) => {
    const m = mod(name, { open: false, accent: PINK, rand: r });
    parent.group.add(m.group); modules.push(m);
    return m;
  };

  // Each still module's bowls and panels move into the group's frame.

  const own = (m, fn) => {
    const b = [], p = [];
    fn(b, p);
    for (const g of b) bowls.push(g.applyMatrix4(m.group.matrix));
    for (const g of p) panels.push(g.applyMatrix4(m.group.matrix));
  };

  const h = still('Honeymoon Hilton', [1500, -450, -1250]);
  own(h, (b, p) => hilton(h, p, signs));

  const q = (from, ...to) => new THREE.Quaternion().setFromUnitVectors(from, v(...to).normalize());
  const sh = still('Sheer Heaven', [-1750, 250, -1300], q(Y, .95, .1, .3)), drum = spinner('Sheer Heaven drum', sh);
  sheer(sh, drum, ends);

  const nb = [[[-2150, -650, 900], 300, -.35], [[1900, 560, 1550], 240, .9]].map(([pos, L, ry]) => {
    const m = still('NBN platform', pos, new THREE.Quaternion().setFromAxisAngle(Y, ry));
    own(m, (b, p) => platform(m, b, p, L, r));
    return m;
  });

  const w0 = still('Spin habitat', [2150, 150, -1450], q(Z, -1, .3, .6)), wh0 = spinner('Spin habitat wheel', w0);
  wheel(wh0, 170, 20, 11, true);
  own(w0, (b, p) => mast(w0, p, -120, 95, -98, -60));

  const w1 = still('Assembly plant', [-2250, -350, -450], q(Z, -1, .5, .6)), wh1 = spinner('Assembly plant wheel', w1);
  wheel(wh1, 110, 12, 8, false);
  own(w1, (b, p) => mast(w1, p, 40, -75, -50, -50, false));
  yard(w1, 30, 210);

  const kit = finish(modules, { tex, tipMat });

  // Glows the kit does not widen fade by pixel size. Custom meshes: dish bowls, solar wings, Sheer Heaven's glass
  // ends and the Hilton's belt.

  for (const mats of new Set(modules.map(m => m.mats))) for (const [k, w] of Object.entries(FADE)) if (mats[k] && !K.WIDE?.includes(k)) fade(mats[k], w);
  const sm = h.mats;
  sm.lamp.color.setHex(0xffd8a8).multiplyScalar(1.2); sm.white.color.setScalar(1.8); sm.neon.color.setHex(PINK).multiplyScalar(2.6); 
  wh0.mats.green.color.setHex(0x7dff6a).multiplyScalar(.6);
  const bowlMat = dishMat.clone();
  bowlMat.side = THREE.DoubleSide; bowlMat.color.setHex(0xc4ccd6); bowlMat.emissive = new THREE.Color(0x8a96a8); bowlMat.emissiveIntensity = .08;
  const solarMat = std(0xffffff, { map: solarTex(), metalness: .55, roughness: .38, emissive: 0x0a1226 });
  const endMat = new THREE.MeshBasicMaterial({ map: diningTex(r), color: new THREE.Color().setScalar(1.7) });

  // The Hilton's pink glass belt and name.

  const signMat = new THREE.MeshBasicMaterial({ map: atriumTex(), color: new THREE.Color().setScalar(2) });
  signs[0].applyMatrix4(h.group.matrix);
  for (const [list, mat, parent] of [[bowls, bowlMat, group], [panels, solarMat, group], [ends, endMat, drum.group], [signs, signMat, group]]) {
    const mesh = new THREE.Mesh(mergeGeometries(list), mat);
    mesh.userData.static = true;
    parent.add(mesh);
  }

  // Card views look back at Midway past the satellite. The NBN platform's shows its Earth bank from below.

  const view = (o, dist, pol = 1.3) => ({ dist, pol, az: Math.atan2(o.position.z, o.position.x) + .45 });
  const hilton_ = h.group, sheer_ = sh.group, platforms = nb.map(m => m.group), wheels = [w0.group, w1.group];
  return {
    group, kit, hilton: hilton_, sheer: sheer_, platforms, wheels,
    spin: [[drum.group, 'y', spinFor(.5, SR)], [wh0.group, 'z', spinFor(.25, 170)], [wh1.group, 'z', spinFor(.25, 110)]],
    places: [
      { name: 'Honeymoon Hilton', at: hilton_.position.clone(), text: TEXT.hilton, note: NOTE, pri: 1, district: 'Satellites', view: view(hilton_, 500, 1.45) },
      { name: 'Sheer Heaven', at: sheer_.position.clone(), text: TEXT.sheer, note: NOTE, pri: 1, district: 'Satellites', view: view(sheer_, 360) },
      { name: 'NBN platform', at: platforms[0].position.clone(), text: TEXT.nbn, note: NOTE, pri: 1, district: 'Satellites', view: view(platforms[0], 420, 1.75) },
      { name: 'Spin habitat', at: wheels[0].position.clone(), text: TEXT.spin, note: NOTE, pri: 1, district: 'Satellites', view: view(wheels[0], 760) },
    ],
  };
}
