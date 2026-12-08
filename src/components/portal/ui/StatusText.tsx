import React from 'react';

export type StatusTone = 'active' | 'locked' | 'danger' | 'muted' | 'accent';

interface StatusTextProps {
  label: string;
  tone?: StatusTone;
  dot?: boolean;
  className?: string;
}

const TONE_COLOR_MAP: Record<StatusTone, string> = {
  active: 'var(--portal-status-active)',
  locked: 'var(--portal-status-locked)',
  danger: 'var(--portal-status-danger)',
  muted: 'var(--portal-status-muted)',
  accent: 'var(--portal-accent)',
};

export const StatusText: React.FC<StatusTextProps> = ({
  label,
  tone = 'muted',
  dot = true,
  className = '',
}) => {
  const color = TONE_COLOR_MAP[tone];

  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-medium ${className}`}
      style={{ color: 'var(--portal-text)' }}
    >
      {dot && (
        <span
          aria-hidden="true"
          className="inline-block w-1.5 h-1.5 rounded-full shrink-0"
          style={{ backgroundColor: color }}
        />
      )}
      <span>{label}</span>
    </span>
  );
};
