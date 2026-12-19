# Spec 15: Usage Tracking & Plan Limits

**Status:** Planned
**Phases:** Phase 1 records what every workspace uses and blocks nothing. Phase 2 adds plans and enforces their limits. Payments come later, in their own spec.

---

## 1. Problem

Viggilan will charge a monthly price per workspace, based on the number of monitored services, with a set number of AI investigations included. Three things are missing:

- **Nobody knows what an investigation costs.** The README describes a cost ledger (`model_usage`) and a monthly budget (`tenant_budgets`), but migration `0005_v1_drop_unused_tables.sql` dropped both tables and the code that used them is gone. `createTierModels` still accepts `orgId`, `threadId` and `node`, and ignores them.
- **Most AI use has no limit.** Automatic investigations are capped at 5 per workspace per hour (`apps/worker/src/jobs/monitorOrg.ts`). That still allows about 3,600 a month. `POST /api/incidents` has no cap.
- **A workspace has no plan.** `orgs` holds only an ID, a name and a creation date.

## 2. Solution

### 2.1 Plans

| Plan | Monitored services | Investigations per month |
| :--- | ---: | ---: |
| `free` | 1 | 10 |
| `pro` | 10 | 100 |
| `team` | 30 | 500 |

These numbers are starting guesses. Phase 1's data replaces them (section 2.6).

- Limits belong to the **workspace**, not to each user. Members are unlimited on every plan.
- The limits live in code, in one `PLANS` constant. The database stores only the plan's name.
- A month is a **calendar month in UTC**. The payments spec can switch it to the customer's billing date, because one function (`currentPeriod`) decides it.

### 2.2 What counts as one investigation

**One incident counts as one investigation, however many follow-up questions are asked about it.** Nobody should have to weigh up a follow-up question during an outage.

Each question runs the whole graph again, so follow-ups cost real money. An incident therefore gets **at most 10 AI runs**: the first one plus 9 more.

| Situation | Counts? |
| :--- | :--- |
| First run on an incident, started by a person or by the monitor | Yes |
| Follow-up question on the same incident | No, but it uses one of the incident's 10 runs |
| A run that fails | No. The incident counts when a later run on it succeeds. |
| The worker's automatic retry after a failure | The same rules: the failed run is released, then the retry counts |
| The monitor opens an incident but doesn't investigate it | No |
| Chat titles, document indexing, log reads, monitoring checks | No |

### 2.3 What happens at the limit

**Monitoring never stops because of the investigation limit.** Viggilan keeps reading logs, opening incidents and updating their timelines. Only the AI part pauses.

| Limit reached | What the user sees |
| :--- | :--- |
| Investigations, automatic incident | The incident opens as usual. Its timeline gets an `investigation_skipped` event, and its chat gets a message: "Viggilan opened this incident but didn't investigate it. This workspace has used all 10 investigations for December. The count resets on 1 January (UTC)." |
| Investigations, started by a person | `402` with the same explanation. No incident is created. |
| 10 runs on one incident | `402`: "This incident has used its 10 AI runs. Start a new evaluation to continue." |
| Monitored services | `402` when turning monitoring on for one more service: "The Free plan monitors 1 service. Turn off monitoring for another service first." The service isn't saved. |

Follow-up questions on an incident that already counted keep working after the monthly limit is reached, up to its 10 runs.

### 2.4 Recording every AI call

