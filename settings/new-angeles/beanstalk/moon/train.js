// The loop's train as the rider in the other lane sees it, a few meters away: rounded cars with doors, seats and
// passengers. land/loop.js draws it near the camera and the lines' plain cars (land/city.js) beyond. Shapes INVENTED.
//
// Each function fills a set of shapes (kit.js) for one car that heads for +z. The origin is the middle of the cabin.

import * as THREE from 'three';
import { LINE } from './land/city.js';
import { ico } from './solid.js';

const { PI, abs, cos, sin, sqrt, sign } = Math;
const SHELL = 0xc3c9cc, DARK = 0x1b2026, FRAME = 0x3a4249, TRIM = 0x8e979d, WARM = 0xffd9a8;

// Half the car's section from the floor's edge to the roof, with a gap for the windows between SILL and HEAD.

const SILL = -.42, HEAD = .78, LOW = [[.95, -1.5], [1.24, -1.4], [1.35, -1.15], [1.38, SILL]], TOP = [[1.34, HEAD], [1.24, 1.08], [.98, 1.32], [.55, 1.45], [0, 1.5]], END = 7.7;

function strip(S, sec, z0, z1, look) {
  const pos = [];
  for (let i = 0; i + 1 < sec.length; i++) { const [a, b] = sec[i], [c, d] = sec[i + 1]; pos.push(a, b, z0, a, b, z1, c, d, z0, c, d, z0, a, b, z1, c, d, z1); }
  S.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)), look);
}

function rider(S, x, z, way, coat, k) {
  const ball = (r, y, dz, sy, o) => S.add(ico(r, 1).scale(1, sy, 1), { ...o, at: [x, y, z + dz * way] }), skin = [0x8a5a3c, 0xc99a78, 0x5c3a28, 0xe0b592][k % 4];
  S.add(new THREE.CapsuleGeometry(.17, .34, 3, 8).scale(1.15, 1, .75), { color: coat, glow: .16, at: [x, -.4, z] });
  ball(.12, .1, .02, 1.15, { color: skin, glow: .2 });
  ball(.128, .15, -.03, 1, { color: [0x1a1512, 0x3c2a1c, 0x86806e][k % 3], glow: .05 });
  for (const s of [-.1, .1]) S.box(x + s, -.86, z + .24 * way, .14, .15, .46, { color: 0x2c3440, glow: .08 }).box(x + s, -1.28, z + .45 * way, .12, .5, .14, { color: 0x2c3440, glow: .08 });
  if (k % 2) S.box(x, -.42, z + .34 * way, .22, .15, .02, { color: 0x9fdcff, glow: 1.4 });
}

