import { EN_MESSAGES, type LocaleCatalog, type LocaleKey } from './locales/en.ts';
import { ZH_CN_MESSAGES } from './locales/zh-cn.ts';

export type SupportedLocale = 'en' | 'zh-CN';

const CATALOGS: Record<SupportedLocale, LocaleCatalog> = {
  en: EN_MESSAGES,
  'zh-CN': ZH_CN_MESSAGES,
};

const RTL_LANGS = new Set(['ar', 'he', 'fa', 'ur']);

export function isRtlLocale(locale: string): boolean {
  const base = locale.trim().toLowerCase().split(/[-_]/)[0] ?? '';
  return RTL_LANGS.has(base);
}

export function resolveLocale(tag?: string): SupportedLocale {
  if (!tag || typeof tag !== 'string') {
    return 'en';
  }
  const normalized = tag.trim().toLowerCase().replace(/_/g, '-');
  if (
    normalized === 'zh' ||
    normalized === 'zh-cn' ||
    normalized === 'zh-hans' ||
    normalized.startsWith('zh-hans-') ||
    normalized === 'zh-sg'
  ) {
    return 'zh-CN';
  }
  return 'en';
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
  key: LocaleKey,
  ...args: Array<string | number>
): string {
  const resolved = resolveLocale(locale);
  const catalog = CATALOGS[resolved] ?? EN_MESSAGES;
  const template = catalog[key] ?? EN_MESSAGES[key] ?? key;
  return interpolateMessage(template, args);
}

export type { LocaleKey, LocaleCatalog };
