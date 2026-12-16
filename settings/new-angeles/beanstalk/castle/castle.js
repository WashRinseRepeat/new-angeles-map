// The Castle: the Challenger Planetoid, the Beanstalk's counterweight. Names and facts come from Shadow of the
// Beanstalk (p. 203 on) and The Worlds of Android. Shapes, sizes and placements are invented, drawn at the scale of
// the sourcebook art.
//
// Local origin is the rock's center. +y runs up the tether, away from Earth; x is east and z south, as at Midway.
// The Castle's .04 G pulls toward +y everywhere, so residents' up is -y: Nearside buildings stand on the rock with
// their roofs toward Earth, and Farside buildings hang from it with their floors at the far end.
//
// Each district is its own file in this folder. It exports STAMPS (the cuts it needs in the rock) and build(ctx),
// which makes its modules, places, lamps and movers. A long build awaits ctx.idle() between its steps, so the map
// keeps drawing. This file builds the rock with every district's stamps, seats the districts on it and returns the
// body the explorer and the rides use.

import * as THREE from 'three';
import { rock as makeRock } from './rock.js';

const D = Math.PI / 180;

// The tether meets the rock at ANCHOR. HC in climb.js is that point's height over the Root, so the rock's center
// stands ALT over the Root.

export const ANCHOR = -2550, ALT = 70000e3 - ANCHOR;
export const DISTRICTS = ['terminal', 'club', 'nearside', 'farside', 'mines', 'mcnair', 'port', 'traffic'];

// A direction from the center at θ degrees from the Nearside pole (-y) and φ degrees round it, with x = cos φ and
// z = sin φ, as Midway's at().

export const dirAt = (θ, φ, v = new THREE.Vector3()) => v.set(Math.sin(θ * D) * Math.cos(φ * D), -Math.cos(θ * D), Math.sin(θ * D) * Math.sin(φ * D));

// A seeded stream, so the Castle is the same on every visit, and a string hash to seed it.

