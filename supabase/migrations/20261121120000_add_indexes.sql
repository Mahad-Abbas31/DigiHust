-- ==============================================================================
-- Migration: 20261121120000_add_indexes.sql
-- Purpose:   PERF-002 — add indexes for the columns src/lib/dbService.ts sorts and
--            filters on, plus reference (foreign-key-like) columns.
--
-- Scope:     Only tables/columns defined in supabase/schema.sql or supabase/migrations/.
--            Dashboard-only tables/columns (payouts, applicants, settings,
--            password_resets, user_roles, users.auth_user_id) are deliberately
--            NOT indexed here — see audit OPS-001 schema diff.
--            Columns already covered by a PRIMARY KEY / UNIQUE constraint
--            (every .eq('id'), users.email, users.member_id,
--            newsletter_subscribers.email) need no extra index.
--
-- Safe:      Additive only, idempotent (IF NOT EXISTS). No schema, data or RLS change.
--            NOT applied to any remote database — review and run on staging first.
-- ==============================================================================

BEGIN;

-- 1. ORDER BY created_at DESC on every initial load (dbService.fetchInitialData)
CREATE INDEX IF NOT EXISTS idx_leads_created_at         ON public.leads (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_projects_created_at      ON public.projects (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_assignments_created_at   ON public.assignments (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_certificates_created_at  ON public.certificates (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_announcements_created_at ON public.announcements (created_at DESC);

-- 2. audit_logs: ORDER BY timestamp DESC LIMIT 200
CREATE INDEX IF NOT EXISTS idx_audit_logs_timestamp ON public.audit_logs ("timestamp" DESC);

-- 3. newsletter_subscribers: ORDER BY created_at DESC (fetchNewsletterSubscribers)
-- Guarded because newsletter_subscribers is not in the production baseline yet.
DO $$
BEGIN
  IF to_regclass('public.newsletter_subscribers') IS NOT NULL THEN
    CREATE INDEX IF NOT EXISTS idx_newsletter_subscribers_created_at
      ON public.newsletter_subscribers (created_at DESC);
  END IF;
END $$;

-- 4. leads: WHERE budget_range = 'Newsletter' ORDER BY created_at DESC
CREATE INDEX IF NOT EXISTS idx_leads_budget_range_created_at
  ON public.leads (budget_range, created_at DESC);

-- 5. Reference columns (logical foreign keys; also future RLS filters)
CREATE INDEX IF NOT EXISTS idx_leads_assigned_to                ON public.leads (assigned_to);
CREATE INDEX IF NOT EXISTS idx_projects_lead_id                 ON public.projects (lead_id);
CREATE INDEX IF NOT EXISTS idx_projects_group_id                ON public.projects (group_id);
CREATE INDEX IF NOT EXISTS idx_assignments_project_id           ON public.assignments (project_id);
CREATE INDEX IF NOT EXISTS idx_assignments_assigned_to_user_id  ON public.assignments (assigned_to_user_id);
CREATE INDEX IF NOT EXISTS idx_certificates_member_id           ON public.certificates (member_id);
CREATE INDEX IF NOT EXISTS idx_announcements_author_id          ON public.announcements (author_id);
CREATE INDEX IF NOT EXISTS idx_users_group_id                   ON public.users (group_id);

COMMIT;