OpenRouter returns the exact cost of each call in `usage.cost`, with no extra request parameter ([usage accounting docs](https://openrouter.ai/docs/use-cases/usage-accounting)). The installed `@langchain/openai` 1.8.0 keeps that object in `response_metadata.usage`. **Viggilan stores that number and keeps no price table of its own**, so a price change or a fallback to another model can't make the ledger wrong.

| Source | How it's recorded |
| :--- | :--- |
| Chat models: agent, hypotheses, chat title | A LangChain callback handler attached to each model in `createTierModels`. On `handleLLMEnd` it reads `model_name`, `usage.prompt_tokens`, `usage.completion_tokens` and `usage.cost`, then inserts one row. All three call sites already pass `orgId`, `threadId` and `node`. |
| Embeddings: document indexing and runbook search | LangChain's `OpenAIEmbeddings` throws the usage away and has no callbacks. A small subclass overrides its protected `embeddingWithRetry`, which receives the full response, and inserts one row per request. |

- **Calls link to a run through `thread_id`.** Every run already has its own LangGraph thread, and the chat title call uses the same ID.
- Embedding rows have no `thread_id`. At $0.02 per million tokens, search queries don't change the cost of an investigation.
- **Recording must never break an investigation.** If the insert fails, it's logged and the run continues.

### 2.5 Counting without races

Two investigations can start at the same moment when one is left. `startInvestigationRun` settles this in one `withOrgContext` transaction:

1. Lock the workspace's `orgs` row with `FOR NO KEY UPDATE` and read its plan. Other requests for that workspace wait for a few milliseconds. This lock, unlike `FOR UPDATE`, doesn't block inserts that reference the org.
2. Count all of the incident's runs, including failed ones. At 10, throw `PlanLimitError`.
3. If the incident already has a counted run, insert this one with `counted = false`.
4. Otherwise, count the workspace's counted runs this month. At the limit, throw `PlanLimitError`. Below it, insert this run with `counted = true`.

When the run ends, `finishInvestigationRun` sets its status. A failure also sets `counted` back to `false`.

`runInvestigation` in `packages/graphs/src/investigate.ts` calls both functions. The API and the worker both go through it, so no caller can skip the count.

```mermaid
flowchart TD
    Person["Person: POST /api/incidents"] --> Check
    Monitor["Monitor: investigate job"] --> Check
    Check{"checkInvestigationAllowed"}
    Check -- "limit reached, person" --> Refuse["402, nothing created"]
    Check -- "limit reached, monitor" --> Skip["investigation_skipped event<br/>+ message in the incident's chat"]
    Check -- "allowed" --> Run["runInvestigation"]
    Run --> Start["startInvestigationRun<br/>(locks, counts, inserts the run)"]
    Start --> Graph["LangGraph run<br/>each AI call → llm_usage row"]
    Graph --> Finish["finishInvestigationRun<br/>succeeded, or failed and not counted"]
```

`checkInvestigationAllowed` is the same check without the lock or the insert. It runs first, so a refused request creates nothing. If another run takes the last investigation between the two checks, `startInvestigationRun` still refuses, and the caller handles the error the same way.

### 2.6 Choosing the real limits

**Estimate, to be replaced by Phase 1 data.** At OpenRouter's listed prices on 2026-12-17, a run that uses all 6 tool rounds costs about **$0.02**. This assumes about 100,000 input tokens for the agent (Gemini 2.5 Flash Lite, $0.10 per million) and 20,000 for the hypotheses (Qwen 2.5 72B, $0.36 per million).

| Plan | Typical month: every investigation used, 3 runs each | Worst case: 10 runs each |
| :--- | ---: | ---: |
| `free` | $0.60 | $2 |
| `pro` | $6 | $20 |
| `team` | $30 | $100 |

Follow-ups start from scratch today: earlier messages aren't passed to the graph. If that changes, each follow-up will cost more and this table must be redone.

Run Phase 1 for 2–4 weeks with real workspaces, then read `pnpm usage:report` and set the limits so that:
- the typical month's AI cost stays under about 20% of the plan's price, and
- most active workspaces fit inside the plan meant for them.

---

## 3. Changes

### 3.1 Data

**Phase 1 migration** (`0011`). Both tables get forced RLS with the same `org_isolation` policy as `incident_events`.

| `investigation_runs` | Notes |
| :--- | :--- |
| `id` uuid | Primary key |
| `org_id` uuid | References `orgs`, cascade on delete |
| `incident_id` uuid, nullable | References `incidents`, **set null** on delete, so deleting an incident can't give an investigation back |
| `thread_id` text, unique | The run's LangGraph thread |
| `status` text | `running`, `succeeded` or `failed` |
| `counted` boolean | Whether this run uses one of the month's investigations |
| `started_at`, `finished_at` timestamptz | `started_at` decides the month |

Indexes: `(org_id, started_at)` for rows where `counted` is true, and `(incident_id)`.

| `llm_usage` | Notes |
| :--- | :--- |
| `id` uuid | Primary key |
| `org_id` uuid | References `orgs`, cascade on delete |
| `thread_id` text, nullable | Matches `investigation_runs.thread_id` |
| `purpose` text | `agent`, `formHypotheses`, `generateChatTitle`, `embedDocs` or `embedQuery` |
| `model` text | The model that answered, which may be the fallback |
| `input_tokens`, `output_tokens` integer | |
| `cost_usd` numeric(12,8), nullable | `usage.cost` from OpenRouter. Null if the response had none, so missing costs stay visible instead of counting as $0. |
| `created_at` timestamptz | |

Indexes: `(org_id, created_at)` and `(thread_id)`. The app only inserts rows, and never updates or deletes them.

**Phase 2 migration** (`0012`) adds `orgs.plan` (text, not null). It adds the column with default `team`, so existing workspaces keep working as they do today, then changes the default to `free` for new signups. Both statements are safe to run twice. The signup hook in `apps/api/src/auth.ts` needs no change.

### 3.2 Core (`packages/core`)

| Module | Phase | Change |
| :--- | :---: | :--- |
| `usage/` (new) | 1 | `recordLlmUsage`, `startInvestigationRun`, `finishInvestigationRun`, `currentPeriod`, `getUsageReport`. In Phase 1, `startInvestigationRun` sets `counted` correctly but never refuses. |
| `usage/` | 2 | The `PLANS` constant, `checkInvestigationAllowed`, `getPlanUsage`, and the refusals in `startInvestigationRun`. |
| `llm/getModel.ts` | 1 | `orgId` and `node` become required. Attaches the usage callback to the primary and the fallback model. The unused `graph` option is removed. |
| `llm/getEmbeddingModel.ts` | 1 | Takes `orgId` and `purpose`, and returns the recording subclass. |
| `runbooks/chunking.ts` | 1 | `embedChunks(orgId, chunks)`. Its two callers are `ingestDocument.ts` and `syncRepoDocs.ts`. |
| `errors.ts` | 2 | `PlanLimitError`, next to `InvalidInputError`. |
| `services/queries.ts` | 2 | `upsertOpsService` checks the limit only when monitoring is being **turned on** for a service that doesn't have it yet. It locks the `orgs` row first, as in section 2.5. |

### 3.3 Graphs and worker

| File | Phase | Change |
| :--- | :---: | :--- |
| `packages/graphs/src/investigate.ts` | 1 | Starts the run before the graph and finishes it after the answer is saved. Any error on the way marks the run failed and is thrown again. |
| `apps/worker/src/scripts/usageReport.ts` (new) | 1 | `pnpm usage:report [YYYY-MM]`. One line per workspace: monitored services, investigations, runs per investigation, average and highest cost per investigation, indexing cost, total cost, and the number of calls with no cost. It reads each workspace inside its own `withOrgContext`, because RLS blocks cross-workspace queries. |
| `apps/worker/src/jobs/investigateIncident.ts` | 2 | Calls `checkInvestigationAllowed` before writing `investigation_started`. On `PlanLimitError`, it writes the skipped event and the chat message, then finishes normally, so BullMQ doesn't retry. |

The cap of 5 automatic investigations per hour stays. It stops one bad hour from using up a whole month.

### 3.4 API (`apps/api`)

| Endpoint | Phase | Change |
| :--- | :---: | :--- |
| `POST /api/incidents` | 2 | Calls `checkInvestigationAllowed` before `findOrOpenIncident`. `PlanLimitError` becomes `402`. |
| `POST /api/ops/services` | 2 | `PlanLimitError` becomes `402`. |
| `GET /api/usage` (new, `viewer+`) | 2 | The plan and how much of it is used. It never includes dollar costs. |

```json
{
  "plan": "free",
  "resetsAt": "2027-01-01T00:00:00.000Z",
  "investigations": { "used": 7, "limit": 10 },
  "monitoredServices": { "used": 1, "limit": 1 }
}
```

### 3.5 Web (`apps/web`, Phase 2)

The chat, the New incident dialog and the service dialog already show the API's error text, so the `402` messages appear without extra work.

| Component | Change |
| :--- | :--- |
| `SettingsView.tsx` | A **Plan & usage** section: plan name, one bar for each limit, and the reset date. A bar turns amber at 80% and red at 100%. |
| `chat/ViggilanCopilotChat.tsx` | With no investigations left, a new chat shows a notice and its composer is disabled. Otherwise the refused question would leave an empty chat in the sidebar. Chats with an incident stay usable. |
| `ops/ServicePlatformModal.tsx` | The monitoring toggle shows "1 of 1 monitored services used". It's disabled at the limit, unless this service is already monitored. |

### 3.6 Setup and docs

- Set a monthly credit limit on the production OpenRouter key. It's the last line of defence if a bug gets past the limits in this spec.
- Until payments exist, change a workspace's plan by hand: `UPDATE orgs SET plan = 'pro' WHERE id = '…';`
- Update README sections 4.1, 5 and 6, which still describe the dropped ledger and the $250 budget.

---

## 4. Security

- **Tenant isolation.** Both new tables use forced RLS, and every query also filters by `org_id`. The org always comes from the session or the job, never from the request body.
- **Plans can't be changed through the API.** No endpoint writes `orgs.plan`.
- **No content is stored.** `llm_usage` holds token counts and costs, never prompts, answers or log text.
- **Costs stay internal.** Customers see counts. Only the report shows dollars.

## 5. Non-goals

- Payments, invoices, a pricing page, trials and self-serve upgrades. They get the next spec.
- Extra investigation packs. Easy to add later by raising a workspace's monthly limit.
- Limits on documents, storage or members. Phase 1 records indexing costs, so the data will show whether document limits are needed.
- Emails or Slack messages when a workspace gets close to its limit.
- Turning monitoring off after a downgrade. Services already monitored stay on, and no more can be turned on. The payments spec decides what a downgrade does.
- Preventing one person from opening several free workspaces.

## 6. Failure Cases

| Failure | Expected behavior |
| :--- | :--- |
| Saving an `llm_usage` row fails | Logged. The investigation continues. |
| OpenRouter's response has no `cost` | The row is saved with `cost_usd` null, and the report counts it as missing. |
| A model call times out or fails | No row, because there is no response to read. OpenRouter may still charge for it, so compare the report's total with OpenRouter's activity page each month. |
| The primary model fails and the fallback answers | One row, with the fallback's name and cost. |
| The investigation fails | The run is marked `failed` and isn't counted. |
| The API or worker crashes during a run | The run stays `running` and counted. Asking again on the same incident doesn't count a second time. |
| Two investigations start with one left | One runs. The other gets `402`, or is skipped if it's automatic. |
| The month changes during a run | The run belongs to the month it started in. |
| A follow-up in January on an incident counted in December | Doesn't count again. |
| A workspace has more monitored services than its plan allows | They all stay monitored and can be edited. Turning on another one returns `402`. |
| `GET /api/usage` fails | The chat and service dialog work as they do today. The API still enforces the limits. |

## 7. Acceptance Criteria

**Phase 1**
- [ ] An investigation with 3 tool rounds creates one `investigation_runs` row, 4 `agent` rows and 1 `formHypotheses` row, all with the same `thread_id`.
- [ ] Indexing a PDF and syncing a repo's docs both create `embedDocs` rows with a cost.
- [ ] Over a full day, the report's total is within 5% of the cost on OpenRouter's activity page. This also confirms that `usage.cost` is in US dollars, which OpenRouter's docs call "credits".
- [ ] An investigation still finishes when inserting into `llm_usage` fails (covered by a test).
- [ ] A failed run has `counted = false`. A follow-up on a counted incident has `counted = false`.
- [ ] No request is refused and no investigation is skipped because of this phase.
- [ ] Org B can't read org A's rows in either table (covered by a database test).

**Phase 2**
- [ ] Two simultaneous requests with one investigation left produce exactly one run (covered by a database test).
- [ ] A Free workspace's 11th investigation returns `402` and creates no incident. A follow-up on a counted incident still works.
- [ ] The 11th run on one incident returns `402`.
- [ ] At the limit, the monitor still opens an incident, with an `investigation_skipped` event and a chat message, and makes no AI call.
- [ ] A Free workspace can't turn on monitoring for a second service, but can edit the one it already monitors.
- [ ] Existing workspaces are on `team` after the migration. A new signup is on `free`.
- [ ] Counts return to 0 at 00:00 UTC on the 1st (covered by a test of `currentPeriod`).
- [ ] Settings shows the plan, both limits and the reset date, and no dollar amounts.

## 8. Open Questions

1. **Should existing workspaces start on `team`?** The spec assumes yes, so nobody loses anything when limits turn on.
2. **Is one incident the right unit?** Counting every run is simpler, but a Free user who asks 3 questions per incident would run out after about 3 incidents.
