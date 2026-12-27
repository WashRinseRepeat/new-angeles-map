// The train map is a full-screen schematic of the maglev lines beside a board. The board names the station the ride
// starts at and holds one button per train that leaves it. A click on any station moves the start there. Stations,
// lines and trains all take the keyboard.

import { linePoints, offsetLine, stationOrder } from './schematic.js';

const G = 40, GAP = 7, BEND = 8;

// A label side is a unit direction from its station and a text anchor.

const LABEL = { n: [0, -1, 'middle'], s: [0, 1, 'middle'], e: [1, 0, 'start'], w: [-1, 0, 'end'],
  ne: [.7, -.7, 'start'], nw: [-.7, -.7, 'end'], se: [.7, .7, 'start'], sw: [-.7, .7, 'end'] };
const esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const P = ([x, y]) => [x * G, y * G];
const f = p => p.map(v => v.toFixed(1)).join(' ');
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]], len = v => Math.hypot(...v);
const toScreen = M => ([x, y]) => ({ x: M.a * x + M.c * y + M.e, y: M.b * x + M.d * y + M.f });

// Landmark outlines in px before SIZE scales them. The base sits at y 0 and the shape rises into negative y. A helix
// has two strands and a rung where they stand far apart.

const helix = (h, w, turns) => {
  const x = t => w * Math.sin(t * turns * 2 * Math.PI), n = turns * 4;
  const strand = s => 'M' + Array.from({ length: 41 }, (_, i) => f([s * x(i / 40), -h * i / 40])).join('L');
  const rungs = Array.from({ length: n - 1 }, (_, i) => (i + 1) / n).filter(t => Math.abs(x(t)) > w / 2);
  return strand(1) + strand(-1) + rungs.map(t => `M${f([-x(t), -h * t])}L${f([x(t), -h * t])}`).join('');
};
const ring = (y, r) => `M${-r} ${y}A${r} ${r * .32} 0 0 0 ${r} ${y}`;
const SHAPES = {
  beanstalk: 'M-40 8C-16 6-8-4-6-24H6C8-4 16 6 40 8M-48 8H48M-9-24H9M-7-28H7M-26 8C-12 4-5-6-3-24M26 8C12 4 5-6 3-24M-7-28V-32H7V-28',
  nbn: 'M-12 0V-40H12V0ZM-8-40V-48H8V-40M0-48V-60M-12-10H12M-12-20H12M-12-30H12M-4 0V-40M4 0V-40',
  jinteki: helix(56, 8, 2),
  haas: `M-14 0C-8-3-5.5-16-4-40M14 0C8-3 5.5-16 4-40M-4-40H4M-4-40Q-4.6-46-2-50M4-40Q4.6-46 2-50M-1.4-40Q-1.6-45-.5-48.5M1.4-40Q1.6-45 .5-48.5${ring(0, 14)}${ring(-14, 7.6)}${ring(-27, 5.4)}`,
  weyland: `M-8 0V-52M8 0V-52${ring(0, 8)}M-8-52A8 2.6 0 0 1 8-52A8 2.6 0 0 1-8-52`,
};
const RINGS = { weyland: [-12, -24, -36, -48].map(y => ring(y, 9.5)).join('') };
const SIZE = { beanstalk: 1.2, nbn: 1.1, jinteki: 1.1, haas: 1, weyland: 1 };
const SHORT = { 'NBN Headquarters': 'NBN', 'Jinteki HQ': 'Jinteki', 'Haas-Bioroid HQ': 'Haas-Bioroid', 'Weyland HQ': 'Weyland' };

// start is the station the ride starts at, and it always holds one. starts keeps it per schematic, so New Angeles and
// the Moon each open at their own last start. picked is a line the reader chose to see alone. A pick can move the
// start, and before keeps the old start for when the pick ends. peek is the line, and maybe the direction, under the
// pointer or the focus.

let el, svg, board, opts, lines, start, picked, before, peek, spots;
const starts = new WeakMap();

// Each line gets its drawn points (offset to its side of the bundle), the index of each path entry, its station keys
// and its rounded path with sample points. The track holds points every 3 units along the path, so the label and
// pointer tests read no SVG geometry.

