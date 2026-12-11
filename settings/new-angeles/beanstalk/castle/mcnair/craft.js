// Port McNair's craft and moving parts as vertex-colored geometry, each built along +x (its nose or boresight)
// with +y up. All shapes are INVENTED.
//
//   striker      a ball with engines at one end and weapons at the other (INFERRED from SotB's description of
//                orbital fighters), about 46 m long
//   thunderbolt  a refined, non-aerodynamic hull with twin engine pods and radiator fins, about 44 m
//   missile      a slow-launch dummy round, 27 m, white with an orange training band
//   dish         a comms dish, boresight +y, hinged at the origin about x
//   cart         a yellow service cart, 12 m
//
//   craftMaterial(ctx) -> one lit material for every instanced craft and bank head. instanceColor is floodlight,
//   added as emissive light on the paint (emissive += albedo × instanceColor), so shapes in shade still read.

import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function craft(THREE) {
  const part = (g, c) => {
    g = g.index ? g.toNonIndexed() : g;
    g.deleteAttribute('uv');
    const n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) a.set(c, i * 3);
    g.setAttribute('color', new THREE.Float32BufferAttribute(a, 3));
    return g;
  };
  const join = list => { const g = mergeGeometries(list); g.computeBoundingSphere(); return g; };

  // Both faces of a thin shell: a copy with each triangle reversed and its normals turned.

  const both = g => {
    const b = g.clone();
    for (const k of ['position', 'normal', 'color']) {
      const a = b.attributes[k].array, n = b.attributes[k].itemSize;
      for (let i = 0; i < a.length; i += n * 3) for (let j = 0; j < n; j++) { const t = a[i + j]; a[i + j] = a[i + n * 2 + j]; a[i + n * 2 + j] = t; }
    }
    const nn = b.attributes.normal.array;
    for (let i = 0; i < nn.length; i++) nn[i] = -nn[i];
    return [g, b];
  };
  const X = g => g.rotateZ(-Math.PI / 2), BACK = g => g.rotateZ(Math.PI / 2);
  const PALE = [.74, .76, .79], DARK = [.2, .22, .25], METAL = [.42, .44, .47], NOZ = [.1, .1, .11], GLASS = [.04, .06, .1];

  const striker = join([
    part(new THREE.SphereGeometry(12, 22, 14), PALE),
    part(new THREE.TorusGeometry(12.1, 1.3, 6, 28).rotateY(Math.PI / 2), DARK),
    part(new THREE.TorusGeometry(12.15, .9, 6, 28).rotateX(Math.PI / 2), METAL),
    part(BACK(new THREE.CylinderGeometry(8.5, 7, 9, 14)).translate(-13.5, 0, 0), DARK),
    ...[0, 1, 2].map(k => part(BACK(new THREE.CylinderGeometry(3.2, 2, 5, 10)).translate(-20.5, 4.2 * Math.cos(k * 2.094), 4.2 * Math.sin(k * 2.094)), NOZ)),
    part(new THREE.BoxGeometry(7, 11, 6).translate(10.5, 0, 0), METAL),
    ...[-4, 4].map(y => part(X(new THREE.CylinderGeometry(.8, .8, 16, 8)).translate(17, y, 0), DARK)),
    part(new THREE.BoxGeometry(5, 2, 4).translate(4, 11.6, 0), GLASS),
  ]);

  const thunderbolt = join([
    part(X(new THREE.CylinderGeometry(1.2, 5, 36, 6)).scale(1, .62, 1.5).translate(4, 0, 0), [.3, .32, .36]),
    part(new THREE.BoxGeometry(26, .8, 1.2).translate(2, 3.2, 0), [.86, .87, .88]),
    ...[-7, 7].flatMap(z => [
      part(BACK(new THREE.CylinderGeometry(2.6, 2.2, 13, 10)).translate(-17, 0, z), [.16, .17, .19]),
      part(new THREE.BoxGeometry(8, 1.2, 4.5).translate(-14, 0, z * .62), DARK),
      part(new THREE.BoxGeometry(10, .5, 6).translate(-8, 0, z * 1.6), [.12, .12, .13]),
    ]),
    ...[-1, 1].map(s => part(new THREE.BoxGeometry(13, 7, .5).translate(-9, s * 5.2, 0), [.12, .12, .13])),
    part(X(new THREE.CylinderGeometry(.5, .5, 8, 6)).translate(24, -1.4, 0), DARK),
  ]);

  const fin = a => part(new THREE.BoxGeometry(4, .25, 2.6).translate(-8.5, 0, 2.9).rotateX(a), [.8, .8, .82]);
  const missile = join([
    part(X(new THREE.CylinderGeometry(1.7, 1.7, 20, 12)), [.88, .88, .86]),
    part(X(new THREE.ConeGeometry(1.7, 5, 12)).translate(12.5, 0, 0), [.88, .88, .86]),
    part(X(new THREE.CylinderGeometry(1.8, 1.8, 2.5, 12)).translate(5, 0, 0), [.95, .42, .06]),
    part(BACK(new THREE.CylinderGeometry(1.3, 1, 2, 10)).translate(-11, 0, 0), NOZ),
    ...[0, 1, 2, 3].map(k => fin(k * Math.PI / 2)),
  ]);

  // The bowl opens toward +y: a spherical cap turned over and lifted so its lowest point sits on the hinge.

  const dish = join([
    ...both(part(new THREE.SphereGeometry(16, 22, 6, 0, Math.PI * 2, 0, .75).rotateX(Math.PI).translate(0, 17, 0), [.8, .82, .84])),
    part(new THREE.CylinderGeometry(.45, .45, 9, 6).translate(0, 6.5, 0), DARK),
    part(new THREE.BoxGeometry(1.6, 1.6, 1.6).translate(0, 11.4, 0), DARK),
    part(new THREE.BoxGeometry(4, 3, 4).translate(0, -.5, 0), METAL),
  ]);

  const cart = join([
    part(new THREE.BoxGeometry(12, 4, 7).translate(0, 2.6, 0), [.78, .62, .16]),
    part(new THREE.BoxGeometry(3.5, 2.6, 6.4).translate(4, 5.8, 0), [.1, .12, .15]),
    part(new THREE.BoxGeometry(12.6, .9, 7.4).translate(0, .45, 0), DARK),
  ]);

  return { striker, thunderbolt, missile, dish, cart };
}

export function craftMaterial(ctx) {
  const mat = new ctx.THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .4 });
  mat.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader
      .replace('void main() {', 'varying vec3 vFlood;\nvoid main() {')
      .replace('#include <color_vertex>', `vColor = color;
  #ifdef USE_INSTANCING_COLOR
    vFlood = instanceColor;
  #else
    vFlood = vec3(0.);
  #endif`);
    sh.fragmentShader = sh.fragmentShader
      .replace('void main() {', 'varying vec3 vFlood;\nvoid main() {')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += diffuseColor.rgb * vFlood;');
  };
  mat.customProgramCacheKey = () => 'mcnairCraft';
  return ctx.patch(mat);
}
