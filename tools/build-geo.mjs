#!/usr/bin/env node
// Biblical places, today's countries and travellers – all from open data, all checked.
//   OpenBible.info Bible Geocoding (CC BY 4.0)  → places, identifications, confidence, modern sites, region outlines
//   Theographic Bible Metadata (CC BY-SA 4.0)   → who was where (events, "has been here")
//   Natural Earth (public domain)               → coastlines, countries, lakes, rivers
// Bulgarian names come from the Hebrew/Greek word of the place in the verse (our lexicon: tools/build-bg-lex.mjs),
// never from English through Bulgarian.
//
// Output (app/data/geo/):
//   places.json  { places: [{ i, bg, en, key, t, x, y, c, ms, mbg, co, reg, r, who }], types }
//   world.json   { w, h, proj, land, countries: [{ a3, bg, d }], lakes, rivers }
//   people.json  [{ i, bg, en, key, ot, nt, stops: [[placeIndex, ref, order]] }]
// Self-checks (the build stops on any error): every verse reference exists in Veren, every country
// that appears has a Bulgarian name, every point lies inside the map, no place without a location gets a point.
//   node tools/build-geo.mjs

import { readFile, writeFile, readdir, mkdir } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';

import { buildTree } from './tree.mjs';
import { buildNames } from './names.mjs';
import { distance } from './name-match.mjs';
import { AREAS, FIX } from './geo-fixes.mjs';
import { JOURNEYS, GROUPS, EXTRA, NOT_THERE } from './journeys.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const APP = join(ROOT, 'app');
const SRC = join(ROOT, 'tools/src/geo');
const OUT = join(APP, 'data/geo');
const { tokenize, verseText } = await import(pathToFileURL(join(dirname(fileURLToPath(import.meta.url)), '../app/js/tokenize.js')).href);
const jsonl = async f => (await readFile(f, 'utf8')).split('\n').filter(Boolean).map(l => JSON.parse(l));
const arr = x => (Array.isArray(x) ? x : Object.values(x));
const problems = [];

// ---------- Veren references ----------
const index = JSON.parse(await readFile(join(APP, 'data/veren/index.json'), 'utf8'));
const books = index.books;
const bookIdx = new Map(books.map((b, i) => [b.code, i]));
const OSIS = { Gen: 'Gen', Exod: 'Exo', Lev: 'Lev', Num: 'Num', Deut: 'Deu', Josh: 'Jos', Judg: 'Jdg', Ruth: 'Rut', '1Sam': '1Sa', '2Sam': '2Sa',
  '1Kgs': '1Ki', '2Kgs': '2Ki', '1Chr': '1Ch', '2Chr': '2Ch', Ezra: 'Ezr', Neh: 'Neh', Esth: 'Est', Job: 'Job', Ps: 'Psa', Prov: 'Pro', Eccl: 'Ecc',
  Song: 'Sng', Isa: 'Isa', Jer: 'Jer', Lam: 'Lam', Ezek: 'Ezk', Dan: 'Dan', Hos: 'Hos', Joel: 'Jol', Amos: 'Amo', Obad: 'Oba', Jonah: 'Jon', Mic: 'Mic',
  Nah: 'Nam', Hab: 'Hab', Zeph: 'Zep', Hag: 'Hag', Zech: 'Zec', Mal: 'Mal', Matt: 'Mat', Mark: 'Mrk', Luke: 'Luk', John: 'Jhn', Acts: 'Act', Rom: 'Rom',
  '1Cor': '1Co', '2Cor': '2Co', Gal: 'Gal', Eph: 'Eph', Phil: 'Php', Col: 'Col', '1Thess': '1Th', '2Thess': '2Th', '1Tim': '1Ti', '2Tim': '2Ti',
  Titus: 'Tit', Phlm: 'Phm', Heb: 'Heb', Jas: 'Jas', '1Pet': '1Pe', '2Pet': '2Pe', '1John': '1Jn', '2John': '2Jn', '3John': '3Jn', Jude: 'Jud', Rev: 'Rev' };
let refsDropped = 0, refsMoved = 0;
// OSIS (English numbering) → packed Veren verse id  bi<<16 | c<<8 | v ; null if the verse does not exist in Veren
function veren(osis) {
  const m = /^(\w+)\.(\d+)\.(\d+)$/.exec(osis || '');
  if (!m) return null;
  const code = OSIS[m[1]];
  if (!code) { problems.push(`unknown OSIS book ${osis}`); return null; }
  let c = +m[2], v = +m[3];
  if (code === '1Sa' && c === 23 && v === 29) { c = 24; v = 1; refsMoved++; } else if (code === '1Sa' && c === 24) { v += 1; refsMoved++; }
  const bi = bookIdx.get(code), b = books[bi];
  if (c < 1 || c > b.chapters || v < 1 || v > b.verses[c - 1]) { refsDropped++; return null; }
  return (bi << 16) | (c << 8) | v;
}
const testament = id => books[id >>> 16].t;

