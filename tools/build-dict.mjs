// The full scholarly dictionaries, unabridged, for „Пълен речник“ in the word popup and in Анализи → Дума.
//   Greek  – Liddell-Scott-Jones, the text of STEPBible's TFLSJ (Tyndale House, CC BY 4.0)
//   Hebrew – Brown-Driver-Briggs 1906, unabridged (public domain, digital text formatted by Eliran Wong)
// Reads tools/src/dict/ (npm run fetch-sources), writes app/data/dict/<G|H><number div 20>.json: { "G3120": html }.
// The sources are untrusted input: every tag is rebuilt from a short list, everything else becomes plain text.
import { readFileSync, writeFileSync, mkdirSync, rmSync, readdirSync, existsSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(ROOT, 'tools/src/dict'), OUT = join(ROOT, 'app/data/dict'), LEX = join(ROOT, 'app/data/lex');

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const decode = s => s.replace(/&(?:#x([0-9a-f]+)|#(\d+)|([a-z]+));/gi, (m, h, d, n) => (h ? String.fromCodePoint(parseInt(h, 16)) : d ? String.fromCodePoint(+d) : ENT[n.toLowerCase()] ?? m));
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const clean = s => esc(decode(s).replace(/[\u200e\u200f]/g, '').replace(/\s+/g, ' '));

/** tag handlers: name → [open(attributes), close]; a tag that is not listed is dropped, its text stays */
function rebuild(html, map) {
  let out = '';
  const stack = [];
  for (const m of html.matchAll(/<(\/?)([a-zA-Z][a-zA-Z0-9]*)([^<>]*)>|([^<]+|<)/g)) {
    if (m[4] != null) { out += clean(m[4]); continue; }
    const h = map[m[2].toLowerCase()];
    if (!h) continue;
    if (typeof h === 'string') { if (!m[1]) out += h; continue; }
    if (!m[1]) { const open = h(m[3]); if (open) { out += open[0]; stack.push([m[2].toLowerCase(), open[1]]); } else stack.push([m[2].toLowerCase(), '']); continue; }
    const at = stack.findLastIndex(x => x[0] === m[2].toLowerCase());
    if (at < 0) continue;
    while (stack.length > at) out += stack.pop()[1];
  }
  while (stack.length) out += stack.pop()[1];
  return out;
}
const wrap = (a, b) => () => [a, b];

// LSJ: „Refs 8th c.BC+“ hides the ancient passages in a tooltip; here they are kept as text that opens on a tap
const greek = html => rebuild(html, {
  b: wrap('<b>', '</b>'), i: wrap('<i>', '</i>'), u: wrap('<u>', '</u>'), br: '<br>',
  level1: wrap('<b class="l1">', '</b>'), level2: wrap('<b class="l2">', '</b>'), level3: wrap('<b class="l3">', '</b>'), level4: wrap('<b class="l4">', '</b>'),
  a: at => { const t = /title="([^"]*)"/.exec(at); return t ? [`<span class="rf" data-rf="${clean(t[1].replace(/_/g, '')).trim()}">`, '</span>'] : null; },
}).replace(/(?:<br>\s*){2,}/g, '<br>').replace(/<b class="(l\d)"><b>_*([^<]*)<\/b><\/b>/g, '<b class="$1">$2</b>').replace(/<(b|i|u)>\s*<\/\1>/g, '').trim();

const hebrew = html => rebuild(html, {
  p: wrap('<p>', '</p>'), b: wrap('<b>', '</b>'), i: wrap('<i>', '</i>'), sup: wrap('<sup>', '</sup>'), sub: wrap('<sub>', '</sub>'),
  heb: wrap('<bdi class="he" lang="he">', '</bdi>'), grk: wrap('<span class="gr" lang="grc">', '</span>'),
}).replace(/<p>\s*<\/p>/g, '').replace(/^<p><b>H\d+\.[^<]*<\/b><\/p>/, '').trim();

const inLex = new Set();
for (const f of readdirSync(LEX)) for (const k of Object.keys(JSON.parse(readFileSync(join(LEX, f), 'utf8')))) inLex.add(k.replace(/[A-Za-z]?\+?$/, ''));

const articles = new Map(), problems = [];
for (const f of ['tflsj1.txt', 'tflsj2.txt']) {
  if (!existsSync(join(SRC, f))) { console.error(`missing ${f}: npm run fetch-sources`); process.exit(1); }
  for (const line of readFileSync(join(SRC, f), 'utf8').split(/\r?\n/)) {
    if (!/^G\d/.test(line)) continue;
    const r = line.split('\t'), key = r[0].replace(/[A-Za-z]+$/, '');
    if (!r[7] || !inLex.has(key)) continue;
    const html = greek(r[7]);
    const have = articles.get(key);
    if (!have) articles.set(key, html); else if (!have.includes(html)) articles.set(key, have + '<hr>' + html);
  }
}
for (const e of JSON.parse(readFileSync(join(SRC, 'DictBDB.json'), 'utf8'))) {
  const m = /^H0*(\d+)[a-z]?$/i.exec(e.top || '');
  if (!m) continue;
  const key = 'H' + m[1].padStart(4, '0');
  if (inLex.has(key)) articles.set(key, (articles.has(key) ? articles.get(key) + '<hr>' : '') + hebrew(e.def));
}
// nothing but the allowed tags may reach the page
const ALLOWED = /^<(?:\/?(?:b|i|u|p|sup|sub|bdi|span)|br|hr|b class="l\d"|bdi class="he" lang="he"|span class="gr" lang="grc"|span class="rf" data-rf="[^"<>]*")>$/;
for (const [k, h] of articles) for (const t of h.match(/<[^>]*>/g) || []) if (!ALLOWED.test(t)) { problems.push(`${k}: ${t.slice(0, 80)}`); break; }
if (problems.length) { console.error(problems.slice(0, 20).join('\n')); process.exit(1); }

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
const buckets = new Map();
for (const [k, h] of articles) { const b = k[0] + Math.floor(+k.slice(1) / 20); if (!buckets.has(b)) buckets.set(b, {}); buckets.get(b)[k] = h; }
let bytes = 0;
for (const [b, o] of buckets) { const s = JSON.stringify(o); bytes += Buffer.byteLength(s); writeFileSync(join(OUT, b + '.json'), s); }
const g = [...articles.keys()].filter(k => k[0] === 'G').length, all = [...inLex];
console.log({ greek: g, hebrew: articles.size - g, ofGreek: all.filter(k => k[0] === 'G').length, ofHebrew: all.filter(k => k[0] === 'H' && +k.slice(1) < 9000).length, files: buckets.size, MB: +(bytes / 1e6).toFixed(1) });
