import React, { useState } from 'react';
import {
  Plus,
  Trash2,
  Edit2,
  ArrowUp,
  ArrowDown,
  Upload,
  Link as LinkIcon,
  Check,
  X,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  AlertCircle,
  FileText,
  Image as ImageIcon,
} from 'lucide-react';
import {
  Project,
  GalleryItem,
  toSlug,
  sanitizeSlugInput,
  normalizeProject,
  normalizeCaseStudy,
  getShowcaseProjects,
  hasSavedWorkProjects,
  getLegacyProjectsToImport,
  buildHomeImportList,
  CaseStudyData,
  CaseStudyProcessStep,
  PROCESS_ICON_OPTIONS,
  ProcessIconKey,
} from '../../data/workProjects';
import { SiteContent } from '../../types';
import { useApp } from '../../context/AppContext';
import { PERMISSIONS } from '../../lib/permissions';
import { type SaveSiteContentResult } from '../../lib/dbService';

const CS_INPUT =
  'w-full px-3.5 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-sm text-[var(--text-heading)] focus:outline-none focus:border-[var(--brand-teal)]';
const CS_LABEL = 'block text-xs font-bold uppercase text-[var(--text-muted)] mb-1';
const CS_ROW_BTN =
  'p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-heading)] hover:bg-[var(--bg-subtle)] disabled:opacity-30';

const isValidImageSrc = (src: string) => src.startsWith('https://') || src.startsWith('data:image/');

interface WorkContentTabProps {
  siteContent: SiteContent;
  updateSiteContent: (section: keyof SiteContent | Partial<SiteContent>, data?: any) => Promise<SaveSiteContentResult>;
  showToast: (msg: string, type: 'success' | 'error' | 'info') => void;
  uploadAssetSafely: (
    file: File,
    folder?: string,
    options?: { allowBase64Fallback?: boolean }
  ) => Promise<string | null>;
}

const CATEGORY_PRESETS = [
  'Web Development',
  'Creative & Branding',
  'AI & Data Solutions',
  'AI Solutions & Automation',
  'Creative & UI/UX',
  'Cybersecurity & Auditing',
];

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const resolveEditorProjects = (content?: SiteContent): Project[] => {
  if (Array.isArray(content?.workProjects)) {
    return content.workProjects
      .map((p, idx) => normalizeProject(p, idx))
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  }
  return getShowcaseProjects(content);
};

