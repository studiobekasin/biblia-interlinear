// Adds Bulgarian meanings to the lexicon (app/data/lex/*.json). Run after build-interlinear.
//   bg  – Bulgarian meaning. Hand-written from the Hebrew/Greek lexicon entry (tools/bg-lex/*.tsv)
//         or, for proper names, generated from the name type + Veren's own spelling of the name.
//   bd  – Bulgarian derivation, set only when the English derivation translates completely
//         by the phrase table below (otherwise the English one stays).
//         or in part: clauses that do not translate are left out, down to the bare related words.
//   bi  – 1 when bg is the main meaning of the word, taken from another sense of it.
// KEY* in the .tsv files covers every sense of a dictionary word that has no line of its own.
// Nothing here touches the Veren text.
import { readFile, writeFile, readdir } from 'node:fs/promises';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const LEX = join(ROOT, 'app/data/lex');
const SRC = join(ROOT, 'tools/bg-lex');

// ---- hand-written definitions: KEY|definition  (or KEY<TAB>definition; # comments allowed)
const manual = new Map();
for (const f of (await readdir(SRC)).filter(f => f.endsWith('.tsv')).sort()) {
  for (const line of (await readFile(join(SRC, f), 'utf8')).split(/\r?\n/)) {
    if (!line.trim() || line.startsWith('#')) continue;
    const tab = line.search(/[\t|]/);
    if (tab < 0) { console.warn(`${f}: no separator: ${line.slice(0, 60)}`); continue; }
    manual.set(line.slice(0, tab).trim(), line.slice(tab + 1).trim());
  }
}

