import { describe, expect, it } from "vitest";
import {
  isPdfBuffer,
  MAX_CHUNKS_PER_DOCUMENT,
  MAX_PDF_PAGES,
  MAX_REPO_DOC_BYTES,
  MAX_REPO_DOCS_PER_SERVICE,
  PLANS,
  selectSyncableRepoDocs,
} from "../../src";

describe("isPdfBuffer", () => {
  it("accepts buffers starting with %PDF-", () => {
    expect(isPdfBuffer(Buffer.from("%PDF-1.7\n..."))).toBe(true);
    expect(isPdfBuffer(new Uint8Array(Buffer.from("%PDF-2.0")))).toBe(true);
  });

  it("rejects empty, truncated, or non-PDF buffers", () => {
    expect(isPdfBuffer(Buffer.alloc(0))).toBe(false);
    expect(isPdfBuffer(Buffer.from("%PDF"))).toBe(false);
    expect(isPdfBuffer(Buffer.from("<html>not a pdf</html>"))).toBe(false);
    expect(isPdfBuffer(Buffer.from("plain text %PDF-1.7"))).toBe(false);
  });
});

describe("selectSyncableRepoDocs", () => {
  it("skips files larger than maxBytes and prioritizes root README.md first", () => {
    const files = [
      { path: "docs/z-runbook.md", sha: "1", size: 500 },
      { path: "docs/huge.md", sha: "2", size: MAX_REPO_DOC_BYTES + 1 },
      { path: "CONTRIBUTING.md", sha: "3", size: 1000 },
      { path: "README.md", sha: "4", size: 800 },
      { path: "docs/a-incident.md", sha: "5", size: 600 },
    ];

    const result = selectSyncableRepoDocs(files, { maxFiles: 3 });

    expect(result.skippedTooLarge).toBe(1);
    expect(result.skippedOverLimit).toBe(1);
    expect(result.selected.map((f) => f.path)).toEqual([
      "README.md",
      "CONTRIBUTING.md",
      "docs/a-incident.md",
    ]);
  });

  it("caps selected files to MAX_REPO_DOCS_PER_SERVICE by default", () => {
    const files = Array.from({ length: MAX_REPO_DOCS_PER_SERVICE + 10 }, (_, i) => ({
      path: `docs/doc-${String(i).padStart(2, "0")}.md`,
      sha: `sha-${i}`,
      size: 1024,
    }));

    const result = selectSyncableRepoDocs(files);

    expect(result.selected).toHaveLength(MAX_REPO_DOCS_PER_SERVICE);
    expect(result.skippedOverLimit).toBe(10);
    expect(result.skippedTooLarge).toBe(0);
  });
});

describe("document & service plan caps", () => {
  it("defines strictly increasing caps across plans and positive embedding guards", () => {
    expect(PLANS.free.maxDocuments).toBeGreaterThan(0);
    expect(PLANS.pro.maxDocuments).toBeGreaterThan(PLANS.free.maxDocuments);
    expect(PLANS.team.maxDocuments).toBeGreaterThan(PLANS.pro.maxDocuments);

    expect(PLANS.free.maxServices).toBeGreaterThanOrEqual(PLANS.free.monitoredServices);
    expect(PLANS.pro.maxServices).toBeGreaterThanOrEqual(PLANS.pro.monitoredServices);
    expect(PLANS.team.maxServices).toBeGreaterThanOrEqual(PLANS.team.monitoredServices);

    expect(MAX_PDF_PAGES).toBeGreaterThan(0);
    expect(MAX_CHUNKS_PER_DOCUMENT).toBeGreaterThan(0);
    expect(MAX_REPO_DOCS_PER_SERVICE).toBeGreaterThan(0);
    expect(MAX_REPO_DOC_BYTES).toBeGreaterThan(0);
  });
});
