#!/usr/bin/env node
// "Най-често" – the most frequently mentioned people, places and things of the Bible.
// Counted from the Hebrew/Greek words (one count per word occurrence that stands in the text
// Veren translates: Septuagint-only and Textus-Receptus-only words are left out).
// Hebrew and Greek words for the same thing are joined only when both point to each other as
// parallels AND carry the same Bulgarian name (Ерусалим = יְרוּשָׁלַיִם + Ἱερουσαλήμ).
//
//   app/data/top.json  { cats, items: [{ id, cat, bg, keys: [[key, lemma, translit, n]], n, ot, nt, v, ch: [chIdx, count, firstVerse, …] }] }
//   chIdx = position of the chapter in the whole Bible (Veren book order), delta-coded.
//   node tools/build-top.mjs

import { readFile, writeFile, readdir } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const APP = join(ROOT, 'app');
const lex = {};
for (const f of await readdir(join(APP, 'data/lex'))) Object.assign(lex, JSON.parse(await readFile(join(APP, 'data/lex', f), 'utf8')));
const index = JSON.parse(await readFile(join(APP, 'data/veren/index.json'), 'utf8'));

const base = k => k.replace(/[A-Za-z]$/, '');
// all senses of one word, by base number
const sensesOf = new Map();
for (const k of Object.keys(lex)) { const b = base(k); if (!sensesOf.has(b)) sensesOf.set(b, []); sensesOf.get(b).push(k); }
const rep = b => (sensesOf.get(b) || []).reduce((a, k) => (!a || (lex[k].n || 0) > (lex[a].n || 0) ? k : a), null);

// category from the lexicon's part of speech: N:…-P person, N:…-T title (divine names), N:…-L place, N:…-G people group, H:N/A:N/G:N noun
// the lexicon's part of speech is wrong for these for a ranking of "who/where/what"
const CAT_FIX = { H0842: 'thing', H0842G: 'thing', H0842H: 'person' };   // ашера: a cult pole, not a people
function category(p, k) {
  if (CAT_FIX[k]) return CAT_FIX[k];
  if (GOD.has(base(k))) return 'person';
  if (!p) return null;
  p = p.split(' / ')[0];
  if (/^N:/.test(p)) return /G$/.test(p) ? 'people' : /L$/.test(p) ? 'place' : 'person';
  if (/^[HAG]:N\b/.test(p)) return 'thing';
  return null;
}
// words for God are common nouns in the grammar, but in a ranking of "who" they belong with the persons
const GOD = new Set(['H0430', 'H0410', 'H0433', 'H0136', 'G2316', 'G2962']);
const isName = k => /^N:/.test(lex[k]?.p || '');
// nouns that are grammatical words rather than "things": כֹּל all, ‏אַיִן nothing, ‏יֵשׁ there is, ‏בַּיִן between, ‏עוֹד again, ‏מְאֹד very…
const NOT_THINGS = new Set(['H3605', 'H0369', 'H3426', 'H0996', 'H5750', 'H3966', 'H8432', 'H4100', 'H1571', 'H0645', 'H0389', 'H7535', 'H5921', 'H0854', 'H0413', 'H6440', 'H3027', 'H5869']);
// H6440 „лице“ (mostly in prepositions „пред“), H3027 „ръка“ (mostly „чрез“), H5869 „око“ (often „в очите на“ = in the opinion of):
// kept out of the ranking because most of their uses are idioms, not mentions of a face, hand or eye.

