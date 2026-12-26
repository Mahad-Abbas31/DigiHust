import type { Assignment, SubTask } from '../types';

export const MAX_CHECKLIST_STEPS = 30;
export const MIN_CHECKLIST_TITLE_LENGTH = 1;
export const MAX_CHECKLIST_TITLE_LENGTH = 120;

export interface ChecklistProgress {
  done: number;
  total: number;
  percent: number;
}

export interface ChecklistActor {
  userId?: string;
  userName?: string;
  timestamp?: string;
}

export interface AddStepOptions {
  assignedMemberId?: string;
  assignedMemberName?: string;
  dueDate?: string;
  stepId?: string;
}

/**
 * Computes checklist completion counts and rounded percentage from an assignment's subTasks.
 */
export function getChecklistProgress(
  assignment?: Pick<Assignment, 'subTasks'> | null
): ChecklistProgress {
  const subTasks = Array.isArray(assignment?.subTasks) ? assignment.subTasks : [];
  const total = subTasks.length;
  const done = subTasks.filter((task) => task?.status === 'completed').length;
  const percent = total > 0 ? Math.round((done / total) * 100) : 0;
  return { done, total, percent };
}

/**
 * Trims a checklist step title and enforces 1-120 characters. Returns null when invalid.
 */
export function normalizeChecklistTitle(raw: string): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (
    trimmed.length < MIN_CHECKLIST_TITLE_LENGTH ||
    trimmed.length > MAX_CHECKLIST_TITLE_LENGTH
  ) {
    return null;
  }
  return trimmed;
}

/**
 * Pure helper to append a new checklist step, enforcing max 30 steps and trimmed 1-120 char titles.
 */
export function addStep(
  subTasks: readonly SubTask[] | null | undefined,
  title: string,
  options?: AddStepOptions
): SubTask[] {
  const list = Array.isArray(subTasks) ? [...subTasks] : [];
  if (list.length >= MAX_CHECKLIST_STEPS) {
    return list;
  }
  const cleanTitle = normalizeChecklistTitle(title);
  if (!cleanTitle) {
    return list;
  }

  const stepId =
    options?.stepId ||
    `st-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  const newStep: SubTask = {
    id: stepId,
    title: cleanTitle,
    assignedMemberId: options?.assignedMemberId || '',
    assignedMemberName: options?.assignedMemberName || 'Assigned Team',
    status: 'todo',
    ...(options?.dueDate ? { dueDate: options.dueDate } : {}),
  };

  return [...list, newStep];
}

/**
 * Pure helper to rename an existing checklist step by id.
 */
export function renameStep(
  subTasks: readonly SubTask[] | null | undefined,
  stepId: string,
  nextTitle: string
): SubTask[] {
  const list = Array.isArray(subTasks) ? [...subTasks] : [];
  const cleanTitle = normalizeChecklistTitle(nextTitle);
  if (!cleanTitle) {
    return list;
  }
  return list.map((step) =>
    step.id === stepId ? { ...step, title: cleanTitle } : step
  );
}

/**
 * Pure helper to reorder a checklist step up or down by one slot (no-op at list boundaries).
 */
export function moveStep(
  subTasks: readonly SubTask[] | null | undefined,
  stepId: string,
  direction: 'up' | 'down'
): SubTask[] {
  const list = Array.isArray(subTasks) ? [...subTasks] : [];
  const index = list.findIndex((step) => step.id === stepId);
  if (index === -1) return list;

  const targetIndex = direction === 'up' ? index - 1 : index + 1;
  if (targetIndex < 0 || targetIndex >= list.length) {
    return list;
  }

  const temp = list[index];
  list[index] = list[targetIndex];
  list[targetIndex] = temp;
  return list;
}

/**
 * Pure helper to remove a checklist step by id.
 */
export function removeStep(
  subTasks: readonly SubTask[] | null | undefined,
  stepId: string
): SubTask[] {
  const list = Array.isArray(subTasks) ? subTasks : [];
  return list.filter((step) => step.id !== stepId);
}

/**
 * Pure helper to toggle a step between completed and in_progress, setting or clearing completion metadata.
 */
export function toggleStep(
  subTasks: readonly SubTask[] | null | undefined,
  stepId: string,
  actor?: ChecklistActor
): SubTask[] {
  const list = Array.isArray(subTasks) ? subTasks : [];
  return list.map((step) => {
    if (step.id !== stepId) return step;

    if (step.status === 'completed') {
      const {
        completedAt: _completedAt,
        completedByUserId: _completedByUserId,
        completedByName: _completedByName,
        ...rest
      } = step;
      return {
        ...rest,
        status: 'in_progress',
      };
    }

    const completedAt = actor?.timestamp || new Date().toISOString();
    return {
      ...step,
      status: 'completed',
      completedAt,
      ...(actor?.userId ? { completedByUserId: actor.userId } : {}),
      ...(actor?.userName ? { completedByName: actor.userName } : {}),
    };
  });
}

/**
 * Formats completion attribution ("Done by {name} · {short date}") only when metadata exists on a completed step.
 */
export function formatChecklistCompletionMeta(
  step: Pick<SubTask, 'status' | 'completedByName' | 'completedAt'> | null | undefined
): string | null {
  if (!step || step.status !== 'completed') return null;
  const name = step.completedByName?.trim();
  let shortDate: string | null = null;
  if (step.completedAt) {
    const parsed = Date.parse(step.completedAt);
    if (Number.isFinite(parsed)) {
      shortDate = new Date(parsed).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
      });
    }
  }
  if (name && shortDate) return `Done by ${name} - ${shortDate}`;
  if (name) return `Done by ${name}`;
  if (shortDate) return `Done - ${shortDate}`;
  return null;
}

/**
 * Returns a concise label for the most recent checklist completion ("Name · Dec 22")
 * or "No activity yet" when no completion metadata is present.
 */
export function getLatestChecklistActivity(
  subTasks: readonly SubTask[] | null | undefined
): string {
  const list = Array.isArray(subTasks) ? subTasks : [];
  let latestStep: SubTask | null = null;
  let latestMs = -1;

  for (const step of list) {
    if (!step || step.status !== 'completed') continue;
    if (step.completedAt) {
      const parsed = Date.parse(step.completedAt);
      if (Number.isFinite(parsed) && parsed > latestMs) {
        latestMs = parsed;
        latestStep = step;
      }
    } else if (!latestStep && step.completedByName) {
      latestStep = step;
    }
  }

  if (!latestStep) return 'No activity yet';

  const name = latestStep.completedByName?.trim();
  const dateLabel =
    latestMs >= 0
      ? new Date(latestMs).toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
        })
      : null;

  if (name && dateLabel) return `${name} · ${dateLabel}`;
  if (name) return name;
  if (dateLabel) return dateLabel;
  return 'No activity yet';
}
