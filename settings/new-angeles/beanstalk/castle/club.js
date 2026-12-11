// The Castle Club district: two stacked wheels turning opposite ways in a pit, a keep on their axis that does not
// turn, and the club's buildings round the rim. The club, its wheels, decks and spin, Cloudtop, Earthview, the
// Carousel Boardrooms, the ballet theater, the small Honeymoon hotel and the residents' living modules come from
// Shadow of the Beanstalk (p. 204) and The Worlds of Android (pp. 35, 104). Shapes, sizes and placements are
// invented at the scale of the sourcebook art, so cards name no size. The keep's crowns, pennants and banners, the
// crest, the tourists' rail and all motion are invented.
//
// Frame S: origin on the spin axis at the level of the pit's collar, +y along the axis out of the pit (34° off the
// line to Earth), +x toward the Nearside pole. Angles round the pit run from +x. The rock keeps its own shape round
// the pit: it stands about 100 m over the collar on the Earthward side and falls about as far below it on the far
// side, so the wheels sit in a tub that is half sunk in the rock, as in the sourcebook art.
//
// The wheels, the keep and the district are painted meshes (club/paint.js): one draw call each. The club's module
// holds no kit geometry; the wheels and the keep hang on it as parts, so they open with it. Each wheel has a plain
// twin for long views.

import { painter, rooms, paintMaterial } from './club/paint.js';
import { ST, KEEP, wheel, keep } from './club/wheels.js';
import { pit, town } from './club/town.js';

const SITE = { θ: 34, φ: 105 }, RP = 292, DEPTH = 60, FAR = [2200, 3400];
const LO = [-44, 14], UP = [28, 86], R_LO = 262, R_UP = 244, SPIN = 28;
const TAU = Math.PI * 2, D = Math.PI / 180;

export const STAMPS = [
  { kind: 'pit', θ: SITE.θ, φ: SITE.φ, r: RP, depth: DEPTH + 28, edge: 12 },
];

// Buildings round the pit: [angle from +x (degrees), distance from the axis]. The venues cluster round the club
// square on the Earthward shoulder, where High Frontier's slidewalk ends. Offices stand on the next shoulder, and
// the living modules step down the slopes at the sides.

const SITES = {
  station: [-48, 366], hotel: [-68, 374], theater: [-27, 388], boardrooms: [-49, 446], offices: [58, 398],
  living1: [100, 392], living2: [128, 400], living3: [-104, 390], living4: [-131, 394],
};

// The tourists' airlock and rail sit on the far rim, where the tub stands free of the rock.

const WALK = { a0: 196 * D, arc: .12, r: RP - 1 }, PERIOD = 96, HERO = 95;

const TEXT = {
  club: 'Two wheels turning opposite ways once every 28 seconds. Half a g on the outer deck.',
  cloudtop: 'A white night club inside the Castle Club. Fog on the floor, Earth in the windows.',
  earthview: 'The Castle Club\'s five-star restaurant.',
  theater: 'Low-gravity ballet and acrobatic dance, outside the spinning wheels.',
  hotel: 'A smaller sister of Midway\'s Honeymoon Hotel, in the Castle\'s faint gravity.',
  boardrooms: 'Meeting rooms for rent. The Big Four and many smaller corps keep offices beside them.',
  walk: 'Tourists in rented suits walk the rim on a safety rail, behind a guide with a lamp.',
};
const NOTE = {
  club: 'Name and facts from Shadow of the Beanstalk. Shape, size and placement invented. The crowns, pennants, harp and goose are invented decor.',
  cloudtop: 'Name and facts from Shadow of the Beanstalk. Shape, size and placement invented.',
  earthview: 'Name and facts from The Worlds of Android. Its place in the keep\'s crown, shape and size invented.',
  nad: 'Name and facts from The Worlds of Android. Shape, size and placement invented.',
  walk: 'Tourist spacewalks are from Shadow of the Beanstalk. The rail, the place and the look are invented.',
};

// Cloudtop's scenes, about 90 s each: sunrise, sunset, midnight.

const SCENES = [[2.6, 1.75, 1.25], [3, 1.05, .75], [.45, .8, 2.8]], SCENE = 90;

