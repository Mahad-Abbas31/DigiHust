import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, Loader2, RotateCcw, Upload } from 'lucide-react';
import type { SiteContactContent, SiteContent } from '../../types';
import type { SaveSiteContentResult } from '../../lib/dbService';
import { DEFAULT_SITE_CONTENT } from '../../services/mockData';
import { compressAvatarFile } from '../../lib/utils';
import { dbService } from '../../lib/dbService';
import { syncDraft } from './draftSync';

const EMAIL_RE = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
const PHONE_RE = /^\+?[\d\s().-]+$/;

export interface ContactContentTabProps {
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

function getResolvedIllustration(content?: SiteContent | null): string {
  if (!content) return '/contact-illustration.png';
  return (
    (content.customImages?.contactFormImage &&
    content.customImages.contactFormImage !== '/contact-illustration.png'
      ? content.customImages.contactFormImage
      : null) ||
    (content.contact?.illustrationUrl &&
    content.contact.illustrationUrl !== '/contact-illustration.png'
      ? content.contact.illustrationUrl
      : null) ||
    (content.contact?.formImageUrl &&
    content.contact.formImageUrl !== '/contact-illustration.png'
      ? content.contact.formImageUrl
      : null) ||
    (content.contactIllustrationUrl &&
    content.contactIllustrationUrl !== '/contact-illustration.png'
      ? content.contactIllustrationUrl
      : null) ||
    content.customImages?.contactFormImage ||
    content.contact?.illustrationUrl ||
    content.contactIllustrationUrl ||
    '/contact-illustration.png'
  );
}

function buildContactSource(content: SiteContent): SiteContactContent {
  const base = content.contact || DEFAULT_SITE_CONTENT.contact;
  const ill = getResolvedIllustration(content);
  return {
    email: base.email || '',
    phone: base.phone || '',
    whatsapp: base.whatsapp || '',
    address: base.address || '',
    calendlyUrl: base.calendlyUrl || '',
    linkedin: base.linkedin || '',
    github: base.github || '',
    facebook: base.facebook || '',
    twitter: base.twitter || '',
    instagram: base.instagram || '',
    threads: base.threads || '',
    illustrationUrl: base.illustrationUrl || ill,
    formImageUrl: base.formImageUrl || ill,
  };
}

function validateEmailValue(raw?: string): string | null {
  const trimmed = (raw || '').trim();
  if (!trimmed) return null;
  return EMAIL_RE.test(trimmed) ? null : 'Enter a valid email address.';
}

function validatePhoneValue(raw?: string): string | null {
  const trimmed = (raw || '').trim();
  if (!trimmed) return null;
  if (!PHONE_RE.test(trimmed)) {
    return 'Use optional leading + and digits only.';
  }
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length < 8 || digits.length > 15) {
    return 'Enter 8 to 15 digits.';
  }
  return null;
}

function validateHttpUrlValue(raw?: string): string | null {
  const trimmed = (raw || '').trim();
  if (!trimmed) return null;
  if (!/^https?:\/\//i.test(trimmed)) {
    return 'URL must start with https:// or http://.';
  }
  try {
    const parsed = new URL(trimmed);
    if ((parsed.protocol === 'http:' || parsed.protocol === 'https:') && parsed.hostname) {
      return null;
    }
  } catch {
    return 'Enter a valid https:// or http:// URL.';
  }
  return 'Enter a valid https:// or http:// URL.';
}

function validateImageUrlValue(raw?: string): string | null {
  const trimmed = (raw || '').trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/') || trimmed.startsWith('data:image/')) return null;
  return validateHttpUrlValue(trimmed);
}

