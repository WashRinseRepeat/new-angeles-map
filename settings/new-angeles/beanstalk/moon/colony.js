// Stillwater, the colony: one file per landmark in land/, and the city between them (land/city.js). Every landmark gets
// its own kit (kit.js) and comes back as one group. Names, places and shapes are INVENTED.

import * as THREE from 'three';
import { POOL } from './ground.js';
import { kit, lit } from './kit.js';

export const NAMES = ['city', 'catchwater', 'cinch', 'courtesy', 'slowfall', 'straightedge', 'gyre', 'slack', 'deadweight', 'unmoored', 'tinfall', 'evenhang', 'plumb'];

// The ferry's berth: the third cradle of the port's row.

export const PORT = [-100, 4400];

// Landmarks farther than this from the camera stand still.

const REACH = 9000;

export async function colony({ at, light, quality = 'high', only = null, cut = null, wait = async () => {} }) {
  const group = new THREE.Group(), lamps = [], places = [], holes = [], built = [];
  group.name = 'colony';
  const mat = lit(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }), light, { look: true, key: 'kit' });
  for (const name of NAMES.filter(n => !only || only.includes(n))) {
    try {
      const m = await import(`./land/${name}.js`), K = kit({ at, light, mat, lamps, places, holes }, { ...m.site, seed: NAMES.indexOf(name) + 1 });
      K.quality = quality;
      K.cut = cut;
      const api = m.default(K) ?? {}, done = K.finish();
      done.group.name = name;
      group.add(done.group);
      built.push({ ...done, api, name });
    } catch (e) { console.error(`colony ${name}`, e); }
    await wait();
  }
  const sun = new THREE.DirectionalLight(0xfff1e2, 7.4), sky = new THREE.HemisphereLight(0x4a6694, 0x4a433c, .5);
  sun.position.copy(light.uSun.value).multiplyScalar(1e4);
  group.add(sun, sky);

  return {
    group, places, holes, built, port: new THREE.Vector3(PORT[0], at(...PORT), PORT[1]),

    // Empties the ferry's berth while the flight runs.

    berth(on) { for (const b of built) b.api.berth?.(on); },

    // The lamps' light on the ground, from above, over ±POOL meters.

    pools(renderer) {
      const n = 2048, rt = new THREE.WebGLRenderTarget(n, n, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-POOL, POOL, POOL, -POOL, -1, 1);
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
        const d = cam.position.distanceTo(b.center);
        for (const l of b.layers) l.mesh.visible = d < l.dist;
        if (d < REACH) b.api.update?.(t, dt, cam, d);
      }
    },
  };
}
