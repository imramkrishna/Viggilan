-- Spec 15, Phase 1: investigation runs and the AI cost ledger. Safe to run more than once.
CREATE TABLE IF NOT EXISTS "investigation_runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"incident_id" uuid,
	"thread_id" text NOT NULL,
	"status" text DEFAULT 'running' NOT NULL,
	"counted" boolean NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone,
	CONSTRAINT "investigation_runs_thread_id_unique" UNIQUE("thread_id")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "llm_usage" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"thread_id" text,
	"purpose" text NOT NULL,
	"model" text NOT NULL,
	"input_tokens" integer NOT NULL,
	"output_tokens" integer NOT NULL,
	"cost_usd" numeric(12, 8),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "investigation_runs" ADD CONSTRAINT "investigation_runs_org_id_orgs_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."orgs"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "investigation_runs" ADD CONSTRAINT "investigation_runs_incident_id_incidents_id_fk" FOREIGN KEY ("incident_id") REFERENCES "public"."incidents"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "llm_usage" ADD CONSTRAINT "llm_usage_org_id_orgs_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."orgs"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "investigation_runs_org_counted_idx" ON "investigation_runs" USING btree ("org_id","started_at") WHERE counted;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "investigation_runs_incident_idx" ON "investigation_runs" USING btree ("incident_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "llm_usage_org_created_idx" ON "llm_usage" USING btree ("org_id","created_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "llm_usage_thread_idx" ON "llm_usage" USING btree ("thread_id");--> statement-breakpoint
ALTER TABLE "investigation_runs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "investigation_runs" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
DROP POLICY IF EXISTS "org_isolation" ON "investigation_runs";--> statement-breakpoint
CREATE POLICY "org_isolation" ON "investigation_runs"
  USING ("org_id"::text = current_setting('app.current_org_id', true))
  WITH CHECK ("org_id"::text = current_setting('app.current_org_id', true));--> statement-breakpoint
ALTER TABLE "llm_usage" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "llm_usage" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
DROP POLICY IF EXISTS "org_isolation" ON "llm_usage";--> statement-breakpoint
CREATE POLICY "org_isolation" ON "llm_usage"
  USING ("org_id"::text = current_setting('app.current_org_id', true))
  WITH CHECK ("org_id"::text = current_setting('app.current_org_id', true));
