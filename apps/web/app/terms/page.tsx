import type { Metadata } from "next";
import Link from "next/link";
import { EmailLink, LegalLayout, LegalList, OwnerLink, type LegalSection } from "@/components/legal/LegalLayout";
import { MAX_RUNS_PER_INCIDENT, planById, REFUND_MAX_INVESTIGATIONS, REFUND_WINDOW_DAYS } from "@/lib/pricing";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Terms & Conditions — Viggilan",
  description: "The terms that govern your use of Viggilan, created and owned by Ram Krishna Yadav.",
};

const SECTIONS: LegalSection[] = [
  {
    id: "acceptance",
    title: "Acceptance of these terms",
    body: (
      <>
        <p>
          These Terms & Conditions (“Terms”) form a binding agreement between you and {SITE.owner.name}{" "}
          (“we”, “us”), the creator and owner of {SITE.name}, available at {SITE.url} and its subdomains
          (the “Service”).
        </p>
        <p>
          By creating a workspace, signing in, or otherwise using the Service, you confirm that you have read
          and agree to these Terms and to our <Link href="/privacy" className="text-fg underline decoration-accent underline-offset-4">Privacy Policy</Link>.
          If you use the Service for an organization, you confirm that you are authorized to bind it. If you
          do not agree, do not use the Service.
        </p>
      </>
    ),
  },
  {
    id: "service",
    title: "What Viggilan does",
    body: (
      <>
        <p>
          {SITE.name} is an AI copilot for deployment failures. With your permission it reads your recent
          GitHub deploys, Google Cloud logs and uploaded runbooks, and produces ranked root-cause hypotheses
          and suggested fixes. It can also monitor connected services and open incidents automatically.
        </p>
        <p>
          The Service is <strong className="font-medium text-fg">read-only</strong>: it does not deploy code,
          change infrastructure or run commands on your systems. Any fix it suggests is for you to review and
          run yourself.
        </p>
      </>
    ),
  },
  {
    id: "accounts",
    title: "Accounts and workspaces",
    body: (
      <>
        <LegalList
          items={[
            "You must provide accurate information and be at least 18 years old, or the age of majority where you live.",
            "You are responsible for everything that happens under your account and for keeping your password and connected credentials secure.",
            "Each account is given a workspace. Workspace members hold roles (viewer, responder, lead, admin) that control what they may do; workspace admins are responsible for who they invite.",
            "Tell us promptly if you suspect unauthorized access to your account.",
          ]}
        />
      </>
    ),
  },
  {
    id: "integrations",
    title: "Your connections and content",
    body: (
      <>
        <p>
          You may connect third-party systems such as GitHub and Google Cloud, and upload runbooks, documents
          and other content (“Your Content”). You keep all rights in Your Content and in your code, logs and
          documents.
        </p>
        <p>
          You grant us a limited, non-exclusive licence to access, store, process and send Your Content to our
          service providers (including AI model providers) solely to operate and improve the reliability of the
          Service for you. You confirm that you have the right to connect those systems and share that content,
          and that doing so does not breach your agreements with others.
        </p>
        <p>
          Grant the minimum access needed. We recommend a read-only Google Cloud role (such as Logs Viewer) and
          the narrowest GitHub access that works for you. You can disconnect an integration or delete Your
          Content at any time from your workspace settings.
        </p>
      </>
    ),
  },
  {
    id: "ai",
    title: "AI output and your responsibility",
    body: (
      <>
        <p>
          {SITE.name} uses large language models. AI output can be incomplete, outdated or wrong, even when it
          cites sources and states a confidence level.
        </p>
        <LegalList
          items={[
            "Treat every hypothesis and fix as a suggestion, not a guarantee. Verify it before acting, especially in production.",
            "You are solely responsible for decisions and changes you make based on the Service's output.",
            "Do not rely on the Service as your only incident-response tool, and do not use it where an error could cause harm to people or critical infrastructure without independent safeguards.",
          ]}
        />
      </>
    ),
  },
  {
    id: "acceptable-use",
    title: "Acceptable use",
    body: (
      <>
        <p>You agree not to:</p>
        <LegalList
          items={[
            "use the Service unlawfully, or connect systems or data you are not authorized to access;",
            "attempt to probe, scan, disrupt or bypass the security, rate limits or plan limits of the Service;",
            "access another workspace's data, or try to defeat workspace isolation;",
            "upload malware, or content that infringes others' rights or contains prompt-injection payloads meant to attack the Service or other users;",
            "resell, sublicense or provide the Service to third parties as a competing product, or reverse engineer it except where the law allows;",
            "use the Service to build or train a competing AI product.",
          ]}
        />
      </>
    ),
  },
  {
    id: "plans",
    title: "Plans, billing and refunds",
    body: (
      <>
        <p>
          Workspaces are assigned a plan that sets usage limits: monitored services, investigations per
          calendar month (UTC), and a cap of {MAX_RUNS_PER_INCIDENT} AI runs per incident. An incident counts as
          one investigation however many follow-up questions are asked. Every plan includes every feature.
        </p>
        <LegalList
          items={[
            <>
              <strong className="font-medium text-fg">Prices:</strong> Free is $0. Pro is ${planById("pro").priceUsd} USD
              per month. Team is ${planById("team").priceUsd} USD per month. Custom plans are priced by written
              agreement. Current prices and limits are always shown on our{" "}
              <Link href="/pricing" className="text-fg underline decoration-accent underline-offset-4">pricing page</Link>.
            </>,
            <>
              <strong className="font-medium text-fg">Billing:</strong> Paid plans are billed monthly in advance
              and renew automatically until cancelled. Payments are processed by our third-party payment
              provider; we do not store your card details. Applicable taxes may be added at checkout.
            </>,
            <>
              <strong className="font-medium text-fg">Cancellation:</strong> You may cancel at any time from your
              workspace settings. Cancellation takes effect at the end of the current billing period, and you
              keep your plan’s limits until then. We do not charge for partial months.
            </>,
            <>
              <strong className="font-medium text-fg">Refunds:</strong> If you are not satisfied, you may request
              a full refund within {REFUND_WINDOW_DAYS} days of your first payment for a paid plan, provided
              fewer than {REFUND_MAX_INVESTIGATIONS} investigations were used on that plan. Renewal payments are
              not refundable except where required by law. To request a refund, email us at <EmailLink />.
            </>,
            <>
              <strong className="font-medium text-fg">Failed payments:</strong> If a payment fails we may retry it
              and notify you. If it remains unpaid, your workspace may be moved to the Free plan; data is not
              deleted, but features above Free limits are paused.
            </>,
            <>
              <strong className="font-medium text-fg">Changes:</strong> We may change prices or limits with at least
              30 days’ notice. Changes apply from your next billing period and are never applied to a period
              you have already paid for.
            </>,
          ]}
        />
      </>
    ),
  },
  {
    id: "availability",
    title: "Availability and changes",
    body: (
      <p>
        We work to keep the Service available but do not promise uninterrupted or error-free operation. We may
        modify, suspend or discontinue features, and we may perform maintenance, at any time. Features marked
        as beta or early may change or be removed. Third-party outages (for example cloud, database, AI or
        GitHub providers) are outside our control.
      </p>
    ),
  },
  {
    id: "ip",
    title: "Intellectual property",
    body: (
      <>
        <p>
          The Service, including its software, design, text, graphics and the {SITE.name} name and logo, is
          created and owned by {SITE.owner.name} and protected by intellectual property laws. Except for the
          limited right to use the Service under these Terms, no rights are transferred to you.
        </p>
        <p>
          Feedback you send us may be used to improve the Service without obligation to you. The source code
          repository may be published under its own licence; that licence governs the code, while these Terms
          govern your use of the hosted Service.
        </p>
      </>
    ),
  },
  {
    id: "suspension",
    title: "Suspension and termination",
    body: (
      <>
        <p>
          You may stop using the Service and delete your workspace at any time. We may suspend or terminate
          access, with notice where practical, if you breach these Terms, put the Service or other users at
          risk, or if required by law.
        </p>
        <p>
          On termination your right to use the Service ends. We delete or anonymize Your Content within a
          reasonable period, except where we must keep it by law or for legitimate security and backup
          purposes. Sections that by their nature should survive (such as ownership, disclaimers, liability and
          governing law) continue to apply.
        </p>
      </>
    ),
  },
  {
    id: "disclaimer",
    title: "Disclaimer of warranties",
    body: (
      <p>
        To the fullest extent permitted by law, the Service is provided “as is” and “as available”, without
        warranties of any kind, whether express or implied, including merchantability, fitness for a
        particular purpose, accuracy, and non-infringement. We do not warrant that AI output will be correct,
        that it will identify every cause of a failure, or that the Service will meet your requirements.
      </p>
    ),
  },
  {
    id: "liability",
    title: "Limitation of liability",
    body: (
      <>
        <p>
          To the fullest extent permitted by law, {SITE.owner.name} will not be liable for any indirect,
          incidental, special, consequential or punitive damages, or for lost profits, revenue, data or
          goodwill, or for downtime or incidents in your systems, arising from your use of or inability to use
          the Service.
        </p>
        <p>
          Our total liability for any claim relating to the Service will not exceed the amount you paid us for
          the Service in the three months before the claim, or USD 50 if you have paid nothing. Some
          jurisdictions do not allow certain limits, so parts of this section may not apply to you.
        </p>
      </>
    ),
  },
  {
    id: "indemnity",
    title: "Indemnity",
    body: (
      <p>
        You agree to defend and hold harmless {SITE.owner.name} from claims, losses and costs (including
        reasonable legal fees) arising from Your Content, your breach of these Terms, or your violation of
        any law or third-party right.
      </p>
    ),
  },
  {
    id: "law",
    title: "Governing law and disputes",
    body: (
      <p>
        These Terms are governed by the laws of {SITE.owner.country}, without regard to conflict-of-law
        rules. We encourage you to contact us first to resolve any dispute informally. Subject to any
        mandatory consumer rights where you live, the courts of {SITE.owner.country} have jurisdiction over
        disputes that cannot be resolved informally.
      </p>
    ),
  },
  {
    id: "changes",
    title: "Changes to these terms",
    body: (
      <p>
        We may update these Terms from time to time. When we make material changes we will update the “Last
        updated” date above and, where appropriate, notify you in the product or by email. Continuing to use
        the Service after changes take effect means you accept the updated Terms.
      </p>
    ),
  },
  {
    id: "contact",
    title: "Contact",
    body: (
      <p>
        {SITE.name} is created and owned by <strong className="font-medium text-fg">{SITE.owner.name}</strong>.
        For questions about these Terms, or any legal request, email <EmailLink /> or reach out through{" "}
        <OwnerLink />.
      </p>
    ),
  },
];

export default function TermsPage() {
  return (
    <LegalLayout
      title="Terms & Conditions"
      intro={
        <p>
          Please read these terms carefully before using {SITE.name}. They explain what you can expect from the
          Service, what we expect from you, and how responsibility is shared.
        </p>
      }
      sections={SECTIONS}
    />
  );
}
