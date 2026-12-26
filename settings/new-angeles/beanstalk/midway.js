// Exploring a stop on the tether: Midway Station or the Castle. The tether stays vertical and Earth stays below, so
// a stop reads like a tower and the camera never rolls. Drag turns round a pivot, right-drag, Shift-drag or two
// fingers slide it along the tether, and the wheel or a pinch zooms. A label flies the pivot to its landmark, and
// closing its card flies back. Up close, a landmark worth seeing inside opens by itself, cut on the side facing the
// camera.
//
// The body (station.js midway() or castle/castle.js castle()) brings the places and the limits. A body with a
// rock also brings clear(), nearest(), occludes() and exposure(): the camera stays out of the rock, the near
// plane follows the nearest surface, labels behind the rock fade, and the eye adapts.

import * as THREE from 'three';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GEO, SUN } from './space.js';
import { panels } from './panels.js';

const clampN = THREE.MathUtils.clamp, TAU = Math.PI * 2, $ = id => document.getElementById(id);

// The angle equal to a, turn for turn, that lies nearest from, so a flight never spins the long way round.

const nearAngle = (a, from) => a + Math.round((from - a) / TAU) * TAU;

// Home: the stop's own view of itself, as an orbit round a pivot on the tether, drawn back on a narrow screen so
// the stop still fits across. A portrait screen turns it by up to home.moonTurn, so the Moon stays in frame. The
// ride ends on it.

export function homeView(body, aspect) {
  const { az, pol, py, dist, moonTurn = 0 } = body.home;
  const turn = moonTurn * Math.sqrt(THREE.MathUtils.clamp((1 - aspect) / .54, 0, 1));
  return { az: az + turn, pol, dist: dist * Math.max(1, .75 / aspect), px: 0, py, pz: 0 };
}

// The trip's bloom, set up as the map's own steady bloom (engine/render.js). It renders at CSS pixels whatever the
// pixel ratio, so one texel of its bright pass covers 4 by 4 device pixels at a ratio of 2. One tap per texel would
// land on or between small lights as the camera moves, and their glow would blink. The bright pass takes 3 × 3
// taps over the texel's footprint and thresholds each, and it turns NaN and Inf pixels to 0, so one bad pixel never
// spreads into a black box.

export function tripBloom(renderer, strength, radius, threshold) {
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), strength, radius, threshold), size = bloom.setSize.bind(bloom);
  bloom.setSize = (w, h) => size(w / renderer.getPixelRatio(), h / renderer.getPixelRatio());
  bloom.materialHighPassFilter.fragmentShader = bloom.materialHighPassFilter.fragmentShader
    .replace('uniform float smoothWidth;', `uniform float smoothWidth;
      vec4 brightTap(vec2 uv, vec4 outputColor) {
        vec4 t = texture2D(tDiffuse, uv);
        if (!(abs(t.r) + abs(t.g) + abs(t.b) + abs(t.a) < 6e4)) t = vec4(0.);
        float a = smoothstep(luminosityThreshold, luminosityThreshold + smoothWidth, dot(t.xyz, vec3(.299, .587, .114)));
        return mix(outputColor, t, a);
      }`)
    .replace('gl_FragColor = mix( outputColor, texel, alpha );', `vec2 px = fwidth(vUv) / 3.;
      vec4 sum = vec4(0.);
      for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) sum += brightTap(vUv + vec2(i, j) * px, outputColor);
      gl_FragColor = sum / 9.;`);
  return bloom;
}

// An output pass that adds the bloom itself and switches the bloom's own blend off, which saves a full-screen blend at
// device pixels.

export function tripOutput(bloom) {
  const output = new OutputPass(), draw = output.render.bind(output);
  bloom.blendMaterial.visible = false;
  Object.assign(output.uniforms, { tBloom: { value: bloom.renderTargetsHorizontal[0].texture }, uBloom: { value: 1 } });
  output.material.fragmentShader = output.material.fragmentShader
    .replace('uniform sampler2D tDiffuse;', 'uniform sampler2D tDiffuse, tBloom;\n    uniform float uBloom;')
    .replace('gl_FragColor = texture2D( tDiffuse, vUv );', `gl_FragColor = texture2D( tDiffuse, vUv );
      if (uBloom > 0.) { vec4 glow = texture2D( tBloom, vUv ); gl_FragColor.rgb += glow.rgb * glow.a; }`);
  output.render = (...a) => { output.uniforms.uBloom.value = +bloom.enabled; draw(...a); };
  return output;
}