export function carNear(S) {
  for (const s of [-1, 1]) {
    const side = sec => sec.map(([x, y]) => [x * s, y]);
    strip(S, side(LOW), -END, END, { color: SHELL, gloss: .6 });
    strip(S, side(TOP), -END, END, { color: SHELL, gloss: .6 });
    strip(S, side([[1.395, -.62], [1.395, -.54]]), -END, END, { color: LINE, glow: 1.6 });
    strip(S, side([[1.3, -1.28], [1.375, -1.1]]), -END, END, { color: 0x2f6f8a, gloss: .5 });

    // Pillars and window frames. Doors stand between the second and the third window from each end.

    for (let k = 0; k <= 8; k++) {
      const z = -7.4 + k * 1.85, door = k === 2 || k === 6;
      S.box(s * 1.33, SILL, z, .1, HEAD - SILL, .2, { color: FRAME, gloss: .5 });
      if (k === 8) continue;
      S.box(s * 1.35, SILL - .03, z + .925, .1, .07, 1.7, { color: FRAME, gloss: .5 }).box(s * 1.33, HEAD - .05, z + .925, .1, .08, 1.7, { color: FRAME, gloss: .5 });
      if (!door && k !== 5) continue;
      const m = z + .925;
      for (const e of [-.62, 0, .62]) S.box(s * 1.392, -1.12, m + e, .02, e ? 2 : 1.86, .035, { color: DARK });
      S.box(s * 1.36, .84, m, .06, .06, .7, { color: 0x8dffc0, glow: 1.5 }).box(s * 1.33, SILL, m, .08, HEAD - SILL, .08, { color: FRAME });
      for (const e of [-.12, .12]) S.box(s * 1.41, -.38, m + e, .03, .3, .03, { color: 0xffc46a, glow: .5 });
    }

    // Inside: a lit lining under the windows, a light along the ceiling and a rail over the seats.

    strip(S, side([[1.3, -1.3], [1.32, SILL]]), -END, END, { color: 0x8c7a66, glow: .22 });
    S.box(s * .72, 1.16, 0, .16, .05, 14.6, { color: WARM, glow: 2.1 });
    S.box(s * .5, .74, 0, .035, .035, 14, { color: TRIM, glow: .3 });
    for (let k = 0; k < 8; k++) {
      if (k === 2 || k === 5) { S.box(s * .5, -1.3, -6.45 + k * 1.85, .04, 2.45, .04, { color: 0xffc46a, glow: .35 }); continue; }
      const z = -6.45 + k * 1.85, way = k < 4 ? 1 : -1;
      S.box(s * .85, -.98, z, .84, .16, .5, { color: 0x2f7186, glow: .16 }).box(s * .85, -.88, z - .27 * way, .84, .86, .12, { color: 0x2f7186, glow: .2 }).box(s * .85, -.02, z - .27 * way, .5, .2, .1, { color: 0xd8d2c4, glow: .2 }).box(s * .85, -1.3, z, .3, .34, .3, { color: FRAME });
    }
  }
  S.box(0, -1.36, 0, 2.5, .07, 15.2, { color: 0x5a5149, glow: .12 }).box(0, 1.24, 0, 2.2, .04, 15.2, { color: 0xcfc4b2, glow: .3 });
  S.box(0, -1.29, 0, .5, .01, 14.6, { color: 0x86735c, glow: .16 });
  for (const e of [-1, 1]) S.box(0, -1.35, e * 7.62, 2.3, 2.5, .1, { color: 0x776a5a, glow: .16 }).box(0, -1.3, e * 7.55, .8, 2.05, .06, { color: 0x3b4650, glow: .1 }).box(0, .9, e * 7.55, .7, .16, .04, { color: 0x9fdcff, glow: 1.6 });
  S.box(0, 1.5, 0, .5, .12, 13, { color: TRIM }).box(0, -1.95, 0, 1.8, .5, 14, { color: DARK });
  for (const z of [-5, -1.4, 3.6]) S.box(0, 1.55, z, 1.2, .18, 1.6, { color: TRIM, gloss: .4 });

  rider(S, .9, -4.6, 1, 0xb8452f, 0); rider(S, -.86, -2.75 + 1.85, 1, 0x3f7f9c, 1); rider(S, -.9, 1.0, -1, 0xc79a3a, 2); rider(S, .84, 4.65, -1, 0x6a4f94, 3); rider(S, -.84, -6.45, 1, 0x4f8a5a, 4);

  // The bellows to the next car.

  for (let k = 0; k < 3; k++) S.box(0, -1.3, -END - .08 - k * .1, 2.2 - k % 2 * .16, 2.5 - k % 2 * .16, .06, { color: DARK });
}

// The nose, a loft from the car's section to a low point. The windshield is the dark band across its upper half.

function cab(S, dir) {
  const LONG = 4.1, N = 14, M = 28, shell = [], glass = [], ring = t => {
    const w = sqrt(1 - t ** 2.4), h = sqrt(1 - t ** 1.9);
    return Array.from({ length: M + 1 }, (_, i) => { const a = i / M * 2 * PI - PI / 2, c = cos(a), s = sin(a), y = (s > 0 ? 1.5 : 1.45) * sign(s) * abs(s) ** .62; return [1.38 * sign(c) * abs(c) ** .55 * w, -.55 + (y + .55) * h - .3 * t, dir * (END + LONG * t)]; });
  };
  const rows = Array.from({ length: N + 1 }, (_, i) => ring(sin(i / N * PI / 2)));
  for (let j = 0; j < N; j++) for (let i = 0; i < M; i++) {
    const a = rows[j][i], b = rows[j + 1][i], c = rows[j][i + 1], d = rows[j + 1][i + 1], up = i > M * .29 && i < M * .71 && j > 2 && j < 9;
    (up ? glass : shell).push(...a, ...b, ...c, ...c, ...b, ...d);
  }
  const mesh = (pos, look) => { const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); S.add(g, look); };
  mesh(shell, { color: SHELL, gloss: .65 });
  mesh(glass, { color: 0x0c141b, gloss: .95, glow: .1 });
  for (const s of [-1, 1]) {
    const lamp = (x, y, z, w, h, color, glow) => S.add(new THREE.SphereGeometry(1, 12, 8).scale(w * 1.35, h * 1.6, .2), { color: DARK, gloss: .8, at: [s * x, y, dir * z] }).add(new THREE.SphereGeometry(1, 12, 8).scale(w, h, .22), { color, glow, at: [s * x, y, dir * (z + .05)] });
    if (dir > 0) lamp(.74, -.86, 11.12, .24, .085, 0xf4fbff, 4.5); else lamp(.74, -.86, 11.12, .3, .07, 0xff2a22, 3.6);
  }
}
export const noseNear = S => cab(S, 1);
export const tailNear = S => cab(S, -1);
