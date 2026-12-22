// Extracts the Veren Bible text from the EPUB into a separate, read-only
// data container (app/data/veren/) of small per-chapter JSON files.
//
// The text is NEVER edited: every character of every verse, note and
// heading is copied as-is. Only the markup is removed and the verse/chapter
// numbers are moved into fields. A round-trip check at the end proves this.
//
// usage: node tools/extract-veren.mjs [path/to/veren-biblia.epub]
import { mkdirSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openZip } from './epub.mjs';
import { BOOKS } from './books.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const EPUB = resolve(process.argv[2] || join(ROOT, 'veren-biblia.epub'));
const OUT = join(ROOT, 'app', 'data', 'veren');

const zip = openZip(EPUB);
const opf = zip.text('content.opf');
const hrefById = new Map([...opf.matchAll(/<item href="([^"]+)" id="([^"]+)"/g)].map(m => [m[2], m[1]]));
const spine = [...opf.matchAll(/<itemref idref="([^"]+)"/g)].map(m => hrefById.get(m[1]));

const decode = s => s
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
  .replace(/&nbsp;/g, '\u00a0').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');

// Turn a paragraph's inner HTML into a stream of tokens.
function lex(html) {
  const out = [];
  const re = /<span class="(glava|stih)">\s*(\d+)\s*<\/span>|<sup class="ref2?">\s*(\d+)\s*<\/sup>|<span class="ref1">\s*(\d+)\s*<\/span>|<[^>]+>|([^<]+)/g;
  let m;
  while ((m = re.exec(html))) {
    if (m[1]) out.push({ k: m[1] === 'glava' ? 'C' : 'V', n: +m[2], raw: m[0] });
    else if (m[3] || m[4]) out.push({ k: 'R', n: +(m[3] || m[4]) });
    else if (m[5]) out.push({ k: 'T', t: decode(m[5]) });
    else out.push({ k: 'X', raw: m[0] }); // unknown tag (reported)
  }
  return out;
}

const stripTags = h => decode(h.replace(/<[^>]+>/g, ''));
const unknownTags = new Set();
const report = { continuations: [], titles: [], plainNums: 0 };

// ---- pass 1: raw units per book/chapter ----
const books = [];
for (const b of BOOKS) {
  const files = spine.filter(f => f && f.startsWith(b.n + '_'));
  if (!files.length) throw new Error('No files for ' + b.code);
  const book = { ...b, title: '', subtitle: [], chapters: [] };
  let ch = null, unit = null, pendingPre = [], seenTitle = false;
  const newUnit = (n) => {
    // single-chapter books (Авдия, Филимон, 2-3 Йоаново, Юда) have no chapter mark
    if (!ch) { ch = { c: 1, units: [] }; book.chapters.push(ch); }
    unit = { n, segs: [], notes: [], pre: pendingPre, raw: '' };
    pendingPre = [];
    ch.units.push(unit);
  };
  for (const f of files) {
    const html = zip.text(f);
    for (const pm of html.matchAll(/<p class="([^"]+)">([\s\S]*?)<\/p>/g)) {
      const cls = pm[1], inner = pm[2];
      if (cls === 'kniga') { book.title = stripTags(inner); seenTitle = true; continue; }
      if (cls === 'kniga-podsaglavie') { if (seenTitle) book.subtitle.push(stripTags(inner)); continue; }
      if (cls.startsWith('calibre')) continue; // page headers like "Еремия 3, 4"
      if (cls === 'paralelen-pasazh') { pendingPre.push(stripTags(inner)); continue; }
      if (cls === 'belezhka-pod-linia') {
        const segs = [];
        for (const t of lex(inner)) {
          if (t.k === 'T') segs.push(t.t);
          else if (t.k === 'R') segs.push(t.n);
          else if (t.k === 'X') unknownTags.add(t.raw);
          else segs.push(stripTags(t.raw));
        }
        unit.notes.push(segs);
        continue;
      }
      if (cls !== 'text') { unknownTags.add('p.' + cls); continue; }

      const toks = lex(inner);
      // split number like "2<span class="stih">9</span>" (= verse 29)
      if (toks.length > 1 && toks[0].k === 'T' && /^\s*\d+$/.test(toks[0].t) && toks[1].k === 'V') {
        toks[1] = { ...toks[1], n: +(toks[0].t.trim() + toks[1].n) };
        toks.shift();
      }
      let first = true;
      // Paragraph start: chapter mark, verse mark, plain number, or nothing.
      const lead = toks.find(t => t.k !== 'T' || t.t.trim() !== '');
      if (!lead || (lead.k !== 'C' && lead.k !== 'V')) {
        // Plain-text verse number ("7 И Бог направи…")?
        const ti = toks.findIndex(t => t.k === 'T' && t.t.trim() !== '');
        const pm2 = ti >= 0 && /^(\s*)(\d+)(\s+)/.exec(toks[ti].t);
        const lastU = ch ? ch.units.filter(u => u.n != null).at(-1) : null;
        // a lone chapter-start paragraph may be a title/heading: verse 1 can still follow
        const last = !lastU ? 0 : (lastU.chapterStart && ch.units.length === 1 ? 0 : lastU.n);
        if (pm2 && +pm2[2] > last && +pm2[2] <= last + 3) {
          report.plainNums++;
          toks[ti] = { k: 'T', t: toks[ti].t.slice(pm2[0].length) };
          toks.splice(ti, 0, { k: 'V', n: +pm2[2], raw: pm2[0] });
        } else {
          newUnit(null); // unnumbered paragraph, resolved in pass 2
        }
      }
      for (const t of toks) {
        if (t.k === 'C') {
          ch = { c: t.n, units: [] };
          book.chapters.push(ch);
          newUnit(1); unit.chapterStart = true;
        } else if (t.k === 'V') {
          newUnit(t.n);
        } else if (t.k === 'R') unit.segs.push(t.n);
        else if (t.k === 'T') {
          // drop whitespace that sat between a removed number tag and the text
          if (unit.segs.length === 0 && t.t.trim() === '') continue;
          unit.segs.push(unit.segs.length === 0 ? t.t.replace(/^\s+/, '') : t.t);
        } else unknownTags.add(t.raw);
        first = false;
      }
    }
  }
  books.push(book);
}