// ---------- the tether ----------

// The tether as New Angeles draws it (landmarks/beanstalk.js): a buckyweave ribbon 10.5 m wide between two edge
// cables 5.88 m off its axis, with collars every 60 m, node rings every 480 m and a faint steady glow on the
// cables and ribs. There is no fog and no halo. Up close the lights dim to about a third, so they stay under the
// stop's bloom.
//
// Far off the ribbon would shrink below a pixel and break up. The vertex shader holds it at least MIN_PX wide on
// screen and dims it to the share it really covers, so it reads as a thin line all the way down to Earth. The
// lights fade out before they crowd closer than a few pixels, where they would shimmer.
//
// tether(y0, y1, phase) runs the ribbon up the y axis from y0 to y1. phase is the height over the Root at y = 0,
// so the rings sit where New Angeles's do. update() reads the view's height.

const MIN_PX = 1.3;
const ribbonPart = (y0, y1, n) => mergeGeometries([
  [new THREE.BoxGeometry(10.5, y1 - y0, 2.6, 1, n), 0],
  [new THREE.CylinderGeometry(1.33, 1.33, y1 - y0, 10, n, true).translate(-5.88, 0, 0), 1],
  [new THREE.CylinderGeometry(1.33, 1.33, y1 - y0, 10, n, true).translate(5.88, 0, 0), 1],
  [new THREE.BoxGeometry(.84, y1 - y0, 3.4, 1, n).translate(-2.45, 0, 0), .5],
  [new THREE.BoxGeometry(.84, y1 - y0, 3.4, 1, n).translate(2.45, 0, 0), .5],
].map(([g, e]) => {
  g = g.toNonIndexed(); g.deleteAttribute('uv');
  g.setAttribute('aEdge', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(e), 1));
  return g.translate(0, (y0 + y1) / 2, 0);
}));

// Segments are 150 m long within 20 km of the stop and grow threefold per piece beyond.

function ribbonGeometry(y0, y1) {
  const cuts = [y0, y1];
  for (let y = 2e4; y < 1e8; y *= 3) cuts.push(-y, y);
  const ys = [...new Set(cuts.filter(y => y >= y0 && y <= y1))].sort((a, b) => a - b);
  return mergeGeometries(ys.slice(1).map((b, i) => {
    const a = ys[i], fine = a >= -2e4 && b <= 2e4;
    return ribbonPart(a, b, fine ? Math.ceil((b - a) / 150) : 1);
  }));
}

const TETHER_VERT = `
  attribute float aEdge;
  uniform float uH;
  varying vec3 vW, vN, vL;
  varying float vE, vCover;
  void main() {
    vec4 axis = modelMatrix * vec4(0., position.y, 0., 1.);
    float dist = -(viewMatrix * axis).z, fpx = projectionMatrix[1][1] * uH * .5;
    vec2 d = normalize(cameraPosition.xz - axis.xz + 1e-6);
    float px = 2. * (7.21 * abs(d.y) + 1.7 * abs(d.x)) * fpx / max(dist, 1e-3);
    float k = dist > 0. ? max(1., ${MIN_PX.toFixed(2)} / px) : 1.;
    vec4 w = modelMatrix * vec4(position.x * k, position.y, position.z * k, 1.);
    vW = w.xyz; vL = position; vN = normalize(mat3(modelMatrix) * normal); vE = aEdge; vCover = 1. / k;
    gl_Position = projectionMatrix * viewMatrix * w;
    gl_Position.z = min(gl_Position.z, gl_Position.w * .99999);
  }`;

// ring(h, P, w): a ring w meters thick every P meters, antialiased by the meters a pixel spans, and faded out
// once the rings come closer than about five pixels.

