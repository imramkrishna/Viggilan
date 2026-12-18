import path from "node:path";
import { ChatOpenAI } from "@langchain/openai";
import { UsageRecorder, type ChatPurpose } from "./usageRecorder";

export type modelTier = "fast" | "strong";

const OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1";

/** Each tier's model, the model that answers when it fails, and how long one call may take. */
const TIERS = {
  fast: {
    primary: "google/gemini-2.5-flash-lite",
    fallback: "qwen/qwen-2.5-coder-32b-instruct",
    timeout: 15_000,
  },
  strong: {
    primary: "qwen/qwen-2.5-72b-instruct",
    fallback: "meta-llama/llama-3.3-70b-instruct",
    timeout: 30_000,
  },
} as const;

export interface GetModelOptions {
  /** The workspace the calls are recorded for in `llm_usage`. */
  orgId: string;
  /** What the calls are for, saved as their `purpose`. */
  node: ChatPurpose;
  /** The investigation run's LangGraph thread, so its calls can be added up. */
  threadId?: string;
  temperature?: number;
}

export function resolveOpenRouterApiKey(): string {
  if (!process.env.OPENROUTER_API_KEY) {
    try {
      process.loadEnvFile(path.resolve(__dirname, "../../../../.env"));
    } catch {
      console.log(".env file was not loaded.");
    }
  }
  const apiKey = process.env.OPENROUTER_API_KEY ?? process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error("API KEY not found. Set OPENROUTER_API_KEY in .env.");
  }
  return apiKey;
}

/** One OpenRouter chat model. Every call it makes is saved to `llm_usage`. */
function createChatModel(model: string, timeout: number, opts: GetModelOptions) {
  const apiKey = resolveOpenRouterApiKey();
  return new ChatOpenAI({
    model,
    apiKey,
    temperature: opts.temperature ?? 0.1,
    configuration: {
      baseURL: OPENROUTER_BASE_URL,
      apiKey,
    },
    timeout,
    maxRetries: 2,
    modelKwargs: {
      provider: {
        allow_fallbacks: false,
      },
    },
    callbacks: [new UsageRecorder({ orgId: opts.orgId, threadId: opts.threadId, purpose: opts.node })],
  });
}

export function createTierModels(tier: modelTier, opts: GetModelOptions) {
  const { primary, fallback, timeout } = TIERS[tier];
  return {
    primary: createChatModel(primary, timeout, opts),
    fallback: createChatModel(fallback, timeout, opts),
  };
}

export function getModel(tier: modelTier, opts: GetModelOptions) {
  const { primary, fallback } = createTierModels(tier, opts);
  return primary.withFallbacks({ fallbacks: [fallback] });
}
