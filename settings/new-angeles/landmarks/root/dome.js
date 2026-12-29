// The Earth Station's glass dome from inside the Root (the books set the tether at the center of its huge glass dome). One
// transparent shell carries the panes and the ribs, which stand where the outside dome has them (beanstalk.js). The iris round
// the tether is INVENTED: it opens to let a pod through.

import { DOME, TAU } from './frame.js';

export function dome(THREE) {
  const port = { value: DOME.shut };
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(DOME.r, 48, 12, 0, TAU, 0, Math.PI / 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { port },
    vertexShader: 'varying vec3 vP; varying float vD; void main(){ vP = position; vec4 e = modelViewMatrix * vec4(position, 1.); vD = length(e.xyz); gl_Position = projectionMatrix * e; }',
    fragmentShader: `uniform float port; varying vec3 vP; varying float vD;
      float bar(float d, float w, float px){ float W = max(w, px); return (1. - smoothstep(W * .5, W * 1.2, abs(d))) * w / W; }
      void main(){
        float px = length(fwidth(vP)), r = length(vP.xz), up = clamp(vP.y / ${DOME.r.toFixed(1)}, 0., 1.), f = asin(up) / 1.5708;
        float a = atan(vP.z, vP.x) / ${TAU.toFixed(6)} * 24., m = floor(a + .5), arc = r * ${(TAU / 24).toFixed(5)};
        float near = smoothstep(420., 40., vD);

        // The panes glow warm from the plaza's light at their foot and stay a deep amber overhead.

        vec3 pane = mix(vec3(.55, .38, .2), vec3(.26, .15, .06), smoothstep(0., .4, f));
        float hash = fract(sin(floor(a) * 12.9 + floor(f * 12.) * 78.2) * 43758.5);
        vec4 c = vec4(pane * (.8 + .5 * hash), .42);

        // The ribs and hoops of the frame.

        float main = step(mod(abs(m), 3.), .5), rib = bar((a - m) * arc, mix(.34, .6, main), px);
        c = mix(c, vec4(mix(vec3(.8, .66, .48), vec3(1.7, 1.25, .8), main), 1.), rib);
        for (int i = 0; i < 3; i++) { float h = i == 0 ? .35 : i == 1 ? .65 : .88; c = mix(c, vec4(.8, .66, .48, 1.), bar((f - h) * ${(DOME.r * Math.PI / 2).toFixed(2)}, .4, px)); }

        // The iris: eight leaves of darker glass that slide back behind the port's hoop.

        float leaf = step(r, ${DOME.port.toFixed(1)}), turn = a / 3. + (r - port) * .07;
        c = mix(c, vec4(.16, .1, .05, .6), leaf * .6);
        c = mix(c, vec4(1.1, .8, .5, 1.), leaf * bar((fract(turn) - .5) * r * ${(TAU / 8).toFixed(4)}, .25, px));
        c = mix(c, vec4(1.5, 1.25, .95, 1.), bar(r - ${DOME.port.toFixed(1)}, .7, px));
        c = mix(c, vec4(.5, 1.7, 2.5, 1.), bar(r - port - .4, .7, px));
        c.rgb *= mix(1.25, .5, near);
        gl_FragColor = vec4(c.rgb, c.a * step(port, r));
      }`,
  }));
  mesh.position.y = DOME.y;
  mesh.renderOrder = 2;

  // open(k) sets the iris, 0 shut and 1 wide enough for a pod on either face.

  return { mesh, open(k) { port.value = DOME.shut + (DOME.port - DOME.shut) * k; } };
}
