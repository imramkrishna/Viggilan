import type { Request, Response } from "express";
import {
  createOrgIntegration,
  deleteOpsService,
  deleteOrgIntegration,
  fetchGitHubDeploysForOrg,
  getRecentDeploys,
  INTEGRATION_PROVIDERS,
  InvalidInputError,
  listOpsServices,
  listOrgIntegrations,
  LOG_LEVELS,
  parsePlatformTarget,
  queryServiceLogs,
  testIntegrationConnection,
  testServiceConnection,
  updateOrgIntegration,
  upsertOpsService,
  type IntegrationProvider,
  type LogLevel,
} from "@viggilan/core";
import { queueDocsSync, syncMonitoring } from "@viggilan/worker/queue";
import { sendError } from "./sendError";

// GET /api/ops/services — List all registered services for the active org
export async function listServicesController(req: Request, res: Response) {
  try {
    const { orgId } = req.auth!;
    const services = await listOpsServices(orgId);
    res.json({ services });
  } catch (error) {
    console.error(`Error listing services for org ${req.auth?.orgId}:`, error);
    sendError(res, error, "Failed to fetch services");
  }
}

// POST /api/ops/services — Create or update a service and where its logs live (GCP, Vercel, Render, Lambda, Cloudflare or a VPS)
export async function upsertServiceController(req: Request, res: Response) {
  try {
    const { orgId } = req.auth!;
    const body = req.body as {
      name?: string;
      integrationId?: string | null;
      tier?: number;
      owner?: string;
      slackChannel?: string;
      repoUrl?: string;
      githubBranch?: string;
      platform?: string;
      platformConfig?: Record<string, unknown>;
      monitoringEnabled?: boolean;
    };
    if (!body.name?.trim()) {
      throw new InvalidInputError("Service name is required.");
    }

    console.log(
      `Saving service "${body.name}" (platform=${body.platform ?? "default"}, monitoring=${body.monitoringEnabled === true}) for org ${orgId}`
    );
    const service = await upsertOpsService({
      orgId,
      name: body.name,
      integrationId: body.integrationId || null,
      tier: body.tier,
      owner: body.owner,
      slackChannel: body.slackChannel,
      repoUrl: body.repoUrl,
      githubBranch: body.githubBranch,
      platformConfig: parsePlatformTarget(body.platform, body.platformConfig),
      monitoringEnabled: body.monitoringEnabled === true,
    });
    await syncMonitoring(orgId);
    await queueDocsSync(orgId, service.id); // indexes the repo's docs now, or removes them if the repo was removed
    console.log(
      `Saved service ${service.id} ("${service.name}") for org ${orgId}, synced monitoring and queued docs sync`
    );
    res.status(201).json({ service });
  } catch (error) {
    console.error(`Error saving service for org ${req.auth?.orgId}:`, error);
    sendError(res, error, "Failed to save service");
  }
}

// DELETE /api/ops/services/:id — Delete a service (admin/lead only). Its incidents are kept.
export async function deleteServiceController(req: Request, res: Response) {
  try {
    const { orgId } = req.auth!;
    const id = String(req.params.id ?? "").trim();
    if (!id) {
      throw new InvalidInputError("Service ID is required.");
    }

    console.log(`Deleting service ${id} for org ${orgId}`);
    const deleted = await deleteOpsService(orgId, id);
    if (!deleted) {
      console.warn(`Service ${id} not found for org ${orgId}`);
      res.status(404).json({ error: "Service not found." });
      return;
    }
    await syncMonitoring(orgId); // it may have been the org's last monitored service
    console.log(`Deleted service ${id} for org ${orgId} and synced monitoring`);
    res.json({ deleted: true, id });
  } catch (error) {
    console.error(`Error deleting service ${req.params.id} for org ${req.auth?.orgId}:`, error);
    sendError(res, error, "Failed to delete service");
  }
}

