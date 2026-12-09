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
  fullName: string;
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
const MAX_ROW_AVATARS = 7;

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
      const firstName = extractFirstName(row.name);
      const fullName = typeof row.name === 'string' && row.name.trim() ? row.name.trim() : firstName;
      specialistsWithPhotos.push({
        fullName,
        firstName,
        photoUrl: row.avatar_url.trim(),
        category: getTeamMemberCategory(row.group_id, row.title),
      });
    }
  }

  return {
    expertCount,
    totals,
    specialists: specialistsWithPhotos,
    avatars: specialistsWithPhotos.slice(0, MAX_ROW_AVATARS),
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
  const centerTargetRef = useRef<HTMLDivElement>(null);
  const floatingImgRef = useRef<HTMLImageElement>(null);
  const slotRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const cycleIndexRef = useRef(0);

  const [isCardVisible, setIsCardVisible] = useState(false);
  const [isTabVisible, setIsTabVisible] = useState(() =>
    typeof document === 'undefined' ? true : !document.hidden
  );
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
  const [resizeTick, setResizeTick] = useState(0);

  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [expertsSummary, setExpertsSummary] = useState<AboutExpertsSummary | null>(null);
  const [expertsStatus, setExpertsStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [brokenAvatarUrls, setBrokenAvatarUrls] = useState<Record<string, true>>({});
  const [imagesReady, setImagesReady] = useState(false);

  // FLIP loop active element state
  const [flyingIdx, setFlyingIdx] = useState<number | null>(null);
  const [awayIdx, setAwayIdx] = useState<number | null>(null);
  const [captionIdx, setCaptionIdx] = useState<number | null>(null);
  const [captionVisible, setCaptionVisible] = useState(false);
  const [isAnimating, setIsAnimating] = useState(false);

  // Reduced-motion static/opacity fallback index
  const [reducedIdx, setReducedIdx] = useState(0);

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

  // Track card viewport visibility, tab visibility, reduced-motion, and window resize
  useEffect(() => {
    const handleVisibility = () => {
      setIsTabVisible(!document.hidden);
    };
    document.addEventListener('visibilitychange', handleVisibility);

    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mq.matches);
    const handleMotionChange = (e: MediaQueryListEvent) => {
      setPrefersReducedMotion(e.matches);
    };
    mq.addEventListener('change', handleMotionChange);

    let resizeTimer: number | undefined;
    const handleResize = () => {
      if (resizeTimer) window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        setResizeTick((n) => n + 1);
      }, 150);
    };
    window.addEventListener('resize', handleResize);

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
      mq.removeEventListener('change', handleMotionChange);
      window.removeEventListener('resize', handleResize);
      if (resizeTimer) window.clearTimeout(resizeTimer);
      if (observer) observer.disconnect();
    };
  }, []);

  const displayAvatars = (expertsSummary?.avatars || []).filter(
    (avatar) => !brokenAvatarUrls[avatar.photoUrl]
  );
  const avatarUrlsSignature = displayAvatars.map((a) => a.photoUrl).join('|');

  // Preload & decode specialist photos before starting the FLIP loop
  useEffect(() => {
    if (expertsStatus !== 'success' || displayAvatars.length === 0) {
      setImagesReady(false);
      return;
    }

    let cancelled = false;
    setImagesReady(false);

    const preloadOne = (src: string) =>
      new Promise<void>((resolve) => {
        const img = new Image();
        img.src = src;
        if (typeof img.decode === 'function') {
          img.decode().then(() => resolve()).catch(() => resolve());
        } else {
          img.onload = () => resolve();
          img.onerror = () => resolve();
        }
      });

    Promise.all(displayAvatars.map((item) => preloadOne(item.photoUrl))).then(() => {
      if (!cancelled) setImagesReady(true);
    });

    return () => {
      cancelled = true;
    };
  }, [expertsStatus, avatarUrlsSignature]);

  // Sequential FLIP loop: Lift-off (650ms w/ arc) -> Hold (3000ms) -> Return (550ms) -> Next
  useEffect(() => {
    const canRunFlip =
      expertsStatus === 'success' &&
      displayAvatars.length >= 2 &&
      imagesReady &&
      isCardVisible &&
      isTabVisible &&
      !prefersReducedMotion;

    if (!canRunFlip) {
      setAwayIdx(null);
      setFlyingIdx(null);
      setCaptionIdx(null);
      setCaptionVisible(false);
      setIsAnimating(false);
      return;
    }

    let cancelled = false;
    let currentAnimation: Animation | null = null;
    const timeouts = new Set<number>();

    const sleep = (ms: number) =>
      new Promise<void>((resolve) => {
        const id = window.setTimeout(() => {
          timeouts.delete(id);
          resolve();
        }, ms);
        timeouts.add(id);
      });

    const nextFrame = () =>
      new Promise<void>((resolve) => {
        window.requestAnimationFrame(() => resolve());
      });

    const measureTransform = (targetRect: DOMRect, cardEl: HTMLElement, largeSize: number) => {
      const cardRect = cardEl.getBoundingClientRect();
      const originLeft = cardRect.left + cardEl.clientLeft;
      const originTop = cardRect.top + cardEl.clientTop;
      const centerX = targetRect.left - originLeft + targetRect.width / 2;
      const centerY = targetRect.top - originTop + targetRect.height / 2;
      const scale = largeSize > 0 ? targetRect.width / largeSize : 1;
      const tx = centerX - largeSize / 2;
      const ty = centerY - largeSize / 2;
      return {
        tx,
        ty,
        scale,
        transform: `translate3d(${tx}px, ${ty}px, 0) scale(${scale})`,
      };
    };

    const runLoop = async () => {
      const count = displayAvatars.length;
      if (cycleIndexRef.current >= count) cycleIndexRef.current = 0;

      while (!cancelled) {
        const idx = cycleIndexRef.current % count;
        const slotPre = slotRefs.current[idx];
        const cardPre = deliveryCardRef.current;
        const centerPre = centerTargetRef.current;

        if (!slotPre || !cardPre || !centerPre) {
          await sleep(100);
          continue;
        }

        // Mount single floating <img> (starts hidden until positioned cleanly in next frame)
        setFlyingIdx(idx);
        await nextFrame();
        if (cancelled) break;

        const floatingEl = floatingImgRef.current;
        const slotEl = slotRefs.current[idx];
        const cardEl = deliveryCardRef.current;
        const centerEl = centerTargetRef.current;
        if (!floatingEl || !slotEl || !cardEl || !centerEl) {
          setFlyingIdx(null);
          await sleep(100);
          continue;
        }

        // Fresh bounding rects for lift-off (never cached)
        const centerRect = centerEl.getBoundingClientRect();
        const slotRect = slotEl.getBoundingClientRect();
        const largeSize = centerRect.width || 120;
        const fromSlot = measureTransform(slotRect, cardEl, largeSize);
        const toCenter = measureTransform(centerRect, cardEl, largeSize);
        const arcShiftX = fromSlot.tx <= toCenter.tx ? -20 : 20;
        const midLift = `translate3d(${(fromSlot.tx + toCenter.tx) / 2 + arcShiftX}px, ${(fromSlot.ty + toCenter.ty) / 2 - 12}px, 0) scale(${(fromSlot.scale + toCenter.scale) / 2})`;

        floatingEl.style.transform = fromSlot.transform;
        floatingEl.style.visibility = 'visible';
        floatingEl.style.opacity = '1';
        setAwayIdx(idx);
        setCaptionIdx(idx);
        setCaptionVisible(false);
        setIsAnimating(true);

        if (typeof floatingEl.animate === 'function') {
          currentAnimation = floatingEl.animate(
            [
              { transform: fromSlot.transform, opacity: 1 },
              { transform: midLift, opacity: 1, offset: 0.5 },
              { transform: toCenter.transform, opacity: 1 },
            ],
            { duration: 650, easing: 'ease-in-out', fill: 'forwards' }
          );

          const fadeInId = window.setTimeout(() => {
            timeouts.delete(fadeInId);
            if (!cancelled) setCaptionVisible(true);
          }, 450);
          timeouts.add(fadeInId);

          try {
            await currentAnimation.finished;
          } catch {
            // Cancelled cleanly
          }
          if (cancelled) break;

          floatingEl.style.transform = toCenter.transform;
          try {
            currentAnimation.cancel();
          } catch {}
          currentAnimation = null;
        } else {
          floatingEl.style.transform = toCenter.transform;
          setCaptionVisible(true);
        }

        setIsAnimating(false);

        // Hold for 3000ms
        await sleep(3000);
        if (cancelled) break;

        // Recompute fresh rects before return flight
        const slotElRet = slotRefs.current[idx];
        const cardElRet = deliveryCardRef.current;
        const centerElRet = centerTargetRef.current;
        if (!slotElRet || !cardElRet || !centerElRet) break;

        const retCenterRect = centerElRet.getBoundingClientRect();
        const retSlotRect = slotElRet.getBoundingClientRect();
        const retLargeSize = retCenterRect.width || 120;
        const fromCenter = measureTransform(retCenterRect, cardElRet, retLargeSize);
        const backToSlot = measureTransform(retSlotRect, cardElRet, retLargeSize);
        const retArcX = backToSlot.tx <= fromCenter.tx ? -20 : 20;
        const midReturn = `translate3d(${(fromCenter.tx + backToSlot.tx) / 2 + retArcX}px, ${(fromCenter.ty + backToSlot.ty) / 2 - 10}px, 0) scale(${(fromCenter.scale + backToSlot.scale) / 2})`;

        setCaptionVisible(false);
        setIsAnimating(true);

        if (typeof floatingEl.animate === 'function') {
          currentAnimation = floatingEl.animate(
            [
              { transform: fromCenter.transform, opacity: 1 },
              { transform: midReturn, opacity: 1, offset: 0.5 },
              { transform: backToSlot.transform, opacity: 1 },
            ],
            { duration: 550, easing: 'ease-in-out', fill: 'forwards' }
          );

          try {
            await currentAnimation.finished;
          } catch {
            // Cancelled cleanly
          }
          if (cancelled) break;

          // Hide floating photo on slot BEFORE cancelling fill: 'forwards', and reveal slot synchronously
          floatingEl.style.transform = backToSlot.transform;
          floatingEl.style.opacity = '0';
          floatingEl.style.visibility = 'hidden';
          const slotImgRet = slotElRet.querySelector<HTMLImageElement>('.dh-about-avatar-slot-img');
          if (slotImgRet) slotImgRet.style.visibility = 'visible';

          try {
            currentAnimation.cancel();
          } catch {}
          currentAnimation = null;
        } else {
          floatingEl.style.opacity = '0';
          floatingEl.style.visibility = 'hidden';
          const slotImgRet = slotElRet.querySelector<HTMLImageElement>('.dh-about-avatar-slot-img');
          if (slotImgRet) slotImgRet.style.visibility = 'visible';
        }

        setIsAnimating(false);
        setAwayIdx(null);
        setFlyingIdx(null);
        setCaptionIdx(null);

        cycleIndexRef.current = (idx + 1) % count;
        await sleep(180);
      }
    };

    runLoop();

    return () => {
      cancelled = true;
      const floatingElCleanup = floatingImgRef.current;
      if (floatingElCleanup) {
        floatingElCleanup.style.opacity = '0';
        floatingElCleanup.style.visibility = 'hidden';
      }
      if (currentAnimation) {
        try {
          currentAnimation.cancel();
        } catch {}
      }
      timeouts.forEach((id) => window.clearTimeout(id));
      timeouts.clear();
      setAwayIdx(null);
      setFlyingIdx(null);
      setCaptionIdx(null);
      setCaptionVisible(false);
      setIsAnimating(false);
    };
  }, [
    expertsStatus,
    avatarUrlsSignature,
    imagesReady,
    isCardVisible,
    isTabVisible,
    prefersReducedMotion,
    resizeTick,
  ]);

  // Reduced-motion loop: simple 3s opacity fade in center while row stays static
  useEffect(() => {
    if (
      !prefersReducedMotion ||
      expertsStatus !== 'success' ||
      displayAvatars.length <= 1 ||
      !isCardVisible ||
      !isTabVisible
    ) {
      return;
    }

    const id = window.setInterval(() => {
      setReducedIdx((prev) => (prev + 1) % displayAvatars.length);
    }, 3000);

    return () => window.clearInterval(id);
  }, [prefersReducedMotion, expertsStatus, displayAvatars.length, isCardVisible, isTabVisible]);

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

  const overflowCount = expertsSummary
    ? Math.max(0, expertsSummary.expertCount - displayAvatars.length)
    : 0;
  const activeFlyItem =
    !prefersReducedMotion && flyingIdx !== null && displayAvatars[flyingIdx]
      ? displayAvatars[flyingIdx]
      : null;
  const reducedItem =
    prefersReducedMotion && displayAvatars.length > 0
      ? displayAvatars[reducedIdx % displayAvatars.length]
      : null;
  const shownMeta = prefersReducedMotion
    ? reducedItem
    : captionIdx !== null && displayAvatars[captionIdx]
      ? displayAvatars[captionIdx]
      : null;
  const isMetaVisible = prefersReducedMotion ? Boolean(reducedItem) : captionVisible;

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

            {/* MIDDLE: Reserved Center Stage (empty until a specialist lands or reduced-motion active) */}
            {expertsStatus === 'loading' && (
              <div className="dh-about-spotlight" aria-hidden="true">
                <div className="dh-about-spotlight-target dh-about-spotlight-skeleton" />
                <div className="dh-about-spotlight-meta">
                  <span className="dh-about-spotlight-skel-name" />
                  <span className="dh-about-spotlight-skel-cat" />
                </div>
              </div>
            )}
            {expertsStatus === 'success' && displayAvatars.length > 0 && (
              <div className="dh-about-spotlight">
                <div ref={centerTargetRef} className="dh-about-spotlight-target">
                  {reducedItem && (
                    <img
                      key={reducedItem.photoUrl}
                      src={reducedItem.photoUrl}
                      alt={reducedItem.fullName}
                      width={128}
                      height={128}
                      decoding="async"
                      className="dh-about-spotlight-reduced-img"
                      onError={() =>
                        setBrokenAvatarUrls((prev) => ({
                          ...prev,
                          [reducedItem.photoUrl]: true,
                        }))
                      }
                    />
                  )}
                </div>
                <div
                  className={`dh-about-spotlight-meta ${
                    isMetaVisible ? 'dh-about-spotlight-meta--visible' : ''
                  }`}
                >
                  <div
                    className="dh-about-spotlight-name"
                    title={shownMeta ? shownMeta.fullName : undefined}
                  >
                    {shownMeta ? shownMeta.fullName : '\u00A0'}
                  </div>
                  <div className="dh-about-spotlight-cat">
                    {shownMeta ? t(TEAM_CATEGORY_I18N_KEY[shownMeta.category]) : '\u00A0'}
                  </div>
                </div>
              </div>
            )}

            {/* Single FLIP floating photo element (active only during flight & hold) */}
            {activeFlyItem && (
              <img
                ref={floatingImgRef}
                src={activeFlyItem.photoUrl}
                alt={activeFlyItem.fullName}
                width={128}
                height={128}
                decoding="async"
                className={`dh-about-floating-photo ${
                  isAnimating ? 'dh-about-floating-photo--animating' : ''
                }`}
              />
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
                    {displayAvatars.map((avatar, idx) => {
                      const isAway = awayIdx === idx;
                      return (
                        <span
                          key={`${avatar.fullName}-${idx}`}
                          ref={(el) => {
                            slotRefs.current[idx] = el;
                          }}
                          className={`dh-about-avatar-item dh-about-avatar-slot ${
                            isAway ? 'dh-about-avatar-slot--away' : ''
                          }`}
                        >
                          <img
                            src={avatar.photoUrl}
                            alt={avatar.fullName}
                            width={58}
                            height={58}
                            loading="lazy"
                            decoding="async"
                            className="dh-about-avatar-slot-img"
                            style={{ visibility: isAway ? 'hidden' : 'visible' }}
                            onError={() =>
                              setBrokenAvatarUrls((prev) => ({
                                ...prev,
                                [avatar.photoUrl]: true,
                              }))
                            }
                          />
                        </span>
                      );
                    })}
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
