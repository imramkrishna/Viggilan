import { llmUsage, withOrgContext, type NewLlmUsage } from "../db";

/**
 * Saves one AI call's tokens and cost. Never throws: a failed insert is logged,
 * so recording can't break an investigation.
 */
export async function recordLlmUsage(row: NewLlmUsage) {
  try {
    await withOrgContext(row.orgId, (tx) => tx.insert(llmUsage).values(row));
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`[Usage] Couldn't save the usage of a call (${row.purpose}, org ${row.orgId}):`, message);
  }
}
