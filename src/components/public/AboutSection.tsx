import React, { useRef, useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion, useInView, type Variants } from 'framer-motion';
import { ArrowUpRight } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import logo96 from '../../assets/logo-96.webp';
import logo192 from '../../assets/logo-192.webp';
import { StarRating } from '../common/StarRating';
import './AboutSection.css';

// Dedicated About image (independent of Hero media)
export const ABOUT_IMAGE = {
  src: '/images/about/projects.webp',
  alt: 'DigiHust managed digital business services',
};

export interface PublicExpertAvatar {
  firstName: string;
  photoUrl: string;
}

export interface PublicExpertsSummary {
  expertCount: number;
  totals: {
    total: number;
    managers: number;
    groupLeaders: number;
    freelancers: number;
    interns: number;
  };
  avatars: PublicExpertAvatar[];
}

// Session-scoped cache so scrolling does not re-fetch /api/public-experts
let cachedExpertsSummary: PublicExpertsSummary | null = null;
let cachedExpertsError = false;
let inFlightExpertsPromise: Promise<PublicExpertsSummary | null> | null = null;

async function fetchPublicExpertsSummary(): Promise<PublicExpertsSummary | null> {
  if (cachedExpertsSummary) return cachedExpertsSummary;
  if (cachedExpertsError) return null;
  if (inFlightExpertsPromise) return inFlightExpertsPromise;

  inFlightExpertsPromise = (async () => {
    try {
      const res = await fetch('/api/public-experts', {
        method: 'GET',
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) {
        cachedExpertsError = true;
        return null;
      }
      const data = await res.json();
      if (
        !data ||
        typeof data.expertCount !== 'number' ||
        !data.totals ||
        !Array.isArray(data.avatars)
      ) {
        cachedExpertsError = true;
        return null;
      }
      const normalized: PublicExpertsSummary = {
        expertCount: data.expertCount,
        totals: {
          total: Number(data.totals.total) || 0,
          managers: Number(data.totals.managers) || 0,
          groupLeaders: Number(data.totals.groupLeaders) || 0,
          freelancers: Number(data.totals.freelancers) || 0,
          interns: Number(data.totals.interns) || 0,
        },
        avatars: data.avatars
          .filter(
            (a: any) =>
              a &&
              typeof a.firstName === 'string' &&
              typeof a.photoUrl === 'string' &&
              a.photoUrl.trim() !== ''
          )
          .slice(0, 4),
      };
      cachedExpertsSummary = normalized;
      return normalized;
    } catch {
      cachedExpertsError = true;
      return null;
    } finally {
      inFlightExpertsPromise = null;
    }
  })();

  return inFlightExpertsPromise;
}

function useCountUp(target: number, decimals: number, duration: number, inView: boolean, isDe: boolean) {
  const [displayValue, setDisplayValue] = useState<string>(() => {
    const formatted = (0).toFixed(decimals);
    return isDe ? formatted.replace('.', ',') : formatted;
  });

  useEffect(() => {
    if (!inView) return;

    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const formatted = target.toFixed(decimals);
      setDisplayValue(isDe ? formatted.replace('.', ',') : formatted);
      return;
    }

    let startTimestamp: number | null = null;
    let frameId: number;

    const step = (timestamp: number) => {
      if (!startTimestamp) startTimestamp = timestamp;
      const elapsed = timestamp - startTimestamp;
      const progress = Math.min(elapsed / duration, 1);
      // easeOutCubic curve
      const ease = 1 - Math.pow(1 - progress, 3);
      const current = ease * target;
      const formatted = current.toFixed(decimals);
      setDisplayValue(isDe ? formatted.replace('.', ',') : formatted);

      if (progress < 1) {
        frameId = requestAnimationFrame(step);
      } else {
        const finalFormatted = target.toFixed(decimals);
        setDisplayValue(isDe ? finalFormatted.replace('.', ',') : finalFormatted);
      }
    };

    frameId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frameId);
  }, [target, decimals, duration, inView, isDe]);

  return displayValue;
}

