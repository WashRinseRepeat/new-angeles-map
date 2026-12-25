// The loading probe, opened with ?rise&probe=load. It finds out why the growing city (rise.js) drops frames on a device.
// The page loads three times and then shows one report, with buttons to send it as a feedback note or copy it.
//   run 1: a first visit, with no shader kept from before. The animation runs alone for ALONE ms, then the map loads.
//   run 2: a repeat visit, as it is.
//   run 3: as run 1, but the page waits after each large graphics call, so the report can list what each one costs.
// All graphics calls of a browser go through one thread, so a long call by the map also holds up the animation.
// index.html loads this as a plain script before the modules, so it can wrap what they use.

(() => {
  const ALONE = 12000, LIMIT = 100000, Q = new URLSearchParams(location.search), RUN = +(Q.get('run') ?? 1), KEY = 'na-loadprobe';
  const now = () => performance.now(), frames = [], calls = [], costs = [], ticks = [], tasks = [];
  const salt = RUN === 2 ? '' : `\n// ${Date.now()}`, names = new WeakMap();
  Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false });

  // The animation's worker reports when each of its frames ran, how long it took, and when the graphics side had finished
  // the picture. Only the last one shows what the eye sees: in Firefox the code runs on while a long call by the map
  // holds up the pictures. Times are on the page's clock.

  const wrap = url => URL.createObjectURL(new Blob([`
    const raf = self.requestAnimationFrame.bind(self), zero = ${performance.timeOrigin}; let log = [];
    const time = () => performance.timeOrigin + performance.now() - zero, open = [], port = new MessageChannel(); let gl = null, asked = false;
    const get = OffscreenCanvas.prototype.getContext; OffscreenCanvas.prototype.getContext = function (...a) { const c = get.apply(this, a); if (a[0] === 'webgl2') gl = c; return c; };
    const ask = () => { if (!asked) { asked = true; port.port2.postMessage(0); } };
    port.port1.onmessage = () => {
      asked = false;
      while (open.length && gl.getSyncParameter(open[0][2], gl.SYNC_STATUS) === gl.SIGNALED) { const e = open.shift(); gl.deleteSync(e[2]); e[2] = time(); log.push(e); }
      if (log.length > 19) { postMessage({ log }); log = []; }
      if (open.length) setTimeout(ask, 1);
    };
    const say = self.postMessage.bind(self); self.postMessage = m => { if (m.over && log.length) say({ log }); say(m); };
    self.requestAnimationFrame = f => raf(t => { const a = time(); f(t); const own = time() - a; if (gl) { open.push([a, own, gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)]); gl.flush(); ask(); } });
    const P = WebGL2RenderingContext.prototype, src = P.shaderSource; P.shaderSource = function (s, t) { src.call(this, s, t + ${JSON.stringify(salt)}); };
    importScripts(${JSON.stringify(url)});`], { type: 'text/javascript' }));
  const Native = Worker;
  let workers = 0;
  globalThis.Worker = class extends Native {
    constructor(url, opt) {
      const rise = /rise\.(layers\.)?worker/.test(url);
      super(rise ? wrap(String(url)) : url, opt);
      workers++;
      if (rise) this.addEventListener('message', e => { if (e.data.log) { frames.push(...e.data.log); e.stopImmediatePropagation(); } });
    }
  };

  // A small worker that only wakes every 8 ms. When it wakes late, the processor had no room for another thread.

  const pulse = new Native(URL.createObjectURL(new Blob([`let last = performance.now(); setInterval(() => { const t = performance.now(); if (t - last > 30) postMessage([performance.timeOrigin + last - ${performance.timeOrigin}, t - last]); last = t; }, 8);`])));
  pulse.onmessage = e => ticks.push(e.data);
  if (PerformanceObserver.supportedEntryTypes.includes('longtask')) new PerformanceObserver(l => { for (const e of l.getEntries()) tasks.push([e.startTime, e.duration]); }).observe({ entryTypes: ['longtask'] });
  else { let last = now(); setInterval(() => { const t = now(); if (t - last > 50) tasks.push([last, t - last]); last = t; }, 8); }

  // In run 1 the map waits, so the animation shows what it costs alone.

  if (RUN === 1) { let rise; Object.defineProperty(globalThis, 'RISE', { configurable: true, get: () => rise, set: v => { rise = v; if (v) v.first = new Promise(r => setTimeout(r, ALONE)); } }); }

  // getError returns only when the graphics thread has caught up, so the time around a call is what the call held it for.

  const GL = WebGL2RenderingContext.prototype, sync = GL.getError, fresh = new WeakSet(), current = new WeakMap(), MB = 1048576;
  const RED = 0x1903, wide = f => f === RED ? 1 : 4;
  const sizeOf = (k, a) => k[0] === 'b' ? a[1]?.byteLength ?? a[2]?.byteLength ?? (typeof a[1] === 'number' ? a[1] : 0) : a.length > 7 ? a[k.includes('Sub') ? 4 : 3] * a[k.includes('Sub') ? 5 : 4] * wide(a[6]) : (a.at(-1)?.width ?? 0) * (a.at(-1)?.height ?? 0) * wide(a[k.includes('Sub') ? 4 : 3]);
  const src = GL.shaderSource;
  GL.shaderSource = function (s, t) { names.set(s, t.match(/#define SHADER_NAME (\S+)/)?.[1] ?? t.match(/#define SHADER_TYPE (\S+)/)?.[1] ?? '?'); return src.call(this, s, t + salt); };
  const attach = GL.attachShader;
  GL.attachShader = function (p, s) { names.set(p, names.get(s)); return attach.call(this, p, s); };
  const use = GL.useProgram;
  GL.useProgram = function (p) { current.set(this, p); return use.call(this, p); };
  for (const k of ['bufferData', 'bufferSubData', 'texImage2D', 'texSubImage2D', 'texStorage2D', 'generateMipmap', 'linkProgram', 'getProgramParameter', 'getProgramInfoLog', 'drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'readPixels']) {
    const f = GL[k], draw = k.startsWith('draw'), data = /^(buffer|texImage|texSub)/.test(k);
    GL[k] = function (...a) {
      const size = data ? sizeOf(k, a) : 0, p = draw ? current.get(this) : k === 'linkProgram' ? a[0] : null;
      let first = false;
      if (draw && p && !fresh.has(p)) { fresh.add(p); first = true; }
      const big = RUN === 3 && (size > MB / 2 || k === 'generateMipmap' || k === 'linkProgram' || first);
      if (big) sync.call(this);
      const t = now(), r = f.apply(this, a);
      if (big) { if (k === 'linkProgram') this.getProgramParameter(a[0], this.LINK_STATUS); sync.call(this); costs.push([first ? 'first draw' : k, now() - t, size, names.get(p) ?? '']); }
      calls.push([t, k, now() - t, size]);
      return r;
    };
  }

  // A browser may paint 2D canvases on the graphics thread too, as Firefox does on Android. Copies and reads count four
  // bytes for each pixel a call touches.

  for (const C of [CanvasRenderingContext2D, globalThis.OffscreenCanvasRenderingContext2D]) for (const k of C ? ['getImageData', 'putImageData', 'drawImage', 'fill', 'fillRect', 'clearRect', 'fillText', 'strokeText', 'measureText', 'stroke', 'strokeRect'] : []) {
    const f = C.prototype[k];
    C.prototype[k] = function (...a) {
      const t = now(), r = f.apply(this, a), area = k === 'getImageData' ? a[2] * a[3] : k !== 'drawImage' ? 0 : a.length > 5 ? a[7] * a[8] : a.length > 3 ? a[3] * a[4] : a[0].width * a[0].height;
      calls.push([t, `2d ${k}`, now() - t, Math.abs(area) * 4]);
      return r;
    };
  }

  // ---------- the report ----------

  const pct = (s, q) => s.length ? s[Math.min(s.length - 1, Math.floor(s.length * q))] : 0, mb = n => +(n / MB).toFixed(1), overlap = (list, a, b) => list.reduce((s, [t, d]) => s + Math.max(0, Math.min(b, t + d) - Math.max(a, t)), 0);
  function gapsOf(from, to) {
    const f = frames.filter(([, , t]) => t >= from && t < to), g = f.slice(1).map((e, i) => [f[i][2], e[2] - f[i][2], f[i][1], e[0] - f[i][0]]), s = g.map(x => x[1]).sort((a, b) => a - b), late = s.filter(x => x > 34);
    return { list: g, sum: { frames: f.length, seconds: +((to - from) / 1000).toFixed(1), fps: +(f.length / Math.max(.001, ((f.at(-1)?.[2] ?? from) - (f[0]?.[2] ?? from)) / 1000)).toFixed(1), p50: Math.round(pct(s, .5)), p95: Math.round(pct(s, .95)), worst: Math.round(s.at(-1) ?? 0), over34: late.length, over100: s.filter(x => x > 100).length, lost: Math.round(late.reduce((a, x) => a + x - 16.7, 0)), codeWorst: Math.round(Math.max(0, ...g.map(x => x[3]))), latest: Math.round(Math.max(0, ...f.map(e => e[2] - e[0]))), own: +pct(f.map(x => x[1]).sort((a, b) => a - b), .5).toFixed(1) } };
  }
  function report() {
    const marks = Object.fromEntries(performance.getEntriesByType('mark').filter(m => m.name.startsWith('na:')).map(m => [m.name.slice(3), Math.round(m.startTime)])), start = frames[0]?.[0] ?? 0, held = RUN === 1 ? start + ALONE : start;
    const phases = {}, at = k => marks[k] ?? Infinity, last = frames.at(-1)?.[2] ?? 0, cut = [['alone', start, held], ['loading', held, Math.min(at('front'), last)], ['reveal', at('front'), last]];
    for (const [n, a, b] of cut) if (b > a && Number.isFinite(b)) phases[n] = gapsOf(a, b).sum;
    const worst = gapsOf(start, Infinity).list.sort((a, b) => b[1] - a[1]).slice(0, 16).sort((a, b) => a[0] - b[0]).map(([t, g, own, code]) => {
      const by = {}, after = Object.entries(marks).filter(m => m[1] <= t).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'start';
      for (const [q, k, d, z] of calls) if (q > t - 50 && q < t + g) { const e = by[k] ??= [0, 0, 0]; e[0]++; e[1] += d; e[2] += z; }
      return { at: Math.round(t), after, gap: Math.round(g), code: Math.round(code), own: Math.round(own), page: Math.round(overlap(tasks, t, t + g)), cpu: Math.round(overlap(ticks, t, t + g)), did: Object.entries(by).sort((a, b) => b[1][2] - a[1][2] || b[1][1] - a[1][1]).slice(0, 4).map(([k, [n, d, z]]) => `${k} ×${n} ${Math.round(d)} ms${z > MB / 10 ? ` ${mb(z)} MB` : ''}`) };
    });
    const total = {}, cost = {};
    for (const [, k, d, z] of calls) { const e = total[k] ??= [0, 0, 0]; e[0]++; e[1] += d; e[2] += z; }
    for (const [k, d] of costs) { const e = cost[k] ??= [0, 0, 0]; e[0]++; e[1] += d; e[2] = Math.max(e[2], d); }
    return { run: RUN, workers, marks, phases, worst, total: Object.fromEntries(Object.entries(total).map(([k, [n, d, z]]) => [k, [n, Math.round(d), mb(z)]])), ...RUN === 3 && { cost: Object.fromEntries(Object.entries(cost).map(([k, v]) => [k, v.map(Math.round)])), dearest: costs.sort((a, b) => b[1] - a[1]).slice(0, 30).map(([k, d, z, n]) => `${k} ${Math.round(d)} ms${z ? ` ${mb(z)} MB` : ''}${n ? ` ${n}` : ''}`) } };
  }
  function device() {
    const gl = document.createElement('canvas').getContext('webgl2'), x = gl?.getExtension('WEBGL_debug_renderer_info');
    return { ua: navigator.userAgent, gpu: gl && gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER), compilesAside: !!gl?.getExtension('KHR_parallel_shader_compile'), maxTexture: gl?.getParameter(gl.MAX_TEXTURE_SIZE), cores: navigator.hardwareConcurrency, memory: navigator.deviceMemory ?? null, window: [innerWidth, innerHeight], dpr: devicePixelRatio, quality: document.getElementById('fps')?.textContent ?? '' };
  }
  const text = all => [`${all.device.ua}\n${all.device.gpu} · compiles aside ${all.device.compilesAside} · ${all.device.quality}`, ...all.runs.map(r => `\nRUN ${r.run}${r.finished ? '' : ' (stopped before the end)'}\n${Object.entries(r.phases).map(([k, p]) => `${k}: ${p.fps} pictures a second, longest wait ${p.worst} ms, over 34 ms ${p.over34}, over 100 ms ${p.over100}`).join('\n')}\n${[...r.worst].sort((a, b) => b.gap - a.gap).slice(0, 6).map(w => `wait ${w.gap} ms at ${w.at} after ${w.after}: page busy ${w.page}, no processor ${w.cpu} | ${w.did.join(', ') || 'no graphics calls'}`).join('\n')}${r.cost ? `\n${Object.entries(r.cost).map(([k, [n, d, m]]) => `${k} ×${n}: ${d} ms, longest ${m}`).join('\n')}` : ''}`)].join('\n');

  async function send(all, say) {
    const d = new Date(), pad = n => String(n).padStart(2, '0'), id = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
    const entry = { id, status: 'open', created: d.toISOString(), text: 'Loading probe report', json: [all], context: { page: 'index.html', view: '0,0,0,0,0,0', layer: 'all', hour: null, card: null, path: null, graphics: { level: all.device.quality }, tuning: {}, window: all.device.window }, replay: location.href, resolved: null };
    const url = location.pathname.includes('/spikes/') ? '/api/feedback' : new URL('../api/feedback', location.href).pathname;
    try { const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ entry, pictures: [] }) }); say(r.ok ? 'Sent. You can close this page.' : `Not sent (${r.status}). Copy the report instead.`); } catch (e) { say(`Not sent (${e.message}). Copy the report instead.`); }
  }
  function show(all) {
    const box = Object.assign(document.createElement('div'), { id: 'loadProbe' }), pre = Object.assign(document.createElement('pre'), { textContent: text(all) }), say = Object.assign(document.createElement('p'), { textContent: 'The test is done.' }), button = (t, f) => Object.assign(document.createElement('button'), { textContent: t, onclick: f });
    box.style.cssText = 'position:fixed;inset:0;z-index:9999;overflow:auto;padding:20px 16px;background:#05080e;color:#cfe;font:14px/1.5 system-ui';
    pre.style.cssText = 'white-space:pre-wrap;font:12px/1.5 ui-monospace,monospace';
    const send1 = button('Send the report', () => { say.textContent = 'Sending…'; send(all, m => { say.textContent = m; }); }), copy = button('Copy the report', () => navigator.clipboard.writeText(JSON.stringify(all)).then(() => { say.textContent = 'Copied.'; }, () => { pre.textContent = JSON.stringify(all); say.textContent = 'Select the text below and copy it.'; }));
    for (const b of [send1, copy]) b.style.cssText = 'margin:0 10px 10px 0;padding:12px 18px;font:inherit;color:#021;background:#5cf;border:0;border-radius:8px';
    box.append(say, send1, copy, pre);
    document.body.append(box);
  }

  const note = Object.assign(document.createElement('div'), { textContent: `Loading test, part ${RUN} of 3. Leave the page open.` });
  note.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:9998;padding:12px;text-align:center;background:#05080e;color:#cfe;font:14px system-ui';
  addEventListener('DOMContentLoaded', () => document.body.append(note));
  const poll = setInterval(() => {
    const done = performance.getEntriesByName('na:built').length && !document.getElementById('rise') && frames.length;
    if (!done && now() < LIMIT) return;
    clearInterval(poll);
    let runs = [];
    try { runs = RUN > 1 ? JSON.parse(sessionStorage.getItem(KEY)) ?? [] : []; } catch {}
    runs.push({ ...report(), finished: !!done });
    try { sessionStorage.setItem(KEY, JSON.stringify(runs)); } catch {}
    if (RUN < 3) { Q.set('run', RUN + 1); location.replace(`?${Q}`); return; }
    note.remove();
    show(globalThis.LOADREPORT = { device: device(), runs });
  }, 500);
})();
