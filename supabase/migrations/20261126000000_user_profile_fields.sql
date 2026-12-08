-- ============================================================================
-- DigiHust v2.0 — UI round 2: profile short info + portfolio link
-- Adds short_info and portfolio_url to public.users.
--   short_info    : shown on the About page team cards (max 90 chars)
--   portfolio_url : shown as "View Portfolio" in the team profile window
--
-- Safe   : Idempotent. Only adds nullable columns + CHECK constraints.
--          No existing data or policies are changed.
-- Apply  : 1) STAGING first (the staging copy comes from the Nov 22 schema
--             export and does not have these columns yet).
--          2) Manager applies to PRODUCTION as a migration (OPS-001).
--          Do NOT paste ad hoc into the SQL Editor.
--
-- NOTE: Owner-only editing of these columns depends on SEC-001 (Supabase Auth)
--       and SEC-002 (RLS batch). Until then RLS on users is USING (true).
--       Public team cards should read from a safe-columns view (SEC-002 batch).
-- ============================================================================

BEGIN;

ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS short_info    TEXT,
  ADD COLUMN IF NOT EXISTS portfolio_url TEXT;

-- short_info: max 90 characters and not only whitespace
ALTER TABLE public.users DROP CONSTRAINT IF EXISTS users_short_info_len_chk;
ALTER TABLE public.users
  ADD CONSTRAINT users_short_info_len_chk
  CHECK (
    short_info IS NULL
    OR (char_length(short_info) <= 90 AND char_length(btrim(short_info)) > 0)
  );

-- portfolio_url: https with a real domain, max 500 chars, no < > " '
-- Keep in sync with isValidPortfolioUrl in src/components/portal/PortalNavbar.tsx
ALTER TABLE public.users DROP CONSTRAINT IF EXISTS users_portfolio_url_https_chk;
ALTER TABLE public.users
  ADD CONSTRAINT users_portfolio_url_https_chk
  CHECK (
    portfolio_url IS NULL
    OR portfolio_url = ''
    OR (
      char_length(portfolio_url) <= 500
      AND portfolio_url ~* '^https://[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+(:[0-9]{1,5})?(/[^\s<>"'']*)?$'
    )
  );

COMMENT ON COLUMN public.users.short_info    IS 'One-line intro shown on the public team card (max 90 chars). Edited by the member.';
COMMENT ON COLUMN public.users.portfolio_url IS 'Public portfolio link (https) shown as "View Portfolio" in the team profile window. Edited by the member.';

COMMIT;

-- Make the Supabase API (PostgREST) see the new columns immediately
NOTIFY pgrst, 'reload schema';

-- ----------------------------------------------------------------------------
-- Verify (optional): should return 2 rows
-- SELECT column_name, data_type FROM information_schema.columns
-- WHERE table_schema = 'public' AND table_name = 'users'
--   AND column_name IN ('short_info', 'portfolio_url');
--
-- Pre-check before applying (optional): existing rows that would fail the
-- constraints (should return 0 rows on a fresh install)
-- SELECT id, short_info, portfolio_url FROM public.users
-- WHERE (short_info IS NOT NULL AND (char_length(short_info) > 90 OR btrim(short_info) = ''))
--    OR (portfolio_url IS NOT NULL AND portfolio_url <> '' AND portfolio_url !~* '^https://');
--
-- Rollback (only if needed):
-- ALTER TABLE public.users
--   DROP CONSTRAINT IF EXISTS users_short_info_len_chk,
--   DROP CONSTRAINT IF EXISTS users_portfolio_url_https_chk,
--   DROP COLUMN IF EXISTS short_info,
--   DROP COLUMN IF EXISTS portfolio_url;
-- ----------------------------------------------------------------------------
