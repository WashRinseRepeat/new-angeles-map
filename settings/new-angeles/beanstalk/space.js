// The far scene of the climb and of Midway, in kilometers: Earth, its air, the sun, the stars and the geostationary
// belt. The camera sits at the origin and Earth's center below it, so a climb only moves Earth down.
// World axes over New Angeles: east +x, up +y, south +z.
// The Earth maps are three.js's example textures; NASA's Black Marble at a higher resolution would replace them.

import * as THREE from 'three';

export const R = 6371, GEO = 35786;
const TEX = 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r170/examples/textures/planets/';
const D = Math.PI / 180;
let seed = 7;
const rand = () => { seed = seed + 0x6d2b79f5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// The sun stands 9.6° from straight down, toward the south-southwest, where the rider in the pod faces:
// mid-October, a quarter hour before local midnight. Seen from the tether, it clears Earth's southern limb
// between 30,800 and 32,900 km, just short of Midway, ahead of the rider and clear of the ribbon.

export const SUN = new THREE.Vector3(-.435 * Math.sin(9.6 * D), -Math.cos(9.6 * D), .9 * Math.sin(9.6 * D)).normalize();

// The Root stands on the equator at 78° W. toEarth turns a world direction into Earth's own frame, where
// lon 0 lies on +x, north on +y and 90° E on -z.

const LON = -77.99 * D;
const toEarth = new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeBasis(
  new THREE.Vector3(-Math.sin(LON), 0, -Math.cos(LON)),
  new THREE.Vector3(Math.cos(LON), 0, -Math.sin(LON)),
  new THREE.Vector3(0, -1, 0)));

// The city's top-down night render covers this rectangle, in meters east and south of the Root:
//   node spikes/map/gen/topdown.mjs --rect=-4896,-2808,4264,8712 --mpp=10 --hour=22 --glow=off --out=...
// The rectangle is the world one less the Root at (1296, -1980).

const CITY = new THREE.Vector4(-6192, -828, 9160, 11520);

// Every texture's load joins LOADS, so a trip can wait for Earth before it sets off.

