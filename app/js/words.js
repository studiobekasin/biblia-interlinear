// The word itself: explanation in Bulgarian for key words (data/articles.json), how it is used in the Bible
// (data/use, counted from the interlinear), the full unabridged dictionaries (data/dict: LSJ for Greek,
// Brown-Driver-Briggs for Hebrew, in English), and the search for a word by typing (data/words.json).
import { linkNote } from './realia.js';
import { splitWords } from './search.js';

const base = k => (k || '').replace(/[{}]/g, '').replace(/[A-Za-z]?\+?$/, '');
const isHe = k => k[0] === 'H';
const LAT = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ж: 'zh', з: 'z', и: 'i', й: 'i', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sht', ъ: 'a', ю: 'iu', я: 'ia' };
// a loose spelling of the sounds, the same for „агапе“, „agape“, „a.ga.pe“, „ḥesed“, „che.sed“
const sound = s => s.toLowerCase().replace(/[а-я]/g, c => LAT[c] ?? c).normalize('NFD').replace(/[^a-z]/g, '')
  .replace(/ph/g, 'f').replace(/ch|kh/g, 'h').replace(/th/g, 't').replace(/ou/g, 'u').replace(/y/g, 'i').replace(/w/g, 'v').replace(/q|c/g, 'k').replace(/x/g, 'ks').replace(/ei|ee/g, 'e').replace(/(.)\1/g, '$1');
const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f\u0591-\u05C7\u200e\u200f]/g, '').toLowerCase().replace(/ς/g, 'σ').trim();
const FINAL = { ך: 'כ', ם: 'מ', ן: 'נ', ף: 'פ', ץ: 'צ' };
const heb = s => plain(s).replace(/[ךםןףץ]/g, c => FINAL[c]);

