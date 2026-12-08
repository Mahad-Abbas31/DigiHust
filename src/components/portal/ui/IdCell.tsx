import React, { useState } from 'react';

interface IdCellProps {
  value?: string | null;
  fallback?: string;
  className?: string;
}

export const IdCell: React.FC<IdCellProps> = ({
  value,
  fallback = '—',
  className = '',
}) => {
  const [copied, setCopied] = useState(false);
  const display = value && value.trim() ? value.trim() : '';

  if (!display) {
    return (
      <span
        className={`font-mono text-[13px] font-normal tabular-nums ${className}`}
        style={{ color: 'var(--portal-text-muted)' }}
      >
        {fallback}
      </span>
    );
  }

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(display).catch(() => {});
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1200);
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      title={copied ? 'Copied' : `Click to copy ${display}`}
      className={`font-mono text-[13px] font-normal tabular-nums text-left bg-transparent border-0 p-0 cursor-pointer hover:underline ${className}`}
      style={{ color: 'var(--portal-text-secondary)' }}
    >
      {copied ? 'Copied' : display}
    </button>
  );
};
