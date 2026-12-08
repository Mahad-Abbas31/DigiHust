/**
 * Returns the URL only if it parses as an absolute http: or https: URL.
 * Anything else (javascript:, data:, relative paths, garbage) returns null,
 * so callers can render plain text instead of a link.
 */
export function safeUrl(value: string | null | undefined): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? trimmed : null;
  } catch {
    return null;
  }
}
