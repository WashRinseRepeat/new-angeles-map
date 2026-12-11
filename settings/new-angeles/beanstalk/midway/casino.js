// The commercial half of the deck: Casino Grande on its partial ring, with the Derek Carlisle Residential Complex
// at one end and the T. M. Gonzalez Mercantile Spire at the other. The names and the card texts come from Shadow
// of the Beanstalk. Every shape, sign, ticker line, sub-feature and effect is invented.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const CASINO = "Midway's largest casino, on its own multilevel partial ring.";
const UP = new THREE.Vector3(0, 1, 0);

// Light colors above 1, so they bloom.

const C = {
  warm: [2.6, 1.75, 1], bulb: [3, 2.3, 1.5], pink: [3, .95, 2.1], cyan: [.6, 2.1, 2.7], amber: [2.8, 1.45, .45],
  white: [2.5, 2.5, 2.6], green: [.3, 1.4, .55], red: [1.4, .12, .2], lobby: [1.7, 1.15, .6], fin: [1.15, .95, .75],
};

// ---------- textures ----------

// The sign atlas: the casino's names, four aces and a card back. UV boxes in UV.

const UV = {
  casino: [0, 1 - 130 / 1024, 1, 1],
  grande: [0, 1 - 370 / 1024, 1, 1 - 130 / 1024],
  card: k => [(20 + 200 * k) / 2048, 1 - 670 / 1024, (200 + 200 * k) / 2048, 1 - 400 / 1024],
};
const FONT = s => `900 ${s}px "Helvetica Neue", Helvetica, Arial, sans-serif`;

