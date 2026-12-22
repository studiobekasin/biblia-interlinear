#!/usr/bin/env node
// Old Testament ↔ New Testament word parallels, for Анализи.
//
// For each Hebrew/Aramaic lemma, finds the Greek lemma(s) that stand for it,
// and the reverse. Three kinds of evidence, strongest first:
//   orig – the Greek word is the Hebrew word itself (Strong's "of Hebrew origin (H85)": names, амин, алилуя…)
//   lxx  – Abbott-Smith's Greek lexicon says the Septuagint (Greek OT) uses this Greek word
//          for that Hebrew word ("[in LXX chiefly for רֵאשִׁית …]"): a translation made by
//          Jews of the time, i.e. the bridge the New Testament writers themselves used
//   bg   – Veren renders both words the same way (used to confirm and rank, and alone only when strong)
// Writes `pl: [[key, score, src], …]` (best first, at most 3) into every lex entry.
// Run after build-interlinear and build-bg-lex:  node tools/build-parallels.mjs

import { readFile, writeFile, readdir } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const LEX = join(ROOT, 'app/data/lex');

const files = (await readdir(LEX)).filter(f => f.endsWith('.json')).sort();
const buckets = {};
const lex = {};
for (const f of files) {
  buckets[f] = JSON.parse(await readFile(join(LEX, f), 'utf8'));
  Object.assign(lex, buckets[f]);
}
const keys = Object.keys(lex);
const HEB = keys.filter(k => k[0] === 'H' && !/^H9\d{3}/.test(k));
const GRK = keys.filter(k => k[0] === 'G');

// ---------- word classes ----------
function cls(k) {
  let p = (lex[k].p || '').replace(/^[HG]:/, '');
  if (k[0] === 'H') p = p.replace(/^A:/, '');          // Aramaic marker
  if (/^N:/.test(p)) return 'P';                       // proper name
  if (/^V/.test(p)) return 'V';
  if (/^N|^A(?![a-z])|^A-/.test(p)) return 'N';        // nouns and adjectives together
  return 'X';
}
const compatible = (a, b) => a === b || (a !== 'P' && b !== 'P' && a !== 'V' && b !== 'V');

// ---------- Hebrew spelling skeleton (no vowels, final letters normalised) ----------
const FINAL = { 'ך': 'כ', 'ם': 'מ', 'ן': 'נ', 'ף': 'פ', 'ץ': 'צ' };
const skel = s => (s || '').replace(/[\u0591-\u05C7\u05BE\u200d]/g, '').replace(/[ךםןףץ]/g, c => FINAL[c]).replace(/[^\u05D0-\u05EA]/g, '');
const bySkel = new Map();
for (const k of HEB) {
  const s = skel(lex[k].l);
  if (!s) continue;
  if (!bySkel.has(s)) bySkel.set(s, []);
  bySkel.get(s).push(k);
}

// ---------- Bulgarian rendering vectors ----------
const STOP = new Set('и а но на в във от за се да не че ще е с със по към до като кой кои кое която които който му им ги си ти ми я го те той тя то бъде са бяха беше бях съм сме сте си са ли би ни ви нас вас тях него нея нему ето там тук тогава така това този тази тези онзи онова при пред над под през между след без още вече само много всеки всички всичко'.split(' '));
const stem = w => w.toLowerCase().replace(/[^а-яѝ-]/g, '').slice(0, 5);
function vec(k) {
  const m = new Map();
  let tot = 0;
  for (const [w, n] of lex[k].b || []) {
    const lw = w.toLowerCase();
    if (STOP.has(lw)) continue;
    const s = stem(lw);
    if (s.length < 2) continue;
    m.set(s, (m.get(s) || 0) + n);
    tot += n;
  }
  for (const [s, n] of m) m.set(s, n / (tot || 1));
  return m;
}
const V = new Map(keys.map(k => [k, vec(k)]));
const norm = new Map([...V].map(([k, m]) => [k, Math.sqrt([...m.values()].reduce((a, x) => a + x * x, 0)) || 1]));
function cos(a, b) {
  const A = V.get(a), B = V.get(b);
  let d = 0;
  for (const [s, x] of A) { const y = B.get(s); if (y) d += x * y; }
  return d / (norm.get(a) * norm.get(b));
}
// stem → Greek keys, to find Bulgarian-only candidates fast
const gByStem = new Map();
for (const g of GRK) for (const s of V.get(g).keys()) { if (!gByStem.has(s)) gByStem.set(s, []); gByStem.get(s).push(g); }

