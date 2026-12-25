// Fast smoke test for the Beanstalk part of the map. About 20-40 s. Run it after every Beanstalk change.
// Checks the tab, its list on the first tap, the ride times in it, the midway and castle deep links, one atlas card each,
// and page or shader errors.
// Usage: node spikes/map/gen/beanstalk-smoke.mjs

import { MAP, LAUNCH, playwright, routeThree, serve } from './harness.mjs';

const t0 = Date.now(), errors = [];
let failed = 0;
const say = (ok, name, why = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${why ? ` - ${why}` : ''}`); };

const { chromium } = await playwright();
const { server, url } = await serve(MAP);
const browser = await chromium.launch(LAUNCH);

async function open(query) {
  const page = await browser.newPage({ viewport: { width: 640, height: 400 }, deviceScaleFactor: 1 });
  page.setDefaultTimeout(10000);
  page.on('pageerror', e => errors.push(`pageerror: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error' && /shader|glsl|webgl|program/i.test(m.text())) errors.push(`console: ${m.text().slice(0, 200)}`); });
  await routeThree(page);
  await page.addInitScript(() => { try { localStorage.setItem('na-map-welcomed', '1'); } catch {} });
  await page.goto(`${url}${query}`);
  return page;
}

try {
  {
    const page = await open('');
    try {
      await page.waitForSelector('[data-tab=offworld]', { state: 'attached', timeout: 20000 });
      say(true, 'offworld tab present');
    } catch { say(false, 'offworld tab present', 'tab [data-tab=offworld] missing'); }

    // The list shows in the same frame as the tap, before the ride's module arrives, and its texts stay the same
    // while the rides build. Only the buttons change.

    try {
      await page.route('**/beanstalk/beanstalk.js', async r => { await new Promise(ok => setTimeout(ok, 1500)); await r.fallback(); });
      await page.waitForFunction(() => window.spike && document.getElementById('bsGo'), null, { timeout: 20000 });
      const r = await page.evaluate(async () => {
        const list = () => [...document.querySelectorAll('#offworld li > div')].map(e => e.textContent).join(' | '), go = document.getElementById('bsGoCastle');
        document.querySelector('[data-tab=offworld]').click();
        const high = document.getElementById('offworld').scrollHeight, first = list(), texts = new Set([first]), said = go.textContent, t0 = Date.now();
        while (go.disabled && Date.now() - t0 < 25000) { texts.add(list()); await new Promise(ok => setTimeout(ok, 50)); }
        texts.add(list());
        const m = await import('./settings/new-angeles/beanstalk/beanstalk.js'), { RIDE } = await import('./settings/new-angeles/beanstalk/menu.js');
        return { high, texts: [...texts], said, end: go.textContent, busy: go.getAttribute('aria-busy'), real: m.debug().rideTimes(), shown: RIDE };
      });
      say(r.high > 120 && r.said === 'Loading…', 'the first tap shows the list', `${r.high} px, "${r.said}"`);
      say(r.texts.length === 1 && r.end === 'Ride up' && r.busy === 'false', 'the list stays the same while the rides build', r.texts.length > 1 ? r.texts.join(' THEN ') : r.end);
      say(Object.keys(r.real).every(k => r.real[k] === r.shown[k]) && r.real.midway && r.real.castle, 'the ride times match the built rides', `menu.js ${JSON.stringify(r.shown)}, built ${JSON.stringify(r.real)}`);
    } catch (e) { say(false, 'the first tap shows the list', e.message.split('\n')[0]); }
    await page.close();
  }

  for (const stop of ['midway', 'castle']) {
    const page = await open(`?beanstalk=${stop}`);
    try {
      await page.waitForFunction(async s => {
        const m = await import('./settings/new-angeles/beanstalk/beanstalk.js');
        return m.debug().trip?.phase === s;
      }, stop, { timeout: 25000, polling: 500 });
      say(true, `${stop} deep link starts the trip`);
    } catch { say(false, `${stop} deep link starts the trip`, 'deep link did not start the trip'); await page.close(); continue; }

    try {
      await page.waitForSelector(`.bsAtlas[data-stop=${stop}] .leaf`, { state: 'attached', timeout: 25000 });
      await page.evaluate(s => document.querySelector(`.bsAtlas[data-stop=${s}] .leaf[data-p]`).click(), stop);
      await page.waitForFunction(() => { const c = document.getElementById('bsCard'); return c && !c.hidden && c.querySelector('h2')?.textContent.trim(); }, null, { timeout: 10000 });
      const c = await page.evaluate(() => {
        const el = document.getElementById('bsCard');
        return { h2: el.querySelector('h2').textContent.trim(), type: el.querySelector('.type')?.textContent.trim(), p: el.querySelectorAll('.sum p').length };
      });
      const bad = [!c.type && 'no .type line', c.p < 2 && `${c.p} .sum paragraphs (need 2)`].filter(Boolean);
      say(!bad.length, `${stop} atlas card "${c.h2}"`, bad.join(', '));
    } catch (e) { say(false, `${stop} atlas card`, e.message.split('\n')[0]); }
    await page.close();
  }
} finally {
  await browser.close();
  server.close();
}

say(!errors.length, 'no page or shader errors', [...new Set(errors)].slice(0, 3).join(' | '));
console.log(`${failed ? 'FAIL' : 'PASS'} total ${((Date.now() - t0) / 1000).toFixed(1)} s`);
process.exit(failed ? 1 : 0);
