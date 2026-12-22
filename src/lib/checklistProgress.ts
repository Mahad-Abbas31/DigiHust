import type { Assignment } from '../types';

export interface ChecklistProgress {
  done: number;
  total: number;
  percent: number;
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
