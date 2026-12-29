// Train map check. It loads the map on the frozen clock and runs named checks on the train map and the ride start.
// Each check prints PASS <name> or FAIL <name>: <detail>. The run exits with 1 on any failure.
//
//   node spikes/map/gen/trainmap-check.mjs
//   node spikes/map/gen/trainmap-check.mjs --only=ride   runs only checks whose name holds one of these words

import { openMap } from './harness.mjs';

const T0 = Date.now(), secs = t => `${((Date.now() - t) / 1000).toFixed(1)} s`;
const ONLY = process.argv.find(a => a.startsWith('--only='))?.slice(7).split(','), wanted = name => !ONLY || ONLY.some(w => name.includes(w));

const { page, browser, server, errors } = await openMap('');
console.log(`load ${secs(T0)}`);

// __path(p) stands in for an SVG path's getTotalLength and getPointAtLength, which are slow at thousands of calls.
// The train map draws its paths from M, L, H, V and Q, so it flattens each path once, a quadratic into 32 straight
// pieces, and finds a point by length with a binary search. A path with other commands uses the browser's own.

await page.evaluate(() => {
  const cache = new Map();
  window.__path = p => {
    const d = p.getAttribute('d') ?? '';
    if (cache.has(d)) return cache.get(d);
    const tok = d.match(/[A-Za-z]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/g) ?? [], seg = [];
    let i = 0, x = 0, y = 0, ok = true;
    const num = () => +tok[i++], to = (nx, ny) => { seg.push([x, y, nx, ny]); x = nx; y = ny; };
    while (i < tok.length && ok) {
      const c = tok[i++];
      if (c === 'M') { x = num(); y = num(); }
      else if (c === 'L') to(num(), num());
      else if (c === 'H') to(num(), y);
      else if (c === 'V') to(x, num());
      else if (c === 'Q') {
        const [cx, cy, ex, ey] = [num(), num(), num(), num()], [sx, sy] = [x, y];
        for (let k = 1; k <= 32; k++) { const t = k / 32, w = 1 - t; to(w * w * sx + 2 * w * t * cx + t * t * ex, w * w * sy + 2 * w * t * cy + t * t * ey); }
      } else ok = false;
    }
    let out;
    if (!ok) out = { len: p.getTotalLength(), at: s => p.getPointAtLength(s) };
    else {
      const cum = [0];
      for (const [x0, y0, x1, y1] of seg) cum.push(cum.at(-1) + Math.hypot(x1 - x0, y1 - y0));
      const len = cum.at(-1);
      out = { len, at: s => {
        if (!seg.length) return new DOMPoint(x, y);
        s = Math.max(0, Math.min(len, s));
        let a = 0, b = seg.length - 1;
        while (a < b) { const m = (a + b) >> 1; if (cum[m + 1] < s) a = m + 1; else b = m; }
        const [x0, y0, x1, y1] = seg[a], L = cum[a + 1] - cum[a], t = L ? (s - cum[a]) / L : 0;
        return new DOMPoint(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t);
      } };
    }
    cache.set(d, out);
    return out;
  };
});

// The harness waits without limit. Here a missing element fails its check after 5 s instead of hanging the run.

page.setDefaultTimeout(5000);
const BASE_T = 137.07524725274428;
let failed = 0;
async function check(name, fn) {
  if (!wanted(name)) return;
  let r;
  const t = Date.now();
  try { r = await fn(); } catch (e) { r = e.message; }
  if (r === true) return console.log(`PASS ${name} (${secs(t)})`);
  failed++;
  console.log(`FAIL ${name} (${secs(t)}): ${r === false ? 'false' : r}`);
}

// Starts the Grand Loop ride at Rutherford North with dir (or none), ticks 1 s and reports the ride state. It stops the ride after.

const ride = (dir, ticks = 2) => page.evaluate(async ([dir, ticks]) => {
  const { ROUTES } = await import(new URL('engine/transport.js', location.href).href);
  const { startRide, stopRide, rideTick, state } = await import(new URL('engine/ride.js', location.href).href);
  const R = ROUTES.find(R => R.name === 'Grand Loop'), st = R.stops.find(s => s.name === 'Rutherford North');
  dir === undefined ? startRide(st) : startRide(st, dir);
  const t0 = R.t;
  for (let i = 0; i < ticks; i++) rideTick(0.5);
  const out = { sign: R.sign, t0, stop: state(R, R.t).g.st?.name ?? null };
  stopRide();
  return out;
}, [dir, ticks]);

await check('ride-reverse', async () => {
  const r = await ride(-1);
  return r.sign === -1 && r.stop === 'Rutherford North' || JSON.stringify(r);
});
await check('ride-forward', async () => {
  const r = await ride(1);
  return r.sign === 1 || JSON.stringify(r);
});
await check('ride-default', async () => {
  const r = await ride();
  return Math.abs(r.t0 - BASE_T) < 1e-6 || `t0 ${r.t0}, want ${BASE_T}`;
});

