# Spec 16: Dodo Payments Integration & Self-Serve Workspace Billing

**Status:** In Progress (`packages/core/src/db/schema/billing.ts` created)
**Builds on:** [Spec 15 — Usage Tracking & Plan Limits](./15-usage-tracking-and-plan-limits.md)

---

## 1. Architectural Decisions & Logic

1. **Use `dodopayments` SDK directly — do NOT use `@dodopayments/better-auth`**
   - Although Viggilan uses Better Auth (`apps/api/src/auth.ts`), Dodo's Better Auth plugin binds a customer and subscription 1:1 to a **`user`**.
   - In Viggilan, plans, usage limits, and RBAC belong to a **workspace (`orgs`)**. One user can belong to multiple workspaces (`x-org-id` in `apps/api/src/middleware/require-auth.ts`), workspaces have unlimited members, and only workspace `admin`s may manage billing (`requireRole("admin")`).
   - Calling `dodopayments` directly from `@viggilan/api` and `@viggilan/core` binds every Dodo customer and subscription cleanly to `orgId`.

2. **Keep `orgs.plan` as the fast synchronous runtime cache**
   - Every hot path (`POST /api/incidents`, `POST /api/ops/services`, `POST /api/docs/upload`, and background `@viggilan/worker` jobs) checks limits locally by locking `orgs` with `FOR NO KEY UPDATE` (`lockOrgPlan` in `packages/core/src/usage/counts.ts`).
   - Neither `@viggilan/graphs` nor `@viggilan/worker` ever imports or calls Dodo Payments. Only verified Dodo webhooks mutate `orgs.plan`.

3. **Separate first-time Checkout from Paid-to-Paid Plan Changes**
   - **`free` → `pro` / `team`:** Creates a hosted Dodo Checkout Session (`client.checkoutSessions.create`) with `metadata: { orgId, targetPlan }`.
   - **`pro` ↔ `team`:** Calls `client.subscriptions.changePlan` on the workspace's existing `dodoSubscriptionId` (never a second Checkout Session, which would create a duplicate parallel subscription).
   - **Card updates, invoices & cancellation:** Handled via Dodo's hosted Customer Portal (`client.customers.customerPortal.create`).

4. **Never trust redirect URLs for provisioning**
   - Returning from checkout (`?billing=returning`) never writes `orgs.plan`. The frontend polls `GET /api/usage` briefly until the signed server-to-server Dodo webhook commits the upgrade.

---

## 2. Target Monorepo Folder Structure

```text
Vigil/
├── .env.example                                        # (Update) Add DODO_PAYMENTS_* & product ID vars
├── README.md                                           # (Updated) Section 7: Billing & Dodo Payments overview
├── specs/
│   ├── 15-usage-tracking-and-plan-limits.md            # Existing usage & plan limits spec
│   └── 16-dodo-payments-integration.md                 # (This file) Full Dodo integration spec & guide
│
├── packages/
│   └── core/
│       ├── package.json                                # (Update) Add "./billing": "./src/billing/index.ts"
│       └── src/
│           ├── index.ts                                # (Update) Re-export "./billing"
│           ├── db/
│           │   ├── schema/
│           │   │   ├── billing.ts                      # (Created) workspace_subscriptions & billing_webhook_events
│           │   │   └── index.ts                        # (Updated) Exports ./billing
│           │   └── migrations/
│           │       └── 0014_red_junta.sql              # (Created) Drizzle migration + Forced RLS on workspace_subscriptions
│           ├── billing/
│           │   ├── index.ts                            # (New) Public exports for @viggilan/core/billing
│           │   ├── products.ts                         # (New) DODO_PRO_PRODUCT_ID / DODO_TEAM_PRODUCT_ID <-> PlanName
│           │   ├── queries.ts                          # (New) getWorkspaceSubscription, linkDodoCustomer
│           │   └── webhooks.ts                         # (New) applyDodoWebhookEvent atomic transaction & state machine
│           └── usage/
│               ├── period.ts                           # (Update) Use paid subscription period dates when active
│               └── planUsage.ts                        # (Update) Include subscription status & renewal/cancel metadata
│
└── apps/
    ├── api/
    │   ├── package.json                                # (Update) Add "dodopayments" dependency
    │   └── src/
    │       ├── index.ts                                # (Update) Mount raw-body /api/webhooks/dodo BEFORE express.json()
    │       ├── config/
    │       │   └── dodo.ts                             # (New) Singleton DodoPayments SDK client + env validation
    │       ├── controllers/
    │       │   ├── billing.controller.ts               # (New) createCheckout, changePlan, createPortalSession
    │       │   └── dodo-webhook.controller.ts          # (New) Signature verification via dodo.webhooks.unwrap()
    │       └── routes/
    │           ├── billing.ts                          # (New) requireAuth + requireRole("admin") billing endpoints
    │           ├── dodo-webhook.ts                     # (New) express.raw({ type: "application/json" }) webhook router
    │           └── index.ts                            # (Update) Mount apiRouter.use("/billing", billingRouter)
    │
    └── web/
        ├── lib/
        │   └── api.ts                                  # (Update) startBillingCheckout, switchBillingPlan, openBillingPortal
        └── components/
            ├── PlanUsagePanel.tsx                      # (Update) Upgrade/Switch/Manage buttons, on_hold notice, return polling
            ├── SettingsView.tsx                        # (Update) Pass user.role into PlanUsagePanel for admin gating
            └── pricing/
                └── PricingCards.tsx                    # (Update) Pass ?plan=pro / ?plan=team intent on CTA links
```