function prepare({ schematic: sc }) {
  const nodes = { ...sc.stations, ...sc.bends };
  return Object.entries(sc.lines).map(([name, l]) => {
    const { pts, at } = linePoints(l, nodes);
    const keys = l.path.map(e => e.replace('|', ''));
    const o = offsetLine(pts.map(P), (l.side ?? 0) * GAP / 2), j = keys.indexOf(keys.at(-1));
    if (keys[0] !== keys.at(-1) && j < keys.length - 1) joinEnd(o, at[j]);
    const c = curve(o);
    return { name, color: l.color, pts: o, at, keys, closed: keys[0] === keys.at(-1), stops: stationOrder(l, sc.stations).length, ...c,
      track: along(c.samples, 3) };
  });
}

// A polyline with small round corners, as path data and as points about 1 px apart.

function curve(pts) {
  let d = 'M' + f(pts[0]), at = pts[0];
  const samples = [], line = q => {
    const n = Math.ceil(len(sub(q, at)));
    for (let k = 0; k < n; k++) samples.push([at[0] + (q[0] - at[0]) * k / n, at[1] + (q[1] - at[1]) * k / n]);
    at = q;
  };
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i], a = sub(pts[i - 1], p), b = sub(pts[i + 1], p), r = Math.min(BEND, len(a) / 2, len(b) / 2);
    const u = r ? [p[0] + a[0] * r / len(a), p[1] + a[1] * r / len(a)] : p, v = r ? [p[0] + b[0] * r / len(b), p[1] + b[1] * r / len(b)] : p;
    d += `L${f(u)}Q${f(p)} ${f(v)}`;
    line(u);
    for (let k = 0; k < 12; k++) { const t = k / 12, w = 1 - t; samples.push([w * w * u[0] + 2 * w * t * p[0] + t * t * v[0], w * w * u[1] + 2 * w * t * p[1] + t * t * v[1]]); }
    at = v;
  }
  line(pts.at(-1));
  samples.push(at);
  return { d: d + 'L' + f(pts.at(-1)), samples };
}

// Points every step units along a polyline, from its start.

function along(S, step) {
  const out = [S[0]];
  let need = step;
  for (let i = 1; i < S.length; i++) {
    const a = S[i - 1], g = len(sub(S[i], a));
    let t = 0;
    while (g - t >= need) { t += need; need = step; out.push([a[0] + (S[i][0] - a[0]) * t / g, a[1] + (S[i][1] - a[1]) * t / g]); }
    need -= g - t;
  }
  return out;
}

// An open line that ends on its own earlier track, like a balloon, stops where its last leg meets the drawn track
// at node index k. The leg stretches or shrinks to that point, so it neither overshoots nor falls short.

function joinEnd(o, k) {
  const p = o.at(-2), e = o.at(-1), r0 = sub(e, p), r = [r0[0] * (1 + 2 * GAP / len(r0)), r0[1] * (1 + 2 * GAP / len(r0))];
  const track = curve(o.slice(0, k + 2)).samples;
  let best = Infinity;
  track.slice(1).forEach((s1, i) => {
    const q = track[i], v = sub(s1, q), d = r[0] * v[1] - r[1] * v[0], w = sub(q, p);
    if (!d) return;
    const t = (w[0] * v[1] - w[1] * v[0]) / d, u = (w[0] * r[1] - w[1] * r[0]) / d;
    if (t > .5 && t <= 1 && u >= 0 && u <= 1) best = Math.min(best, t);
  });
  if (best < Infinity) o[o.length - 1] = [p[0] + r[0] * best, p[1] + r[1] * best];
}

// The trains of line L that leave the start. Forward is the next stop in ride order and backward the one before it. A
// tour has forward only, and an open line has none past its ends.

function trainsOf(L) {
  const R = opts.rides.find(r => r.name === L.name), st = opts.schematic.stations;
  const stn = L.keys.map((k, i) => k in st ? i : -1).filter(i => i >= 0), last = stn.at(-1), i = L.keys.indexOf(start);
  if (!R || i < 0) return [];
  const out = [], pos = stn.indexOf(i);
  const fwd = pos < stn.length - 1 ? stn[pos + 1] : null, back = i === 0 && L.closed ? stn.at(-2) : pos > 0 ? stn[pos - 1] : null;
  const seg = (a, b) => a <= b ? L.pts.slice(a, b + 1) : L.pts.slice(b, a + 1).reverse();
  const add = (dir, from, to, name) => out.push({ L, dir, name, leg: seg(L.at[from], L.at[to]) });

  // A tour past its last station runs on to the end of its balloon and back up its stem to the next stop.

  if (R.tour) {
    const si = R.stops.findIndex(s => s.name === start), nx = R.stops[si + 1]?.name;
    if (nx && fwd !== null) add(1, i, fwd, nx);
    else if (nx) {
      const stem = seg(L.at[L.keys.indexOf(L.keys.at(-1))], L.at[L.keys.indexOf(nx)]);
      out.push({ L, dir: 1, name: nx, leg: [...seg(L.at[i], L.pts.length - 1), ...stem] });
    }
    return out;
  }
  if (fwd !== null) add(1, i, fwd, L.keys[fwd]);
  if (back !== null) add(-1, i === 0 && L.closed ? last : i, back, L.keys[back]);
  return out;
}

