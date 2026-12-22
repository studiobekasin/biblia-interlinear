#!/usr/bin/env node
// Do the Hebrew/Greek words of each verse belong to the Bulgarian text of THAT verse?
// For every verse: share of its original words whose usual Bulgarian renderings (lex "b")
// occur in the Veren verse, compared with the neighbouring verses. A neighbour that fits clearly
// better means the original words sit one verse off (versification differences: KJV vs Hebrew/critical text).
//   node tools/check-alignment.mjs            → prints suspects, writes tools/.alignment-report.json

import { readFile, readdir, writeFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const APP = join(ROOT, 'app');
const { tokenize, verseText } = await import(pathToFileURL(join(APP, 'js/tokenize.js')).href);
const lex = {};
for (const f of await readdir(join(APP, 'data/lex'))) Object.assign(lex, JSON.parse(await readFile(join(APP, 'data/lex', f), 'utf8')));
const stem = w => w.toLowerCase().slice(0, 5);
const STOP = new Set('и,а,но,да,на,в,във,от,за,с,със,по,при,към,до,не,се,си,е,са,ще,че,то,той,тя,те,го,му,ги,им,ме,ми,ни,ви,ти,аз,ние,вие,как,кой,коя,кое,кои,кога,тоз,този,тази,това,тези,който,която,което,които,всеки,всички,всичко,бъде,беше,бяха,бил,била,било,били'.split(','));
const rend = new Map();
const renderings = key => {
  if (rend.has(key)) return rend.get(key);
  const base = key.replace(/[A-Za-z]$/, '');
  const ks = lex[key] ? [key] : Object.keys(lex).filter(k => k.replace(/[A-Za-z]$/, '') === base);
  const s = new Set();
  for (const k of ks) for (const [bg] of (lex[k].b || []).slice(0, 6)) for (const t of bg.split(/\s+/)) if (!STOP.has(t.toLowerCase())) s.add(stem(t));
  rend.set(key, s);
  return s;
};

const index = JSON.parse(await readFile(join(APP, 'data/veren/index.json'), 'utf8'));
const order = [];            // all verses in order: { ref, toks:Set, keys:[] }
for (const b of index.books) {
  for (let c = 1; c <= b.chapters; c++) {
    const text = JSON.parse(await readFile(join(APP, `data/veren/${b.code}/${c}.json`), 'utf8'));
    const il = JSON.parse(await readFile(join(APP, `data/il/${b.code}/${c}.json`), 'utf8'));
    for (const v of text.v) {
      const toks = new Set(tokenize(verseText(v.s)).map(t => stem(t.w)));
      const keys = [];
      for (const w of il.v[v.n]?.w || []) {
        const m = /\{([HG]\d+[A-Za-z]?)\}/.exec(w[3]) || /^([HG]\d+[A-Za-z]?)$/.exec(w[3]);
        if (!m || /^H9\d{3}/.test(m[1])) continue;
        const r = renderings(m[1]);
        if (r.size) keys.push(r);
      }
      order.push({ ref: `${b.code}.${c}.${v.n}`, toks, keys });
    }
  }
}
const fit = (keys, toks) => (keys.length ? keys.filter(r => [...r].some(s => toks.has(s))).length / keys.length : 0);
const suspects = [];
let sum = 0, n = 0;
for (let i = 0; i < order.length; i++) {
  const o = order[i];
  if (o.keys.length < 4) continue;
  const self = fit(o.keys, o.toks);
  sum += self; n++;
  const nb = [i - 1, i + 1].filter(j => order[j] && order[j].ref.split('.')[0] === o.ref.split('.')[0])
    .map(j => [order[j].ref, fit(o.keys, order[j].toks)]).sort((a, b) => b[1] - a[1])[0];
  if (nb && nb[1] >= 0.5 && nb[1] > self + 0.25) suspects.push([o.ref, +self.toFixed(2), nb[0], +nb[1].toFixed(2)]);
}
await writeFile(join(ROOT, 'tools/.alignment-report.json'), JSON.stringify({ verses: n, meanFit: +(sum / n).toFixed(3), suspects }, null, 1));
console.log({ verses: n, meanFit: +(sum / n).toFixed(3), suspects: suspects.length });
for (const s of suspects) console.log(s.join('  '));
