import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AuroraBackground } from "@/components/AuroraBackground";
import { SiteFooter } from "@/components/SiteFooter";
import { mailtoLink, SITE } from "@/lib/site";

export interface LegalSection {
  id: string;
  title: string;
  body: ReactNode;
}

/** Shared layout for the Terms and Privacy pages: sticky contents list plus numbered sections. */
export function LegalLayout({
  title,
  intro,
  sections,
}: {
  title: string;
  intro: ReactNode;
  sections: LegalSection[];
}) {
  return (
    <div className="relative min-h-dvh overflow-x-clip bg-ink">
      <AuroraBackground />
      <main className="relative mx-auto max-w-[1120px] px-4 pt-32 pb-24 sm:px-6 sm:pt-36">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-[13.5px] text-muted transition-colors hover:text-fg-strong"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to home
        </Link>

        <header className="mt-6 max-w-[720px]">
          <p className="text-[13px] font-medium text-accent-fg">Legal</p>
          <h1 className="mt-2 text-[36px] font-semibold tracking-[-0.03em] text-balance text-white sm:text-[46px]">
            {title}
          </h1>
          <p className="mt-3 text-[13.5px] text-subtle">Last updated {SITE.legalUpdated}</p>
          <div className="mt-5 text-[15.5px] leading-relaxed text-muted">{intro}</div>
        </header>

        <div className="mt-12 grid gap-10 lg:grid-cols-[240px_1fr]">
          <nav aria-label="Contents" className="lg:sticky lg:top-28 lg:self-start">
            <p className="text-[12.5px] font-semibold tracking-wide text-fg-strong uppercase">Contents</p>
            <ol className="mt-3 space-y-1.5 border-l border-line">
              {sections.map((section, i) => (
                <li key={section.id}>
                  <a
                    href={`#${section.id}`}
                    className="-ml-px block border-l border-transparent py-0.5 pl-3 text-[13.5px] text-muted transition-colors hover:border-accent hover:text-fg-strong"
                  >
                    {i + 1}. {section.title}
                  </a>
                </li>
              ))}
            </ol>
          </nav>

          <article className="max-w-[760px] space-y-10">
            {sections.map((section, i) => (
              <section key={section.id} id={section.id} className="scroll-mt-28">
                <h2 className="text-[20px] font-semibold tracking-[-0.015em] text-fg-strong">
                  <span className="mr-2 font-mono text-[14px] text-accent-fg">{String(i + 1).padStart(2, "0")}</span>
                  {section.title}
                </h2>
                <div className="legal-prose mt-3 space-y-3 text-[15px] leading-relaxed text-muted">
                  {section.body}
                </div>
              </section>
            ))}
          </article>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

export function LegalList({ items }: { items: ReactNode[] }) {
  return (
    <ul className="list-disc space-y-1.5 pl-5 marker:text-faint">
      {items.map((item, i) => (
        <li key={i}>{item}</li>
      ))}
    </ul>
  );
}

export function EmailLink() {
  return (
    <a
      href={mailtoLink()}
      className="font-medium text-fg underline decoration-accent underline-offset-4 hover:text-fg-strong"
    >
      {SITE.email}
    </a>
  );
}

export function OwnerLink() {
  return (
    <a
      href={SITE.owner.website}
      target="_blank"
      rel="noopener noreferrer"
      className="font-medium text-fg underline decoration-accent underline-offset-4 hover:text-fg-strong"
    >
      {SITE.owner.websiteLabel}
    </a>
  );
}
