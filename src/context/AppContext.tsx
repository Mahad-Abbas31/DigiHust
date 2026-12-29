import React, { createContext, useContext, useState, useEffect, ReactNode, useCallback, useMemo, useRef } from 'react';
import {
  User, UserNote, UserNoteKind, InternTask, InternTaskStep, Group, Lead, Project, Payout, Applicant, GlobalAdminSettings, PipelineStage,
  Deliverable, Comment, ProjectAssignment, GroupId, UserRole, UserRoleTier, UserStatus,
  SplitOverride, Assignment, SubTask, Milestone, Certificate, CertificateType, CertificateStatus,
  CertificateTemplate, Announcement, AnnouncementScope, SiteContent, SecurityAuditLog,
  SiteCaseStudy, SiteTestimonial, SiteServiceItem, SitePackage, SiteTeamMember, SiteFAQ, SiteValueProp, SiteBlogPost
} from '../types';
import {
  INITIAL_GROUPS, INITIAL_USERS, INITIAL_LEADS, INITIAL_PROJECTS, INITIAL_PAYOUTS,
  INITIAL_APPLICANTS, INITIAL_SETTINGS, INITIAL_ASSIGNMENTS, INITIAL_CERTIFICATES,
  INITIAL_ANNOUNCEMENTS, DEFAULT_SITE_CONTENT, INITIAL_AUDIT_LOGS, DEFAULT_CASE_STUDIES
} from '../services/mockData';
import { getNextMemberId, syncIdCounter } from '../lib/memberIdGenerator';
import { getUserRoleTier, PERMISSIONS } from '../lib/permissions';
import { dbService, setDbPreviewReadOnly, type SaveSiteContentResult } from '../lib/dbService';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { realtimeSync } from '../lib/realtimeSync';
import { isPreviewReadOnlySession } from '../lib/previewAccounts';
import { validatePassword, GENERIC_RESET_MESSAGE, requestSupabasePasswordReset } from '../lib/passwordPolicy';
import { validateMemberEmail } from '../lib/memberEmail';
import type { BulkCreateMemberRowResult } from '../lib/adminMemberService';
import { createDebouncedStorageWriter } from '../lib/debouncedStorage';
import { isInternUser } from '../lib/internTasks';
import { PUBLIC_LEAD_ASSIGNED_TO, SESSION_INACTIVITY_TIMEOUT_MS } from '../config/siteConfig';
import { clearSensitiveBrowserStorage, scrubLegacySensitiveStorage } from '../lib/sessionStorageCleanup';
import { toggleStep } from '../lib/checklistProgress';
import { applyAssignmentEdit, type AssignmentEditInput } from '../lib/assignmentEditHelpers';
import type {
  ConvertLeadSubmitPayload,
  ConvertLeadSubmitResult,
} from '../components/portal/ConvertLeadToSprintModal';
import { createInactivityTimer } from '../lib/inactivityTimer';
import {
  PREVIEW_STORAGE_KEY,
  getPreviewUserByTier,
  isLocalPreviewAllowed,
} from '../lib/previewAccounts';
import { ToastContainer, ToastMessage } from '../components/common/ToastContainer';

interface AppContextType {
  // Auth & Session
  isAuthenticated: boolean;
  authLoading: boolean;
  authError: string | null;
  isPreviewMode: boolean;
  currentUser: User | null;
  currentTier: UserRoleTier;
  users: User[];
  groups: Group[];
  leads: Lead[];
  projects: Project[];
  assignments: Assignment[];
  certificates: Certificate[];
  announcements: Announcement[];
  payouts: Payout[];
  applicants: Applicant[];
  settings: GlobalAdminSettings;
  siteContent: SiteContent;
  auditLogs: SecurityAuditLog[];

  // Cloud sync state (LOGIC-009)
  cloudSyncStatus: CloudSyncStatus;
  cmsReady: boolean;
  retryCloudSync: () => void;

  // Real Auth Actions (Supabase Auth)
  loginWithEmail: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  enterPreviewRole: (tier: UserRoleTier) => void;
  exitPreviewMode: () => void;
  logout: () => Promise<void>;
  changePassword: (newPassword: string) => Promise<{ success: boolean; error?: string }>;
  requestPasswordReset: (email: string) => Promise<{ success: boolean; message: string }>;

  // Master CEO User & Security Governance Actions
  createUserAccount: (
    userData: Omit<User, 'id' | 'completedProjectsCount' | 'totalEarnings' | 'rating' | 'statusHistory' | 'notes' | 'documents'>
  ) => Promise<{ success: boolean; newUser?: User; error?: string }>;
  deleteUserAccount: (targetUserId: string, reason?: string) => { success: boolean; error?: string };
  resetUserPasswordByCeo: (targetUserId: string) => Promise<{ success: boolean; error?: string }>;
  toggleUserAccountStatus: (targetUserId: string, reason: string) => { success: boolean; error?: string };
  updateUserRoleWithAuth: (targetUserId: string, newRoleTier: UserRoleTier, reason: string) => { success: boolean; error?: string };
  updateUserSquadWithAuth: (targetUserId: string, newGroupId?: GroupId) => { success: boolean; error?: string };
  setDelegatedPermissions: (targetUserId: string, permissions: string[]) => { success: boolean; error?: string };

  // Pipeline & Project Actions
  submitLead: (leadData: Omit<Lead, 'id' | 'createdAt' | 'status' | 'submittedByUserId' | 'submittedByUserName'>) => Promise<{ success: boolean; error?: string }>;
  updateLeadStatus: (leadId: string, newStatus: PipelineStage) => Promise<{ success: boolean; error?: string }>;
  deleteLead: (leadId: string) => Promise<{ success: boolean; error?: string }>;
  reviewLeadToProject: (
    leadId: string,
    groupId: GroupId,
    assignedLeaderId: string,
    totalValue: number,
    externalFee: number,
    isLeadGenIndependent: boolean,
    leadGenUserPct: number,
    splitMgmtPct: number,
    splitLeaderPct: number,
    splitFreelancerPct: number
  ) => Promise<{ success: boolean; error?: string }>;
  convertLeadToSprint: (
    leadId: string,
    payload: ConvertLeadSubmitPayload
  ) => Promise<ConvertLeadSubmitResult>;
  assignProjectTeam: (projectId: string, assignments: ProjectAssignment[]) => Promise<{ success: boolean; error?: string }>;
  updateProjectStatus: (projectId: string, newStatus: PipelineStage) => Promise<{ success: boolean; error?: string }>;
  deleteProject: (projectId: string) => Promise<{ success: boolean; error?: string }>;
  addDeliverable: (projectId: string, title: string, linkUrl?: string, notes?: string) => Promise<{ success: boolean; error?: string }>;
  addComment: (projectId: string, text: string) => void;
  releaseProjectPayout: (projectId: string) => void;

  // Assignment Workspace Actions
  createAssignment: (
    assignmentData: Omit<Assignment, 'id' | 'createdAt' | 'subTasks' | 'milestones' | 'deliverables' | 'comments'> & {
      subTasks?: SubTask[];
    }
  ) => Promise<{ ok: boolean; assignment?: Assignment; error?: string }>;
  updateAssignmentStatus: (assignmentId: string, newStatus: PipelineStage) => Promise<{ ok: boolean; error?: string }>;
  editAssignment: (assignmentId: string, edits: Partial<AssignmentEditInput>) => Promise<{ ok: boolean; error?: string }>;
  deleteAssignment: (assignmentId: string) => Promise<{ ok: boolean; error?: string }>;
  addSubTask: (assignmentId: string, title: string, assignedMemberId: string, dueDate?: string) => Promise<{ ok: boolean; error?: string }>;
  toggleSubTask: (assignmentId: string, subTaskId: string) => Promise<{ ok: boolean; error?: string; missingFunction?: boolean }>;
  updateAssignmentSubTasks: (assignmentId: string, transform: (current: SubTask[]) => SubTask[]) => Promise<{ ok: boolean; error?: string }>;
  addMilestone: (assignmentId: string, title: string, targetDate: string) => Promise<{ ok: boolean; error?: string }>;
  toggleMilestone: (assignmentId: string, milestoneId: string) => Promise<{ ok: boolean; error?: string }>;
  addAssignmentDeliverable: (assignmentId: string, title: string, linkUrl?: string, notes?: string) => Promise<{ ok: boolean; error?: string }>;
  addAssignmentComment: (assignmentId: string, text: string) => Promise<{ ok: boolean; error?: string; missingFunction?: boolean }>;

  // Certificate & Template Actions
  certificateTemplates: CertificateTemplate[];
  issueCertificate: (certData: Omit<Certificate, 'id' | 'issuedDate' | 'status' | 'qrCodeUrl'>) => Certificate;
  generateMemberCertificate: (memberId: string, templateId: string, overrides?: Partial<Certificate>) => Certificate;
  attachMemberDriveDocument: (memberUserId: string, data: { type: CertificateType; documentTitle: string; driveUrl: string; isLocked?: boolean; isHidden?: boolean; durationText?: string; notes?: string }) => Certificate;
  toggleCertificateLock: (certId: string, isLocked: boolean) => void;
  toggleCertificateHidden: (certId: string, isHidden: boolean) => void;
  updateCertificateDriveUrl: (certId: string, driveUrl: string, documentTitle?: string, isLocked?: boolean, isHidden?: boolean) => void;
  createCertificateTemplate: (templateData: Omit<CertificateTemplate, 'id' | 'createdAt'>) => CertificateTemplate;
  updateCertificateTemplate: (templateId: string, updates: Partial<CertificateTemplate>) => void;
  deleteCertificateTemplate: (templateId: string) => void;
  revokeCertificate: (certId: string, reason?: string) => void;
  restoreCertificate: (certId: string) => void;
  deleteCertificate: (certId: string) => void;

  // Announcement Actions
  postAnnouncement: (announcementData: Omit<Announcement, 'id' | 'postedBy' | 'postedByName' | 'postedByRole' | 'postedAt'>) => void;
  deleteAnnouncement: (announcementId: string) => void;

  // Intern Tasks Actions
  internTasks: InternTask[];
  internTasksAvailable: boolean;
  internTaskLinksAvailable: boolean;
  internTasksLoading: boolean;
  loadInternTasks: (options?: { force?: boolean; minIntervalMs?: number }) => Promise<{ success: boolean; data?: InternTask[]; error?: string }>;
  createInternTaskAction: (
    input: {
      internUserId: string;
      title: string;
      description?: string | null;
      dueDate?: string | null;
      steps: ReadonlyArray<{ title: string }>;
      links?: ReadonlyArray<{ label: string }>;
    },
    options?: { silentErrorToast?: boolean }
  ) => Promise<{ success: boolean; data?: InternTask; error?: string }>;
  updateInternTaskAction: (
    taskId: string,
    fields: { title: string; description?: string | null; dueDate?: string | null },
    nextSteps: ReadonlyArray<{ id?: string; title: string }>,
    nextLinks?: ReadonlyArray<{ id?: string; label: string }>
  ) => Promise<{ success: boolean; data?: InternTask; error?: string }>;
  submitInternTaskLinkAction: (
    taskId: string,
    linkId: string,
    url: string
  ) => Promise<{ success: boolean; error?: string }>;
  setInternTaskStepScoreAction: (
    taskId: string,
    stepId: string,
    score: number | null
  ) => Promise<{ success: boolean; data?: InternTaskStep; error?: string }>;
  setInternTaskRemarksAction: (
    taskId: string,
    remarks: string
  ) => Promise<{ success: boolean; data?: InternTask; error?: string }>;
  deleteInternTaskAction: (taskId: string) => Promise<{ success: boolean; error?: string }>;

  // People & Community Management Actions
  userNotesByTarget: Record<string, UserNote[]>;
  allManagerNotes: UserNote[];
  notesLoadingTargets: Record<string, boolean>;
  notesAvailable: boolean;
  loadUserNotes: (targetUserId?: string, options?: { force?: boolean; minIntervalMs?: number }) => Promise<{ success: boolean; data?: UserNote[]; error?: string }>;
  loadAllUserNotesForManager: (options?: { force?: boolean; minIntervalMs?: number }) => Promise<{ success: boolean; data?: UserNote[]; error?: string }>;
  refreshPortalNotifications: (options?: { force?: boolean; minIntervalMs?: number }) => Promise<void>;
  markUserNoteRead: (noteId: string) => Promise<{ success: boolean; error?: string }>;
  updateUserProfile: (userId: string, updates: Partial<User>) => Promise<{ success: boolean; error?: string }>;
  changeUserStatus: (userId: string, newStatus: UserStatus, reason: string, changedBy: string) => void;
  addUserNote: (userId: string, text: string, kind?: UserNoteKind) => Promise<{ success: boolean; error?: string }>;
  deleteUserNote: (userId: string, noteId: string) => Promise<{ success: boolean; error?: string }>;
  setUserSplitOverride: (userId: string, splitOverride?: SplitOverride) => void;
  reassignUserSquad: (userId: string, newGroupId?: GroupId) => void;
  changeUserRole: (userId: string, newRole: UserRole) => void;
  quickInviteUser: (
    userData: Omit<User, 'id' | 'completedProjectsCount' | 'totalEarnings' | 'rating' | 'statusHistory' | 'notes' | 'documents'>
  ) => Promise<{ success: boolean; newUser?: User; error?: string }>;
  bulkImportMembers: (importedRows: Partial<User>[]) => Promise<{
    count: number;
    skippedCount: number;
    newUsers: User[];
    results: BulkCreateMemberRowResult[];
    error?: string;
  }>;
  sendBatchCredentials: () => { count: number; memberNames: string[] };

  updateSiteContent: (section: keyof SiteContent | Partial<SiteContent>, data?: any) => Promise<SaveSiteContentResult>;
  addItemToSiteContent: <K extends keyof SiteContent>(section: K, item: any) => Promise<SaveSiteContentResult>;
  removeItemFromSiteContent: <K extends keyof SiteContent>(section: K, itemId: string, targetIndex?: number) => Promise<SaveSiteContentResult>;
  updateItemInSiteContent: <K extends keyof SiteContent>(section: K, itemId: string, updatedItem: any, targetIndex?: number) => Promise<SaveSiteContentResult>;
  resetSiteContent: () => Promise<SaveSiteContentResult>;

  // Applicant Workflow Actions
  submitApplication: (applicantData: Omit<Applicant, 'id' | 'appliedAt' | 'status'>) => void;
  approveApplicant: (applicantId: string, role?: UserRole, targetGroupId?: GroupId) => Promise<{ success: boolean; error?: string }>;
  rejectApplicant: (applicantId: string, reason?: string) => void;
  requestMoreInfoApplicant: (applicantId: string, followUpNotes?: string) => void;

  // Platform & Settings Actions
  updateGlobalSettings: (newSettings: GlobalAdminSettings) => void;
  resetToDefaultData: () => void;

  // Pin Member Management (Persisted to Supabase for cross-device sync)
  updatePinnedMembers: (pinnedIds: string[]) => void;

  // Global Custom Notification Toast Box
  showToast: (message: string, type?: 'success' | 'error' | 'warning' | 'info', title?: string, duration?: number) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

const LOCAL_STORAGE_KEY = 'digihust_clean_v6';

// LOGIC-009: demo seed records (users, announcements, audit logs) only in dev builds.
// Production starts empty until the cloud data loads.
const DEV_SEED = import.meta.env.DEV;

export type CloudSyncStatus = 'syncing' | 'ok' | 'error';

// Helper to guarantee every item in any CMS array has a distinct, unique ID and default case studies are preserved
export const sanitizeSiteContent = (raw: SiteContent | null | undefined): SiteContent => {
  const content = raw ? { ...raw } : { ...DEFAULT_SITE_CONTENT };

  const arraySections: (keyof SiteContent)[] = [
    'services', 'caseStudies', 'valueProps', 'testimonials',
    'teamMembers', 'blogPosts', 'faqs', 'packages'
  ];

  arraySections.forEach((sectionKey) => {
    const arr = content[sectionKey];
    if (Array.isArray(arr)) {
      const seenIds = new Set<string>();
      (content as any)[sectionKey] = arr.map((item: any, idx: number) => {
        if (!item || typeof item !== 'object') return item;
        let id = item.id;
        // If id is missing, blank, or duplicate
        if (!id || typeof id !== 'string' || id.trim() === '' || seenIds.has(id)) {
          id = item.slug ? `${item.slug}` : `${String(sectionKey).slice(0, 4)}-${idx + 1}`;
          if (seenIds.has(id)) {
            id = `${id}-${idx + 1}`;
          }
        }
        seenIds.add(id);
        return {
          ...item,
          id
        };
      });
    }
  });

  if (!content.caseStudies || content.caseStudies.length === 0) {
    content.caseStudies = DEFAULT_CASE_STUDIES;
  } else {
    content.caseStudies = content.caseStudies.map((cs, idx) => ({
      ...cs,
      id: cs.id || cs.slug || `cs-${idx + 1}`
    }));
  }

  return content;
};

export const AppProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [isPreviewMode, setIsPreviewMode] = useState<boolean>(() => {
    if (!isLocalPreviewAllowed() || typeof window === 'undefined') return false;
    const savedTier = window.sessionStorage.getItem(PREVIEW_STORAGE_KEY) as UserRoleTier | null;
    const active = Boolean(savedTier && getPreviewUserByTier(savedTier));
    setDbPreviewReadOnly(active);
    return active;
  });

  const [authLoading, setAuthLoading] = useState<boolean>(isSupabaseConfigured && !isPreviewMode);
  const [authError, setAuthError] = useState<string | null>(null);

  // Private/PII datasets stay strictly in memory (SEC-013); never initialized from localStorage.
  const [users, setUsers] = useState<User[]>(() => (DEV_SEED ? INITIAL_USERS : []));

