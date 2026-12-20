"use client";

import { useEffect, useState } from "react";
import { LoaderCircle, Settings, TriangleAlert, X } from "lucide-react";
import { GitHubIcon } from "@/components/Icons";
import {
  connectGitHubAccount,
  listIntegrations,
  type AuthUser,
} from "@/lib/api";
import type { IntegrationProvider, OrgIntegrationRow } from "@/types/viggilan";

const PROVIDER_LABEL: Record<IntegrationProvider, string> = {
  gcp: "Google Cloud",
  vercel: "Vercel",
  render: "Render",
  aws: "AWS",
  cloudflare: "Cloudflare",
  ssh: "VPS (SSH)",
};

interface ConnectionHealthBannerProps {
  user: AuthUser;
  onOpenSettings: () => void;
}

/**
 * Surfaces lost GitHub OAuth access or failing cloud log connections anywhere in the dashboard,
 * so users don't have to inspect worker logs to learn a credential stopped working.
 */
export function ConnectionHealthBanner({ user, onOpenSettings }: ConnectionHealthBannerProps) {
  const [brokenConnections, setBrokenConnections] = useState<OrgIntegrationRow[]>([]);
  const [reconnecting, setReconnecting] = useState(false);
  const [dismissedGitHub, setDismissedGitHub] = useState(false);
  const [dismissedCloud, setDismissedCloud] = useState(false);

  useEffect(() => {
    let active = true;
    listIntegrations()
      .then((rows) => {
        if (!active) return;
        setBrokenConnections(rows.filter((r) => r.status === "error"));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const showGitHub = user.githubStatus === "error" && !dismissedGitHub;
  const showCloud = brokenConnections.length > 0 && !dismissedCloud;

  if (!showGitHub && !showCloud) return null;

  const reconnectGitHub = async () => {
    setReconnecting(true);
    try {
      await connectGitHubAccount();
    } catch {
      setReconnecting(false);
    }
  };

  const firstBroken = brokenConnections[0];

  return (
    <div className="shrink-0 space-y-2 border-b border-line bg-sidebar/60 px-4 py-2.5 sm:px-6">
      {showGitHub && (
        <div
          role="alert"
          className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-amber-500/25 bg-amber-500/10 px-3.5 py-2 text-[13px] text-amber-100"
        >
          <TriangleAlert className="h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
          <p className="min-w-0 flex-1 leading-snug">
            <span className="font-medium">GitHub access was lost.</span>{" "}
            <span className="text-amber-200/85">
              {user.githubLastError ??
                "Repo doc syncing and commit lookups are paused until you reconnect."}
            </span>
          </p>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={reconnectGitHub}
              disabled={reconnecting}
              className="btn btn-primary btn-sm"
            >
              {reconnecting ? (
                <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <GitHubIcon className="h-3.5 w-3.5" />
              )}
              {reconnecting ? "Redirecting…" : "Reconnect GitHub"}
            </button>
            <button
              type="button"
              onClick={() => setDismissedGitHub(true)}
              aria-label="Dismiss GitHub warning"
              className="cursor-pointer rounded-md p-1 text-amber-200/70 hover:bg-white/[0.06] hover:text-amber-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {showCloud && firstBroken && (
        <div
          role="alert"
          className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-rose-500/25 bg-rose-500/10 px-3.5 py-2 text-[13px] text-rose-100"
        >
          <TriangleAlert className="h-4 w-4 shrink-0 text-rose-300" aria-hidden="true" />
          <p className="min-w-0 flex-1 leading-snug">
            <span className="font-medium">
              {brokenConnections.length === 1
                ? `${PROVIDER_LABEL[firstBroken.provider]} connection "${firstBroken.name}" failed.`
                : `${brokenConnections.length} cloud connections have errors.`}
            </span>{" "}
            {brokenConnections.length === 1 && firstBroken.lastError && (
              <span className="text-rose-200/85">{firstBroken.lastError}</span>
            )}
          </p>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenSettings}
              className="btn btn-outline btn-sm border-rose-400/30 text-rose-100 hover:bg-rose-500/15"
            >
              <Settings className="h-3.5 w-3.5" />
              Fix in Settings
            </button>
            <button
              type="button"
              onClick={() => setDismissedCloud(true)}
              aria-label="Dismiss cloud connection warning"
              className="cursor-pointer rounded-md p-1 text-rose-200/70 hover:bg-white/[0.06] hover:text-rose-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
