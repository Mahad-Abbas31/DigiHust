import React, { useRef, useState, useEffect, useMemo } from 'react';
import { useReducedMotion } from 'framer-motion';
import {
  PenTool,
  Code2,
  Workflow,
  TrendingUp,
  Search,
  ShieldCheck,
  BarChart3,
  Fingerprint,
} from 'lucide-react';
import { HERO_FRAMES, HeroFrame } from '../../data/heroFrames';
import { useLanguage } from '../../context/LanguageContext';
import { useApp } from '../../context/AppContext';
import { useTheme, type ThemeMode } from '../../context/ThemeContext';
import { getResolvedHeroCardRailLabel } from '../../lib/heroContent';

const ICON_MAP: Record<string, React.ElementType> = {
  '01': PenTool,
  '02': Code2,
  '03': Workflow,
  '04': TrendingUp,
  '05': Search,
  '06': ShieldCheck,
  '07': BarChart3,
  '08': Fingerprint,
};

// Named constant: 28 px per second base constant pace
export const BASE_HERO_SPEED = 28;

interface HeroMediaColumnsProps {
  className?: string;
  heroRef?: React.RefObject<HTMLElement | null>;
}

interface FrameCardProps {
  frame: HeroFrame;
  activeTheme: ThemeMode;
  isClone?: boolean;
  isEager?: boolean;
  isPriority?: boolean;
}

const FrameCard: React.FC<FrameCardProps> = ({
  frame,
  activeTheme,
  isClone = false,
  isEager = false,
  isPriority = false,
}) => {
  const { language, t } = useLanguage();
  const { siteContent } = useApp();
  const IconComponent = ICON_MAP[frame.serviceNumber] || PenTool;
  const hasSource = Boolean(
    frame.light &&
      frame.light.trim() !== '' &&
      frame.dark &&
      frame.dark.trim() !== ''
  );

  const localizedLabel = frame.labelKey ? t(frame.labelKey) : frame.label;
  const displayLabel = localizedLabel || frame.label;
  const railLabel = getResolvedHeroCardRailLabel(frame, {
    siteContent,
    language,
  });

  // Render upright stacked letters (Joker playing-card style)
  const renderStackedLetters = () => {
    const chars = Array.from((railLabel || '').toUpperCase());
    const len = chars.length;
    const sizeModifier =
      len >= 12
        ? 'dh-card-stacked-label--sm'
        : len >= 8
        ? 'dh-card-stacked-label--md'
        : 'dh-card-stacked-label--lg';

    return (
      <div className={`dh-card-stacked-label ${sizeModifier}`} aria-hidden="true">
        {chars.map((char, i) => {
          if (char === ' ') {
            return (
              <span
                key={i}
                className="dh-card-stacked-space"
                aria-hidden="true"
              />
            );
          }
          return (
            <span
              key={i}
              className="dh-card-stacked-char"
              aria-hidden="true"
            >
              {char}
            </span>
          );
        })}
      </div>
    );
  };

  // Render rail content: corner icon + small gap + upright stacked letters (shared center axis)
  const renderRailContent = () => (
    <div className="dh-card-rail-content" aria-hidden="true">
      <IconComponent className="dh-card-corner-icon" strokeWidth={2.5} />
      <span className="dh-card-rail-gap" aria-hidden="true" />
      {renderStackedLetters()}
    </div>
  );

  return (
    <div
      className="hero-media-frame dh-card"
      tabIndex={isClone ? -1 : 0}
      aria-hidden={isClone}
      aria-label={isClone ? undefined : displayLabel}
    >
      {/* a) Left Rail: Icon at top + small gap + upright stacked letters on one straight line */}
      <div className="dh-card-rail-left" aria-hidden="true">
        {renderRailContent()}
      </div>

      {/* b) Window (area win): aspect-ratio 4/5, recessed */}
      <div className="dh-card-window">
        {/* Active-theme portrait media (single <img> avoids fetching the inactive theme) */}
        {hasSource ? (
          <img
            src={activeTheme === 'dark' ? frame.dark : frame.light}
            alt={isClone ? '' : frame.alt}
            width={1086}
            height={1448}
            decoding="async"
            loading={isEager ? 'eager' : 'lazy'}
            fetchPriority={isPriority ? 'high' : undefined}
            className="dh-hero-media__img w-full h-full object-cover pointer-events-none"
          />
        ) : (
          /* Architectural Placeholder */
          <div className="dh-card-placeholder">
            <div className="dh-card-placeholder-icon">
              <IconComponent strokeWidth={1.25} className="w-full h-full object-contain" />
            </div>
            <div className="dh-card-placeholder-spec">
              {'4:5 · 1200x1500'}
            </div>
          </div>
        )}
      </div>

      {/* c) Right Rail: Same stack rotated 180deg as a whole */}
      <div className="dh-card-rail-right" aria-hidden="true">
        {renderRailContent()}
      </div>
    </div>
  );
};

