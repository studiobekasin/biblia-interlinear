// Repairs word links the statistics got wrong. The aligner gives every Bulgarian word its best original
// word on its own, so a rare original word can collect the translation of its neighbours: in Mat 6:19 both
// „молец“ and „ръжда“ hung on σής (moth) while βρῶσις (rust) had nothing; in 1Co 6:9 „малакийците“ hung on
// ἀρσενοκοῖται, because Veren names the two groups in the other order than the Greek.
// Evidence used here is independent of the statistics: the Bulgarian meanings written by hand from the
// Hebrew/Greek lexicons (tools/bg-lex/*.tsv).
//   dict – the word does not fit the meaning of its original word, but fits another one of the verse
//   same – one lemma stands several times in the verse; its renderings are shared out in order
//   rest – two different words on one original word, one of them fits it; the other goes to an empty neighbour it
//          often stands together with elsewhere
//   free – the word hangs on nothing although the verse has an unused original word that it fits by meaning or by use
//   order – the same for words found once or twice, by word order only (marked as uncertain in the app)
// Only links are changed, never the Veren text.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

export const STOP = new Set(('на се си да ще би е и а в във с със по от за до при към не ни че като който която които което чийто чиято чиито ' +
  'това този тази тези тоя тая онзи онази онова онези ония такъв такава такова такива му ги го им й ѝ ми ти те ме ви нас вас него нея тях мен мене теб тебе себе ' +
  'той тя то ние вие аз бе беше бях са съм сме сте си бяха бъде бъда бъдат бъдете бил била били било няма нека ли ето но или пък нито нито пак ' +
  'свой своя своята своето своите мой моя моята моето моите твой твоя твоята твоето твоите негов негова негово негови неговия неговият неговата неговото неговите ' +
  'неин нейна нейно нейни нейния нейният нейната нейното нейните наш наша наше наши нашия нашият нашата нашето нашите ваш ваша ваше ваши вашия вашият вашата вашето вашите ' +
  'техен тяхна тяхно техни техния техният тяхната тяхното техните кое кой коя кои кого какво както когато където така тъй ако защото понеже за да тогава там тук сега ' +
  'между пред след над под без през чрез против според върху из около зад освен само дори също още вече много все всичко всички всеки всяка всяко един една едно едни ' +
  'я откакто отвътре отвън небивал небивала веднъж отново каквото каквито каквато какъвто макар заради тоест именно почти само както докато щом нали нека имам има имат имаш имаше имаха нещо някой някоя някои никой нищо друг друга друго други').split(' '));

/** crude Bulgarian stem: without the article and the last vowels */
export function stemBg(w) {
  let s = w.toLowerCase().replace(/ѝ/g, 'и').replace(/[^а-я]/g, '');
  if (s.length > 5) s = s.replace(/(?:ията|ието|иите|ият|ите|ата|ята|ото|ето|ът|ят|ия|та|то|те)$/, '');
  else if (s.length > 4) s = s.replace(/(?:ът|ят|та|то|те)$/, '');
  if (s.length > 3) s = s.replace(/[аеиоуъюя]+$/, '');
  return s;
}
export function sameStem(a, b) {
  if (a === b) return true;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const lo = Math.min(a.length, b.length), hi = Math.max(a.length, b.length);
  return i >= 4 && (i === lo ? hi - lo <= 3 : i >= 5 && i / hi >= 0.7);
}

// words so general that an empty one proves nothing: be, have, become, say, all, much, one, face/before …
const GENERIC = new Set(['G1510', 'G2192', 'G1096', 'G3004', 'G2036', 'G4183', 'G1520', 'G3956', 'G0537', 'G0243', 'G2087', 'G5100', 'G2064', 'G1325',
  'H1961', 'H3605', 'H0559', 'H6213', 'H0376', 'H6440', 'H8432', 'H0310', 'H0369', 'H3426', 'H0259', 'H7227', 'H0853', 'H5414', 'H3027', 'H3117', 'H5315', 'H1121', 'H1697']);
const groupOf = k => { const m = /^([HG]\d+)([A-Za-z]?)\+?$/.exec(k); return m ? m[1] + (/[A-F]/.test(m[2]) ? m[2] : '') : k; };
const baseOf = k => k.replace(/[A-Za-z]?\+?$/, '');

