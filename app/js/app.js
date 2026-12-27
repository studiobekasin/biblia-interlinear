// Библия Верен · Интерлинеар — main application script.
import { tokenize, verseText } from './tokenize.js';
import { linkifyRefs, parseJump, matchBooks, bookFromAbbr } from './refs.js';
import { createAnalysis } from './analysis.js';
import { createTrail } from './trail.js';
import { createGeo, placeFacts, CONF } from './geo.js';
import { createRealia } from './realia.js';
import { createHistory } from './history.js';
import { drawObject } from './drawings.js';
import { shareWord } from './share.js';
import { personHtml, aloneHtml } from './people.js';
import { applyTheme, bindTheme, CUSTOM } from './theme.js';
import { createWords } from './words.js';
import { createSearch } from './search.js';
import { gematria, hebrewLetters, lettersHtml, rootOf, isRoot, firstForm } from './gematria.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// ---------------------------------------------------------------- settings
const DEFAULTS = { layout: 'one', theme: 'auto', fs: 19, il: false, ilTr: true, ilBg: true, ilEn: true, ilSt: false, notes: true, xrefs: false, par: true, added: false, motion: true, custom: { ...CUSTOM } };
const settings = { ...DEFAULTS, ...JSON.parse(localStorage.getItem('veren-il:settings') || '{}') };
const saveSettings = () => localStorage.setItem('veren-il:settings', JSON.stringify(settings));
function applySettings() {
  applyTheme(settings);
  document.documentElement.style.setProperty('--fs', settings.fs + 'px');
  const cl = document.body.classList;
  cl.toggle('il-on', settings.il);
  cl.toggle('il-tr', settings.ilTr); cl.toggle('il-bg', settings.ilBg);
  cl.toggle('il-en', settings.ilEn); cl.toggle('il-st', settings.ilSt);
  document.documentElement.dataset.motion = settings.motion ? 'on' : 'off';
  cl.toggle('show-notes', settings.notes); cl.toggle('show-xrefs', settings.xrefs); cl.toggle('show-par', settings.par); cl.toggle('mark-added', settings.added);
  $('#btnIL').setAttribute('aria-pressed', String(settings.il));
  // the pictogram shows the layout that is on now
  const two = settings.layout === 'two', cols = $('#btnCols');
  cols.setAttribute('aria-pressed', String(two));
  cols.title = two ? 'Сега: две колони, като в печатна Библия. Натиснете за една.' : 'Сега: една колона. Натиснете за две, като в печатна Библия.';
  for (const r of $$('input[name="layout"]')) r.checked = r.value === settings.layout;
  // browser/phone status bar follows the chosen theme
  const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
  for (const m of $$('meta[name="theme-color"]')) {
    if (!m.dataset.orig) m.dataset.orig = m.content;
    m.content = settings.theme === 'auto' ? m.dataset.orig : bg;
  }
}

// ---------------------------------------------------------------- data
const cache = new Map();
function getJSON(url) {
  if (!cache.has(url)) {
    cache.set(url, fetch(url).then(r => {
      if (!r.ok) throw new Error(r.status + ' ' + url);
      return r.json();
    }).catch(e => { cache.delete(url); throw e; }));
  }
  return cache.get(url);
}
const getIndex = () => getJSON('data/veren/index.json');
const getText = (b, c) => getJSON(`data/veren/${b}/${c}.json`);
const getIL = (b, c) => getJSON(`data/il/${b}/${c}.json`);
const getMorph = () => getJSON('data/morph.json');
const getPhrases = () => getJSON('data/il/phrases.json');
const lexKey = k => k.replace(/[{}]/g, '');
function lexBucket(k) { const n = parseInt(k.slice(1), 10); return `data/lex/${k[0]}${Math.floor(n / 100)}.json`; }
async function getLex(k) {
  k = lexKey(k);
  if (!/^[HG]\d/.test(k)) return null;
  const b = await getJSON(lexBucket(k)).catch(() => ({}));
  if (b[k]) return b[k];
  // plain Strong's number (H7218) → its most frequent sense (H7218G); a sense that is missing → the plain number
  const base = k.replace(/[A-Za-z]$/, '');
  let best = b[base] || null;
  for (const [x, e] of Object.entries(b)) if (x.replace(/[A-Za-z]$/, '') === base && (!best || (e.n || 0) > (best.n || 0))) best = e;
  return best;
}

// ---------------------------------------------------------------- state
let books = [], bookBy = {};
const cur = { b: null, c: 0, text: null, il: null, verses: new Map() /* n → {toks, el} */ };
let selection = null; // { v, ti } or { v, wi }
let lastWord = null;
let shareData = null;   // what „Сподели като картинка“ draws for the open word  // last analysed original word { key, b, c, v, wi }

