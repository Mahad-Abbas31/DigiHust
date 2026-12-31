import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { SEOHead } from '../seo/SEOHead';
import { ClosingCtaSection } from '../common/ClosingCtaSection';
import { TeamSection } from './TeamSection';
import { useApp } from '../../context/AppContext';
import { useLanguage } from '../../context/LanguageContext';
import { ABOUT_MISSION_FOUNDERS_PHOTO } from '../../data/aboutMissionImages';
import './About.css';

function renderTwoToneHeading(text: string, mode: 'lastWord' | 'sentenceOrHalf'): React.ReactNode {
  if (!text) return text;

  let head = '';
  let tail = '';

  if (mode === 'lastWord') {
    const idx = text.lastIndexOf(' ');
    if (idx <= 0 || idx === text.length - 1) return text;
    head = text.slice(0, idx + 1);
    tail = text.slice(idx + 1);
  } else {
    const sentenceMatch = text.match(/^([^.!?]+[.!?]\s+)(.+)$/);
    if (sentenceMatch) {
      head = sentenceMatch[1];
      tail = sentenceMatch[2];
    } else {
      const tokens = text.split(/(\s+)/);
      const wordIndices: number[] = [];
      tokens.forEach((token, idx) => {
        if (token.trim().length > 0) wordIndices.push(idx);
      });
      if (wordIndices.length < 2) return text;
      const splitAfterWord = Math.ceil(wordIndices.length / 2) - 1;
      const sepIdx = wordIndices[splitAfterWord] + 1;
      head = tokens.slice(0, sepIdx).join('') + (tokens[sepIdx] || '');
      tail = tokens.slice(sepIdx + (tokens[sepIdx] ? 1 : 0)).join('');
    }
  }

  if (!tail) return text;
  return (
    <>
      {head}
      <span className="text-[var(--brand-teal)]">{tail}</span>
    </>
  );
}

interface ParsedStatValue {
  target: number;
  suffix: string;
  hasCommas: boolean;
}

function parseStatValue(raw: string): ParsedStatValue | null {
  const match = raw.match(/^([\d,]+)(.*)$/);
  if (!match) return null;
  const digitsOnly = match[1].replace(/,/g, '');
  if (!/^\d+$/.test(digitsOnly)) return null;
  const target = Number.parseInt(digitsOnly, 10);
  if (!Number.isFinite(target)) return null;
  return {
    target,
    suffix: match[2],
    hasCommas: match[1].includes(','),
  };
}

function formatStatAtProgress(raw: string, progress: number): string {
  const parsed = parseStatValue(raw);
  if (!parsed || progress >= 1) return raw;
  const current = Math.round(parsed.target * progress);
  const formatted = parsed.hasCommas ? current.toLocaleString('en-US') : String(current);
  return `${formatted}${parsed.suffix}`;
}

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(
    () =>
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(mq.matches);
    const onChange = (event: MediaQueryListEvent) => setReduced(event.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return reduced;
}

function useSectionReveal(ref: React.RefObject<HTMLElement | null>, prefersReduced: boolean): boolean {
  const [revealed, setRevealed] = useState<boolean>(
    () => typeof window === 'undefined' || typeof IntersectionObserver === 'undefined' || prefersReduced
  );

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

  return revealed;
}

function useStatsCountUp(ref: React.RefObject<HTMLElement | null>, prefersReduced: boolean): number {
  const [progress, setProgress] = useState<number>(() =>
    typeof window === 'undefined' || typeof IntersectionObserver === 'undefined' || prefersReduced ? 1 : 0
  );
  const elapsedRef = useRef(0);
  const doneRef = useRef(progress >= 1);

  useEffect(() => {
    if (prefersReduced || typeof IntersectionObserver === 'undefined') {
      doneRef.current = true;
      setProgress(1);
      return;
    }
    if (doneRef.current) return;

    const node = ref.current;
    if (!node) {
      doneRef.current = true;
      setProgress(1);
      return;
    }

    const durationMs = 1400;
    let rafId: number | null = null;
    let lastTs: number | null = null;
    let active = false;

    const stopRaf = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      lastTs = null;
    };

    const tick = (now: number) => {
      if (!active || doneRef.current) {
        stopRaf();
        return;
      }
      if (lastTs !== null) {
        elapsedRef.current += now - lastTs;
      }
      lastTs = now;
      const t = Math.min(1, elapsedRef.current / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      setProgress(eased);
      if (t >= 1) {
        doneRef.current = true;
        stopRaf();
        observer.disconnect();
        return;
      }
      rafId = requestAnimationFrame(tick);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        active = entry.isIntersecting;
        if (active && !doneRef.current && rafId === null) {
          lastTs = null;
          rafId = requestAnimationFrame(tick);
        } else if (!active) {
          stopRaf();
        }
      },
      { threshold: 0.2 }
    );

    observer.observe(node);

    return () => {
      active = false;
      stopRaf();
      observer.disconnect();
    };
  }, [ref, prefersReduced]);

  return progress;
}

