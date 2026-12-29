import type { SiteBlogPost, SiteContent, SiteTeamMember, User } from '../types';
import { formatImageUrl } from './imageUrlHelper';

export interface ResolvedBlogPost {
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  category: string;
  readTime: string;
  date: string;
  publishedIso: string;
  author: string;
  authorAvatar: string;
  authorRole?: string;
  image: string;
  hasCoverImage: boolean;
  tags: string[];
  isFromCms: boolean;
}

export interface StaticBlogFallback {
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  readTime: string;
  date: string;
  author: string;
  image: string;
  authorRole?: string;
  tags?: string[];
  content?: string;
}

export function hasSavedBlogPosts(siteContent?: Partial<SiteContent> | null): boolean {
  return Array.isArray(siteContent?.blogPosts);
}

function formatPublishedDate(rawDate?: string): string {
  if (!rawDate) return 'August 2026';
  const parsed = Date.parse(rawDate);
  if (!Number.isFinite(parsed)) return rawDate;
  return new Date(parsed).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

export function resolveBlogAuthorRole(
  authorName?: string | null,
  teamMembers?: readonly SiteTeamMember[],
  users?: readonly User[]
): string | undefined {
  const clean = (authorName || '').trim().toLowerCase();
  if (!clean) return undefined;

  const teamMatch = (teamMembers || []).find(
    (m) => (m?.name || '').trim().toLowerCase() === clean && Boolean(m?.role?.trim())
  );
  if (teamMatch?.role?.trim()) {
    return teamMatch.role.trim();
  }

  const userMatch = (users || []).find(
    (u) => (u?.name || '').trim().toLowerCase() === clean && Boolean(u?.title?.trim())
  );
  if (userMatch?.title?.trim()) {
    return userMatch.title.trim();
  }

  return undefined;
}

function normalizeCmsBlogPost(
  bp: SiteBlogPost,
  teamMembers?: readonly SiteTeamMember[],
  users?: readonly User[]
): ResolvedBlogPost {
  const author = (bp.author || '').trim() || 'DigiHust';
  const rawImage = (bp.imageUrl || '').trim();
  return {
    slug: bp.slug,
    title: bp.title,
    excerpt: bp.excerpt || '',
    content: bp.content || '',
    category: bp.category || 'General',
    readTime: bp.readTime || '5 min read',
    date: formatPublishedDate(bp.publishedAt),
    publishedIso: bp.publishedAt || '2026-08-24',
    author,
    authorAvatar: (bp.authorAvatar || '').trim(),
    authorRole: resolveBlogAuthorRole(author, teamMembers, users),
    image: rawImage ? formatImageUrl(rawImage, bp.category) : '',
    hasCoverImage: Boolean(rawImage),
    tags: Array.isArray(bp.tags) ? bp.tags : [],
    isFromCms: true,
  };
}

function normalizeStaticFallback(fallback: StaticBlogFallback): ResolvedBlogPost {
  const rawImage = (fallback.image || '').trim();
  return {
    slug: fallback.slug,
    title: fallback.title,
    excerpt: fallback.excerpt,
    content: fallback.content || '',
    category: fallback.category,
    readTime: fallback.readTime,
    date: fallback.date,
    publishedIso: '2026-08-24',
    author: fallback.author,
    authorAvatar: '',
    authorRole: fallback.authorRole,
    image: rawImage,
    hasCoverImage: Boolean(rawImage),
    tags: fallback.tags || [],
    isFromCms: false,
  };
}

/**
 * Single source of truth for public blog posts.
 * - Whenever `siteContent.blogPosts` is an array (even `[]`), uses ONLY saved CMS posts
 *   filtered by `isPublished !== false`.
 * - Falls back to built-in defaults only when `siteContent.blogPosts` has never been saved.
 */
export function getPublishedBlogPosts(
  siteContent: Partial<SiteContent> | null | undefined,
  fallbackPosts: readonly StaticBlogFallback[],
  users?: readonly User[]
): ResolvedBlogPost[] {
  if (hasSavedBlogPosts(siteContent)) {
    return (siteContent?.blogPosts || [])
      .filter((bp) => bp && bp.isPublished !== false)
      .map((bp) => normalizeCmsBlogPost(bp, siteContent?.teamMembers, users));
  }
  return fallbackPosts.map(normalizeStaticFallback);
}

/**
 * Resolves a single /blog/:slug article from the exact same source of truth.
 * Deleted or unpublished CMS posts return null so the caller renders NotFoundPage.
 */
export function findBlogPostBySlug(
  siteContent: Partial<SiteContent> | null | undefined,
  slug: string | undefined,
  fallbackPosts: readonly StaticBlogFallback[],
  users?: readonly User[]
): ResolvedBlogPost | null {
  if (!slug) return null;
  const posts = getPublishedBlogPosts(siteContent, fallbackPosts, users);
  return posts.find((p) => p.slug === slug) || null;
}
