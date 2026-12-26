/** Queries the usage module shares. Each runs inside the caller's `withOrgContext` transaction. */
import { and, count, eq, gte, isNull, lt } from "drizzle-orm";
import {
  documents,
  investigationRuns,
  opsServices,
  orgs,
  workspaceSubscriptions,
  type DbTransaction,
  type PlanName,
} from "../db";
import type { Period } from "./period";

function planQuery(tx: DbTransaction, orgId: string) {
  return tx.select({ plan: orgs.plan }).from(orgs).where(eq(orgs.id, orgId));
}

function planOf(rows: { plan: PlanName }[], orgId: string): PlanName {
  if (!rows[0]) throw new Error(`Workspace ${orgId} not found.`);
  return rows[0].plan;
}

/**
 * A cancelled subscription keeps its paid plan until the end of the period already paid for
 * (pricing.ts: "you keep your plan's limits until then"), so the Dodo webhook leaves `orgs.plan`
 * as it is on cancel. Once that period has ended, the workspace is on Free.
 */
async function applyCancellation(tx: DbTransaction, orgId: string, plan: PlanName): Promise<PlanName> {
  if (plan === "free") return plan;
  const [subscription] = await tx
    .select({
      status: workspaceSubscriptions.status,
      currentPeriodEnd: workspaceSubscriptions.currentPeriodEnd,
    })
    .from(workspaceSubscriptions)
    .where(eq(workspaceSubscriptions.orgId, orgId));
  const paidTimeOver =
    subscription?.status === "cancelled" &&
    subscription.currentPeriodEnd !== null &&
    subscription.currentPeriodEnd <= new Date();
  return paidTimeOver ? "free" : plan;
}

/**
 * The workspace's plan. `orgs` has no row-level security, but the cancellation check reads
 * `workspace_subscriptions`, which does: call this inside the workspace's own `withOrgContext`.
 */
export async function readOrgPlan(tx: DbTransaction, orgId: string): Promise<PlanName> {
  return applyCancellation(tx, orgId, planOf(await planQuery(tx, orgId), orgId));
}

/**
 * The workspace's plan, with its row locked until the transaction ends, so limit checks for
 * one workspace take turns. Unlike FOR UPDATE, this lock doesn't block inserts that reference the org.
 */
export async function lockOrgPlan(tx: DbTransaction, orgId: string): Promise<PlanName> {
  return applyCancellation(tx, orgId, planOf(await planQuery(tx, orgId).for("no key update"), orgId));
}

/** How many investigations the workspace used in the period: its counted runs that started in it. */
export async function countInvestigations(tx: DbTransaction, orgId: string, period: Period) {
  const [row] = await tx
    .select({ used: count() })
    .from(investigationRuns)
    .where(
      and(
        eq(investigationRuns.orgId, orgId),
        eq(investigationRuns.counted, true),
        gte(investigationRuns.startedAt, period.start),
        lt(investigationRuns.startedAt, period.end)
      )
    );
  return row?.used ?? 0;
}

/** How many of the workspace's services have log monitoring turned on. */
export async function countMonitoredServices(tx: DbTransaction, orgId: string) {
  const [row] = await tx
    .select({ used: count() })
    .from(opsServices)
    .where(and(eq(opsServices.orgId, orgId), eq(opsServices.monitoringEnabled, true)));
  return row?.used ?? 0;
}

/** How many total services the workspace has registered (monitored or not). */
export async function countServices(tx: DbTransaction, orgId: string) {
  const [row] = await tx
    .select({ used: count() })
    .from(opsServices)
    .where(eq(opsServices.orgId, orgId));
  return row?.used ?? 0;
}

/** How many PDF runbooks users have uploaded to the workspace (excludes repo-synced docs). */
export async function countUploadedDocuments(tx: DbTransaction, orgId: string) {
  const [row] = await tx
    .select({ used: count() })
    .from(documents)
    .where(and(eq(documents.orgId, orgId), isNull(documents.serviceId)));
  return row?.used ?? 0;
}
