// Renews the version in app/sw.js from the data written by the dict, words, articles and story builders,
// so that readers who have the old files in their cache get the new ones. Changes nothing if the data is the same.
import { readFile, writeFile, readdir } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const APP = join(dirname(fileURLToPath(import.meta.url)), '..', 'app');
const hash = createHash('sha1');
for (const f of ['data/words.json', 'data/articles.json', 'data/story.json', 'vendor/three/three.module.min.js']) hash.update(await readFile(join(APP, f)));
for (const d of ['data/use', 'data/dict']) for (const f of (await readdir(join(APP, d))).sort()) hash.update(f).update(await readFile(join(APP, d, f)));
const path = join(APP, 'sw.js'), sw = await readFile(path, 'utf8');
const mark = /\/\/ extra data: ([0-9a-f]+)/, extra = hash.digest('hex').slice(0, 10);
if (!mark.test(sw) || !/build-[0-9a-f]+/.test(sw)) throw new Error('app/sw.js: no version or no „extra data“ line');
if (sw.match(mark)[1] === extra) console.log('stamp: nothing new');
else {
  const v = 'build-' + createHash('sha1').update(sw.match(/build-[0-9a-f]+/)[0] + extra).digest('hex').slice(0, 10);
  await writeFile(path, sw.replace(mark, '// extra data: ' + extra).replace(/build-[0-9a-f]+/, v));
  console.log('stamp:', v);
}