// ---------------------------------------------------------------- helpers for original words
const stripCant = s => s.replace(/[\u0591-\u05AF\u05BD]/g, ''); // cantillation & meteg
const cleanTr = s => (s || '').replace(/\//g, '');
const cleanEn = s => (s || '').replace(/\s*\/\s*/g, ' ').replace(/\s+/g, ' ').trim();
const bareStrong = s => s.replace(/[{}]/g, '').replace(/^([HG])0*(\d+)([A-Za-z]?)$/, '$1$2$3');
const numStrong = s => s.replace(/[{}]/g, '').replace(/^([HG])0*(\d+).*$/, '$1$2');

/** Normalise an interlinear word array into an object. */
function wordObj(arr, lang) {
  const [w, tr, en, st, mo, flag] = arr;
  if (lang === 'gr') {
    const gw = w.replace(/¶/g, '');
    return { lang: 'gr', segs: [{ w: gw, tr, en, st, mo }], main: 0, w: gw, tr, en, st: [st], flag: flag || '' };
  }
  const ws = w.split('/'), trs = (tr || '').split('/'), ens = (en || '').split('/'), sts = (st || '').split('/'), mos = (mo || '').split('/');
  const langCode = (mos[0] || 'H')[0];
  const segs = ws.map((x, i) => ({
    w: x, tr: trs[i] || '', en: (ens[i] || '').trim(), st: sts[i] || '',
    mo: i === 0 ? mos[0] || '' : langCode + (mos[i] || ''),
  }));
  let main = sts.findIndex(s => s.startsWith('{'));
  if (main < 0) main = segs.length - 1;
  return { lang: 'he', aram: langCode === 'A', segs, main, w: ws.join(''), tr, en, st: sts, flag: flag || '' };
}

// ---------------------------------------------------------------- render chapter
function renderTextWithWords(segs, vn) {
  let text = '';
  const refs = [];
  for (const s of segs) {
    if (typeof s === 'string') text += s; else refs.push({ pos: text.length, n: s });
  }
  const toks = tokenize(text);
  let html = '', pos = 0, ri = 0;
  const refHtml = r => `<sup class="xr" data-x="${r.n}" role="button" tabindex="0" aria-label="Препратка ${r.n}">${r.n}</sup>`;
  const emit = (a, b) => {
    while (ri < refs.length && refs[ri].pos < a) html += refHtml(refs[ri++]);
    while (ri < refs.length && refs[ri].pos <= b) {
      html += esc(text.slice(a, refs[ri].pos)).replace(/\n/g, '<br>') + refHtml(refs[ri]);
      a = refs[ri].pos; ri++;
    }
    html += esc(text.slice(a, b)).replace(/\n/g, '<br>');
  };
  toks.forEach((t, i) => {
    emit(pos, t.s);
    html += `<span class="w" data-t="${i}">${esc(t.w)}</span>`;
    pos = t.e;
  });
  emit(pos, text.length);
  while (ri < refs.length) html += refHtml(refs[ri++]);
  return { html, toks };
}

function renderNotes(v) {
  if (!v.notes) return '';
  const out = [];
  for (const n of v.notes) {
    const t = n.map(String).join('');
    const isXref = /^\s*\(\d+\)/.test(t);
    if (isXref) {
      const pieces = linkifyRefs(t, { b: cur.b, c: cur.c });
      const html = pieces.map(p => typeof p === 'string' ? esc(p)
        : `<a class="ref-link" data-ref="${esc(JSON.stringify(p.ref))}">${esc(p.text)}</a>`).join('');
      out.push(`<p class="n-xref xrl">${html}</p>`);
    } else {
      out.push(`<p class="n-star">${esc(t)}</p>`);
    }
  }
  return `<div class="notes">${out.join('')}</div>`;
}

function renderIL(vn) {
  const iv = cur.il?.v?.[vn];
  if (!iv || !iv.w.length) return '';
  const lang = cur.il.l;
  const info = cur.verses.get(vn);
  const bgFor = new Map();
  (iv.a || []).forEach((x, j) => {
    if (x < 0) return;
    const wi = x >> 3;
    if (!bgFor.has(wi)) bgFor.set(wi, []);
    bgFor.get(wi).push(j);
  });
  // Bulgarian words of one original word; gaps between them shown as "…"
  const bgText = js => js.map((j, k) => (k && j !== js[k - 1] + 1 ? '… ' : '') + (info?.toks[j]?.w || '')).join(' ').replace(/ … /g, ' … ');
  const inPh = new Set((iv.ph || []).flatMap(p => p.slice(1)));
  const cards = iv.w.map((arr, wi) => {
    const o = wordObj(arr, lang);
    const shown = lang === 'he' ? stripCant(o.w) : o.w;
    const strongs = o.st.filter(s => s && !/^H90\d\d$/.test(s.replace(/[{}]/g, ''))).map(bareStrong).join(' ');
    return `<span class="ilw${o.flag ? ' var' : ''}${inPh.has(wi) ? ' in-ph' : ''}" data-w="${wi}" role="button" tabindex="0">` +
      `<span class="o">${esc(shown)}</span>` +
      `<span class="tr">${esc(cleanTr(o.tr))}</span>` +
      `<span class="bg">${esc(bgText(bgFor.get(wi) || []))}</span>` +
      `<span class="en">${esc(cleanEn(o.en))}</span>` +
      `<span class="st">${esc(strongs)}</span></span>`;
  }).join('');
  return `<div class="il" dir="${lang === 'he' ? 'rtl' : 'ltr'}" lang="${lang === 'he' ? 'he' : 'grc'}">${cards}</div>`;
}

// ---------------------------------------------------------------- two columns, like a printed Bible
// The whole chapter is one flow: the left column goes from the first verse down to the end of the page, the right
// one goes on from there. Verses are only moved, never changed. Narrow screens keep the single column.
const wide = matchMedia('(min-width: 760px)');
const twoCols = () => settings.layout === 'two' && wide.matches;
function paginate() {
  const reader = $('#reader');
  if (!cur.text || !$('.verse', reader)) return;
  $('.col-next', reader)?.remove();
  for (const p of [...$$('.bcol', reader), ...$$('.bpage', reader)]) p.replaceWith(...p.childNodes);
  document.body.classList.toggle('two-cols', twoCols());
  if (!twoCols()) return;
  const items = [...reader.children].filter(x => !x.matches('.book-head, .chap-head'));
  const page = document.createElement('section');
  page.className = 'bpage';
  page.innerHTML = '<div class="bcol"></div><div class="bcol"></div>';
  const [left, right] = page.children;
  left.append(...items);
  reader.appendChild(page);
  // measured in the left column: the verse to begin the right one with, so that both are about equally long.
  // A verse is never cut in two, and a heading stays with its verse
  const top = left.getBoundingClientRect().top, end = left.getBoundingClientRect().bottom;
  let at = items.length, best = Infinity;
  items.forEach((x, i) => {
    if (!i || items[i - 1].matches('.par')) return;
    const y = x.getBoundingClientRect().top, longer = Math.max(y - top, end - y);
    if (longer < best) { best = longer; at = i; }
  });
  right.append(...items.slice(at));
  // a chapter taller than the window: under the left column, the way back up to where the right one begins
  const next = $('.verse', right);
  if (!next || page.offsetHeight <= innerHeight - $('#bar').offsetHeight - $('#dock').offsetHeight) return;
  const b = document.createElement('button');
  b.className = 'col-next';
  b.type = 'button';
  b.textContent = `Продължава горе вдясно – ст. ${next.dataset.v} ↑`;
  b.onclick = () => window.scrollTo({ top: page.getBoundingClientRect().top + scrollY - $('#bar').offsetHeight - 8, behavior: settings.motion ? 'smooth' : 'auto' });
  left.appendChild(b);
}
// lay the page out again and keep the verse being read where it is
function relayout() {
  const bar = $('#bar').offsetHeight;
  const at = $$('#reader .verse').find(el => el.getBoundingClientRect().bottom > bar + 8);
  const y = at?.getBoundingClientRect().top;
  paginate();
  if (at && scrollY > 0) window.scrollBy(0, at.getBoundingClientRect().top - y);
  position();
}
function setLayout(v) { settings.layout = v; saveSettings(); applySettings(); relayout(); }

function renderChapter(targetVerse) {
  const { text } = cur;
  const book = bookBy[cur.b];
  cur.verses.clear();
  const parts = [];
  if (cur.c === 1) {
    parts.push(`<header class="book-head"><h1>${esc(book.title || book.name)}</h1>${book.subtitle ? `<p>${esc(book.subtitle)}</p>` : ''}</header>`);
  }
  if (book.chapters > 1) parts.push(`<div class="chap-head"><span>${esc(book.code === 'Psa' ? 'Псалом' : 'Глава')}</span><b>${cur.c}</b></div>`);
  for (const v of text.v) {
    for (const p of v.pre || []) {
      const heading = !/\d/.test(p);
      parts.push(`<p class="par${heading ? ' heading' : ''}">${esc(p)}</p>`);
    }
    const { html, toks } = renderTextWithWords(v.s, v.n);
    cur.verses.set(v.n, { toks });
    const num = v.n === 0 ? '' : `<sup class="vn" role="button" tabindex="0" aria-label="Анализ на стих ${v.n}" title="Анализ на стиха">${v.n}</sup>`;
    parts.push(`<div class="verse${v.n === 0 ? ' title' : ''}" id="v${v.n}" data-v="${v.n}">` +
      `<p class="vt" style="margin:0">${num}${html}</p>${renderNotes(v)}${settings.il ? renderIL(v.n) : ''}</div>`);
  }
  const reader = $('#reader');
  reader.innerHTML = parts.join('');
  markUnaligned();
  paginate();
  if (targetVerse != null) {
    const el = document.getElementById('v' + targetVerse);
    if (el) { el.classList.add('target'); el.scrollIntoView({ block: 'start' }); }
  } else window.scrollTo(0, 0);
}

function markUnaligned() {
  if (!cur.il) return;
  for (const [vn] of cur.verses) {
    const a = cur.il.v[vn]?.a;
    if (!a) continue;
    const el = document.getElementById('v' + vn);
    if (!el) continue;
    for (const w of $$('.vt .w', el)) if ((a[+w.dataset.t] ?? -1) < 0) w.classList.add('noorig');
  }
}

function rerenderIL() {
  for (const [vn] of cur.verses) {
    const el = document.getElementById('v' + vn);
    if (!el) continue;
    $('.il', el)?.remove();
    if (settings.il) el.insertAdjacentHTML('beforeend', renderIL(vn));
  }
  relayout();
}

// ---------------------------------------------------------------- navigation
let asked = 0;
/** link: the reader followed a reference and may want to come straight back */
async function go(b, c, v = null, push = true, link = false) {
  const book = bookBy[b];
  if (!book) return;
  c = Math.max(1, Math.min(book.chapters, c || 1));
  closePop();
  const hash = `#/${b}/${c}${v != null ? '/' + v : ''}`, out = analysis.isOpen(), run = ++asked;
  const moves = push && (out || link || location.hash !== hash);
  if (moves) trail.leave();
  if (out) analysis.hide();
  if (moves) trail.enter(hash, out || link);
  const reader = $('#reader');
  if (cur.b !== b || cur.c !== c || !cur.text) {
    reader.innerHTML = '<div class="loading">Зареждане…</div>';
    try {
      const [text, il] = await Promise.all([getText(b, c), getIL(b, c).catch(() => null)]);
      if (run !== asked) return;                             // another chapter was asked for in the meantime
      Object.assign(cur, { b, c, text, il });
    } catch (e) {
      if (run !== asked) return;
      cur.text = null;
      reader.innerHTML = `<div class="error">Неуспешно зареждане (${esc(e.message)}).<br>Проверете връзката и опитайте пак.</div>`;
      return;
    }
    renderChapter(v);
  } else if (v != null) {
    $$('.verse.target').forEach(x => x.classList.remove('target'));
    const el = document.getElementById('v' + v);
    if (el) { el.classList.add('target'); el.scrollIntoView({ block: 'start', behavior: 'smooth' }); }
  }
  $('#locBook').textContent = book.name;
  $('#locChap').textContent = book.chapters > 1 ? c : '';
  document.title = `${book.name} ${c} · Интерактивна интерлинейна Библия`;
  localStorage.setItem('veren-il:loc', JSON.stringify({ b, c }));
  const [pb, pc] = neighbour(-1), [nb, nc] = neighbour(1);
  $('#btnPrev').disabled = !pb;
  $('#btnNext').disabled = !nb;
  // warm the cache for the next chapter
  if (nb) (window.requestIdleCallback || setTimeout)(() => { getText(nb, nc).catch(() => {}); getIL(nb, nc).catch(() => {}); });
}

function neighbour(dir) {
  const i = books.findIndex(x => x.code === cur.b);
  const book = books[i];
  if (!book) return [null, 0];
  if (dir < 0) {
    if (cur.c > 1) return [cur.b, cur.c - 1];
    const p = books[i - 1];
    return p ? [p.code, p.chapters] : [null, 0];
  }
  if (cur.c < book.chapters) return [cur.b, cur.c + 1];
  const n = books[i + 1];
  return n ? [n.code, 1] : [null, 0];
}
const step = dir => { const [b, c] = neighbour(dir); if (b) go(b, c); };

// ---------------------------------------------------------------- „Назад“ (trail.js)
/** the place in the reader: the verse at the top of the screen and how high it stands */
function readerPlace() {
  const bar = $('#bar').offsetHeight, el = $$('#reader .verse').find(x => x.getBoundingClientRect().bottom > bar + 8), v = el?.dataset.v;
  return { kind: 'read', title: `${bookBy[cur.b]?.name || ''} ${cur.c}${v > 0 ? ':' + v : ''}`, b: cur.b, c: cur.c, v, dy: el?.getBoundingClientRect().top, y: scrollY, target: $('.verse.target')?.dataset.v };
}
async function readerBack(p) {
  closePop();
  if (cur.b !== p.b || cur.c !== p.c || !cur.text) await go(p.b, p.c, null, false); else { asked++; analysis.hide(); }
  if (cur.b !== p.b || cur.c !== p.c) return;
  $$('.verse.target').forEach(x => x.classList.remove('target'));
  if (p.target != null) document.getElementById('v' + p.target)?.classList.add('target');
  const el = p.v != null && document.getElementById('v' + p.v);
  window.scrollTo({ top: p.y > 0 && el ? scrollY + el.getBoundingClientRect().top - p.dy : p.y, behavior: 'instant' });
}
const trail = createTrail({
  snapshot: () => (analysis.isOpen() ? analysis.snapshot() : readerPlace()),
  restore: p => (p.kind === 'read' ? readerBack(p) : analysis.restore(p)),
  byAddress: () => { const h = fromHash(); if (h) return go(h.b, h.c, h.v, false); if (analysis.isOpen()) analysis.hide(); },
  changed: back => {
    const ana = analysis.isOpen(), text = back?.title || '';
    $('#anaBack').hidden = !back;
    $('#anaBack').title = $('#backGo').title = `Назад: ${text}`;
    $('#backTo').textContent = text;
    $('#backPill').hidden = !back || ana;
  },
});

function fromHash() {
  const m = /^#\/([1-3A-Z][A-Za-z0-9]{2})\/(\d+)(?:\/(\d+))?/.exec(location.hash);
  if (m && bookBy[m[1]]) return { b: m[1], c: +m[2], v: m[3] != null ? +m[3] : null };
  return null;
}

// ---------------------------------------------------------------- popover
// A "scope" is a place where verses are shown with clickable words:
// the reader (current chapter) or one entry of the Анализи concordance.
const readerScope = () => ({ b: cur.b, c: cur.c, il: cur.il, verses: cur.verses, el: vn => document.getElementById('v' + vn), reader: true });
const pop = $('#pop'), popBody = $('#popBody');
let popAnchor = null, popStack = [], popCtx = null;
const isSheet = () => matchMedia('(max-width: 700px)').matches;

function showPop(html, anchor, ctx) {
  popBody.innerHTML = html;
  popBody.scrollTop = 0;
  pop.hidden = false;
  $('#popBackdrop').hidden = !isSheet();
  popAnchor = anchor || popAnchor;
  popCtx = ctx || null;
  $('#popBack').hidden = popStack.length === 0;
  const nav = !!(ctx && ctx.kind === 'bg');
  $('#popPrev').hidden = !nav; $('#popNext').hidden = !nav;
  position();
  keepInView();
}
// on a phone the sheet covers the lower part of the screen: bring the chosen word above it
function keepInView() {
  if (!isSheet() || pop.hidden) return;
  const el = $('.w.sel, .ilw.sel');
  if (!el) return;
  const r = el.getBoundingClientRect(), box = el.closest('.ana-body');
  const top = (box ? box.getBoundingClientRect().top : $('#bar').offsetHeight) + 14, bottom = innerHeight - pop.offsetHeight - 18;
  const by = r.bottom > bottom ? r.bottom - bottom : r.top < top ? r.top - top : 0;
  if (by) (box || window).scrollBy({ top: by, behavior: settings.motion ? 'smooth' : 'auto' });
}
// The word nearest to a tap: a finger is wider than a short word such as „и“, and often lands between two lines.
function wordNear(x, y) {
  const coarse = matchMedia('(pointer: coarse)').matches, reach = coarse ? 28 : 7;
  let best = null, bd = reach;
  for (const [dx, dy] of [[0, 0], [0, -14], [0, 14], [0, -26], [0, 26], [-20, 0], [20, 0]]) {
    const box = document.elementFromPoint(x + dx, y + dy)?.closest('.vt, .cc-text');
    if (!box || box === best?.box) continue;
    for (const w of $$('.w', box)) for (const r of w.getClientRects()) {
      const d = Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom));
      if (d < bd) { bd = d; best = { w, box }; }
    }
  }
  return best?.w || null;
}
function pickWord(w) {
  const cc = w.closest('.cc');
  if (cc) return openBg(+cc.dataset.v, +w.dataset.t, w, cc._scope);
  openBg(+w.closest('.verse').dataset.v, +w.dataset.t, w);
}
function position() {
  if (pop.hidden) return;
  if (isSheet() || !popAnchor || !popAnchor.isConnected) {
    pop.style.left = ''; pop.style.top = '';
    if (!isSheet()) { pop.style.left = `calc(50% - ${pop.offsetWidth / 2}px)`; pop.style.top = '15vh'; }
    return;
  }
  const r = popAnchor.getBoundingClientRect();
  const w = pop.offsetWidth, h = pop.offsetHeight, m = 10;
  let left = r.left + r.width / 2 - w / 2;
  left = Math.max(m, Math.min(window.innerWidth - w - m, left));
  let top = r.bottom + 8;
  if (top + h > window.innerHeight - m) {
    const above = r.top - 8 - h;
    top = above >= m ? above : Math.max(m, window.innerHeight - h - m);
  }
  pop.style.left = left + 'px';
  pop.style.top = top + 'px';
}
function closePop() {
  pop.hidden = true;
  $('#popBackdrop').hidden = true;
  popStack = [];
  popCtx = null;
  clearSel();
}
function pushPop(html, ctx) {
  popStack.push({ html: popBody.innerHTML, ctx: popCtx });
  showPop(html, null, ctx);
}
function popBackFn() {
  const prev = popStack.pop();
  if (prev) showPop(prev.html, null, prev.ctx);
}

