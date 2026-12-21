import { HERO_FRAMES, type HeroFrame } from '../data/heroFrames';
import { HERO_MESSAGES, parseHead } from '../data/heroMessages';
import { resolveCmsText } from './cmsText';
import { TRANSLATIONS, type LanguageCode } from './i18n';
import type { HeroV6CardId, SiteContent, SiteHeroV6Content } from '../types';

export const HERO_V6_LIMITS = {
  line1: 26,
  highlight: 26,
  sub: 110,
  trust: 30,
  cardLabel: 14,
} as const;

export const HERO_TRUST_KEYS = [
  'hero_v6_trust_1',
  'hero_v6_trust_2',
  'hero_v6_trust_3',
] as const;

export const HERO_DEFAULT_LINKS = {
  primary: '/contact',
  secondary: '/portfolio',
} as const;

export interface HeroResolutionContext {
  siteContent?: Pick<SiteContent, 'hero'> | null;
  language: LanguageCode;
  t?: (key: string) => string;
}

export interface ResolvedHeroSlide {
  id: number;
  headText: string;
  subText: string;
}

export interface ResolvedHeroCta {
  label: string;
  link: string;
  isExternal: boolean;
}

export interface NormalizedHeroV6Slide {
  line1: string;
  highlight: string;
  sub: string;
}

export interface NormalizedHeroV6Draft {
  slides: NormalizedHeroV6Slide[];
  ctaPrimary: { label: string; link: string };
  ctaSecondary: { label: string; link: string };
  trust: [string, string, string];
  cardLabels: Record<HeroV6CardId, string>;
}

export interface HeroBuiltinSlideDefault {
  id: number;
  headKey: string;
  subKey: string;
  line1: string;
  highlight: string;
  sub: string;
}

export const HERO_BUILTIN_SLIDES: HeroBuiltinSlideDefault[] = HERO_MESSAGES.map((msg) => {
  const enHead = TRANSLATIONS.en[msg.headKey] || '';
  const parsed = parseHead(enHead);
  const line1 = (parsed[0] || []).map((s) => s.text).join('');
  const highlight = (parsed[1] || []).map((s) => s.text).join('');
  const sub = TRANSLATIONS.en[msg.subKey] || '';
  return {
    id: msg.id,
    headKey: msg.headKey,
    subKey: msg.subKey,
    line1,
    highlight,
    sub,
  };
});

/**
 * Strips HeroRotator control tokens ('|', '[[', ']]') and line breaks.
 */
export function sanitizeHeroTextInput(value: string): string {
  return value
    .replace(/\|/g, '')
    .replace(/\[\[/g, '')
    .replace(/\]\]/g, '')
    .replace(/[\r\n]+/g, '');
}

function splitParsedHead(raw: string | undefined): { line1: string; highlight: string } {
  if (!raw) return { line1: '', highlight: '' };
  const parsed = parseHead(raw);
  return {
    line1: (parsed[0] || []).map((s) => s.text).join(''),
    highlight: (parsed[1] || []).map((s) => s.text).join(''),
  };
}

export function isValidHeroLink(raw: string | undefined): boolean {
  if (typeof raw !== 'string') return true;
  const trimmed = raw.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/')) {
    return !trimmed.startsWith('//') && !trimmed.startsWith('/\\') && !/[\r\n\t]/.test(trimmed);
  }
  if (/^https:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      return parsed.protocol === 'https:';
    } catch {
      return false;
    }
  }
  return false;
}

export function sanitizeHeroLink(raw: string | undefined, fallbackLink: string): string {
  if (typeof raw !== 'string') return fallbackLink;
  const trimmed = raw.trim();
  if (!trimmed) return fallbackLink;
  if (trimmed.startsWith('/')) {
    if (!trimmed.startsWith('//') && !trimmed.startsWith('/\\') && !/[\r\n\t]/.test(trimmed)) {
      return trimmed;
    }
    return fallbackLink;
  }
  if (/^https:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'https:') {
        return trimmed;
      }
    } catch {
      return fallbackLink;
    }
  }
  return fallbackLink;
}

