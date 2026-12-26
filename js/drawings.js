// Technical drawings (SVG) of the objects the Bible gives building instructions for.
// Every measure comes from the text (in cubits, 1 лакът ≈ 44,5 см); each view is to its own scale.
// What the text does not say is drawn dashed. The explanations stand in a numbered list under
// the picture, so no text runs over the drawing.
import { fmtLen, fmtNum } from './realia.js';

const CUB = 0.445;                                  // m per cubit
const MAN = 1.75 / CUB;                             // a person of 1,75 m, in cubits
const lak = c => `${fmtNum(c, 2)} ${c === 1 ? 'лакът' : 'лакътя'}`;
const lab = c => `${lak(c)} (${fmtLen(c * CUB)})`;
const r1 = x => Math.round(x * 10) / 10;
const pts = a => a.map(p => `${r1(p[0])},${r1(p[1])}`).join(' ');

// ---- basic marks
const el = {
  title: (x, y, letter, s) => `<g class="dw-view"><circle cx="${x + 11}" cy="${y - 5}" r="11"/><text class="dw-vl" x="${x + 11}" y="${y - 0.5}" text-anchor="middle">${letter}</text><text class="dw-h" x="${x + 30}" y="${y}">${s}</text></g>`,
  rect: (x, y, w, h, cls, rx = 0) => `<rect class="${cls}" x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}"${rx ? ` rx="${rx}"` : ''}/>`,
  line: (x1, y1, x2, y2, cls) => `<line class="${cls}" x1="${r1(x1)}" y1="${r1(y1)}" x2="${r1(x2)}" y2="${r1(y2)}"/>`,
  circle: (x, y, r, cls) => `<circle class="${cls}" cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}"/>`,
  ellipse: (x, y, rx, ry, cls) => `<ellipse class="${cls}" cx="${r1(x)}" cy="${r1(y)}" rx="${r1(rx)}" ry="${r1(ry)}"/>`,
  path: (d, cls) => `<path class="${cls}" d="${d}"/>`,
  poly: (a, cls) => `<polygon class="${cls}" points="${pts(a)}"/>`,
  text: (x, y, s, cls = 'dw-t', anchor = 'middle') => `<text class="${cls}" x="${r1(x)}" y="${r1(y)}" text-anchor="${anchor}">${s}</text>`,
  ground: (x1, x2, y) => `<line class="dw-ground" x1="${r1(x1)}" y1="${r1(y)}" x2="${r1(x2)}" y2="${r1(y)}"/>`,
};
const arrow = (x, y, a) => `<path class="dw-ar" d="M0,0L-8,-3L-8,3Z" transform="translate(${r1(x)} ${r1(y)}) rotate(${a})"/>`;
// dimension lines: from the object (edge) out to the dimension line, arrows at both ends
function dimH(x1, x2, y, label, edge) {
  const d = y > edge ? 1 : -1;
  return `<g class="dw-dim">${el.line(x1, edge + d * 4, x1, y + d * 5, 'x')}${el.line(x2, edge + d * 4, x2, y + d * 5, 'x')}${el.line(x1, y, x2, y, 'd')}${arrow(x1, y, 180)}${arrow(x2, y, 0)}` +
    `<text x="${r1((x1 + x2) / 2)}" y="${r1(d > 0 ? y + 17 : y - 7)}" text-anchor="middle">${label}</text></g>`;
}
function dimV(x, y1, y2, label, edge) {
  const d = x > edge ? 1 : -1, tx = d > 0 ? x + 16 : x - 8, ty = (y1 + y2) / 2;
  return `<g class="dw-dim">${el.line(edge + d * 4, y1, x + d * 5, y1, 'x')}${el.line(edge + d * 4, y2, x + d * 5, y2, 'x')}${el.line(x, y1, x, y2, 'd')}${arrow(x, y1, -90)}${arrow(x, y2, 90)}` +
    `<text x="${r1(tx)}" y="${r1(ty)}" text-anchor="middle" transform="rotate(-90 ${r1(tx)} ${r1(ty)})">${label}</text></g>`;
}
// numbered mark: a point on the drawing and a balloon outside it
const mark = (n, px, py, bx, by) => {
  const a = Math.atan2(py - by, px - bx);
  return `<g class="dw-mark">${el.line(bx + Math.cos(a) * 11, by + Math.sin(a) * 11, px, py, 'l')}<circle class="p" cx="${r1(px)}" cy="${r1(py)}" r="2.6"/><circle class="b" cx="${r1(bx)}" cy="${r1(by)}" r="11"/><text x="${r1(bx)}" y="${r1(by + 4.6)}" text-anchor="middle">${n}</text></g>`;
};
// a person of 1,75 m for scale, k px per cubit
function man(x, yBase, k) {
  const h = MAN * k, u = h / 8;
  return `<path class="dw-man" d="M${r1(x)} ${r1(yBase - h)}a${r1(u * 0.5)} ${r1(u * 0.55)} 0 1 1 -0.01 0Z M${r1(x - u * 0.95)} ${r1(yBase - h + u * 1.4)}h${r1(u * 1.9)}l${r1(u * 0.15)} ${r1(u * 2.9)}h${r1(-u * 0.4)}l${r1(-u * 0.12)} ${r1(-u * 2)}v${r1(u * 5.7)}h${r1(-u * 0.6)}v${r1(-u * 3.4)}h${r1(-u * 0.1)}v${r1(u * 3.4)}h${r1(-u * 0.6)}v${r1(-u * 5.7)}l${r1(-u * 0.12)} ${r1(u * 2)}h${r1(-u * 0.4)}Z"/>`;
}
function ruler(x, y, k, m = 1, label = `${m} м`) {
  const w = (m / CUB) * k;
  let t = '';
  for (let i = 0; i < 5; i++) t += el.rect(x + (w * i) / 5, y, w / 5, 5, i % 2 ? 'dw-r0' : 'dw-r1');
  return `<g class="dw-ruler">${t}${el.text(x + w / 2, y + 20, label)}</g>`;
}

