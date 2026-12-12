// Times the Beanstalk build from the tab tap to Castle ready, step by step, from the bs:* marks in beanstalk.js
// and castle.js. Prints each step's end and length, shader programs so far, long tasks and the rock worker's log.
//
//   node gen/beanstalk-profile.mjs              Chromium, wall clock
//   node gen/beanstalk-profile.mjs --firefox    Firefox, wall clock (Firefox has no parallel shader compile)
//   node gen/beanstalk-profile.mjs --cpu        Chromium with the sampling profiler: main-thread time per step,
//                                               by Beanstalk file, and the costliest Beanstalk functions
//   --again                                     builds once first, then times a repeat visit in the same browser
//                                               profile, which finds the rock in its store
//
// Runs vary by about ±200 ms. Compare versions over two or three runs each, alternating. Once Midway is ready, its
// explorer's frames count under beanstalk.js; before that, the city's frames count as page.

import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { MAP, LAUNCH, playwright, routeThree, serve, READY } from './harness.mjs';

const FF = process.argv.includes('--firefox'), CPU = process.argv.includes('--cpu') && !FF, AGAIN = process.argv.includes('--again');
const pw = FF ? await import(pathToFileURL(createRequire(import.meta.url).resolve('playwright'))) : null;
const browserType = FF ? pw.firefox ?? pw.default.firefox : (await playwright()).chromium;
const { server, url } = await serve(MAP);
const browser = await browserType.launch(FF ? { headless: true } : LAUNCH);
const context = await browser.newContext({ viewport: { width: 960, height: 600 }, deviceScaleFactor: 1 });
if (AGAIN) {
  const first = await context.newPage();
  first.setDefaultTimeout(90000);
  await routeThree(first);
  await first.addInitScript(() => { try { localStorage.setItem('na-map-welcomed', '1'); localStorage.setItem('na-map-quality', 'high'); } catch {} });
  await first.goto(url);
  await first.waitForFunction(READY, null, { polling: 250 });
  await first.evaluate(async () => {
    document.querySelector('[data-tab=offworld]').click();
    const m = await import('./settings/new-angeles/beanstalk/beanstalk.js');
    while (!m.debug().S?.castleReady) await new Promise(ok => setTimeout(ok, 50));
    await m.debug().S.castleReady;
  });
  await first.waitForTimeout(3000);
  await first.close();
}
const page = await context.newPage();
page.setDefaultTimeout(90000);
page.on('pageerror', e => console.log('pageerror', e.message.slice(0, 200)));
await routeThree(page);
await page.addInitScript(() => {
  try { localStorage.setItem('na-map-welcomed', '1'); localStorage.setItem('na-map-quality', 'high'); } catch {}
  const mark = performance.mark.bind(performance);
  window.__programs = {}; window.__long = [];
  try { new PerformanceObserver(l => { for (const e of l.getEntries()) window.__long.push([e.startTime, e.duration]); }).observe({ type: 'longtask' }); } catch {}
  performance.mark = (n, o) => { if (n.startsWith('bs:')) window.__programs[n.slice(3)] = window.spike?.renderer.info.programs.length; return mark(n, o); };
});
await page.goto(url);
await page.waitForFunction(READY, null, { polling: 250 });
await page.waitForTimeout(2500);

const cdp = CPU ? await page.context().newCDPSession(page) : null;
if (cdp) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 500 }); await cdp.send('Profiler.start'); }

// __align busies the thread for 30 ms just before the tap, so the profile's clock can be matched to the page's.

const [tAlign, t0] = await page.evaluate(() => {
  performance.clearMarks();
  const ta = performance.now();
  (function __align() { const e = performance.now() + 30; while (performance.now() < e); })();
  const t = window.__tap = performance.now();
  document.querySelector('[data-tab=offworld]').click();
  return [ta, t];
});
const r = await page.evaluate(async () => {
  const m = await import('./settings/new-angeles/beanstalk/beanstalk.js');
  while (!m.debug().S?.castleReady) await new Promise(ok => setTimeout(ok, 50));
  await m.debug().S.castleReady;
  const marks = performance.getEntriesByType('mark').filter(e => e.name.startsWith('bs:')).map(e => [e.name.slice(3), e.startTime]).sort((a, b) => a[1] - b[1]);
  const long = window.__long.filter(([s]) => s >= window.__tap).map(e => Math.round(e[1])).sort((a, b) => b - a);
  const parallel = !!window.spike.renderer.getContext().getExtension('KHR_parallel_shader_compile');
  return { t1: performance.now(), marks, long, parallel, programs: window.__programs, rock: m.debug().S.castle?.rock?.stats ?? {} };
});

