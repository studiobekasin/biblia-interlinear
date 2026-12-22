// Builds app/data/history.json („В онова време“) from tools/history-data.mjs.
// Checks every key against the lexicon, every verse range and every clickable reference; stops on any problem.
import { readFile, writeFile, readdir } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { HISTORY } from './history-data.mjs';

const APP = join(dirname(fileURLToPath(import.meta.url)), '..', 'app');
const { books } = JSON.parse(await readFile(join(APP, 'data/veren/index.json'), 'utf8'));
const lex = {};
for (const f of await readdir(join(APP, 'data/lex'))) Object.assign(lex, JSON.parse(await readFile(join(APP, 'data/lex', f), 'utf8')));
const problems = [];
const byKey = {};

// "Gal" | "Rom.8" | "Heb.9.15-20" → [first, last] packed verse ids
function range(spec) {
  const m = /^([1-4]?[A-Za-z]{2,3})(?:\.(\d+)(?:\.(\d+)(?:-(\d+))?)?)?$/.exec(spec);
  const bi = m ? books.findIndex(b => b.code === m[1]) : -1;
  if (bi < 0) { problems.push(`bad range ${spec}`); return [0, 0]; }
  const c0 = +(m[2] || 1), c1 = +(m[2] || books[bi].chapters), v0 = +(m[3] || 1), v1 = +(m[4] || m[3] || 255);
  if (c1 > books[bi].chapters || (m[3] && v1 > books[bi].verses[c0 - 1])) problems.push(`range past the end: ${spec}`);
  return [(bi << 16) | (c0 << 8) | v0, (bi << 16) | (c1 << 8) | v1];
}

const topics = HISTORY.map((h, i) => {
  for (const k of h.k) {
    if (!lex[k]) problems.push(`${h.id}: key ${k} is not in the lexicon`);
    (byKey[k] ||= []).push(i);
  }
  if (!h.t || !h.p?.length || !h.s) problems.push(`${h.id}: title, text or source is missing`);
  for (const s of [h.t, ...h.p, h.v, h.u, h.s].filter(Boolean)) if (/[A-Za-z]/.test(s.replace(/[IVXLC]+/g, ''))) problems.push(`${h.id}: Latin letters: ${s.match(/.{0,12}[A-Za-z]+.{0,12}/)[0]}`);
  return { id: h.id, t: h.t, p: h.p, ...(h.v && { v: h.v }), ...(h.u && { u: h.u }), s: h.s, ...(h.only && { r: h.only.map(range) }) };
});
if (new Set(HISTORY.map(h => h.id)).size !== HISTORY.length) problems.push('repeated id');
if (problems.length) { console.error(problems.join('\n')); process.exit(1); }

const out = JSON.stringify({ topics, byKey });
await writeFile(join(APP, 'data/history.json'), out);
const swFile = join(APP, 'sw.js');
const sw = await readFile(swFile, 'utf8');
const ver = 'build-' + createHash('sha1').update(sw.match(/const VERSION = '([^']+)'/)[1]).update(out).digest('hex').slice(0, 10);
await writeFile(swFile, sw.replace(/const VERSION = '[^']+'/, `const VERSION = '${ver}'`));
console.log({ topics: topics.length, keys: Object.keys(byKey).length, bytes: Buffer.byteLength(out), sw: ver });
