export type CmsTabId =
  | 'hero'
  | 'homeServices'
  | 'services'
  | 'work'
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
    status: 'NOT_ON_SITE',
    label: 'Not shown on the site yet',
    helper: CMS_NOT_ON_SITE_HELPER,
    partialNote: 'Home page cards do not use this yet (/services reads it when 6+ items exist).',
  },
  work: {
    status: 'CONNECTED',
    label: 'Shown on site',
    partialNote:
      'The home page shows the first 6 published projects; Portfolio and case study pages show all published projects. Category chips and section headings are built-in.',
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
