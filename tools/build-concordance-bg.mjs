#!/usr/bin/env node
// Bulgarian concordance of the Veren text (the text itself is only read).
//
//   app/data/bgc/<letter>.json   { "<form>": [occurrences, verse, +delta, +delta, …] }
//                                 verse = bookIndex<<16 | chapter<<8 | verse, the rest delta-coded
//   app/data/bgc/index.json      { tokens, verses, forms, letters, func: [[form, count], …] }
//   app/data/topics.json         thematic concordance: topic → Hebrew/Greek words (from tools/topics.tsv)
//
// Words are split exactly as the reader splits them (app/js/tokenize.js), so every word on
// screen can be found. Function words (служебни думи) are indexed too and listed separately.
// Verifies itself: indexed tokens = tokens in the text; 300 random forms re-checked by brute force.
//   node tools/build-concordance-bg.mjs

import { readFile, writeFile, readdir, mkdir, rm } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const APP = join(ROOT, 'app');
const { tokenize, verseText } = await import(pathToFileURL(join(APP, 'js/tokenize.js')).href);

// Bulgarian function words: conjunctions, prepositions, particles, pronouns, auxiliary verbs
export const FUNC = new Set(`
и а но или ала обаче пък че да ако като когато защото понеже щом докато макар нито ни също тъй така то
в във на от за с със по при към до през над под пред след между без срещу около у из освен чрез заради поради сред всред покрай отвъд извън вместо според
не ли ще нека би бих бяхме дали даже дори само още вече именно нали ето ей де бе уж все
аз ти той тя то ние вие те ме мене мен ми теб тебе го него му нему я нея ѝ нас ни вас ви тях ги им се си себе
който която което които кой коя кое кои какво що чий чия чие чии този тази това тези онзи онази онова онези такъв такава такова такива
всеки всяка всяко всички всичко нещо нищо никой никоя никого някой някоя някого някои свой своя свое свои своите своя
мой моя мое мои моят моята моето моите твой твоя твое твои твоят твоята твоето твоите негов негова негово негови неговия неговият неговата неговото неговите
неин нейна нейно нейни нейния нейната нейното нейните наш наша наше наши нашия нашата нашето нашите ваш ваша ваше ваши вашия вашата вашето вашите
техен тяхна тяхно техни техния тяхната тяхното техните
съм си е сме сте са бях беше бе бяха бъде бъдат бъдеш бъдем бъдете бъда бил била било били бъдещ
`.trim().split(/\s+/));

const index = JSON.parse(await readFile(join(APP, 'data/veren/index.json'), 'utf8'));
const books = index.books;
const pack = (bi, c, v) => (bi << 16) | (c << 8) | v;

// ---------- read every verse ----------
const forms = new Map();           // form → { occ, verses: [] }
const texts = [];                  // for the self-check: [id, lowercase tokens]
let tokens = 0, nVerses = 0;
for (let bi = 0; bi < books.length; bi++) {
  const b = books[bi];
  for (let c = 1; c <= b.chapters; c++) {
    const ch = JSON.parse(await readFile(join(APP, `data/veren/${b.code}/${c}.json`), 'utf8'));
    for (const v of ch.v) {
      const id = pack(bi, c, v.n);
      const toks = tokenize(verseText(v.s)).map(t => t.w.toLowerCase());
      nVerses++;
      tokens += toks.length;
      texts.push([id, toks]);
      for (const w of toks) {
        let f = forms.get(w);
        if (!f) forms.set(w, (f = { occ: 0, verses: [] }));
        f.occ++;
        if (f.verses[f.verses.length - 1] !== id) f.verses.push(id);
      }
    }
  }
}

// ---------- write letter files ----------
const OUT = join(APP, 'data/bgc');
await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });
const letterOf = w => (/^[а-яѝ]/.test(w[0]) ? w[0] : '_');
const byLetter = new Map();
for (const [w, f] of forms) {
  const L = letterOf(w);
  if (!byLetter.has(L)) byLetter.set(L, {});
  let prev = 0;
  byLetter.get(L)[w] = [f.occ, ...f.verses.map(x => { const d = x - prev; prev = x; return d; })];
}
const hash = createHash('sha1');
const letters = {};
let indexed = 0;
for (const [L, obj] of [...byLetter].sort()) {
  const s = JSON.stringify(obj);
  hash.update(s);
  await writeFile(join(OUT, `${L}.json`), s);
  letters[L] = Object.keys(obj).length;
  for (const a of Object.values(obj)) indexed += a[0];
}
const func = [...FUNC].filter(w => forms.has(w)).map(w => [w, forms.get(w).occ]).sort((a, b) => b[1] - a[1]);
const idx = { tokens, verses: nVerses, forms: forms.size, letters, func };
await writeFile(join(OUT, 'index.json'), JSON.stringify(idx));
hash.update(JSON.stringify(idx));

