const RESEND_API_URL = "https://api.resend.com/emails";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Sends a verification email via Resend when `RESEND_API_KEY` is configured.
 * In non-production environments without an API key, logs the link to stdout for local dev.
 */
export async function sendVerificationEmail(params: {
  to: string;
  name?: string | null;
  url: string;
}): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim() || "Viggilan <noreply@viggilan.com>";

  if (!apiKey) {
    if (process.env.NODE_ENV === "production") {
      console.error(
        `[Email] RESEND_API_KEY is not configured; cannot send verification email to ${params.to}.`
      );
      throw new Error(
        "Email verification delivery is not configured on the server."
      );
    }
    console.log(`[Email] Verification link for ${params.to}: ${params.url}`);
    return;
  }

  const greeting = params.name?.trim() ? `Hi ${escapeHtml(params.name.trim())},` : "Hi,";
  const safeUrl = escapeHtml(params.url);

  const html = `<!doctype html>
<html>
  <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #111827; line-height: 1.6; max-width: 520px; margin: 0 auto; padding: 24px;">
    <h2 style="margin: 0 0 12px; font-size: 20px;">Verify your Viggilan email</h2>
    <p style="margin: 0 0 16px;">${greeting}</p>
    <p style="margin: 0 0 24px;">Confirm your email address to activate your Viggilan workspace and start investigating incidents.</p>
    <p style="margin: 0 0 24px;">
      <a href="${safeUrl}" style="display: inline-block; background: #111827; color: #ffffff; text-decoration: none; font-weight: 600; padding: 12px 20px; border-radius: 8px;">Verify email address</a>
    </p>
    <p style="margin: 0 0 8px; font-size: 13px; color: #6b7280;">If the button doesn't work, copy and paste this link into your browser:</p>
    <p style="margin: 0 0 24px; font-size: 13px; word-break: break-all; color: #374151;">${safeUrl}</p>
    <p style="margin: 0; font-size: 12px; color: #9ca3af;">If you didn't create a Viggilan account, you can safely ignore this email.</p>
  </body>
</html>`;

  const text = [
    params.name?.trim() ? `Hi ${params.name.trim()},` : "Hi,",
    "",
    "Verify your email address to activate your Viggilan workspace:",
    params.url,
    "",
    "If you didn't create a Viggilan account, you can safely ignore this email.",
  ].join("\n");

  const response = await fetch(RESEND_API_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [params.to],
      subject: "Verify your Viggilan email",
      html,
      text,
    }),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    console.error(
      `[Email] Resend failed (${response.status}) for ${params.to}: ${body}`
    );
    throw new Error("Could not send verification email. Please try again.");
  }
}
