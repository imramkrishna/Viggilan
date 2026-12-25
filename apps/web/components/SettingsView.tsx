"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  CircleCheck,
  CircleDashed,
  Cloud,
  Flame,
  Gauge,
  LoaderCircle,
  Rocket,
  Terminal,
  Triangle,
  TriangleAlert,
  User,
  Zap,
} from "lucide-react";
import { GitHubIcon } from "@/components/Icons";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { Notice } from "@/components/ui/Notice";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { connectGitHubAccount, type AuthUser } from "@/lib/api";
import { IntegrationsSettingsPanel } from "./ops/IntegrationsSettingsPanel";
import { PlanUsagePanel } from "./PlanUsagePanel";

import type { IntegrationProvider } from "@/types/viggilan";

type Section = "profile" | "plan" | IntegrationProvider;

const SECTIONS = [
  { value: "profile" as const, label: "Profile", icon: User },
  { value: "plan" as const, label: "Plan & usage", icon: Gauge },
  { value: "gcp" as const, label: "Google Cloud", icon: Cloud },
  { value: "vercel" as const, label: "Vercel", icon: Triangle },
  { value: "render" as const, label: "Render", icon: Rocket },
  { value: "aws" as const, label: "AWS Lambda", icon: Zap },
  { value: "cloudflare" as const, label: "Cloudflare", icon: Flame },
  { value: "ssh" as const, label: "VPS (SSH)", icon: Terminal },
];

const ROLE_LABEL: Record<AuthUser["role"], string> = {
  admin: "Admin",
  lead: "Lead",
  responder: "Responder",
  viewer: "Viewer",
};

export function SettingsView({ user }: { user: AuthUser }) {
  // Dodo sends admins back here after checkout with ?billing=returning: open straight on the plan.
  const returningFromCheckout = useSearchParams().get("billing") === "returning";
  const [section, setSection] = useState<Section>(returningFromCheckout ? "plan" : "profile");

  return (
    <div className="space-y-6">
      <SegmentedControl
        label="Settings section"
        options={SECTIONS}
        value={section}
        onChange={setSection}
        className="w-fit"
      />
      {section === "profile" && <ProfileSection user={user} />}
      {section === "plan" && (
        <PlanUsagePanel isAdmin={user.role === "admin"} returningFromCheckout={returningFromCheckout} />
      )}
      {section !== "profile" && section !== "plan" && (
        <IntegrationsSettingsPanel key={section} provider={section} />
      )}
    </div>
  );
}

function ProfileSection({ user }: { user: AuthUser }) {
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const connected = Boolean(user.githubConnected);
  const githubNeedsReconnect = connected && user.githubStatus === "error";

  const connectGitHub = async () => {
    setConnecting(true);
    setError(null);
    try {
      await connectGitHubAccount();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't start GitHub authorization.");
      setConnecting(false);
    }
  };

  const details = [
    { label: "Name", value: user.name || "—" },
    { label: "Email", value: user.email },
    { label: "Workspace", value: user.orgName },
  ];

  return (
    <div className="space-y-5">
      <Card title="Profile" description="Your account in this workspace." icon={User}>
        <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
          {details.map(({ label, value }) => (
            <div key={label} className="min-w-0">
              <dt className="text-[12.5px] text-subtle">{label}</dt>
              <dd className="mt-1 truncate text-[14px] text-fg" title={value}>
                {value}
              </dd>
            </div>
          ))}
          <div>
            <dt className="text-[12.5px] text-subtle">Role</dt>
            <dd className="mt-1">
              <Badge tone="accent">{ROLE_LABEL[user.role]}</Badge>
            </dd>
          </div>
        </dl>
      </Card>

      <Card
        title="GitHub"
        description="Lets Viggilan read commits and diffs from your private repositories."
        icon={GitHubIcon}
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <Badge
              tone={githubNeedsReconnect ? "danger" : connected ? "success" : "neutral"}
              icon={githubNeedsReconnect ? TriangleAlert : connected ? CircleCheck : CircleDashed}
            >
              {githubNeedsReconnect ? "Needs reconnect" : connected ? "Connected" : "Not connected"}
            </Badge>
            <p className="text-[13px] text-subtle">
              {githubNeedsReconnect
                ? "GitHub rejected the saved token. Reconnect to resume repo sync."
                : connected
                  ? "Public and private repositories are readable."
                  : "Public repositories work without connecting."}
            </p>
          </div>
          <button
            type="button"
            onClick={connectGitHub}
            disabled={connecting}
            className={`btn shrink-0 ${connected && !githubNeedsReconnect ? "btn-outline" : "btn-primary"}`}
          >
            {connecting ? (
              <LoaderCircle className="h-4 w-4 animate-spin" />
            ) : (
              <GitHubIcon className="h-4 w-4" />
            )}
            {connecting
              ? "Redirecting…"
              : githubNeedsReconnect
                ? "Reconnect GitHub"
                : connected
                  ? "Reconnect"
                  : "Connect GitHub"}
          </button>
        </div>
        {githubNeedsReconnect && user.githubLastError && (
          <Notice tone="error" className="mt-4">
            {user.githubLastError}
          </Notice>
        )}
        {error && (
          <Notice tone="error" className="mt-4">
            {error}
          </Notice>
        )}
      </Card>
    </div>
  );
}