// The lines that stop at station n, each once, with the index of its drawn point.

const spotsAt = n => lines.flatMap(l => l.keys.flatMap((k, i) => k === n ? [{ l, i: l.at[i] }] : []))
  .filter((s, j, a) => a.findIndex(t => t.l === s.l) === j);

// An interchange is a capsule on the 0°, 45°, 90° or 135° axis. It spans the points where its lines stop and covers
// every stretch of those lines within CAP_R units of the station, with half the lit line's width and a margin. The
// samples run 1 unit past CAP_R, since they sit about 1 unit apart. The axis that needs the thinnest capsule wins.

const CAP_R = 6, CAP_MIN = 7;
const toSeg = (p, a, b) => {
  const v = sub(b, a), l2 = v[0] ** 2 + v[1] ** 2, t = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * v[0] + (p[1] - a[1]) * v[1]) / l2)) : 0;
  return len(sub(p, [a[0] + v[0] * t, a[1] + v[1] * t]));
};

function capsule(spots, ps, c, o) {
  const q = [...ps, ...spots.flatMap(({ l }) => l.samples.filter(s => len(sub(s, o)) <= CAP_R + 1))];
  let best;
  for (const [ax, ay] of [[1, 0], [Math.SQRT1_2, Math.SQRT1_2], [0, 1], [-Math.SQRT1_2, Math.SQRT1_2]]) {
    const along = ps.map(p => (p[0] - c[0]) * ax + (p[1] - c[1]) * ay), lo = Math.min(...along), hi = Math.max(...along);
    const ends = hi - lo < .5 ? [c, c] : [lo, hi].map(v => [c[0] + ax * v, c[1] + ay * v]);
    const r = Math.max(CAP_MIN, Math.max(...q.map(p => toSeg(p, ...ends))) + 3.25 + 1);
    if (!best || r < best.r - 1e-6 || r < best.r + 1e-6 && hi - lo < best.span) best = { r, ends, span: hi - lo };
  }
  return best;
}

function landmark({ name, shape, at }) {
  const [x, y] = P(at), d = SHAPES[shape];
  if (!d) return '';
  const label = shape === 'beanstalk' ? '' : `<text y="16" text-anchor="middle">${esc(SHORT[name] ?? name)}</text>`;
  return `<g class="lm" transform="translate(${x} ${y})"><g transform="scale(${SIZE[shape]})"><path d="${d}"/>${RINGS[shape] ? `<path class="rings" d="${RINGS[shape]}"/>` : ''}</g>${label}</g>`;
}

// ---------- view ----------
// The board stands at the left. On a phone or a tablet held upright it is a sheet at the bottom. The map fills the
// rest. A wide screen keeps EDGE units beside the tracks for the labels. A phone gives the tracks the width and sets
// them 12 px left, since the longest names stand at the right. view.k is SVG units per screen pixel.

const SHEET = matchMedia('(max-width: 900px) and (max-aspect-ratio: 11/10), (max-width: 560px)'), EDGE = 150;
let view;
function fit() {
  const W = innerWidth, H = innerHeight, b = board.getBoundingClientRect(), sheet = SHEET.matches;
  const free = sheet ? { x: 0, y: 0, w: W, h: b.top } : { x: b.right, y: 0, w: W - b.right, h: H };
  const pts = lines.flatMap(l => l.track), xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const tight = free.w < 620, s = Math.max(.05, Math.min(tight ? (free.w - 56) / (x1 - x0) : free.w / (x1 - x0 + 2 * EDGE), (free.h - (tight ? 64 : 84)) / (y1 - y0)));
  const x = (x0 + x1) / 2 - (free.x + free.w / 2 - (tight ? 12 : 0)) / s, y = (y0 + y1) / 2 - (free.y + free.h / 2) / s;
  view = { k: 1 / s, x, y, free, tight };
  svg.setAttribute('viewBox', [x, y, W / s, H / s].map(v => v.toFixed(2)).join(' '));
  svg.style.setProperty('--u', Math.max(1, .7 / s).toFixed(3));
  svg.classList.toggle('small', s < .7);
}
const px = p => [(p[0] - view.x) / view.k, (p[1] - view.y) / view.k];

