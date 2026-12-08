-- ============================================================================
-- DigiHust — Production Baseline Migration (public schema + avatars storage)
-- OPS-001: Captures the production schema snapshot (exported 2026-11-22) as an
-- idempotent baseline migration so local and staging databases match prod.
--
-- Production already has this. Do not run it on production — mark it applied with `supabase migration repair --status applied 20261001000000`.
-- ============================================================================

SET statement_timeout = 0;
SET lock_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SET client_min_messages = warning;

BEGIN;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS "public"."announcements" (
    "id" "text" NOT NULL,
    "title" "text" NOT NULL,
    "content" "text" NOT NULL,
    "scope" "text" DEFAULT 'global'::"text" NOT NULL,
    "group_id" "text",
    "author_id" "text" NOT NULL,
    "author_name" "text" NOT NULL,
    "author_role" "text" NOT NULL,
    "is_pinned" boolean DEFAULT false,
    "priority" "text" DEFAULT 'normal'::"text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "expires_at" "date"
);

CREATE TABLE IF NOT EXISTS "public"."applicants" (
    "id" "text" NOT NULL,
    "name" "text" DEFAULT ''::"text" NOT NULL,
    "email" "text" DEFAULT ''::"text" NOT NULL,
    "phone" "text" DEFAULT ''::"text" NOT NULL,
    "preferred_group_id" "text" DEFAULT 'tech'::"text" NOT NULL,
    "specialties" "text"[] DEFAULT '{}'::"text"[] NOT NULL,
    "portfolio_url" "text",
    "digiskill_id" "text",
    "years_of_experience" integer DEFAULT 0,
    "bio" "text" DEFAULT ''::"text" NOT NULL,
    "applied_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "status" "text" DEFAULT 'pending'::"text" NOT NULL,
    "rejection_reason" "text",
    "follow_up_notes" "text"
);

CREATE TABLE IF NOT EXISTS "public"."assignments" (
    "id" "text" NOT NULL,
    "project_id" "text" NOT NULL,
    "title" "text" NOT NULL,
    "description" "text" NOT NULL,
    "assigned_to_user_id" "text" NOT NULL,
    "status" "text" DEFAULT 'pending_review'::"text" NOT NULL,
    "deadline" "date" NOT NULL,
    "payout_amount" numeric DEFAULT 0 NOT NULL,
    "currency" "text" DEFAULT 'USD'::"text" NOT NULL,
    "deliverables" "jsonb" DEFAULT '[]'::"jsonb",
    "submission_notes" "text",
    "submitted_at" timestamp with time zone,
    "comments" "jsonb" DEFAULT '[]'::"jsonb",
    "created_at" timestamp with time zone DEFAULT "now"()
);

CREATE TABLE IF NOT EXISTS "public"."audit_logs" (
    "id" "text" NOT NULL,
    "timestamp" timestamp with time zone DEFAULT "now"(),
    "actor_id" "text" NOT NULL,
    "actor_name" "text" NOT NULL,
    "actor_role" "text" NOT NULL,
    "action" "text" NOT NULL,
    "target_id" "text",
    "details" "text" NOT NULL
);

CREATE TABLE IF NOT EXISTS "public"."certificates" (
    "id" "text" NOT NULL,
    "template_id" "text",
    "member_id" "text" NOT NULL,
    "member_name" "text" NOT NULL,
    "member_dgh_id" "text" NOT NULL,
    "type" "text" DEFAULT 'offer_letter'::"text" NOT NULL,
    "document_title" "text" DEFAULT 'Internship Offer Letter'::"text" NOT NULL,
    "role_title" "text" NOT NULL,
    "start_date" "date" NOT NULL,
    "end_date" "date",
    "issued_date" "date" NOT NULL,
    "status" "text" DEFAULT 'valid'::"text" NOT NULL,
    "client_name" "text" NOT NULL,
    "project_details" "text",
    "issued_by" "text" NOT NULL,
    "qr_code_url" "text" NOT NULL,
    "duration_text" "text",
    "stipend_terms" "text",
    "evaluation_criteria" "jsonb" DEFAULT '[]'::"jsonb",
    "intro_paragraph" "text",
    "closing_paragraph" "text",
    "signatory_name" "text" DEFAULT 'Mahad Abbas'::"text",
    "signatory_title" "text" DEFAULT 'Founder & CEO'::"text",
    "watermark_text" "text" DEFAULT 'DigiHust'::"text",
    "contact_email" "text" DEFAULT 'contact@digihust.com'::"text",
    "contact_phone" "text" DEFAULT '+92 300 1234567'::"text",
    "contact_address" "text" DEFAULT 'Islamabad / Global Remote Operations'::"text",
    "pdf_config" "jsonb",
    "created_at" timestamp with time zone DEFAULT "now"()
);

