// Builds app/data/articles.json („Обяснение на думата“) from tools/word-articles-gr.mjs and -he.mjs.
// Every verse an article names must exist, and must really contain the word – unless it is listed in `x` as a comparison.
// Stops on any problem.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bookFromAbbr } from '../app/js/refs.js';
import { GREEK } from './word-articles-gr.mjs';
import { HEBREW } from './word-articles-he.mjs';

const APP = join(resolve(dirname(fileURLToPath(import.meta.url)), '..'), 'app');
const read = p => JSON.parse(readFileSync(join(APP, 'data', p), 'utf8'));
const { books } = read('veren/index.json');
const base = k => k.replace(/[{}]/g, '').replace(/[A-Za-z]?\+?$/, '');
const inLex = new Set();
for (const f of readdirSync(join(APP, 'data/lex'))) for (const k of Object.keys(read('lex/' + f))) inLex.add(base(k));

const problems = [], byKey = {}, out = [];
const REF = /((?:[1-4] )?[А-Я][а-я]+\.?(?: (?:Нав|П)\.)?) (\d+):(\d+)(?:[–-](\d+))?/g;
function refsIn(text, where) {
  const list = [];
  for (const m of text.matchAll(REF)) {
    let name = m[1], code = bookFromAbbr(name);
    if (!code && name.includes(' ')) code = bookFromAbbr(name = name.slice(name.indexOf(' ') + 1));
    if (!code) { problems.push(`${where}: unknown book in „${m[0]}“`); continue; }
    const b = books.find(x => x.code === code), c = +m[2], v = +m[3], z = +(m[4] || v);
    if (c > b.chapters || z > b.verses[c - 1]) problems.push(`${where}: no such verse ${m[0]}`);
    else list.push({ t: `${name} ${c}:${v}`, all: m[0], code, c, v, z });
  }
  return list;
}
const cache = new Map();
const verse = (code, c, v) => { const p = `il/${code}/${c}.json`; if (!cache.has(p)) cache.set(p, read(p)); return cache.get(p).v[v]; };
const has = (r, keys) => {
  for (let v = r.v; v <= r.z; v++) for (const w of verse(r.code, r.c, v)?.w || []) if (w[3].split('/').some(s => keys.includes(base(s)))) return true;
  return false;
};
let checked = 0;
for (const a of [...GREEK, ...HEBREW]) {
  const where = a.k.join(',');
  for (const k of a.k) {
    if (!inLex.has(k)) problems.push(`${where}: ${k} is not in the lexicon`);
    if (byKey[k] != null) problems.push(`${k}: two articles`);
    byKey[k] = out.length;
  }
  const skip = new Set((a.x || []).flatMap(t => refsIn(t, where).map(r => r.t)));
  for (const s of [a.l, ...a.p, a.u].filter(Boolean)) {
    if (/[A-Za-z]/.test(s.replace(/\b[IVX]+\b/g, ''))) problems.push(`${where}: Latin letters: ${s.match(/.{0,15}[A-Za-z]+.{0,15}/)[0]}`);
    for (const r of refsIn(s, where)) { checked++; if (!skip.has(r.t) && !has(r, a.k)) problems.push(`${where}: the word is not in ${r.all}`); }
  }
  out.push({ l: a.l, p: a.p, ...(a.u && { u: a.u }) });
}
if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
const json = JSON.stringify({ a: out, byKey });
writeFileSync(join(APP, 'data/articles.json'), json);
console.log({ articles: out.length, words: Object.keys(byKey).length, versesChecked: checked, KB: Math.round(Buffer.byteLength(json) / 1024) });
