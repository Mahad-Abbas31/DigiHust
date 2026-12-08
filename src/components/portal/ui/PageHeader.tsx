import React from 'react';

interface PageHeaderProps {
  title: string;
  description?: string;
  primaryAction?: React.ReactNode;
  className?: string;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  title,
  description,
  primaryAction,
  className = '',
}) => {
  return (
    <header
      className={`flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b ${className}`}
      style={{ borderColor: 'var(--portal-border)' }}
    >
      <div className="min-w-0">
        <h1
          className="text-xl font-semibold tracking-tight truncate"
          style={{ color: 'var(--portal-text)' }}
        >
          {title}
        </h1>
        {description && (
          <p className="mt-0.5 text-sm truncate" style={{ color: 'var(--portal-text-muted)' }}>
            {description}
          </p>
        )}
      </div>
      {primaryAction && <div className="shrink-0">{primaryAction}</div>}
    </header>
  );
};
