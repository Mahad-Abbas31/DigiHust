import { User, UserStatus } from '../../../types';
import { StatusTone } from './StatusText';

export const HIERARCHY_TIER_LABELS = [
  'CEO',
  'Management',
  'Group Leaders',
  'Specialists',
  'Freelancers',
  'Members',
  'Interns',
] as const;

/**
 * Group strictly by the user's real role / roleTier fields (never guess from job title).
 */
export function getHierarchyBucket(user: User): number {
  if (user.roleTier === 'ceo' || user.isCeoMaster === true) {
    return 0;
  }
  if (user.roleTier === 'manager' || user.role === 'management') {
    return 1;
  }
  if (user.roleTier === 'group_leader' || user.role === 'group_leader') {
    return 2;
  }
  if (user.roleTier === 'specialist') {
    return 3;
  }
  if (user.role === 'freelancer') {
    return 4;
  }
  if (user.roleTier === 'intern' || user.role === 'intern') {
    return 6;
  }
  return 5; // Members
}

export function getDisplayRoleLabel(user: User): string {
  const bucket = getHierarchyBucket(user);
  if (bucket === 0) return 'CEO';
  if (bucket === 1) return 'Management';
  if (bucket === 2) return 'Group Leader';
  if (bucket === 3) return 'Specialist';
  if (bucket === 4) return 'Freelancer';
  if (bucket === 6) return 'Intern';
  return 'Member';
}

export function getUserStatusDisplay(status: UserStatus): {
  label: string;
  tone: StatusTone;
} {
  switch (status) {
    case 'active':
      return { label: 'Active', tone: 'active' };
    case 'on_leave':
      return { label: 'On Leave', tone: 'locked' };
    case 'suspended':
      return { label: 'Suspended', tone: 'danger' };
    case 'pending_onboarding':
      return { label: 'Pending', tone: 'accent' };
    case 'inactive':
    default:
      return { label: 'Inactive', tone: 'muted' };
  }
}

export function sortUsersByHierarchy(users: User[], pinnedIds: string[]): User[] {
  return [...users].sort((a, b) => {
    const bucketA = getHierarchyBucket(a);
    const bucketB = getHierarchyBucket(b);
    if (bucketA !== bucketB) return bucketA - bucketB;

    const aPinnedIdx = pinnedIds.indexOf(a.id);
    const bPinnedIdx = pinnedIds.indexOf(b.id);
    if (aPinnedIdx !== -1 && bPinnedIdx === -1) return -1;
    if (aPinnedIdx === -1 && bPinnedIdx !== -1) return 1;
    if (aPinnedIdx !== -1 && bPinnedIdx !== -1) return aPinnedIdx - bPinnedIdx;

    return (a.name || '').localeCompare(b.name || '');
  });
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatJoinedDate(iso?: string | null): string {
  if (!iso) return '10 Jun 2024';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  const day = String(d.getUTCDate()).padStart(2, '0');
  const month = MONTHS[d.getUTCMonth()];
  const year = d.getUTCFullYear();
  return `${day} ${month} ${year}`;
}
