import type { User, UserRoleTier } from '../types';

export type PortalDashboardTabId =
  | 'overview'
  | 'inquiries'
  | 'directory'
  | 'leads'
  | 'squads'
  | 'analytics'
  | 'sprints'
  | 'migration';

export interface ResolvedPortalTab {
  tab: PortalDashboardTabId;
  title: string;
  shouldReplaceUrl: boolean;
}

const MANAGEMENT_TAB_TITLES: Record<PortalDashboardTabId, string> = {
  overview: 'Overview',
  inquiries: 'Inquiries & Sprints',
  directory: 'Directory',
  leads: 'Client Inquiries',
  squads: 'Squad Matrix',
  analytics: 'Analytics & SLA',
  sprints: 'Active Sprints',
  migration: 'Settings',
};

export function isPortalManagementRole(
  tierOrRole?: UserRoleTier | User['role'] | null,
  user?: Pick<User, 'role' | 'roleTier' | 'isCeoMaster'> | null
): boolean {
  if (
    tierOrRole === 'ceo' ||
    tierOrRole === 'manager' ||
    tierOrRole === 'management'
  ) {
    return true;
  }
  if (user) {
    return (
      user.role === 'management' ||
      user.roleTier === 'ceo' ||
      user.roleTier === 'manager' ||
      user.isCeoMaster === true
    );
  }
  return false;
}

/**
 * Single source of truth mapping a dashboard ?tab= query value and caller role/tier
 * to both the rendered PortalDashboard panel and the PortalLayout topbar title.
 */
export function resolvePortalTab(
  rawTab: string | null | undefined,
  tierOrRole?: UserRoleTier | User['role'] | null,
  user?: Pick<User, 'role' | 'roleTier' | 'isCeoMaster'> | null
): ResolvedPortalTab {
  const cleanTab = typeof rawTab === 'string' ? rawTab.trim() : '';
  const hasTabParam = cleanTab.length > 0;
  const canManage = isPortalManagementRole(tierOrRole, user);

  if (!canManage) {
    return {
      tab: 'overview',
      title: 'Overview',
      shouldReplaceUrl: hasTabParam,
    };
  }

  if (!hasTabParam) {
    return {
      tab: 'overview',
      title: MANAGEMENT_TAB_TITLES.overview,
      shouldReplaceUrl: false,
    };
  }

  if (
    cleanTab === 'inquiries' ||
    cleanTab === 'directory' ||
    cleanTab === 'leads' ||
    cleanTab === 'squads' ||
    cleanTab === 'analytics' ||
    cleanTab === 'sprints' ||
    cleanTab === 'migration'
  ) {
    return {
      tab: cleanTab,
      title: MANAGEMENT_TAB_TITLES[cleanTab],
      shouldReplaceUrl: false,
    };
  }

  // Removed (?tab=applicants), explicit 'overview', or unknown tab ids resolve cleanly to Overview.
  return {
    tab: 'overview',
    title: MANAGEMENT_TAB_TITLES.overview,
    shouldReplaceUrl: true,
  };
}

/**
 * Shared topbar title resolver used by PortalLayout across both standalone portal
 * routes and /portal/dashboard tabs.
 */
export function resolvePortalPageTitle(
  pathname: string,
  search: string,
  tierOrRole?: UserRoleTier | User['role'] | null,
  user?: Pick<User, 'role' | 'roleTier' | 'isCeoMaster'> | null
): string {
  const tabParam = new URLSearchParams(search).get('tab');

  if (pathname === '/portal/assignments') return 'Assignments';
  if (pathname === '/portal/intern-tasks') return 'Intern tasks';
  if (pathname === '/portal/announcements') return 'Announcements';
  if (['/portal/roster', '/portal/people', '/portal/directory'].includes(pathname)) {
    return 'Directory';
  }
  if (pathname === '/portal/certificates') return 'Credentials';
  if (pathname === '/portal/cms') return 'Site CMS';
  if (pathname === '/portal/migration' || tabParam === 'migration') {
    return isPortalManagementRole(tierOrRole, user) ? 'Settings' : 'Overview';
  }

  return resolvePortalTab(tabParam, tierOrRole, user).title;
}
