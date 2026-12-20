import { and, eq, inArray } from "drizzle-orm";
import { db, members, orgs, withUserContext, type GitHubStatus } from "../db";

export interface OrgGitHubStatus {
  status: GitHubStatus;
  lastError: string | null;
}

const DEFAULT_RECONNECT_MESSAGE =
  "GitHub rejected the saved access token (Bad credentials). Reconnect GitHub in Settings.";

/**
 * True when GitHub rejected the token itself (401 Bad credentials, expired/revoked token,
 * or SAML SSO auth failure) — not a rate limit or a missing repo/branch (404).
 */
export function isGitHubAuthError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const status = (error as { status?: number }).status;
  const message = error instanceof Error ? error.message : String((error as { message?: unknown }).message ?? "");

  if (status === 401) return true;
  if (status === 403 && /rate limit/i.test(message)) return false;
  return /bad credentials|requires authentication|token.*(expired|revoked|invalid)|saml enforcement/i.test(
    message
  );
}

/** Formats an Octokit auth failure into a clear user-facing explanation. */
export function describeGitHubAuthError(error: unknown): string {
  const raw = error instanceof Error ? error.message : "";
  if (/saml/i.test(raw)) {
    return "GitHub blocked access because your organization requires SAML SSO authorization. Reconnect GitHub in Settings.";
  }
  return DEFAULT_RECONNECT_MESSAGE;
}

export async function getOrgGitHubStatus(orgId: string): Promise<OrgGitHubStatus> {
  const [row] = await db
    .select({
      status: orgs.githubStatus,
      lastError: orgs.githubLastError,
    })
    .from(orgs)
    .where(eq(orgs.id, orgId))
    .limit(1);

  return {
    status: row?.status ?? "ok",
    lastError: row?.lastError ?? null,
  };
}

/** Marks the workspace's GitHub connection as needing a reconnect. Never throws. */
export async function markOrgGitHubError(orgId: string, reason?: string): Promise<void> {
  const message = (reason?.trim() || DEFAULT_RECONNECT_MESSAGE).slice(0, 300);
  try {
    await db
      .update(orgs)
      .set({ githubStatus: "error", githubLastError: message })
      .where(eq(orgs.id, orgId));
  } catch (err) {
    console.error(`[GitHub] Couldn't save error status for org ${orgId}:`, err);
  }
}

/** Clears a previous GitHub reconnect error once a call succeeds or the user reconnects. */
export async function clearOrgGitHubError(orgId: string): Promise<void> {
  try {
    await db
      .update(orgs)
      .set({ githubStatus: "ok", githubLastError: null })
      .where(and(eq(orgs.id, orgId), eq(orgs.githubStatus, "error")));
  } catch (err) {
    console.error(`[GitHub] Couldn't clear error status for org ${orgId}:`, err);
  }
}

/** Clears GitHub error status on every workspace this user belongs to (called on OAuth reconnect). */
export async function clearUserOrgsGitHubError(userId: string): Promise<void> {
  try {
    const rows = await withUserContext(userId, (tx) =>
      tx
        .select({ orgId: members.orgId })
        .from(members)
        .where(eq(members.userId, userId))
    );
    const orgIds = rows.map((r) => r.orgId);
    if (orgIds.length === 0) return;

    await db
      .update(orgs)
      .set({ githubStatus: "ok", githubLastError: null })
      .where(and(inArray(orgs.id, orgIds), eq(orgs.githubStatus, "error")));
  } catch (err) {
    console.error(`[GitHub] Couldn't clear error status for user ${userId}:`, err);
  }
}
