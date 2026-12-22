// „Човек“ in the word popup: whose child the named person is, husband/wife, children, and the way to the family tree.
// Which person a name means in this verse comes from data/geo/names.json (tools/names.mjs).

const MAX_KIDS = 8;

/** Someone whose parents and children the data do not name (Илия, Марта): not in the tree, but not left without a word. */
export function aloneHtml(name, x, { esc, short, target }) {
  return `<section class="pw-sec pw-person"><h3>Човек</h3><div class="pw-place-name">${esc(name)}</div>
    <div class="pf"><b>Родители и деца:</b> <small>не са посочени в данните, затова липсва в родословното дърво</small></div>` +
    (x.s ? `<div class="pf"><b>Братя и сестри:</b> ${esc(x.s.join(', '))}</div>` : '') +
    `<div class="pf"><b>Първо споменаване:</b> <a class="ref-link" data-go="${esc(target(x.r))}">${esc(short(x.r))}</a></div></section>`;
}

export function personHtml(T, i, { named, citizen, other, esc, short, target }) {
  const P = x => T.people[x], p = P(i), f = p.sx === 'f';
  const name = x => `<button class="link" data-tree-person="${x}">${esc(P(x).bg)}</button>`;
  const go = r => (r == null ? '' : ` <a class="ref-link" data-go="${esc(target(r))}">${esc(short(r))}</a>`);
  const kids = T.people.map((_, k) => k).filter(k => P(k).f === i || P(k).m === i).sort((a, b) => (P(a).r ?? 1e9) - (P(b).r ?? 1e9));
  const rows = [], row = (t, h) => rows.push(`<div class="pf"><b>${t}:</b> ${h}</div>`);
  const parents = [p.f, p.m].filter(x => x != null);
  if (parents.length) row(f ? 'Дъщеря на' : 'Син на', parents.map(name).join(' и ') + go(p.fr) + (p.fa ? ` <small>– баща ${f ? 'ѝ' : 'му'} е бил на ${p.fa[2] ? '≈ ' : ''}${p.fa[0]} г.</small>` : ''));
  else rows.push(`<div class="pf"><b>Родители:</b> <small>не са посочени в данните</small></div>`);
  if (other) rows.push(`<p class="pf-note">Източниците се различават: еврейският речник посочва за баща ${esc(other)}.</p>`);
  if (p.w?.length) row(f ? (p.w.length > 1 ? 'Мъже' : 'Мъж') : p.w.length > 1 ? 'Жени' : 'Жена', p.w.map(name).join(', '));
  if (kids.length) row(`Деца (${kids.length})`, kids.slice(0, MAX_KIDS).map(name).join(', ') + (kids.length > MAX_KIDS ? ` <small>и още ${kids.length - MAX_KIDS}</small>` : ''));
  if (p.r != null) row('Първо споменаване', go(p.r).trim());
  return `<section class="pw-sec pw-person"><h3>${citizen ? 'Потомци на' : named ? 'Наречено на' : 'Човек'}</h3><div class="pw-place-name">${esc(p.bg)}</div>` +
    (citizen ? '<p class="pf-note">Думата назовава рода или народа, който води името си от този човек.</p>' : named ? '<p class="pf-note">Тук думата може да означава самия човек, рода му или земята, наречена на него.</p>' : '') + rows.join('') +
    (p.note ? `<p class="pf-note">${esc(p.note)}</p>` : '') +
    `<button class="btn ana-btn" data-tree-person="${i}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22V3M12 15C12 11 6 12 5 6M12 13c0-4 6-3 7-8"/></svg>Виж в родословното дърво</button></section>`;
}
