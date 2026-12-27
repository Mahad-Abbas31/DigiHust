import React from 'react';
import {
  HUD_TOTAL_TICKS,
  buildRadialTicks,
  clampProgressPercent,
  getLitTickCount,
  getPointerTickIndex,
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
  /** Retained for backwards compatibility with earlier callers; compact height stays 16px. */
  size?: 'sm' | 'lg' | 'xl';
  /** Controls whether the compact variant renders the trailing percentage readout (default true). */
  showCompactPercent?: boolean;
  className?: string;
}

const RADIAL_TICKS = buildRadialTicks(HUD_TOTAL_TICKS);
const BAR_NOTCHES = [10, 20, 30, 40, 50, 60, 70, 80, 90] as const;
const HATCH_LINES = [2, 9, 16, 23, 30, 37, 44, 51] as const;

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
  showCompactPercent = true,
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
  const hasFill = clampedPercent > 0;

  if (variant === 'hero') {
    const litTicks = getLitTickCount(clampedPercent, HUD_TOTAL_TICKS);
    const pointerIndex = getPointerTickIndex(clampedPercent, HUD_TOTAL_TICKS);
    const rightCaption = isComplete ? 'Complete' : caption;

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
        {/* Left: 72-tick radial SVG gauge + dashed middle circle + inner ring + centered percentage */}
        <div className="dh-hud-gauge" aria-hidden="true">
          <svg
            viewBox="0 0 132 132"
            className="dh-hud-gauge__svg"
            aria-hidden="true"
            focusable="false"
          >
            <circle
              cx={66}
              cy={66}
              r={46.5}
              fill="none"
              stroke="var(--portal-text-muted)"
              strokeWidth={1.25}
              strokeDasharray="2 6"
            />
            <circle
              cx={66}
              cy={66}
              r={42}
              fill="none"
              stroke="var(--hud-ring-inner)"
              strokeWidth={1.5}
            />
            {RADIAL_TICKS.map((tick) => {
              const isLit = tick.index < litTicks;
              const isPointer = tick.index === pointerIndex;
              const tickStroke = isLit
                ? `color-mix(in srgb, var(--hud-fill-to) ${tick.mixPercent}%, var(--hud-fill-from))`
                : 'var(--hud-tick-off)';
              return (
                <line
                  key={tick.index}
                  x1={isPointer ? tick.pointerX1 : tick.x1}
                  y1={isPointer ? tick.pointerY1 : tick.y1}
                  x2={tick.x2}
                  y2={tick.y2}
                  stroke={tickStroke}
                  strokeWidth={3}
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

        {/* 2px connector line from ring's right edge to bar's left end */}
        <div className="dh-hud-connector" aria-hidden="true" />

        {/* Right: Header row + chamfered 44px bar + scale labels & 8-line hatch strip */}
        <div className="dh-hud-hero__bar-col">
          <div className="dh-hud-hero__header" aria-hidden="true">
            <span className="dh-hud-hero__label">Progress</span>
            {rightCaption && (
              <span
                className={`dh-hud-hero__caption-text ${
                  isComplete ? 'dh-hud-hero__caption-text--complete' : ''
                }`}
              >
                {rightCaption}
              </span>
            )}
          </div>

          <div className="dh-hud-bar-frame dh-hud-bar-frame--hero" aria-hidden="true">
            <div className="dh-hud-bar-inner dh-hud-bar-inner--hero">
              <div
                className="dh-hud-bar-fill"
                style={{ transform: `scaleX(${scale})` }}
              />
              <div
                className="dh-hud-bar-lead-track"
                style={{
                  transform: `translateX(${clampedPercent}%)`,
                  opacity: hasFill ? 1 : 0,
                }}
              >
                <span className="dh-hud-bar-lead" />
              </div>
              <div className="dh-hud-bar-notches">
                {BAR_NOTCHES.map((pct) => (
                  <span
                    key={pct}
                    className="dh-hud-bar-notch"
                    style={{ left: `${pct}%` }}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="dh-hud-hero__footer" aria-hidden="true">
            <div className="dh-hud-hero__scale">
              <span>0</span>
              <span>50</span>
              <span>100</span>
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
          <div
            className="dh-hud-bar-lead-track"
            style={{
              transform: `translateX(${clampedPercent}%)`,
              opacity: hasFill ? 1 : 0,
            }}
          >
            <span className="dh-hud-bar-lead" />
          </div>
          <div className="dh-hud-bar-notches">
            {BAR_NOTCHES.map((pct) => (
              <span
                key={pct}
                className="dh-hud-bar-notch"
                style={{ left: `${pct}%` }}
              />
            ))}
          </div>
        </div>
      </div>
      {showCompactPercent && (
        <span className="dh-hud-compact__pct" aria-hidden="true">
          {roundedPercent}%
        </span>
      )}
    </div>
  );
};
