import React, { useRef, useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion, useInView, type Variants } from 'framer-motion';
import { ArrowUpRight } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { fetchPublicTeam, type PublicTeamRow } from '../../lib/dbService';
import {
  extractFirstName,
  getTeamMemberCategory,
  isRealAvatar,
  TEAM_CATEGORY_I18N_KEY,
  type TeamCategory,
} from '../../lib/publicTeam';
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
  category: TeamCategory;
}

export interface AboutExpertsSummary {
  expertCount: number;
  totals: {
    total: number;
    managers: number;
    groupLeaders: number;
    freelancers: number;
    interns: number;
  };
  specialists: PublicExpertAvatar[];
  avatars: PublicExpertAvatar[];
}

const MANAGEMENT_ROLES = new Set(['management', 'ceo', 'manager']);

function buildExpertsSummaryFromTeam(rows: PublicTeamRow[]): AboutExpertsSummary {
  const totals = {
    total: 0,
    managers: 0,
    groupLeaders: 0,
    freelancers: 0,
    interns: 0,
  };

  // Ordered as returned by fetchPublicTeam(); excludes interns and management/CEO/manager tiers.
  const specialistsWithPhotos: PublicExpertAvatar[] = [];
  let expertCount = 0;

  for (const row of rows) {
    const status = typeof row.status === 'string' ? row.status.trim().toLowerCase() : '';
    if (status !== 'active') continue;

    totals.total += 1;
    const role = typeof row.role === 'string' ? row.role.trim().toLowerCase() : '';
    const roleTier = typeof row.role_tier === 'string' ? row.role_tier.trim().toLowerCase() : '';

    if (role === 'intern' || roleTier === 'intern') {
      totals.interns += 1;
      continue;
    }

    if (MANAGEMENT_ROLES.has(role) || MANAGEMENT_ROLES.has(roleTier)) {
      totals.managers += 1;
      continue;
    }

    if (role === 'group_leader' || roleTier === 'group_leader') totals.groupLeaders += 1;
    else totals.freelancers += 1;

    expertCount += 1;

    if (isRealAvatar(row.avatar_url)) {
      specialistsWithPhotos.push({
        firstName: extractFirstName(row.name),
        photoUrl: row.avatar_url.trim(),
        category: getTeamMemberCategory(row.group_id, row.title),
      });
    }
  }

  return {
    expertCount,
    totals,
    specialists: specialistsWithPhotos,
    avatars: specialistsWithPhotos.slice(0, 4),
  };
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

  const deliveryCardRef = useRef<HTMLElement>(null);
  const [isCardVisible, setIsCardVisible] = useState(false);
  const [isTabVisible, setIsTabVisible] = useState(() =>
    typeof document === 'undefined' ? true : !document.hidden
  );

  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [expertsSummary, setExpertsSummary] = useState<AboutExpertsSummary | null>(null);
  const [expertsStatus, setExpertsStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [brokenAvatarUrls, setBrokenAvatarUrls] = useState<Record<string, true>>({});
  const [spotlightState, setSpotlightState] = useState<{
    index: number;
    prev: PublicExpertAvatar | null;
    step: number;
  }>({ index: 0, prev: null, step: 0 });

  useEffect(() => {
    if (!isNearViewport) return;

    let cancelled = false;
    fetchPublicTeam().then((res) => {
      if (cancelled) return;
      if (res.ok) {
        setExpertsSummary(buildExpertsSummaryFromTeam(res.rows));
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

  // Track card viewport visibility and browser tab visibility for spotlight timer
  useEffect(() => {
    const handleVisibility = () => {
      setIsTabVisible(!document.hidden);
    };
    document.addEventListener('visibilitychange', handleVisibility);

    const cardNode = deliveryCardRef.current;
    let observer: IntersectionObserver | null = null;
    if (cardNode && typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (entry) {
            setIsCardVisible(entry.isIntersecting);
          }
        },
        { threshold: 0.1 }
      );
      observer.observe(cardNode);
    } else {
      setIsCardVisible(true);
    }

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      if (observer) observer.disconnect();
    };
  }, []);

  const spotlightList = (expertsSummary?.specialists || []).filter(
    (item) => !brokenAvatarUrls[item.photoUrl]
  );

  useEffect(() => {
    setSpotlightState((prev) => {
      if (spotlightList.length === 0) {
        return prev.index === 0 && prev.prev === null && prev.step === 0
          ? prev
          : { index: 0, prev: null, step: 0 };
      }
      if (prev.index >= spotlightList.length) {
        return { index: 0, prev: null, step: prev.step };
      }
      return prev;
    });
  }, [spotlightList.length]);

  useEffect(() => {
    if (
      expertsStatus !== 'success' ||
      spotlightList.length <= 1 ||
      !isCardVisible ||
      !isTabVisible
    ) {
      return;
    }

    const intervalId = window.setInterval(() => {
      setSpotlightState((current) => {
        const safeIdx = current.index % spotlightList.length;
        const nextIdx = (safeIdx + 1) % spotlightList.length;
        return {
          index: nextIdx,
          prev: spotlightList[safeIdx] || null,
          step: current.step + 1,
        };
      });
    }, 3000);

    return () => window.clearInterval(intervalId);
  }, [expertsStatus, spotlightList, isCardVisible, isTabVisible]);

  useEffect(() => {
    if (!spotlightState.prev) return;
    const clearTimer = window.setTimeout(() => {
      setSpotlightState((current) => ({ ...current, prev: null }));
    }, 460);
    return () => window.clearTimeout(clearTimer);
  }, [spotlightState.step, spotlightState.prev]);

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
  const overflowCount = expertsSummary
    ? Math.max(0, expertsSummary.expertCount - displayAvatars.length)
    : 0;
  const activeSpotlight =
    spotlightList.length > 0 ? spotlightList[spotlightState.index % spotlightList.length] : null;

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
            ref={deliveryCardRef}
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

            {/* MIDDLE: Live Specialist Spotlight */}
            {expertsStatus === 'loading' && (
              <div className="dh-about-spotlight" aria-hidden="true">
                <div className="dh-about-spotlight-circle dh-about-spotlight-skeleton" />
                <div className="dh-about-spotlight-meta">
                  <span className="dh-about-spotlight-skel-name" />
                  <span className="dh-about-spotlight-skel-cat" />
                </div>
              </div>
            )}
            {expertsStatus === 'success' && activeSpotlight && (
              <div className="dh-about-spotlight">
                <div className="dh-about-spotlight-circle">
                  {spotlightState.prev && (
                    <img
                      key={`exit-${spotlightState.step - 1}-${spotlightState.prev.photoUrl}`}
                      src={spotlightState.prev.photoUrl}
                      alt=""
                      aria-hidden="true"
                      width={120}
                      height={120}
                      decoding="async"
                      className="dh-about-spotlight-img dh-about-spotlight-img--exiting"
                    />
                  )}
                  <img
                    key={`enter-${spotlightState.step}-${activeSpotlight.photoUrl}`}
                    src={activeSpotlight.photoUrl}
                    alt={activeSpotlight.firstName}
                    aria-label={activeSpotlight.firstName}
                    width={120}
                    height={120}
                    decoding="async"
                    className={`dh-about-spotlight-img ${
                      spotlightState.step > 0 ? 'dh-about-spotlight-img--entering' : ''
                    }`}
                    onError={() =>
                      setBrokenAvatarUrls((prev) => ({
                        ...prev,
                        [activeSpotlight.photoUrl]: true,
                      }))
                    }
                  />
                </div>
                <div className="dh-about-spotlight-meta">
                  <div className="dh-about-spotlight-name">{activeSpotlight.firstName}</div>
                  <div className="dh-about-spotlight-cat">
                    {t(TEAM_CATEGORY_I18N_KEY[activeSpotlight.category])}
                  </div>
                </div>
              </div>
            )}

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
                        width={58}
                        height={58}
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
                    {overflowCount > 0 && (
                      <span
                        className="dh-about-avatar-item dh-about-avatar-overflow"
                        aria-label={`+${overflowCount}`}
                      >
                        +{overflowCount}
                      </span>
                    )}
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
