import { describe, expect, it } from "vitest";
import { describeGitHubAuthError, isGitHubAuthError } from "../../src/github/status";

describe("isGitHubAuthError", () => {
  it("recognizes 401 Bad credentials", () => {
    const err = Object.assign(new Error("Bad credentials - https://docs.github.com/rest"), {
      status: 401,
    });
    expect(isGitHubAuthError(err)).toBe(true);
    expect(describeGitHubAuthError(err)).toContain("Reconnect GitHub");
  });

  it("ignores 403 rate limits and 404 missing repos", () => {
    const rateLimit = Object.assign(new Error("API rate limit exceeded"), { status: 403 });
    const notFound = Object.assign(new Error("Not Found"), { status: 404 });
    expect(isGitHubAuthError(rateLimit)).toBe(false);
    expect(isGitHubAuthError(notFound)).toBe(false);
  });

  it("recognizes SAML SSO authorization blocks", () => {
    const saml = Object.assign(
      new Error("Resource protected by organization SAML enforcement"),
      { status: 403 }
    );
    expect(isGitHubAuthError(saml)).toBe(true);
    expect(describeGitHubAuthError(saml)).toContain("SAML SSO");
  });
});
