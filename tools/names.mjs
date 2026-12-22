// data/geo/names.json: which person (family tree) and which place a NAME stands for, by its Hebrew/Greek word.
// The lexicon gives every bearer of a name an entry of his own (H3063G, H3063H …). An entry is tied to a person or a
// place only when the word stands in that person's/place's own verses and the names agree. Nothing is guessed:
// what stays ambiguous is kept verse by verse, or left out.
//   KEY: { p: person, w: 1 when the word often means the tribe or land named after the person,
//          pv: [[person, verse, …], …], l: place, lv: [[place, verse, …], …], g: 1 for „citizen of / descendant of“,
//          x: { r: first verse, s: [brothers and sisters] } for a person without parents or children in the data,
//          o: another father named by the lexicon (the sources differ),
//          m: meaning of the name (Bulgarian, tools/name-meanings.tsv), e: the same from the English lexicon }
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';

const base = k => k.replace(/[A-Za-z]$/, '');
const norm = s => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z]/g, '');
// the same name in two English spellings: Jehoram/Joram stay apart, Hezron/Hesron and Pharez/Perez meet
const bones = s => norm(s).replace(/^je(?=[aeiou])/, '').replace(/ph/g, 'p').replace(/ck|ch|c|q|k/g, 'k').replace(/sh|z|x|ts|s/g, 's').replace(/th/g, 't').replace(/[yj]/g, 'i').replace(/[wv]/g, 'b').replace(/[aeiouh]/g, '').replace(/(.)\1+/g, '$1');

