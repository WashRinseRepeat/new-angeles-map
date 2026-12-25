// The parts every building of the colony is made of, and the one material they share. A landmark file in land/ gets a
// kit K and adds shapes to it. The kit merges them into one mesh, so a landmark costs one draw call plus one per near
// layer, instanced set and moving part. Meters, world axes: x east, y up, z south.
//
// Look options of every shape:
//   color  hex, sRGB          win   brightness of a grid of lit windows on the walls, 0 to 2
//   glow   brightness of the shape's own color, 0 to 6     gloss  0 matte dust to 1 polished metal
//   kind   0 plain, 1 load lamp (the shared wave), 2 metal panels with seams, 3 rough soil block

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SUNLIT } from './ground.js';

const V = THREE.Vector3, TAU = Math.PI * 2, UP = new V(0, 1, 0), lerp = THREE.MathUtils.lerp;

export const HUE = {
  iron: 0x5a5c5e, basalt: 0x1d1e21, block: 0x77736b, tie: 0x4a4a32, foil: 0x9a9a96, chalk: 0xe6e2d8,
  amber: 0xffb561, lamp: 0xffa726, white: 0xfff4e0, red: 0xe5342b, dust: 0x8c8880,
};

// The launch track fires every SHOT seconds. shot(t) is the time since the last one.

export const SHOT = 40, shot = t => ((t % SHOT) + SHOT) % SHOT;

// ---------- material ----------

const CELL = 'float cell(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }';

// Gives any lit three.js material the colony's sunlight: the land's and the buildings' shadows. look adds the kit's
// vertex attributes. emit is GLSL that may add to totalEmissiveRadiance, with vWP (world point), vWN (world normal)
// and uTime in reach.

export function lit(mat, light, { look = false, emit = '', head = '', key = '' } = {}) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, light, mat.userData.uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
        ${look ? 'attribute vec4 aLook; varying vec4 vLook;' : ''} varying vec3 vWP, vWN;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        ${look ? 'vLook = aLook;' : ''}
        vec4 wp0 = vec4(position, 1.); vec3 wn0 = normal;
        #ifdef USE_INSTANCING
          wp0 = instanceMatrix * wp0; wn0 = mat3(instanceMatrix) * wn0;
        #endif
        vWP = (modelMatrix * wp0).xyz; vWN = mat3(modelMatrix) * wn0;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        ${look ? 'varying vec4 vLook;' : ''} varying vec3 vWP, vWN; uniform float uTime;
        ${SUNLIT} ${CELL} ${head}`)
      .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color *= sunlit(vWP);'))
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n{ ${emit} }`);
    if (look) s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `
        vec3 own = vColor;
        {
          vec3 wn = normalize(vWN);
          vec2 uv = abs(wn.y) > .7 ? vWP.xz : vec2(abs(wn.x) > abs(wn.z) ? vWP.z : vWP.x, vWP.y);
          float px = max(length(fwidth(uv)), 1e-4), tone = 1.;
          if (vLook.w > 1.5 && vLook.w < 2.5) {
            vec2 g = uv / vec2(6., 3.), f = abs(fract(g) - .5);
            float near = 1. - smoothstep(.12, .5, px);
            tone = mix(1., .86 + .24 * cell(floor(g)), 1. - smoothstep(1.5, 4., px)) * (1. - .45 * near * max(step(.492, f.x), step(.484, f.y)));
          }
          if (vLook.w > 2.5) tone = mix(1., .78 + .4 * cell(floor(uv / vec2(2.4, 1.2))), 1. - smoothstep(.4, 1.6, px));

          // Dust lies on what faces up and gathers at the foot of walls.

          tone *= mix(1., .9 + .2 * cell(floor(vWP.xz / 1.3)), (1. - smoothstep(.3, 1.3, px)) * step(.5, wn.y));
          diffuseColor.rgb *= own * tone;
        }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.95, .28, vLook.z);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = .55 * vLook.z;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (vLook.w > .5 && vLook.w < 1.5) {
          float w = fract(uTime / 75. + vWP.x / 11000.), band = smoothstep(0., .02, w) * (1. - smoothstep(.05, .09, w));
          totalEmissiveRadiance += mix(vec3(1., .39, .02), vec3(1.3, 1.2, 1.), band) * vLook.y * (1. + 1.4 * band);
        } else totalEmissiveRadiance += own * vLook.y;

        // Far off, many small lamps share one pixel, so bright ones dim with distance.

        if (vLook.y > 1.2) totalEmissiveRadiance *= mix(1., .3, smoothstep(3500., 10000., distance(cameraPosition, vWP)));
        if (vLook.x > .001) {
          vec3 wn = normalize(vWN);
          vec2 uv = vec2(abs(wn.x) > abs(wn.z) ? vWP.z : vWP.x, vWP.y) / vec2(5., 4.2), id = floor(uv), f = fract(uv);
          float px = max(length(fwidth(uv)), 1e-4), near = 1. - smoothstep(.35, 1.1, px);
          float pane = step(.2, f.x) * step(f.x, .8) * step(.28, f.y) * step(f.y, .76), on = step(.5, cell(id)) * (.35 + cell(id + 9.));
          float glow = mix(.1, pane * on, near) * vLook.x * step(abs(wn.y), .6);
          totalEmissiveRadiance += mix(vec3(1., .62, .3), vec3(.8, .88, 1.), step(.88, cell(id + 31.))) * glow * 1.6;
        }`);
  };
  mat.customProgramCacheKey = () => `moon ${look} ${key}`;
  return mat;
}

