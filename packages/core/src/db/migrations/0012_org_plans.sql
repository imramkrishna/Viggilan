-- Spec 15, Phase 2: each workspace's plan. Safe to run more than once.
-- Existing workspaces get "team", so nothing changes for them when limits turn on;
-- the default then becomes "free" for new signups.
ALTER TABLE "orgs" ADD COLUMN IF NOT EXISTS "plan" text DEFAULT 'team' NOT NULL;--> statement-breakpoint
ALTER TABLE "orgs" ALTER COLUMN "plan" SET DEFAULT 'free';