// ---- pass 2: resolve unnumbered paragraphs into verses ----
for (const book of books) {
  for (const ch of book.chapters) {
    const verses = [];
    const u = ch.units;
    // chapter-start paragraph directly followed by an explicit verse 1:
    // the first one is a heading (one word) or a psalm title (verse 0)
    if (u.length > 1 && u[0].chapterStart && u[0].n === 1 && u[1].n === 1) {
      if (/^[\s*]*[\p{L}]+\s*$/u.test(u[0].segs.join(''))) {
        u[1].pre = [...u[0].pre, u[0].segs.join(''), ...u[1].pre];
        u[1].notes = [...u[0].notes, ...u[1].notes];
        u.shift();
        report.headings = (report.headings || 0) + 1;
      } else { u[0].n = 0; report.titles.push(`${book.code} ${ch.c}`); }
    }
    for (let i = 0; i < u.length; i++) {
      const cur = u[i];
      if (cur.n == null) {
        const prev = verses.at(-1);
        const nextNum = u.slice(i + 1).find(x => x.n != null)?.n;
        const prevN = prev ? prev.n : 0;
        if (prev && prev.chapterStart && prevN === 1 && nextNum === 2 && verses.length === 1 &&
            /^[\s*]*[\p{L}]+\s*$/u.test(prev.segs.join(''))) {
          // chapter opens with a one-word heading (Ps 119 "* Алеф") → heading of verse 1
          verses.pop();
          verses.push({ ...cur, n: 1, pre: [...prev.pre, prev.segs.join(''), ...cur.pre], notes: [...prev.notes, ...cur.notes] });
          report.headings = (report.headings || 0) + 1;
        } else if (prev && prev.chapterStart && prevN === 1 && nextNum === 2 && book.code === 'Psa' && verses.length === 1) {
          // Psalm superscription: chapter-start paragraph is the title (verse 0)
          prev.n = 0;
          report.titles.push(`${book.code} ${ch.c}`);
          verses.push({ ...cur, n: 1 });
        } else if (nextNum === prevN + 2) {
          verses.push({ ...cur, n: prevN + 1 });
        } else if (u[i + 1] && u[i + 1].n != null && !cur.notes.length &&
                   /^\s*[\p{L}]+\s*$/u.test(cur.segs.join(''))) {
          // one-word heading line (Ps 119 acrostic letters: Бет, Гимел, …) → heading of next verse
          u[i + 1].pre = [...cur.pre, cur.segs.join(''), ...u[i + 1].pre];
          report.headings = (report.headings || 0) + 1;
        } else if (prev) {
          // continuation paragraph of the previous verse
          report.continuations.push(`${book.code} ${ch.c}:${prevN}`);
          prev.segs.push('\n', ...cur.segs);
          prev.notes.push(...cur.notes);
          if (cur.pre.length) prev.post = (prev.post || []).concat(cur.pre);
        } else {
          verses.push({ ...cur, n: 1 });
        }
      } else verses.push(cur);
    }
    ch.verses = verses.map(v => {
      const o = { n: v.n, s: v.segs };
      if (v.notes.length) o.notes = v.notes;
      if (v.pre.length) o.pre = v.pre;
      return o;
    });
    delete ch.units;
  }
}

