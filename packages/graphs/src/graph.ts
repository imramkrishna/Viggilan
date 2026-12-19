import type { AIMessage } from "@langchain/core/messages";
import { END, START, StateGraph } from "@langchain/langgraph";
import { getCheckpointer } from "./checkpointer";
import { ViggilanState, type ViggilanStateType } from "./state";
import { MAX_TOOL_ROUNDS } from "./tools";
import { agent, formHypotheses, runTools } from "./nodes";

export function buildViggilanWorkflow() {
  return new StateGraph(ViggilanState)
    .addNode("agent", agent)
    .addNode("runTools", runTools)
    .addNode("formHypotheses", formHypotheses)
    .addEdge(START, "agent")
    .addConditionalEdges("agent", (state: ViggilanStateType) => {
      const last = state.messages.at(-1) as AIMessage | undefined;
      const wantsTools = (last?.tool_calls?.length ?? 0) > 0;
      if (wantsTools && state.toolRounds < MAX_TOOL_ROUNDS) return "runTools";
      return "formHypotheses";
    })
    .addEdge("runTools", "agent")
    .addEdge("formHypotheses", END);
}

export async function getViggilanGraph() {
  const checkpointer = await getCheckpointer();
  return buildViggilanWorkflow().compile({ checkpointer });
}