export function getResolvedHeroSlides(ctx: HeroResolutionContext): ResolvedHeroSlide[] {
  const v6Slides = ctx.siteContent?.hero?.v6?.slides;
  const langDict = ctx.language !== 'en' ? TRANSLATIONS[ctx.language] : undefined;

  return HERO_MESSAGES.map((msg, idx) => {
    const builtin = HERO_BUILTIN_SLIDES[idx];
    const override = Array.isArray(v6Slides) ? v6Slides[idx] : undefined;
    const cmsLine1 = typeof override?.line1 === 'string'
      ? sanitizeHeroTextInput(override.line1)
      : undefined;
    const cmsHighlight = typeof override?.highlight === 'string'
      ? sanitizeHeroTextInput(override.highlight)
      : undefined;
    const cmsSub = typeof override?.sub === 'string'
      ? sanitizeHeroTextInput(override.sub)
      : undefined;

    const translatedHead = splitParsedHead(langDict?.[msg.headKey]);
    const resolvedLine1 = resolveCmsText({
      language: ctx.language,
      cmsValue: cmsLine1,
      builtInEnglish: builtin.line1,
      translated: translatedHead.line1,
    });
    const resolvedHighlight = resolveCmsText({
      language: ctx.language,
      cmsValue: cmsHighlight,
      builtInEnglish: builtin.highlight,
      translated: translatedHead.highlight,
    });
    const headText = `${resolvedLine1}|[[${resolvedHighlight}]]`;

    const subText = resolveCmsText({
      language: ctx.language,
      cmsValue: cmsSub,
      builtInEnglish: builtin.sub,
      translated: langDict?.[msg.subKey],
    });

    return {
      id: msg.id,
      headText,
      subText,
    };
  });
}

export function getResolvedHeroCtas(ctx: HeroResolutionContext): {
  primary: ResolvedHeroCta;
  secondary: ResolvedHeroCta;
} {
  const v6 = ctx.siteContent?.hero?.v6;
  const langDict = ctx.language !== 'en' ? TRANSLATIONS[ctx.language] : undefined;

  const primaryLabel = resolveCmsText({
    language: ctx.language,
    cmsValue:
      typeof v6?.ctaPrimary?.label === 'string'
        ? sanitizeHeroTextInput(v6.ctaPrimary.label)
        : undefined,
    builtInEnglish: TRANSLATIONS.en.hero_v5_btn_proposal || '',
    translated: langDict?.hero_v5_btn_proposal,
  });

  const primaryLink = sanitizeHeroLink(v6?.ctaPrimary?.link, HERO_DEFAULT_LINKS.primary);

  const secondaryLabel = resolveCmsText({
    language: ctx.language,
    cmsValue:
      typeof v6?.ctaSecondary?.label === 'string'
        ? sanitizeHeroTextInput(v6.ctaSecondary.label)
        : undefined,
    builtInEnglish: TRANSLATIONS.en.hero_v5_btn_work || '',
    translated: langDict?.hero_v5_btn_work,
  });

  const secondaryLink = sanitizeHeroLink(v6?.ctaSecondary?.link, HERO_DEFAULT_LINKS.secondary);

  return {
    primary: {
      label: primaryLabel,
      link: primaryLink,
      isExternal: /^https:\/\//i.test(primaryLink),
    },
    secondary: {
      label: secondaryLabel,
      link: secondaryLink,
      isExternal: /^https:\/\//i.test(secondaryLink),
    },
  };
}

export function getResolvedHeroTrustItems(ctx: HeroResolutionContext): [string, string, string] {
  const trustOverrides = ctx.siteContent?.hero?.v6?.trust;
  const langDict = ctx.language !== 'en' ? TRANSLATIONS[ctx.language] : undefined;
  const resolved = HERO_TRUST_KEYS.map((key, idx) => {
    const rawOverride = Array.isArray(trustOverrides) ? trustOverrides[idx] : undefined;
    return resolveCmsText({
      language: ctx.language,
      cmsValue: typeof rawOverride === 'string' ? sanitizeHeroTextInput(rawOverride) : undefined,
      builtInEnglish: TRANSLATIONS.en[key] || '',
      translated: langDict?.[key],
    });
  });
  return [resolved[0], resolved[1], resolved[2]];
}

export function getResolvedHeroCardRailLabel(
  frame: Pick<HeroFrame, 'id' | 'label' | 'shortLabel' | 'labelKey'>,
  ctx: Pick<HeroResolutionContext, 'siteContent' | 'language'>
): string {
  const cardId = frame.id as HeroV6CardId;
  const rawOverride = ctx.siteContent?.hero?.v6?.cardLabels?.[cardId];
  return resolveCmsText({
    language: ctx.language,
    cmsValue: typeof rawOverride === 'string' ? sanitizeHeroTextInput(rawOverride) : undefined,
    builtInEnglish: frame.shortLabel ?? frame.label,
    translated: undefined,
  });
}

