import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import { SEOHead } from '../seo/SEOHead';
import { useApp } from '../../context/AppContext';
import { useLanguage } from '../../context/LanguageContext';
import { getPublishedBlogPosts, hasSavedBlogPosts } from '../../lib/blogContent';
import { formatImageUrl, getFallbackImage } from '../../lib/imageUrlHelper';
import { SegmentedPillFilter } from '../ui/SegmentedPillFilter';
import { BlogCard } from './BlogCard';
import '../common/SectionHeading.css';
import './Blog.css';

export interface BlogPostItem {
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  readTime: string;
  date: string;
  author: string;
  image: string;
}

export const BLOG_POSTS: BlogPostItem[] = [
  {
    slug: 'how-to-architect-nextjs-for-ai-crawlers',
    title: 'Architecting Modern Web Apps for AI Search Engines & LLM Crawlers',
    excerpt: 'Why traditional client-side SPAs fail against non-JS AI search engines (GPTBot, ClaudeBot, Perplexity), and how static pre-rendering bridges the semantic discovery gap.',
    category: 'Engineering',
    readTime: '6 min read',
    date: 'August 24, 2026',
    author: 'Haris Asad',
    image: 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&w=800&q=80',
  },
  {
    slug: 'demystifying-ai-automations-n8n-vs-custom-python',
    title: 'Automating Business Workflows: n8n vs. Custom Python LLM Microservices',
    excerpt: 'A pragmatic framework for deciding when to use visual workflow tools versus specialized Python function-calling pipelines for enterprise operations.',
    category: 'AI & Automations',
    readTime: '8 min read',
    date: 'August 18, 2026',
    author: 'AI Engineering Lead',
    image: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=800&q=80',
  },
  {
    slug: 'owasp-top-10-web-security-checklist-for-startups',
    title: 'The Essential OWASP Web Application Security & Hardening Checklist',
    excerpt: 'Protecting your digital infrastructure against injection, broken access controls, and data exposure before production deployment.',
    category: 'Cybersecurity',
    readTime: '7 min read',
    date: 'August 10, 2026',
    author: 'Cybersecurity Lead',
    image: 'https://images.unsplash.com/photo-1563986768609-322da13575f3?auto=format&fit=crop&w=800&q=80',
  },
];

export const formatAuthor = (rawAuthor?: string): string => {
  if (!rawAuthor || rawAuthor.trim() === '') return 'DigiHust Editorial';
  const trimmed = rawAuthor.trim();
  const lower = trimmed.toLowerCase();
  if (
    lower.includes('lead') ||
    lower.includes('specialist') ||
    lower.includes('architect') ||
    lower.includes('engineer') ||
    lower.includes('director') ||
    lower.includes('editorial')
  ) {
    return 'DigiHust Editorial';
  }
  return `by ${trimmed}`;
};

const UPCOMING_TOPICS = [
  'Autonomous LLM Agent RAG Systems',
  'Micro-Frontend State Hydration',
  'Zero-Trust Cloud IAM Policies',
  'High-Conversion Design Token Systems',
  'PostgreSQL Spatial Indexing at Scale',
] as const;

