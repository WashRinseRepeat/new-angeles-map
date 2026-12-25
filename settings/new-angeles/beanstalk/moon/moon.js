// The Moon's colony as a stop: the ground (ground.js), the colony on it (colony.js) and the light they share. The
// flight (flight.js) and the explorer (explorer.js) both draw this group. Meters: x east, y up, z south, origin at the
// center of the colony.

import * as THREE from 'three';
import { bake, cutaway, land, lightUniforms, meshHeight, shadowMap } from './ground.js';
import { colony } from './colony.js';

const D = Math.PI / 180;

export async function moon(renderer, { quality = 'high', only = null, wait = async () => {} } = {}) {
  const low = quality === 'low' || quality === 'medium', group = new THREE.Group();
  group.name = 'moon';
  const baked = await bake(renderer, { size: low ? 1024 : 2048, wait });
  await wait();
  const shadow = shadowMap({ size: low ? 2048 : 4096 }), light = lightUniforms(baked, shadow);
  const detail = low ? .6 : 1, cut = cutaway(), at = meshHeight(baked.at, detail), town = await colony({ at, light, quality, only, cut, wait });
  await wait();
  light.uPools.value = town.pools(renderer);
  shadow.render(renderer, town.group);
  const ground = land(baked, light, { detail, holes: town.holes, cut });
  group.add(ground, town.group);
  return {
    group, ground, town, baked, light, at, port: town.port, places: town.places,

    // The home view: over the southern edge of the colony toward Earth and the mountains, drawn back on a narrow
    // screen. out takes the camera's place and turn.

    homeView: aspect => ({ tx: 0, tz: 200, dist: 5000 * Math.max(1, .8 / aspect), az: -6 * D, pol: 82.5 * D }),
    home(aspect, out) {
      const h = this.homeView(aspect), t = new THREE.Vector3(h.tx, 60, h.tz);
      out.pos.set(Math.sin(h.pol) * Math.sin(h.az), Math.cos(h.pol), Math.sin(h.pol) * Math.cos(h.az)).multiplyScalar(h.dist).add(t);
      out.quat.setFromRotationMatrix(new THREE.Matrix4().lookAt(out.pos, t, new THREE.Vector3(0, 1, 0)));
      return out;
    },
    update(now, dt, cam) { town.update(now, dt, cam); },
  };
}
