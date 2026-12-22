# Plan: concordance, places and maps, travellers

The Veren text is only read, never changed. Everything below is built into separate data files.

## 1. Конкорданс (new tab in Анализи)

No new downloads: built from the Veren text only.

- **Index** (`tools/build-concordance-bg.mjs`): every word of the Veren text, split exactly as the reader splits it. Each word form points to its verses. One small file per first letters, loaded only when needed.
- **Search**: type a word with autocomplete of forms. Choose *all forms* („любов“ → любов, любовта, любовите…) or *exact form*.
  - Results show the total count, an OT/NT filter and per-book chips.
  - Each result is a short context line with the word in the middle, about 7 words each side. Click a line to open the verse.
  - The rainbow book picture shows where the word occurs.
- **Function words (служебни думи)**: about 150 words (и, в, на, че, се, …), listed like in printed concordances. They stay searchable but are marked.
- **Topics (тематичен конкорданс)**: about 80 topics (Любов, Вяра, Благодат, Грях, Прошка, Молитва, Завет, Храм, …).
  - Each topic is a hand-picked set of Hebrew/Greek words, so a topic finds the idea even where Veren uses different Bulgarian words.
  - Each word is checked against the dictionary and Veren's renderings by a script; any mismatch stops the build.
- **Checks**:
  - Indexed word count must equal the text's word count.
  - 300 random searches must give exactly the same verses as a brute-force scan of the text.
  - Headless browser tests run on desktop and mobile.

## 2. Places: ancient and modern name, location, map

Open data, used offline:

- **OpenBible.info Bible Geocoding Data** (CC BY 4.0): every place in the Bible with its verses, its candidate modern identifications with a confidence score, and outlines of regions.
- **Natural Earth** (public domain): land, sea, lakes, rivers and today's countries, with Bulgarian country names.

How it is built and shown:

- **Link to Veren**: each place is linked to its Hebrew/Greek name word through its verses and the English name. The Bulgarian name is always Veren's own spelling, never an invented one.
  - English verse numbering is converted to Veren's.
  - The build fails if any verse cannot be found. Places that cannot be linked are listed for manual review.
- **Word popup**: when the clicked word is a place, a section „Място“ appears with:
  - the name in Veren;
  - the modern site and today's country (in Bulgarian);
  - how certain the identification is (сигурно / вероятно / предполагаемо / неизвестно);
  - a small map with the point, or the outline for a region;
  - a button „Отвори на картата“.
- **Unknown locations**: if the location is unknown, the app says so and never shows a guessed point.

## 3. Map tab in Анализи

- An offline map from Italy to Persia and Egypt, with zoom and pan (mouse and fingers). It works without internet.
- Click a country on the map to list the Bible places in it today: ancient name, modern name and number of mentions.
  - Click a place to see all its verses and the rainbow book picture.
  - Old and New Testament can be filtered separately.
- A layer of ancient regions can be switched on (Галилея, Юдея, Самария, Моав, Едом…).
- A search box finds places by ancient name, modern name or other spelling.

## 4. Who travelled where

Data: **Theographic Bible Metadata** (CC BY-SA 4.0). Its events say who took part and where.

- „Бил там“ is shown only when an event places the person there. Merely being named in the same verse is not enough.
- **Ranking**: people by number of different places visited, sortable, filterable by OT/NT.
- Click a person to see their places on the map, joined in event order. Examples: the journeys of Авраам, Яков, Мойсей, Давид, Илия, Исус, Петър, Павел.
- Person names use Veren's spelling, linked through the Hebrew/Greek name word.

## 5. Checks for everything

- Every verse link must lead to an existing Veren verse.
- Every place is either inside the map with coordinates or marked as unknown.
- Every person–place link needs at least one verse.
- Every Bulgarian name must come from the Veren text.
- I review by hand the 300 most-mentioned places: modern name, country and position.
- Headless browser tests run for every click path, light/dark/OLED themes, and mobile.
- Honest limits:
  - Where scholars disagree about a site, the app shows the uncertainty and the alternatives instead of hiding it.
  - The sites knowingthebible.net, about-jesus.org and interactivebibleatlas.xyz, and the printed „Библейски конкорданс“ (Нов човек), are copyrighted. They are used only to cross-check, not copied.

## Downloads needed (into `tools/src/`, not part of the app)

| Source | Files | Size | Licence |
|---|---|---|---|
| github.com/openbibleinfo/Bible-Geocoding-Data | ancient.jsonl, modern.jsonl, geometry.jsonl, source.jsonl + region outlines used | ≈ 15 MB + few MB | CC BY 4.0 |
| github.com/robertrouse/theographic-bible-metadata | people.json, places.json, events.json | ≈ 10 MB | CC BY-SA 4.0 |
| github.com/nvkelso/natural-earth-vector | ne_50m_land, ne_50m_admin_0_countries, ne_50m_lakes, ne_50m_rivers_lake_centerlines (.geojson) | ≈ 6.5 MB | public domain |

The app itself gets simplified copies of about 1–2 MB.

## Order of work

1. Concordance (needs no downloads).
2. Places data and the „Място“ section in the popup.
3. The map tab.
4. Travellers and ranking.
5. Between steps: more Bulgarian word meanings, ranked by whole-word frequency.