const LOADS = [];
function tex(url, srgb = true) {
  let done;
  LOADS.push(new Promise(r => { done = r; }));
  const t = new THREE.TextureLoader().load(url, done, undefined, done);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function disc(stops, streaks = 0) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), s = 256;
  c.width = c.height = s;
  const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  for (const [at, col] of stops) r.addColorStop(at, col);
  g.fillStyle = r; g.fillRect(0, 0, s, s);
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < streaks; i++) {
    g.save(); g.translate(s / 2, s / 2); g.rotate(i * Math.PI / streaks + .2);
    const l = g.createLinearGradient(-s / 2, 0, s / 2, 0);
    l.addColorStop(0, 'rgba(255,240,220,0)'); l.addColorStop(.5, 'rgba(255,240,220,.55)'); l.addColorStop(1, 'rgba(255,240,220,0)');
    g.fillStyle = l; g.fillRect(-s / 2, -1.2, s, 2.4); g.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const VERT = `
  varying vec3 vW;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.);
    vW = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;

export function space(cityUrl = new URL('topdown-night.jpg', import.meta.url).href) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, 1, 3e5);
  const center = new THREE.Vector3(0, -R, 0);

  // Earth: the day map in the sun, faint moonlit land at night, the night-lights map, clouds over both, and
  // New Angeles' own render where the Root stands. The UVs come from the direction, so the sphere's pole can
  // sit under the camera, where its triangles are smallest.

  const earth = new THREE.Mesh(new THREE.SphereGeometry(R, 384, 192), new THREE.ShaderMaterial({
    uniforms: {
      uDay: { value: tex(TEX + 'earth_day_4096.jpg') },
      uNight: { value: tex(TEX + 'earth_night_4096.jpg') },
      uCloud: { value: tex(TEX + 'earth_bump_roughness_clouds_4096.jpg', false) },
      uCity: { value: tex(cityUrl) },
      uCenter: { value: center }, uSun: { value: SUN }, uToEarth: { value: toEarth }, uCityRect: { value: CITY }, uAlt: { value: 0 },
    },
    vertexShader: VERT,
    fragmentShader: `
      uniform sampler2D uDay, uNight, uCloud, uCity;
      uniform vec3 uCenter, uSun;
      uniform mat3 uToEarth;
      uniform vec4 uCityRect;
      uniform float uAlt;
      varying vec3 vW;
      const float PI = 3.14159265;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main() {
        vec3 p = normalize(vW - uCenter), e = uToEarth * p;
        vec2 uv = vec2(atan(-e.z, e.x) / (2. * PI) + .5, asin(clamp(e.y, -1., 1.)) / PI + .5);
        vec3 day = texture2D(uDay, uv).rgb, night = texture2D(uNight, uv).rgb;
        float cloud = texture2D(uCloud, uv).b * smoothstep(400., 2500., uAlt);
        float lit = smoothstep(-.06, .18, dot(p, uSun));
        vec3 moon = vec3(.016, .022, .038);
        vec3 col = day * mix(moon, vec3(1.15), lit);
        col = mix(col, mix(moon * 1.6, vec3(1.2), lit), cloud * .85);
        float n = dot(night, vec3(.3, .5, .2));
        // Towns as sparks: one jittered dot per 1.2 km cell breaks the blurred lights map up close. The dots fade
        // into the plain map once a cell is smaller than a pixel. Low down, where the map is coarse beside the
        // city's own render, the lights dim.

        vec2 cell = uv * vec2(32768., 16384.), id = floor(cell);
        vec2 off = fract(cell) - .5 - (vec2(hash(id), hash(id + 7.)) - .5) * .6;
        float fw = length(fwidth(cell)), size = min(.08 + .22 * hash(id + 3.), fw * 1.4);
        float dotv = smoothstep(size + fw, size - fw, length(off)) * step(.45, hash(id + 11.)) * (.6 + 2. * hash(id + 5.));
        float spark = mix(1., dotv * 4.5, 1. - smoothstep(.25, .8, fw));
        col += vec3(1., .62, .3) * pow(n, 1.8) * 1.7 * spark * (1. - lit) * (1. - cloud * .5) * mix(.25, 1., smoothstep(150., 2500., uAlt));

        // The city render, by gnomonic meters east and south of the Root. Low down it shows as rendered, so it
        // matches the map's own view where the climb leaves it; the sea in it gives way to Earth's. Higher up
        // only its lights stay: a high-pass drops the dark ground, and they add to Earth's own night.

        vec2 m = p.xz / p.y * 6371000., cu = (m - uCityRect.xy) / uCityRect.zw;
        if (p.y > .99 && cu.x > 0. && cu.x < 1. && cu.y > 0. && cu.y < 1.) {
          vec2 cuv = vec2(cu.x, 1. - cu.y);
          vec3 raw = texture2D(uCity, cuv).rgb, hp = max(raw - texture2D(uCity, cuv, 4.).rgb * .85, 0.) * 1.6;
          float l = dot(hp, vec3(.3, .55, .15)), rl = dot(raw, vec3(.3, .55, .15));
          float sea = smoothstep(.02, .06, raw.b - raw.r) * (1. - smoothstep(.22, .4, rl));
          float low = 1. - smoothstep(12., 60., uAlt);
          vec3 lights = hp * smoothstep(.02, .3, l) * 1.6 * (1. - sea);
          float edge = smoothstep(0., .12, min(min(cu.x, 1. - cu.x), min(cu.y, 1. - cu.y)));
          col = mix(col, mix(col * .6 + lights, raw * 1.3, low * (1. - sea)), edge);
        }
        float rim = pow(1. - max(dot(p, normalize(cameraPosition - vW)), 0.), 3.);
        col += vec3(.2, .4, 1.) * rim * (.05 + .9 * lit);
        gl_FragColor = vec4(col, 1.);
      }`,
  }));

  // The air: an analytic glow along each view ray, by the height of the ray's closest pass over Earth. Blue
  // where the sun reaches, orange low down toward the sun, and the green airglow line at 95 km on the night side.

  const air = new THREE.Mesh(new THREE.SphereGeometry(R + 160, 192, 96), new THREE.ShaderMaterial({
    uniforms: { uCenter: { value: center }, uSun: { value: SUN }, uR: { value: R } },
    vertexShader: VERT,
    fragmentShader: `
      uniform vec3 uCenter, uSun;
      uniform float uR;
      varying vec3 vW;
      void main() {
        vec3 ro = cameraPosition, rd = normalize(vW - ro);
        vec3 pc = ro + rd * max(dot(uCenter - ro, rd), 0.);
        float alt = length(pc - uCenter) - uR;
        if (alt < -1.) discard;
        alt = max(alt, 0.);
        float sunSide = smoothstep(-.3, .25, dot(normalize(pc - uCenter), uSun));
        float fwd = pow(max(dot(rd, uSun), 0.), 12.);
        vec3 col = vec3(.22, .45, 1.) * exp(-alt / 22.) * (.03 + 1.1 * sunSide);
        col += vec3(1., .5, .2) * exp(-alt / 9.) * (sunSide * (.4 + 6. * fwd) + 40. * pow(max(dot(rd, uSun), 0.), 400.));
        col += vec3(.25, 1., .45) * .012 * exp(-pow((alt - 95.) / 4., 2.)) * (1. - sunSide);
        gl_FragColor = vec4(col, 1.);
      }`,
    side: THREE.BackSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  }));

  // Stars, far behind Earth, so its disc hides them.

  const N = 5000, sp = new Float32Array(N * 3), sc = new Float32Array(N * 3), v = new THREE.Vector3();
  for (let i = 0; i < N; i++) {
    v.set(rand() - .5, rand() - .5, rand() - .5).normalize().multiplyScalar(2.2e5);
    sp.set([v.x, v.y, v.z], i * 3);
    const b = .12 + rand() ** 7 * 2.5, k = rand();
    sc.set([b * (k < .2 ? 1 : .85), b * .92, b * (k > .8 ? .7 : 1.05)], i * 3);
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  sg.setAttribute('color', new THREE.BufferAttribute(sc, 3));
  const stars = new THREE.Points(sg, new THREE.PointsMaterial({ size: 1.7, sizeAttenuation: false, vertexColors: true, transparent: true, depthWrite: false }));

  // The geostationary belt: stations and satellites on Midway's orbit, thickest near the station. It lies in the
  // equator's plane, which holds east and up.

  const M = 420, bp = new Float32Array(M * 3);
  for (let i = 0; i < M; i++) {
    const a = (rand() < .5 ? 1 : -1) * (.004 + rand() ** 2.2 * Math.PI);
    const r = R + GEO + (rand() - .5) * 400;
    bp.set([Math.sin(a) * r, Math.cos(a) * r, (rand() - .5) * 900], i * 3);
  }
  const bg = new THREE.BufferGeometry();
  bg.setAttribute('position', new THREE.BufferAttribute(bp, 3));
  const belt = new THREE.Points(bg, new THREE.PointsMaterial({ size: 1.5, sizeAttenuation: false, color: 0xa8c4e0, transparent: true, depthWrite: false }));

  // The sun: a hard disc and a glare that Earth's disc hides, so the limb stays sharp against the light.

  const sunDisc = new THREE.Sprite(new THREE.SpriteMaterial({ map: disc([[0, '#fff'], [.42, '#fff'], [.5, 'rgba(255,255,255,0)']]), color: new THREE.Color(60, 54, 46), depthWrite: false }));
  sunDisc.position.copy(SUN).multiplyScalar(1.5e5);
  sunDisc.scale.setScalar(1.5e5 * .0093 * 2.4);
  const glare = new THREE.Sprite(new THREE.SpriteMaterial({ map: disc([[0, 'rgba(255,250,235,1)'], [.06, 'rgba(255,230,190,.6)'], [.25, 'rgba(255,170,90,.12)'], [1, 'rgba(255,140,60,0)']], 6), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  glare.position.copy(sunDisc.position);
  glare.renderOrder = 10;

  const ball = new THREE.Group();
  ball.add(earth, air, belt);
  scene.add(stars, ball, sunDisc, glare);

  const toC = new THREE.Vector3();
  return {
    scene, camera, ready: Promise.all(LOADS),

    // Moves Earth for a camera hMeters above the Root, east and south meters off the tether, and matches the near
    // camera's view. Returns the share of the sun's disc in view (sun) and how close it is to the limb (limb),
    // both 0 to 1.

    update(near, hMeters, east = 0, south = 0) {
      const hk = hMeters / 1000;
      center.set(-east / 1000, -(R + hk), -south / 1000);
      ball.position.copy(center);
      camera.quaternion.copy(near.quaternion);
      camera.fov = near.fov; camera.aspect = near.aspect;
      camera.near = THREE.MathUtils.clamp(hk * .25, .02, 2000);
      camera.updateProjectionMatrix();

      const dist = center.length(), aE = Math.asin(Math.min(1, (R + 20) / dist));
      const ang = Math.acos(THREE.MathUtils.clamp(toC.copy(center).normalize().dot(SUN), -1, 1));
      const sun = THREE.MathUtils.clamp((ang - aE + .0047) / .0094, 0, 1);
      const limb = THREE.MathUtils.clamp((ang - aE + .04) / .04, 0, 1);
      glare.material.opacity = sun;
      glare.scale.setScalar(1.5e5 * (.1 + .45 * sun + .3 * Math.sin(Math.PI * Math.min(1, sun * 1.6))));
      earth.material.uniforms.uAlt.value = hk;
      stars.material.opacity = THREE.MathUtils.smoothstep(hk, 8, 60) * (1 - .75 * sun);
      belt.material.opacity = THREE.MathUtils.smoothstep(hk, 500, 8000) * (.15 + .45 * sun);
      return { sun, limb };
    },
  };
}