// POST /api/ops/services/test-logs — "Test connection" in the Add service dialog
export async function testServiceLogsController(req: Request, res: Response) {
  try {
    const { orgId } = req.auth!;
    const { platform, platformConfig, integrationId } = req.body as {
      platform?: string;
      platformConfig?: Record<string, unknown>;
      integrationId?: string | null;
    };
    const target = parsePlatformTarget(platform, platformConfig);
    console.log(
      `Testing ${target.platform} service logs connection for org ${orgId} (integration=${integrationId || "default"})…`
    );
    const result = await testServiceConnection(orgId, integrationId || null, target);
    console.log(`Service logs test result for org ${orgId}:`, result);
    res.json(result);
  } catch (error) {
    console.error(`Error testing service logs for org ${req.auth?.orgId}:`, error);
    sendError(res, error, "Connection test failed");
  }
}

// GET /api/ops/logs?service=&startTime=&endTime=&level=&keyword=&limit=
// Without startTime, returns the last 5 minutes (live tail).
export async function getLogsController(req: Request, res: Response) {
  try {
    const { orgId } = req.auth!;
    const query = req.query as Record<string, string | undefined>;
    if (!query.service?.trim()) {
      throw new InvalidInputError("Query parameter 'service' is required.");
    }
    if (query.level && !LOG_LEVELS.includes(query.level as LogLevel)) {
      throw new InvalidInputError(`level must be one of: ${LOG_LEVELS.join(", ")}.`);
    }

    console.log(
      `Querying logs for service "${query.service}" in org ${orgId} (level=${query.level ?? "all"})`
    );
    const logs = await queryServiceLogs({
      orgId,
      service: query.service,
      start: query.startTime ? new Date(query.startTime) : undefined,
      end: query.endTime ? new Date(query.endTime) : undefined,
      level: query.level as LogLevel | undefined,
      keyword: query.keyword,
      limit: query.limit ? Number(query.limit) : undefined,
    });
    res.json({ logs });
  } catch (error) {
    console.error(
      `Error fetching logs for service "${req.query.service}" in org ${req.auth?.orgId}:`,
      error
    );
    sendError(res, error, "Failed to fetch logs");
  }
}

// GET /api/ops/integrations — List the org's connections (keys and tokens are never returned)
export async function listIntegrationsController(req: Request, res: Response) {
  try {
    const { orgId } = req.auth!;
    const integrations = await listOrgIntegrations(orgId);
    res.json({ integrations });
  } catch (error) {
    console.error(`Error listing integrations for org ${req.auth?.orgId}:`, error);
    sendError(res, error, "Failed to fetch integrations");
  }
}

/** The public fields and secret from a create/update body. Older clients send the named fields. */
function readConnectionBody(body: {
  projectId?: string;
  config?: Record<string, unknown>;
  secret?: string;
  serviceAccountKey?: string;
  accessToken?: string;
}) {
  return {
    config: { ...(body.projectId ? { projectId: body.projectId } : {}), ...(body.config ?? {}) },
    secret: body.secret ?? body.serviceAccountKey ?? body.accessToken ?? "",
  };
}

// POST /api/ops/integrations — Save a connection (admin/lead only), then test it.
// Body: { provider?: "gcp" | "vercel" | "render" | "aws" | "cloudflare" | "ssh", name,
//         config: { …public fields }, secret } (projectId / serviceAccountKey / accessToken
//         are still accepted for GCP, Vercel and Render)
export async function createIntegrationController(req: Request, res: Response) {
  try {
    const { orgId, userId } = req.auth!;
    const body = req.body as {
      provider?: string;
      name?: string;
      projectId?: string;
      config?: Record<string, unknown>;
      secret?: string;
      serviceAccountKey?: string;
      accessToken?: string;
    };
    if (body.provider && !INTEGRATION_PROVIDERS.includes(body.provider as IntegrationProvider)) {
      throw new InvalidInputError(`Provider must be one of: ${INTEGRATION_PROVIDERS.join(", ")}.`);
    }
    const provider = (body.provider ?? "gcp") as IntegrationProvider;
    const { config, secret } = readConnectionBody(body);
    if (!body.name?.trim() || !secret.trim()) {
      throw new InvalidInputError("A name and the credentials are required.");
    }
    console.log(`Creating ${provider} integration for org ${orgId} with name "${body.name}"`);
    const created = await createOrgIntegration({
      orgId,
      createdBy: userId,
      provider,
      name: body.name,
      config,
      secret,
    });
    console.log(`Created integration ${created.id} for org ${orgId}, testing connection…`);
    const { result, integration } = await testIntegrationConnection(orgId, created.id);
    console.log(`Test result for integration ${created.id}:`, result);
    res.status(201).json({ integration: integration ?? created, testResult: result });
  } catch (error) {
    console.error(`Error creating integration for org ${req.auth?.orgId}:`, error);
    sendError(res, error, "Failed to save the connection");
  }
}

