import type { Group, InternTask, InternTaskLink, InternTaskStep, User } from '../types';
import { getMemberFilterCategory } from './assignmentFilters';

export const INTERN_TASK_TITLE_MAX = 120;
export const INTERN_TASK_DESCRIPTION_MAX = 2000;
export const INTERN_TASK_REMARKS_MAX = 2000;
export const INTERN_TASK_MIN_STEPS = 1;
export const INTERN_TASK_MAX_STEPS = 20;
export const INTERN_TASK_FETCH_LIMIT = 200;
export const INTERN_STEP_SCORE_MIN = 0;
export const INTERN_STEP_SCORE_MAX = 10;
export const INTERN_TASK_LINKS_MAX = 10;
export const INTERN_TASK_LINK_LABEL_MAX = 80;
export const INTERN_TASK_LINK_URL_MAX = 500;

export interface InternTasksResult<T = undefined> {
  success: boolean;
  data?: T;
  error?: string;
  code?: string;
  internTasksAvailable?: boolean;
  internTaskLinksAvailable?: boolean;
}

export function isInternUser(user?: Pick<User, 'role' | 'roleTier'> | null): boolean {
  return getMemberFilterCategory(user) === 'intern';
}

export function getTaskScoredCounts(
  steps: readonly Pick<InternTaskStep, 'score'>[] | null | undefined
): { scoredCount: number; totalCount: number } {
  const list = Array.isArray(steps) ? steps : [];
  let scoredCount = 0;
  for (const step of list) {
    if (typeof step?.score === 'number' && Number.isFinite(step.score)) {
      scoredCount += 1;
    }
  }
  return { scoredCount, totalCount: list.length };
}

export function clampStepScore(score: number): number {
  if (!Number.isFinite(score)) return INTERN_STEP_SCORE_MIN;
  return Math.min(INTERN_STEP_SCORE_MAX, Math.max(INTERN_STEP_SCORE_MIN, Math.round(score)));
}

export type SanitizedScoreInput =
  | { kind: 'empty' }
  | { kind: 'valid'; value: number; text: string }
  | { kind: 'invalid'; message: string };

/**
 * Sanitizes live input for 0-10 whole-number step scoring.
 * Empty clears to null; decimals, negatives, non-digits, and values > 10 are rejected.
 */
export function sanitizeStepScoreInput(raw: unknown): SanitizedScoreInput {
  if (raw === null || raw === undefined) return { kind: 'empty' };
  if (typeof raw === 'number') {
    if (!Number.isInteger(raw) || raw < INTERN_STEP_SCORE_MIN || raw > INTERN_STEP_SCORE_MAX) {
      return { kind: 'invalid', message: 'Score must be 0 to 10' };
    }
    return { kind: 'valid', value: raw, text: String(raw) };
  }
  if (typeof raw !== 'string') {
    return { kind: 'invalid', message: 'Score must be 0 to 10' };
  }
  const trimmed = raw.trim();
  if (trimmed === '') return { kind: 'empty' };
  if (!/^\d+$/.test(trimmed)) {
    return { kind: 'invalid', message: 'Score must be 0 to 10' };
  }
  const parsed = Number(trimmed);
  if (
    !Number.isInteger(parsed) ||
    parsed < INTERN_STEP_SCORE_MIN ||
    parsed > INTERN_STEP_SCORE_MAX
  ) {
    return { kind: 'invalid', message: 'Score must be 0 to 10' };
  }
  return { kind: 'valid', value: parsed, text: String(parsed) };
}

/**
 * Computes percentage out of scored steps only: round((sum / (10 * scoredCount)) * 100),
 * or null when no step has been scored yet. Defensively clamps each score to 0-10.
 */
export function computeTaskPercent(
  steps: readonly Pick<InternTaskStep, 'score'>[] | null | undefined
): number | null {
  const list = Array.isArray(steps) ? steps : [];
  let sum = 0;
  let scoredCount = 0;
  for (const step of list) {
    if (typeof step?.score === 'number' && Number.isFinite(step.score)) {
      sum += clampStepScore(step.score);
      scoredCount += 1;
    }
  }
  if (scoredCount === 0) return null;
  return Math.round((sum / (10 * scoredCount)) * 100);
}

