// R2f (A5 follow-up): Admin-only invite-based member creation endpoint.
// Never accepts or writes legacy credential hash columns; validates lowercase email format, invites via Supabase Auth,
// inserts linked public.users row, and rolls back Auth user if the DB insert fails.

import crypto from 'node:crypto';
import { applyCors, isAllowedOrigin, requireUser } from './_lib/auth.js';

export const EMAIL_RE =
  /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;

const VALID_ROLES = new Set(['management', 'group_leader', 'freelancer', 'member', 'intern']);
const VALID_TIERS = new Set(['ceo', 'manager', 'group_leader', 'specialist', 'member', 'intern']);
const VALID_GROUPS = new Set(['tech', 'creative', 'data', 'growth']);
const VALID_STATUSES = new Set(['active', 'pending_onboarding', 'on_leave', 'suspended']);

export const USER_SAFE_COLUMNS =
  'id, name, email, role, role_tier, group_id, title, avatar_url, specialties, status, join_year, bio, short_info, portfolio_url, phone, member_id, is_first_login, custom_permissions, auth_user_id, created_at, updated_at';

function resolveRedirectTo(req) {
  const configured = (process.env.VITE_SITE_URL || '').trim().replace(/\/+$/, '');
  if (configured) return `${configured}/reset-password`;
  const origin = req?.headers?.origin || '';
  if (isAllowedOrigin(origin)) return `${origin.replace(/\/+$/, '')}/reset-password`;
  return 'https://www.digihust.tech/reset-password';
}

function extractSeq(memberId) {
  if (!memberId) return 0;
  const digits = String(memberId).replace(/\D/g, '');
  if (digits.length >= 5) return parseInt(digits.slice(-5), 10) || 0;
  return parseInt(digits, 10) || 0;
}

async function computeMaxMemberSeq(adminClient) {
  let maxSeq = 166;
  const { data } = await adminClient.from('users').select('member_id');
  for (const row of data || []) {
    const seq = extractSeq(row?.member_id);
    if (seq > maxSeq) maxSeq = seq;
  }
  return maxSeq;
}

function normalizeRoleAndTier(rawRole, rawTier) {
  let tier = typeof rawTier === 'string' && VALID_TIERS.has(rawTier) ? rawTier : '';
  let role = typeof rawRole === 'string' && VALID_ROLES.has(rawRole) ? rawRole : '';

  if (!tier && role) {
    tier =
      role === 'management'
        ? 'manager'
        : role === 'group_leader'
        ? 'group_leader'
        : role === 'intern'
        ? 'intern'
        : 'member';
  }
  if (!tier) tier = 'member';

  if (!role) {
    role =
      tier === 'ceo' || tier === 'manager'
        ? 'management'
        : tier === 'group_leader'
        ? 'group_leader'
        : tier === 'intern'
        ? 'intern'
        : 'freelancer';
  }
  return { role, roleTier: tier };
}

function mapSafeUser(row) {
  const rawPerms = Array.isArray(row.custom_permissions) ? row.custom_permissions : [];
  const isCeoMaster = rawPerms.includes('ceo_master') || row.role_tier === 'ceo';
  const delegatedPermissions = rawPerms.filter((p) => p !== 'ceo_master');
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role || 'freelancer',
    roleTier: row.role_tier || 'member',
    groupId: row.group_id || 'tech',
    title: row.title || 'Specialist',
    avatarUrl:
      row.avatar_url ||
      `https://ui-avatars.com/api/?name=${encodeURIComponent(row.name || 'User')}&background=1F7A8C&color=fff`,
    specialties: Array.isArray(row.specialties) ? row.specialties : [],
    status: row.status || 'active',
    joinYear: row.join_year || new Date().getFullYear(),
    bio: row.bio || '',
    shortInfo: row.short_info || '',
    portfolioUrl: row.portfolio_url || '',
    phone: row.phone || '',
    memberId: row.member_id,
    authUserId: row.auth_user_id,
    forcePasswordChange: Boolean(row.is_first_login),
    isCeoMaster,
    completedProjectsCount: 0,
    totalEarnings: 0,
    rating: 5.0,
    delegatedPermissions,
    notes: [],
    statusHistory: [],
    documents: [],
  };
}

async function defaultInviteFn({ adminClient, email, redirectTo, metadata }) {
  const { data, error } = await adminClient.auth.admin.inviteUserByEmail(email, {
    redirectTo,
    data: metadata,
  });
  if (error || !data?.user?.id) {
    return { error: error || new Error('Failed to send invitation') };
  }
  return { user: data.user };
}