const TETHER_FRAG = `
  uniform float uPhase;
  varying vec3 vW, vN, vL;
  varying float vE, vCover;
  float ring(float h, float P, float w) {
    float fw = max(fwidth(h), 1e-4), d = abs(fract(h / P + .5) - .5) * P;
    return (1. - smoothstep(w * .5, w * .5 + fw, d)) * min(1., w / fw) * (1. - smoothstep(P * .12, P * .25, fw));
  }
  void main() {
    float h = vW.y + uPhase;
    vec3 n = normalize(vN);
    float lam = .55 + .45 * max(dot(n, normalize(vec3(.5, .3, .7))), 0.) + .25 * max(-n.x, 0.);
    float weave = .86 + .14 * step(.5, fract(vL.x * .8 + step(.5, fract(h * .25)) * .5));
    float cable = step(.75, vE), rib = step(.25, vE) * (1. - cable), near = mix(.3, 1., smoothstep(.4, 3., fwidth(h)));
    vec3 c = vec3(.085, .095, .11) * lam * mix(weave, 1.25, cable);
    vec3 e = vec3(.35, .75, 1.2) * (ring(h, 60., .6) * .9 + ring(h, 480., 1.) * 2.5);
    e = e * near + cable * vec3(.06, .14, .24) + rib * vec3(.05, .09, .14);
    gl_FragColor = vec4((c + e) * sqrt(vCover), 1.);
  }`;

export function tether(y0, y1, phase = 0) {
  const uniforms = { uH: { value: innerHeight }, uPhase: { value: phase % 9600 } };
  const mesh = new THREE.Mesh(ribbonGeometry(y0, y1), new THREE.ShaderMaterial({ uniforms, vertexShader: TETHER_VERT, fragmentShader: TETHER_FRAG }));
  mesh.frustumCulled = false;
  return { mesh, update() { uniforms.uH.value = innerHeight; } };
}

// Midway's limits: zoom, the pivot's reach down the line of sight on entry, and the distances at which a
// landmark opens and closes again.

const MIDWAY = { min: 40, max: 16000, reach: [40, 4000], open: [720, 900] };
const TITLE = { midway: 'Midway Station', castle: 'The Castle' };

// opts: id names the label layer, since() is the movers' time origin.

