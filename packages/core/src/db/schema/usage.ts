import { sql } from "drizzle-orm";
import { boolean, index, integer, numeric, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { incidents } from "./incidents";
import { orgs } from "./tenancy";

export const INVESTIGATION_RUN_STATUSES = ["running", "succeeded", "failed"] as const;
export type InvestigationRunStatus = (typeof INVESTIGATION_RUN_STATUSES)[number];

/**
 * One run of the investigation graph (Spec 15). An incident uses one of the month's
 * investigations once, however many runs it has: only one of its runs is `counted`.
 */
export const investigationRuns = pgTable(
  "investigation_runs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => orgs.id, { onDelete: "cascade" }),
    /** Set to null when the incident is deleted, so deleting it can't give an investigation back. */
    incidentId: uuid("incident_id").references(() => incidents.id, { onDelete: "set null" }),
    /** The run's LangGraph thread. Its `llm_usage` rows have the same `thread_id`. */
    threadId: text("thread_id").notNull().unique(),
    status: text("status", { enum: INVESTIGATION_RUN_STATUSES }).notNull().default("running"),
    /** Whether this run uses one of the month's investigations. */
    counted: boolean("counted").notNull(),
    /** Decides which month the run belongs to. */
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
  },
  (t) => [
    index("investigation_runs_org_counted_idx").on(t.orgId, t.startedAt).where(sql`counted`),
    index("investigation_runs_incident_idx").on(t.incidentId),
  ]
);

export const LLM_USAGE_PURPOSES = [
  "agent",
  "formHypotheses",
  "generateChatTitle",
  "embedDocs",
  "embedQuery",
] as const;
export type LlmUsagePurpose = (typeof LLM_USAGE_PURPOSES)[number];

/** One row per AI call: its tokens and what OpenRouter charged. Append-only, and never holds prompts or answers. */
export const llmUsage = pgTable(
  "llm_usage",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => orgs.id, { onDelete: "cascade" }),
    /** The investigation run's thread; null for embeddings. */
    threadId: text("thread_id"),
    purpose: text("purpose", { enum: LLM_USAGE_PURPOSES }).notNull(),
    /** The model that answered, which may be the fallback. */
    model: text("model").notNull(),
    inputTokens: integer("input_tokens").notNull(),
    outputTokens: integer("output_tokens").notNull(),
    /** OpenRouter's `usage.cost` in US dollars. Null when the response had none, so it isn't mistaken for $0. */
    costUsd: numeric("cost_usd", { precision: 12, scale: 8, mode: "number" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("llm_usage_org_created_idx").on(t.orgId, t.createdAt),
    index("llm_usage_thread_idx").on(t.threadId),
  ]
);

export type InvestigationRun = typeof investigationRuns.$inferSelect;
export type LlmUsage = typeof llmUsage.$inferSelect;
export type NewLlmUsage = typeof llmUsage.$inferInsert;
