import type { PipelineStage } from '../types';

const MONTHS_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
] as const;

const STATUS_LABELS: Record<string, string> = {
  assigned: 'Assigned',
  in_progress: 'In progress',
  under_review: 'In review',
  review: 'In review',
  completed: 'Completed',
  paid: 'Paid',
  new_lead: 'New lead',
  lead: 'New lead',
};

const COMPLETED_STATUSES = new Set<string>(['completed', 'paid']);

/**
 * Maps internal PipelineStage codes to human-readable status labels for portal assignment cards.
 */
export function formatAssignmentStatusLabel(status?: PipelineStage | string | null): string {
  if (!status) return 'Assigned';
  const normalized = String(status).trim().toLowerCase();
  if (STATUS_LABELS[normalized]) return STATUS_LABELS[normalized];
  const spaced = normalized.replace(/_/g, ' ');
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

function parseDeadlineLocalDate(raw?: string | null): Date | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]) - 1;
    const day = Number(isoMatch[3]);
    const d = new Date(year, month, day);
    if (d.getFullYear() === year && d.getMonth() === month && d.getDate() === day) {
      return d;
    }
    return null;
  }

  const ms = Date.parse(trimmed);
  if (!Number.isFinite(ms)) return null;
  const d = new Date(ms);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export type DueTone = 'overdue' | 'soon' | 'normal';

export interface AssignmentDueDateMeta {
  label: string;
  compactLabel: string;
  shortDate: string;
  relativeText: string | null;
  isOverdue: boolean;
  tone: DueTone;
}

/**
 * Maps a due-date tone to the portal CSS variable for relative due/overdue copy.
 */
export function getDueRelativeTextColor(tone: DueTone): string {
  if (tone === 'overdue') return 'var(--portal-overdue-text)';
  if (tone === 'soon') return 'var(--portal-due-soon-text)';
  return 'var(--portal-text-secondary)';
}

/**
 * Formats an assignment deadline into "Due 30 Sep 2026", compact "Due 30 Sep",
 * relative remaining/overdue copy, and an independent due tone ('overdue' | 'soon' | 'normal').
 */
export function formatAssignmentDueDate(
  deadline?: string | null,
  status?: PipelineStage | string | null,
  referenceNow: Date = new Date()
): AssignmentDueDateMeta {
  if (!deadline || !deadline.trim()) {
    return {
      label: 'No due date',
      compactLabel: 'No due date',
      shortDate: 'No due date',
      relativeText: null,
      isOverdue: false,
      tone: 'normal',
    };
  }

  const parsed = parseDeadlineLocalDate(deadline);
  if (!parsed) {
    const raw = deadline.trim();
    return {
      label: `Due ${raw}`,
      compactLabel: `Due ${raw}`,
      shortDate: raw,
      relativeText: null,
      isOverdue: false,
      tone: 'normal',
    };
  }

  const day = parsed.getDate();
  const month = MONTHS_SHORT[parsed.getMonth()];
  const year = parsed.getFullYear();
  const shortDate = `${day} ${month} ${year}`;
  const compactDate = `${day} ${month}`;

  const todayStart = new Date(
    referenceNow.getFullYear(),
    referenceNow.getMonth(),
    referenceNow.getDate()
  ).getTime();

  const isCompleted = status ? COMPLETED_STATUSES.has(String(status).toLowerCase()) : false;
  const diffDays = Math.round((parsed.getTime() - todayStart) / 86400000);
  const isOverdue = !isCompleted && diffDays < 0;
  const tone: DueTone = isOverdue
    ? 'overdue'
    : !isCompleted && diffDays >= 0 && diffDays <= 3
      ? 'soon'
      : 'normal';

  let relativeText: string | null = null;
  if (!isCompleted) {
    if (diffDays > 1) relativeText = `${diffDays} days left`;
    else if (diffDays === 1) relativeText = '1 day left';
    else if (diffDays === 0) relativeText = 'Due today';
    else if (diffDays === -1) relativeText = '1 day overdue';
    else relativeText = `${Math.abs(diffDays)} days overdue`;
  }

  return {
    label: `Due ${shortDate}`,
    compactLabel: `Due ${compactDate}`,
    shortDate,
    relativeText,
    isOverdue,
    tone,
  };
}
