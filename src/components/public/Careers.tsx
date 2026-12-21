import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Briefcase, Building2, Mail, MapPin, ArrowRight } from 'lucide-react';
import { SEOHead } from '../seo/SEOHead';
import { useApp } from '../../context/AppContext';
import { CareerJob, SiteCareersContent } from '../../types';
import { getContactInfo, getGmailComposeUrl } from '../../lib/contactInfo';
import './Careers.css';

function useEmptyCardReveal(ref: React.RefObject<HTMLElement | null>): boolean {
  const [prefersReduced, setPrefersReduced] = useState<boolean>(
    () =>
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
  const [revealed, setRevealed] = useState<boolean>(
    () =>
      typeof window === 'undefined' ||
      typeof IntersectionObserver === 'undefined' ||
      prefersReduced
  );

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReduced(mq.matches);
    const onChange = (event: MediaQueryListEvent) => setPrefersReduced(event.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (prefersReduced || revealed) {
      setRevealed(true);
      return;
    }
    const node = ref.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setRevealed(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry && entry.isIntersecting) {
          setRevealed(true);
          observer.disconnect();
        }
      },
      { threshold: 0.2 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [ref, prefersReduced, revealed]);

  return prefersReduced || revealed;
}

// Admin-set Google Form link if it is a safe https URL; otherwise a Gmail compose link with the role in the subject.
const getApplyLink = (job: CareerJob, careersEmail: string): { href: string; isForm: boolean } => {
  const url = job.applyUrl?.trim();
  if (url && url.startsWith('https://')) return { href: url, isForm: true };
  const subject = encodeURIComponent(`Application: ${job.title}`);
  return { href: getGmailComposeUrl(careersEmail, subject), isForm: false };
};

interface RoleChip {
  kind: 'department' | 'location' | 'type';
  label: string;
}

const getRoleChips = (job: CareerJob): RoleChip[] => {
  const chips: RoleChip[] = [];
  const pushSplit = (raw: string | undefined, kind: RoleChip['kind']) => {
    if (!raw) return;
    for (const part of raw.split(' · ')) {
      const trimmed = part.trim();
      if (trimmed) chips.push({ kind, label: trimmed });
    }
  };
  pushSplit(job.department, 'department');
  pushSplit(job.location, 'location');
  pushSplit((job as CareerJob & { type?: string }).type, 'type');
  return chips;
};

export const Careers: React.FC = () => {
  const { siteContent } = useApp();
  const careersEmail = getContactInfo(siteContent).email;
  const emptyCardRef = useRef<HTMLDivElement>(null);
  const emptyCardVisible = useEmptyCardReveal(emptyCardRef);
  const rolesSectionRef = useRef<HTMLDivElement>(null);
  const rolesSectionVisible = useEmptyCardReveal(rolesSectionRef);

  // Extract career data from CMS if available, otherwise fallback
  const careersData: SiteCareersContent = siteContent?.careers || {
    noPositionsMessage: "We're always looking for exceptional talent, but we don't have any open positions right now. Check back soon!",
    openPositions: []
  };

  const openPositions: CareerJob[] = careersData.openPositions || [];

  return (
    <div className="dh-careers-page min-h-screen bg-[var(--bg-page)] text-[var(--text-body)]">
      <SEOHead
        title="Careers at DigiHust | Join our Digital Squad"
        description="Join DigiHust and work on cutting-edge Web Development, AI Automation, and Design Systems. See our open positions."
      />

      {/* Hero Section */}
      <section
        data-hero="true"
        className="dh-careers-hero relative px-6 lg:px-8 overflow-hidden bg-gradient-to-b from-[var(--bg-subtle)] to-[var(--bg-page)]"
      >
        <div className="max-w-4xl mx-auto text-center space-y-6">
          <motion.h1
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="font-display font-extrabold text-4xl sm:text-5xl lg:text-6xl text-[var(--text-heading)] leading-tight tracking-tight"
          >
            Build the future of digital <span className="text-transparent bg-clip-text bg-gradient-to-r from-[var(--brand-teal)] to-blue-500">with DigiHust.</span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="text-lg text-[var(--text-muted)] max-w-2xl mx-auto leading-relaxed"
          >
            We are a collective of engineers, designers, and strategists delivering high-impact solutions for international clients.
          </motion.p>
        </div>
      </section>

      {/* Jobs Section */}
      {openPositions.length > 0 ? (
        <section className="dh-roles-section" aria-labelledby="dh-open-roles-heading">
          <div
            ref={rolesSectionRef}
            className="dh-roles-container"
          >
            <div
              className={`dh-roles-header dh-careers-reveal ${
                rolesSectionVisible ? 'dh-careers-reveal--visible' : 'dh-careers-reveal--hidden'
              }`}
            >
              <h2 id="dh-open-roles-heading" className="dh-roles-heading">Open Roles</h2>
              <span className="dh-roles-heading__accent" aria-hidden="true" />
            </div>

            <div className="dh-roles-list">
              {openPositions.map((job, index) => {
                const apply = getApplyLink(job, careersEmail);
                const chips = getRoleChips(job);
                return (
                  <div
                    key={index}
                    className={`dh-careers-reveal ${
                      rolesSectionVisible ? 'dh-careers-reveal--visible' : 'dh-careers-reveal--hidden'
                    }`}
                    style={{ transitionDelay: `${(index + 1) * 80}ms` }}
                  >
                    <article className="dh-role-card">
                      <div className="dh-role-card__main">
                        <h3 className="dh-role-card__title">{job.title}</h3>
                        {chips.length > 0 && (
                          <ul className="dh-role-card__meta" aria-label="Role details">
                            {chips.map((chip, chipIndex) => (
                              <li key={`${chip.kind}-${chipIndex}`} className="dh-role-card__chip">
                                {chip.kind === 'department' && (
                                  <Building2 size={14} className="dh-role-card__chip-icon" aria-hidden="true" />
                                )}
                                {chip.kind === 'location' && (
                                  <MapPin size={14} className="dh-role-card__chip-icon" aria-hidden="true" />
                                )}
                                {chip.kind === 'type' && (
                                  <Briefcase size={14} className="dh-role-card__chip-icon" aria-hidden="true" />
                                )}
                                <span>{chip.label}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                      <a
                        href={apply.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Apply now for ${job.title} (${apply.isForm ? 'opens application form' : 'opens email'} in a new tab)`}
                        className="dh-role-card__cta"
                      >
                        <span className="dh-role-card__cta-content">
                          <span>Apply Now</span>
                          <ArrowRight size={16} className="dh-role-card__cta-arrow" aria-hidden="true" />
                        </span>
                      </a>
                    </article>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      ) : (
        <section className="py-20 px-6 lg:px-8">
          <div className="max-w-4xl mx-auto">
            <div
              ref={emptyCardRef}
              className={`dh-careers-empty dh-careers-reveal ${
                emptyCardVisible ? 'dh-careers-reveal--visible' : 'dh-careers-reveal--hidden'
              }`}
            >
              <div className="dh-careers-empty__content">
                <div className="dh-careers-empty__icon">
                  <Briefcase className="w-9 h-9" aria-hidden="true" />
                </div>
                <h3 className="dh-careers-empty__title">No open positions currently available</h3>
                <p className="dh-careers-empty__desc">
                  {careersData.noPositionsMessage}
                </p>

                <div className="dh-careers-empty__resume">
                  <span>Think you&apos;d be a great fit anyway? Send your resume to</span>
                  <a
                    href={getGmailComposeUrl(careersEmail)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="dh-careers-empty__pill"
                  >
                    <Mail className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
                    <span>{careersEmail}</span>
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
