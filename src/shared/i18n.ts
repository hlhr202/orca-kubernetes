import { AR_MESSAGES } from './locales/ar.ts';
import { DE_MESSAGES } from './locales/de.ts';
import { EN_MESSAGES, type LocaleCatalog, type LocaleKey, type MessageKey } from './locales/en.ts';
import { ES_MESSAGES } from './locales/es.ts';
import { FR_MESSAGES } from './locales/fr.ts';
import { HE_MESSAGES } from './locales/he.ts';
import { JA_MESSAGES } from './locales/ja.ts';
import { KO_MESSAGES } from './locales/ko.ts';
import { NL_MESSAGES } from './locales/nl.ts';
import { PL_MESSAGES } from './locales/pl.ts';
import { PT_BR_MESSAGES } from './locales/pt-br.ts';
import { TR_MESSAGES } from './locales/tr.ts';
import { UK_MESSAGES } from './locales/uk.ts';
import { ZH_CN_MESSAGES } from './locales/zh-cn.ts';
import { ZH_TW_MESSAGES } from './locales/zh-tw.ts';

export const SUPPORTED_LOCALES = [
  'en',
  'zh-CN',
  'zh-TW',
  'ja',
  'ko',
  'de',
  'es',
  'fr',
  'pt-BR',
  'nl',
  'pl',
  'tr',
  'uk',
  'ar',
  'he',
] as const;

export type SupportedLocale = (typeof SUPPORTED_LOCALES)[number];

const CATALOGS: Record<SupportedLocale, LocaleCatalog> = {
  en: EN_MESSAGES,
  'zh-CN': ZH_CN_MESSAGES,
  'zh-TW': ZH_TW_MESSAGES,
  ja: JA_MESSAGES,
  ko: KO_MESSAGES,
  de: DE_MESSAGES,
  es: ES_MESSAGES,
  fr: FR_MESSAGES,
  'pt-BR': PT_BR_MESSAGES,
  nl: NL_MESSAGES,
  pl: PL_MESSAGES,
  tr: TR_MESSAGES,
  uk: UK_MESSAGES,
  ar: AR_MESSAGES,
  he: HE_MESSAGES,
};

const RTL_LANGS = new Set(['ar', 'he', 'iw', 'fa', 'ur']);

export function isRtlLocale(locale: string): boolean {
  const base = locale.trim().toLowerCase().split(/[-_]/)[0] ?? '';
  return RTL_LANGS.has(base);
}

export function resolveLocale(tag?: string): SupportedLocale {
  if (!tag || typeof tag !== 'string') {
    return 'en';
  }
  const normalized = tag.trim().toLowerCase().replace(/_/g, '-');
  if (!normalized) {
    return 'en';
  }

  // Traditional Chinese variants -> zh-TW
  if (
    normalized === 'zh-tw' ||
    normalized === 'zh-hk' ||
    normalized === 'zh-mo' ||
    normalized === 'zh-hant' ||
    normalized.startsWith('zh-hant-')
  ) {
    return 'zh-TW';
  }

  // Simplified Chinese / generic zh -> zh-CN
  if (
    normalized === 'zh' ||
    normalized === 'zh-cn' ||
    normalized === 'zh-sg' ||
    normalized === 'zh-hans' ||
    normalized.startsWith('zh-hans-') ||
    normalized.startsWith('zh-')
  ) {
    return 'zh-CN';
  }

  const base = normalized.split('-')[0] ?? '';
  switch (base) {
    case 'en':
      return 'en';
    case 'ja':
      return 'ja';
    case 'ko':
      return 'ko';
    case 'de':
      return 'de';
    case 'es':
      return 'es';
    case 'fr':
      return 'fr';
    case 'pt':
      return 'pt-BR';
    case 'nl':
      return 'nl';
    case 'pl':
      return 'pl';
    case 'tr':
      return 'tr';
    case 'uk':
      return 'uk';
    case 'ar':
      return 'ar';
    case 'he':
    case 'iw':
      return 'he';
    default:
      return 'en';
  }
}

export function getCatalog(locale?: string): LocaleCatalog {
  return CATALOGS[resolveLocale(locale)] ?? EN_MESSAGES;
}

/**
 * Single-pass opaque `{0}` interpolation.
 * Replacement values are never re-scanned, preventing placeholder injection.
 */
export function interpolateMessage(
  template: string,
  args: ReadonlyArray<string | number>
): string {
  if (args.length === 0) {
    return template;
  }
  return template.replace(/\{(\d+)\}/g, (match, indexStr: string) => {
    const idx = Number(indexStr);
    if (!Number.isInteger(idx) || idx < 0 || idx >= args.length) {
      return match;
    }
    return String(args[idx]);
  });
}

export function t(
  locale: string | undefined,
  key: MessageKey,
  ...args: Array<string | number>
): string {
  const resolved = resolveLocale(locale);
  const catalog = CATALOGS[resolved] ?? EN_MESSAGES;
  const template = catalog[key] ?? EN_MESSAGES[key] ?? key;
  return interpolateMessage(template, args);
}

export type { LocaleKey, MessageKey, LocaleCatalog };