  // SEC-001: session and currentUser come exclusively from Supabase Auth (never localStorage).
  const [currentUser, setCurrentUser] = useState<User | null>(() => {
    if (isLocalPreviewAllowed() && typeof window !== 'undefined') {
      const savedTier = window.sessionStorage.getItem(PREVIEW_STORAGE_KEY) as UserRoleTier | null;
      const previewUser = savedTier ? getPreviewUserByTier(savedTier) : null;
      if (previewUser) return previewUser;
    }
    return null;
  });

  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    if (isLocalPreviewAllowed() && typeof window !== 'undefined') {
      const savedTier = window.sessionStorage.getItem(PREVIEW_STORAGE_KEY) as UserRoleTier | null;
      if (savedTier && getPreviewUserByTier(savedTier)) return true;
    }
    return false;
  });

  const [groups] = useState<Group[]>(INITIAL_GROUPS);

  const [leads, setLeads] = useState<Lead[]>(() => INITIAL_LEADS);

  const [projects, setProjects] = useState<Project[]>(() => INITIAL_PROJECTS);

  const [assignments, setAssignments] = useState<Assignment[]>(() => INITIAL_ASSIGNMENTS);
  const assignmentsRef = useRef<Assignment[]>(assignments);
  useEffect(() => {
    assignmentsRef.current = assignments;
  }, [assignments]);

  // Tracks in-flight assignment mutations so overlapping realtime refetches don't overwrite optimistic ticks
  const pendingAssignmentOpsRef = useRef<Map<string, number>>(new Map());
  const pendingSubTaskTicksRef = useRef<Map<string, SubTask>>(new Map());
  const markAssignmentPending = (assignmentId: string, delta: 1 | -1) => {
    const prevCount = pendingAssignmentOpsRef.current.get(assignmentId) || 0;
    const nextCount = prevCount + delta;
    if (nextCount <= 0) {
      pendingAssignmentOpsRef.current.delete(assignmentId);
    } else {
      pendingAssignmentOpsRef.current.set(assignmentId, nextCount);
    }
  };

  const [certificates, setCertificates] = useState<Certificate[]>(() => INITIAL_CERTIFICATES);

  const [announcements, setAnnouncements] = useState<Announcement[]>(() =>
    DEV_SEED ? INITIAL_ANNOUNCEMENTS : []
  );

  const [payouts, setPayouts] = useState<Payout[]>(() => INITIAL_PAYOUTS);

  const [applicants, setApplicants] = useState<Applicant[]>(() => INITIAL_APPLICANTS);

  const [settings, setSettings] = useState<GlobalAdminSettings>(() => INITIAL_SETTINGS);

  const [cmsReady, setCmsReady] = useState<boolean>(() => {
    if (!isSupabaseConfigured) return true;
    try {
      return Boolean(localStorage.getItem(`${LOCAL_STORAGE_KEY}_site_content`));
    } catch {
      return false;
    }
  });

  const [siteContent, setSiteContent] = useState<SiteContent>(() => {
    const saved = localStorage.getItem(`${LOCAL_STORAGE_KEY}_site_content`);
    return sanitizeSiteContent(saved ? JSON.parse(saved) : DEFAULT_SITE_CONTENT);
  });

  const [auditLogs, setAuditLogs] = useState<SecurityAuditLog[]>(() =>
    DEV_SEED ? INITIAL_AUDIT_LOGS : []
  );

  const [userNotesByTarget, setUserNotesByTarget] = useState<Record<string, UserNote[]>>({});
  const [allManagerNotes, setAllManagerNotes] = useState<UserNote[]>([]);
  const [notesLoadingTargets, setNotesLoadingTargets] = useState<Record<string, boolean>>({});
  const [notesAvailable, setNotesAvailable] = useState<boolean>(true);
  const lastNotesFetchAtRef = useRef<Record<string, number>>({});
  const lastAllNotesFetchAtRef = useRef<number>(0);
  const lastPortalRefreshAtRef = useRef<number>(0);
  const notesInFlightRef = useRef<Record<string, Promise<{ success: boolean; data?: UserNote[]; error?: string }>>>({});

  const [internTasks, setInternTasks] = useState<InternTask[]>([]);
  const [internTasksAvailable, setInternTasksAvailable] = useState<boolean>(true);
  const [internTaskLinksAvailable, setInternTaskLinksAvailable] = useState<boolean>(true);
  const [internTasksLoading, setInternTasksLoading] = useState<boolean>(false);
  const lastInternTasksFetchAtRef = useRef<number>(0);
  const internTasksInFlightRef = useRef<Promise<{ success: boolean; data?: InternTask[]; error?: string }> | null>(null);

  // LOGIC-009: result of the last cloud fetch, so the portal can show "can't sync" + retry.
  const [cloudSyncStatus, setCloudSyncStatus] = useState<CloudSyncStatus>(
    isSupabaseConfigured ? 'syncing' : 'ok'
  );
  const syncCloudDataRef = useRef<((authenticatedOverride?: boolean) => Promise<void>) | null>(null);
  const authReqIdRef = useRef<number>(0);

  // ── GLOBAL CUSTOM TOAST NOTIFICATION SYSTEM ─────────────────────────────────
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const toastTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const dismissToast = useCallback((id: string) => {
    const existing = toastTimersRef.current.get(id);
    if (existing !== undefined) {
      clearTimeout(existing);
      toastTimersRef.current.delete(id);
    }
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  useEffect(() => {
    const timers = toastTimersRef.current;
    return () => {
      timers.forEach((timerId) => clearTimeout(timerId));
      timers.clear();
    };
  }, []);

  const showToast = useCallback((
    message: string,
    type: 'success' | 'error' | 'warning' | 'info' = 'info',
    title?: string,
    duration: number = 3500
  ) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`;
    const newToast: ToastMessage = { id, message, type, title, duration };
    setToasts(prev => [...prev, newToast]);

    if (duration > 0) {
      const timerId = setTimeout(() => {
        toastTimersRef.current.delete(id);
        dismissToast(id);
      }, duration);
      toastTimersRef.current.set(id, timerId);
    }
  }, [dismissToast]);

  // PERF-003: public CMS cache is written debounced (serialized once per burst of changes)
  // and flushed when the page is hidden or closed. Private datasets never write to localStorage.
  const cacheWriterRef = useRef(createDebouncedStorageWriter(500));
  const cacheWriter = cacheWriterRef.current;
  const logoutRef = useRef<() => Promise<void>>(async () => {});

  const resetPrivatePortalState = useCallback(() => {
    cacheWriter.cancel();
    setDbPreviewReadOnly(false);
    setIsPreviewMode(false);
    setCurrentUser(null);
    setIsAuthenticated(false);
    setUsers([]);
    setLeads([]);
    setProjects([]);
    setAssignments([]);
    setAnnouncements([]);
    setPayouts([]);
    setApplicants([]);
    setAuditLogs([]);
    setUserNotesByTarget({});
    setAllManagerNotes([]);
    setNotesLoadingTargets({});
    setNotesAvailable(true);
    lastNotesFetchAtRef.current = {};
    lastAllNotesFetchAtRef.current = 0;
    lastPortalRefreshAtRef.current = 0;
    notesInFlightRef.current = {};
    setInternTasks([]);
    setInternTasksAvailable(true);
    setInternTaskLinksAvailable(true);
    setInternTasksLoading(false);
    lastInternTasksFetchAtRef.current = 0;
    internTasksInFlightRef.current = null;
    setSettings(INITIAL_SETTINGS);
  }, [cacheWriter]);
  useEffect(() => {
    const flushOnHide = () => {
      if (document.visibilityState === 'hidden') cacheWriter.flush();
    };
    window.addEventListener('pagehide', cacheWriter.flush);
    document.addEventListener('visibilitychange', flushOnHide);
    return () => {
      window.removeEventListener('pagehide', cacheWriter.flush);
      document.removeEventListener('visibilitychange', flushOnHide);
      cacheWriter.flush();
    };
  }, [cacheWriter]);

  // Users whose base64 avatar upload is in progress, so overlapping syncs don't upload twice.
  const avatarMigrationsRef = useRef<Set<string>>(new Set());

  // ── REAL-TIME HOT LOADING & MULTI-DEVICE MESH SYNCHRONIZER ───────────────
  useEffect(() => {
    // 1. Subscribe to Real-Time Mesh Channel for instantaneous millisecond updates
    const unsubscribeMesh = realtimeSync.subscribe((payload) => {
      if (payload.type === 'USERS_UPDATED' && Array.isArray(payload.data)) {
        setUsers(payload.data);
        // Keep currentUser in sync with the new user list
        setCurrentUser((prev) => {
          if (!prev) return prev;
          const updated = payload.data.find((u: any) => u.id === prev.id);
          return updated || prev;
        });
      } else if (payload.type === 'PROFILE_UPDATED' && payload.data) {
        const { userId, updates } = payload.data;
        setUsers((prev) =>
          prev.map((u) => (u.id === userId ? { ...u, ...updates } : u))
        );
        setCurrentUser((prev) =>
          prev && prev.id === userId ? { ...prev, ...updates } : prev
        );
      } else if (payload.type === 'CMS_UPDATED' && payload.data) {
        setSiteContent((prev) => ({ ...prev, ...payload.data }));
      } else if (payload.type === 'LOGOUT') {
        clearSensitiveBrowserStorage();
        resetPrivatePortalState();
        setAuthLoading(false);
      }
    });

    // 2. Authoritative Cloud Database Sync & Supabase Real-Time Channel
    // RULE: Cloud Supabase is the single source of truth. Local localStorage is
    //       only a display cache. We NEVER push localStorage back to cloud because
    //       that would resurrect deleted members and override real cloud changes.
    // LOGIC-009: a table that loaded replaces state even when empty; a table that
    // failed keeps the local cache and marks the sync as failed (retry in the portal).
    const syncCloudData = async (authenticatedOverride?: boolean) => {
      if (!isSupabaseConfigured || !supabase) return;
      try {
        const cloudData = await dbService.fetchInitialData(
          authenticatedOverride !== undefined ? { authenticated: authenticatedOverride } : undefined
        );
        if (!cloudData) {
          setCloudSyncStatus('error');
          return;
        }

        // 1. USERS — Cloud is authoritative. Update state from cloud.
        if (cloudData.users) {
          setUsers(cloudData.users);
          syncIdCounter(cloudData.users);
          // Migrate any Base64 avatars to Supabase Storage in background (skip in UI preview mode).
          // PERF-003: uploads run once per user at a time; the new URLs are saved in one request.
          const inFlight = avatarMigrationsRef.current;
          const toMigrate = cloudData.users.filter(
            (u) => u?.avatarUrl?.startsWith('data:image/') && !inFlight.has(u.id)
          );
          if (!isPreviewMode && toMigrate.length > 0) {
            toMigrate.forEach((u) => inFlight.add(u.id));
            Promise.all(
              toMigrate.map(async (cloudUser) => {
                const url = await dbService.migrateBase64Avatar(cloudUser.id, cloudUser.avatarUrl);
                return url && url !== cloudUser.avatarUrl ? { ...cloudUser, avatarUrl: url } : null;
              })
            )
              .then((rows) => dbService.upsertUsers(rows.filter((u): u is User => u !== null)))
              .finally(() => toMigrate.forEach((u) => inFlight.delete(u.id)));
          }
        }

        // 2. LEADS — Cloud authoritative (READ-ONLY on mount)
        if (cloudData.leads) {
          setLeads(cloudData.leads);
        }

        // 3. PROJECTS — Cloud authoritative (READ-ONLY on mount)
        if (cloudData.projects) {
          setProjects(cloudData.projects);
        }

        // 4. ASSIGNMENTS — Cloud authoritative (READ-ONLY on mount), guarded while saves are in flight
        if (cloudData.assignments) {
          setAssignments((prev) => {
            const pending = pendingAssignmentOpsRef.current;
            if (pending.size === 0) return cloudData.assignments!;
            const prevById = new Map(prev.map((a) => [a.id, a]));
            return cloudData.assignments!.map((cloudItem) =>
              (pending.get(cloudItem.id) ?? 0) > 0 && prevById.has(cloudItem.id)
                ? prevById.get(cloudItem.id)!
                : cloudItem
            );
          });
        }

        // 5. CERTIFICATES — Cloud authoritative (READ-ONLY on mount)
        if (cloudData.certificates) {
          setCertificates(cloudData.certificates);
        }

        // 6. ANNOUNCEMENTS — Cloud authoritative (READ-ONLY on mount)
        if (cloudData.announcements) {
          setAnnouncements(cloudData.announcements);
        }

        // 7. SITE CONTENT CMS — Cloud authoritative (STRICTLY READ-ONLY on mount)
        // CRITICAL BUG FIX: NEVER push local or default content to the cloud on mount!
        // An unauthenticated visitor, cold-start query timeout, or empty local cache
        // must NEVER be allowed to overwrite production cloud CMS data with dummy templates.
        if (cloudData.siteContent) {
          const nextCms = sanitizeSiteContent({ ...DEFAULT_SITE_CONTENT, ...cloudData.siteContent });
          setSiteContent((prev) =>
            JSON.stringify(prev) === JSON.stringify(nextCms) ? prev : nextCms
          );
        }

        // 8. AUDIT LOGS — Cloud authoritative
        if (cloudData.auditLogs) {
          setAuditLogs(cloudData.auditLogs);
        }

        // 9. PAYOUTS — Cloud authoritative (READ-ONLY on mount)
        if (cloudData.payouts) {
          setPayouts(cloudData.payouts);
        }

        // 10. APPLICANTS — Cloud authoritative (READ-ONLY on mount)
        if (cloudData.applicants) {
          setApplicants(cloudData.applicants);
        }

        // 11. GLOBAL SETTINGS — Cloud authoritative (READ-ONLY on mount)
        if (cloudData.settings) {
          setSettings(cloudData.settings);
        }

        setCloudSyncStatus(cloudData.failed.length > 0 ? 'error' : 'ok');
      } catch (err) {
        console.warn('Cloud sync failed, using local cache fallback:', err);
        setCloudSyncStatus('error');
      }
    };
    syncCloudDataRef.current = syncCloudData;

    // Initial mount sync (public-only if logged out)
    const runInitialSync = async () => {
      await syncCloudData();
      setCmsReady(true);
    };
    void runInitialSync();

    // Refresh public & portal CMS content when tab regains focus or visibility
    let lastFocusSyncAt = Date.now();
    const refreshOnResume = () => {
      if (document.visibilityState === 'hidden') return;
      const now = Date.now();
      if (now - lastFocusSyncAt < 4000) return;
      lastFocusSyncAt = now;
      void syncCloudDataRef.current?.();
    };
    window.addEventListener('focus', refreshOnResume);
    document.addEventListener('visibilitychange', refreshOnResume);

    return () => {
      unsubscribeMesh();
      window.removeEventListener('focus', refreshOnResume);
      document.removeEventListener('visibilitychange', refreshOnResume);
    };
  }, []);

  // Subscribe to Supabase Realtime only when authenticated (SEC-001)
  useEffect(() => {
    const sb = supabase;
    if (!isSupabaseConfigured || !sb || !isAuthenticated || isPreviewMode) return;
    const channel = sb
      .channel('app-db-realtime-changes')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public' },
        () => {
          syncCloudDataRef.current?.(true);
        }
      )
      .subscribe();

    return () => {
      sb.removeChannel(channel);
    };
  }, [isAuthenticated, isPreviewMode]);

  // SEC-001 / SEC-013: Single source of truth for auth session & cross-tab sign-out via Supabase Auth
  useEffect(() => {
    scrubLegacySensitiveStorage();

    if (isPreviewMode) {
      setAuthLoading(false);
      return;
    }

    const sb = supabase;
    if (!isSupabaseConfigured || !sb) {
      setCurrentUser(null);
      setIsAuthenticated(false);
      setAuthLoading(false);
      return;
    }

    let active = true;
    const resolveSession = async (session: { user?: { id: string } } | null, clearStorageOnSignOut = false) => {
      const reqId = ++authReqIdRef.current;
      if (!session?.user?.id) {
        if (!active || reqId !== authReqIdRef.current) return;
        if (clearStorageOnSignOut) {
          clearSensitiveBrowserStorage();
          resetPrivatePortalState();
        } else {
          setCurrentUser(null);
          setIsAuthenticated(false);
        }
        setAuthLoading(false);
        return;
      }

      const { user: profile, error: fetchErr } = await dbService.fetchUserByAuthId(session.user.id);
      if (!active || reqId !== authReqIdRef.current) return;

      if (!profile) {
        await sb.auth.signOut().catch(() => {});
        clearSensitiveBrowserStorage();
        resetPrivatePortalState();
        if (!active || reqId !== authReqIdRef.current) return;
        setAuthError(fetchErr ? 'Unable to load account profile. Please try again.' : 'Account not set up, contact admin');
        setAuthLoading(false);
        return;
      }

      if (profile.status === 'suspended') {
        await sb.auth.signOut().catch(() => {});
        clearSensitiveBrowserStorage();
        resetPrivatePortalState();
        if (!active || reqId !== authReqIdRef.current) return;
        setAuthError('This account has been suspended by Executive Management.');
        setAuthLoading(false);
        return;
      }

      setAuthError(null);
      setCurrentUser(profile);
      setIsAuthenticated(true);
      setAuthLoading(false);
      syncCloudDataRef.current?.(true);
    };

    sb.auth.getSession().then(({ data }) => {
      resolveSession(data.session, false);
    });

    const { data: { subscription } } = sb.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT' || !session) {
        resolveSession(null, true);
        return;
      }
      resolveSession(session, false);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [isPreviewMode, resetPrivatePortalState]);

  const retryCloudSync = useCallback(() => {
    if (!syncCloudDataRef.current) return;
    setCloudSyncStatus('syncing');
    syncCloudDataRef.current();
  }, []);

  // SEC-013: Only cache non-sensitive public CMS content locally (never users, leads, payouts, applicants, or audit logs).
  useEffect(() => {
    if (isPreviewMode) return;
    cacheWriter.schedule(`${LOCAL_STORAGE_KEY}_site_content`, siteContent);
  }, [siteContent, cacheWriter, isPreviewMode]);

  // PERF-003: latest CMS content, so CMS writes can be built outside state updaters without
  // ever persisting an older copy (which could roll back newer edits in the database).
  const siteContentRef = useRef<SiteContent>(siteContent);
  useEffect(() => {
    siteContentRef.current = siteContent;
  }, [siteContent]);

  // Applies a pure CMS change to the latest content. Returns the new content, or null if unchanged.
  // The caller persists / broadcasts the result (never inside the updater).
  const commitSiteContent = (change: (prev: SiteContent) => SiteContent): SiteContent | null => {
    const base = siteContentRef.current;
    const next = change(base);
    if (next === base) return null;
    siteContentRef.current = next;
    // If state moved on since `base` (e.g. a realtime update), apply the same change to it.
    setSiteContent(prev => (prev === base ? next : change(prev)));
    return next;
  };

  // Auth Handlers
  const currentTier = getUserRoleTier(currentUser);

  // ── SINGLE GATE FOR ALL site_content WRITES ──
  // Only a logged-in admin (ceo / manager / role==='management') may persist CMS
  // content (case studies included). Must be logged in: when logged out,
  // currentUser falls back to the CEO seed account, so the role check alone is not enough.
  // NOTE: client-side only; the database must enforce the same rule
  // (docs/ui-changes/sql/case-study-rls.sql).
  const canWriteSiteContent = (): boolean =>
    isAuthenticated && PERMISSIONS.canEditWebsiteContent(currentTier, currentUser);

  const persistSiteContent = async (content: SiteContent): Promise<SaveSiteContentResult> => {
    if (!canWriteSiteContent()) {
      console.warn('[CMS] Blocked site_content write: current user is not an admin.');
      return { ok: false, error: 'Permission denied' };
    }
    return dbService.saveSiteContent(content);
  };

  const loginWithEmail = async (email: string, password: string): Promise<{ success: boolean; error?: string }> => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      return { success: false, error: 'Please enter your registered email address.' };
    }
    if (!password) {
      return { success: false, error: 'Password is required to authenticate.' };
    }
    if (!isSupabaseConfigured || !supabase) {
      return { success: false, error: 'Authentication service is not configured.' };
    }

    setAuthError(null);
    const { data, error } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });

    if (error || !data?.session?.user) {
      return { success: false, error: 'Email or password is incorrect.' };
    }

    const { user: profile, error: fetchErr } = await dbService.fetchUserByAuthId(data.session.user.id);
    if (!profile) {
      await supabase.auth.signOut();
      const msg = fetchErr ? 'Unable to load account profile. Please try again.' : 'Account not set up, contact admin';
      setAuthError(msg);
      return { success: false, error: msg };
    }

    if (profile.status === 'suspended') {
      await supabase.auth.signOut();
      const msg = 'This account has been suspended by Executive Management.';
      setAuthError(msg);
      return { success: false, error: msg };
    }

    if (typeof window !== 'undefined') {
      window.sessionStorage.removeItem(PREVIEW_STORAGE_KEY);
    }
    setDbPreviewReadOnly(false);
    setIsPreviewMode(false);
    setAuthError(null);
    setCurrentUser(profile);
    setIsAuthenticated(true);
    syncCloudDataRef.current?.(true);
    return { success: true };
  };

  const enterPreviewRole = (tier: UserRoleTier) => {
    if (!isLocalPreviewAllowed()) return;
    const previewUser = getPreviewUserByTier(tier);
    if (!previewUser) return;
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem(PREVIEW_STORAGE_KEY, tier);
    }
    setDbPreviewReadOnly(true);
    setIsPreviewMode(true);
    setCurrentUser(previewUser);
    setIsAuthenticated(true);
  };

  const exitPreviewMode = () => {
    if (typeof window !== 'undefined') {
      window.sessionStorage.removeItem(PREVIEW_STORAGE_KEY);
    }
    setDbPreviewReadOnly(false);
    setIsPreviewMode(false);
    setIsAuthenticated(false);
    setCurrentUser(null);
  };


  // LOGIC-007: Single inactivity timer for authenticated portal sessions only.
  useEffect(() => {
    if (!isAuthenticated || !currentUser) return;
    const timer = createInactivityTimer({
      timeoutMs: SESSION_INACTIVITY_TIMEOUT_MS,
      onTimeout: () => {
        void logoutRef.current().then(() => {
          showToast('You have been logged out due to inactivity.', 'info', 'Session Expired');
        });
      },
    });
    return () => {
      timer.stop();
    };
  }, [isAuthenticated, currentUser, showToast]);

  const logout = async () => {
    cacheWriter.cancel();
    if (isPreviewMode) {
      exitPreviewMode();
      clearSensitiveBrowserStorage();
      resetPrivatePortalState();
      realtimeSync.broadcast('LOGOUT', null);
      return;
    }
    if (isSupabaseConfigured && supabase) {
      await supabase.auth.signOut().catch(() => {});
    }
    clearSensitiveBrowserStorage();
    resetPrivatePortalState();
    realtimeSync.broadcast('LOGOUT', null);
  };
  logoutRef.current = logout;

  const changePassword = async (newPassword: string): Promise<{ success: boolean; error?: string }> => {
    const check = validatePassword(newPassword);
    if (!check.valid) {
      return { success: false, error: check.error || 'Invalid password.' };
    }
    if (!isSupabaseConfigured || !supabase || !currentUser) {
      return { success: false, error: 'No active authenticated session.' };
    }
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      return { success: false, error: error.message || 'Failed to update password.' };
    }
    const updatedUser = { ...currentUser, forcePasswordChange: false };
    setUsers(prev => prev.map(u => u.id === currentUser.id ? updatedUser : u));
    setCurrentUser(updatedUser);
    dbService.upsertUser(updatedUser);
    return { success: true };
  };

  const requestPasswordReset = async (email: string): Promise<{ success: boolean; message: string }> => {
    if (isPreviewReadOnlySession() || isPreviewMode) {
      const cleanEmail = email.trim().toLowerCase();
      if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return { success: false, message: 'Please enter a valid email address.' };
      }
      return {
        success: true,
        message: GENERIC_RESET_MESSAGE
      };
    }

    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://www.digihust.tech';
    return requestSupabasePasswordReset(isSupabaseConfigured ? supabase : null, email, `${origin}/reset-password`);
  };

  // ── CEO MASTER USER & SECURITY GOVERNANCE ─────────────────────────────────

  const createUserAccount = async (
    userData: Omit<User, 'id' | 'completedProjectsCount' | 'totalEarnings' | 'rating' | 'statusHistory' | 'notes' | 'documents'>
  ): Promise<{ success: boolean; newUser?: User; error?: string }> => {
    if (!currentUser || (!PERMISSIONS.canCreateUserAccount(currentTier) && currentUser.role !== 'management')) {
      return { success: false, error: 'Access Denied: Only CEO Master or Management authority can create user accounts.' };
    }
    if (isPreviewMode) {
      return { success: false, error: 'Disabled in UI Preview Mode (read-only backend).' };
    }

    const emailCheck = validateMemberEmail(userData.email || '');
    if (!emailCheck.valid) {
      return { success: false, error: emailCheck.error };
    }

    const { createInvitedMember } = await import('../lib/adminMemberService');
    const res = await createInvitedMember({
      name: userData.name,
      email: emailCheck.email,
      role: userData.role,
      roleTier: userData.roleTier,
      groupId: userData.groupId,
      title: userData.title,
      phone: userData.phone,
      bio: userData.bio,
      specialties: userData.specialties,
      avatarUrl: userData.avatarUrl,
      status: userData.status,
      joinYear: userData.joinYear,
    });

    if (!res.success || !res.user) {
      return { success: false, error: res.error || 'Failed to invite member.' };
    }

    const createdUser = res.user;
    setUsers(prev => {
      const nextUsers = [createdUser, ...prev];
      realtimeSync.broadcast('USERS_UPDATED', nextUsers);
      return nextUsers;
    });

    showToast(`Invitation sent to ${createdUser.email} (${createdUser.memberId}).`, 'success', 'Member Invited');
    return { success: true, newUser: createdUser };
  };

  const deleteUserAccount = (targetUserId: string, reason: string = 'Account removed by Management'): { success: boolean; error?: string } => {
    if (!currentUser || (!PERMISSIONS.canDeleteUserAccount(currentTier) && currentUser.role !== 'management')) {
      return { success: false, error: 'Access Denied: Only CEO Master or Management authority can remove user accounts.' };
    }

    const targetUser = users.find(u => u.id === targetUserId);
    if (!targetUser) return { success: false, error: 'User not found.' };

    if (targetUser.id === currentUser.id) {
      return { success: false, error: 'Cannot remove the active logged-in master administrator account.' };
    }

    setUsers(prev => prev.filter(u => u.id !== targetUserId));
    realtimeSync.broadcast('USERS_UPDATED', users.filter(u => u.id !== targetUserId));
    dbService.deleteUser(targetUserId);

    // Also remove from CMS team members showcase if present
    const targetName = targetUser.name.toLowerCase().trim();
    const updatedSiteContent = commitSiteContent((prev) => {
      const team = prev.teamMembers || [];
      const updatedTeamMembers = team.filter(
        tm => tm.id !== targetUserId && tm.name.toLowerCase().trim() !== targetName
      );
      return updatedTeamMembers.length === team.length ? prev : { ...prev, teamMembers: updatedTeamMembers };
    });
    if (updatedSiteContent) {
      persistSiteContent(updatedSiteContent).then((persistRes) => {
        if (persistRes.ok) {
          realtimeSync.broadcast('CMS_UPDATED', updatedSiteContent);
        }
      });
    }

    const auditEntry: SecurityAuditLog = {
      id: `audit-${Date.now()}`,
      timestamp: new Date().toISOString(),
      actorId: currentUser.id,
      actorName: currentUser.name,
      actorRole: currentTier,
      action: 'ACCOUNT_SUSPENDED',
      targetId: targetUser.id,
      targetName: targetUser.name,
      details: `Permanently removed account for ${targetUser.name} (${targetUser.memberId}). Reason: ${reason}`
    };
    setAuditLogs(prev => [auditEntry, ...prev]);
    dbService.insertAuditLog(auditEntry);

    showToast(`Removed member ${targetUser.name} from the platform database.`, 'success', 'Member Deleted');
    return { success: true };
  };

  const resetUserPasswordByCeo = async (targetUserId: string): Promise<{ success: boolean; error?: string }> => {
    if (!currentUser || !PERMISSIONS.canResetAnyPassword(currentTier)) {
      return { success: false, error: 'Access Denied: Only CEO Master authority can reset user credentials.' };
    }

    const targetUser = users.find(u => u.id === targetUserId);
    if (!targetUser) return { success: false, error: 'User not found.' };

    const emailCheck = validateMemberEmail(targetUser.email || '');
    if (!emailCheck.valid) {
      return { success: false, error: 'Member does not have a valid email address for password recovery.' };
    }

    const resetRes = await requestPasswordReset(emailCheck.email);
    if (!resetRes.success) {
      return { success: false, error: resetRes.message };
    }

    const auditEntry: SecurityAuditLog = {
      id: `audit-${Date.now()}`,
      timestamp: new Date().toISOString(),
      actorId: currentUser.id,
      actorName: currentUser.name,
      actorRole: currentTier,
      action: 'PASSWORD_RESET',
      targetId: targetUser.id,
      targetName: targetUser.name,
      details: `CEO dispatched Supabase password recovery email for ${targetUser.name} (${targetUser.memberId}).`
    };
    setAuditLogs(prev => [auditEntry, ...prev]);
    dbService.insertAuditLog(auditEntry);

    return { success: true };
  };

  const toggleUserAccountStatus = (targetUserId: string, reason: string): { success: boolean; error?: string } => {
    if (!PERMISSIONS.canDistributeRoles(currentTier)) {
      return { success: false, error: 'Access Denied: Only CEO Master authority can alter user account status.' };
    }

    const targetUser = users.find(u => u.id === targetUserId);
    if (!targetUser) return { success: false, error: 'User not found.' };

    const newStatus: UserStatus = targetUser.status === 'active' ? 'suspended' : 'active';
    const updatedUser: User = { ...targetUser, status: newStatus };
    setUsers(prev => prev.map(u => u.id === targetUserId ? updatedUser : u));
    dbService.upsertUser(updatedUser);

    const auditEntry: SecurityAuditLog = {
      id: `audit-${Date.now()}`,
      timestamp: new Date().toISOString(),
      actorId: currentUser?.id || '',
      actorName: currentUser?.name || 'System',
      actorRole: currentTier,
      action: newStatus === 'suspended' ? 'ACCOUNT_SUSPENDED' : 'ROLE_MODIFIED',
      targetId: targetUser.id,
      targetName: targetUser.name,
      details: `Changed account status to ${newStatus}. Reason: ${reason}`
    };
    setAuditLogs(prev => [auditEntry, ...prev]);
    dbService.insertAuditLog(auditEntry);

    return { success: true };
  };

  const setDelegatedPermissions = (targetUserId: string, permissions: string[]): { success: boolean; error?: string } => {
    if (!PERMISSIONS.canDistributeRoles(currentTier)) {
      return { success: false, error: 'Access Denied: Only CEO Master authority can assign delegated permissions.' };
    }

    const targetUser = users.find(u => u.id === targetUserId);
    if (!targetUser) return { success: false, error: 'User not found.' };

    const updatedUser: User = { ...targetUser, delegatedPermissions: permissions };
    setUsers(prev => prev.map(u => u.id === targetUserId ? updatedUser : u));
    dbService.upsertUser(updatedUser);

    const auditEntry: SecurityAuditLog = {
      id: `audit-${Date.now()}`,
      timestamp: new Date().toISOString(),
      actorId: currentUser?.id || '',
      actorName: currentUser?.name || 'System',
      actorRole: currentTier,
      action: 'PERMISSIONS_UPDATED',
      targetId: targetUserId,
      targetName: targetUser.name,
      details: `Delegated permissions updated: ${permissions.join(', ')}`
    };
    setAuditLogs(prev => [auditEntry, ...prev]);
    dbService.insertAuditLog(auditEntry);

    return { success: true };
  };

  // Lead Submission
  const submitLead = async (leadData: Omit<Lead, 'id' | 'createdAt' | 'status' | 'submittedByUserId' | 'submittedByUserName'>) => {
    const newLead: Lead = {
      ...leadData,
      id: `lead-${Date.now()}`,
      status: settings.autoApproveLeads ? 'under_review' : 'new_lead',
      // LOGIC-006: public submission, never attributed to the device's current user
      submittedByUserId: PUBLIC_LEAD_ASSIGNED_TO ?? '',
      submittedByUserName: 'Website Visitor',
      createdAt: new Date().toISOString()
    };
    setLeads(prev => [newLead, ...prev]);
    const result = await dbService.insertLead(newLead);
    if (!result.success) {
      // LOGIC-002: roll back the optimistic row; the caller shows the error
      setLeads(prev => prev.filter(l => l.id !== newLead.id));
    }
    return result;
  };

  const updateLeadStatus = async (leadId: string, newStatus: PipelineStage): Promise<{ success: boolean; error?: string }> => {
    const previousStatus = leads.find(l => l.id === leadId)?.status;
    setLeads(prev => prev.map(l => l.id === leadId ? { ...l, status: newStatus } : l));
    const result = await dbService.updateLead(leadId, { status: newStatus });
    if (!result.success) {
      // LOGIC-002: roll back and report
      if (previousStatus !== undefined) {
        setLeads(prev => prev.map(l => l.id === leadId ? { ...l, status: previousStatus } : l));
      }
      showToast(result.error || 'The inquiry status could not be saved. Please try again.', 'error', 'Update Failed');
      return result;
    }
    showToast(`Inquiry status updated to ${newStatus.replace('_', ' ').toUpperCase()}`, 'info', 'Status Updated');
    return result;
  };

  const deleteLead = async (leadId: string): Promise<{ success: boolean; error?: string }> => {
    const index = leads.findIndex(l => l.id === leadId);
    const removed = index >= 0 ? leads[index] : undefined;
    setLeads(prev => prev.filter(l => l.id !== leadId));
    const result = await dbService.deleteLead(leadId);
    if (!result.success) {
      // LOGIC-002: put the row back where it was and report
      if (removed) {
        setLeads(prev => {
          if (prev.some(l => l.id === leadId)) return prev;
          const next = [...prev];
          next.splice(Math.min(index, next.length), 0, removed);
          return next;
        });
      }
      showToast(result.error || 'The lead could not be deleted. Please try again.', 'error', 'Delete Failed');
      return result;
    }
    showToast('Lead deleted from pipeline.', 'info', 'Lead Removed');
    return result;
  };

  const reviewLeadToProject = async (
    leadId: string,
    groupId: GroupId,
    assignedLeaderId: string,
    totalValue: number,
    externalFee: number,
    isLeadGenIndependent: boolean,
    leadGenUserPct: number,
    splitMgmtPct: number,
    splitLeaderPct: number,
    splitFreelancerPct: number
  ): Promise<{ success: boolean; error?: string }> => {
    const lead = leads.find(l => l.id === leadId);
    if (!lead) {
      showToast('This lead no longer exists. Refresh and try again.', 'error', 'Conversion Failed');
      return { success: false, error: 'Lead not found.' };
    }
    const previousLeadStatus = lead.status;

    const leader = users.find(u => u.id === assignedLeaderId);
    const netRevenue = totalValue - externalFee;

    const newProject: Project = {
      id: `proj-${Date.now()}`,
      leadId: lead.id,
      title: lead.title,
      clientName: lead.clientName,
      clientEmail: lead.clientEmail,
      clientCompany: lead.clientCompany,
      groupId,
      assignedLeaderId,
      assignedLeaderName: leader ? leader.name : 'Assigned Leader',
      brief: lead.brief,
      totalValue,
      externalFee,
      netRevenue,
      isLeadGenIndependent,
      leadGenUserPct,
      splitManagementPct: splitMgmtPct,
      splitLeaderPct: splitLeaderPct,
      splitFreelancerPct: splitFreelancerPct,
      assignments: [],
      status: 'assigned',
      deliverables: [],
      comments: [],
      createdAt: new Date().toISOString()
    };

    setProjects(prev => [newProject, ...prev]);
    setLeads(prev => prev.map(l => l.id === leadId ? { ...l, status: 'assigned' } : l));

    const projectResult = await dbService.upsertProject(newProject);
    if (!projectResult.success) {
      // LOGIC-002: nothing was saved; undo both optimistic changes and report
      setProjects(prev => prev.filter(p => p.id !== newProject.id));
      setLeads(prev => prev.map(l => l.id === leadId ? { ...l, status: previousLeadStatus } : l));
      showToast(projectResult.error || 'The project could not be created. Please try again.', 'error', 'Conversion Failed');
      return projectResult;
    }

    const leadResult = await dbService.updateLead(leadId, { status: 'assigned' });
    if (!leadResult.success) {
      // LOGIC-002: the project is saved; only the lead status is rolled back
      setLeads(prev => prev.map(l => l.id === leadId ? { ...l, status: previousLeadStatus } : l));
      showToast('The project was created, but the lead status could not be updated. Set it to "Converted to Sprint" manually.', 'warning', 'Lead Not Updated');
    }
    return { success: true };
  };

  const convertLeadToSprint = async (
    leadId: string,
    payload: ConvertLeadSubmitPayload
  ): Promise<ConvertLeadSubmitResult> => {
    const lead = leads.find((l) => l.id === leadId);
    if (!lead) {
      showToast('This lead no longer exists. Refresh and try again.', 'error', 'Conversion Failed');
      return { ok: false, step: 'project', error: 'Inquiry not found.' };
    }

    const previousLeadStatus = lead.status;
    const existingProject =
      (payload.existingProjectId
        ? projects.find((p) => p.id === payload.existingProjectId)
        : undefined) || projects.find((p) => p.leadId === leadId);

    const projectTotalValue =
      typeof payload.totalBudget === 'number' && Number.isFinite(payload.totalBudget)
        ? payload.totalBudget
        : 0;
    const netRevenue = projectTotalValue - (payload.externalFee || 0);

    const projectRecord: Project = existingProject
      ? {
          ...existingProject,
          leadId: lead.id,
          title: payload.title,
          clientName: payload.clientName,
          clientEmail: payload.clientEmail,
          clientCompany: payload.clientCompany,
          groupId: payload.squad,
          assignedLeaderId: payload.leaderId,
          assignedLeaderName: payload.leaderName,
          brief: payload.scope,
          totalValue: projectTotalValue,
          externalFee: payload.externalFee,
          netRevenue,
          splitManagementPct: payload.splitMgmtPct,
          splitLeaderPct: payload.splitLeaderPct,
          splitFreelancerPct: payload.splitFreelancerPct,
          status: 'assigned',
        }
      : {
          id: `proj-${Date.now()}`,
          leadId: lead.id,
          title: payload.title,
          clientName: payload.clientName,
          clientEmail: payload.clientEmail,
          clientCompany: payload.clientCompany,
          groupId: payload.squad,
          assignedLeaderId: payload.leaderId,
          assignedLeaderName: payload.leaderName,
          brief: payload.scope,
          totalValue: projectTotalValue,
          externalFee: payload.externalFee,
          netRevenue,
          isLeadGenIndependent: false,
          leadGenUserPct: 0,
          splitManagementPct: payload.splitMgmtPct,
          splitLeaderPct: payload.splitLeaderPct,
          splitFreelancerPct: payload.splitFreelancerPct,
          assignments: [],
          status: 'assigned',
          deliverables: [],
          comments: [],
          createdAt: new Date().toISOString(),
        };

    // Step (a): create or update Project without marking the lead converted yet
    const prevProjects = projects;
    setProjects((prev) =>
      existingProject
        ? prev.map((p) => (p.id === projectRecord.id ? projectRecord : p))
        : [projectRecord, ...prev]
    );

    const projectResult = await dbService.upsertProject(projectRecord);
    if (!projectResult.success) {
      setProjects(prevProjects);
      const errMsg = projectResult.error || 'The project could not be created. Please try again.';
      showToast(errMsg, 'error', 'Conversion Failed');
      return { ok: false, step: 'project', error: errMsg };
    }

    // Step (b): create Assignment idempotently if one does not already exist for this project/lead
    let linkedAssignment = assignmentsRef.current.find(
      (a) => a.projectId === projectRecord.id || a.leadId === lead.id
    );

    if (!linkedAssignment) {
      const assignResult = await createAssignment({
        projectId: projectRecord.id,
        leadId: lead.id,
        requestedTimeline: payload.requestedTimeline,
        clientName: payload.clientName,
        clientEmail: payload.clientEmail,
        clientCompany: payload.clientCompany,
        totalBudget: payload.totalBudget,
        totalBudgetCurrency: payload.totalBudgetCurrency,
        assignedLeaderId: payload.leaderId,
        assignedLeaderName: payload.leaderName,
        assignedMemberIds: payload.selectedMembers,
        squad: payload.squad,
        status: 'assigned',
        sanitizedBrief: {
          title: payload.title,
          scope: payload.scope,
          deliverables: payload.deliverables,
          deadline: payload.deadline,
          referenceFiles: [],
        },
        subTasks: payload.subTasks,
        createdBy: currentUser?.name || 'Management',
      });

      if (!assignResult.ok || !assignResult.assignment) {
        // Keep Project saved and keep Lead NOT converted so retry reuses projectRecord
        setLeads((prev) =>
          prev.map((l) => (l.id === lead.id ? { ...l, projectId: projectRecord.id } : l))
        );
        const partialMsg = 'The project was saved but the assignment could not be created. Try again.';
        showToast(partialMsg, 'error', 'Assignment Not Created');
        return {
          ok: false,
          step: 'assignment',
          projectId: projectRecord.id,
          error: partialMsg,
        };
      }
      linkedAssignment = assignResult.assignment;
    }

    // Step (c): mark lead converted & link project/assignment ids only after (a) and (b) succeeded
    setLeads((prev) =>
      prev.map((l) =>
        l.id === lead.id
          ? {
              ...l,
              status: 'assigned',
              projectId: projectRecord.id,
              assignmentId: linkedAssignment!.id,
            }
          : l
      )
    );

    if (previousLeadStatus !== 'assigned') {
      const leadResult = await dbService.updateLead(lead.id, { status: 'assigned' });
      if (!leadResult.success) {
        setLeads((prev) =>
          prev.map((l) =>
            l.id === lead.id
              ? {
                  ...l,
                  status: previousLeadStatus,
                  projectId: projectRecord.id,
                  assignmentId: linkedAssignment!.id,
                }
              : l
          )
        );
        const leadErr =
          'The project and assignment were saved, but the inquiry status could not be updated. Set it to "Converted" manually.';
        showToast(leadErr, 'warning', 'Lead Not Updated');
        return {
          ok: false,
          step: 'lead',
          projectId: projectRecord.id,
          assignmentId: linkedAssignment.id,
          error: leadErr,
        };
      }
    }

    showToast('Sprint created and assignment added.', 'success', 'Sprint Created');
    return {
      ok: true,
      projectId: projectRecord.id,
      assignmentId: linkedAssignment.id,
    };
  };

  // LOGIC-002: optimistic project change, awaited save, rollback + error toast on failure.
  // The saved row is built outside the state updater (updaters stay side-effect free).
  const persistProjectChange = async (
    projectId: string,
    change: (p: Project) => Project,
    errorTitle: string,
    errorMessage: string
  ): Promise<{ success: boolean; error?: string }> => {
    const previous = projects.find(p => p.id === projectId);
    if (!previous) {
      showToast('This project no longer exists. Refresh and try again.', 'error', errorTitle);
      return { success: false, error: 'Project not found.' };
    }
    const updated = change(previous);
    setProjects(prev => prev.map(p => (p.id === projectId ? updated : p)));
    const result = await dbService.upsertProject(updated);
    if (!result.success) {
      // Roll back only if nothing replaced this project in the meantime
      setProjects(prev => prev.map(p => (p === updated ? previous : p)));
      showToast(result.error || errorMessage, 'error', errorTitle);
    }
    return result;
  };

  const assignProjectTeam = (projectId: string, projectAssignments: ProjectAssignment[]) =>
    persistProjectChange(
      projectId,
      p => ({ ...p, assignments: projectAssignments, status: 'in_progress' as PipelineStage }),
      'Team Not Saved',
      'The project team could not be saved. Please try again.'
    );

  const updateProjectStatus = (projectId: string, newStatus: PipelineStage) =>
    persistProjectChange(
      projectId,
      p => ({
        ...p,
        status: newStatus,
        completedAt: newStatus === 'completed' ? new Date().toISOString() : p.completedAt,
        paidAt: newStatus === 'paid' ? new Date().toISOString() : p.paidAt
      }),
      'Update Failed',
      'The project status could not be saved. Please try again.'
    );

  const deleteProject = async (projectId: string): Promise<{ success: boolean; error?: string }> => {
    const index = projects.findIndex(p => p.id === projectId);
    const removed = index >= 0 ? projects[index] : undefined;
    setProjects(prev => prev.filter(p => p.id !== projectId));
    const result = await dbService.deleteProject(projectId);
    if (!result.success) {
      // LOGIC-002: put the project back where it was and report
      if (removed) {
        setProjects(prev => {
          if (prev.some(p => p.id === projectId)) return prev;
          const next = [...prev];
          next.splice(Math.min(index, next.length), 0, removed);
          return next;
        });
      }
      showToast(result.error || 'The project could not be deleted. Please try again.', 'error', 'Delete Failed');
      return result;
    }
    showToast('Project removed from delivery ledger.', 'info', 'Project Deleted');
    return result;
  };

  const addDeliverable = (projectId: string, title: string, linkUrl?: string, notes?: string) => {
    const newDeliverable: Deliverable = {
      id: `del-${Date.now()}`,
      title,
      linkUrl,
      submittedByUserId: currentUser?.id || '',
      submittedByUserName: currentUser?.name || 'System',
      submittedAt: new Date().toISOString(),
      status: 'pending',
      notes
    };

    return persistProjectChange(
      projectId,
      p => ({ ...p, deliverables: [newDeliverable, ...p.deliverables] }),
      'Deliverable Not Saved',
      'The deliverable could not be saved. Please try again.'
    );
  };

  const addComment = (projectId: string, text: string) => {
    const newComment: Comment = {
      id: `c-${Date.now()}`,
      userId: currentUser?.id || '',
      userName: currentUser?.name || 'System',
      userAvatar: currentUser?.avatarUrl,
      userRole: currentUser?.roleTier || currentUser?.role || 'member',
      text,
      timestamp: new Date().toISOString()
    };

    // PERF-003: build the saved row outside the state updater (updaters stay side-effect free)
    const current = projects.find(p => p.id === projectId);
    if (!current) return;
    const updated = { ...current, comments: [...current.comments, newComment] };
    setProjects(prev => prev.map(p => (p.id === projectId ? updated : p)));
    dbService.upsertProject(updated);
  };

  const releaseProjectPayout = (projectId: string) => {
    const project = projects.find(p => p.id === projectId);
    if (!project || project.status === 'paid') return;

    const group = groups.find(g => g.id === project.groupId);
    const groupName = group ? group.name : 'Squad';

    const netRev = project.netRevenue;
    const mgmtAmount = (netRev * project.splitManagementPct) / 100;
    const leaderAmount = (netRev * project.splitLeaderPct) / 100;
    const freelancerPool = (netRev * project.splitFreelancerPct) / 100;

    const newPayouts: Payout[] = [];

    // Management share
    newPayouts.push({
      id: `pay-${Date.now()}-mgmt`,
      projectId: project.id,
      projectTitle: project.title,
      userId: currentUser?.id || '',
      userName: 'DigiHust Operations',
      userRole: 'management',
      groupName: 'Platform Reserve',
      roleDescription: 'Platform Management & SLA Margin',
      amount: Math.round(mgmtAmount),
      sharePct: project.splitManagementPct,
      paidAt: new Date().toISOString()
    });

    // Leader share
    newPayouts.push({
      id: `pay-${Date.now()}-ldr`,
      projectId: project.id,
      projectTitle: project.title,
      userId: project.assignedLeaderId,
      userName: project.assignedLeaderName,
      userRole: 'group_leader',
      groupName,
      roleDescription: 'Squad Lead Oversight & QA',
      amount: Math.round(leaderAmount),
      sharePct: project.splitLeaderPct,
      paidAt: new Date().toISOString()
    });

    // Freelancer/Member shares
    project.assignments.forEach((asgn, i) => {
      const memberAmount = (freelancerPool * asgn.sharePct) / 100;
      newPayouts.push({
        id: `pay-${Date.now()}-mbr-${i}`,
        projectId: project.id,
        projectTitle: project.title,
        userId: asgn.freelancerId,
        userName: asgn.freelancerName,
        userRole: 'freelancer',
        groupName,
        roleDescription: asgn.roleTitle,
        amount: Math.round(memberAmount),
        sharePct: asgn.sharePct,
        paidAt: new Date().toISOString()
      });
    });

    setPayouts(prev => [...newPayouts, ...prev]);
    // Persist every payout to Supabase cloud (PERF-003: one request for the whole release)
    dbService.upsertPayouts(newPayouts);
    updateProjectStatus(projectId, 'paid');
  };

  // ── ASSIGNMENT WORKSPACE ACTIONS ───────────────────────────────────────────

  // PERF-003: build the saved row outside the state updater (updaters stay side-effect free)
  const saveAssignmentChange = async (
    assignmentId: string,
    change: (a: Assignment) => Assignment
  ): Promise<{ ok: boolean; error?: string }> => {
    const current = assignmentsRef.current.find(a => a.id === assignmentId);
    if (!current) return { ok: false, error: 'Assignment not found' };
    const updated = change(current);
    markAssignmentPending(assignmentId, 1);
    assignmentsRef.current = assignmentsRef.current.map(a => (a.id === assignmentId ? updated : a));
    setAssignments(prev => prev.map(a => (a.id === assignmentId ? updated : a)));
    try {
      const res = await dbService.upsertAssignment(updated);
      if (!res.ok) {
        assignmentsRef.current = assignmentsRef.current.map(a => (a.id === assignmentId ? current : a));
        setAssignments(prev => prev.map(a => (a.id === assignmentId ? current : a)));
        return res;
      }
      return { ok: true };
    } finally {
      markAssignmentPending(assignmentId, -1);
    }
  };

  const createAssignment = async (
    assignmentData: Omit<Assignment, 'id' | 'createdAt' | 'subTasks' | 'milestones' | 'deliverables' | 'comments'> & {
      subTasks?: SubTask[];
    }
  ): Promise<{ ok: boolean; assignment?: Assignment; error?: string }> => {
    const newAssignment: Assignment = {
      ...assignmentData,
      id: `asgn-${Date.now()}`,
      subTasks: Array.isArray(assignmentData.subTasks) ? assignmentData.subTasks : [],
      milestones: [],
      deliverables: [],
      comments: [],
      createdAt: new Date().toISOString()
    };
    markAssignmentPending(newAssignment.id, 1);
    assignmentsRef.current = [newAssignment, ...assignmentsRef.current];
    setAssignments(prev => [newAssignment, ...prev]);
    try {
      const res = await dbService.upsertAssignment(newAssignment);
      if (!res.ok) {
        assignmentsRef.current = assignmentsRef.current.filter(a => a.id !== newAssignment.id);
        setAssignments(prev => prev.filter(a => a.id !== newAssignment.id));
        return res;
      }
      return { ok: true, assignment: newAssignment };
    } finally {
      markAssignmentPending(newAssignment.id, -1);
    }
  };

  const updateAssignmentStatus = (assignmentId: string, newStatus: PipelineStage) =>
    saveAssignmentChange(assignmentId, a => ({ ...a, status: newStatus }));

  const editAssignment = async (
    assignmentId: string,
    edits: Partial<AssignmentEditInput>
  ): Promise<{ ok: boolean; error?: string }> => {
    const current = assignmentsRef.current.find(a => a.id === assignmentId);
    if (!current) return { ok: false, error: 'Assignment not found' };

    const optimistic = applyAssignmentEdit(current, edits);
    markAssignmentPending(assignmentId, 1);
    assignmentsRef.current = assignmentsRef.current.map(a => (a.id === assignmentId ? optimistic : a));
    setAssignments(prev => prev.map(a => (a.id === assignmentId ? optimistic : a)));

    const rollback = () => {
      assignmentsRef.current = assignmentsRef.current.map(a => (a.id === assignmentId ? current : a));
      setAssignments(prev => prev.map(a => (a.id === assignmentId ? current : a)));
    };

    try {
      const fetched = await dbService.fetchAssignmentById(assignmentId);
      if (!fetched.ok) {
        rollback();
        return { ok: false, error: fetched.error || 'Failed to read latest assignment' };
      }
      const latestBase = fetched.assignment ?? current;
      const toSave = applyAssignmentEdit(latestBase, edits);
      const saveRes = await dbService.upsertAssignment(toSave);
      if (!saveRes.ok) {
        rollback();
        return saveRes;
      }
      assignmentsRef.current = assignmentsRef.current.map(a => (a.id === assignmentId ? toSave : a));
      setAssignments(prev => prev.map(a => (a.id === assignmentId ? toSave : a)));
      return { ok: true };
    } finally {
      markAssignmentPending(assignmentId, -1);
    }
  };

  const deleteAssignment = async (assignmentId: string): Promise<{ ok: boolean; error?: string }> => {
    const index = assignmentsRef.current.findIndex(a => a.id === assignmentId);
    const removed = index >= 0 ? assignmentsRef.current[index] : undefined;
    markAssignmentPending(assignmentId, 1);
    assignmentsRef.current = assignmentsRef.current.filter(a => a.id !== assignmentId);
    setAssignments(prev => prev.filter(a => a.id !== assignmentId));
    try {
      const res = await dbService.deleteAssignment(assignmentId);
      if (!res.ok) {
        if (removed) {
          const restored = [...assignmentsRef.current];
          if (!restored.some(a => a.id === assignmentId)) {
            restored.splice(Math.min(index, restored.length), 0, removed);
          }
          assignmentsRef.current = restored;
          setAssignments(prev => {
            if (prev.some(a => a.id === assignmentId)) return prev;
            const next = [...prev];
            next.splice(Math.min(index, next.length), 0, removed);
            return next;
          });
        }
        return res;
      }
      showToast('Sprint assignment removed from workspace.', 'info', 'Assignment Deleted');
      return { ok: true };
    } finally {
      markAssignmentPending(assignmentId, -1);
    }
  };

  const addSubTask = (
    assignmentId: string,
    title: string,
    assignedMemberId: string,
    dueDate?: string
  ): Promise<{ ok: boolean; error?: string }> => {
    const member = users.find(u => u.id === assignedMemberId);
    const newSubTask: SubTask = {
      id: `st-${Date.now()}`,
      title,
      assignedMemberId,
      assignedMemberName: member ? member.name : 'Assigned Member',
      status: 'todo',
      dueDate
    };
    return saveAssignmentChange(assignmentId, a => ({ ...a, subTasks: [...a.subTasks, newSubTask] }));
  };

  const isManagementWriter =
    currentTier === 'ceo' ||
    currentTier === 'manager' ||
    currentUser?.role === 'management' ||
    currentUser?.isCeoMaster === true;

  const toggleSubTask = async (
    assignmentId: string,
    subTaskId: string
  ): Promise<{ ok: boolean; error?: string; missingFunction?: boolean }> => {
    const current = assignmentsRef.current.find(a => a.id === assignmentId);
    if (!current) return { ok: false, error: 'Assignment not found' };
    if (!PERMISSIONS.canTickAssignmentChecklist(currentTier, currentUser, current)) {
      return { ok: false, error: 'You do not have permission to update this checklist.' };
    }
    const previousStep = (current.subTasks || []).find(st => st.id === subTaskId);
    if (!previousStep) return { ok: false, error: 'Checklist step not found' };

    const isCompleting = previousStep.status !== 'completed';
    const tickTimestamp = isCompleting ? new Date().toISOString() : undefined;
    const tickActor = {
      userId: currentUser?.id,
      userName: currentUser?.name,
      timestamp: tickTimestamp,
    };

    const optimisticList = toggleStep(current.subTasks || [], subTaskId, tickActor);
    const nextStep = optimisticList.find(st => st.id === subTaskId) || previousStep;
    const tickKey = `${assignmentId}:${subTaskId}`;

    markAssignmentPending(assignmentId, 1);
    pendingSubTaskTicksRef.current.set(tickKey, nextStep);

    const applyLocalStep = (list: SubTask[], step: SubTask): SubTask[] =>
      list.map(st => (st.id === step.id ? step : st));

    assignmentsRef.current = assignmentsRef.current.map(a =>
      a.id === assignmentId ? { ...a, subTasks: optimisticList } : a
    );
    setAssignments(prev =>
      prev.map(a => (a.id === assignmentId ? { ...a, subTasks: optimisticList } : a))
    );

    const rollbackStep = () => {
      pendingSubTaskTicksRef.current.delete(tickKey);
      assignmentsRef.current = assignmentsRef.current.map(a =>
        a.id === assignmentId ? { ...a, subTasks: applyLocalStep(a.subTasks || [], previousStep) } : a
      );
      setAssignments(prev =>
        prev.map(a => (a.id === assignmentId ? { ...a, subTasks: applyLocalStep(a.subTasks || [], previousStep) } : a))
      );
    };

    try {
      // Non-CEO/manager path: use dedicated Supabase RPC instead of whole-row upsert
      if (!isManagementWriter) {
        const rpcRes = await dbService.rpcToggleAssignmentSubtask(assignmentId, subTaskId, isCompleting);
        if (!rpcRes.ok) {
          rollbackStep();
          return { ok: false, error: rpcRes.error, missingFunction: rpcRes.missingFunction };
        }
        const raw = rpcRes.data && typeof rpcRes.data === 'object' ? rpcRes.data : null;
        const confirmedStatus: SubTask['status'] =
          raw?.status === 'completed' || raw?.status === 'in_progress' || raw?.status === 'todo'
            ? raw.status
            : nextStep.status;
        const confirmedStep: SubTask = {
          ...nextStep,
          id: raw?.id || nextStep.id,
          title: typeof raw?.title === 'string' ? raw.title : nextStep.title,
          status: confirmedStatus,
          completedAt:
            confirmedStatus === 'completed'
              ? (raw?.completedAt ?? raw?.completed_at ?? nextStep.completedAt)
              : undefined,
          completedByUserId:
            confirmedStatus === 'completed'
              ? (raw?.completedByUserId ?? raw?.completed_by_user_id ?? nextStep.completedByUserId)
              : undefined,
          completedByName:
            confirmedStatus === 'completed'
              ? (raw?.completedByName ?? raw?.completed_by_name ?? nextStep.completedByName)
              : undefined,
        };
        pendingSubTaskTicksRef.current.delete(tickKey);
        assignmentsRef.current = assignmentsRef.current.map(a =>
          a.id === assignmentId ? { ...a, subTasks: applyLocalStep(a.subTasks || [], confirmedStep) } : a
        );
        setAssignments(prev =>
          prev.map(a =>
            a.id === assignmentId ? { ...a, subTasks: applyLocalStep(a.subTasks || [], confirmedStep) } : a
          )
        );
        return { ok: true };
      }

      const fetched = await dbService.fetchAssignmentById(assignmentId);
      if (!fetched.ok) {
        rollbackStep();
        return { ok: false, error: fetched.error || 'Failed to read latest assignment' };
      }

      const latestBase = fetched.assignment ?? current;
      const latestStep = (latestBase.subTasks || []).find(st => st.id === subTaskId);
      if (!latestStep) {
        pendingSubTaskTicksRef.current.delete(tickKey);
        assignmentsRef.current = assignmentsRef.current.map(a => (a.id === assignmentId ? latestBase : a));
        setAssignments(prev => prev.map(a => (a.id === assignmentId ? latestBase : a)));
        return { ok: false, error: 'Checklist step no longer exists.' };
      }

      const baseForServerToggle: SubTask = {
        ...latestStep,
        status: isCompleting ? 'in_progress' : 'completed',
      };
      const [serverMergedStep] = toggleStep([baseForServerToggle], subTaskId, tickActor);
      const toSave: Assignment = {
        ...latestBase,
        subTasks: (latestBase.subTasks || []).map(st => (st.id === subTaskId ? serverMergedStep : st))
      };

      const saveRes = await dbService.upsertAssignment(toSave);
      if (!saveRes.ok) {
        rollbackStep();
        return saveRes;
      }

      pendingSubTaskTicksRef.current.delete(tickKey);
      // Merge saved assignment with any other still-in-flight step ticks on the same assignment
      const finalAssignment: Assignment = {
        ...toSave,
        subTasks: toSave.subTasks.map(st => {
          const otherPending = pendingSubTaskTicksRef.current.get(`${assignmentId}:${st.id}`);
          return otherPending ?? st;
        })
      };
      assignmentsRef.current = assignmentsRef.current.map(a => (a.id === assignmentId ? finalAssignment : a));
      setAssignments(prev => prev.map(a => (a.id === assignmentId ? finalAssignment : a)));
      return { ok: true };
    } finally {
      markAssignmentPending(assignmentId, -1);
    }
  };

  const updateAssignmentSubTasks = async (
    assignmentId: string,
    transform: (current: SubTask[]) => SubTask[]
  ): Promise<{ ok: boolean; error?: string }> => {
    const current = assignmentsRef.current.find(a => a.id === assignmentId);
    if (!current) return { ok: false, error: 'Assignment not found' };

    const optimisticSubTasks = transform(current.subTasks || []);
    markAssignmentPending(assignmentId, 1);

    assignmentsRef.current = assignmentsRef.current.map(a =>
      a.id === assignmentId ? { ...a, subTasks: optimisticSubTasks } : a
    );
    setAssignments(prev =>
      prev.map(a => (a.id === assignmentId ? { ...a, subTasks: optimisticSubTasks } : a))
    );

    const rollback = () => {
      assignmentsRef.current = assignmentsRef.current.map(a =>
        a.id === assignmentId ? current : a
      );
      setAssignments(prev =>
        prev.map(a => (a.id === assignmentId ? current : a))
      );
    };

    try {
      const fetched = await dbService.fetchAssignmentById(assignmentId);
      if (!fetched.ok) {
        rollback();
        return { ok: false, error: fetched.error || 'Failed to read latest assignment' };
      }
      const latestBase = fetched.assignment ?? current;
      const toSave: Assignment = {
        ...latestBase,
        subTasks: transform(latestBase.subTasks || []),
      };
      const saveRes = await dbService.upsertAssignment(toSave);
      if (!saveRes.ok) {
        rollback();
        return saveRes;
      }
      assignmentsRef.current = assignmentsRef.current.map(a => (a.id === assignmentId ? toSave : a));
      setAssignments(prev => prev.map(a => (a.id === assignmentId ? toSave : a)));
      return { ok: true };
    } finally {
      markAssignmentPending(assignmentId, -1);
    }
  };

  const addMilestone = (assignmentId: string, title: string, targetDate: string) => {
    const newMilestone: Milestone = {
      id: `m-${Date.now()}`,
      title,
      targetDate,
      isCompleted: false
    };
    return saveAssignmentChange(assignmentId, a => ({ ...a, milestones: [...a.milestones, newMilestone] }));
  };

  const toggleMilestone = (assignmentId: string, milestoneId: string) => {
    return saveAssignmentChange(assignmentId, a => ({
      ...a,
      milestones: a.milestones.map(m => m.id === milestoneId ? { ...m, isCompleted: !m.isCompleted } : m)
    }));
  };

  const addAssignmentDeliverable = (assignmentId: string, title: string, linkUrl?: string, notes?: string) => {
    const newDeliverable: Deliverable = {
      id: `del-${Date.now()}`,
      title,
      linkUrl,
      submittedByUserId: currentUser?.id || '',
      submittedByUserName: currentUser?.name || 'System',
      submittedAt: new Date().toISOString(),
      status: 'pending',
      notes
    };
    return saveAssignmentChange(assignmentId, a => ({ ...a, deliverables: [newDeliverable, ...a.deliverables] }));
  };

  const addAssignmentComment = async (
    assignmentId: string,
    text: string
  ): Promise<{ ok: boolean; error?: string; missingFunction?: boolean }> => {
    const cleanText = text.trim();
    if (!cleanText || cleanText.length > 1000) {
      return { ok: false, error: 'Message must be 1-1000 characters.' };
    }

    const fallbackComment: Comment = {
      id: `c-${Date.now()}`,
      userId: currentUser?.id || '',
      userName: currentUser?.name || 'System',
      userAvatar: currentUser?.avatarUrl,
      userRole: currentUser?.roleTier || currentUser?.role || 'member',
      text: cleanText,
      timestamp: new Date().toISOString()
    };

    if (!isManagementWriter) {
      markAssignmentPending(assignmentId, 1);
      try {
        const rpcRes = await dbService.rpcAddAssignmentComment(assignmentId, cleanText);
        if (!rpcRes.ok) {
          return { ok: false, error: rpcRes.error, missingFunction: rpcRes.missingFunction };
        }
        const raw = rpcRes.data && typeof rpcRes.data === 'object' ? rpcRes.data : null;
        const createdComment: Comment = {
          id: raw?.id || fallbackComment.id,
          userId: raw?.userId ?? raw?.user_id ?? fallbackComment.userId,
          userName: raw?.userName ?? raw?.user_name ?? fallbackComment.userName,
          userAvatar: raw?.userAvatar ?? raw?.user_avatar ?? fallbackComment.userAvatar,
          userRole: raw?.userRole ?? raw?.user_role ?? fallbackComment.userRole,
          text: raw?.text ?? raw?.body ?? fallbackComment.text,
          timestamp: raw?.timestamp ?? raw?.created_at ?? fallbackComment.timestamp,
        };
        assignmentsRef.current = assignmentsRef.current.map(a =>
          a.id === assignmentId
            ? { ...a, comments: [...(a.comments || []), createdComment] }
            : a
        );
        setAssignments(prev =>
          prev.map(a =>
            a.id === assignmentId
              ? { ...a, comments: [...(a.comments || []), createdComment] }
              : a
          )
        );
        return { ok: true };
      } finally {
        markAssignmentPending(assignmentId, -1);
      }
    }

    return saveAssignmentChange(assignmentId, a => ({ ...a, comments: [...a.comments, fallbackComment] }));
  };

  // ── CERTIFICATE & TEMPLATE ACTIONS ────────────────────────────────────────

  const certificateTemplates = useMemo(
    () =>
      siteContent?.certificateTemplates && siteContent.certificateTemplates.length > 0
        ? siteContent.certificateTemplates
        : DEFAULT_SITE_CONTENT.certificateTemplates || [],
    [siteContent?.certificateTemplates]
  );

  const defaultFallbackTemplate: CertificateTemplate = certificateTemplates[0] || {
    id: 'tpl-offer',
    name: 'Internship Offer Letter',
    type: 'offer_letter',
    documentTitle: 'Internship Offer Letter',
    badgeText: 'Official Verified Offer',
    defaultDuration: '45 Days (Remote)',
    introParagraph: 'We are pleased to offer you a 45-day internship at DigiHust as a {{roleTitle}}. This period will serve as both a learning opportunity and a practical evaluation for potential inclusion in our core managed squads.',
    bulletPoints: [
      'Quality of work',
      'Meeting deadlines',
      'Communication & teamwork',
      'Problem-solving',
      'Ability to follow client requirements'
    ],
    revenueClause: 'Successful interns may be selected for the DigiHust core team and assigned real client projects. Compensation will be project-based, with independent project contributors generally receiving 65–70% of the project budget, according to DigiHust\'s revenue-sharing policy.',
    closingParagraph: 'This internship does not guarantee permanent placement. Continued collaboration will be based on performance, reliability, professionalism, and project requirements. We look forward to having you on board.',
    signatoryName: 'Mahad Abbas',
    signatoryTitle: 'Founder & CEO',
    watermarkText: 'DigiHust',
    contactEmail: 'contact@digihust.com',
    contactPhone: '+92 300 1234567',
    contactAddress: 'Islamabad / Global Remote Operations',
    createdAt: '2026-08-20'
  };

  const createCertificateTemplate = (templateData: Omit<CertificateTemplate, 'id' | 'createdAt'>): CertificateTemplate => {
    const newTpl: CertificateTemplate = {
      ...templateData,
      id: `tpl-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      createdAt: new Date().toISOString().split('T')[0]
    };

    const newContent = commitSiteContent((prev) => ({
      ...prev,
      certificateTemplates: [...(prev.certificateTemplates || certificateTemplates), newTpl]
    }));
    if (newContent) persistSiteContent(newContent);

    const auditEntry: SecurityAuditLog = {
      id: `audit-${Date.now()}`,
      timestamp: new Date().toISOString(),
      actorId: currentUser?.id || '',
      actorName: currentUser?.name || 'System',
      actorRole: currentTier,
      action: 'CMS_UPDATED',
      details: `Created new certificate template: ${newTpl.name}`
    };
    setAuditLogs(prev => [auditEntry, ...prev]);
    dbService.insertAuditLog(auditEntry);

    return newTpl;
  };

  const updateCertificateTemplate = (templateId: string, updates: Partial<CertificateTemplate>) => {
    const newContent = commitSiteContent((prev) => ({
      ...prev,
      certificateTemplates: (prev.certificateTemplates || certificateTemplates).map(t => t.id === templateId ? { ...t, ...updates } : t)
    }));
    if (newContent) persistSiteContent(newContent);
  };

  const deleteCertificateTemplate = (templateId: string) => {
    const newContent = commitSiteContent((prev) => ({
      ...prev,
      certificateTemplates: (prev.certificateTemplates || certificateTemplates).filter(t => t.id !== templateId)
    }));
    if (newContent) persistSiteContent(newContent);
  };

  const generateMemberCertificate = (memberId: string, templateId?: string, overrides?: Partial<Certificate>): Certificate => {
    const member = users.find(u => u.id === memberId);
    const template = certificateTemplates.find(t => t.id === templateId) || certificateTemplates[0] || defaultFallbackTemplate;

    const uuidPrefix = template?.type === 'offer_letter' ? 'off' : template?.type === 'completion_certificate' ? 'cmp' : 'exp';
    const uuidToken = `cert-${uuidPrefix}-${Math.random().toString(36).substring(2, 10)}-${Date.now().toString(36)}`;

    const newCert: Certificate = {
      id: uuidToken,
      templateId: template?.id,
      memberId: member?.id || memberId,
      memberName: member?.name || overrides?.memberName || 'Specialist',
      memberDghId: member?.memberId || overrides?.memberDghId || 'DGH2600101',
      type: template?.type || overrides?.type || 'offer_letter',
      documentTitle: overrides?.documentTitle || template?.documentTitle || template?.name,
      roleTitle: overrides?.roleTitle || member?.title || 'Specialist',
      startDate: overrides?.startDate || new Date().toISOString().split('T')[0],
      endDate: overrides?.endDate,
      issuedDate: new Date().toISOString().split('T')[0],
      status: 'valid',
      clientName: overrides?.clientName || 'DigiHust Engineering Squad Core',
      projectDetails: overrides?.projectDetails || 'Assigned to enterprise trial milestones and client deliverables under managed SLA standards.',
      issuedBy: `${currentUser?.name || 'Management'}, ${currentUser?.roleTier?.toUpperCase() || 'Management'}`,
      qrCodeUrl: `/verify/${uuidToken}`,
      durationText: overrides?.durationText || template?.defaultDuration || '45 Days (Remote)',
      stipendTerms: overrides?.stipendTerms || template?.revenueClause,
      evaluationCriteria: overrides?.evaluationCriteria || template?.bulletPoints,
      introParagraph: overrides?.introParagraph || template?.introParagraph,
      closingParagraph: overrides?.closingParagraph || template?.closingParagraph,
      signatoryName: overrides?.signatoryName || template?.signatoryName || 'Mahad Abbas',
      signatoryTitle: overrides?.signatoryTitle || template?.signatoryTitle || 'Founder & CEO',
      watermarkText: overrides?.watermarkText || template?.watermarkText || 'DigiHust',
      contactEmail: overrides?.contactEmail || template?.contactEmail || 'contact@digihust.com',
      contactPhone: overrides?.contactPhone || template?.contactPhone || '+92 300 1234567',
      contactAddress: overrides?.contactAddress || template?.contactAddress || 'Islamabad / Global Remote Operations',
      ...overrides
    };

    setCertificates(prev => [newCert, ...prev]);
    dbService.upsertCertificate(newCert);

    const auditEntry: SecurityAuditLog = {
      id: `audit-${Date.now()}`,
      timestamp: new Date().toISOString(),
      actorId: currentUser?.id || '',
      actorName: currentUser?.name || 'System',
      actorRole: currentTier,
      action: 'CERTIFICATE_ISSUED',
      targetId: newCert.memberId,
      targetName: newCert.memberName,
      details: `Generated ${newCert.documentTitle || newCert.type} for ${newCert.memberName} (${newCert.memberDghId}) with unique QR code.`
    };
    setAuditLogs(prev => [auditEntry, ...prev]);
    dbService.insertAuditLog(auditEntry);

    return newCert;
  };

  const issueCertificate = (certData: Omit<Certificate, 'id' | 'issuedDate' | 'status' | 'qrCodeUrl'>): Certificate => {
    const uuidToken = `cert-${certData.type === 'offer_letter' ? 'off' : 'exp'}-${Math.random().toString(36).substring(2, 10)}-${Date.now().toString(36)}`;
    const newCert: Certificate = {
      ...certData,
      id: uuidToken,
      issuedDate: new Date().toISOString().split('T')[0],
      status: 'valid',
      qrCodeUrl: `/verify/${uuidToken}`
    };
    setCertificates(prev => [newCert, ...prev]);
    dbService.upsertCertificate(newCert);

    // Record in Security Audit Logs
    const auditEntry: SecurityAuditLog = {
      id: `audit-${Date.now()}`,
      timestamp: new Date().toISOString(),
      actorId: currentUser?.id || '',
      actorName: currentUser?.name || 'System',
      actorRole: currentTier,
      action: 'CERTIFICATE_ISSUED',
      targetId: certData.memberId,
      targetName: certData.memberName,
      details: `Issued ${certData.type.replace('_', ' ')} to ${certData.memberName} (${certData.memberDghId}) for ${certData.clientName}.`
    };
    setAuditLogs(prev => [auditEntry, ...prev]);
    dbService.insertAuditLog(auditEntry);

    return newCert;
  };

  // PERF-003: build the saved row outside the state updater (updaters stay side-effect free)
  const saveCertificateChange = (certId: string, change: (c: Certificate) => Certificate) => {
    const current = certificates.find(c => c.id === certId);
    if (!current) return;
    const updated = change(current);
    setCertificates(prev => prev.map(c => (c.id === certId ? updated : c)));
    dbService.upsertCertificate(updated);
  };

  const revokeCertificate = (certId: string, reason?: string) => {
    saveCertificateChange(certId, c => ({ ...c, status: 'revoked' as const, revocationReason: reason || 'Revoked by Executive Management' }));
    const cert = certificates.find(c => c.id === certId);
    if (cert) {
      const auditEntry: SecurityAuditLog = {
        id: `audit-${Date.now()}`,
        timestamp: new Date().toISOString(),
        actorId: currentUser?.id || '',
        actorName: currentUser?.name || 'System',
        actorRole: currentTier,
        action: 'CERTIFICATE_REVOKED',
        targetId: cert.memberId,
        targetName: cert.memberName,
        details: `Revoked certificate ${certId}. Reason: ${reason || 'Executive discretion'}`
      };
      setAuditLogs(prev => [auditEntry, ...prev]);
      dbService.insertAuditLog(auditEntry);
    }
  };

  const restoreCertificate = (certId: string) => {
    saveCertificateChange(certId, c => ({ ...c, status: 'valid' as const, revocationReason: undefined }));
  };

  const attachMemberDriveDocument = (
    memberUserId: string,
    data: {
      type: CertificateType;
      documentTitle: string;
      driveUrl: string;
      isLocked?: boolean;
      isHidden?: boolean;
      durationText?: string;
      notes?: string;
    }
  ): Certificate => {
    const member = users.find(u => u.id === memberUserId);
    const uuidToken = `doc-${data.type === 'offer_letter' ? 'off' : 'cert'}-${Math.random().toString(36).substring(2, 10)}-${Date.now().toString(36)}`;

    const newDoc: Certificate = {
      id: uuidToken,
      memberId: member?.id || memberUserId,
      memberName: member?.name || 'Specialist',
      memberDghId: member?.memberId || 'DGH2600001',
      type: data.type,
      documentTitle: data.documentTitle,
      roleTitle: member?.title || 'Specialist',
      issuedDate: new Date().toISOString().split('T')[0],
      status: 'valid',
      isLocked: data.isLocked ?? true, // Locked by default until Management releases it
      isHidden: Boolean(data.isHidden), // Completely hidden or visible as pending
      releasedAt: data.isLocked === false ? new Date().toISOString() : undefined,
      driveUrl: data.driveUrl,
      durationText: data.durationText || '45 Days (Remote)',
      notes: data.notes,
      clientName: 'DigiHust Operations & Client Delivery Core',
      projectDetails: 'Official credential document verified by DigiHust Executive Management.',
      issuedBy: `${currentUser?.name || 'Management'}, ${currentUser?.roleTier?.toUpperCase() || 'Management'}`,
      qrCodeUrl: `/verify/${uuidToken}`
    };

    setCertificates(prev => [newDoc, ...prev]);
    dbService.upsertCertificate(newDoc);

    const auditEntry: SecurityAuditLog = {
      id: `audit-${Date.now()}`,
      timestamp: new Date().toISOString(),
      actorId: currentUser?.id || '',
      actorName: currentUser?.name || 'System',
      actorRole: currentTier,
      action: 'CERTIFICATE_ISSUED',
      targetId: newDoc.memberId,
      targetName: newDoc.memberName,
      details: `Attached ${newDoc.documentTitle} (${newDoc.isLocked ? (newDoc.isHidden ? 'Locked & Hidden' : 'Locked & Visible') : 'Released'}) for ${newDoc.memberName}.`
    };
    setAuditLogs(prev => [auditEntry, ...prev]);
    dbService.insertAuditLog(auditEntry);
    showToast(`${newDoc.documentTitle} linked for ${newDoc.memberName}.`, 'success', 'Credential Attached');

    return newDoc;
  };

  const toggleCertificateLock = (certId: string, isLocked: boolean) => {
    saveCertificateChange(certId, c => ({
      ...c,
      isLocked,
      releasedAt: !isLocked ? (c.releasedAt || new Date().toISOString()) : undefined
    }));

    const cert = certificates.find(c => c.id === certId);
    if (cert) {
      const auditEntry: SecurityAuditLog = {
        id: `audit-${Date.now()}`,
        timestamp: new Date().toISOString(),
        actorId: currentUser?.id || '',
        actorName: currentUser?.name || 'System',
        actorRole: currentTier,
        action: isLocked ? 'CERTIFICATE_REVOKED' : 'CMS_UPDATED',
        targetId: cert.memberId,
        targetName: cert.memberName,
        details: `${isLocked ? 'Locked / Held' : 'Released to Portal'} document ${cert.documentTitle || cert.type} for ${cert.memberName}.`
      };
      setAuditLogs(prev => [auditEntry, ...prev]);
      dbService.insertAuditLog(auditEntry);
      showToast(`${cert.documentTitle || 'Document'} is now ${isLocked ? 'Locked' : 'Released to Portal'}.`, isLocked ? 'info' : 'success');
    }
  };

  const toggleCertificateHidden = (certId: string, isHidden: boolean) => {
    saveCertificateChange(certId, c => ({ ...c, isHidden }));

    const cert = certificates.find(c => c.id === certId);
    if (cert) {
      const auditEntry: SecurityAuditLog = {
        id: `audit-${Date.now()}`,
        timestamp: new Date().toISOString(),
        actorId: currentUser?.id || '',
        actorName: currentUser?.name || 'System',
        actorRole: currentTier,
        action: 'CMS_UPDATED',
        targetId: cert.memberId,
        targetName: cert.memberName,
        details: `Visibility set to ${isHidden ? 'Completely Hidden' : 'Visible in Portal'} for ${cert.documentTitle || cert.type}.`
      };
      setAuditLogs(prev => [auditEntry, ...prev]);
      dbService.insertAuditLog(auditEntry);
      showToast(`${cert.documentTitle || 'Document'} is now ${isHidden ? 'Completely Hidden from Member' : 'Visible in Member Portal'}.`, 'info');
    }
  };

  const updateCertificateDriveUrl = (certId: string, driveUrl: string, documentTitle?: string, isLocked?: boolean, isHidden?: boolean) => {
    saveCertificateChange(certId, c => ({
      ...c,
      driveUrl,
      documentTitle: documentTitle || c.documentTitle,
      isLocked: isLocked !== undefined ? isLocked : c.isLocked,
      isHidden: isHidden !== undefined ? isHidden : c.isHidden
    }));
    showToast('Document updated and synced to cloud.', 'success');
  };

  const deleteCertificate = (certId: string) => {
    setCertificates(prev => prev.filter(c => c.id !== certId));
    dbService.deleteCertificate(certId);
    showToast('Certificate removed from registry.', 'info', 'Certificate Deleted');
  };

  // ── ANNOUNCEMENT ACTIONS ──────────────────────────────────────────────────

  const postAnnouncement = (announcementData: Omit<Announcement, 'id' | 'postedBy' | 'postedByName' | 'postedByRole' | 'postedAt'>) => {
    const newAnnouncement: Announcement = {
      ...announcementData,
      id: `ann-${Date.now()}`,
      postedBy: currentUser?.id || '',
      postedByName: currentUser?.name || 'Management',
      postedByRole: currentUser?.roleTier || (currentUser?.role === 'management' ? 'ceo' : 'group_leader'),
      postedAt: new Date().toISOString()
    };
    setAnnouncements(prev => [newAnnouncement, ...prev]);
    dbService.upsertAnnouncement(newAnnouncement);
  };

  const deleteAnnouncement = (announcementId: string) => {
    setAnnouncements(prev => prev.filter(a => a.id !== announcementId));
    dbService.deleteAnnouncement(announcementId);
  };

  // ── PEOPLE & COMMUNITY MANAGEMENT ACTIONS (STRICT EXECUTIVE GOVERNANCE) ────

  const updateUserProfile = async (
    userId: string,
    updates: Partial<User>
  ): Promise<{ success: boolean; error?: string }> => {
    let normalizedUpdates = updates;
    if (updates.email !== undefined) {
      const emailCheck = validateMemberEmail(updates.email);
      if (!emailCheck.valid) {
        return { success: false, error: emailCheck.error || 'Please enter a valid email address.' };
      }
      normalizedUpdates = { ...updates, email: emailCheck.email };
    }

    // Build the saved row outside the state updater (updaters must stay side-effect free)
    const base = users.find(u => u.id === userId) || (currentUser?.id === userId ? currentUser : undefined);

    setUsers(prev => prev.map(u => (u.id === userId ? { ...u, ...normalizedUpdates } : u)));
    realtimeSync.broadcast('USERS_UPDATED', users.map(u => (u.id === userId ? { ...u, ...normalizedUpdates } : u)));

    if (currentUser && currentUser.id === userId) {
      setCurrentUser(prev => (prev ? { ...prev, ...normalizedUpdates } : null));
    }

    realtimeSync.broadcast('PROFILE_UPDATED', { userId, updates: normalizedUpdates });

    if (!base) return { success: false, error: 'User not found.' };
    return dbService.upsertUser({ ...base, ...normalizedUpdates });
  };

  // PERF-003: build the saved row outside the state updater (updaters stay side-effect free)
  const saveUserChange = (userId: string, change: (u: User) => User) => {
    const current = users.find(u => u.id === userId);
    if (!current) return;
    const updated = change(current);
    setUsers(prev => prev.map(u => (u.id === userId ? updated : u)));
    dbService.upsertUser(updated);
  };

  const changeUserStatus = (userId: string, newStatus: UserStatus, reason: string, changedBy: string) => {
    saveUserChange(userId, u => {
      const log = {
        timestamp: new Date().toISOString(),
        from: u.status,
        to: newStatus,
        reason,
        changedBy
      };
      return {
        ...u,
        status: newStatus,
        statusHistory: [log, ...(u.statusHistory || [])]
      };
    });
  };

  const loadUserNotes = useCallback(
    async (
      targetUserId?: string,
      options?: { force?: boolean; minIntervalMs?: number }
    ): Promise<{ success: boolean; data?: UserNote[]; error?: string }> => {
      const resolvedTargetId = (targetUserId || currentUser?.id || '').trim();
      if (!currentUser || !resolvedTargetId) {
        return { success: false, error: 'Not signed in.' };
      }

      const isManagerTier = currentTier === 'ceo' || currentTier === 'manager';
      if (!isManagerTier && resolvedTargetId !== currentUser.id) {
        return { success: true, data: [] };
      }

      const minIntervalMs = options?.minIntervalMs ?? 0;
      const lastAt = lastNotesFetchAtRef.current[resolvedTargetId] || 0;
      if (!options?.force && minIntervalMs > 0 && Date.now() - lastAt < minIntervalMs) {
        return { success: true, data: userNotesByTarget[resolvedTargetId] || [] };
      }

      const inFlight = notesInFlightRef.current[resolvedTargetId];
      if (inFlight && !options?.force) {
        return inFlight;
      }

      const promise = (async () => {
        setNotesLoadingTargets((prev) => ({ ...prev, [resolvedTargetId]: true }));
        const res = await dbService.fetchUserNotes(resolvedTargetId);
        lastNotesFetchAtRef.current[resolvedTargetId] = Date.now();
        setNotesLoadingTargets((prev) => ({ ...prev, [resolvedTargetId]: false }));
        delete notesInFlightRef.current[resolvedTargetId];

        if (typeof res.notesAvailable === 'boolean') {
          setNotesAvailable(res.notesAvailable);
        }
        if (res.success && res.data) {
          setUserNotesByTarget((prev) => ({
            ...prev,
            [resolvedTargetId]: res.data || [],
          }));
          return { success: true, data: res.data };
        }
        return { success: false, error: res.error || 'Could not load notes.' };
      })();

      notesInFlightRef.current[resolvedTargetId] = promise;
      return promise;
    },
    [currentUser, currentTier, userNotesByTarget]
  );

  const loadAllUserNotesForManager = useCallback(
    async (
      options?: { force?: boolean; minIntervalMs?: number }
    ): Promise<{ success: boolean; data?: UserNote[]; error?: string }> => {
      const isManagerTier = currentTier === 'ceo' || currentTier === 'manager';
      if (!currentUser || !isManagerTier) {
        return { success: true, data: [] };
      }

      const minIntervalMs = options?.minIntervalMs ?? 0;
      if (!options?.force && minIntervalMs > 0 && Date.now() - lastAllNotesFetchAtRef.current < minIntervalMs) {
        return { success: true, data: allManagerNotes };
      }

      const res = await dbService.fetchUserNotes();
      lastAllNotesFetchAtRef.current = Date.now();
      if (typeof res.notesAvailable === 'boolean') {
        setNotesAvailable(res.notesAvailable);
      }
      if (res.success && res.data) {
        setAllManagerNotes(res.data);
        return { success: true, data: res.data };
      }
      return { success: false, error: res.error || 'Could not load notes.' };
    },
    [currentUser, currentTier, allManagerNotes]
  );

  const loadInternTasks = useCallback(
    async (
      options?: { force?: boolean; minIntervalMs?: number }
    ): Promise<{ success: boolean; data?: InternTask[]; error?: string }> => {
      if (!currentUser) {
        return { success: false, error: 'Not signed in.' };
      }
      const canSee =
        currentTier === 'ceo' ||
        currentTier === 'manager' ||
        currentTier === 'group_leader' ||
        isInternUser(currentUser);
      if (!canSee) {
        return { success: true, data: [] };
      }

      const minIntervalMs = options?.minIntervalMs ?? 0;
      if (!options?.force && minIntervalMs > 0 && Date.now() - lastInternTasksFetchAtRef.current < minIntervalMs) {
        return { success: true, data: internTasks };
      }

      if (internTasksInFlightRef.current && !options?.force) {
        return internTasksInFlightRef.current;
      }

      const promise = (async () => {
        setInternTasksLoading(true);
        const res = await dbService.fetchInternTasks();
        lastInternTasksFetchAtRef.current = Date.now();
        setInternTasksLoading(false);
        internTasksInFlightRef.current = null;

        if (typeof res.internTasksAvailable === 'boolean') {
          setInternTasksAvailable(res.internTasksAvailable);
        }
        if (typeof res.internTaskLinksAvailable === 'boolean') {
          setInternTaskLinksAvailable(res.internTaskLinksAvailable);
        }
        if (res.success && res.data) {
          setInternTasks(res.data);
          return { success: true, data: res.data };
        }
        return { success: false, error: res.error || 'Could not load intern tasks.' };
      })();

      internTasksInFlightRef.current = promise;
      return promise;
    },
    [currentUser, currentTier, internTasks]
  );

  const createInternTaskAction = async (
    input: {
      internUserId: string;
      title: string;
      description?: string | null;
      dueDate?: string | null;
      steps: ReadonlyArray<{ title: string }>;
      links?: ReadonlyArray<{ label: string }>;
    },
    options?: { silentErrorToast?: boolean }
  ): Promise<{ success: boolean; data?: InternTask; error?: string }> => {
    const isAllowed =
      currentTier === 'ceo' || currentTier === 'manager' || currentTier === 'group_leader';
    if (!currentUser || !isAllowed) {
      const error = 'Only managers and squad leaders can create intern tasks.';
      if (!options?.silentErrorToast) showToast(error, 'error');
      return { success: false, error };
    }

    const internUser = users.find((u) => u.id === input.internUserId);
    if (!internUser || !isInternUser(internUser)) {
      const error = 'Tasks can only be created for interns.';
      if (!options?.silentErrorToast) showToast(error, 'error');
      return { success: false, error };
    }

    const internGroupId = internUser.groupId || currentUser.groupId || 'tech';
    if (
      currentTier === 'group_leader' &&
      currentUser.groupId &&
      internUser.groupId &&
      internUser.groupId !== currentUser.groupId
    ) {
      const error = 'Squad leaders can only create tasks for interns in their own squad.';
      if (!options?.silentErrorToast) showToast(error, 'error');
      return { success: false, error };
    }

    const res = await dbService.createInternTask({
      internUserId: internUser.id,
      groupId: internGroupId,
      title: input.title,
      description: input.description,
      dueDate: input.dueDate,
      steps: input.steps,
      links: input.links,
      createdByUserId: currentUser.id,
      createdByName: currentUser.name,
    });

    if (typeof res.internTasksAvailable === 'boolean') {
      setInternTasksAvailable(res.internTasksAvailable);
    }
    if (typeof res.internTaskLinksAvailable === 'boolean') {
      setInternTaskLinksAvailable(res.internTaskLinksAvailable);
    }
    if (!res.success || !res.data) {
      const errMsg = res.error || 'Could not create intern task.';
      if (!options?.silentErrorToast) showToast(errMsg, 'error');
      return { success: false, error: errMsg };
    }

    const created = res.data;
    setInternTasks((prev) => [created, ...prev]);
    return { success: true, data: created };
  };

  const updateInternTaskAction = async (
    taskId: string,
    fields: { title: string; description?: string | null; dueDate?: string | null },
    nextSteps: ReadonlyArray<{ id?: string; title: string }>,
    nextLinks?: ReadonlyArray<{ id?: string; label: string }>
  ): Promise<{ success: boolean; data?: InternTask; error?: string }> => {
    const isAllowed =
      currentTier === 'ceo' || currentTier === 'manager' || currentTier === 'group_leader';
    if (!currentUser || !isAllowed) {
      return { success: false, error: 'Permission denied.' };
    }

    const existing = internTasks.find((t) => t.id === taskId);
    if (!existing) return { success: false, error: 'Task not found.' };

    const taskRes = await dbService.updateInternTask(taskId, fields);
    if (typeof taskRes.internTasksAvailable === 'boolean') {
      setInternTasksAvailable(taskRes.internTasksAvailable);
    }
    if (!taskRes.success || !taskRes.data) {
      const errMsg = taskRes.error || 'Could not update task.';
      showToast(errMsg, 'error');
      return { success: false, error: errMsg };
    }

    const stepsRes = await dbService.replaceInternTaskSteps(taskId, existing.steps, nextSteps);
    if (!stepsRes.success || !stepsRes.data) {
      const errMsg = stepsRes.error || 'Could not update task steps.';
      showToast(errMsg, 'error');
      return { success: false, error: errMsg };
    }

    let finalLinks = taskRes.data.links || existing.links || [];
    if (nextLinks && internTaskLinksAvailable) {
      const linksRes = await dbService.replaceInternTaskLinks(
        taskId,
        existing.links || [],
        nextLinks
      );
      if (typeof linksRes.internTaskLinksAvailable === 'boolean') {
        setInternTaskLinksAvailable(linksRes.internTaskLinksAvailable);
      }
      if (linksRes.success && linksRes.data) {
        finalLinks = linksRes.data;
      } else if (linksRes.internTaskLinksAvailable !== false) {
        const errMsg = linksRes.error || 'Could not update links.';
        showToast(errMsg, 'error');
        return { success: false, error: errMsg };
      }
    }

    const updated: InternTask = { ...taskRes.data, steps: stepsRes.data, links: finalLinks };
    setInternTasks((prev) => prev.map((t) => (t.id === taskId ? updated : t)));
    return { success: true, data: updated };
  };

  const submitInternTaskLinkAction = async (
    taskId: string,
    linkId: string,
    url: string
  ): Promise<{ success: boolean; error?: string }> => {
    if (!currentUser) {
      return { success: false, error: 'Not signed in.' };
    }
    const cleanUrl = url.trim();
    const res = await dbService.submitInternTaskLink(linkId, cleanUrl);
    if (typeof res.internTaskLinksAvailable === 'boolean') {
      setInternTaskLinksAvailable(res.internTaskLinksAvailable);
    }
    if (!res.success) {
      const errMsg = res.error || 'Could not submit link.';
      showToast(errMsg, 'error');
      return { success: false, error: errMsg };
    }

    const nowIso = new Date().toISOString();
    setInternTasks((prev) =>
      prev.map((task) => {
        if (task.id !== taskId) return task;
        return {
          ...task,
          links: (task.links || []).map((link) =>
            link.id === linkId ? { ...link, url: cleanUrl, submittedAt: nowIso } : link
          ),
        };
      })
    );
    showToast('Link submitted.', 'success');
    return { success: true };
  };

  const setInternTaskStepScoreAction = async (
    taskId: string,
    stepId: string,
    score: number | null
  ): Promise<{ success: boolean; data?: InternTaskStep; error?: string }> => {
    const isAllowed =
      currentTier === 'ceo' || currentTier === 'manager' || currentTier === 'group_leader';
    if (!currentUser || !isAllowed) {
      return { success: false, error: 'Only managers and squad leaders can score steps.' };
    }

    const res = await dbService.setStepScore(stepId, score, {
      userId: currentUser.id,
      userName: currentUser.name,
    });
    if (typeof res.internTasksAvailable === 'boolean') {
      setInternTasksAvailable(res.internTasksAvailable);
    }
    if (!res.success || !res.data) {
      const errMsg = res.error || 'Could not save score.';
      showToast(errMsg, 'error');
      return { success: false, error: errMsg };
    }

    const updatedStep = res.data;
    setInternTasks((prev) =>
      prev.map((task) => {
        if (task.id !== taskId) return task;
        return {
          ...task,
          steps: task.steps.map((s) => (s.id === stepId ? updatedStep : s)),
        };
      })
    );
    return { success: true, data: updatedStep };
  };

  const setInternTaskRemarksAction = async (
    taskId: string,
    remarks: string
  ): Promise<{ success: boolean; data?: InternTask; error?: string }> => {
    const isAllowed =
      currentTier === 'ceo' || currentTier === 'manager' || currentTier === 'group_leader';
    if (!currentUser || !isAllowed) {
      return { success: false, error: 'Only managers and squad leaders can update remarks.' };
    }

    const res = await dbService.setTaskRemarks(taskId, remarks, currentUser.name);
    if (typeof res.internTasksAvailable === 'boolean') {
      setInternTasksAvailable(res.internTasksAvailable);
    }
    if (!res.success || !res.data) {
      const errMsg = res.error || 'Could not save remarks.';
      showToast(errMsg, 'error');
      return { success: false, error: errMsg };
    }

    const updatedTask = res.data;
    setInternTasks((prev) => prev.map((t) => (t.id === taskId ? updatedTask : t)));
    return { success: true, data: updatedTask };
  };

  const deleteInternTaskAction = async (
    taskId: string
  ): Promise<{ success: boolean; error?: string }> => {
    const isAllowed =
      currentTier === 'ceo' || currentTier === 'manager' || currentTier === 'group_leader';
    if (!currentUser || !isAllowed) {
      return { success: false, error: 'Permission denied.' };
    }

    const res = await dbService.deleteInternTask(taskId);
    if (typeof res.internTasksAvailable === 'boolean') {
      setInternTasksAvailable(res.internTasksAvailable);
    }
    if (!res.success) {
      const errMsg = res.error || 'Could not delete task.';
      showToast(errMsg, 'error');
      return { success: false, error: errMsg };
    }

    setInternTasks((prev) => prev.filter((t) => t.id !== taskId));
    showToast('Task deleted.', 'info');
    return { success: true };
  };

  const refreshPortalNotifications = useCallback(
    async (options?: { force?: boolean; minIntervalMs?: number }): Promise<void> => {
      if (!currentUser) return;
      const minIntervalMs = options?.minIntervalMs ?? 60_000;
      const now = Date.now();
      if (!options?.force && minIntervalMs > 0 && now - lastPortalRefreshAtRef.current < minIntervalMs) {
        return;
      }
      lastPortalRefreshAtRef.current = now;

      const isManagerTier = currentTier === 'ceo' || currentTier === 'manager';
      await Promise.all([
        syncCloudDataRef.current ? syncCloudDataRef.current(true) : Promise.resolve(),
        isManagerTier
          ? loadAllUserNotesForManager({ force: options?.force, minIntervalMs })
          : loadUserNotes(currentUser.id, { force: options?.force, minIntervalMs }),
        loadInternTasks({ force: options?.force, minIntervalMs }),
      ]);
    },
    [currentUser, currentTier, loadAllUserNotesForManager, loadUserNotes, loadInternTasks]
  );

  const addUserNote = async (
    userId: string,
    text: string,
    kind: UserNoteKind = 'message'
  ): Promise<{ success: boolean; error?: string }> => {
    const isManagerTier = currentTier === 'ceo' || currentTier === 'manager';
    if (!currentUser || !isManagerTier) {
      const error = 'Only management can send notes.';
      showToast(error, 'error');
      return { success: false, error };
    }

    const res = await dbService.insertUserNote({
      targetUserId: userId,
      authorUserId: currentUser.id,
      authorName: currentUser.name,
      kind,
      body: text,
    });

    if (typeof res.notesAvailable === 'boolean') {
      setNotesAvailable(res.notesAvailable);
    }

    if (!res.success || !res.data) {
      const errMsg = res.error || 'Could not save note.';
      showToast(errMsg, 'error', 'Note Not Sent');
      return { success: false, error: errMsg };
    }

    const inserted = res.data;
    setUserNotesByTarget((prev) => ({
      ...prev,
      [userId]: [inserted, ...(prev[userId] || [])],
    }));
    return { success: true };
  };

  const deleteUserNote = async (
    userId: string,
    noteId: string
  ): Promise<{ success: boolean; error?: string }> => {
    const isManagerTier = currentTier === 'ceo' || currentTier === 'manager';
    if (!currentUser || !isManagerTier) {
      const error = 'Only management can delete notes.';
      showToast(error, 'error');
      return { success: false, error };
    }

    const res = await dbService.deleteUserNote(noteId);
    if (typeof res.notesAvailable === 'boolean') {
      setNotesAvailable(res.notesAvailable);
    }

    if (!res.success) {
      const errMsg = res.error || 'Could not delete note.';
      showToast(errMsg, 'error');
      return { success: false, error: errMsg };
    }

    setUserNotesByTarget((prev) => ({
      ...prev,
      [userId]: (prev[userId] || []).filter((n) => n.id !== noteId),
    }));
    showToast('Note deleted.', 'info');
    return { success: true };
  };

  const markUserNoteRead = useCallback(
    async (noteId: string): Promise<{ success: boolean; error?: string }> => {
      if (!currentUser) return { success: false, error: 'Not signed in.' };
      const res = await dbService.markUserNoteRead(noteId);
      if (typeof res.notesAvailable === 'boolean') {
        setNotesAvailable(res.notesAvailable);
      }
      if (!res.success) {
        const errMsg = res.error || 'Could not mark note as read.';
        showToast(errMsg, 'error');
        return { success: false, error: errMsg };
      }

      const nowIso = new Date().toISOString();
      setUserNotesByTarget((prev) => {
        let changed = false;
        const next: Record<string, UserNote[]> = {};
        for (const [uid, list] of Object.entries(prev)) {
          next[uid] = list.map((note) => {
            if (note.id === noteId && !note.readAt) {
              changed = true;
              return { ...note, readAt: nowIso };
            }
            return note;
          });
        }
        return changed ? next : prev;
      });
      return { success: true };
    },
    [currentUser, showToast]
  );

  const setUserSplitOverride = (userId: string, splitOverride?: SplitOverride) => {
    saveUserChange(userId, u => ({ ...u, splitOverride }));
  };

  const reassignUserSquad = (userId: string, newGroupId?: GroupId) => {
    saveUserChange(userId, u => ({ ...u, groupId: newGroupId }));
  };

  const changeUserRole = (userId: string, newRole: UserRole) => {
    const newTier: UserRoleTier = newRole === 'management' ? 'manager' : newRole === 'group_leader' ? 'group_leader' : 'member';
    saveUserChange(userId, u => ({ ...u, role: newRole, roleTier: newTier }));
  };

  // Strict Executive Authority: Only CEO can modify Role Tiers with logged audit records
  const updateUserRoleWithAuth = (targetUserId: string, newRoleTier: UserRoleTier, reason: string): { success: boolean; error?: string } => {
    if (!PERMISSIONS.canDistributeRoles(currentTier)) {
      return { success: false, error: 'Access Denied: Only Executive CEO authority can distribute roles.' };
    }

    const targetUser = users.find(u => u.id === targetUserId);
    if (!targetUser) return { success: false, error: 'User not found.' };

    const mappedRole: UserRole = (newRoleTier === 'ceo' || newRoleTier === 'manager') ? 'management' : (newRoleTier === 'group_leader' ? 'group_leader' : 'freelancer');

    saveUserChange(targetUserId, u => ({ ...u, roleTier: newRoleTier, role: mappedRole }));

    // Record Security Audit Log
    const auditEntry: SecurityAuditLog = {
      id: `audit-${Date.now()}`,
      timestamp: new Date().toISOString(),
      actorId: currentUser?.id || '',
      actorName: currentUser?.name || 'System',
      actorRole: currentTier,
      action: 'ROLE_MODIFIED',
      targetId: targetUser.id,
      targetName: targetUser.name,
      details: `Changed role tier from ${targetUser.roleTier || targetUser.role} to ${newRoleTier}. Reason: ${reason}`
    };
    setAuditLogs(prev => [auditEntry, ...prev]);
    dbService.insertAuditLog(auditEntry);

    return { success: true };
  };

  const updateUserSquadWithAuth = (targetUserId: string, newGroupId?: GroupId): { success: boolean; error?: string } => {
    if (!PERMISSIONS.canReassignSquad(currentTier)) {
      return { success: false, error: 'Access Denied: Only Executive CEO authority can reassign squads.' };
    }

    const targetUser = users.find(u => u.id === targetUserId);
    if (!targetUser) return { success: false, error: 'User not found.' };

    saveUserChange(targetUserId, u => ({ ...u, groupId: newGroupId }));

    const auditEntry: SecurityAuditLog = {
      id: `audit-${Date.now()}`,
      timestamp: new Date().toISOString(),
      actorId: currentUser?.id || '',
      actorName: currentUser?.name || 'System',
      actorRole: currentTier,
      action: 'SQUAD_REASSIGNED',
      targetId: targetUser.id,
      targetName: targetUser.name,
      details: `Reassigned squad to ${newGroupId || 'None'}.`
    };
    setAuditLogs(prev => [auditEntry, ...prev]);
    dbService.insertAuditLog(auditEntry);

    return { success: true };
  };

  const quickInviteUser = async (
    userData: Omit<User, 'id' | 'completedProjectsCount' | 'totalEarnings' | 'rating' | 'statusHistory' | 'notes' | 'documents'>
  ): Promise<{ success: boolean; newUser?: User; error?: string }> => {
    return createUserAccount(userData);
  };

  const bulkImportMembers = async (importedRows: Partial<User>[]): Promise<{
    count: number;
    skippedCount: number;
    newUsers: User[];
    results: BulkCreateMemberRowResult[];
    error?: string;
  }> => {
    if (!currentUser || (!PERMISSIONS.canCreateUserAccount(currentTier) && currentUser.role !== 'management')) {
      return {
        count: 0,
        skippedCount: importedRows.length,
        newUsers: [],
        results: [],
        error: 'Access Denied: Only CEO Master or Management authority can import members.',
      };
    }
    if (isPreviewMode) {
      return {
        count: 0,
        skippedCount: importedRows.length,
        newUsers: [],
        results: [],
        error: 'Disabled in UI Preview Mode (read-only backend).',
      };
    }

    const payload = importedRows.map((row) => ({
      name: row.name || '',
      email: row.email || '',
      role: row.role,
      roleTier: row.roleTier,
      groupId: row.groupId || 'tech',
      title: row.title || 'Domain Specialist',
      phone: row.phone || '',
      avatarUrl: row.avatarUrl || '',
      specialties: row.specialties || ['Digital Delivery'],
      joinYear: row.joinYear || new Date().getFullYear(),
      status: row.status || 'active',
    }));

    const { bulkCreateInvitedMembers } = await import('../lib/adminMemberService');
    const res = await bulkCreateInvitedMembers(payload);
    if (!res.success) {
      return {
        count: 0,
        skippedCount: importedRows.length,
        newUsers: [],
        results: res.results,
        error: res.error || 'Bulk import failed.',
      };
    }

    if (res.created.length > 0) {
      setUsers(prev => {
        const nextUsers = [...res.created, ...prev];
        realtimeSync.broadcast('USERS_UPDATED', nextUsers);
        return nextUsers;
      });
    }

    return {
      count: res.createdCount,
      skippedCount: res.skippedCount,
      newUsers: res.created,
      results: res.results,
    };
  };

  const sendBatchCredentials = (): { count: number; memberNames: string[] } => {
    const pendingMembers = users.filter(u => u.credentialsSentAt === null || u.credentialsSentAt === undefined);
    const timestamp = new Date().toISOString();
    const names = pendingMembers.map(u => `${u.name} (${u.memberId})`);

    // PERF-003: rows built outside the state updater, saved in one request
    const sentUsers = new Map(pendingMembers.map(u => [u.id, { ...u, credentialsSentAt: timestamp }]));
    setUsers(prev => prev.map(u => sentUsers.get(u.id) || u));
    realtimeSync.broadcast('USERS_UPDATED', users.map(u => sentUsers.get(u.id) || u));
    dbService.upsertUsers(Array.from(sentUsers.values()));

    return { count: pendingMembers.length, memberNames: names };
  };

  // ── FULL-SCOPE LIVE WEBSITE CMS STUDIO ACTIONS (WITH DYNAMIC ADD & REMOVE) ──

  const updateSiteContent = async (
    section: keyof SiteContent | Partial<SiteContent>,
    data?: any
  ): Promise<SaveSiteContentResult> => {
    if (!canWriteSiteContent()) return { ok: false, error: 'Permission denied' };

    const previousContent = siteContentRef.current;
    // PERF-003: persist + broadcast outside the updater; the cache effect writes localStorage
    const newContent = commitSiteContent((prev): SiteContent => typeof section === 'string'
      ? { ...prev, [section]: data }
      : { ...prev, ...section });
    const contentToPersist = newContent || siteContentRef.current;
    const res = await persistSiteContent(contentToPersist);
    if (!res.ok) {
      siteContentRef.current = previousContent;
      setSiteContent(previousContent);
      return res;
    }

    realtimeSync.broadcast('CMS_UPDATED', contentToPersist);

    const auditEntry: SecurityAuditLog = {
      id: `audit-${Date.now()}`,
      timestamp: new Date().toISOString(),
      actorId: currentUser?.id || '',
      actorName: currentUser?.name || 'System',
      actorRole: currentTier,
      action: 'CMS_UPDATED',
      details: `Updated website content section: ${typeof section === 'string' ? String(section) : Object.keys(section).join(', ')}`
    };
    setAuditLogs(prev => [auditEntry, ...prev]);
    dbService.insertAuditLog(auditEntry);
    return res;
  };

  const addItemToSiteContent = async <K extends keyof SiteContent>(
    section: K,
    item: any
  ): Promise<SaveSiteContentResult> => {
    if (!canWriteSiteContent()) return { ok: false, error: 'Permission denied' };

    const guaranteedItem = {
      ...item,
      id: item.id || item.slug || `${String(section).slice(0, 4)}-${Date.now()}`
    };

    const newContent = commitSiteContent((prev) => {
      const currentList = Array.isArray(prev[section]) ? ([...prev[section] as any[]]) : [];
      return {
        ...prev,
        [section]: [...currentList, guaranteedItem]
      };
    });
    if (!newContent) return { ok: false, error: 'No changes to save' };

    const res = await persistSiteContent(newContent);
    if (!res.ok) return res;

    realtimeSync.broadcast('CMS_UPDATED', newContent);

    const auditEntry: SecurityAuditLog = {
      id: `audit-${Date.now()}`,
      timestamp: new Date().toISOString(),
      actorId: currentUser?.id || '',
      actorName: currentUser?.name || 'System',
      actorRole: currentTier,
      action: 'CMS_UPDATED',
      details: `Added new item to ${String(section)} (ID: ${guaranteedItem.id})`
    };
    setAuditLogs(prev => [auditEntry, ...prev]);
    dbService.insertAuditLog(auditEntry);
    return res;
  };

  const removeItemFromSiteContent = async <K extends keyof SiteContent>(
    section: K,
    itemId: string,
    targetIndex?: number
  ): Promise<SaveSiteContentResult> => {
    if (!canWriteSiteContent()) return { ok: false, error: 'Permission denied' };

    const previousContent = siteContentRef.current;
    const newContent = commitSiteContent((prev) => {
      const currentList = Array.isArray(prev[section]) ? ([...prev[section] as any[]]) : [];
      let indexToRemove = -1;
      if (typeof targetIndex === 'number' && targetIndex >= 0 && targetIndex < currentList.length) {
        indexToRemove = targetIndex;
      } else if (itemId && typeof itemId === 'string' && itemId.trim() !== '') {
        indexToRemove = currentList.findIndex(item => item && (item.id === itemId || item.slug === itemId));
      }

      if (indexToRemove === -1) return prev;

      const updatedList = currentList.filter((_, idx) => idx !== indexToRemove);
      return {
        ...prev,
        [section]: updatedList
      };
    });
    if (!newContent) return { ok: false, error: 'Item not found' };

    const res = await persistSiteContent(newContent);
    if (!res.ok) {
      siteContentRef.current = previousContent;
      setSiteContent(previousContent);
      return res;
    }

    realtimeSync.broadcast('CMS_UPDATED', newContent);

    const auditEntry: SecurityAuditLog = {
      id: `audit-${Date.now()}`,
      timestamp: new Date().toISOString(),
      actorId: currentUser?.id || '',
      actorName: currentUser?.name || 'System',
      actorRole: currentTier,
      action: 'CMS_UPDATED',
      details: `Removed item from ${String(section)} (ID: ${itemId || targetIndex})`
    };
    setAuditLogs(prev => [auditEntry, ...prev]);
    dbService.insertAuditLog(auditEntry);
    return res;
  };

  const updateItemInSiteContent = async <K extends keyof SiteContent>(
    section: K,
    itemId: string,
    updatedItem: any,
    targetIndex?: number
  ): Promise<SaveSiteContentResult> => {
    if (!canWriteSiteContent()) return { ok: false, error: 'Permission denied' };

    const newContent = commitSiteContent((prev) => {
      const currentList = Array.isArray(prev[section]) ? ([...prev[section] as any[]]) : [];

      let indexToUpdate = -1;
      if (typeof targetIndex === 'number' && targetIndex >= 0 && targetIndex < currentList.length) {
        indexToUpdate = targetIndex;
      } else if (itemId && typeof itemId === 'string' && itemId.trim() !== '') {
        indexToUpdate = currentList.findIndex(item => item && (item.id === itemId || item.slug === itemId));
      }

      // Strict Safeguard: If target cannot be identified, NEVER update all items!
      if (indexToUpdate === -1) {
        console.warn(`[updateItemInSiteContent] Could not locate unique target item '${itemId}' in section '${String(section)}'`);
        return prev;
      }

      const updatedList = currentList.map((item, idx) => {
        if (idx === indexToUpdate) {
          return {
            ...item,
            ...updatedItem,
            id: item.id || itemId || `${String(section)}-${idx + 1}`
          };
        }
        return item;
      });

      return {
        ...prev,
        [section]: updatedList
      };
    });
    if (!newContent) return { ok: false, error: 'Item not found' };

    const res = await persistSiteContent(newContent);
    if (res.ok) {
      realtimeSync.broadcast('CMS_UPDATED', newContent);
    }
    return res;
  };

  const resetSiteContent = async (): Promise<SaveSiteContentResult> => {
    if (!canWriteSiteContent()) return { ok: false, error: 'Permission denied' };
    siteContentRef.current = DEFAULT_SITE_CONTENT;
    setSiteContent(DEFAULT_SITE_CONTENT);
    const res = await persistSiteContent(DEFAULT_SITE_CONTENT);
    if (!res.ok) return res;

    realtimeSync.broadcast('CMS_UPDATED', DEFAULT_SITE_CONTENT);

    const auditEntry: SecurityAuditLog = {
      id: `audit-${Date.now()}`,
      timestamp: new Date().toISOString(),
      actorId: currentUser?.id || '',
      actorName: currentUser?.name || 'System',
      actorRole: currentTier,
      action: 'CMS_UPDATED',
      details: 'CEO performed manual reset of all website content back to default template.'
    };
    setAuditLogs(prev => [auditEntry, ...prev]);
    dbService.insertAuditLog(auditEntry);
    return res;
  };

  // ── PINNED MEMBERS  Persisted to Supabase for cross-device sync ─────────
  const updatePinnedMembers = (pinnedIds: string[]) => {
    // Non-admins (and other tabs echoing a PINNED_UPDATED broadcast) only update
    // their local view; they never write site_content.
    const allowed = canWriteSiteContent();
    // Build on the LATEST content (commitSiteContent), not a possibly stale closure,
    // so pinning can never roll back newer CMS edits such as case studies.
    const newContent = commitSiteContent((prev) => ({ ...prev, pinnedMemberIds: pinnedIds }));
    if (newContent && allowed) {
      persistSiteContent(newContent);
      realtimeSync.broadcast('CMS_UPDATED', newContent);
    }
  };

  // Applicant Actions
  const submitApplication = (applicantData: Omit<Applicant, 'id' | 'appliedAt' | 'status'>) => {
    const newApplicant: Applicant = {
      ...applicantData,
      id: `app-${Date.now()}`,
      appliedAt: new Date().toISOString(),
      status: 'pending'
    };
    setApplicants(prev => [newApplicant, ...prev]);
    dbService.upsertApplicant(newApplicant); // persist to cloud
  };

  const approveApplicant = async (
    applicantId: string,
    role: UserRole = 'freelancer',
    targetGroupId?: GroupId
  ): Promise<{ success: boolean; error?: string }> => {
    const applicant = applicants.find(a => a.id === applicantId);
    if (!applicant) return { success: false, error: 'Applicant not found.' };

    const emailCheck = validateMemberEmail(applicant.email || '');
    if (!emailCheck.valid) {
      const msg = emailCheck.error || 'Applicant must have a valid email before approval.';
      showToast(msg, 'error', 'Invalid Applicant Email');
      return { success: false, error: msg };
    }

    const roleTier: UserRoleTier = role === 'management' ? 'manager' : role === 'group_leader' ? 'group_leader' : role === 'intern' ? 'intern' : 'member';
    const inviteRes = await createUserAccount({
      name: applicant.name,
      email: emailCheck.email,
      phone: applicant.phone,
      avatarUrl: '',
      role,
      roleTier,
      groupId: targetGroupId || applicant.preferredGroupId,
      title: applicant.specialties[0] ? `${applicant.specialties[0]} Specialist` : 'Domain Specialist',
      specialties: applicant.specialties,
      bio: applicant.bio,
      digiskillBatch: applicant.digiskillId,
      status: 'active',
      joinYear: new Date().getFullYear(),
      joinedAt: new Date().toISOString().split('T')[0],
      credentialsSentAt: null,
      forcePasswordChange: true
    });

    if (!inviteRes.success) {
      showToast(inviteRes.error || 'Failed to invite applicant.', 'error', 'Approval Failed');
      return { success: false, error: inviteRes.error };
    }

    const updated = { ...applicant, status: 'approved' as const };
    setApplicants(prev => prev.map(a => a.id === applicantId ? updated : a));
    dbService.updateApplicantStatus(applicantId, 'approved'); // persist to cloud
    return { success: true };
  };

  const rejectApplicant = (applicantId: string, reason?: string) => {
    setApplicants(prev => prev.map(a => a.id === applicantId ? { ...a, status: 'rejected', rejectionReason: reason } : a));
    dbService.updateApplicantStatus(applicantId, 'rejected', { rejectionReason: reason }); // persist to cloud
  };

  const requestMoreInfoApplicant = (applicantId: string, followUpNotes?: string) => {
    setApplicants(prev => prev.map(a => a.id === applicantId ? { ...a, status: 'more_info_requested', followUpNotes } : a));
    dbService.updateApplicantStatus(applicantId, 'more_info_requested', { followUpNotes }); // persist to cloud
  };

  const updateGlobalSettings = (newSettings: GlobalAdminSettings) => {
    setSettings(newSettings);
    dbService.saveSettings(newSettings); // persist to cloud
    showToast('Platform settings saved and synced to cloud.', 'success', 'Settings Saved');
  };

  const resetToDefaultData = () => {
    if (!DEV_SEED) return; // LOGIC-009: never load demo data in production
    setUsers(INITIAL_USERS);
    setLeads(INITIAL_LEADS);
    setProjects(INITIAL_PROJECTS);
    setAssignments(INITIAL_ASSIGNMENTS);
    setCertificates(INITIAL_CERTIFICATES);
    setAnnouncements(INITIAL_ANNOUNCEMENTS);
    setPayouts(INITIAL_PAYOUTS);
    setApplicants(INITIAL_APPLICANTS);
    setSettings(INITIAL_SETTINGS);
    setSiteContent(DEFAULT_SITE_CONTENT);
    setAuditLogs(INITIAL_AUDIT_LOGS);
  };

  const actions = {
    retryCloudSync,

    // Auth
    loginWithEmail,
    enterPreviewRole,
    exitPreviewMode,
    logout,
    changePassword,
    requestPasswordReset,

    // CEO Master User Governance
    createUserAccount,
    deleteUserAccount,
    resetUserPasswordByCeo,
    toggleUserAccountStatus,
    updateUserRoleWithAuth,
    updateUserSquadWithAuth,
    setDelegatedPermissions,

    // Pipeline & Project
    submitLead,
    updateLeadStatus,
    deleteLead,
    reviewLeadToProject,
    convertLeadToSprint,
    assignProjectTeam,
    updateProjectStatus,
    deleteProject,
    addDeliverable,
    addComment,
    releaseProjectPayout,

    // Assignment Workspace
    createAssignment,
    updateAssignmentStatus,
    editAssignment,
    deleteAssignment,
    addSubTask,
    toggleSubTask,
    updateAssignmentSubTasks,
    addMilestone,
    toggleMilestone,
    addAssignmentDeliverable,
    addAssignmentComment,

    // Certificates & Templates
    issueCertificate,
    generateMemberCertificate,
    attachMemberDriveDocument,
    toggleCertificateLock,
    toggleCertificateHidden,
    updateCertificateDriveUrl,
    createCertificateTemplate,
    updateCertificateTemplate,
    deleteCertificateTemplate,
    revokeCertificate,
    restoreCertificate,
    deleteCertificate,

    // Announcements
    postAnnouncement,
    deleteAnnouncement,

    // Intern Tasks
    loadInternTasks,
    createInternTaskAction,
    updateInternTaskAction,
    submitInternTaskLinkAction,
    setInternTaskStepScoreAction,
    setInternTaskRemarksAction,
    deleteInternTaskAction,

    // People & Roster
    loadUserNotes,
    loadAllUserNotesForManager,
    refreshPortalNotifications,
    markUserNoteRead,
    updateUserProfile,
    changeUserStatus,
    addUserNote,
    deleteUserNote,
    setUserSplitOverride,
    reassignUserSquad,
    changeUserRole,
    quickInviteUser,
    bulkImportMembers,
    sendBatchCredentials,

    // CMS Studio with Add & Remove
    updateSiteContent,
    addItemToSiteContent,
    removeItemFromSiteContent,
    updateItemInSiteContent,
    resetSiteContent,

    // Applicants
    submitApplication,
    approveApplicant,
    rejectApplicant,
    requestMoreInfoApplicant,

    // Settings
    updateGlobalSettings,
    resetToDefaultData,
    updatePinnedMembers,

    // Global Custom Toast Box Notification
    showToast,
  };

  const actionsRef = useRef(actions);
  actionsRef.current = actions;

  const stableActions = useMemo(() => {
    const bound = {} as typeof actions;
    (Object.keys(actionsRef.current) as Array<keyof typeof actions>).forEach((key) => {
      bound[key] = ((...args: unknown[]) =>
        (actionsRef.current[key] as (...a: unknown[]) => unknown)(...args)) as never;
    });
    return bound;
  }, []);

  const contextValue = useMemo<AppContextType>(
    () => ({
      isAuthenticated,
      authLoading,
      authError,
      isPreviewMode,
      currentUser,
      currentTier,
      users,
      groups,
      leads,
      projects,
      assignments,
      certificates,
      announcements,
      payouts,
      applicants,
      settings,
      siteContent,
      auditLogs,
      cloudSyncStatus,
      cmsReady,
      certificateTemplates,
      internTasks,
      internTasksAvailable,
      internTaskLinksAvailable,
      internTasksLoading,
      userNotesByTarget,
      allManagerNotes,
      notesLoadingTargets,
      notesAvailable,
      ...stableActions,
    }),
    [
      isAuthenticated,
      authLoading,
      authError,
      isPreviewMode,
      currentUser,
      currentTier,
      users,
      groups,
      leads,
      projects,
      assignments,
      certificates,
      announcements,
      payouts,
      applicants,
      settings,
      siteContent,
      auditLogs,
      cloudSyncStatus,
      cmsReady,
      certificateTemplates,
      internTasks,
      internTasksAvailable,
      internTaskLinksAvailable,
      internTasksLoading,
      userNotesByTarget,
      allManagerNotes,
      notesLoadingTargets,
      notesAvailable,
      stableActions,
    ]
  );

  return (
    <AppContext.Provider value={contextValue}>
      {children}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