// ---- derivation phrases (longest first; Strong's numbers and Hebrew/Greek in brackets stay)
const PHR = [
  ['and the middle voice of', 'и медиалния залог на'],
  ['and the plural of', 'и множественото число на'],
  ['with the article interposed', 'с член между тях'],
  ['from the plural of', 'от множественото число на'],
  ['feminine plural from', 'женски род, мн. ч., от'],
  ['used only as denominative from', 'само като отименно от'],
  ['also as denominative from', 'също като отименно от'],
  ['ordinal from', 'редно числително от'],
  ['a variation for', 'вариант на'],
  ['akin to', 'сродно на'],
  ['dual of', 'двойствено число на'],
  ['dual from', 'двойствено число от'],
  ['or prolonged', 'или удължено'],
  ['corrected to', 'поправено на'],
  ['feminine passive participle of', 'страдателно причастие (ж. р.) на'],
  ['neuter of a presumed derivative of', 'среден род на предполагаема производна на'],
  ['from an unused root of uncertain meaning', 'от неизползван корен с неясно значение'],
  ['from a root corresponding to', 'от корен, съответен на'],
  ['and a presumed derivative of', 'и предполагаема производна на'],
  ['from a presumed derivative of', 'от предполагаема производна на'],
  ['a presumed derivative of', 'предполагаема производна на'],
  ['and a derivative of', 'и производна на'],
  ['from a derivative of', 'от производна на'],
  ['a derivative of', 'производна на'],
  ['probably from the base of', 'вероятно от основата на'],
  ['probably from the same as', 'вероятно от същия корен като'],
  ['from the same as', 'от същия корен като'],
  ['the same as', 'същото като'],
  ['from a compound of', 'от съчетание на'],
  ['and the base of', 'и основата на'],
  ['from the base of', 'от основата на'],
  ['the base of', 'основата на'],
  ['from an unused root', 'от неизползван корен'],
  ['apparently a primary verb', 'вероятно първичен глагол'],
  ['apparently a primary word', 'вероятно първична дума'],
  ['apparently a primary particle', 'вероятно първична частица'],
  ['a primitive root', 'първичен корен'],
  ['a primitive word', 'първична дума'],
  ['a primitive particle', 'първична частица'],
  ['a primary verb', 'първичен глагол'],
  ['a primary word', 'първична дума'],
  ['a primary particle', 'първична частица'],
  ['a primary preposition', 'първичен предлог'],
  ['a primary root', 'първичен корен'],
  ['from a primary', 'от първична дума'],
  ['a primary', 'първична дума'],
  ['the prefix derivative from', 'производно с представка от'],
  ['rather identical with', 'по-скоро същото като'],
  ['identical with', 'същото като'],
  ['in the sense of', 'в смисъл на'],
  ['in its original sense', 'в първоначалния си смисъл'],
  ['including its alternate', 'включително другата му форма'],
  ['as a negative particle', 'като отрицателна частица'],
  ['as noun, adverb, etc\\.', 'като съществително, наречие и др.'],
  ['as follows', 'както следва'],
  ['by transmutation', 'с размяна на букви'],
  ['by permutation', 'с разместване на букви'],
  ['in plural', 'в мн. ч.'],
  ['i\\.e\\. worshipper', 'т.е. поклонник'],
  ['i\\.e\\. appointed by', 'т.е. определен от'],
  ['i\\.e\\. possessor', 'т.е. притежател'],
  ['compare', 'сравни'],
  ['Aramaic', 'арамейски'],
  ['feminine', 'женски род'],
  ['masculine', 'мъжки род'],
  ['shortened', 'съкратено'],
  ['abbreviated', 'съкратено'],
  ['shorter', 'по-кратко'],
  ['prolonged', 'удължено'],
  ['fully', 'пълно'],
  ['passive participle of', 'страдателно причастие на'],
  ['active participle of', 'действително причастие на'],
  ['participle of', 'причастие на'],
  ['feminine of', 'женски род на'],
  ['feminine from', 'женски род от'],
  ['masculine of', 'мъжки род на'],
  ['neuter of', 'среден род на'],
  ['plural of', 'множествено число на'],
  ['corresponding to', 'съответства на'],
  ['of Hebrew origin', 'от еврейски произход'],
  ['of Chaldee origin', 'от арамейски (халдейски) произход'],
  ['of Aramaic origin', 'от арамейски произход'],
  ['of Latin origin', 'от латински произход'],
  ['of Persian origin', 'от персийски произход'],
  ['of Egyptian derivation', 'от египетски произход'],
  ['of Egyptian origin', 'от египетски произход'],
  ['probably of foreign derivation', 'вероятно от чужд произход'],
  ['probably of foreign origin', 'вероятно от чужд произход'],
  ['of foreign derivation', 'от чужд произход'],
  ['of foreign origin', 'от чужд произход'],
  ['of uncertain derivation', 'с неясен произход'],
  ['of uncertain origin', 'с неясен произход'],
  ['of uncertain affinity', 'с неясна връзка'],
  ['patronymically from', 'родово име (по прародител) от'],
  ['patronymic from', 'родово име (по прародител) от'],
  ['patrial from', 'название по място/народ от'],
  ['middle voice from', 'медиален залог от'],
  ['by reduplication from', 'чрез удвояване от'],
  ['a prolonged form of', 'удължена форма на'],
  ['prolonged form of', 'удължена форма на'],
  ['a strengthened form of', 'усилена форма на'],
  ['an orthographical variation of', 'правописен вариант на'],
  ['a variation of', 'вариант на'],
  ['contracted from', 'съкратено от'],
  ['contraction for', 'съкращение на'],
  ['intensive from', 'усилена форма от'],
  ['causative from', 'причинителна форма от'],
  ['denominative from', 'отименно от'],
  ['adverb from', 'наречие от'],
  ['a form of', 'форма на'],
  ['probably for', 'вероятно вместо'],
  ['probably from', 'вероятно от'],
  ['perhaps from', 'може би от'],
  ['apparently from', 'вероятно от'],
  ['allied', 'сродно'],
  ['probably', 'вероятно'],
  ['perhaps', 'може би'],
  ['apparently', 'вероятно'],
  ['from', 'от'],
  ['and', 'и'],
  ['or', 'или'],
  ['for', 'вместо'],
].map(([en, bg]) => [new RegExp(`\\b${en.replace(/ /g, '\\s+')}\\b`, 'g'), bg]);

