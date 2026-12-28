// Fails if a shader program links after the Moon is open (bs:moon-done) and before the rides' underground stands
// (bs:halls-done), because a link can stall a phone for 100 to 400 ms. Opens the Beanstalk panel, which covers the map, so
// no other scene links anything in that time. It also fails on a page error or if a piece did not build.
//
//   node spikes/map/gen/halls-check.mjs              Chromium, then Firefox
//   node spikes/map/gen/halls-check.mjs --chromium   one of them (or --firefox)

import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { LAUNCH, MAP, playwright, READY, routeThree, serve } from './harness.mjs';

const only = ['chromium', 'firefox'].find(n => process.argv.includes('--' + n)), { server, url } = await serve(MAP);
let failed = false;
for (const name of only ? [only] : ['chromium', 'firefox']) {
  const pw = name === 'firefox' ? await import(pathToFileURL(createRequire(import.meta.url).resolve('playwright'))) : await playwright();
  const browser = await (pw[name] ?? pw.default[name]).launch(name === 'firefox' ? { headless: true } : LAUNCH), page = await browser.newPage({ viewport: { width: 411, height: 747 } }), errors = [];
  const limit = setTimeout(() => { console.error(`${name}: no end after 3 minutes`); browser.close().finally(() => process.exit(1)); }, 180000);
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load|404/.test(m.text())) errors.push(m.text()); });
  await routeThree(page);
  await page.addInitScript(() => {
    try { localStorage.setItem('na-map-welcomed', '1'); localStorage.setItem('na-map-quality', 'high'); } catch {}
    const G = WebGL2RenderingContext.prototype, { shaderSource, attachShader, linkProgram } = G, text = new WeakMap(), both = new WeakMap();
    window.__links = [];
    G.shaderSource = function (s, t) { text.set(s, t); return shaderSource.call(this, s, t); };
    G.attachShader = function (p, s) { both.set(p, (both.get(p) ?? '') + text.get(s)); return attachShader.call(this, p, s); };
    G.linkProgram = function (p) { window.__links.push([performance.now(), both.get(p) ?? '']); return linkProgram.call(this, p); };
  });
  await page.goto(url);
  await page.waitForFunction(READY, null, { polling: 250, timeout: 90000 });
  await page.evaluate(() => document.querySelector('[data-tab=offworld]').click());
  await page.waitForFunction(() => performance.getEntriesByName('bs:halls-done').length, null, { polling: 100, timeout: 170000 });
  const { late, ms, total } = await page.evaluate(() => {
    const [a, z] = ['bs:moon-done', 'bs:halls-done'].map(n => performance.getEntriesByName(n)[0].startTime), old = window.__links.filter(l => l[0] < a);

    // Names a late program by the lines that no earlier one has.

    const late = window.__links.filter(l => l[0] >= a && l[0] <= z).map(([t, s]) => {
      const news = old.map(([, q]) => { const has = new Set(q.split('\n')); return s.split('\n').filter(l => !has.has(l)); }).sort((p, q) => p.length - q.length)[0] ?? [];
      return `${Math.round(t - a)} ms after moon-done: ${news.slice(0, 4).join(' | ').slice(0, 300) || 'a repeat'}`;
    });
    return { late, ms: Math.round(z - a), total: window.__links.length };
  });
  clearTimeout(limit);
  await browser.close();
  const bad = late.length || errors.length;
  failed ||= !!bad;
  console.log(`${bad ? 'FAIL' : 'PASS'} ${name}: ${late.length} of ${total} programs linked late, the underground took ${ms} ms`);
  for (const l of [...late, ...errors]) console.log('  ', l.slice(0, 400));
}
server.close();
process.exit(failed ? 1 : 0);
