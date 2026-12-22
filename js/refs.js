// Parsing of Bulgarian Bible references, as used in the Veren cross-references
// ("(1) Пс. 33:9; Ис. 45:7; 2 Кор. 4:6", "ст. 18", "гл. 3:17", "8:13-15", "18-20")
// and in the "go to" box ("Йн 3:16", "битие 1").

// Abbreviations found in the Veren notes → book code.
const ABBR = {
  'бит': 'Gen', 'битие': 'Gen', 'изх': 'Exo', 'изход': 'Exo', 'лев': 'Lev', 'левит': 'Lev', 'чис': 'Num', 'числа': 'Num',
  'втзк': 'Deu', 'вт': 'Deu', 'второзаконие': 'Deu', 'иис нав': 'Jos', 'ис нав': 'Jos', 'исус навиев': 'Jos', 'съд': 'Jdg', 'съдии': 'Jdg',
  'рут': 'Rut', '1 царе': '1Sa', '2 царе': '2Sa', '3 царе': '1Ki', '4 царе': '2Ki', '1 лет': '1Ch', '2 лет': '2Ch',
  '1 летописи': '1Ch', '2 летописи': '2Ch', 'езд': 'Ezr', 'ездра': 'Ezr', 'неем': 'Neh', 'неемия': 'Neh', 'ест': 'Est', 'естир': 'Est',
  'йов': 'Job', 'пс': 'Psa', 'псалм': 'Psa', 'псалми': 'Psa', 'пр': 'Pro', 'притчи': 'Pro', 'екл': 'Ecc', 'еклисиаст': 'Ecc',
  'пес': 'Sng', 'п п': 'Sng', 'песен на песните': 'Sng', 'ис': 'Isa', 'исая': 'Isa', 'ер': 'Jer', 'еремия': 'Jer',
  'плач': 'Lam', 'пл': 'Lam', 'плачът на еремия': 'Lam', 'езек': 'Ezk', 'ез': 'Ezk', 'езекиил': 'Ezk', 'дан': 'Dan', 'даниил': 'Dan',
  'ос': 'Hos', 'осия': 'Hos', 'йоил': 'Jol', 'ам': 'Amo', 'амос': 'Amo', 'авд': 'Oba', 'авдия': 'Oba', 'йона': 'Jon',
  'мих': 'Mic', 'михей': 'Mic', 'наум': 'Nam', 'авак': 'Hab', 'ав': 'Hab', 'авакум': 'Hab', 'соф': 'Zep', 'софония': 'Zep',
  'аг': 'Hag', 'агей': 'Hag', 'зах': 'Zec', 'захария': 'Zec', 'мал': 'Mal', 'малахия': 'Mal',
  'мт': 'Mat', 'мат': 'Mat', 'матей': 'Mat', 'мк': 'Mrk', 'марк': 'Mrk', 'лк': 'Luk', 'лука': 'Luk', 'йн': 'Jhn', 'йоан': 'Jhn',
  'деян': 'Act', 'деяния': 'Act', 'як': 'Jas', 'яков': 'Jas', '1 петр': '1Pe', '2 петр': '2Pe', '1 петрово': '1Pe', '2 петрово': '2Pe',
  '1 йн': '1Jn', '2 йн': '2Jn', '3 йн': '3Jn', '1 йоаново': '1Jn', '2 йоаново': '2Jn', '3 йоаново': '3Jn', 'юда': 'Jud',
  'римл': 'Rom', 'рим': 'Rom', 'римляни': 'Rom', '1 кор': '1Co', '2 кор': '2Co', '1 коринтяни': '1Co', '2 коринтяни': '2Co',
  'гал': 'Gal', 'галатяни': 'Gal', 'еф': 'Eph', 'ефесяни': 'Eph', 'фил': 'Php', 'филипяни': 'Php', 'кол': 'Col', 'колосяни': 'Col',
  '1 сол': '1Th', '2 сол': '2Th', '1 солунци': '1Th', '2 солунци': '2Th', '1 тим': '1Ti', '2 тим': '2Ti', '1 тимотей': '1Ti', '2 тимотей': '2Ti',
  'тит': 'Tit', 'филим': 'Phm', 'филимон': 'Phm', 'евр': 'Heb', 'евреи': 'Heb', 'откр': 'Rev', 'откровение': 'Rev',
};

