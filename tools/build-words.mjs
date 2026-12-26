// How every Hebrew/Greek word is used, in Bulgarian, counted from the interlinear itself; and the word index for
// the search box in Анализи → Дума. Run after build-bg-lex, build-parallels.
//   app/data/use/<G|H><number div 100>.json  { key: { r: [[rendering, times, [verses]]…], s: [[form, times, [renderings]]…], k: [[book, times]…], rt: [[key, lemma, meaning]…] } }
//      r  – renderings in Veren, forms of one word joined, with up to four verses each
//      s  – for verbs: the Hebrew stem (Кал, Пиел…) or the Greek voice, which often changes the meaning
//      rt – the words it is made of (from the lexicon's derivation)
//   app/data/words.json  [[key, lemma, plain lemma, translit, meaning, renderings, times]…]
// Reads the Veren text only to know which words stand in it.
import { readFileSync, writeFileSync, mkdirSync, rmSync, readdirSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { STOP, stemBg, sameStem } from './repair-links.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..'), APP = join(ROOT, 'app');
const { tokenize, verseText } = await import('../app/js/tokenize.js');
const read = p => JSON.parse(readFileSync(join(APP, 'data', p), 'utf8'));
const { books } = read('veren/index.json');
const lex = {};
for (const f of readdirSync(join(APP, 'data/lex'))) Object.assign(lex, read('lex/' + f));

// ---------- forms of the verb
const STEM_H = { q: 'Кал (просто действие)', Q: 'Кал, страдателно', N: 'Нифал (страдателно / възвратно)', p: 'Пиел (усилено действие)', P: 'Пуал (усилено, страдателно)', h: 'Хифил (карам някого да…)', H: 'Хофал (карам, страдателно)', t: 'Хитпаел (върша го върху себе си / взаимно)', o: 'Полел (усилено действие)', O: 'Полал (усилено, страдателно)', r: 'Хитполел (върша го върху себе си / взаимно)', D: 'Нитпаел', l: 'Пилпел (усилено, повтарящо се)', L: 'Полпал', f: 'Хитпалпел', m: 'Поел', M: 'Поал', i: 'Пилел', I: 'Пулал', j: 'Пеалал', v: 'Хищафел', k: 'Палел', K: 'Пулал', u: 'Хотпаал', c: 'Тифил', w: 'Хитпоел', y: 'Нитпоел' };
const STEM_A = { q: 'Пеал (просто действие)', Q: 'Пеил (страдателно)', p: 'Паел (усилено действие)', P: 'Итпаал (страдателно)', a: 'Афел (карам някого да…)', h: 'Хафел (карам някого да…)', s: 'Сафел', e: 'Шафел', H: 'Хофал', i: 'Итпеел (страдателно)', u: 'Хитпеел (страдателно / възвратно)', M: 'Хитпаал', v: 'Ищафал', w: 'Хитафел', o: 'Полел', z: 'Итполел', r: 'Хитполел', f: 'Хитпалпел', b: 'Хефал', c: 'Тифел', m: 'Поел', l: 'Палпел', L: 'Итпалпел', O: 'Итполел', G: 'Иттафал', E: 'Ешафел', t: 'Хитафел' };
const VOICE = { A: 'деятелен залог', M: 'медиален залог (за себе си)', P: 'страдателен залог', E: 'медиален или страдателен', D: 'отложителен (медиална форма, деятелно значение)', O: 'отложителен (страдателна форма, деятелно значение)', N: 'отложителен (деятелно значение)' };
const formOf = (code, lang) => {
  if (lang === 'G') { const m = /^V-\d?[A-Z]([A-Z])/.exec(code); return m ? VOICE[m[1]] : null; }
  const m = /^V(.)/.exec(code);
  return m ? (lang === 'A' ? STEM_A : STEM_H)[m[1]] || null : null;
};

