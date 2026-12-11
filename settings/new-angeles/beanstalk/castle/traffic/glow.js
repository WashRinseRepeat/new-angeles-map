// Glow points for the traffic district: pad lamps, escape-pod lamps, beacons, nav lights, drive glow, RCS and
// airlock puffs, welding flashes and the core's lamps, all in one draw call. Each point has a size in meters and a
// floor in pixels, so it reads as a lamp up close and as a fixed point of light far off. Below its floor a point
// dims toward its far share: 1 keeps a nav light bright at any range, a small share lets a row of pod lamps fade
// into one faint line. Colors are linear and may run past 1, so bright points bloom. Additive, depth-tested, no
// depth write, so the rock hides what lies behind it.
//
//   glow(THREE, n) -> { points, slot(k), set(i, p, r, g, b, size, px, far), color(i, r, g, b), move(i, p), off(i), flush() }

export function glow(THREE, n) {
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), shape = new Float32Array(n * 3);
  const g = new THREE.BufferGeometry();
  const attr = (name, a, k) => g.setAttribute(name, new THREE.BufferAttribute(a, k).setUsage(THREE.DynamicDrawUsage));
  attr('position', pos, 3); attr('aCol', col, 3); attr('aShape', shape, 3);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);

  const mat = new THREE.ShaderMaterial({
    uniforms: { uH: { value: 400 } },
    vertexShader: /* glsl */`
      attribute vec3 aCol, aShape;
      uniform float uH;
      varying vec3 vCol;
      void main() {
        vCol = vec3(0.);
        gl_PointSize = 0.;

        // A point that is off goes outside the clip volume, since drivers draw a size-0 point as one pixel.

        if (aShape.x + aShape.y <= 0.) { gl_Position = vec4(0., 0., 2., 1.); return; }
        vec4 mv = modelViewMatrix * vec4(position, 1.);
        gl_Position = projectionMatrix * mv;
        float s = aShape.x * projectionMatrix[1][1] * uH / max(-mv.z, 1e-3), floorPx = aShape.y;
        vCol = aCol * (floorPx > 0. ? mix(aShape.z, 1., clamp(s / max(floorPx, 1e-3), 0., 1.)) : 1.);
        gl_PointSize = min(max(s, floorPx), 160.);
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
  const points = new THREE.Points(g, mat);
  points.name = 'traffic glow';
  points.frustumCulled = false;
  points.userData.casts = false;
  points.renderOrder = 5;
  const v2 = new THREE.Vector2();
  points.onBeforeRender = renderer => { mat.uniforms.uH.value = renderer.getDrawingBufferSize(v2).y / 2; };

  let next = 0;
  return {
    points,

    // Hands out k consecutive points and returns the first index.

    slot(k = 1) {
      const i = next;
      next += k;
      if (next > n) throw new Error(`traffic glow: ${next} points, room for ${n}`);
      return i;
    },
    set(i, p, r, gg, b, size, px = 0, far = .55) {
      pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z;
      col[i * 3] = r; col[i * 3 + 1] = gg; col[i * 3 + 2] = b;
      shape[i * 3] = size; shape[i * 3 + 1] = px; shape[i * 3 + 2] = far;
    },
    color(i, r, gg, b) { col[i * 3] = r; col[i * 3 + 1] = gg; col[i * 3 + 2] = b; },
    move(i, p) { pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z; },
    size(i, s) { shape[i * 3] = s; },
    off(i) { shape[i * 3] = 0; shape[i * 3 + 1] = 0; col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = 0; },
    flush() { g.attributes.position.needsUpdate = g.attributes.aCol.needsUpdate = g.attributes.aShape.needsUpdate = true; },
  };
}