export function createWords(getJSON, books, esc, text) {
  const none = () => ({});
  const use = async k => (await getJSON(`data/use/${k[0]}${Math.floor(parseInt(k.slice(1), 10) / 100)}.json`).catch(none))[k.replace(/\+$/, '')];
  const dict = async k => { const b = base(k); return (await getJSON(`data/dict/${b[0]}${Math.floor(+b.slice(1) / 20)}.json`).catch(none))[b]; };
  const article = async k => { const A = await getJSON('data/articles.json').catch(() => null), i = A?.byKey[base(k)]; return i == null ? null : A.a[i]; };
  const times = n => `${n} ${n === 1 ? 'път' : 'пъти'}`;
  const orig = (k, l) => `<span class="${isHe(k) ? 'he' : 'gr'}" lang="${isHe(k) ? 'he' : 'grc'}">${esc(l)}</span>`;
  const ref = r => { const b = books()[r >>> 16], c = (r >>> 8) & 255, v = r & 255; return `<a class="ref-link" data-go="${esc(JSON.stringify({ b: b.code, c, v }))}">${esc(b.abbr || b.name)} ${c}:${v}</a>`; };

  // „Буквално по части“: the word taken apart
  const literalHtml = (art, u) => {
    const rt = u?.rt || [];
    return (art ? `<p class="pw-row pw-lit1"><b>Буквално:</b> „${esc(art.l)}“</p>` : '') +
      (rt.length ? `<p class="pw-row pw-rt"><b>${rt.length > 1 ? 'Съставена от' : 'Свързана с'}:</b> ${rt.map(([k, l, m]) => `<span class="strong-link" data-strong="${esc(k)}">${orig(k, l)}</span> „${esc(m)}“`).join(' + ')}</p>` : '');
  };
  const articleHtml = art => (art ? `<section class="pw-sec pw-art"><h3>Обяснение на думата</h3>${art.p.map(t => `<p>${linkNote(t, esc)}</p>`).join('')}` +
    (art.u ? `<p class="pw-unsure"><b>Не е сигурно:</b> ${linkNote(art.u, esc)}</p>` : '') + `</section>` : '');
  function useHtml(k, u, open) {
    if (!u?.r?.length) return '';
    const where = u.k ? `<p class="pw-row"><b>Най-често в:</b> ${u.k.map(([b, n]) => `${esc(books()[b].name)} (${n})`).join(', ')}</p>` : '';
    const forms = u.s ? `<h4>${isHe(k) ? 'Според породата на глагола' : 'Според залога'}</h4><ul class="pw-use">${u.s.map(([f, n, ws]) => `<li><b>${esc(f)}</b> <small>${times(n)}</small>${ws.length ? ` – ${ws.map(esc).join(', ')}` : ''}</li>`).join('')}</ul>` : '';
    return `<details class="pw-more pw-usage"${open ? ' open' : ''}><summary>Как се употребява – ${times(u.n)} в Библията</summary><p class="pw-row">Как Верен предава думата и къде (по първите места и из цялата Библия):</p>` +
      `<ul class="pw-use">${u.r.map(([w, n, vs]) => `<li><b>${esc(w)}</b> <small>${times(n)}</small> ${vs.map(ref).join(' ')}</li>`).join('')}${u.more ? `<li><small>и още ${u.more} по-редки превода</small></li>` : ''}</ul>${forms}${where}</details>`;
  }
  const dictHtml = k => (/^H9\d{3}/.test(k) ? '' : `<details class="pw-more pw-dict" data-dict="${esc(base(k))}"><summary>Пълна речникова статия – ${isHe(k) ? 'Brown-Driver-Briggs' : 'Liddell-Scott-Jones'} (англ.)</summary><div class="dict-body"></div></details>`);

  /** everything about one word: { literal, article, use, dict } */
  async function about(key, { open = false } = {}) {
    const [u, art] = await Promise.all([use(key), article(key)]);
    return { u, art, literal: literalHtml(art, u), article: articleHtml(art), use: useHtml(key, u, open), dict: dictHtml(key) };
  }
  // the dictionary is big: it is fetched when its section is opened
  document.addEventListener('toggle', async e => {
    const d = e.target;
    if (!(d instanceof Element) || !d.matches('[data-dict]') || !d.open || d.dataset.done) return;
    d.dataset.done = '1';
    const el = d.querySelector('.dict-body'), k = d.dataset.dict;
    el.innerHTML = '<p class="pw-row">Зареждане…</p>';
    const html = await dict(k);
    el.innerHTML = html ? `<p class="set-note">Пълният научен речник, на английски, без съкращения. ${isHe(k) ? '' : 'Обхваща целия старогръцки – и извън Библията. „Refs“ отваря местата у древните автори.'}</p><div class="dict-text">${html}</div>` : `<p class="pw-row">За тази дума няма статия в ${isHe(k) ? 'Brown-Driver-Briggs' : 'Liddell-Scott-Jones'}.</p>`;
  }, true);
  document.addEventListener('click', e => {
    const r = e.target.closest?.('.dict-text .rf');
    if (r && r.dataset.rf) { r.textContent = r.dataset.rf; r.classList.add('on'); delete r.dataset.rf; }
  });

  // ---------- search by typing
  let index = null;
  const load = async () => (index ||= (await getJSON('data/words.json')).map(w => ({ k: w[0], l: w[1], p: heb(w[2]), x: w[3], s: sound(w[3]), m: w[4], r: w[5] ? w[5].toLowerCase().split(',') : [], n: w[6] })).map(w => { w.rs = w.r.map(stem); w.mw = w.m.toLowerCase().split(/[^а-яѝ]+/).filter(Boolean); w.ms = w.mw.map(stem); return w; }));
  // crude Bulgarian stem, only to forgive the endings
  const stem = w => { const s = w.replace(/(ията|ието|иите|ият|ите|ата|ята|ото|ето|ът|ят|та|то|те)$/, ''); const t = (s.length > 2 ? s : w).replace(/[аеиоуъюя]$/, ''); return t.length > 2 ? t : w; };
  async function search(q, max = 24) {
    q = q.trim();
    if (!q) return [];
    const W = await load(), out = [], add = (w, sc) => out.push([sc + Math.log10(1 + w.n) * 6, w]);
    const num = /^([hgхг]?)\s*0*(\d{1,4})[a-z]?$/i.exec(q);
    if (num) {
      const L = { h: 'H', 'х': 'H', g: 'G', 'г': 'G' }[num[1].toLowerCase()], n = num[2].padStart(4, '0');
      for (const w of W) if (base(w.k).slice(1) === n && (!L || w.k[0] === L)) add(w, 100);
    } else if (/[\u05D0-\u05EA]/.test(q)) {
      const h = heb(q);
      for (const w of W) if (w.k[0] === 'H') { if (w.p === h) add(w, 100); else if (w.p.startsWith(h)) add(w, 60); else if (h.length > 2 && w.p.length > 2 && h.includes(w.p)) add(w, 35); }
    } else if (/[\u0370-\u03ff\u1f00-\u1fff]/.test(q)) {
      const g = plain(q), g4 = g.slice(0, Math.max(4, g.length - 2));
      for (const w of W) if (w.k[0] === 'G') { if (w.p === g) add(w, 100); else if (w.p.startsWith(g)) add(w, 60); else if (g.length > 3 && w.p.startsWith(g4)) add(w, 40); }
    } else {
      const t = q.toLowerCase(), cyr = /[а-я]/.test(t), st = cyr ? stem(t) : '', sd = sound(t), sd4 = sd.slice(0, Math.max(4, sd.length - 2));
      for (const w of W) {
        let sc = 0;
        if (cyr) {
          w.r.forEach((r, i) => { const f = 1 - i * 0.12; sc = Math.max(sc, r === t ? 95 * f : w.rs[i] === st ? 84 * f : t.length > 2 ? (r.startsWith(st) ? 48 * f : 0) : r.startsWith(t) && r.length <= t.length + 1 ? 70 * f : 0); });
          if (sc < 60 && t.length > 1) { if (w.mw.includes(t)) sc = Math.max(sc, 62); else if (t.length > 2 && w.ms.includes(st)) sc = Math.max(sc, 54); }
        }
        if (sd.length > 2) sc = Math.max(sc, w.s === sd ? (cyr ? 88 : 100) : w.s.startsWith(sd) ? 62 : sd.length > 4 && w.s.startsWith(sd4) ? 42 : 0);
        if (sc) add(w, sc);
      }
    }
    return out.sort((a, b) => b[0] - a[0]).slice(0, max).map(x => x[1]);
  }
  const hitHtml = w => `<button type="button" data-word-pick="${esc(w.k)}"><span class="ws-o">${orig(w.k, w.l)}</span><span class="ws-t"><i>${esc(w.x)}</i> ${esc(w.m || w.r[0] || '')}</span><b>${isHe(w.k) ? 'евр.' : 'гр.'} · ${w.n}×</b></button>`;
  /** the Hebrew and Greek words that Veren renders with one of these Bulgarian forms, the most used first */
  async function behind(forms) {
    return (await load()).map(w => [w, w.r.findIndex(r => forms.has(r))]).filter(([, i]) => i >= 0).sort(([a, i], [b, j]) => b.n / (1 + j * 2) - a.n / (1 + i * 2)).map(([w]) => w);
  }
  const formHtml = q => `<form class="word-form" id="wordForm" role="search" autocomplete="off"><div class="conc-in"><input id="wordQ" type="search" enterkeyhint="search" spellcheck="false" autocapitalize="off" value="${esc(q || '')}" placeholder="Дума или няколко една след друга: Божието царство, хесед, ἀγάπη, G26…" aria-label="Търси дума или израз – на български, еврейски, гръцки, по звучене или по номер на Стронг"><div class="conc-sug word-sug" id="wordSug" role="listbox" hidden></div></div><button class="btn" type="submit">Търси</button></form>`;
  // ---------- suggestions while typing: in the text of Veren (at once), then the Hebrew and Greek words
  const row = (q, html, n, cls = '') => `<button type="button" class="ws-text${cls}" data-word-conc="${esc(q)}"><span>${html}</span><b>${n}</b></button>`;
  const num = n => n.toLocaleString('bg-BG');
  function textHtml(T, q) {
    const c = T.count(q), typed = splitWords(q).map(T.show).join(' '), more = T.complete(q);
    let h = '';
    if (c) h += c.n ? row(typed, `„${esc(typed)}“ – навсякъде в Библията`, `${num(c.n)}×`, ' ws-all')
      : row(typed, `„${esc(typed)}“ – ${c.near ? 'една след друга' : c.order ? 'в този ред, в едно изречение' : 'в един стих'}`, `${num(c.near || c.order || c.verse)}×`, ' ws-all');
    for (const [s, n] of more) { const i = s.lastIndexOf(' ') + 1; h += row(s, `${esc(s.slice(0, i))}<b class="ws-next">${esc(s.slice(i))}</b>`, `${num(n)}×`); }
    return { found: !!c, exact: !!c && c.exact !== false, html: h && `<p class="ws-h">В текста на Верен</p>${h}` };
  }
  /**
   * joins a search box (input + list) to the search. open(key) shows an original word, places(q) – a word or phrase
   * of the Bulgarian text; max: how many Hebrew and Greek words to offer. Returns run(): what there is for the typed text
   */
  function attach(q, sug, { open, places, max = 24 }) {
    let n = 0;
    const run = async () => {
      const t = q.value, my = ++n;
      if (!t.trim()) { sug.hidden = true; sug.innerHTML = ''; return {}; }
      const old = () => my !== n || !sug.isConnected;
      const T = await text.load().catch(() => null);
      if (old()) return {};
      const bg = T ? textHtml(T, t) : { found: false, exact: false, html: '' }, was = sug.querySelector('.ws-orig')?.outerHTML || '';
      const many = splitWords(t).length > 1;
      sug.innerHTML = bg.html + (many ? '' : was);
      sug.hidden = !sug.innerHTML;
      const hits = many ? [] : await search(t, max).catch(() => null);
      if (old()) return {};
      sug.innerHTML = bg.html + (hits?.length ? `<div class="ws-orig"><p class="ws-h">Еврейски и гръцки думи</p>${hits.map(hitHtml).join('')}</div>`
        : bg.html ? '' : `<p class="cs-none">${T || hits ? 'Няма такава дума или израз.' : 'Търсенето не се зареди. Проверете връзката.'}</p>`);
      sug.hidden = false;
      return { found: bg.found, exact: bg.exact, any: !!bg.html || !!hits?.length, hits };
    };
    const ready = () => { text.load().catch(() => {}); load().catch(() => {}); };
    q.addEventListener('input', run);
    q.addEventListener('focus', () => { ready(); if (q.value.trim() && q.value !== q.defaultValue) run(); });
    q.onkeydown = e => { if (e.key === 'Escape' && !sug.hidden && sug.classList.contains('conc-sug')) { e.stopPropagation(); sug.hidden = true; } if (e.key === 'ArrowDown') { const b = sug.querySelector('button'); if (b && !sug.hidden) { e.preventDefault(); b.focus(); } } };
    sug.onkeydown = e => {
      const b = e.target.closest('button'), all = [...sug.querySelectorAll('button')], i = all.indexOf(b);
      if (!b) return;
      const to = e.key === 'ArrowDown' ? all[i + 1] : e.key === 'ArrowUp' ? all[i - 1] || q : null;
      if (to) { e.preventDefault(); to.focus(); }
      if (e.key === 'Escape' && sug.classList.contains('conc-sug')) { e.stopPropagation(); sug.hidden = true; q.focus(); }
    };
    sug.onclick = e => {
      const w = e.target.closest('[data-word-pick]'), c = e.target.closest('[data-word-conc]');
      if (w || c) { e.stopPropagation(); n++; if (w) open(w.dataset.wordPick); else places(c.dataset.wordConc); }
    };
    return run;
  }
  /** the search box of Конкорданс */
  function bindForm($, { open, places }) {
    const f = $('#wordForm'), q = $('#wordQ');
    if (!f) return;
    const run = attach(q, $('#wordSug'), { open, places });
    f.onsubmit = async e => { e.preventDefault(); const t = q.value.trim(), { found, hits } = await run(); if (found) places(t); else if (hits?.[0]) open(hits[0].k); };
  }
  const EXAMPLES = ['G0026', 'H2617A', 'G3120', 'H7307G', 'G3056', 'H7965G', 'G4151G', 'H5315G', 'G1577', 'H1285'];
  async function startHtml() {
    const W = await load().catch(() => []), by = new Map(W.map(w => [w.k, w]));
    const ex = EXAMPLES.map(k => by.get(k) || W.find(w => base(w.k) === base(k))).filter(Boolean);
    return `<div class="word-start"><p>Или напишете дума: ще видите еврейските и гръцките думи зад нея, къде е спомената първо и всички места в Библията.</p><p class="mi-sub">Може на български – една дума („милост“) или няколко една след друга („Божието царство“), по звучене („хесед“, „agape“), на еврейски и гръцки („חסד“, „ἀγάπη“) или по номер на Стронг („H2617“).</p><div class="par-chips">${ex.map(w => `<button class="pchip" data-word-pick="${esc(w.k)}">${orig(w.k, w.l)}<i>${esc(w.x)}</i><span class="pc-bg">${esc(w.r[0] || '')}</span></button>`).join('')}</div></div>`;
  }
  return { about, search, behind, formHtml, attach, bindForm, startHtml, orig };
}