const hash = str => { let h = 2166136261; for (const c of str) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

export function rng(seed) {
  let s = seed | 0;
  return () => { s = s + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), _m = new THREE.Matrix4();

// Puts obj on the rock at (θ, φ). up 'resident': local +y points to residents' up (-y), and local +x points away from
// the tether, so floors stay level whatever the slope. up 'normal': local +y follows the surface normal, for domes,
// masts, pads and turrets. end 'floor' puts local y = 0 on the surface; end 'roof' puts local y = height there, so a
// Farside building hangs from its roof. sink pushes the base into the rock, so no gap shows (LESSONS §4).

export function seater(rock) {
  return (obj, θ, φ, { up = 'normal', end = 'floor', height = 0, sink = 3, yaw = 0 } = {}) => {
    const { p, n } = rock.surface(θ, φ);
    if (up === 'resident') {
      _y.set(0, -1, 0);
      _x.set(p.x, 0, p.z);
      if (_x.lengthSq() < 1) _x.set(1, 0, 0);
      _x.normalize();
    } else {
      _y.copy(n);
      _x.set(0, 1, 0).cross(n);
      if (_x.lengthSq() < 1e-6) _x.set(1, 0, 0);
      _x.normalize();
    }
    _z.crossVectors(_x, _y);
    obj.quaternion.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
    if (yaw) obj.rotateY(yaw);
    obj.position.copy(p).addScaledVector(n, -sink);
    if (end === 'roof') obj.position.addScaledVector(_y, -height);
    obj.updateMatrix();
    return { p, n };
  };
}

// Builds the Castle. only limits the districts, for the dev page. Districts missing from the folder are skipped,
// so the Castle builds while they are written. idle returns a promise for the next idle moment; the build waits on
// it between steps, so the map keeps drawing while the Castle loads.

export async function castle({ only = DISTRICTS, quality = 'high', idle = async () => {} } = {}) {
  const group = new THREE.Group(), places = [], movers = [], lamps = [], views = [], holds = [];
  group.name = 'castle';
  group.userData.quality = quality;

  // The districts load side by side, so the rock's worker starts as soon as their stamps are in.

  const missing = (name, e) => { if (!/Failed to fetch|404|Cannot find|error loading|Importing a module script failed/i.test(String(e))) console.error(name, e); return null; };
  const [light, ...mods] = await Promise.all([import('./light.js').catch(() => null), ...only.map(name => import(`./${name}.js`).catch(e => missing(name, e)))]);
  const loaded = only.map((name, i) => ({ name, mod: mods[i] })).filter(d => d.mod);

  // The rock first, with every district's cuts.

  const rock = makeRock({ stamps: loaded.flatMap(d => (d.mod.STAMPS ?? []).map(s => ({ ...s, district: d.name }))), quality });
  await rock.ready;
  performance.mark('bs:rock');
  group.add(rock.group);
  const seat = seater(rock);

  // Then the districts, each into its own group. parts.js holds the module kit shared with Midway.

  const modules = [];
  if (loaded.length) {
    const parts = await import('../parts.js');
    for (const { name, mod } of loaded) {
      const g = new THREE.Group();
      g.name = name;
      group.add(g);
      const ctx = {
        THREE, parts, rock, seat, dirAt, group: g, quality, rng: rng(hash(name)), light, idle,
        patch: (m, o) => (light?.patch?.(m, o), m),
        mod: (n, o = {}) => { const m = parts.mod(n, { district: name, ...o }); modules.push(m); g.add(m.group); return m; },
        place: p => places.push({ pri: 1, district: name, ...p }),
        lamp: l => lamps.push(l),
        view: v => views.push({ district: name, ...v }),
      };
      await idle();
      try {
        const out = await mod.build(ctx) ?? {};
        if (out.update) movers.push(out.update);
        if (out.hold) holds.push(out.hold);
        if (out.dock) group.userData.dock = out.dock;
      } catch (e) { console.error(name, e); }
      performance.mark('bs:d-' + name);
    }
    await idle();
    const kit = parts.finish(modules, { patch: light?.patch });
    movers.push(t => kit.update(t));

    // Lamps fade with range (light.js far): every light point, the kit's small glows and its beacons.

    const lampMats = new Set([kit.tipMat, ...modules.flatMap(m => parts.WIDE.map(k => m.mats?.[k]))]);
    group.traverse(o => { if (o.isPoints) lampMats.add(o.material); });
    for (const m of lampMats) light?.far?.(m);
    performance.mark('bs:finish');
  }
  light?.rig?.(group);
  group.updateMatrixWorld(true);
  for (const p of places) {
    if (p.m && p.local) p.at = p.m.group.localToWorld(p.local.clone());
    if (p.m) p.at ??= new THREE.Box3().setFromObject(p.m.group).getCenter(new THREE.Vector3());
    if (p.open && p.m) p.box ??= new THREE.Box3().setFromObject(p.m.group).expandByScalar(60);
    if (p.at && !p.normal) {
      const d = p.at.clone().normalize();
      p.normal = rock.surface(Math.acos(-d.y) / D, Math.atan2(d.z, d.x) / D, 60).n;
    }
  }
  await idle();
  const baked = rock.bake?.({ lamps, casters: group });

  // ---------- queries for the explorer ----------

  const _d = new THREE.Vector3(), _q = new THREE.Vector3(), _i = new THREE.Vector3();
  const inside = q => q.lengthSq() < 1 || q.lengthSq() < rock.radius(_i.copy(q).normalize()) ** 2;

  // Cuts count as air. An open cut is air for the label test at any range. For the orbit, open cuts and the box of
  // a cut place round the pivot are air only while the arm is shorter than the open limit. So the explorer can bring
  // the camera into a cut and open it, and a longer arm meets the whole rock and leaves it.

  const SCALE = { min: 60, max: 30000, pivot: [-3600, 3800], open: [1100, 1500] };
  const cutBoxes = places.filter(p => p.box && !(p.open && p.m)).map(p => p.box);
  let cuts = [];
  const cutRock = rock.cut;
  rock.cut = boxes => { cuts = boxes ?? []; return cutRock?.(boxes); };
  const solid = (q, air) => !air.some(b => b.containsPoint(q)) && inside(q);

  // The orbit arm from the pivot to the camera: the camera stays 15 m outside the first rock it meets, and a pivot
  // inside the rock keeps the camera 15 m past the exit, however far the exit lies. Returns { min, max } for the
  // arm's length.

  function clear(pivot, cam, len) {
    _d.copy(cam).sub(pivot).normalize();
    const air = len < SCALE.open[1] ? cuts.concat(cutBoxes.filter(b => b.containsPoint(pivot))) : [];
    const from = solid(pivot, air);
    for (let s = 0, end = from ? SCALE.max : len + 40; s <= end; s += 20) {
      if (solid(_q.copy(pivot).addScaledVector(_d, s), air) !== from) return from ? { min: s + 15, max: Infinity } : { min: 0, max: Math.max(20, s - 35) };
    }
    return { min: 0, max: Infinity };
  }

  // Whether the rock hides point at from eye. The march starts 30 m off the point, so a place on the surface does
  // not hide itself.

  function occludes(eye, at) {
    const len = eye.distanceTo(at);
    _d.copy(eye).sub(at).normalize();
    for (let i = 1; i <= 32; i++) {
      const s = 30 + (len - 30) * i / 33;
      if (solid(_q.copy(at).addScaledVector(_d, s), cuts)) return true;
    }
    return false;
  }

  const dock = group.userData.dock ?? { y: ANCHOR - 330, mouth: ANCHOR - 380, berth: ANCHOR - 330, hatch: ANCHOR - 290 };
  return {
    group, places, rock, modules, lamps, alt: ALT,
    top: 3000, bottom: dock.mouth, under: ANCHOR - 100,
    dockY: dock.y, mouth: dock.mouth, berths: { down: { berth: dock.berth, hatch: dock.hatch, dir: -1 } },
    home: { az: 2.1, pol: 1.8, py: -400, dist: 11000, moonTurn: .16 },
    scale: SCALE,
    views,
    tether: { to: ANCHOR },
    clear, occludes, inside,
    nearest: pos => Math.max(1, pos.length() - rock.radius(_i.copy(pos).normalize())),
    cut: boxes => rock.cut?.(boxes),

    // Renders what needs the renderer once, such as the sun's shadow map, while the rock's floodlight bakes in its
    // worker. Call before the first frame.

    async prepare(renderer) {
      await light?.render?.(renderer, group, { wait: idle });
      await baked;
      await rock.warm?.(renderer);
    },
    exposure: (cam, sun) => light?.exposure?.(cam, sun) ?? THREE.MathUtils.lerp(1, .95, sun),

    // Star opacity the eye would see now: higher when the dark rock fills the view. Read after exposure().

    stars: () => light?.adapt?.stars ?? null,

    // Keeps the rider's berth clear: districts with lanes into the terminal pause them while on.

    hold: (on, t) => holds.forEach(h => h(on, t)),
    update(t, dt = 1 / 60, cam) {
      rock.update?.(cam);
      for (const f of movers) f(t, dt, cam);
    },
  };
}