function clearSel() {
  $$('.w.sel, .w.rel, .w.phr, .ilw.sel, .ilw.rel, .ilw.phr').forEach(x => x.classList.remove('sel', 'rel', 'phr'));
  selection = null;
}
function highlight(sc, vn, wi, ti) {
  clearSel();
  const el = sc.el(vn);
  if (!el) return;
  const a = sc.il?.v?.[vn]?.a || [];
  if (ti != null) $(`.w[data-t="${ti}"]`, el)?.classList.add('sel');
  if (wi != null) {
    a.forEach((x, j) => { if (x >= 0 && (x >> 3) === wi && j !== ti) $(`.w[data-t="${j}"]`, el)?.classList.add(ti == null ? 'sel' : 'rel'); });
    $(`.ilw[data-w="${wi}"]`, el)?.classList.add(ti == null ? 'sel' : 'rel');
  }
}

// the other words of an expression the selected word belongs to
function markPhrase(sc, vn, wis) {
  const el = sc.el(vn);
  if (!el) return;
  const a = sc.il?.v?.[vn]?.a || [];
  for (const wi of wis) {
    a.forEach((x, j) => { if (x >= 0 && (x >> 3) === wi) $(`.w[data-t="${j}"]`, el)?.classList.add('phr'); });
    $(`.ilw[data-w="${wi}"]`, el)?.classList.add('phr');
  }
}

