import React from 'react';
import { CMS_FIELD_STATUS, type CmsTabId } from './cmsStatus';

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

interface CmsNavProps {
  activeTab: CmsTabId | 'packages';
  onSelectTab: (tab: CmsTabId) => void;
  variant: 'desktop' | 'mobile';
}

export const CmsNav: React.FC<CmsNavProps> = ({ activeTab, onSelectTab, variant }) => {
  if (variant === 'mobile') {
    return (
      <nav aria-label="CMS sections" className="dh-cms-nav-mobile">
        <select
          aria-label="CMS sections"
          value={activeTab === 'packages' ? 'hero' : activeTab}
          onChange={(e) => onSelectTab(e.target.value as CmsTabId)}
          className="dh-cms-nav-mobile__select"
        >
          {CMS_NAV_GROUPS.map((group) => (
            <optgroup key={group.group} label={group.group}>
              {group.items.map((item) => {
                const isNotOnSite = CMS_FIELD_STATUS[item.id]?.status === 'NOT_ON_SITE';
                return (
                  <option key={item.id} value={item.id}>
                    {isNotOnSite ? `${item.label} (Not shown on site yet)` : item.label}
                  </option>
                );
              })}
            </optgroup>
          ))}
        </select>
      </nav>
    );
  }

  return (
    <aside className="dh-cms-nav-desktop">
      <nav aria-label="CMS sections" className="dh-cms-nav-groups">
        {CMS_NAV_GROUPS.map((group) => (
          <div key={group.group}>
            <div className="dh-cms-nav-group__label">{group.group}</div>
            <ul className="dh-cms-nav-group__list">
              {group.items.map((item) => {
                const isActive = activeTab === item.id;
                const isNotOnSite = CMS_FIELD_STATUS[item.id]?.status === 'NOT_ON_SITE';
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => onSelectTab(item.id)}
                      aria-current={isActive ? 'page' : undefined}
                      className={`dh-cms-nav-item ${isActive ? 'dh-cms-nav-item--active' : ''}`}
                    >
                      <span className="dh-cms-nav-item__label">{item.label}</span>
                      {isNotOnSite && (
                        <span
                          className="dh-cms-nav-item__dot"
                          title="Not shown on the site yet"
                          aria-label="Not shown on the site yet"
                        />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
    </aside>
  );
};