// ---- oblique view: x to the right, y into the depth, z up
function space(ox, oy, k, ax = [0.94, 0.2], ay = [0.6, -0.34]) {
  const p = (x, y, z) => [ox + k * (x * ax[0] + y * ay[0]), oy + k * (x * ax[1] + y * ay[1] - z)];
  const face = (a, cls, sh) => el.poly(a, cls) + (sh ? el.poly(a, `dw-sh${sh}`) : '');
  const box = (x, y, z, l, w, h, cls) =>
    face([p(x, y, z), p(x + l, y, z), p(x + l, y, z + h), p(x, y, z + h)], cls, 1) +
    face([p(x + l, y, z), p(x + l, y + w, z), p(x + l, y + w, z + h), p(x + l, y, z + h)], cls, 2) +
    face([p(x, y, z + h), p(x + l, y, z + h), p(x + l, y + w, z + h), p(x, y + w, z + h)], cls, 0);
  const pole = (a, b, w, cls) => { const [x1, y1] = p(...a), [x2, y2] = p(...b); return el.line(x1, y1, x2, y2, `${cls} o`).replace('/>', ` stroke-width="${w + 2}"/>`) + el.line(x1, y1, x2, y2, cls).replace('/>', ` stroke-width="${w}"/>`); };
  const horn = (x, y, z, s, cls) => { const a = p(x, y, z), b = p(x + s, y, z), c = p(x + s, y + s, z), t = p(x + s / 2, y + s / 2, z + s * 1.5); return el.poly([a, b, t], cls) + el.poly([a, b, t], 'dw-sh1') + el.poly([b, c, t], cls) + el.poly([b, c, t], 'dw-sh2'); };
  const ring = (x, y, z, r) => { const [a, b] = p(x, y, z); return el.circle(a, b, r, 'dw-ring'); };
  return { p, box, pole, horn, ring, face };
}
const svg = (h, title, body) => `<svg class="dw-svg" viewBox="0 0 760 ${h}" role="img" aria-label="${title}"><title>${title}</title>${body}</svg>`;
const out = (h, title, body, notes) => ({ svg: svg(h, title, body), notes });

// ---- Noah's ark: Gen 6:14-16
function ark() {
  const s = space(40, 128, 1.72, [0.985, 0.17], [0.62, -0.36]);
  let b = el.title(20, 28, 'А', 'Общ вид');
  b += s.box(0, 0, 0, 300, 50, 30, 'dw-wood');
  for (const z of [10, 20]) b += el.line(...s.p(0, 0, z), ...s.p(300, 0, z), 'dw-hid') + el.line(...s.p(300, 0, z), ...s.p(300, 50, z), 'dw-hid');
  b += s.face([s.p(0, 0, 28), s.p(300, 0, 28), s.p(300, 0, 29), s.p(0, 0, 29)], 'dw-open') + s.face([s.p(300, 0, 28), s.p(300, 50, 28), s.p(300, 50, 29), s.p(300, 0, 29)], 'dw-open');
  b += s.face([s.p(178, 0, 10.8), s.p(190, 0, 10.8), s.p(190, 0, 18.5), s.p(178, 0, 18.5)], 'dw-door');
  b += mark(1, ...s.p(60, 0, 28.5), 90, 58) + mark(2, ...s.p(184, 0, 14), 330, 240) + mark(3, ...s.p(100, 0, 5), 170, 225);
  // side
  const k = 1.9, x = 60, y = 318;
  b += el.title(20, 296, 'Б', 'Отстрани') + el.rect(x, y, 300 * k, 30 * k, 'dw-wood') + el.rect(x, y + k, 300 * k, k * 1.4, 'dw-open');
  for (const q of [1, 2]) b += el.line(x, y + 10 * q * k, x + 300 * k, y + 10 * q * k, 'dw-hid');
  b += el.rect(x + 178 * k, y + 11.5 * k, 12 * k, 8 * k, 'dw-door');
  b += dimH(x, x + 300 * k, y + 30 * k + 20, lab(300), y + 30 * k) + dimV(x + 300 * k + 20, y, y + 30 * k, lak(30), x + 300 * k);
  const f = 105 / CUB * k;
  b += `<g class="dw-cmp">${el.line(x, y + 122, x + f, y + 122, 'c')}${el.line(x, y + 116, x, y + 128, 'c')}${el.line(x + f, y + 116, x + f, y + 128, 'c')}</g>` + el.text(x + f / 2, y + 142, 'за сравнение: футболно игрище, 105 м');
  // section
  const K = 4, X = 90, Y = 516;
  b += el.title(20, 494, 'В', 'Напречен разрез') + el.rect(X, Y, 50 * K, 30 * K, 'dw-wood');
  for (const q of [1, 2]) b += el.line(X, Y + 10 * q * K, X + 50 * K, Y + 10 * q * K, 'dw-hid');
  b += el.rect(X, Y + K, 4, K * 1.4, 'dw-open') + el.rect(X + 50 * K - 4, Y + K, 4, K * 1.4, 'dw-open');
  [1, 2, 3].forEach(q => (b += el.text(X + 25 * K, Y + (30 - 10 * q + 6) * K, `${q}. етаж`)));
  b += dimH(X, X + 50 * K, Y + 30 * K + 20, lab(50), Y + 30 * K) + dimV(X - 22, Y, Y + 30 * K, lab(30), X);
  b += el.ground(X - 5, X + 50 * K + 120, Y + 30 * K) + man(X + 50 * K + 50, Y + 30 * K, K) + el.text(X + 50 * K + 66, Y + 30 * K - 8, 'човек 1,75 м', 'dw-t', 'start');
  return out(690, 'Ноевият ковчег – чертеж по Битие 6:14–16', b, [
    'Отвор „на един лакът отгоре“ (Бит. 6:16) – тук като прорез под покрива; как точно е изглеждал, не е казано.',
    'Врата „отстрани“ – мястото и размерът ѝ не са посочени.',
    'Три етажа; деленето по равно е предположение. Евр. тева значи „сандък“ – текстът не споменава кил, нос или платна.']);
}

