// Stills of the Moon's dev page, headless. Examples:
//   node shot.mjs --out=/tmp/m/ --t=2,12,30 [--castle=0] [--size=960x600]
//   node shot.mjs --out=/tmp/m/ --view=home:0,900,5000,0,60,-250 [--only=lunacent,city] [--clock=12]
//   node shot.mjs --out=/tmp/m/ --home --light=earth
//   node shot.mjs --out=/tmp/m/ --card="Starport Kaguya" --site=lunacent,4000,20,70 --only=kaguya,lunacent
// Flags:
//   --t=s,s          flight stills at these seconds
//   --way=home       the flight home (stills named h...); the clock runs down from the hangar
//   --view=name:x,y,z,tx,ty,tz   a still from a camera point toward a target
//   --home           the explorer's home view
//   --card=name      a place's card view, by the card's name (repeatable)
//   --site=name,dist,az,pol   a view of a site from layout.js (repeatable; az 0 looks north from the south)
//   --light=sun|earth   the light mode (default sun); --light=both renders every still in both
//   --only=a,b       build these modules only     --castle=0   leave the Castle out
//   --clock=s        runs the colony's motion that many seconds first; --after=s that many once the camera is set
// Still names end in -sun or -earth. Prints draw calls, triangles and land triangles per still, then the page's errors.
// At most three copies draw at once; the others wait their turn.
// Prints draw calls and triangles per still, then the page's errors.

import { mkdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openMap } from '../../../../gen/harness.mjs';

const arg = k => process.argv.filter(a => a.startsWith(`--${k}=`)).map(a => a.slice(k.length + 3));
const [OUT = '/tmp/moon/'] = arg('out'), [light = 'sun'] = arg('light'), [size = '960x600'] = arg('size'), [castle = '1'] = arg('castle'), [only = ''] = arg('only'), [clock = '0'] = arg('clock'), [after = '0'] = arg('after'), [way = 'out'] = arg('way'), [W, H] = size.split('x').map(Number);
mkdirSync(OUT, { recursive: true });

let slot = null;
const free = () => { if (slot) rmSync(slot, { recursive: true, force: true }); slot = null; };
process.on('exit', free);
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => process.exit(1));
while (!slot) {
  for (let i = 0; i < 3 && !slot; i++) {
    const p = join(tmpdir(), `moon-shot-${i}`);
    try { mkdirSync(p); slot = p; } catch { try { if (Date.now() - statSync(p).mtimeMs > 150e3) rmSync(p, { recursive: true, force: true }); } catch {} }
  }
  if (!slot) await new Promise(r => setTimeout(r, 400));
}

const { browser, page: p, errors, server } = await openMap(`?clean=1&t=0&castle=${castle}${only && `&only=${only}`}&moonlight=${light === 'earth' ? 'earth' : 'sun'}${way === 'home' ? '&home=1' : ''}`, 'settings/new-angeles/beanstalk/moon/dev.html', { timeout: 180e3 }).catch(e => { console.log(e.message); process.exit(1); });
await p.setViewportSize({ width: W, height: H });
await p.evaluate(() => { dispatchEvent(new Event('resize')); return window.__pump(3); });
if (+clock) await p.evaluate(async s => { for (let i = 0; i < s * 10; i++) { window.__t += 100; window.dev.moon.update(window.__t / 1000, .1, window.dev.leg.cam); } }, +clock);
let mode = light === 'earth' ? 'earth' : 'sun';
const shot = async name => {
  await p.evaluate(() => { window.__t += 33; return window.__pump(2); });
  const i = await p.evaluate(() => window.dev.info());
  await p.screenshot({ path: `${OUT}/${name}-${mode}.png` });
  console.log(`${name}-${mode}`, i.calls, 'calls', (i.triangles / 1e6).toFixed(2), 'M tris', (i.land / 1e6).toFixed(2), 'M land');
};
const settle = () => +after && p.evaluate(async s => { for (let i = 0; i < s * 5; i++) { window.__t += 200; await window.__pump(1); } }, +after);
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
for (const m of light === 'both' ? ['sun', 'earth'] : [mode]) {
  if (m !== mode) { await p.evaluate(m => window.dev.relight(m), m); mode = m; }
  for (const s of (arg('t')[0] ?? '').split(',').filter(Boolean)) { await p.evaluate(s => window.dev.at(s), +s); await shot(`${way === 'home' ? 'h' : 't'}${s.padStart(4, '0')}`); }
  for (const v of arg('view')) { const [name, a] = v.split(':'); await p.evaluate(a => window.dev.view(a), a.split(',').map(Number)); await settle(); await shot(name); }
  if (process.argv.includes('--home')) { await p.evaluate(() => window.dev.home()); await settle(); await shot('home'); }
  for (const c of arg('card')) { if (!await p.evaluate(c => window.dev.card(c), c)) { console.log('no card', c); continue; } await settle(); await shot(`card-${slug(c)}`); }
  for (const v of arg('site')) { const [name, ...n] = v.split(','); if (!await p.evaluate(([a, b]) => window.dev.site(a, ...b), [name, n.map(Number)])) { console.log('no site', name); continue; } await settle(); await shot(`site-${name}-${n[0]}`); }
}
console.log(errors.length ? `ERRORS\n${[...new Set(errors)].slice(0, 12).join('\n').slice(0, 5000)}` : 'no errors');
await browser.close(); server.close();
