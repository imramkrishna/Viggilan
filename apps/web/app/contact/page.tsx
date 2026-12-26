import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  CreditCard,
  ExternalLink,
  Globe,
  LifeBuoy,
  Mail,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";
import { AuroraBackground } from "@/components/AuroraBackground";
import { GitHubIcon, GITHUB_URL } from "@/components/Icons";
import { SiteFooter } from "@/components/SiteFooter";
import { CopyButton } from "@/components/ui/CopyButton";
import { REFUND_WINDOW_DAYS } from "@/lib/pricing";
import { mailtoLink, SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Contact — Viggilan",
  description: `Contact Viggilan about plans, custom pricing, billing, support or your data. Email ${SITE.email}.`,
};

/** What people write about. Each opens an email with the subject filled in. */
const TOPICS: { id: string; icon: LucideIcon; title: string; body: string; subject: string; cta: string }[] = [
  {
    id: "custom-plans",
    icon: Building2,
    title: "Custom plans",
    body: "Need more than Team? Tell us how many services you run and how many incidents you expect each month.",
    subject: "Custom plan for my workspace",
    cta: "Ask about Custom",
  },
  {
    id: "billing",
    icon: CreditCard,
    title: "Billing & refunds",
    body: `Invoices, plan changes, and refund requests within ${REFUND_WINDOW_DAYS} days of your first payment.`,
    subject: "Billing question",
    cta: "Email billing",
  },
  {
    id: "support",
    icon: LifeBuoy,
    title: "Product & setup",
    body: "Help connecting GitHub, your cloud logs or runbooks, and anything that isn't working as expected.",
    subject: "Support request",
    cta: "Get help",
  },
  {
    id: "privacy",
    icon: ShieldCheck,
    title: "Privacy & legal",
    body: "Data requests, security questions, and anything about our Terms or Privacy Policy.",
    subject: "Privacy or legal request",
    cta: "Send a request",
  },
];

export default function ContactPage() {
  return (
    <div className="relative min-h-dvh overflow-x-clip bg-ink">
      <AuroraBackground />
      <main className="relative mx-auto max-w-[1120px] px-4 pt-32 pb-24 sm:px-6 sm:pt-40">
        <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)] lg:gap-14">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-line bg-white/[0.04] px-3 py-1 text-[12.5px] font-medium text-muted backdrop-blur">
              <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />
              Contact
            </span>
            <h1 className="mt-5 text-[38px] leading-[1.06] font-semibold tracking-[-0.035em] text-balance text-white sm:text-[54px]">
              Talk to the person <span className="text-gradient-warm">building Viggilan</span>
            </h1>
            <p className="mt-5 max-w-[560px] text-[17px] leading-relaxed text-muted">
              Questions about plans, billing, your data or a custom setup? Send us an email. Every message is
              read by the person who builds {SITE.name}.
            </p>

            {/* The address itself, the main thing on this page. */}
            <div className="mt-10 rounded-[22px] bg-gradient-to-b from-accent/70 via-accent/20 to-white/[0.06] p-px shadow-[0_40px_100px_-50px_rgba(229,107,78,0.7)]">
              <div className="relative overflow-hidden rounded-[21px] bg-panel p-6 sm:p-8">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-[radial-gradient(90%_100%_at_30%_0%,rgb(229_107_78/0.16),transparent_70%)]"
                />
                <div className="relative">
                  <div className="flex items-center gap-3">
                    <span className="icon-tile">
                      <Mail className="h-[18px] w-[18px]" aria-hidden="true" />
                    </span>
                    <p className="text-[14px] font-medium text-muted">Email us</p>
                  </div>
                  <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-2">
                    <a
                      href={mailtoLink()}
                      className="text-[26px] font-semibold tracking-[-0.025em] break-all text-fg-strong decoration-accent/60 underline-offset-[6px] hover:underline sm:text-[32px]"
                    >
                      {SITE.email}
                    </a>
                    <CopyButton text={SITE.email} label="Copy address" />
                  </div>
                  <p className="mt-2 text-[13.5px] text-subtle">
                    For sales, billing, support, privacy and legal questions.
                  </p>
                  <a href={mailtoLink()} className="btn btn-accent btn-lg mt-7 w-full sm:w-auto">
                    Send an email
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </a>
                </div>
              </div>
            </div>
          </div>

          <aside className="rounded-[22px] border border-line bg-panel p-6 sm:p-7" aria-label="Who you'll reach">
            <Image
              src={SITE.owner.photo}
              alt={`Portrait of ${SITE.owner.name}`}
              width={800}
              height={800}
              sizes="(min-width: 1024px) 380px, 100vw"
              className="aspect-[4/3] w-full rounded-2xl object-cover object-[50%_12%]"
            />
            <p className="mt-6 text-[13px] font-medium text-accent-fg">Who you&apos;ll reach</p>
            <h2 className="mt-1.5 text-[22px] font-semibold tracking-[-0.02em] text-fg-strong">{SITE.owner.name}</h2>
            <p className="mt-1 text-[14px] text-subtle">
              {SITE.owner.role} · {SITE.owner.country}
            </p>
            <p className="mt-3 text-[14px] leading-relaxed text-muted">
              Designs, builds and runs {SITE.name}, from the investigation engine to billing.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <a
                href={SITE.owner.website}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-outline btn-sm"
              >
                <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                {SITE.owner.websiteLabel}
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
              <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer" className="btn btn-outline btn-sm">
                <GitHubIcon className="h-3.5 w-3.5" />
                GitHub
              </a>
            </div>
          </aside>
        </div>

        <section className="mt-24" aria-labelledby="topics-heading">
          <h2 id="topics-heading" className="text-[24px] font-semibold tracking-[-0.02em] text-fg-strong">
            What can we help with?
          </h2>
          <p className="mt-2 text-[15px] text-muted">Pick a topic and your email starts with the right subject.</p>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {TOPICS.map(({ id, icon: Icon, title, body, subject, cta }) => (
              // `target:` highlights the card a link jumped to, e.g. /contact#custom-plans from Pricing.
              <article
                key={id}
                id={id}
                className="group flex scroll-mt-28 flex-col rounded-[18px] border border-line bg-white/[0.02] p-6 transition-colors hover:border-line-strong target:border-accent/50 target:bg-accent/[0.05]"
              >
                <span className="icon-tile">
                  <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                </span>
                <h3 className="mt-4 text-[15px] font-semibold text-fg-strong">{title}</h3>
                <p className="mt-1.5 flex-1 text-[14px] leading-relaxed text-muted">{body}</p>
                <a
                  href={mailtoLink(subject)}
                  className="mt-5 inline-flex items-center gap-1.5 text-[13.5px] font-medium text-accent-fg transition-colors hover:text-fg-strong"
                >
                  {cta}
                  <ArrowRight
                    className="h-3.5 w-3.5 transition-transform motion-safe:group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </a>
              </article>
            ))}
          </div>
        </section>

        <p className="mt-12 text-[13.5px] text-subtle">
          Looking for answers first? See the{" "}
          <Link href="/pricing#faq" className="text-muted underline decoration-line-strong underline-offset-4 hover:text-fg-strong">
            pricing FAQ
          </Link>
          ,{" "}
          <Link href="/terms" className="text-muted underline decoration-line-strong underline-offset-4 hover:text-fg-strong">
            Terms & Conditions
          </Link>{" "}
          or{" "}
          <Link href="/privacy" className="text-muted underline decoration-line-strong underline-offset-4 hover:text-fg-strong">
            Privacy Policy
          </Link>
          .
        </p>
      </main>
      <SiteFooter />
    </div>
  );
}
