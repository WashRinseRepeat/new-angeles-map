// The review notes' HTTP API, shared by the dev server (serve.mjs) and the live service (feedback-server.mjs).
// One JSON per entry, named by the second it was made, with its pictures next to it as <id>-<n>.png or .jpg.
//
//   GET  /api/feedback                  every entry
//   GET  /api/feedback/files/<name>     one picture
//   POST /api/feedback                  { entry, pictures: [data URL] } saves a new entry
//   POST /api/feedback/status           { id, status: 'open' | 'done' }
//   POST /api/feedback/delete           { id } moves the entry and its pictures to .trash/
//
// POSTs need a JSON content type, which forces a CORS preflight that nothing answers, and an allowed Origin.

import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ID = /^\d{4}-\d{2}-\d{2}-\d{6}(-\d{1,3})?$/, FILE = /^(\d{4}-\d{2}-\d{2}-\d{6}(-\d{1,3})?)-\d{1,2}\.(png|jpg)$/;
const TYPES = { png: 'image/png', jpg: 'image/jpeg' };

const send = (res, code, body, type = 'application/json') => {
  res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(Buffer.isBuffer(body) ? body : JSON.stringify(body));
};

// Body up to 60 MB: an entry carries a few pictures.

const readBody = req => new Promise((ok, fail) => {
  const parts = []; let n = 0;
  req.on('data', c => { n += c.length; if (n > 60e6) { fail(new Error('too large')); req.destroy(); } else parts.push(c); });
  req.on('end', () => ok(Buffer.concat(parts).toString('utf8')));
  req.on('error', fail);
});

export function feedbackApi(dir, allowOrigin) {
  const file = id => join(dir, `${id}.json`);
  const write = e => writeFileSync(file(e.id), JSON.stringify(e, null, 2) + '\n');
  const list = () => existsSync(dir) ? readdirSync(dir).filter(f => f.endsWith('.json') && ID.test(f.slice(0, -5))).sort()
    .map(f => { try { return JSON.parse(readFileSync(join(dir, f), 'utf8')); } catch { return null; } }).filter(Boolean) : [];

  return async (req, res, path) => {
    if (req.method === 'GET') {
      if (path === '/api/feedback') return send(res, 200, list());
      const m = FILE.exec(path.slice('/api/feedback/files/'.length));
      if (path.startsWith('/api/feedback/files/') && m && existsSync(join(dir, m[0]))) return send(res, 200, readFileSync(join(dir, m[0])), TYPES[m[3]]);
      return send(res, 404, { error: 'not found' });
    }
    if (req.method !== 'POST') return send(res, 405, { error: 'method' });
    if (!allowOrigin(req.headers.origin) || !String(req.headers['content-type']).startsWith('application/json')) return send(res, 403, { error: 'origin' });
    let body;
    try { body = JSON.parse(await readBody(req)); } catch { return send(res, 400, { error: 'json' }); }
    mkdirSync(dir, { recursive: true });

    if (path === '/api/feedback') {
      const { entry: e, pictures = [] } = body ?? {};
      if (!e || typeof e !== 'object' || !ID.test(e.id ?? '') || typeof e.text !== 'string' || !Array.isArray(pictures)) return send(res, 400, { error: 'entry shape' });
      const base = e.id;
      for (let k = 2; existsSync(file(e.id)); k++) e.id = `${base}-${k}`;
      e.pictures = pictures.map((p, i) => {
        const m = typeof p === 'string' && /^data:image\/(png|jpeg);base64,/.exec(p);
        if (!m) return null;
        const name = `${e.id}-${i + 1}.${m[1] === 'jpeg' ? 'jpg' : 'png'}`;
        writeFileSync(join(dir, name), Buffer.from(p.slice(m[0].length), 'base64'));
        return name;
      }).filter(Boolean);
      write(e);
      return send(res, 200, { ok: true, entry: e, file: `feedback/${e.id}.json` });
    }
    const id = body?.id;
    if (!ID.test(id ?? '') || !existsSync(file(id))) return send(res, 404, { error: 'no such entry' });
    const e = JSON.parse(readFileSync(file(id), 'utf8'));
    if (path === '/api/feedback/status' && ['open', 'done'].includes(body.status)) {
      e.status = body.status;
      if (e.status === 'open') e.resolved = null;
      write(e);
      return send(res, 200, { ok: true, entry: e });
    }

    // Delete keeps the files in .trash/, so a slip can be undone by moving them back.

    if (path === '/api/feedback/delete') {
      const trash = join(dir, '.trash');
      mkdirSync(trash, { recursive: true });
      for (const f of [`${id}.json`, ...e.pictures ?? []]) if (existsSync(join(dir, f))) renameSync(join(dir, f), join(trash, f));
      return send(res, 200, { ok: true });
    }
    send(res, 400, { error: 'feedback request' });
  };
}
