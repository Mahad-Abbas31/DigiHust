import React from 'react';
import {
  HUD_TOTAL_TICKS,
  buildRadialTicks,
  clampProgressPercent,
  getLitTickCount,
  roundProgressPercent,
} from './hudProgressGeometry';

export type PortalProgressVariant = 'hero' | 'compact';

export interface PortalProgressBarProps {
  value: number;
  max?: number;
  label: string;
  variant?: PortalProgressVariant;
  /** Optional caption shown above top-right of the hero bar (e.g. "3 of 5 steps complete"). */
  caption?: string;
  /** Retained for backwards compatibility with earlier callers; compact height stays 14px. */
  size?: 'sm' | 'lg' | 'xl';
  className?: string;
}

const RADIAL_TICKS = buildRadialTicks(HUD_TOTAL_TICKS);

const HATCH_LINES = [4, 12, 20, 28, 36, 44, 52] as const;

/**
 * HUD-style portal progress indicator colored exclusively from portal-palette tokens.
 * Animates bar fill via `transform: scaleX` and hero ticks via staggered `opacity` only.
 */
export const PortalProgressBar: React.FC<PortalProgressBarProps> = ({
  value,
  max = 100,
  label,
  variant = 'compact',
  caption,
  className = '',
}) => {
  const safeMax =
    typeof max === 'number' && Number.isFinite(max) && max > 0 ? max : 100;
  const clampedValue = Number.isFinite(value)
    ? Math.min(safeMax, Math.max(0, value))
    : 0;
  const clampedPercent = clampProgressPercent(value, safeMax);
  const roundedPercent = roundProgressPercent(value, safeMax);
  const scale = clampedPercent / 100;
  const isComplete = roundedPercent >= 100;

  if (variant === 'hero') {
    const litTicks = getLitTickCount(clampedPercent, HUD_TOTAL_TICKS);

    return (
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={safeMax}
        aria-valuenow={Math.round(clampedValue)}
        className={`dh-hud-progress dh-hud-progress--hero ${
          isComplete ? 'dh-hud-progress--complete' : ''
        } ${className}`.trim()}
      >
        {/* Left: 60-tick radial SVG gauge + inner ring + centered percentage */}
        <div className="dh-hud-gauge" aria-hidden="true">
          <svg
            viewBox="0 0 104 104"
            className="dh-hud-gauge__svg"
            aria-hidden="true"
            focusable="false"
          >
            <circle
              cx={52}
              cy={52}
              r={34.5}
              fill="none"
              stroke="var(--hud-frame)"
              strokeWidth={1.25}
            />
            {RADIAL_TICKS.map((tick) => {
              const isLit = tick.index < litTicks;
              return (
                <line
                  key={tick.index}
                  x1={tick.x1}
                  y1={tick.y1}
                  x2={tick.x2}
                  y2={tick.y2}
                  stroke={isLit ? 'var(--hud-tick-on)' : 'var(--hud-tick-off)'}
                  strokeWidth={1.8}
                  strokeLinecap="butt"
                  className={isLit ? 'dh-hud-tick dh-hud-tick--on' : 'dh-hud-tick dh-hud-tick--off'}
                  style={
                    isLit
                      ? ({ '--dh-tick-delay': `${tick.delayMs}ms` } as React.CSSProperties)
                      : undefined
                  }
                />
              );
            })}
          </svg>
          <span className="dh-hud-gauge__value">{roundedPercent}%</span>
        </div>

        {/* Connector line between gauge and framed bar on wide screens */}
        <div className="dh-hud-connector" aria-hidden="true" />

        {/* Right: Top-right caption + chamfered 36px bar + bottom-right hatch strip */}
        <div className="dh-hud-hero__bar-col">
          {(caption || isComplete) && (
            <div className="dh-hud-hero__caption" aria-hidden="true">
              {caption && <span className="dh-hud-hero__caption-text">{caption}</span>}
              {isComplete && <span className="dh-hud-complete-tag">Complete</span>}
            </div>
          )}

          <div className="dh-hud-bar-frame dh-hud-bar-frame--hero" aria-hidden="true">
            <div className="dh-hud-bar-inner dh-hud-bar-inner--hero">
              <div
                className="dh-hud-bar-fill"
                style={{ transform: `scaleX(${scale})` }}
              />
            </div>
          </div>

          <svg
            viewBox="0 0 58 8"
            width={58}
            height={8}
            className="dh-hud-hatch"
            aria-hidden="true"
            focusable="false"
          >
            {HATCH_LINES.map((x) => (
              <line
                key={x}
                x1={x}
                y1={7}
                x2={x + 4}
                y2={1}
                stroke="var(--hud-frame)"
                strokeWidth={1.5}
                strokeLinecap="square"
              />
            ))}
          </svg>
        </div>
      </div>
    );
  }

  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={safeMax}
      aria-valuenow={Math.round(clampedValue)}
      className={`dh-hud-progress dh-hud-progress--compact ${
        isComplete ? 'dh-hud-progress--complete' : ''
      } ${className}`.trim()}
    >
      <div className="dh-hud-bar-frame dh-hud-bar-frame--compact" aria-hidden="true">
        <div className="dh-hud-bar-inner dh-hud-bar-inner--compact">
          <div
            className="dh-hud-bar-fill"
            style={{ transform: `scaleX(${scale})` }}
          />
        </div>
      </div>
      <span className="dh-hud-compact__pct" aria-hidden="true">
        {roundedPercent}%
      </span>
    </div>
  );
};