// ---- Ark of the covenant: Exo 25:10-22
function covenantArk() {
  const s = space(96, 268, 98), L = 2.5, W = 1.5, H = 1.5;
  let b = el.title(20, 28, 'А', 'Общ вид');
  b += s.pole([-0.55, W + 0.07, 0.2], [L + 0.55, W + 0.07, 0.2], 7, 'dw-pole');
  b += s.box(0, 0, 0, L, W, H, 'dw-gold') + s.box(-0.03, -0.03, H - 0.05, L + 0.06, W + 0.06, 0.12, 'dw-gold2');
  // cherubim: only posture is told – wings upward, covering the lid, faces toward each other
  const ch = (x, dir) => { const [a, c] = s.p(x, W / 2, H + 0.07), u = 98; return el.path(`M${r1(a - 11)} ${r1(c)}l4 ${-u * 0.42}h14l4 ${u * 0.42}Z`, 'dw-hidf') + el.circle(a, c - u * 0.52, 9, 'dw-hidf') + el.path(`M${r1(a)} ${r1(c - u * 0.36)}C${r1(a + dir * 10)} ${r1(c - u * 0.95)} ${r1(a + dir * 60)} ${r1(c - u * 1.02 + dir * 8)} ${r1(a + dir * 104)} ${r1(c - u * 0.7 + dir * 20)}C${r1(a + dir * 70)} ${r1(c - u * 0.6 + dir * 12)} ${r1(a + dir * 30)} ${r1(c - u * 0.45)} ${r1(a)} ${r1(c - u * 0.2)}Z`, 'dw-hidf'); };
  b += ch(0.22, 1) + ch(L - 0.22, -1);
  b += s.pole([-0.55, -0.08, 0.2], [L + 0.55, -0.08, 0.2], 7, 'dw-pole') + s.ring(0.16, -0.05, 0.2, 9) + s.ring(L - 0.16, -0.05, 0.2, 9);
  b += mark(1, ...s.p(0.28, W / 2, H + 0.4), 60, 70) + mark(2, ...s.p(1.6, 0.1, H + 0.07), 470, 90) + mark(3, ...s.p(L + 0.03, 0.9, H), 480, 160) + mark(4, ...s.p(0.16, -0.05, 0.2), 60, 330) + mark(5, ...s.p(L + 0.4, -0.08, 0.2), 440, 365);
  const k = 84, x = 66, y = 440;
  b += el.title(20, 414, 'Б', 'Отпред') + el.rect(x, y, L * k, H * k, 'dw-gold') + el.rect(x - 3, y - 6, L * k + 6, 10, 'dw-gold2') + el.rect(x - 34, y + H * k - 24, L * k + 68, 7, 'dw-polef') + el.circle(x + 16, y + H * k - 20.5, 8, 'dw-ring') + el.circle(x + L * k - 16, y + H * k - 20.5, 8, 'dw-ring');
  b += dimH(x, x + L * k, y + H * k + 22, lab(2.5), y + H * k);
  const X = 480;
  b += el.title(436, 414, 'В', 'Отстрани') + el.rect(X, y, W * k, H * k, 'dw-gold') + el.rect(X - 3, y - 6, W * k + 6, 10, 'dw-gold2') + el.circle(X - 6, y + H * k - 20, 5, 'dw-polef') + el.circle(X + W * k + 6, y + H * k - 20, 5, 'dw-polef');
  b += dimH(X, X + W * k, y + H * k + 22, lab(1.5), y + H * k) + dimV(X + W * k + 32, y, y + H * k, lab(1.5), X + W * k + 8);
  b += ruler(560, 330, 84, 0.5, '50 см (изгледи Б и В)');
  return out(620, 'Ковчегът на завета – чертеж по Изход 25:10–22', b, [
    'Два херувима от изковано злато в двата края на капака: крилата им са разперени нагоре и го закриват, лицата им са едно срещу друго (25:18–20). Видът и размерът им не са описани.',
    'Умилостивилище – капак от чисто злато, 2,5 × 1,5 лакътя (25:17).',
    'Златен венец наоколо (25:11).',
    'Четири златни халки „на четирите му крака“ (25:12) – точната височина не е дадена.',
    'Върлини от акация, обковани със злато; не се изваждат (25:13–15).']);
}

// ---- Table of the showbread: Exo 25:23-30
function table() {
  const s = space(96, 262, 108), L = 2, W = 1, H = 1.5, leg = 0.1, rim = 1 / 6;
  let b = el.title(20, 28, 'А', 'Общ вид');
  b += s.pole([-0.4, W + 0.05, 1.12], [L + 0.4, W + 0.05, 1.12], 6, 'dw-pole');
  for (const [x, y] of [[0.03, W - leg - 0.03], [L - leg - 0.03, W - leg - 0.03]]) b += s.box(x, y, 0, leg, leg, H - 0.1, 'dw-gold');
  b += s.box(0.03, W - 0.09, H - 0.1 - rim, L - 0.06, 0.05, rim, 'dw-gold');
  for (const [x, y] of [[0.03, 0.03], [L - leg - 0.03, 0.03]]) b += s.box(x, y, 0, leg, leg, H - 0.1, 'dw-gold');
  b += s.box(0.03, 0.03, H - 0.1 - rim, L - 0.06, W - 0.06, rim, 'dw-gold') + s.box(0, 0, H - 0.1, L, W, 0.1, 'dw-gold2');
  for (let c = 1; c >= 0; c--) for (let i = 0; i < 6; i++) { const [x, y] = s.p(0.2 + i * 0.32, 0.28 + c * 0.45, H + 0.02); b += el.ellipse(x, y, 15, 7, 'dw-bread'); }
  b += s.pole([-0.4, -0.05, 1.12], [L + 0.4, -0.05, 1.12], 6, 'dw-pole') + s.ring(0.09, -0.02, 1.12, 7) + s.ring(L - 0.09, -0.02, 1.12, 7);
  b += mark(1, ...s.p(1.2, 0.73, H + 0.02), 300, 40) + mark(2, ...s.p(L, 0.6, H - 0.05), 480, 120) + mark(3, ...s.p(1.1, 0.03, H - 0.2), 215, 300) + mark(4, ...s.p(0.09, -0.02, 1.12), 40, 190);
  const k = 92, x = 96, y = 392;
  b += el.title(20, 368, 'Б', 'Отпред') + el.rect(x + 3, y + 9, 11, H * k - 9, 'dw-gold') + el.rect(x + L * k - 14, y + 9, 11, H * k - 9, 'dw-gold') + el.rect(x + 3, y + 9, L * k - 6, rim * k, 'dw-gold') + el.rect(x, y, L * k, 9, 'dw-gold2');
  b += el.rect(x - 30, y + 28, L * k + 60, 6, 'dw-polef') + el.circle(x + 9, y + 31, 6.5, 'dw-ring') + el.circle(x + L * k - 9, y + 31, 6.5, 'dw-ring');
  b += dimH(x, x + L * k, y + H * k + 22, lab(2), y + H * k) + dimV(x - 46, y, y + H * k, lab(1.5), x - 30) + el.ground(x - 20, x + L * k + 20, y + H * k);
  const X = 430, Y = 420;
  b += el.title(400, 368, 'В', 'Отгоре – 12 хляба в два реда') + el.rect(X, Y, L * k, W * k, 'dw-gold');
  for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++) b += el.ellipse(X + 20 + i * 28.8, Y + 26 + r * 40, 12, 14, 'dw-bread');
  b += dimH(X, X + L * k, Y + W * k + 22, lab(2), Y + W * k) + dimV(X + L * k + 22, Y, Y + W * k, lab(1), X + L * k);
  b += ruler(560, 300, k, 0.5, '50 см (изгледи Б и В)');
  return out(590, 'Трапезата за присъствените хлябове – чертеж по Изход 25:23–30', b, [
    'Дванадесет хляба в два реда по шест (Лев. 24:5–6). Формата им не е описана.',
    'Златен венец около плота (25:24).',
    'Рамка, широка една длан (≈ 7 см), също със златен венец (25:25).',
    'Четири златни халки при краката, „до рамката“ – за върлините (25:26–28).']);
}

