"use client";

import { useState, type SubmitEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LoaderCircle, Mail, MailCheck, User } from "lucide-react";
import { AuthDivider, AuthShell } from "@/components/auth/AuthShell";
import { GitHubSignInButton } from "@/components/auth/GitHubSignInButton";
import { useRedirectIfSignedIn } from "@/components/auth/useRedirectIfSignedIn";
import { Field, TextInput } from "@/components/ui/form";
import { Notice } from "@/components/ui/Notice";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { ViggilanLoader } from "@/components/ViggilanLoader";
import { resendVerificationEmail, signUpEmail } from "@/lib/api";

export default function SignupPage() {
  const router = useRouter();
  const checkingSession = useRedirectIfSignedIn();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);
  const [resending, setResending] = useState(false);
  const [resendNotice, setResendNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  const handleSubmit = async (e: SubmitEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    const trimmedEmail = email.trim();
    try {
      const res = await signUpEmail(name.trim(), trimmedEmail, password);
      setPassword("");
      if (res?.token) {
        router.replace("/dashboard");
      } else {
        setPendingEmail(trimmedEmail);
        setResendNotice(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create your workspace.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (!pendingEmail) return;
    setResending(true);
    setResendNotice(null);
    try {
      await resendVerificationEmail(pendingEmail);
      setResendNotice({
        tone: "success",
        text: "We sent another verification link. Check your inbox and spam folder.",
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

  if (pendingEmail) {
    return (
      <AuthShell
        title="Verify your email"
        subtitle="One quick step before opening your workspace."
        footer={
          <>
            Already verified?{" "}
            <Link href="/login" className="font-medium text-fg-strong underline decoration-accent underline-offset-4">
              Log in
            </Link>
          </>
        }
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-xl border border-line bg-white/[0.03] p-4">
            <MailCheck className="mt-0.5 h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
            <div className="space-y-1 text-[13.5px] leading-relaxed text-muted">
              <p className="font-medium text-fg-strong">Check your inbox</p>
              <p>
                If <span className="font-medium text-fg-strong">{pendingEmail}</span> is ready to activate, we sent a
                verification link there. Click the link to sign in to your workspace.
              </p>
            </div>
          </div>

          {resendNotice && <Notice tone={resendNotice.tone}>{resendNotice.text}</Notice>}

          <button
            type="button"
            disabled={resending}
            onClick={handleResend}
            className="btn btn-outline btn-lg w-full"
          >
            {resending && <LoaderCircle className="h-4 w-4 animate-spin" />}
            {resending ? "Sending…" : "Resend verification email"}
          </button>

          <button
            type="button"
            onClick={() => {
              setPendingEmail(null);
              setResendNotice(null);
            }}
            className="w-full text-center text-[13px] text-subtle transition-colors hover:text-fg-strong"
          >
            Use a different email address
          </button>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Create your workspace"
      subtitle="Start evaluating deployment failures in minutes."
      footer={
        <>
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-fg-strong underline decoration-accent underline-offset-4">
            Log in
          </Link>
        </>
      }
    >
      <GitHubSignInButton disabled={submitting} onError={setError} />
      <AuthDivider />

      <form onSubmit={handleSubmit} className="space-y-4">
        <Field label="Full name" htmlFor="name" hint="Your workspace is named after you. You can invite your team later.">
          <TextInput
            id="name"
            icon={User}
            autoComplete="name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ada Lovelace"
            aria-describedby="name-hint"
          />
        </Field>
        <Field label="Work email" htmlFor="email">
          <TextInput
            id="email"
            type="email"
            icon={Mail}
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@company.com"
          />
        </Field>
        <Field label="Password" htmlFor="password" hint="At least 8 characters.">
          <PasswordInput
            id="password"
            autoComplete="new-password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-describedby="password-hint"
          />
        </Field>

        {error && <Notice tone="error">{error}</Notice>}

        <p className="text-[12.5px] leading-relaxed text-subtle">
          By creating a workspace you agree to our{" "}
          <Link href="/terms" target="_blank" className="text-muted underline decoration-line-strong underline-offset-4 hover:text-fg-strong">
            Terms & Conditions
          </Link>{" "}
          and{" "}
          <Link href="/privacy" target="_blank" className="text-muted underline decoration-line-strong underline-offset-4 hover:text-fg-strong">
            Privacy Policy
          </Link>
          .
        </p>

        <button type="submit" disabled={submitting} className="btn btn-primary btn-lg w-full">
          {submitting && <LoaderCircle className="h-4 w-4 animate-spin" />}
          {submitting ? "Creating workspace…" : "Create workspace"}
        </button>
      </form>
    </AuthShell>
  );
}
