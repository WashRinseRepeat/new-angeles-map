// Point lights of a landmark in one draw: guide beacons that blink, pulse, chase or flicker, and work crews whose lamps
// crawl over a dome. They animate in the shader and keep at least 1.5 device pixels of core at any distance. The whole
// colony shares one set.

import * as THREE from 'three';

const MODE = { steady: 0, blink: 1, pulse: 2, chase: 3, flicker: 4, crew: 5 };

const VERT = `
  attribute vec4 aB, aD, aE; attribute vec3 aCol;
  uniform float uTall, uTime, uNight;
  varying vec3 vC;
  float h1(float x) { return fract(sin(x * 91.7) * 43758.5); }
  void main() {
    vec3 p = position, col = aCol;
    float t = uTime, ph = aB.y, rate = aB.z, mode = aB.w, k = 1.;
    if (mode > 4.5) {
      float a = ph * 6.2832 + .02 * t * rate + .25 * sin(t * .031 * rate + ph * 40.);
      float b = (.12 + .72 * fract(ph * 7.31)) * 1.5708 + .1 * sin(t * .05 * rate + ph * 23.);
      p += vec3(cos(a) * cos(b) * (aD.x + 1.2), sin(b) * (aD.y + 1.2), sin(a) * cos(b) * (aD.x + 1.2));
      float weld = step(.93, fract(t * .21 * rate + ph * 5.)) * step(.35, h1(floor(t * 20.) + ph * 99.));
      col = mix(col, vec3(.75, .85, 1.3), weld);
      k = .7 + 2.4 * weld;
    }
    else if (mode > 3.5) k = .25 + .9 * step(.18, h1(floor(t * 11. + ph * 50.)));
    else if (mode > 2.5) k = .12 + 1.5 * pow(fract(t * rate - ph), 10.);
    else if (mode > 1.5) k = .25 + .75 * (.5 + .5 * sin((t * rate + ph) * 6.2832));
    else if (mode > .5) k = .06 + 1.7 * step(fract(t * rate + ph), .1);
    vec4 mv = modelViewMatrix * vec4(p, 1.);
    gl_Position = projectionMatrix * mv;
    float px = aB.x * uTall * projectionMatrix[1][1] * .5 / max(-mv.z, .1), size = max(px * 1.8, max(3.2, aE.z * uTall / 900.));
    gl_PointSize = size;
    float far = min(1., pow(14000. / max(-mv.z, 1.), 1.5));
    vC = col * k * 2.4 * max(clamp(px * 1.8 / size, .45, 1.), step(.1, aE.z)) * mix(far, 1., step(.1, aE.z)) * mix(.85, 1.15, uNight) * mix(1., aE.y, smoothstep(5000., 12000., -mv.z));
    if (aE.x > 0.) vC *= 1. - smoothstep(aE.x * .8, aE.x, -mv.z);
  }`;
const FRAG = `
  varying vec3 vC;
  void main() { float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vC * ((1. - smoothstep(.35, 1., r)) + 1.5 * (1. - smoothstep(0., .35, r))), 1.); }`;

const mats = new WeakMap(), _c = new THREE.Color(), _sz = new THREE.Vector2();

function material(light) {
  if (!mats.has(light)) mats.set(light, new THREE.ShaderMaterial({
    uniforms: { uTall: light.uTall, uTime: light.uTime, uNight: light.uNight }, vertexShader: VERT, fragmentShader: FRAG,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  return mats.get(light);
}

export function lightSet(light, at) {
  const pos = [], col = [], b = [], d = [], e = [];
  let s = 977, share = 1;
  const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;

  // Places build in any order, and their lights take their chances from rnd in the order of slots, so every light keeps
  // its phase. lists holds the lights of each slot as calls for mesh().

  const lists = [[]];
  let list = lists[0];
  const push = (x, y, z, color, size, phase, rate, mode, R = 0, H = 0, o = {}) => { _c.set(color); pos.push(x, y, z); col.push(_c.r, _c.g, _c.b); b.push(size, phase, rate, mode); d.push(R, H, 0, 0); e.push(o.gone ?? (size <= .35 ? 3000 : 0), o.far ?? share, o.px ?? 0, 0); };
  return {

    // Sets the far brightness of the lights that follow, as a share of the near one, and their slot. It comes in between
    // 5 and 12 km.

    far(k, slot = 0) { list = lists[slot] ??= []; list.push(() => { share = k; }); },

    // size is the light's width in m; rate is flashes or turns per second; phase 0 to 1 sets it apart from its row.
    // gone is the distance in m past which it goes out (3000 for lights up to .35 m wide, else never), far its own far brightness, and px its least width in pixels on
    // a screen 900 pixels high.

    beacon({ x, y, z }, color, o = {}) { list.push(() => push(x, y, z, color, o.size ?? .8, o.phase ?? rnd(), o.rate ?? .5, MODE[o.mode ?? 'blink'] ?? 1, 0, 0, o)); },

    // n work lamps on a dome at x, z: r is its radius or a dome()'s result, H its height, y its foot.

    crew(x, z, r, o = {}) {
      const R = typeof r === 'object' ? r.r : r, H = o.H ?? (typeof r === 'object' ? r.H : R * .6), y = o.y ?? (typeof r === 'object' ? r.top : at(x, z));
      list.push(() => { for (let i = 0, n = o.n ?? 5; i < n; i++) push(x, y, z, o.color ?? (rnd() < .3 ? 0xffb15a : 0xfff0d2), o.size ?? .7, rnd(), o.rate ?? 1, 5, R, H); });
    },

    mesh() {
      for (const l of lists) for (const f of l ?? []) f();
      lists.length = 0;
      if (!pos.length) return null;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('aCol', new THREE.Float32BufferAttribute(col, 3));
      g.setAttribute('aB', new THREE.Float32BufferAttribute(b, 4));
      g.setAttribute('aD', new THREE.Float32BufferAttribute(d, 4));
      g.setAttribute('aE', new THREE.Float32BufferAttribute(e, 4));
      const m = new THREE.Points(g, material(light));
      m.frustumCulled = false;
      m.userData.noShadow = true;
      m.onBeforeRender = r => { light.uTall.value = r.getDrawingBufferSize(_sz).y; };
      return m;
    },
  };
}
