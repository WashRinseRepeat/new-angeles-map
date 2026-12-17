// Haas Arcology, the Talon crown. A dark pearl bell flares into the surf and tapers 600 m to a flat roof.
// Eighteen knife ribs run up the bell and rise 65 m past the roof as claws round a sunken hopper pad, their
// tops and claws edged in violet. Light shows only in the slots between the ribs. The build runs in the site's local frame.

import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { S as ES } from '../../../engine/state.js';

const TAU = Math.PI * 2, HT = 600, N = 18, LIT = .75 * HT, DECK = 3.2;
const R = t => 46 + 52 * (1 - t) + 72 * Math.exp(-t / .18), RT = R(1), FOOT = R(0);
const VIOLET = [.62, .35, 1.15], EDGE = [.55, .18, 1.2], RED = [2.2, .1, .06], COLD = [1.5, 1.6, 1.8];
const PIER = [.08, .085, .095], APRON = [.1, .1, .11], GUN = [.05, .05, .06], GATE = [FOOT + 58, FOOT + 83];
const S = {};

// The rib's outer edge from the foot to the roof, then the claw curling inward to its tip.

const RIB_T = Array.from({ length: 49 }, (_, k) => (k / 48) ** 1.35);
const ribOut = () => RIB_T.map((t, k) => [R(t) + 4.5 * (1 - .4 * t), k ? t * HT : -12]);
const clawOut = () => Array.from({ length: 20 }, (_, k) => {
  const s = (k + 1) / 20;
  return [RT + 2.7 - RT * .26 * s ** 1.7 - 2.7 * s, HT + 75 * s - 10 * s ** 3];
});

// Skin: near-black pearl with a sheen at the rim. Windows by zone show only near the slots between the ribs,
// where broken cold-white strips run up the tower. Eight thin bands carry gaps with short offset stubs. A lit
// lobby faces the land. Strips, bands and mullions keep about a pixel and dim as they widen, so far views hold.