// ---- Lampstand: Exo 25:31-40 (no measures given)
function lampstand() {
  const cx = 380, top = 96, R = [66, 132, 198], base = 420;
  let b = el.title(20, 28, 'А', 'Отпред');
  const tube = (d, w = 9) => `<path class="dw-tube o" d="${d}" stroke-width="${w + 2.4}"/><path class="dw-tube" d="${d}" stroke-width="${w}"/>`;
  b += el.path(`M${cx - 74} ${base}q0 -14 26 -16q34 -6 38 -26h20q4 20 38 26q26 2 26 16Z`, 'dw-hidf');
  for (const r of [...R].reverse()) b += tube(`M${cx - r} ${top}A${r} ${r} 0 0 0 ${cx + r} ${top}`);
  b += tube(`M${cx} ${top}V${base - 40}`, 11);
  const cup = (x, y, a) => `<g transform="translate(${r1(x)} ${r1(y)}) rotate(${r1(a)})"><path class="dw-gold" d="M-10,-11C-9,-2 -5,3 0,3C5,3 9,-2 10,-11C6,-7 3,-6 0,-11C-3,-6 -6,-7 -10,-11Z"/><ellipse class="dw-gold2" cx="0" cy="6" rx="6.5" ry="3.8"/></g>`;
  for (const r of R) for (const s of [-1, 1]) for (const t of [16, 38, 60]) { const th = (t * Math.PI) / 180; b += cup(cx + s * r * Math.cos(th), top + r * Math.sin(th), s * t); }
  for (const y of [top + 34, top + 100, top + 166, top + 232]) b += cup(cx, y, 0);
  for (const r of R) b += el.ellipse(cx, top + r + 9, 11, 5.5, 'dw-gold2');
  for (const x of [...R.map(r => cx - r), cx, ...R.map(r => cx + r)]) b += el.path(`M${x - 15} ${top - 8}q15 14 30 0l-5 -7h-18Z`, 'dw-gold') + el.path(`M${x} ${top - 38}q8 13 0 22q-8 -9 0 -22Z`, 'dw-flame');
  b += mark(1, cx + 198, top - 6, cx + 262, top - 34) + mark(2, cx + 198 * Math.cos(0.66), top + 198 * Math.sin(0.66), cx + 262, top + 150) + mark(3, cx, top + 236, cx - 110, top + 270) + mark(4, cx, top + 75, cx - 262, top + 70) + mark(5, cx + 60, base - 8, cx + 160, base - 30);
  return out(445, 'Светилникът – чертеж по Изход 25:31–40', b, [
    'Седем светила (25:37).',
    'Шест ръкава, по три от всяка страна; на всеки – три чашки като бадемов цвят, с пъпка и цвят (25:32–33).',
    'На самото стъбло – четири чашки (25:34).',
    'По една пъпка под всяка двойка ръкави (25:35).',
    'Основата не е описана (пунктир). Размери няма – само теглото: един талант чисто злато, ≈ 34 кг (25:39). Дъгообразните ръкави са по релефа на Титовата арка в Рим.']);
}

// ---- Altar of burnt offering: Exo 27:1-8
function altar() {
  const s = space(70, 258, 44), L = 5, H = 3;
  let b = el.title(20, 28, 'А', 'Общ вид');
  b += s.pole([-1, L + 0.12, 1.5], [L + 1, L + 0.12, 1.5], 6, 'dw-pole');
  b += s.box(0, 0, 0, L, L, H, 'dw-bronze') + s.face([s.p(0.35, 0.35, H), s.p(L - 0.35, 0.35, H), s.p(L - 0.35, L - 0.35, H), s.p(0.35, L - 0.35, H)], 'dw-dark');
  const g = []; for (let i = 0; i <= 14; i++) g.push(el.line(...s.p((L * i) / 14, 0, 0), ...s.p((L * i) / 14, 0, 1.5), 'dw-mesh'), el.line(...s.p(L, (L * i) / 14, 0), ...s.p(L, (L * i) / 14, 1.5), 'dw-mesh'));
  for (let i = 0; i <= 4; i++) g.push(el.line(...s.p(0, 0, i * 0.375), ...s.p(L, 0, i * 0.375), 'dw-mesh'), el.line(...s.p(L, 0, i * 0.375), ...s.p(L, L, i * 0.375), 'dw-mesh'));
  b += g.join('');
  for (const [x, y] of [[0, L - 0.4], [L - 0.4, L - 0.4], [0, 0], [L - 0.4, 0]]) b += s.horn(x, y, H, 0.4, 'dw-bronze');
  b += s.pole([-1, -0.12, 1.5], [L + 1, -0.12, 1.5], 6, 'dw-pole') + s.ring(0.25, -0.05, 1.5, 7) + s.ring(L - 0.25, -0.05, 1.5, 7);
  b += mark(1, ...s.p(0.2, 0.2, H + 0.35), 50, 90) + mark(2, ...s.p(2.2, 0, 0.8), 130, 318) + mark(3, ...s.p(0.25, -0.05, 1.5), 40, 262) + mark(4, ...s.p(2.6, 2.6, H), 250, 50);
  b += el.ground(470, 720, 300) + man(520, 300, 44) + el.text(550, 292, 'човек 1,75 м (мащаб на А)', 'dw-t', 'start');
  const k = 40, x = 110, y = 410;
  b += el.title(20, 372, 'Б', 'Отпред') + el.rect(x, y, L * k, H * k, 'dw-bronze') + el.path(`M${x} ${y}l3 -20l13 20Z M${x + L * k} ${y}l-3 -20l-13 20Z`, 'dw-bronze');
  for (let i = 0; i <= 14; i++) b += el.line(x + (L * k * i) / 14, y + H * k / 2, x + (L * k * i) / 14, y + H * k, 'dw-mesh');
  for (let i = 0; i < 4; i++) b += el.line(x, y + H * k / 2 + i * 15, x + L * k, y + H * k / 2 + i * 15, 'dw-mesh');
  b += el.rect(x - 30, y + H * k / 2 - 3, L * k + 60, 6, 'dw-polef') + el.circle(x + 10, y + H * k / 2, 6.5, 'dw-ring') + el.circle(x + L * k - 10, y + H * k / 2, 6.5, 'dw-ring');
  b += dimH(x, x + L * k, y + H * k + 22, lab(5), y + H * k) + dimV(x - 46, y, y + H * k, lab(3), x - 30);
  const X = 440, Y = 392, q = 34;
  b += el.title(400, 372, 'В', 'Отгоре') + el.rect(X, Y, L * q, L * q, 'dw-bronze') + el.rect(X + 12, Y + 12, L * q - 24, L * q - 24, 'dw-dark');
  for (const [a, c] of [[0, 0], [1, 0], [0, 1], [1, 1]]) b += el.rect(X + a * (L * q - 15), Y + c * (L * q - 15), 15, 15, 'dw-bronze');
  b += dimH(X, X + L * q, Y + L * q + 22, lab(5), Y + L * q) + dimV(X + L * q + 22, Y, Y + L * q, lab(5), X + L * q);
  return out(612, 'Олтарът за всеизгаряне – чертеж по Изход 27:1–8', b, [
    'Рогове на четирите ъгъла, „от самия него“ (27:2) – формата не е описана.',
    'Бронзова решетка като мрежа, под ръба, „до половината на олтара“ (27:4–5). Тълкува се различно – тук като обшивка на долната половина.',
    'Четири бронзови халки на краищата на решетката; върлини от акация, обковани с бронз (27:4–7).',
    'Кух, от дъски (27:8); акация, обкована с мед (27:1–2).']);
}