---

## 3. End-to-End Integration Flows

### 3.1 First-Time Upgrade (`free` → `pro` / `team`)

```mermaid
sequenceDiagram
    actor Admin as Workspace Admin (Web)
    participant API as @viggilan/api
    participant Core as @viggilan/core (Postgres)
    participant Dodo as Dodo Payments

    Admin->>API: POST /api/billing/checkout { plan: "pro" }
    API->>Core: Read workspace_subscriptions (check no active sub)
    API->>Dodo: checkoutSessions.create({ product_cart, customer, metadata: { orgId, targetPlan: "pro" }, return_url })
    Dodo-->>API: { session_id, checkout_url }
    API-->>Admin: 200 { url: checkout_url }
    Admin->>Dodo: Completes payment on hosted checkout
    par Async Server-to-Server Webhook (Source of Truth)
        Dodo->>API: POST /api/webhooks/dodo (raw body + webhook-* headers)
        API->>API: dodo.webhooks.unwrap(rawBody, headers)
        API->>Core: applyDodoWebhookEvent()
        Note over Core: 1. INSERT billing_webhook_events (dedupe)<br/>2. Lock orgs FOR NO KEY UPDATE<br/>3. Upsert workspace_subscriptions (status='active')<br/>4. UPDATE orgs SET plan='pro'
        API-->>Dodo: 200 { received: true }
    and Browser Redirect
        Dodo-->>Admin: Redirect to /dashboard?view=settings&billing=returning
        Admin->>API: Poll GET /api/usage (every 2s, max 15s)
        API-->>Admin: { plan: "pro", subscription: { status: "active", ... } }
    end
```

### 3.2 Webhook Subscription State Machine

Matches the billing terms already published in `apps/web/lib/pricing.ts`:

| Dodo Event | `workspace_subscriptions.status` | `cancel_at_period_end` | `orgs.plan` | Logic |
| :--- | :--- | :--- | :--- | :--- |
| **`subscription.active`** | `active` | `false` | `pro` or `team` | Map `product_id` → plan, record `current_period_start`/`end`, set `first_paid_at = COALESCE(first_paid_at, now())`. |
| **`subscription.renewed`** | `active` | `false` | `pro` or `team` | Advance `current_period_start`/`end` for the new billing cycle. |
| **`subscription.plan_changed`** | `active` | `false` | `pro` or `team` | Re-map new `product_id` → `pro` or `team`; update period dates. Switches are scheduled for the next billing date (`effective_at: "next_billing_date"`), so this lands then. |
| **`subscription.cancelled`** | `cancelled` | from Dodo | **Unchanged (`pro`/`team`)** | Customer keeps paid limits until the end of the paid period (`current_period_end`), even after "Cancel now" in the portal. `readOrgPlan` (`usage/counts.ts`) treats the workspace as `free` once that date passes. |
| **`subscription.past_due`** | `past_due` | unchanged | **Unchanged (`pro`/`team`)** | Renewal failed but the grace period (Dodo → Settings → Subscriptions → Subscription Grace Period, off by default) is open while Dodo retries. Show a payment-failure banner without killing live incident monitoring mid-shift. |
| **`subscription.on_hold`** | `on_hold` | unchanged | **`free`** | Unpaid after the grace period; Dodo doesn't move it on by itself. Show *Update payment method* (Customer Portal); paying makes it `active` again. |
| **`subscription.expired`** | `expired` | `false` | **`free`** | Paid period or retry grace period has ended; workspace reverts to `free` limits. |
| **`subscription.failed`** | `failed` | `false` | **Unchanged** | Initial mandate/payment failed before activation; workspace remains on `free`. |