/**
 * True when a task has at least 1 step and every step has a numeric score.
 */
export function isTaskComplete(
  task: Pick<InternTask, 'steps'> | null | undefined
): boolean {
  const list = Array.isArray(task?.steps) ? task.steps : [];
  if (list.length === 0) return false;
  return list.every((step) => typeof step?.score === 'number' && Number.isFinite(step.score));
}

/**
 * Computes overall percentage across all scored steps across all provided tasks,
 * or null when no step in any task has been scored yet.
 */
export function computeOverallPercent(
  tasks: readonly Pick<InternTask, 'steps'>[] | null | undefined
): number | null {
  if (!Array.isArray(tasks) || tasks.length === 0) return null;
  let sum = 0;
  let scoredCount = 0;
  for (const task of tasks) {
    const list = Array.isArray(task?.steps) ? task.steps : [];
    for (const step of list) {
      if (typeof step?.score === 'number' && Number.isFinite(step.score)) {
        sum += clampStepScore(step.score);
        scoredCount += 1;
      }
    }
  }
  if (scoredCount === 0) return null;
  return Math.round((sum / (10 * scoredCount)) * 100);
}

export function validateInternTaskTitle(
  raw?: string | null
): { ok: true; value: string } | { ok: false; error: string } {
  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  if (!trimmed) return { ok: false, error: 'Task title is required.' };
  if (trimmed.length > INTERN_TASK_TITLE_MAX) {
    return {
      ok: false,
      error: `Task title must be ${INTERN_TASK_TITLE_MAX} characters or fewer.`,
    };
  }
  return { ok: true, value: trimmed };
}

export function validateInternTaskDescription(
  raw?: string | null
): { ok: true; value: string | null } | { ok: false; error: string } {
  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  if (!trimmed) return { ok: true, value: null };
  if (trimmed.length > INTERN_TASK_DESCRIPTION_MAX) {
    return {
      ok: false,
      error: `Description must be ${INTERN_TASK_DESCRIPTION_MAX} characters or fewer.`,
    };
  }
  return { ok: true, value: trimmed };
}

export function validateInternTaskRemarks(
  raw?: string | null
): { ok: true; value: string | null } | { ok: false; error: string } {
  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  if (!trimmed) return { ok: true, value: null };
  if (trimmed.length > INTERN_TASK_REMARKS_MAX) {
    return {
      ok: false,
      error: `Remarks must be ${INTERN_TASK_REMARKS_MAX} characters or fewer.`,
    };
  }
  return { ok: true, value: trimmed };
}

export function validateInternTaskStepScore(
  raw: number | null | undefined
): { ok: true; value: number | null } | { ok: false; error: string } {
  if (raw === null || raw === undefined) return { ok: true, value: null };
  if (
    typeof raw !== 'number' ||
    !Number.isInteger(raw) ||
    raw < INTERN_STEP_SCORE_MIN ||
    raw > INTERN_STEP_SCORE_MAX
  ) {
    return { ok: false, error: 'Score must be a whole number from 0 to 10.' };
  }
  return { ok: true, value: raw };
}