function atlas() {
  const c = document.createElement('canvas');
  c.width = 2048; c.height = 1024;
  const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, 2048, 1024);

  // A word spaced out to fill its box, a pink halo under a pale core.

  const word = (text, x, y, w, h) => {
    let size = h * .74;
    g.font = FONT(size); g.letterSpacing = '0px';
    let tw = g.measureText(text).width;
    if (tw > w * .92) { size *= w * .92 / tw; g.font = FONT(size); tw = g.measureText(text).width; }
    const sp = Math.min(size * .9, (w * .92 - tw) / Math.max(1, text.length - 1)), cx = x + w / 2 + sp / 2, cy = y + h / 2 + size * .05;
    g.letterSpacing = `${sp}px`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = '#ff4fb4'; g.shadowBlur = size * .45; g.fillStyle = '#ff4fb4'; g.fillText(text, cx, cy);
    g.shadowBlur = size * .12; g.fillStyle = '#ffe6f4'; g.fillText(text, cx, cy);
    g.shadowBlur = 0; g.letterSpacing = '0px';
  };
  word('CASINO GRANDE', 0, 0, 2048, 130);
  word('GRANDE', 0, 130, 2048, 240);

  // Suits: 0 spade, 1 heart, 2 diamond, 3 club.

  const suit = (k, x, y, s) => {
    g.beginPath();
    if (k === 1) {
      g.moveTo(x, y + s * .45);
      g.bezierCurveTo(x - s * .62, y + s * .02, x - s * .5, y - s * .5, x, y - s * .2);
      g.bezierCurveTo(x + s * .5, y - s * .5, x + s * .62, y + s * .02, x, y + s * .45);
    } else if (k === 2) {
      g.moveTo(x, y - s * .5); g.lineTo(x + s * .36, y); g.lineTo(x, y + s * .5); g.lineTo(x - s * .36, y);
    } else if (k === 0) {
      g.moveTo(x, y - s * .5);
      g.bezierCurveTo(x - s * .62, y - s * .02, x - s * .5, y + s * .42, x, y + s * .14);
      g.bezierCurveTo(x + s * .5, y + s * .42, x + s * .62, y - s * .02, x, y - s * .5);
      g.moveTo(x, y + s * .05); g.lineTo(x + s * .16, y + s * .5); g.lineTo(x - s * .16, y + s * .5);
    } else {
      for (const [dx, dy] of [[0, -.22], [-.22, .08], [.22, .08]]) { g.moveTo(x + dx * s + s * .2, y + dy * s); g.arc(x + dx * s, y + dy * s, s * .2, 0, Math.PI * 2); }
      g.moveTo(x, y); g.lineTo(x + s * .16, y + s * .5); g.lineTo(x - s * .16, y + s * .5);
    }
    g.fill();
  };
  for (let k = 0; k < 5; k++) {
    const x = 20 + k * 200, y = 400, w = 180, h = 270;
    g.save();
    g.lineWidth = 7; g.strokeStyle = k === 4 ? '#ff4fb4' : '#f4f8ff';
    g.beginPath(); g.roundRect(x + 6, y + 6, w - 12, h - 12, 16); g.stroke();
    if (k === 4) {
      g.beginPath(); g.rect(x + 20, y + 20, w - 40, h - 40); g.clip();
      g.strokeStyle = 'rgba(255,79,180,.6)'; g.lineWidth = 3;
      for (let d = -h; d < w + h; d += 18) { g.beginPath(); g.moveTo(x + d, y); g.lineTo(x + d + h, y + h); g.moveTo(x + d + h, y); g.lineTo(x + d, y + h); g.stroke(); }
    } else {
      g.fillStyle = k === 1 || k === 2 ? '#ff3f8f' : '#eaf2ff';
      suit(k, x + w / 2, y + h / 2, w * .62);
      g.font = FONT(w * .2); g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('A', x + w * .17, y + h * .12);
      g.translate(x + w * .83, y + h * .88); g.rotate(Math.PI); g.fillText('A', 0, 0);
    }
    g.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

// The spire's ticker: its name, then commodity prices, in one strip that repeats along u. One tile covers 32 times
// the band's height.

const TICKER = [['T. M. GONZALEZ MERCANTILE', '#ffd2ec'], ['HELIUM-3  412.08  +1.2', '#9dffb0'], ['WATER ICE  61.40  -0.3', '#ff8a8a'],
  ['LUNAR STEEL  233.10  +0.8', '#9dffb0'], ['CARBON  18.92  +0.1', '#9dffb0'], ['RARE EARTHS  977.35  -2.6', '#ff8a8a']];

function ticker() {
  const c = document.createElement('canvas');
  c.width = 4096; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, 4096, 128);
  g.font = FONT(78); g.textBaseline = 'middle';
  const parts = TICKER.flatMap(p => [p, ['  •  ', '#ffb070']]), w = parts.reduce((s, [t]) => s + g.measureText(t).width, 0);
  g.setTransform(4096 / w, 0, 0, 1, 0, 0);
  let x = 0;
  for (const [text, col] of parts) {
    g.shadowColor = col; g.shadowBlur = 14; g.fillStyle = col;
    g.fillText(text, x, 68);
    x += g.measureText(text).width;
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8;
  return t;
}

// The lights' texture: white above, and below it a row of three bulbs with one lit. Sliding it one bulb a step
// makes a marquee chase. Lights that do not chase sample the white half.

function bulbs() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 32);
  [1, .2, .2].forEach((k, i) => {
    const x = 32 / 3 + i * 64 / 3, rg = g.createRadialGradient(x, 48, 0, x, 48, 9);
    rg.addColorStop(0, `rgba(255,255,255,${k})`); rg.addColorStop(.55, `rgba(255,255,255,${k * .8})`); rg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = rg; g.fillRect(x - 10, 37, 20, 22);
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping;
  t.generateMipmaps = false; t.minFilter = THREE.LinearFilter;
  return t;
}

// ---------- geometry ----------

// A closed ring sector with a key per face: outer wall, inner wall, ends, and top and bottom.

function sector(K, m, r0, r1, y0, y1, a0, a1, out = 'hull', inn = out, end = out, cap = 'dark') {
  const Q = {}, q = k => (Q[k] ??= K.quads()), pt = (r, a, y) => [r * Math.cos(a), y, r * Math.sin(a)];
  const seg = Math.max(2, Math.ceil((a1 - a0) * r1 / 8)), neg = v => v.map(x => -x);
  for (let i = 0; i < seg; i++) {
    const a = a0 + (a1 - a0) * i / seg, b = a0 + (a1 - a0) * (i + 1) / seg;
    const na = [Math.cos(a), 0, Math.sin(a)], nb = [Math.cos(b), 0, Math.sin(b)];
    q(out).quad([[pt(r1, a, y0), na, [a * r1, y0]], [pt(r1, b, y0), nb, [b * r1, y0]], [pt(r1, b, y1), nb, [b * r1, y1]], [pt(r1, a, y1), na, [a * r1, y1]]]);
    q(inn).quad([[pt(r0, a, y0), neg(na), [a * r0, y0]], [pt(r0, b, y0), neg(nb), [b * r0, y0]], [pt(r0, b, y1), neg(nb), [b * r0, y1]], [pt(r0, a, y1), neg(na), [a * r0, y1]]]);
    for (const [y, n] of [[y1, [0, 1, 0]], [y0, [0, -1, 0]]]) q(cap).quad([pt(r0, a, y), pt(r1, a, y), pt(r1, b, y), pt(r0, b, y)].map(p => [p, n, [p[0], p[2]]]));
  }
  for (const [a, s] of [[a0, -1], [a1, 1]]) {
    const n = [-Math.sin(a) * s, 0, Math.cos(a) * s];
    q(end).quad([pt(r0, a, y0), pt(r1, a, y0), pt(r1, a, y1), pt(r0, a, y1)].map(p => [p, n, [Math.hypot(p[0], p[2]), p[1]]]));
  }
  for (const [k, g] of Object.entries(Q)) m.put(k, g.geo());
}

// A curved panel at radius r that faces out (s = 1) or in (s = -1), mapped to the UV box [u0, v0, u1, v1] so it
// reads left to right from the side it faces.

function panel(K, r, y0, y1, a0, a1, s, [u0, v0, u1, v1]) {
  const Q = K.quads(), seg = Math.ceil((a1 - a0) * r / 3), pt = (a, y) => [r * Math.cos(a), y, r * Math.sin(a)];
  const n = a => [s * Math.cos(a), 0, s * Math.sin(a)], u = a => { const f = (a - a0) / (a1 - a0); return s > 0 ? u1 - f * (u1 - u0) : u0 + f * (u1 - u0); };
  for (let i = 0; i < seg; i++) {
    const a = a0 + (a1 - a0) * i / seg, b = a0 + (a1 - a0) * (i + 1) / seg;
    Q.quad([[pt(a, y0), n(a), [u(a), v0]], [pt(b, y0), n(b), [u(b), v0]], [pt(b, y1), n(b), [u(b), v1]], [pt(a, y1), n(a), [u(a), v1]]]);
  }
  return Q.geo();
}

// A flat panel w wide centered on (x, z), facing the horizontal angle th, mapped like panel().

function flat(Q, [x, z], th, w, y0, y1, [u0, v0, u1, v1]) {
  const n = [Math.cos(th), 0, Math.sin(th)], rx = Math.sin(th) * w / 2, rz = -Math.cos(th) * w / 2;
  Q.quad([[[x - rx, y0, z - rz], n, [u0, v0]], [[x + rx, y0, z + rz], n, [u1, v0]], [[x + rx, y1, z + rz], n, [u1, v1]], [[x - rx, y1, z - rz], n, [u0, v1]]]);
}

// Small lights of many colors, merged into one mesh with vertex colors. A light without its own UVs samples
// the white half of the bulb texture.

function lights() {
  const list = [];
  const add = (g, c, hasUV = false) => {
    g = g.index ? g.toNonIndexed() : g;
    const n = g.attributes.position.count;
    g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => c[i % 3]), 3));
    if (!hasUV) g.setAttribute('uv', new THREE.Float32BufferAttribute(Array.from({ length: n * 2 }, (_, i) => i % 2 ? .75 : .5), 2));
    list.push(g);
  };
  const box = (w, h, d, x, y, z, c, ry = 0) => add(new THREE.BoxGeometry(w, h, d).rotateY(ry).translate(x, y, z), c);
  const mesh = map => {
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true, map });
    return [new THREE.Mesh(mergeGeometries(list), mat), mat];
  };
  return { add, box, mesh };
}

