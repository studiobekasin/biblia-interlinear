// Родословие: who is whose child, and how old the parent was at the birth – where the Bible says so.
// Data: data/geo/tree.json (tools/tree.mjs). A tree that opens step by step, plus a card for the chosen person.
import { createTreeGraph } from './treegraph.js';

export function createTree({ $, esc, body, G, refShort, refGo }) {
  let T = null, kids = null, S = null, graph = null;
  const P = i => T.people[i];

  async function load() {
    if (T) return;
    T = await G.tree();
    kids = new Map();
    T.people.forEach((p, i) => { for (const x of new Set([p.f, p.m])) if (x != null) { if (!kids.has(x)) kids.set(x, []); kids.get(x).push(i); } });
    // in the order in which the text first names them
    for (const l of kids.values()) l.sort((a, b) => (P(a).r ?? 1e9) - (P(b).r ?? 1e9) || a - b);
    T.onLine = new Set(T.line);
    S = { root: T.start.adam, open: new Set(T.line.slice(0, 11)), sel: T.start.adam, view: 'list' };
  }
  // a mother with a known husband in the tree would show her children twice: they stand under the father
  const childrenOf = i => (kids.get(i) || []).filter(k => P(k).f === i || P(k).f == null);
  const years = n => `${n} ${n === 1 ? 'година' : 'години'}`;
  const link = r => (r == null ? '' : `<a data-go="${refGo(r)}">${esc(refShort(r))}</a>`);
  const name = (i, cls = '') => `<button class="link ${cls}" data-tr-sel="${i}">${esc(P(i).bg)}</button>`;
  const ageBadge = a => (a ? `<span class="tr-age${a[2] ? ' est' : ''}" title="${a[2] ? 'изчислено от текста' : 'казано в текста'}">${a[2] ? '≈ ' : ''}${a[0]} г.</span>` : '');

  function countAll(i) { let n = 0; const q = [i], seen = new Set(q); while (q.length) for (const k of childrenOf(q.pop())) if (!seen.has(k)) { seen.add(k); n++; q.push(k); } return n; }

  function node(i, depth) {
    const p = P(i), ch = childrenOf(i), open = S.open.has(i) && ch.length;
    return `<li class="tr-n${T.onLine.has(i) ? ' line' : ''}" role="treeitem"${ch.length ? ` aria-expanded="${!!open}"` : ''}>
      <div class="tr-row${S.sel === i || (S.at === i && standsAt(S.sel) === i) ? ' sel' : ''}" data-tr-i="${i}">
        ${ch.length ? `<button class="tr-t" data-tr-toggle="${i}" aria-label="${open ? 'Затвори' : 'Отвори'}: ${esc(p.bg)}">${open ? '−' : '+'}</button>` : '<span class="tr-t none"></span>'}
        <button class="tr-name ${p.sx}" data-tr-sel="${i}">${esc(p.bg)}</button>
        ${depth && p.fa ? `<span class="tr-born">баща му: ${ageBadge(p.fa)}</span>`.replace('баща му', p.sx === 'f' ? 'баща ѝ' : 'баща му') : ''}
        ${ch.length && !open ? `<small>${ch.length} ${ch.length === 1 ? 'дете' : 'деца'}</small>` : ''}
      </div>${open ? `<ul role="group">${ch.map(k => node(k, depth + 1)).join('')}</ul>` : ''}</li>`;
  }

  function card() {
    const i = S.sel, p = P(i), rows = [];
    const parent = (x, a, t) => (x == null ? '' : `<div class="pf"><b>${t}:</b> ${name(x)}${a ? ` – на ${ageBadge(a)} при раждането ${link(a[1])}` : ' <small>– възрастта при раждането не е посочена</small>'}${a?.[3] ? `<p class="pf-note">${esc(a[3])}</p>` : ''}</div>`);
    rows.push(parent(p.f, p.fa, 'Баща'), parent(p.m, p.ma, 'Майка'));
    if (p.f != null && p.fr != null) rows.push(`<div class="pf"><b>Къде пише:</b> ${link(p.fr)}</div>`);
    if (p.w?.length) rows.push(`<div class="pf"><b>${p.sx === 'f' ? (p.w.length > 1 ? 'Мъже' : 'Мъж') : p.w.length > 1 ? 'Жени' : 'Жена'}:</b> ${p.w.map(x => name(x)).join(', ')}</div>`);
    if (p.l) rows.push(`<div class="pf"><b>Живот:</b> ${years(p.l[0])} ${link(p.l[1])}${p.l[2] ? ` <small>${esc(p.l[2])}</small>` : ''}</div>`);
    if (p.r != null) rows.push(`<div class="pf"><b>Първо споменаване:</b> ${link(p.r)} <small>· общо ${p.n} ${p.n === 1 ? 'стих' : 'стиха'}</small></div>`);
    const ch = kids.get(i) || [], up = [];
    for (let x = p.f; x != null; x = P(x).f) up.unshift(x);
    const at = standsAt(i);
    return `<h3 class="mi-h">${esc(p.bg)}</h3>${at !== i ? `<p class="pf-note">В дървото е показан${p.sx === 'f' ? 'а' : ''} при ${esc(P(at).bg)}.</p>` : ''}${rows.join('')}${p.note ? `<p class="pf-note">${esc(p.note)}</p>` : ''}
      ${ch.length ? `<h4>Деца (${ch.length})</h4><table class="tr-kids"><thead><tr><th>Име</th><th>${p.sx === 'f' ? 'Тя' : 'Той'} е бил${p.sx === 'f' ? 'а' : ''} на</th><th>Стих</th></tr></thead><tbody>${ch.map(k => {
    const a = P(k).f === i ? P(k).fa : P(k).ma, other = P(k).f === i ? P(k).m : null;
    return `<tr><td>${name(k)}${other != null ? ` <small>от ${esc(P(other).bg)}</small>` : ''}</td><td>${a ? ageBadge(a) : '<small>не е посочено</small>'}</td><td>${link(a ? a[1] : P(k).f === i ? P(k).fr : P(k).r)}</td></tr>`;
  }).join('')}</tbody></table>` : '<p class="mi-sub">Не са назовани деца.</p>'}
      ${up.length ? `<h4>Път нагоре</h4><p class="tr-up">${up.map(x => name(x)).join(' › ')} › <b>${esc(p.bg)}</b></p>` : ''}
      ${ch.length && S.root !== i ? `<button class="btn sm" data-tr-root="${i}">Покажи дървото от ${esc(p.bg)}</button>` : ''}`;
  }

  // the line from Adam to Jesus, with the father's age at each birth
  const lineHtml = () => `<ol class="tr-line">${T.line.map((i, n) => `<li>${name(i)}${n && P(i).fa ? ` <small>баща му на</small> ${ageBadge(P(i).fa)} ${link(P(i).fa[1])}` : n ? ' <small>възрастта на баща му не е посочена</small>' : ''}</li>`).join('')}</ol>`;

  const counts = new Map();
  const countOf = i => { if (!counts.has(i)) counts.set(i, countAll(i)); return counts.get(i); };

  // cam: what the growing tree should show after the change ('fit', 'focus'); the list ignores it
  function draw(cam) {
    const asGraph = S.view === 'graph';
    $('.tr-box').classList.toggle('graph', asGraph);
    if (asGraph) {
      if (!graph) {
        $('#trTree').innerHTML = '';
        graph = createTreeGraph($('#trTree'), { person: P, childrenOf, count: countOf, onLine: i => T.onLine.has(i), beside: i => (S.sel !== i && standsAt(S.sel) === i ? P(S.sel) : null), state: S, changed: side });
      }
      graph.render(cam);
    } else {
      graph?.destroy(); graph = null;
      $('#trTree').innerHTML = `<ul role="tree" aria-label="Родословие от ${esc(P(S.root).bg)}">${node(S.root, 0)}</ul>`;
    }
    side();
  }
  // everything around the tree: the card, the buttons above it, the count
  function side() {
    const starts = [['adam', 'Адам'], ['noah', 'Ной'], ['abraham', 'Авраам'], ['jacob', 'Яков'], ['levi', 'Леви'], ['david', 'Давид']];
    $('#trCard').innerHTML = card();
    const isG = S.view === 'graph';
    $('#trStarts').innerHTML = `<button class="tchip tr-view${isG ? ' on' : ''}" data-tr-view aria-pressed="${isG}" title="${isG ? 'Обратно към списъка' : 'Покажи родословието като растящо дърво'}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22V11"/><path d="M12 15C12 11 6 12 5 6"/><path d="M12 13c0-4 6-3 7-8"/><path d="M12 11V3"/></svg>${isG ? 'Списък' : 'Растящо дърво'}</button>` + starts.map(([k, t]) => `<button class="tchip${S.root === T.start[k] ? ' on' : ''}" data-tr-root="${T.start[k]}">${t}</button>`).join('') +
      `<button class="tchip" data-tr-jesus>Пътят Адам → Иисус</button>`;
    $('#trCount').textContent = `${P(S.root).bg}: ${countAll(S.root)} назовани потомци в дървото`;
  }

  // a wife whose own parents are not named stands in the tree beside her husband (Ruth → Boaz)
  const standsAt = i => (P(i).f != null || P(i).m != null || childrenOf(i).length ? i : (P(i).w || []).find(x => P(x).f != null || childrenOf(x).length) ?? (kids.get(i) || [])[0] ?? i);
  // open the way down to a person and select them
  function reveal(i) {
    const up = [], at = standsAt(i);
    for (let x = at; x != null; x = P(x).f ?? P(x).m) up.unshift(x);
    if (!up.includes(S.root)) S.root = up[0];
    up.slice(0, -1).forEach(x => S.open.add(x));
    S.sel = i; S.at = at;
    draw('focus');
    $('#trTree .tr-row.sel')?.scrollIntoView({ block: 'center', inline: 'nearest' });
  }

  async function open(opts = {}, still = () => true) {
    body.innerHTML = '<div class="loading">Зареждане…</div>';
    await load();
    if (!still()) return;
    const total = T.people.filter(p => p.f != null || p.m != null).length;
    graph?.destroy(); graph = null;
    if (opts?.graph && S.view !== 'graph') { S.listOpen = new Set(S.open); S.view = 'graph'; }
    if (opts?.graph) S.open = new Set();   // only the way to this person, not everything opened before
    body.innerHTML = `<section class="tr">
      <p class="vs-what">Кой чие дете е: натиснете <b>+</b>, за да отворите децата, или име – за родителите, децата и възрастта. <span class="tr-age">130 г.</span> е казано в текста, <span class="tr-age est">≈ 91 г.</span> е изчислено от други числа в текста. За повечето хора Библията не дава възраст – тогава пише „не е посочено“.</p>
      <div class="map-bar"><div class="conc-in map-search"><input id="trQ" type="search" spellcheck="false" autocomplete="off" placeholder="Търси човек – Авраам, Рут, Давид…" aria-label="Търси човек"><div class="conc-sug" id="trSug" role="listbox" hidden></div></div></div>
      <div class="tchips" id="trStarts"></div>
      <div class="map-grid tr-grid"><div class="tr-box" ><p class="mi-sub" id="trCount"></p><div id="trTree"></div></div><aside class="map-info tr-card" id="trCard" aria-live="polite"></aside></div>
      <details class="top-table" id="trLine"><summary>Линията от Адам до Иисус (Бит. 5; 11; 1 Лет. 1–3; Мт. 1) с възрастта на всеки баща</summary>${lineHtml()}</details>
      <p class="ana-note">${total} души с назован родител. Семейните връзки са от Theographic Bible Metadata (CC BY-SA 4.0), прегледани и на места поправени; възрастите са взети пряко от стиховете на Верен. „Син“ в Библията понякога значи и потомък, а двете родословия на Иисус (Мт. 1 и Лк. 3) се различават след Давид – тук е редът на Матей.</p></section>`;
    if (opts?.person != null) { reveal(opts.person); if (S.view === 'graph') { childrenOf(S.at).length && S.open.add(S.at); graph.render('focus'); } } else draw('fit');
    const q = $('#trQ'), sug = $('#trSug');
    q.oninput = () => {
      const t = q.value.trim().toLowerCase();
      if (!t) { sug.hidden = true; return; }
      const hits = T.people.map((p, i) => [p, i]).filter(([p]) => p.bg.toLowerCase().includes(t)).sort((a, b) => b[0].bg.toLowerCase().startsWith(t) - a[0].bg.toLowerCase().startsWith(t) || b[0].n - a[0].n).slice(0, 14);
      sug.innerHTML = hits.length ? hits.map(([p, i]) => `<button type="button" data-tr-find="${i}"><span>${esc(p.bg)}${p.f != null ? ` <small>${p.sx === 'f' ? 'дъщеря' : 'син'} на ${esc(P(p.f).bg)}</small>` : ''}</span> <b>${p.r != null ? esc(refShort(p.r)) : ''}</b></button>`).join('') : '<p class="cs-none">Няма такъв човек в дървото.</p>';
      sug.hidden = false;
    };
    q.onkeydown = e => { if (e.key === 'Escape') { e.stopPropagation(); sug.hidden = true; } if (e.key === 'Enter') { e.preventDefault(); sug.querySelector('button')?.click(); } if (e.key === 'ArrowDown') { e.preventDefault(); sug.querySelector('button')?.focus(); } };
  }

  function click(e) {
    const el = e.target.closest('[data-tr-toggle], [data-tr-sel], [data-tr-root], [data-tr-find], [data-tr-jesus], [data-tr-view]');
    if (!el) return false;
    const d = el.dataset;
    graph?.settle();
    if ('trView' in d) {
      // the growing tree opens everything; the list keeps the branches the reader had open
      if (S.view === 'graph') { S.view = 'list'; if (S.listOpen) S.open = S.listOpen; } else { S.view = 'graph'; S.listOpen = new Set(S.open); }
      draw('fit');
      graph?.grow();
      $('[data-tr-view]')?.focus({ preventScroll: true });
    } else if (d.trToggle) { const i = +d.trToggle; S.open.has(i) ? S.open.delete(i) : S.open.add(i); draw(); body.querySelector(`[data-tr-toggle="${i}"]`)?.focus({ preventScroll: true }); }
    else if (d.trRoot) { S.root = S.sel = +d.trRoot; S.open.add(S.root); draw('fit'); graph?.grow(); }
    else if (d.trFind) { $('#trSug').hidden = true; $('#trQ').value = ''; reveal(+d.trFind); }
    else if ('trJesus' in d) { S.root = T.line[0]; S.open = new Set(T.line); reveal(T.line.at(-1)); if (S.view === 'list') $('#trLine').open = true; }
    else if (el.classList.contains('tr-name')) { S.sel = +d.trSel; draw(); if (matchMedia('(max-width: 900px)').matches) $('#trCard').scrollIntoView({ block: 'nearest' }); }
    else reveal(+d.trSel);
    return true;
  }
  return { open, click };
}
