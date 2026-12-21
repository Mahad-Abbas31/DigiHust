import React, { useState, useEffect, useRef } from 'react';
import { ChevronDown, ChevronRight, Loader2 } from 'lucide-react';
import type { HomeServiceCardKey, SiteContent } from '../../types';
import { dbService, type SaveSiteContentResult } from '../../lib/dbService';
import { TRANSLATIONS } from '../../lib/i18n';
import {
  HOME_SERVICE_CARDS,
  HOME_SERVICES_LIMITS,
  compactHomeServicesForSave,
  normalizeHomeServicesDraft,
  validateServiceCardImageFile,
  validateServiceCardPastedImageUrl,
  type NormalizedHomeServicesDraft,
} from '../../lib/homeServicesContent';
import { syncDraft } from './draftSync';

export interface ServicesCardsEditorProps {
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
  onDirtyChange?: (dirty: boolean) => void;
}

const DEFAULT_INTRO_NOTE =
  'Text applies to English and to any language without its own translation. Empty fields use the built-in text and images. Card order and links are not editable.';

export const ServicesCardsEditor: React.FC<ServicesCardsEditorProps> = ({
  siteContent,
  savingAction,
  runSaveAction,
  updateSiteContent,
  introNote = DEFAULT_INTRO_NOTE,
  onDirtyChange,
}) => {
  const lastSourceRef = useRef<NormalizedHomeServicesDraft>(
    normalizeHomeServicesDraft(siteContent.homeServices)
  );
  const [homeServicesDraft, setHomeServicesDraft] = useState<NormalizedHomeServicesDraft>(
    () => lastSourceRef.current
  );
  const [openHomeServiceKey, setOpenHomeServiceKey] = useState<HomeServiceCardKey | null>('s-web');
  const [uploadingServiceSlot, setUploadingServiceSlot] = useState<string | null>(null);
  const [checkingServiceLinkSlot, setCheckingServiceLinkSlot] = useState<string | null>(null);
  const [pastedServiceLinks, setPastedServiceLinks] = useState<Record<string, string>>({});
  const [serviceUploadErrors, setServiceUploadErrors] = useState<Record<string, string>>({});
  const serviceFileInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  useEffect(() => {
    const prevSource = lastSourceRef.current;
    const nextSource = normalizeHomeServicesDraft(siteContent.homeServices);
    lastSourceRef.current = nextSource;
    setHomeServicesDraft((prev) => syncDraft(prev, prevSource, nextSource));
  }, [siteContent.homeServices]);

  const savedHomeServicesBaseline = normalizeHomeServicesDraft(siteContent.homeServices);
  const isHomeServicesDirty =
    JSON.stringify(homeServicesDraft) !== JSON.stringify(savedHomeServicesBaseline);

  useEffect(() => {
    onDirtyChange?.(isHomeServicesDirty);
  }, [isHomeServicesDirty, onDirtyChange]);

  const handleSaveHomeServices = async (e: React.FormEvent) => {
    e.preventDefault();
    const compacted = compactHomeServicesForSave(homeServicesDraft);
    await runSaveAction(
      'homeServices',
      () => updateSiteContent('homeServices', compacted),
      'Services cards updated!'
    );
  };

  const handleServiceCardImageUpload = async (
    cardId: HomeServiceCardKey,
    theme: 'light' | 'dark',
    file: File
  ) => {
    const slotKey = `${cardId}-${theme}`;
    setServiceUploadErrors((prev) => {
      const next = { ...prev };
      delete next[slotKey];
      return next;
    });

    const validationError = await validateServiceCardImageFile(file);
    if (validationError) {
      setServiceUploadErrors((prev) => ({ ...prev, [slotKey]: validationError }));
      return;
    }

    setUploadingServiceSlot(slotKey);
    try {
      const publicUrl = await dbService.uploadSiteAsset(file, `service-cards/${cardId}-${theme}`);
      if (!publicUrl) {
        setServiceUploadErrors((prev) => ({
          ...prev,
          [slotKey]: 'Storage upload failed. Draft left unchanged (base64 embedding is disabled).',
        }));
        return;
      }

      const field = theme === 'light' ? 'imageLight' : 'imageDark';
      setHomeServicesDraft((prev) => ({
        ...prev,
        [cardId]: {
          ...prev[cardId],
          [field]: publicUrl,
        },
      }));
    } catch {
      setServiceUploadErrors((prev) => ({
        ...prev,
        [slotKey]: 'Storage upload failed. Draft left unchanged.',
      }));
    } finally {
      setUploadingServiceSlot(null);
    }
  };

  const handleServiceCardPastedLink = async (
    cardId: HomeServiceCardKey,
    theme: 'light' | 'dark'
  ) => {
    const slotKey = `${cardId}-${theme}`;
    const rawLink = pastedServiceLinks[slotKey] || '';
    setServiceUploadErrors((prev) => {
      const next = { ...prev };
      delete next[slotKey];
      return next;
    });

    setCheckingServiceLinkSlot(slotKey);
    try {
      const res = await validateServiceCardPastedImageUrl(rawLink);
      if (res.error || !res.validUrl) {
        setServiceUploadErrors((prev) => ({
          ...prev,
          [slotKey]: res.error || 'Could not load an image from this link',
        }));
        return;
      }

      const field = theme === 'light' ? 'imageLight' : 'imageDark';
      setHomeServicesDraft((prev) => ({
        ...prev,
        [cardId]: {
          ...prev[cardId],
          [field]: res.validUrl!,
        },
      }));
      setPastedServiceLinks((prev) => ({ ...prev, [slotKey]: '' }));
    } finally {
      setCheckingServiceLinkSlot(null);
    }
  };

  return (
    <form onSubmit={handleSaveHomeServices} className="dh-cms-hero-form">
      {introNote && <p className="dh-cms-hero-note">{introNote}</p>}

      <section className="dh-cms-hero-section" aria-labelledby="dh-home-services-heading">
        <div className="dh-cms-hero-section__head">
          <div>
            <h3 id="dh-home-services-heading" className="dh-cms-hero-section__title">
              Home page service cards
            </h3>
            <p className="dh-cms-hero-section__desc">
              Eight capability cards displayed in the Services section on the home page and on /services.
            </p>
          </div>
        </div>

        <div className="dh-cms-hero-accordion">
          {HOME_SERVICE_CARDS.map((card) => {
            const draft = homeServicesDraft[card.id];
            const builtinTitle =
              TRANSLATIONS.en[card.shortTitleKey] || TRANSLATIONS.en[card.titleKey] || '';
            const builtinDesc = TRANSLATIONS.en[card.descKey] || '';
            const isOpen = openHomeServiceKey === card.id;
            const hasEdit = Boolean(
              draft.title.trim() ||
                draft.description.trim() ||
                draft.imageLight.trim() ||
                draft.imageDark.trim()
            );
            const previewThumb = draft.imageLight.trim() || card.image.light;
            const currentLight = draft.imageLight.trim() || card.image.light;
            const currentDark = draft.imageDark.trim() || card.image.dark;
            const lightSlotKey = `${card.id}-light`;
            const darkSlotKey = `${card.id}-dark`;

            return (
              <div key={card.id} className="dh-cms-hero-slide">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={`dh-home-svc-panel-${card.id}`}
                  onClick={() => setOpenHomeServiceKey(isOpen ? null : card.id)}
                  className="dh-cms-hero-slide__trigger"
                >
                  <span className="dh-cms-hero-slide__summary">
                    <img
                      src={previewThumb}
                      alt=""
                      className="dh-cms-svc-thumb"
                      aria-hidden="true"
                    />
                    <span className="dh-cms-hero-slide__num">{card.number}</span>
                    <span className="dh-cms-hero-slide__headline">
                      {draft.title.trim() || builtinTitle}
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
                  <div id={`dh-home-svc-panel-${card.id}`} className="dh-cms-hero-slide__body">
                    <div className="dh-cms-hero-field">
                      <div className="dh-cms-hero-field__top">
                        <label htmlFor={`svc-title-${card.id}`} className="dh-cms-hero-label">
                          Title
                        </label>
                        <span className="dh-cms-hero-counter">
                          {draft.title.length}/{HOME_SERVICES_LIMITS.title}
                        </span>
                      </div>
                      <input
                        id={`svc-title-${card.id}`}
                        type="text"
                        maxLength={HOME_SERVICES_LIMITS.title}
                        value={draft.title}
                        placeholder={builtinTitle}
                        onChange={(e) => {
                          const val = e.target.value.slice(0, HOME_SERVICES_LIMITS.title);
                          setHomeServicesDraft((prev) => ({
                            ...prev,
                            [card.id]: { ...prev[card.id], title: val },
                          }));
                        }}
                        className="dh-cms-hero-input"
                      />
                    </div>

                    <div className="dh-cms-hero-field">
                      <div className="dh-cms-hero-field__top">
                        <label htmlFor={`svc-desc-${card.id}`} className="dh-cms-hero-label">
                          Description
                        </label>
                        <span className="dh-cms-hero-counter">
                          {draft.description.length}/{HOME_SERVICES_LIMITS.description}
                        </span>
                      </div>
                      <textarea
                        id={`svc-desc-${card.id}`}
                        rows={3}
                        maxLength={HOME_SERVICES_LIMITS.description}
                        value={draft.description}
                        placeholder={builtinDesc}
                        onChange={(e) => {
                          const val = e.target.value.slice(0, HOME_SERVICES_LIMITS.description);
                          setHomeServicesDraft((prev) => ({
                            ...prev,
                            [card.id]: { ...prev[card.id], description: val },
                          }));
                        }}
                        className="dh-cms-hero-textarea"
                      />
                    </div>

                    <div className="dh-cms-hero-grid-2">
                      {([
                        { theme: 'light' as const, label: 'Light theme image', src: currentLight, hasOverride: Boolean(draft.imageLight.trim()), slotKey: lightSlotKey, field: 'imageLight' as const },
                        { theme: 'dark' as const, label: 'Dark theme image', src: currentDark, hasOverride: Boolean(draft.imageDark.trim()), slotKey: darkSlotKey, field: 'imageDark' as const },
                      ]).map((slot) => {
                        const isUploading = uploadingServiceSlot === slot.slotKey;
                        const isCheckingLink = checkingServiceLinkSlot === slot.slotKey;
                        const isSlotBusy =
                          uploadingServiceSlot !== null ||
                          checkingServiceLinkSlot !== null ||
                          savingAction !== null;
                        const err = serviceUploadErrors[slot.slotKey];
                        const linkVal = pastedServiceLinks[slot.slotKey] ?? '';
                        return (
                          <div key={slot.slotKey} className="dh-cms-svc-slot">
                            <span className="dh-cms-hero-label">{slot.label}</span>
                            <div className="dh-cms-svc-preview">
                              <img
                                src={slot.src}
                                alt={`${builtinTitle} ${slot.label}`}
                              />
                            </div>
                            <input
                              ref={(el) => {
                                serviceFileInputRefs.current[slot.slotKey] = el;
                              }}
                              type="file"
                              accept="image/webp,image/png,image/jpeg"
                              className="hidden"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                e.target.value = '';
                                if (file) {
                                  void handleServiceCardImageUpload(card.id, slot.theme, file);
                                }
                              }}
                            />
                            <div className="dh-cms-svc-slot-actions">
                              <button
                                type="button"
                                disabled={isSlotBusy}
                                onClick={() => serviceFileInputRefs.current[slot.slotKey]?.click()}
                                className="dh-cms-hero-btn dh-cms-hero-btn--secondary inline-flex items-center gap-1.5"
                              >
                                {isUploading ? (
                                  <>
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                                    <span>Uploading...</span>
                                  </>
                                ) : (
                                  <span>Replace image</span>
                                )}
                              </button>
                              {slot.hasOverride && (
                                <button
                                  type="button"
                                  disabled={isSlotBusy}
                                  onClick={() => {
                                    setServiceUploadErrors((prev) => {
                                      const next = { ...prev };
                                      delete next[slot.slotKey];
                                      return next;
                                    });
                                    setPastedServiceLinks((prev) => ({
                                      ...prev,
                                      [slot.slotKey]: '',
                                    }));
                                    setHomeServicesDraft((prev) => ({
                                      ...prev,
                                      [card.id]: { ...prev[card.id], [slot.field]: '' },
                                    }));
                                  }}
                                  className="dh-cms-hero-text-btn"
                                >
                                  Use built-in image
                                </button>
                              )}
                            </div>
                            <div className="dh-cms-hero-field">
                              <label
                                htmlFor={`svc-link-${slot.slotKey}`}
                                className="dh-cms-hero-label"
                              >
                                Paste image link
                              </label>
                              <div className="dh-cms-svc-link-row">
                                <input
                                  id={`svc-link-${slot.slotKey}`}
                                  type="url"
                                  value={linkVal}
                                  placeholder="https://..."
                                  disabled={isSlotBusy}
                                  onChange={(e) => {
                                    const v = e.target.value;
                                    setPastedServiceLinks((prev) => ({
                                      ...prev,
                                      [slot.slotKey]: v,
                                    }));
                                  }}
                                  className="dh-cms-hero-input"
                                />
                                <button
                                  type="button"
                                  disabled={isSlotBusy}
                                  onClick={() => void handleServiceCardPastedLink(card.id, slot.theme)}
                                  className="dh-cms-hero-btn dh-cms-hero-btn--secondary shrink-0"
                                >
                                  {isCheckingLink ? 'Checking...' : 'Apply'}
                                </button>
                              </div>
                              <p className="dh-cms-hero-helper">
                                Links to other websites may load slowly or stop working if that site removes the file. Uploading is more reliable.
                              </p>
                            </div>
                            {err && <p className="dh-cms-hero-error">{err}</p>}
                          </div>
                        );
                      })}
                    </div>

                    <p className="dh-cms-hero-helper">
                      Recommended 996 x 884 px, WebP, under 150 KB. Images with a different shape are cropped to fit. Light and dark each need their own image.
                    </p>

                    {hasEdit && (
                      <div className="dh-cms-hero-slide__footer">
                        <span />
                        <button
                          type="button"
                          disabled={
                            uploadingServiceSlot !== null ||
                            checkingServiceLinkSlot !== null ||
                            savingAction !== null
                          }
                          onClick={() => {
                            setServiceUploadErrors((prev) => {
                              const next = { ...prev };
                              delete next[lightSlotKey];
                              delete next[darkSlotKey];
                              return next;
                            });
                            setPastedServiceLinks((prev) => ({
                              ...prev,
                              [lightSlotKey]: '',
                              [darkSlotKey]: '',
                            }));
                            setHomeServicesDraft((prev) => ({
                              ...prev,
                              [card.id]: {
                                title: '',
                                description: '',
                                imageLight: '',
                                imageDark: '',
                              },
                            }));
                          }}
                          className="dh-cms-hero-text-btn"
                        >
                          Use built-in text and images
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <div className="dh-cms-hero-savebar">
        <span className="dh-cms-hero-savebar__status">
          {isHomeServicesDirty ? 'Unsaved changes' : 'No unsaved changes'}
        </span>
        <div className="dh-cms-hero-savebar__actions">
          <button
            type="button"
            onClick={() => {
              setHomeServicesDraft(savedHomeServicesBaseline);
              setServiceUploadErrors({});
              setPastedServiceLinks({});
            }}
            disabled={
              !isHomeServicesDirty ||
              uploadingServiceSlot !== null ||
              checkingServiceLinkSlot !== null ||
              savingAction !== null
            }
            className="dh-cms-hero-btn dh-cms-hero-btn--secondary"
          >
            Discard
          </button>
          <button
            type="submit"
            disabled={
              !isHomeServicesDirty ||
              uploadingServiceSlot !== null ||
              checkingServiceLinkSlot !== null ||
              savingAction !== null
            }
            className="dh-cms-hero-btn dh-cms-hero-btn--primary"
          >
            {savingAction === 'homeServices' ? 'Saving...' : 'Save changes'}
          </button>
        </div>
      </div>
    </form>
  );
};
