import type { LanguageCode } from './i18n';

export interface ResolveCmsTextOptions {
  language: LanguageCode | string;
  cmsValue?: string | null;
  builtInEnglish: string;
  translated?: string | null;
}

/**
 * Resolves localized display text with an optional CMS override:
 * - English: trimmed non-empty cmsValue wins over builtInEnglish.
 * - Other languages: trimmed non-empty cmsValue wins across all languages only when
 *   it differs from builtInEnglish (indicating an admin edit); otherwise uses
 *   non-empty translated text, or falls back to builtInEnglish.
 */
export function resolveCmsText({
  language,
  cmsValue,
  builtInEnglish,
  translated,
}: ResolveCmsTextOptions): string {
  const cleanCms = typeof cmsValue === 'string' ? cmsValue.trim() : '';

  if (language === 'en') {
    return cleanCms || builtInEnglish;
  }

  if (cleanCms && cleanCms !== builtInEnglish) {
    return cleanCms;
  }

  const cleanTranslated = typeof translated === 'string' ? translated.trim() : '';
  return cleanTranslated || builtInEnglish;
}
