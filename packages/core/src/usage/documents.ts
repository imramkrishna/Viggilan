import { withOrgContext, type DbTransaction } from "../db";
import { PlanLimitError } from "../errors";
import { countUploadedDocuments, lockOrgPlan } from "./counts";
import { PLANS } from "./plans";

/**
 * Throws `PlanLimitError` when uploading another PDF runbook would exceed the workspace's plan.
 * Locks the workspace row first so concurrent uploads can't race past the last slot.
 */
export async function assertCanUploadDocument(tx: DbTransaction, orgId: string) {
  const plan = PLANS[await lockOrgPlan(tx, orgId)];
  const limit = plan.maxDocuments;

  if ((await countUploadedDocuments(tx, orgId)) >= limit) {
    throw new PlanLimitError(
      `The ${plan.label} plan allows up to ${limit} uploaded ${limit === 1 ? "runbook" : "runbooks"}. ` +
        "Delete an existing document or upgrade your plan."
    );
  }
}

/** Pre-flight limit check before uploading a file to object storage. */
export async function checkDocumentUploadAllowed(orgId: string) {
  await withOrgContext(orgId, (tx) => assertCanUploadDocument(tx, orgId));
}
