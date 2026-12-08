// R2f (A5 follow-up): Frontend client for /api/admin-create-member (invite-based member creation).

import { supabase, isSupabaseConfigured } from './supabase';
import { User } from '../types';

export interface AdminCreateMemberPayload {
  name: string;
  email: string;
  role?: User['role'];
  roleTier?: User['roleTier'];
  groupId?: User['groupId'];
  title?: string;
  phone?: string;
  bio?: string;
  specialties?: string[];
  avatarUrl?: string;
  status?: User['status'];
  joinYear?: number;
}

export interface BulkCreateMemberRowResult {
  index: number;
  name: string;
  email: string;
  status: 'created' | 'skipped';
  reason?: string;
  user?: User;
}

async function getBearerToken(): Promise<string | null> {
  if (!isSupabaseConfigured || !supabase) return null;
  try {
    const { data } = await supabase.auth.getSession();
    return data?.session?.access_token || null;
  } catch {
    return null;
  }
}

export async function createInvitedMember(
  payload: AdminCreateMemberPayload
): Promise<{ success: boolean; user?: User; error?: string }> {
  const token = await getBearerToken();
  if (!token) {
    return { success: false, error: 'You must be signed in as an admin to invite members.' };
  }

  try {
    const res = await fetch('/api/admin-create-member', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.success) {
      return { success: false, error: data?.error || `Request failed (${res.status})` };
    }
    return { success: true, user: data.user };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Network error while inviting member.' };
  }
}

export async function bulkCreateInvitedMembers(members: AdminCreateMemberPayload[]): Promise<{
  success: boolean;
  createdCount: number;
  skippedCount: number;
  created: User[];
  results: BulkCreateMemberRowResult[];
  error?: string;
}> {
  const token = await getBearerToken();
  if (!token) {
    return {
      success: false,
      createdCount: 0,
      skippedCount: members.length,
      created: [],
      results: [],
      error: 'You must be signed in as an admin to import members.',
    };
  }

  try {
    const res = await fetch('/api/admin-create-member', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ members }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.success) {
      return {
        success: false,
        createdCount: 0,
        skippedCount: members.length,
        created: [],
        results: [],
        error: data?.error || `Bulk import failed (${res.status})`,
      };
    }
    return {
      success: true,
      createdCount: Number(data.createdCount) || 0,
      skippedCount: Number(data.skippedCount) || 0,
      created: Array.isArray(data.created) ? data.created : [],
      results: Array.isArray(data.results) ? data.results : [],
    };
  } catch (err: any) {
    return {
      success: false,
      createdCount: 0,
      skippedCount: members.length,
      created: [],
      results: [],
      error: err?.message || 'Network error during bulk import.',
    };
  }
}