export async function buildNames({ APP, lex, books, places, tree, treeKeep, tPeople, vref, bgName, problems }) {
  const conc = {};
  for (const f of await readdir(join(APP, 'data/conc'))) Object.assign(conc, JSON.parse(await readFile(join(APP, 'data/conc', f), 'utf8')));
  const meaning = new Map((await readFile(new URL('./name-meanings.tsv', import.meta.url), 'utf8')).split(/\r?\n/).filter(l => l && l[0] !== '#').map(l => l.split('|')));
  // glosses of the rarer names, by their wording in the English lexicon; "-" = nothing useful
  const gloss = new Map((await readFile(new URL('./name-glosses.tsv', import.meta.url), 'utf8')).split(/\r?\n/).filter(l => l && l[0] !== '#').map(l => l.split('|')));
  for (const k of meaning.keys()) if (!Object.keys(lex).some(x => base(x) === k)) problems.push(`name meaning for an unknown word: ${k}`);
  const versesOf = k => { let a = 0; return [...new Set((conc[k] || []).map(d => Math.floor((a += d) / 256)))]; };
  const spell = k => { const e = lex[k]; const eq = /§\s*([^<="]*?)\s*=/.exec(e.m || '')?.[1] || ''; return [...(e.g || '').replace(/\([^)]*\)/g, '').split(/[,;:/]|\bor\b/), ...eq.split(/,|\bor\b/)].map(s => s.trim()).filter(s => norm(s).length > 1); };

  // verse → people / places that stand in it
  const at = new Map(), put = (v, t, i) => { if (!at.has(v)) at.set(v, { p: [], l: [] }); at.get(v)[t].push(i); };
  treeKeep.forEach((q, i) => q.verses.forEach(v => put(v, 'p', i)));
  places.forEach(p => p.r.forEach(v => put(v, 'l', p.i)));
  const pNames = treeKeep.map(q => ({ n: new Set(q.names.map(norm)), b: new Set(q.names.map(bones).filter(x => x.length > 1)), k: q.key && base(q.key) }));
  const byI = new Map(places.map(p => [p.i, p]));
  const plain = en => norm(en.replace(/\s+\d+$/, '').replace(/^(Mount|Valley of|Land of) /, ''));
  const lNames = new Map(places.map(p => [p.i, { n: plain(p.en), k: p.key && base(p.key) }]));

  const out = {}, stat = { names: 0, people: 0, peopleByVerse: 0, places: 0, citizens: 0, meanings: 0, noFather: 0 };
  const keys = Object.keys(lex).filter(k => /^N:/.test(lex[k].p || '') && conc[k]);
  const tally = (k, t, same) => {
    const hits = new Map(); let any = 0;
    for (const v of versesOf(k)) {
      const all = (at.get(v)?.[t] || []).filter(same);
      if (all.length) any++;
      if (all.length === 1) { if (!hits.has(all[0])) hits.set(all[0], []); hits.get(all[0]).push(v); }
    }
    return { hits: [...hits].sort((a, b) => b[1].length - a[1].length), any };
  };
  for (const k of keys) {
    const e = lex[k], o = {}, sp = spell(k), ns = new Set(sp.map(norm)), bs = new Set(sp.map(bones).filter(x => x.length > 1)), total = versesOf(k).length;
    const type = e.p.slice(2), citizen = /[LPT]G/.test(type);
    if (/-P( |$)/.test(type)) {
      const { hits } = tally(k, 'p', i => pNames[i].k === base(k) || [...ns].some(n => pNames[i].n.has(n)) || [...bs].some(b => pNames[i].b.has(b)));
      const sum = hits.reduce((n, h) => n + h[1].length, 0);
      if (sum && hits[0][1].length / sum >= 0.8) {
        o.p = hits[0][0];
        if (total > 12 && hits[0][1].length / total < 0.7) { o.w = 1; o.pv = [[o.p, ...hits[0][1]]]; }
      } else if (sum) o.pv = hits.map(([i, vs]) => [i, ...vs]);
      // the source has the wrong bearer of the name when a man's entry meets a woman
      const sx = /^N-([MF])-P/.exec(type)?.[1];
      if (o.p != null && sx && (sx === 'F') !== (tree.people[o.p].sx === 'f')) { delete o.p; delete o.w; delete o.pv; stat.sexMismatch = (stat.sexMismatch || 0) + 1; }
    }
    const { hits } = tally(k, 'l', i => lNames.get(i).k === base(k));
    const byName = tally(k, 'l', i => ns.has(lNames.get(i).n)).hits;
    const L = hits.length ? hits : byName, sum = L.reduce((n, h) => n + h[1].length, 0);
    const agrees = i => ns.has(lNames.get(i).n);
    const proper = /^[(\s]*[A-Z]/.test(e.g || '');          // „south“ is the Negeb only in the verses that say so
    if (/L/.test(type)) {
      if (proper && sum && L[0][1].length / sum >= 0.9 && (agrees(L[0][0]) || L[0][1].length / total >= 0.5)) o.l = L[0][0];
      else if (sum) o.lv = L.map(([i, vs]) => [i, ...vs]);
      else if (!citizen && proper) { const u = places.filter(p => agrees(p.i)); if (u.length === 1) o.l = u[0].i; }
    } else if (sum) o.lv = L.map(([i, vs]) => [i, ...vs]);     // a person's or people's name that also names a land, where the place data say so
    if (citizen) o.g = 1;
    out[k] = o;
  }
  // a Greek place name that is still open: the place of its Hebrew name (Babylon in Mt 1 and Acts 7)
  const hebOf = k => (k[0] === 'G' ? (lex[k].pl || []).map(p => p[0]).find(x => out[x]?.l != null && !out[x].g) : null);
  for (const k of keys) if (/L( |$)/.test(lex[k].p) && out[k].l == null) { const h = hebOf(k); if (h) out[k].l = out[h].l; }
  // „Moabite, from Moab“: the place of the word it is formed from
  for (const k of keys) {
    const o = out[k];
    if (!o.g || o.l != null) continue;
    const m = /(?:from|of) ([HG])(\d{1,4})\b/.exec(lex[k].d || '');
    if (!m || /perhaps|probably|same (form )?as|in the sense/.test(lex[k].d.slice(0, m.index + 1))) continue;
    const src = m[1] + m[2].padStart(4, '0'), byL = new Map();
    for (const x of keys) if (base(x) === src && out[x].l != null && !out[x].g) byL.set(out[x].l, (byL.get(out[x].l) || 0) + versesOf(x).length);
    const ls = [...byL].sort((a, b) => b[1] - a[1]);
    if (ls.length && (ls.length === 1 || ls[0][1] >= 3 * ls[1][1])) o.l = ls[0][0];
    // „Levite, patronymic from Levi“: the forefather, when one bearer of the name clearly stands out
    else if (/patronym/.test(lex[k].d)) {
      const c = keys.filter(x => base(x) === src && out[x].p != null).map(x => [out[x].p, versesOf(x).length]).sort((a, b) => b[1] - a[1]);
      if (c.length && (c.length === 1 || c[0][1] >= 3 * c[1][1])) o.p = c[0][0];
    }
  }
  // the people of Israel, Judah … in Greek: named after the same forefather as in Hebrew
  for (const k of keys) {
    if (k[0] !== 'G' || out[k].l != null || out[k].p != null || out[k].g || !/L( |$)/.test(lex[k].p)) continue;
    const h = (lex[k].pl || []).map(p => p[0]).find(x => out[x]?.w);
    if (h) Object.assign(out[k], { p: out[h].p, w: 1 });
  }
  // people without any named parent, wife or child (Elijah, Martha): first mention, brothers and sisters
  const loose = tPeople.filter(p => !treeKeep.some(q => q.s === p.fields.personLookup)).map(p => ({ p, vs: new Set(vref(p.fields.verses)), n: new Set([p.fields.name, ...(p.fields.alsoCalled || '').split(',')].map(norm).filter(Boolean)) }));
  const looseKey = new Map(), pending = [];
  for (const k of keys) {
    const o = out[k];
    if (!/-P( |$)/.test(lex[k].p) || o.p != null || o.pv) continue;
    const ns = new Set(spell(k).map(norm)), vs = versesOf(k);
    const c = loose.filter(q => [...ns].some(n => q.n.has(n))).map(q => [q, vs.filter(v => q.vs.has(v)).length]).filter(x => x[1]).sort((a, b) => b[1] - a[1]);
    if (!c.length || c[0][1] / c.reduce((n, x) => n + x[1], 0) < 0.8 || /^(god|holy_spirit)_/.test(c[0][0].p.fields.personLookup)) continue;
    o.x = { r: [...c[0][0].vs][0] };
    if (!looseKey.has(c[0][0].p.id)) looseKey.set(c[0][0].p.id, k);
    pending.push([o, c[0][0].p.fields.siblings || []]);
  }
  for (const [o, sib] of pending) { const s = sib.map(id => looseKey.get(id)).map(k => k && bgName(k)).filter(Boolean); if (s.length) o.x.s = s; }
  // the lexicon names the father too („son of: Lot (H3876)“): where it disagrees with the tree, the link is not certain enough
  const conflicts = [];
  for (const k of keys) {
    const o = out[k];
    if (o.p == null || o.g) continue;
    const f = /(?:^|[>;\s])(?:son|daughter) of:? [^(<]*\(([HG]\d+[A-Za-z]?)\)/.exec((lex[k].m || '').split('§')[0])?.[1];
    if (!f) continue;
    const q = tree.people[o.p], parents = [q.f, q.m].filter(x => x != null);
    const fp = out[f]?.p;
    if (fp == null || !parents.length || parents.includes(fp)) continue;
    if (parents.some(x => pNames[x].k === base(f) || spell(f).some(s => pNames[x].b.has(bones(s))))) continue;   // the same name under another entry
    const fb = /:\s*([^;,(–]+)/.exec(lex[f].bg || '')?.[1]?.trim();
    if (fb) o.o = fb;
    conflicts.push(`${k} ${lex[k].g}: lexicon ${lex[f].g}, tree ${parents.map(x => tree.people[x].en).join('+')} (${versesOf(k).length}×)`);
  }
  // the meaning of the name; a Greek form takes it from its Hebrew name
  for (const k of keys) {
    const o = out[k], heb = k[0] === 'G' ? (lex[k].pl || []).map(p => p[0]).find(x => /^N:/.test(lex[x]?.p || '')) : null;
    const from = [k, heb].filter(Boolean);
    const bg = from.map(x => meaning.get(base(x))).find(Boolean);
    const en = from.map(x => /§[^=<]*=\s*"([^"<]{2,80})"/.exec(lex[x]?.m || '')?.[1]).find(Boolean);
    const enBg = en && gloss.get(en.trim());
    if (bg) o.m = bg; else if (enBg) { if (enBg !== '-') o.m = enBg; } else if (en) { o.e = en; problems.push(`name gloss not translated: ${en}`); }
    if (o.m) stat.meanings++;
    if (o.x) stat.alone = (stat.alone || 0) + 1;
    if (o.p != null) o.g ? stat.descendants = (stat.descendants || 0) + 1 : stat.people++; else if (o.pv) stat.peopleByVerse++;
    if (o.l != null) o.g ? stat.citizens++ : stat.places++;
    if (!Object.keys(o).length || (Object.keys(o).length === 1 && o.g)) delete out[k]; else stat.names++;
  }
  return { names: out, report: { ...stat, fatherConflicts: conflicts.length }, conflicts };
}