function revealProps(isRevealed: boolean, index: number, extraClass = '') {
  return {
    className: `${extraClass ? `${extraClass} ` : ''}dh-about-reveal ${
      isRevealed ? 'dh-about-reveal--visible' : 'dh-about-reveal--hidden'
    }`,
    style: { '--reveal-index': index } as React.CSSProperties,
  };
}

export const About: React.FC = () => {
  const { siteContent } = useApp();
  const { t } = useLanguage();
  const aboutData = siteContent?.about;
  const prefersReduced = usePrefersReducedMotion();

  const missionRef = useRef<HTMLElement>(null);
  const problemRef = useRef<HTMLElement>(null);
  const solutionRef = useRef<HTMLElement>(null);
  const statsStripRef = useRef<HTMLDivElement>(null);

  const missionVisible = useSectionReveal(missionRef, prefersReduced);
  const problemVisible = useSectionReveal(problemRef, prefersReduced);
  const solutionVisible = useSectionReveal(solutionRef, prefersReduced);
  const statsProgress = useStatsCountUp(statsStripRef, prefersReduced);

  return (
    <div className="dh-about-page">
      <SEOHead
        title="About DigiHust | Our Origin, Mission & Team Model"
        description="Learn how DigiHust was founded inside the Digiskill ecosystem to bridge Pakistani digital talent with international client opportunities under one managed entity."
        schema={{
          '@context': 'https://schema.org',
          '@type': 'AboutPage',
          name: 'About DigiHust',
          description: 'Learn how DigiHust was founded inside the Digiskill ecosystem to bridge Pakistani digital talent with international client opportunities under one managed entity.',
          url: 'https://www.digihust.tech/about',
          publisher: {
            '@type': 'Organization',
            name: 'DigiHust',
            url: 'https://www.digihust.tech'
          }
        }}
      />

      {/* Header */}
      <section
        ref={missionRef}
        data-hero="true"
        className="dh-about-page__section dh-about-page__section--band-page dh-about-mission px-6 lg:px-8"
      >
        <div className="dh-about-mission__container">
          <div className="dh-about-mission__copy-col">
            <div {...revealProps(missionVisible, 0)}>
              <h1 className="font-display font-extrabold text-4xl sm:text-5xl lg:text-6xl text-[var(--text-heading)] mb-6 dh-about-page__heading dh-about-mission__heading">
                {renderTwoToneHeading('The DigiHust Mission.', 'lastWord')}
              </h1>
            </div>
            <div {...revealProps(missionVisible, 1)}>
              <p className="text-lg text-[var(--text-body)] dh-about-page__copy dh-about-mission__desc">
                {aboutData?.mission || "Founded inside Pakistan's Digiskill community to replace isolated freelance hustling with managed, world-class project delivery."}
              </p>
            </div>
            <div {...revealProps(missionVisible, 2)}>
              <div className="dh-about-mission__accent" aria-hidden="true" />
            </div>
          </div>

          <div className="dh-about-mission__bento">
            <div
              className={`dh-about-mission__bento-tile dh-about-mission__bento-tile--photo dh-about-mission__tile-reveal ${
                missionVisible ? 'dh-about-mission__tile-reveal--visible' : 'dh-about-mission__tile-reveal--hidden'
              }`}
              style={{ '--tile-delay': '0ms' } as React.CSSProperties}
            >
              <img
                src={ABOUT_MISSION_FOUNDERS_PHOTO.src}
                alt={ABOUT_MISSION_FOUNDERS_PHOTO.alt}
                width={ABOUT_MISSION_FOUNDERS_PHOTO.width}
                height={ABOUT_MISSION_FOUNDERS_PHOTO.height}
                loading="eager"
                decoding="async"
                className="dh-about-mission__photo-img"
              />
            </div>

            <div
              className={`dh-about-mission__bento-tile dh-about-mission__bento-tile--text dh-about-mission__tile-reveal ${
                missionVisible ? 'dh-about-mission__tile-reveal--visible' : 'dh-about-mission__tile-reveal--hidden'
              }`}
              style={{ '--tile-delay': '60ms' } as React.CSSProperties}
            >
              <p className="dh-about-mission__flow">
                <span className="dh-about-mission__flow-step">
                  <span>{t('about_mission_flow_talent')}</span>
                  <span className="dh-about-mission__flow-arrow" aria-hidden="true">&rarr;</span>
                </span>
                <span className="dh-about-mission__flow-step">
                  <span>{t('about_mission_flow_squad')}</span>
                  <span className="dh-about-mission__flow-arrow" aria-hidden="true">&rarr;</span>
                </span>
                <span className="dh-about-mission__flow-step">
                  <span>{t('about_mission_flow_delivery')}</span>
                </span>
              </p>
            </div>

            <div
              className={`dh-about-mission__bento-tile dh-about-mission__bento-tile--text dh-about-mission__tile-reveal ${
                missionVisible ? 'dh-about-mission__tile-reveal--visible' : 'dh-about-mission__tile-reveal--hidden'
              }`}
              style={{ '--tile-delay': '120ms' } as React.CSSProperties}
            >
              <p className="dh-about-mission__statement">
                {t('model_v2_heading_b')}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* The Problem Section */}
      <section ref={problemRef} className="dh-about-page__section dh-about-page__section--band-page px-6 lg:px-8">
        <div className="max-w-7xl mx-auto text-center">
          <div {...revealProps(problemVisible, 0)}>
            <h2 className="font-display font-extrabold text-[var(--text-heading)] dh-about-page__heading dh-about-page__heading--section">
              {renderTwoToneHeading('Exceptional Talent. Broken Freelance Marketplaces.', 'sentenceOrHalf')}
            </h2>
          </div>
          <div className="dh-about-page__copy dh-about-page__copy--stack">
            <div {...revealProps(problemVisible, 1)}>
              <p className="dh-about-page__lead">
                Pakistan produces thousands of skilled software engineers, brand designers, and AI practitioners every year. Yet, on traditional gig marketplaces, individual freelancers are trapped in races to the bottom on price, working in isolated silos without project management support.
              </p>
            </div>
            <div {...revealProps(problemVisible, 2)}>
              <p className="dh-about-page__subcopy">
                Simultaneously, international companies waste dozens of hours vetting unverified profiles, struggling through communication barriers, and trying to orchestrate multiple uncoordinated freelancers.
              </p>
            </div>
          </div>

          <div {...revealProps(problemVisible, 3, 'dh-about-stats-wrap')}>
            <div ref={statsStripRef} className="dh-about-stats-strip">
              {[
                {
                  stat: '10,000+',
                  title: 'Digiskill Graduates Sourced',
                  sub: 'Vetted domain specialists ready for enterprise delivery',
                },
                {
                  stat: '78%',
                  title: 'Client Time Saved',
                  sub: 'By interacting with one lead rather than five disparate freelancers',
                },
                {
                  stat: '100%',
                  title: 'Accountability Guaranteed',
                  sub: 'Under single SLA contract with dedicated quality checkpoints',
                },
              ].map((s, idx) => (
                <div
                  key={s.title}
                  className={`dh-about-stats-strip__item dh-about-reveal ${
                    problemVisible ? 'dh-about-reveal--visible' : 'dh-about-reveal--hidden'
                  }`}
                  style={{ '--reveal-index': 3 + idx } as React.CSSProperties}
                >
                  <div
                    className="font-display dh-about-stats-strip__num"
                    style={{ minWidth: `${s.stat.length}ch` }}
                  >
                    {formatStatAtProgress(s.stat, statsProgress)}
                  </div>
                  <h3 className="dh-about-stats-strip__title">{s.title}</h3>
                  <p className="dh-about-stats-strip__sub">{s.sub}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* The Solution Section */}
      <section
        ref={solutionRef}
        className="dh-about-page__section dh-about-page__section--band-tinted px-6 lg:px-8 border-b border-[var(--border-subtle)]"
      >
        <div className="max-w-7xl mx-auto text-center">
          <div {...revealProps(solutionVisible, 0)}>
            <h2 className="font-display font-extrabold text-[var(--text-heading)] dh-about-page__heading dh-about-page__heading--section">
              {renderTwoToneHeading('A Sustainable Bridge Between Talent & Enterprise Demand.', 'sentenceOrHalf')}
            </h2>
          </div>
          <div className="dh-about-page__copy dh-about-page__copy--stack">
            <div {...revealProps(solutionVisible, 1)}>
              <p className="dh-about-page__lead">
                DigiHust operates as a centralized management and delivery engine. We acquire clients centrally, architect technical solutions, and route development directly to specialized squads.
              </p>
            </div>
            <div {...revealProps(solutionVisible, 2)}>
              <p className="dh-about-page__subcopy">
                Clients receive agency-grade reliability, transparent communication, and structured delivery. Our specialists receive continuous growth, mentorship, and a collaborative team environment.
              </p>
            </div>
          </div>

          <div className="dh-about-features-grid">
            {[
              {
                num: '01',
                title: 'Centralized Client Scoping',
                desc: 'Single point of contact, professional scoping, and dedicated sprint management.',
              },
              {
                num: '02',
                title: 'Specialized Squads, Not Generalists',
                desc: 'Every project receives domain specialists matched to their exact tech requirements.',
              },
              {
                num: '03',
                title: 'Verified Quality Standards',
                desc: 'Structured code reviews, strict staging QA passes, and verifiable credentials.',
              },
            ].map((item, idx) => (
              <div key={item.title} {...revealProps(solutionVisible, 3 + idx, 'h-full')}>
                <div className="dh-about-feature-card">
                  <span className="dh-about-feature-card__num">{item.num}</span>
                  <h3 className="font-bold text-[var(--text-heading)] text-base mb-2">{item.title}</h3>
                  <p className="text-sm text-[var(--text-muted)] leading-relaxed">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>


      {/* Core Values (Hustle. Create. Deliver.) */}
      <section className="bg-[var(--bg-page)] py-20 px-6 lg:px-8">
        <div className="max-w-5xl mx-auto text-center">
          <h2 className="font-display font-extrabold text-3xl sm:text-4xl text-[var(--text-heading)] mb-12">
            How We Operate Every Day
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 text-left">
            {[
              {
                word: 'Hustle',
                tag: 'Proactive Drive',
                desc: 'We do not wait for solutions to appear. We actively diagnose, prototype, and build with relentless urgency.',
              },
              {
                word: 'Create',
                tag: 'Craft & Precision',
                desc: 'We build with clean architectural discipline, intentional UI design, and production-grade maintainability.',
              },
              {
                word: 'Deliver',
                tag: 'Accountability',
                desc: 'Promises made are promises delivered. Every milestone is rigorously tested before client sign-off.',
              },
            ].map((val) => (
              <motion.div
                key={val.word}
                initial={{ opacity: 0, y: 15 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                whileHover={{ y: -6, scale: 1.01 }}
                transition={{ duration: 0.18, ease: 'easeOut' }}
                className="p-8 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:shadow-xl hover:border-[var(--brand-teal)] transition-all duration-200 ease-out cursor-default select-none"
              >
                <span className="text-xs font-bold text-[var(--brand-teal)] uppercase tracking-wider">
                  {val.tag}
                </span>
                <h3 className="font-display font-black text-3xl text-[var(--text-heading)] my-2">
                  {val.word}.
                </h3>
                <p className="text-sm text-[var(--text-body)] leading-relaxed">{val.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Team (founders, specialists, interns) — merged from the former /team page */}
      <section id="team" aria-label="Our team" className="team-section-root scroll-mt-20">
        <TeamSection />
      </section>

      {/* CTA */}
      <ClosingCtaSection
        heading="Partner with DigiHust"
        description="Whether you need a dedicated development squad or a complete brand overhaul, we are ready."
        buttonLabel="Get a Scoped Quote"
        to="/contact"
        descriptionClassName="text-[var(--text-body)] mb-8 max-w-md mx-auto"
      />
    </div>
  );
};
