import React from 'react';

export interface PortalProgressBarProps {
  value: number;
  max?: number;
  label: string;
  size?: 'sm' | 'lg' | 'xl';
  className?: string;
}

/**
 * Accessible portal progress bar animated via transform: scaleX only (never width).
 */
export const PortalProgressBar: React.FC<PortalProgressBarProps> = ({
  value,
  max = 100,
  label,
  size = 'sm',
  className = '',
}) => {
  const safeMax = max > 0 ? max : 100;
  const clampedValue = Math.min(safeMax, Math.max(0, Number.isFinite(value) ? value : 0));
  const scale = clampedValue / safeMax;

  const sizeClass =
    size === 'xl'
      ? 'dh-portal-progress--xl'
      : size === 'lg'
        ? 'dh-portal-progress--lg'
        : '';

  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={safeMax}
      aria-valuenow={Math.round(clampedValue)}
      className={`dh-portal-progress ${sizeClass} ${className}`.trim()}
    >
      <div
        className="dh-portal-progress__fill"
        style={{ transform: `scaleX(${scale})` }}
      />
    </div>
  );
};
