// Числова стойност: every Hebrew letter is also a number (א = 1 … ת = 400). Vowel points and accents do not count,
// and a final letter has the value of its usual form (ך = 20, ם = 40, ן = 50, ף = 80, ץ = 90).
const VALUE = { א: 1, ב: 2, ג: 3, ד: 4, ה: 5, ו: 6, ז: 7, ח: 8, ט: 9, י: 10, כ: 20, ך: 20, ל: 30, מ: 40, ם: 40, נ: 50, ן: 50, ס: 60, ע: 70, פ: 80, ף: 80, צ: 90, ץ: 90, ק: 100, ר: 200, ש: 300, ת: 400 };

export const hebrewLetters = s => [...(s || '').normalize('NFD')].filter(ch => VALUE[ch]);
export const gematria = s => hebrewLetters(s).reduce((n, ch) => n + VALUE[ch], 0);

/** The letters with their values, right to left like the word itself. */
export function lettersHtml(s) {
  const l = hebrewLetters(s);
  return `<div class="gm-letters" dir="rtl">${l.map(ch => `<span><b lang="he">${ch}</b><i>${VALUE[ch]}</i></span>`).join('')}</div>`;
}

/** Strong's number of the root a word is derived from, only where the lexicon says it plainly ("from H1254"). */
export function rootOf(lex) {
  // "or shalom (…); from H7999": the spelling variants before the semicolon do not matter
  const d = (lex?.d || '').replace(/^or [^;]*;\s*/i, '');
  const m = /^(?:[a-z ()-]*\b)?(?:from|of) H(\d{1,4})\b/i.exec(d);
  if (m && /^\s*(\([^)]*\))?\s*and H\d/.test(d.slice(m[0].length))) return null;   // a compound of two words has no single root
  return m && !/same as|perhaps|probably|apparently|uncertain|\bor\b/i.test(m[0]) ? 'H' + m[1].padStart(4, '0') : null;
}
export const isRoot = lex => /^(a |an )?(primitive|prim\.) root/i.test(lex?.d || '');
export const firstForm = s => (s || '').split(/,| \/ /)[0].trim();
