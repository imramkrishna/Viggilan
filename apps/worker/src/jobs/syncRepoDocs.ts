import {
  clearOrgGitHubError,
  createRepoDocument,
  deleteDocument,
  describeGitHubAuthError,
  embedChunks,
  fetchGitHubBlob,
  generateMarkdownChunks,
  getOpsServiceById,
  getOrgGitHubStatus,
  getOrgGitHubToken,
  githubFileUrl,
  isGitHubAuthError,
  listOpsServices,
  listOrgIds,
  listRepoDocuments,
  listRepoMarkdownFiles,
  markDocumentFailed,
  markOrgGitHubError,
  replaceDocumentChunks,
} from "@viggilan/core";
import { queueDocsSync } from "../queues";

/** The 15-minute run: queues a docs sync for every service with a repo, in every org. */
export async function queueAllDocSyncs() {
  for (const orgId of await listOrgIds()) {
    const github = await getOrgGitHubStatus(orgId);
    if (github.status === "error") continue; // paused until the user reconnects GitHub
    for (const service of await listOpsServices(orgId)) {
      if (service.repoUrl) await queueDocsSync(orgId, service.id);
    }
  }
}

/** Where a service's docs come from. */
type DocsSource = {
  orgId: string;
  serviceId: string;
  repoUrl: string;
  branch: string;
  githubToken?: string;
};

type RepoFile = { path: string; sha: string; size?: number };

/**
 * Brings one service's repo docs up to date: indexes new and changed .md files (at the repo root
 * and under docs/), and removes the docs of files that are gone. A file has changed when its git
 * blob SHA differs from the one saved when it was last indexed, so unchanged files cost nothing.
 */
export async function syncRepoDocs({ orgId, serviceId }: { orgId: string; serviceId: string }) {
  const service = await getOpsServiceById(orgId, serviceId);
  if (!service) return; // deleted since it was queued; its docs were deleted with it

  const stored = await listRepoDocuments(orgId, serviceId);
  if (!service.repoUrl) {
    // The repo was removed from the service: remove what earlier syncs added.
    for (const doc of stored) await deleteDocument(orgId, doc.id);
    return;
  }

  const source: DocsSource = {
    orgId,
    serviceId,
    repoUrl: service.repoUrl,
    branch: service.githubBranch || "main",
    githubToken: await getOrgGitHubToken(orgId),
  };
  // Auth errors won't heal on retry: record them so the UI prompts a reconnect, and finish cleanly.
  let files: RepoFile[];
  try {
    files = await listRepoMarkdownFiles({
      repoUrl: source.repoUrl,
      branch: source.branch,
      githubToken: source.githubToken,
    });
  } catch (err) {
    if (isGitHubAuthError(err)) {
      const reason = describeGitHubAuthError(err);
      await markOrgGitHubError(orgId, reason);
      console.warn(`[Docs] Pausing repo sync for org ${orgId}: ${reason}`);
      return;
    }
    throw err;
  }
  await clearOrgGitHubError(orgId);

  const storedByPath = new Map(stored.map((doc) => [doc.sourcePath, doc]));
  let indexed = 0;
  for (const file of files) {
    const doc = storedByPath.get(file.path);
    if (doc?.sourceSha === file.sha) continue; // unchanged since it was last indexed
    await indexFile(source, file, doc?.id);
    indexed++;
  }

  const removed = stored.filter((doc) => !files.some((file) => file.path === doc.sourcePath));
  for (const doc of removed) await deleteDocument(orgId, doc.id);

  console.log(
    `[Docs] ${service.name}: ${indexed} indexed, ${removed.length} removed, ${files.length - indexed} unchanged.`
  );
}

/**
 * Indexes the file's current version. If that fails, the doc is marked failed but keeps its
 * old chunks, and its SHA stays the old one, so the next sync tries again.
 */
async function indexFile(source: DocsSource, file: RepoFile, documentId?: string) {
  const sourceUrl = githubFileUrl(source.repoUrl, source.branch, file.path);
  documentId ??= await createRepoDocument({
    orgId: source.orgId,
    serviceId: source.serviceId,
    sourcePath: file.path,
    sourceUrl,
    size: file.size ?? 0,
  });

  try {
    const text = await fetchGitHubBlob({
      repoUrl: source.repoUrl,
      sha: file.sha,
      githubToken: source.githubToken,
    });
    const chunks = await generateMarkdownChunks(text, {
      documentId,
      documentName: file.path,
      sourceUrl,
      mimeType: "text/markdown",
    });
    const embeddings = await embedChunks(source.orgId, chunks);
    await replaceDocumentChunks({
      orgId: source.orgId,
      documentId,
      sourceSha: file.sha,
      chunks: chunks.map((chunk, index) => ({
        content: chunk.pageContent,
        chunkIndex: index,
        metadata: chunk.metadata,
        embedding: embeddings[index]!,
      })),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`[Docs] Couldn't index ${file.path}:`, message);
    await markDocumentFailed(source.orgId, documentId, message);
  }
}