export const AboutSection: React.FC = () => {
  const { t, language } = useLanguage();
  const sectionRef = useRef<HTMLElement>(null);
  const isInView = useInView(sectionRef, { once: true, margin: '-60px' });
  const isNearViewport = useInView(sectionRef, { once: true, margin: '200px 0px' });
  const isDe = language === 'de';

  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [expertsSummary, setExpertsSummary] = useState<PublicExpertsSummary | null>(
    () => cachedExpertsSummary
  );
  const [expertsStatus, setExpertsStatus] = useState<'loading' | 'success' | 'error'>(() => {
    if (cachedExpertsSummary) return 'success';
    if (cachedExpertsError) return 'error';
    return 'loading';
  });
  const [brokenAvatarUrls, setBrokenAvatarUrls] = useState<Record<string, true>>({});

  useEffect(() => {
    if (!isNearViewport) return;
    if (cachedExpertsSummary) {
      setExpertsSummary(cachedExpertsSummary);
      setExpertsStatus('success');
      return;
    }
    if (cachedExpertsError) {
      setExpertsStatus('error');
      return;
    }

    let cancelled = false;
    fetchPublicExpertsSummary().then((res) => {
      if (cancelled) return;
      if (res) {
        setExpertsSummary(res);
        setExpertsStatus('success');
      } else {
        setExpertsSummary(null);
        setExpertsStatus('error');
      }
    });

    return () => {
      cancelled = true;
    };
  }, [isNearViewport]);

  // Count-up stats: 20 (Card 1), backend expert count (Card 2), 4.8 (Card 3)
  const countCard1 = useCountUp(20, 0, 1200, isInView, isDe);
  const countCard2 = useCountUp(
    expertsSummary ? expertsSummary.expertCount : 0,
    0,
    1200,
    isInView && expertsStatus === 'success',
    isDe
  );
  const countCard3 = useCountUp(4.8, 1, 1200, isInView, isDe);

  const displayAvatars = (expertsSummary?.avatars || []).filter(
    (avatar) => !brokenAvatarUrls[avatar.photoUrl]
  );

  const containerVariants: Variants = {
    hidden: { opacity: 0, y: 16 },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        duration: 0.6,
        ease: [0.22, 1, 0.36, 1] as const,
        staggerChildren: 0.08,
      },
    },
  };

  const cardVariants: Variants = {
    hidden: { opacity: 0, y: 16 },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        duration: 0.5,
        ease: [0.22, 1, 0.36, 1] as const,
      },
    },
  };

  return (
    <section
      id="about"
      ref={sectionRef}
      aria-labelledby="dh-about-heading"
      className="dh-about-section"
    >
      <div className="dh-about-container">
        {/* Header Block */}
        <motion.div
          className="dh-about-header"
          initial="hidden"
          animate={isInView ? 'visible' : 'hidden'}
          variants={containerVariants}
        >
          {/* Eyebrow */}
          <div className="dh-about-eyebrow">
            <span>{t('about_eyebrow') || 'About us'}</span>
          </div>

          {/* Headline (Outfit 500, centered, 3 lines) */}
          <h2 id="dh-about-heading" className="dh-about-title">
            <span className="dh-about-title-line">
              {t('about_title_1') || 'One accountable partner'}
            </span>
            <span className="dh-about-title-line">
              {t('about_title_2') || 'that builds, grows and secures'}
            </span>
            <span className="dh-about-title-line dh-about-title-muted">
              {t('about_title_3') || 'your digital business'}
            </span>
          </h2>
        </motion.div>

        {/* Bento Grid */}
        <motion.div
          className="dh-about-bento"
          initial="hidden"
          animate={isInView ? 'visible' : 'hidden'}
          variants={containerVariants}
        >
          {/* CARD 1: Rich Brand Image Card */}
          <motion.article
            className="dh-about-card dh-about-card-hero"
            variants={cardVariants}
            aria-label={t('about_card1_caption') || 'Projects delivered across web, AI, growth and security'}
          >
            {!heroImgFailed && (
              <img
                src={ABOUT_IMAGE.src}
                alt={ABOUT_IMAGE.alt}
                width={1254}
                height={1254}
                className="dh-about-hero-img"
                loading="lazy"
                decoding="async"
                onError={() => setHeroImgFailed(true)}
              />
            )}
            <div className="dh-about-hero-overlay" aria-hidden="true" />

            {/* Top-Left Brand Logo & Wordmark */}
            <div className="dh-about-hero-logo" aria-hidden="true">
              <img
                src={logo96}
                srcSet={`${logo96} 1x, ${logo192} 2x`}
                alt="DigiHust Logo"
                width={24}
                height={24}
                decoding="async"
                loading="lazy"
              />
              <span className="dh-about-hero-wordmark">DigiHust</span>
            </div>

            {/* Top-Right 36px rounded-square button (radius 11px) */}
            <Link
              to="/portfolio"
              className="dh-about-square-btn dh-about-card1-btn"
              aria-label={t('about_card1_link') || 'See our work'}
            >
              <ArrowUpRight className="w-4 h-4" strokeWidth={2.4} />
            </Link>

            {/* Inset Translucent Bottom Glass Panel */}
            <div className="dh-about-card1-panel">
              <div className="dh-about-card1-stat">{countCard1}+</div>
              <p className="dh-about-card1-caption">
                {t('about_card1_caption') || 'Projects delivered across web, AI, growth and security'}
              </p>
            </div>
          </motion.article>

          {/* CARD 2: Domain Experts */}
          <motion.article
            className="dh-about-card dh-about-card-delivery"
            variants={cardVariants}
          >
            {/* TOP Cluster */}
            <div className="dh-about-card-top">
              <div className="dh-about-card-label">
                {t('about_card2_label') || 'Domain experts'}
              </div>
              <div className="dh-about-stat">
                {expertsStatus === 'loading' ? (
                  <span className="dh-about-stat-skeleton" aria-hidden="true" />
                ) : expertsStatus === 'success' && expertsSummary ? (
                  countCard2
                ) : (
                  '—'
                )}
              </div>
            </div>

            {/* BOTTOM Cluster (pinned with margin-top: auto) */}
            <div className="dh-about-card-bottom">
              {expertsStatus === 'loading' && (
                <div className="dh-about-avatars-row" aria-hidden="true">
                  <div className="dh-about-avatar-cluster">
                    {[0, 1, 2, 3].map((idx) => (
                      <span
                        key={idx}
                        className="dh-about-avatar-item dh-about-avatar-skeleton"
                      />
                    ))}
                  </div>
                </div>
              )}
              {expertsStatus === 'success' && displayAvatars.length > 0 && (
                <div className="dh-about-avatars-row">
                  <div className="dh-about-avatar-cluster">
                    {displayAvatars.map((avatar, idx) => (
                      <img
                        key={`${avatar.firstName}-${idx}`}
                        src={avatar.photoUrl}
                        alt={avatar.firstName}
                        width={44}
                        height={44}
                        loading="lazy"
                        decoding="async"
                        className="dh-about-avatar-item dh-about-avatar-img"
                        onError={() =>
                          setBrokenAvatarUrls((prev) => ({
                            ...prev,
                            [avatar.photoUrl]: true,
                          }))
                        }
                      />
                    ))}
                  </div>
                </div>
              )}
              <p className="dh-about-statement">
                {t('about_card2_text') || 'Verified specialists trained through Digiskill, each owning their craft end to end.'}
              </p>
            </div>
          </motion.article>

          {/* CARD 3: Our Approach (Orange Card) */}
          <motion.article
            className="dh-about-card dh-about-card-turnaround"
            variants={cardVariants}
          >
            {/* TOP Cluster */}
            <div className="dh-about-card-top dh-about-card-top-with-btn">
              <div className="dh-about-card-label">
                {t('about_card4_label') || 'Our approach'}
              </div>

              {/* Action Button at TOP-RIGHT, avoiding bottom-right floating CTA */}
              <Link
                to="/contact"
                className="dh-about-square-btn dh-about-card-turnaround-btn"
                aria-label={t('about_card4_link') || 'Start a project with DigiHust'}
              >
                <ArrowUpRight className="w-4 h-4" strokeWidth={2.4} />
              </Link>
            </div>

            {/* Statement directly under label */}
            <p className="dh-about-approach-text">
              {t('about_card4_heading') || 'We find the real business problems, then build the solution.'}
            </p>

            {/* BOTTOM Cluster: Caption */}
            <div className="dh-about-card-bottom">
              <p className="dh-about-approach-caption">
                {t('about_card4_caption') || 'Problem first, tools second.'}
              </p>
            </div>
          </motion.article>

          {/* CARD 4: Customer Satisfaction (White Card) */}
          <motion.article
            className="dh-about-card dh-about-card-contact"
            variants={cardVariants}
          >
            {/* TOP Cluster */}
            <div className="dh-about-card-top">
              <div className="dh-about-card-label">
                {t('about_card3_label') || 'Customer satisfaction'}
              </div>
              <div className="dh-about-stat flex items-baseline">
                <span>{countCard3}</span>
                <span className="dh-about-stat-unit">/5</span>
              </div>
            </div>

            {/* BOTTOM Cluster */}
            <div className="dh-about-card-bottom">
              <div className="dh-about-stars-row">
                <StarRating
                  value={4.8}
                  max={5}
                  size={18}
                  color="#1F7A8C"
                  emptyColor="rgba(10,31,43,0.25)"
                  ariaLabel={t('about_card3_stars_aria') || 'Rated 4.8 out of 5'}
                />
              </div>

              <p className="dh-about-caption">
                {t('about_card3_caption') || 'Based on 40+ client reviews'}
              </p>
            </div>
          </motion.article>
        </motion.div>
      </div>
    </section>
  );
};

export default AboutSection;
