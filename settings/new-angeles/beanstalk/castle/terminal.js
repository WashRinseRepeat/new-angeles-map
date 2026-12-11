// Challenger Beanstalk Terminal: the stepped bulk round the anchor where the tether meets the rock, hanging toward
// Earth. The terminal, its Maintenance Bay, its traffic control, the launch-line switch, the larger cargo
// pods on their own heavier track and the escape pods come from Shadow of the Beanstalk (p. 204) and The Worlds of
// Android (pp. 103-104). Every shape, size and placement is invented, and so are the tower, the yard, the ramp, the
// ceiling doors, the signs and all motion.
//
//   terminal/hull.js   the structure: tiers, dock bay and mouth, Maintenance Bay, cargo yard, tower, launch facility
//   terminal/life.js   pods, cranes, crews, doors, windows and lamps
//
// The terminal frame and its numbers are in hull.js (F). This file seats the module, gives the shell its material,
// adds the signs, the long run of the heavy track, the floodlight and the places, and returns the dock for the rides.

import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { F, cp, hull } from './terminal/hull.js';
import { life } from './terminal/life.js';

const D = Math.PI / 180;

// The anchor plane, flattened 568 m round the tether. The rock there lies 0-22 m off it already.

export const STAMPS = [{ kind: 'flat', θ: 0, φ: 0, r: 568, level: -F.Y0, edge: 90 }];

const CANON = 'Name and facts from Shadow of the Beanstalk. Shape, size and placement invented.';
const PLACES = {
  terminal: ['Challenger Beanstalk Terminal', 'Terminal', 'Where the Beanstalk ends. Arrival platforms, pod maintenance and traffic control, all of it plain.', CANON],
  bay: ['Beanstalk Maintenance Bay', 'Maintenance Bay', 'Almost a quarter of the terminal. Cranes and crews, half of them bioroids, turn pods around day and night.', CANON],
  tower: ['Traffic control tower', 'Traffic control', 'The terminal\'s traffic control. It times every pod on the last stretch of the thread.',
    'The terminal\'s traffic control center is from Shadow of the Beanstalk. The tower, its shape and placement are invented.'],
  yard: ['Cargo yard and heavy track', 'Cargo yard', 'Helium-3 bound for Earth leaves here in larger pods, on a heavier track of its own.',
    'Larger cargo pods on a separate, larger track are from The Worlds of Android. The yard, the ramp, their shape and placement are invented.'],
};

// The rider's screen-up at the berth points to castle φ 116, so every dock marking reads upright from the pod.

const RIDER_UP = 116;

