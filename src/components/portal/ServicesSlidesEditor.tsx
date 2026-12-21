import React, { useState, useEffect, useRef } from 'react';
import { ChevronDown, ChevronRight, ExternalLink, Loader2 } from 'lucide-react';
import type { ServicesHeroSlideId, SiteContent } from '../../types';
import { dbService, type SaveSiteContentResult } from '../../lib/dbService';
import {
  validateServiceCardImageFile,
  validateServiceCardPastedImageUrl,
  validateServiceCardPastedUrlSyntax,
} from '../../lib/homeServicesContent';
import {
  SERVICES_HERO_BUILTIN_SLIDES,
  SERVICES_HERO_LIMITS,
  compactServicesHeroForSave,
  normalizeServicesHeroDraft,
  splitServicesHeroTitleTwoTone,
  validateServicesHeroDraft,
  type NormalizedServicesHeroDraft,
} from '../../lib/servicesHeroContent';
import { syncDraft } from './draftSync';

export interface ServicesSlidesEditorProps {
  siteContent: SiteContent;
  savingAction: string | null;
  runSaveAction: (
    actionKey: string,
    action: () => Promise<SaveSiteContentResult>,
    successMsg: string
  ) => Promise<boolean>;
  updateSiteContent: (
    section: keyof SiteContent | Partial<SiteContent>,
    data?: any
  ) => Promise<SaveSiteContentResult>;
  introNote?: string;
  showPreviewLink?: boolean;
  onDirtyChange?: (dirty: boolean) => void;
}

const DEFAULT_INTRO_NOTE =
  `Edit the ${SERVICES_HERO_BUILTIN_SLIDES.length} slides at the top of the /services page. Leave a field empty to use the built-in text.`;

