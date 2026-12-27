import type {
  Announcement,
  Assignment,
  Certificate,
  InternTask,
  Lead,
  User,
  UserNote,
  UserRoleTier,
} from '../types';
import { getUserAssignments } from './assignmentFilters';
import { getChecklistProgress } from './checklistProgress';
import { isTaskComplete } from './internTasks';
import { getSeenCertificateIds } from './seenCertificates';

export const SEEN_NOTIFICATIONS_EVENT = 'dh-seen-notifications-updated';

const memorySeenByKey = new Map<string, Set<string>>();
const memoryBellSeededUsers = new Set<string>();
const memoryInternBellSeededUsers = new Set<string>();
const memoryInternLinkBellSeededUsers = new Set<string>();

export function getSeenAssignmentsStorageKey(userId: string): string {
  return `dh_seen_assignments_v1_${userId}`;
}

export function getSeenInquiriesStorageKey(userId: string): string {
  return `dh_seen_inquiries_v1_${userId}`;
}

export function getSeenBellStorageKey(userId: string): string {
  return `dh_seen_bell_v1_${userId}`;
}

export function getSeenBellSeedStorageKey(userId: string): string {
  return `dh_seen_bell_seed_v1_${userId}`;
}

export function getSeenInternBellSeedStorageKey(userId: string): string {
  return `dh_seen_intern_tasks_seed_v1_${userId}`;
}

export function getSeenInternLinkBellSeedStorageKey(userId: string): string {
  return `dh_seen_intern_links_seed_v1_${userId}`;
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

function isBellSeeded(userId: string): boolean {
  if (!userId) return true;
  if (memoryBellSeededUsers.has(userId)) return true;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const val = window.localStorage.getItem(getSeenBellSeedStorageKey(userId));
      if (val === '1') {
        memoryBellSeededUsers.add(userId);
        return true;
      }
      return false;
    }
  } catch {
    return false;
  }
  return false;
}

function markBellSeeded(userId: string): void {
  if (!userId) return;
  memoryBellSeededUsers.add(userId);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(getSeenBellSeedStorageKey(userId), '1');
    }
  } catch {
    // Fall back to in-memory set
  }
}

function isInternBellSeeded(userId: string): boolean {
  if (!userId) return true;
  if (memoryInternBellSeededUsers.has(userId)) return true;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const val = window.localStorage.getItem(getSeenInternBellSeedStorageKey(userId));
      if (val === '1') {
        memoryInternBellSeededUsers.add(userId);
        return true;
      }
      return false;
    }
  } catch {
    return false;
  }
  return false;
}

function markInternBellSeeded(userId: string): void {
  if (!userId) return;
  memoryInternBellSeededUsers.add(userId);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(getSeenInternBellSeedStorageKey(userId), '1');
    }
  } catch {
    // Fall back to in-memory set
  }
}

function isInternLinkBellSeeded(userId: string): boolean {
  if (!userId) return true;
  if (memoryInternLinkBellSeededUsers.has(userId)) return true;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const val = window.localStorage.getItem(getSeenInternLinkBellSeedStorageKey(userId));
      if (val === '1') {
        memoryInternLinkBellSeededUsers.add(userId);
        return true;
      }
      return false;
    }
  } catch {
    return false;
  }
  return false;
}

function markInternLinkBellSeeded(userId: string): void {
  if (!userId) return;
  memoryInternLinkBellSeededUsers.add(userId);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(getSeenInternLinkBellSeedStorageKey(userId), '1');
    }
  } catch {
    // Fall back to in-memory set
  }
}

export function getReadBellKeys(userId: string): Set<string> {
  if (!userId) return new Set();
  return new Set(readStoredSeenIds(getSeenBellStorageKey(userId)) || []);
}

export function markBellKeysRead(userId: string, keys: readonly string[]): void {
  if (!userId || keys.length === 0) return;
  markIdsSeenInKey(getSeenBellStorageKey(userId), keys);
}

export function markAssignmentsSeen(userId: string, assignmentIds: readonly string[]): void {
  if (!userId) return;
  markIdsSeenInKey(getSeenAssignmentsStorageKey(userId), assignmentIds);
}

