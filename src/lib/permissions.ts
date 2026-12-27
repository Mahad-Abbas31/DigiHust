import { User, UserRoleTier, Assignment, SanitizedBrief } from '../types';
import { getMemberFilterCategory } from './assignmentFilters';

export function getUserRoleTier(user?: User | null): UserRoleTier {
  if (!user) return 'member';
  if (user.roleTier) return user.roleTier;
  // Fallback map from legacy role
  if (user.role === 'management') {
    if (user.title?.toLowerCase().includes('ceo') || user.title?.toLowerCase().includes('founder') || user.isCeoMaster) {
      return 'ceo';
    }
    return 'manager';
  }
  if (user.role === 'group_leader') return 'group_leader';
  if (user.role === 'intern') return 'intern';
  return 'member';
}

export const PERMISSIONS = {
  // Executive Root Master Governance (CEO & Management)
  isCeoMaster: (user?: User | null) => user?.roleTier === 'ceo' || user?.isCeoMaster === true,
  canDistributeRoles: (tier: UserRoleTier) => tier === 'ceo' || tier === 'manager',
  canReassignSquad: (tier: UserRoleTier) => tier === 'ceo' || tier === 'manager',
  canManageManagers: (tier: UserRoleTier) => tier === 'ceo',
  canViewAuditLogs: (tier: UserRoleTier) => tier === 'ceo' || tier === 'manager',
  canManageSplitConfig: (tier: UserRoleTier) => tier === 'ceo',
  canViewCompanyFinancialOverview: (tier: UserRoleTier) => tier === 'ceo',
  canResetAnyPassword: (tier: UserRoleTier) => tier === 'ceo' || tier === 'manager',
  canCreateUserAccount: (tier: UserRoleTier) => tier === 'ceo' || tier === 'manager',
  canDeleteUserAccount: (tier: UserRoleTier) => tier === 'ceo' || tier === 'manager',

  // Live Website CMS: management only (same check as PortalDashboard.tsx isManagement)
  canEditWebsiteContent: (tier: UserRoleTier, user?: User | null) =>
    tier === 'ceo' || tier === 'manager' || user?.role === 'management',
  canPublishLiveChanges: (tier: UserRoleTier, user?: User | null) =>
    tier === 'ceo' || tier === 'manager' || user?.role === 'management',

  // Client Records & Data Isolation (Strict Privacy Wall)
  canViewFullClientRecord: (tier: UserRoleTier) => tier === 'ceo' || tier === 'manager',
  canViewClientBudget: (tier: UserRoleTier) => tier === 'ceo' || tier === 'manager',
  canViewClientContact: (tier: UserRoleTier) => tier === 'ceo' || tier === 'manager',
  
  // Assignments & Task Delegation
  canCreateAssignment: (tier: UserRoleTier) => tier === 'ceo' || tier === 'manager',
  canManageProjectSubtasks: (tier: UserRoleTier, isAssignedLeader: boolean) => 
    tier === 'ceo' || tier === 'manager' || (tier === 'group_leader' && isAssignedLeader),
  canTickAssignmentChecklist: (
    tier: UserRoleTier,
    user: Pick<User, 'id' | 'role' | 'isCeoMaster'> | null | undefined,
    assignment: Pick<Assignment, 'assignedLeaderId' | 'assignedMemberIds'> | null | undefined
  ) => {
    if (!user || !assignment) return false;
    if (tier === 'ceo' || tier === 'manager' || user.role === 'management' || user.isCeoMaster === true) {
      return true;
    }
    if (assignment.assignedLeaderId === user.id) {
      return true;
    }
    return Array.isArray(assignment.assignedMemberIds) && assignment.assignedMemberIds.includes(user.id);
  },
  
  // People & Roster
  canViewAllPeople: (tier: UserRoleTier) => tier === 'ceo' || tier === 'manager',
  canManagePeople: (tier: UserRoleTier) => tier === 'ceo' || tier === 'manager',
  canViewSquadRoster: (tier: UserRoleTier) => tier === 'ceo' || tier === 'manager' || tier === 'group_leader',
  canImportMembers: (tier: UserRoleTier) => tier === 'ceo',
  canSendCredentials: (tier: UserRoleTier) => tier === 'ceo',
  canReviewApplicants: (tier: UserRoleTier) => tier === 'ceo' || tier === 'manager',
  
  // Announcements
  canPostGlobalAnnouncement: (tier: UserRoleTier) => tier === 'ceo' || tier === 'manager',
  canPostGroupAnnouncement: (tier: UserRoleTier, userGroupId?: string, targetGroupId?: string) => 
    tier === 'ceo' || tier === 'manager' || (tier === 'group_leader' && userGroupId === targetGroupId),
  
  // Financials & Payouts
  canViewAllPayouts: (tier: UserRoleTier) => tier === 'ceo' || tier === 'manager',
  canReleasePayouts: (tier: UserRoleTier) => tier === 'ceo',
  
  // Intern Tasks
  canViewInternTasks: (tier: UserRoleTier, user?: Pick<User, 'role' | 'roleTier'> | null) =>
    tier === 'ceo' || tier === 'manager' || tier === 'group_leader' || getMemberFilterCategory(user) === 'intern',
  canManageInternTasks: (tier: UserRoleTier) =>
    tier === 'ceo' || tier === 'manager' || tier === 'group_leader',

  // Digital Certificates & Credentials
  canIssueCertificate: (tier: UserRoleTier) => tier === 'ceo' || tier === 'manager',
  canRevokeCertificate: (tier: UserRoleTier) => tier === 'ceo',
};

/**
 * Route protection validator
 */
export function canAccessPortalRoute(tier: UserRoleTier, route: string, user?: User): boolean {
  if (tier === 'ceo') return true;

  if (route.startsWith('/portal/cms')) {
    return PERMISSIONS.canEditWebsiteContent(tier, user);
  }
  if (route.startsWith('/portal/settings')) {
    return false;
  }
  if (route.startsWith('/portal/certificates')) {
    return true;
  }
  if (route.startsWith('/portal/intern-tasks')) {
    return PERMISSIONS.canViewInternTasks(tier, user);
  }
  if (route.startsWith('/portal/roster')) {
    return tier !== 'member';
  }

  return true;
}

/**
 * Strips client confidential information (contact, budget, contract terms)
 * and returns only the clean sanitized brief for Leaders and Members.
 */
export function sanitizeAssignmentForUser(assignment: Assignment, user: User): Assignment {
  const tier = getUserRoleTier(user);

  if (tier === 'ceo' || tier === 'manager') {
    return assignment; // Full record
  }

  // Return sanitized record without client details
  return {
    ...assignment,
    clientName: undefined,
    clientEmail: undefined,
    clientCompany: undefined,
    totalBudget: undefined,
    totalBudgetCurrency: undefined,
  };
}
