import { Router } from "express";
import { getUsageController } from "../controllers";
import { requireAuth } from "../middleware/require-auth";

export const usageRouter = Router();

usageRouter.get("/", requireAuth, getUsageController);