async function defaultInsertUserFn({ adminClient, row }) {
  const { data, error } = await adminClient
    .from('users')
    .insert(row)
    .select(USER_SAFE_COLUMNS)
    .single();
  return { data, error };
}

export async function createSingleMember({
  adminClient,
  actor,
  actorRoleTier,
  rawMember,
  redirectTo,
  nextSequenceRef,
  seenEmails,
  inviteFn = defaultInviteFn,
  insertUserFn = defaultInsertUserFn,
}) {
  const name = typeof rawMember?.name === 'string' ? rawMember.name.trim() : '';
  const email = typeof rawMember?.email === 'string' ? rawMember.email.trim().toLowerCase() : '';

  if (!name || name.length < 2 || name.length > 120) {
    return { ok: false, status: 400, name, email, reason: 'Member name must be 2-120 characters.' };
  }
  if (!email || email.length > 254 || !EMAIL_RE.test(email)) {
    return {
      ok: false,
      status: 400,
      name,
      email,
      reason: 'A valid lowercase email address is required (e.g. name@domain.com).',
    };
  }

  const { role, roleTier } = normalizeRoleAndTier(rawMember?.role, rawMember?.roleTier);
  if (roleTier === 'ceo' && actorRoleTier !== 'ceo') {
    return {
      ok: false,
      status: 403,
      name,
      email,
      reason: 'Only CEO authority can create Executive/CEO accounts.',
    };
  }

  if (seenEmails && seenEmails.has(email)) {
    return { ok: false, status: 409, name, email, reason: 'Duplicate email in import batch.' };
  }

  // Case-insensitive duplicate check in public.users before hitting Auth
  const { data: existingRows, error: dupErr } = await adminClient
    .from('users')
    .select('id, email')
    .ilike('email', email)
    .limit(1);
  if (dupErr) {
    return { ok: false, status: 500, name, email, reason: 'Failed to check existing members.' };
  }
  if (existingRows && existingRows.length > 0) {
    if (seenEmails) seenEmails.add(email);
    return { ok: false, status: 409, name, email, reason: 'A member with this email already exists.' };
  }

  const joinYearNum = Number(rawMember?.joinYear);
  const joinYear =
    Number.isInteger(joinYearNum) && joinYearNum >= 2020 && joinYearNum <= 2100
      ? joinYearNum
      : new Date().getFullYear();
  const yearDigits = String(joinYear).slice(-2);

  nextSequenceRef.value += 1;
  const memberId = `DGH${yearDigits}${String(nextSequenceRef.value).padStart(5, '0')}`;

  const groupId = VALID_GROUPS.has(rawMember?.groupId) ? rawMember.groupId : 'tech';
  const status = VALID_STATUSES.has(rawMember?.status) ? rawMember.status : 'active';
  const title =
    typeof rawMember?.title === 'string' && rawMember.title.trim()
      ? rawMember.title.trim().slice(0, 120)
      : 'Specialist';
  const phone = typeof rawMember?.phone === 'string' ? rawMember.phone.trim().slice(0, 40) : '';
  const bio = typeof rawMember?.bio === 'string' ? rawMember.bio.trim().slice(0, 2000) : '';
  const specialties = Array.isArray(rawMember?.specialties)
    ? rawMember.specialties.map((s) => String(s || '').trim()).filter(Boolean).slice(0, 20)
    : [];
  const avatarUrl =
    typeof rawMember?.avatarUrl === 'string' && rawMember.avatarUrl.trim()
      ? rawMember.avatarUrl.trim().slice(0, 500)
      : `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=1F7A8C&color=fff`;

  // 1. Invite member via Supabase Auth
  let inviteRes;
  try {
    inviteRes = await inviteFn({
      adminClient,
      email,
      redirectTo,
      metadata: { name, role_tier: roleTier, member_id: memberId },
    });
  } catch (err) {
    inviteRes = { error: err };
  }

  if (inviteRes?.error || !inviteRes?.user?.id) {
    const msg = String(inviteRes?.error?.message || '').toLowerCase();
    if (msg.includes('already') || msg.includes('exists') || msg.includes('registered')) {
      return {
        ok: false,
        status: 409,
        name,
        email,
        reason: 'An account with this email already exists in authentication.',
      };
    }
    return {
      ok: false,
      status: 502,
      name,
      email,
      reason: 'Failed to send invitation via authentication service.',
    };
  }

  const authUserId = inviteRes.user.id;
  const nowIso = new Date().toISOString();
  const userRowId = `usr-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
  const dbRow = {
    id: userRowId,
    auth_user_id: authUserId,
    name,
    email,
    role,
    role_tier: roleTier,
    group_id: groupId,
    title,
    avatar_url: avatarUrl,
    specialties,
    status,
    join_year: joinYear,
    bio,
    phone,
    member_id: memberId,
    is_first_login: true,
    custom_permissions: roleTier === 'ceo' ? ['ceo_master'] : [],
    created_at: nowIso,
    updated_at: nowIso,
  };

  // 2. Insert linked public.users row; roll back Auth user on ANY error
  let insertData = null;
  let insertErr = null;
  try {
    const res = await insertUserFn({ adminClient, row: dbRow });
    insertData = res?.data || null;
    insertErr = res?.error || null;
  } catch (err) {
    insertErr = err;
  }

  if (insertErr || !insertData) {
    await adminClient.auth.admin.deleteUser(authUserId).catch(() => {});
    const errMsg = String(insertErr?.message || '');
    const isDup =
      insertErr?.code === '23505' ||
      errMsg.toLowerCase().includes('duplicate') ||
      errMsg.toLowerCase().includes('unique');
    return {
      ok: false,
      status: isDup ? 409 : 500,
      name,
      email,
      reason: isDup
        ? 'A member with this email already exists.'
        : 'Failed to create member profile; invitation rolled back.',
    };
  }

  if (seenEmails) seenEmails.add(email);

  // Best-effort audit log entry
  try {
    await adminClient.from('audit_logs').insert({
      id: `audit-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      timestamp: nowIso,
      actor_id: actor?.id || 'system',
      actor_name: actor?.name || 'Admin',
      actor_role: actorRoleTier || 'manager',
      action: 'ACCOUNT_CREATED',
      target_id: insertData.id,
      details: `Invited ${roleTier} member ${name} (${memberId}).`,
    });
  } catch {
    // Audit logging should not fail member creation
  }

  return {
    ok: true,
    status: 201,
    name,
    email,
    user: mapSafeUser(insertData),
  };
}

