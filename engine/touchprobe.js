// The touch probe, opened with ?probe=touch (add &beanstalk=moon to start at the Moon). It logs every touch and pointer
// event on a real phone, with what the page did with it, so a gesture that fails there can be traced. A bar at the
// bottom sends the log as a feedback note or copies it.
// index.html loads this as a plain script before the modules, so it sees every event first.

(() => {
  const T0 = performance.now(), MAX = 6000, log = [], last = {}, now = () => Math.round(performance.now() - T0);
  let count = 0, down = 0, S = null;
  const push = e => { count++; if (log.length < MAX) log.push(e); return e; };

  // Where an event landed: tag, id and first class.

  const where = el => !el?.tagName ? String(el?.constructor?.name ?? el) : `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}${el.classList?.[0] ? '.' + el.classList[0] : ''}`;

  // Pointer events. Moves are kept at most every 40 ms per pointer. The bubble pass marks whether the page cancelled
  // the default or stopped the event before it came back to the window.

  const seen = new WeakMap();
  const grab = e => {
    const id = e.pointerId ?? 't', move = /move$/.test(e.type);
    if (move && now() - (last[id] ?? -99) < 40) return;
    if (move) last[id] = now();
    const r = { t: now(), ev: e.type, id: e.pointerId, kind: e.pointerType, x: Math.round(e.clientX ?? e.touches?.[0]?.clientX ?? 0), y: Math.round(e.clientY ?? e.touches?.[0]?.clientY ?? 0), on: where(e.target), real: e.isTrusted, back: false };
    if (e.touches) r.n = e.touches.length;
    if (/down$|start$/.test(e.type)) r.ta = getComputedStyle(e.target).touchAction;
    seen.set(e, push(r));
  };
  const back = e => { const r = seen.get(e); if (r) { r.back = true; r.prevented = e.defaultPrevented; } };
  for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'gotpointercapture', 'lostpointercapture', 'touchstart', 'touchmove', 'touchend', 'touchcancel']) {
    addEventListener(type, grab, { capture: true, passive: true });
    addEventListener(type, back, { passive: true });
  }
  addEventListener('pointerdown', () => { down++; }, true);
  for (const type of ['pointerup', 'pointercancel']) addEventListener(type, () => { down = Math.max(0, down - 1); }, true);

  // Pointer capture calls, with any error. A capture taken and never released means a control still counts that
  // finger as down.

  for (const name of ['setPointerCapture', 'releasePointerCapture']) {
    const real = Element.prototype[name];
    Element.prototype[name] = function (id) {
      const r = push({ t: now(), ev: name, id, on: where(this) });
      try { return real.call(this, id); } catch (err) { r.error = String(err.name ?? err); throw err; }
    };
  }

  // The state of the Beanstalk stops: each explorer's camera and whether its controls take input, and the open card.
  // Sampled every 100 ms while a finger is down and every second otherwise, and kept only when it changed.

  // beanstalk.js is imported only once the page has opened it, so the probe never starts the Beanstalk itself.

  let prev = '', tick = 0;
  setInterval(() => {
    if (!S && performance.getEntriesByName('bs:open').length) { S = () => null; import('../settings/new-angeles/beanstalk/beanstalk.js').then(m => { S = m.debug; }).catch(() => {}); }
    if (!down && tick++ % 10) return;
    const d = S?.(), s = d?.S, st = {};
    for (const [k, ex] of Object.entries(s?.ex ?? {})) {
      const p = ex?.cam?.position;
      st[k] = [p ? [p.x, p.y, p.z].map(Math.round).join(',') : '-', ex?.ctl ? (ex.ctl.enabled ? 'on' : 'off') : '?'];
    }
    st.card = document.getElementById('bsCard')?.hidden === false;
    st.trip = d?.trip?.phase ?? null;
    const key = JSON.stringify(st);
    if (key !== prev) { push({ t: now(), ev: 'state', ...st }); prev = key; }
  }, 100);

  // The bar: what to do, the count, and the buttons.

  const bar = document.createElement('div'), say = document.createElement('span');
  let hold = 0;
  const tell = t => { say.textContent = t; hold = now() + 6000; };
  bar.style.cssText = 'position:fixed;left:50%;bottom:8px;transform:translateX(-50%);z-index:9999;display:flex;gap:8px;align-items:center;padding:6px 10px;border-radius:10px;background:#05080ee6;color:#cfe;font:12px/1.3 system-ui;max-width:calc(100vw - 24px)';
  const button = (t, f) => { const b = Object.assign(document.createElement('button'), { textContent: t, onclick: f }); b.style.cssText = 'padding:8px 12px;font:inherit;color:#021;background:#5cf;border:0;border-radius:6px;flex:none'; return b; };
  const report = () => ({ device: { ua: navigator.userAgent, w: innerWidth, h: innerHeight, dpr: devicePixelRatio, touch: navigator.maxTouchPoints }, url: location.href, count, kept: log.length, log });
  async function send() {
    const d = new Date(), pad = n => String(n).padStart(2, '0'), id = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
    const entry = { id, status: 'open', created: d.toISOString(), text: 'Touch probe log', json: [report()], context: { page: location.pathname.split('/').pop() || 'index.html', view: '0,0,0,0,0,0', layer: 'all', hour: null, card: null, path: null } };
    const url = location.pathname.includes('/spikes/') ? '/api/feedback' : new URL('../api/feedback', location.href).pathname;
    tell('Sending…');
    try { const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ entry, pictures: [] }) }); tell(r.ok ? 'Sent.' : `Not sent (${r.status}). Copy it instead.`); }
    catch (err) { tell(`Not sent (${err.message}). Copy it instead.`); }
  }
  bar.append(say, button('Send', send), button('Copy', () => navigator.clipboard.writeText(JSON.stringify(report())).then(() => tell('Copied.'))));
  for (const t of ['pointerdown', 'touchstart']) bar.addEventListener(t, e => e.stopPropagation());
  setInterval(() => { if (now() > hold) say.textContent = `Touch log: ${count} events. Try the gesture that fails, then Send.`; }, 1000);
  addEventListener('DOMContentLoaded', () => document.body.append(bar));
})();
