const PLACEHOLDER_AVATAR_RE =
  /ui-avatars\.com|dicebear\.com|robohash\.org|via\.placeholder\.com|default-avatar|placeholder|initials/i;

export type TeamCategory = 'Development' | 'Creative' | 'AI & Data' | 'Marketing' | 'Cybersecurity';

export const TEAM_CATEGORY_I18N_KEY: Record<TeamCategory, string> = {
  Development: 'team_cat_development',
  Creative: 'team_cat_creative',
  'AI & Data': 'team_cat_ai_data',
  Marketing: 'team_cat_marketing',
  Cybersecurity: 'team_cat_cybersecurity',
};

/**
 * Shared member category classifier matching TeamSection's precedence:
 * Creative, AI & Data, Marketing, Cybersecurity, otherwise Development.
 */
export function getTeamMemberCategory(groupId?: string | null, title?: string | null): TeamCategory {
  const g = typeof groupId === 'string' ? groupId : '';
  const t = typeof title === 'string' ? title.toLowerCase() : '';

  if (
    g === 'creative' ||
    t.includes('design') ||
    t.includes('brand') ||
    t.includes('video') ||
    t.includes('graphic') ||
    t.includes('editor') ||
    t.includes('creative')
  ) {
    return 'Creative';
  }
  if (
    g === 'data' ||
    t.includes('ai') ||
    t.includes('data') ||
    t.includes('intelligence') ||
    t.includes('analyst') ||
    t.includes('machine learning')
  ) {
    return 'AI & Data';
  }
  if (
    g === 'growth' ||
    t.includes('market') ||
    t.includes('lead generator') ||
    t.includes('growth') ||
    t.includes('sales')
  ) {
    return 'Marketing';
  }
  if (t.includes('security') || t.includes('pen test')) {
    return 'Cybersecurity';
  }
  return 'Development';
}

/**
 * Returns true when avatar_url points to a real custom photo rather than a
 * blank value or a generated placeholder / initials avatar URL.
 */
export function isRealAvatar(avatarUrl: unknown): avatarUrl is string {
  if (typeof avatarUrl !== 'string') return false;
  const trimmed = avatarUrl.trim();
  if (!trimmed) return false;
  if (!/^(https?:\/\/|\/)/i.test(trimmed)) return false;
  return !PLACEHOLDER_AVATAR_RE.test(trimmed);
}

export function extractFirstName(fullName: unknown): string {
  const first = String(fullName || '').trim().split(/\s+/)[0];
  return first || 'Expert';
}
