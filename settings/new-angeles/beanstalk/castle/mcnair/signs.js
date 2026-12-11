// Port McNair's signs and stencils on one atlas, in one draw call. Unlit pale paint, so the letters read on
// Farside's dark plates. Each sign is a plane 0.3 m or more proud of its face.
//
//   signs(ctx) -> { add(text, { at, n, up, h, w, gain, font }), finish(group) }
//   at: center, n: the face's normal, up: the letters' up (projected onto the face), all in castle space. h: height
//   in meters, shrunk if the sign would be wider than w. gain scales the paint's brightness.

export function signs(ctx) {
  const { THREE, parts } = ctx, list = [];
  const FONT = '700 120px "DIN Condensed", "Arial Narrow", Arial, sans-serif';

  function finish(group) {
    if (!list.length) return null;

    // Pack each distinct text's stencil into one column of the atlas.

    const tiles = new Map();
    for (const s of list) if (!tiles.has(s.key)) tiles.set(s.key, parts.stencil(s.text, { color: '#eef1f3', font: s.font ?? FONT, pad: .12 }).image);
    const W = Math.max(...[...tiles.values()].map(c => c.width)), H = [...tiles.values()].reduce((h, c) => h + c.height + 4, 0);
    const atlas = document.createElement('canvas');
    atlas.width = W; atlas.height = H;
    const g = atlas.getContext('2d'), rect = new Map();
    let y = 0;
    for (const [k, c] of tiles) {
      g.drawImage(c, 0, y);
      rect.set(k, { u0: 0, u1: c.width / W, v0: 1 - (y + c.height) / H, v1: 1 - y / H, aspect: c.width / c.height });
      y += c.height + 4;
    }
    const tex = new THREE.CanvasTexture(atlas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;

    const P = [], UV = [], C = [], r = new THREE.Vector3(), u = new THREE.Vector3();
    for (const s of list) {
      const q = rect.get(s.key), h = Math.min(s.h, s.w / q.aspect), w = h * q.aspect;
      u.copy(s.up).addScaledVector(s.n, -s.up.dot(s.n)).normalize();
      r.crossVectors(u, s.n).normalize();
      const corner = (a, b) => s.at.clone().addScaledVector(r, a * w / 2).addScaledVector(u, b * h / 2);
      const [bl, br, tr, tl] = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)];
      for (const [p, uu, vv] of [[bl, q.u0, q.v0], [br, q.u1, q.v0], [tr, q.u1, q.v1], [bl, q.u0, q.v0], [tr, q.u1, q.v1], [tl, q.u0, q.v1]]) {
        P.push(p.x, p.y, p.z); UV.push(uu, vv); C.push(s.gain, s.gain, s.gain * 1.04);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, vertexColors: true, transparent: true, alphaTest: .35, depthWrite: false }));
    mesh.name = 'McNair signs';
    mesh.userData.casts = false;
    mesh.renderOrder = 2;
    group.add(mesh);
    return mesh;
  }

  return {
    add(text, { at, n, up, h, w = Infinity, gain = 1, font }) { list.push({ text, key: `${font ?? ''}|${text}`, at, n: n.clone().normalize(), up, h, w, gain, font }); },
    finish,
  };
}
