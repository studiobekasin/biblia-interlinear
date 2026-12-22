#!/usr/bin/env node
// Cross-check of our original-language words against an independent source: the Berean
// interlinear tables (Bible Hub, public domain since 2023; extracted by tools/berean-extract.py).
// For every verse it compares the Strong's numbers of the Hebrew/Greek words. Low agreement
// means a verse-numbering or data problem on one side. Writes tools/.berean-report.json.
//   node tools/check-berean.mjs

import { readFile, writeFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const NAMES = { Genesis: 'Gen', Exodus: 'Exo', Leviticus: 'Lev', Numbers: 'Num', Deuteronomy: 'Deu', Joshua: 'Jos', Judges: 'Jdg', Ruth: 'Rut',
  '1 Samuel': '1Sa', '2 Samuel': '2Sa', '1 Kings': '1Ki', '2 Kings': '2Ki', '1 Chronicles': '1Ch', '2 Chronicles': '2Ch', Ezra: 'Ezr', Nehemiah: 'Neh',
  Esther: 'Est', Job: 'Job', Psalm: 'Psa', Psalms: 'Psa', Proverbs: 'Pro', Ecclesiastes: 'Ecc', 'Song of Solomon': 'Sng', 'Song of Songs': 'Sng', Isaiah: 'Isa',
  Jeremiah: 'Jer', Lamentations: 'Lam', Ezekiel: 'Ezk', Daniel: 'Dan', Hosea: 'Hos', Joel: 'Jol', Amos: 'Amo', Obadiah: 'Oba', Jonah: 'Jon', Micah: 'Mic',
  Nahum: 'Nam', Habakkuk: 'Hab', Zephaniah: 'Zep', Haggai: 'Hag', Zechariah: 'Zec', Malachi: 'Mal', Matthew: 'Mat', Mark: 'Mrk', Luke: 'Luk', John: 'Jhn',
  Acts: 'Act', Romans: 'Rom', '1 Corinthians': '1Co', '2 Corinthians': '2Co', Galatians: 'Gal', Ephesians: 'Eph', Philippians: 'Php', Colossians: 'Col',
  '1 Thessalonians': '1Th', '2 Thessalonians': '2Th', '1 Timothy': '1Ti', '2 Timothy': '2Ti', Titus: 'Tit', Philemon: 'Phm', Hebrews: 'Heb', James: 'Jas',
  '1 Peter': '1Pe', '2 Peter': '2Pe', '1 John': '1Jn', '2 John': '2Jn', '3 John': '3Jn', Jude: 'Jud', Revelation: 'Rev' };

// ---------- Berean: verse → Strong's numbers ----------
const ber = new Map();              // "Gen.1.1" → Map(strong → count)
const unknownBooks = new Set();
let cur = null;
const seqToRef = new Map();
for (const line of (await readFile(join(ROOT, 'tools/src/berean/bsb_words.tsv'), 'utf8')).split('\n').slice(1)) {
  if (!line) continue;
  const c = line.split('\t');
  const seq = c[3];
  if (c[12]) {
    const m = /^(.+?) (\d+):(\d+)$/.exec(c[12]);
    if (m) {
      const code = NAMES[m[1]];
      if (!code) unknownBooks.add(m[1]);
      else {
        let c = +m[2], v = +m[3];
        // Veren (and our data) number 1 Samuel 24 like the Hebrew: English 23:29 = 24:1, 24:n = 24:n+1
        if (code === '1Sa' && c === 23 && v === 29) { c = 24; v = 1; } else if (code === '1Sa' && c === 24) v += 1;
        cur = `${code}.${c}.${v}`; seqToRef.set(seq, cur);
      }
    }
  }
  const ref = seqToRef.get(seq) || cur;
  const st = (c[10] || c[11] || '').trim();
  if (!ref || !/^\d+$/.test(st)) continue;
  const key = (c[4] === 'Greek' ? 'G' : 'H') + +st;
  if (!ber.has(ref)) ber.set(ref, new Map());
  const m = ber.get(ref);
  m.set(key, (m.get(key) || 0) + 1);
}

// ---------- ours ----------
const index = JSON.parse(await readFile(join(ROOT, 'app/data/veren/index.json'), 'utf8'));
const ours = new Map();
for (const b of index.books) {
  for (let ch = 1; ch <= b.chapters; ch++) {
    const il = JSON.parse(await readFile(join(ROOT, `app/data/il/${b.code}/${ch}.json`), 'utf8'));
    for (const [v, iv] of Object.entries(il.v)) {
      const m = new Map();
      for (const w of iv.w || []) {
        if (w[5] === 'K' || w[5] === 'X') continue;              // TR-only Greek words / Septuagint-supplied Hebrew words
        for (const s of (w[3] || '').split('/')) {
          const mm = /^\{?([HG])0*(\d+)/.exec(s);
          if (!mm || (mm[1] === 'H' && +mm[2] >= 9000)) continue;  // prefixes/suffixes are not separate words in Berean
          const k = mm[1] + mm[2];
          m.set(k, (m.get(k) || 0) + 1);
        }
      }
      ours.set(`${b.code}.${ch}.${v}`, m);
    }
    // Psalm titles: we keep them as verse 0, Berean puts them into verse 1
    if (b.code === 'Psa' && ours.has(`Psa.${ch}.0`)) {
      const t = ours.get(`Psa.${ch}.0`), one = ours.get(`Psa.${ch}.1`) || new Map();
      for (const [k, n] of t) one.set(k, (one.get(k) || 0) + n);
      ours.set(`Psa.${ch}.1`, one);
      ours.delete(`Psa.${ch}.0`);
    }
  }
}

// ---------- compare ----------
const sim = (a, b) => {
  if (!a || !b) return 0;
  let inter = 0, uni = 0;
  for (const k of new Set([...a.keys(), ...b.keys()])) { const x = a.get(k) || 0, y = b.get(k) || 0; inter += Math.min(x, y); uni += Math.max(x, y); }
  return uni ? inter / uni : 1;
};
const near = ref => { const [b, c, v] = ref.split('.'); return [`${b}.${c}.${+v - 1}`, `${b}.${c}.${+v + 1}`, `${b}.${+c + 1}.1`, `${b}.${+c - 1}.${+v}`]; };
let n = 0, sum = 0;
const low = [], shifted = [], boundary = [], onlyOurs = [], onlyBer = [];
const merge = (a, b) => { const r = new Map(a || []); for (const [k, n] of b || []) r.set(k, (r.get(k) || 0) + n); return r; };
const byTest = { OT: [0, 0], NT: [0, 0] };
const testOf = new Map(index.books.map(b => [b.code, b.t]));
for (const [ref, m] of ours) {
  if (!m.size) continue;
  const bm = ber.get(ref);
  if (!bm) { onlyOurs.push(ref); continue; }
  const s = sim(m, bm);
  n++; sum += s;
  const t = byTest[testOf.get(ref.split('.')[0])]; t[0]++; t[1] += s;
  if (s < 0.5) {
    const best = near(ref).map(r => [r, sim(m, ber.get(r))]).sort((a, b) => b[1] - a[1])[0];
    // the verse boundary only sits elsewhere: two verses together agree
    const [bk, c, v] = ref.split('.');
    const pair = d => { const a = `${bk}.${c}.${+v + d}`; return sim(merge(m, ours.get(a)), merge(bm, ber.get(a))); };
    const joint = Math.max(pair(-1), pair(1));
    if (best && best[1] > s + 0.25 && best[1] >= 0.6) shifted.push([ref, +s.toFixed(2), best[0], +best[1].toFixed(2)]);
    else if (joint >= 0.75) boundary.push([ref, +s.toFixed(2), +joint.toFixed(2)]);
    else low.push([ref, +s.toFixed(2)]);
  }
}
for (const ref of ber.keys()) if (!ours.has(ref)) onlyBer.push(ref);

const report = {
  verses: n, agreement: +(sum / n).toFixed(4),
  OT: +(byTest.OT[1] / byTest.OT[0]).toFixed(4), NT: +(byTest.NT[1] / byTest.NT[0]).toFixed(4),
  lowAgreement: low.length, looksShifted: shifted.length, verseBoundaryDiffers: boundary.length, onlyInOurs: onlyOurs.length, onlyInBerean: onlyBer.length, unknownBooks: [...unknownBooks],
  examples: { shifted: shifted.slice(0, 60), boundary, low: low.slice(0, 60), onlyOurs: onlyOurs.slice(0, 40), onlyBer: onlyBer.slice(0, 40) },
};
await writeFile(join(ROOT, 'tools/.berean-report.json'), JSON.stringify({ ...report, all: { shifted, boundary, low, onlyOurs, onlyBer } }, null, 1));
console.log(JSON.stringify(report, null, 1));
