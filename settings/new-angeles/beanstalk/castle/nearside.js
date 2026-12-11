// Nearside, the residents' "top": High Frontier, the Casino Club, the medical facility, the Station Resident Habs, a
// construction site with an HHI Orbital Construction Vehicle, a solar farm on booms and forty surface camera masts.
// Names and facts come from Shadow of the Beanstalk (SotB:7332, 7362, 7374, 7382, 7412, 4694) and The Worlds of
// Android (NAD06:3082, 4178). Every shape, size and placement here is INVENTED at the sourcebook art's scale
// (PLAN §1, §3.1).
//
// Nearside faces Earth and the sun, so it is lit head-on. Buildings stand with their roofs toward Earth: their floors
// are level to residents' up (-y), and footings step down the slope under them. Static parts merge into the kit's
// shared and floodlit sets (nearside/kit.js), the sites are in nearside/sites.js, and the movers in nearside/life.js
// and nearside/movers.js.

import * as THREE from 'three';
import { kit } from './nearside/kit.js';
import { life } from './nearside/life.js';
import { highFrontier, casinoClub, medical, habs, construction, solarFarm, masts } from './nearside/sites.js';
import { cameras, ocv, crane, ambulance, crawlers, lifts } from './nearside/movers.js';
import { SUN } from '../space.js';

const D = Math.PI / 180;

// ---------- sites (θ from the Nearside pole, φ round it, degrees; PLAN §3.1) ----------

const HF = { θ: 22, φ: 60, walkTerminal: [12, 52], walkClub: [29, 92] };
const CASINO = { θ: 16, φ: 165, hall: { θ: 17.5, φ: 181 } };
const MED = { θ: 21, φ: 316 };
const CONS = { θ: 50, φ: 255 };
const HABS_A = {
  θ0: 30, θ1: 48, φ0: 175, φ1: 235, sign: 'habsA',
  slabs: [{ θ: 33, φ: 186, h: 120 }, { θ: 37, φ: 214, h: 92, yaw: 8 }, { θ: 43, φ: 196, h: 140 }, { θ: 45, φ: 226, h: 76 }],
  drums: [{ θ: 40, φ: 180 }, { θ: 35, φ: 229, yaw: 20 }],
};
const HABS_B = {
  θ0: 38, θ1: 55, φ0: 320, φ1: 20, sign: 'habsB',
  slabs: [{ θ: 41, φ: 330, h: 110 }, { θ: 46, φ: 352, h: 136, yaw: -6 }, { θ: 50, φ: 8, h: 84 }, { θ: 42, φ: 14, h: 96 }],
  drums: [{ θ: 52, φ: 338 }, { θ: 44, φ: 2, yaw: 15 }],
};
// Solar booms [θ, φ] to [θ, φ], staggered in length and angle.

const SOLAR = { booms: [[63, 91, 65.5, 109], [65.8, 114, 63.6, 139], [69, 94, 71.8, 118], [72.6, 122, 70.4, 138], [75, 101, 74.2, 113]] };

export const STAMPS = [
  { kind: 'flat', θ: HF.θ, φ: HF.φ, r: 90, depth: 4, edge: 90 },
  { kind: 'flat', θ: CASINO.θ, φ: CASINO.φ, r: 70, depth: 4, edge: 40 },
  { kind: 'flat', θ: MED.θ, φ: MED.φ, r: 90, depth: 0, edge: 50 },
  { kind: 'flat', θ: CONS.θ, φ: CONS.φ, r: 90, depth: -12, edge: 60 },
];

// Card texts (Midway's register: one fact and one job) and notes.