export const ServicesSlidesEditor: React.FC<ServicesSlidesEditorProps> = ({
  siteContent,
  savingAction,
  runSaveAction,
  updateSiteContent,
  introNote = DEFAULT_INTRO_NOTE,
  showPreviewLink = true,
  onDirtyChange,
}) => {
  const lastSourceRef = useRef<NormalizedServicesHeroDraft>(
    normalizeServicesHeroDraft(siteContent.servicesHero)
  );
  const [servicesHeroDraft, setServicesHeroDraft] = useState<NormalizedServicesHeroDraft>(
    () => lastSourceRef.current
  );
  const [openServicesSlideId, setOpenServicesSlideId] = useState<ServicesHeroSlideId | null>(null);
  const [uploadingServicesSlideId, setUploadingServicesSlideId] =
    useState<ServicesHeroSlideId | null>(null);
  const [checkingServicesSlideLinkId, setCheckingServicesSlideLinkId] =
    useState<ServicesHeroSlideId | null>(null);
  const [pastedServicesSlideLinks, setPastedServicesSlideLinks] = useState<Record<string, string>>(
    {}
  );
  const [servicesSlideImageErrors, setServicesSlideImageErrors] = useState<Record<string, string>>(
    {}
  );
  const servicesSlideFileInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  useEffect(() => {
    const prevSource = lastSourceRef.current;
    const nextSource = normalizeServicesHeroDraft(siteContent.servicesHero);
    lastSourceRef.current = nextSource;
    setServicesHeroDraft((prev) => syncDraft(prev, prevSource, nextSource));
  }, [siteContent.servicesHero]);

  const savedServicesHeroBaseline = normalizeServicesHeroDraft(siteContent.servicesHero);
  const isServicesHeroDirty =
    JSON.stringify(servicesHeroDraft) !== JSON.stringify(savedServicesHeroBaseline);

  useEffect(() => {
    onDirtyChange?.(isServicesHeroDirty);
  }, [isServicesHeroDirty, onDirtyChange]);

  const handleServicesSlideImageUpload = async (
    slideId: ServicesHeroSlideId,
    file: File
  ) => {
    setServicesSlideImageErrors((prev) => {
      const next = { ...prev };
      delete next[slideId];
      return next;
    });

    const validationError = await validateServiceCardImageFile(file);
    if (validationError) {
      setServicesSlideImageErrors((prev) => ({ ...prev, [slideId]: validationError }));
      return;
    }

    setUploadingServicesSlideId(slideId);
    try {
      const publicUrl = await dbService.uploadSiteAsset(file, `services-hero/${slideId}`);
      if (!publicUrl) {
        setServicesSlideImageErrors((prev) => ({
          ...prev,
          [slideId]: 'Storage upload failed. Draft left unchanged (base64 embedding is disabled).',
        }));
        return;
      }

      setServicesHeroDraft((prev) => ({
        ...prev,
        [slideId]: {
          ...prev[slideId],
          imageUrl: publicUrl,
        },
      }));
    } catch {
      setServicesSlideImageErrors((prev) => ({
        ...prev,
        [slideId]: 'Storage upload failed. Draft left unchanged.',
      }));
    } finally {
      setUploadingServicesSlideId(null);
    }
  };

  const handleServicesSlidePastedLink = async (slideId: ServicesHeroSlideId) => {
    const rawLink = pastedServicesSlideLinks[slideId] || '';
    setServicesSlideImageErrors((prev) => {
      const next = { ...prev };
      delete next[slideId];
      return next;
    });

    setCheckingServicesSlideLinkId(slideId);
    try {
      const res = await validateServiceCardPastedImageUrl(rawLink);
      if (res.error || !res.validUrl) {
        setServicesSlideImageErrors((prev) => ({
          ...prev,
          [slideId]: res.error || 'Could not load an image from this link',
        }));
        return;
      }

      setServicesHeroDraft((prev) => ({
        ...prev,
        [slideId]: {
          ...prev[slideId],
          imageUrl: res.validUrl!,
        },
      }));
      setPastedServicesSlideLinks((prev) => ({ ...prev, [slideId]: '' }));
    } finally {
      setCheckingServicesSlideLinkId(null);
    }
  };

  const handleSaveServicesHero = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationErrors = validateServicesHeroDraft(servicesHeroDraft);
    const hasDraftErrors = Object.keys(validationErrors).length > 0;
    const hasImageSlotErrors = Object.keys(servicesSlideImageErrors).length > 0;
    const unappliedLinkErrors: Record<string, string> = {};
    for (const slide of SERVICES_HERO_BUILTIN_SLIDES) {
      const pendingLink = (pastedServicesSlideLinks[slide.id] || '').trim();
      if (pendingLink) {
        unappliedLinkErrors[slide.id] =
          validateServiceCardPastedUrlSyntax(pendingLink) ||
          'Click Apply to load and verify this image link before saving.';
      }
    }
    const hasUnappliedLinkErrors = Object.keys(unappliedLinkErrors).length > 0;
    if (hasUnappliedLinkErrors) {
      setServicesSlideImageErrors((prev) => ({ ...prev, ...unappliedLinkErrors }));
    }

    if (hasDraftErrors || hasImageSlotErrors || hasUnappliedLinkErrors) {
      const firstErrSlide = (
        Object.keys(validationErrors)[0] ||
        Object.keys(servicesSlideImageErrors)[0] ||
        Object.keys(unappliedLinkErrors)[0]
      ) as ServicesHeroSlideId | undefined;
      if (firstErrSlide) setOpenServicesSlideId(firstErrSlide);
      return;
    }

    const compacted = compactServicesHeroForSave(servicesHeroDraft);
    await runSaveAction(
      'servicesHero',
      () => updateSiteContent('servicesHero', compacted),
      'Services page slides updated!'
    );
  };

  const validationErrors = validateServicesHeroDraft(servicesHeroDraft);
  const hasValidationErrors =
    Object.keys(validationErrors).length > 0 ||
    Object.keys(servicesSlideImageErrors).length > 0;
  const isAnySlideBusy =
    uploadingServicesSlideId !== null ||
    checkingServicesSlideLinkId !== null ||
    savingAction !== null;

  return (
    <form onSubmit={handleSaveServicesHero} className="dh-cms-hero-form">
      {(introNote || showPreviewLink) && (
        <div className="dh-cms-svchero-top">
          {introNote ? <p className="dh-cms-hero-note">{introNote}</p> : <span />}
          {showPreviewLink && (
            <a
              href="/services"
              target="_blank"
              rel="noopener noreferrer"
              className="dh-cms-preview-btn"
            >
              <span>Preview /services</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          )}
        </div>
      )}

      <section className="dh-cms-hero-section" aria-labelledby="dh-services-hero-heading">
        <div className="dh-cms-hero-section__head">
          <div>
            <h3 id="dh-services-hero-heading" className="dh-cms-hero-section__title">
              /services hero slides
            </h3>
            <p className="dh-cms-hero-section__desc">
              {SERVICES_HERO_BUILTIN_SLIDES.length} showcase slides displayed in fixed order at the top of /services.
            </p>
          </div>
        </div>

        <div className="dh-cms-hero-accordion">
          {SERVICES_HERO_BUILTIN_SLIDES.map((slide) => {
            const draft = servicesHeroDraft[slide.id];
            const slideErrors = validationErrors[slide.id];
            const imgSlotErr = servicesSlideImageErrors[slide.id];
            const linkVal = pastedServicesSlideLinks[slide.id] ?? '';
            const isOpen = openServicesSlideId === slide.id;
            const hasEdit = Boolean(
              draft.title.trim() ||
                draft.tagline.trim() ||
                draft.imageUrl.trim()
            );
            const resolvedTitle =
              draft.title.trim() && draft.title.trim().length <= SERVICES_HERO_LIMITS.title
                ? draft.title.trim()
                : slide.title;
            const currentThumb =
              draft.imageUrl.trim() && !slideErrors?.imageUrl
                ? draft.imageUrl.trim()
                : slide.image;
            const hasCustomImage = Boolean(draft.imageUrl.trim());
            const { first: previewFirst, accent: previewAccent } =
              splitServicesHeroTitleTwoTone(draft.title.trim() || slide.title);
            const isUploading = uploadingServicesSlideId === slide.id;
            const isCheckingLink = checkingServicesSlideLinkId === slide.id;
            const isTitleOver = draft.title.trim().length > SERVICES_HERO_LIMITS.title;
            const isTaglineOver = draft.tagline.trim().length > SERVICES_HERO_LIMITS.tagline;

            return (
              <div key={slide.id} className="dh-cms-hero-slide">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={`dh-svchero-panel-${slide.id}`}
                  onClick={() => setOpenServicesSlideId(isOpen ? null : slide.id)}
                  className="dh-cms-hero-slide__trigger"
                >
                  <span className="dh-cms-hero-slide__summary">
                    <img
                      src={currentThumb}
                      alt=""
                      className="dh-cms-svchero-thumb"
                      aria-hidden="true"
                    />
                    <span className="dh-cms-hero-slide__num">{slide.number}</span>
                    <span className="dh-cms-hero-slide__headline">
                      {resolvedTitle}
                    </span>
                  </span>
                  <span className="dh-cms-hero-slide__right">
                    {hasEdit && <span className="dh-cms-hero-slide__edited">Edited</span>}
                    {isOpen ? (
                      <ChevronDown className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <ChevronRight className="w-4 h-4" aria-hidden="true" />
                    )}
                  </span>
                </button>

                {isOpen && (
                  <div id={`dh-svchero-panel-${slide.id}`} className="dh-cms-hero-slide__body">
                    <div className="dh-cms-hero-field">
                      <div className="dh-cms-hero-field__top">
                        <label htmlFor={`svchero-title-${slide.id}`} className="dh-cms-hero-label">
                          Title
                        </label>
                        <div className="dh-cms-hero-field__actions">
                          <span
                            className={`dh-cms-hero-counter ${
                              isTitleOver ? 'dh-cms-hero-counter--over' : ''
                            }`}
                          >
                            {draft.title.length}/{SERVICES_HERO_LIMITS.title}
                          </span>
                          <button
                            type="button"
                            disabled={!draft.title || isAnySlideBusy}
                            onClick={() => {
                              setServicesHeroDraft((prev) => ({
                                ...prev,
                                [slide.id]: { ...prev[slide.id], title: '' },
                              }));
                            }}
                            className="dh-cms-hero-text-btn"
                          >
                            Use built-in
                          </button>
                        </div>
                      </div>
                      <input
                        id={`svchero-title-${slide.id}`}
                        type="text"
                        value={draft.title}
                        placeholder={slide.title}
                        onChange={(e) => {
                          const val = e.target.value;
                          setServicesHeroDraft((prev) => ({
                            ...prev,
                            [slide.id]: { ...prev[slide.id], title: val },
                          }));
                        }}
                        className={`dh-cms-hero-input ${
                          slideErrors?.title ? 'dh-cms-hero-input--invalid' : ''
                        }`}
                      />
                      {slideErrors?.title && (
                        <p className="dh-cms-hero-error">{slideErrors.title}</p>
                      )}
                      <div className="dh-cms-svchero-preview" aria-label="Two-tone title preview">
                        <span>{previewFirst} </span>
                        {previewAccent && (
                          <span className="dh-cms-svchero-preview__accent">{previewAccent}</span>
                        )}
                      </div>
                    </div>

                    <div className="dh-cms-hero-field">
                      <div className="dh-cms-hero-field__top">
                        <label htmlFor={`svchero-tagline-${slide.id}`} className="dh-cms-hero-label">
                          Tagline
                        </label>
                        <div className="dh-cms-hero-field__actions">
                          <span
                            className={`dh-cms-hero-counter ${
                              isTaglineOver ? 'dh-cms-hero-counter--over' : ''
                            }`}
                          >
                            {draft.tagline.length}/{SERVICES_HERO_LIMITS.tagline}
                          </span>
                          <button
                            type="button"
                            disabled={!draft.tagline || isAnySlideBusy}
                            onClick={() => {
                              setServicesHeroDraft((prev) => ({
                                ...prev,
                                [slide.id]: { ...prev[slide.id], tagline: '' },
                              }));
                            }}
                            className="dh-cms-hero-text-btn"
                          >
                            Use built-in
                          </button>
                        </div>
                      </div>
                      <textarea
                        id={`svchero-tagline-${slide.id}`}
                        rows={2}
                        value={draft.tagline}
                        placeholder={slide.tagline}
                        onChange={(e) => {
                          const val = e.target.value;
                          setServicesHeroDraft((prev) => ({
                            ...prev,
                            [slide.id]: { ...prev[slide.id], tagline: val },
                          }));
                        }}
                        className={`dh-cms-hero-textarea ${
                          slideErrors?.tagline ? 'dh-cms-hero-input--invalid' : ''
                        }`}
                      />
                      {slideErrors?.tagline && (
                        <p className="dh-cms-hero-error">{slideErrors.tagline}</p>
                      )}
                    </div>

                    <div className="dh-cms-svc-slot">
                      <div className="dh-cms-hero-field__top">
                        <span className="dh-cms-hero-label">Slide image</span>
                        {hasCustomImage && (
                          <button
                            type="button"
                            disabled={isAnySlideBusy}
                            onClick={() => {
                              setServicesSlideImageErrors((prev) => {
                                const next = { ...prev };
                                delete next[slide.id];
                                return next;
                              });
                              setPastedServicesSlideLinks((prev) => ({
                                ...prev,
                                [slide.id]: '',
                              }));
                              setServicesHeroDraft((prev) => ({
                                ...prev,
                                [slide.id]: { ...prev[slide.id], imageUrl: '' },
                              }));
                            }}
                            className="dh-cms-hero-text-btn"
                          >
                            Reset to default image
                          </button>
                        )}
                      </div>

                      <div className="dh-cms-svchero-img-wrap">
                        <div className="dh-cms-svchero-portrait">
                          <img
                            src={currentThumb}
                            alt={slide.title}
                          />
                        </div>

                        <div className="dh-cms-svchero-img-controls">
                          <input
                            ref={(el) => {
                              servicesSlideFileInputRefs.current[slide.id] = el;
                            }}
                            type="file"
                            accept="image/webp,image/png,image/jpeg"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              e.target.value = '';
                              if (file) {
                                void handleServicesSlideImageUpload(slide.id, file);
                              }
                            }}
                          />
                          <div className="dh-cms-svc-slot-actions">
                            <button
                              type="button"
                              disabled={isAnySlideBusy}
                              onClick={() => servicesSlideFileInputRefs.current[slide.id]?.click()}
                              className="dh-cms-hero-btn dh-cms-hero-btn--secondary inline-flex items-center gap-1.5"
                            >
                              {isUploading ? (
                                <>
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                                  <span>Uploading...</span>
                                </>
                              ) : (
                                <span>Upload image</span>
                              )}
                            </button>
                          </div>

                          <div className="dh-cms-hero-field">
                            <label
                              htmlFor={`svchero-link-${slide.id}`}
                              className="dh-cms-hero-label"
                            >
                              Paste image link
                            </label>
                            <div className="dh-cms-svc-link-row">
                              <input
                                id={`svchero-link-${slide.id}`}
                                type="url"
                                value={linkVal}
                                placeholder="https://..."
                                disabled={isAnySlideBusy}
                                onChange={(e) => {
                                  const v = e.target.value;
                                  setPastedServicesSlideLinks((prev) => ({
                                    ...prev,
                                    [slide.id]: v,
                                  }));
                                  if (servicesSlideImageErrors[slide.id]) {
                                    setServicesSlideImageErrors((prev) => {
                                      const next = { ...prev };
                                      delete next[slide.id];
                                      return next;
                                    });
                                  }
                                }}
                                className={`dh-cms-hero-input ${
                                  imgSlotErr || slideErrors?.imageUrl ? 'dh-cms-hero-input--invalid' : ''
                                }`}
                              />
                              <button
                                type="button"
                                disabled={isAnySlideBusy}
                                onClick={() => void handleServicesSlidePastedLink(slide.id)}
                                className="dh-cms-hero-btn dh-cms-hero-btn--secondary shrink-0"
                              >
                                {isCheckingLink ? 'Checking...' : 'Apply'}
                              </button>
                            </div>
                          </div>

                          {slideErrors?.imageUrl && (
                            <p className="dh-cms-hero-error">{slideErrors.imageUrl}</p>
                          )}
                          {imgSlotErr && (
                            <p className="dh-cms-hero-error">{imgSlotErr}</p>
                          )}
                        </div>
                      </div>

                      <p className="dh-cms-hero-helper">
                        Recommended 4:5 portrait (min 800 px wide; built-in slides are ~1600 x 1066 px), WebP/PNG/JPEG under 300 KB. Cropped to fit 4:5.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <div className="dh-cms-hero-savebar">
        <span className="dh-cms-hero-savebar__status">
          {hasValidationErrors
            ? 'Fix highlighted validation errors before saving'
            : isServicesHeroDirty
            ? 'Unsaved changes'
            : 'No unsaved changes'}
        </span>
        <div className="dh-cms-hero-savebar__actions">
          <button
            type="button"
            onClick={() => {
              setServicesHeroDraft(savedServicesHeroBaseline);
              setServicesSlideImageErrors({});
              setPastedServicesSlideLinks({});
            }}
            disabled={!isServicesHeroDirty || isAnySlideBusy}
            className="dh-cms-hero-btn dh-cms-hero-btn--secondary"
          >
            Discard
          </button>
          <button
            type="submit"
            disabled={!isServicesHeroDirty || hasValidationErrors || isAnySlideBusy}
            className="dh-cms-hero-btn dh-cms-hero-btn--primary"
          >
            {savingAction === 'servicesHero' ? 'Saving...' : 'Save changes'}
          </button>
        </div>
      </div>
    </form>
  );
};
