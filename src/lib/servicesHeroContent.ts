import slide1 from '../assets/slideshow 1.avif';
import slide2 from '../assets/slideshow 2.jpg';
import slide3 from '../assets/slideshow 3.jpg';
import slide4 from '../assets/slideshow 4.jpg';
import slide5 from '../assets/slideshow 5.jpg';
import slide6 from '../assets/slideshow 6.jpg';
import { HOME_SERVICE_IMAGES } from './homeServicesContent';
import type {
  ServicesHeroSlideId,
  ServicesHeroSlideOverride,
  SiteContent,
} from '../types';

/**
 * Character limits for /services hero slides.
 * Longest built-in title is 45 chars ("Visual Identity Systems & Product Experiences");
 * limit 56 gives +11 chars margin while staying within the 2-line hero heading and 4:5 card title box.
 * Longest built-in tagline is 91 chars; limit 120 gives +29 chars margin while fitting the 2-line max-w-[40rem] sub-line.
 */
export const SERVICES_HERO_LIMITS = {
  title: 56,
  tagline: 120,
} as const;

export interface ServicesHeroSlideDefinition {
  id: ServicesHeroSlideId;
  number: string;
  image: string;
  badge: string;
  title: string;
  tagline: string;
  serviceTargetId: string;
}

export const SERVICES_HERO_BUILTIN_SLIDES: ServicesHeroSlideDefinition[] = [
  {
    id: 'development',
    number: '01',
    image: slide1,
    badge: 'Engineering & Development',
    title: 'Full-Stack Web & Scalable App Architecture',
    tagline: 'High-performance Next.js & React platforms, custom APIs, and cloud infrastructure.',
    serviceTargetId: 'development',
  },
  {
    id: 'creative',
    number: '02',
    image: slide2,
    badge: 'UI/UX & Brand Design',
    title: 'Visual Identity Systems & Product Experiences',
    tagline: 'Distinctive brand systems, Figma prototypes, and high-conversion UX designs.',
    serviceTargetId: 'creative',
  },
  {
    id: 'ai-automation',
    number: '03',
    image: slide3,
    badge: 'AI & Workflow Automation',
    title: 'Custom LLM Agents & Operational Automations',
    tagline: 'Eliminating manual bottlenecks with custom AI chatbots, ETL pipelines, and API integrations.',
    serviceTargetId: 'ai-automation',
  },
  {
    id: 'marketing',
    number: '04',
    image: slide4,
    badge: 'Search Engine Optimization',
    title: 'Data-Driven Growth & Targeted Outreach',
    tagline: 'Technical SEO audits, high-intent Google/Meta PPC, and targeted B2B lead pipelines.',
    serviceTargetId: 'marketing',
  },
  {
    id: 'cybersecurity',
    number: '05',
    image: slide5,
    badge: 'Cybersecurity & Auditing',
    title: 'Penetration Testing & System Hardening',
    tagline: 'Systematic vulnerability assessments, OWASP hardening, and infrastructure protection.',
    serviceTargetId: 'cybersecurity',
  },
  {
    id: 'data-solutions',
    number: '06',
    image: slide6,
    badge: 'Data Intelligence & BI',
    title: 'Executive Dashboards & Automated Analytics',
    tagline: 'PowerBI dashboards, SQL optimization, and automated executive intelligence suites.',
    serviceTargetId: 'data-solutions',
  },
  {
    id: 'strategy',
    number: '07',
    image: HOME_SERVICE_IMAGES['s-strategy'].dark,
    badge: 'Business Strategy & Advisory',
    title: 'Business Strategy & Technology Roadmaps',
    tagline: 'Roadmaps, audits and technology planning that align your digital spend with business goals.',
    serviceTargetId: 's-strategy',
  },
];

export type NormalizedServicesHeroSlideDraft = {
  title: string;
  tagline: string;
  imageUrl: string;
};

export type NormalizedServicesHeroDraft = Record<
  ServicesHeroSlideId,
  NormalizedServicesHeroSlideDraft
>;

export interface ServicesHeroValidationErrors {
  title?: string;
  tagline?: string;
  imageUrl?: string;
}

/**
 * Splits a slide title into leading normal words and trailing 1-3 accent words,
 * matching the two-tone heading rendered on /services.
 */
export function splitServicesHeroTitleTwoTone(title: string): { first: string; accent: string } {
  const words = title.trim().split(/\s+/);
  if (words.length <= 3) {
    return {
      first: words.slice(0, 1).join(' '),
      accent: words.slice(1).join(' '),
    };
  }
  const accentCount = words.length > 5 ? 3 : 2;
  return {
    first: words.slice(0, words.length - accentCount).join(' '),
    accent: words.slice(words.length - accentCount).join(' '),
  };
}

