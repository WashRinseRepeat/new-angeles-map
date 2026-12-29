// The tunnels that bring the Grand Loop and the Center Loop into the Root. They are low and dim, with lit rings overhead,
// neon adverts on the walls and openings into the anchor's machinery. They end at the wall of the loops' terminal
// (loops.js) and draw only while the camera is below ground or inside a hood. Local origin is the Root in plan, and
// heights are world heights.

import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BUNDLES, HALL, ROUTES, UNDER } from '../../../../engine/transport.js';
import { groundAt } from '../../../../engine/relief.js';
import { camera, labels, scene } from '../../../../engine/render.js';

// Adverts and wayfinding boards, as neon text lines and a colour.

const ADS = [
  [['HAAS-BIOROID', 'LABOR OF LOVE'], '#3ff2ff'], [['JINTEKI', 'PERFECTION, GROWN'], '#ff3fa4'], [['NBN', 'ALWAYS ON'], '#ffb43f'],
  [['WEYLAND CONSORTIUM', 'BUILDING TOMORROW'], '#7dff6a'], [['MELANGE MINING', 'HELIUM-3 FOR EARTH'], '#ff5f3f'],
  [['EARTH STATION', '23 MINUTES TO ORBIT'], '#ffffff'], [['HEINLEIN', 'THE MOON IS OPEN'], '#b07dff'], [['MARS DIRECT', 'NOW BOARDING'], '#ff5f3f'],
  [['ZERO-G SPA', 'FLOAT AWAY'], '#3ff2ff'], [['TITAN TRANSNATIONAL', 'MOVING THE WORLD'], '#ffb43f'], [['GRNDL', 'POWER THE CITY'], '#7dff6a'],
  [['SYNC', 'STAY CONNECTED'], '#ff3fa4'], [['BLUE SUN', 'CLEAN ENERGY'], '#3ff2ff'], [['ELI-1000', 'MEET YOUR NEW PARTNER'], '#b07dff'],
  [['HAAS ARCOLOGY', 'LIVE ABOVE IT ALL'], '#ffffff'], [['NEW ANGELES SOL', 'GO SOL!'], '#ffb43f'], [['NOODLES 24H', 'CHEAP AND HOT'], '#ff5f3f'],
  [['SPARK AGENCY', 'SEE MORE'], '#ff3fa4'], [['CLONE CARE', 'YOUR BEST SELF'], '#7dff6a'], [['ORBITAL HOTEL', 'BOOK THE VIEW'], '#3ff2ff'],
];
const WAYS = [
  [['THE BEANSTALK'], '#ffffff'], [['GRAND LOOP'], '#3ff2ff'], [['CENTER LOOP'], '#ffb43f'], [['LIFTS TO THE GATE', 'PODS UP AND DOWN'], '#7dff6a'],
  [['VISITOR FLOOR', 'BY LIFT'], '#ffffff'], [['ROOT ANCHOR', 'TENSION PLANT'], '#ffb43f'], [['NO ENTRY', 'ANCHOR WORKS'], '#ff5f3f'],
];

