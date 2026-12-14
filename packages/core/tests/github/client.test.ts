import { beforeEach, describe, expect, it, vi } from "vitest";
import type { OpsService } from "../../src/db";
import { InvalidInputError } from "../../src/errors";
import { findServiceRepo, parseGitHubRepo } from "../../src/github/client";
import { getServiceByName } from "../../src/services";

// Every import of src/services, including the one inside client.ts, gets this fake instead of the
// real queries, so these tests never touch the database.
vi.mock("../../src/services", () => ({ getServiceByName: vi.fn() }));

/** A full service row; each test overrides only the fields it cares about. */
function serviceRow(fields: Partial<OpsService>): OpsService {
  return {
    id: "svc-1",
    orgId: "org-1",
    integrationId: null,
    name: "checkout-api",
    tier: 1,
    owner: null,
    slackChannel: null,
    repoUrl: null,
    githubBranch: "main",
    platform: null,
    platformConfig: null,
    monitoringEnabled: false,
    ...fields,
  };
}

// Fakes keep their call history between tests: start each test clean.
beforeEach(() => vi.clearAllMocks());

describe("parseGithubRepo", () => {
  it("reads owner and repo from a full Github URL", () => {
    expect(parseGitHubRepo("https://github.com/acme/checkout")).toEqual({
      owner: "acme",
      repo: "checkout",
    });
  });
  it("drops .git suffix", () => {
    expect(parseGitHubRepo("https://github.com/acme/checkout.git")).toEqual({
      owner: "acme",
      repo: "checkout",
    });
  });
  it("accepts the owner/repo shorthand", () => {
    expect(parseGitHubRepo("acme/checkout")).toEqual({
      owner: "acme",
      repo: "checkout",
    });
  });
  it("returns null for anything that isn't a GitHub repo", () => {
    expect(parseGitHubRepo("not a repo")).toBeNull();
    expect(parseGitHubRepo("https://gitlab.com/acme/checkout")).toBeNull();
  });
});

describe("findServiceRepo", () => {
  it("picks the exact name (any case) and parses its repo", async () => {
    vi.mocked(getServiceByName).mockResolvedValue([
      serviceRow({ name: "checkout-api-v2", repoUrl: "acme/v2" }),
      serviceRow({ name: "Checkout-API", repoUrl: "https://github.com/acme/checkout" }),
    ]);

    await expect(findServiceRepo("org-1", "checkout-api")).resolves.toEqual({
      name: "Checkout-API",
      repo: { owner: "acme", repo: "checkout" },
    });
    expect(getServiceByName).toHaveBeenCalledWith("org-1", "checkout-api");
  });

  it("throws when only partial matches exist", async () => {
    vi.mocked(getServiceByName).mockResolvedValue([serviceRow({ name: "checkout-api-v2" })]);

    await expect(findServiceRepo("org-1", "checkout-api")).rejects.toThrow(InvalidInputError);
  });

  it("throws when the service has no repo", async () => {
    vi.mocked(getServiceByName).mockResolvedValue([serviceRow({ repoUrl: null })]);

    await expect(findServiceRepo("org-1", "checkout-api")).rejects.toThrow(
      "has no GitHub repo linked",
    );
  });
});
