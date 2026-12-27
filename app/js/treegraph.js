// Родословие as a growing tree: the root stands at the bottom, every generation branches out above it.
// It draws the same people and the same open/closed state as the list in tree.js; it holds no data of its own.
import { zoomHtml } from './icons.js';

/** the colour of a generation, here and in the list: the root red, the last one violet */
export const genHue = (depth, deep) => Math.round(depth / Math.max(1, deep) * 285);
const NS = 'http://www.w3.org/2000/svg';
const ROW = 72, H = 40, GAP = 14, MIN_K = 0.008, FAR = 0.34, MAX_K = 2.2;
const ease = t => 1 - (1 - t) ** 3;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;

/**
 * host: element to draw in
 * api: { person(i), childrenOf(i), count(i), onLine(i), onPath(i), byMother(i), state: { root, open:Set, sel }, changed(), chosen(), card() }
 */
export function createTreeGraph(host, api) {
  const { state: S } = api;
  const motion = () => document.documentElement.dataset.motion !== 'off';
  host.innerHTML = `<div class="tg">
    <div class="tg-tools">
      <button class="btn sm" data-tg="grow" title="Цялото дърво израства от корена до последното поколение">▶ Анимация</button>
      <button class="btn sm" data-tg="fold" title="Остави само първото поколение">Свий</button>
      <button class="btn sm" data-tg="more" title="Отвори още едно поколение">+ поколение</button>
      <button class="btn sm" data-tg="less" title="Затвори последното поколение">− поколение</button>
    </div>
    <div class="tg-stage">${zoomHtml('tg', ['in', 'out', 'fit'], 'Цялото дърво')}
    <svg class="tg-svg" role="group" aria-label="Родословно дърво"><g class="tg-cam"><g class="tg-edges"></g><g class="tg-nodes"></g></g><g class="tg-gens" aria-hidden="true"></g></svg></div></div>`;
  const svg = host.querySelector('.tg-svg'), cam = host.querySelector('.tg-cam'), gE = host.querySelector('.tg-edges'), gN = host.querySelector('.tg-nodes'), gG = host.querySelector('.tg-gens');
  const ctx = document.createElement('canvas').getContext('2d');
  const shown = new Map();   // person → { el, edge, x, y, s (scale), from, to, delay, gone }
  let view = { x: 0, y: 0, k: 1 }, raf = 0, timer = 0, L = null;

  const alive = () => host.isConnected && svg.isConnected;
  const ageText = p => (p.fa ? `${p.sx === 'f' ? 'баща ѝ' : 'баща му'} на ${p.fa[2] ? '≈ ' : ''}${p.fa[0]} г.` : '');
  const nameOf = p => p.bg + (p.sx === 'f' ? ' ♀' : '');
  // second line of a box: the wife the reader is looking for, or the mother where a father has children by several, and the father's age
  const subText = i => { const b = api.beside(i); return b ? `${b.sx === 'f' ? 'жена' : 'мъж'}: ${b.bg}` : [api.byMother(i) && `от ${api.byMother(i)}`, ageText(api.person(i))].filter(Boolean).join(' · '); };
  const widths = new Map();
  function widthOf(i) {
    const sub = subText(i), id = i + sub;
    if (!widths.has(id)) {
      const p = api.person(i);
      ctx.font = '700 15px Georgia, serif';
      const a = ctx.measureText(nameOf(p)).width;
      ctx.font = '500 11px system-ui, sans-serif';
      widths.set(id, Math.max(58, a + 26, ctx.measureText(sub).width + 22));
    }
    return widths.get(id);
  }

  // ---------- layout: every subtree is pushed right until it clears the outline of the ones before it ----------
  function layout() {
    const pos = new Map();
    function place(i, depth) {
      const w = widthOf(i) / 2, kids = S.open.has(i) ? api.childrenOf(i) : [];
      const me = { i, depth, dx: 0, kids: [], l: [-w], r: [w] };
      if (!kids.length) return me;
      let l = [], r = [];
      for (const k of kids) {
        const c = place(k, depth + 1);
        let shift = 0;
        if (me.kids.length) { shift = -Infinity; for (let d = 0; d < Math.min(r.length, c.l.length); d++) shift = Math.max(shift, r[d] - c.l[d] + GAP); }
        c.dx = shift;
        c.l.forEach((x, d) => { if (l[d] == null) l[d] = x + shift; });
        c.r.forEach((x, d) => { r[d] = x + shift; });
        me.kids.push(c);
      }
      const mid = (me.kids[0].dx + me.kids.at(-1).dx) / 2;
      for (const c of me.kids) c.dx -= mid;
      me.l.push(...l.map(x => x - mid));
      me.r.push(...r.map(x => x - mid));
      return me;
    }
    (function walk(n, x, up) {
      pos.set(n.i, { x, y: -n.depth * ROW, depth: n.depth, up });
      for (const c of n.kids) walk(c, x + c.dx, n.i);
    })(place(S.root, 0), 0, null);
    pos.deep = Math.max(...[...pos.values()].map(p => p.depth));
    return pos;
  }

  // ---------- the whole tree as a fan: the root at the foot, every generation one arc further out ----------
  const RING = d => 353 * d ** 0.8, SPAN = Math.PI * 1.1;
  function fanLayout() {
    const pos = new Map(), leaves = new Map(), order = [[S.root, null, 0]];
    for (let n = 0; n < order.length; n++) for (const k of api.childrenOf(order[n][0])) order.push([k, order[n][0], order[n][2] + 1]);
    for (const [i, up] of [...order].reverse()) { const n = leaves.get(i) || 1; leaves.set(i, n); if (up != null) leaves.set(up, (leaves.get(up) || 0) + n); }
    const from = new Map([[S.root, Math.PI / 2 + SPAN / 2]]), slice = SPAN / leaves.get(S.root);
    for (const [i, up, depth] of order) {
      const a0 = from.get(i), a = a0 - leaves.get(i) * slice / 2, r = RING(depth);
      pos.set(i, { x: r * Math.cos(a), y: -r * Math.sin(a), depth, up, a, r });
      let at = a0;
      for (const k of api.childrenOf(i)) { from.set(k, at); at -= leaves.get(k) * slice; }
    }
    pos.deep = Math.max(...order.map(o => o[2]));
    return pos;
  }
  let fan = false;
  function leaveFan() {
    if (!fan) return;
    fan = false;
    svg.classList.remove('fan');
    for (const o of shown.values()) { o.label?.remove(); o.label = null; }
  }

  // ---------- elements ----------
  const mk = (tag, cls, parent) => { const e = document.createElementNS(NS, tag); if (cls) e.setAttribute('class', cls); parent.appendChild(e); return e; };
  function make(i, hasEdge) {
    const p = api.person(i), w = widthOf(i), age = subText(i), n = api.childrenOf(i).length;
    const el = mk('g', 'tg-n', gN);
    el.dataset.tgNode = i;
    el.setAttribute('tabindex', '0');
    el.setAttribute('role', 'button');
    mk('title', '', el).textContent = p.bg;
    mk('circle', 'tg-dot', el).setAttribute('r', 4);   // seen from afar a person is a dot
    const box = mk('rect', 'tg-box', el);
    for (const [k, v] of Object.entries({ x: -w / 2, y: -H / 2, width: w, height: H, rx: 13 })) box.setAttribute(k, v);
    const name = mk('text', 'tg-name ' + p.sx, el);
    name.setAttribute('y', age ? 0 : 5);
    name.textContent = nameOf(p);
    if (age) { const t = mk('text', 'tg-age' + (p.fa?.[2] ? ' est' : ''), el); t.setAttribute('y', 14); t.textContent = age; }
    if (n) {
      const b = mk('g', 'tg-t', el);
      b.dataset.tgToggle = i;
      b.setAttribute('transform', `translate(0 ${-H / 2 - 7})`);
      mk('circle', '', b).setAttribute('r', 11);
      mk('text', '', b).setAttribute('y', 4);
    }
    const edge = hasEdge ? mk('path', 'tg-edge', gE) : null;
    // thicker wood where more descendants follow
    if (edge) { edge.setAttribute('pathLength', 1); edge.style.setProperty('--w', (1.6 + Math.min(7, Math.log2(1 + api.count(i)) * 0.8)).toFixed(1) + 'px'); }
    return { el, edge, sub: age };
  }
  function paint(i, o) {
    const p = api.person(i), n = api.childrenOf(i).length, open = n > 0 && S.open.has(i);
    // rainbow by generation: the root red, the last generation violet
    const hue = genHue(L.get(i).depth, L.deep), when = (L.get(i).depth / Math.max(1, L.deep) * Math.min(5, 0.8 + L.deep * 0.12)).toFixed(2) + 's';
    for (const e of [o.el, o.edge]) if (e) { e.style.setProperty('--h', hue); e.style.setProperty('--d', when); }
    o.el.classList.toggle('sel', S.sel === i || !!api.beside(i));
    o.el.classList.toggle('line', api.onLine(i));
    o.el.classList.toggle('open', open);
    o.el.classList.toggle('path', api.onPath(i));
    o.edge?.classList.toggle('line', api.onLine(i));
    const way = !!o.edge && api.onPath(i) && api.onPath(L.get(i).up);
    o.edge?.classList.toggle('path', way);
    if (way) gE.append(o.edge);   // over the other branches
    if (n) { o.el.setAttribute('aria-expanded', String(open)); o.el.querySelector('.tg-t text').textContent = open ? '−' : '+' + n; }
    o.el.setAttribute('aria-label', p.bg + (n ? `, ${n} ${n === 1 ? 'дете' : 'деца'}` : ''));
  }
  function put(i, o) {
    o.el.setAttribute('transform', `translate(${o.x.toFixed(1)} ${o.y.toFixed(1)}) scale(${Math.max(0.001, o.s).toFixed(3)})`);
    o.el.style.opacity = o.s >= 1 ? '' : o.s.toFixed(2);
    const u = o.edge && shown.get(o.up);
    if (u && fan) {
      const p = L.get(i), q = L.get(o.up), m = (p.r + q.r) / 2, at = (r, a) => `${(r * Math.cos(a)).toFixed(0)},${(-r * Math.sin(a)).toFixed(0)}`;
      o.edge.setAttribute('d', `M${at(q.r, q.a)} C${at(m, q.a)} ${at(m, p.a)} ${at(p.r, p.a)}`);
    } else if (u) {
      const y0 = u.y - H / 2, y1 = o.y + H / 2, m = (y0 - y1) * 0.55;
      o.edge.setAttribute('d', `M${u.x.toFixed(1)},${y0.toFixed(1)} C${u.x.toFixed(1)},${(y0 - m).toFixed(1)} ${o.x.toFixed(1)},${(y1 + m).toFixed(1)} ${o.x.toFixed(1)},${y1.toFixed(1)}`);
      o.edge.style.opacity = o.s >= 1 ? '' : o.s.toFixed(2);
    }
  }
  const setCam = () => {
    cam.setAttribute('transform', `translate(${view.x.toFixed(1)} ${view.y.toFixed(1)}) scale(${view.k.toFixed(4)})`);
    svg.classList.toggle('far', view.k < FAR);
    cam.style.setProperty('--f', Math.max(1, 0.42 / view.k).toFixed(2));   // lines and dots stay visible from afar
    drawGens();
  };

  // the generations are named at the left edge, each in its own colour, and move with the picture
  const GEN = ['', 'деца', 'внуци', 'правнуци'];
  let gens = '';
  function drawGens() {
    const on = L && !fan && view.k >= FAR, id = on ? `${S.root} ${L.deep}` : '';
    if (id !== gens) {
      gens = id; gG.replaceChildren();
      if (on) for (let d = 1; d <= L.deep; d++) {
        const g = mk('g', 'tg-gen', gG), text = GEN[d] || `${d}. поколение`, t = mk('text', '', g);
        g.style.setProperty('--h', genHue(d, L.deep));
        ctx.font = '600 11.5px system-ui, sans-serif';
        const w = ctx.measureText(text).width + 16, r = mk('rect', '', g);
        for (const [k, v] of Object.entries({ x: 6, y: -11, width: w, height: 22, rx: 11 })) r.setAttribute(k, v);
        g.prepend(r);
        t.setAttribute('x', 14); t.setAttribute('y', 4); t.textContent = text;
      }
    }
    if (on) [...gG.children].forEach((g, n) => g.setAttribute('transform', `translate(0 ${(view.y - (n + 1) * ROW * view.k).toFixed(1)})`));
  }

  // ---------- camera ----------
  // the part of the picture that can be seen: in the wide view the card of the chosen person lies over a part of it
  function size() {
    const r = svg.getBoundingClientRect(), c = api.card();
    let w = r.width || 600, h = r.height || 420;
    if (c && c.width > r.width * .6) h = Math.max(140, Math.min(h, c.top - r.top)); else if (c) w = Math.max(240, Math.min(w, c.left - r.left));
    return { w, h };
  }
  function boxOf(ids) {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const i of ids) { const p = L.get(i); if (!p) continue; const w = widthOf(i) / 2; x0 = Math.min(x0, p.x - w); x1 = Math.max(x1, p.x + w); y0 = Math.min(y0, p.y - H / 2 - 16); y1 = Math.max(y1, p.y + H / 2); }
    return { x0, x1, y0, y1 };
  }
  function fit(ids, minK = MIN_K, maxK = 1.1) {
    const b = boxOf(ids), { w, h } = size(), pad = 16, foot = 16;
    const k = clamp(Math.min((w - 2 * pad) / (b.x1 - b.x0), (h - pad - foot) / (b.y1 - b.y0)), minK, maxK);
    const v = { k, x: w / 2 - k * (b.x0 + b.x1) / 2, y: pad + (h - pad - foot) / 2 - k * (b.y0 + b.y1) / 2 };
    // too big to be read whole: keep the root in sight, at the foot of the picture
    const root = L.get(S.root);
    if (k * (b.x1 - b.x0) > w) v.x = w / 2 - k * root.x;
    if (k * (b.y1 - b.y0) > h) v.y = h - foot - k * (root.y + H / 2);
    return v;
  }
  // one person in the middle, at a size that can be read
  function focusOn(i, k = Math.max(view.k, 0.8)) {
    const p = L.get(i), { w, h } = size();
    return { k, x: w / 2 - k * p.x, y: h * 0.45 - k * p.y };
  }
  function inView(ids, v) {
    const b = boxOf(ids), { w, h } = size();
    return v.x + v.k * b.x0 >= 4 && v.x + v.k * b.x1 <= w - 4 && v.y + v.k * b.y0 >= 4 && v.y + v.k * b.y1 <= h - 4;
  }

  // ---------- drawing ----------
  /** cam: 'fit' | 'focus' | { keep: person } (that person stays under the finger) | undefined */
  function render(how) {
    if (!alive()) return;
    if (fan && how === 'focus' && L.has(S.root) && L.get(S.root).up == null) {   // the whole tree is there: only go to the person
      const to = [S.sel, S.at].find(i => L.has(i));
      if (to != null) { for (const [i, o] of shown) paint(i, o); animate(focusOn(to), 700); return; }
    }
    leaveFan();
    cancelAnimationFrame(raf);
    const before = shown.get(how?.keep), old = before && { x: before.x, y: before.y };
    L = layout();
    let far = 0;
    const minNew = Math.min(...[...L].filter(([i]) => !shown.has(i) || shown.get(i).gone).map(([, p]) => p.depth), Infinity);
    for (const [i, p] of L) {
      let o = shown.get(i);
      if (o && o.sub !== subText(i)) {   // the second line changed: the same person in a new box
        const n = make(i, !!o.edge);
        o.el.remove(); o.edge?.remove();
        Object.assign(o, n);
      }
      if (o && !!o.edge !== (p.up != null)) { o.el.remove(); o.edge?.remove(); shown.delete(i); o = null; }
      if (!o) {
        // a new person grows out of the nearest forebear already on the picture
        let u = p.up; while (u != null && !(shown.has(u) && !shown.get(u).fresh)) u = L.get(u).up;
        const at = u != null ? shown.get(u) : null;
        o = { ...make(i, p.up != null), x: at ? at.x : p.x, y: at ? at.y : p.y, s: 0, fresh: true };
        shown.set(i, o);
        o.delay = Math.min(1500, (p.depth - minNew) * 90);
      } else o.delay = 0;
      far = Math.max(far, o.delay);
      Object.assign(o, { up: p.up, gone: false, from: { x: o.x, y: o.y, s: o.s }, to: { x: p.x, y: p.y, s: 1 } });
      paint(i, o);
    }
    for (const [i, o] of shown) {
      if (L.has(i)) continue;
      let u = o.up; while (u != null && !L.has(u)) u = shown.get(u)?.up;
      const at = L.get(u) || { x: o.x, y: o.y };
      Object.assign(o, { gone: true, delay: 0, from: { x: o.x, y: o.y, s: o.s }, to: { x: at.x, y: at.y, s: 0 } });
      o.el.setAttribute('tabindex', '-1');
    }
    for (const o of shown.values()) o.fresh = false;
    let next = { ...view };
    if (how === 'fit') { next = fit([...L.keys()], 0.5); if (next.k <= 0.5) next = fit([...L.keys()], 0.75); }   // cannot be seen whole: then at least readable
    else if (how === 'focus') next = focusOn(L.has(S.sel) ? S.sel : L.has(S.at) ? S.at : S.root);
    else if (how?.keep != null && old) {
      const p = L.get(how.keep);
      next = { k: view.k, x: view.x + view.k * (old.x - p.x), y: view.y + view.k * (old.y - p.y) };
      const near = [how.keep, ...(S.open.has(how.keep) ? api.childrenOf(how.keep) : [])];
      if (!inView(near, next)) next = fit(near, 0.35, view.k);
    }
    animate(next, 520, far);
  }
  function animate(next, ms, far = 0) {
    cancelAnimationFrame(raf);
    const v0 = { ...view }, total = ms + far, t0 = performance.now();
    const frame = now => {
      if (!alive()) return;
      const t = motion() ? now - t0 : Infinity;
      const c = ease(clamp(t / total, 0, 1));
      view = { x: lerp(v0.x, next.x, c), y: lerp(v0.y, next.y, c), k: lerp(v0.k, next.k, c) };
      setCam();
      for (const o of shown.values()) {
        if (!o.to) continue;
        const e = ease(clamp((t - o.delay) / ms, 0, 1));
        o.x = lerp(o.from.x, o.to.x, e); o.y = lerp(o.from.y, o.to.y, e); o.s = lerp(o.from.s, o.to.s, e);
      }
      for (const [i, o] of shown) if (o.to) put(i, o);
      if (t < total) { raf = requestAnimationFrame(frame); return; }
      for (const [i, o] of shown) { o.to = null; if (o.gone) { o.el.remove(); o.edge?.remove(); shown.delete(i); } }
    };
    if (motion()) raf = requestAnimationFrame(frame); else frame(t0);
  }
  const moveTo = v => { if (!fan) for (const o of shown.values()) if (o.to) { render(); break; } animate(v, 320); };

  // ---------- growing ----------
  // the whole tree at once, from the root to the last generation, drawn line after line like the arcs of „Дума“
  function grow(still = false) {
    settle();
    cancelAnimationFrame(raf);
    for (const o of shown.values()) { o.el.remove(); o.edge?.remove(); }
    shown.clear();
    leaveFan();
    fan = true;
    svg.classList.add('fan');
    L = fanLayout();
    for (const [i, p] of L) shown.set(i, { ...make(i, p.up != null), x: p.x, y: p.y, s: 1, up: p.up, delay: 0, to: null });
    for (const [i, o] of shown) {
      paint(i, o); put(i, o);
      const deg = -L.get(i).a * 180 / Math.PI, flip = Math.cos(L.get(i).a) < 0;   // names read outwards, never upside down
      o.label = mk('text', 'tg-fl', o.el);
      o.label.textContent = api.person(i).bg;
      o.label.setAttribute('transform', i === S.root ? 'translate(0 24)' : `rotate(${(flip ? deg + 180 : deg).toFixed(1)}) translate(${flip ? -9 : 9} 4)`);
      o.label.style.textAnchor = i === S.root ? 'middle' : flip ? 'end' : 'start';
    }
    view = fit([...L.keys()]);
    setCam();
    api.changed();
    if (still === true || !motion()) return;
    svg.classList.add('growing');
    timer = setTimeout(settle, Math.min(5, 0.8 + L.deep * 0.12) * 1000 + 900);
  }
  // a touch while it still grows: the whole picture is there at once
  function settle() { clearTimeout(timer); timer = 0; svg.classList.remove('growing'); }
  function generation(dir) {
    const pos = layout();
    if (dir > 0) for (const i of pos.keys()) S.open.add(i);
    else {
      const top = Math.max(...[...pos.values()].map(p => p.depth));
      for (const [i, p] of pos) if (p.depth >= top - 1 && i !== S.root) S.open.delete(i);
      if (top <= 1) S.open.delete(S.root);
    }
    api.changed();
    render('fit');
  }

  // ---------- input ----------
  function zoomAt(f, cx, cy) { const k = clamp(view.k * f, MIN_K, MAX_K), r = k / view.k; return { k, x: cx - (cx - view.x) * r, y: cy - (cy - view.y) * r }; }
  const pts = new Map();
  let dragged = false, start = null;
  const local = e => { const r = svg.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  svg.addEventListener('pointerdown', e => {
    if (e.button) return;
    settle();
    pts.set(e.pointerId, local(e));
    if (pts.size === 1) { dragged = false; start = local(e); }
  });
  svg.addEventListener('pointermove', e => {
    const a = pts.get(e.pointerId);
    if (!a) return;
    const b = local(e);
    if (!dragged && pts.size === 1 && Math.hypot(b.x - start.x, b.y - start.y) < 6) return;
    if (!dragged) { dragged = true; cancelAnimationFrame(raf); if (!fan && [...shown.values()].some(o => o.to)) render(); for (const id of pts.keys()) svg.setPointerCapture?.(id); }
    if (pts.size === 1) view = { ...view, x: view.x + b.x - a.x, y: view.y + b.y - a.y };
    else if (pts.size === 2) {
      const o = [...pts].find(([id]) => id !== e.pointerId)[1];
      const f = Math.hypot(b.x - o.x, b.y - o.y) / Math.max(1, Math.hypot(a.x - o.x, a.y - o.y));
      const z = zoomAt(f, (a.x + o.x) / 2, (a.y + o.y) / 2);
      view = { k: z.k, x: z.x + (b.x - a.x) / 2, y: z.y + (b.y - a.y) / 2 };
    }
    pts.set(e.pointerId, b);
    setCam();
  });
  for (const t of ['pointerup', 'pointercancel']) svg.addEventListener(t, e => { pts.delete(e.pointerId); });
  svg.addEventListener('pointerleave', e => { if (!dragged) pts.delete(e.pointerId); });
  svg.addEventListener('wheel', e => { e.preventDefault(); settle(); const p = local(e); view = zoomAt(Math.exp(-e.deltaY * 0.0015), p.x, p.y); setCam(); }, { passive: false });

  function toggle(i) { S.open.has(i) ? S.open.delete(i) : S.open.add(i); }
  function act(i, onToggle) {
    const has = api.childrenOf(i).length > 0, was = S.sel;
    api.chosen();
    // from afar a tap brings the person near; it opens and closes only what can be read
    if (fan || view.k < FAR) { S.sel = i; api.changed(); render('focus'); return; }
    if (has && (onToggle || !S.open.has(i) || was === i)) toggle(i);
    S.sel = i;
    api.changed();
    render({ keep: i });
  }
  svg.addEventListener('click', e => {
    if (dragged) { dragged = false; return; }
    const n = e.target.closest('[data-tg-node]');
    if (n) act(+n.dataset.tgNode, !!e.target.closest('[data-tg-toggle]'));
  });
  svg.addEventListener('keydown', e => {
    const n = e.target.closest('[data-tg-node]');
    if (n && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); settle(); act(+n.dataset.tgNode, false); }
  });
  host.querySelector('.tg').addEventListener('click', e => {
    const b = e.target.closest('[data-tg]');
    if (!b) return;
    settle();
    if (fan && b.dataset.tg === 'less') S.open = new Set(L.keys());      // from the whole tree, one generation less
    if (fan && b.dataset.tg === 'more') { S.open = new Set([S.root]); }
    const { w, h } = size();
    ({ grow, fold: () => { S.open.clear(); S.open.add(S.root); api.changed(); render('fit'); }, more: () => generation(1), less: () => generation(-1), in: () => moveTo(zoomAt(1.35, w / 2, h / 2)), out: () => moveTo(zoomAt(1 / 1.35, w / 2, h / 2)), fit: () => { if (!fan) L = layout(); moveTo(fit([...L.keys()])); } })[b.dataset.tg]();
  });

  /** where the picture stands, and back to it */
  const camera = () => ({ ...view, fan });
  function show(c) { if (c?.fan) grow(true); else { cancelAnimationFrame(raf); for (const o of shown.values()) if (o.to) { Object.assign(o, o.to, { to: null }); } for (const [i, o] of shown) put(i, o); } if (c) { view = { x: c.x, y: c.y, k: c.k }; setCam(); } }
  /** the picture got wider or narrower */
  function refit() { settle(); if (fan) { view = fit([...L.keys()]); setCam(); } else render('fit'); }
  return { render, grow, settle, camera, show, refit, destroy() { settle(); cancelAnimationFrame(raf); } };
}