// ---------- stations ----------

const through = n => spotsAt(n).map(s => s.l);
const litLines = () => peek ? [peek.L] : picked ? [picked] : through(start);

// Every station's centre, marker and label. A marker is a ring, and an interchange stretches it into a capsule.

function markers() {
  return Object.entries(opts.schematic.stations).map(([n, s]) => {
    const own = spotsAt(n), ps = own.map(s => s.l.pts[s.i]);
    const c = [ps.reduce((t, p) => t + p[0], 0) / ps.length, ps.reduce((t, p) => t + p[1], 0) / ps.length];
    const cap = own.length > 1 ? capsule(own, ps, c, P(s)) : { r: 6.5, ends: [c, c], span: 0 };
    return { n, c, side: s[2], ls: own.map(s => s.l), ends: cap.ends, r: Math.max(cap.r, 5.5 * view.k), far: cap.span / 2 };
  });
}

// A name's shortest break into two rows, such as Florine and Ojeda Bank.

const twoRows = n => n.split(' ').slice(1).map((_, i, a) => { const w = n.split(' '); return [w.slice(0, i + 1).join(' '), w.slice(i + 1).join(' ')]; })
  .reduce((a, b) => !a || Math.max(...b.map(t => t.length)) < Math.max(...a.map(t => t.length)) ? b : a, null);

// Labels are at least 11.5 px tall. They are placed in order of rank, each on its own side of the station if that is
// free, else on the side with the least cover. A side is bad if the label would cover something there, leave the map
// or sit as close to another station as to its own. A long name may take two rows. A label with only bad sides hides,
// unless it names the start or a next stop. The station's marker always shows, and the board names it on a click.

const ruler = document.createElement('canvas').getContext('2d');
function placeLabels(trains) {
  const size = Math.max(12.5 / view.k, view.tight ? 11.5 : 12.5), { free } = view, on = picked ? [picked] : through(start);
  ruler.font = `600 ${size}px ${getComputedStyle(svg).fontFamily}`;
  const rank = s => s.n === start ? 0 : trains.some(t => t.name === s.n) ? 1 : (s.ls.some(l => on.includes(l)) ? 2 : 4) + (s.ls.length > 1 ? 0 : 1);
  const area = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
  const dots = spots.map(s => { const [x, y] = px(s.c), r = s.r / view.k; return { s, left: x - r, right: x + r, top: y - r, bottom: y + r }; });
  const track = lines.flatMap(l => l.track.map(px)), done = [];
  for (const s of [...spots].sort((a, b) => rank(a) - rank(b))) {
    const [x, y] = px(s.c), rows = twoRows(s.n), off = (s.r + s.far) / view.k + (s.n === start ? 11 : 6);
    const spot = (side, text) => {
      const w = Math.max(...text.map(t => ruler.measureText(t).width)), high = size * .62 * text.length;
      const [ux, uy, an] = LABEL[side], cx = x + ux * off, cy = y + uy * (off + high * .73), left = an === 'start' ? cx : an === 'end' ? cx - w : cx - w / 2;
      const box = { left: left - 3, right: left + w + 3, top: cy - high, bottom: cy + high };
      const cover = done.reduce((t, b) => t + area(box, b), 0) + dots.reduce((t, d) => t + (d.s === s ? 0 : area(box, d)), 0);
      const out = Math.max(0, free.x + 4 - box.left) + Math.max(0, box.right - free.x - free.w + 4) + Math.max(0, 4 - box.top) + Math.max(0, box.bottom - free.y - free.h + 4);
      const near = d => Math.hypot(Math.max(box.left - (d.left + d.right) / 2, 0, (d.left + d.right) / 2 - box.right), Math.max(box.top - (d.top + d.bottom) / 2, 0, (d.top + d.bottom) / 2 - box.bottom));
      const own = near(dots.find(d => d.s === s)), astray = dots.some(d => d.s !== s && near(d) < own + 2);
      const cross = track.filter(q => q[0] > box.left && q[0] < box.right && q[1] > box.top && q[1] < box.bottom).length;
      return { box, cx, cy, an, text, bad: cover > 2 || out > 0 || astray, cost: (cover + out) * 100 + (astray ? 200 : 0) + (side === s.side ? 0 : 3 + cross) + (text.length - 1) * 5 };
    };
    const first = spot(s.side, [s.n]), sides = Object.keys(LABEL), all = () => [[s.n], ...(rows ? [rows] : [])].flatMap(t => sides.map(d => spot(d, t)));
    const best = first.cost ? all().reduce((a, b) => b.cost < a.cost ? b : a) : first;
    s.label = best.bad && rank(s) > 1 ? null : best;
    if (s.label) done.push(best.box);
  }
  return size;
}