export const HeroMediaColumns: React.FC<HeroMediaColumnsProps> = ({
  className = '',
  heroRef,
}) => {
  const shouldReduceMotion = Boolean(useReducedMotion());
  const { theme } = useTheme();
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 1024px)').matches : true
  );
  const [isInView, setIsInView] = useState(true);
  const [isDocHidden, setIsDocHidden] = useState(() =>
    typeof document !== 'undefined' ? document.hidden : false
  );

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(min-width: 1024px)');
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    setIsDesktop(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onVis = () => setIsDocHidden(document.hidden);
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  // Column frames
  const upFrames = useMemo(
    () => HERO_FRAMES.filter((f) => f.column === 'up'),
    []
  );
  const downFrames = useMemo(
    () => HERO_FRAMES.filter((f) => f.column === 'down'),
    []
  );

  // Heights of one 4-frame set per column (measured via ResizeObserver; drives compositor CSS animation)
  const upSetRef = useRef<HTMLDivElement>(null);
  const downSetRef = useRef<HTMLDivElement>(null);
  const [upSetHeight, setUpSetHeight] = useState(0);
  const [downSetHeight, setDownSetHeight] = useState(0);
  const [downStartOffset, setDownStartOffset] = useState(0);

  // Measure single-set height H with ResizeObserver
  useEffect(() => {
    if (typeof ResizeObserver === 'undefined') return;

    const measureHeights = () => {
      if (upSetRef.current) {
        const cards = upSetRef.current.querySelectorAll('.hero-media-frame');
        if (cards.length > 0) {
          const first = cards[0].getBoundingClientRect();
          const last = cards[cards.length - 1].getBoundingClientRect();
          const gap = cards.length > 1
            ? cards[1].getBoundingClientRect().top - first.bottom
            : 16;
          const h = (last.bottom - first.top) + gap;
          if (h > 0) setUpSetHeight(h);
        }
      }
      if (downSetRef.current) {
        const cards = downSetRef.current.querySelectorAll('.hero-media-frame');
        if (cards.length > 0) {
          const first = cards[0].getBoundingClientRect();
          const last = cards[cards.length - 1].getBoundingClientRect();
          const gap = cards.length > 1
            ? cards[1].getBoundingClientRect().top - first.bottom
            : 16;
          const h = (last.bottom - first.top) + gap;
          if (h > 0) {
            setDownSetHeight(h);
            setDownStartOffset(first.height / 2);
          }
        }
      }
    };

    const observer = new ResizeObserver(measureHeights);
    if (upSetRef.current) observer.observe(upSetRef.current);
    if (downSetRef.current) observer.observe(downSetRef.current);
    measureHeights();

    window.addEventListener('resize', measureHeights);
    window.addEventListener('load', measureHeights);

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measureHeights);
      window.removeEventListener('load', measureHeights);
    };
  }, [isDesktop]);

  // IntersectionObserver to pause animation when hero is off-screen
  useEffect(() => {
    const target = heroRef?.current;
    if (!target || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsInView(entry.isIntersecting);
      },
      { threshold: 0.05 }
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [heroRef]);

  const isPaused = shouldReduceMotion || !isInView || isDocHidden;
  const upTrackStyle = useMemo<React.CSSProperties>(() => {
    if (shouldReduceMotion || upSetHeight <= 0) return {};
    return {
      '--dh-col-dist': `${upSetHeight}px`,
      animationName: 'dhHeroColUp',
      animationDuration: `${(upSetHeight / BASE_HERO_SPEED).toFixed(3)}s`,
      animationTimingFunction: 'linear',
      animationIterationCount: 'infinite',
      animationPlayState: isPaused ? 'paused' : 'running',
    } as React.CSSProperties;
  }, [shouldReduceMotion, upSetHeight, isPaused]);

  const downTrackStyle = useMemo<React.CSSProperties>(() => {
    if (downSetHeight <= 0) return {};
    if (shouldReduceMotion) {
      return { transform: `translate3d(0, ${(-downSetHeight / 8).toFixed(1)}px, 0)` };
    }
    return {
      '--dh-col-dist': `${downSetHeight}px`,
      animationName: 'dhHeroColDown',
      animationDuration: `${(downSetHeight / BASE_HERO_SPEED).toFixed(3)}s`,
      animationDelay: `${(-(downStartOffset / BASE_HERO_SPEED)).toFixed(3)}s`,
      animationTimingFunction: 'linear',
      animationIterationCount: 'infinite',
      animationPlayState: isPaused ? 'paused' : 'running',
    } as React.CSSProperties;
  }, [shouldReduceMotion, downSetHeight, downStartOffset, isPaused]);

  return (
    <div
      className={`hero-media-columns-container select-none ${className}`}
      aria-hidden="true"
    >
      <style>{`
        .hero-media-columns-container {
          --hero-column-gap: clamp(12px, 1.2vw, 20px);
          --dh-placeholder-gradient: linear-gradient(160deg, rgba(31, 122, 140, 0.10), rgba(31, 122, 140, 0.03));
        }
        .dark .hero-media-columns-container,
        [data-theme="dark"] .hero-media-columns-container,
        html.dark .hero-media-columns-container,
        html[data-theme="dark"] .hero-media-columns-container {
          --dh-placeholder-gradient: linear-gradient(160deg, rgba(46, 196, 214, 0.10), rgba(46, 196, 214, 0.03));
        }

        /* ── Platinum Playing Card Styling ── */
        .dh-card {
          container-type: inline-size;
          width: 100%;
          aspect-ratio: 63 / 88;
          position: relative;
          margin-bottom: var(--hero-column-gap);
          border-radius: 12px;
          overflow: hidden;
          background-image:
            repeating-linear-gradient(90deg, rgba(255, 255, 255, 0.12) 0 1px, rgba(0, 0, 0, 0.025) 1px 2px),
            radial-gradient(ellipse at 50% 0%, rgba(255, 255, 255, 0.40) 0%, transparent 65%),
            linear-gradient(135deg, #f6f8fa 0%, #d3d8de 25%, #fafbfc 50%, #b7bfc8 75%, #eef0f3 100%);
          box-shadow:
            inset 0 1px 0 rgba(255, 255, 255, 0.95),
            inset 0 -1px 0 rgba(0, 0, 0, 0.18),
            inset 1px 0 0 rgba(255, 255, 255, 0.50),
            inset -1px 0 0 rgba(0, 0, 0, 0.10),
            var(--dh-silver-shadow);
          --card-inset: clamp(20px, 11.962cqw, 32px);
          --dh-engrave-steel: #5d6773;
          user-select: none;
          box-sizing: border-box;
        }

        .dark .dh-card,
        [data-theme="dark"] .dh-card,
        html.dark .dh-card,
        html[data-theme="dark"] .dh-card {
          --dh-engrave-steel: #4a535d;
          background-image:
            repeating-linear-gradient(90deg, rgba(255, 255, 255, 0.08) 0 1px, rgba(0, 0, 0, 0.035) 1px 2px),
            radial-gradient(ellipse at 50% 0%, rgba(255, 255, 255, 0.22) 0%, transparent 65%),
            linear-gradient(135deg, #cfd6dc 0%, #9aa4ae 25%, #bcc4cb 50%, #87929c 75%, #b2bcc4 100%);
          box-shadow:
            inset 0 1px 0 rgba(255, 255, 255, 0.85),
            inset 0 -1px 0 rgba(0, 0, 0, 0.35),
            inset 1px 0 0 rgba(255, 255, 255, 0.40),
            inset -1px 0 0 rgba(0, 0, 0, 0.20),
            var(--dh-silver-shadow);
        }

        /* Hover Sheen Sweep across the metal frame */
        .dh-card::after {
          content: '';
          position: absolute;
          top: -50%;
          bottom: -50%;
          left: 0;
          width: 50%;
          background: linear-gradient(
            105deg,
            rgba(255, 255, 255, 0) 0%,
            rgba(255, 255, 255, 0.08) 30%,
            rgba(255, 255, 255, 0.55) 50%,
            rgba(255, 255, 255, 0.08) 70%,
            rgba(255, 255, 255, 0) 100%
          );
          transform: translateX(-260%) rotate(25deg);
          pointer-events: none;
          z-index: 2;
          will-change: transform;
          transition: transform 0.9s ease-out;
        }

        @media (hover: hover) and (pointer: fine) {
          .dh-card:hover::after,
          .dh-card:focus-visible::after {
            transform: translateX(360%) rotate(25deg);
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .dh-card::after {
            display: none !important;
          }
        }

        /* Engraved inner line */
        .dh-card::before {
          content: '';
          position: absolute;
          inset: 2%;
          border: 1px solid rgba(10, 31, 43, 0.18);
          border-radius: 9px;
          box-shadow: 0 1px 0 rgba(255, 255, 255, 0.65);
          pointer-events: none;
          z-index: 3;
        }

        /* Rails */
        .dh-card-rail-left {
          position: absolute;
          top: 0;
          bottom: 0;
          left: 0;
          width: var(--card-inset);
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: flex-start;
          padding-top: calc(var(--card-inset) / 2);
          z-index: 5;
          overflow: hidden;
          box-sizing: border-box;
        }

        .dh-card-rail-right {
          position: absolute;
          top: 0;
          bottom: 0;
          right: 0;
          width: var(--card-inset);
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: flex-start;
          padding-top: calc(var(--card-inset) / 2);
          z-index: 5;
          overflow: hidden;
          transform: rotate(180deg);
          box-sizing: border-box;
        }

        .dh-card-rail-content {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: flex-start;
          width: 100%;
        }

        .dh-card-corner-icon {
          width: clamp(13px, 5.8cqw, 20px);
          height: clamp(13px, 5.8cqw, 20px);
          color: var(--dh-engrave-steel);
          stroke: var(--dh-engrave-steel);
          flex-shrink: 0;
        }

        /* Left Rail: top light source */
        .dh-card-rail-left .dh-card-corner-icon {
          filter: drop-shadow(0 1px 0 rgba(255, 255, 255, 0.85)) drop-shadow(0 -1px 0 rgba(0, 0, 0, 0.30));
        }

        /* Right Rail (180deg rotated): inverted shadow offsets keep top highlight and bottom shadow */
        .dh-card-rail-right .dh-card-corner-icon {
          filter: drop-shadow(0 -1px 0 rgba(255, 255, 255, 0.85)) drop-shadow(0 1px 0 rgba(0, 0, 0, 0.30));
        }

        .dh-card-rail-gap {
          display: block;
          height: clamp(4px, 1.8cqw, 7px);
          width: 1px;
          flex-shrink: 0;
        }

        .dh-card-stacked-label {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: flex-start;
          line-height: 1.08;
          font-family: 'Plus Jakarta Sans', var(--font-sans, system-ui, sans-serif);
          font-weight: 600;
          letter-spacing: 0.04em;
          color: transparent;
          background-color: var(--dh-engrave-steel);
          background-clip: text;
          -webkit-background-clip: text;
          user-select: none;
        }

        /* Left Rail: top highlight, bottom shadow */
        .dh-card-rail-left .dh-card-stacked-label {
          text-shadow: 0 1px 0 rgba(255, 255, 255, 0.85), 0 -1px 0 rgba(0, 0, 0, 0.28);
        }

        /* Right Rail (180deg rotated): inverted offsets so light source remains from the top */
        .dh-card-rail-right .dh-card-stacked-label {
          text-shadow: 0 -1px 0 rgba(255, 255, 255, 0.85), 0 1px 0 rgba(0, 0, 0, 0.28);
        }

        .dh-card-stacked-label--sm {
          font-size: clamp(7.5px, 2.5cqw, 10.5px);
        }

        .dh-card-stacked-label--md {
          font-size: clamp(8px, 2.8cqw, 11.5px);
        }

        .dh-card-stacked-label--lg {
          font-size: clamp(8.5px, 3.2cqw, 12.5px);
        }

        .dh-card-stacked-char {
          display: flex;
          align-items: center;
          justify-content: center;
          height: 1.08em;
          flex-shrink: 0;
          color: inherit;
          background-color: inherit;
          background-clip: inherit;
          -webkit-background-clip: inherit;
          text-shadow: inherit;
        }

        .dh-card-stacked-space {
          height: 0.6em;
          width: 1px;
          display: block;
          flex-shrink: 0;
        }

        /* Window: recessed portrait media, even insets on all four sides */
        .dh-card-window {
          position: absolute;
          inset: var(--card-inset);
          border-radius: 6px;
          overflow: hidden;
          z-index: 4;
          box-shadow:
            inset 0 1px 3px rgba(0, 0, 0, 0.35),
            inset 0 0 0 1px rgba(10, 31, 43, 0.28),
            0 1px 0 rgba(255, 255, 255, 0.65);
        }

        .dh-hero-media__img--light {
          display: block;
        }

        .dh-hero-media__img--dark {
          display: none;
        }

        .dark .dh-hero-media__img--light,
        [data-theme="dark"] .dh-hero-media__img--light,
        html.dark .dh-hero-media__img--light,
        html[data-theme="dark"] .dh-hero-media__img--light {
          display: none;
        }

        .dark .dh-hero-media__img--dark,
        [data-theme="dark"] .dh-hero-media__img--dark,
        html.dark .dh-hero-media__img--dark,
        html[data-theme="dark"] .dh-hero-media__img--dark {
          display: block;
        }

        /* Flat tint architectural placeholder */
        .dh-card-placeholder {
          width: 100%;
          height: 100%;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          position: relative;
          padding: 1rem;
          box-sizing: border-box;
          background: linear-gradient(160deg, rgba(31, 122, 140, 0.14), rgba(31, 122, 140, 0.05));
        }

        html[data-theme="dark"] .dh-card-placeholder,
        html.dark .dh-card-placeholder,
        :root .dh-card-placeholder {
          background: linear-gradient(160deg, rgba(10, 31, 43, 0.22), rgba(10, 31, 43, 0.10));
        }

        .dh-card-placeholder-icon {
          width: 30%;
          height: 30%;
          max-width: 90px;
          max-height: 90px;
          display: flex;
          align-items: center;
          justify-content: center;
          color: var(--dh-ink);
          opacity: 0.45;
        }

        .dh-card-placeholder-spec {
          position: absolute;
          bottom: 8px;
          left: 0;
          right: 0;
          text-align: center;
          font-size: 10px;
          font-family: monospace;
          color: var(--dh-ink);
          opacity: 0.60;
        }

        /* Desktop Layout (lg and up) */
        @media (min-width: 1024px) {
          .hero-media-columns-desktop {
            --cards-tilt: -7deg;
            --cards-shift-x: 0px;
            position: absolute;
            top: 50%;
            bottom: auto;
            right: var(--dh-gutter, clamp(16px, 3.5vw, 40px));
            width: min(34vw, 36rem);
            height: 140%;
            display: grid;
            grid-template-columns: 1fr 1fr;
            column-gap: var(--hero-column-gap);
            z-index: 1;
            overflow: hidden;
            transform: translateY(-50%) rotate(var(--cards-tilt)) translateX(var(--cards-shift-x));
            transform-origin: center center;
            will-change: transform;
            mask-image: linear-gradient(to bottom, transparent 0%, #000 14%, #000 86%, transparent 100%);
            -webkit-mask-image: linear-gradient(to bottom, transparent 0%, #000 14%, #000 86%, transparent 100%);
            pointer-events: none;
          }
        }

        @media (min-width: 1024px) and (max-width: 1279px) {
          .hero-media-columns-desktop {
            --cards-tilt: -4deg;
          }
        }

        @media (min-width: 1280px) and (max-width: 1399px) {
          .hero-media-columns-desktop {
            --cards-shift-x: 12px;
          }
        }

        /* Mobile Layout (< 1024px) */
        @media (max-width: 1023px) {
          .hero-media-columns-mobile {
            position: relative;
            width: 100%;
            height: 78vw;
            max-height: 540px;
            display: grid;
            grid-template-columns: 1fr 1fr;
            column-gap: var(--hero-column-gap);
            overflow: hidden;
            mask-image: linear-gradient(to bottom, transparent 0%, #000 12%, #000 88%, transparent 100%);
            -webkit-mask-image: linear-gradient(to bottom, transparent 0%, #000 12%, #000 88%, transparent 100%);
            pointer-events: none;
            margin-top: 2rem;
          }
        }
        @keyframes dhHeroColUp {
          from { transform: translate3d(0, 0, 0); }
          to   { transform: translate3d(0, calc(-1 * var(--dh-col-dist, 0px)), 0); }
        }
        @keyframes dhHeroColDown {
          from { transform: translate3d(0, calc(-1 * var(--dh-col-dist, 0px)), 0); }
          to   { transform: translate3d(0, 0, 0); }
        }
        .dh-col-track {
          will-change: transform;
          contain: layout style;
        }
      `}</style>

      {isDesktop ? (
        <div className="hero-media-columns-desktop">
          {/* Column 1: "up" */}
          <div className="relative w-full h-full overflow-hidden">
            <div style={upTrackStyle} className="w-full flex flex-col dh-col-track">
              {/* Set 1 (Original 4 frames) */}
              <div ref={upSetRef} className="w-full flex flex-col">
                {upFrames.map((frame, idx) => (
                  <FrameCard
                    key={frame.id}
                    frame={frame}
                    activeTheme={theme}
                    isEager={idx < 2}
                    isPriority={idx === 0}
                  />
                ))}
              </div>

              {/* Set 2 (Clone 4 frames for seamless loop) */}
              {!shouldReduceMotion && (
                <div className="w-full flex flex-col" aria-hidden="true">
                  {upFrames.map((frame) => (
                    <FrameCard
                      key={`${frame.id}-clone`}
                      frame={frame}
                      activeTheme={theme}
                      isClone={true}
                    />
                  ))}
                </div>
              )}

              {/* Set 3 (Clone 4 frames to fill rotated 140% height at 1920x1080 and 1440x800) */}
              {!shouldReduceMotion && (
                <div className="w-full flex flex-col" aria-hidden="true">
                  {upFrames.map((frame) => (
                    <FrameCard
                      key={`${frame.id}-clone-3`}
                      frame={frame}
                      activeTheme={theme}
                      isClone={true}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Column 2: "down" */}
          <div className="relative w-full h-full overflow-hidden">
            <div style={downTrackStyle} className="w-full flex flex-col dh-col-track">
              {/* Set 1 (Original 4 frames) */}
              <div ref={downSetRef} className="w-full flex flex-col">
                {downFrames.map((frame, idx) => (
                  <FrameCard
                    key={frame.id}
                    frame={frame}
                    activeTheme={theme}
                    isEager={idx < 2}
                    isPriority={idx === 0}
                  />
                ))}
              </div>

              {/* Set 2 (Clone 4 frames for seamless loop) */}
              {!shouldReduceMotion && (
                <div className="w-full flex flex-col" aria-hidden="true">
                  {downFrames.map((frame) => (
                    <FrameCard
                      key={`${frame.id}-clone`}
                      frame={frame}
                      activeTheme={theme}
                      isClone={true}
                    />
                  ))}
                </div>
              )}

              {/* Set 3 (Clone 4 frames to fill rotated 140% height at 1920x1080 and 1440x800) */}
              {!shouldReduceMotion && (
                <div className="w-full flex flex-col" aria-hidden="true">
                  {downFrames.map((frame) => (
                    <FrameCard
                      key={`${frame.id}-clone-3`}
                      frame={frame}
                      activeTheme={theme}
                      isClone={true}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="hero-media-columns-mobile">
          {/* Column 1: "up" */}
          <div className="relative w-full h-full overflow-hidden">
            <div style={upTrackStyle} className="w-full flex flex-col dh-col-track">
              <div ref={upSetRef} className="w-full flex flex-col">
                {upFrames.map((frame, idx) => (
                  <FrameCard
                    key={frame.id}
                    frame={frame}
                    activeTheme={theme}
                    isEager={idx < 2}
                    isPriority={idx === 0}
                  />
                ))}
              </div>
              {!shouldReduceMotion && (
                <div className="w-full flex flex-col" aria-hidden="true">
                  {upFrames.map((frame) => (
                    <FrameCard
                      key={`${frame.id}-clone-mobile`}
                      frame={frame}
                      activeTheme={theme}
                      isClone={true}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Column 2: "down" */}
          <div className="relative w-full h-full overflow-hidden">
            <div style={downTrackStyle} className="w-full flex flex-col dh-col-track">
              <div ref={downSetRef} className="w-full flex flex-col">
                {downFrames.map((frame, idx) => (
                  <FrameCard
                    key={frame.id}
                    frame={frame}
                    activeTheme={theme}
                    isEager={idx < 2}
                    isPriority={idx === 0}
                  />
                ))}
              </div>
              {!shouldReduceMotion && (
                <div className="w-full flex flex-col" aria-hidden="true">
                  {downFrames.map((frame) => (
                    <FrameCard
                      key={`${frame.id}-clone-mobile`}
                      frame={frame}
                      activeTheme={theme}
                      isClone={true}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