// Runs fn(env) in the page. env holds the schematic, RIDES built as in nav.js, and the schematic helpers.

const inPage = fn => page.evaluate(async src => {
  const at = f => import(new URL(f, location.href).href);
  const [{ SETTING }, { ROUTES }, { TOURS }, S] = await Promise.all(['engine/setting.js', 'engine/transport.js', 'engine/ride.js', 'engine/schematic.js'].map(at));
  const RIDES = [...ROUTES.filter(R => R.stops?.length && !TOURS.some(T => T.name === R.name)), ...TOURS]
    .map(R => ({ name: R.name, tour: TOURS.includes(R), stops: R.stops.map(s => ({ name: s.name })) }));
  const sc = SETTING.transport.maglev.schematic;
  if (!sc) return 'no schematic';
  const nodes = { ...sc.stations, ...sc.bends };
  return new Function('env', `return (${src})(env)`)({ sc, RIDES, nodes, ...S });
}, fn.toString());

await check('schematic-placed', () => inPage(({ sc, RIDES, missingStops }) => {
  const m = missingStops(sc, RIDES);
  return !m.length || m.join(', ');
}));
await check('schematic-order', () => inPage(({ sc, RIDES, stationOrder }) => {
  const bad = RIDES.flatMap(R => {
    const want = R.stops.map(s => s.name), line = sc.lines[R.name];
    while (R.tour && want.length > 1 && want.slice(0, -1).includes(want.at(-1))) want.pop();
    const got = line ? stationOrder(line, sc.stations) : [];
    return got.join('|') === want.join('|') ? [] : [`${R.name}: got ${got.join(', ')}; want ${want.join(', ')}`];
  });
  return !bad.length || bad.join('; ');
}));
await check('schematic-octilinear', () => inPage(({ sc, nodes, linePoints, isOctilinear }) => {
  const bad = Object.entries(sc.lines).filter(([, l]) => !isOctilinear(linePoints(l, nodes).pts)).map(([n]) => n);
  return !bad.length || bad.join(', ');
}));

// No unknown node, no zero-length leg and no U-turn (a turn of more than 135°) anywhere on a line.

await check('schematic-kinks', () => inPage(({ sc, nodes, linePoints }) => {
  const bad = [];
  for (const [n, l] of Object.entries(sc.lines)) {
    const keys = l.path.map(e => e.replace('|', ''));
    const unknown = keys.filter(k => !Object.hasOwn(nodes, k));
    if (unknown.length) { bad.push(`${n}: unknown ${unknown.join(', ')}`); continue; }
    keys.slice(1).forEach((k, i) => { if (nodes[k].join() === nodes[keys[i]].join()) bad.push(`${n}: zero leg ${keys[i]} to ${k}`); });
    const pts = linePoints(l, nodes).pts, closed = keys[0] === keys.at(-1);
    const dirs = pts.slice(1).map((p, i) => [p[0] - pts[i][0], p[1] - pts[i][1]]).filter(([x, y]) => x || y);
    const turns = closed ? dirs.map((d, i) => [dirs.at(i - 1), d]) : dirs.slice(1).map((d, i) => [dirs[i], d]);
    for (const [a, b] of turns) {
      const cos = (a[0] * b[0] + a[1] * b[1]) / Math.hypot(...a) / Math.hypot(...b);
      if (cos < Math.cos(135.5 * Math.PI / 180)) bad.push(`${n}: U-turn ${a} then ${b}`);
    }
  }
  return !bad.length || bad.join('; ');
}));

// A leg runs between two split points and has at most one bend. Stations are split points. A junction where a line
// meets its own track again is a split point too. The closing repeat of a closed loop is not a junction.

await check('schematic-bends', () => inPage(({ sc, nodes, linePoints }) => {
  const bad = [];
  for (const [n, l] of Object.entries(sc.lines)) {
    const { pts, at } = linePoints(l, nodes), keys = l.path.map(e => e.replace('|', ''));
    const own = l.path.length > 1 && keys[0] === keys.at(-1) ? keys.slice(0, -1) : keys;
    const joins = new Set(own.filter((k, i) => own.indexOf(k) !== i));
    const stops = keys.map((k, i) => k in sc.stations || joins.has(k) ? i : -1).filter(i => i >= 0);
    stops.slice(1).forEach((b, j) => {
      const seg = pts.slice(at[stops[j]], at[b] + 1).filter((p, i, a) => !i || p.join() !== a[i - 1].join());
      const dirs = seg.slice(1).map((p, i) => [Math.sign(p[0] - seg[i][0]), Math.sign(p[1] - seg[i][1])].join());
      const bends = dirs.filter((d, i) => i && d !== dirs[i - 1]).length;
      if (bends > 1) bad.push(`${n}: ${keys[stops[j]]} to ${keys[b]} has ${bends} bends`);
    });
  }
  return !bad.length || bad.join('; ');
}));

