// Reads the review-mode feedback (spikes/map/feedback/, written by gen/serve.mjs from engine/review.js) for a
// Claude session, and marks entries done.
//
//   node spikes/map/gen/feedback.mjs                  open entries, with context, pictures and replay links
//   node spikes/map/gen/feedback.mjs --all            every entry, done ones too
//   node spikes/map/gen/feedback.mjs done <id> "<note>" [file ...]   marks one done, with a one-line note
//   node spikes/map/gen/feedback.mjs open <id>        opens one again
//   --dir=<folder>                                    another feedback folder
//
// The dev server writes into the checkout it runs from, usually the main one. A worktree without entries of its
// own reads the main checkout's folder.

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2), flag = k => args.find(a => a.startsWith(`--${k}`)), rest = args.filter(a => !a.startsWith('--'));
const ID = /^\d{4}-\d{2}-\d{2}-\d{6}(-\d{1,3})?\.json$/;
const own = fileURLToPath(new URL('../feedback/', import.meta.url));
const hasEntries = d => existsSync(d) && readdirSync(d).some(f => ID.test(f));

function folder() {
  const d = flag('dir')?.split('=')[1];
  if (d) return d;
  if (hasEntries(own)) return own;
  try {
    const common = execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd: own.replace(/feedback\/$/, ''), encoding: 'utf8' }).trim();
    const main = join(dirname(common), 'spikes', 'map', 'feedback');
    if (hasEntries(main)) return main;
  } catch {}
  return own;
}

const DIR = folder(), file = id => join(DIR, `${id}.json`);
const read = id => JSON.parse(readFileSync(file(id), 'utf8'));
const write = e => writeFileSync(file(e.id), JSON.stringify(e, null, 2) + '\n');
const fmt = s => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;
const pad = n => String(n).padStart(2, '0');
const hhmm = h => `${pad(Math.floor(h) % 24)}:${pad(Math.floor(h % 1 * 60))}`;

const [cmd, id, note, ...files] = rest;
if (cmd === 'done' || cmd === 'open') {
  if (!id || !existsSync(file(id))) { console.error(`no entry ${id} in ${DIR}`); process.exit(1); }
  if (cmd === 'done' && !note) { console.error('give a one-line note: done <id> "<note>" [file ...]'); process.exit(2); }
  const e = read(id);
  e.status = cmd;
  e.resolved = cmd === 'done' ? { date: new Date().toISOString().slice(0, 10), note, files } : null;
  write(e);
  console.log(`${id}: ${cmd}`);
  process.exit(0);
}

if (!existsSync(DIR)) { console.log(`no feedback yet in ${DIR}`); process.exit(0); }
const all = readdirSync(DIR).filter(f => ID.test(f)).sort().map(f => JSON.parse(readFileSync(join(DIR, f), 'utf8')));
const list = flag('all') ? all : all.filter(e => e.status === 'open');
console.log(`${list.length} ${flag('all') ? '' : 'open '}of ${all.length} entries in ${DIR}\n`);
for (const e of list) {
  const c = e.context;
  console.log(`## ${e.id}  [${e.status}]  ${e.created}`);
  if (e.text) console.log(e.text.split('\n').map(l => `> ${l}`).join('\n'));
  for (const j of e.json ?? []) console.log(`pasted values: ${JSON.stringify(j)}`);
  if (c.path) console.log(`path: ${c.path.kind} "${c.path.name}" at ${c.path.at} s (${fmt(c.path.at)} of ${fmt(c.path.len)})${c.path.where ? ` · ${c.path.where}` : ''}`);
  console.log(`page: ${c.page} · layer ${c.layer}${c.hour != null ? ` · ${hhmm(c.hour)}` : ''}${c.card ? ` · card "${c.card.title}"` : ''}`);
  console.log(`view: ${c.view}`);
  console.log(`graphics: ${Object.entries(c.graphics).map(([k, v]) => `${k}=${v}`).join(' ')} · window ${c.window.join('x')}`);
  if (Object.keys(c.tuning ?? {}).length) console.log(`tuning (changed from defaults): ${JSON.stringify(c.tuning)}`);
  for (const p of e.pictures ?? []) console.log(`picture: ${join(DIR, p)}`);
  console.log(`replay: ${e.replay}`);
  if (e.resolved) console.log(`resolved ${e.resolved.date}: ${e.resolved.note}`);
  console.log('');
}
