/**
 * Interface text in English without a key per string: every text the app draws goes through `AppText` (ThemedText
 * builds on it), which looks the Italian text up here when the language is English. Exact strings first, then the
 * templates with {0}, {1}… (built from source strings like `Mese ${n}`), whose filled-in parts are translated too
 * when they are themselves interface words. Anything not in the dictionary stays as it is (content such as food and
 * exercise names, or the texts the plan engine writes).
 */
import type { Language } from './language';
import { EN_EXACT, EN_PATTERNS } from './en-ui';

const norm = (s: string) => s.replace(/\s+/g, ' ').trim();

type Pattern = { re: RegExp; en: string; order: number[] };
let patterns: Pattern[] | null = null;
function compiled(): Pattern[] {
  if (patterns) return patterns;
  patterns = Object.entries(EN_PATTERNS)
    // too generic to be safe ("{0} di {1}", "{0}: {1}"): they would rewrite content such as food names
    .filter(([it]) => it.replace(/\{\d+\}/g, '').replace(/[^a-zA-ZÀ-ÿ]/g, '').length >= 4)
    .map(([it, en]) => {
      const order: number[] = [];
      const src = it
        .split(/(\{\d+\})/)
        .map((part) => {
          const m = part.match(/^\{(\d+)\}$/);
          if (m) {
            order.push(Number(m[1]));
            return '(.*?)';
          }
          return part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        })
        .join('');
      return { re: new RegExp(`^${src}$`, 'i'), en, order, len: it.length };
    })
    // the most specific (longest fixed text) first
    .sort((a, b) => b.len - a.len)
    .map(({ re, en, order }) => ({ re, en, order }));
  return patterns;
}

const cache = new Map<string, string>();
const lead = (t: string) => t.match(/^\s*/)?.[0] ?? '';
const trail = (t: string) => t.match(/\s*$/)?.[0] ?? '';

/** The English for an Italian interface text, or the text itself. */
export function toEnglish(text: string): string {
  const hit = cache.get(text);
  if (hit !== undefined) return hit;
  const core = norm(text);
  let out = text;
  // labels drawn in capitals ("ALIMENTAZIONE", "MESE 2 DI 6") are looked up in their normal case
  const normal = core.charAt(0) + core.slice(1).toLowerCase();
  const shout = /[A-ZÀ-Ý]{2}/.test(core) && core === core.toUpperCase() && normal !== core;
  if (shout) {
    const en = toEnglish(normal);
    const back = en === normal ? core : en.toUpperCase();
    cache.set(text, lead(text) + back + trail(text));
    return lead(text) + back + trail(text);
  }
  if (core) {
    const exact = EN_EXACT[core];
    if (exact !== undefined) out = lead(text) + exact + trail(text);
    else {
      for (const p of compiled()) {
        const m = core.match(p.re);
        if (!m) continue;
        const values: string[] = [];
        p.order.forEach((slot, i) => {
          const v = m[i + 1] ?? '';
          values[slot] = EN_EXACT[v] ?? EN_EXACT[v.charAt(0).toUpperCase() + v.slice(1)]?.toLowerCase() ?? v;
        });
        out = lead(text) + p.en.replace(/\{(\d+)\}/g, (_, n) => values[Number(n)] ?? '') + trail(text);
        break;
      }
      // "Colazione · 07:30", "30 anni · Donna": the pieces between the dots, one by one
      if (out === text && core.includes(' · ')) {
        const parts = core.split(' · ');
        const en = parts.map((x) => toEnglish(x));
        if (en.some((x, i) => x !== parts[i])) out = lead(text) + en.join(' · ') + trail(text);
      }
    }
  }
  if (cache.size > 5000) cache.clear();
  cache.set(text, out);
  return out;
}

export function translateFor(language: Language, text: string): string {
  return language === 'en' ? toEnglish(text) : text;
}