function stationMarkup(s, size) {
  const g = p => p.map(v => v.toFixed(2)).join(' '), d = `M${g(s.ends[0])}L${g(s.ends[1])}`, w = v => `style="stroke-width:${(2 * v).toFixed(2)}px"`;
  const l = s.label, rim = Math.max(2.2, 1.7 * view.k), X = l && f([view.x + l.cx * view.k]);
  const row = (t, i) => `<tspan x="${X}" y="${f([view.y + (l.cy + size * (.35 + 1.2 * (i - (l.text.length - 1) / 2))) * view.k])}">${esc(t)}</tspan>`;
  return `<g class="stn${s.n === start ? ' start' : ''}" data-st="${esc(s.n)}">
    ${s.n === start ? `<circle class="pulse" cx="${f([s.c[0]])}" cy="${f([s.c[1]])}" r="${(s.r + s.far + 6 * view.k).toFixed(1)}"/>` : ''}
    <path class="rim" d="${d}" ${w(s.r)}/><path class="eye" d="${d}" ${w(s.r - rim)}/>
    ${l ? `<text text-anchor="${l.an}" style="font-size:${(size * view.k).toFixed(2)}px">${l.text.map(row).join('')}</text>` : ''}
    <circle class="hit" data-st="${esc(s.n)}" role="button" tabindex="0" aria-label="Start at ${esc(s.n)}"${s.n === start ? ' aria-current="true"' : ''} cx="${f([s.c[0]])}" cy="${f([s.c[1]])}" r="${(s.r + s.far + 5 * view.k).toFixed(1)}"/></g>`;
}

// Chevrons every 16 px along a leg, clear of both stations, or one at the middle of a short leg. They start r0 units
// from the station. Each one pulses a little later than the one before it, so the light runs the way the train goes.

function chevrons(leg, r0) {
  const { k } = view, segs = leg.slice(1).map((q, i) => ({ p: leg[i], d: sub(q, leg[i]) })), total = segs.reduce((t, g) => t + len(g.d), 0);
  const ts = [];
  for (let t = r0; t < total - 10 * k; t += 16 * k) ts.push(t);
  let i = 0, at = 0;
  return (ts.length ? ts : [total / 2]).map((t, n) => {
    while (at + len(segs[i].d) < t) at += len(segs[i++].d);
    const { p, d } = segs[i], r = (t - at) / len(d);
    return `<path d="M-3-4.5L2 0-3 4.5" style="animation-delay:${(n * .09 - 60).toFixed(2)}s" ` +
      `transform="translate(${f([p[0] + d[0] * r, p[1] + d[1] * r])}) rotate(${(Math.atan2(d[1], d[0]) * 180 / Math.PI).toFixed(1)}) scale(${(1.1 * k).toFixed(3)})"/>`;
  }).join('');
}

// ---------- board ----------

const angle = leg => { const [x, y] = sub(leg[leg.findIndex((p, n) => n && len(sub(p, leg[0])) > .01)], leg[0]); return Math.atan2(y, x) * 180 / Math.PI; };

// The station of line L that lies nearest to the start on the schematic. A pick of L moves the start there.

const nearestOn = L => {
  const st = opts.schematic.stations, d = n => Math.hypot(st[n][0] - st[start][0], st[n][1] - st[start][1]);
  return L.keys.filter(n => n in st).reduce((a, b) => d(b) < d(a) ? b : a);
};

