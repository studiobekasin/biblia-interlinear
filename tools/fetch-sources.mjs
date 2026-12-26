// Downloads the original-language source data used by build-interlinear.mjs into tools/src/.
//   STEPBible-Data (Tyndale House, CC BY 4.0): TAHOT, TAGNT, TBESH, TBESG, TEHMC, TEGMC
//   OpenScriptures Strong's dictionaries (public domain)
//   the full dictionaries (dict/): Liddell-Scott-Jones from STEPBible (CC BY 4.0), unabridged Brown-Driver-Briggs (public domain)
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = join(resolve(dirname(fileURLToPath(import.meta.url))), 'src');
mkdirSync(join(DIR, 'dict'), { recursive: true });
const STEP = 'https://raw.githubusercontent.com/STEPBible/STEPBible-Data/master/';
const FILES = {
  'tahot1.txt': STEP + 'Translators Amalgamated OT+NT/TAHOT Gen-Deu - Translators Amalgamated Hebrew OT - STEPBible.org CC BY.txt',
  'tahot2.txt': STEP + 'Translators Amalgamated OT+NT/TAHOT Jos-Est - Translators Amalgamated Hebrew OT - STEPBible.org CC BY.txt',
  'tahot3.txt': STEP + 'Translators Amalgamated OT+NT/TAHOT Job-Sng - Translators Amalgamated Hebrew OT - STEPBible.org CC BY.txt',
  'tahot4.txt': STEP + 'Translators Amalgamated OT+NT/TAHOT Isa-Mal - Translators Amalgamated Hebrew OT - STEPBible.org CC BY.txt',
  'tagnt1.txt': STEP + 'Translators Amalgamated OT+NT/TAGNT Mat-Jhn - Translators Amalgamated Greek NT - STEPBible.org CC-BY.txt',
  'tagnt2.txt': STEP + 'Translators Amalgamated OT+NT/TAGNT Act-Rev - Translators Amalgamated Greek NT - STEPBible.org CC-BY.txt',
  'tbesh.txt': STEP + 'Lexicons/TBESH - Translators Brief lexicon of Extended Strongs for Hebrew - STEPBible.org CC BY.txt',
  'tbesg.txt': STEP + 'Lexicons/TBESG - Translators Brief lexicon of Extended Strongs for Greek - STEPBible.org CC BY.txt',
  'tehmc.txt': STEP + 'Morphology codes/TEHMC - Translators Expansion of Hebrew Morphology Codes - STEPBible.org CC BY.txt',
  'tegmc.txt': STEP + 'Morphology codes/TEGMC - Translators Expansion of Greek Morphhology Codes - STEPBible.org CC BY.txt',
  'strongs-hebrew.js': 'https://raw.githubusercontent.com/openscriptures/strongs/master/hebrew/strongs-hebrew-dictionary.js',
  'strongs-greek.js': 'https://raw.githubusercontent.com/openscriptures/strongs/master/greek/strongs-greek-dictionary.js',
  'dict/tflsj1.txt': STEP + 'Lexicons/TFLSJ  0-5624 - Translators Formatted full LSJ Bible lexicon - STEPBible.org CC BY.txt',
  'dict/tflsj2.txt': STEP + 'Lexicons/TFLSJ extra - Translators Formatted full LSJ Bible lexicon - STEPBible.org CC BY.txt',
  'dict/DictBDB.json': 'https://raw.githubusercontent.com/eliranwong/unabridged-BDB-Hebrew-lexicon/master/DictBDB.json',
};
const force = process.argv.includes('--force');
await Promise.all(Object.entries(FILES).map(async ([name, url]) => {
  const out = join(DIR, name);
  if (existsSync(out) && !force) { console.log('have', name); return; }
  const res = await fetch(encodeURI(url));
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  writeFileSync(out, Buffer.from(await res.arrayBuffer()));
  console.log('got ', name);
}));
