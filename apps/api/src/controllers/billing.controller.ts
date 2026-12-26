import type { Request, Response } from "express";
import {
  applyDodoWebhook,
  changeWorkspacePlan,
  createBillingPortal,
  createCheckout,
  verifyDodoWebhook,
} from "@viggilan/core/billing";
import { webOrigins } from "../auth";
import { sendError } from "./sendError";

// POST /api/billing/checkout { plan } — Admins of a free workspace. Returns the Dodo checkout page to send the browser to.
export async function createCheckoutController(req: Request, res: Response) {
  const plan = req.body?.plan;
  if (plan !== "pro" && plan !== "team") {
    res.status(400).json({ error: 'plan must be "pro" or "team"' });
    return;
  }
  const { orgId, email, name } = req.auth!;
  try {
    const url = await createCheckout({
      orgId,
      plan,
      email,
      name,
      // `billing=returning` tells the dashboard to wait for the webhook before showing the new plan.
      returnUrl: `${webOrigins[0]}/dashboard?tab=settings&billing=returning`,
    });
    res.json({ url });
  } catch (error) {
    console.error(`Error starting ${plan} checkout for org ${orgId}:`, error);
    sendError(res, error, "Failed to start checkout");
  }
}

// POST /api/billing/change-plan { plan } — Admins of a paid workspace. The webhook applies the new plan.
export async function changePlanController(req: Request, res: Response) {
  const plan = req.body?.plan;
  if (plan !== "pro" && plan !== "team") {
    res.status(400).json({ error: 'plan must be "pro" or "team"' });
    return;
  }
  try {
    await changeWorkspacePlan(req.auth!.orgId, plan);
    res.json({ ok: true });
  } catch (error) {
    console.error(`Error changing org ${req.auth?.orgId} to ${plan}:`, error);
    sendError(res, error, "Failed to change plan");
  }
}

// POST /api/billing/portal — Admins. Returns a Dodo customer portal link for cards, invoices and cancelling.
export async function createPortalController(req: Request, res: Response) {
  try {
    const url = await createBillingPortal(req.auth!.orgId, `${webOrigins[0]}/dashboard?tab=settings`);
    res.json({ url });
  } catch (error) {
    console.error(`Error opening billing portal for org ${req.auth?.orgId}:`, error);
    sendError(res, error, "Failed to open billing portal");
  }
}

// POST /api/webhooks/dodo — Called by Dodo, not a browser, so there's no login: the signature proves it's Dodo.
export async function dodoWebhookController(req: Request, res: Response) {
  const webhookId = req.header("webhook-id") ?? "";

  // Without the key no signature can be checked. Answer 500, not 400: it's our setup that's wrong,
  // and Dodo keeps retrying until the key is set.
  if (!process.env.DODO_PAYMENTS_WEBHOOK_KEY) {
    console.error(`Can't verify Dodo webhook ${webhookId}: DODO_PAYMENTS_WEBHOOK_KEY is not set`);
    res.status(500).json({ error: "Webhooks are not configured" });
    return;
  }

  let event;
  try {
    // req.body is the raw Buffer from express.raw(): the signature covers the exact bytes Dodo sent.
    event = verifyDodoWebhook(req.body.toString(), {
      "webhook-id": webhookId,
      "webhook-signature": req.header("webhook-signature") ?? "",
      "webhook-timestamp": req.header("webhook-timestamp") ?? "",
    });
  } catch (error) {
    console.warn(`Rejected Dodo webhook ${webhookId}: invalid signature`, error);
    res.status(400).json({ error: "Invalid webhook signature" });
    return;
  }

  try {
    const outcome = await applyDodoWebhook(webhookId, event);
    console.log(`Dodo webhook ${event.type} (${webhookId}): ${outcome}`);
    res.json({ received: true });
  } catch (error) {
    // A 500 makes Dodo retry later. Nothing was saved, so the retry starts clean.
    console.error(`Error applying Dodo webhook ${event.type} (${webhookId}):`, error);
    res.status(500).json({ error: "Failed to process webhook" });
  }
}
