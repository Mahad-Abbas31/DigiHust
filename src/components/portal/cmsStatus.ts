export type CmsTabId =
  | 'hero'
  | 'homeServices'
  | 'services'
  | 'work'
  | 'caseStudies'
  | 'testimonials'
  | 'blog'
  | 'faqs'
  | 'about'
  | 'contact'
  | 'careers'
  | 'newsletter';

export type CmsFieldStatusKind = 'CONNECTED' | 'NOT_ON_SITE';

export interface CmsStatusEntry {
  status: CmsFieldStatusKind;
  label: string;
  helper?: string;
  partialNote?: string;
}

export const CMS_NOT_ON_SITE_HELPER =
  'Changes saved here are stored but do not appear on the website yet.';

export const CMS_FIELD_STATUS: Record<CmsTabId, CmsStatusEntry> = {
  hero: {
    status: 'CONNECTED',
    label: 'Shown on site',
    partialNote: 'Card images are files and are not editable here.',
  },
  homeServices: {
    status: 'CONNECTED',
    label: 'Shown on site',
  },
  services: {
    status: 'CONNECTED',
    label: 'Shown on the site',
    partialNote:
      'Slide titles, taglines and images are editable here. The page heading, delivery steps and buttons are built-in. The 8 capability cards below the slides are edited in the Services cards tab.',
  },
  work: {
    status: 'CONNECTED',
    label: 'Shown on site',
  },
  caseStudies: {
    status: 'NOT_ON_SITE',
    label: 'Not shown on the site yet',
    helper: CMS_NOT_ON_SITE_HELPER,
    partialNote: 'Legacy list; superseded once projects are imported into Work (Portfolio).',
  },
  testimonials: {
    status: 'CONNECTED',
    label: 'Shown on site',
    partialNote: 'Star rating is not shown on the site yet.',
  },
  blog: {
    status: 'CONNECTED',
    label: 'Shown on site',
  },
  faqs: {
    status: 'CONNECTED',
    label: 'Shown on site',
  },
  about: {
    status: 'CONNECTED',
    label: 'Shown on site',
    partialNote: 'Mission is shown on /about; vision and story are not shown on the site yet.',
  },
  contact: {
    status: 'CONNECTED',
    label: 'Shown on site',
    partialNote: 'Address, Facebook, X, Instagram and Threads have no editor yet.',
  },
  careers: {
    status: 'CONNECTED',
    label: 'Shown on site',
  },
  newsletter: {
    status: 'CONNECTED',
    label: 'Shown on site',
  },
};