// ---------- lexicon + interlinear: which Hebrew/Greek name stands in a verse ----------
const lex = {};
for (const f of await readdir(join(APP, 'data/lex'))) Object.assign(lex, JSON.parse(await readFile(join(APP, 'data/lex', f), 'utf8')));
const isName = k => /^N:/.test(lex[k]?.p || '');
const norm = s => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z]/g, '');
const ilCache = new Map();
async function keysIn(id) {
  const bi = id >>> 16, c = (id >>> 8) & 255, v = id & 255;
  const ck = `${bi}.${c}`;
  if (!ilCache.has(ck)) ilCache.set(ck, JSON.parse(await readFile(join(APP, `data/il/${books[bi].code}/${c}.json`), 'utf8')));
  const out = [];
  for (const w of ilCache.get(ck).v[v]?.w || []) {
    const m = /\{([HG]\d+[A-Za-z]?)\}/.exec(w[3]) || /^([HG]\d+[A-Za-z]?)$/.exec(w[3]);
    if (m) out.push(m[1]);
  }
  return out;
}
// the Hebrew/Greek word for a thing called `names` (English) in these verses
async function findKey(ids, names, wantName = true) {
  const want = new Set(names.map(norm).filter(Boolean));
  const score = new Map();
  for (const id of ids) {
    for (const k of new Set(await keysIn(id))) {
      if (wantName && !isName(k)) continue;
      const gs = (lex[k]?.g || '').split(/[,;/]|\bor\b/).map(norm);
      if (!gs.some(g => want.has(g))) continue;
      score.set(k, (score.get(k) || 0) + 1);
    }
  }
  const best = [...score].sort((a, b) => b[1] - a[1])[0];
  return best && best[1] >= Math.max(1, Math.ceil(ids.length * 0.25)) ? best[0] : null;
}
// how Veren itself spells the word in these verses (the Bulgarian words aligned to it)
const textCache = new Map();
const NOT_A_NAME = w => w.length <= 2 || /^[а-я]/.test(w) || /(ски|ска|ско|ския|ският|ската|ското|ските)$/.test(w.split(' ')[0]);
async function verenSpelling(key, ids) {
  const base = key.replace(/[A-Za-z]$/, '');
  const count = new Map();
  for (const id of ids.slice(0, 40)) {
    const bi = id >>> 16, c = (id >>> 8) & 255, v = id & 255, ck = `${bi}.${c}`;
    await keysIn(id);
    if (!textCache.has(ck)) textCache.set(ck, JSON.parse(await readFile(join(APP, `data/veren/${books[bi].code}/${c}.json`), 'utf8')));
    const iv = ilCache.get(ck).v[v];
    const vv = textCache.get(ck).v.find(x => x.n === v);
    if (!iv?.a || !vv) continue;
    const toks = tokenize(verseText(vv.s));
    (iv.w || []).forEach((w, wi) => {
      const m = /\{([HG]\d+[A-Za-z]?)\}/.exec(w[3]) || /^([HG]\d+[A-Za-z]?)$/.exec(w[3]);
      if (!m || m[1].replace(/[A-Za-z]$/, '') !== base) return;
      const js = iv.a.map((x, j) => (x >= 0 && x >> 3 === wi ? j : -1)).filter(j => j >= 0);
      if (!js.length) return;
      const s = js.map(j => toks[j]?.w).filter(Boolean).join(' ');
      if (s) count.set(s, (count.get(s) || 0) + 1);
    });
  }
  const best = [...count].filter(([s]) => !NOT_A_NAME(s)).sort((a, b) => b[1] - a[1])[0];
  if (!best) return null;
  return best[0][0].toUpperCase() + best[0].slice(1);
}
const bgName = k => {
  const def = lex[k]?.bg || '';
  if (!def.includes(':')) return null;
  let n = def.split(':')[1].split(/[;,–]/)[0].trim();
  if ((n.match(/\(/g) || []).length > (n.match(/\)/g) || []).length) n = n.replace(/\s*\(.*$/, '');   // „Сава (Шева – страна…)“ → „Сава“
  return n && !/транслитерация/.test(n) ? n : null;
};

// Bulgarian names for places without a single-word name in the original (or with a misleading one) – checked by hand
const PLACE_BG = {
  'Red Sea': 'Червено море', 'Salt Sea': 'Солено море (Мъртво море)', 'Dead Sea': 'Мъртво море', 'Mediterranean Sea': 'Средиземно море (Голямото море)',
  'Great Sea': 'Голямото море (Средиземно)', 'Sea of Galilee': 'Галилейско езеро', 'Sea of Tiberias': 'Тивериадско езеро', 'Mount of Olives': 'Елеонският хълм (Маслинената планина)',
  'Euphrates': 'Ефрат', 'Tigris': 'Тигър (Хидекел)', 'Nile': 'Нил', 'Jordan River': 'река Йордан', 'Mount Sinai': 'планината Синай', 'Mount Zion': 'хълмът Сион',
  'Mount Carmel': 'планината Кармил', 'Mount Hermon': 'планината Ермон', 'Mount Tabor': 'планината Тавор', 'Mount Gilboa': 'планината Гелвуе', 'Mount Nebo': 'планината Нево',
  'Mount Ebal': 'планината Гевал', 'Mount Gerizim': 'планината Гаризим', 'Mount Seir': 'планината Сиир', 'Mount Hor': 'планината Ор', 'Mount Moriah': 'планината Мория',
  'Garden of Eden': 'Едемската градина', 'Kidron Valley': 'потокът Кедрон', 'Valley of Hinnom': 'долината на Еном', 'Arnon': 'река Арнон', 'Jabbok': 'река Явок',
  'Kishon': 'потокът Кисон', 'Asia': 'Азия (римска провинция)', 'Macedonia': 'Македония', 'Achaia': 'Ахая', 'Galatia': 'Галатия', 'Cappadocia': 'Кападокия',
  'Rome': 'Рим', 'Athens': 'Атина', 'Corinth': 'Коринт', 'Ephesus': 'Ефес', 'Philippi': 'Филипи', 'Thessalonica': 'Солун', 'Antioch 1': 'Антиохия (Сирийска)',
  'Antioch 2': 'Антиохия Писидийска', 'Damascus': 'Дамаск', 'Tarsus': 'Тарс', 'Cyprus': 'Кипър', 'Crete': 'Крит', 'Malta': 'Малта (Мелита)',
  // several-word names (no single Hebrew/Greek name to take the Bulgarian from)
  'City of David': 'Давидовият град', 'Beyond the River': 'Отвъд реката (Заречието)', 'Aram': 'Арам (Сирия)', 'Angle': 'Ъгълът (на стената)',
  'Most Holy Place 1': 'Пресвятото място', 'Most Holy Place 2': 'Пресвятото място', 'Holy Place 1': 'Светилището', 'Holy Place 2': 'Светилището',
  'Rimmon 1': 'Римон', 'City of Palms 1': 'Градът на палмите (Йерихон)', 'City of Palms 2': 'Градът на палмите', "Solomon’s Portico": 'Соломоновият трем',
  'Tower of Shechem': 'Сихемската кула', 'Upper Pool': 'Горният водоем', "Washer’s Field": 'Полето на белача', 'Caesarea Philippi': 'Кесария Филипова',
  'Ephrathah': 'Ефрата', 'Gulloth-mayim': 'Водни извори (Гулот-Маим)', "King’s Valley": 'Царската долина', 'Lower Gulloth': 'Долните извори',
  'South 2': 'Югът (Негев)', 'Upper Gulloth': 'Горните извори', 'Valley of Gerar': 'Герарската долина', 'Valley of Succoth': 'Сокхотската долина',
  'Waters of Merom': 'Меромските води', 'Wilderness of Maon': 'Маонската пустиня', 'Abana': 'река Авана', 'Aiath': 'Аят (Гай)', 'Aija': 'Ая (Гай)',
  'Allon': 'Алон', 'Amaw': 'Амав', 'Aram-naharaim': 'Арам-Нахараим (Месопотамия)', 'Avva': 'Ава', 'Baal-hermon': 'Ваал-Ермон', 'Bether 1': 'Ветер',
  'Brook of the Willows': 'Потокът на върбите', 'Caleb Ephrathah': 'Халев-Ефрата', 'Dragon Spring': 'Змийският извор', 'East Square': 'Източният площад',
  'Ephraim 3': 'Ефрем', 'Ephron 1': 'Ефрон', 'Forum of Appius': 'Апиев площад', 'Gamad': 'Гамад', 'Ir-moab': 'Ир-Моав (Моавският град)',
  'Lower Pool': 'Долният водоем', 'Middle Gate': 'Средната порта', 'Moriah': 'Мория', 'Mount Bashan': 'Васанската планина', 'Neapolis': 'Неаполис',
  'North Gate': 'Северната порта', 'Old Pool': 'Старият водоем', 'Parbar': 'Парвар', 'Ramah 8': 'Рама', "Serpent’s Stone": 'Змийският камък (Зохелет)',
  'Shaveh-kiriathaim': 'Саве-Кириатаим', 'South Gate': 'Южната порта', 'Tabbur-erez': 'Средата на земята („пъпа на земята“)',
  'The Lord Is There': '„ГОСПОД е там“ (Йехова-Шама)', 'The Lord Will Provide': '„ГОСПОД ще промисли“ (Йехова-Ире)', 'Three Taverns': 'Трите кръчми',
  'Valley of Aijalon': 'Аиалонската долина', 'Valley of Baca': 'Долината Вака (на плача)', 'Valley of Decision': 'Долината на решението',
  'Valley of Shaveh': 'Долината Саве', 'Geliloth': 'Гелилот', 'Harosheth-hagoyim': 'Харошет-Гоим', 'Goiim 1': 'Гоим (народите)', 'Goiim 2': 'Гоим (народите)',
  'Apollonia': 'Аполония', 'Ashteroth-karnaim': 'Астарот-Карнаим', 'Eglaim': 'Еглаим', 'Geruth Chimham': 'Герут-Кимхам (странноприемницата на Кимхам)',
  'Gibea': 'Гива', 'Karnaim': 'Карнаим', 'Lycia': 'Ликия', 'Mahalab': 'Махалав', 'Recah': 'Река', 'Rhodes 1': 'Родос', 'Sibraim': 'Сиврайм',
  'Straight Street': 'улицата, наречена „Права“',
  // Veren has an adjective or the people's name here („халдейци“, „Ликийския“) – the place itself is:
  'Chaldea': 'Халдея', 'Philistia': 'Филистия (земята на филистимците)', 'Carmel 1': 'Кармил (град в Юдея)', 'Eden 1': 'Едем',
  'Wilderness of Sinai': 'Синайската пустиня', 'South 3': 'Югът (Негев)', 'Maacah': 'Мааха', 'Netophah': 'Нетофа', 'Cyrene': 'Киринея',
  'Ethiopia': 'Етиопия (Куш)', 'Arabia 1': 'Арабия', 'House of the Forest of Lebanon': 'Домът на ливанския лес', 'Jezreel 3': 'Езраел (в Юдея)',
  'Thebes': 'Тива (евр. Но)', 'Caphtor': 'Кафтор', 'Pirathon': 'Пиратон', 'Alexandria': 'Александрия', 'Ararat': 'Арарат', 'Naamah 2': 'Наама',
  'Second Quarter': 'Вторият квартал (на Ерусалим)', 'Tishbe': 'Тесве', 'Gebal 1': 'Гевал (Библос)', 'Gennesaret': 'Генисарет', 'Gerasa': 'Гераса',
  'Horse Gate': 'Конската порта', 'Nehelam': 'Нехелам', 'Tema': 'Тема', 'Gath 3': 'Гат', 'Ge-harashim': 'Долината на занаятчиите (Ге-Харашим)',
  'Goshen 2': 'Гесен (в Юдея)', 'Goshen 3': 'Гесен (град в Юдея)', 'Kain': 'Каин (град в Юдея)', 'Lycaonia': 'Ликаония', 'Meronoth': 'Меронот',
  'Pisidia': 'Писидия', 'Valley of Lebanon': 'Ливанската долина', 'Adami-nekeb': 'Адами-Некев', 'Adramyttium': 'Адрамит', 'Adriatic Sea': 'Адриатическо море',
  'Aroer 4': 'Ароер', 'City of Salt': 'Солният град', 'Dalmanutha': 'Далманута', 'Gadara': 'Гадара', 'Helbon': 'Хелбон', 'Ituraea': 'Итурея',
  'Jehud': 'Йехуд', 'Leb-kamai': 'Лев-Камай', 'Parvaim': 'Парваим', 'Ramah 9': 'Рама', 'Sea of Egypt': 'Египетското море', 'Suphah': 'Суфа',
  'Trachonitis': 'Трахонитида', 'Gennesaret 1': 'Генисарет', 'Lycia 1': 'Ликия',
  'Azazel': 'Азазел (пустинята, където се пуска козелът)', 'Baal-hamon': 'Ваал-Амон', 'Baal-shalishah': 'Ваал-Салиса', 'Baal-tamar': 'Ваал-Тамар',
  'Beth-anoth': 'Бет-Анот', 'Beth-biri': 'Бет-Бирей', 'Beth-eden': 'Бет-Еден', 'Beth-gilgal': 'Бет-Галгал', 'Beth-haggan': 'Бет-Аган (градинската къща)',
  'Beth-lebaoth': 'Бет-Леваот', 'Broad Wall': 'Широката стена', 'Brook of the Arabah': 'Потокът на Арава', 'City of Destruction': 'Град на разрушение (Ир-Ахерес)',
  'Corner Gate': 'Ъгловата порта', 'Diviners’ Oak': 'Дъбът на гадателите', 'Dung Gate': 'Портата на бунището', 'East Gate': 'Източната порта',
  'Ellasar': 'Еласар', 'En-rimmon': 'Ен-Римон', 'Ephes-dammim': 'Ефес-Дамим', 'Fountain Gate': 'Портата на извора', 'Gate of the Foundation': 'Портата на основата',
  'Gate of the Guard': 'Портата на стражата', 'Gibeath-elohim': 'Божият хълм (Гива-Елохим)', 'Gurbaal': 'Гур-Ваал', 'Hakkephirim': 'Кефирим (селата)',
  'Hall of Pillars': 'Залата със стълбовете', 'Ham 1': 'Хам (град)', 'Hazar-gaddah': 'Хацар-Гада', 'Helech': 'Хелек', 'Jeshua': 'Йешуа (град)', 'Koa': 'Коа',
  'Kue': 'Куе (Киликия)', 'Me-jarkon': 'Ме-Яркон', 'Metheg-ammah': 'Метег-Ама', 'Myra': 'Мира', 'New Gate': 'Новата порта', 'Nohah': 'Ноха', 'North': 'Северът',
  'People’s Gate': 'Народната порта', 'Pi-beseth': 'Пи-Бесет (Бубастис)', 'Potsherd Gate': 'Портата на черепките', 'River 2': 'Реката (Ефрат)',
  'River 3': 'Реката (Ефрат)', 'Sahar': 'Сахар', 'Silla': 'Сила', 'Tower of the Ovens': 'Кулата на пещите', 'Valley Gate': 'Портата на долината',
  'Valley of Jericho': 'Йерихонската долина', 'Valley of Salt': 'Солната долина', 'Valley of Zephathah': 'Долината Цефата', 'Water Gate': 'Водната порта',
  'Way of Holiness': 'Пътят на святостта', 'Zaphon 2': 'Цафон', 'Valley of Zered': 'Долината Заред', 'Waters of Jericho': 'Йерихонските води', 'West Gate': 'Западната порта',
  "Wildgoats’ Rocks": 'Скалите на дивите кози', 'Zemaraim': 'Цемараим', 'Mount Ephraim': 'Ефремовата планина', 'Valley of Rephaim': 'Рафаимската долина',
};
// people whose name in the original could not be matched automatically – checked by hand
const PERSON_BG = { joshua_893: 'Иисус (син на Йоседек)', Lucius: 'Луций', Parmenas: 'Пармен', Pharaoh: 'фараонът', Manaen: 'Манаин', Nehemiah: 'Неемия', 'Pharaoh-nechoh': 'фараон Нехао', 'Chushan-rishathaim': 'Кусарсатаим', 'Daughter of Lot - Older': 'по-голямата дъщеря на Лот',
  'Daughter of Lot - Younger': 'по-малката дъщеря на Лот', Dionysius: 'Дионисий', 'Herod Agrippa I': 'цар Ирод (Агрипа I)', Israel: 'Израил (Яков)',
  Jeshua: 'Исус (Йешуа)', Pontius: 'Понтий Пилат', Portius: 'Порций Фест', Bigthana: 'Вигтан', Elisabeth: 'Елисавета', Hamathite: 'аматеецът',
  Harbonah: 'Харвона', 'Mother of the Wife of Simon': 'тъщата на Симон', 'Mother of Zebedees children': 'майката на Зеведеевите синове',
  Nicolas: 'Николай', Prochorus: 'Прохор', Shechaniah: 'Шехания', Tatnai: 'Татенай', Zachariah: 'Захария', Zacharias: 'Захария' };

// ---------- modern countries (Natural Earth) ----------
const COUNTRY_BG = {
  ISR: 'Израел', PSX: 'Палестина', JOR: 'Йордания', LBN: 'Ливан', SYR: 'Сирия', IRQ: 'Ирак', IRN: 'Иран', EGY: 'Египет', SAU: 'Саудитска Арабия',
  TUR: 'Турция', GRC: 'Гърция', ITA: 'Италия', CYP: 'Кипър', CYN: 'Северен Кипър', MLT: 'Малта', LBY: 'Либия', SDN: 'Судан', SDS: 'Южен Судан', ETH: 'Етиопия',
  ERI: 'Еритрея', DJI: 'Джибути', SOM: 'Сомалия', SOL: 'Сомалиленд', YEM: 'Йемен', OMN: 'Оман', ARE: 'Обединени арабски емирства', QAT: 'Катар', BHR: 'Бахрейн',
  KWT: 'Кувейт', ARM: 'Армения', AZE: 'Азербайджан', GEO: 'Грузия', BGR: 'България', MKD: 'Северна Македония', ALB: 'Албания', SRB: 'Сърбия', KOS: 'Косово',
  MNE: 'Черна гора', BIH: 'Босна и Херцеговина', HRV: 'Хърватия', SVN: 'Словения', AUT: 'Австрия', HUN: 'Унгария', ROU: 'Румъния', MDA: 'Молдова',
  UKR: 'Украйна', RUS: 'Русия', KAZ: 'Казахстан', TKM: 'Туркменистан', UZB: 'Узбекистан', TJK: 'Таджикистан', KGZ: 'Киргизстан', AFG: 'Афганистан',
  PAK: 'Пакистан', IND: 'Индия', CHN: 'Китай', NPL: 'Непал', ESP: 'Испания', PRT: 'Португалия', FRA: 'Франция', CHE: 'Швейцария', DEU: 'Германия',
  SVK: 'Словакия', CZE: 'Чехия', POL: 'Полша', BLR: 'Беларус', TUN: 'Тунис', DZA: 'Алжир', MAR: 'Мароко', SAH: 'Западна Сахара', MRT: 'Мавритания',
  MLI: 'Мали', NER: 'Нигер', TCD: 'Чад', CAF: 'Централноафриканска република', NGA: 'Нигерия', CMR: 'Камерун', BFA: 'Буркина Фасо', KEN: 'Кения',
  UGA: 'Уганда', SMR: 'Сан Марино', VAT: 'Ватикан', MCO: 'Монако', AND: 'Андора', LIE: 'Лихтенщайн', LUX: 'Люксембург', BEL: 'Белгия', NLD: 'Нидерландия',
  GBR: 'Великобритания', IRL: 'Ирландия', GIB: 'Гибралтар', ESB: 'Декелия (британска база)', WSB: 'Акротири (британска база)', CNM: 'Буферна зона на ООН в Кипър',
  BJD: 'Баджура Нау (спорна територия)', SEN: 'Сенегал', GMB: 'Гамбия', GIN: 'Гвинея', GNB: 'Гвинея-Бисау', LKA: 'Шри Ланка', MDV: 'Малдиви', BTN: 'Бутан',
  BGD: 'Бангладеш', MNG: 'Монголия', KAS: 'Сиачен (спорна територия)', KAB: 'Байконур', DNK: 'Дания', SWE: 'Швеция', NOR: 'Норвегия', FIN: 'Финландия',
  EST: 'Естония', LVA: 'Латвия', LTU: 'Литва', CPV: 'Кабо Верде', ATC: 'Ашмор и Картие', BRT: 'Бир Тауил (ничия земя)', SPI: 'Спратли',
  JEY: 'Джърси', GGY: 'Гърнси', TGO: 'Того', SLE: 'Сиера Леоне', STP: 'Сао Томе и Принсипи', LBR: 'Либерия', GHA: 'Гана', GAB: 'Габон',
  GNQ: 'Екваториална Гвинея', CIV: 'Кот д’Ивоар', COD: 'ДР Конго', COG: 'Република Конго', BEN: 'Бенин', RWA: 'Руанда', BDI: 'Бурунди', TZA: 'Танзания',
  IMN: 'Ман', FRO: 'Фарьорски острови', ISL: 'Исландия', ALD: 'Оландски острови',
};
// a point in Gaza or the West Bank: Natural Earth has both as "Palestine"
const palestine = (lon, lat) => (lon < 34.6 && lat < 31.7 ? 'Палестина (Ивица Газа)' : 'Палестина (Западен бряг)');

const NE10 = JSON.parse(await readFile(join(SRC, 'naturalearth/ne_10m_admin_0_countries.geojson'), 'utf8'));
const NE50 = JSON.parse(await readFile(join(SRC, 'naturalearth/ne_50m_admin_0_countries.geojson'), 'utf8'));
const a3of = f => (f.properties.ADM0_A3 === 'PSE' ? 'PSX' : f.properties.ADM0_A3);
const polysOf = g => (g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []);
function inRing(lon, lat, ring) {
  let ins = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) ins = !ins;
  }
  return ins;
}
const inPoly = (lon, lat, poly) => inRing(lon, lat, poly[0]) && !poly.slice(1).some(h => inRing(lon, lat, h));
const ne10 = NE10.features.map(f => {
  const ps = polysOf(f.geometry);
  let bb = [180, 90, -180, -90];
  for (const p of ps) for (const [x, y] of p[0]) bb = [Math.min(bb[0], x), Math.min(bb[1], y), Math.max(bb[2], x), Math.max(bb[3], y)];
  return { a3: a3of(f), ps, bb };
});
function countryAt(lon, lat) {
  for (const f of ne10) {
    if (lon < f.bb[0] || lon > f.bb[2] || lat < f.bb[1] || lat > f.bb[3]) continue;
    if (f.ps.some(p => inPoly(lon, lat, p))) return f.a3;
  }
  return null;
}
// a point that falls just off the simplified coast: the nearest country within ~12 km
function nearCoast(lon, lat) {
  let best = null, bd = 0.11;
  for (const f of ne10) {
    if (lon < f.bb[0] - 0.2 || lon > f.bb[2] + 0.2 || lat < f.bb[1] - 0.2 || lat > f.bb[3] + 0.2) continue;
    for (const p of f.ps) for (const [x, y] of p[0]) { const d = Math.hypot((x - lon) * 0.85, y - lat); if (d < bd) { bd = d; best = f.a3; } }
  }
  return best;
}
// areas whose status is disputed: named neutrally instead of giving them to one side
const GOLAN = [[35.66, 32.68], [35.90, 32.62], [35.95, 32.95], [35.88, 33.33], [35.76, 33.35], [35.68, 33.26], [35.66, 33.13], [35.63, 32.98], [35.645, 32.85], [35.65, 32.75]];
const countryBg = (a3, lon, lat) => {
  if (lon > 35.17 && lon < 35.27 && lat > 31.73 && lat < 31.84) return 'Йерусалим (спорен статут: Израел / Палестина)';
  if (inRing(lon, lat, GOLAN)) return 'Голанските възвишения (спорни: Сирия / Израел)';
  if (!a3) return null;
  if (a3 === 'PSX') return palestine(lon, lat);
  if (!COUNTRY_BG[a3]) { problems.push(`no Bulgarian name for country ${a3}`); return a3; }
  return COUNTRY_BG[a3];
};