// --- external reference links
const S4A = { Gen: 'gen', Exo: 'exo', Lev: 'lev', Num: 'num', Deu: 'deu', Jos: 'jos', Jdg: 'jdg', Rut: 'rut', '1Sa': '1sa', '2Sa': '2sa', '1Ki': '1kg', '2Ki': '2kg', '1Ch': '1ch', '2Ch': '2ch', Ezr: 'ezr', Neh: 'neh', Est: 'est', Job: 'job', Psa: 'psa', Pro: 'pro', Ecc: 'qoh', Sng: 'can', Isa: 'isa', Jer: 'jer', Lam: 'lam', Ezk: 'eze', Dan: 'dan', Hos: 'hos', Jol: 'joe', Amo: 'amo', Oba: 'oba', Jon: 'jon', Mic: 'mic', Nam: 'nah', Hab: 'hab', Zep: 'zep', Hag: 'hag', Zec: 'zec', Mal: 'mal', Mat: 'mat', Mrk: 'mar', Luk: 'luk', Jhn: 'joh', Act: 'act', Rom: 'rom', '1Co': '1co', '2Co': '2co', Gal: 'gal', Eph: 'eph', Php: 'phi', Col: 'col', '1Th': '1th', '2Th': '2th', '1Ti': '1ti', '2Ti': '2ti', Tit: 'tit', Phm: 'phm', Heb: 'heb', Jas: 'jam', '1Pe': '1pe', '2Pe': '2pe', '1Jn': '1jo', '2Jn': '2jo', '3Jn': '3jo', Jud: 'jud', Rev: 'rev' };
// the same books at biblehub.com
const HUB_NAME = { Gen: 'genesis', Exo: 'exodus', Lev: 'leviticus', Num: 'numbers', Deu: 'deuteronomy', Jos: 'joshua', Jdg: 'judges', Rut: 'ruth', '1Sa': '1_samuel', '2Sa': '2_samuel', '1Ki': '1_kings', '2Ki': '2_kings', '1Ch': '1_chronicles', '2Ch': '2_chronicles', Ezr: 'ezra', Neh: 'nehemiah', Est: 'esther', Job: 'job', Psa: 'psalms', Pro: 'proverbs', Ecc: 'ecclesiastes', Sng: 'songs', Isa: 'isaiah', Jer: 'jeremiah', Lam: 'lamentations', Ezk: 'ezekiel', Dan: 'daniel', Hos: 'hosea', Jol: 'joel', Amo: 'amos', Oba: 'obadiah', Jon: 'jonah', Mic: 'micah', Nam: 'nahum', Hab: 'habakkuk', Zep: 'zephaniah', Hag: 'haggai', Zec: 'zechariah', Mal: 'malachi', Mat: 'matthew', Mrk: 'mark', Luk: 'luke', Jhn: 'john', Act: 'acts', Rom: 'romans', '1Co': '1_corinthians', '2Co': '2_corinthians', Gal: 'galatians', Eph: 'ephesians', Php: 'philippians', Col: 'colossians', '1Th': '1_thessalonians', '2Th': '2_thessalonians', '1Ti': '1_timothy', '2Ti': '2_timothy', Tit: 'titus', Phm: 'philemon', Heb: 'hebrews', Jas: 'james', '1Pe': '1_peter', '2Pe': '2_peter', '1Jn': '1_john', '2Jn': '2_john', '3Jn': '3_john', Jud: 'jude', Rev: 'revelation' };
const noMarks = s => (s || '').normalize('NFD').replace(/[\u0300-\u036f\u0591-\u05C7]/g, '').normalize('NFC');
function linksHtml(o, seg, lex, sc) {
  const nt = o.lang === 'gr';
  const num = numStrong(seg.st).slice(1);
  const lemma = lex?.l || seg.w;
  const links = [];
  if (S4A[sc.b]) links.push([`https://www.scripture4all.org/OnlineInterlinear/${nt ? 'NTpdf' : 'OTpdf'}/${S4A[sc.b]}${sc.c}.pdf`, 'Scripture4all (глава)']);
  const hub = HUB_NAME[sc.b];
  if (hub) links.push([`https://biblehub.com/interlinear/${hub}/${sc.c}.htm`, 'Bible Hub (глава)']);
  if (num && +num < 9000) links.push([`https://biblehub.com/${nt ? 'greek' : 'hebrew'}/${num}.htm`, `Bible Hub – речник ${nt ? 'G' : 'H'}${num}`]);
  if (nt) {
    links.push([`https://glosbe.com/grc/bg/${encodeURIComponent(lemma)}`, 'Glosbe (гр.→бг.)']);
    links.push([`https://bg.linguee.com/bulgarian-greek/search?source=greek&query=${encodeURIComponent(noMarks(lemma))}`, 'Linguee (гр.–бг.)']);
  } else {
    links.push([`https://glosbe.com/he/bg/${encodeURIComponent(noMarks(lemma))}`, 'Glosbe (евр.→бг.)']);
  }
  return `<div class="pw-links">${links.map(([u, t]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)} ↗</a>`).join('')}</div>`;
}

function morphText(code, morph) {
  if (!code) return '';
  if (morph[code]) return morph[code];
  // combined Greek codes such as "P-1NS + G2532 CONJ": decode the parts we know
  const parts = code.split(/\s*\+\s*/).map(p => p.replace(/^G\d+\s*/, '').trim()).filter(Boolean);
  const dec = parts.map(p => morph[p] || p);
  return dec.join(' + ');
}

function linkStrongs(text) {
  return esc(text).replace(/\b([HG])(\d{1,4})\b/g, (m, l, n) => `<span class="strong-link" data-strong="${l}${n}">${m}</span>`);
}

// a rare word without a Bulgarian definition yet: how Veren renders it, said as such
const NO_BG = lex => lex?.b?.length ? `<b>Във Верен е предадено като:</b> „${lex.b.slice(0, 4).map(x => esc(x[0])).join('“, „')}“. <small>Рядка дума – още няма отделно обяснение на български.</small>`
  : '<small>Рядка дума – още няма обяснение на български. Вижте изходните речници по-долу.</small>';
// „Буквално значение“, shown right under the direct translation (Bulgarian, written from the
// Hebrew/Greek lexicon entry; English stays in the source dictionaries further down)
function meaningHtml(lex, nameMeaning, literal = '') {
  const rows = [];
  if (literal) rows.push(literal);
  if (nameMeaning) rows.push(`<p class="pw-row pw-bgdef"><b>Значение на името:</b> „${esc(nameMeaning)}“</p>`);
  if (lex?.bg) rows.push(`<p class="pw-row pw-bgdef">${lex.bi ? '<b>Основно значение на думата:</b> ' : ''}${esc(lex.bg)}</p>`);
  else if (lex) rows.push(`<p class="pw-row">${NO_BG(lex)}</p>`);
  return rows.length ? `<div class="pw-mean"><h3>Буквално значение</h3>${rows.join('')}</div>` : '';
}

// how the Hebrew/Greek word itself is explained. The word, its transliteration and Strong's number are in
// the popup's head; the dictionary form is repeated only when it is spelled differently from `form`.
const spelling = s => { const h = hebrewLetters(s); return h.length ? h.join('') : (s || '').normalize('NFD').replace(/[^\p{L}]/gu, '').toLowerCase(); };
function lexDetailHtml(lex, key, { morphCode, morph, here, form, info } = {}) {
  if (!lex) return `<p class="pw-row">Няма речникова статия за ${esc(key)}.</p>`;
  const he = key[0] === 'H';
  const parts = [];
  const lemma = firstForm(lex.l);
  if (form && lemma && spelling(form) !== spelling(lemma)) parts.push(`<p class="pw-row pw-lit"><b>Речникова форма:</b> <span class="lemma ${he ? 'he' : 'gr'}" lang="${he ? 'he' : 'grc'}">${esc(lemma)}</span>${lex.x ? ` · <i>${esc(firstForm(lex.x))}</i>` : ''}</p>`);
  if (lex.bd) parts.push(`<p class="pw-row"><b>Произход:</b> ${linkStrongs(lex.bd)}</p>`);
  if (morphCode) parts.push(`<div class="pw-gram"><b>Граматика:</b> ${esc(morphText(morphCode, morph))}</div>`);
  if (info?.use) parts.push(info.use);
  else if (lex.b?.length) {
    parts.push(`<p class="pw-row" style="margin-bottom:2px"><b>Във Верен се превежда като:</b></p>` +
      `<div class="pw-gloss-list">${lex.b.map(([w, n]) => `<span>${esc(w)}<small>${n}</small></span>`).join('')}</div>`);
  }
  if (lex.n && !info?.use) parts.push(`<p class="pw-row">Среща се <b>${lex.n}</b> пъти в ${he ? 'Стария' : 'Новия'} завет.</p>`);
  if (lex.m || lex.k || lex.s || lex.g || lex.d || here) {
    parts.push(`<details class="pw-more"><summary>Кратки речници – Strong, BDB, Abbott-Smith (англ.)</summary>` +
      (here ? `<p class="pw-row"><b>В този стих:</b> ${esc(here)}</p>` : '') +
      (lex.s || lex.g ? `<p class="pw-row"><b>Strong:</b> ${esc(lex.s || lex.g)}${lex.pr ? ` (${esc(lex.pr)})` : ''}</p>` : '') +
      (lex.d ? `<p class="pw-row"><b>Derivation:</b> ${linkStrongs(lex.d)}</p>` : '') +
      (lex.m ? `<div class="pw-meaning">${lex.m}</div>` : '') +
      (lex.k ? `<p class="pw-row"><b>KJV:</b> ${esc(lex.k)}</p>` : '') + `</details>`);
  }
  if (info) parts.push(info.dict);
  return parts.join('');
}

// short Bulgarian label from a Bulgarian meaning: "в, във, на – представка бет" → "в, във"
function shortBg(s) {
  if (!s) return '';
  const t = (/^наставка/.test(s) && s.includes(':') ? s.split(':')[1] : s.split(' – ')[0]).replace(/\s*\([^)]*\)/g, '');
  return t.split(/[,;]/).slice(0, 2).join(',').trim();
}

function directHtml(lex) {
  const b = (lex?.b || []).slice(0, 3).map(x => x[0]);
  if (b.length) return `<div class="pw-direct">${esc(b.join(' · '))}</div>`;
  if (lex?.bg && /^(наставка|представка|определителен|членуване|свързваща|„и“|въпросителна|макеф)|– представка|– свързваща|– определителен/.test(lex.bg)) return `<div class="pw-direct" style="font-size:17px">${esc(shortBg(lex.bg))}</div>`;
  if (lex?.bg || lex?.g) return `<div class="pw-direct" style="font-size:17px">— <small>(не се превежда отделно)</small></div>`;
  return '';
}

// „Числова стойност“: the word as it stands here, its dictionary form and its root
async function gematriaHtml(written, lex, key) {
  const row = (label, w, k) => `<p class="pw-row gm-row"><b>${label}:</b> <bdi class="he" lang="he" dir="rtl">${esc(w)}</bdi>${k ? ` <span class="strong-link" data-strong="${esc(k)}">${esc(bareStrong(k))}</span>` : ''} = <strong>${gematria(w)}</strong></p>`;
  const same = (a, b) => hebrewLetters(a).join('') === hebrewLetters(b).join('');
  const lemma = firstForm(lex?.l), main = written || lemma;
  if (!hebrewLetters(main).length) return '';
  const rk = rootOf(lex), root = rk && rk !== key.replace(/[A-Za-z]$/, '') ? firstForm((await getLex(rk))?.l) : '';
  return `<section class="pw-sec pw-gm"><h3>Числова стойност</h3><div class="gm-big">${gematria(main)}</div>${lettersHtml(main)}` +
    (written && hebrewLetters(lemma).length && !same(written, lemma) ? row(isRoot(lex) ? 'Корен' : 'Речникова форма', lemma) : '') +
    (hebrewLetters(root).length ? row(same(root, lemma) ? 'Произлиза от (същите букви)' : 'Произлиза от', root, rk) : '') +
    `<p class="gm-note">Сбор от буквите (гематрия): в еврейската писменост всяка буква е и число. Гласните знаци не се броят, крайните букви имат обичайната си стойност. Библията сама не тълкува думите по този начин.</p></section>`;
}

async function openOrig(vn, wi, si, opts = {}) {
  const sc = opts.scope || readerScope();
  const iv = sc.il?.v?.[vn];
  if (!iv) return;
  const o = wordObj(iv.w[wi], sc.il.l);
  if (si == null || si >= o.segs.length) si = o.main;
  const seg = o.segs[si];
  highlight(sc, vn, wi, opts.ti);
  selection = { v: vn, wi, ti: opts.ti };
  // expressions this word is part of (words that mean something else together)
  const phHere = (iv.ph || []).filter(p => p.indexOf(wi, 1) > 0);
  markPhrase(sc, vn, phHere.flatMap(p => p.slice(1)).filter(x => x !== wi));
  const [morph, lex, phAll, ...segLex] = await Promise.all([getMorph().catch(() => ({})), getLex(seg.st),
    phHere.length ? getPhrases().catch(() => []) : [], ...o.segs.map(s => getLex(s.st))]);
  const vText = sc.verses.get(vn);
  const bgHere = (iv.a || []).map((x, j) => (x >= 0 && (x >> 3) === wi ? vText?.toks[j]?.w : null)).filter(Boolean);
  const he = o.lang === 'he';
  const langLabel = he ? (o.aram ? 'арамейски' : 'еврейски') : 'гръцки';
  const origHtml = he
    ? o.segs.map((s, i) => `<span class="${i === si && o.segs.length > 1 ? 'seg-on' : ''}">${esc(stripCant(s.w))}</span>`).join('')
    : esc(o.w);
  const lc = opts.ti != null && iv.lc?.includes(opts.ti);
  const key = lexKey(seg.st);
  let html = `<div class="pw-head" id="popTitle">` +
    (opts.bgWord ? `<span class="pw-bg">${esc(opts.bgWord)}</span>` : '') +
    `<span class="pw-orig ${he ? 'he' : 'gr'}" lang="${he ? 'he' : 'grc'}">${origHtml}</span></div>` +
    `<div class="pw-sub"><span class="pw-lang">${langLabel}</span><i>${esc(cleanTr(o.tr))}</i>${key ? ` · <span class="strong-link" data-strong="${esc(numStrong(key))}">${esc(bareStrong(seg.st))}</span>` : ''}</div>`;

  const bi = books.indexOf(bookBy[sc.b]);
  const nameKey = key.replace(/\+$/, '');
  const nm = /^N:/.test(lex?.p || '') || /\+$/.test(key) ? await geo.nameFor(nameKey, bi, sc.c, vn).catch(() => null) : null;

  const info = key && lex ? await words.about(key).catch(() => null) : null;
  // 1. direct translation, and under it the literal meaning
  html += `<section class="pw-sec"><h3>Директен превод</h3>${directHtml(lex)}${meaningHtml(lex, nm?.meaning, info?.literal)}`;
  if (bgHere.length && !opts.bgWord) html += `<div class="pw-en"><b>Тук във Верен:</b> ${esc(bgHere.join(' '))}</div>`;
  if (opts.bgWord && bgHere.length > 1) html += `<div class="pw-en"><b>Тук във Верен:</b> ${esc(bgHere.join(' '))}</div>`;
  const concWord = (opts.bgWord || bgHere[0] || '').toLowerCase();
  if (concWord) html += `<p class="pw-row pw-conc"><span class="ref-link" data-conc="${esc(concWord)}">Търси „${esc(concWord)}“ в конкорданса</span></p>`;
  for (const p of phHere) {
    const P = phAll[p[0]];
    if (!P) continue;
    const ids = p.slice(1);
    const words = ids.map((i, k) => (k && i !== ids[k - 1] + 1 ? '… ' : '') +
      `<span${i === wi ? ' class="on"' : ''}>${esc(stripCant(wordObj(iv.w[i], sc.il.l).w))}</span>`).join(' ');
    html += `<div class="pw-phrase"><div class="pph-h"><b>Израз</b><span class="pph-o ${he ? 'he' : 'gr'}" lang="${he ? 'he' : 'grc'}" dir="${he ? 'rtl' : 'ltr'}">${words}</span></div>` +
      `<div class="pph-bg">${esc(P.bg)}</div><div class="pph-lit">букв. ${esc(P.lit)}${P.n > 1 ? ` · ${P.n} пъти в Библията` : ''}</div></div>`;
  }
  if (he && o.segs.length > 1) {
    html += `<div class="pw-parts">${o.segs.map((s, i) => {
      const L = segLex[i];
      const g = L?.b?.[0]?.[0] || shortBg(L?.bg);
      return `<button class="pw-part${i === si ? ' on' : ''}" data-seg="${i}"><span class="h" lang="he">${esc(stripCant(s.w))}</span>${esc(g || '')}</button>`;
    }).join('<span style="align-self:center;color:var(--ink-3)">+</span>')}</div>`;
  }
  if (o.flag === 'K') html += `<p class="pw-warn">Тази дума е само в традиционния текст (Textus Receptus); във Верен такъв текст обикновено е в скоби.</p>`;
  if (o.flag === 'N') html += `<p class="pw-warn">Тази дума е само в критичния текст (Nestle-Aland), не и в Textus Receptus.</p>`;
  if (o.flag === 'X') html += `<p class="pw-warn">Тази дума липсва в масоретския еврейски текст. Възстановена е от Септуагинтата (древния гръцки превод) по апарата на BHS/BHK. Във Верен такъв текст обикновено липсва.</p>`;
  if (lc) html += `<p class="pw-warn">Съответствието е изчислено автоматично и тук може да е неточно.</p>`;
  if (key && !/^H9\d{3}/.test(key) && lex?.n) {
    html += `<button class="btn ana-btn" data-ana-word="${esc(key)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 20c3-9 6-13 9-13s6 4 9 13"/><path d="M7 20c2-5 3.5-7 5-7s3 2 5 7"/></svg>` +
      `Анализ: всички ${lex.n} места в Библията</button>`;
  }
  html += `</section>${info?.article || ''}`;

  // what the word or custom meant to the people of the time
  if (key) html += await history_.sectionHtml(key, (bi << 16) | (sc.c << 8) | vn, esc);

  // a name: who that is (family tree) and where that is (map)
  const refs = {
      short: r => `${books[r >>> 16].abbr || books[r >>> 16].name} ${(r >>> 8) & 255}:${r & 255}`, target: r => JSON.stringify({ b: books[r >>> 16].code, c: (r >>> 8) & 255, v: r & 255 }),
  };
  if (nm?.person != null) {
    const T = await geo.tree().catch(() => null);
    if (T) html += personHtml(T, nm.person, { named: nm.named, citizen: nm.citizen, other: nm.other, esc, ...refs });
  } else if (nm?.alone) html += aloneHtml((lex?.bg || '').split(':')[1]?.split(/[;,–]/)[0].trim() || opts.bgWord || bgHere.join(' '), nm.alone, { esc, ...refs });
  // compound names (בֵּית־אֵל) carry "+" on their first part: H1008G+ is the name H1008G
  const maybePlace = !!key && (/^N:/.test(lex?.p || '') || /\+$/.test(key));
  if (maybePlace) html += `<section class="pw-sec pw-place" id="pwPlace" hidden></section>`;

  // 2. how the Hebrew/Greek word is explained
  html += `<section class="pw-sec"><h3>За ${he ? (o.aram ? 'арамейската' : 'еврейската') : 'гръцката'} дума</h3>${lexDetailHtml(lex, key, { morphCode: seg.mo, morph, here: cleanEn(o.en), form: seg.w || o.w, info })}</section>`;
  if (he) html += await gematriaHtml(o.segs.map(s => s.w).join(''), lex, key);
  // measures and money in today's units; the drawing of an object with building instructions
  const [units, obj, gem] = key ? await Promise.all([realia.unitsFor(key, bi, sc.c, vn).catch(() => []), realia.objectFor(key, bi, sc.c, vn).catch(() => null), realia.stoneFor(key, bi, sc.c, vn).catch(() => null)]) : [[], null, null];
  const jTok = opts.ti != null ? opts.ti : (iv.a || []).findIndex(x => x >= 0 && (x >> 3) === wi);
  const verseStr = (vText?.toks || []).map(t => t.w).join(' ');
  for (const u of units) html += await realia.unitHtml(u, { toks: vText?.toks, j: jTok >= 0 ? jTok : null, verseText: verseStr, esc, key });
  if (gem) html += realia.stoneHtml(gem, esc);
  if (obj) html += `<section class="pw-sec pw-obj"><h3>Чертеж</h3><div class="pw-obj-name">${esc(obj.bg)}</div>` +
    `<button class="pw-obj-svg" data-realia="objects" data-realia-id="${esc(obj.id)}" aria-label="Отвори чертежа: ${esc(obj.bg)}">${drawObject(obj, esc)}</button>` +
    `<button class="btn ana-btn" data-realia="objects" data-realia-id="${esc(obj.id)}">Отвори чертежа и местата, където се споменава</button></section>`;
  html += `<div class="pw-actions"><button class="btn" data-share-word><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M7 8l5-5 5 5M5 14v5h14v-5"/></svg>Сподели като картинка</button></div>`;
  html += linksHtml(o, seg, lex, sc);
  const vEl = sc.el(vn);
  const anchor = opts.anchor || (opts.ti != null ? vEl?.querySelector(`.w[data-t="${opts.ti}"]`) : vEl?.querySelector(`.ilw[data-w="${wi}"]`));
  popStack = [];
  lastWord = { key, b: sc.b, c: sc.c, v: vn, wi, bg: bgHere };
  const ph0 = phHere.map(p => phAll[p[0]] && { words: p.slice(1).map(i => stripCant(wordObj(iv.w[i], sc.il.l).w)).join(' '), bg: phAll[p[0]].bg, lit: phAll[p[0]].lit }).find(Boolean);
  shareData = {
    ref: `${bookBy[sc.b]?.name || sc.b} ${sc.c}:${vn}`, file: `${sc.b}-${sc.c}-${vn}`,
    bg: opts.bgWord || bgHere.join(' '), orig: he ? o.segs.map(x => stripCant(x.w)).join('') : o.w, he, lang: langLabel,
    tr: cleanTr(o.tr), strong: bareStrong(seg.st) || '', direct: (lex?.b || []).slice(0, 3).map(x => x[0]),
    literal: lex?.bg || '', morph: seg.mo ? morphText(seg.mo, morph) : '', lemma: lex?.l || '', translit: lex?.x || '',
    phrase: ph0 || null, verse: verseStr, units: units.map(u => realia.oneLine(u).replace(/<[^>]+>/g, '')),
  };
  showPop(html, anchor, { kind: opts.ti != null ? 'bg' : 'orig', v: vn, wi, si, ti: opts.ti, bgWord: opts.bgWord, scope: sc });
  if (maybePlace) fillPlace(nameKey, sc, vn, nm);
}

