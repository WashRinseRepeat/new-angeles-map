// The Root's interior: the hall above the visitor floor, the well below it and the pods in both. It takes few draw calls:
// one mesh holds all solid and lit parts, with one more each for the floor, the glass and the dome, two each for the pods and the
// cargo pods, and one for what moves (gate.js). Local origin is the Root at ground level.
//
// inside(position, direction) tells whether a camera there sees the interior. While it does, the interior draws with the
// station house and the trains, and the city and the Root's outside sit out. The interior covers the hall, the well, the
// loops' terminal with the tunnels near it, and the Southwest Line's terminal. In that line's gatehouse the direction
// decides: a camera that faces the tether sees the interior and one that faces out sees the city, so either swap happens
// behind a closed curtain. view(true or false) forces it on or off, view('both') draws it together with the city, and
// view(null) goes back to the rule.
//
// The pods run on clock.js. A ride (beanstalk/board.js) brings its own clock and pod with ride(state), and ride(null)
// goes back to the map's clock and hides the interior until the map's next draw asks for it:
//   t        the timetable's time. The rider's pod leaves the gate at 0
//   alone    true keeps the timetable's other pods off the south face
//   bridge   how far the gangway reaches to the rider's pod, 0 to 1. Without it the timetable moves it
//   pod      the rider's pod (rider.js), or null

import { NEAR, camera, labels, scene } from '../../../../engine/render.js';
import { beanpod, litMaterial, lod } from '../pod.js';
import { EYE, houseFrame } from '../root-station.js';
import { CROWN, CUP, MIX, RING } from '../root-shape.js';
import { BACK, CELLAR, DEEP, DOME, FLOOR, HOLE, LOBBY, PIT, TAU, THROAT, kit, lamp, wallR } from './frame.js';
import { atlas } from './atlas.js';
import { shops } from './shops.js';
import { lobby } from './lobby.js';
import { dome } from './dome.js';
import { TOP, shell } from './shell.js';
import { LYING, well } from './well.js';
import { MOVERS, gate, movers } from './gate.js';
import { loops } from './loops.js';
import { pods, up } from './clock.js';
import { riderPod } from './rider.js';

const MAP_W = 1024, MAP_H = 512, MAP_Y = [FLOOR, THROAT];