// PATCH /api/ops/integrations/:id — Rename a connection, change its public fields, or replace
// its secret (admin/lead only), then re-test it. Blank fields are kept as they are.
export async function updateIntegrationController(req: Request, res: Response) {
  try {
    const { orgId } = req.auth!;
    const id = String(req.params.id ?? "").trim();
    if (!id) {
      throw new InvalidInputError("Integration ID is required.");
    }
    const body = req.body as {
      name?: string;
      projectId?: string;
      config?: Record<string, unknown>;
      secret?: string;
      serviceAccountKey?: string;
      accessToken?: string;
    };
    const { config, secret } = readConnectionBody(body);

    console.log(`Updating integration ${id} for org ${orgId}`);
    const updated = await updateOrgIntegration({
      orgId,
      integrationId: id,
      name: body.name,
      config,
      secret,
    });
    if (!updated) {
      console.warn(`Integration ${id} not found for org ${orgId}`);
      res.status(404).json({ error: "Integration not found." });
      return;
    }
    console.log(`Updated integration ${id} for org ${orgId}, testing connection…`);
    const { result, integration } = await testIntegrationConnection(orgId, id);
    console.log(`Test result for integration ${id}:`, result);
    res.json({ integration: integration ?? updated, testResult: result });
  } catch (error) {
    console.error(`Error updating integration for org ${req.auth?.orgId}:`, error);
    sendError(res, error, "Failed to update the connection");
  }
}

// POST /api/ops/integrations/:id/test — Re-check a connection and update its status
export async function testIntegrationController(req: Request, res: Response) {
  try {
    const { orgId } = req.auth!;
    const id = String(req.params.id ?? "").trim();
    if (!id) {
      throw new InvalidInputError("Integration ID is required.");
    }
    console.log(`Testing integration ${id} for org ${orgId}…`);
    const outcome = await testIntegrationConnection(orgId, id);
    console.log(`Test result for integration ${id}:`, outcome.result);
    res.json(outcome);
  } catch (error) {
    console.error(`Error testing integration ${req.params.id} for org ${req.auth?.orgId}:`, error);
    sendError(res, error, "Failed to test integration");
  }
}

// DELETE /api/ops/integrations/:id — Delete a connection (admin/lead only)
export async function deleteIntegrationController(req: Request, res: Response) {
  try {
    const { orgId } = req.auth!;
    const id = String(req.params.id ?? "").trim();
    if (!id) {
      throw new InvalidInputError("Integration ID is required.");
    }

    console.log(`Deleting integration ${id} for org ${orgId}`);
    const deleted = await deleteOrgIntegration(orgId, id);
    if (!deleted) {
      console.warn(`Integration ${id} not found for org ${orgId}`);
      res.status(404).json({ error: "Integration not found." });
      return;
    }
    console.log(`Deleted integration ${id} for org ${orgId}`);
    res.json({ deleted: true, id });
  } catch (error) {
    console.error(`Error deleting integration ${req.params.id} for org ${req.auth?.orgId}:`, error);
    sendError(res, error, "Failed to delete integration");
  }
}

// GET /api/ops/deploys — List recent deploys
export async function listDeploysController(req: Request, res: Response) {
  try {
    const { orgId } = req.auth!;
    const service = req.query.service as string | undefined;

    const [dbDeploys, ghDeploys] = await Promise.all([
      getRecentDeploys(orgId, service, 15),
      fetchGitHubDeploysForOrg(orgId, service, 10),
    ]);

    res.json({ deploys: [...ghDeploys, ...dbDeploys] });
  } catch (error) {
    console.error(`Error fetching deploys for org ${req.auth?.orgId}:`, error);
    sendError(res, error, "Failed to fetch deploys");
  }
}