// A strip of chasing bulbs along an arc at radius r, facing out (s = 1) or in (s = -1), and a straight one
// from p to q ([x, z]) with normal n. One texture tile holds three bulbs 1.5 m apart.

function arcStrip(K, L, r, y0, y1, a0, a1, s, c) {
  const Q = K.quads(), seg = Math.ceil((a1 - a0) * r / 3), pt = (a, y) => [r * Math.cos(a), y, r * Math.sin(a)];
  const n = a => [s * Math.cos(a), 0, s * Math.sin(a)], u = a => a * r / 4.5;
  for (let i = 0; i < seg; i++) {
    const a = a0 + (a1 - a0) * i / seg, b = a0 + (a1 - a0) * (i + 1) / seg;
    Q.quad([[pt(a, y0), n(a), [u(a), .05]], [pt(b, y0), n(b), [u(b), .05]], [pt(b, y1), n(b), [u(b), .45]], [pt(a, y1), n(a), [u(a), .45]]]);
  }
  L.add(Q.geo(), c, true);
}

function lineStrip(K, L, p, q, y0, y1, n, c) {
  const Q = K.quads(), u = Math.hypot(q[0] - p[0], q[1] - p[1]) / 4.5;
  Q.quad([[[p[0], y0, p[1]], n, [0, .05]], [[q[0], y0, q[1]], n, [u, .05]], [[q[0], y1, q[1]], n, [u, .45]], [[p[0], y1, p[1]], n, [0, .45]]]);
  L.add(Q.geo(), c, true);
}

const additive = (map, k) => new THREE.MeshBasicMaterial({ map, color: new THREE.Color().setScalar(k), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });

// ---------- the casino ring ----------

export function casinoRing(M, P, K) {
  casino(M, P, K);
  carlisle(M, P, K);
  gonzalez(M, P, K);
}

// Casino Grande: a partial ring 64° long. Its podium holds two gaming floors behind glazed loggias on both faces.
// Four tiers of hotel and suites step back from the core side in terraces, so the outer face rises sheer and the
// inner face climbs in steps. A carousel of holographic aces turns on the crown.

