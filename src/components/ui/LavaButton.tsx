import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import './LavaButton.css';

export interface LavaButtonProps {
  to?: string;
  label: string;
  className?: string;
  onClick?: () => void;
}

/**
 * Reusable teal-and-gold lava button using radial-gradient drifting blobs
 * (transform: translate3d only, zero blur/filter, pauses off-screen and when hidden).
 */
export const LavaButton: React.FC<LavaButtonProps> = ({
  to = '/contact',
  label,
  className = '',
  onClick,
}) => {
  const linkRef = useRef<HTMLAnchorElement>(null);
  const [inView, setInView] = useState(true);
  const [tabVisible, setTabVisible] = useState(
    () => (typeof document === 'undefined' ? true : !document.hidden)
  );
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(
    () =>
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onVisChange = () => setTabVisible(!document.hidden);
    document.addEventListener('visibilitychange', onVisChange);
    return () => document.removeEventListener('visibilitychange', onVisChange);
  }, []);

  useEffect(() => {
    const node = linkRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) setInView(entry.isIntersecting);
      },
      { threshold: 0.05 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const isPaused = prefersReducedMotion || !inView || !tabVisible;

  return (
    <Link
      ref={linkRef}
      to={to}
      onClick={onClick}
      data-paused={isPaused ? 'true' : 'false'}
      className={`dh-lava-btn ${className}`}
    >
      <span className="dh-lava-btn__blobs" aria-hidden="true">
        <span className="dh-lava-btn__blob dh-lava-btn__blob--1" />
        <span className="dh-lava-btn__blob dh-lava-btn__blob--2" />
        <span className="dh-lava-btn__blob dh-lava-btn__blob--3" />
        <span className="dh-lava-btn__blob dh-lava-btn__blob--4" />
      </span>

      <span className="dh-lava-btn__content">
        <span>{label}</span>
        <ArrowRight className="dh-lava-btn__icon w-4 h-4" aria-hidden="true" />
      </span>
    </Link>
  );
};