export function markInquiriesSeen(userId: string, leadIds: readonly string[]): void {
  if (!userId) return;
  markIdsSeenInKey(getSeenInquiriesStorageKey(userId), leadIds);
}

export function isNewInquiryLead(lead: Pick<Lead, 'status'> | null | undefined): boolean {
  if (!lead) return false;
  const status = String(lead.status || '');
  return status === 'new_lead' || status === 'new' || status === 'lead';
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

function sortByNewestCreatedAt<T extends { createdAt?: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    const msA = Date.parse(a.createdAt || '');
    const msB = Date.parse(b.createdAt || '');
    return (Number.isFinite(msB) ? msB : 0) - (Number.isFinite(msA) ? msA : 0);
  });
}

function parseDeadlineLocalDay(raw?: string | null): Date | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (isoMatch) {
    const y = Number(isoMatch[1]);
    const m = Number(isoMatch[2]) - 1;
    const d = Number(isoMatch[3]);
    const date = new Date(y, m, d);
    if (date.getFullYear() === y && date.getMonth() === m && date.getDate() === d) {
      return date;
    }
    return null;
  }
  const ms = Date.parse(trimmed);
  if (!Number.isFinite(ms)) return null;
  const parsed = new Date(ms);
  return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
}

/**
 * Returns local calendar day delta from today (0 = today, 1 = tomorrow, -1 = yesterday),
 * or null if completed/paid or deadline missing/invalid.
 */
export function getAssignmentDeadlineDiffDays(
  deadline?: string | null,
  status?: string | null,
  referenceNow: Date = new Date()
): number | null {
  const normalizedStatus = String(status || '').trim().toLowerCase();
  if (normalizedStatus === 'completed' || normalizedStatus === 'paid') {
    return null;
  }
  const dueDay = parseDeadlineLocalDay(deadline);
  if (!dueDay) return null;
  const todayLocal = new Date(
    referenceNow.getFullYear(),
    referenceNow.getMonth(),
    referenceNow.getDate()
  );
  return Math.round((dueDay.getTime() - todayLocal.getTime()) / 86_400_000);
}

