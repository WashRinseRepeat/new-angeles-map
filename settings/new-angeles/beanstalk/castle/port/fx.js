// Light effects for the shuttle port, each one draw call:
//   lights(THREE, n)          points that keep a world size up close and a pixel floor far off: nav lights,
//                             beacons, memorial lamps, welding sparks and puffs
//   plume(THREE)              a fusion plume, a glowing cone along -z from the nozzle, scaled per frame
//   signs(THREE, list)        sign text from one canvas atlas, merged into one mesh
// All shapes and looks are invented.

// ---------- points ----------

const POINT_VS = /* glsl */`
attribute vec3 color;
attribute vec2 size;
uniform float uScale;
varying vec3 vColor;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.);
  gl_Position = projectionMatrix * mv;
  float px = size.x * uScale / max(-mv.z, 1.);
  gl_PointSize = clamp(max(px, size.y), 0., 128.);
  vColor = color;
}`;

const POINT_FS = /* glsl */`
varying vec3 vColor;
void main() {
  float d = length(gl_PointCoord - .5) * 2.;
  float a = max(0., 1. - d * d);
  gl_FragColor = vec4(vColor * a * a, 1.);
}`;

// n points. set(i, x, y, z, r, g, b, world, px) writes one; a point with zero color draws nothing visible.
// Call done() once per frame after the writes.

export function lights(THREE, n) {
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), size = new Float32Array(n * 2);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('size', new THREE.BufferAttribute(size, 2).setUsage(THREE.DynamicDrawUsage));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uScale: { value: 400 } }, vertexShader: POINT_VS, fragmentShader: POINT_FS,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const pts = new THREE.Points(g, mat), v = new THREE.Vector2();
  pts.frustumCulled = false;
  pts.renderOrder = 5;
  pts.userData.moves = true;
  pts.userData.casts = false;

  // Pixels per meter at one meter: the projection's focal length in drawing-buffer pixels.

  pts.onBeforeRender = (renderer, scene, camera) => {
    renderer.getDrawingBufferSize(v);
    mat.uniforms.uScale.value = camera.projectionMatrix.elements[5] * v.y / 2;
  };
  return {
    points: pts, n,
    set(i, x, y, z, r, gg, b, world = 2, px = 2) {
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
      col[i * 3] = r; col[i * 3 + 1] = gg; col[i * 3 + 2] = b;
      size[i * 2] = world; size[i * 2 + 1] = px;
    },
    off(i) { col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = 0; size[i * 2] = size[i * 2 + 1] = 0; },
    done() { for (const k of ['position', 'color', 'size']) g.attributes[k].needsUpdate = true; },
  };
}

// ---------- plume ----------

const PLUME_VS = /* glsl */`
varying float vL;
varying vec3 vN, vV;
void main() {
  vL = -position.z;
  vec4 mv = modelViewMatrix * vec4(position, 1.);
  vN = normalize(normalMatrix * normal);
  vV = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`;

const PLUME_FS = /* glsl */`
uniform float uK;
varying float vL;
varying vec3 vN, vV;
void main() {
  float core = pow(abs(dot(normalize(vN), normalize(vV))), 1.6);
  float fall = exp(-vL * 3.2) * smoothstep(0., .015, vL);
  vec3 c = mix(vec3(.55, .75, 1.), vec3(1.), exp(-vL * 9.));
  gl_FragColor = vec4(c * core * fall * uK, 1.);
}`;

// A cone one unit long along -z, narrow at the nozzle. Scale x and y by the plume's radius and z by its length;
// k is its brightness (0 hides it).

export function plume(THREE) {
  const geo = new THREE.CylinderGeometry(.3, 1, 1, 16, 8, true).translate(0, -.5, 0).rotateX(Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uK: { value: 0 } }, vertexShader: PLUME_VS, fragmentShader: PLUME_FS,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.renderOrder = 4;
  mesh.userData.moves = true;
  mesh.userData.casts = false;
  return { mesh, set(k) { mat.uniforms.uK.value = k; mesh.visible = k > .002; } };
}

// ---------- signs ----------

// list: [{ text, height, color: [r, g, b], at: Vector3, right: Vector3, up: Vector3 }] in one parent's space. Each
// sign is a plane height tall, its text centered on at, reading along right with its top toward up. The plane faces
// right × up. Letters glow, so signs read at night.

export function signs(THREE, list, { font = '700 96px "DIN Condensed", "Arial Narrow", Arial, sans-serif' } = {}) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), row = 128, pad = 24;
  c.width = 2048;
  g.font = font;
  const widths = list.map(s => Math.ceil(g.measureText(s.text).width) + pad * 2);
  let x = 0, y = 0;
  const rects = list.map((s, i) => {
    if (x + widths[i] > c.width) { x = 0; y += row; }
    const r = [x, y, widths[i], row];
    x += widths[i];
    return r;
  });
  c.height = y + row;
  g.font = font; g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  list.forEach((s, i) => g.fillText(s.text, rects[i][0] + rects[i][2] / 2, rects[i][1] + row / 2 + 4));
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;

  const P = [], UV = [], C = [], N = [], a = new THREE.Vector3(), n = new THREE.Vector3();
  list.forEach((s, i) => {
    const [rx, ry, rw, rh] = rects[i], w = s.height * rw / rh, h = s.height;
    const u0 = rx / c.width, u1 = (rx + rw) / c.width, v1 = 1 - ry / c.height, v0 = 1 - (ry + rh) / c.height;
    n.crossVectors(s.right, s.up).normalize();
    const corner = (sx, sy) => a.copy(s.at).addScaledVector(s.right, sx * w / 2).addScaledVector(s.up, sy * h / 2).toArray();
    const quad = [[-1, -1, u0, v0], [1, -1, u1, v0], [1, 1, u1, v1], [-1, -1, u0, v0], [1, 1, u1, v1], [-1, 1, u0, v1]];
    for (const [sx, sy, u, v] of quad) { P.push(...corner(sx, sy)); UV.push(u, v); C.push(...s.color); N.push(n.x, n.y, n.z); }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, vertexColors: true, alphaTest: .45, transparent: false }));
  mesh.userData.casts = false;
  return mesh;
}