// ---- Altar of incense: Exo 30:1-10
function incenseAltar() {
  const s = space(110, 318, 112), H = 2;
  let b = el.title(20, 28, 'А', 'Общ вид');
  b += s.pole([-0.5, 1.06, 1.68], [1.5, 1.06, 1.68], 6, 'dw-pole');
  b += s.box(0, 0, 0, 1, 1, H, 'dw-gold') + s.box(-0.03, -0.03, H - 0.16, 1.06, 1.06, 0.08, 'dw-gold2') + s.box(0, 0, H - 0.08, 1, 1, 0.08, 'dw-gold');
  for (const [x, y] of [[0, 0.88], [0.88, 0.88], [0, 0], [0.88, 0]]) b += s.horn(x, y, H, 0.12, 'dw-gold');
  b += s.pole([-0.5, -0.06, 1.68], [1.5, -0.06, 1.68], 6, 'dw-pole') + s.ring(0.12, -0.04, 1.68, 7) + s.ring(0.88, -0.04, 1.68, 7);
  b += mark(1, ...s.p(0.06, 0.06, H + 0.1), 60, 84) + mark(2, ...s.p(1.03, 0.6, H - 0.12), 350, 110) + mark(3, ...s.p(0.88, -0.04, 1.68), 330, 250);
  const k = 104, x = 500, y = 90;
  b += el.title(420, 28, 'Б', 'Отпред') + el.rect(x, y, k, H * k, 'dw-gold') + el.path(`M${x} ${y}l2 -16l11 16Z M${x + k} ${y}l-2 -16l-11 16Z`, 'dw-gold') + el.rect(x - 4, y + 9, k + 8, 8, 'dw-gold2');
  b += el.rect(x - 34, y + 30, k + 68, 6, 'dw-polef') + el.circle(x + 13, y + 33, 6.5, 'dw-ring') + el.circle(x + k - 13, y + 33, 6.5, 'dw-ring');
  b += dimH(x, x + k, y + H * k + 22, lab(1), y + H * k) + dimV(x + k + 56, y, y + H * k, lab(2), x + k + 34) + el.ground(x - 50, x + k + 36, y + H * k);
  b += ruler(410, 365, k, 0.5, '50 см (изглед Б)');
  return out(405, 'Кадилният олтар – чертеж по Изход 30:1–10', b, [
    'Рогове „от самия него“ (30:2). Квадратен: лакът на лакът, висок два лакътя.',
    'Златен венец наоколо (30:3).',
    'Две златни халки под венеца, от двете страни – за върлините (30:4). Стои пред завесата, пред ковчега (30:6).']);
}

// ---- Tabernacle and court (plan): Exo 26; 27:9-19
function tabernacle() {
  const k = 5.7, x = 100, y = 96, L = 100 * k, W = 50 * k;
  let b = el.title(20, 28, 'А', 'План на двора') + el.rect(x, y, L, W, 'dw-court');
  for (let i = 0; i <= 20; i++) b += el.circle(x + i * 5 * k, y, 2.6, 'dw-post') + el.circle(x + i * 5 * k, y + W, 2.6, 'dw-post');
  for (let i = 1; i < 10; i++) b += el.circle(x, y + i * 5 * k, 2.6, 'dw-post') + el.circle(x + L, y + i * 5 * k, 2.6, 'dw-post');
  b += el.rect(x + L - 3.5, y + 15 * k, 7, 20 * k, 'dw-gate');
  const tx = x + 20 * k, ty = y + 20 * k, mid = y + 25 * k;
  b += el.rect(tx, ty, 30 * k, 10 * k, 'dw-tent') + el.line(tx + 10 * k, ty, tx + 10 * k, ty + 10 * k, 'dw-veil') + el.line(tx + 30 * k, ty, tx + 30 * k, ty + 10 * k, 'dw-veil');
  b += el.rect(tx + 4.25 * k, mid - 1.25 * k, 1.5 * k, 2.5 * k, 'dw-gold') + el.rect(tx + 11.2 * k, mid - k * 0.6, 1.2 * k, 1.2 * k, 'dw-gold') + el.rect(tx + 18 * k, ty + 1 * k, 2 * k, k, 'dw-gold') + el.circle(tx + 19 * k, ty + 8.4 * k, 0.8 * k, 'dw-gold');
  b += el.circle(x + 61 * k, mid, 1.4 * k, 'dw-bronze') + el.rect(x + 72.5 * k, mid - 2.5 * k, 5 * k, 5 * k, 'dw-bronze');
  b += dimH(x, x + L, y + W + 26, lab(100), y + W) + dimV(x - 26, y, y + W, lab(50), x) + dimH(tx, tx + 30 * k, ty - 20, lak(30), ty) + dimV(tx - 18, ty, ty + 10 * k, lak(10), tx) + dimV(x + L + 24, y + 15 * k, y + 35 * k, lak(20), x + L);
  b += mark(1, tx + 5 * k, mid, tx + 1 * k, y + W - 34) + mark(2, tx + 11.8 * k, mid, tx + 9 * k, y + W - 34) + mark(4, tx + 19 * k, ty + 8.4 * k, tx + 18 * k, y + W - 34) + mark(3, tx + 19 * k, ty + 1.5 * k, tx + 36 * k, y + 40) + mark(5, x + 61 * k, mid, x + 61 * k, y + W - 34) + mark(6, x + 75 * k, mid, x + 75 * k, y + W - 34) + mark(7, x + L, y + 18 * k, x + L - 50, y + 40) + mark(8, tx + 10 * k, ty + 2, tx + 1.5 * k, y + 40);
  b += `<g class="dw-north" transform="translate(716 56)"><path d="M0 -26L7 0H-7Z"/><path class="s" d="M0 26L7 0H-7Z"/></g>` + el.text(716, 24, 'С') + el.text(740, 61, 'И');
  // the tent itself
  const s = space(120, 640, 11.5, [0.97, 0.13], [0.6, -0.36]);
  b += el.title(20, 470, 'Б', 'Скинията – дъски и завеси');
  b += s.box(0, 0, 0, 30, 10, 10, 'dw-gold');
  for (let i = 1; i < 20; i++) b += el.line(...s.p(i * 1.5, 0, 0), ...s.p(i * 1.5, 0, 10), 'dw-mesh');
  b += s.face([s.p(30, 0, 0), s.p(30, 10, 0), s.p(30, 10, 10), s.p(30, 0, 10)], 'dw-cloth2');
  for (let i = 0; i <= 4; i++) b += el.line(...s.p(30, i * 2.5, 0), ...s.p(30, i * 2.5, 10), 'dw-postl');
  b += s.face([s.p(-0.1, 0, 10), s.p(30, 0, 10), s.p(30, 10, 10), s.p(0, 10, 10)], 'dw-cloth2') + s.face([s.p(0, -0.1, 7.6), s.p(30, -0.1, 7.6), s.p(30, 0, 10), s.p(0, 0, 10)], 'dw-cloth2') + el.line(...s.p(10, 0, 10), ...s.p(10, 10, 10), 'dw-hid');
  b += mark(9, ...s.p(8, 0, 4), 80, 690) + mark(10, ...s.p(20, 5, 10), 420, 504) + mark(11, ...s.p(30, 6, 5), 600, 590) + man(560, 695, 11.5) + el.text(576, 690, 'човек 1,75 м', 'dw-t', 'start');
  return out(716, 'Скинията и дворът – план по Изход 26–27', b, [
    'Ковчегът – в Пресвето (10 × 10 × 10 лакътя).', 'Кадилният олтар – пред завесата (30:6).', 'Трапезата – от северната страна (26:35; 40:22).', 'Светилникът – срещу нея, на юг (26:35; 40:24).',
    'Умивалникът – между шатъра и олтара (30:18); размер не е даден.', 'Олтарът за всеизгаряне – пред входа (40:6).', 'Вход на двора – завеса 20 лакътя, на изток (27:13–16).', 'Завесата между Светилището и Пресвето (26:33).',
    'По 20 дъски на север и юг, всяка 10 × 1,5 лакътя = 30 лакътя дължина (26:16–20). Ширината 10 е изведена от дъските отзад (26:22–25).', 'Покривала: лен, козина, овнешки кожи и още едно отгоре (26:1–14) – показано е само разположението.', 'Входна завеса на пет стълба (26:36–37). Мястото на скинията в двора не е посочено – тук е по традиционната реконструкция.']);
}

