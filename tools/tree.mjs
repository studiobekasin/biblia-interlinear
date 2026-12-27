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
  ['abraham_58', 'terah_2841', 70, 'Gen.11.26', 'Бит. 11:26 го казва направо: Тара е бил на 70 години. Възрастта е дадена заедно за тримата братя.'],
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

// ---------- corrections to the source ----------
// Every one was read in the Veren text of the verses named here (and compared with STEPBible TIPNR, CC BY 4.0).
// people the source leaves out or mixes with somebody else: slug → English name, Bulgarian name, sex, verses
const NEW = {
  deuel_9001: ['Deuel', 'Деуил', 'm', ['Num.1.14', 'Num.2.14', 'Num.7.42', 'Num.7.47', 'Num.10.20']],
  eshek_9002: ['Eshek', 'Исек', 'm', ['1Ch.8.39']],
  'obed-edom_9003': ['Obed-edom', 'Овид-Едом', 'm', ['1Ch.15.18', '1Ch.15.21', '1Ch.15.24', '1Ch.16.5', '1Ch.16.38', '1Ch.26.4', '1Ch.26.8', '1Ch.26.15']],
  jahath_9004: ['Jahath', 'Яат', 'm', ['1Ch.6.20', '1Ch.6.43']],
  mareshah_9005: ['Mareshah', 'Мариса', 'm', ['1Ch.2.42']],
  ahasuerus_9006: ['Ahasuerus', 'Асуир (баща на Дарий)', 'm', ['Dan.9.1']],
  judith_9007: ['Judith', 'Юдита', 'f', ['Gen.26.34']],
  rosh_9008: ['Rosh', 'Рос', 'm', ['Gen.46.21']],
  shelomith_9009: ['Shelomith', 'Селомит', 'm', ['1Ch.23.9']], haziel_9010: ['Haziel', 'Азиил', 'm', ['1Ch.23.9']], haran_9011: ['Haran', 'Аран', 'm', ['1Ch.23.9']],
  zabdiel_9012: ['Zabdiel', 'Завдиил', 'm', ['Neh.11.14']], haggedolim_9013: ['Haggedolim', 'Гедолим', 'm', ['Neh.11.14']],
};
// one person under two entries: the second entry goes into the first
const SAME = {
  jerubbesheth_881: 'gideon_1314', abimelech_42: 'abimelech_41',        // 2Sa 11:21 = Jdg 9
  manasseh_1929: 'moses_2108', gershom_1303: 'gershom_1302',            // Jdg 18:30
  jozadak_1747: 'josedech_815', jeshua_899: 'joshua_893',               // Ezr 10:18
  asaph_331: 'asaph_330', jeduthun_762: 'jeduthun_1224',                // 1Ch 9:15-16
  zibeon_3061: 'zibeon_3062', anah_247: 'anah_249',                     // Gen 36:2, 24
};
// not people: a place (1Ch 4:12), „the king's son“ (Jer 36:26; 38:6), the two sisters of the parable in Ezk 23
const DROP = ['rechah_2405', 'hammelech_1363', 'aholah_169', 'aholibah_171', 'mother_of_aholah_and_aholibah_2109'];
// verses that speak of somebody or something else, and verses the source left out
const NOT_IN = {
  jethro_2431: ['Num.1.14', 'Num.2.14', 'Num.7.42', 'Num.7.47', 'Num.10.20'], micah_2055: ['Jdg.18.18', 'Jdg.18.22', 'Jdg.18.31'], arad_281: ['Num.21.1', 'Num.33.40'], allon_190: ['Jos.19.33'], ziph_3091: ['1Sa.26.2'],
  on_2247: ['Num.2.18', 'Num.6.23'], nohah_2120: ['Gen.46.21'], rapha_2447: ['Gen.46.21'], ahimelech_149: ['1Sa.30.7'], asshur_349: ['Gen.10.11'], shechem_2588: ['Gen.33.18'], eliab_1073: ['1Sa.17.28'], hezron_1519: ['1Ch.2.24'],
  heber_1469: ['Luk.8.3', 'Act.23.35'], josiah_1731: ['Mat.23.37', 'Luk.13.34'], boaz_519: ['1Ki.7.21', '2Ch.3.17'], aholibamah_1761: ['Gen.26.34'], ahasuerus_117: ['Dan.9.1'], jeshua_899: ['1Ch.24.11'],
};
const ALSO_IN = { naaman_2121: ['Gen.46.21'], shimei_2233: ['1Ch.25.3'] };
const SEX = { hodiah_1544: 'm', matred_1946: 'm', shelomith_2609: 'm', birzavith_514: 'm', maachah_1840: 'm' };
const OBED_EDOM = ['shemaiah_2627', 'jehozabad_813', 'joah_1623', 'sacar_2453', 'nethaneel_2192', 'ammiel_222', 'issachar_646', 'peulthai_2324'];   // 1Ch 26:4-8
// child → father (null = the text names none), with the reason shown in the app
const FATHER = {
  adam_78: [null], salah_2455: ['arphaxad_312', 'Лк. 3:36 (по Септуагинта) поставя между Арфаксад и Сала още един Каинан; Бит. 11:12 – не.'],
  mary_1938: [null, 'Бащата на Мария не е назован. Някои виждат в Лк. 3 нейния род, но текстът говори за Йосиф.'], herod_1505: [null], philip_2345: [null], philip_2346: [null],
  eliasaph_1091: ['deuel_9001', 'Чис. 2:14 нарича баща му Реуил, а 1:14 и 7:42 – Деуил.'],
  zerubbabel_3054: ['shealtiel_2456', 'Син на Салатиил според Езд. 3:2, Аг. 1:1 и Мт. 1:12. 1 Лет. 3:19 го изброява при синовете на Федаия, брата на Салатиил.'],
  eleasah_1061: ['rephaiah_2396'], azel_551: ['eleasah_1061'], eshek_9002: ['eleasah_1061', 'Брат на Асил (1 Лет. 8:39).'], ulam_2890: ['eshek_9002'], jehush_825: ['eshek_9002'], eliphelet_1149: ['eshek_9002'],
  chelub_929: [null, 'Баща му не е назован; 1 Лет. 4:11 го нарича брат на Суя.'], shuah_2729: [null],
  'obed-edom_9003': ['jeduthun_1224', '1 Лет. 16:38: „Овид-Едом, сина на Едутун“. Дали е същият като гетееца Овид-Едом, в чийто дом е стоял ковчегът (2 Царе 6:10–12), текстът не казва.'],
  ...Object.fromEntries(OBED_EDOM.map(s => [s, ['obed-edom_9003']])),
  jehiel_771: ['laadan_1823'], jahath_9004: ['laadan_1823', '1 Лет. 6:20: Гирсон – Ливний – Яат – Зима; 6:42–43: Гирсом – Яат – Семей – Зима. Тук двата списъка са съединени.'], shimei_691: ['jahath_9004'],
  zeruiah_3055: ['jesse_903', 'Сестра на Давид (1 Лет. 2:16).'], abigail_27: ['jesse_903', 'Сестра на Давид (1 Лет. 2:16). 2 Царе 17:25 я нарича дъщеря на Наас – как се съгласуват двете, текстът не обяснява.'],
  mareshah_9005: ['caleb_538', '1 Лет. 2:42 не казва направо чий син е Мариса; стои в списъка на Халевите синове.'], hebron_1476: ['mareshah_9005'],
  jered_846: ['mered_2005'], heber_1471: ['mered_2005'], jekuthiel_836: ['mered_2005'],
  eshtemoa_1219: ['hodiah_1544', '1 Лет. 4:19: син на жената на Одия, сестрата на Нахам; името ѝ не е дадено.'], garmite_1280: ['hodiah_1544', '1 Лет. 4:19 казва само „бащата на гармиеца Кеила“ – без неговото име.'],
  darius_980: ['ahasuerus_9006', 'Дан. 9:1. Този Асуир не е царят от книгата Естир.'],
  jerahmeel_845: [null], malchiah_1907: [null], hiram_1532: [null],
  maachah_1841: ['absalom_59', 'Дъщеря на Авесалом (3 Царе 15:2; 2 Лет. 11:20). 2 Лет. 13:2 я нарича Михая, дъщеря на Уриил от Гавая – как се съгласуват двете, текстът не обяснява.'],
  aholibamah_1761: ['anah_249', 'Бит. 36:2, 14: дъщеря на Ана, син на Севегон.'], judith_9007: ['beeri_432', 'Бит. 26:34 и 36:2–3 дават имената на Исавовите жени различно.'],
  mehetabel_1980: ['matred_1946'],
  kenaz_1778: [null, 'Съд. 1:13 и 3:9: „Готониил, синът на Кенез, по-малкият брат на Халев“. Дали брат на Халев е Готониил или Кенез, текстът не решава; затова Кенез не е поставен под Ефоний.'],
  rosh_9008: ['benjamin_463'], shelomith_9009: ['shimei_2699'], haziel_9010: ['shimei_2699'], haran_9011: ['shimei_2699'], zabdiel_9012: ['haggedolim_9013'],
  michaiah_2057: ['zaccur_2965', 'Неем. 12:35. Може би е същият Михей като в 1 Лет. 9:15 и Неем. 11:17.'],
};
// child → mother (null = the text names none)
const MOTHER = {
  hebron_1476: null, jered_846: 'jehudijah_824', heber_1471: 'jehudijah_824', jekuthiel_836: 'jehudijah_824', eshtemoa_1219: null, garmite_1280: null,
  jehoshabeath_811: null, johanan_1667: null, athaliah_359: null, maachah_1841: null, aholibamah_1761: null, mehetabel_1980: null,
  mahalath_1888: 'abihail_31', jeush_1603: 'mahalath_1888', shamariah_2531: 'mahalath_1888', zaham_2980: 'mahalath_1888', tamar_2822: 'maacah_1839',
};
// marriages the source left out / marriages the text does not have
const WED = [['ahasuerus_117', 'esther_1343'], ['esau_1216', 'judith_9007'], ['jerimoth_869', 'abihail_31'], ['mered_2005', 'jehudijah_824'], ['judah_1751', 'daughter_of_shuah_993'], ['solomon_2762', 'daughter_of_pharaoh_989'], ['son_of_abinadab_2763', 'taphath_2825'],
  ['eleazar_1062', 'daughter_of_putiel_990'], ['hezron_1520', 'daughter_of_machir_986'], ['hadad_1339', 'sister_of_tahpenes_2759'], ['eliphaz_1144', 'timna_2860']];