const SKIN_VS = `
  varying vec3 vP, vW, vN;
  void main() {
    vP = position;
    vec4 w = modelMatrix * vec4(position, 1.);
    vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;
const SKIN_FS = FOG => `
  uniform vec2 uLand; uniform float uLobby; uniform vec3 uAccent, uLightDir, uLightCol, uLightK;
  varying vec3 vP, vW, vN;
  ${FOG}
  const float HT = ${HT.toFixed(1)};
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float R(float t) { return 46. + 52. * (1. - t) + 72. * exp(-t / .18); }
  void main() {
    if (vW.y > uClipTop) discard;
    vec3 p = vP, n = normalize(vN + 1e-6), V = normalize(cameraPosition - vW);
    float t = p.y / HT, r = length(p.xz), side = dot(p.xz, uLand) / max(r, 1.);
    float lit = uLightK.x + uLightK.y * max(n.y, 0.) + uLightK.z * max(dot(n, normalize(uLightDir)), 0.);
    vec3 col = vec3(.014, .015, .019) * lit * uLightCol;
    col += pow(1. - max(dot(n, V), 0.), 3.) * vec3(.03, .035, .05);
    col += vec3(.03, .02, .024) * pow(clamp(1. - t, 0., 1.), 3.) * (.4 + .6 * max(side, 0.));
    if (r < 2. || t > 1.002 || n.y > .85) { gl_FragColor = vec4(fogged(col, vW), 1.); return; }

    // The angle never meets atan(0, 0), whose NaN would bloom into a black box. Pixel sizes come from
    // position derivatives, which stay smooth across the angle's seam.

    float a = atan(p.z, abs(p.x) < 1e-3 ? 1e-3 : p.x), u = a / 6.2832 + .5;
    float px = length(fwidth(p.xz)) + 1e-4, arc = 6.2832 * r;

    // Windows: housing low and warm, labs cold and sparse in late-working clusters, the executives nearly dark.

    float fy = p.y / 4.2, fl = floor(fy), rf = R(clamp((fl + .5) * 4.2 / HT, 0., 1.));
    float nB = floor(6.2832 * rf / 3.6), bx = u * nB, bay = floor(bx);
    float pLit = t < .16 ? .12 : t < .8 ? .035 : .018;
    vec3 wc = t < .16 ? vec3(1., .76, .48) : vec3(.72, .86, 1.);
    float grp = hash(vec2(floor(fl / 3.), floor(bay / 7.)) + 7.1);
    float on = step(hash(vec2(fl, bay)), pLit * (grp > .85 ? 4.5 : .5));
    vec2 c = vec2(fract(bx), fract(fy));
    float m = step(.18, c.x) * step(c.x, .82) * step(.24, c.y) * step(c.y, .76);
    float aa = smoothstep(.3, .9, max(fwidth(fy), px * nB / arc));
    float win = mix(on * m, pLit * 1.1 * .36, aa);

    // Slots: broken vertical strips midway between the ribs, and the windows within 40% of a slot.

    float cu = u * ${N}., s = abs(fract(cu) - .5), sl = s * arc / ${N}.;
    float hw0 = .035 * arc / ${N}., hw = max(hw0, .75 * px);
    float strip = (1. - smoothstep(hw - .5 * px, hw + .5 * px, sl)) * sqrt(hw0 / hw);
    strip *= mix(step(hash(vec2(fl, floor(cu))), .55) * step(.12, fract(fy)), .48, aa);
    col += vec3(.85, .92, 1.1) * strip * .75 + wc * win * step(s, .2) * .22;

    // Bands: eight levels. Some have a gap with a short stub set 3 m higher.

    float bs = HT / 9., k = floor(p.y / bs + .5), hb = hash(vec2(k, 3.3));
    float da = mod(a - hb * 6.2832 + 9.4248, 6.2832) - 3.1416;
    bool gap = hb < .45 && abs(da) < .55, stub = gap && abs(da - .1) < .22;
    float yb = k * bs + (stub ? 3.2 : 0.), fw = fwidth(p.y), w = max(.5, fw);
    float band = (1. - smoothstep(w * .5, w, abs(p.y - yb))) * (.5 / w) * (gap && !stub ? 0. : 1.) * step(.5, k) * step(k, 8.5);
    col += mix(vec3(1.), uAccent, .2) * band * 1.4;

    // Lobby: a lit ring of glass doors on the land side at the causeway's deck level, behind mullions. Where the
    // causeway meets the bell, a taller portal of cold glass opens under a violet lintel.

    float ac = abs(p.x * uLand.y - p.z * uLand.x), ly = p.y - uLobby;
    if (ly > .6 && ly < 4.8) {
      float mf = px * 190. / arc, mull = mix(step(.14, fract(u * 190.)), .86, smoothstep(.3, .9, mf));
      col += vec3(1., .88, .7) * .75 * mull * smoothstep(.1, .5, side) * step(12.6, ac);
    }
    if (side > 0. && ac < 12.6 && ly > .2 && ly < 12.6) {
      float pm = mix(step(.1, fract(ac / 2.4)), .9, smoothstep(.3, .9, px / 2.4));
      col = ac > 12. || ly > 12. ? uAccent * 1.2 : col + vec3(.8, .88, 1.05) * .6 * pm * (.6 + .4 * smoothstep(12., 2., ly));
    }
    gl_FragColor = vec4(fogged(col, vW), 1.);
  }`;

// Ribs: dark metal with a sheen at grazing angles. aEdge is up to 1 on the lit part of the outer edge and 0
// elsewhere, so the violet edge light washes a little way down each blade's flank.

const RIB_VS = `
  attribute float aEdge;
  varying vec3 vW, vN; varying float vE;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.);
    vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vE = aEdge;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;