function casino(M, P, K) {
  const { D, TAU, rand, radial, box, cyl, slot, polar, floors, rod, tri } = K;
  const tex = atlas(), bulbTex = bulbs(), cm = M('Casino Grande'), L = lights(), A0 = 32 * D;
  cm.tips = [];

  // The podium: back walls of the gaming halls, the loggias' floors and the roof that the first terrace stands on.

  sector(K, cm, 372, 442, -.5, 25.2, -31.4 * D, 31.4 * D, 'band', 'band', 'hull');
  floors(cm, 372, 442, -.5, 25.2, -31.4 * D, 31.4 * D, 12.85);
  for (const [r0, r1] of [[362, 372.2], [441.8, 452]]) sector(K, cm, r0, r1, 12.6, 13.6, -A0, A0, 'dark');
  sector(K, cm, 362, 452, 25.4, 26.6, -A0, A0, 'dark');
  for (const yf of [0, 13.15]) for (let r = 378; r < 437; r += 7) for (let a = -30 * D; a < 30 * D; a += 7 / r) {
    if (rand() < .5) K.room(cm, 3, 1.6, 2, ...slot(a, r, 0, yf + .8), -a);
  }

  // Glazing mullions and the gaming floors behind them: chandeliers, banks of slot machines and green tables.
  // The two entrances leave gaps.

  for (const [rf, rb, rm, gap] of [[362.2, 370.6, 367, 12], [451.8, 443.4, 447, 16]]) {
    for (const [y0, y1] of [[0, 12.6], [13.6, 25.4]]) {
      for (let a = -A0 + 2.25 / rf; a < A0; a += 4.5 / rf) {
        if (Math.abs(a) * rf > gap) radial(cm, a, rf - .4, rf + .4, (y0 + y1) / 2, .6, y1 - y0 + .6, 'dark');
      }
      for (let a = -A0 + 1 * D; a < A0 - 1 * D; a += 8 / rm) {
        if (Math.abs(a) * rm > gap + 2) L.box(2, .5, 2, ...slot(a, rm, 0, y1 - 1.3), C.warm, -a);
      }
      for (let a = -A0 + 1.5 * D; a < A0 - 1.5 * D; a += 11 / rm) {
        if (Math.abs(a) * rm < gap + 5) continue;
        const pal = [C.pink, C.cyan, C.amber, C.white][rand() * 4 | 0];
        for (let k = 0; k < 5; k++) L.box(.8, 1.9, .9, ...slot(a, rb, k * 1.1 - 2.2, y0 + .95), pal.map(v => v * (.5 + rand() * .5)), -a);
        L.box(1.8, .9, 3.2, ...slot(a + 5.5 / rm, rm, 0, y0 + .45), C.green, -a);
      }
    }
  }

  // The grand entrance faces the rim and the spaceport: a golden lobby behind dark mullions, a deep canopy with
  // two rows of chasing bulbs on its fascia, two pink-lit pylons and a red carpet out to the lane.

  L.box(.3, 24.8, 30, 451, 12.4, 0, C.lobby);
  for (let t = -16; t <= 16; t += 4) box(cm, .5, 25.5, .4, 451.85, 12.45, t, 'dark');
  for (const y of [6.3, 19.3]) box(cm, .5, .4, 32.4, 451.85, y, 0, 'dark');
  box(cm, 28, 1.6, 64, 466, 14.6, 0, 'dark');
  box(cm, .8, 3.2, 64.8, 480.2, 14.6, 0, 'dark');
  for (const s of [-1, 1]) box(cm, 28, 3.2, .8, 466, 14.6, s * 32.4, 'dark');
  for (const [y0, y1] of [[13.2, 14.4], [14.8, 16]]) {
    lineStrip(K, L, [480.75, 32.8], [480.75, -32.8], y0, y1, [1, 0, 0], C.bulb);
    for (const s of [-1, 1]) lineStrip(K, L, [452.5, s * 32.95], [480.6, s * 32.95], y0, y1, [0, 0, s], C.bulb);
  }
  for (let r = 456; r <= 476; r += 5) for (let t = -28; t <= 28; t += 7) L.box(1.2, .25, 1.2, r, 13.5, t, C.warm);
  for (const s of [-1, 1]) {
    box(cm, 1.4, 14.3, 1.4, 478.5, 6.85, s * 30, 'dark');
    box(cm, 8, 34.3, 7, 456.5, 16.85, s * 37, 'dark');
    L.box(.3, 28, 1.4, 460.6, 17, s * 37, C.pink);
    L.box(8.4, 1, 7.4, 456.5, 34.7, s * 37, C.pink);
    cm.tips.push([456.5, 36.2, s * 37, 1.2]);
  }
  L.box(28, .1, 9, 466, .9, 0, C.red);

  // A forecourt avenue runs out along the lane toward the rim, lined with lamp posts.

  for (let r = 488; r <= 548; r += 12) for (const t of [-13, 13]) { box(cm, .6, 7, .6, r, 3.2, t, 'dark'); L.box(1.4, 1, 1.4, r, 7.4, t, C.warm); }

  // The core-side entrance where the lane arrives from the hub, with its own canopy and marquee.

  L.box(.3, 24.8, 22, 362.95, 12.4, 0, C.lobby);
  for (let t = -12; t <= 12; t += 4) box(cm, .5, 25.5, .4, 362.15, 12.45, t, 'dark');
  box(cm, 16, 1.2, 30, 354, 10.4, 0, 'dark');
  for (const t of [-14, 14]) box(cm, 1, 10.3, 1, 347, 4.85, t, 'dark');
  for (let r = 349; r <= 359; r += 5) for (let t = -12; t <= 12; t += 6) L.box(1.2, .25, 1.2, r, 9.55, t, C.warm);
  lineStrip(K, L, [345.85, -15.2], [345.85, 15.2], 9.75, 10.95, [-1, 0, 0], C.bulb);
  for (const s of [-1, 1]) lineStrip(K, L, [346, s * 15.15], [361.5, s * 15.15], 9.75, 10.95, [0, 0, s], C.bulb);

  // Tiers: [inner r, outer r, bottom, top, half-angle in degrees, outer key, inner key]. Each has a cornice at
  // its top, pilasters with lit fins on its outer face, a pink rail round its terrace and lit corners.

  const TIERS = [[374, 451, 26.4, 52, 29, 'hull', 'hull'], [388, 450, 51.8, 80, 25, 'hull', 'hull'],
    [403, 449, 79.8, 110, 20, 'band', 'band'], [415, 448, 109.8, 142, 14, 'hull', 'band']];
  for (const [r0, r1, y0, y1, A, out, inn] of TIERS) {
    const a = A * D;
    sector(K, cm, r0, r1, y0, y1, -a, a, out, inn, 'hull');
    floors(cm, r0, r1, y0, y1, -a, a, 8.5);
    sector(K, cm, r1 - 1, r1 + 1.2, y1 - 1.4, y1 - .15, -a - .15 * D, a + .15 * D, 'dark');
    for (let d = -A + 1.5; d <= A - 1.5; d += 3) {
      if (r1 === 451 && Math.abs(d) < 19.5) continue;
      const yc = (y0 + y1) / 2 - .5, h = y1 - y0 - 1.4;
      radial(cm, d * D, r1 - .5, r1 + 1, yc, 2, h, 'dark');
      L.box(.3, h - 2, .5, ...slot(d * D, r1 + 1.05, 0, yc), C.fin, -d * D);
    }
    for (const s of [-1, 1]) {
      radial(cm, s * a, r1 - .3, r1 + .5, (y0 + y1) / 2, .8, y1 - y0 - 3, 'dim');
      cm.tips.push([...polar(s * (A - .6), r1 - 1.5, y1 + 1.4), 1.3]);
    }
  }
  for (const [r0, y, A] of [[362, 26.6, 32], ...TIERS.map(([r0, , , y1, A]) => [r0, y1, A])]) {
    sector(K, cm, r0 + .2, r0 + .5, y + .15, y + 1.1, -(A - .2) * D, (A - .2) * D, 'dim');
  }

  // Glass barrel vaults on two terraces, on curbs, with dark ribs.

  const vault = (rc, R, y, a0, a1) => {
    const Q = K.quads(), n = 12, seg = Math.ceil((a1 - a0) * rc / 3);
    const p = (a, f) => { const r = rc + R * Math.cos(f); return [r * Math.cos(a), y + R * Math.sin(f), r * Math.sin(a)]; };
    const nr = (a, f) => [Math.cos(f) * Math.cos(a), Math.sin(f), Math.cos(f) * Math.sin(a)];
    for (let i = 0; i < seg; i++) for (let j = 0; j < n; j++) {
      const a = a0 + (a1 - a0) * i / seg, b = a0 + (a1 - a0) * (i + 1) / seg, f = Math.PI * j / n, h = Math.PI * (j + 1) / n;
      Q.quad([[p(a, f), nr(a, f), [0, 0]], [p(b, f), nr(b, f), [0, 0]], [p(b, h), nr(b, h), [0, 0]], [p(a, h), nr(a, h), [0, 0]]]);
    }
    cm.put('glass', Q.geo());
    for (const [a, s] of [[a0, -1], [a1, 1]]) cm.put('glass', new THREE.CircleGeometry(R, 12, 0, Math.PI).rotateY(s < 0 ? Math.PI : 0).translate(rc, y, 0).rotateY(-a));
    for (const r of [rc - R, rc + R]) sector(K, cm, r - .35, r + .35, y - .35, y + .15, a0 - .1 * D, a1 + .1 * D, 'dark');
    for (let a = a0 + 1.75 / rc; a < a1; a += 3.5 / rc) cm.put('dark', new THREE.TorusGeometry(R + .12, .16, 4, 12, Math.PI).translate(rc, y, 0).rotateY(-a));
  };
  for (const c of [-26, -15, 15, 26]) vault(368, 4.6, 26.75, (c - 4.2) * D, (c + 4.2) * D);
  for (const c of [-16.5, 16.5]) vault(395.5, 5.2, 80.15, (c - 3.3) * D, (c + 3.3) * D);

  // Pools on the first terrace and a glass sky lounge on the third.

  for (const [c0, c1] of [[-25, -14], [-10, -3], [11, 24]]) {
    sector(K, cm, 376.4, 386.1, 51.8, 52.15, c0 * D, c1 * D, 'dark');
    sector(K, cm, 377, 385.5, 51.9, 52.3, (c0 + .1) * D, (c1 - .1) * D, 'glass', 'glass', 'glass', 'glass');
    for (let d = c0 + .5; d < c1; d += 1.2) L.box(.6, .4, .6, ...polar(d, 386.9, 52.15), C.warm);
  }
  sector(K, cm, 405, 413, 109.9, 116, -10 * D, 10 * D, 'glass', 'glass', 'glass', 'glass');
  sector(K, cm, 404.5, 413.5, 115.9, 116.7, -10.3 * D, 10.3 * D, 'dark');
  for (let d = -9.5; d <= 9.5; d += .8) radial(cm, d * D, 404.6, 405.2, 113, .3, 6.2, 'dark');

  // Glass escalator tubes climb the core-side face to the first two terraces.

  for (const [ra, a0, y0, a1, y1, rw] of [[357.5, -9, 2.4, -1, 28.9, 362.5], [370.5, -1, 29.1, 7, 54.4, 374.4]]) {
    const p = polar(a0, ra, y0), q = polar(a1, ra, y1), at3 = f => p.map((v, i) => v + (q[i] - v) * f);
    rod(cm, p, q, 2.2, 'glass');
    rod(cm, [p[0], p[1] - 2.6, p[2]], [q[0], q[1] - 2.6, q[2]], .7, 'dark');
    for (let f = .04; f < 1; f += .06) { const c = at3(f); L.box(.5, .5, .5, c[0], c[1] + 2.3, c[2], C.warm); }
    for (const f of [.2, .5, .8]) { const c = at3(f), a = Math.atan2(c[2], c[0]); rod(cm, [c[0], c[1] - 2.6, c[2]], polar(a / D, rw, c[1] - 2.6), .5, 'dark'); }
  }
  radial(cm, -9 * D, 354, 361, .3, 6, 1.2, 'dark');
  radial(cm, -1 * D, 354.5, 364, 26.95, 6, .8, 'dark');
  radial(cm, -1 * D, 367, 374, 27, 6, .9, 'dark');
  radial(cm, 7 * D, 367.5, 376, 52.35, 6, .8, 'dark');

  // The name in lights: on the outer face between two chasing marquees, and on the third tier's core side.

  sector(K, cm, 451.15, 451.45, 27.8, 50.2, -18.6 * D, 18.6 * D, 'dark');
  for (const [y0, y1] of [[28.1, 29.4], [48.6, 49.9]]) arcStrip(K, L, 451.75, y0, y1, -18.5 * D, 18.5 * D, 1, C.bulb);
  sector(K, cm, 402.55, 402.85, 86.6, 107.4, -11.4 * D, 11.4 * D, 'dark');
  for (const [y0, y1] of [[86.8, 87.8], [106.2, 107.2]]) arcStrip(K, L, 402.25, y0, y1, -11.3 * D, 11.3 * D, -1, C.bulb);
  const signMat = additive(tex, 1.6);
  cm.group.add(new THREE.Mesh(mergeGeometries([panel(K, 451.7, 30, 48, -18 * D, 18 * D, 1, UV.casino), panel(K, 402.3, 88, 106, -11 * D, 11 * D, -1, UV.grande)]), signMat));

  // The crown: a comb of dark spikes along the top edge, a pedestal with pink emitters and a mast, and a carousel
  // of holographic aces that turns above it.

  for (const d of [-13, -11, -9, -7, -5, 5, 7, 9, 11, 13]) {
    const h = 24 - Math.abs(d) * 1.1, [x, , z] = polar(d, 445.5, 0);
    cm.put('dark', tri(new THREE.ConeGeometry(1.6, h, 4).translate(x, 141.9 + h / 2, z), 'dark'));
    L.box(.6, .6, .6, x, 141.8 + h, z, C.warm);
  }
  cyl(cm, 14, 12.5, 141.8, 147.2, 'dark', 431.5, 0);
  for (let k = 0; k < 16; k++) L.box(1.2, .6, 1.2, 431.5 + 10.8 * Math.cos(k * TAU / 16), 147.1, 10.8 * Math.sin(k * TAU / 16), C.pink);
  cyl(cm, 1.3, .5, 147, 206, 'dark', 431.5, 0);
  cm.tips.push([431.5, 207.4, 0, 2]);
  const CQ = K.quads();
  for (let k = 0; k < 6; k++) {
    const th = k * TAU / 6;
    flat(CQ, [19 * Math.cos(th), 19 * Math.sin(th)], th, 17, 151, 177, UV.card(k % 4));
    flat(CQ, [18.9 * Math.cos(th), 18.9 * Math.sin(th)], th + Math.PI, 17, 151, 177, UV.card(4));
  }
  const cardMat = additive(tex, 1.3), cards = new THREE.Mesh(CQ.geo(), cardMat);
  cards.position.set(431.5, 0, 0);
  cm.group.add(cards);

  // Glazed sky bridges run on from both ends of the ring to the towers, each on one leg.

  for (const [a0, a1, leg] of [[-45.2, -28.5, -38.3], [28.5, 45.5, 38.3]]) {
    sector(K, cm, 437.6, 446.4, 36.6, 37.1, a0 * D, a1 * D, 'dark');
    sector(K, cm, 438, 446, 37, 43.2, a0 * D, a1 * D, 'glass', 'glass', 'glass', 'glass');
    sector(K, cm, 437.6, 446.4, 43.1, 43.7, a0 * D, a1 * D, 'dark');
    for (let d = a0 + 1; d < a1; d += 1.4) radial(cm, d * D, 437.3, 446.7, 40.15, .5, 7.4, 'dark');
    box(cm, 2.4, 37.1, 2.4, ...polar(leg, 442, 18.25), 'dark', -leg * D);
  }

  // Lights, signs and cards are the casino's own meshes. The marquees chase, the cards turn, the signs shimmer.

  const [lit, lightMat] = L.mesh(bulbTex);
  cm.group.add(lit);
  cm.own = [lightMat, signMat, cardMat];
  cm.tick = t => {
    bulbTex.offset.x = (Math.floor(t * 6) % 3) / 3;
    cards.rotation.y = t * .07;
    signMat.color.setScalar(1.6 * (1 + .05 * Math.sin(t * 2.3) - ((t * .23) % 1 < .012 ? .45 : 0)));
  };
  K.claims.push({ a0: -34.5, a1: 34.5, r0: 352, r1: 460 }, { a0: -5.5, a1: 5.5, r0: 330, r1: 560 },
    { a0: -46, a1: -32, r0: 430, r1: 454 }, { a0: 32, a1: 46, r0: 430, r1: 454 });
  P('Casino Grande', cm, polar(0, 440, 78), CASINO, 1, 'open', 'Upper deck');
}