// ---------- self-check ----------
if (indexed !== tokens) throw new Error(`index has ${indexed} words, text has ${tokens}`);
const all = [...forms.keys()];
let seed = 12345;
const rnd = n => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
for (let i = 0; i < 300; i++) {
  const w = all[rnd(all.length)];
  const brute = texts.filter(([, t]) => t.includes(w)).map(([id]) => id);
  const arr = JSON.parse(await readFile(join(OUT, `${letterOf(w)}.json`), 'utf8'))[w];
  let acc = 0;
  const got = arr.slice(1).map(d => (acc += d));
  if (brute.join() !== got.join()) throw new Error(`self-check failed for "${w}"`);
}

// ---------- topics ----------
const lex = {};
for (const f of await readdir(join(APP, 'data/lex'))) Object.assign(lex, JSON.parse(await readFile(join(APP, 'data/lex', f), 'utf8')));
const norm = k => { const m = /^([HG])0*(\d+)([A-Za-z]?)$/.exec(k); return m ? m[1] + m[2].padStart(4, '0') + m[3] : null; };
const senses = base => Object.keys(lex).filter(k => k.replace(/[A-Za-z]$/, '') === base);
const topics = [];
const problems = [];
const tl = (await readFile(join(ROOT, 'tools/topics.tsv'), 'utf8')).split(/\r?\n/);
tl.forEach((line, i) => {
  if (!line.trim() || line.startsWith('#')) return;
  const [t, d, keys] = line.split('|').map(s => s.trim());
  const words = [];
  for (const raw of keys.split(/[\s,]+/).filter(Boolean)) {
    const k = norm(raw);
    if (!k) { problems.push(`topics.tsv:${i + 1} bad key ${raw}`); continue; }
    // H4397 = every sense (H4397, H4397G, H4397H…); H4397G = only that sense
    const ks = /[A-Za-z]$/.test(k) ? (lex[k] ? [k] : []) : senses(k);
    if (!ks.length) { problems.push(`topics.tsv:${i + 1} unknown ${raw}`); continue; }
    const rep = ks.reduce((a, x) => ((lex[x].n || 0) > (lex[a].n || 0) ? x : a), ks[0]);
    const n = ks.reduce((a, x) => a + (lex[x].n || 0), 0);
    // label: our Bulgarian meaning (first gloss), else the most frequent Veren rendering
    const def = (lex[rep].bg || '').split(/[;–(]/)[0].split(',').slice(0, 2).join(',').trim();
    const bg = def || lex[rep].b?.[0]?.[0] || '';
    words.push([k, lex[rep].l, lex[rep].x || '', bg, n]);
  }
  topics.push({ t, d, w: words });
});
if (problems.length) throw new Error('topics:\n' + problems.join('\n'));
const tOut = JSON.stringify(topics);
hash.update(tOut);
await writeFile(join(APP, 'data/topics.json'), tOut);

const swFile = join(APP, 'sw.js');
const sw = await readFile(swFile, 'utf8');
const ver = 'build-' + createHash('sha1').update(sw.match(/const VERSION = '([^']+)'/)[1]).update(hash.digest('hex')).digest('hex').slice(0, 10);
await writeFile(swFile, sw.replace(/const VERSION = '[^']+'/, `const VERSION = '${ver}'`));

if (process.argv.includes('--topics')) for (const t of topics) console.log(`${t.t}: ` + t.w.map(([k, l, , bg, n]) => `${k} ${l} [${bg}] ${n}`).join(' | '));
console.log({ verses: nVerses, tokens, forms: forms.size, letterFiles: Object.keys(letters).length, functionWords: func.length, topics: topics.length, selfCheck: 'ok (all tokens + 300 random forms)', sw: ver });
