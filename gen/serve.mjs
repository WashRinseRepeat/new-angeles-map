// Local dev server for the map: serves the repo root without caching and takes GM edit-mode writes.
// It binds 127.0.0.1 only and writes two targets:
//   POST /api/places    → spikes/map/places.json
//   POST /api/requests  → spikes/map/requests/<id>.json and <id>.png
// GET /api/requests lists the request files. /api/feedback keeps the review notes in spikes/map/feedback/
// (feedback-store.mjs).
// GET /api/heinlein reads the Moon's plan.json and POST writes it, for the planner (tools/heinlein). HEINLEIN_PLAN names
// another file for tests. POST /api/heinlein/aerial draws the planner's pictures again (heinlein-data.mjs), GET reports it.
// POST /api/check { key, label } runs the quick checks for a moved landmark; GET /api/check reports the run.
// Run from anywhere: node spikes/map/gen/serve.mjs [port]   (default 8766)

import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PACK, validPlaces } from './places-shape.mjs';
import { feedbackApi } from './feedback-store.mjs';

const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const MAP = join(ROOT, 'spikes', 'map');
const PLACES = join(MAP, 'places.json');
const REQS = join(MAP, 'requests');
const FEED = join(MAP, 'feedback');
const PORT = +(process.argv[2] ?? 8766);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary',
  '.wasm': 'application/wasm', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.md': 'text/plain; charset=utf-8', '.txt': 'text/plain; charset=utf-8' };

const REQ_ID = /^\d{4}-\d{2}-\d{2}-[a-z0-9-]{1,60}$/;
const GEN = join(MAP, 'gen'), PACK_DIR = join(MAP, 'settings', PACK);

// ---------- landmark check ----------
// One run at a time. Each stage spawns node on a check script with fixed arguments, so no shell reads them.
// The network checks are the ones a landmark can break: seats, pylons, hoods, stations and tall boxes.
// The tour stage plays only the episodes whose camera cues name the landmark.

const NETWORK = 'places.json,landmarks,pillars,tunnel: no street,buildings: no tall,stations: kits,stations: towers';
const QUIET = /^towers: (moved|lost|gone|new) /;
let RUN = null;

// A key is known when a kit file of the pack defines it as a property.

const knownKey = key => /^[A-Za-z0-9_]{1,60}$/.test(key) && readdirSync(join(PACK_DIR, 'kits')).filter(f => f.endsWith('.js'))
  .some(f => new RegExp(`(?<![\\w$])['"]?${key}['"]?\\s*:`).test(readFileSync(join(PACK_DIR, 'kits', f), 'utf8')));

// Episode ids and cue files come from the pack's setting.js; a cue names its place in quotes.

function episodesNaming(label) {
  const src = readFileSync(join(PACK_DIR, 'setting.js'), 'utf8'), out = [];
  for (const [obj, id] of src.matchAll(/\{ id: '([\w-]+)'[^}\n]*\}/g)) {
    const path = /path: '([\w/-]+)'/.exec(obj)?.[1];
    const file = join(ROOT, 'static', 'podcasts', `${path ?? `tour/${id}`}-en.cues.json`);
    if (!existsSync(file)) continue;
    const cues = JSON.parse(readFileSync(file, 'utf8'));
    if ([...cues.cams ?? [], ...cues.fx ?? []].some(c => c.cue?.match(/"([^"]+)"/)?.[1] === label)) out.push(id);
  }
  return out;
}

function stage(name, args) {
  return new Promise(done => {
    RUN.lines.push(`== ${name}`);
    const child = spawn(process.execPath, args, { cwd: GEN, stdio: ['ignore', 'pipe', 'pipe'] });
    const timer = setTimeout(() => { RUN.lines.push(`FAIL ${name}: over 10 minutes, stopped`); child.kill(); }, 600000);
    let rest = '';
    const take = chunk => {
      const parts = (rest + chunk).split('\n');
      rest = parts.pop();
      for (const l of parts) if (l.trim() && !QUIET.test(l)) RUN.lines.push(l);
    };
    child.stdout.on('data', take);
    child.stderr.on('data', take);
    child.on('close', code => {
      clearTimeout(timer);
      if (rest.trim()) RUN.lines.push(rest);
      if (code) { RUN.failed.push(name); RUN.lines.push(`FAIL ${name}: exit ${code}`); }
      done();
    });
  });
}