// „Място“: where a place named in the verse was, what it is called today, a small map
async function fillPlace(key, sc, vn, nm) {
  const bi = books.indexOf(bookBy[sc.b]);
  let p = await geo.placeFor(key, bi, sc.c, vn).catch(() => null);
  if (!p && nm?.place != null) p = (await geo.places().catch(() => null))?.places[nm.place];
  const box = document.getElementById('pwPlace');
  if (!p || !box) return;
  const [P, W] = await Promise.all([geo.places(), p.x != null ? geo.world() : null]);
  if (!document.getElementById('pwPlace')) return;
  box.innerHTML = `<h3>Място</h3><div class="pw-place-name">${esc(p.bg)}</div>` + (nm?.citizen ? '<p class="pf-note">Думата назовава хората (народа, жителите) от това място.</p>' : '') +
    (W ? geo.miniMap(p, W) : '') + placeFacts(p, P.types, esc) +
    (p.x != null ? `<p class="pf-note">${esc(CONF[p.c][1])}</p>` : '') +
    `<button class="btn ana-btn" data-map-place="${p.i}">Отвори на картата</button>`;
  box.hidden = false;
}

function openBg(vn, ti, anchor, scope) {
  const sc = scope || readerScope();
  const info = sc.verses.get(vn);
  const word = info?.toks[ti]?.w || '';
  const a = sc.il?.v?.[vn]?.a?.[ti] ?? -1;
  if (a >= 0) return openOrig(vn, a >> 3, a & 7, { ti, bgWord: word, anchor, scope: sc });
  highlight(sc, vn, null, ti);
  selection = { v: vn, ti };
  const has = !!sc.il?.v?.[vn]?.w?.length;
  const html = `<div class="pw-none" id="popTitle"><span class="big">${esc(word)}</span>` +
    (has ? 'За тази дума не е намерено пряко съответствие в оригиналния текст. Най-често такава дума е добавена от преводача за яснота или заради българската граматика (напр. спомагателен глагол, член, предлог); понякога превежда оригиналната дума заедно с друга дума до нея.'
         : 'За този стих няма данни от оригиналния текст.') +
    `</div>` + (has && !settings.il && sc.reader ? `<p class="pw-row"><span class="ref-link" data-act="il">Покажи оригинала дума по дума</span></p>` : '') +
    (word ? `<p class="pw-row"><span class="ref-link" data-conc="${esc(word.toLowerCase())}">Търси „${esc(word.toLowerCase())}“ в конкорданса</span></p>` : '');
  popStack = [];
  showPop(html, anchor, { kind: 'bg', v: vn, ti, scope: sc });
}