/** hand-written meanings → key → stems of the words in them; head: only the meaning itself, without remarks and quotations */
export function loadMeanings(dir, head = false) {
  const own = new Map(), all = new Map();
  for (const f of readdirSync(dir).filter(f => f.endsWith('.tsv')).sort()) for (const line of readFileSync(join(dir, f), 'utf8').split(/\r?\n/)) {
    if (!line.trim() || line.startsWith('#')) continue;
    const cut = line.search(/[\t|]/);
    if (cut < 0) continue;
    const key = line.slice(0, cut).trim();
    // the meaning itself: quotations („букв. …“) belong to it, remarks after an en dash too
    const text = head ? line.slice(cut + 1).split(/\s[–—-]\s|[(„:.]/)[0] : line.slice(cut + 1);
    const stems = new Set((text.toLowerCase().match(/[а-яѝ]+/g) || []).filter(w => w.length > 2 && !STOP.has(w)).map(stemBg).filter(s => s.length > 2));
    (key.endsWith('*') ? all : own).set(key.replace(/\*$/, ''), stems);
  }
  const memo = new Map();
  return key => {
    if (memo.has(key)) return memo.get(key);
    let s = own.get(key) || all.get(groupOf(key));
    if (!s) { s = new Set(); for (const [k, v] of own) if (baseOf(k) === baseOf(key)) for (const x of v) s.add(x); }
    memo.set(key, s);
    return s;
  };
}

/**
 * verses: [{ toks: [bg words], caps: [written with a capital], words: [{ keys: [strong per segment], main, content: bool, name: bool }], a: [wordIndex*8+segment | -1] }]
 * Changes a in place; returns the list of changes. A name never leaves the name it hangs on („Гавата“ is named in
 * the meaning of „Каменната настилка“ too).
 */
export function repairLinks(verses, meaning, head = meaning) {
  // how often a Bulgarian stem hangs on an original word in the whole Bible (before the repair)
  const seen = new Map(), total = new Map(), bgTotal = new Map();
  const pk = (s, k) => s + '|' + baseOf(k);
  for (const v of verses) {
    v.st = v.toks.map(w => (STOP.has(w.toLowerCase()) ? null : stemBg(w)));
    v.a.forEach((x, j) => {
      if (x < 0 || !v.st[j]) return;
      const k = v.words[x >> 3]?.keys[x & 7];
      if (!k) return;
      seen.set(pk(v.st[j], k), (seen.get(pk(v.st[j], k)) || 0) + 1);
      total.set(baseOf(k), (total.get(baseOf(k)) || 0) + 1);
      bgTotal.set(v.st[j], (bgTotal.get(v.st[j]) || 0) + 1);
    });
  }
  const dictFit = (s, k) => { for (const d of meaning(k)) if (sameStem(s, d)) return true; return false; };
  const headFit = (s, k) => { for (const d of head(k)) if (sameStem(s, d)) return true; return false; };
  const learned = (s, k) => { const n = seen.get(pk(s, k)) || 0; return { n, ofWord: n / (total.get(baseOf(k)) || 1), ofBg: n / (bgTotal.get(s) || 1) }; };
  const usual = (s, k) => { const l = learned(s, k); return l.n >= 3 && (l.ofWord >= 0.12 || l.ofBg >= 0.3); };
  // in how many verses a stem and an original word stand together, compared with chance
  const nBg = new Map(), nOr = new Map(), both = new Map();
  const add = (m, k) => m.set(k, (m.get(k) || 0) + 1);
  for (const v of verses) {
    const ss = new Set(v.st.filter(Boolean)), ks = new Set(v.words.filter(w => w.content).map(w => baseOf(w.keys[w.main])));
    for (const x of ss) add(nBg, x);
    for (const k of ks) { add(nOr, k); for (const x of ss) add(both, x + '|' + k); }
  }
  const lift = (s, k) => { const n = both.get(pk(s, k)) || 0; return n < 2 ? 0 : n * verses.length / (nBg.get(s) * nOr.get(baseOf(k))); };
  const rare = (s, k) => nBg.get(s) <= 2 || nOr.get(baseOf(k)) <= 2;
  const changes = [];
  for (const v of verses) {
    const I = v.words.length;
    if (!I) continue;
    const pos = j => (j + 0.5) / v.toks.length, wpos = i => (i + 0.5) / I;
    const held = () => { const m = Array.from({ length: I }, () => []); v.a.forEach((x, j) => { if (x >= 0 && v.st[j]) m[x >> 3].push(j); }); return m; };
    const move = (j, i, why) => { changes.push({ v, j, from: v.a[j], to: i * 8 + v.words[i].main, why }); v.a[j] = i * 8 + v.words[i].main; };
    const mainKey = i => v.words[i].keys[v.words[i].main];
    // --- dict
    for (let j = 0; j < v.toks.length; j++) {
      const s = v.st[j], x = v.a[j];
      if (!s || x < 0) continue;
      const w0 = v.words[x >> 3], k0 = w0.keys[x & 7];
      if (!w0.content || !k0 || (w0.name && v.caps[j]) || dictFit(s, k0) || usual(s, k0)) continue;
      const H = held();
      const cand = [];
      for (let i = 0; i < I; i++) {
        if (i === x >> 3 || !v.words[i].content || !dictFit(s, mainKey(i))) continue;
        if (H[i].some(q => dictFit(v.st[q], mainKey(i)))) continue;                 // already has its word
        cand.push([Math.abs(pos(j) - wpos(i)) + (H[i].length ? 0.1 : 0), i]);
      }
      if (!cand.length) continue;
      cand.sort((p, q) => p[0] - q[0]);
      if (cand[0][0] <= 0.4 || I <= 8) move(j, cand[0][1], 'dict');
    }
    // --- same
    const groups = new Map();
    v.words.forEach((w, i) => { if (w.content) { const k = baseOf(mainKey(i)); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(i); } });
    for (const [, is] of groups) {
      if (is.length < 2) continue;
      const H = held(), js = is.flatMap(i => H[i].filter(j => dictFit(v.st[j], mainKey(i)) || usual(v.st[j], mainKey(i)))).sort((p, q) => p - q);
      if (js.length < 2 || is.every(i => H[i].some(j => js.includes(j)))) continue;
      if (js.length !== is.length) continue;                                         // only when every one can get exactly one
      js.forEach((j, n) => { if (v.a[j] >> 3 !== is[n]) move(j, is[n], 'same'); });
    }
    // --- rest: the statistics must speak for the new pair, or (for words found once or twice) the order of the words
    const H = held();
    for (let i = 0; i < I; i++) {
      if (!v.words[i].content || H[i].length || GENERIC.has(baseOf(mainKey(i)))) continue;
      let best = null;
      for (let d = -4; d <= 4; d++) {
        const o = i + d;
        if (!d || o < 0 || o >= I || !v.words[o].content || H[o].length < 2) continue;
        const k = mainKey(o), fit = H[o].filter(j => dictFit(v.st[j], k) || usual(v.st[j], k));
        if (!fit.length) continue;
        for (const j of H[o]) {
          if (fit.includes(j) || (v.words[o].name && v.caps[j]) || fit.some(f => sameStem(v.st[f], v.st[j]))) continue;
          const l = lift(v.st[j], mainKey(i)), was = lift(v.st[j], k);
          const inOrder = fit.every(f => Math.sign(j - f) === Math.sign(i - o));
          const ok = l >= 8 && l >= was * 0.25 || (rare(v.st[j], mainKey(i)) && inOrder && Math.abs(d) <= 2);
          if (!ok) continue;
          const sc = Math.abs(d) + Math.abs(pos(j) - wpos(i)) * 6 - Math.log2(1 + l);
          if (!best || sc < best.sc) best = { sc, j, o, sure: l >= 8 };
        }
      }
      if (best) { H[best.o] = H[best.o].filter(j => j !== best.j); H[i].push(best.j); move(best.j, i, best.sure ? 'rest' : 'order'); }
    }
    // --- free: only to a word that has nothing yet, or beside its first word when the meaning names both („леден кристал“)
    const F = held(), pairs = [];
    for (let j = 0; j < v.toks.length; j++) {
      const s = v.st[j];
      if (!s || v.a[j] >= 0 || s.length < 3) continue;
      for (let i = 0; i < I; i++) {
        const k = mainKey(i), w = v.words[i];
        if (!w.content || !k || GENERIC.has(baseOf(k)) || w.name !== v.caps[j] && w.name) continue;
        const d = Math.abs(pos(j) - wpos(i));
        if (F[i].length && headFit(s, k) && !w.name && (d <= 0.25 || I <= 8) && F[i].every(q => !dictFit(v.st[q], k) && !usual(v.st[q], k))) { pairs.push([d + 1, j, i, 'free']); continue; }   // what hangs there does not fit it
        if (F[i].length) { if (headFit(s, k) && F[i].some(q => Math.abs(q - j) === 1 && !sameStem(v.st[q], s)) && !F[i].some(q => sameStem(v.st[q], s))) pairs.push([d + 1, j, i, 'free']); continue; }
        if (headFit(s, k) || usual(s, k)) { if (d <= 0.4 || I <= 8) pairs.push([d, j, i, 'free']); }
        else if (!v.caps[j] && !w.name && nBg.get(s) <= 2 && nOr.get(baseOf(k)) <= 2 && d <= 0.12) pairs.push([d + 2, j, i, 'order']);
      }
    }
    const was = F.map(q => q.length);
    for (const [, j, i, why] of pairs.sort((p, q) => p[0] - q[0])) {
      if (v.a[j] >= 0 || F[i].length > was[i]) continue;
      F[i].push(j);
      move(j, i, why);
    }
  }
  return changes;
}