// Each landmark stands within 2.6 grid units of its anchor station. Haas stands south-west of Haas Central. Weyland
// stands inside the Grand Loop, north-west of Nuevo Guayaquil.

await check('schematic-landmarks', () => inPage(({ sc }) => {
  const s = sc.stations, near = (p, a) => Math.hypot(p[0] - a[0], p[1] - a[1]) <= 2.6;
  const want = {
    beanstalk: p => near(p, s['The Beanstalk']),
    nbn: p => near(p, s['Rutherford']),
    jinteki: p => near(p, s['Nihongai']),
    haas: p => near(p, s['Haas Central']) && p[0] <= s['Haas Central'][0] && p[1] >= s['Haas Central'][1],
    weyland: p => near(p, s['Nuevo Guayaquil']) && p[0] < s['Nuevo Guayaquil'][0] && p[1] < s['Nuevo Guayaquil'][1],
  };
  const bad = Object.keys(want).filter(k => !want[k](sc.landmarks.find(l => l.shape === k)?.at ?? [NaN, NaN]));
  return !bad.length || bad.join(', ');
}));

// A copy without Quinde names it as missing. The geometry of the lines that skip Quinde still builds.

await check('schematic-missing', () => inPage(({ sc, RIDES, missingStops, linePoints }) => {
  const cut = structuredClone(sc);
  delete cut.stations['Quinde'];
  const m = missingStops(cut, RIDES), nodes = { ...cut.stations, ...cut.bends };
  const rest = Object.values(cut.lines).filter(l => !l.path.some(e => e.replace('|', '') === 'Quinde'));
  rest.forEach(l => linePoints(l, nodes));
  let thrown = '';
  try { linePoints(cut.lines['Grand Loop'], nodes); } catch (e) { thrown = e.message; }
  return m.includes('Grand Loop: Quinde') && rest.length >= 3 && thrown === 'unknown node Quinde' || `${m} / ${rest.length} / ${thrown}`;
}));

// Train map. The checks drive real clicks. A click that finds nothing fails after 3 s. at() opens a fresh map
// at a window size, on its first station, with nothing picked.

const SIZES = [[1440, 900], [1024, 768], [768, 1024], [412, 780], [360, 640], [844, 390], [667, 375]];
const click = (sel, o) => page.click(sel, { timeout: 3000, ...o });
const hitOf = n => `#trainmap .hit[data-st="${n}"]`;
const at = async (width, height, start = 'The Beanstalk') => {
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width, height });
  await page.evaluate(() => document.querySelector('[data-tab=ride]').click());
  await page.evaluate(async sel => { await document.fonts.ready; document.querySelector(sel).dispatchEvent(new MouseEvent('click', { bubbles: true })); }, hitOf(start));
};
const now = () => page.evaluate(() => {
  const all = (q, fn) => [...document.querySelectorAll(`#trainmap ${q}`)].map(fn);
  return { start: document.querySelector('#trainmap h2 b').textContent, trains: all('.ride', e => `${e.dataset.line} > ${e.dataset.to}`), lit: all('.ln.on', e => e.dataset.line).sort(),
    picked: all('.name[aria-pressed=true]', e => e.dataset.line), marked: all('.stn.start', e => e.dataset.st), focus: document.activeElement?.className ?? '' };
});
const spotOf = n => page.$eval(hitOf(n), e => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });

// The map opens at The Beanstalk. All lines that stop there are lit, and each of their trains has a button.

await check('map-open', async () => {
  await click('[data-tab=ride]');
  const s = await now();
  return s.start === 'The Beanstalk' && s.marked.join() === s.start && s.lit.join() === 'Beanstalk Southwest Line,Center Loop,Grand Loop' && s.trains.length === 5 && s.focus === 'ride' || JSON.stringify(s);
});

// One click on any station starts there, whatever line it is on. The board lists the stop before and after it on each
// of its lines, and only the stop after it on a one-way tour.

await check('map-any-station', async () => {
  const want = await inPage(({ sc, RIDES }) => Object.fromEntries(Object.keys(sc.stations).map(n => [n, RIDES.flatMap(R => {
    const st = R.stops.map(s => s.name), i = st.indexOf(n);
    if (i < 0) return [];
    return [...new Set(R.tour ? [st[i + 1]] : [st[(i + 1) % st.length], st.at(i - 1)])].map(t => `${R.name} > ${t}`);
  }).sort()])));
  const bad = [];
  for (const [w, h] of SIZES) {
    await at(w, h);
    for (const n of Object.keys(want).reverse()) {
      await page.mouse.click(...await spotOf(n));
      const s = await now();
      if (s.start !== n || s.marked.join() !== n) bad.push(`${w}: a click on ${n} starts at ${s.start}`);
      else if (s.trains.sort().join() !== want[n].join()) bad.push(`${w}: ${n} lists ${s.trains}, want ${want[n]}`);
    }
  }
  return !bad.length || `${bad.length}: ${bad.slice(0, 8).join('; ')}`;
});