export async function handleAdminCreateMember(req, res, deps = {}) {
  applyCors(req, res, 'POST,OPTIONS');

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  if (req.method !== 'POST') {
    res.status(405).json({ success: false, error: 'Method not allowed' });
    return;
  }

  const auth = await requireUser(req, { allowedTiers: ['ceo', 'manager'] });
  if (auth.error) {
    res.status(auth.error.status).json({ success: false, error: auth.error.message });
    return;
  }

  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = body ? JSON.parse(body) : {};
    } catch {
      res.status(400).json({ success: false, error: 'Invalid JSON request body.' });
      return;
    }
  }
  if (!body || typeof body !== 'object') {
    res.status(400).json({ success: false, error: 'Missing request payload.' });
    return;
  }

  const redirectTo = resolveRedirectTo(req);
  const maxSeq = await computeMaxMemberSeq(auth.adminClient);
  const nextSequenceRef = { value: maxSeq };

  // Bulk import mode
  if (Array.isArray(body.members)) {
    const rows = body.members;
    if (rows.length === 0) {
      res.status(400).json({ success: false, error: 'Import batch must contain at least one row.' });
      return;
    }
    if (rows.length > 100) {
      res.status(400).json({ success: false, error: 'Import batch cannot exceed 100 members per request.' });
      return;
    }

    const seenEmails = new Set();
    const results = [];
    const created = [];

    for (let i = 0; i < rows.length; i++) {
      const outcome = await createSingleMember({
        adminClient: auth.adminClient,
        actor: auth.user,
        actorRoleTier: auth.roleTier,
        rawMember: rows[i],
        redirectTo,
        nextSequenceRef,
        seenEmails,
        inviteFn: deps.inviteFn,
        insertUserFn: deps.insertUserFn,
      });

      if (outcome.ok) {
        created.push(outcome.user);
        results.push({
          index: i,
          name: outcome.name,
          email: outcome.email,
          status: 'created',
          user: outcome.user,
        });
      } else {
        results.push({
          index: i,
          name: outcome.name,
          email: outcome.email,
          status: 'skipped',
          reason: outcome.reason,
        });
      }
    }

    res.status(200).json({
      success: true,
      createdCount: created.length,
      skippedCount: results.length - created.length,
      created,
      results,
    });
    return;
  }

  // Single member creation mode
  const outcome = await createSingleMember({
    adminClient: auth.adminClient,
    actor: auth.user,
    actorRoleTier: auth.roleTier,
    rawMember: body,
    redirectTo,
    nextSequenceRef,
    inviteFn: deps.inviteFn,
    insertUserFn: deps.insertUserFn,
  });

  if (!outcome.ok) {
    res.status(outcome.status).json({ success: false, error: outcome.reason });
    return;
  }

  res.status(201).json({ success: true, user: outcome.user });
}

export default async function handler(req, res) {
  return handleAdminCreateMember(req, res);
}
