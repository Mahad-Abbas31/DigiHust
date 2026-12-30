import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ChevronDown,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Loader2,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { SiteBlogPost, SiteContent, User } from '../../types';
import type { SaveSiteContentResult } from '../../lib/dbService';
import { formatImageUrl } from '../../lib/imageUrlHelper';
import {
  PortalModal,
  RichTextPreview,
  RichTextToolbar,
  WritePreviewSwitch,
  handleRichTextKeyDown,
} from './ui';
import { syncDraft } from './draftSync';

const EXCERPT_MAX = 200;

const BUILTIN_CATEGORIES = [
  'Engineering',
  'AI & Automations',
  'Cybersecurity',
  'Digital Strategy',
  'Product & Design',
];

const STOCK_COVER_PRESETS = [
  {
    label: 'Engineering / Code',
    url: 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&w=1200&q=80',
  },
  {
    label: 'AI / Automation',
    url: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1200&q=80',
  },
  {
    label: 'Cybersecurity',
    url: 'https://images.unsplash.com/photo-1563986768609-322da13575f3?auto=format&fit=crop&w=1200&q=80',
  },
  {
    label: 'Cloud Architecture',
    url: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=1200&q=80',
  },
  {
    label: 'Product & Design',
    url: 'https://images.unsplash.com/photo-1507238691740-187a5b1d37b8?auto=format&fit=crop&w=1200&q=80',
  },
];

