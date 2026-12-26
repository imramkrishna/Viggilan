import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ExternalLink, Globe, Layers, Mail, Server, ShieldCheck, type LucideIcon } from "lucide-react";
import { AuroraBackground } from "@/components/AuroraBackground";
import { GitHubIcon, GITHUB_URL } from "@/components/Icons";
import { SiteFooter } from "@/components/SiteFooter";
import { mailtoLink, SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "About — Viggilan",
  description: "Viggilan is created and owned by Ram Krishna Yadav.",
};

const PRINCIPLES: { icon: LucideIcon; title: string; body: string }[] = [
  {
    icon: ShieldCheck,
    title: "Trust before cleverness",
    body: "Read-only access, redacted secrets and cited answers. An on-call engineer should be able to verify every claim.",
  },
  {
    icon: Layers,
    title: "Your runbooks first",
    body: "Fixes should follow your own playbooks and your real deploy history, not generic advice.",
  },
  {
    icon: Server,
    title: "Built for production",
    body: "Serverless web and API, an always-on worker, row-level tenant isolation and usage limits from day one.",
  },
];

export default function AboutPage() {
  return (
    <div className="relative min-h-dvh overflow-x-clip bg-ink">
      <AuroraBackground />
      <main className="relative mx-auto max-w-[1120px] px-4 pt-32 pb-24 sm:px-6 sm:pt-40">
        <div className="max-w-[720px]">
          <p className="text-[13px] font-medium text-accent-fg">About</p>
          <h1 className="mt-2 text-[38px] leading-[1.1] font-semibold tracking-[-0.03em] text-balance text-white sm:text-[52px]">
            Software for the worst minutes of an engineer’s week.
          </h1>
          <p className="mt-5 text-[17px] leading-relaxed text-muted">
            {SITE.name} exists because the hardest part of a failed deploy is rarely the fix. It is finding
            what changed, reading the right logs and remembering what the runbook says. {SITE.name} does that
            digging, shows its sources and hands you ranked causes and fixes you can run.
          </p>
        </div>

        <section className="mt-14 grid gap-4 md:grid-cols-3">
          {PRINCIPLES.map(({ icon: Icon, title, body }) => (
            <article key={title} className="rounded-2xl border border-line bg-white/[0.02] p-6">
              <span className="icon-tile">
                <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
              </span>
              <h2 className="mt-4 text-[16px] font-semibold text-fg-strong">{title}</h2>
              <p className="mt-1.5 text-[14px] leading-relaxed text-muted">{body}</p>
            </article>
          ))}
        </section>

        <section className="relative mt-14 overflow-hidden rounded-3xl border border-line bg-gradient-to-b from-white/[0.035] to-transparent p-6 sm:p-10">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -left-20 h-72 w-96 rounded-full bg-[radial-gradient(closest-side,rgb(229_107_78/0.16),transparent)]"
          />
          <div className="relative grid items-center gap-8 md:grid-cols-[260px_minmax(0,1fr)] md:gap-12">
            {/* A 1px warm gradient frame around the portrait. */}
            <div className="mx-auto w-full max-w-[260px] rounded-[24px] bg-gradient-to-b from-accent/60 via-white/[0.12] to-white/[0.04] p-px shadow-[0_30px_70px_-35px_rgba(229,107,78,0.55)] md:mx-0">
              <Image
                src={SITE.owner.photo}
                alt={`Portrait of ${SITE.owner.name}`}
                width={800}
                height={800}
                sizes="260px"
                className="aspect-square w-full rounded-[23px] object-cover"
              />
            </div>

            <div>
              <p className="text-[13px] font-medium text-accent-fg">Creator and owner</p>
              <h2 className="mt-2 text-[28px] font-semibold tracking-[-0.025em] text-fg-strong sm:text-[32px]">
                {SITE.owner.name}
              </h2>
              <p className="mt-1 text-[14px] text-subtle">
                {SITE.owner.role} · {SITE.owner.country}
              </p>
              <p className="mt-4 max-w-[560px] text-[15px] leading-relaxed text-muted">
                Software developer from {SITE.owner.country}. {SITE.name} is designed, built and operated by{" "}
                {SITE.owner.name}, who owns the product, its brand and its source code. Every message sent to{" "}
                {SITE.name} is read by the person who builds it.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <a href={mailtoLink()} className="btn btn-primary">
                  <Mail className="h-4 w-4" aria-hidden="true" />
                  {SITE.email}
                </a>
                <a
                  href={SITE.owner.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-outline"
                >
                  <Globe className="h-4 w-4" aria-hidden="true" />
                  {SITE.owner.websiteLabel}
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
                <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer" className="btn btn-outline">
                  <GitHubIcon className="h-4 w-4" />
                  Viggilan on GitHub
                </a>
              </div>
            </div>
          </div>
        </section>

        <div className="mt-14 flex flex-wrap gap-3">
          <Link href="/signup" className="btn btn-primary btn-lg">
            Create your workspace
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link href="/contact" className="btn btn-outline btn-lg">
            Contact us
          </Link>
          <Link href="/terms" className="btn btn-outline btn-lg">
            Terms & Conditions
          </Link>
          <Link href="/privacy" className="btn btn-outline btn-lg">
            Privacy Policy
          </Link>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