export async function build(ctx) {
  const { THREE, parts: P, rock, dirAt } = ctx, V = THREE.Vector3, M4 = THREE.Matrix4;

  // ---------- frame ----------

  const c = dirAt(SITE.θ, SITE.φ, new V()), e = new V(0, -1, 0).addScaledVector(c, c.y).normalize(), Z = e.clone().cross(c);
  const O = c.clone().multiplyScalar(rock.radius(c) + DEPTH), S = new M4().makeBasis(e, c, Z).setPosition(O);
  const sp = (x, y, z) => new V(x, y, z).applyMatrix4(S);

  // A residents' frame on the rock at an angle and distance round the pit. Its +x points down the slope, so long
  // buildings lie along the contour. slope is the ground's fall per meter of x.

  const seatOn = new THREE.Object3D(), inv = new M4(), _q = new V();
  const frameAt = (a, r) => {
    _q.set(r * Math.cos(a * D), 0, r * Math.sin(a * D)).applyMatrix4(S).normalize();
    const θ = Math.acos(-_q.y) / D, φ = Math.atan2(_q.z, _q.x) / D;
    ctx.seat(seatOn, θ, φ, { up: 'resident', sink: 0 });
    const matrix = seatOn.matrix.clone(), n = rock.surface(θ, φ, 80).n.transformDirection(inv.copy(matrix).invert());
    matrix.multiply(new M4().makeRotationY(Math.atan2(-n.z, n.x)));
    return { matrix, slope: Math.hypot(n.x, n.z) / Math.max(n.y, .6) };
  };

  // The rock's height in S over the point (x, z).

  const gY = (x, z) => { _q.set(x, 0, z).applyMatrix4(S).normalize(); return _q.multiplyScalar(rock.radius(_q)).sub(O).dot(c); };

  // An orbit view of the direction d from its pivot.

  const orbit = (d, dist) => { d = d.clone().normalize(); return { az: Math.atan2(d.z, d.x), pol: Math.acos(THREE.MathUtils.clamp(d.y, -1, 1)), dist }; };
  const lean = (deg, side = e.clone().negate()) => c.clone().multiplyScalar(Math.cos(deg * D)).addScaledVector(side, Math.sin(deg * D));

  // ---------- materials ----------

  const uniforms = { uClubT: { value: 0 }, uClubFar: { value: 0 }, uCloud: { value: new THREE.Color(...SCENES[0]) } };
  const tex = { map: P.plates(P.stream(771)), win: P.windows('gold', P.stream(772)), uniforms };
  const clubMat = ctx.patch(paintMaterial(THREE, tex)), townMat = ctx.patch(paintMaterial(THREE, tex));
  const roomMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const sectionMat = new THREE.MeshBasicMaterial({ color: P.SECTION, side: THREE.BackSide });

  // ---------- the club: wheels and keep ----------

  const m = ctx.mod('castle club');
  S.decompose(m.group.position, m.group.quaternion, m.group.scale);

  // A painted hull with its rooms and section twin, as a part that opens with the club.

  const part = (pa, rm, parent, moves) => {
    const hull = pa.mesh(clubMat), inner = rm.mesh(roomMat), sections = new THREE.Group(), twin = new THREE.Mesh(hull.geometry, sectionMat);
    hull.userData.moves = moves;
    twin.userData.casts = false;
    sections.add(twin);
    sections.visible = false;
    parent.add(hull, inner, sections);
    m.parts.push({ clip: [], sections, inner: [inner] });
  };
  const wheels = [[R_LO, LO, false, 1], [R_UP, UP, true, -1]].map(([R, span, cloud, dir]) => {
    const pa = painter(THREE, P.tri), rm = rooms(THREE), g = new THREE.Group();
    wheel(pa, rm, { R, cloud, rand: ctx.rng });
    g.position.y = (span[0] + span[1]) / 2;
    m.group.add(g);
    part(pa, rm, g, true);

    // The plain wheel for long views takes the detailed hull's place beyond FAR.

    const fp = painter(THREE, P.tri);
    wheel(fp, null, { R, cloud, far: true });
    const far = fp.mesh(clubMat), hull = g.children[0];
    far.userData.moves = true;
    far.userData.casts = false;
    far.visible = false;
    g.add(far);
    return { g, dir, hull, far };
  });
  {
    const pa = painter(THREE, P.tri), rm = rooms(THREE);
    keep(pa, rm, { yF: -DEPTH, lo: LO, up: UP });
    part(pa, rm, m.group, false);
  }
  m.parts[0].clip.push(clubMat, roomMat, sectionMat);

  // ---------- the district ----------

  const tp = painter(THREE, P.tri);
  const { at, pools } = town(tp, { THREE, sites: SITES, frameAt, S, RP, gY });
  tp.push(S);
  pit(tp, { yF: -DEPTH, RP, gY, gap: [WALK.a0 - .1, WALK.a0 + WALK.arc + .12] });

  // The crest's open frame on the hill over the club square. C is the crest's frame in S: +y is residents' up,
  // +x faces the wheels.

  const CREST = { h: 48, w: 216, x: 372, lift: 50 }, tilt = SITE.θ * D;
  const C = new M4().makeBasis(new V(-Math.cos(tilt), Math.sin(tilt), 0), new V(Math.sin(tilt), Math.cos(tilt), 0), new V(0, 0, -1))
    .setPosition(CREST.x, Math.max(gY(CREST.x, -90), gY(CREST.x, 0), gY(CREST.x, 90)) + CREST.lift, 0);
  tp.push(C);
  for (const z of [-90, 0, 90]) tp.box(2.4, 150, 2.4, -1.6, -49, z, ST.dark);
  for (const y of [-27, 27]) tp.box(1.6, 1.6, CREST.w + 8, -1.6, y, 0, ST.dark);
  for (const z of [-112, 112]) tp.box(2, 2, 2, -1.6, 27, z, ST.beacon);
  tp.pop();

  // The tourists' airlock on the rim, and their rail along the pit's edge.

  const lockA = WALK.a0 - .035;
  tp.rbox(lockA, RP + 1, RP + 13, 4.5, 11.5, 9, ST.steel);
  tp.rbox(lockA, RP + .2, RP + 1.2, 5.2, 9.4, 3.4, ST.goldGlow);
  tp.rbox(lockA, RP + 2, RP + 12, 11.4, 12.2, 10, ST.orange);
  tp.ring(WALK.r - 2.1, WALK.r - 1.8, 6.05, 6.3, ST.steel, { a0: WALK.a0 - .02, a1: WALK.a0 + WALK.arc + .08 });
  for (let a = WALK.a0 - .02; a < WALK.a0 + WALK.arc + .08; a += .012) tp.rbox(a, WALK.r - 2.15, WALK.r - 1.75, 4.9, 6.1, .25, ST.steel);
  tp.pop();
  const townMesh = tp.mesh(townMat);
  townMesh.name = 'club district';
  ctx.group.add(townMesh);

  // ---------- crest ----------

  // "CASTLE CLUB" in gold round a shield with a tower, on an open frame on the hill over the club square. The frame
  // carries the letters on both faces. The tops of the letters point toward castle +y.

  const crestTex = (() => {
    const cv = document.createElement('canvas'), g = cv.getContext('2d');
    cv.width = 1800; cv.height = 400;
    g.fillStyle = g.strokeStyle = '#ffd070';
    g.font = '700 200px Georgia, "Times New Roman", serif';
    g.textBaseline = 'middle';
    g.textAlign = 'right'; g.fillText('CASTLE', 760, 212, 700);
    g.textAlign = 'left'; g.fillText('CLUB', 1040, 212, 700);
    g.lineWidth = 14; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(800, 50); g.lineTo(1000, 50); g.lineTo(1000, 205); g.quadraticCurveTo(1000, 320, 900, 368); g.quadraticCurveTo(800, 320, 800, 205); g.closePath(); g.stroke();
    g.fillRect(862, 150, 76, 150);
    for (const x of [852, 888, 924]) g.fillRect(x, 116, 24, 38);
    g.globalCompositeOperation = 'destination-out';
    g.beginPath(); g.arc(900, 262, 15, Math.PI, 0); g.lineTo(915, 300); g.lineTo(885, 300); g.fill();
    g.fillRect(894, 180, 12, 30);
    g.globalCompositeOperation = 'source-over';
    for (const y of [22, 382]) { g.fillRect(40, y - 5, 720, 10); g.fillRect(1040, y - 5, 720, 10); }
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  })();
  const crest = (() => {
    const P4 = [], U = [], I = [];
    for (const side of [1, -1]) {
      const g = new THREE.PlaneGeometry(CREST.w, CREST.h).applyMatrix4(new M4().makeBasis(new V(0, 0, side), new V(0, -1, 0), new V(side, 0, 0)).setPosition(-1.6 + side * 1.6, 0, 0)).applyMatrix4(C);
      I.push(...Array.from(g.index.array, i => i + P4.length / 3));
      P4.push(...g.attributes.position.array); U.push(...g.attributes.uv.array);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P4, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
    g.setIndex(I);
    const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: crestTex, color: new THREE.Color(1.25, 1, .58), transparent: true, depthWrite: false }));
    mesh.name = 'club crest';
    mesh.userData.casts = false;
    return mesh;
  })();
  m.group.add(crest);

  // ---------- tourist spacewalk ----------

  // Six suits in orange and white follow a guide with a lamp along the rail. They stand at the pit's edge, facing in.

  const walk = (() => {
    const pa = painter(THREE, P.tri), K = 1.15;
    for (let i = 0; i < 7; i++) {
      const z = i * 2.7, guide = i === 0, OR = { c: ST.orange.c, g: [.3, .07, .01] }, WH = { c: ST.white.c, g: [.22, .22, .24] }, A = guide ? WH : OR, B = guide ? OR : WH;
      pa.push(new M4().makeScale(K, K, K).setPosition(WALK.r, 5, z));
      for (const s of [-.24, .24]) pa.box(.34, .9, .32, 0, .45, s, A);
      pa.box(.5, .8, .78, 0, 1.3, 0, B);
      for (const s of [-.52, .52]) pa.box(.3, .78, .26, -.05, 1.28, s, A);
      pa.ball(.33, 0, 2.02, 0, WH, 1, 10);
      pa.box(.1, .26, .4, -.3, 2.04, 0, ST.goldGlow);
      pa.box(.36, .82, .64, .42, 1.36, 0, A);
      pa.box(.32, .32, .32, -.2, 2.48, 0, { c: [.2, .2, .2], g: [4.5, 4, 3.2] });
      pa.rod([-.2, 1.1, 0], [-1.8, 1.2, 0], .035, ST.steel);
      if (guide) pa.box(.5, .5, .5, -.55, 1.5, .7, { c: [.2, .2, .2], g: [8, 7, 5] });
      pa.pop();
    }
    const mesh = pa.mesh(townMat), g = new THREE.Group();
    mesh.userData.moves = true;
    mesh.frustumCulled = false;
    g.add(mesh);
    m.group.add(g);
    return g;
  })();

  // The airlock's puff: air and ice crystals, gone in three seconds.

  const puff = (() => {
    const cv = document.createElement('canvas'), g = cv.getContext('2d');
    cv.width = cv.height = 64;
    const gr = g.createRadialGradient(32, 32, 2, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.4, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), color: 0xf4f8ff, transparent: true, depthWrite: false }));
    s.position.set((RP - 2) * Math.cos(lockA), 8, (RP - 2) * Math.sin(lockA));
    s.visible = false;
    s.userData.casts = false;
    m.group.add(s);
    return s;
  })();

  // ---------- places, views, lamps ----------

  // The club stays whole: it never opens. Its own label sits highest on the keep, nearest to a camera on Earth's
  // side, so it wins over Earthview and Cloudtop where the three overlap.

  const side = lean(55), mid = sp(0, 60, 0);
  ctx.place({
    name: 'Castle Club', label: 'Castle Club', text: TEXT.club, note: NOTE.club, pri: 1, m, local: new V(0, 205, 0),
    normal: c.clone(), view: orbit(side, 1050),
  });

  // Cloudtop's card looks onto the upper wheel's face from Earth's side, where the gallery passes under the label.

  ctx.place({ name: 'Cloudtop', label: 'Cloudtop', text: TEXT.cloudtop, note: NOTE.cloudtop, pri: 1, m, local: new V(78, UP[1] + 9, 0), normal: c.clone(), view: orbit(lean(38, e), 360) });
  ctx.place({ name: 'Earthview', label: 'Earthview', text: TEXT.earthview, note: NOTE.earthview, pri: 1, m, local: new V(0, (KEEP.crown[0] + KEEP.crown[1]) / 2, 0), normal: c.clone(), view: orbit(lean(80, Z), 300) });
  const out = key => at[key].clone().sub(O).addScaledVector(c, -at[key].clone().sub(O).dot(c)).normalize();
  for (const [key, name, label, note] of [
    ['theater', 'Ballet theater', 'Ballet theater', NOTE.nad], ['hotel', 'Honeymoon hotel', 'Honeymoon hotel', NOTE.nad],
    ['boardrooms', 'Carousel Boardrooms', 'Boardrooms', NOTE.nad],
  ]) ctx.place({ name, label, text: TEXT[key], note, pri: 2, at: at[key], normal: c.clone(), view: orbit(lean(40, out(key)), 340) });

  // The spacewalk's card looks in over the rail from outside the rim, with the airlock, the suits and the wheels'
  // rims in one frame.

  const walkA = WALK.a0 + WALK.arc * .35, walkAt = sp(WALK.r * Math.cos(walkA), 7, WALK.r * Math.sin(walkA));
  ctx.place({ name: 'Tourist spacewalk', label: 'Spacewalk', text: TEXT.walk, note: NOTE.walk, pri: 2, at: walkAt, normal: c.clone(), view: orbit(lean(64, sp(Math.cos(walkA), 0, Math.sin(walkA)).sub(O)), 52) });

  // Hero views: the wheels low over the rim from the side, where the rock lies level with the collar, the same from
  // the far side, and straight down the axis from Earth's side.

  const hero = (name, d, dist, p) => ctx.view({ name, ...orbit(d, dist), px: p.x, py: p.y, pz: p.z });
  hero('Castle Club', lean(77, sp(Math.cos(HERO * D), 0, Math.sin(HERO * D)).sub(O)), 1000, mid);
  hero('Club from the far side', lean(72, sp(Math.cos(205 * D), 0, Math.sin(205 * D)).sub(O)), 1250, mid);
  hero('Club from Earth', lean(8), 1500, mid);

  // Pools of light at the entrances, and gold lamps on the hill under the crest.

  for (const l of pools) ctx.lamp(l);
  for (const z of [-70, 0, 70]) ctx.lamp({ p: sp(CREST.x - 24, gY(CREST.x - 24, z) + 14, z), color: [1, .78, .4], power: .5, range: 90 });

  // ---------- life ----------

  const ease = x => x * x * (3 - 2 * x), sat = x => Math.min(1, Math.max(0, x)), cloud = uniforms.uCloud.value, eye = new V();
  return {
    update(t, dt, cam) {
      const w = t * TAU / SPIN;
      for (const { g, dir } of wheels) g.rotation.y = dir * w;
      uniforms.uClubT.value = t;

      // Far off, the plain wheels stand in and the chase lamps settle to a steady glow.

      if (cam) {
        const far = sat((ctx.group.worldToLocal(eye.copy(cam.position)).distanceTo(mid) - FAR[0]) / (FAR[1] - FAR[0]));
        uniforms.uClubFar.value = far;
        for (const x of wheels) { x.far.visible = far > .5; x.hull.visible = !x.far.visible; }
      }

      // Cloudtop's scene: each holds, then fades into the next over ten seconds.

      const u = Math.max(0, t) / SCENE, i = Math.floor(u) % 3, f = ease(sat((u - Math.floor(u) - .89) / .11)), A = SCENES[i], B = SCENES[(i + 1) % 3];
      cloud.setRGB(A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f, A[2] + (B[2] - A[2]) * f);

      // The tourists: out of the airlock with a puff, along the rail, a long look at the wheels, and back in.

      const s = Math.max(0, t) % PERIOD;
      walk.visible = s > 1 && s < 90;
      walk.rotation.y = -(WALK.a0 + WALK.arc * (ease(sat((s - 3) / 22)) - ease(sat((s - 64) / 22))));
      puff.visible = s < 3;
      if (puff.visible) { puff.scale.setScalar(4 + s * 9); puff.material.opacity = .9 * (1 - s / 3) ** 2; }
    },
  };
}