function boardMarkup(trains) {
  // A pick that moved the start leads the list.

  const here = through(start).sort((a, b) => before ? (b === picked) - (a === picked) : 0), body = (l, note) => `<i></i><span>${esc(l.name)}</span>${note ? `<small>${esc(note)}</small>` : ''}`;
  const head = (l, note, cls = '') => `<button class="name${cls}" data-line="${esc(l.name)}" aria-pressed="${l === picked}" style="--c:${l.color}">${body(l, note)}</button>`;

  // The only line of a station is lit already, so its name is no button.

  const own = l => l === picked ? head(l, before && before !== start ? `Back to ${before}` : 'Show all') : here.length > 1 ? head(l, 'Show line') : `<div class="name">${body(l)}</div>`;
  const go = t => `<button class="ride" data-line="${esc(t.L.name)}" data-dir="${t.dir}" data-to="${esc(t.name)}" aria-label="Ride the ${esc(t.L.name)}, next stop ${esc(t.name)}">
    <svg viewBox="-9 -9 18 18" aria-hidden="true"><path d="M-7-2H0V-7L8 0 0 7V2H-7Z" transform="rotate(${angle(t.leg).toFixed(1)})"/></svg><span>${esc(t.name)}</span></button>`;
  const rest = lines.filter(l => !here.includes(l));
  return `<div class="kicker">Choose a train by its next stop</div>` +
    here.map(l => `<div class="grp" style="--c:${l.color}">${own(l)}<div class="go">${trains.filter(t => t.L === l).map(go).join('')}</div></div>`).join('') +
    (rest.length ? `<div class="kicker">Other lines</div>${rest.map(l => head(l, `from ${nearestOn(l)}`, ' more')).join('')}` : '');
}

// ---------- drawing ----------

function draw() {
  const sc = opts.schematic, trains = through(start).flatMap(trainsOf), title = board.querySelector('h2 b'), list = board.querySelector('.list'), moved = title.textContent !== start;
  title.textContent = start;
  list.innerHTML = boardMarkup(trains);
  if (moved) list.scrollTop = 0;
  board.classList.remove('more');
  more();
  fit();
  spots = markers();
  const size = placeLabels(trains), root = sc.landmarks?.find(l => l.shape === 'beanstalk'), s0 = spots.find(s => s.n === start);
  svg.querySelector('.base').innerHTML = `<g class="lms">${(sc.landmarks ?? []).map(landmark).join('')}</g><g class="lns">` +
    lines.map(l => `<g class="ln" data-line="${esc(l.name)}" style="--c:${l.color}">${['glow', 'line', 'core'].map(c => `<path class="${c}" d="${l.d}"/>`).join('')}</g>`).join('') + '</g>' +
    trains.map(t => `<g class="chev" data-line="${esc(t.L.name)}" data-dir="${t.dir}">${chevrons(t.leg, s0.r + s0.far + 12 * view.k)}</g>`).join('') +
    spots.map(s => stationMarkup(s, size)).join('');
  svg.querySelector('.cable').setAttribute('d', root ? (([x, y]) => `M${x} ${y - 32 * SIZE.beanstalk}V${view.y - 10}`)(P(root.at)) : '');
  light();
}

// While the list goes on below, a button at its foot says so and scrolls to its end.

function more() {
  const l = board.querySelector('.list');
  board.classList.toggle('more', l.scrollTop + l.clientHeight < l.scrollHeight - 4);
}

// Lights the lines in view: the one under the pointer, else the picked one, else all that leave the start. A lit line
// draws above the others.

function light() {
  const on = litLines(), lns = svg.querySelector('.lns');
  for (const g of [...lns.children]) {
    const lit = on.some(l => l.name === g.dataset.line);
    if (lit && !g.classList.contains('on')) lns.append(g);
    g.classList.toggle('on', lit);
  }
  for (const g of svg.querySelectorAll('.chev')) {
    g.classList.toggle('on', on.some(l => l.name === g.dataset.line) && (!peek?.dir || peek.dir === +g.dataset.dir));
    g.classList.toggle('hot', !!peek?.dir);
  }
  for (const g of svg.querySelectorAll('.stn')) {
    g.classList.toggle('on', spots.find(s => s.n === g.dataset.st).ls.some(l => on.includes(l)));
    g.classList.toggle('to', g.dataset.st === peek?.to);
  }
  for (const b of board.querySelectorAll('.name')) b.classList.toggle('lit', b.dataset.line === peek?.L.name);
}

// ---------- input ----------
// A click or a tap goes to the nearest station within reach of its marker or on its name, and then to the nearest line.
// On a track the reach of the markers shrinks, most for stations of other lines, so the stretch between two stations
// picks the line.

