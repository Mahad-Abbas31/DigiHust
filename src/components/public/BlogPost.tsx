import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { SEOHead } from '../seo/SEOHead';
import { NotFoundPage } from '../utility/NotFoundPage';
import { BLOG_POSTS } from './Blog';
import { LavaProposalButton } from '../ui/LavaProposalButton';
import { useApp } from '../../context/AppContext';
import { useLanguage } from '../../context/LanguageContext';
import {
  findBlogPostBySlug,
  getPublishedBlogPosts,
  hasSavedBlogPosts,
} from '../../lib/blogContent';
import { formatImageUrl, getFallbackImage } from '../../lib/imageUrlHelper';
import { RichTextBody } from '../../lib/richTextRenderer';
import './BlogPost.css';

function getInitials(name: string): string {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'DH';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function getWriterDisplayName(rawAuthor?: string): string {
  return (rawAuthor || 'DigiHust').replace(/^by\s+/i, '').trim() || 'DigiHust';
}

interface ArticleThumbProps {
  image?: string;
  hasCoverImage?: boolean;
  category: string;
  title: string;
  width: number;
  height: number;
  imgClassName: string;
  fallbackClassName: string;
}

const ArticleThumb: React.FC<ArticleThumbProps> = ({
  image,
  hasCoverImage = true,
  category,
  title,
  width,
  height,
  imgClassName,
  fallbackClassName,
}) => {
  const [failed, setFailed] = useState(false);
  const [fallbackUsed, setFallbackUsed] = useState(false);

  useEffect(() => {
    setFailed(false);
    setFallbackUsed(false);
  }, [image]);

  const showImg = Boolean(hasCoverImage !== false && image?.trim() && !failed);
  if (!showImg) {
    return <div className={fallbackClassName} aria-hidden="true" />;
  }

  return (
    <img
      src={fallbackUsed ? getFallbackImage(category) : formatImageUrl(image || '', category)}
      alt={title}
      width={width}
      height={height}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => {
        if (!fallbackUsed) {
          setFallbackUsed(true);
        } else {
          setFailed(true);
        }
      }}
      className={imgClassName}
    />
  );
};

