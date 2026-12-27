# Интерактивна интерлинейна Библия – карти, артефакти, родословно дърво

Библията (Верен) с еврейския и гръцкия оригинал дума по дума: буквално значение на всяка дума, карти и пътувания, артефакти и чертежи, родословно дърво, анализи, конкорданс и числови стойности.

**Отвори приложението: https://studiobekasin.github.io/biblia-interlinear/**

Responsive web app: the Bulgarian Veren Bible with word-by-word Hebrew (OT) and Greek (NT).

- **Tap any Bulgarian word** (it lights up in electric green; on a phone the nearest word is taken) to see the Hebrew or Greek word behind it, its direct Bulgarian translation, the literal English gloss, the literal meaning (Strong's definition and root, lexicon entry), the grammar in Bulgarian, and the Hebrew prefixes/suffixes split out. Use ← → to step through the words.
- **Интерлинеар** shows the original line under every verse. Each card has the original word, transliteration, the Bulgarian words from Veren, an English gloss and optionally the Strong's number.
- **Search**: the box under „Книги“ finds a book, a reference („Йн. 3:16“), a word or several words, with suggestions while typing; the word opens in „Конкорданс“. Several words are looked for one after another („Божието царство“); with a switch also in this order inside one sentence, or anywhere in one verse. The whole text is searched in memory, in a few milliseconds.
- **Анализи**:
  - *Конкорданс* (concordance): opens on the word you chose, or on the verse you are reading so that you can choose one. The verse stays on top; tap another word in it to switch. An animated open book, with the OT on the left page and the NT on the right. Rainbow arcs spread from the **place you are reading** to every other chapter where the same Hebrew/Greek word occurs; the **first mention** in the Bible has its own colour and a star, with a legend. Below it is every place in the Bible in two columns, Old Testament (Hebrew) and New Testament (Greek), book by book, each with the Hebrew/Greek word in its own script. A word or phrase can also be typed: in Bulgarian, in Hebrew or Greek, as it sounds, or by Strong's number. *Теми* gathers all Hebrew and Greek words of a topic; *Служебни думи* lists the function words. Click any word for its full explanation.
  - *Стих* (verse): tap a verse number. Arcs above the line show the verses it refers to; arcs below show the verses that refer to it. Both come from the Veren cross-references, followed in both directions. Each listed verse shows the Bulgarian text and the original-language text.
  - *Родословие* (family tree): a list, or with „Растящо дърво“ the whole tree drawn from the root to the last generation as a rainbow fan (tap a person to come near, drag, pinch or scroll to move and zoom; „Свий“ and „+ поколение“ open it box by box).
- **Full dictionaries**: under every word – how often and how Veren renders it, and the complete entry of Liddell-Scott-Jones (Greek) or Brown-Driver-Briggs (Hebrew), in English. 182 key or disputed words also have an explanation in Bulgarian.
- **Артефакти** (measures and money, coins, weights and finds, precious stones, drawings): „Чертежи“ is a 3D story in order of time. As you scroll, Noah's ark, the tabernacle and Solomon's temple are put together object by object, each in its place; all 108 objects and parts can be clicked. Without WebGL the descriptions and drawings remain. „Скъпоценни камъни“ shows real photos of the 21 stones named in Veren, the high priest's breastpiece and the twelve foundations of Revelation 21, and says where the ancient name probably meant another stone than today.
- **Две колони**: the button in the top bar (or Settings) sets the whole chapter in two columns, like a printed Bible: the left one runs down to the end of the page, the right one goes on from there. Phones keep the single column.
- **Names**: tapping a person's name shows whose child they are, husband/wife, children, the meaning of the name and a link into the family tree; tapping a place (city, village, region, country) or a people named after one shows where it is, what it is called today and a small map. Built by `tools/names.mjs` into `geo/names.json`; Bulgarian name meanings are in `tools/name-meanings.tsv`.
- **Числова стойност**: the popup of every Hebrew word shows its numerical value (gematria) letter by letter, with the value of the dictionary form and of the word it derives from.
- Offline: chapters you have opened are cached by a service worker.

## Run

**Windows: double-click `Start-Biblia.bat`.** It starts the app, opens the browser with the book menu, and shows a book list in the console window. Type a number (`43`), a name with a chapter (`Йоан 3`, `Йн 3:16`, `Gen 1`) or press Enter for the book menu in the browser. Keep the window open while reading; type `И` (or close the window) to stop.

```
npm start            # same launcher, any OS
npm run serve        # server only, http://127.0.0.1:8080
npm run start:lan    # reachable from a phone on the same Wi-Fi
```

No dependencies, just Node 20+ (https://nodejs.org). The app must be served over HTTP; opening `index.html` directly does not work.

Themes: Auto, Light, Sepia, Dark, **Нощна** (night: true black background, dimmed text – saves battery and avoids glare on OLED/AMOLED screens) and **Моя** (your own colours, for the fonts as well).

## Data layout (`app/data/`)

| folder | content |
|---|---|
| `veren/` | **Veren text container**: one JSON per chapter, extracted from `veren-biblia.epub`. The text is never edited: the extractor only removes markup and checks that every letter of the EPUB comes through, in order. The EPUB itself is only read. |
| `il/` | Original words per verse, plus the link from each Veren word to its Hebrew/Greek word |
| `lex/` | Lexicon by Strong's number, including Bulgarian renderings learned from Veren |
| `conc/` | Concordance: every location of every Hebrew/Greek lemma |
| `xref/` | Cross-reference graph built from the Veren notes (outgoing and incoming) |
| `bgc/`, `topics.json` | Bulgarian search: the whole Veren text as numbers (`text.bin`, 1 MB), so that words and phrases are found in memory at once; 65 topics (theme → Hebrew/Greek words); function-word list |
| `top.json` | „Най-често“: most mentioned persons, places, peoples and things (counted on the Hebrew/Greek word, per chapter) |
| `geo/` | Places (modern site, country today, confidence), world map, who travelled where; `journeys.json` (30 journeys: first place, then stop by stop, each with its verse); `tree.json` (family tree with the parent's age at each birth, where the text gives it or it can be counted) |
| `realia.json`, `img/realia/` | „Артефакти“: measures and money with modern equivalents, photos of real coins, weights and archaeological finds with the verses they touch, precious stones (every verse checked against Veren), objects with building instructions (drawn in the app from the measures in the text) |
| `story.json` | The 3D story: 39 steps and 69 parts with their Hebrew word, place, measures and verses |
| `dict/` | Full dictionary entries by Strong's number (LSJ, BDB) |
| `use/`, `words.json`, `articles.json` | How each word is used and rendered; the index for typing a word; explanations in Bulgarian |
| `morph.json` | Grammar codes → Bulgarian descriptions |

## Rebuild

```
npm run fetch-sources   # downloads STEPBible + Strong's data into tools/src (once)
npm run build           # extract → interlinear → lexicon → parallels → expressions → cross-refs
                        # → Bulgarian concordance → „Най-често“ → places/maps → artefacts → background
                        # → dictionaries → word use → explanations → 3D story → checks
npm run check-berean    # compare every verse with the Berean tables (needs tools/src/berean/bsb_words.tsv)
```

Every builder has self-checks and stops the build on any error (e.g. a place without a Bulgarian name, a concordance form that does not match a brute-force scan, a verse whose original words fit the neighbouring verse better).

### Verification against Berean (bib.pdf / Berean tables)

`tools/check-berean.mjs` compares, verse by verse, the Hebrew/Greek words (Strong's numbers) of our interlinear with the Berean Interlinear tables. Result: 98.3% agreement (OT 99.6%, NT 94.5% – the NT difference is the NA vs Berean text base). 0 shifted verses. The check found and fixed the Php 1:16/17 order and 44 Hebrew words supplied from the Septuagint, which are now marked in the popup.

## How the word links are made

Veren is a translation, so no existing file links its words to Hebrew/Greek. The builder lines up all 31,218 verses with the tagged original texts using statistical word alignment: IBM Model 1 in both directions, with a position prior. About 95% of Bulgarian words get linked. Words with no counterpart, such as added auxiliaries, articles and prepositions, are reported as such. The **direct translation** of each Hebrew/Greek word comes from how Veren itself translates that word across the Bible (Hebrew/Greek → Bulgarian).

The **literal meaning** is in Bulgarian. No open Hebrew/Greek→Bulgarian lexicon exists, so the meanings in `tools/bg-lex/*.tsv` were written from the Hebrew and Greek lexicon entries (Strong, BDB/TBESH, Abbott-Smith/TBESG), checked against how Veren renders the word. Together they cover every word in the text except the parts of some compound names. Animals, instruments, plants and stones are described rather than only named; the text says when the identification is uncertain or when the Veren word differs from the literal meaning. Proper names get an automatic Bulgarian line (type of name + Veren's spelling), and derivations are translated by a phrase table (a part it cannot translate is left out). Meanings of names come from `tools/name-meanings.tsv` and `tools/name-glosses.tsv` (`English gloss|Bulgarian`). A rare word without a definition yet shows how Veren renders it and says so. The English source entries stay available under „Изходни речници“. To add or correct a meaning, edit a `.tsv` file (`KEY|meaning` for one sense, `KEY*|meaning` for every sense of that dictionary word without its own line) and run `npm run bg-lex`; for names run `npm run geo`.

## Hand-checked data

- `tools/geo-fixes.mjs`: corrections to the open place data – ancient regions and the countries they cover today (Macedonia is the Roman province centred on northern Greece, not today's state), wrong points.
- `tools/journeys.mjs`: the journeys, stop by stop. A „was here“ from Theographic is dropped when the verse does not support it.
- `tools/tree.mjs`: ages at birth (stated, or counted from other numbers and shown with ≈), corrected parents, mothers, wives and names, people added or merged where the text requires it. Checked against the verses in Veren and compared with STEPBible TIPNR. `TREE_DEBUG=1 npm run geo` lists doubtful names.
- `tools/realia-data.mjs`: measures, finds and the verses they belong to.
- `tools/story-data.mjs`: the 3D story. `npm run story` checks that every Hebrew word stands in the verses given for it. The models are in `app/js/models3d.js` (one unit = one cubit).
- `tools/word-articles-gr.mjs`, `tools/word-articles-he.mjs`: the explanations in Bulgarian. `npm run articles` checks that every cited verse has the word.
- `tools/repair-links.mjs`: corrects word links that statistics alone got wrong (two similar words in one verse, swapped order).
- `tools/history-data.mjs`: „В онова време“ – 60 expandable windows in the word popup on what a word or custom meant at the time (adoption in Rome, ransom, betrothal, the redeemer…). Each names its ancient sources and says what is disputed. `npm run history` checks the keys and verse ranges and writes `app/data/history.json`.

## Sources and licences

- Text: *Библия – Верен*, 6th revised edition 2013, © Издателство „Верен“ (www.veren.bg). All rights reserved. Published here unmodified, non-commercially. The permission is for this app: the Veren text is **not** under an open licence, so ask the publisher (info@veren.org) before reusing it.
- TAHOT, TAGNT, TBESH, TBESG, TEHMC, TEGMC: STEPBible.org / Tyndale House, CC BY 4.0. https://STEPBible.github.io/STEPBible-Data
- Strong's dictionaries: public domain (OpenScriptures).
- Liddell-Scott-Jones, *A Greek-English Lexicon*: STEPBible TFLSJ, CC BY 4.0.
- Brown-Driver-Briggs, *A Hebrew and English Lexicon* (1906), unabridged: public domain; digital text formatted by Eliran Wong, https://github.com/eliranwong/unabridged-BDB-Hebrew-lexicon
- three.js r170 (`app/vendor/three/`): MIT licence.
- Berean Interlinear Bible (interlinearbible.com/bib.pdf) and Berean Bible tables (bereanbible.com): used only to cross-check the original words; the Berean text is public domain since 2023 (the 2016 PDF says “All Rights Reserved”, so nothing is copied from it).
- Bible places, identification and confidence: OpenBible.info Bible Geocoding, CC BY 4.0. https://www.openbible.info/geo/
- People, events, who was where: Theographic Bible Metadata (Robert Rouse), CC BY-SA 4.0. https://github.com/robertrouse/theographic-bible-metadata — `app/data/geo/people.json` and `app/data/geo/tree.json` are derived from it and are shared under the same licence.
- Family tree, comparison of parents and names: TIPNR (Translators Individualised Proper Names with all References), STEPBible.org / Tyndale House, CC BY 4.0.
- Map shapes: Natural Earth, public domain. https://www.naturalearthdata.com/
- Cross-references: the notes of Veren itself.
- Consulted only, nothing copied: scripture4all.org (interlinear), glosbe.com and linguee (dictionaries), knowingthebible.net/bible-maps, about-jesus.org, interactivebibleatlas.xyz (maps), „Библейски конкорданс“ (изд. „Нов човек“).
- External links in the word popup: scripture4all.org ([Greek index](https://www.scripture4all.org/OnlineInterlinear/Greek_Index.htm), [Hebrew index](https://www.scripture4all.org/OnlineInterlinear/Hebrew_Index.htm)), [biblehub.com](https://biblehub.com/), glosbe.com, linguee.
- Measures and money: approximate values generally used in biblical scholarship (e.g. Anchor Bible Dictionary, “Weights and Measures”); day's wage from the Bulgarian minimum wage 620.20 € (Council of Ministers decree 243/2025) and the average gross wage ≈ 1444 € (NSI, Q2 2026).
- Photos of coins and weights (Wikimedia Commons, downloaded by `npm run realia-img`, author and licence under each photo and in `tools/realia-img.json`): Bibliothèque nationale de France (public domain), Metropolitan Museum of Art (CC0), Museo Egizio (CC0), Portable Antiquities Scheme (CC BY 2.0), Moose1983 (CC BY 4.0), Chamberi / Israel Museum (CC BY-SA 3.0), Osama Shukir Muhammed Amin / British Museum (CC BY-SA 4.0), Jack1956 (public domain).
- Photos of the precious stones (Wikimedia Commons, same download and credits): Claire Pearcy (CC BY-SA 4.0), Darla Sondrol (CC0), Doronenko (CC BY 3.0), James St. John (CC BY 2.0, CC BY-SA 4.0), Kluka (CC BY-SA 3.0), Metropolitan Museum of Art (CC0), Nessa Eull (CC0), Nicola Quirico (CC BY-SA 4.0), Parent Géry (Public domain), Philipp66 (Public domain), Robert M. Lavinsky (CC BY-SA 3.0), Simon Eugster (CC BY-SA 3.0), Steve Jurvetson (CC BY 2.0), W.carter (CC BY-SA 4.0), あおもりくま (CC BY-SA 4.0).
- Photos of archaeological finds (same place, same rules: only public domain, CC0, CC BY and CC BY-SA files; author and licence under each photo). Where the photo shows a copy or a reconstruction, the caption says so.
- Drawings: made here from the measures in the text; what the text does not say is dashed.
- Disputed territories are named neutrally (Jerusalem: disputed status; Golan Heights: disputed Syria/Israel; West Bank and Gaza: Palestine).