---

## 4. Step-by-Step Implementation Guide

### Step 1: Generate the Migration & Add Forced RLS (`packages/core`)

`packages/core/src/db/schema/billing.ts` is already created and exported from `packages/core/src/db/schema/index.ts`.

1. Generate the Drizzle SQL migration:
   ```bash
   pnpm --filter @viggilan/core db:generate
   ```
2. Open the newly generated `packages/core/src/db/migrations/0014_*.sql` file and **append Forced Row-Level Security** for `workspace_subscriptions` at the bottom (Drizzle does not generate RLS policies automatically):
   ```sql
   --> statement-breakpoint
   ALTER TABLE "workspace_subscriptions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
   ALTER TABLE "workspace_subscriptions" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
   DROP POLICY IF EXISTS "org_isolation" ON "workspace_subscriptions";--> statement-breakpoint
   CREATE POLICY "org_isolation" ON "workspace_subscriptions"
     USING (
       "org_id"::text = current_setting('app.current_org_id', true)
       OR "dodo_customer_id" = NULLIF(current_setting('app.current_dodo_customer_id', true), '')
     )
     WITH CHECK ("org_id"::text = current_setting('app.current_org_id', true));
   ```
   > **Why these two RLS decisions matter:**
   > - `billing_webhook_events` intentionally has **no RLS** because it is an internal deduplication table never exposed to tenant APIs, and `webhook_id` must be checked before `orgId` is resolved.
   > - Including `OR "dodo_customer_id" = NULLIF(current_setting('app.current_dodo_customer_id', true), '')` in `USING` (the same pattern used by `members_tenant_isolation` in `0000_0001_core_and_rls.sql`) lets the webhook handler resolve `orgId` safely by `dodo_customer_id` if Dodo ever emits an event without `metadata.orgId`, while still requiring `app.current_org_id` for all writes (`WITH CHECK`).
3. Apply the migration:
   ```bash
   pnpm --filter @viggilan/core db:migrate
   ```

---

### Step 2: Configure Dodo Payments Dashboard & Environment Variables

