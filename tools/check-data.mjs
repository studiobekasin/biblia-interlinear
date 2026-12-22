// Sanity checks for the generated data: every Veren verse has original words,
// and every alignment array matches the number of words the browser will show.
import { readFileSync } from 'node:fs';
import { tokenize, verseText } from '../app/js/tokenize.js';
const idx = JSON.parse(readFileSync('app/data/veren/index.json', 'utf8'));
let verses = 0, noOrig = [], mismatch = [], words = 0, unaligned = 0;
for (const b of idx.books) for (let c = 1; c <= b.chapters; c++) {
  const t = JSON.parse(readFileSync(`app/data/veren/${b.code}/${c}.json`, 'utf8'));
  const il = JSON.parse(readFileSync(`app/data/il/${b.code}/${c}.json`, 'utf8'));
  for (const v of t.v) {
    verses++;
    const iv = il.v[v.n];
    const n = tokenize(verseText(v.s)).length;
    words += n;
    if (!iv || !iv.w.length) { noOrig.push(`${b.code} ${c}:${v.n}`); continue; }
    if (iv.a.length !== n) mismatch.push(`${b.code} ${c}:${v.n}`);
    unaligned += iv.a.filter(x => x < 0).length;
  }
}
console.log({ verses, words, unaligned, noOrig: noOrig.length, mismatch: mismatch.length });
if (noOrig.length) console.log('without original:', noOrig.slice(0, 20).join(', '));
if (mismatch.length) { console.log('MISMATCH:', mismatch.slice(0, 20).join(', ')); process.exit(1); }