// Bible books as Strong's writes them ("Psalm 4:6", "1 Kings 7:2") → Veren's names
const BOOKS_EN = { Genesis: 'Битие', Exodus: 'Изход', Leviticus: 'Левит', Numbers: 'Числа', Deuteronomy: 'Второзаконие', Joshua: 'Исус Навиев', Judges: 'Съдии', Ruth: 'Рут',
  Chronicles: 'Летописи', Ezra: 'Ездра', Nehemiah: 'Неемия', Esther: 'Естир', Job: 'Йов', Psalms: 'Псалом', Psalm: 'Псалом', Proverbs: 'Притчи', Ecclesiastes: 'Еклисиаст',
  Isaiah: 'Исая', Jeremiah: 'Еремия', Lamentations: 'Плачът на Еремия', Ezekiel: 'Езекиил', Daniel: 'Даниил', Hosea: 'Осия', Joel: 'Йоил', Amos: 'Амос', Obadiah: 'Авдий',
  Jonah: 'Йона', Micah: 'Михей', Nahum: 'Наум', Habakkuk: 'Авакум', Zephaniah: 'Софония', Haggai: 'Агей', Zechariah: 'Захария', Malachi: 'Малахия' };
const booksBg = t => t
  .replace(/\b([12]) Samuel\b/g, (_, n) => `${n} Царе`).replace(/\b([12]) Kings\b/g, (_, n) => `${+n + 2} Царе`)
  .replace(new RegExp(`\\b(${Object.keys(BOOKS_EN).join('|')})\\b`, 'g'), m => BOOKS_EN[m]);
const trPhr = t => { for (const [re, bg] of PHR) t = t.replace(re, bg); return t; };

function derivationBg(d) {
  if (!d) return null;
  // keep bracketed lemmas and Strong's numbers intact while translating; brackets with English are translated too
  const keep = [];
  let t = d.replace(/\([^()]*(?:\([^()]*\)[^()]*)*\)|[HG]\d+[A-Za-z]?/g, m => {
    if (/^\(/.test(m) && /[A-Za-z]{2,}/.test(m.replace(/[HG]\d+[A-Za-z]?/g, ''))) m = trPhr(booksBg(m));
    return `\u0001${keep.push(m) - 1}\u0002`;
  });
  t = trPhr(t);
  // the remaining text may still have an English word: then do not use it
  if (/[A-Za-z]{2,}/.test(t)) return null;
  // a kept bracket must hold only the original word (Hebrew/Greek), not English like "(Psalm 4:6 (7))"
  if (keep.some(k => /[A-Za-z]{2,}/.test(k.replace(/[HG]\d+[A-Za-z]?/g, '')))) return null;
  t = t.replace(/\u0001(\d+)\u0002/g, (_, i) => keep[+i]).replace(/\s+([;,.)])/g, '$1').replace(/\s+/g, ' ').trim();
  return t;
}