export function getTodayLocalIsoDate(referenceNow: Date = new Date()): string {
  const y = referenceNow.getFullYear();
  const m = String(referenceNow.getMonth() + 1).padStart(2, '0');
  const d = String(referenceNow.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function validateInternTaskDueDate(
  raw?: string | null,
  referenceNow: Date = new Date()
): { ok: true; value: string | null } | { ok: false; error: string } {
  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  if (!trimmed) return { ok: true, value: null };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return { ok: false, error: 'Enter a valid due date.' };
  }
  const today = getTodayLocalIsoDate(referenceNow);
  if (trimmed < today) {
    return { ok: false, error: 'Due date cannot be in the past.' };
  }
  return { ok: true, value: trimmed };
}

export function validateInternTaskSteps(
  steps: ReadonlyArray<{ title: string }> | null | undefined
): { ok: true; titles: string[] } | { ok: false; error: string } {
  const list = Array.isArray(steps) ? steps : [];
  if (list.length < INTERN_TASK_MIN_STEPS) {
    return { ok: false, error: 'Add at least 1 step.' };
  }
  if (list.length > INTERN_TASK_MAX_STEPS) {
    return { ok: false, error: `Maximum ${INTERN_TASK_MAX_STEPS} steps allowed.` };
  }
  const titles: string[] = [];
  for (const step of list) {
    const t = typeof step?.title === 'string' ? step.title.trim() : '';
    if (!t || t.length > INTERN_TASK_TITLE_MAX) {
      return {
        ok: false,
        error: `Each step title must be 1–${INTERN_TASK_TITLE_MAX} characters.`,
      };
    }
    titles.push(t);
  }
  return { ok: true, titles };
}

export function validateInternTaskLinks(
  links: ReadonlyArray<{ label: string }> | null | undefined
): { ok: true; labels: string[] } | { ok: false; error: string } {
  const list = Array.isArray(links) ? links : [];
  if (list.length > INTERN_TASK_LINKS_MAX) {
    return { ok: false, error: `Maximum ${INTERN_TASK_LINKS_MAX} links allowed.` };
  }
  const labels: string[] = [];
  for (const link of list) {
    const label = typeof link?.label === 'string' ? link.label.trim() : '';
    if (!label || label.length > INTERN_TASK_LINK_LABEL_MAX) {
      return {
        ok: false,
        error: `Each link name must be 1–${INTERN_TASK_LINK_LABEL_MAX} characters.`,
      };
    }
    labels.push(label);
  }
  return { ok: true, labels };
}

export function validateInternTaskSubmissionUrl(
  raw?: string | null
): { ok: true; value: string } | { ok: false; error: string } {
  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  if (!trimmed) {
    return { ok: false, error: 'Enter a link URL starting with https:// or http://.' };
  }
  if (trimmed.length > INTERN_TASK_LINK_URL_MAX) {
    return {
      ok: false,
      error: `URL must be ${INTERN_TASK_LINK_URL_MAX} characters or fewer.`,
    };
  }
  if (!/^https?:\/\//i.test(trimmed)) {
    return { ok: false, error: 'Link must start with http:// or https://.' };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { ok: false, error: 'Link must start with http:// or https://.' };
    }
    return { ok: true, value: trimmed };
  } catch {
    return { ok: false, error: 'Enter a valid URL (e.g. https://figma.com/...).' };
  }
}

export function getLinkHostDisplay(rawUrl?: string | null): string {
  if (!rawUrl) return '';
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.hostname.replace(/^www\./i, '') || rawUrl;
  } catch {
    return rawUrl;
  }
}

export function isMissingInternTaskLinksTableError(
  error: { code?: string; message?: string } | null | undefined
): boolean {
  if (!error) return false;
  if (error.code === '42P01' || error.code === 'PGRST205' || error.code === '42883' || error.code === 'PGRST202') {
    return true;
  }
  if (typeof error.message === 'string') {
    return (
      /relation .*intern_task_links.* does not exist/i.test(error.message) ||
      /could not find the table .*intern_task_links/i.test(error.message) ||
      /could not find the function .*submit_intern_task_link/i.test(error.message)
    );
  }
  return false;
}

export function isMissingInternTasksTableError(
  error: { code?: string; message?: string } | null | undefined
): boolean {
  if (!error) return false;
  if (error.code === '42P01' || error.code === 'PGRST205') return true;
  if (typeof error.message === 'string') {
    return (
      /relation .*intern_task.* does not exist/i.test(error.message) ||
      /relation .* does not exist/i.test(error.message) ||
      /could not find the table .*intern_task/i.test(error.message)
    );
  }
  return false;
}

export function mapInternTaskStepFromDb(row: any): InternTaskStep {
  return {
    id: String(row?.id || ''),
    taskId: String(row?.task_id || ''),
    position: Number(row?.position ?? 0),
    title: String(row?.title || ''),
    score:
      row?.score !== null && row?.score !== undefined && Number.isFinite(Number(row.score))
        ? Number(row.score)
        : null,
    scoredAt: row?.scored_at ? String(row.scored_at) : null,
    scoredByUserId: row?.scored_by_user_id ? String(row.scored_by_user_id) : null,
    scoredByName: row?.scored_by_name ? String(row.scored_by_name) : null,
    createdAt: String(row?.created_at || new Date().toISOString()),
  };
}

