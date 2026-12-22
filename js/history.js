// „В онова време“: what a word or custom meant to the people of the time (data/history.json).
import { linkNote } from './realia.js';

export function createHistory(getJSON) {
  let data = null;
  const load = () => data || (data = getJSON('data/history.json').catch(e => { data = null; throw e; }));

  /** topics for a key; id = packed verse, or null when the word is opened outside a verse */
  async function topicsFor(key, id) {
    const D = await load();
    return (D.byKey[key] || []).map(i => D.topics[i]).filter(t => !t.r || (id != null && t.r.some(([a, b]) => id >= a && id <= b)));
  }

  function topicHtml(t, esc) {
    const row = (label, s, cls = '') => (s ? `<p class="hs-row ${cls}"><b>${label}</b> ${linkNote(s, esc)}</p>` : '');
    return `<details class="pw-hist"><summary><span class="hs-k">В онова време</span><span class="hs-t">${esc(t.t)}</span></summary><div class="hs-body">` +
      t.p.map(x => `<p class="hs-row">${linkNote(x, esc)}</p>`).join('') +
      row('Какво променя в текста:', t.v, 'hs-v') + row('Не е сигурно:', t.u, 'hs-u') + row('Източници:', t.s, 'hs-s') + `</div></details>`;
  }

  /** popup section, or '' */
  async function sectionHtml(key, id, esc) {
    const ts = await topicsFor(key, id).catch(() => []);
    return ts.length ? `<section class="pw-sec pw-hists">${ts.map(t => topicHtml(t, esc)).join('')}</section>` : '';
  }
  return { sectionHtml, topicsFor };
}
