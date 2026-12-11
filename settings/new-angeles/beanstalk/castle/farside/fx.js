// Glow points for Farside: beacons, lane lights, drive glow, RCS and airlock puffs, welding flashes, the launched pod
// and its stream, all in one draw call. Each point has a size in meters and a floor in pixels, so it reads as a lamp
// up close and as a fixed point of light far off. Colors are linear and may pass 1, so bright points bloom.
// Additive, no depth write.
//
//   points(THREE, n) -> { points, set(i, p, r, g, b, size, px), off(i), flush() }

export function points(THREE, n) {
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), size = new Float32Array(n), px = new Float32Array(n);
  const g = new THREE.BufferGeometry();
  const attr = (name, a, k) => g.setAttribute(name, new THREE.BufferAttribute(a, k).setUsage(THREE.DynamicDrawUsage));
  attr('position', pos, 3); attr('aCol', col, 3); attr('aSize', size, 1); attr('aPx', px, 1);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);

  const mat = new THREE.ShaderMaterial({
    uniforms: { uH: { value: 400 } },
    vertexShader: /* glsl */`
      attribute vec3 aCol;
      attribute float aSize, aPx;
      uniform float uH;
      varying vec3 vCol;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.);
        gl_Position = projectionMatrix * mv;
        float s = aSize * projectionMatrix[1][1] * uH / max(-mv.z, 1e-3);

        // Below its pixel floor a point keeps the floor and dims with its share of it, so far lamps fade instead
        // of growing.

        vCol = aCol * (aPx > 0. ? mix(.5, 1., clamp(s / max(aPx, 1e-3), 0., 1.)) : 1.);
        gl_PointSize = aSize + aPx > 0. ? min(max(s, aPx), 160.) : 0.;
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vCol;
      void main() {
        vec2 q = gl_PointCoord * 2. - 1.;
        float d = dot(q, q);
        if (d > 1.) discard;
        gl_FragColor = vec4(vCol * max(exp(-d * 4.) - .018, 0.), 1.);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const pts = new THREE.Points(g, mat);
  pts.name = 'farside lights';
  pts.frustumCulled = false;
  pts.userData.casts = false;
  pts.userData.moves = true;
  pts.renderOrder = 5;
  const v2 = new THREE.Vector2();
  pts.onBeforeRender = renderer => { mat.uniforms.uH.value = renderer.getDrawingBufferSize(v2).y / 2; };

  return {
    points: pts,
    set(i, p, r, gg, b, s, pix = 0) {
      pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z;
      col[i * 3] = r; col[i * 3 + 1] = gg; col[i * 3 + 2] = b;
      size[i] = s; px[i] = pix;
    },
    off(i) { size[i] = 0; px[i] = 0; },
    flush() { for (const k of ['position', 'aCol', 'aSize', 'aPx']) g.attributes[k].needsUpdate = true; },
  };
}
