import type { Certificate } from '../types';

export const SEEN_CERTIFICATES_EVENT = 'dh-seen-certificates-updated';

const memorySeenByUser = new Map<string, Set<string>>();

export function getSeenCertificatesStorageKey(userId: string): string {
  return `dh_seen_certificates_v1_${userId}`;
}

export function getSeenCertificateIds(userId: string): string[] {
  if (!userId) return [];
  const merged = new Set<string>(memorySeenByUser.get(userId) || []);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(getSeenCertificatesStorageKey(userId));
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          for (const id of parsed) {
            if (typeof id === 'string' && id) merged.add(id);
          }
        }
      }
    }
  } catch {
    // Ignore storage errors (private mode / quota / blocked storage)
  }
  return Array.from(merged);
}

export function markCertificatesSeen(userId: string, certIds: readonly string[]): void {
  if (!userId || !Array.isArray(certIds) || certIds.length === 0) return;
  const current = new Set<string>(getSeenCertificateIds(userId));
  let changed = false;
  for (const id of certIds) {
    if (typeof id === 'string' && id && !current.has(id)) {
      current.add(id);
      changed = true;
    }
  }
  if (!changed) return;

  memorySeenByUser.set(userId, current);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(
        getSeenCertificatesStorageKey(userId),
        JSON.stringify(Array.from(current))
      );
    }
  } catch {
    // Fall back to in-memory set when localStorage is unavailable
  }

  try {
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new CustomEvent(SEEN_CERTIFICATES_EVENT, { detail: { userId } }));
    }
  } catch {
    // Ignore event dispatch errors in non-DOM test environments
  }
}

export function getUnseenReleasedCertificates(
  userId: string,
  certificates: readonly Certificate[] | null | undefined
): Certificate[] {
  if (!userId || !Array.isArray(certificates)) return [];
  const seenSet = new Set<string>(getSeenCertificateIds(userId));
  const unseen = certificates.filter(
    (c) => Boolean(c) && c.memberId === userId && !c.isLocked && !seenSet.has(c.id)
  );
  unseen.sort((a, b) => {
    const msA = Date.parse(a.releasedAt || a.issuedDate || '');
    const msB = Date.parse(b.releasedAt || b.issuedDate || '');
    return (Number.isFinite(msB) ? msB : 0) - (Number.isFinite(msA) ? msA : 0);
  });
  return unseen;
}

export function subscribeSeenCertificates(listener: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handleCustom = () => listener();
  const handleStorage = () => listener();
  window.addEventListener(SEEN_CERTIFICATES_EVENT, handleCustom);
  window.addEventListener('storage', handleStorage);
  return () => {
    window.removeEventListener(SEEN_CERTIFICATES_EVENT, handleCustom);
    window.removeEventListener('storage', handleStorage);
  };
}
