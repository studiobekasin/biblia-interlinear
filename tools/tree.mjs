// „Родословие“: who is whose child, and how old the parent was when the child was born.
// Family links: Theographic Bible Metadata (CC BY-SA 4.0), corrected below where the text says otherwise.
// Ages: written by hand from the verses named beside them. Nothing is guessed: where the Bible gives no age, there is none.
// The builder reads every number back from the Veren text of its verse and stops if it is not there.

// parent's age stated in the text: child, parent, age, verse, note
export const AGES = [
  ['seth_2504', 'adam_78', 130, 'Gen.5.3'], ['enos_1193', 'seth_2504', 105, 'Gen.5.6'], ['cainan_534', 'enos_1193', 90, 'Gen.5.9'], ['mahalaleel_1885', 'cainan_534', 70, 'Gen.5.12'],
  ['jared_730', 'mahalaleel_1885', 65, 'Gen.5.15'], ['enoch_1192', 'jared_730', 162, 'Gen.5.18'], ['methuselah_2042', 'enoch_1192', 65, 'Gen.5.21'], ['lamech_1809', 'methuselah_2042', 187, 'Gen.5.25'],
  ['noah_2210', 'lamech_1809', 182, 'Gen.5.28'],
  ['shem_2613', 'noah_2210', 500, 'Gen.5.32', 'Бит. 5:32 дава една възраст за тримата братя. По Бит. 11:10 Сим е бил на 100 години две години след потопа – тогава Ной е бил на около 502, когато Сим се е родил.'],
  ['ham_1359', 'noah_2210', 500, 'Gen.5.32', 'Една възраст за тримата братя – не е казано, че са близнаци.'], ['japheth_726', 'noah_2210', 500, 'Gen.5.32', 'Една възраст за тримата братя – не е казано, че са близнаци.'],
  ['arphaxad_312', 'shem_2613', 100, 'Gen.11.10'], ['salah_2455', 'arphaxad_312', 35, 'Gen.11.12'], ['eber_1030', 'salah_2455', 30, 'Gen.11.14'], ['peleg_2308', 'eber_1030', 34, 'Gen.11.16'], ['reu_2428', 'peleg_2308', 30, 'Gen.11.18'],
  ['serug_2503', 'reu_2428', 32, 'Gen.11.20'], ['nahor_2142', 'serug_2503', 30, 'Gen.11.22'], ['terah_2841', 'nahor_2142', 29, 'Gen.11.24'],
  ['abraham_58', 'terah_2841', 70, 'Gen.11.26', 'Една възраст за тримата братя. По Бит. 11:32; 12:4 и Деян. 7:4 Авраам може да е роден, когато Тара е бил на 130.'],
  ['nahor_2143', 'terah_2841', 70, 'Gen.11.26', 'Една възраст за тримата братя.'], ['haran_1407', 'terah_2841', 70, 'Gen.11.26', 'Една възраст за тримата братя.'],
  ['ishmael_630', 'abraham_58', 86, 'Gen.16.16'], ['isaac_616', 'abraham_58', 100, 'Gen.21.5'], ['isaac_616', 'sarah_2473', 90, 'Gen.17.17'],
  ['esau_1216', 'isaac_616', 60, 'Gen.25.26'], ['israel_682', 'isaac_616', 60, 'Gen.25.26'],
  ['segub_2484', 'hezron_1520', 60, '1Ch.2.21', 'На 60 години Есрон се оженил за майката; синът се е родил след това.'],
];
// parent's age that follows from the text by simple counting (shown with ≈)
export const COUNTED = [
  ['joseph_1710', 'israel_682', 91, 'Gen.47.9', 'Изчислено: Йосиф е на 30 години, когато застава пред фараона (Бит. 41:46), след 7 плодородни и 2 гладни години (Бит. 45:6) е на 39, а Яков тогава е на 130 (Бит. 47:9).'],
];
// kings of Judah: age at accession and years of reign, each from its verse → the father's age at the birth
export const KINGS = [
  ['jehoshaphat_808', 35, 25, '1Ki.22.42'], ['jehoram_803', 32, 8, '2Ki.8.17'], ['ahaziah_121', 22, 1, '2Ki.8.26'], ['joash_1632', 7, 40, '2Ki.11.21', 6], ['amaziah_214', 25, 29, '2Ki.14.2'], ['uzziah_375', 16, 52, '2Ki.15.2'],
  ['jotham_1735', 25, 16, '2Ki.15.33'], ['ahaz_118', 20, 16, '2Ki.16.2'], ['hezekiah_1512', 25, 29, '2Ki.18.2'], ['manasseh_1930', 12, 55, '2Ki.21.1'], ['amon_236', 22, 2, '2Ki.21.19'], ['josiah_1730', 8, 31, '2Ki.22.1'],
  ['jehoahaz_2516', 23, 0, '2Ki.23.31'], ['jehoiakim_1085', 25, 11, '2Ki.23.36'], ['jehoiachin_791', 18, 0, '2Ki.24.8'],
];
export const LIFE = { adam_78: [930, 'Gen.5.5'], seth_2504: [912, 'Gen.5.8'], enos_1193: [905, 'Gen.5.11'], cainan_534: [910, 'Gen.5.14'], mahalaleel_1885: [895, 'Gen.5.17'], jared_730: [962, 'Gen.5.20'],
  enoch_1192: [365, 'Gen.5.23', 'Бог го взе (Бит. 5:24)'], methuselah_2042: [969, 'Gen.5.27'], lamech_1809: [777, 'Gen.5.31'], noah_2210: [950, 'Gen.9.29'],
  shem_2613: [600, 'Gen.11.11', '100 + 500'], arphaxad_312: [438, 'Gen.11.13', '35 + 403'], salah_2455: [433, 'Gen.11.15', '30 + 403'], eber_1030: [464, 'Gen.11.17', '34 + 430'], peleg_2308: [239, 'Gen.11.19', '30 + 209'],
  reu_2428: [239, 'Gen.11.21', '32 + 207'], serug_2503: [230, 'Gen.11.23', '30 + 200'], nahor_2142: [148, 'Gen.11.25', '29 + 119'], terah_2841: [205, 'Gen.11.32'], abraham_58: [175, 'Gen.25.7'], sarah_2473: [127, 'Gen.23.1'],
  ishmael_630: [137, 'Gen.25.17'], isaac_616: [180, 'Gen.35.28'], israel_682: [147, 'Gen.47.28'], joseph_1710: [110, 'Gen.50.26'], levi_1820: [137, 'Exo.6.16'], kohath_1790: [133, 'Exo.6.18'], amram_242: [137, 'Exo.6.20'],
  aaron_1: [123, 'Num.33.39'], moses_2108: [120, 'Deu.34.7'], joshua_1727: [110, 'Jos.24.29'], eli_1072: [98, '1Sa.4.15'], david_994: [70, '2Sa.5.4', '30 + 40'] };