CREATE TABLE IF NOT EXISTS "public"."leads" (
    "id" "text" NOT NULL,
    "client_name" "text" NOT NULL,
    "email" "text" NOT NULL,
    "company_name" "text",
    "scope_description" "text" NOT NULL,
    "target_group_id" "text" NOT NULL,
    "budget_range" "text" NOT NULL,
    "timeline" "text" NOT NULL,
    "referral_source" "text",
    "status" "text" DEFAULT 'new'::"text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "assigned_to" "text"
);

CREATE TABLE IF NOT EXISTS "public"."payouts" (
    "id" "text" NOT NULL,
    "project_id" "text" DEFAULT ''::"text" NOT NULL,
    "project_title" "text" DEFAULT ''::"text" NOT NULL,
    "user_id" "text" DEFAULT ''::"text" NOT NULL,
    "user_name" "text" DEFAULT ''::"text" NOT NULL,
    "user_role" "text" DEFAULT 'freelancer'::"text" NOT NULL,
    "group_name" "text" DEFAULT ''::"text" NOT NULL,
    "role_description" "text" DEFAULT ''::"text" NOT NULL,
    "amount" numeric DEFAULT 0 NOT NULL,
    "share_pct" numeric DEFAULT 0 NOT NULL,
    "paid_at" timestamp with time zone DEFAULT "now"() NOT NULL
);

CREATE TABLE IF NOT EXISTS "public"."projects" (
    "id" "text" NOT NULL,
    "lead_id" "text",
    "title" "text" NOT NULL,
    "client_name" "text" NOT NULL,
    "group_id" "text" NOT NULL,
    "stage" "text" DEFAULT 'scope_definition'::"text" NOT NULL,
    "total_budget" numeric DEFAULT 0 NOT NULL,
    "currency" "text" DEFAULT 'USD'::"text" NOT NULL,
    "client_deposit" numeric DEFAULT 0,
    "split_type" "text" DEFAULT 'standard_squad'::"text" NOT NULL,
    "custom_freelancer_share" numeric,
    "custom_group_leader_share" numeric,
    "custom_management_share" numeric,
    "payout_released" boolean DEFAULT false,
    "start_date" "date" NOT NULL,
    "target_delivery_date" "date" NOT NULL,
    "completed_date" "date",
    "deliverables" "jsonb" DEFAULT '[]'::"jsonb",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);

CREATE TABLE IF NOT EXISTS "public"."settings" (
    "id" "text" DEFAULT 'global'::"text" NOT NULL,
    "default_management_split_pct" numeric DEFAULT 20 NOT NULL,
    "default_leader_split_pct" numeric DEFAULT 20 NOT NULL,
    "default_freelancer_split_pct" numeric DEFAULT 60 NOT NULL,
    "auto_approve_leads" boolean DEFAULT false NOT NULL,
    "payout_hold_days" integer DEFAULT 7 NOT NULL,
    "allow_independent_lead_gen" boolean DEFAULT true NOT NULL,
    "default_lead_gen_pct" numeric DEFAULT 15 NOT NULL,
    "min_freelancers_per_project" integer DEFAULT 1 NOT NULL,
    "max_active_projects_per_freelancer" integer DEFAULT 5 NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);

CREATE TABLE IF NOT EXISTS "public"."site_content" (
    "id" "text" DEFAULT 'primary_cms'::"text" NOT NULL,
    "data" "jsonb" NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"()
);

