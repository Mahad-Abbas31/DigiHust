import type { Assignment, User } from '../types';
import { getPickerRoleLabel } from './assignmentEditHelpers';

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
    const isLead = assignment.assignedLeaderId === targetPerson;
    const isMember = memberIds.includes(targetPerson);
    if (!isLead && !isMember) return false;
  }

  return true;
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
