// NBN's half of the deck: the Branch Office with its geodesic lobby and media tower, dish farms on the deck and
// dishes under the rim. Names and facts from Shadow of the Beanstalk: NBN fills about half the station, and its
// lobby is a geodesic sphere twenty-four meters across with a holo at its center. Everything else is invented:
// the tower's shape, its screens and tickers, the studios, the masts, the logo, the headlines and the farms.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const LOBBY = 'NBN fills about half the station. Its lobby is a geodesic sphere twenty-four meters across.';
const ARRAYS = 'Dishes and towers that talk to every inhabited corner of the solar system.';
const D = Math.PI / 180;

// Ticker headlines, all invented.

const NEWS = ['NBN: MAKING NEWS', 'CLIMBER TRAFFIC ON SCHEDULE AT MIDWAY DOWN', 'LUNA SHUTTLE 3 CLEARED FOR MIDWAY UP', 'HELIUM-3 UP 2.1 PERCENT',
  'RAIN OVER NEW ANGELES THROUGH MIDNIGHT', 'MARS RELAY BACK ONLINE', 'NBN: MAKING NEWS', 'CASINO GRANDE JACKPOT UNCLAIMED FOR NINE DAYS'];

// ---------- screens ----------

// NBN's mark, invented: an amber ring cut by three bars, with the name across it.

