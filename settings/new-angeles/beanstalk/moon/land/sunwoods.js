// Sunwoods Golf Course. A long clear vault on a bent axis covers fairways, greens and a lake, under a rail of
// daylight lamps. A stepped clubhouse stands half inside the glass. The course and the shapes are INVENTED.

import { SITES } from '../layout.js';
import { figure, hopper, trails, rover, live, air } from './arena.js';
import { haze } from './tycho.js';

export const site = { ...SITES.sunwoods, accent: 0x9be070 };

// The vault's axis runs HALF each way along s and bows by BOW. W is the vault's half width, H its height. A round end
// closes each side. t runs across, toward the south.

const HALF = 285, W = 98, H = 56, BOW = 46, FULL = HALF + W, TURF = [2048, 512];

// Leaves as cut-out sprays. clump() puts n cards round a point, faced outward. geometry() closes the set, mesh() draws it
// once, and over() draws it at every place of an instanced mesh, in that mesh's colors.

export function foliage(K) {
  const { THREE, V, TAU } = K, pos = [], nor = [], uv = [], col = [], c = new THREE.Color(), n = new V(), a = new V(), b = new V();
  let seed = 7;
  const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const mat = () => {
    const cv = document.createElement('canvas'), g = cv.getContext('2d');
    cv.width = cv.height = 128;
    for (let i = 0; i < 74; i++) { const e = r() * TAU, d = Math.sqrt(r()) * 52, k = 150 + Math.floor(r() * 105); g.fillStyle = `rgb(${k},${k},${k})`; g.beginPath(); g.ellipse(64 + Math.cos(e) * d, 64 + Math.sin(e) * d, 8 + r() * 5, 2.8 + r() * 2, e + r() - .5, 0, TAU); g.fill(); }
    const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
    return K.lit(new THREE.MeshStandardMaterial({ map, vertexColors: true, alphaTest: .4, side: THREE.DoubleSide, roughness: 1 }), { key: 'leaf cards', emit: 'totalEmissiveRadiance += diffuseColor.rgb * mix(.34, .42, uNight);' });
  };
  const F = {
    clump(p, w, h, count, tones, size = .5) {
      for (let i = 0; i < count; i++) {
        const u = 1 - 2 * (i + .5) / count, t = i * 2.39996 + r(), m = Math.sqrt(1 - u * u), f = .62 + r() * .4, s = w * size * (.75 + r() * .5);
        n.set(Math.cos(t) * m, u, Math.sin(t) * m); a.set(r() - .5, r() - .5, r() - .5).cross(n).normalize(); b.crossVectors(n, a); a.addScaledVector(n, r() * .7 - .35);
        c.set(tones[Math.floor(r() * tones.length)]).multiplyScalar((.95 + .4 * u) * (.85 + r() * .4));
        for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { pos.push(p.x + n.x * w * f + (a.x * x + b.x * y) * s, p.y + n.y * h * f + (a.y * x + b.y * y) * s, p.z + n.z * w * f + (a.z * x + b.z * y) * s); nor.push(n.x, n.y + .5, n.z); uv.push(x * .5 + .5, y * .5 + .5); col.push(c.r, c.g, c.b); }
      }
    },
    geometry() { const g = new THREE.BufferGeometry(); for (const [k, v, q] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', col, 3]]) { g.setAttribute(k, new THREE.Float32BufferAttribute(v, q)); v.length = 0; } return g; },
    mesh() { const m = new THREE.Mesh(F.geometry(), mat()); m.userData.noShadow = true; K.group.add(m); return m; },
    over(from) { const m = new THREE.InstancedMesh(F.geometry(), mat(), from.count); m.instanceMatrix = from.instanceMatrix; m.instanceColor = from.instanceColor; m.computeBoundingSphere(); m.userData.noShadow = true; K.group.add(m); return m; },
  };
  return F;
}

// Points of light on slow paths, one draw. arc(p, v, o) throws a drop from p at the speed v (m/s) and lets lunar gravity
// bring it down after `life` seconds. fly(p, reach, o) lets a firefly wander within reach. done() makes the mesh.

export function drops(K) {
  const { THREE, light } = K, pos = [], vel = [], how = [], col = [], c = new THREE.Color();
  const put = (p, v, mode, { size = .3, life = 5, phase = 0, color = 0xdff4ff, k = 1 }) => { pos.push(p.x, p.y, p.z); vel.push(v.x, v.y, v.z); how.push(mode * 100 + size, life, phase); c.set(color).multiplyScalar(k); col.push(c.r, c.g, c.b); };
  return {
    arc: (p, v, o = {}) => put(p, v, 0, { life: v.y / .81, ...o }),
    fly: (p, v, o = {}) => put(p, v, 1, { life: 9, color: 0xe6ff7a, ...o }),
    done() {
      const g = new THREE.BufferGeometry();
      for (const [k, v] of [['position', pos], ['aVel', vel], ['aHow', how], ['aCol', col]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, 3));
      const m = new THREE.Points(g, new THREE.ShaderMaterial({
        uniforms: { uTime: light.uTime, uTall: light.uTall }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        vertexShader: `attribute vec3 aVel, aHow, aCol; uniform float uTime, uTall; varying vec3 vC;
          void main() {
            float fly = step(50., aHow.x), size = aHow.x - 100. * fly, f = fract(uTime / aHow.y + aHow.z), a = f * aHow.y, w = uTime * 6.2832 / aHow.y + aHow.z * 40.;
            vec3 p = position + mix(aVel * a - vec3(0., .81 * a * a, 0.), aVel * vec3(sin(w) + .5 * sin(w * 1.7 + 2.), sin(w * 1.3), cos(w * .8 + aHow.z * 9.)), fly);
            float k = mix(smoothstep(0., .06, f) * smoothstep(1., .8, f), pow(.5 + .5 * sin(uTime * 1.9 + aHow.z * 60.), 3.), fly);
            vec4 mv = viewMatrix * modelMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv;
            float px = size * uTall * projectionMatrix[1][1] / max(-mv.z, .1), s = clamp(px, 2., 60.); gl_PointSize = s; vC = aCol * k * clamp(px / s, .25, 1.);
          }`,
        fragmentShader: 'varying vec3 vC; void main() { float a = max(1. - length(gl_PointCoord - .5) * 2., 0.); gl_FragColor = vec4(vC * (a * a + smoothstep(.5, .9, a)), 1.); }',
      }));
      m.frustumCulled = false; m.renderOrder = 5; m.userData.noShadow = true; K.group.add(m);
      return m;
    },
  };
}

export default async function build(K) {
  const { THREE, V, HUE, P, at, rnd, ring, TAU, lerp, face } = K, [X, Z] = K.center, Y = at(X, Z), near = K.near(1100), F = live(K), A = air(K), leaves = foliage(K), D = drops(K), lamps = haze(K), clamp = THREE.MathUtils.clamp, smooth = THREE.MathUtils.smoothstep;
  K.place({
    name: 'Sunwoods Golf Course', kicker: 'Golf under glass', district: site.district, at: P(X, 12, Z), view: { get dist() { return innerWidth < innerHeight ? 700 : 640; }, get az() { return innerWidth < innerHeight ? 74 : 14; }, pol: 63 },
    text: [
      'Sunwoods is a members-only golf course under a long, curved glass vault. A rail of daylight lamps hangs below the ridge and lights five holes, two groves of blossom and a lake with a humpback bridge. The clubhouse stands half inside the glass, three terraces under a wave of timber roof. Members land at a private hopper pad and walk in through a glass corridor.',
      'A good drive stays up for about thirteen seconds. The turf was bred for lunar gravity, with roots that hold the thin soil down when a club digs in, and sprinklers run over it all day. It drinks more water than a street in Tranquility Home, and guests who bring that up are not invited again.',
      'District Manager Hubbard plays here with Colonel Metzger when she is over from Armstrong Base. They usually go around without partners, and they stop talking when the bioroid caddie comes near with the bag.',
    ],
  });

  const axis = s => { const c = clamp(s, -HALF, HALF), z = BOW * (.5 - (c / HALF) ** 2), k = -2 * BOW * c / HALF / HALF; return { x: X + c + (s - c), z: Z + z + (s - c) * k, k }; };
  const pt = (s, t, y = 0) => { const a = axis(s), n = Math.hypot(1, a.k); return new V(a.x - a.k / n * t, Y + y, a.z + t / n); };
  const wide = s => Math.abs(s) <= HALF ? W : Math.sqrt(Math.max(0, W * W - (Math.abs(s) - HALF) ** 2));

  // ---------- course ----------

  // Everything lies in (s, t). Holes: tee, bend and green. Water and bunkers: s, t, radii, turn.

  const HOLES = [[[-300, -28], [-190, -62], [-88, -48]], [[-40, -72], [60, -60], [176, -58]], [[322, -30], [300, 34], [214, 46]], [[150, 66], [62, 34], [-36, 42]], [[-96, 72], [-190, 62], [-292, 34]]];
  const LAKE = [[-10, -8, 58, 19, .12], [48, -16, 34, 16, -.3], [-62, 4, 30, 14, .3]], SAND = [[-112, -66, 10, 5, .4], [-72, -32, 7, 9, .2], [150, -76, 11, 5, .1], [196, -38, 9, 6, -.5], [196, 62, 6, 9, .3], [232, 28, 11, 5, .2], [-14, 52, 8, 3.6, -.1], [-62, 46, 7, 4.5, .4], [-276, 54, 10, 5, -.4], [-250, -52, 8, 5, .2], [250, -48, 9, 5, .5]];
  const inEll = ([x, y, a, b, r], s, t) => { const c = Math.cos(r), d = Math.sin(r), p = s - x, q = t - y; return Math.hypot((p * c + q * d) / a, (q * c - p * d) / b); };
  const lake = (s, t) => Math.min(...LAKE.map(e => inEll(e, s, t))), WATER = 1.5;
  const land = (s, t) => {
    let h = 3.4 + 1.9 * Math.sin(s * .028 + 1) * Math.cos(t * .045) + 1.3 * Math.sin(s * .061 + t * .05) + 2.6 * smooth(Math.abs(t), 52, 92);
    for (const [, , [gs, gt]] of HOLES) h = lerp(h, 4.6, 1 - smooth(Math.hypot(s - gs, t - gt), 10, 26));
    h = lerp(.6, h, smooth(lake(s, t), .86, 1.5));
    return lerp(1.6, h, smooth(wide(s) - Math.abs(t), 1, 12));
  };

  const free = (s, t) => { if (Math.abs(t) > wide(s) - 7 || lake(s, t) < 1.35 || SAND.some(e => inEll(e, s, t) < 1.6)) return false; for (const [a, b, c] of HOLES) for (let i = 0; i <= 14; i++) { const u = i / 14, k = 1 - u; if (Math.hypot(k * k * a[0] + 2 * k * u * b[0] + u * u * c[0] - s, k * k * a[1] + 2 * k * u * b[1] + u * u * c[1] - t) < 19) return false; } return !(s > -62 && s < 62 && t > 62); };
  const spot = [], TREES = K.quality === 'low' ? 150 : 330;
  await K.rest();
  for (let i = 0; i < 9000 && spot.length < TREES; i++) { const s = lerp(-FULL, FULL, rnd()), t = lerp(-W, W, rnd()); if (free(s, t) && Math.sin(s * .05 + 2) + Math.cos(t * .11 + s * .02) + rnd() * 1.6 > .6) spot.push([s, t]); }

  // The turf is painted: rough, mown fairways, collars, greens, sand and paths. Alpha 0 marks water.

  const cv = document.createElement('canvas'), g = cv.getContext('2d'), ov = document.createElement('canvas'), f = ov.getContext('2d');
  cv.width = ov.width = TURF[0]; cv.height = ov.height = TURF[1];
  const kx = TURF[0] / (2 * FULL), ky = TURF[1] / (2 * W), run = (c, q, w, col) => { c.strokeStyle = col; c.lineWidth = w * kx; c.lineCap = 'round'; c.beginPath(); c.moveTo((q[0][0] + FULL) * kx, (q[0][1] + W) * ky); c.quadraticCurveTo((q[1][0] + FULL) * kx, (q[1][1] + W) * ky, (q[2][0] + FULL) * kx, (q[2][1] + W) * ky); c.stroke(); };
  const oval = (c, [x, y, a, b, r], col, e = 0) => { c.fillStyle = col; c.beginPath(); c.ellipse((x + FULL) * kx, (y + W) * ky, (a + e) * kx, (b + e) * ky, r, 0, TAU); c.fill(); };
  await K.rest();
  g.fillStyle = '#29472a'; g.fillRect(0, 0, ...TURF);
  for (let i = 0; i < 5200; i++) { g.fillStyle = `rgba(${[['20,58,18', '74,104,34', '42,86,30'][i % 3]]},${.1 + rnd() * .22})`; g.beginPath(); g.ellipse(rnd() * TURF[0], rnd() * TURF[1], 4 + rnd() * 26, 3 + rnd() * 12, rnd() * 3, 0, TAU); g.fill(); }
  for (const [i, q] of HOLES.entries()) {
    run(g, q, 42, 'rgba(74,116,52,.9)');
    f.globalCompositeOperation = 'source-over'; f.clearRect(0, 0, ...TURF); run(f, q, 31, '#5f9a3c');
    f.globalCompositeOperation = 'source-atop'; f.fillStyle = '#a2d468';
    f.save(); f.translate(TURF[0] / 2, TURF[1] / 2); f.rotate(i % 2 ? .5 : -.45); for (let x = -1400; x < 1400; x += 60) f.fillRect(x, -1400, 30, 2800); f.restore();
    g.drawImage(ov, 0, 0);
    const [t0, , e] = q; oval(g, [...e, 19, 14, .3 * i], '#4f8a3a');
    { const x = (e[0] + FULL) * kx, y = (e[1] + W) * ky, w = g.createRadialGradient(x, y, 0, x, y, 34 * kx); w.addColorStop(0, 'rgba(240,255,190,.75)'); w.addColorStop(1, 'rgba(240,255,190,0)'); g.fillStyle = w; g.save(); g.translate(x, y); g.scale(1, ky / kx); g.translate(-x, -y); g.fillRect(x - 40 * kx, y - 40 * kx, 80 * kx, 80 * kx); g.restore(); }
    oval(g, [...e, 15, 10.5, .3 * i], '#dcf7a4'); oval(g, [...t0, 8, 5, 0], '#b8e07c');
  }
  g.setLineDash([]); g.lineWidth = 9; g.strokeStyle = '#dccda6';
  await K.rest();
  for (const y of [-86, 86]) { g.beginPath(); for (let s = -300; s <= 300; s += 10) g.lineTo((s + FULL) * kx, (y + 4 * Math.sin(s * .04) + W) * ky); g.stroke(); }
  for (const [s, t] of spot) { oval(g, [s + 1, t + 1, 4.6, 4, 0], 'rgba(6,20,8,.22)'); oval(g, [s + .6, t + .6, 2.6, 2.3, 0], 'rgba(6,20,8,.3)'); }
  for (const e of SAND) { oval(g, e, '#3c5f2c', 1.8); oval(g, e, '#fff3cf'); }
  for (const e of LAKE) oval(g, e, '#a89a70', 2.6);
  g.globalCompositeOperation = 'destination-out'; for (const e of LAKE) oval(g, e, '#000');
  const map = new THREE.CanvasTexture(cv);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; map.premultiplyAlpha = false;

  const NS = 150, NT = 34, pos = [], uv = [], idx = [], es = i => { const u = i / NS * 2 - 1, c = .76; return Math.abs(u) < c ? u / c * HALF : Math.sign(u) * (HALF + W * .998 * Math.sin((Math.abs(u) - c) / (1 - c) * Math.PI / 2)); };
  for (let i = 0; i <= NS; i++) for (let j = 0; j <= NT; j++) {
    const s = es(i), t = (j / NT * 2 - 1) * wide(s), p = pt(s, t, lake(s, t) < 1 ? WATER : Math.max(land(s, t), WATER + .02));
    await K.rest();
    pos.push(p.x, p.y, p.z); uv.push((s + FULL) / (2 * FULL), 1 - (t + W) / (2 * W));
    if (i < NS && j < NT) { const a = i * (NT + 1) + j, b = a + NT + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  }
  const tg = new THREE.BufferGeometry();
  tg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); tg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); tg.setIndex(idx); tg.computeVertexNormals();
  const tm = new THREE.MeshStandardMaterial({ map, roughness: .9, side: THREE.DoubleSide });
  K.lit(tm, {
    key: 'sunwoods turf', emit: `
      float pxw = max(length(fwidth(vWP)), 1e-3), wet = 1. - smoothstep(.35, .65, diffuseColor.a);
      vec3 grass = diffuseColor.rgb / max(diffuseColor.a, .4) * (.9 + .2 * cell(floor(vWP.xz * 2.)) * (1. - smoothstep(.2, .8, pxw)));

      // Lake: slow, tall ripples that carry the lamps' reflection.

      vec2 w = vWP.xz; float rip = sin(w.x * .21 + uTime * .5 + sin(w.y * .17)) + sin(w.y * .34 - uTime * .37 + w.x * .08);
      vec3 rf = reflect(normalize(vWP - cameraPosition), normalize(vec3(cos(w.x * .21 + uTime * .5) * .05, 1., cos(w.y * .34 - uTime * .37) * .06)));
      vec3 pond = mix(vec3(.008, .045, .06), vec3(.02, .12, .14), .5 + .25 * rip) + vec3(1., .92, .7) * pow(max(rf.y, 0.), 8.) * .3 * smoothstep(.5, 1.9, rip);
      diffuseColor = vec4(mix(grass, pond * .5, wet), 1.);
      totalEmissiveRadiance = mix(grass * vec3(1., .97, .82) * mix(.5, .62, uNight) * (.68 + 1.9 * vMapUv.y * (1. - vMapUv.y)), pond, wet);`,
  });
  const turf = new THREE.Mesh(tg, tm);
  turf.userData.noShadow = true;
  turf.userData.far = true;
  K.group.add(turf);

  // ---------- glass ----------

  // Its long axis bows like the course. Lamps light the dust along the wall, and buttresses brace the collar.

  const VG = K.glass(X, Z, W, { h: H / W, long: HALF, bow: BOW, ribs: 22, rings: 3, tint: 0xa6f08a, glow: .8, y: Y - .4, collar: 4.4, ribGlow: .5, ribColor: 0xe4e8e6, collarColor: 0xc9c5ba, collarGlow: 1.8, win: .5, birds: .6 }), foot = 4;

  await K.rest();

  // Light slides over the outside of the glass, and mist lies inside along the wall. One mesh: aSkin is 0 on the glass and
  // the mist's strength in it.

  {
    const pos = [], skin = [], span = [], idx = [], grid = (n, m, f, kind) => { const o = pos.length / 3; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const [p, k] = f(i / n, j / m); pos.push(p.x, p.y, p.z); skin.push(kind ? k : 0); span.push(es(i / n * NS), j / m); if (i < n && j < m) { const a = o + i * (m + 1) + j, b = a + m + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); } } };
    grid(110, 16, (u, v) => { const s = es(u * NS), a = v * Math.PI, w = wide(s) + .7, k = w / W; return [pt(s, -Math.cos(a) * w, foot + Math.sin(a) * (H + .7) * k), 0]; });
    for (const [inset, h, k] of [[3, 13, .5], [9, 9, .4], [17, 6, .3]]) for (const e of [-1, 1]) grid(110, 3, (u, v) => { const s = es(u * NS), w = Math.max(wide(s) - inset - v * 3, 0); return [pt(s, e * w, 2 + v * h), k * (1 - v) * Math.min(1, w / 30)]; }, 1);
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('aSkin', new THREE.Float32BufferAttribute(skin, 1)).setAttribute('aAt', new THREE.Float32BufferAttribute(span, 2)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { uTime: K.light.uTime, uNight: K.light.uNight }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: 'attribute float aSkin; attribute vec2 aAt; varying float vS; varying vec2 vAt; varying vec3 vP, vN; void main() { vS = aSkin; vAt = aAt; vN = mat3(modelMatrix) * normal; vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `uniform float uTime, uNight; varying float vS; varying vec2 vAt; varying vec3 vP, vN;
        void main() {
          vec3 E = cameraPosition - vP; float far = length(E), fr = 1. - abs(dot(normalize(vN), E / far)); vec3 c;
          if (vS > 0.) { float n = .5 + .25 * sin(vAt.x * .05 + uTime * .11) + .25 * sin(vAt.x * .021 - uTime * .07 + vP.y * .3); c = vec3(.62, .85, .66) * vS * n * smoothstep(15., 90., far) * mix(.5, .25, uNight); }
          else {
            float x = vAt.x + vAt.y * 70. + uTime * 5., band = smoothstep(.0, .1, fract(x / 170.)) * smoothstep(.26, .16, fract(x / 170.)) + .6 * smoothstep(.4, .43, fract(x / 170.)) * smoothstep(.49, .46, fract(x / 170.));
            float rib = 1. - smoothstep(.0, .02 + fwidth(vAt.x) * .02, abs(fract(vAt.x / 34.8) - .5) );
            c = (vec3(.62, .8, 1.) * (.012 + .075 * band * mix(1., .5, uNight) + mix(.24, .15, uNight) * fr * fr * fr * fr) + vec3(.8, 1., .72) * rib * mix(.18, .13, uNight)) * smoothstep(70., 330., far);
          }
          gl_FragColor = vec4(c * mix(.8, 1., uNight), 1.);
        }`,
    }));
    m.renderOrder = 4; m.userData.noShadow = true; K.group.add(m);
  }
  for (const e of [-1, 1]) for (let i = 0; i <= 38; i++) { const s = lerp(-HALF, HALF, i / 38), q = (t, y) => pt(s, e * t, y); K.beam(q(W + 6, -.4), q(W + .6, 4.6), 1, 1.8, { color: 0x8f8b82, kind: 2 }); if (i % 3 === 0) { const p = q(W + 9, 0); K.pool(p.x, p.z, 34, .34, [.72, 1, .5]); K.box(p.x, p.y - .3, p.z, .6, 1.6, .6, { color: 0xd4ffa8, glow: 2.6 }); } }
  for (const e of [-1, 1]) for (let i = 0; i < 7; i++) { const a = (i + .5) / 7 * Math.PI, p = pt(e * (HALF + Math.sin(a) * (W + 9)), Math.cos(a) * (W + 9)); K.pool(p.x, p.z, 34, .34, [.72, 1, .5]); }

  // The daylight rail hangs under the ridge from end to end.

  for (let i = 0; i < 24; i++) { const a = pt(lerp(-HALF, HALF, i / 24), 0, foot + H - 3), b = pt(lerp(-HALF, HALF, (i + .86) / 24), 0, foot + H - 3); K.beam(a, b, 3.4, .7, { color: 0xfff3cf, glow: 2 }); K.beam(a.clone().setY(a.y + .8), b.clone().setY(b.y + .8), 4.2, .5, { color: HUE.chalk }); }

  // ---------- planting and players ----------

  // A tree is a bare trunk with a few crooked boughs and an uneven leaf cluster on each. The other kind is a tall, thin
  // spire. Blossom keeps to two groves.

  const leaf = [0x5d9440, 0x44782f, 0x7fae4c, 0x4f8a44, 0x3c6a34], jig = (S, x, y, z, r, k, d, seed) => {
    const g = new THREE.IcosahedronGeometry(r, d), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const vx = q.getX(i), vy = q.getY(i), vz = q.getZ(i), f = 1 + .24 * Math.sin(vx * 2.7 / r + seed) * Math.cos(vz * 3.1 / r + seed * 2) + .14 * Math.sin(vy * 5 / r + seed * 3); q.setXYZ(i, vx * f, vy * f * k, vz * f); }
    g.computeVertexNormals(); const shade = .72 + .5 * ((seed * 7) % 5) / 5; S.add(g.scale(.7, .7, .7).translate(x, y, z), { color: new THREE.Color(shade * .5, shade * .5, shade * .45), glow: .1, gloss: 0 });
    leaves.clump(new V(x, y, z), r, r * k, d ? 15 : 11, [0xffffff, 0xe4e4d4, 0xc8ccb8], .52);
  };
  const tree = kind => S => {
    const wood = { color: 0xc9a27c };
    if (!kind) { S.add(new THREE.CylinderGeometry(.12, .3, 5, 5, 1, true).translate(0, 2.5, 0), wood); for (const [y, w, e] of [[5.4, 1.7, 1], [8.2, 1.5, 2], [10.8, 1.15, 3], [13, .7, 4]]) jig(S, .25 * Math.sin(e * 2), y, .25 * Math.cos(e * 3), w, 1.25, e < 2 ? 1 : 0, e); return; }
    S.bar(new V(0, -.5, 0), new V(.3, 6, .1), .34, { ...wood, r1: .22, seg: 5 });
    for (const [x, y, z, w, e] of [[2.2, 9.3, .8, 2.2, 1], [-2.1, 8.4, -.9, 1.9, 2], [.2, 11.8, -.3, 2.5, 3], [-.8, 9.9, 2.1, 1.7, 4], [1, 8, -2.3, 1.6, 5]]) { S.bar(new V(.3, 5.2 + e * .3, .1), new V(x * .8, y - .5, z * .8), .15, { ...wood, r1: .07, seg: 4 }); jig(S, x, y, z, w, .62, e === 1 || e === 3 ? 1 : 0, e); }
  };
  [0, 1].forEach(kind => {
    const mine = spot.filter((_, i) => (i % 4 > 0) === !!kind), c = new THREE.Color(), q = new THREE.Quaternion();
    const m = K.copies(tree(kind), mine.map(([s, t]) => { const k = .7 + rnd() * .9; return new THREE.Matrix4().compose(pt(s, t, Math.max(land(s, t), 1.5) - .2), q.setFromAxisAngle(new V(0, 1, 0), rnd() * TAU), new V(k, k * (.85 + rnd() * .4), k)); }));
    mine.forEach(([s, t], i) => m.setColorAt(i, Math.hypot(s + 235, (t + 5) * 1.6) < 46 || Math.hypot(s - 262, (t - 72) * 1.4) < 40 ? c.set(i % 3 ? 0xe8a2b8 : 0xf2c4cf) : c.set(leaf[Math.floor(rnd() * 5)]).multiplyScalar(.85 + rnd() * .5)));
    leaves.over(m);
  });

  for (const [i, [tee, , [s, t]]] of HOLES.entries()) {
    const p = pt(s, t, land(s, t));
    const flag = [0xff4a3a, 0xffd23a][i % 2];
    K.bar(p, p.clone().add(new V(0, 12, 0)), .1, { color: 0xffffff, glow: 1.2, px: 1.3, gone: 2600 });
    F.put({ move: 'rock', to: p, mphase: .1 * i, mrate: .13, mamp: .02 }, S => { S.box(p.x + 2.4, p.y + 9, p.z, 4.6, 2.8, .14, { color: flag, glow: 2.2 }); });
    F.put({ fx: 'breathe', phase: i * .2, rate: .3, amp: .8 }, S => { S.add(new THREE.TorusGeometry(2.2, .12, 4, 32).rotateX(Math.PI / 2), { color: 0xffffff, glow: 2, at: [p.x, p.y + .3, p.z] }); S.add(new THREE.TorusGeometry(12, .16, 4, 40).rotateX(Math.PI / 2), { color: 0xe4ffb0, glow: 1.6, px: .8, at: [p.x, p.y + .4, p.z] }); });
    A.beam(p, p.clone().add(new V(0, 34, 0)), 1.4, 3.4, flag, { k: .8 }); A.glow(p.clone().add(new V(0, 1, 0)), 17, 0xd8ffa0, { k: .22, rate: .1 });
    K.letters(String(i + 1), { at: p.clone().add(new V(0, 17, 0)), size: 6, mode: 'lit', color: 0xf4ffd8, glow: 2 });
    for (let n = 0; n < 4; n++) { const b = n / 4 * TAU + i, q = pt(s + Math.cos(b) * 17, t + Math.sin(b) * 13); q.y = p.y; K.bar(q, q.clone().add(new V(0, 6.5, 0)), .12, { color: HUE.iron, px: .8 }); K.box(q.x, q.y + 6.3, q.z, 1.5, .5, 1.5, { color: 0xfff3cf, glow: 3.4 }); }
    for (const [a, b] of [[tee[0] + 3, tee[1] + 3], [tee[0] - 2, tee[1] + 4], [s + 5, t + 4]]) { const q = pt(a, b, land(a, b)); figure(near, K, q.x, q.y, q.z, rnd() * TAU, { color: [0xf4f0e6, 0x3a5a9a, 0xc24a3a][i % 3], trim: 0xffe9b0 }); }
    const c = pt(tee[0] + 9, tee[1] - 6, land(tee[0] + 9, tee[1] - 6));
    near.box(c.x, c.y + .4, c.z, 3, .9, 1.6, { color: HUE.chalk, gloss: .5 }); near.box(c.x, c.y + 2.5, c.z, 2.6, .2, 1.7, { color: 0x3f8a4a }); for (const e of [-1, 1]) near.box(c.x + e, c.y + 1.2, c.z, .1, 1.4, 1.4, { color: HUE.iron }); near.box(c.x + 1.6, c.y + .8, c.z, .1, .3, 1.2, { color: HUE.white, glow: 2 });
  }

  // A humpback bridge crosses the lake.

  { const q = u => pt(24, lerp(-38, 22, u), 2 + 6 * Math.sin(Math.PI * u)); for (let i = 0; i < 10; i++) { K.beam(q(i / 10), q((i + 1) / 10), 3.4, .5, { color: 0xe9e2d2 }); for (const k of [-1.6, 1.6]) K.beam(q(i / 10).add(new V(k, 1.2, 0)), q((i + 1) / 10).add(new V(k, 1.2, 0)), .16, .2, { color: 0xffe6b0, glow: 1.4 }); } }

  // ---------- clubhouse ----------

  // Three terraces step up from the forecourt through the glass, under a curved timber roof on ribs. The fronts are glass:
  // lit rooms, a bar and stairs show behind them. Tables, planting and members fill the terraces.

  const yaw = 0, C = (s, t, y) => pt(s, t, y), slab = (s, t, y, w, h, d, o, S = K) => { const p = C(s, t, y); return S.box(p.x, p.y, p.z, w, h, d, { yaw, ...o }); };
  const STONE = 0xa69e8e, WOOD = 0x8a5f3c, TRIM = 0x3a2e26, WARM = 0xffd9a0, LEAF = [0x4f8a3a, 0x6fa84a, 0x3f7238];
  const DECKS = [[0, 74, 129, 0, 62], [-4, 80, 117, 6.6, 48], [-6, 86, 107, 12.8, 32]];
  slab(0, 103, -2, 130, 2.6, 58, { color: 0x77726a, kind: 2 });
  for (const [n, [s, t0, t1, y, w]] of DECKS.entries()) {
    slab(s, (t0 + t1) / 2, y - .2, w * 2, .9, t1 - t0, { color: STONE, kind: 2 }); slab(s, (t0 + t1) / 2, y + 5.6, w * 2 + 3, 1, t1 - t0 + 3, { color: 0xd2cbbb, gloss: .3 });
    slab(s, (t0 + t1) / 2, y + .7, w * 2 - 9, 5, t1 - t0 - 9, { color: 0x2c2018, glow: .02 });
    for (const [e, t] of [[1, t1 - 1], [-1, t0 + 1]]) {

      // Rooms behind the glass: back wall light, shelves, lamps and people, then mullions and a transom.

      for (let k = 0, m = Math.round(w * 2 / 6); k < m; k++) {
        const x = s - w + (k + .5) * w * 2 / m, tone = [0xffc27a, 0xffd9a0, 0xe89a58, 0xffe9c8][(k * 3 + n) % 4];
        slab(x, t - e * 3.4, y + .7, w * 2 / m - .4, 4.6, .3, { color: tone, glow: .25 + .25 * ((k * 5 + n * 2) % 4) / 4 });
        if (k % 3 === 0) for (let c = 0; c < 3; c++) slab(x, t - e * 3.1, y + 1.4 + c * 1.2, 4, .5, .3, { color: [0x7ac0ff, 0xff9a5a, 0xc8ff9a][(c + k) % 3], glow: 1 });
        if (k % 3 === 1) { slab(x, t - e * 1.9, y + .7, 1.8, 1, .8, { color: WOOD }); const p = C(x + 1.4, t - e * 1.6, y + .7); figure(near, K, p.x, p.y, p.z, e > 0 ? 0 : Math.PI, { s: .95, color: [0x2f3b55, 0xe9e2d4, 0x7a2f3a][k % 3], trim: WARM }); }
        slab(x, t - e * 1.8, y + 4.4, .7, .5, .7, { color: 0xfff0d0, glow: 3 });
        slab(s - w + k * w * 2 / m, t, y + .7, .32, 5, .5, { color: TRIM, gloss: .5 });
      }
      slab(s, t, y + 4.2, w * 2, .3, .4, { color: TRIM, gloss: .5 }); slab(s, t + e * 2.5, y + 5.7, w * 2 + 3, .35, .3, { color: 0xffe2a8, glow: 1.2 });
      slab(s, t + e * 1.4, y + 5.35, w * 2, .2, 1.6, { color: 0xffe9c0, glow: .5 });
    }

    // Terrace furniture on the deck this storey leaves free: a glass rail, planters, tables with parasols.

    const next = DECKS[n + 1]; if (!next) continue;
    const ty = y + 6.6, edge = t1 + .8;
    slab(s, edge, ty, w * 2 + 2, 1.2, .14, { color: 0xbfe4ff, glow: .35 }); slab(s, edge, ty + 1.2, w * 2 + 2, .16, .24, { color: 0xd8b070, glow: .7 });
    for (let k = 0; k < (n ? 6 : 9); k++) {
      const x = s - w + 7 + k * (w * 2 - 14) / (n ? 5 : 8), t = (next[2] + t1) / 2 + (k % 2 ? 1.4 : -.8), p = C(x, t, ty);
      K.add(new THREE.ConeGeometry(2.2, .9, 8), { color: k % 2 ? 0xe8e0cc : 0x4a8a50, glow: .22, at: [p.x, p.y + 3.4, p.z] }); K.bar(p, p.clone().add(new V(0, 3.2, 0)), .09, { color: TRIM }); K.drum(p.x, p.y + .9, p.z, 1, 1, .12, { seg: 10, color: WARM, glow: .9 });
      for (const e of [-1, 1]) figure(near, K, p.x + e * 1.6, p.y, p.z, face(-e, 0), { color: [0x2f3b55, 0xe9e2d4, 0x7a2f3a][(k + n) % 3], trim: WARM });
      slab(x + 4.4, edge - 1.3, ty, 5, .8, 1.3, { color: WOOD }); for (let c = 0; c < 4; c++) { const q = C(x + 2.7 + c * 1.2, edge - 1.3, ty + 1.2); K.add(new THREE.IcosahedronGeometry(.8, 0).scale(1, .9 + (c % 2) * .7, 1), { color: LEAF[(c + k) % 3], glow: .12, at: q }); }
    }
  }

  // The roof: a timber wave that lifts toward the forecourt, on nine ribs, with a lit soffit and skylights.

  const RY = u => 19.6 + 7.2 * Math.sin(Math.PI * Math.min(1, u * .82 + .1)) + 2.4 * u, rf = (s, u, o = 0) => C(s, lerp(78, 124, u), RY(u) + o);
  for (let j = 0; j < 14; j++) { const a = j / 14, b = (j + 1) / 14, w = u => 78 + 16 * u; K.beam(rf(-5, a), rf(-5, b), w(a), .7, { color: j % 2 ? 0x9c7048 : 0xa87c52, gloss: .35, kind: 2 }); K.beam(rf(-5, a, -.6), rf(-5, b, -.6), w(a) - 4, .3, { color: 0xffc98a, glow: .3 }); if (j > 2 && j < 12) for (const x of [-32, -14, 4, 22]) K.beam(rf(x, a, .5), rf(x, b, .5), 4, .3, { color: 0xffc98a, glow: .55 }); }
  for (let i = 0; i < 9; i++) { const x = -45 + i * 10; for (let j = 0; j < 10; j++) K.beam(rf(x, j / 10, .7), rf(x, (j + 1) / 10, .7), .7, 1, { color: 0xddd5c4, gloss: .3 }); K.bar(C(x, 117, 6.6), rf(x, .93, -.4), .3, { color: 0xddd5c4 }); }
  { const w = 47; for (let i = 0; i < 24; i++) F.put({ fx: 'breathe', phase: i / 24, rate: .12, amp: .7 }, S => S.beam(rf(-5 - w + i * w / 12, 1, .1), rf(-5 - w + (i + 1) * w / 12, 1, .1), .5, .5, { color: 0xe9ffb8, glow: 1.2, px: 1 })); }

  // The front door: steps, a canopy with the name on its fascia, topiary, lamps and two waiting cars.

  for (let k = 0; k < 4; k++) slab(8, 131 + k * 1.6, -.2, 26, 1.5 - k * .36, 1.7, { color: STONE });
  slab(8, 137, 7.4, 38, .8, 14, { color: 0x9c7048, gloss: .3 }); slab(8, 137, 7.1, 36, .25, 12, { color: 0xffe2b0, glow: .65 }); for (const e of [-1, 1]) slab(8 + e * 17, 142, .4, .7, 7, .7, { color: 0xddd5c4 });
  slab(8, 144.2, 7.2, 40, 6.2, .8, { color: 0x1a2416, gloss: .4 }); slab(8, 144.7, 6.9, 40, .3, .5, { color: 0xd8b070, glow: 1 }); slab(8, 144.7, 13.3, 40, .3, .5, { color: 0xd8b070, glow: 1 });
  K.letters('SUNWOODS', { at: C(8, 144.7, 10.4), yaw: 0, size: 4.3, mode: 'lit', color: 0xe9ffcf, glow: 1.3 });
  slab(8, 131, .6, 9, 5, .5, { color: 0xfff0cc, glow: .9 });
  slab(8, 156, -2.2, 116, 2.5, 22, { color: 0x5f5b55, kind: 2 });
  await K.rest();
  for (let i = 0; i < 12; i++) { const x = -46 + i * 9.8; if (Math.abs(x - 8) < 15) continue; const p = C(x, 148, .3); K.drum(p.x, p.y, p.z, 1.5, 1.8, 1.4, { seg: 8, color: STONE }); K.glass(p.x, p.z, 2.2, { y: p.y + .9, h: 1.25, ribs: 6, rings: 1, tint: 0xb8ffa0, glow: 1, collar: .5, ribGlow: .3 }); K.add(new THREE.IcosahedronGeometry(1.3, 0).scale(1, 1.4, 1), { color: LEAF[i % 3], glow: .25, at: [p.x, p.y + 2.8, p.z] }); K.box(p.x + 4.8, p.y, p.z, .5, 1.2, .5, { color: WARM, glow: 2.6 }); }
  for (const [x, t, c] of [[-20, 156, 0x1f3a28], [30, 158, 0xd8d0c0], [44, 157, 0x5a1f2a]]) { const p = C(x, t, .4); rover(K, K, p.x, p.y, p.z, Math.PI / 2, { s: 1.15, color: c, load: c }); }
  for (let i = 0; i < 7; i++) { const p = C(-6 + i * 5, 150 + (i % 3), .4); figure(near, K, p.x, p.y, p.z, rnd() * TAU, { color: [0x2f3b55, 0xe9e2d4, 0x7a2f3a][i % 3], trim: WARM }); }
  { const p = C(8, 158, 0); K.pool(p.x, p.z, 46, .36, [1, .8, .48]); }

  // Inside, a terrace over the last green, and jets on the lake that climb a long way in this gravity.

  slab(0, 66, 3, 100, .7, 16, { color: 0x9a7650, gloss: .3 }); slab(0, 58.2, 3.7, 100, 1, .14, { color: 0xdff0ff, glow: .5 }); slab(0, 58.2, 4.7, 100, .16, .24, { color: 0xd8b070, glow: .8 });
  for (let i = 0; i < 9; i++) { const p = C(-42 + i * 10.5, 64 + (i % 2) * 5, 3.7); K.add(new THREE.ConeGeometry(2.5, 1.1, 8), { color: i % 2 ? 0xe8e0cc : 0x4f9a52, glow: .25, at: [p.x, p.y + 3.4, p.z] }); K.bar(p, p.clone().add(new V(0, 3.2, 0)), .1, { color: TRIM }); K.drum(p.x, p.y + .9, p.z, 1.1, 1.1, .12, { seg: 10, color: WARM, glow: .8 }); for (const k of [-1, 1]) figure(near, K, p.x + k * 1.7, p.y, p.z, face(-k, 0), { color: [0x2f3b55, 0xe9e2d4, 0x7a2f3a][i % 3], trim: WARM }); }
  for (const [s, t, h] of [[-28, -8, 24], [4, -12, 30], [60, -16, 22]]) { const p = pt(s, t, WATER); A.beam(p, p.clone().add(new V(0, h, 0)), .5, 2.4, 0xcfeaff, { k: 1.3 }); for (let i = 0; i < 6; i++) A.glow(p.clone().add(new V(Math.cos(i) * 2, h * .3, Math.sin(i) * 2)), 3.4, 0xbfe2ff, { k: .22, phase: i / 6, rate: .12, amp: h * .6 }); A.wave(p.clone().add(new V(0, .25, 0)), 15, 0xbfe2ff, { k: .5, rate: .25, amp: 3 }); }

  // Sprinklers mist the second fairway.

  for (let i = 0; i < 8; i++) { const s = -20 + i * 24, p = pt(s, -64 + (i % 2) * 7, 5); for (let k = 0; k < 4; k++) A.glow(p.clone().add(new V(k * 3 - 4, 0, (k % 2) * 3)), 9, 0xd8f0e0, { k: .1, phase: k / 4 + i * .1, rate: .07, amp: 9 }); A.beam(p, p.clone().add(new V(9, 5, 0)), .2, 2.4, 0xdff4ff, { k: .55, move: 'spin', to: p, mphase: i / 8, mrate: .16 }); }

  // Each sprinkler throws slow arcs of droplets round itself, one after the other like a turning head.

  for (const [s, t] of [[-20, -64], [28, -57], [76, -64], [124, -57], [-226, -56], [-170, -66], [-246, 60], [-196, 66], [98, 48], [40, 40]]) { const p = pt(s, t, land(s, t) + .5); for (let i = 0; i < 44; i++) { const a = i / 44 * TAU, v = 3.6 + (i % 3) * .5; D.arc(p, new V(Math.cos(a) * v, 4.4 + (i % 2) * .5, Math.sin(a) * v), { life: 5.8, phase: i / 44 * 2.0, size: .5, k: .8 }); } }

  // Fireflies keep to the lake's banks and the two blossom groves.

  for (let i = 0; i < 150; i++) { const g = i % 3, e = i * 2.39996, q = .75 + (i * 7 % 11) / 22, [s, t] = g < 2 ? [LAKE[i % 3][0] + Math.cos(e) * LAKE[i % 3][2] * q, LAKE[i % 3][1] + Math.sin(e) * LAKE[i % 3][3] * q] : i % 2 ? [-235 + Math.cos(e) * 34, -5 + Math.sin(e) * 20] : [262 + Math.cos(e) * 28, 72 - Math.abs(Math.sin(e)) * 22]; D.fly(pt(s, t, 4.5 + i % 5), new V(4, 1.4, 4), { size: .55, life: 8 + i % 7, phase: (i * .618) % 1, k: 1.5 }); }

  // Low lamps line both paths.

  for (const y of [-86, 86]) for (let s = -290; s <= 290; s += 20) { const t = y + 4 * Math.sin(s * .04) - Math.sign(y) * 4; if (y > 0 && Math.abs(s) < 70) continue; const p = pt(s, t, land(s, t)); near.box(p.x, p.y, p.z, .3, 1.5, .3, { color: HUE.iron }); K.box(p.x, p.y + 1.5, p.z, .8, .5, .8, { color: 0xffdf9c, glow: 3 }); A.wave(p.clone().add(new V(0, .5, 0)), 7, 0xffcf80, { k: .16, rate: 0, amp: 1, phase: .5 }); }

  // ---------- grounds ----------

  // The private pad: a marked disc with a parked hopper, a glass walk to the clubhouse and lamps.

  const hx = X + 116, hz = Z + 196, top = K.pad(hx, hz, 24, { light: 'emerald', mark: 'h' });
  const flyer = K.part(S => { hopper(S, K, 0, 0, 0, .9, { s: 1.5, color: 0xcfcabc, trim: 0x9be070 }); S.box(0, 9.2, 0, .8, .8, .8, { color: HUE.ruby, glow: 5 }); });
  K.pool(hx, hz, 46, .45, [.8, 1, .75]);

  // One hopper comes and goes every TURN seconds. The pad's inner lamps light one by one before it lands, and its jet
  // blows the dust out.

  const TURN = 64, DOWN = 14, UPAT = 46;
  for (let i = 0; i < 20; i++) { const a = i / 20 * TAU; F.put({ fx: 'turn', phase: 1 - (i / 20 * 8 + 3) / TURN, rate: 1 / TURN, amp: .22 }, S => S.box(hx + Math.cos(a) * 14, top + .1, hz + Math.sin(a) * 14, 1.1, .4, 1.1, { color: 0xb8ff70, glow: 5 })); const w = new V(Math.cos(a) * 34, 1.5, Math.sin(a) * 34); A.glow(new V(hx, top + 1, hz), 13, 0xb8b0a0, { k: .3, kind: 'puff', to: w }); }
  const w0 = C(66, 120, 0); K.tube([[w0.x - 8, w0.z], [w0.x + 6, w0.z + 8], [hx - 24, hz - 14]], 3, { windows: true, bandColor: 0xc8ff9a });
  const p2 = K.pad(X + 176, Z + 176, 15, { light: 'white', mark: 'cross' }); hopper(K, K, X + 176, p2 + .25, Z + 176, -.6, { s: 1, color: 0x2b3038, trim: 0xff5040 });
  K.pool(X + 176, Z + 176, 28, .4);

  // The turf nursery: small glasshouses with raised beds, tied to the vault.

  for (const [i, [s, t, r]] of [[-150, 152, 27], [-212, 146, 21], [-108, 164, 16]].entries()) {
    const p = pt(s, t); K.glass(p.x, p.z, r, { tint: 0xa8ff80, glow: .7, ribs: 12, rings: 2, ribGlow: .5, collarColor: 0xc9c5ba });
    K.drum(p.x, p.y - .3, p.z, r * .96, r * .96, .7, { seg: 32, color: i === 0 ? 0x4a3a2a : 0x3f7a34, glow: .16 });

    // A driving range with a tee deck, rings to aim at and balls in the air. A putting green with holes and a bunker.

    if (i === 1) {
      for (const [q, c] of [[3, 0xff5a4a], [6, 0xffffff], [9.5, 0xffd23a]]) K.add(new THREE.TorusGeometry(q, .2, 4, 30).rotateX(Math.PI / 2), { color: c, glow: 1.6, at: [p.x, p.y + .6, p.z - 5] });
      K.box(p.x, p.y + .3, p.z + 13, 24, 1, 5, { color: WOOD }); K.box(p.x, p.y + 5, p.z + 13, 25, .4, 6, { color: 0xddd5c4 }); for (let k = -2; k <= 2; k++) { K.box(p.x + k * 4.6 - 2.3, p.y + 1.3, p.z + 13, .2, 3.8, 4, { color: 0xffe2b0, glow: .5 }); figure(near, K, p.x + k * 4.6, p.y + 1.3, p.z + 12, Math.PI, { arms: 1, color: [0x2f3b55, 0xe9e2d4, 0x7a2f3a][(k + 2) % 3], trim: WARM }); F.put({ move: 'loop', to: new V(-k * 3, 8, -17), mphase: k * .23, mrate: .3 }, S => S.box(p.x + k * 4.6, p.y + 2, p.z + 10, .5, .5, .5, { color: 0xffffff, glow: 5 })); }
    }
    if (i === 2) { K.add(new THREE.CircleGeometry(r * .62, 28).rotateX(-Math.PI / 2), { color: 0x9ccf6a, glow: .3, at: [p.x, p.y + .5, p.z] }); K.add(new THREE.CircleGeometry(3, 16).rotateX(-Math.PI / 2).scale(1.5, 1, 1), { color: 0xe6d6a4, glow: .3, at: [p.x - 6, p.y + .6, p.z + 7] }); for (const [a, b] of [[4, 3], [-4, -3], [3, -6]]) { K.bar(new V(p.x + a, p.y, p.z + b), new V(p.x + a, p.y + 4, p.z + b), .08, { px: .8, color: 0xffffff, glow: 1 }); K.box(p.x + a + .7, p.y + 3, p.z + b, 1.3, .9, .1, { color: 0xff4a3a, glow: 1.8 }); figure(near, K, p.x + a - 2, p.y + .5, p.z + b + 1, 1, { arms: 1, color: 0x2f3b55, trim: WARM }); } }
    if (i === 0) for (let k = -4; k <= 4; k++) { const l = Math.sqrt(1 - (k / 4.8) ** 2) * r * 1.7, n = Math.floor(l / 2.6); K.box(p.x, p.y + .4, p.z + k * r * .185, l, .7, 2.6, { color: 0x6a4a30 }); for (let c = 0; c < n; c++) K.add(new THREE.IcosahedronGeometry(.95, 0).scale(1, .8 + ((c + k * 3 + 40) % 4) * .35, 1), { color: LEAF[(c + k + 9) % 3], glow: .22, at: [p.x - l / 2 + (c + .5) * l / n, p.y + 1.6, p.z + k * r * .185] }); if (k % 2) K.box(p.x, p.y + 4.6, p.z + k * r * .185, l * .8, .25, .4, { color: 0xffb0e8, glow: 2 }); }
    const a = pt(s, W + 2); K.tube([[a.x, a.z], [p.x + (a.x - p.x) / (t - W) * r, p.z + (a.z - p.z) / (t - W) * r]], 2, { nodes: false }); K.pool(p.x, p.z + r, 34, .3, [.7, 1, .5]);
  }

  // North side: the air and water plant that keeps the grass alive.

  for (let i = 0; i < 5; i++) { const p = pt(-60 + i * 34, -128); K.drum(p.x, p.y - 1, p.z, 9, 9, 15, { seg: 22, color: 0xe6e2d8, kind: 4 }); K.add(new THREE.SphereGeometry(9, 20, 6, 0, TAU, 0, Math.PI / 2).scale(1, .4, 1), { color: 0xe6e2d8, kind: 4, at: [p.x, p.y + 13.95, p.z] }); K.add(new THREE.CylinderGeometry(9.2, 9.2, .6, 22, 1, true), { color: 0x9be8ff, glow: 1.5, at: [p.x, p.y + 11, p.z] }); K.bar(p.clone().add(new V(0, 4, 8)), pt(-60 + i * 34, -W - 2, 3), 1.3, { color: HUE.foil, gloss: .6, seg: 10 }); }
  for (let i = 0; i < 4; i++) { const p = pt(120 + i * 25, -140); K.fin(p.x, p.y + 3, p.z, 20, 8); for (const k of [-7, 7]) K.bar(P(p.x + k, -1, p.z), P(p.x + k, 3, p.z), .3); }
  { const p = pt(10, -146); K.pool(p.x, p.z, 80, .6, [.8, .95, 1]); }

  // The tube-lev stop toward Lunacent on the east end, with a corridor to the vault.

  const e = pt(FULL, 0), sx = X + 400, sz = Z - 112;
  K.tube([[e.x + 1, e.z], [sx - 8, sz + 12]], 3.2, { windows: true, nodes: false, bandColor: 0xc8ff9a });
  K.box(sx, at(sx, sz) - .6, sz, 15, 2.6, 40, { color: HUE.crete, kind: 2, yaw: .16 });
  K.bar(P(sx + 2.4, 5, sz - 16), P(sx - 2.4, 5, sz + 16), 5.2, { color: 0xf1efe8, gloss: .4, kind: 2, seg: 18, open: true });
  for (const k of [-3.4, 3.4]) K.bar(P(sx + 2.4 + k, 8.95, sz - 15), P(sx - 2.4 + k, 8.95, sz + 15), .45, { color: 0xc8ff9a, glow: 1.8 });
  K.pool(sx, sz, 42, .5);

  // ---------- drives ----------

  // Seven balls fly in long low-gravity arcs from tee to green or fairway. Each lands in a spreading ring, rests and starts
  // over. An entry is hole, flight time, period, start point and end point of the hole's line.

  const SHOTS = [[0, 13, 20, 0, 2], [1, 12, 23, 0, 2], [4, 12, 26, 0, 2], [2, 10, 17, 0, 1], [3, 12, 21, 0, 2], [1, 9, 15, 1, 2], [0, 9, 19, 1, 2]], tails = trails(K, SHOTS.map((_, i) => [0xfff4c0, 0xc8f0ff, 0xffd0a0][i % 3]), 26), m4 = new THREE.Matrix4();
  const ends = SHOTS.map(([h, , , a, b]) => [a, b].map(k => { const [s, t] = HOLES[h][k]; return pt(s, t, land(s, t) + .4); }));
  const fly = (i, t, o) => { const [, T, all] = SHOTS[i], u = clamp(((t % all) + all) % all / T, 0, 1); return o.lerpVectors(...ends[i], u).add(new V(0, 1.62 * T * T / 2 * u * (1 - u), 0)); };

  // Four parties cross the course: a cart with headlamps, two players behind it and a bioroid caddie with the bag. Each
  // follows a hole from tee to green and drives back beside it.

  const PARTY = [[0, 0, 90, 0], [1, 14, 100, .4], [3, 13, 84, .7], [4, -13, 110, .2], [2, 12, 76, .1], [1, -12, 118, .85], [0, -15, 104, .55]];
  const cart = K.copies(S => {
    S.box(0, .6, 0, 1.7, .8, 3.2, { color: 0xe4e0d4, gloss: .5 }); S.box(0, 2.7, .1, 1.8, .16, 2.8, { color: 0x3f8a4a, glow: .2 }); for (const x of [-.8, .8]) { S.box(x, 1.4, -1, .1, 1.4, .1, {}); S.box(x, 1.4, 1.2, .1, 1.4, .1, {}); for (const z of [-1, 1]) S.bar(new V(x * .9, .4, z), new V(x * 1.2, .4, z), .42, { color: 0x1c1d20, seg: 8, open: false }); S.box(x * .7, 1, 1.65, .4, .3, .1, { color: 0xfff4d0, glow: 6 }); S.box(x * .7, 1, -1.65, .3, .2, .1, { color: HUE.red, glow: 3 }); }
    figure(S, K, 0, .3, -.1, 0, { s: .8, color: 0xc24a3a, trim: 0xffe9b0 }); figure(S, K, 2.4, .1, -5, 0, { color: 0x3a5a9a, trim: 0xffe9b0 }); figure(S, K, -.6, .1, -6, 0, { color: 0xf4f0e6, trim: 0xffe9b0 }); figure(S, K, .8, .1, -9.4, 0, { s: 1.1, color: 0xd8d4e4, glow: .2, arms: 1 }); S.beam(new V(1.4, .9, -9.9), new V(1.1, 2.9, -10.2), .5, .5, { color: 0x7a2f3a }); S.box(1.1, 3, -10.2, .5, .5, .5, { color: 0xe9e9ee, glow: .5 });
  }, PARTY.map(() => m4), { moving: true });

  // Each cart's lamps throw a cone of light ahead, and each ball leaves a ring where it lands.

  for (const x of [-.55, .55]) lamps.grid(12, 5, (u, v) => new V(x + Math.cos(u * TAU) * (.15 + v * 2.2), 1.1 - v * .5 + Math.sin(u * TAU) * (.12 + v * .9), 1.7 + v * 15), 0xffe9b8, (u, v) => .34 * (1 - v) ** 1.5, { soft: 1 });
  const cones = lamps.mesh(K.group, PARTY.length), blank = new THREE.Color(), rings = K.copies(S => { S.add(new THREE.TorusGeometry(1, .035, 4, 44).rotateX(Math.PI / 2), { color: 0xffffff, glow: 2.4 }); S.add(new THREE.TorusGeometry(.55, .03, 4, 36).rotateX(Math.PI / 2), { color: 0xffffff, glow: 1.6 }); }, SHOTS.map(() => m4), { moving: true });
  await K.rest();
  const ride = ([h, side, T, ph], t, o) => { const [a, b, c] = HOLES[h], f = (t / T + ph) % 1, u = f < .5 ? smooth(f * 2, 0, 1) : smooth(2 - f * 2, 0, 1), k = 1 - u, m = (f < .5 ? 1 : -1) * (side || 13), s = k * k * a[0] + 2 * k * u * b[0] + u * u * c[0], q = k * k * a[1] + 2 * k * u * b[1] + u * u * c[1] + m * Math.min(1, u * 8, k * 8); return o.copy(pt(s, q, Math.max(land(s, q), WATER + .3) + .1)); };
  const c0 = new V(), c1 = new V(), cq = new THREE.Quaternion(), YU = new V(0, 1, 0), one1 = new V(1, 1, 1), heads = PARTY.map(() => 0);
  const lift = f => { const x = f < DOWN ? 1 - f / DOWN : f > UPAT ? (f - UPAT) / (TURN - UPAT) : 0; return x * x * (3 - 2 * x); };
  let puffed = -1;
  F.done(5000); A.done(5000);
  const wet = D.done();
  return {
    update(t, dt, cam, d) {
      F.show(d); A.show(d); flyer.visible = d < 6000;
      const f = t % TURN, k = lift(f), turn = Math.floor(t / TURN) * 2 + (f > UPAT ? 1 : 0), when = f > UPAT ? t - f + UPAT : t - f + DOWN - 3;
      flyer.position.set(hx + 520 * k * k, top + .25 + 250 * k, hz + 330 * k * k); flyer.rotation.y = 1.2 * k;
      if (turn !== puffed && t > when) { puffed = turn; A.puff(when); }
      const on = d < 2500; cart.visible = cones.visible = rings.visible = tails.mesh.visible = on; wet.visible = d < 1400;
      if (!on) return;
      const grow = .5 + 1.1 * smooth(d, 150, 800);
      for (let i = 0; i < SHOTS.length; i++) {
        const age = t % SHOTS[i][2];
        tails.put(i, (j, o) => fly(i, t - Math.min(age, j * .2), o), cam, .8 * grow);
        const since = age - SHOTS[i][1], w = since > 0 && since < 3 ? 1 + since * 4 : .001;
        rings.setMatrixAt(i, m4.makeScale(w, w, w).setPosition(ends[i][1])); rings.setColorAt(i, blank.setRGB(1, .95, .7).multiplyScalar(Math.max(0, 1 - since / 3)));
      }
      PARTY.forEach((q, i) => { ride(q, t, c0); ride(q, t + .4, c1).sub(c0); if (c1.lengthSq() > 1e-4) heads[i] = Math.atan2(c1.x, c1.z); cart.setMatrixAt(i, m4.compose(c0, cq.setFromAxisAngle(YU, heads[i]), one1)); cones.setMatrixAt(i, m4); });
      cart.instanceMatrix.needsUpdate = cones.instanceMatrix.needsUpdate = rings.instanceMatrix.needsUpdate = rings.instanceColor.needsUpdate = true;
    },
  };
}
