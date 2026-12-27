import React from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, Clock } from 'lucide-react';
import { SEOHead } from '../seo/SEOHead';
import { BLOG_POSTS } from './Blog';
import { BlogCard } from './BlogCard';
import { useApp } from '../../context/AppContext';
import { formatImageUrl, handleImageError } from '../../lib/imageUrlHelper';
import { RichTextBody } from '../../lib/richTextRenderer';

function getInitials(name: string): string {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'DH';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const BlogPost: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { siteContent } = useApp();

  const dynamicPost = (siteContent?.blogPosts || []).find((p) => p.slug === slug);
  const staticPost = BLOG_POSTS.find((p) => p.slug === slug);

  const post = dynamicPost
    ? {
        slug: dynamicPost.slug,
        title: dynamicPost.title,
        excerpt: dynamicPost.excerpt,
        content: dynamicPost.content,
        category: dynamicPost.category,
        readTime: dynamicPost.readTime,
        date: dynamicPost.publishedAt
          ? new Date(dynamicPost.publishedAt).toLocaleDateString('en-US', {
              month: 'long',
              day: 'numeric',
              year: 'numeric',
            })
          : 'August 2026',
        publishedIso: dynamicPost.publishedAt || '2026-08-24',
        author: dynamicPost.author || 'DigiHust',
        authorAvatar: dynamicPost.authorAvatar || '',
        authorRole: 'Domain Specialist & Lead',
        image: formatImageUrl(dynamicPost.imageUrl, dynamicPost.category),
        tags: dynamicPost.tags || ['Engineering', 'Digital Strategy', 'DigiHust'],
      }
    : staticPost
    ? {
        ...staticPost,
        publishedIso: '2026-08-24',
        authorAvatar: '',
        authorRole: 'Managing Lead & Architect',
        tags: ['Web Engineering', 'SEO', 'AI Crawlers', 'Next.js', 'Vite'],
        content: '',
      }
    : {
        slug: 'post-not-found',
        title: 'Architecting Modern Web Apps for AI Search Engines & LLM Crawlers',
        excerpt: 'Why traditional client-side SPAs fail against non-JS AI search engines (GPTBot, ClaudeBot, Perplexity), and how static pre-rendering bridges the semantic discovery gap.',
        content: '',
        category: 'Engineering',
        readTime: '6 min read',
        date: 'August 24, 2026',
        publishedIso: '2026-08-24',
        author: 'Haris Asad',
        authorAvatar: '',
        authorRole: 'Managing Lead & Architect',
        image: 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&w=1200&q=80',
        tags: ['Web Engineering', 'SEO', 'AI Crawlers', 'Next.js', 'Vite'],
      };

  const allPosts = React.useMemo(() => {
    const dynamic = (siteContent?.blogPosts || []).map((bp) => ({
      slug: bp.slug,
      title: bp.title,
      category: bp.category,
      author: bp.author,
      image: formatImageUrl(bp.imageUrl, bp.category),
    }));
    return dynamic.length > 0 ? dynamic : BLOG_POSTS;
  }, [siteContent?.blogPosts]);

  const moreArticles = React.useMemo(() => {
    const others = allPosts.filter((p) => p.slug !== post.slug);
    const sameCategory = others.filter((p) => p.category === post.category);
    const rest = others.filter((p) => p.category !== post.category);
    return [...sameCategory, ...rest].slice(0, 3);
  }, [allPosts, post.slug, post.category]);

  const canonical =
    typeof window !== 'undefined'
      ? `${window.location.origin}/blog/${post.slug}`
      : `https://digihust.vercel.app/blog/${post.slug}`;

  const articleSchema = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: post.title,
    description: post.excerpt,
    image: post.image,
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
        ogImage={post.image || undefined}
        schema={articleSchema}
      />

      {/* ── Article Hero ── */}
      <header className="bg-[var(--bg-page)] pt-14 sm:pt-20 pb-8 px-6 lg:px-8">
        <div className="max-w-3xl mx-auto">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mb-6 text-sm">
            <Link
              to="/blog"
              className="inline-flex items-center gap-1.5 font-medium text-[var(--text-muted)] hover:text-[var(--text-heading)] transition-colors"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Back to Insights</span>
            </Link>

            {post.category && (
              <>
                <span className="text-[var(--border-subtle)]" aria-hidden="true">·</span>
                <Link
                  to={`/blog?category=${encodeURIComponent(post.category)}`}
                  className="font-semibold text-[var(--brand-teal)] hover:underline"
                >
                  {post.category}
                </Link>
              </>
            )}
          </div>

          <h1
            className="font-display font-bold text-[clamp(1.875rem,3.6vw,3rem)] leading-[1.12] tracking-[-0.025em] text-[var(--text-heading)] mb-7"
            style={{ textWrap: 'balance' }}
          >
            {post.title}
          </h1>

          {/* Meta Row */}
          <div className="flex flex-wrap items-center justify-between gap-4 pt-5 border-t border-[var(--border-subtle)]">
            <div className="flex items-center gap-3">
              {post.authorAvatar ? (
                <img
                  src={post.authorAvatar}
                  alt={post.author}
                  width={40}
                  height={40}
                  className="w-10 h-10 rounded-full object-cover border border-[var(--border-subtle)] shrink-0"
                />
              ) : (
                <span
                  aria-hidden="true"
                  className="w-10 h-10 rounded-full bg-[var(--brand-teal)]/15 text-[var(--brand-teal)] border border-[var(--brand-teal)]/25 inline-flex items-center justify-center font-display font-bold text-xs shrink-0"
                >
                  {authorInitials}
                </span>
              )}
              <div>
                <p className="text-sm font-semibold text-[var(--text-heading)] leading-tight">
                  {post.author}
                </p>
                {post.authorRole && (
                  <p className="text-xs text-[var(--text-muted)] mt-0.5 leading-tight">
                    {post.authorRole}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 text-xs sm:text-sm text-[var(--text-muted)]">
              <span>{post.date}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{post.readTime}</span>
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* ── Wide Rounded Cover Image ── */}
      <div className="px-6 lg:px-8 pb-8 sm:pb-12">
        <div className="max-w-4xl mx-auto">
          <div className="aspect-video rounded-[24px] overflow-hidden border border-[var(--border-subtle)] bg-[var(--bg-subtle)] shadow-sm">
            <img
              src={formatImageUrl(post.image, post.category)}
              alt={post.title}
              width={1200}
              height={675}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={(e) => handleImageError(e, undefined, post.category)}
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </div>

      {/* ── Reading Column (~720px) ── */}
      <article className="px-6 lg:px-8 pb-16 sm:pb-20">
        <div className="max-w-[720px] mx-auto space-y-8">
          {post.excerpt && (
            <p className="text-lg sm:text-xl font-medium text-[var(--text-heading)] leading-relaxed border-l-[3px] border-[var(--brand-teal)] pl-5 py-1">
              {post.excerpt}
            </p>
          )}

          {post.content ? (
            <RichTextBody text={post.content} />
          ) : (
            <div className="space-y-6 text-[18px] leading-[1.75]">
              <h2 className="font-display font-bold text-2xl sm:text-[1.75rem] leading-snug text-[var(--text-heading)] pt-4">
                1. The Evolution of Search &amp; AI Bot Crawlers
              </h2>
              <p>
                Search engines are undergoing their largest shift in two decades. Traditional search engine indexers like Googlebot are increasingly supplemented by automated LLM retrieval spiders (such as OpenAI&apos;s GPTBot, Anthropic&apos;s ClaudeBot, and PerplexityBot).
              </p>
              <p>
                Unlike classical desktop browsers, many AI scrapers fetch raw responses without executing client-side JavaScript. This means standard single-page applications (SPAs) serving bare root nodes are invisible to semantic AI citations unless pre-rendered at build time.
              </p>

              <h2 className="font-display font-bold text-2xl sm:text-[1.75rem] leading-snug text-[var(--text-heading)] pt-4">
                2. Key Architectural Takeaways for Teams
              </h2>
              <ul className="space-y-3 pt-1">
                {[
                  'Pre-render all public marketing, case study, and documentation routes into valid static HTML at build time.',
                  'Provide an explicit /llms.txt file declaring corporate capabilities, squad structures, and indexable endpoints.',
                  'Embed structured Schema.org JSON-LD (ProfessionalService, FAQPage, Article) for maximum search engine precision.',
                  'Maintain strict Web Content Accessibility Guidelines (WCAG) to ensure both humans and AI parsers navigate with zero ambiguity.',
                ].map((point) => (
                  <li key={point} className="flex items-start gap-3">
                    <CheckCircle2 className="w-5 h-5 text-[var(--brand-teal)] shrink-0 mt-1" aria-hidden="true" />
                    <span className="text-[var(--text-heading)]">{point}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Quiet Tags */}
          {post.tags && post.tags.length > 0 && (
            <div className="pt-8 border-t border-[var(--border-subtle)] flex flex-wrap items-center gap-x-5 gap-y-2">
              {post.tags.map((tag) => (
                <Link
                  key={tag}
                  to={`/blog${post.category ? `?category=${encodeURIComponent(post.category)}` : ''}`}
                  className="text-sm text-[var(--text-muted)] hover:text-[var(--text-heading)] transition-colors"
                >
                  #{tag}
                </Link>
              ))}
            </div>
          )}
        </div>
      </article>

      {/* ── Scoped Proposal CTA Card ── */}
      <section className="px-6 lg:px-8 pb-16 sm:pb-20">
        <div className="max-w-4xl mx-auto rounded-[24px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-8 sm:p-12 text-center shadow-sm">
          <h2
            className="font-display font-bold text-2xl sm:text-3xl text-[var(--text-heading)] mb-3"
            style={{ textWrap: 'balance' }}
          >
            Want Custom Engineering for Your Business?
          </h2>
          <p className="text-base text-[var(--text-muted)] mb-8 max-w-lg mx-auto leading-relaxed">
            Our specialized squads build bespoke web architectures, AI automations, and growth systems.
          </p>
          <Link
            to="/contact"
            className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-[var(--brand-teal)] hover:bg-[var(--brand-teal-hover)] text-white font-semibold text-sm sm:text-base transition-colors"
          >
            <span>Get a Scoped Proposal</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>
      </section>

      {/* ── More Articles ── */}
      {moreArticles.length > 0 && (
        <section className="px-6 lg:px-8 pb-20">
          <div className="max-w-7xl mx-auto border-t border-[var(--border-subtle)] pt-14">
            <h2 className="font-display font-bold text-2xl sm:text-3xl text-[var(--text-heading)] mb-8">
              More articles
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 items-stretch">
              {moreArticles.map((item, idx) => (
                <BlogCard key={item.slug} post={item} index={idx} />
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