export function mapInternTaskLinkFromDb(row: any): InternTaskLink {
  return {
    id: String(row?.id || ''),
    taskId: String(row?.task_id || ''),
    position: Number(row?.position ?? 0),
    label: String(row?.label || ''),
    url: row?.url ? String(row.url) : null,
    submittedAt: row?.submitted_at ? String(row.submitted_at) : null,
    createdAt: String(row?.created_at || new Date().toISOString()),
  };
}

export function mapInternTaskFromDb(
  row: any,
  stepRows: readonly any[] = [],
  linkRows: readonly any[] = []
): InternTask {
  const steps = stepRows
    .map(mapInternTaskStepFromDb)
    .sort((a, b) => a.position - b.position);
  const links = linkRows
    .map(mapInternTaskLinkFromDb)
    .sort((a, b) => a.position - b.position);

  return {
    id: String(row?.id || ''),
    internUserId: String(row?.intern_user_id || ''),
    groupId: String(row?.group_id || 'tech'),
    title: String(row?.title || ''),
    description: row?.description !== null && row?.description !== undefined ? String(row.description) : null,
    dueDate: row?.due_date ? String(row.due_date) : null,
    remarks: row?.remarks !== null && row?.remarks !== undefined ? String(row.remarks) : null,
    remarksUpdatedAt: row?.remarks_updated_at ? String(row.remarks_updated_at) : null,
    remarksUpdatedBy: row?.remarks_updated_by ? String(row.remarks_updated_by) : null,
    createdByUserId: String(row?.created_by_user_id || ''),
    createdByName: String(row?.created_by_name || 'Management'),
    createdAt: String(row?.created_at || new Date().toISOString()),
    updatedAt: String(row?.updated_at || row?.created_at || new Date().toISOString()),
    steps,
    links,
  };
}

export function sanitizeCsvCell(value: string | number | null | undefined): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const formulaSafe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\r\n]/.test(formulaSafe) || formulaSafe !== raw) {
    return `"${formulaSafe.replace(/"/g, '""')}"`;
  }
  return formulaSafe;
}

export function buildInternTasksCsv(
  tasks: readonly InternTask[],
  usersById: ReadonlyMap<string, Pick<User, 'id' | 'name' | 'memberId'>>,
  groups: readonly Pick<Group, 'id' | 'name'>[]
): string {
  const groupNameById = new Map<string, string>();
  for (const g of groups || []) {
    groupNameById.set(g.id, g.name);
  }

  const headers = [
    'Intern',
    'Intern ID',
    'Squad',
    'Task',
    'Due date',
    'Step',
    'Score',
    'Scored by',
    'Scored on',
    'Task percentage',
    'Remarks',
    'Created on',
    'Links',
  ];

  const rows: string[] = [headers.map(sanitizeCsvCell).join(',')];

  for (const task of tasks) {
    const intern = usersById.get(task.internUserId);
    const internName = intern?.name || task.internUserId;
    const internMemberId = intern?.memberId || '';
    const squadName = groupNameById.get(String(task.groupId)) || String(task.groupId || '');
    const pct = computeTaskPercent(task.steps);
    const pctLabel = pct !== null ? `${pct}%` : 'Not scored';
    const createdOn = task.createdAt ? task.createdAt.slice(0, 10) : '';
    const sortedSteps = [...(task.steps || [])].sort((a, b) => a.position - b.position);
    const sortedLinks = [...(task.links || [])].sort((a, b) => a.position - b.position);
    const linksSummary = sortedLinks
      .map((l) => (l.url ? `${l.label}: ${l.url}` : `${l.label}: not submitted`))
      .join(' | ');

    for (const step of sortedSteps) {
      const scoreCell =
        typeof step.score === 'number' && Number.isFinite(step.score)
          ? String(clampStepScore(step.score))
          : 'Not scored';
      const scoredOn = step.scoredAt ? step.scoredAt.slice(0, 10) : '';
      const row = [
        internName,
        internMemberId,
        squadName,
        task.title,
        task.dueDate || '',
        step.title,
        scoreCell,
        step.scoredByName || '',
        scoredOn,
        pctLabel,
        task.remarks || '',
        createdOn,
        linksSummary,
      ];
      rows.push(row.map(sanitizeCsvCell).join(','));
    }
  }

  return `\uFEFF${rows.join('\r\n')}`;
}