export function tunnels(H, { glow, CYAN }) {
  const THREE = H.THREE, r = H.rng(5150);
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

  // WALL is the radius of the terminal's wall and FLOOR the height of its track bed.

  const OX = HALL.x, OZ = HALL.z, FLOOR = HALL.y - .3, WALL = HALL.wall;

  // Geometry bins, merged into one mesh per material. A bin with colours takes rgb on every piece.

  const bins = {};
  const add = (key, g, rgb) => {
    g = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (rgb) g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => rgb).flat(), 3));
    (bins[key] ??= []).push(g);
  };
  const box = (w, h, d, x, y, z, ry = 0) => new THREE.BoxGeometry(w, h, d).rotateY(ry).translate(x, y, z);
  const _o = new THREE.Object3D();
  const beam = (a, b, w, h) => {
    const g = new THREE.BoxGeometry(w, h, a.distanceTo(b));
    _o.position.copy(a).add(b).multiplyScalar(.5); _o.lookAt(b); _o.updateMatrix();
    return g.applyMatrix4(_o.matrix);
  };

  // ---------- the loops below ground, in local metres ----------
  // A sample holds the deck point p, the flat tangent t and the side n that sweep() offsets along.

  const laps = ROUTES.filter(R => R.lap && UNDER.get(R)?.length);

  // Without the loops (?loops=0) there is nothing to draw.

  if (!laps.length) return { tunnel: new THREE.Group(), mouths: new THREE.Group(), openings: [], near: () => false, update() {} };
  const sample = (R, s) => {
    const u = ((s / R.len) % 1 + 1) % 1, p = R.curve.getPointAt(u), t = R.curve.getTangentAt(u).setY(0).normalize();
    return { R, s, p: p.sub(V3(OX, 0, OZ)), t, n: V3(-t.z, 0, t.x) };
  };
  const spans = new Map(laps.map(R => [R, UNDER.get(R).map(([a, b]) => {
    const out = [];
    for (let s = a, e = b < a ? b + R.len : b; s <= e; s += 2) out.push(sample(R, s));
    return out;
  })]));
  const deep = [...spans.values()].flat(2), flat = (p, q) => Math.hypot(p.x - q.x, p.z - q.z);

  // Where the tracks cross a wall of radius rad. Crossings within 15 m share one opening, hw wide on each side.

  const crossings = rad => {
    const cross = [];
    for (const q of deep) {
      const o = deep.find(o => o.R === q.R && Math.abs(o.s - q.s - 2) < .01);
      if (!o || (Math.hypot(q.p.x, q.p.z) - rad) * (Math.hypot(o.p.x, o.p.z) - rad) > 0) continue;
      const near = cross.find(c => flat(c.ps[0], q.p) < 15);
      if (near) near.ps.push(q.p); else cross.push({ R: q.R, ps: [q.p], t: q.t.clone().multiplyScalar(Math.sign(Math.hypot(o.p.x, o.p.z) - Math.hypot(q.p.x, q.p.z))) });
    }
    for (const c of cross) {
      c.p = c.ps.reduce((a, p) => a.add(p), V3(0, 0, 0)).multiplyScalar(1 / c.ps.length);
      c.n = V3(-c.t.z, 0, c.t.x);
      c.hw = 4.2 + Math.max(...c.ps.map(p => Math.abs(p.clone().sub(c.p).dot(c.n))));
    }
    return cross;
  };
  const openings = crossings(WALL);
  // Each opening has a lit frame and the loop's sign on the terminal's side. The terminal builds its steel.

  for (const c of openings) {
    const ry = Math.atan2(c.t.x, c.t.z), top = c.p.y + 6;
    for (const s of [-1, 1]) {
      const j = c.p.clone().addScaledVector(c.n, s * (c.hw + .3)).addScaledVector(c.t, -8.1);
      add('tglow', box(.5, top - FLOOR, .3, j.x, (top + FLOOR) / 2, j.z, ry), CYAN);
    }
    const l = c.p.clone().addScaledVector(c.t, -8.1);
    add('tglow', box(2 * c.hw + .6, .5, .3, l.x, top + .25, l.z, ry), CYAN);
    c.sign = { p: l, ry: ry + Math.PI };
  }

  // ---------- posters ----------
  // One atlas holds every advert and board, each drawn by the district kits' neon sign helper, 512 x 128 per cell.

  const CELLS = [...WAYS, ...ADS], atlas = document.createElement('canvas');
  atlas.width = 2048; atlas.height = 128 * Math.ceil(CELLS.length / 4);
  const ag = atlas.getContext('2d');
  CELLS.forEach(([lines, col], i) => {
    const tex = H.neonTexture(lines, col, { font: lines.length > 1 ? 'bold 44px "Avenir Next Condensed", "Arial Narrow", sans-serif' : undefined });
    ag.drawImage(tex.image, (i % 4) * 512, Math.floor(i / 4) * 128);
    tex.dispose();
  });
  const atlasTex = new THREE.CanvasTexture(atlas);
  atlasTex.colorSpace = THREE.SRGBColorSpace; atlasTex.anisotropy = 8;
  const posterMat = new THREE.MeshBasicMaterial({ map: atlasTex, color: new THREE.Color().setScalar(.75), side: THREE.DoubleSide });
  const rows = atlas.height / 128;
  const poster = (list, { p, ry, w, cell }) => {
    const g = new THREE.PlaneGeometry(w, w / 4), uv = g.attributes.uv, cx = cell % 4, cy = Math.floor(cell / 4);
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (cx + uv.getX(i)) / 4, 1 - (cy + 1 - uv.getY(i)) / rows);
    list.push(g.rotateY(ry).translate(p.x, p.y, p.z));
  };
  const ad = () => WAYS.length + Math.floor(r() * ADS.length);

  // ---------- the tunnels ----------
  // A tunnel follows each deep span out from the terminal's wall to the portal's hood. It is a flat-roofed box, 9 m
  // high, its walls 4.2 m out. Within 8.4 m of the other loop the shared wall drops and each side meets in the
  // middle. Rings of light every 24 m light pools on the floor, walls and roof. Every 110 m a side opens on a lit
  // plant room. Neon adverts hang midway between the rings.

  const tPos = [], tCol = [], tGlow = [], tPosters = [];
  let rooms = 0;
  const push = (pts, cols) => { for (const p of pts) tPos.push(p.x, p.y, p.z); for (const c of cols) tCol.push(...c); };
  const quad = (a, b, c, d, ca, cb = ca, cc = cb, cd = ca) => push([a, b, c, a, c, d], [ca, cb, cc, ca, cc, cd]);
  const BASE = [.01, .012, .016], LIT = { floor: [.14, .12, .09], wall: [.13, .13, .14], roof: [.18, .18, .19] };
  const shade = (L, k) => BASE.map((v, i) => v + LIT[k][i] * L);
  const solid = (g, top, side) => {
    g = g.toNonIndexed(); g.computeVertexNormals();
    const p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) { tPos.push(p.getX(i), p.getY(i), p.getZ(i)); tCol.push(...(n.getY(i) > .5 ? top : side)); }
  };
  const tglow = (g, rgb) => tGlow.push([g, rgb]);
  for (const R of laps) for (const span of spans.get(R)) {
    const others = deep.filter(o => o.R !== R), runs = [[]];
    for (const q of span) if (Math.hypot(q.p.x, q.p.z) > WALL - 8) runs.at(-1).push(q); else if (runs.at(-1).length) runs.push([]);
    for (const run of runs.filter(run => run.length > 1)) {
      const s0 = run[0].s;

      // Over the first 18 m in from the hood, half-bright rings stand every 12 m, so the light steps up from the
      // hood gently.

      const outer = Math.hypot(run[0].p.x, run[0].p.z) > Math.hypot(run.at(-1).p.x, run.at(-1).p.z) ? run[0].s : run.at(-1).s;
      const entry = q => { const e = Math.abs(q.s - outer); return e < 18 ? (e + 6) % 12 - 6 : Infinity; };
      const main = q => Math.abs((q.s - s0 + 12) % 24 - 12) <= 1, ring = q => main(q) || Math.abs(entry(q)) <= 1;
      for (const q of run) {
        q.hw = [4.2, 4.2]; q.open = [false, false];
        let best = 8.4, o = null;
        for (const c of others) { const d = flat(c.p, q.p); if (d < best) { best = d; o = c; } }
        const lat = o ? o.p.clone().sub(q.p).dot(q.n) : 0;
        if (Math.abs(lat) > 4) { const k = +(lat > 0); q.hw[k] = Math.abs(lat) / 2; q.open[k] = true; q.dy = o.p.y - q.p.y; }
        const d = (q.s - s0 + 12) % 24 - 12;
        q.L = Math.max(.05, Math.exp(-((d / 4) ** 2)), .5 * Math.exp(-((entry(q) / 4) ** 2)));

        // At the wall the floor rises to the terminal's track bed, so no gap opens under it.

        q.fy = Math.hypot(q.p.x, q.p.z) < WALL + 2 ? Math.max(-3, FLOOR - q.p.y + .02) : -3;
      }
      const at = (q, k, y) => q.p.clone().addScaledVector(q.n, k ? q.hw[1] : -q.hw[0]).setY(q.p.y + y);
      const mid = (q, lat, y, along = 0) => q.p.clone().addScaledVector(q.n, lat).addScaledVector(q.t, along).setY(q.p.y + y);

      // Openings and posters keep off shared walls and off each other. A room's floor keeps 5 m clear of the other
      // loop's track, so it never breaks into the other tunnel. A room that would tries the other side.

      const holes = [];
      const roomClear = (q, side) => [0, 5, 10].every(l => [-7, 0, 7].every(e => {
        const c = mid(q, (side ? 1 : -1) * (q.hw[side] + l), 0, e);
        return others.every(o => flat(o.p, c) > 5);
      }));
      for (let s = s0 + 22; s < run.at(-1).s - 12; s += 110) {
        const q = run.find(q => q.s >= s), want = rooms++ % 2;
        const side = [want, 1 - want].find(k => !run.some(o => Math.abs(o.s - s) < 8 && o.open[k]) && roomClear(q, k));
        if (Math.hypot(q.p.x, q.p.z) < WALL + 18 || side === undefined) continue;
        holes.push({ q, side, s });
      }
      const cut = (q, side) => holes.some(h => h.side === side && Math.abs(q.s - h.s) <= 6);
      for (let i = 1; i < run.length; i++) {
        const a = run[i - 1], b = run[i];
        quad(at(a, 0, a.fy), at(a, 1, a.fy), at(b, 1, b.fy), at(b, 0, b.fy), shade(a.L, 'floor'), shade(a.L, 'floor'), shade(b.L, 'floor'), shade(b.L, 'floor'));
        quad(at(a, 0, 6), at(a, 1, 6), at(b, 1, 6), at(b, 0, 6), shade(a.L, 'roof'), shade(a.L, 'roof'), shade(b.L, 'roof'), shade(b.L, 'roof'));

        // A dark sleeve .25 m outside closes the seams.

        const o = (q, k, y) => at(q, k, y).addScaledVector(q.n, k ? .25 : -.25), lo = q => q.fy - .25;
        for (const y of [() => 6.25, lo]) quad(o(a, 0, y(a)), o(a, 1, y(a)), o(b, 1, y(b)), o(b, 0, y(b)), BASE);
        for (const k of [0, 1]) if (!a.open[k] && !b.open[k] && !(cut(a, k) || cut(b, k))) quad(o(a, k, lo(a)), o(a, k, 6.25), o(b, k, 6.25), o(b, k, lo(b)), BASE);
        for (const k of [0, 1]) {
          if (cut(a, k) && cut(b, k)) continue;
          const band = i % 4 < 2 ? 1 : .7, w = (q, f) => shade(q.L * f, 'wall').map(v => v * band);

          // Where the decks differ beside the other loop, the higher roof hangs a strip down and the lower floor
          // raises a strip up at the midline, so no gap opens between the two tunnels.

          if (a.open[k] && b.open[k]) {
            const up = Math.max(a.dy, b.dy) + .2, down = Math.max(-a.dy, -b.dy) + .2;
            if (up > .25) quad(at(a, k, a.fy), at(a, k, a.fy + up), at(b, k, b.fy + up), at(b, k, b.fy), w(a, .6), w(a, .6), w(b, .6), w(b, .6));
            if (down > .25) quad(at(a, k, 6 - down), at(a, k, 6), at(b, k, 6), at(b, k, 6 - down), w(a, 1), w(a, 1), w(b, 1), w(b, 1));
            continue;
          }

          // Where the shared wall ends, the own wall starts at the open sample and a cap closes the gap to the midline.

          const edge = a.open[k] !== b.open[k], o = a.open[k] ? a : b;
          const side = (q, y) => edge ? q.p.clone().addScaledVector(q.n, k ? 4.2 : -4.2).setY(q.p.y + y) : at(q, k, y);
          quad(side(a, a.fy), side(a, 6), side(b, 6), side(b, b.fy), w(a, .6), w(a, 1), w(b, 1), w(b, .6));
          if (edge) quad(side(o, o.fy), side(o, 6), at(o, k, 6), at(o, k, o.fy), w(o, .6), w(o, 1), w(o, 1), w(o, .6));
          const sd = (k ? 1 : -1) * .08;
          tglow(beam(side(a, .5).addScaledVector(a.n, -sd), side(b, .5).addScaledVector(b.n, -sd), .12, .1), [.08, .3, .45]);
        }
      }
      for (const q of run) {
        if (!ring(q)) continue;
        const ry = Math.atan2(q.t.x, q.t.z), w = q.hw[0] + q.hw[1], warm = Math.round((q.s - s0) / 24) % 6 === 0, rgb = (warm ? [1.6, .85, .3] : [.85, 1.1, 1.35]).map(v => main(q) ? v : v / 2);
        const c = mid(q, (q.hw[1] - q.hw[0]) / 2, 5.8);
        tglow(box(w - .4, .22, .5, c.x, c.y, c.z, ry), rgb);
        for (const k of [0, 1]) if (!q.open[k] && !cut(q, k)) { const e = mid(q, (k ? 1 : -1) * (q.hw[k] - .15), 2.65); tglow(box(.2, 6.3, .5, e.x, e.y, e.z, ry), rgb); }
      }

      // A plant room: sodium-lit walls, two great tension drums with lit rims, pipes and status lights. A pool of
      // light falls from the lamp strip over the floor and walls, and a lit trim runs along the walls as in the tunnel.

      const ROOM = { base: [.012, .009, .006], floor: [.24, .15, .07], wall: [.3, .18, .08], roof: [.1, .07, .04] };
      for (const { q, side } of holes) {
        const sd = side ? 1 : -1, hw = q.hw[side], ry = Math.atan2(q.t.x, q.t.z), lo = -3.7, hi = 6.7;
        const P = (lat, y, along) => mid(q, sd * lat, y, along);
        const lux = (lat, along, k, f = 1) => ROOM.base.map((v, i) => v + ROOM[k][i] * f * (.25 + .75 * Math.exp(-((along / 5) ** 2) - ((lat - hw - 5) / 6) ** 2)));
        const grid = (lats, alongs, y, k) => {
          for (let i = 1; i < lats.length; i++) for (let j = 1; j < alongs.length; j++) {
            const [l0, l1, e0, e1] = [lats[i - 1], lats[i], alongs[j - 1], alongs[j]];
            quad(P(l0, y, e0), P(l1, y, e0), P(l1, y, e1), P(l0, y, e1), lux(l0, e0, k), lux(l1, e0, k), lux(l1, e1, k), lux(l0, e1, k));
          }
        };
        const steps = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);
        const LAT = steps(hw - .1, hw + 10, 5), ALONG = steps(-7, 7, 7);
        for (let j = 1; j < ALONG.length; j++) {
          const [e0, e1] = [ALONG[j - 1], ALONG[j]];
          quad(P(hw + 10, lo, e0), P(hw + 10, lo, e1), P(hw + 10, hi, e1), P(hw + 10, hi, e0), lux(hw + 10, e0, 'wall', .4), lux(hw + 10, e1, 'wall', .4), lux(hw + 10, e1, 'wall'), lux(hw + 10, e0, 'wall'));
        }
        for (const e of [-7, 7]) for (let i = 1; i < LAT.length; i++) {
          const [l0, l1] = [LAT[i - 1], LAT[i]];
          quad(P(l0, lo, e), P(l1, lo, e), P(l1, hi, e), P(l0, hi, e), lux(l0, e, 'wall', .4), lux(l1, e, 'wall', .4), lux(l1, e, 'wall'), lux(l0, e, 'wall'));
        }
        grid(LAT, ALONG, lo, 'floor');
        grid(LAT, ALONG, hi, 'roof');
        for (const e of [-6.92, 6.92]) tglow(beam(P(hw, .5, e), P(hw + 9.92, .5, e), .12, .1), [.45, .26, .08]);
        tglow(beam(P(hw + 9.92, .5, -7), P(hw + 9.92, .5, 7), .12, .1), [.45, .26, .08]);
        for (const along of [-3, 3]) {
          const c = P(hw + 5.5, lo + 2.8, along), g = new THREE.CylinderGeometry(2.6, 2.6, 4.5, 20).rotateX(Math.PI / 2).rotateY(ry).translate(c.x, c.y, c.z);
          solid(g, [.22, .2, .17], [.25, .25, .27]);
          for (const e of [-2.3, 2.3]) {
            const rc = c.clone().addScaledVector(q.t, e);
            tglow(new THREE.TorusGeometry(2.65, .12, 4, 32).rotateY(ry).translate(rc.x, rc.y, rc.z), along < 0 ? [1.6, .75, .2] : [.3, 1.2, 1.8]);
          }
          const l = P(hw + 3, lo + 4.6, along);
          tglow(box(.3, .3, .3, l.x, l.y, l.z), [2.4, .15, .1]);
        }
        for (let along = -5; along <= 5; along += 2.5) { const c = P(hw + 9, (lo + hi) / 2, along); solid(box(.9, hi - lo, .9, c.x, c.y, c.z, ry), [.14, .1, .06], [.12, .09, .06]); }
        const l = P(hw + 5, hi - .2, 0);
        tglow(box(.5, .15, 12, l.x, l.y, l.z, ry), [1.7, .95, .35]);
        for (const e of [-6, 6]) { const f = P(hw, 1.5, e); tglow(box(.2, 9, .2, f.x, f.y, f.z, ry), [.6, .35, .1]); }
        tPosters.push({ p: P(hw + 8.3, 4.4, 0), ry: ry + (side ? Math.PI / 2 : -Math.PI / 2), w: 6, cell: 5 + (r() < .5) });
      }

      // Adverts hang midway between the rings, alternating sides.

      for (let s = s0 + 12, k = 0; s < run.at(-1).s - 6; s += 24, k++) {
        const side = k % 2, q = run.find(q => q.s >= s);
        if (q.open[side] || holes.some(h => Math.abs(h.s - s) < 10)) continue;
        const sd = side ? 1 : -1, ry = Math.atan2(q.t.x, q.t.z) + (side ? Math.PI / 2 : -Math.PI / 2);
        tPosters.push({ p: mid(q, sd * (q.hw[side] - .1), 2.6), ry, w: 8, cell: ad() });
      }
    }
  }
  const tube = new THREE.BufferGeometry();
  tube.setAttribute('position', new THREE.Float32BufferAttribute(tPos, 3));
  tube.setAttribute('color', new THREE.Float32BufferAttribute(tCol, 3));
  for (const [g, rgb] of tGlow) add('tglow', g, rgb);
  const tunnelPosters = [];
  for (const c of openings) poster(tunnelPosters, { ...c.sign, p: c.sign.p.setY(c.p.y + 7.7), w: 8, cell: 0 });
  for (const p of tPosters) poster(tunnelPosters, p);

  // ---------- meshes ----------

  const mesh = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; return m; };
  const tunnel = new THREE.Group(), mouths = new THREE.Group();
  tunnel.add(mesh(tube, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })), mesh(mergeGeometries(bins.tglow), glow), mesh(mergeGeometries(tunnelPosters), posterMat));

  // A black throat closes each portal's trench where the tunnel starts. It stands only while the tunnel is hidden.

  const throat = BUNDLES.filter(b => b.line.length > 1).map(({ line, hw }) => {
    const e = line.at(-1), f = line.at(-3) ?? line[0], g = groundAt(e.x, e.z), h = g + 6.8 - (e.deck - 3.2);
    return new THREE.PlaneGeometry(2 * hw, h).rotateY(Math.atan2(e.x - f.x, e.z - f.z)).translate(e.x - OX, e.deck - 3.2 + h / 2, e.z - OZ);
  });
  if (throat.length) mouths.add(mesh(mergeGeometries(throat), new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.DoubleSide })));
  tunnel.visible = false;

  // ---------- visibility ----------
  // Below ground or inside a hood the tunnels draw and the throats hide. near says that the camera is deeper than 4 m and
  // stands inside WALL, or in a tunnel within 160 m of it and looking within 70° of the tether. The interior (interior.js)
  // then draws in place of the city. A rider who looks out of a tunnel sees the city through the mouth. The scene hook runs
  // inside the render, after the ride has placed the camera.

  let near = false;
  const _f = V3(0, 0, 0), FACING = Math.cos(70 * Math.PI / 180);
  const reach = Math.max(HALL.r, ...BUNDLES.flatMap(({ line }) => line.map(p => Math.hypot(p.x - OX, p.z - OZ)))) + 10;
  const inHood = (x, y, z) => BUNDLES.some(({ line, hw }) => line.some(p => Math.hypot(x - p.x, z - p.z) < hw && y < groundAt(p.x, p.z) + 6.8));
  const covers = (p, dist = Math.hypot(OX - p.x, OZ - p.z)) => p.y < groundAt(p.x, p.z) - .05 || dist < reach && inHood(p.x, p.y, p.z);
  const show = cam => {
    const c = cam.position, g = groundAt(c.x, c.z), dx = OX - c.x, dz = OZ - c.z, dist = Math.hypot(dx, dz);
    tunnel.visible = covers(c, dist);
    mouths.visible = !tunnel.visible;
    labels.domElement.style.visibility = tunnel.visible ? 'hidden' : '';
    cam.getWorldDirection(_f);
    const facing = _f.x * dx + _f.z * dz > FACING * Math.hypot(_f.x, _f.z) * dist;
    near = c.y < g - 4 && (dist < WALL || dist < WALL + 160 && facing);
  };
  const before = scene.onBeforeRender;
  scene.onBeforeRender = function (q, s, cam, ...rest) {
    before.call(this, q, s, cam, ...rest);
    if (cam === camera) show(cam);
  };
  return { tunnel, mouths, openings, covers: p => covers(p), near: () => near, update: show };
}
