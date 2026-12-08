import React from 'react';

interface TagProps {
  children: React.ReactNode;
  className?: string;
}

export const Tag: React.FC<TagProps> = ({ children, className = '' }) => {
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 text-[12px] font-normal leading-tight border ${className}`}
      style={{
        backgroundColor: 'var(--portal-surface-subtle)',
        borderColor: 'var(--portal-border)',
        borderRadius: 'var(--portal-radius-sm)',
        color: 'var(--portal-text-secondary)',
      }}
    >
      {children}
    </span>
  );
};