function under({ clientX: x, clientY: y, pointerType }) {
  const best = (list, d) => list.reduce((a, v) => { const n = d(v); return n < a.d ? { v, d: n } : a; }, { d: Infinity });
  const ln = best(lines, l => Math.min(...l.track.map(q => { const [a, b] = px(q); return Math.hypot(x - a, y - b); })));
  const touch = pointerType === 'touch', onTrack = ln.d <= 8, slack = touch && !onTrack ? 8 : 0;
  const st = best(spots, s => {
    const [a, b] = px(s.c), l = s.label?.box, dot = Math.hypot(x - a, y - b) - (s.r + s.far) / view.k;
    const name = l ? Math.hypot(Math.max(l.left - x, 0, x - l.right), Math.max(l.top - y, 0, y - l.bottom)) : Infinity;
    const reach = !onTrack ? (touch ? 26 : 14) : !s.ls.includes(ln.v) ? 4 : touch ? 15 : 9;
    return Math.min(dot <= reach ? dot : Infinity, name <= slack ? name : Infinity);
  });
  if (st.v) return { st: st.v.n };
  return ln.d <= (touch ? 18 : 12) ? { L: ln.v } : null;
}

const lineOf = e => lines.find(l => l.name === e.dataset.line);
function setStart(n) {
  start = n;
  before = null;
  if (!through(n).includes(picked) || through(n).length < 2) picked = null;
}
function unpick() {
  picked = null;
  start = before ?? start;
  before = null;
}
function pick(L) {
  if (L === picked) return unpick();
  picked = L;
  if (through(start).includes(L)) return;
  before ??= start;
  start = nearestOn(L);
}

// A click that opens, changes or closes the map puts something else under the pointer. So the next press on that spot
// within 400 ms does nothing, wherever it lands. Each dropped click starts the 400 ms again.

let seen = { t: -1e4 }, guard = seen;
const arm = () => { guard = seen; };
for (const type of ['pointerdown', 'pointerup', 'click', 'dblclick']) addEventListener(type, e => {
  if (type === 'click' && !e.detail) return;
  const now = { t: e.timeStamp, x: e.clientX, y: e.clientY }, twin = now.t - guard.t < 400 && Math.hypot(now.x - guard.x, now.y - guard.y) < 9;
  if (twin) { e.stopImmediatePropagation(); e.preventDefault(); }
  if (type !== 'click') return;
  seen = now;
  if (twin) arm();
}, true);

// A held Enter or Space acts once in the map and on the button that opens it.

addEventListener('keydown', e => {
  if (e.repeat && (e.key === 'Enter' || e.key === ' ') && e.target.closest?.('#trainmap, [data-tab=ride]')) { e.preventDefault(); e.stopImmediatePropagation(); }
}, true);

// A leave without a ride ends the pick, so the map opens again at the start the reader chose.

function leave() {
  unpick();
  opts.onClose();
}