export const BlogPost: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { siteContent, cmsReady, users } = useApp();
  const { t } = useLanguage();

  const [coverFailed, setCoverFailed] = useState(false);
  const [coverFallbackUsed, setCoverFallbackUsed] = useState(false);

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
    setCoverFallbackUsed(false);
  }, [post?.slug, post?.image]);

  const recentSidebarPosts = useMemo(() => {
    if (!post) return [];
    return allPosts.filter((p) => p.slug !== post.slug).slice(0, 4);
  }, [allPosts, post]);

  const moreArticles = useMemo(() => {
    if (!post) return [];
    const sidebarSlugs = new Set(recentSidebarPosts.map((p) => p.slug));
    const remaining = allPosts.filter(
      (p) => p.slug !== post.slug && !sidebarSlugs.has(p.slug)
    );
    const sameCategory = remaining.filter((p) => p.category === post.category);
    const rest = remaining.filter((p) => p.category !== post.category);
    return [...sameCategory, ...rest].slice(0, 4);
  }, [allPosts, post, recentSidebarPosts]);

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

      <div className="dh-article-container">
        {/* ── 1. Clean Editorial Header ── */}
        <header className="dh-article-header">
          {post.category && (
            <Link
              to={`/blog?category=${encodeURIComponent(post.category)}`}
              className="dh-article-header__category"
            >
              {post.category}
            </Link>
          )}

          <h1 className="dh-article-header__title">{post.title}</h1>

          <div className="dh-article-header__meta">
            <span className="dh-article-header__author">
              {post.authorAvatar ? (
                <img
                  src={post.authorAvatar}
                  alt={post.author}
                  width={32}
                  height={32}
                  className="dh-article-header__avatar"
                />
              ) : (
                <span aria-hidden="true" className="dh-article-header__initials">
                  {authorInitials}
                </span>
              )}
              <span className="dh-article-header__author-name">{post.author}</span>
            </span>

            {post.date && (
              <>
                <span aria-hidden="true" className="dh-article-header__sep">·</span>
                <span>{post.date}</span>
              </>
            )}

            {post.readTime && (
              <>
                <span aria-hidden="true" className="dh-article-header__sep">·</span>
                <span>{post.readTime}</span>
              </>
            )}
          </div>
        </header>

        {/* ── 2. Wide Cover Image ── */}
        {showCoverImage && (
          <div className="dh-article-cover-wrap">
            <img
              src={
                coverFallbackUsed
                  ? getFallbackImage(post.category)
                  : post.image
              }
              alt={post.title}
              width={1200}
              height={514}
              loading="eager"
              fetchPriority="high"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => {
                if (!coverFallbackUsed) {
                  setCoverFallbackUsed(true);
                } else {
                  setCoverFailed(true);
                }
              }}
              className="dh-article-cover__img"
            />
          </div>
        )}

        {/* ── 3 & 4. Two Columns: Article Body + Tags | Sticky Sidebar ── */}
        <div
          className={`dh-article-grid ${
            !showCoverImage ? 'dh-article-grid--no-cover' : ''
          }`}
        >
          <article className="dh-article-main">
            {post.content && <RichTextBody text={post.content} className="dh-article-prose" />}

            {post.tags && post.tags.length > 0 && (
              <div className="dh-article-tags">
                {post.tags.map((tag) => (
                  <Link
                    key={tag}
                    to={`/blog${
                      post.category ? `?category=${encodeURIComponent(post.category)}` : ''
                    }`}
                    className="dh-article-tag-link"
                  >
                    #{tag}
                  </Link>
                ))}
              </div>
            )}
          </article>

          <aside className="dh-article-sidebar" aria-label="Related content">
            {recentSidebarPosts.length > 0 && (
              <section className="dh-article-recent">
                <h2 className="dh-article-eyebrow">{t('blog_recent_articles')}</h2>
                <div className="dh-article-recent__list">
                  {recentSidebarPosts.map((item) => (
                    <Link
                      key={item.slug}
                      to={`/blog/${item.slug}`}
                      className="dh-sidebar-post"
                    >
                      <div className="dh-sidebar-post__media">
                        <ArticleThumb
                          image={item.image}
                          hasCoverImage={item.hasCoverImage}
                          category={item.category}
                          title={item.title}
                          width={64}
                          height={64}
                          imgClassName="dh-sidebar-post__img"
                          fallbackClassName="dh-sidebar-post__fallback"
                        />
                      </div>
                      <div className="dh-sidebar-post__body">
                        {item.category && (
                          <span className="dh-sidebar-post__cat">{item.category}</span>
                        )}
                        <h3 className="dh-sidebar-post__title">{item.title}</h3>
                      </div>
                    </Link>
                  ))}
                </div>
              </section>
            )}

            <section className="dh-article-cta-card">
              <h2 className="dh-article-cta-card__title">{t('blog_cta_heading')}</h2>
              <p className="dh-article-cta-card__sub">{t('blog_cta_sub')}</p>
              <div className="dh-article-cta-card__btn-wrap">
                <LavaProposalButton to="/contact" label={t('blog_cta_btn')} />
              </div>
            </section>
          </aside>
        </div>

        {/* ── 5. Bottom Vertical List: More articles you might enjoy ── */}
        {moreArticles.length > 0 && (
          <section className="dh-article-more-section">
            <h2 className="dh-article-eyebrow">{t('blog_more_articles')}</h2>
            <div className="dh-more-list">
              {moreArticles.map((item) => {
                const metaText = [getWriterDisplayName(item.author), item.readTime]
                  .filter(Boolean)
                  .join(' · ');

                return (
                  <Link
                    key={item.slug}
                    to={`/blog/${item.slug}`}
                    className="dh-more-row"
                  >
                    <div className="dh-more-row__media">
                      <ArticleThumb
                        image={item.image}
                        hasCoverImage={item.hasCoverImage}
                        category={item.category}
                        title={item.title}
                        width={160}
                        height={110}
                        imgClassName="dh-more-row__img"
                        fallbackClassName="dh-more-row__fallback"
                      />
                    </div>
                    <div className="dh-more-row__body">
                      {item.category && (
                        <span className="dh-more-row__cat">{item.category}</span>
                      )}
                      <h3 className="dh-more-row__title">{item.title}</h3>
                      {item.excerpt && (
                        <p className="dh-more-row__excerpt">{item.excerpt}</p>
                      )}
                      {metaText && <span className="dh-more-row__meta">{metaText}</span>}
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