// What is left of a derivation when the untranslated clauses and English glosses are dropped
const splitTop = (t, ch) => { const out = ['']; let n = 0; for (const c of t) { if (c === '(') n++; if (c === ')') n--; if (c === ch && n <= 0) out.push(''); else out[out.length - 1] += c; } return out; };
function derivationPart(d) {
  if (!d) return null;
  const noGloss = d.replace(/\((?![^()]*[HG]\d)[^()]*[A-Za-z]{2,}[^()]*\)/g, '');
  const cut = c => c.replace(/\b(?:in the sense of|meaning|i\.e\.|properly|used|both|in distinction from|not)\b.*$/, '').replace(/[\s,(]+$/, '');
  const ok = [];
  for (const c of splitTop(noGloss, ';')) {
    const t = derivationBg(c.trim()) || derivationBg(cut(c).trim());
    const bal = t && t.split('(').length === t.split(')').length;
    const s = bal ? t.replace(/(?:[\s,;.]+|\s(?:и|или|от|на))+$/, '').trim() : '';
    if (s && !/^(?:и|или|от|на|също|вероятно|може би)$/.test(s)) ok.push(s);
  }
  if (ok.some(s => /[HG]\d|корен|първич|произход/.test(s))) return ok.join('; ');
  const refs = [...new Set(d.replace(/in distinction from.*$/, '').match(/[HG]\d+[A-Za-z]?\s*\([\u0370-\u05ff\u1f00-\u1fff\s\-־]+\)/g) || [])];
  return refs.length ? 'свързано с ' + refs.join(', ') : null;
}

// ---- proper names
const NAME_TYPES = {
  'N-M-P': 'мъжко име', 'N-F-P': 'женско име', 'N--P': 'лично име',
  'N--L': 'име на място', 'N-M-L': 'име на място', 'N-F-L': 'име на място', 'N--LG': 'народ / област',
  'N--PG': 'народ / род', 'N-M-PG': 'народ / род', 'N-F-PG': 'народ / род', 'N--T': 'име/титла', 'N-M-T': 'име/титла', 'N-F-T': 'име/титла', 'N--TG': 'име/титла (народ)',
  'N-F-LG': 'народ / област', 'N-M-LG': 'народ / област', 'A--LG': 'народ / област', 'A--PG': 'народ / род', 'A--L': 'име на място',
};
// Names whose Veren rendering is an adjective, a common noun or a different form (checked by hand).
const NAME_FIX = {
  H0804G: 'Асирия (евр. Ашур)', H0804H: 'Асур (син на Сим)', H0758I: 'Арам (Сирия)', H0758L: 'Падан-Арам (Арам в Месопотамия)', H0758N: 'Арам-Нахараим (Месопотамия)',
  H3667A: 'Ханаан', H6539: 'Персия', H5045G: 'Негев (южната земя)', H5045H: 'юг; Негев (южната земя)', H6160G: 'Арава (долината на Йордан и Мъртво море)',
  H6160L: 'равнина, степ (Арава)', H8219: 'Шефела (низината между планините и морето)', H2975G: 'Нил (реката на Египет)', H2975H: 'река, поток, канал (на Египет)',
  H6547H: 'фараон (титла на египетските царе)', H6547J: 'фараон (титла на египетските царе)', H6547K: 'фараон (титла на египетските царе)', H6547R: 'фараон (титла на египетските царе)',
  G2541J: 'Цезар (кесар – титла на римския император)', H7614J: 'Сава (Шева – страна в Арабия)', H2845: 'Хет (прародител на хетейците)', H5411: 'нетиними (храмови служители)',
  H5139: 'назирей (посветен на Бога)', H7262: 'Рабсак (титла: главен виночерпец)', H3569G: 'етиопци (кушити)', H3091G: 'Иисус Навин (Йошуа)', H3091H: 'Иисус Навин (Йошуа)',
  H3091I: 'Йошуа', H0842: 'ашера (дървен стълб или дърво – култов символ на ханаанската богиня Ашера)', H0842G: 'ашера (дървен стълб или дърво – култов символ на ханаанската богиня Ашера)', H0842H: 'Ашера (ханаанска богиня)', H1657G: 'Гесен (евр. Гошен)', H6160I: 'Арава (долината на Йордан)', H7767: 'сунамка (жена от Сунам)', H8621: 'текоец, текойка (от Текое)', H3091J: 'Йошуа (Иисус – първосвещеник след плена)', H6635: 'Войнства (в „ГОСПОД на Войнствата“)', H3069: 'БОГ (в „Господ БОГ“ – евр. YHWH, четено като Елохим)',
};
const UP = /^[А-ЯЁЍ]/;
// indefinite form of a Veren rendering: юдеите → юдеи, амонецът → амонец, Якововия → Яков
function bareForm(w, gentilic, attested) {
  if (!w) return w;
  if (UP.test(w) && /янина$/.test(w)) return w.slice(0, -1);             // Назарянина → Назарянин
  if (UP.test(w)) {
    // Давидовия → Давид, but only if „Давид“ itself occurs (Ниневия, Витиния are not possessives)
    const base = w.replace(/^(.{3,}?)(ов|ев|ин)(ия|ият|ата|ото|ите|а|о|и)$/, '$1');
    return base !== w && attested?.has(base) ? base : w;
  }
  if (/ите$/.test(w)) return w.slice(0, -2);
  if (/(ът|ят)$/.test(w)) return w.slice(0, -2);
  if (gentilic && /ката$/.test(w)) return w.slice(0, -2);              // моавката → моавка
  if (gentilic && /(ина|ата)$/.test(w)) return null;
  return w;
}
const TR = [['sh', 'ш'], ['ch', 'х'], ['kh', 'х'], ['tz', 'ц'], ['ts', 'ц'], ['ph', 'ф'], ['th', 'т'], ['ya', 'я'], ['yu', 'ю'], ['a', 'а'], ['b', 'б'], ['v', 'в'], ['g', 'г'], ['d', 'д'], ['e', 'е'], ['z', 'з'], ['i', 'и'], ['y', 'й'], ['k', 'к'], ['l', 'л'], ['m', 'м'], ['n', 'н'], ['o', 'о'], ['p', 'п'], ['r', 'р'], ['s', 'с'], ['t', 'т'], ['u', 'у'], ['f', 'ф'], ['h', 'х'], ['c', 'к'], ['q', 'к'], ['w', 'в'], ['x', 'кс']];
function translit(x) {
  let s = (x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]/g, '');
  let out = '';
  for (let i = 0; i < s.length;) { const t = TR.find(([l]) => s.startsWith(l, i)); if (t) { out += t[1]; i += t[0].length; } else i++; }
  return out ? out[0].toUpperCase() + out.slice(1) : '';
}
function nameBg(e, key, siblings) {
  const p = ((e.p || '').split(' / ')[0].split(':')[1]) || '';
  const type = NAME_TYPES[p] || 'собствено име';
  if (NAME_FIX[key]) return `${cap(type)}: ${NAME_FIX[key]}`;
  const gentilic = /G$/.test(p);
  let b = (e.b || []).filter(([w]) => w && !/\s/.test(w));
  // no rendering of its own (rare sense): borrow the capitalized Veren form of another sense of the same name
  if (!b.some(([w]) => UP.test(w)) && !gentilic) {
    const sib = siblings.flatMap(x => x.b || []).filter(([w]) => w && UP.test(w) && !/\s/.test(w)).sort((a, c) => c[1] - a[1]);
    if (sib.length) b = [sib[0], ...b];
  }
  let name = null;
  if (gentilic) {
    const pl = [...b].sort((x, y) => (/(ите|и)$/.test(y[0]) ? 1 : 0) - (/(ите|и)$/.test(x[0]) ? 1 : 0));   // plural first: моавци, not моавка
    for (const [w] of pl) { const f = bareForm(w, true); if (f) { name = f; break; } }
  } else {
    const up = b.filter(([w]) => UP.test(w));
    const attested = new Set([...b, ...siblings.flatMap(x => x.b || [])].map(([w]) => w));
    if (up.length) name = bareForm(up[0][0], false, attested);
    else if (/T$/.test(p) && b.length) name = bareForm(b[0][0]);       // titles may be common nouns: фараон, фарисеи
  }
  if (name) return `${cap(type)}: ${name}`;
  const t = translit(e.x);
  if (t) return `${cap(type)}: ${t} (транслитерация)` + (b.length ? `; във Верен: „${b[0][0]}“` : '');
  return b.length ? `${cap(type)}; във Верен: „${b[0][0]}“` : cap(type);
}
const cap = s => s[0].toUpperCase() + s.slice(1);