// Every train of every station takes the rider to the stop on its button.

await check('map-trains', async () => {
  await at(1440, 900);
  const r = await page.evaluate(async () => {
    const { rideInfo, rideTick, stopRide } = await import(new URL('engine/ride.js', location.href).href), bad = [], el = document.getElementById('trainmap');
    const press = q => el.querySelector(q).dispatchEvent(new MouseEvent('click', { bubbles: true })), names = [...el.querySelectorAll('.hit')].map(e => e.dataset.st);
    let n = 0;
    for (const st of names) {
      press(`.hit[data-st="${st}"]`);
      for (let i = 0, count = el.querySelectorAll('.ride').length; i < count; i++) {
        const b = el.querySelectorAll('.ride')[i], { line, to } = b.dataset;
        b.click();
        let next = '';
        for (let k = 0; k < 12 && !next.startsWith('Next'); k++) { window.__t += 1000; rideTick(1); next = document.getElementById('rNext').textContent; }
        if (!el.hidden || rideInfo()?.route !== line || next !== `Next: ${to}`) bad.push(`${st}, ${line} to ${to}: ${rideInfo()?.route}, ${next}`);
        n++;
        stopRide();
        document.querySelector('[data-tab=ride]').click();
        if (el.querySelector('h2 b').textContent !== st) bad.push(`${st}: reopens at ${el.querySelector('h2 b').textContent}`);
      }
    }
    return { n, bad };
  });
  return r.n > 60 && !r.bad.length || `${r.n} trains, ${r.bad.length} bad: ${r.bad.slice(0, 6).join('; ')}`;
});

// A line that skips the start moves the start to its nearest station. A second click, or a click on empty map, shows
// all lines of the first start again. A pointer that rests on the list lights nothing after the list has moved.

const wait = ms => new Promise(ok => setTimeout(ok, ms));
await check('map-line', async () => {
  await at(1440, 900);
  const row = '#trainmap .name[data-line="City Loop"]', bad = [], see = async (what, ok) => { const s = await now(); if (!ok(s)) bad.push(`${what}: ${JSON.stringify(s)}`); };
  const box = await page.$eval(row, e => { const r = e.getBoundingClientRect(); return [r.x + 60, r.y + r.height / 2]; });
  await page.mouse.click(...box);
  await page.mouse.move(box[0] + 1, box[1]);
  await see('pick', s => s.start === 'Chakana' && s.lit.join() === 'City Loop' && s.picked.join() === 'City Loop');
  await wait(450);
  await click(row);
  await page.mouse.move(700, 880);
  await see('second click', s => s.start === 'The Beanstalk' && !s.picked.length && s.lit.length === 3);
  await wait(450);
  await click('#trainmap .name[data-line="Guayaquil Loop"]');
  await page.mouse.click(700, 880);
  await see('empty map', s => s.start === 'The Beanstalk' && !s.picked.length && s.lit.length === 3);
  await wait(450);
  await click(row);
  await page.mouse.click(...await spotOf('Quinde'));
  await wait(450);
  await page.mouse.click(700, 880);
  await see('a station ends the pick', s => s.start === 'Quinde' && s.lit.join() === 'Grand Loop');

  // The only line of a station has nothing more to show, so its name is no button. A pick that moved the start names
  // the way back, and a close takes it.

  const pill = q => page.$$eval(`#trainmap .grp ${q}`, e => e.map(x => x.textContent).join());
  if (await pill('small') !== '') bad.push(`one line shows ${await pill('small')}`);
  await click('#trainmap .name[data-line="Beanstalk Southwest Line"]');
  if (await pill('small') !== 'Back to Quinde,Show line' || !(await pill('span')).startsWith('Beanstalk Southwest Line')) bad.push(`pick shows ${await pill('small')}`);
  await page.keyboard.press('Escape');
  await page.evaluate(() => document.querySelector('[data-tab=ride]').click());
  await see('close ends the pick', s => s.start === 'Quinde' && !s.picked.length);
  return !bad.length || bad.join('; ');
});

// A double click on a line's row acts once, wherever the list moves. A drag that ends on a station is no click. A held
// Enter on a station starts there and rides nowhere. A double click on a train leaves the page behind it alone. A
// double click on the Maglev tab opens the map and picks nothing. A quick click elsewhere always counts.