// The Derek Carlisle Residential Complex: three round towers of stacked scalloped balconies on a shared podium,
// each with a glazed sky garden, a stepped top and a glass penthouse, linked by glazed bridges. Lamps on the
// balcony tips draw each tower's flutes. The lowest tower stands nearest the casino and takes its bridge.

function carlisle(M, P, K) {
  const { D, TAU, rand, radial, box, slot, polar, at, tri } = K;
  const dc = M('Derek Carlisle Residential Complex'), L = lights();
  at(dc, -48 * D, 0, 440);
  dc.tips = [];
  dc.put('band', tri(new THREE.CylinderGeometry(41, 42, 10.3, 48).translate(0, 4.85, 0), 'band'));
  dc.put('dark', new THREE.CylinderGeometry(41.6, 41.6, .8, 48).translate(0, 10.2, 0));
  for (const f of [150, 210, 270]) {
    radial(dc, f * D, 40, 47, 5.4, 12, .6, 'dark');
    for (const t of [-4, 0, 4]) L.box(1, .3, 1, ...slot(f * D, 45, t, 4.85), C.warm, -f * D);
  }

  // A roof garden between the towers: trees and a few path lamps.

  for (let i = 0; i < 70; i++) {
    const f = rand() * TAU, r = 6 + rand() * 32, x = r * Math.cos(f), z = r * Math.sin(f);
    if ([[16, -17], [-18, -9], [2, 22]].some(([tx, tz]) => Math.hypot(x - tx, z - tz) < 17)) continue;
    const s = 1.8 + rand() * 1.4;
    if (rand() < .8) L.add(new THREE.IcosahedronGeometry(s, 0).scale(1, 1.3, 1).translate(x, 10.5 + s * 1.3, z), C.green.map(c => c * .55));
    else L.box(.5, 1.2, .5, x, 11.2, z, C.warm);
  }
  const PETALS = 14, petal = k => {
    const pts = [];
    for (let i = 0; i < PETALS * 4; i++) { const f = i / (PETALS * 4) * TAU, r = [12.2, 14.1, 14.6, 14.1][i % 4] * k; pts.push(new THREE.Vector2(r * Math.cos(f), r * Math.sin(f))); }
    return new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: .5, bevelEnabled: false }).rotateX(-Math.PI / 2);
  };
  const full = petal(1);
  const TOWERS = [[16, -17, 184, 100], [-18, -9, 152, 76], [2, 22, 120, 56]];
  for (const [x, z, H, g] of TOWERS) {
    const off = rand() * TAU, top = H - 12;
    const core = (y0, y1, r, key) => dc.put(key, tri(new THREE.CylinderGeometry(r, r, y1 - y0, 36).translate(x, (y0 + y1) / 2, z), key));
    core(10.2, g, 9.2, 'band'); core(g + .1, g + 7.9, 8.7, 'glass'); core(g + 8, H, 9.2, 'band');

    // Balcony slabs every floor. The top three step in. Lamps light every petal tip on every other floor, a few
    // dark, warm white mixed with amber.

    for (let y = 12; y < H - 1; y += 4) {
      const k = y < top ? 1 : [.9, .8, .7][Math.min(2, (y - top) / 4 | 0)];
      dc.put('dark', (k === 1 ? full.clone() : petal(k)).rotateY(off).translate(x, y + .1, z));
      if ((y / 4) % 2 || (y > g - 4 && y < g + 8)) continue;
      for (let i = 0; i < PETALS; i++) {
        if (rand() < .18) continue;
        const f = (i + .5) / PETALS * TAU - off, r = 14.1 * k, w = .7 + rand() * .5;
        L.box(.6, .6, .6, x + r * Math.cos(f), y + 1, z + r * Math.sin(f), rand() < .3 ? C.amber.map(v => v * .55) : C.warm.map(v => v * w));
      }
    }
    dc.put('dark', new THREE.CylinderGeometry(10.5, 10.5, .8, 36).translate(x, H + .2, z));
    core(H + .5, H + 5.6, 7, 'glass');
    dc.put('dark', new THREE.CylinderGeometry(9.6, 9.6, .8, 36).translate(x, H + 5.9, z));
    dc.put('dark', new THREE.CylinderGeometry(.35, .35, 18, 6).translate(x, H + 15.3, z));
    dc.tips.push([x, H + 25, z, 1.4]);
  }

  // Sky bridges two floors high between the towers, at floor k.

  for (const [i, j, k] of [[0, 1, 22], [0, 1, 33], [1, 2, 12], [1, 2, 24], [0, 2, 18]]) {
    const [x0, z0] = TOWERS[i], [x1, z1] = TOWERS[j], len = Math.hypot(x1 - x0, z1 - z0), psi = Math.atan2(z1 - z0, x1 - x0);
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, y = 4 * k;
    box(dc, len, 6.6, 4.4, cx, y + 4.3, cz, 'glass', -psi);
    for (const yy of [y + .925, y + 7.675]) box(dc, len, .35, 5, cx, yy, cz, 'dark', -psi);
    for (let s = -len / 2 + 13; s < len / 2 - 13; s += 3) box(dc, .3, 6.7, 4.8, cx + s * Math.cos(psi), y + 4.3, cz + s * Math.sin(psi), 'dark', -psi);
  }
  const [lit, mat] = L.mesh(null);
  dc.group.add(lit);
  dc.own = [mat];
  { const [x, , z] = polar(-48, 440, 0); K.claims.push({ x, z, r: 50 }); }
  P('Derek Carlisle Residential Complex', dc, [0, 100, 0], 'Housing at one end of the casino ring.', 2, '', 'Upper deck');
}