CREATE TABLE IF NOT EXISTS "public"."users" (
    "id" "text" NOT NULL,
    "name" "text" NOT NULL,
    "email" "text" NOT NULL,
    "role" "text" DEFAULT 'freelancer'::"text" NOT NULL,
    "role_tier" "text" DEFAULT 'freelancer'::"text" NOT NULL,
    "group_id" "text",
    "title" "text" DEFAULT 'Specialist'::"text" NOT NULL,
    "avatar_url" "text",
    "specialties" "jsonb" DEFAULT '[]'::"jsonb",
    "status" "text" DEFAULT 'active'::"text" NOT NULL,
    "join_year" integer DEFAULT 2026,
    "bio" "text",
    "phone" "text",
    "member_id" "text" NOT NULL,
    "password_hash" "text",
    "is_first_login" boolean DEFAULT false,
    "custom_permissions" "jsonb" DEFAULT '[]'::"jsonb",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);

-- ---------------------------------------------------------------------------
-- Primary keys / unique constraints (added only if missing)
-- ---------------------------------------------------------------------------

DO $$
DECLARE
  c record;
BEGIN
  FOR c IN
    SELECT * FROM (VALUES
      ('announcements', 'announcements_pkey', 'PRIMARY KEY ("id")'),
      ('applicants',    'applicants_pkey',    'PRIMARY KEY ("id")'),
      ('assignments',   'assignments_pkey',   'PRIMARY KEY ("id")'),
      ('audit_logs',    'audit_logs_pkey',    'PRIMARY KEY ("id")'),
      ('certificates',  'certificates_pkey',  'PRIMARY KEY ("id")'),
      ('leads',         'leads_pkey',         'PRIMARY KEY ("id")'),
      ('payouts',       'payouts_pkey',       'PRIMARY KEY ("id")'),
      ('projects',      'projects_pkey',      'PRIMARY KEY ("id")'),
      ('settings',      'settings_pkey',      'PRIMARY KEY ("id")'),
      ('site_content',  'site_content_pkey',  'PRIMARY KEY ("id")'),
      ('users',         'users_email_key',    'UNIQUE ("email")'),
      ('users',         'users_member_id_key','UNIQUE ("member_id")'),
      ('users',         'users_pkey',         'PRIMARY KEY ("id")')
    ) AS t(tbl, con, def)
  LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_constraint
      WHERE conname = c.con
        AND conrelid = format('public.%I', c.tbl)::regclass
    ) THEN
      EXECUTE format('ALTER TABLE ONLY public.%I ADD CONSTRAINT %I %s', c.tbl, c.con, c.def);
    END IF;
  END LOOP;
END $$;

-- ---------------------------------------------------------------------------
-- Public RLS policies (same as production snapshot)
-- ---------------------------------------------------------------------------

DROP POLICY IF EXISTS "Allow full access announcements" ON "public"."announcements";
CREATE POLICY "Allow full access announcements" ON "public"."announcements" USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow full access assignments" ON "public"."assignments";
CREATE POLICY "Allow full access assignments" ON "public"."assignments" USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow full access audit_logs" ON "public"."audit_logs";
CREATE POLICY "Allow full access audit_logs" ON "public"."audit_logs" USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow full access certificates" ON "public"."certificates";
CREATE POLICY "Allow full access certificates" ON "public"."certificates" USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow full access leads" ON "public"."leads";
CREATE POLICY "Allow full access leads" ON "public"."leads" USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow full access projects" ON "public"."projects";
CREATE POLICY "Allow full access projects" ON "public"."projects" USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow full access site_content" ON "public"."site_content";
CREATE POLICY "Allow full access site_content" ON "public"."site_content" USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow full access users" ON "public"."users";
CREATE POLICY "Allow full access users" ON "public"."users" USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public insert leads" ON "public"."leads";
CREATE POLICY "Allow public insert leads" ON "public"."leads" FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public read certificates" ON "public"."certificates";
CREATE POLICY "Allow public read certificates" ON "public"."certificates" FOR SELECT USING (true);

DROP POLICY IF EXISTS "Allow public read site_content" ON "public"."site_content";
CREATE POLICY "Allow public read site_content" ON "public"."site_content" FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public full access applicants" ON "public"."applicants";
CREATE POLICY "Public full access applicants" ON "public"."applicants" USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public full access payouts" ON "public"."payouts";
CREATE POLICY "Public full access payouts" ON "public"."payouts" USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public full access settings" ON "public"."settings";
CREATE POLICY "Public full access settings" ON "public"."settings" USING (true) WITH CHECK (true);

