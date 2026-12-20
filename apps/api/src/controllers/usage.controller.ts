import type { Request, Response } from "express";
import { getPlanUsage } from "@viggilan/core";
import { sendError } from "./sendError";

// GET /api/usage — The workspace's plan, how much of it is used, and when the count resets. Never includes costs.
export async function getUsageController(req: Request, res: Response) {
  try {
    res.json(await getPlanUsage(req.auth!.orgId));
  } catch (error) {
    console.error(`Error loading plan usage for org ${req.auth?.orgId}:`, error);
    sendError(res, error, "Failed to load usage");
  }
}
