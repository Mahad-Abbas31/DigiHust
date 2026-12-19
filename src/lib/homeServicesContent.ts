import { TRANSLATIONS, type LanguageCode } from './i18n';
import type {
  HomeServiceCardKey,
  HomeServiceCardOverride,
  SiteContent,
} from '../types';

export const HOME_SERVICES_LIMITS = {
  title: 25,       // longest built-in shortTitle (17) + 8
  description: 115, // ceil(longest built-in desc (92) * 1.25)
  maxBytes: 300 * 1024,
  minWidth: 800,
  minAspect: 1.05,
  maxAspect: 1.20,
} as const;

export const ALLOWED_SERVICE_IMAGE_TYPES = [
  'image/webp',
  'image/png',
  'image/jpeg',
] as const;

export interface ServiceImagePair {
  light: string;
  dark: string;
}

export interface HomeServiceCardDefinition {
  id: HomeServiceCardKey;
  number: string;
  titleKey: string;
  shortTitleKey: string;
  descKey: string;
  route: string;
  image: ServiceImagePair;
}

export const HOME_SERVICE_IMAGES: Record<HomeServiceCardKey, ServiceImagePair> = {
  's-web': {
    light: '/images/services/light/web-mobile.webp',
    dark: '/images/services/dark/web-mobile.webp',
  },
  's-creative': {
    light: '/images/services/light/ui-ux-branding.webp',
    dark: '/images/services/dark/ui-ux-branding.webp',
  },
  's-ai': {
    light: '/images/services/light/ai-automation.webp',
    dark: '/images/services/dark/ai-automation.webp',
  },
  's-marketing': {
    light: '/images/services/light/marketing-seo.webp',
    dark: '/images/services/dark/marketing-seo.webp',
  },
  's-cybersecurity': {
    light: '/images/services/light/cybersecurity.webp',
    dark: '/images/services/dark/cybersecurity.webp',
  },
  's-data-intelligence': {
    light: '/images/services/light/data-analytics.webp',
    dark: '/images/services/dark/data-analytics.webp',
  },
  's-strategy': {
    light: '/images/services/light/business-strategy.webp',
    dark: '/images/services/dark/business-strategy.webp',
  },
  's-cloud-devops': {
    light: '/images/services/light/cloud-devops.webp',
    dark: '/images/services/dark/cloud-devops.webp',
  },
};

export const HOME_SERVICE_CARDS: HomeServiceCardDefinition[] = [
  {
    id: 's-web',
    number: '01',
    titleKey: 'service_feat_web_title',
    shortTitleKey: 'service_feat_web_short',
    route: '/services/saas-mvp-development',
    image: HOME_SERVICE_IMAGES['s-web'],
    descKey: 'service_feat_web_desc',
  },
  {
    id: 's-creative',
    number: '02',
    titleKey: 'service_feat_creative_title',
    shortTitleKey: 'service_feat_creative_short',
    route: '/services/brand-identity-design-system',
    image: HOME_SERVICE_IMAGES['s-creative'],
    descKey: 'service_feat_creative_desc',
  },
  {
    id: 's-ai',
    number: '03',
    titleKey: 'service_feat_ai_title',
    shortTitleKey: 'service_feat_ai_short',
    route: '/services/ai-workflow-automation',
    image: HOME_SERVICE_IMAGES['s-ai'],
    descKey: 'service_feat_ai_desc',
  },
  {
    id: 's-marketing',
    number: '04',
    titleKey: 'service_feat_marketing_title',
    shortTitleKey: 'service_feat_marketing_short',
    route: '/services/digital-marketing-seo',
    image: HOME_SERVICE_IMAGES['s-marketing'],
    descKey: 'service_feat_marketing_desc',
  },
  {
    id: 's-cybersecurity',
    number: '05',
    titleKey: 'service_feat_cyber_title',
    shortTitleKey: 'service_feat_cyber_short',
    route: '/services/cybersecurity-audit',
    image: HOME_SERVICE_IMAGES['s-cybersecurity'],
    descKey: 'service_feat_cyber_desc',
  },
  {
    id: 's-data-intelligence',
    number: '06',
    titleKey: 'service_feat_data_title',
    shortTitleKey: 'service_feat_data_short',
    route: '/services/data-intelligence-analytics',
    image: HOME_SERVICE_IMAGES['s-data-intelligence'],
    descKey: 'service_feat_data_desc',
  },
  {
    id: 's-strategy',
    number: '07',
    titleKey: 'service_feat_strategy_title',
    shortTitleKey: 'service_feat_strategy_short',
    route: '/services#s-strategy',
    image: HOME_SERVICE_IMAGES['s-strategy'],
    descKey: 'service_feat_strategy_desc',
  },
  {
    id: 's-cloud-devops',
    number: '08',
    titleKey: 'service_feat_cloud_title',
    shortTitleKey: 'service_feat_cloud_short',
    route: '/services#s-cloud-devops',
    image: HOME_SERVICE_IMAGES['s-cloud-devops'],
    descKey: 'service_feat_cloud_desc',
  },
];

