#!/usr/bin/env node
// Expressions (idioms): marks words of the original text that mean something else
// together than apart, e.g. נָשָׂא עֵינַיִם „вдигам очи“ = поглеждам, or ἔρχονται … φέροντες = донасят.
//
// Patterns: tools/phrases.tsv (format described there), plus one general Hebrew rule:
// a verb doubled as infinitive absolute + finite form (מוֹת תָּמוּת) = emphasis „непременно“.
//
// Writes into every interlinear verse  ph: [[phraseId, wordIndex, wordIndex, …], …]
// and the list of expressions to app/data/il/phrases.json  [{ bg, lit, n }].
// Run after build-interlinear:  node tools/build-phrases.mjs

import { readFile, writeFile, readdir } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const IL = join(ROOT, 'app/data/il');

// ---------- patterns ----------
const norm = k => { const m = /^([HG])0*(\d+)([A-Za-z]?)$/.exec(k.replace(/[{}]/g, '')); return m ? m[1] + m[2].padStart(4, '0') + m[3] : k; };
const base = k => k.replace(/[A-Za-z]$/, '');
function parseAlt(s) {
  const [keysPart, morph] = s.split('@');
  const [pos, ...neg] = keysPart.split('!');
  return { all: pos.split('+').map(norm), not: neg.map(norm), morph: morph ? new RegExp(morph.replace(/[.*?^${}()|[\]\\]/g, '\\$&')) : null };
}
const phrases = [];
const lines = (await readFile(join(ROOT, 'tools/phrases.tsv'), 'utf8')).split(/\r?\n/);
lines.forEach((line, i) => {
  if (!line.trim() || line.startsWith('#')) return;
  const [pat, bg, lit] = line.split('|').map(s => s.trim());
  if (!pat || !bg) throw new Error(`phrases.tsv:${i + 1}: needs pattern|meaning|literal`);
  const any = pat.startsWith('~');
  const toks = pat.replace(/^~/, '').trim().split(/\s+/);
  const els = [];
  let gap = 0;
  for (const t of toks) {
    if (t === '…' || t === '...') { gap = 3; continue; }
    els.push({ gap, alts: t.split('/').map(parseAlt) });
    gap = 0;
  }
  phrases.push({ bg, lit: lit || '', els, any, n: 0, line: i + 1 });
});
const INF = phrases.length;
phrases.push({ bg: 'подсилване: глаголът е повторен – „непременно“, „наистина“, „все повече“', lit: '„умирайки ще умреш“ = непременно ще умреш (Бит 2:17)', n: 0 });

// ---------- words ----------
function wordInfo(arr, lang) {
  const sts = (arr[3] || '').split('/');
  const mos = (arr[4] || '').split('/');
  let main = lang === 'gr' ? 0 : sts.findIndex(s => s.startsWith('{'));
  if (main < 0) main = sts.length - 1;
  let mo = mos[main] || '';
  if (lang === 'he' && main === 0) mo = mo.slice(1);            // first code carries the language letter
  const keys = sts.map(norm).filter(Boolean);
  return { keys, bases: new Set(keys.map(base)), exact: new Set(keys), mainKey: norm(sts[main] || ''), mo };
}
const has = (w, k) => (/[A-Za-z]$/.test(k) && k.length > 5 ? w.exact.has(k) : w.bases.has(k));
const altOk = (w, a) => a.all.every(k => has(w, k)) && !a.not.some(k => has(w, k)) && (!a.morph || a.morph.test(w.mo));
const elOk = (w, el) => el.alts.some(a => altOk(w, a));

function find(ws, used, els) {
  const out = [];
  const step = (ei, from, acc) => {
    if (ei === els.length) return acc;
    const el = els[ei];
    const last = ei === 0 ? ws.length - 1 : Math.min(ws.length - 1, from + el.gap);
    for (let j = from; j <= last; j++) {
      if (used.has(j) || acc.includes(j) || !elOk(ws[j], el)) continue;
      const r = step(ei + 1, j + 1, [...acc, j]);
      if (r) return r;
    }
    return null;
  };
  let from = 0;
  for (;;) {
    const r = step(0, from, []);
    if (!r) break;
    out.push(r);
    r.forEach(j => used.add(j));
    from = r[0] + 1;
  }
  return out;
}

// ---------- run over the Bible ----------
const hash = createHash('sha1');
let verses = 0, marked = 0;
for (const book of (await readdir(IL, { withFileTypes: true })).filter(d => d.isDirectory()).map(d => d.name).sort()) {
  for (const f of (await readdir(join(IL, book))).filter(f => f.endsWith('.json')).sort((a, b) => parseInt(a) - parseInt(b))) {
    const file = join(IL, book, f);
    const ch = JSON.parse(await readFile(file, 'utf8'));
    for (const v of Object.values(ch.v)) {
      delete v.ph;
      if (!v.w?.length) continue;
      verses++;
      const ws = v.w.map(a => wordInfo(a, ch.l));
      const used = new Set();
      const ph = [];
      phrases.forEach((p, pid) => {
        if (pid === INF || p.els[0].alts[0].all[0][0] !== (ch.l === 'he' ? 'H' : 'G')) return;
        let hits = find(ws, used, p.els);
        if (p.any && p.els.length === 2) hits = hits.concat(find(ws, used, [{ ...p.els[1], gap: 0 }, { ...p.els[0], gap: p.els[1].gap }]));
        for (const h of hits) { ph.push([pid, ...h.sort((a, b) => a - b)]); p.n++; }
      });
      if (ch.l === 'he') {
        for (let i = 0; i + 1 < ws.length; i++) {
          const a = ws[i], b = ws[i + 1];
          if (used.has(i) || used.has(i + 1) || !/^V/.test(a.mo) || !/^V/.test(b.mo)) continue;
          if (base(a.mainKey) !== base(b.mainKey) || /^H9/.test(a.mainKey)) continue;
          if (!/^V.a/.test(a.mo) && !/^V.a/.test(b.mo)) continue;
          ph.push([INF, i, i + 1]); used.add(i); used.add(i + 1); phrases[INF].n++;
        }
      }
      if (ph.length) { v.ph = ph; marked += ph.length; }
    }
    const out = JSON.stringify(ch);
    hash.update(out);
    await writeFile(file, out);
  }
}
const list = phrases.map(p => ({ bg: p.bg, lit: p.lit, n: p.n }));
const listOut = JSON.stringify(list);
hash.update(listOut);
await writeFile(join(IL, 'phrases.json'), listOut);

const swFile = join(ROOT, 'app/sw.js');
const sw = await readFile(swFile, 'utf8');
const ver = 'build-' + createHash('sha1').update(sw.match(/const VERSION = '([^']+)'/)[1]).update(hash.digest('hex')).digest('hex').slice(0, 10);
await writeFile(swFile, sw.replace(/const VERSION = '[^']+'/, `const VERSION = '${ver}'`));

const never = phrases.filter((p, i) => i !== INF && !p.n).map(p => `line ${p.line}: ${p.lit}`);
console.log({ verses, expressionsMarked: marked, patterns: phrases.length, sw: ver });
if (process.argv.includes('--counts')) phrases.forEach((p, i) => console.log(String(p.n).padStart(5), i === INF ? '(doubled verb)' : p.lit, '=', p.bg.slice(0, 50)));
if (never.length) console.log('never found:\n  ' + never.join('\n  '));