async function openStrong(key) {
  const lex = await getLex(key);
  const morph = await getMorph().catch(() => ({}));
  const he = key[0] === 'H';
  const info = lex ? await words.about(key).catch(() => null) : null;
  const html = (lex ? `<div class="pw-head"><span class="pw-orig ${he ? 'he' : 'gr'}" lang="${he ? 'he' : 'grc'}">${esc(lex.l || '')}</span></div>` : '') +
    `<div class="pw-sub"><span class="pw-lang">Речник</span>${lex?.x ? `<i>${esc(lex.x)}</i> · ` : ''}${esc(bareStrong(key))}</div>` +
    (lex ? `<section class="pw-sec"><h3>Директен превод</h3>${directHtml(lex)}${meaningHtml(lex, null, info?.literal)}</section>${info?.article || ''}` : '') +
    await history_.sectionHtml(key, null, esc) +
    `<section class="pw-sec"><h3>За ${he ? 'еврейската' : 'гръцката'} дума</h3>${lexDetailHtml(lex, key, { morph, info })}</section>` + (he && lex ? await gematriaHtml('', lex, key) : '');
  pushPop(html, { kind: 'lex' });
}

async function openRefs(vn, n, anchor) {
  const v = cur.text.v.find(x => x.n === vn);
  const notes = (v?.notes || []).map(x => x.map(String).join('')).filter(t => /^\s*\(\d+\)/.test(t)).join(' ');
  const m = new RegExp(`\\(${n}\\)\\s*([^(]*)`).exec(notes);
  const body = m ? m[0].trim() : '';
  const pieces = linkifyRefs(body, { b: cur.b, c: cur.c });
  const refs = pieces.filter(p => typeof p === 'object');
  let html = `<div class="ref-prev" id="popTitle"><p class="pw-row" style="margin-top:0">${esc(body) || 'Няма препратка.'}</p>`;
  popStack = [];
  showPop(html + `<p class="pw-row" style="color:var(--ink-3)">Зареждане…</p></div>`, anchor, { kind: 'ref' });
  html += (await Promise.all(refs.slice(0, 8).map(previewRef))).join('') + '</div>';
  if (!pop.hidden && popCtx?.kind === 'ref') { popBody.innerHTML = html; position(); }
}