await check('map-stray-clicks', async () => {
  const bad = [];
  await at(1440, 900);
  for (const [st, line, dx] of [['Hopper Park', 'City Loop', 60], ['The Malecón', 'City Loop', 60], ['Chakana', 'Grand Loop', 20], ['The Beanstalk', 'City Loop', 60]]) {
    await wait(420);
    await page.mouse.click(...await spotOf(st));
    const [x, y] = await page.$eval(`#trainmap .name[data-line="${line}"]`, (e, dx) => { const r = e.getBoundingClientRect(); return [r.x + dx, r.y + r.height / 2]; }, dx);
    await page.mouse.click(x, y);
    await page.mouse.click(x + 6, y);
    await wait(250);
    await page.mouse.click(x + 6, y);
    const s = await now();
    if (await page.isHidden('#trainmap')) { bad.push(`${st} + ${line} rides`); await at(1440, 900); } else if (s.picked.join() !== line) bad.push(`${st} + ${line} picks ${s.picked}`);
  }
  await at(1440, 900);
  await page.mouse.move(700, 850);
  await page.mouse.down();
  await page.mouse.move(...await spotOf('Quinde'), { steps: 4 });
  await page.mouse.up();
  if ((await now()).start !== 'The Beanstalk') bad.push(`drag starts at ${(await now()).start}`);
  await page.focus(hitOf('Quinde'));
  await page.keyboard.down('Enter');
  await page.keyboard.down('Enter');
  await page.keyboard.up('Enter');
  if (await page.isHidden('#trainmap') || (await now()).start !== 'Quinde') bad.push('held Enter rides');
  await wait(420);
  const [x, y] = await page.$eval('#trainmap .ride', e => { const r = e.getBoundingClientRect(); return [r.x + 40, r.y + 20]; });
  await page.evaluate(() => { window.__hits = 0; addEventListener('click', e => { if (e.target.closest('canvas, #nav, .labels')) window.__hits++; }, true); });
  const st0 = (await now()).start;
  await page.mouse.dblclick(x, y);
  const r = await page.evaluate(async () => { const m = await import(new URL('engine/ride.js', location.href).href), i = m.rideInfo(); m.stopRide(); return [i?.route, window.__hits, document.querySelectorAll('[inert]').length]; });
  if (r.join() !== 'Grand Loop,0,0') bad.push(`double click on a train: ${r}`);
  for (const [w, h] of [[1024, 768], [768, 1024], [667, 375], [1440, 900]]) for (const part of [.15, .5, .9]) {
    await page.setViewportSize({ width: w, height: h });
    await wait(420);
    const t = await page.$eval('[data-tab=ride]', (e, part) => { const r = e.getBoundingClientRect(); return [r.x + r.width * part, r.y + r.height / 2]; }, part);
    await page.mouse.dblclick(...t);
    const s = await now(), shut = await page.isHidden('#trainmap');
    if (shut || s.picked.length || s.start !== st0) bad.push(`double click on the tab at ${w}, ${part}: ${shut ? 'shut' : `${s.start} ${s.picked}`}`);
    await page.keyboard.press('Escape');
  }
  await at(1440, 900);
  await wait(420);
  await click('#trainmap .x');
  await click('[data-tab=atlas]');
  if (!await page.isVisible('#atlas')) bad.push('a quick click after the close is lost');
  await click('[data-tab=atlas]');

  // A held Enter on the close button closes the map once.

  await at(1440, 900);
  await page.focus('#trainmap .x');
  for (let i = 0; i < 4; i++) await page.keyboard.down('Enter');
  await page.keyboard.up('Enter');
  if (!await page.isHidden('#trainmap')) bad.push('held Enter on the close button opens the map again');
  return !bad.length || bad.join('; ');
});

// The page behind the open map takes no focus, so Tab stays in the map. A close gives it back.

await check('map-focus', async () => {
  await at(1440, 900);
  const inMap = [];
  for (const key of ['Shift+Tab', 'Shift+Tab', 'Shift+Tab', 'Shift+Tab']) { await page.keyboard.press(key); inMap.push(await page.evaluate(() => document.activeElement === document.body || document.getElementById('trainmap').contains(document.activeElement))); }
  await page.keyboard.press('Escape');
  const r = await page.evaluate(() => [document.activeElement.dataset.tab, document.querySelectorAll('[inert]').length]);
  return inMap.every(Boolean) && r.join() === 'ride,0' || JSON.stringify([inMap, r]);
});

// A scrolled list goes back to its top when the start moves. A button marks a list that goes on.

