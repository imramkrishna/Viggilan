import { pgTable, primaryKey, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { user } from "./auth";

export const ROLES = ["viewer", "responder", "lead", "admin"] as const;
export type Role = (typeof ROLES)[number];

/** A workspace's plan. Its limits live in code (`PLANS`); the database stores only the name. */
export const PLAN_NAMES = ["free", "pro", "team"] as const;
export type PlanName = (typeof PLAN_NAMES)[number];

/** Whether the workspace's saved GitHub OAuth token still works or needs a reconnect. */
export const GITHUB_STATUSES = ["ok", "error"] as const;
export type GitHubStatus = (typeof GITHUB_STATUSES)[number];

export const orgs = pgTable("orgs", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  /** No endpoint writes this: until payments exist, it's changed by hand in the database. */
  plan: text("plan", { enum: PLAN_NAMES }).notNull().default("free"),
  githubStatus: text("github_status", { enum: GITHUB_STATUSES }).notNull().default("ok"),
  githubLastError: text("github_last_error"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const members = pgTable(
  "members",
  {
    orgId: uuid("org_id")
      .notNull()
      .references(() => orgs.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    role: text("role", { enum: ROLES }).notNull().default("viewer"),
  },
  (t) => [primaryKey({ columns: [t.orgId, t.userId] })]
);

export type Org = typeof orgs.$inferSelect;
export type Member = typeof members.$inferSelect;