// ---------- count
const use = new Map();
const get = k => { let u = use.get(k); if (!u) use.set(k, u = { n: 0, all: new Map(), form: new Map(), bk: new Map() }); return u; };
for (const [bi, b] of books.entries()) for (let c = 1; c <= b.chapters; c++) {
  const text = read(`veren/${b.code}/${c}.json`), il = read(`il/${b.code}/${c}.json`);
  for (const v of text.v) {
    const iv = il.v[v.n];
    if (!iv?.w) continue;
    const toks = tokenize(verseText(v.s)).map(t => t.w), id = (bi << 16) | (c << 8) | v.n;
    const held = new Map();
    iv.a.forEach((x, j) => { if (x >= 0) { if (!held.has(x)) held.set(x, []); held.get(x).push(j); } });
    iv.w.forEach((w, wi) => {
      if (w[5]) return;                                          // not in the text Veren translates
      const st = (w[3] || '').split('/'), mo = (w[4] || '').split('/'), lang = il.l === 'gr' ? 'G' : (mo[0] || 'H')[0];
      st.forEach((s, si) => {
        const key = s.replace(/[{}]/g, '');
        if (!lex[key]) return;
        const u = get(key), js = held.get(wi * 8 + si) || [];
        u.n++;
        u.bk.set(bi, (u.bk.get(bi) || 0) + 1);
        let ws = js.filter(j => !STOP.has(toks[j].toLowerCase()));
        if (!ws.length) ws = js.length === 1 || /^H9/.test(key) ? js.slice(0, 1) : [];   // a function word stands for itself
        const words = ws.map(j => (/^N:/.test(lex[key].p || '') || /^[А-Я]{2}/.test(toks[j]) ? toks[j] : toks[j].toLowerCase()));
        for (const x of words) { const m = u.all.get(x) || u.all.set(x, { n: 0, v: [] }).get(x); m.n++; if (m.v.at(-1) !== id) m.v.push(id); }
        const f = formOf(lang === 'G' ? mo[0] : si === 0 ? mo[0].slice(1) : mo[si] || '', lang);
        if (f) { const F = u.form.get(f) || u.form.set(f, { n: 0, w: new Map() }).get(f); F.n++; for (const x of words) F.w.set(x, (F.w.get(x) || 0) + 1); }
      });
    });
  }
}
// forms of one Bulgarian word joined under the most frequent one
function grouped(entries) {
  const out = [];
  for (const [w, m] of [...entries].sort((a, b) => b[1].n - a[1].n || (a[0] < b[0] ? -1 : 1))) {
    const s = STOP.has(w.toLowerCase()) ? w.toLowerCase() : stemBg(w), g = out.find(g => g.s === s || (!STOP.has(w.toLowerCase()) && sameStem(g.s, s)));
    if (g) { g.n += m.n; g.v.push(...(m.v || [])); } else out.push({ w, s, n: m.n, v: [...(m.v || [])] });
  }
  return out.sort((a, b) => b.n - a.n);
}
// a few verses spread over the whole list, the first one always among them
const spread = (list, n) => { const l = [...new Set(list)].sort((a, b) => a - b); return l.length <= n ? l : Array.from({ length: n }, (_, i) => l[Math.round(i * (l.length - 1) / (n - 1))]); };

// ---------- the words it is made of
const shortMeaning = s => (s || '').replace(/\s*\([^)]*\)/g, '').split(/[;–]/)[0].split(',').slice(0, 2).join(',').trim();
const first = s => (s || '').split(/[,;]/)[0].trim();
const byBase = new Map();
for (const k of Object.keys(lex)) { const b = k.replace(/[A-Za-z]?\+?$/, ''); if (!byBase.has(b) || (lex[k].n || 0) > (lex[byBase.get(b)].n || 0)) byBase.set(b, k); }
function roots(key) {
  const d = lex[key].d || '';
  const refs = [...d.matchAll(/\b([HG])(\d{1,4})\b/g)].map(m => m[1] + m[2].padStart(4, '0'));
  // „from a compound of G730 (ἄρσην) and a derivative of G2749“: only what stands in the derivation itself
  return [...new Set(refs)].filter(r => r !== key.replace(/[A-Za-z]?\+?$/, '')).map(r => byBase.get(r)).filter(k => k && lex[k].bg && !/^Име/.test(lex[k].bg)).slice(0, 4).map(k => [k, first(lex[k].l), shortMeaning(lex[k].bg)]).filter(r => r[2]);
}

rmSync(join(APP, 'data/use'), { recursive: true, force: true });
mkdirSync(join(APP, 'data/use'), { recursive: true });
const buckets = new Map(), words = [];
const plain = s => (s || '').normalize('NFD').replace(/[\u0300-\u036f\u0591-\u05C7\u200e\u200f]/g, '').toLowerCase().replace(/ς/g, 'σ').trim();
for (const [key, u] of use) {
  const g = grouped(u.all), isF = /^H9/.test(key);
  const o = { n: u.n, r: g.slice(0, 14).map(x => [x.w, x.n, spread(x.v, 4)]) };
  if (g.length > 14) o.more = g.length - 14;
  const forms = [...u.form].sort((a, b) => b[1].n - a[1].n);
  if (forms.length > 1) o.s = forms.slice(0, 8).map(([f, F]) => [f, F.n, grouped([...F.w].map(([w, n]) => [w, { n }])).slice(0, 5).map(x => x.w)]);
  if (u.bk.size > 3 && u.n > 7) o.k = [...u.bk].sort((a, b) => b[1] - a[1]).slice(0, 4);
  const rt = roots(key);
  if (rt.length) o.rt = rt;
  if (!isF) {
    const b = key[0] + Math.floor(parseInt(key.slice(1), 10) / 100);
    if (!buckets.has(b)) buckets.set(b, {});
    buckets.get(b)[key] = o;
    const L = lex[key];
    words.push([key, first(L.l), plain(first(L.l)), first(L.x || L.xs || ''), shortMeaning(L.bg).replace(/^Име(\/титла)?: /, ''), g.slice(0, 4).map(x => x.w).join(','), u.n]);
  }
}
let bytes = 0;
for (const [b, o] of buckets) { const s = JSON.stringify(o); bytes += Buffer.byteLength(s); writeFileSync(join(APP, 'data/use', b + '.json'), s); }
words.sort((a, b) => b[6] - a[6]);
const wj = JSON.stringify(words);
writeFileSync(join(APP, 'data/words.json'), wj);
console.log({ words: words.length, useMB: +(bytes / 1e6).toFixed(1), indexKB: Math.round(Buffer.byteLength(wj) / 1024), withParts: [...buckets.values()].flatMap(o => Object.values(o)).filter(o => o.rt).length, withForms: [...buckets.values()].flatMap(o => Object.values(o)).filter(o => o.s).length });
