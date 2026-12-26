// Heinlein, the colony: one file per place in land/, and the city between them (land/city.js). Every place gets its own
// kit (kit.js) and comes back as one group. Where each stands is in layout.js; shapes are INVENTED (HEINLEIN.md).

import * as THREE from 'three';
import { POOL } from './ground.js';
import { farSet } from './far.js';
import { kit, lit } from './kit.js';
import { lightSet } from './lights.js';
import { SITES } from './layout.js';

export const NAMES = ['city', 'lunacent', 'harriman', 'arena', 'hbrd', 'kaguya', 'bluesun', 'melange', 'melange-se', 'track', 'docklands', 'sprawl', 'tsuki', 'jinteki', 'armstrong', 'tranquility', 'ruins',
  'sunwoods', 'framauro', 'depot', 'lovell', 'monswolff', 'agarum', 'tycho', 'clubluna', 'clarke', 'xiangong', 'leonovsk', 'beachhead'];

// The ferry's berth comes from land/kaguya.js (port). Without Kaguya it falls back to the crater's center.

const PORT = [SITES.kaguya.x, SITES.kaguya.z];

// Past FAR meters plus its radius, a place draws as its low-poly copy (far.js) and stands still.

const FAR = { high: 6200, low: 4200 };

export async function colony({ at, light, quality = 'high', only = null, cut = null, wait = async () => {} }) {
  const group = new THREE.Group(), lamps = [], places = [], holes = [], built = [];
  let port = PORT, approach = 214;
  const far = farSet(light), points = lightSet(light, at), reach = quality === 'high' ? FAR.high : FAR.low;
  group.name = 'colony';
  const mat = lit(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }), light, { look: true, key: 'kit' });
  for (const name of only ?? NAMES) {
    try {
      const m = await import(`./land/${name}.js`);
      if (m.port) ({ port, approach = 214 } = m);
      const K = kit({ at, light, mat, lamps, places, holes, far, points }, { ...m.site, seed: NAMES.indexOf(name) + 1 });
      K.quality = quality;
      points.far(SITES[name]?.glow ?? 1);
      K.cut = cut;
      const api = m.default(K) ?? {}, done = K.finish({ far: name !== 'city', glow: SITES[name]?.glow });
      done.group.name = name;
      group.add(done.group, ...done.stay);
      built.push({ ...done, api, name, r: SITES[name]?.r ?? 0 });
    } catch (e) { console.error(`colony ${name}`, e); }
    await wait();
  }
  for (const m of [...far.meshes(), points.mesh()]) if (m) group.add(m);
  const sun = new THREE.DirectionalLight(0xfff1e2, 7.4), sky = new THREE.HemisphereLight(0x4a6694, 0x4a433c, .5);
  sun.position.copy(light.uSun.value).multiplyScalar(1e4);
  group.add(sun, sky);

  return {
    group, places, holes, built, sun, sky, approach, port: new THREE.Vector3(port[0], at(...port), port[1]),

    // Shows every place whole, for the shadow map. The next update() picks near or far again.

    whole() { for (const b of built) { b.group.visible = true; for (const l of b.layers) l.mesh.visible = true; } },

    // Empties the ferry's berth while the flight runs.

    berth(on) { for (const b of built) b.api.berth?.(on); },

    // The lamps' light on the ground, from above, over ±POOL meters: 8 m a texel on high, 16 m below.
    // R11F_G11F_B10F takes half the memory of RGBA half floats. This three.js has no RGBFormat, so the format is GL's own name.

    pools(renderer) {
      const n = quality === 'high' ? 4096 : 2048, rt = new THREE.WebGLRenderTarget(n, n, { type: THREE.HalfFloatType, format: 'RGB', internalFormat: 'R11F_G11F_B10F', depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-POOL, POOL, POOL, -POOL, -1, 1);
      const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
        vertexShader: 'varying vec2 vU; varying vec3 vC; void main() { vU = position.xy; vC = instanceColor; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.); }',
        fragmentShader: 'varying vec2 vU; varying vec3 vC; void main() { float r = length(vU), a = max(1. - r, 0.); gl_FragColor = vec4(vC * a * a * (1. + 5. * a * a * a), 1.); }',
        blending: THREE.AdditiveBlending, depthTest: false, transparent: true,
      }), Math.max(1, lamps.length)), m = new THREE.Matrix4(), c = new THREE.Color();
      lamps.forEach((l, i) => { mesh.setMatrixAt(i, m.makeScale(l.r, l.r, 1).setPosition(l.x, l.z, 0)); mesh.setColorAt(i, c.setRGB(...l.rgb).multiplyScalar(l.k)); });
      if (lamps.length) scene.add(mesh);
      const was = renderer.getRenderTarget();
      renderer.setRenderTarget(rt);
      renderer.clear();
      renderer.render(scene, cam);
      renderer.setRenderTarget(was);
      return rt.texture;
    },
    update(t, dt, cam) {
      light.uTime.value = t;
      for (const b of built) {
        const d = cam.position.distanceTo(b.center), away = b.lod >= 0 && d > reach + b.r;
        b.group.visible = !away;
        far.show(b.lod, away);
        if (away) continue;
        for (const l of b.layers) l.mesh.visible = d < l.dist;
        b.api.update?.(t, dt, cam, d);
      }
    },
  };
}
