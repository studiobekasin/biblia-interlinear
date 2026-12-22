import { CONF, placeFacts, inCountry as inCountryOf } from './geo.js';
import { routeColors, routeSvg, bounds } from './routes.js';
import { createTree } from './tree.js';
import { linkNote, fmtLen, fmtVol, fmtKg, fmtNum, fmtEur } from './realia.js';
// Анализи: word concordance and verse cross-reference analysis, drawn as an
// open book (Old Testament on the left page, New Testament on the right, one
// tick per chapter) with rainbow arcs from the chosen word/verse to every place
// it occurs or is referenced. Below the picture: the real places, concordance style.

const PAGE = 30;             // entries per "show more"
const NS = 'http://www.w3.org/2000/svg';

export function createAnalysis(api) {
  const { $, esc, getJSON, getText, getIL, getLex, wordObj, stripCant, cleanTr, cleanEn, bareStrong,
    renderTextWithWords, verseText, openBg, openOrig, closePop, go, directHtml, lexKey, tokenize } = api;
  const panel = $('#ana'), body = $('#anaBody'), backdrop = $('#anaBackdrop');
  const state = { mode: 'word', word: null, verse: null, filter: null, lists: {}, conc: { q: '', exact: false, off: new Set(), topic: null, tes: '' } };

  // ---------- geometry of the book ----------
  let geo = null;
  function geometry() {
    if (geo) return geo;
    const books = api.books();
    const ot = books.filter(b => b.t === 'OT'), nt = books.filter(b => b.t === 'NT');
    const totOT = ot.reduce((a, b) => a + b.chapters, 0), totNT = nt.reduce((a, b) => a + b.chapters, 0);
    const L = [60, 470], R = [530, 940];
    const start = new Map();
    let o = 0, n = 0;
    books.forEach((b, i) => {
      if (b.t === 'OT') { start.set(i, { x0: L[0], w: (L[1] - L[0]) / totOT, off: o }); o += b.chapters; }
      else { start.set(i, { x0: R[0], w: (R[1] - R[0]) / totNT, off: n }); n += b.chapters; }
    });
    const x = (bi, c) => { const s = start.get(bi); return s.x0 + (s.off + c - 0.5) * s.w; };
    const span = bi => { const s = start.get(bi); return [s.x0 + s.off * s.w, s.x0 + (s.off + books[bi].chapters) * s.w]; };
    geo = { x, span, books };
    return geo;
  }

  /**
   * targets: [{ bi, c, n, dir: 'up'|'down' }]   (n = how many hits in that chapter)
   * source: { bi, c, label, sub }
   */
  function bookSvg(source, targets) {
    const g = geometry();
    const y0 = targets.some(t => t.dir === 'down') ? 262 : 322;
    const maxUp = y0 - 102, maxDown = 82;
    const sx = source ? g.x(source.bi, source.c) : 500;
    const strips = g.books.map((b, i) => {
      const [a, z] = g.span(i);
      const hit = targets.some(t => t.bi === i) || (source && source.bi === i);
      return `<rect class="strip${hit ? ' hit' : ''}${i % 2 ? ' odd' : ''}" x="${a.toFixed(1)}" y="${y0 - 3}" width="${Math.max(0.6, z - a - 0.6).toFixed(1)}" height="6" data-bi="${i}"><title>${esc(b.name)}</title></rect>`;
    }).join('');
    const sorted = [...targets].sort((a, b) => Math.abs(g.x(a.bi, a.c) - sx) - Math.abs(g.x(b.bi, b.c) - sx));
    const N = sorted.length;
    // rainbow: colour by arc order (nearest = red … farthest = violet)
    const hueAt = i => Math.round((N > 1 ? i / (N - 1) : 0) * 285);
    const arcs = sorted.map((t, i) => {
      const tx = g.x(t.bi, t.c);
      const H = hueAt(i);
      const dx = Math.abs(tx - sx);
      const down = t.dir === 'down';
      const h = Math.min(down ? maxDown : maxUp, 14 + dx * (down ? 0.22 : 0.52));
      const cy = down ? y0 + 2 * h : y0 - 2 * h;
      const d = `M${sx.toFixed(1)},${y0} Q${((sx + tx) / 2).toFixed(1)},${cy.toFixed(1)} ${tx.toFixed(1)},${y0}`;
      const delay = (0.12 + (N > 1 ? i / (N - 1) : 0) * Math.min(1.5, 0.25 + N * 0.05)).toFixed(2);
      const w = (0.9 + Math.min(3.2, Math.log2(1 + t.n))).toFixed(2);
      const name = g.books[t.bi].name + (t.par ? ' · ' + t.par : '');
      return `<path class="arc${t.par ? ' par' : ''}" pathLength="1" d="${d}" stroke-width="${w}" style="--d:${delay}s;stroke:hsl(${H} 88% var(--arc-l))" data-bi="${t.bi}" data-c="${t.c}"><title>${esc(name)} ${t.c}${t.n > 1 ? ' · ' + t.n + '×' : ''}</title></path>` +
        `<circle class="dot" cx="${tx.toFixed(1)}" cy="${y0}" r="${(1.6 + Math.min(3, Math.log2(1 + t.n) * 0.8)).toFixed(1)}" style="--d:${(+delay + 0.5).toFixed(2)}s;fill:hsl(${H} 88% var(--arc-l))" data-bi="${t.bi}" data-c="${t.c}"><title>${esc(name)} ${t.c}</title></circle>`;
    }).join('');
    const lines = [];
    for (let y = 104; y < 392; y += 24) {
      lines.push(`<line x1="62" x2="466" y1="${y}" y2="${y}"/><line x1="534" x2="938" y1="${y}" y2="${y}"/>`);
    }
    const lx = sx < 500 ? 268 : 732;                       // the name stands at the foot of its own page, clear of the arcs
    const label = source ? `<g class="src" style="--d:.05s">
        <circle class="src-glow" cx="${sx.toFixed(1)}" cy="${y0}" r="13"/>
        <circle class="src-dot" cx="${sx.toFixed(1)}" cy="${y0}" r="6"/>
        <text class="src-label ${source.cls || ''}" x="${lx.toFixed(1)}" y="378" text-anchor="middle">${esc(source.label)}</text>
        ${source.sub ? `<text class="src-sub" x="${lx.toFixed(1)}" y="394" text-anchor="middle">${esc(source.sub)}</text>` : ''}
      </g>` : '';
    // „you are here“: the place the reader came from
    const hx = source?.here ? g.x(source.here.bi, source.here.c) : null;
    const hereSvg = hx == null ? '' : `<g class="here"><circle cx="${hx.toFixed(1)}" cy="${y0}" r="8"/><title>Избраното място: ${esc(refLabel(source.here.bi, source.here.c, source.here.v))}</title></g>`;
    const arcOp = N > 300 ? 0.28 : N > 120 ? 0.42 : N > 40 ? 0.62 : 0.85;
    return `<svg class="book-svg" viewBox="0 0 1000 440" role="img" aria-label="Карта на местата в Библията" style="--arc-op:${arcOp}">
      <defs>
        <linearGradient id="spine" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset=".5" stop-color="#000" stop-opacity=".22"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient>
      </defs>
      <rect class="cover" x="20" y="40" width="960" height="384" rx="18"/>
      <g class="pg pg-l"><path class="page" d="M500,62 C360,40 170,40 36,58 L36,404 C170,392 360,394 500,414 Z"/></g>
      <g class="pg pg-r"><path class="page" d="M500,62 C640,40 830,40 964,58 L964,404 C830,392 640,394 500,414 Z"/></g>
      <g class="content">
        <g class="lines">${lines.join('')}</g>
        <rect x="470" y="50" width="60" height="366" fill="url(#spine)"/>
        <text class="pg-title" x="268" y="86" text-anchor="middle">СТАР ЗАВЕТ</text>
        <text class="pg-title" x="732" y="86" text-anchor="middle">НОВ ЗАВЕТ</text>
        <g class="strips">${strips}</g>
        <g class="arcs">${arcs}</g>
        ${hereSvg}${label}
      </g>
    </svg>`;
  }

  // the picture with its „play again“ button; the drawing starts the moment it is on the page
  const figureHtml = (source, targets) => `<div class="ana-figure">${bookSvg(source, targets)}<button class="btn sm fig-replay" data-fig-replay>▶ Отново</button></div>`;

  // ---------- helpers ----------
  const unpackWord = x => ({ bi: x >>> 24, c: (x >>> 16) & 255, v: (x >>> 8) & 255, wi: x & 255 });
  const unpackVerse = x => ({ bi: x >>> 16, c: (x >>> 8) & 255, v: x & 255 });
  const bookAt = bi => geometry().books[bi];
  const refLabel = (bi, c, v) => { const b = bookAt(bi); return `${b.name} ${b.chapters > 1 || c > 1 ? c + ':' : ''}${v}`; };

  async function concordance(key) {
    const n = parseInt(key.slice(1), 10);
    const bucket = await getJSON(`data/conc/${key[0]}${Math.floor(n / 100)}.json`).catch(() => ({}));
    // exact disambiguated key (H7225G), or every sense of a plain Strong's number (H7218 → H7218, H7218A, …)
    // a sense (H7225G) → just it; a plain number (H4397) → every sense of the word
    const keys = /[A-Za-z]$/.test(key) && bucket[key] ? [key] : Object.keys(bucket).filter(k => k.replace(/[A-Za-z]$/, '') === key.replace(/[A-Za-z]$/, ''));
    const out = [];
    for (const k of keys) { let acc = 0; for (const x of bucket[k]) out.push(unpackWord((acc += x))); }
    return keys.length > 1 ? out.sort((a, b) => (a.bi - b.bi) || (a.c - b.c) || (a.v - b.v) || (a.wi - b.wi)) : out;
  }
  const normKey = k => { const m = /^([HG])0*(\d+)([A-Za-z]?)$/.exec(k || ''); return m ? m[1] + m[2].padStart(4, '0') + m[3] : k; };
  async function xrefs(b, c, v) {
    const f = await getJSON(`data/xref/${b}.json`).catch(() => ({}));
    const e = f[`${c}:${v}`] || {};
    return { out: (e.o || []).map(unpackVerse), inc: (e.i || []).map(unpackVerse) };
  }
  function byChapter(list, dir, par) {
    const m = new Map();
    for (const r of list) {
      const k = r.bi * 256 + r.c;
      if (!m.has(k)) m.set(k, { bi: r.bi, c: r.c, n: 0, dir, par });
      m.get(k).n++;
    }
    return [...m.values()];
  }
  function bookCounts(list) {
    const m = new Map();
    for (const r of list) m.set(r.bi, (m.get(r.bi) || 0) + 1);
    return [...m.entries()].sort((a, b) => a[0] - b[0]);
  }

  // A verse rendered with clickable words, inside one concordance entry.
  function scopeFor(b, c, il, v, toks, el) {
    return { b, c, il, verses: new Map([[v, { toks }]]), el: () => el, reader: false };
  }

  function origLine(iv, lang, hitWi) {
    if (!iv?.w?.length) return '';
    const he = lang === 'he';
    const words = iv.w.map((arr, wi) => {
      const o = wordObj(arr, lang);
      const shown = he ? stripCant(o.w) : o.w;
      return `<span class="ow${wi === hitWi ? ' hit' : ''}${o.flag ? ' var' : ''}" data-w="${wi}" role="button" tabindex="0">${esc(shown)}</span>`;
    }).join(' ');
    return `<p class="cc-origline ${he ? 'he' : 'gr'}" dir="${he ? 'rtl' : 'ltr'}" lang="${he ? 'he' : 'grc'}">${words}</p>`;
  }

  async function renderEntry(loc, opts) {
    const b = bookAt(loc.bi);
    const [text, il] = await Promise.all([getText(b.code, loc.c), getIL(b.code, loc.c).catch(() => null)]);
    const v = text.v.find(x => x.n === loc.v);
    if (!v) return null;
    const segs = v.s.filter(s => typeof s === 'string');
    const { html, toks } = renderTextWithWords(segs, loc.v);
    const iv = il?.v?.[loc.v];
    const el = document.createElement('article');
    el.className = 'cc';
    el.dataset.v = loc.v;
    let top = `<div class="cc-top"><a class="cc-ref" data-go="${esc(JSON.stringify({ b: b.code, c: loc.c, v: loc.v }))}">${esc(refLabel(loc.bi, loc.c, loc.v))}</a>`;
    if (opts.wi != null && iv?.w?.[opts.wi]) {
      const o = wordObj(iv.w[opts.wi], il.l);
      const he = o.lang === 'he';
      top += `<span class="cc-orig ${he ? 'he' : 'gr'}" lang="${he ? 'he' : 'grc'}" data-w="${opts.wi}" role="button" tabindex="0">${esc(he ? stripCant(o.w) : o.w)}</span>` +
        `<span class="cc-tr">${esc(cleanTr(o.tr))}</span><span class="cc-en">${esc(cleanEn(o.en))}</span>`;
    }
    top += `</div>`;
    el.innerHTML = top + `<p class="cc-text">${html}</p>` + (opts.origLine ? origLine(iv, il?.l, opts.wi) : '');
    if (opts.wi != null && iv?.a) {
      // highlight only the Bulgarian words for the analysed lemma (not e.g. the "и" of a prefix)
      const o = iv.w[opts.wi] ? wordObj(iv.w[opts.wi], il.l) : null;
      const seg = o && opts.key ? o.segs.findIndex(sg => lexKey(sg.st).replace(/[A-Za-z]$/, '') === opts.key.replace(/[A-Za-z]$/, '')) : -1;
      let any = false;
      iv.a.forEach((x, j) => {
        if (x >= 0 && (x >> 3) === opts.wi && (seg < 0 || (x & 7) === seg)) { el.querySelector(`.cc-text .w[data-t="${j}"]`)?.classList.add('hit'); any = true; }
      });
      if (!any) iv.a.forEach((x, j) => { if (x >= 0 && (x >> 3) === opts.wi) el.querySelector(`.cc-text .w[data-t="${j}"]`)?.classList.add('hit'); });
    }
    el._scope = scopeFor(b.code, loc.c, il, loc.v, toks, el);
    if (opts.shared) await addShared(el, loc);
    return el;
  }

  async function fillList(listEl, items, opts, moreBtn) {
    const st = state.lists[listEl.id] || (state.lists[listEl.id] = { shown: 0 });
    const slice = items.slice(st.shown, st.shown + PAGE);
    st.shown += slice.length;
    moreBtn.disabled = true;
    const els = await Promise.all(slice.map(loc => renderEntry(loc, opts).catch(() => null)));
    for (const e of els) if (e) listEl.appendChild(e);
    const rest = items.length - st.shown;
    moreBtn.hidden = rest <= 0;
    moreBtn.disabled = false;
    moreBtn.textContent = `Покажи още (${rest})`;
  }

  function chipsHtml(counts, extra = '') {
    return `<div class="ana-books"><button class="bchip on" data-filter="">Всички${extra}</button>` +
      counts.map(([bi, n]) => `<button class="bchip" data-filter="${bi}">${esc(bookAt(bi).name)} <b>${n}</b></button>`).join('') + `</div>`;
  }

  // ---------- word analysis ----------
  // Of the matching words in the other Testament, prefer the one Veren renders like the clicked word
  // (Gen 1:1 „начало“ → ἀρχή, not ἀπαρχή „първи плодове“); otherwise the strongest match.
  const lw = w => (w || '').toLowerCase().replace(/[^а-яѝ]/g, '');
  // shared beginning of two words, relative to the longer one: начало/началото .75, начало/началник .63
  const likeness = (a, b) => { let i = 0; while (i < a.length && a[i] === b[i]) i++; return i >= 3 ? i / Math.max(a.length, b.length) : 0; };
  function pickParallel(pls, src) {
    const here = (src?.bg || []).map(lw).filter(w => w.length > 2);
    if (!here.length) return 0;
    const simOf = p => { const words = (p[5] || '').split(',').map(lw); return Math.max(0, ...here.flatMap(h => words.map((w, j) => likeness(h, w) - j * 0.02))); };
    // the strongest match stays unless it does not fit how Veren renders the word here
    if (simOf(pls[0]) >= 0.6) return 0;
    let best = 0, bestSim = 0.5;
    pls.forEach((p, i) => { const sim = simOf(p); if (sim > bestSim + 1e-9) { best = i; bestSim = sim; } });
    return best;
  }
  async function openWord(key, src) {
    state.mode = 'word';
    state.filter = null;
    if (key) state.word = { key: normKey(key), src: src || null, par: null };
    if (!state.word) return openVerse();
    show();
    setTabs();
    const { key: k } = state.word;
    body.innerHTML = '<div class="loading">Анализиране…</div>';
    const [lex, all] = await Promise.all([getLex(k), concordance(k)]);
    if (state.mode !== 'word' || state.word.key !== k) return;
    const s = state.word.src;
    const he = k[0] === 'H';
    // the matching word of the other Testament (Hebrew ↔ Greek)
    const pls = lex?.pl || [];
    if (state.word.par == null || state.word.par >= pls.length) state.word.par = pls.length ? pickParallel(pls, s) : -1;
    const P = state.word.par >= 0 ? pls[state.word.par] : null;
    const parAll = P ? await concordance(P[0]) : [];
    if (state.mode !== 'word' || state.word.key !== k) return;
    const otherT = he ? 'Новия завет' : 'Стария завет';
    const g = geometry();
    // the arcs always branch out from the first mention in the Bible; the place the reader came from is only marked
    let source = null, here = null;
    const first = all[0], cls = he ? 'he' : 'gr';
    if (s) { const bi = g.books.findIndex(b => b.code === s.b); if (bi >= 0) here = { bi, c: s.c, v: s.v }; }
    if (first) source = { bi: first.bi, c: first.c, label: lex?.l || k, sub: 'първо споменаване: ' + refLabel(first.bi, first.c, first.v), cls };
    else if (here) source = { bi: here.bi, c: here.c, label: lex?.l || k, sub: refLabel(here.bi, here.c, here.v), cls };
    const atFirst = here && first && here.bi === first.bi && here.c === first.c && here.v === first.v;
    if (source && here && !atFirst) source.here = here;
    const goLink = r => `<a class="ref-link" data-go="${esc(JSON.stringify({ b: bookAt(r.bi).code, c: r.c, v: r.v }))}">${esc(refLabel(r.bi, r.c, r.v))}</a>`;
    const others = all.filter(r => !(source && r.bi === source.bi && r.c === source.c));
    const targets = [...byChapter(others, 'up'), ...byChapter(parAll, 'down', P ? P[3] : '')];
    const counts = bookCounts([...all, ...parAll]);
    const chapters = new Set(all.map(r => r.bi * 256 + r.c)).size;
    state.items = all;
    state.parItems = parAll;
    state.parKey = P ? P[0] : null;
    state.lists = {};
    const SRC = { lxx: 'Септуагинта', orig: 'същата дума', bg: 'еднакъв превод във Верен' };
    const parHtml = pls.length ? `
        <div class="al-par"><h3>Съответна дума в ${otherT}</h3><div class="par-chips">${pls.map(([pk, , src, l, x, bgw, n], i) =>
          `<button class="pchip${i === state.word.par ? ' on' : ''}" data-par="${i}" aria-pressed="${i === state.word.par}"><span class="${pk[0] === 'H' ? 'he' : 'gr'}" lang="${pk[0] === 'H' ? 'he' : 'grc'}">${esc(l)}</span>` +
          `<i>${esc(x)}</i><span class="pc-bg">${esc((bgw || '').split(',')[0])}</span><span class="pc-n">${n}×</span><small>${SRC[src] || ''}</small></button>`).join('')}</div>` +
          (P ? `<p class="par-open"><span class="strong-link" data-strong="${esc(P[0])}">Пълен анализ на ${esc(P[3])} →</span></p>` : '') + `</div>` : '';
    body.innerHTML = `
      ${figureHtml(source, targets)}
      <section class="ana-lemma">
        <div class="al-orig ${he ? 'he' : 'gr'}" lang="${he ? 'he' : 'grc'}">${esc(lex?.l || k)}</div>
        <div class="al-meta"><span class="pw-lang">${he ? 'еврейски / арамейски' : 'гръцки'}</span><i>${esc(lex?.x || lex?.xs || '')}</i> · <span class="strong-link" data-strong="${esc(k)}">${esc(bareStrong(k))}</span></div>
        <div class="al-cols">
          <div><h3>Директен превод</h3>${directHtml(lex)}</div>
          <div><h3>Буквално значение</h3><p class="al-def">${esc(lex?.bg || lex?.s || lex?.g || '')}${!lex?.bg && (lex?.s || lex?.g) ? ' <small>(англ.)</small>' : ''}</p>${lex?.bd || lex?.d ? `<p class="al-der"><b>Произход:</b> ${api.linkStrongs(lex.bd || lex.d)}</p>` : ''}</div>
        </div>
      </section>
      ${parHtml}
      <p class="ana-stat">${P ? '<span class="leg up"></span>' : ''}<b>${all.length}</b> ${all.length === 1 ? 'място' : 'места'} · <b>${new Set(all.map(r => r.bi)).size}</b> ${new Set(all.map(r => r.bi)).size === 1 ? 'книга' : 'книги'} · <b>${chapters}</b> ${chapters === 1 ? 'глава' : 'глави'}` +
        (P ? ` &nbsp; <span class="leg down"></span>${esc(P[3])} в ${otherT}: <b>${parAll.length}</b> ${parAll.length === 1 ? 'място' : 'места'}` : '') + `</p>
      ${first ? `<p class="ana-first"><b>Първо споменаване:</b> ${goLink(first)}${atFirst ? ' – това е избраното място' : here ? ` &nbsp;·&nbsp; <span class="leg-here"></span><b>Избрано място:</b> ${goLink(here)}` : ''}. Дъгите тръгват от първото място и се разклоняват към останалите.</p>` : ''}
      ${chipsHtml(counts)}
      <div class="${P ? 'cc-cols' : ''}">
        <div><h3 class="cc-h">Конкорданс <small>– всички места, където стои ${esc(lex?.l || k)}</small></h3>
        <div class="cc-list" id="ccWord"></div>
        <button class="btn more" id="ccWordMore" hidden></button></div>
        ${P ? `<div><h3 class="cc-h">В ${otherT} <small>– ${esc(P[3])} (${esc((P[5] || '').split(',')[0])})</small></h3>
        <div class="cc-list" id="ccPar"></div>
        <button class="btn more" id="ccParMore" hidden></button></div>` : ''}
      </div>
      ${P ? `<p class="ana-note">Съответствието между двата завета е по Септуагинта – гръцкия превод на Стария завет, от който апостолите цитират (речник на Abbott-Smith), потвърдено с това как Верен превежда двете думи. Горе: същата дума · долу: съответната дума в ${otherT}.</p>` : ''}`;
    await renderFiltered();
  }

  async function renderFiltered() {
    if (state.mode === 'conc') return concList();
    if (state.mode === 'word') {
      const pick = arr => state.filter == null ? arr : arr.filter(r => r.bi === state.filter.bi && (state.filter.c == null || r.c === state.filter.c));
      state.lists = {};
      // each item carries its own word index
      for (const [id, arr, key] of [['ccWord', state.items, state.word.key], ['ccPar', state.parItems || [], state.parKey]]) {
        const list = $('#' + id), more = $('#' + id + 'More');
        if (!list) continue;
        const items = pick(arr);
        list.innerHTML = '';
        more.onclick = () => fillWordList(list, items, more, key);
        await fillWordList(list, items, more, key);
        if (!items.length) list.innerHTML = '<p class="cc-empty">Няма в тази книга.</p>';
      }
    } else {
      for (const [id, items] of [['ccOut', state.out], ['ccIn', state.inc], ['ccNear', state.near]]) {
        const list = $('#' + id), more = $('#' + id + 'More');
        if (!list) continue;
        const f = state.filter == null ? items : items.filter(r => r.bi === state.filter.bi && (state.filter.c == null || r.c === state.filter.c));
        list.innerHTML = '';
        delete state.lists[id];
        more.onclick = () => fillList(list, f, { shared: true }, more);
        await fillList(list, f, { shared: true }, more);
        if (!f.length) list.innerHTML = '<p class="cc-empty">Няма.</p>';
      }
    }
  }
  async function fillWordList(list, items, more, key) {
    const st = state.lists[list.id] || (state.lists[list.id] = { shown: 0 });
    const slice = items.slice(st.shown, st.shown + PAGE);
    st.shown += slice.length;
    more.disabled = true;
    const els = await Promise.all(slice.map(loc => renderEntry(loc, { wi: loc.wi, key: loc.key || key }).catch(() => null)));
    for (const e of els) if (e) list.appendChild(e);
    const rest = items.length - st.shown;
    more.hidden = rest <= 0; more.disabled = false;
    more.textContent = `Покажи още (${rest})`;
  }

  // ---------- verse analysis ----------
  // The meaning-bearing Hebrew/Greek words of a verse (no „и“, „в“, „той“ …), each with the Bulgarian words Veren uses for it.
  const baseKey = k => k.replace(/[A-Za-z]$/, '');
  async function lemmasOf(bi, c, v) {
    const code = bookAt(bi).code;
    const [text, il] = await Promise.all([getText(code, c), getIL(code, c).catch(() => null)]);
    const iv = il?.v?.[v], tv = text.v.find(x => x.n === v);
    if (!iv?.w || !tv) return [];
    const toks = tokenize(verseText(tv.s)), out = new Map();
    iv.w.forEach((arr, wi) => wordObj(arr, il.l).segs.forEach((sg, si) => {
      const key = lexKey(sg.st);
      if (!key || !/^[HG]\d/.test(key) || out.has(baseKey(key))) return;
      const bg = (iv.a || []).map((x, j) => (x >= 0 && x >> 3 === wi && (x & 7) === si ? toks[j]?.w : null)).filter(Boolean).join(' ');
      out.set(baseKey(key), { key, base: baseKey(key), bg });
    }));
    const list = await Promise.all([...out.values()].map(async o => ({ ...o, lex: await getLex(o.key).catch(() => null) })));
    return list.filter(o => /^[HGAN]:(V|N|A(?!DV|dv|-NUI)|A$)/.test(o.lex?.p || ''));
  }
  // … and how rare each one is in the whole Bible; „same“ also holds the matching words of the other Testament
  async function sourceWords(bi, c, v) {
    const list = await lemmasOf(bi, c, v);
    return Promise.all(list.map(async o => {
      const own = await concordance(o.key), pl = (o.lex.pl || [])[0], other = pl ? await concordance(pl[0]) : [];
      return { ...o, own, other, df: own.length, w: Math.log(31000 / Math.max(1, own.length)), same: new Set([o.base, ...(o.lex.pl || []).slice(0, 2).map(p => baseKey(p[0]))]) };
    }));
  }
  const COMMON = 1500;                     // words such as „казвам“, „съм“, „Господ“ connect everything with everything
  function closest(words, self, skip) {
    const score = new Map();
    for (const o of words) if (o.df <= 700) for (const [list, f] of [[o.own, 1], [o.other.length <= 700 ? o.other : [], 0.8]]) {
      for (const id of new Set(list.map(r => (r.bi << 16) | (r.c << 8) | r.v))) {
        if (id === self || skip.has(id)) continue;
        const s = score.get(id) || { id, s: 0, n: 0 };
        s.s += o.w * f; s.n++; score.set(id, s);
      }
    }
    return [...score.values()].filter(x => x.n >= 2).sort((x, y) => y.s - x.s || x.id - y.id).slice(0, 15).map(x => ({ ...unpackVerse(x.id), n: x.n }));
  }
  // under a reference: the original words it shares with the chosen verse
  async function addShared(el, loc) {
    const theirs = await lemmasOf(loc.bi, loc.c, loc.v);
    const hits = (state.src || []).filter(o => o.df <= COMMON).map(o => [o, theirs.find(t => o.same.has(t.base))]).filter(([, t]) => t);
    const p = document.createElement('p');
    p.className = 'cc-shared';
    p.innerHTML = hits.length ? '<span>Общи думи в оригинала:</span> ' + hits.map(([o, t]) => `<button class="shw" data-strong="${esc(t.key)}" title="${esc(o.bg)} – ${esc(t.bg)}"><span class="${t.key[0] === 'H' ? 'he' : 'gr'}" lang="${t.key[0] === 'H' ? 'he' : 'grc'}">${esc(t.lex.l)}</span> ${esc((t.bg || o.bg).toLowerCase())}</button>`).join(' ')
      : '<span>Свързани по смисъл – без обща по-рядка дума в оригинала.</span>';
    el.appendChild(p);
  }

  async function openVerse(b, c, v) {
    state.mode = 'verse';
    if (b) state.verse = { b, c, v };
    if (!state.verse) { const s = state.word?.src || api.here(); state.verse = { b: s.b, c: s.c, v: s.v }; }
    show();
    setTabs();
    state.filter = null;
    const at = state.verse, { b: vb, c: vc, v: vv } = at;
    body.innerHTML = '<div class="loading">Анализиране…</div>';
    const g = geometry();
    const bi = g.books.findIndex(x => x.code === vb);
    const [{ out, inc }, entry, words] = await Promise.all([xrefs(vb, vc, vv), renderEntry({ bi, c: vc, v: vv }, { origLine: true }), sourceWords(bi, vc, vv)]);
    if (state.mode !== 'verse' || state.verse !== at) return;
    const self = (bi << 16) | (vc << 8) | vv, known = new Set([...out, ...inc].map(r => (r.bi << 16) | (r.c << 8) | r.v));
    const near = closest(words, self, known);
    Object.assign(state, { out, inc, near, src: words, lists: {} });
    const none = !out.length && !inc.length;
    const targets = (none ? byChapter(near, 'up') : [...byChapter(out, 'up'), ...byChapter(inc, 'down')]).filter(t => !(t.bi === bi && t.c === vc));
    const counts = bookCounts(none ? near : [...out, ...inc, ...near]);
    const bk = g.books[bi], shown = words.filter(o => o.df <= COMMON).sort((x, y) => x.df - y.df);
    const col = (id, title, sub, list) => `<div><h3 class="cc-h">${title} <small>– ${sub} (${list.length})</small></h3><div class="cc-list" id="${id}"></div><button class="btn more" id="${id}More" hidden></button></div>`;
    body.innerHTML = `
      <form class="vs-pick" id="vsPick"><button type="button" class="btn sm" data-vs-step="-1" aria-label="Предишен стих">‹</button>
        <select name="b" aria-label="Книга">${g.books.map(x => `<option value="${x.code}"${x.code === vb ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}</select>
        <select name="c" aria-label="Глава">${Array.from({ length: bk.chapters }, (_, i) => `<option${i + 1 === vc ? ' selected' : ''}>${i + 1}</option>`).join('')}</select><span>:</span>
        <select name="v" aria-label="Стих">${Array.from({ length: bk.verses[vc - 1] }, (_, i) => `<option${i + 1 === vv ? ' selected' : ''}>${i + 1}</option>`).join('')}</select>
        <button type="button" class="btn sm" data-vs-step="1" aria-label="Следващ стих">›</button></form>
      <p class="vs-what"><b>Какво показва „Стих“:</b> с кои други места в Библията е свързан този стих – кои стихове посочва изданието „Верен“ към него, кои сочат обратно към него и кои са най-близки по еврейските и гръцките думи.</p>
      ${figureHtml({ bi, c: vc, label: refLabel(bi, vc, vv), sub: none ? 'дъги: най-близките по думи' : 'горе: препраща към · долу: споменат в', cls: 'ref' }, targets)}
      <p class="ana-stat">${none ? `Верен няма препратки за този стих. Дъгите показват <b>${near.length}</b> стиха, най-близки по думите на оригинала.` : `<span class="leg up"></span>Препраща към <b>${out.length}</b> ${out.length === 1 ? 'стих' : 'стиха'} ·
        <span class="leg down"></span>Споменат в <b>${inc.length}</b> ${inc.length === 1 ? 'стих' : 'стиха'} · Близки по думи: <b>${near.length}</b>`}</p>
      <section class="ana-verse"><div id="anaVerseEntry"></div>
        ${shown.length ? `<p class="cc-shared"><span>Думите, които носят смисъла (натиснете за всички места):</span> ${shown.map(o => `<button class="shw" data-strong="${esc(o.key)}"><span class="${o.key[0] === 'H' ? 'he' : 'gr'}" lang="${o.key[0] === 'H' ? 'he' : 'grc'}">${esc(o.lex.l)}</span> ${esc(o.bg.toLowerCase() || o.lex.x || '')} <b>${o.df}×</b></button>`).join(' ')}</p>` : ''}</section>
      ${chipsHtml(counts)}
      ${none ? '' : `<div class="cc-cols">${col('ccOut', 'Препраща към', 'посочени от „Верен“', out)}${col('ccIn', 'Споменат в', 'стихове, които сочат насам', inc)}</div>`}
      ${col('ccNear', 'Най-близки по думи', 'споделят поне две по-редки еврейски или гръцки думи', near)}
      <p class="ana-note">Препратките са тези от изданието „Верен“, прочетени в двете посоки. „Най-близки по думи“ е изчислено: колкото по-рядка е общата дума, толкова повече тежи; между двата завета думите се сравняват през Септуагинта. Това е помощ за търсене, не тълкуване.</p>`;
    if (entry) $('#anaVerseEntry').appendChild(entry);
    const f = $('#vsPick');
    f.onsubmit = e => e.preventDefault();
    f.onchange = e => { const nb = g.books.find(x => x.code === f.b.value), nc = e.target.name === 'b' ? 1 : +f.c.value, nv = e.target.name === 'v' ? +f.v.value : 1; openVerse(nb.code, nc, nv); };
    f.onclick = e => {
      const st = e.target.closest('[data-vs-step]');
      if (!st) return;
      let [i, cc, x] = [bi, vc, vv + +st.dataset.vsStep];
      if (x < 1) { cc--; if (cc < 1) { i--; cc = g.books[i]?.chapters; } x = g.books[i]?.verses[cc - 1]; }
      else if (x > g.books[i].verses[cc - 1]) { x = 1; cc++; if (cc > g.books[i].chapters) { i++; cc = 1; } }
      if (g.books[i]) openVerse(g.books[i].code, cc, x);
    };
    await renderFiltered();
  }

  // ---------- Bulgarian concordance (Конкорданс) ----------
  // Word forms of the Veren text → verses (data/bgc/<first letter>.json), plus topics (data/topics.json).
  const letterOf = w => (/^[а-яѝ]/.test(w[0]) ? w[0] : '_');
  const decode = arr => { let acc = 0; return arr.slice(1).map(d => (acc += d)); };
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  const short = (bi, c, v) => `${bookAt(bi).abbr || bookAt(bi).name} ${c}:${v}`;

  async function openConc(q, opts = {}) {
    state.mode = 'conc';
    show();
    setTabs();
    const C = state.conc;
    if (q != null) Object.assign(C, { q: q.trim().toLowerCase(), exact: !!opts.exact, off: new Set(), topic: null, tes: '' });
    if (opts.topic != null) Object.assign(C, { q: '', topic: opts.topic, off: new Set(), tes: '' });
    state.filter = null;
    const [idx, topics] = await Promise.all([getJSON('data/bgc/index.json'), getJSON('data/topics.json').catch(() => [])]);
    body.innerHTML = `
      <section class="conc">
        <form class="conc-form" id="concForm" role="search" autocomplete="off">
          <div class="conc-in"><input id="concQ" type="search" enterkeyhint="search" spellcheck="false" placeholder="Дума от текста – напр. любов, благодат, Ерусалим" value="${esc(C.q)}" aria-label="Дума за търсене">
          <div class="conc-sug" id="concSug" role="listbox" hidden></div></div>
          <div class="seg conc-mode" role="radiogroup" aria-label="Форми">
            <label title="всички думи, които започват така: любов, любовта, любовите…"><input type="radio" name="cm" value="all"${C.exact ? '' : ' checked'}> Всички форми</label>
            <label title="само точно тази форма"><input type="radio" name="cm" value="exact"${C.exact ? ' checked' : ''}> Точна форма</label>
          </div>
          <button class="btn" type="submit">Търси</button>
        </form>
        <div id="concRes"></div>
        <details class="conc-topics"${C.q || C.topic != null ? '' : ' open'}><summary>Теми <small>– търсене по смисъл, чрез еврейските и гръцките думи</small></summary>
          <div class="tchips">${topics.map((t, i) => `<button class="tchip${i === C.topic ? ' on' : ''}" data-ctopic="${i}" title="${esc(t.d)}">${esc(t.t)}</button>`).join('')}</div></details>
        <details class="conc-func"><summary>Служебни думи <small>(${idx.func.length}) – съюзи, предлози, частици, местоимения, спомагателни глаголи</small></summary>
          <p class="cf-note">Те също се търсят, но обикновено не носят смисъла на стиха.</p>
          <div class="fchips">${idx.func.map(([w, n]) => `<button class="fchip" data-cq="${esc(w)}" data-exact="1">${esc(w)} <b>${n}</b></button>`).join('')}</div></details>
        <p class="ana-note">Конкордансът обхваща целия текст на Верен: ${idx.tokens.toLocaleString('bg-BG')} думи в ${idx.verses.toLocaleString('bg-BG')} стиха, ${idx.forms.toLocaleString('bg-BG')} различни форми.</p>
      </section>`;
    const form = $('#concForm'), input = $('#concQ'), sug = $('#concSug');
    form.onsubmit = e => { e.preventDefault(); sug.hidden = true; openConc(input.value, { exact: form.cm.value === 'exact' }); };
    form.querySelectorAll('input[name=cm]').forEach(r => r.onchange = () => { if (input.value.trim()) form.requestSubmit(); });
    let timer = 0;
    input.oninput = () => { clearTimeout(timer); timer = setTimeout(() => suggest(input.value, sug), 110); };
    input.onkeydown = e => {
      if (e.key === 'ArrowDown' && !sug.hidden) { e.preventDefault(); sug.querySelector('button')?.focus(); }
      if (e.key === 'Escape' && !sug.hidden) { e.stopPropagation(); sug.hidden = true; }
    };
    sug.onkeydown = e => {
      const b = document.activeElement;
      if (e.key === 'ArrowDown') { e.preventDefault(); b.nextElementSibling?.focus(); }
      if (e.key === 'ArrowUp') { e.preventDefault(); (b.previousElementSibling || input).focus(); }
      if (e.key === 'Escape') { e.stopPropagation(); sug.hidden = true; input.focus(); }
    };
    if (!C.q && C.topic == null) { setTimeout(() => input.focus(), 50); return; }
    await concRun();
  }

  async function suggest(raw, sug) {
    const q = raw.trim().toLowerCase();
    if (!q) { sug.hidden = true; return; }
    const L = await getJSON(`data/bgc/${letterOf(q)}.json`).catch(() => ({}));
    const list = Object.entries(L).filter(([w]) => w.startsWith(q)).sort((a, b) => b[1][0] - a[1][0]);
    if (!list.length) { sug.innerHTML = '<p class="cs-none">Няма такава дума в текста.</p>'; sug.hidden = false; return; }
    const tot = list.reduce((a, x) => a + x[1][0], 0);
    sug.innerHTML = (list.length > 1 ? `<button type="button" data-cq="${esc(q)}">Всички форми с „${esc(q)}…“ <b>${list.length} форми · ${tot}×</b></button>` : '') +
      list.slice(0, 10).map(([w, a]) => `<button type="button" data-cq="${esc(w)}" data-exact="1">${esc(w)} <b>${a[0]}×</b></button>`).join('');
    sug.hidden = false;
  }

  // forms the query stands for (all forms starting with it, or the exact form), minus those switched off
  async function concForms() {
    const C = state.conc;
    const L = await getJSON(`data/bgc/${letterOf(C.q)}.json`).catch(() => ({}));
    const all = C.exact ? (L[C.q] ? [[C.q, L[C.q]]] : []) : Object.entries(L).filter(([w]) => w.startsWith(C.q)).sort((a, b) => b[1][0] - a[1][0]);
    return all;
  }

  async function concRun() {
    const C = state.conc, res = $('#concRes');
    if (!res) return;
    res.innerHTML = '<div class="loading">Търсене…</div>';
    let items = [], head = '', subChips = '', kind;
    if (C.topic != null) {
      kind = 'topic';
      const t = (await getJSON('data/topics.json'))[C.topic];
      const on = t.w.filter(w => !C.off.has(w[0]));
      const lists = await Promise.all(on.map(w => concordance(w[0]).then(l => l.map(r => ({ ...r, key: w[0] })))));
      items = lists.flat().sort((a, b) => (a.bi - b.bi) || (a.c - b.c) || (a.v - b.v) || (a.wi - b.wi));
      head = `<h3 class="conc-h">Тема: ${esc(t.t)} <small>– ${esc(t.d)}</small></h3>`;
      subChips = `<div class="cforms">${t.w.map(([k, l, x, bg, n]) =>
        `<button class="cform${C.off.has(k) ? '' : ' on'}" data-cform="${esc(k)}" aria-pressed="${!C.off.has(k)}"><span class="${k[0] === 'H' ? 'he' : 'gr'}" lang="${k[0] === 'H' ? 'he' : 'grc'}">${esc(l)}</span> ${esc(bg.split(',')[0])} <b>${n}</b></button>`).join('')}</div>`;
    } else {
      kind = 'word';
      const forms = await concForms();
      if (!forms.length) { res.innerHTML = `<p class="cc-empty">Думата „${esc(C.q)}“ не се среща в текста на Верен.</p>`; return; }
      const on = forms.filter(([w]) => !C.off.has(w));
      const byVerse = new Map();
      for (const [w, a] of on) for (const id of decode(a)) { if (!byVerse.has(id)) byVerse.set(id, new Set()); byVerse.get(id).add(w); }
      items = [...byVerse.entries()].sort((a, b) => a[0] - b[0]).map(([id, set]) => ({ bi: id >>> 16, c: (id >>> 8) & 255, v: id & 255, forms: set }));
      const occ = on.reduce((a, x) => a + x[1][0], 0);
      head = `<h3 class="conc-h">„${esc(C.q)}${C.exact ? '' : '…'}“ <small>– ${C.exact ? 'точна форма' : plural(forms.length, 'форма', 'форми')}, ${occ} пъти</small></h3>`;
      if (forms.length > 1) subChips = `<div class="cforms">${forms.slice(0, 60).map(([w, a]) =>
        `<button class="cform${C.off.has(w) ? '' : ' on'}" data-cform="${esc(w)}" aria-pressed="${!C.off.has(w)}">${esc(w)} <b>${a[0]}</b></button>`).join('')}${forms.length > 60 ? `<span class="cf-more">+ още ${forms.length - 60} форми – уточнете думата</span>` : ''}</div>`;
    }
    const ot = items.filter(r => bookAt(r.bi).t === 'OT').length, nt = items.length - ot;
    const shown = C.tes ? items.filter(r => bookAt(r.bi).t === C.tes) : items;
    state.items = shown;
    state.concKind = kind;
    const counts = bookCounts(shown);
    const unit = kind === 'topic' ? ['място', 'места'] : ['стих', 'стиха'];
    res.innerHTML = `${head}${subChips}
      <div class="seg tes" role="radiogroup" aria-label="Завет">
        <label><input type="radio" name="tes" data-tes=""${C.tes ? '' : ' checked'}> Цялата Библия <b>${items.length}</b></label>
        <label><input type="radio" name="tes" data-tes="OT"${C.tes === 'OT' ? ' checked' : ''}> Стар завет <b>${ot}</b></label>
        <label><input type="radio" name="tes" data-tes="NT"${C.tes === 'NT' ? ' checked' : ''}> Нов завет <b>${nt}</b></label>
      </div>
      <p class="ana-stat"><b>${shown.length}</b> ${shown.length === 1 ? unit[0] : unit[1]} · <b>${counts.length}</b> ${counts.length === 1 ? 'книга' : 'книги'}</p>
      ${shown.length ? `<div class="ana-figure">${bookSvg(null, byChapter(shown, 'up'))}</div>${chipsHtml(counts)}` : ''}
      <div class="${kind === 'word' ? 'kwic' : 'cc-list'}" id="ccConc"></div>
      <button class="btn more" id="ccConcMore" hidden></button>`;
    await concList();
  }

  async function concList() {
    const list = $('#ccConc'), more = $('#ccConcMore');
    if (!list) return;
    const items = state.filter == null ? state.items : state.items.filter(r => r.bi === state.filter.bi && (state.filter.c == null || r.c === state.filter.c));
    list.innerHTML = '';
    state.lists = {};
    if (state.concKind === 'topic') {
      more.onclick = () => fillWordList(list, items, more);
      await fillWordList(list, items, more);
    } else {
      more.onclick = () => fillKwic(list, items, more);
      await fillKwic(list, items, more);
    }
    if (!items.length) list.innerHTML = '<p class="cc-empty">Няма.</p>';
  }

  // keyword in context: a few words before and after the found word, the word itself in the middle
  async function fillKwic(list, items, more) {
    const st = state.lists[list.id] || (state.lists[list.id] = { shown: 0 });
    const slice = items.slice(st.shown, st.shown + 50);
    st.shown += slice.length;
    more.disabled = true;
    const rows = await Promise.all(slice.map(async loc => {
      const b = bookAt(loc.bi);
      const text = await getText(b.code, loc.c).catch(() => null);
      const v = text?.v.find(x => x.n === loc.v);
      if (!v) return '';
      const t = verseText(v.s);
      const toks = tokenize(t);
      const hit = toks.map((x, i) => (loc.forms.has(x.w.toLowerCase()) ? i : -1)).filter(i => i >= 0);
      if (!hit.length) return '';
      const i = hit[0], a = Math.max(0, i - 8), z = Math.min(toks.length - 1, i + 11);
      const part = (from, to) => {
        let h = '', pos = toks[from]?.s ?? 0;
        for (let j = from; j <= to; j++) {
          h += esc(t.slice(pos, toks[j].s)) + (hit.includes(j) ? `<mark>${esc(toks[j].w)}</mark>` : esc(toks[j].w));
          pos = toks[j].e;
        }
        return h;
      };
      const left = i > a ? part(a, i - 1) + esc(t.slice(toks[i - 1].e, toks[i].s)) : '';
      const right = esc(t.slice(toks[i].e, toks[i + 1]?.s ?? toks[i].e)) + (z > i ? part(i + 1, z) : '') + (z === toks.length - 1 ? esc(t.slice(toks[z].e).replace(/\s+$/, '')) : '');
      return `<div class="kw"><a class="kw-ref" data-go="${esc(JSON.stringify({ b: b.code, c: loc.c, v: loc.v }))}">${esc(short(loc.bi, loc.c, loc.v))}</a>` +
        `<span class="kw-l"><span>${a > 0 ? '… ' : ''}${left}</span></span><mark class="kw-k">${esc(toks[i].w)}</mark><span class="kw-r">${right}${z < toks.length - 1 ? ' …' : ''}</span></div>`;
    }));
    list.insertAdjacentHTML('beforeend', rows.join(''));
    const rest = items.length - st.shown;
    more.hidden = rest <= 0; more.disabled = false;
    more.textContent = `Покажи още (${rest})`;
  }

  // ---------- Най-често: the most mentioned people, places, peoples and things ----------
  // data/top.json (tools/build-top.mjs): counts of the Hebrew/Greek words, chapter by chapter.
  const fmt = n => n.toLocaleString('bg-BG');
  const TOPN = 25;
  function chapterOf(ci) {
    const g = geometry().books;
    for (let bi = 0; bi < g.length; bi++) { if (ci < g[bi].chapters) return { bi, c: ci + 1 }; ci -= g[bi].chapters; }
    return null;
  }
  function topChapters(item) {
    const out = [];
    let ci = 0;
    for (let j = 0; j < item.ch.length; j += 3) { ci += item.ch[j]; const at = chapterOf(ci); out.push({ ci, ...at, n: item.ch[j + 1], v: item.ch[j + 2] }); }
    return out;
  }
  const lemmas = item => [...new Map(item.keys.map(k => [k[1], k])).values()];

  async function openTop(opts = {}) {
    state.mode = 'top';
    show();
    setTabs();
    const T = state.top || (state.top = { cat: '', tes: '', item: null });
    Object.assign(T, opts);
    const data = await getJSON('data/top.json');
    const f = T.tes === 'OT' ? 'ot' : T.tes === 'NT' ? 'nt' : 'n';
    const list = data.items.filter(i => (!T.cat || i.cat === T.cat) && i[f] > 0).sort((a, b) => b[f] - a[f]).slice(0, TOPN);
    if (T.item == null || !list.some(i => i.id === T.item)) T.item = list[0]?.id ?? null;
    const cats = [['', 'Всичко'], ...Object.entries(data.cats)];
    const lead = list[0];
    body.innerHTML = `
      <section class="top">
        <div class="top-filters">
          <div class="seg top-cat" role="radiogroup" aria-label="Вид">${cats.map(([k, t]) => `<label><input type="radio" name="tcat" data-top-cat="${k}"${T.cat === k ? ' checked' : ''}> ${esc(t)}</label>`).join('')}</div>
          <div class="seg top-tes" role="radiogroup" aria-label="Завет">${[['', 'Цялата Библия'], ['OT', 'Стар завет'], ['NT', 'Нов завет']].map(([k, t]) => `<label><input type="radio" name="ttes" data-top-tes="${k}"${T.tes === k ? ' checked' : ''}> ${t}</label>`).join('')}</div>
        </div>
        ${lead ? `<div class="top-hero"><span class="th-k">Най-често споменаван${T.cat === 'place' ? 'о място' : T.cat === 'people' ? ' народ / група' : T.cat === 'thing' ? 'о понятие' : T.cat === 'person' ? 'а личност' : 'о'}${T.tes === 'OT' ? ' в Стария завет' : T.tes === 'NT' ? ' в Новия завет' : ' в Библията'}</span>
          <button class="th-name" data-top-item="${lead.id}">${esc(lead.bg)}</button>
          <span class="th-n"><b>${fmt(lead[f])}</b> пъти · ${lemmas(lead).map(k => `<span class="${k[0][0] === 'H' ? 'he' : 'gr'}" lang="${k[0][0] === 'H' ? 'he' : 'grc'}">${esc(k[1])}</span>`).join(' · ')}</span></div>` : ''}
        <div class="top-chart" id="topChart">${topBars(list, f, T)}</div>
        <details class="top-table"><summary>Таблица</summary>${topTable(list, data.cats)}</details>
        <div id="topItem"></div>
        <p class="ana-note">Броят се думите в еврейския и гръцкия текст, които Верен превежда (без думите само от Септуагинтата или само от Textus Receptus). Еврейската и гръцката дума за едно и също нещо са събрани заедно само ако са взаимни паралели и имат еднакво име на български; различни хора с едно и също име са отделно (напр. Яков – патриархът и Яков – апостолът). „Господ“ (κύριος) и „ГОСПОД“ (יהוה) също са отделно. Думите за лице, ръка и око не са в класацията, защото в повечето случаи са част от изрази („пред“, „чрез“, „според“).</p>
      </section>`;
    if (T.item != null) await topItem(data.items.find(i => i.id === T.item), f);
  }

  function topBars(list, f, T) {
    if (!list.length) return '<p class="cc-empty">Няма.</p>';
    const W = Math.max(300, Math.min(body.clientWidth - 8, 980));
    const mobile = W < 560;
    const LW = mobile ? 118 : 190, NW = 58, RH = mobile ? 30 : 28, BH = 16;
    const max = list[0][f];
    const bw = W - LW - NW - 12;
    const stacked = f === 'n';
    const rows = list.map((it, i) => {
      const y = i * RH;
      const sel = it.id === T.item;
      const wTot = Math.max(2, (it[f] / max) * bw);
      const wOt = stacked ? (it.ot / max) * bw : 0;
      const tip = `${it.bg} – ${fmt(it[f])} пъти${stacked ? ` (Стар завет ${fmt(it.ot)}, Нов завет ${fmt(it.nt)})` : ''}`;
      const lem = lemmas(it)[0];
      let bars;
      if (stacked && it.ot && it.nt) {
        const gap = 2, a = Math.max(1, wOt - gap / 2), b = Math.max(1, wTot - wOt - gap / 2);
        bars = `<rect class="b-ot" x="${LW}" y="${y + (RH - BH) / 2}" width="${a}" height="${BH}" rx="3"/>` +
               `<rect class="b-nt" x="${LW + a + gap}" y="${y + (RH - BH) / 2}" width="${b}" height="${BH}" rx="3"/>`;
      } else {
        const cls = stacked ? (it.ot ? 'b-ot' : 'b-nt') : (f === 'ot' ? 'b-ot' : 'b-nt');
        bars = `<rect class="${cls}" x="${LW}" y="${y + (RH - BH) / 2}" width="${wTot}" height="${BH}" rx="3"/>`;
      }
      return `<g class="tb${sel ? ' sel' : ''}" data-top-item="${it.id}" role="button" tabindex="0" aria-label="${esc(tip)}" data-tip="${esc(tip)}">
        <rect class="tb-hit" x="0" y="${y}" width="${W}" height="${RH}"/>
        <text class="tb-l" x="${LW - 8}" y="${y + RH / 2}" text-anchor="end" dominant-baseline="central">${esc(it.bg.length > (mobile ? 14 : 24) ? it.bg.slice(0, mobile ? 13 : 23) + '…' : it.bg)}${it.where && !mobile ? `<tspan class="tb-w"> ${esc(it.where)}</tspan>` : ''}</text>
        ${bars}
        <text class="tb-n" x="${LW + wTot + 6}" y="${y + RH / 2}" dominant-baseline="central">${fmt(it[f])}</text>
        ${!mobile ? `<text class="tb-lem ${lem[0][0] === 'H' ? 'he' : 'gr'}" x="${W - 4}" y="${y + RH / 2}" text-anchor="end" dominant-baseline="central">${esc(lem[1].split(',')[0])}</text>` : ''}
      </g>`;
    }).join('');
    const legend = stacked ? `<div class="top-legend"><span><i class="sw b-ot"></i>Стар завет</span><span><i class="sw b-nt"></i>Нов завет</span></div>` : '';
    return `${legend}<svg class="top-svg" viewBox="0 0 ${W} ${list.length * RH}" width="${W}" height="${list.length * RH}" role="list" aria-label="Най-често споменавани">${rows}</svg>`;
  }

  function topTable(list, cats) {
    return `<table class="tt-table"><thead><tr><th>#</th><th>Име</th><th>Вид</th><th>Еврейски / гръцки</th><th>Стар завет</th><th>Нов завет</th><th>Общо</th><th>Стихове</th></tr></thead><tbody>${list.map((it, i) =>
      `<tr><td>${i + 1}</td><td><a data-top-item="${it.id}">${esc(it.bg)}</a>${it.where ? ` <small>${esc(it.where)}</small>` : ''}</td><td>${esc(cats[it.cat])}</td><td>${lemmas(it).map(k => `<span class="${k[0][0] === 'H' ? 'he' : 'gr'}">${esc(k[1])}</span>`).join(' · ')}</td><td>${fmt(it.ot)}</td><td>${fmt(it.nt)}</td><td><b>${fmt(it.n)}</b></td><td>${fmt(it.v)}</td></tr>`).join('')}</tbody></table>`;
  }

  // one item: in which chapters, how often – a map of the whole Bible, every cell a chapter
  async function topItem(it, f) {
    const box = $('#topItem');
    if (!box || !it) return;
    body.querySelectorAll('.tb').forEach(g => g.classList.toggle('sel', +g.dataset.topItem === it.id));
    const chs = topChapters(it);
    const T = state.top;
    const shown = T.tes ? chs.filter(x => bookAt(x.bi).t === T.tes) : chs;
    const byCi = new Map(shown.map(x => [x.ci, x]));
    const max = Math.max(...shown.map(x => x.n), 1);
    const level = n => (n <= 0 ? 0 : Math.min(4, 1 + Math.floor((Math.log(n) / Math.log(max + 1)) * 4)));
    const W = Math.max(300, Math.min(body.clientWidth - 8, 980));
    const mobile = W < 560;
    const LW = mobile ? 44 : 92, CELL = mobile ? 11 : 12, GAP = 2;
    const cols = Math.max(10, Math.floor((W - LW) / (CELL + GAP)));
    const g = geometry().books;
    let y = 0, ci0 = 0, svg = '';
    const tes = T.tes;
    for (let bi = 0; bi < g.length; bi++) {
      const b = g[bi];
      const first = ci0;
      ci0 += b.chapters;
      if (tes && b.t !== tes) continue;
      if (bi > 0 && g[bi - 1].t !== b.t && !tes) { svg += `<text class="hm-sep" x="0" y="${y + 12}">${b.t === 'NT' ? 'НОВ ЗАВЕТ' : ''}</text>`; y += 18; }
      if (bi === 0 && !tes || (tes && !svg)) { svg += `<text class="hm-sep" x="0" y="${y + 12}">${b.t === 'OT' ? 'СТАР ЗАВЕТ' : 'НОВ ЗАВЕТ'}</text>`; y += 18; }
      const rows = Math.ceil(b.chapters / cols);
      svg += `<text class="hm-b" x="${LW - 6}" y="${y + CELL / 2 + 1}" text-anchor="end" dominant-baseline="central">${esc(mobile ? (b.abbr || b.name).replace(/\.$/, '') : b.name)}</text>`;
      for (let c = 1; c <= b.chapters; c++) {
        const ci = first + c - 1;
        const x = LW + ((c - 1) % cols) * (CELL + GAP), yy = y + Math.floor((c - 1) / cols) * (CELL + GAP);
        const hit = byCi.get(ci);
        if (hit) {
          const tip = `${b.name} ${c} – ${hit.n} ${hit.n === 1 ? 'път' : 'пъти'}`;
          svg += `<rect class="hm l${level(hit.n)}" x="${x}" y="${yy}" width="${CELL}" height="${CELL}" rx="2" role="button" tabindex="0" aria-label="${esc(tip)}" data-tip="${esc(tip)}" data-go="${esc(JSON.stringify({ b: b.code, c, v: hit.v }))}"/>`;
        } else svg += `<rect class="hm l0" x="${x}" y="${yy}" width="${CELL}" height="${CELL}" rx="2"/>`;
      }
      y += rows * (CELL + GAP) + 3;
    }
    const best = [...shown].sort((a, b) => b.n - a.n || a.ci - b.ci).slice(0, 24);
    const nBooks = new Set(shown.map(x => x.bi)).size;
    const occ = shown.reduce((a, x) => a + x.n, 0);
    box.innerHTML = `
      <h3 class="conc-h">${esc(it.bg)}${it.where ? ` <small>(първо в ${esc(it.where)})</small>` : ''} <small>– ${fmt(occ)} пъти в ${fmt(shown.length)} ${shown.length === 1 ? 'глава' : 'глави'} от ${nBooks} ${nBooks === 1 ? 'книга' : 'книги'}${T.tes ? (T.tes === 'OT' ? ' (Стар завет)' : ' (Нов завет)') : ''}</small></h3>
      <div class="top-keys">${it.keys.map(k => `<button class="pchip" data-strong="${esc(k[0])}" title="Пълен анализ и всички стихове"><span class="${k[0][0] === 'H' ? 'he' : 'gr'}" lang="${k[0][0] === 'H' ? 'he' : 'grc'}">${esc(k[1])}</span> ${esc(k[2])} <b>${fmt(k[3])}</b></button>`).join('')}</div>
      <p class="hm-help">Всяко квадратче е една глава. Колкото по-тъмно, толкова повече пъти се споменава. Натиснете квадратче, за да отворите главата.</p>
      <div class="hm-wrap"><svg class="hm-svg" viewBox="0 0 ${W} ${y}" width="${W}" height="${y}" aria-label="Глави, в които се споменава ${esc(it.bg)}">${svg}</svg>
      <div class="hm-legend"><span>по-рядко</span>${[1, 2, 3, 4].map(l => `<i class="hm l${l}"></i>`).join('')}<span>по-често</span></div></div>
      <h4 class="top-h4">Главите с най-много споменавания</h4>
      <div class="top-chs">${best.map(x => `<button class="bchip" data-go="${esc(JSON.stringify({ b: bookAt(x.bi).code, c: x.c, v: x.v }))}">${esc(bookAt(x.bi).name)} ${x.c} <b>${x.n}</b></button>`).join('')}</div>`;
  }

  // tooltip for SVG marks (hover / keyboard focus)
  const tipEl = document.createElement('div');
  tipEl.className = 'tt';
  tipEl.hidden = true;
  panel.appendChild(tipEl);
  const showTip = (el, x, y) => {
    tipEl.textContent = el.dataset.tip;
    tipEl.hidden = false;
    const r = panel.getBoundingClientRect(), tw = tipEl.offsetWidth;
    tipEl.style.left = Math.min(Math.max(8, x - r.left + 12), r.width - tw - 8) + 'px';
    tipEl.style.top = (y - r.top + 16) + 'px';
  };
  body.addEventListener('mousemove', e => {
    const el = e.target.closest('[data-tip]');
    if (!el) { tipEl.hidden = true; return; }
    showTip(el, e.clientX, e.clientY);
  });
  body.addEventListener('mouseleave', () => { tipEl.hidden = true; });
  body.addEventListener('focusin', e => {
    const el = e.target.closest('[data-tip]');
    if (!el) { tipEl.hidden = true; return; }
    const r = el.getBoundingClientRect();
    showTip(el, r.left, r.bottom - 8);
  });
  body.addEventListener('scroll', () => { tipEl.hidden = true; }, { passive: true });

  // ---------- Карта: biblical places, today's countries, travellers ----------
  const G = api.geo;
  const tesOf = r => bookAt(r >>> 16).t;
  const refShort = r => short(r >>> 16, (r >>> 8) & 255, r & 255);
  const refGo = r => esc(JSON.stringify({ b: bookAt(r >>> 16).code, c: (r >>> 8) & 255, v: r & 255 }));

  async function openMap(opts = {}) {
    state.mode = 'map';
    show();
    setTabs();
    const M = state.map || (state.map = { tes: '', sel: null, regions: false, view: null, sort: 'n', tab: 'routes', off: new Set(), solo: null });
    if (opts.place != null) { M.sel = { k: 'place', id: opts.place }; M.solo = null; }
    if (opts.person != null) { M.sel = { k: 'person', id: opts.person }; M.solo = null; }
    if (opts.route) { M.sel = null; M.tab = 'routes'; M.solo = opts.route; }
    body.innerHTML = '<div class="loading">Зареждане на картата…</div>';
    const [P, W, PE, J] = await Promise.all([G.places(), G.world(), G.people(), G.journeys()]);
    if (state.mode !== 'map') return;
    state.mapPeople = PE;
    const colors = routeColors(J);
    const byId = new Map(J.journeys.map(j => [j.id, j]));
    const toRoute = (id, bg, stops) => ({ id, bg, pts: stops.map(s => P.places[s[0]]).filter(p => p.x != null).filter((p, i, a) => !i || a[i - 1] !== p) });
    const shown = () => {
      if (M.sel?.k === 'person') { const x = PE[M.sel.id]; return [toRoute('person', x.bg, x.stops)]; }
      if (M.sel) return [];
      if (M.solo) { const j = byId.get(M.solo); return [toRoute(j.id, j.bg, j.stops)]; }
      return M.tab === 'routes' ? J.journeys.filter(j => !M.off.has(j.id) && (!M.tes || (j.g === 'jesus' || j.g === 'apostles' ? 'NT' : 'OT') === M.tes)).map(j => toRoute(j.id, j.bg, j.stops)) : [];
    };
    const isSolo = () => !!M.solo || M.sel?.k === 'person';
    const { w, h } = W;
    const cs = W.countries.map((c, i) => `<path class="m-c" data-ci="${i}" d="${c.d}"><title>${esc(c.bg)}</title></path>`).join('');
    const rivers = W.rivers.map(r => `<path class="m-r" d="${r.d}"/>`).join('');
    const regIdx = P.types.indexOf('област');
    const regs = P.places.filter(p => p.reg && p.t.includes(regIdx)).map(p => `<polygon class="m-reg" data-place="${p.i}" points="${p.reg}"><title>${esc(p.bg)}</title></polygon>`).join('');
    body.innerHTML = `
      <section class="map">
        <div class="map-bar">
          <div class="conc-in map-search"><input id="mapQ" type="search" spellcheck="false" placeholder="Търси място – Ветил, Ефес, Ниневия, Йордан…" aria-label="Търси място" autocomplete="off"><div class="conc-sug" id="mapSug" role="listbox" hidden></div></div>
          <div class="seg map-tes" role="radiogroup" aria-label="Завет">${[['', 'Цялата Библия'], ['OT', 'Стар завет'], ['NT', 'Нов завет']].map(([k, t]) => `<label><input type="radio" name="mtes" data-map-tes="${k}"${M.tes === k ? ' checked' : ''}> ${t}</label>`).join('')}</div>
          <label class="chk"><input type="checkbox" id="mapReg"${M.regions ? ' checked' : ''}> Древни области</label>
        </div>
        <div class="map-grid">
          <div class="map-box">
            <svg id="mapSvg" class="map-svg${M.regions ? ' show-reg' : ''}" viewBox="0 0 ${w} ${h}" role="application" aria-label="Карта на библейските места">
              <rect class="m-sea" x="-2000" y="-2000" width="${w + 4000}" height="${h + 4000}"/>
              <path class="m-land" d="${W.land}"/>
              <g class="m-cs">${cs}</g>
              <path class="m-lake" d="${W.lakes}"/>
              <g class="m-rs">${rivers}</g>
              <g class="m-regs">${regs}</g>
              <g class="m-ps" id="mapPlaces"></g>
              <g class="m-route" id="mapRoute"></g>
              <g class="m-ls" id="mapLabels"></g>
            </svg>
            <div class="map-zoom"><button class="btn icon sm" data-mz="in" aria-label="Приближи">+</button><button class="btn icon sm" data-mz="out" aria-label="Отдалечи">−</button><button class="btn icon sm" data-mz="home" aria-label="Цялата карта">⌂</button></div>
            <div class="map-legend"><span><i class="lg c4"></i>сигурно / вероятно</span><span><i class="lg c2"></i>възможно / несигурно</span></div>
          </div>
          <aside class="map-info" id="mapInfo" aria-live="polite"></aside>
        </div>
        <p class="ana-note">Линиите започват от първото споменато място (●) и следват реда на стиховете; кривите показват посоката, а не точния път. Библията описва пътуванията само на част от апостолите – за останалите има само по-късни предания, затова ги няма тук. Натиснете държава, за да видите кои библейски места са днес на нейна територия, или място – за името му днес, сигурността на отъждествяването, стиховете и кой е бил там. Местата без известно местоположение не са на картата. Източници: OpenBible.info (местоположения и тяхната сигурност, CC BY 4.0), Theographic (кой е бил къде, CC BY-SA 4.0), Natural Earth (карта). Имената на български са от еврейската и гръцката дума във Верен.</p>
      </section>`;
    const svg = $('#mapSvg');
    const V = M.view || (M.view = fitView(W, 22, 55, 24, 42));
    const drawRoutes = () => {
      const rs = shown(), solo = isSolo();
      M.onRoute = new Set(solo ? rs.flatMap(r => r.pts.map(p => p.i)) : []);
      $('#mapRoute').innerHTML = rs.map((r, i) => routeSvg(r, { color: colors.get(r.id) || 'var(--accent)', solo, delay: solo ? 0.15 : i * 0.12, esc })).join('');
      svg.classList.toggle('solo', solo);
    };
    const fitRoutes = () => { const b = bounds(shown()); if (b) fitBox(b, V, isSolo() ? 18 : 25, 62); };
    M.redraw = fit => { drawRoutes(); if (fit) fitRoutes(); apply(); mapInfo(P, W, PE, M, J, colors); };
    const apply = () => {
      svg.setAttribute('viewBox', `${V.x} ${V.y} ${V.w} ${V.h}`);
      svg.style.setProperty('--px', V.w / (svg.getBoundingClientRect().width || 800));
      drawPlaces(P, W, M);
    };
    // ---- pan / zoom (mouse, wheel, touch, pinch)
    const toSvg = (cx, cy) => { const r = svg.getBoundingClientRect(); return [V.x + ((cx - r.left) / r.width) * V.w, V.y + ((cy - r.top) / r.height) * V.h]; };
    const zoom = (f, cx, cy) => {
      const nw = Math.min(w * 1.2, Math.max(8, V.w / f));
      const k = nw / V.w;
      const [sx, sy] = cx == null ? [V.x + V.w / 2, V.y + V.h / 2] : toSvg(cx, cy);
      V.x = sx - (sx - V.x) * k; V.y = sy - (sy - V.y) * k; V.w = nw; V.h = V.h * k;
      apply();
    };
    svg.addEventListener('wheel', e => { e.preventDefault(); zoom(e.deltaY < 0 ? 1.25 : 0.8, e.clientX, e.clientY); }, { passive: false });
    const ptrs = new Map();
    let drag = null, moved = 0, pinch = null;
    svg.addEventListener('pointerdown', e => {
      ptrs.set(e.pointerId, [e.clientX, e.clientY]);
      if (ptrs.size === 1) { drag = { x: e.clientX, y: e.clientY, vx: V.x, vy: V.y }; moved = 0; }
      if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), w: V.w }; drag = null; }
    });
    svg.addEventListener('pointermove', e => {
      if (!ptrs.has(e.pointerId)) return;
      ptrs.set(e.pointerId, [e.clientX, e.clientY]);
      if (pinch && ptrs.size === 2) {
        const [a, b] = [...ptrs.values()];
        const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        zoom((pinch.w / V.w) * (d / pinch.d), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
        moved = 99;
        return;
      }
      if (!drag) return;
      const r = svg.getBoundingClientRect();
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      moved = Math.max(moved, Math.abs(dx) + Math.abs(dy));
      if (moved < 4) return;
      if (!svg.hasPointerCapture(e.pointerId)) svg.setPointerCapture(e.pointerId);
      V.x = drag.vx - (dx / r.width) * V.w; V.y = drag.vy - (dy / r.height) * V.h;
      svg.setAttribute('viewBox', `${V.x} ${V.y} ${V.w} ${V.h}`);
    });
    const up = e => {
      ptrs.delete(e.pointerId);
      if (ptrs.size < 2) pinch = null;
      if (drag && moved >= 4) apply();
      if (!ptrs.size) drag = null;
    };
    svg.addEventListener('pointerup', up);
    svg.addEventListener('pointercancel', up);
    svg.addEventListener('click', e => {
      if (moved >= 4) { e.stopPropagation(); return; }
      const pl = e.target.closest('[data-place]');
      if (pl) { M.sel = { k: 'place', id: +pl.dataset.place }; M.redraw(); return; }
      const rt = e.target.closest('[data-route]');
      if (rt && !isSolo()) { M.sel = null; M.solo = rt.dataset.route; M.tab = 'routes'; M.redraw(true); return; }
      const c = e.target.closest('.m-c');
      if (c && !isSolo()) { M.sel = { k: 'country', id: +c.dataset.ci }; M.redraw(); return; }
      if (M.sel && M.sel.k !== 'person') { M.sel = null; M.redraw(); }
    });
    svg.addEventListener('keydown', e => {
      const step = V.w * 0.12;
      const k = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
      if (k) { e.preventDefault(); V.x += k[0]; V.y += k[1]; apply(); }
      if (e.key === '+' || e.key === '=') zoom(1.3);
      if (e.key === '-') zoom(1 / 1.3);
      if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-place]')) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); }
    });
    svg.tabIndex = 0;
    body.querySelector('.map-zoom').onclick = e => {
      const b = e.target.closest('[data-mz]');
      if (!b) return;
      if (b.dataset.mz === 'in') zoom(1.5);
      else if (b.dataset.mz === 'out') zoom(1 / 1.5);
      else { Object.assign(V, fitView(W, 22, 55, 24, 42)); apply(); }
    };
    $('#mapReg').onchange = e => { M.regions = e.target.checked; svg.classList.toggle('show-reg', M.regions); };
    // ---- search
    const q = $('#mapQ'), sug = $('#mapSug');
    const lc = s => (s || '').toLowerCase();
    q.oninput = () => {
      const t = lc(q.value.trim());
      if (!t) { sug.hidden = true; return; }
      const hits = P.places.filter(p => lc(p.bg).includes(t) || lc(p.mbg).includes(t) || lc(p.ms).includes(t) || lc(p.en).includes(t))
        .sort((a, b) => (lc(b.bg).startsWith(t) - lc(a.bg).startsWith(t)) || b.r.length - a.r.length).slice(0, 12);
      sug.innerHTML = hits.length ? hits.map(p => `<button type="button" data-place-pick="${p.i}">${esc(p.bg)}${p.x == null ? ' <small>(не е известно къде)</small>' : p.mbg || p.ms ? ` <small>днес ${esc(p.mbg || p.ms)}</small>` : ''} <b>${p.r.length}×</b></button>`).join('') : '<p class="cs-none">Няма такова място.</p>';
      sug.hidden = false;
    };
    q.onkeydown = e => { if (e.key === 'Escape') { e.stopPropagation(); sug.hidden = true; } if (e.key === 'Enter') { e.preventDefault(); sug.querySelector('button')?.click(); } if (e.key === 'ArrowDown') { e.preventDefault(); sug.querySelector('button')?.focus(); } };
    sug.onclick = e => {
      const b = e.target.closest('[data-place-pick]');
      if (!b) return;
      sug.hidden = true; q.value = '';
      focusPlace(P.places[+b.dataset.placePick], V, W);
      M.sel = { k: 'place', id: +b.dataset.placePick }; M.solo = null;
      M.redraw();
    };
    state.mapApply = apply;
    if (M.sel?.k === 'place') focusPlace(P.places[M.sel.id], V, W);
    M.redraw(isSolo() || opts.route !== undefined || opts.fit);
  }

  function fitView(W, lon0, lon1, lat0, lat1) {
    const p = W.proj, x0 = (lon0 - p.lon0) * p.cos * p.k, x1 = (lon1 - p.lon0) * p.cos * p.k, y0 = (p.lat1 - lat1) * p.k, y1 = (p.lat1 - lat0) * p.k;
    const box = $('#mapSvg')?.getBoundingClientRect();
    const ratio = box && box.width ? box.height / box.width : 0.62;
    let vw = x1 - x0, vh = vw * ratio;
    if (vh < y1 - y0) { vh = y1 - y0; vw = vh / ratio; }
    return { x: (x0 + x1) / 2 - vw / 2, y: (y0 + y1) / 2 - vh / 2, w: vw, h: vh };
  }
  function focusPlace(p, V, W) {
    if (!p || p.x == null) return;
    const box = $('#mapSvg')?.getBoundingClientRect();
    const ratio = box && box.width ? box.height / box.width : 0.62;
    const nw = Math.min(V.w, 60);
    Object.assign(V, { x: p.x - nw / 2, y: p.y - (nw * ratio) / 2, w: nw, h: nw * ratio });
  }
  function fitBox([bx0, by0, bx1, by1], V, m, labelPx = 0) {
    const box = $('#mapSvg')?.getBoundingClientRect();
    const ratio = box && box.width ? box.height / box.width : 0.62;
    const mx = Math.max(6, Math.min(m, (bx1 - bx0) * 0.12 + 5)), my = Math.max(6, Math.min(m, (by1 - by0) * 0.12 + 5));
    // names stand beside the outermost points: keep that many screen pixels free on both sides
    const px = labelPx && box?.width ? Math.min(labelPx, box.width * 0.2) : 0;
    const side = px ? Math.max(mx, (bx1 - bx0) * px / (box.width - 2 * px)) : mx;
    const x0 = bx0 - side, x1 = bx1 + side, y0 = by0 - my, y1 = by1 + my;
    let vw = Math.max(20, x1 - x0), vh = vw * ratio;
    if (vh < y1 - y0) { vh = y1 - y0; vw = vh / ratio; }
    Object.assign(V, { x: (x0 + x1) / 2 - vw / 2, y: (y0 + y1) / 2 - vh / 2, w: vw, h: vh });
  }

  function drawPlaces(P, W, M) {
    const svg = $('#mapSvg');
    if (!svg) return;
    const V = M.view, px = V.w / (svg.getBoundingClientRect().width || 800);   // svg units per screen pixel
    const vis = p => p.x != null && (!M.tes || p.r.some(r => tesOf(r) === M.tes));
    const sel = M.sel;
    const selCountry = sel?.k === 'country' ? W.countries[sel.id].bg : null;
    const inCountry = p => selCountry && inCountryOf(p, selCountry);
    const onRoute = M.onRoute || new Set();
    const pad = 20 * px;
    const inView = p => p.x > V.x - pad && p.x < V.x + V.w + pad && p.y > V.y - pad && p.y < V.y + V.h + pad;
    const list = P.places.filter(p => vis(p) && inView(p));
    const R = Math.min(5 * px, Math.max(1.6, 3.2 * px));
    let dots = '';
    for (const p of list) {
      const cls = `m-p c${p.c}${sel?.k === 'place' && sel.id === p.i ? ' sel' : ''}${inCountry(p) ? ' inc' : ''}${onRoute.has(p.i) ? ' rt' : ''}${p.area ? ' area' : ''}`;
      dots += `<circle class="${cls}" data-place="${p.i}" cx="${p.x}" cy="${p.y}" r="${(sel?.k === 'place' && sel.id === p.i ? 2 : 1) * R}" tabindex="-1"><title>${esc(p.bg)}${p.mbg || p.ms ? ' – днес ' + esc(p.mbg || p.ms) : ''}</title></circle>`;
    }
    $('#mapPlaces').innerHTML = dots;
    // labels: most mentioned first, no overlaps – also not over the numbers of a journey
    const fs = 12.5 * px, taken = [];
    svg.querySelectorAll('.rt-stop').forEach(g => { const p = P.places[+g.dataset.place], w = +g.dataset.w * px; taken.push([p.x - w / 2, p.y - 9 * px, w, 18 * px]); });
    const nBadges = taken.length;
    const badge = new Map([...svg.querySelectorAll('.rt-stop')].map(g => [+g.dataset.place, +g.dataset.w / 2]));
    const pri = p => (sel?.k === 'place' && sel.id === p.i ? 1e6 : 0) + (onRoute.has(p.i) ? 1e5 : 0) + (inCountry(p) ? 1e4 : 0) + p.r.length;
    let labels = '';
    for (const p of [...list].sort((a, b) => pri(b) - pri(a))) {
      if (taken.length - nBadges > 70) break;
      if (onRoute.size && !onRoute.has(p.i) && !(sel?.k === 'place' && sel.id === p.i)) continue;   // one journey: only its own places are named
      const lw = (p.bg.length * 7.2 + 6) * px, lh = 15 * px;
      const off = badge.has(p.i) ? badge.get(p.i) * px : R, hits = b => taken.some(t => b[0] < t[0] + t[2] && b[0] + b[2] > t[0] && b[1] < t[1] + t[3] && b[1] + b[3] > t[1]);
      const box = [[p.x + off + 3 * px, p.y - lh / 2], ...(onRoute.has(p.i) ? [[p.x - off - lw - 1 * px, p.y - lh / 2], [p.x - lw / 2, p.y - 25 * px], [p.x - lw / 2, p.y + 10 * px]] : [])].map(([x, y]) => [x, y, lw, lh]).find(b => !hits(b));
      if (!box) continue;
      taken.push(box);
      labels += `<text class="m-l${sel?.k === 'place' && sel.id === p.i ? ' sel' : ''}" x="${box[0]}" y="${box[1] + lh / 2}" font-size="${fs}" dominant-baseline="central">${esc(p.bg)}</text>`;
    }
    $('#mapLabels').innerHTML = labels;
    svg.querySelectorAll('.m-c').forEach((c, i) => c.classList.toggle('sel', sel?.k === 'country' && sel.id === i));
  }

  const mapTabs = M => `<div class="seg mi-tabs" role="radiogroup" aria-label="Какво да се покаже">${[['routes', 'Пътувания'], ['people', 'Хора']].map(([k, t]) => `<label><input type="radio" name="mtab" data-map-tab="${k}"${M.tab === k ? ' checked' : ''}> ${t}</label>`).join('')}</div>`;
  const stopList = (stops, P) => `<ol class="mi-stops">${stops.map(([p, r, note]) => `<li><button class="link" data-place-pick2="${p.i}">${esc(p.bg)}</button>${p.x == null ? ' <small>(не е известно къде)</small>' : ''} <a data-go="${refGo(r)}">${esc(refShort(r))}</a>${note ? `<small class="st-note">${esc(note)}</small>` : ''}</li>`).join('')}</ol>`;
  async function mapInfo(P, W, PE, M, J, colors) {
    const box = $('#mapInfo');
    if (!box) return;
    const sel = M.sel;
    const tesOk = p => !M.tes || p.r.some(r => tesOf(r) === M.tes);
    if (sel?.k === 'place') {
      const p = P.places[sel.id];
      const lex = p.key ? await getLex(p.key).catch(() => null) : null;
      const refs = M.tes ? p.r.filter(r => tesOf(r) === M.tes) : p.r;
      const who = (p.who || []).map(i => PE[i]).filter(Boolean);
      box.innerHTML = `<button class="btn link mi-back" data-map-back>← Всички</button>
        <h3 class="mi-h">${esc(p.bg)}</h3>
        ${lex ? `<p class="mi-orig"><span class="${p.key[0] === 'H' ? 'he' : 'gr'}" lang="${p.key[0] === 'H' ? 'he' : 'grc'}">${esc(lex.l)}</span> <i>${esc(lex.x || '')}</i> · <a data-strong="${esc(p.key)}">анализ на думата</a></p>` : ''}
        ${placeFacts(p, P.types, esc)}
        ${p.x == null ? '' : `<p class="mi-conf-note">${esc(CONF[p.c][1])}</p>`}
        <h4>${refs.length} ${refs.length === 1 ? 'стих' : 'стиха'}${M.tes ? (M.tes === 'OT' ? ' в Стария завет' : ' в Новия завет') : ''}</h4>
        <div class="mi-refs">${refs.slice(0, 60).map(r => `<button class="bchip" data-go="${refGo(r)}">${esc(refShort(r))}</button>`).join('')}${refs.length > 60 ? `<span class="cf-more">+ още ${refs.length - 60}</span>` : ''}</div>
        ${who.length ? `<h4>Кой е бил тук</h4><div class="mi-who">${who.map(x => `<button class="pchip" data-map-person="${x.i}">${esc(x.bg)}${x.where ? ` <small>${esc(x.where)}</small>` : ''}</button>`).join('')}</div>` : ''}`;
      return;
    }
    if (sel?.k === 'country') {
      const c = W.countries[sel.id];
      const list = P.places.filter(p => inCountryOf(p, c.bg) && tesOk(p)).sort((a, b) => b.r.length - a.r.length);
      box.innerHTML = `<button class="btn link mi-back" data-map-back>← Всички</button>
        <h3 class="mi-h">${esc(c.bg)} <small>днес</small></h3>
        <p class="mi-sub">${list.length ? `${list.length} библейски ${list.length === 1 ? 'място е' : 'места са'} днес на тази територия${M.tes ? (M.tes === 'OT' ? ' (Стар завет)' : ' (Нов завет)') : ''}:` : 'На тази територия няма отъждествени библейски места.'}</p>
        <div class="mi-list">${list.slice(0, 200).map(p => `<button class="mi-row" data-place-pick2="${p.i}"><span>${esc(p.bg)}${p.mbg || p.ms ? ` <small>днес ${esc(p.mbg || p.ms)}</small>` : ''}</span><span class="conf c${p.c}">${CONF[p.c][0]}</span><b>${p.r.length}</b></button>`).join('')}</div>`;
      return;
    }
    if (sel?.k === 'person') {
      const x = PE[sel.id];
      const stops = x.stops.map(s => [P.places[s[0]], s[1]]);
      box.innerHTML = `<button class="btn link mi-back" data-map-back>← Всички</button>
        <h3 class="mi-h">${esc(x.bg)}${x.where ? ` <small>${esc(x.where)}</small>` : ''}</h3>
        <p class="mi-sub"><b>${x.n}</b> различни ${x.n === 1 ? 'място' : 'места'} според стиховете (Стар завет ${x.ot}, Нов завет ${x.nt}). Линията следва реда им.</p>
        ${(x.j || []).length ? `<h4>Пътувания</h4><div class="mi-who">${x.j.map(id => J.journeys.find(j => j.id === id)).map(j => `<button class="pchip" data-map-route="${j.id}"><i class="rt-sw" style="--rc:${colors.get(j.id)}"></i>${esc(j.bg)}</button>`).join('')}</div>` : ''}
        ${stopList(stops, P)}`;
      return;
    }
    // one journey
    if (M.solo) {
      const j = J.journeys.find(x => x.id === M.solo);
      box.innerHTML = `<button class="btn link mi-back" data-map-back>← Всички пътувания</button>
        <h3 class="mi-h"><i class="rt-sw" style="--rc:${colors.get(j.id)}"></i>${esc(j.bg)}</h3>
        <p class="mi-sub">${esc(j.sub)} · от <b>${esc(P.places[j.stops[0][0]].bg)}</b> до <b>${esc(P.places[j.stops.at(-1)[0]].bg)}</b></p>
        <button class="btn sm" data-map-replay>▶ Покажи пътя отново</button>
        ${j.note ? `<p class="pf-note">${esc(j.note)}</p>` : ''}
        ${stopList(j.stops.map(s => [P.places[s[0]], s[1], s[2]]), P)}`;
      return;
    }
    if (M.tab === 'routes') {
      const list = J.journeys.filter(j => !M.tes || (j.g === 'jesus' || j.g === 'apostles' ? 'NT' : 'OT') === M.tes);
      const on = list.filter(j => !M.off.has(j.id)).length;
      box.innerHTML = mapTabs(M) + `<p class="mi-sub">Натиснете име, за да остане само този път, или изберете с отметките кои да се виждат.</p>
        <div class="rt-tools"><button class="btn sm" data-map-allrt="${on === list.length ? '' : '1'}">${on === list.length ? 'Скрий всички' : 'Покажи всички'}</button><button class="btn sm" data-map-replay>▶ Отново</button></div>` +
        Object.entries(J.groups).map(([g, t]) => { const js = list.filter(j => j.g === g); if (!js.length) return '';
          const all = js.every(j => !M.off.has(j.id));
          return `<div class="rt-grp"><label class="chk rt-gh"><input type="checkbox" data-map-grp="${g}"${all ? ' checked' : ''}> <b>${esc(t)}</b></label><button class="link" data-map-only="${g}">само тези</button></div>` +
            js.map(j => `<div class="rt-row"><input type="checkbox" data-map-rt="${j.id}"${M.off.has(j.id) ? '' : ' checked'} aria-label="Покажи: ${esc(j.bg)}"><button class="mi-row" data-map-route="${j.id}"><i class="rt-sw" style="--rc:${colors.get(j.id)}"></i><span>${esc(j.bg)} <small>${esc(j.sub)}</small></span><b>${j.stops.length}</b></button></div>`).join(''); }).join('');
      return;
    }
    // the travellers ranking
    const key = M.sort === 'ot' ? 'ot' : M.sort === 'nt' ? 'nt' : null;
    const rank = PE.map(x => ({ x, n: key ? x[key] : x.n })).filter(r => r.n > 0).sort((a, b) => b.n - a.n || a.x.bg.localeCompare(b.x.bg, 'bg')).slice(0, 40);
    box.innerHTML = mapTabs(M) + `<h3 class="mi-h">Кой е пътувал най-много</h3>
      <p class="mi-sub">Брой различни места, на които човекът е бил според стиховете (събития и „бил тук“). Натиснете име, за да видите пътя му.</p>
      <div class="seg mi-sort" role="radiogroup" aria-label="Подреди по">${[['n', 'Цялата Библия'], ['ot', 'Стар завет'], ['nt', 'Нов завет']].map(([k, t]) => `<label><input type="radio" name="msort" data-map-sort="${k}"${(M.sort || 'n') === k ? ' checked' : ''}> ${t}</label>`).join('')}</div>
      <ol class="mi-rank">${rank.map(({ x, n }) => `<li><button class="mi-row" data-map-person="${x.i}"><span>${esc(x.bg)}${x.where ? ` <small>${esc(x.where)}</small>` : ''}</span><b>${n}</b></button></li>`).join('')}</ol>`;
  }

  // ---------- Предмети: measures and money today, coins and weights, drawings ----------
  async function openRealia(opts = {}) {
    state.mode = 'realia';
    show();
    setTabs();
    const R = state.realia || (state.realia = { view: 'units' });
    if (opts.view) R.view = opts.view;
    R.focus = opts.id || null;
    body.innerHTML = '<div class="loading">Зареждане…</div>';
    const D = await api.realia.load();
    const views = [['units', 'Мерки и пари'], ['coins', 'Монети, тежести и находки'], ['objects', 'Чертежи']];
    let html = `<section class="rl"><div class="seg rl-seg" role="radiogroup" aria-label="Изглед">${views.map(([k, t]) => `<label><input type="radio" name="rlv" data-rl-view="${k}"${R.view === k ? ' checked' : ''}> ${t}</label>`).join('')}</div>`;
    if (R.view === 'units') html += await unitsView(D);
    else if (R.view === 'coins') html += coinsView(D);
    else html += objectsView(D);
    body.innerHTML = html + '</section>';
    if (R.focus) {
      const el = body.querySelector(`[data-rl-anchor="${CSS.escape(R.focus)}"]`);
      if (el) { el.classList.add('rl-focus'); el.scrollIntoView({ block: 'start' }); }
    }
    const conv = body.querySelector('#rlConv');
    if (conv) {
      const run = () => {
        const u = D.units.find(x => x.id === conv.querySelector('select').value);
        const n = parseFloat(String(conv.querySelector('input').value).replace(',', '.')) || 0;
        const out = conv.querySelector('output');
        let s = '';
        if (u.m) s = fmtLen(u.m * n);
        else if (u.l) s = fmtVol(u.l * n);
        else if (u.kg && u.cat === 'weight') s = fmtKg(u.kg * n) + (u.silverDen ? ` · като сребро ≈ ${fmtNum(u.silverDen * n, 1)} надници ≈ ${fmtEur(u.silverDen * n * D.wage.dayMin)} – ${fmtEur(u.silverDen * n * D.wage.dayAvg)}` : '');
        else if (u.den != null) s = `${fmtNum(u.den * n, u.den * n < 10 ? 2 : 0)} надници ≈ ${fmtEur(u.den * n * D.wage.dayMin)} – ${fmtEur(u.den * n * D.wage.dayAvg)}`;
        else s = 'стойността не е известна';
        out.textContent = s;
      };
      conv.addEventListener('input', run);
      run();
    }
  }

  async function unitsView(D) {
    const lexes = await Promise.all(D.units.map(u => getLex(u.keys[0]).catch(() => null)));
    const convertible = D.units.filter(u => u.m || u.l || u.kg || u.den != null);
    let h = `<p class="ana-note">Мерките и парите от Библията в днешни мерки. Стойностите са приблизителни – древните мерки не са били еднакви навсякъде; където изследователите се разминават, е дадена границата. Парите са сравнени чрез дневната надница: 1 динарий = надницата на работник (Мт. 20:2); днес в България ≈ ${fmtEur(D.wage.dayMin)} (минимална) – ${fmtEur(D.wage.dayAvg)} (средна заплата) на ден.</p>`;
    h += `<form class="rl-conv" id="rlConv" onsubmit="return false"><label>Преобразувай <input type="number" min="0" step="any" value="1" inputmode="decimal" aria-label="Брой"></label>` +
      `<select aria-label="Мярка">${Object.entries(D.cats).map(([c, t]) => `<optgroup label="${esc(t)}">${convertible.filter(u => u.cat === c).map(u => `<option value="${u.id}"${u.id === 'cubit' ? ' selected' : ''}>${esc(u.bg)}</option>`).join('')}</optgroup>`).join('')}</select>` +
      `<span>=</span><output aria-live="polite"></output></form>`;
    for (const [cat, title] of Object.entries(D.cats)) {
      const rows = D.units.map((u, i) => [u, lexes[i]]).filter(([u]) => u.cat === cat);
      h += `<h3 class="rl-h">${esc(title)}</h3><div class="rl-table" role="table">`;
      for (const [u, lx] of rows) {
        const he = u.keys[0][0] === 'H';
        const today = api.realia.oneLine(u).replace(/^1 [^≈]*≈ /, '');
        const money = u.den != null ? `${fmtNum(u.den, u.den < 1 ? 3 : 0)} ${u.den === 1 ? 'надница' : 'надници'} ≈ ${fmtEur(u.den * D.wage.dayMin)} – ${fmtEur(u.den * D.wage.dayAvg)}`
          : u.silverDen ? `като сребро ≈ ${fmtNum(u.silverDen, 1)} надници` : '';
        const places = u.r
          ? `<span class="rl-refs">${u.r.slice(0, 8).map(r => `<button class="bchip" data-go="${refGo(r)}">${esc(refShort(r))}</button>`).join('')}</span>`
          : `<button class="bchip" data-strong="${esc(u.keys[0])}">${u.n} ${u.n === 1 ? 'място' : 'места'} →</button>`;
        h += `<div class="rl-row" role="row" data-rl-anchor="${u.id}">` +
          `<div class="rl-name" role="cell"><b>${esc(u.bg)}</b>${lx ? `<span class="${he ? 'he' : 'gr'}" lang="${he ? 'he' : 'grc'}">${esc(lx.l || '')}</span><i>${esc(lx.x || '')}</i>` : ''}</div>` +
          `<div class="rl-val" role="cell">${today ? `<b>${today}</b>` : ''}${money ? `<div class="rl-money">${money}</div>` : ''}</div>` +
          `<div class="rl-note" role="cell">${linkNote(u.note, esc)}${u.img ? ` <button class="link" data-rl-view-coins="${esc(u.img)}">снимка</button>` : ''}</div>` +
          `<div class="rl-places" role="cell">${places}</div></div>`;
      }
      h += `</div>`;
    }
    h += `<p class="ana-note">Източник на стойностите: общоприетите в библеистиката приблизителни мерки (напр. Anchor Bible Dictionary, „Weights and Measures“). Надници: ${esc(D.wage.src)}.</p>`;
    return h;
  }

  function coinsView(D) {
    const sections = [[undefined, 'Монети, тежести и мерки'], ...Object.entries(D.groups)];
    // the verses under a picture: a chosen few, the rest behind „още“
    const chip = r => `<button class="bchip" data-go="${refGo(r)}">${esc(refShort(r))}</button>`;
    const refs = im => { const first = (im.k || im.r).slice(0, 14), rest = im.r.filter(r => !first.includes(r)); return `<h4 class="rl-where">Къде е в Библията <small>(${im.r.length} ${im.r.length === 1 ? 'стих' : 'стиха'})</small></h4><div class="mi-refs">${first.map(chip).join('')}</div>${rest.length ? `<details class="rl-more"><summary>още ${rest.length}</summary><div class="mi-refs">${rest.map(chip).join('')}</div></details>` : ''}`; };
    let h = `<p class="ana-note">Снимки на истински монети, тежести и находки от библейското време (музеи и свободни снимки – Wikimedia Commons). Под всяка: какво е, къде в Библията се споменава (натиснете стиха, за да го отворите) и кой я е снимал.</p><nav class="tchips">${sections.map(([g, t]) => `<button class="tchip" data-rl-jump="${g || 'coins'}">${esc(t)}</button>`).join('')}</nav>`;
    for (const [g, t] of sections) {
    h += `<h3 class="rl-h" id="rlg-${g || 'coins'}">${esc(t)}</h3><div class="rl-gallery">`;
    for (const [id, im] of Object.entries(D.images).filter(([, x]) => x.g === g)) {
      const us = D.units.filter(u => u.img === id || u.img2 === id);
      h += `<article class="rl-card" data-rl-anchor="${esc(id)}">${im.bg ? `<h4 class="rl-t">${esc(im.bg)}</h4>` : ''}${api.realia.imgHtml(D, id, esc)}` +
        (us.length ? `<p class="rl-uses">${us.map(u => `<button class="link" data-rl-unit="${u.id}">${esc(u.bg)}</button>`).join(' · ')}</p>` : '') + refs(im) + `</article>`;
    }
    h += `</div>`;
    }
    return h;
  }

  function objectsView(D) {
    const C = 0.445;
    let h = `<p class="ana-note">Предмети, за които Библията дава указания как да бъдат направени – начертани по мерките от текста (1 лакът ≈ 44,5 см). Това, което текстът не казва, е с пунктир. Под всеки чертеж – къде е описан и къде се споменава.</p><div class="rl-objs">`;
    for (const o of D.objects) {
      const build = o.build.map(([a, b]) => `<button class="bchip" data-go="${refGo(a)}">${esc(refShort(a))}${b !== a ? '–' + (b & 255) : ''}</button>`).join(' ');
      const dims = o.dims.length ? `<table class="rl-dims">${o.dims.map(([n, c]) => `<tr><th>${esc(n)}</th><td>${fmtNum(c, 2)} ${c === 1 ? 'лакът' : 'лакътя'}</td><td>≈ ${fmtLen(c * C)}</td></tr>`).join('')}</table>` : '';
      const ot = o.m.filter(r => tesOf(r) === 'OT').length, nt = o.m.length - ot;
      h += `<article class="rl-obj" data-rl-anchor="${o.id}"><h3>${esc(o.bg)}</h3>` +
        `<div class="rl-draw">${api.drawObject(o, esc)}</div>` +
        `<p class="rl-build"><b>Указания:</b> ${build}</p>${dims}<p class="rl-onote">${linkNote(o.note, esc)}</p>` +
        `<details class="rl-ment"${o.m.length <= 30 ? ' open' : ''}><summary>Споменава се в ${o.m.length} ${o.m.length === 1 ? 'стих' : 'стиха'}${ot && nt ? ` (Стар завет ${ot}, Нов завет ${nt})` : ''}</summary>` +
        `<div class="mi-refs">${o.m.map(r => `<button class="bchip" data-go="${refGo(r)}">${esc(refShort(r))}</button>`).join('')}</div></details></article>`;
    }
    return h + `</div>`;
  }

  // ---------- panel ----------
  function show() {
    closePop();
    panel.hidden = false; backdrop.hidden = false;
    document.body.classList.add('ana-open');
    body.scrollTop = 0;
  }
  function close() {
    panel.hidden = true; backdrop.hidden = true;
    document.body.classList.remove('ana-open');
    state.filter = null;
  }
  function setTabs() {
    $('#anaTabWord').setAttribute('aria-selected', String(state.mode === 'word'));
    $('#anaTabVerse').setAttribute('aria-selected', String(state.mode === 'verse'));
    $('#anaTabConc').setAttribute('aria-selected', String(state.mode === 'conc'));
    $('#anaTabTop').setAttribute('aria-selected', String(state.mode === 'top'));
    $('#anaTabMap').setAttribute('aria-selected', String(state.mode === 'map'));
    $('#anaTabTree').setAttribute('aria-selected', String(state.mode === 'tree'));
    $('#anaTabRealia').setAttribute('aria-selected', String(state.mode === 'realia'));
    // on a phone the tabs scroll sideways: keep the open one in view
    const bar = $('.ana-tabs'), on = $('.ana-tabs .tab[aria-selected="true"]');
    if (bar && on && bar.scrollWidth > bar.clientWidth) bar.scrollLeft += on.getBoundingClientRect().left - bar.getBoundingClientRect().left - (bar.clientWidth - on.offsetWidth) / 2;
    $('#anaTabWord').disabled = !state.word;
  }

  $('#anaClose').onclick = close;
  backdrop.onclick = close;
  $('#anaTabWord').onclick = () => { state.filter = null; openWord(); };
  $('#anaTabConc').onclick = () => openConc();
  $('#anaTabTop').onclick = () => openTop();
  $('#anaTabMap').onclick = () => openMap();
  $('#anaTabRealia').onclick = () => openRealia();
  const tree = createTree({ $, esc, body, G, refShort: r => refShort(r), refGo: r => refGo(r) });
  const openTree = opts => { state.mode = 'tree'; show(); setTabs(); return tree.open(opts, () => state.mode === 'tree'); };
  $('#anaTabTree').onclick = () => openTree();
  $('#anaTabVerse').onclick = () => {
    state.filter = null;
    if (!state.verse) { const s = state.word?.src || api.here(); state.verse = { b: s.b, c: s.c, v: s.v }; }
    openVerse();
  };
  body.addEventListener('click', e => {
    const w = e.target.closest('.cc .w');
    if (w) { const entry = w.closest('.cc'); openBg(+entry.dataset.v, +w.dataset.t, w, entry._scope); return; }
    const ow = e.target.closest('.cc [data-w]');
    if (ow) { const entry = ow.closest('.cc'); openOrig(+entry.dataset.v, +ow.dataset.w, null, { anchor: ow, scope: entry._scope }); return; }
    const goEl = e.target.closest('[data-go]');
    if (tree.click(e)) return;
    if (goEl) { const r = JSON.parse(goEl.dataset.go); close(); go(r.b, r.c, r.v); return; }
    const fr = e.target.closest('[data-fig-replay]');
    if (fr) { const s = fr.parentNode.querySelector('svg'); s.replaceWith(s.cloneNode(true)); return; }
    const rv = e.target.closest('[data-rl-view]');
    if (rv) { openRealia({ view: rv.dataset.rlView }); return; }
    const rj = e.target.closest('[data-rl-jump]');
    if (rj) { $('#rlg-' + rj.dataset.rlJump)?.scrollIntoView({ block: 'start' }); return; }
    const rc = e.target.closest('[data-rl-view-coins]');
    if (rc) { openRealia({ view: 'coins', id: rc.dataset.rlViewCoins }); return; }
    const ru = e.target.closest('[data-rl-unit]');
    if (ru) { openRealia({ view: 'units', id: ru.dataset.rlUnit }); return; }
    const mp = e.target.closest('[data-map-person]');
    if (mp) { openMap({ person: +mp.dataset.mapPerson }); return; }
    const mpp = e.target.closest('[data-place-pick2]');
    if (mpp) { openMap({ place: +mpp.dataset.placePick2 }); return; }
    if (e.target.closest('[data-map-back]')) { const M = state.map; if (M.sel) M.sel = null; else M.solo = null; M.redraw(true); return; }
    const mr = e.target.closest('[data-map-route]');
    if (mr) { state.map.sel = null; state.map.solo = mr.dataset.mapRoute; state.map.tab = 'routes'; state.map.redraw(true); if (innerWidth < 900) $('#mapSvg').scrollIntoView({ block: 'start' }); return; }
    if (e.target.closest('[data-map-replay]')) { state.map.redraw(); return; }
    const mtab = e.target.closest('[data-map-tab]');
    if (mtab) { Object.assign(state.map, { tab: mtab.dataset.mapTab, sel: null, solo: null }); state.map.redraw(true); return; }
    const mrt = e.target.closest('[data-map-rt], [data-map-grp], [data-map-only], [data-map-allrt]');
    if (mrt) {
      const M = state.map, d = mrt.dataset;
      G.journeys().then(({ journeys }) => {
        const set = (list, on) => list.forEach(j => (on ? M.off.delete(j.id) : M.off.add(j.id)));
        if (d.mapRt) set([{ id: d.mapRt }], mrt.checked);
        else if (d.mapGrp) set(journeys.filter(j => j.g === d.mapGrp), mrt.checked);
        else if (d.mapOnly) { set(journeys, false); set(journeys.filter(j => j.g === d.mapOnly), true); }
        else set(journeys, d.mapAllrt === '1');
        M.redraw(!!d.mapOnly);
      });
      return;
    }
    const mt = e.target.closest('[data-map-tes]');
    if (mt) { state.map.tes = mt.dataset.mapTes; openMap(); return; }
    const ms = e.target.closest('[data-map-sort]');
    if (ms) { state.map.sort = ms.dataset.mapSort; openMap(); return; }
    const ti = e.target.closest('[data-top-item]');
    if (ti) {
      state.top.item = +ti.dataset.topItem;
      const f = state.top.tes === 'OT' ? 'ot' : state.top.tes === 'NT' ? 'nt' : 'n';
      getJSON('data/top.json').then(d => topItem(d.items.find(i => i.id === state.top.item), f)).then(() => $('#topItem')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
      return;
    }
    const tc = e.target.closest('[data-top-cat]');
    if (tc) { openTop({ cat: tc.dataset.topCat, item: null }); return; }
    const tt = e.target.closest('[data-top-tes]');
    if (tt) { openTop({ tes: tt.dataset.topTes, item: null }); return; }
    const cf = e.target.closest('[data-cform]');
    if (cf) { const C = state.conc, f = cf.dataset.cform; C.off.has(f) ? C.off.delete(f) : C.off.add(f); concRun(); return; }
    const ct = e.target.closest('[data-ctopic]');
    if (ct) { openConc(null, { topic: +ct.dataset.ctopic }); return; }
    const cq = e.target.closest('[data-cq]');
    if (cq) { openConc(cq.dataset.cq, { exact: cq.dataset.exact === '1' }); return; }
    const tes = e.target.closest('[data-tes]');
    if (tes) { state.conc.tes = tes.dataset.tes; state.filter = null; concRun(); return; }
    const pc = e.target.closest('[data-par]');
    if (pc) { state.word.par = +pc.dataset.par; openWord(); return; }
    const st = e.target.closest('[data-strong]');
    if (st) { openWord(st.dataset.strong, null); return; }
    const chip = e.target.closest('[data-filter]');
    if (chip) {
      body.querySelectorAll('.bchip').forEach(x => x.classList.toggle('on', x === chip));
      state.filter = chip.dataset.filter === '' ? null : { bi: +chip.dataset.filter };
      renderFiltered();
      return;
    }
    const arc = e.target.closest('.arc, .dot, .strip');
    if (arc) {
      const bi = +arc.dataset.bi, c = arc.dataset.c ? +arc.dataset.c : null;
      state.filter = { bi, c };
      body.querySelectorAll('.bchip').forEach(x => x.classList.toggle('on', x.dataset.filter === String(bi)));
      renderFiltered().then(() => body.querySelector(arc.classList.contains('par') ? '#ccPar' : '.cc-list')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    }
  });
  body.addEventListener('keydown', e => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-w], .cc-orig')) { e.preventDefault(); e.target.click(); }
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('svg [data-top-item], svg [data-go]')) {
      e.preventDefault();
      e.target.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    }
  });

  return { openWord, openVerse, openConc, openTop, openMap, openRealia, openTree, close, isOpen: () => !panel.hidden, state };
}
