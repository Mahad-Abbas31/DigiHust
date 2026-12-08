import { createClient } from '@supabase/supabase-js';

const ROLE_PRIORITY = {
  management: 0,
  group_leader: 1,
  freelancer: 2,
  member: 3,
};

const PLACEHOLDER_AVATAR_RE =
  /ui-avatars\.com|dicebear\.com|robohash\.org|via\.placeholder\.com|default-avatar|placeholder|initials/i;

/**
 * Returns true when avatar_url points to a real custom photo rather than a
 * blank value or a generated placeholder / initials avatar URL.
 */
export function isRealAvatar(avatarUrl) {
  if (typeof avatarUrl !== 'string') return false;
  const trimmed = avatarUrl.trim();
  if (!trimmed) return false;
  if (!/^(https?:\/\/|\/)/i.test(trimmed)) return false;
  return !PLACEHOLDER_AVATAR_RE.test(trimmed);
}

function extractFirstName(fullName) {
  const first = String(fullName || '').trim().split(/\s+/)[0];
  return first || 'Expert';
}

function createServerAdminClient() {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!url || !serviceKey) {
    throw new Error('Missing Supabase server credentials');
  }
  return createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

/**
 * Queries active members from public.users using the server-side service role
 * and returns strictly non-PII aggregate counts and up to 4 public avatars.
 */
export async function getPublicExpertsSummary() {
  const adminClient = createServerAdminClient();
  const { data, error } = await adminClient
    .from('users')
    .select('name, role, avatar_url, created_at')
    .eq('status', 'active');

  if (error) {
    throw new Error(error.message || 'Database query failed');
  }

  const rows = Array.isArray(data) ? data : [];
  const totals = {
    total: rows.length,
    managers: 0,
    groupLeaders: 0,
    freelancers: 0,
    interns: 0,
  };

  const expertCandidates = [];

  for (const row of rows) {
    const role = typeof row.role === 'string' ? row.role.trim().toLowerCase() : '';
    if (role === 'intern') {
      totals.interns += 1;
      continue;
    }

    if (role === 'management') totals.managers += 1;
    else if (role === 'group_leader') totals.groupLeaders += 1;
    else if (role === 'freelancer' || role === 'member') totals.freelancers += 1;

    if (isRealAvatar(row.avatar_url)) {
      expertCandidates.push({
        firstName: extractFirstName(row.name),
        photoUrl: row.avatar_url.trim(),
        priority: ROLE_PRIORITY[role] ?? 99,
        createdAtMs: row.created_at ? Date.parse(row.created_at) || 0 : 0,
      });
    }
  }

  expertCandidates.sort((a, b) => {
    if (a.priority !== b.priority) return a.priority - b.priority;
    if (a.createdAtMs !== b.createdAtMs) return a.createdAtMs - b.createdAtMs;
    return a.firstName.localeCompare(b.firstName);
  });

  const expertCount = totals.total - totals.interns;
  const avatars = expertCandidates.slice(0, 4).map(({ firstName, photoUrl }) => ({
    firstName,
    photoUrl,
  }));

  return {
    expertCount,
    totals,
    avatars,
  };
}
