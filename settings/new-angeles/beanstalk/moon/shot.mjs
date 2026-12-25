// Stills of the Moon's dev page, headless. Examples:
//   node shot.mjs --out=/tmp/m/ --t=2,12,30 [--castle=0] [--size=960x600]
//   node shot.mjs --out=/tmp/m/ --view=home:0,900,5000,0,60,-250 [--only=cinch,city] [--clock=12]
// --clock runs the colony's motion for that many seconds first, --after for that many once the camera is at the view.
// At most three copies draw at once; the others wait their turn.
// Prints draw calls and triangles per still, then the page's errors.

import { mkdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openMap } from '../../../../gen/harness.mjs';

const arg = k => process.argv.filter(a => a.startsWith(`--${k}=`)).map(a => a.slice(k.length + 3));
const [OUT = '/tmp/moon/'] = arg('out'), [size = '960x600'] = arg('size'), [castle = '1'] = arg('castle'), [only = ''] = arg('only'), [clock = '0'] = arg('clock'), [after = '0'] = arg('after'), [W, H] = size.split('x').map(Number);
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

const { browser, page: p, errors, server } = await openMap(`?clean=1&t=0&castle=${castle}${only && `&only=${only}`}`, 'settings/new-angeles/beanstalk/moon/dev.html', { timeout: 180e3 }).catch(e => { console.log(e.message); process.exit(1); });
await p.setViewportSize({ width: W, height: H });
await p.evaluate(() => { dispatchEvent(new Event('resize')); return window.__pump(3); });
if (+clock) await p.evaluate(async s => { for (let i = 0; i < s * 10; i++) { window.__t += 100; window.dev.moon.update(window.__t / 1000, .1, window.dev.leg.cam); } }, +clock);
const shot = async name => {
  await p.evaluate(() => { window.__t += 33; return window.__pump(2); });
  const i = await p.evaluate(() => window.dev.info());
  await p.screenshot({ path: `${OUT}/${name}.png` });
  console.log(name, i.calls, 'calls', (i.triangles / 1e6).toFixed(2), 'M tris');
};
for (const s of (arg('t')[0] ?? '').split(',').filter(Boolean)) { await p.evaluate(s => window.dev.at(s), +s); await shot(`t${s.padStart(4, '0')}`); }
for (const v of arg('view')) { const [name, a] = v.split(':'); await p.evaluate(a => window.dev.view(a), a.split(',').map(Number)); if (+after) await p.evaluate(async s => { for (let i = 0; i < s * 5; i++) { window.__t += 200; await window.__pump(1); } }, +after); await shot(name); }
console.log(errors.length ? `ERRORS\n${[...new Set(errors)].slice(0, 12).join('\n').slice(0, 5000)}` : 'no errors');
await browser.close(); server.close();