export interface ResolvedHomeServiceCard {
  id: HomeServiceCardKey;
  number: string;
  route: string;
  title: string;
  altTitle: string;
  description: string;
  imageLight: string;
  imageDark: string;
}

export interface NormalizedHomeServiceCardDraft {
  title: string;
  description: string;
  imageLight: string;
  imageDark: string;
}

export type NormalizedHomeServicesDraft = Record<
  HomeServiceCardKey,
  NormalizedHomeServiceCardDraft
>;

export function isValidHomeServiceImageUrl(raw: unknown): boolean {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed || /[\r\n\t]/.test(trimmed)) return false;

  if (trimmed.startsWith('/')) {
    return !trimmed.startsWith('//') && !trimmed.startsWith('/\\');
  }

  if (/^https:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      return parsed.protocol === 'https:' && parsed.hostname.length > 0;
    } catch {
      return false;
    }
  }

  return false;
}

export function sanitizeHomeServiceImageUrl(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  return isValidHomeServiceImageUrl(trimmed) ? trimmed : fallback;
}

export function validateServiceCardDimensions(width: number, height: number): string | null {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return 'Could not read image dimensions.';
  }
  if (width < HOME_SERVICES_LIMITS.minWidth) {
    return `Image width (${width} px) must be at least ${HOME_SERVICES_LIMITS.minWidth} px.`;
  }
  const ratio = width / height;
  if (ratio < HOME_SERVICES_LIMITS.minAspect || ratio > HOME_SERVICES_LIMITS.maxAspect) {
    return `Aspect ratio (${ratio.toFixed(2)}) must be between ${HOME_SERVICES_LIMITS.minAspect.toFixed(2)} and ${HOME_SERVICES_LIMITS.maxAspect.toFixed(2)} (recommended 996 × 884 px).`;
  }
  return null;
}

export function validateServiceCardPastedUrlSyntax(raw: unknown): string | null {
  if (typeof raw !== 'string') return 'Enter an https:// image link.';
  const trimmed = raw.trim();
  if (!trimmed) return 'Enter an https:// image link.';
  if (/[\r\n\t]/.test(trimmed) || !/^https:\/\//i.test(trimmed)) {
    return 'Link must start with https:// (http://, data:, javascript:, and relative links are not allowed).';
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' || parsed.hostname.length === 0) {
      return 'Link must be a valid https:// URL.';
    }
  } catch {
    return 'Link must be a valid https:// URL.';
  }
  return null;
}

export async function validateServiceCardPastedImageUrl(
  raw: string
): Promise<{ validUrl?: string; error?: string }> {
  const syntaxError = validateServiceCardPastedUrlSyntax(raw);
  if (syntaxError) return { error: syntaxError };

  const trimmed = raw.trim();
  try {
    const dims = await new Promise<{ width: number; height: number }>((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        resolve({ width: img.naturalWidth, height: img.naturalHeight });
      };
      img.onerror = () => {
        reject(new Error('Could not load an image from this link'));
      };
      img.src = trimmed;
    });

    const dimError = validateServiceCardDimensions(dims.width, dims.height);
    if (dimError) return { error: dimError };
    return { validUrl: trimmed };
  } catch {
    return { error: 'Could not load an image from this link' };
  }
}

export function hasHomeServiceOwnTranslation(language: LanguageCode, key: string): boolean {
  return Boolean(TRANSLATIONS[language]?.[key]);
}

function defaultTranslate(language: LanguageCode | string, key: string): string {
  const dict = TRANSLATIONS[language as LanguageCode];
  if (dict && dict[key]) return dict[key];
  return TRANSLATIONS.en[key] || '';
}

