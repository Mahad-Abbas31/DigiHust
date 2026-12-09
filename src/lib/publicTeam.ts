const PLACEHOLDER_AVATAR_RE =
  /ui-avatars\.com|dicebear\.com|robohash\.org|via\.placeholder\.com|default-avatar|placeholder|initials/i;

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
