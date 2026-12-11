// Port McNair's blast shell: ribbed white slabs bent round one axis, each a sector of a thick cylinder, with edge
// beams and ribs on the outside and a thick lip at the free end. The shape follows the sourcebook art; sizes are
// INVENTED.
//
// Site frame (see mcnair.js): x across the shell, y off the rock, z along the arc's plane. A point at angle a on the
// section circle sits at z = cz + r cos a, y = cy + r sin a. Each slab runs from its root (in the rock) to its tip.
//
// Floodlight is baked into vertex colors: the material shows them as emissive light on the shell's plates, so the
// shell reads white on Farside, where the sun never reaches. A slab hides a lamp from the points behind it. Each
// face takes a floor of light (outer for the convex face, inner for the rest), and the sum eases into cap, so plates
// under many lamps keep their shading.
//
//   shell(THREE, parts, { slabs, cz, cy, lights, tint, band, outer, inner, cap, idle }) -> Promise of { geometry, material(patch) }
//   slabs: [{ r, root, tip, x0, x1, th }] (radians), lights: [{ p: Vector3, power, range }], band: the tint of the
//   lip's outer face, a copper band

export async function shell(THREE, parts, { slabs, cz, cy, lights, tint = [.82, .9, 1], band = [.72, .5, .38], outer = 0, inner = 0, cap = 1.3, idle = async () => {} }) {
  const P = [], N = [], UV = [], C = [];
  const _l = new THREE.Vector3();

  // Whether slab s blocks the segment from p to q: where the segment crosses the slab's mid radius, inside its
  // angle and width. The ends of the segment are left out, so a point does not shade itself.

  const blocks = (s, p, q) => {
    const py = p.y - cy, pz = p.z - cz, dy = q.y - p.y, dz = q.z - p.z;
    const A = dy * dy + dz * dz, B = 2 * (py * dy + pz * dz), Cc = py * py + pz * pz - s.r * s.r, disc = B * B - 4 * A * Cc;
    if (A < 1e-9 || disc < 0) return false;
    for (const sg of [-1, 1]) {
      const u = (-B + sg * Math.sqrt(disc)) / (2 * A);
      if (u < .002 || u > .998) continue;
      const x = p.x + (q.x - p.x) * u, a = Math.atan2(py + dy * u, pz + dz * u);
      if (x >= s.x0 - 1 && x <= s.x1 + 1 && a >= Math.min(s.root, s.tip) - .02 && a <= Math.max(s.root, s.tip) + .02) return true;
    }
    return false;
  };

  // Light at a point with normal n: each lamp adds power · cos / (1 + (d / range)²), unless a slab is in the way.

  const flood = (p, n, floor) => {
    let k = floor;
    for (const L of lights) {
      _l.copy(L.p).sub(p);
      const d = _l.length(), c = _l.dot(n) / Math.max(d, 1e-3);
      if (c <= 0) continue;
      const v = L.power * c / (1 + (d / L.range) ** 2);
      if (v < .004 || slabs.some(s => blocks(s, p, L.p))) continue;
      k += v;
    }
    return cap * Math.tanh(k / cap);
  };
  let col = tint;
  const vert = ([p, n, u, v, k]) => {
    P.push(p.x, p.y, p.z); N.push(n.x, n.y, n.z); UV.push(u, v);
    C.push(col[0] * k, col[1] * k, col[2] * k);
  };

  // A grid of quads from f(i/I, j/J) -> [point, normal, u, v], wound to face the normal. Light is worked out once
  // per grid point.

  function grid(I, J, f, floor = inner) {
    const pts = [];
    for (let j = 0; j <= J; j++) for (let i = 0; i <= I; i++) {
      const q = f(i / I, j / J);
      q.push(flood(q[0].clone().addScaledVector(q[1], .5), q[1], floor));
      pts.push(q);
    }
    const at = (i, j) => pts[j * (I + 1) + i];
    for (let j = 0; j < J; j++) for (let i = 0; i < I; i++) {
      const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1);
      const e1 = b[0].clone().sub(a[0]), e2 = d[0].clone().sub(a[0]), flip = e1.cross(e2).dot(a[1]) < 0;
      for (const q of flip ? [a, c, b, a, d, c] : [a, b, c, a, c, d]) vert(q);
    }
  }

  const ring = (r, a, x) => new THREE.Vector3(x, cy + r * Math.sin(a), cz + r * Math.cos(a));
  const radial = a => new THREE.Vector3(0, Math.sin(a), Math.cos(a));

  // A bent box from angle a0 to a1, radius r0 to r1, x0 to x1, with its end caps.

  function bent(a0, a1, r0, r1, x0, x1, c = tint, [fo, fi] = [outer, inner]) {
    const I = Math.max(2, Math.ceil(Math.abs(a1 - a0) * r1 / 9)), J = Math.max(1, Math.ceil((x1 - x0) / 12)), K = Math.max(1, Math.ceil((r1 - r0) / 12));
    const rm = (r0 + r1) / 2, arc = s => a0 + (a1 - a0) * s;
    col = c;
    grid(I, J, (s, t) => { const a = arc(s), x = x0 + (x1 - x0) * t; return [ring(r1, a, x), radial(a), a * rm, x]; }, fo);
    col = tint;
    grid(I, J, (s, t) => { const a = arc(s), x = x0 + (x1 - x0) * t; return [ring(r0, a, x), radial(a).negate(), a * rm, x]; }, fi);
    for (const [x, nx] of [[x0, -1], [x1, 1]]) grid(I, K, (s, t) => { const a = arc(s), r = r0 + (r1 - r0) * t; return [ring(r, a, x), new THREE.Vector3(nx, 0, 0), a * rm, r]; }, fi);
    for (const [a, sg] of [[a0, -1], [a1, 1]]) {
      const tn = new THREE.Vector3(0, Math.cos(a), -Math.sin(a)).multiplyScalar(sg * Math.sign(a1 - a0));
      grid(J, K, (s, t) => { const x = x0 + (x1 - x0) * s, r = r0 + (r1 - r0) * t; return [ring(r, a, x), tn, x, r]; }, fi);
    }
  }

  for (const s of slabs) {
    await idle();
    const { r, root, tip, x0, x1, th = 14 } = s, r0 = r - th / 2, r1 = r + th / 2, w = x1 - x0, dir = Math.sign(tip - root);
    bent(root, tip, r0, r1, x0, x1);

    // Edge beams along both long edges on the outside, and a lip that swells both ways at the tip.

    const beam = Math.min(9, w * .07), lip = 16 / r * dir, out = [outer, outer];
    bent(root, tip, r1 - .5, r1 + 5, x0 - .6, x0 + beam, tint, out);
    bent(root, tip, r1 - .5, r1 + 5, x1 - beam, x1 + .6, tint, out);
    bent(tip - lip, tip + lip * .15, r0 - 9, r1 + 11, x0 - 1, x1 + 1, band, [outer, (outer + inner) / 2]);

    // Low ribs across the outside every 44 m of arc, between the edge beams.

    const n = Math.floor(Math.abs(tip - root) * r / 44);
    for (let i = 1; i < n; i++) {
      const a = root + (tip - root) * i / n, da = 2.2 / r;
      bent(a - da, a + da, r1 - .5, r1 + 2.5, x0 + beam - .2, x1 - beam + .2, tint, out);
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.computeBoundingSphere();

  // Pale blast plates, lit by the sun where it reaches and by the baked floodlight everywhere. The plates run 25 to
  // 50 m along the arc in rows 12.5 m wide, with faint joints and a few rust streaks along the arc, as the art draws
  // them. One tile covers 200 m of arc and 100 m across.

  const plates = r => parts.canvasTex(512, 256, g => {
    g.fillStyle = '#eceef0'; g.fillRect(0, 0, 512, 256);
    for (let y = 0; y < 256; y += 32) {
      for (let x = -(r() * 60 | 0); x < 512;) {
        const w = 64 + r() * 64 | 0, v = 226 + r() * 26 | 0;
        g.fillStyle = `rgb(${v},${v + 1},${v + 3})`; g.fillRect(x, y, w, 32);
        g.fillStyle = 'rgba(90,96,104,.35)'; g.fillRect(x, y, 1, 32);
        x += w;
      }
      g.fillStyle = 'rgba(90,96,104,.4)'; g.fillRect(0, y, 512, 1);
    }
    for (let i = 0; i < 40; i++) {
      g.fillStyle = `rgba(${150 + r() * 40 | 0},${80 + r() * 30 | 0},${40 + r() * 20 | 0},${.12 + r() * .22})`;
      g.fillRect(r() * 512, r() * 256, 12 + r() * 50, 1 + r() * 1.5);
    }
  }, [1 / 200, 1 / 100]);

  const material = patch => {
    const tex = plates(parts.stream(0x5ca1ed));
    const m = new THREE.MeshStandardMaterial({ color: 0xd4d6d8, map: tex, roughness: .62, metalness: .12, vertexColors: true, emissive: 0xffffff, emissiveMap: tex });
    m.onBeforeCompile = sh => {
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <color_fragment>', '')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance *= vColor.rgb;');
    };
    m.customProgramCacheKey = () => 'mcnairShell';
    return patch(m);
  };
  return { geometry: g, material };
}
