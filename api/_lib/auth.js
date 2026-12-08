// Caller checks shared by api/* routes (SEC-006 / SEC-001).
// Files under api/_lib are not exposed as routes by Vercel.

import { createClient } from '@supabase/supabase-js';

const DEFAULT_ALLOWED_ORIGINS = [
  'https://www.digihust.tech',
  'https://digihust.tech',
  'https://digihust.vercel.app',
];

const VALID_TIERS = new Set(['ceo', 'manager', 'group_leader', 'specialist', 'member', 'intern']);

/** Allowed browser origins: env ALLOWED_ORIGINS (comma-separated), else the defaults. */
export function getAllowedOrigins() {
  const raw = process.env.ALLOWED_ORIGINS;
  if (!raw || !raw.trim()) return DEFAULT_ALLOWED_ORIGINS;
  return raw
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

export function isAllowedOrigin(origin) {
  return typeof origin === 'string' && origin !== '' && getAllowedOrigins().includes(origin);
}

function originOf(url) {
  try {
    return new URL(url).origin;
  } catch {
    return '';
  }
}

/** Sets CORS headers. Access-Control-Allow-Origin is only sent for allowlisted origins. */
export function applyCors(req, res, methods) {
  const origin = req.headers?.origin || '';
  if (isAllowedOrigin(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
  }
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Methods', methods);
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Access-Control-Allow-Credentials', 'false');
}

/**
 * Origin check for public-only routes (e.g. /api/verify-email).
 */
export function checkCaller(req) {
  const headers = req.headers || {};
  const origin = headers.origin;

  if (origin) {
    return isAllowedOrigin(origin) ? null : { status: 403, error: 'Forbidden' };
  }

  if (req.method === 'GET' || req.method === 'HEAD') {
    if (headers['sec-fetch-site'] === 'same-origin') return null;
    if (isAllowedOrigin(originOf(headers.referer || ''))) return null;
  }

  return { status: 403, error: 'Forbidden' };
}

function resolveRoleTier(userRow) {
  const perms = Array.isArray(userRow?.custom_permissions) ? userRow.custom_permissions : [];
  if (perms.includes('ceo_master') || userRow?.role_tier === 'ceo') return 'ceo';
  if (typeof userRow?.role_tier === 'string' && VALID_TIERS.has(userRow.role_tier)) {
    return userRow.role_tier;
  }
  if (userRow?.role === 'management') return 'manager';
  if (userRow?.role === 'group_leader') return 'group_leader';
  if (userRow?.role === 'intern') return 'intern';
  return 'member';
}

/**
 * SEC-001: Verify Supabase Auth Bearer token and load caller's role from public.users.
 * Returns { user, roleTier, authUser, adminClient } on success, or { error: { status, message } }.
 */
export async function requireUser(req, { allowedTiers } = {}) {
  const authHeader = req.headers?.authorization || '';
  if (typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
    return { error: { status: 401, message: 'Unauthorized' } };
  }
  const token = authHeader.slice(7).trim();
  if (!token) {
    return { error: { status: 401, message: 'Unauthorized' } };
  }

  const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRoleKey) {
    return { error: { status: 500, message: 'Authentication service not configured' } };
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: authData, error: authErr } = await adminClient.auth.getUser(token);
  if (authErr || !authData?.user?.id) {
    return { error: { status: 401, message: 'Invalid or expired session' } };
  }

  const { data: userRow, error: userErr } = await adminClient
    .from('users')
    .select('id, name, email, role, role_tier, group_id, status, custom_permissions')
    .eq('auth_user_id', authData.user.id)
    .maybeSingle();

  if (userErr) {
    return { error: { status: 500, message: 'Failed to load account profile' } };
  }
  if (!userRow) {
    return { error: { status: 403, message: 'Account not set up, contact admin' } };
  }
  if (userRow.status === 'suspended') {
    return { error: { status: 403, message: 'Account suspended' } };
  }

  const roleTier = resolveRoleTier(userRow);
  if (Array.isArray(allowedTiers) && allowedTiers.length > 0 && !allowedTiers.includes(roleTier)) {
    return { error: { status: 403, message: 'Forbidden' } };
  }

  return {
    user: { ...userRow, roleTier },
    roleTier,
    authUser: authData.user,
    adminClient,
  };
}
