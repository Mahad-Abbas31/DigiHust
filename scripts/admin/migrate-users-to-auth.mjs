// SEC-001 (part 1): Link public.users rows to Supabase Auth users.
// Default mode is --dry-run (reads only). Pass --apply to write.
// Pass --send-reset (only alongside --apply) to send recovery emails after linking.
//
// Never prints secrets, keys, URLs, passwords, reset links, or email addresses.

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';

const PROD_REF = 'ptvchzbzokyumeizsuge';
const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const DEFAULT_REPORT_PATH = path.join(REPO_ROOT, 'audit', 'staging', 'migrate-report.json');
const EMAIL_RE = /^[a-z0-9._+-]{1,64}@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i;

const sleep = (ms) => (ms > 0 ? new Promise((resolve) => setTimeout(resolve, ms)) : Promise.resolve());

function scrubText(err) {
  let msg = String(err?.message || err || 'unknown error');
  for (const v of [process.env.SUPABASE_URL, process.env.VITE_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY]) {
    if (v && v.length >= 4) msg = msg.split(v).join('<redacted>');
  }
  msg = msg.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '<redacted-email>');
  return msg;
}

function isValidEmail(raw) {
  if (typeof raw !== 'string') return false;
  const email = raw.trim().toLowerCase();
  return email.length > 0 && email.length <= 254 && EMAIL_RE.test(email);
}

async function fetchAllPublicUsers(adminClient) {
  const rows = [];
  const pageSize = 500;
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await adminClient
      .from('users')
      .select('id, name, email, member_id, role_tier, auth_user_id')
      .order('id', { ascending: true })
      .range(from, from + pageSize - 1);
    if (error) throw error;
    const batch = data || [];
    rows.push(...batch);
    if (batch.length < pageSize) break;
  }
  return rows;
}

async function fetchAllAuthUsersByEmail(adminClient) {
  const byEmail = new Map();
  const perPage = 100;
  for (let page = 1; ; page++) {
    const { data, error } = await adminClient.auth.admin.listUsers({ page, perPage });
    if (error) throw error;
    const users = data?.users || [];
    for (const u of users) {
      if (typeof u.email === 'string' && u.email.trim()) {
        byEmail.set(u.email.trim().toLowerCase(), u);
      }
    }
    if (users.length < perPage) break;
  }
  return byEmail;
}

async function defaultLinkUser(adminClient, userId, authUserId) {
  return adminClient
    .from('users')
    .update({
      auth_user_id: authUserId,
      updated_at: new Date().toISOString(),
    })
    .eq('id', userId);
}

