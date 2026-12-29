import React, { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence, useInView, useReducedMotion, type Variants } from 'framer-motion';
import {
  ArrowRight,
  ArrowUpRight,
  Code,
  Palette,
  Cpu,
  TrendingUp,
  Shield,
  Database,
  ChevronRight,
  ChevronDown,
  CheckCircle2,
  Layers,
  Users2,
  Star,
  Quote,
  Check,
  Briefcase,
  ExternalLink,
  X,
} from 'lucide-react';
import { SEOHead } from '../seo/SEOHead';
import { HeroBackdrop } from '../ui/HeroBackdrop';
import { ServiceCard } from '../ui/ServiceCard';
import { WorkShowcaseSection } from './WorkShowcaseSection';
import { LavaProposalButton } from '../ui/LavaProposalButton';
import { GlowCtaButton } from '../ui/GlowCtaButton';
import { GlassCtaButton } from '../ui/GlassCtaButton';
import { HeroRotator } from '../ui/HeroRotator';
import { OrbitRing } from '../ui/OrbitRing';
import { HeroMediaColumns } from '../ui/HeroMediaColumns';
import { AboutSection } from './AboutSection';
import { ServicesSection } from './ServicesSection';
import { ModelAdvantageSection } from './ModelAdvantageSection';
import { HomeTestimonialsSection } from './HomeTestimonialsSection';
import { useLanguage } from '../../context/LanguageContext';
import { useApp } from '../../context/AppContext';
import { Project, getProjectLiveUrl, PROJECTS, getValidProjects, normalizeProject } from '../../data/workProjects';
import { getContactInfo } from '../../lib/contactInfo';
import { handleCardSpotlightMove, handleCardSpotlightLeave } from '../../lib/cardSpotlight';
import {
  getResolvedHeroCtas,
  getResolvedHeroTrustItems,
} from '../../lib/heroContent';
import {
  HOME_FAQ_ITEMS,
  getResolvedFaqs,
  hasHomeFaqOwnTranslation,
} from '../../lib/faqContent';
import { formatImageUrl, handleImageError } from '../../lib/imageUrlHelper';

// ── Service categories ──────────────────────────────────────────────────────
const SERVICES = [
  {
    icon: <Code className="w-6 h-6" />,
    title: 'Development',
    summary: 'Websites · Web Apps · APIs · Full Stack',
    description: 'Fast, scalable, and responsive digital products built with React, Next.js, Node.js, and modern cloud architecture.',
    tags: ['React', 'Next.js', 'Node.js', 'PostgreSQL'],
    color: '#1F7A8C', // Brand Teal
    slug: 'saas-mvp-development',
    linkTarget: '/services/saas-mvp-development',
  },
  {
    icon: <Palette className="w-6 h-6" />,
    title: 'Creative & UI/UX',
    summary: 'Brand Identity · UI/UX · Figma · Motion',
    description: 'Visual identities and user-friendly interfaces designed to elevate brand authority and convert visitors into customers.',
    tags: ['Brand Identity', 'UI/UX Design', 'Figma', 'Motion'],
    color: '#8B5CF6', // Creative Purple
    slug: 'brand-identity-design-system',
    linkTarget: '/services/brand-identity-design-system',
  },
  {
    icon: <Cpu className="w-6 h-6" />,
    title: 'AI & Automation',
    summary: 'LLM Solutions · Chatbots · n8n · Workflows',
    description: 'Integrating customized AI models, workflow automations, and intelligent bots to eliminate repetitive business overhead.',
    tags: ['OpenAI', 'Python', 'n8n', 'Zapier'],
    color: '#0284C7', // Cyber Cyan Blue
    slug: 'ai-workflow-automation',
    linkTarget: '/services/ai-workflow-automation',
  },
  {
    icon: <TrendingUp className="w-6 h-6" />,
    title: 'Marketing & SEO',
    summary: 'Search Optimization · Ads · Content Growth',
    description: 'Targeted search engine optimization, performance ad campaigns, and authoritative content strategies that drive revenue.',
    tags: ['Technical SEO', 'Google Ads', 'Meta Ads', 'Copywriting'],
    color: '#D97706', // Growth Amber
    slug: 'digital-marketing-seo',
    linkTarget: '/services/digital-marketing-seo',
  },
  {
    icon: <Shield className="w-6 h-6" />,
    title: 'Cybersecurity',
    summary: 'Security Audits · Pen Testing · Hardening',
    description: 'Comprehensive vulnerability assessments, penetration testing, and security hardening for web applications and cloud servers.',
    tags: ['Pen Testing', 'OWASP Audit', 'Cloud Security'],
    color: '#E11D48', // Security Crimson Red
    slug: 'cybersecurity-audit',
    linkTarget: '/services/cybersecurity-audit',
  },
  {
    icon: <Database className="w-6 h-6" />,
    title: 'Data Intelligence',
    summary: 'PowerBI · ETL · Analytics · Automation',
    description: 'Converting siloed data into actionable executive dashboards, automated reporting, and structured business insights.',
    tags: ['PowerBI', 'Data Pipelines', 'SQL', 'Analytics'],
    color: '#059669', // Data Emerald Green
    slug: 'data-intelligence-analytics',
    linkTarget: '/services/data-intelligence-analytics',
  },
];

