// Biblical places, today's countries, travellers (data/geo/*.json – built by tools/build-geo.mjs).
// Shared by the word popup („Място“) and the map tab in Анализи.

export const CONF = [
  ['неизвестно', 'Местоположението не е известно.'],
  ['несигурно', 'Има предположения, но учените не са единни.'],
  ['възможно', 'Възможно отъждествяване.'],
  ['вероятно', 'Вероятно отъждествяване.'],
  ['сигурно', 'Отъждествяването е сигурно или почти сигурно.'],
];

export function createGeo(getJSON) {
  let placesP = null, worldP = null, peopleP = null, journeysP = null, treeP = null, namesP = null;
  const places = () => (placesP ||= getJSON('data/geo/places.json').then(d => {
    d.byKey = new Map();
    for (const p of d.places) {
      if (!p.key) continue;
      const k = p.key.replace(/[A-Za-z]$/, '');
      if (!d.byKey.has(k)) d.byKey.set(k, []);
      d.byKey.get(k).push(p);
    }
    return d;
  }));
  const world = () => (worldP ||= getJSON('data/geo/world.json'));
  const people = () => (peopleP ||= getJSON('data/geo/people.json'));

  const journeys = () => (journeysP ||= getJSON('data/geo/journeys.json'));
  const tree = () => (treeP ||= getJSON('data/geo/tree.json'));

  // the place a word stands for in this verse: same Hebrew/Greek word and the verse among the place's verses
  async function placeFor(key, bi, c, v) {
    if (!key) return null;
    const d = await places();
    const list = d.byKey.get(key.replace(/[A-Za-z]$/, ''));
    if (!list) return null;
    const id = (bi << 16) | (c << 8) | v;
    return list.find(p => p.r.includes(id)) || null;
  }

  const names = () => (namesP ||= getJSON('data/geo/names.json'));
  // the person and the place a name stands for in this verse, and what the name means
  async function nameFor(key, bi, c, v) {
    const o = (await names())[key];
    if (!o) return null;
    const id = (bi << 16) | (c << 8) | v, inVerse = l => l?.find(x => x.indexOf(id, 1) > 0)?.[0];
    const here = inVerse(o.pv);
    return { person: here ?? o.p ?? null, named: here == null && !!o.w, alone: o.x, other: o.o, place: inVerse(o.lv) ?? o.l ?? null, citizen: !!o.g, meaning: o.m, english: o.e };
  }

  // small map around one place (for the popup)
  function miniMap(p, w, opts = {}) {
    if (p.x == null) return '';
    const span = opts.span || 70, hh = span * 0.62;
    const vb = [p.x - span / 2, p.y - hh / 2, span, hh];
    const countries = w.countries.map(c => `<path class="mm-c" d="${c.d}"/>`).join('');
    const reg = p.reg ? `<polygon class="mm-reg" points="${p.reg}"/>` : '';
    return `<svg class="mini-map" viewBox="${vb.join(' ')}" aria-label="Карта: ${p.bg}" role="img">
      <rect class="mm-sea" x="${vb[0]}" y="${vb[1]}" width="${vb[2]}" height="${vb[3]}"/>${countries}
      <path class="mm-lake" d="${w.lakes}"/>${reg}
      <circle class="mm-halo" cx="${p.x}" cy="${p.y}" r="${span / 22}"/><circle class="mm-dot c${p.c}" cx="${p.x}" cy="${p.y}" r="${span / 60}"/></svg>`;
  }

  return { places, world, people, journeys, tree, names, nameFor, placeFor, miniMap };
}

export function placeFacts(p, types, esc) {
  const t = (p.t || []).map(i => types[i]).filter(Boolean).join(', ');
  const rows = [];
  if (t) rows.push(`<b>Вид:</b> ${esc(t)}`);
  if (p.x == null) rows.push(`<b>Местоположение:</b> не е известно`);
  else {
    if (p.area) rows.push(`<b>Обхваща днес:</b> ${esc(p.co)}`);
    if (p.ms) rows.push(`<b>Днес:</b> ${esc(p.mbg || p.ms)}${p.mbg && p.mbg !== p.ms ? ` <span class="lat">(${esc(p.ms)})</span>` : ''}`);
    if (p.co && !p.area) rows.push(`<b>Държава днес:</b> ${esc(p.co)}`);
    rows.push(`<b>Сигурност:</b> <span class="conf c${p.c}">${CONF[p.c][0]}</span>${p.alt ? ` · още ${p.alt} ${p.alt === 1 ? 'предположение' : 'предположения'}` : ''}`);
  }
  return rows.map(r => `<div class="pf">${r}</div>`).join('') + (p.note ? `<p class="pf-note">${esc(p.note)}</p>` : '');
}
// does the place lie (also) in this country? „Гърция, Северна Македония, Албания“ names three;
// a country named only inside brackets („… (спорен статут)“) counts too
export const inCountry = (p, bg) => !!p.co && p.co.split(/[,;:/()–]/).some(x => x.trim() === bg || x.trim().replace(/^(и|или|част от) /, '') === bg);