function build() {
  el = document.createElement('div');
  el.id = 'trainmap';
  el.hidden = true;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.innerHTML = `<div class="board panel"><div class="top"><button class="x">×</button>
      <div class="kicker"></div><h2 aria-live="polite">Start at <b></b></h2><p class="hint">Pick any station on the map to start there.</p></div><div class="list"></div><button class="down">More lines ↓</button></div>
    <svg role="group"><defs>
      <filter id="tmGlow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="5"/></filter>
      <pattern id="tmDots" width="${G}" height="${G}" patternUnits="userSpaceOnUse"><circle cx="0" cy="0" r="1.1"/></pattern>
    </defs><rect class="dots" x="-4000" y="-4000" width="8000" height="8000"/><path class="cable"/><g class="base"></g></svg>`;
  document.body.append(el);
  svg = el.querySelector(':scope > svg');
  board = el.querySelector('.board');

  el.addEventListener('click', arm, true);
  board.querySelector('.list').addEventListener('scroll', more, { passive: true });

  // On the board a train starts the ride and a line's name picks the line.

  board.onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.matches('.x')) return leave();
    if (b.matches('.down')) { const l = board.querySelector('.list'); return l.scrollTo({ top: l.scrollHeight, behavior: 'smooth' }); }
    if (b.matches('.ride')) return opts.onRide(opts.rides.find(r => r.name === b.dataset.line).stops.find(s => s.name === start), +b.dataset.dir);
    pick(lineOf(b));
    redraw(`.name[data-line="${CSS.escape(b.dataset.line)}"]`);
  };

  // A click from the keyboard has no place on the screen, so it goes to the focused station. The focus then moves on
  // to the first train. A drag is no click. The press tells a finger from a mouse, since a click does not in every
  // browser.

  let down = null;
  svg.onpointerdown = e => { down = e; };
  svg.onclick = e => {
    const { clientX: x, clientY: y } = e, press = down ?? e;
    down = null;
    if (e.detail && Math.hypot(x - press.clientX, y - press.clientY) > 10) return;
    const key = !e.detail && e.target.closest('.hit'), at = key ? { st: key.dataset.st } : under({ clientX: x, clientY: y, pointerType: press.pointerType });
    if (at?.st) setStart(at.st); else if (at) pick(at.L); else unpick();
    redraw(key && '.ride');
  };
  svg.onkeydown = e => {
    if (e.key !== 'Enter' && e.key !== ' ' || !e.target.matches('.hit')) return;
    e.preventDefault();
    e.target.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  };

  // What the pointer or the focus rests on shows on the map at once. A click moves the list under a resting pointer,
  // so the pointer counts again once it leaves the spot of the last click.

  let rest = null;
  el.addEventListener('click', e => { rest = e.detail ? { x: e.clientX, y: e.clientY } : null; }, true);
  const rests = e => {
    if (rest && Math.hypot(e.clientX - rest.x, e.clientY - rest.y) >= 4) rest = null;
    return e.pointerType !== 'mouse' || !!rest;
  };
  const show = p => {
    if (peek?.L === p?.L && peek?.dir === p?.dir) return;
    peek = p;
    light();
  };
  const onBoard = e => {
    const b = e.target.closest?.('.ride, .name');
    show(b ? { L: lineOf(b), dir: +b.dataset.dir || 0, to: b.dataset.to } : null);
  };
  board.addEventListener('pointermove', e => rests(e) || onBoard(e));
  board.addEventListener('pointerleave', () => show(null));
  board.addEventListener('focusin', e => e.target.matches(':focus-visible') && onBoard(e));
  board.addEventListener('focusout', () => show(null));
  svg.addEventListener('pointermove', e => {
    if (rests(e)) return;
    const at = under(e);
    svg.style.cursor = at ? 'pointer' : '';
    for (const g of svg.querySelectorAll('.stn')) g.classList.toggle('hot', g.dataset.st === at?.st);
    show(at?.L ? at : null);
  });
  svg.addEventListener('pointerleave', () => {
    for (const g of svg.querySelectorAll('.stn.hot')) g.classList.remove('hot');
    show(null);
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !el.hidden) leave(); });

  // Labels and markers are sized in screen pixels, so a resize or a turned phone redraws the open map once per frame.

  let frame;
  addEventListener('resize', () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => el.hidden || redraw());
  });
}

// A redraw replaces the focused button, so the focus moves to its new copy or to the element that focus names.

function redraw(focus) {
  const had = el.contains(document.activeElement) && document.activeElement, key = had?.matches?.('.hit') ? `.hit[data-st="${CSS.escape(had.dataset.st)}"]`
    : had?.matches?.('.ride') ? `.ride[data-line="${CSS.escape(had.dataset.line)}"][data-dir="${had.dataset.dir}"]` : '';
  draw();
  if (focus || key) el.querySelector(focus || key)?.focus();
  peek = null;
  light();
}

// Opens at the schematic's last start, else at o.home. o.title names the trains in the kicker and for screen readers.
// o.hint replaces the line under the heading.
// The map must show before draw() measures it. The page behind it takes no focus until the map closes.

let behind = [];
export function openTrainMap(o) {
  opts = o;
  if (!el) build();
  const title = o.title ?? 'Maglev', home = o.home ?? 'The Beanstalk';
  el.setAttribute('aria-label', `${title} map`);
  el.querySelector('.x').setAttribute('aria-label', `Close the ${title.toLowerCase()} map`);
  el.querySelector('.top .kicker').textContent = title;
  el.querySelector('.top .hint').textContent = o.hint ?? 'Pick any station on the map to start there.';
  svg.setAttribute('aria-label', `${title} stations`);
  lines = prepare(o);
  picked = before = null;
  start = starts.get(o.schematic);
  if (!(start in o.schematic.stations)) start = home in o.schematic.stations ? home : Object.keys(o.schematic.stations)[0];
  if (el.hidden) behind = [...document.body.children].filter(e => e !== el && !e.inert);
  for (const e of behind) e.inert = true;
  arm();
  el.hidden = false;
  redraw('.ride');
}

export function closeTrainMap() {
  if (!el) return;
  if (opts) starts.set(opts.schematic, start);
  el.hidden = true;
  for (const e of behind) e.inert = false;
  behind = [];
}
