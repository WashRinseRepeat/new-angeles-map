// Rolling hills round the city, for a pack without terrain of its own. A pack names this module as its terrain
// ('../../engine/hills.js') and tunes it in look.land. It replaces the flat ground, the slab and the sea: the
// ground stays flat over the city's rectangle and a margin round it, then rises into hills grown with trees.
//
// look.land keys, with their defaults:
//   size 7000        side of the ground square in metres
//   height 150       tallest hills in metres
//   pad 40, rise 700 the flat margin round the city, then the distance over which the hills reach full height
//   low, high, rock  ground colours: valley grass, upland grass and bare tops, as [r, g, b]
//   trees 6000       trees on the hills, tree [r, g, b] their crown colour
//   road [r, g, b]   the colour of the country roads the city file lists under roads, laid 5 m wide over the hills
//                    and hedged for their first 700 m

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { COUNTRY, patchCountry, showCountry } from './country.js';
import { KEEPS } from './edge.js';
import { chunkGrid, chunkInstances } from './chunks.js';
import { STAND_IN, unpack } from './geodata.js';
import { L, land } from './land.js';
import { READY, work } from './landjob.js';
import { GROUND_LAST } from './render.js';

const lit = o => new THREE.MeshStandardMaterial({ roughness: 1, ...o });
const instanced = (geo, mat, at, rgb) => {
  const m = new THREE.InstancedMesh(geo, mat, 0);
  m.instanceMatrix = new THREE.InstancedBufferAttribute(at, 16);
  if (rgb) m.instanceColor = new THREE.InstancedBufferAttribute(rgb, 3);
  m.count = at.length / 16;
  return m;
};

// land.js works the shapes out in a worker. Stand-ins hold the materials in the scene until they are in.

export function build(H, group) {
  const ground = lit({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: 4, polygonOffsetUnits: 4 });
  const road = lit({ color: new THREE.Color(...(L.road ?? [.2, .16, .11])), side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const hedge = lit({ color: new THREE.Color(...L.tree), roughness: .95 }), wood = lit({ vertexColors: true, roughness: .9, flatShading: true });
  const prop = lit({ vertexColors: true, roughness: .9, flatShading: true, side: THREE.DoubleSide });
  const none = new Float32Array(0), stand = [new THREE.Mesh(STAND_IN, ground), instanced(STAND_IN, wood, none, none)];
  if (H.CITY.roads?.length) stand.push(new THREE.Mesh(STAND_IN, road), instanced(STAND_IN, hedge, none));
  group.add(...stand);

  // The props take no ground holes, because none stand where a landmark cuts the ground.

  const plain = m => { THREE.Group.prototype.add.call(group, m); return m; };
  if (COUNTRY) { patchCountry(ground); stand.push(plain(new THREE.Mesh(STAND_IN, prop))); }

  READY.push(work('land', KEEPS, land).then(d => {
    group.remove(...stand);
    const hills = new THREE.Mesh(unpack(d.ground), ground);
    hills.renderOrder = GROUND_LAST;
    const hedges = d.hedge.length ? [instanced(new THREE.BoxGeometry(1.2, 1.6, 1), hedge, d.hedge)] : [];
    const woods = instanced(tree(), wood, d.woods.at, d.woods.rgb);

    // plain adds them, because group.add already patched the materials with the stand-ins.

    for (const m of [...chunkGrid(hills, d.cells), ...d.roads.map(g => new THREE.Mesh(unpack(g), road)), ...[...hedges, woods].flatMap(i => chunkInstances(i, L.size / 8))]) plain(m);
    if (d.country) for (const g of showCountry(d.country)) plain(new THREE.Mesh(unpack(g), prop));
  }));
  return {};
}

// A tree is a cone on a trunk.

function tree() {
  const paint = (g, rgb) => {
    g = g.index ? g.toNonIndexed() : g;
    g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => rgb).flat(), 3));
    return g;
  };
  return mergeGeometries([paint(new THREE.CylinderGeometry(.06, .08, .35, 5).translate(0, .17, 0), [.5, .35, .25]),
    paint(new THREE.ConeGeometry(.4, .9, 6).translate(0, .75, 0), [1, 1, 1])]);
}