export function interior(H, group, look) {
  const THREE = H.THREE, r = H.rng(6163), K = kit(), glass = kit();

  // The terminal's front comes from the station house's own frame, in local meters.

  const F = houseFrame();
  const house = F && (() => {
    const c = Math.cos(F.a), s = Math.sin(F.a), ox = F.p.x - group.position.x, oz = F.p.z - group.position.z, y = F.p.y - group.position.y;
    const at = (x, z) => [ox + c * x - s * z, oz + s * x + c * z], back = (x, z) => [c * (x - ox) + s * (z - oz), -s * (x - ox) + c * (z - oz)];
    return { at, back, y, a: F.a, x0: F.x0, w: F.half };
  })();
  const closed = a => house && [66, 70].some(q => { const [x, z] = house.back(Math.cos(a) * q, Math.sin(a) * q); return x > -6 && Math.abs(z) < house.w + 3.6; });

  const way = (a, q) => { if (!house) return false; const [x, z] = house.back(Math.cos(a) * q, Math.sin(a) * q); return x > -6 && Math.abs(z) < house.w - .3; };
  if (house) for (let x = 0; x < 68; x += 9) for (const z of [-7, 7]) { const [lx, lz] = house.at(x, z); lamp(lx, house.y + 9, lz, [1, .86, .68], .42, 9); }

  // What the polished floor reflects: a small picture of the wall, angle across and height up.

  const seen = document.createElement('canvas'); seen.width = MAP_W; seen.height = MAP_H;
  const sg = seen.getContext('2d'), gamma = v => Math.round(255 * Math.min(1, v) ** (1 / 2.2));
  sg.fillStyle = 'rgb(38,38,44)'; sg.fillRect(0, 0, MAP_W, MAP_H);
  const glint = (a0, a1, y0, y1, c) => {
    const u = a => (a / TAU) * MAP_W, v = y => MAP_H * (1 - (y - MAP_Y[0]) / (MAP_Y[1] - MAP_Y[0])), x = ((u(a0) % MAP_W) + MAP_W) % MAP_W, w = u(a1) - u(a0);
    sg.fillStyle = `rgb(${c.map(q => gamma(q * .5)).join(',')})`;
    for (const o of [0, -MAP_W]) sg.fillRect(x + o, v(y1), w, Math.max(1, v(y0) - v(y1)));
  };

  shell(K, glass, r, { house, glint });
  shops(K, glass, r, { closed, way, glint });
  lobby(K, glass, r);
  well(K, r, TOP);
  gate(K, glass, house);
  loops(K, glass, r, look.tunnels.openings);

  // ---------- materials ----------
  // The light is baked into the corners, so the shader only adds a thin haze with distance.

  const HAZE = 'vec3 haze(vec3 c, float d){ return mix(c, vec3(.016, .02, .032), 1. - exp(-min(d, 420.) / 700.)); }', map = { value: atlas(H) };

  // The throat's lights dim to half as a rider rises to them, so their glow does not cover the view up close.

  const plain = new THREE.ShaderMaterial({
    uniforms: { map },
    vertexShader: `attribute vec3 color; varying vec3 vC; varying vec2 vT; varying float vD;
      void main(){
        vec4 e = modelViewMatrix * vec4(position, 1.);
        vC = color; vT = uv; vD = length(e.xyz); gl_Position = projectionMatrix * e;
        if (position.y > ${(THROAT - .5).toFixed(1)}) vC *= mix(.5, 1., smoothstep(4., 56., (modelMatrix * vec4(position, 1.)).y - cameraPosition.y));
      }`,
    fragmentShader: `uniform sampler2D map; varying vec3 vC; varying vec2 vT; varying float vD; ${HAZE}
      void main(){ gl_FragColor = vec4(haze(vC * texture2D(map, vT).rgb, vD), 1.); }`,
  });
  const pane = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute vec3 color; varying vec3 vC, vP; void main(){ vC = color; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec3 vC, vP; void main(){ gl_FragColor = vec4(vC * .5, 1.); }',
  });

  // The visitor floor is polished stone. A ray off it meets the wall's curve, and the small picture gives the color there.

  const wall = new THREE.CanvasTexture(seen);
  wall.colorSpace = THREE.SRGBColorSpace; wall.wrapS = THREE.RepeatWrapping; wall.anisotropy = 4;
  const polished = new THREE.ShaderMaterial({
    uniforms: { wall: { value: wall }, eye: { value: new THREE.Vector3() }, house: { value: house ? new THREE.Vector4(...house.at(0, 0), Math.cos(house.a), Math.sin(house.a)) : new THREE.Vector4(0, 0, 0, 0) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform sampler2D wall; uniform vec3 eye; uniform vec4 house; varying vec3 vP; ${HAZE}

      // The wall's curve less 2 m, as wallR in frame.js. It leaves out the cup, which no reflection reaches.

      float radius(float y){
        if (y > ${LOBBY.y1.toFixed(1)}) return 25. + 11. * pow(max(0., 1. - max(0., y - ${RING.y1.toFixed(1)}) / 235.), 1.6);
        if (y > ${LOBBY.y0.toFixed(1)}) return ${(LOBBY.wall - 2).toFixed(1)};
        float u = max(0., 1. - y / 337.5), v = max(0., 1. - y / 110.);
        return max(28., ${MIX.toFixed(2)} * (26. + 70. * u * sqrt(u)) + ${(1 - MIX).toFixed(2)} * (32. + 18. * max(0., 1. - y / 337.) + 44. * v * v) - 7.);
      }
      float line(float d, float w){ float px = fwidth(d), W = max(w, px); return (1. - smoothstep(W * .5, W * 1.2, abs(d))) * w / W; }
      vec3 bounce(vec3 p, vec3 v){
        float b = dot(p.xz, v.xz), a = max(dot(v.xz, v.xz), 1e-4), R = 62., t = 0.;
        for (int i = 0; i < 4; i++) { t = (-b + sqrt(max(0., b * b - a * (dot(p.xz, p.xz) - R * R)))) / a; R = radius(min(${CUP.toFixed(1)}, p.y + v.y * t)); }
        vec3 q = p + v * t; float ang = atan(q.z, q.x) / ${TAU.toFixed(6)};
        vec3 c = textureLod(wall, vec2(ang, (q.y - ${MAP_Y[0].toFixed(1)}) / ${(MAP_Y[1] - MAP_Y[0]).toFixed(1)}), 2.7).rgb * 2.;

        // The tether's two cables stand in the reflection as soft blue lines.

        vec2 n = normalize(v.xz);
        for (int s = -1; s < 2; s += 2) { vec2 m = vec2(float(s) * 5.9, 0.) - p.xz; float d = abs(m.x * n.y - m.y * n.x); c += vec3(.35, 1.4, 2.2) * exp(-d * d * 3.) * step(0., dot(m, n)) * .8; }
        return c;
      }
      void main(){
        float q = length(vP.xz), ang = atan(vP.z, vP.x);

        // The terminal's ramp takes the floor's place in front of its platforms.

        vec2 h = vP.xz - house.xy;
        if (dot(h, house.zw) > -4.6 && abs(dot(h, vec2(-house.w, house.z))) < 9.9 && dot(house.zw, house.zw) > .5) discard;

        // Pale rings and rays inlaid in brown stone, with a seam every 4 m.

        float seam = max(line(abs(fract(q / 4.) - .5) * 4., .05), line(abs(fract(ang * 24. / 3.14159 + .5) - .5) * q * .1309, .05));
        float inlay = max(max(line(q - 35., .22), line(q - 58., .22)), line(abs(fract(ang * 8. / 3.14159) - .5) * q * .3927, .16) * step(35., q) * step(q, 58.));
        float slab = fract(sin(floor(q / 4.) * 12.7 + floor(ang * 24. / 3.14159 + .5) * 78.2) * 43758.5);
        vec3 stone = mix(vec3(.052, .04, .031), vec3(.07, .055, .043), slab) * (1. - .45 * seam) * (.75 + .5 * smoothstep(74., 40., q));
        stone = mix(stone, vec3(.5, .39, .26), inlay * .8);
        vec3 v = normalize(vP - eye), m = vec3(v.x, -v.y, v.z);
        float g = pow(1. - max(0., m.y), 3.);
        vec3 c = stone + bounce(vP, m) * (.06 + .55 * g) * smoothstep(.98, .8, m.y) * (1. - .5 * seam);
        gl_FragColor = vec4(haze(c, distance(eye, vP)), 1.);
      }`,
  });

  // ---------- meshes ----------

  const box = new THREE.Group(), mesh = (g, m) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; box.add(o); return o; };
  mesh(K.geometry(THREE), plain);
  mesh(glass.geometry(THREE), pane).renderOrder = 1;
  const floor = mesh(new THREE.RingGeometry(HOLE + 1, wallR(FLOOR) + 1.6, 96, 3).rotateX(-Math.PI / 2).translate(0, FLOOR, 0), polished);
  const local = new THREE.Vector3();
  floor.onBeforeRender = (q, s, cam) => { polished.uniforms.eye.value.copy(floor.worldToLocal(local.setFromMatrixPosition(cam.matrixWorld))); };

  const glassDome = dome(THREE);
  box.add(glassDome.mesh);

  // ---------- pods ----------
  // The map's night light would leave their hulls black, so they take the hall's: warm from the side, cool from below.

  const hull = new THREE.ShaderMaterial({
    vertexShader: 'attribute vec3 color; varying vec3 vC, vN; varying float vD; void main(){ vC = color; vN = mat3(instanceMatrix) * normal; vec4 e = modelViewMatrix * instanceMatrix * vec4(position, 1.); vD = length(e.xyz); gl_Position = projectionMatrix * e; }',
    fragmentShader: `varying vec3 vC, vN; varying float vD; ${HAZE}
      void main(){
        vec3 n = normalize(vN);
        vec3 light = mix(vec3(.2, .26, .34), vec3(.52, .44, .36), n.y * .5 + .5) * (.7 + .3 * dot(n, vec3(.6, 0., .8)));
        gl_FragColor = vec4(haze(vC * light, vD), 1.);
      }`,
  });
  const inst = (g, m, n) => { const o = new THREE.InstancedMesh(g, m, n); o.frustumCulled = false; box.add(o); return o; };
  const lamps = litMaterial({ fog: false, color: 0xb4b4b4 }), MAX = 8, body = inst(look.climber.body, hull, MAX), lit = inst(look.climber.lit, lamps, MAX), M = new THREE.Matrix4();
  lod([body, lit], look.climber, look.climberFar);
  const Q = new THREE.Quaternion(), P = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), S = new THREE.Vector3(), E = new THREE.Euler(0, 0, 0, 'YZX'), tint = new THREE.Color();

  // A moving box takes its color per instance. One brighter than 1 is a light.

  const moving = inst(new THREE.BoxGeometry(1, 1, 1), new THREE.ShaderMaterial({
    vertexShader: 'varying vec3 vC, vN; varying float vD; void main(){ vC = instanceColor; vN = normalize(mat3(instanceMatrix) * (normal / vec3(dot(instanceMatrix[0], instanceMatrix[0]), dot(instanceMatrix[1], instanceMatrix[1]), dot(instanceMatrix[2], instanceMatrix[2])))); vec4 e = modelViewMatrix * instanceMatrix * vec4(position, 1.); vD = length(e.xyz); gl_Position = projectionMatrix * e; }',
    fragmentShader: `varying vec3 vC, vN; varying float vD; ${HAZE}
      void main(){ vec3 light = mix(vec3(.2, .26, .34), vec3(.62, .52, .42), vN.y * .5 + .5); gl_FragColor = vec4(haze(max(max(vC.r, vC.g), vC.b) > 1. ? vC : vC * light, vD), 1.); }`,
  }), MOVERS);
  let n = 0;
  const put = (x, y, z, w, h, d, turn, c, tilt = 0) => { M.compose(P.set(x, y, z), Q.setFromEuler(E.set(0, turn, tilt)), S.set(w, h, d)); moving.setMatrixAt(n, M); moving.setColorAt(n++, tint.setRGB(...c)); };
  const rider = riderPod(H, { ...look.climber, hull });
  box.add(rider.group);
  let ride = null;
  const place = now => {
    const t = ride?.t ?? now, list = pods(t).filter(([y, face]) => !ride || face < 0 || !(ride.alone || Math.abs(y - up(t)) < .01));
    rider.place(ride?.pod ?? null);
    body.count = lit.count = Math.min(MAX, list.length);
    list.forEach(([y, face, s], i) => { if (i < MAX) { M.compose(P.set(0, y, 0), Q.setFromAxisAngle(UP, face > 0 ? 0 : Math.PI), S.setScalar(s)); body.setMatrixAt(i, M); lit.setMatrixAt(i, M); } });

    // The dome's iris opens for each pod within 260 m of it.

    let far = Infinity;
    for (const y of [...list.map(p => p[0]), ride?.pod?.y ?? -Infinity]) far = Math.min(far, Math.abs(y - 10 - CROWN - DOME.port));
    glassDome.open(1 - THREE.MathUtils.smoothstep(far, 110, 260));
    n = 0; movers(t, put, ride?.bridge);
    for (const a of [body.instanceMatrix, lit.instanceMatrix, moving.instanceMatrix, moving.instanceColor]) a.needsUpdate = true;
  };
  place(0);
  const near = beanpod({ kind: 'cargo' }), far = beanpod({ kind: 'cargo', detail: 'far' }), cargo = [inst(far.body, hull, LYING.length), inst(far.lit, lamps, LYING.length)];
  lod(cargo, near, far, 60);
  // A lying pod turns its two arms down into its cradle.

  LYING.forEach(([x, y, z, a], i) => { M.makeBasis(UP, P.set(Math.cos(a), 0, Math.sin(a)), S.crossVectors(UP, P)).setPosition(x, y, z); for (const c of cargo) c.setMatrixAt(i, M); });

  box.visible = false;
  group.add(box);

  // ---------- visibility ----------

  let force = null, now = 0, close = null;
  const _d = new THREE.Vector3(), out = house ? [Math.cos(house.a), Math.sin(house.a)] : null;
  const inside = (p, dir) => {
    const x = p.x - group.position.x, y = p.y - group.position.y, z = p.z - group.position.z, q = Math.hypot(x, z);
    if (y > PIT && y < TOP && q < (y < FLOOR ? BACK : wallR(y) + 3)) return true;
    if (y < CELLAR.top && y > DEEP && q < (y > PIT ? CELLAR.r : HOLE)) return true;
    if (!house || y < FLOOR - 1 || y > house.y + 11) return false;
    const [u, v] = house.back(x, z);
    return Math.abs(v) < house.w && u > -6 && u < (dir && dir.x * out[0] + dir.z * out[1] > 0 ? EYE[0] : EYE[1]);
  };
  const seesIt = cam => force ?? (inside(cam.position, cam.getWorldDirection(_d)) || look.tunnels.near());
  const gone = [], hide = o => { if (o && o.visible) { o.visible = false; gone.push(o); } };

  // The trains and the loops' tracks carry userData.under and draw with the interior, as do the tunnels when the camera is
  // below ground. The station house draws from the height of its floor up. The searchlights draw near the crown's opening,
  // where a ride looks up at them.

  const stay = new Set([box, look.tunnels.tunnel, look.tunnels.mouths]), shown = new Set(look.shown);
  const before = scene.onBeforeRender, after = scene.onAfterRender;
  scene.onBeforeRender = function (q, s, cam, ...rest) {
    before.call(this, q, s, cam, ...rest);
    if (cam !== camera) return;
    box.visible = seesIt(cam);
    if (!box.visible) return;
    place(now);
    if (force === 'both') return;
    labels.domElement.style.visibility = 'hidden';
    const y = cam.position.y - group.position.y, high = y > FLOOR - 12, sky = y > TOP - 40;
    for (const o of scene.children) if (!o.isLight && !o.userData.under && o !== group) hide(o);
    for (const o of group.children) if (!stay.has(o) && !look.keep.has(o) && !(high && shown.has(o)) && !(sky && o === look.beams)) hide(o);
  };
  scene.onAfterRender = function (...a) {
    for (const o of gone) o.visible = true;
    gone.length = 0;
    after.apply(this, a);
  };
  return {
    group: box, inside, covers: (p, dir) => inside(p, dir) || look.tunnels.covers(p), place, view: v => { force = v; }, ride: st => { ride = st; if (!st) box.visible = false; }, triangles: K.count() + glass.count(),

    // A camera in the interior stands close to rails and walls, so the near plane comes in to .2 m and goes back after.
    // With the city in view as well, nothing is closer than 4 m, and the city's depth needs the near plane out there.

    update(t) {
      now = t;
      const near = force !== 'both' && seesIt(camera);
      if (near && NEAR.floor > .2) { close = NEAR.floor; NEAR.floor = .2; } else if (!near && close) { if (NEAR.floor === .2) NEAR.floor = close; close = null; }
      if (force === 'both') NEAR.floor = Math.max(NEAR.floor, 4);
    },
  };
}