// ---- Solomon's temple: 1Ki 6
function temple() {
  const k = 6.6, x = 130, y = 116;
  let b = el.title(20, 28, 'А', 'План');
  b += el.rect(x - 6 * k, y - 6 * k, 66 * k, 32 * k, 'dw-hidf') + el.rect(x, y, 60 * k, 20 * k, 'dw-stone') + el.rect(x + 60 * k, y, 10 * k, 20 * k, 'dw-stone') + el.line(x + 20 * k, y, x + 20 * k, y + 20 * k, 'dw-veil') + el.line(x + 60 * k, y + 5 * k, x + 60 * k, y + 15 * k, 'dw-veil');
  b += el.circle(x + 73 * k, y + 4 * k, 1.9 * k, 'dw-bronze') + el.circle(x + 73 * k, y + 16 * k, 1.9 * k, 'dw-bronze');
  b += el.text(x + 10 * k, y + 11 * k, 'Пресвето') + el.text(x + 40 * k, y + 11 * k, 'Светилище') + el.text(x + 65 * k, y + 11 * k, 'Притвор');
  b += dimH(x, x + 20 * k, y + 26 * k + 22, lak(20), y + 26 * k) + dimH(x + 20 * k, x + 60 * k, y + 26 * k + 22, lak(40), y + 26 * k) + dimH(x + 60 * k, x + 70 * k, y + 26 * k + 22, '10', y + 26 * k) + dimV(x - 6 * k - 22, y, y + 20 * k, lab(20), x - 6 * k);
  b += mark(1, x + 30 * k, y - 3 * k, x + 34 * k, y - 60) + mark(2, x + 73 * k, y + 16 * k, x + 81 * k, y + 21 * k) + mark(3, x + 73 * k, y + 4 * k, x + 81 * k, y - 1 * k) + mark(4, x + 20 * k, y + 4 * k, x + 14 * k, y - 60);
  b += `<g class="dw-north" transform="translate(716 52)"><path d="M0 -24L7 0H-7Z"/><path class="s" d="M0 24L7 0H-7Z"/></g>` + el.text(716, 22, 'С') + el.text(740, 57, 'И');
  const g = 640;
  b += el.title(20, 386, 'Б', 'Надлъжен разрез') + el.rect(x, g - 30 * k, 60 * k, 30 * k, 'dw-stone') + el.rect(x, g - 20 * k, 20 * k, 20 * k, 'dw-gold') + el.line(x + 20 * k, g - 20 * k, x + 20 * k, g, 'dw-veil') + el.rect(x + 60 * k, g - 30 * k, 10 * k, 30 * k, 'dw-hidf');
  b += el.rect(x - 6 * k, g - 15 * k, 6 * k, 15 * k, 'dw-hidf') + el.line(x - 6 * k, g - 5 * k, x, g - 5 * k, 'dw-hid') + el.line(x - 6 * k, g - 10 * k, x, g - 10 * k, 'dw-hid');
  b += el.rect(x + 73 * k - 6, g - 18 * k, 12, 18 * k, 'dw-bronze') + el.path(`M${x + 73 * k - 6} ${g - 18 * k}q-6 -14 0 -33h12q6 19 0 33Z`, 'dw-bronze') + man(x + 82 * k, g, k) + el.ground(40, 740, g);
  b += el.text(x + 10 * k, g - 9 * k, 'Пресвето') + el.text(x + 40 * k, g - 14 * k, 'Светилище') + el.text(x + 65 * k, g - 14 * k, 'Притвор', 'dw-t');
  b += dimV(x - 6 * k - 22, g - 30 * k, g, lab(30), x) + dimH(x, x + 60 * k, g + 24, lab(60), g) + dimV(x + 26 * k, g - 20 * k, g, lak(20), x + 20 * k);
  b += mark(5, x + 65 * k, g - 28 * k, x + 80 * k, g - 30 * k) + mark(6, x - 3 * k, g - 12 * k, x - 2.6 * k, g - 22 * k);
  return out(690, 'Соломоновият храм – план и разрез по 3 Царе 6', b, [
    'Странични стаи около храма (6:5–6, 10).', 'Яхин – десният, южен стълб (7:21).', 'Воаз – левият, северен стълб (7:21).', 'Пресвето – куб 20 × 20 × 20 лакътя, обковано със злато (6:20); пред него врати (6:31) и завеса (2 Лет. 3:14).',
    'Височината на притвора не е дадена в 3 Царе; 2 Лет. 3:4 има 120 лакътя – вероятно грешка при преписване, затова е с пунктир.', 'Три етажа, всеки висок 5 лакътя, широки 5, 6 и 7 (6:6, 10). Размерите са вътрешни; дебелината на стените не е посочена.']);
}

