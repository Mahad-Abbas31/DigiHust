import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Briefcase,
  ChevronDown,
  ChevronUp,
  Loader2,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { CareerJob, SiteCareersContent, SiteContent } from '../../types';
import type { SaveSiteContentResult } from '../../lib/dbService';
import { getContactInfo } from '../../lib/contactInfo';
import { PortalModal } from './ui';
import { syncDraft } from './draftSync';

const DEFAULT_NO_POSITIONS_MSG =
  "We're always looking for exceptional talent, but we don't have any open positions right now. Check back soon!";

export interface CareersContentTabProps {
  siteContent: SiteContent;
  updateSiteContent: (
    section: keyof SiteContent | Partial<SiteContent>,
    data?: any
  ) => Promise<SaveSiteContentResult>;
  showToast: (
    message: string,
    type?: 'success' | 'error' | 'warning' | 'info',
    title?: string,
    duration?: number
  ) => void;
}

function isValidHttpUrl(raw: string): boolean {
  const trimmed = (raw || '').trim();
  if (!trimmed) return true;
  if (!/^https?:\/\//i.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    return (parsed.protocol === 'http:' || parsed.protocol === 'https:') && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

function normalizeCareersSource(careers?: SiteCareersContent | null): SiteCareersContent {
  return {
    noPositionsMessage: careers?.noPositionsMessage ?? DEFAULT_NO_POSITIONS_MSG,
    openPositions: Array.isArray(careers?.openPositions)
      ? careers.openPositions.map((pos) => ({ ...pos }))
      : [],
  };
}

export const CareersContentTab: React.FC<CareersContentTabProps> = ({
  siteContent,
  updateSiteContent,
  showToast,
}) => {
  const savedCareers = useMemo(
    () => normalizeCareersSource(siteContent.careers),
    [siteContent.careers]
  );
  const lastSourceRef = useRef<SiteCareersContent>(savedCareers);
  const [draft, setDraft] = useState<SiteCareersContent>(savedCareers);
  const [isSaving, setIsSaving] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [emptyMsgCollapsed, setEmptyMsgCollapsed] = useState(
    () => (savedCareers.noPositionsMessage || '').length > 160
  );
  const [sharedLinkInput, setSharedLinkInput] = useState('');
  const [sharedLinkError, setSharedLinkError] = useState<string | null>(null);

  // Side drawer state
  const [drawerMode, setDrawerMode] = useState<'add' | 'edit' | null>(null);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [drawerJob, setDrawerJob] = useState<(CareerJob & { type?: string }) | null>(null);
  const [drawerError, setDrawerError] = useState<string | null>(null);

  useEffect(() => {
    const prevSource = lastSourceRef.current;
    lastSourceRef.current = savedCareers;
    setDraft((prev) => syncDraft(prev, prevSource, savedCareers));
  }, [savedCareers]);

  const careersEmail = getContactInfo(siteContent).email;
  const hasUnsavedChanges = useMemo(
    () => JSON.stringify(draft) !== JSON.stringify(savedCareers),
    [draft, savedCareers]
  );

  const positions = draft.openPositions || [];

  const openAddDrawer = () => {
    setDrawerMode('add');
    setEditingIndex(null);
    setDrawerJob({
      title: '',
      department: '',
      location: '',
      applyUrl: '',
    });
    setDrawerError(null);
  };

  const openEditDrawer = (idx: number) => {
    const job = positions[idx];
    if (!job) return;
    setDrawerMode('edit');
    setEditingIndex(idx);
    setDrawerJob({ ...job });
    setDrawerError(null);
  };

  const closeDrawer = () => {
    setDrawerMode(null);
    setEditingIndex(null);
    setDrawerJob(null);
    setDrawerError(null);
  };

  const handleDrawerDone = (e: React.FormEvent) => {
    e.preventDefault();
    if (!drawerJob) return;

    const cleanTitle = drawerJob.title.trim();
    const cleanDepartment = drawerJob.department.trim();
    const cleanLocation = drawerJob.location.trim();
    const cleanUrl = (drawerJob.applyUrl || '').trim();

    if (!cleanTitle) {
      setDrawerError('Title is required.');
      return;
    }
    if (cleanUrl && !isValidHttpUrl(cleanUrl)) {
      setDrawerError('Application link must start with https:// or http://.');
      return;
    }

    const finalized: CareerJob & { type?: string } = {
      title: cleanTitle,
      department: cleanDepartment,
      location: cleanLocation,
      ...(cleanUrl ? { applyUrl: cleanUrl } : {}),
      ...(drawerJob.type?.trim() ? { type: drawerJob.type.trim() } : {}),
    };

    setDraft((prev) => {
      const nextPositions = [...(prev.openPositions || [])];
      if (drawerMode === 'add') {
        nextPositions.push(finalized);
      } else if (editingIndex !== null && editingIndex >= 0 && editingIndex < nextPositions.length) {
        nextPositions[editingIndex] = finalized;
      }
      return { ...prev, openPositions: nextPositions };
    });

    setSaveError(null);
    setLastSavedAt(null);
    closeDrawer();
  };

  const moveRow = (index: number, direction: 'up' | 'down') => {
    const target = direction === 'up' ? index - 1 : index + 1;
    if (target < 0 || target >= positions.length) return;
    setDraft((prev) => {
      const next = [...(prev.openPositions || [])];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return { ...prev, openPositions: next };
    });
    setSaveError(null);
    setLastSavedAt(null);
  };

  const deleteRow = (idx: number) => {
    const target = positions[idx];
    if (!target) return;
    if (!confirm(`Delete position "${target.title || 'Untitled position'}"?`)) return;
    setDraft((prev) => ({
      ...prev,
      openPositions: (prev.openPositions || []).filter((_, i) => i !== idx),
    }));
    setSaveError(null);
    setLastSavedAt(null);
  };

  const handleApplySharedLink = () => {
    const clean = sharedLinkInput.trim();
    if (!clean) {
      setSharedLinkError('Enter a link starting with https:// or http://.');
      return;
    }
    if (!isValidHttpUrl(clean)) {
      setSharedLinkError('Link must start with https:// or http://.');
      return;
    }
    setSharedLinkError(null);

    if (positions.length === 0) return;

    const existingLinks = positions
      .map((p) => (p.applyUrl || '').trim())
      .filter(Boolean);
    const hasDifferentLinks = existingLinks.some((u) => u !== clean);

    if (
      hasDifferentLinks &&
      !confirm('Some positions already use different links. Replace them with this link?')
    ) {
      return;
    }

    setDraft((prev) => ({
      ...prev,
      openPositions: (prev.openPositions || []).map((pos) => ({
        ...pos,
        applyUrl: clean,
      })),
    }));
    setSaveError(null);
    setLastSavedAt(null);
  };

  const handleSaveChanges = async () => {
    if (!hasUnsavedChanges || isSaving) return;

    const cleanedPositions = (draft.openPositions || []).map((pos) => {
      const url = (pos.applyUrl || '').trim();
      const next: CareerJob & { type?: string } = {
        title: pos.title.trim(),
        department: pos.department.trim(),
        location: pos.location.trim(),
        ...(url ? { applyUrl: url } : {}),
        ...((pos as CareerJob & { type?: string }).type?.trim()
          ? { type: (pos as CareerJob & { type?: string }).type?.trim() }
          : {}),
      };
      return next;
    });

    const invalidPos = cleanedPositions.find(
      (p) => p.applyUrl && !isValidHttpUrl(p.applyUrl)
    );
    if (invalidPos) {
      setSaveError(
        `Invalid application link on "${invalidPos.title || 'Untitled position'}". Links must start with https:// or http://.`
      );
      return;
    }

    const payload: SiteCareersContent = {
      noPositionsMessage: draft.noPositionsMessage,
      openPositions: cleanedPositions,
    };

    setSaveError(null);
    setIsSaving(true);
    try {
      const res = await updateSiteContent('careers', payload);
      if (!res.ok) {
        const msg = res.error || 'Could not save. Check your connection or your permissions.';
        setLastSavedAt(null);
        setSaveError(msg);
        showToast(msg, 'error');
        return;
      }
      setDraft(payload);
      setSaveError(null);
      setLastSavedAt(new Date());
      showToast('Careers saved.', 'success');
    } catch (err: any) {
      const msg = err?.message || 'Could not save. Check your connection or your permissions.';
      setLastSavedAt(null);
      setSaveError(msg);
      showToast(msg, 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const isMessageLong = (draft.noPositionsMessage || '').length > 160;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div
        className="p-4 border rounded-[12px] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
        style={{
          backgroundColor: 'var(--portal-surface)',
          borderColor: 'var(--portal-border)',
        }}
      >
        <div>
          <h3 className="text-base font-semibold" style={{ color: 'var(--portal-text)' }}>
            Careers
          </h3>
          <p className="text-xs mt-0.5" style={{ color: 'var(--portal-text-muted)' }}>
            Shown on the website at /careers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {saveError ? null : hasUnsavedChanges ? (
            <span className="text-xs font-medium" style={{ color: 'var(--p-warning)' }}>
              Unsaved changes
            </span>
          ) : lastSavedAt ? (
            <span className="text-xs tabular-nums" style={{ color: 'var(--p-status-active)' }}>
              Saved {lastSavedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
          ) : null}

          <button
            type="button"
            disabled={!hasUnsavedChanges || isSaving}
            onClick={handleSaveChanges}
            className="inline-flex items-center gap-1.5 px-4 h-9 rounded-[8px] text-xs font-medium cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            style={{
              backgroundColor: 'var(--portal-accent)',
              color: 'var(--portal-accent-contrast)',
            }}
          >
            {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
            <span>{isSaving ? 'Saving...' : 'Save changes'}</span>
          </button>
        </div>
      </div>

      {saveError && (
        <div
          role="alert"
          className="p-3 rounded-[10px] border text-xs flex items-center gap-2"
          style={{
            backgroundColor: 'var(--p-danger-soft)',
            borderColor: 'var(--p-danger-border)',
            color: 'var(--p-status-danger)',
          }}
        >
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{saveError}</span>
        </div>
      )}

      {/* When no positions are open message */}
      <div
        className="p-4 border rounded-[12px] space-y-2.5"
        style={{
          backgroundColor: 'var(--portal-surface)',
          borderColor: 'var(--portal-border)',
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="careers-empty-message"
            className="text-[14px] font-medium"
            style={{ color: 'var(--portal-text)' }}
          >
            When no positions are open
          </label>

          {isMessageLong && (
            <button
              type="button"
              onClick={() => setEmptyMsgCollapsed((prev) => !prev)}
              className="inline-flex items-center gap-1 text-xs font-medium hover:underline cursor-pointer"
              style={{ color: 'var(--portal-text-muted)' }}
            >
              <span>{emptyMsgCollapsed ? 'Expand' : 'Collapse'}</span>
              {emptyMsgCollapsed ? (
                <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>
          )}
        </div>

        {emptyMsgCollapsed && isMessageLong ? (
          <p
            className="text-sm line-clamp-1 cursor-pointer"
            style={{ color: 'var(--portal-text-secondary)' }}
            onClick={() => setEmptyMsgCollapsed(false)}
          >
            {draft.noPositionsMessage}
          </p>
        ) : (
          <textarea
            id="careers-empty-message"
            rows={2}
            value={draft.noPositionsMessage}
            onChange={(e) => {
              const val = e.target.value;
              setDraft((prev) => ({ ...prev, noPositionsMessage: val }));
              setSaveError(null);
            }}
            placeholder="Message shown when there are no open positions"
            className="w-full p-3 rounded-[8px] border text-sm leading-relaxed resize-y focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)]"
            style={{
              backgroundColor: 'var(--portal-input-bg)',
              borderColor: 'var(--portal-border)',
              color: 'var(--portal-text)',
            }}
          />
        )}
      </div>

      {/* Positions Section */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <h4 className="text-[14px] font-medium" style={{ color: 'var(--portal-text)' }}>
            Open positions ({positions.length})
          </h4>
          <button
            type="button"
            onClick={openAddDrawer}
            className="inline-flex items-center gap-1.5 px-3.5 h-8 rounded-[8px] border text-xs font-medium cursor-pointer hover:bg-[var(--p-row-hover)]"
            style={{
              backgroundColor: 'transparent',
              borderColor: 'var(--portal-border)',
              color: 'var(--portal-text)',
            }}
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Add position</span>
          </button>
        </div>

        {/* Single "Use the same application link for all positions" bar */}
        {positions.length > 0 && (
          <div
            className="p-3.5 border rounded-[12px] space-y-2"
            style={{
              backgroundColor: 'var(--portal-surface)',
              borderColor: 'var(--portal-border)',
            }}
          >
            <label
              htmlFor="careers-shared-apply-url"
              className="block text-[14px] font-medium"
              style={{ color: 'var(--portal-text)' }}
            >
              Use the same application link for all positions
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                id="careers-shared-apply-url"
                type="url"
                inputMode="url"
                value={sharedLinkInput}
                onChange={(e) => {
                  setSharedLinkInput(e.target.value);
                  if (sharedLinkError) setSharedLinkError(null);
                }}
                placeholder="https://forms.gle/..."
                className="flex-1 h-9 px-3 rounded-[8px] border text-xs font-mono focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)]"
                style={{
                  backgroundColor: 'var(--portal-input-bg)',
                  borderColor: sharedLinkError
                    ? 'var(--p-status-danger)'
                    : 'var(--portal-border)',
                  color: 'var(--portal-text)',
                }}
              />
              <button
                type="button"
                onClick={handleApplySharedLink}
                className="px-3.5 h-9 rounded-[8px] border text-xs font-medium cursor-pointer shrink-0 hover:bg-[var(--p-row-hover)]"
                style={{
                  borderColor: 'var(--portal-border)',
                  color: 'var(--portal-text)',
                }}
              >
                Apply to all
              </button>
            </div>
            {sharedLinkError && (
              <p className="text-xs" role="alert" style={{ color: 'var(--p-status-danger)' }}>
                {sharedLinkError}
              </p>
            )}
          </div>
        )}

        {/* List or Empty State */}
        {positions.length === 0 ? (
          <div
            className="p-10 border rounded-[12px] text-center space-y-3"
            style={{
              backgroundColor: 'var(--portal-surface)',
              borderColor: 'var(--portal-border)',
            }}
          >
            <Briefcase
              className="w-7 h-7 mx-auto opacity-50"
              style={{ color: 'var(--portal-text-muted)' }}
              aria-hidden="true"
            />
            <p className="text-sm font-medium" style={{ color: 'var(--portal-text-muted)' }}>
              No open positions yet.
            </p>
            <button
              type="button"
              onClick={openAddDrawer}
              className="inline-flex items-center gap-1.5 px-4 h-9 rounded-[8px] text-xs font-medium cursor-pointer"
              style={{
                backgroundColor: 'var(--portal-accent)',
                color: 'var(--portal-accent-contrast)',
              }}
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Add position</span>
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            {positions.map((pos, idx) => {
              const typedPos = pos as CareerJob & { type?: string };
              const metaParts = [
                pos.department,
                pos.location,
                typedPos.type,
              ]
                .map((s) => (s || '').trim())
                .filter(Boolean);

              return (
                <div
                  key={`${idx}-${pos.title}`}
                  className="p-3.5 border rounded-[12px] flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors hover:bg-[var(--p-row-hover)]"
                  style={{
                    backgroundColor: 'var(--portal-surface)',
                    borderColor: 'var(--portal-border)',
                  }}
                >
                  <div className="min-w-0 flex-1">
                    <div
                      className="text-sm font-semibold truncate"
                      style={{ color: 'var(--portal-text)' }}
                    >
                      {pos.title || 'Untitled position'}
                    </div>
                    <p
                      className="text-xs truncate mt-0.5"
                      style={{ color: 'var(--portal-text-muted)' }}
                    >
                      {metaParts.length > 0 ? metaParts.join(' · ') : 'No details added'}
                    </p>
                  </div>

                  <div className="flex items-center justify-end gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveRow(idx, 'up')}
                      aria-label={`Move ${pos.title || 'position'} up`}
                      title="Move up"
                      className="w-8 h-8 rounded-[8px] inline-flex items-center justify-center border cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed hover:bg-[var(--p-surface-subtle)]"
                      style={{
                        borderColor: 'var(--portal-border)',
                        color: 'var(--portal-text-secondary)',
                      }}
                    >
                      <ArrowUp className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === positions.length - 1}
                      onClick={() => moveRow(idx, 'down')}
                      aria-label={`Move ${pos.title || 'position'} down`}
                      title="Move down"
                      className="w-8 h-8 rounded-[8px] inline-flex items-center justify-center border cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed hover:bg-[var(--p-surface-subtle)]"
                      style={{
                        borderColor: 'var(--portal-border)',
                        color: 'var(--portal-text-secondary)',
                      }}
                    >
                      <ArrowDown className="w-4 h-4" aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      onClick={() => openEditDrawer(idx)}
                      className="px-3 h-8 rounded-[8px] border text-xs font-medium cursor-pointer hover:bg-[var(--p-surface-subtle)]"
                      style={{
                        borderColor: 'var(--portal-border)',
                        color: 'var(--portal-text)',
                      }}
                    >
                      Edit
                    </button>

                    <button
                      type="button"
                      onClick={() => deleteRow(idx)}
                      aria-label={`Delete ${pos.title || 'position'}`}
                      title="Delete"
                      className="dh-lead-delete-btn w-8 h-8 rounded-[8px] inline-flex items-center justify-center border cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Edit Side Panel / Mobile Bottom Sheet */}
      <PortalModal
        open={Boolean(drawerMode && drawerJob)}
        onClose={closeDrawer}
        labelledBy="career-drawer-title"
        variant="drawer"
        panelClassName="p-5 sm:p-6 flex flex-col justify-between gap-5"
      >
        {drawerJob && drawerMode && (
          <form onSubmit={handleDrawerDone} className="flex flex-col flex-1 justify-between gap-5">
            <div className="space-y-4">
              <div
                className="flex items-center justify-between gap-3 pb-3 border-b"
                style={{ borderColor: 'var(--portal-border)' }}
              >
                <h3
                  id="career-drawer-title"
                  className="text-base font-semibold"
                  style={{ color: 'var(--portal-text)' }}
                >
                  {drawerMode === 'add' ? 'Add position' : 'Edit position'}
                </h3>
                <button
                  type="button"
                  aria-label="Close"
                  onClick={closeDrawer}
                  className="p-1.5 rounded-[8px] cursor-pointer hover:bg-[var(--p-row-hover)]"
                  style={{ color: 'var(--portal-text-muted)' }}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div>
                <label
                  htmlFor="career-job-title"
                  className="block text-[14px] font-medium mb-1.5"
                  style={{ color: 'var(--portal-text)' }}
                >
                  Title
                </label>
                <input
                  id="career-job-title"
                  type="text"
                  required
                  value={drawerJob.title}
                  onChange={(e) => {
                    setDrawerJob((prev) => (prev ? { ...prev, title: e.target.value } : null));
                    if (drawerError) setDrawerError(null);
                  }}
                  placeholder="e.g. Frontend Engineer"
                  className="w-full h-10 px-3 rounded-[8px] border text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)]"
                  style={{
                    backgroundColor: 'var(--portal-input-bg)',
                    borderColor: 'var(--portal-border)',
                    color: 'var(--portal-text)',
                  }}
                />
              </div>

              <div>
                <label
                  htmlFor="career-job-department"
                  className="block text-[14px] font-medium mb-1.5"
                  style={{ color: 'var(--portal-text)' }}
                >
                  Department
                </label>
                <input
                  id="career-job-department"
                  type="text"
                  value={drawerJob.department}
                  onChange={(e) =>
                    setDrawerJob((prev) => (prev ? { ...prev, department: e.target.value } : null))
                  }
                  placeholder="e.g. Engineering"
                  className="w-full h-10 px-3 rounded-[8px] border text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)]"
                  style={{
                    backgroundColor: 'var(--portal-input-bg)',
                    borderColor: 'var(--portal-border)',
                    color: 'var(--portal-text)',
                  }}
                />
              </div>

              <div>
                <label
                  htmlFor="career-job-location"
                  className="block text-[14px] font-medium mb-1.5"
                  style={{ color: 'var(--portal-text)' }}
                >
                  Location
                </label>
                <input
                  id="career-job-location"
                  type="text"
                  value={drawerJob.location}
                  onChange={(e) =>
                    setDrawerJob((prev) => (prev ? { ...prev, location: e.target.value } : null))
                  }
                  placeholder="e.g. Remote or Lahore"
                  className="w-full h-10 px-3 rounded-[8px] border text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)]"
                  style={{
                    backgroundColor: 'var(--portal-input-bg)',
                    borderColor: 'var(--portal-border)',
                    color: 'var(--portal-text)',
                  }}
                />
              </div>

              {typeof drawerJob.type === 'string' && (
                <div>
                  <label
                    htmlFor="career-job-type"
                    className="block text-[14px] font-medium mb-1.5"
                    style={{ color: 'var(--portal-text)' }}
                  >
                    Type
                  </label>
                  <input
                    id="career-job-type"
                    type="text"
                    value={drawerJob.type}
                    onChange={(e) =>
                      setDrawerJob((prev) => (prev ? { ...prev, type: e.target.value } : null))
                    }
                    placeholder="e.g. Full-time"
                    className="w-full h-10 px-3 rounded-[8px] border text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)]"
                    style={{
                      backgroundColor: 'var(--portal-input-bg)',
                      borderColor: 'var(--portal-border)',
                      color: 'var(--portal-text)',
                    }}
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="career-job-apply-url"
                  className="block text-[14px] font-medium mb-1.5"
                  style={{ color: 'var(--portal-text)' }}
                >
                  Application link
                </label>
                <input
                  id="career-job-apply-url"
                  type="url"
                  inputMode="url"
                  value={drawerJob.applyUrl || ''}
                  onChange={(e) => {
                    setDrawerJob((prev) => (prev ? { ...prev, applyUrl: e.target.value } : null));
                    if (drawerError) setDrawerError(null);
                  }}
                  placeholder="https://forms.gle/..."
                  className="w-full h-10 px-3 rounded-[8px] border text-xs font-mono focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)]"
                  style={{
                    backgroundColor: 'var(--portal-input-bg)',
                    borderColor: 'var(--portal-border)',
                    color: 'var(--portal-text)',
                  }}
                />
                <p className="text-xs mt-1.5" style={{ color: 'var(--portal-text-muted)' }}>
                  If blank, clicking Apply opens an email to {careersEmail}.
                </p>
              </div>

              {drawerError && (
                <p className="text-xs" role="alert" style={{ color: 'var(--p-status-danger)' }}>
                  {drawerError}
                </p>
              )}
            </div>

            <div
              className="flex items-center justify-end gap-2 pt-3 border-t"
              style={{ borderColor: 'var(--portal-border)' }}
            >
              <button
                type="button"
                onClick={closeDrawer}
                className="px-4 h-9 rounded-[8px] border text-xs font-medium cursor-pointer hover:bg-[var(--p-row-hover)]"
                style={{
                  borderColor: 'var(--portal-border)',
                  color: 'var(--portal-text-secondary)',
                }}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 h-9 rounded-[8px] text-xs font-medium cursor-pointer"
                style={{
                  backgroundColor: 'var(--portal-accent)',
                  color: 'var(--portal-accent-contrast)',
                }}
              >
                Done
              </button>
            </div>
          </form>
        )}
      </PortalModal>
    </div>
  );
};
