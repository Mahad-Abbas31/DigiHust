import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FileText, Image as ImageIcon, Check, RotateCcw,
  Plus, Trash2, Eye, Briefcase, Users, Layers, ExternalLink,
  DollarSign, HelpCircle, Info, PhoneCall, ChevronDown, ChevronRight, ArrowUp, ArrowDown, X, ShieldAlert, CheckCircle2,
  Mail, Download, Upload, Loader2, Award, MoreHorizontal
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  SiteContent,
  type HeroV6CardId, type SiteHeroContent, type SiteHomeFaqItem
} from '../../types';
import { DEFAULT_SITE_CONTENT } from '../../services/mockData';
import { PERMISSIONS } from '../../lib/permissions';
import { dbService, type SaveSiteContentResult } from '../../lib/dbService';
import { compressAvatarFile } from '../../lib/utils';
import { WorkContentTab } from './WorkContentTab';
import { TestimonialsContentTab } from './TestimonialsContentTab';
import { BlogContentTab } from './BlogContentTab';
import { ServicesCardsEditor } from './ServicesCardsEditor';
import { ServicesSlidesEditor } from './ServicesSlidesEditor';
import { SegmentedPillFilter } from '../ui/SegmentedPillFilter';
import { HOME_SERVICE_CARDS } from '../../lib/homeServicesContent';
import { SERVICES_HERO_BUILTIN_SLIDES } from '../../lib/servicesHeroContent';
import { CMS_FIELD_STATUS, type CmsTabId } from './cmsStatus';
import { syncDraft } from './draftSync';
import { CMS_TAB_LABELS, parseCmsTab } from './cmsTabs';
import { HERO_FRAMES } from '../../data/heroFrames';
import { FAQ_LIMITS, normalizeHomeFaqsDraft } from '../../lib/faqContent';
import { TRANSLATIONS } from '../../lib/i18n';
import {
  HERO_BUILTIN_SLIDES,
  HERO_DEFAULT_LINKS,
  HERO_V6_LIMITS,
  compactHeroV6ForSave,
  isValidHeroLink,
  normalizeHeroV6Draft,
  sanitizeHeroTextInput,
  type NormalizedHeroV6Draft,
} from '../../lib/heroContent';
import './SiteContentManager.css';

