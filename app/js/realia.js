// „Артефакти“: biblical measures and money in today's units, photos of real coins,
// objects with building instructions. Shared by the word popup and Анализи.
import { bookFromAbbr } from './refs.js';

const nf = (x, d = 1) => x.toLocaleString('bg-BG', { maximumFractionDigits: d, minimumFractionDigits: 0 });
export const fmtNum = (x, d = 2) => nf(x, d);
export function fmtLen(m) {
  if (m < 0.01) return nf(m * 1000, 1) + ' мм';
  if (m < 1) return nf(m * 100, 1) + ' см';
  if (m < 1000) return nf(m, m < 10 ? 2 : 1) + ' м';
  return nf(m / 1000, m < 10000 ? 2 : 0) + ' км';
}
export function fmtVol(l) {
  if (l < 1) return nf(l * 1000, 0) + ' мл';
  if (l < 1000) return nf(l, l < 10 ? 1 : 0) + ' л';
  return nf(l, 0) + ' л (' + nf(l / 1000, 1) + ' м³)';
}
export function fmtKg(kg) {
  if (kg < 1) return nf(kg * 1000, kg < 0.01 ? 2 : 1) + ' г';
  if (kg < 1000) return nf(kg, kg < 10 ? 2 : 1) + ' кг';
  return nf(kg / 1000, 2) + ' т';
}
export const fmtEur = x => (x >= 100 ? Math.round(x).toLocaleString('bg-BG') : nf(x, 2)) + ' €';
const plural = (n, one, many) => (n === 1 ? one : many);

// ---------- numbers written in words in the Veren text („триста лакътя“, „две хиляди и петстотин“)
const NUM = {
  един: 1, една: 1, едно: 1, едни: 1, два: 2, две: 2, двама: 2, двата: 2, двете: 2, три: 3, трима: 3, трите: 3, четири: 4, четирима: 4, четирите: 4,
  пет: 5, петима: 5, петте: 5, шест: 6, шестима: 6, шестте: 6, седем: 7, седемте: 7, осем: 8, осемте: 8, девет: 9, деветте: 9, десет: 10, десетте: 10,
  единадесет: 11, единайсет: 11, дванадесет: 12, дванайсет: 12, дванадесетте: 12, тринадесет: 13, четиринадесет: 14, петнадесет: 15, шестнадесет: 16,
  седемнадесет: 17, осемнадесет: 18, деветнадесет: 19, двадесет: 20, двайсет: 20, двадесетте: 20, тридесет: 30, трийсет: 30, тридесетте: 30,
  четиридесет: 40, четирийсет: 40, петдесет: 50, петдесетте: 50, шестдесет: 60, седемдесет: 70, осемдесет: 80, деветдесет: 90,
  сто: 100, стоте: 100, двеста: 200, двестате: 200, триста: 300, тристате: 300, четиристотин: 400, петстотин: 500, шестстотин: 600,
  седемстотин: 700, осемстотин: 800, деветстотин: 900, хиляда: 1000, хиляди: 1000, хилядата: 1000, хилядите: 1000, половин: 0.5,
};
const numOf = w => (/^\d+$/.test(w) ? +w : NUM[w.toLowerCase()]);
/** The number written before token j (and „… и половина“ after it). Returns { n, from, to } or null. */
const METAL = /^(сребърн|златн|медн|железн|бронзов)/i;                // „четиристотин сребърни сикъла“
function numberBefore(toks, j) {
  let i = j - 1;
  if (i >= 0 && METAL.test(toks[i]?.w || '')) i--;
  const words = [];
  while (i >= 0) {
    const w = toks[i]?.w || '';
    if (numOf(w) != null) { words.unshift(w); i--; continue; }
    if (/^и$/i.test(w) && i > 0 && numOf(toks[i - 1]?.w || '') != null && words.length) { i--; continue; }
    break;
  }
  if (!words.length) return null;
  let total = 0, cur = 0;
  for (const w of words) {
    const v = numOf(w);
    if (v === 1000) { total += (cur || 1) * 1000; cur = 0; }
    else if (v === 0.5 && words.length === 1) cur = 0.5;
    else cur += v;
  }
  return { n: total + cur, from: i + 1 };
}
/** The number written before token j („триста лакътя“, „две или три мери“, „… и половина“). Returns { n, lo?, from, to } or null. */
export function countAt(toks, j) {
  const a = numberBefore(toks, j);
  let n = a ? a.n : null, from = a ? a.from : j, lo = null;
  if (a && /^или$/i.test(toks[a.from - 1]?.w || '')) {              // „две или три мери“
    const b = numberBefore(toks, a.from - 1);
    if (b && b.n < a.n) { lo = b.n; from = b.from; }
  }
  let to = j;
  if (/^и$/i.test(toks[j + 1]?.w || '') && /^половина$/i.test(toks[j + 2]?.w || '')) { n = (n ?? 1) + 0.5; to = j + 2; }
  return n == null ? null : { n, lo, from, to };
}