// ---------- evidence ----------
const ev = new Map();                     // `${h}|${g}` → { lxx, orig }
const E = (h, g) => { const id = h + '|' + g; if (!ev.has(id)) ev.set(id, { h, g, lxx: 0, orig: 0 }); return ev.get(id); };

for (const g of GRK) {
  const L = lex[g];
  // "of Hebrew origin (H085)" / "(H01893)"
  for (const m of (L.d || '').matchAll(/Hebrew origin[^;]*?\(H0*(\d+)\)/gi)) {
    const base = 'H' + m[1].padStart(4, '0');
    for (const h of HEB.filter(k => k.replace(/[A-Za-z]$/, '') === base)) E(h, g).orig = 1;
  }
  // Abbott-Smith: "[in LXX chiefly for X, also for Y, etc. ;]" or "[in LXX: Job.28:3 (X), … ;]"
  const lx = /\[in LXX([^\]]*)\]/.exec(L.m || '');
  if (!lx) continue;
  const txt = lx[1];
  const perVerse = /^\s*:/.test(txt);
  const heb = [...txt.matchAll(/[\u05D0-\u05EA][\u0591-\u05C7\u05D0-\u05EA]*/g)].map(x => skel(x[0]));
  const uniq = [...new Set(heb)];
  uniq.forEach((s, i) => {
    const hs = bySkel.get(s);
    if (!hs) return;
    let w = perVerse ? 0.45 : Math.max(0.5, 1 - 0.15 * i);
    if (!perVerse && i === 0 && /chiefly|freq|very frequently/.test(txt.slice(0, txt.indexOf(s) + 1 || 60))) w = 1;
    for (const h of hs) { const e = E(h, g); e.lxx = Math.max(e.lxx, w); e.amb = hs.length; }
  });
}
// a Hebrew word derived from a word the LXX renders with g ("from the same as H7218")
const lxxOf = new Map();                  // h → [{ g, lxx }]
for (const e of ev.values()) if (e.lxx) { if (!lxxOf.has(e.h)) lxxOf.set(e.h, []); lxxOf.get(e.h).push(e); }
for (const h of HEB) {
  for (const m of (lex[h].d || '').matchAll(/H0*(\d+)/g)) {
    const base = 'H' + m[1].padStart(4, '0');
    for (const src of HEB.filter(k => k.replace(/[A-Za-z]$/, '') === base && k !== h)) {
      for (const e of lxxOf.get(src) || []) { const d = E(h, e.g); d.der = Math.max(d.der || 0, e.lxx * 0.5); }
    }
  }
}
// Bulgarian-only candidates
for (const h of HEB) {
  const seen = new Set();
  for (const s of V.get(h).keys()) for (const g of gByStem.get(s) || []) {
    if (seen.has(g)) continue;
    seen.add(g);
    E(h, g);
  }
}