ALTER TABLE "public"."announcements" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."applicants" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."assignments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."audit_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."certificates" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."leads" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."payouts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."projects" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."settings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."site_content" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."users" ENABLE ROW LEVEL SECURITY;

-- ---------------------------------------------------------------------------
-- Storage policies for bucket 'avatars'
-- ---------------------------------------------------------------------------

DROP POLICY IF EXISTS "Anyone can update avatars" ON "storage"."objects";
CREATE POLICY "Anyone can update avatars" ON "storage"."objects" FOR UPDATE USING (("bucket_id" = 'avatars'::"text"));

DROP POLICY IF EXISTS "Anyone can upload avatars" ON "storage"."objects";
CREATE POLICY "Anyone can upload avatars" ON "storage"."objects" FOR INSERT WITH CHECK (("bucket_id" = 'avatars'::"text"));

DROP POLICY IF EXISTS "Public avatar read access" ON "storage"."objects";
CREATE POLICY "Public avatar read access" ON "storage"."objects" FOR SELECT USING (("bucket_id" = 'avatars'::"text"));

-- ---------------------------------------------------------------------------
-- Grants (same as production snapshot)
-- ---------------------------------------------------------------------------

GRANT USAGE ON SCHEMA "public" TO "postgres";
GRANT USAGE ON SCHEMA "public" TO "anon";
GRANT USAGE ON SCHEMA "public" TO "authenticated";
GRANT USAGE ON SCHEMA "public" TO "service_role";

GRANT ALL ON TABLE "public"."announcements" TO "anon";
GRANT ALL ON TABLE "public"."announcements" TO "authenticated";
GRANT ALL ON TABLE "public"."announcements" TO "service_role";

GRANT ALL ON TABLE "public"."applicants" TO "anon";
GRANT ALL ON TABLE "public"."applicants" TO "authenticated";
GRANT ALL ON TABLE "public"."applicants" TO "service_role";

GRANT ALL ON TABLE "public"."assignments" TO "anon";
GRANT ALL ON TABLE "public"."assignments" TO "authenticated";
GRANT ALL ON TABLE "public"."assignments" TO "service_role";

GRANT ALL ON TABLE "public"."audit_logs" TO "anon";
GRANT ALL ON TABLE "public"."audit_logs" TO "authenticated";
GRANT ALL ON TABLE "public"."audit_logs" TO "service_role";

GRANT ALL ON TABLE "public"."certificates" TO "anon";
GRANT ALL ON TABLE "public"."certificates" TO "authenticated";
GRANT ALL ON TABLE "public"."certificates" TO "service_role";

GRANT ALL ON TABLE "public"."leads" TO "anon";
GRANT ALL ON TABLE "public"."leads" TO "authenticated";
GRANT ALL ON TABLE "public"."leads" TO "service_role";

GRANT ALL ON TABLE "public"."payouts" TO "anon";
GRANT ALL ON TABLE "public"."payouts" TO "authenticated";
GRANT ALL ON TABLE "public"."payouts" TO "service_role";

GRANT ALL ON TABLE "public"."projects" TO "anon";
GRANT ALL ON TABLE "public"."projects" TO "authenticated";
GRANT ALL ON TABLE "public"."projects" TO "service_role";

GRANT ALL ON TABLE "public"."settings" TO "anon";
GRANT ALL ON TABLE "public"."settings" TO "authenticated";
GRANT ALL ON TABLE "public"."settings" TO "service_role";

GRANT ALL ON TABLE "public"."site_content" TO "anon";
GRANT ALL ON TABLE "public"."site_content" TO "authenticated";
GRANT ALL ON TABLE "public"."site_content" TO "service_role";

GRANT ALL ON TABLE "public"."users" TO "anon";
GRANT ALL ON TABLE "public"."users" TO "authenticated";
GRANT ALL ON TABLE "public"."users" TO "service_role";

COMMIT;

NOTIFY pgrst, 'reload schema';
