// Heinlein, the colony: one file per place in land/, and the city between them (land/city.js). Every place gets its own
// kit (kit.js) and comes back as one group. Where each stands is in layout.js; shapes are INVENTED (HEINLEIN.md).
//
// colony() builds Starport Kaguya alone, which is all the flight needs. fill() builds the other places.

import * as THREE from 'three';
import { POOL } from './ground.js';
import { farSet } from './far.js';
import { kit, lit } from './kit.js';
import { lightSet } from './lights.js';
import { SITES } from './layout.js';
import { wake } from './solid.js';

export const NAMES = ['city', 'lunacent', 'harriman', 'arena', 'hbrd', 'kaguya', 'bluesun', 'melange', 'melange-se', 'track', 'docklands', 'sprawl', 'tsuki', 'jinteki', 'armstrong', 'tranquility', 'ruins',
  'sunwoods', 'framauro', 'depot', 'lovell', 'monswolff', 'agarum', 'tycho', 'clubluna', 'clarke', 'xiangong', 'leonovsk', 'beachhead', 'loop', 'cinch', 'gyre',
  'peakworks', 'skylight', 'raycrater', 'mirrorworks', 'dishes', 'slide', 'masts', 'boneyard'];

// city and loop span the colony; every other place builds only while plan.json has its site.

const SPANS = new Set(['city', 'loop']);

// The ferry's berth comes from land/kaguya.js (port). Without Kaguya it falls back to the crater's center.

const PORT = [SITES.kaguya.x, SITES.kaguya.z];

// Every place's code, all downloading at once from the first call on, which starts the workers too (solid.js). A failed
// file rejects where it is awaited.

let code = null;
export function lands() {
  if (!code) {
    wake();
    code = Object.fromEntries(NAMES.map(name => [name, import(`./land/${name}.js`)]));
    for (const m of Object.values(code)) m.catch(() => {});
  }
  return code;
}

// How far the colony shows its detail at each quality level. Past whole meters plus its radius, a place draws as its
// low-poly copy (far.js) and stands still. Its near in plan.json scales whole, but not under LEAST. The loop's cab passes
// many places at once, so cab takes the place of whole there, and a near under 1 does not apply. detail stretches the
// shorter ranges that count from a place's center, for its near layers and moving parts, and the city's fittings. It
// does not apply from the cab. A touch screen on high takes touch, for the phone's triangle budget.

const SIGHT = {
  high: { whole: 5000, cab: 2510, detail: 1.5 },
  touch: { whole: 3350, cab: 2510, detail: 1.2 },
  medium: { whole: 3000, cab: 2250, detail: 1.2 },
  low: { whole: 2700, cab: 2025, detail: 1 },
}, LEAST = 2700, AHEAD = 5;
const sightOf = level => SIGHT[level === 'high' && matchMedia('(pointer: coarse)').matches ? 'touch' : level] ?? SIGHT.high;