async function runCheck(key, label) {
  const ids = episodesNaming(label);
  RUN = { key, label, running: true, lines: [], failed: [], started: Date.now(), ended: null };
  await stage('protect', ['protect.mjs']);
  await stage('network', ['network-check.mjs', `--only=${NETWORK}`]);
  if (ids.length) await stage(`tour ${ids.join(', ')}`, ['tour-check.mjs', `--only=${ids.join(',')}`]);
  else RUN.lines.push('== tour', 'no episode names this landmark');
  RUN.running = false;
  RUN.ended = Date.now();
  RUN.lines.push(RUN.failed.length ? `DONE: failed in ${RUN.failed.join(', ')}` : 'DONE: all passed');
}

// ---------- the planner's pictures ----------
// One run at a time. The script stops itself after 6 minutes and reads HEINLEIN_PLAN too.

const MOON_PLAN = join(MAP, 'settings', 'new-angeles', 'beanstalk', 'moon', 'plan.json'), HEINLEIN = process.env.HEINLEIN_PLAN || MOON_PLAN;
let AERIAL = null;
function drawAerial() {
  const run = AERIAL = { running: true, failed: false, lines: [], started: Date.now(), ended: null };
  const child = spawn(process.execPath, ['heinlein-data.mjs'], { cwd: GEN, stdio: ['ignore', 'pipe', 'pipe'] });
  const take = c => { run.lines.push(...String(c).split('\n').filter(l => l.trim())); run.lines = run.lines.slice(-40); };
  const end = failed => { if (run.running) Object.assign(run, { running: false, failed, ended: Date.now() }); };
  child.stdout.on('data', take);
  child.stderr.on('data', take);
  child.on('error', e => { take(e.message); end(true); });
  child.on('close', code => end(code !== 0));
}

const send = (res, code, body, type = 'application/json') => {
  res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
};

// Body up to 60 MB: a feedback entry carries a few pictures.

const readBody = req => new Promise((ok, fail) => {
  const parts = []; let n = 0;
  req.on('data', c => { n += c.length; if (n > 60e6) { fail(new Error('too large')); req.destroy(); } else parts.push(c); });
  req.on('end', () => ok(Buffer.concat(parts).toString('utf8')));
  req.on('error', fail);
});

// Cross-site pages cannot write: a JSON content type forces a CORS preflight this server never answers,
// and the Origin must be this server.

const sameOrigin = req => {
  const o = req.headers.origin;
  return !o || /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(o);
};

// Review notes go to spikes/map/feedback/ (feedback-store.mjs).

const feedback = feedbackApi(FEED, o => !o || /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(o));

