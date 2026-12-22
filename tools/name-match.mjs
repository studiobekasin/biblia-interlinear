// How alike are an English Bible name and a Bulgarian spelling? Used only to CHOOSE among names that really stand
// in the person's own verses (or in our Hebrew/Greek lexicon) – never to make a name up.
const EN = [[/sch|sh|tz|ts|z|c(?=[eiy])|s|x/g, 's'], [/ch|ck|k|q|c/g, 'k'], [/ph|f|p/g, 'p'], [/th|t/g, 't'], [/b|v|w/g, 'b'], [/j|y/g, 'i']];
const BG = [[/[сзшжцщч]/g, 's'], [/к/g, 'k'], [/х/g, 'h'], [/[фп]/g, 'p'], [/т/g, 't'], [/[бв]/g, 'b'], [/д/g, 'd'], [/г/g, 'g'], [/л/g, 'l'], [/м/g, 'm'], [/н/g, 'n'], [/р/g, 'r'], [/ю/g, 'u'], [/я/g, 'a'], [/[йиь]/g, 'i'], [/[ъа]/g, 'a'], [/[еэ]/g, 'e'], [/о/g, 'o'], [/у/g, 'u']];
const run = (s, t) => t.reduce((x, [a, b]) => x.replace(a, b), s).replace(/([^aeiou])\1+/g, '$1');
const en = s => run(s.toLowerCase().replace(/[^a-z]/g, ''), EN), bg = s => run(s.toLowerCase().replace(/[^а-я]/g, ''), BG);
const V = c => 'aeiou'.includes(c);
const gap = c => (V(c) ? 0.15 : c === 'h' ? 0.2 : 1);
const sub = (a, b) => (a === b ? 0 : V(a) && V(b) ? 0.12 : (a === 'h' && b === 'k') || (a === 'k' && b === 'h') ? 0.1 : (a === 'h' && b === 'g') || (a === 'g' && b === 'h') ? 0.4 : (a === 'd' && b === 't') || (a === 't' && b === 'd') ? 0.5 : 1.4);
export function distance(english, bulgarian) {
  const a = en(english), b = bg(bulgarian);
  if (!a || !b) return 9;
  let row = [0]; for (const c of b) row.push(row.at(-1) + gap(c));
  for (const x of a) { const next = [row[0] + gap(x)]; for (let j = 0; j < b.length; j++) next.push(Math.min(row[j] + sub(x, b[j]), row[j + 1] + gap(x), next[j] + gap(b[j]))); row = next; }
  const cons = Math.max(1.5, [...a].filter(c => !V(c) && c !== 'h').length);
  return row.at(-1) / cons;
}
