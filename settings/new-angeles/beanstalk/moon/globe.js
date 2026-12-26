// The whole Moon as the flight from Earth's side sees it, in kilometers. The near side takes its seas from the
// far scene's Moon (space.js), so the disc stays the same Moon all the way in. Craters bake once into a map of slopes
// (bake). The colony's lights show on the dark side, east of the line between day and night.

import * as THREE from 'three';
import { MOON_AXES } from '../space.js';
import { onDisc } from '../space.gen.js';

export const RK = 1737.4;

// The colony's lights: east longitude, latitude, brightness. The spread round the first is INVENTED.

const LIGHTS = [[24.4, 2.4, 1], [24.9, 2.8, .4], [23.8, 2, .35], [25.4, 1.9, .3], [26.8, 3.9, .22], [22.3, 1.1, .2], [28.4, 2.2, .16], [21.5, 5.2, .14], [31, 7.5, .16], [36, -4, .14]];

const CELLS = `
  vec3 h3(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
  float bowl(float r, float d, float f) {
    if (r < 1.) { float k = clamp((r - f) / (1. - f), 0., 1.); return mix(-d, d * .22, k * k * (1.6 - .6 * k)); }
    float a = clamp((2.2 - r) / 1.2, 0., 1.); return d * .22 * a * a * a;
  }
  float cells(vec3 p, float c, float share, float deep, float seed) {
    vec3 g = p / c, i = floor(g);
    float h = 0.;
    for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec3 k = i + vec3(x, y, z), a = h3(k + seed), b = h3(k + seed + 57.3);
      if (b.z > share) continue;
      float R = c * mix(.1, .42, b.x * b.x), l = length(p - (k + .5 + (a - .5) * .6) * c) / R;
      if (l < 2.2) h += bowl(l, R * deep * mix(.4, 1., b.y), .3 + .3 * a.x);
    }
    return h;
  }
  float height(vec3 n) {
    vec3 p = n * ${RK.toFixed(1)};
    return cells(p, 520., .5, .035, 3.) + cells(p, 240., .6, .05, 11.) + cells(p, 110., .7, .08, 23.) + cells(p, 52., .7, .12, 41.) + cells(p, 25., .7, .17, 67.) + cells(p, 12., .7, .2, 89.);
  }`;

