import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Check, Clock, Copy } from 'lucide-react';
import { useParams } from 'react-router-dom';
import { SEOHead } from '../seo/SEOHead';
import { NotFoundPage } from '../utility/NotFoundPage';
import { BLOG_POSTS } from './Blog';
import { BlogCard } from './BlogCard';
import { LavaButton } from '../ui/LavaButton';
import { useApp } from '../../context/AppContext';
import { useLanguage } from '../../context/LanguageContext';
import {
  findBlogPostBySlug,
  getPublishedBlogPosts,
  hasSavedBlogPosts,
} from '../../lib/blogContent';
import { extractRichHeadings, RichTextBody } from '../../lib/richTextRenderer';
import './BlogPost.css';

function getInitials(name: string): string {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'DH';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const BlogPost: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { siteContent, cmsReady, users } = useApp();
  const { t } = useLanguage();

  const articleRef = useRef<HTMLElement>(null);
  const [readProgress, setReadProgress] = useState(0);
  const [activeHeadingId, setActiveHeadingId] = useState<string | null>(null);
  const [coverFailed, setCoverFailed] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  const [prefersReducedMotion, setPrefersReducedMotion] = useState(
    () =>
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const hasSavedPosts = hasSavedBlogPosts(siteContent);
  const allPosts = useMemo(
    () => getPublishedBlogPosts(siteContent, BLOG_POSTS, users),
    [siteContent, users]
  );

  const post = useMemo(
    () => findBlogPostBySlug(siteContent, slug, BLOG_POSTS, users),
    [siteContent, slug, users]
  );

  useEffect(() => {
    setCoverFailed(false);
  }, [post?.slug, post?.image]);

  const headings = useMemo(
    () => (post?.content ? extractRichHeadings(post.content) : []),
    [post?.content]
  );
  const showToc = headings.length >= 3;

  useEffect(() => {
    if (headings.length > 0) {
      setActiveHeadingId(headings[0].id);
    } else {
      setActiveHeadingId(null);
    }
  }, [headings]);

  // Reading progress bar (requestAnimationFrame throttled; omitted when reduced-motion)
  useEffect(() => {
    if (prefersReducedMotion || typeof window === 'undefined') {
      setReadProgress(0);
      return;
    }

    let rafId: number | null = null;
    const updateProgress = () => {
      rafId = null;
      const node = articleRef.current;
      if (!node) return;
      const rect = node.getBoundingClientRect();
      const total = Math.max(1, node.offsetHeight - window.innerHeight * 0.45);
      const passed = window.innerHeight * 0.35 - rect.top;
      const next = Math.max(0, Math.min(1, passed / total));
      setReadProgress(next);
    };

    const schedule = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(updateProgress);
    };

    updateProgress();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [prefersReducedMotion, post?.slug]);

  // Sticky TOC heading tracker via IntersectionObserver
  useEffect(() => {
    if (!showToc || typeof document === 'undefined' || typeof IntersectionObserver === 'undefined') {
      return;
    }
    const elements = headings
      .map((h) => document.getElementById(h.id))
      .filter((el): el is HTMLElement => el !== null);

    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((entry) => entry.isIntersecting);
        if (visible.length > 0) {
          visible.sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
          setActiveHeadingId(visible[0].target.id);
        }
      },
      { rootMargin: '-96px 0px -65% 0px', threshold: 0 }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [showToc, headings]);

  const moreArticles = useMemo(() => {
    if (!post) return [];
    const others = allPosts.filter((p) => p.slug !== post.slug);
    const sameCategory = others.filter((p) => p.category === post.category);
    const rest = others.filter((p) => p.category !== post.category);
    return [...sameCategory, ...rest].slice(0, 3);
  }, [allPosts, post]);

  if (!post && !cmsReady && !hasSavedPosts) {
    return <div className="pt-16 min-h-screen bg-[var(--bg-page)]" aria-busy="true" />;
  }

  if (!post) {
    return <NotFoundPage />;
  }

  const canonical =
    typeof window !== 'undefined'
      ? `${window.location.origin}/blog/${post.slug}`
      : `https://digihust.vercel.app/blog/${post.slug}`;

  const showCoverImage = Boolean(post.hasCoverImage && post.image && !coverFailed);

  const articleSchema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: post.title,
    description: post.excerpt,
    ...(showCoverImage ? { image: post.image } : {}),
    author: {
      '@type': 'Person',
      name: post.author,
    },
    publisher: {
      '@type': 'Organization',
      name: 'DigiHust',
      logo: {
        '@type': 'ImageObject',
        url: 'https://www.digihust.tech/logo.png',
      },
    },
    datePublished: post.publishedIso,
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': canonical,
    },
  };

  const authorInitials = getInitials(post.author);

  const handleCopyLink = () => {
    if (typeof window === 'undefined' || !navigator.clipboard) return;
    navigator.clipboard
      .writeText(window.location.href)
      .then(() => {
        setCopiedLink(true);
        if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
        copyTimerRef.current = window.setTimeout(() => setCopiedLink(false), 2000);
      })
      .catch(() => {});
  };

  const handleTocClick = (e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    e.preventDefault();
    const target = document.getElementById(id);
    if (!target) return;
    target.scrollIntoView({
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
      block: 'start',
    });
    setActiveHeadingId(id);
  };

  return (
    <div className="pt-16 min-h-screen bg-[var(--bg-page)] text-[var(--text-body)] overflow-x-clip">
      <SEOHead
        title={`${post.title} | DigiHust Insights`}
        description={post.excerpt}
        canonical={canonical}
        ogType="article"
        ogImage={showCoverImage ? post.image : undefined}
        schema={articleSchema}
      />

      {!prefersReducedMotion && (
        <div
          aria-hidden="true"
          className="dh-article-progress"
          style={{ transform: `scaleX(${readProgress})` }}
        />
      )}

      {/* ── Wide Rounded Hero Card (max 1200px) ── */}
      <header className="dh-article-hero-wrap">
        <div className="dh-article-container">
          <div className="dh-article-hero">
            {showCoverImage && (
              <>
                <img
                  src={post.image}
                  alt={post.title}
                  width={1200}
                  height={520}
                  loading="eager"
                  fetchPriority="high"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  onError={() => setCoverFailed(true)}
                  className="dh-article-hero__img"
                />
                <div className="dh-article-hero__scrim" aria-hidden="true" />
              </>
            )}

            <div className="dh-article-hero__content">
              <div className="dh-article-hero__crumbs">
                <Link to="/blog" className="dh-article-hero__back">
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                  <span>{t('blog_back_to_insights')}</span>
                </Link>

                {post.category && (
                  <Link
                    to={`/blog?category=${encodeURIComponent(post.category)}`}
                    className="dh-article-hero__category"
                  >
                    {post.category}
                  </Link>
                )}
              </div>

              <h1 className="dh-article-hero__title">{post.title}</h1>

              <div className="dh-article-hero__meta">
                <div className="dh-article-hero__meta-left">
                  <div className="dh-article-hero__author">
                    {post.authorAvatar ? (
                      <img
                        src={post.authorAvatar}
                        alt={post.author}
                        width={36}
                        height={36}
                        className="w-9 h-9 rounded-full object-cover border border-white/20 shrink-0"
                      />
                    ) : (
                      <span
                        aria-hidden="true"
                        className="w-9 h-9 rounded-full bg-white/15 text-white border border-white/25 inline-flex items-center justify-center font-heading font-semibold text-xs shrink-0"
                      >
                        {authorInitials}
                      </span>
                    )}
                    <div>
                      <span className="font-semibold text-white">{post.author}</span>
                      {post.authorRole && (
                        <span className="text-white/75"> · {post.authorRole}</span>
                      )}
                    </div>
                  </div>

                  <span aria-hidden="true" className="text-white/40">·</span>
                  <span>{post.date}</span>
                  <span aria-hidden="true" className="text-white/40">·</span>
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{post.readTime}</span>
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="dh-article-hero__copy-btn"
                >
                  {copiedLink ? (
                    <>
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t('blog_copied')}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t('blog_copy_link')}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* ── Body + Sticky Left TOC inside Wide 1200px Container ── */}
      <article ref={articleRef} className="dh-article-body-section">
        <div className="dh-article-container">
          <div className={`dh-article-flow ${showToc ? 'dh-article-flow--with-toc' : ''}`}>
            {showToc && (
              <nav className="dh-article-toc" aria-label={t('blog_on_this_page')}>
                <h2 className="dh-article-toc__title">{t('blog_on_this_page')}</h2>
                <ul className="dh-article-toc__list">
                  {headings.map((heading) => {
                    const isActive = activeHeadingId === heading.id;
                    return (
                      <li key={heading.id}>
                        <a
                          href={`#${heading.id}`}
                          onClick={(e) => handleTocClick(e, heading.id)}
                          aria-current={isActive ? 'location' : undefined}
                          className={`dh-article-toc__link ${
                            heading.level === 3 ? 'dh-article-toc__link--sub' : ''
                          } ${isActive ? 'dh-article-toc__link--active' : ''}`}
                        >
                          {heading.text}
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </nav>
            )}

            <div className="dh-article-reading-col">
              {post.excerpt && <p className="dh-article-lead">{post.excerpt}</p>}

              {post.content && <RichTextBody text={post.content} />}

              {post.tags && post.tags.length > 0 && (
                <div className="dh-article-tags">
                  {post.tags.map((tag) => (
                    <Link
                      key={tag}
                      to={`/blog${post.category ? `?category=${encodeURIComponent(post.category)}` : ''}`}
                      className="dh-article-tag-link"
                    >
                      #{tag}
                    </Link>
                  ))}
                </div>
              )}

              <div className="dh-article-author-row">
                {post.authorAvatar ? (
                  <img
                    src={post.authorAvatar}
                    alt={post.author}
                    width={44}
                    height={44}
                    className="w-11 h-11 rounded-full object-cover border border-[var(--border-subtle)] shrink-0"
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className="w-11 h-11 rounded-full bg-[var(--brand-teal)]/15 text-[var(--brand-teal)] border border-[var(--brand-teal)]/25 inline-flex items-center justify-center font-heading font-semibold text-sm shrink-0"
                  >
                    {authorInitials}
                  </span>
                )}
                <div>
                  <p className="text-sm font-semibold text-[var(--text-heading)] leading-tight">
                    {post.author}
                  </p>
                  {post.authorRole && (
                    <p className="text-xs text-[var(--text-muted)] mt-1 leading-tight">
                      {post.authorRole}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </article>

      {/* ── Scoped Proposal CTA Card (max 1200px) ── */}
      <section className="dh-article-cta-wrap">
        <div className="dh-article-container">
          <div className="dh-article-cta">
            <div className="dh-article-cta__copy">
              <h2 className="dh-article-cta__title">{t('blog_cta_heading')}</h2>
              <p className="dh-article-cta__sub">{t('blog_cta_sub')}</p>
            </div>
            <LavaButton to="/contact" label={t('blog_cta_btn')} />
          </div>
        </div>
      </section>

      {/* ── More Articles (max 1200px) ── */}
      {moreArticles.length > 0 && (
        <section className="dh-article-more-section">
          <div className="dh-article-container">
            <h2 className="dh-article-more__title">{t('blog_more_articles')}</h2>
            <div
              className={`dh-article-more-grid ${
                moreArticles.length === 1 ? 'dh-article-more-grid--single' : ''
              }`}
            >
              {moreArticles.map((item, idx) => (
                <BlogCard key={item.slug} post={item} index={idx} variant="small" />
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
