import { BaseCallbackHandler } from "@langchain/core/callbacks/base";
import type { BaseMessage } from "@langchain/core/messages";
import type { ChatGeneration, LLMResult } from "@langchain/core/outputs";
import type { LlmUsagePurpose } from "../db";
import { recordLlmUsage } from "../usage/ledger";

/** What a chat model call is for. Embeddings have their own purposes. */
export type ChatPurpose = Extract<LlmUsagePurpose, "agent" | "formHypotheses" | "generateChatTitle">;

/** OpenRouter's `usage` object, which `@langchain/openai` keeps in `response_metadata.usage`. */
interface OpenRouterUsage {
  prompt_tokens?: number;
  completion_tokens?: number;
  /** What OpenRouter charged for the call, in US dollars. */
  cost?: number;
}

/** The model that answered, its tokens and its cost, read from a chat call's response. */
export function readChatUsage(message: BaseMessage) {
  const metadata = message.response_metadata as { model_name?: string; usage?: OpenRouterUsage };
  const usage = metadata.usage ?? {};
  return {
    model: metadata.model_name ?? "unknown",
    inputTokens: usage.prompt_tokens ?? 0,
    outputTokens: usage.completion_tokens ?? 0,
    costUsd: typeof usage.cost === "number" ? usage.cost : null,
  };
}

/**
 * Saves each chat call's tokens and cost to `llm_usage` when the call ends. A call that fails
 * has no response to read, so it saves nothing; when the fallback then answers, its call is saved.
 */
export class UsageRecorder extends BaseCallbackHandler {
  name = "viggilan_usage_recorder";
  orgId: string;
  threadId?: string;
  purpose: ChatPurpose;

  constructor(target: { orgId: string; threadId?: string; purpose: ChatPurpose }) {
    // Wait for the insert, so a run's rows are saved before the run is marked finished.
    super({ _awaitHandler: true });
    this.orgId = target.orgId;
    this.threadId = target.threadId;
    this.purpose = target.purpose;
  }

  async handleLLMEnd(output: LLMResult) {
    const generation = output.generations[0]?.[0] as ChatGeneration | undefined;
    if (!generation?.message) return;
    await recordLlmUsage({
      orgId: this.orgId,
      threadId: this.threadId ?? null,
      purpose: this.purpose,
      ...readChatUsage(generation.message),
    });
  }
}
