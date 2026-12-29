// The Southwest Line's terminal at the Root: a closed station house from inside the column out between two legs, and a
// gatehouse with a scan curtain at each end of it. All of it is invented. The engine lays the track, both platforms and
// the name boards (centreStation in setting.js). This file adds the house round them.
//
// The house builds in its own frame. x runs out along the track from 2 m past the line's end, z across it and y up from the
// deck. The platforms run from x 4 to 68, their floor lies at y 1 and they end 9.4 m out.
// The house has no end wall, so its platforms look out into the Root's interior (root/).

import { ROUTES, STATIONS } from '../../../engine/transport.js';

const IN = 9.9, OUT = 12, ROOF = 11, LOW = -3.5, HOUSE = [-1.5, 68], GATE = [69, 93], GATE_IN = 7.5, MOUTH = 9;

// The track runs straight through the station and its gatehouse, so two of its points give the frame: its origin p in the
// world and the angle a of its x axis. It is null in a map without the station.

export function houseFrame() {
  const R = ROUTES.find(R => R.root), stop = STATIONS.find(s => s.house && s.route === R);
  if (!stop) return null;
  const s = stop.s - 36, p = R.curve.getPointAt(s / R.len), q = R.curve.getPointAt((s + 70) / R.len);
  return { route: R, stop: stop.s, p, a: Math.atan2(q.z - p.z, q.x - p.x), x0: HOUSE[0], half: OUT, top: ROOF + 1 };
}

// EYE is where along x a camera in the gatehouse swaps the city for the interior: 2 m inside each curtain.

export const EYE = [GATE[0] + 1.5, GATE[1] - 2.4];