async function previewRef(p) {
  const r = p.ref || p;
  const book = bookBy[r.b];
  if (!book) return '';
  try {
    const ch = await getText(r.b, r.c);
    const vs = (r.vs && r.vs.length ? r.vs : [1, 2, 3]).slice(0, 6);
    const lines = vs.map(n => ch.v.find(x => x.n === n)).filter(Boolean)
      .map(x => `<p class="rv"><sup class="vn">${x.n}</sup>${esc(verseText(x.s).replace(/\n/g, ' '))}</p>`).join('');
    const label = `${book.name} ${r.c}${r.vs?.length ? ':' + r.vs[0] + (r.vs.length > 1 ? '…' : '') : ''}`;
    return `<h4>${esc(label)}</h4>${lines}<button class="btn go" data-go="${esc(JSON.stringify({ b: r.b, c: r.c, v: r.vs?.[0] ?? null }))}">Отиди на ${esc(label)}</button>`;
  } catch { return ''; }
}

function stepWord(dir) {
  if (!popCtx || popCtx.kind !== 'bg') return;
  const sc = popCtx.scope || readerScope();
  const vns = [...sc.verses.keys()];
  let vi = vns.indexOf(popCtx.v), ti = popCtx.ti + dir;
  while (vi >= 0 && vi < vns.length) {
    const n = sc.verses.get(vns[vi]).toks.length;
    if (ti >= 0 && ti < n) {
      const el = sc.el(vns[vi])?.querySelector(`.w[data-t="${ti}"]`);
      if (el && !isSheet()) el.scrollIntoView({ block: 'nearest' });
      return openBg(vns[vi], ti, el, sc);
    }
    vi += dir;
    if (vi < 0 || vi >= vns.length) return;
    ti = dir > 0 ? 0 : sc.verses.get(vns[vi]).toks.length - 1;
  }
}

// ---------------------------------------------------------------- navigator panel
let navTab = 'OT';
function openPanel(id) {
  closePop();
  $('#navBackdrop').hidden = false;
  $(id).hidden = false;
  const f = $(id).querySelector('input, button:not([data-close])');
  if (id === '#navPanel') { $('#jumpInput').value = ''; showBooks(); setTimeout(() => $('#jumpInput').focus({ preventScroll: true }), 30); }
  else f?.focus({ preventScroll: true });
}
function closePanels() {
  $('#navBackdrop').hidden = true;
  $('#navPanel').hidden = true;
  $('#setPanel').hidden = true;
  $('#chapPanel').hidden = true;
}
// the chapters of the book being read – nothing else
function openChapters() {
  const b = bookBy[cur.b];
  if (!b) return;
  if (b.chapters === 1) { toast(`${b.name} има само една глава`); return; }
  $('#chapPanelTitle').textContent = b.name;
  $('#chapPanelGrid').innerHTML = chapterButtons(b);
  closePop();
  $('#navBackdrop').hidden = false;
  $('#chapPanel').hidden = false;
  const on = $('#chapPanelGrid .cur');
  on?.scrollIntoView({ block: 'center' });
  on?.focus({ preventScroll: true });
}
const chapterButtons = b => Array.from({ length: b.chapters }, (_, i) =>
  `<li><button data-chap="${i + 1}" data-book="${b.code}" class="${b.code === cur.b && i + 1 === cur.c ? 'cur' : ''}"${b.code === cur.b && i + 1 === cur.c ? ' aria-current="true"' : ''}>${i + 1}</button></li>`).join('');
function showBooks(filter = null) {
  $('#navPanel').classList.remove('in-book', 'searching');
  if (!filter) $('#navSug').hidden = true;
  $('#navTitle').textContent = 'Книги';
  $('#chapWrap').hidden = true;
  $('#bookGrid').hidden = false;
  const list = filter ? books.filter(b => filter.includes(b.code)) : books.filter(b => b.t === navTab);
  $('#tabOT').setAttribute('aria-selected', String(navTab === 'OT'));
  $('#tabNT').setAttribute('aria-selected', String(navTab === 'NT'));
  $('#bookGrid').innerHTML = list.map(b => `<li><button data-book="${b.code}" class="${b.code === cur.b ? 'cur' : ''}">${esc(b.name)}<small>${b.chapters} гл.</small></button></li>`).join('')
    || '<li style="grid-column:1/-1;color:var(--ink-3)">Няма намерена книга.</li>';
  const on = $('#bookGrid .cur');
  if (on) on.scrollIntoView({ block: 'center' }); else $('#navPanel .nav-body').scrollTop = 0;
}
function showChapters(code) {
  const b = bookBy[code];
  if (b.chapters === 1) { closePanels(); go(code, 1); return; }
  $('#navPanel').classList.add('in-book');
  $('#navTitle').textContent = b.name;
  $('#bookGrid').hidden = true;
  $('#chapWrap').hidden = false;
  $('#navPanel .nav-body').scrollTop = 0;
  $('#chapGrid').innerHTML = chapterButtons(b);
  ($('#chapGrid .cur') || $('#chapGrid button'))?.focus({ preventScroll: true });
}

// ---------------------------------------------------------------- toast
let toastT;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg; t.hidden = false;
  clearTimeout(toastT); toastT = setTimeout(() => (t.hidden = true), 2200);
}

