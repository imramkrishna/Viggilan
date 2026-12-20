import type { Request, Response } from "express";
import { getOrgGitHubStatus, getOrgGitHubToken } from "@viggilan/core";
import { sendError } from "./sendError";

// GET /api/me — Return authenticated user, active workspace (orgId), RBAC role, and GitHub connection status
export async function getMeController(req: Request, res: Response) {
  try {
    const auth = req.auth!;
    const [githubToken, github] = await Promise.all([
      getOrgGitHubToken(auth.orgId),
      getOrgGitHubStatus(auth.orgId),
    ]);

    res.json({
      user: {
        ...auth,
        githubConnected: Boolean(githubToken),
        githubStatus: githubToken ? github.status : "ok",
        githubLastError: githubToken && github.status === "error" ? github.lastError : null,
      },
    });
  } catch (error) {
    console.error(`Error loading profile for org ${req.auth?.orgId}:`, error);
    sendError(res, error, "Failed to load user profile");
  }
}
