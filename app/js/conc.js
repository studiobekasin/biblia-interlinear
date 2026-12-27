// „Анализи → Конкорданс“: one word and every place where it stands. On top the rainbow over the whole Bible,
// below it all the places, the Hebrew (Old Testament) and the Greek (New Testament) side by side, book by book.
// The word can come from the reader, or be typed: in Bulgarian, Hebrew or Greek, as it sounds, or by Strong's number.
// Three pages: Дума (an original word, or a word / phrase of the Bulgarian text), Теми, Служебни думи.

const PAGE = 30;               // places shown at once in one book
const OPEN_ALL = 40;           // a word with so few places is shown with all its books open
const SRC = { lxx: 'Септуагинта', orig: 'същата дума', bg: 'еднакъв превод във Верен' };
const SIDE = { OT: ['Стар завет', 'еврейски'], NT: ['Нов завет', 'гръцки'] };
const fmt = n => n.toLocaleString('bg-BG');
const many = (n, one, more) => `<b>${fmt(n)}</b> ${n === 1 ? one : more}`;

import { splitWords, MAX_WORDS } from './search.js';

/** x: the shared parts of analysis.js – see createAnalysis */
export function createConc(x) {
  const { $, esc, body, state, words, text, getJSON, getLex, concordance, bookAt, geometry, refLabel, byChapter, figureHtml, RAIN,
    renderEntry, begin, gone, directHtml, noBg, linkStrongs, bareStrong, lexKey, wordObj, openBg, normKey, wordNear, here, jump } = x;
  const isHe = k => k[0] === 'H';
  const orig = (k, l) => `<span class="${isHe(k) ? 'he' : 'gr'}" lang="${isHe(k) ? 'he' : 'grc'}">${esc(l)}</span>`;
  const goLink = r => `<a class="ref-link" data-go="${esc(JSON.stringify({ b: bookAt(r.bi).code, c: r.c, v: r.v }))}">${esc(refLabel(r.bi, r.c, r.v))}</a>`;
  const C = { page: 'word', kind: null, q: '', exact: false, how: null, off: new Set(), topic: null, side: 'OT', sides: {} };

  // ---------- parts every page has
  const PAGES = [['word', 'Дума'], ['topics', 'Теми'], ['func', 'Служебни думи']];
  const subnav = on => `<div class="seg subnav" role="radiogroup" aria-label="Конкорданс">${PAGES.map(([k, t]) => `<label><input type="radio" name="ccp" data-cc-page="${k}"${k === on ? ' checked' : ''}> ${t}</label>`).join('')}</div>`;
  const bindForm = () => words.bindForm($, { open: k => jump(() => openWord(k, null)), places: q => jump(() => openText(q)) });

  /** the verse the reader came from: any other word of it can be chosen */
  async function verseStrip(at, wi, text, key = null) {
    const bi = geometry().books.findIndex(b => b.code === at.b);
    const el = bi < 0 ? null : await renderEntry({ bi, c: at.c, v: at.v }, { wi, key, bare: true, origLine: true }).catch(() => null);
    if (!el) return null;
    const box = document.createElement('section');
    box.className = 'cc-src';
    box.innerHTML = `<p class="cc-src-l">${text}</p>`;
    box.append(el);
    return box;
  }
  /** which Hebrew or Greek word stands behind a word of that verse */
  function keyBehind(el) {
    const s = el.closest('.cc')._scope, v = +el.closest('.cc').dataset.v, iv = s.il?.v?.[v];
    let wi, seg = null;
    if (el.dataset.t != null) { const a = iv?.a?.[+el.dataset.t]; if (!(a >= 0)) return null; wi = a >> 3; seg = a & 7; } else wi = +el.dataset.w;
    if (!iv?.w?.[wi]) return null;
    const o = wordObj(iv.w[wi], s.il.l), key = lexKey((seg == null ? o.segs[o.main ?? o.segs.length - 1] : o.segs[seg])?.st);
    if (!key || !/^[HG]\d/.test(key) || /^H9\d{3}/.test(key)) return null;
    const toks = s.verses.get(v).toks;
    return { key, src: { b: s.b, c: s.c, v, wi, bg: (iv.a || []).map((a, j) => (a >= 0 && a >> 3 === wi ? toks[j]?.w : null)).filter(Boolean) } };
  }

  // ---------- all places: two columns, each with its books in the order of the Bible
  /** sides: { OT: { items, key, head }, NT: … }; an item is { bi, c, v, wi?, key?, at? } */
  function columnsHtml(sides, near) {
    C.sides = {};
    const total = Object.values(sides).reduce((a, s) => a + (s?.items.length || 0), 0);
    const shown = ['OT', 'NT'].filter(t => sides[t]?.items.length);
    if (!shown.length) return '<p class="cc-empty">Няма такива места.</p>';
    if (!shown.includes(C.side)) C.side = shown[0];
    const cols = shown.map(t => {
      const s = sides[t], by = new Map();
      for (const r of s.items) { if (!by.has(r.bi)) by.set(r.bi, []); by.get(r.bi).push(r); }
      C.sides[t] = { by, key: s.key };
      const max = Math.max(...[...by.values()].map(l => l.length)), first = by.keys().next().value;
      return `<section class="cx cx-${t}" data-side="${t}"><header class="cx-h"><h3>${SIDE[t][0]} <small>${SIDE[t][1]}</small></h3>${s.head || ''}` +
        `<p class="cx-n">${many(s.items.length, 'място', 'места')} в ${many(by.size, 'книга', 'книги')}<button class="link" data-cx-all="${t}">${total <= OPEN_ALL ? 'Свий всички' : 'Отвори всички'}</button></p></header>` +
        [...by].map(([bi, list]) => `<details class="bk" data-bk="${bi}"${total <= OPEN_ALL || bi === first || bi === near?.bi ? ' open' : ''}><summary><b>${esc(bookAt(bi).name)}</b><i class="bk-bar"><i style="width:${Math.max(3, list.length / max * 100).toFixed(1)}%"></i></i><span>${fmt(list.length)}</span></summary><div class="cc-list"></div></details>`).join('') + '</section>';
    }).join('');
    const sw = shown.length > 1 ? `<div class="seg subnav minor cx-sw" role="radiogroup" aria-label="Завет">${shown.map(t => `<label><input type="radio" name="cxs" data-cx-side="${t}"${t === C.side ? ' checked' : ''}> ${SIDE[t][0]} <b>${fmt(sides[t].items.length)}</b></label>`).join('')}</div>` : '';
    return `${sw}<div class="cx-cols${shown.length > 1 ? '' : ' one'}" id="cxCols" data-side="${C.side}">${cols}</div>`;
  }
  /** the next places of one book; to: a chapter that must be among them */
  async function fill(d, to = null) {
    const side = C.sides[d.closest('.cx').dataset.side], list = side.by.get(+d.dataset.bk), box = d.querySelector('.cc-list');
    do {
      const from = +(d.dataset.n || 0), part = list.slice(from, from + PAGE);
      if (!part.length) break;
      d.dataset.n = from + part.length;
      const els = await Promise.all(part.map(r => renderEntry(r, { wi: r.wi, at: r.at, key: r.key || side.key }).catch(() => null)));
      d.querySelector('.more')?.remove();
      box.append(...els.filter(Boolean));
    } while (to != null && +d.dataset.n < list.length && list[+d.dataset.n - 1].c < to);
    const rest = list.length - d.dataset.n;
    if (rest > 0 && !d.querySelector('.more')) d.insertAdjacentHTML('beforeend', `<button class="btn more" data-bk-more>Покажи още (${fmt(rest)})</button>`);
  }
  // open books are filled only when they come near the screen, one after another
  let pumping = false;
  async function pump() {
    if (pumping) return;
    pumping = true;
    try {
      for (;;) {
        const box = body.getBoundingClientRect();
        const d = [...body.querySelectorAll('.bk[open]:not([data-n])')].find(e => { const r = e.getBoundingClientRect(); return e.offsetParent && r.top < box.bottom + 500 && r.bottom > box.top - 900; });
        if (!d) return;
        await fill(d);
      }
    } finally { pumping = false; }
  }
  body.addEventListener('scroll', () => { if (body.querySelector('.bk[open]:not([data-n])')) pump(); }, { passive: true });
  body.addEventListener('toggle', e => { if (e.target.classList?.contains('bk') && e.target.open) pump(); }, true);
  /** from an arc of the rainbow to that chapter below */
  async function show(bi, c) {
    const t = bookAt(bi).t, d = body.querySelector(`.cx-${t} .bk[data-bk="${bi}"]`);
    if (!d) return;
    setSide(t);
    d.open = true;
    const list = C.sides[t].by.get(bi), want = c == null ? list[0] : list.find(r => r.c === c) || list[0];
    if (!d.dataset.n || list[+d.dataset.n - 1].c < want.c) await fill(d, want.c);
    const el = [...d.querySelectorAll('.cc')].find(e => +e.dataset.c === want.c) || d;
    el.scrollIntoView({ behavior: document.documentElement.dataset.motion === 'off' ? 'auto' : 'smooth', block: 'center' });
    d.querySelectorAll('.cc').forEach(e => e.classList.toggle('cc-at', c != null && +e.dataset.c === c));
  }
  function setSide(t) {
    C.side = t;
    const cols = $('#cxCols'), r = body.querySelector(`[data-cx-side="${t}"]`);
    if (cols) cols.dataset.side = t;
    if (r) r.checked = true;
    pump();
  }

  // ---------- an original word
  // Of the matching words in the other Testament, prefer the one Veren renders like the clicked word
  // (Gen 1:1 „начало“ → ἀρχή, not ἀπαρχή „първи плодове“); otherwise the strongest match.
  const lw = w => (w || '').toLowerCase().replace(/[^а-яѝ]/g, '');
  // shared beginning of two words, relative to the longer one: начало/началото .75, начало/началник .63
  const likeness = (a, b) => { let i = 0; while (i < a.length && a[i] === b[i]) i++; return i >= 3 ? i / Math.max(a.length, b.length) : 0; };
  function pickParallel(pls, src) {
    const at = (src?.bg || []).map(lw).filter(w => w.length > 2);
    if (!at.length) return 0;
    const simOf = p => { const ws = (p[5] || '').split(',').map(lw); return Math.max(0, ...at.flatMap(h => ws.map((w, j) => likeness(h, w) - j * 0.02))); };
    // the strongest match stays unless it does not fit how Veren renders the word here
    if (simOf(pls[0]) >= 0.6) return 0;
    let best = 0, bestSim = 0.5;
    pls.forEach((p, i) => { const sim = simOf(p); if (sim > bestSim + 1e-9) { best = i; bestSim = sim; } });
    return best;
  }

  /** key: the word; src: where in the reader it was chosen. Without a key: the word that was open last */
  async function openWord(key, src) {
    if (key) state.word = { key: normKey(key), src: src || null, par: null };
    else if (!state.word) return openStart();
    Object.assign(C, { page: 'word', kind: 'word' });
    const run = begin('conc'), { key: k, src: s } = state.word, he = isHe(k);
    body.innerHTML = subnav('word') + '<div class="loading">Анализиране…</div>';
    const [lex, all, info, strip] = await Promise.all([getLex(k), concordance(k), words.about(k).catch(() => null), s ? verseStrip(s, s.wi, 'Стихът, от който идвате. Натиснете друга дума от него, за да я видите:', k) : null]);
    if (gone(run)) return;
    // the matching word of the other Testament (Hebrew ↔ Greek)
    const pls = lex?.pl || [];
    if (state.word.par == null || state.word.par >= pls.length) state.word.par = pls.length ? pickParallel(pls, s) : -1;
    const P = state.word.par >= 0 ? pls[state.word.par] : null, parAll = P ? await concordance(P[0]) : [];
    if (gone(run)) return;
    // the arcs spread from the place the reader came from; the first mention in the Bible has its own colour.
    // A word found by typing has no such place: then they start from the first mention
    const first = all[0], cls = he ? 'he' : 'gr', label = lex?.l || k;
    const at = s ? { bi: geometry().books.findIndex(b => b.code === s.b), c: s.c, v: s.v } : null;
    const otherT = he ? 'Новия завет' : 'Стария завет';
    const same = { items: all, key: k, head: `<div class="cx-w">${orig(k, label)}<i>${esc(lex?.x || lex?.xs || '')}</i></div>` };
    const par = P && { items: parAll, key: P[0], head: `<div class="cx-w"><button class="cx-go" data-strong="${esc(P[0])}" title="Отвори тази дума">${orig(P[0], P[3])}<i>${esc(P[4])}</i></button></div>` };
    const parHtml = pls.length ? `<div class="al-par"><h3>Съответна дума в ${otherT}</h3><div class="par-chips">${pls.map(([pk, , src2, l, tr, bgw, n], i) =>
      `<button class="pchip${i === state.word.par ? ' on' : ''}" data-par="${i}" aria-pressed="${i === state.word.par}">${orig(pk, l)}<i>${esc(tr)}</i><span class="pc-bg">${esc((bgw || '').split(',')[0])}</span><span class="pc-n">${n}×</span><small>${SRC[src2] || ''}</small></button>`).join('')}</div></div>` : '';
    C.side = he ? 'OT' : 'NT';
    body.innerHTML = `${subnav('word')}${words.formHtml()}<div id="ccSrc"></div>
      ${rainbow(all, { at, label, cls, down: parAll, downName: P?.[3], downNote: P ? `${P[3]} в ${otherT}` : '' })}
      <section class="ana-lemma">
        <div class="al-orig ${cls}" lang="${he ? 'he' : 'grc'}">${esc(label)}</div>
        <div class="al-meta"><span class="pw-lang">${he ? 'еврейски / арамейски' : 'гръцки'}</span><i>${esc(lex?.x || lex?.xs || '')}</i> · <span class="strong-link" data-strong="${esc(k)}">${esc(bareStrong(k))}</span></div>
        <div class="al-cols">
          <div><h3>Директен превод</h3>${directHtml(lex)}</div>
          <div><h3>Буквално значение</h3>${info?.literal || ''}<p class="al-def">${lex?.bg ? esc(lex.bg) : lex ? noBg(lex) : ''}</p>${lex?.bd ? `<p class="al-der"><b>Произход:</b> ${linkStrongs(lex.bd)}</p>` : ''}</div>
        </div>
        ${info ? `<div class="al-more">${info.article}${info.use}${info.dict}</div>` : ''}
      </section>${parHtml}
      <h3 class="conc-h">Къде се споменава</h3>
      ${columnsHtml(he ? { OT: same, NT: par } : { OT: par, NT: same }, at)}
      ${P ? `<p class="ana-note">Съответствието между двата завета е по Септуагинта – гръцкия превод на Стария завет, от който апостолите цитират (речник на Abbott-Smith), потвърдено с това как Верен превежда двете думи.</p>` : ''}`;
    if (strip) $('#ccSrc').replaceWith(strip);
    if (first == null) $('#cxCols')?.remove();
    bindForm();
    await pump();
  }

  /** the picture of the open book. up: the places; at: where the reader is; down: places of the matching word */
  function rainbow(up, { at = null, label, cls, down = [], downName = '', downNote = '' }) {
    const first = up[0];
    if (!first) return '';
    const sameCh = at && at.bi === first.bi && at.c === first.c, from = at || first;
    const source = { bi: from.bi, c: from.c, label, cls, first: !at || sameCh, sub: `${at ? 'тук сте' : 'първо споменаване'}: ${refLabel(from.bi, from.c, from.v)}` };
    const targets = [...byChapter(up.filter(r => !(r.bi === source.bi && r.c === source.c)), 'up'), ...byChapter(down, 'down', downName)];
    if (!source.first) { const t = targets.find(t => t.dir === 'up' && t.bi === first.bi && t.c === first.c); if (t) t.first = true; }
    const atFirst = sameCh && at.v === first.v;
    return figureHtml(source, targets, [
      at && !atFirst ? `<span><i class="lg-here"></i><b>Тук сте:</b> ${goLink(at)}${sameCh ? '' : ' – оттук тръгват дъгите'}</span>` : '',
      `<span><i class="lg-first">★</i><b>Първо споменаване:</b> ${goLink(first)}${atFirst ? ' – точно тук' : ''}</span>`,
      targets.length > 1 ? RAIN : '',
      down.length ? `<span><i class="leg up"></i>същата дума</span><span><i class="leg down"></i>${esc(downNote)}</span>` : '',
    ].join(''));
  }

  // ---------- nothing chosen: the verse being read, every word of it can be pressed
  async function openStart() {
    Object.assign(C, { page: 'word', kind: null });
    const run = begin('conc'), at = here();
    body.innerHTML = `${subnav('word')}${words.formHtml()}<div id="ccSrc"></div><div id="wordStart"></div>`;
    bindForm();
    const [strip, html, last] = await Promise.all([verseStrip(at, null, 'Стихът, който четете. Натиснете дума от него:'), words.startHtml(), state.word ? getLex(state.word.key).catch(() => null) : null]);
    if (gone(run)) return;
    if (strip) $('#ccSrc').replaceWith(strip);
    $('#wordStart').innerHTML = (last ? `<p class="cc-last">Последно разгледана: <button class="pchip" data-word-pick="${esc(state.word.key)}">${orig(state.word.key, last.l)}<span class="pc-bg">${esc(last.b?.[0]?.[0] || '')}</span></button></p>` : '') + html;
  }

  // ---------- a word or a phrase of the Bulgarian text (search.js)
  const HOW = { near: ['Една след друга', 'една след друга'], order: ['В едно изречение, в този ред', 'в този ред, в едно изречение'], verse: ['В един стих', 'в един стих, в какъвто и да е ред'] };
  async function openText(q, { exact = false, page = 'word' } = {}) {
    const ws = splitWords(q || '').slice(0, MAX_WORDS);
    if (!ws.length) return openStart();
    Object.assign(C, { page, kind: 'text', q: ws.join(' '), exact, how: null, off: null });
    return runText();
  }
  async function runText() {
    const run = begin('conc', { keep: C.off != null }), ws = C.q.split(' '), several = ws.length > 1;
    if (C.off == null) body.innerHTML = subnav(C.page) + '<div class="loading">Търсене…</div>';
    const T = await text.load().catch(() => null);
    if (gone(run)) return;
    if (!T) { body.innerHTML = subnav(C.page) + '<p class="cc-empty">Търсенето не се зареди. Проверете връзката.</p>'; return; }
    const typed = ws.map(T.show).join(' ');
    const lists = ws.map(w => T.formsOf(w, C.exact || (several && w.length < 4)));
    if (C.off == null) C.off = new Set(lists.flat().filter(f => !f[2]).map(f => f[0]));
    const on = lists.map(l => l.filter(f => !C.off.has(f[0])).map(f => f[0]));
    // several words: side by side if they stand so anywhere, otherwise in one sentence, otherwise in one verse
    const found = Object.fromEntries((several ? ['near', 'order', 'verse'] : ['near']).map(h => [h, on.every(l => l.length) ? T.find(on, h) : []]));
    const how = several ? (found[C.how]?.length ? C.how : ['near', 'order', 'verse'].find(h => found[h].length) || 'near') : 'near';
    const items = T.verses(found[how]), occ = found[how].length;
    const behind = !several && C.page === 'word' ? await words.behind(new Set(on[0])).catch(() => []) : [];
    if (gone(run)) return;
    const forms = [...new Map(lists.flat().map(f => [f[0], f])).values()];
    const side = t => ({ items: items.filter(r => bookAt(r.bi).t === t), head: lemmaChips(behind.filter(w => isHe(w.k) === (t === 'OT'))) });
    const times = `${fmt(occ)} ${occ === 1 ? 'път' : 'пъти'} в ${fmt(items.length)} ${items.length === 1 ? 'стих' : 'стиха'}`;
    body.innerHTML = `${subnav(C.page)}${C.page === 'word' ? words.formHtml(typed) : `<p class="cc-back"><button class="btn sm" data-cc-page="func">← Всички служебни думи</button></p>`}
      ${lists.some(l => !l.length) ? `<p class="cc-empty">„${esc(ws.filter((w, i) => !lists[i].length).join('“, „'))}“ не се среща в текста на Верен.</p>` : `
      <h3 class="conc-h">„${esc(typed)}“ <small>– ${several ? `${HOW[how][1]}: ` : ''}${times}</small></h3>
      ${several ? `<div class="seg subnav minor cc-how" role="radiogroup" aria-label="Как да стоят думите">${Object.entries(HOW).map(([h, [name]]) => `<label${found[h].length ? '' : ' class="none"'}><input type="radio" name="ch" data-cc-how="${h}"${h === how ? ' checked' : ''}${found[h].length ? '' : ' disabled'}> ${name} <b>${fmt(found[h].length)}</b></label>`).join('')}</div>` : ''}
      ${!several && C.page === 'word' ? `<div class="seg subnav minor" role="radiogroup" aria-label="Форми"><label title="любов, любовта, любовите…"><input type="radio" name="cm" data-cc-exact="0"${C.exact ? '' : ' checked'}> Всички форми</label><label title="Само точно изписаното"><input type="radio" name="cm" data-cc-exact="1"${C.exact ? ' checked' : ''}> Точна форма</label></div>` : ''}
      ${forms.length > ws.length ? `<div class="cforms">${forms.slice(0, 60).map(([f, n]) => `<button class="cform${C.off.has(f) ? '' : ' on'}" data-cform="${esc(f)}" aria-pressed="${!C.off.has(f)}">${esc(T.show(f))} <b>${fmt(n)}</b></button>`).join('')}${forms.length > 60 ? `<span class="cf-more">и още ${forms.length - 60} по-редки</span>` : ''}</div>` : ''}
      ${rainbow(items, { label: typed.length > 26 ? typed.slice(0, 25) + '…' : typed, cls: '' })}
      <h3 class="conc-h">Къде се споменава</h3>${columnsHtml({ OT: side('OT'), NT: side('NT') }, null)}`}`;
    bindForm();
    await pump();
  }
  const lemmaChips = list => (list.length ? `<div class="cx-w">${list.slice(0, 5).map(w => `<button class="cx-go" data-strong="${esc(w.k)}" title="${esc(w.m || '')}">${orig(w.k, w.l)}<i>${esc(w.x)}</i> <b>${fmt(w.n)}×</b></button>`).join('')}</div>` : '');

  // ---------- topics (data/topics.json) and function words
  async function openTopics(i = null) {
    if (i !== C.topic) { C.off = new Set(); C.topic = i; }
    const again = C.kind === 'topic' && C.page === 'topics' && i != null;
    Object.assign(C, { page: 'topics', kind: 'topic' });
    C.off ||= new Set();
    const run = begin('conc', { keep: again && !!body.querySelector('.cc-topic') }), T = await getJSON('data/topics.json');
    if (gone(run)) return;
    const list = `<div class="tchips">${T.map((t, j) => `<button class="tchip${j === i ? ' on' : ''}" data-ctopic="${j}" title="${esc(t.d)}">${esc(t.t)}</button>`).join('')}</div>`;
    if (i == null) { body.innerHTML = `${subnav('topics')}<p class="ana-note cc-lead">Търсене по смисъл: всяка тема събира еврейските и гръцките думи за нея, както и да са преведени на български.</p>${list}`; return; }
    const t = T[i], on = t.w.filter(w => !C.off.has(w[0]));
    const items = (await Promise.all(on.map(async w => (await concordance(w[0])).map(r => ({ ...r, key: w[0] }))))).flat().sort((a, b) => a.bi - b.bi || a.c - b.c || a.v - b.v || a.wi - b.wi);
    if (gone(run)) return;
    const chips = he => `<div class="cforms">${t.w.filter(w => isHe(w[0]) === he).map(([k, l, , bg, n]) => `<button class="cform${C.off.has(k) ? '' : ' on'}" data-cform="${esc(k)}" aria-pressed="${!C.off.has(k)}">${orig(k, l)} ${esc(bg.split(',')[0])} <b>${fmt(n)}</b></button>`).join('')}</div>`;
    const side = s => ({ items: items.filter(r => bookAt(r.bi).t === s), head: '' });
    body.innerHTML = `${subnav('topics')}<details class="cc-topic"><summary>Друга тема</summary>${list}</details>
      <h3 class="conc-h">Тема: ${esc(t.t)} <small>– ${esc(t.d)}</small></h3>
      <div class="cc-two"><div><h3>Еврейски думи</h3>${chips(true)}</div><div><h3>Гръцки думи</h3>${chips(false)}</div></div>
      ${rainbow(items, { label: t.t, cls: '' })}<h3 class="conc-h">Къде се споменава</h3>${columnsHtml({ OT: side('OT'), NT: side('NT') }, null)}`;
    await pump();
  }
  async function openFunc() {
    Object.assign(C, { page: 'func', kind: 'func' });
    const run = begin('conc'), I = await getJSON('data/bgc/index.json');
    if (gone(run)) return;
    body.innerHTML = `${subnav('func')}<p class="ana-note cc-lead">Съюзи, предлози, частици, местоимения и спомагателни глаголи (${I.func.length}). Обикновено не носят смисъла на стиха, но и те могат да се търсят. Целият текст на Верен: ${fmt(I.tokens)} думи в ${fmt(I.verses)} стиха, ${fmt(I.forms)} различни форми.</p>` +
      `<div class="fchips">${I.func.map(([w, n]) => `<button class="fchip" data-cq="${esc(w)}">${esc(w)} <b>${fmt(n)}</b></button>`).join('')}</div>`;
  }

  /** the tab itself: what was open last, or the verse being read */
  function reopen() {
    if (C.kind === 'text') return runText();
    if (C.kind === 'topic') return openTopics(C.topic);
    if (C.kind === 'func') return openFunc();
    return openWord();
  }

  function click(e) {
    const hit = q => e.target.closest(q);
    let t;
    if ((t = hit('.cc-src .w, .cc-src [data-w]') || (hit('.cc-src .cc-text') ? wordNear(e.clientX, e.clientY) : null))) { const k = keyBehind(t); if (k) jump(() => openWord(k.key, k.src)); else if (t.dataset.t != null) { const cc = t.closest('.cc'); openBg(+cc.dataset.v, +t.dataset.t, t, cc._scope); } return true; }
    if ((t = hit('[data-word-pick]'))) { jump(() => openWord(t.dataset.wordPick, null)); return true; }
    if ((t = hit('[data-bk-more]'))) { t.disabled = true; fill(t.closest('.bk')); return true; }
    if ((t = hit('[data-cx-all]'))) {
      const open = t.textContent.startsWith('Отвори');
      t.closest('.cx').querySelectorAll('.bk').forEach(d => (d.open = open));
      t.textContent = open ? 'Свий всички' : 'Отвори всички';
      return true;
    }
    if ((t = hit('[data-cx-side]'))) { setSide(t.dataset.cxSide); return true; }
    if ((t = hit('[data-cc-page]'))) { const p = t.dataset.ccPage; jump(() => (p === 'topics' ? openTopics() : p === 'func' ? openFunc() : openWord())); return true; }
    if ((t = hit('[data-cc-how]'))) { C.how = t.dataset.ccHow; runText(); return true; }
    if ((t = hit('[data-cc-exact]'))) { openText(C.q, { exact: t.dataset.ccExact === '1' }); return true; }
    if ((t = hit('[data-cform]'))) { const f = t.dataset.cform; if (!C.off.delete(f)) C.off.add(f); if (C.kind === 'topic') openTopics(C.topic); else runText(); return true; }
    if ((t = hit('[data-ctopic]'))) { jump(() => openTopics(+t.dataset.ctopic)); return true; }
    if ((t = hit('[data-cq]'))) { jump(() => openText(t.dataset.cq, { exact: true, page: 'func' })); return true; }
    if ((t = hit('[data-par]'))) { state.word.par = +t.dataset.par; openWord(); return true; }
    return false;
  }
  /** for „Назад“: what this page has to remember, and the books that wait to be filled when it is there again */
  const keep = () => ({ ...C, off: C.off && new Set(C.off) }), take = s => Object.assign(C, s);
  const wake = () => { if (body.querySelector('.bk[open]:not([data-n])')) pump(); };
  return { openWord, openStart, openText, openTopics, reopen, show, click, keep, take, wake, state: C };
}
