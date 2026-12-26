// Builds app/data/story.json (the 3D story in „Артефакти → Чертежи“) from tools/story-data.mjs.
// Checks: every verse exists, every Hebrew word really stands in the verses given for it,
// every verse cited inside a text can be opened, every drawing of realia.json is used exactly once,
// and the drawings come in the same order as the story. Stops on any problem.
import { readFile, writeFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { ERAS, STEPS } from './story-data.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const APP = join(ROOT, 'app');
const load = async p => JSON.parse(await readFile(join(APP, 'data', p), 'utf8'));
const { books } = await load('veren/index.json');
const bookIx = new Map(books.map((b, i) => [b.code, i]));
const { bookFromAbbr } = await import(pathToFileURL(join(APP, 'js/refs.js')).href);
const realia = await load('realia.json');
const problems = [];

const il = new Map();
async function keysOf(b, c, v) {
  const p = `il/${b}/${c}.json`;
  if (!il.has(p)) il.set(p, await load(p));
  const out = new Set();
  for (const w of il.get(p).v[v]?.w || []) for (const m of (w[3] || '').matchAll(/[HG]\d{4}[A-Z]?/g)) out.add(m[0]);
  return out;
}
/** "Exo.25.10-22" → { b, c, v0, v1 } */
function parse(spec, who) {
  const m = /^([1-3]?[A-Za-z]{2,3})\.(\d+)\.(\d+)(?:-(\d+))?$/.exec(spec);
  const bi = m && bookIx.get(m[1]);
  if (!m || bi == null) { problems.push(`${who}: bad verse ${spec}`); return null; }
  const c = +m[2], v0 = +m[3], v1 = +(m[4] || m[3]);
  if (!(books[bi].verses[c - 1] >= v1) || v1 < v0) { problems.push(`${who}: no such verse ${spec}`); return null; }
  return { b: m[1], bi, c, v0, v1 };
}
const lexCache = new Map();
async function lexOf(k) {
  const f = `lex/${k[0]}${Math.floor(+k.slice(1, 5) / 100)}.json`;
  if (!lexCache.has(f)) lexCache.set(f, await load(f).catch(() => ({})));
  return lexCache.get(f)[k];
}
async function thing(x, who) {
  const rs = x.refs.map(r => parse(r, who)).filter(Boolean);
  const found = new Map();                                             // exact key → times in the verses
  for (const r of rs) for (let v = r.v0; v <= r.v1; v++) for (const k of await keysOf(r.b, r.c, v)) if (k.replace(/[A-Z]$/, '') === x.key.replace(/[A-Z]$/, '')) found.set(k, (found.get(k) || 0) + 1);
  if (!found.size) problems.push(`${who}: ${x.key} does not stand in ${x.refs.join(', ')}`);
  const key = [...found].sort((a, b) => b[1] - a[1])[0]?.[0] || x.key;
  const lx = await lexOf(key);
  if (!lx) problems.push(`${who}: ${key} is not in the lexicon`);
  for (const t of [x.text, x.place, x.sure].filter(Boolean)) {
    for (const m of t.matchAll(/((?:[1-4] )?[А-Я][а-я]*\.?) (\d+):(\d+)(?:[–-](\d+))?/g)) {
      const code = bookFromAbbr(m[1]), bi = bookIx.get(code);
      if (bi == null || !(books[bi].verses[+m[2] - 1] >= +(m[4] || m[3]))) problems.push(`${who}: cannot open „${m[0]}“`);
    }
  }
  const out = { id: x.id, bg: x.bg, key, l: lx?.l || '', x: lx?.x || '', text: x.text, refs: rs.map(r => [(r.bi << 16) | (r.c << 8) | r.v0, r.v1]) };
  for (const f of ['place', 'sure', 'dims', 'obj', 'era']) if (x[f]) out[f] = x[f];
  return out;
}

const ids = new Set(), steps = [];
for (const s of STEPS) {
  if (!ERAS[s.era]) problems.push(`${s.id}: unknown era ${s.era}`);
  const out = await thing(s, s.id);
  if (s.parts) { out.parts = []; for (const p of s.parts) out.parts.push(await thing(p, `${s.id}/${p.id}`)); }
  for (const id of [s.id, ...(s.parts || []).map(p => p.id)]) { if (ids.has(id)) problems.push(`id used twice: ${id}`); ids.add(id); }
  steps.push(out);
}
const eras = Object.keys(ERAS), order = steps.map(s => eras.indexOf(s.era));
if (order.some((e, i) => i && e < order[i - 1])) problems.push('the steps are not in order of time');
const used = steps.map(s => s.obj).filter(Boolean), have = realia.objects.map(o => o.id);
for (const id of have) if (used.filter(u => u === id).length !== 1) problems.push(`drawing ${id} is used ${used.filter(u => u === id).length} times`);
for (const id of used) if (!have.includes(id)) problems.push(`no drawing ${id}`);
if (used.join() !== have.join()) problems.push(`realia-data.mjs OBJECTS are not in the order of the story: ${used.join(', ')}`);

if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
await writeFile(join(APP, 'data/story.json'), JSON.stringify({ eras: ERAS, steps }));
console.log(`story: ${steps.length} steps, ${ids.size - steps.length} parts, ${steps.reduce((n, s) => n + s.refs.length + (s.parts || []).reduce((m, p) => m + p.refs.length, 0), 0)} verse ranges checked`);
