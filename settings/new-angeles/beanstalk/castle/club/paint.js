// A painter for the Castle Club: many parts in one mesh under one material. Each part carries its own plate color,
// glow and effect, so a whole wheel turns as one draw call.
//
//   painter(THREE, tri)   collects geometry. A style is { c: plate color, g: glow, w: window weight, mode, phase }.
//     Plain styles (no windows) draw their plates PLATE times larger, so big hulls read as panels, not bricks.
//     uv: 'plain' gives a windowed style UVs in meters on every face, for lit roofs.
//     add(geometry, style), box, rbox, cyl, ball, rod, beads, lathe (a profile turned round the y axis)
//     push(matrix) / pop()  moves what follows into another frame
//     mesh(material)        one merged Mesh
//   paintMaterial(THREE, { map, win, uniforms })   plates, lit windows from a window texture where w > 0, and glow.
//     mode 0 steady glow, 1 chase lamps along phase (turns round the axis), 2 Cloudtop's scene color times g.r,
//     3 a blinking beacon, 4 a steady lamp that brightens as the chase passes its phase.
//     uniforms.uClubFar (0 near, 1 far) fades the chase lamps to a steady glow, so they do not sparkle far off.

import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const TAU = Math.PI * 2, ZERO = [0, 0, 0], WHITE = [1, 1, 1], PLATE = .27;

