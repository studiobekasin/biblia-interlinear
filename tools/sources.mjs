// Parsers for the STEPBible (Tyndale House, CC BY 4.0) tagged original texts:
// TAHOT (Hebrew/Aramaic OT) and TAGNT (Greek NT).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const REF_RE = /^([1-3A-Z][A-Za-z0-9]{2})\.(\d+)\.(\d+)((?:[\[({][\d.]+[\])}])*)#(\d+)=([^\t]*)$/;

// Alternative references in brackets: (Heb) / [KJV] / {other}
function altRefs(s) {
  const out = {};
  for (const m of s.matchAll(/([\[({])([\d.]+)[\])}]/g)) {
    const parts = m[2].split('.').map(Number);
    const key = m[1] === '(' ? 'p' : m[1] === '[' ? 'k' : 'o';
    out[key] = parts.length === 2 ? parts : [null, parts[0]];
  }
  return out;
}

/** Hebrew OT: returns array of verses [{ b, c, v, alt, words: [...] }] in file order. */
export function readTAHOT(dir) {
  const verses = [];
  let cur = null;
  for (const f of ['tahot1.txt', 'tahot2.txt', 'tahot3.txt', 'tahot4.txt']) {
    for (const line of readFileSync(join(dir, f), 'utf8').split(/\r?\n/)) {
      const cols = line.split('\t');
      const m = REF_RE.exec(cols[0]);
      if (!m) continue;
      const [, b, c, v, alt, , type] = m;
      if (/^K/.test(type)) continue; // Ketiv: translators follow the Qere
      const key = `${b}.${c}.${v}`;
      if (!cur || cur.key !== key) {
        cur = { key, b, c: +c, v: +v, alt: altRefs(alt), words: [] };
        verses.push(cur);
      }
      cur.words.push({
        w: cols[1], tr: cols[2], en: cols[3], st: cols[4], mo: cols[5],
        type, root: cols[8], alt: altRefs(alt),
      });
    }
  }
  return verses;
}

/** Greek NT: words in NA and/or TR editions (pure "Other" readings dropped). */
export function readTAGNT(dir) {
  const verses = [];
  let cur = null;
  for (const f of ['tagnt1.txt', 'tagnt2.txt']) {
    for (const line of readFileSync(join(dir, f), 'utf8').split(/\r?\n/)) {
      const cols = line.split('\t');
      const m = REF_RE.exec(cols[0]);
      if (!m) continue;
      const [, b, c, v, alt, , type] = m;
      if (!/[NnKk]/.test(type)) continue;
      const key = `${b}.${c}.${v}`;
      if (!cur || cur.key !== key) {
        cur = { key, b, c: +c, v: +v, alt: altRefs(alt), words: [] };
        verses.push(cur);
      }
      const gm = /^(.*?)\s*\((.*)\)\s*$/.exec(cols[1]) || [, cols[1], ''];
      const [st, mo] = cols[3].split('=');
      const [lemma, lgloss] = (cols[4] || '').split('=');
      cur.words.push({
        w: gm[1], tr: gm[2], en: cols[2], st, mo, lemma, lgloss, type,
        sub: cols[9] || '', alt: altRefs(alt),
      });
    }
  }
  return verses;
}
