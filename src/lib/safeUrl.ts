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

/**
 * Normalizes a credential file/link URL for safe download:
 * - Only allows http: or https: URLs (rejects javascript:, data:, invalid strings)
 * - Converts Google Drive /file/d/<id>/... share links to direct download links
 */
export function getCertificateDownloadUrl(value: string | null | undefined): string | null {
  const valid = safeUrl(value);
  if (!valid) return null;
  try {
    const parsed = new URL(valid);
    const host = parsed.hostname.toLowerCase();
    if (host === 'drive.google.com' || host === 'docs.google.com') {
      const match = /\/file\/d\/([^/]+)/.exec(parsed.pathname);
      if (match && match[1]) {
        return `https://drive.google.com/uc?export=download&id=${encodeURIComponent(match[1])}`;
      }
      if (parsed.pathname === '/open' || parsed.pathname === '/uc') {
        const idParam = parsed.searchParams.get('id');
        if (idParam && idParam.trim()) {
          return `https://drive.google.com/uc?export=download&id=${encodeURIComponent(idParam.trim())}`;
        }
      }
    }
    return valid;
  } catch {
    return null;
  }
}
