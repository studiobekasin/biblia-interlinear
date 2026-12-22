// Bulgarian labels for the grammar attributes used by STEPBible's
// TEHMC (Hebrew/Aramaic) and TEGMC (Greek) morphology code expansions.
// Each full code is expanded by STEPBible into "Key=Value; Key=Value";
// we translate each value. Unknown values stay in English.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const V = {
  // functions / parts of speech
  'Verb': 'глагол', 'Noun': 'съществително', 'Adjective': 'прилагателно', 'Adverb': 'наречие',
  'Preposition': 'предлог', 'Conjunction': 'съюз', 'Particle': 'частица', 'Interjection': 'междуметие',
  'Pronoun': 'местоимение', 'Personal pronoun': 'лично местоимение', 'Possessive pronoun': 'притежателно местоимение',
  'Reflexive pronoun': 'възвратно местоимение', 'Demonstrative pronoun': 'показателно местоимение',
  'Relative pronoun': 'относително местоимение', 'Interrogative pronoun': 'въпросително местоимение',
  'Indefinite pronoun': 'неопределително местоимение', 'Reciprocal pronoun': 'взаимно местоимение',
  'Correlative pronoun': 'съотносително местоимение', 'Correlative or Interrogative pronoun': 'съотносително или въпросително местоимение',
  'Demonstrative pronoun+Conjunction': 'показателно местоимение + съюз',
  'Definite article': 'определителен член', 'Suffix': 'наставка', 'Negative Particle': 'отрицателна частица',
  'Interrogative Particle': 'въпросителна частица', 'Particle or Disjunctive': 'частица / разделителен съюз',
  'Adverb or adverb and particle combined': 'наречие (или наречие с частица)',
  'Indeclinable Proper Noun': 'несклоняемо собствено име', 'Indeclinable Noun of Other type': 'несклоняемо съществително',
  'Aramaic transliterated word': 'арамейска дума (транслитерирана)',
  // Hebrew stems
  'Qal': 'Кал (прост актив)', 'Niphal': 'Нифал (страдателен/възвратен)', 'Piel': 'Пиел (усилен актив)',
  'Pual': 'Пуал (усилен пасив)', 'Hiphil': 'Хифил (причинителен актив)', 'Hophal': 'Хофал (причинителен пасив)',
  'Hithpael': 'Хитпаел (възвратен/повторителен)', 'Hitpael': 'Хитпаел (възвратен/повторителен)',
  'Hishtaphel': 'Хищафел', 'Polal': 'Полал', 'Tiphil': 'Тифил', 'Nithpael': 'Нитпаел', 'Hothpaal': 'Хотпаал',
  'Peal': 'Пеал (арам. прост актив)', 'Peil': 'Пеил (арам. прост пасив)', 'Pael': 'Паел (арам. усилен)',
  'Haphel': 'Хафел (арам. причинителен)', 'Aphel': 'Афел (арам. причинителен)', 'Shaphel': 'Шафел (арам.)',
  'Hitpaal': 'Хитпаал (арам.)', 'Hitpeel': 'Хитпеел (арам.)', ' Hitpeel': 'Хитпеел (арам.)', 'Ishtaphel': 'Ищафел (арам.)',
  // Hebrew verb forms
  'Perfect': 'перфект (свършено)', 'Imperfect': 'имперфект (несвършено)',
  'Consecutive Perfect': 'последователен перфект (ве-катал)', 'Consecutive Imperfect': 'последователен имперфект (ва-йиктол, разказно минало)',
  'Conjunction+Imperfect': 'съюз + имперфект', 'Imperative': 'повелително наклонение', 'Participle': 'причастие',
  'Participle passive': 'страдателно причастие', 'Infinitive': 'инфинитив', 'Consecutive': 'последователна форма',
  // noun forms / types
  'Common': 'нарицателно', 'Proper': 'собствено', 'Gentilic': 'етноним (народност)', 'Title': 'титла',
  'Numerical': 'числително', 'Numerical position': 'редно числително', 'Personal': 'лично',
  'Location': 'място', 'Location Gentilic': 'жител на място', 'Person Gentilic': 'родово/етническо име',
  'Individual': 'лично име', 'Individual Gentilic': 'лично/родово име', 'Title Gentilic': 'титла (народност)', 'Type': 'вид',
  'Interrogative': 'въпросително', 'Relative': 'относително', 'Demonstrative': 'показателно',
  'Definite': 'определено', 'Conditional': 'условно', 'Negative': 'отрицателно', 'Directional': 'посока („към“)',
  'Object indicator': 'показател на пряко допълнение (ет)', 'Paragogic Nun': 'парагогично нун', 'Paragogic Hé': 'парагогично хе',
  'Definite article (Hebrew)': 'определителен член (евр.)', 'Definite article (Aramaic)': 'определителен член (арам.)',
  // number, gender, person, state, case
  'Singular': 'единствено число', 'Plural': 'множествено число', 'Dual': 'двойствено число',
  'Masculine': 'мъжки род', 'Feminine': 'женски род', 'Neuter': 'среден род', 'Either gender': 'общ род',
  'First': '1 лице', 'Second': '2 лице', 'Third': '3 лице', '1st': '1 лице', '2nd': '2 лице', '3rd': '3 лице',
  '1st Person': '1 лице', '2nd Person': '2 лице', '2nd Singular': '2 лице ед. ч.', '2nd Plural': '2 лице мн. ч.',
  'Absolute': 'абсолютно състояние', 'Construct': 'съчетано състояние (на …)',
  'Nominative': 'именителен падеж', 'Genitive': 'родителен падеж', 'Dative': 'дателен падеж',
  'Accusative': 'винителен падеж', 'Vocative': 'звателен падеж',
  // Greek tense / voice / mood
  'Present': 'сегашно време', 'Aorist': 'аорист (минало свършено)', '2nd Aorist': 'втори аорист',
  'Future': 'бъдеще време', '2nd Future': 'второ бъдеще', '2nd Perfect': 'втори перфект', '2nd Present': 'второ сегашно',
  'Pluperfect': 'плюсквамперфект (предминало)', '2nd Pluperfect': 'втори плюсквамперфект',
  'indefinite tense': 'неопределено време',
  'Active': 'деятелен залог', 'Passive': 'страдателен залог', 'Middle': 'среден залог',
  'Middle or Passive': 'среден или страдателен залог', 'Middle Deponent': 'среден залог (депонентен)',
  'Passive Deponent': 'страдателен залог (депонентен)', 'Middle or Passive Deponent': 'среден/страдателен (депонентен)',
  'indefinite voice': 'неопределен залог', 'impersonal active': 'безличен деятелен', 'Reflexive/iterative': 'възвратен/повторителен',
  'Indicative': 'изявително наклонение', 'Subjunctive': 'подчинително наклонение', 'Optative': 'желателно наклонение',
  'Jussive': 'юсив (подбудително)', 'Cohortative': 'кохортатив (подканително)', 'Indicative/jussive': 'изявително/подбудително',
  'Indicative/cohortative': 'изявително/подканително', 'jussive': 'подбудително',
  // extras
  'Attic Greek form': 'атическа форма', 'Comparative': 'сравнителна степен', 'Superlative': 'превъзходна степен',
  'Contracted form': 'слята форма', 'Numeral': 'числително', 'Indeclinable Letter': 'несклоняема буква',
  'Abbreviated': 'съкратено', 'Transitive': 'преходен', 'IRRegular or impure form': 'неправилна форма',
  'Apocopated form': 'съкратена форма', 'Aeolic': 'еолийска форма', 'Abbreviated Numeral': 'съкратено числително',
  'Indeclinable Numeral': 'несклоняемо числително', 'Transcribed from Hebrew': 'транскрибирано от еврейски',
  'Transcribed from Aramaic': 'транскрибирано от арамейски', 'Title Transcribed from Aramaic': 'титла от арамейски',
  'Title Transcribed from Hebrew': 'титла от еврейски', 'Person name Transcribed from Aramaic': 'лично име от арамейски',
};