const CANON = 'Name and facts from Shadow of the Beanstalk. Shape, size and placement invented.';
const CARDS = {
  hf: ['High Frontier', 'High Frontier', 'Hotel, business and convention center. An underground slidewalk runs here from the terminal.', `${CANON} The ballroom drum and the outside lifts are invented.`],
  casino: ['Casino Club', 'Casino Club', 'High stakes 20 m under the rock, with roulette and craps in microgravity. The walls show feeds from cameras on the surface.', `${CANON} The entry dome and the hall's layout are invented.`],
  med: ['Medical facility', 'Medical', 'The Castle\'s large, well-equipped hospital. Ambulance spaxis land on its roof pad.', 'Facts from The Worlds of Android. Shape, size and placement invented, and so is the ambulance pad.'],
  habsA: ['Station Resident Habs A', 'Habs A', 'Homes in terraced rock and slab blocks. Nearside has the Earth view and the best real estate.', 'Name from the Shadow of the Beanstalk map. Shape, size, placement and the A and B split invented.'],
  habsB: ['Station Resident Habs B', 'Habs B', 'More resident homes. Window bands trace the rock, with older construction modules among the new slabs.', 'Name from the Shadow of the Beanstalk map. Shape, size, placement and the A and B split invented.'],
  cons: ['Construction site', 'Construction', 'New housing going up. Construction here is reviewed, and the largest structures are placed to keep the rock balanced.', 'Facts from Shadow of the Beanstalk: building is reviewed and balanced, and HHI builds orbital construction vehicles. This site is invented.'],
  solar: ['Solar farm', 'Solar farm', 'Arrays on long booms, turned to the sun. They add to the fusion plant\'s power.', 'Stations of the era run large supplemental solar arrays (The Worlds of Android). This farm is invented.'],
};
const card = (k, o) => { const [name, label, text, note] = CARDS[k]; return { name, label, text, note, ...o }; };

// ---------- camera mast sites ----------

// Forty points on a golden spiral over Nearside, clear of every district's site (PLAN §3.1), McNair's counter-missile
// banks and traffic's spaxi pads, picked by farthest-point sampling so they spread evenly. The first stands by the
// Casino Club.

const KEEP_OUT = [
  [0, 0, 14], [34, 105, 14], [HF.θ, HF.φ, 6], [CASINO.θ, CASINO.φ, 3.4], [CASINO.hall.θ, CASINO.hall.φ, 3], [MED.θ, MED.φ, 7],
  [CONS.θ, CONS.φ, 6],
  [54.3, 36.9, 4], [24.7, 271.9, 4], [39.5, 138.8, 4], [82.3, 298.9, 4], [67.7, 207.1, 4], [97, 120.4, 4], [102.7, 65.7, 4],
  [22, 222, 4], [44, 68, 4], [58, 158, 4], [84, 80, 4],
];
const inBox = (θ, φ, t0, t1, p0, p1) => θ > t0 && θ < t1 && ((φ - p0 + 360) % 360) < ((p1 - p0 + 360) % 360);
function mastSites(dirAt) {
  const near = (a, b, deg) => dirAt(...a).dot(dirAt(...b)) > Math.cos(deg * D), cand = [];
  for (let i = 0; i < 900; i++) {
    const c = 1 - (i + .5) / 900 * (1 - Math.cos(82 * D)), θ = Math.acos(c) / D, φ = (i * 137.508) % 360;
    if (θ < 13) continue;
    if (KEEP_OUT.some(([t, p, r]) => near([θ, φ], [t, p], r))) continue;
    if (inBox(θ, φ, 29, 49, 172, 238) || inBox(θ, φ, 37, 56, 317, 23) || inBox(θ, φ, 59, 78, 86, 144)) continue;
    cand.push([θ, φ]);
  }
  const start = [CASINO.θ + 3.6, CASINO.φ - 8], pick = [start], d = cand.map(c => dirAt(...c).dot(dirAt(...start)));
  while (pick.length < 40 && cand.length) {
    let best = 0;
    for (let i = 1; i < cand.length; i++) if (d[i] < d[best]) best = i;
    const c = cand.splice(best, 1)[0];
    d.splice(best, 1);
    pick.push(c);
    const v = dirAt(...c);
    for (let i = 0; i < cand.length; i++) d[i] = Math.max(d[i], dirAt(...cand[i]).dot(v));
  }
  return pick;
}