export async function build(ctx) {
  const { THREE, parts: P, group } = ctx, V = THREE.Vector3;

  // ---------- the module ----------
  // Turned half a turn about x, so its +y points toward Earth (residents' up) from the anchor plane.

  const m = ctx.mod('Challenger Beanstalk Terminal', { palette: 'warm', accent: 0xffc870 });
  m.group.position.set(0, F.Y0, 0);
  m.group.rotation.x = Math.PI;
  m.group.updateMatrix();
  const H = hull(P, m, ctx.quality);

  // ---------- the shell ----------
  // Pale plate with seams, darkened by tone. Walls add floodlight: the plate's color times the wash, strongest at
  // each wall's foot.

  const shellMat = ctx.patch(Object.assign(new THREE.MeshStandardMaterial({ color: 0xc9ccd0, map: P.seams(m.rand), roughness: .6, metalness: .15 }), {
    customProgramCacheKey: () => 'terminal-shell',
    onBeforeCompile: s => {
      s.uniforms.uWash = shellMat.userData.wash;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float wash;\nattribute float tone;\nvarying float vWash;\nvarying float vTone;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWash = wash;\nvTone = tone;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uWash;\nvarying float vWash;\nvarying float vTone;')
        .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= vTone;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uWash * vWash;');
    },
  }));
  shellMat.userData.wash = { value: new THREE.Color(1, .9, .76).multiplyScalar(1.15) };
  const shell = new THREE.Mesh(H.shell, shellMat);
  shell.userData.static = true;
  m.group.add(shell);

  // ---------- signs ----------
  // One stencil holds every line. The name runs round the concourse on a dark band, its top toward castle +y
  // (upright in the default camera). The dock markings lie on the dock face, each with its top toward RIDER_UP.

  const LINES = ['CHALLENGER BEANSTALK TERMINAL', 'IN', 'OUT', 'HEAVY'], PX = 128, PAD = .25;
  const font = `700 ${PX}px "DIN Condensed", "Arial Narrow", Arial, sans-serif`, tex = P.stencil(LINES.join('\n'), { font, pad: PAD });
  const W = tex.image.width, TH = tex.image.height, LH = PX * 1.1, g = document.createElement('canvas').getContext('2d');
  g.font = font;
  const band = i => {
    const w = g.measureText(LINES[i]).width + PX * .3;
    return { u0: .5 - w / 2 / W, u1: .5 + w / 2 / W, v0: 1 - (PX * PAD + LH * (i + 1)) / TH, v1: 1 - (PX * PAD + LH * i) / TH, aspect: w / LH };
  };
  const pos = [], uv = [], col = [], idx = [];
  const vert = (p, u, v, c) => { pos.push(p.x, p.y, p.z); uv.push(u, v); col.push(...c); return pos.length / 3 - 1; };

  const name = band(0), SH = 24, SR = F.R2 + 1.1, SV = 178, span = SH * name.aspect / SR / D, N = 48, WHITE = [1.25, 1.2, 1.08];
  P.arc(m, F.R2 - 1, F.R2 + .7, SV - 5, SV + SH + 5, -(F.SIGN_PHI + span / 2 + 2) * D, -(F.SIGN_PHI - span / 2 - 2) * D, 'dark');
  for (let i = 0; i <= N; i++) {
    const u = i / N, φ = F.SIGN_PHI - span / 2 + u * span, uu = name.u1 - (name.u1 - name.u0) * u;
    vert(cp(SR, φ, SV), uu, name.v1, WHITE); vert(cp(SR, φ, SV + SH), uu, name.v0, WHITE);
    if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
  }
  const AMBER = [2.6, 1.8, .45], up = new V(Math.cos(RIDER_UP * D), 0, Math.sin(RIDER_UP * D)), right = new V(Math.sin(RIDER_UP * D), 0, -Math.cos(RIDER_UP * D));
  for (const [line, φ] of [[1, 90], [2, 270], [3, 0]]) {
    const b = band(line), h = 12, w = h * b.aspect, c = cp(118, φ, F.V5 + 1.5);
    const k = pos.length / 3, corner = (su, sv) => c.clone().addScaledVector(right, su * w / 2).addScaledVector(up, sv * h / 2);
    vert(corner(-1, -1), b.u0, b.v0, AMBER); vert(corner(1, -1), b.u1, b.v0, AMBER); vert(corner(1, 1), b.u1, b.v1, AMBER); vert(corner(-1, 1), b.u0, b.v1, AMBER);
    idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  sg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  sg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  sg.setIndex(idx);
  const signMat = new THREE.MeshBasicMaterial({ map: tex, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const sign = new THREE.Mesh(sg, signMat);
  sign.userData.casts = false;
  group.add(sign);

  // ---------- the heavy track's long run ----------
  // Below the module's part, down the tether toward Midway. It casts no shadow, so the sun's map keeps its depth.

  const LONG = 40000, V0 = F.JUNCTION + 60, run = mergeGeometries(F.RAIL.z.map(z => new THREE.BoxGeometry(F.RAIL.w - .2, LONG - V0, F.RAIL.w - .2).translate(F.RAIL.x, F.Y0 - (LONG + V0) / 2, z)));
  const rail = new THREE.Mesh(run, ctx.patch(new THREE.MeshStandardMaterial({ color: 0x2b323b, roughness: .8, metalness: .25 })));
  rail.userData.casts = false;
  group.add(rail);

  // ---------- light ----------
  // Floodlight pools on the rock round the plinth, of mixed strength, with gaps at the yard and the bay and one cool
  // lamp in the bay. The dock's point light sits beside the berths, clear of the lanes and of the camera's way out.

  for (const [φ, power, range] of [[72, .9, 220], [104, .55, 170], [138, 1, 240], [166, .45, 160], [198, .8, 210], [230, .5, 160], [256, .75, 200], [312, .4, 170]]) {
    ctx.lamp({ p: cp(604, φ, 24), color: φ > 270 ? [.8, .9, 1] : [1, .9, .75], power, range });
  }
  ctx.light?.points?.dock?.position.set(-25, F.Y0 - 420, 0);

  // ---------- life ----------

  const L = life(ctx, H);
  m.parts.push({ clip: [...L.clip, signMat, shellMat], sections: new THREE.Group() });

  // ---------- places and views ----------
  // Nearside places frame from below. Only the tier core, the bay and the launch facility open; the tower and the
  // yard stand outside every open box, so their cards keep them whole.

  const place = (key, o) => { const [n, label, text, note] = PLACES[key]; ctx.place({ name: n, label, text, note, m, ...o }); };
  const box = (a, b) => new THREE.Box3(new V(...a), new V(...b));
  place('terminal', { pri: 1, at: cp(0, 0, 230), open: true, normal: new V(0, -1, 0), box: box([-300, F.Y0 - 470, -300], [300, F.Y0 + 10, 300]), view: { dist: 2500, pol: 2.1, az: 2.1 } });
  place('bay', { pri: 1, at: cp(400, 315, 160), open: true, normal: cp(1, 315, 0).setY(0).normalize(), box: box([12, F.Y0 - 330, -570], [570, F.Y0 + 10, -12]), view: { dist: 1400, pol: 1.95, az: 315 * D } });
  place('tower', { pri: 2, at: cp(F.TOWER.r, F.TOWER.φ, 396), normal: cp(1, F.TOWER.φ, 0).setY(0).normalize(), view: { dist: 460, pol: 2.05, az: F.TOWER.φ * D + .35 } });
  place('yard', { pri: 2, at: cp(520, 34, 300), normal: cp(1, 34, 0).setY(0).normalize(), view: { dist: 900, pol: 2.1, az: 34 * D + .35 } });
  ctx.view({ name: 'Terminal from the approach', az: 3.83, pol: 1.97, dist: 1550, px: -300, py: F.Y0 - 144, pz: 0 });
  ctx.view({ name: 'Maintenance Bay', az: 315 * D, pol: 1.85, dist: 1500, px: 300, py: F.Y0 - 170, pz: -300 });

  return {
    update: t => L.update(t),
    dock: { y: F.Y0 - F.BERTH, mouth: F.Y0 - F.V5, berth: F.Y0 - F.BERTH, hatch: F.Y0 - F.HATCH },
    hold: L.hold,
  };
}