const NOT_WED = [['rehoboam_2412', 'abihail_31'], ['mered_2005', 'hodiah_1544'], ['ishbah_619', 'jehudijah_824'], ['uriel_2902', 'tamar_2823'], ['beeri_432', 'anah_247']];
const NOTES = {
  jesus_905: 'Роден от Мария чрез Светия Дух (Мт. 1:18–25; Лк. 1:35). Йосиф е баща по закон: „както мислеха, син на Йосиф“ (Лк. 3:23).',
  joseph_1715: 'Мт. 1:16 нарича баща му Яков, а Лк. 3:23 – Илий. Предложени са различни обяснения; тук е редът на Матей.',
  jehoram_803: 'Мт. 1:8 прескача след него трима царе (Охозия, Йоас, Амасия).',
  athaliah_359: 'Дъщеря на Ахав (4 Царе 8:18); 4 Царе 8:26 я нарича дъщеря (внучка) на Амрий. Майка ѝ не е назована.',
  jehoshabeath_811: 'Дъщеря на цар Йорам и сестра на Охозия (2 Лет. 22:11). Майка ѝ не е назована.',
  benjamin_463: 'Списъците на неговите синове и внуци се различават: Бит. 46:21; Чис. 26:38–40; 1 Лет. 7:6–12; 8:1–5.',
  naaman_2121: 'Бит. 46:21 го изброява при синовете на Вениамин, а Чис. 26:40 и 1 Лет. 8:4 – при синовете на Вела.',
  shupham_2115: 'Мупим (Бит. 46:21), Суфам (Чис. 26:39), Сефуфан (1 Лет. 8:5). Там 1 Лет. го изброява при синовете на Вела.', huram_1569: 'Упим (Бит. 46:21), Уфам (Чис. 26:39), Урам (1 Лет. 8:5). Там 1 Лет. го изброява при синовете на Вела.',
  zetham_3056: '1 Лет. 23:8 го изброява при синовете на Ладан, а 26:22 – при синовете на ехиилците.', joel_1655: '1 Лет. 23:8 го изброява при синовете на Ладан, а 26:22 – при синовете на ехиилците.',
  jeaterai_746: '1 Лет. 6:21 и 6:41–42 дават един и същ ред с различни имена: Йоах – Етан, Идо – Адая, Етрай – Етний.',
  shelomith_9009: '1 Лет. 23:9 нарича тези трима глави на бащините домове на Ладан – може би този Семей е друг, а не братът на Ладан.', haziel_9010: '1 Лет. 23:9 нарича тези трима глави на бащините домове на Ладан – може би този Семей е друг, а не братът на Ладан.', haran_9011: '1 Лет. 23:9 нарича тези трима глави на бащините домове на Ладан – може би този Семей е друг, а не братът на Ладан.',
  adah_414: 'Бит. 26:34 нарича дъщерята на Елон Васемата, а 36:2 – Ада.', bashemath_1887: 'Бит. 28:9 нарича дъщерята на Исмаил Маелета, а 36:3 – Васемата.',
  aholibamah_172: 'Дали е същата като Оливема, жената на Исав (Бит. 36:2), текстът не казва.',
  gershom_1302: 'В Съд. 18:30 името е написано Гирсон.', gideon_1314: 'Наречен е и Ероваал (Съд. 6:32), а във 2 Царе 11:21 – Ерувесет.',
  shelomith_2606: 'Сестра на Месулам и Анания (1 Лет. 3:19).',
  jahdai_701: '1 Лет. 2:47 не казва чий син е Ядай; стои в списъка на Халевия род.', coz_958: '1 Лет. 4:8 не казва чий син е Кос; стои след синовете на Асхор.', meonothai_1998: '1 Лет. 4:14 не казва направо чий син е Меонотай; стои след синовете на Готониил.',
  ulla_2730: '1 Лет. 7:39 не казва чий син е Ула; вероятно е Согал от ст. 36.', jether_654: 'Вероятно е Итран от 1 Лет. 7:37; ст. 38 го нарича Етер.',
  kish_1784: '1 Царе 9:1 и 14:51: син на Авиил. 1 Лет. 8:33 и 9:39: „Нир роди Кис“.',
  shobal_2720: '1 Лет. 2:50 говори за „синовете на Халев, сина на Ор“ – затова Совал, Салма и Ареф може да са внуци на Ор.', salma_2462: '1 Лет. 2:50 говори за „синовете на Халев, сина на Ор“ – затова Совал, Салма и Ареф може да са внуци на Ор.', hareph_1412: '1 Лет. 2:50 говори за „синовете на Халев, сина на Ор“ – затова Совал, Салма и Ареф може да са внуци на Ор.',
  achbor_64: 'Може би е същият като Аховор, сина на Михей (4 Царе 22:12).', ahimelech_126: '1 Царе 14:3 назовава Ахия, син на Ахитов; дали е същият или негов брат, текстът не казва.',
  salathiel_2457: 'Редът на Лука (3:27). Дали Салатиил и Зоровавел тук са същите като в Мт. 1:12, се тълкува различно.', zorobabel_3106: 'Редът на Лука (3:27). Дали Салатиил и Зоровавел тук са същите като в Мт. 1:12, се тълкува различно.',
  lebbaeus_1815: 'Баща му е изведен, не е назован: Лк. 6:16 го нарича „Юда, Якововия брат“ (бележката: „или: син“).',
};
// names checked by hand in the verse
const BY_SLUG = {
  shavsha_2493: 'Сарая (Суса)', anamim_253: 'анамимите', jonas_1687: 'Йона', arkite_308: 'арукейците', arvadite_316: 'арвадците', amorite_237: 'аморейците', jebusite_748: 'евусейците', girgasite_1322: 'гергесейците', hivite_1534: 'евейците', sinite_2755: 'асенейците', zemarite_3036: 'цемарейците', hamathite_1361: 'аматейците', ludim_1835: 'лудимите', garmite_1280: 'бащата на гармиеца Кеила', jahzerah_707: 'Язир', timaeus_2858: 'Тимей', daughter_of_machir_986: 'дъщерята на Махир', daughter_of_meshullam_987: 'дъщерята на Месулам', daughter_of_pharaoh_988: 'дъщерята на фараона', daughter_of_pharaoh_989: 'дъщерята на фараона (жена на Соломон)', daughter_of_putiel_990: 'дъщерята на Футиил', daughter_of_shuah_993: 'дъщерята на Суя', eldaah_1057: 'Елдага', dodavah_1019: 'Додо', jose_1709: 'Иисус (Лк. 3:29)', gesham_1306: 'Гисан', the_giant_in_gath_2848: 'Рафа', hadar_1341: 'Адад', hazo_1468: 'Азав', hodaiah_1539: 'Одая', ira_609: 'Ирас', jaalam_662: 'Еглом', jahaziah_695: 'Яазия', tikvah_2856: 'Текуй', tikvah_2855: 'Текуя', james_717: 'Яков (Зеведеев)', james_718: 'Яков (Алфеев)', alphaeus_192: 'Алфей', alphaeus_193: 'Алфей', hothan_1563: 'Хотам', jehizkiah_781: 'Езекия', joanna_1628: 'Йоанан', jonan_1690: 'Йоанам', joseph_1718: 'Йосех', joses_1721: 'Йосиф (брат на Иисус)', nun_2214: 'Навий', judas_1760: 'Юда Искариотски', simon_2750: 'Симон (баща на Юда Искариотски)', lebbaeus_1815: 'Тадей', 'lo-ammi_1827': 'Ло Амми', 'lo-ruhamah_1829': 'Ло Рухама', man_of_great_stature_1924: 'мъжът с висок ръст (син на Рафа)', semei_2488: 'Семеин', gadi_1266: 'Гадий', reu_2428: 'Рагав', shaaph_2506: 'Сагаф', shaaph_2507: 'Сагаф', shamed_2532: 'Самер', shechem_2590: 'Тихем', jehoiada_795: 'Йодай', ahasuerus_117: 'Асуир', ezra_1244: 'Езра', ezra_1245: 'Ездра', son_of_abinadab_2763: 'синът на Авинадав', son_of_dekar_2764: 'синът на Декер', son_of_geber_2765: 'синът на Гевер', son_of_hesed_2766: 'синът на Есед', son_of_hur_2767: 'синът на Ор', son_of_joiada_2768: 'синът на Йодай', sons_of_jashen_2769: 'синовете на Ясон', hasrah_1414: 'Арас', harhaiah_1413: 'Арахия', zemira_3037: 'Зерима', zereth_3050: 'Сетер', daughter_of_herodias_983: 'дъщерята на Иродиада', herodias_1507: 'Иродиада', eunice_1228: 'Евникия', lois_1828: 'Лоида', ephah_1198: 'Гефа (наложница)', sister_of_tahpenes_2759: 'сестрата на Тахпенеса', jehudijah_824: 'юдейката (1 Лет. 4:18)', mother_of_lemuel_2110: 'майката на цар Лемуил', concubine_the_aramitess_954: 'арамейската наложница', canaanitish_woman_915: 'ханаанката', wife_of_simon_2943: 'жената на Симон (Петър)', vashti_2937: 'Астин', herod_1505: 'Ирод Антипа', esau_1216: 'Исав', joshua_1727: 'Иисус Навин', james_719: 'Яков (брат на Иисус)', simon_2747: 'Симон (брат на Иисус)', jude_1756: 'Юда (брат на Иисус)', machi_1876: 'Махний', bukki_522: 'Вуний',
  midian_2075: 'Мадиам', maachah_1934: 'Маох (Мааха)', sheba_2567: 'Сава', haran_1407: 'Аран', daniel_939: 'Даниил (Хилеав)', elah_1047: 'Иле', jedaiah_754: 'Едая', jeiel_828: 'Ехиил', shechaniah_2583: 'Сехания', shechaniah_2586: 'Сехания', shechaniah_2587: 'Сехания',
  joshua_893: 'Иисус (син на Йоседек)', jeshua_894: 'Иисус (Езд. 2:6)', jeshua_895: 'Иисус (левит)', jeshua_896: 'Иисус (Езд. 8:33)', jeshua_897: 'Иисус (Неем. 3:19)', jeshua_898: 'Иисус (син на Кадмиил)',
  // the same person under two names in the text: both are shown
  laadan_1823: 'Ливний (Ладан)', ehi_1038: 'Ихий (Аара)', shupham_2115: 'Мупим (Суфам)', huram_1569: 'Упим (Уфам)', jeaterai_746: 'Етрай (Етний)', adaiah_1592: 'Идо (Адая)', ethan_1622: 'Йоах (Етан)', nahath_2876: 'Тоу (Нахат)', mahath_150: 'Ахимот (Маат)', azariah_2925: 'Озия (Азария)', uzziah_375: 'Озия (Азария)',
  jether_907: 'Йетер (Итра)', jether_654: 'Етер (Итран)', ulla_2730: 'Ула (Согал)', abinadab_641: 'Авинадав (Исуй)', abiezer_763: 'Авиезер (Ахиезер)', jarah_782: 'Йоада (Яра)', azareel_84: 'Азареил (Адиил)', jair_664: 'Яир (Яаре-Орегим)', zerah_3102: 'Зара (Сохар)', jashub_1638: 'Ясув (Йов)', ozni_1235: 'Азений (Есвон)',
  phaltiel_2326: 'Фалтиил (Фалтий)', sippai_2471: 'Сифай (Саф)', adoniram_102: 'Адонирам (Адорам)', jezaniah_667: 'Езания (Яазания)', hadad_1342: 'Адад (Адар)', jethro_2431: 'Йотор (Рагуил)', shimrith_2724: 'Самарита (Сомир)', homam_1487: 'Омам (Емам)', ahimelech_126: 'Ахимелех',
};
const ALIAS = { israel_682: ['Jacob'] };   // names the source leaves out
const BG = { Israel: 'Яков (Израил)', Jesus: 'Иисус' };

