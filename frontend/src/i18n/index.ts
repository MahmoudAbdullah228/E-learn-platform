import { useCallback, useSyncExternalStore } from 'react';
import arMessages from './locales/ar.json';
import enMessages from './locales/en.json';

export type AppLanguage = 'en' | 'ar';
export type TextDirection = 'ltr' | 'rtl';

const STORAGE_KEY = 'pathly_lang';
const dictionaries: Record<AppLanguage, Record<string, unknown>> = {
  en: enMessages,
  ar: arMessages,
};

const listeners = new Set<() => void>();

function readInitialLanguage(): AppLanguage {
  if (typeof window === 'undefined') return 'en';
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    return saved === 'ar' ? 'ar' : 'en';
  } catch {
    return 'en';
  }
}

function applyDocumentLocale(lang: AppLanguage) {
  if (typeof document === 'undefined') return;
  const dir: TextDirection = lang === 'ar' ? 'rtl' : 'ltr';
  document.documentElement.lang = lang;
  document.documentElement.dir = dir;
}

let currentLanguage: AppLanguage = readInitialLanguage();
applyDocumentLocale(currentLanguage);

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): AppLanguage {
  return currentLanguage;
}

export function getLanguage(): AppLanguage {
  return currentLanguage;
}

export function getDirection(lang: AppLanguage = currentLanguage): TextDirection {
  return lang === 'ar' ? 'rtl' : 'ltr';
}

export function setLanguage(next: AppLanguage) {
  if (next === currentLanguage) return;
  currentLanguage = next;
  applyDocumentLocale(next);
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_KEY, next);
    }
  } catch {
    // Ignore storage errors in restricted environments.
  }
  for (const listener of listeners) {
    listener();
  }
}

export function toggleLanguage() {
  setLanguage(currentLanguage === 'en' ? 'ar' : 'en');
}

function lookupPath(source: Record<string, unknown>, key: string): string | undefined {
  const parts = key.split('.');
  let current: unknown = source;
  for (const part of parts) {
    if (!current || typeof current !== 'object' || !(part in current)) {
      return undefined;
    }
    current = (current as Record<string, unknown>)[part];
  }
  return typeof current === 'string' ? current : undefined;
}

export type TranslationParams = Record<string, string | number>;

function interpolate(template: string, params?: TranslationParams): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, token: string) =>
    token in params ? String(params[token]) : match,
  );
}

export function translate(
  key: string,
  params?: TranslationParams,
  lang: AppLanguage = currentLanguage,
): string {
  const localized = lookupPath(dictionaries[lang], key);
  const fallback = lang === 'en' ? undefined : lookupPath(dictionaries.en, key);
  const raw = localized ?? fallback ?? key;
  return interpolate(raw, params);
}

export function useLanguage(): AppLanguage {
  return useSyncExternalStore(subscribe, getSnapshot, () => 'en');
}

export function useTranslation() {
  const lang = useLanguage();
  const dir = getDirection(lang);
  const t = useCallback(
    (key: string, params?: TranslationParams) => translate(key, params, lang),
    [lang],
  );
  return { lang, dir, isRtl: dir === 'rtl', setLanguage, toggleLanguage, t };
}
