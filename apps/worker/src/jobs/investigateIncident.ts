import { randomUUID } from "node:crypto";
import {
  addIncidentEvent,
  appendConversationMessage,
  checkInvestigationAllowed,
  getIncidentById,
  listOpsServices,
  PlanLimitError,
  type Incident,
} from "@viggilan/core";
import { runInvestigation } from "@viggilan/graphs";
import type { InvestigateJobData } from "../queues/types";

/** Investigates an automatic incident and saves the answer in its chat (Spec 14, section 2.7). */
export async function investigateIncident({ orgId, incidentId, prompt }: InvestigateJobData) {
  const incident = await getIncidentById(orgId, incidentId);
  if (!incident?.conversationId) return; // deleted since it was queued

  try {
    // Checked before anything is written, so an incident over the plan's limit gets no AI call.
    await checkInvestigationAllowed(orgId, incident.id);
    await addIncidentEvent(incident, "investigation_started");

    // Without a service, the agent gets every service's name so it can pick a real one.
    const serviceName = incident.serviceName ?? undefined;
    const knownServices = serviceName ? [] : (await listOpsServices(orgId)).map((s) => s.name);

    await runInvestigation({
      incident,
      threadId: `inc-${randomUUID()}`, // each run gets its own LangGraph thread, so a retry starts clean
      conversationId: incident.conversationId,
      query: prompt,
      serviceName,
      knownServices,
    });
  } catch (error) {
    if (!(error instanceof PlanLimitError)) throw error;
    // Finishing normally, so BullMQ doesn't retry: a retry would be refused the same way.
    return skipInvestigation(incident, incident.conversationId, error.message);
  }

  await addIncidentEvent(incident, "investigation_finished");
}

/** The plan is used up: the incident stays open and monitored, and its chat says why Viggilan didn't investigate. */
async function skipInvestigation(incident: Incident, conversationId: string, reason: string) {
  console.log(`[Investigate] Skipped incident ${incident.id}: ${reason}`);
  await addIncidentEvent(incident, "investigation_skipped", { reason });
  await appendConversationMessage({
    orgId: incident.orgId,
    conversationId,
    role: "assistant",
    mode: "incident",
    content: `Viggilan opened this incident but didn't investigate it. ${reason}`,
  });
}
