// The journeys on the map: curved lines with arrows from the first place to the last.
// Drawn once per selection; sizes follow the zoom through the CSS variable --px (map units per screen pixel).

const HUES = { start: [16, 12], exodus: [85, 24], kings: [262, 18], jesus: [188, 15], apostles: [345, 0] };
const APOSTLE_HUES = [0, 130, 215, 292, 32, 175, 100, 260, 325, 60, 195, 150, 238, 15, 310, 80];

export function routeColors(J) {
  const n = {}, out = new Map();
  for (const j of J.journeys) {
    const k = (n[j.g] = (n[j.g] ?? -1) + 1);
    const hue = j.g === 'apostles' ? APOSTLE_HUES[k % APOSTLE_HUES.length] : HUES[j.g][0] + k * HUES[j.g][1];
    out.set(j.id, `hsl(${hue % 360} 72% var(--rt-l))`);
  }
  return out;
}

// stops: [{x, y, bg, i, n}] – only located ones; consecutive repeats already removed
function segments(pts) {
  const seen = new Map(), out = [];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy);
    if (len < 0.01) continue;
    const key = [a.i, b.i].join('>'), rep = seen.get(key) || 0;   // the same leg walked again bends further out
    seen.set(key, rep + 1);
    const bend = 0.14 + rep * 0.12;                                // always to the left of travel: there and back never cover each other
    const cx = (a.x + b.x) / 2 + dy * bend, cy = (a.y + b.y) / 2 - dx * bend;
    out.push({ d: `M${a.x},${a.y}Q${cx.toFixed(2)},${cy.toFixed(2)} ${b.x},${b.y}`, len, mx: (a.x + 2 * cx + b.x) / 4, my: (a.y + 2 * cy + b.y) / 4, ang: (Math.atan2(dy, dx) * 180) / Math.PI });
  }
  return out;
}

export function routeSvg(route, { color, solo, delay = 0, esc }) {
  const pts = route.pts, segs = segments(pts);
  if (!pts.length) return '';
  const total = Math.min(solo ? 7 : 2.6, 0.35 * segs.length + 0.4), lens = segs.map(s => Math.sqrt(s.len));
  const sum = lens.reduce((a, b) => a + b, 0) || 1;
  let t = delay, s = '';
  segs.forEach((g, i) => {
    const dur = (lens[i] / sum) * total;
    s += `<path class="rt-line" pathLength="1" d="${g.d}" style="--d:${t.toFixed(2)}s;--t:${Math.max(0.05, dur).toFixed(2)}s"/>`;
    if (solo || g.len > 14) s += `<path class="rt-arrow" d="M-4,-4.5L5,0L-4,4.5Z" data-len="${g.len.toFixed(1)}" style="--x:${g.mx.toFixed(2)}px;--y:${g.my.toFixed(2)}px;--a:${g.ang.toFixed(1)}deg;--d:${(t + dur * 0.6).toFixed(2)}s"/>`;
    t += dur;
  });
  if (solo) {
    // a place visited more than once carries all its numbers in one badge
    const at = new Map();
    pts.forEach((p, i) => { if (!at.has(p.i)) at.set(p.i, { p, n: [] }); at.get(p.i).n.push(i + 1); });
    for (const { p, n } of at.values()) {
      const txt = n.length > 3 ? `${n.slice(0, 2).join('·')}…${n.at(-1)}` : n.join('·');
      const w = Math.max(17, txt.length * 6.4 + 8), first = n[0] === 1;
      s += `<g class="rt-stop${first ? ' first' : ''}" data-place="${p.i}" data-w="${w}" style="--x:${p.x}px;--y:${p.y}px;--d:${(delay + ((n[0] - 1) / Math.max(1, pts.length - 1)) * total).toFixed(2)}s"><title>${esc(`${n.join(', ')}. ${p.bg}`)}</title>` +
        `<rect x="${-w / 2}" y="-8.5" width="${w}" height="17" rx="8.5"/><text y="3.8" text-anchor="middle">${txt}</text></g>`;
    }
  } else {
    const p = pts[0];
    s += `<g class="rt-start" style="--x:${p.x}px;--y:${p.y}px;--d:${delay.toFixed(2)}s"><title>${esc(`${route.bg} – начало: ${p.bg}`)}</title><circle r="6"/><circle class="in" r="2.4"/></g>`;
  }
  return `<g class="rt${solo ? ' solo' : ''}" data-route="${route.id}" style="--rc:${color}"><title>${esc(route.bg)}</title>${s}</g>`;
}

export function bounds(routes) {
  const p = routes.flatMap(r => r.pts);
  if (!p.length) return null;
  const xs = p.map(q => q.x), ys = p.map(q => q.y);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}
