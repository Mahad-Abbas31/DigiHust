import { resolveCmsText } from './cmsText';
import { TRANSLATIONS, type LanguageCode } from './i18n';
import { safeUrl } from './safeUrl';
import type {
  HomeServiceCardKey,
  HomeServiceCardOverride,
  ManagedHomeServiceItem,
  SiteContent,
} from '../types';

export const HOME_SERVICES_LIMITS = {
  title: 80,
  description: 120,
  pageDescription: 4000,
  maxCards: 24,
  minCards: 1,
  maxBytes: 300 * 1024,
} as const;

export const ALLOWED_SERVICE_IMAGE_TYPES = [
  'image/webp',
  'image/png',
  'image/jpeg',
] as const;

// Legacy redirect suffixes in App.tsx that must never be claimed as custom slugs
const RESERVED_SERVICE_SLUGS = new Set([
  'web-development',
  'creative-design',
  'digital-marketing',
  'cybersecurity',
  'data-intelligence',
]);

export interface ServiceImagePair {
  light: string;
  dark: string;
}

export interface HomeServiceCardDefinition {
  id: HomeServiceCardKey;
  slug: string;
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
    slug: 'saas-mvp-development',
    number: '01',
    titleKey: 'service_feat_web_title',
    shortTitleKey: 'service_feat_web_short',
    route: '/services/saas-mvp-development',
    image: HOME_SERVICE_IMAGES['s-web'],
    descKey: 'service_feat_web_desc',
  },
  {
    id: 's-creative',
    slug: 'brand-identity-design-system',
    number: '02',
    titleKey: 'service_feat_creative_title',
    shortTitleKey: 'service_feat_creative_short',
    route: '/services/brand-identity-design-system',
    image: HOME_SERVICE_IMAGES['s-creative'],
    descKey: 'service_feat_creative_desc',
  },
  {
    id: 's-ai',
    slug: 'ai-workflow-automation',
    number: '03',
    titleKey: 'service_feat_ai_title',
    shortTitleKey: 'service_feat_ai_short',
    route: '/services/ai-workflow-automation',
    image: HOME_SERVICE_IMAGES['s-ai'],
    descKey: 'service_feat_ai_desc',
  },
  {
    id: 's-marketing',
    slug: 'digital-marketing-seo',
    number: '04',
    titleKey: 'service_feat_marketing_title',
    shortTitleKey: 'service_feat_marketing_short',
    route: '/services/digital-marketing-seo',
    image: HOME_SERVICE_IMAGES['s-marketing'],
    descKey: 'service_feat_marketing_desc',
  },
  {
    id: 's-cybersecurity',
    slug: 'cybersecurity-audit',
    number: '05',
    titleKey: 'service_feat_cyber_title',
    shortTitleKey: 'service_feat_cyber_short',
    route: '/services/cybersecurity-audit',
    image: HOME_SERVICE_IMAGES['s-cybersecurity'],
    descKey: 'service_feat_cyber_desc',
  },
  {
    id: 's-data-intelligence',
    slug: 'data-intelligence-analytics',
    number: '06',
    titleKey: 'service_feat_data_title',
    shortTitleKey: 'service_feat_data_short',
    route: '/services/data-intelligence-analytics',
    image: HOME_SERVICE_IMAGES['s-data-intelligence'],
    descKey: 'service_feat_data_desc',
  },
  {
    id: 's-strategy',
    slug: 'business-strategy',
    number: '07',
    titleKey: 'service_feat_strategy_title',
    shortTitleKey: 'service_feat_strategy_short',
    route: '/services#s-strategy',
    image: HOME_SERVICE_IMAGES['s-strategy'],
    descKey: 'service_feat_strategy_desc',
  },
  {
    id: 's-cloud-devops',
    slug: 'cloud-devops',
    number: '08',
    titleKey: 'service_feat_cloud_title',
    shortTitleKey: 'service_feat_cloud_short',
    route: '/services#s-cloud-devops',
    image: HOME_SERVICE_IMAGES['s-cloud-devops'],
    descKey: 'service_feat_cloud_desc',
  },
];

