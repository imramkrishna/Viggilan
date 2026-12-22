/**
 * Plan limits against a real database (Spec 15, section 7). These need the local test database
 * from vitest.config.ts, migrated and reached as a role without superuser rights (superusers skip
 * row-level security). Without it they're skipped, and they never run against any other database.
 */
import { randomUUID } from "node:crypto";
import { and, eq, inArray, sql } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import {
  db,
  investigationRuns,
  llmUsage,
  orgIntegrations,
  orgs,
  pool,
  withOrgContext,
  type PlanName,
} from "../../src/db";
import { PlanLimitError } from "../../src/errors";
import { createIncident } from "../../src/incidents/queries";
import { saveDocument } from "../../src/runbooks/queries";
import { upsertOpsService } from "../../src/services/queries";
import {
  checkInvestigationAllowed,
  currentPeriod,
  finishInvestigationRun,
  getPlanUsage,
  recordLlmUsage,
  startInvestigationRun,
} from "../../src/usage";

const onTestDatabase =
  new URL(process.env.DATABASE_URL ?? "postgresql://localhost/none").pathname === "/viggilan_test";
const dbReady =
  onTestDatabase &&
  (await db.execute(sql`select 1 from investigation_runs limit 0`).then(
    () => true,
    () => false
  ));
if (!dbReady) {
  console.warn("Skipping the plan-limit database tests: no migrated viggilan_test database.");
}

const createdOrgs: string[] = [];

afterAll(async () => {
  // Deleting the orgs removes everything the tests made in them.
  if (dbReady && createdOrgs.length > 0) await db.delete(orgs).where(inArray(orgs.id, createdOrgs));
  await pool.end();
});

async function newOrg(plan: PlanName) {
  const [org] = await db.insert(orgs).values({ name: "Usage test", plan }).returning({ id: orgs.id });
  createdOrgs.push(org!.id);
  return org!.id;
}

const newThreadId = () => `inc-${randomUUID()}`;

async function newIncident(orgId: string) {
  const incident = await createIncident({
    orgId,
    threadId: newThreadId(),
    title: "checkout-api returns 502s",
    severity: "SEV-2",
    serviceId: null,
  });
  return incident.id;
}

/** Starts a run on the incident and returns its thread. */
async function startRun(orgId: string, incidentId: string) {
  const threadId = newThreadId();
  await startInvestigationRun({ orgId, incidentId, threadId });
  return threadId;
}

async function runOf(orgId: string, threadId: string) {
  const [run] = await withOrgContext(orgId, (tx) =>
    tx
      .select()
      .from(investigationRuns)
      .where(and(eq(investigationRuns.orgId, orgId), eq(investigationRuns.threadId, threadId)))
  );
  return run;
}

/** Takes the workspace's row lock, as a starting run does, and returns a function that releases it. */
async function holdOrgLock(orgId: string) {
  const client = await pool.connect();
  await client.query("begin");
  await client.query("select 1 from orgs where id = $1 for no key update", [orgId]);
  return async () => {
    await client.query("commit");
    client.release();
  };
}

/** Uses up this many of the workspace's investigations, one new incident each. */
async function useInvestigations(orgId: string, count: number) {
  for (let i = 0; i < count; i++) await startRun(orgId, await newIncident(orgId));
}

describe.skipIf(!dbReady)("counting investigations", () => {
  it("counts an incident's first run, not its follow-ups", async () => {
    const orgId = await newOrg("free");
    const incidentId = await newIncident(orgId);
    const first = await startRun(orgId, incidentId);
    await finishInvestigationRun(orgId, first, "succeeded");
    const followUp = await startRun(orgId, incidentId);

    expect(await runOf(orgId, first)).toMatchObject({ counted: true, status: "succeeded" });
    expect(await runOf(orgId, followUp)).toMatchObject({ counted: false, status: "running" });
    expect((await getPlanUsage(orgId)).investigations).toEqual({ used: 1, limit: 10 });
  });

  it("stops counting a failed run, so the incident counts with its next run", async () => {
    const orgId = await newOrg("free");
    const incidentId = await newIncident(orgId);
    const failed = await startRun(orgId, incidentId);
    await finishInvestigationRun(orgId, failed, "failed");
    const retry = await startRun(orgId, incidentId);

    expect(await runOf(orgId, failed)).toMatchObject({ counted: false, status: "failed" });
    expect(await runOf(orgId, retry)).toMatchObject({ counted: true });
  });

  it("only counts runs that started this month", async () => {
    const orgId = await newOrg("free");
    const incidentId = await newIncident(orgId);
    const lastMonth = new Date(currentPeriod().start.getTime() - 60_000);
    await withOrgContext(orgId, (tx) =>
      tx.insert(investigationRuns).values({
        orgId,
        incidentId,
        threadId: newThreadId(),
        status: "succeeded",
        counted: true,
        startedAt: lastMonth,
      })
    );

    expect((await getPlanUsage(orgId)).investigations.used).toBe(0);
    // A follow-up this month on an incident counted last month doesn't count again.
    expect(await runOf(orgId, await startRun(orgId, incidentId))).toMatchObject({ counted: false });
  });
});

