# Local patches to three.js r160

Reapply these after any three.js upgrade, unless upstream has the same fix.

## Unlit programs ignore light counts

- File: `build/three.module.js`, `WebGLPrograms.getParameters`.
- Change: a material that takes no lights (not Lambert, Toon, Phong, Standard, Physical, Shadow, or a `ShaderMaterial` with `lights: true`) gets light and shadow counts of 0.
- Why: r160 keys every program on the scene's light counts, so one unlit material compiled once per light set. The Beanstalk compiles its materials under five light sets. The patch cut its new programs from 192 to about 155. Firefox has no parallel shader compile, so each program it skips saves 3–7 ms.
- Search for `LOCAL PATCH` in the file.

## Reversed projection for a float depth buffer

- File: `build/three.module.js`, `setProgram` and `_reverseProjection` above it.
- Change: while `renderer.reversedDepth` is true, the `projectionMatrix` uniform gets clip z from w at the near plane to 0 at the far one. `camera.projectionMatrix` stays as it is, so culling and picking do not change.
- Why: a pack with `look.depth: 'float'` draws its scene with a reversed 32-bit float depth (`engine/depth.js`), which ends z-fighting between surfaces that lie centimetres apart. r160 has no reversed depth. Later releases do.
