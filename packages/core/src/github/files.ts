import { createOctokit, parseGitHubRepo } from "./client";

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

export async function fetchRepoFileTree(params: {
  repoUrl: string;
  branch?: string;
  githubToken: string;
}) {
  const branch = params.branch ?? "main";
  const octokit = createOctokit(params.githubToken);
  const parsed = parseGitHubRepo(params.repoUrl);
  try {
    const { data } = await octokit.rest.git.getTree({
      owner: parsed!.owner,
      repo: params.repoUrl,
      tree_sha: branch,
      recursive: "true",
    });
    return { tree: data.tree, truncated: data.truncated };
  } catch (error) {
    return null;
  }
}
export async function getMarkdownFileInFolder(params: {
  repoUrl: string;
  branch?: string;
  githubToken: string;
  folderPath: string;
}) {
  const branch = params.branch ?? "main";
  const octokit = createOctokit(params.githubToken);
  const parsed = parseGitHubRepo(params.repoUrl);
  try {
    const { data } = await octokit.rest.git.getTree({
      owner: parsed!.owner,
      repo: params.repoUrl,
      tree_sha: `${branch}:${params.folderPath}`,
      recursive: "true",
    });
    return data.tree.filter(
      (item) => item.type == "blob" && item.path.endsWith(".md"),
    );
  } catch (error) {
    return null;
  }
}