describe.skipIf(!dbReady)("investigation limits", () => {
  it("refuses an incident's 11th run", async () => {
    const orgId = await newOrg("team");
    const incidentId = await newIncident(orgId);
    for (let i = 0; i < 10; i++) await startRun(orgId, incidentId);

    await expect(startRun(orgId, incidentId)).rejects.toThrow(
      "This incident has used its 10 AI runs. Start a new evaluation to continue."
    );
    await expect(checkInvestigationAllowed(orgId, incidentId)).rejects.toBeInstanceOf(PlanLimitError);
  });

  it("refuses a Free workspace's 11th investigation, but not a follow-up on a counted incident", async () => {
    const orgId = await newOrg("free");
    const counted = await newIncident(orgId);
    await startRun(orgId, counted);
    await useInvestigations(orgId, 9);

    await expect(checkInvestigationAllowed(orgId, null)).rejects.toThrow(
      /^This workspace has used all 10 investigations for [A-Z][a-z]+\. The count resets on 1 [A-Z][a-z]+ \(UTC\)\.$/
    );
    await expect(startRun(orgId, await newIncident(orgId))).rejects.toBeInstanceOf(PlanLimitError);

    await expect(checkInvestigationAllowed(orgId, counted)).resolves.toBeUndefined();
    expect(await runOf(orgId, await startRun(orgId, counted))).toMatchObject({ counted: false });
  });

  it("lets only one of two simultaneous runs take the last investigation", async () => {
    const orgId = await newOrg("free");
    await useInvestigations(orgId, 9);
    const incidents = [await newIncident(orgId), await newIncident(orgId)];

    // Both runs start while a third holds the workspace's lock, so both are in flight at once.
    const release = await holdOrgLock(orgId);
    const attempts = Promise.allSettled(incidents.map((id) => startRun(orgId, id)));
    await new Promise((resolve) => setTimeout(resolve, 200));
    await release();
    const results = await attempts;

    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    const refused = results.find((result) => result.status === "rejected");
    expect(refused?.reason).toBeInstanceOf(PlanLimitError);
    expect((await getPlanUsage(orgId)).investigations).toEqual({ used: 10, limit: 10 });
  });
});

describe.skipIf(!dbReady)("monitored services limit", () => {
  async function saveService(orgId: string, name: string, monitoringEnabled: boolean) {
    return upsertOpsService({
      orgId,
      integrationId: null,
      name,
      platformConfig: { platform: "cloud_run", projectId: "acme-prod", serviceName: name },
      monitoringEnabled,
    });
  }

  it("lets a Free workspace monitor 1 service, and keep editing it", async () => {
    const orgId = await newOrg("free");
    // Monitoring needs a log connection; the default GCP one is used.
    await withOrgContext(orgId, (tx) =>
      tx.insert(orgIntegrations).values({
        orgId,
        provider: "gcp",
        name: "Production",
        authMethod: "service_account_json",
        publicConfig: { projectId: "acme-prod" },
      })
    );
    await saveService(orgId, "checkout-api", true);
    await saveService(orgId, "payments-api", false);

    await expect(saveService(orgId, "payments-api", true)).rejects.toThrow(
      "The Free plan monitors 1 service. Turn off monitoring for another service first."
    );
    await expect(saveService(orgId, "checkout-api", true)).resolves.toMatchObject({ monitoringEnabled: true });
    expect((await getPlanUsage(orgId)).monitoredServices).toEqual({ used: 1, limit: 1 });
  });

  it("caps total registered services and uploaded documents on the Free plan", async () => {
    const orgId = await newOrg("free");
    await saveService(orgId, "svc-1", false);
    await saveService(orgId, "svc-2", false);
    await saveService(orgId, "svc-3", false);

    await expect(saveService(orgId, "svc-4", false)).rejects.toBeInstanceOf(PlanLimitError);
    // Updating an existing service still works at the cap.
    await expect(saveService(orgId, "svc-3", false)).resolves.toMatchObject({ name: "svc-3" });
    expect((await getPlanUsage(orgId)).services).toEqual({ used: 3, limit: 3 });

    for (let i = 0; i < 5; i++) {
      await saveDocument({
        orgId,
        userId: null as unknown as string,
        name: `runbook-${i}.pdf`,
        mimeType: "application/pdf",
        size: 1024,
        storageKey: `runbook-${i}.pdf`,
        contentHash: `${orgId.slice(0, 8)}-hash-${i}`,
      });
    }
    await expect(
      saveDocument({
        orgId,
        userId: null as unknown as string,
        name: "runbook-overflow.pdf",
        mimeType: "application/pdf",
        size: 1024,
        storageKey: "runbook-overflow.pdf",
        contentHash: `${orgId.slice(0, 8)}-hash-overflow`,
      })
    ).rejects.toBeInstanceOf(PlanLimitError);
    expect((await getPlanUsage(orgId)).documents).toEqual({ used: 5, limit: 5 });
  });
});

describe.skipIf(!dbReady)("tenant isolation", () => {
  it("keeps one workspace's runs and AI calls from another", async () => {
    const orgA = await newOrg("team");
    const orgB = await newOrg("team");
    const threadId = await startRun(orgA, await newIncident(orgA));
    await recordLlmUsage({
      orgId: orgA,
      threadId,
      purpose: "agent",
      model: "google/gemini-2.5-flash-lite",
      inputTokens: 1200,
      outputTokens: 80,
      costUsd: 0.000152,
    });

    const seenByB = await withOrgContext(orgB, async (tx) => ({
      runs: await tx.select().from(investigationRuns),
      calls: await tx.select().from(llmUsage),
    }));
    expect(seenByB).toEqual({ runs: [], calls: [] });

    const writeAsB = await withOrgContext(orgB, (tx) =>
      tx.insert(llmUsage).values({ orgId: orgA, purpose: "agent", model: "x", inputTokens: 1, outputTokens: 1 })
    ).catch((error: Error) => error);
    expect(String((writeAsB as Error).cause ?? writeAsB)).toMatch(/row-level security/);

    const seenByA = await withOrgContext(orgA, (tx) => tx.select().from(llmUsage));
    expect(seenByA).toMatchObject([{ threadId, costUsd: 0.000152 }]);
  });
});