const RIB_FS = FOG => `
  uniform vec3 uEdge, uLightDir, uLightCol, uLightK;
  varying vec3 vW, vN; varying float vE;
  ${FOG}
  void main() {
    if (vW.y > uClipTop) discard;
    vec3 n = normalize(vN + 1e-6), V = normalize(cameraPosition - vW);
    float lit = uLightK.x + uLightK.y * max(n.y, 0.) + uLightK.z * max(dot(n, normalize(uLightDir)), 0.);
    vec3 col = vec3(.012, .013, .017) * lit * uLightCol + pow(1. - abs(dot(n, V)), 4.) * vec3(.02, .02, .035);
    col += uEdge * vE * vE * vE * .3;
    gl_FragColor = vec4(fogged(col, vW), 1.);
  }`;

// Lamps: camera-facing dots that keep a few pixels across at any range. aLamp is (size m, kind, phase, floor px).
// Kind 0 burns steady, 1 blinks red like an air beacon, 2 runs in the pad's chase ring of 64.

const LAMP_VS = `
  attribute vec4 aLamp; attribute vec3 aCol;
  uniform float uTime, uPx;
  varying vec3 vCol, vW; varying vec2 vQ;
  void main() {
    vec4 c = modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.), v = viewMatrix * c;
    float px = max(1., -v.z) * uPx * 2. / projectionMatrix[1][1], size = max(aLamp.x, aLamp.w * px);
    float b = 1., k = aLamp.y;
    if (k > .5 && k < 1.5) b = step(fract((uTime + aLamp.z) / 1.6), .16);
    if (k > 1.5) { float d = mod(uTime * 22. - aLamp.z, 64.); b = max(0., 1. - d / 7.) * 1.6 + .12; }
    vCol = mix(aCol, vec3(1.), k > 1.5 ? clamp(b - 1., 0., 1.) * .6 : 0.) * b * sqrt(aLamp.x / size);
    vW = c.xyz; vQ = position.xy * 2.;
    v.xy += position.xy * size;
    gl_Position = projectionMatrix * v;
  }`;
const LAMP_FS = `
  uniform float uFogNear, uFogFar, uClipTop;
  varying vec3 vCol, vW; varying vec2 vQ;
  void main() {
    float d = dot(vQ, vQ);
    if (d > 1. || vW.y > uClipTop) discard;
    float f = 1. - smoothstep(uFogNear, uFogFar * 1.4, distance(cameraPosition, vW));
    gl_FragColor = vec4(vCol * (1. - d) * (1. - d) * f * 1.6, 1.);
  }`;

