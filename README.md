# Viggilan — Autonomous Engineering Operations & Incident Copilot

**Viggilan** is a multi-tenant AI Engineering Operations & Incident Copilot built to handle the full lifecycle of on-call engineering work: answering operational questions with grounded runbook citations, investigating live production incidents across runbooks, GitHub commits, and platform logs, gating remediation actions behind role-based human-in-the-loop (HITL) approvals, and drafting blameless postmortems.

---

## Table of Contents

1. [Product Capabilities](#1-product-capabilities)
2. [System Architecture & LangGraph Workflow](#2-system-architecture--langgraph-workflow)
3. [Monorepo Structure & Package Responsibilities](#3-monorepo-structure--package-responsibilities)
4. [Database Architecture & Multi-Tenant Security](#4-database-architecture--multi-tenant-security)
5. [Backend API Surface (Controllers & Routes)](#5-backend-api-surface-controllers--routes)
6. [Model Layer, Usage Tracking & Plan Limits](#6-model-layer-usage-tracking--plan-limits)
7. [Document Ingestion & Hybrid Retrieval Pipeline](#7-document-ingestion--hybrid-retrieval-pipeline)
8. [Frontend Workspace & Copilot Interface](#8-frontend-workspace--copilot-interface)
9. [Environment Configuration](#9-environment-configuration)

---

## 1. Product Capabilities

Viggilan provides four integrated operational workflows inside a unified workspace:

1. **Ask Copilot (`ask` mode)** — Engineers ask operational or architectural questions and receive answers grounded in uploaded PDF runbooks, service catalog metadata, recent deployments, and past incident history, complete with verified source citations and confidence grading.
2. **Incident Investigation (`incident` mode)** — When an alert or production issue occurs, Viggilan autonomously queries runbooks, inspects recent GitHub commits and deployment diffs, correlates similar past incidents and platform logs, ranks root-cause hypotheses with confidence scores, and proposes a concrete remediation action.
3. **Human-in-the-Loop Approvals (`awaitApproval` -> `executeAction`)** — Every proposed remediation action pauses execution at a PostgreSQL-checkpointed LangGraph interrupt gate and creates a pending approval record. Authorized operators (`admin` or `lead`) review the payload in the Approvals Inbox or inline chat panel to approve or reject execution, backed by an idempotent action log.
4. **Blameless Postmortem Generation (`postmortem` mode)** — Once an incident is investigated or resolved, Viggilan synthesizes the incident timeline, root-cause hypotheses, and citations into a structured Markdown postmortem report with prioritized (`P0`, `P1`, `P2`) follow-up action items.

---

## 2. System Architecture & LangGraph Workflow

Viggilan separates its Next.js frontend, Express API server, asynchronous BullMQ document ingestion worker, and shared core/graph packages across a `pnpm` monorepo.

### 2.1 High-Level Architecture

```mermaid
flowchart TD
    Web["@viggilan/web (Next.js 16)<br/>Copilot Chat · Evidence Drawer · Incident Room · Approvals · Runbooks"] --> API["@viggilan/api (Express)<br/>Better Auth · RBAC Middleware · Controllers · Routes"]
    API --> Graph["@viggilan/graphs (LangGraph)<br/>Unified Stateful Copilot Workflow + PostgresSaver Checkpointer"]
    API --> S3["AWS S3 Storage<br/>PDF Runbook Objects"]
    API --> BullMQ["BullMQ + Redis<br/>Document Ingestion Queue"]
    BullMQ --> Worker["@viggilan/worker<br/>PDF Parser · Chunker · Embedding Indexer"]
    Worker --> Core["@viggilan/core<br/>Drizzle ORM · Hybrid Retrieval · Model Layer · GitHub & Log Adapters"]
    Graph --> Core
    Core --> PG[("Neon PostgreSQL + pgvector<br/>Forced Row-Level Security (RLS)")]
    Core --> OpenRouter["OpenRouter LLM & Embeddings<br/>Fast Tier · Strong Tier · Cost Callback Ledger"]
```

### 2.2 Unified LangGraph Topology (`@viggilan/graphs`)

All three operational modes (`ask`, `incident`, and `postmortem`) run through a single compiled LangGraph state machine persisted with `PostgresSaver`:

```mermaid
flowchart TD
    Start(["Start Invocation"]) --> Route["routeTask<br/>Initialize timeline & route by mode"]
    Route -- "ask or incident" --> Agent["agent<br/>Fast-tier tool-calling loop"]
    Route -- "postmortem" --> Postmortem["draftPostmortem<br/>Strong-tier Markdown + Action Items"]
    Agent -- "has tool_calls (up to 4 rounds)" --> Tools["runTools<br/>Execute tenant-scoped tools & collect evidence"]
    Tools --> Agent
    Agent -- "done & mode = ask" --> Synthesize["synthesizeAnswer<br/>Strong-tier cited answer synthesis"]
    Synthesize --> Verify["verifyGrounding<br/>Fast-tier hallucination & citation audit"]
    Verify --> EndNode(["End"])
    Agent -- "done & mode = incident" --> Hypotheses["formHypotheses<br/>Strong-tier ranked causes & proposed action"]
    Hypotheses -- "has proposedAction" --> Approval(["awaitApproval<br/>Pause at HITL interrupt() gate"])
    Hypotheses -- "no action needed" --> EndNode
    Approval -- "Command({ resume: approved })" --> Execute["executeAction<br/>Idempotent execution via action_log"]
    Approval -- "Command({ resume: rejected })" --> EndNode
    Execute --> EndNode
    Postmortem --> EndNode
```

### 2.3 Tenant-Scoped Agent Tools

Every tool in `@viggilan/graphs` is bound to the caller's authenticated `orgId` at creation time (never passed by the model) and automatically records retrieved artifacts into graph state for citation tracking:

| Tool Name | Purpose | Backing Module in `@viggilan/core` |
| :--- | :--- | :--- |
| **`search_runbooks`** | Hybrid semantic (`pgvector` cosine similarity) and full-text (`tsvector`) search with Reciprocal Rank Fusion (RRF) over indexed PDF documents. | `retrieval/search.ts` |
| **`lookup_service`** | Queries service tier, engineering owner, Slack channel, GitHub repository URL, and deployment platform from `ops_services`. | `ops/queries.ts` |
| **`get_recent_deploys`** | Combines deployment records from `ops_deploys` with live GitHub commits and file diffs fetched from the service's configured repository and branch. | `ops/queries.ts` & `ops/github.ts` |
| **`find_past_incidents`** | Searches historical incidents (`ops_past_incidents`) by service name and symptom keyword to surface prior root causes and resolution times. | `ops/queries.ts` |
| **`fetch_live_logs`** | Tails the most recent log entries for a service across configured cloud platforms (`cloud_run`, `aws_lambda`, `aws_ec2`, `render`, `vercel`, or `custom`). | `ops/logs.ts` |
| **`fetch_logs`** | Searches historical service logs over a configurable time window by severity level and keyword. | `ops/logs.ts` |
| **`web_search`** | Queries public vendor status pages, CVEs, and framework documentation via Firecrawl when internal telemetry is insufficient. | `config/firecrawl.ts` |
| **`web_scrape`** | Scrapes a specific public documentation or status URL into Markdown with untrusted-content wrapping. | `config/firecrawl.ts` |

---

## 3. Monorepo Structure & Package Responsibilities

| Workspace Path | Package Name | Responsibilities |
| :--- | :--- | :--- |
| **`apps/web`** | `@viggilan/web` | Next.js 16 App Router frontend featuring the Viggilan Copilot chat workspace, collapsible Evidence Drawer, Add Service modal, Incident Room, Approvals Inbox, Runbooks & Budget manager, Postmortem Editor, and Better Auth login/signup flows. |
| **`apps/api`** | `@viggilan/api` | Express HTTP server organized into `controllers/`, `middleware/`, and `routes/`. Handles Better Auth sessions, RBAC role enforcement, S3 PDF uploads, BullMQ job enqueueing, and LangGraph execution/resumption. |
| **`apps/worker`** | `@viggilan/worker` | Background BullMQ worker (`injestionQueue`) that downloads uploaded PDF runbooks from their public S3 URL, extracts and chunks text, generates 1536-dimensional embeddings, and stores searchable chunks in PostgreSQL. |
| **`packages/core`** | `@viggilan/core` | Shared foundational library: Drizzle ORM schema and migrations, forced PostgreSQL RLS transaction wrappers (`withOrgContext`, `withUserContext`), OpenRouter model factory and cost ledger callbacks, hybrid retrieval queries, S3 & Firecrawl clients, GitHub commit fetcher, and the Google Cloud Logging reader (Cloud Run and GCP VM logs, authenticated with an encrypted service account JSON key). |
| **`packages/graphs`** | `@viggilan/graphs` | Unified LangGraph workflow (`ViggilanState`), `PostgresSaver` checkpointer setup, system prompts, tenant-bound tool definitions, and modular graph nodes (`routeTask`, `agent`, `runTools`, `synthesizeAnswer`, `verifyGrounding`, `formHypotheses`, `awaitApproval`, `executeAction`, `draftPostmortem`). |
| **`packages/shared`** | `@viggilan/shared` | Shared TypeScript interfaces and constants across workspaces. |
| **`specs/`** | Engineering Specs | Living repo review (`00`) and numbered design specifications (`01`–`11`) covering Octokit & GitHub OAuth, HITL Approvals, Live Logs, UI State Sync, GitHub Webhooks, Evaluation Harness, Security & Threat Model, Streaming, Feedback & Observability, Local Setup/Testing/CI, and the Integrations Roadmap. See [`specs/README.md`](./specs/README.md). |

---

## 4. Database Architecture & Multi-Tenant Security

Viggilan uses Neon PostgreSQL with `pgvector` and Drizzle ORM. Every tenant-owned table enforces strict database-level isolation via `ENABLE ROW LEVEL SECURITY` and `FORCE ROW LEVEL SECURITY`.

### 4.1 Core Database Tables (`packages/core/src/db/schema.ts`)

| Table | Purpose | Isolation & Key Attributes |
| :--- | :--- | :--- |
| **`user`, `session`, `account`, `verification`** | Better Auth identity, session tokens, and credential storage. | Managed by Better Auth Drizzle adapter; automatic workspace provisioning hook on user creation. |
| **`orgs`** | Tenant workspaces created automatically on signup, each on a plan (`free`, `pro` or `team`). | Primary tenant anchor (`id`, `name`, `plan`). No RLS. No endpoint writes `plan`. |
| **`members`** | Maps users to organizations with RBAC roles (`viewer`, `responder`, `lead`, `admin`). | Forced RLS (`org_isolation` and `members_self_select`). |
| **`documents`** | Metadata for uploaded PDF runbooks (`name`, `mimeType`, `size`, `storageKey`, `contentHash`, `status`). | Forced RLS; SHA-256 `contentHash` prevents duplicate uploads per org. |
| **`document_chunks`** | Parsed text chunks with `vector(1536)` embeddings and HNSW cosine index. | Forced RLS; cascades on parent document deletion. |
| **`ops_services`** | Service catalog storing `name`, `tier`, `owner`, `slackChannel`, `repoUrl`, `githubBranch`, `platform` (`cloud_run` or `gcp_vm`), and `platformConfig` (where the service's logs live in GCP). | Forced RLS; unique index on `(org_id, name)`. |
| **`ops_deploys`** | Deployment history (`service`, `sha`, `author`, `deployedAt`, `configDiff`, `status`). | Forced RLS. |
| **`ops_past_incidents`** | Historical incidents (`service`, `severity`, `summary`, `rootCause`, `resolution`, `timeToResolveMinutes`). | Forced RLS. |
| **`incidents`** | Active and resolved copilot incident investigations (`threadId`, `title`, `severity`, `status`, `openedBy`). | Forced RLS; links directly to LangGraph checkpoint `threadId`. |
| **`approvals`** | Pending and decided HITL remediation actions (`incidentId`, `action`, `decision`, `decidedBy`, `decidedAt`). | Forced RLS. |
| **`action_log`** | Idempotency ledger (`idempotencyKey` primary key, `orgId`, `result`) preventing duplicate external executions on retry. | Forced RLS. |
| **`investigation_runs`** | One row per run of the investigation graph (`incidentId`, `threadId`, `status`, `counted`, `startedAt`). An incident's first successful run is `counted` as one of the month's investigations; follow-ups aren't. | Forced RLS; `incident_id` is set null when the incident is deleted, so deleting it can't give an investigation back. |
| **`llm_usage`** | Append-only ledger of every AI call (`purpose`, `model`, `inputTokens`, `outputTokens`, `costUsd` from OpenRouter's `usage.cost`). Linked to a run by `threadId`. No prompts or answers. | Forced RLS. |

---

## 5. Backend API Surface (Controllers & Routes)

The Express server in `apps/api/src/` separates route definitions (`src/routes/`), middleware (`src/middleware/`), and business logic (`src/controllers/`):

| Endpoint | Controller | Role Required | Description |
| :--- | :--- | :--- | :--- |
| **`ALL /api/auth/*`** | Better Auth Handler | Public | Handles email/password sign-up and sign-in, GitHub OAuth social login and account linking (`/api/auth/sign-in/social`, `/api/auth/link-social`), session management, and automatic org provisioning (new workspaces start on the `free` plan). |
| **`GET /api/me`** | `getMeController` | `viewer+` | Returns the authenticated user's profile, active `orgId`, `orgName`, RBAC `role`, and `githubConnected` status. |
| **`POST /api/docs/upload`** | `uploadDocController` | `responder+` | Validates PDF upload via Multer, deduplicates by SHA-256 hash, uploads to S3, saves a pending row, and enqueues BullMQ ingestion. |
| **`GET /api/docs`** | `listDocsController` | `viewer+` | Lists all documents for the active organization with their public S3 URLs and indexing status. |
| **`DELETE /api/docs/:id`** | `deleteDocController` | `lead+` | Deletes a document and cascades deletion to all associated vector chunks. |
| **`POST /api/ask`** | `askCopilotController` | `viewer+` | Runs the LangGraph workflow in `ask` mode and returns the grounded answer, citations, confidence, and execution timeline. |
| **`GET /api/incidents`** | `listIncidentsController` | `viewer+` | Lists all incidents for the organization ordered by most recent. |
| **`GET /api/incidents/:id`** | `getIncidentByIdController` | `viewer+` | Returns a single incident along with all associated approval records. |
| **`POST /api/incidents`** | `createIncidentController` | `responder+` | Creates an incident record and runs the LangGraph `incident` investigation up to the HITL approval gate. Returns `402` when the workspace has no investigations left this month, or the incident has used its 10 AI runs. |
| **`POST /api/incidents/:id/postmortem`** | `generatePostmortemController` | `responder+` | Runs the LangGraph `postmortem` workflow for an incident and returns Markdown + prioritized action items. |
| **`GET /api/approvals`** | `listApprovalsController` | `viewer+` | Lists approvals for the organization (optionally filtered by `pending`, `approved`, or `rejected`). |
| **`POST /api/approvals/:id/decide`** | `decideApprovalController` | `lead+` | Records an `approved` or `rejected` decision and resumes the paused LangGraph thread via `Command({ resume })`. |
| **`GET /api/ops/services`** | `listServicesController` | `viewer+` | Lists all registered operational services for the organization. |
| **`POST /api/ops/services`** | `upsertServiceController` | `responder+` | Creates or updates a service (`name`, `tier`, `owner`, `slackChannel`, `repoUrl`, `githubBranch`, `platform`, `platformConfig`, `monitoringEnabled`). Returns `402` when turning on monitoring would go over the plan's monitored services. |
| **`GET /api/ops/deploys`** | `listDeploysController` | `viewer+` | Returns recent database deploys merged with live GitHub commits and past incidents. |
| **`GET /api/usage`** | `getUsageController` | `viewer+` | Returns the workspace's plan, its investigations and monitored services used against their limits, and when the count resets. Never includes dollar costs. |

---

## 6. Model Layer, Usage Tracking & Plan Limits

LLM and embedding models live in `packages/core/src/llm/`; usage and plans live in `packages/core/src/usage/` (Spec 15):

1. **Two-Tier Model Routing (`getModel.ts`)** — `createTierModels` provisions a **Fast tier** (`google/gemini-2.5-flash-lite` with fallback `qwen/qwen-2.5-coder-32b-instruct` via OpenRouter) for tool calling, and a **Strong tier** (`qwen/qwen-2.5-72b-instruct` with fallback `meta-llama/llama-3.3-70b-instruct` via OpenRouter) for hypothesis ranking. Every caller passes `orgId` and what the call is for.
2. **Cost Ledger (`usageRecorder.ts`, `getEmbeddingModel.ts`)** — A LangChain callback on each chat model reads the model, tokens and OpenRouter's `usage.cost` when a call ends, and inserts one `llm_usage` row. Embeddings do the same through a small `OpenAIEmbeddings` subclass. Viggilan keeps no price table, and a failed insert is logged without breaking the investigation.
3. **Plans & Limits (`usage/plans.ts`)** — The `PLANS` constant sets each plan's monitored services and investigations per month (Free 1/10, Pro 10/100, Team 30/500). One incident counts as one investigation, however many follow-ups it gets, up to 10 AI runs. A month is a calendar month in UTC. `runInvestigation` records every run through `startInvestigationRun`, which locks the workspace's `orgs` row so two runs can't take the last investigation. At the limit, people get `402` and the log monitor still opens incidents but skips the AI investigation.
4. **Usage Report** — `pnpm usage:report [YYYY-MM]` prints one line per workspace: monitored services, investigations, runs per investigation, average and highest cost per investigation, indexing cost, total cost, and calls with no cost. Compare its total with OpenRouter's activity page each month.
5. **Changing a Plan** — Until payments exist, change a workspace's plan by hand: `UPDATE orgs SET plan = 'pro' WHERE id = '…';`. Keep a monthly credit limit on the production OpenRouter key as the last line of defence.

---

## 7. Document Ingestion & Hybrid Retrieval Pipeline

1. **Deduplicated Upload** — When an operator uploads a PDF runbook (`POST /api/docs/upload` or via the chat attachment button), the API computes its SHA-256 content hash, checks `checkIfDocumentExists`, uploads the file to S3, and enqueues `{ documentUrl, documentId, orgId }` into the BullMQ `injestion` queue.
2. **Background Worker Processing** — `@viggilan/worker` consumes the queue with exponential backoff retries (`attempts: 2`), downloads and parses the PDF via `pdf-parse`, splits text into overlapping chunks via `@langchain/textsplitters`, embeds all chunks in batches with `openai/text-embedding-3-small`, and marks the document `indexed` (or `failed` with an error message).
3. **Hybrid Search with RRF** — At query time, `hybridSearch` executes both dense vector similarity (`pgvector` cosine distance) and PostgreSQL full-text search (`plainto_tsquery`) inside the tenant's RLS context and fuses rankings via Reciprocal Rank Fusion (RRF).

---

## 8. Frontend Workspace & Copilot Interface

The Next.js 16 application (`apps/web`) provides a dark, minimal operational workspace:

- **Ask Viggilan (Copilot Chat)** — Full-height conversational copilot supporting `Ask Copilot`, `Incident`, and `Postmortem` modes, severity selection (`SEV-1` to `SEV-3`), quick slash-command chips (`/runbooks`, `/deploys`, `/live-logs`, `/web`), direct `.pdf` runbook attachment uploads, collapsible execution traces, inline citation cards, interactive HITL approval cards, and a slide-over **Evidence Drawer** displaying sources, logs, and GitHub deploy diffs.
- **Add Service Modal** — Interactive configuration modal for registering services with GitHub repository auto-detection (`repoUrl` + `githubBranch`) and Google Cloud log settings (`Cloud Run` service or `GCP VM` instance).
- **Incident Room** — Displays active incident status steps (`Triage`, `Investigate`, `Rank causes`, `Awaiting approval`, `Resolve`), ranked root-cause hypotheses with confidence bars, evidence snippets, and live timeline notes.
- **Approvals Inbox** — Role-gated queue for reviewing proposed tickets, Slack status updates, and follow-up actions with one-click Approve or Reject execution.
- **Runbooks** — Lists indexed PDF runbooks with live status indicators, and supports uploading or deleting runbooks.
- **Settings → Plan & usage** — Shows the workspace's plan, a bar for investigations and one for monitored services (amber at 80%, red at 100%), and when the count resets. No dollar amounts.
- **Postmortems** — Interactive Markdown preview and editor that drafts blameless postmortems and action items from any investigated incident.

---

## 9. Environment Configuration

Configure the following environment variables in `.env`:

| Variable | Description |
| :--- | :--- |
| **`DATABASE_URL`** | Neon PostgreSQL connection string (with `pgvector` enabled). |
| **`REDIS_Host` / `REDIS_PORT` / `REDIS_Password`** | Redis connection details for BullMQ background worker queues. |
| **`OPENROUTER_API_KEY`** | API key for OpenRouter (powers Fast/Strong chat models and `text-embedding-3-small`). |
| **`BETTER_AUTH_SECRET` & `BETTER_AUTH_URL`** | Secret key and base URL (`http://localhost:4000`) for Better Auth session signing. |
| **`S3_REGION`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`, `S3_BUCKET_NAME`** | AWS S3 credentials and bucket name for storing uploaded PDF runbooks. |
| **`FIRECRAWL_API_KEY`** | API key for Firecrawl web search and scraping tools. |
| **`GITHUB_TOKEN`** | Server fallback GitHub Personal Access Token used by Octokit (`createOctokit`) for public repository commits/diffs at 5,000 requests/hour when a workspace has not connected a GitHub OAuth account. |
| **`GITHUB_CLIENT_ID` & `GITHUB_CLIENT_SECRET`** | GitHub OAuth App credentials used by Better Auth so registered users can sign in with or link their GitHub account for private repository access. |
| **`NEXT_PUBLIC_API_URL`** | Frontend base URL pointing to the Express API server (`http://localhost:4000`). |
