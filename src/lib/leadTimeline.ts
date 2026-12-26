import type { Lead } from '../types';

export interface ClientTimelineInfo {
  kind: 'flexible' | 'limit';
  days?: number;
  latestDate?: Date;
  label: string;
}

export interface DeadlineTimelineCheck {
  status: 'ok' | 'late' | 'none';
  daysLate?: number;
}

const MS_PER_DAY = 86_400_000;

function parseCalendarDate(input?: string | Date | null): Date | null {
  if (!input) return null;
  if (input instanceof Date) {
    if (Number.isNaN(input.getTime())) return null;
    return new Date(input.getFullYear(), input.getMonth(), input.getDate());
  }
  const trimmed = String(input).trim();
  if (!trimmed) return null;

  const isoDateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (isoDateOnly) {
    const year = Number(isoDateOnly[1]);
    const month = Number(isoDateOnly[2]);
    const day = Number(isoDateOnly[3]);
    const d = new Date(year, month - 1, day);
    if (d.getFullYear() === year && d.getMonth() === month - 1 && d.getDate() === day) {
      return d;
    }
    return null;
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
}

function diffCalendarDays(target: Date, baseline: Date): number {
  const utcTarget = Date.UTC(target.getFullYear(), target.getMonth(), target.getDate());
  const utcBaseline = Date.UTC(baseline.getFullYear(), baseline.getMonth(), baseline.getDate());
  return Math.round((utcTarget - utcBaseline) / MS_PER_DAY);
}

/**
 * Extracts timeline text from lead.timeline or the "Timeline: ..." line in brief.
 */
export function extractLeadTimelineText(
  lead: Pick<Lead, 'timeline' | 'brief'> | null | undefined
): string {
  if (!lead) return '';
  if (typeof lead.timeline === 'string' && lead.timeline.trim()) {
    return lead.timeline.trim();
  }
  if (typeof lead.brief === 'string' && lead.brief) {
    const match = lead.brief.match(/^Timeline:\s*([^\n\r]+)/im);
    if (match && match[1]) {
      return match[1].trim();
    }
  }
  return '';
}

interface TimelineRule {
  days?: number;
  label: string;
}

function mapTimelineToRule(raw: string): TimelineRule {
  const trimmed = (raw || '').trim();
  if (!trimmed) return { label: 'flexible' };

  const normalized = trimmed
    .toLowerCase()
    .replace(/[\u2013\u2014|]/g, '-')
    .replace(/\s+/g, ' ');

  if (
    normalized === 'flexible' ||
    normalized === 'select a timeframe' ||
    normalized === 'ongoing' ||
    normalized.includes('flexible') ||
    normalized.includes('undecided') ||
    normalized.includes('3+')
  ) {
    return { label: 'flexible' };
  }

  if (
    normalized === 'urgent (under 2 weeks)' ||
    normalized === 'within 2 weeks' ||
    normalized === 'under 2 weeks' ||
    normalized.includes('2 week') ||
    normalized.includes('under 2 w') ||
    normalized.includes('urgent')
  ) {
    return { days: 14, label: 'within 2 weeks' };
  }

  if (/^1\s*-\s*3\s*months?$/.test(normalized)) {
    return { days: 90, label: '1–3 months' };
  }

  if (/^3\s*-\s*6\s*months?$/.test(normalized)) {
    return { days: 180, label: '3–6 months' };
  }

  if (/^1\s*months?$/.test(normalized) || normalized === 'within 1 month') {
    return { days: 30, label: '1 month' };
  }

  return { label: 'flexible' };
}

/**
 * Resolves a lead's requested timeline into flexible vs explicit latest delivery date.
 */
export function getClientTimeline(
  lead: Pick<Lead, 'timeline' | 'brief' | 'createdAt'> | null | undefined,
  referenceNow: Date = new Date()
): ClientTimelineInfo {
  const rawTimeline = extractLeadTimelineText(lead);
  const rule = mapTimelineToRule(rawTimeline);

  if (!rule.days) {
    return { kind: 'flexible', label: rule.label };
  }

  const submittedAt = parseCalendarDate(lead?.createdAt) || parseCalendarDate(referenceNow)!;
  const latestDate = new Date(
    submittedAt.getFullYear(),
    submittedAt.getMonth(),
    submittedAt.getDate() + rule.days
  );

  return {
    kind: 'limit',
    days: rule.days,
    latestDate,
    label: rule.label,
  };
}

/**
 * Checks whether a chosen deadline exceeds the client's requested timeline limit.
 */
export function checkDeadline(
  deadline: string | Date | null | undefined,
  timeline: ClientTimelineInfo
): DeadlineTimelineCheck {
  if (timeline.kind !== 'limit' || !timeline.latestDate) {
    return { status: 'none' };
  }

  const deadlineDate = parseCalendarDate(deadline);
  if (!deadlineDate) {
    return { status: 'none' };
  }

  const daysLate = diffCalendarDays(deadlineDate, timeline.latestDate);
  if (daysLate > 0) {
    return { status: 'late', daysLate };
  }

  return { status: 'ok' };
}

/**
 * Formats the timeline helper line shown under the deadline input and in assignment details.
 */
export function formatClientTimelineHint(timeline: ClientTimelineInfo): string {
  if (timeline.kind === 'flexible' || !timeline.latestDate) {
    return 'Client asked for: flexible';
  }
  const byDate = timeline.latestDate.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  return `Client asked for: ${timeline.label} (by ${byDate})`;
}