export function getResolvedHomeServices(
  siteContent: Pick<SiteContent, 'homeServices'> | null | undefined,
  language: LanguageCode | string,
  hasOwnTranslation: (key: string) => boolean = (key) =>
    hasHomeServiceOwnTranslation(language as LanguageCode, key)
): ResolvedHomeServiceCard[] {
  const overrides = siteContent?.homeServices;

  return HOME_SERVICE_CARDS.map((card) => {
    const ov: HomeServiceCardOverride | undefined = overrides?.[card.id];
    const builtinShortTitle = defaultTranslate(language, card.shortTitleKey);
    const builtinFullTitle = defaultTranslate(language, card.titleKey);
    const builtinTitle = builtinShortTitle || builtinFullTitle;
    const builtinDesc = defaultTranslate(language, card.descKey);

    const rawTitle = typeof ov?.title === 'string' ? ov.title.trim() : '';
    const canOverrideTitle =
      rawTitle.length > 0 && (language === 'en' || !hasOwnTranslation(card.shortTitleKey));
    const title = canOverrideTitle ? rawTitle : builtinTitle;
    const altTitle = canOverrideTitle ? rawTitle : builtinFullTitle || title;

    const rawDesc = typeof ov?.description === 'string' ? ov.description.trim() : '';
    const canOverrideDesc =
      rawDesc.length > 0 && (language === 'en' || !hasOwnTranslation(card.descKey));
    const description = canOverrideDesc ? rawDesc : builtinDesc;

    const imageLight = sanitizeHomeServiceImageUrl(ov?.imageLight, card.image.light);
    const imageDark = sanitizeHomeServiceImageUrl(ov?.imageDark, card.image.dark);

    return {
      id: card.id,
      number: card.number,
      route: card.route,
      title,
      altTitle,
      description,
      imageLight,
      imageDark,
    };
  });
}

export function validateServiceCardImageMeta(meta: {
  type: string;
  size: number;
  width: number;
  height: number;
}): string | null {
  if (!(ALLOWED_SERVICE_IMAGE_TYPES as readonly string[]).includes(meta.type)) {
    return 'Invalid file type. Allowed formats: WebP, PNG, or JPEG.';
  }
  if (meta.size > HOME_SERVICES_LIMITS.maxBytes) {
    return 'File is too large. Maximum size is 300 KB.';
  }
  return validateServiceCardDimensions(meta.width, meta.height);
}

export async function validateServiceCardImageFile(file: File): Promise<string | null> {
  if (!(ALLOWED_SERVICE_IMAGE_TYPES as readonly string[]).includes(file.type)) {
    return 'Invalid file type. Allowed formats: WebP, PNG, or JPEG.';
  }
  if (file.size > HOME_SERVICES_LIMITS.maxBytes) {
    return 'File is too large. Maximum size is 300 KB.';
  }

  let width = 0;
  let height = 0;

  try {
    if (typeof createImageBitmap === 'function') {
      const bitmap = await createImageBitmap(file);
      width = bitmap.width;
      height = bitmap.height;
      bitmap.close();
    } else {
      const dims = await new Promise<{ width: number; height: number }>((resolve, reject) => {
        const objectUrl = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
          URL.revokeObjectURL(objectUrl);
          resolve({ width: img.naturalWidth, height: img.naturalHeight });
        };
        img.onerror = () => {
          URL.revokeObjectURL(objectUrl);
          reject(new Error('Image decode failed'));
        };
        img.src = objectUrl;
      });
      width = dims.width;
      height = dims.height;
    }
  } catch {
    return 'Could not read image dimensions.';
  }

  return validateServiceCardImageMeta({
    type: file.type,
    size: file.size,
    width,
    height,
  });
}

export function normalizeHomeServicesDraft(
  raw?: Partial<Record<HomeServiceCardKey, HomeServiceCardOverride>> | null
): NormalizedHomeServicesDraft {
  const draft = {} as NormalizedHomeServicesDraft;
  for (const card of HOME_SERVICE_CARDS) {
    const src = raw?.[card.id];
    draft[card.id] = {
      title: typeof src?.title === 'string' ? src.title : '',
      description: typeof src?.description === 'string' ? src.description : '',
      imageLight: typeof src?.imageLight === 'string' ? src.imageLight : '',
      imageDark: typeof src?.imageDark === 'string' ? src.imageDark : '',
    };
  }
  return draft;
}

export function compactHomeServicesForSave(
  draft: NormalizedHomeServicesDraft
): Partial<Record<HomeServiceCardKey, HomeServiceCardOverride>> | undefined {
  const out: Partial<Record<HomeServiceCardKey, HomeServiceCardOverride>> = {};
  for (const card of HOME_SERVICE_CARDS) {
    const item = draft[card.id];
    const entry: HomeServiceCardOverride = {};
    const title = item.title.trim();
    const description = item.description.trim();
    const imageLight = item.imageLight.trim();
    const imageDark = item.imageDark.trim();

    if (title) entry.title = title;
    if (description) entry.description = description;
    if (imageLight) entry.imageLight = imageLight;
    if (imageDark) entry.imageDark = imageDark;

    if (Object.keys(entry).length > 0) {
      out[card.id] = entry;
    }
  }
  return Object.keys(out).length > 0 ? out : undefined;
}
