import { supabase, isSupabaseConfigured } from './supabase';
import { User, UserNote, UserNoteKind, InternTask, InternTaskLink, InternTaskStep, Lead, Project, Assignment, Certificate, Announcement, SiteContent, SecurityAuditLog, Payout, Applicant, GlobalAdminSettings, GroupId, PipelineStage, UserRole, UserRoleTier } from '../types';
import {
  USER_NOTE_FETCH_LIMIT,
  type UserNotesResult,
  validateUserNoteInput,
  isMissingUserNotesTableError,
  isMissingUserNotesRpcError,
  mapUserNoteFromDb,
} from './userNotes';
import {
  INTERN_TASK_FETCH_LIMIT,
  type InternTasksResult,
  validateInternTaskTitle,
  validateInternTaskDescription,
  validateInternTaskRemarks,
  validateInternTaskStepScore,
  validateInternTaskSteps,
  validateInternTaskLinks,
  validateInternTaskSubmissionUrl,
  isMissingInternTasksTableError,
  isMissingInternTaskLinksTableError,
  mapInternTaskFromDb,
  mapInternTaskStepFromDb,
  mapInternTaskLinkFromDb,
} from './internTasks';
import { notificationService } from './notificationService';
import { PREVIEW_STORAGE_KEY, isLocalPreviewAllowed } from './previewAccounts';
import { PUBLIC_LEAD_ASSIGNED_TO } from '../config/siteConfig';
import {
  FALLBACK_OWNER_USER_ID,
  FALLBACK_LEADER_USER_ID,
  FALLBACK_MEMBER_USER_ID,
  FALLBACK_MEMBER_ID,
  FALLBACK_AUTHOR_NAME,
  FALLBACK_AUTHOR_ROLE,
  CERTIFICATE_DEFAULTS,
  DB_LEAD_STATUS_NEW
} from '../config/constants';

// LOGIC-003: user-facing message for a failed public lead/newsletter insert.
function leadInsertErrorMessage(error: { code?: string }): string {
  if (error.code === '23505') {
    return 'We have already received this submission. Thank you!';
  }
  return 'We could not save your request. Please try again.';
}

// Explicit column list for `public.users` (SEC-001: omit legacy credential hash column).
export const USER_SAFE_COLUMNS =
  'id, name, email, role, role_tier, group_id, title, avatar_url, specialties, status, join_year, bio, short_info, portfolio_url, phone, member_id, is_first_login, custom_permissions, auth_user_id, created_at, updated_at';

// Row shape for `users` writes (shared by upsertUser and the bulk upsertUsers).
function userToDbRow(user: User): Record<string, any> {
  // Encode isCeoMaster flag inside custom_permissions so it persists cross-device
  const basePerms = (user.delegatedPermissions || []).filter((p: string) => p !== 'ceo_master');
  const permsWithFlags = user.isCeoMaster ? ['ceo_master', ...basePerms] : basePerms;

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    role_tier: user.roleTier || (user.role === 'management' ? 'manager' : (user.role === 'group_leader' ? 'group_leader' : (user.role === 'intern' ? 'intern' : 'member'))),
    group_id: user.groupId || null,
    title: user.title || 'Specialist',
    avatar_url: user.avatarUrl || `https://ui-avatars.com/api/?name=${encodeURIComponent(user.name || 'User')}&background=1F7A8C&color=fff`,
    specialties: user.specialties || [],
    status: user.status || 'active',
    join_year: user.joinYear || 2026,
    bio: user.bio || '',
    short_info: user.shortInfo || null,
    portfolio_url: user.portfolioUrl || null,
    phone: user.phone || '',
    member_id: user.memberId || FALLBACK_MEMBER_ID,
    is_first_login: user.forcePasswordChange || false,
    custom_permissions: permsWithFlags,
    updated_at: new Date().toISOString()
  };
}

// Row shape for `payouts` writes (shared by upsertPayout and the bulk upsertPayouts).
function payoutToDbRow(payout: Payout): Record<string, any> {
  return {
    id: payout.id,
    project_id: payout.projectId || '',
    project_title: payout.projectTitle || '',
    user_id: payout.userId || '',
    user_name: payout.userName || '',
    user_role: payout.userRole || 'freelancer',
    group_name: payout.groupName || '',
    role_description: payout.roleDescription || '',
    amount: payout.amount || 0,
    share_pct: payout.sharePct || 0,
    paid_at: payout.paidAt || new Date().toISOString()
  };
}

let previewReadOnlyMode =
  typeof window !== 'undefined' &&
  isLocalPreviewAllowed() &&
  Boolean(window.sessionStorage.getItem(PREVIEW_STORAGE_KEY));

export function setDbPreviewReadOnly(enabled: boolean): void {
  previewReadOnlyMode = enabled;
}

export function isDbPreviewReadOnly(): boolean {
  return previewReadOnlyMode;
}

export type SaveSiteContentResult = { ok: true } | { ok: false; error: string };