1. In the [Dodo Payments Dashboard](https://app.dodopayments.com) (start in **Test Mode**):
   - Create two monthly recurring subscription products:
     - **Viggilan Pro** — `$29.00 USD / month` → copy `pdt_...`
     - **Viggilan Team** — `$99.00 USD / month` → copy `pdt_...`
   - Go to **Developer → API Keys** and create a secret key.
   - Go to **Developer → Webhooks** and register `https://<your-api-domain>/api/webhooks/dodo` subscribed to:
     - `subscription.active`
     - `subscription.renewed`
     - `subscription.plan_changed`
     - `subscription.cancelled`
     - `subscription.past_due`
     - `subscription.updated`
     - `subscription.on_hold`
     - `subscription.expired`
     - `subscription.failed`
   - Copy the webhook signing secret (`whsec_...`).

2. Add the variables to `.env` and `.env.example`:
   ```env
   # Dodo Payments
   DODO_PAYMENTS_API_KEY=
   DODO_PAYMENTS_WEBHOOK_KEY=
   DODO_PAYMENTS_ENVIRONMENT=test_mode
   DODO_PRO_PRODUCT_ID=pdt_...
   DODO_TEAM_PRODUCT_ID=pdt_...
   ```

---

### Step 3: Install the Dodo SDK & Expose `@viggilan/core/billing`

1. Install `dodopayments` in `@viggilan/api`:
   ```bash
   pnpm --filter @viggilan/api add dodopayments
   ```
2. Add `"./billing": "./src/billing/index.ts"` to `exports` in `packages/core/package.json` and `export * from "./billing";` in `packages/core/src/index.ts`.

---

### Step 4: Build the Core Billing Module (`packages/core/src/billing/`)

Create four focused files inside `packages/core/src/billing/`:

1. **`products.ts` — Product ID ↔ Plan Mapping**
   - `planFromDodoProductId(productId: string): "pro" | "team"` — matches `process.env.DODO_PRO_PRODUCT_ID` and `process.env.DODO_TEAM_PRODUCT_ID`; throws an explicit error on unknown product IDs so misconfigured dashboard IDs fail loudly instead of silently downgrading a customer.
   - `dodoProductIdForPlan(plan: "pro" | "team"): string` — reverse lookup used by checkout and `changePlan`.

2. **`queries.ts` — Tenant-Scoped Subscription Queries**
   - `getWorkspaceSubscription(orgId: string)` — runs inside `withOrgContext(orgId, ...)` and returns the workspace's `workspace_subscriptions` row (or `null` if never subscribed).
   - `resolveOrgIdByDodoCustomer(dodoCustomerId: string)` — fallback lookup setting `app.current_dodo_customer_id` inside a read transaction when `payload.data.metadata?.orgId` is absent.
   - `saveWorkspaceDodoCustomer(orgId: string, dodoCustomerId: string)` — upserts `dodoCustomerId` so subsequent checkouts reuse the same Dodo customer profile.

3. **`webhooks.ts` — `applyDodoWebhookEvent` Transaction**
   - Accepts `{ webhookId, eventType, eventTimestamp, orgId, subscription }`.
   - Steps inside the transaction:
     1. **Deduplicate:** `INSERT INTO billing_webhook_events ... ON CONFLICT (webhook_id) DO NOTHING RETURNING webhook_id`. If nothing is returned, return `{ duplicate: true }` immediately.
     2. **Enter RLS context & lock workspace:** Inside `withOrgContext(orgId, ...)` (or set `app.current_org_id` on the same transaction), call `lockOrgPlan(tx, orgId)` (`SELECT plan FROM orgs WHERE id = $1 FOR NO KEY UPDATE`) so concurrent webhooks and concurrent investigation limit checks serialize cleanly.
     3. **Guard against out-of-order delivery:** Read existing `workspace_subscriptions.lastWebhookAt`. If `existing?.lastWebhookAt && eventTimestamp < existing.lastWebhookAt`, keep the `billing_webhook_events` row recorded and skip mutating `workspace_subscriptions` / `orgs.plan`.
     4. **Apply state transition:** Upsert `workspace_subscriptions` and update `orgs.plan` according to the Section 3.2 table.

4. **Update `packages/core/src/usage/period.ts` & `planUsage.ts`**
   - In `planUsage.ts`, read `workspace_subscriptions` inside the existing `withOrgContext` transaction.
   - If the workspace has a paid subscription whose `currentPeriodStart` and `currentPeriodEnd` cover `now` (`status` in `["active", "on_hold", "cancelled"]`), pass `{ start: sub.currentPeriodStart, end: sub.currentPeriodEnd }` to `countInvestigations` and set `resetsAt = sub.currentPeriodEnd.toISOString()`; otherwise fall back to `currentPeriod()` (UTC calendar month for `free`).
   - Return non-sensitive billing status in `GET /api/usage`:
     ```json
     {
       "plan": "pro",
       "resetsAt": "2027-01-23T10:15:00.000Z",
       "subscription": {
         "status": "active",
         "cancelAtPeriodEnd": false,
         "currentPeriodEnd": "2027-01-23T10:15:00.000Z",
         "hasPortal": true
       },
       "investigations": { "used": 12, "limit": 100 },
       "monitoredServices": { "used": 4, "limit": 10 },
       "services": { "used": 6, "limit": 20 },
       "documents": { "used": 8, "limit": 50 }
     }
     ```

---

### Step 5: Add Webhook & Admin Billing Endpoints (`apps/api`)

1. **`apps/api/src/config/dodo.ts`**
   - Initialize the `DodoPayments` SDK client with `bearerToken: process.env.DODO_PAYMENTS_API_KEY`, `webhookKey: process.env.DODO_PAYMENTS_WEBHOOK_KEY`, and `environment: process.env.DODO_PAYMENTS_ENVIRONMENT === "live_mode" ? "live_mode" : "test_mode"`.

2. **Mount the Raw-Body Webhook Route BEFORE `express.json()` (`apps/api/src/index.ts`)**
   - Signature verification fails if `express.json()` parses and re-serializes the body first. Place the webhook mount right next to Better Auth in `apps/api/src/index.ts`:
     ```ts
     // Mount Better Auth and Dodo webhooks BEFORE express.json() so raw bodies stay intact
     app.all("/api/auth/*splat", toNodeHandler(auth));
     app.use("/api/webhooks/dodo", dodoWebhookRouter);

     app.use(express.json({ limit: "2mb" }));
     ```
   - Inside `dodo-webhook.controller.ts`:
     - Call `dodo.webhooks.unwrap(req.body.toString("utf8"), { headers: { "webhook-id": ..., "webhook-signature": ..., "webhook-timestamp": ... } })`.
     - Return `400` if signature verification throws.
     - Resolve `orgId` from `event.data.metadata?.orgId` (falling back to `resolveOrgIdByDodoCustomer(event.data.customer.customer_id)`).
     - Call `applyDodoWebhookEvent(...)` and return `200 { received: true }`.

3. **Mount Admin Billing Routes (`apps/api/src/routes/billing.ts`)**
   - Protect every route with `router.use(requireAuth, requireRole("admin"))` and mount at `apiRouter.use("/billing", billingRouter)` in `apps/api/src/routes/index.ts`:
     - **`POST /api/billing/checkout`** (`body: { plan: "pro" | "team" }`):
       - Reject with `400` unless `orgs.plan` is `free`. Create the workspace's Dodo customer on its first checkout (`customers.create`, saved by `saveDodoCustomer`) and reuse it after. Then reject with `400` if `subscriptions.list({ customer_id, statuses: ["active", "past_due", "on_hold", "paused"] })` finds one, because the plan stays `free` until the webhook lands, so the plan alone can't prevent paying twice.
       - Create checkout session with `product_cart: [{ product_id: dodoProductIdForPlan(plan), quantity: 1 }]`, `customer: existing?.dodoCustomerId ? { customer_id: existing.dodoCustomerId } : { email: req.auth.email, name: req.auth.orgName }`, `metadata: { orgId: req.auth.orgId, targetPlan: plan }`, and `return_url: "${webOrigin}/dashboard?view=settings&billing=returning"`.
       - Return `{ url: session.checkout_url }`.
     - **`POST /api/billing/change-plan`** (`body: { plan: "pro" | "team" }`):
       - Require an active `dodoSubscriptionId` on `workspace_subscriptions`.
       - Call `dodo.subscriptions.changePlan(dodoSubscriptionId, { product_id: dodoProductIdForPlan(plan), quantity: 1, effective_at: "next_billing_date", proration_billing_mode: "full_immediately", on_payment_failure: "prevent_change" })`. Nothing is charged now: the new plan's payment replaces the next renewal (`apps/web/lib/pricing.ts`: "Changes take effect at the next billing date").
       - Return `200 { ok: true }` (webhook `subscription.plan_changed` updates `orgs.plan`).
     - **`POST /api/billing/portal`**:
       - Require `dodoCustomerId` on `workspace_subscriptions`.
       - Call `dodo.customers.customerPortal.create(dodoCustomerId, { send_email: false })`.
       - Return `{ url: portal.link }`.

---

### Step 6: Wire Up the Next.js Frontend (`apps/web`)

1. **`apps/web/lib/api.ts`**
   - Extend `PlanUsage` type with `subscription?: { status: string; cancelAtPeriodEnd: boolean; currentPeriodEnd: string | null; hasPortal: boolean }`.
   - Add `createBillingCheckout(plan: "pro" | "team")`, `changeBillingPlan(plan: "pro" | "team")`, and `createBillingPortalSession()`.

2. **`apps/web/components/PlanUsagePanel.tsx` & `SettingsView.tsx`**
   - Pass `role={user.role}` from `SettingsView` into `PlanUsagePanel`.
   - **If `subscription?.status === "past_due"`:** Render a warning `Notice` (*"Your last renewal payment failed. Dodo is retrying it, and the plan stays active meanwhile."*).
   - **If `subscription?.status === "on_hold"`:** Render a warning `Notice` (*"Your renewal payment failed, so this workspace is back on the Free plan."*) with an **Update payment method** button opening the Customer Portal, in place of the Upgrade buttons.
   - **If `subscription?.cancelAtPeriodEnd`:** Show a subtle badge next to the plan name (*"Cancels on \<date\>"*).
   - **For `role === "admin"`:**
     - On `free`: Show **Upgrade to Pro ($29/mo)** and **Upgrade to Team ($99/mo)** buttons → redirect `window.location.href = url` from `POST /api/billing/checkout`.
     - On `pro` or `team`: Show **Switch to Team / Pro** (`POST /api/billing/change-plan`) and **Manage billing & invoices** (`POST /api/billing/portal`).
   - **For non-admins (`viewer`, `responder`, `lead`):** Hide billing mutation buttons and show *"Ask a workspace admin to change plans or manage billing."*
   - **Checkout Return Polling:** When `useSearchParams()` has `billing=returning`, show a *"Confirming your subscription…"* banner and poll `getUsage()` every 2 seconds (up to 15 seconds) until `usage.plan !== "free"`, then clear the query param.

3. **`apps/web/components/pricing/PricingCards.tsx`**
   - Point plan CTAs to `/signup?plan=${plan.id}` (or if signed in, `/dashboard?view=settings&upgrade=${plan.id}`) so clicking "Get started with Pro" carries the upgrade intent cleanly into the workspace.

---

### Step 7: Local Webhook Testing

1. Start Postgres, Redis, `@viggilan/api` (port `4000`), and `@viggilan/web` (port `3000`).
2. Expose port `4000` with a tunnel (`cloudflared tunnel --url http://localhost:4000` or `ngrok http 4000`).
3. Register `https://<tunnel-host>/api/webhooks/dodo` in Dodo Dashboard (**Test Mode**).
4. Complete a test checkout from **Settings → Plan & usage**, verify:
   - `POST /api/webhooks/dodo` logs `200`,
   - `billing_webhook_events` records the `msg_...` ID,
   - `workspace_subscriptions` has `status = 'active'`,
   - `orgs.plan` flips from `free` to `pro`,
   - Replaying the same webhook from the Dodo dashboard returns `200` with `{ duplicate: true }` and performs zero writes.

---

## 5. Edge Cases & Failure Matrix

| Scenario | Expected Behavior |
| :--- | :--- |
| **Dodo retries the exact same webhook** | `billing_webhook_events` primary key (`webhook_id`) catches the duplicate; API returns `200` immediately with no state change. |
| **Out-of-order webhook delivery** (`subscription.active` arrives after `subscription.plan_changed`) | `eventTimestamp < workspace_subscriptions.lastWebhookAt` ignores the stale state mutation while still recording `webhook_id`. |
| **Invalid or missing `webhook-signature`** | `dodo.webhooks.unwrap()` throws; endpoint returns `400` without touching the database. |
| **`express.json()` accidentally runs before webhook router** | Signature check would fail on whitespace differences — prevented by mounting `/api/webhooks/dodo` above `app.use(express.json())` in `apps/api/src/index.ts`. |
| **User returns to `/dashboard?billing=returning` before webhook arrives** | `orgs.plan` is still `free` briefly; `PlanUsagePanel` polls `GET /api/usage` every 2s until the webhook commits. |
| **Admin clicks Upgrade twice or already has an active subscription** | `POST /api/billing/checkout` checks `workspace_subscriptions.status` and returns `409`, preventing duplicate subscriptions for one workspace. |
| **Non-admin (`viewer`/`responder`/`lead`) calls `/api/billing/*`** | Rejected with `403 Forbidden: requires role admin` by `requireRole("admin")`. |
| **Subscription expires while monitoring 10 services** | `orgs.plan` reverts to `free`. Existing services remain intact and editable (`monitoring.ts`), while adding new services/investigations above Free limits returns `402`. |

---

## 6. Acceptance Criteria

- [x] `workspace_subscriptions` and `billing_webhook_events` Drizzle schema defined in `packages/core/src/db/schema/billing.ts`.
- [x] Migration `0014_red_junta.sql` creates both tables (idempotently) and enables + forces RLS (`org_isolation`) on `workspace_subscriptions`.
- [ ] `POST /api/webhooks/dodo` verifies Standard Webhooks HMAC signatures against the raw request body and rejects tampered payloads with `400`.
- [ ] Replaying an already-processed webhook event is idempotent and returns `200`.
- [ ] Completing a `pro` test checkout flips `orgs.plan` to `pro` via webhook without manual SQL.
- [ ] Switching `pro` ↔ `team` uses `subscriptions.changePlan` (no second subscription created) and updates `orgs.plan` on `subscription.plan_changed`.
- [ ] Cancelling in the Customer Portal sets `cancel_at_period_end = true` while preserving paid limits until `subscription.expired` reverts `orgs.plan` to `free`.
- [ ] Non-admin workspace members can view plan usage in Settings but receive `403` on all `/api/billing/*` endpoints.
