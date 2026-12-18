import { OpenAIEmbeddings } from "@langchain/openai";
import { EMBEDDING_DIMENSIONS, type LlmUsagePurpose } from "../db";
import { recordLlmUsage } from "../usage/ledger";
import { resolveOpenRouterApiKey } from "./getModel";

const embeddingModel = "openai/text-embedding-3-small";

/** What an embedding request is for: indexing documents, or a runbook search. */
export type EmbeddingPurpose = Extract<LlmUsagePurpose, "embedDocs" | "embedQuery">;

/** OpenRouter adds the request's cost to the embeddings response's `usage`. */
interface EmbeddingUsage {
  prompt_tokens?: number;
  cost?: number;
}

/**
 * `OpenAIEmbeddings` that saves each request's tokens and cost to `llm_usage`.
 * The parent class throws the usage away and has no callbacks, but its protected
 * `embeddingWithRetry` receives the full response, so this overrides it.
 */
class RecordingEmbeddings extends OpenAIEmbeddings {
  constructor(
    fields: ConstructorParameters<typeof OpenAIEmbeddings>[0],
    private readonly target: { orgId: string; purpose: EmbeddingPurpose }
  ) {
    super(fields);
  }

  protected override async embeddingWithRetry(
    request: Parameters<OpenAIEmbeddings["embeddingWithRetry"]>[0]
  ) {
    const response = await super.embeddingWithRetry(request);
    const usage = (response.usage ?? {}) as EmbeddingUsage;
    await recordLlmUsage({
      orgId: this.target.orgId,
      threadId: null,
      purpose: this.target.purpose,
      model: response.model ?? this.model,
      inputTokens: usage.prompt_tokens ?? 0,
      outputTokens: 0,
      costUsd: typeof usage.cost === "number" ? usage.cost : null,
    });
    return response;
  }
}

export function getEmbeddingModel(orgId: string, purpose: EmbeddingPurpose): OpenAIEmbeddings {
  const apiKey = resolveOpenRouterApiKey();

  return new RecordingEmbeddings(
    {
      model: embeddingModel,
      dimensions: EMBEDDING_DIMENSIONS,
      apiKey,
      timeout: 15_000,
      maxRetries: 2,
      configuration: {
        baseURL: "https://openrouter.ai/api/v1",
        apiKey,
      },
    },
    { orgId, purpose }
  );
}