// ── Verified Client Testimonials ────────────────────────────────────────────
const TESTIMONIALS = [
  {
    quote: 'DigiHust transformed our slow, crashing property platform into the fastest portal in our UK regional market. Zero headache managing separate freelancers.',
    name: 'David Sterling',
    role: 'Managing Director',
    company: 'Estates Direct UK',
    avatar: '',
    rating: 5,
  },
  {
    quote: 'The 3D promotional trailers and brand system produced by DigiHust established our electric vehicle startup as an immediate serious contender in Europe.',
    name: 'Markus Vogel',
    role: 'Chief Brand Officer',
    company: 'Veloce Motors DE',
    avatar: '',
    rating: 5,
  },
  {
    quote: 'Their AI squad built an automated tracking bot that resolved 78% of our customer tickets within seconds. Our support team can finally focus on VIP accounts.',
    name: 'Sarah Chen',
    role: 'Head of Operations',
    company: 'LogiXpress Global',
    avatar: '',
    rating: 5,
  },
];

// ── Frequently Asked Questions (Native details/summary for SEO text ratio) ──

const containerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
      delayChildren: 0.1,
    },
  },
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: 'easeOut' } },
};

export const Home: React.FC = () => {
  const { language, t } = useLanguage();
  const { siteContent } = useApp();
  const [buttonsHovered, setButtonsHovered] = useState(false);

  const heroRef = useRef<HTMLElement>(null);
  const shouldReduceMotion = useReducedMotion();

  const heroCtas = getResolvedHeroCtas({
    siteContent,
    language,
    t,
  });
  const heroTrustItems = getResolvedHeroTrustItems({
    siteContent,
    language,
    t,
  });
  const visibleFaqs = getResolvedFaqs(
    siteContent,
    language,
    HOME_FAQ_ITEMS,
    hasHomeFaqOwnTranslation(language)
  );

  const testimonials = (siteContent?.testimonials && siteContent.testimonials.length > 0)
    ? siteContent.testimonials
    : TESTIMONIALS;
  const valueProps = siteContent?.valueProps || [];
  const contactInfo = getContactInfo(siteContent);

  return (
    <div className="overflow-x-clip">
      <SEOHead
        title="DigiHust | Digital Services Handled by Specialized Talent"
        description="One company, coordinated specialist talent. DigiHust delivers web engineering, design systems, AI automation and cybersecurity under one roof."
        schema={[
          {
            '@context': 'https://schema.org',
            '@type': 'ProfessionalService',
            name: 'DigiHust',
            url: 'https://www.digihust.tech',
            logo: 'https://www.digihust.tech/logo.png',
            image: 'https://www.digihust.tech/og-image.jpg',
            description:
              'One company, coordinated specialist talent. DigiHust delivers web engineering, design systems, AI automation and cybersecurity under one roof.',
            address: {
              '@type': 'PostalAddress',
              streetAddress: contactInfo.address,
              addressCountry: 'PK',
            },
            founder: [
              {
                '@type': 'Person',
                name: 'Mahad Abbas',
                jobTitle: 'Founder & CEO',
              },
              {
                '@type': 'Person',
                name: 'Muhammad Haseeb',
                jobTitle: 'Co-Founder',
              },
            ],
          },
          {
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: HOME_FAQ_ITEMS.map((item) => ({
              '@type': 'Question',
              name: item.question,
              acceptedAnswer: {
                '@type': 'Answer',
                text: item.answer,
              },
            })),
          },
        ]}
      />

      {/* ── SECTION 1: HERO (Responsive on all screen sizes) ── */}
      <style>{`
        @media (min-width: 1024px) {
          [data-hero="true"] {
            height: 100vh;
            height: 100svh;
          }
        }
        @media (max-height: 719px) {
          .dh-hero-trust-row {
            display: none !important;
          }
        }
        @media (max-width: 559px) {
          .dh-hero-trust-row {
            white-space: normal !important;
            flex-wrap: wrap !important;
          }
        }
        @media (prefers-reduced-motion: reduce) {
          [data-hero="true"] {
            height: auto !important;
            min-height: calc(100dvh - 4rem) !important;
          }
        }
      `}</style>
      <section
        ref={heroRef}
        data-hero="true"
        className="relative lg:min-h-0 flex flex-col lg:block border-b border-[var(--border-subtle)] overflow-hidden bg-[var(--bg-page)]"
      >
          {/* Animated Hero Backdrop (Panorama Ribbon Wave) */}
          <HeroBackdrop heroRef={heroRef} />

          {/* ── HERO CONTENT WRAPPER ────────────────────────────────────────── */}
          <div
            className="order-1 w-full relative z-10 pt-24 sm:pt-28 pb-8 lg:p-0 lg:h-full lg:flex lg:flex-col lg:justify-center pointer-events-none"
            style={{
              '--dh-hero-btn-h': '54px',
              '--dh-hero-btn-radius': '999px',
            } as React.CSSProperties}
          >
            
            {/* ── DESKTOP LAYOUT (lg and up) ── */}
            <motion.div
              variants={containerVariants}
              initial="hidden"
              animate="visible"
              data-hero-desktop="true"
              className="hidden lg:flex lg:flex-col lg:justify-center pointer-events-auto"
              style={{
                width: 'min(56vw, 64rem)',
                minHeight: 'calc(100vh - var(--dh-nav-bottom, 72px))',
                paddingTop: 'calc(var(--dh-nav-bottom, 72px) + clamp(28px, 5vh, 56px))',
                paddingBottom: 'clamp(24px, 4.5vh, 48px)',
                paddingLeft: 'calc(var(--dh-gutter, clamp(16px, 3.5vw, 40px)) + 15px)',
                alignSelf: 'flex-start',
              }}
            >
              {/* 1. Scramble Headline Rotator (meta row, h1, sub-heading) */}
              <HeroRotator isButtonsHovered={buttonsHovered} />

              {/* 2. Buttons: Glass proposal button + See Our Work */}
              <motion.div
                variants={itemVariants}
                className="flex items-center gap-[14px] w-fit"
                style={{
                  marginTop: 'clamp(24px, 4.4vh, 40px)',
                }}
                onMouseEnter={() => setButtonsHovered(true)}
                onMouseLeave={() => setButtonsHovered(false)}
              >
                {heroCtas.primary.isExternal ? (
                  <a
                    href={heroCtas.primary.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="dh-glass-btn"
                    aria-label={heroCtas.primary.label}
                  >
                    <span className="dh-glass-btn__label">{heroCtas.primary.label}</span>
                    <span className="dh-glass-btn__chip" aria-hidden="true">
                      <ArrowRight className="dh-glass-btn__icon" size={18} strokeWidth={2} />
                    </span>
                  </a>
                ) : (
                  <GlassCtaButton
                    to={heroCtas.primary.link}
                    label={heroCtas.primary.label}
                  />
                )}

                {heroCtas.secondary.isExternal ? (
                  <a
                    href={heroCtas.secondary.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="dh-hero-explore-btn group"
                  >
                    <span className="dh-hero-explore-content">
                      <span>{heroCtas.secondary.label}</span>
                      <ArrowUpRight className="dh-hero-explore-icon" />
                    </span>
                  </a>
                ) : (
                  <Link
                    to={heroCtas.secondary.link}
                    className="dh-hero-explore-btn group"
                  >
                    <span className="dh-hero-explore-content">
                      <span>{heroCtas.secondary.label}</span>
                      <ArrowUpRight className="dh-hero-explore-icon" />
                    </span>
                  </Link>
                )}
              </motion.div>

              {/* 3. Trust Row (ONE line, 3 items) */}
              <motion.div
                variants={itemVariants}
                className="dh-hero-trust-row flex items-center gap-x-[20px] select-none whitespace-nowrap"
                style={{
                  marginTop: 'clamp(16px, 3vh, 28px)',
                }}
              >
                {heroTrustItems.map((itemText, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <CheckCircle2 size={16} className="text-[var(--brand-teal-text)] shrink-0" strokeWidth={2} />
                    <span className="text-[13px] font-semibold text-[var(--text-muted)]">
                      {itemText}
                    </span>
                  </div>
                ))}
              </motion.div>
            </motion.div>

            {/* ── MOBILE LAYOUT (< 1024px) ── */}
            <motion.div
              variants={containerVariants}
              initial="hidden"
              animate="visible"
              className="block lg:hidden w-full pointer-events-auto px-6"
            >
              <HeroRotator isButtonsHovered={buttonsHovered} />

              <motion.div
                variants={itemVariants}
                className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
                style={{
                  marginTop: 'clamp(20px, 3.8vh, 32px)',
                }}
                onMouseEnter={() => setButtonsHovered(true)}
                onMouseLeave={() => setButtonsHovered(false)}
              >
                {heroCtas.primary.isExternal ? (
                  <a
                    href={heroCtas.primary.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="dh-glass-btn w-full sm:w-auto"
                    aria-label={heroCtas.primary.label}
                  >
                    <span className="dh-glass-btn__label">{heroCtas.primary.label}</span>
                    <span className="dh-glass-btn__chip" aria-hidden="true">
                      <ArrowRight className="dh-glass-btn__icon" size={18} strokeWidth={2} />
                    </span>
                  </a>
                ) : (
                  <GlassCtaButton
                    to={heroCtas.primary.link}
                    label={heroCtas.primary.label}
                    className="w-full sm:w-auto"
                  />
                )}
                {heroCtas.secondary.isExternal ? (
                  <a
                    href={heroCtas.secondary.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="dh-hero-explore-btn group w-full sm:w-auto"
                  >
                    <span className="dh-hero-explore-content">
                      <span>{heroCtas.secondary.label}</span>
                      <ArrowUpRight className="dh-hero-explore-icon" />
                    </span>
                  </a>
                ) : (
                  <Link
                    to={heroCtas.secondary.link}
                    className="dh-hero-explore-btn group w-full sm:w-auto"
                  >
                    <span className="dh-hero-explore-content">
                      <span>{heroCtas.secondary.label}</span>
                      <ArrowUpRight className="dh-hero-explore-icon" />
                    </span>
                  </Link>
                )}
              </motion.div>

              <motion.div
                variants={itemVariants}
                className="dh-hero-trust-row flex flex-wrap items-center gap-x-4 gap-y-2 mt-5 select-none"
              >
                {heroTrustItems.map((itemText, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <CheckCircle2 size={16} className="text-[var(--brand-teal-text)] shrink-0" strokeWidth={2} />
                    <span className="text-[13px] font-semibold text-[var(--text-muted)]">
                      {itemText}
                    </span>
                  </div>
                ))}
              </motion.div>
            </motion.div>

          </div>

          {/* HeroMediaColumns: order-2 on mobile (below text), absolute on desktop */}
          <div className="order-2 w-full lg:w-auto relative lg:static z-10 px-6 lg:px-0 pb-12 lg:pb-0 pointer-events-none">
            <HeroMediaColumns heroRef={heroRef} />
          </div>
        </section>

      {/* ── SECTION 1.5: ABOUT US (BENTO GRID) ── */}
      <AboutSection />

      {/* ── SECTION 2: SERVICES OVERVIEW (2x2 CHECKERBOARD BENTO) ── */}
      <ServicesSection />

      {/* ── SECTION 3: THE MODEL ADVANTAGE / WHY DIGIHUST ── */}
      <ModelAdvantageSection />

      {/* ── SECTION 4: SELECTED WORK (Extracted Showcase) ── */}
      <WorkShowcaseSection />

      {/* ── SECTION 5: CLIENT FEEDBACK ── */}
      <HomeTestimonialsSection testimonials={testimonials} t={t} />

      {/* ── SECTION 6: FREQUENTLY ASKED QUESTIONS ── */}
      <section id="home-faq" className="py-24 px-6 lg:px-8 border-t border-[var(--border-subtle)] bg-[var(--bg-page)] relative">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="font-display font-extrabold text-3xl sm:text-4xl text-[var(--text-heading)] mb-4">
              Frequently Asked Questions
            </h2>
            <p className="text-[var(--text-body)] text-sm sm:text-base max-w-xl mx-auto leading-relaxed">
              Everything you need to know about our coordinated specialist squads, milestone guarantees, and project delivery.
            </p>
          </div>

          <div className="space-y-4">
            {visibleFaqs.map((item, idx) => (
              <details
                key={'id' in item && item.id ? item.id : idx}
                className="group p-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--brand-teal)]/40 transition-colors"
              >
                <summary className="flex items-center justify-between cursor-pointer list-none font-display font-bold text-base sm:text-lg text-[var(--text-heading)] focus:outline-none">
                  <span>{item.question}</span>
                  <ChevronDown className="w-5 h-5 text-[var(--brand-teal)] transition-transform duration-200 group-open:rotate-180 shrink-0 ml-4" />
                </summary>
                <p className="mt-4 text-sm sm:text-base text-[var(--text-body)] leading-relaxed border-t border-[var(--border-subtle)] pt-4">
                  {item.answer}
                </p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ── SECTION 7: CALL TO ACTION ── */}
      <section id="home-cta" className="py-24 px-6 lg:px-8 border-t border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-center relative overflow-hidden">
        <div className="max-w-3xl mx-auto relative z-10">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
          >
            <h2 className="font-display font-extrabold text-4xl sm:text-5xl text-[var(--text-heading)] mb-4">
              {t('cta_heading')}
            </h2>
            <p className="text-lg text-[var(--text-body)] mb-10 max-w-xl mx-auto">
              {t('cta_sub')}
            </p>
            <div className="inline-block">
              <LavaProposalButton label={t('btn_start_proposal')} />
            </div>
          </motion.div>
        </div>
      </section>

    </div>
  );
};