export async function colony({ at, light, quality = 'high', only = null, cut = null, rest = () => {} }) {
  const group = new THREE.Group(), over = new THREE.Group(), lamps = [], places = [], holes = [], built = [], names = only ?? NAMES, cards = names.map(() => []);
  let port = PORT, approach = 214;
  const far = farSet(light), points = lightSet(light, at), sight = { ...sightOf(quality), stretch: 1 };
  group.name = 'colony';
  group.add(over);
  const mat = lit(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }), light, { look: true, key: 'kit' });

  // Builds one place and returns seal(), which waits for its shapes from the workers and adds it to the colony. The far
  // batches and the cards keep the order of names.

  async function place(name, rest) {
    const slot = names.indexOf(name);
    if (!SPANS.has(name) && !SITES[name]) return;
    try {
      const m = await lands()[name];
      if (m.port) ({ port, approach = 214 } = m);
      const K = kit({ at, light, mat, lamps, places: cards[slot], holes, far, points, slot, rest }, { ...m.site, seed: NAMES.indexOf(name) + 1 });
      K.quality = quality;
      K.sight = sight;
      points.far(SITES[name]?.glow ?? 1, slot);
      K.cut = cut;
      const api = await m.default(K) ?? {}, done = await K.finish({ far: name !== 'city' && name !== 'loop', glow: SITES[name]?.glow });
      return async () => {
        try {
          await Promise.all(done.waits);
          done.waits.length = 0;
          api.packed?.();
          done.group.name = name;
          done.group.userData.noShadow = SITES[name]?.cast === false;
          group.add(done.group);
          if (done.stay.length) over.add(...done.stay);
          built.push({ ...done, api, name, r: SITES[name]?.r ?? 0, near: SITES[name]?.near ?? 1 });
        } catch (e) { console.error(`colony ${name}`, e); }
      };
    } catch (e) { console.error(`colony ${name}`, e); }
  }
  if (names.includes('kaguya')) await (await place('kaguya', rest))?.();
  const sun = new THREE.DirectionalLight(0xfff1e2, 7.4), sky = new THREE.HemisphereLight(0x4a6694, 0x4a433c, .5);
  sun.position.copy(light.uSun.value).multiplyScalar(1e4);
  group.add(sun, sky);

  // True while the camera rides the loop's tunnel. Then only the places with an under() draw, which hides their parts
  // above ground, and the lights stay, because a new count of lights compiles every shader again.

  let inside = false;
  function surface(on) {
    if (on !== inside) return;
    inside = !on;
    over.visible = on;
    for (const b of built) b.api.under?.(!on);
  }

  return {
    get inside() { return inside; },
    group, places, holes, built, sun, sky, approach, port: new THREE.Vector3(port[0], at(...port), port[1]),

    // Builds the other places, then what all of them share. Up to AHEAD places wait for their shapes while the
    // next one builds, and they join in the order of names. each(name) runs after every place. bs:m-* marks time each
    // place, as the Castle's bs:d-* marks do.

    async fill(rest = () => {}, each = () => {}) {
      const line = [], join = async () => { const [name, seal] = line.shift(); await seal?.(); await each(built.find(b => b.name === name)); performance.mark('bs:m-' + name); };
      for (const name of names) {
        line.push([name, name === 'kaguya' ? null : await place(name, rest)]);
        while (line.length > AHEAD) await join();
      }
      while (line.length) await join();
      for (const m of [...await far.meshes(rest), points.mesh()]) if (m) over.add(m);
      places.push(...cards.flat());
    },

    // Builds the pieces that the loop leaves for later (late in land/loop.js), one after another. seat(group) draws a piece's
    // meshes before it shows. rank(piece) picks the next one, the smallest first.

    async halls(rest = () => {}, seat, rank = () => 0) {
      const loop = built.find(b => b.name === 'loop')?.api;
      while (loop?.late.length) {
        const next = loop.late.map(p => [rank(p), p]).reduce((a, b) => (b[0] < a[0] ? b : a))[1];
        await loop.raise(next, rest, seat);
        performance.mark('bs:h-' + next.name);
      }
    },

    // Shows every place whole, for the shadow map, and the surface too if the camera is in the tunnel. The next update()
    // picks near or far and hides the surface again.

    whole() { surface(true); for (const b of built) { b.group.visible = true; for (const l of b.layers) l.mesh.visible = true; } },

    // Takes the ranges of another quality level.

    sight(level) { Object.assign(sight, sightOf(level)); },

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
      const loop = built.find(b => b.name === 'loop')?.api;
      surface(!(loop?.inside(cam) ?? false));
      const { whole, cab, detail } = sight, riding = loop?.riding, stretch = sight.stretch = riding ? 1 : detail;
      for (const b of built) {
        if (inside) { b.group.visible = !!b.api.under; if (b.api.under) { const d = cam.position.distanceTo(b.center); b.api.update?.(t, dt, cam, d, d); } continue; }
        const d = cam.position.distanceTo(b.center), away = b.lod >= 0 && d > (riding ? cab * Math.max(1, b.near) : Math.max(LEAST, whole * b.near)) + b.r;
        b.group.visible = !away;
        far.show(b.lod, away);
        if (away) continue;
        for (const l of b.layers) l.mesh.visible = d < l.dist * stretch;
        b.api.arrivals?.(loop?.calls?.(t) ?? []);

        // d / stretch sets what shows. The last argument is the true distance, which sets sizes and Harriman's opening.

        b.api.update?.(t, dt, cam, d / stretch, d);
      }
    },
  };
}
