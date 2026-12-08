import { User, UserRoleTier } from '../types';

export const PREVIEW_STORAGE_KEY = 'digihust_portal_preview_role';

/**
 * Temporary UI-preview accounts are enabled in local dev / localhost only
 * so production deployments never expose one-click privileged access.
 */
export function isLocalPreviewAllowed(): boolean {
  return import.meta.env.DEV && import.meta.env.VITE_ENABLE_LOCAL_PREVIEW === 'true';
}

export function isPreviewReadOnlySession(): boolean {
  if (!isLocalPreviewAllowed() || typeof window === 'undefined') return false;
  try {
    return Boolean(window.sessionStorage.getItem(PREVIEW_STORAGE_KEY));
  } catch {
    return false;
  }
}

export interface PreviewRoleOption {
  tier: UserRoleTier;
  label: string;
  shortLabel: string;
  description: string;
  user: User;
}

const AVATAR_BASE = 'https://ui-avatars.com/api/?background=1F7A8C&color=fff&size=128&name=';

export const PREVIEW_ROLE_OPTIONS: PreviewRoleOption[] = [
  {
    tier: 'ceo',
    label: 'CEO (Root Master)',
    shortLabel: 'CEO',
    description: 'Full executive governance, financials, CMS, roster & approvals',
    user: {
      id: 'preview-ceo',
      memberId: 'PREVIEW-CEO',
      name: 'Mahad Abbas (Preview)',
      email: 'preview-ceo@digihust.local',
      phone: '+92 300 0000001',
      avatarUrl: `${AVATAR_BASE}Mahad+Abbas`,
      role: 'management',
      roleTier: 'ceo',
      isCeoMaster: true,
      groupId: 'tech',
      title: 'Founder & CEO (UI Preview)',
      bio: 'Temporary read-only preview account for reviewing the CEO portal UI.',
      specialties: ['Executive Strategy', 'Global Delivery Governance'],
      completedProjectsCount: 12,
      totalEarnings: 0,
      rating: 5,
      digiskillBatch: 'Founding Member',
      status: 'active',
      joinYear: 2024,
      onTimeDeliveryPct: 100,
      csatScore: 5,
      forcePasswordChange: false,
      notes: [],
      statusHistory: [],
      documents: [],
    },
  },
  {
    tier: 'manager',
    label: 'Manager',
    shortLabel: 'Manager',
    description: 'Operations, leads, roster, CMS & applicant pipeline (non-CEO)',
    user: {
      id: 'preview-manager',
      memberId: 'PREVIEW-MGR',
      name: 'Operations Manager (Preview)',
      email: 'preview-manager@digihust.local',
      phone: '+92 300 0000002',
      avatarUrl: `${AVATAR_BASE}Ops+Manager`,
      role: 'management',
      roleTier: 'manager',
      isCeoMaster: false,
      groupId: 'tech',
      title: 'Operations Manager (UI Preview)',
      bio: 'Temporary read-only preview account for reviewing the Manager portal UI.',
      specialties: ['Operations', 'Client Intake', 'Delivery'],
      completedProjectsCount: 8,
      totalEarnings: 0,
      rating: 4.9,
      digiskillBatch: 'Core Ops',
      status: 'active',
      joinYear: 2025,
      onTimeDeliveryPct: 98,
      csatScore: 4.9,
      forcePasswordChange: false,
      notes: [],
      statusHistory: [],
      documents: [],
    },
  },
  {
    tier: 'group_leader',
    label: 'Group Leader',
    shortLabel: 'Group Leader',
    description: 'Squad roster, sprint subtasks & group announcements',
    user: {
      id: 'preview-leader',
      memberId: 'PREVIEW-LEAD',
      name: 'Squad Leader (Preview)',
      email: 'preview-leader@digihust.local',
      phone: '+92 300 0000003',
      avatarUrl: `${AVATAR_BASE}Squad+Leader`,
      role: 'group_leader',
      roleTier: 'group_leader',
      isCeoMaster: false,
      groupId: 'tech',
      title: 'Tech Squad Leader (UI Preview)',
      bio: 'Temporary read-only preview account for reviewing the Group Leader portal UI.',
      specialties: ['Architecture', 'Sprint Delivery'],
      completedProjectsCount: 6,
      totalEarnings: 0,
      rating: 4.8,
      digiskillBatch: 'Batch 15',
      status: 'active',
      joinYear: 2025,
      onTimeDeliveryPct: 96,
      csatScore: 4.8,
      forcePasswordChange: false,
      notes: [],
      statusHistory: [],
      documents: [],
    },
  },
  {
    tier: 'specialist',
    label: 'Specialist',
    shortLabel: 'Specialist',
    description: 'Senior specialist tasks, sprints, squad & documents view',
    user: {
      id: 'preview-specialist',
      memberId: 'PREVIEW-SPEC',
      name: 'Senior Specialist (Preview)',
      email: 'preview-specialist@digihust.local',
      phone: '+92 300 0000004',
      avatarUrl: `${AVATAR_BASE}Senior+Specialist`,
      role: 'freelancer',
      roleTier: 'specialist',
      isCeoMaster: false,
      groupId: 'tech',
      title: 'Senior Full-Stack Specialist (UI Preview)',
      bio: 'Temporary read-only preview account for reviewing the Specialist portal UI.',
      specialties: ['React', 'TypeScript', 'UI Systems'],
      completedProjectsCount: 5,
      totalEarnings: 0,
      rating: 4.9,
      digiskillBatch: 'Batch 16',
      status: 'active',
      joinYear: 2025,
      onTimeDeliveryPct: 97,
      csatScore: 4.9,
      forcePasswordChange: false,
      notes: [],
      statusHistory: [],
      documents: [],
    },
  },
  {
    tier: 'member',
    label: 'Member',
    shortLabel: 'Member',
    description: 'Standard member sprints, tasks, squad & credentials view',
    user: {
      id: 'preview-member',
      memberId: 'PREVIEW-MEM',
      name: 'Core Member (Preview)',
      email: 'preview-member@digihust.local',
      phone: '+92 300 0000005',
      avatarUrl: `${AVATAR_BASE}Core+Member`,
      role: 'member',
      roleTier: 'member',
      isCeoMaster: false,
      groupId: 'tech',
      title: 'Product Engineer (UI Preview)',
      bio: 'Temporary read-only preview account for reviewing the Member portal UI.',
      specialties: ['Frontend', 'Design Systems'],
      completedProjectsCount: 3,
      totalEarnings: 0,
      rating: 4.8,
      digiskillBatch: 'Batch 17',
      status: 'active',
      joinYear: 2026,
      onTimeDeliveryPct: 95,
      csatScore: 4.8,
      forcePasswordChange: false,
      notes: [],
      statusHistory: [],
      documents: [],
    },
  },
  {
    tier: 'intern',
    label: 'Intern',
    shortLabel: 'Intern',
    description: 'Intern specialist workspace, tasks & learning credentials',
    user: {
      id: 'preview-intern',
      memberId: 'PREVIEW-INT',
      name: 'Engineering Intern (Preview)',
      email: 'preview-intern@digihust.local',
      phone: '+92 300 0000006',
      avatarUrl: `${AVATAR_BASE}Engineering+Intern`,
      role: 'intern',
      roleTier: 'intern',
      isCeoMaster: false,
      groupId: 'tech',
      title: 'Engineering Intern (UI Preview)',
      bio: 'Temporary read-only preview account for reviewing the Intern portal UI.',
      specialties: ['React', 'Tailwind CSS'],
      completedProjectsCount: 1,
      totalEarnings: 0,
      rating: 4.7,
      digiskillBatch: 'Batch 18',
      status: 'active',
      joinYear: 2026,
      onTimeDeliveryPct: 94,
      csatScore: 4.7,
      forcePasswordChange: false,
      notes: [],
      statusHistory: [],
      documents: [],
    },
  },
];

export function getPreviewUserByTier(tier: UserRoleTier): User | null {
  return PREVIEW_ROLE_OPTIONS.find((opt) => opt.tier === tier)?.user || null;
}
