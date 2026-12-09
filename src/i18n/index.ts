import { en } from './locales/en';
import { es } from './locales/es';
import { fr, type Messages } from './locales/fr';
import { ja } from './locales/ja';
import { ko } from './locales/ko';

export const LOCALES = { fr, en, es, ko, ja } satisfies Record<string, Messages>;
export type Locale = keyof typeof LOCALES;
const STORAGE_KEY = 'shincao.locale';

export const isLocale = (value: string): value is Locale => Object.hasOwn(LOCALES, value);

export function detectLocale(saved: string | null, browser: string): Locale {
  if (saved && isLocale(saved)) return saved;
  const short = browser.slice(0, 2).toLowerCase();
  return isLocale(short) ? short : 'en';
}

export function loadLocale(): Locale {
  let saved: string | null = null;
  try { saved = localStorage.getItem(STORAGE_KEY); } catch { /* storage blocked */ }
  return detectLocale(saved, navigator.language);
}

export function saveLocale(locale: Locale): void {
  try { localStorage.setItem(STORAGE_KEY, locale); } catch { /* storage blocked */ }
}

export function translate(locale: Locale, key: keyof Messages, value?: number): string {
  // A text missing in this language (new key from a content pack): English, then the key itself.
  const text = (LOCALES[locale] as Record<string, string>)[key] ?? (LOCALES.en as Record<string, string>)[key] ?? String(key);
  return value === undefined ? text : text.replace('{value}', String(value));
}