function logo(g, x, y, s) {
  g.save(); g.translate(x, y);
  g.fillStyle = '#0a0d14'; g.beginPath(); g.arc(0, 0, s * .48, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#ffb43f'; g.lineWidth = s * .07; g.beginPath(); g.arc(0, 0, s * .4, 0, Math.PI * 2); g.stroke();
  g.fillStyle = '#ffb43f';
  for (const dy of [-.2, 0, .2]) g.fillRect(-s * .46, dy * s - s * .025, s * .92, s * .05);
  g.fillStyle = '#0a0d14'; g.fillRect(-s * .3, -s * .12, s * .6, s * .24);
  g.fillStyle = '#ffffff'; g.font = `900 ${s * .22 | 0}px Arial, Helvetica, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('NBN', 0, s * .01);
  g.restore();
}

// The screen atlas: four tall slides side by side on top, four logos along the bottom. Shifting the texture by a
// quarter moves every screen on to its next slide.

function atlas() {
  const c = document.createElement('canvas');
  c.width = c.height = 1024;
  const g = c.getContext('2d'), A = '#ffb43f', W = '#f4f1ea', font = (s, w = 800) => `${w} ${s}px Arial, Helvetica, sans-serif`;
  g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 1024);
  for (let k = 0; k < 4; k++) {
    g.save(); g.translate(k * 256, 0);
    const bg = g.createLinearGradient(0, 0, 0, 768);
    bg.addColorStop(0, ['#14264f', '#2a0d12', '#071c2c', '#101a2c'][k]); bg.addColorStop(1, '#04070e');
    g.fillStyle = bg; g.fillRect(8, 8, 240, 752);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    if (k === 0) {
      logo(g, 128, 150, 200);
      g.fillStyle = W; g.font = font(30); g.fillText('MAKING', 128, 300); g.fillText('NEWS', 128, 336);
      for (let i = 0; i < 7; i++) { g.fillStyle = i % 3 ? '#2d4378' : A; g.fillRect(28, 400 + i * 48, 120 + (i * 37 % 80), 26); }
    } else if (k === 1) {
      g.fillStyle = '#e0302a'; g.fillRect(24, 28, 84, 34); g.fillStyle = W; g.font = font(24); g.fillText('LIVE', 66, 46);
      g.fillStyle = '#6a3c2c'; g.beginPath(); g.arc(128, 300, 70, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.ellipse(128, 520, 110, 120, 0, Math.PI, 0); g.fill();
      g.fillStyle = A; g.fillRect(8, 560, 240, 70); g.fillStyle = '#0a0d14'; g.font = font(26); g.fillText('BEANSTALK', 128, 586); g.fillText('LIVE', 128, 614);
      g.fillStyle = '#d8dde8'; for (let i = 0; i < 3; i++) g.fillRect(28, 660 + i * 30, 200 - i * 40, 12);
    } else if (k === 2) {
      const e = g.createRadialGradient(110, 470, 20, 128, 500, 150);
      e.addColorStop(0, '#7fd0ff'); e.addColorStop(.6, '#1f6aa8'); e.addColorStop(1, '#0a2a4c');
      g.fillStyle = e; g.beginPath(); g.arc(128, 520, 150, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#3f8a4a'; g.beginPath(); g.ellipse(90, 480, 40, 60, .4, 0, Math.PI * 2); g.fill();
      g.fillStyle = A; g.fillRect(126, 60, 4, 300); g.fillRect(110, 190, 36, 10);
      g.fillStyle = W; g.font = font(28); g.fillText('EARTH FEED', 128, 720);
    } else {
      g.strokeStyle = '#25385e'; g.lineWidth = 2;
      for (let y = 140; y < 640; y += 50) { g.beginPath(); g.moveTo(20, y); g.lineTo(236, y); g.stroke(); }
      g.strokeStyle = A; g.lineWidth = 6; g.beginPath();
      for (let i = 0; i <= 12; i++) g.lineTo(20 + i * 18, 520 - i * 22 + (i % 3 ? 40 : -30));
      g.stroke();
      g.fillStyle = W; g.font = font(32); g.fillText('He-3', 128, 80); g.fillStyle = '#5ee07a'; g.font = font(40); g.fillText('+2.1%', 128, 690);
    }
    g.restore();
  }
  for (let k = 0; k < 4; k++) logo(g, k * 256 + 128, 768 + 128, 236);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8;
  return t;
}

// The ticker strip: the headlines in one seamless loop, amber on dark.

function ticker() {
  const c = document.createElement('canvas'), g = c.getContext('2d'), font = '700 36px Arial, Helvetica, sans-serif';
  g.font = font;
  const line = NEWS.join('   ◆   ') + '   ◆   ';
  c.width = Math.ceil(g.measureText(line).width); c.height = 64;
  g.fillStyle = '#120a02'; g.fillRect(0, 0, c.width, 64);
  g.fillStyle = '#3a2408'; g.fillRect(0, 0, c.width, 4); g.fillRect(0, 60, c.width, 4);
  g.font = font; g.fillStyle = '#ffc469'; g.textBaseline = 'middle'; g.fillText(line, 0, 34);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8;
  return { t, aspect: c.width / 64 };
}

// A w by h panel facing +z, showing the atlas between u0, v0 and u1, v1.

function panel(w, h, u0, v0, u1, v1) {
  const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0));
  return g;
}

// ---------- structure ----------

// A lattice mast: legs on a circle of radius r0 at y0 that narrows to r1 at y1, with rings and diagonals. Legs
// and rings take the key lit. Without a lit key, warm lamps mark every other ring.

export function lattice(K, m, x, z, y0, y1, r0, r1, legs = 3, step = 10, leg = .5, lit = '') {
  const pt = (k, y) => { const r = r0 + (r1 - r0) * (y - y0) / (y1 - y0), a = (k / legs + .125) * Math.PI * 2; return [x + r * Math.cos(a), y, z + r * Math.sin(a)]; };
  for (let k = 0; k < legs; k++) K.rod(m, pt(k, y0), pt(k, y1), leg, lit || 'keel');
  for (let y = y0 + step, i = 0; y < y1 - 1; y += step, i++) for (let k = 0; k < legs; k++) {
    K.rod(m, pt(k, y), pt(k + 1, y), leg * .5, lit || 'keel');
    K.rod(m, pt(k, y - step), pt(k + 1, y), leg * .4, 'keel');
    if (!lit && i % 2) K.box(m, leg * 2.2, leg * 2.2, leg * 2.2, ...pt(k, y), 'warm');
  }
}

// A gantry from deck point p to q at height h: posts, a box truss with lit top chords, a cable tray on top and
// amber markers. With join set, it starts on another gantry's post and adds none there.

function gantry(K, m, p, q, h, join = false) {
  const dx = q[0] - p[0], dz = q[2] - p[2], len = Math.hypot(dx, dz), ux = dx / len, uz = dz / len, ry = -Math.atan2(dz, dx);
  const at = (s, side, y) => [p[0] + ux * s - uz * side * 1.6, y, p[2] + uz * s + ux * side * 1.6];
  const n = Math.max(1, Math.round(len / 6)), lo = h - 2.2;
  for (const side of [-1, 1]) for (const y of [lo, h]) K.rod(m, at(0, side, y), at(len, side, y), .22, y === h ? 'dim' : 'keel');
  for (let i = 0; i <= n; i++) for (const side of [-1, 1]) {
    K.rod(m, at(len * i / n, side, lo), at(len * i / n, side, h), .16, 'keel');
    if (i < n) K.rod(m, at(len * i / n, side, lo), at(len * (i + 1) / n, side, h), .14, 'keel');
  }
  const posts = Math.max(1, Math.round(len / 28));
  for (let i = join ? 1 : 0; i <= posts; i++) { const [x, , z] = at(len * i / posts, 0, 0); K.box(m, 1.2, lo + .2, 1.2, x, lo / 2, z, 'keel', ry); }
  K.box(m, len, .5, 2.6, (p[0] + q[0]) / 2, h + .45, (p[2] + q[2]) / 2, 'plain', ry);
  K.beads(m, [p[0], h + .95, p[2]], [q[0], h + .95, q[2]], 14, .5, 'warm');
}

// A dish of radius R whose mount stands on (x, y, z), or hangs from it when hang is set. Its bore points at
// elevation el and azimuth az in degrees (x = cos az, z = sin az). The bowl goes to bowls for the shared white
// material, or with no bowls into m as a closed plain shell. The mount goes into m. Returns the feed's tip.

export function dish(K, m, bowls, [x, y, z], R, el, az, hang = false) {
  const f = .7 * R, d = .12 * R, hp = .85 * R + 1.5, seg = R > 12 ? 40 : R > 6 ? 28 : 18, py = hang ? y - hp : y + hp;
  const turn = new THREE.Matrix4().makeRotationY(Math.PI / 2 - az * D);
  const T = r => new THREE.Matrix4().makeTranslation(x, py, z).multiply(r);
  const bore = T(turn.clone().multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2 - el * D)));
  const yoke = T(hang ? turn.clone().multiply(new THREE.Matrix4().makeRotationX(Math.PI)) : turn);
  const put = (g, key, M) => m.put(key, K.tri(g.applyMatrix4(M), key));
  const p = (r, y0) => new THREE.Vector3(r, y0, 0);
  const surf = r => d + r * r / (4 * f);

  const pts = [];
  if (bowls) {
    for (let i = 0; i <= 8; i++) { const r = R * i / 8; pts.push(new THREE.Vector2(r, surf(r))); }
    bowls.push(new THREE.LatheGeometry(pts, seg).applyMatrix4(bore));
  } else {
    for (let i = 8; i >= 0; i--) pts.push(new THREE.Vector2(R * i / 8, surf(R * i / 8)));
    for (let i = 0; i <= 8; i++) pts.push(new THREE.Vector2(R * i / 8, surf(R * i / 8) - .05 * R));
    put(new THREE.LatheGeometry(pts, seg), 'plain', bore);
  }
  if (R > 6) put(new THREE.TorusGeometry(R, Math.max(.12, .018 * R), 6, seg).rotateX(Math.PI / 2).translate(0, surf(R), 0), 'keel', bore);
  put(new THREE.CylinderGeometry(.15 * R, .1 * R, .32 * R, 12).translate(0, d - .14 * R, 0), 'keel', bore);
  put(new THREE.CylinderGeometry(.05 * R, .09 * R, .16 * R, 10).translate(0, d + .82 * f, 0), 'plain', bore);
  for (let k = 0; k < 4; k++) {
    const a = (k * 90 + 45) * D, r = .95 * R;
    const rim = new THREE.Vector3(r * Math.cos(a), surf(r), r * Math.sin(a)).applyMatrix4(bore), top = new THREE.Vector3(0, d + .74 * f, 0).applyMatrix4(bore);
    K.rod(m, rim.toArray(), top.toArray(), Math.max(.12, .012 * R), 'keel');
  }
  if (R > 20) {
    put(new THREE.TorusGeometry(.62 * R, .03 * R, 6, 40).rotateX(Math.PI / 2).translate(0, surf(.62 * R) - .05 * R, 0), 'keel', bore);
    for (let k = 0; k < 12; k++) {
      const a = k * 30 * D, q = [.16, .56, .97].map(r => p(r * R, surf(r * R) - .06 * R).applyAxisAngle(new THREE.Vector3(0, 1, 0), a).applyMatrix4(bore).toArray());
      K.rod(m, q[0], q[1], .022 * R, 'keel'); K.rod(m, q[1], q[2], .022 * R, 'keel');
    }
  }
  put(new THREE.CylinderGeometry(.16 * R, .2 * R, hp - .62 * R, 16).translate(0, -(hp + .62 * R) / 2, 0), 'plain', yoke);
  put(new THREE.CylinderGeometry(.34 * R, .36 * R, .1 * R, 24).translate(0, -.6 * R, 0), 'keel', yoke);
  for (const s of [-1, 1]) put(new THREE.BoxGeometry(.07 * R, .62 * R, .14 * R).translate(s * .34 * R, -.25 * R, 0), 'keel', yoke);
  put(new THREE.BoxGeometry(.76 * R, .06 * R, .06 * R), 'keel', yoke);
  return new THREE.Vector3(0, d + .82 * f + .1 * R, 0).applyMatrix4(bore).toArray();
}

// ---------- the Branch Office ----------

// The lobby: a geodesic sphere of 480 amber struts on a keel base. Glass panes, a faint amber sheen, let the holo
// at its center show through. Inside are a floor, a mezzanine with rooms and the holo: an amber globe in a cone of
// light, ringed by turning logo panels. An entrance faces the core, and a skybridge runs out to the tower.

function lobby(M, K, screenMat) {
  const { rod, box, room, at, polar } = K;
  const lm = M('NBN Branch Office'), g = new THREE.IcosahedronGeometry(12, 3), pos = g.attributes.position, seen = new Set();
  const key = v => v.toArray().map(n => n.toFixed(2)).join(',');
  for (let i = 0; i < pos.count; i += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) {
    const p = new THREE.Vector3().fromBufferAttribute(pos, i + a), q = new THREE.Vector3().fromBufferAttribute(pos, i + b), e = [key(p), key(q)].sort().join('|');
    if (seen.has(e) || (p.y < -9.5 && q.y < -9.5)) continue;
    seen.add(e); rod(lm, p.toArray(), q.toArray(), .17, 'dim');
  }
  const put = (geo, k) => lm.put(k, K.tri(geo, k));
  put(new THREE.CylinderGeometry(9.2, 10, 2.8, 32).translate(0, -10.6, 0), 'keel');
  put(new THREE.CylinderGeometry(8.2, 8.2, .6, 32).translate(0, -8.6, 0), 'keel');
  put(new THREE.CylinderGeometry(24, 24, 1.4, 48).translate(0, -11.5, 0), 'keel');
  for (let k = 0; k < 12; k++) if (k !== 6 && k !== 0) box(lm, 9, .15, .5, ...polar(k * 30, 16.5, -10.72), 'dim', -k * 30 * D);

  // The mezzanine and rooms, shown when the lobby opens.

  lm.interior = true;
  lm.put('keel', new THREE.RingGeometry(7, 11, 32, 1).rotateX(-Math.PI / 2).translate(0, .2, 0));
  lm.put('keel', new THREE.RingGeometry(7, 11, 32, 1).rotateX(Math.PI / 2).translate(0, -.2, 0));
  for (let k = 0; k < 8; k++) { const a = k * 45 * D + .3; room(lm, 3, 2.6, 2, 9 * Math.cos(a), 1.6, 9 * Math.sin(a), -a); }
  for (let k = 0; k < 6; k++) { const a = (k * 60 + 30) * D; room(lm, 2.4, 1.1, 1, 6 * Math.cos(a), -7.75, 6 * Math.sin(a), -a); }

  // The entrance toward the core, with a lit door in an amber frame.

  box(lm, 7.5, 7.4, 8, -11.75, -7.3, 0, 'keel');
  box(lm, .4, 5.4, 5.6, -15.6, -8, 0, 'dim');
  for (const z of [-3.1, 3.1]) box(lm, .5, 6, .5, -15.75, -7.8, z, 'keel');
  box(lm, .5, .5, 6.7, -15.75, -4.65, 0, 'keel');

  // Glass sheen, light cone and the globe's core share one additive material. The globe and the logo ring turn.

  const glow = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const tint = (geo, k) => { const n = geo.attributes.position.count, c = new THREE.Color(0xffb43f).multiplyScalar(k); geo.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => [c.r, c.g, c.b][i % 3]), 3)); return geo.index ? geo.toNonIndexed() : geo; };
  const shell = tint(new THREE.IcosahedronGeometry(11.9, 3), .07), cone = tint(new THREE.CylinderGeometry(4.4, 1.7, 7.6, 32, 1, true).translate(0, -4.2, 0), .22);
  const core = tint(new THREE.SphereGeometry(1.2, 16, 10).translate(0, 2.5, 0), 2.4);
  for (const geo of [shell, cone, core]) geo.deleteAttribute('uv');
  lm.group.add(new THREE.Mesh(mergeGeometries([shell, cone, core]), glow));
  put(new THREE.CylinderGeometry(1.8, 2.2, 1.2, 24).translate(0, -7.7, 0), 'keel');
  lm.put('dim', new THREE.TorusGeometry(2, .12, 6, 32).rotateX(Math.PI / 2).translate(0, -7.05, 0));
  const globe = new THREE.Group(), lines = new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(3.4, 2), 1);
  const lineMat = new THREE.LineBasicMaterial({ color: new THREE.Color(0xffb43f).multiplyScalar(3), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  globe.add(new THREE.LineSegments(lines, lineMat));
  globe.position.y = 2.5;
  const ring = new THREE.Mesh(mergeGeometries(Array.from({ length: 8 }, (_, k) => panel(2.6, 2.6, k % 4 / 4, 0, (k % 4 + 1) / 4, .25).translate(0, 0, 6.2).rotateY(k * 45 * D))), screenMat);
  ring.position.y = 2.5;
  lm.group.add(globe, ring);
  lm.own = [glow, lineMat];
  lm.tick = t => { globe.rotation.y = t * .5; globe.rotation.z = .4; ring.rotation.y = -t * .25; };

  at(lm, 150 * D, 12, 205);
  { const [x, , z] = polar(150, 205, 0); K.claims.push({ x, z, r: 30 }); }
  return lm;
}

// The tower: a podium of studios on an octagonal plaza, a forty-meter shaft with keel corner piers, a giant screen
// on each face over a news ticker, a hull setback, a crown with the logo on each side, and a lattice mast. Uplink
// masts and small dishes stand on the podium and the crown. A skybridge reaches back to the lobby.

function tower(M, K, screenMat, tickMat, tickAspect) {
  const { box, rod, at, tri, beads } = K;
  const hq = M('NBN tower'), put = (g, k) => hq.put(k, tri(g, k)), CX = -14;
  put(new THREE.CylinderGeometry(80, 80, 1.4, 8).rotateY(Math.PI / 8).translate(0, .5, 0), 'plain');
  box(hq, 92, 18, 76, 0, 9.6, 0, 'band');
  for (const [w, d, x, z] of [[92, 1.2, 0, 37.6], [92, 1.2, 0, -37.6], [1.2, 76, 45.6, 0], [1.2, 76, -45.6, 0]]) box(hq, w, 1.2, d, x, 19.1, z, 'keel');

  // Studios: two dark sound stages on the podium's outer half, ON AIR lamps, roof plant, small uplink dishes.

  box(hq, 34, 16, 30, 27, 26.4, -19, 'keel'); box(hq, 34, 12, 30, 27, 24.4, 19, 'keel');
  for (const [z, y] of [[-19, 30], [19, 26]]) box(hq, .4, 1.4, 5, 44.2, y, z, 'warm');
  for (const [x, z] of [[18, -26], [30, -12], [18, 12]]) box(hq, 6, 3, 5, x, z < 0 ? 35.8 : 31.8, z, 'plain');
  for (const [x, z, a] of [[30, 26, 20], [20, 26, 60], [36, 14, 0]]) dish(K, hq, null, [x, 30.4, z], 3.2, 55, a);

  // The shaft with keel corner piers, then the setback and the crown.

  box(hq, 40, 188, 40, CX, 112, 0, 'band');
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(hq, 6, 192, 6, CX + sx * 20, 114, sz * 20, 'keel');
  box(hq, 30, 30.5, 30, CX, 221, 0, 'band');
  box(hq, 44, 12, 44, CX, 242, 0, 'keel');
  for (const [w, d, x, z] of [[44.8, .6, CX, 22.1], [44.8, .6, CX, -22.1], [.6, 44.8, CX + 22.1, 0], [.6, 44.8, CX - 22.1, 0]]) box(hq, w, .6, d, x, 236.4, z, 'dim');

  // Screens over tickers on the four faces, and the logo on the crown's four sides. Face k looks along angle k.

  const scr = [], tick = [];
  for (let k = 0; k < 4; k++) {
    const r = Math.PI / 2 - k * Math.PI / 2, f = g => g.rotateY(r).translate(CX, 0, 0);
    scr.push(f(panel(32, 96, k / 4 + .008, .25 + .008, (k + 1) / 4 - .008, 1 - .008).translate(0, 128, 20.6)));
    scr.push(f(panel(10, 10, k / 4, 0, (k + 1) / 4, .25).translate(0, 242, 22.6)));
    tick.push(f(panel(32, 4, k * .25, 0, k * .25 + 8 / tickAspect, 1).translate(0, 74, 20.6)));
    for (const [w, h, y] of [[33.5, 97.5, 128], [33, 4.8, 74]]) box(hq, w, h, .4, ...new THREE.Vector3(0, y, 20.2).applyAxisAngle(new THREE.Vector3(0, 1, 0), r).add(new THREE.Vector3(CX, 0, 0)).toArray(), 'keel', r);
  }
  const screens = new THREE.Mesh(mergeGeometries(scr), screenMat), tickers = new THREE.Mesh(mergeGeometries(tick), tickMat);
  hq.group.add(screens, tickers);

  // The crown deck: small dishes at the corners aimed outward, then the main mast with antenna arms.

  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) dish(K, hq, null, [CX + sx * 15, 248, sz * 15], 4, 30, Math.atan2(sz, sx) / D);
  lattice(K, hq, CX, 0, 247.5, 430, 9, 1.4, 4, 14, .8, 'dim');
  hq.tips = [[CX, 433, 0, 1.6]];
  for (const [y, len] of [[300, 16], [345, 12], [388, 8]]) for (const s of [-1, 1]) {
    rod(hq, [CX, y, 0], [CX, y, s * len], .35, 'keel');
    put(new THREE.CylinderGeometry(1.1, 1.1, 6, 10).translate(CX, y - 3.2, s * len), 'plain');
    hq.tips.push([CX, y - 7, s * len, 1.1]);
  }
  hq.put('warm', new THREE.SphereGeometry(1.4, 12, 8).translate(CX, 431, 0));

  // Uplink masts on the podium's inner corners and between the stages.

  for (const [x, z, h] of [[-40, -32, 72], [-40, 32, 56], [42, 0, 92]]) { lattice(K, hq, x, z, 18.4, 19 + h, 2.6, .6, 3, 9, .4); hq.tips.push([x, 21 + h, z, 1.2]); }

  // The skybridge to the lobby, with a lit underside and one column.

  box(hq, 49, 5.5, 8, -69.5, 12.25, 0, 'band');
  box(hq, 45, .3, 1, -70, 9.4, 0, 'dim');
  put(new THREE.CylinderGeometry(1.2, 1.2, 8.6, 12).translate(-62, 5.4, 0), 'keel');
  beads(hq, [-90, 15.3, 0], [-48, 15.3, 0], 7, .5, 'dim');

  at(hq, 150 * D, 0, 310);
  { const [x, , z] = K.polar(150, 310, 0); K.claims.push({ x, z, r: 85 }); }
  return { hq, screens, tickers };
}

// ---------- the broadcast arrays ----------

// Two dish farms on the deck. Each has giant dishes on pads with floodlights, an inner row of medium dishes that
// track one target together, an outer row aimed outward, clusters of small dishes on shared pads, lattice masts
// along the rim, and a control block linked to the dishes by gantries with cable trays and walkways.

const FARMS = [
  { a0: 192, a1: 262, giants: [[206, 30, 52, 188], [230, 32, 64, 230], [254, 30, 44, 270]], clusters: [218, 242], control: 229, inner: [196, 256, 6, 228, 50],
    outer: [197, 259, 5.5], masts: [[199.75, 64], [210.75, 92], [221.75, 52], [232.75, 112], [243.75, 70], [254.75, 58]] },
  { a0: 98, a1: 132, giants: [[115, 32, 38, 118]], clusters: [103, 127], control: 115, inner: [100, 130, 6, 115, 56],
    outer: [101, 131, 5], masts: [[103.5, 74], [108.5, 46], [123.5, 96]] },
];

function arrays(M, K, bowls) {
  const { box, polar, rand, beads, arc } = K, nb = M('NBN broadcast arrays');
  const pad = (deg, r, w, d, y = 1.4) => { const [x, , z] = polar(deg, r, 0); box(nb, w, y + .2, d, x, y / 2 - .1, z, 'plain', -deg * D); return [x, y, z]; };
  nb.tips = [];
  for (const F of FARMS) {
    for (const [deg, R, el, az] of F.giants) {
      const [x, , z] = polar(deg, 505, 0);
      nb.put('plain', K.tri(new THREE.CylinderGeometry(22, 22, 1.6, 8).rotateY(Math.PI / 8).translate(x, .6, z), 'plain'));
      nb.put('keel', new THREE.TorusGeometry(14, .5, 6, 48).rotateX(Math.PI / 2).translate(x, 1.5, z));
      for (let k = 0; k < 4; k++) { const [fx, , fz] = polar(k * 90 + 45, 19, 0); box(nb, 1.4, .9, 1.4, x + fx, 1.8, z + fz, 'warm'); }
      nb.tips.push([...dish(K, nb, bowls, [x, 1.4, z], R, el, az), 1.3]);
    }
    for (const deg of F.clusters) {
      pad(deg, 505, 30, 34);
      for (const dr of [-9, 9]) for (const da of [-1.4, 0, 1.4]) { const [x, , z] = polar(deg + da, 505 + dr, 0); dish(K, nb, bowls, [x, 1.4, z], 4.5, 70, deg); }
    }
    const [i0, i1, istep, iaz, iel] = F.inner;
    for (let a = i0; a <= i1 + .01; a += istep) { const R = 11 + rand() * 3, p = pad(a, 440, R * 1.3, R * 1.3); dish(K, nb, bowls, p, R, iel, iaz); }
    const [o0, o1, ostep] = F.outer;
    for (let k = 0, a = o0; a <= o1 + .01; a += ostep, k++) { const R = 8.5 + rand() * 2.5, p = pad(a, 568, R * 1.2, R * 1.2); dish(K, nb, bowls, p, R, 30 + (k % 3) * 8, a + (k % 2 ? 6 : -6)); }
    for (const [deg, h] of F.masts) { const [x, , z] = polar(deg, 590, 0); lattice(K, nb, x, z, -.3, h, 3.6, .7, 3, 9, .45); nb.tips.push([x, h + 2, z, 1.2]); }

    // The control block, the gantries and the walkways under them.

    const c = F.control, [cx, , cz] = polar(c, 412, 0);
    box(nb, 16, 12, 34, cx, 6, cz, 'band', -c * D);
    box(nb, 4, 2.4, 10, ...polar(c, 409, 13.1), 'plain', -c * D);
    box(nb, .4, 2, 12, ...polar(c, 403.8, 9), 'dim', -c * D);
    const lane = [];
    for (let a = F.a0 + 2; a < F.a1 - 2 - .01; a += 6) lane.push([a, Math.min(a + 6, F.a1 - 2)]);
    lane.forEach(([a, b], i) => gantry(K, nb, polar(a, 465, 0), polar(b, 465, 0), 10, i > 0));
    for (const [deg, r0, r1] of [[c, 420, 465], ...F.giants.map(([deg]) => [deg, 465, 484])]) {
      gantry(K, nb, polar(deg, r0, 0), polar(deg, r1, 0), 10, r0 === 465);
      const r = (r0 + r1) / 2, [x, , z] = polar(deg, r, 0);
      box(nb, r1 - r0, .4, 3, x, .75, z, 'dim', -deg * D);
    }
  }
  K.claims.push({ a0: 186, a1: 268, r0: 380, r1: 600 }, { a0: 92, a1: 138, r0: 380, r1: 600 });

  // Under the rim, dishes hang from keel posts between the girders and look down at Earth. A cable tray along the
  // deck's underside links them.

  for (let k = 0; k <= 10; k++) {
    const deg = 105 + k * 15, big = k % 2 === 0, R = big ? 15 : 9, L = big ? 22 : 16, [x, , z] = polar(deg, 574, 0);
    box(nb, 3.4, L + .5, 3.4, x, -29.5 - L / 2 + .25, z, 'keel', -deg * D);
    nb.tips.push([...dish(K, nb, bowls, [x, -29.5 - L, z], R, -84 + (k % 3) * 3, deg + 180 * (k % 2), true), 1.2]);
  }
  arc(nb, 572.5, 575.5, -31.8, -29.6, 103 * D, 257 * D, 'keel', 'keel');
  for (let a = 104; a < 257; a += 4) box(nb, .6, .6, .6, ...polar(a, 574, -32.05), 'warm');
  return nb;
}

export function nbn(M, P, K) {
  const tex = atlas(), { t: tickTex, aspect } = ticker();
  const screenMat = new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color().setScalar(1.1) });
  const tickMat = new THREE.MeshBasicMaterial({ map: tickTex, color: new THREE.Color().setScalar(1.3) });

  // The farm dishes are two-sided and faintly self-lit, because the sun lights the deck from below.

  const dishMat = K.dishMat.clone();
  dishMat.side = THREE.DoubleSide; dishMat.emissive = new THREE.Color(0x8a96a8); dishMat.emissiveIntensity = .35;

  const lm = lobby(M, K, screenMat), bowls = [];
  const { hq } = tower(M, K, screenMat, tickMat, aspect);
  hq.own = [screenMat, tickMat];
  lm.parts.push(hq);

  // Every screen moves on to its next slide every seven seconds, and the tickers crawl.

  hq.tick = t => { tex.offset.x = Math.floor(t / 7) * .25; tickTex.offset.x = t * 2.4 / (aspect * 4); };

  const nb = arrays(M, K, bowls);
  nb.group.add(new THREE.Mesh(mergeGeometries(bowls), dishMat));
  nb.own = [dishMat];

  P('NBN Branch Office', lm, [0, 20, 0], LOBBY, 1, 'open', 'Upper deck');
  P('NBN broadcast arrays', nb, K.polar(228, 480, 70), ARRAYS, 2, '', 'Upper deck');
}