export function station(H, group, { add, bins, rgb: { WARM, CYAN } }) {
  const THREE = H.THREE, F = houseFrame();
  if (!F) return [];
  const { p, a } = F;
  const M = new THREE.Matrix4().makeRotationY(-a).setPosition(p.x - group.position.x, p.y - group.position.y, p.z - group.position.z);
  const ground = group.position.y - p.y;
  const box = (x, y, z, l, h, w) => new THREE.BoxGeometry(l, h, w).translate(x, y, z);
  const put = (key, g, c) => add(key, g.applyMatrix4(M), c);
  const span = ([x0, x1], y, z, h, w) => box((x0 + x1) / 2, y, z, x1 - x0, h, w);

  // ---------- the opening in the column ----------
  // carve() cuts every triangle at the faces of a block in the house's frame and drops what lies inside it.

  const back = M.clone().invert(), CUT = [[1, HOUSE[0] + .7], [-1, -30], [1, LOW + .4, 1], [-1, -ROOF - .6, 1], [1, -OUT + .6, 2], [-1, -OUT + .6, 2]];
  const carve = g => {
    const names = Object.keys(g.attributes), pos = g.attributes.position, v = new THREE.Vector3();
    const size = names.map(n => g.attributes[n].itemSize), out = names.map(() => []);
    const side = (t, [s, d, axis = 0]) => s * t.local[axis] - d;
    const keep = poly => { for (let i = 1; i < poly.length - 1; i++) for (const c of [poly[0], poly[i], poly[i + 1]]) names.forEach((_, k) => out[k].push(...c.at[k])); };
    const mix = (b, c, t) => ({ local: b.local.map((e, i) => e + (c.local[i] - e) * t), at: b.at.map((l, k) => l.map((e, i) => e + (c.at[k][i] - e) * t)) });
    let hit = false;
    for (let i = 0; i < pos.count; i += 3) {
      let poly = [0, 1, 2].map(j => ({ local: v.fromBufferAttribute(pos, i + j).applyMatrix4(back).toArray(), at: names.map((n, k) => Array.from(g.attributes[n].array.subarray((i + j) * size[k], (i + j + 1) * size[k]))) }));
      if (CUT.some(c => poly.every(t => side(t, c) <= 0))) { keep(poly); continue; }
      hit = true;
      for (const c of CUT) {
        const inside = [], outside = [];
        poly.forEach((b, j) => {
          const e = poly[(j + 1) % poly.length], d0 = side(b, c), d1 = side(e, c);
          (d0 > 0 ? inside : outside).push(b);
          if (d0 > 0 !== d1 > 0) { const m = mix(b, e, d0 / (d0 - d1)); inside.push(m); outside.push(m); }
        });
        if (outside.length > 2) keep(outside);
        poly = inside;
        if (poly.length < 3) break;
      }
    }
    if (hit) names.forEach((n, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(out[k], size[k])));
  };
  const hole = new THREE.Box3(new THREE.Vector3(HOUSE[0], LOW, -OUT), new THREE.Vector3(30, ROOF + 1, OUT)), bound = new THREE.Box3();
  for (const key of ['body', 'steel', 'glow']) for (const g of bins[key] ?? []) if (bound.setFromBufferAttribute(g.attributes.position).applyMatrix4(back).intersectsBox(hole)) carve(g);

  // ---------- shells ----------
  // tube() closes a stretch with walls, a floor under the deck and a roof with bevelled edges.

  const tube = (x, wi, wo, top) => {
    const t = wo - wi, b = 2.6;
    for (const s of [-1, 1]) {
      put('steel', span(x, (LOW + top - b) / 2, s * (wi + t / 2), top - b - LOW, t));
      put('steel', box(0, 0, 0, x[1] - x[0], 1, b * 1.75).rotateX(s * Math.PI / 4).translate((x[0] + x[1]) / 2, top - b / 2 + .1, s * (wo - b / 2 - .2)));
      put('dark', span(x, .3, s * (3.3 + (wi - 3.3) / 2), .3, wi - 3.3));
    }
    put('steel', span(x, top + .45, 0, .9, 2 * (wo - b) + .4));
    put('steel', span(x, LOW - .35, 0, .7, 2 * wo));
  };
  tube(HOUSE, IN, OUT, ROOF);
  tube(GATE, GATE_IN, MOUTH, ROOF - 1);

  // ---------- the house outside: ribs, a lit window band and cyan edges ----------

  for (let x = 14; x <= 66; x += 8) {
    for (const s of [-1, 1]) {
      put('steel', box(x, (LOW + ROOF) / 2 - 1.6, s * (OUT + .35), 1.1, ROOF - LOW - 2.4, .9));
      if (x > 60) continue;
      for (const d of [2.4, 4, 5.6]) put('glow', box(x + d, 5, s * (OUT + .04), 1.15, 4.2, .1), [.62, .42, .22]);
    }
    put('steel', box(x, ROOF + 1.2, 0, 1.1, .8, 2 * OUT - 4));
  }
  for (const s of [-1, 1]) put('glow', box(39, LOW + .1, s * (OUT + .1), 58, .22, .25), CYAN);
  put('glow', box(39, ROOF + 1.75, 0, 58, .25, .5), CYAN);

  // ---------- piers: pairs of columns down to the plaza ----------

  for (const x of [38, 60, 82]) {
    const w = x > 68 ? 5.6 : 8.4, top = LOW - .7;
    put('dark', box(x, top - 1.1, 0, 3, 2.2, 2 * w + 3.4));
    for (const s of [-1, 1]) {
      put('dark', box(x, (ground + top - 2) / 2, s * w, 2.4, top - 2 - ground, 2.4));
      put('steel', box(x, ground + 1.2, s * w, 4, 2.4, 4));
      put('glow', box(x + 1.25, top - 3.4, s * w, .1, 1.2, 1.6), CYAN);
    }
  }

  // ---------- the hall: frames of light ----------

  const LIGHT = [1.15, 1.05, .92];
  const frame = (x, w, top) => {
    for (const s of [-1, 1]) {
      put('steel', box(x, top / 2 + .4, s * (w - .3), 1, top - .8, .6));
      put('glow', box(x, top / 2 + .6, s * (w - .63), .22, top - 2.6, .08), LIGHT);
      put('glow', box(0, 0, 0, .22, .08, 2.3).rotateX(s * Math.PI / 4).translate(x, top - 1.15, s * (w - 1.35)), LIGHT);
    }
    put('steel', box(x, top - .25, 0, 1, .5, 2 * w));
    put('glow', box(x, top - .54, 0, .22, .08, 2 * w - 4.3), LIGHT);
  };
  for (const x of [8, 16, 24, 32, 40, 48, 56, 64]) frame(x, IN, ROOF);
  for (const s of [-1, 1]) put('glow', span([4, 68], 1.06, s * (IN - .5), .05, .12), [.25, .8, 1.1]);

  // Buffer stops close the track.

  put('dark', box(2.2, .9, 0, 1.2, 1.6, 4.4));
  for (const s of [-1, 1]) put('glow', box(2.85, 1.1, s * 1.5, .1, .4, .5), [2.2, .2, .1]);

  // ---------- the gatehouse ----------
  // The wall between hall and gatehouse and the outer portal each frame a curtain. The portal steps out from the tube.

  const wall = (x, l, w, top) => {
    const half = GATE_IN - .4, hi = ROOF - 2.2;
    for (const s of [-1, 1]) put('steel', box(x, (LOW + top) / 2, s * (half + w) / 2, l, top - LOW, w - half));
    put('steel', box(x, (hi + top) / 2, 0, l, top - hi, 2 * half));
    put('steel', box(x, (LOW - .1) / 2 - 1.4, 0, l, 1.2, 2 * half));
  };
  wall(68.5, 1.2, OUT, ROOF);
  wall(GATE[1] - .4, 2.6, MOUTH + 2, ROOF + 2.4);
  for (const x of [73, 77, 81, 85, 89]) frame(x, GATE_IN, ROOF - 1);
  const X = GATE[1] + .95;
  for (const s of [-1, 1]) {
    put('glow', box(X, (ROOF - 2) / 2 - .2, s * (GATE_IN - .1), .12, ROOF - 1.6, .3), WARM);
    put('glow', box(X, (LOW + ROOF) / 2 + 1, s * (MOUTH + 1.7), .12, ROOF - LOW + 1.4, .25), CYAN);
  }
  put('glow', box(X, ROOF - 2, 0, .12, .3, 2 * GATE_IN), WARM);
  put('glow', box(X, ROOF + 2.2, 0, .12, .25, 2 * MOUTH + 3.6), CYAN);

  // ---------- signs ----------
  // Both signs share one texture: the line's name over the mouth, and the way to the pods over the end wall's doors.

  const tex = H.canvasTexture(1024, 256, g => {
    g.fillStyle = '#05080c'; g.fillRect(0, 0, 1024, 256);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '600 74px "Gill Sans", "Trebuchet MS", sans-serif';
    g.fillStyle = '#7bd389'; g.fillText('THE BEANSTALK', 512, 66, 960);
    g.fillStyle = '#eaf3ff'; g.fillText('PODS TO MIDWAY', 512, 194, 960);
  });
  const sign = (x, y, w, h, row) => {
    const g = new THREE.PlaneGeometry(w, h).rotateY(Math.PI / 2).translate(x, y, 0), uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setY(i, (uv.getY(i) + row) / 2);
    return g.applyMatrix4(M).toNonIndexed();
  };
  const merged = [sign(X + .02, ROOF + .15, 14, 1.75, 1), sign(HOUSE[0] + .95, 10, 11, 1.38, 0)];
  const signs = new THREE.BufferGeometry();
  for (const n of ['position', 'normal', 'uv']) signs.setAttribute(n, new THREE.Float32BufferAttribute(merged.flatMap(g => Array.from(g.attributes[n].array)), n === 'uv' ? 2 : 3));
  const boards = new THREE.Mesh(signs, new THREE.MeshBasicMaterial({ map: tex }));
  group.add(boards);

  // ---------- scan curtains ----------
  // Each end of the gatehouse is a scanner: a dark sheet with a grid of beams, a gauge the shape of a train and a bar of
  // light that sweeps over both. Projector heads stand round the frame. The sheet hides what lies behind it. It opens
  // from the gauge outward as the eye comes within 18 m, and stands clear of the frame at 11 m.

  const Y0 = LOW, Y1 = ROOF - 2.2, HW = GATE_IN - .4, SHEETS = [68.5, GATE[1] - .4];
  for (const x of SHEETS) for (const e of [-1, 1]) {
    const X = x + e * (x > 80 ? 1.45 : .75);
    for (const s of [-1, 1]) for (let y = 1.4; y < Y1 - .6; y += 1.8) {
      put('steel', box(X, y, s * (HW - .1), .5, .9, .55));
      put('glow', box(X, y, s * (HW - .42), .2, .5, .12), CYAN);
    }
    for (let z = -5.4; z < 5.5; z += 1.8) {
      put('steel', box(X, Y1 - .1, z, .5, .55, .9));
      put('glow', box(X, Y1 - .42, z, .2, .12, .5), CYAN);
    }
  }
  const sheets = SHEETS.map(x => {
    const g = new THREE.PlaneGeometry(2 * HW, Y1 - Y0).rotateY(Math.PI / 2).translate(x, (Y0 + Y1) / 2, 0).applyMatrix4(M).toNonIndexed();
    const c = new THREE.Vector3(x, 2.6, 0).applyMatrix4(M);
    return g.setAttribute('aMid', new THREE.Float32BufferAttribute(Array.from({ length: 6 }, () => c.toArray()).flat(), 3));
  });
  const sheet = new THREE.BufferGeometry();
  for (const n of ['position', 'uv', 'aMid']) sheet.setAttribute(n, new THREE.Float32BufferAttribute(sheets.flatMap(g => Array.from(g.attributes[n].array)), n === 'uv' ? 2 : 3));
  const curtain = new THREE.Mesh(sheet, new THREE.ShaderMaterial({
    uniforms: H.U, side: THREE.DoubleSide, transparent: true,
    vertexShader: `attribute vec3 aMid; varying vec3 vW; varying vec2 vP; varying float vEye;
      void main(){
        vP = vec2((uv.x - .5) * ${(2 * HW).toFixed(2)}, ${Y0.toFixed(2)} + uv.y * ${(Y1 - Y0).toFixed(2)});
        vEye = distance(cameraPosition, (modelMatrix * vec4(aMid, 1.)).xyz);
        vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: `uniform float uTime; varying vec3 vW; varying vec2 vP; varying float vEye; ${H.FOG_GLSL}

      // A line of half width w at distance d, never thinner than a pixel. A thin one dims in place of its width.

      float line(float d, float w){ float px = fwidth(d) * .75, W = max(w, px); return (1. - smoothstep(W * .6, W * 1.4, abs(d))) * w / W; }
      float grid(float v, float pitch, float w){ float px = fwidth(v) * .75, W = max(w, px); float d = abs(fract(v / pitch - .5) - .5) * pitch; return mix((1. - smoothstep(W * .6, W * 1.4, d)) * w / W, 2. * w / pitch, smoothstep(.25, .6, px / pitch)); }
      void main(){
        if (vW.y > uClipTop) discard;

        // d is the distance from the gauge. The opening's edge runs from inside the gauge out past the frame.

        vec2 q = abs(vP - vec2(0., 2.5)) - vec2(1.1, 1.5);
        float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - .9;
        float edge = mix(-2.6, 11.5, 1. - smoothstep(11., 18., vEye)), cut = d - edge;
        if (cut < 0.) discard;

        // The bar runs up and down in 5 s and leaves a veil of light on the side it came from.

        float ph = fract(uTime / 5.), up = ph < .5 ? 1. : -1., bar = mix(-1.2, ${(Y1 + .4).toFixed(1)}, smoothstep(0., 1., abs(1. - 2. * ph)));
        float behind = (vP.y - bar) * up, veil = step(0., behind) * exp(-behind * .55), sweep = line(vP.y - bar, .07);
        vec3 ice = vec3(.35, 1.4, 2.2), warm = vec3(1.7, 1.25, .8);
        float rim = min(${HW.toFixed(1)} - abs(vP.x), ${Y1.toFixed(1)} - vP.y);
        vec3 c = vec3(.01, .024, .036) + ice * (.05 * exp(-rim * .7) + .035 * veil);
        c += ice * (grid(vP.x, .9, .018) + grid(vP.y + .2, .9, .018)) * (.16 + .8 * veil);
        c += ice * grid(d, 1.8, .03) * step(.9, d) * .35 * (.5 + .5 * sin(d * 1.6 - uTime * 3.));
        c += warm * line(d, .06) * (.7 + 1.2 * veil);
        c += mix(ice, vec3(2.4), .4) * (sweep * 1.5 + .25 * exp(-abs(vP.y - bar) * 3.));
        c += mix(ice, vec3(2.4), .3) * exp(-cut * 5.) * step(-2.5, edge) * .9;
        gl_FragColor = vec4(fogged(c, vW), 1.);
      }`,
  }));
  group.add(curtain);
  return [boards, curtain];
}
