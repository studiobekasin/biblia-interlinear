// „Назад“: every jump keeps the place it leaves – the chapter with its scroll, or the page of Анализи as it was, with
// everything opened in it. One trail for all of them, and it is the browser's own history: the button in the app, the
// back button of the browser and the back gesture of the phone do the same thing.

const KEEP = 12;   // so many pages of Анализи are kept as they were; older ones are built again from their state

/**
 * snapshot(): the place on the screen now → { kind: 'read' | 'ana', title, … }; it may take the page apart
 * restore(place): shows it again;  byAddress(): the chapter in the address, when nothing is kept
 * changed(back): the way back is different now; back is { steps, title } or null
 */
export function createTrail({ snapshot, restore, byAddress, changed }) {
  const born = Date.now().toString(36);
  let n = 0, L = [], at = -1, waiting = 0;
  const fresh = back => ({ id: `${born}.${++n}`, place: null, back });
  const tell = () => changed(L[at]?.back || null);

  /** the first place, after the app has started */
  function init(address) {
    window.history.scrollRestoration = 'manual';
    L = [fresh(null)]; at = 0;
    window.history.replaceState({ id: L[0].id }, '', address);
    tell();
  }
  /** just before the screen changes: keep what is on it */
  function leave() {
    if (at < 0) return;
    L[at].place = snapshot();
    const old = L.filter(e => e.place?.nodes);
    for (const e of old.slice(0, Math.max(0, old.length - KEEP))) e.place.nodes = null;
  }
  /** the new place. link: the reader followed a link and may want to come straight back; turning the pages is not one */
  function enter(address, link = true) {
    if (at < 0) return;
    const from = L[at], back = link ? { steps: 1, title: from.place?.title || '' } : from.back && { ...from.back, steps: from.back.steps + 1 };
    L = [...L.slice(0, at + 1), fresh(back)]; at++;
    window.history.pushState({ id: L[at].id }, '', address);
    tell();
  }
  async function show(i) {
    leave();
    at = i;
    const place = L[at].place;
    await (place ? restore(place) : byAddress());
    tell();
  }
  window.addEventListener('popstate', e => {
    clearTimeout(waiting); waiting = 0;
    if (at < 0) return;
    const id = e.state?.id, i = id ? L.findIndex(x => x.id === id) : -1;
    if (i >= 0) { if (i !== at) show(i); return; }
    // an address typed by hand, or a place from before the page was loaded again
    const entry = fresh(null);
    if (id) { entry.id = id; leave(); L = [entry]; at = 0; } else { leave(); L = [...L.slice(0, at + 1), entry]; at++; window.history.replaceState({ id: entry.id }, ''); }
    Promise.resolve(byAddress()).then(tell);
  });
  function jump(steps) {
    if (waiting || steps < 1 || at - steps < 0) return;
    const to = at - steps;
    waiting = setTimeout(() => { waiting = 0; if (at !== to) show(to); }, 700);   // should the browser not answer
    window.history.go(-steps);
  }
  return {
    init, leave, enter,
    back: () => jump(L[at]?.back?.steps || 0),
    /** closes Анализи: the chapter from which it was opened */
    toReader() { let i = at - 1; while (i > 0 && L[i].place?.kind !== 'read') i--; jump(at - Math.max(0, i)); },
    /** the reader does not need the way back any more */
    forget() { if (L[at]) L[at].back = null; tell(); },
    before: () => L[at - 1]?.place || null,
  };
}