// ---------------------------------------------------------------- events
function bind() {
  $('#btnNav').onclick = () => { if (cur.b) navTab = bookBy[cur.b].t; openPanel('#navPanel'); };
  $('#btnLoc').onclick = openChapters;
  $('#btnSettings').onclick = () => openPanel('#setPanel');
  $('#btnAna').onclick = () => {
    analysis.openHere(lastWord && lastWord.b === cur.b && lastWord.c === cur.c ? lastWord : null);
  };
  $('#navBackdrop').onclick = closePanels;
  $$('[data-close]').forEach(b => (b.onclick = closePanels));
  $('#btnPrev').onclick = () => step(-1);
  $('#btnNext').onclick = () => step(1);
  $('#btnIL').onclick = () => {
    settings.il = !settings.il; saveSettings(); applySettings(); rerenderIL();
    toast(settings.il ? 'Интерлинеарен изглед: вкл.' : 'Интерлинеарен изглед: изкл.');
  };
  $('#tabOT').onclick = () => { navTab = 'OT'; $('#jumpInput').value = ''; showBooks(); };
  $('#tabNT').onclick = () => { navTab = 'NT'; $('#jumpInput').value = ''; showBooks(); };
  $('#chapBack').onclick = () => showBooks();
  $('#navPanel').addEventListener('click', e => {
    const ch = e.target.closest('[data-chap]');
    if (ch) { closePanels(); go(ch.dataset.book, +ch.dataset.chap); return; }
    const bk = e.target.closest('[data-book]');
    if (bk) showChapters(bk.dataset.book);
  });
  $('#chapPanel').addEventListener('click', e => { const ch = e.target.closest('[data-chap]'); if (ch) { closePanels(); go(cur.b, +ch.dataset.chap); } });
  // one box for books, references and words: „Йн. 3:16“ opens the place, any other word is searched in the whole Bible
  const jump = $('#jumpInput');
  const isPlace = q => /\d/.test(q) && !/^[hgхг]\s*\d/i.test(q);
  const findWords = words.attach(jump, $('#navSug'), {
    open: k => { closePanels(); analysis.openWord(k, null); },
    places: q => { closePanels(); analysis.openConc(q); },
    max: 5,
  });
  jump.addEventListener('input', () => {
    const q = jump.value.trim();
    if (!q) return showBooks();
    const found = matchBooks(/^(.*?)(\s+\d.*)?$/.exec(q)[1], books);
    showBooks(found);
    $('#navPanel').classList.add('searching');
    $('#navPanel').classList.toggle('place', isPlace(q));          // a chapter or a verse: no words
    $('#bookGrid').hidden = !found.length;
    $('#navPanel .nav-body').scrollTop = 0;
  });
  $('#jumpForm').addEventListener('submit', async e => {
    e.preventDefault();
    const q = jump.value.trim();
    if (!q) return;
    const r = parseJump(q, books), openBook = () => { closePanels(); go(r.b, r.c, r.v); };
    // a reference, a book or its abbreviation; then a word that stands in the text; then the beginning of a book's name
    if (r && (isPlace(q) || bookFromAbbr(q))) return openBook();
    const { found, exact, hits } = await findWords();
    if (r && !exact) openBook();
    else if (found) { closePanels(); analysis.openConc(q); }
    else if (hits?.[0]) { closePanels(); analysis.openWord(hits[0].k, null); }
    else toast('Няма такава книга, препратка или дума');
  });

  // settings controls
  for (const r of $$('input[name="theme"]')) {
    r.checked = r.value === settings.theme;
    r.onchange = () => { settings.theme = r.value; saveSettings(); applySettings(); paintTheme(); };
  }
  const paintTheme = bindTheme($, settings, () => { saveSettings(); applySettings(); });
  const fs = $('#fontSize');
  fs.value = settings.fs;
  fs.oninput = () => { settings.fs = +fs.value; saveSettings(); applySettings(); relayout(); };
  for (const r of $$('input[name="layout"]')) r.onchange = () => setLayout(r.value);
  $('#btnCols').onclick = () => { setLayout(settings.layout === 'two' ? 'one' : 'two'); toast(settings.layout === 'two' ? 'Две колони, като в печатна Библия' : 'Една колона'); };
  for (const c of $$('input[data-opt]')) {
    c.checked = !!settings[c.dataset.opt];
    c.onchange = () => { settings[c.dataset.opt] = c.checked; saveSettings(); applySettings(); relayout(); };
  }

  // reader interactions (event delegation)
  $('#reader').addEventListener('click', e => {
    const w = e.target.closest('.w') || (e.target.closest('.ilw, .xr, .vn, .ref-link, a, button') || getSelection()?.toString() ? null : wordNear(e.clientX, e.clientY));
    if (w) {
      const vn = +w.closest('.verse').dataset.v, ti = +w.dataset.t;
      if (selection && selection.v === vn && selection.ti === ti && !pop.hidden) { closePop(); return; }
      openBg(vn, ti, w); return;
    }
    const ilw = e.target.closest('.ilw');
    if (ilw) { const vn = +ilw.closest('.verse').dataset.v; openOrig(vn, +ilw.dataset.w, null, { anchor: ilw }); return; }
    const xr = e.target.closest('.xr');
    if (xr) { openRefs(+xr.closest('.verse').dataset.v, +xr.dataset.x, xr); return; }
    const vnum = e.target.closest('.vn');
    if (vnum) { analysis.openVerse(cur.b, cur.c, +vnum.closest('.verse').dataset.v); return; }
    const rl = e.target.closest('.ref-link');
    if (rl && rl.dataset.ref) { const r = JSON.parse(rl.dataset.ref); go(r.b, r.c, r.vs?.[0] ?? null, true, true); }
  });
  $('#reader').addEventListener('keydown', e => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const t = e.target.closest('.ilw, .xr, .vn');
    if (t) { e.preventDefault(); t.click(); }
  });

  // popover interactions
  $('#popClose').onclick = closePop;
  // with the sheet open a tap on another word goes straight to that word
  $('#popBackdrop').onclick = e => {
    const bd = $('#popBackdrop');
    bd.hidden = true;
    const el = document.elementFromPoint(e.clientX, e.clientY), ilw = el?.closest('.reader .ilw'), w = ilw ? null : wordNear(e.clientX, e.clientY);
    bd.hidden = false;
    if (ilw) openOrig(+ilw.closest('.verse').dataset.v, +ilw.dataset.w, null, { anchor: ilw });
    else if (w && !w.classList.contains('sel')) pickWord(w);
    else closePop();
  };
  $('#popBack').onclick = popBackFn;
  $('#popPrev').onclick = () => stepWord(-1);
  $('#popNext').onclick = () => stepWord(1);
  popBody.addEventListener('click', e => {
    const s = e.target.closest('[data-strong]');
    if (s) { openStrong(s.dataset.strong); return; }
    const part = e.target.closest('[data-seg]');
    if (part && popCtx) { openOrig(popCtx.v, popCtx.wi, +part.dataset.seg, { ti: popCtx.ti, bgWord: popCtx.bgWord, scope: popCtx.scope }); return; }
    const an = e.target.closest('[data-ana-word]');
    if (an) { const lw = lastWord; closePop(); analysis.openWord(an.dataset.anaWord, lw); return; }
    const rl = e.target.closest('#pop [data-realia]');
    if (rl) { closePop(); analysis.openRealia({ view: rl.dataset.realia, id: rl.dataset.realiaId }); return; }
    if (e.target.closest('#pop [data-share-word]')) {
      const btn = e.target.closest('[data-share-word]');
      btn.disabled = true;
      shareWord(shareData).then(r => toast(r === 'shared' ? 'Изпратено.' : r === 'saved' ? 'Картинката е изтеглена.' : 'Неуспешно споделяне.')).finally(() => { btn.disabled = false; });
      return;
    }
    const mpl = e.target.closest('#pop [data-map-place]');
    if (mpl) { closePop(); analysis.openMap({ place: +mpl.dataset.mapPlace }); return; }
    const tp = e.target.closest('#pop [data-tree-person]');
    if (tp) { closePop(); analysis.openTree({ person: +tp.dataset.treePerson, graph: true }); return; }
    const cq = e.target.closest('#pop [data-conc]');
    if (cq) { closePop(); analysis.openConc(cq.dataset.conc); return; }
    const g = e.target.closest('[data-go]');
    if (g) { const r = JSON.parse(g.dataset.go); go(r.b, r.c, r.v, true, true); return; }
    const act = e.target.closest('[data-act="il"]');
    if (act) { $('#btnIL').click(); closePop(); }
  });
  // swipe the bottom sheet down to close
  let y0 = null;
  pop.addEventListener('touchstart', e => { if (popBody.scrollTop <= 0) y0 = e.touches[0].clientY; }, { passive: true });
  pop.addEventListener('touchend', e => { if (y0 != null && e.changedTouches[0].clientY - y0 > 80 && isSheet()) closePop(); y0 = null; }, { passive: true });

  document.addEventListener('keydown', e => {
    if (e.target.matches('input, textarea')) { if (e.key === 'Escape') closePanels(); return; }
    if (e.key === 'Escape') { if (!pop.hidden) closePop(); else if (analysis.isOpen()) analysis.close(); else closePanels(); return; }
    if (analysis.isOpen()) return;
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (!pop.hidden && popCtx?.kind === 'bg' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      e.preventDefault(); stepWord(e.key === 'ArrowLeft' ? -1 : 1); return;
    }
    if (pop.hidden && $('#navPanel').hidden && $('#setPanel').hidden && $('#chapPanel').hidden) {
      if (e.key === 'ArrowLeft') step(-1);
      else if (e.key === 'ArrowRight') step(1);
      else if (e.key === 'i') $('#btnIL').click();
    }
  });
  document.addEventListener('click', e => {
    // use the path captured at dispatch: handlers may already have replaced the clicked node
    const path = e.composedPath();
    const inside = path.includes(pop) || path.some(n => n instanceof Element && n.matches('.w, .ilw, .xr')) || (!!$('.w.sel') && !!wordNear(e.clientX, e.clientY));
    if (!pop.hidden && !isSheet() && !inside) closePop();
  });
  let rz, rw = innerWidth, rh = innerHeight;
  window.addEventListener('resize', () => {
    position();
    clearTimeout(rz);
    rz = setTimeout(() => { if (innerWidth !== rw || (twoCols() && innerHeight !== rh)) { rw = innerWidth; rh = innerHeight; relayout(); } }, 150);
  });
  window.addEventListener('scroll', () => { if (!pop.hidden && !isSheet()) position(); }, { passive: true });
  $('#backGo').onclick = () => trail.back();
  $('#backNo').onclick = () => trail.forget();
}

// ---------------------------------------------------------------- Анализи
const geo = createGeo(getJSON);
const realia = createRealia(getJSON);
const history_ = createHistory(getJSON);
const text = createSearch(getJSON);
const words = createWords(getJSON, () => books, esc, text);
const analysis = createAnalysis({
  geo, realia, drawObject, words, text, wordNear, trail,
  NO_BG, $, esc, getJSON, getText, getIL, getLex, wordObj, stripCant, cleanTr, cleanEn, bareStrong, lexKey,
  renderTextWithWords, verseText, openBg, openOrig, closePop, go, directHtml, linkStrongs, tokenize,
  books: () => books,
  here: () => { const el = $('.verse.target') || $$('.verse').find(x => x.getBoundingClientRect().bottom > 70); return { b: cur.b, c: cur.c, v: el ? +el.dataset.v : 1 }; },
});

// ---------------------------------------------------------------- start
async function start() {
  applySettings();
  bind();
  try {
    const idx = await getIndex();
    books = idx.books;
    bookBy = Object.fromEntries(books.map(b => [b.code, b]));
  } catch (e) {
    $('#reader').innerHTML = `<div class="error">Данните не могат да се заредят (${esc(e.message)}).<br>Стартирайте приложението през уеб сървър: <code>node tools/serve.mjs</code></div>`;
    return;
  }
  const h = fromHash();
  const last = JSON.parse(localStorage.getItem('veren-il:loc') || 'null');
  const wantMenu = /^#\/(menu|книги)/i.test(decodeURIComponent(location.hash));
  const start = h || (last && bookBy[last.b] ? last : { b: 'Gen', c: 1 });
  await go(start.b, start.c, start.v ?? null, false);
  trail.init(`#/${cur.b}/${cur.c}${start.v != null ? '/' + start.v : ''}`);

  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
  if (wantMenu) openPanel('#navPanel');
}
start();
