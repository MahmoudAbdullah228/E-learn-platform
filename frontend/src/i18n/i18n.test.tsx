import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LanguageToggle } from '@/components/common/LanguageToggle';
import { getDirection, getLanguage, setLanguage, useTranslation } from './index';
import arMessages from './locales/ar.json';
import enMessages from './locales/en.json';

function collectLeafEntries(
  obj: Record<string, unknown>,
  prefix = '',
): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === 'string') {
      result[path] = value;
    } else if (value && typeof value === 'object' && !Array.isArray(value)) {
      Object.assign(result, collectLeafEntries(value as Record<string, unknown>, path));
    }
  }
  return result;
}

function extractPlaceholders(text: string): string[] {
  return [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
}

function SampleLocalizedConsumer() {
  const { t, lang, dir, isRtl } = useTranslation();
  return (
    <div>
      <LanguageToggle />
      <p data-testid="meta">{`${lang}:${dir}:${isRtl ? 'rtl' : 'ltr'}`}</p>
      <p data-testid="heading">{t('public.heroTitleLine1')}</p>
      <p data-testid="nav-home">{t('nav.home')}</p>
    </div>
  );
}

describe('i18n locales and runtime language toggle', () => {
  beforeEach(() => {
    window.localStorage.clear();
    setLanguage('en');
  });

  afterEach(() => {
    window.localStorage.clear();
    setLanguage('en');
  });

  it('keeps exact key and placeholder parity between en.json and ar.json', () => {
    const enLeaves = collectLeafEntries(enMessages);
    const arLeaves = collectLeafEntries(arMessages);

    const enKeys = Object.keys(enLeaves).sort();
    const arKeys = Object.keys(arLeaves).sort();

    expect(arKeys).toEqual(enKeys);

    for (const key of enKeys) {
      expect(enLeaves[key].trim().length, `empty en key: ${key}`).toBeGreaterThan(0);
      expect(arLeaves[key].trim().length, `empty ar key: ${key}`).toBeGreaterThan(0);
      expect(
        extractPlaceholders(arLeaves[key]),
        `placeholder mismatch at ${key}`,
      ).toEqual(extractPlaceholders(enLeaves[key]));
    }
  });

  it('defaults to English (ltr) and switches to Arabic (rtl) via LanguageToggle', () => {
    render(<SampleLocalizedConsumer />);

    expect(getLanguage()).toBe('en');
    expect(getDirection()).toBe('ltr');
    expect(document.documentElement.lang).toBe('en');
    expect(document.documentElement.dir).toBe('ltr');
    expect(screen.getByTestId('meta')).toHaveTextContent('en:ltr:ltr');
    expect(screen.getByTestId('heading')).toHaveTextContent('Learn New Skills.');
    expect(screen.getByTestId('nav-home')).toHaveTextContent('Home');

    const toggleBtn = screen.getByTestId('language-toggle');
    expect(toggleBtn).toHaveTextContent('العربية');
    fireEvent.click(toggleBtn);

    expect(getLanguage()).toBe('ar');
    expect(getDirection()).toBe('rtl');
    expect(document.documentElement.lang).toBe('ar');
    expect(document.documentElement.dir).toBe('rtl');
    expect(window.localStorage.getItem('pathly_lang')).toBe('ar');
    expect(screen.getByTestId('meta')).toHaveTextContent('ar:rtl:rtl');
    expect(screen.getByTestId('heading')).toHaveTextContent('تعلّم مهارات جديدة.');
    expect(screen.getByTestId('nav-home')).toHaveTextContent('الرئيسية');
    expect(toggleBtn).toHaveTextContent('English');

    fireEvent.click(toggleBtn);

    expect(getLanguage()).toBe('en');
    expect(document.documentElement.lang).toBe('en');
    expect(document.documentElement.dir).toBe('ltr');
    expect(window.localStorage.getItem('pathly_lang')).toBe('en');
  });
});