// corrections to the source: child → father (null = remove), with the reason shown in the app
const FATHER = {
  adam_78: [null], salah_2455: ['arphaxad_312', 'Лк. 3:36 (по Септуагинта) поставя между Арфаксад и Сала още един Каинан; Бит. 11:12 – не.'],
  mary_1938: [null, 'Бащата на Мария не е назован. Някои виждат в Лк. 3 нейния род, но текстът говори за Йосиф.'], herod_1505: [null], philip_2345: [null], philip_2346: [null],
};
const NOTES = {
  jesus_905: 'Роден от Мария чрез Светия Дух (Мт. 1:18–25; Лк. 1:35). Йосиф е баща по закон: „както мислеха, син на Йосиф“ (Лк. 3:23).',
  joseph_1715: 'Мт. 1:16 нарича баща му Яков, а Лк. 3:23 – Илий. Предложени са различни обяснения; тук е редът на Матей.',
  zerubbabel_3054: '1 Лет. 3:19 го нарича син на Федая, а Ездра 3:2 и Мт. 1:12 – син на Салатиил.',
  jehoram_803: 'Мт. 1:8 прескача след него трима царе (Охозия, Йоас, Амасия).',
};
// names checked by hand in the verse
const BY_SLUG = {
  shavsha_2493: 'Сарая (Суса)', anamim_253: 'анамимите', jonas_1687: 'Йона', arkite_308: 'арукейците', arvadite_316: 'арвадците', amorite_237: 'аморейците', jebusite_748: 'евусейците', girgasite_1322: 'гергесейците', hivite_1534: 'евейците', sinite_2755: 'асенейците', zemarite_3036: 'цемарейците', hamathite_1361: 'аматейците', ludim_1835: 'лудимите', garmite_1280: 'Кеила, гармиецът', jahzerah_707: 'Язир', timaeus_2858: 'Тимей', daughter_of_machir_986: 'дъщерята на Махир', daughter_of_meshullam_987: 'дъщерята на Месулам', daughter_of_pharaoh_988: 'дъщерята на фараона', daughter_of_pharaoh_989: 'дъщерята на фараона (жена на Соломон)', daughter_of_putiel_990: 'дъщерята на Футиил', daughter_of_shuah_993: 'дъщерята на Суя', eldaah_1057: 'Елдага', dodavah_1019: 'Додо', jose_1709: 'Иисус (Лк. 3:29)', manasseh_1929: 'Мойсей (Съд. 18:30)', gesham_1306: 'Гисан', the_giant_in_gath_2848: 'Рафа', hadar_1341: 'Адад', hazo_1468: 'Азав', hodaiah_1539: 'Одая', ira_609: 'Ирас', jaalam_662: 'Еглом', jahaziah_695: 'Яазия', tikvah_2856: 'Текуй', tikvah_2855: 'Текуя', james_717: 'Яков (Зеведеев)', james_718: 'Яков (Алфеев)', alphaeus_192: 'Алфей', alphaeus_193: 'Алфей', hothan_1563: 'Хотам', jehizkiah_781: 'Езекия', joanna_1628: 'Йоанан', jonan_1690: 'Йоанам', joseph_1718: 'Йосех', joses_1721: 'Йосиф (брат на Иисус)', nun_2214: 'Навий', judas_1760: 'Юда Искариотски', simon_2750: 'Симон (баща на Юда Искариотски)', lebbaeus_1815: 'Тадей', 'lo-ammi_1827': 'Ло Амми', 'lo-ruhamah_1829': 'Ло Рухама', man_of_great_stature_1924: 'мъжът с висок ръст (син на Рафа)', semei_2488: 'Семеин', gadi_1266: 'Гадий', reu_2428: 'Рагав', shaaph_2506: 'Сагаф', shaaph_2507: 'Сагаф', shamed_2532: 'Самер', shechem_2590: 'Тихем', jehoiada_795: 'Йодай', ahasuerus_117: 'Асуир', ezra_1244: 'Езра', ezra_1245: 'Ездра', son_of_abinadab_2763: 'синът на Авинадав', son_of_dekar_2764: 'синът на Декер', son_of_geber_2765: 'синът на Гевер', son_of_hesed_2766: 'синът на Есед', son_of_hur_2767: 'синът на Ор', son_of_joiada_2768: 'синът на Йодай', sons_of_jashen_2769: 'синовете на Ясон', hasrah_1414: 'Арас', harhaiah_1413: 'Арахия', zemira_3037: 'Зерима', zereth_3050: 'Сетер', aholah_169: 'Оола', mother_of_aholah_and_aholibah_2109: 'майката на Оола и Оолива', daughter_of_herodias_983: 'дъщерята на Иродиада', herodias_1507: 'Иродиада', eunice_1228: 'Евникия', lois_1828: 'Лоида', ephah_1198: 'Гефа (наложница)', sister_of_tahpenes_2759: 'сестрата на Тахпенеса', jehudijah_824: 'юдейката (1 Лет. 4:18)', mother_of_lemuel_2110: 'майката на цар Лемуил', concubine_the_aramitess_954: 'арамейската наложница', canaanitish_woman_915: 'ханаанката', wife_of_simon_2943: 'жената на Симон (Петър)', vashti_2937: 'Астин', herod_1505: 'Ирод Антипа', esau_1216: 'Исав', joshua_1727: 'Иисус Навин', james_719: 'Яков (брат на Иисус)', simon_2747: 'Симон (брат на Иисус)', jude_1756: 'Юда (брат на Иисус)', machi_1876: 'Махний', bukki_522: 'Вуний',
};
const ALIAS = { israel_682: ['Jacob'] };   // names the source leaves out
const BG = { Israel: 'Яков (Израил)', Jesus: 'Иисус' };

