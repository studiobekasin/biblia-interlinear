// Builds app/data/realia.json for „Артефакти“: measures and money with modern
// equivalents, photos of real coins and weights, objects with building instructions
// (drawn in the app as a draft from the measures) and the verses where each is mentioned.
// Reads the interlinear (app/data/il), the lexicon (app/data/lex) and the Veren text
// (only to find how Veren names the stones of the breastpiece). Stops on any problem.
import { readFile, writeFile, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { WAGE, DENARIUS_SILVER_KG, CATS, UNITS, IMAGE_TEXT, IMAGE_REFS, FINDS, FIND_GROUPS, OBJECTS, STONES, FOUNDATIONS } from './realia-data.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const APP = join(ROOT, 'app');
const { tokenize, verseText } = await import(pathToFileURL(join(APP, 'js/tokenize.js')).href);
const idx = JSON.parse(await readFile(join(APP, 'data/veren/index.json'), 'utf8'));
const books = idx.books;
const bookIx = new Map(books.map((b, i) => [b.code, i]));
const problems = [];

const lex = {};
for (const f of await readdir(join(APP, 'data/lex'))) Object.assign(lex, JSON.parse(await readFile(join(APP, 'data/lex', f), 'utf8')));

const pack = (bi, c, v) => (bi << 16) | (c << 8) | v;
const versesIn = (bi, c) => books[bi].verses[c - 1] || 0;

// "Exo" | "Exo.25" | "Exo.25-27" | "Exo.25.10" | "Exo.25.10-22" → predicate + list of verses
function range(spec) {
  const m = /^([1-3]?[A-Za-z]{2,3})(?:\.(\d+)(?:-(\d+))?(?:\.(\d+)(?:-(\d+))?)?)?$/.exec(spec);
  if (!m || !bookIx.has(m[1])) { problems.push(`bad range: ${spec}`); return { has: () => false, list: [] }; }
  const bi = bookIx.get(m[1]);
  const c0 = m[2] ? +m[2] : 1, c1 = m[4] ? c0 : m[3] ? +m[3] : m[2] ? c0 : books[bi].chapters;
  const v0 = m[4] ? +m[4] : null, v1 = m[5] ? +m[5] : v0;
  if (c1 > books[bi].chapters) problems.push(`range past the end of the book: ${spec}`);
  if (v0 != null && v1 > versesIn(bi, c0)) problems.push(`range past the end of the chapter: ${spec}`);
  const list = [];
  for (let c = c0; c <= c1; c++) for (let v = v0 ?? 1; v <= (v0 != null ? v1 : versesIn(bi, c)); v++) list.push(pack(bi, c, v));
  const set = new Set(list);
  return { has: id => set.has(id), list };
}
const anyOf = specs => { const rs = (specs || []).map(range); return id => rs.some(r => r.has(id)); };

// every occurrence of every key in the interlinear: key → [packed verse ids]
const occ = new Map();
const ilCache = new Map();
for (const [bi, b] of books.entries()) {
  for (let c = 1; c <= b.chapters; c++) {
    const p = join(APP, `data/il/${b.code}/${c}.json`);
    if (!existsSync(p)) continue;
    const il = JSON.parse(await readFile(p, 'utf8'));
    ilCache.set(`${bi}.${c}`, il);
    for (const [v, iv] of Object.entries(il.v || {})) {
      const seen = new Set();
      for (const w of iv.w || []) {
        if (w[5] === 'K' || w[5] === 'X') continue;                     // not in the text Veren follows
        for (const m of (w[3] || '').matchAll(/\{?([HG]\d{4}[A-Z]?)\}?/g)) {
          const k = m[1];
          if (seen.has(k)) continue;
          seen.add(k);
          if (!occ.has(k)) occ.set(k, []);
          occ.get(k).push(pack(bi, c, +v));
        }
      }
    }
  }
}
const occOf = k => occ.get(k) || (/[A-Z]$/.test(k) ? [] : [...occ].filter(([x]) => x.replace(/[A-Z]$/, '') === k).flatMap(([, l]) => l));

// ---------- units
const units = [];
const byKey = {};
for (const u of UNITS) {
  if (!CATS[u.cat]) problems.push(`unknown category ${u.cat} (${u.id})`);
  for (const k of u.keys) if (!lex[k]) problems.push(`unit ${u.id}: key ${k} not in the lexicon`);
  const only = u.only ? anyOf(u.only) : null;
  const refs = u.keys.flatMap(k => occOf(k)).filter(id => !only || only(id));
  if (!refs.length) problems.push(`unit ${u.id}: no verse found`);
  if (u.img && !IMAGE_TEXT[u.img]) problems.push(`unit ${u.id}: image ${u.img} has no caption`);
  const out = { id: u.id, cat: u.cat, bg: u.bg, keys: u.keys, note: u.note, n: refs.length };
  for (const f of ['m', 'l', 'kg', 'lo', 'hi', 'den', 'gold', 'img', 'img2', 'keyNote']) if (u[f] != null) out[f] = u[f];
  if (u.only) out.r = [...new Set(refs)].sort((a, b) => a - b);           // the unit applies only in these verses
  if (u.kg && !u.gold && u.cat === 'weight') out.silverDen = +(u.kg / DENARIUS_SILVER_KG).toFixed(3);
  units.push(out);
  for (const k of u.keys) (byKey[k] ||= []).push(u.id);
}
// a key that is two units must have disjoint verse lists
for (const [k, ids] of Object.entries(byKey)) if (ids.length > 1) {
  const lists = ids.map(id => units.find(u => u.id === id)).map(u => u.r);
  if (lists.some(l => !l)) problems.push(`key ${k} is in several units, one without a verse list: ${ids}`);
  else { const all = lists.flat(); if (new Set(all).size !== all.length) problems.push(`key ${k}: units ${ids} overlap`); }
}

// ---------- objects
const objects = [];
for (const o of OBJECTS) {
  const mentions = new Set();
  for (const [k, f = {}] of o.keys || []) {
    if (!lex[k]) problems.push(`object ${o.id}: key ${k} not in the lexicon`);
    const only = f.only ? anyOf(f.only) : null, except = f.except ? anyOf(f.except) : null;
    const hits = occOf(k).filter(id => (!only || only(id)) && (!except || !except(id)));
    if (!hits.length) problems.push(`object ${o.id}: key ${k} found nowhere`);
    hits.forEach(id => mentions.add(id));
  }
  for (const s of o.refs || []) range(s).list.forEach(id => mentions.add(id));
  const build = o.build.map(s => { const r = range(s); return [r.list[0], r.list[r.list.length - 1]]; });
  build.forEach(([a]) => mentions.add(a));
  const out = { id: o.id, bg: o.bg, drawing: o.drawing, note: o.note, dims: o.dims, build, keys: (o.keys || []).map(([k, f]) => (f ? [k, 1] : [k])), m: [...mentions].sort((a, b) => a - b) };
  // restricted keys: the popup shows the object only in its own verses
  if (o.stones) {
    // the names Veren gives the stones, read from the verses themselves
    const r = range(o.stonesIn);
    const names = {};
    for (const id of r.list) {
      const bi = id >>> 16, c = (id >>> 8) & 255, v = id & 255;
      const il = ilCache.get(`${bi}.${c}`);
      const text = JSON.parse(await readFile(join(APP, `data/veren/${books[bi].code}/${c}.json`), 'utf8'));
      const vv = text.v.find(x => x.n === v);
      const toks = tokenize(verseText(vv.s));
      il.v[v].w.forEach((w, wi) => {
        const m = /\{([HG]\d{4}[A-Z]?)\}/.exec(w[3]);
        if (!m || !o.stones.flat().includes(m[1])) return;
        const seg = w[3].split('/').findIndex(p => p.includes(m[1]));        // H9002/{H1304A}: the „и“ prefix is segment 0
        const js = il.v[v].a.map((x, j) => (x >= 0 && x >> 3 === wi && (x & 7) === seg ? j : -1)).filter(j => j >= 0);
        const words = js.map(j => toks[j]?.w).filter(t => t && !/^(и|да|на|с|в|от)$/i.test(t));
        names[m[1]] = { bg: words.join(' '), he: w[0].split('/').pop() };
      });
    }
    out.stones = o.stones.map(row => row.map(k => {
      if (!names[k]?.bg) problems.push(`breastpiece: no Veren word for stone ${k}`);
      return { k, bg: names[k]?.bg || '', he: (names[k]?.he || '').replace(/[\u0591-\u05AF\u05BD\u05C0\u05C3]/g, '') };
    }));
  }
  if (!out.m.length) problems.push(`object ${o.id}: no mentions`);
  objects.push(out);
}

// ---------- images
const credits = JSON.parse(await readFile(join(ROOT, 'tools/realia-img.json'), 'utf8'));
const images = {};
const texts = { ...IMAGE_TEXT, ...Object.fromEntries(Object.entries(FINDS).map(([id, f]) => [id, f[2]])) };
for (const id of Object.keys(IMAGE_REFS)) if (!IMAGE_TEXT[id]) problems.push(`IMAGE_REFS: unknown image ${id}`);
for (const [id, text] of Object.entries(texts)) {
  const cr = credits[id];
  if (!cr?.length) { problems.push(`image ${id}: not downloaded (npm run realia-img)`); continue; }
  for (const c of cr) if (!existsSync(join(APP, 'data/img/realia', c.file))) problems.push(`image file missing: ${c.file}`);
  images[id] = { files: cr.map(c => c.file), text, credit: cr.map(c => ({ a: c.author, l: c.licence, u: c.url })).filter((c, i, a) => a.findIndex(x => x.u === c.u) === i) };
  // where in the Bible: the verses of the units shown on it, plus the ones chosen by hand (those come first)
  const own = (FINDS[id]?.[3] || IMAGE_REFS[id] || []).flatMap(s => range(s).list);
  const viaUnits = UNITS.filter(u => u.img === id || u.img2 === id).flatMap(u => { const only = u.only ? anyOf(u.only) : null; return u.keys.flatMap(k => occOf(k)).filter(x => !only || only(x)); });
  images[id].r = [...new Set([...own, ...viaUnits])].sort((a, b) => a - b);
  images[id].k = [...new Set(own)].length && viaUnits.length ? [...new Set(own)] : undefined;
  if (!images[id].r.length) problems.push(`image ${id}: no verse`);
  if (FINDS[id]) { if (!FIND_GROUPS[FINDS[id][0]]) problems.push(`find ${id}: unknown group`); images[id].g = FINDS[id][0]; images[id].bg = FINDS[id][1]; }
}
for (const u of units) for (const f of ['img', 'img2']) if (u[f] && !images[u[f]]) problems.push(`unit ${u.id}: image ${u[f]} unknown`);

// ---------- precious stones: every verse listed must name the stone in Veren
const plain = new Map();
async function verse(id) {
  const bi = id >>> 16, c = (id >>> 8) & 255, k = `${bi}.${c}`;
  if (!plain.has(k)) plain.set(k, JSON.parse(await readFile(join(APP, `data/veren/${books[bi].code}/${c}.json`), 'utf8')));
  return verseText(plain.get(k).v.find(x => x.n === (id & 255)).s);
}
const stones = [];
for (const s of STONES) {
  const refs = new Set();
  for (const [k, f = {}] of s.keys) {
    if (!lex[k]) problems.push(`stone ${s.id}: key ${k} not in the lexicon`);
    const only = f.only ? anyOf(f.only) : null, hits = occOf(k).filter(id => !only || only(id));
    if (!hits.length) problems.push(`stone ${s.id}: key ${k} found nowhere`);
    for (const id of hits) {
      if (!s.re.test(await verse(id))) problems.push(`stone ${s.id}: ${books[id >>> 16].code} ${(id >>> 8) & 255}:${id & 255} does not name it`);
      refs.add(id);
    }
  }
  const imgs = s.imgs.map(([id, text, tag]) => {
    const c = credits[id]?.[0];
    if (!c || !existsSync(join(APP, 'data/img/realia', c.file))) { problems.push(`stone ${s.id}: picture ${id} not downloaded (npm run realia-img)`); return null; }
    return { f: c.file, text, tag, a: c.author, l: c.licence, u: c.url };
  });
  const words = s.keys.map(([k]) => ({ k, l: lex[k]?.l || '', x: lex[k]?.x || '' }));
  stones.push({ id: s.id, bg: s.bg, words, note: s.note, sure: s.sure, imgs, r: [...refs].sort((a, b) => a - b) });
}
{
  // the foundations stand in the order of the text
  const text = (await Promise.all(range('Rev.21.19-20').list.map(verse))).join(' ');
  let at = -1;
  for (const id of FOUNDATIONS) {
    const s = STONES.find(x => x.id === id), m = new RegExp(s?.re.source, 'gi');
    m.lastIndex = at + 1;
    const hit = m.exec(text);
    if (!hit) problems.push(`foundation ${id}: not in this order in Rev 21:19-20`); else at = hit.index;
  }
  for (const k of (objects.find(o => o.stones)?.stones || []).flat().map(x => x.k)) if (!STONES.some(s => s.keys.some(([x]) => x === k))) problems.push(`breastpiece stone ${k} has no card`);
}

const wage = { ...WAGE, dayMin: +(WAGE.minMonth / WAGE.days).toFixed(2), dayAvg: +(WAGE.avgMonth / WAGE.days).toFixed(2) };
const data = { wage, groups: FIND_GROUPS, cats: CATS, units, byKey, objects, images, stones, foundations: FOUNDATIONS };
if (problems.length) { console.error([...new Set(problems)].join('\n')); throw new Error(`${new Set(problems).size} problems`); }
const json = JSON.stringify(data);
await writeFile(join(APP, 'data/realia.json'), json);

// restamp the service worker so the new data is fetched
const swPath = join(APP, 'sw.js');
const sw = await readFile(swPath, 'utf8');
const stamp = 'build-' + createHash('sha1').update(json + sw.replace(/build-[0-9a-f]+/, '')).digest('hex').slice(0, 10);
await writeFile(swPath, sw.replace(/build-[0-9a-f]+/, stamp));

console.log({
  units: units.length, unitVerses: units.reduce((s, u) => s + u.n, 0), objects: objects.length,
  mentions: Object.fromEntries(objects.map(o => [o.id, o.m.length])), images: Object.keys(images).length, gems: stones.length, gemVerses: stones.reduce((n, s) => n + s.r.length, 0),
  stones: objects.find(o => o.stones)?.stones.map(r => r.map(s => s.bg).join(', ')).join(' | '),
  wage: `${wage.dayMin}–${wage.dayAvg} € на ден`, bytes: json.length, sw: stamp,
});
