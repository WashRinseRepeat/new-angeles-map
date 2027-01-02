// What stands under a point of the screen. The depth buffer of the last frame holds every surface the visitor sees, so
// one pixel of it tells where a click lands, with towers, hills and trains in front taken into account.

import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { CENTRE, CENTRE_PLACE, CENTRE_R, CITY, PLACES } from './core.js';
import { CLOUD_U, DEPTH, camera, renderer } from './render.js';
import { insidePoly } from './grammar.js';
import { centre, onFootprint, solid } from './transport.js';
import { LANDMARK_SITES } from './api.js';

const gl = renderer.getContext(), pixel = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
const probe = new FullScreenQuad(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, blending: THREE.NoBlending,
  uniforms: { uDepth: CLOUD_U.uDepth, uNear: CLOUD_U.uNear, uFar: CLOUD_U.uFar, uAt: { value: new THREE.Vector2() } },
  vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0., 1.); }',
  fragmentShader: `#include <packing>
    uniform highp sampler2D uDepth; uniform float uNear, uFar; uniform vec2 uAt;
    void main(){
      float d = texture2D(uDepth, uAt).x;
      gl_FragColor = ${DEPTH.far('d')} ? vec4(1.) : packDepthToRGBA(${DEPTH.dist('d', 'uNear', 'uFar')} / uFar);
    }` }));

// One pixel drawn here builds the shader while the map loads, so the first click does not wait for it.

const draw = () => {
  const was = renderer.getRenderTarget();
  renderer.setRenderTarget(pixel);
  probe.render(renderer);
  renderer.setRenderTarget(was);
};
draw();

// pointAt(ray, x, y) resolves to the world point seen at a page position, or null for the sky. The pixel goes to a
// buffer on the card and comes back once the card is done, so the page never waits on the frames queued before it.

async function pointAt({ origin, direction }, x, y) {
  const o = origin.clone(), d = direction.clone(), far = camera.far / d.dot(camera.getWorldDirection(new THREE.Vector3()));
  const was = renderer.getRenderTarget(), buf = gl.createBuffer(), px = new Uint8Array(4);
  probe.material.uniforms.uAt.value.set(x / innerWidth, 1 - y / innerHeight);
  draw();
  renderer.setRenderTarget(pixel);
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buf);
  gl.bufferData(gl.PIXEL_PACK_BUFFER, 4, gl.STREAM_READ);
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, 0);
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
  renderer.setRenderTarget(was);
  const done = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush();
  while (gl.clientWaitSync(done, 0, 0) === gl.TIMEOUT_EXPIRED) await new Promise(r => setTimeout(r, 4));
  gl.deleteSync(done);
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buf);
  gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, px);
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
  gl.deleteBuffer(buf);
  const [r, g, b, a] = px, share = (((r / 256 + g) / 256 + b) / 256 + a) / 256;
  return share > .99 ? null : o.addScaledVector(d, share * far);
}

// placeAt gives the campaign place or the labelled landmark that holds a world point. Each holds its block and the boxes
// of its parts that reach past it. Of two that overlap, the smaller one wins.

const _v = new THREE.Vector3();
const holds = p => ({ box, m, inv }) => box.clampPoint(_v.copy(p).applyMatrix4(inv), _v).applyMatrix4(m).distanceTo(p) < 1;
const on = (p, f) => onFootprint(p.x, p.z, [f]);
function placeAt(p) {
  const held = LANDMARK_SITES.filter(l => l.el && (on(p, l.foot) || l.out.some(holds(p)))).sort((a, b) => a.foot.w * a.foot.d - b.foot.w * b.foot.d);
  return PLACES.find(({ frame: f }) => f && on(p, { ...f, w: f.size[0], d: f.size[1] })) ?? held[0]?.el.place;
}

// nameAt gives the neighborhood and the district round a world point, or the district alone, or nothing outside the city.

const nameAt = ({ x, z }) => {
  const d = CITY.districts.find(d => insidePoly(x, z, d.poly));
  if (!d) return;
  const near = a => Math.hypot(x - a.at[0], z - a.at[1]) / a.r;
  const part = (CITY.subareas ?? []).filter(a => a.district === d.id && near(a) < 1).sort((a, b) => near(a) - near(b))[0];
  return [part?.name, d.name.replace(/\s+District$/i, '')].filter(Boolean).join(' · ');
};

// clicked(ray, x, y) resolves to { place } for a place with a card, { name, at } for the rest of the city, and {} for
// the sky, the sea and the land outside. The centre landmark holds the ground within its radius. Its glass writes no
// depth, so the ray tests that.

const SHORE = -1;
export async function clicked(ray, x, y) {
  const eye = ray.ray.origin.clone(), glass = [];
  centre.traverse(o => { if (o.isMesh && !solid(o) && o.material.blending === THREE.NormalBlending) glass.push(o); });
  const pane = CENTRE_PLACE && ray.intersectObjects(glass, false)[0], at = await pointAt(ray.ray, x, y);
  if (pane && (!at || pane.distance < at.distanceTo(eye))) return { place: CENTRE_PLACE };
  const place = at && (placeAt(at) ?? (Math.hypot(at.x - CENTRE.x, at.z - CENTRE.y) < CENTRE_R && CENTRE_PLACE));
  if (!at || !place && at.y < SHORE) return {};
  return place ? { place } : { name: nameAt(at), at };
}
