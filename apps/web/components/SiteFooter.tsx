import Image from "next/image";
import Link from "next/link";
import { Mail } from "lucide-react";
import { GitHubIcon, GITHUB_URL } from "@/components/Icons";
import { mailtoLink, SITE } from "@/lib/site";

const COLUMNS: { heading: string; links: { href: string; label: string; external?: boolean }[] }[] = [
  {
    heading: "Product",
    links: [
      { href: "/#features", label: "Features" },
      { href: "/#how-it-works", label: "How it works" },
      { href: "/pricing", label: "Pricing" },
      { href: "/#security", label: "Security" },
    ],
  },
  {
    heading: "Company",
    links: [
      { href: "/about", label: "About" },
      { href: "/contact", label: "Contact" },
      { href: SITE.owner.website, label: "Ram Krishna Yadav", external: true },
      { href: GITHUB_URL, label: "GitHub", external: true },
    ],
  },
  {
    heading: "Legal",
    links: [
      { href: "/terms", label: "Terms & Conditions" },
      { href: "/terms#plans", label: "Billing & Refunds" },
      { href: "/privacy", label: "Privacy Policy" },
    ],
  },
  {
    heading: "Account",
    links: [
      { href: "/login", label: "Log in" },
      { href: "/signup", label: "Create workspace" },
    ],
  },
];

/** Marketing and legal pages footer, with ownership credit. */
export function SiteFooter() {
  return (
    <footer className="relative border-t border-line">
      <div className="mx-auto max-w-[1120px] px-4 py-14 sm:px-6">
        <div className="grid gap-10 lg:grid-cols-[1.4fr_2fr]">
          <div>
            <Link href="/" className="flex items-center gap-2">
              <Image src="/viggilan.svg" alt="" width={22} height={22} className="h-[22px] w-[22px]" />
              <span className="text-[15px] font-semibold text-fg-strong">{SITE.name}</span>
            </Link>
            <p className="mt-3 max-w-[320px] text-[13.5px] leading-relaxed text-muted">{SITE.tagline}</p>
            <a
              href={mailtoLink()}
              className="mt-3 flex w-fit items-center gap-2 text-[13.5px] text-muted transition-colors hover:text-fg-strong"
            >
              <Mail className="h-3.5 w-3.5" aria-hidden="true" />
              {SITE.email}
            </a>
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Viggilan on GitHub"
              className="btn btn-outline btn-sm mt-5 rounded-full"
            >
              <GitHubIcon className="h-4 w-4" />
              Star on GitHub
            </a>
          </div>

          <nav aria-label="Footer" className="grid grid-cols-2 gap-8 sm:grid-cols-4">
            {COLUMNS.map((column) => (
              <div key={column.heading}>
                <h2 className="text-[12.5px] font-semibold tracking-wide text-fg-strong uppercase">
                  {column.heading}
                </h2>
                <ul className="mt-3.5 space-y-2.5">
                  {column.links.map((link) => (
                    <li key={link.label}>
                      {link.external ? (
                        <a
                          href={link.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[13.5px] text-muted transition-colors hover:text-fg-strong"
                        >
                          {link.label}
                        </a>
                      ) : (
                        <Link
                          href={link.href}
                          className="text-[13.5px] text-muted transition-colors hover:text-fg-strong"
                        >
                          {link.label}
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-line pt-6 text-[13px] text-subtle sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {SITE.year} {SITE.name}. Created and owned by{" "}
            <a
              href={SITE.owner.website}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-muted underline decoration-line-strong underline-offset-4 hover:text-fg-strong"
            >
              {SITE.owner.name}
            </a>{" "}
            (
            <a
              href={SITE.owner.website}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-fg-strong"
            >
              {SITE.owner.websiteLabel}
            </a>
            ). All rights reserved.
          </p>
          <p>Made in {SITE.owner.country}</p>
        </div>
      </div>
    </footer>
  );
}
