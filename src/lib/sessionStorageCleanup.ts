// SEC-013: Explicit inventory of sensitive/private browser storage keys and
// cleanup helpers used on logout, session expiry, and app boot.

export interface RemovableStorageLike {
  length: number;
  key: (index: number) => string | null;
  removeItem: (key: string) => void;
}

export const SENSITIVE_LOCAL_STORAGE_KEYS = [
  'digihust_clean_v6_users',
  'digihust_clean_v6_leads',
  'digihust_clean_v6_projects',
  'digihust_clean_v6_assignments',
  'digihust_clean_v6_certificates',
  'digihust_clean_v6_announcements',
  'digihust_clean_v6_payouts',
  'digihust_clean_v6_applicants',
  'digihust_clean_v6_settings',
  'digihust_clean_v6_audit_logs',
  'digihust_clean_v6_is_authenticated',
  'digihust_clean_v6_current_user',
  'digihust_portal_is_authenticated',
  'digihust_cms_snapshots',
  'digihust_pinned_members',
  'digihust_newsletter_subscribers',
  'digihust_newsletter_subscribed',
  'digihust_lifetime_id_counter',
  'dgh_callmebot_api_key',
  'dgh_whatsapp_webhook',
] as const;

export const ALLOWED_UI_PREF_KEYS = [
  'digihust_theme_preference',
  'digihust_lang',
  'digihust_cookie_consent',
  'digihust_clean_v6_site_content',
  'digihust_pwa_dismissed',
] as const;

const SUPABASE_AUTH_KEY_PATTERNS = [/^sb-.*-auth-token/, /^supabase\.auth\./];
const PUBLIC_CMS_CACHE_KEY = 'digihust_clean_v6_site_content';

function listStorageKeys(storage: RemovableStorageLike): string[] {
  const keys: string[] = [];
  for (let i = 0; i < storage.length; i++) {
    const k = storage.key(i);
    if (k !== null) keys.push(k);
  }
  return keys;
}

function getDefaultLocalStorage(): RemovableStorageLike | undefined {
  return typeof window !== 'undefined' ? window.localStorage : undefined;
}

function getDefaultSessionStorage(): RemovableStorageLike | undefined {
  return typeof window !== 'undefined' ? window.sessionStorage : undefined;
}

function removeKey(storage: RemovableStorageLike, key: string, removed: string[]) {
  try {
    storage.removeItem(key);
    removed.push(key);
  } catch {
    // Storage access blocked (e.g. strict privacy mode)
  }
}

/**
 * Removes legacy cached PII/private keys on mount without clearing active
 * Supabase Auth tokens (`sb-*-auth-token*`), preserving valid sessions across refreshes.
 */
export function scrubLegacySensitiveStorage(
  local: RemovableStorageLike | undefined = getDefaultLocalStorage(),
  session: RemovableStorageLike | undefined = getDefaultSessionStorage()
): string[] {
  const removed: string[] = [];
  const sensitiveSet = new Set<string>(SENSITIVE_LOCAL_STORAGE_KEYS);

  if (local) {
    for (const key of SENSITIVE_LOCAL_STORAGE_KEYS) {
      removeKey(local, key, removed);
    }
    for (const key of listStorageKeys(local)) {
      if (key === PUBLIC_CMS_CACHE_KEY) continue;
      if (
        !sensitiveSet.has(key) &&
        (key.startsWith('dgh_reset_') || key.startsWith('digihust_clean_'))
      ) {
        removeKey(local, key, removed);
      }
    }
  }

  if (session) {
    for (const key of listStorageKeys(session)) {
      if (key.startsWith('dgh_reset_')) {
        removeKey(session, key, removed);
      }
    }
  }

  return removed;
}

/**
 * Full cleanup executed on logout / SIGNED_OUT: removes every private app key,
 * preview role key, legacy reset key, and Supabase Auth token from local/session storage
 * while preserving non-sensitive UI preferences and public CMS display cache.
 */
export function clearSensitiveBrowserStorage(
  local: RemovableStorageLike | undefined = getDefaultLocalStorage(),
  session: RemovableStorageLike | undefined = getDefaultSessionStorage()
): string[] {
  const removed = scrubLegacySensitiveStorage(local, session);
  const removedSet = new Set<string>(removed);

  if (local) {
    for (const key of listStorageKeys(local)) {
      if (removedSet.has(key) || key === PUBLIC_CMS_CACHE_KEY) continue;
      if (SUPABASE_AUTH_KEY_PATTERNS.some((re) => re.test(key))) {
        removeKey(local, key, removed);
        removedSet.add(key);
      }
    }
  }

  if (session) {
    if (!removedSet.has('digihust_portal_preview_role')) {
      removeKey(session, 'digihust_portal_preview_role', removed);
      removedSet.add('digihust_portal_preview_role');
    }
    for (const key of listStorageKeys(session)) {
      if (removedSet.has(key)) continue;
      if (SUPABASE_AUTH_KEY_PATTERNS.some((re) => re.test(key))) {
        removeKey(session, key, removed);
        removedSet.add(key);
      }
    }
  }

  return removed;
}
