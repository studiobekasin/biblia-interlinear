// Shared word tokenizer: used by the build tools (Node) AND the browser,
// so word indexes in the alignment data always match what the reader shows.
// A word = letters/marks, optionally joined by a hyphen or apostrophe (по-голямото).
export const WORD_RE = /[\p{L}\p{M}]+(?:[-‑'’][\p{L}\p{M}]+)*/gu;

/** Split a plain string into words: [{ w, s, e }] with start/end offsets. */
export function tokenize(text) {
  const out = [];
  WORD_RE.lastIndex = 0;
  let m;
  while ((m = WORD_RE.exec(text))) out.push({ w: m[0], s: m.index, e: m.index + m[0].length });
  return out;
}

/** Plain text of a verse made of segments (strings, ref numbers, '\n'). */
export function verseText(segs) {
  let t = '';
  for (const s of segs) if (typeof s === 'string') t += s;
  return t;
}
