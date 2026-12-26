// Searching the Bulgarian text. The whole text of Veren is kept in memory as numbers (data/bgc/text.bin, one or two
// bytes a word, made by tools/build-concordance-bg.mjs), so that a word, a phrase or „what comes next“ is found at
// once, without asking for more files. The text itself is only read. Also used by the build tool, to check itself.

/** the words typed, as they stand in the index */
export const splitWords = q => q.toLowerCase().match(/[а-яѝ]+(?:-[а-яѝ]+)*/g) || [];
// the forms of one word: ангел → ангела, ангели, ангелите; not Адам for „ад“
const ENDING = /^(а|я|о|е|и|й|у|ю|ът|ят|та|то|те|ия|ият|ите|ето|ета|етата|ата|ята|ото|ове|овете|ища|ищата|ни|на|но|ен)?$/;
export const MAX_WORDS = 12;

/** bin: Uint8Array of text.bin; meta: index.json */
export function createText(bin, meta) {
  const SHOWN = meta.w.split(' '), W = SHOWN.map(w => w.toLowerCase()), F = W.length;
  const T = new Uint16Array(meta.tokens);         // the words of the Bible one after another
  const E = new Uint8Array(meta.tokens + 1);      // 1: a sentence ends after this word
  const N = new Uint32Array(F);                   // how often every form stands in the text
  const at = new Uint32Array(meta.verses + 1);    // where every verse begins
  const id = new Uint32Array(meta.verses);        // book << 16 | chapter << 8 | verse
  let nv = 0;
  meta.chapters.forEach((list, bi) => list.forEach((n, c) => { const v0 = n < 0 ? 0 : 1; for (let v = 0; v < Math.abs(n); v++) id[nv++] = (bi << 16) | ((c + 1) << 8) | (v + v0); }));
  for (let i = 0, t = 0, v = 0; i < bin.length; i++) {
    let x = bin[i];
    if (x === 0) { at[++v] = t; continue; }
    if (x === 1) { E[t - 1] = 1; continue; }
    if (x >= meta.two) x = meta.two + (x - meta.two) * 256 + bin[++i];
    N[T[t++] = x - 2]++;
  }
  const ix = new Map(W.map((w, i) => [w, i]));
  /** a word as Veren usually writes it: Бог, ГОСПОД, любов */
  const show = w => SHOWN[ix.get(w)] ?? w;
  const verseAt = t => { let lo = 0, hi = meta.verses - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (at[m] <= t) lo = m; else hi = m - 1; } return lo; };

  /** forms of a typed word: [form, how often, is it the same word (not only the same beginning)], the most used first */
  const memo = new Map();
  function formsOf(w, exact = false) {
    if (exact) return ix.has(w) ? [[w, N[ix.get(w)], true]] : [];
    if (memo.has(w)) return memo.get(w);
    const out = [];
    for (let i = 0; i < F; i++) if (W[i].startsWith(w)) { const r = W[i].slice(w.length); out.push([W[i], N[i], ENDING.test(r) || (w.length > 4 && r.length < 4)]); }
    if (memo.size > 200) memo.clear();
    memo.set(w, out);
    return out;                                   // W is sorted by frequency already
  }

  /**
   * lists: for every word the forms it may have. Returns the places as lists of word positions.
   * how: 'near' – one directly after another; 'order' – in this order inside one sentence; 'verse' – all in one verse
   */
  function find(lists, how = 'near') {
    const n = lists.length, mask = new Uint16Array(F), out = [], all = (1 << n) - 1;
    lists.forEach((l, k) => l.forEach(w => { const i = ix.get(w); if (i != null) mask[i] |= 1 << k; }));
    if (n === 1) { for (let t = 0; t < T.length; t++) if (mask[T[t]]) out.push([t]); return out; }
    if (how === 'verse') {
      for (let v = 0; v < id.length; v++) {
        let have = 0;
        for (let t = at[v]; t < at[v + 1]; t++) have |= mask[T[t]];
        if (have !== all) continue;
        const ts = [];
        for (let t = at[v]; t < at[v + 1]; t++) if (mask[T[t]]) ts.push(t);
        if (everyOne(ts.map(t => mask[T[t]]), n)) out.push(ts);
      }
      return out;
    }
    let last = new Array(n).fill(null);           // last[k]: the latest place where words 0…k were met in order
    for (let t = 0; t < T.length; t++) {
      const m = mask[T[t]];
      if (m) for (let k = n - 1; k >= 0; k--) {
        if (!(m >> k & 1)) continue;
        if (k && (!last[k - 1] || (how === 'near' && last[k - 1][k - 1] !== t - 1))) continue;
        const got = k ? [...last[k - 1], t] : [t];
        if (k === n - 1) { out.push(got); last.fill(null); break; }
        last[k] = got;
      }
      if (E[t]) last.fill(null);
    }
    return out;
  }
  // can every typed word have a word of its own? („свят, свят“ needs two)
  function everyOne(ms, n) {
    const owner = new Array(ms.length).fill(-1);
    const give = (k, seen) => ms.some((m, i) => { if (!(m >> k & 1) || seen.has(i)) return false; seen.add(i); if (owner[i] < 0 || give(owner[i], seen)) { owner[i] = k; return true; } return false; });
    for (let k = 0; k < n; k++) if (!give(k, new Set())) return false;
    return true;
  }
  /** places → verses in the order of the Bible: { bi, c, v, at: the positions of the words inside the verse } */
  function verses(places) {
    const by = new Map();
    for (const p of places) for (const t of p) { const v = verseAt(t); if (!by.has(v)) by.set(v, new Set()); by.get(v).add(t - at[v]); }
    return [...by].sort((a, b) => a[0] - b[0]).map(([v, set]) => ({ bi: id[v] >>> 16, c: (id[v] >>> 8) & 255, v: id[v] & 255, at: set }));
  }
  /** the forms meant by a typed query; a short word beside others („на“, „и“) is taken as it is */
  const meant = (ws, exact = false) => ws.map(w => formsOf(w, exact || (ws.length > 1 && w.length < 4)).filter(f => f[2]).map(f => f[0]));

  /** how the typed words can go on: [text, how often]; after a space the next word, otherwise the word being typed */
  function complete(q, max = 6) {
    const ws = splitWords(q).slice(-MAX_WORDS);
    if (!ws.length) return [];
    const open = /[\s,;:–-]$/.test(q), head = open ? ws : ws.slice(0, -1), p = open ? '' : ws.at(-1);
    if (!head.length) { const out = []; for (let i = 0; i < F && out.length < max; i++) if (W[i] !== p && W[i].startsWith(p)) out.push([SHOWN[i], N[i]]); return out; }
    for (const lists of [head.map(w => (ix.has(w) ? [w] : [])), meant(head)]) {
      if (lists.some(l => !l.length)) continue;
      const n = new Uint32Array(F), seen = [];
      for (const m of find(lists, 'near')) { const t = m.at(-1); if (E[t] || t + 1 >= T.length) continue; const x = T[t + 1]; if (!n[x]++) seen.push(x); }
      const out = seen.filter(x => W[x].startsWith(p) && W[x] !== p).sort((a, b) => n[b] - n[a] || N[b] - N[a]).slice(0, max).map(x => [`${head.map(show).join(' ')} ${SHOWN[x]}`, n[x]]);
      if (out.length) return out;
    }
    return [];
  }
  /** how often the typed words stand in the text: { n, exact: does it stand exactly so } for one word, { near, order, verse } for several; null if not at all */
  function count(q) {
    const ws = splitWords(q).slice(0, MAX_WORDS);
    if (!ws.length || ws.join(' ') !== q.toLowerCase().replace(/[^а-яѝa-z\u0370-\u03ff\u1f00-\u1fff\u05d0-\u05ea0-9-]+/g, ' ').trim()) return null;
    const lists = meant(ws);
    if (lists.some(l => !l.length)) return null;
    if (ws.length === 1) return { n: lists[0].reduce((a, w) => a + N[ix.get(w)], 0), exact: ix.has(ws[0]) };
    const r = { near: find(lists, 'near').length, order: find(lists, 'order').length, verse: find(lists, 'verse').length };
    return r.near || r.order || r.verse ? r : null;
  }
  return { formsOf, find, verses, meant, complete, count, show, words: W, T, E, at, id };
}

/** the text for the app: loaded once, when something is searched for the first time */
export function createSearch(getJSON) {
  let text = null;
  const load = () => (text ||= Promise.all([
    fetch('data/bgc/text.bin').then(r => { if (!r.ok) throw new Error(`${r.status} text.bin`); return r.arrayBuffer(); }), getJSON('data/bgc/index.json'),
  ]).then(([b, meta]) => createText(new Uint8Array(b), meta)).catch(e => { text = null; throw e; }));
  return { load };
}
