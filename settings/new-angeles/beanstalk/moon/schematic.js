// The Moon's train map in New Angeles' schematic format (engine/trainmap.js), drawn from the built rides, so it follows
// every edit of plan.json. Grid units, x east and y south. Plain JS.
//
// A fisheye spreads the crowded middle and keeps each station's compass bearing. A station that lands within GAP cells of
// another moves to the nearest free cell. Each leg bends once, on the side that touches the fewest stations and legs.
// A label stands on the side away from the middle of its rides. PINS sets a station's cell and label side by hand.

import { legPoints, stationOrder } from '../../../../engine/schematic.js';

export const PINS = {
  'Mons Wolff Observatory': [6, 0, 'n'], 'Melange Mining': [13, 0, 'n'], 'Clarke Tower': [1, 5, 'w'],
  'Haas Research': [8, 4, 'n'], 'The Docklands': [6, 6, 'w'], 'Lunacent': [11, 7, 'e'], 'Outer Docklands': [4, 8, 'e'],
  'Tsuki-no-Miyako': [2, 10, 'w'], 'Outer Lunacent': [11, 10, 'e'], 'Jinteki Development Complex': [4, 12, 'se'],
  'Blue Sun Fusion Plant': [9, 12, 's'], 'Armstrong base': [2, 14, 'w'], 'Tranquility Home': [2, 17, 'w'],
  'Club Luna': [16, 17, 'e'], "L'Hôtel Tycho": [8, 20, 's'], 'Melange Subsidiary Station': [13, 20, 's'],
  'Angel Arena': [8, 7, 'w'], 'Starport Kaguya': [11, 14, 'w'],
};

const SPAN = 22, GAP = 2, BULGE = .6, SIDES = ['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne'];
const key = n => n.trim().toLowerCase(), cheb = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]));
const rideable = rides => rides.filter(r => r.path.stops.length > 1);

// Stations: one per name, at the mean of its stops, with the rides that stop there.

function stationsOf(rides) {
  const by = new Map();
  for (const r of rideable(rides)) for (const o of r.path.stops) {
    const s = by.get(key(o.name)) ?? { name: o.name, x: 0, z: 0, n: 0, rides: new Set() };
    Object.assign(s, { x: s.x + o.x, z: s.z + o.z, n: s.n + 1 }).rides.add(r);
    by.set(key(o.name), s);
  }
  return by;
}

// The distance from p to the polyline pts, and whether two segments cross or overlap.

const toSeg = (p, a, b) => {
  const vx = b[0] - a[0], vy = b[1] - a[1], l2 = vx * vx + vy * vy, t = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * vx + (p[1] - a[1]) * vy) / l2)) : 0;
  return Math.hypot(p[0] - a[0] - vx * t, p[1] - a[1] - vy * t);
};
const toLine = (p, pts) => Math.min(...pts.slice(1).map((q, i) => toSeg(p, pts[i], q)));
const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
function meets([a, b], [c, d]) {
  const d1 = cross(c, d, a), d2 = cross(c, d, b), d3 = cross(a, b, c), d4 = cross(a, b, d);
  if (!d1 && !d2) return toSeg(a, c, d) + toSeg(b, c, d) < 1e-9 || toSeg(c, a, b) + toSeg(d, a, b) < 1e-9 ? 'overlap' : null;
  return d1 * d2 < 0 && d3 * d4 < 0 ? 'cross' : null;
}

// The least-squares affine map from the pairs' first points to their second, or a shift with fewer than three pairs.

function affine(pairs) {
  const n = pairs.length, mean = i => [0, 1].map(k => pairs.reduce((t, p) => t + p[i][k], 0) / (n || 1)), a = mean(0), b = mean(1);
  const shift = p => [p[0] - a[0] + b[0], p[1] - a[1] + b[1]];
  if (n < 3) return n ? shift : p => p;
  let xx = 0, xy = 0, yy = 0;
  const r = [[0, 0], [0, 0]];
  for (const [p, q] of pairs) {
    const x = p[0] - a[0], y = p[1] - a[1];
    xx += x * x; xy += x * y; yy += y * y;
    for (const k of [0, 1]) { r[k][0] += x * (q[k] - b[k]); r[k][1] += y * (q[k] - b[k]); }
  }
  const det = xx * yy - xy * xy;
  if (Math.abs(det) < 1e-9) return shift;
  const m = r.map(([u, v]) => [(u * yy - v * xy) / det, (v * xx - u * xy) / det]);
  return p => [0, 1].map(k => m[k][0] * (p[0] - a[0]) + m[k][1] * (p[1] - a[1]) + b[k]);
}