await check('map-list-top', async () => {
  await at(412, 780);
  const end = () => page.evaluate(() => { const l = document.querySelector('#trainmap .list'); l.scrollTop = 1e4; return new Promise(ok => l.addEventListener('scroll', () => ok(more()), { once: true })); });
  const fade0 = await page.evaluate(() => { window.more = () => { const b = document.querySelector('#trainmap .down'); return !!b.offsetHeight && b.textContent === 'More lines ↓'; }; return more(); }), fade1 = await end();
  await page.mouse.click(...await spotOf('Hopper Park'));
  const top = await page.$eval('#trainmap .list', l => l.scrollTop);
  return fade0 && !fade1 && top === 0 || JSON.stringify([fade0, fade1, top]);
});

// Very small windows, such as a computer at 400% zoom, open and resize without a hang.

await check('map-tiny', async () => {
  for (const [w, h] of [[360, 225], [400, 300], [480, 300], [320, 568]]) await at(w, h);
  await at(1440, 900);
  await page.setViewportSize({ width: 360, height: 225 });
  await page.evaluate(() => window.__pump(2));
  const box = await page.$eval('#trainmap > svg', e => e.getAttribute('viewBox').split(' ').map(Number));
  return box[2] > 0 && box[3] > 0 && !(await page.isHidden('#trainmap')) || box.join(' ');
});

// A click beside a station, on its name or on a track finds the nearest one. The pointer shows a hand there.