// ---------- clickable references inside a note („Мт. 20:2“, „Ез. 40:5“)
const REF = /((?:[1-4] )?[А-Я][а-я]*\.?(?: [А-Я][а-я]*\.)?) (\d+):(\d+)(?:[–-](\d+))?/g;
export function linkNote(text, esc) {
  let out = '', last = 0;
  for (const m of text.matchAll(REF)) {
    let code = bookFromAbbr(m[1]), at = m.index;
    if (!code) {                                                     // „В Рим. 9:4“: the first word is not part of the book
      const cut = m[1].indexOf(' ') + 1;
      code = cut && bookFromAbbr(m[1].slice(cut));
      if (!code) continue;
      at += cut;
    }
    const end = m.index + m[0].length;
    out += esc(text.slice(last, at)) + `<a class="ref-link" data-go="${esc(JSON.stringify({ b: code, c: +m[2], v: +m[3] }))}">${esc(text.slice(at, end))}</a>`;
    last = end;
  }
  return out + esc(text.slice(last));
}

export function createRealia(getJSON) {
  let data = null;
  const load = () => data || (data = getJSON('data/realia.json'));
  const pack = (bi, c, v) => (bi << 16) | (c << 8) | v;

  /** units that apply to this key in this verse */
  async function unitsFor(key, bi, c, v) {
    const D = await load();
    const id = pack(bi, c, v);
    return (D.byKey[key] || []).map(u => D.units.find(x => x.id === u)).filter(u => u && (!u.r || u.r.includes(id)));
  }
  /** the object this word or verse is about (building instructions, or the word that names it) */
  async function objectFor(key, bi, c, v) {
    const D = await load();
    const id = pack(bi, c, v);
    return D.objects.find(o => o.build.some(([a, b]) => id >= a && id <= b)) ||
      D.objects.find(o => o.keys.some(([k]) => k === key || k === key.replace(/[A-Z]$/, '')) && o.m.includes(id)) || null;
  }
  const wages = (D, den) => [den * D.wage.dayMin, den * D.wage.dayAvg];

  /** „1 лакът ≈ 44,5 см“ */
  function oneLine(u) {
    const range = (f, lo, hi) => (lo != null && hi != null && hi !== lo ? ` <small>(оценките: ${f(lo)} – ${f(hi)})</small>` : '');
    if (u.m) return `1 ${u.bg} ≈ <b>${fmtLen(u.m)}</b>${range(fmtLen, u.lo, u.hi)}`;
    if (u.l) return `1 ${u.bg} ≈ <b>${fmtVol(u.l)}</b>${range(fmtVol, u.lo, u.hi)}`;
    if (u.kg && u.cat === 'weight') return `1 ${u.bg} ≈ <b>${fmtKg(u.kg)}</b>${range(fmtKg, u.lo, u.hi)}`;
    if (u.kg && u.gold) return `1 ${u.bg} ≈ <b>${fmtKg(u.kg)} злато</b>`;
    return '';
  }
  function moneyLine(D, u, n = 1, label = null) {
    if (u.den == null) return '';
    const [a, b] = wages(D, u.den * n);
    const days = u.den * n;
    const dTxt = days >= 1 ? `${fmtNum(days, days < 10 ? 1 : 0)} ${plural(Math.round(days), 'надница', 'надници')}` : `1/${Math.round(1 / days)} от надницата`;
    return `<div class="un-money">${label || `1 ${u.bg}`} ≈ <b>${dTxt}</b> ≈ <b>${fmtEur(a)} – ${fmtEur(b)}</b> <small>днес</small></div>`;
  }
  function silverLine(D, u, kgTotal, label) {
    const den = kgTotal / 0.0038;
    const [a, b] = wages(D, den);
    return `<div class="un-money">${label}${/сребр|сребър/i.test(label) ? '' : ' сребро'} ≈ <b>${fmtNum(den, den < 10 ? 1 : 0)} ${plural(Math.round(den), 'надница', 'надници')}</b> ≈ <b>${fmtEur(a)} – ${fmtEur(b)}</b> <small>днес</small></div>`;
  }
  function imgHtml(D, id, esc) {
    const im = D.images[id];
    if (!im) return '';
    return `<figure class="un-fig"><div class="un-imgs">${im.files.map(f => `<img src="data/img/realia/${esc(f)}" alt="${esc(im.text)}" loading="lazy" decoding="async">`).join('')}</div>` +
      `<figcaption>${esc(im.text)} <span class="credit">Снимка: ${im.credit.map(c => `<a href="${esc(c.u)}" target="_blank" rel="noopener">${esc(c.a)}</a>, ${esc(c.l)}`).join('; ')} (Wikimedia Commons)</span></figcaption></figure>`;
  }

  const credit = (im, esc) => `<span class="credit">Снимка: <a href="${esc(im.u)}" target="_blank" rel="noopener">${esc(im.a)}</a>, ${esc(im.l)} (Wikimedia Commons)</span>`;
  /** the pictures of a precious stone; the tag says whether it is what the ancients probably meant or what has the name today */
  const TAG = { then: 'вероятно тогава', now: 'днес с това име' };
  const stoneImgs = (s, esc, list = s.imgs) => `<div class="gm-imgs">${list.map(im => `<figure class="gm-fig"><img src="data/img/realia/${esc(im.f)}" alt="${esc(im.text)}" loading="lazy" decoding="async">` +
    `<figcaption>${s.imgs.length > 1 || im.tag === 'now' ? `<b class="gm-tag gm-${im.tag}">${TAG[im.tag]}</b> ` : ''}${esc(im.text)} ${credit(im, esc)}</figcaption></figure>`).join('')}</div>`;
  /** the stone this word names in this verse */
  async function stoneFor(key, bi, c, v) {
    const D = await load();
    return (D.stones || []).find(s => s.words.some(w => w.k === key) && s.r.includes(pack(bi, c, v))) || null;
  }
  const stoneHtml = (s, esc) => `<section class="pw-sec pw-gem"><h3>Как изглежда камъкът</h3>${stoneImgs(s, esc)}<p class="un-note">${linkNote(s.note, esc)}</p>` +
    (s.sure ? `<p class="gm-sure"><b>Не е сигурно:</b> ${linkNote(s.sure, esc)}</p>` : '') +
    `<button class="btn ana-btn" data-realia="stones" data-realia-id="${esc(s.id)}">Всички скъпоценни камъни</button></section>`;

  /** popup section for a measure / coin; toks + j: the Veren words of the verse and the token of this word */
  async function unitHtml(u, { toks, j, verseText, esc, key }) {
    const D = await load();
    const money = u.cat === 'money';
    let html = `<section class="pw-sec pw-unit"><h3>${money ? 'Пари – колко е днес' : 'Мярка – колко е днес'}</h3>`;
    const cnt = j != null && toks ? countAt(toks, j) : null;
    const phrase = cnt ? toks.slice(cnt.from, cnt.to + 1).map(t => t.w).join(' ') : null;
    const S = /сребр|сребър/i, G = /злат/i;
    const silver = S.test(verseText || '') && !G.test(verseText || '');
    const gold = G.test(verseText || '') && !S.test(verseText || '');
    if (cnt && cnt.n !== 1) {
      const n = cnt.n;
      const both = (f, x) => (cnt.lo != null ? `${f(x * cnt.lo)} – ${f(x * n)}` : f(x * n));
      if (u.m) html += `<div class="un-big">${esc(phrase)} ≈ ${both(fmtLen, u.m)}</div>`;
      else if (u.l) html += `<div class="un-big">${esc(phrase)} ≈ ${both(fmtVol, u.l)}</div>`;
      else if (u.kg && !money) html += `<div class="un-big">${esc(phrase)} ≈ ${both(fmtKg, u.kg)}${gold ? ' злато' : silver ? ' сребро' : ''}</div>`;
      if (money && u.den != null) html += moneyLine(D, u, n, `<b>${esc(phrase)}</b>`);
      else if (u.silverDen && silver) html += silverLine(D, u, u.kg * n, `<b>${esc(phrase)}</b>`);
    }
    const one = oneLine(u);
    if (one) html += `<div class="un-one">${one}</div>`;
    if (money) html += moneyLine(D, u);
    else if (u.silverDen && silver && !(cnt && cnt.n !== 1)) html += silverLine(D, u, u.kg, `1 ${u.bg}`);
    if (gold && u.cat === 'weight') html += `<p class="un-note">Тук става дума за злато: стойността му в надници зависи от съотношението злато : сребро, което се е менило (около 1 : 13 в персийско време).</p>`;
    html += `<p class="un-note">${linkNote(u.note, esc)}</p>`;
    if (u.keyNote?.[key]) html += `<p class="un-note">${linkNote(u.keyNote[key], esc)}</p>`;
    if (money || u.silverDen) html += `<p class="un-src">Надница ≈ ${fmtEur(D.wage.dayMin)} – ${fmtEur(D.wage.dayAvg)}: ${esc(D.wage.src)}. Сравнението е приблизително – цените тогава и днес не се съпоставят точно.</p>`;
    if (u.img) html += imgHtml(D, u.img, esc);
    if (u.img2) html += imgHtml(D, u.img2, esc);
    html += `<button class="btn ana-btn" data-realia="units" data-realia-id="${esc(u.id)}">Всички мерки и пари</button></section>`;
    return html;
  }

  return { load, unitsFor, objectFor, stoneFor, stoneHtml, stoneImgs, unitHtml, oneLine, moneyLine, imgHtml, wages };
}