export const normBook = s => s.toLowerCase().replace(/\./g, ' ').replace(/\s+/g, ' ').trim();
export const bookFromAbbr = s => ABBR[normBook(s)] || null;

/** Find books matching a typed prefix (names, abbreviations). */
export function matchBooks(q, books) {
  const n = normBook(q);
  if (!n) return [];
  const hits = new Set();
  for (const [k, code] of Object.entries(ABBR)) if (k.startsWith(n)) hits.add(code);
  for (const b of books) if (normBook(b.name).startsWith(n) || normBook(b.title || '').startsWith(n)) hits.add(b.code);
  return books.filter(b => hits.has(b.code)).map(b => b.code);
}

/** "Йн. 3:16" / "битие 1" / "пс 23 1" → {b,c,v} */
export function parseJump(q, books) {
  const m = /^\s*(.*?[^\d\s.:,]\.?)\s*(\d+)?(?:\s*[:\s,.]\s*(\d+))?\s*$/.exec(q);
  if (!m) return null;
  const codes = matchBooks(m[1], books);
  if (!codes.length) return null;
  return { b: codes[0], c: m[2] ? +m[2] : 1, v: m[3] ? +m[3] : null };
}

function versesOf(s) {
  // "17,33,34" "8-11" "16,19-21" → [numbers], capped
  const out = [];
  for (const part of s.split(',')) {
    const r = /^\s*(\d+)\s*(?:[-–]\s*(\d+))?/.exec(part);
    if (!r) continue;
    const a = +r[1], b = r[2] ? +r[2] : a;
    for (let i = a; i <= b && out.length < 12; i++) out.push(i);
  }
  return out;
}

/**
 * Split a cross-reference note into pieces: plain strings and link objects.
 * The joined text of all pieces is exactly the input text (nothing changed).
 */
export function linkifyRefs(text, ctx) {
  const pieces = [];
  let book = ctx.b, chap = ctx.c;
  // split keeping separators: "(1) ", "; "
  const parts = text.split(/(\(\d+\)\s*|;\s*)/);
  for (const part of parts) {
    if (!part) continue;
    if (/^(\(\d+\)\s*|;\s*)$/.test(part)) { pieces.push(part); continue; }
    const lead = /^\s*/.exec(part)[0];
    const body = part.slice(lead.length);
    const trail = /[\s.]*$/.exec(body)[0];
    const core = body.slice(0, body.length - trail.length);
    let ref = null, m;
    if ((m = /^ст\.\s*(\d[\d,\s–-]*)$/.exec(core))) {
      const vs = versesOf(m[1]); ref = { b: ctx.b, c: ctx.c, vs };
    } else if ((m = /^гл\.\s*(\d+)(?::(\d[\d,\s–-]*))?$/.exec(core))) {
      book = ctx.b; chap = +m[1]; ref = { b: book, c: chap, vs: m[2] ? versesOf(m[2]) : [] };
    } else if ((m = /^((?:[1-4] )?[А-ЯЁ][а-яё]*\.?(?: [А-Я][а-я]*\.)?)\s+(\d+)(?::(\d[\d,\s–-]*))?(?:\s*[-–]\s*\d+(?::\d+)?)?$/.exec(core))) {
      const code = bookFromAbbr(m[1]);
      if (code) { book = code; chap = +m[2]; ref = { b: book, c: chap, vs: m[3] ? versesOf(m[3]) : [] }; }
    } else if ((m = /^(\d+):(\d[\d,\s–-]*)(?:\s*[-–]\s*\d+:\d+)?$/.exec(core))) {
      chap = +m[1]; ref = { b: book, c: chap, vs: versesOf(m[2]) };
    } else if ((m = /^(\d+)(?:\s*[-–]\s*\d+)?$/.exec(core)) && pieces.some(p => typeof p === 'object')) {
      chap = +m[1]; ref = { b: book, c: chap, vs: [] };
    }
    if (ref && core) {
      if (lead) pieces.push(lead);
      pieces.push({ text: core, ref });
      if (trail) pieces.push(trail);
    } else pieces.push(part);
  }
  return pieces;
}