const spans = r.marks.map(([n, t], i) => [n, i ? r.marks[i - 1][1] : t0, t]), rs = r.rock;
console.log(`Castle ready ${(r.t1 - t0).toFixed(0)} ms (${FF ? 'Firefox' : 'Chromium'}, parallel shader compile ${r.parallel ? 'on' : 'off'})`);
console.log(`long tasks ${r.long.length}${r.long.length ? `, top ${r.long.slice(0, 6).join(' ')} ms` : ''}`);
console.log(`rock: ${rs.saved ? 'from the store' : 'built'}, base faces ${rs.base} ms, worker ${rs.build} ms, total ${rs.total} ms, bake ${rs.bake} ms${rs.bakeSaved ? ' (from the store)' : ''}\n  ${(rs.log ?? []).join(', ')}\n`);

if (!cdp) {
  for (const [n, a, b] of spans) console.log(`${n.padEnd(15)} +${(b - t0).toFixed(0).padStart(5)} (${(b - a).toFixed(0).padStart(4)})  programs ${r.programs[n]}`);
} else {
  const { profile } = await cdp.send('Profiler.stop');
  const byId = new Map(profile.nodes.map(n => [n.id, n])), parent = new Map(), at = [];
  for (const n of profile.nodes) for (const c of n.children ?? []) parent.set(c, n.id);
  let t = profile.startTime;
  for (const d of profile.timeDeltas) at.push((t += d) / 1000);
  const shift = tAlign - at[profile.samples.findIndex(id => byId.get(id).callFrame.functionName === '__align')];
  const dt = i => (profile.timeDeltas[i + 1] ?? 0) / 1000, name = f => `${f.functionName || '(anon)'} ${f.url.split('beanstalk/').pop()}:${f.lineNumber + 1}`;

  // Each sample goes to the nearest Beanstalk file on its stack. Samples with none are the city's or the page's.

  const kind = id => {
    const f = byId.get(id).callFrame.functionName;
    if (/^\((idle|program|garbage collector)\)$/.test(f)) return f;
    for (let q = id; q != null; q = parent.get(q)) { const u = byId.get(q).callFrame.url; if (u.includes('beanstalk/')) return u.split('beanstalk/').pop(); }
    return '(page)';
  };
  const per = spans.map(() => new Map()), incl = new Map();
  profile.samples.forEach((id, i) => {
    const s = at[i] + shift, k = spans.findIndex(([, a, b]) => s >= a && s < b);
    if (k < 0) return;
    const c = kind(id);
    per[k].set(c, (per[k].get(c) ?? 0) + dt(i));
    const seen = new Set();
    for (let q = id; q != null; q = parent.get(q)) {
      const f = byId.get(q).callFrame;
      if (!f.url.includes('beanstalk/') || seen.has(name(f))) continue;
      seen.add(name(f));
      incl.set(name(f), (incl.get(name(f)) ?? 0) + dt(i));
    }
  });
  console.log('step              wall   idle   page  build  gc | build by file');
  spans.forEach(([n, a, b], k) => {
    const m = per[k], g = c => (m.get(c) ?? 0).toFixed(0).padStart(6);
    const files = [...m].filter(([c]) => !c.startsWith('(')).sort((x, y) => y[1] - x[1]);
    const build = files.reduce((x, [, v]) => x + v, 0).toFixed(0).padStart(6);
    console.log(`${n.padEnd(15)} ${(b - a).toFixed(0).padStart(6)} ${g('(idle)')} ${g('(page)')} ${build} ${g('(garbage collector)')} | ${files.slice(0, 4).map(([c, v]) => `${c} ${v.toFixed(0)}`).join(', ')}`);
  });
  console.log('\nBeanstalk functions, inclusive ms');
  for (const [k, v] of [...incl].sort((a, b) => b[1] - a[1]).slice(0, 30)) console.log(`  ${v.toFixed(0).padStart(5)} ${k}`);
}
await browser.close();
server.close();