async function api(req, res, path) {
  if (path === '/api/feedback' || path.startsWith('/api/feedback/')) return feedback(req, res, path);
  if (path === '/api/requests' && req.method === 'GET') {
    const rows = existsSync(REQS) ? readdirSync(REQS).filter(f => f.endsWith('.json')).sort()
      .map(f => { try { return JSON.parse(readFileSync(join(REQS, f), 'utf8')); } catch { return null; } }).filter(Boolean) : [];
    return send(res, 200, rows);
  }
  if (path === '/api/check' && req.method === 'GET') return send(res, 200, RUN ?? { running: false, lines: [] });
  if (path === '/api/heinlein' && req.method === 'GET') return send(res, 200, readFileSync(HEINLEIN));
  if (path === '/api/heinlein/aerial' && req.method === 'GET') return send(res, 200, AERIAL ?? { running: false, failed: false, lines: [] });
  if (req.method !== 'POST') return send(res, 405, { error: 'method' });
  if (!sameOrigin(req) || !String(req.headers['content-type']).startsWith('application/json')) return send(res, 403, { error: 'origin' });
  let body;
  try { body = JSON.parse(await readBody(req)); } catch { return send(res, 400, { error: 'json' }); }

  if (path === '/api/places') {
    if (!validPlaces(body)) return send(res, 400, { error: 'places shape' });
    
    // One line per place keeps git diffs readable.

    writeFileSync(PLACES, `{\n${Object.entries(body).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n')}\n}\n`);
    return send(res, 200, { ok: true, file: 'spikes/map/places.json' });
  }

  if (path === '/api/heinlein') {

    // The planner's rules run in a fresh process on each save (heinlein-check.mjs), so a long-running server
    // never checks against rules or ride code older than the files on disk.

    let out;
    try {
      out = await new Promise((ok, fail) => {
        const p = spawn(process.execPath, [join(MAP, 'gen', 'heinlein-check.mjs')], { stdio: ['pipe', 'pipe', 'inherit'] });
        let s = '';
        p.stdout.on('data', d => { s += d; });
        p.on('error', fail);
        p.on('close', code => { try { code ? fail(new Error(`check exited ${code}`)) : ok(JSON.parse(s)); } catch (e) { fail(e); } });
        p.stdin.end(JSON.stringify({ body, file: HEINLEIN }));
      });
    } catch (e) { return send(res, 500, { error: `The plan check failed: ${e.message}` }); }
    if (out.error) return send(res, 400, { error: out.error });
    writeFileSync(HEINLEIN, out.text);
    return send(res, 200, { ok: true });
  }
  if (path === '/api/heinlein/aerial') {
    if (AERIAL?.running) return send(res, 409, { error: 'The pictures are being drawn already.' });
    drawAerial();
    return send(res, 200, { ok: true });
  }

  if (path === '/api/requests') {
    const { request: r, png } = body ?? {};
    if (!r || typeof r !== 'object' || !REQ_ID.test(r.id ?? '') || typeof r.text !== 'string') return send(res, 400, { error: 'request shape' });

    // A new id never overwrites another request; an existing id updates its own file.

    let id = r.id;
    if (!r.update) for (let k = 2; existsSync(join(REQS, `${id}.json`)); k++) id = `${r.id}-${k}`;
    delete r.update;
    r.id = id;
    if (typeof png === 'string' && png.startsWith('data:image/png;base64,')) {
      writeFileSync(join(REQS, `${id}.png`), Buffer.from(png.slice(22), 'base64'));
      r.screenshot = `${id}.png`;
    }
    writeFileSync(join(REQS, `${id}.json`), JSON.stringify(r, null, 2) + '\n');
    return send(res, 200, { ok: true, id, file: `spikes/map/requests/${id}.json` });
  }
  if (path === '/api/check') {
    const { key, label } = body ?? {};
    if (RUN?.running) return send(res, 409, { error: `a check for ${RUN.key} is running` });
    if (typeof key !== 'string' || !knownKey(key)) return send(res, 400, { error: 'unknown landmark' });
    if (typeof label !== 'string' || label.length > 120) return send(res, 400, { error: 'label' });
    runCheck(key, label).catch(e => { RUN.running = false; RUN.lines.push(`FAIL check: ${e.message}`); });
    return send(res, 200, { ok: true });
  }
  send(res, 404, { error: 'no such api' });
}

createServer(async (req, res) => {
  try {

    // A foreign Host header means DNS rebinding: refuse it, because the repo root holds .env.

    if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host ?? '')) return send(res, 403, 'host', 'text/plain');
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (path.startsWith('/api/')) return await api(req, res, path);
    if (path === '/favicon.ico') { res.writeHead(204); return res.end(); }
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'method', 'text/plain');

    // Static files stay inside the repo root.

    let file = normalize(join(ROOT, path));
    if (file !== ROOT.slice(0, -1) && !file.startsWith(ROOT)) return send(res, 403, 'forbidden', 'text/plain');

    // With HEINLEIN_PLAN set, the map page loads the same plan as the planner.

    if (file === MOON_PLAN) file = HEINLEIN;
    if (existsSync(file) && statSync(file).isDirectory()) {
      if (!path.endsWith('/')) { res.writeHead(301, { Location: path + '/' + new URL(req.url, 'http://x').search }); return res.end(); }
      file = join(file, 'index.html');
    }
    if (!existsSync(file)) return send(res, 404, 'not found', 'text/plain');
    const type = MIME[extname(file).toLowerCase()] ?? 'application/octet-stream', data = readFileSync(file);

    // Byte ranges let a browser seek in audio, which Chrome needs to jump within a tour.

    const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '');
    if (range && (range[1] || range[2])) {
      const end = range[1] ? Math.min(range[2] ? +range[2] : data.length - 1, data.length - 1) : data.length - 1;
      const start = range[1] ? +range[1] : Math.max(0, data.length - +range[2]);
      if (start > end) { res.writeHead(416, { 'Content-Range': `bytes */${data.length}` }); return res.end(); }
      res.writeHead(206, { 'Content-Type': type, 'Cache-Control': 'no-store', 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${start}-${end}/${data.length}`, 'Content-Length': end - start + 1 });
      return res.end(req.method === 'HEAD' ? undefined : data.subarray(start, end + 1));
    }
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store', 'Accept-Ranges': 'bytes', 'Content-Length': data.length });
    res.end(req.method === 'HEAD' ? undefined : data);
  } catch (e) {
    send(res, 500, { error: String(e.message) });
  }
}).listen(PORT, '127.0.0.1', () => console.log(`map dev server on http://127.0.0.1:${PORT}/spikes/map/  (edit mode: ?edit=1)`));
