import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, type LucideIcon } from 'lucide-react';
import { TechLogo } from './TechLogo';
import './ToolsShowcase.css';

export interface ToolCategoryItem {
  category: string;
  icon: LucideIcon;
  tools: string[];
}

export interface ToolsShowcaseProps {
  categories: ToolCategoryItem[];
}

function toSlug(label: string): string {
  return label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export const ToolsShowcase: React.FC<ToolsShowcaseProps> = ({ categories }) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [mobileOpenIndex, setMobileOpenIndex] = useState<number | null>(0);
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(min-width: 900px)').matches
      : true
  );
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(min-width: 900px)');
    setIsDesktop(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  if (!categories.length) return null;

  const safeActiveIndex = activeIndex < categories.length ? activeIndex : 0;
  const activeCategory = categories[safeActiveIndex];
  const activeSlug = toSlug(activeCategory.category);

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    const last = categories.length - 1;
    let nextIdx: number | null = null;

    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
      nextIdx = idx === last ? 0 : idx + 1;
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
      nextIdx = idx === 0 ? last : idx - 1;
    } else if (e.key === 'Home') {
      nextIdx = 0;
    } else if (e.key === 'End') {
      nextIdx = last;
    }

    if (nextIdx !== null) {
      e.preventDefault();
      setActiveIndex(nextIdx);
      tabRefs.current[nextIdx]?.focus();
    }
  };

  const renderTiles = (tools: string[]) => (
    <div className="dh-tools-grid">
      {tools.map((tool) => (
        <div key={tool} className="dh-tools-tile">
          <span className="dh-tools-tile__icon">
            <TechLogo name={tool} className="w-9 h-9 block" />
          </span>
          <span className="dh-tools-tile__name">{tool}</span>
        </div>
      ))}
    </div>
  );

  return (
    <div className="dh-tools-showcase">
      {isDesktop ? (
        /* ── Desktop & Tablet (>= 900px): Category Tablist + Logo Grid Panel ── */
        <div className="dh-tools-desktop">
          <div
            className="dh-tools-tablist"
            role="tablist"
            aria-orientation="vertical"
            aria-label="Technologies and tool categories"
          >
            {categories.map((cat, idx) => {
              const Icon = cat.icon;
              const slug = toSlug(cat.category);
              const isSelected = idx === safeActiveIndex;
              return (
                <button
                  key={cat.category}
                  ref={(el) => {
                    tabRefs.current[idx] = el;
                  }}
                  type="button"
                  role="tab"
                  id={`tools-tab-${slug}`}
                  aria-selected={isSelected}
                  aria-controls={`tools-panel-${slug}`}
                  tabIndex={isSelected ? 0 : -1}
                  onClick={() => setActiveIndex(idx)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  className={`dh-tools-tab ${isSelected ? 'dh-tools-tab--active' : ''}`}
                >
                  <span className="dh-tools-tab__marker" aria-hidden="true" />
                  <Icon size={20} className="dh-tools-tab__icon shrink-0" aria-hidden="true" />
                  <span className="dh-tools-tab__label">{cat.category}</span>
                </button>
              );
            })}
          </div>

          <div
            key={activeCategory.category}
            role="tabpanel"
            id={`tools-panel-${activeSlug}`}
            aria-labelledby={`tools-tab-${activeSlug}`}
            className="dh-tools-panel"
          >
            <div className="dh-tools-panel__header">
              <h3 className="dh-tools-panel__title">{activeCategory.category}</h3>
            </div>
            {renderTiles(activeCategory.tools)}
          </div>
        </div>
      ) : (
        /* ── Mobile (< 900px): Single-Open Accordion ── */
        <div className="dh-tools-mobile">
          {categories.map((cat, idx) => {
            const Icon = cat.icon;
            const slug = toSlug(cat.category);
            const isOpen = mobileOpenIndex === idx;
            return (
              <div key={cat.category} className="dh-tools-acc__item">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={`tools-acc-panel-${slug}`}
                  onClick={() => setMobileOpenIndex(isOpen ? null : idx)}
                  className={`dh-tools-tab dh-tools-acc__trigger ${
                    isOpen ? 'dh-tools-tab--active' : ''
                  }`}
                >
                  <span className="dh-tools-tab__marker" aria-hidden="true" />
                  <Icon size={20} className="dh-tools-tab__icon shrink-0" aria-hidden="true" />
                  <span className="dh-tools-tab__label">{cat.category}</span>
                  <ChevronDown
                    size={18}
                    className={`dh-tools-acc__chevron shrink-0 ${
                      isOpen ? 'dh-tools-acc__chevron--open' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>

                {isOpen && (
                  <div
                    id={`tools-acc-panel-${slug}`}
                    className="dh-tools-acc__collapse dh-tools-acc__collapse--open"
                  >
                    <div className="dh-tools-acc__body">
                      {renderTiles(cat.tools)}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
