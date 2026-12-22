// „Сподели като картинка“: draws the word card (verse, Bulgarian word, Hebrew/Greek
// word, direct translation, literal meaning, grammar, expression, the verse) on a canvas
// in the current theme's colours and saves it as PNG – or, on a phone, opens the share sheet.

const W = 1080, PAD = 84;

function vars() {
  const cs = getComputedStyle(document.documentElement);
  const v = n => cs.getPropertyValue(n).trim();
  return { bg: v('--bg-2') || '#fffdf8', ink: v('--ink') || '#23201b', ink2: v('--ink-2') || '#5d564b', ink3: v('--ink-3') || '#8a8274',
    line: v('--line') || '#ddd3c1', accent: v('--accent') || '#7a2e2e', soft: v('--accent-soft') || '#f0dcd3',
    serif: v('--serif') || 'Georgia, serif', sans: v('--sans') || 'system-ui, sans-serif', hebrew: v('--hebrew') || 'serif', greek: v('--greek') || 'serif' };
}

function wrap(ctx, text, maxW, maxLines) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = '';
  for (const w of words) {
    const t = cur ? cur + ' ' + w : w;
    if (ctx.measureText(t).width <= maxW || !cur) cur = t;
    else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) {
    const cut = lines.slice(0, maxLines);
    let last = cut[maxLines - 1];
    while (ctx.measureText(last + '…').width > maxW && last.includes(' ')) last = last.slice(0, last.lastIndexOf(' '));
    cut[maxLines - 1] = last + '…';
    return cut;
  }
  return lines;
}

// layout as a list of drawing steps, so the canvas height fits the content
function layout(ctx, d, c) {
  const steps = [];
  let y = PAD;
  const inner = W - 2 * PAD;
  const text = (s, font, color, lh, opts = {}) => {
    ctx.font = font;
    const lines = opts.noWrap ? [s] : wrap(ctx, s, inner, opts.max || 8);
    for (const l of lines) { y += lh; steps.push({ t: l, font, color, y, dir: opts.dir, align: opts.align }); }
  };
  const gap = h => { y += h; };
  const rule = () => { gap(26); steps.push({ rule: true, y }); gap(8); };
  text('БИБЛИЯ ВЕРЕН · ИНТЕРЛИНЕАР', `600 26px ${c.sans}`, c.accent, 30);
  text(d.ref, `400 36px ${c.serif}`, c.ink2, 52);
  gap(18);
  if (d.bg) text(d.bg, `700 84px ${c.serif}`, c.ink, 96, { max: 2 });
  text(d.orig, `400 ${d.he ? 104 : 88}px ${d.he ? c.hebrew : c.greek}`, c.accent, d.he ? 124 : 104, { dir: d.he ? 'rtl' : 'ltr', max: 2 });
  text([d.lang, d.tr, d.strong].filter(Boolean).join(' · '), `italic 400 34px ${c.serif}`, c.ink2, 50);
  rule();
  if (d.direct?.length) { text('ДИРЕКТЕН ПРЕВОД', `600 24px ${c.sans}`, c.ink3, 40); text(d.direct.join(' · '), `400 46px ${c.serif}`, c.ink, 60, { max: 2 }); gap(14); }
  text('БУКВАЛНО ЗНАЧЕНИЕ', `600 24px ${c.sans}`, c.ink3, 40);
  if (d.lemma) text(`${d.lemma}${d.translit ? ' · ' + d.translit : ''}`, `400 40px ${d.he ? c.hebrew : c.greek}`, c.ink2, 52, { max: 1 });
  text(d.literal, `400 36px ${c.serif}`, c.ink, 50, { max: 7 });
  if (d.morph) { gap(10); text('Граматика: ' + d.morph, `400 28px ${c.sans}`, c.ink2, 40, { max: 3 }); }
  if (d.phrase) { gap(14); text('ИЗРАЗ', `600 24px ${c.sans}`, c.ink3, 40); text(d.phrase.words, `400 40px ${d.he ? c.hebrew : c.greek}`, c.accent, 54, { dir: d.he ? 'rtl' : 'ltr', max: 1 }); text(`${d.phrase.bg} (букв. ${d.phrase.lit})`, `400 34px ${c.serif}`, c.ink, 48, { max: 3 }); }
  if (d.units?.length) { gap(14); for (const u of d.units) text(u, `400 32px ${c.serif}`, c.ink, 46, { max: 2 }); }
  if (d.verse) {
    rule();
    const top = y;
    text(`„${d.verse}“`, `italic 400 32px ${c.serif}`, c.ink2, 46, { max: 7 });
    text(`— ${d.ref}`, `400 26px ${c.sans}`, c.ink3, 40);
    steps.push({ bar: true, y0: top + 12, y1: y + 6 });
  }
  gap(48);
  text('Текст: „Библия – Верен“, © Издателство „Верен“. Еврейски/гръцки текст и речници: STEPBible.org (CC BY 4.0).', `400 22px ${c.sans}`, c.ink3, 32, { max: 2 });
  return { steps, h: Math.max(1080, Math.min(2400, y + PAD)) };
}

export async function renderCard(d) {
  const c = vars();
  const probe = document.createElement('canvas').getContext('2d');
  try {
    await Promise.all([document.fonts.load(`104px ${c.hebrew}`, d.orig), document.fonts.load(`88px ${c.greek}`, d.orig), document.fonts.load(`84px ${c.serif}`, d.bg || 'а')]);
  } catch { /* system fonts are fine */ }
  const { steps, h } = layout(probe, d, c);
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = h;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = c.bg; ctx.fillRect(0, 0, W, h);
  ctx.fillStyle = c.accent; ctx.fillRect(0, 0, W, 10);
  ctx.textBaseline = 'alphabetic';
  for (const s of steps) {
    if (s.rule) { ctx.fillStyle = c.line; ctx.fillRect(PAD, s.y, W - 2 * PAD, 2); continue; }
    if (s.bar) { ctx.fillStyle = c.soft; ctx.fillRect(PAD - 28, s.y0, 8, s.y1 - s.y0); continue; }
    ctx.font = s.font; ctx.fillStyle = s.color;
    if (s.dir === 'rtl') { ctx.direction = 'rtl'; ctx.textAlign = 'right'; ctx.fillText(s.t, W - PAD, s.y); ctx.direction = 'ltr'; ctx.textAlign = 'left'; }
    else ctx.fillText(s.t, PAD, s.y);
  }
  return new Promise(res => cv.toBlob(res, 'image/png'));
}

/** returns 'shared' | 'saved' | 'cancel' | 'error' */
export async function shareWord(d) {
  if (!d) return 'error';
  try {
    const blob = await renderCard(d);
    if (!blob) return 'error';
    const name = `veren-${d.file}-${(d.bg || d.strong || 'duma').replace(/[^\p{L}\p{N}]+/gu, '_')}.png`.slice(0, 90);
    const file = new File([blob], name, { type: 'image/png' });
    const phone = matchMedia('(pointer: coarse)').matches;
    if (phone && navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file], title: `${d.bg || d.orig} – ${d.ref}` }); return 'shared'; }
      catch (e) { if (e?.name === 'AbortError') return 'cancel'; }
    }
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement('a'), { href: url, download: name });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    return 'saved';
  } catch (e) {
    console.error(e);
    return 'error';
  }
}
