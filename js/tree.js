// Родословие: who is whose child, and how old the parent was at the birth – where the Bible says so.
// Data: data/geo/tree.json (tools/tree.mjs). A tree that opens step by step, plus a card for the chosen person.
import { createTreeGraph, genHue } from './treegraph.js';
import { ICON } from './icons.js';

const WIDE = 'veren-il:tree-wide';
/** step(): the reader goes on to somebody else; „Назад“ returns to what is on the screen now */
export function createTree({ $, esc, body, G, refShort, refGo, step }) {
  let T = null, kids = null, S = null, graph = null, path = new Set();
  const P = i => T.people[i];
  const small = () => matchMedia('(max-width: 700px)').matches;

  async function load() {
    if (T) return;
    T = await G.tree();
    kids = new Map();
    T.people.forEach((p, i) => { for (const x of new Set([p.f, p.m])) if (x != null) { if (!kids.has(x)) kids.set(x, []); kids.get(x).push(i); } });
    // in the order in which the text first names them
    for (const l of kids.values()) l.sort((a, b) => (P(a).r ?? 1e9) - (P(b).r ?? 1e9) || a - b);
    T.onLine = new Set(T.line);
    S = { root: T.start.adam, open: new Set(T.line.slice(0, 11)), sel: T.start.adam, view: 'list', wide: localStorage.getItem(WIDE) === '1', card: !small() };
  }
  // a mother with a known husband in the tree would show her children twice: they stand under the father
  const childrenOf = i => (kids.get(i) || []).filter(k => P(k).f === i || P(k).f == null);
  const years = n => `${n} ${n === 1 ? 'година' : 'години'}`;
  const link = r => (r == null ? '' : `<a data-go="${refGo(r)}">${esc(refShort(r))}</a>`);
  const name = (i, cls = '') => `<button class="link ${cls}" data-tr-sel="${i}">${esc(P(i).bg)}</button>`;
  const ageBadge = a => (a ? `<span class="tr-age${a[2] ? ' est' : ''}" title="${a[2] ? 'изчислено от текста' : 'казано в текста'}">${a[2] ? '≈ ' : ''}${a[0]} г.</span>` : '');

  const F = p => (p.sx === 'f' ? '<i class="tr-f" title="жена">♀</i>' : '');
  /** the other parents of a father's children, when there is more than one: then every child is told by its mother */
  const mothers = i => new Set(childrenOf(i).map(k => P(k).m).filter(m => m != null));
  const byMother = i => { const p = P(i); return p.f != null && p.m != null && mothers(p.f).size > 1 ? P(p.m).bg : ''; };
  /** Adam is 1; only for those whose line goes back to him */
  const generation = i => { let n = 1, x = standsAt(i); if (x !== i) return 0; for (; P(x).f != null; x = P(x).f) n++; return x === T.start.adam ? n : 0; };

  function countAll(i) { let n = 0; const q = [i], seen = new Set(q); while (q.length) for (const k of childrenOf(q.pop())) if (!seen.has(k)) { seen.add(k); n++; q.push(k); } return n; }

  // how deep the opened part goes, for the colours
  function deepest(i, d = 0) { return S.open.has(i) ? Math.max(d, ...childrenOf(i).map(k => deepest(k, d + 1))) : d; }
  // in the wide view there is room to say who is who beside the name
  function beside(p, i) {
    const x = [];
    if (p.m != null) x.push(`майка: ${esc(P(p.m).bg)}`);
    if (p.w?.length) x.push(`${p.sx === 'f' ? 'мъж' : p.w.length > 1 ? 'жени' : 'жена'}: ${p.w.map(w => esc(P(w).bg)).join(', ')}`);
    if (p.l) x.push(`живот: ${years(p.l[0])}`);
    return `${x.length ? `<span class="tr-x">${x.join(' · ')}</span>` : ''}${p.r != null ? ` <span class="tr-x">${link(P(i).fr ?? p.r)}</span>` : ''}`;
  }
  function node(i, depth) {
    const p = P(i), ch = childrenOf(i), open = S.open.has(i) && ch.length, mum = !S.wide && byMother(i);
    return `<li class="tr-n${T.onLine.has(i) ? ' line' : ''}${path.has(i) ? ' path' : ''}" role="treeitem"${ch.length ? ` aria-expanded="${!!open}"` : ''}>
      <div class="tr-row${S.sel === i || (S.at === i && standsAt(S.sel) === i) ? ' sel' : ''}" data-tr-i="${i}">
        ${ch.length ? `<button class="tr-t" data-tr-toggle="${i}" aria-label="${open ? 'Затвори' : 'Отвори'}: ${esc(p.bg)}">${open ? '−' : '+'}</button>` : '<span class="tr-t none"></span>'}
        <button class="tr-name ${p.sx}" data-tr-sel="${i}">${esc(p.bg)}${F(p)}</button>
        ${mum ? `<span class="tr-born">от ${esc(mum)}</span>` : ''}
        ${depth && p.fa ? `<span class="tr-born">${p.sx === 'f' ? 'баща ѝ' : 'баща му'} бил на ${ageBadge(p.fa)}</span>` : ''}
        ${S.wide ? beside(p, i) : ''}
        ${ch.length && !open ? `<small>${ch.length} ${ch.length === 1 ? 'дете' : 'деца'}</small>` : ''}
      </div>${open ? `<ul role="group" style="--h:${genHue(depth + 1, S.deep)}">${ch.map(k => node(k, depth + 1)).join('')}</ul>` : ''}</li>`;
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
    const at = standsAt(i), par = [p.f, p.m].filter(x => x != null).map(x => esc(P(x).bg)), gen = generation(i);
    const who = [par.length ? `${p.sx === 'f' ? 'дъщеря' : 'син'} на ${par.join(' и ')}` : '', gen > 1 ? `в това дърво: поколение ${gen} от Адам` : '', T.onLine.has(i) && i !== T.line.at(-1) ? 'по линията към Иисус' : ''].filter(Boolean).join(' · ');
    return `<button class="btn icon sm tr-hide" data-tr-card aria-label="Скрий картата на човека" title="Скрий"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button><h3 class="mi-h">${esc(p.bg)}${F(p)}</h3>${who ? `<p class="mi-sub">${who}</p>` : ''}${at !== i ? `<p class="pf-note">В дървото е показан${p.sx === 'f' ? 'а' : ''} при ${esc(P(at).bg)}.</p>` : ''}${rows.join('')}${p.note ? `<p class="pf-note">${esc(p.note)}</p>` : ''}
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
    mark();
    $('.tr-box').classList.toggle('graph', asGraph);
    if (asGraph) {
      if (!graph) {
        $('#trTree').innerHTML = '';
        graph = createTreeGraph($('#trTree'), { person: P, childrenOf, count: countOf, onLine: i => T.onLine.has(i), beside: i => (S.sel !== i && standsAt(S.sel) === i ? P(S.sel) : null), onPath: i => path.has(i), byMother, state: S, changed: () => { mark(); side(); }, chosen: () => { S.card = true; }, card: over });
      }
      graph.render(cam);
    } else {
      graph?.destroy(); graph = null;
      S.deep = deepest(S.root);
      $('#trTree').innerHTML = `<div class="tg-tools tr-tools"><button class="btn sm" data-tr-gen="1" title="Отвори още едно поколение">+ поколение</button><button class="btn sm" data-tr-gen="-1" title="Затвори последното поколение">− поколение</button><button class="btn sm" data-tr-gen="all" title="Отвори всички потомци на ${esc(P(S.root).bg)}">Отвори всички</button><button class="btn sm" data-tr-gen="0" title="Остави само първото поколение">Свий</button></div><ul role="tree" aria-label="Родословие от ${esc(P(S.root).bg)}">${node(S.root, 0)}</ul>`;
    }
    side();
  }
  /** the card, when it lies over the tree */
  const over = () => (S.wide && S.card ? $('#trCard').getBoundingClientRect() : null);
  // the chosen row must not be hidden behind it
  function uncover() {
    const c = over(), n = c && $('#trTree .tr-row.sel .tr-name')?.getBoundingClientRect();
    if (n && n.bottom > c.top && n.right > c.left) body.querySelector('.tr-box').scrollTop += n.bottom - c.top + 14;
  }
  // the way from the root down to the chosen person
  function mark() { path = new Set(); for (let x = standsAt(S.sel); x != null && !path.has(x); x = P(x).f ?? P(x).m) path.add(x); }
  const legend = isG => [
    '<span><b class="lg-line">Име</b> по линията Адам → Иисус</span>', '<span><i>Име</i><i class="tr-f">♀</i> жена</span>',
    isG ? '' : '<span><span class="tr-age">105 г.</span> възрастта на бащата е казана</span>', isG ? '' : '<span><span class="tr-age est">≈ 91 г.</span> изчислена от текста</span>',
    '<span><i class="lg-rain"></i> поколенията от първото до последното</span>', '<span><i class="lg-path"></i> пътят до избрания човек</span>',
    isG ? '<span><b class="lg-more">+3</b> още 3 деца – натиснете го</span>' : '', isG ? '<span>по-дебел клон = повече потомци</span>' : '',
  ].join('');
  // everything around the tree: the card, the buttons above it, the count
  function side() {
    const starts = [['adam', 'Адам'], ['noah', 'Ной'], ['abraham', 'Авраам'], ['jacob', 'Яков'], ['levi', 'Леви'], ['david', 'Давид']];
    $('#trCard').innerHTML = card();
    const isG = S.view === 'graph', sec = body.querySelector('.tr');
    sec.classList.toggle('wide', S.wide);
    sec.classList.toggle('nocard', S.wide && !S.card);
    $('#trLegend').innerHTML = legend(isG);
    $('#trStarts').innerHTML = `<button class="tchip tr-wide${S.wide ? ' on' : ''}" data-tr-wide aria-pressed="${S.wide}" title="${S.wide ? 'Обратно към обикновения изглед' : 'Дървото на целия екран'}">${S.wide ? ICON.narrow : ICON.wide}${S.wide ? 'Стесни' : 'Разшири'}</button>` +
      `<button class="tchip tr-view${isG ? ' on' : ''}" data-tr-view aria-pressed="${isG}" title="${isG ? 'Обратно към списъка' : 'Покажи родословието като растящо дърво'}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22V11"/><path d="M12 15C12 11 6 12 5 6"/><path d="M12 13c0-4 6-3 7-8"/><path d="M12 11V3"/></svg>${isG ? 'Списък' : 'Растящо дърво'}</button>` + starts.map(([k, t]) => `<button class="tchip${S.root === T.start[k] ? ' on' : ''}" data-tr-root="${T.start[k]}">${t}</button>`).join('') +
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
    uncover();
  }

  async function open(opts = {}, still = () => true) {
    body.innerHTML = '<div class="loading">Зареждане…</div>';
    await load();
    if (!still()) return;
    const total = T.people.filter(p => p.f != null || p.m != null).length;
    graph?.destroy(); graph = null;
    if (opts?.keep) S = { ...opts.keep.S, open: new Set(opts.keep.S.open) };
    if (opts?.graph && S.view !== 'graph') { S.listOpen = new Set(S.open); S.view = 'graph'; }
    if (opts?.graph) S.open = new Set();   // only the way to this person, not everything opened before
    body.innerHTML = `<section class="tr">
      <p class="vs-what">Кой чие дете е. Всеки ред навътре е следващото поколение – децата на човека над него. Натиснете <b>+</b>, за да отворите децата, или име – за родителите, децата и възрастта. За повечето хора Библията не дава възраст – тогава пише „не е посочено“.</p>
      <div class="tr-top"><div class="map-bar"><div class="conc-in map-search"><input id="trQ" type="search" spellcheck="false" autocomplete="off" placeholder="Търси човек – Авраам, Рут, Давид…" aria-label="Търси човек"><div class="conc-sug" id="trSug" role="listbox" hidden></div></div></div>
      <div class="tchips" id="trStarts"></div></div>
      <div class="map-grid tr-grid"><div class="tr-box"><p class="mi-sub" id="trCount"></p><p class="tr-legend" id="trLegend"></p><div id="trTree"></div></div><aside class="map-info tr-card" id="trCard" aria-live="polite"></aside></div>
      <details class="top-table" id="trLine"><summary>Линията от Адам до Иисус (Бит. 5; 11; 1 Лет. 1–3; Мт. 1) с възрастта на всеки баща</summary>${lineHtml()}</details>
      <p class="ana-note">${total} души с назован родител. Семейните връзки са от Theographic Bible Metadata (CC BY-SA 4.0), сравнени с STEPBible TIPNR (CC BY 4.0) и на места поправени по стиховете; възрастите са взети пряко от стиховете на Верен. „Син“ в Библията понякога значи и потомък, а двете родословия на Иисус (Мт. 1 и Лк. 3) се различават след Давид – тук е редът на Матей.</p></section>`;
    if (opts?.keep) {
      draw(); graph?.show(opts.keep.cam);
      const [a, b, c, d] = opts.keep.at, box = body.querySelector('.tr-box'), info = $('#trCard');
      box.scrollTop = a; box.scrollLeft = b; info.scrollTop = c; $('#trLine').open = d;
    } else if (opts?.person != null) { reveal(opts.person); if (S.view === 'graph') { childrenOf(S.at).length && S.open.add(S.at); graph.render('focus'); } } else draw('fit');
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

  /** the list opens or closes a whole generation at a time */
  function generations(how) {
    const at = [], all = [[S.root, 0]];
    for (let n = 0; n < all.length; n++) { const [i, d] = all[n]; (at[d] ||= []).push(i); if (how === 'all' || S.open.has(i)) for (const k of childrenOf(i)) all.push([k, d + 1]); }
    if (how === 'all' || how === '1') for (const [i] of all) S.open.add(i);
    else if (how === '0') S.open = new Set([S.root]);
    else for (const i of at[Math.max(0, at.length - 2)]) if (i !== S.root) S.open.delete(i);
  }
  /** for „Назад“: what is open and chosen, and where the picture stands */
  const keep = () => ({ S: { ...S, open: new Set(S.open) }, cam: graph?.camera() || null, at: [body.querySelector('.tr-box')?.scrollTop || 0, body.querySelector('.tr-box')?.scrollLeft || 0, $('#trCard')?.scrollTop || 0, !!$('#trLine')?.open] });
  const title = () => `Родословие${S ? ` – ${P(S.sel).bg}` : ''}`;

  function click(e) {
    const el = e.target.closest('[data-tr-toggle], [data-tr-sel], [data-tr-root], [data-tr-find], [data-tr-jesus], [data-tr-view], [data-tr-wide], [data-tr-gen], [data-tr-card]');
    if (!el) return false;
    const d = el.dataset;
    graph?.settle();
    // to another person or another part of the tree: „Назад“ comes back here
    if (d.trRoot || d.trFind || 'trJesus' in d || (d.trSel && !el.classList.contains('tr-name'))) step();
    if (d.trSel || d.trFind) S.card = true;
    if ('trWide' in d) {
      S.wide = !S.wide; S.card = !small();
      localStorage.setItem(WIDE, S.wide ? '1' : '0');
      if (S.view === 'graph') { side(); graph.refit(); } else { draw(); body.querySelector('.tr-row.sel')?.scrollIntoView({ block: 'nearest' }); }
      $('[data-tr-wide]')?.focus({ preventScroll: true });
    } else if ('trCard' in d) { S.card = false; side(); }
    else if (d.trGen) { generations(d.trGen); draw(); }
    else if ('trView' in d) {
      // the growing tree opens everything; the list keeps the branches the reader had open
      if (S.view === 'graph') { S.view = 'list'; if (S.listOpen) S.open = S.listOpen; } else { S.view = 'graph'; S.listOpen = new Set(S.open); }
      draw('fit');
      graph?.grow();
      $('[data-tr-view]')?.focus({ preventScroll: true });
    } else if (d.trToggle) { const i = +d.trToggle; S.open.has(i) ? S.open.delete(i) : S.open.add(i); draw(); body.querySelector(`[data-tr-toggle="${i}"]`)?.focus({ preventScroll: true }); }
    else if (d.trRoot) { S.root = S.sel = +d.trRoot; S.open.add(S.root); draw('fit'); graph?.grow(); }
    else if (d.trFind) { $('#trSug').hidden = true; $('#trQ').value = ''; reveal(+d.trFind); }
    else if ('trJesus' in d) { S.root = T.line[0]; S.open = new Set(T.line); reveal(T.line.at(-1)); if (S.view === 'list') $('#trLine').open = true; }
    else if (el.classList.contains('tr-name')) { S.sel = +d.trSel; draw(); if (S.wide) uncover(); else if (matchMedia('(max-width: 900px)').matches) $('#trCard').scrollIntoView({ block: 'nearest' }); }
    else reveal(+d.trSel);
    return true;
  }
  return { open, click, keep, title };
}