export interface BlogContentTabProps {
  siteContent: SiteContent;
  currentUser: User | null;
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

function toUrlSlug(input: string): string {
  return (input || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/(^-|-$)/g, '');
}

function countWords(text: string): number {
  const clean = (text || '').trim();
  if (!clean) return 0;
  return clean.split(/\s+/).filter(Boolean).length;
}

function computeReadTime(words: number): string {
  const minutes = Math.max(1, Math.ceil(words / 200));
  return `${minutes} min read`;
}

function todayIsoDate(): string {
  return new Date().toISOString().split('T')[0];
}

function formatShortDate(raw?: string): string {
  if (!raw) return '—';
  const parsed = Date.parse(raw);
  if (!Number.isFinite(parsed)) return raw;
  return new Date(parsed).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function isValidImageInput(raw: string): boolean {
  const trimmed = (raw || '').trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('data:image/') || trimmed.startsWith('/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

const BlogCoverThumb: React.FC<{ src?: string; category: string; title: string }> = ({
  src,
  category,
  title,
}) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const clean = (src || '').trim();
  const displaySrc = clean ? formatImageUrl(clean, category) : '';

  return (
    <div
      className="w-16 h-11 rounded-[6px] border shrink-0 overflow-hidden flex items-center justify-center"
      style={{
        backgroundColor: 'var(--p-surface-subtle)',
        borderColor: 'var(--portal-border)',
        color: 'var(--portal-text-muted)',
      }}
    >
      {displaySrc && !failed ? (
        <img
          src={displaySrc}
          alt={title || 'Cover thumbnail'}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
          onError={() => setFailed(true)}
        />
      ) : (
        <ImageIcon className="w-4 h-4" aria-hidden="true" />
      )}
    </div>
  );
};

export const BlogContentTab: React.FC<BlogContentTabProps> = ({
  siteContent,
  currentUser,
  updateSiteContent,
  showToast,
  uploadAssetSafely,
}) => {
  const savedList: SiteBlogPost[] = siteContent.blogPosts || [];
  const lastSourceRef = useRef<SiteBlogPost[]>(savedList);
  const [draftList, setDraftList] = useState<SiteBlogPost[]>(savedList);
  const [isSaving, setIsSaving] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Edit drawer state
  const [drawerMode, setDrawerMode] = useState<'add' | 'edit' | null>(null);
  const [drawerPost, setDrawerPost] = useState<SiteBlogPost | null>(null);
  const [originalContent, setOriginalContent] = useState<string>('');
  const [editorMode, setEditorMode] = useState<'write' | 'preview'>('write');
  const [slugTouched, setSlugTouched] = useState(false);
  const [isNewCategory, setIsNewCategory] = useState(false);
  const [customCategoryInput, setCustomCategoryInput] = useState('');
  const [manualReadTime, setManualReadTime] = useState(false);
  const [tagsText, setTagsText] = useState('');
  const [stockMenuOpen, setStockMenuOpen] = useState(false);
  const [isUploadingCover, setIsUploadingCover] = useState(false);
  const [coverError, setCoverError] = useState<string | null>(null);
  const [drawerError, setDrawerError] = useState<string | null>(null);

  const bodyTextareaRef = useRef<HTMLTextAreaElement>(null);
  const stockMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const prevSource = lastSourceRef.current;
    const nextSource = siteContent.blogPosts || [];
    lastSourceRef.current = nextSource;
    setDraftList((prev) => syncDraft(prev, prevSource, nextSource));
  }, [siteContent.blogPosts]);

  // Auto-grow body textarea (min 320px) while in write mode
  useEffect(() => {
    if (editorMode !== 'write' || !drawerPost) return;
    const el = bodyTextareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(el.scrollHeight, 320)}px`;
  }, [drawerPost?.content, editorMode, drawerMode]);

  useEffect(() => {
    if (!stockMenuOpen) return;
    const handleOutside = (event: MouseEvent) => {
      if (stockMenuRef.current && !stockMenuRef.current.contains(event.target as Node)) {
        setStockMenuOpen(false);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setStockMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [stockMenuOpen]);

  const hasUnsavedChanges = useMemo(
    () => JSON.stringify(draftList) !== JSON.stringify(savedList),
    [draftList, savedList]
  );

  const existingCategories = useMemo(() => {
    const seen = new Set<string>(BUILTIN_CATEGORIES);
    for (const post of draftList) {
      const cat = (post.category || '').trim();
      if (cat) seen.add(cat);
    }
    return Array.from(seen);
  }, [draftList]);

  const hasPublishFlagInData = useMemo(
    () => draftList.some((p) => typeof p.isPublished === 'boolean'),
    [draftList]
  );

  const openNewDrawer = () => {
    const initial: SiteBlogPost = {
      id: `blog-${Date.now()}`,
      slug: '',
      title: '',
      excerpt: '',
      content: '',
      category: existingCategories[0] || 'Engineering',
      author: currentUser?.name || '',
      readTime: '1 min read',
      publishedAt: todayIsoDate(),
      imageUrl: '',
      isPublished: true,
      tags: [],
    };
    setDrawerMode('add');
    setDrawerPost(initial);
    setOriginalContent('');
    setEditorMode('write');
    setSlugTouched(false);
    setIsNewCategory(false);
    setCustomCategoryInput('');
    setManualReadTime(false);
    setTagsText('');
    setStockMenuOpen(false);
    setCoverError(null);
    setDrawerError(null);
  };

  const openEditDrawer = (post: SiteBlogPost) => {
    const words = countWords(post.content || '');
    const autoReadTime = computeReadTime(words);
    const hasCustomReadTime =
      Boolean((post.readTime || '').trim()) && post.readTime.trim() !== autoReadTime;

    setDrawerMode('edit');
    setDrawerPost({
      ...post,
      tags: Array.isArray(post.tags) ? [...post.tags] : [],
    });
    setOriginalContent(post.content || '');
    setEditorMode('write');
    setSlugTouched(true);
    setIsNewCategory(false);
    setCustomCategoryInput('');
    setManualReadTime(hasCustomReadTime);
    setTagsText(Array.isArray(post.tags) ? post.tags.join(', ') : '');
    setStockMenuOpen(false);
    setCoverError(null);
    setDrawerError(null);
  };

  const closeDrawer = () => {
    if (isUploadingCover) return;
    setDrawerMode(null);
    setDrawerPost(null);
    setStockMenuOpen(false);
    setCoverError(null);
    setDrawerError(null);
  };

  const wordCount = drawerPost ? countWords(drawerPost.content || '') : 0;
  const autoReadTimeLabel = computeReadTime(wordCount);

  const normalizedSlugCandidate = drawerPost ? toUrlSlug(drawerPost.slug) : '';
  const hasDuplicateSlug = Boolean(
    drawerPost &&
      normalizedSlugCandidate &&
      draftList.some(
        (p) =>
          p.id !== drawerPost.id &&
          toUrlSlug(p.slug) === normalizedSlugCandidate
      )
  );

  const handleCoverUpload = async (file: File) => {
    setCoverError(null);
    setIsUploadingCover(true);
    try {
      const uploadedUrl = await uploadAssetSafely(file, 'blog');
      if (!uploadedUrl) {
        setCoverError('Could not upload image. Try another file or paste a URL.');
        return;
      }
      setDrawerPost((prev) => (prev ? { ...prev, imageUrl: uploadedUrl } : null));
    } catch {
      setCoverError('Could not upload image. Try another file or paste a URL.');
    } finally {
      setIsUploadingCover(false);
    }
  };

  const handleDrawerDone = (e: React.FormEvent) => {
    e.preventDefault();
    if (!drawerPost || isUploadingCover) return;

    const cleanTitle = drawerPost.title.trim();
    const cleanSlug = toUrlSlug(drawerPost.slug || cleanTitle);
    const cleanCategory = (
      isNewCategory ? customCategoryInput : drawerPost.category
    ).trim();
    const cleanAuthor = (drawerPost.author || '').trim() || currentUser?.name || 'DigiHust';
    const cleanExcerpt = (drawerPost.excerpt || '').trim();
    const cleanBody = drawerPost.content || '';
    const cleanImageUrl = (drawerPost.imageUrl || '').trim();

    if (!cleanTitle) {
      setDrawerError('Title is required.');
      return;
    }
    if (!cleanSlug) {
      setDrawerError('Slug must include letters or numbers.');
      return;
    }
    const slugConflict = draftList.some(
      (p) => p.id !== drawerPost.id && toUrlSlug(p.slug) === cleanSlug
    );
    if (slugConflict) {
      setDrawerError('This slug is already used by another post.');
      return;
    }
    if (!cleanCategory) {
      setDrawerError('Category is required.');
      return;
    }
    if (cleanExcerpt.length > EXCERPT_MAX) {
      setDrawerError(`Excerpt must be ${EXCERPT_MAX} characters or less.`);
      return;
    }
    if (!isValidImageInput(cleanImageUrl)) {
      setDrawerError('Cover image link must start with https:// or http://.');
      return;
    }

    const parsedTags = tagsText
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean)
      .filter((t, i, arr) => arr.findIndex((x) => x.toLowerCase() === t.toLowerCase()) === i);

    const contentChanged =
      drawerMode === 'add' || cleanBody.trim() !== (originalContent || '').trim();

    const finalized: SiteBlogPost = {
      ...drawerPost,
      slug: cleanSlug,
      title: cleanTitle,
      excerpt: cleanExcerpt,
      content: cleanBody,
      category: cleanCategory,
      author: cleanAuthor,
      readTime:
        manualReadTime && drawerPost.readTime.trim()
          ? drawerPost.readTime.trim()
          : computeReadTime(countWords(cleanBody)),
      publishedAt: contentChanged ? todayIsoDate() : drawerPost.publishedAt || todayIsoDate(),
      imageUrl: cleanImageUrl,
      isPublished: drawerPost.isPublished !== false,
      tags: Array.isArray(drawerPost.tags) || parsedTags.length > 0 ? parsedTags : undefined,
    };

    if (drawerMode === 'add') {
      setDraftList((prev) => [finalized, ...prev]);
    } else {
      setDraftList((prev) =>
        prev.map((post) => (post.id === finalized.id ? finalized : post))
      );
    }

    setSaveError(null);
    setLastSavedAt(null);
    closeDrawer();
  };

  const handleDelete = (post: SiteBlogPost) => {
    if (!confirm(`Delete "${post.title || 'this post'}"?`)) return;
    setDraftList((prev) => prev.filter((item) => item.id !== post.id));
    setSaveError(null);
    setLastSavedAt(null);
  };

  const handleSaveChanges = async () => {
    if (!hasUnsavedChanges || isSaving) return;
    setSaveError(null);
    setIsSaving(true);
    try {
      const res = await updateSiteContent('blogPosts', draftList);
      if (!res.ok) {
        const msg = res.error || 'Could not save. Check your connection or your permissions.';
        setLastSavedAt(null);
        setSaveError(msg);
        showToast(msg, 'error');
        return;
      }
      setSaveError(null);
      setLastSavedAt(new Date());
      showToast('Blog posts saved.', 'success');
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
            Blog and insights
          </h3>
          <p className="text-xs mt-0.5" style={{ color: 'var(--portal-text-muted)' }}>
            Shown on the website at /blog.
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
            onClick={openNewDrawer}
            className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-[8px] border text-xs font-medium cursor-pointer hover:bg-[var(--p-row-hover)]"
            style={{
              backgroundColor: 'transparent',
              borderColor: 'var(--portal-border)',
              color: 'var(--portal-text)',
            }}
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>New post</span>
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
          <FileText className="w-7 h-7 mx-auto opacity-50" style={{ color: 'var(--portal-text-muted)' }} aria-hidden="true" />
          <p className="text-sm font-medium" style={{ color: 'var(--portal-text-muted)' }}>
            No posts yet.
          </p>
          <button
            type="button"
            onClick={openNewDrawer}
            className="inline-flex items-center gap-1.5 px-4 h-9 rounded-[8px] text-xs font-medium cursor-pointer"
            style={{
              backgroundColor: 'var(--portal-accent)',
              color: 'var(--portal-accent-contrast)',
            }}
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>New post</span>
          </button>
        </div>
      ) : (
        <div className="space-y-2.5">
          {draftList.map((post) => {
            const statusText =
              hasPublishFlagInData || typeof post.isPublished === 'boolean'
                ? post.isPublished !== false
                  ? 'Published'
                  : 'Draft'
                : null;
            const metaParts = [
              post.category,
              post.author,
              formatShortDate(post.publishedAt),
              statusText,
            ].filter(Boolean);

            return (
              <div
                key={post.id}
                className="p-3.5 border rounded-[12px] flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors hover:bg-[var(--p-row-hover)]"
                style={{
                  backgroundColor: 'var(--portal-surface)',
                  borderColor: 'var(--portal-border)',
                }}
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <BlogCoverThumb
                    src={post.imageUrl}
                    category={post.category}
                    title={post.title}
                  />
                  <div className="min-w-0 flex-1">
                    <div
                      className="text-sm font-semibold truncate"
                      style={{ color: 'var(--portal-text)' }}
                    >
                      {post.title || 'Untitled post'}
                    </div>
                    <p
                      className="text-xs truncate mt-0.5"
                      style={{ color: 'var(--portal-text-muted)' }}
                    >
                      {metaParts.join(' · ')}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditDrawer(post)}
                    className="px-3 h-8 rounded-[8px] border text-xs font-medium cursor-pointer hover:bg-[var(--p-surface-subtle)]"
                    style={{
                      borderColor: 'var(--portal-border)',
                      color: 'var(--portal-text)',
                    }}
                  >
                    Edit
                  </button>

                  {post.slug && (
                    <a
                      href={`/blog/${post.slug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-3 h-8 rounded-[8px] border text-xs font-medium hover:bg-[var(--p-surface-subtle)]"
                      style={{
                        borderColor: 'var(--portal-border)',
                        color: 'var(--portal-text-secondary)',
                      }}
                    >
                      <span>View on site</span>
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  )}

                  <button
                    type="button"
                    onClick={() => handleDelete(post)}
                    aria-label={`Delete ${post.title || 'post'}`}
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

      {/* Wide Side Panel (Desktop) / Full-Screen Sheet (Mobile) */}
      <PortalModal
        open={Boolean(drawerMode && drawerPost)}
        onClose={closeDrawer}
        labelledBy="blog-drawer-title"
        variant="drawer"
        maxWidthClassName="dh-blog-drawer-panel"
        panelClassName="p-5 sm:p-6 flex flex-col gap-4"
      >
        {drawerPost && drawerMode && (
          <form onSubmit={handleDrawerDone} className="flex flex-col flex-1 gap-4 min-h-0">
            <div className="flex items-center justify-between gap-3 shrink-0">
              <h3
                id="blog-drawer-title"
                className="text-base font-semibold"
                style={{ color: 'var(--portal-text)' }}
              >
                {drawerMode === 'add' ? 'New post' : 'Edit post'}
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

            <div className="dh-blog-drawer-scroll">
              <div className="dh-blog-drawer-grid">
                {/* Main Column: Title & Rich Markdown Body */}
                <div className="flex flex-col gap-4 min-w-0">
                <div>
                  <label
                    htmlFor="blog-post-title"
                    className="block text-[14px] font-medium mb-1.5"
                    style={{ color: 'var(--portal-text)' }}
                  >
                    Title
                  </label>
                  <input
                    id="blog-post-title"
                    type="text"
                    required
                    value={drawerPost.title}
                    onChange={(e) => {
                      const nextTitle = e.target.value;
                      setDrawerPost((prev) => {
                        if (!prev) return null;
                        const nextSlug =
                          drawerMode === 'add' && !slugTouched
                            ? toUrlSlug(nextTitle)
                            : prev.slug;
                        return { ...prev, title: nextTitle, slug: nextSlug };
                      });
                      if (drawerError) setDrawerError(null);
                    }}
                    placeholder="Enter post title"
                    className="w-full h-10 px-3 rounded-[8px] border text-sm font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)]"
                    style={{
                      backgroundColor: 'var(--portal-input-bg)',
                      borderColor: 'var(--portal-border)',
                      color: 'var(--portal-text)',
                    }}
                  />
                </div>

                <div className="flex flex-col flex-1 gap-2 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <label
                        htmlFor="blog-post-body"
                        className="text-[14px] font-medium"
                        style={{ color: 'var(--portal-text)' }}
                      >
                        Body
                      </label>
                      <span
                        className="text-xs tabular-nums"
                        style={{ color: 'var(--portal-text-muted)' }}
                      >
                        {wordCount} {wordCount === 1 ? 'word' : 'words'}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 flex-nowrap overflow-x-auto max-w-full">
                      {editorMode === 'write' && (
                        <RichTextToolbar
                          textareaRef={bodyTextareaRef}
                          value={drawerPost.content || ''}
                          className="shrink-0"
                          onChange={(nextBody) =>
                            setDrawerPost((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    content: nextBody,
                                    readTime: manualReadTime
                                      ? prev.readTime
                                      : computeReadTime(countWords(nextBody)),
                                  }
                                : null
                            )
                          }
                        />
                      )}
                      <div className="shrink-0">
                        <WritePreviewSwitch mode={editorMode} onChange={setEditorMode} />
                      </div>
                    </div>
                  </div>

                  {editorMode === 'write' ? (
                    <textarea
                      ref={bodyTextareaRef}
                      id="blog-post-body"
                      rows={14}
                      value={drawerPost.content || ''}
                      onChange={(e) => {
                        const nextBody = e.target.value;
                        setDrawerPost((prev) =>
                          prev
                            ? {
                                ...prev,
                                content: nextBody,
                                readTime: manualReadTime
                                  ? prev.readTime
                                  : computeReadTime(countWords(nextBody)),
                              }
                            : null
                        );
                      }}
                      onKeyDown={(e) =>
                        handleRichTextKeyDown(
                          e,
                          bodyTextareaRef.current,
                          drawerPost.content || '',
                          (nextBody) =>
                            setDrawerPost((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    content: nextBody,
                                    readTime: manualReadTime
                                      ? prev.readTime
                                      : computeReadTime(countWords(nextBody)),
                                  }
                                : null
                            )
                        )
                      }
                      placeholder="Write using ### Heading, **bold**, *italic*, - bullets, 1. numbered items, > quote, or [text](https://...)."
                      className="w-full flex-1 p-3.5 rounded-[8px] border text-sm leading-relaxed font-mono resize-y focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)]"
                      style={{
                        minHeight: '320px',
                        backgroundColor: 'var(--portal-input-bg)',
                        borderColor: 'var(--portal-border)',
                        color: 'var(--portal-text)',
                      }}
                    />
                  ) : (
                    <div
                      className="w-full flex-1 p-4 rounded-[8px] border overflow-y-auto"
                      style={{
                        minHeight: '320px',
                        backgroundColor: 'var(--portal-input-bg)',
                        borderColor: 'var(--portal-border)',
                      }}
                    >
                      <RichTextPreview text={drawerPost.content} />
                    </div>
                  )}
                </div>
              </div>

              {/* Side Column: Metadata */}
              <div className="space-y-4 min-w-0">
                <div>
                  <label
                    htmlFor="blog-post-slug"
                    className="block text-[14px] font-medium mb-1.5"
                    style={{ color: 'var(--portal-text)' }}
                  >
                    Slug
                  </label>
                  <input
                    id="blog-post-slug"
                    type="text"
                    required
                    value={drawerPost.slug}
                    onChange={(e) => {
                      setSlugTouched(true);
                      const clean = toUrlSlug(e.target.value);
                      setDrawerPost((prev) => (prev ? { ...prev, slug: clean } : null));
                      if (drawerError) setDrawerError(null);
                    }}
                    placeholder="article-url-slug"
                    className="w-full h-10 px-3 rounded-[8px] border text-sm font-mono focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)]"
                    style={{
                      backgroundColor: 'var(--portal-input-bg)',
                      borderColor: hasDuplicateSlug
                        ? 'var(--p-status-danger)'
                        : 'var(--portal-border)',
                      color: 'var(--portal-text)',
                    }}
                  />
                  {hasDuplicateSlug ? (
                    <p className="text-xs mt-1" role="alert" style={{ color: 'var(--p-status-danger)' }}>
                      This slug is already used by another post.
                    </p>
                  ) : (
                    <p className="text-xs mt-1 truncate" style={{ color: 'var(--portal-text-muted)' }}>
                      /blog/{drawerPost.slug || 'post-slug'}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="blog-post-category"
                    className="block text-[14px] font-medium mb-1.5"
                    style={{ color: 'var(--portal-text)' }}
                  >
                    Category
                  </label>
                  <select
                    id="blog-post-category"
                    value={isNewCategory ? '__new__' : drawerPost.category}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === '__new__') {
                        setIsNewCategory(true);
                        setCustomCategoryInput('');
                      } else {
                        setIsNewCategory(false);
                        setDrawerPost((prev) => (prev ? { ...prev, category: val } : null));
                      }
                    }}
                    className="w-full h-10 px-3 rounded-[8px] border text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)]"
                    style={{
                      backgroundColor: 'var(--portal-input-bg)',
                      borderColor: 'var(--portal-border)',
                      color: 'var(--portal-text)',
                    }}
                  >
                    {existingCategories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                    <option value="__new__">New category...</option>
                  </select>

                  {isNewCategory && (
                    <input
                      type="text"
                      aria-label="New category name"
                      value={customCategoryInput}
                      onChange={(e) => setCustomCategoryInput(e.target.value)}
                      placeholder="Enter category name"
                      className="w-full h-10 px-3 mt-2 rounded-[8px] border text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)]"
                      style={{
                        backgroundColor: 'var(--portal-input-bg)',
                        borderColor: 'var(--portal-border)',
                        color: 'var(--portal-text)',
                      }}
                    />
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="blog-post-author"
                      className="block text-[14px] font-medium mb-1.5"
                      style={{ color: 'var(--portal-text)' }}
                    >
                      Author name
                    </label>
                    <input
                      id="blog-post-author"
                      type="text"
                      value={drawerPost.author}
                      onChange={(e) =>
                        setDrawerPost((prev) => (prev ? { ...prev, author: e.target.value } : null))
                      }
                      placeholder="Author name"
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
                      htmlFor="blog-post-status"
                      className="block text-[14px] font-medium mb-1.5"
                      style={{ color: 'var(--portal-text)' }}
                    >
                      Status
                    </label>
                    <select
                      id="blog-post-status"
                      value={drawerPost.isPublished !== false ? 'published' : 'draft'}
                      onChange={(e) =>
                        setDrawerPost((prev) =>
                          prev ? { ...prev, isPublished: e.target.value === 'published' } : null
                        )
                      }
                      className="w-full h-10 px-3 rounded-[8px] border text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)]"
                      style={{
                        backgroundColor: 'var(--portal-input-bg)',
                        borderColor: 'var(--portal-border)',
                        color: 'var(--portal-text)',
                      }}
                    >
                      <option value="published">Published</option>
                      <option value="draft">Draft</option>
                    </select>
                  </div>
                </div>

                {/* Cover image */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[14px] font-medium" style={{ color: 'var(--portal-text)' }}>
                      Cover image
                    </span>
                    <div className="flex items-center gap-2">
                      <div className="relative" ref={stockMenuRef}>
                        <button
                          type="button"
                          aria-expanded={stockMenuOpen}
                          aria-haspopup="menu"
                          onClick={() => setStockMenuOpen((prev) => !prev)}
                          className="inline-flex items-center gap-1 text-xs font-medium hover:underline cursor-pointer"
                          style={{ color: 'var(--portal-accent-text, var(--portal-accent))' }}
                        >
                          <span>Stock covers</span>
                          <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>

                        {stockMenuOpen && (
                          <div
                            role="menu"
                            aria-label="Stock covers"
                            className="absolute right-0 top-full mt-1 z-30 w-48 py-1 rounded-[10px] border"
                            style={{
                              backgroundColor: 'var(--portal-surface)',
                              borderColor: 'var(--portal-border-strong)',
                              boxShadow: 'var(--p-shadow-menu)',
                            }}
                          >
                            {STOCK_COVER_PRESETS.map((preset) => (
                              <button
                                key={preset.label}
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setDrawerPost((prev) =>
                                    prev ? { ...prev, imageUrl: preset.url } : null
                                  );
                                  setStockMenuOpen(false);
                                }}
                                className="w-full text-left px-3 py-1.5 text-xs hover:bg-[var(--p-row-hover)] cursor-pointer"
                                style={{ color: 'var(--portal-text)' }}
                              >
                                {preset.label}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      {drawerPost.imageUrl?.trim() && (
                        <button
                          type="button"
                          onClick={() =>
                            setDrawerPost((prev) => (prev ? { ...prev, imageUrl: '' } : null))
                          }
                          className="text-xs font-medium hover:underline cursor-pointer"
                          style={{ color: 'var(--p-status-danger)' }}
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </div>

                  <div
                    className="w-full aspect-video rounded-[8px] border overflow-hidden flex items-center justify-center"
                    style={{
                      backgroundColor: 'var(--p-surface-subtle)',
                      borderColor: 'var(--portal-border)',
                    }}
                  >
                    {drawerPost.imageUrl?.trim() ? (
                      <img
                        src={formatImageUrl(drawerPost.imageUrl, drawerPost.category)}
                        alt={drawerPost.title || 'Cover preview'}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-xs" style={{ color: 'var(--portal-text-muted)' }}>
                        No cover image
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 min-w-0">
                    <input
                      type="url"
                      aria-label="Cover image URL"
                      value={drawerPost.imageUrl || ''}
                      onChange={(e) => {
                        setDrawerPost((prev) =>
                          prev ? { ...prev, imageUrl: e.target.value } : null
                        );
                        if (drawerError) setDrawerError(null);
                      }}
                      placeholder="https://..."
                      className="flex-1 min-w-0 h-9 px-3 rounded-[8px] border text-xs font-mono focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)]"
                      style={{
                        backgroundColor: 'var(--portal-input-bg)',
                        borderColor: 'var(--portal-border)',
                        color: 'var(--portal-text)',
                      }}
                    />
                    <label
                      className="inline-flex items-center gap-1.5 px-3 h-9 rounded-[8px] border text-xs font-medium cursor-pointer shrink-0 whitespace-nowrap hover:bg-[var(--p-row-hover)]"
                      style={{
                        borderColor: 'var(--portal-border)',
                        color: 'var(--portal-text)',
                      }}
                    >
                      {isUploadingCover ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      <span>{isUploadingCover ? 'Uploading...' : 'Upload'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        disabled={isUploadingCover}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) void handleCoverUpload(file);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>

                  {coverError && (
                    <p className="text-xs" role="alert" style={{ color: 'var(--p-status-danger)' }}>
                      {coverError}
                    </p>
                  )}
                </div>

                {/* Excerpt */}
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label
                      htmlFor="blog-post-excerpt"
                      className="text-[14px] font-medium"
                      style={{ color: 'var(--portal-text)' }}
                    >
                      Excerpt
                    </label>
                    <span
                      className="text-xs tabular-nums"
                      style={{
                        color:
                          (drawerPost.excerpt || '').length > EXCERPT_MAX
                            ? 'var(--p-status-danger)'
                            : 'var(--portal-text-muted)',
                      }}
                    >
                      {(drawerPost.excerpt || '').length} / {EXCERPT_MAX}
                    </span>
                  </div>
                  <textarea
                    id="blog-post-excerpt"
                    rows={3}
                    maxLength={EXCERPT_MAX}
                    value={drawerPost.excerpt || ''}
                    onChange={(e) => {
                      setDrawerPost((prev) =>
                        prev ? { ...prev, excerpt: e.target.value } : null
                      );
                      if (drawerError) setDrawerError(null);
                    }}
                    placeholder="Short summary shown on blog cards"
                    className="w-full p-3 rounded-[8px] border text-sm leading-relaxed resize-y focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)]"
                    style={{
                      backgroundColor: 'var(--portal-input-bg)',
                      borderColor: 'var(--portal-border)',
                      color: 'var(--portal-text)',
                    }}
                  />
                </div>

                {/* Read time */}
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label
                      htmlFor="blog-post-readtime"
                      className="text-[14px] font-medium"
                      style={{ color: 'var(--portal-text)' }}
                    >
                      Read time
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        const nextManual = !manualReadTime;
                        setManualReadTime(nextManual);
                        if (!nextManual) {
                          setDrawerPost((prev) =>
                            prev ? { ...prev, readTime: autoReadTimeLabel } : null
                          );
                        }
                      }}
                      className="text-xs font-medium hover:underline cursor-pointer"
                      style={{ color: 'var(--portal-accent-text, var(--portal-accent))' }}
                    >
                      {manualReadTime ? 'Use calculated' : 'Override'}
                    </button>
                  </div>
                  {manualReadTime ? (
                    <input
                      id="blog-post-readtime"
                      type="text"
                      value={drawerPost.readTime}
                      onChange={(e) =>
                        setDrawerPost((prev) =>
                          prev ? { ...prev, readTime: e.target.value } : null
                        )
                      }
                      placeholder={autoReadTimeLabel}
                      className="w-full h-10 px-3 rounded-[8px] border text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)]"
                      style={{
                        backgroundColor: 'var(--portal-input-bg)',
                        borderColor: 'var(--portal-border)',
                        color: 'var(--portal-text)',
                      }}
                    />
                  ) : (
                    <p
                      id="blog-post-readtime"
                      className="text-sm tabular-nums"
                      style={{ color: 'var(--portal-text-secondary)' }}
                    >
                      {autoReadTimeLabel}
                    </p>
                  )}
                </div>

                {/* Tags */}
                <div>
                  <label
                    htmlFor="blog-post-tags"
                    className="block text-[14px] font-medium mb-1.5"
                    style={{ color: 'var(--portal-text)' }}
                  >
                    Tags
                  </label>
                  <input
                    id="blog-post-tags"
                    type="text"
                    value={tagsText}
                    onChange={(e) => setTagsText(e.target.value)}
                    placeholder="Architecture, SEO, Automation"
                    className="w-full h-10 px-3 rounded-[8px] border text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)]"
                    style={{
                      backgroundColor: 'var(--portal-input-bg)',
                      borderColor: 'var(--portal-border)',
                      color: 'var(--portal-text)',
                    }}
                  />
                </div>
              </div>
              </div>
            </div>

            {drawerError && (
              <p className="text-xs shrink-0" role="alert" style={{ color: 'var(--p-status-danger)' }}>
                {drawerError}
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 shrink-0">
              <button
                type="button"
                disabled={isUploadingCover}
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
                disabled={isUploadingCover || hasDuplicateSlug}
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