// ---- Jachin and Boaz: 1Ki 7:15-22
function pillars() {
  const k = 16, g = 440, D = (12 / Math.PI) * k, cx = 250, cy = g - 18 * k;
  let b = el.title(20, 28, 'А', 'Единият от двата еднакви стълба');
  b += `<defs><linearGradient id="dwCyl" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".34"/><stop offset=".3" stop-color="#fff" stop-opacity=".22"/><stop offset="1" stop-color="#000" stop-opacity=".4"/></linearGradient></defs>`;
  const cap = `M${r1(cx - D / 2)} ${cy}C${r1(cx - D / 2 - 26)} ${cy - 24} ${r1(cx - D / 2 - 20)} ${cy - 50} ${r1(cx - D / 2 - 6)} ${cy - 5 * k}H${r1(cx + D / 2 + 6)}C${r1(cx + D / 2 + 20)} ${cy - 50} ${r1(cx + D / 2 + 26)} ${cy - 24} ${r1(cx + D / 2)} ${cy}Z`;
  b += el.rect(cx - D / 2, cy, D, 18 * k, 'dw-bronze') + `<rect x="${r1(cx - D / 2)}" y="${cy}" width="${r1(D)}" height="${18 * k}" fill="url(#dwCyl)"/>` + el.path(cap, 'dw-bronze') + `<path d="${cap}" fill="url(#dwCyl)"/>`;
  for (let i = 0; i < 9; i++) b += el.path(`M${r1(cx - D / 2 + (D * i) / 9)} ${cy - 40}l${r1(D / 18)} -9l${r1(D / 18)} 9l${r1(-D / 18)} 9Z`, 'dw-net');
  for (const [q, yy] of [[0, cy - 9], [1, cy - 21]]) for (let i = 0; i < 9 - q; i++) b += el.circle(cx - D / 2 - 6 + ((i + 0.5 + q * 0.5) * (D + 12)) / 9, yy, 4, 'dw-pom');
  for (let i = 0; i < 5; i++) b += el.path(`M${r1(cx - 32 + i * 16)} ${cy - 5 * k}q-10 -14 0 -24q10 10 0 24Z`, 'dw-lily');
  b += dimV(cx + D / 2 + 62, cy, g, lab(18), cx + D / 2) + dimV(cx + D / 2 + 62, cy - 5 * k, cy, lak(5), cx + D / 2 + 20) + dimH(cx - D / 2, cx + D / 2, g + 24, '≈ 1,7 м', g);
  b += el.ground(60, 480, g) + man(120, g, k) + el.text(120, g + 20, 'човек 1,75 м');
  b += mark(1, cx - D / 2 + 2, cy - 5 * k - 8, 110, 66) + mark(2, cx - D / 2, cy - 21, 110, 116) + mark(3, cx - D / 2 + 6, cy - 40, 110, 166);
  // section
  const X = 610, Y = 210, R = 74, w = R - (0.074 / ((12 / Math.PI) * CUB)) * 2 * R;
  b += el.title(500, 100, 'Б', 'Напречен разрез') + el.circle(X, Y, R, 'dw-bronze') + el.circle(X, Y, w, 'dw-void') + mark(4, X + (R + w) / 2, Y, X + R + 32, Y - 40) + dimH(X - R, X + R, Y + R + 24, '≈ 3,8 лакътя', Y + R);
  return out(490, 'Стълбовете Яхин и Воаз – чертеж по 3 Царе 7:15–22', b, [
    'Горе – „като кремове“ (7:19, 22).', 'По 200 нара в два реда около венеца (7:20).', 'Плетеница като мрежа върху венеца (7:17). Точният рисунък не е известен.',
    'Обиколка 12 лакътя ≈ 5,3 м, диаметър ≈ 1,7 м; кух, стената е четири пръста ≈ 7,4 см (Ер. 52:21). Цялата височина с венеца – 23 лакътя ≈ ' + fmtLen(23 * CUB) + '.']);
}

