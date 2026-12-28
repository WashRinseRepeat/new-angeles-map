// The tube-lev ride's timetable: the speed at each point of the route. The ride (ride.js) and the planner
// (tools/heinlein) share it, so it needs neither three.js nor the page. INVENTED.

const { abs, max, min, sqrt } = Math, clamp = (v, a, b) => min(b, max(a, v)), lerp = (a, b, k) => a + (b - a) * k;

// The speed at each point of the route, in m/s, and the clock that follows from it. PACE holds what the Tube-lev sliders
// set: the cruising speeds above ground (open) and under it (tunnel), the speed past a surface sight (sight), and the
// seconds to pass a hint's window (glimpse) within the slowest and fastest speed there (slow). A change applies to the
// timetables built after it. brake is the pull into and out of a stop in m/s², firmer than New Angeles' 2.8 because the
// tube-lev runs faster. Speeding up and braking between two limits pulls PUSH times as hard. SIDE is the pull a rider
// feels in a bend, which caps the speed there. A sight slows the train over SPAN meters each way.

export const PACE = { open: 120, tunnel: 100, sight: 105, glimpse: 4, slow: [24, 50], brake: 5 };
export const SIDE = 14, PUSH = 1.75, SPAN = 170;

// How long a train stands at a stop, and at the first and last stops of a line, in seconds. A stop may set its own.

export const DWELL = 3, END_DWELL = 12;

// windows are the hints' openings as { s, len }. grid is the step in meters. A stop halts the train at the grid's nearest
// point. A loop's clock starts at s = 0, and its total is one lap with every dwell. A line's clock covers the trip from
// its first stop to its last (from end to end with fewer than two stops). Its total leaves out the dwells at both ends.
//
// A round is one lap of a loop, or a line's way out and back with the dwells at both ends. It starts with the first
// end's dwell. state(t) gives a train's place at t seconds into the round, for any t. On a line flip(t) is the time at which
// the train is at the same place and heads the other way.

