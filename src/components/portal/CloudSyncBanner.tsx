import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { useApp } from '../../context/AppContext';

/**
 * CloudSyncBanner | LOGIC-009: shown when the last cloud fetch failed.
 * The portal is then showing cached data, so say so and offer a retry.
 */
export const CloudSyncBanner: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { cloudSyncStatus, retryCloudSync } = useApp();

  if (cloudSyncStatus !== 'error') return null;

  return (
    <div
      role="alert"
      className={`p-3 rounded-xl bg-[var(--p-danger-soft)] border border-[var(--p-danger-border)] text-xs text-[var(--text-body)] flex flex-wrap items-center gap-2 ${className}`}
    >
      <AlertCircle className="w-4 h-4 flex-shrink-0 text-[var(--p-status-danger)]" aria-hidden="true" />
      <span className="flex-1 min-w-[12rem]">
        Couldn&apos;t sync with the server. You may be seeing out-of-date data.
      </span>
      <button
        type="button"
        onClick={retryCloudSync}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-heading)] font-semibold hover:border-[var(--brand-teal)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-teal)]"
      >
        <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
        Retry
      </button>
    </div>
  );
};
