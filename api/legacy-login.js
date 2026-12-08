import crypto from 'crypto';
import { createClient } from '@supabase/supabase-js';
import { applyCors } from './_lib/auth.js';

// ── In-memory Rate Limiting (per serverless instance; OPS-003: no shared store yet) ──
const rateLimitMap = new Map();
const RATE_LIMIT_WINDOW_MS = 60_000; // 1 minute
const MAX_ATTEMPTS_PER_MIN = 5;

function isRateLimited(key) {
  const now = Date.now();
  if (rateLimitMap.size > 1000) {
    for (const [k, v] of rateLimitMap) {
      if (now > v.resetAt) rateLimitMap.delete(k);
    }
  }
  const entry = rateLimitMap.get(key) || { count: 0, resetAt: now + RATE_LIMIT_WINDOW_MS };
  if (now > entry.resetAt) {
    entry.count = 0;
    entry.resetAt = now + RATE_LIMIT_WINDOW_MS;
  }
  entry.count++;
  rateLimitMap.set(key, entry);
  return entry.count > MAX_ATTEMPTS_PER_MIN;
}

// Strict identifier formats (SEC-007: reject filter metacharacters before DB queries)
const EMAIL_RE = /^[a-z0-9._+-]{1,64}@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i;
const MEMBER_ID_RE = /^DGH\d{7,10}$/i;

// SEC-007: byte-identical response for unknown, already-migrated, and recovery-started accounts
const GENERIC_RESPONSE = Object.freeze({
  success: false,
  status: 'recovery_sent',
  message: 'If an eligible account matches those details, we have sent a password reset link to the registered email address.'
});

const sendGenericResponse = (res) => res.status(200).json(GENERIC_RESPONSE);

// LOGIC-004: paginate listUsers so accounts beyond the first 50 are never missed
async function findAuthUserByEmail(adminClient, targetEmail) {
  const perPage = 100;
  for (let page = 1; page <= 100; page++) {
    const { data, error } = await adminClient.auth.admin.listUsers({ page, perPage });
    if (error) throw error;
    const users = data?.users || [];
    const match = users.find((u) => u.email?.trim().toLowerCase() === targetEmail);
    if (match) return match;
    if (users.length < perPage) break;
  }
  return null;
}

export default async function handler(req, res) {
  applyCors(req, res, 'POST,OPTIONS');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const ip =
    req.headers?.['x-real-ip'] ||
    req.headers?.['x-forwarded-for']?.split(',')[0]?.trim() ||
    req.socket?.remoteAddress ||
    'unknown';

  const rawInput = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
  const isEmailInput = rawInput.length <= 254 && EMAIL_RE.test(rawInput);
  const isMemberIdInput = MEMBER_ID_RE.test(rawInput);
  const normalizedIdentifier = isEmailInput
    ? rawInput.toLowerCase()
    : isMemberIdInput
      ? rawInput.toUpperCase()
      : '';

  // Rate limit by IP and validated identifier
  if (isRateLimited(`ip:${ip}`) || (normalizedIdentifier && isRateLimited(`ident:${normalizedIdentifier}`))) {
    res.setHeader('Retry-After', '60');
    return res.status(429).json({ success: false, error: 'Too many attempts. Please wait 1 minute.' });
  }

  const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    return res.status(500).json({ success: false, error: 'Authentication service temporarily unavailable' });
  }

  // SEC-007: invalid/malformed inputs get the identical generic response before any DB call
  if (!isEmailInput && !isMemberIdInput) {
    return sendGenericResponse(res);
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false }
  });

  try {
    // 1. Safe equality lookup without .or() filter interpolation (SEC-007)
    let userQuery = adminClient
      .from('users')
      .select('id, name, email, role, role_tier, member_id');

    userQuery = isEmailInput
      ? userQuery.eq('email', normalizedIdentifier)
      : userQuery.eq('member_id', normalizedIdentifier);

    const { data: userRow, error: userErr } = await userQuery.maybeSingle();
    if (userErr) throw userErr;

    if (!userRow) {
      return sendGenericResponse(res);
    }

    // LOGIC-004: never treat a member ID or invalid value as an Auth email
    const normalizedEmail = typeof userRow.email === 'string' ? userRow.email.trim().toLowerCase() : '';
    if (!normalizedEmail || !EMAIL_RE.test(normalizedEmail)) {
      return sendGenericResponse(res);
    }

    // 2. Ensure a Supabase Auth user exists and is linked to public.users.auth_user_id
    let authUser = await findAuthUserByEmail(adminClient, normalizedEmail);

    if (!authUser) {
      const randomPassword = crypto.randomBytes(32).toString('base64url');
      const { data: created, error: createErr } = await adminClient.auth.admin.createUser({
        email: normalizedEmail,
        password: randomPassword,
        email_confirm: true,
        user_metadata: { name: userRow.name, member_id: userRow.member_id },
        app_metadata: {
          app_user_id: userRow.id,
          role_tier: userRow.role_tier || 'member'
        }
      });

      if (createErr || !created?.user) {
        return sendGenericResponse(res);
      }

      authUser = created.user;

      const { error: linkErr } = await adminClient
        .from('users')
        .update({
          auth_user_id: authUser.id,
          updated_at: new Date().toISOString()
        })
        .eq('id', userRow.id);

      if (linkErr) {
        // LOGIC-004: roll back newly created Auth user if linking public.users fails
        await adminClient.auth.admin.deleteUser(authUser.id).catch(() => {});
        return sendGenericResponse(res);
      }
    }

    // 3. SEC-003: never log in via legacy hashes; always issue a Supabase recovery email
    const siteUrl = (process.env.VITE_SITE_URL || 'https://www.digihust.tech').replace(/\/+$/, '');
    await adminClient.auth.resetPasswordForEmail(normalizedEmail, {
      redirectTo: `${siteUrl}/reset-password`
    });

    return sendGenericResponse(res);
  } catch {
    return res.status(500).json({
      success: false,
      error: 'Authentication service temporarily unavailable'
    });
  }
}
