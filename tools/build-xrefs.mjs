// Builds the cross-reference graph from the Veren notes (outgoing references
// written by the Veren editors, and the reverse: who refers to each verse).
// Reads app/data/veren/ only; writes app/data/xref/<Book>.json
//   { "c:v": { o: [targets], i: [sources] } }
// Each location is packed as (book*256 + chapter)*256 + verse (book = index in index.json).
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { linkifyRefs } from '../app/js/refs.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const VEREN = join(ROOT, 'app', 'data', 'veren');
const OUT = join(ROOT, 'app', 'data', 'xref');
const index = JSON.parse(readFileSync(join(VEREN, 'index.json'), 'utf8'));
const bi = new Map(index.books.map((b, i) => [b.code, i]));
const pack = (b, c, v) => (bi.get(b) * 256 + c) * 256 + v;
const exists = new Set();
const chapters = new Map();
for (const b of index.books) for (let c = 1; c <= b.chapters; c++) {
  const ch = JSON.parse(readFileSync(join(VEREN, b.code, c + '.json'), 'utf8'));
  chapters.set(`${b.code}.${c}`, ch);
  for (const v of ch.v) exists.add(pack(b.code, c, v.n));
}
const out = new Map(), inc = new Map();
const add = (m, k, x) => { if (!m.has(k)) m.set(k, new Set()); m.get(k).add(x); };
let links = 0, bad = 0;
for (const b of index.books) for (let c = 1; c <= b.chapters; c++) {
  for (const v of chapters.get(`${b.code}.${c}`).v) {
    const src = pack(b.code, c, v.n);
    for (const note of v.notes || []) {
      const t = note.map(String).join('');
      if (!/^\s*\(\d+\)/.test(t)) continue;
      for (const p of linkifyRefs(t, { b: b.code, c })) {
        if (typeof p === 'string') continue;
        const vs = p.ref.vs.length ? p.ref.vs : [1];
        for (const tv of vs) {
          if (!bi.has(p.ref.b)) { bad++; continue; }
          const dst = pack(p.ref.b, p.ref.c, tv);
          if (!exists.has(dst)) { bad++; continue; }
          if (dst === src) continue;
          add(out, src, dst); add(inc, dst, src); links++;
        }
      }
    }
  }
}
if (existsSync(OUT)) rmSync(OUT, { recursive: true });
mkdirSync(OUT, { recursive: true });
const files = new Map();
for (const key of new Set([...out.keys(), ...inc.keys()])) {
  const b = index.books[Math.floor(key / 65536)].code;
  const c = Math.floor(key / 256) % 256, v = key % 256;
  if (!files.has(b)) files.set(b, {});
  const e = {};
  if (out.has(key)) e.o = [...out.get(key)].sort((x, y) => x - y);
  if (inc.has(key)) e.i = [...inc.get(key)].sort((x, y) => x - y);
  files.get(b)[`${c}:${v}`] = e;
}
for (const [b, obj] of files) writeFileSync(join(OUT, b + '.json'), JSON.stringify(obj));
console.log('cross-reference links', links, '| unresolved', bad, '| verses with links', out.size + '/' + inc.size);
