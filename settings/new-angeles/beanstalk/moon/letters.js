// Signs from one shared glyph atlas (Latin and Cyrillic capitals, digits and the Chinese signs below), so all signs of a landmark merge. plain letters are paint and take the scene's
// light, lit letters glow, holo letters flicker with scan lines (NBN screens, sponsor boards) and draw additively.

import * as THREE from 'three';
import { lit } from './kit.js';

// 12 x 12 cells of 128 px. The block is a solid cell for holo panels. Latin text is set in capitals. Any other character,
// such as an accented capital, takes a spare cell on its first use (glyph).

const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-.:'&/+!#@,?\u25a0\u6708\u306e\u90fd\u795e\u793e\u5929"
  + "АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ"
  + "一二三四五六七八九十人仙光区医号城宫店影民气氧电穹第茶行银院顶饭出入口门站酒水";
const N = 12, C = 128, CAP = 72, BASE = 100;
let sheet = null;

function atlas() {
  if (sheet) return sheet;
  const cv = document.createElement('canvas'), g = cv.getContext('2d'), adv = {}, cell = {};
  cv.width = cv.height = N * C;
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  const draw = ch => {
    const i = Object.keys(cell).length, x0 = (i % N) * C, y0 = Math.floor(i / N) * C;
    cell[ch] = [(i % N) / N, 1 - (Math.floor(i / N) + 1) / N];
    if (ch === '\u25a0') { g.fillRect(x0 + 6, y0 + 6, C - 12, C - 12); adv[ch] = 1; return; }
    const cjk = ch.charCodeAt(0) > 0x3000;
    g.font = cjk ? '600 84px "Hiragino Sans", "Noto Sans CJK JP", "Yu Gothic", "PingFang SC", "Noto Sans CJK SC", "Microsoft YaHei", sans-serif' : '700 100px "Arial Narrow", "Helvetica Neue", Arial, sans-serif';
    adv[ch] = Math.min(g.measureText(ch).width, 120) / CAP;
    g.fillText(ch, x0 + C / 2, y0 + BASE, 120);
  };
  [...GLYPHS].forEach(draw);
  const tex = new THREE.CanvasTexture(cv);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  sheet = { tex, adv, cell, draw };
  return sheet;
}

// The atlas character for ch. A new one is drawn into a spare cell. On a full atlas an accented letter falls back to its plain one.

function glyph(ch) {
  const A = atlas();
  if (A.cell[ch] || !ch.trim()) return ch;
  if (Object.keys(A.cell).length < N * N) { A.draw(ch); A.tex.needsUpdate = true; return ch; }
  const plain = ch.normalize('NFD')[0];
  console.warn(`letters: the atlas is full, "${ch}" shows as "${A.cell[plain] ? plain : ' '}"`);
  return plain;
}

const HOLO_V = `
  attribute vec3 aCol; attribute vec2 aHolo;
  varying vec2 vUv, vH; varying vec3 vCol, vWP;
  void main() { vUv = uv; vH = aHolo; vCol = aCol; vec4 wp = modelMatrix * vec4(position, 1.); vWP = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`;
const HOLO_F = `
  uniform sampler2D uMap; uniform float uTime, uNight;
  varying vec2 vUv, vH; varying vec3 vCol, vWP;
  float h1(float x) { return fract(sin(x * 91.7) * 43758.5); }
  void main() {
    if (vH.y < 0. && !gl_FrontFacing) discard;
    float m = texture2D(uMap, vUv).a, halo = texture2D(uMap, vUv, 3.).a, t = uTime;
    float flick = mix(1., step(.07, h1(floor(t * 14.) + vH.x * 13.)), .85) * (.86 + .14 * sin(t * 31. + vH.x * 7.));
    float scan = mix(.6 + .4 * sin(vWP.y * 9. - t * 6.), .8, smoothstep(.15, .5, fwidth(vWP.y) * 2.));
    float roll = 1. + .5 * smoothstep(.96, 1., fract(vWP.y * .06 - t * .3));
    gl_FragColor = vec4(vCol * (m * 1.3 + halo * .45) * scan * roll * flick * abs(vH.y) * mix(.8, 1.2, uNight), 1.);
  }`;

const mats = new WeakMap(), UP = new THREE.Vector3(0, 1, 0), _c = new THREE.Color();

