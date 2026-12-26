// Reads the map's review notes for a Claude session and marks them done. Notes come from two places:
//   live   the live site's notes service on the VPS (vps_infrastructure map-feedback), mirrored over `ssh ionosNic`
//          into spikes/map/feedback/live/
//   dev    the dev server (serve.mjs), which writes spikes/map/feedback/ in the checkout it runs from
//
//   node spikes/map/gen/feedback.mjs                  open notes from both, with context, pictures and replay links
//   node spikes/map/gen/feedback.mjs --all            done notes too
//   node spikes/map/gen/feedback.mjs done <id> "<note>" [file ...]   marks one done with a one-line note
//   node spikes/map/gen/feedback.mjs open <id>        opens one again
//   --no-live    skips the VPS     --dir=<folder>   another dev folder     --port=<n>   dev server port for links (8769)
//
// A worktree without notes of its own reads the main checkout's folder.

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2), flag = k => args.find(a => a === `--${k}` || a.startsWith(`--${k}=`));
const value = (k, d) => flag(k)?.split('=')[1] ?? d, rest = args.filter(a => !a.startsWith('--'));
const HOST = 'ionosNic', REMOTE = 'services/map-feedback/data/', PORT = value('port', '8769');
const ID = /^\d{4}-\d{2}-\d{2}-\d{6}(-\d{1,3})?\.json$/;
const own = fileURLToPath(new URL('../feedback/', import.meta.url));
const hasNotes = d => existsSync(d) && readdirSync(d).some(f => ID.test(f));

function main() {
  try {
    const common = execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd: dirname(own), encoding: 'utf8' }).trim();
    return join(dirname(common), 'spikes', 'map', 'feedback');
  } catch { return own; }
}
const DEV = value('dir') ?? (hasNotes(own) ? own : hasNotes(main()) ? main() : own);
const LIVE = join(main(), 'live');

// The mirror copies the notes and pictures; .trash/ stays on the box.

function sync() {
  if (flag('no-live')) return false;
  mkdirSync(LIVE, { recursive: true });
  try {
    execFileSync('rsync', ['-az', '--delete', '--exclude', '.trash/', '--exclude', 'README.md', '-e', 'ssh -o ConnectTimeout=10',
      `${HOST}:${REMOTE}`, `${LIVE}/`], { stdio: ['ignore', 'ignore', 'pipe'], timeout: 120000 });
    return true;
  } catch (e) {
    console.error(`live notes not reached (${String(e.stderr ?? e.message).trim().split('\n')[0]}); showing the last mirror`);
    return false;
  }
}

const read = (dir, f) => ({ ...JSON.parse(readFileSync(join(dir, f), 'utf8')), _dir: dir });
const notes = dir => existsSync(dir) ? readdirSync(dir).filter(f => ID.test(f)).map(f => read(dir, f)) : [];
const fmt = s => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;
const pad = n => String(n).padStart(2, '0');
const hhmm = h => `${pad(Math.floor(h) % 24)}:${pad(Math.floor(h % 1 * 60))}`;
const local = e => { const u = new URL(e.replay); return `http://localhost:${PORT}/spikes/map/${e.context.page === 'index.html' ? '' : e.context.page}${u.search}`; };

const [cmd, id, note, ...files] = rest;
if (cmd === 'done' || cmd === 'open') {
  sync();
  const dir = id && [DEV, LIVE].find(d => existsSync(join(d, `${id}.json`)));
  if (!dir) { console.error(`no note ${id} in ${DEV} or ${LIVE}`); process.exit(1); }
  if (cmd === 'done' && !note) { console.error('give a one-line note: done <id> "<note>" [file ...]'); process.exit(2); }
  const path = join(dir, `${id}.json`), e = JSON.parse(readFileSync(path, 'utf8'));
  e.status = cmd;
  e.resolved = cmd === 'done' ? { date: new Date().toISOString().slice(0, 10), note, files } : null;
  writeFileSync(path, JSON.stringify(e, null, 2) + '\n');
  if (dir === LIVE) execFileSync('rsync', ['-az', '-e', 'ssh -o ConnectTimeout=10', path, `${HOST}:${REMOTE}`], { timeout: 60000 });
  console.log(`${id}: ${cmd}${dir === LIVE ? ' (live)' : ''}`);
  process.exit(0);
}

sync();
const all = [...notes(LIVE), ...notes(DEV)].sort((a, b) => a.id.localeCompare(b.id));
const list = flag('all') ? all : all.filter(e => e.status === 'open');
console.log(`${list.length} ${flag('all') ? '' : 'open '}of ${all.length} notes · live mirror ${LIVE} · dev ${DEV}\n`);
for (const e of list) {
  const c = e.context, live = e._dir === LIVE;
  console.log(`## ${e.id}  [${e.status}]  ${live ? 'live' : 'dev'}  ${e.created}`);
  if (e.text) console.log(e.text.split('\n').map(l => `> ${l}`).join('\n'));
  for (const j of e.json ?? []) {
    const t = JSON.stringify(j);
    console.log(`pasted values: ${t.length > 1200 ? `${t.slice(0, 600)}… (${Math.round(t.length / 1024)} KB, the whole entry is ${join(e._dir, e.id + '.json')})` : t}`);
  }
  if (c.path) console.log(`path: ${c.path.kind} "${c.path.name}" at ${c.path.at} s (${fmt(c.path.at)} of ${fmt(c.path.len)})${c.path.where ? ` · ${c.path.where}` : ''}`);
  console.log(`page: ${c.page} · layer ${c.layer}${c.hour != null ? ` · ${hhmm(c.hour)}` : ''}${c.card ? ` · card "${c.card.title}"` : ''}`);
  console.log(`view: ${c.view}`);
  if (c.graphics) console.log(`graphics: ${Object.entries(c.graphics).map(([k, v]) => `${k}=${v}`).join(' ')}${c.window ? ` · window ${c.window.join('x')}` : ''}`);
  if (Object.keys(c.tuning ?? {}).length) console.log(`tuning (changed from defaults): ${JSON.stringify(c.tuning)}`);
  for (const p of e.pictures ?? []) console.log(`picture: ${join(e._dir, p)}`);
  if (e.replay) console.log(`replay: ${e.replay}`);
  if (live && e.replay) console.log(`replay on the dev server: ${local(e)}`);
  if (e.resolved) console.log(`resolved ${e.resolved.date}: ${e.resolved.note}`);
  console.log('');
}