export function schematicOf(rides, pins = PINS) {
  const by = stationsOf(rides), all = [...by.values()].map(s => Object.assign(s, { x: s.x / s.n, z: s.z / s.n }));
  if (!all.length) return { stations: {}, bends: {}, lines: {}, landmarks: [] };
  const cx = all.reduce((t, s) => t + s.x, 0) / all.length, cz = all.reduce((t, s) => t + s.z, 0) / all.length;
  const far = Math.max(1, ...all.map(s => Math.hypot(s.x - cx, s.z - cz)));
  for (const s of all) {
    const dx = s.x - cx, dz = s.z - cz, r = Math.hypot(dx, dz) || 1, u = (r / far) ** BULGE;
    s.p = [dx / r * u, dz / r * u];
  }
  const ext = Math.max(...[0, 1].map(i => Math.max(...all.map(s => s.p[i])) - Math.min(...all.map(s => s.p[i])))) || 1;
  for (const s of all) s.want = s.p.map(v => v * SPAN / ext);

  // Pins live in their own frame. An affine fit to the pinned stations carries the others into it, so a new stop lands
  // near its neighbors. Pinned stations go first, then interchanges, then from the middle out.

  const fit = affine(all.filter(s => pins[s.name]).map(s => [s.want, pins[s.name]]));
  for (const s of all) s.want = fit(s.want);
  const placed = [], free = c => placed.every(q => cheb(c, q.at) >= GAP);
  const order = [...all].sort((a, b) => !!pins[b.name] - !!pins[a.name] || b.rides.size - a.rides.size || Math.hypot(...a.want) - Math.hypot(...b.want));
  for (const s of order) {
    const pin = pins[s.name];
    if (pin) { s.at = [pin[0], pin[1]]; placed.push(s); continue; }
    const c = s.want.map(Math.round);
    let best = null;
    for (let d = 0; d < 40 && !best; d++) for (let i = -d - 1; i <= d + 1; i++) for (let j = -d - 1; j <= d + 1; j++) {
      const at = [c[0] + i, c[1] + j], e = Math.hypot(at[0] - s.want[0], at[1] - s.want[1]);
      if (cheb(at, c) <= d + 1 && free(at) && (!best || e < best.e)) best = { at, e };
    }
    s.at = best.at;
    placed.push(s);
  }

  // Labels face away from the middle of the station's rides.

  const mid = r => { const ss = all.filter(s => s.rides.has(r)); return [0, 1].map(i => ss.reduce((t, s) => t + s.at[i], 0) / ss.length); };
  const mids = new Map(rideable(rides).map(r => [r, mid(r)]));
  for (const s of all) {
    const m = [0, 1].map(i => [...s.rides].reduce((t, r) => t + mids.get(r)[i], 0) / s.rides.size), v = [s.at[0] - m[0], s.at[1] - m[1]];
    s.side = pins[s.name]?.[2] ?? (Math.hypot(...v) < .5 ? 'e' : SIDES[((Math.round(Math.atan2(v[1], v[0]) / (Math.PI / 4)) % 8) + 8) % 8]);
  }

  // Legs, ride by ride. Each picks the bend that touches the fewest other stations and drawn legs and turns least.

  const drawn = [], lines = {};
  rideable(rides).forEach((r, n) => {
    const keys = r.path.stops.map(o => by.get(key(o.name))), loop = r.path.closed, path = [keys[0].name];
    let dir = null;
    const legs = keys.slice(1).concat(loop ? [keys[0]] : []);
    legs.forEach((b, i) => {
      const a = keys[i];
      const opts = [false, true].map(straight => {
        const pts = legPoints(a.at, b.at, straight), segs = pts.slice(1).map((q, k) => [pts[k], q]);
        let cost = straight ? .1 : 0;
        for (const s of all) if (s !== a && s !== b && toLine(s.at, pts) < .9) cost += 10;
        for (const g of segs) for (const h of drawn) { const m = meets(g, h); if (m) cost += m === 'overlap' ? 6 : 3; }
        const d0 = [pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]];
        const turn = dir && Math.acos(Math.max(-1, Math.min(1, (dir[0] * d0[0] + dir[1] * d0[1]) / Math.hypot(...dir) / Math.hypot(...d0)))) * 180 / Math.PI;
        if (turn > 135.5) cost += 20; else if (turn > 90.5) cost += 2;
        return { straight, pts, segs, cost };
      });
      const best = opts[1].cost < opts[0].cost ? opts[1] : opts[0], e = best.pts.at(-1), q = best.pts.at(-2);
      drawn.push(...best.segs);
      dir = [e[0] - q[0], e[1] - q[1]];
      path.push((best.straight ? '|' : '') + b.name);
    });
    lines[r.name] = { color: r.color ?? '#69f0ae', side: n % 2 ? -1 : 1, path };
  });

  const x0 = Math.min(...all.map(s => s.at[0])), y0 = Math.min(...all.map(s => s.at[1]));
  const shift = Object.keys(pins).length ? [0, 0] : [x0, y0];
  return { stations: Object.fromEntries(all.map(s => [s.name, [s.at[0] - shift[0], s.at[1] - shift[1], s.side]])), bends: {}, lines, landmarks: [] };
}

// The board's rides (engine/trainmap.js): each stop by its station's name on the map, with the ride's id and its own
// name for the stop.

export const boardRides = (rides, sc) => {
  const names = new Map(Object.keys(sc.stations).map(n => [key(n), n]));
  return rideable(rides).map(r => ({ name: r.name, stops: r.path.stops.map(o => ({ name: names.get(key(o.name)) ?? o.name, stop: o.name, id: r.id })) }));
};

// The map stands in for the list when every ride has two stops or more, the names differ, and each line's stations
// follow its stops.

export function fits(sc, rides) {
  const board = boardRides(rides, sc);
  return rides.length > 0 && board.length === rides.length && new Set(rides.map(r => r.name)).size === rides.length && board.every(r => {
    const l = sc.lines[r.name];
    return (l ? stationOrder(l, sc.stations) : []).join('\n') === r.stops.map(o => o.name).join('\n');
  });
}
