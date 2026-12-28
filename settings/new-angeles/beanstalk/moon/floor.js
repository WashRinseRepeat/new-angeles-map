// The ground that people stand on: the land, and inside Lunacent the dome's level floor, which lies a little over it.
// Plain JS, so the engine and the planner (tools/heinlein) get the same numbers. Meters.

// DOME is the glass shell's radius. The floor reaches to it.

export const DOME = 700;

// The concourse under Starport Kaguya's terminal dome: its radius, and its floor's height over the ground at the dome's
// center. at(x, z) gives the ground there, and concourse() the floor for a tube that runs over it, or null elsewhere.

export const CONCOURSE = { r: 196, up: 30 };
export const concourse = (at, sites, x, z) => { const s = sites.kaguya; return s && Math.hypot(x - s.x, z - s.z) < CONCOURSE.r ? at(s.x, s.z) + CONCOURSE.up : null; };

// Buildings in the dome that stay where they are when the Loop's route changes, from the dome's center: the Columbiad
// Arcology, New Angeles Plaza (center, half sizes) and the subdomes (x, z, radius, kind).

export const ARC = [20, -110], PLAZA = [215, 222, 105, 62];
export const SUBS = [[-330, 285, 104, 'geo'], [405, -185, 78, 'glass'], [-300, -330, 70, 'show'], [54, 484, 58, 'rib'], [-545, 90, 44, 'geo'], [330, -420, 50, 'rib']];

// The same as circles [name, x, z, radius] and boxes [name, x0, x1, z0, z1], for the planner.

const ROUND = [['the Columbiad Arcology', ...ARC, 135], ['the miners\' memorial', -10, 92, 38], ['a tower', -92, -232, 19], ['a tower', 140, -246, 17], ...SUBS.map(([x, z, r]) => ['a subdome', x, z, r])];
const BOXES = [['the government hall', 114, 158, 170, 274], ['the NAPD office', 270, 316, 169, 275], ['a plaza screen', 113, 146, 266, 270]];

// The fixed building nearest to a point given from the dome's center, and how far off it is.

export function fixedNear(x, z) {
  let best = { d: 1e9, name: '' };
  const see = (name, d) => { if (d < best.d) best = { d, name }; };
  for (const [name, a, b, r] of ROUND) see(name, Math.hypot(x - a, z - b) - r);
  for (const [name, x0, x1, z0, z1] of BOXES) see(name, Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1)));
  return best;
}

// The height of Lunacent's floor: half a meter over the highest land under the dome. at is the land's height.

export function floorOf(at, { x, z }) {
  let top = -1e9;
  for (let i = 0; i < 60; i++) for (let k = 0; k <= 7; k++) { const a = i / 30 * Math.PI, r = k / 7 * DOME; top = Math.max(top, at(x + Math.cos(a) * r, z + Math.sin(a) * r)); }
  return top + .5;
}

// at(x, z) with the floor in it. sites() gives plan.json's places, which the planner moves. land is the height without the floor.

export function floored(at, sites) {
  let key = '', site = null, F = 0;
  const f = (x, z) => {
    const s = sites().lunacent, k = s && `${s.x},${s.z}`;
    if (k !== key) { key = k; site = s; F = s ? floorOf(at, s) : 0; }
    return site && Math.hypot(x - site.x, z - site.z) < DOME ? F : at(x, z);
  };
  return Object.assign(f, { land: at });
}
