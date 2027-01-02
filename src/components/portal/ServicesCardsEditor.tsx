import React, { useState, useEffect, useRef } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  Loader2,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type { SiteContent } from '../../types';
import { dbService, type SaveSiteContentResult } from '../../lib/dbService';
import { TRANSLATIONS } from '../../lib/i18n';
import {
  HOME_SERVICE_CARDS,
  HOME_SERVICE_IMAGES,
  HOME_SERVICES_LIMITS,
  buildBuiltinServiceDrafts,
  compactHomeServicesForSave,
  createDraftServiceItem,
  createUniqueServiceSlug,
  normalizeHomeServicesDraft,
  validateHomeServicesDraft,
  validateServiceCardImageFile,
  validateServiceCardPastedUrlSyntax,
  type NormalizedHomeServiceItemDraft,
  type NormalizedHomeServicesDraft,
} from '../../lib/homeServicesContent';
import {
  PortalModal,
  RichTextPreview,
  RichTextToolbar,
  WritePreviewSwitch,
  handleRichTextKeyDown,
} from './ui';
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
  'Add, remove, reorder, or customize service cards shown on the home page and /services. Built-in cards fall back to translations when left empty.';

const BUILTIN_BY_ID = HOME_SERVICE_CARDS.reduce(
  (acc, c) => {
    acc[c.id] = c;
    return acc;
  },
  {} as Record<string, (typeof HOME_SERVICE_CARDS)[number]>
);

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
  const [openServiceId, setOpenServiceId] = useState<string | null>(
    () => lastSourceRef.current[0]?.id ?? null
  );
  const [uploadingServiceSlot, setUploadingServiceSlot] = useState<string | null>(null);
  const [pastedServiceLinks, setPastedServiceLinks] = useState<Record<string, string>>({});
  const [serviceUploadErrors, setServiceUploadErrors] = useState<Record<string, string>>({});
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const [richModes, setRichModes] = useState<Record<string, 'write' | 'preview'>>({});
  const [removeTarget, setRemoveTarget] = useState<NormalizedHomeServiceItemDraft | null>(null);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);

  const serviceFileInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const detailTextareaRefs = useRef<Record<string, HTMLTextAreaElement | null>>({});

  useEffect(() => {
    const prevSource = lastSourceRef.current;
    const nextSource = normalizeHomeServicesDraft(siteContent.homeServices);
    lastSourceRef.current = nextSource;
    setHomeServicesDraft((prev) => syncDraft(prev, prevSource, nextSource));
  }, [siteContent.homeServices]);

  const savedBaseline = normalizeHomeServicesDraft(siteContent.homeServices);
  const isHomeServicesDirty =
    JSON.stringify(
      homeServicesDraft.map(({ isNewUnsaved: _unsaved, ...rest }) => rest)
    ) !== JSON.stringify(savedBaseline);

  useEffect(() => {
    onDirtyChange?.(isHomeServicesDirty);
  }, [isHomeServicesDirty, onDirtyChange]);

  const isBusy = uploadingServiceSlot !== null || savingAction !== null;
  const canAddMore = homeServicesDraft.length < HOME_SERVICES_LIMITS.maxCards;
  const canRemove = homeServicesDraft.length > HOME_SERVICES_LIMITS.minCards;

  const updateItem = (
    itemId: string,
    updater: (current: NormalizedHomeServiceItemDraft) => NormalizedHomeServiceItemDraft
  ) => {
    setHomeServicesDraft((prev) =>
      prev.map((item) => (item.id === itemId ? updater(item) : item))
    );
    setValidationErrors((prev) => {
      if (!prev[itemId] && !prev._form) return prev;
      const next = { ...prev };
      delete next[itemId];
      delete next._form;
      return next;
    });
  };

  const handleAddService = () => {
    if (!canAddMore || isBusy) return;
    const newItem = createDraftServiceItem(homeServicesDraft);
    setHomeServicesDraft((prev) => [...prev, newItem]);
    setOpenServiceId(newItem.id);
    setRichModes((prev) => ({ ...prev, [newItem.id]: 'write' }));
  };

  const handleMoveService = (index: number, direction: -1 | 1) => {
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= homeServicesDraft.length || isBusy) return;
    setHomeServicesDraft((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(nextIndex, 0, moved);
      return next;
    });
  };

  const handleConfirmRemove = () => {
    if (!removeTarget || !canRemove) return;
    const removedId = removeTarget.id;
    setHomeServicesDraft((prev) => {
      const next = prev.filter((item) => item.id !== removedId);
      if (openServiceId === removedId) {
        setOpenServiceId(next[0]?.id ?? null);
      }
      return next;
    });
    setValidationErrors((prev) => {
      const next = { ...prev };
      delete next[removedId];
      return next;
    });
    setRemoveTarget(null);
  };

  const handleConfirmResetBuiltins = () => {
    const builtins = buildBuiltinServiceDrafts();
    setHomeServicesDraft(builtins);
    setOpenServiceId(builtins[0]?.id ?? null);
    setServiceUploadErrors({});
    setPastedServiceLinks({});
    setValidationErrors({});
    setResetConfirmOpen(false);
  };

  const handleSaveHomeServices = async (e: React.FormEvent) => {
    e.preventDefault();
    const errors = validateHomeServicesDraft(homeServicesDraft);
    if (Object.keys(errors).length > 0) {
      setValidationErrors(errors);
      const firstBadId = homeServicesDraft.find((item) => errors[item.id])?.id;
      if (firstBadId) setOpenServiceId(firstBadId);
      return;
    }

    const compacted = compactHomeServicesForSave(homeServicesDraft);
    const saved = await runSaveAction(
      'homeServices',
      () => updateSiteContent('homeServices', compacted),
      'Services cards updated!'
    );
    if (saved) {
      // Mark newly saved items so their slugs remain immutable afterwards
      setHomeServicesDraft((prev) =>
        prev.map(({ isNewUnsaved: _unused, ...item }) => item)
      );
    }
  };

  const handleServiceCardImageUpload = async (
    itemId: string,
    theme: 'light' | 'dark',
    file: File
  ) => {
    const slotKey = `${itemId}-${theme}`;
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
      const publicUrl = await dbService.uploadSiteAsset(file, `service-cards/${itemId}-${theme}`);
      if (!publicUrl) {
        setServiceUploadErrors((prev) => ({
          ...prev,
          [slotKey]: 'Storage upload failed. Draft left unchanged (base64 embedding is disabled).',
        }));
        return;
      }

      const field = theme === 'light' ? 'imageLight' : 'imageDark';
      updateItem(itemId, (curr) => ({ ...curr, [field]: publicUrl }));
    } catch {
      setServiceUploadErrors((prev) => ({
        ...prev,
        [slotKey]: 'Storage upload failed. Draft left unchanged.',
      }));
    } finally {
      setUploadingServiceSlot(null);
    }
  };

  const handleServiceCardPastedLink = (itemId: string, theme: 'light' | 'dark') => {
    const slotKey = `${itemId}-${theme}`;
    const rawLink = pastedServiceLinks[slotKey] || '';
    setServiceUploadErrors((prev) => {
      const next = { ...prev };
      delete next[slotKey];
      return next;
    });

    const syntaxError = validateServiceCardPastedUrlSyntax(rawLink);
    if (syntaxError) {
      setServiceUploadErrors((prev) => ({ ...prev, [slotKey]: syntaxError }));
      return;
    }

    const field = theme === 'light' ? 'imageLight' : 'imageDark';
    updateItem(itemId, (curr) => ({ ...curr, [field]: rawLink.trim() }));
    setPastedServiceLinks((prev) => ({ ...prev, [slotKey]: '' }));
  };

  return (
    <>
      <form onSubmit={handleSaveHomeServices} className="dh-cms-hero-form">
        {introNote && <p className="dh-cms-hero-note">{introNote}</p>}

        <section className="dh-cms-hero-section" aria-labelledby="dh-home-services-heading">
          <div className="dh-cms-hero-section__head">
            <div>
              <h3 id="dh-home-services-heading" className="dh-cms-hero-section__title">
                Service capability cards ({homeServicesDraft.length}/{HOME_SERVICES_LIMITS.maxCards})
              </h3>
              <p className="dh-cms-hero-section__desc">
                Once saved, this exact list controls the home page and /services cards. Deleted built-ins stay removed unless you reset.
              </p>
            </div>
            <div className="dh-cms-svc-head-actions">
              <button
                type="button"
                disabled={isBusy}
                onClick={() => setResetConfirmOpen(true)}
                className="dh-cms-hero-btn dh-cms-hero-btn--secondary inline-flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Reset to built-in</span>
              </button>
              <button
                type="button"
                disabled={!canAddMore || isBusy}
                onClick={handleAddService}
                className="dh-cms-hero-btn dh-cms-hero-btn--primary inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Add service</span>
              </button>
            </div>
          </div>

          {validationErrors._form && (
            <p className="dh-cms-hero-error mb-3" role="alert">
              {validationErrors._form}
            </p>
          )}

          <div className="dh-cms-hero-accordion">
            {homeServicesDraft.map((item, idx) => {
              const builtin = item.builtInKey ? BUILTIN_BY_ID[item.builtInKey] : undefined;
              const builtinTitle = builtin
                ? TRANSLATIONS.en[builtin.shortTitleKey] || TRANSLATIONS.en[builtin.titleKey] || ''
                : '';
              const builtinDesc = builtin ? TRANSLATIONS.en[builtin.descKey] || '' : '';
              const fallbackLight = builtin ? builtin.image.light : HOME_SERVICE_IMAGES['s-web'].light;
              const fallbackDark = builtin ? builtin.image.dark : HOME_SERVICE_IMAGES['s-web'].dark;

              const isOpen = openServiceId === item.id;
              const numberStr = String(idx + 1).padStart(2, '0');
              const displayTitle = item.title.trim() || builtinTitle || 'Untitled service';
              const hasEdit = Boolean(
                !builtin ||
                  item.title.trim() ||
                  item.description.trim() ||
                  item.imageLight.trim() ||
                  item.imageDark.trim() ||
                  item.pageDescription.trim()
              );
              const previewThumb = item.imageLight.trim() || fallbackLight;
              const currentLight = item.imageLight.trim() || fallbackLight;
              const currentDark = item.imageDark.trim() || fallbackDark;
              const lightSlotKey = `${item.id}-light`;
              const darkSlotKey = `${item.id}-dark`;
              const rowError = validationErrors[item.id];
              const richMode = richModes[item.id] ?? 'write';
              const detailRoute = builtin ? builtin.route : `/services/${item.slug}`;

              return (
                <div key={item.id} className="dh-cms-hero-slide">
                  <div className="dh-cms-svc-row-head">
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={`dh-home-svc-panel-${item.id}`}
                      onClick={() => setOpenServiceId(isOpen ? null : item.id)}
                      className="dh-cms-hero-slide__trigger"
                    >
                      <span className="dh-cms-hero-slide__summary">
                        <img
                          src={previewThumb}
                          alt=""
                          className="dh-cms-svc-thumb"
                          aria-hidden="true"
                        />
                        <span className="dh-cms-hero-slide__num">{numberStr}</span>
                        <span className="dh-cms-hero-slide__headline">{displayTitle}</span>
                        {!builtin && <span className="dh-cms-svc-badge">New</span>}
                      </span>
                      <span className="dh-cms-hero-slide__right">
                        {rowError ? (
                          <span className="dh-cms-svc-error-tag">Needs fix</span>
                        ) : (
                          builtin && hasEdit && <span className="dh-cms-hero-slide__edited">Edited</span>
                        )}
                        {isOpen ? (
                          <ChevronDown className="w-4 h-4" aria-hidden="true" />
                        ) : (
                          <ChevronRight className="w-4 h-4" aria-hidden="true" />
                        )}
                      </span>
                    </button>

                    <div className="dh-cms-svc-row-controls">
                      <button
                        type="button"
                        aria-label={`Move ${displayTitle} up`}
                        title="Move up"
                        disabled={idx === 0 || isBusy}
                        onClick={() => handleMoveService(idx, -1)}
                        className="dh-cms-svc-icon-btn"
                      >
                        <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Move ${displayTitle} down`}
                        title="Move down"
                        disabled={idx === homeServicesDraft.length - 1 || isBusy}
                        onClick={() => handleMoveService(idx, 1)}
                        className="dh-cms-svc-icon-btn"
                      >
                        <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Remove ${displayTitle}`}
                        title={
                          canRemove
                            ? 'Remove service'
                            : 'At least one service must remain'
                        }
                        disabled={!canRemove || isBusy}
                        onClick={() => setRemoveTarget(item)}
                        className="dh-cms-svc-icon-btn dh-cms-svc-icon-btn--danger"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {isOpen && (
                    <div id={`dh-home-svc-panel-${item.id}`} className="dh-cms-hero-slide__body">
                      {rowError && (
                        <p className="dh-cms-hero-error" role="alert">
                          {rowError}
                        </p>
                      )}

                      <div className="dh-cms-hero-field">
                        <div className="dh-cms-hero-field__top">
                          <label htmlFor={`svc-title-${item.id}`} className="dh-cms-hero-label">
                            Title {!builtin && '*'}
                          </label>
                          <span className="dh-cms-hero-counter">
                            {item.title.length}/{HOME_SERVICES_LIMITS.title}
                          </span>
                        </div>
                        <input
                          id={`svc-title-${item.id}`}
                          type="text"
                          maxLength={HOME_SERVICES_LIMITS.title}
                          value={item.title}
                          placeholder={builtinTitle || 'e.g. Mobile App Engineering'}
                          onChange={(e) => {
                            const val = e.target.value.slice(0, HOME_SERVICES_LIMITS.title);
                            updateItem(item.id, (curr) => {
                              if (curr.isNewUnsaved) {
                                const otherSlugs = homeServicesDraft
                                  .filter((s) => s.id !== curr.id)
                                  .map((s) => s.slug);
                                return {
                                  ...curr,
                                  title: val,
                                  slug: createUniqueServiceSlug(
                                    val || 'new-service',
                                    otherSlugs
                                  ),
                                };
                              }
                              return { ...curr, title: val };
                            });
                          }}
                          className="dh-cms-hero-input"
                        />
                        <p className="dh-cms-hero-helper">
                          Page link: <code>{detailRoute}</code>
                        </p>
                      </div>

                      <div className="dh-cms-hero-field">
                        <div className="dh-cms-hero-field__top">
                          <label htmlFor={`svc-desc-${item.id}`} className="dh-cms-hero-label">
                            Short summary
                          </label>
                          <span className="dh-cms-hero-counter">
                            {item.description.length}/{HOME_SERVICES_LIMITS.description}
                          </span>
                        </div>
                        <textarea
                          id={`svc-desc-${item.id}`}
                          rows={2}
                          maxLength={HOME_SERVICES_LIMITS.description}
                          value={item.description}
                          placeholder={
                            builtinDesc ||
                            'Concise capability summary shown on the home page and /services cards.'
                          }
                          onChange={(e) => {
                            const val = e.target.value.slice(0, HOME_SERVICES_LIMITS.description);
                            updateItem(item.id, (curr) => ({ ...curr, description: val }));
                          }}
                          className="dh-cms-hero-textarea"
                        />
                      </div>

                      {!builtin && (
                        <div className="dh-cms-hero-field">
                          <div className="dh-cms-hero-field__top">
                            <label htmlFor={`svc-page-desc-${item.id}`} className="dh-cms-hero-label">
                              Detail page description
                            </label>
                            <div className="dh-cms-hero-field__actions">
                              <WritePreviewSwitch
                                mode={richMode}
                                onChange={(mode) =>
                                  setRichModes((prev) => ({ ...prev, [item.id]: mode }))
                                }
                              />
                              <span className="dh-cms-hero-counter">
                                {item.pageDescription.length}/{HOME_SERVICES_LIMITS.pageDescription}
                              </span>
                            </div>
                          </div>

                          {richMode === 'write' ? (
                            <>
                              <RichTextToolbar
                                textareaRef={{
                                  get current() {
                                    return detailTextareaRefs.current[item.id] ?? null;
                                  },
                                }}
                                value={item.pageDescription}
                                onChange={(nextValue) =>
                                  updateItem(item.id, (curr) => ({
                                    ...curr,
                                    pageDescription: nextValue.slice(
                                      0,
                                      HOME_SERVICES_LIMITS.pageDescription
                                    ),
                                  }))
                                }
                              />
                              <textarea
                                id={`svc-page-desc-${item.id}`}
                                ref={(el) => {
                                  detailTextareaRefs.current[item.id] = el;
                                }}
                                rows={7}
                                maxLength={HOME_SERVICES_LIMITS.pageDescription}
                                value={item.pageDescription}
                                placeholder="Describe deliverables, technical stack, milestones, and engagement outcomes shown at the service detail page..."
                                onChange={(e) => {
                                  const val = e.target.value.slice(
                                    0,
                                    HOME_SERVICES_LIMITS.pageDescription
                                  );
                                  updateItem(item.id, (curr) => ({
                                    ...curr,
                                    pageDescription: val,
                                  }));
                                }}
                                onKeyDown={(e) =>
                                  handleRichTextKeyDown(
                                    e,
                                    detailTextareaRefs.current[item.id] ?? null,
                                    item.pageDescription,
                                    (nextValue) =>
                                      updateItem(item.id, (curr) => ({
                                        ...curr,
                                        pageDescription: nextValue.slice(
                                          0,
                                          HOME_SERVICES_LIMITS.pageDescription
                                        ),
                                      }))
                                  )
                                }
                                className="dh-cms-hero-textarea"
                              />
                            </>
                          ) : (
                            <div className="dh-cms-svc-richtext-preview">
                              <RichTextPreview
                                text={item.pageDescription}
                                emptyMessage="Add detail content in Write mode to preview the service page."
                              />
                            </div>
                          )}
                        </div>
                      )}

                      <div className="dh-cms-hero-grid-2">
                        {([
                          {
                            theme: 'light' as const,
                            label: 'Light theme image',
                            src: currentLight,
                            hasOverride: Boolean(item.imageLight.trim()),
                            slotKey: lightSlotKey,
                            field: 'imageLight' as const,
                          },
                          {
                            theme: 'dark' as const,
                            label: 'Dark theme image',
                            src: currentDark,
                            hasOverride: Boolean(item.imageDark.trim()),
                            slotKey: darkSlotKey,
                            field: 'imageDark' as const,
                          },
                        ]).map((slot) => {
                          const isUploading = uploadingServiceSlot === slot.slotKey;
                          const isSlotBusy = uploadingServiceSlot !== null || savingAction !== null;
                          const err = serviceUploadErrors[slot.slotKey];
                          const linkVal = pastedServiceLinks[slot.slotKey] ?? '';
                          return (
                            <div key={slot.slotKey} className="dh-cms-svc-slot">
                              <span className="dh-cms-hero-label">{slot.label}</span>
                              <div className="dh-cms-svc-preview">
                                <img src={slot.src} alt={`${displayTitle} ${slot.label}`} />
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
                                    void handleServiceCardImageUpload(item.id, slot.theme, file);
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
                                      <Loader2
                                        className="w-3.5 h-3.5 animate-spin"
                                        aria-hidden="true"
                                      />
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
                                      updateItem(item.id, (curr) => ({ ...curr, [slot.field]: '' }));
                                    }}
                                    className="dh-cms-hero-text-btn"
                                  >
                                    Use default image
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
                                    onClick={() => handleServiceCardPastedLink(item.id, slot.theme)}
                                    className="dh-cms-hero-btn dh-cms-hero-btn--secondary shrink-0"
                                  >
                                    Apply
                                  </button>
                                </div>
                                <p className="dh-cms-hero-helper">
                                  Requires an http:// or https:// image URL. Uploading is recommended for reliability.
                                </p>
                              </div>
                              {err && <p className="dh-cms-hero-error">{err}</p>}
                            </div>
                          );
                        })}
                      </div>

                      <p className="dh-cms-hero-helper">
                        Recommended WebP, PNG, or JPEG under 300 KB. Light and dark each support their own image.
                      </p>

                      {builtin && hasEdit && (
                        <div className="dh-cms-hero-slide__footer">
                          <span />
                          <button
                            type="button"
                            disabled={isBusy}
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
                              updateItem(item.id, (curr) => ({
                                ...curr,
                                title: '',
                                description: '',
                                imageLight: '',
                                imageDark: '',
                                pageDescription: '',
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
                setHomeServicesDraft(savedBaseline);
                setServiceUploadErrors({});
                setPastedServiceLinks({});
                setValidationErrors({});
              }}
              disabled={!isHomeServicesDirty || isBusy}
              className="dh-cms-hero-btn dh-cms-hero-btn--secondary"
            >
              Discard
            </button>
            <button
              type="submit"
              disabled={!isHomeServicesDirty || isBusy}
              className="dh-cms-hero-btn dh-cms-hero-btn--primary"
            >
              {savingAction === 'homeServices' ? 'Saving...' : 'Save changes'}
            </button>
          </div>
        </div>
      </form>

      {/* Confirm Remove Service Dialog */}
      <PortalModal
        open={Boolean(removeTarget)}
        onClose={() => setRemoveTarget(null)}
        labelledBy="dh-remove-service-title"
        panelClassName="p-5 sm:p-6 max-w-md w-full space-y-4"
      >
        {removeTarget && (
          <>
            <div className="space-y-2">
              <h3
                id="dh-remove-service-title"
                className="text-base font-semibold"
                style={{ color: 'var(--portal-text)' }}
              >
                Remove service card?
              </h3>
              <p className="text-sm leading-relaxed" style={{ color: 'var(--portal-text-muted)' }}>
                This removes{' '}
                <strong style={{ color: 'var(--portal-text)' }}>
                  {removeTarget.title.trim() ||
                    (removeTarget.builtInKey &&
                      (TRANSLATIONS.en[BUILTIN_BY_ID[removeTarget.builtInKey]?.shortTitleKey] ||
                        TRANSLATIONS.en[BUILTIN_BY_ID[removeTarget.builtInKey]?.titleKey])) ||
                    'this service'}
                </strong>{' '}
                from your draft. Click Save changes afterward to publish the updated list.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRemoveTarget(null)}
                className="dh-cms-hero-btn dh-cms-hero-btn--secondary"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmRemove}
                className="dh-cms-hero-btn dh-cms-hero-btn--danger"
              >
                Remove
              </button>
            </div>
          </>
        )}
      </PortalModal>

      {/* Confirm Reset to Built-in Dialog */}
      <PortalModal
        open={resetConfirmOpen}
        onClose={() => setResetConfirmOpen(false)}
        labelledBy="dh-reset-services-title"
        panelClassName="p-5 sm:p-6 max-w-md w-full space-y-4"
      >
        <div className="space-y-2">
          <h3
            id="dh-reset-services-title"
            className="text-base font-semibold"
            style={{ color: 'var(--portal-text)' }}
          >
            Reset to built-in services?
          </h3>
          <p className="text-sm leading-relaxed" style={{ color: 'var(--portal-text-muted)' }}>
            This restores the original {HOME_SERVICE_CARDS.length} built-in service cards and clears custom entries in your draft. Save changes afterward to publish.
          </p>
        </div>
        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={() => setResetConfirmOpen(false)}
            className="dh-cms-hero-btn dh-cms-hero-btn--secondary"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirmResetBuiltins}
            className="dh-cms-hero-btn dh-cms-hero-btn--danger"
          >
            Reset list
          </button>
        </div>
      </PortalModal>
    </>
  );
};
