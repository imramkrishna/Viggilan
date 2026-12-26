import { createHmac, randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";

// The Dodo client reads these when it's created, so set them before importing billing.
const WEBHOOK_SECRET = randomBytes(24);
process.env.DODO_PAYMENTS_API_KEY = "test_api_key";
process.env.DODO_PAYMENTS_WEBHOOK_KEY = `whsec_${WEBHOOK_SECRET.toString("base64")}`;
process.env.DODO_PRO_PRODUCT_ID = "pdt_pro";
process.env.DODO_TEAM_PRODUCT_ID = "pdt_team";
const { planAfter, planForProductId, productIdForPlan, verifyDodoWebhook } = await import("../../src/billing");

/** Signs a body the way Dodo does (Standard Webhooks): HMAC-SHA256 over "id.timestamp.body". */
function signedHeaders(body: string) {
  const id = "msg_test";
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const signature = createHmac("sha256", WEBHOOK_SECRET).update(`${id}.${timestamp}.${body}`).digest("base64");
  return { "webhook-id": id, "webhook-timestamp": timestamp, "webhook-signature": `v1,${signature}` };
}

describe("verifyDodoWebhook", () => {
  const body = '{"type": "subscription.active", "timestamp": "2026-12-25T10:00:00Z", "data": {}}';

  it("accepts the exact body Dodo signed", () => {
    expect(verifyDodoWebhook(body, signedHeaders(body)).type).toBe("subscription.active");
  });

  it("rejects the same JSON re-serialized, which is why express.json() must not run first", () => {
    const reserialized = JSON.stringify(JSON.parse(body));
    expect(reserialized).not.toBe(body);
    expect(() => verifyDodoWebhook(reserialized, signedHeaders(body))).toThrow();
  });

  it("rejects a forged signature", () => {
    const headers = { ...signedHeaders(body), "webhook-signature": "v1,bm90LWEtc2lnbmF0dXJl" };
    expect(() => verifyDodoWebhook(body, headers)).toThrow();
  });
});

describe("planAfter", () => {
  it("gives an active subscription the plan its product unlocks", () => {
    expect(planAfter("active", "pdt_pro", "free")).toBe("pro");
    expect(planAfter("active", "pdt_team", "pro")).toBe("team");
  });

  it("returns the workspace to Free when nothing is being paid", () => {
    expect(planAfter("on_hold", "pdt_pro", "pro")).toBe("free");
    expect(planAfter("expired", "pdt_pro", "pro")).toBe("free");
    expect(planAfter("paused", "pdt_pro", "pro")).toBe("free");
  });

  it("keeps the paid plan during the grace period, while Dodo retries a failed renewal", () => {
    expect(planAfter("past_due", "pdt_team", "team")).toBe("team");
  });

  it("keeps a cancelled plan for the time already paid for (readOrgPlan ends it at period end)", () => {
    expect(planAfter("cancelled", "pdt_pro", "pro")).toBe("pro");
  });

  it("leaves a workspace whose first payment never went through on Free", () => {
    expect(planAfter("failed", "pdt_pro", "free")).toBe("free");
    expect(planAfter("pending", "pdt_pro", "free")).toBe("free");
  });

  it("refuses to guess the plan for an unknown product", () => {
    expect(() => planAfter("active", "pdt_unknown", "free")).toThrow(/pdt_unknown/);
  });
});

describe("products", () => {
  it("maps each paid plan to its Dodo product and back", () => {
    expect(productIdForPlan("pro")).toBe("pdt_pro");
    expect(planForProductId(productIdForPlan("team"))).toBe("team");
  });
});
