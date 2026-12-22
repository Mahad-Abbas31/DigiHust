import type { Assignment, GroupId, User } from '../types';

export const MAX_ASSIGNMENT_TEAM_MEMBERS = 15;
export const MAX_ASSIGNMENT_DELIVERABLES = 20;
export const MAX_ASSIGNMENT_TITLE_LENGTH = 120;
export const MAX_ASSIGNMENT_SCOPE_LENGTH = 2000;
export const MAX_ASSIGNMENT_DELIVERABLE_LENGTH = 120;

export interface AssignmentEditInput {
  title: string;
  scope: string;
  deadline: string;
  deliverables: string[];
  squad: GroupId;
  assignedLeaderId: string;
  assignedLeaderName: string;
  assignedMemberIds: string[];
  clientName?: string;
  clientCompany?: string;
  clientEmail?: string;
  totalBudget?: number;
}

export interface AssignmentValidationErrors {
  title?: string;
  scope?: string;
  deadline?: string;
  deliverables?: string;
  totalBudget?: string;
  clientEmail?: string;
  assignedMemberIds?: string;
}

const SIMPLE_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isValidDateString(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;

  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    const d = new Date(year, month - 1, day);
    return (
      d.getFullYear() === year &&
      d.getMonth() === month - 1 &&
      d.getDate() === day
    );
  }

  const parsed = Date.parse(trimmed);
  return Number.isFinite(parsed);
}

/**
 * Determines whether a user can be picked as a team member in AssignmentTeamPicker.
 * Requires active status, excludes the currently selected Lead, and excludes CEO/management accounts
 * (matching the Create New Assignment member picker policy).
 */
export function isEligibleAssignmentMember(
  user: Pick<User, 'id' | 'status' | 'role' | 'roleTier' | 'isCeoMaster'> | null | undefined,
  leadUserId?: string
): boolean {
  if (!user || !user.id) return false;
  if (user.status && user.status !== 'active') return false;
  if (leadUserId && user.id === leadUserId) return false;

  if (
    user.role === 'management' ||
    user.roleTier === 'ceo' ||
    user.roleTier === 'manager' ||
    user.isCeoMaster === true
  ) {
    return false;
  }

  return true;
}

/**
 * Maps a User record to a display label for picker grouping & chips.
 */
export function getPickerRoleLabel(user: Pick<User, 'role' | 'roleTier'>): string {
  if (user.roleTier === 'specialist') return 'Specialist';
  if (user.roleTier === 'intern' || user.role === 'intern') return 'Intern';
  if (user.roleTier === 'group_leader' || user.role === 'group_leader') return 'Group Leader';
  if (user.roleTier === 'manager' || user.roleTier === 'ceo' || user.role === 'management') {
    return 'Manager';
  }
  if (user.role === 'freelancer') return 'Freelancer';
  return 'Specialist';
}

/**
 * Validates assignment edits and returns a field error dictionary. Empty object means valid.
 */
