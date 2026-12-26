// Downloads the photos of real coins, weights and finds used in „Артефакти“
// from Wikimedia Commons (public domain / CC0 / CC BY / CC BY-SA only), as 640px
// thumbnails, and writes tools/realia-img.json with author, licence and source of each.
// Every file was chosen by hand and checked by eye: the coin types are the ones that
// circulated in the biblical period named in the caption.
import { writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'app', 'data', 'img', 'realia');
const UA = { 'User-Agent': 'OfflineStudyApp/1.0' };
const sleep = ms => new Promise(r => setTimeout(r, ms));

// id → Commons files (one picture, or obverse + reverse)
export const IMAGES = {
  'shekel-tyre': ['Silver Shekel of Tyre.jpg'],
  'didrachm-tyre': ['Monnaie - Didrachme, argent, Tyr, Phénicie - btv1b8537551b (1 of 2).jpg', 'Monnaie - Didrachme, argent, Tyr, Phénicie - btv1b8537551b (2 of 2).jpg'],
  'denarius-tiberius': ['Tiberius, R6195, BMC 49.jpg'],
  'drachma-tiberius': ['Monnaie. Drachme, Tibère, Césarée de Cappadoce - btv1b104446784 (1 of 2).jpg', 'Monnaie. Drachme, Tibère, Césarée de Cappadoce - btv1b104446784 (2 of 2).jpg'],
  'prutah-jannaeus': ['Monnaie - Prutah, bronze, Jérusalem, Judée, Alexandre Jannée - btv1b84801812 (1 of 2).jpg', 'Monnaie - Prutah, bronze, Jérusalem, Judée, Alexandre Jannée - btv1b84801812 (2 of 2).jpg'],
  'prutah-pilate': ['Coin-of-Pilate.jpg'],
  'as-tiberius': ['Monnaie. As, Tibère, Rome - btv1b10444655z (1 of 2).jpg', 'Monnaie. As, Tibère, Rome - btv1b10444655z (2 of 2).jpg'],
  'daric': ['Daric with king MET me 52 127 1.jpg'],
  'judaean-weights': ['Judaean weights. Israel Museum, Jerusalem.JPG'],
  'mina-weight': ['Official weight of 2 mina, reign of Shulgi, from Ur, Iraq. British Museum.jpg'],
  'cubit-rod': ['Royal cubit rod of Kha.jpg'],
  // archaeological finds that touch persons, places and things named in the Bible
  'pilate-stone': ['Pontius Pilate Inscription.JPG'],
  'caiaphas-ossuary': ['Ossuary of the high priest Joseph Caiaphas P1180839.JPG'],
  'siloam-inscription': ['Siloam Inscription 2.jpg'],
  'merneptah-stele': ['Kairo Museum Merenptah-Stele 01.jpg'],
  'tel-dan-stele': ['JRSLM 300116 Tel Dan Stele 01.jpg'],
  'mesha-stele': ['Mesha stele (Louvre, AO 5066).jpg'],
  'black-obelisk': ['Jehu on the Black Obelisk of Shalmaneser III.jpg'],
  'kurkh-stele': ['Kurkh stele of Shalmaneser III. From Diyarbakır, southern Turkey. British Museum.jpg'],
  'sennacherib-prism': ['Taylor Prism-1.jpg'],
  'lachish-relief': ['Lachish inscription.jpeg'],
  'sling-stones': ['Sling Stones, Tel Lachish IMG 9766.JPG'],
  'lmlk-seal': ['LMLK seal (Hebron). Israel Museum, Jerusalem.JPG'],
  'lachish-letter': ['Lachish,Tell ed Duweir, Letter 4 Wellcome L0005980.jpg'],
  'nebo-sarsekim': ['The chief eunuch, Nabu-sharussu-ukin (Nebuchadnezzar II\'s right-hand man), "rab sha-reshi", donated gold to the god Marduk temple at Babylon. His name and title occur as Nebo-Sarsekim,"rab-saris", in Hebrew in the Book of Jeremiah.jpg'],
  'babylon-chronicle': ['ABC 05 Early Years of Nebuchadnezzar chronicle.jpg'],
  'jehoiachin-rations': ['Jehoiachin Ration Tablet.JPG'],
  'ishtar-gate': ['Ishtar Gate at Berlin Museum.jpg'],
  'nabonidus-cylinder': ['Cylinder of Nabonidus from the temple of God Sin at UR, Mesopotamia. ..JPG'],
  'cyrus-cylinder': ['Cyrus Cylinder front.jpg'],
  'beersheba-altar': ['Tel Be\'er Sheva Altar 2007041.JPG'],
  'isaiah-scroll': ['Great Isaiah Scroll.jpg'],
  'titus-arch': ['Arch of Titus Menorah 22.jpg'],
  'temple-warning': ['Jerusalem Temple Warning Inscription.jpg'],
  'theodotus-inscription': ['8V2A3067 (47715698331).jpg'],
  'magdala-stone': ['Magdala Stone (5).jpg'],
  'galilee-boat': ['JesusBoat.jpg'],
  'gallio-inscription': ['Delphes Gallion.jpg'],
  'politarch-inscription': ['Politarch inscription, Golden Gate Thessaloniki, before 1874.png'],
  'alabastron': ['Alabastron Italy Louvre S2375.jpg'],
  'shofar': ['Liten askenasisk sjofar 5380.jpg'],
  // the precious stones of the Bible
  'gem-carnelian': ['Three Carnelian Gemstones.jpg'],
  'gem-carnelian-seal': ['Carnelian ring stone MET DP141752.jpg'],
  'gem-peridot': ['Peridot (GeoDIL number - 1027).jpg'],
  'gem-peridot-crystal': ['Peridot crystal (51742300233).jpg'],
  'gem-emerald': ['Beryl-Quartz-ec04c.jpg'],
  'gem-garnet': ['Almandine (GeoDIL number - 308).jpg'],
  'gem-turquoise': ['Turquoise polie (USA).jpg'],
  'gem-lapis': ['Tumble-polished lapis lazuli 2.jpg'],
  'gem-sapphire': ['Corundum-41673.jpg'],
  'gem-sapphire-raw': ['1szafir Madagaskar.jpg'],
  'gem-diamond': ['Diamonds - cubic & octahedral - Africa (8457822945).jpg'],
  'gem-amber': ['Tumble-polished Baltic amber 2.jpg'],
  'gem-agate': ['Achat 002.jpg'],
  'gem-amethyst': ['Raw amethyst crystals 2.jpg'],
  'gem-topaz': ['Topaz-122807.jpg'],
  'gem-onyx': ['Onyx.jpg'],
  'gem-onyx-cameo': ['Onyx cameo bust of Caracalla MET DP111344.jpg'],
  'gem-jasper-red': ['2010 - red jasper.jpg'],
  'gem-jasper-green': ['Green Jasper IMG 9473.jpg'],
  'gem-chalcedony': ['Blue chalcedony (Fontenelle Reservoir, northeast of Kemmerer, Wyoming, USA) (32437936397).jpg'],
  'gem-sardonyx': ['Museo Civico di Belriguardo (Voghiera) 05.jpg'],
  'gem-sardonyx-seal': ['Sardonyx ring stone MET DP141767.jpg'],
  'gem-beryl': ['Beryl-Schorl-er38a.jpg'],
  'gem-chrysoprase': ['Chrysoprase (Australia) 3.jpg'],
  'gem-zircon': ['Zircon-114247.jpg'],
  'gem-quartz': ['Single clear quartz, rock crystal 1.jpg'],
  'gem-ruby': ['Corundum-winza-17d.jpg'],
  'gem-coral': ['Corallium rubrum (red coral) 1 (15691074776).jpg'],
  'gem-pearl': ['Pearls 2.jpg'],
};
const FREE = /^(Public domain|CC0|CC BY(-SA)? [0-9.]+( [a-z]{2})?|PD.*)$/i;