// ---------- build ----------

export async function build(ctx) {
  const { group, rock, dirAt } = ctx, K = kit(ctx), L = life(ctx, group);
  const t0 = performance.now();

  const hf = highFrontier(K, L, HF);
  const cas = casinoClub(K, L, CASINO, ctx);
  const med = medical(K, L, MED);
  const ha = habs(K, L, HABS_A, rock), hb = habs(K, L, HABS_B, rock);
  const cons = construction(K, L, CONS);
  const sol = solarFarm(K, L, { ...SOLAR, sun: SUN }, rock);
  group.add(sol.mesh);
  const mast = masts(K, L, mastSites((θ, φ) => dirAt(θ, φ)), ctx);
  group.add(K.glass.mesh());
  for (const m of [K.flood.mesh(), K.ballroom.mesh(), K.signs.mesh()]) if (m) group.add(m);

  // Movers.

  cameras(L, mast);
  ocv(ctx, L, group, cons.F, new THREE.Vector3(cons.w / 2 + 22, cons.g + cons.H - 10, 6));
  crane(L, cons.F, cons.crane);
  ambulance(L, med.padFrame, med.padX, med.padY);
  crawlers(L, sol.booms);
  lifts(L, hf.lifts);
  L.finish();

  // ---------- places ----------

  // Each place takes the smooth radial normal at its site, so a steep facet under the pivot does not hide its label
  // from the tether side.

  const az = φ => φ * D, up = (θ, φ) => dirAt(θ, φ).normalize();
  ctx.place(card('hf', { pri: 1, at: hf.S.at(0, 300, 0), normal: up(HF.θ, HF.φ), view: { dist: 1900, pol: 2.0, az: az(HF.φ) + .9 } }));
  ctx.place(card('casino', { pri: 1, m: cas.hall, at: cas.at, normal: up(CASINO.hall.θ, CASINO.hall.φ), box: cas.box, open: false, view: { dist: 340, pol: 2.2, az: az(CASINO.hall.φ) } }));
  ctx.place(card('med', { pri: 2, at: med.at, normal: up(MED.θ, MED.φ), view: { dist: 900, pol: 2.35, az: az(MED.φ) + .3 } }));
  const habAt = (θ, φ) => { const F = K.frame(θ, φ); return F.at(0, 40, 0); };
  ctx.place(card('habsA', { pri: 2, at: habAt(39, 205), normal: up(39, 205), view: { dist: 2300, pol: 2.25, az: az(205) + .2 } }));
  ctx.place(card('habsB', { pri: 2, at: habAt(46, 350), normal: up(46, 350), view: { dist: 2300, pol: 2.2, az: az(350) + .2 } }));
  ctx.place(card('cons', { pri: 2, at: cons.at, normal: up(CONS.θ, CONS.φ), view: { dist: 760, pol: 2.05, az: az(CONS.φ) + .45 } }));
  const sm = sol.booms[0];
  ctx.place(card('solar', { pri: 2, at: sm.B.at(0, sm.len, 0), normal: up(68, 115), view: { dist: 1500, pol: 1.75, az: az(118) } }));

  // Hero views for the menu.

  const p = hf.S.at(0, 300, 0);
  ctx.view({ name: 'High Frontier', dist: 1900, pol: 1.85, az: az(HF.φ) + .6, px: p.x, py: p.y, pz: p.z });
  const q = cons.at;
  ctx.view({ name: 'Construction site', dist: 650, pol: 1.95, az: az(CONS.φ) + .55, px: q.x, py: q.y, pz: q.z });

  ctx.group.userData.nearside = { ms: Math.round(performance.now() - t0), blocks: ha.blocks + hb.blocks, casino: cas.depth };
  return { update: (t, dt) => L.update(t, dt) };
}
