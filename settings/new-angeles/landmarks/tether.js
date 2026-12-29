// The tether's one shape and its look high up, shared by the city's tether (beanstalk.js), the ribbon of the rides
// (../beanstalk/climb.js) and the heavy track beside the upper ride. It imports no engine code.
//
//   parts(y0, y1, n)   the ribbon, its two edge cables and the four ribs, cut into n lengths. aEdge is 1 on a
//                      cable, .5 on a rib and 0 on the ribbon. +x runs across the ribbon's face
//   LOOK               GLSL: tetherDeep(n, p, edge, d) is the color high up, for a normal, a local position and the
//                      distance to the eye
//   HAZE               GLSL: haze(d) is the share of the tether that shows through the cloud deck. uHaze is its
//                      strength, and 0 turns it off
//
// The ribs and the dark slots beside them are the grooves that hold the pods' flanges (The Worlds of Android).

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const HALF = 5.25, CABLE_X = 5.88, CABLE_R = 1.33, RIB_X = 2.45, RIB_W = .84;

// The cables and ribs come first, so the depth test drops the ribbon behind them and a see-through tether blends once.

export const parts = (y0, y1, n = 1) => { const L = y1 - y0; return mergeGeometries([
  [new THREE.CylinderGeometry(CABLE_R, CABLE_R, L, 10, n, true).translate(-CABLE_X, 0, 0), 1],
  [new THREE.CylinderGeometry(CABLE_R, CABLE_R, L, 10, n, true).translate(CABLE_X, 0, 0), 1],
  [new THREE.BoxGeometry(RIB_W, L, 3.4, 1, n).translate(-RIB_X, 0, 0), .5],
  [new THREE.BoxGeometry(RIB_W, L, 3.4, 1, n).translate(RIB_X, 0, 0), .5],
  [new THREE.BoxGeometry(HALF * 2, L, 2.6, 1, n), 0],
].map(([g, e]) => {
  g = g.toNonIndexed(); g.deleteAttribute('uv');
  g.setAttribute('aEdge', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(e), 1));
  return g.translate(0, (y0 + y1) / 2, 0);
})); };

// The ribbon is woven in 1.25 m tapes. Tapes and slots fade to their mean where they crowd on screen.

export const LOOK = `
  float tetherLam(vec3 n) { return .55 + .45 * max(dot(n, normalize(vec3(.5, .3, .7))), 0.) + .25 * max(-n.x, 0.); }
  float tetherTape(float x) {
    float q = x * .8, fq = fwidth(q);
    return mix(.75 + .5 * smoothstep(.5 - fq, .5 + fq, fract(q)), 1., smoothstep(.2, .45, fq));
  }
  vec3 tetherDeep(vec3 n, vec3 p, float edge, float d) {
    float cable = step(.75, edge), rib = step(.25, edge) * (1. - cable), fx = fwidth(p.x);
    float slot = 1. - smoothstep(.72, .72 + fx, abs(abs(p.x) - ${RIB_X}));
    vec3 c = vec3(.026, .030, .036) * tetherLam(n) * mix(tetherTape(p.x + p.z) * (1. - .6 * slot * (1. - smoothstep(.4, 1.5, fx))), 1., max(rib, cable));
    return c * (1. + .7 * rib) + rib * vec3(.010, .018, .028) + cable * vec3(.5, .95, 1.) * mix(.035, .2, smoothstep(30., 400., d));
  }`;

// The haze holds back 45% of the tether each time the distance doubles, past 16 m, and all of it past 1.5 km.

export const HAZE = `
  uniform float uHaze;
  float haze(float d) { return uHaze > 0. ? uHaze * pow(max(d, 16.) / 16., -.86) * (1. - smoothstep(300., 1500., d)) : 1.; }`;
