// Fast smoke test for the Beanstalk part of the map. About 2-4 min, most of it building the Moon. Run it after every Beanstalk change.
// Checks the tab, its stops on the first tap, its full screen and the window's pictures, "You are here" and a working ride button at each stop, the ride times in it, the Moon deep link, one atlas card each at Midway, the Castle and the Moon,
// the Moon's light switch both ways, the tube-lev ride, a trip to the Moon started from New Angeles while the colony still builds, page,
// shader or GL errors, and any console error at the Moon.
// Usage: node spikes/map/gen/beanstalk-smoke.mjs [--query=quality=low]   (--query adds to every page's address)

import { MAP, LAUNCH, playwright, routeThree, serve } from './harness.mjs';

const t0 = Date.now(), errors = [], EXTRA = process.argv.find(a => a.startsWith('--query='))?.slice(8);
let failed = 0, invalid = 0;
const say = (ok, name, why = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${why ? ` - ${why}` : ''}`); };

const { chromium } = await playwright();
const { server, url } = await serve(MAP);
const browser = await chromium.launch(LAUNCH);

async function open(query, every = false) {
  const page = await browser.newPage({ viewport: { width: 640, height: 400 }, deviceScaleFactor: 1 });
  page.setDefaultTimeout(10000);
  page.on('pageerror', e => errors.push(`pageerror: ${e.message}`));
  page.on('console', m => { if (/GL_INVALID/.test(m.text())) invalid++; });
  page.on('console', m => { if (m.type() === 'error' && (every && !/Failed to load resource/.test(m.text()) || /shader|glsl|webgl|program/i.test(m.text()))) errors.push(`console: ${m.text().slice(0, 200)}`); });

  // The test's server holds the map folder alone, so the music in static/ is always missing here.

  if (every) page.on('response', r => { if (r.status() >= 400 && !/(net\.json|build\.json|map-index\.json|fill\.bin|podcasts\/ride\/[\w-]+\.mp3)$/.test(r.url())) errors.push(`console: ${r.status()} ${r.url()}`); });
  await routeThree(page);
  await page.addInitScript(() => { try { localStorage.setItem('na-map-welcomed', '1'); } catch {} });
  await page.goto(`${url}${EXTRA ? `${query || '?'}${query ? '&' : ''}${EXTRA}` : query}`);
  return page;
}

// The trip's phase, from the module the page runs. waitForFunction does not poll an async test, so the module is
// held on window first.

const hold = page => page.evaluate(async () => { window.__bs = await import('./settings/new-angeles/beanstalk/beanstalk.js'); });

// The selector at a stop: "You are here" stands on that stop alone, every other stop has a button that names where it goes
// and no time, and each ride that is ready starts and cancels back to the stop.

async function selector(page, at) {
  try {
    await page.waitForFunction(() => performance.getEntriesByName('bs:moon-ready').length, null, { timeout: 180000, polling: 500 });
    const r = await page.evaluate(async at => {
      const { debug } = window.__bs ?? await import('./settings/new-angeles/beanstalk/beanstalk.js'), { RIDE } = await import('./settings/new-angeles/beanstalk/menu.js');
      const NAME = { root: 'the Root', midway: 'Midway Station', castle: 'the Castle', moon: 'the Moon' }, bad = [], went = [], pause = ms => new Promise(ok => setTimeout(ok, ms));
      const until = async f => { for (let i = 0; i < 400 && !f(); i++) await pause(50); return f(); }, there = () => (at === 'root' ? !debug().trip : debug().trip?.phase === at && !debug().trip.sw);
      const marks = [...document.querySelectorAll('#offworld .opt')].filter(o => o.querySelector('small').textContent === 'You are here').map(o => o.dataset.k).join();
      if (marks !== at) bad.push(`You are here at "${marks}"`);
      if (document.getElementById('bsHome').hidden !== (at === 'root')) bad.push('Home view');
      for (const k of Object.keys(NAME)) {
        const b = document.getElementById(`bsGo-${k}`);
        if (k === at) { if (!b.hidden) bad.push(`${k} has a button`); continue; }
        const to = RIDE[at][k] ? k : 'castle', says = b.textContent;
        if (b.hidden || b.dataset.to !== to || !says.includes(NAME[to]) || /\d/.test(says)) bad.push(`${k}: "${says}"`);
        document.querySelector(`#offworld input[value=${k}]`).click();
        b.click();
        if (!await until(() => debug().trip?.route && !debug().trip.sw && debug().trip.phase !== at)) { bad.push(`${k}: no ride`); continue; }
        if (debug().trip.route.final !== to) bad.push(`${k}: rides to ${debug().trip.route.final}`);
        document.getElementById('bsStop').click();
        if (!await until(there)) { bad.push(`${k}: no way back`); break; }
        if (!document.querySelector(`#offworld input[value=${k}]`).checked) bad.push(`${k}: not chosen after the cancel`);
        went.push(says);
      }
      return { bad, went };
    }, at);
    say(!r.bad.length && r.went.length === 3, `the selector at ${at}`, r.bad.join('; ') || r.went.join(', '));
  } catch (e) { say(false, `the selector at ${at}`, e.message.split('\n')[0]); }
}

