// Small pictograms used in more than one place.
const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const LOUPE = '<circle cx="10.2" cy="10.2" r="6.9"/><path d="M15.3 15.3l5.9 5.9"/>';
export const ICON = {
  zoomIn: svg(LOUPE + '<path d="M10.2 7.2v6M7.2 10.2h6"/>'),
  zoomOut: svg(LOUPE + '<path d="M7.2 10.2h6"/>'),
  wide: svg('<path d="M9 7l-5 5 5 5M15 7l5 5-5 5M4 12h16"/>'),
  narrow: svg('<path d="M4 7l5 5-5 5M20 7l-5 5 5 5"/>'),
  fit: svg('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
};
/** the corner buttons of the map and of the family tree; attr – name of the data attribute, keys – [in, out, whole] */
export const zoomHtml = (attr, [i, o, f], whole) => `<div class="map-zoom"><button class="btn icon sm" data-${attr}="${i}" aria-label="Приближи" title="Приближи">${ICON.zoomIn}</button>` +
  `<button class="btn icon sm" data-${attr}="${o}" aria-label="Отдалечи" title="Отдалечи">${ICON.zoomOut}</button><button class="btn icon sm" data-${attr}="${f}" aria-label="${whole}" title="${whole}">${ICON.fit}</button></div>`;
