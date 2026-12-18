import { AIMessage } from "@langchain/core/messages";
import type { ChatGeneration } from "@langchain/core/outputs";
import { FakeListChatModel } from "@langchain/core/utils/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { withOrgContext } from "../../src/db";
import { readChatUsage, UsageRecorder } from "../../src/llm/usageRecorder";

// Only the transaction helper is faked, so these tests never touch the database.
vi.mock("../../src/db", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../src/db")>()),
  withOrgContext: vi.fn(),
}));

beforeEach(() => vi.clearAllMocks());

/** A chat response as `@langchain/openai` builds it from an OpenRouter reply. */
function openRouterReply(usage: Record<string, number>) {
  return new AIMessage({
    content: "",
    response_metadata: { model_name: "qwen/qwen-2.5-72b-instruct", usage },
  });
}

describe("readChatUsage", () => {
  it("reads the model, tokens and cost OpenRouter returned", () => {
    const reply = openRouterReply({ prompt_tokens: 1200, completion_tokens: 80, cost: 0.000461 });
    expect(readChatUsage(reply)).toEqual({
      model: "qwen/qwen-2.5-72b-instruct",
      inputTokens: 1200,
      outputTokens: 80,
      costUsd: 0.000461,
    });
  });

  it("keeps a missing cost as null, so it isn't counted as $0", () => {
    const reply = openRouterReply({ prompt_tokens: 1200, completion_tokens: 80 });
    expect(readChatUsage(reply).costUsd).toBeNull();
  });
});

describe("UsageRecorder", () => {
  it("saves one row per call, with the run's thread", async () => {
    const values = vi.fn();
    vi.mocked(withOrgContext).mockImplementation(async (_orgId, fn) =>
      fn({ insert: () => ({ values }) } as never)
    );
    const recorder = new UsageRecorder({ orgId: "org-1", threadId: "inc-1", purpose: "formHypotheses" });

    const reply = openRouterReply({ prompt_tokens: 1200, completion_tokens: 80, cost: 0.000461 });
    const generation: ChatGeneration = { text: "", message: reply };
    await recorder.handleLLMEnd({ generations: [[generation]] });

    expect(values).toHaveBeenCalledOnce();
    expect(values).toHaveBeenCalledWith({
      orgId: "org-1",
      threadId: "inc-1",
      purpose: "formHypotheses",
      model: "qwen/qwen-2.5-72b-instruct",
      inputTokens: 1200,
      outputTokens: 80,
      costUsd: 0.000461,
    });
  });

  it("lets the model call finish when saving the row fails", async () => {
    vi.mocked(withOrgContext).mockRejectedValue(new Error("database is down"));
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    const model = new FakeListChatModel({
      responses: ["The 10:02 deploy broke checkout."],
      callbacks: [new UsageRecorder({ orgId: "org-1", threadId: "inc-1", purpose: "agent" })],
    });

    const answer = await model.invoke("Why is checkout failing?");

    expect(answer.content).toBe("The 10:02 deploy broke checkout.");
    expect(withOrgContext).toHaveBeenCalledOnce();
    expect(logged).toHaveBeenCalledWith(
      expect.stringContaining("Couldn't save the usage of a call (agent"),
      "database is down"
    );
  });
});
