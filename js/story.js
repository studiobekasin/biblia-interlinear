// „Артефакти → Чертежи“: the objects of the Bible in order of time. Scrolling builds the tabernacle
// and then Solomon's temple in 3D, one object after another; every object in the model can be clicked.
// The text of each object, its measures, verses and drawing stand beside the model, so the page is
// complete without 3D as well (old devices, screen readers).
import { linkNote, fmtLen, fmtNum } from './realia.js';
import { zoomHtml } from './icons.js';

const CUBIT = 0.445;

/**
 * S: story.json, D: realia.json
 * api: { esc, refGo(packed), refShort(packed), tesOf(packed), drawObject(o, esc) }
 */
export function storyHtml(S, D, api) {
  const { esc, refGo, refShort, tesOf, drawObject } = api;
  const chip = (id, v1) => `<button class="bchip" data-go="${refGo(id)}">${esc(refShort(id))}${v1 && v1 !== (id & 255) ? '–' + v1 : ''}</button>`;
  const chips = refs => `<div class="mi-refs st-refs">${refs.map(([a, b]) => chip(a, b)).join('')}</div>`;
  const word = x => `<button class="st-word" data-word-pick="${esc(x.key)}" title="Всичко за тази еврейска дума"><bdi class="he" lang="he" dir="rtl">${esc(x.l)}</bdi> <i>${esc(x.x)}</i></button>`;
  const dims = list => `<table class="rl-dims">${list.map(([n, c]) => `<tr><th>${esc(n)}</th><td>${fmtNum(c, 2)} ${c === 1 ? 'лакът' : 'лакътя'}</td><td>≈ ${fmtLen(c * CUBIT)}</td></tr>`).join('')}</table>`;
  const drawing = o => {
    const ot = o.m.filter(r => tesOf(r) === 'OT').length, nt = o.m.length - ot;
    return `<details class="st-draw"><summary>Чертеж с мерките</summary><div class="rl-draw">${drawObject(o, esc)}</div><p class="rl-onote">${linkNote(o.note, esc)}</p></details>` +
      `<details class="rl-ment"><summary>Споменава се в ${o.m.length} ${o.m.length === 1 ? 'стих' : 'стиха'}${ot && nt ? ` (Стар завет ${ot}, Нов завет ${nt})` : ''}</summary><div class="mi-refs">${o.m.map(r => chip(r)).join('')}</div></details>`;
  };
  const steps = S.steps.map((s, i) => {
    const o = s.obj && D.objects.find(x => x.id === s.obj), size = s.dims || (o?.dims.length ? o.dims : null);
    const head = i === 0 || S.steps[i - 1].era !== s.era ? `<header class="st-era" id="st-era-${s.era}"><h3>${esc(S.eras[s.era].bg)}</h3><p>${esc(S.eras[s.era].when)}</p></header>` : '';
    const n = S.steps.slice(0, i + 1).filter(x => x.era === s.era).length, all = S.steps.filter(x => x.era === s.era).length;
    return `${head}<article class="st-step" data-st="${i}" data-rl-anchor="${s.id}"><p class="st-no">${esc(S.eras[s.era].bg)} · ${n} от ${all}</p>` +
      `<h4 class="st-name">${esc(s.bg)}</h4>${word(s)}` +
      (s.place ? `<p class="st-place"><b>Къде:</b> ${linkNote(s.place, esc)}</p>` : '') +
      `<p class="st-text">${linkNote(s.text, esc)}</p>${size ? dims(size) : ''}` +
      (s.parts ? `<ul class="st-parts" aria-label="Части">${s.parts.map(p => `<li class="st-part" data-st-part="${p.id}"><button class="st-pbtn" data-st-pick="${p.id}" aria-expanded="false"><b>${esc(p.bg)}</b><bdi class="he" lang="he" dir="rtl">${esc(p.l)}</bdi></button><div class="st-pbody" hidden><p>${linkNote(p.text, esc)}</p>${word(p)}${chips(p.refs)}${p.id === 'stones' ? '<button class="btn ana-btn" data-realia="stones">Снимки на камъните</button>' : ''}</div></li>`).join('')}</ul>` : '') +
      (s.sure ? `<p class="st-sure"><b>Не е казано или не е сигурно:</b> ${linkNote(s.sure, esc)}</p>` : '') +
      `<p class="st-lab">Къде е описано</p>${chips(s.refs)}${o ? drawing(o) : ''}</article>`;
  }).join('');
  return `<p class="ana-note">Предметите, които Библията описва, по реда на времето. Превъртайте: моделът се сглобява и всеки предмет идва на мястото си. Натиснете кой да е предмет, за да прочетете за него; завъртате с влачене. Мерките са от текста (1 лакът ≈ 44,5 см); където текстът мълчи, моделът е примерен и това е отбелязано.</p>` +
    `<div class="st" id="story"><div class="st-stage" id="stStage"><canvas aria-hidden="true"></canvas><div class="st-dots" id="stDots"></div><div class="st-tag" id="stTag" hidden></div>` +
    `<div class="st-cap" id="stCap" aria-live="polite"></div>${zoomHtml('stz', ['in', 'out', 'fit'], 'Отначало')}` +
    `<nav class="st-eras seg subnav minor" aria-label="Време">${Object.entries(S.eras).map(([k, e]) => `<button data-st-era="${k}">${esc(k === 'noah' ? 'Ной' : k === 'tab' ? 'Скинията' : 'Храмът')}</button>`).join('')}</nav>` +
    `<div class="st-bar"><i id="stBar"></i></div><p class="st-wait" id="stWait">Зареждам 3D модела …</p></div><div class="st-steps">${steps}</div></div>`;
}