/**
 * Accepts only https:// URLs or same-origin single-leading-"/" paths.
 * Rejects empty strings, protocol-relative "//", "/\\", control chars, http:, data:, javascript:.
 */
export function isValidServicesHeroImageUrl(raw: unknown): boolean {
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

function sanitizeSlideText(raw: unknown, maxLen: number, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > maxLen) return fallback;
  return trimmed;
}

/**
 * Resolves the /services hero slides using CMS overrides when valid and non-empty,
 * falling back per field to built-in content without truncating or gating.
 */
export function getResolvedServicesHeroSlides(
  siteContent?: Pick<SiteContent, 'servicesHero'> | null
): ServicesHeroSlideDefinition[] {
  const overrides = siteContent?.servicesHero;

  return SERVICES_HERO_BUILTIN_SLIDES.map((slide) => {
    const ov: ServicesHeroSlideOverride | undefined = overrides?.[slide.id];
    const title = sanitizeSlideText(ov?.title, SERVICES_HERO_LIMITS.title, slide.title);
    const tagline = sanitizeSlideText(ov?.tagline, SERVICES_HERO_LIMITS.tagline, slide.tagline);
    const rawImg = typeof ov?.imageUrl === 'string' ? ov.imageUrl.trim() : '';
    const image = isValidServicesHeroImageUrl(rawImg) ? rawImg : slide.image;

    return {
      ...slide,
      title,
      tagline,
      image,
    };
  });
}

export function normalizeServicesHeroDraft(
  raw?: Partial<Record<ServicesHeroSlideId, ServicesHeroSlideOverride>> | null
): NormalizedServicesHeroDraft {
  const draft = {} as NormalizedServicesHeroDraft;
  for (const slide of SERVICES_HERO_BUILTIN_SLIDES) {
    const src = raw?.[slide.id];
    draft[slide.id] = {
      title: typeof src?.title === 'string' ? src.title : '',
      tagline: typeof src?.tagline === 'string' ? src.tagline : '',
      imageUrl: typeof src?.imageUrl === 'string' ? src.imageUrl : '',
    };
  }
  return draft;
}

export function validateServicesHeroDraft(
  draft: NormalizedServicesHeroDraft
): Partial<Record<ServicesHeroSlideId, ServicesHeroValidationErrors>> {
  const errors: Partial<Record<ServicesHeroSlideId, ServicesHeroValidationErrors>> = {};

  for (const slide of SERVICES_HERO_BUILTIN_SLIDES) {
    const item = draft[slide.id];
    const entryErr: ServicesHeroValidationErrors = {};
    const title = item.title.trim();
    const tagline = item.tagline.trim();
    const imageUrl = item.imageUrl.trim();

    if (title.length > SERVICES_HERO_LIMITS.title) {
      entryErr.title = `Title must be ${SERVICES_HERO_LIMITS.title} characters or fewer (${title.length} entered).`;
    }
    if (tagline.length > SERVICES_HERO_LIMITS.tagline) {
      entryErr.tagline = `Tagline must be ${SERVICES_HERO_LIMITS.tagline} characters or fewer (${tagline.length} entered).`;
    }
    if (imageUrl && !isValidServicesHeroImageUrl(imageUrl)) {
      entryErr.imageUrl = 'Image must be an https:// URL or a single-leading-/ site path.';
    }

    if (Object.keys(entryErr).length > 0) {
      errors[slide.id] = entryErr;
    }
  }

  return errors;
}

export function compactServicesHeroForSave(
  draft: NormalizedServicesHeroDraft
): Partial<Record<ServicesHeroSlideId, ServicesHeroSlideOverride>> {
  const out: Partial<Record<ServicesHeroSlideId, ServicesHeroSlideOverride>> = {};

  for (const slide of SERVICES_HERO_BUILTIN_SLIDES) {
    const item = draft[slide.id];
    const entry: ServicesHeroSlideOverride = {};
    const title = item.title.trim();
    const tagline = item.tagline.trim();
    const imageUrl = item.imageUrl.trim();

    if (title) entry.title = title;
    if (tagline) entry.tagline = tagline;
    if (imageUrl) entry.imageUrl = imageUrl;

    if (Object.keys(entry).length > 0) {
      out[slide.id] = entry;
    }
  }

  return out;
}