export function validateAssignmentEdit(
  edits: Partial<AssignmentEditInput>
): AssignmentValidationErrors {
  const errors: AssignmentValidationErrors = {};

  if (edits.title !== undefined) {
    const cleanTitle = typeof edits.title === 'string' ? edits.title.trim() : '';
    if (cleanTitle.length < 1 || cleanTitle.length > MAX_ASSIGNMENT_TITLE_LENGTH) {
      errors.title = `Title must be 1-${MAX_ASSIGNMENT_TITLE_LENGTH} characters.`;
    }
  } else {
    errors.title = `Title is required (1-${MAX_ASSIGNMENT_TITLE_LENGTH} characters).`;
  }

  if (edits.scope !== undefined) {
    const cleanScope = typeof edits.scope === 'string' ? edits.scope.trim() : '';
    if (cleanScope.length > MAX_ASSIGNMENT_SCOPE_LENGTH) {
      errors.scope = `Scope must be ${MAX_ASSIGNMENT_SCOPE_LENGTH} characters or less.`;
    }
  }

  if (edits.deadline !== undefined) {
    if (typeof edits.deadline !== 'string' || !isValidDateString(edits.deadline)) {
      errors.deadline = 'Enter a valid deadline date.';
    }
  }

  if (edits.deliverables !== undefined) {
    if (!Array.isArray(edits.deliverables)) {
      errors.deliverables = 'Deliverables must be a list.';
    } else if (edits.deliverables.length > MAX_ASSIGNMENT_DELIVERABLES) {
      errors.deliverables = `Maximum ${MAX_ASSIGNMENT_DELIVERABLES} deliverables allowed.`;
    } else {
      const invalidItem = edits.deliverables.some((item) => {
        if (typeof item !== 'string') return true;
        const clean = item.trim();
        return clean.length < 1 || clean.length > MAX_ASSIGNMENT_DELIVERABLE_LENGTH;
      });
      if (invalidItem) {
        errors.deliverables = `Each deliverable must be 1-${MAX_ASSIGNMENT_DELIVERABLE_LENGTH} characters.`;
      }
    }
  }

  if (edits.totalBudget !== undefined) {
    if (
      typeof edits.totalBudget !== 'number' ||
      !Number.isFinite(edits.totalBudget) ||
      edits.totalBudget < 0
    ) {
      errors.totalBudget = 'Budget must be a non-negative number.';
    }
  }

  if (edits.clientEmail !== undefined) {
    const cleanEmail = typeof edits.clientEmail === 'string' ? edits.clientEmail.trim() : '';
    if (cleanEmail.length > 0 && !SIMPLE_EMAIL_REGEX.test(cleanEmail)) {
      errors.clientEmail = 'Enter a valid client email address.';
    }
  }

  if (edits.assignedMemberIds !== undefined) {
    if (edits.assignedMemberIds.length > MAX_ASSIGNMENT_TEAM_MEMBERS) {
      errors.assignedMemberIds = `Maximum ${MAX_ASSIGNMENT_TEAM_MEMBERS} team members allowed.`;
    }
  }

  return errors;
}

export function hasAssignmentEditErrors(errors: AssignmentValidationErrors): boolean {
  return Object.values(errors).some(Boolean);
}

/**
 * Purely merges edited assignment properties onto an existing Assignment without mutating it,
 * dropping unknown extra fields, or altering subTasks, comments, milestones, or deliverable submissions.
 */
export function applyAssignmentEdit<T extends Assignment>(
  existing: T,
  edits: Partial<AssignmentEditInput>
): T {
  const nextBrief = {
    ...existing.sanitizedBrief,
    ...(edits.title !== undefined ? { title: edits.title.trim() } : {}),
    ...(edits.scope !== undefined ? { scope: edits.scope.trim() } : {}),
    ...(edits.deadline !== undefined ? { deadline: edits.deadline.trim() } : {}),
    ...(edits.deliverables !== undefined
      ? { deliverables: edits.deliverables.map((d) => d.trim()).filter(Boolean).slice(0, MAX_ASSIGNMENT_DELIVERABLES) }
      : {}),
  };

  const nextLeaderId =
    edits.assignedLeaderId !== undefined
      ? edits.assignedLeaderId
      : existing.assignedLeaderId;

  let nextLeaderName = existing.assignedLeaderName;
  if (edits.assignedLeaderName !== undefined) {
    nextLeaderName = edits.assignedLeaderName.trim() || 'Direct Management';
  } else if (edits.assignedLeaderId !== undefined && !edits.assignedLeaderId) {
    nextLeaderName = 'Direct Management';
  }

  const rawMembers =
    edits.assignedMemberIds !== undefined
      ? edits.assignedMemberIds
      : existing.assignedMemberIds || [];

  const dedupedMembers: string[] = [];
  const seen = new Set<string>();
  for (const memberId of rawMembers) {
    if (!memberId || (nextLeaderId && memberId === nextLeaderId) || seen.has(memberId)) {
      continue;
    }
    seen.add(memberId);
    dedupedMembers.push(memberId);
    if (dedupedMembers.length >= MAX_ASSIGNMENT_TEAM_MEMBERS) break;
  }

  return {
    ...existing,
    squad: edits.squad !== undefined ? edits.squad : existing.squad,
    assignedLeaderId: nextLeaderId,
    assignedLeaderName: nextLeaderName,
    assignedMemberIds: dedupedMembers,
    sanitizedBrief: nextBrief,
    ...(edits.clientName !== undefined ? { clientName: edits.clientName.trim() } : {}),
    ...(edits.clientCompany !== undefined ? { clientCompany: edits.clientCompany.trim() } : {}),
    ...(edits.clientEmail !== undefined ? { clientEmail: edits.clientEmail.trim() } : {}),
    ...(edits.totalBudget !== undefined ? { totalBudget: edits.totalBudget } : {}),
  };
}
