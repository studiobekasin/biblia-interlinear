// Compare Veren verse structure with the tagged originals' versification.
import { readFileSync } from 'node:fs';
import { readTAHOT, readTAGNT } from './sources.mjs';
const SRC = process.argv[2];
const idx = JSON.parse(readFileSync('app/data/veren/index.json', 'utf8'));
const veren = new Set();
for (const b of idx.books) b.verses.forEach((n, ci) => {
  const ch = JSON.parse(readFileSync(`app/data/veren/${b.code}/${ci + 1}.json`, 'utf8'));
  for (const v of ch.v) veren.add(`${b.code}.${ci + 1}.${v.n}`);
});
const all = [...readTAHOT(SRC), ...readTAGNT(SRC)];
for (const scheme of ['eng', 'kjv']) {
  const keys = new Set();
  for (const vs of all) for (const w of vs.words) {
    let c = vs.c, v = vs.v;
    if (scheme === 'kjv' && w.alt.k) { c = w.alt.k[0] ?? c; v = w.alt.k[1]; }
    keys.add(`${vs.b}.${c}.${v}`);
  }
  const missingInSrc = [...veren].filter(k => !keys.has(k));
  const missingInVeren = [...keys].filter(k => !veren.has(k));
  console.log(scheme, 'src verses', keys.size, '| veren-only', missingInSrc.length, '| src-only', missingInVeren.length);
  console.log('  veren-only:', missingInSrc.slice(0, 40).join(' '));
  console.log('  src-only  :', missingInVeren.slice(0, 40).join(' '));
}
