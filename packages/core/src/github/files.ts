import { InvalidInputError } from "../errors";
import { MAX_REPO_DOC_BYTES, MAX_REPO_DOCS_PER_SERVICE } from "../usage/plans";
import { createOctokit, parseGitHubRepo, type GitHubRepo } from "./client";

export async function fetchGitHubFileContent(params: {
  repoUrl: string;
  filePath: string;
  branch?: string | null;
  githubToken?: string;
}): Promise<string | null> {
  const parsed = parseGitHubRepo(params.repoUrl);
  if (!parsed) return null;

  const octokit = createOctokit(params.githubToken);

  try {
    const { data } = await octokit.rest.repos.getContent({
      owner: parsed.owner,
      repo: parsed.repo,
      path: params.filePath.replace(/^\/+/, ""),
      ref: params.branch?.trim() || "main",
    });

    if (!Array.isArray(data) && data.type === "file" && "content" in data) {
      return Buffer.from(data.content, "base64").toString("utf-8");
    }
    return null;
  } catch {
    return null;
  }
}

/** The repo's owner and name, or an error when the URL isn't a GitHub repo. */
function requireGitHubRepo(repoUrl: string): GitHubRepo {
  const repo = parseGitHubRepo(repoUrl);
  if (!repo) throw new InvalidInputError(`"${repoUrl}" is not a GitHub repo URL.`);
  return repo;
}

export async function fetchRepoFileTree(params: {
  repoUrl: string;
  branch?: string;
  githubToken: string;
}) {
  const { owner, repo } = requireGitHubRepo(params.repoUrl);
  const octokit = createOctokit(params.githubToken);
  const { data } = await octokit.rest.git.getTree({
    owner,
    repo,
    tree_sha: params.branch ?? "main",
    recursive: "true",
  });
  return { tree: data.tree, truncated: data.truncated };
}

/** The repo folder Viggilan reads runbooks from, besides the repo root. */
const DOCS_FOLDER = "docs";

/** README.md, readme.MD, … */
function isMarkdownFile(item: { type: string; path: string }) {
  return item.type === "blob" && item.path.toLowerCase().endsWith(".md");
}

/**
 * The repo's docs: the .md files at its root (README.md, CHANGELOG.md, …) and anywhere under
 * docs/, with paths from the repo root. A repo without a docs/ folder has only its root files.
 * Throws when GitHub can't be read or a list is cut short, so a failed fetch is never
 * mistaken for a repo with no docs.
 */
export async function listRepoMarkdownFiles(params: {
  repoUrl: string;
  branch?: string;
  githubToken?: string;
}) {
  const { owner, repo } = requireGitHubRepo(params.repoUrl);
  const octokit = createOctokit(params.githubToken);
  const readTree = async (treeSha: string, recursive: boolean) => {
    const { data } = await octokit.rest.git.getTree({
      owner,
      repo,
      tree_sha: treeSha,
      ...(recursive ? { recursive: "true" } : {}),
    });
    if (data.truncated) {
      throw new Error(`GitHub returned only part of ${owner}/${repo}'s file list: too many files.`);
    }
    return data.tree;
  };

  const root = await readTree(params.branch || "main", false);
  const rootFiles = root.filter(isMarkdownFile);
  const docsFolder = root.find((item) => item.type === "tree" && item.path === DOCS_FOLDER);
  if (!docsFolder) return rootFiles;

  // Paths inside docs/ come back relative to it; store them from the repo root.
  const docsFiles = (await readTree(docsFolder.sha, true))
    .filter(isMarkdownFile)
    .map((item) => ({ ...item, path: `${DOCS_FOLDER}/${item.path}` }));
  return [...rootFiles, ...docsFiles];
}

/** A file's text at one exact version, found by its git blob SHA (from listRepoMarkdownFiles). */
export async function fetchGitHubBlob(params: {
  repoUrl: string;
  sha: string;
  githubToken?: string;
}): Promise<string> {
  const { owner, repo } = requireGitHubRepo(params.repoUrl);
  const octokit = createOctokit(params.githubToken);
  const { data } = await octokit.rest.git.getBlob({ owner, repo, file_sha: params.sha });
  return Buffer.from(data.content, "base64").toString("utf-8");
}

export type RepoMarkdownFile = {
  path: string;
  sha: string;
  size?: number;
};

function repoDocPriority(filePath: string): number {
  if (!filePath.includes("/")) {
    return filePath.toLowerCase() === "readme.md" ? 0 : 1;
  }
  return 2;
}

/**
 * Filters and caps a repo's markdown files before fetching/embedding so a huge repo
 * can't generate unbounded embedding requests. Keeps root README.md and root docs first.
 */
export function selectSyncableRepoDocs(
  files: RepoMarkdownFile[],
  limits: { maxFiles?: number; maxBytes?: number } = {}
): {
  selected: RepoMarkdownFile[];
  skippedTooLarge: number;
  skippedOverLimit: number;
} {
  const maxFiles = limits.maxFiles ?? MAX_REPO_DOCS_PER_SERVICE;
  const maxBytes = limits.maxBytes ?? MAX_REPO_DOC_BYTES;

  const withinSize: RepoMarkdownFile[] = [];
  let skippedTooLarge = 0;

  for (const file of files) {
    if (typeof file.size === "number" && file.size > maxBytes) {
      skippedTooLarge++;
      continue;
    }
    withinSize.push(file);
  }

  withinSize.sort((a, b) => {
    const diff = repoDocPriority(a.path) - repoDocPriority(b.path);
    return diff !== 0 ? diff : a.path.localeCompare(b.path);
  });

  const selected = withinSize.slice(0, maxFiles);
  const skippedOverLimit = Math.max(0, withinSize.length - selected.length);

  return { selected, skippedTooLarge, skippedOverLimit };
}

/** The file's page on github.com, e.g. https://github.com/acme/checkout/blob/main/docs/rollback.md */
export function githubFileUrl(repoUrl: string, branch: string, path: string): string {
  const { owner, repo } = requireGitHubRepo(repoUrl);
  return `https://github.com/${owner}/${repo}/blob/${encodeURI(`${branch}/${path}`)}`;
}