export async function migrateUsersToAuth(adminClient, options = {}) {
  const apply = Boolean(options.apply);
  const sendReset = Boolean(options.sendReset);
  const delayMs = Number.isFinite(options.delayMs) && options.delayMs >= 0 ? options.delayMs : 250;
  const writeReport = options.writeReport !== false;
  const reportPath = options.reportPath || DEFAULT_REPORT_PATH;
  const quiet = Boolean(options.quiet);
  const linkUser = options.linkUser || defaultLinkUser;
  const siteUrl = (options.siteUrl || process.env.VITE_SITE_URL || 'https://www.digihust.tech').replace(/\/+$/, '');

  if (sendReset && !apply) {
    throw new Error('--send-reset requires --apply');
  }

  const counts = {
    totalPublicUsers: 0,
    alreadyLinked: 0,
    skippedInvalidEmail: 0,
    wouldLinkExisting: 0,
    wouldCreateAndLink: 0,
    linkedExisting: 0,
    createdAndLinked: 0,
    failed: 0,
    resetEmailsSent: 0,
    resetFailed: 0,
  };

  const skippedUserIds = [];
  const failedUserIds = [];
  const resetFailedUserIds = [];
  const resetQueue = [];

  const publicUsers = await fetchAllPublicUsers(adminClient);
  const existingAuthByEmail = await fetchAllAuthUsersByEmail(adminClient);
  counts.totalPublicUsers = publicUsers.length;

  for (const row of publicUsers) {
    const email = typeof row.email === 'string' ? row.email.trim().toLowerCase() : '';
    const validEmail = isValidEmail(email);

    if (row.auth_user_id) {
      counts.alreadyLinked++;
      if (apply && sendReset && validEmail) {
        resetQueue.push({ id: row.id, email });
      }
      continue;
    }

    if (!validEmail) {
      counts.skippedInvalidEmail++;
      skippedUserIds.push(row.id);
      continue;
    }

    const existingAuth = existingAuthByEmail.get(email);
    if (existingAuth) {
      if (!apply) {
        counts.wouldLinkExisting++;
        continue;
      }

      try {
        const { error: linkErr } = await linkUser(adminClient, row.id, existingAuth.id);
        if (linkErr) throw linkErr;
        counts.linkedExisting++;
        if (sendReset) resetQueue.push({ id: row.id, email });
      } catch {
        counts.failed++;
        failedUserIds.push(row.id);
      }
      await sleep(delayMs);
      continue;
    }

    if (!apply) {
      counts.wouldCreateAndLink++;
      continue;
    }

    const randomPassword = `${crypto.randomBytes(32).toString('base64url')}!A1a`;
    const { data: created, error: createErr } = await adminClient.auth.admin.createUser({
      email,
      password: randomPassword,
      email_confirm: true,
      user_metadata: {
        name: row.name || '',
        member_id: row.member_id || '',
      },
      app_metadata: {
        app_user_id: row.id,
        role_tier: row.role_tier || 'member',
      },
    });

    if (createErr || !created?.user?.id) {
      counts.failed++;
      failedUserIds.push(row.id);
      await sleep(delayMs);
      continue;
    }

    const createdAuthUser = created.user;
    await sleep(delayMs);

    try {
      const { error: linkErr } = await linkUser(adminClient, row.id, createdAuthUser.id);
      if (linkErr) throw linkErr;
      counts.createdAndLinked++;
      existingAuthByEmail.set(email, createdAuthUser);
      if (sendReset) resetQueue.push({ id: row.id, email });
    } catch {
      await adminClient.auth.admin.deleteUser(createdAuthUser.id).catch(() => {});
      counts.failed++;
      failedUserIds.push(row.id);
    }

    await sleep(delayMs);
  }

  if (apply && sendReset) {
    const resetDelayMs = Math.max(delayMs, 300);
    for (const target of resetQueue) {
      try {
        const { error: resetErr } = await adminClient.auth.resetPasswordForEmail(target.email, {
          redirectTo: `${siteUrl}/reset-password`,
        });
        if (resetErr) throw resetErr;
        counts.resetEmailsSent++;
      } catch {
        counts.resetFailed++;
        resetFailedUserIds.push(target.id);
      }
      await sleep(resetDelayMs);
    }
  }

  const report = {
    timestamp: new Date().toISOString(),
    mode: apply ? 'apply' : 'dry-run',
    sendReset: apply && sendReset,
    counts,
    skippedUserIds,
    failedUserIds,
    resetFailedUserIds,
  };

  if (writeReport) {
    fs.mkdirSync(path.dirname(reportPath), { recursive: true });
    fs.writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
  }

  if (!quiet) {
    console.log(`Mode: ${report.mode}${report.sendReset ? ' + send-reset' : ''}`);
    console.log('Counts:', JSON.stringify(counts));
    console.log(`Skipped user IDs (${skippedUserIds.length}):`, skippedUserIds.length ? skippedUserIds.join(', ') : 'none');
    if (failedUserIds.length) {
      console.log(`Failed user IDs (${failedUserIds.length}):`, failedUserIds.join(', '));
    }
    if (resetFailedUserIds.length) {
      console.log(`Reset-failed user IDs (${resetFailedUserIds.length}):`, resetFailedUserIds.join(', '));
    }
    if (writeReport) {
      console.log(`Report written: ${path.relative(REPO_ROOT, reportPath)}`);
    }
  }

  return report;
}

function parseArgs(argv) {
  let apply = false;
  let dryRunExplicit = false;
  let sendReset = false;
  let reportPath = DEFAULT_REPORT_PATH;
  let delayMs = 250;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--apply') apply = true;
    else if (arg === '--dry-run') dryRunExplicit = true;
    else if (arg === '--send-reset') sendReset = true;
    else if (arg === '--report' && argv[i + 1]) reportPath = path.resolve(argv[++i]);
    else if (arg === '--delay-ms' && argv[i + 1]) delayMs = Number(argv[++i]);
    else throw new Error(`Unknown or incomplete flag: ${arg}`);
  }

  if (apply && dryRunExplicit) {
    throw new Error('Cannot pass both --apply and --dry-run');
  }
  if (sendReset && !apply) {
    throw new Error('--send-reset requires --apply');
  }
  if (!Number.isFinite(delayMs) || delayMs < 0) {
    throw new Error('--delay-ms must be a non-negative number');
  }

  return { apply, sendReset, reportPath, delayMs };
}

function buildAdminClientFromEnv() {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY || (!process.env.SUPABASE_URL && !process.env.VITE_SUPABASE_URL)) {
    const envPath = path.join(REPO_ROOT, '.env');
    if (fs.existsSync(envPath)) {
      process.loadEnvFile(envPath);
    }
  }

  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url) throw new Error('SUPABASE_URL / VITE_SUPABASE_URL is missing.');
  if (!serviceKey) throw new Error('SUPABASE_SERVICE_ROLE_KEY is missing.');

  const isProdTarget = [url, process.env.VITE_SUPABASE_URL || '', process.env.SUPABASE_URL || ''].some((v) =>
    v.includes(PROD_REF)
  );

  const client = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return { client, isProdTarget };
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const { client, isProdTarget } = buildAdminClientFromEnv();
  if (isProdTarget && !opts.apply) {
    console.log('Target: production-ref detected; running read-only dry-run.');
  }
  const report = await migrateUsersToAuth(client, opts);
  if (report.counts.failed > 0 || report.counts.resetFailed > 0) {
    process.exitCode = 1;
  }
}

const isEntrypoint = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isEntrypoint) {
  main().catch((err) => {
    console.error('FAILED:', scrubText(err));
    process.exit(1);
  });
}
