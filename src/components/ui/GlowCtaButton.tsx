import React, { useRef, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import './GlowCtaButton.css';

interface GlowCtaButtonProps {
  to?: string;
  className?: string;
  onClick?: () => void;
  label?: string;
  children?: React.ReactNode;
}

export const GlowCtaButton: React.FC<GlowCtaButtonProps> = ({
  to = '/contact',
  className = '',
  onClick,
  label = 'Start a Project',
  children,
}) => {
  const buttonRef = useRef<HTMLAnchorElement & HTMLButtonElement>(null);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(false);

  // 1. Detect prefers-reduced-motion
  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mediaQuery.matches);

    const handler = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mediaQuery.addEventListener('change', handler);
    return () => mediaQuery.removeEventListener('change', handler);
  }, []);

  // 2. IntersectionObserver + Tab Visibility to pause animation when off-screen or tab hidden
  useEffect(() => {
    if (prefersReducedMotion) return;

    let isIntersecting = false;
    let isVisible = !document.hidden;

    const updatePlayState = () => {
      setIsPlaying(isIntersecting && isVisible);
    };

    const handleVisibilityChange = () => {
      isVisible = !document.hidden;
      updatePlayState();
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    const observer = new IntersectionObserver(
      ([entry]) => {
        isIntersecting = entry.isIntersecting;
        updatePlayState();
      },
      { threshold: 0.1 }
    );

    if (buttonRef.current) {
      observer.observe(buttonRef.current);
    }

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      observer.disconnect();
    };
  }, [prefersReducedMotion]);

  const playState = isPlaying && !prefersReducedMotion ? 'running' : 'paused';

  const baseClassName = `dh-glow-btn group relative inline-flex items-center justify-center overflow-hidden select-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-teal)] active:scale-[0.98] transition-all duration-200 ${className}`;

  const innerContent = (
    <>
      {/* ── LAVA CONTAINER (ORGANIC FLUID MORPHING WITH RADIAL GRADIENTS) ── */}
      <div
        className="absolute inset-0 pointer-events-none overflow-hidden"
        style={{
          transform: 'translateZ(0)',
        }}
        aria-hidden="true"
      >
        {/* Blob 1 */}
        <div
          className="absolute -top-10 -left-10 w-44 h-44 opacity-85 dark:opacity-90"
          style={{
            background: 'radial-gradient(circle, var(--dh-glow-blob-1) 0%, transparent 70%)',
            animation: prefersReducedMotion
              ? 'none'
              : `dh-glow-lavaMorphOne 6.5s ease-in-out infinite alternate`,
            animationPlayState: playState,
          }}
        />

        {/* Blob 2 */}
        <div
          className="absolute -bottom-12 -right-10 w-48 h-48 opacity-80 dark:opacity-85"
          style={{
            background: 'radial-gradient(circle, var(--dh-glow-blob-2) 0%, transparent 70%)',
            animation: prefersReducedMotion
              ? 'none'
              : `dh-glow-lavaMorphTwo 7s ease-in-out 0.5s infinite alternate`,
            animationPlayState: playState,
          }}
        />

        {/* Blob 3 */}
        <div
          className="absolute -top-8 left-[28%] w-40 h-40 opacity-80 dark:opacity-85"
          style={{
            background: 'radial-gradient(circle, var(--dh-glow-blob-3) 0%, transparent 70%)',
            animation: prefersReducedMotion
              ? 'none'
              : `dh-glow-lavaMorphThree 5.8s ease-in-out 1s infinite alternate`,
            animationPlayState: playState,
          }}
        />

        {/* Blob 4 */}
        <div
          className="absolute -bottom-10 left-[40%] w-40 h-40 opacity-85 dark:opacity-90"
          style={{
            background: 'radial-gradient(circle, var(--dh-glow-blob-4) 0%, transparent 70%)',
            animation: prefersReducedMotion
              ? 'none'
              : `dh-glow-lavaMorphFour 6.2s ease-in-out 1.5s infinite alternate`,
            animationPlayState: playState,
          }}
        />

        {/* Blob 5 */}
        <div
          className="absolute -top-2 left-[16%] w-36 h-36 opacity-70 dark:opacity-90"
          style={{
            background: 'radial-gradient(circle, var(--dh-glow-blob-5) 0%, transparent 70%)',
            animation: prefersReducedMotion
              ? 'none'
              : `dh-glow-lavaMorphFive 5.2s ease-in-out 0.3s infinite alternate`,
            animationPlayState: playState,
          }}
        />

        {/* Blob 6 */}
        <div
          className="absolute -bottom-6 right-[20%] w-36 h-36 opacity-75 dark:opacity-85"
          style={{
            background: 'radial-gradient(circle, var(--dh-glow-blob-6) 0%, transparent 70%)',
            animation: prefersReducedMotion
              ? 'none'
              : `dh-glow-lavaMorphSix 7.2s ease-in-out 2s infinite alternate`,
            animationPlayState: playState,
          }}
        />
      </div>

      {/* Subtle top glossy sheen rim for glass-capsule effect */}
      <div
        className="absolute inset-0 pointer-events-none border border-white/20 shadow-[inset_0_1px_1px_rgba(255,255,255,0.25)]"
        style={{ borderRadius: 'var(--dh-hero-btn-radius, var(--dh-glow-radius, 999px))' }}
        aria-hidden="true"
      />

      {/* ── TEXT & ICON (Theme-aware colors) ── */}
      <span
        className="relative z-10 flex items-center space-x-2.5 font-display tracking-tight select-none whitespace-nowrap font-bold text-[17.5px]"
        style={{
          color: 'var(--dh-glow-text)',
          textShadow: 'var(--dh-glow-text-shadow)',
        }}
      >
        {children ? children : <span>{label}</span>}
        <ArrowRight
          className="w-4 h-4 shrink-0 group-hover:translate-x-1.5 transition-transform duration-200"
          style={{ color: 'var(--dh-glow-text)' }}
        />
      </span>
    </>
  );

  if (to) {
    return (
      <Link ref={buttonRef} to={to} onClick={onClick} className={baseClassName}>
        {innerContent}
      </Link>
    );
  }

  return (
    <button ref={buttonRef} type="button" onClick={onClick} className={baseClassName}>
      {innerContent}
    </button>
  );
};