export function globe(nearSide) {
  const target = new THREE.WebGLRenderTarget(4096, 2048, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
  target.texture.wrapS = THREE.RepeatWrapping;
  target.texture.anisotropy = 8;
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uBump: { value: target.texture }, uNear: { value: nearSide }, uSun: { value: new THREE.Vector3() }, uEarth: { value: new THREE.Vector3(0, 0, 1) },
      uLights: { value: LIGHTS.map(([lon, lat, k]) => { const [x, y] = onDisc(lon, lat); return new THREE.Vector3(x, y, k); }) }, uLamp: { value: 1 }, uDay: { value: 1 },
    },
    vertexShader: 'varying vec3 vN, vW; void main() { vN = position; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `
      uniform sampler2D uBump, uNear;
      uniform vec3 uSun, uEarth, uLights[${LIGHTS.length}];
      uniform float uLamp, uDay;
      uniform mat4 modelMatrix;
      varying vec3 vN, vW;
      void main() {
        vec3 n = normalize(vN);
        float lon = atan(n.x, n.z), lat = asin(clamp(n.y, -1., 1.));
        vec2 uv = vec2(lon / 6.2831853 + .5, lat / 3.14159265 + .5), dx = dFdx(uv), dy = dFdy(uv);
        dx.x -= floor(dx.x + .5); dy.x -= floor(dy.x + .5);
        vec4 b = textureGrad(uBump, uv, dx, dy);
        vec3 e = normalize(vec3(n.z, 0., -n.x) + 1e-5), no = cross(n, e);
        vec2 s = (b.rg * 2. - 1.) * .6;
        vec3 q = normalize(n - e * s.x - no * s.y);
        vec3 face = texture2D(uNear, n.xy * .5 + .5).rgb, back = vec3(.33, .325, .315) * (.85 + .3 * b.b);
        vec3 alb = mix(back, face, smoothstep(.04, .3, n.z)) * (.86 + .28 * b.b);
        vec3 v = normalize(transpose(mat3(modelMatrix)) * (cameraPosition - vW));
        float s0 = dot(n, uSun), mu0 = max(dot(q, uSun), 0.) * smoothstep(-.03, .03, s0), mu = max(dot(q, v), .03);
        vec3 col = alb * uDay * vec3(1.36, 1.33, 1.28) * (.4 * mu0 + 1.2 * mu0 / max(mu0 + mu, 1e-3));
        col += alb * vec3(.05, .062, .088) * (.25 * uDay + .75 * max(dot(q, uEarth), 0.));
        float px = max(length(fwidth(n.xy)), 1e-5), dark = 1. - smoothstep(-.05, .02, s0);
        if (n.z > 0.) for (int i = 0; i < ${LIGHTS.length}; i++) {
          vec2 d = n.xy - uLights[i].xy;
          float w = max(px * 1.1, .0011);
          col += vec3(1., .66, .34) * uLights[i].z * uLamp * dark * (2.2 * exp(-dot(d, d) / (w * w)) + .1 * exp(-length(d) / .008));
        }
        gl_FragColor = vec4(col, 1.);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(RK, 256, 128), mat);
  mesh.name = 'globe';
  mesh.frustumCulled = false;
  const [X, Y, Z] = MOON_AXES;
  mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
  const own = v => new THREE.Vector3(v.dot(X), v.dot(Y), v.dot(Z));
  return {
    mesh, own,

    // Draws the slopes in strips, so no frame waits long.

    async bake(renderer, wait = async () => {}) {
      const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(), m = new THREE.ShaderMaterial({
        vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
        fragmentShader: `varying vec2 vUv; ${CELLS}
          vec3 at(vec2 u) { float o = (u.x - .5) * 6.2831853, a = (u.y - .5) * 3.14159265; return vec3(sin(o) * cos(a), sin(a), cos(o) * cos(a)); }
          void main() {
            vec3 n = at(vUv), e = normalize(vec3(n.z, 0., -n.x) + 1e-5), no = cross(n, e);
            float t = 2.6 / ${RK.toFixed(1)}, h = height(n);
            float gx = (height(normalize(n + e * t)) - h) / 2.6, gy = (height(normalize(n + no * t)) - h) / 2.6;
            gl_FragColor = vec4(clamp(vec2(gx, gy) / .6 * .5 + .5, 0., 1.), clamp(.5 + h * .25, 0., 1.), 1.);
          }`,
      }), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), N = 16;
      quad.frustumCulled = false;
      scene.add(quad);
      target.texture.generateMipmaps = false;
      const auto = renderer.autoClear;
      for (let i = 0; i < N; i++) {
        await wait();
        const was = renderer.getRenderTarget();
        target.scissorTest = true;
        target.scissor.set(0, i * 2048 / N, 4096, 2048 / N);
        renderer.autoClear = false;
        if (i === N - 1) target.texture.generateMipmaps = true;
        renderer.setRenderTarget(target);
        renderer.render(scene, cam);
        renderer.setRenderTarget(was);
        renderer.autoClear = auto;
      }
      target.scissorTest = false;
      m.dispose();

      // One tiny draw builds the globe's shader and loads its maps before the flight starts.

      await wait();
      const was = renderer.getRenderTarget(), tiny = new THREE.WebGLRenderTarget(64, 64, { type: THREE.HalfFloatType }), solo = new THREE.Scene(), twin = new THREE.Mesh(mesh.geometry, mat), eye = new THREE.PerspectiveCamera(50, 1, 10, 1e4);
      eye.position.z = RK * 3;
      solo.add(twin);
      renderer.setRenderTarget(tiny);
      renderer.render(solo, eye);
      renderer.setRenderTarget(was);
      tiny.dispose();
    },
  };
}
