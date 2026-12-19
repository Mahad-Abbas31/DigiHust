export type CmsTabId =
  | 'hero'
  | 'valueProps'
  | 'services'
  | 'work'
  | 'caseStudies'
  | 'testimonials'
  | 'team'
  | 'blog'
  | 'faqs'
  | 'about'
  | 'contact'
  | 'careers'
  | 'images'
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
  valueProps: {
    status: 'NOT_ON_SITE',
    label: 'Not shown on the site yet',
    helper: CMS_NOT_ON_SITE_HELPER,
  },
  services: {
    status: 'NOT_ON_SITE',
    label: 'Not shown on the site yet',
    helper: CMS_NOT_ON_SITE_HELPER,
    partialNote: 'Home page cards do not use this yet (/services reads it when 6+ items exist).',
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
  team: {
    status: 'NOT_ON_SITE',
    label: 'Not shown on the site yet',
    helper: CMS_NOT_ON_SITE_HELPER,
  },
  blog: {
    status: 'CONNECTED',
    label: 'Shown on site',
  },
  faqs: {
    status: 'NOT_ON_SITE',
    label: 'Not shown on the site yet',
    helper: CMS_NOT_ON_SITE_HELPER,
  },
  about: {
    status: 'CONNECTED',
    label: 'Shown on site',
    partialNote: 'Mission is shown on /about; vision and story are not shown on the site yet.',
  },
  contact: {
    status: 'NOT_ON_SITE',
    label: 'Not shown on the site yet',
    helper: CMS_NOT_ON_SITE_HELPER,
    partialNote:
      'Contact form image is shown on /contact; email, phone, WhatsApp, Calendly, LinkedIn, and GitHub are not shown on the site yet.',
  },
  careers: {
    status: 'CONNECTED',
    label: 'Shown on site',
  },
  images: {
    status: 'NOT_ON_SITE',
    label: 'Not shown on the site yet',
    helper: CMS_NOT_ON_SITE_HELPER,
    partialNote: 'Only contactFormImage is shown on /contact; other slots are not shown on the site yet.',
  },
  newsletter: {
    status: 'CONNECTED',
    label: 'Shown on site',
  },
};