// ---- The bronze sea: 1Ki 7:23-26
function sea() {
  const k = 31, cx = 270, top = 106, R = 5 * k, H = 5 * k, by = top + H, g = by + 92;
  let b = el.title(20, 28, 'А', 'Отпред');
  b += `<defs><linearGradient id="dwBowl" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".32"/><stop offset=".32" stop-color="#fff" stop-opacity=".2"/><stop offset="1" stop-color="#000" stop-opacity=".38"/></linearGradient></defs>`;
  // the oxen: body seen from the side (left/right) and from the front (middle)
  const side = (x, d) => `<g class="dw-ox" transform="translate(${x} ${by + 4}) scale(${d} 1)"><path d="M0 14Q0 4 14 4H70Q84 0 92 4L104 2Q116 6 116 18L110 26Q100 28 94 24Q88 40 78 42V86H68V48H22V86H12V46Q0 40 0 14Z"/><path class="h" d="M98 4Q100 -8 110 -10"/><circle class="e" cx="104" cy="12" r="1.6"/></g>`;
  const front = x => `<g class="dw-ox"><path d="M${x - 24} ${by + 14}Q${x} ${by - 2} ${x + 24} ${by + 14}V${by + 56}H${x + 20}V${by + 90}H${x + 9}V${by + 60}H${x - 9}V${by + 90}H${x - 20}V${by + 56}H${x - 24}Z"/><path d="M${x - 13} ${by + 20}Q${x} ${by + 12} ${x + 13} ${by + 20}L${x + 8} ${by + 46}Q${x} ${by + 52} ${x - 8} ${by + 46}Z"/><path class="h" d="M${x - 12} ${by + 20}Q${x - 26} ${by + 18} ${x - 26} ${by + 8}M${x + 12} ${by + 20}Q${x + 26} ${by + 18} ${x + 26} ${by + 8}"/></g>`;
  b += side(cx - 40, -1) + side(cx + 40, 1) + front(cx);
  const bowl = `M${cx - R - 12} ${top - 8}Q${cx - R} ${top - 4} ${cx - R} ${top + 14}C${cx - R} ${by - 26} ${cx - R * 0.62} ${by} ${cx - R * 0.42} ${by}H${cx + R * 0.42}C${cx + R * 0.62} ${by} ${cx + R} ${by - 26} ${cx + R} ${top + 14}Q${cx + R} ${top - 4} ${cx + R + 12} ${top - 8}Z`;
  b += el.path(bowl, 'dw-bronze') + `<path d="${bowl}" fill="url(#dwBowl)"/>` + el.ellipse(cx, top - 8, R + 12, 11, 'dw-dark');
  for (const q of [0, 1]) for (let i = 0; i < 20 - q; i++) b += el.ellipse(cx - R + 10 + (i + q * 0.5) * ((2 * R - 20) / 19), top + 24 + q * 13, 4, 5.2, 'dw-gourd');
  b += dimH(cx - R, cx + R, top - 40, lab(10), top - 18) + dimV(cx + R + 40, top - 8, by, lab(5), cx + R + 14) + el.ground(60, 740, g) + man(530, g, k) + el.text(552, g - 8, 'човек 1,75 м', 'dw-t', 'start');
  b += mark(1, cx - R - 6, top - 4, 50, 70) + mark(2, cx - R + 12, top + 32, 50, 150) + mark(3, cx - 120, by + 30, 50, 300) + mark(4, cx - 100, by - 40, 50, 230);
  // plan
  const X = 560, Y = 520, q = 13;
  b += el.title(20, 400, 'Б', 'Отгоре – по три вола към всяка посока');
  const px = 330;
  for (let d = 0; d < 4; d++) for (const o of [-1, 0, 1]) b += `<g class="dw-ox" transform="translate(${px} ${Y}) rotate(${d * 90}) translate(${o * 34} ${-5 * q + 8})"><path d="M-9 0V-26Q-9 -32 0 -33Q9 -32 9 -26V0Z"/><path class="h" d="M-7 -30Q-15 -31 -15 -39M7 -30Q15 -31 15 -39"/></g>`;
  b += el.circle(px, Y, 5 * q, 'dw-bronze') + el.circle(px, Y, 5 * q - 3, 'dw-dark') + mark(5, px + 34, Y + 80, 470, 590);
  b += `<g class="dw-north" transform="translate(${X} ${Y})"><path d="M0 -26L7 0H-7Z"/><path class="s" d="M0 26L7 0H-7Z"/></g>` + el.text(X, Y - 33, 'С');
  return out(640, 'Бронзовото море – чертеж по 3 Царе 7:23–26', b, [
    'Ръб като на чаша, като цвят на крем (7:26). Дебелина – една длан ≈ 7 см.', 'Два реда украса като пъпки под ръба, излети заедно със съда (7:24).', 'Дванадесет вола, задните им части – навътре (7:25). Височината им не е дадена.',
    'Обиколка 30 лакътя ≈ 13,4 м; побирало 2000 вата ≈ 44 000 л (7:26), 2 Лет. 4:5 дава 3000. Формата на съда (чаша или цилиндър) не е описана.', 'По три вола към север, запад, юг и изток (7:25).']);
}

// ---- Breastpiece of the high priest: Exo 28:15-30 (stones named as in Veren)
function breastpiece(o, esc) {
  const S = 400, x = 180, y = 92, cw = S / 3, ch = S / 4;
  const HUE = [['#b0372b', '#c9b23a', '#2f8f57'], ['#2f7f6a', '#2b4fa8', '#dfe5ea'], ['#c9772a', '#8f8a86', '#7b4bb0'], ['#5fa6a0', '#a5663a', '#9aa24a']];
  let b = el.title(20, 28, 'А', 'Отпред');
  const chain = (a, c, d, e) => el.line(a, c, d, e, 'dw-chain o') + el.line(a, c, d, e, 'dw-chain');
  b += chain(x + 14, y + 8, x - 50, 44) + chain(x + S - 14, y + 8, x + S + 50, 44);
  b += el.rect(x, y, S, S, 'dw-cloth', 5) + el.rect(x + 7, y + 7, S - 14, S - 14, 'dw-stitch', 3);
  for (const [a, c] of [[14, 8], [S - 14, 8], [14, S - 10], [S - 14, S - 10]]) b += el.circle(x + a, y + c, 7, 'dw-ring');
  (o.stones || []).forEach((row, ri) => row.forEach((st, ci) => {
    const sx = x + S - cw * ci - cw / 2, sy = y + ch * ri + 38;            // Hebrew order: right to left
    b += el.ellipse(sx, sy, 37, 24, 'dw-gold') + `<ellipse class="dw-gem" cx="${r1(sx)}" cy="${r1(sy)}" rx="31" ry="18.5" style="fill:${HUE[ri][ci]}"/><path class="dw-shine" d="M${r1(sx - 20)} ${r1(sy - 5)}q8 -9 22 -9"/>`;
    b += el.text(sx, sy + 41, `<tspan>${esc(st.bg)}</tspan> <tspan class="dw-he" dx="4">${esc(st.he)}</tspan>`, 'dw-onc');
  }));
  b += dimH(x, x + S, y + S + 24, 'педя = ½ лакът (≈ 22 см)', y + S) + dimV(x + S + 40, y, y + S, 'педя (≈ 22 см)', x + S);
  b += mark(1, x - 30, 55, 70, 60) + mark(2, x + 14, y + S - 10, 70, y + S - 40) + mark(3, x + S - cw / 2 - 30, y + 30, 690, 130) + mark(4, x + 4, y + 220, 70, y + 200);
  return out(545, 'Нагръдникът на първосвещеника – по Изход 28:15–30', b, [
    'Златни верижки до раменете на ефода (28:22–25).', 'Златни халки на краищата (28:23, 26); през долните минава син ширит до ефода (28:28).', 'Дванадесет камъка в златни гнезда, четири реда по три, на всеки – името на едно племе (28:17–21). Редът тук е отдясно наляво, както се чете еврейският. Имената са от Верен; кой камък е кой днес и цветовете им не са сигурни.',
    'Квадрат, сгънат на две – „двоен“ (28:16); в него са Урим и Тумим (28:30).']);
}

export const DRAW = { ark, covenantArk, table, lampstand, altar, incenseAltar, tabernacle, temple, pillars, sea, breastpiece };
export function drawObject(o, esc) {
  const f = DRAW[o.drawing];
  if (!f) return '';
  const { svg: s, notes } = f(o, esc);
  return `${s}<ol class="dw-legend">${notes.map(n => `<li>${n}</li>`).join('')}</ol>`;
}