export async function buildTree({ tPeople, vref, findKey, bgName, namesInVerses, distance, PERSON_BG, books, problems, numberIn }) {
  const slugOf = p => p.fields.personLookup;
  const bySlug = new Map(tPeople.map(p => [slugOf(p), p])), byId = new Map(tPeople.map(p => [p.id, p]));
  const need = s => { if (!bySlug.has(s)) problems.push(`tree: unknown person ${s}`); return s; };
  const ref = r => { const m = /^(\w+)\.(\d+)\.(\d+)$/.exec(r); const bi = books.findIndex(b => b.code === m[1]); if (bi < 0 || +m[3] > (books[bi].verses[+m[2] - 1] || 0)) problems.push(`tree: bad reference ${r}`); return (bi << 16) | (+m[2] << 8) | +m[3]; };
  const refText = id => (id == null ? '–' : `${books[id >>> 16].code}.${(id >>> 8) & 255}.${id & 255}`);
  const father = new Map(), mother = new Map(), wives = new Map(), notes = new Map(Object.entries(NOTES));
  for (const p of tPeople) {
    const s = slugOf(p), f = p.fields;
    const fa = byId.get(f.father?.[0]), mo = byId.get(f.mother?.[0]);
    if (fa) father.set(s, slugOf(fa));
    if (mo) mother.set(s, slugOf(mo));
    for (const w of f.partners || []) { const o = byId.get(w); if (o) { if (!wives.has(s)) wives.set(s, new Set()); wives.get(s).add(slugOf(o)); } }
  }
  for (const [s, [f, why]] of Object.entries(FATHER)) { need(s); if (f) father.set(s, need(f)); else father.delete(s); if (why) notes.set(s, why); }
  // a loop would make the drawing endless
  for (const s of father.keys()) { const seen = new Set([s]); for (let x = father.get(s); x; x = father.get(x)) { if (seen.has(x)) { problems.push(`tree: ${s} is his own ancestor`); break; } seen.add(x); } }

  const inTree = new Set([...father].flat().concat([...mother].flat()));
  for (const s of [...inTree]) for (const w of wives.get(s) || []) inTree.add(w);
  const verses = new Map([...inTree].map(s => [s, vref(bySlug.get(s).fields.verses)]));
  const people = [], at = new Map();
  let noName = 0;
  const doubtful = [];
  for (const s of inTree) {
    const f = bySlug.get(s).fields, pv = verses.get(s);
    if (/^(god|holy_spirit)_/.test(s)) continue;
    const names = [f.name, s.replace(/_\d+$/, ''), ...(f.alsoCalled || '').split(',')].map(x => x.trim()).filter(Boolean);
    const key = pv.length ? await findKey(pv.slice(0, 200), names, true) : null;
    // the spelling of the person's own verses that is closest to the name; the lexicon only when it is as close
    let bg = BY_SLUG[s] || BG[f.name] || PERSON_BG[f.name];
    if (!bg) {
      const aka = names.slice(2).filter(n => !/\s/.test(n));
      const cand = [...await namesInVerses(pv)].map(([w, n]) => ({ w, d: distance(f.name, w) - 0.12 * n / Math.min(60, pv.length || 1), raw: distance(f.name, w) }));
      const lx = key && bgName(key);
      if (lx && !/[A-Za-z]/.test(lx)) cand.push({ w: lx, raw: distance(f.name, lx), d: distance(f.name, lx) - 0.1 });
      cand.sort((a, b) => a.d - b.d);
      if (cand[0]?.raw <= 0.34) { bg = cand[0].w; if (process.env.TREE_DEBUG && cand[0].raw > 0.17) doubtful.push(`~ ${f.name}=${bg} ${refText(pv[0])}`); }
      else if (lx && key && distance(f.name, lx) < 1) bg = lx;                       // the exact Hebrew/Greek word stands in the verse
      else doubtful.push(`${s} ${f.name}${aka.length ? '/' + aka.join('/') : ''} ${refText(pv[0])} [${cand.slice(0, 3).map(c => c.w + ' ' + c.raw.toFixed(2)).join(', ')}]`);
    }
    if (!bg) noName++;
    at.set(s, people.length);
    people.push({ s, key, bg, en: f.name, sx: f.gender === 'Female' ? 'f' : 'm', r: pv[0] ?? null, n: pv.length });
  }
  const i = s => (s != null && at.has(s) ? at.get(s) : null);
  for (const p of people) {
    const f = father.get(p.s), m = mother.get(p.s);
    if (i(f) != null) {
      p.f = i(f);
      const own = verses.get(p.s), fs = new Set(verses.get(f));
      const both = own.find(r => fs.has(r));                                // the verse that names father and child
      // „and again she bore his brother Abel“ (4:2) says it earlier than the verse that names both (4:25)
      p.fr = both != null && own[0] >> 8 === both >> 8 ? own[0] : both ?? own[0] ?? null;
    }
    if (i(m) != null) p.m = i(m);
    const w = [...(wives.get(p.s) || [])].map(i).filter(x => x != null);
    if (w.length) p.w = w;
    if (notes.has(p.s)) p.note = notes.get(p.s);
  }
  // ages
  const setAge = (child, parent, age, r, note, counted) => {
    need(child); need(parent);
    const c = people[i(child)], par = i(parent);
    if (!c || (c.f !== par && c.m !== par)) { problems.push(`tree: ${parent} is not a parent of ${child}`); return; }
    c[c.f === par ? 'fa' : 'ma'] = [age, ref(r), counted ? 1 : 0, ...(note ? [note] : [])];
  };
  const check = async (r, n) => { if (!(await numberIn(ref(r))).includes(n)) problems.push(`tree: the text of ${r} has no number ${n} (${(await numberIn(ref(r))).join(', ')})`); };
  for (const [c, p, n, r, note] of AGES) { await check(r, n); setAge(c, p, n, r, note); }
  for (const [c, p, n, r, note] of COUNTED) setAge(c, p, n, r, note, true);
  const K = new Map(KINGS.map(k => [k[0], k]));
  for (const [s, acc, reign, r, gap = 0] of KINGS) {
    await check(r, acc);
    const dad = K.get(father.get(s));
    if (!dad) continue;
    // Jehoiakim follows his brother (3 months); Joash came to the throne six years after his father's death
    const at0 = dad[1] + dad[2] - (acc - gap);
    setAge(s, dad[0], at0, r, `Изчислено: бащата се възцарява на ${dad[1]} и царува ${dad[2]} г., а синът се възцарява на ${acc}${gap ? ` – ${gap} години след смъртта на баща си` : ''}. Приблизително: годините на царуване са закръглени, а баща и син понякога са царували едновременно.`, true);
  }
  for (const [s, [n, r, note]] of Object.entries(LIFE)) { need(s); if (!note || !/\+/.test(note)) await check(r, n); const p = people[i(s)]; if (p) p.l = [n, ref(r), ...(note ? [note] : [])]; else problems.push(`tree: ${s} (lifespan) is not in the tree`); }
  if (process.env.TREE_DEBUG) console.log(doubtful.join('\n'));
  const keep = people.map(p => { const f = bySlug.get(p.s).fields; return { s: p.s, verses: verses.get(p.s), key: p.key, names: [f.name, p.s.replace(/_\d+$/, '').replace(/_/g, ' '), ...(f.alsoCalled || '').split(','), ...(ALIAS[p.s] || [])].map(x => x.trim()).filter(Boolean) }; });
  for (const p of people) { delete p.key; if (!p.bg) p.bg = p.en; delete p.s; }
  const line = []; for (let x = i('jesus_905'); x != null; x = people[x].f) line.unshift(x);
  const start = Object.fromEntries(Object.entries({ adam: 'adam_78', noah: 'noah_2210', abraham: 'abraham_58', jacob: 'israel_682', levi: 'levi_1820', david: 'david_994', solomon: 'solomon_2762', jesus: 'jesus_905' }).map(([k, s]) => [k, i(need(s))]));
  if (line[0] !== start.adam) problems.push('tree: the line of Jesus does not reach Adam');
  return { keep, tree: { people, line, start }, report: { people: people.length, withFather: people.filter(p => p.f != null).length, withAge: people.filter(p => p.fa || p.ma).length, noBulgarianName: noName, line: line.length } };
}
