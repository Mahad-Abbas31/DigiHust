import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { ArrowRight, ChevronDown } from 'lucide-react';
import { SEOHead } from '../seo/SEOHead';
import { GlassCtaButton } from '../ui/GlassCtaButton';
import { LavaProposalButton } from '../ui/LavaProposalButton';
import { useApp } from '../../context/AppContext';
import { useLanguage } from '../../context/LanguageContext';
import { getResolvedHomeServices } from '../../lib/homeServicesContent';
import {
  getResolvedServicesHeroSlides,
  splitServicesHeroTitleTwoTone,
} from '../../lib/servicesHeroContent';
import './Services.css';

// Import Delivery Model Step Images
import modelStep1 from '../../assets/model_step_1.png';
import modelStep2 from '../../assets/model_step_2.png';
import modelStep3 from '../../assets/model_step_3.png';
import modelStep4 from '../../assets/model_step_4.png';

const AUTOPLAY_MS = 3000;

const CATEGORIES = [
  { id: 'all', label: 'All Capabilities' },
  { id: 'tech', label: 'Engineering & Apps' },
  { id: 'creative', label: 'Design & 3D' },
  { id: 'data', label: 'AI & Automations' },
  { id: 'growth', label: 'Growth & SEO' },
];

export const Services: React.FC = () => {
  const { siteContent } = useApp();
  const { language, t } = useLanguage();
  const slides = useMemo(() => getResolvedServicesHeroSlides(siteContent), [siteContent]);
  const serviceRows = useMemo(
    () => getResolvedHomeServices(siteContent, language),
    [siteContent, language]
  );
  const shouldReduceMotion = useReducedMotion();
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [visibleRowIds, setVisibleRowIds] = useState<Record<string, boolean>>({});
  const rowsContainerRef = useRef<HTMLDivElement>(null);

  // ── 3D COVER-FLOW HERO STATE ──
  const [currentSlideIndex, setCurrentSlideIndex] = useState(0);
  const [slideTimerKey, setSlideTimerKey] = useState(0);
  const [isFocused, setIsFocused] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isTabHidden, setIsTabHidden] = useState(false);
  const [isOffScreen, setIsOffScreen] = useState(false);
  const [viewportWidth, setViewportWidth] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1440
  );

  const heroSectionRef = useRef<HTMLElement>(null);
  const prevSlideIndexRef = useRef(currentSlideIndex);
  const carouselBoxRef = useRef<HTMLDivElement>(null);
  const servicesSectionRef = useRef<HTMLDivElement>(null);
  const dragStartX = useRef<number | null>(null);

  // Measure viewport width so slider scaling, offsets, and container height stay coupled
  useEffect(() => {
    const updateViewportWidth = () => {
      setViewportWidth(window.innerWidth);
    };
    updateViewportWidth();
    window.addEventListener('resize', updateViewportWidth);
    return () => window.removeEventListener('resize', updateViewportWidth);
  }, []);

  // Track tab visibility & keep previous slide index aligned after commit for wrap detection
  useEffect(() => {
    prevSlideIndexRef.current = currentSlideIndex;
  }, [currentSlideIndex]);

  useEffect(() => {
    const handleVis = () => setIsTabHidden(document.hidden);
    document.addEventListener('visibilitychange', handleVis);
    return () => document.removeEventListener('visibilitychange', handleVis);
  }, []);

  // IntersectionObserver to pause autoplay when hero is off-screen
  useEffect(() => {
    if (!heroSectionRef.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsOffScreen(!entry.isIntersecting);
      },
      { threshold: 0.1 }
    );
    observer.observe(heroSectionRef.current);
    return () => observer.disconnect();
  }, []);

  // Reveal each service row once as it enters the viewport
  useEffect(() => {
    if (shouldReduceMotion || typeof IntersectionObserver === 'undefined') {
      const all: Record<string, boolean> = {};
      serviceRows.forEach((svc) => {
        all[svc.id] = true;
      });
      setVisibleRowIds(all);
      return;
    }
    const container = rowsContainerRef.current;
    if (!container) return;
    const rowEls = Array.from(container.querySelectorAll<HTMLElement>('[data-service-row]'));
    if (rowEls.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const id = (entry.target as HTMLElement).dataset.serviceRow;
            if (id) {
              setVisibleRowIds((prev) => (prev[id] ? prev : { ...prev, [id]: true }));
            }
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.15 }
    );
    rowEls.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [shouldReduceMotion, serviceRows]);

  // Pause conditions: reduced motion, active drag, keyboard focus, tab hidden, or off-screen.
  // Hovering over cards NEVER pauses, resets, or touches the timer!
  const isAutoplayPaused =
    shouldReduceMotion ||
    isFocused ||
    isDragging ||
    isTabHidden ||
    isOffScreen;

  const resetAutoplayTimer = useCallback(() => {
    setSlideTimerKey((k) => k + 1);
  }, []);

  const goToSlide = useCallback(
    (index: number) => {
      setCurrentSlideIndex(index);
      resetAutoplayTimer();
    },
    [resetAutoplayTimer]
  );

  const nextSlide = useCallback(() => {
    setCurrentSlideIndex((prev) => (prev + 1) % slides.length);
    resetAutoplayTimer();
  }, [resetAutoplayTimer, slides.length]);

  const prevSlide = useCallback(() => {
    setCurrentSlideIndex(
      (prev) => (prev - 1 + slides.length) % slides.length
    );
    resetAutoplayTimer();
  }, [resetAutoplayTimer, slides.length]);

  // Robust Autoslide loop every 3000ms (steady, immune to hover/re-renders)
  useEffect(() => {
    if (isAutoplayPaused) return;

    const timer = setInterval(() => {
      setCurrentSlideIndex((prev) => (prev + 1) % slides.length);
      setSlideTimerKey((k) => k + 1);
    }, AUTOPLAY_MS);

    return () => clearInterval(timer);
  }, [isAutoplayPaused, slideTimerKey, slides.length]);

  // Keyboard navigation for carousel region
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      prevSlide();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      nextSlide();
    }
  };

  // Pointer / Drag gesture handlers
  const handlePointerDown = (e: React.PointerEvent) => {
    dragStartX.current = e.clientX;
    setIsDragging(true);
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (dragStartX.current !== null) {
      const deltaX = e.clientX - dragStartX.current;
      if (deltaX > 45) {
        prevSlide();
      } else if (deltaX < -45) {
        nextSlide();
      }
      dragStartX.current = null;
    }
    setIsDragging(false);
  };

  const handlePointerCancel = () => {
    dragStartX.current = null;
    setIsDragging(false);
  };

  const handleSelectServiceFromSlide = (_targetId: string) => {
    if (servicesSectionRef.current) {
      servicesSectionRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    }
  };

  const currentSlide = slides[currentSlideIndex];
  const { first: titleFirst, accent: titleAccent } = splitServicesHeroTitleTwoTone(
    currentSlide.title
  );

  // Single scale variable: 1.35x on tablet/desktop (>= 768px), 1x on mobile (< 768px)
  const sliderScale = viewportWidth >= 768 ? 1.35 : 1;
  const baseCardWidth = Math.min(220, Math.max(130, viewportWidth * 0.12));
  const cardWidth = Math.round(baseCardWidth * sliderScale);
  const centerCardScale = 1.12;
  const cardBaseHeight = Math.round(cardWidth * (5 / 4));
  const carouselHeight = Math.ceil(cardBaseHeight * centerCardScale) + 8;
  // Cap visible distance so >= 1 hidden buffer slot remains on each side (no wrap-around jump across center)
  const maxVisibleDistance = Math.min(
    viewportWidth >= 768 ? 2 : 1,
    Math.max(1, Math.floor((slides.length - 2) / 2))
  );
  const prevSlideIndex = prevSlideIndexRef.current;

  // Horizontal spacing: x = d * cardWidth * 0.85 for |d| = 1, then smaller steps further out
  const getXOffset = (d: number, w: number) => {
    if (d === 0) return 0;
    const sign = d > 0 ? 1 : -1;
    const absD = Math.abs(d);
    if (absD === 1) return sign * w * 0.85;
    if (absD === 2) return sign * (w * 0.85 + w * 0.70);
    return sign * (w * 0.85 + w * 0.70 + w * 0.55);
  };

  return (
    <div className="min-h-screen bg-[var(--bg-page)] text-[var(--text-body)]">
      <SEOHead
        title="Digital Services & Capabilities | DigiHust"
        description="Explore DigiHust's full range of services: Web Development, UI/UX Design, AI & Automations, Digital Marketing, Cybersecurity, and Data Intelligence."
      />

      {/* ── 1. FULL-PAGE HERO (NO ROUNDED CONTAINER, FULL-BLEED EDGE-TO-EDGE) ── */}
      <section
        ref={heroSectionRef}
        data-hero="true"
        className="w-full min-h-[100svh] h-auto relative overflow-x-clip flex flex-col justify-between items-center pt-[calc(var(--dh-nav-bottom,64px)+0.85rem)] pb-4 sm:pb-5 select-none"
      >
        {/* ── AMBIENT SKY / CLOUDY BACKGROUND (Edge to Edge, Light & Dark Matching Atmosphere) ── */}
        <div
          className="absolute inset-0 pointer-events-none overflow-hidden z-0"
          aria-hidden="true"
        >
          {/* Vertical Sky Gradient Base: Light mode sky gradient; Dark mode pure black surface transition */}
          <div className="absolute inset-0 bg-gradient-to-b from-[color-mix(in_srgb,var(--brand-teal)_14%,var(--bg-page))] via-[color-mix(in_srgb,var(--brand-teal)_5%,var(--bg-page))] to-[var(--bg-page)] dark:from-[#0a0a0a] dark:via-[#050505] dark:to-[#000000]" />

          {/* Cloud Ellipse 1 (White 75%, Upper-Left) */}
          <div
            className="absolute -top-12 -left-20 w-[520px] h-[260px] rounded-[100%] bg-[radial-gradient(ellipse_at_center,rgba(255,255,255,0.75)_0%,rgba(255,255,255,0.45)_45%,transparent_75%)] dark:bg-[radial-gradient(ellipse_at_center,rgba(31,122,140,0.16)_0%,rgba(31,122,140,0.06)_45%,transparent_75%)]"
            style={{
              animation: shouldReduceMotion
                ? 'none'
                : 'cloudDriftA 48s ease-in-out infinite alternate',
            }}
          />

          {/* Cloud Ellipse 2 (White 70%, Upper-Right) */}
          <div
            className="absolute top-[10%] -right-24 w-[560px] h-[280px] rounded-[100%] bg-[radial-gradient(ellipse_at_center,rgba(255,255,255,0.70)_0%,rgba(255,255,255,0.40)_50%,transparent_75%)] dark:bg-[radial-gradient(ellipse_at_center,rgba(31,122,140,0.14)_0%,rgba(31,122,140,0.05)_50%,transparent_75%)]"
            style={{
              animation: shouldReduceMotion
                ? 'none'
                : 'cloudDriftB 56s ease-in-out 3s infinite alternate-reverse',
            }}
          />

          {/* Cloud Ellipse 3 (Accent Tinted 14%, Center-Left) */}
          <div
            className="absolute top-[28%] left-[6%] w-[460px] h-[220px] rounded-[100%] bg-[radial-gradient(ellipse_at_center,color-mix(in_srgb,var(--brand-teal)_14%,transparent)_0%,color-mix(in_srgb,var(--brand-teal)_6%,transparent)_50%,transparent_75%)] dark:bg-[radial-gradient(ellipse_at_center,rgba(31,122,140,0.12)_0%,rgba(31,122,140,0.04)_50%,transparent_75%)]"
            style={{
              animation: shouldReduceMotion
                ? 'none'
                : 'cloudDriftC 44s ease-in-out 1s infinite alternate',
            }}
          />

          {/* Cloud Ellipse 4 (White 80%, Center-Right) */}
          <div
            className="absolute top-[38%] right-[8%] w-[500px] h-[250px] rounded-[100%] bg-[radial-gradient(ellipse_at_center,rgba(255,255,255,0.80)_0%,rgba(255,255,255,0.45)_45%,transparent_75%)] dark:bg-[radial-gradient(ellipse_at_center,rgba(31,122,140,0.12)_0%,rgba(31,122,140,0.04)_45%,transparent_75%)]"
            style={{
              animation: shouldReduceMotion
                ? 'none'
                : 'cloudDriftA 52s ease-in-out 6s infinite alternate-reverse',
            }}
          />

          {/* Cloud Ellipse 5 (White 65%, Lower-Left) */}
          <div
            className="absolute bottom-[16%] left-[14%] w-[480px] h-[240px] rounded-[100%] bg-[radial-gradient(ellipse_at_center,rgba(255,255,255,0.65)_0%,rgba(255,255,255,0.35)_50%,transparent_75%)] dark:bg-[radial-gradient(ellipse_at_center,rgba(31,122,140,0.10)_0%,rgba(31,122,140,0.03)_50%,transparent_75%)]"
            style={{
              animation: shouldReduceMotion
                ? 'none'
                : 'cloudDriftB 46s ease-in-out 2s infinite alternate',
            }}
          />

          {/* Cloud Ellipse 6 (Accent Tinted 12%, Lower-Right) */}
          <div
            className="absolute bottom-[10%] right-[16%] w-[420px] h-[210px] rounded-[100%] bg-[radial-gradient(ellipse_at_center,color-mix(in_srgb,var(--brand-teal)_12%,transparent)_0%,color-mix(in_srgb,var(--brand-teal)_5%,transparent)_45%,transparent_75%)] dark:bg-[radial-gradient(ellipse_at_center,rgba(31,122,140,0.10)_0%,rgba(31,122,140,0.03)_45%,transparent_75%)]"
            style={{
              animation: shouldReduceMotion
                ? 'none'
                : 'cloudDriftC 50s ease-in-out 4s infinite alternate-reverse',
            }}
          />

          {/* Cloud Ellipse 7 (White 85%, Mid-Center Layer) */}
          <div
            className="absolute top-[20%] left-[26%] w-[580px] h-[270px] rounded-[100%] bg-[radial-gradient(ellipse_at_center,rgba(255,255,255,0.85)_0%,rgba(255,255,255,0.40)_50%,transparent_75%)] dark:bg-[radial-gradient(ellipse_at_center,rgba(31,122,140,0.14)_0%,rgba(31,122,140,0.04)_50%,transparent_75%)]"
            style={{
              animation: shouldReduceMotion
                ? 'none'
                : 'cloudDriftA 60s ease-in-out 8s infinite alternate',
            }}
          />

          {/* Soft Accent Glow Behind Active Card (Both Themes) */}
          <div className="absolute bottom-14 left-1/2 -translate-x-1/2 w-[460px] h-48 bg-[color-mix(in_srgb,var(--brand-teal)_15%,transparent)] blur-3xl rounded-full" />

          {/* Bottom Gradient Fade Into Page Background (Eliminating hard lines) */}
          <div className="absolute bottom-0 left-0 right-0 h-32 bg-gradient-to-t from-[var(--bg-page)] dark:from-[var(--bg-page)] via-[var(--bg-page)]/70 dark:via-[var(--bg-page)]/70 to-transparent pointer-events-none" />
        </div>

        {/* ── HERO CONTENT WRAPPER (Single flex column with normal-flow gaps) ── */}
        <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex-1 flex flex-col items-center justify-center z-10 min-h-0">
          {/* ── TOP BLOCK (Title, Subtitle, Buttons - Tag Removed) ── */}
          <div className="w-full max-w-4xl mx-auto flex flex-col items-center text-center flex-none">
            {/* Cross-fade title & subtitle with zero layout shift */}
            <div className="w-full min-h-[104px] sm:min-h-[116px] md:min-h-[126px] flex flex-col items-center justify-center">
              <AnimatePresence mode="wait">
                <motion.div
                  key={currentSlideIndex}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12 }}
                  transition={
                    shouldReduceMotion
                      ? { duration: 0 }
                      : { duration: 0.35, ease: 'easeOut' }
                  }
                  className="flex flex-col items-center text-center px-2"
                >
                  {/* Two-Tone Title (First element, tag removed) */}
                  <h2 className="font-display font-black text-[clamp(1.45rem,3.4vw,3.125rem)] text-[var(--text-heading)] tracking-tight leading-[1.12] max-w-3xl line-clamp-2">
                    <span>{titleFirst} </span>
                    <span className="text-[var(--brand-teal)] dark:text-cyan-400">
                      {titleAccent}
                    </span>
                  </h2>

                  {/* Subtitle */}
                  <p className="mt-[clamp(0.5rem,1.2vh,1rem)] text-[clamp(0.85rem,1.15vw,1.0625rem)] text-[var(--text-body)] max-w-[40rem] mx-auto line-clamp-2 leading-relaxed font-normal">
                    {currentSlide.tagline}
                  </p>
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Action Buttons Row */}
            <div className="dh-services-hero-actions flex flex-wrap items-center justify-center mt-[clamp(0.9rem,2vh,1.5rem)]">
              <button
                type="button"
                onClick={() =>
                  handleSelectServiceFromSlide(currentSlide.serviceTargetId)
                }
                className="dh-hero-explore-btn dh-hero-explore-btn--down dh-services-hero-btn"
              >
                <span className="dh-hero-explore-content">
                  <span>Explore Deliverables</span>
                  <ChevronDown className="dh-hero-explore-icon" size={18} strokeWidth={2} />
                </span>
              </button>

              <GlassCtaButton
                to="/contact"
                label="Start Project"
                className="dh-services-hero-btn"
              />
            </div>
          </div>

          {/* ── CAROUSEL AREA (Height derived strictly from scaled card size so cards never overlap buttons or dots) ── */}
          <div
            ref={carouselBoxRef}
            tabIndex={0}
            role="region"
            aria-roledescription="carousel"
            aria-label="Services 3D showcase carousel"
            onKeyDown={handleKeyDown}
            onPointerDown={handlePointerDown}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerCancel}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            className="relative w-full flex-none mt-9 flex items-center justify-center overflow-visible focus:outline-none select-none z-10"
            style={{
              height: `${carouselHeight}px`,
              perspective: '1400px',
              transformStyle: 'preserve-3d',
            }}
          >
            {slides.map((slide, idx) => {
              const N = slides.length;
              let d = ((idx - currentSlideIndex) % N + N) % N;
              if (d > N / 2) d -= N;

              let prevD = ((idx - prevSlideIndex) % N + N) % N;
              if (prevD > N / 2) prevD -= N;

              const isHidden = Math.abs(d) > maxVisibleDistance;
              const isWrapTeleport =
                isHidden &&
                prevSlideIndex !== currentSlideIndex &&
                Math.abs(d - prevD) > maxVisibleDistance;
              const x = getXOffset(d, cardWidth);
              const y = d * d * 6;
              const z = -Math.abs(d) * 110;
              // About 20deg rotateY per step
              const rotateY = Math.max(-55, Math.min(55, -d * 20));
              // Center card is 12% larger than the sides (1.12 vs 1.0)
              const scale = d === 0 ? centerCardScale : Math.max(0.72, 1.0 - 0.1 * Math.abs(d));
              const opacity = isHidden ? 0 : 1 - 0.2 * Math.abs(d);
              const zIndex = 10 - Math.abs(d);

              return (
                <div
                  key={slide.id}
                  className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none"
                  style={{
                    zIndex,
                    transformStyle: 'preserve-3d',
                  }}
                >
                  <motion.button
                    type="button"
                    onClick={() => goToSlide(idx)}
                    aria-label={`Slide ${idx + 1} of ${slides.length}: ${slide.title}`}
                    aria-current={idx === currentSlideIndex ? 'true' : undefined}
                    tabIndex={isHidden ? -1 : 0}
                    aria-hidden={isHidden ? 'true' : undefined}
                    initial={false}
                    animate={{
                      x,
                      y,
                      z,
                      rotateY,
                      scale,
                      opacity,
                    }}
                    transition={
                      shouldReduceMotion || isWrapTeleport
                        ? { duration: 0 }
                        : { type: 'spring', stiffness: 160, damping: 22 }
                    }
                    style={{
                      width: `${cardWidth}px`,
                      transformStyle: 'preserve-3d',
                      willChange: 'transform',
                    }}
                    className={`pointer-events-auto aspect-[4/5] rounded-[18px] overflow-hidden cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-teal)] transition-shadow duration-300 relative select-none ${
                      d === 0
                        ? 'ring-2 ring-[var(--brand-teal)]/70 shadow-2xl shadow-black/40 border border-[var(--brand-teal)]/50 dark:shadow-[0_20px_50px_rgba(0,0,0,0.7)]'
                        : 'border border-[var(--border-subtle)] shadow-md hover:border-[var(--brand-teal)]/40'
                    }`}
                  >
                    <img
                      src={slide.image}
                      alt={slide.title}
                      loading={idx === currentSlideIndex ? 'eager' : 'lazy'}
                      decoding="async"
                      className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent pointer-events-none" />

                    {/* Slide title shows only on center card and 2 nearest side cards (|d| <= 1). Tag removed. */}
                    {Math.abs(d) <= 1 && (
                      <div className="absolute inset-0 p-3 flex flex-col justify-end pointer-events-none">
                        <h3 className="font-display font-bold text-xs sm:text-sm text-white leading-snug line-clamp-2 drop-shadow text-left">
                          {slide.title}
                        </h3>
                      </div>
                    )}
                  </motion.button>
                </div>
              );
            })}
          </div>

          {/* ── PAGINATION DOTS (Centered row strictly below the carousel box) ── */}
          <div className="flex items-center justify-center space-x-2.5 mt-6 mb-1 z-20">
            {slides.map((item, idx) => {
              const isActive = idx === currentSlideIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => goToSlide(idx)}
                  aria-label={`Go to slide ${idx + 1}: ${item.title}`}
                  className={`relative h-2 rounded-full overflow-hidden transition-all duration-300 cursor-pointer ${
                    isActive
                      ? 'w-10 sm:w-12 bg-slate-300 dark:bg-white/20'
                      : 'w-2 bg-slate-300 dark:bg-white/25 hover:bg-slate-400 dark:hover:bg-white/40'
                  }`}
                >
                  {/* Thin progress indicator filling over 3000ms */}
                  {isActive && (
                    <div
                      key={slideTimerKey}
                      className="absolute inset-0 bg-[var(--brand-teal)] origin-left rounded-full"
                      style={{
                        animation: isAutoplayPaused
                          ? 'none'
                          : 'dotProgress 3000ms linear forwards',
                        transform: isAutoplayPaused ? 'scaleX(1)' : undefined,
                      }}
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── CHANGE 2: CENTERED HEADER AFTER THE HERO ── */}
      <section
        ref={servicesSectionRef}
        className="bg-[var(--bg-page)] pt-12 sm:pt-16 pb-0 px-4 sm:px-6 lg:px-8"
      >
        <div className="max-w-7xl mx-auto text-center">
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="text-center"
          >
            <h1 className="font-display font-extrabold text-3xl sm:text-4xl lg:text-5xl text-[var(--text-heading)] mb-4 text-center">
              Services Built for Execution.
            </h1>
            <p className="text-base sm:text-lg text-[var(--text-body)] max-w-2xl leading-relaxed mb-0 text-center mx-auto">
              Specialized domain squads delivered as one cohesive digital engine. Select any capability domain or expand specs to inspect dedicated rosters.
            </p>

            {/* Capability Filter Tabs (Hidden per reference design; retained for CMS/future use) */}
            <div
              className="hidden flex-wrap items-center justify-center gap-2 pt-2 pb-1"
              aria-hidden="true"
            >
              {CATEGORIES.map((cat) => {
                const isSelected = selectedCategory === cat.id;

                return (
                  <button
                    key={cat.id}
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`px-4 py-2 rounded-xl font-sans font-semibold text-sm tracking-normal transition-all duration-200 cursor-pointer flex items-center gap-2 ${
                      isSelected
                        ? 'bg-[var(--brand-teal)] text-white shadow-md border border-cyan-400/50'
                        : 'bg-[var(--bg-surface)] text-[var(--text-body)] hover:text-[var(--text-heading)] border border-[var(--border-subtle)] hover:border-[var(--brand-teal)]/50'
                    }`}
                  >
                    <span>{cat.label}</span>
                  </button>
                );
              })}
            </div>
          </motion.div>
        </div>
      </section>

      {/* ── CAPABILITY ROWS (ALTERNATING FULL-WIDTH CARDS) ── */}
      <section className="dh-services-grid-section w-full bg-[var(--bg-page)] pt-10 md:pt-12 lg:pt-16 pb-14 md:pb-20 px-4 sm:px-6 lg:px-8">
        <div ref={rowsContainerRef} className="dh-services-rows">
          {serviceRows.map((svc, idx) => {
            const isReverse = idx % 2 === 1;
            const isRevealed = Boolean(shouldReduceMotion || visibleRowIds[svc.id]);
            const moreInfoLabel = t('services_more_info') || 'More info';
            return (
              <article
                key={svc.id}
                data-service-row={svc.id}
                className={`dh-services-row ${isReverse ? 'dh-services-row--reverse' : ''} ${
                  isRevealed ? 'dh-services-row--visible' : 'dh-services-row--hidden'
                }`}
              >
                <Link
                  id={svc.id}
                  to={svc.route}
                  className="dh-services-row__link"
                  aria-label={`${svc.altTitle} - ${moreInfoLabel}`}
                >
                  <div className="dh-services-row__media">
                    <img
                      src={svc.imageLight}
                      alt={svc.altTitle}
                      width={252}
                      height={252}
                      loading={idx === 0 ? 'eager' : 'lazy'}
                      decoding="async"
                      className="dh-services-row__img dh-services-row__img--light"
                    />
                    <img
                      src={svc.imageDark}
                      alt={svc.altTitle}
                      width={252}
                      height={252}
                      loading={idx === 0 ? 'eager' : 'lazy'}
                      decoding="async"
                      className="dh-services-row__img dh-services-row__img--dark"
                    />
                  </div>

                  <div className="dh-services-row__card">
                    <span className="dh-services-row__bg-num" aria-hidden="true">
                      {svc.number}
                    </span>
                    <div className="dh-services-row__content">
                      <h2 className="dh-services-row__title">{svc.altTitle}</h2>
                      <p className="dh-services-row__desc">{svc.description}</p>
                      <span className="dh-services-row__cta">
                        <span>{moreInfoLabel}</span>
                        <ArrowRight
                          className="dh-services-row__cta-icon shrink-0"
                          size={16}
                          strokeWidth={2}
                          aria-hidden="true"
                        />
                      </span>
                    </div>
                  </div>
                </Link>
              </article>
            );
          })}
        </div>
      </section>

      {/* ── SECTION: SQUAD ORCHESTRATION ARCHITECTURE ── */}
      <section className="bg-[var(--bg-page)] border-t border-[var(--border-subtle)] pt-14 sm:pt-20 pb-16 sm:pb-24 px-4 sm:px-6 lg:px-8 relative overflow-hidden">
        {/* Soft Ambient Corner Glows */}
        <div
          className="absolute top-0 left-0 w-[450px] h-[450px] bg-gradient-to-br from-[#1F7A8C]/10 via-[#1F7A8C]/5 to-transparent rounded-full blur-3xl pointer-events-none -translate-x-1/3 -translate-y-1/3"
          aria-hidden="true"
        />
        <div
          className="absolute bottom-0 right-0 w-[450px] h-[450px] bg-gradient-to-tl from-[#1F7A8C]/10 via-[#1F7A8C]/5 to-transparent rounded-full blur-3xl pointer-events-none translate-x-1/3 translate-y-1/3"
          aria-hidden="true"
        />
        <div className="max-w-7xl mx-auto relative z-10">
          {/* Header */}
          <div className="text-center max-w-3xl mx-auto mb-12 sm:mb-16">
            <h2 className="font-display font-extrabold text-3xl sm:text-4xl lg:text-5xl leading-tight text-[var(--text-heading)] mb-4">
              How One Managed Contract Powers<br className="hidden sm:inline" />{' '}
              <span className="text-[var(--brand-teal)]">
                Multiple Specialized Squads
              </span>
            </h2>
            <p className="font-sans text-sm sm:text-base text-[var(--text-body)] max-w-2xl mx-auto leading-relaxed">
              No freelancer chaos. No disconnected contractors. DigiHust delivers cross-functional squads under one accountable technical director.
            </p>
          </div>

          {/* 2x2 Grid of Illustrated Spec Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-7 max-w-6xl mx-auto">
            {[
              {
                title: 'Technical Scoping & Squad Assembly',
                desc: 'We align on goals, define the scope, and build the right squad for your project.',
                img: modelStep1,
              },
              {
                title: 'Parallel Sprint Execution',
                desc: 'Multiple squads work in sync, delivering faster and more efficiently.',
                img: modelStep2,
              },
              {
                title: 'Security Hardening & QA Audit',
                desc: 'We run continuous security scans and automated tests to ensure quality and stability.',
                img: modelStep3,
              },
              {
                title: 'Clean Handover & SLA Assurance',
                desc: 'We deliver complete code, documentation, and support  backed by our 30-day warranty.',
                img: modelStep4,
              },
            ].map((step) => (
              <div
                key={step.title}
                className="rounded-[28px] sm:rounded-[32px] bg-white dark:bg-[var(--bg-surface)] dark:hover:bg-[var(--bg-subtle)] border border-slate-150/80 dark:border-[var(--border-subtle)] shadow-[0_4px_24px_rgba(2,43,58,0.04)] dark:shadow-[0_12px_32px_rgba(0,0,0,0.45)] hover:shadow-xl hover:border-[var(--brand-teal)]/40 transition-[transform,box-shadow,border-color,background-color] duration-300 p-6 sm:p-7 lg:p-8 flex flex-col sm:flex-row items-center justify-between gap-5 sm:gap-6 overflow-hidden group select-none"
              >
                {/* Left Column: Specs & Copy */}
                <div className="w-full sm:w-[50%] flex flex-col justify-center shrink-0">
                  {/* Title */}
                  <h3 className="font-display font-bold text-lg sm:text-[19px] lg:text-xl text-[var(--text-heading)] leading-snug mb-2 group-hover:text-[var(--brand-teal)] dark:group-hover:text-[var(--brand-teal-text)] transition-colors">
                    {step.title}
                  </h3>

                  {/* Description */}
                  <p className="font-sans text-xs sm:text-[13px] lg:text-sm text-[var(--text-body)] dark:text-[var(--text-muted)] leading-relaxed">
                    {step.desc}
                  </p>
                </div>

                {/* Right Column: Organic Illustrated Graphic */}
                <div className="w-full sm:w-[50%] flex items-center justify-center shrink-0">
                  <img
                    src={step.img}
                    alt={step.title}
                    width={220}
                    height={220}
                    loading="lazy"
                    decoding="async"
                    className="w-full max-w-[220px] sm:max-w-none h-auto object-contain transition-transform duration-300 group-hover:scale-105 pointer-events-none"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CHANGE 3: BOTTOM CTA BANNER WITH LAVA-STYLE "START A COMBINED SCOPE" BUTTON ── */}
      <section className="bg-[var(--bg-page)] py-20 px-6 lg:px-8 border-t border-[var(--border-subtle)] text-center">
        <div className="max-w-2xl mx-auto text-center">
          <h2 className="font-display font-extrabold text-3xl sm:text-4xl text-[var(--text-heading)] mb-4">
            Need a Multi-Disciplinary Squad?
          </h2>
          <p className="text-[var(--text-body)] mb-8 leading-relaxed max-w-xl mx-auto">
            Most projects require a combination of engineering, branding, and automation. We combine these disciplines seamlessly into one scope.
          </p>
          <div className="inline-block">
            <LavaProposalButton to="/contact" label="Start a Combined Scope" />
          </div>
        </div>
      </section>

      {/* ── INLINE CSS FOR KEYFRAME DRIFTS & PROGRESS BAR ── */}
      <style>{`
        @keyframes cloudDriftA {
          0% { transform: translate3d(0, 0, 0); }
          50% { transform: translate3d(45px, 0, 0); }
          100% { transform: translate3d(-35px, 0, 0); }
        }
        @keyframes cloudDriftB {
          0% { transform: translate3d(0, 0, 0); }
          50% { transform: translate3d(-50px, 0, 0); }
          100% { transform: translate3d(40px, 0, 0); }
        }
        @keyframes cloudDriftC {
          0% { transform: translate3d(0, 0, 0); }
          50% { transform: translate3d(35px, 0, 0); }
          100% { transform: translate3d(-40px, 0, 0); }
        }
        @keyframes dotProgress {
          0% { transform: scaleX(0); }
          100% { transform: scaleX(1); }
        }
      `}</style>
    </div>
  );
};