export function timetable(path, windows, grid = 4) {
  const { closed = true, stops = [] } = path, n = max(1, Math.round(path.len / grid)), ds = path.len / n, m = closed ? n : n + 1, at = i => (closed ? ((i % n) + n) % n : clamp(i, 0, n)), gap = (a, b) => { const d = abs(a - b); return closed ? min(d % path.len, path.len - d % path.len) : d; };
  const Q = Array.from({ length: m }, (_, i) => path.sample(i * ds)), dirs = Q.map(q => q.dir), R = max(1, Math.round(24 / ds)), W = max(1, Math.round(16 / ds));
  const cell = s => at(Math.round(s / ds)), line = !closed && stops.length > 1, from = closed || !line ? 0 : cell(stops[0].s), to = !line ? n : cell(stops.at(-1).s);
  const halts = new Set([...stops.map(o => cell(o.s)), ...(closed ? [] : [from, to])]), wait = Array(m).fill(0);
  for (const o of stops) if (closed || (cell(o.s) > from && cell(o.s) < to)) wait[cell(o.s)] += o.dwell;
  let v = dirs.map((_, i) => {
    const s = i * ds, a = dirs[at(i - R)], b = dirs[at(i + R)], turn = Math.acos(clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1));
    let c = min(Q[i].under ? PACE.tunnel : PACE.open, sqrt(SIDE * 2 * R * ds / max(turn, 1e-6)));
    if (!Q[i].under) for (const q of path.sights) if (gap(q.s, s) < SPAN) c = min(c, PACE.sight);
    for (const w of windows) if (gap(w.s, s) < w.len / 2 + 12) c = min(c, clamp(w.len / PACE.glimpse, ...PACE.slow));
    return c;
  });

  // The fastest a train can go this far from the nearest stop.

  const far = Array(m).fill(Infinity);
  for (const i of halts) far[i] = 0;
  for (let i = 1; i < (closed ? 2 * n : m); i++) far[at(i)] = min(far[at(i)], far[at(i - 1)] + ds);
  for (let i = closed ? 2 * n : n - 1; i >= 0; i--) far[at(i)] = min(far[at(i)], far[at(i + 1)] + ds);
  const reach = far.map(d => sqrt(2 * PACE.brake * d));

  // The limits hold after braking and speeding up. Two running means then round off the starts and ends of both. The
  // train still stands at each stop.

  const brake = () => {
    v = v.map((c, i) => min(c, reach[i]));
    for (let i = 1; i < (closed ? 2 * n : m); i++) v[at(i)] = min(v[at(i)], sqrt(v[at(i - 1)] ** 2 + 2 * PUSH * PACE.brake * ds));
    for (let i = closed ? 2 * n : n - 1; i >= (closed ? 1 : 0); i--) v[at(i)] = min(v[at(i)], sqrt(v[at(i + 1)] ** 2 + 2 * PUSH * PACE.brake * ds));
  };
  brake();
  for (let pass = 0; pass < 2; pass++) { const u = v; v = u.map((_, i) => { let t = 0; for (let k = -W; k <= W; k++) t += u[at(i + k)]; return t / (2 * W + 1); }); }
  if (halts.size) brake();

  const T = [0], move = Array(n);
  for (let i = 0; i < n; i++) { move[i] = 2 * ds / max(v[i] + v[at(i + 1)], 1); T.push(T[i] + wait[i] + move[i]); }
  const t0 = T[from], total = T[to] - t0, wrap = (a, m) => ((a % m) + m) % m, along = s => (closed ? wrap(s, path.len) : clamp(s, 0, path.len)) / ds;
  const clock = {
    total,
    speed(s) { const p = along(s), i = Math.floor(p); return lerp(v[at(i)], v[at(i + 1)], p - i); },

    // When the car reaches s. At a stop that is its arrival.

    time(s) { const p = along(s), i = min(n - 1, Math.floor(p)), a = v[i], b = v[at(i + 1)], d = min(1, p - i) * ds; return T[i] - t0 + (d ? wait[i] + 2 * d / max(a + sqrt(a * a + (b * b - a * a) * d / ds), 1e-6) : 0); },

    // Within a step the car speeds up evenly, so its speed has no corners either.

    place(t) {
      t = t0 + (closed ? wrap(t, total) : clamp(t, 0, total));
      let a = 0, b = n;
      while (b - a > 1) { const m = (a + b) >> 1; if (T[m] <= t) a = m; else b = m; }
      const u = max(0, t - T[a] - wait[a]), g = (v[at(a + 1)] - v[a]) / move[a];
      return a * ds + v[a] * u + g * u * u / 2;
    },
  };

  // The stop where the train stands t seconds into the clock, if any. On a line the ends count as well.

  const spots = stops.map(o => ({ o, i: cell(o.s) })), ends = closed ? null : [from, to].map(i => ({ s: i * ds, stop: spots.find(q => q.i === i)?.o ?? null }));
  const halt = t => spots.find(({ i }) => wait[i] && t >= T[i] - t0 && t < T[i] - t0 + wait[i])?.o ?? null;
  const stay = ends?.map(e => e.stop?.dwell ?? END_DWELL), round = closed ? total : 2 * total + stay[0] + stay[1];

  //   state(t)  { s, dir, stands, stop, end }: dir 1 or -1, the way it heads or leaves next. stands is true at a stop or
  //             a line's end, stop the path's stop there or null, end true at a line's end

  function state(t) {
    t = wrap(t, round);
    const run = (u, dir) => { const stop = halt(u); return { s: clock.place(u), dir, stands: !!stop, stop, end: false }; }, stand = (k, dir) => ({ s: ends[k].s, dir, stands: true, stop: ends[k].stop, end: true });
    if (closed) return run(t, 1);
    if (t < stay[0]) return stand(0, 1);
    if ((t -= stay[0]) < total) return run(t, 1);
    if ((t -= total) < stay[1]) return stand(1, -1);
    return run(total - (t - stay[1]), -1);
  }

  // when(s, dir) is the time in the round when the train reaches s, heading dir, and leaves(stop, dir) when it pulls out
  // of one of the path's stops. arrives(stop, dir) is when it comes to a stand there.

  const back = u => stay[0] + 2 * total + stay[1] - u;
  const when = (s, dir = 1) => { const u = clock.time(s); return closed ? u : dir > 0 ? stay[0] + clamp(u, 0, total) : back(clamp(u, 0, total)); };
  const arrives = (stop, dir = 1) => { const i = cell(stop.s), u = T[i] - t0; return closed ? u + (dir > 0 ? 0 : wait[i]) : dir > 0 ? stay[0] + u : back(u + wait[i]); };
  const leaves = (stop, dir = 1) => { const i = cell(stop.s), u = T[i] - t0; return closed ? u + wait[i] : dir > 0 ? stay[0] + u + wait[i] : back(u); };
  return { ...clock, round, state, when, arrives, leaves, flip: t => (closed ? t : wrap(stay[0] - t, round)) };
}
