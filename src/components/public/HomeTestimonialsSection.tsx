import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowRight } from 'lucide-react';

export interface HomeTestimonialData {
  id?: string | number;
  name: string;
  role: string;
  company?: string;
  quote: string;
  avatar?: string;
  avatarUrl?: string;
  rating?: number;
}

export interface HomeTestimonialsSectionProps {
  testimonials: HomeTestimonialData[];
  t: (key: string) => string;
  /** 'home' preserves full-viewport Home height; 'page' matches sub-page section spacing. */
  variant?: 'home' | 'page';
}

export const HomeTestimonialsSection: React.FC<HomeTestimonialsSectionProps> = ({
  testimonials,
  t,
  variant = 'home',
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [hoveredCardIndex, setHoveredCardIndex] = useState<number | null>(null);
  const [failedAvatars, setFailedAvatars] = useState<Record<string, boolean>>({});
  const [cardStep, setCardStep] = useState(300);
  const trackRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const updateMetrics = () => {
      if (!trackRef.current) return;
      const firstCard = trackRef.current.querySelector<HTMLElement>('[data-testimonial-card]');
      if (firstCard) {
        const rect = firstCard.getBoundingClientRect();
        // 24px gap (gap-6)
        setCardStep(rect.width + 24);
      }
    };
    updateMetrics();
    window.addEventListener('resize', updateMetrics);
    return () => window.removeEventListener('resize', updateMetrics);
  }, [testimonials]);

  useEffect(() => {
    setCurrentIndex((prev) => Math.min(prev, Math.max(0, testimonials.length - 1)));
  }, [testimonials.length]);

  if (!testimonials || testimonials.length === 0) {
    return null;
  }

  const maxIndex = Math.max(0, testimonials.length - 1);

  const handlePrev = () => {
    setCurrentIndex((prev) => Math.max(0, prev - 1));
  };

  const handleNext = () => {
    setCurrentIndex((prev) => Math.min(maxIndex, prev + 1));
  };

  const handleDragEnd = (
    _: unknown,
    info: { offset: { x: number }; velocity: { x: number } }
  ) => {
    const swipeThreshold = 50;
    if (info.offset.x < -swipeThreshold || info.velocity.x < -250) {
      handleNext();
    } else if (info.offset.x > swipeThreshold || info.velocity.x > 250) {
      handlePrev();
    }
  };

  const progressPercent = testimonials.length > 1
    ? ((currentIndex + 1) / testimonials.length) * 100
    : 100;

  const isHome = variant === 'home';

  return (
    <section
      id="feedback"
      style={{
        scrollMarginTop: 'max(96px, calc(var(--dh-nav-bottom, 76px) + 20px))',
        scrollPaddingTop: 'max(96px, calc(var(--dh-nav-bottom, 76px) + 20px))',
        ...(isHome
          ? {
              minHeight: 'calc(100svh - var(--dh-nav-bottom, 64px))',
            }
          : {}),
        background: 'linear-gradient(to bottom, var(--bg-page), color-mix(in srgb, var(--brand-teal) 3.5%, var(--bg-page)))',
      }}
      className={
        isHome
          ? 'flex flex-col justify-between px-4 sm:px-6 lg:px-8 pt-14 md:pt-20 lg:pt-24 pb-8 sm:pb-10 lg:pb-12 border-t border-[var(--border-subtle)] overflow-hidden relative select-none'
          : 'flex flex-col justify-between px-6 lg:px-8 pt-14 md:pt-20 lg:pt-24 pb-16 sm:pb-20 border-t border-[var(--border-subtle)] overflow-hidden relative select-none'
      }
    >
      <style>{`
        #feedback {
          --testimonial-even-bg: color-mix(in srgb, var(--brand-teal) 9%, var(--bg-surface));
          --testimonial-even-border: color-mix(in srgb, var(--brand-teal) 22%, var(--border-subtle));
        }
        .dark #feedback, [data-theme="dark"] #feedback {
          --testimonial-even-bg: color-mix(in srgb, black 32%, var(--bg-surface));
          --testimonial-even-border: rgba(255, 255, 255, 0.1);
        }
      `}</style>

      {/* Header Block: Centered title & subtitle, sized with clamp() */}
      <div className="text-center mb-2 sm:mb-4 lg:mb-6 max-w-4xl mx-auto flex-none">
        <h2 className="font-display font-extrabold text-[clamp(1.5rem,2.8vw,2.25rem)] text-[var(--text-heading)] mb-2 leading-tight tracking-tight">
          {t('testimonials_heading')}
        </h2>
        <p className="text-[var(--text-body)] text-[clamp(0.8125rem,1.1vw,0.9375rem)] max-w-[56rem] mx-auto leading-relaxed text-center">
          {t('testimonials_sub')}
        </p>
      </div>

      {/* Carousel Block: flex-1, vertically centered */}
      <div className="w-full max-w-7xl mx-auto flex-1 min-h-0 flex flex-col justify-center">
        <div className="flex flex-col md:flex-row items-center md:items-center gap-6 sm:gap-8 md:gap-10 lg:gap-14 w-full">
          {/* Left Column (about 26-28% width on desktop, compact on mobile) */}
          <div className="w-full md:w-[28%] lg:w-[27%] flex-shrink-0 flex flex-col sm:flex-row md:flex-col justify-between items-start sm:items-center md:items-start gap-4 sm:gap-6 self-stretch">
            {/* Quote icon ABOVE the heading */}
            <div className="flex flex-col items-start gap-3 sm:gap-4">
              {/* Solid rounded quote mark icon (about clamp(56px, 5vw, 80px) in accent token) */}
              <div
                className="w-[clamp(56px,5vw,80px)] h-[clamp(44px,4vw,64px)] text-[var(--brand-teal)] opacity-30 dark:opacity-25 flex-shrink-0"
                aria-hidden="true"
              >
                <svg
                  viewBox="0 0 72 60"
                  fill="currentColor"
                  className="w-full h-full"
                >
                  <path d="M0 34.286C0 15.357 12.857 2.143 30.857 0l3.429 8.571C22.286 10.714 15.429 17.571 14.571 27.429H30.857V60H0V34.286zm37.714 0C37.714 15.357 50.571 2.143 68.571 0l3.429 8.571c-12 2.143-18.857 9-19.714 18.858H68.571V60H37.714V34.286z" />
                </svg>
              </div>

              {/* Heading below quote icon in clamp(1.75rem, 2.6vw, 2.75rem), line-height 1.15 */}
              <h3 className="font-sans font-light text-[clamp(1.75rem,2.6vw,2.75rem)] text-[var(--text-heading)] leading-[1.15] tracking-tight">
                What our<br className="hidden sm:inline" /> clients are<br className="hidden sm:inline" /> saying
              </h3>
            </div>

            {/* Navigation controls row: prev arrow, thin progress bar, next arrow */}
            <div className="flex items-center gap-3 sm:gap-4 flex-shrink-0 mt-[clamp(1.5rem,4vh,3rem)]">
              <button
                type="button"
                onClick={handlePrev}
                disabled={currentIndex === 0}
                aria-label="Previous testimonial"
                className="w-12 h-12 rounded-full flex items-center justify-center border border-[var(--border-subtle)] text-[var(--text-heading)] hover:bg-[var(--bg-surface)] hover:border-[var(--brand-teal)]/40 disabled:opacity-25 disabled:cursor-not-allowed transition-[background-color,border-color,transform] duration-150 active:scale-95 flex-shrink-0"
              >
                <ArrowLeft className="w-5 h-5 text-[var(--text-heading)]" />
              </button>

              {/* Thin progress bar: 4px thick */}
              <div className="w-28 sm:w-36 md:w-44 h-1 rounded-full bg-[var(--border-subtle)] overflow-hidden relative flex-shrink-0">
                <div
                  className="h-full bg-[var(--brand-teal)] rounded-full transition-[transform] duration-300 ease-out origin-left"
                  style={{ width: '100%', transform: `scaleX(${progressPercent / 100})` }}
                />
              </div>

              <button
                type="button"
                onClick={handleNext}
                disabled={currentIndex >= maxIndex}
                aria-label="Next testimonial"
                className="w-12 h-12 rounded-full flex items-center justify-center border border-[var(--border-subtle)] text-[var(--text-heading)] hover:bg-[var(--bg-surface)] hover:border-[var(--brand-teal)]/40 disabled:opacity-25 disabled:cursor-not-allowed transition-[background-color,border-color,transform] duration-150 active:scale-95 flex-shrink-0"
              >
                <ArrowRight className="w-5 h-5 text-[var(--text-heading)]" />
              </button>
            </div>
          </div>

          {/* Right Side Carousel Track (about 72-74% width, bleeds off right edge) */}
          <div
            className="w-full md:w-[72%] lg:w-[73%] flex-1 min-w-0 overflow-hidden relative py-2 md:-mr-[max(0px,calc((100vw-80rem)/2))] md:pr-6"
            tabIndex={0}
            aria-label="Client testimonials carousel"
            onKeyDown={(e) => {
              if (e.key === 'ArrowLeft') handlePrev();
              else if (e.key === 'ArrowRight') handleNext();
            }}
          >
            <motion.div
              ref={trackRef}
              className="flex gap-6 cursor-grab active:cursor-grabbing select-none items-stretch"
              animate={{ x: -currentIndex * cardStep }}
              transition={{ type: 'spring' as const, stiffness: 280, damping: 28 }}
              drag="x"
              dragDirectionLock
              dragConstraints={{ left: -maxIndex * cardStep, right: 0 }}
              dragElastic={0.15}
              onDragEnd={handleDragEnd}
            >
              {testimonials.map((tItem, idx) => {
                const isEven = idx % 2 === 1;
                const itemKey = String(tItem.id || tItem.name || idx);
                const initials = (tItem.name || 'DH')
                  .split(' ')
                  .map((n: string) => n[0])
                  .join('')
                  .toUpperCase()
                  .slice(0, 2);

                const isHovered = hoveredCardIndex === idx;
                const cardBg = isEven ? 'var(--testimonial-even-bg)' : 'var(--bg-surface)';
                const cardBorder = isEven ? 'var(--testimonial-even-border)' : 'var(--border-subtle)';
                const avatarSrc = (tItem.avatarUrl || tItem.avatar || '').trim();

                return (
                  <div
                    key={itemKey}
                    data-testimonial-card
                    className="flex-shrink-0 w-[clamp(260px,24vw,340px)] flex flex-col group/card relative"
                  >
                    {/* Speech Bubble Card: taller content-safe height */}
                    <div
                      className="relative rounded-[20px] p-[clamp(1.25rem,1.8vw,1.75rem)] pb-[clamp(1.75rem,2.2vw,2.25rem)] shadow-sm transition-shadow hover:shadow-md min-h-[clamp(300px,44vh,440px)] flex flex-col justify-between border"
                      style={{
                        backgroundColor: cardBg,
                        borderColor: cardBorder,
                      }}
                      onMouseEnter={() => setHoveredCardIndex(idx)}
                      onMouseLeave={() => setHoveredCardIndex(null)}
                      onClick={() => setHoveredCardIndex(isHovered ? null : idx)}
                    >
                      {/* Quote Text */}
                      <blockquote className="font-sans font-normal text-[clamp(0.8125rem,0.95vw,0.9375rem)] leading-[1.6] text-[var(--text-body)] line-clamp-9 overflow-hidden select-text">
                        &ldquo;{tItem.quote}&rdquo;
                      </blockquote>

                      {/* Speech-bubble tail notch pointing down-left */}
                      <div className="absolute -bottom-[10px] left-7 w-[18px] h-[11px] pointer-events-none">
                        <svg
                          viewBox="0 0 18 11"
                          className="w-full h-full overflow-visible"
                          aria-hidden="true"
                        >
                          <polygon
                            points="0,0 18,0 3,11 0,8"
                            fill={cardBg}
                          />
                          <polyline
                            points="0,0 0,8 3,11 18,0"
                            fill="none"
                            stroke={cardBorder}
                            strokeWidth="1.2"
                          />
                          <line
                            x1="0.5"
                            y1="0"
                            x2="17.5"
                            y2="0"
                            stroke={cardBg}
                            strokeWidth="2.5"
                          />
                        </svg>
                      </div>

                      {/* Expanded Popover on Hover/Focus/Tap with zero layout shift */}
                      {isHovered && (
                        <div
                          className="absolute inset-0 z-20 rounded-[20px] p-[clamp(1.25rem,1.8vw,1.75rem)] pb-[clamp(1.75rem,2.2vw,2.25rem)] shadow-xl flex flex-col justify-between overflow-y-auto cursor-auto border"
                          style={{
                            backgroundColor: cardBg,
                            borderColor: cardBorder,
                          }}
                          role="tooltip"
                        >
                          <blockquote className="font-sans font-normal text-[clamp(0.8125rem,0.95vw,0.9375rem)] leading-[1.6] text-[var(--text-body)] select-text">
                            &ldquo;{tItem.quote}&rdquo;
                          </blockquote>
                          <div className="text-[11px] text-[var(--text-muted)] pt-3 border-t border-[var(--border-subtle)]/60 flex items-center justify-between">
                            <span>Client Feedback</span>
                            <span className="font-mono text-[10px] opacity-75">Click to close</span>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Below Card: Author Row (outside card, under tail) */}
                    <div className="mt-4 pl-1 flex items-center gap-3.5">
                      {avatarSrc && !failedAvatars[itemKey] ? (
                        <img
                          src={avatarSrc}
                          alt={tItem.name}
                          loading="lazy"
                          decoding="async"
                          onError={() =>
                            setFailedAvatars((prev) => ({ ...prev, [itemKey]: true }))
                          }
                          className="w-10 h-10 rounded-full object-cover ring-2 ring-[var(--brand-teal)]/40 flex-shrink-0 shadow-sm"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-[var(--brand-teal)]/15 dark:bg-[var(--brand-teal)]/25 text-[var(--brand-teal)] dark:text-cyan-300 font-display font-bold text-xs sm:text-sm flex items-center justify-center ring-2 ring-[var(--brand-teal)]/40 flex-shrink-0 shadow-sm">
                          {initials}
                        </div>
                      )}

                      <div className="min-w-0 flex-1">
                        <div className="font-medium text-[0.9375rem] text-[var(--text-heading)] truncate">
                          {tItem.name}
                        </div>
                        <div className="text-[0.75rem] text-[var(--text-muted)] truncate max-w-[220px]">
                          {tItem.role}{tItem.company ? `, ${tItem.company}` : ''}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
};