export const WorkContentTab: React.FC<WorkContentTabProps> = ({
  siteContent,
  updateSiteContent,
  showToast,
  uploadAssetSafely,
}) => {
  // Second layer behind the /portal/cms route guard: only management can edit case studies
  const { currentTier, currentUser } = useApp();
  const isAdmin = PERMISSIONS.canEditWebsiteContent(currentTier, currentUser);

  const [projectsList, setProjectsList] = useState<Project[]>(() =>
    resolveEditorProjects(siteContent)
  );
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [formBaselineJson, setFormBaselineJson] = useState<string>('');
  const [isNewProject, setIsNewProject] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Form state
  const [slugCustomized, setSlugCustomized] = useState(false);
  const [cardImageMode, setCardImageMode] = useState<'upload' | 'url'>('url');
  const [cardImageInputUrl, setCardImageInputUrl] = useState('');
  const [isUploadingCardImg, setIsUploadingCardImg] = useState(false);
  const [cardImgUploadError, setCardImgUploadError] = useState<string | null>(null);
  const [urlValidationError, setUrlValidationError] = useState<string | null>(null);
  const [slugError, setSlugError] = useState<string | null>(null);

  // Gallery item form state for adding new gallery image
  const [showAddGallery, setShowAddGallery] = useState(false);
  const [galleryImgMode, setGalleryImgMode] = useState<'upload' | 'url'>('url');
  const [newGallerySrc, setNewGallerySrc] = useState('');
  const [newGalleryAlt, setNewGalleryAlt] = useState('');
  const [newGalleryCaption, setNewGalleryCaption] = useState('');
  const [isUploadingGalleryImg, setIsUploadingGalleryImg] = useState(false);
  const [galleryUploadError, setGalleryUploadError] = useState<string | null>(null);

  // Logo / tool icon upload state
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [uploadingToolIdx, setUploadingToolIdx] = useState<number | null>(null);
  const [toolError, setToolError] = useState<string | null>(null);

  const [isSaving, setIsSaving] = useState(false);

  // Sync with prop updates if not actively editing
  React.useEffect(() => {
    if (!editingProject) {
      setProjectsList(resolveEditorProjects(siteContent));
    }
  }, [siteContent, editingProject]);

  const SAVE_ERROR_MSG = 'Could not save. Check your connection or your permissions.';

  const saveToCMS = async (updated: Project[]): Promise<SaveSiteContentResult> => {
    if (!isAdmin) {
      const msg = 'Only management can edit work projects and case studies.';
      setSaveError(msg);
      setLastSavedAt(null);
      showToast(msg, 'error');
      return { ok: false, error: msg };
    }
    if (isSaving) return { ok: false, error: 'Save already in progress' };
    const prevList = projectsList;
    const sorted = [...updated].map((p, idx) => ({ ...p, order: idx }));
    setSaveError(null);
    setIsSaving(true);
    setProjectsList(sorted);
    try {
      const res = await updateSiteContent({ workProjects: sorted, workSource: 'work' });
      if (!res.ok) {
        setProjectsList(prevList);
        setLastSavedAt(null);
        setSaveError(res.error || SAVE_ERROR_MSG);
      } else {
        setSaveError(null);
        setLastSavedAt(new Date());
      }
      return res;
    } catch (err: any) {
      setProjectsList(prevList);
      setLastSavedAt(null);
      setSaveError(err?.message || SAVE_ERROR_MSG);
      return { ok: false, error: err?.message || SAVE_ERROR_MSG };
    } finally {
      setIsSaving(false);
    }
  };

  // ── Import home-page (legacy) projects so everything is edited in one place ──
  const [importConfirm, setImportConfirm] = useState(false);
  const legacyToImport = getLegacyProjectsToImport(siteContent);
  const homeUsesWorkList = hasSavedWorkProjects(siteContent) || siteContent.workSource === 'work';

  const handleImportLegacy = async () => {
    if (!isAdmin) {
      showToast('Only management can edit work projects and case studies.', 'error');
      return;
    }
    if (isSaving) return;
    const prevList = projectsList;
    const { list, added } = buildHomeImportList(siteContent);
    setSaveError(null);
    setIsSaving(true);
    setProjectsList(list);
    try {
      const res = await updateSiteContent({ workProjects: list, workSource: 'work' });
      if (!res.ok) {
        setProjectsList(prevList);
        setLastSavedAt(null);
        setSaveError(res.error || SAVE_ERROR_MSG);
        showToast(SAVE_ERROR_MSG, 'error');
        return;
      }
      setLastSavedAt(new Date());
      setImportConfirm(false);
      showToast(
        added > 0
          ? `Imported ${added} home-page project(s). Edit them below; the home page now uses this list.`
          : 'The home page now uses this list.',
        'success'
      );
    } finally {
      setIsSaving(false);
    }
  };

  // Reordering
  const moveProject = async (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= projectsList.length) return;
    const nextList = [...projectsList];
    const [moved] = nextList.splice(index, 1);
    nextList.splice(targetIndex, 0, moved);
    const res = await saveToCMS(nextList);
    if (res.ok) {
      showToast(`Project moved ${direction}`, 'info');
    } else {
      showToast(SAVE_ERROR_MSG, 'error');
    }
  };

  // Published toggle
  const togglePublished = async (projectId: string) => {
    const nextList = projectsList.map((p) =>
      p.id === projectId ? { ...p, published: !p.published } : p
    );
    const res = await saveToCMS(nextList);
    if (res.ok) {
      showToast('Project visibility updated', 'success');
    } else {
      showToast(SAVE_ERROR_MSG, 'error');
    }
  };

  // Delete
  const handleDelete = async (projectId: string) => {
    const nextList = projectsList.filter((p) => p.id !== projectId);
    const res = await saveToCMS(nextList);
    if (res.ok) {
      setDeleteConfirmId(null);
      showToast('Project deleted successfully', 'success');
    } else {
      showToast(SAVE_ERROR_MSG, 'error');
    }
  };

  // Start Create
  const handleAddNew = () => {
    const newProj: Project = {
      id: `proj-${Date.now()}`,
      slug: '',
      category: 'Web Development',
      title: '',
      shortDescription: '',
      cardImage: {
        src: '',
        alt: '',
      },
      previewUrl: '',
      published: true,
      order: projectsList.length,
      caseStudy: undefined,
      client: '',
      description: '',
      filterCat: 'Development',
      challenge: '',
      solution: '',
      results: [],
      tags: [],
      img: '',
    };
    setEditingProject(newProj);
    setFormBaselineJson(JSON.stringify(newProj));
    setIsNewProject(true);
    setSlugCustomized(false);
    setCardImageMode('url');
    setCardImageInputUrl('');
    setCardImgUploadError(null);
    setUrlValidationError(null);
    setSlugError(null);
    setSaveError(null);
    setShowAddGallery(false);
  };

  // Start Edit
  const handleStartEdit = (proj: Project) => {
    const draftCopy: Project = {
      ...proj,
      cardImage: { ...proj.cardImage },
      caseStudy: proj.caseStudy
        ? {
            ...proj.caseStudy,
            gallery: proj.caseStudy.gallery ? [...proj.caseStudy.gallery] : [],
          }
        : undefined,
    };
    setEditingProject(draftCopy);
    setFormBaselineJson(JSON.stringify(draftCopy));
    setIsNewProject(false);
    setSlugCustomized(true);
    setCardImageMode('url');
    setCardImageInputUrl(proj.cardImage?.src || proj.img || '');
    setCardImgUploadError(null);
    setUrlValidationError(null);
    setSlugError(null);
    setSaveError(null);
    setShowAddGallery(false);
    setLogoError(null);
    setToolError(null);
  };

  // File Upload handler with validation (jpg, png, webp only, max 5MB)
  const handleFileUpload = async (
    file: File,
    onSuccess: (url: string) => void,
    onError: (err: string) => void,
    setUploading: (b: boolean) => void
  ) => {
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      onError('Invalid format. Accepted: JPG, PNG, and WebP only.');
      return;
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      onError(`File exceeds 5 MB limit (${(file.size / (1024 * 1024)).toFixed(1)} MB).`);
      return;
    }

    const UPLOAD_FAIL_MSG = 'Upload failed. Nothing was saved. Try again.';
    onError('');
    setUploading(true);
    try {
      const uploadedUrl = await uploadAssetSafely(file, 'work', { allowBase64Fallback: false });
      if (uploadedUrl) {
        onSuccess(uploadedUrl);
      } else {
        onError(UPLOAD_FAIL_MSG);
        showToast(UPLOAD_FAIL_MSG, 'error');
      }
    } catch {
      onError(UPLOAD_FAIL_MSG);
      showToast(UPLOAD_FAIL_MSG, 'error');
    } finally {
      setUploading(false);
    }
  };

  // Save Project Form
  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProject) return;
    if (!isAdmin) {
      showToast('Only management can edit work projects and case studies.', 'error');
      return;
    }

    // 1. Title validation
    if (!editingProject.title.trim()) {
      showToast('Project title is required.', 'error');
      return;
    }

    // 2. Slug validation
    const candidateSlug = toSlug(editingProject.slug || editingProject.title);
    if (!candidateSlug) {
      setSlugError('Slug is required and must use letters or numbers.');
      showToast('Slug is required.', 'error');
      return;
    }
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(candidateSlug)) {
      setSlugError('Slug must contain only lowercase letters, numbers, and single hyphens.');
      showToast('Invalid slug format.', 'error');
      return;
    }
    const duplicate = projectsList.some(
      (p) => p.slug.toLowerCase() === candidateSlug && p.id !== editingProject.id
    );
    if (duplicate) {
      setSlugError(`Slug "${candidateSlug}" is already used by another project.`);
      showToast('Slug must be unique.', 'error');
      return;
    }

    // 3. Short Description validation
    if (editingProject.shortDescription.length > 140) {
      showToast('Short description cannot exceed 140 characters.', 'error');
      return;
    }

    // 4. Preview URL validation
    if (
      editingProject.previewUrl &&
      editingProject.previewUrl.trim() !== '' &&
      !editingProject.previewUrl.startsWith('https://')
    ) {
      setUrlValidationError('Preview URL must begin with https://');
      showToast('Preview URL must be https://', 'error');
      return;
    }

    // 4b. Client Rating validation (0.5 to 5, step 0.5)
    if (
      editingProject.clientRating !== undefined &&
      editingProject.clientRating !== null &&
      !isNaN(editingProject.clientRating)
    ) {
      if (editingProject.clientRating < 0.5 || editingProject.clientRating > 5) {
        showToast('Client rating must be between 0.5 and 5.', 'error');
        return;
      }
    }

    // 5. Card Image validation
    const cardImg = editingProject.cardImage?.src?.trim();
    if (!cardImg) {
      showToast('Card image is required.', 'error');
      return;
    }
    if (!cardImg.startsWith('https://') && !cardImg.startsWith('data:image/')) {
      showToast('Card image URL must begin with https://', 'error');
      return;
    }

    // 6. Case Study validation (if enabled)
    if (editingProject.caseStudy) {
      if (!editingProject.caseStudy.summary?.trim()) {
        showToast('Case study summary is required when case study is enabled.', 'error');
        return;
      }
      if (editingProject.caseStudy.summary.length > 280) {
        showToast('Case study summary cannot exceed 280 characters.', 'error');
        return;
      }
      const logoSrc = editingProject.caseStudy.logo?.src?.trim();
      if (logoSrc && !isValidImageSrc(logoSrc)) {
        setLogoError('Logo URL must begin with https://');
        showToast('Logo URL must begin with https://', 'error');
        return;
      }
      const badTool = (editingProject.caseStudy.tools || []).find(
        (tool) => tool.iconUrl && tool.iconUrl.trim() && !isValidImageSrc(tool.iconUrl.trim())
      );
      if (badTool) {
        setToolError(`Icon URL for "${badTool.name || 'tool'}" must begin with https://`);
        showToast('Tool icon URLs must begin with https://', 'error');
        return;
      }
    }

    const finalizedProject: Project = {
      ...editingProject,
      caseStudy: editingProject.caseStudy ? normalizeCaseStudy(editingProject.caseStudy) : undefined,
      slug: candidateSlug,
      img: cardImg,
      cardImage: {
        src: cardImg,
        alt: editingProject.cardImage?.alt || editingProject.title,
      },
      description: editingProject.shortDescription,
    };

    let updatedList: Project[];
    if (isNewProject) {
      updatedList = [...projectsList, finalizedProject];
    } else {
      updatedList = projectsList.map((p) =>
        p.id === finalizedProject.id ? finalizedProject : p
      );
    }

    const res = await saveToCMS(updatedList);
    if (!res.ok) {
      showToast(res.error || SAVE_ERROR_MSG, 'error');
      return;
    }
    setEditingProject(null);
    setFormBaselineJson('');
    showToast(isNewProject ? 'New project added successfully!' : 'Project updated successfully!', 'success');
  };

  // Case study field helpers (immutable updates on the editing draft)
  const updateCS = (patch: Partial<CaseStudyData>) => {
    setEditingProject((prev) => {
      if (!prev || !prev.caseStudy) return prev;
      return { ...prev, caseStudy: { ...prev.caseStudy, ...patch } };
    });
  };

  const moveInList = <T,>(list: T[], index: number, direction: 'up' | 'down'): T[] => {
    const target = direction === 'up' ? index - 1 : index + 1;
    if (target < 0 || target >= list.length) return list;
    const next = [...list];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    return next;
  };

  const updateProcessStep = (index: number, patch: Partial<CaseStudyProcessStep>) => {
    const steps = editingProject?.caseStudy?.process || [];
    updateCS({ process: steps.map((s, i) => (i === index ? { ...s, ...patch } : s)) });
  };

  // Gallery Management Helpers
  const addGalleryItem = () => {
    if (!editingProject) return;
    if (!newGallerySrc.trim() || !newGallerySrc.startsWith('https://')) {
      setGalleryUploadError('Gallery image URL must begin with https://');
      return;
    }
    if (!newGalleryAlt.trim()) {
      setGalleryUploadError('Alt text is required for accessibility.');
      return;
    }

    const newItem: GalleryItem = {
      src: newGallerySrc.trim(),
      alt: newGalleryAlt.trim(),
      caption: newGalleryCaption.trim() || undefined,
    };

    const currentCS = editingProject.caseStudy || { summary: '' };
    const currentGallery = currentCS.gallery || [];

    setEditingProject({
      ...editingProject,
      caseStudy: {
        ...currentCS,
        gallery: [...currentGallery, newItem],
      },
    });

    setNewGallerySrc('');
    setNewGalleryAlt('');
    setNewGalleryCaption('');
    setGalleryUploadError(null);
    setShowAddGallery(false);
  };

  const removeGalleryItem = (index: number) => {
    if (!editingProject || !editingProject.caseStudy) return;
    const currentGallery = editingProject.caseStudy.gallery || [];
    const nextGallery = currentGallery.filter((_, i) => i !== index);
    setEditingProject({
      ...editingProject,
      caseStudy: {
        ...editingProject.caseStudy,
        gallery: nextGallery,
      },
    });
  };

  const moveGalleryItem = (index: number, direction: 'up' | 'down') => {
    if (!editingProject || !editingProject.caseStudy) return;
    const currentGallery = [...(editingProject.caseStudy.gallery || [])];
    const targetIdx = direction === 'up' ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= currentGallery.length) return;
    const [moved] = currentGallery.splice(index, 1);
    currentGallery.splice(targetIdx, 0, moved);
    setEditingProject({
      ...editingProject,
      caseStudy: {
        ...editingProject.caseStudy,
        gallery: currentGallery,
      },
    });
  };

  // ── Render: Edit / Create Modal ──
  if (editingProject) {
    const isUploadingAny =
      isUploadingCardImg || isUploadingGalleryImg || isUploadingLogo || uploadingToolIdx !== null;
    const hasCaseStudy = Boolean(editingProject.caseStudy);

    return (
      <div className="p-6 sm:p-8 rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-6 shadow-xl">
        <div className="flex items-center justify-between pb-4 border-b border-[var(--border-subtle)]">
          <div>
            <h3 className="font-display font-extrabold text-lg text-[var(--text-heading)]">
              {isNewProject ? 'Add New Portfolio Project' : `Edit: ${editingProject.title}`}
            </h3>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              Configure 16:9 card layout, preview link, and dedicated case study detail page.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setEditingProject(null)}
            className="p-2 rounded-xl text-[var(--text-muted)] hover:text-[var(--text-heading)] hover:bg-[var(--bg-subtle)]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSaveForm} className="space-y-6">
          {/* ── CARD ESSENTIALS ── */}
          <div className="space-y-4">
            <h4 className="text-xs font-extrabold uppercase tracking-widest text-[var(--brand-teal)]">
              1. Card Attributes (Homepage & Work Grid)
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase text-[var(--text-muted)] mb-1">
                  Project Title *
                </label>
                <input
                  type="text"
                  required
                  value={editingProject.title}
                  onChange={(e) => {
                    const val = e.target.value;
                    setEditingProject((prev) => {
                      if (!prev) return null;
                      return {
                        ...prev,
                        title: val,
                        slug: slugCustomized ? prev.slug : toSlug(val),
                      };
                    });
                  }}
                  placeholder="e.g. Real-Estate Marketplace Portal"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-page)] border border-[var(--border-subtle)] text-sm text-[var(--text-heading)] focus:outline-none focus:border-[var(--brand-teal)]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-[var(--text-muted)] mb-1">
                  Slug (Route: /work/[slug]) *
                </label>
                <input
                  type="text"
                  required
                  value={editingProject.slug}
                  onChange={(e) => {
                    setSlugCustomized(true);
                    setSlugError(null);
                    setEditingProject((prev) => prev ? { ...prev, slug: sanitizeSlugInput(e.target.value) } : null);
                  }}
                  onBlur={() =>
                    setEditingProject((prev) => (prev ? { ...prev, slug: toSlug(prev.slug) } : null))
                  }
                  placeholder="e.g. real-estate-marketplace-portal"
                  className={`w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-page)] border text-sm text-[var(--text-heading)] focus:outline-none ${
                    slugError ? 'border-[var(--p-status-danger)]' : 'border-[var(--border-subtle)] focus:border-[var(--brand-teal)]'
                  }`}
                />
                {slugError && <p className="text-xs text-[var(--p-status-danger)] mt-1">{slugError}</p>}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase text-[var(--text-muted)] mb-1">
                  Category *
                </label>
                <input
                  type="text"
                  required
                  value={editingProject.category}
                  onChange={(e) =>
                    setEditingProject((prev) => prev ? { ...prev, category: e.target.value } : null)
                  }
                  placeholder="e.g. Web Development"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-page)] border border-[var(--border-subtle)] text-sm text-[var(--text-heading)] focus:outline-none focus:border-[var(--brand-teal)]"
                />
                <div className="flex flex-wrap gap-1 mt-2">
                  {CATEGORY_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() =>
                        setEditingProject((prev) => prev ? { ...prev, category: preset } : null)
                      }
                      className="text-[10px] px-2 py-0.5 rounded bg-[var(--bg-subtle)] text-[var(--text-muted)] hover:text-[var(--text-heading)]"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-[var(--text-muted)] mb-1">
                  Preview URL (Optional, https:// only)
                </label>
                <input
                  type="url"
                  value={editingProject.previewUrl || ''}
                  onChange={(e) => {
                    setUrlValidationError(null);
                    setEditingProject((prev) => prev ? { ...prev, previewUrl: e.target.value } : null);
                  }}
                  placeholder="https://example.demo"
                  className={`w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-page)] border text-sm text-[var(--text-heading)] focus:outline-none ${
                    urlValidationError ? 'border-[var(--p-status-danger)]' : 'border-[var(--border-subtle)] focus:border-[var(--brand-teal)]'
                  }`}
                />
                {urlValidationError && (
                  <p className="text-xs text-[var(--p-status-danger)] mt-1">{urlValidationError}</p>
                )}
              </div>
            </div>

            {/* Client Name & Client Rating */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase text-[var(--text-muted)] mb-1">
                  Client Name (Optional)
                </label>
                <input
                  type="text"
                  value={editingProject.client || ''}
                  onChange={(e) =>
                    setEditingProject((prev) =>
                      prev ? { ...prev, client: e.target.value } : null
                    )
                  }
                  placeholder="e.g. Apex FinTech"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-page)] border border-[var(--border-subtle)] text-sm text-[var(--text-heading)] focus:outline-none focus:border-[var(--brand-teal)]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-[var(--text-muted)] mb-1">
                  Client Rating (0.5 to 5, step 0.5)
                </label>
                <input
                  type="number"
                  min="0.5"
                  max="5"
                  step="0.5"
                  value={
                    editingProject.clientRating !== undefined && editingProject.clientRating !== null
                      ? editingProject.clientRating
                      : ''
                  }
                  onChange={(e) => {
                    const val = e.target.value === '' ? undefined : parseFloat(e.target.value);
                    setEditingProject((prev) =>
                      prev ? { ...prev, clientRating: val } : null
                    );
                  }}
                  placeholder="e.g. 5.0"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-page)] border border-[var(--border-subtle)] text-sm text-[var(--text-heading)] focus:outline-none focus:border-[var(--brand-teal)]"
                />
              </div>
            </div>

            {/* Short Description */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-bold uppercase text-[var(--text-muted)]">
                  Short Description (Max 140 chars) *
                </label>
                <span
                  className={`text-[11px] font-mono ${
                    editingProject.shortDescription.length > 140 ? 'text-[var(--p-status-danger)] font-bold' : 'text-[var(--text-muted)]'
                  }`}
                >
                  {editingProject.shortDescription.length} / 140
                </span>
              </div>
              <textarea
                required
                rows={2}
                maxLength={140}
                value={editingProject.shortDescription}
                onChange={(e) =>
                  setEditingProject((prev) =>
                    prev ? { ...prev, shortDescription: e.target.value } : null
                  )
                }
                placeholder="High-performance property listing platform with interactive geospatial search..."
                className="w-full px-3.5 py-2 rounded-xl bg-[var(--bg-page)] border border-[var(--border-subtle)] text-sm text-[var(--text-heading)] focus:outline-none focus:border-[var(--brand-teal)]"
              />
            </div>

            {/* Card Image (Upload or Paste URL) */}
            <div className="p-4 rounded-2xl bg-[var(--bg-page)] border border-[var(--border-subtle)] space-y-3">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold uppercase text-[var(--text-muted)]">
                  16:9 Card Image *
                </label>
                <div className="flex items-center space-x-1 p-0.5 rounded-lg bg-[var(--bg-subtle)]">
                  <button
                    type="button"
                    onClick={() => setCardImageMode('url')}
                    className={`text-xs px-2.5 py-1 rounded-md font-semibold transition-all ${
                      cardImageMode === 'url' ? 'bg-[var(--brand-teal)] text-white' : 'text-[var(--text-muted)]'
                    }`}
                  >
                    Paste URL
                  </button>
                  <button
                    type="button"
                    onClick={() => setCardImageMode('upload')}
                    className={`text-xs px-2.5 py-1 rounded-md font-semibold transition-all ${
                      cardImageMode === 'upload' ? 'bg-[var(--brand-teal)] text-white' : 'text-[var(--text-muted)]'
                    }`}
                  >
                    Upload File
                  </button>
                </div>
              </div>

              {cardImageMode === 'url' ? (
                <div>
                  <input
                    type="url"
                    value={cardImageInputUrl}
                    onChange={(e) => {
                      const u = e.target.value;
                      setCardImageInputUrl(u);
                      setEditingProject((prev) =>
                        prev
                          ? {
                              ...prev,
                              cardImage: { ...prev.cardImage, src: u },
                              img: u,
                            }
                          : null
                      );
                    }}
                    placeholder="https://images.unsplash.com/... (must start with https://)"
                    className="w-full px-3.5 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-sm text-[var(--text-heading)] focus:outline-none focus:border-[var(--brand-teal)]"
                  />
                </div>
              ) : (
                <div>
                  <label className="flex flex-col items-center justify-center p-4 border-2 border-dashed border-[var(--border-subtle)] hover:border-[var(--brand-teal)] rounded-xl cursor-pointer bg-[var(--bg-surface)]">
                    {isUploadingCardImg ? (
                      <div className="flex items-center space-x-2 text-xs text-[var(--brand-teal)] font-bold">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Uploading image (max 5 MB)...</span>
                      </div>
                    ) : (
                      <div className="flex items-center space-x-2 text-xs text-[var(--text-muted)] font-semibold">
                        <Upload className="w-4 h-4" />
                        <span>Choose JPG, PNG, or WebP (max 5 MB)</span>
                      </div>
                    )}
                    <input
                      type="file"
                      accept=".jpg,.jpeg,.png,.webp"
                      disabled={isUploadingCardImg}
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          handleFileUpload(
                            file,
                            (url) => {
                              setCardImageInputUrl(url);
                              setEditingProject((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      cardImage: { ...prev.cardImage, src: url },
                                      img: url,
                                    }
                                  : null
                              );
                              showToast('Card image uploaded successfully!', 'success');
                            },
                            (err) => setCardImgUploadError(err),
                            setIsUploadingCardImg
                          );
                        }
                      }}
                    />
                  </label>
                  {cardImgUploadError && (
                    <p className="text-xs text-[var(--p-status-danger)] mt-1">{cardImgUploadError}</p>
                  )}
                </div>
              )}

              {/* Alt text & Live 16:9 Preview */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center pt-2">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-[var(--text-muted)] mb-1">
                    Image Alt Text *
                  </label>
                  <input
                    type="text"
                    required
                    value={editingProject.cardImage?.alt || ''}
                    onChange={(e) =>
                      setEditingProject((prev) =>
                        prev
                          ? {
                              ...prev,
                              cardImage: { ...prev.cardImage, alt: e.target.value },
                            }
                          : null
                      )
                    }
                    placeholder="Short description for accessibility"
                    className="w-full px-3 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs text-[var(--text-heading)] focus:outline-none"
                  />
                </div>

                {editingProject.cardImage?.src && (
                  <div>
                    <span className="block text-[11px] font-bold uppercase text-[var(--text-muted)] mb-1">
                      16:9 Preview
                    </span>
                    <div className="aspect-[16/9] w-full max-w-[200px] rounded-lg overflow-hidden border border-[var(--border-subtle)] bg-[var(--bg-subtle)]">
                      <img
                        src={editingProject.cardImage.src}
                        alt="Preview"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Published Toggle */}
            <div className="flex items-center space-x-3 pt-2">
              <label className="flex items-center cursor-pointer select-none space-x-2">
                <input
                  type="checkbox"
                  checked={editingProject.published}
                  onChange={(e) =>
                    setEditingProject((prev) =>
                      prev ? { ...prev, published: e.target.checked } : null
                    )
                  }
                  className="rounded text-[var(--brand-teal)] focus:ring-0"
                />
                <span className="text-xs font-bold text-[var(--text-heading)]">
                  Published (Visible on public website)
                </span>
              </label>
            </div>
          </div>

          {/* ── CASE STUDY DETAIL SECTION (management only) ── */}
          {isAdmin && (
          <div className="space-y-4 pt-4 border-t border-[var(--border-subtle)]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h4 className="text-xs font-extrabold uppercase tracking-widest text-[var(--brand-teal)]">
                  2. Case Study Page (/work/{editingProject.slug || 'slug'})
                </h4>
                <p className="text-xs text-[var(--text-muted)]">
                  The page always exists. Without case study content it shows the title, cover, short description, tags and links. Empty sections are hidden.
                </p>
              </div>
              <label className="flex items-center cursor-pointer space-x-2">
                <input
                  type="checkbox"
                  checked={hasCaseStudy}
                  onChange={(e) => {
                    if (e.target.checked) {
                      setEditingProject((prev) =>
                        prev
                          ? {
                              ...prev,
                              caseStudy: {
                                summary: prev.shortDescription || '',
                                challenge: '',
                                solution: '',
                                results: '',
                                gallery: [],
                              },
                            }
                          : null
                      );
                    } else {
                      setEditingProject((prev) => (prev ? { ...prev, caseStudy: undefined } : null));
                    }
                  }}
                  className="rounded text-[var(--brand-teal)]"
                />
                <span className="text-xs font-bold text-[var(--text-heading)]">
                  Add case study content
                </span>
              </label>
            </div>

            {hasCaseStudy && editingProject.caseStudy && (
              <div className="space-y-4 p-4 sm:p-5 rounded-2xl bg-[var(--bg-page)] border border-[var(--border-subtle)]">
                {/* Summary */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-bold uppercase text-[var(--text-muted)]">
                      Case Study Summary (Max 280 chars) *
                    </label>
                    <span
                      className={`text-[11px] font-mono ${
                        (editingProject.caseStudy.summary || '').length > 280
                          ? 'text-[var(--p-status-danger)] font-bold'
                          : 'text-[var(--text-muted)]'
                      }`}
                    >
                      {(editingProject.caseStudy.summary || '').length} / 280
                    </span>
                  </div>
                  <textarea
                    required
                    rows={3}
                    maxLength={280}
                    value={editingProject.caseStudy.summary}
                    onChange={(e) =>
                      setEditingProject((prev) => {
                        if (!prev || !prev.caseStudy) return null;
                        return {
                          ...prev,
                          caseStudy: { ...prev.caseStudy, summary: e.target.value },
                        };
                      })
                    }
                    placeholder="High-level narrative summary describing the business impact..."
                    className="w-full px-3.5 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-sm text-[var(--text-heading)] focus:outline-none focus:border-[var(--brand-teal)]"
                  />
                </div>

                {/* Hero meta bar, subtitle & logo (all optional) */}
                <fieldset className="space-y-3 p-3 sm:p-4 rounded-xl border border-[var(--border-subtle)]">
                  <legend className="px-1 text-[11px] font-extrabold uppercase tracking-widest text-[var(--text-muted)]">
                    Page header (optional)
                  </legend>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="cs-eyebrow" className={CS_LABEL}>Top-left label</label>
                      <input
                        id="cs-eyebrow"
                        type="text"
                        value={editingProject.caseStudy.eyebrow || ''}
                        onChange={(e) => updateCS({ eyebrow: e.target.value })}
                        placeholder={`Defaults to category: ${editingProject.category || 'e.g. UX Case Study'}`}
                        className={CS_INPUT}
                      />
                    </div>
                    <div>
                      <label htmlFor="cs-credit" className={CS_LABEL}>Top-centre credit</label>
                      <input
                        id="cs-credit"
                        type="text"
                        value={editingProject.caseStudy.credit || ''}
                        onChange={(e) => updateCS({ credit: e.target.value })}
                        placeholder="e.g. Design by DigiHust Creative Squad"
                        className={CS_INPUT}
                      />
                    </div>
                    <div>
                      <label htmlFor="cs-date" className={CS_LABEL}>Top-right date</label>
                      <input
                        id="cs-date"
                        type="text"
                        value={editingProject.caseStudy.date || ''}
                        onChange={(e) => updateCS({ date: e.target.value })}
                        placeholder="e.g. March 2026"
                        className={CS_INPUT}
                      />
                    </div>
                    <div>
                      <label htmlFor="cs-subtitle" className={CS_LABEL}>Subtitle above title</label>
                      <input
                        id="cs-subtitle"
                        type="text"
                        value={editingProject.caseStudy.subtitle || ''}
                        onChange={(e) => updateCS({ subtitle: e.target.value })}
                        placeholder="e.g. Online Rental App"
                        className={CS_INPUT}
                      />
                    </div>
                  </div>

                  {/* Logo */}
                  <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-3 items-end">
                    <div>
                      <label htmlFor="cs-logo-src" className={CS_LABEL}>Client logo URL</label>
                      <input
                        id="cs-logo-src"
                        type="url"
                        value={editingProject.caseStudy.logo?.src || ''}
                        onChange={(e) => {
                          setLogoError(null);
                          updateCS({
                            logo: { src: e.target.value, alt: editingProject.caseStudy?.logo?.alt || '' },
                          });
                        }}
                        placeholder="https://..."
                        aria-invalid={Boolean(logoError)}
                        aria-describedby={logoError ? 'cs-logo-error' : undefined}
                        className={`${CS_INPUT} ${logoError ? 'border-[var(--p-status-danger)]' : ''}`}
                      />
                    </div>
                    <div>
                      <label htmlFor="cs-logo-alt" className={CS_LABEL}>Logo alt text</label>
                      <input
                        id="cs-logo-alt"
                        type="text"
                        value={editingProject.caseStudy.logo?.alt || ''}
                        onChange={(e) =>
                          updateCS({
                            logo: { src: editingProject.caseStudy?.logo?.src || '', alt: e.target.value },
                          })
                        }
                        placeholder="e.g. Acme logo"
                        className={CS_INPUT}
                      />
                    </div>
                    <label className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-dashed border-[var(--border-subtle)] hover:border-[var(--brand-teal)] text-xs font-semibold text-[var(--text-muted)] cursor-pointer focus-within:outline focus-within:outline-2 focus-within:outline-[var(--brand-teal)]">
                      {isUploadingLogo ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      <span>{isUploadingLogo ? 'Uploading...' : 'Upload'}</span>
                      <input
                        type="file"
                        accept=".jpg,.jpeg,.png,.webp"
                        disabled={isUploadingLogo}
                        className="sr-only"
                        aria-label="Upload client logo (JPG, PNG or WebP, max 5 MB)"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            handleFileUpload(
                              file,
                              (url) =>
                                updateCS({
                                  logo: { src: url, alt: editingProject.caseStudy?.logo?.alt || '' },
                                }),
                              (err) => setLogoError(err || null),
                              setIsUploadingLogo
                            );
                          }
                        }}
                      />
                    </label>
                  </div>
                  {logoError && (
                    <p id="cs-logo-error" className="text-xs text-[var(--p-status-danger)]">{logoError}</p>
                  )}
                </fieldset>

                {/* Challenge */}
                <div>
                  <label className="block text-xs font-bold uppercase text-[var(--text-muted)] mb-1">
                    Problem Statement (Challenge)
                  </label>
                  <textarea
                    rows={3}
                    value={editingProject.caseStudy.challenge || ''}
                    onChange={(e) =>
                      setEditingProject((prev) => {
                        if (!prev || !prev.caseStudy) return null;
                        return {
                          ...prev,
                          caseStudy: { ...prev.caseStudy, challenge: e.target.value },
                        };
                      })
                    }
                    placeholder="Describe legacy bottlenecks, scaling hurdles, or client pain points..."
                    className="w-full px-3.5 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-sm text-[var(--text-heading)] focus:outline-none focus:border-[var(--brand-teal)]"
                  />
                </div>

                {/* Solution */}
                <div>
                  <label className="block text-xs font-bold uppercase text-[var(--text-muted)] mb-1">
                    The Solution <span className="normal-case font-normal">(one bullet per line)</span>
                  </label>
                  <textarea
                    rows={3}
                    value={editingProject.caseStudy.solution || ''}
                    onChange={(e) =>
                      setEditingProject((prev) => {
                        if (!prev || !prev.caseStudy) return null;
                        return {
                          ...prev,
                          caseStudy: { ...prev.caseStudy, solution: e.target.value },
                        };
                      })
                    }
                    placeholder="Describe the technical architecture, custom models, design systems delivered..."
                    className="w-full px-3.5 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-sm text-[var(--text-heading)] focus:outline-none focus:border-[var(--brand-teal)]"
                  />
                </div>

                {/* Our Role */}
                <div>
                  <label htmlFor="cs-roles" className={CS_LABEL}>
                    Our Role <span className="normal-case font-normal">(one item per line)</span>
                  </label>
                  <textarea
                    id="cs-roles"
                    rows={4}
                    value={(editingProject.caseStudy.roles || []).join('\n')}
                    onChange={(e) => updateCS({ roles: e.target.value.split('\n') })}
                    placeholder={'User Research\nInformation Architecture\nHigh Fidelity Design'}
                    className={CS_INPUT}
                  />
                </div>

                {/* Project Duration stats */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className={CS_LABEL}>Project Duration (stats)</span>
                    <button
                      type="button"
                      onClick={() =>
                        updateCS({ stats: [...(editingProject.caseStudy?.stats || []), { value: '', label: '' }] })
                      }
                      className="px-2.5 py-1 rounded-lg bg-[var(--bg-subtle)] text-[var(--text-heading)] text-xs font-semibold flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Add stat</span>
                    </button>
                  </div>
                  {(editingProject.caseStudy.stats || []).length === 0 ? (
                    <p className="text-xs text-[var(--text-muted)] italic">No stats. Section hidden on the page.</p>
                  ) : (
                    <div className="space-y-2">
                      {(editingProject.caseStudy.stats || []).map((stat, idx, arr) => (
                        <div key={idx} className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)_auto] gap-2 items-center">
                          <input
                            type="text"
                            value={stat.value}
                            onChange={(e) =>
                              updateCS({ stats: arr.map((s, i) => (i === idx ? { ...s, value: e.target.value } : s)) })
                            }
                            placeholder="14"
                            aria-label={`Stat ${idx + 1} value`}
                            className={CS_INPUT}
                          />
                          <input
                            type="text"
                            value={stat.label}
                            onChange={(e) =>
                              updateCS({ stats: arr.map((s, i) => (i === idx ? { ...s, label: e.target.value } : s)) })
                            }
                            placeholder="Weeks"
                            aria-label={`Stat ${idx + 1} label`}
                            className={CS_INPUT}
                          />
                          <button
                            type="button"
                            onClick={() => updateCS({ stats: arr.filter((_, i) => i !== idx) })}
                            className="p-1.5 rounded-lg text-[var(--p-status-danger)] hover:opacity-85 hover:bg-[var(--p-danger-soft)]"
                            aria-label={`Remove stat ${idx + 1}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Tools Used */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className={CS_LABEL}>Tools Used</span>
                    <button
                      type="button"
                      onClick={() =>
                        updateCS({ tools: [...(editingProject.caseStudy?.tools || []), { name: '', iconUrl: '' }] })
                      }
                      className="px-2.5 py-1 rounded-lg bg-[var(--bg-subtle)] text-[var(--text-heading)] text-xs font-semibold flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Add tool</span>
                    </button>
                  </div>
                  {(editingProject.caseStudy.tools || []).length === 0 ? (
                    <p className="text-xs text-[var(--text-muted)] italic">No tools. Section hidden on the page.</p>
                  ) : (
                    <div className="space-y-2">
                      {(editingProject.caseStudy.tools || []).map((tool, idx, arr) => (
                        <div key={idx} className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_auto_auto] gap-2 items-center p-2 sm:p-0 rounded-xl border sm:border-0 border-[var(--border-subtle)]">
                          <input
                            type="text"
                            value={tool.name}
                            onChange={(e) => {
                              setToolError(null);
                              updateCS({ tools: arr.map((t, i) => (i === idx ? { ...t, name: e.target.value } : t)) });
                            }}
                            placeholder="Figma"
                            aria-label={`Tool ${idx + 1} name`}
                            className={CS_INPUT}
                          />
                          <input
                            type="url"
                            value={tool.iconUrl || ''}
                            onChange={(e) => {
                              setToolError(null);
                              updateCS({ tools: arr.map((t, i) => (i === idx ? { ...t, iconUrl: e.target.value } : t)) });
                            }}
                            placeholder="Icon URL (optional, https://). Empty = first letter"
                            aria-label={`Tool ${idx + 1} icon URL`}
                            aria-describedby={toolError ? 'cs-tool-error' : undefined}
                            className={CS_INPUT}
                          />
                          <label className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-dashed border-[var(--border-subtle)] hover:border-[var(--brand-teal)] text-xs font-semibold text-[var(--text-muted)] cursor-pointer focus-within:outline focus-within:outline-2 focus-within:outline-[var(--brand-teal)]">
                            {uploadingToolIdx === idx ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                            ) : (
                              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                            )}
                            <span>Icon</span>
                            <input
                              type="file"
                              accept=".jpg,.jpeg,.png,.webp"
                              disabled={uploadingToolIdx !== null}
                              className="sr-only"
                              aria-label={`Upload icon for tool ${idx + 1}`}
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) {
                                  handleFileUpload(
                                    file,
                                    (url) =>
                                      setEditingProject((prev) => {
                                        if (!prev || !prev.caseStudy) return prev;
                                        const tools = (prev.caseStudy.tools || []).map((t, i) =>
                                          i === idx ? { ...t, iconUrl: url } : t
                                        );
                                        return { ...prev, caseStudy: { ...prev.caseStudy, tools } };
                                      }),
                                    (err) => setToolError(err || null),
                                    (busy) => setUploadingToolIdx(busy ? idx : null)
                                  );
                                }
                              }}
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() => updateCS({ tools: arr.filter((_, i) => i !== idx) })}
                            className="p-1.5 rounded-lg text-[var(--p-status-danger)] hover:opacity-85 hover:bg-[var(--p-danger-soft)] justify-self-end"
                            aria-label={`Remove tool ${idx + 1}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  {toolError && (
                    <p id="cs-tool-error" className="text-xs text-[var(--p-status-danger)] mt-1">{toolError}</p>
                  )}
                </div>

                {/* Design Process */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className={CS_LABEL}>Design Process (steps)</span>
                    <button
                      type="button"
                      onClick={() =>
                        updateCS({
                          process: [
                            ...(editingProject.caseStudy?.process || []),
                            { title: '', items: [], icon: 'layers' },
                          ],
                        })
                      }
                      className="px-2.5 py-1 rounded-lg bg-[var(--bg-subtle)] text-[var(--text-heading)] text-xs font-semibold flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Add step</span>
                    </button>
                  </div>
                  {(editingProject.caseStudy.process || []).length === 0 ? (
                    <p className="text-xs text-[var(--text-muted)] italic">No steps. Section hidden on the page.</p>
                  ) : (
                    <div className="space-y-3">
                      {(editingProject.caseStudy.process || []).map((step, idx, arr) => (
                        <div key={idx} className="p-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-2">
                          <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto] gap-2 items-center">
                            <input
                              type="text"
                              value={step.title}
                              onChange={(e) => updateProcessStep(idx, { title: e.target.value })}
                              placeholder="Step title, e.g. Empathize"
                              aria-label={`Step ${idx + 1} title`}
                              className={CS_INPUT}
                            />
                            <select
                              value={step.icon || 'layers'}
                              onChange={(e) => updateProcessStep(idx, { icon: e.target.value as ProcessIconKey })}
                              aria-label={`Step ${idx + 1} icon`}
                              className={CS_INPUT}
                            >
                              {PROCESS_ICON_OPTIONS.map((opt) => (
                                <option key={opt.key} value={opt.key}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                            <div className="flex items-center gap-0.5 justify-self-end">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => updateCS({ process: moveInList(arr, idx, 'up') })}
                                className={CS_ROW_BTN}
                                aria-label={`Move step ${idx + 1} up`}
                              >
                                <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === arr.length - 1}
                                onClick={() => updateCS({ process: moveInList(arr, idx, 'down') })}
                                className={CS_ROW_BTN}
                                aria-label={`Move step ${idx + 1} down`}
                              >
                                <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => updateCS({ process: arr.filter((_, i) => i !== idx) })}
                                className="p-1.5 rounded-lg text-[var(--p-status-danger)] hover:opacity-85 hover:bg-[var(--p-danger-soft)]"
                                aria-label={`Remove step ${idx + 1}`}
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </div>
                          <textarea
                            rows={3}
                            value={step.items.join('\n')}
                            onChange={(e) => updateProcessStep(idx, { items: e.target.value.split('\n') })}
                            placeholder={'Sub-items, one per line\nUser Interview\nUser Research'}
                            aria-label={`Step ${idx + 1} sub-items, one per line`}
                            className={CS_INPUT}
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Results */}
                <div>
                  <label className="block text-xs font-bold uppercase text-[var(--text-muted)] mb-1">
                    The Results & Business Outcomes
                  </label>
                  <textarea
                    rows={3}
                    value={editingProject.caseStudy.results || ''}
                    onChange={(e) =>
                      setEditingProject((prev) => {
                        if (!prev || !prev.caseStudy) return null;
                        return {
                          ...prev,
                          caseStudy: { ...prev.caseStudy, results: e.target.value },
                        };
                      })
                    }
                    placeholder="Key metrics, latency improvements, revenue uplift, or conversion stats..."
                    className="w-full px-3.5 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-sm text-[var(--text-heading)] focus:outline-none focus:border-[var(--brand-teal)]"
                  />
                </div>

                {/* Gallery Items */}
                <div className="pt-2">
                  <div className="flex items-center justify-between mb-3">
                    <label className="block text-xs font-bold uppercase text-[var(--text-muted)]">
                      Case Study Lightbox Gallery ({editingProject.caseStudy.gallery?.length || 0} images)
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowAddGallery(true)}
                      className="px-3 py-1.5 rounded-lg bg-[var(--brand-teal)] text-white text-xs font-bold flex items-center space-x-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Image</span>
                    </button>
                  </div>

                  {/* Add Gallery Sub-Form */}
                  {showAddGallery && (
                    <div className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--brand-teal)]/40 space-y-3 mb-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[var(--text-heading)]">
                          Add Gallery Image
                        </span>
                        <div className="flex items-center space-x-1 p-0.5 rounded-lg bg-[var(--bg-subtle)]">
                          <button
                            type="button"
                            onClick={() => setGalleryImgMode('url')}
                            className={`text-[10px] px-2 py-0.5 rounded font-semibold ${
                              galleryImgMode === 'url'
                                ? 'bg-[var(--brand-teal)] text-white'
                                : 'text-[var(--text-muted)]'
                            }`}
                          >
                            Paste URL
                          </button>
                          <button
                            type="button"
                            onClick={() => setGalleryImgMode('upload')}
                            className={`text-[10px] px-2 py-0.5 rounded font-semibold ${
                              galleryImgMode === 'upload'
                                ? 'bg-[var(--brand-teal)] text-white'
                                : 'text-[var(--text-muted)]'
                            }`}
                          >
                            Upload File
                          </button>
                        </div>
                      </div>

                      {galleryImgMode === 'url' ? (
                        <input
                          type="url"
                          value={newGallerySrc}
                          onChange={(e) => {
                            setGalleryUploadError(null);
                            setNewGallerySrc(e.target.value);
                          }}
                          placeholder="https://... (image URL)"
                          className="w-full px-3 py-2 rounded-lg bg-[var(--bg-page)] border border-[var(--border-subtle)] text-xs text-[var(--text-heading)]"
                        />
                      ) : (
                        <label className="flex flex-col items-center justify-center p-3 border-2 border-dashed border-[var(--border-subtle)] rounded-lg cursor-pointer bg-[var(--bg-page)]">
                          {isUploadingGalleryImg ? (
                            <span className="text-xs text-[var(--brand-teal)] font-bold flex items-center space-x-1">
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              <span>Uploading...</span>
                            </span>
                          ) : (
                            <span className="text-xs text-[var(--text-muted)] font-semibold flex items-center space-x-1">
                              <Upload className="w-3.5 h-3.5" />
                              <span>Choose JPG, PNG, WebP (max 5 MB)</span>
                            </span>
                          )}
                          <input
                            type="file"
                            accept=".jpg,.jpeg,.png,.webp"
                            disabled={isUploadingGalleryImg}
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) {
                                handleFileUpload(
                                  file,
                                  (url) => {
                                    setNewGallerySrc(url);
                                    showToast('Gallery image uploaded!', 'success');
                                  },
                                  (err) => setGalleryUploadError(err),
                                  setIsUploadingGalleryImg
                                );
                              }
                            }}
                          />
                        </label>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={newGalleryAlt}
                          onChange={(e) => setNewGalleryAlt(e.target.value)}
                          placeholder="Alt text (required) *"
                          className="w-full px-3 py-1.5 rounded-lg bg-[var(--bg-page)] border border-[var(--border-subtle)] text-xs text-[var(--text-heading)]"
                        />
                        <input
                          type="text"
                          value={newGalleryCaption}
                          onChange={(e) => setNewGalleryCaption(e.target.value)}
                          placeholder="Caption (optional)"
                          className="w-full px-3 py-1.5 rounded-lg bg-[var(--bg-page)] border border-[var(--border-subtle)] text-xs text-[var(--text-heading)]"
                        />
                      </div>

                      {galleryUploadError && (
                        <p className="text-xs text-[var(--p-status-danger)]">{galleryUploadError}</p>
                      )}

                      <div className="flex justify-end space-x-2 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            setShowAddGallery(false);
                            setGalleryUploadError(null);
                          }}
                          className="px-3 py-1 rounded-lg text-xs font-semibold text-[var(--text-muted)]"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={isUploadingGalleryImg}
                          onClick={addGalleryItem}
                          className="px-3.5 py-1 rounded-lg bg-[var(--brand-teal)] text-white text-xs font-bold disabled:opacity-50"
                        >
                          Add to Gallery
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Gallery Items List */}
                  {editingProject.caseStudy.gallery &&
                  editingProject.caseStudy.gallery.length > 0 ? (
                    <div className="space-y-2">
                      {editingProject.caseStudy.gallery.map((item, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between p-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]"
                        >
                          <div className="flex items-center space-x-3 min-w-0">
                            <img
                              src={item.src}
                              alt={item.alt}
                              className="w-16 aspect-[16/9] object-cover rounded-md bg-[var(--bg-subtle)]"
                            />
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-[var(--text-heading)] truncate">
                                {item.alt}
                              </p>
                              {item.caption && (
                                <p className="text-[11px] text-[var(--text-muted)] truncate">
                                  {item.caption}
                                </p>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center space-x-1 shrink-0">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => moveGalleryItem(idx, 'up')}
                              className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-heading)] disabled:opacity-30"
                              title="Move up"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === (editingProject.caseStudy?.gallery?.length || 0) - 1}
                              onClick={() => moveGalleryItem(idx, 'down')}
                              className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-heading)] disabled:opacity-30"
                              title="Move down"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeGalleryItem(idx)}
                              className="p-1 rounded text-[var(--p-status-danger)] hover:opacity-85 hover:bg-[var(--p-danger-soft)]"
                              title="Remove"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-[var(--text-muted)] italic">
                      No gallery images added yet. Click &quot;Add Image&quot; above.
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
          )}

          {saveError && (
            <div
              role="alert"
              className="p-3 rounded-xl border text-xs flex items-center gap-2"
              style={{
                backgroundColor: 'var(--p-danger-soft)',
                borderColor: 'var(--p-danger-border)',
                color: 'var(--p-status-danger)',
              }}
            >
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{saveError}</span>
            </div>
          )}

          {/* Form Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[var(--border-subtle)]">
            <div>
              {JSON.stringify(editingProject) !== formBaselineJson && (
                <span className="text-xs font-medium" style={{ color: 'var(--p-warning)' }}>
                  Unsaved changes
                </span>
              )}
            </div>
            <div className="flex items-center space-x-3">
              <button
                type="button"
                disabled={isSaving}
                onClick={() => {
                  setSaveError(null);
                  setEditingProject(null);
                }}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isUploadingAny || isSaving || !isAdmin}
                title={!isAdmin ? 'Only management can save changes' : undefined}
                className="px-5 py-2.5 rounded-xl bg-[var(--brand-teal)] hover:bg-[var(--brand-teal-hover)] text-white text-xs font-bold shadow-md disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-2 cursor-pointer"
              >
              {isUploadingAny ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Uploading Asset...</span>
                </>
              ) : isSaving ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <span>{isNewProject ? 'Create Project' : 'Save Project Changes'}</span>
              )}
              </button>
            </div>
          </div>
        </form>
      </div>
    );
  }

  // ── Render: Projects List ──
  return (
    <div className="p-6 sm:p-8 rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-6 shadow-xl">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-4 border-b border-[var(--border-subtle)] gap-3">
        <div>
          <h3 className="font-display font-extrabold text-lg text-[var(--text-heading)]">
            Work Projects & Case Studies Studio
          </h3>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            Manage 16:9 portfolio cards, sliding hover panels, preview links, and dedicated case study pages.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {lastSavedAt && !saveError && (
            <span className="text-xs tabular-nums" style={{ color: 'var(--p-status-active)' }}>
              Saved at {lastSavedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
          )}
          <button
            type="button"
            onClick={handleAddNew}
            className="px-4 py-2 rounded-xl bg-[var(--brand-teal)] hover:bg-[var(--brand-teal-hover)] text-white text-xs font-bold shadow-md flex items-center space-x-1.5 w-fit cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add New Project</span>
          </button>
        </div>
      </div>

      {saveError && (
        <div
          role="alert"
          className="p-3 rounded-xl border text-xs flex items-center gap-2"
          style={{
            backgroundColor: 'var(--p-danger-soft)',
            borderColor: 'var(--p-danger-border)',
            color: 'var(--p-status-danger)',
          }}
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{saveError}</span>
        </div>
      )}

      {/* Import banner: until imported, the home page & Portfolio show the old project list */}
      {isAdmin && !homeUsesWorkList && (
        <div
          role="region"
          aria-label="Import legacy projects"
          className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-page)] flex flex-col md:flex-row md:items-center justify-between gap-3"
        >
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[var(--text-heading)]">
              The home page and Portfolio still show the old project list. Import it to edit all projects here. Nothing is deleted.
            </p>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              {legacyToImport.length > 0
                ? `${legacyToImport.length} project(s) from the old list will be imported.`
                : 'No new legacy projects to import — all items are already in this list.'}
            </p>
          </div>
          {legacyToImport.length > 0 && (
            importConfirm ? (
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={handleImportLegacy}
                  className="px-3.5 py-2 rounded-xl bg-[var(--brand-teal)] text-white text-xs font-bold disabled:opacity-50"
                >
                  {isSaving ? 'Importing...' : 'Confirm'}
                </button>
                <button
                  type="button"
                  onClick={() => setImportConfirm(false)}
                  className="px-3 py-2 rounded-xl bg-[var(--bg-surface)] text-[var(--text-muted)] text-xs font-semibold border border-[var(--border-subtle)]"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setImportConfirm(true)}
                className="px-4 py-2 rounded-xl bg-[var(--brand-teal)] hover:bg-[var(--brand-teal-hover)] text-white text-xs font-bold shrink-0 w-fit"
              >
                Import projects
              </button>
            )
          )}
        </div>
      )}

      {homeUsesWorkList && (
        <p className="text-xs text-[var(--text-muted)]">
          The home page shows the first 6 published projects in this order. <span className="font-semibold">/portfolio</span> shows all published projects.
        </p>
      )}

      {/* Projects Table / Card List */}
      {projectsList.length === 0 ? (
        <div className="p-10 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-page)] text-center space-y-3">
          <p className="text-sm font-medium text-[var(--text-heading)]">No work projects yet.</p>
          <p className="text-xs text-[var(--text-muted)]">Add a project to show it on the home page and /work.</p>
          <button
            type="button"
            onClick={handleAddNew}
            className="px-4 py-2 rounded-xl bg-[var(--brand-teal)] hover:bg-[var(--brand-teal-hover)] text-white text-xs font-bold inline-flex items-center space-x-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add New Project</span>
          </button>
        </div>
      ) : (
      <div className="space-y-3">
        {projectsList.map((project, index) => {
          const hasCaseStudy = Boolean(
            project.caseStudy &&
            project.caseStudy.summary &&
            project.caseStudy.summary.trim().length > 0
          );
          const hasPreview = Boolean(project.previewUrl && project.previewUrl.trim().length > 0);

          return (
            <div
              key={project.id}
              className="flex flex-col md:flex-row md:items-center justify-between p-4 rounded-2xl bg-[var(--bg-page)] border border-[var(--border-subtle)] hover:border-[var(--brand-teal)]/40 transition-all gap-4"
            >
              <div className="flex items-center space-x-4 min-w-0">
                {/* 16:9 Thumbnail */}
                <div className="w-24 aspect-[16/9] rounded-xl overflow-hidden bg-[var(--bg-subtle)] border border-[var(--border-subtle)] shrink-0">
                  <img
                    src={project.cardImage?.src || project.img}
                    alt={project.title}
                    className="w-full h-full object-cover"
                  />
                </div>

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span className="text-[11px] font-bold text-[var(--brand-teal)] uppercase tracking-wider">
                      {project.category}
                    </span>
                    {hasCaseStudy ? (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--p-success-soft)] text-[var(--p-status-active)] border border-[var(--p-success-border)] font-semibold">
                        Case Study Active
                      </span>
                    ) : (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--p-surface-subtle)] text-[var(--text-muted)] border border-[var(--p-border)] font-semibold">
                        Card Only
                      </span>
                    )}
                    {hasPreview && (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--p-accent-soft)] text-[var(--p-accent-text)] border border-[var(--p-border)] font-semibold flex items-center gap-1">
                        <ExternalLink className="w-2.5 h-2.5" />
                        <span>Preview Active</span>
                      </span>
                    )}
                  </div>

                  <h4 className="font-display font-bold text-sm text-[var(--text-heading)] truncate">
                    {project.title}
                  </h4>
                  <p className="text-xs text-[var(--text-muted)] truncate max-w-xl">
                    {project.shortDescription}
                  </p>
                  <p className="text-[11px] font-mono text-[var(--text-muted)] mt-0.5">
                    /work/{project.slug}
                  </p>
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center justify-between md:justify-end space-x-2 shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-[var(--border-subtle)]">
                {/* Reorder Buttons */}
                <div className="flex items-center space-x-0.5">
                  <button
                    type="button"
                    disabled={index === 0 || isSaving}
                    onClick={() => moveProject(index, 'up')}
                    className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-heading)] hover:bg-[var(--bg-subtle)] disabled:opacity-20 cursor-pointer"
                    title="Move Up"
                  >
                    <ArrowUp className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={index === projectsList.length - 1 || isSaving}
                    onClick={() => moveProject(index, 'down')}
                    className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-heading)] hover:bg-[var(--bg-subtle)] disabled:opacity-20 cursor-pointer"
                    title="Move Down"
                  >
                    <ArrowDown className="w-4 h-4" />
                  </button>
                </div>

                {/* Published Toggle */}
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => togglePublished(project.id)}
                  className={`px-2.5 py-1.5 rounded-xl text-xs font-bold flex items-center space-x-1.5 transition-colors cursor-pointer disabled:opacity-50 ${
                    project.published
                      ? 'bg-[var(--p-success-soft)] text-[var(--p-status-active)] border border-[var(--p-success-border)]'
                      : 'bg-[var(--p-surface-subtle)] text-[var(--text-muted)] border border-[var(--p-border)]'
                  }`}
                  title={project.published ? 'Published' : 'Hidden'}
                >
                  {project.published ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  <span>{project.published ? 'Published' : 'Draft'}</span>
                </button>

                {/* Edit Button */}
                <button
                  type="button"
                  onClick={() => handleStartEdit(project)}
                  className="p-2 rounded-xl text-[var(--text-heading)] bg-[var(--bg-subtle)] hover:bg-[var(--border-subtle)] cursor-pointer"
                  title="Edit Project"
                >
                  <Edit2 className="w-4 h-4" />
                </button>

                {/* Delete Button */}
                {deleteConfirmId === project.id ? (
                  <div className="flex items-center space-x-1">
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => handleDelete(project.id)}
                      className="px-2 py-1 rounded-lg bg-[var(--p-status-danger)] text-white text-[11px] font-bold disabled:opacity-50"
                    >
                      {isSaving ? 'Saving...' : 'Confirm'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteConfirmId(null)}
                      className="px-2 py-1 rounded-lg bg-[var(--bg-subtle)] text-[var(--text-muted)] text-[11px]"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setDeleteConfirmId(project.id)}
                    className="p-2 rounded-xl text-[var(--p-status-danger)] hover:opacity-85 hover:bg-[var(--p-danger-soft)] cursor-pointer"
                    title="Delete Project"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
      )}
    </div>
  );
};