export const ContactContentTab: React.FC<ContactContentTabProps> = ({
  siteContent,
  updateSiteContent,
  showToast,
}) => {
  const savedSource = useMemo(() => buildContactSource(siteContent), [siteContent]);
  const lastSourceRef = useRef<SiteContactContent>(savedSource);
  const [draft, setDraft] = useState<SiteContactContent>(savedSource);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    const prevSource = lastSourceRef.current;
    lastSourceRef.current = savedSource;
    setDraft((prev) => syncDraft(prev, prevSource, savedSource));
  }, [savedSource]);

  const errors = useMemo(
    () => ({
      email: validateEmailValue(draft.email),
      phone: validatePhoneValue(draft.phone),
      whatsapp: validatePhoneValue(draft.whatsapp),
      linkedin: validateHttpUrlValue(draft.linkedin),
      github: validateHttpUrlValue(draft.github),
      facebook: validateHttpUrlValue(draft.facebook),
      twitter: validateHttpUrlValue(draft.twitter),
      instagram: validateHttpUrlValue(draft.instagram),
      threads: validateHttpUrlValue(draft.threads),
      illustrationUrl: validateImageUrlValue(draft.illustrationUrl || draft.formImageUrl),
    }),
    [draft]
  );

  const hasValidationErrors = Object.values(errors).some(Boolean);
  const hasUnsavedChanges = useMemo(
    () => JSON.stringify(draft) !== JSON.stringify(savedSource),
    [draft, savedSource]
  );

  const updateField = (patch: Partial<SiteContactContent>) => {
    setDraft((prev) => ({ ...prev, ...patch }));
    if (saveError) setSaveError(null);
  };

  const handleSaveChanges = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasUnsavedChanges || hasValidationErrors || isSaving) return;

    const illUrl =
      (draft.illustrationUrl || '').trim() ||
      (draft.formImageUrl || '').trim() ||
      getResolvedIllustration(siteContent);

    const updatedContact: SiteContactContent = {
      ...draft,
      email: (draft.email || '').trim(),
      phone: (draft.phone || '').trim(),
      whatsapp: (draft.whatsapp || '').trim(),
      address: (draft.address || '').trim(),
      linkedin: (draft.linkedin || '').trim(),
      github: (draft.github || '').trim(),
      facebook: (draft.facebook || '').trim(),
      twitter: (draft.twitter || '').trim(),
      instagram: (draft.instagram || '').trim(),
      threads: (draft.threads || '').trim(),
      illustrationUrl: illUrl,
      formImageUrl: illUrl,
    };

    const updatedCustomImages = {
      ...(siteContent.customImages || {}),
      contactFormImage: illUrl,
    };

    setSaveError(null);
    setIsSaving(true);
    try {
      const res = await updateSiteContent({
        contact: updatedContact,
        contactIllustrationUrl: illUrl,
        customImages: updatedCustomImages,
      } as any);
      if (!res.ok) {
        const msg = res.error || 'Could not save. Check your connection or your permissions.';
        setLastSavedAt(null);
        setSaveError(msg);
        showToast(msg, 'error');
        return;
      }
      setDraft(updatedContact);
      setSaveError(null);
      setLastSavedAt(new Date());
      showToast('Contact info saved.', 'success');
    } catch (err: any) {
      const msg = err?.message || 'Could not save. Check your connection or your permissions.';
      setLastSavedAt(null);
      setSaveError(msg);
      showToast(msg, 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingImage(true);
    try {
      let finalUrl: string | null = null;
      try {
        finalUrl = await dbService.uploadSiteAsset(file, 'contact');
      } catch {
        // Fallback handled below
      }
      if (!finalUrl) {
        finalUrl = await compressAvatarFile(file, 900, 0.85);
      }
      if (!finalUrl) {
        showToast('Failed to process image file.', 'error');
        return;
      }

      const updatedContact: SiteContactContent = {
        ...draft,
        illustrationUrl: finalUrl,
        formImageUrl: finalUrl,
      };
      const updatedCustomImages = {
        ...(siteContent.customImages || {}),
        contactFormImage: finalUrl,
      };
      setDraft(updatedContact);

      const res = await updateSiteContent({
        contact: updatedContact,
        contactIllustrationUrl: finalUrl,
        customImages: updatedCustomImages,
      } as any);
      if (res.ok) {
        setLastSavedAt(new Date());
        setSaveError(null);
        showToast('Contact page image updated.', 'success');
      } else {
        const msg = res.error || 'Could not save. Check your connection or your permissions.';
        setSaveError(msg);
        showToast(msg, 'error');
      }
    } catch {
      showToast('Error uploading image.', 'error');
    } finally {
      setIsUploadingImage(false);
      e.target.value = '';
    }
  };

  const handleResetIllustration = async () => {
    const defaultUrl = '/contact-illustration.png';
    const updatedContact: SiteContactContent = {
      ...draft,
      illustrationUrl: defaultUrl,
      formImageUrl: defaultUrl,
    };
    const updatedCustomImages = {
      ...(siteContent.customImages || {}),
      contactFormImage: defaultUrl,
    };
    setDraft(updatedContact);
    setIsSaving(true);
    setSaveError(null);
    try {
      const res = await updateSiteContent({
        contact: updatedContact,
        contactIllustrationUrl: defaultUrl,
        customImages: updatedCustomImages,
      } as any);
      if (res.ok) {
        setLastSavedAt(new Date());
        showToast('Reset to default contact image.', 'success');
      } else {
        const msg = res.error || 'Could not save. Check your connection or your permissions.';
        setSaveError(msg);
        showToast(msg, 'error');
      }
    } finally {
      setIsSaving(false);
    }
  };

  const currentIllustration =
    (draft.illustrationUrl || '').trim() ||
    (draft.formImageUrl || '').trim() ||
    getResolvedIllustration(siteContent);

  const isCustomIllustration = currentIllustration !== '/contact-illustration.png';

  const inputClass =
    'w-full h-10 px-3 rounded-[8px] border text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)]';

  return (
    <form onSubmit={handleSaveChanges} className="space-y-4">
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
            Contact info
          </h3>
          <p className="text-xs mt-0.5" style={{ color: 'var(--portal-text-muted)' }}>
            Shown on the website, footer, and contact page.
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
            type="submit"
            disabled={!hasUnsavedChanges || hasValidationErrors || isSaving}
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

      {/* Section 1: Contact */}
      <section
        className="p-5 border rounded-[12px] space-y-4"
        style={{
          backgroundColor: 'var(--portal-surface)',
          borderColor: 'var(--portal-border)',
        }}
      >
        <h4 className="text-sm font-semibold" style={{ color: 'var(--portal-text)' }}>
          Contact
        </h4>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="contact-email"
              className="block text-[14px] font-medium mb-1.5"
              style={{ color: 'var(--portal-text)' }}
            >
              Email
            </label>
            <input
              id="contact-email"
              type="email"
              value={draft.email || ''}
              onChange={(e) => updateField({ email: e.target.value })}
              placeholder="digihust@gmail.com"
              className={inputClass}
              style={{
                backgroundColor: 'var(--portal-input-bg)',
                borderColor: errors.email ? 'var(--p-status-danger)' : 'var(--portal-border)',
                color: 'var(--portal-text)',
              }}
            />
            {errors.email && (
              <p className="text-xs mt-1" role="alert" style={{ color: 'var(--p-status-danger)' }}>
                {errors.email}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="contact-phone"
              className="block text-[14px] font-medium mb-1.5"
              style={{ color: 'var(--portal-text)' }}
            >
              Phone
            </label>
            <input
              id="contact-phone"
              type="text"
              value={draft.phone || ''}
              onChange={(e) => updateField({ phone: e.target.value })}
              placeholder="+92 322 6806396"
              className={inputClass}
              style={{
                backgroundColor: 'var(--portal-input-bg)',
                borderColor: errors.phone ? 'var(--p-status-danger)' : 'var(--portal-border)',
                color: 'var(--portal-text)',
              }}
            />
            {errors.phone && (
              <p className="text-xs mt-1" role="alert" style={{ color: 'var(--p-status-danger)' }}>
                {errors.phone}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="contact-whatsapp"
              className="block text-[14px] font-medium mb-1.5"
              style={{ color: 'var(--portal-text)' }}
            >
              WhatsApp
            </label>
            <input
              id="contact-whatsapp"
              type="text"
              value={draft.whatsapp || ''}
              onChange={(e) => updateField({ whatsapp: e.target.value })}
              placeholder="+92 300 1234567"
              className={inputClass}
              style={{
                backgroundColor: 'var(--portal-input-bg)',
                borderColor: errors.whatsapp ? 'var(--p-status-danger)' : 'var(--portal-border)',
                color: 'var(--portal-text)',
              }}
            />
            {errors.whatsapp && (
              <p className="text-xs mt-1" role="alert" style={{ color: 'var(--p-status-danger)' }}>
                {errors.whatsapp}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="contact-address"
              className="block text-[14px] font-medium mb-1.5"
              style={{ color: 'var(--portal-text)' }}
            >
              Address
            </label>
            <input
              id="contact-address"
              type="text"
              value={draft.address || ''}
              onChange={(e) => updateField({ address: e.target.value })}
              placeholder="Islamabad, Pakistan"
              className={inputClass}
              style={{
                backgroundColor: 'var(--portal-input-bg)',
                borderColor: 'var(--portal-border)',
                color: 'var(--portal-text)',
              }}
            />
          </div>
        </div>
      </section>

      {/* Section 2: Social links */}
      <section
        className="p-5 border rounded-[12px] space-y-4"
        style={{
          backgroundColor: 'var(--portal-surface)',
          borderColor: 'var(--portal-border)',
        }}
      >
        <h4 className="text-sm font-semibold" style={{ color: 'var(--portal-text)' }}>
          Social links
        </h4>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {[
            {
              id: 'contact-linkedin',
              key: 'linkedin' as const,
              label: 'LinkedIn',
              placeholder: 'https://www.linkedin.com/company/digihust/',
              error: errors.linkedin,
            },
            {
              id: 'contact-github',
              key: 'github' as const,
              label: 'GitHub',
              placeholder: 'https://github.com/DigiHust-Official',
              error: errors.github,
            },
            {
              id: 'contact-facebook',
              key: 'facebook' as const,
              label: 'Facebook',
              placeholder: 'https://www.facebook.com/digihust.tech',
              error: errors.facebook,
            },
            {
              id: 'contact-twitter',
              key: 'twitter' as const,
              label: 'X',
              placeholder: 'https://x.com/DigiHust',
              error: errors.twitter,
            },
            {
              id: 'contact-instagram',
              key: 'instagram' as const,
              label: 'Instagram',
              placeholder: 'https://www.instagram.com/digi_hust/',
              error: errors.instagram,
            },
            {
              id: 'contact-threads',
              key: 'threads' as const,
              label: 'Threads',
              placeholder: 'https://www.threads.com/@digi_hust',
              error: errors.threads,
            },
          ].map((field) => (
            <div key={field.id}>
              <label
                htmlFor={field.id}
                className="block text-[14px] font-medium mb-1.5"
                style={{ color: 'var(--portal-text)' }}
              >
                {field.label}
              </label>
              <input
                id={field.id}
                type="url"
                inputMode="url"
                value={draft[field.key] || ''}
                onChange={(e) => updateField({ [field.key]: e.target.value })}
                placeholder={field.placeholder}
                className={inputClass}
                style={{
                  backgroundColor: 'var(--portal-input-bg)',
                  borderColor: field.error ? 'var(--p-status-danger)' : 'var(--portal-border)',
                  color: 'var(--portal-text)',
                }}
              />
              {field.error && (
                <p className="text-xs mt-1" role="alert" style={{ color: 'var(--p-status-danger)' }}>
                  {field.error}
                </p>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Section 3: Contact page image */}
      <section
        className="p-5 border rounded-[12px] space-y-4"
        style={{
          backgroundColor: 'var(--portal-surface)',
          borderColor: 'var(--portal-border)',
        }}
      >
        <h4 className="text-sm font-semibold" style={{ color: 'var(--portal-text)' }}>
          Contact page image
        </h4>

        <div className="flex flex-col sm:flex-row items-start gap-5">
          <div
            className="w-32 aspect-[3/4] rounded-[8px] border overflow-hidden shrink-0"
            style={{
              backgroundColor: 'var(--p-surface-subtle)',
              borderColor: 'var(--portal-border)',
            }}
          >
            <img
              src={currentIllustration}
              alt="Contact page preview"
              className="w-full h-full object-cover"
              onError={(e) => {
                (e.target as HTMLImageElement).src = '/contact-illustration.png';
              }}
            />
          </div>

          <div className="flex-1 min-w-0 w-full space-y-3">
            <div>
              <label
                htmlFor="contact-page-image-url"
                className="block text-[14px] font-medium mb-1.5"
                style={{ color: 'var(--portal-text)' }}
              >
                Image URL
              </label>
              <input
                id="contact-page-image-url"
                type="text"
                value={draft.illustrationUrl || draft.formImageUrl || ''}
                onChange={(e) =>
                  updateField({
                    illustrationUrl: e.target.value,
                    formImageUrl: e.target.value,
                  })
                }
                placeholder="/contact-illustration.png or https://..."
                className={`${inputClass} font-mono text-xs`}
                style={{
                  backgroundColor: 'var(--portal-input-bg)',
                  borderColor: errors.illustrationUrl
                    ? 'var(--p-status-danger)'
                    : 'var(--portal-border)',
                  color: 'var(--portal-text)',
                }}
              />
              {errors.illustrationUrl && (
                <p className="text-xs mt-1" role="alert" style={{ color: 'var(--p-status-danger)' }}>
                  {errors.illustrationUrl}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <label
                className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-[8px] border text-xs font-medium cursor-pointer hover:bg-[var(--p-row-hover)]"
                style={{
                  borderColor: 'var(--portal-border)',
                  color: 'var(--portal-text)',
                }}
              >
                {isUploadingImage ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{isUploadingImage ? 'Uploading...' : 'Upload'}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  disabled={isUploadingImage}
                  className="hidden"
                />
              </label>

              {isCustomIllustration && (
                <button
                  type="button"
                  disabled={isSaving || isUploadingImage}
                  onClick={handleResetIllustration}
                  className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-[8px] border text-xs font-medium cursor-pointer hover:bg-[var(--p-row-hover)] disabled:opacity-50"
                  style={{
                    borderColor: 'var(--portal-border)',
                    color: 'var(--portal-text-secondary)',
                  }}
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Reset to default</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </section>
    </form>
  );
};