function label(k) {
  const e = lex[k];
  const def = (e.bg || '').trim();
  if (isName(k) && def.includes(':')) return def.split(':')[1].split(/[;,–(]/)[0].trim();
  const first = def.split(/[;(–]/)[0].split(',')[0].trim();
  if (first && !/[A-Za-z]/.test(first) && first.length <= 24) return first;
  return e.b?.[0]?.[0] || e.x || k;
}

// ---------- count ----------
const counts = new Map();     // base → { n, ot, nt, verses:Set, ch: Map(chIdx → [count, firstVerse]) }
let chIdx = -1;
const chapterList = [];
for (const b of index.books) {
  for (let c = 1; c <= b.chapters; c++) {
    chIdx++;
    chapterList.push(`${b.code}.${c}`);
    const il = JSON.parse(await readFile(join(APP, `data/il/${b.code}/${c}.json`), 'utf8'));
    for (const [vn, iv] of Object.entries(il.v)) {
      for (const w of iv.w || []) {
        if (w[5] === 'K' || w[5] === 'X') continue;
        const m = /\{([HG]\d+[A-Za-z]?)\}/.exec(w[3]) || /^([HG]\d+[A-Za-z]?)$/.exec(w[3]);
        if (!m) continue;
        const bs = isName(m[1]) ? m[1] : base(m[1]);
        let o = counts.get(bs);
        if (!o) counts.set(bs, (o = { n: 0, ot: 0, nt: 0, verses: new Set(), ch: new Map() }));
        o.n++;
        b.t === 'OT' ? o.ot++ : o.nt++;
        o.verses.add(`${chIdx}.${vn}`);
        const x = o.ch.get(chIdx);
        if (x) x[0]++; else o.ch.set(chIdx, [1, +vn]);
      }
    }
  }
}

// ---------- items ----------
const cands = [];
for (const [bs, o] of counts) {
  const k = lex[bs] ? bs : rep(bs);
  if (!k || NOT_THINGS.has(bs)) continue;
  const cat = category(lex[k].p, k);
  if (!cat) continue;
  const bg = label(k);
  // a title in the plural is a group (фарисеи, садукеи), not a person
  cands.push({ bs, k, cat: cat === 'person' && /^[а-я].*и$/.test(bg) && isName(k) ? 'people' : cat, bg, o });
}
// join Hebrew + Greek: mutual parallels and the very same Bulgarian name (case-sensitive: ГОСПОД ≠ Господ)
const byBase = new Map(cands.map(c => [c.bs, c]));
// best parallel in the other language (first entry): the only candidate for joining
const firstPl = c => base((lex[c.k].pl || [])[0]?.[0] || '');
const sameThing = (c, d) => {
  if (d.bg !== c.bg || base(d.k) === base(c.k)) return false;   // senses of one number = different individuals: never joined
  if (isName(c.k) && isName(d.k)) {
    // names: one person/place under several numbers (Hebrew + Greek, Hebrew + Aramaic, two Greek spellings):
    // same Bulgarian name AND same English identity in the lexicon (Jacob ≠ James, Joshua ≠ Jesus, Judah ≠ Judas)
    return (lex[c.k].g || '') !== '' && lex[c.k].g === lex[d.k].g;
  }
  // things: mutual best parallels with the same Bulgarian word
  return d.cat === c.cat && d.k[0] !== c.k[0] && firstPl(c) === base(d.k) && firstPl(d) === base(c.k);
};
const joined = new Set();
const items = [];
const byLabel = new Map();
for (const c of cands) { if (!byLabel.has(c.bg)) byLabel.set(c.bg, []); byLabel.get(c.bg).push(c); }
for (const c of cands.sort((a, b) => b.o.n - a.o.n)) {
  if (joined.has(c.bs)) continue;
  const group = [c];
  const numbers = new Set([base(c.k)]);
  for (const d of byLabel.get(c.bg)) {
    if (d === c || joined.has(d.bs) || numbers.has(base(d.k))) continue;
    if (group.some(g => sameThing(g, d))) { group.push(d); numbers.add(base(d.k)); }
  }
  group.forEach(g => joined.add(g.bs));
  const ch = new Map(), verses = new Set();
  let n = 0, ot = 0, nt = 0;
  for (const g of group) {
    n += g.o.n; ot += g.o.ot; nt += g.o.nt;
    g.o.verses.forEach(v => verses.add(v));
    for (const [ci, [cnt, fv]] of g.o.ch) { const x = ch.get(ci); if (x) { x[0] += cnt; x[1] = Math.min(x[1], fv); } else ch.set(ci, [cnt, fv]); }
  }
  items.push({ cat: c.cat, bg: c.bg, keys: group.map(g => [g.k, lex[g.k].l, lex[g.k].x || '', g.o.n]), n, ot, nt, v: verses.size, chMap: ch });
}

// keep the leaders of every category, for the whole Bible and for each testament
const KEEP = 60;
const keep = new Set();
for (const cat of ['person', 'place', 'people', 'thing', null]) {
  for (const f of ['n', 'ot', 'nt']) {
    items.filter(i => !cat || i.cat === cat).sort((a, b) => b[f] - a[f]).slice(0, KEEP).forEach(i => keep.add(i));
  }
}
const out = [...keep].sort((a, b) => b.n - a.n).map((i, id) => {
  let prev = 0;
  const ch = [];
  for (const [ci, [cnt, fv]] of [...i.chMap].sort((a, b) => a[0] - b[0])) { ch.push(ci - prev, cnt, fv); prev = ci; }
  return { id, cat: i.cat, bg: i.bg, keys: i.keys, n: i.n, ot: i.ot, nt: i.nt, v: i.v, ch };
});

// ---------- self-check ----------
for (const i of out) {
  let acc = 0, sum = 0;
  for (let j = 0; j < i.ch.length; j += 3) { acc += i.ch[j]; sum += i.ch[j + 1]; if (acc >= chapterList.length) throw new Error(`bad chapter in ${i.bg}`); }
  if (sum !== i.n) throw new Error(`count mismatch for ${i.bg}: ${sum} ≠ ${i.n}`);
  if (i.ot + i.nt !== i.n) throw new Error(`testament mismatch for ${i.bg}`);
  if (/[A-Za-z]/.test(i.bg)) throw new Error(`Latin letters in Bulgarian label: ${i.bg}`);
  if ((i.cat === 'person' || i.cat === 'place') && isName(i.keys[0][0]) && /^[а-я]/.test(i.bg) && !/T$/.test(lex[i.keys[0][0]].p.split(' / ')[0]) && !/^(юг|равнина|река)/.test(i.bg)) throw new Error(`name not capitalized: ${i.bg}`);
}

// the same name for different individuals: add where each is first mentioned
const dup = new Map();
for (const i of out) dup.set(i.bg, (dup.get(i.bg) || 0) + 1);
const BK = Object.fromEntries(index.books.map(b => [b.code, b.abbr || b.name]));
for (const i of out) if (dup.get(i.bg) > 1 && isName(i.keys[0][0])) {
  const [code, c] = chapterList[i.ch[0]].split('.');
  i.where = `${BK[code]} ${c}:${i.ch[2]}`;
}
const json = JSON.stringify({ cats: { person: 'Личности', place: 'Места', people: 'Народи и групи', thing: 'Неща и понятия' }, chapters: chapterList.length, items: out });
await writeFile(join(APP, 'data/top.json'), json);
const swFile = join(APP, 'sw.js');
const sw = await readFile(swFile, 'utf8');
const ver = 'build-' + createHash('sha1').update(sw.match(/const VERSION = '([^']+)'/)[1]).update(json).digest('hex').slice(0, 10);
await writeFile(swFile, sw.replace(/const VERSION = '[^']+'/, `const VERSION = '${ver}'`));

const show = cat => out.filter(i => !cat || i.cat === cat).slice(0, 14).map(i => `${i.bg}${i.where ? ' [' + i.where + ']' : ''} ${i.n}${i.keys.length > 1 ? ' (' + i.keys.map(k => k[1]).join('+') + ')' : ''}`).join(' · ');
console.log('ALL   ', show(null));
console.log('PEOPLE', show('person'));
console.log('PLACES', show('place'));
console.log('PEOPLES', show('people'));
console.log('THINGS', show('thing'));
console.log({ items: out.length, bytes: json.length, sw: ver });
