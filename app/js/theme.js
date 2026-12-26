// Themes. „Моя“ is a theme the reader makes: the colours of the page AND of the letters themselves.
// Everything else (borders, soft backgrounds, lighter text) is mixed from the chosen colours.
const FIELDS = [
  ['bg', 'Фон'], ['ink', 'Текст на Библията'], ['orig', 'Еврейски и гръцки думи'],
  ['accent', 'Заглавия и номера на стихове'], ['soft', 'Обяснения и по-дребен текст'], ['sel', 'Избрана дума'],
];
const PRESETS = [
  ['Горска', { bg: '#10201a', ink: '#d9f2df', orig: '#ffd36b', accent: '#6fe08a', soft: '#9cc3a8', sel: '#39ff14' }],
  ['Синя нощ', { bg: '#0b1430', ink: '#dfe8ff', orig: '#8fe3ff', accent: '#ffb86b', soft: '#9fb0d8', sel: '#2bff88' }],
  ['Кехлибар', { bg: '#1c1206', ink: '#ffcf87', orig: '#fff0d6', accent: '#ff9d3c', soft: '#c99a5e', sel: '#3dff3d' }],
  ['Пергамент', { bg: '#f4e8cf', ink: '#2c1e0f', orig: '#7a1f1f', accent: '#1f5a4a', soft: '#66523a', sel: '#2bff3a' }],
  ['Снежна', { bg: '#ffffff', ink: '#101418', orig: '#0b4fa8', accent: '#b3261e', soft: '#505a64', sel: '#39ff14' }],
];
export const CUSTOM = PRESETS[0][1];

const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const lum = h => { const [r, g, b] = rgb(h).map(v => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const mix = (a, b, t) => { const A = rgb(a), B = rgb(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
const onIt = h => (contrast(h, '#000000') >= contrast(h, '#ffffff') ? '#000000' : '#ffffff');
const valid = c => Object.fromEntries(FIELDS.map(([k]) => [k, /^#[0-9a-f]{6}$/i.test(c?.[k]) ? c[k] : CUSTOM[k]]));

function varsOf(c) {
  const dark = lum(c.bg) < lum(c.ink);
  return {
    '--bg': c.bg, '--bg-2': mix(c.bg, dark ? '#ffffff' : c.ink, dark ? 0.05 : 0.025), '--bg-3': mix(c.bg, c.ink, 0.12), '--line': mix(c.bg, c.ink, 0.2),
    '--ink': c.ink, '--ink-2': c.soft, '--ink-3': mix(c.soft, c.bg, 0.16), '--orig': c.orig,
    '--accent': c.accent, '--accent-ink': onIt(c.accent), '--accent-soft': mix(c.bg, c.accent, 0.18), '--link': mix(c.accent, c.ink, 0.25),
    '--sel': c.sel, '--sel-ink': onIt(c.sel), '--sel-edge': mix(c.sel, dark ? '#ffffff' : '#000000', 0.4), '--sel-2': mix(c.bg, c.sel, 0.32), '--hl': mix(c.bg, c.sel, 0.4), '--hl-2': mix(c.bg, c.sel, 0.2),
    '--page': mix(c.bg, c.ink, 0.05), '--page-line': mix(c.bg, c.ink, 0.15), '--cover': mix(c.accent, '#000000', 0.55),
  };
}

export function applyTheme(settings) {
  const root = document.documentElement;
  for (const k of Object.keys(varsOf(CUSTOM))) root.style.removeProperty(k);
  delete root.dataset.custom;
  if (settings.theme !== 'custom') { root.dataset.theme = settings.theme; return; }
  const c = valid(settings.custom);
  root.dataset.theme = lum(c.bg) < lum(c.ink) ? 'dark' : 'light';      // map, drawings and shadows follow
  root.dataset.custom = '';
  for (const [k, v] of Object.entries(varsOf(c))) root.style.setProperty(k, v);
}

/** the colour pickers in Настройки */
export function bindTheme($, settings, changed) {
  const box = $('#myTheme'), rows = $('#mtRows'), warn = $('#mtWarn'), pre = $('#mtPresets');
  const card = $('.th-custom');
  function paint() {
    const c = valid(settings.custom);
    box.hidden = settings.theme !== 'custom';
    card.style.setProperty('--tb', c.bg); card.style.setProperty('--ti', c.ink); card.style.setProperty('--ta', c.accent);
    rows.innerHTML = FIELDS.map(([k, t]) => `<label class="mt-row"><input type="color" data-mt="${k}" value="${c[k]}"><span>${t}</span></label>`).join('');
    check(c);
  }
  function check(c) {
    const bad = FIELDS.filter(([k]) => k !== 'bg' && k !== 'sel' && contrast(c[k], c.bg) < 4.5).map(([, t]) => `„${t}“`);
    warn.hidden = !bad.length;
    warn.textContent = bad.length ? `Трудно се чете върху този фон: ${bad.join(', ')}. Изберете по-светъл или по-тъмен цвят.` : '';
  }
  pre.innerHTML = '<span class="set-note">Готови съчетания:</span>' + PRESETS.map(([n, c], i) => `<button type="button" class="mt-pre" data-mtp="${i}" style="background:${c.bg};color:${c.ink};border-color:${c.accent}">${n} <b style="color:${c.orig}">א α</b></button>`).join('');
  rows.addEventListener('input', e => {
    const k = e.target.dataset.mt;
    if (!k) return;
    settings.custom = { ...valid(settings.custom), [k]: e.target.value };
    changed(); check(settings.custom);
    const c = settings.custom; card.style.setProperty('--tb', c.bg); card.style.setProperty('--ti', c.ink); card.style.setProperty('--ta', c.accent);
  });
  pre.addEventListener('click', e => { const b = e.target.closest('[data-mtp]'); if (b) { settings.custom = { ...PRESETS[+b.dataset.mtp][1] }; changed(); paint(); } });
  paint();
  return paint;
}