export const SiteContentManager: React.FC = () => {
  const { 
    siteContent, updateSiteContent, 
    resetSiteContent, currentTier, currentUser, showToast 
  } = useApp();

  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab: CmsTabId = parseCmsTab(searchParams.get('tab'));
  const setActiveTab = (tab: CmsTabId) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set('tab', tab);
      return next;
    });
  };

  const [savedFeedback, setSavedFeedback] = useState<string | null>(null);
  const [savingAction, setSavingAction] = useState<string | null>(null);
  const SAVE_ERROR_MSG = 'Could not save. Check your connection or your permissions.';

  // Helper to reliably resolve current active contact illustration
  const getResolvedContactIllustration = (content?: SiteContent | null): string => {
    if (!content) return '/contact-illustration.png';
    return (
      (content.customImages?.contactFormImage && content.customImages.contactFormImage !== '/contact-illustration.png' ? content.customImages.contactFormImage : null) ||
      (content.contact?.illustrationUrl && content.contact.illustrationUrl !== '/contact-illustration.png' ? content.contact.illustrationUrl : null) ||
      (content.contact?.formImageUrl && content.contact.formImageUrl !== '/contact-illustration.png' ? content.contact.formImageUrl : null) ||
      (content.contactIllustrationUrl && content.contactIllustrationUrl !== '/contact-illustration.png' ? content.contactIllustrationUrl : null) ||
      content.customImages?.contactFormImage ||
      content.contact?.illustrationUrl ||
      content.contactIllustrationUrl ||
      '/contact-illustration.png'
    );
  };

  const buildDraftSources = (content: SiteContent) => {
    const baseContact = content.contact || DEFAULT_SITE_CONTENT.contact;
    const resolvedIll = getResolvedContactIllustration(content);
    return {
      hero: content.hero || DEFAULT_SITE_CONTENT.hero,
      heroV6: normalizeHeroV6Draft(content.hero?.v6),
      howItWorksVideoUrl: content.howItWorksVideoUrl || '',
      about: content.about || DEFAULT_SITE_CONTENT.about,
      homeFaqs: normalizeHomeFaqsDraft(content.homeFaqs),
      contact: {
        ...baseContact,
        illustrationUrl: baseContact.illustrationUrl || resolvedIll,
        formImageUrl: baseContact.formImageUrl || resolvedIll,
      },
      careers: content.careers || {
        noPositionsMessage: "We're always looking for exceptional talent, but we don't have any open positions right now. Check back soon!",
        openPositions: [],
      },
      customImages: content.customImages || {},
    };
  };

  // Active drafts with robust default fallbacks
  const safeContent = siteContent || DEFAULT_SITE_CONTENT;
  const initialSourcesRef = useRef<ReturnType<typeof buildDraftSources> | null>(null);
  if (!initialSourcesRef.current) {
    initialSourcesRef.current = buildDraftSources(safeContent);
  }
  const lastSourceRef = useRef(initialSourcesRef.current);

  const [heroDraft, setHeroDraft] = useState(() => initialSourcesRef.current!.hero);
  const [heroV6Draft, setHeroV6Draft] = useState<NormalizedHeroV6Draft>(
    () => initialSourcesRef.current!.heroV6
  );
  const [openSlideIndex, setOpenSlideIndex] = useState<number | null>(0);
  const [cardLabelsOpen, setCardLabelsOpen] = useState(false);
  const [howItWorksVideoUrlDraft, setHowItWorksVideoUrlDraft] = useState(
    () => initialSourcesRef.current!.howItWorksVideoUrl
  );
  const [aboutDraft, setAboutDraft] = useState(() => initialSourcesRef.current!.about);
  const [homeFaqsDraft, setHomeFaqsDraft] = useState<SiteHomeFaqItem[]>(
    () => initialSourcesRef.current!.homeFaqs
  );
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [confirmDeleteFaqId, setConfirmDeleteFaqId] = useState<string | null>(null);
  const [contactDraft, setContactDraft] = useState(() => initialSourcesRef.current!.contact);
  const [careersDraft, setCareersDraft] = useState(() => initialSourcesRef.current!.careers);
  const [customImagesDraft, setCustomImagesDraft] = useState(() => initialSourcesRef.current!.customImages);

  // Newsletter & Illustration state
  const [newsletterSubscribers, setNewsletterSubscribers] = useState<Array<{ id: string; email: string; created_at: string }>>([]);
  const [isNewsletterLoading, setIsNewsletterLoading] = useState(false);
  const [newsletterSearch, setNewsletterSearch] = useState('');
  const [isUploadingIllustration, setIsUploadingIllustration] = useState(false);
  const [overflowOpen, setOverflowOpen] = useState(false);
  const overflowRef = useRef<HTMLDivElement | null>(null);
  const [servicesSubTab, setServicesSubTab] = useState<'slides' | 'cards'>('slides');
  const [servicesSlidesDirty, setServicesSlidesDirty] = useState(false);
  const [servicesCardsDirty, setServicesCardsDirty] = useState(false);

  const servicesSegmentOptions = useMemo(
    () => [
      {
        value: 'slides',
        label: `Slider slides (${SERVICES_HERO_BUILTIN_SLIDES.length})`,
        hasDot: servicesSlidesDirty,
      },
      {
        value: 'cards',
        label: `Capability cards (${HOME_SERVICE_CARDS.length})`,
        hasDot: servicesCardsDirty,
      },
    ],
    [servicesSlidesDirty, servicesCardsDirty]
  );

  const uploadAssetSafely = async (
    file: File,
    folder = 'site-assets',
    options?: { allowBase64Fallback?: boolean }
  ): Promise<string | null> => {
    const allowFallback = options?.allowBase64Fallback !== false;
    let finalUrl: string | null = null;
    try {
      finalUrl = await dbService.uploadSiteAsset(file, folder);
    } catch (uploadErr) {
      console.warn('Storage upload error:', uploadErr);
    }

    if (!finalUrl && allowFallback) {
      // Fallback to client-side compressed base64 data URL
      try {
        finalUrl = await compressAvatarFile(file, 1200, 0.85);
      } catch (compErr) {
        console.error('Image compression failed:', compErr);
      }
    }

    return finalUrl;
  };

  useEffect(() => {
    if (!overflowOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (overflowRef.current && !overflowRef.current.contains(event.target as Node)) {
        setOverflowOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOverflowOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [overflowOpen]);

  useEffect(() => {
    if (activeTab === 'newsletter') {
      setIsNewsletterLoading(true);
      dbService.fetchNewsletterSubscribers().then((data) => {
        setNewsletterSubscribers(data);
        setIsNewsletterLoading(false);
      });
    }
  }, [activeTab]);

  // Keep untouched drafts synchronized with latest cloud state without overwriting unsaved edits
  useEffect(() => {
    if (!siteContent) return;
    const prevSources = lastSourceRef.current;
    const nextSources = buildDraftSources(siteContent);
    lastSourceRef.current = nextSources;

    setHeroDraft((prev) => syncDraft(prev, prevSources.hero, nextSources.hero));
    setHeroV6Draft((prev) => syncDraft(prev, prevSources.heroV6, nextSources.heroV6));
    setHowItWorksVideoUrlDraft((prev) =>
      syncDraft(prev, prevSources.howItWorksVideoUrl, nextSources.howItWorksVideoUrl)
    );
    setAboutDraft((prev) => syncDraft(prev, prevSources.about, nextSources.about));
    setHomeFaqsDraft((prev) => syncDraft(prev, prevSources.homeFaqs, nextSources.homeFaqs));
    setContactDraft((prev) => syncDraft(prev, prevSources.contact, nextSources.contact));
    setCareersDraft((prev) => syncDraft(prev, prevSources.careers, nextSources.careers));
    setCustomImagesDraft((prev) =>
      syncDraft(prev, prevSources.customImages, nextSources.customImages)
    );
  }, [siteContent]);

  const canEdit = PERMISSIONS.canEditWebsiteContent(currentTier, currentUser);

  if (!canEdit) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center">
        <div className="p-8 rounded-3xl bg-[var(--bg-surface)] border border-[var(--p-danger-border)] shadow-xl max-w-md mx-auto">
          <ShieldAlert className="w-12 h-12 text-[var(--p-status-danger)] mx-auto mb-3" />
          <h2 className="font-display font-bold text-lg text-[var(--text-heading)] mb-1">Restricted Access</h2>
          <p className="text-xs text-[var(--text-body)] mb-4">
            Only management (CEO or managers) can access the Live Website CMS Studio.
          </p>
          <a
            href="/portal/dashboard"
            className="px-4 py-2 rounded-xl bg-[var(--brand-teal)] text-white text-xs font-bold"
          >
            Return to Dashboard
          </a>
        </div>
      </div>
    );
  }

  const triggerSaved = (msg: string = 'Changes saved successfully!') => {
    setSavedFeedback(msg);
    showToast(msg, 'success', 'Changes Saved', 4000);
    setTimeout(() => setSavedFeedback(null), 3500);
  };

  const triggerSaveError = () => {
    setSavedFeedback(null);
    showToast(SAVE_ERROR_MSG, 'error', 'Save Failed', 6000);
  };

  const runSaveAction = async (
    actionKey: string,
    action: () => Promise<SaveSiteContentResult>,
    successMsg: string
  ): Promise<boolean> => {
    if (savingAction) return false;
    setSavingAction(actionKey);
    setSavedFeedback(null);
    try {
      const res = await action();
      if (res.ok) {
        triggerSaved(successMsg);
        return true;
      }
      triggerSaveError();
      return false;
    } finally {
      setSavingAction(null);
    }
  };

  // Section Save Handlers
  const savedHeroV6Baseline = normalizeHeroV6Draft(safeContent.hero?.v6);
  const isHeroDirty = JSON.stringify(heroV6Draft) !== JSON.stringify(savedHeroV6Baseline);
  const isPrimaryLinkValid = isValidHeroLink(heroV6Draft.ctaPrimary.link);
  const isSecondaryLinkValid = isValidHeroLink(heroV6Draft.ctaSecondary.link);

  const handleSaveHero = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isPrimaryLinkValid || !isSecondaryLinkValid) return;
    const compactedV6 = compactHeroV6ForSave(heroV6Draft);
    const nextHero: SiteHeroContent = { ...heroDraft };
    if (compactedV6) {
      nextHero.v6 = compactedV6;
    } else {
      delete nextHero.v6;
    }
    await runSaveAction(
      'hero',
      () => updateSiteContent({
        hero: nextHero,
        howItWorksVideoUrl: howItWorksVideoUrlDraft,
      }),
      'Hero section updated!'
    );
  };

  const handleDiscardHero = () => {
    setHeroV6Draft(savedHeroV6Baseline);
  };

  const handleSaveAbout = async (e: React.FormEvent) => {
    e.preventDefault();
    await runSaveAction(
      'about',
      () => updateSiteContent('about', aboutDraft),
      'Company story & mission updated!'
    );
  };

  const handleSaveContact = async (e: React.FormEvent) => {
    e.preventDefault();
    const illUrl = (contactDraft as any).illustrationUrl || (contactDraft as any).formImageUrl || getResolvedContactIllustration(safeContent);
    const updatedContact = {
      ...contactDraft,
      illustrationUrl: illUrl,
      formImageUrl: illUrl,
    };
    const updatedCustomImages = {
      ...customImagesDraft,
      contactFormImage: illUrl,
    };

    // Atomically persist all contact illustration properties in one transaction
    const ok = await runSaveAction(
      'contact',
      () => updateSiteContent({
        contact: updatedContact,
        contactIllustrationUrl: illUrl,
        customImages: updatedCustomImages,
      } as any),
      'Contact information and illustration updated!'
    );
    if (ok) {
      setContactDraft(updatedContact);
      setCustomImagesDraft(updatedCustomImages);
    }
  };

  const handleExportNewsletterCsv = () => {
    if (newsletterSubscribers.length === 0) {
      showToast('No subscribers to export.', 'info');
      return;
    }
    const header = 'ID,Email,Subscribed Date\n';
    const rows = newsletterSubscribers.map((s) => `"${s.id}","${s.email}","${s.created_at}"`).join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `digihust_newsletter_subscribers_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Subscribers exported to CSV successfully.', 'success');
  };

  const handleIllustrationUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingIllustration(true);
    try {
      let finalUrl: string | null = null;
      try {
        finalUrl = await dbService.uploadSiteAsset(file, 'contact');
      } catch (uploadErr) {
        console.warn('Storage upload error, falling back to local compression:', uploadErr);
      }

      if (!finalUrl) {
        // Fallback to client-side compressed base64 data URL
        finalUrl = await compressAvatarFile(file, 900, 0.85);
      }

      if (finalUrl) {
        const updatedContact = {
          ...contactDraft,
          illustrationUrl: finalUrl,
          formImageUrl: finalUrl,
        };
        setContactDraft(updatedContact);
        const updatedCustomImages = {
          ...customImagesDraft,
          contactFormImage: finalUrl,
        };
        setCustomImagesDraft(updatedCustomImages);

        // Atomically persist all contact illustration properties in one transaction
        const res = await updateSiteContent({
          contact: updatedContact,
          contactIllustrationUrl: finalUrl,
          customImages: updatedCustomImages,
        } as any);

        if (res.ok) {
          showToast('Contact form illustration uploaded and saved!', 'success');
        } else {
          triggerSaveError();
        }
      } else {
        showToast('Failed to process image file.', 'error');
      }
    } catch (err) {
      console.error('Illustration upload error:', err);
      showToast('Error uploading image.', 'error');
    } finally {
      setIsUploadingIllustration(false);
      e.target.value = '';
    }
  };

  const handleSaveCareers = async (e: React.FormEvent) => {
    e.preventDefault();
    const openPositions = (careersDraft.openPositions || []).map((pos) => ({
      ...pos,
      applyUrl: pos.applyUrl?.trim() || undefined,
    }));
    if (openPositions.some((pos) => pos.applyUrl && !pos.applyUrl.startsWith('https://'))) {
      showToast('Every application form link must start with https://', 'error');
      return;
    }
    const cleaned = { ...careersDraft, openPositions };
    const ok = await runSaveAction(
      'careers',
      () => updateSiteContent('careers', cleaned),
      'Careers page updated!'
    );
    if (ok) {
      setCareersDraft(cleaned);
    }
  };

  // Create Handlers
  const handleSaveHomeFaqs = async (e: React.FormEvent) => {
    e.preventDefault();
    const validItems = homeFaqsDraft
      .filter((item) => item.question.trim() && item.answer.trim())
      .map((item) => ({
        id: item.id,
        question: item.question.trim(),
        answer: item.answer.trim(),
      }));
    if (validItems.length === 0) return;

    const ok = await runSaveAction(
      'faqs',
      () => updateSiteContent('homeFaqs', validItems),
      'FAQs updated!'
    );
    if (ok && validItems.length !== homeFaqsDraft.length) {
      setHomeFaqsDraft(validItems);
    }
  };

  const handleResetHomeFaqs = async () => {
    if (!window.confirm('Reset FAQs back to the built-in default questions? Any custom FAQs will be cleared.')) {
      return;
    }
    const ok = await runSaveAction(
      'faqs-reset',
      () => updateSiteContent('homeFaqs', undefined),
      'FAQs reset to built-in defaults!'
    );
    if (ok) {
      setHomeFaqsDraft(normalizeHomeFaqsDraft(undefined));
      setOpenFaqIndex(0);
      setConfirmDeleteFaqId(null);
    }
  };

  const activeTabId: CmsTabId = activeTab;
  const activeTabLabel = CMS_TAB_LABELS[activeTabId] || 'Hero Section';
  const activeTabStatus = CMS_FIELD_STATUS[activeTabId];

  const handleResetDefaults = async () => {
    setOverflowOpen(false);
    const confirmText = window.prompt(
      'DANGER: This action replaces all live website content (services, blogs, case studies, images) with default placeholder templates.\n\nTo confirm, type "RESET" below:'
    );
    if (confirmText === 'RESET') {
      await runSaveAction(
        'reset',
        () => resetSiteContent(),
        'Website restored to defaults!'
      );
    } else if (confirmText !== null) {
      showToast('Reset cancelled: verification text did not match.', 'info');
    }
  };

  return (
    <div className="dh-cms-shell">
      <div className="dh-cms-main">
        <header className="dh-cms-header">
          <div className="dh-cms-header__meta">
            <h2 className="dh-cms-header__title">{activeTabLabel}</h2>
            {activeTabStatus && (
              <p className="dh-cms-header__status">
                <span
                  aria-hidden="true"
                  className={`dh-cms-header__dot ${
                    activeTabStatus.status === 'NOT_ON_SITE' ? 'dh-cms-header__dot--pending' : ''
                  }`}
                />
                <span>
                  {activeTabStatus.label}
                  {activeTabStatus.helper ? ` — ${activeTabStatus.helper}` : ''}
                  {activeTabStatus.partialNote ? ` (${activeTabStatus.partialNote})` : ''}
                </span>
              </p>
            )}
          </div>

          <div className="dh-cms-header__actions">
            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="dh-cms-preview-btn"
            >
              <span>Preview site</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>

            <div className="dh-cms-overflow" ref={overflowRef}>
              <button
                type="button"
                onClick={() => setOverflowOpen((prev) => !prev)}
                aria-label="More actions"
                aria-haspopup="menu"
                aria-expanded={overflowOpen}
                className="dh-cms-overflow__btn"
              >
                <MoreHorizontal className="w-4 h-4" aria-hidden="true" />
              </button>
              {overflowOpen && (
                <div role="menu" className="dh-cms-overflow__menu">
                  <button
                    type="button"
                    role="menuitem"
                    disabled={savingAction !== null}
                    onClick={handleResetDefaults}
                    className="dh-cms-overflow__item"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{savingAction === 'reset' ? 'Saving...' : 'Reset to defaults'}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {savedFeedback && (
          <div className="p-3.5 rounded-2xl bg-[var(--p-success-soft)] border border-[var(--p-success-border)] text-[var(--p-status-active)] text-xs font-bold flex items-center justify-between">
            <span className="flex items-center gap-2">
              <Check className="w-4 h-4" />
              <span>{savedFeedback}</span>
            </span>
            <span className="text-[10px] uppercase">Live In Storage</span>
          </div>
        )}

      {/* ── TAB 1: HERO & PITCH ── */}
      {activeTab === 'hero' && (
        <form onSubmit={handleSaveHero} className="dh-cms-hero-form">
          <p className="dh-cms-hero-note">
            Text entered here applies to English and to any language without its own translation. Empty fields use the built-in text.
          </p>

          {/* a) Headline slides */}
          <section className="dh-cms-hero-section" aria-labelledby="dh-hero-slides-heading">
            <div className="dh-cms-hero-section__head">
              <div>
                <h3 id="dh-hero-slides-heading" className="dh-cms-hero-section__title">
                  Headline slides
                </h3>
                <p className="dh-cms-hero-section__desc">
                  Five rotating two-line headlines and their supporting sub-lines. Both lines must be filled to override a slide headline.
                </p>
              </div>
            </div>

            <div className="dh-cms-hero-accordion">
              {HERO_BUILTIN_SLIDES.map((builtin, idx) => {
                const slide = heroV6Draft.slides[idx] || { line1: '', highlight: '', sub: '' };
                const isOpen = openSlideIndex === idx;
                const hasHeadOverride = Boolean(slide.line1.trim() && slide.highlight.trim());
                const hasAnyEdit = Boolean(slide.line1.trim() || slide.highlight.trim() || slide.sub.trim());
                const collapsedTitle = hasHeadOverride
                  ? `${slide.line1.trim()} ${slide.highlight.trim()}`
                  : `${builtin.line1} ${builtin.highlight}`;
                const previewLine1 = hasHeadOverride ? slide.line1.trim() : builtin.line1;
                const previewHighlight = hasHeadOverride ? slide.highlight.trim() : builtin.highlight;

                return (
                  <div key={builtin.id} className="dh-cms-hero-slide">
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={`dh-hero-slide-panel-${idx}`}
                      onClick={() => setOpenSlideIndex(isOpen ? null : idx)}
                      className="dh-cms-hero-slide__trigger"
                    >
                      <span className="dh-cms-hero-slide__summary">
                        <span className="dh-cms-hero-slide__num">{idx + 1}</span>
                        <span className="dh-cms-hero-slide__headline">{collapsedTitle}</span>
                      </span>
                      <span className="dh-cms-hero-slide__right">
                        {hasAnyEdit && <span className="dh-cms-hero-slide__edited">Edited</span>}
                        {isOpen ? (
                          <ChevronDown className="w-4 h-4" aria-hidden="true" />
                        ) : (
                          <ChevronRight className="w-4 h-4" aria-hidden="true" />
                        )}
                      </span>
                    </button>

                    {isOpen && (
                      <div id={`dh-hero-slide-panel-${idx}`} className="dh-cms-hero-slide__body">
                        <div className="dh-cms-hero-grid-2">
                          <div className="dh-cms-hero-field">
                            <div className="dh-cms-hero-field__top">
                              <label htmlFor={`hero-slide-${idx}-line1`} className="dh-cms-hero-label">
                                Line 1
                              </label>
                              <span className="dh-cms-hero-counter">
                                {slide.line1.length}/{HERO_V6_LIMITS.line1}
                              </span>
                            </div>
                            <input
                              id={`hero-slide-${idx}-line1`}
                              type="text"
                              maxLength={HERO_V6_LIMITS.line1}
                              value={slide.line1}
                              placeholder={builtin.line1}
                              onChange={(e) => {
                                const cleaned = sanitizeHeroTextInput(e.target.value).slice(0, HERO_V6_LIMITS.line1);
                                setHeroV6Draft((prev) => ({
                                  ...prev,
                                  slides: prev.slides.map((item, i) =>
                                    i === idx ? { ...item, line1: cleaned } : item
                                  ),
                                }));
                              }}
                              className="dh-cms-hero-input"
                            />
                          </div>

                          <div className="dh-cms-hero-field">
                            <div className="dh-cms-hero-field__top">
                              <label htmlFor={`hero-slide-${idx}-highlight`} className="dh-cms-hero-label">
                                Highlighted line 2
                              </label>
                              <span className="dh-cms-hero-counter">
                                {slide.highlight.length}/{HERO_V6_LIMITS.highlight}
                              </span>
                            </div>
                            <input
                              id={`hero-slide-${idx}-highlight`}
                              type="text"
                              maxLength={HERO_V6_LIMITS.highlight}
                              value={slide.highlight}
                              placeholder={builtin.highlight}
                              onChange={(e) => {
                                const cleaned = sanitizeHeroTextInput(e.target.value).slice(0, HERO_V6_LIMITS.highlight);
                                setHeroV6Draft((prev) => ({
                                  ...prev,
                                  slides: prev.slides.map((item, i) =>
                                    i === idx ? { ...item, highlight: cleaned } : item
                                  ),
                                }));
                              }}
                              className="dh-cms-hero-input"
                            />
                          </div>
                        </div>

                        <div className="dh-cms-hero-field">
                          <div className="dh-cms-hero-field__top">
                            <label htmlFor={`hero-slide-${idx}-sub`} className="dh-cms-hero-label">
                              Sub-line
                            </label>
                            <span className="dh-cms-hero-counter">
                              {slide.sub.length}/{HERO_V6_LIMITS.sub}
                            </span>
                          </div>
                          <input
                            id={`hero-slide-${idx}-sub`}
                            type="text"
                            maxLength={HERO_V6_LIMITS.sub}
                            value={slide.sub}
                            placeholder={builtin.sub}
                            onChange={(e) => {
                              const cleaned = sanitizeHeroTextInput(e.target.value).slice(0, HERO_V6_LIMITS.sub);
                              setHeroV6Draft((prev) => ({
                                ...prev,
                                slides: prev.slides.map((item, i) =>
                                  i === idx ? { ...item, sub: cleaned } : item
                                ),
                              }));
                            }}
                            className="dh-cms-hero-input"
                          />
                          <p className="dh-cms-hero-helper">
                            Keep lines concise so the headline fits without clipping or breaking the scramble animation.
                          </p>
                        </div>

                        <div className="dh-cms-hero-slide__footer">
                          <div className="dh-cms-hero-preview" aria-label="Headline preview">
                            <span>{previewLine1}</span>
                            <span className="dh-cms-hero-preview__highlight">{previewHighlight}</span>
                          </div>

                          {hasAnyEdit && (
                            <button
                              type="button"
                              onClick={() => {
                                setHeroV6Draft((prev) => ({
                                  ...prev,
                                  slides: prev.slides.map((item, i) =>
                                    i === idx ? { line1: '', highlight: '', sub: '' } : item
                                  ),
                                }));
                              }}
                              className="dh-cms-hero-text-btn"
                            >
                              Use built-in text
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* b) Buttons */}
          <section className="dh-cms-hero-section" aria-labelledby="dh-hero-buttons-heading">
            <div className="dh-cms-hero-section__head">
              <div>
                <h3 id="dh-hero-buttons-heading" className="dh-cms-hero-section__title">
                  Buttons
                </h3>
                <p className="dh-cms-hero-section__desc">
                  Primary and secondary call-to-action labels and destinations. Links accept internal /paths or https:// URLs.
                </p>
              </div>
            </div>

            <div className="dh-cms-hero-grid-2">
              <div className="dh-cms-hero-field">
                <label htmlFor="hero-cta-primary-label" className="dh-cms-hero-label">
                  Primary button label
                </label>
                <input
                  id="hero-cta-primary-label"
                  type="text"
                  value={heroV6Draft.ctaPrimary.label}
                  placeholder="Get a Proposal in 24h"
                  onChange={(e) => {
                    const cleaned = sanitizeHeroTextInput(e.target.value);
                    setHeroV6Draft((prev) => ({
                      ...prev,
                      ctaPrimary: { ...prev.ctaPrimary, label: cleaned },
                    }));
                  }}
                  className="dh-cms-hero-input"
                />
              </div>

              <div className="dh-cms-hero-field">
                <label htmlFor="hero-cta-primary-link" className="dh-cms-hero-label">
                  Primary button link
                </label>
                <input
                  id="hero-cta-primary-link"
                  type="text"
                  value={heroV6Draft.ctaPrimary.link}
                  placeholder={HERO_DEFAULT_LINKS.primary}
                  onChange={(e) => {
                    const nextLink = e.target.value;
                    setHeroV6Draft((prev) => ({
                      ...prev,
                      ctaPrimary: { ...prev.ctaPrimary, link: nextLink },
                    }));
                  }}
                  className={`dh-cms-hero-input ${!isPrimaryLinkValid ? 'dh-cms-hero-input--invalid' : ''}`}
                />
                {!isPrimaryLinkValid && (
                  <p className="dh-cms-hero-error">
                    Enter a path starting with / (not //) or an https:// URL.
                  </p>
                )}
              </div>

              <div className="dh-cms-hero-field">
                <label htmlFor="hero-cta-secondary-label" className="dh-cms-hero-label">
                  Secondary button label
                </label>
                <input
                  id="hero-cta-secondary-label"
                  type="text"
                  value={heroV6Draft.ctaSecondary.label}
                  placeholder="See Our Work"
                  onChange={(e) => {
                    const cleaned = sanitizeHeroTextInput(e.target.value);
                    setHeroV6Draft((prev) => ({
                      ...prev,
                      ctaSecondary: { ...prev.ctaSecondary, label: cleaned },
                    }));
                  }}
                  className="dh-cms-hero-input"
                />
              </div>

              <div className="dh-cms-hero-field">
                <label htmlFor="hero-cta-secondary-link" className="dh-cms-hero-label">
                  Secondary button link
                </label>
                <input
                  id="hero-cta-secondary-link"
                  type="text"
                  value={heroV6Draft.ctaSecondary.link}
                  placeholder={HERO_DEFAULT_LINKS.secondary}
                  onChange={(e) => {
                    const nextLink = e.target.value;
                    setHeroV6Draft((prev) => ({
                      ...prev,
                      ctaSecondary: { ...prev.ctaSecondary, link: nextLink },
                    }));
                  }}
                  className={`dh-cms-hero-input ${!isSecondaryLinkValid ? 'dh-cms-hero-input--invalid' : ''}`}
                />
                {!isSecondaryLinkValid && (
                  <p className="dh-cms-hero-error">
                    Enter a path starting with / (not //) or an https:// URL.
                  </p>
                )}
              </div>
            </div>
          </section>

          {/* c) Trust points */}
          <section className="dh-cms-hero-section" aria-labelledby="dh-hero-trust-heading">
            <div className="dh-cms-hero-section__head">
              <div>
                <h3 id="dh-hero-trust-heading" className="dh-cms-hero-section__title">
                  Trust points
                </h3>
                <p className="dh-cms-hero-section__desc">
                  Three short guarantee highlights displayed beneath the hero buttons.
                </p>
              </div>
            </div>

            <div className="dh-cms-hero-grid-3">
              {[
                { label: 'Trust point 1', placeholder: 'Milestone guarantee' },
                { label: 'Trust point 2', placeholder: 'Verified specialists' },
                { label: 'Trust point 3', placeholder: 'Proposal in 24h' },
              ].map((meta, idx) => {
                const val = heroV6Draft.trust[idx] || '';
                return (
                  <div key={idx} className="dh-cms-hero-field">
                    <div className="dh-cms-hero-field__top">
                      <label htmlFor={`hero-trust-${idx}`} className="dh-cms-hero-label">
                        {meta.label}
                      </label>
                      <span className="dh-cms-hero-counter">
                        {val.length}/{HERO_V6_LIMITS.trust}
                      </span>
                    </div>
                    <input
                      id={`hero-trust-${idx}`}
                      type="text"
                      maxLength={HERO_V6_LIMITS.trust}
                      value={val}
                      placeholder={meta.placeholder}
                      onChange={(e) => {
                        const cleaned = sanitizeHeroTextInput(e.target.value).slice(0, HERO_V6_LIMITS.trust);
                        setHeroV6Draft((prev) => {
                          const nextTrust: [string, string, string] = [...prev.trust];
                          nextTrust[idx] = cleaned;
                          return { ...prev, trust: nextTrust };
                        });
                      }}
                      className="dh-cms-hero-input"
                    />
                  </div>
                );
              })}
            </div>
          </section>

          {/* d) Card labels */}
          <section className="dh-cms-hero-section" aria-labelledby="dh-hero-cards-heading">
            <button
              type="button"
              aria-expanded={cardLabelsOpen}
              aria-controls="dh-hero-card-labels-panel"
              onClick={() => setCardLabelsOpen((prev) => !prev)}
              className="dh-cms-hero-collapse-btn"
            >
              <div>
                <h3 id="dh-hero-cards-heading" className="dh-cms-hero-section__title">
                  Card labels
                </h3>
                <p className="dh-cms-hero-section__desc">
                  Card images are files in public/images/hero and are not editable here.
                </p>
              </div>
              {cardLabelsOpen ? (
                <ChevronDown className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <ChevronRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
            </button>

            {cardLabelsOpen && (
              <div id="dh-hero-card-labels-panel" className="dh-cms-hero-cards-body dh-cms-hero-grid-2">
                {HERO_FRAMES.map((frame) => {
                  const cardId = frame.id as HeroV6CardId;
                  const val = heroV6Draft.cardLabels[cardId] || '';
                  return (
                    <div key={frame.id} className="dh-cms-hero-field">
                      <div className="dh-cms-hero-field__top">
                        <label htmlFor={`hero-card-label-${frame.id}`} className="dh-cms-hero-label">
                          {frame.label}
                        </label>
                        <span className="dh-cms-hero-counter">
                          {val.length}/{HERO_V6_LIMITS.cardLabel}
                        </span>
                      </div>
                      <input
                        id={`hero-card-label-${frame.id}`}
                        type="text"
                        maxLength={HERO_V6_LIMITS.cardLabel}
                        value={val}
                        placeholder={frame.shortLabel || frame.label}
                        onChange={(e) => {
                          const cleaned = sanitizeHeroTextInput(e.target.value).slice(0, HERO_V6_LIMITS.cardLabel);
                          setHeroV6Draft((prev) => ({
                            ...prev,
                            cardLabels: {
                              ...prev.cardLabels,
                              [cardId]: cleaned,
                            },
                          }));
                        }}
                        className="dh-cms-hero-input"
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Sticky bottom Save bar */}
          <div className="dh-cms-hero-savebar">
            <span className="dh-cms-hero-savebar__status">
              {isHeroDirty ? 'Unsaved changes' : 'No unsaved changes'}
            </span>
            <div className="dh-cms-hero-savebar__actions">
              <button
                type="button"
                onClick={handleDiscardHero}
                disabled={!isHeroDirty || savingAction !== null}
                className="dh-cms-hero-btn dh-cms-hero-btn--secondary"
              >
                Discard
              </button>
              <button
                type="submit"
                disabled={!isHeroDirty || !isPrimaryLinkValid || !isSecondaryLinkValid || savingAction !== null}
                className="dh-cms-hero-btn dh-cms-hero-btn--primary"
              >
                {savingAction === 'hero' ? 'Saving...' : 'Save changes'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* ── TAB: SERVICES (MERGED SLIDES & CAPABILITY CARDS) ── */}
      {activeTab === 'services' && (
        <div className="dh-cms-services-wrap">
          <div className="dh-cms-services-top">
            <SegmentedPillFilter
              options={servicesSegmentOptions}
              value={servicesSubTab}
              onChange={(val) => setServicesSubTab(val as 'slides' | 'cards')}
              ariaLabel="Services sections"
            />
            <div className="dh-cms-services-subbar">
              <p className="dh-cms-hero-note">
                {servicesSubTab === 'slides'
                  ? `These are the ${SERVICES_HERO_BUILTIN_SLIDES.length} slides at the top of /services.`
                  : `These ${HOME_SERVICE_CARDS.length} cards appear on /services and on the home page.`}
              </p>
              <a
                href="/services"
                target="_blank"
                rel="noopener noreferrer"
                className="dh-cms-preview-btn"
              >
                <span>Preview /services</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>

          <div hidden={servicesSubTab !== 'slides'}>
            <ServicesSlidesEditor
              siteContent={safeContent}
              savingAction={savingAction}
              runSaveAction={runSaveAction}
              updateSiteContent={updateSiteContent}
              introNote=""
              showPreviewLink={false}
              onDirtyChange={setServicesSlidesDirty}
            />
          </div>

          <div hidden={servicesSubTab !== 'cards'}>
            <ServicesCardsEditor
              siteContent={safeContent}
              savingAction={savingAction}
              runSaveAction={runSaveAction}
              updateSiteContent={updateSiteContent}
              introNote=""
              onDirtyChange={setServicesCardsDirty}
            />
          </div>
        </div>
      )}


        {/* ── TAB: WORK PROJECTS & CASE STUDIES (V2) ── */}
        {activeTab === 'work' && (
          <WorkContentTab
            siteContent={safeContent}
            updateSiteContent={updateSiteContent}
            showToast={showToast}
            uploadAssetSafely={uploadAssetSafely}
          />
        )}

      {/* ── TAB 4: CLIENT TESTIMONIALS ── */}
      {activeTab === 'testimonials' && (
        <TestimonialsContentTab
          siteContent={safeContent}
          updateSiteContent={updateSiteContent}
          showToast={showToast}
          uploadAssetSafely={uploadAssetSafely}
        />
      )}

      {/* ── TAB 7: BLOG & TECHNICAL INSIGHTS STUDIO ── */}
      {activeTab === 'blog' && (
        <BlogContentTab
          siteContent={safeContent}
          currentUser={currentUser}
          updateSiteContent={updateSiteContent}
          showToast={showToast}
          uploadAssetSafely={uploadAssetSafely}
        />
      )}

      {/* ── TAB 8: FAQS ── */}
      {activeTab === 'faqs' && (() => {
        const savedHomeFaqsBaseline = normalizeHomeFaqsDraft(safeContent.homeFaqs);
        const isFaqsDirty = JSON.stringify(homeFaqsDraft) !== JSON.stringify(savedHomeFaqsBaseline);
        const hasCustomHomeFaqs = Array.isArray(safeContent.homeFaqs) && safeContent.homeFaqs.length > 0;
        const incompleteRows = homeFaqsDraft
          .map((item, idx) => (!item.question.trim() || !item.answer.trim() ? `#${idx + 1}` : null))
          .filter((label): label is string => label !== null);
        const validCount = homeFaqsDraft.length - incompleteRows.length;

        const moveFaq = (from: number, to: number) => {
          if (to < 0 || to >= homeFaqsDraft.length) return;
          setHomeFaqsDraft((prev) => {
            const next = [...prev];
            const [moved] = next.splice(from, 1);
            next.splice(to, 0, moved);
            return next;
          });
          setOpenFaqIndex((prevOpen) => {
            if (prevOpen === from) return to;
            if (prevOpen === to) return from;
            return prevOpen;
          });
        };

        return (
          <form onSubmit={handleSaveHomeFaqs} className="dh-cms-hero-form">
            <p className="dh-cms-hero-note">
              Applies to English and to any language without its own FAQ translation.
            </p>

            <section className="dh-cms-hero-section" aria-labelledby="dh-faqs-heading">
              <div className="dh-cms-hero-section__head">
                <div>
                  <h3 id="dh-faqs-heading" className="dh-cms-hero-section__title">
                    Home page FAQs ({homeFaqsDraft.length}/{FAQ_LIMITS.maxItems})
                  </h3>
                  <p className="dh-cms-hero-section__desc">
                    Questions shown in the Frequently Asked Questions section on the home page.
                  </p>
                </div>

                {(hasCustomHomeFaqs || isFaqsDirty) && (
                  <button
                    type="button"
                    disabled={savingAction !== null}
                    onClick={handleResetHomeFaqs}
                    className="dh-cms-hero-text-btn"
                  >
                    Reset to built-in FAQs
                  </button>
                )}
              </div>

              <div className="dh-cms-hero-accordion">
                {homeFaqsDraft.map((item, idx) => {
                  const isOpen = openFaqIndex === idx;
                  const isIncomplete = !item.question.trim() || !item.answer.trim();
                  const isConfirmingDelete = confirmDeleteFaqId === item.id;

                  return (
                    <div key={item.id} className="dh-cms-hero-slide">
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        aria-controls={`dh-faq-panel-${idx}`}
                        onClick={() => {
                          setConfirmDeleteFaqId(null);
                          setOpenFaqIndex(isOpen ? null : idx);
                        }}
                        className="dh-cms-hero-slide__trigger"
                      >
                        <span className="dh-cms-hero-slide__summary">
                          <span className="dh-cms-hero-slide__num">{idx + 1}</span>
                          <span className="dh-cms-hero-slide__headline">
                            {item.question.trim() || 'Untitled question'}
                          </span>
                        </span>
                        <span className="dh-cms-hero-slide__right">
                          {isIncomplete && (
                            <span className="dh-cms-hero-error">Incomplete</span>
                          )}
                          {isOpen ? (
                            <ChevronDown className="w-4 h-4" aria-hidden="true" />
                          ) : (
                            <ChevronRight className="w-4 h-4" aria-hidden="true" />
                          )}
                        </span>
                      </button>

                      {isOpen && (
                        <div id={`dh-faq-panel-${idx}`} className="dh-cms-hero-slide__body">
                          <div className="dh-cms-hero-field">
                            <div className="dh-cms-hero-field__top">
                              <label htmlFor={`faq-q-${idx}`} className="dh-cms-hero-label">
                                Question
                              </label>
                              <span className="dh-cms-hero-counter">
                                {item.question.length}/{FAQ_LIMITS.question}
                              </span>
                            </div>
                            <input
                              id={`faq-q-${idx}`}
                              type="text"
                              maxLength={FAQ_LIMITS.question}
                              value={item.question}
                              placeholder="Enter question"
                              onChange={(e) => {
                                const val = e.target.value.replace(/[\r\n]+/g, ' ').slice(0, FAQ_LIMITS.question);
                                setHomeFaqsDraft((prev) =>
                                  prev.map((row, i) => (i === idx ? { ...row, question: val } : row))
                                );
                              }}
                              className="dh-cms-hero-input"
                            />
                          </div>

                          <div className="dh-cms-hero-field">
                            <div className="dh-cms-hero-field__top">
                              <label htmlFor={`faq-a-${idx}`} className="dh-cms-hero-label">
                                Answer
                              </label>
                              <span className="dh-cms-hero-counter">
                                {item.answer.length}/{FAQ_LIMITS.answer}
                              </span>
                            </div>
                            <textarea
                              id={`faq-a-${idx}`}
                              maxLength={FAQ_LIMITS.answer}
                              rows={4}
                              value={item.answer}
                              placeholder="Enter plain-text answer"
                              onChange={(e) => {
                                const val = e.target.value.slice(0, FAQ_LIMITS.answer);
                                setHomeFaqsDraft((prev) =>
                                  prev.map((row, i) => (i === idx ? { ...row, answer: val } : row))
                                );
                              }}
                              className="dh-cms-hero-textarea"
                            />
                          </div>

                          <div className="dh-cms-hero-slide__footer">
                            <div className="dh-cms-faq-row-actions">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => moveFaq(idx, idx - 1)}
                                className="dh-cms-hero-text-btn inline-flex items-center gap-1 disabled:opacity-40"
                              >
                                <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Move up</span>
                              </button>
                              <button
                                type="button"
                                disabled={idx === homeFaqsDraft.length - 1}
                                onClick={() => moveFaq(idx, idx + 1)}
                                className="dh-cms-hero-text-btn inline-flex items-center gap-1 disabled:opacity-40"
                              >
                                <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Move down</span>
                              </button>
                            </div>

                            {isConfirmingDelete ? (
                              <div className="dh-cms-faq-row-actions">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setHomeFaqsDraft((prev) => prev.filter((_, i) => i !== idx));
                                    setConfirmDeleteFaqId(null);
                                    setOpenFaqIndex(null);
                                  }}
                                  className="dh-cms-faq-danger-btn"
                                >
                                  Confirm delete
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteFaqId(null)}
                                  className="dh-cms-hero-text-btn"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteFaqId(item.id)}
                                className="dh-cms-faq-danger-btn"
                              >
                                Delete
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {incompleteRows.length > 0 && (
                <p className="dh-cms-hero-error mt-3">
                  {incompleteRows.length === 1
                    ? `Question ${incompleteRows[0]} has an empty question or answer and will not be saved.`
                    : `Questions ${incompleteRows.join(', ')} have an empty question or answer and will not be saved.`}
                </p>
              )}

              <div className="dh-cms-faq-add-row">
                <button
                  type="button"
                  disabled={homeFaqsDraft.length >= FAQ_LIMITS.maxItems}
                  onClick={() => {
                    if (homeFaqsDraft.length >= FAQ_LIMITS.maxItems) return;
                    const newIdx = homeFaqsDraft.length;
                    setHomeFaqsDraft((prev) => [
                      ...prev,
                      { id: `home-faq-${Date.now()}`, question: '', answer: '' },
                    ]);
                    setOpenFaqIndex(newIdx);
                    setConfirmDeleteFaqId(null);
                  }}
                  className="dh-cms-hero-btn dh-cms-hero-btn--secondary inline-flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Add question</span>
                </button>
                <span className="dh-cms-hero-helper">
                  Maximum {FAQ_LIMITS.maxItems} items.
                </span>
              </div>
            </section>

            {/* Sticky bottom Save bar */}
            <div className="dh-cms-hero-savebar">
              <span className="dh-cms-hero-savebar__status">
                {isFaqsDirty ? 'Unsaved changes' : 'No unsaved changes'}
              </span>
              <div className="dh-cms-hero-savebar__actions">
                <button
                  type="button"
                  onClick={() => {
                    setHomeFaqsDraft(savedHomeFaqsBaseline);
                    setConfirmDeleteFaqId(null);
                  }}
                  disabled={!isFaqsDirty || savingAction !== null}
                  className="dh-cms-hero-btn dh-cms-hero-btn--secondary"
                >
                  Discard
                </button>
                <button
                  type="submit"
                  disabled={!isFaqsDirty || validCount === 0 || savingAction !== null}
                  className="dh-cms-hero-btn dh-cms-hero-btn--primary"
                >
                  {savingAction === 'faqs' ? 'Saving...' : 'Save changes'}
                </button>
              </div>
            </div>
          </form>
        );
      })()}

      {/* ── TAB 7: COMPANY STORY & ABOUT ── */}
      {activeTab === 'about' && (
        <form onSubmit={handleSaveAbout} className="p-6 sm:p-8 rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-6 shadow-xl">
          <div className="flex items-center justify-between pb-4 border-b border-[var(--border-subtle)]">
            <h3 className="font-display font-extrabold text-lg text-[var(--text-heading)]">Company Story, Mission & Core Values</h3>
            <button type="submit" disabled={savingAction !== null} className="px-5 py-2 rounded-xl bg-[var(--brand-teal)] hover:bg-[var(--brand-teal-hover)] text-white text-xs font-bold shadow-md cursor-pointer disabled:opacity-50">
              {savingAction === 'about' ? 'Saving...' : 'Save Story Changes'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase text-[var(--text-muted)] mb-1">Company Mission</label>
              <textarea
                value={aboutDraft.mission}
                onChange={(e) => setAboutDraft({ ...aboutDraft, mission: e.target.value })}
                rows={3}
                className="w-full bg-[var(--bg-page)] border border-[var(--border-subtle)] rounded-xl p-3 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-[var(--text-muted)] mb-1">Company Vision</label>
              <textarea
                value={aboutDraft.vision}
                onChange={(e) => setAboutDraft({ ...aboutDraft, vision: e.target.value })}
                rows={3}
                className="w-full bg-[var(--bg-page)] border border-[var(--border-subtle)] rounded-xl p-3 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-[var(--text-muted)] mb-1">Founding Story Paragraph</label>
            <textarea
              value={aboutDraft.story}
              onChange={(e) => setAboutDraft({ ...aboutDraft, story: e.target.value })}
              rows={4}
              className="w-full bg-[var(--bg-page)] border border-[var(--border-subtle)] rounded-xl p-3 text-xs leading-relaxed"
            />
          </div>
        </form>
      )}

      {/* ── TAB 8: CONTACT & SOCIALS ── */}
      {activeTab === 'contact' && (
        <form onSubmit={handleSaveContact} className="p-6 sm:p-8 rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-6 shadow-xl">
          <div className="flex items-center justify-between pb-4 border-b border-[var(--border-subtle)]">
            <h3 className="font-display font-extrabold text-lg text-[var(--text-heading)]">Global Contact Information & Social Handles</h3>
            <button type="submit" disabled={savingAction !== null} className="px-5 py-2 rounded-xl bg-[var(--brand-teal)] hover:bg-[var(--brand-teal-hover)] text-[var(--portal-accent-contrast)] text-xs font-bold shadow-md cursor-pointer transition-colors disabled:opacity-50">
              {savingAction === 'contact' ? 'Saving...' : 'Save Contact Details'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase text-[var(--text-muted)] mb-1">Official Email</label>
              <input
                type="email"
                value={contactDraft.email}
                onChange={(e) => setContactDraft({ ...contactDraft, email: e.target.value })}
                className="w-full bg-[var(--bg-page)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-[var(--text-muted)] mb-1">Phone Number</label>
              <input
                type="text"
                value={contactDraft.phone}
                onChange={(e) => setContactDraft({ ...contactDraft, phone: e.target.value })}
                className="w-full bg-[var(--bg-page)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-[var(--text-muted)] mb-1">WhatsApp Direct</label>
              <input
                type="text"
                value={contactDraft.whatsapp}
                onChange={(e) => setContactDraft({ ...contactDraft, whatsapp: e.target.value })}
                className="w-full bg-[var(--bg-page)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase text-[var(--text-muted)] mb-1">LinkedIn URL</label>
              <input
                type="url"
                value={contactDraft.linkedin}
                onChange={(e) => setContactDraft({ ...contactDraft, linkedin: e.target.value })}
                className="w-full bg-[var(--bg-page)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-[var(--text-muted)] mb-1">GitHub URL</label>
              <input
                type="url"
                value={contactDraft.github}
                onChange={(e) => setContactDraft({ ...contactDraft, github: e.target.value })}
                className="w-full bg-[var(--bg-page)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-xs"
              />
            </div>
          </div>

          {/* Contact Side Illustration Section */}
          <div className="pt-6 border-t border-[var(--border-subtle)] space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <h4 className="font-display font-bold text-sm text-[var(--text-heading)]">
                  Contact Form Left Side Illustration / Image
                </h4>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Upload an image for the left side of the /contact page form or provide an image URL. Automatically synced live.
                </p>
              </div>
              {(((contactDraft as any).illustrationUrl && (contactDraft as any).illustrationUrl !== '/contact-illustration.png') ||
                ((contactDraft as any).formImageUrl && (contactDraft as any).formImageUrl !== '/contact-illustration.png')) && (
                <button
                  type="button"
                  disabled={savingAction !== null}
                  onClick={async () => {
                    const updated = {
                      ...contactDraft,
                      illustrationUrl: '/contact-illustration.png',
                      formImageUrl: '/contact-illustration.png',
                    };
                    const updatedCustomImages = {
                      ...customImagesDraft,
                      contactFormImage: '/contact-illustration.png',
                    };
                    const ok = await runSaveAction(
                      'resetContactIllustration',
                      () => updateSiteContent({
                        contact: updated,
                        contactIllustrationUrl: '/contact-illustration.png',
                        customImages: updatedCustomImages,
                      } as any),
                      'Reset to default contact illustration.'
                    );
                    if (ok) {
                      setContactDraft(updated);
                      setCustomImagesDraft(updatedCustomImages);
                    }
                  }}
                  className="text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--p-status-danger)] transition-colors flex items-center gap-1 cursor-pointer self-start sm:self-auto disabled:opacity-50"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset to Default</span>
                </button>
              )}
            </div>

            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6 p-4 rounded-2xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)]">
              {/* Visual Preview */}
              <div className="w-36 h-48 sm:w-40 sm:h-52 rounded-2xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] overflow-hidden flex items-center justify-center p-2 shrink-0 shadow-sm relative group">
                <img
                  src={
                    (contactDraft as any).illustrationUrl ||
                    (contactDraft as any).formImageUrl ||
                    getResolvedContactIllustration(safeContent)
                  }
                  alt="Contact illustration preview"
                  className="w-full h-full object-cover rounded-xl"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = '/contact-illustration.png';
                  }}
                />
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center rounded-2xl pointer-events-none">
                  <span className="text-[10px] font-bold text-white px-2 py-1 rounded bg-black/60">Live Preview</span>
                </div>
              </div>

              {/* Controls */}
              <div className="space-y-4 flex-1 w-full">
                <div>
                  <label className="block text-xs font-bold uppercase text-[var(--text-muted)] mb-1.5">
                    Illustration Image URL
                  </label>
                  <input
                    type="text"
                    value={(contactDraft as any).illustrationUrl || (contactDraft as any).formImageUrl || ''}
                    placeholder="/contact-illustration.png or https://images.unsplash.com/..."
                    onChange={(e) => {
                      const val = e.target.value;
                      setContactDraft({
                        ...contactDraft,
                        illustrationUrl: val,
                        formImageUrl: val,
                      } as any);
                    }}
                    className="w-full bg-[var(--bg-page)] border border-[var(--border-subtle)] rounded-xl px-3.5 py-2 text-xs text-[var(--text-heading)] font-mono"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-[var(--brand-teal)] hover:bg-[var(--brand-teal-hover)] text-white text-xs font-bold shadow-md cursor-pointer transition-all active:scale-95">
                    {isUploadingIllustration ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Upload className="w-4 h-4" />
                    )}
                    <span>{isUploadingIllustration ? 'Uploading & Optimizing...' : 'Upload Image'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleIllustrationUpload}
                      disabled={isUploadingIllustration}
                      className="hidden"
                    />
                  </label>

                  <span className="text-xs text-[var(--text-muted)]">
                    Supports PNG, JPG, WebP, SVG. Stored in Cloud Storage with automatic compression.
                  </span>
                </div>
              </div>
            </div>
          </div>
        </form>
      )}

      
      {/* ── TAB: CAREERS ── */}
      {activeTab === 'careers' && (
        <form onSubmit={handleSaveCareers} className="p-6 sm:p-8 rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-6 shadow-xl">
          <div className="flex items-center justify-between pb-4 border-b border-[var(--border-subtle)]">
            <h3 className="font-display font-extrabold text-lg text-[var(--text-heading)]">Careers Page Content</h3>
            <button type="submit" disabled={savingAction !== null} className="px-5 py-2 rounded-xl bg-[var(--brand-teal)] hover:bg-[var(--brand-teal-hover)] text-white text-xs font-bold shadow-md cursor-pointer disabled:opacity-50">
              {savingAction === 'careers' ? 'Saving...' : 'Save Careers Changes'}
            </button>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-[var(--text-muted)] mb-1">No Open Positions Message</label>
            <textarea
              value={careersDraft.noPositionsMessage}
              onChange={(e) => setCareersDraft({ ...careersDraft, noPositionsMessage: e.target.value })}
              rows={3}
              className="w-full bg-[var(--bg-page)] border border-[var(--border-subtle)] rounded-xl p-3 text-xs"
            />
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-bold uppercase text-[var(--text-muted)]">Open Positions ({(careersDraft.openPositions || []).length})</label>
              <button
                type="button"
                onClick={() => setCareersDraft({ ...careersDraft, openPositions: [...(careersDraft.openPositions || []), { title: '', department: '', location: '' }] })}
                className="text-xs font-bold text-[var(--brand-teal)] hover:underline"
              >
                + Add Position
              </button>
            </div>
            
            {(careersDraft.openPositions || []).map((pos, idx) => (
              <div key={idx} className="p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] relative group">
                <button
                  type="button"
                  onClick={() => {
                    const newArr = [...careersDraft.openPositions];
                    newArr.splice(idx, 1);
                    setCareersDraft({ ...careersDraft, openPositions: newArr });
                  }}
                  aria-label={`Remove position ${pos.title || idx + 1}`}
                  className="absolute top-4 right-4 text-[var(--text-muted)] hover:text-[var(--p-status-danger)]"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pr-8">
                  <input
                    type="text"
                    placeholder="Job Title"
                    value={pos.title}
                    onChange={(e) => {
                      const newArr = [...careersDraft.openPositions];
                      newArr[idx].title = e.target.value;
                      setCareersDraft({ ...careersDraft, openPositions: newArr });
                    }}
                    className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Department (e.g. Engineering)"
                    value={pos.department}
                    onChange={(e) => {
                      const newArr = [...careersDraft.openPositions];
                      newArr[idx].department = e.target.value;
                      setCareersDraft({ ...careersDraft, openPositions: newArr });
                    }}
                    className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Location (e.g. Remote, Lahore)"
                    value={pos.location}
                    onChange={(e) => {
                      const newArr = [...careersDraft.openPositions];
                      newArr[idx].location = e.target.value;
                      setCareersDraft({ ...careersDraft, openPositions: newArr });
                    }}
                    className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-xs"
                  />
                </div>
                {(() => {
                  const url = (pos.applyUrl || '').trim();
                  const invalid = url !== '' && !url.startsWith('https://');
                  const inputId = `career-apply-url-${idx}`;
                  const hintId = `${inputId}-hint`;
                  return (
                    <div className="mt-3">
                      <label htmlFor={inputId} className="block text-[10px] font-bold uppercase text-[var(--text-muted)] mb-1">
                        Application form link
                      </label>
                      <input
                        id={inputId}
                        type="url"
                        inputMode="url"
                        placeholder="Google Form link (https://forms.gle/...)"
                        value={pos.applyUrl || ''}
                        aria-invalid={invalid}
                        aria-describedby={hintId}
                        onChange={(e) => {
                          const newArr = careersDraft.openPositions.map((p, i) => (i === idx ? { ...p, applyUrl: e.target.value } : p));
                          setCareersDraft({ ...careersDraft, openPositions: newArr });
                        }}
                        className={`w-full bg-[var(--bg-surface)] border rounded-lg px-3 py-2 text-xs ${invalid ? 'border-[var(--p-status-danger)]' : 'border-[var(--border-subtle)]'}`}
                      />
                      <p id={hintId} className={`mt-1 text-[11px] ${invalid ? 'text-[var(--p-status-danger)]' : 'text-[var(--text-muted)]'}`}>
                        {invalid
                          ? 'Link must start with https://'
                          : url
                            ? 'Apply Now opens this form in a new tab.'
                            : 'Without a link, Apply Now opens an email to digihust@gmail.com.'}
                      </p>
                    </div>
                  );
                })()}
              </div>
            ))}
          </div>
        </form>
      )}


      {/* ── TAB 10: NEWSLETTER SUBSCRIBERS ── */}
      {activeTab === 'newsletter' && (
        <div className="p-6 sm:p-8 rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-6 shadow-xl">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--border-subtle)]">
            <div>
              <div className="flex items-center space-x-2">
                <h3 className="font-display font-extrabold text-lg text-[var(--text-heading)]">Newsletter Subscribers</h3>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[var(--p-accent-soft)] text-[var(--p-accent-text)]">
                  {newsletterSubscribers.length} total
                </span>
              </div>
              <p className="text-xs text-[var(--text-muted)] mt-1">
                Captured via the website footer newsletter form and synced with Supabase.
              </p>
            </div>
            <div className="flex items-center space-x-3">
              <button
                type="button"
                onClick={handleExportNewsletterCsv}
                disabled={newsletterSubscribers.length === 0}
                className="px-4 py-2 rounded-xl bg-[var(--brand-teal)] hover:bg-[var(--brand-teal-hover)] text-[var(--portal-accent-contrast)] text-xs font-bold shadow-md flex items-center space-x-2 transition-colors disabled:opacity-50 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-4">
            <input
              type="text"
              placeholder="Filter by email address..."
              value={newsletterSearch}
              onChange={(e) => setNewsletterSearch(e.target.value)}
              className="max-w-md w-full bg-[var(--bg-page)] border border-[var(--border-subtle)] rounded-xl px-3.5 py-2 text-xs text-[var(--text-heading)] placeholder-[var(--text-dim)] focus:outline-none focus:border-[var(--brand-teal)]"
            />
          </div>

          {isNewsletterLoading ? (
            <div className="py-12 flex items-center justify-center space-x-2 text-xs text-[var(--text-muted)]">
              <Loader2 className="w-4 h-4 animate-spin text-[var(--brand-teal)]" />
              <span>Loading subscribers from database...</span>
            </div>
          ) : newsletterSubscribers.length === 0 ? (
            <div className="py-12 text-center text-xs text-[var(--text-muted)] border border-dashed border-[var(--border-subtle)] rounded-2xl">
              No newsletter subscribers yet. Submissions from the website footer will appear here.
            </div>
          ) : (
            <div className="overflow-x-auto border border-[var(--border-subtle)] rounded-2xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-[var(--bg-page)] text-[var(--text-muted)] uppercase tracking-wider border-b border-[var(--border-subtle)]">
                  <tr>
                    <th className="py-3 px-4 w-16">#</th>
                    <th className="py-3 px-4">Email Address</th>
                    <th className="py-3 px-4">Subscribed Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {newsletterSubscribers
                    .filter((s) => s.email.toLowerCase().includes(newsletterSearch.toLowerCase()))
                    .map((sub, i) => (
                      <tr key={sub.id || i} className="hover:bg-[var(--bg-subtle)] transition-colors">
                        <td className="py-3 px-4 text-[var(--text-dim)]">{i + 1}</td>
                        <td className="py-3 px-4 font-semibold text-[var(--text-heading)]">{sub.email}</td>
                        <td className="py-3 px-4 text-[var(--text-muted)]">
                          {new Date(sub.created_at).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Floating Save Confirmation Notification Bar (always visible even when scrolled down) */}
      </div>
      <AnimatePresence>
        {savedFeedback && (
          <motion.div
            initial={{ opacity: 0, y: 30, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            transition={{ duration: 0.2 }}
            className="fixed bottom-8 left-1/2 -translate-x-1/2 z-[9990] flex items-center gap-3 px-6 py-3.5 rounded-2xl bg-[var(--p-surface)] text-[var(--p-text)] font-bold text-xs sm:text-sm shadow-2xl border border-[var(--p-success-border)]"
          >
            <CheckCircle2 className="w-5 h-5 text-[var(--p-status-active)] shrink-0" />
            <span>{savedFeedback}</span>
            <span className="ml-2 px-2 py-0.5 rounded-md bg-[var(--p-success-soft)] text-[var(--p-status-active)] text-[10px] uppercase tracking-wider font-extrabold">
              Saved Live
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};