// Order in which attributes are shown.
const KEY_ORDER = ['Function', 'Form', 'Name type', 'Stem', 'Tense', 'Voice', 'Mood', 'Person', 'Case', 'Gender', 'Number', 'State', 'Extra', 'Adj.Numb.', 'Original language', 'Name in Original language'];

function translateExpansion(exp) {
  const parts = [];
  for (let raw of exp.split(';')) {
    raw = raw.replace(/\(hence.*$/, '').replace(/[()]/g, '').trim();
    if (!raw || !raw.includes('=')) continue;
    const [k, ...rest] = raw.split('=');
    const val = rest.join('=').trim();
    if (!val) continue;
    parts.push([k.trim(), V[val] || V[val.trim()] || val]);
  }
  parts.sort((a, b) => (KEY_ORDER.indexOf(a[0]) + 99) % 99 - (KEY_ORDER.indexOf(b[0]) + 99) % 99);
  return parts.map(p => p[1]).join(', ');
}

/** Map of full morphology code → Bulgarian description. */
export function loadMorph(dir) {
  const map = new Map();
  for (const f of ['tehmc.txt', 'tegmc.txt']) {
    for (const line of readFileSync(join(dir, f), 'utf8').split(/\r?\n/)) {
      const [code, exp] = line.split('\t');
      if (!code || !exp || !exp.includes('Function=')) continue;
      if (!map.has(code.trim())) map.set(code.trim(), translateExpansion(exp));
    }
  }
  return map;
}
