import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useReducedMotion } from 'framer-motion';
import './SegmentedPillFilter.css';

export interface SegmentedPillOption {
  value: string;
  label: string;
  hasDot?: boolean;
}

interface SegmentedPillFilterProps {
  options: readonly SegmentedPillOption[];
  value: string;
  onChange: (value: string) => void;
  ariaLabel: string;
}

export const SegmentedPillFilter: React.FC<SegmentedPillFilterProps> = ({
  options,
  value,
  onChange,
  ariaLabel,
}) => {
  const shouldReduceMotion = useReducedMotion() ?? false;
  const [indicator, setIndicator] = useState<{
    left: number;
    width: number;
    animated: boolean;
  }>({
    left: 0,
    width: 0,
    animated: false,
  });

  const scrollWrapRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const hasMeasuredRef = useRef(false);
  const didInteractRef = useRef(false);

  const measureIndicator = useCallback(
    (animate: boolean) => {
      const activeIdx = options.findIndex((opt) => opt.value === value);
      const activeBtn = tabRefs.current[activeIdx >= 0 ? activeIdx : 0];
      if (!activeBtn) return;
      const nextLeft = activeBtn.offsetLeft;
      const nextWidth = activeBtn.offsetWidth;
      if (nextWidth <= 0) return;
      setIndicator((prev) =>
        prev.left === nextLeft && prev.width === nextWidth && prev.animated === (animate && !shouldReduceMotion)
          ? prev
          : {
              left: nextLeft,
              width: nextWidth,
              animated: animate && !shouldReduceMotion,
            }
      );
    },
    [options, value, shouldReduceMotion]
  );

  useEffect(() => {
    tabRefs.current.length = options.length;
    const animate = hasMeasuredRef.current;
    measureIndicator(animate);
    const rafId = requestAnimationFrame(() => measureIndicator(false));
    hasMeasuredRef.current = true;

    if (didInteractRef.current) {
      const activeIdx = options.findIndex((opt) => opt.value === value);
      const activeBtn = tabRefs.current[activeIdx >= 0 ? activeIdx : 0];
      const wrap = scrollWrapRef.current;
      if (activeBtn && wrap && wrap.scrollWidth > wrap.clientWidth) {
        activeBtn.scrollIntoView({
          behavior: shouldReduceMotion ? 'auto' : 'smooth',
          inline: 'center',
          block: 'nearest',
        });
      }
    }
    return () => cancelAnimationFrame(rafId);
  }, [value, options, measureIndicator, shouldReduceMotion]);

  useEffect(() => {
    const track = trackRef.current;
    if (!track || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => measureIndicator(false));
    ro.observe(track);
    tabRefs.current.forEach((btn) => {
      if (btn) ro.observe(btn);
    });
    let cancelled = false;
    if (typeof document !== 'undefined' && 'fonts' in document) {
      (document as Document & { fonts?: { ready?: Promise<unknown> } }).fonts?.ready?.then(() => {
        if (!cancelled) measureIndicator(false);
      });
    }
    return () => {
      cancelled = true;
      ro.disconnect();
    };
  }, [measureIndicator, options.length]);

  const handleSelect = (nextValue: string) => {
    didInteractRef.current = true;
    onChange(nextValue);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    const last = options.length - 1;
    let nextIdx: number | null = null;
    if (e.key === 'ArrowRight') nextIdx = idx === last ? 0 : idx + 1;
    else if (e.key === 'ArrowLeft') nextIdx = idx === 0 ? last : idx - 1;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = last;

    if (nextIdx !== null) {
      e.preventDefault();
      const btn = tabRefs.current[nextIdx];
      if (btn) {
        btn.focus();
        btn.scrollIntoView({
          behavior: shouldReduceMotion ? 'auto' : 'smooth',
          inline: 'nearest',
          block: 'nearest',
        });
      }
      return;
    }

    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleSelect(options[idx].value);
    }
  };

  return (
    <div ref={scrollWrapRef} className="dh-pill-filter">
      <div
        ref={trackRef}
        role="tablist"
        aria-label={ariaLabel}
        className="dh-pill-filter__track"
      >
        {indicator.width > 0 && (
          <span
            aria-hidden="true"
            className={`dh-pill-filter__indicator ${
              indicator.animated ? 'dh-pill-filter__indicator--animated' : ''
            }`}
            style={{
              width: `${indicator.width}px`,
              transform: `translate3d(${indicator.left}px, 0, 0)`,
            }}
          />
        )}
        {options.map((opt, idx) => {
          const active = value === opt.value;
          return (
            <button
              key={opt.value}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              type="button"
              role="tab"
              aria-selected={active}
              tabIndex={active ? 0 : -1}
              onClick={() => handleSelect(opt.value)}
              onKeyDown={(e) => handleKeyDown(e, idx)}
              className="dh-pill-filter__tab"
            >
              <span>{opt.label}</span>
              {opt.hasDot && (
                <span
                  aria-label="Unsaved changes"
                  className="dh-pill-filter__dot"
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
