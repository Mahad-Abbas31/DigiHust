import type { CmsTabId } from './cmsStatus';

export interface CmsNavItem {
  id: CmsTabId;
  label: string;
}

export interface CmsNavGroup {
  group: string;
  items: CmsNavItem[];
}

export const CMS_NAV_GROUPS: CmsNavGroup[] = [
  {
    group: 'Home page',
    items: [
      { id: 'hero', label: 'Hero Section' },
      { id: 'valueProps', label: 'Value Props' },
      { id: 'services', label: 'Services' },
    ],
  },
  {
    group: 'Content',
    items: [
      { id: 'work', label: 'Work (Portfolio)' },
      { id: 'caseStudies', label: 'Legacy Case Studies' },
      { id: 'testimonials', label: 'Testimonials' },
      { id: 'blog', label: 'Blog & Insights' },
      { id: 'faqs', label: 'FAQs' },
    ],
  },
  {
    group: 'Company',
    items: [
      { id: 'about', label: 'Company Story' },
      { id: 'team', label: 'Team Profiles' },
      { id: 'careers', label: 'Careers' },
      { id: 'contact', label: 'Contact Info' },
    ],
  },
  {
    group: 'Media & inbox',
    items: [
      { id: 'images', label: 'Image Studio' },
      { id: 'newsletter', label: 'Newsletter' },
    ],
  },
];

export const CMS_TAB_LABELS: Record<CmsTabId, string> = CMS_NAV_GROUPS.reduce(
  (acc, group) => {
    for (const item of group.items) {
      acc[item.id] = item.label;
    }
    return acc;
  },
  {} as Record<CmsTabId, string>
);

export function parseCmsTab(rawTab: string | null | undefined): CmsTabId {
  if (rawTab && Object.prototype.hasOwnProperty.call(CMS_TAB_LABELS, rawTab)) {
    return rawTab as CmsTabId;
  }
  return 'hero';
}