// ---------- score ----------
const scored = [];
for (const e of ev.values()) {
  const ch = cls(e.h), cg = cls(e.g);
  const lexical = e.orig || e.lxx || e.der;
  if (lexical ? (ch === 'V') !== (cg === 'V') : !compatible(ch, cg)) continue;
  const c = cos(e.h, e.g);
  let s;
  if (e.orig) s = 1.2 + c;
  else if (e.lxx) {
    if (c === 0 && (e.amb || 1) > 1) continue;              // homograph with no confirmation
    s = 0.55 * e.lxx + 0.6 * c + (c === 0 ? -0.1 : 0);
  } else if (e.der) {
    if (c < 0.4) continue;
    s = 0.55 * e.der + 0.6 * c;
  } else {
    if (c < 0.55 || ch === 'X' || cg === 'X') continue;       // Bulgarian alone: only strong matches of real words
    if (ch === 'P' && c < 0.8) continue;
    s = 0.6 * c - 0.05;
  }
  if (s < 0.3) continue;
  scored.push({ ...e, c, s, src: e.orig ? 'orig' : e.lxx || e.der ? 'lxx' : 'bg' });
}
const baseOf = k => k.replace(/[A-Za-z]$/, '');
// Veren's usual renderings (up to 3, comma-separated; the first is the chip label), else the start of the Bulgarian meaning
const label = k => (lex[k].b?.length ? lex[k].b.slice(0, 3).map(x => x[0]) : [(lex[k].bg || '').split(/[;,–(]/)[0].trim() || lex[k].g || '']).join(',');
const top = (side, other) => {
  const m = new Map();
  for (const r of scored) { if (!m.has(r[side])) m.set(r[side], []); m.get(r[side]).push(r); }
  for (const [k, list] of m) {
    list.sort((a, b) => b.s - a.s || (lex[b[other]].n || 0) - (lex[a[other]].n || 0));
    // names spelled the same ("orig") score highest; rank the translation equivalents among themselves
    const best = (list.find(r => r.src !== 'orig') || list[0]).s;
    // several senses of one lemma qualify → one entry for the whole lemma (plain Strong's number)
    const groups = new Map();
    for (const r of list.filter(r => r.s >= best * 0.5)) {
      const b = baseOf(r[other]);
      if (!groups.has(b)) groups.set(b, []);
      groups.get(b).push(r);
    }
    const out = [...groups.values()].slice(0, 3).map(g => {
      const rep = g.reduce((a, r) => ((lex[r[other]].n || 0) > (lex[a[other]].n || 0) ? r : a), g[0]);
      const key = g.length > 1 ? baseOf(rep[other]) : rep[other];
      const n = g.length > 1 ? Object.keys(lex).filter(x => baseOf(x) === key).reduce((a, x) => a + (lex[x].n || 0), 0) : lex[rep[other]].n || 0;
      return [key, +g[0].s.toFixed(2), g[0].src, lex[rep[other]].l, lex[rep[other]].x || '', label(rep[other]), n];
    });
    m.set(k, out);
  }
  return m;
};
const forH = top('h', 'g'), forG = top('g', 'h');

// ---------- write ----------
const hash = createHash('sha1');
let withPl = { H: 0, G: 0 };
for (const f of files) {
  const B = buckets[f];
  for (const [k, e] of Object.entries(B)) {
    delete e.pl;
    const pl = (k[0] === 'H' ? forH : forG).get(k);
    if (pl?.length) { e.pl = pl; withPl[k[0]]++; }
  }
  const out = JSON.stringify(B);
  hash.update(out);
  await writeFile(join(LEX, f), out);
}
const swFile = join(ROOT, 'app/sw.js');
const sw = await readFile(swFile, 'utf8');
const ver = 'build-' + createHash('sha1').update(sw.match(/const VERSION = '([^']+)'/)[1]).update(hash.digest('hex')).digest('hex').slice(0, 10);
await writeFile(swFile, sw.replace(/const VERSION = '[^']+'/, `const VERSION = '${ver}'`));

if (process.argv.includes('--show')) {
  for (const k of process.argv.slice(2).filter(a => /^[HG]\d/.test(a))) {
    const pl = (k[0] === 'H' ? forH : forG).get(k) || [];
    console.log(k, lex[k]?.l, lex[k]?.g, '→', pl.map(([x, s, src, l, , bg, n]) => `${l} ${x} ${bg} ×${n} (${s} ${src})`).join(' | '));
  }
}
console.log({ hebrewWithParallel: withPl.H, greekWithParallel: withPl.G, sw: ver });