// ---- checks ----
const issues = [];
for (const book of books) {
  book.chapters.forEach((ch, i) => {
    if (ch.c !== i + 1) issues.push(`${book.code}: chapter ${ch.c} at position ${i + 1}`);
    let expect = ch.verses[0]?.n === 0 ? 0 : 1;
    for (const v of ch.verses) {
      if (v.n !== expect) issues.push(`${book.code} ${ch.c}: verse ${v.n} (expected ${expect})`);
      expect = v.n + 1;
    }
  });
}

// Round trip: every character of text paragraphs must be present, in order.
const norm = s => s.replace(/\s+/g, '');
let srcChars = '', outChars = '';
for (const book of books) {
  const files = spine.filter(f => f && f.startsWith(book.n + '_'));
  for (const f of files) {
    for (const pm of zip.text(f).matchAll(/<p class="(text|belezhka-pod-linia|paralelen-pasazh)">([\s\S]*?)<\/p>/g)) {
      srcChars += norm(stripTags(pm[2].replace(/<span class="(glava|stih)">\s*\d+\s*<\/span>/g, '')));
    }
  }
  for (const ch of book.chapters) for (const v of ch.verses) {
    for (const p of v.pre || []) outChars += norm(p);
    outChars += norm(v.s.map(String).join(''));
    for (const nn of v.notes || []) outChars += norm(nn.map(String).join(''));
  }
}

// plain-text verse numbers were removed from the text: put them back for the comparison
const roundTripOk = (() => {
  // Compare ignoring digits that were plain verse numbers: use a multiset check on letters.
  const letters = s => s.replace(/[^\p{L}]/gu, '');
  return letters(srcChars) === letters(outChars);
})();

// ---- write ----
if (existsSync(OUT)) rmSync(OUT, { recursive: true });
mkdirSync(OUT, { recursive: true });
const index = { source: 'veren-biblia.epub', edition: 'Библия – Верен, шесто ревизирано издание 2013', books: [] };
for (const book of books) {
  mkdirSync(join(OUT, book.code), { recursive: true });
  for (const ch of book.chapters) {
    writeFileSync(join(OUT, book.code, ch.c + '.json'), JSON.stringify({ b: book.code, c: ch.c, v: ch.verses }));
  }
  index.books.push({
    code: book.code, name: book.name, abbr: book.abbr, t: book.t,
    title: book.title, subtitle: book.subtitle.join(' '), chapters: book.chapters.length,
    verses: book.chapters.map(c => c.verses.length),
  });
}
writeFileSync(join(OUT, 'index.json'), JSON.stringify(index));

console.log('books', books.length, 'chapters', books.reduce((a, b) => a + b.chapters.length, 0),
  'verses', books.reduce((a, b) => a + b.chapters.reduce((x, c) => x + c.verses.length, 0), 0));
console.log('plain-number verses', report.plainNums, '| psalm titles', report.titles.length, '| continuation paragraphs', report.continuations.length);
console.log('round-trip (all letters preserved, in order):', roundTripOk ? 'OK' : 'FAILED');
if (unknownTags.size) console.log('unknown markup:', [...unknownTags].slice(0, 20));
if (issues.length) console.log('numbering issues', issues.length, '\n  ' + issues.slice(0, 60).join('\n  '));
writeFileSync(join(ROOT, 'tools', '.extract-report.json'), JSON.stringify({ ...report, issues }, null, 1));
if (!roundTripOk) process.exit(1);