function useBlogCardReveal(ref: React.RefObject<HTMLElement | null>): boolean {
  const [prefersReduced, setPrefersReduced] = useState<boolean>(
    () =>
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
  const [revealed, setRevealed] = useState<boolean>(
    () =>
      typeof window === 'undefined' ||
      typeof IntersectionObserver === 'undefined' ||
      prefersReduced
  );

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReduced(mq.matches);
    const onChange = (event: MediaQueryListEvent) => setPrefersReduced(event.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (prefersReduced || revealed) {
      setRevealed(true);
      return;
    }
    const node = ref.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setRevealed(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry && entry.isIntersecting) {
          setRevealed(true);
          observer.disconnect();
        }
      },
      { threshold: 0.15 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [ref, prefersReduced, revealed]);

  return prefersReduced || revealed;
}

export const Blog: React.FC = () => {
  const { siteContent, cmsReady, users } = useApp();
  const { t } = useLanguage();
  const shouldReduceMotion = useReducedMotion();
  const [searchParams, setSearchParams] = useSearchParams();
  const [featuredImgFailed, setFeaturedImgFailed] = useState(false);
  const [featuredFallbackUsed, setFeaturedFallbackUsed] = useState(false);
  const comingSoonRef = useRef<HTMLDivElement>(null);
  const comingSoonVisible = useBlogCardReveal(comingSoonRef);

  const hasSavedPosts = hasSavedBlogPosts(siteContent);
  const allPosts = useMemo(
    () => getPublishedBlogPosts(siteContent, BLOG_POSTS, users),
    [siteContent, users]
  );

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(allPosts.map((p) => p.category).filter(Boolean)))],
    [allPosts]
  );

  const filterOptions = useMemo(
    () => categories.map((cat) => ({ value: cat, label: cat })),
    [categories]
  );

  const rawCategoryParam = searchParams.get('category');
  const activeCategory =
    rawCategoryParam && categories.includes(rawCategoryParam) ? rawCategoryParam : 'All';

  const handleSelectCategory = (nextCat: string) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (nextCat === 'All') next.delete('category');
        else next.set('category', nextCat);
        return next;
      },
      { replace: true }
    );
  };

  const filteredPosts =
    activeCategory === 'All'
      ? allPosts
      : allPosts.filter((p) => p.category === activeCategory);

  const showFeatured = activeCategory === 'All' && filteredPosts.length > 0;
  const featuredPost = showFeatured ? filteredPosts[0] : null;
  const gridPosts = showFeatured ? filteredPosts.slice(1) : filteredPosts;

  useEffect(() => {
    setFeaturedImgFailed(false);
    setFeaturedFallbackUsed(false);
  }, [featuredPost?.slug, featuredPost?.image]);

  return (
    <div className="dh-blog-page pt-16 overflow-x-clip min-h-screen bg-[var(--bg-page)] text-[var(--text-body)]">
      <SEOHead
        title="Knowledge Hub & Technical Insights | DigiHust"
        description="Explore technical architecture guides, AI automation workflows, and cybersecurity benchmarks written by DigiHust domain specialists."
      />

      {/* ── 1. HEADER BANNER (matches Work / redesigned pages) ── */}
      <section className="bg-[var(--bg-page)] pt-20 pb-0 px-6 lg:px-8">
        <div className="max-w-7xl mx-auto flex flex-col items-center text-center">
          <motion.div
            initial={{ opacity: 0, y: shouldReduceMotion ? 0 : 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="w-full flex justify-center"
          >
            <div className="dh-section-heading dh-section-heading--center">
              <h1 className="dh-section-heading__title">
                <span className="dh-section-heading__lead">Insights &amp;</span>{' '}
                <span className="dh-section-heading__accent">Knowledge Hub.</span>
              </h1>
              <p className="dh-section-heading__subtitle">
                Technical guides, architectural blueprints, and digital growth strategies authored directly by our domain leads.
              </p>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ── SEGMENTED PILL CATEGORY FILTER ── */}
      <section className="bg-[var(--bg-page)] py-9 px-6 lg:px-8 relative z-10">
        <div className="max-w-7xl mx-auto">
          <SegmentedPillFilter
            options={filterOptions}
            value={activeCategory}
            onChange={handleSelectCategory}
            ariaLabel="Filter articles by category"
          />
        </div>
      </section>

      {/* ── 2. FEATURED ARTICLE & BLOG CARDS GRID ── */}
      <section className="bg-[var(--bg-page)] pt-4 md:pt-7 pb-16 px-6 lg:px-8 relative z-20">
        <div className="max-w-7xl mx-auto">
          {!cmsReady && !hasSavedPosts ? (
            <div className="min-h-[320px]" aria-busy="true" />
          ) : filteredPosts.length === 0 ? (
            <div className="text-center py-20 text-[var(--text-muted)] text-base">
              {allPosts.length === 0 ? 'No articles published yet.' : 'No articles found in this category.'}
            </div>
          ) : (
            <>
              {featuredPost && (
                <Link to={`/blog/${featuredPost.slug}`} className="dh-blog-featured group">
                  <div className="dh-blog-featured__media">
                    {featuredPost.hasCoverImage !== false &&
                    featuredPost.image?.trim() &&
                    !featuredImgFailed ? (
                      <img
                        src={
                          featuredFallbackUsed
                            ? getFallbackImage(featuredPost.category)
                            : formatImageUrl(featuredPost.image, featuredPost.category)
                        }
                        alt={featuredPost.title}
                        width={1200}
                        height={750}
                        loading="eager"
                        fetchPriority="high"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        onError={() => {
                          if (!featuredFallbackUsed) {
                            setFeaturedFallbackUsed(true);
                          } else {
                            setFeaturedImgFailed(true);
                          }
                        }}
                        className="dh-blog-card__img"
                      />
                    ) : (
                      <div className="dh-blog-card__fallback" aria-hidden="true" />
                    )}
                  </div>

                  <div className="dh-blog-featured__body">
                    {featuredPost.category && (
                      <p className="dh-blog-card__category">{featuredPost.category}</p>
                    )}
                    <h2 className="dh-blog-featured__title">{featuredPost.title}</h2>
                    {featuredPost.excerpt && (
                      <p className="dh-blog-featured__excerpt">{featuredPost.excerpt}</p>
                    )}
                    <p className="dh-blog-card__meta">
                      {[featuredPost.author, featuredPost.readTime].filter(Boolean).join(' · ')}
                    </p>
                    <span className="dh-blog-featured__cta">
                      <span>{t('blog_read_article')}</span>
                      <ArrowRight
                        className="dh-blog-card__arrow w-4 h-4 shrink-0"
                        aria-hidden="true"
                      />
                    </span>
                  </div>
                </Link>
              )}

              {gridPosts.length > 0 && (
                <div className="dh-blog-grid">
                  {gridPosts.map((post, index) => (
                    <BlogCard key={post.slug} post={post} index={index} />
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </section>

      {/* ── MORE COMING SOON / EDITORIAL PIPELINE SECTION ── */}
      <section className="dh-pipeline-section" aria-labelledby="dh-blog-soon-heading">
        <div ref={comingSoonRef} className="dh-pipeline-container">
          <div
            className={`dh-pipeline-intro dh-blog-reveal ${
              comingSoonVisible ? 'dh-blog-reveal--visible' : 'dh-blog-reveal--hidden'
            }`}
          >
            <h2 id="dh-blog-soon-heading" className="dh-pipeline-title">
              More Insights &amp; Technical Teardowns Coming Soon
            </h2>

            <p className="dh-pipeline-desc">
              Our engineering squads and solutions architects are actively drafting new deep-dives on real-world system architecture, autonomous AI agents, and production benchmarks.
            </p>
          </div>

          <ol className="dh-pipeline-list" aria-label="Upcoming editorial topics">
            {UPCOMING_TOPICS.map((topic, index) => (
              <li
                key={topic}
                className={`dh-pipeline-row dh-blog-reveal ${
                  comingSoonVisible ? 'dh-blog-reveal--visible' : 'dh-blog-reveal--hidden'
                }`}
                style={{ transitionDelay: `${(index + 1) * 60}ms` }}
              >
                <span className="dh-pipeline-topic">{topic}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </div>
  );
};
