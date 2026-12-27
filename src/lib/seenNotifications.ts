import type { Assignment, Lead } from '../types';
import { getUserAssignments } from './assignmentFilters';

export const SEEN_NOTIFICATIONS_EVENT = 'dh-seen-notifications-updated';

const memorySeenByKey = new Map<string, Set<string>>();

export function getSeenAssignmentsStorageKey(userId: string): string {
  return `dh_seen_assignments_v1_${userId}`;
}

export function getSeenInquiriesStorageKey(userId: string): string {
  return `dh_seen_inquiries_v1_${userId}`;
}

function readStoredSeenIds(storageKey: string): string[] | null {
  if (!storageKey) return [];
  if (memorySeenByKey.has(storageKey)) {
    return Array.from(memorySeenByKey.get(storageKey) || []);
  }
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(storageKey);
      if (raw === null) return null;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const clean = parsed.filter((id): id is string => typeof id === 'string' && id.length > 0);
        memorySeenByKey.set(storageKey, new Set(clean));
        return clean;
      }
      return [];
    }
  } catch {
    // Ignore storage errors (private mode / blocked storage)
  }
  return null;
}

function writeStoredSeenIds(storageKey: string, ids: ReadonlySet<string>): void {
  const arr = Array.from(ids);
  memorySeenByKey.set(storageKey, new Set(arr));
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(storageKey, JSON.stringify(arr));
    }
  } catch {
    // Fall back to in-memory map when localStorage is unavailable
  }
  try {
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new CustomEvent(SEEN_NOTIFICATIONS_EVENT, { detail: { storageKey } }));
    }
  } catch {
    // Ignore non-DOM test environments
  }
}

/**
 * Returns IDs from `currentIds` not yet seen in `storageKey`.
 * First run: if `storageKey` does not exist yet and `seedIfMissing` is true,
 * seeds it with all `currentIds` and returns `[]` so existing items do not flood the bell.
 */
export function getUnseenIdsFromKey(
  storageKey: string,
  currentIds: readonly string[],
  options?: { seedIfMissing?: boolean }
): string[] {
  if (!storageKey) return [];
  const stored = readStoredSeenIds(storageKey);
  if (stored === null) {
    if (options?.seedIfMissing !== false) {
      writeStoredSeenIds(storageKey, new Set(currentIds.filter(Boolean)));
    }
    return [];
  }
  const seenSet = new Set(stored);
  return currentIds.filter((id) => Boolean(id) && !seenSet.has(id));
}

export function markIdsSeenInKey(storageKey: string, ids: readonly string[]): void {
  if (!storageKey || !Array.isArray(ids) || ids.length === 0) return;
  const existing = readStoredSeenIds(storageKey);
  const next = new Set<string>(existing || []);
  let changed = existing === null;
  for (const id of ids) {
    if (typeof id === 'string' && id && !next.has(id)) {
      next.add(id);
      changed = true;
    }
  }
  if (changed) {
    writeStoredSeenIds(storageKey, next);
  }
}

function sortByNewestCreatedAt<T extends { createdAt?: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    const msA = Date.parse(a.createdAt || '');
    const msB = Date.parse(b.createdAt || '');
    return (Number.isFinite(msB) ? msB : 0) - (Number.isFinite(msA) ? msA : 0);
  });
}

export function getUnseenAssignedAssignments(
  userId: string,
  assignments: readonly Assignment[] | null | undefined,
  options?: { seedIfMissing?: boolean }
): Assignment[] {
  if (!userId || !Array.isArray(assignments)) return [];
  const mine = getUserAssignments(userId, assignments);
  const unseenSet = new Set(
    getUnseenIdsFromKey(
      getSeenAssignmentsStorageKey(userId),
      mine.map((a) => a.id),
      options
    )
  );
  return sortByNewestCreatedAt(mine.filter((a) => unseenSet.has(a.id)));
}

export function markAssignmentsSeen(userId: string, assignmentIds: readonly string[]): void {
  if (!userId) return;
  markIdsSeenInKey(getSeenAssignmentsStorageKey(userId), assignmentIds);
}

export function isNewInquiryLead(lead: Pick<Lead, 'status'> | null | undefined): boolean {
  if (!lead) return false;
  const status = String(lead.status || '');
  return status === 'new_lead' || status === 'new' || status === 'lead';
}

export function getUnseenNewInquiries(
  userId: string,
  leads: readonly Lead[] | null | undefined,
  options?: { seedIfMissing?: boolean }
): Lead[] {
  if (!userId || !Array.isArray(leads)) return [];
  const freshLeads = leads.filter(isNewInquiryLead);
  const unseenSet = new Set(
    getUnseenIdsFromKey(
      getSeenInquiriesStorageKey(userId),
      freshLeads.map((l) => l.id),
      options
    )
  );
  return sortByNewestCreatedAt(freshLeads.filter((l) => unseenSet.has(l.id)));
}

export function markInquiriesSeen(userId: string, leadIds: readonly string[]): void {
  if (!userId) return;
  markIdsSeenInKey(getSeenInquiriesStorageKey(userId), leadIds);
}

export function subscribeSeenNotifications(listener: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handleCustom = () => listener();
  const handleStorage = () => listener();
  window.addEventListener(SEEN_NOTIFICATIONS_EVENT, handleCustom);
  window.addEventListener('storage', handleStorage);
  return () => {
    window.removeEventListener(SEEN_NOTIFICATIONS_EVENT, handleCustom);
    window.removeEventListener('storage', handleStorage);
  };
}