export async function buildTree({ tPeople, vref, findKey, bgName, namesInVerses, distance, PERSON_BG, books, problems, numberIn }) {
  const slugOf = p => p.fields.personLookup, off = new Set([...DROP, ...Object.keys(SAME)]);
  const byId = new Map(tPeople.map(p => [p.id, p]));
  const bySlug = new Map([...tPeople.map(p => [slugOf(p), p]), ...Object.entries(NEW).map(([s, [en, , sx]]) => [s, { fields: { personLookup: s, name: en, gender: sx === 'f' ? 'Female' : 'Male' } }])]);
  const real = s => SAME[s] || (DROP.includes(s) ? null : s);
  const need = s => { if (!bySlug.has(s)) problems.push(`tree: unknown person ${s}`); return s; };
  const ref = r => { const m = /^(\w+)\.(\d+)\.(\d+)$/.exec(r); const bi = books.findIndex(b => b.code === m[1]); if (bi < 0 || +m[3] > (books[bi].verses[+m[2] - 1] || 0)) problems.push(`tree: bad reference ${r}`); return (bi << 16) | (+m[2] << 8) | +m[3]; };
  const refText = id => (id == null ? '–' : `${books[id >>> 16].code}.${(id >>> 8) & 255}.${id & 255}`);
  const father = new Map(), mother = new Map(), wives = new Map(), notes = new Map(Object.entries(NOTES));
  const parent = id => { const p = byId.get(id); return p ? real(slugOf(p)) : null; };
  const wed = (a, b) => { for (const [x, y] of [[a, b], [b, a]]) { if (!wives.has(x)) wives.set(x, new Set()); wives.get(x).add(y); } };
  const noWed = new Set(NOT_WED.flatMap(([a, b]) => [`${need(a)}|${need(b)}`, `${b}|${a}`]));
  for (const s of [...DROP, ...Object.entries(SAME).flat(), ...Object.keys(NOT_IN), ...Object.keys(ALSO_IN), ...Object.keys(SEX), ...Object.keys(NOTES), ...Object.keys(BY_SLUG)]) need(s);
  for (const p of tPeople) {
    const s = slugOf(p), f = p.fields;
    if (off.has(s)) continue;                                                // an entry that went into another one brings only its verses and children
    const fa = parent(f.father?.[0]), mo = parent(f.mother?.[0]);
    if (fa) father.set(s, fa);
    if (mo) mother.set(s, mo);
    for (const w of f.partners || []) { const o = byId.get(w); if (o && !noWed.has(`${s}|${slugOf(o)}`) && real(slugOf(o))) wed(s, real(slugOf(o))); }
  }
  for (const [s, [f, why]] of Object.entries(FATHER)) { need(s); if (f) father.set(s, need(f)); else father.delete(s); if (why) notes.set(s, why); }
  for (const [s, m] of Object.entries(MOTHER)) { need(s); if (m) mother.set(s, need(m)); else mother.delete(s); }
  for (const [a, b] of WED) wed(need(a), need(b));
  const sexOf = s => SEX[s] || (bySlug.get(s).fields.gender === 'Female' ? 'f' : 'm');
  for (const [s, f] of father) if (sexOf(f) !== 'm') problems.push(`tree: the father of ${s} is a woman (${f})`);
  for (const [s, m] of mother) if (sexOf(m) !== 'f') problems.push(`tree: the mother of ${s} is a man (${m})`);
  for (const [s, ws] of wives) for (const w of ws) if (sexOf(s) === sexOf(w)) problems.push(`tree: ${s} and ${w} cannot be husband and wife`);
  // the verses of a person: the source, with the entries that went into this one, without the verses about somebody else
  const own = s => { const not = new Set((NOT_IN[s] || []).map(ref)); return vref(bySlug.get(s).fields.verses).filter(v => !not.has(v)); };
  const joined = {}; for (const [a, b] of Object.entries(SAME)) (joined[b] ||= []).push(a);
  const versesOf = s => [...new Set([...own(s), ...(joined[s] || []).flatMap(own), ...(NEW[s]?.[3] || []).map(ref), ...(ALSO_IN[s] || []).map(ref)])].sort((a, b) => a - b);
  for (const [s, l] of Object.entries(NOT_IN)) { const all = new Set(vref(bySlug.get(s)?.fields.verses)); for (const r of l) if (!all.has(ref(r))) problems.push(`tree: ${s} does not have ${r} in the source`); }
  for (const [s, [, bg, , l]] of Object.entries(NEW)) for (const r of l) if (!(await namesInVerses([ref(r)])).has(bg.split(' ')[0]) && r !== 'Num.2.14') problems.push(`tree: ${bg} does not stand in ${r}`);
  // a loop would make the drawing endless
  for (const s of father.keys()) { const seen = new Set([s]); for (let x = father.get(s); x; x = father.get(x)) { if (seen.has(x)) { problems.push(`tree: ${s} is his own ancestor`); break; } seen.add(x); } }

  const inTree = new Set([...father].flat().concat([...mother].flat()));
  for (const s of inTree) for (const w of wives.get(s) || []) inTree.add(w);   // the set grows while it is read: Vashti comes in through Esther's husband
  const verses = new Map([...inTree].map(s => [s, versesOf(s)]));
  const people = [], at = new Map();
  let noName = 0;
  const doubtful = [];
  for (const s of inTree) {
    const f = bySlug.get(s).fields, pv = verses.get(s);
    if (/^(god|holy_spirit)_/.test(s)) continue;
    const names = [f.name, s.replace(/_\d+$/, ''), ...(f.alsoCalled || '').split(',')].map(x => x.trim()).filter(Boolean);
    const key = pv.length ? await findKey(pv.slice(0, 200), names, true) : null;
    // the spelling of the person's own verses that is closest to the name; the lexicon only when it is as close
    let bg = NEW[s]?.[1] || BY_SLUG[s] || BG[f.name] || PERSON_BG[f.name];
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
    people.push({ s, key, bg, en: f.name, sx: sexOf(s), r: pv[0] ?? null, n: pv.length });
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
  return { keep, gone: off, tree: { people, line, start }, report: { people: people.length, withFather: people.filter(p => p.f != null).length, withAge: people.filter(p => p.fa || p.ma).length, noBulgarianName: noName, line: line.length } };
}