export function painter(THREE, tri) {
  const list = [], stack = [];
  let frame = null;

  function add(g, s = {}) {
    g = g.index ? g.toNonIndexed() : g;
    const ph = g.attributes.ph;
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    const n = g.attributes.position.count, c = new Float32Array(n * 3), gl = new Float32Array(n * 3), fx = new Float32Array(n * 3);
    const col = s.c ?? WHITE, glow = s.g ?? ZERO;
    for (let i = 0; i < n; i++) {
      c.set(col, i * 3); gl.set(glow, i * 3);
      fx[i * 3] = s.w ?? 0; fx[i * 3 + 1] = s.mode ?? 0; fx[i * 3 + 2] = ph && s.mode === 1 ? ph.getX(i) : s.phase ?? 0;
    }
    if (!s.w && g.attributes.uv) { const uv = g.attributes.uv.array; for (let i = 0; i < uv.length; i++) uv[i] *= PLATE; }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    g.setAttribute('glow', new THREE.BufferAttribute(gl, 3));
    g.setAttribute('fx', new THREE.BufferAttribute(fx, 3));
    if (frame) g.applyMatrix4(frame);
    list.push(g);
    return g;
  }

  // A profile of [r, y] points turned round the y axis from a0 to a1. Points run counter-clockwise (r right, y up),
  // so each segment's normal points out. styles gives one style per segment, or one for all; null leaves a segment
  // out. A closed profile joins its last point to its first. ends closes a part turn with the profile's fan.
  // UVs run in meters: round the axis at the segment's mean radius, and along the profile.

  function lathe(pts, styles, { a0 = 0, a1 = TAU, closed = true, ends = null, seg } = {}) {
    const rmax = Math.max(...pts.map(p => p[0]));
    seg ??= Math.max(8, Math.ceil((a1 - a0) * rmax / 10));
    const n = closed ? pts.length : pts.length - 1;
    for (let k = 0; k < n; k++) {
      const s = Array.isArray(styles) ? styles[k] : styles;
      if (!s) continue;
      const [r0, y0] = pts[k], [r1, y1] = pts[(k + 1) % pts.length], dr = r1 - r0, dy = y1 - y0, l = Math.hypot(dr, dy);
      if (l < 1e-6) continue;
      const nr = dy / l, ny = -dr / l, rm = (r0 + r1) / 2, flat = Math.abs(ny) > .7;
      const P = [], N = [], U = [], A = [];
      const v = (r, y, a) => {
        P.push(r * Math.cos(a), y, r * Math.sin(a)); N.push(nr * Math.cos(a), ny, nr * Math.sin(a));
        U.push(a * rm, flat ? r : y); A.push(a / TAU);
      };
      for (let i = 0; i < seg; i++) {
        const a = a0 + (a1 - a0) * i / seg, b = a0 + (a1 - a0) * (i + 1) / seg;
        if (r0 > 1e-6) { v(r0, y0, a); v(r1, y1, b); v(r0, y0, b); }
        if (r1 > 1e-6) { v(r0, y0, a); v(r1, y1, a); v(r1, y1, b); }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
      g.setAttribute('ph', new THREE.Float32BufferAttribute(A, 1));
      add(g, s);
    }
    if (ends && a1 - a0 < TAU - 1e-6) for (const [a, flip] of [[a0, false], [a1, true]]) {
      const P = [], N = [], U = [], nx = Math.sin(a) * (flip ? -1 : 1), nz = -Math.cos(a) * (flip ? -1 : 1);
      for (let k = 1; k < pts.length - 1; k++) for (const j of flip ? [0, k, k + 1] : [0, k + 1, k]) {
        const [r, y] = pts[j];
        P.push(r * Math.cos(a), y, r * Math.sin(a)); N.push(nx, 0, nz); U.push(r, y);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
      add(g, ends);
    }
  }

  // A ring of rectangular section, r0 to r1 and y0 to y1. faces: { out, inn, top, bot } override the style.

  const ring = (r0, r1, y0, y1, s, { a0, a1, out = s, inn = s, top = s, bot = s, ends = s } = {}) =>
    lathe([[r0, y0], [r1, y0], [r1, y1], [r0, y1]], [bot, out, top, r0 > 0 ? inn : null], { a0, a1, ends });

  const uvKey = s => s.uv ?? (s.w ? 'hull' : 'plain');
  const box = (w, h, d, x, y, z, s, ry = 0) => add(tri(new THREE.BoxGeometry(w, h, d).rotateY(ry).translate(x, y, z), uvKey(s)), s);

  // A box on the ray at angle a, from r0 to r1 and y0 to y1, w wide.

  const rbox = (a, r0, r1, y0, y1, w, s) => {
    const r = (r0 + r1) / 2;
    return add(tri(new THREE.BoxGeometry(r1 - r0, y1 - y0, w).rotateY(-a).translate(r * Math.cos(a), (y0 + y1) / 2, r * Math.sin(a)), uvKey(s)), s);
  };
  const cyl = (r0, r1, y0, y1, s, x = 0, z = 0, seg) =>
    add(tri(new THREE.CylinderGeometry(r1, r0, y1 - y0, seg ?? Math.max(12, Math.ceil(Math.max(r0, r1) / 2))).translate(x, (y0 + y1) / 2, z), uvKey(s)), s);
  const ball = (r, x, y, z, s, sy = 1, seg = 20) => add(tri(new THREE.SphereGeometry(r, seg, seg / 2).scale(1, sy, 1).translate(x, y, z), uvKey(s)), s);
  const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
  const rod = (p, q, r, s, seg = 6) => {
    _a.set(...p); _b.set(...q).sub(_a);
    const len = _b.length();
    const g = new THREE.CylinderGeometry(r, r, len, seg).applyQuaternion(_q.setFromUnitVectors(UP, _b.normalize()));
    return add(g.translate(p[0] + _b.x * len / 2, p[1] + _b.y * len / 2, p[2] + _b.z * len / 2), s);
  };
  const beads = (p, q, step, size, s) => {
    const n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) / step));
    for (let i = 0; i <= n; i++) box(size, size, size, ...p.map((v, k) => v + (q[k] - v) * i / n), { ...s, phase: (s.phase ?? 0) + i / (n + 1) });
  };

  return {
    THREE, add, lathe, ring, box, rbox, cyl, ball, rod, beads,
    push(m) { stack.push(frame); frame = frame ? frame.clone().multiply(m) : m.clone(); },
    pop() { frame = stack.pop(); },
    get count() { return list.length; },
    geometry: () => mergeGeometries(list),
    mesh(material) { return new THREE.Mesh(mergeGeometries(list), material); },
  };
}

