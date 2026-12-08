-- ============================================================================
-- Migration: 20261206130000_users_email_check.sql
-- Purpose:   R2f (A5 follow-up) — enforce lowercase + valid email format on
--            public.users via NOT VALID CHECK constraint so legacy rows do
--            not block deployment while all new/updated rows must comply.
-- ============================================================================

BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'users_email_format_chk'
      AND conrelid = 'public.users'::regclass
  ) THEN
    ALTER TABLE public.users
      ADD CONSTRAINT users_email_format_chk
      CHECK (
        email = lower(email)
        AND email ~ '^[a-z0-9.!#$%&''*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$'
      )
      NOT VALID;
  END IF;
END $$;

COMMIT;

NOTIFY pgrst, 'reload schema';