function materials(light) {
  if (!mats.has(light)) {
    const { tex } = atlas();
    const paint = lit(new THREE.MeshStandardMaterial({ map: tex, vertexColors: true, alphaTest: .5 }), light, { look: true, key: 'letters' });
    const holo = new THREE.ShaderMaterial({
      uniforms: { uMap: { value: tex }, uTime: light.uTime, uNight: light.uNight }, vertexShader: HOLO_V, fragmentShader: HOLO_F,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    mats.set(light, { paint, holo });
  }
  return mats.get(light);
}

export function signSet(light) {
  const paint = { pos: [], nor: [], uv: [], col: [], look: [] }, holo = { pos: [], uv: [], col: [], h: [] };
  let seed = 0;
  return {

    // Lays out text. at is the middle of the line (half the cap height up from the baseline) on the surface it sits on.
    // The letters stand 15 cm in front of it, or of their plate: back puts a plate of that color 12 cm out behind them
    // (a faint panel for holo). size is the cap height in m. flat lays them on the ground, read from the front side.
    // front hides a holo from behind, for two signs back to back.
    // around bends them round a vertical axis that far behind at.

    add(K, text, o = {}) {
      const A = atlas(), { at: p, yaw = 0, size = 2, color = 0xffffff, mode = 'plain', glow = mode === 'lit' ? 2.4 : mode === 'holo' ? 1 : 0, flat = false, align = 'center', back = null, front = false, track = .06, around = 0, lift = .15 } = o;
      const f = new THREE.Vector3(-Math.sin(yaw), 0, Math.cos(yaw)), right = new THREE.Vector3().crossVectors(UP, f), up = flat ? f.clone().negate() : UP.clone(), nrm = flat ? UP : f;
      const chars = [...text.normalize('NFC').toUpperCase()].map(glyph), ws = chars.map(ch => ((A.adv[ch] ?? .32) + track) * size), W = ws.reduce((s, w) => s + w, 0) - track * size;
      const Q = size * C / CAP, bottom = -size / 2 - (C - BASE) / C * Q, s0 = align === 'center' ? -W / 2 : align === 'right' ? -W : 0;
      const h = mode === 'holo', set = h ? holo : paint, id = ++seed, plate = back !== null && !flat && !h ? .12 : 0;
      _c.set(color);
      const quad = (c, gr, gn, uv0, k, lf) => {
        const q = [[-.5, 0], [.5, 0], [.5, 1], [-.5, 1]].map(([a, b]) => c.clone().addScaledVector(gr, a * Q).addScaledVector(up, bottom + b * Q).addScaledVector(gn, lf));
        for (const i of [0, 1, 2, 0, 2, 3]) {
          set.pos.push(q[i].x, q[i].y, q[i].z);
          set.uv.push(uv0[0] + (i === 1 || i === 2 ? 1 : 0) / N, uv0[1] + (i >= 2 ? 1 : 0) / N);
          set.col.push(_c.r, _c.g, _c.b);
          if (h) set.h.push(id, front ? -k : k); else { set.nor.push(gn.x, gn.y, gn.z); set.look.push(0, glow, .1, 0); }
        }
      };
      let s = s0;
      chars.forEach((ch, i) => {
        const mid = s + ws[i] / 2 - track * size / 2;
        s += ws[i];
        if (!A.cell[ch]) return;
        if (around) {
          const a = mid / around, n = right.clone().multiplyScalar(Math.sin(a)).addScaledVector(f, Math.cos(a));
          quad(p.clone().addScaledVector(f, -around).addScaledVector(n, around), new THREE.Vector3().crossVectors(UP, n), n, A.cell[ch], glow, lift + plate + (h ? .1 : 0));
        } else quad(p.clone().addScaledVector(right, mid), right, nrm, A.cell[ch], glow, lift + plate + (h ? .1 : 0));
      });
      if (h && back !== null) { _c.set(back); quad(p.clone().addScaledVector(up, size / 2 + (C - BASE) / C * Q - Q * .62), right.clone().multiplyScalar((W + size) / Q), nrm, A.cell['\u25a0'], .12, lift); }
      else if (plate) K.box(p.x - f.x * .03, p.y - size * .9, p.z - f.z * .03, W + size * .8, size * 1.8, .3, { yaw, color: back, gloss: .2 });
      return W;
    },

    meshes() {
      const out = [], { paint: pm, holo: hm } = materials(light);
      if (paint.pos.length) {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(paint.pos, 3));
        g.setAttribute('normal', new THREE.Float32BufferAttribute(paint.nor, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(paint.uv, 2));
        g.setAttribute('color', new THREE.Float32BufferAttribute(paint.col, 3));
        g.setAttribute('aLook', new THREE.Float32BufferAttribute(paint.look, 4));
        const m = new THREE.Mesh(g, pm);
        m.userData.noShadow = true;
        out.push(m);
      }
      if (holo.pos.length) {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(holo.pos, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(holo.uv, 2));
        g.setAttribute('aCol', new THREE.Float32BufferAttribute(holo.col, 3));
        g.setAttribute('aHolo', new THREE.Float32BufferAttribute(holo.h, 2));
        const m = new THREE.Mesh(g, hm);
        m.userData.noShadow = true;
        out.push(m);
      }
      return out;
    },
  };
}