// Vertex-colored rooms and decks, shown only where the club is cut open.

export function rooms(THREE) {
  const list = [];
  const add = (g, c, k = 1) => {
    g = g.index ? g.toNonIndexed() : g;
    for (const a of Object.keys(g.attributes)) if (a !== 'position') g.deleteAttribute(a);
    const n = g.attributes.position.count, col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { col[i * 3] = c[0] * k; col[i * 3 + 1] = c[1] * k; col[i * 3 + 2] = c[2] * k; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    list.push(g);
  };
  return {
    THREE, add,
    box: (w, h, d, x, y, z, c, k, ry = 0) => add(new THREE.BoxGeometry(w, h, d).rotateY(ry).translate(x, y, z), c, k),
    rbox: (a, r0, r1, y0, y1, w, c, k) => add(new THREE.BoxGeometry(r1 - r0, y1 - y0, w).rotateY(-a).translate((r0 + r1) / 2 * Math.cos(a), (y0 + y1) / 2, (r0 + r1) / 2 * Math.sin(a)), c, k),

    // A thin shell at radius r, such as a spin deck's floor, from a0 to a1.

    shell: (r, y0, y1, c, k, a0 = 0, a1 = TAU) => add(new THREE.CylinderGeometry(r, r, y1 - y0, Math.max(12, Math.ceil((a1 - a0) * r / 8)), 1, true, Math.PI / 2 - a1, a1 - a0).translate(0, (y0 + y1) / 2, 0), c, k),

    // A deck floor r0 to r1 thick: two shells, so a cut shows a solid band.

    band(r0, r1, y0, y1, c, k, a0, a1) { this.shell(r0, y0, y1, c, k, a0, a1); this.shell(r1, y0, y1, c, k, a0, a1); },
    disc: (r0, r1, y, c, k) => add(new THREE.RingGeometry(r0, r1, 48).rotateX(-Math.PI / 2).translate(0, y, 0), c, k),
    slab: (r, y0, y1, c, k, x = 0, z = 0) => add(new THREE.CylinderGeometry(r, r, y1 - y0, Math.max(10, Math.ceil(r / 1.5))).translate(x, (y0 + y1) / 2, z), c, k),
    mesh(material) { const m = new THREE.Mesh(mergeGeometries(list), material); m.visible = false; m.userData.casts = false; return m; },
  };
}

export function paintMaterial(THREE, { map, win, uniforms }) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, map, emissive: 0xffffff, emissiveMap: win, roughness: .55, metalness: .25 });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 glow;\nattribute vec3 fx;\nvarying vec3 vGlow;\nvarying vec3 vFx;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = glow; vFx = fx;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uClubT;\nuniform float uClubFar;\nuniform vec3 uCloud;\nvarying vec3 vGlow;\nvarying vec3 vFx;')

      // Plates at reduced contrast: seams stay as fine lines on a bright hull.

      .replace('#include <map_fragment>', 'diffuseColor.rgb *= mix(vec3(.6), texture2D(map, vMapUv).rgb, .45);')
      .replace('#include <emissivemap_fragment>', /* glsl */`#include <emissivemap_fragment>
      {
        float k = 1.;
        vec3 g = vGlow;
        if (vFx.y > 3.5) k = .3 + 1.7 * smoothstep(.55, 1., fract(vFx.z * 3. + uClubT * .12));
        else if (vFx.y > 2.5) k = step(.3, sin(uClubT * 2.2));
        else if (vFx.y > 1.5) g = uCloud * vGlow.r;
        else if (vFx.y > .5) k = mix(step(fract(vFx.z * 96.), .45) * (.35 + 1.65 * smoothstep(.55, 1., fract(vFx.z * 3. + uClubT * .12))), .4, uClubFar);
        totalEmissiveRadiance = totalEmissiveRadiance * vFx.x + g * k;
      }`);
  };
  m.customProgramCacheKey = () => 'club-paint-2';
  return m;
}
