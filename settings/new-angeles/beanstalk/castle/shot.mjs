// Stills, videos and costs of the Castle on its dev page, headless on a frozen clock. Examples:
//   node shot.mjs --out=/tmp/c/ --views=home,above,below,side0
//   node shot.mjs --out=/tmp/c/ --only=club --views="pit=1.2,2.3,900,-190,-2290,1100" --t=12
//   node shot.mjs --out=/tmp/c/ --views=home --video=8@24       (frames for ffmpeg)
//   node shot.mjs --out=/tmp/c/ --views=places --open            (every place at its card view, cut open)
//   node shot.mjs --out=/tmp/c/ --views=heroes                   (every district's hero view)
// A view is a name from VIEWS, places, heroes, a hero's name in slug form (shuttle-port), or
// name=az,pol,dist,px,py,pz (radians, meters), or name=@x,y,z,tx,ty,tz. --t is the movers' time at the first still
// (default 6). --size=WxH (default 1280x800). --up=res for the residents' view. --info prints draw calls and
// triangles per view. --open opens what the explorer would open at each view; --open=<place slug> opens that place.
// Errors print at the end. A page that does not load in 3 minutes ends the run with its errors.

import { mkdirSync } from 'node:fs';
import { openMap } from '../../../../gen/harness.mjs';

const arg = k => process.argv.find(a => a.startsWith(`--${k}=`))?.slice(k.length + 3);
const OUT = arg('out') ?? '/tmp/castle/', [W, H] = (arg('size') ?? '1280x800').split('x').map(Number);
const T = +(arg('t') ?? 6), only = arg('only'), video = arg('video'), up = arg('up');
const open = process.argv.includes('--open') ? '' : arg('open');
mkdirSync(OUT, { recursive: true });

const VIEWS = {
  home: null,
  above: [0.6, 0.35, 15000, 0, 0, 0],
  below: [2.2, 2.75, 14000, 0, 0, 0],
  side0: [0, 1.57, 12000, 0, 0, 0], side1: [1.57, 1.57, 12000, 0, 0, 0],
  side2: [3.14, 1.57, 12000, 0, 0, 0], side3: [4.71, 1.57, 12000, 0, 0, 0],
};

const query = `?clean=1${only !== undefined ? `&only=${only}` : ''}${up ? `&up=${up}` : ''}&t=${T}`;
const { browser, page: p, errors, server } = await openMap(query, 'settings/new-angeles/beanstalk/castle/dev.html', { timeout: 180e3 })
  .catch(e => { console.log(e.message); process.exit(1); });
await p.setViewportSize({ width: W, height: H });
await p.evaluate(() => window.__pump(5));
const step = async (s, fps = 30) => { for (let i = 0; i < Math.round(s * fps); i++) await p.evaluate(dt => { window.__t += dt; return window.__pump(1, true); }, 1000 / fps); };

const slug = s => s.replace(/\W+/g, '-').toLowerCase();
let list = (arg('views') ?? 'home').split(/[|;]/).flatMap(v => v.split(/,(?=[a-z])/i));
const heroes = await p.evaluate(() => window.dev.body.views.map(v => ({ name: v.name, a: [v.az, v.pol, v.dist, v.px ?? 0, v.py ?? 0, v.pz ?? 0] })));
list = list.flatMap(v => v === 'heroes' ? heroes.map(h => `${slug(h.name)}=${h.a.join(',')}`)
  : !v.includes('=') && !(v in VIEWS) && v !== 'places' && heroes.find(h => slug(h.name) === v) ? [`${v}=${heroes.find(h => slug(h.name) === v).a.join(',')}`] : [v]);
if (list.includes('places')) {
  const places = await p.evaluate(() => window.dev.body.places.filter(q => q.at).map(q => ({ name: q.name, at: q.at.toArray(), view: q.view })));
  list = list.filter(v => v !== 'places').concat(places.map(q => {
    const v = q.view ?? { dist: 900, pol: 1.2, az: Math.atan2(q.at[2], q.at[0]) + .45 };
    return `${slug(q.name)}=${[v.az, v.pol, v.dist, ...q.at].join(',')}`;
  }));
}

for (const entry of list) {
  const [name, spec] = entry.includes('=') ? entry.split('=') : [entry, null];
  await p.evaluate(({ name, spec, VIEWS }) => {
    const d = window.dev;
    if (spec?.startsWith('@')) return d.setView(spec.slice(1).split(',').map(Number));
    const a = spec ? spec.split(',').map(Number) : VIEWS[name];
    if (!a) return d.setOrbit({ ...d.body.home, px: 0, pz: 0 });
    const [az, pol, dist, px = 0, py = 0, pz = 0] = a;
    d.setOrbit({ az, pol, dist, px, py, pz });
  }, { name, spec, VIEWS });
  await step(.2);
  if (open !== undefined) {
    const got = await p.evaluate(open => window.dev.open(open || null), open);
    if (got) console.log(name, 'open:', got);
    await step(.05);
  }
  if (video) {
    const [secs, fps] = video.split('@').map(Number);
    for (let i = 0; i < secs * fps; i++) { await step(1 / fps, fps); await p.screenshot({ path: `${OUT}${name}-${String(i).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 85 }); }
    console.log(name, `${secs * fps} frames`);
  } else {
    await p.screenshot({ path: `${OUT}${name}.jpg`, type: 'jpeg', quality: 88 });
    console.log(name, process.argv.includes('--info') ? JSON.stringify(await p.evaluate(() => window.dev.info())) : '');
  }
}
console.log('errors', JSON.stringify([...new Set(errors)].filter(e => !e.includes('404'))));
await browser.close();
server.close();
process.exit(0);
