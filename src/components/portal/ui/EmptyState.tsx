import React from 'react';

interface EmptyStateProps {
  title: string;
  description?: string;
  action?: React.ReactNode;
  icon?: React.ReactNode;
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title,
  description,
  action,
  className = '',
}) => {
  return (
    <div
      className={`flex flex-col items-center justify-center text-center px-6 py-12 border ${className}`}
      style={{
        backgroundColor: 'var(--portal-surface)',
        borderColor: 'var(--portal-border)',
        borderRadius: 'var(--portal-radius-md)',
      }}
    >
      <h3 className="text-sm font-semibold" style={{ color: 'var(--portal-text)' }}>
        {title}
      </h3>
      {description && (
        <p className="mt-1 text-xs max-w-sm" style={{ color: 'var(--portal-text-muted)' }}>
          {description}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
};
