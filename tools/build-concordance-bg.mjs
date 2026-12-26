#!/usr/bin/env node
// Bulgarian concordance of the Veren text (the text itself is only read).
//
//   app/data/bgc/text.bin        the whole text as numbers: 0 = end of verse, 1 = end of sentence, form number + 2 =
//                                 a word, in one byte below `two`, otherwise in two bytes
//   app/data/bgc/index.json      { tokens, verses, two, w: all forms, the most used first, as they are usually written, chapters: verses in every
//                                 chapter of every book (negative: it begins with verse 0, a psalm title), func: [[form, count], …] }
//   app/data/topics.json         thematic concordance: topic → Hebrew/Greek words (from tools/topics.tsv)
//
// Words are split exactly as the reader splits them (app/js/tokenize.js), so every word on
// screen can be found. Function words (служебни думи) are indexed too and listed separately.
// Verifies itself: decoded with the code of the app (app/js/search.js) and compared word by word with the text;
// 300 random words and 300 random phrases re-checked by brute force.
//   node tools/build-concordance-bg.mjs

import { readFile, writeFile, readdir, mkdir, rm } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const APP = join(ROOT, 'app');
const { tokenize, verseText } = await import(pathToFileURL(join(APP, 'js/tokenize.js')).href);
const { createText } = await import(pathToFileURL(join(APP, 'js/search.js')).href);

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
const forms = new Map();           // form → how often
const spelt = new Map();           // form → { how it is written inside a sentence: how often }
const texts = [];                  // [id, lowercase tokens, does a sentence end after each]
const chapters = books.map(() => []);
let tokens = 0, nVerses = 0;
for (let bi = 0; bi < books.length; bi++) {
  const b = books[bi];
  for (let c = 1; c <= b.chapters; c++) {
    const ch = JSON.parse(await readFile(join(APP, `data/veren/${b.code}/${c}.json`), 'utf8'));
    ch.v.forEach((v, i) => { if (v.n !== ch.v[0].n + i || ch.v[0].n > 1) throw new Error(`${b.code} ${c}: verses are not in a row`); });
    chapters[bi].push(ch.v[0].n === 0 ? -ch.v.length : ch.v.length);
    for (const v of ch.v) {
      const id = pack(bi, c, v.n);
      const text = verseText(v.s), found = tokenize(text), toks = found.map(t => t.w.toLowerCase());
      // a sentence may go on in the next verse, but not in the next chapter, nor from the title of a psalm into the psalm
      const ends = found.map((t, j) => (/[.!?…]/.test(text.slice(t.e, found[j + 1]?.s)) || (j === found.length - 1 && (v.n === 0 || v === ch.v.at(-1))) ? 1 : 0));
      nVerses++;
      tokens += toks.length;
      texts.push([id, toks, ends]);
      for (const w of toks) {
        forms.set(w, (forms.get(w) || 0) + 1);
      }
      found.forEach((t, j) => {
        if (j ? ends[j - 1] || /[:„“"]/.test(text.slice(found[j - 1].e, t.s)) : true) return;     // a capital here says nothing
        const w = toks[j], o = spelt.get(w) || {};
        o[t.w] = (o[t.w] || 0) + 1;
        spelt.set(w, o);
      });
    }
  }
}

// ---------- write the text as numbers ----------
const OUT = join(APP, 'data/bgc');
await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });
const hash = createHash('sha1');
const list = [...forms].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(([w]) => w);
const usual = w => Object.entries(spelt.get(w) || {}).sort((a, b) => b[1] - a[1] || (a[0] === w ? -1 : 1))[0]?.[0] || w;
const number = new Map(list.map((w, i) => [w, i + 2]));
const TWO = 256 - Math.ceil((list.length + 2) / 256);     // from here on the word takes two bytes
const bytes = [];
for (const [, toks, ends] of texts) {
  toks.forEach((w, j) => {
    const x = number.get(w);
    if (x < TWO) bytes.push(x); else bytes.push(TWO + ((x - TWO) >> 8), (x - TWO) & 255);
    if (ends[j]) bytes.push(1);
  });
  bytes.push(0);
}
const bin = Uint8Array.from(bytes);
hash.update(bin);
await writeFile(join(OUT, 'text.bin'), bin);
const func = [...FUNC].filter(w => forms.has(w)).map(w => [w, forms.get(w)]).sort((a, b) => b[1] - a[1]);
const idx = { tokens, verses: nVerses, forms: forms.size, two: TWO, chapters, func, w: list.map(usual).join(' ') };
await writeFile(join(OUT, 'index.json'), JSON.stringify(idx));
hash.update(JSON.stringify(idx));

// ---------- self-check, with the code the app uses ----------
const X = createText(new Uint8Array(await readFile(join(OUT, 'text.bin'))), JSON.parse(await readFile(join(OUT, 'index.json'), 'utf8')));
texts.forEach(([id, toks, ends], v) => {
  if (X.id[v] !== id || X.at[v + 1] - X.at[v] !== toks.length) throw new Error(`self-check: verse ${id} is not where it should be`);
  toks.forEach((w, j) => { if (X.words[X.T[X.at[v] + j]] !== w || X.E[X.at[v] + j] !== ends[j]) throw new Error(`self-check: word ${j} of verse ${id}`); });
});
let seed = 12345;
const rnd = n => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
const flat = texts.flatMap(([id, toks, ends]) => toks.map((w, j) => [w, ends[j], id]));
const verseIds = places => X.verses(places).map(r => pack(r.bi, r.c, r.v)).join();
for (let i = 0; i < 300; i++) {
  const w = list[rnd(list.length)];
  if (texts.filter(([, t]) => t.includes(w)).map(([id]) => id).join() !== verseIds(X.find([[w]]))) throw new Error(`self-check failed for the word „${w}“`);
}
for (let i = 0; i < 300; i++) {
  // two to four words that stand one after another somewhere; and the same words with gaps, in one sentence
  const n = 2 + rnd(3), at = rnd(flat.length - 40), gap = i % 2 ? 1 + rnd(3) : 1, ws = Array.from({ length: n }, (_, k) => flat[at + k * gap][0]);
  const near = new Set(), order = new Set();
  let from = 0;
  for (let t = 0; t < flat.length; t++) {
    if (flat[t][0] === ws[0] && ws.every((w, k) => flat[t + k]?.[0] === w && (k === n - 1 || !flat[t + k][1]))) ws.forEach((w, k) => near.add(flat[t + k][2]));
    if (flat[t][1]) { const s = flat.slice(from, t + 1); let k = 0; for (const [w] of s) if (w === ws[k]) k++; if (k >= n) order.add(from); from = t + 1; }
  }
  // (overlapping repetitions such as „свят свят свят“ are counted once by the app, so only the presence is compared there)
  const got = X.find(ws.map(w => [w]), 'near'), gotOrder = X.find(ws.map(w => [w]), 'order'), rep = new Set(ws).size < n;
  if (rep ? !!near.size !== !!got.length : [...near].sort((a, b) => a - b).join() !== verseIds(got)) throw new Error(`self-check failed for „${ws.join(' ')}“`);
  const start = t => { let s = t; while (s > 0 && !flat[s - 1][1]) s--; return s; };
  if ([...order].join() !== [...new Set(gotOrder.map(m => start(m[0])))].join()) throw new Error(`self-check failed for the sentences with „${ws.join(' … ')}“`);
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
console.log({ verses: nVerses, tokens, forms: forms.size, textKB: Math.round(bin.length / 1024), functionWords: func.length, topics: topics.length, selfCheck: 'ok (every word; 300 random words, 300 random phrases)', sw: ver });