const BUILTIN_BY_KEY: Record<HomeServiceCardKey, HomeServiceCardDefinition> =
  HOME_SERVICE_CARDS.reduce(
    (acc, card) => {
      acc[card.id] = card;
      return acc;
    },
    {} as Record<HomeServiceCardKey, HomeServiceCardDefinition>
  );

export interface ResolvedHomeServiceCard {
  id: string;
  slug: string;
  builtInKey?: HomeServiceCardKey;
  number: string;
  route: string;
  title: string;
  altTitle: string;
  description: string;
  imageLight: string;
  imageDark: string;
  pageDescription?: string;
}

export interface NormalizedHomeServiceItemDraft {
  id: string;
  slug: string;
  builtInKey?: HomeServiceCardKey;
  isNewUnsaved?: boolean;
  title: string;
  description: string;
  imageLight: string;
  imageDark: string;
  pageDescription: string;
}

// Keep legacy type aliases exported in case other modules inspect them
export interface NormalizedHomeServiceCardDraft {
  title: string;
  description: string;
  imageLight: string;
  imageDark: string;
}
export type NormalizedHomeServicesDraft = NormalizedHomeServiceItemDraft[];

export function slugifyServiceTitle(raw: string): string {
  const cleaned = (raw || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'service';
}

export function createUniqueServiceSlug(
  baseTitleOrSlug: string,
  existingSlugs: Iterable<string>
): string {
  const used = new Set<string>(RESERVED_SERVICE_SLUGS);
  for (const s of existingSlugs) {
    const clean = (s || '').trim().toLowerCase();
    if (clean) used.add(clean);
  }
  const base = slugifyServiceTitle(baseTitleOrSlug);
  if (!used.has(base)) return base;
  let counter = 2;
  while (used.has(`${base}-${counter}`)) {
    counter += 1;
  }
  return `${base}-${counter}`;
}

export function createServiceItemId(existingIds: Iterable<string>): string {
  const used = new Set<string>();
  for (const id of existingIds) used.add(id);
  let candidate = '';
  do {
    candidate = `svc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  } while (used.has(candidate));
  return candidate;
}

export function createDraftServiceItem(
  existingItems: Pick<NormalizedHomeServiceItemDraft, 'id' | 'slug'>[],
  initial?: {
    title?: string;
    description?: string;
    imageLight?: string;
    imageDark?: string;
    pageDescription?: string;
  }
): NormalizedHomeServiceItemDraft {
  const id = createServiceItemId(existingItems.map((i) => i.id));
  const title = initial?.title ?? '';
  const slug = createUniqueServiceSlug(
    title || 'new-service',
    existingItems.map((i) => i.slug)
  );
  return {
    id,
    slug,
    isNewUnsaved: true,
    title,
    description: initial?.description ?? '',
    imageLight: initial?.imageLight ?? '',
    imageDark: initial?.imageDark ?? '',
    pageDescription: initial?.pageDescription ?? '',
  };
}

export function isValidHomeServiceImageUrl(raw: unknown): boolean {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed || /[\r\n\t]/.test(trimmed)) return false;

  if (trimmed.startsWith('/')) {
    return !trimmed.startsWith('//') && !trimmed.startsWith('/\\');
  }

  return safeUrl(trimmed) !== null;
}

export function sanitizeHomeServiceImageUrl(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  return isValidHomeServiceImageUrl(trimmed) ? trimmed : fallback;
}

export function validateServiceCardPastedUrlSyntax(raw: unknown): string | null {
  if (typeof raw !== 'string') return 'Enter an http:// or https:// image link.';
  const trimmed = raw.trim();
  if (!trimmed) return 'Enter an http:// or https:// image link.';
  if (/[\r\n\t]/.test(trimmed) || safeUrl(trimmed) === null) {
    return 'Link must be a valid http:// or https:// URL.';
  }
  return null;
}

export async function validateServiceCardPastedImageUrl(
  raw: string
): Promise<{ validUrl?: string; error?: string }> {
  const syntaxError = validateServiceCardPastedUrlSyntax(raw);
  if (syntaxError) return { error: syntaxError };
  return { validUrl: raw.trim() };
}

export function hasSavedHomeServicesList(
  raw?: SiteContent['homeServices'] | null
): boolean {
  return Array.isArray(raw) && raw.length > 0;
}

export function resolveHomeServiceItemCard(
  item: ManagedHomeServiceItem,
  index: number,
  language: LanguageCode | string
): ResolvedHomeServiceCard {
  const number = String(index + 1).padStart(2, '0');
  const langDict = language !== 'en' ? TRANSLATIONS[language as LanguageCode] : undefined;
  const builtin = item.builtInKey ? BUILTIN_BY_KEY[item.builtInKey] : undefined;

  if (builtin) {
    const builtinEnShort = TRANSLATIONS.en[builtin.shortTitleKey] || '';
    const builtinEnFull = TRANSLATIONS.en[builtin.titleKey] || '';
    const builtInEnglishTitle = builtinEnShort || builtinEnFull;
    const builtInEnglishDesc = TRANSLATIONS.en[builtin.descKey] || '';

    const translatedShort = langDict?.[builtin.shortTitleKey];
    const translatedFull = langDict?.[builtin.titleKey];
    const translatedTitle = translatedShort || translatedFull;
    const translatedDesc = langDict?.[builtin.descKey];

    const title = resolveCmsText({
      language,
      cmsValue: item.title,
      builtInEnglish: builtInEnglishTitle,
      translated: translatedTitle,
    });
    const cleanCmsTitle = typeof item.title === 'string' ? item.title.trim() : '';
    const cmsTitleWon =
      language === 'en'
        ? cleanCmsTitle.length > 0
        : cleanCmsTitle.length > 0 && cleanCmsTitle !== builtInEnglishTitle;
    const altTitle = cmsTitleWon ? title : translatedFull || builtinEnFull || title;

    const description = resolveCmsText({
      language,
      cmsValue: item.description,
      builtInEnglish: builtInEnglishDesc,
      translated: translatedDesc,
    });

    const imageLight = sanitizeHomeServiceImageUrl(item.imageLight, builtin.image.light);
    const imageDark = sanitizeHomeServiceImageUrl(item.imageDark, builtin.image.dark);
    const slug = item.slug || builtin.slug;

    return {
      id: item.id || builtin.id,
      slug,
      builtInKey: builtin.id,
      number,
      route: builtin.route,
      title,
      altTitle,
      description,
      imageLight,
      imageDark,
      pageDescription: typeof item.pageDescription === 'string' ? item.pageDescription : undefined,
    };
  }

  const title = (typeof item.title === 'string' ? item.title.trim() : '') || 'Untitled Service';
  const description = typeof item.description === 'string' ? item.description.trim() : '';
  const imageLight = sanitizeHomeServiceImageUrl(
    item.imageLight,
    HOME_SERVICE_IMAGES['s-web'].light
  );
  const imageDark = sanitizeHomeServiceImageUrl(
    item.imageDark,
    HOME_SERVICE_IMAGES['s-web'].dark
  );
  const slug = item.slug || slugifyServiceTitle(title);

  return {
    id: item.id,
    slug,
    number,
    route: `/services/${slug}`,
    title,
    altTitle: title,
    description,
    imageLight,
    imageDark,
    pageDescription: typeof item.pageDescription === 'string' ? item.pageDescription : '',
  };
}

export function getResolvedHomeServices(
  siteContent: Pick<SiteContent, 'homeServices'> | null | undefined,
  language: LanguageCode | string
): ResolvedHomeServiceCard[] {
  const raw = siteContent?.homeServices;

  if (Array.isArray(raw) && raw.length > 0) {
    const seenSlugs = new Set<string>();
    return raw.map((item, idx) => {
      const builtin = item.builtInKey ? BUILTIN_BY_KEY[item.builtInKey] : undefined;
      const baseSlug = (item.slug || builtin?.slug || slugifyServiceTitle(item.title || '')).trim();
      const uniqueSlug = seenSlugs.has(baseSlug)
        ? createUniqueServiceSlug(baseSlug, seenSlugs)
        : baseSlug;
      seenSlugs.add(uniqueSlug);
      return resolveHomeServiceItemCard(
        {
          ...item,
          id: item.id || builtin?.id || `svc-${idx + 1}`,
          slug: uniqueSlug,
        },
        idx,
        language
      );
    });
  }

  // Missing or empty saved list falls back to built-ins (with legacy keyed overrides if present)
  const legacyOverrides =
    raw && !Array.isArray(raw)
      ? (raw as Partial<Record<HomeServiceCardKey, HomeServiceCardOverride>>)
      : undefined;

  return HOME_SERVICE_CARDS.map((card, idx) => {
    const ov = legacyOverrides?.[card.id];
    return resolveHomeServiceItemCard(
      {
        id: card.id,
        slug: card.slug,
        builtInKey: card.id,
        title: ov?.title,
        description: ov?.description,
        imageLight: ov?.imageLight,
        imageDark: ov?.imageDark,
        pageDescription: ov?.pageDescription,
      },
      idx,
      language
    );
  });
}

export function findResolvedServiceBySlug(
  siteContent: Pick<SiteContent, 'homeServices'> | null | undefined,
  language: LanguageCode | string,
  slug: string | undefined
): ResolvedHomeServiceCard | undefined {
  if (!slug) return undefined;
  const cleanSlug = slug.trim().toLowerCase();
  if (!cleanSlug) return undefined;
  return getResolvedHomeServices(siteContent, language).find(
    (svc) => svc.slug.toLowerCase() === cleanSlug
  );
}

export async function validateServiceCardImageFile(file: File): Promise<string | null> {
  if (!(ALLOWED_SERVICE_IMAGE_TYPES as readonly string[]).includes(file.type)) {
    return 'Invalid file type. Allowed formats: WebP, PNG, or JPEG.';
  }
  if (file.size > HOME_SERVICES_LIMITS.maxBytes) {
    return 'File is too large. Maximum size is 300 KB.';
  }
  return null;
}

export function buildBuiltinServiceDrafts(
  legacyOverrides?: Partial<Record<HomeServiceCardKey, HomeServiceCardOverride>> | null
): NormalizedHomeServiceItemDraft[] {
  return HOME_SERVICE_CARDS.map((card) => {
    const src = legacyOverrides?.[card.id];
    return {
      id: card.id,
      slug: card.slug,
      builtInKey: card.id,
      title: typeof src?.title === 'string' ? src.title : '',
      description: typeof src?.description === 'string' ? src.description : '',
      imageLight: typeof src?.imageLight === 'string' ? src.imageLight : '',
      imageDark: typeof src?.imageDark === 'string' ? src.imageDark : '',
      pageDescription: typeof src?.pageDescription === 'string' ? src.pageDescription : '',
    };
  });
}

export function normalizeHomeServicesDraft(
  raw?: SiteContent['homeServices'] | null
): NormalizedHomeServiceItemDraft[] {
  if (Array.isArray(raw) && raw.length > 0) {
    const seenSlugs = new Set<string>();
    const seenIds = new Set<string>();
    return raw.map((item, idx) => {
      const builtin = item.builtInKey && BUILTIN_BY_KEY[item.builtInKey] ? BUILTIN_BY_KEY[item.builtInKey] : undefined;
      const rawId = typeof item.id === 'string' && item.id.trim() ? item.id.trim() : builtin?.id || `svc-${idx + 1}`;
      const id = seenIds.has(rawId) ? `${rawId}-${idx + 1}` : rawId;
      seenIds.add(id);

      const fallbackSlugSource = builtin?.slug || (typeof item.title === 'string' ? item.title : '') || `service-${idx + 1}`;
      const rawSlug = typeof item.slug === 'string' && item.slug.trim() ? slugifyServiceTitle(item.slug) : slugifyServiceTitle(fallbackSlugSource);
      const slug = seenSlugs.has(rawSlug) || RESERVED_SERVICE_SLUGS.has(rawSlug)
        ? createUniqueServiceSlug(rawSlug, seenSlugs)
        : rawSlug;
      seenSlugs.add(slug);

      return {
        id,
        slug,
        ...(builtin ? { builtInKey: builtin.id } : {}),
        title: typeof item.title === 'string' ? item.title : '',
        description: typeof item.description === 'string' ? item.description : '',
        imageLight: typeof item.imageLight === 'string' ? item.imageLight : '',
        imageDark: typeof item.imageDark === 'string' ? item.imageDark : '',
        pageDescription: typeof item.pageDescription === 'string' ? item.pageDescription : '',
      };
    });
  }

  const legacy = raw && !Array.isArray(raw) ? raw : null;
  return buildBuiltinServiceDrafts(legacy);
}

export function validateHomeServicesDraft(
  items: NormalizedHomeServiceItemDraft[]
): Record<string, string> {
  const errors: Record<string, string> = {};
  if (items.length < HOME_SERVICES_LIMITS.minCards) {
    errors._form = 'At least one service must remain.';
    return errors;
  }
  if (items.length > HOME_SERVICES_LIMITS.maxCards) {
    errors._form = `Maximum ${HOME_SERVICES_LIMITS.maxCards} services allowed.`;
    return errors;
  }

  items.forEach((item) => {
    const title = item.title.trim();
    const description = item.description.trim();
    const pageDescription = item.pageDescription.trim();
    const imageLight = item.imageLight.trim();
    const imageDark = item.imageDark.trim();

    if (!item.builtInKey && !title) {
      errors[item.id] = 'Enter a service title before saving.';
      return;
    }
    if (title.length > HOME_SERVICES_LIMITS.title) {
      errors[item.id] = `Title must be ${HOME_SERVICES_LIMITS.title} characters or fewer.`;
      return;
    }
    if (description.length > HOME_SERVICES_LIMITS.description) {
      errors[item.id] = `Short summary must be ${HOME_SERVICES_LIMITS.description} characters or fewer.`;
      return;
    }
    if (pageDescription.length > HOME_SERVICES_LIMITS.pageDescription) {
      errors[item.id] = `Page description must be ${HOME_SERVICES_LIMITS.pageDescription} characters or fewer.`;
      return;
    }
    if (imageLight && !isValidHomeServiceImageUrl(imageLight)) {
      errors[item.id] = 'Light image link must be an http://, https://, or / path.';
      return;
    }
    if (imageDark && !isValidHomeServiceImageUrl(imageDark)) {
      errors[item.id] = 'Dark image link must be an http://, https://, or / path.';
    }
  });

  return errors;
}

export function compactHomeServicesForSave(
  draft: NormalizedHomeServiceItemDraft[]
): ManagedHomeServiceItem[] | undefined {
  if (draft.length === 0) return undefined;

  const isExactDefaultBuiltins =
    draft.length === HOME_SERVICE_CARDS.length &&
    draft.every((item, idx) => {
      const def = HOME_SERVICE_CARDS[idx];
      return (
        item.builtInKey === def.id &&
        item.slug === def.slug &&
        !item.title.trim() &&
        !item.description.trim() &&
        !item.imageLight.trim() &&
        !item.imageDark.trim() &&
        !item.pageDescription.trim()
      );
    });

  if (isExactDefaultBuiltins) {
    return undefined;
  }

  const seenSlugs = new Set<string>();
  return draft.map((item) => {
    const baseSlug = item.slug.trim() || slugifyServiceTitle(item.title || 'service');
    const uniqueSlug = seenSlugs.has(baseSlug) || RESERVED_SERVICE_SLUGS.has(baseSlug)
      ? createUniqueServiceSlug(baseSlug, seenSlugs)
      : baseSlug;
    seenSlugs.add(uniqueSlug);

    const out: ManagedHomeServiceItem = {
      id: item.id,
      slug: uniqueSlug,
    };
    if (item.builtInKey) out.builtInKey = item.builtInKey;

    const title = item.title.trim();
    const description = item.description.trim();
    const imageLight = item.imageLight.trim();
    const imageDark = item.imageDark.trim();
    const pageDescription = item.pageDescription.trim();

    if (title) out.title = title;
    if (description) out.description = description;
    if (imageLight) out.imageLight = imageLight;
    if (imageDark) out.imageDark = imageDark;
    if (pageDescription) out.pageDescription = pageDescription;

    return out;
  });
}