// ---------- the kit ----------

const _c = new THREE.Color(), _q = new THREE.Quaternion();

// ctx: at(x, z) ground height, light, mat (the shared material), lamps, places, holes. center is the landmark's x, z.

export function kit(ctx, { x: cx = 0, z: cz = 0, seed = 1, accent = 0xffffff } = {}) {
  const group = new THREE.Group(), layers = [], { at } = ctx;
  let s = seed * 7919 | 0;
  const rnd = () => { s = s + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const P = (x, h, z) => new V(x, at(x, z) + h, z);

  // A set of shapes that ends up as one geometry.

  function shapes() {
    const parts = [];
    const S = {
      parts,

      // Adds a geometry. o.at moves it. A geometry's own color attribute wins over o.color.

      add(g, o = {}) {
        const { color = HUE.iron, win = 0, glow = 0, gloss = .25, kind = 0, at: p } = o;
        if (g.index) g = g.toNonIndexed();
        if (!g.attributes.normal) g.computeVertexNormals();
        if (p) g.translate(p.x ?? p[0], p.y ?? p[1], p.z ?? p[2]);
        const n = g.attributes.position.count, look = new Float32Array(n * 4);
        for (let i = 0; i < n; i++) look.set([win, glow, gloss, kind], i * 4);
        g.setAttribute('aLook', new THREE.BufferAttribute(look, 4));
        if (!g.attributes.color) {
          _c.set(color);
          const c = new Float32Array(n * 3);
          for (let i = 0; i < n; i++) c.set([_c.r, _c.g, _c.b], i * 3);
          g.setAttribute('color', new THREE.BufferAttribute(c, 3));
        }
        for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color', 'aLook'].includes(k)) g.deleteAttribute(k);
        parts.push(g);
        return S;
      },

      // A box standing on y at x, z. yaw turns it, clockwise from above in radians.

      box(x, y, z, w, h, d, o = {}) { const g = new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0); if (o.yaw) g.rotateY(-o.yaw); return S.add(g, { ...o, at: [x, y, z] }); },

      // A drum standing on y: r0 at the foot, r1 at the top.

      drum(x, y, z, r0, r1, h, o = {}) { return S.add(new THREE.CylinderGeometry(r1, r0, h, o.seg ?? 24, 1, !!o.open).translate(0, h / 2, 0), { ...o, at: [x, y, z] }); },

      // A round bar from a to b.

      bar(a, b, r, o = {}) {
        const d = b.clone().sub(a), g = new THREE.CylinderGeometry(o.r1 ?? r, r, d.length(), o.seg ?? 6, 1, o.open ?? r < 1);
        g.applyQuaternion(_q.setFromUnitVectors(UP, d.normalize()));
        return S.add(g, { ...o, at: a.clone().add(b).multiplyScalar(.5) });
      },

      // A square beam from a to b, w wide and h high.

      beam(a, b, w, h = w, o = {}) {
        const d = b.clone().sub(a), g = new THREE.BoxGeometry(w, h, d.length()), z = d.normalize(), x = new V().crossVectors(Math.abs(z.y) > .98 ? new V(1, 0, 0) : UP, z).normalize();
        g.applyMatrix4(new THREE.Matrix4().makeBasis(x, new V().crossVectors(z, x), z));
        return S.add(g, { ...o, at: a.clone().add(b).multiplyScalar(.5) });
      },

      // A spindle strut: thick in the middle, a pin at both ends. r is the middle's radius, by default 1/60 of its length.

      spindle(a, b, r = 0, o = {}) {
        const d = b.clone().sub(a), L = d.length(), R = r || L / 60, pts = [];
        for (let i = 0; i <= 8; i++) { const u = i / 8; pts.push(new THREE.Vector2(R * lerp(.22, 1, Math.sin(Math.PI * u) ** .8), (u - .5) * L)); }
        const g = new THREE.LatheGeometry(pts, o.seg ?? 10);
        g.applyQuaternion(_q.setFromUnitVectors(UP, d.normalize()));
        return S.add(g, { ...o, at: a.clone().add(b).multiplyScalar(.5) });
      },

      // A sagging cable from a to b in n pieces. sag is its drop as a share of its length.

      sag(a, b, r, sag = .12, n = 8, o = {}) {
        const L = a.distanceTo(b), q = k => a.clone().lerp(b, k).add(new V(0, -L * sag * 4 * k * (1 - k), 0));
        for (let k = 0; k < n; k++) S.bar(q(k / n), q((k + 1) / n), r, { color: HUE.tie, gloss: .1, seg: 4, ...o });
        return q;
      },

      // An anchor block on the ground, its slope toward the point it holds, with its load lamp. size 1 is 18 x 12 x 9 m,
      // .33 is the small one. Returns the cable's socket.

      anchor(x, z, to, size = .33, o = {}) {
        const w = 12 * size, l = 18 * size, h = 9 * size, yaw = Math.atan2(to.x - x, to.z - z), y = at(x, z) - .25 * h;
        const g = new THREE.BoxGeometry(w, h, l), p = g.attributes.position;
        for (let i = 0; i < p.count; i++) if (p.getY(i) > 0 && p.getZ(i) > 0) p.setZ(i, -l * .05);
        g.computeVertexNormals();
        S.add(g.translate(0, h / 2, 0).rotateY(yaw), { color: HUE.basalt, gloss: .3, ...o, at: [x, y, z] });
        const top = new V(x, y + h, z), f = new V(Math.sin(yaw), 0, Math.cos(yaw));
        S.lampBulb(top.clone().addScaledVector(f, -l * .3), Math.max(.5, 1.1 * size));
        return top.addScaledVector(f, l * .06).add(new V(0, -h * .12, 0));
      },

      // A load lamp in its cage. All of them share the wave that runs from east to west.

      lampBulb(p, r = .5) { return S.add(new THREE.OctahedronGeometry(r, 1), { kind: 1, glow: 2.6, at: [p.x, p.y + r, p.z] }); },

      // A straight tie from a down to an anchor block at x, z. r .1, .3 or 1.

      tie(a, x, z, r = .3, size = r > .8 ? 1 : r > .2 ? .55 : .33) { return S.bar(S.anchor(x, z, a, size), a, r, { color: HUE.tie, gloss: .1 }); },

      // A winch drum 6 m across on its stand, with a small lit cabin.

      winch(x, z, yaw = 0, o = {}) {
        const y = at(x, z);
        S.add(new THREE.CylinderGeometry(3, 3, 5, 18).rotateZ(Math.PI / 2).rotateY(-yaw), { color: HUE.iron, gloss: .7, at: [x, y + 4.4, z] });
        for (const k of [-1, 1]) S.box(x + Math.cos(yaw) * 3.1 * k, y - .5, z + Math.sin(yaw) * 3.1 * k, .6, 6, 4, { color: HUE.basalt, yaw, ...o });
        return S.box(x - Math.sin(yaw) * 5.5, y - .3, z + Math.cos(yaw) * 5.5, 3, 3.2, 3, { color: HUE.foil, win: 1.2, yaw });
      },

      // A pressure can: a tube 9 m across from a to b with ring flanges and one band of windows on each side.

      can(a, b, o = {}) {
        const { r = 4.5, color = HUE.foil, ring = HUE.iron, light = 1.4 } = o, d = b.clone().sub(a), L = d.length(), u = d.normalize(), side = new V().crossVectors(UP, u).normalize();
        S.bar(a, b, r, { color, kind: 2, gloss: .35, seg: 18, open: false });
        for (let k = 0, n = Math.max(1, Math.round(L / 6)); k <= n; k++) { const c = a.clone().addScaledVector(u, L * k / n); S.bar(c.clone().addScaledVector(u, -.25), c.clone().addScaledVector(u, .25), r * 1.07, { color: ring, seg: 18, open: false }); }
        if (light) for (let k = 0, n = Math.max(1, Math.round(L / 6)); k < n; k++) for (const w of [-1, 1]) {
          const c = a.clone().addScaledVector(u, L * (k + .5) / n).addScaledVector(side, w * r * .985).add(new V(0, r * .14, 0));
          S.beam(c.clone().addScaledVector(u, -L / n * .33), c.clone().addScaledVector(u, L / n * .33), r * .12, r * .26, { color: HUE.amber, glow: light * (.5 + .7 * rnd()) });
        }
        return S;
      },

      // A bolster hall: a barrel roof 24 m wide under soil, pinched every 6 m, with a lit round end.

      hall(x, z, len = 60, yaw = 0, o = {}) {
        const y = at(x, z), n = Math.round(len / 6), W = 12, H = 10, pos = [], arc = 8;
        const pt = (i, j) => { const u = i / (n * 2), a = Math.PI * j / arc, k = i % 2 ? 1 : .9; return [Math.cos(a) * W * k, Math.sin(a) * H * k - 1.5, (u - .5) * len]; };
        for (let i = 0; i < n * 2; i++) for (let j = 0; j < arc; j++) { const a = pt(i, j), b = pt(i + 1, j), c = pt(i, j + 1), d = pt(i + 1, j + 1); pos.push(...a, ...c, ...b, ...b, ...c, ...d); }
        for (const e of [0, n * 2]) for (let j = 0; j < arc; j++) { const a = pt(e, j), b = pt(e, j + 1), c = [0, -1.5, a[2]]; pos.push(...(e ? [...a, ...b, ...c] : [...b, ...a, ...c])); }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.computeVertexNormals();
        S.add(g.rotateY(-yaw), { color: HUE.block, gloss: 0, kind: 3, ...o, at: [x, y, z] });
        const f = new V(-Math.sin(yaw), 0, Math.cos(yaw)), e = new V(x, y + 3, z).addScaledVector(f, len / 2);
        S.bar(e, e.clone().addScaledVector(f, .5), 2.4, { color: HUE.amber, glow: 1.2 + rnd(), seg: 14, open: false });
        return S.bar(e.clone().addScaledVector(f, -.4), e.clone().addScaledVector(f, 1.6), 3, { color: HUE.basalt, seg: 14, open: true });
      },

      // A row of trestle frames from a to b (points on the ground), h high, with a deck on top. Returns the deck's line.

      trestle(a, b, h = 16, o = {}) {
        const L = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.round(L / 24)), sx = -(b.z - a.z) / L * 4, sz = (b.x - a.x) / L * 4, tops = [];
        for (let i = 0; i <= n; i++) { const x = lerp(a.x, b.x, i / n), z = lerp(a.z, b.z, i / n), t = P(x, h, z); tops.push(t); for (const k of [-1, 1]) S.bar(P(x + sx * k, -2, z + sz * k), t.clone().add(new V(sx * k * .3, -.6, sz * k * .3)), .45, { seg: 5, ...o }); }
        for (let i = 0; i < n; i++) S.beam(tops[i], tops[i + 1], o.w ?? 3.4, o.t ?? 1.1, { ...o });
        return tops;
      },

      // One chalk white radiator fin, 20 x 4 m, in an east-west plane.

      fin(x, y, z, w = 20, h = 4) { return S.box(x, y, z, w, h, .3, { color: HUE.chalk, gloss: .1 }); },
      geometry: () => { const g = mergeGeometries(parts); parts.length = 0; return g; },
    };
    return S;
  }
  const K = Object.assign(shapes(), {
    THREE, V, TAU, HUE, P, at, rnd, lerp, group, light: ctx.light, mat: ctx.mat, center: [cx, cz], accent, shot, SHOT,
    ring(n, f, from = 0) { for (let i = 0; i < n; i++) f(from + i / n * TAU, i); },

    // Registers the landmark: its label's point, its card and the view it opens with (dist, az and pol in degrees).

    place(p) { ctx.places.push({ pri: 1, ...p }); },

    // A pool of light on the ground: radius r, strength k, color as three shares.

    pool(x, z, r, k = 1, rgb = [1, .72, .42]) { ctx.lamps.push({ x, z, r, k, rgb }); },

    // Leaves a hole in the ground: round with radius rx, or a rectangle of half sizes rx, rz. The kit adds no walls.

    hole(x, z, rx, rz = 0) { ctx.holes.push([x, z, rx, rz]); },

    // Shapes that show only within dist meters of the landmark. Returns a second set of shapes.

    near(dist) { const n = shapes(); layers.push({ shapes: n, dist }); return n; },

    // One moving part: fill(shapes) builds it round its own origin. It casts no shadow on the map.

    part(fill) { const n = shapes(); fill(n); const m = new THREE.Mesh(n.geometry(), ctx.mat); m.userData.noShadow = true; group.add(m); return m; },

    // The same shape many times. fill builds one, places is a list of Matrix4. moving leaves it out of the shadows.

    copies(fill, places, { moving = false, dist = 0 } = {}) {
      const n = shapes(); fill(n);
      const m = new THREE.InstancedMesh(n.geometry(), ctx.mat, places.length);
      places.forEach((p, i) => m.setMatrixAt(i, p));
      m.computeBoundingSphere();
      if (moving) { m.userData.noShadow = true; m.frustumCulled = false; }
      if (dist) layers.push({ mesh: m, dist });
      group.add(m);
      return m;
    },

    // A material of the landmark's own that takes the same sunlight (see lit above).

    lit: (mat, o) => lit(mat, ctx.light, o),

    // Merges everything. Called once by colony.js.

    finish() {
      if (K.parts.length) group.add(new THREE.Mesh(K.geometry(), ctx.mat));
      for (const l of layers) if (l.shapes?.parts.length) { l.mesh = new THREE.Mesh(l.shapes.geometry(), ctx.mat); group.add(l.mesh); }
      return { group, center: new V(cx, at(cx, cz), cz), layers: layers.filter(l => l.mesh) };
    },
  });
  return K;
}