/** Brings the story to life. root: the element holding the html, scroller: what scrolls. Returns { go(id), dispose() } */
export function bindStory(root, scroller, S) {
  const $ = q => root.querySelector(q), stage = $('#stStage'), dots = $('#stDots'), tag = $('#stTag'), cap = $('#stCap');
  const arts = [...root.querySelectorAll('.st-step')], nameOf = new Map(), stepOf = new Map();
  S.steps.forEach((s, i) => { nameOf.set(s.id, s); stepOf.set(s.id, i); for (const p of s.parts || []) { nameOf.set(p.id, p); stepOf.set(p.id, i); } });
  let view = null, cur = -1, sel = null, dead = false;
  const label = x => `<b>${x.bg}</b> <bdi class="he" lang="he" dir="rtl">${x.l}</bdi>`;

  /** which step is being read: whole numbers while a card passes the reading line, fractions between two cards */
  function place() {
    const box = scroller.getBoundingClientRect(), st = stage.getBoundingClientRect(), beside = st.width < box.width * .8;
    const line = beside ? box.top + box.height * .5 : st.bottom + (box.bottom - st.bottom) * .42;
    let i = 0; while (i < arts.length - 1 && arts[i + 1].getBoundingClientRect().top <= line) i++;
    const r = arts[i].getBoundingClientRect();
    if (line <= r.bottom || i === arts.length - 1) return { i, p: i, open: Math.max(0, Math.min(1, (line - r.top) / Math.min(r.height * .5, 260))) };
    const next = arts[i + 1].getBoundingClientRect();
    return { i, p: i + (line - r.bottom) / Math.max(1, next.top - r.bottom), open: 1 };
  }
  function read() {
    if (dead) return;
    root.style.setProperty('--sth', scroller.clientHeight + 'px');
    const at = place(), now = Math.round(at.p);
    view?.set(at.p, now === at.i ? at.open : 0);
    $('#stBar').style.width = (at.p / (arts.length - 1) * 100).toFixed(1) + '%';
    if (now === cur) return;
    cur = now;
    if (sel && stepOf.get(sel) !== cur) pick(null);
    const s = S.steps[cur];
    arts.forEach((a, i) => a.classList.toggle('on', i === cur));
    cap.innerHTML = label(s);
    root.querySelectorAll('[data-st-era]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.stEra === s.era)));
    dots.innerHTML = (s.parts || []).map(p => `<button class="st-dot" data-st-pick="${p.id}" data-dot="${p.id}" hidden><span>${p.bg}</span></button>`).join('');
  }
  function pick(id) {
    sel = id;
    root.querySelectorAll('.st-part').forEach(li => { const on = li.dataset.stPart === id; li.classList.toggle('on', on); li.querySelector('.st-pbody').hidden = !on; li.querySelector('.st-pbtn').setAttribute('aria-expanded', String(on)); });
    dots.querySelectorAll('.st-dot').forEach(b => b.classList.toggle('on', b.dataset.dot === id));
    view?.focus(id);
  }
  // the app's own setting „Анимации“ decides, as everywhere else in the app
  const still = () => document.documentElement.dataset.motion === 'off';
  // ---------- scrolling glides: the wheel, the buttons and the chosen objects all move the page through here
  const roll = { raf: 0, last: 0, y: 0, to: 0, from: 0, t: 0, ms: 0, then: null };
  function stop() { cancelAnimationFrame(roll.raf); roll.raf = 0; roll.then = null; }
  function turn(now) {
    const dt = Math.min(.12, (now - roll.last) / 1000); roll.last = now;
    let end;
    if (roll.ms) { roll.t += dt * 1000; const k = Math.min(1, roll.t / roll.ms), s = k < .5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2; roll.y = roll.from + (roll.to - roll.from) * s; end = k === 1; }
    else { roll.y += (roll.to - roll.y) * (1 - Math.exp(-dt * 8)); end = Math.abs(roll.to - roll.y) < .6; }
    if (end) roll.y = roll.to;
    scroller.scrollTop = roll.y;
    if (end) { const f = roll.then; roll.raf = 0; roll.then = null; f?.(); } else roll.raf = requestAnimationFrame(turn);
  }
  function start(to, ms) {
    roll.to = Math.max(0, Math.min(scroller.scrollHeight - scroller.clientHeight, to)); roll.ms = ms; roll.t = 0;
    if (!roll.raf) { roll.y = scroller.scrollTop; roll.last = performance.now(); roll.raf = requestAnimationFrame(turn); }
    roll.from = roll.y;
  }
  /** glides to a place; a longer way takes longer, so that what passes by can be seen */
  function glideTo(to, then = null, jump = false) {
    if (jump || still()) { stop(); scroller.scrollTop = to; read(); then?.(); return; }
    start(to, Math.min(3200, 520 + Math.abs(to - scroller.scrollTop) / scroller.clientHeight * 130)); roll.then = then;
  }
  // a wheel with notches jumps a whole notch at a time; a touchpad or a finger is smooth by itself
  function wheel(e) {
    if (e.ctrlKey || e.shiftKey || still() || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
    if (e.deltaMode === 0 && Math.abs(e.deltaY) < 50) { stop(); return; }
    e.preventDefault();
    const base = roll.raf && !roll.ms ? roll.to : scroller.scrollTop;
    roll.then = null; start(base + e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? scroller.clientHeight : 1), 0);
  }
  /** shows an object or one of its parts: scrolls to its card and lights it up in the model */
  function go(id, { jump = false } = {}) {
    const i = stepOf.get(id); if (i == null) return;
    const part = S.steps[i].id !== id, a = arts[i], box = scroller.getBoundingClientRect(), st = stage.getBoundingClientRect(), beside = st.width < box.width * .8;
    const show = () => { if (dead) return; pick(part ? id : null); if (part) { const li = root.querySelector(`[data-st-part="${id}"]`), r = li.getBoundingClientRect(), from = beside ? box.top : stage.getBoundingClientRect().bottom; if (r.top < from + 8 || r.bottom > box.bottom - 8) glideTo(scroller.scrollTop + r.top - from - (box.bottom - from) * .3); } };
    if (i === cur && part) { show(); return; }
    pick(null);
    const r = a.getBoundingClientRect(), top = beside ? box.top + Math.max(16, (box.height - r.height) / 2) : Math.min(st.bottom, box.top + st.height) + 10;
    glideTo(scroller.scrollTop + r.top - top, show, jump);
  }
  function click(e) {
    const p = e.target.closest('[data-st-pick]'); if (p) { const id = p.dataset.stPick; if (sel === id) pick(null); else go(id); return; }
    const z = e.target.closest('[data-stz]'); if (z) { if (z.dataset.stz === 'fit') { pick(null); view?.whole(); } else view?.zoom(z.dataset.stz === 'in' ? .72 : 1.38); return; }
    const er = e.target.closest('[data-st-era]'); if (er) go(S.steps.find(s => s.era === er.dataset.stEra).id);
  }
  const showTag = (html, x, y) => { tag.hidden = !html; if (html) { tag.innerHTML = html; const w = stage.clientWidth; tag.style.left = Math.max(70, Math.min(w - 70, x)) + 'px'; tag.style.top = Math.max(34, y) + 'px'; } };
  const fail = () => { stage.classList.add('st-no3d'); $('#stWait').textContent = 'Това устройство не показва 3D. Описанията, мерките и чертежите са тук отдолу.'; $('#stWait').hidden = false; };
  let tagTimer = 0;
  const on = {
    pick(h, x, y) { if (h.tip) { showTag(h.tip, x, y); clearTimeout(tagTimer); tagTimer = setTimeout(() => showTag(null), 1800); return; } showTag(label(nameOf.get(h.id)), x, y); clearTimeout(tagTimer); tagTimer = setTimeout(() => showTag(null), 1800); go(h.id); },
    hover(h, x, y) { clearTimeout(tagTimer); showTag(h ? (h.tip || label(nameOf.get(h.id))) : null, x, y); },
    frame(ps) { for (const b of dots.children) { const p = ps.find(q => q.id === b.dataset.dot); b.hidden = !p?.in; if (p) b.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)`; } },
    lost: fail,
  };
  scroller.addEventListener('wheel', wheel, { passive: false }); scroller.addEventListener('pointerdown', stop); scroller.addEventListener('touchstart', stop, { passive: true }); scroller.addEventListener('keydown', stop);
  scroller.addEventListener('scroll', read, { passive: true }); addEventListener('resize', read); root.addEventListener('click', click);
  read();
  const loaded = import('./story3d.js').then(m => {
    if (dead) return;
    if (!m.webgl()) { fail(); return; }
    view = m.createStage(stage, S.steps, on); $('#stWait').hidden = true; read(); if (sel) view.focus(sel);
  }).catch(e => { console.error(e); if (!dead) fail(); });
  return { go, loaded, at: () => S.steps[Math.max(0, cur)].id, view: () => view, dispose() { dead = true; stop(); clearTimeout(tagTimer); scroller.removeEventListener('wheel', wheel); scroller.removeEventListener('pointerdown', stop); scroller.removeEventListener('touchstart', stop); scroller.removeEventListener('keydown', stop); scroller.removeEventListener('scroll', read); removeEventListener('resize', read); root.removeEventListener('click', click); view?.dispose(); view = null; } };
}