await check('map-near', async () => {
  await at(1440, 900);
  const [x, y] = await spotOf('Manta'), bad = [];
  await page.mouse.click(x - 14, y + 8);
  if ((await now()).start !== 'Manta') bad.push(`beside: ${(await now()).start}`);
  const t = await page.$eval('#trainmap .stn[data-st="Rutherford East"] text', e => { const r = e.getBoundingClientRect(); return [r.right - 6, r.y + r.height / 2]; });
  await page.mouse.move(...t);
  if (await page.$eval('#trainmap > svg', e => getComputedStyle(e).cursor) !== 'pointer') bad.push('no hand on a name');
  await page.mouse.click(...t);
  if ((await now()).start !== 'Rutherford East') bad.push(`name: ${(await now()).start}`);
  const [a, b] = [await spotOf('Nihongai'), await spotOf('Rutherford')];
  await page.mouse.click((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
  if ((await now()).picked.join() !== 'City Loop') bad.push(`track: ${(await now()).picked}`);

  // On a phone a finger on the track, away from the stations, picks the line and not a station of another one.

  await at(412, 780);
  const m = await spotOf('Manta');
  await page.$eval('#trainmap > svg', (e, [x, y]) => ['pointerdown', 'click'].forEach(t => e.dispatchEvent(new PointerEvent(t, { bubbles: true, clientX: x, clientY: y, detail: 1, pointerType: 'touch' }))), [m[0], m[1] + 40]);
  if ((await now()).picked.join() !== 'Center Loop') bad.push(`finger on a track: ${JSON.stringify(await now())}`);
  return !bad.length || bad.join('; ');
});

// Hover on a train lights its line alone, runs its chevrons and fills its next stop.

await check('map-hover', async () => {
  await at(1440, 900);
  await page.hover('#trainmap .ride[data-line="Center Loop"][data-to="Chakana"]');
  const r = await page.evaluate(() => ['.ln.on', '.chev.on', '.stn.to'].map(q => [...document.querySelectorAll(`#trainmap ${q}`)].map(e => e.dataset.st ?? e.dataset.line)));
  await page.mouse.move(700, 880);
  const s = await now();
  return JSON.stringify(r) === '[["Center Loop"],["Center Loop"],["Chakana"]]' && s.lit.length === 3 || JSON.stringify([r, s.lit]);
});

// Enter on a station starts there and moves the focus to its first train. Enter on the train rides.

await check('map-keyboard', async () => {
  await at(1440, 900);
  await page.focus(hitOf('Quinde'));
  await page.keyboard.press('Enter');
  const s = await now();
  await page.keyboard.press('Enter');
  const r = await page.evaluate(async () => { const m = await import(new URL('engine/ride.js', location.href).href), i = m.rideInfo(); m.stopRide(); return i?.route; });
  return s.start === 'Quinde' && s.focus === 'ride' && r === 'Grand Loop' && await page.isHidden('#trainmap') || JSON.stringify([s, r]);
});

// A reverse start on the Grand Loop followed by a change to another line leaves the Grand Loop running forward. The
// change waits until the camera has boarded.

await check('ride-change-sign', async () => {
  const r = await page.evaluate(async () => {
    const { ROUTES } = await import(new URL('engine/transport.js', location.href).href);
    const { startRide, stopRide, changesAt, changeLine, rideInfo } = await import(new URL('engine/ride.js', location.href).href);
    const R = ROUTES.find(R => R.name === 'Grand Loop'), st = R.stops.find(s => s.name === 'Base de Cayambe');
    startRide(st, -1);
    const c = changesAt(st).find(c => c.R.name === 'Center Loop');
    if (!c) { stopRide(); return 'no Center Loop change'; }
    changeLine(c.st);
    for (let i = 0; i < 80 && rideInfo().route !== c.R.name; i++) { window.__t += 50; await window.__pump(1, true); }
    const out = rideInfo().route === c.R.name ? R.sign : 'the change never came';
    stopRide();
    return out;
  });
  return r === 1 || `sign ${r}`;
});

// Names never overlap each other or another station's marker, and stay on the map beside the board. The start always has its name. Computers
// and tablets show every name, and a phone may hide up to six. Every marker stays clear of the board.

await check('style-names', async () => {
  const bad = [];
  for (const [w, h] of SIZES) {
    await at(w, h);
    const r = await page.evaluate(small => {
      const el = document.getElementById('trainmap'), bad = [], B = el.querySelector('.board').getBoundingClientRect(), sheet = B.width > innerWidth - 4;
      const meets = (a, b, m = 0) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > m && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > m;
      const off = r => r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || meets(r, sheet ? { left: 0, right: innerWidth, top: B.top, bottom: innerHeight } : { left: 0, right: B.right, top: 0, bottom: innerHeight });
      let most = 0;
      for (const n of [...el.querySelectorAll('.hit')].map(e => e.dataset.st)) {
        el.querySelector(`.hit[data-st="${n}"]`).dispatchEvent(new MouseEvent('click', { bubbles: true }));
        const g = [...el.querySelectorAll('.stn')].map(e => ({ n: e.dataset.st, dot: e.querySelector('.rim'), t: e.querySelector('text') }));

        // Each row of a name counts by itself, trimmed to the height of its letters.

        const rows = g.flatMap(s => [...s.t?.children ?? []].map(t => { const M = t.getScreenCTM(), size = parseFloat(getComputedStyle(t).fontSize) * M.a, w = t.getComputedTextLength() * M.a, x = t.x.baseVal[0].value * M.a + M.e, y = t.y.baseVal[0].value * M.d + M.f,
          left = { start: x, middle: x - w / 2, end: x - w }[getComputedStyle(t).textAnchor]; return { n: s.n, size, left, right: left + w, top: y - size * .72, bottom: y }; }));
        const dots = g.map(s => { const M = s.dot.getScreenCTM(), [x0, y0, x1, y1] = s.dot.getAttribute('d').match(/-?[\d.]+/g).map(Number), r = parseFloat(getComputedStyle(s.dot).strokeWidth) / 2;
          return { n: s.n, left: (Math.min(x0, x1) - r) * M.a + M.e, right: (Math.max(x0, x1) + r) * M.a + M.e, top: (Math.min(y0, y1) - r) * M.d + M.f, bottom: (Math.max(y0, y1) + r) * M.d + M.f }; });
        rows.forEach((a, i) => {
          if (off(a)) bad.push(`${n}: ${a.n} leaves the map`);
          if (a.size < 11) bad.push(`${n}: ${a.n} is ${a.size.toFixed(1)} px`);
          for (const b of rows.slice(i + 1)) if (a.n !== b.n && meets(a, b)) bad.push(`${n}: ${a.n} x ${b.n}`);
          for (const d of dots) if (d.n !== a.n && meets(a, d, 1.5)) bad.push(`${n}: ${a.n} x marker ${d.n}`);
        });
        for (const d of dots) if (off(d)) bad.push(`${n}: marker ${d.n} leaves the map`);
        if (!g.find(s => s.n === n).t) bad.push(`${n}: the start has no name`);
        const gone = g.filter(s => !s.t).length;
        most = Math.max(most, gone);
        if (gone > (small ? 6 : 0)) bad.push(`${n}: ${gone} names hidden`);
      }
      return { bad, most };
    }, Math.min(w, h) < 600);
    console.log(`  style-names ${w} by ${h}: at most ${r.most} names hidden`);
    bad.push(...r.bad.map(b => `${w}: ${b}`));
  }
  return !bad.length || `${bad.length}: ${bad.slice(0, 10).join('; ')}`;
});

// Each interchange capsule covers every line that stops at its station. Every point of each such line within 6 units
// of the station's grid point, with half the line's width, lies inside the capsule's rim.

await check('style-capsule-cover', async () => {
  await at(1440, 900);
  return page.evaluate(async () => {
    const { SETTING } = await import(new URL('engine/setting.js', location.href).href);
    const sc = SETTING.transport.maglev.schematic, el = document.getElementById('trainmap'), bad = [];
    const seg = (p, a, b) => {
      const v = [b[0] - a[0], b[1] - a[1]], l2 = v[0] ** 2 + v[1] ** 2, t = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * v[0] + (p[1] - a[1]) * v[1]) / l2)) : 0;
      return Math.hypot(p[0] - a[0] - v[0] * t, p[1] - a[1] - v[1] * t);
    };
    let caps = 0;
    for (const [st, s] of Object.entries(sc.stations)) {
      const own = Object.entries(sc.lines).filter(([, l]) => l.path.some(e => e.replace('|', '') === st)).map(([n]) => n);
      if (own.length < 2) continue;
      caps++;
      const c = el.querySelector(`.stn[data-st="${st}"] .rim`), [x0, y0, x1, y1] = c.getAttribute('d').match(/-?[\d.]+/g).map(Number), R = parseFloat(getComputedStyle(c).strokeWidth) / 2;
      for (const ln of own) {
        const p = el.querySelector(`.ln[data-line="${ln}"] .line`), { len, at } = __path(p);
        for (let k = 0, worst = 0; k <= len; k += .25) {
          const q = at(k);
          if (Math.hypot(q.x - s[0] * 40, q.y - s[1] * 40) > 6) continue;
          const reach = seg([q.x, q.y], [x0, y0], [x1, y1]) + 3;
          if (reach > R + .01 && reach > worst) bad.push(`${st} / ${ln} reaches ${(worst = reach).toFixed(2)}, capsule ${R.toFixed(2)}`);
        }
      }
    }
    return caps > 5 && !bad.length || bad.join('; ') || `${caps} capsules`;
  });
});

