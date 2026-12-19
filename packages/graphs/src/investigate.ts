import {
  appendConversationMessage,
  finishInvestigationRun,
  startInvestigationRun,
  updateIncidentStatus,
  type Incident,
} from "@viggilan/core";
import { getViggilanGraph } from "./graph";

const FALLBACK_ANSWER =
  "Evaluation completed. Review the ranked root-cause hypotheses and suggested fixes below.";

type InvestigationParams = {
  incident: Pick<Incident, "id" | "orgId" | "severity" | "status">;
  threadId: string;
  conversationId: string;
  query: string;
  /** The service to investigate; without one, `knownServices` lets the agent pick a real name. */
  serviceName?: string;
  knownServices: string[];
};

/**
 * Runs the investigation graph for an incident and saves its answer to the incident's chat.
 * A new incident then moves from investigating to monitoring; follow-ups keep their status.
 * Used by `POST /api/incidents` and by the worker's automatic investigations, so neither can
 * skip the count: the run is recorded first, and throws `PlanLimitError` when the plan is used up.
 */
export async function runInvestigation(params: InvestigationParams) {
  const { incident, threadId } = params;
  await startInvestigationRun({ orgId: incident.orgId, incidentId: incident.id, threadId });

  let result: Awaited<ReturnType<typeof investigate>>;
  try {
    result = await investigate(params);
  } catch (error) {
    await finishRun(incident.orgId, threadId, "failed"); // a failed run doesn't count
    throw error;
  }
  await finishRun(incident.orgId, threadId, "succeeded");
  return result;
}

async function investigate(params: InvestigationParams) {
  const { incident, threadId } = params;
  const graph = await getViggilanGraph();
  const state = await graph.invoke(
    {
      orgId: incident.orgId,
      threadId,
      incidentId: incident.id,
      severity: incident.severity,
      query: params.query,
      serviceName: params.serviceName,
      knownServices: params.knownServices,
    },
    { configurable: { thread_id: threadId } }
  );

  if (incident.status === "investigating") {
    await updateIncidentStatus(incident.orgId, incident.id, "monitoring");
  }

  const answer = state.answer || FALLBACK_ANSWER;
  await appendConversationMessage({
    orgId: incident.orgId,
    conversationId: params.conversationId,
    role: "assistant",
    mode: "incident",
    content: answer,
    confidence: state.confidence,
    grounded: true,
    metadata: {
      citations: state.citations,
      timeline: state.timeline,
      hypotheses: state.hypotheses,
      suggestedFixes: state.suggestedFixes,
    },
  });

  return { state, answer };
}

/**
 * Records how the run ended. If that fails, the run stays `running` and counted, as after
 * a crash, and the investigation's own result or error is what the caller gets.
 */
async function finishRun(orgId: string, threadId: string, status: "succeeded" | "failed") {
  try {
    await finishInvestigationRun(orgId, threadId, status);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`[Usage] Couldn't mark run ${threadId} ${status}:`, message);
  }
}