export const dbService = {
  // ── 1. Fetch All Initial Application State ──
  async fetchInitialData(options?: { authenticated?: boolean }) {
    if (!isSupabaseConfigured || !supabase) {
      return null;
    }

    try {
      let authenticated = options?.authenticated;
      if (authenticated === undefined) {
        const { data: sessionData } = await supabase.auth.getSession();
        authenticated = Boolean(sessionData?.session);
      }

      if (!authenticated) {
        // SEC-001: unauthenticated visitors only load public CMS/certificate/settings data.
        const [certsRes, cmsRes, settingsRes] = await Promise.all([
          supabase.from('certificates').select('*').order('created_at', { ascending: false }),
          supabase.from('site_content').select('*').eq('id', 'primary_cms').single(),
          supabase.from('settings').select('*').eq('id', 'global').single(),
        ]);
        const failed: string[] = [];
        const list = <T,>(table: string, res: { data: any[] | null; error: any }, map: (row: any) => T): T[] | null => {
          if (res.error) {
            console.warn(`Supabase fetch failed for ${table}:`, res.error.message);
            failed.push(table);
            return null;
          }
          return (res.data || []).map((row) => map(row));
        };
        const single = (table: string, res: { data: any; error: any }): any | null => {
          if (res.error) {
            if (res.error.code !== 'PGRST116') {
              console.warn(`Supabase fetch failed for ${table}:`, res.error.message);
              failed.push(table);
            }
            return null;
          }
          return res.data;
        };
        const cmsRow = single('site_content', cmsRes);
        const settingsRow = single('settings', settingsRes);
        return {
          users: null,
          leads: null,
          projects: null,
          assignments: null,
          certificates: list('certificates', certsRes, mapCertFromDb),
          announcements: null,
          siteContent: (cmsRow?.data ?? null) as SiteContent | null,
          auditLogs: null,
          payouts: null,
          applicants: null,
          settings: settingsRow ? mapSettingsFromDb(settingsRow) : null,
          failed,
        };
      }

      const [
        usersRes,
        leadsRes,
        projectsRes,
        assignmentsRes,
        certsRes,
        announcementsRes,
        cmsRes,
        auditsRes,
        payoutsRes,
        applicantsRes,
        settingsRes
      ] = await Promise.all([
        supabase.from('users').select(USER_SAFE_COLUMNS),
        supabase.from('leads').select('*').order('created_at', { ascending: false }),
        supabase.from('projects').select('*').order('created_at', { ascending: false }),
        supabase.from('assignments').select('*').order('created_at', { ascending: false }),
        supabase.from('certificates').select('*').order('created_at', { ascending: false }),
        supabase.from('announcements').select('*').order('created_at', { ascending: false }),
        supabase.from('site_content').select('*').eq('id', 'primary_cms').single(),
        supabase.from('audit_logs').select('*').order('timestamp', { ascending: false }).limit(200),
        supabase.from('payouts').select('*').order('paid_at', { ascending: false }),
        supabase.from('applicants').select('*').order('applied_at', { ascending: false }),
        supabase.from('settings').select('*').eq('id', 'global').single()
      ]);

      // LOGIC-009: a failed table is `null` and listed in `failed` (caller keeps its cache);
      // a successful but empty table is `[]` (caller replaces its cache).
      const failed: string[] = [];
      const list = <T,>(table: string, res: { data: any[] | null; error: any }, map: (row: any) => T): T[] | null => {
        if (res.error) {
          console.warn(`Supabase fetch failed for ${table}:`, res.error.message);
          failed.push(table);
          return null;
        }
        return (res.data || []).map((row) => map(row));
      };
      // Single-row reads: a missing row (PGRST116) is not a failure, the caller keeps its defaults.
      const single = (table: string, res: { data: any; error: any }): any | null => {
        if (res.error) {
          if (res.error.code !== 'PGRST116') {
            console.warn(`Supabase fetch failed for ${table}:`, res.error.message);
            failed.push(table);
          }
          return null;
        }
        return res.data;
      };
      const cmsRow = single('site_content', cmsRes);
      const settingsRow = single('settings', settingsRes);

      return {
        users: list('users', usersRes, mapUserFromDb),
        leads: list('leads', leadsRes, mapLeadFromDb),
        projects: list('projects', projectsRes, mapProjectFromDb),
        assignments: list('assignments', assignmentsRes, mapAssignmentFromDb),
        certificates: list('certificates', certsRes, mapCertFromDb),
        announcements: list('announcements', announcementsRes, mapAnnouncementFromDb),
        siteContent: (cmsRow?.data ?? null) as SiteContent | null,
        auditLogs: list('audit_logs', auditsRes, (row) => row as SecurityAuditLog),
        payouts: list('payouts', payoutsRes, mapPayoutFromDb),
        applicants: list('applicants', applicantsRes, mapApplicantFromDb),
        settings: settingsRow ? mapSettingsFromDb(settingsRow) : null,
        failed,
      };
    } catch (err) {
      console.warn('Supabase fetch failed, keeping local cache:', err);
      return null;
    }
  },

  // ── Fetch single authenticated user profile by auth_user_id (SEC-001) ──
  async fetchUserByAuthId(authUserId: string): Promise<{ user: User | null; error?: string }> {
    if (!isSupabaseConfigured || !supabase || !authUserId) {
      return { user: null, error: 'Authentication service unavailable' };
    }
    try {
      const { data, error } = await supabase
        .from('users')
        .select(USER_SAFE_COLUMNS)
        .eq('auth_user_id', authUserId)
        .maybeSingle();
      if (error) {
        console.warn('fetchUserByAuthId failed:', error.message);
        return { user: null, error: error.message };
      }
      return { user: data ? mapUserFromDb(data) : null };
    } catch (err: any) {
      return { user: null, error: err?.message || 'Failed to load user profile' };
    }
  },

  // ── Get cloud user count for safe Member ID generation ──
  async getCloudUserCount(): Promise<number> {
    if (!isSupabaseConfigured || !supabase) return 0;
    try {
      const { count } = await supabase.from('users').select('id', { count: 'exact', head: true });
      return count || 0;
    } catch {
      return 0;
    }
  },

  // ── 2. Users CRUD ──
  async upsertUser(user: User): Promise<{ success: boolean; error?: string }> {
    if (previewReadOnlyMode) return { success: true };
    if (!isSupabaseConfigured || !supabase) return { success: false, error: 'Database not connected' };
    try {
      const payload = userToDbRow(user);

      let { error } = await supabase.from('users').upsert(payload);

      // If duplicate member_id collision, resolve dynamically and retry
      if (error && (error.code === '23505' || error.message?.includes('users_member_id_key'))) {
        console.warn('Member ID collision detected, recalculating next available ID...');
        const { data: latestUsers } = await supabase.from('users').select('member_id');
        let maxNum = 166;
        if (latestUsers) {
          latestUsers.forEach((u: any) => {
            const digits = (u.member_id || '').replace(/\D/g, '');
            const num = parseInt(digits.slice(-5), 10);
            if (!isNaN(num) && num > maxNum) maxNum = num;
          });
        }
        const freshId = `DGH26${String(maxNum + 1).padStart(5, '0')}`;
        payload.member_id = freshId;
        user.memberId = freshId;
        const retry = await supabase.from('users').upsert(payload);
        error = retry.error;
      }

      // If short_info / portfolio_url columns don't exist yet (migration not applied), retry without them.
      // Only for "missing column" errors — a CHECK violation (23514) on these columns must surface to the user.
      if (
        error &&
        (error.code === 'PGRST204' || error.code === '42703') &&
        /short_info|portfolio_url/.test(error.message || '')
      ) {
        console.warn('users.short_info / portfolio_url columns missing — apply supabase/migrations/20261126000000_user_profile_fields.sql. Saving profile without them.');
        delete payload.short_info;
        delete payload.portfolio_url;
        const retry = await supabase.from('users').upsert(payload);
        error = retry.error;
      }

      if (error) {
        console.error('Failed to sync user to Supabase:', error.message);
        return { success: false, error: error.message };
      }
      return { success: true };
    } catch (err: any) {
      console.error('Failed to sync user to Supabase:', err);
      return { success: false, error: err?.message || 'Database sync failed' };
    }
  },

  // PERF-003: many users in one request. If the batch hits a member ID collision or a
  // missing profile column, fall back to upsertUser one by one (it handles both cases).
  async upsertUsers(users: User[]): Promise<{ success: boolean; error?: string }> {
    if (users.length === 0) return { success: true };
    if (users.length === 1) return dbService.upsertUser(users[0]);
    if (previewReadOnlyMode) return { success: true };
    if (!isSupabaseConfigured || !supabase) return { success: false, error: 'Database not connected' };
    try {
      const { error } = await supabase.from('users').upsert(users.map(userToDbRow));
      if (!error) return { success: true };

      const needsPerRow =
        error.code === '23505' ||
        error.message?.includes('users_member_id_key') ||
        ((error.code === 'PGRST204' || error.code === '42703') && /short_info|portfolio_url/.test(error.message || ''));
      if (!needsPerRow) {
        console.error('Failed to sync users to Supabase:', error.message);
        return { success: false, error: error.message };
      }

      // Sequential, so each member ID retry sees the previous one.
      let firstError: string | undefined;
      for (const user of users) {
        const res = await dbService.upsertUser(user);
        if (!res.success && !firstError) firstError = res.error;
      }
      return firstError ? { success: false, error: firstError } : { success: true };
    } catch (err: any) {
      console.error('Failed to sync users to Supabase:', err);
      return { success: false, error: err?.message || 'Database sync failed' };
    }
  },

  async deleteUser(userId: string) {
    if (previewReadOnlyMode) return;
    if (!isSupabaseConfigured || !supabase) return;
    try {
      await supabase.from('users').delete().eq('id', userId);
    } catch (err) {
      console.error('Failed to delete user in Supabase:', err);
    }
  },

  // ── Upload Avatar to Supabase Storage → returns permanent public URL ──
  async uploadAvatar(userId: string, file: File): Promise<string | null> {
    if (previewReadOnlyMode) return null;
    if (!isSupabaseConfigured || !supabase) return null;
    try {
      const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
      const path = `${userId}.${ext}`;
      // upsert: replace if exists so the same path always reflects latest
      const { error } = await supabase.storage
        .from('avatars')
        .upload(path, file, { upsert: true, contentType: file.type });
      if (error) {
        console.error('Avatar upload error:', error.message);
        return null;
      }
      const { data } = supabase.storage.from('avatars').getPublicUrl(path);
      // Append cache-buster so browsers immediately show the new image
      return `${data.publicUrl}?t=${Date.now()}`;
    } catch (err) {
      console.error('Avatar upload failed:', err);
      return null;
    }
  },

  // ── Convert Base64 avatar → upload to Supabase Storage → return URL ──
  async migrateBase64Avatar(userId: string, base64DataUrl: string): Promise<string | null> {
    if (previewReadOnlyMode) return null;
    if (!isSupabaseConfigured || !supabase) return null;
    if (!base64DataUrl.startsWith('data:image/')) return base64DataUrl; // already a URL
    try {
      const [header, data] = base64DataUrl.split(',');
      const mime = header.match(/data:(image\/\w+)/)?.[1] || 'image/jpeg';
      const ext = mime.split('/')[1] || 'jpg';
      const binary = atob(data);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      const file = new File([bytes], `${userId}.${ext}`, { type: mime });
      return await dbService.uploadAvatar(userId, file);
    } catch (err) {
      console.error('Base64 migration failed:', err);
      return null;
    }
  },

  // ── Upload Certificate / Offer Letter PDF to Supabase Storage ──
  // Returns the permanent public URL, or Base64 data URL on fallback.
  async uploadDocument(memberId: string, certId: string, file: File): Promise<string | null> {
    if (!previewReadOnlyMode && isSupabaseConfigured && supabase) {
      try {
        const ext = file.name.split('.').pop()?.toLowerCase() || 'pdf';
        const cleanMemberId = (memberId || 'general').replace(/[^a-zA-Z0-9_-]/g, '_');
        const cleanCertId = (certId || `doc-${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, '_');
        const path = `${cleanMemberId}/${cleanCertId}.${ext}`;
        const { error } = await supabase.storage
          .from('documents')
          .upload(path, file, { upsert: true, contentType: file.type || 'application/pdf' });
        if (!error) {
          const { data } = supabase.storage.from('documents').getPublicUrl(path);
          return `${data.publicUrl}?t=${Date.now()}`;
        }
        console.warn('Storage upload note (falling back to embedded file URL):', error.message);
      } catch (err) {
        console.warn('Storage upload error, falling back to embedded file URL:', err);
      }
    }

    // Fallback to Data URL
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(file);
    });
  },

  // ── Upload Client Lead Document / Brief to Storage ──
  async uploadLeadAttachment(file: File): Promise<{ url: string; name: string } | null> {
    if (!file) return null;
    const name = file.name;
    // 1. Try Supabase storage
    if (!previewReadOnlyMode && isSupabaseConfigured && supabase) {
      try {
        const ext = file.name.split('.').pop()?.toLowerCase() || 'bin';
        const cleanName = `lead-docs/${Date.now()}-${Math.random().toString(36).substring(2, 7)}.${ext}`;
        // Try uploading to 'documents' bucket
        let { error } = await supabase.storage
          .from('documents')
          .upload(cleanName, file, { upsert: true, contentType: file.type || 'application/octet-stream' });
        
        if (!error) {
          const { data } = supabase.storage.from('documents').getPublicUrl(cleanName);
          return { url: `${data.publicUrl}?t=${Date.now()}`, name };
        }

        // Try avatars bucket fallback
        const { error: avErr } = await supabase.storage
          .from('avatars')
          .upload(cleanName, file, { upsert: true, contentType: file.type || 'application/octet-stream' });
        if (!avErr) {
          const { data } = supabase.storage.from('avatars').getPublicUrl(cleanName);
          return { url: `${data.publicUrl}?t=${Date.now()}`, name };
        }
      } catch (err) {
        console.warn('Storage upload error for lead file:', err);
      }
    }

    // 2. Base64 fallback if <= 4MB
    if (file.size <= 4 * 1024 * 1024) {
      const dataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = () => resolve('');
        reader.readAsDataURL(file);
      });
      if (dataUrl) return { url: dataUrl, name };
    }

    return { url: '', name };
  },

  // ── 3. Leads CRUD ──
  // LOGIC-003: public lead writes are insert-only; ids are new by construction.
  async insertLead(lead: Lead): Promise<{ success: boolean; error?: string }> {
    if (previewReadOnlyMode) return { success: true };
    if (!isSupabaseConfigured || !supabase) return { success: true };
    try {
      const payload: Record<string, any> = {
        id: lead.id,
        client_name: lead.clientName,
        email: lead.clientEmail,
        company_name: lead.clientCompany || '',
        scope_description: lead.brief,
        target_group_id: lead.suggestedGroupId,
        budget_range: lead.budgetRange || String(lead.budgetEstimate || 0),
        timeline: lead.timeline || 'Flexible',
        referral_source: 'Website Client Portal',
        status: lead.status,
        created_at: lead.createdAt || new Date().toISOString(),
        assigned_to: lead.submittedByUserId || null
      };

      const phoneVal = lead.clientPhone || lead.phone;
      if (phoneVal) {
        payload.client_phone = phoneVal;
      }

      let { error } = await supabase.from('leads').insert(payload);
      // Fallback if client_phone column doesn't exist in Supabase table schema
      if (error && error.message?.includes('client_phone')) {
        delete payload.client_phone;
        payload.phone = phoneVal;
        const retry1 = await supabase.from('leads').insert(payload);
        error = retry1.error;
        if (retry1.error && retry1.error.message?.includes('phone')) {
          delete payload.phone;
          const retry2 = await supabase.from('leads').insert(payload);
          error = retry2.error;
        }
      }
      if (error) {
        console.error('Failed to insert lead to Supabase:', error.message);
        return { success: false, error: leadInsertErrorMessage(error) };
      }
      return { success: true };
    } catch (err) {
      console.error('Failed to insert lead to Supabase:', err);
      return { success: false, error: 'We could not send your request. Please try again.' };
    }
  },

  // LOGIC-002: returns the result; zero affected rows counts as a failure.
  async updateLead(leadId: string, updates: Partial<Lead>): Promise<{ success: boolean; error?: string }> {
    if (previewReadOnlyMode) return { success: true };
    if (!isSupabaseConfigured || !supabase) return { success: true };
    try {
      const payload: Record<string, any> = {};
      if (updates.status) payload.status = updates.status;
      if (updates.clientName) payload.client_name = updates.clientName;
      if (updates.clientEmail) payload.email = updates.clientEmail;
      if (updates.clientCompany !== undefined) payload.company_name = updates.clientCompany;
      if (updates.brief) payload.scope_description = updates.brief;
      if (updates.suggestedGroupId) payload.target_group_id = updates.suggestedGroupId;
      if (updates.budgetEstimate !== undefined) payload.budget_range = String(updates.budgetEstimate);
      if (Object.keys(payload).length === 0) {
        return { success: false, error: 'These lead fields cannot be saved to the database.' };
      }
      const { data, error } = await supabase.from('leads').update(payload).eq('id', leadId).select('id');
      if (error) {
        console.error('Failed to update lead in Supabase:', error.message);
        return { success: false, error: error.message };
      }
      if (!data || data.length === 0) {
        return { success: false, error: 'Lead not found or not permitted.' };
      }
      return { success: true };
    } catch (err: any) {
      console.error('Failed to update lead in Supabase:', err);
      return { success: false, error: err?.message || 'Network error' };
    }
  },

  // LOGIC-002: returns the result; zero affected rows counts as a failure.
  async deleteLead(leadId: string): Promise<{ success: boolean; error?: string }> {
    if (previewReadOnlyMode) return { success: true };
    if (!isSupabaseConfigured || !supabase) return { success: true };
    try {
      const { data, error } = await supabase.from('leads').delete().eq('id', leadId).select('id');
      if (error) {
        console.error('Failed to delete lead in Supabase:', error.message);
        return { success: false, error: error.message };
      }
      if (!data || data.length === 0) {
        return { success: false, error: 'Lead not found or not permitted.' };
      }
      return { success: true };
    } catch (err: any) {
      console.error('Failed to delete lead in Supabase:', err);
      return { success: false, error: err?.message || 'Network error' };
    }
  },

  // ── 4. Projects CRUD ──
  // LOGIC-002: returns the result; zero affected rows counts as a failure.
  async upsertProject(project: Project): Promise<{ success: boolean; error?: string }> {
    if (previewReadOnlyMode) return { success: true };
    if (!isSupabaseConfigured || !supabase) return { success: true };
    try {
      const { data, error } = await supabase.from('projects').upsert({
        id: project.id,
        lead_id: project.leadId,
        title: project.title,
        client_name: project.clientName,
        group_id: project.groupId,
        stage: project.status,
        total_budget: project.totalValue,
        currency: 'USD',
        client_deposit: project.externalFee || 0,
        split_type: project.isLeadGenIndependent ? 'independent_lead' : 'standard_squad',
        custom_freelancer_share: project.splitFreelancerPct,
        custom_group_leader_share: project.splitLeaderPct,
        custom_management_share: project.splitManagementPct,
        payout_released: project.status === 'paid',
        start_date: project.createdAt ? project.createdAt.split('T')[0] : new Date().toISOString().split('T')[0],
        target_delivery_date: project.completedAt ? project.completedAt.split('T')[0] : new Date().toISOString().split('T')[0],
        completed_date: project.completedAt ? project.completedAt.split('T')[0] : null,
        deliverables: project.deliverables || [],
        updated_at: new Date().toISOString()
      }).select('id');
      if (error) {
        console.error('Failed to upsert project in Supabase:', error.message);
        return { success: false, error: error.message };
      }
      if (!data || data.length === 0) {
        return { success: false, error: 'Project could not be saved (not permitted).' };
      }
      return { success: true };
    } catch (err: any) {
      console.error('Failed to upsert project in Supabase:', err);
      return { success: false, error: err?.message || 'Network error' };
    }
  },

  // LOGIC-002: returns the result; zero affected rows counts as a failure.
  async deleteProject(projectId: string): Promise<{ success: boolean; error?: string }> {
    if (previewReadOnlyMode) return { success: true };
    if (!isSupabaseConfigured || !supabase) return { success: true };
    try {
      const { data, error } = await supabase.from('projects').delete().eq('id', projectId).select('id');
      if (error) {
        console.error('Failed to delete project in Supabase:', error.message);
        return { success: false, error: error.message };
      }
      if (!data || data.length === 0) {
        return { success: false, error: 'Project not found or not permitted.' };
      }
      return { success: true };
    } catch (err: any) {
      console.error('Failed to delete project in Supabase:', err);
      return { success: false, error: err?.message || 'Network error' };
    }
  },

  // ── 5. Assignments CRUD ──
  async fetchAssignmentById(
    assignmentId: string
  ): Promise<{ ok: boolean; assignment: Assignment | null; error?: string }> {
    if (previewReadOnlyMode) return { ok: true, assignment: null };
    if (!isSupabaseConfigured || !supabase) return { ok: true, assignment: null };
    try {
      const { data, error } = await supabase
        .from('assignments')
        .select('*')
        .eq('id', assignmentId)
        .maybeSingle();
      if (error) {
        console.error('Failed to fetch assignment in Supabase:', error.message);
        return { ok: false, assignment: null, error: error.message };
      }
      return { ok: true, assignment: data ? mapAssignmentFromDb(data) : null };
    } catch (err: any) {
      console.error('Failed to fetch assignment in Supabase:', err);
      return { ok: false, assignment: null, error: err?.message || 'Network error' };
    }
  },

  async upsertAssignment(assignment: Assignment): Promise<{ ok: boolean; error?: string }> {
    if (previewReadOnlyMode) return { ok: true };
    if (!isSupabaseConfigured || !supabase) return { ok: true };
    try {
      const { error } = await supabase.from('assignments').upsert({
        id: assignment.id,
        project_id: assignment.projectId || assignment.id,
        title: assignment.sanitizedBrief?.title || 'Assignment Sprint',
        description: assignment.sanitizedBrief?.scope || '',
        assigned_to_user_id: assignment.assignedLeaderId || assignment.assignedMemberIds?.[0] || FALLBACK_OWNER_USER_ID,
        status: assignment.status,
        deadline: assignment.sanitizedBrief?.deadline || null,
        payout_amount: assignment.totalBudget || 0,
        currency: 'USD',
        deliverables: assignment.deliverables || [],
        submission_notes: JSON.stringify({
          sanitizedBrief: assignment.sanitizedBrief,
          subTasks: assignment.subTasks || [],
          milestones: assignment.milestones || [],
          assignedLeaderId: assignment.assignedLeaderId,
          assignedLeaderName: assignment.assignedLeaderName,
          assignedMemberIds: assignment.assignedMemberIds || [],
          squad: assignment.squad,
          clientName: assignment.clientName,
          clientEmail: assignment.clientEmail,
          clientCompany: assignment.clientCompany,
          totalBudget: assignment.totalBudget,
          totalBudgetCurrency: assignment.totalBudgetCurrency,
          leadId: assignment.leadId,
          requestedTimeline: assignment.requestedTimeline,
          createdBy: assignment.createdBy
        }),
        submitted_at: assignment.createdAt || new Date().toISOString(),
        comments: assignment.comments || [],
        created_at: assignment.createdAt || new Date().toISOString()
      });
      if (error) {
        console.error('Failed to upsert assignment in Supabase:', error.message);
        return { ok: false, error: error.message };
      }
      return { ok: true };
    } catch (err: any) {
      console.error('Failed to upsert assignment in Supabase:', err);
      return { ok: false, error: err?.message || 'Network error' };
    }
  },

  async deleteAssignment(assignmentId: string): Promise<{ ok: boolean; error?: string }> {
    if (previewReadOnlyMode) return { ok: true };
    if (!isSupabaseConfigured || !supabase) return { ok: true };
    try {
      const { error } = await supabase.from('assignments').delete().eq('id', assignmentId);
      if (error) {
        console.error('Failed to delete assignment in Supabase:', error.message);
        return { ok: false, error: error.message };
      }
      return { ok: true };
    } catch (err: any) {
      console.error('Failed to delete assignment in Supabase:', err);
      return { ok: false, error: err?.message || 'Network error' };
    }
  },

  async rpcToggleAssignmentSubtask(
    assignmentId: string,
    subtaskId: string,
    done: boolean
  ): Promise<{ ok: boolean; data?: any; error?: string; missingFunction?: boolean }> {
    if (previewReadOnlyMode) return { ok: true, data: null };
    if (!isSupabaseConfigured || !supabase) return { ok: true, data: null };
    try {
      const { data, error } = await supabase.rpc('toggle_assignment_subtask', {
        p_assignment_id: assignmentId,
        p_subtask_id: subtaskId,
        p_done: done,
      });
      if (error) {
        const missingFunction =
          error.code === 'PGRST202' ||
          error.code === '42883' ||
          (typeof error.message === 'string' &&
            error.message.includes('Could not find the function'));
        console.error('Failed to toggle assignment subtask via RPC:', error.message);
        return { ok: false, error: error.message, missingFunction };
      }
      return { ok: true, data: data ?? null };
    } catch (err: any) {
      const msg = err?.message || 'Network error';
      const missingFunction =
        err?.code === 'PGRST202' ||
        err?.code === '42883' ||
        (typeof msg === 'string' && msg.includes('Could not find the function'));
      console.error('Failed to toggle assignment subtask via RPC:', err);
      return { ok: false, error: msg, missingFunction };
    }
  },

  async rpcAddAssignmentComment(
    assignmentId: string,
    body: string
  ): Promise<{ ok: boolean; data?: any; error?: string; missingFunction?: boolean }> {
    if (previewReadOnlyMode) return { ok: true, data: null };
    if (!isSupabaseConfigured || !supabase) return { ok: true, data: null };
    try {
      const { data, error } = await supabase.rpc('add_assignment_comment', {
        p_assignment_id: assignmentId,
        p_body: body,
      });
      if (error) {
        const missingFunction =
          error.code === 'PGRST202' ||
          error.code === '42883' ||
          (typeof error.message === 'string' &&
            error.message.includes('Could not find the function'));
        console.error('Failed to add assignment comment via RPC:', error.message);
        return { ok: false, error: error.message, missingFunction };
      }
      return { ok: true, data: data ?? null };
    } catch (err: any) {
      const msg = err?.message || 'Network error';
      const missingFunction =
        err?.code === 'PGRST202' ||
        err?.code === '42883' ||
        (typeof msg === 'string' && msg.includes('Could not find the function'));
      console.error('Failed to add assignment comment via RPC:', err);
      return { ok: false, error: msg, missingFunction };
    }
  },

  // ── 6. Certificates CRUD ──
  async upsertCertificate(cert: Certificate) {
    if (previewReadOnlyMode) return;
    if (!isSupabaseConfigured || !supabase) return;
    try {
      const mergedPdfConfig = {
        ...(cert.pdfConfig || {}),
        driveUrl: cert.driveUrl,
        isLocked: cert.isLocked !== undefined ? cert.isLocked : true,
        isHidden: Boolean(cert.isHidden),
        releasedAt: cert.releasedAt,
        notes: cert.notes
      };

      const { error } = await supabase.from('certificates').upsert({
        id: cert.id,
        template_id: cert.templateId,
        member_id: cert.memberId,
        member_name: cert.memberName,
        member_dgh_id: cert.memberDghId,
        type: cert.type,
        document_title: cert.documentTitle || 'Official Certificate',
        role_title: cert.roleTitle,
        start_date: cert.startDate || new Date().toISOString().split('T')[0],
        end_date: cert.endDate,
        issued_date: cert.issuedDate || new Date().toISOString().split('T')[0],
        status: cert.status,
        client_name: cert.clientName,
        project_details: cert.projectDetails,
        issued_by: cert.issuedBy,
        qr_code_url: cert.qrCodeUrl || `/verify/${cert.id}`,
        duration_text: cert.durationText,
        stipend_terms: cert.stipendTerms,
        evaluation_criteria: cert.evaluationCriteria || [],
        intro_paragraph: cert.introParagraph,
        closing_paragraph: cert.closingParagraph,
        signatory_name: cert.signatoryName || CERTIFICATE_DEFAULTS.signatoryName,
        signatory_title: cert.signatoryTitle || CERTIFICATE_DEFAULTS.signatoryTitle,
        watermark_text: cert.watermarkText || CERTIFICATE_DEFAULTS.watermarkText,
        contact_email: cert.contactEmail || CERTIFICATE_DEFAULTS.contactEmail,
        contact_phone: cert.contactPhone || CERTIFICATE_DEFAULTS.contactPhone,
        contact_address: cert.contactAddress || CERTIFICATE_DEFAULTS.contactAddress,
        pdf_config: mergedPdfConfig,
        created_at: cert.issuedDate ? new Date(cert.issuedDate).toISOString() : new Date().toISOString()
      });
      if (error) console.error('Failed to upsert certificate in Supabase:', error.message);
    } catch (err) {
      console.error('Failed to upsert certificate in Supabase:', err);
    }
  },

  async deleteCertificate(certId: string) {
    if (previewReadOnlyMode) return;
    if (!isSupabaseConfigured || !supabase) return;
    try {
      await supabase.from('certificates').delete().eq('id', certId);
    } catch (err) {
      console.error('Failed to delete certificate in Supabase:', err);
    }
  },

  // ── 7. Announcements CRUD ──
  async upsertAnnouncement(announcement: Announcement) {
    if (previewReadOnlyMode) return;
    if (!isSupabaseConfigured || !supabase) return;
    try {
      await supabase.from('announcements').upsert({
        id: announcement.id,
        title: announcement.title,
        content: announcement.content || announcement.body || '',
        scope: announcement.scope || 'global',
        group_id: announcement.groupId || null,
        author_id: announcement.postedBy || FALLBACK_OWNER_USER_ID,
        author_name: announcement.postedByName || FALLBACK_AUTHOR_NAME,
        author_role: announcement.postedByRole || FALLBACK_AUTHOR_ROLE,
        is_pinned: false,
        priority: 'normal',
        created_at: announcement.postedAt || new Date().toISOString(),
        expires_at: announcement.expiresAt || null
      });
    } catch (err) {
      console.error('Failed to upsert announcement in Supabase:', err);
    }
  },

  async deleteAnnouncement(announcementId: string) {
    if (previewReadOnlyMode) return;
    if (!isSupabaseConfigured || !supabase) return;
    try {
      await supabase.from('announcements').delete().eq('id', announcementId);
    } catch (err) {
      console.error('Failed to delete announcement in Supabase:', err);
    }
  },

  // ── 8. Site Content (CMS) ──
  async saveSiteContent(content: SiteContent): Promise<SaveSiteContentResult> {
    if (previewReadOnlyMode) return { ok: false, error: 'Preview mode is read-only' };
    if (!isSupabaseConfigured || !supabase || !content) {
      return { ok: false, error: 'Database unavailable' };
    }

    try {
      // supabase-js does not throw on RLS/permission errors; verify exactly one row persisted.
      const { data, error } = await supabase
        .from('site_content')
        .upsert({
          id: 'primary_cms',
          data: content,
          updated_at: new Date().toISOString()
        })
        .select('id');
      if (error) {
        console.error('Failed to save CMS site content in Supabase:', error);
        return { ok: false, error: error.message };
      }
      if (!Array.isArray(data) || data.length !== 1) {
        return { ok: false, error: 'Save failed: row not persisted' };
      }
      return { ok: true };
    } catch (err: any) {
      console.error('Failed to save CMS site content in Supabase:', err);
      return { ok: false, error: err?.message || 'Network error' };
    }
  },

  // ── 9. Security Audit Logs ──
  async insertAuditLog(log: SecurityAuditLog) {
    if (previewReadOnlyMode) return;
    if (!isSupabaseConfigured || !supabase) return;
    try {
      await supabase.from('audit_logs').insert({
        id: log.id,
        timestamp: log.timestamp || new Date().toISOString(),
        actor_id: log.actorId,
        actor_name: log.actorName,
        actor_role: log.actorRole,
        action: log.action,
        target_id: log.targetId || null,
        details: log.details
      });
    } catch (err) {
      console.error('Failed to insert audit log in Supabase:', err);
    }
  },

  // ── 10. Payouts CRUD ──
  async upsertPayout(payout: Payout) {
    if (previewReadOnlyMode) return;
    if (!isSupabaseConfigured || !supabase) return;
    try {
      const { error } = await supabase.from('payouts').upsert(payoutToDbRow(payout));
      if (error) console.error('Failed to upsert payout:', error.message);
    } catch (err) {
      console.error('Failed to upsert payout in Supabase:', err);
    }
  },

  // PERF-003: all payouts of one release in a single request.
  async upsertPayouts(payouts: Payout[]): Promise<{ success: boolean; error?: string }> {
    if (payouts.length === 0) return { success: true };
    if (previewReadOnlyMode) return { success: true };
    if (!isSupabaseConfigured || !supabase) return { success: false, error: 'Database not connected' };
    try {
      const { error } = await supabase.from('payouts').upsert(payouts.map(payoutToDbRow));
      if (error) {
        console.error('Failed to upsert payouts:', error.message);
        return { success: false, error: error.message };
      }
      return { success: true };
    } catch (err: any) {
      console.error('Failed to upsert payouts in Supabase:', err);
      return { success: false, error: err?.message || 'Network error' };
    }
  },

  async deletePayout(payoutId: string) {
    if (previewReadOnlyMode) return;
    if (!isSupabaseConfigured || !supabase) return;
    try {
      await supabase.from('payouts').delete().eq('id', payoutId);
    } catch (err) {
      console.error('Failed to delete payout in Supabase:', err);
    }
  },

  // ── 11. Applicants CRUD ──
  async upsertApplicant(applicant: Applicant) {
    if (previewReadOnlyMode) return;
    if (!isSupabaseConfigured || !supabase) return;
    try {
      const { error } = await supabase.from('applicants').upsert({
        id: applicant.id,
        name: applicant.name || '',
        email: applicant.email || '',
        phone: applicant.phone || '',
        preferred_group_id: applicant.preferredGroupId || 'tech',
        specialties: applicant.specialties || [],
        portfolio_url: applicant.portfolioUrl || null,
        digiskill_id: applicant.digiskillId || null,
        years_of_experience: applicant.yearsOfExperience || 0,
        bio: applicant.bio || '',
        applied_at: applicant.appliedAt || new Date().toISOString(),
        status: applicant.status || 'pending',
        rejection_reason: applicant.rejectionReason || null,
        follow_up_notes: applicant.followUpNotes || null
      });
      if (error) console.error('Failed to upsert applicant:', error.message);
    } catch (err) {
      console.error('Failed to upsert applicant in Supabase:', err);
    }
  },

  async updateApplicantStatus(applicantId: string, status: Applicant['status'], extra?: { rejectionReason?: string; followUpNotes?: string }) {
    if (previewReadOnlyMode) return;
    if (!isSupabaseConfigured || !supabase) return;
    try {
      await supabase.from('applicants').update({
        status,
        rejection_reason: extra?.rejectionReason || null,
        follow_up_notes: extra?.followUpNotes || null
      }).eq('id', applicantId);
    } catch (err) {
      console.error('Failed to update applicant status in Supabase:', err);
    }
  },

  async deleteApplicant(applicantId: string) {
    if (previewReadOnlyMode) return;
    if (!isSupabaseConfigured || !supabase) return;
    try {
      await supabase.from('applicants').delete().eq('id', applicantId);
    } catch (err) {
      console.error('Failed to delete applicant in Supabase:', err);
    }
  },

  // ── 12. Global Settings ──
  async saveSettings(settings: GlobalAdminSettings) {
    if (previewReadOnlyMode) return;
    if (!isSupabaseConfigured || !supabase) return;
    try {
      const { error } = await supabase.from('settings').upsert({
        id: 'global',
        default_management_split_pct: settings.defaultManagementSplitPct,
        default_leader_split_pct: settings.defaultLeaderSplitPct,
        default_freelancer_split_pct: settings.defaultFreelancerSplitPct,
        auto_approve_leads: settings.autoApproveLeads,
        payout_hold_days: settings.payoutHoldDays,
        allow_independent_lead_gen: settings.allowIndependentLeadGen,
        default_lead_gen_pct: settings.defaultLeadGenPct,
        min_freelancers_per_project: settings.minFreelancersPerProject,
        max_active_projects_per_freelancer: settings.maxActiveProjectsPerFreelancer,
        updated_at: new Date().toISOString()
      });
      if (error) console.error('Failed to save settings:', error.message);
    } catch (err) {
      console.error('Failed to save settings in Supabase:', err);
    }
  },

  // ── 13. Newsletter Subscriptions ──
  async subscribeNewsletter(email: string): Promise<{ success: boolean; error?: string }> {
    if (previewReadOnlyMode) return { success: true };
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { success: false, error: 'Please enter a valid email address.' };
    }

    const leadId = `lead-nl-${Date.now()}`;
    const timestamp = new Date().toISOString();

    // Persist to Supabase leads table (powers Portal Inbound Leads console)
    if (isSupabaseConfigured && supabase) {
      try {
        const leadPayload = {
          id: leadId,
          client_name: 'Newsletter Subscriber',
          email: cleanEmail,
          company_name: 'Newsletter (Website Footer)',
          scope_description: `Subscribed to DigiHust Engineering Playbooks & Insights newsletter via website footer.\nSubscriber Email: ${cleanEmail}\nTimestamp: ${new Date().toLocaleString()}`,
          target_group_id: 'growth',
          budget_range: 'Newsletter',
          timeline: 'Ongoing',
          referral_source: 'Website Footer Newsletter',
          status: DB_LEAD_STATUS_NEW,
          created_at: timestamp,
          assigned_to: PUBLIC_LEAD_ASSIGNED_TO
        };

        // LOGIC-003: insert-only
        const { error: leadErr } = await supabase.from('leads').insert(leadPayload);
        if (leadErr) {
          console.warn('Supabase lead record note:', leadErr.message);
          return { success: false, error: leadInsertErrorMessage(leadErr) };
        }
      } catch (err) {
        console.warn('Supabase lead sync note:', err);
        return { success: false, error: 'Failed to subscribe. Please try again.' };
      }

      // 3. Attempt inserting into dedicated newsletter_subscribers table if created
      try {
        await supabase.from('newsletter_subscribers').insert({
          email: cleanEmail,
          source: 'footer',
          created_at: timestamp,
        });
      } catch {}
    }

    // 4. Dispatch alert email to digihust@gmail.com
    try {
      await notificationService.dispatchNewsletterEmail(cleanEmail);
    } catch (notifErr) {
      console.warn('Newsletter notification dispatch note:', notifErr);
    }

    return { success: true };
  },

  async fetchNewsletterSubscribers(): Promise<Array<{ id: string; email: string; created_at: string }>> {
    let cloudList: Array<{ id: string; email: string; created_at: string }> = [];
    if (isSupabaseConfigured && supabase) {
      try {
        // Query dedicated table first
        const { data, error } = await supabase
          .from('newsletter_subscribers')
          .select('*')
          .order('created_at', { ascending: false });
        if (!error && data && data.length > 0) {
          cloudList = data;
        } else {
          // Fallback: Query leads table for newsletter records
          const { data: leadData } = await supabase
            .from('leads')
            .select('id, email, created_at')
            .eq('budget_range', 'Newsletter')
            .order('created_at', { ascending: false });
          if (leadData) {
            cloudList = leadData.map(l => ({ id: l.id, email: l.email, created_at: l.created_at }));
          }
        }
      } catch (err) {
        console.warn('Failed to fetch newsletter subscribers from Supabase:', err);
      }
    }

    return cloudList.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  },

  // ── 15. Site Assets Upload to Supabase Storage ──
  async uploadSiteAsset(file: File, folder = 'site-assets'): Promise<string | null> {
    if (previewReadOnlyMode) return null;
    if (!isSupabaseConfigured || !supabase) return null;
    try {
      const ext = file.name.split('.').pop()?.toLowerCase() || 'png';
      const cleanName = `${folder}/${Date.now()}-${Math.random().toString(36).substring(2, 8)}.${ext}`;
      const bucketName = 'avatars';

      // Ensure valid image content type to satisfy Supabase storage bucket validation
      const contentType = file.type && file.type.startsWith('image/')
        ? file.type
        : ext === 'jpg' || ext === 'jpeg'
          ? 'image/jpeg'
          : ext === 'png'
            ? 'image/png'
            : ext === 'webp'
              ? 'image/webp'
              : ext === 'svg'
                ? 'image/svg+xml'
                : 'image/jpeg';

      const { error } = await supabase.storage
        .from(bucketName)
        .upload(cleanName, file, { upsert: true, contentType });

      if (error) {
        console.error('Asset upload error:', error.message);
        return null;
      }
      const { data } = supabase.storage.from(bucketName).getPublicUrl(cleanName);
      return `${data.publicUrl}?t=${Date.now()}`;
    } catch (err) {
      console.error('Asset upload failed:', err);
      return null;
    }
  },

  // ── 10. Management-to-Member Notes (`public.user_notes`) ──
  async fetchUserNotes(targetUserId?: string): Promise<UserNotesResult<UserNote[]>> {
    if (previewReadOnlyMode || !isSupabaseConfigured || !supabase) {
      return { success: true, data: [], notesAvailable: false };
    }
    try {
      let query = supabase
        .from('user_notes')
        .select('id, target_user_id, author_user_id, author_name, kind, body, read_at, created_at')
        .order('created_at', { ascending: false })
        .limit(USER_NOTE_FETCH_LIMIT);

      const cleanTarget = typeof targetUserId === 'string' ? targetUserId.trim() : '';
      if (cleanTarget) {
        query = query.eq('target_user_id', cleanTarget);
      }

      const { data, error } = await query;
      if (error) {
        if (isMissingUserNotesTableError(error)) {
          return {
            success: true,
            data: [],
            notesAvailable: false,
            code: error.code || '42P01',
          };
        }
        return {
          success: false,
          error: error.message || 'Could not load notes.',
          code: error.code,
        };
      }

      return {
        success: true,
        data: (data || []).map(mapUserNoteFromDb),
        notesAvailable: true,
      };
    } catch (err: any) {
      if (isMissingUserNotesTableError(err)) {
        return {
          success: true,
          data: [],
          notesAvailable: false,
          code: err?.code || '42P01',
        };
      }
      return {
        success: false,
        error: err?.message || 'Could not load notes.',
        code: err?.code,
      };
    }
  },

  async insertUserNote(input: {
    targetUserId: string;
    authorUserId: string;
    authorName: string;
    kind: UserNoteKind;
    body: string;
  }): Promise<UserNotesResult<UserNote>> {
    const validation = validateUserNoteInput(input);
    if (!validation.ok) {
      return {
        success: false,
        error: validation.error,
        code: validation.code,
      };
    }

    const authorUserId = typeof input.authorUserId === 'string' ? input.authorUserId.trim() : '';
    const authorName = typeof input.authorName === 'string' ? input.authorName.trim() : '';
    if (!authorUserId || !authorName) {
      return { success: false, error: 'Missing author identity.', code: 'VALIDATION_AUTHOR' };
    }

    if (previewReadOnlyMode) {
      return {
        success: false,
        error: 'Preview mode is read-only. Notes cannot be sent.',
        code: 'PREVIEW_READ_ONLY',
      };
    }
    if (!isSupabaseConfigured || !supabase) {
      return {
        success: false,
        error: 'Notes are not turned on in this environment yet.',
        code: 'NOT_CONFIGURED',
        notesAvailable: false,
      };
    }

    try {
      const { data, error } = await supabase
        .from('user_notes')
        .insert({
          target_user_id: validation.value.targetUserId,
          author_user_id: authorUserId,
          author_name: authorName,
          kind: validation.value.kind,
          body: validation.value.body,
        })
        .select('id, target_user_id, author_user_id, author_name, kind, body, read_at, created_at')
        .single();

      if (error) {
        if (isMissingUserNotesTableError(error)) {
          return {
            success: false,
            error: 'Notes are not turned on in this environment yet.',
            code: error.code || '42P01',
            notesAvailable: false,
          };
        }
        return {
          success: false,
          error: error.message || 'Could not send note.',
          code: error.code,
        };
      }

      return {
        success: true,
        data: mapUserNoteFromDb(data),
        notesAvailable: true,
      };
    } catch (err: any) {
      if (isMissingUserNotesTableError(err)) {
        return {
          success: false,
          error: 'Notes are not turned on in this environment yet.',
          code: err?.code || '42P01',
          notesAvailable: false,
        };
      }
      return {
        success: false,
        error: err?.message || 'Could not send note.',
        code: err?.code,
      };
    }
  },

  async deleteUserNote(id: string): Promise<UserNotesResult> {
    const cleanId = typeof id === 'string' ? id.trim() : '';
    if (!cleanId) {
      return { success: false, error: 'Missing note ID.', code: 'VALIDATION_ID' };
    }
    if (previewReadOnlyMode) {
      return {
        success: false,
        error: 'Preview mode is read-only. Notes cannot be deleted.',
        code: 'PREVIEW_READ_ONLY',
      };
    }
    if (!isSupabaseConfigured || !supabase) {
      return {
        success: false,
        error: 'Notes are not turned on in this environment yet.',
        code: 'NOT_CONFIGURED',
        notesAvailable: false,
      };
    }

    try {
      const { error } = await supabase.from('user_notes').delete().eq('id', cleanId);
      if (error) {
        if (isMissingUserNotesTableError(error)) {
          return {
            success: false,
            error: 'Notes are not turned on in this environment yet.',
            code: error.code || '42P01',
            notesAvailable: false,
          };
        }
        return {
          success: false,
          error: error.message || 'Could not delete note.',
          code: error.code,
        };
      }
      return { success: true, notesAvailable: true };
    } catch (err: any) {
      if (isMissingUserNotesTableError(err)) {
        return {
          success: false,
          error: 'Notes are not turned on in this environment yet.',
          code: err?.code || '42P01',
          notesAvailable: false,
        };
      }
      return {
        success: false,
        error: err?.message || 'Could not delete note.',
        code: err?.code,
      };
    }
  },

  async markUserNoteRead(id: string): Promise<UserNotesResult<boolean>> {
    const cleanId = typeof id === 'string' ? id.trim() : '';
    if (!cleanId) {
      return { success: false, error: 'Missing note ID.', code: 'VALIDATION_ID' };
    }
    if (previewReadOnlyMode) {
      return {
        success: false,
        error: 'Preview mode is read-only.',
        code: 'PREVIEW_READ_ONLY',
      };
    }
    if (!isSupabaseConfigured || !supabase) {
      return {
        success: false,
        error: 'Notes are not turned on in this environment yet.',
        code: 'NOT_CONFIGURED',
        notesAvailable: false,
      };
    }

    try {
      const { data, error } = await supabase.rpc('mark_user_note_read', { p_note_id: cleanId });
      if (error) {
        if (isMissingUserNotesRpcError(error)) {
          return {
            success: false,
            error: 'Notes are not turned on in this environment yet.',
            code: error.code || '42P01',
            notesAvailable: false,
          };
        }
        return {
          success: false,
          error: error.message || 'Could not mark note as read.',
          code: error.code,
        };
      }
      return {
        success: true,
        data: Boolean(data),
        notesAvailable: true,
      };
    } catch (err: any) {
      if (isMissingUserNotesRpcError(err)) {
        return {
          success: false,
          error: 'Notes are not turned on in this environment yet.',
          code: err?.code || '42P01',
          notesAvailable: false,
        };
      }
      return {
        success: false,
        error: err?.message || 'Could not mark note as read.',
        code: err?.code,
      };
    }
  },

  // ── 11. Intern Tasks (`public.intern_tasks`, `public.intern_task_steps`) ──
  async fetchInternTasks(): Promise<InternTasksResult<InternTask[]>> {
    if (previewReadOnlyMode || !isSupabaseConfigured || !supabase) {
      return { success: true, data: [], internTasksAvailable: false };
    }
    try {
      const { data: taskRows, error: tasksError } = await supabase
        .from('intern_tasks')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(INTERN_TASK_FETCH_LIMIT);

      if (tasksError) {
        if (isMissingInternTasksTableError(tasksError)) {
          return {
            success: true,
            data: [],
            internTasksAvailable: false,
            code: tasksError.code || '42P01',
          };
        }
        return {
          success: false,
          error: tasksError.message || 'Could not load intern tasks.',
          code: tasksError.code,
        };
      }

      const rows = Array.isArray(taskRows) ? taskRows : [];
      if (rows.length === 0) {
        return {
          success: true,
          data: [],
          internTasksAvailable: true,
          internTaskLinksAvailable: true,
        };
      }

      const taskIds = rows.map((r: any) => String(r.id));
      const { data: stepRows, error: stepsError } = await supabase
        .from('intern_task_steps')
        .select('*')
        .in('task_id', taskIds)
        .order('position', { ascending: true });

      if (stepsError) {
        if (isMissingInternTasksTableError(stepsError)) {
          return {
            success: true,
            data: [],
            internTasksAvailable: false,
            code: stepsError.code || '42P01',
          };
        }
        return {
          success: false,
          error: stepsError.message || 'Could not load intern task steps.',
          code: stepsError.code,
        };
      }

      const stepsByTask = new Map<string, any[]>();
      for (const s of stepRows || []) {
        const tid = String(s.task_id || '');
        const bucket = stepsByTask.get(tid);
        if (bucket) bucket.push(s);
        else stepsByTask.set(tid, [s]);
      }

      let internTaskLinksAvailable = true;
      const linksByTask = new Map<string, any[]>();
      const { data: linkRows, error: linksError } = await supabase
        .from('intern_task_links')
        .select('*')
        .in('task_id', taskIds)
        .order('position', { ascending: true });

      if (linksError) {
        if (isMissingInternTaskLinksTableError(linksError)) {
          internTaskLinksAvailable = false;
        } else {
          console.error('Failed to load intern task links:', linksError.message);
        }
      } else {
        for (const l of linkRows || []) {
          const tid = String(l.task_id || '');
          const bucket = linksByTask.get(tid);
          if (bucket) bucket.push(l);
          else linksByTask.set(tid, [l]);
        }
      }

      const tasks = rows.map((row: any) =>
        mapInternTaskFromDb(
          row,
          stepsByTask.get(String(row.id)) || [],
          linksByTask.get(String(row.id)) || []
        )
      );
      return {
        success: true,
        data: tasks,
        internTasksAvailable: true,
        internTaskLinksAvailable,
      };
    } catch (err: any) {
      if (isMissingInternTasksTableError(err)) {
        return {
          success: true,
          data: [],
          internTasksAvailable: false,
          code: err?.code || '42P01',
        };
      }
      return {
        success: false,
        error: err?.message || 'Could not load intern tasks.',
        code: err?.code,
      };
    }
  },

  async createInternTask(input: {
    internUserId: string;
    groupId: string;
    title: string;
    description?: string | null;
    dueDate?: string | null;
    steps: ReadonlyArray<{ title: string }>;
    links?: ReadonlyArray<{ label: string }>;
    createdByUserId: string;
    createdByName: string;
  }): Promise<InternTasksResult<InternTask>> {
    const titleRes = validateInternTaskTitle(input.title);
    if (!titleRes.ok) return { success: false, error: titleRes.error, code: 'VALIDATION' };

    const descRes = validateInternTaskDescription(input.description);
    if (!descRes.ok) return { success: false, error: descRes.error, code: 'VALIDATION' };

    const stepsRes = validateInternTaskSteps(input.steps);
    if (!stepsRes.ok) return { success: false, error: stepsRes.error, code: 'VALIDATION' };

    const linksRes = validateInternTaskLinks(input.links);
    if (!linksRes.ok) return { success: false, error: linksRes.error, code: 'VALIDATION' };

    const internUserId = typeof input.internUserId === 'string' ? input.internUserId.trim() : '';
    const groupId = typeof input.groupId === 'string' ? input.groupId.trim() : '';
    if (!internUserId || !groupId) {
      return { success: false, error: 'Missing intern or squad.', code: 'VALIDATION' };
    }

    if (previewReadOnlyMode) {
      return { success: false, error: 'Preview mode is read-only.', code: 'PREVIEW_READ_ONLY' };
    }
    if (!isSupabaseConfigured || !supabase) {
      return {
        success: false,
        error: 'Intern tasks are not turned on in this environment yet.',
        code: 'NOT_CONFIGURED',
        internTasksAvailable: false,
      };
    }

    try {
      const { data: taskRow, error: taskError } = await supabase
        .from('intern_tasks')
        .insert({
          intern_user_id: internUserId,
          group_id: groupId,
          title: titleRes.value,
          description: descRes.value,
          due_date: input.dueDate ? input.dueDate.trim() : null,
          created_by_user_id: input.createdByUserId,
          created_by_name: input.createdByName,
        })
        .select('*')
        .single();

      if (taskError) {
        if (isMissingInternTasksTableError(taskError)) {
          return {
            success: false,
            error: 'Intern tasks are not turned on in this environment yet.',
            code: taskError.code || '42P01',
            internTasksAvailable: false,
          };
        }
        return {
          success: false,
          error: taskError.message || 'Could not create intern task.',
          code: taskError.code,
        };
      }

      const stepInserts = stepsRes.titles.map((stepTitle, idx) => ({
        task_id: taskRow.id,
        position: idx,
        title: stepTitle,
      }));

      const { data: insertedSteps, error: stepsError } = await supabase
        .from('intern_task_steps')
        .insert(stepInserts)
        .select('*');

      if (stepsError) {
        // Roll back the orphaned parent task if step creation failed
        await supabase.from('intern_tasks').delete().eq('id', taskRow.id);
        if (isMissingInternTasksTableError(stepsError)) {
          return {
            success: false,
            error: 'Intern tasks are not turned on in this environment yet.',
            code: stepsError.code || '42P01',
            internTasksAvailable: false,
          };
        }
        return {
          success: false,
          error: stepsError.message || 'Could not save task steps.',
          code: stepsError.code,
        };
      }

      let insertedLinks: any[] = [];
      let internTaskLinksAvailable = true;
      if (linksRes.labels.length > 0) {
        const linkInserts = linksRes.labels.map((label, idx) => ({
          task_id: taskRow.id,
          position: idx,
          label,
        }));
        const { data: linkRows, error: linksError } = await supabase
          .from('intern_task_links')
          .insert(linkInserts)
          .select('*');

        if (linksError) {
          if (isMissingInternTaskLinksTableError(linksError)) {
            internTaskLinksAvailable = false;
          } else {
            await supabase.from('intern_tasks').delete().eq('id', taskRow.id);
            return {
              success: false,
              error: linksError.message || 'Could not save task links.',
              code: linksError.code,
            };
          }
        } else {
          insertedLinks = linkRows || [];
        }
      }

      return {
        success: true,
        data: mapInternTaskFromDb(taskRow, insertedSteps || [], insertedLinks),
        internTasksAvailable: true,
        internTaskLinksAvailable,
      };
    } catch (err: any) {
      if (isMissingInternTasksTableError(err)) {
        return {
          success: false,
          error: 'Intern tasks are not turned on in this environment yet.',
          code: err?.code || '42P01',
          internTasksAvailable: false,
        };
      }
      return {
        success: false,
        error: err?.message || 'Could not create intern task.',
        code: err?.code,
      };
    }
  },

  async updateInternTask(
    id: string,
    fields: { title: string; description?: string | null; dueDate?: string | null }
  ): Promise<InternTasksResult<InternTask>> {
    const cleanId = typeof id === 'string' ? id.trim() : '';
    const titleRes = validateInternTaskTitle(fields.title);
    if (!cleanId) return { success: false, error: 'Missing task ID.' };
    if (!titleRes.ok) return { success: false, error: titleRes.error, code: 'VALIDATION' };

    const descRes = validateInternTaskDescription(fields.description);
    if (!descRes.ok) return { success: false, error: descRes.error, code: 'VALIDATION' };

    if (previewReadOnlyMode) {
      return { success: false, error: 'Preview mode is read-only.', code: 'PREVIEW_READ_ONLY' };
    }
    if (!isSupabaseConfigured || !supabase) {
      return {
        success: false,
        error: 'Intern tasks are not turned on in this environment yet.',
        code: 'NOT_CONFIGURED',
        internTasksAvailable: false,
      };
    }

    try {
      const { data, error } = await supabase
        .from('intern_tasks')
        .update({
          title: titleRes.value,
          description: descRes.value,
          due_date: fields.dueDate ? fields.dueDate.trim() : null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', cleanId)
        .select('*')
        .single();

      if (error) {
        if (isMissingInternTasksTableError(error)) {
          return {
            success: false,
            error: 'Intern tasks are not turned on in this environment yet.',
            code: error.code || '42P01',
            internTasksAvailable: false,
          };
        }
        return { success: false, error: error.message || 'Could not update task.', code: error.code };
      }

      const [{ data: stepRows }, { data: linkRows }] = await Promise.all([
        supabase
          .from('intern_task_steps')
          .select('*')
          .eq('task_id', cleanId)
          .order('position', { ascending: true }),
        supabase
          .from('intern_task_links')
          .select('*')
          .eq('task_id', cleanId)
          .order('position', { ascending: true }),
      ]);

      return {
        success: true,
        data: mapInternTaskFromDb(data, stepRows || [], linkRows || []),
        internTasksAvailable: true,
      };
    } catch (err: any) {
      if (isMissingInternTasksTableError(err)) {
        return {
          success: false,
          error: 'Intern tasks are not turned on in this environment yet.',
          code: err?.code || '42P01',
          internTasksAvailable: false,
        };
      }
      return { success: false, error: err?.message || 'Could not update task.', code: err?.code };
    }
  },

  async replaceInternTaskSteps(
    taskId: string,
    existingSteps: readonly InternTaskStep[],
    nextSteps: ReadonlyArray<{ id?: string; title: string }>
  ): Promise<InternTasksResult<InternTaskStep[]>> {
    const cleanTaskId = typeof taskId === 'string' ? taskId.trim() : '';
    if (!cleanTaskId) return { success: false, error: 'Missing task ID.' };

    const stepsRes = validateInternTaskSteps(nextSteps);
    if (!stepsRes.ok) return { success: false, error: stepsRes.error, code: 'VALIDATION' };

    if (previewReadOnlyMode) {
      return { success: false, error: 'Preview mode is read-only.', code: 'PREVIEW_READ_ONLY' };
    }
    if (!isSupabaseConfigured || !supabase) {
      return {
        success: false,
        error: 'Intern tasks are not turned on in this environment yet.',
        code: 'NOT_CONFIGURED',
        internTasksAvailable: false,
      };
    }

    try {
      const existingById = new Map(existingSteps.map((s) => [s.id, s]));
      const keptIds = new Set<string>();
      const updates: Array<{ id: string; position: number; title: string }> = [];
      const inserts: Array<{ task_id: string; position: number; title: string }> = [];

      nextSteps.forEach((step, idx) => {
        const cleanTitle = stepsRes.titles[idx];
        if (step.id && existingById.has(step.id)) {
          keptIds.add(step.id);
          updates.push({ id: step.id, position: idx, title: cleanTitle });
        } else {
          inserts.push({ task_id: cleanTaskId, position: idx, title: cleanTitle });
        }
      });

      const removedIds = existingSteps
        .filter((s) => !keptIds.has(s.id))
        .map((s) => s.id);

      if (removedIds.length > 0) {
        const { error: delErr } = await supabase
          .from('intern_task_steps')
          .delete()
          .in('id', removedIds);
        if (delErr) {
          if (isMissingInternTasksTableError(delErr)) {
            return {
              success: false,
              error: 'Intern tasks are not turned on in this environment yet.',
              code: delErr.code || '42P01',
              internTasksAvailable: false,
            };
          }
          return { success: false, error: delErr.message || 'Could not remove steps.', code: delErr.code };
        }
      }

      for (const u of updates) {
        const { error: updErr } = await supabase
          .from('intern_task_steps')
          .update({ position: u.position, title: u.title })
          .eq('id', u.id);
        if (updErr) {
          return { success: false, error: updErr.message || 'Could not update steps.', code: updErr.code };
        }
      }

      if (inserts.length > 0) {
        const { error: insErr } = await supabase.from('intern_task_steps').insert(inserts);
        if (insErr) {
          return { success: false, error: insErr.message || 'Could not add steps.', code: insErr.code };
        }
      }

      const { data: freshRows, error: fetchErr } = await supabase
        .from('intern_task_steps')
        .select('*')
        .eq('task_id', cleanTaskId)
        .order('position', { ascending: true });

      if (fetchErr) {
        return { success: false, error: fetchErr.message || 'Could not reload steps.', code: fetchErr.code };
      }

      return {
        success: true,
        data: (freshRows || []).map(mapInternTaskStepFromDb),
        internTasksAvailable: true,
      };
    } catch (err: any) {
      if (isMissingInternTasksTableError(err)) {
        return {
          success: false,
          error: 'Intern tasks are not turned on in this environment yet.',
          code: err?.code || '42P01',
          internTasksAvailable: false,
        };
      }
      return { success: false, error: err?.message || 'Could not update steps.', code: err?.code };
    }
  },

  async setStepScore(
    stepId: string,
    score: number | null,
    actor: { userId: string; userName: string }
  ): Promise<InternTasksResult<InternTaskStep>> {
    const cleanStepId = typeof stepId === 'string' ? stepId.trim() : '';
    if (!cleanStepId) return { success: false, error: 'Missing step ID.' };

    const scoreRes = validateInternTaskStepScore(score);
    if (!scoreRes.ok) return { success: false, error: scoreRes.error, code: 'VALIDATION' };

    if (previewReadOnlyMode) {
      return { success: false, error: 'Preview mode is read-only.', code: 'PREVIEW_READ_ONLY' };
    }
    if (!isSupabaseConfigured || !supabase) {
      return {
        success: false,
        error: 'Intern tasks are not turned on in this environment yet.',
        code: 'NOT_CONFIGURED',
        internTasksAvailable: false,
      };
    }

    try {
      const payload =
        scoreRes.value === null
          ? {
              score: null,
              scored_at: null,
              scored_by_user_id: null,
              scored_by_name: null,
            }
          : {
              score: scoreRes.value,
              scored_at: new Date().toISOString(),
              scored_by_user_id: actor.userId,
              scored_by_name: actor.userName,
            };

      const { data, error } = await supabase
        .from('intern_task_steps')
        .update(payload)
        .eq('id', cleanStepId)
        .select('*')
        .single();

      if (error) {
        if (isMissingInternTasksTableError(error)) {
          return {
            success: false,
            error: 'Intern tasks are not turned on in this environment yet.',
            code: error.code || '42P01',
            internTasksAvailable: false,
          };
        }
        return { success: false, error: error.message || 'Could not save score.', code: error.code };
      }

      return {
        success: true,
        data: mapInternTaskStepFromDb(data),
        internTasksAvailable: true,
      };
    } catch (err: any) {
      if (isMissingInternTasksTableError(err)) {
        return {
          success: false,
          error: 'Intern tasks are not turned on in this environment yet.',
          code: err?.code || '42P01',
          internTasksAvailable: false,
        };
      }
      return { success: false, error: err?.message || 'Could not save score.', code: err?.code };
    }
  },

  async setTaskRemarks(
    taskId: string,
    text: string,
    actorName: string
  ): Promise<InternTasksResult<InternTask>> {
    const cleanTaskId = typeof taskId === 'string' ? taskId.trim() : '';
    if (!cleanTaskId) return { success: false, error: 'Missing task ID.' };

    const remRes = validateInternTaskRemarks(text);
    if (!remRes.ok) return { success: false, error: remRes.error, code: 'VALIDATION' };

    if (previewReadOnlyMode) {
      return { success: false, error: 'Preview mode is read-only.', code: 'PREVIEW_READ_ONLY' };
    }
    if (!isSupabaseConfigured || !supabase) {
      return {
        success: false,
        error: 'Intern tasks are not turned on in this environment yet.',
        code: 'NOT_CONFIGURED',
        internTasksAvailable: false,
      };
    }

    try {
      const nowIso = new Date().toISOString();
      const { data, error } = await supabase
        .from('intern_tasks')
        .update({
          remarks: remRes.value,
          remarks_updated_at: nowIso,
          remarks_updated_by: actorName,
          updated_at: nowIso,
        })
        .eq('id', cleanTaskId)
        .select('*')
        .single();

      if (error) {
        if (isMissingInternTasksTableError(error)) {
          return {
            success: false,
            error: 'Intern tasks are not turned on in this environment yet.',
            code: error.code || '42P01',
            internTasksAvailable: false,
          };
        }
        return { success: false, error: error.message || 'Could not save remarks.', code: error.code };
      }

      const [{ data: stepRows }, { data: linkRows }] = await Promise.all([
        supabase
          .from('intern_task_steps')
          .select('*')
          .eq('task_id', cleanTaskId)
          .order('position', { ascending: true }),
        supabase
          .from('intern_task_links')
          .select('*')
          .eq('task_id', cleanTaskId)
          .order('position', { ascending: true }),
      ]);

      return {
        success: true,
        data: mapInternTaskFromDb(data, stepRows || [], linkRows || []),
        internTasksAvailable: true,
      };
    } catch (err: any) {
      if (isMissingInternTasksTableError(err)) {
        return {
          success: false,
          error: 'Intern tasks are not turned on in this environment yet.',
          code: err?.code || '42P01',
          internTasksAvailable: false,
        };
      }
      return { success: false, error: err?.message || 'Could not save remarks.', code: err?.code };
    }
  },

  async deleteInternTask(id: string): Promise<InternTasksResult> {
    const cleanId = typeof id === 'string' ? id.trim() : '';
    if (!cleanId) return { success: false, error: 'Missing task ID.' };

    if (previewReadOnlyMode) {
      return { success: false, error: 'Preview mode is read-only.', code: 'PREVIEW_READ_ONLY' };
    }
    if (!isSupabaseConfigured || !supabase) {
      return {
        success: false,
        error: 'Intern tasks are not turned on in this environment yet.',
        code: 'NOT_CONFIGURED',
        internTasksAvailable: false,
      };
    }

    try {
      const { error } = await supabase.from('intern_tasks').delete().eq('id', cleanId);
      if (error) {
        if (isMissingInternTasksTableError(error)) {
          return {
            success: false,
            error: 'Intern tasks are not turned on in this environment yet.',
            code: error.code || '42P01',
            internTasksAvailable: false,
          };
        }
        return { success: false, error: error.message || 'Could not delete task.', code: error.code };
      }
      return { success: true, internTasksAvailable: true };
    } catch (err: any) {
      if (isMissingInternTasksTableError(err)) {
        return {
          success: false,
          error: 'Intern tasks are not turned on in this environment yet.',
          code: err?.code || '42P01',
          internTasksAvailable: false,
        };
      }
      return { success: false, error: err?.message || 'Could not delete task.', code: err?.code };
    }
  },

  async replaceInternTaskLinks(
    taskId: string,
    existingLinks: readonly InternTaskLink[],
    nextLinks: ReadonlyArray<{ id?: string; label: string }>
  ): Promise<InternTasksResult<InternTaskLink[]>> {
    const cleanTaskId = typeof taskId === 'string' ? taskId.trim() : '';
    if (!cleanTaskId) return { success: false, error: 'Missing task ID.' };

    const linksRes = validateInternTaskLinks(nextLinks);
    if (!linksRes.ok) return { success: false, error: linksRes.error, code: 'VALIDATION' };

    if (previewReadOnlyMode) {
      return { success: false, error: 'Preview mode is read-only.', code: 'PREVIEW_READ_ONLY' };
    }
    if (!isSupabaseConfigured || !supabase) {
      return {
        success: false,
        error: 'Submission links are not turned on in this environment yet.',
        code: 'NOT_CONFIGURED',
        internTaskLinksAvailable: false,
      };
    }

    try {
      const existingById = new Map(existingLinks.map((l) => [l.id, l]));
      const keptIds = new Set<string>();
      const updates: Array<{ id: string; position: number; label: string }> = [];
      const inserts: Array<{ task_id: string; position: number; label: string }> = [];

      nextLinks.forEach((link, idx) => {
        const cleanLabel = linksRes.labels[idx];
        if (link.id && existingById.has(link.id)) {
          keptIds.add(link.id);
          updates.push({ id: link.id, position: idx, label: cleanLabel });
        } else {
          inserts.push({ task_id: cleanTaskId, position: idx, label: cleanLabel });
        }
      });

      const removedIds = existingLinks
        .filter((l) => !keptIds.has(l.id))
        .map((l) => l.id);

      if (removedIds.length > 0) {
        const { error: delErr } = await supabase
          .from('intern_task_links')
          .delete()
          .in('id', removedIds);
        if (delErr) {
          if (isMissingInternTaskLinksTableError(delErr)) {
            return {
              success: false,
              error: 'Submission links are not turned on in this environment yet.',
              code: delErr.code || '42P01',
              internTaskLinksAvailable: false,
            };
          }
          return { success: false, error: delErr.message || 'Could not remove links.', code: delErr.code };
        }
      }

      for (const u of updates) {
        const { error: updErr } = await supabase
          .from('intern_task_links')
          .update({ position: u.position, label: u.label })
          .eq('id', u.id);
        if (updErr) {
          if (isMissingInternTaskLinksTableError(updErr)) {
            return {
              success: false,
              error: 'Submission links are not turned on in this environment yet.',
              code: updErr.code || '42P01',
              internTaskLinksAvailable: false,
            };
          }
          return { success: false, error: updErr.message || 'Could not update links.', code: updErr.code };
        }
      }

      if (inserts.length > 0) {
        const { error: insErr } = await supabase.from('intern_task_links').insert(inserts);
        if (insErr) {
          if (isMissingInternTaskLinksTableError(insErr)) {
            return {
              success: false,
              error: 'Submission links are not turned on in this environment yet.',
              code: insErr.code || '42P01',
              internTaskLinksAvailable: false,
            };
          }
          return { success: false, error: insErr.message || 'Could not add links.', code: insErr.code };
        }
      }

      if (existingLinks.length === 0 && inserts.length === 0) {
        return { success: true, data: [], internTaskLinksAvailable: true };
      }

      const { data: freshRows, error: fetchErr } = await supabase
        .from('intern_task_links')
        .select('*')
        .eq('task_id', cleanTaskId)
        .order('position', { ascending: true });

      if (fetchErr) {
        if (isMissingInternTaskLinksTableError(fetchErr)) {
          return {
            success: false,
            error: 'Submission links are not turned on in this environment yet.',
            code: fetchErr.code || '42P01',
            internTaskLinksAvailable: false,
          };
        }
        return { success: false, error: fetchErr.message || 'Could not reload links.', code: fetchErr.code };
      }

      return {
        success: true,
        data: (freshRows || []).map(mapInternTaskLinkFromDb),
        internTaskLinksAvailable: true,
      };
    } catch (err: any) {
      if (isMissingInternTaskLinksTableError(err)) {
        return {
          success: false,
          error: 'Submission links are not turned on in this environment yet.',
          code: err?.code || '42P01',
          internTaskLinksAvailable: false,
        };
      }
      return { success: false, error: err?.message || 'Could not update links.', code: err?.code };
    }
  },

  async submitInternTaskLink(
    linkId: string,
    url: string
  ): Promise<InternTasksResult<boolean>> {
    const cleanId = typeof linkId === 'string' ? linkId.trim() : '';
    if (!cleanId) return { success: false, error: 'Missing link ID.' };

    const urlRes = validateInternTaskSubmissionUrl(url);
    if (!urlRes.ok) {
      return { success: false, error: urlRes.error, code: 'VALIDATION' };
    }

    if (previewReadOnlyMode) {
      return { success: false, error: 'Preview mode is read-only.', code: 'PREVIEW_READ_ONLY' };
    }
    if (!isSupabaseConfigured || !supabase) {
      return {
        success: false,
        error: 'Submission links are not turned on in this environment yet.',
        code: 'NOT_CONFIGURED',
        internTaskLinksAvailable: false,
      };
    }

    try {
      const { data, error } = await supabase.rpc('submit_intern_task_link', {
        p_link_id: cleanId,
        p_url: urlRes.value,
      });

      if (error) {
        if (isMissingInternTaskLinksTableError(error)) {
          return {
            success: false,
            error: 'Submission links are not turned on in this environment yet.',
            code: error.code || '42P01',
            internTaskLinksAvailable: false,
          };
        }
        return {
          success: false,
          error: error.message || 'Could not submit link.',
          code: error.code,
        };
      }

      if (data === false) {
        return {
          success: false,
          error: 'You do not have permission to update this link.',
          code: 'FORBIDDEN',
        };
      }

      return {
        success: true,
        data: Boolean(data),
        internTaskLinksAvailable: true,
      };
    } catch (err: any) {
      if (isMissingInternTaskLinksTableError(err)) {
        return {
          success: false,
          error: 'Submission links are not turned on in this environment yet.',
          code: err?.code || '42P01',
          internTaskLinksAvailable: false,
        };
      }
      return {
        success: false,
        error: err?.message || 'Could not submit link.',
        code: err?.code,
      };
    }
  }
};

export interface PublicTeamRow {
  id: string;
  name: string;
  title: string | null;
  role: string | null;
  role_tier: string | null;
  group_id: string | null;
  avatar_url: string | null;
  specialties: string[] | null;
  bio: string | null;
  short_info: string | null;
  portfolio_url: string | null;
  status: string;
}

export type PublicTeamResult =
  | { ok: true; rows: PublicTeamRow[] }
  | { ok: false; error: string };

const PUBLIC_TEAM_CACHE_TTL_MS = 5 * 60 * 1000;
let cachedPublicTeam: { expiresAt: number; promise: Promise<PublicTeamResult> } | null = null;

/**
 * Fetches active public team members via `get_public_team_members` RPC using the anon client.
 * Caches the promise for 5 minutes so AboutSection and TeamSection share a single request.
 */
export function fetchPublicTeam(): Promise<PublicTeamResult> {
  const now = Date.now();
  if (cachedPublicTeam && now < cachedPublicTeam.expiresAt) {
    return cachedPublicTeam.promise;
  }

  if (!isSupabaseConfigured || !supabase) {
    return Promise.resolve({ ok: false, error: 'Database client not configured' });
  }

  const client = supabase;
  const promise = (async (): Promise<PublicTeamResult> => {
    try {
      const { data, error } = await client.rpc('get_public_team_members');
      if (error) {
        return { ok: false, error: error.message || 'Failed to load public team' };
      }
      const rows = Array.isArray(data) ? (data as PublicTeamRow[]) : [];
      return { ok: true, rows };
    } catch (err: any) {
      return { ok: false, error: err?.message || 'Failed to load public team' };
    }
  })();

  cachedPublicTeam = {
    expiresAt: now + PUBLIC_TEAM_CACHE_TTL_MS,
    promise,
  };

  return promise;
}

/**
 * Verifies a single certificate via `verify_certificate` RPC using the anon client.
 * Trims and rejects empty IDs before calling; returns mapped Certificate or null if not found.
 */
export async function verifyPublicCertificate(certId: string): Promise<Certificate | null> {
  const cleanId = typeof certId === 'string' ? certId.trim() : '';
  if (!cleanId || !isSupabaseConfigured || !supabase) {
    return null;
  }

  try {
    const { data, error } = await supabase.rpc('verify_certificate', { p_cert_id: cleanId });
    if (error || !data) {
      return null;
    }
    const row = Array.isArray(data) ? data[0] : data;
    if (!row || typeof row !== 'object' || !row.id) {
      return null;
    }
    return mapCertFromDb(row);
  } catch {
    return null;
  }
}

// ── Helpers to map database column names to frontend camelCase types ──

function mapUserFromDb(row: any): User {
  const rawPerms = Array.isArray(row.custom_permissions) ? row.custom_permissions : [];
  const isCeoMaster = rawPerms.includes('ceo_master');
  const delegatedPermissions = rawPerms.filter((p: string) => p !== 'ceo_master');
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: (row.role as UserRole) || 'freelancer',
    roleTier: (row.role_tier as UserRoleTier) || 'member',
    groupId: row.group_id as GroupId,
    title: row.title || 'Specialist',
    avatarUrl: row.avatar_url || `https://ui-avatars.com/api/?name=${encodeURIComponent(row.name || 'User')}&background=1F7A8C&color=fff`,
    specialties: Array.isArray(row.specialties) ? row.specialties : [],
    status: row.status || 'active',
    joinYear: row.join_year || 2026,
    bio: row.bio || '',
    shortInfo: row.short_info || '',
    portfolioUrl: row.portfolio_url || '',
    phone: row.phone || '',
    joinedAt: row.created_at || undefined,
    memberId: row.member_id || 'DGH2600001',
    forcePasswordChange: row.is_first_login || false,
    isCeoMaster,
    completedProjectsCount: 0,
    totalEarnings: 0,
    rating: 5.0,
    delegatedPermissions
  };
}

function mapLeadFromDb(row: any): Lead {
  const scopeText = typeof row.scope_description === 'string' ? row.scope_description : '';
  const phoneMatch = scopeText.match(/Client Phone \/ WhatsApp:\s*([^\n\r]+)/i) ||
                     scopeText.match(/Phone:\s*([^\n\r]+)/i);
  const clientPhone = row.client_phone || row.phone || (phoneMatch ? phoneMatch[1].trim() : undefined);
  const timelineMatch = scopeText.match(/^Timeline:\s*([^\n\r]+)/im);
  const timeline = (typeof row.timeline === 'string' && row.timeline.trim())
    ? row.timeline.trim()
    : (timelineMatch ? timelineMatch[1].trim() : undefined);
  const budgetLineMatch = scopeText.match(/^Budget:\s*([^\n\r]+)/im);
  const rawBudgetRange = (typeof row.budget_range === 'string' && row.budget_range.trim())
    ? row.budget_range.trim()
    : (budgetLineMatch ? budgetLineMatch[1].trim() : '');
  const currMatch = (budgetLineMatch?.[1] || rawBudgetRange).match(/\(([A-Z]{3})\)/i) ||
    rawBudgetRange.match(/\b(USD|PKR|EUR|GBP|AED|SAR|CAD|AUD)\b/i);
  const singleBudgetNumMatch = rawBudgetRange
    .replace(/\(([A-Z]{3})\)/gi, '')
    .replace(/\b(USD|PKR|EUR|GBP|AED|SAR|CAD|AUD)\b/gi, '')
    .replace(/[$€£,]/g, '')
    .trim()
    .match(/^\d+(?:\.\d+)?$/);
  const parsedEstimate = singleBudgetNumMatch ? Number(singleBudgetNumMatch[0]) : 0;

  return {
    id: row.id,
    title: row.title || (scopeText ? scopeText.slice(0, 40) : `Inquiry from ${row.client_name}`),
    clientName: row.client_name || 'Client',
    clientEmail: row.email || '',
    clientCompany: row.company_name || '',
    clientPhone,
    phone: clientPhone,
    submittedByUserId: row.assigned_to || '',
    submittedByUserName: 'Client Portal Intake',
    brief: scopeText,
    budgetRange: rawBudgetRange || undefined,
    budgetEstimate: parsedEstimate,
    currency: currMatch ? currMatch[1].toUpperCase() : undefined,
    timeline,
    suggestedGroupId: (row.target_group_id as GroupId) || 'tech',
    status: (row.status === DB_LEAD_STATUS_NEW ? 'new_lead' : row.status) as PipelineStage,
    createdAt: row.created_at || new Date().toISOString()
  };
}

function mapProjectFromDb(row: any): Project {
  const totalValue = Number(row.total_budget || 0);
  const externalFee = Number(row.client_deposit || 0);
  return {
    id: row.id,
    leadId: row.lead_id,
    title: row.title || 'Client Project',
    clientName: row.client_name || 'Client',
    clientEmail: row.client_email || '',
    clientCompany: row.client_company || '',
    groupId: (row.group_id as GroupId) || 'tech',
    assignedLeaderId: row.assigned_leader_id || FALLBACK_LEADER_USER_ID,
    assignedLeaderName: row.assigned_leader_name || 'Squad Leader',
    brief: row.brief || row.title || '',
    totalValue,
    externalFee,
    netRevenue: totalValue - externalFee,
    isLeadGenIndependent: row.split_type === 'independent_lead',
    leadGenUserPct: 15,
    splitManagementPct: Number(row.custom_management_share || 20),
    splitLeaderPct: Number(row.custom_group_leader_share || 20),
    splitFreelancerPct: Number(row.custom_freelancer_share || 60),
    assignments: Array.isArray(row.assignments) ? row.assignments : [],
    status: (row.stage as PipelineStage) || 'assigned',
    deliverables: Array.isArray(row.deliverables) ? row.deliverables : [],
    comments: Array.isArray(row.comments) ? row.comments : [],
    createdAt: row.created_at || new Date().toISOString(),
    completedAt: row.completed_date || undefined
  };
}

function mapAssignmentFromDb(row: any): Assignment {
  let parsedDetails: any = {};
  if (row.submission_notes && typeof row.submission_notes === 'string') {
    try {
      parsedDetails = JSON.parse(row.submission_notes);
    } catch {
      parsedDetails = {};
    }
  }

  return {
    id: row.id,
    projectId: row.project_id || parsedDetails.projectId,
    leadId: typeof parsedDetails.leadId === 'string' && parsedDetails.leadId.trim()
      ? parsedDetails.leadId.trim()
      : undefined,
    requestedTimeline: typeof parsedDetails.requestedTimeline === 'string' && parsedDetails.requestedTimeline.trim()
      ? parsedDetails.requestedTimeline.trim()
      : undefined,
    clientName: typeof parsedDetails.clientName === 'string' ? parsedDetails.clientName : 'Enterprise Client',
    clientEmail: parsedDetails.clientEmail,
    clientCompany: parsedDetails.clientCompany,
    totalBudget:
      typeof parsedDetails.totalBudget === 'number'
        ? parsedDetails.totalBudget
        : Number(row.payout_amount || 0),
    totalBudgetCurrency:
      typeof parsedDetails.totalBudgetCurrency === 'string' && parsedDetails.totalBudgetCurrency.trim()
        ? parsedDetails.totalBudgetCurrency.trim().toUpperCase()
        : undefined,
    assignedLeaderId:
      typeof parsedDetails.assignedLeaderId === 'string'
        ? parsedDetails.assignedLeaderId
        : (row.assigned_to_user_id || FALLBACK_OWNER_USER_ID),
    assignedLeaderName: parsedDetails.assignedLeaderName || 'Lead Coordinator',
    assignedMemberIds: parsedDetails.assignedMemberIds || [row.assigned_to_user_id || FALLBACK_MEMBER_USER_ID],
    squad: (parsedDetails.squad as GroupId) || 'tech',
    status: (row.status as PipelineStage) || 'in_progress',
    sanitizedBrief: parsedDetails.sanitizedBrief || {
      title: row.title || 'Active Sprint Assignment',
      scope: row.description || 'Deliver project milestones according to specification.',
      deliverables: ['Production Code', 'Documentation'],
      deadline: row.deadline || ''
    },
    subTasks: Array.isArray(parsedDetails.subTasks) ? parsedDetails.subTasks : [],
    milestones: Array.isArray(parsedDetails.milestones) ? parsedDetails.milestones : [],
    deliverables: Array.isArray(row.deliverables) ? row.deliverables : [],
    comments: Array.isArray(row.comments) ? row.comments : [],
    createdBy: parsedDetails.createdBy || 'Management',
    createdAt: row.created_at || new Date().toISOString()
  };
}

export function mapCertFromDb(row: any): Certificate {
  const pdfConf = (row.pdf_config && typeof row.pdf_config === 'object') ? row.pdf_config : {};
  return {
    id: row.id,
    templateId: row.template_id,
    memberId: row.member_id,
    memberName: row.member_name,
    memberDghId: row.member_dgh_id,
    type: row.type,
    documentTitle: row.document_title || 'Official Certificate',
    roleTitle: row.role_title,
    startDate: row.start_date,
    endDate: row.end_date,
    issuedDate: row.issued_date,
    status: row.status,
    clientName: row.client_name,
    projectDetails: row.project_details,
    issuedBy: row.issued_by,
    qrCodeUrl: row.qr_code_url || `/verify/${row.id}`,
    durationText: row.duration_text,
    stipendTerms: row.stipend_terms,
    evaluationCriteria: Array.isArray(row.evaluation_criteria) ? row.evaluation_criteria : [],
    introParagraph: row.intro_paragraph,
    closingParagraph: row.closing_paragraph,
    signatoryName: row.signatory_name || CERTIFICATE_DEFAULTS.signatoryName,
    signatoryTitle: row.signatory_title || CERTIFICATE_DEFAULTS.signatoryTitle,
    watermarkText: row.watermark_text || CERTIFICATE_DEFAULTS.watermarkText,
    contactEmail: row.contact_email,
    contactPhone: row.contact_phone,
    contactAddress: row.contact_address,
    pdfConfig: row.pdf_config,
    // Custom cloud properties stored in pdf_config
    driveUrl: pdfConf.driveUrl || row.drive_url || undefined,
    isLocked: pdfConf.isLocked !== undefined ? Boolean(pdfConf.isLocked) : true,
    isHidden: Boolean(pdfConf.isHidden),
    releasedAt: pdfConf.releasedAt || undefined,
    notes: pdfConf.notes || undefined
  };
}

function mapAnnouncementFromDb(row: any): Announcement {
  return {
    id: row.id,
    title: row.title,
    content: row.content || '',
    body: row.content || '',
    scope: row.scope || 'global',
    groupId: row.group_id,
    postedBy: row.author_id || row.posted_by || FALLBACK_OWNER_USER_ID,
    postedByName: row.author_name || row.posted_by_name || FALLBACK_AUTHOR_NAME,
    postedByRole: (row.author_role || row.posted_by_role || FALLBACK_AUTHOR_ROLE) as UserRoleTier,
    postedAt: row.created_at || row.posted_at || new Date().toISOString(),
    expiresAt: row.expires_at
  };
}

function mapPayoutFromDb(row: any): Payout {
  return {
    id: row.id,
    projectId: row.project_id || '',
    projectTitle: row.project_title || '',
    userId: row.user_id || '',
    userName: row.user_name || '',
    userRole: (row.user_role as UserRole) || 'freelancer',
    groupName: row.group_name || '',
    roleDescription: row.role_description || '',
    amount: Number(row.amount || 0),
    sharePct: Number(row.share_pct || 0),
    paidAt: row.paid_at || new Date().toISOString()
  };
}

function mapApplicantFromDb(row: any): Applicant {
  return {
    id: row.id,
    name: row.name || '',
    email: row.email || '',
    phone: row.phone || '',
    preferredGroupId: (row.preferred_group_id as GroupId) || 'tech',
    specialties: Array.isArray(row.specialties) ? row.specialties : [],
    portfolioUrl: row.portfolio_url || undefined,
    digiskillId: row.digiskill_id || undefined,
    yearsOfExperience: Number(row.years_of_experience || 0),
    bio: row.bio || '',
    appliedAt: row.applied_at || new Date().toISOString(),
    status: (row.status as Applicant['status']) || 'pending',
    rejectionReason: row.rejection_reason || undefined,
    followUpNotes: row.follow_up_notes || undefined
  };
}

function mapSettingsFromDb(row: any): GlobalAdminSettings {
  return {
    defaultManagementSplitPct: Number(row.default_management_split_pct ?? 20),
    defaultLeaderSplitPct: Number(row.default_leader_split_pct ?? 20),
    defaultFreelancerSplitPct: Number(row.default_freelancer_split_pct ?? 60),
    autoApproveLeads: Boolean(row.auto_approve_leads ?? false),
    payoutHoldDays: Number(row.payout_hold_days ?? 7),
    allowIndependentLeadGen: Boolean(row.allow_independent_lead_gen ?? true),
    defaultLeadGenPct: Number(row.default_lead_gen_pct ?? 15),
    minFreelancersPerProject: Number(row.min_freelancers_per_project ?? 1),
    maxActiveProjectsPerFreelancer: Number(row.max_active_projects_per_freelancer ?? 5)
  };
}