// ---- merge
let nGroup = 0, nInherit = 0, nWord = 0, nNone = 0, occNone = 0;
let nManual = 0, nName = 0, nDer = 0, nAll = 0, occManual = 0, occAll = 0;
const used = new Set();
// H6485G, H6485H … are senses of one word; H0853A and H0853B are different words with one number
const groupOf = k => { const m = /^([HG]\d+)([A-Za-z]?)\+?$/.exec(k); return m ? m[1] + (/[A-F]/.test(m[2]) ? m[2] : '') : k; };
const hash = createHash('sha1');
for (const f of (await readdir(LEX)).filter(f => f.endsWith('.json')).sort()) {
  const file = join(LEX, f);
  const lex = JSON.parse(await readFile(file, 'utf8'));
  // the main meaning of each dictionary word, for its senses that have no line of their own
  const main = new Map();
  for (const [key, e] of Object.entries(lex)) {
    const g = groupOf(key), m = manual.get(key);
    if (m && !/^N:/.test(e.p || '') && (e.n || 0) >= (main.get(g)?.n ?? 0)) main.set(g, { n: e.n || 0, bg: m });
  }
  for (const [key, e] of Object.entries(lex)) {
    if (!e || typeof e !== 'object') continue;
    delete e.bi; delete e.bg; delete e.bd; delete e.bq;
    nAll++; occAll += e.n || 0;
    const man = manual.get(key);
    if (man) { e.bg = man; e.bq = 1; nManual++; occManual += e.n || 0; used.add(key); }
    else if (/^N:/.test(e.p || '')) {
      const bs = key.replace(/[A-Za-z]$/, '');
      e.bg = nameBg(e, key, Object.entries(lex).filter(([k]) => k !== key && k.replace(/[A-Za-z]$/, '') === bs).map(([, x]) => x));
      nName++;
    } else {
      const g = groupOf(key), all = manual.get(g + '*');
      nWord++;
      if (all) { e.bg = all; e.bq = 1; nGroup++; occManual += e.n || 0; used.add(g + '*'); }
      else if (main.has(g)) { e.bg = main.get(g).bg; e.bq = 1; e.bi = 1; nInherit++; occManual += e.n || 0; }
      else { nNone++; occNone += e.n || 0; }
    }
    // "(Psalm 56:8 (H9 (…)))": the 9 is the Hebrew verse number, not a Strong's number
    const d = (e.d || '').replace(/\(([1-3] )?[A-Z][a-z]+ \d+:\d+ \([HG]\d+ \([^()]*\)\)\)/g, '').replace(/\s+([,;])/g, '$1').replace(/;\s*,/g, ',');
    const bd = derivationBg(d) || derivationPart(d);
    if (bd) { e.bd = bd.replace(/[\s;,]+$/, '').replace(/\b([HG])0+(?=\d)/g, '$1'); nDer++; }
  }
  const out = JSON.stringify(lex);
  hash.update(out);
  await writeFile(file, out);
}
const unknown = [...manual.keys()].filter(k => !used.has(k));
if (unknown.length) console.warn('keys in tools/bg-lex not found in the lexicon:', unknown.join(' '));

// new data → new service-worker cache
const swFile = join(ROOT, 'app/sw.js');
const sw = await readFile(swFile, 'utf8');
const ver = 'build-' + createHash('sha1').update(sw.match(/const VERSION = '([^']+)'/)[1]).update(hash.digest('hex')).digest('hex').slice(0, 10);
await writeFile(swFile, sw.replace(/const VERSION = '[^']+'/, `const VERSION = '${ver}'`));

console.log({
  entries: nAll, manualBg: nManual, byWord: nGroup, fromMainSense: nInherit, noBg: nNone, noBgInText: occNone, nameBg: nName, derivationBg: nDer,
  manualShareOfWordsInText: (100 * occManual / occAll).toFixed(1) + '%', sw: ver,
});
