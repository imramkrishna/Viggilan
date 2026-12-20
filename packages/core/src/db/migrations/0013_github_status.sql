-- Track whether a workspace's GitHub OAuth token needs reconnecting. Safe to run more than once.
ALTER TABLE "orgs" ADD COLUMN IF NOT EXISTS "github_status" text DEFAULT 'ok' NOT NULL;--> statement-breakpoint
ALTER TABLE "orgs" ADD COLUMN IF NOT EXISTS "github_last_error" text;
