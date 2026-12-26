// Builds the interlinear data:
//   app/data/il/<Book>/<chapter>.json  – original words per verse + alignment
//                                         of every Veren word to an original word
//   app/data/lex/<H|G><bucket>.json      – lexicon (Bulgarian glosses learned from
//                                         the alignment + English lexicon data)
//
// Sources (CC BY 4.0, Tyndale House / STEPBible.org): TAHOT, TAGNT, TBESH, TBESG.
// Strong's dictionaries (public domain, OpenScriptures).
// The Veren text is only READ from app/data/veren/.
//
// usage: node tools/build-interlinear.mjs <dir-with-source-files>
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readTAHOT, readTAGNT } from './sources.mjs';
import { tokenize, verseText } from '../app/js/tokenize.js';
import { loadMorph } from './morph-bg.mjs';
import { repairLinks, loadMeanings } from './repair-links.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = resolve(process.argv[2] || join(ROOT, 'tools', 'src'));
const VEREN = join(ROOT, 'app', 'data', 'veren');
const OUT_IL = join(ROOT, 'app', 'data', 'il');
const OUT_LEX = join(ROOT, 'app', 'data', 'lex');
const t0 = Date.now();
const log = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1)}s]`, ...a);

// ---------- 1. Veren verses ----------
const index = JSON.parse(readFileSync(join(VEREN, 'index.json'), 'utf8'));
const verses = []; // { ref, book, c, v, toks: [lowercased words] }
const byRef = new Map();
for (const b of index.books) {
  for (let c = 1; c <= b.chapters; c++) {
    const ch = JSON.parse(readFileSync(join(VEREN, b.code, c + '.json'), 'utf8'));
    for (const v of ch.v) {
      const raw = tokenize(verseText(v.s)).map(t => t.w);
      const toks = raw.map(w => w.toLowerCase());
      const rec = { ref: `${b.code}.${c}.${v.n}`, book: b.code, t: b.t, c, v: v.n, toks, raw, src: [] };
      verses.push(rec);
      byRef.set(rec.ref, rec);
    }
  }
}
log('veren verses', verses.length);

// ---------- 2. original words, mapped to Veren references ----------
// Veren follows KJV versification, except 1 Samuel 24 which follows the Hebrew.
const HEBREW_NUMBERED = new Set(['1Sa.24']);
// Verses whose order in Veren follows the critical text, not the KJV (found by tools/check-berean.mjs):
// Php 1:16 „от любов“ / 1:17 „от партизанщина“ – the KJV has these two verses the other way round.
const VERSE_SWAP = new Map([['Php.1.16', 'Php.1.17'], ['Php.1.17', 'Php.1.16']]);
function targetRef(b, c, v, alt) {
  let ref;
  if (alt.p && HEBREW_NUMBERED.has(`${b}.${alt.p[0]}`)) ref = `${b}.${alt.p[0]}.${alt.p[1]}`;
  else if (alt.k) ref = `${b}.${alt.k[0] ?? c}.${alt.k[1]}`;
  else ref = `${b}.${c}.${v}`;
  return VERSE_SWAP.get(ref) || ref;
}
let unplaced = 0;
const heb = readTAHOT(SRC), grk = readTAGNT(SRC);
log('source verses', heb.length, grk.length);

const cleanStrong = s => s.replace(/[{}]/g, '');
for (const vs of heb) {
  for (const w of vs.words) {
    const rec = byRef.get(targetRef(vs.b, vs.c, vs.v, w.alt));
    if (!rec) { unplaced++; continue; }
    // segments: "H9003/{H7225G}" ; trailing punctuation after "\" (maqaf, sof pasuq…)
    const stSegs = w.st.split('/').map(s => s.split('\\')[0]);
    const main = stSegs.findIndex(s => s.startsWith('{'));
    rec.src.push({
      lang: w.mo.startsWith('A') ? 'A' : 'H',
      w: w.w, tr: w.tr, en: w.en, st: w.st, mo: w.mo,
      segs: stSegs.map(cleanStrong),
      main: main < 0 ? 0 : main,
      // X = words supplied from the Septuagint (BHS/BHK apparatus); not in the Masoretic text
      flag: /^X/.test(w.type) ? 'X' : '',
    });
  }
}
for (const vs of grk) {
  for (const w of vs.words) {
    const rec = byRef.get(targetRef(vs.b, vs.c, vs.v, w.alt));
    if (!rec) { unplaced++; continue; }
    const t = w.type;
    const flag = /N|n/.test(t) && /K|k/.test(t) ? '' : /K|k/.test(t) ? 'K' : 'N';
    rec.src.push({
      lang: 'G', w: w.w, tr: w.tr, en: w.en, st: w.st, mo: w.mo, lemma: w.lemma,
      sub: w.sub, flag, segs: [w.st], main: 0,
    });
  }
}
log('unplaced source words', unplaced);

// ---------- 3. vocabularies ----------
// Bulgarian: lowercase + crude stem (first 5 letters) to pool inflected forms.
const stem = w => (w.length <= 5 ? w : w.slice(0, 5));
// Original: Strong's number without disambiguation letter, e.g. H7225G → H7225.
const baseStrong = s => s.replace(/^([HG])0*(\d+).*$/, '$1$2');

const F = new Map([['<null>', 0]]), E = new Map([['<null>', 0]]);
const id = (m, k) => { let x = m.get(k); if (x === undefined) { x = m.size; m.set(k, x); } return x; };
for (const rec of verses) {
  rec.f = Int32Array.from(rec.toks, w => id(F, stem(w)));
  rec.e = []; rec.eWord = []; rec.eSeg = [];
  rec.src.forEach((w, wi) => w.segs.forEach((s, si) => {
    if (!s) return;
    rec.e.push(id(E, baseStrong(s))); rec.eWord.push(wi); rec.eSeg.push(si);
  }));
  rec.e = Int32Array.from(rec.e);
}
log('vocab bg', F.size, 'orig', E.size);

// ---------- 4. pair table ----------
const pairIndex = new Map();
const pairE = [], pairF = [];
const pid = (e, f) => {
  const k = e * 4194304 + f;
  let x = pairIndex.get(k);
  if (x === undefined) { x = pairE.length; pairIndex.set(k, x); pairE.push(e); pairF.push(f); }
  return x;
};
for (const rec of verses) {
  const I = rec.e.length, J = rec.f.length;
  if (!I || !J) continue;
  const m = new Int32Array(I * J);
  for (let i = 0; i < I; i++) for (let j = 0; j < J; j++) m[i * J + j] = pid(rec.e[i], rec.f[j]);
  rec.pm = m;
  rec.nullE = Int32Array.from(rec.f, f => pid(0, f)); // NULL source → bg word (direction A)
  rec.nullF = Int32Array.from(rec.e, e => pid(e, 0)); // orig word → NULL bg (direction B)
}
const P = pairE.length;
const PE = Int32Array.from(pairE), PF = Int32Array.from(pairF);
pairIndex.clear();
log('pairs', P);

// diagonal prior (fast_align style)
const LAMBDA = 2.5, P_NULL = 0.08;
const diag = (i, I, j, J) => Math.exp(-LAMBDA * Math.abs((i + 0.5) / I - (j + 0.5) / J));

// tA[p] = t(f | e)   (bg word given original), tB[p] = t(e | f)
const tA = new Float64Array(P).fill(1), tB = new Float64Array(P).fill(1);
const cnt = new Float64Array(P);
const totE = new Float64Array(E.size), totF = new Float64Array(F.size);

function emA() {
  cnt.fill(0); totE.fill(0);
  for (const rec of verses) {
    if (!rec.pm) continue;
    const I = rec.e.length, J = rec.f.length, m = rec.pm;
    for (let j = 0; j < J; j++) {
      let den = P_NULL * tA[rec.nullE[j]];
      for (let i = 0; i < I; i++) den += tA[m[i * J + j]] * diag(i, I, j, J);
      let c = P_NULL * tA[rec.nullE[j]] / den;
      cnt[rec.nullE[j]] += c;
      for (let i = 0; i < I; i++) {
        const p = m[i * J + j];
        c = tA[p] * diag(i, I, j, J) / den;
        cnt[p] += c;
      }
    }
  }
  for (let p = 0; p < P; p++) totE[PE[p]] += cnt[p];
  for (let p = 0; p < P; p++) if (PF[p] !== 0) tA[p] = totE[PE[p]] ? cnt[p] / totE[PE[p]] : 0;
}
function emB() {
  cnt.fill(0); totF.fill(0);
  for (const rec of verses) {
    if (!rec.pm) continue;
    const I = rec.e.length, J = rec.f.length, m = rec.pm;
    for (let i = 0; i < I; i++) {
      let den = P_NULL * tB[rec.nullF[i]];
      for (let j = 0; j < J; j++) den += tB[m[i * J + j]] * diag(i, I, j, J);
      cnt[rec.nullF[i]] += P_NULL * tB[rec.nullF[i]] / den;
      for (let j = 0; j < J; j++) {
        const p = m[i * J + j];
        cnt[p] += tB[p] * diag(i, I, j, J) / den;
      }
    }
  }
  for (let p = 0; p < P; p++) totF[PF[p]] += cnt[p];
  for (let p = 0; p < P; p++) if (PE[p] !== 0) tB[p] = totF[PF[p]] ? cnt[p] / totF[PF[p]] : 0;
}
const ITER = 6;
for (let it = 0; it < ITER; it++) { emA(); emB(); log('EM iteration', it + 1); }

// ---------- 5. decode: each Bulgarian word → one original morpheme ----------
const MIN_SCORE = 0.02;
let aligned = 0, total = 0;
for (const rec of verses) {
  const J = rec.f.length;
  rec.a = new Array(J).fill(-1);
  rec.sc = new Array(J).fill(0);
  if (!rec.pm) { total += J; continue; }
  const I = rec.e.length, m = rec.pm;
  // posterior A: for each j over i (+null)
  const postA = new Float64Array(I * J), postB = new Float64Array(I * J);
  for (let j = 0; j < J; j++) {
    let den = P_NULL * tA[rec.nullE[j]];
    for (let i = 0; i < I; i++) den += tA[m[i * J + j]] * diag(i, I, j, J);
    for (let i = 0; i < I; i++) postA[i * J + j] = tA[m[i * J + j]] * diag(i, I, j, J) / den;
  }
  for (let i = 0; i < I; i++) {
    let den = P_NULL * tB[rec.nullF[i]];
    for (let j = 0; j < J; j++) den += tB[m[i * J + j]] * diag(i, I, j, J);
    for (let j = 0; j < J; j++) postB[i * J + j] = tB[m[i * J + j]] * diag(i, I, j, J) / den;
  }
  for (let j = 0; j < J; j++) {
    let best = -1, bs = 0;
    for (let i = 0; i < I; i++) {
      const s = Math.sqrt(postA[i * J + j] * postB[i * J + j]);
      if (s > bs) { bs = s; best = i; }
    }
    total++;
    if (best >= 0 && bs >= MIN_SCORE) {
      rec.a[j] = rec.eWord[best] * 8 + Math.min(7, rec.eSeg[best]);
      rec.sc[j] = bs;
      aligned++;
    }
  }
}
log(`aligned ${aligned}/${total} Bulgarian words (${(100 * aligned / total).toFixed(1)}%)`);

// Bulgarian verbal clitics belong to the verb next to them (се/си reflexive,
// да/ще/би mood & future markers). If the statistics attached one to a noun
// or left it unaligned, move it to the adjacent verb.
const segCode = (w, si) => {
  if (w.lang === 'G') return w.mo || '';
  const m = (w.mo || '').split('/')[si] || '';
  return si === 0 ? m.slice(1) : m;
};
const isVerb = (w, si) => (w.lang === 'G' ? /^V-/ : /^V/).test(segCode(w, si));
const isNominal = (w, si) => (w.lang === 'G' ? /^(N|A)-/ : /^(N|A)/).test(segCode(w, si));
// links that contradict the hand-written meanings of the words (see repair-links.mjs); the less certain ones
// get a low score, so that the app says the link may be inaccurate
{
  const isContent = (w, si) => isVerb(w, si) || isNominal(w, si);
  const isName = (w, si) => (w.lang === 'G' ? /^N-.*-[LPT]G?$/ : /^Np/).test(segCode(w, si));
  const list = verses.map(rec => ({ rec, toks: rec.toks, caps: rec.raw.map(w => /^[А-Я]/.test(w)), a: rec.a, words: rec.src.map(w => ({ keys: w.segs, main: w.main, content: isContent(w, w.main), name: isName(w, w.main) })) }));
  const changes = ['OT', 'NT'].flatMap(t => repairLinks(list.filter(v => v.rec.t === t), loadMeanings(join(ROOT, 'tools', 'bg-lex')), loadMeanings(join(ROOT, 'tools', 'bg-lex'), true)));
  const why = {};
  for (const c of changes) { c.v.rec.sc[c.j] = c.why === 'dict' || c.why === 'same' || c.why === 'free' ? 0.5 : 0.05; why[c.why] = (why[c.why] || 0) + 1; }
  log('links repaired:', JSON.stringify(why));
}
const CL_NEXT = new Set(['да', 'ще', 'би']), CL_ADJ = new Set(['се', 'си']);
let moved = 0;
for (const rec of verses) {
  rec.toks.forEach((t, j) => {
    if (!CL_NEXT.has(t) && !CL_ADJ.has(t)) return;
    const x = rec.a[j];
    if (x >= 0 && !isNominal(rec.src[x >> 3], x & 7)) return;
    const cand = CL_NEXT.has(t) ? [j + 1, j + 2] : [j - 1, j + 1, j + 2];
    for (const k of cand) {
      const y = rec.a[k];
      if (y == null || y < 0) continue;
      if (isVerb(rec.src[y >> 3], y & 7)) { rec.a[j] = y; rec.sc[j] = Math.min(rec.sc[k], 0.5); moved++; break; }
    }
  });
}
log('clitics re-attached to verbs:', moved);

// ---------- 6. Bulgarian glosses per Strong's (learned from Veren) ----------
const bgCount = new Map(); // dStrong → Map(surface → n)
for (const rec of verses) {
  rec.a.forEach((x, j) => {
    if (x < 0) return;
    const w = rec.src[x >> 3];
    const s = w.segs[x & 7];
    if (!s) return;
    const key = s;
    let mm = bgCount.get(key);
    if (!mm) bgCount.set(key, (mm = new Map()));
    const surf = rec.raw[j];
    mm.set(surf, (mm.get(surf) || 0) + 1);
  });
}



// ---------- 7. write interlinear chapters ----------
if (existsSync(OUT_IL)) rmSync(OUT_IL, { recursive: true });
const morphUsed = new Set();
const occ = new Map(); // dStrong → occurrences (as main word)
const chapters = new Map();
for (const rec of verses) {
  const key = `${rec.book}/${rec.c}`;
  let ch = chapters.get(key);
  if (!ch) chapters.set(key, (ch = { b: rec.book, c: rec.c, l: rec.t === 'OT' ? 'he' : 'gr', v: {} }));
  const words = rec.src.map(w => {
    w.segs.forEach((s, i) => { if (s && (i === w.main || w.segs.length === 1)) occ.set(s, (occ.get(s) || 0) + 1); });
    if (w.lang === 'G') {
      morphUsed.add(w.mo);
      return w.flag ? [w.w, w.tr, w.en, w.st, w.mo, w.flag] : [w.w, w.tr, w.en, w.st, w.mo];
    }
    const segsMo = w.mo.split('/');
    const lang = segsMo[0][0];
    segsMo.forEach((m, i) => morphUsed.add(i === 0 ? m : lang + m));
    const st = w.st.split('/').map(s => s.split('\\')[0]).join('/');
    const out = [w.w.replace(/\\/g, ''), w.tr, w.en, st, w.mo];
    if (w.flag) out.push(w.flag);
    return out;
  });
  const o = { w: words, a: rec.a };
  const lc = [];
  rec.sc.forEach((s, j) => { if (rec.a[j] >= 0 && s < 0.12) lc.push(j); });
  if (lc.length) o.lc = lc;
  ch.v[rec.v] = o;
}
for (const ch of chapters.values()) {
  mkdirSync(join(OUT_IL, ch.b), { recursive: true });
  writeFileSync(join(OUT_IL, ch.b, ch.c + '.json'), JSON.stringify(ch));
}
log('interlinear chapter files', chapters.size);

// ---------- 8. morphology (Bulgarian) ----------
const morphAll = loadMorph(SRC);
const morph = {};
const missingMorph = [];
for (const m of morphUsed) {
  if (morphAll.has(m)) morph[m] = morphAll.get(m);
  else missingMorph.push(m);
}

// ---------- 9. lexicon ----------
const sanitize = html => {
  const keep = [];
  let s = html
    .replace(/<ref=['"][^'"]*['"]>(.*?)<\/ref>/gi, '$1')
    .replace(/<\s*(\/?)\s*(b|i|br)\s*\/?\s*>/gi, (_, sl, t) => { keep.push(`<${sl}${t.toLowerCase()}>`); return `\u0000${keep.length - 1}\u0000`; })
    .replace(/<[^>]*>/g, '')
    .replace(/</g, '&lt;').replace(/>/g, '&gt;');
  s = s.replace(/\u0000(\d+)\u0000/g, (_, n) => keep[+n]);
  return s.replace(/(<br>\s*){3,}/g, '<br><br>').trim();
};
function readTBES(file) {
  const out = new Map();
  for (const line of readFileSync(join(SRC, file), 'utf8').split(/\r?\n/)) {
    const c = line.split('\t');
    if (!/^[HG]\d/.test(c[0] || '')) continue;
    const key = (c[1] || '').split(/\s/)[0];
    if (!key || out.has(key)) continue;
    out.set(key, { l: c[3], x: c[4], p: c[5], g: c[6], m: sanitize(c[7] || '') });
  }
  return out;
}
const tbes = new Map([...readTBES('tbesh.txt'), ...readTBES('tbesg.txt')]);
const readStrongsJs = f => {
  const t = readFileSync(join(SRC, f), 'utf8');
  return JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1));
};
const strongs = { ...readStrongsJs('strongs-hebrew.js'), ...readStrongsJs('strongs-greek.js') };

// Bulgarian function words: never shown as the translation of a content word.
const BG_STOP = new Set(('на се да ще е и а в във с със по от за до при към не че като който която което които ' +
  'това този тази тези онзи онова си му ги го им й ѝ ми ти те ме ни ви нас вас него нея тях мен теб ' +
  'той тя то ние вие аз бе беше са съм сме сте си са бяха бъде бъдат бил била били было ли ето но или пък ' +
  'свой своя своята своето своите мой моя моята моето моите твой твоя твоята твоето твоите негов неговия ' +
  'неговата неговото неговите неин нейния нейната нейното нейните наш нашия нашата нашето нашите ваш вашия ' +
  'вашата вашето вашите техен техния тяхната тяхното техните кое кой коя кои какво както когато където').split(' '));
// Particles/markers that have no Bulgarian equivalent: no gloss list.
const NO_GLOSS = new Set(['H0853', 'H9009', 'H9014', 'H9015', 'H9016', 'G3588']);
function bgGloss(map, key, pos) {
  const content = /^[HAG]:(N|V|A)/.test(pos || '') && !/^H9/.test(key);
  const groups = new Map();
  let total = 0;
  for (const [w, n] of map) {
    total += n;
    if (content && BG_STOP.has(w.toLowerCase())) continue;
    const k = stem(w.toLowerCase());
    let g = groups.get(k);
    if (!g) groups.set(k, (g = { n: 0, best: w, bestN: 0 }));
    g.n += n;
    if (n > g.bestN) { g.best = w; g.bestN = n; }
  }
  const min = total >= 20 ? Math.max(2, total * 0.02) : 1;
  return [...groups.values()].sort((a, b) => b.n - a.n)
    .filter((g, i) => i === 0 || g.n >= min).slice(0, 6).map(g => [g.best, g.n]);
}

const keys = new Set([...occ.keys(), ...bgCount.keys()]);
const lex = new Map(); // bucket → {}
let noLex = 0;
for (const k of keys) {
  const t = tbes.get(k) || tbes.get(k.replace(/[A-Z]$/, '')) || tbes.get(k + 'A') || tbes.get(k + 'G');
  const base = k.replace(/^([HG])0*(\d+).*$/, '$1$2');
  const s = strongs[base];
  if (!t && !s) noLex++;
  const e = {};
  if (t) { e.l = t.l; e.x = t.x; e.p = t.p; e.g = t.g; if (t.m) e.m = t.m; }
  if (s) {
    if (!e.l) e.l = s.lemma;
    e.xs = s.xlit || s.translit; if (s.pron) e.pr = s.pron;
    if (s.derivation) e.d = s.derivation.trim();
    if (s.strongs_def) e.s = s.strongs_def.trim();
    if (s.kjv_def) e.k = s.kjv_def.trim();
  }
  if (bgCount.has(k) && !NO_GLOSS.has(k)) e.b = bgGloss(bgCount.get(k), k, e.p);
  if (occ.has(k)) e.n = occ.get(k);
  const num = parseInt(k.slice(1), 10);
  const bucket = `${k[0]}${Math.floor(num / 100)}`;
  if (!lex.has(bucket)) lex.set(bucket, {});
  lex.get(bucket)[k] = e;
}
if (existsSync(OUT_LEX)) rmSync(OUT_LEX, { recursive: true });
mkdirSync(OUT_LEX, { recursive: true });
for (const [bk, obj] of lex) writeFileSync(join(OUT_LEX, bk + '.json'), JSON.stringify(obj));
writeFileSync(join(ROOT, 'app', 'data', 'morph.json'), JSON.stringify(morph));
log('lexicon entries', keys.size, 'in', lex.size, 'files; without lexicon data:', noLex);
log('morph codes', Object.keys(morph).length, 'missing', missingMorph.length, missingMorph.slice(0, 15).join(' '));


// ---------- 9b. concordance: lemma (dStrong) → every location ----------
// Location packed into one integer: ((book*256 + chapter)*256 + verse)*256 + wordIndex,
// sorted and delta-encoded. Prefix/suffix morphemes (H90xx) are left out.
const OUT_CONC = join(ROOT, 'app', 'data', 'conc');
const bookIdx = new Map(index.books.map((b, i) => [b.code, i]));
const conc = new Map();
let maxWi = 0;
for (const rec of verses) {
  const bi = bookIdx.get(rec.book);
  rec.src.forEach((w, wi) => {
    maxWi = Math.max(maxWi, wi);
    const seen = new Set();
    w.segs.forEach(s => {
      if (!s || /^H9\d\d\d/.test(s) || seen.has(s)) return;
      seen.add(s);
      if (!conc.has(s)) conc.set(s, []);
      conc.get(s).push(((bi * 256 + rec.c) * 256 + rec.v) * 256 + Math.min(wi, 255));
    });
  });
}
if (existsSync(OUT_CONC)) rmSync(OUT_CONC, { recursive: true });
mkdirSync(OUT_CONC, { recursive: true });
const concB = new Map();
for (const [k, list] of conc) {
  list.sort((a, b) => a - b);
  const d = list.map((x, i) => (i ? x - list[i - 1] : x));
  const bucket = `${k[0]}${Math.floor(parseInt(k.slice(1), 10) / 100)}`;
  if (!concB.has(bucket)) concB.set(bucket, {});
  concB.get(bucket)[k] = d;
}
for (const [bk, obj] of concB) writeFileSync(join(OUT_CONC, bk + '.json'), JSON.stringify(obj));
log('concordance lemmas', conc.size, 'files', concB.size, 'max word index', maxWi);

// ---------- 10. stamp a build id into the service worker (refreshes offline caches) ----------
const buildId = createHash('sha1').update(String(Date.now())).digest('hex').slice(0, 10);
const swPath = join(ROOT, 'app', 'sw.js');
writeFileSync(swPath, readFileSync(swPath, 'utf8').replace(/const VERSION = '[^']*';/, `const VERSION = 'build-${buildId}';`));
log('service worker version', buildId);