async function api(params) {
  for (let t = 0; t < 6; t++) {
    const r = await fetch('https://commons.wikimedia.org/w/api.php?format=json&maxlag=5&' + params, { headers: UA });
    const txt = await r.text();
    if (txt.startsWith('{')) return JSON.parse(txt);
    await sleep(5000 * (t + 1));
  }
  throw new Error('Commons API keeps refusing (rate limit)');
}
const clean = h => (h || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').replace(/&amp;/g, '&').trim();

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  mkdirSync(OUT, { recursive: true });
  const credits = {};
  const problems = [];
  // one question for up to 40 files at once: the API asks clients to be sparing
  const all = [...new Set(Object.values(IMAGES).flat())], info = new Map();
  for (let i = 0; i < all.length; i += 40) {
    const r = await api('action=query&prop=imageinfo&iiprop=url|extmetadata|mime&iiurlwidth=640&iiextmetadatafilter=LicenseShortName|Artist&titles=' + encodeURIComponent(all.slice(i, i + 40).map(f => 'File:' + f).join('|')));
    const from = new Map((r.query.normalized || []).map(n => [n.to, n.from]));
    for (const p of Object.values(r.query.pages)) info.set((from.get(p.title) || p.title).slice(5), p.imageinfo?.[0]);
  }
  for (const [id, files] of Object.entries(IMAGES)) {
    credits[id] = [];
    for (const [j, f] of files.entries()) {
      const ii = info.get(f);
      if (!ii) { problems.push(`missing on Commons: ${f}`); continue; }
      const m = ii.extmetadata || {};
      const lic = clean(m.LicenseShortName?.value);
      if (!FREE.test(lic)) { problems.push(`not a free licence (${lic}): ${f}`); continue; }
      const name = `${id}${files.length > 1 ? '-' + (j + 1) : ''}.${ii.mime === 'image/png' ? 'png' : 'jpg'}`;
      const dest = join(OUT, name);
      if (!existsSync(dest) || process.argv.includes('--force')) {
        let img = await fetch(ii.thumburl, { headers: UA });
        if (img.status === 429) {                                             // too many requests: wait as long as the server asks, once
          const wait = Math.min(900, +img.headers.get('retry-after') || 60);
          console.log(`${f}: waiting ${wait} s`);
          await sleep(wait * 1000 + 2000);
          img = await fetch(ii.thumburl, { headers: UA });
        }
        if (!img.ok) { problems.push(`download failed ${img.status}: ${f}`); continue; }
        const buf = Buffer.from(await img.arrayBuffer());
        if (!(buf[0] === 0xff && buf[1] === 0xd8) && !(buf[0] === 0x89 && buf[1] === 0x50)) { problems.push(`not a picture: ${f}`); continue; }
        writeFileSync(dest, buf);
        await sleep(1000);
      }
      credits[id].push({ file: name, title: f, author: clean(m.Artist?.value).replace(/ -- .*$/, '').slice(0, 160) || (/ MET DP/.test(f) ? 'Metropolitan Museum of Art' : 'неизвестен'), licence: lic, url: ii.descriptionurl });
    }
  }
  writeFileSync(join(ROOT, 'tools', 'realia-img.json'), JSON.stringify(credits, null, 1));
  if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
}
