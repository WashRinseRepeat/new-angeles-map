// The scene's depth buffer. By default it is 24-bit, and the near plane moves out each frame to keep its steps fine
// (render.js, NEAR). In a view with something close to the camera the near plane cannot move, so at 1 km the steps
// reach several centimetres and surfaces that lie close together flicker.
//
// A pack with look.depth: 'float' draws the scene with a reversed 32-bit float depth instead: 1 at the near plane and
// 0 at the far one. A float is finest near 0, which cancels the loss with distance, so the steps stay under a
// millimetre for kilometres whatever the near plane. The near plane then stays put, and no frame walks the scene for it.
//
// It needs EXT_clip_control. A browser without it keeps the 24-bit depth. three r160 knows nothing of this, so
// between begin() and end() the calls that set the depth test, the clear value and the polygon offset are turned
// round here, and a local patch in vendor/three (PATCHES.md) uploads the reversed projection. camera.projectionMatrix
// itself stays as three made it, for culling and picking. Only the scene's own pass runs reversed. The sun's shadow
// map, the full-screen passes and the canvas keep the usual depth.
//
// Flat layers under a float depth. A material with a negative polygonOffsetFactor is a flat overlay (H.layer in api.js):
// lawn, paving, water. The 24-bit path pulls it toward the camera by its slope, about a pixel's height for each step.
// From a low angle that lifts water and paving over the rims, walls and people in front of them, and the edge crawls as
// the camera moves. Here the pull is dropped, and stack() draws the layers after the solid scene instead, the lowest
// first, with no depth written. So a higher layer still covers a lower one whatever their heights, as H.layer
// promises, and everything solid in front of them covers them by its true depth. The units alone lift a layer off a
// solid face it shares a plane with: UNIT makes a layer about 1/40,000 of the distance. Once all layers are drawn, a
// plain copy of each, seen by nothing but the depth buffer, writes the depth that contact shadows and clouds read.

import * as THREE from 'three';

const UNIT = 64;

export function floatDepth(renderer, want) {
  const gl = renderer.getContext(), ext = want && gl.getExtension('EXT_clip_control');
  if (!ext) return { on: false, begin() {}, end() {}, stack() {}, far: d => `${d} >= 1.`, dist: (d, n, f) => `${n} * ${f} / (${f} - (${f} - ${n}) * ${d})` };

  const FLIP = { [gl.LESS]: gl.GREATER, [gl.LEQUAL]: gl.GEQUAL, [gl.GREATER]: gl.LESS, [gl.GEQUAL]: gl.LEQUAL };
  const func = gl.depthFunc.bind(gl), clear = gl.clearDepth.bind(gl), offset = gl.polygonOffset.bind(gl);
  const copies = new Map();
  let on = false, frame = 0, F = gl.LEQUAL, C = 1, P = [0, 0];
  const set = () => {
    func(on ? FLIP[F] ?? F : F);
    clear(on ? 1 - C : C);
    if (on) offset(Math.min(0, -P[0]), -P[1] * UNIT); else offset(P[0], P[1]);
  };
  F = gl.getParameter(gl.DEPTH_FUNC); C = gl.getParameter(gl.DEPTH_CLEAR_VALUE);
  gl.depthFunc = f => { F = f; func(on ? FLIP[f] ?? f : f); };
  gl.clearDepth = c => { C = c; clear(on ? 1 - c : c); };
  gl.polygonOffset = (f, u) => { P = [f, u]; if (on) offset(Math.min(0, -f), -u * UNIT); else offset(f, u); };
  const turn = v => {
    if (on === v) return;
    on = renderer.reversedDepth = v;
    ext.clipControlEXT(ext.LOWER_LEFT_EXT, v ? ext.ZERO_TO_ONE_EXT : ext.NEGATIVE_ONE_TO_ONE_EXT);
    set();
  };
  return {
    on: true, begin: () => turn(true), end: () => turn(false),

    // Layers join as the city builds, so every frame looks for them at first and one in thirty after that. A
    // renderOrder a build sets itself stands. The copy hangs under its layer, so it hides and moves with it.
    // prepare(material) readies the copies' material as the caller's surfaces need. original(material) gives the one a
    // stand-in was made from.

    stack(scene, prepare, original) {
      if (frame++ > 600 && frame % 30) return;
      const found = [];
      scene.traverse(o => {
        const m = o.material;
        if (o.isMesh && !o.isInstancedMesh && m && !o.renderOrder && m.polygonOffset && m.polygonOffsetFactor < 0 && !m.transparent) found.push(o);
      });
      for (const o of found) {
        const m = o.material, n = -m.polygonOffsetFactor;
        o.renderOrder = n / 100;
        m.depthWrite = original(m).depthWrite = false;
        const key = `${n}|${m.polygonOffsetUnits}|${m.side}`;
        if (!copies.has(key)) copies.set(key, prepare(new THREE.MeshBasicMaterial({ colorWrite: false, fog: false, side: m.side,
          polygonOffset: true, polygonOffsetFactor: m.polygonOffsetFactor, polygonOffsetUnits: m.polygonOffsetUnits })));
        const c = new THREE.Mesh(o.geometry, copies.get(key));
        c.renderOrder = .5; c.frustumCulled = o.frustumCulled; c.matrixAutoUpdate = false; c.raycast = () => {};
        o.add(c);
      }
    },

    // GLSL for a depth value d: whether nothing was drawn there, and its distance along the view from near n to far f.

    far: d => `${d} <= 0.`, dist: (d, n, f) => `${n} * ${f} / (${n} + (${f} - ${n}) * ${d})`,
  };
}

// A depth texture for a scene target: float, or 24-bit packed with stencil, which stores fastest of the usual kinds.

export function depthTexture(w, h, float) {
  const t = new THREE.DepthTexture(w, h, float ? THREE.FloatType : THREE.UnsignedInt248Type);
  t.format = float ? THREE.DepthFormat : THREE.DepthStencilFormat;
  return t;
}

// The projection a reversed pass uploads: the camera's own, with clip z turned from -w…w to w…0.

export function reversed(m, out) {
  const e = out.copy(m).elements;
  for (let c = 0; c < 16; c += 4) e[c + 2] = (e[c + 3] - e[c + 2]) / 2;
  return out;
}
