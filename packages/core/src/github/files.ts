import { InvalidInputError } from "../errors";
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

/**
 * Every .md file under folderPath, with paths from the repo root.
 * Throws when GitHub can't be read or the list is cut short, so a failed
 * fetch is never mistaken for an empty folder.
 */
export async function getMarkdownFileInFolder(params: {
  repoUrl: string;
  branch?: string;
  githubToken: string;
  folderPath: string;
}) {
  const { owner, repo } = requireGitHubRepo(params.repoUrl);
  const branch = params.branch || "main";
  const folder = params.folderPath.replace(/^\/+|\/+$/g, ""); // "/docs/" → "docs"
  const octokit = createOctokit(params.githubToken);
  const { data } = await octokit.rest.git.getTree({
    owner,
    repo,
    tree_sha: folder ? `${branch}:${folder}` : branch,
    recursive: "true",
  });
  if (data.truncated) {
    throw new Error(`GitHub returned only part of ${owner}/${repo}/${folder}: too many files.`);
  }
  // GitHub gives paths relative to the folder; store them from the repo root.
  return data.tree
    .filter((item) => item.type === "blob" && item.path.endsWith(".md"))
    .map((item) => ({ ...item, path: folder ? `${folder}/${item.path}` : item.path }));
}
