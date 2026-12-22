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

/**
 * Formats an assignment deadline into "Due 30 Sep 2026" and reports whether it is overdue.
 */
export function formatAssignmentDueDate(
  deadline?: string | null,
  status?: PipelineStage | string | null,
  referenceNow: Date = new Date()
): { label: string; isOverdue: boolean } {
  if (!deadline || !deadline.trim()) {
    return { label: 'No due date', isOverdue: false };
  }

  const parsed = parseDeadlineLocalDate(deadline);
  if (!parsed) {
    return { label: `Due ${deadline.trim()}`, isOverdue: false };
  }

  const day = parsed.getDate();
  const month = MONTHS_SHORT[parsed.getMonth()];
  const year = parsed.getFullYear();

  const todayStart = new Date(
    referenceNow.getFullYear(),
    referenceNow.getMonth(),
    referenceNow.getDate()
  ).getTime();

  const isCompleted = status ? COMPLETED_STATUSES.has(String(status).toLowerCase()) : false;
  const isOverdue = !isCompleted && parsed.getTime() < todayStart;

  return {
    label: `Due ${day} ${month} ${year}`,
    isOverdue,
  };
}