// ---------- projection of the map ----------
const BB = { lon0: -10, lon1: 70, lat0: 5, lat1: 48 };
const K = 20, COS = Math.cos((30 * Math.PI) / 180);
const W = Math.round((BB.lon1 - BB.lon0) * COS * K), H = Math.round((BB.lat1 - BB.lat0) * K);
const px = lon => (lon - BB.lon0) * COS * K, py = lat => (BB.lat1 - lat) * K;
const r2 = n => Math.round(n * 100) / 100;
const r1 = n => Math.round(n * 10) / 10;

// ---------- 1. places (OpenBible) ----------
const ancient = await jsonl(join(SRC, 'openbible/ancient.jsonl'));
const modern = new Map((await jsonl(join(SRC, 'openbible/modern.jsonl'))).map(m => [m.id, m]));
const geometry = new Map((await jsonl(join(SRC, 'openbible/geometry.jsonl'))).filter(g => g.suggested?.rough_boundary).map(g => [g.name, g]));
const TYPE_BG = {
  settlement: 'селище', region: 'област', river: 'река', mountain: 'планина', 'body of water': 'море / езеро', campsite: 'стан в пустинята',
  valley: 'долина', hill: 'хълм', island: 'остров', spring: 'извор', gate: 'порта', special: 'друго', 'natural area': 'местност', structure: 'постройка',
  well: 'кладенец', wadi: 'суходолие (уади)', pool: 'водоем', 'mountain range': 'планинска верига', road: 'път', tree: 'дърво', altar: 'олтар',
  'people group': 'народ', field: 'поле', 'district in settlement': 'квартал', garden: 'градина', hall: 'зала', ford: 'брод', cliff: 'скала', rock: 'скала',
  'stone heap': 'купчина камъни', fortification: 'крепост', mine: 'рудник', promontory: 'нос', 'mountain pass': 'проход', 'mountain ridge': 'планински хребет',
  canal: 'канал', room: 'стая', forest: 'гора',
};
const typeList = Object.keys(TYPE_BG);
const confOf = s => (s == null ? 0 : s >= 900 ? 4 : s >= 500 ? 3 : s >= 200 ? 2 : 1);   // 4 сигурно, 3 вероятно, 2 възможно, 1 несигурно, 0 неизвестно
const strip = s => (s || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

const places = [];
const byOpenBible = new Map();
const usedFix = new Set();
let noPoint = 0, noKey = 0, translitNames = 0;
for (const a of ancient) {
  const refs = [...new Set((a.verses || []).map(v => veren(v.osis)).filter(x => x != null))].sort((x, y) => x - y);
  if (!refs.length) continue;
  const en = a.friendly_id;
  const names = [en.replace(/\s+\d+$/, ''), ...Object.keys(a.translation_name_counts || {})];
  const key = await findKey(refs, names, true) || await findKey(refs, names, false);
  let bg = PLACE_BG[en] || PLACE_BG[en.replace(/\s+\d+$/, '')] || (key && bgName(key));
  if (!key) noKey++;
  if (!bg && key) bg = await verenSpelling(key, refs);
  if (!bg) { bg = en.replace(/\s+\d+$/, ''); translitNames++; }    // stays visible as missing in the report below
  // best identification with a point
  const ids = (a.identifications || []).map(i => ({ i, s: i.score?.time_total ?? null, res: (i.resolutions || []).find(r => r.lonlat) })).filter(x => x.res);
  ids.sort((x, y) => (y.s ?? -1) - (x.s ?? -1));
  const best = ids[0];
  let x = null, y = null, conf = 0, ms = null, mbg = null, co = null, lon = null, lat = null;
  if (best) {
    [lon, lat] = best.res.lonlat.split(',').map(Number);
    conf = confOf(best.s);
    const mid = best.res.modern_basis_id || (best.i.id_source === 'modern' ? best.i.id : null);
    const mod = mid && modern.get(mid);
    ms = mod ? (mod.names?.[0]?.name || mod.friendly_id) : strip(best.i.description) || null;
    if (lon >= BB.lon0 && lon <= BB.lon1 && lat >= BB.lat0 && lat <= BB.lat1) { x = r2(px(lon)); y = r2(py(lat)); }
    else problems.push(`point outside the map: ${en} ${lon},${lat}`);
    co = countryBg(countryAt(lon, lat) || nearCoast(lon, lat), lon, lat);
  } else noPoint++;
  // region outline
  let reg = null;
  const g = (a.types || []).some(t => /region|natural area|mountain range|body of water/.test(t)) && geometry.get(en.replace(/\s+\d+$/, '')) || geometry.get(en);
  if (g) reg = g.suggested.rough_boundary.map(p => { const [lo, la] = p.split(',').map(Number); return `${r2(px(lo))},${r2(py(la))}`; }).join(' ');
  const t = (a.types || []).map(t => typeList.indexOf(t)).filter(i => i >= 0);
  const pl = { i: places.length, bg, en, key, t, x, y, c: conf, s: best?.s ?? null, ms, co, reg, r: refs, alt: Math.max(0, ids.length - 1), ob: a.id };
  if (lon != null) { pl.lon = r2(lon * 1000) / 1000; pl.lat = r2(lat * 1000) / 1000; }
  // hand-checked corrections (tools/geo-fixes.mjs)
  const area = AREAS[en], fix = FIX[en];
  const move = at => { pl.x = r2(px(at[0])); pl.y = r2(py(at[1])); [pl.lon, pl.lat] = at; };
  if (area) {
    usedFix.add(en);
    pl.area = 1; pl.co = area.co; pl.ms = area.ms || null;
    if (area.at) move(area.at);
    if (area.c != null) pl.c = area.c;
    if (area.note) pl.note = area.note;
    if (area.mbg) pl.mbgFix = area.mbg;
  }
  if (fix) {
    usedFix.add(en);
    if (fix.at) move(fix.at);
    for (const f of ['bg', 'co', 'c', 'note', 'ms']) if (f in fix) pl[f] = fix[f];
    if ('mbg' in fix) pl.mbgFix = fix.mbg;
  }
  byOpenBible.set(a.id, pl);
  places.push(pl);
}

// modern site name in Cyrillic: well-known cities by their Bulgarian name, the rest transliterated (original kept beside it)
const MODERN_BG = {
  Jerusalem: 'Йерусалим', Hebron: 'Хеврон', Nablus: 'Наблус', Bethlehem: 'Витлеем', Jericho: 'Йерихон', Damascus: 'Дамаск', Gaza: 'Газа', Beirut: 'Бейрут',
  Tyre: 'Тир', Sidon: 'Сайда', Saida: 'Сайда', Sur: 'Сур', Amman: 'Аман', Cairo: 'Кайро', Baghdad: 'Багдад', Rome: 'Рим', Athens: 'Атина', Istanbul: 'Истанбул',
  Izmir: 'Измир', Thessaloniki: 'Солун', Corinth: 'Коринт', Antakya: 'Антакия', Tarsus: 'Тарсус', Nazareth: 'Назарет', Haifa: 'Хайфа', Tiberias: 'Тверия',
  Akko: 'Ако (Акра)', Acre: 'Ако (Акра)', Jaffa: 'Яфа', 'Tel Aviv-Yafo': 'Тел Авив-Яфа', Ashkelon: 'Ашкелон', Ashdod: 'Ашдод', "Be'er Sheva": 'Беер Шева',
  Beersheba: 'Беер Шева', Aleppo: 'Халеб (Алепо)', Mosul: 'Мосул', Hillah: 'Хила', Shush: 'Шуш', Hamadan: 'Хамадан', Kavala: 'Кавала', Alexandria: 'Александрия',
  Aswan: 'Асуан', Luxor: 'Луксор', Homs: 'Хомс', Hama: 'Хама', Tripoli: 'Триполи', Byblos: 'Библос', Jbeil: 'Джубейл', Eilat: 'Ейлат', Aqaba: 'Акаба',
  Safed: 'Цфат', Nicosia: 'Никозия', Larnaca: 'Ларнака', Paphos: 'Пафос', Famagusta: 'Фамагуста', Konya: 'Коня', Antalya: 'Анталия', Selçuk: 'Селчук',
  Rhodes: 'Родос', Syracuse: 'Сиракуза', Siracusa: 'Сиракуза', 'Reggio Calabria': 'Реджо Калабрия', Pozzuoli: 'Поцуоли', Valletta: 'Валета', Ramallah: 'Рамала',
  'Al Bira': 'Ал Бира', Tehran: 'Техеран', Basra: 'Басра', Erbil: 'Ербил', Kirkuk: 'Киркук', Nineveh: 'Ниневия', Mecca: 'Мека', Medina: 'Медина',
};
// English words and exonyms inside the modern names: translated, never transliterated („Jordan River“ → „река Йордан“)
const EXO = {
  Jordan: 'Йордан', Nile: 'Нил', Euphrates: 'Ефрат', Tigris: 'Тигър', Kidron: 'Кедрон', Kishon: 'Кисон', Hinnom: 'Еном', Zarqa: 'Зарка', Arnon: 'Арнон',
  Yarmuk: 'Ярмук', Orontes: 'Оронт', Lycus: 'Лик', Litani: 'Литани', Jabbok: 'Явок', Babylon: 'Вавилон', Armenia: 'Армения', Cyrene: 'Кирена', Crete: 'Крит',
  Antioch: 'Антиохия', Laodicea: 'Лаодикия', Lystra: 'Листра', Huelva: 'Уелва', Veria: 'Бер', Veroia: 'Бер', Hermon: 'Хермон', Moriah: 'Мория', Zion: 'Сион',
  Carmel: 'Кармил', Gilboa: 'Гелвуе', Tabor: 'Тавор', Ebal: 'Гевал', Gerizim: 'Гаризим', Sinai: 'Синай', Hamath: 'Хама', Siloam: 'Силоам', Antonia: 'Антония',
  Troas: 'Троада', Egypt: 'Египет', Gihon: 'Гихон', Sharon: 'Сарон', Beqaa: 'Бекаа', Zin: 'Цин', Paran: 'Фаран', Arabia: 'Арабия', Lisan: 'Лисан', Sidon: 'Сидон',
  Galilee: 'Галилея', Negev: 'Негев', Golan: 'Голан', Suez: 'Суец', Aqaba: 'Акаба', Damascus: 'Дамаск', Pisidia: 'Писидия', Jezreel: 'Изреел', Samaria: 'Самария',
  Judea: 'Юдея', Judah: 'Юдея', Moab: 'Моав', Edom: 'Едом', Gilead: 'Галаад', Bashan: 'Васан', Lebanon: 'Ливан', Syria: 'Сирия', Iraq: 'Ирак', Iran: 'Иран',
  Turkey: 'Турция', Greece: 'Гърция', Italy: 'Италия', Israel: 'Израел', Jordan_country: 'Йордания', Persia: 'Персия', Media: 'Мидия', Asia: 'Азия',
  Mesopotamia: 'Месопотамия', Anatolia: 'Анатолия', Cappadocia: 'Кападокия', Ethiopia: 'Етиопия', Sudan: 'Судан', Libya: 'Либия', Yemen: 'Йемен', Oman: 'Оман',
  Kurdistan: 'Кюрдистан', Caucasus: 'Кавказ', Hebron: 'Хеврон', Jerusalem: 'Йерусалим', Jericho: 'Йерихон', Gaza: 'Газа', Tyre: 'Тир', Bethlehem: 'Витлеем',
  Nazareth: 'Назарет', Capernaum: 'Капернаум', Bethsaida: 'Витсаида', Patriarchs: 'патриарсите', Olives: 'Маслините',
};
const PHRASE_BG = {
  'Caesarea Maritima': 'Кесария Морска', 'Antioch on the Orontes': 'Антиохия на Оронт', 'Antioch in Pisidia': 'Писидийска Антиохия',
  'Laodicea on the Lycus': 'Лаодикия на Лик', 'Alexandria Troas': 'Александрия Троада', 'Cave of the Patriarchs': 'Пещерата на патриарсите (Махпела)',
  'Mediterranean Sea': 'Средиземно море', 'Dead Sea': 'Мъртво море', 'Red Sea': 'Червено море', 'Black Sea': 'Черно море', 'Caspian Sea': 'Каспийско море',
  'Persian Gulf': 'Персийски залив', 'Sea of Galilee': 'Галилейско езеро', 'Arabian Peninsula': 'Арабският полуостров', 'Sinai Peninsula': 'Синайският полуостров',
  'Upper Egypt': 'Горен Египет', 'Lower Egypt': 'Долен Египет', 'Nile Delta': 'делтата на Нил', 'Mount of Olives': 'Елеонският хълм', 'City of David': 'Давидовият град',
  'Temple Mount': 'Храмовият хълм', 'Gulf of Suez': 'Суецкият залив', 'Gulf of Aqaba': 'Акабският залив', 'Pool of Siloam': 'Силоамската къпалня',
  'Antonia Fortress': 'крепостта Антония', 'Gihon Spring': 'изворът Гихон', 'Sharon Plain': 'Саронската равнина', 'Jordan Valley': 'долината на Йордан',
  'Hinnom Valley': 'долината Еном', 'Kidron Valley': 'долината Кедрон', 'Beqaa Valley': 'долината Бекаа', 'Jezreel Valley': 'Изреелската долина',
  'Church of the Holy Sepulchre': 'храмът „Възкресение Христово“ (Божи гроб)', 'Adriatic and Ionian Seas': 'Адриатическо и Йонийско море',
  'Pelusiac branch of the Nile': 'Пелузийският ръкав на Нил', 'Well of Harod': 'изворът Харод (Арод)', 'hills of Ephraim': 'Ефремовите хълмове',
  'intersection of Kidron Valley and Valley of Hinnom': 'сливането на долините Кедрон и Еном',
  'Zin Desert': 'пустинята Цин', 'Wilderness of Zin': 'пустинята Цин', 'Mount Moriah': 'хълмът Мория', 'Mount Zion': 'хълмът Сион',
};
const ART = { al: 'ал', el: 'ел', ar: 'ар', as: 'ас', ash: 'аш', at: 'ат', ad: 'ад', adh: 'ад', an: 'ан', az: 'аз', ed: 'ед', edh: 'ед', en: 'ен', er: 'ер', es: 'ес', esh: 'еш', et: 'ет', ez: 'ез', ech: 'еш' };
const MTR = [['dh', 'д'], ['kh', 'х'], ['sh', 'ш'], ['ch', 'ч'], ['th', 'т'], ['ph', 'ф'], ['gh', 'г'], ['zh', 'ж'], ['ts', 'ц'], ['tz', 'ц'], ['ou', 'у'], ['oo', 'у'],
  ['ei', 'ей'], ['ey', 'ей'], ['ai', 'ай'], ['ay', 'ай'], ['ya', 'я'], ['yu', 'ю'], ['yo', 'йо'], ['ye', 'йе'],
  ['a', 'а'], ['b', 'б'], ['c', 'к'], ['d', 'д'], ['e', 'е'], ['f', 'ф'], ['g', 'г'], ['h', 'х'], ['i', 'и'], ['j', 'дж'], ['k', 'к'], ['l', 'л'], ['m', 'м'], ['n', 'н'],
  ['o', 'о'], ['p', 'п'], ['q', 'к'], ['r', 'р'], ['s', 'с'], ['t', 'т'], ['u', 'у'], ['v', 'в'], ['w', 'у'], ['x', 'кс'], ['y', 'й'], ['z', 'з'],
  ['ü', 'ю'], ['ö', 'ьо'], ['ı', 'ъ'], ['ş', 'ш'], ['ç', 'ч'], ['ğ', '']];
// one word of an Arabic / Hebrew / Turkish place name, letter by letter
function translitWord(w) {
  let low = w.toLowerCase().replace(/[ʿʾ'’‘`]/g, '').normalize('NFC');
  low = low.replace(/[âáàā]/g, 'a').replace(/[êéèē]/g, 'e').replace(/[îíìī]/g, 'i').replace(/[ôóòō]/g, 'o').replace(/[ûúùū]/g, 'u');
  low = low.replace(/([bcdfgklmnprstvz])\1/g, '$1')                 // Tell → Тел, Hammam → Хамам
    .replace(/([aeiou])w(?=[aeiou])/g, '$1v')                         // Duweir → Дувейр, Hawarah → Хавара
    .replace(/^yi/, 'i')                                              // Yizre'el → Изреел
    .replace(/(?<=[^aeiou]{0}\w{2,})([ae])h$/, '$1');                 // ta marbuta: Balatah → Балата, Nasbeh → Насбе
  let o = '';
  for (let i = 0; i < low.length;) { const t = MTR.find(([l]) => low.startsWith(l, i)); if (t) { o += t[1]; i += t[0].length; } else { o += low[i]; i++; } }
  return /^[A-ZÜÖÇŞ]/.test(w) ? o[0].toUpperCase() + o.slice(1) : o;
}
function translitName(name) {
  const words = name.split(/\s+/);
  const out = [];
  for (let i = 0; i < words.length; i++) {
    const w = words[i], art = ART[w.toLowerCase()];
    if (art && i + 1 < words.length) {                                // Arabic article: Tell es Sultan → Тел ес-Султан, El Jib → Ел-Джиб
      const next = words[++i];
      const nb = EXO[next] || translitWord(next);
      out.push((i === 1 ? art[0].toUpperCase() + art.slice(1) : art) + '-' + nb);
      continue;
    }
    out.push(w.split('-').map(x => EXO[x] || translitWord(x)).join('-'));
  }
  return out.join(' ');
}
const SIDE = { north: 'северно', south: 'южно', east: 'източно', west: 'западно', northeast: 'североизточно', northwest: 'северозападно', southeast: 'югоизточно', southwest: 'югозападно' };
const PART = { northern: 'северната', southern: 'южната', eastern: 'източната', western: 'западната', central: 'централната', northeastern: 'североизточната', northwestern: 'северозападната', southeastern: 'югоизточната', southwestern: 'югозападната' };
function modernBg(name) {
  if (!name) return null;
  name = name.trim();
  if (MODERN_BG[name]) return MODERN_BG[name];
  if (PHRASE_BG[name]) return PHRASE_BG[name];
  if (EXO[name]) return EXO[name];
  let m;
  const R = modernBg;
  if ((m = name.match(/^(western|eastern|northern|southern) cliff of (.+)$/i))) return `${{ western: 'западният', eastern: 'източният', northern: 'северният', southern: 'южният' }[m[1].toLowerCase()]} скат на ${R(m[2])}`;
  if ((m = name.match(/^(north|south|east|west|northeast|northwest|southeast|southwest) of (?:the )?(.+)$/i))) return `${SIDE[m[1].toLowerCase()]} от ${R(m[2])}`;
  if ((m = name.match(/^(northern|southern|eastern|western|central|northeastern|northwestern|southeastern|southwestern) (.+)$/i))) return `${PART[m[1].toLowerCase()]} част на ${R(m[2])}`;
  if ((m = name.match(/^the (.+)$/))) return R(m[1]);
  if ((m = name.match(/^near (?:the )?(.+)$/i))) return `близо до ${R(m[1])}`;
  if ((m = name.match(/^mouth of (?:the )?(.+?)(?: River)?$/i))) return `устието на ${R(m[1])}`;
  if ((m = name.match(/^road between (.+)$/i))) return `пътят ${R('between ' + m[1])}`;
  if ((m = name.match(/^between (.+) and (.+)$/i))) return `между ${R(m[1])} и ${R(m[2])}`;
  if ((m = name.match(/^(.+?) archaeological site in (.+)$/i))) return `археологическият обект ${R(m[1])} в ${R(m[2])}`;
  if ((m = name.match(/^(.+?) (?:on|by) the (.+)$/))) return `${R(m[1])} на ${R(m[2])}`;
  if ((m = name.match(/^(.+?) in (.+)$/))) return `${R(m[1])} в ${R(m[2])}`;
  if ((m = name.match(/^(Upper|Lower) (.+)$/))) return `${m[1] === 'Upper' ? 'Горен' : 'Долен'} ${R(m[2])}`;
  const pre = [[/^Mount (.+)$/, 'планината'], [/^Mountains? of (.+)$/, 'планината'], [/^Valley of (.+)$/, 'долината'], [/^Gulf of (.+)$/, 'заливът'],
    [/^Pool of (.+)$/, 'къпалнята'], [/^Cave of (.+)$/, 'пещерата'], [/^Lake (.+)$/, 'езерото'], [/^Sea of (.+)$/, 'морето'], [/^(?:Desert|Wilderness) of (.+)$/, 'пустинята'],
    [/^Plain of (.+)$/, 'равнината'], [/^Spring of (.+)$/, 'изворът'], [/^River (.+)$/, 'река'], [/^Island of (.+)$/, 'остров'], [/^Gate of (.+)$/, 'портата']];
  for (const [re, w] of pre) if ((m = name.match(re))) return `${w} ${R(m[1])}`;
  const post = [[/^(.+) River$/, 'река'], [/^(.+) Mountains?$/, 'планината'], [/^(.+) Valley$/, 'долината'], [/^(.+) Spring$/, 'изворът'], [/^(.+) Desert$/, 'пустинята'],
    [/^(.+) Plain$/, 'равнината'], [/^(.+) Fortress$/, 'крепостта'], [/^(.+) Gate$/, 'портата'], [/^(.+) Cave$/, 'пещерата'], [/^(.+) Island$/, 'остров'],
    [/^(.+) Peninsula$/, 'полуостров'], [/^(.+) Sea$/, 'море'], [/^(.+) Lake$/, 'езерото'], [/^(.+) Pool$/, 'къпалнята'], [/^(.+) Bay$/, 'заливът']];
  for (const [re, w] of post) if ((m = name.match(re))) return `${w} ${R(m[1])}`;
  return translitName(name);
}
for (const k of [...Object.keys(AREAS), ...Object.keys(FIX)]) if (!usedFix.has(k)) problems.push(`geo-fixes: no such place ${k}`);
// English left over in a Bulgarian modern name = an error (checked below)
const ENGLISH_LEFT = /(^|[\s-])(оф|те|ин|он|анд|бетуин|Ривер|Сеа|Мунт|Валей|Гулф|Спринг|Десерт|Плайн|Пул|Каве|Фортрес|Пенинсула|арчаеологикал|сите|сут|нортх|норт|уест|ийст|Упер|Лоуер|Сити|Таун|Вилидж|Хил)([\s-]|$)/;
for (const p of places) if (p.ms) {
  if ('mbgFix' in p) { p.mbg = p.mbgFix; delete p.mbgFix; continue; }
  // the site still carries its ancient name (Jerusalem, Ephesus): its Bulgarian name is the biblical one
  if (!MODERN_BG[p.ms] && norm(p.ms) === norm(p.en.replace(/\s+\d+$/, '')) && !/[A-Za-z]/.test(p.bg)) { p.mbg = p.bg.replace(/\s*\(.*\)$/, ''); continue; }
  const m = modernBg(p.ms); p.mbg = m === p.ms ? null : m;
}

// ---------- 2. who was there (Theographic) ----------
const tVerses = new Map(arr(JSON.parse(await readFile(join(SRC, 'theographic/verses.json'), 'utf8'))).map(v => [v.id, v.fields.osisRef]));
const tPeople = arr(JSON.parse(await readFile(join(SRC, 'theographic/people.json'), 'utf8')));
const tPlaces = arr(JSON.parse(await readFile(join(SRC, 'theographic/places.json'), 'utf8')));
const tEvents = arr(JSON.parse(await readFile(join(SRC, 'theographic/events.json'), 'utf8')));
const vref = ids => [...new Set((ids || []).map(id => veren(tVerses.get(id))).filter(x => x != null))].sort((a, b) => a - b);
// Theographic place → our place (OpenBible id in its link, else same name within 3 km)
const tPlaceMap = new Map();
let tUnlinked = 0;
for (const tp of tPlaces) {
  const f = tp.fields;
  const ob = /ancient\/(a[0-9a-f]{6})/.exec(f.openBibleUri || '')?.[1];
  let p = ob && byOpenBible.get(ob);
  if (!p && f.latitude) {
    const la = +f.latitude, lo = +f.longitude, nm = norm(f.displayTitle);
    p = places.find(q => q.lat != null && norm(q.en.replace(/\s+\d+$/, '')) === nm && Math.hypot((q.lon - lo) * COS, q.lat - la) < 0.03);
  }
  if (p) tPlaceMap.set(tp.id, p); else tUnlinked++;
}
const tPersonById = new Map(tPeople.map(p => [p.id, p]));
let visitsDropped = 0;
const personBySlug = new Map(tPeople.map(p => [p.fields.personLookup, p]));
const visits = new Map();     // person rec id → Map(placeIndex → { refs:Set, order })
function addVisit(pid, place, refs, order, personRef) {
  if (!place) return;
  if (!visits.has(pid)) visits.set(pid, new Map());
  const m = visits.get(pid);
  const v = m.get(place.i) || { refs: new Set(), order: Infinity, tes: new Set() };
  refs.forEach(r => { v.refs.add(r); v.tes.add(testament(r)); });
  if (!refs.length && personRef != null) v.tes.add(testament(personRef));   // testament of the person's own verses
  v.order = Math.min(v.order, order);
  m.set(place.i, v);
}
for (const e of tEvents) {
  const f = e.fields;
  if (!f.locations || !f.participants) continue;
  const refs = vref(f.verses);
  if (!refs.length) continue;
  // The source lists every participant with every place of a long event (Philip „in Rhodes“ because Paul sailed past it).
  // A visit counts only with evidence: a verse of the event names the place, and the person is named within two verses of it.
  for (const pid of f.participants) for (const lid of f.locations) {
    const place = tPlaceMap.get(lid);
    if (!place) continue;
    const named = new Set(vref(tPersonById.get(pid)?.fields.verses));
    const ev = refs.filter(r => place.r.includes(r) && [-2, -1, 0, 1, 2].some(d => named.has(r + d)));
    if (ev.length) addVisit(pid, place, [ev[0]], ev[0]); else visitsDropped++;
  }
}
for (const tp of tPlaces) {
  const f = tp.fields;
  if (!f.hasBeenHere) continue;
  const place = tPlaceMap.get(tp.id);
  for (const slug of f.hasBeenHere.split(',').map(s => s.trim())) {
    const person = personBySlug.get(slug);
    if (!person) { problems.push(`hasBeenHere: unknown person ${slug}`); continue; }
    const pv = new Set(vref(person.fields.verses));
    // evidence: a verse that names both the person and the place; without one the visit is left out
    const refs = vref(f.verses).filter(r => pv.has(r));
    if (refs.length) addVisit(person.id, place, [refs[0]], refs[0]); else visitsDropped++;
  }
}
// ---------- the journeys (tools/journeys.mjs): every stop is checked against the text ----------
const byEn = new Map(places.map(p => [p.en, p]));
const journeys = [], journeysOf = new Map();
const checkStops = (id0, list) => list.map(([en, ref, note]) => {
  const p = byEn.get(en), inferred = ref[0] === '~';
  const m = /^(\w+)\.(\d+)\.(\d+)$/.exec(inferred ? ref.slice(1) : ref);
  const bi = m && bookIdx.get(m[1]);
  if (!p || p.x == null) { problems.push(`journey ${id0}: no located place ${en}`); return null; }
  if (bi == null || +m[3] > (books[bi].verses[+m[2] - 1] || 0)) { problems.push(`journey ${id0}: bad reference ${ref}`); return null; }
  const id = (bi << 16) | (+m[2] << 8) | +m[3];
  if (!inferred && !p.r.includes(id)) problems.push(`journey ${id0}: ${ref} does not name ${en}`);
  if (inferred && !note) problems.push(`journey ${id0}: inferred stop ${en} needs a note`);
  return note ? [p.i, id, note] : [p.i, id];
}).filter(Boolean);
for (const j of JOURNEYS) {
  if (!GROUPS[j.g]) problems.push(`journey ${j.id}: unknown group`);
  const stops = checkStops(j.id, j.stops);
  const out = { id: j.id, g: j.g, bg: j.bg, sub: j.sub, stops };
  if (j.note) out.note = j.note;
  journeys.push(out);
  for (const slug of j.people || []) {
    const person = personBySlug.get(slug);
    if (!person) { problems.push(`journey ${j.id}: unknown person ${slug}`); continue; }
    if (!journeysOf.has(person.id)) journeysOf.set(person.id, []);
    journeysOf.get(person.id).push(out);
    if (!visits.has(person.id)) visits.set(person.id, new Map());
  }
}
for (const [slug, list] of Object.entries(EXTRA)) {
  const person = personBySlug.get(slug);
  if (!person) { problems.push(`EXTRA: unknown person ${slug}`); continue; }
  journeysOf.set(person.id, [{ stops: checkStops(slug, list) }]);
}
// visits the verse does not support although it names both (tools/journeys.mjs)
const unusedNot = new Set(NOT_THERE);
for (const [pid, m] of visits) {
  const name = tPersonById.get(pid).fields.name;
  for (const pi of [...m.keys()]) for (const k of [`${name}|*`, `${name}|${places[pi].en}`]) if (NOT_THERE.has(k)) { m.delete(pi); unusedNot.delete(k); }
}
if (unusedNot.size) console.warn('NOT_THERE without effect:', [...unusedNot].join(', '));
// Bulgarian name of a person: the Hebrew/Greek name in his verses
const people = [];
for (const [pid, m] of visits) {
  const person = tPeople.find(p => p.id === pid);
  if (!person) continue;
  const f = person.fields;
  const pv = vref(f.verses);
  // the record's slug often carries the usual name (peter_2745 is called "Simon" in the record)
  const names = [f.name, (f.personLookup || '').replace(/_\d+$/, ''), ...(f.alsoCalled || '').split(',')].map(s => s.trim()).filter(Boolean);
  const key = pv.length ? await findKey(pv.slice(0, 400), names, true) : null;
  let bg = PERSON_BG[f.personLookup] || PERSON_BG[f.name] || (key && bgName(key)) || (key && pv.length ? await verenSpelling(key, pv) : null);
  if (!bg) bg = null;
  // God and the Holy Spirit take part in many events in the source data, but a "traveller" ranking is about people
  if (/^(god|holy spirit)$/i.test(f.name) || (key && /^(H3068|H0430|G2316|G4151)/.test(key))) continue;
  const js = journeysOf.get(pid);
  // people with a written journey: exactly its stops, in its order (a place may repeat)
  const stops = js ? js.flatMap(j => j.stops).filter((s, i, a) => !i || a[i - 1][0] !== s[0]).map((s, i) => [s[0], s[1], i])
    : [...m].map(([pi, v]) => [pi, v.refs.size ? Math.min(...v.refs) : null, v.order]).sort((a, b) => a[2] - b[2] || (a[1] ?? 1e12) - (b[1] ?? 1e12));
  let ot = 0, nt = 0;
  const distinct = new Map(stops.map(s => [s[0], s[1]]));
  if (!distinct.size) continue;
  for (const r of distinct.values()) if (testament(r) === 'OT') ot++; else nt++;
  people.push({ en: f.name, aka: f.alsoCalled || '', bg, key, ot, nt, n: distinct.size, stops, first: pv[0], j: js?.map(j => j.id).filter(Boolean) });
}
people.sort((a, b) => b.n - a.n || a.en.localeCompare(b.en));
const missingBgPeople = people.filter(p => !p.bg);
// keep people with a Bulgarian name (from the original); the rest are reported
const outPeople = people.filter(p => p.bg).map((p, i) => ({ i, bg: p.bg, en: p.en, key: p.key, ot: p.ot, nt: p.nt, n: p.n, stops: p.stops.map(([pi, r, o], j) => [pi, r, j]), first: p.first, ...(p.j?.length ? { j: p.j } : {}) }));
// the same Bulgarian name for different people: mark each with the verse where he/she first appears
const dupBg = new Map();
for (const p of outPeople) dupBg.set(p.bg, (dupBg.get(p.bg) || 0) + 1);
for (const p of outPeople) if (dupBg.get(p.bg) > 1 && p.first != null) { const b = books[p.first >>> 16]; p.where = `${b.abbr || b.name} ${(p.first >>> 8) & 255}:${p.first & 255}`; }
for (const p of outPeople) for (const pi of new Set(p.stops.map(s => s[0]))) (places[pi].who || (places[pi].who = [])).push(p.i);

// ---------- 2b. family tree (tools/tree.mjs) ----------
const NUMW = { един: 1, една: 1, два: 2, две: 2, три: 3, четири: 4, пет: 5, шест: 6, седем: 7, осем: 8, девет: 9, десет: 10, единадесет: 11, дванадесет: 12, тринадесет: 13, четиринадесет: 14, петнадесет: 15,
  шестнадесет: 16, седемнадесет: 17, осемнадесет: 18, деветнадесет: 19, двадесет: 20, тридесет: 30, четиридесет: 40, петдесет: 50, шестдесет: 60, седемдесет: 70, осемдесет: 80, деветдесет: 90, сто: 100, двеста: 200, триста: 300,
  четиристотин: 400, петстотин: 500, шестстотин: 600, седемстотин: 700, осемстотин: 800, деветстотин: 900, стогодишен: 100, деветдесетгодишната: 90 };
// every number written in words in a verse: „сто тридесет и две“ → 132
async function numberIn(id) {
  const bi = id >>> 16, c = (id >>> 8) & 255, v = id & 255;
  const t = JSON.parse(await readFile(join(APP, `data/veren/${books[bi].code}/${c}.json`), 'utf8')).v.find(x => x.n === v);
  const out = []; let cur = 0, last = Infinity;
  const words = tokenize(verseText(t.s)).map(x => x.w.toLowerCase());
  for (const w of [...words, '']) {
    const n = NUMW[w];
    if (n && n < last) { cur += n; last = n >= 100 ? 100 : n >= 20 ? 10 : 1; } else if (n) { out.push(cur); cur = n; last = n >= 100 ? 100 : n >= 20 ? 10 : 1; } else if (w !== 'и' && cur) { out.push(cur); cur = 0; last = Infinity; }
  }
  return out;
}
// the capitalised words of the person's own verses, with how often each stands there
async function namesInVerses(ids) {
  const count = new Map();
  for (const id of ids.slice(0, 60)) {
    const bi = id >>> 16, c = (id >>> 8) & 255, v = id & 255, ck = `${bi}.${c}`;
    if (!textCache.has(ck)) textCache.set(ck, JSON.parse(await readFile(join(APP, `data/veren/${books[bi].code}/${c}.json`), 'utf8')));
    const vv = textCache.get(ck).v.find(x => x.n === v);
    if (vv) for (const w of new Set(tokenize(verseText(vv.s)).map(t => t.w).filter(w => /^[А-Я]/.test(w) && w.length > 1))) count.set(w, (count.get(w) || 0) + 1);
  }
  return count;
}
const { tree, keep: treeKeep, gone: treeGone, report: treeReport } = await buildTree({ tPeople, vref, findKey, bgName, namesInVerses, distance, PERSON_BG, books, problems, numberIn });
if (process.env.TREE_DUMP) await writeFile(process.env.TREE_DUMP, JSON.stringify(treeKeep.map((k, i) => ({ i, s: k.s, key: k.key, verses: k.verses, ...tree.people[i] }))));

// ---------- 3. world map (Natural Earth, simplified) ----------
function simplify(pts, tol) {
  if (pts.length < 4) return pts;
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    let md = 0, mi = -1;
    const [ax, ay] = pts[a], [bx, by] = pts[b], dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1e-9;
    for (let i = a + 1; i < b; i++) { const d = Math.abs(dy * pts[i][0] - dx * pts[i][1] + bx * ay - by * ax) / L; if (d > md) { md = d; mi = i; } }
    if (md > tol) { keep[mi] = 1; stack.push([a, mi], [mi, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}
const M = 4; // margin (degrees) for clipping by bounding box
const nearBox = ring => ring.some(([lo, la]) => lo > BB.lon0 - M && lo < BB.lon1 + M && la > BB.lat0 - M && la < BB.lat1 + M);
const LEVANT = ring => ring.some(([lo, la]) => lo > 32 && lo < 39 && la > 28.5 && la < 34.5);
function pathOf(polys, tol0, closed = true) {
  let d = '';
  for (const poly of polys) for (const ring of poly) {
    if (!nearBox(ring)) continue;
    const tol = LEVANT(ring) ? tol0 : tol0 * 5;
    const rr = LEVANT(ring) ? r2 : r1;
    const raw = ring.map(([lo, la]) => [rr(px(lo)), rr(py(la))]);
    let pts;
    if (closed) {
      // a closed ring starts and ends on the same point: split it at the farthest point, simplify both halves
      let far = 1, fd = -1;
      raw.forEach((p, i) => { const d = Math.hypot(p[0] - raw[0][0], p[1] - raw[0][1]); if (d > fd) { fd = d; far = i; } });
      pts = [...simplify(raw.slice(0, far + 1), tol).slice(0, -1), ...simplify(raw.slice(far), tol)];
    } else pts = simplify(raw, tol);
    if (pts.length < (closed ? 3 : 2)) continue;
    d += 'M' + pts.map(p => p.join(',')).join('L') + (closed ? 'Z' : '');
  }
  return d;
}
const land = JSON.parse(await readFile(join(SRC, 'naturalearth/ne_50m_land.geojson'), 'utf8'));
const lakes = JSON.parse(await readFile(join(SRC, 'naturalearth/ne_50m_lakes.geojson'), 'utf8'));
const rivers = JSON.parse(await readFile(join(SRC, 'naturalearth/ne_50m_rivers_lake_centerlines.geojson'), 'utf8'));
const countries = [];
for (const f of NE50.features) {
  const d = pathOf(polysOf(f.geometry), 0.04);
  if (!d) continue;
  const a3 = a3of(f);
  const bg = a3 === 'PSX' ? 'Палестина' : COUNTRY_BG[a3];
  if (!bg) { problems.push(`no Bulgarian name for country on the map: ${a3} ${f.properties.NAME}`); continue; }
  countries.push({ a3, bg, d });
}
const RIVER_BG = { Nile: 'Нил', Euphrates: 'Ефрат', Tigris: 'Тигър', Jordan: 'Йордан', Orontes: 'Оронт', Danube: 'Дунав', Kura: 'Кура', Araks: 'Аракс' };
const world = {
  w: W, h: H, proj: { ...BB, k: K, cos: COS },
  land: land.features.map(f => pathOf(polysOf(f.geometry), 0.08)).join(''),
  countries,
  lakes: lakes.features.map(f => pathOf(polysOf(f.geometry), 0.03)).filter(Boolean).join(''),
  rivers: rivers.features.map(f => {
    const g = f.geometry, lines = g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : [];
    const d = pathOf(lines.map(l => [l]), 0.04, false);
    return d ? { d, bg: RIVER_BG[f.properties.name] || null } : null;
  }).filter(Boolean),
};

// ---------- self-checks ----------
for (const p of places) {
  if (p.x == null && p.c !== 0 && p.lon == null) problems.push(`confidence without point: ${p.en}`);
  for (const r of p.r) { const b = books[r >>> 16], c = (r >>> 8) & 255, v = r & 255; if (!b || c > b.chapters || v > b.verses[c - 1]) problems.push(`bad ref in ${p.en}`); }
  if (/[A-Za-z]/.test(p.bg) && !PLACE_BG[p.en]) { /* name not yet in Bulgarian – listed in the report */ }
}
const latinNames = places.filter(p => /[A-Za-z]/.test(p.bg));
for (const p of places) {
  if (p.mbg && ENGLISH_LEFT.test(p.mbg)) problems.push(`English left in the modern name: ${p.ms} → ${p.mbg}`);
  if (p.mbg && /[A-Za-z]/.test(p.mbg)) problems.push(`Latin letters in the modern name: ${p.ms} → ${p.mbg}`);
  for (const f of ['bg', 'mbg']) { const v = p[f] || ''; if ((v.match(/\(/g) || []).length !== (v.match(/\)/g) || []).length) problems.push(`unbalanced brackets: ${p.en} ${f} = ${v}`); }
}
for (const p of latinNames) problems.push(`place without a Bulgarian name: ${p.en}`);
// a place label must be a name: no Latin letters, no adjective („Ликийския“), no people's name („халдейци“), not 1–2 letters
const OK_LOWER = /^(нос|кулата|портата|възвишенията|проходът|пустинята|пътят|морето|дъбът|река|потокът|планината|хълмът|улицата|долината|отвъд|юг|„)/;
for (const p of places) {
  const first = p.bg.split(' ')[0];
  if (p.bg.length <= 1 || (p.bg.length === 2 && !(p.key && /^[А-Я]/.test(p.bg)))) problems.push(`place label too short: ${p.en} = ${p.bg}`);   // Ар, Ур, Уз are real names
  else if (/^[а-я]/.test(p.bg) && !OK_LOWER.test(p.bg)) problems.push(`place label not a name: ${p.en} = ${p.bg}`);
  else if (/(ски|ска|ско|ския|ският|ската|ското|ските|ци)$/.test(first) && p.bg === first) problems.push(`place label is an adjective/people: ${p.en} = ${p.bg}`);
}
// ---------- which person or place a name stands for (tools/names.mjs) ----------
const { names, report: namesReport, conflicts } = await buildNames({ APP, lex, books, places, tree, treeKeep, tPeople: tPeople.filter(p => !treeGone.has(p.fields.personLookup)), vref, bgName, problems });
if (process.env.NAMES_DEBUG) console.log(conflicts.join('\n'));
if (problems.length) { console.error([...new Set(problems)].slice(0, 80).join('\n')); throw new Error(`${new Set(problems).size} problems`); }

// ---------- write ----------
await mkdir(OUT, { recursive: true });
const placesOut = { types: typeList.map(t => TYPE_BG[t]), places: places.map(({ lon, lat, ob, ...p }) => p) };
const files = { 'places.json': placesOut, 'world.json': world, 'people.json': outPeople, 'journeys.json': { groups: GROUPS, journeys }, 'tree.json': tree, 'names.json': names };
const hash = createHash('sha1');
for (const [f, data] of Object.entries(files)) { const s = JSON.stringify(data); hash.update(s); await writeFile(join(OUT, f), s); }
const swFile = join(APP, 'sw.js');
const sw = await readFile(swFile, 'utf8');
const ver = 'build-' + createHash('sha1').update(sw.match(/const VERSION = '([^']+)'/)[1]).update(hash.digest('hex')).digest('hex').slice(0, 10);
await writeFile(swFile, sw.replace(/const VERSION = '[^']+'/, `const VERSION = '${ver}'`));

const top = (list, f) => list.slice(0, 25).map(f).join(' · ');
if (process.argv.includes('--report')) {
  console.log('LATIN NAMES (by mentions):', top([...latinNames].sort((a, b) => b.r.length - a.r.length), p => `${p.en} ${p.r.length}`));
  console.log('PEOPLE WITHOUT BG NAME:', top(missingBgPeople, p => `${p.en} ${p.n}`));
  console.log('TRAVELLERS:', top(outPeople, p => `${p.bg}${p.where ? ' [' + p.where + ']' : ''}=${p.en} ${p.stops.length}`));
  console.log('SAMPLE:', ['Bethel 1', 'Jerusalem', 'Capernaum', 'Ur', 'Nineveh', 'Tarshish 1', 'Ephesus', 'Babylon', 'Mount Sinai'].map(n => { const p = places.find(q => q.en === n); return p ? `${p.bg} → ${p.ms || '?'} (${p.mbg || ''}) ${p.co || ''} c${p.c}` : n + ' ?'; }).join(' | '));
}
console.log({
  places: places.length, withPoint: places.filter(p => p.x != null).length, noLocation: noPoint, noOriginalWord: noKey, latinNames: latinNames.length,
  refsDropped, refsMoved, theographicPlacesUnlinked: tUnlinked, travellers: outPeople.length, travellersWithoutBgName: missingBgPeople.length, visitsDropped, journeys: journeys.length, tree: treeReport, names: namesReport, areas: places.filter(p => p.area).length,
  countries: countries.length, bytes: Object.fromEntries(Object.entries(files).map(([f, d]) => [f, JSON.stringify(d).length])), sw: ver,
});
