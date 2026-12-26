import type { Assignment, Certificate, User } from '../types';
import { getPickerRoleLabel } from './assignmentEditHelpers';
import { formatAssignmentStatusLabel } from './assignmentCardMeta';

export type AssigneeRoleFilter = 'all' | 'specialists' | 'interns';

export interface AssignmentAssigneeFilter {
  roleFilter: AssigneeRoleFilter;
  personId: string;
}

export const ASSIGNEE_FILTER_OPTIONS = [
  { value: 'all', label: 'All' },
  { value: 'specialists', label: 'Specialists' },
  { value: 'interns', label: 'Interns' },
] as const;

export interface AssignedPersonOption {
  id: string;
  name: string;
  roleLabel: string;
}

/**
 * Classifies a user as a specialist-bucket member or intern-bucket member for filter pills.
 * - Interns: roleTier === 'intern' or role === 'intern'
 * - Specialists: roleTier === 'specialist' or role === 'freelancer' (and not intern)
 */
export function getMemberFilterCategory(
  user: Pick<User, 'role' | 'roleTier'> | null | undefined
): 'specialist' | 'intern' | 'other' {
  if (!user) return 'other';
  if (user.roleTier === 'intern' || user.role === 'intern') {
    return 'intern';
  }
  if (user.roleTier === 'specialist' || user.role === 'freelancer') {
    return 'specialist';
  }
  return 'other';
}

/**
 * Shared filter predicate used by both the Assignments page and the Sprints view.
 * - Role pills inspect assignedMemberIds only (lead-only assignments appear under 'all').
 * - Mixed teams containing both a specialist/freelancer and an intern match both pills.
 * - personId matches either assignedLeaderId or any entry in assignedMemberIds.
 */
export function assignmentMatchesAssigneeFilter(
  assignment: Pick<Assignment, 'assignedLeaderId' | 'assignedMemberIds'>,
  filter: AssignmentAssigneeFilter,
  usersById: ReadonlyMap<string, Pick<User, 'role' | 'roleTier'>>
): boolean {
  const memberIds = Array.isArray(assignment.assignedMemberIds)
    ? assignment.assignedMemberIds
    : [];

  if (filter.roleFilter === 'specialists') {
    const hasSpecialist = memberIds.some(
      (id) => getMemberFilterCategory(usersById.get(id)) === 'specialist'
    );
    if (!hasSpecialist) return false;
  } else if (filter.roleFilter === 'interns') {
    const hasIntern = memberIds.some(
      (id) => getMemberFilterCategory(usersById.get(id)) === 'intern'
    );
    if (!hasIntern) return false;
  }

  const targetPerson = filter.personId.trim();
  if (targetPerson) {
    if (!isUserAssignedToAssignment(targetPerson, assignment)) return false;
  }

  return true;
}

export function isUserAssignedToAssignment(
  userId: string,
  assignment: Pick<Assignment, 'assignedLeaderId' | 'assignedMemberIds'> & {
    assigned_to_user_id?: string;
  }
): boolean {
  if (!userId || !assignment) return false;
  if (assignment.assignedLeaderId === userId) return true;
  if (assignment.assigned_to_user_id === userId) return true;
  const memberIds = Array.isArray(assignment.assignedMemberIds)
    ? assignment.assignedMemberIds
    : [];
  return memberIds.includes(userId);
}

/**
 * Returns all assignments where the user is assigned as lead, team member, or assignee.
 */
export function getUserAssignments(
  userId: string,
  assignments: readonly Assignment[] | null | undefined
): Assignment[] {
  if (!userId || !Array.isArray(assignments)) return [];
  return assignments.filter((asgn) => isUserAssignedToAssignment(userId, asgn));
}

export interface UserAssignmentCounts {
  total: number;
  active: number;
  completed: number;
}

/**
 * Computes real total, active, and completed assignment counts for a member.
 */
export function getUserAssignmentCounts(
  userId: string,
  assignments: readonly Assignment[] | null | undefined
): UserAssignmentCounts {
  const matched = getUserAssignments(userId, assignments);
  let completed = 0;
  for (const asgn of matched) {
    if (asgn.status === 'completed' || asgn.status === 'paid') {
      completed += 1;
    }
  }
  return {
    total: matched.length,
    active: matched.length - completed,
    completed,
  };
}

export interface UserActivityEvent {
  id: string;
  timestamp: string;
  label: string;
  kind: 'assignment' | 'step' | 'certificate';
}

/**
 * Builds chronological activity events (assignments, completed steps, released certificates)
 * sorted newest-first and capped at `limit` (default 50).
 */
export function buildUserActivityHistory(
  userId: string,
  assignments: readonly Assignment[] | null | undefined,
  certificates: readonly Certificate[] | null | undefined,
  limit = 50
): UserActivityEvent[] {
  if (!userId) return [];
  const events: UserActivityEvent[] = [];

  for (const asgn of getUserAssignments(userId, assignments)) {
    const title = asgn.sanitizedBrief?.title || 'Untitled assignment';
    if (asgn.createdAt) {
      events.push({
        id: `asgn-${asgn.id}`,
        timestamp: asgn.createdAt,
        label: `Assigned to ${title}`,
        kind: 'assignment',
      });
    }

    const subTasks = Array.isArray(asgn.subTasks) ? asgn.subTasks : [];
    for (const step of subTasks) {
      if (
        step &&
        step.status === 'completed' &&
        step.completedAt &&
        (step.completedByUserId === userId || step.assignedMemberId === userId)
      ) {
        events.push({
          id: `step-${asgn.id}-${step.id}`,
          timestamp: step.completedAt,
          label: `Completed step "${step.title}" in ${title}`,
          kind: 'step',
        });
      }
    }
  }

  if (Array.isArray(certificates)) {
    for (const cert of certificates) {
      if (!cert || cert.memberId !== userId || cert.isLocked) continue;
      const ts = cert.releasedAt || cert.issuedDate;
      if (!ts) continue;
      const certTitle = cert.documentTitle || cert.title || cert.type.replace(/_/g, ' ');
      events.push({
        id: `cert-${cert.id}`,
        timestamp: ts,
        label: `Certificate released: ${certTitle}`,
        kind: 'certificate',
      });
    }
  }

  events.sort((a, b) => {
    const msA = Date.parse(a.timestamp);
    const msB = Date.parse(b.timestamp);
    return (Number.isFinite(msB) ? msB : 0) - (Number.isFinite(msA) ? msA : 0);
  });

  return limit > 0 ? events.slice(0, limit) : events;
}

/**
 * Collects unique people who appear as lead or member on at least one assignment,
 * formatted with name and role label, sorted alphabetically.
 */
export function getAssignedPeopleOptions(
  assignments: readonly Pick<Assignment, 'assignedLeaderId' | 'assignedMemberIds'>[],
  usersById: ReadonlyMap<string, Pick<User, 'id' | 'name' | 'role' | 'roleTier'>>
): AssignedPersonOption[] {
  const seenIds = new Set<string>();
  const options: AssignedPersonOption[] = [];

  for (const asgn of assignments) {
    if (!asgn) continue;
    const ids = [
      asgn.assignedLeaderId,
      ...(Array.isArray(asgn.assignedMemberIds) ? asgn.assignedMemberIds : []),
    ];
    for (const id of ids) {
      if (!id || seenIds.has(id)) continue;
      seenIds.add(id);
      const user = usersById.get(id);
      if (!user) continue;
      options.push({
        id: user.id,
        name: user.name,
        roleLabel: getPickerRoleLabel(user),
      });
    }
  }

  options.sort((a, b) => a.name.localeCompare(b.name));
  return options;
}
