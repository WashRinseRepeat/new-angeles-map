// A dissolve: a copy of the last frame fades over the frames after it. Each user takes its own dissolver(). snap() copies
// the canvas right after a frame is drawn, while the canvas still holds it. lay(a) draws the copy over the canvas at
// opacity a. If the window changes shape during the fade, the copy keeps its proportions and covers the screen, centered.

import * as THREE from 'three';
import { renderer } from './render.js';

export const FADE = .7;

const size = new THREE.Vector2(), corner = new THREE.Vector2();
const mat = new THREE.ShaderMaterial({
  uniforms: { uTex: { value: null }, uA: { value: 1 }, uS: { value: new THREE.Vector2(1, 1) } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
  fragmentShader: 'uniform sampler2D uTex; uniform float uA; uniform vec2 uS; varying vec2 vUv; void main() { gl_FragColor = vec4(texture2D(uTex, (vUv - .5) * uS + .5).rgb, uA); }',
  transparent: true, depthTest: false, depthWrite: false,
});
const scene = new THREE.Scene();
export const flatCam = new THREE.OrthographicCamera();
scene.add(Object.assign(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat), { frustumCulled: false }));

export function dissolver() {
  let tex = null;
  return {
    snap() {
      renderer.getDrawingBufferSize(size);
      if (tex?.image.width !== size.x || tex?.image.height !== size.y) { tex?.dispose(); tex = new THREE.FramebufferTexture(size.x, size.y); }
      renderer.setRenderTarget(null);
      renderer.copyFramebufferToTexture(corner, tex);
    },
    lay(a) {
      if (a <= 0 || !tex) return;
      mat.uniforms.uTex.value = tex;
      mat.uniforms.uA.value = a;

      // uS is the share of the copy on screen across and down. The camera keeps its vertical field of view, so a
      // narrower window crops the sides and matches the new view.

      renderer.getDrawingBufferSize(size);
      const r = size.x * tex.image.height / (size.y * tex.image.width);
      mat.uniforms.uS.value.set(Math.min(1, r), Math.min(1, 1 / r));
      const auto = renderer.autoClear;
      renderer.autoClear = false;
      renderer.setRenderTarget(null);
      renderer.render(scene, flatCam);
      renderer.autoClear = auto;
    },
  };
}

// Compiles the fade's shader ahead of its first use.

export const compileDissolve = () => renderer.compileAsync(scene, flatCam);
