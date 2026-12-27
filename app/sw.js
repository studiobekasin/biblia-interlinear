// Service worker: app shell is network-first (offline fallback to cache);
// Bible data (text, interlinear, lexicon) is cached on first use (cache-first),
// so chapters already read open instantly and work offline.
const VERSION = 'build-6db558fc76'; // replaced by tools/build-interlinear.mjs on every build
// extra data: 23eef8e121 (tools/stamp.mjs)
const SHELL = `shell-${VERSION}`;
const DATA = `data-${VERSION}`;
const SHELL_FILES = ['./', 'index.html', 'css/app.css', 'js/app.js', 'js/tokenize.js', 'js/refs.js', 'js/analysis.js', 'js/conc.js', 'js/trail.js', 'js/geo.js', 'js/routes.js', 'js/tree.js', 'js/treegraph.js', 'js/people.js', 'js/gematria.js', 'js/realia.js', 'js/history.js', 'js/drawings.js', 'js/share.js', 'js/icons.js', 'js/theme.js', 'js/words.js', 'js/search.js', 'js/story.js',
  'manifest.webmanifest', 'icon.svg', 'data/veren/index.json', 'data/morph.json'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(SHELL_FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== SHELL && k !== DATA).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  const isData = /\/data\/(veren|il|lex|conc|xref|bgc|geo|img|dict|use)\/|\/data\/(topics|top|realia|history|words|articles|story)\.json$|\/vendor\//.test(url.pathname);
  if (isData) {
    e.respondWith(caches.open(DATA).then(async c => {
      const hit = await c.match(e.request);
      if (hit) return hit;
      // revalidate with the server (ETag → cheap 304) so a rebuilt data file is never served stale from the HTTP cache
      const res = await fetch(e.request, { cache: 'no-cache' });
      if (res.ok) c.put(e.request, res.clone());
      return res;
    }));
    return;
  }
  e.respondWith(caches.open(SHELL).then(async c => {
    try {
      const res = await fetch(e.request, { cache: 'no-cache' });
      if (res.ok) c.put(e.request, res.clone());
      return res;
    } catch {
      return (await c.match(e.request, { ignoreSearch: true })) || Response.error();
    }
  }));
});