export function talon(H, { seaward, toW, yacht }) {
  const { THREE, U, beam, glow, prop, put, pool, GLOWS } = H;
  const v2 = new THREE.Vector2(), uPx = { value: .001 };

  // A lamp set as one instanced mesh of quads. list holds [x, y, z, size, kind, phase, floor, rgb].

  const lampMat = new THREE.ShaderMaterial({
    uniforms: { uTime: U.uTime, uFogNear: U.uFogNear, uFogFar: U.uFogFar, uClipTop: U.uClipTop, uPx },
    vertexShader: LAMP_VS, fragmentShader: LAMP_FS,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const lamps = list => {
    const geo = new THREE.PlaneGeometry(1, 1), n = list.length, A = new Float32Array(n * 4), C = new Float32Array(n * 3);
    list.forEach(([, , , size, kind, ph, fl, rgb], i) => { A.set([size, kind, ph, fl], i * 4); C.set(rgb, i * 3); });
    geo.setAttribute('aLamp', new THREE.InstancedBufferAttribute(A, 4));
    geo.setAttribute('aCol', new THREE.InstancedBufferAttribute(C, 3));
    const m = new THREE.InstancedMesh(geo, lampMat, n), mm = new THREE.Matrix4();
    list.forEach(([x, y, z], i) => m.setMatrixAt(i, mm.makeTranslation(x, y, z)));
    m.userData.noTile = true; m.frustumCulled = false; m.renderOrder = 2;
    m.onBeforeRender = renderer => { uPx.value = 1 / renderer.getDrawingBufferSize(v2).y; };
    return m;
  };

  // Hopper: the city's hover car, three times the size. Dark parts take light, bright parts glow.

  const HOP = 3, parts = H.SETTING.transport.hover.parts.map(([w, h, l, x, y, z, rgb]) => [w * HOP, h * HOP, l * HOP, x * HOP, y * HOP, z * HOP, rgb]);
  const bright = rgb => Math.max(...rgb) > .5;
  const hopperGeo = keep => {
    const geos = parts.filter(p => bright(p[6]) === keep).map(([w, h, l, x, y, z, rgb]) => {
      const g = new THREE.BoxGeometry(w, h, l).translate(x, y, z), c = keep ? rgb : rgb.map(v => v * 2.4);
      g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => c).flat(), 3));
      return g;
    });
    return mergeGeometries(geos);
  };

  return {
    build(x, z, w, d, st, r) {

      // The bell stands 245 m off the shore point, so its foot stands in the water about 120 m short of the
      // nearest city lot. A causeway runs from its land-side foot to the coast street.

      const [wx, wz] = toW(0, 0), C = seaward(wx, wz, 245), cx = C.x, cz = C.z, lu = -C.u, lv = -C.v;
      const add = (geo, mat, y = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(cx, y, cz); H.decor.add(m); return m; };
      const L = [];

      // Decor stands on the ground at the site's centre, gy, but put() adds the ground under each part. Tower parts
      // therefore go in at world heights with S.ABS set, through at(angle, radius, local y).

      const gy = H.decor.position.y, abs = ES.ABS;
      const at = (a, rr, y) => [cx + Math.cos(a) * rr, y + gy, cz + Math.sin(a) * rr];
      const loc = (a, rr, y) => [cx + Math.cos(a) * rr, y, cz + Math.sin(a) * rr];
      ES.ABS = true;

      // Body: one lathe from below the sea to the roof lip, then a shallow dish to the centre.

      const prof = [[FOOT + .01, -14]];
      for (let k = 0; k <= 110; k++) { const t = (k / 110) ** 1.35; prof.push([R(t), t * HT]); }
      prof.push([RT, HT + .5], [0, HT - 1.5]);
      const fog = { uFog: U.uFog, uFogNear: U.uFogNear, uFogFar: U.uFogFar, uMist: U.uMist, uMistBase: U.uMistBase, uClipTop: U.uClipTop };
      const skin = new THREE.ShaderMaterial({
        uniforms: { ...fog, uLightDir: U.uLightDir, uLightCol: U.uLightCol, uLightK: U.uLightK,
          uLand: { value: new THREE.Vector2(lu, lv) }, uLobby: { value: DECK - gy }, uAccent: { value: new THREE.Color(...VIOLET) } },
        vertexShader: SKIN_VS, fragmentShader: SKIN_FS(H.FOG_GLSL),
      });
      add(new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 180), skin);

      // Ribs and claws: knife blades 2.4 m thick, sunk 1 m into the skin, merged into one mesh, from the foot to
      // the claw tips. A violet light strip runs along each outer edge over the top quarter of the body and the
      // whole claw. Below that the ribs stay dark. aEdge fades the flank wash in over the strip's first 40 m.

      const out = ribOut(), claw = clawOut(), edge = [...out, ...claw].filter(([, y]) => y >= LIT), geos = [];
      const wash = (x, y) => edge.some(([ex, ey]) => Math.abs(ex - x) + Math.abs(ey - y) < .01) ? Math.min(1, (y - LIT) / 40) : 0;
      const inner = Array.from({ length: 19 }, (_, k) => { const s = (19 - k) / 20; return [RT - 1 - RT * .2 * s ** 1.4, HT + 60 * s]; });
      const back = [...RIB_T].reverse().map((t, k) => [R(t) - 1, k < 48 ? t * HT : -12]);
      for (let i = 0; i < N; i++) {
        const a = i / N * TAU, sh = new THREE.Shape();
        sh.moveTo(...back[back.length - 1]);
        for (const [x, y] of [...out, ...claw, ...inner, ...back]) sh.lineTo(x, y);
        const geo = new THREE.ExtrudeGeometry(sh, { depth: 2.4, bevelEnabled: false, curveSegments: 1 }), P = geo.attributes.position;
        geo.setAttribute('aEdge', new THREE.Float32BufferAttribute(Array.from({ length: P.count }, (_, j) => wash(P.getX(j), P.getY(j))), 1));
        geos.push(geo.translate(0, 0, -1.2).rotateY(-a));
        for (let k = 1; k < edge.length; k++) {
          const [x0, y0] = edge[k - 1], [x1, y1] = edge[k], dl = Math.hypot(x1 - x0, y1 - y0), nx = (y1 - y0) / dl, ny = -(x1 - x0) / dl;
          const ex = (x1 - x0) / dl * .2, ey = (y1 - y0) / dl * .2;
          beam(at(a, x0 + nx * .1 - ex, y0 + ny * .1 - ey), at(a, x1 + nx * .1 + ex, y1 + ny * .1 + ey), .6, EDGE, 'glow');
        }
        const [tx, ty] = claw[claw.length - 1];
        L.push([...loc(a, tx - .6, ty + 1.6), 1.8, 1, (i % 2) * .05, 3.5, RED]);
      }
      const ribMat = new THREE.ShaderMaterial({
        uniforms: { ...fog, uLightDir: U.uLightDir, uLightCol: U.uLightCol, uLightK: U.uLightK, uEdge: { value: new THREE.Color(...EDGE) } },
        vertexShader: RIB_VS, fragmentShader: RIB_FS(H.FOG_GLSL),
      });
      add(mergeGeometries(geos), ribMat);

      // Pad: a dark deck, the painted HB decal 15 cm above it, a violet rim sunk in its side, chasing lights in
      // violet and white round the edge and four red blinkers.

      const py = HT - .2, pr = RT - 11, top = py + 2.5;
      const deck = new THREE.MeshStandardMaterial({ color: 0x101216, metalness: .4, roughness: .6 });
      add(new THREE.CylinderGeometry(pr, pr, 2.5, 96), deck, py + 1.25);
      const decal = H.canvasTexture(512, 512, g => {
        g.fillStyle = '#121419'; g.fillRect(0, 0, 512, 512);
        g.strokeStyle = 'rgba(230,235,245,.55)'; g.lineWidth = 6; g.setLineDash([22, 16]);
        g.beginPath(); g.arc(256, 256, 236, 0, 7); g.stroke(); g.setLineDash([]);
        g.strokeStyle = 'rgba(200,170,255,.5)'; g.lineWidth = 14; g.beginPath(); g.arc(256, 256, 150, 0, 7); g.stroke();
        g.fillStyle = 'rgba(220,230,250,.55)'; g.font = 'bold 120px "Avenir Next Condensed", "Arial Narrow", sans-serif';
        g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('HB', 256, 262);
      });
      add(new THREE.CircleGeometry(pr - .6, 96).rotateX(-Math.PI / 2), H.layer(new THREE.MeshBasicMaterial({ map: decal, color: 0x6a6f7a }), 1), top + .15);
      for (let k = 0; k < 48; k++) beam(at(k / 48 * TAU, pr + .1, py + 1.7), at((k + 1) / 48 * TAU, pr + .1, py + 1.7), .7, VIOLET.map(v => v * .82), 'glow');
      for (let k = 0; k < 64; k++) L.push([...loc(k / 64 * TAU, pr - 1.6, top + .8), .9, 2, k, 2, [.8, .55, 1.3]]);
      for (let q = 0; q < 4; q++) L.push([...loc(q * Math.PI / 2 + Math.PI / 4, pr + 1, top + 1), 1.4, 1, .8, 2.5, RED]);

      // A hopper parked on the pad, as static parts.

      const park = [cx + pr * .4, top + 1.6 + gy, cz - pr * .15], ph = 2.2, c = Math.cos(ph), s = Math.sin(ph);
      for (const [w, h, l, x, y, z, rgb] of parts) {
        const px = park[0] + x * c + z * s, pz = park[2] - x * s + z * c;
        if (bright(rgb)) glow(px, park[1] + y, pz, w, h, l, rgb, ph);
        else prop('box', px, park[1] + y, pz, w, h, l, rgb.map(v => v * 2.4), ph);
      }
      // Causeway: a 20 m deck at DECK from inside the bell's foot to the coast street, on piers every 22 m, with low
      // parapets, cold lamps every 20 m and a violet line along both edges. A forecourt apron 10 cm below the deck
      // holds the gate: a gatehouse, barrier arms, retractable bollards and two autogun turrets facing the land.
      // P(q, c) is q metres from the tower's axis toward the land and c across; parts turned by RY face the land.

      const P = (q, c) => [cx + lu * q - lv * c, cz + lv * q + lu * c], RY = Math.atan2(lu, lv), q0 = FOOT - 2;
      const pt = (q, c, y) => { const [x, z] = P(q, c); return [x, y + gy, z]; };
      const box = (q, c, y0, y1, w, l, rgb) => prop('box', ...pt(q, c, (y0 + y1) / 2), w, y1 - y0, l, rgb, RY);
      const line = (q1, c1, q2, c2, y, rgb, t = .35) => beam(pt(q1, c1, y), pt(q2, c2, y), t, rgb, 'glow');
      const lamp = (q, c, y) => {
        prop('cyl', ...pt(q, c, y + 2.45), .25, 5.1, .25, PIER, RY);
        glow(...pt(q, c, y + 5.27), .7, .2, .7, COLD);
        const [x, z] = P(q, c);
        L.push([x, y + 5.4 - gy, z, 1, 0, 0, 2.5, COLD]);
      };
      const [g0, end] = GATE;
      box((q0 + end) / 2, 0, DECK - 1.2, DECK, 20, end - q0, PIER);
      for (let q = q0 + 12; q < g0; q += 22) box(q, 0, -5, DECK - .9, 16, 3, PIER);
      for (const sd of [-1, 1]) {
        box((q0 + g0) / 2, sd * 9.6, DECK - .2, DECK + 1, .5, g0 - q0, PIER);
        line(q0, sd * 10.12, g0 - .12, sd * 10.12, DECK - .6, VIOLET);
        line(g0 - .12, sd * 10, g0 - .12, sd * 22.12, DECK - .6, VIOLET);
        line(g0 - .12, sd * 22.12, end, sd * 22.12, DECK - .6, VIOLET);
        for (let q = q0 + 8; q < g0; q += 20) lamp(q, sd * 9.6, DECK + 1);
        lamp(g0 + 3, sd * 20, DECK - .1);
        lamp(end - 2, sd * 20, DECK - .1);
      }
      for (let q = q0 + 4; q < end - 3; q += 6) line(q, 0, q + 2.5, 0, DECK + .22, [.55, .58, .65], .2);
      box((g0 + end) / 2, 0, -1, DECK - .1, 44, end - g0, APRON);

      // The gate: the house stands right of the drive, arms close both lanes, bollards wait in the drive and two
      // turrets flank it.

      const gq = g0 + 13;
      box(gq, 15, DECK - .3, DECK + 3.9, 8, 8, PIER);
      box(gq, 15, DECK + 3.8, DECK + 4.2, 9, 9, PIER);
      glow(...pt(gq, 15, DECK + 2.4), 8.3, .9, 8.3, COLD, RY);
      for (const [c1, c2] of [[-10.5, -.3], [10.5, .3]]) {
        box(gq, c1, DECK - .2, DECK + 1.3, .6, .6, PIER);
        line(gq, c1, gq, c2, DECK + 1.1, [1.1, 1.15, 1.25], .22);
        glow(...pt(gq, c2, DECK + 1.1), .3, .3, .3, RED);
      }
      for (let k = -4; k <= 4; k++) if (k) prop('cyl', ...pt(gq - 6, k * 2, DECK + .35), .5, .9, .5, PIER, RY);
      for (const sd of [-1, 1]) {
        const tq = g0 + 4, tc = sd * 13;
        box(tq, tc, DECK - .2, DECK + 2.1, 1.4, 1.4, PIER);
        box(tq, tc, DECK + 2, DECK + 3, 1.6, 2, GUN);
        for (const o of [-.35, .35]) prop('cyl', ...pt(tq + 1.9, tc + o, DECK + 2.5), .14, 1.8, .14, GUN, RY, Math.PI / 2);
        glow(...pt(tq + 1.05, tc, DECK + 2.8), .25, .25, .25, RED);
      }
      ES.ABS = abs;
      H.decor.add(lamps(L));

      // The flying hopper: its own meshes, moved by update(). Wingtip lamps and a strobe hold a few pixels.

      const fly = new THREE.Group();
      fly.add(new THREE.Mesh(hopperGeo(false), new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .5, roughness: .45 })),
        new THREE.Mesh(hopperGeo(true), new THREE.MeshBasicMaterial({ vertexColors: true })),
        lamps([[-1.7 * HOP, 0, 0, .9, 0, 0, 2.5, [1.8, .1, .08]], [1.7 * HOP, 0, 0, .9, 0, 0, 2.5, [.1, 1.8, .3]], [0, .9 * HOP, -1 * HOP, .8, 1, .3, 3, [2, 2, 2.1]]]));
      fly.traverse(o => { o.userData.noTile = true; o.frustumCulled = false; });
      H.decor.add(fly);

      // In from the sea, down through the claws, a short wait, then out to sea on the other side.

      const sea = (k, d, y) => { const c2 = Math.cos(k), s2 = Math.sin(k); return new THREE.Vector3(cx + (C.u * c2 - C.v * s2) * d, y, cz + (C.u * s2 + C.v * c2) * d); };
      const land = new THREE.Vector3(cx - pr * .35, top + 1.6, cz + pr * .2);
      Object.assign(S, { fly, land, above: land.clone().setY(top + 120), from: sea(.55, 1900, HT + 260), to: sea(-.6, 1900, HT + 320) });

      // Surf at the bell's foot, the yachts offshore and the gate's light spill on the coast street. These stand on
      // the ground or the sea under each part, as put() places them.

      for (const [rr, k] of [[174, .17], [188, .09], [206, .05]]) put(GLOWS.ring, cx, -.3, cz, rr * 2, 6, rr * 2, 0, 0, [k, k * 1.1, k * 1.2]);
      for (let k = 0; k < 4; k++) yacht(cx + C.u * 230 + C.v * (k - 1.5) * 40, cz + C.v * 230 - C.u * (k - 1.5) * 40, 20 + r() * 12, Math.atan2(C.u, C.v), r);
      pool(...P(GATE[1] + 9, 0), 24, [.12, .12, .14]);
      return { face: [lu, lv] };
    },

    // The hopper's 60 s loop: approach, descent, wait, climb, departure.

    update(t) {
      if (!S.fly) return;
      const { fly, land, above, from, to } = S, k = (t % 60) / 60, e = x => x * x * (3 - 2 * x);
      const seg = (a, b, x) => fly.position.lerpVectors(a, b, e(x));
      let look = null;
      if (k < .3) { seg(from, above, k / .3); look = above; }
      else if (k < .45) seg(above, land, (k - .3) / .15);
      else if (k < .62) fly.position.copy(land);
      else if (k < .74) seg(land, above, (k - .62) / .12);
      else { seg(above, to, (k - .74) / .26); look = to; }
      if (look) fly.rotation.y = Math.atan2(look.x - fly.position.x, look.z - fly.position.z);
    },
  };
}
