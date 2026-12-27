import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Loader2,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { SiteContent, SiteTestimonial } from '../../types';
import type { SaveSiteContentResult } from '../../lib/dbService';
import { PortalModal } from './ui';
import { syncDraft } from './draftSync';

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;
const QUOTE_MAX = 500;

export interface TestimonialsContentTabProps {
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
  uploadAssetSafely: (
    file: File,
    folder?: string,
    options?: { allowBase64Fallback?: boolean }
  ) => Promise<string | null>;
}

function getInitials(name: string): string {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function isValidAvatarInput(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('data:image/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

const TestimonialAvatar: React.FC<{
  name: string;
  src?: string;
  sizeClassName?: string;
}> = ({ name, src, sizeClassName = 'w-10 h-10' }) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const cleanSrc = (src || '').trim();
  const showImage = Boolean(cleanSrc && !failed && isValidAvatarInput(cleanSrc));

  return (
    <span
      className={`${sizeClassName} rounded-full border inline-flex items-center justify-center text-xs font-semibold shrink-0 overflow-hidden`}
      style={{
        backgroundColor: 'var(--p-surface-subtle)',
        borderColor: 'var(--portal-border)',
        color: 'var(--portal-text-secondary)',
      }}
    >
      {showImage ? (
        <img
          src={cleanSrc}
          alt={name || 'Client photo'}
          className="w-full h-full object-cover"
          onError={() => setFailed(true)}
        />
      ) : (
        getInitials(name)
      )}
    </span>
  );
};

export const TestimonialsContentTab: React.FC<TestimonialsContentTabProps> = ({
  siteContent,
  updateSiteContent,
  showToast,
  uploadAssetSafely,
}) => {
  const savedList: SiteTestimonial[] = siteContent.testimonials || [];
  const lastSourceRef = useRef<SiteTestimonial[]>(savedList);
  const [draftList, setDraftList] = useState<SiteTestimonial[]>(savedList);
  const [isSaving, setIsSaving] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Side drawer state
  const [drawerMode, setDrawerMode] = useState<'add' | 'edit' | null>(null);
  const [drawerItem, setDrawerItem] = useState<SiteTestimonial | null>(null);
  const [photoSourceType, setPhotoSourceType] = useState<'upload' | 'url'>('upload');
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [drawerError, setDrawerError] = useState<string | null>(null);

  useEffect(() => {
    const prevSource = lastSourceRef.current;
    const nextSource = siteContent.testimonials || [];
    lastSourceRef.current = nextSource;
    setDraftList((prev) => syncDraft(prev, prevSource, nextSource));
  }, [siteContent.testimonials]);

  const hasUnsavedChanges = JSON.stringify(draftList) !== JSON.stringify(savedList);

  const openAddDrawer = () => {
    setDrawerMode('add');
    setDrawerItem({
      id: `t-${Date.now()}`,
      name: '',
      role: '',
      company: '',
      quote: '',
      avatarUrl: '',
      rating: 5,
    });
    setPhotoSourceType('upload');
    setPhotoError(null);
    setDrawerError(null);
  };

  const openEditDrawer = (item: SiteTestimonial) => {
    setDrawerMode('edit');
    setDrawerItem({ ...item });
    setPhotoSourceType(item.avatarUrl?.trim() ? 'url' : 'upload');
    setPhotoError(null);
    setDrawerError(null);
  };

  const closeDrawer = () => {
    if (isUploadingPhoto) return;
    setDrawerMode(null);
    setDrawerItem(null);
    setPhotoError(null);
    setDrawerError(null);
  };

  const handlePhotoUpload = async (file: File) => {
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setPhotoError('Invalid format. Accepted: JPG, PNG, and WebP only.');
      return;
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      setPhotoError(`File exceeds 5 MB limit (${(file.size / (1024 * 1024)).toFixed(1)} MB).`);
      return;
    }
    setPhotoError(null);
    setIsUploadingPhoto(true);
    try {
      const uploadedUrl = await uploadAssetSafely(file, 'testimonials', {
        allowBase64Fallback: false,
      });
      if (!uploadedUrl) {
        setPhotoError('Upload failed. Please try again.');
        return;
      }
      setDrawerItem((prev) => (prev ? { ...prev, avatarUrl: uploadedUrl } : null));
    } catch {
      setPhotoError('Upload failed. Please try again.');
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  const handleDrawerDone = (e: React.FormEvent) => {
    e.preventDefault();
    if (!drawerItem || isUploadingPhoto) return;

    const cleanName = drawerItem.name.trim();
    const cleanQuote = drawerItem.quote.trim();
    const cleanUrl = (drawerItem.avatarUrl || '').trim();

    if (!cleanName) {
      setDrawerError('Name is required.');
      return;
    }
    if (!cleanQuote) {
      setDrawerError('Quote is required.');
      return;
    }
    if (drawerItem.quote.length > QUOTE_MAX) {
      setDrawerError(`Quote must be ${QUOTE_MAX} characters or less.`);
      return;
    }
    if (cleanUrl && !isValidAvatarInput(cleanUrl)) {
      setDrawerError('Photo link must start with https:// or http://.');
      return;
    }

    const finalized: SiteTestimonial = {
      id: drawerItem.id,
      name: cleanName,
      role: drawerItem.role.trim(),
      company: drawerItem.company.trim(),
      quote: cleanQuote,
      avatarUrl: cleanUrl,
      rating: drawerItem.rating ?? 5,
    };

    if (drawerMode === 'add') {
      setDraftList((prev) => [...prev, finalized]);
    } else {
      setDraftList((prev) =>
        prev.map((item) => (item.id === finalized.id ? finalized : item))
      );
    }

    setSaveError(null);
    setLastSavedAt(null);
    closeDrawer();
  };

  const moveRow = (index: number, direction: 'up' | 'down') => {
    const target = direction === 'up' ? index - 1 : index + 1;
    if (target < 0 || target >= draftList.length) return;
    setDraftList((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
    setSaveError(null);
    setLastSavedAt(null);
  };

  const deleteRow = (item: SiteTestimonial) => {
    if (!confirm(`Delete testimonial from ${item.name || 'this client'}?`)) return;
    setDraftList((prev) => prev.filter((row) => row.id !== item.id));
    setSaveError(null);
    setLastSavedAt(null);
  };

  const handleSaveChanges = async () => {
    if (!hasUnsavedChanges || isSaving) return;
    setSaveError(null);
    setIsSaving(true);
    try {
      const res = await updateSiteContent('testimonials', draftList);
      if (!res.ok) {
        const msg = res.error || 'Could not save. Check your connection or your permissions.';
        setLastSavedAt(null);
        setSaveError(msg);
        showToast(msg, 'error');
        return;
      }
      setSaveError(null);
      setLastSavedAt(new Date());
      showToast('Testimonials saved.', 'success');
    } catch (err: any) {
      const msg = err?.message || 'Could not save. Check your connection or your permissions.';
      setLastSavedAt(null);
      setSaveError(msg);
      showToast(msg, 'error');
    } finally {
      setIsSaving(false);
    }
  };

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
            Testimonials
          </h3>
          <p className="text-xs mt-0.5" style={{ color: 'var(--portal-text-muted)' }}>
            Shown on the website.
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
            onClick={openAddDrawer}
            className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-[8px] border text-xs font-medium cursor-pointer hover:bg-[var(--p-row-hover)]"
            style={{
              backgroundColor: 'transparent',
              borderColor: 'var(--portal-border)',
              color: 'var(--portal-text)',
            }}
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Add testimonial</span>
          </button>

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

      {/* List or Empty State */}
      {draftList.length === 0 ? (
        <div
          className="p-10 border rounded-[12px] text-center space-y-3"
          style={{
            backgroundColor: 'var(--portal-surface)',
            borderColor: 'var(--portal-border)',
          }}
        >
          <p className="text-sm font-medium" style={{ color: 'var(--portal-text-muted)' }}>
            No testimonials yet.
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
            <span>Add testimonial</span>
          </button>
        </div>
      ) : (
        <div className="space-y-2.5">
          {draftList.map((item, idx) => {
            const roleCompany = [item.role, item.company]
              .map((s) => (s || '').trim())
              .filter(Boolean)
              .join(' · ');

            return (
              <div
                key={item.id}
                className="p-3.5 border rounded-[12px] flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors hover:bg-[var(--p-row-hover)]"
                style={{
                  backgroundColor: 'var(--portal-surface)',
                  borderColor: 'var(--portal-border)',
                }}
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <TestimonialAvatar name={item.name} src={item.avatarUrl} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <span
                        className="text-sm font-semibold truncate"
                        style={{ color: 'var(--portal-text)' }}
                      >
                        {item.name}
                      </span>
                      {roleCompany && (
                        <span
                          className="text-xs truncate"
                          style={{ color: 'var(--portal-text-muted)' }}
                        >
                          {roleCompany}
                        </span>
                      )}
                    </div>
                    <p
                      className="text-xs line-clamp-1 mt-0.5"
                      style={{ color: 'var(--portal-text-secondary)' }}
                    >
                      {item.quote}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveRow(idx, 'up')}
                    aria-label={`Move ${item.name} up`}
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
                    disabled={idx === draftList.length - 1}
                    onClick={() => moveRow(idx, 'down')}
                    aria-label={`Move ${item.name} down`}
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
                    onClick={() => openEditDrawer(item)}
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
                    onClick={() => deleteRow(item)}
                    aria-label={`Delete testimonial from ${item.name}`}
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

      {/* Side Panel (Desktop) / Bottom Sheet (Mobile) */}
      <PortalModal
        open={Boolean(drawerMode && drawerItem)}
        onClose={closeDrawer}
        labelledBy="testimonial-drawer-title"
        variant="drawer"
        panelClassName="p-5 sm:p-6 flex flex-col justify-between gap-5"
      >
        {drawerItem && drawerMode && (
          <form onSubmit={handleDrawerDone} className="flex flex-col flex-1 justify-between gap-5">
            <div className="space-y-4">
              <div
                className="flex items-center justify-between gap-3 pb-3 border-b"
                style={{ borderColor: 'var(--portal-border)' }}
              >
                <h3
                  id="testimonial-drawer-title"
                  className="text-base font-semibold"
                  style={{ color: 'var(--portal-text)' }}
                >
                  {drawerMode === 'add' ? 'Add testimonial' : 'Edit testimonial'}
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
                  htmlFor="testimonial-name"
                  className="block text-[13px] font-medium mb-1.5"
                  style={{ color: 'var(--portal-text)' }}
                >
                  Name
                </label>
                <input
                  id="testimonial-name"
                  type="text"
                  required
                  value={drawerItem.name}
                  onChange={(e) => {
                    setDrawerItem((prev) => (prev ? { ...prev, name: e.target.value } : null));
                    if (drawerError) setDrawerError(null);
                  }}
                  placeholder="e.g. Sarah Jenkins"
                  className="w-full h-10 px-3 rounded-[8px] border text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)]"
                  style={{
                    backgroundColor: 'var(--portal-input-bg)',
                    borderColor: 'var(--portal-border)',
                    color: 'var(--portal-text)',
                  }}
                />
              </div>

              <div className="space-y-1.5">
                <span className="block text-[13px] font-medium" style={{ color: 'var(--portal-text)' }}>
                  Role and company
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    aria-label="Role"
                    value={drawerItem.role}
                    onChange={(e) =>
                      setDrawerItem((prev) => (prev ? { ...prev, role: e.target.value } : null))
                    }
                    placeholder="Role (e.g. Director)"
                    className="w-full h-10 px-3 rounded-[8px] border text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)]"
                    style={{
                      backgroundColor: 'var(--portal-input-bg)',
                      borderColor: 'var(--portal-border)',
                      color: 'var(--portal-text)',
                    }}
                  />
                  <input
                    type="text"
                    aria-label="Company"
                    value={drawerItem.company}
                    onChange={(e) =>
                      setDrawerItem((prev) => (prev ? { ...prev, company: e.target.value } : null))
                    }
                    placeholder="Company"
                    className="w-full h-10 px-3 rounded-[8px] border text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)]"
                    style={{
                      backgroundColor: 'var(--portal-input-bg)',
                      borderColor: 'var(--portal-border)',
                      color: 'var(--portal-text)',
                    }}
                  />
                </div>
              </div>

              {/* Photo with Work upload reuse + URL fallback & live preview */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-medium" style={{ color: 'var(--portal-text)' }}>
                    Photo
                  </span>
                  <div
                    className="inline-flex items-center p-0.5 rounded-full border"
                    role="group"
                    aria-label="Photo source"
                    style={{
                      backgroundColor: 'var(--p-surface-subtle)',
                      borderColor: 'var(--portal-border)',
                    }}
                  >
                    <button
                      type="button"
                      aria-pressed={photoSourceType === 'upload'}
                      onClick={() => {
                        setPhotoSourceType('upload');
                        setPhotoError(null);
                      }}
                      className="px-3 py-1 rounded-full text-xs font-medium cursor-pointer transition-colors"
                      style={{
                        backgroundColor:
                          photoSourceType === 'upload' ? 'var(--portal-accent)' : 'transparent',
                        color:
                          photoSourceType === 'upload'
                            ? 'var(--portal-accent-contrast)'
                            : 'var(--portal-text-secondary)',
                      }}
                    >
                      Upload file
                    </button>
                    <button
                      type="button"
                      aria-pressed={photoSourceType === 'url'}
                      onClick={() => {
                        setPhotoSourceType('url');
                        setPhotoError(null);
                      }}
                      className="px-3 py-1 rounded-full text-xs font-medium cursor-pointer transition-colors"
                      style={{
                        backgroundColor:
                          photoSourceType === 'url' ? 'var(--portal-accent)' : 'transparent',
                        color:
                          photoSourceType === 'url'
                            ? 'var(--portal-accent-contrast)'
                            : 'var(--portal-text-secondary)',
                      }}
                    >
                      Link
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <TestimonialAvatar
                    name={drawerItem.name}
                    src={drawerItem.avatarUrl}
                    sizeClassName="w-12 h-12"
                  />

                  <div className="flex-1 min-w-0">
                    {photoSourceType === 'upload' ? (
                      <label
                        className="flex items-center justify-center gap-2 h-10 px-3 rounded-[8px] border border-dashed text-xs font-medium cursor-pointer hover:bg-[var(--p-row-hover)]"
                        style={{
                          backgroundColor: 'var(--portal-input-bg)',
                          borderColor: 'var(--portal-border-strong)',
                          color: 'var(--portal-text)',
                        }}
                      >
                        {isUploadingPhoto ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                            <span>Uploading...</span>
                          </>
                        ) : (
                          <>
                            <Upload className="w-4 h-4" aria-hidden="true" />
                            <span>Choose image (JPG, PNG, WebP)</span>
                          </>
                        )}
                        <input
                          type="file"
                          accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                          disabled={isUploadingPhoto}
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) void handlePhotoUpload(f);
                          }}
                          className="hidden"
                        />
                      </label>
                    ) : (
                      <input
                        type="url"
                        value={drawerItem.avatarUrl}
                        onChange={(e) => {
                          setDrawerItem((prev) =>
                            prev ? { ...prev, avatarUrl: e.target.value } : null
                          );
                          if (drawerError) setDrawerError(null);
                        }}
                        placeholder="https://..."
                        aria-label="Photo URL"
                        className="w-full h-10 px-3 rounded-[8px] border text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)]"
                        style={{
                          backgroundColor: 'var(--portal-input-bg)',
                          borderColor: 'var(--portal-border)',
                          color: 'var(--portal-text)',
                        }}
                      />
                    )}
                  </div>

                  {drawerItem.avatarUrl?.trim() && (
                    <button
                      type="button"
                      onClick={() =>
                        setDrawerItem((prev) => (prev ? { ...prev, avatarUrl: '' } : null))
                      }
                      aria-label="Clear photo"
                      className="text-xs font-medium hover:underline cursor-pointer shrink-0"
                      style={{ color: 'var(--portal-text-muted)' }}
                    >
                      Remove
                    </button>
                  )}
                </div>

                {photoError && (
                  <p className="text-xs" role="alert" style={{ color: 'var(--p-status-danger)' }}>
                    {photoError}
                  </p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label
                    htmlFor="testimonial-quote"
                    className="block text-[13px] font-medium"
                    style={{ color: 'var(--portal-text)' }}
                  >
                    Quote
                  </label>
                  <span
                    className="text-xs tabular-nums"
                    style={{
                      color:
                        drawerItem.quote.length > QUOTE_MAX
                          ? 'var(--p-status-danger)'
                          : 'var(--portal-text-muted)',
                    }}
                  >
                    {drawerItem.quote.length} / {QUOTE_MAX}
                  </span>
                </div>
                <textarea
                  id="testimonial-quote"
                  rows={4}
                  required
                  value={drawerItem.quote}
                  onChange={(e) => {
                    setDrawerItem((prev) => (prev ? { ...prev, quote: e.target.value } : null));
                    if (drawerError) setDrawerError(null);
                  }}
                  placeholder="What did the client share about working with DigiHust?"
                  className="w-full p-3 rounded-[8px] border text-sm leading-relaxed resize-y focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)]"
                  style={{
                    backgroundColor: 'var(--portal-input-bg)',
                    borderColor: 'var(--portal-border)',
                    color: 'var(--portal-text)',
                  }}
                />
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
                disabled={isUploadingPhoto}
                onClick={closeDrawer}
                className="px-4 h-9 rounded-[8px] border text-xs font-medium cursor-pointer hover:bg-[var(--p-row-hover)] disabled:opacity-50"
                style={{
                  borderColor: 'var(--portal-border)',
                  color: 'var(--portal-text-secondary)',
                }}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isUploadingPhoto}
                className="px-4 h-9 rounded-[8px] text-xs font-medium cursor-pointer disabled:opacity-50"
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