// The T. M. Gonzalez Mercantile Spire: a bazaar hall at its foot, four flared buttresses, a stack of trading
// floors that twists 2.4° a floor with pink-lit corners, scrolling price tickers round its trading halls, three
// exchange floors that flare out under a display deck with containers and cranes, and a needle with a pink
// lantern. It cuts open close up to show rooms on every floor. Returns its module.

function gonzalez(M, P, K) {
  const { D, TAU, rand, radial, box, slot, polar, rod, beads, fin, cyl, tri, room } = K;
  const gs = M('T. M. Gonzalez Mercantile Spire'), F = 48 * D, v = new THREE.Vector3(), tick = ticker(), TQ = K.quads();
  gs.group.position.set(...polar(48, 440, 0));
  gs.tips = [];
  gs.interior = true;
  for (let k = 0; k < 10; k++) { const a = k * TAU / 10; room(gs, 7, 5, 5, 22 * Math.cos(a), 4, 22 * Math.sin(a), -a); }
  gs.put('hull', tri(new THREE.CylinderGeometry(31, 34, 16.3, 32).translate(0, 7.85, 0), 'hull'));
  gs.put('dark', new THREE.CylinderGeometry(32.6, 32.6, 1, 32).translate(0, 16.3, 0));
  for (let k = 0; k < 8; k++) {
    const a = F + (k + .5) * TAU / 8;
    radial(gs, a, 32, 39, 7.5, 13, .6, 'dark');
    for (const t of [-4.5, 0, 4.5]) box(gs, 1, .3, 1, ...slot(a, 37, t, 6.85), 'warm', -a);
    box(gs, 1.6, 2.6, 10, ...slot(a, 32.4, 0, 10.6), 'neon', -a);
  }
  for (let k = 0; k < 4; k++) {
    const a = F + (45 + k * 90) * D;
    fin(gs, [[14, -.3], [47, -.3], [29, 46], [16, 104], [14, 104]], 3.2, a, 'dark');
    beads(gs, slot(a, 46.2, 0, 1.6), slot(a, 29.4, 0, 45), 4.5, .8, 'warm');
  }

  // One floor s wide at height y: a lit box with rooms, a dark slab lip wide, pink bars on its four corners,
  // and on a trading hall a ticker band round its faces.

  let th = F + 45 * D, u = 0;
  const floor = (y, s, lip, hall) => {
    box(gs, s, 5.4, s, 0, y + 2.6, 0, hall ? 'dark' : 'hull', -th);
    box(gs, s + lip * 2, .8, s + lip * 2, 0, y + 5.7, 0, 'dark', -th);
    for (const [cx, cz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      v.set(cx * (s / 2 + .2), 0, cz * (s / 2 + .2)).applyAxisAngle(UP, -th);
      box(gs, .7, 5.5, .7, v.x, y + 2.6, v.z, 'dim', -th);
      if (rand() < .7) { v.set(cx * s / 4, 0, cz * s / 4).applyAxisAngle(UP, -th); room(gs, s * .32, 3, s * .32, v.x, y + 2.2, v.z, -th); }
    }
    if (hall) for (let k = 0; k < 4; k++) {
      const a = th - k * TAU / 4, d = s / 2 + .25, h = Math.min(4, s / 10);
      flat(TQ, [d * Math.cos(a), d * Math.sin(a)], a, s - 1, y + 2.6 - h / 2, y + 2.6 + h / 2, [u, 0, u + (s - 1) / (h * 32), 1]);
      u += (s - 1) / (h * 32);
    }
    th += 2.4 * D;
  };
  for (let i = 0; i < 44; i++) floor(16 + i * 6, 42 - 16 * i / 43, 1.2, i % 9 === 5);
  [40, 52, 64].forEach((s, i) => floor(16 + (44 + i) * 6, s, 1.6, true));
  for (let k = 0; k < 8; k++) fin(gs, [[10, 280.2], [19.5, 280.2], [11, 256]], 1.6, F + k * 45 * D, 'dark');

  // The display deck at 300 m, with a lit edge, containers and glowing display cases, and two cargo cranes
  // with a load on the hook.

  const yd = 298, thD = th;
  box(gs, 80, 3, 80, 0, yd + 1.4, 0, 'dark', -thD);
  for (let k = 0; k < 4; k++) for (let t = -37.5; t <= 37.5; t += 5) {
    v.set(39.6, 0, t).applyAxisAngle(UP, -thD - k * TAU / 4);
    box(gs, .8, .8, .8, v.x, yd + 3.45, v.z, 'warm');
  }
  for (const a of [-26, -13, 13, 26]) for (const w of [-24, -16, -8, 0, 8, 16, 24]) {
    if ((Math.abs(a) < 17 && Math.abs(w) < 17) || rand() < .35) continue;
    const lit = rand() < .3, n = 1 + (rand() * 2.4 | 0);
    v.set(a, 0, w).applyAxisAngle(UP, -thD);
    for (let j = 0; j < n; j++) box(gs, 11, 5, 6, v.x, yd + 5.3 + j * 4.9, v.z, lit && j === n - 1 ? 'dim' : 'dark', -thD);
    if (!lit) box(gs, 1, .6, 1, v.x, yd + 8.25 + (n - 1) * 4.9, v.z, 'warm');
  }
  for (const s of [-1, 1]) {
    v.set(s * 31, 0, s * 31).applyAxisAngle(UP, -thD);
    const a = Math.atan2(v.z, v.x), [ex, , ez] = slot(a, 31 * Math.SQRT2 + 22, 0, 0);
    box(gs, 2, 26, 2, v.x, yd + 15.8, v.z, 'dark');
    box(gs, 34, 1.6, 1.6, ...slot(a, 31 * Math.SQRT2 + 10, 0, yd + 28.5), 'dark', -a);
    box(gs, .9, 1, .9, ex, yd + 29.8, ez, 'warm');
    rod(gs, [ex, yd + 27.7, ez], [ex, yd + 14, ez], .15);
    box(gs, 6, 4, 11, ex, yd + 12, ez, 'dark', -a);
    gs.tips.push([ex, yd + 31, ez, 1.2]);
  }
  for (let k = 0; k < 4; k++) gs.tips.push([...slot(thD + (45 + k * 90) * D, 40 * Math.SQRT2 - 1, 0, yd + 4.5), 1.4]);

  // The upper shaft keeps twisting to the needle, which carries two platforms and the lantern.

  for (let j = 0; j < 12; j++) floor(yd + 2.7 + j * 6, 24 - j * .9, .9, j === 3 || j === 8);
  cyl(gs, 5, 1.4, 372.5, 436, 'dark');
  for (const y of [396, 416]) {
    cyl(gs, 8, 8, y - .4, y + .4, 'dark');
    for (let k = 0; k < 4; k++) box(gs, .8, .6, .8, 7 * Math.cos(k * TAU / 4 + F), y + .75, 7 * Math.sin(k * TAU / 4 + F), 'warm');
  }
  gs.put('neon', new THREE.OctahedronGeometry(4).scale(1, 2.5, 1).translate(0, 445.8, 0));
  gs.tips.push([0, 457.6, 0, 2.2]);

  // The tickers scroll.

  const tickMat = additive(tick, 1.5);
  gs.group.add(new THREE.Mesh(TQ.geo(), tickMat));
  gs.own = [tickMat];
  gs.tick = t => { tick.offset.x = t * .012; };
  { const [x, , z] = polar(48, 440, 0); K.claims.push({ x, z, r: 48 }); }
  P('T. M. Gonzalez Mercantile Spire', gs, [0, 290, 0], 'Shops and trade at the other end of the casino ring.', 2, 'open', 'Upper deck');
  return gs;
}
