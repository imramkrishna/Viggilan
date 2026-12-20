import type { DeploymentPlatform } from "@/types/viggilan";

/** Short "check these first" list shown under each platform's fields in the Add service form. */
export const PLATFORM_CHECKLIST: Record<DeploymentPlatform, string[]> = {
  cloud_run: [
    "Use the exact Cloud Run service name and the project ID (not the project name or number).",
    "The Google Cloud service account needs the Logs Viewer role on that project.",
  ],
  gcp_vm: [
    "Use the exact instance name and the project ID.",
    "The Google Cloud service account needs the Logs Viewer role, and the VM must send logs to Cloud Logging.",
  ],
  vercel: [
    "Pick the Vercel connection that owns this project.",
    "The access token must be able to read the project's runtime logs.",
  ],
  render: [
    "Pick the Render connection whose service ID matches this service.",
    "The API key must belong to the account that owns the service.",
  ],
  lambda: [
    "Function name must match the Lambda function exactly, including capitals. It is not the API Gateway name.",
    "Region must be the region the function runs in. Leave it empty only if your connection's default region is correct.",
    "The function must have run at least once, otherwise AWS has not created its log group (/aws/lambda/<name>) yet.",
  ],
  cloudflare_worker: [
    "Use the Worker's script name exactly as it appears in Workers & Pages.",
    "Workers Logs must be enabled ([observability] enabled = true in wrangler.toml).",
  ],
  vps: [
    "Enter a systemd unit name or an absolute log file path that exists on the server.",
    "The SSH user must be allowed to read it (journalctl or the file).",
  ],
};

/**
 * Plain-language next steps for a failed connection test. Returns null when the message
 * isn't one we recognize, so the raw message is shown alone.
 */
export function explainLogError(platform: DeploymentPlatform, message: string): string | null {
  const text = message.toLowerCase();

  if (platform === "lambda" && /log group|resourcenotfound/.test(text)) {
    return "AWS cannot find this function's log group. Check that the function name is spelled exactly like the Lambda function, that the region is the one the function runs in, and that the function has run at least once.";
  }
  if (/accessdenied|not authorized|unrecognizedclient|invalidsignature|security token|invalidclienttokenid/.test(text)) {
    return "AWS rejected the access key or its permissions. Re-enter the access key and secret in Settings, and make sure the IAM user allows logs:FilterLogEvents and logs:DescribeLogGroups.";
  }
  if (/permission|forbidden|\b403\b|logging\.logentries/.test(text)) {
    return "The connection can sign in but is not allowed to read these logs. Give its service account or token the Logs Viewer (read logs) permission on this project.";
  }
  if (/bad credentials|unauthorized|\b401\b|invalid[_ ]?(grant|token)|expired/.test(text)) {
    return "The saved credentials were rejected, most likely revoked or expired. Open Settings, replace the key or token for this connection, then test again.";
  }
  if (/econnrefused|etimedout|enotfound|timed out|host key|handshake/.test(text)) {
    return "Viggilan could not reach the server. Check the host and port, that the firewall allows SSH from the internet, and that the host key has not changed.";
  }
  if (/not found|\b404\b|no such/.test(text)) {
    return "The name or ID was not found. Check the spelling, capital letters, and that you are using the right project or region.";
  }
  return null;
}
