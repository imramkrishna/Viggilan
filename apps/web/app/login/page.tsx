"use client";

import { useState, type SubmitEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LoaderCircle, Mail } from "lucide-react";
import { AuthDivider, AuthShell } from "@/components/auth/AuthShell";
import { GitHubSignInButton } from "@/components/auth/GitHubSignInButton";
import { useRedirectIfSignedIn } from "@/components/auth/useRedirectIfSignedIn";
import { Field, TextInput } from "@/components/ui/form";
import { Notice } from "@/components/ui/Notice";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { ViggilanLoader } from "@/components/ViggilanLoader";
import { ApiError, resendVerificationEmail, signInEmail } from "@/lib/api";

function isUnverifiedEmailError(err: unknown): boolean {
  if (err instanceof ApiError) {
    if (err.code === "EMAIL_NOT_VERIFIED" || err.status === 403) return true;
  }
  return err instanceof Error && /not verified/i.test(err.message);
}

export default function LoginPage() {
  const router = useRouter();
  const checkingSession = useRedirectIfSignedIn();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsVerification, setNeedsVerification] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendNotice, setResendNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  const handleSubmit = async (e: SubmitEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setNeedsVerification(false);
    setResendNotice(null);
    try {
      await signInEmail(email.trim(), password);
      setPassword("");
      router.replace("/dashboard");
    } catch (err) {
      if (isUnverifiedEmailError(err)) {
        setNeedsVerification(true);
      } else {
        setError(err instanceof Error ? err.message : "Invalid email or password.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    const trimmedEmail = email.trim();
    if (!trimmedEmail) return;
    setResending(true);
    setResendNotice(null);
    try {
      await resendVerificationEmail(trimmedEmail);
      setResendNotice({
        tone: "success",
        text: "Verification link sent. Check your inbox and spam folder.",
      });
    } catch (err) {
      setResendNotice({
        tone: "error",
        text: err instanceof Error ? err.message : "Couldn't resend verification email.",
      });
    } finally {
      setResending(false);
    }
  };

  if (checkingSession) {
    return <ViggilanLoader variant="fullscreen" label="Checking session…" className="bg-ink" />;
  }

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Log in to your Viggilan workspace."
      footer={
        <>
          New to Viggilan?{" "}
          <Link href="/signup" className="font-medium text-fg-strong underline decoration-accent underline-offset-4">
            Create a workspace
          </Link>
        </>
      }
    >
      <GitHubSignInButton disabled={submitting} onError={setError} />
      <AuthDivider />

      <form onSubmit={handleSubmit} className="space-y-4">
        <Field label="Email" htmlFor="email">
          <TextInput
            id="email"
            type="email"
            icon={Mail}
            autoComplete="email"
            required
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setNeedsVerification(false);
              setResendNotice(null);
            }}
            placeholder="you@company.com"
          />
        </Field>
        <Field label="Password" htmlFor="password">
          <PasswordInput
            id="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </Field>

        {needsVerification && (
          <div className="space-y-2.5">
            <Notice tone="warning">
              Please verify your email address before logging in. Check your inbox for the verification link.
            </Notice>
            <button
              type="button"
              disabled={resending}
              onClick={handleResend}
              className="btn btn-outline w-full"
            >
              {resending && <LoaderCircle className="h-4 w-4 animate-spin" />}
              {resending ? "Sending…" : "Resend verification email"}
            </button>
          </div>
        )}

        {resendNotice && <Notice tone={resendNotice.tone}>{resendNotice.text}</Notice>}
        {error && <Notice tone="error">{error}</Notice>}

        <button type="submit" disabled={submitting} className="btn btn-primary btn-lg w-full">
          {submitting && <LoaderCircle className="h-4 w-4 animate-spin" />}
          {submitting ? "Signing in…" : "Log in"}
        </button>
      </form>
    </AuthShell>
  );
}
