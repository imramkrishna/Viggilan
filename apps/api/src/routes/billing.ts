import { Router } from "express";
import { changePlanController, createCheckoutController, createPortalController } from "../controllers";
import { requireAuth, requireRole } from "../middleware/require-auth";

/** Paying for the workspace is an admin's call; other members only see the plan in Settings. */
export const billingRouter = Router();

billingRouter.use(requireAuth, requireRole("admin"));
billingRouter.post("/checkout", createCheckoutController);
billingRouter.post("/change-plan", changePlanController);
billingRouter.post("/portal", createPortalController);
