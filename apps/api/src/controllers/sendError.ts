import type { Response } from "express";
import { InvalidInputError, PlanLimitError } from "@viggilan/core";

/** 400 for bad input, 402 when the workspace's plan doesn't allow it, 500 for anything else. */
export function sendError(res: Response, error: unknown, fallback: string) {
  const status =
    error instanceof InvalidInputError ? 400 : error instanceof PlanLimitError ? 402 : 500;
  res.status(status).json({ error: error instanceof Error ? error.message : fallback });
}