// Every button on the board is at least 44 px tall on a phone, and its text stays inside it. Nothing scrolls sideways.

await check('style-board', async () => {
  const bad = [];
  for (const [w, h] of SIZES) {
    await at(w, h);
    bad.push(...await page.evaluate(([w, touch]) => {
      const el = document.getElementById('trainmap'), list = el.querySelector('.list'), bad = [];
      for (const n of [...el.querySelectorAll('.hit')].map(e => e.dataset.st)) {
        el.querySelector(`.hit[data-st="${n}"]`).dispatchEvent(new MouseEvent('click', { bubbles: true }));
        for (const b of el.querySelectorAll('.ride, .name')) {
          const r = b.getBoundingClientRect();
          if (touch && r.height < 44) bad.push(`${w} ${n}: ${b.textContent.trim()} is ${r.height.toFixed(0)} px tall`);
          if (b.scrollWidth > b.clientWidth + 1 || b.scrollHeight > b.clientHeight + 1) bad.push(`${w} ${n}: ${b.textContent.trim()} spills over`);
        }
        if (list.scrollWidth > list.clientWidth) bad.push(`${w} ${n}: the board scrolls sideways`);
      }
      if (document.documentElement.scrollWidth > innerWidth) bad.push(`${w}: the page scrolls sideways`);
      return bad;
    }, [w, w < 500]));
  }
  return !bad.length || `${bad.length}: ${bad.slice(0, 8).join('; ')}`;
});

// Open, a line click and a station click each run within budget at 1440 by 900. The page clock is frozen, so the
// check times the synchronous handlers with Date.now and prints the median of 5 runs.

await check('perf-trainmap', async () => {
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 1440, height: 900 });
  try {
    const runs = await page.evaluate(() => {
      const time = sel => { const t = Date.now(); document.querySelector(sel).dispatchEvent(new MouseEvent('click', { bubbles: true })); return Date.now() - t; };
      return Array.from({ length: 6 }, () => {
        const r = [time('[data-tab=ride]'), time('#trainmap .name.more'), time('#trainmap .stn:not(.start) .hit')];
        document.querySelector('#trainmap .x').click();
        return r;
      }).slice(1);
    });
    const [open, line, station] = [0, 1, 2].map(k => runs.map(r => r[k]).sort((a, b) => a - b)[2]);
    console.log(`  perf-trainmap open ${open} ms, line ${line} ms, station ${station} ms`);
    return open < 250 && line < 120 && station < 120 || `open ${open} ms (< 250), line ${line} ms, station ${station} ms (< 120)`;
  } finally {
    await page.setViewportSize({ width: 640, height: 400 });
  }
});
await check('map-escape', async () => {
  await at(1440, 900);
  await page.keyboard.press('Escape');
  const on = await page.$$eval('#nav [data-tab].on', e => e.length);
  return await page.isHidden('#trainmap') && !on || `on ${on}`;
});
await check('map-cleanup', async () => {
  await page.keyboard.press('Escape');
  await page.evaluate(() => window.spike.select(window.spike.PLACES[0]));
  const open = await page.evaluate(() => getComputedStyle(document.getElementById('card')).display !== 'none');
  await click('[data-tab=ride]');
  const shut = await page.evaluate(() => getComputedStyle(document.getElementById('card')).display === 'none');
  return open && shut || `card open ${open}, hidden ${shut}`;
});

if (errors.length) console.log(`page errors:\n  ${errors.join('\n  ')}`);
console.log(`total ${secs(T0)}`);
await browser.close();
server.close();
process.exit(failed ? 1 : 0);