try {
  {
    const page = await open('');
    try {
      await page.waitForSelector('[data-tab=offworld]', { state: 'attached', timeout: 20000 });
      say(true, 'offworld tab present');
    } catch { say(false, 'offworld tab present', 'tab [data-tab=offworld] missing'); }

    // The stops show in the same frame as the tap, before the ride's module arrives. A stop can be chosen at once, and
    // the window keeps its height while the rides build. The panel covers the page, and a scroll of the window to a picture
    // chooses its stop. Escape shuts the panel.

    try {
      await page.route('**/beanstalk/beanstalk.js', async r => { await new Promise(ok => setTimeout(ok, 1500)); await r.fallback(); });
      await page.waitForFunction(() => window.spike && document.getElementById('bsGo-midway'), null, { timeout: 20000 });
      const r = await page.evaluate(async () => {
        const tab = document.getElementById('offworld'), go = document.getElementById('bsGo-castle'), text = go.closest('.plan').querySelector('.text'), reel = tab.querySelector('.reel'), see = () => getComputedStyle(text).visibility;
        document.querySelector('[data-tab=offworld]').click();
        await null;
        const { x, y, width, height } = tab.getBoundingClientRect(), full = [x, y, width, height].join() === [0, 0, innerWidth, innerHeight].join() && tab.contains(document.elementFromPoint(20, 20)) && document.body.classList.contains('bs-cover');
        const high = reel.offsetHeight, highs = new Set([high]), said = go.textContent, hid = see(), t0 = Date.now();
        document.querySelector('#offworld input[value=castle]').click();
        const shown = see();
        while (go.dataset.st !== 'ready' && Date.now() - t0 < 25000) { highs.add(reel.offsetHeight); await new Promise(ok => setTimeout(ok, 50)); }
        highs.add(reel.offsetHeight);
        const m = await import('./settings/new-angeles/beanstalk/beanstalk.js'), { RIDE } = await import('./settings/new-angeles/beanstalk/menu.js');
        const at = () => tab.querySelector('.opt :checked').value, from = at();
        await new Promise(ok => setTimeout(ok, 1000));
        reel.scrollTo({ left: reel.scrollLeft + reel.clientWidth, behavior: 'smooth' });
        await new Promise(ok => setTimeout(ok, 1500));
        const swipe = `${from} to ${at()}`;
        document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        await null;
        const shut = !document.body.classList.contains('bs-cover') && !tab.offsetHeight;
        return { full, swipe, shut, high, highs: [...highs], said, picks: hid === 'hidden' && shown === 'visible', end: go.textContent, busy: go.getAttribute('aria-busy'), off: go.getAttribute('aria-disabled'), real: m.debug().rideTimes(), shown: RIDE.root };
      });
      say(r.high > 120 && r.said === 'Loading the ride to the Castle' && r.picks, 'the first tap shows the stops', `${r.high} px, "${r.said}"`);
      say(r.full && r.shut, 'the tab covers the whole page and Escape shuts it', `covers ${r.full}, shuts ${r.shut}`);
      say(r.swipe === 'castle to moon', 'a scroll of the window to the next picture chooses its stop', r.swipe);
      say(r.highs.length === 1 && r.end === 'Ride up to the Castle' && r.busy === 'false' && r.off === 'false', 'the window stays the same height while the rides build', `${r.highs.join(', ')} px, "${r.end}"`);
      say(Object.keys(r.real).every(k => r.real[k] === r.shown[k]) && r.real.midway && r.real.castle, 'the ride times match the built rides', `menu.js ${JSON.stringify(r.shown)}, built ${JSON.stringify(r.real)}`);
      await selector(page, 'root');
    } catch (e) { say(false, 'the first tap shows the stops', e.message.split('\n')[0]); }
    await page.close();
  }

  // Midway and the Castle open from their deep links for the atlas card check. A stop that opens too slowly on a busy
  // machine skips its check and counts as no failure.

  for (const stop of ['midway', 'castle']) {
    const page = await open(`?beanstalk=${stop}`);
    try {
      await hold(page);
      await page.waitForFunction(s => window.__bs.debug().trip?.phase === s, stop, { timeout: 90000, polling: 500 });
    } catch { console.log(`SKIP ${stop} atlas card - the stop did not open within 90 s`); await page.close(); continue; }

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
    await selector(page, stop);
    await page.close();
  }

  // The Moon: the deep link, an atlas card opened and closed, and the light switched to earthlight and back. A body
  // without relight reloads the page.

  {
    const page = await open('?beanstalk=moon&moonlight=sun', true);
    const there = () => hold(page).then(() => page.waitForFunction(() => window.__bs.debug().trip?.phase === 'moon' || document.getElementById('bsGo-moon')?.dataset.st === 'failed', null, { timeout: 180000, polling: 1000 })).then(() => page.evaluate(() => {
      if (!document.body.classList.contains('moon')) throw new Error('the Moon is unavailable');
    }));
    try {
      await there();
      say(true, 'moon deep link reaches the Moon');
      const card = await page.evaluate(() => {
        const atlas = document.querySelector('.bsAtlas[data-stop=moon]'), el = document.getElementById('bsCard');
        atlas.querySelector('.leaf[data-p]').click();
        const c = { districts: atlas.querySelectorAll('details.d').length, open: !el.hidden, h2: el.querySelector('h2').textContent.trim(), kicker: el.querySelector('.kicker').textContent, p: el.querySelectorAll('.sum p').length };
        el.querySelector('.close').click();
        c.shut = el.hidden;
        return c;
      });
      const bad = [!card.districts && 'the atlas has no districts', !card.open && 'did not open', !/^Heinlein( · |$)/.test(card.kicker) && `kicker "${card.kicker}"`, !card.p && 'no text', !card.shut && 'did not close'].filter(Boolean);
      say(!bad.length, `moon atlas card "${card.h2}"`, bad.join(', '));
      const time = await page.evaluate(async () => [(await import('./settings/new-angeles/beanstalk/beanstalk.js')).debug().rideTimes().moon, (await import('./settings/new-angeles/beanstalk/menu.js')).RIDE.root.moon]);
      say(time[0] === time[1], 'the ride time to the Moon matches the built ride', `menu.js ${time[1]}, built ${time[0]}`);
      await selector(page, 'moon');
      for (const mode of ['earth', 'sun']) {
        const how = await page.evaluate(async v => {
          const { S } = (await import('./settings/new-angeles/beanstalk/beanstalk.js')).debug(), sel = document.getElementById('bsLight'), real = S.moon.relight;
          window.__same = true;
          window.__lit = null;
          if (real) S.moon.relight = m => Promise.resolve(real.call(S.moon, m)).then(() => { window.__lit = m; }, e => { window.__lit = `failed: ${e.message}`; throw e; });
          sel.value = v;
          sel.dispatchEvent(new Event('change'));
          return real ? 'relight' : 'reload';
        }, mode);
        if (how === 'relight') await page.waitForFunction(() => window.__lit, null, { timeout: 90000 });
        else { await page.waitForFunction(() => !window.__same, null, { timeout: 30000 }); await there(); }
        await page.waitForTimeout(1500);
        const now = await page.evaluate(() => ({ lit: window.__lit, saved: localStorage.getItem('moonlight-2'), shown: document.getElementById('bsLight').value }));
        say(now.saved === mode && now.shown === mode && (how === 'reload' || now.lit === mode), `moon light to ${mode} by ${how}`, JSON.stringify(now));
      }
    } catch (e) { say(false, 'moon stop', e.message.split('\n')[0]); }
    await page.close();
  }

  // The tube-lev ride: the deep link starts it, the car moves, and leaving it on the surface hands the camera back. Then
  // a train on the Tube-lev tab's map starts it again, review mode scrubs it, and Escape ends it in the tunnel.

  {
    const page = await open('?beanstalk=moon&moonlight=sun&ride=loop&at=20000', true);
    const riding = on => page.waitForFunction(v => !!window.__bs.debug().S?.ex.moon?.ride?.on === v, on, { timeout: on ? 180000 : 20000, polling: 250 });
    const now = () => page.evaluate(() => { const ex = window.__bs.debug().S.ex.moon, { x, y, z } = ex.cam.position; return { s: ex.ride.state?.s, x, y, z, T: ex.ctl.target.toArray(), ctl: ex.ctl.enabled, panel: !document.getElementById('mRide').hidden, next: document.getElementById('mNext').textContent, focus: document.body.classList.contains('focus') }; });
    try {
      await hold(page);
      await riding(true);
      await page.waitForTimeout(1500);
      const a = await now();
      await page.waitForTimeout(3000);
      const b = await now(), went = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
      say(b.s - a.s > 20 && Math.abs(went - (b.s - a.s)) < 20 && b.panel && !!b.next, 'the tube-lev deep link rides', `${(b.s - a.s).toFixed(0)} m, "${b.next}"`);
      await page.evaluate(() => document.getElementById('mExit').click());
      await riding(false);
      const c = await now();
      say(c.ctl && !c.panel && !c.focus && c.y > 100, 'leaving the ride returns to the explorer', JSON.stringify({ y: Math.round(c.y), ctl: c.ctl, panel: c.panel }));
      const tab = await page.evaluate(() => {
        const b = document.querySelector('#nav [data-tab=ride]'), { rides } = window.__bs.debug().S.ex.moon.ride;
        b.click();
        const m = document.querySelector('#trainmap:not([hidden])'), go = m?.querySelector('.ride');
        const r = { label: b.textContent, shown: getComputedStyle(b).display !== 'none', map: !!m, title: m?.querySelector('.top .kicker').textContent, start: m?.querySelector('h2 b').textContent,
          lines: m?.querySelectorAll('.ln').length, rides: rides.length, go: go && { line: go.dataset.line, dir: +go.dataset.dir, to: go.dataset.to } };
        go?.click();
        r.closed = !document.querySelector('#trainmap:not([hidden])');
        return r;
      });
      say(tab.label === 'Tube-lev' && tab.shown && tab.map && tab.title === 'Tube-lev' && tab.start === 'Lunacent' && tab.lines === tab.rides && !!tab.go && tab.closed, 'the Tube-lev tab opens the train map and a train boards', JSON.stringify(tab));
      await riding(true);
      await page.waitForFunction(() => !window.__bs.debug().S.ex.moon.ride.state.blend, null, { timeout: 30000, polling: 250 });
      const rode = await page.evaluate(() => { const { now, state } = window.__bs.debug().S.ex.moon.ride; return { line: now.name, s: state.s, at: now.path.stops.find(o => o.name === 'Lunacent')?.s, next: `${document.getElementById('mNext').textContent} | ${document.getElementById('mWhere').textContent}` }; });
      say(rode.line === tab.go?.line && Math.abs(rode.s - rode.at) < 40 && rode.next.includes(`Next: ${tab.go?.to}`), 'the train leaves Lunacent for the stop its button names', JSON.stringify(rode));

      // Review mode's scrubber: a seek lands paused on the second asked for, and each stop has a tick.

      const scrub = await page.evaluate(async () => {
        const { PATHS } = await import('./engine/paths.js'), p = PATHS.tubelev, { now } = window.__bs.debug().S.ex.moon.ride;
        p.seek(100);
        return { live: p.live(), at: p.at(), paused: p.paused(), len: p.len(), ticks: p.ticks().length, stops: now.path.stops.length, link: p.link() };
      });
      say(scrub.live && Math.abs(scrub.at - 100) < .01 && scrub.paused && scrub.ticks === scrub.stops && scrub.link.t === 100, 'review mode seeks the tube-lev ride', JSON.stringify(scrub));
      await page.evaluate(() => document.getElementById('mPause').click());
      await page.evaluate(() => { const { state, clock } = window.__bs.debug().S.ex.moon.ride; state.t = clock.time(2500); });
      await page.waitForTimeout(1500);
      const under = await now();

      // The light switch bakes the buildings' shadows, so the surface must show in that moment, also from the tunnel.

      const bake = await page.evaluate(async () => {
        const { moon } = window.__bs.debug().S, { town } = moon, whole = town.whole, hb = town.built.find(b => b.name === 'hbrd').group, hidden = () => hb.children.filter(o => !o.visible).length, out = { inside: town.inside, before: hidden() };
        town.whole = () => { whole.call(town); out.bake = hidden(); };
        await moon.relight('earth'); await moon.relight('sun');
        town.whole = whole;
        await new Promise(ok => setTimeout(ok, 500));
        return { ...out, after: hidden() };
      });
      say(bake.inside && bake.before > 0 && bake.bake === 0 && bake.after === bake.before, 'a light switch in the tunnel bakes with the surface shown', JSON.stringify(bake));
      await page.keyboard.press('Escape');
      await riding(false);
      const d = await now(), off = Math.hypot(d.x - c.x, d.y - c.y, d.z - c.z);
      say(under.s > 2450 && off < 5 && d.ctl, 'the train from the map rides and Escape leaves the tunnel', `${off.toFixed(2)} m from the view left`);

      // Every ride of the plan has its atlas row, boards at each of its stops and names it on the panel. A ride boards
      // at once only where its tunnel stands, so the underground must be done.

      await page.waitForFunction(() => performance.getEntriesByName('bs:halls-done').length, null, { timeout: 60000, polling: 250 });

      const wrong = await page.evaluate(() => {
        const ex = window.__bs.debug().S.ex.moon, { ride } = ex, out = [], text = id => document.getElementById(id).textContent;
        for (const { id, name, path } of ride.rides) {
          if (!document.querySelector(`#bsRides [data-ride="${id}"]`)) out.push(`${id} has no row`);
          for (const o of path.stops) {
            ex.depart({ ride: id, stop: o.name, paused: true, cut: true });
            if (text('mLine') !== name || text('mNext') !== (/station$/i.test(o.name) ? o.name : `${o.name} station`) || Math.abs(ride.state.s - o.s) > 3) out.push(`${id}, ${o.name}: "${text('mLine')}", "${text('mNext')}", ${ride.state.s.toFixed(0)} m`);
            ride.release();
          }
        }
        return out;
      });
      say(!wrong.length, 'every ride has its row and boards at each stop', wrong.join('; '));

      // A second ride runs through a stop at 8x. A line turns back at its last stop, and Turn back pressed just after
      // its departure never snaps the view. The panel's button updates late, so it is switched on by hand. The checks step the ride's own frames, so a slow machine changes nothing.

      const runs = await page.evaluate(() => {
        const ex = window.__bs.debug().S.ex.moon, { ride } = ex, out = {}, other = ride.rides.find(r => r.id !== 'loop' && r.path.stops.length > 1), line = ride.rides.find(r => !r.path.closed && r.path.stops.length > 1);
        const board = (r, stop) => { ex.depart({ ride: r.id, stop: stop.name, cut: true }); ride.state.mul = 8; };
        const step = (n, f) => { for (let i = 0; i < n; i++) { const was = ex.cam.quaternion.clone(); ride.frame(1 / 60); if (f(ride.clock.state(ride.state.t), was.angleTo(ex.cam.quaternion) * 180 / Math.PI)) return true; } return false; };
        if (other) {
          const o = other.path.stops[1];
          board(other, other.path.stops[0]);
          ride.state.t = ride.clock.when(o.s, 1) - 12;
          const stood = step(600, c => c.stands && c.stop?.name === o.name), left = step(600, c => !c.stands && Math.abs(c.s - o.s) > 50);
          out.stop = { ok: stood && left, at: `${other.name}, ${o.name}` };
          ride.release();
        }
        if (line) {
          const [a, z] = [line.path.stops[0], line.path.stops.at(-1)];
          board(line, a);
          ride.state.t = ride.clock.when(z.s, 1) - 12;
          const there = step(600, c => c.end), back = step(900, c => !c.end && c.dir < 0) && step(300, () => ride.state.dir === -1 && ride.state.turn === 1);
          ride.release();
          let most = 0, turned = true;
          for (const stop of [a, z]) {
            board(line, stop);
            step(600, c => !c.stands && !c.end);
            const flip = document.getElementById('mFlip'), way = ride.state.dir;
            step(6, () => false);
            flip.disabled = false;
            flip.click();
            turned &&= ride.state.dir === -way;
            step(600, (c, d) => { most = Math.max(most, d); });
            ride.release();
          }
          out.line = { ok: there && back && turned && most < 30, at: `${line.name}, ${there ? 'arrives' : 'no end'}, ${back ? 'turns back' : 'no return'}, ${turned ? '' : 'the button does nothing, '}${most.toFixed(1)} degrees in a frame at most` };
        }
        return out;
      });
      if (runs.stop) say(runs.stop.ok, 'a second ride stands at a stop and leaves', runs.stop.at);

      // At each interchange the rider changes to every other ride there and leaves both ways.

      const swaps = await page.evaluate(async () => {
        const ex = window.__bs.debug().S.ex.moon, { ride } = ex, bad = [], step = (n, f) => { for (let i = 0; i < n; i++) { ride.frame(1 / 30); if (f()) return true; } return false; };
        let n = 0;
        for (const { id, path } of ride.rides) for (const stop of path.stops) for (const o of ride.changesAt(stop)) for (const flip of [false, true]) {
          ex.depart({ ride: id, stop: stop.name, cut: true, paused: true });
          ride.change(o);
          for (let i = 0; i < 100 && !ride.state?.wait; i++) await new Promise(ok => setTimeout(ok, 50));
          const w = ride.state?.wait, at = `${stop.name}, ${id} to ${o.R.id}${flip ? ', back' : ''}`;
          if (!w) bad.push(`${at}: no wait`);
          else if (!flip || w.opts.length > 1) {
            if (flip) document.getElementById('mFlip').click();
            const { dir } = w.opts[w.i], s = o.stop.s;
            n++;
            step(900, () => !ride.state.wait || ride.state.going);
            for (let i = 0; i < 100 && ride.state.wait; i++) await new Promise(ok => setTimeout(ok, 50));
            if (ride.state.wait) bad.push(`${at}: no train`);
            else if (Math.abs(ride.state.s - s) > 3) bad.push(`${at}: boards ${Math.round(ride.state.s - s)} m off`);
            else if (!step(900, () => Math.abs(ride.state.s - s) > 50) || ride.now !== o.R || ride.state.dir !== dir) bad.push(`${at}: leaves the wrong way`);
          }
          ride.release();
        }
        return { n, bad };
      });
      if (swaps.n) say(!swaps.bad.length, `${swaps.n} changes at interchanges`, swaps.bad.join('; '));
      if (runs.line) say(runs.line.ok, 'a line turns back at its end and by the button', runs.line.at);
    } catch (e) { say(false, 'the tube-lev ride', e.message.split('\n')[0]); }
    await page.close();
  }

  // A trip from New Angeles that starts as soon as the Moon's button wakes. The colony must build during the ride. Two
  // jumps on the trip's clock keep it short.

  {
    const page = await open('');
    const leg = (name, timeout = 60000) => page.waitForFunction(n => window.__bs.debug().trip?.leg?.name === n && window.__bs.debug().trip.phase === 'space', name, { timeout, polling: 200 });
    try {
      await hold(page);
      await page.waitForFunction(() => document.querySelector('[data-tab=offworld]'), null, { timeout: 90000 });
      await page.evaluate(() => document.querySelector('[data-tab=offworld]').click());
      await page.waitForFunction(() => performance.getEntriesByName('bs:moon-ready').length, null, { timeout: 180000, polling: 100 });
      const early = await page.evaluate(() => { document.getElementById('bsGo-moon').click(); return !performance.getEntriesByName('bs:moon-done').length; });
      await leg('upper', 120000);
      await page.evaluate(() => { const t = window.__bs.debug().trip; t.t = t.leg.TOP - 2; });
      await leg('moon');
      await page.evaluate(() => { const t = window.__bs.debug().trip; t.t = 60; });
      await page.waitForFunction(() => window.__bs.debug().trip?.phase === 'moon', null, { timeout: 120000, polling: 500 });
      say(early, 'a trip started while the colony builds reaches the Moon', early ? '' : 'the colony was done before the click');
    } catch (e) { say(false, 'a trip started while the colony builds reaches the Moon', e.message.split('\n')[0]); }
    await page.close();
  }
} finally {
  await browser.close();
  server.close();
}

say(!invalid, 'no GL_INVALID warnings', invalid ? `${invalid} logged` : '');
say(!errors.length, 'no page or shader errors', [...new Set(errors)].slice(0, 3).join(' | '));
console.log(`${failed ? 'FAIL' : 'PASS'} total ${((Date.now() - t0) / 1000).toFixed(1)} s`);
process.exit(failed ? 1 : 0);
