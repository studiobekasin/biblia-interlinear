// Launcher used by Start-Biblia.bat: starts the local server, opens the browser
// and shows a book menu in the console. The server runs while this window is open.
//   node tools/launch.mjs            → menu
//   node tools/launch.mjs "Йн 3:16"  → opens that place directly, then the menu
import { readFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from './serve.mjs';
import { parseJump, matchBooks } from '../app/js/refs.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const HOST = '127.0.0.1';
process.title = 'Библия Верен · Интерлинеар';

const major = +process.versions.node.split('.')[0];
if (major < 20) {
  console.log(`Нужен е Node.js 20 или по-нов (сега: ${process.versions.node}). Изтеглете LTS версията от https://nodejs.org`);
  process.exit(1);
}

let books;
try {
  books = JSON.parse(await readFile(resolve(ROOT, 'app/data/veren/index.json'), 'utf8')).books;
} catch {
  console.log('Данните на Библията липсват. Изпълнете веднъж:  npm run build');
  process.exit(1);
}

// ---- server: reuse one that is already running, otherwise start on the first free port
async function isOurs(port) {
  try {
    const r = await fetch(`http://${HOST}:${port}/data/veren/index.json`, { signal: AbortSignal.timeout(1500) });
    return r.ok && Array.isArray((await r.json()).books);
  } catch { return false; }
}
let port = null, server = null;
for (let p = 8080; p <= 8095 && port == null; p++) {
  try { server = await startServer({ port: p, host: HOST }); port = p; }
  catch (e) {
    if (e.code !== 'EADDRINUSE') throw e;
    if (await isOurs(p)) port = p; // already running from another window
  }
}
if (port == null) { console.log('Няма свободен порт между 8080 и 8095.'); process.exit(1); }
const BASE = `http://${HOST}:${port}/`;

function openBrowser(url) {
  if (process.env.VEREN_NO_BROWSER) { console.log(`  [браузър] ${url}`); return; }
  const opts = { detached: true, stdio: 'ignore' };
  if (process.platform === 'win32') spawn('cmd.exe', ['/c', 'start', '""', url], { ...opts, windowsVerbatimArguments: true }).unref();
  else spawn(process.platform === 'darwin' ? 'open' : 'xdg-open', [url], opts).unref();
}

// ---- menu
const pad = (s, n) => s + ' '.repeat(Math.max(0, n - [...s].length));
function menu() {
  const ot = books.filter(b => b.t === 'OT'), nt = books.filter(b => b.t === 'NT');
  const col = (list, start) => list.map((b, i) => `${String(start + i).padStart(2)}. ${b.name}`);
  const show = (title, lines, cols = 3, w = 25) => {
    console.log(`\n  ${title}`);
    const rows = Math.ceil(lines.length / cols);
    for (let r = 0; r < rows; r++) {
      let line = '  ';
      for (let c = 0; c < cols; c++) { const x = lines[c * rows + r]; if (x) line += pad(x, w); }
      console.log(line.trimEnd());
    }
  };
  console.log('\n  ══════════════  БИБЛИЯ ВЕРЕН · ИНТЕРЛИНЕАР  ══════════════');
  show('СТАР ЗАВЕТ', col(ot, 1));
  show('НОВ ЗАВЕТ', col(nt, ot.length + 1));
  console.log(`
  Напишете номер на книга (напр. 43), име и глава (напр. "Йоан 3" или "Йн 3:16")
  Enter = отвори менюто с книгите в браузъра   ·   М = покажи този списък   ·   И = изход
  Приложението работи на ${BASE}  (докато този прозорец е отворен)
`);
}

function resolveInput(q) {
  q = q.trim();
  if (/^\d{1,2}$/.test(q)) { const b = books[+q - 1]; return b ? { b: b.code, c: 1 } : null; }
  const num = /^(\d{1,2})\s+(\d+)(?:\s*[:\s,.]\s*(\d+))?$/.exec(q); // "43 3 16" → book 43, ch 3, v 16
  if (num && books[+num[1] - 1]) return { b: books[+num[1] - 1].code, c: +num[2], v: num[3] ? +num[3] : null };
  const code = /^([1-3]?[A-Za-z]{2,3})\.?\s*(\d+)?(?:\s*[:\s,.]\s*(\d+))?$/.exec(q); // Gen 1, Jhn 3:16
  if (code) { const b = books.find(b => b.code.toLowerCase() === code[1].toLowerCase()); if (b) return { b: b.code, c: code[2] ? +code[2] : 1, v: code[3] ? +code[3] : null }; }
  return parseJump(q, books);
}

function open(loc) {
  const book = books.find(b => b.code === loc.b);
  const c = Math.max(1, Math.min(book.chapters, loc.c || 1));
  const url = `${BASE}#/${loc.b}/${c}${loc.v ? '/' + loc.v : ''}`;
  console.log(`  → ${book.name} ${c}${loc.v ? ':' + loc.v : ''}`);
  openBrowser(url);
}

const first = process.argv.slice(2).join(' ').trim();
const firstLoc = first ? resolveInput(first) : null;
if (firstLoc) open(firstLoc); else openBrowser(BASE + '#/menu');
menu();

const rl = createInterface({ input: process.stdin, output: process.stdout, prompt: '  Книга > ' });
rl.prompt();
rl.on('line', line => {
  const q = line.trim();
  if (!q) { openBrowser(BASE + '#/menu'); }
  else if (/^(и|изход|q|quit|exit)$/i.test(q)) { rl.close(); return; }
  else if (/^(м|меню|m|menu|\?)$/i.test(q)) { menu(); }
  else {
    const loc = resolveInput(q);
    if (loc) open(loc);
    else {
      const sug = matchBooks(q.replace(/[\d\s:.,]+$/, ''), books).slice(0, 5).map(c => books.find(b => b.code === c).name);
      console.log(`  Не разпознах „${q}“.${sug.length ? ' Може би: ' + sug.join(', ') : ' Напишете номер от списъка.'}`);
    }
  }
  rl.prompt();
});
rl.on('close', () => {
  console.log('\n  Затварям приложението. Довиждане!');
  server?.close();
  process.exit(0);
});
