-- Spec 16: Dodo Payments workspace subscriptions and webhook idempotency ledger. Safe to run more than once.
CREATE TABLE IF NOT EXISTS "billing_webhook_events" (
	"webhook_id" text PRIMARY KEY NOT NULL,
	"event_type" text NOT NULL,
	"org_id" uuid,
	"dodo_subscription_id" text,
	"event_timestamp" timestamp with time zone,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "workspace_subscriptions" (
	"org_id" uuid PRIMARY KEY NOT NULL,
	"dodo_customer_id" text,
	"dodo_subscription_id" text,
	"dodo_product_id" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"current_period_start" timestamp with time zone,
	"current_period_end" timestamp with time zone,
	"cancel_at_period_end" boolean DEFAULT false NOT NULL,
	"first_paid_at" timestamp with time zone,
	"last_webhook_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "workspace_subscriptions_dodo_customer_id_unique" UNIQUE("dodo_customer_id"),
	CONSTRAINT "workspace_subscriptions_dodo_subscription_id_unique" UNIQUE("dodo_subscription_id")
);
--> statement-breakpoint
ALTER TABLE "orgs" ADD COLUMN IF NOT EXISTS "github_status" text DEFAULT 'ok' NOT NULL;--> statement-breakpoint
ALTER TABLE "orgs" ADD COLUMN IF NOT EXISTS "github_last_error" text;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "billing_webhook_events" ADD CONSTRAINT "billing_webhook_events_org_id_orgs_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."orgs"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "workspace_subscriptions" ADD CONSTRAINT "workspace_subscriptions_org_id_orgs_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."orgs"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "billing_webhook_events_org_received_idx" ON "billing_webhook_events" USING btree ("org_id","received_at");--> statement-breakpoint
ALTER TABLE "workspace_subscriptions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "workspace_subscriptions" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
DROP POLICY IF EXISTS "org_isolation" ON "workspace_subscriptions";--> statement-breakpoint
CREATE POLICY "org_isolation" ON "workspace_subscriptions"
  USING (
    "org_id"::text = current_setting('app.current_org_id', true)
    OR "dodo_customer_id" = NULLIF(current_setting('app.current_dodo_customer_id', true), '')
  )
  WITH CHECK ("org_id"::text = current_setting('app.current_org_id', true));