export function formatRelativeNotificationTime(
  rawTimestamp?: string | null,
  now: Date = new Date()
): string {
  if (!rawTimestamp) return '';
  const trimmed = rawTimestamp.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const day = parseDeadlineLocalDay(trimmed);
    if (!day) return '';
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const diffDays = Math.round((day.getTime() - today.getTime()) / 86_400_000);
    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Tomorrow';
    if (diffDays > 1) return `In ${diffDays} days`;
    const ago = Math.abs(diffDays);
    return ago === 1 ? 'Yesterday' : `${ago} days ago`;
  }

  const ms = Date.parse(trimmed);
  if (!Number.isFinite(ms)) return '';
  const diffSec = Math.max(0, Math.floor((now.getTime() - ms) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} ${diffMin === 1 ? 'min' : 'mins'} ago`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours} ${diffHours === 1 ? 'hour' : 'hours'} ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 30) return `${diffDays} days ago`;
  return new Date(ms).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export type BellNotificationActionKind =
  | 'note'
  | 'certificate'
  | 'assignment'
  | 'inquiry'
  | 'bell_key';

export interface BellNotificationItem {
  key: string;
  targetId: string;
  actionKind: BellNotificationActionKind;
  text: string;
  timestamp: string;
  href: string;
  isUnread: boolean;
}

export interface BuildBellNotificationsInput {
  userId: string;
  tier: UserRoleTier;
  isIntern?: boolean;
  userGroupId?: string;
  assignments: readonly Assignment[];
  internTasks?: readonly InternTask[];
  announcements: readonly Announcement[];
  certificates: readonly Certificate[];
  leads: readonly Lead[];
  memberNotes: readonly UserNote[];
  managerNotes: readonly UserNote[];
  usersById: ReadonlyMap<string, Pick<User, 'id' | 'name'>>;
  seedIfMissing: boolean;
  now?: Date;
}

export interface BellNotificationsFeed {
  items: BellNotificationItem[];
  unreadItems: BellNotificationItem[];
  unreadCount: number;
}

export function buildBellNotifications(input: BuildBellNotificationsInput): BellNotificationsFeed {
  const {
    userId,
    tier,
    isIntern = false,
    userGroupId,
    assignments,
    internTasks = [],
    announcements,
    certificates,
    leads,
    memberNotes,
    managerNotes,
    usersById,
    seedIfMissing,
    now = new Date(),
  } = input;

  if (!userId) {
    return { items: [], unreadItems: [], unreadCount: 0 };
  }

  const isManagement = tier === 'ceo' || tier === 'manager';
  const isLeader = tier === 'group_leader';

  const inScopeAssignments = (assignments || []).filter((asgn) => {
    if (!asgn) return false;
    if (isManagement) return true;
    if (isLeader) {
      return asgn.assignedLeaderId === userId || (Boolean(userGroupId) && asgn.squad === userGroupId);
    }
    return false;
  });

  // Collect keys eligible for first-run seeding (done, warnread, comment, announcement)
  const seedableKeys: string[] = [];

  const deadlineCandidates: Array<{
    key: string;
    asgn: Assignment;
    text: string;
    timestamp: string;
  }> = [];

  const doneCandidates: Array<{ key: string; asgn: Assignment; text: string }> = [];
  const commentCandidates: Array<{
    key: string;
    asgn: Assignment;
    text: string;
    timestamp: string;
  }> = [];

  if (isManagement || isLeader) {
    for (const asgn of inScopeAssignments) {
      const title = asgn.sanitizedBrief?.title || 'Untitled sprint';
      const deadline = asgn.sanitizedBrief?.deadline || '';
      const diffDays = getAssignmentDeadlineDiffDays(deadline, asgn.status, now);

      if (diffDays !== null) {
        if (diffDays === 0) {
          deadlineCandidates.push({
            key: `deadline:${asgn.id}:${deadline}`,
            asgn,
            text: `Due today: ${title}`,
            timestamp: deadline,
          });
        } else if (diffDays === 1) {
          deadlineCandidates.push({
            key: `deadline:${asgn.id}:${deadline}`,
            asgn,
            text: `Due tomorrow: ${title}`,
            timestamp: deadline,
          });
        } else if (diffDays >= 2 && diffDays <= 3) {
          deadlineCandidates.push({
            key: `deadline:${asgn.id}:${deadline}`,
            asgn,
            text: `Due in ${diffDays} days: ${title}`,
            timestamp: deadline,
          });
        } else if (diffDays < 0) {
          const lateDays = Math.abs(diffDays);
          deadlineCandidates.push({
            key: `late:${asgn.id}:${deadline}`,
            asgn,
            text: `Late by ${lateDays} ${lateDays === 1 ? 'day' : 'days'}: ${title}`,
            timestamp: deadline,
          });
        }
      }

      const progress = getChecklistProgress(asgn);
      const isComplete =
        asgn.status === 'completed' ||
        asgn.status === 'paid' ||
        (progress.total >= 1 && progress.done === progress.total);
      if (isComplete) {
        const key = `done:${asgn.id}`;
        seedableKeys.push(key);
        doneCandidates.push({ key, asgn, text: `${title} is complete` });
      }

      const comments = Array.isArray(asgn.comments) ? asgn.comments : [];
      for (const comment of comments) {
        if (!comment || comment.userId === userId) continue;
        const key = `comment:${asgn.id}:${comment.id}`;
        seedableKeys.push(key);
        commentCandidates.push({
          key,
          asgn,
          text: `${comment.userName || 'Someone'} commented on ${title}`,
          timestamp: comment.timestamp || asgn.createdAt || '',
        });
      }
    }
  }

  // Warning read notes (CEO & managers only)
  const warnReadCandidates: Array<{ key: string; text: string; timestamp: string }> = [];
  if (isManagement) {
    for (const note of managerNotes || []) {
      if (
        !note ||
        note.kind !== 'warning' ||
        note.authorUserId !== userId ||
        !note.readAt
      ) {
        continue;
      }
      const key = `warnread:${note.id}`;
      seedableKeys.push(key);
      const memberName = usersById.get(note.targetUserId)?.name || 'Member';
      warnReadCandidates.push({
        key,
        text: `${memberName} read your warning`,
        timestamp: note.readAt,
      });
    }
  }

  // Announcements for EVERYONE (global or user's squad, authored by someone else)
  const announcementCandidates: Array<{ key: string; ann: Announcement; text: string; timestamp: string }> = [];
  for (const ann of announcements || []) {
    if (!ann || ann.postedBy === userId) continue;
    const isVisible =
      ann.scope === 'global' ||
      isManagement ||
      (Boolean(userGroupId) && ann.groupId === userGroupId);
    if (!isVisible) continue;
    const key = `announcement:${ann.id}`;
    seedableKeys.push(key);
    announcementCandidates.push({
      key,
      ann,
      text: `New announcement: ${ann.title}`,
      timestamp: ann.createdAt || ann.postedAt || '',
    });
  }

  // First-run seeding for bell keys (done, warnread, comment, announcement)
  // NOTE: deadline: and late: are intentionally NOT seeded.
  if (seedIfMissing && !isBellSeeded(userId)) {
    markBellKeysRead(userId, seedableKeys);
    markBellSeeded(userId);
  }

  // Intern tasks notifications & dedicated first-run seeding for internTask/internScore/internRemarks
  const internTaskSeedKeys: string[] = [];
  const internTaskItemsPending: Array<{
    key: string;
    taskId: string;
    text: string;
    timestamp: string;
    isDeadlineState: boolean;
  }> = [];

  if (!isManagement && !isLeader && isIntern) {
    const myTasks = (internTasks || []).filter((t) => t && t.internUserId === userId);
    for (const task of myTasks) {
      const taskKey = `internTask:${task.id}`;
      internTaskSeedKeys.push(taskKey);
      internTaskItemsPending.push({
        key: taskKey,
        taskId: task.id,
        text: `New task: ${task.title}`,
        timestamp: task.createdAt || '',
        isDeadlineState: false,
      });

      // Latest scored_at across steps
      let latestScoredAt = '';
      let latestScoredMs = 0;
      for (const step of task.steps || []) {
        if (!step?.scoredAt || step.score === null) continue;
        const ms = Date.parse(step.scoredAt);
        if (Number.isFinite(ms) && ms > latestScoredMs) {
          latestScoredMs = ms;
          latestScoredAt = step.scoredAt;
        }
      }
      if (latestScoredAt) {
        const scoreKey = `internScore:${task.id}:${latestScoredAt}`;
        internTaskSeedKeys.push(scoreKey);
        internTaskItemsPending.push({
          key: scoreKey,
          taskId: task.id,
          text: `Scores updated: ${task.title}`,
          timestamp: latestScoredAt,
          isDeadlineState: false,
        });
      }

      if (task.remarks && task.remarksUpdatedAt) {
        const remKey = `internRemarks:${task.id}:${task.remarksUpdatedAt}`;
        internTaskSeedKeys.push(remKey);
        internTaskItemsPending.push({
          key: remKey,
          taskId: task.id,
          text: `Remarks added: ${task.title}`,
          timestamp: task.remarksUpdatedAt,
          isDeadlineState: false,
        });
      }
    }
  } else if (isManagement || isLeader) {
    const scopedTasks = (internTasks || []).filter((t) => {
      if (!t || !t.dueDate || isTaskComplete(t)) return false;
      if (isManagement) return true;
      return Boolean(userGroupId) && t.groupId === userGroupId;
    });

    for (const task of scopedTasks) {
      const diffDays = getAssignmentDeadlineDiffDays(task.dueDate, 'in_progress', now);
      if (diffDays === null) continue;
      const internName = usersById.get(task.internUserId)?.name || 'Intern';

      if (diffDays === 0) {
        internTaskItemsPending.push({
          key: `deadline:internTask:${task.id}:${task.dueDate}`,
          taskId: task.id,
          text: `Intern task due today: ${task.title} (${internName})`,
          timestamp: task.dueDate!,
          isDeadlineState: true,
        });
      } else if (diffDays === 1) {
        internTaskItemsPending.push({
          key: `deadline:internTask:${task.id}:${task.dueDate}`,
          taskId: task.id,
          text: `Intern task due tomorrow: ${task.title} (${internName})`,
          timestamp: task.dueDate!,
          isDeadlineState: true,
        });
      } else if (diffDays >= 2 && diffDays <= 3) {
        internTaskItemsPending.push({
          key: `deadline:internTask:${task.id}:${task.dueDate}`,
          taskId: task.id,
          text: `Intern task due in ${diffDays} days: ${task.title} (${internName})`,
          timestamp: task.dueDate!,
          isDeadlineState: true,
        });
      } else if (diffDays < 0) {
        const lateDays = Math.abs(diffDays);
        internTaskItemsPending.push({
          key: `late:internTask:${task.id}:${task.dueDate}`,
          taskId: task.id,
          text: `Intern task late by ${lateDays} ${lateDays === 1 ? 'day' : 'days'}: ${task.title} (${internName})`,
          timestamp: task.dueDate!,
          isDeadlineState: true,
        });
      }
    }
  }

  if (seedIfMissing && !isInternBellSeeded(userId)) {
    markBellKeysRead(userId, internTaskSeedKeys);
    markInternBellSeeded(userId);
  }

  // Submitted link notifications for CEO/manager (all) and leaders (own squad only)
  const internLinkSeedKeys: string[] = [];
  if (isManagement || isLeader) {
    const linkScopedTasks = (internTasks || []).filter((t) => {
      if (!t) return false;
      if (isManagement) return true;
      return Boolean(userGroupId) && t.groupId === userGroupId;
    });

    for (const task of linkScopedTasks) {
      const internName = usersById.get(task.internUserId)?.name || 'Intern';
      for (const link of task.links || []) {
        if (!link?.url || !link.submittedAt) continue;
        const linkKey = `internLink:${link.id}:${link.submittedAt}`;
        internLinkSeedKeys.push(linkKey);
        internTaskItemsPending.push({
          key: linkKey,
          taskId: task.id,
          text: `Link submitted: ${link.label} (${internName}), ${task.title}`,
          timestamp: link.submittedAt,
          isDeadlineState: false,
        });
      }
    }
  }

  if (seedIfMissing && !isInternLinkBellSeeded(userId)) {
    markBellKeysRead(userId, internLinkSeedKeys);
    markInternLinkBellSeeded(userId);
  }

  const readBellSet = getReadBellKeys(userId);
  const rawItems: BellNotificationItem[] = [];

  for (const itItem of internTaskItemsPending) {
    rawItems.push({
      key: itItem.key,
      targetId: itItem.key,
      actionKind: 'bell_key',
      text: itItem.text,
      timestamp: itItem.timestamp,
      href: `/portal/intern-tasks?task=${encodeURIComponent(itItem.taskId)}`,
      isUnread: !readBellSet.has(itItem.key),
    });
  }

  for (const d of deadlineCandidates) {
    rawItems.push({
      key: d.key,
      targetId: d.key,
      actionKind: 'bell_key',
      text: d.text,
      timestamp: d.timestamp,
      href: `/portal/assignments?id=${encodeURIComponent(d.asgn.id)}`,
      isUnread: !readBellSet.has(d.key),
    });
  }

  for (const dc of doneCandidates) {
    const isUnread = !readBellSet.has(dc.key);
    rawItems.push({
      key: dc.key,
      targetId: dc.key,
      actionKind: 'bell_key',
      text: dc.text,
      timestamp: dc.asgn.createdAt || '',
      href: `/portal/assignments?id=${encodeURIComponent(dc.asgn.id)}`,
      isUnread,
    });
  }

  for (const w of warnReadCandidates) {
    rawItems.push({
      key: w.key,
      targetId: w.key,
      actionKind: 'bell_key',
      text: w.text,
      timestamp: w.timestamp,
      href: '/portal/roster',
      isUnread: !readBellSet.has(w.key),
    });
  }

  for (const c of commentCandidates) {
    rawItems.push({
      key: c.key,
      targetId: c.key,
      actionKind: 'bell_key',
      text: c.text,
      timestamp: c.timestamp,
      href: `/portal/assignments?id=${encodeURIComponent(c.asgn.id)}`,
      isUnread: !readBellSet.has(c.key),
    });
  }

  for (const a of announcementCandidates) {
    rawItems.push({
      key: a.key,
      targetId: a.key,
      actionKind: 'bell_key',
      text: a.text,
      timestamp: a.timestamp,
      href: '/portal/announcements',
      isUnread: !readBellSet.has(a.key),
    });
  }

  // CEO & Managers: client inquiries (status "new")
  if (isManagement) {
    const freshInquiries = (leads || []).filter(isNewInquiryLead);
    const unseenSet = new Set(
      getUnseenNewInquiries(userId, leads, { seedIfMissing }).map((l) => l.id)
    );
    for (const lead of freshInquiries) {
      rawItems.push({
        key: `inquiry:${lead.id}`,
        targetId: lead.id,
        actionKind: 'inquiry',
        text: `New inquiry: ${lead.title || lead.clientName}`,
        timestamp: lead.createdAt || '',
        href: '/portal/dashboard?tab=inquiries',
        isUnread: unseenSet.has(lead.id),
      });
    }
  } else {
    // Members (and non-management): Notes, Certificates, Assigned assignments
    for (const note of memberNotes || []) {
      if (!note) continue;
      const prefix =
        note.kind === 'warning'
          ? 'Warning'
          : note.kind === 'motivation'
            ? 'Encouragement'
            : 'Message';
      rawItems.push({
        key: `note:${note.id}`,
        targetId: note.id,
        actionKind: 'note',
        text: `${prefix} from ${note.authorName}: ${note.body}`,
        timestamp: note.createdAt || '',
        href: '/portal/dashboard#messages-from-management',
        isUnread: !note.readAt,
      });
    }

    const seenCertSet = new Set(getSeenCertificateIds(userId));
    for (const cert of certificates || []) {
      if (!cert || cert.memberId !== userId || cert.isLocked) continue;
      rawItems.push({
        key: `cert:${cert.id}`,
        targetId: cert.id,
        actionKind: 'certificate',
        text: `New certificate: ${cert.documentTitle || cert.type.replace(/_/g, ' ')}`,
        timestamp: cert.releasedAt || cert.issuedDate || '',
        href: '/portal/certificates',
        isUnread: !seenCertSet.has(cert.id),
      });
    }

    if (!isLeader) {
      const assigned = getUserAssignments(userId, assignments);
      const unseenSet = new Set(
        getUnseenAssignedAssignments(userId, assignments, { seedIfMissing }).map((a) => a.id)
      );
      for (const asgn of assigned) {
        rawItems.push({
          key: `asgn:${asgn.id}`,
          targetId: asgn.id,
          actionKind: 'assignment',
          text: `New assignment: ${asgn.sanitizedBrief?.title || 'Untitled'}`,
          timestamp: asgn.createdAt || '',
          href: `/portal/assignments?id=${encodeURIComponent(asgn.id)}`,
          isUnread: unseenSet.has(asgn.id),
        });
      }
    }
  }

  rawItems.sort((a, b) => {
    if (a.isUnread !== b.isUnread) {
      return a.isUnread ? -1 : 1;
    }
    const msA = Date.parse(a.timestamp || '');
    const msB = Date.parse(b.timestamp || '');
    return (Number.isFinite(msB) ? msB : 0) - (Number.isFinite(msA) ? msA : 0);
  });

  const unreadItems = rawItems.filter((item) => item.isUnread);
  return {
    items: rawItems.slice(0, 10),
    unreadItems,
    unreadCount: unreadItems.length,
  };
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