export function explore(body, far, canvas, fov, { id = 'midway', since = () => 0 } = {}) {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(fov, 1, 1, 4e5), rock = body.rock ?? null;
  const { top, bottom } = body, alt = body.alt ?? GEO * 1000, tetherTo = body.tether?.to ?? Infinity;
  const L = body.scale ? { reach: [body.scale.min, body.scale.max], minor: 2500, ...body.scale } : { ...MIDWAY, minor: 1600, pivot: [bottom - 200, top + 200] };

  // Midway holds the first light: the sun just past Earth's northern limb lights the station from below, and the
  // side away from it shows only its own lights. A rock that brings its own light rig keeps it.

  let rigged = false;
  if (rock) body.group.traverse(o => { if (o.isLight && !o.isPointLight && !o.isSpotLight) rigged = true; });
  if (!rigged) {
    const sun = new THREE.DirectionalLight(0xfff0dc, 2.2);
    sun.position.copy(SUN).multiplyScalar(1000);
    scene.add(sun, new THREE.HemisphereLight(0x33476e, 0x1a1208, rock ? .3 : .45));
  }

  // The tether runs through the stop's core from Earth to the Castle. At the Castle it ends at the rock's anchor.

  const line = tether(-alt, Math.min(tetherTo, 70000e3 - alt), alt);
  scene.add(line.mesh);

  // The far scene's stars: its only Points at the top level.

  const stars = far.stars ?? far.scene?.children.find(o => o.isPoints) ?? null;

  // ---------- an orbit round a pivot that slides along the tether or sits on a landmark ----------

  const PIVOT = 700, POD_WAIT = 8;

  const homeOf = () => homeView(body, cam.aspect);
  const ctl = homeOf(), goal = homeOf(), pts = new Map(), pivot = new THREE.Vector3(), v = new THREE.Vector3();
  let slide = false, pinch = 0, on = false, pod = null, podT = 0, dragged = false, lastNow = 0;

  // arm is the orbit arm's length after the rock has had its say. clipped means the rock's answer is shorter than
  // the orbit's length. It ignores the arm's easing, so an arm that trails a zoom out is not clipped.

  let arm = null, clipped = false;

  // The orbit keeps its polar angle off the poles. A start past those limits, such as the pod's view up into the
  // station, keeps its angle until a drag brings it back inside.

  const POL = [.15, Math.PI - .15];
  const turnBy = dy => { goal.pol = clampN(goal.pol - dy * .005, Math.min(POL[0], goal.pol), Math.max(POL[1], goal.pol)); };
  const slideBy = dy => { goal.py = clampN(goal.py + dy * goal.dist * .0018, L.pivot[0], L.pivot[1]); };

  // A zoom while the rock holds the camera in starts from where the camera is, so it answers at once. A zoom out
  // while the rock holds the camera in an open cut aims past the open limit instead, so the camera leaves the rock.

  const zoom = f => {
    const out = clipped && f > 1 && !!openedP && rockCut(openedP);
    if (clipped && !out) ctl.dist = goal.dist = arm;
    goal.dist = clampN(goal.dist * f, out ? L.open[1] * 1.5 : L.min, L.max);
  };
  const handlers = {
    contextmenu: e => e.preventDefault(),
    pointerdown: e => {
      if (e.target === canvas) canvas.setPointerCapture(e.pointerId);
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY });
      slide = e.button === 2 || e.shiftKey;
      if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); }
    },
    pointermove: e => {
      const p = pts.get(e.pointerId);
      if (!p) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      p.x = e.clientX; p.y = e.clientY;
      if (pts.size === 2) {
        const [a, b] = [...pts.values()], n = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch) zoom(pinch / n);
        pinch = n;
        slideBy(dy * .5);
      } else if (slide) slideBy(dy);
      else { goal.az += dx * .005; turnBy(dy); }
    },
    pointerup: e => {
      const p = pts.get(e.pointerId);
      dragged = !!p && Math.hypot(e.clientX - p.x0, e.clientY - p.y0) > 6;
      pts.delete(e.pointerId); pinch = 0;
    },
    pointercancel: e => { pts.delete(e.pointerId); pinch = 0; },
    wheel: e => { e.preventDefault(); zoom(Math.exp(e.deltaY * .0012)); },
    keydown: e => {
      if (e.target.closest?.('input, textarea, select')) return;
      if (e.key === 'Escape' && chosen) return select(null, true);
      const k = { ArrowUp: 40, KeyW: 40, ArrowDown: -40, KeyS: -40 }[e.code], a = { ArrowLeft: .08, KeyA: .08, ArrowRight: -.08, KeyD: -.08 }[e.code];
      if (k) goal.py = clampN(goal.py + k, L.pivot[0], L.pivot[1]);
      if (a) goal.az += a;
    },
  };

  // A press on the canvas or on a label starts a drag, and the moves are followed on the window, so a drag can start
  // on a label. A tap on a label still picks it, but a drag that ends on one does not.

  const AT = { keydown: [window], pointermove: [window], pointerup: [window], pointercancel: [window], contextmenu: [canvas] };
  const listen = add => { for (const [k, f] of Object.entries(handlers)) for (const el of AT[k] ?? [canvas, layer]) el[add ? 'addEventListener' : 'removeEventListener'](k, f, { passive: !['wheel', 'contextmenu'].includes(k) }); };

  // ---------- labels and card ----------

  // Each stop has its own label layer, shown only while the visitor is there. A label shows the place's short
  // label, the card its full name. Labels start hidden and fade in once placed.

  const layer = Object.assign(document.createElement('div'), { className: 'bsLabels bs', hidden: true });
  layer.dataset.body = id;
  document.body.append(layer);
  const card = $('bsCard'), covers = panels();
  const labels = body.places.map(p => {
    const el = document.createElement('div'), text = p.label ?? p.name;
    el.className = `lbl off${p.pri > 1 ? ' minor' : ''}`;
    el.textContent = text;
    el.onclick = () => dragged || select(p);
    layer.append(el);
    return { p, el, w: text.length * 6.6 + 10 };
  });
  let chosen = null, before = null;

  // A place frames itself by its view. Without one, a place on a rock is seen along its surface normal, and at
  // Midway landmarks under the deck are seen from below and the rest from a little above. The first card keeps
  // the view before it, and closing the card (back) flies there again, as the map's cards do.

  function select(p, back = false) {
    if (p && !chosen) before = { ...goal };
    if (!p && back && before) Object.assign(goal, before, { az: nearAngle(before.az, ctl.az) });
    if (!p) before = null;
    chosen = p;
    card.hidden = !p;
    if (!p) return;
    const size = !p.m ? 700 : p.open ? 460 : p.pri > 1 ? 420 : 620;
    let { dist, pol, az } = p.view ?? {};
    if (!p.view && rock) {
      const n = v.copy(p.normal ?? p.at).normalize();
      dist = size; pol = clampN(Math.acos(n.y), POL[0], POL[1]); az = Math.atan2(n.z, n.x) + .3;
    } else if (!p.view) {
      dist = size; pol = p.at.y < body.under ? 1.95 : 1.25; az = Math.atan2(p.at.z, p.at.x) + .45;
    }
    Object.assign(goal, { px: p.at.x, py: p.at.y, pz: p.at.z, dist, pol, az: nearAngle(az, ctl.az) });
    card.classList.remove('min');
    card.querySelector('.cmin').textContent = '–';
    card.querySelector('.kicker').textContent = [TITLE[id], p.area].filter(t => t && t !== p.name).join(' · ');
    card.querySelector('h2').textContent = p.name;
    card.querySelector('.type').textContent = p.lore?.kicker ?? '';
    card.querySelector('.sum').replaceChildren(...[p.lore?.text ?? p.text].flat().map(t => Object.assign(document.createElement('p'), { textContent: t })));
    card.querySelector('.body').scrollTop = 0;
  }

  // ---------- landmarks that open up close ----------

  // A landmark worth seeing inside opens when the camera is close and the pivot sits in or near it. The smallest
  // such landmark wins, so Ops opens inside the concourse's bounds. An open module is cut by a plane through its
  // center, or through the room itself when it sits inside the station. A place under the rock (box, no open
  // module) cuts the rock open round its box instead.

  const openable = body.places.filter(p => p.box && (p.open || rock)), openPlane = new THREE.Plane(), openAt = new THREE.Vector3();
  const rockCut = p => !!rock && !!p.box && !(p.open && p.m);
  const keyOf = p => (rockCut(p) ? p : p.m);
  let opened = null, openedP = null;
  const isOpen = p => opened !== null && opened === keyOf(p);
  const inner = (m, on) => { for (const i of m?.inner ?? []) i.visible = on; };
  function open(p) {
    const key = p ? keyOf(p) : null;
    if (key === opened) return;
    if (openedP && rockCut(openedP)) { rock.cut([]); inner(openedP.m, false); } else if (opened) {
      for (const o of [opened, ...opened.parts]) { o.sections.visible = false; inner(o, false); }
      for (const mat of opened.clip ?? []) { mat.clippingPlanes = []; mat.needsUpdate = true; }
    }
    opened = key; openedP = p;
    if (!p) return;
    if (rockCut(p)) { rock.cut([p.box]); inner(p.m, true); return; }
    const m = p.m;
    p.inside ? openAt.copy(p.at) : p.box.getCenter(openAt);
    for (const mat of m.clip) { mat.clippingPlanes = [openPlane]; mat.needsUpdate = true; }
    for (const o of [m, ...m.parts]) { o.sections.visible = true; inner(o, true); }
  }
  const size = b => b.getSize(v).lengthSq();
  function autoOpen() {
    const hit = arm < (opened ? L.open[1] : L.open[0]) && openable.filter(p => p.box.containsPoint(pivot)).sort((a, b) => size(a.box) - size(b.box))[0];
    open(hit || null);
    if (!opened || rockCut(openedP)) return;
    openPlane.normal.set(cam.position.x - openAt.x, rock ? cam.position.y - openAt.y : 0, cam.position.z - openAt.z).normalize().negate();
    openPlane.constant = -openPlane.normal.dot(openAt);
  }

  // ---------- the rock ----------

  // The rock's bounding radius, so the orbit asks clear() only when the arm passes near the rock.

  let bound = 0;
  if (rock) {
    for (let i = 0; i < 2000; i++) {
      const y = 1 - 2 * (i + .5) / 2000, r = Math.sqrt(1 - y * y), a = i * 2.39996;
      bound = Math.max(bound, rock.radius(v.set(r * Math.cos(a), y, r * Math.sin(a))));
    }
    bound = bound * 1.05 + 60;
  }
  const _o = new THREE.Vector3(), _c = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);

  // Whether the arm from the pivot along unit d, len long, passes within the rock's bound.

  function nearRock(d, len) {
    const s = clampN(-pivot.dot(d), 0, len + 40);
    return _c.copy(pivot).addScaledVector(d, s).lengthSq() < bound * bound;
  }

  // The rock shortens the arm when it stands between the pivot and the camera, and lengthens it when the pivot is
  // inside the rock. clear() answers in steps of 20 m and keeps 15 to 35 m of room, so the arm eases toward its
  // answer and may stray 12 m past it: the camera never enters the rock and never jumps.

  function armFor(d, len, dt) {
    if (!body.clear || !nearRock(d, len)) { clipped = false; return len; }
    const { min, max } = body.clear(pivot, _c.copy(pivot).addScaledVector(d, len), len);
    const want = clampN(len, min, max);
    let a = arm ?? want;
    a += (want - a) * (1 - Math.exp(-dt * (want < a ? 14 : 6)));
    a = clampN(a, Math.max(0, min - 12), max + 12);
    clipped = want < len - 1;
    return a;
  }

  // ---------- frame ----------

  // Labels keep out of the open panels. The chosen one goes first, then landmarks before minor places, then labels already showing, nearest first.
  // A label that crosses the screen's edge fades out, and so does one that would overlap a placed one. Showing
  // labels go first, so two labels that overlap do not take turns. Minor labels wait until the camera is close. A
  // label the rock hides fades too; each label checks that every third frame. Each label moves by a transform, set
  // from this frame's camera.

  const order = labels.map(l => ({ l, d: 0, on: false, hid: false })), shown = [];
  let tick = 0;
  function hidden(o, i) {
    const p = o.l.p;
    if (!body.occludes || isOpen(p)) return false;
    if ((tick + i) % 3 && p !== chosen) return o.hid;
    if (p.normal && _o.copy(cam.position).sub(p.at).dot(p.normal) < -.15 * o.d) return (o.hid = true);
    return (o.hid = body.occludes(cam.position, p.at));
  }
  function place() {
    shown.splice(0, Infinity, ...covers());
    tick++;
    cam.updateMatrixWorld();
    for (const o of order) o.d = cam.position.distanceTo(o.l.p.at);
    order.sort((a, b) => (a.l.p === chosen ? -1 : b.l.p === chosen ? 1 : a.l.p.pri - b.l.p.pri || b.on - a.on || a.d - b.d));
    order.forEach((o, i) => {
      const { p, el, w } = o.l;
      v.copy(p.at).project(cam);
      const x = (v.x + 1) / 2 * innerWidth, y = (1 - v.y) / 2 * innerHeight, rect = [x - w / 2 - 4, y - 24, x + w / 2 + 4, y + 2];
      const behind = v.z > 1 || Math.abs(v.x) > 1.3 || Math.abs(v.y) > 1.3;
      const edge = rect[0] < 0 || rect[2] > innerWidth || rect[1] < 0 || rect[3] > innerHeight;
      const off = behind || (edge && p !== chosen) || (p.pri > 1 && p !== chosen && ctl.dist > L.minor) || (p.inside && !isOpen(p)) || hidden(o, i);
      o.on = !off && !shown.some(r => rect[0] < r[2] && rect[2] > r[0] && rect[1] < r[3] && rect[3] > r[1]);
      el.classList.toggle('off', !o.on);
      el.classList.toggle('on', p === chosen);
      if (behind) return;
      if (o.on) shown.push(rect);
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
    });
  }

  return {
    scene, cam, layer,
    home() { const h = homeOf(); Object.assign(goal, h, { az: nearAngle(h.az, ctl.az) }); select(null); },
    select,

    // A named view: { az, pol, dist, px, py, pz } round a pivot.

    view(w) { select(null); Object.assign(goal, { px: 0, py: 0, pz: 0 }, w, { az: nearAngle(w.az, ctl.az) }); },

    // Where the camera stands, for the guided tour (engine/onboard.js).

    look: () => ({ t: pivot.clone(), d: ctl.dist, a: ctl.az, p: ctl.pol }),

    // The orbit as it stands, and back, so a cancelled ride returns to the same view.

    save: () => ({ ...goal }),
    restore(s) { Object.assign(ctl, s); Object.assign(goal, s); arm = null; },

    // Takes over from a camera at pos, turned by quat, in the stop's coordinates, and holds that view: the orbit's
    // pivot is the point on the line of sight nearest the tether, and the view moves only when the visitor moves
    // it. The docked pod joins the station, and after a while it is lifted out of its berth into the station, which
    // frees the berth for the climbers behind it. Without a camera the view starts at home.

    enter(pos, quat, docked) {
      on = true;
      scene.add(body.group);
      body.group.position.set(0, 0, 0);
      body.group.visible = true;
      pod = docked ?? null; podT = 0;
      if (pod) { scene.add(pod); pod.position.set(0, body.dockY, 0); }
      cam.aspect = innerWidth / innerHeight;
      cam.updateProjectionMatrix();
      if (pos) {

        // The reach stretches to the home view's distance, which grows on a narrow screen, so a ride that ends at
        // home pivots on the tether.

        const reach = Math.max(L.reach[1], homeOf().dist * 1.2);
        v.set(0, 0, -1).applyQuaternion(quat);
        const flat = v.x * v.x + v.z * v.z, s = flat > 1e-4 ? clampN(-(pos.x * v.x + pos.z * v.z) / flat, L.reach[0], reach) : PIVOT;
        pivot.copy(pos).addScaledVector(v, s);
        v.copy(pos).sub(pivot);
        Object.assign(ctl, { px: pivot.x, py: pivot.y, pz: pivot.z, dist: s, pol: Math.acos(clampN(v.y / s, -1, 1)), az: Math.atan2(v.z, v.x) });
      } else Object.assign(ctl, homeOf());
      Object.assign(goal, ctl);
      arm = null;
      card.querySelector('.close').onclick = () => select(null, true);
      card.querySelector('.cmin').onclick = e => { e.currentTarget.textContent = card.classList.toggle('min') ? '+' : '–'; };
      listen(true);
      layer.hidden = false;
    },

    // Leaves the stop. A pod still waiting in its berth lets its lane go.

    exit() {
      on = false;
      select(null); open(null);
      listen(false);
      layer.hidden = true;
      pts.clear();
      if (pod) { body.hold(false, lastNow - since()); pod = null; }
    },
    resize() { cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); },

    // The exposure for the far scene's view: the body's eye adaptation, or Midway's. A body that hints at the
    // stars' opacity (the Castle, when the dark rock fills the view) raises the far scene's stars to it.

    exposure(view) {
      const e = body.exposure ? body.exposure(cam, view.sun) : THREE.MathUtils.lerp(1, .95, view.sun), hint = body.stars?.();
      if (typeof hint === 'number' && stars) stars.material.opacity = Math.max(stars.material.opacity, hint);
      return e;
    },

    // Steps the orbit and the stop. Returns the far scene's view, for the exposure.

    frame(dt, now) {
      lastNow = now;
      if (pod && (podT += dt) > POD_WAIT) {
        const { berth, hatch } = body.berths.down, u = Math.min(1, (podT - POD_WAIT) / 5);
        pod.position.y = berth + (hatch - berth) * u * u * (3 - 2 * u);
        if (u === 1) { pod.visible = false; pod = null; body.hold(false, now - since()); }
      }
      const k = 1 - Math.exp(-dt * 6);
      for (const key of Object.keys(ctl)) ctl[key] += (goal[key] - ctl[key]) * k;
      pivot.set(ctl.px, ctl.py, ctl.pz);
      v.set(Math.sin(ctl.pol) * Math.cos(ctl.az), Math.cos(ctl.pol), Math.sin(ctl.pol) * Math.sin(ctl.az));
      arm = armFor(v, ctl.dist, dt);
      cam.position.copy(v).multiplyScalar(arm).add(pivot);
      cam.up.copy(Y);
      cam.lookAt(pivot);
      cam.near = body.nearest ? clampN(Math.min(body.nearest(cam.position) * .3, arm * .3), .5, 400) : clampN(ctl.dist * .004, .5, 20);
      cam.updateProjectionMatrix();
      line.update(now);
      autoOpen();
      body.update(now - since(), dt, cam);
      const view = rock ? far.update(cam, alt + cam.position.y, cam.position.x, cam.position.z) : far.update(cam, alt + cam.position.y);
      if (on) place();
      return view;
    },
  };
}
