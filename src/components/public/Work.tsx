import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { SEOHead } from '../seo/SEOHead';
import { LavaProposalButton } from '../ui/LavaProposalButton';
import { useApp } from '../../context/AppContext';
import { useLanguage } from '../../context/LanguageContext';
import { WorkGrid } from './WorkGrid';
import { HomeTestimonialsSection } from './HomeTestimonialsSection';
import { SectionHeading } from '../common/SectionHeading';
import { Project, getProjectLiveUrl, PROJECTS, getValidProjects, normalizeProject, getShowcaseProjects } from '../../data/workProjects';
import './Work.css';

export type { Project };
export { getProjectLiveUrl, PROJECTS, getValidProjects, normalizeProject };

const FILTER_CATS = ['All', 'Development', 'Creative', 'AI & Data'];

export const Work: React.FC = () => {
  const { siteContent, cmsReady } = useApp();
  const { t } = useLanguage();
  const shouldReduceMotion = useReducedMotion();
  const [activeFilter, setActiveFilter] = useState<string>('All');
  const [indicator, setIndicator] = useState<{ left: number; width: number; animated: boolean }>({
    left: 0,
    width: 0,
    animated: false,
  });

  const scrollWrapRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const hasMeasuredRef = useRef(false);
  const didInteractRef = useRef(false);

  // Same source as the home page (legacy list until imported into the Work tab)
  const projectsList: Project[] = getShowcaseProjects(siteContent).filter((p) => p.published !== false);

  const filtered = activeFilter === 'All'
    ? projectsList
    : projectsList.filter((p) => p.filterCat === activeFilter || p.category === activeFilter);

  const measureIndicator = useCallback((animate: boolean) => {
    const activeIdx = FILTER_CATS.indexOf(activeFilter);
    const activeBtn = tabRefs.current[activeIdx >= 0 ? activeIdx : 0];
    if (!activeBtn) return;
    setIndicator({
      left: activeBtn.offsetLeft,
      width: activeBtn.offsetWidth,
      animated: animate && !shouldReduceMotion,
    });
  }, [activeFilter, shouldReduceMotion]);

  useEffect(() => {
    const animate = hasMeasuredRef.current;
    measureIndicator(animate);
    hasMeasuredRef.current = true;

    if (didInteractRef.current) {
      const activeIdx = FILTER_CATS.indexOf(activeFilter);
      const activeBtn = tabRefs.current[activeIdx >= 0 ? activeIdx : 0];
      const wrap = scrollWrapRef.current;
      if (activeBtn && wrap && wrap.scrollWidth > wrap.clientWidth) {
        activeBtn.scrollIntoView({
          behavior: shouldReduceMotion ? 'auto' : 'smooth',
          inline: 'center',
          block: 'nearest',
        });
      }
    }
  }, [activeFilter, projectsList.length, measureIndicator, shouldReduceMotion]);

  useEffect(() => {
    const track = trackRef.current;
    if (!track || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => measureIndicator(false));
    ro.observe(track);
    return () => ro.disconnect();
  }, [measureIndicator]);

  const handleSelectFilter = (cat: string) => {
    didInteractRef.current = true;
    setActiveFilter(cat);
  };

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    const last = FILTER_CATS.length - 1;
    let nextIdx: number | null = null;
    if (e.key === 'ArrowRight') nextIdx = idx === last ? 0 : idx + 1;
    else if (e.key === 'ArrowLeft') nextIdx = idx === 0 ? last : idx - 1;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = last;

    if (nextIdx !== null) {
      e.preventDefault();
      const btn = tabRefs.current[nextIdx];
      if (btn) {
        btn.focus();
        btn.scrollIntoView({
          behavior: shouldReduceMotion ? 'auto' : 'smooth',
          inline: 'nearest',
          block: 'nearest',
        });
      }
      return;
    }

    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleSelectFilter(FILTER_CATS[idx]);
    }
  };

  return (
    <div className="dh-work-page pt-16 overflow-x-clip">
      <SEOHead
        title="Our Work & Case Studies | DigiHust"
        description="Explore DigiHust's portfolio of delivered projects across full-stack development, brand identity systems, AI automation, and business intelligence."
      />

      {/* Header */}
      <section className="bg-[var(--bg-page)] pt-20 pb-0 px-6 lg:px-8">
        <div className="max-w-7xl mx-auto flex flex-col items-center text-center">
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="w-full flex justify-center"
          >
            <SectionHeading
              title={t('work_v3_heading_1') || 'Selected'}
              accent={t('work_v3_heading_2') || 'work.'}
              subtitle={t('work_v3_subtext') || 'A few recent projects. Open any card for the full story.'}
              align="center"
            />
          </motion.div>
        </div>
      </section>

      {/* Segmented Pill Category Filter */}
      <section className="bg-[var(--bg-page)] py-9 px-6 lg:px-8 relative z-10">
        <div className="max-w-7xl mx-auto">
          <div ref={scrollWrapRef} className="dh-work-filter">
            <div
              ref={trackRef}
              role="tablist"
              aria-label="Filter projects by category"
              className="dh-work-filter__track"
            >
              {indicator.width > 0 && (
                <span
                  aria-hidden="true"
                  className={`dh-work-filter__indicator ${
                    indicator.animated ? 'dh-work-filter__indicator--animated' : ''
                  }`}
                  style={{
                    width: `${indicator.width}px`,
                    transform: `translate3d(${indicator.left}px, 0, 0)`,
                  }}
                />
              )}
              {FILTER_CATS.map((cat, idx) => {
                const active = activeFilter === cat;
                return (
                  <button
                    key={cat}
                    ref={(el) => {
                      tabRefs.current[idx] = el;
                    }}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    tabIndex={active ? 0 : -1}
                    onClick={() => handleSelectFilter(cat)}
                    onKeyDown={(e) => handleTabKeyDown(e, idx)}
                    className="dh-work-filter__tab"
                  >
                    <span>{cat}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Projects Grid */}
      <section className="bg-[var(--bg-page)] pt-4 md:pt-7 pb-16 px-6 lg:px-8 relative z-20">
        <div className="max-w-7xl mx-auto">
          {!cmsReady && !Array.isArray(siteContent?.workProjects) ? (
            <div className="min-h-[320px]" aria-busy="true" />
          ) : filtered.length > 0 ? (
            <WorkGrid projects={filtered} />
          ) : (
            <div className="p-12 sm:p-16 rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-center space-y-4 shadow-sm max-w-2xl mx-auto my-8">
              <div className="w-14 h-14 rounded-2xl bg-[var(--brand-teal-subtle)] text-[var(--brand-teal)] flex items-center justify-center mx-auto border border-[var(--brand-teal)]/30">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <h3 className="font-display font-extrabold text-2xl text-[var(--text-heading)]">
                Custom Client Solutions & NDA Deliverables
              </h3>
              <p className="text-xs sm:text-sm text-[var(--text-body)] leading-relaxed">
                DigiHust delivers web engineering, brand identity systems, and AI automation for international clients under strict confidentiality agreements. Add case studies directly via the Live CMS Studio or request our confidential portfolio PDF.
              </p>
              <div className="pt-2">
                <Link
                  to="/contact"
                  className="inline-flex items-center space-x-2 px-8 py-3.5 rounded-xl bg-[var(--brand-teal)] hover:bg-[var(--brand-teal-hover)] text-white font-bold text-xs shadow-lg transition-all"
                >
                  <span>Request Custom Proposal</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Client Testimonials (same section as Home; hidden when empty) */}
      <HomeTestimonialsSection
        testimonials={siteContent?.testimonials || []}
        t={t}
        variant="page"
      />

      {/* Bottom CTA */}
      <section className="bg-[var(--bg-page)] py-20 px-6 lg:px-8 border-t border-[var(--border-subtle)] text-center">
        <h2 className="font-display font-extrabold text-3xl text-[var(--text-heading)] mb-4">
          Ready to Build Your Digital Solution?
        </h2>
        <p className="text-[var(--text-muted)] mb-8 max-w-md mx-auto">
          Contact our team with your specifications to receive a scoped estimate and timeline.
        </p>
        <div className="inline-block">
          <LavaProposalButton to="/contact" label="Start a Project" />
        </div>
      </section>
    </div>
  );
};
