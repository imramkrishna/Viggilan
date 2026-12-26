import type { Metadata } from "next";
import { EmailLink, LegalLayout, LegalList, OwnerLink, type LegalSection } from "@/components/legal/LegalLayout";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Privacy Policy — Viggilan",
  description: "How Viggilan collects, uses, protects and shares your data.",
};

const SECTIONS: LegalSection[] = [
  {
    id: "who",
    title: "Who we are",
    body: (
      <p>
        {SITE.name} ({SITE.url}) is created and owned by {SITE.owner.name}, who is the controller of the
        personal data described here. Contact details are in the last section of this policy.
      </p>
    ),
  },
  {
    id: "collect",
    title: "Data we collect",
    body: (
      <>
        <LegalList
          items={[
            <>
              <strong className="font-medium text-fg">Account data:</strong> your name, email address and a
              password hash, or your GitHub profile and email if you sign in with GitHub.
            </>,
            <>
              <strong className="font-medium text-fg">Workspace data:</strong> workspace name, members and roles,
              services you register, incidents, chats, hypotheses and suggested fixes.
            </>,
            <>
              <strong className="font-medium text-fg">Connected-system data:</strong> GitHub repository
              metadata, commits, diffs and documentation, and Google Cloud log entries, retrieved only from
              systems you connect and only when an investigation or monitoring check needs them.
            </>,
            <>
              <strong className="font-medium text-fg">Credentials you provide:</strong> access tokens and
              service-account keys, stored encrypted (see Security).
            </>,
            <>
              <strong className="font-medium text-fg">Documents you upload:</strong> runbooks and other files,
              and the text chunks and embeddings derived from them for search.
            </>,
            <>
              <strong className="font-medium text-fg">Usage data:</strong> counts of investigations and runs,
              and AI-call metadata (model, token counts and cost). We do not store prompts or answers in that
              usage ledger.
            </>,
            <>
              <strong className="font-medium text-fg">Technical data:</strong> a session cookie and standard
              server logs such as IP address and request details, used to keep you signed in and keep the
              Service secure.
            </>,
          ]}
        />
      </>
    ),
  },
  {
    id: "use",
    title: "How we use data",
    body: (
      <LegalList
        items={[
          "to provide the Service: authenticate you, run investigations, monitor services you enable and show results;",
          "to enforce plan limits and measure usage and AI cost, so the Service stays reliable and sustainable;",
          "to secure the Service, prevent abuse and debug problems;",
          "to communicate with you about your account and important changes;",
          "to comply with legal obligations.",
        ]}
      />
    ),
  },
  {
    id: "ai",
    title: "AI processing",
    body: (
      <>
        <p>
          To produce an investigation, relevant excerpts of your logs, code diffs, commit messages and runbook
          passages are sent to third-party AI models through OpenRouter. Before logs reach a model we redact
          tokens, keys and passwords, and we treat log and code content as untrusted data.
        </p>
        <p>
          We do not use Your Content to train our own models, and we select providers whose terms we
          reasonably expect not to train on API data; you should still avoid connecting systems whose content
          you are not permitted to share. Embeddings of your runbooks are created through the same provider
          to enable search.
        </p>
      </>
    ),
  },
  {
    id: "sharing",
    title: "Who we share data with",
    body: (
      <>
        <p>We do not sell your personal data. We share it only with service providers that help us run the Service:</p>
        <LegalList
          items={[
            "Google Cloud (hosting for the web app and API) and our virtual server (background worker);",
            "our managed PostgreSQL database and Redis queue providers;",
            "Cloudflare R2 or an equivalent S3-compatible object store (uploaded documents);",
            "OpenRouter and the AI model providers it routes to (investigation and embedding requests);",
            "our payment provider (Dodo Payments), which processes subscriptions and card payments; we never see or store your full card details;",
            "GitHub (sign-in and repository access you authorize).",
          ]}
        />
        <p>
          We may also disclose data if required by law or to protect rights, safety and the security of the
          Service, or in connection with a sale or reorganization of the Service, with notice to you.
        </p>
      </>
    ),
  },
  {
    id: "security",
    title: "Security",
    body: (
      <LegalList
        items={[
          "Integration secrets such as service-account keys are encrypted at rest with AES-256-GCM.",
          "Every workspace query runs under PostgreSQL row-level security scoped to your workspace.",
          "Traffic is encrypted in transit with HTTPS, and the Service requests read-only access to your systems.",
          "Access to production systems is limited and credentials are kept in managed secret stores.",
        ]}
      />
    ),
  },
  {
    id: "retention",
    title: "Retention and deletion",
    body: (
      <p>
        We keep your data while your account is active. You can remove integrations, documents, services and
        incidents from your workspace, and you can ask us to delete your account. After deletion we remove or
        anonymize your data within a reasonable period, except for limited records we must keep by law or for
        security, and encrypted backups that expire on their normal cycle.
      </p>
    ),
  },
  {
    id: "cookies",
    title: "Cookies",
    body: (
      <p>
        We use a strictly necessary, HTTP-only session cookie so you can stay signed in across{" "}
        {SITE.url.replace("https://", "")} and api.{SITE.url.replace("https://", "")}. We do not use
        advertising or cross-site tracking cookies.
      </p>
    ),
  },
  {
    id: "rights",
    title: "Your rights",
    body: (
      <>
        <p>
          Depending on where you live, you may have the right to access, correct, export or delete your
          personal data, to object to or restrict certain processing, and to withdraw consent. To exercise
          these rights, contact us; we will respond within a reasonable time and may need to verify your
          identity first.
        </p>
        <p>You can also revoke the access you granted at any time from your GitHub and Google Cloud settings.</p>
      </>
    ),
  },
  {
    id: "transfers",
    title: "International transfers",
    body: (
      <p>
        We are based in {SITE.owner.country}, and our infrastructure and providers operate in other countries,
        including the United States. By using the Service you understand that your data may be processed
        there, and we use reasonable safeguards when doing so.
      </p>
    ),
  },
  {
    id: "children",
    title: "Children",
    body: (
      <p>
        The Service is for professional use and is not directed at anyone under 18. We do not knowingly
        collect personal data from children.
      </p>
    ),
  },
  {
    id: "changes",
    title: "Changes to this policy",
    body: (
      <p>
        We may update this policy as the Service evolves. We will change the “Last updated” date and, for
        material changes, notify you in the product or by email.
      </p>
    ),
  },
  {
    id: "contact",
    title: "Contact",
    body: (
      <p>
        Questions or requests about your data? Email <EmailLink />, or reach {SITE.owner.name}, creator and
        owner of {SITE.name}, through <OwnerLink />.
      </p>
    ),
  },
];

export default function PrivacyPage() {
  return (
    <LegalLayout
      title="Privacy Policy"
      intro={
        <p>
          Your logs, code and runbooks are sensitive. This policy explains exactly what {SITE.name} collects,
          why, who sees it, and the controls you have.
        </p>
      }
      sections={SECTIONS}
    />
  );
}