function emptyCardLabelsRecord(): Record<HeroV6CardId, string> {
  return HERO_FRAMES.reduce((acc, frame) => {
    acc[frame.id as HeroV6CardId] = '';
    return acc;
  }, {} as Record<HeroV6CardId, string>);
}

export function normalizeHeroV6Draft(v6?: SiteHeroV6Content | null): NormalizedHeroV6Draft {
  const slides: NormalizedHeroV6Slide[] = HERO_MESSAGES.map((_, idx) => {
    const src = Array.isArray(v6?.slides) ? v6?.slides[idx] : undefined;
    return {
      line1: typeof src?.line1 === 'string' ? sanitizeHeroTextInput(src.line1) : '',
      highlight: typeof src?.highlight === 'string' ? sanitizeHeroTextInput(src.highlight) : '',
      sub: typeof src?.sub === 'string' ? sanitizeHeroTextInput(src.sub) : '',
    };
  });

  const cardLabels = emptyCardLabelsRecord();
  if (v6?.cardLabels) {
    for (const frame of HERO_FRAMES) {
      const id = frame.id as HeroV6CardId;
      const val = v6.cardLabels[id];
      cardLabels[id] = typeof val === 'string' ? sanitizeHeroTextInput(val) : '';
    }
  }

  return {
    slides,
    ctaPrimary: {
      label: typeof v6?.ctaPrimary?.label === 'string' ? sanitizeHeroTextInput(v6.ctaPrimary.label) : '',
      link: typeof v6?.ctaPrimary?.link === 'string' ? v6.ctaPrimary.link : '',
    },
    ctaSecondary: {
      label: typeof v6?.ctaSecondary?.label === 'string' ? sanitizeHeroTextInput(v6.ctaSecondary.label) : '',
      link: typeof v6?.ctaSecondary?.link === 'string' ? v6.ctaSecondary.link : '',
    },
    trust: [
      typeof v6?.trust?.[0] === 'string' ? sanitizeHeroTextInput(v6.trust[0]) : '',
      typeof v6?.trust?.[1] === 'string' ? sanitizeHeroTextInput(v6.trust[1]) : '',
      typeof v6?.trust?.[2] === 'string' ? sanitizeHeroTextInput(v6.trust[2]) : '',
    ],
    cardLabels,
  };
}

export function compactHeroV6ForSave(draft: NormalizedHeroV6Draft): SiteHeroV6Content | undefined {
  const out: SiteHeroV6Content = {};

  const slideEntries = draft.slides.map((s) => {
    const entry: { line1?: string; highlight?: string; sub?: string } = {};
    const l1 = sanitizeHeroTextInput(s.line1).trim();
    const hl = sanitizeHeroTextInput(s.highlight).trim();
    const sub = sanitizeHeroTextInput(s.sub).trim();
    if (l1) entry.line1 = l1;
    if (hl) entry.highlight = hl;
    if (sub) entry.sub = sub;
    return entry;
  });
  if (slideEntries.some((s) => s.line1 || s.highlight || s.sub)) {
    out.slides = slideEntries;
  }

  const pLabel = sanitizeHeroTextInput(draft.ctaPrimary.label).trim();
  const pLink = draft.ctaPrimary.link.trim();
  if (pLabel || pLink) {
    out.ctaPrimary = {
      ...(pLabel ? { label: pLabel } : {}),
      ...(pLink ? { link: pLink } : {}),
    };
  }

  const sLabel = sanitizeHeroTextInput(draft.ctaSecondary.label).trim();
  const sLink = draft.ctaSecondary.link.trim();
  if (sLabel || sLink) {
    out.ctaSecondary = {
      ...(sLabel ? { label: sLabel } : {}),
      ...(sLink ? { link: sLink } : {}),
    };
  }

  const trustTrimmed = draft.trust.map((item) => sanitizeHeroTextInput(item).trim());
  if (trustTrimmed.some(Boolean)) {
    out.trust = trustTrimmed.map((item) => (item ? item : undefined));
  }

  const cardLabelsOut: Partial<Record<HeroV6CardId, string>> = {};
  for (const frame of HERO_FRAMES) {
    const id = frame.id as HeroV6CardId;
    const val = sanitizeHeroTextInput(draft.cardLabels[id] || '').trim();
    if (val) {
      cardLabelsOut[id] = val;
    }
  }
  if (Object.keys(cardLabelsOut).length > 0) {
    out.cardLabels = cardLabelsOut;
  }

  return Object.keys(out).length > 0 ? out : undefined;
}
