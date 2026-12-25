import { boolean, index, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { orgs } from "./tenancy";

/**
 * Dodo Payments' subscription statuses, stored exactly as Dodo sends them.
 * Note: `orgs.plan` remains the fast runtime enforcement cache (`free` | `pro` | `team`), set by
 * `planAfter` in `billing/webhooks.ts`. Cancelling at period end keeps the status `active`
 * (with `cancelAtPeriodEnd = true`) until the period ends, so paid limits last until then.
 */
export const SUBSCRIPTION_STATUSES = [
  "pending",
  "active",
  "on_hold",
  "past_due",
  "paused",
  "cancelled",
  "expired",
  "failed",
] as const;
export type SubscriptionStatus = (typeof SUBSCRIPTION_STATUSES)[number];

/**
 * 1:1 billing state for a workspace (`orgs`).
 * Protected by Forced RLS (`org_isolation`) in migrations so tenants can only read their own billing row.
 */
export const workspaceSubscriptions = pgTable("workspace_subscriptions", {
  orgId: uuid("org_id")
    .primaryKey()
    .references(() => orgs.id, { onDelete: "cascade" }),
  /** Reused across checkouts and Customer Portal sessions (`cus_...`). */
  dodoCustomerId: text("dodo_customer_id").unique(),
  /** Active or most recent Dodo subscription (`sub_...`), used for `changePlan` and webhook correlation. */
  dodoSubscriptionId: text("dodo_subscription_id").unique(),
  /** Current Dodo product ID (`pdt_...`), mapped to `pro` or `team` in code. */
  dodoProductId: text("dodo_product_id"),
  status: text("status", { enum: SUBSCRIPTION_STATUSES }).notNull().default("pending"),
  currentPeriodStart: timestamp("current_period_start", { withTimezone: true }),
  currentPeriodEnd: timestamp("current_period_end", { withTimezone: true }),
  /** True when cancelled in the portal/app (`cancel_at_next_billing_date`), keeping paid limits until `currentPeriodEnd`. */
  cancelAtPeriodEnd: boolean("cancel_at_period_end").notNull().default(false),
  /** Set once on the workspace's first successful paid activation (anchors the 7-day refund window). */
  firstPaidAt: timestamp("first_paid_at", { withTimezone: true }),
  /** Payload timestamp of the newest applied Dodo event, preventing out-of-order webhook overwrites. */
  lastWebhookAt: timestamp("last_webhook_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Append-only idempotency ledger for incoming Dodo Payments webhooks.
 * Keyed by the Standard Webhooks `webhook-id` header (`msg_...`) so duplicate deliveries are ignored atomically.
 */
export const billingWebhookEvents = pgTable(
  "billing_webhook_events",
  {
    webhookId: text("webhook_id").primaryKey(),
    eventType: text("event_type").notNull(),
    /** Nullable + `set null` on org deletion so deduplication keys survive and non-org events don't fail. */
    orgId: uuid("org_id").references(() => orgs.id, { onDelete: "set null" }),
    dodoSubscriptionId: text("dodo_subscription_id"),
    eventTimestamp: timestamp("event_timestamp", { withTimezone: true }),
    receivedAt: timestamp("received_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("billing_webhook_events_org_received_idx").on(t.orgId, t.receivedAt)]
);

export type WorkspaceSubscription = typeof workspaceSubscriptions.$inferSelect;
export type NewWorkspaceSubscription = typeof workspaceSubscriptions.$inferInsert;
export type BillingWebhookEvent = typeof billingWebhookEvents.$inferSelect;
export type NewBillingWebhookEvent = typeof billingWebhookEvents.$inferInsert;
