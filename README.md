# AI Ops Agent

[![CI](https://github.com/Youssef548/ai-ops-agent/actions/workflows/ci.yml/badge.svg)](https://github.com/Youssef548/ai-ops-agent/actions/workflows/ci.yml)

An AI operations assistant for e-commerce support teams, in development. The goal: ask _"why did order #1042 fail to sync?"_ and get the cause, backed by evidence from the order's payments and sync history, plus a proposed fix (a refund or a re-sync). A fix runs only after a person approves it, and it runs exactly once. The same tools will be available to any AI assistant through a Model Context Protocol (MCP) server.

**Stack:** Node.js 22 · TypeScript · Express 5 · PostgreSQL 17 · zod · pino · Vitest · Docker Compose · GitHub Actions. Planned: LLM tool calling (Anthropic and OpenAI), the MCP TypeScript SDK, a Next.js UI.

> **Status: milestone M0 of six is complete (`v0.1`).** The service foundation, database schema, tests, Docker setup and CI are built. The agent, its tools, the approval flow and the MCP server are not built yet; they arrive in milestones M1 to M5 (see [Roadmap](#roadmap)).

## Contents

- [What runs today](#what-runs-today)
- [Target design](#target-design)
- [Safety design](#safety-design)
- [Limitations and threat model](#limitations-and-threat-model)
- [How correctness will be measured](#how-correctness-will-be-measured)
- [Architecture](#architecture)
- [Getting started](#getting-started)
- [Engineering decisions](#engineering-decisions)
- [Roadmap](#roadmap)

## What runs today

- An Express 5 API with separate liveness (`/health`) and readiness (`/ready`) checks, validated configuration and graceful shutdown.
- A PostgreSQL schema for orders, payments, sync events, actions, audit log and agent runs, with constraints that reject invalid actions, statuses, currencies and refunds.
- 30 tests that run against a real PostgreSQL database, locally and in CI.
- Architecture rules checked on every lint and CI run (see [Architecture](#architecture)).
- A Docker Compose stack: database, a one-shot migration step, and the app.

```console
$ curl -s localhost:3000/health
{"status":"ok"}
$ curl -s localhost:3000/ready
{"status":"ready"}

$ pnpm test
 ✓ actions table safety constraints › rejects a second action with the same idempotency_key
 ✓ actions table safety constraints › rejects an action with a status outside the allowed list ('paid')
 ✓ actions table safety constraints › defaults a new action to 'proposed' with a generated idempotency_key
 ✓ health and readiness › GET /health returns 200 ok
 ✓ health and readiness › GET /ready returns 200 ready against the test database
 ✓ health and readiness › GET /ready returns 503 when the database query fails
 ✓ health and readiness › unknown route returns 404
 ✓ health and readiness › malformed JSON body returns 400 with an error string
 ✓ currency format › rejects orders.currency 'usd'
 ✓ currency format › rejects orders.currency 'US'
 ✓ currency format › rejects orders.currency 'USDX'
 ✓ currency format › rejects orders.currency 'U1D'
 ✓ currency format › accepts 'USD' and stores exactly three characters
 ✓ currency format › rejects payments.currency 'usd'
 ✓ currency format › rejects payments.currency 'US'
 ✓ currency format › accepts payments.currency 'EUR' without padding
 ✓ refund amount › rejects refunded_cents greater than amount_cents
 ✓ refund amount › accepts refunded_cents equal to amount_cents
 ✓ status CHECK constraints › rejects an unknown orders.status and accepts a valid one
 ✓ status CHECK constraints › rejects an unknown payments.status and accepts a valid one
 ✓ status CHECK constraints › rejects an unknown sync_events.status and accepts a valid one
 ✓ one open action per order and type › rejects a second open action with the same (order_id, type)
 ✓ one open action per order and type › allows a new open action once the first is 'done'
 ✓ one open action per order and type › allows a new open action once the first is 'rejected'
 ✓ one open action per order and type › allows an open action of a different type on the same order
 ✓ non-negative money columns › rejects a negative orders.total_cents
 ✓ non-negative money columns › rejects a negative payments.amount_cents
 ✓ non-negative money columns › rejects a negative payments.refunded_cents
 ✓ indexes are usable by the planned queries › serves an order timeline from sync_events_order_created_idx
 ✓ indexes are usable by the planned queries › serves the failed-orders list from orders_failed_created_idx (literal 'failed')
      Tests  30 passed (30)
```

## Target design

What milestones M1 to M5 build:

1. A support person asks a question in the web UI, or an external AI assistant calls the MCP server.
2. The agent loop sends the question and the tool definitions to an LLM, runs the tools the model requests, and feeds the results back to the model, for up to 8 steps.
3. Four **read tools** gather evidence: `get_order`, `list_sync_events`, `search_failed_orders`, `get_order_actions`.
4. The answer cites its evidence (event ids, error codes). When a fix is needed, the agent calls `propose_refund` or `propose_resync`, which only **creates a proposal**.
5. A person approves or rejects the proposal in an approvals inbox that shows the facts from the database, not the model's wording.
6. A separate worker executes approved actions against the payment or marketplace client and records the outcome in the audit log.

The e-commerce store is simulated but realistic: seeded orders, payments and sync events covering six failure types, such as a marketplace rate limit (HTTP 429), a duplicate webhook, an expired API token and a currency mismatch.

## Safety design

A refund moves money, so no single component can both decide on a refund and pay it.

| Risk                                                    | Protection                                                                                                                                                 | Status                                                                                                          |
| ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| The model pays on its own, or is talked into it         | The model gets read tools and _propose_ tools only. No tool executes a payment.                                                                            | Not built yet (M2–M3)                                                                                           |
| An entry point skips the business rules                 | The HTTP routes, the agent and the MCP server all call the same feature service; a route may not call a `repo.ts` directly.                                | **Built**: import rules fail CI                                                                                 |
| Code other than the worker calls the payment client     | Only `src/worker/` may import `src/clients/` (rule `only-worker-executes`).                                                                                | **Built** as a CI rule; it checks direct imports, and starts guarding real code when `clients/` is written (M3) |
| Invalid action data                                     | `actions.status` must be one of six values; `actions.idempotency_key` is unique; money columns cannot be negative.                                         | **Built** in the schema, all covered by tests. Allowed status _transitions_ are enforced in M3                  |
| Duplicate open proposals for the same order             | A partial unique index on open actions (`proposed`, `approved`, `executing`), one per order and type.                                                      | **Built** and tested                                                                                            |
| A refund larger than paid minus earlier refunds         | A database CHECK (`refunded_cents <= amount_cents`) and, later, a check in the actions service against earlier refunds.                                    | Database CHECK **built** and tested; service check in M3                                                        |
| Approve clicked twice, two workers, a crash mid-payment | A conditional status update, `SELECT … FOR UPDATE SKIP LOCKED`, and the action's idempotency key sent with every payment call so a retry cannot pay twice. | Not built yet (M3); one test per case                                                                           |
| Unexplained changes                                     | Every proposal, approval and execution is written to `audit_log`.                                                                                          | Table exists; append-only by convention. Writes and database enforcement in M3                                  |

## Limitations and threat model

- **Simulated store.** No real Shopify or Stripe account is involved.
- **No user accounts in v1.** Anyone with access to the demo can approve an action, and the approver's name is free text. Acceptable for a demo with fake money; a real deployment needs authentication and roles.
- **Untrusted tool results.** Sync-event error messages come from marketplaces and webhooks, so they can contain text written to manipulate the model (indirect prompt injection). The planned defences: the model has no tool that pays; every proposal is validated against the database (order, amount, earlier refunds) before it is saved; tool results are passed to the model as data, clearly delimited; and the approver sees database facts, not the model's explanation.
- **MCP clients can create proposals.** Any MCP client can call the propose tools. Proposals will record their origin, and the public demo will be rate-limited (M4).
- **Run limits.** Each agent run will be capped at 8 steps; a token budget and a daily spending cap for the public demo are planned (M2, M4).
- **One worker process** in v1. The design supports several, and an M3 test runs two at once.

## How correctness will be measured

An evaluation set of questions with known answers, built from the seeded failures: 10 hand-written cases in M2, growing to 20 in M5, including questions the agent should decline.

For each case:

- **Root cause:** the answer names the seeded failure type.
- **Evidence:** the answer cites the event ids and error codes behind it.
- **Action:** the right proposal (type, order, amount), or correctly none.
- **Cost:** steps, tokens and latency.

Grading is deterministic: answers are checked against the seeded data, not judged by another model. The same set runs against each LLM provider, and the score will be published here.

## Architecture

Code is grouped by feature, and imports only point inward: entry points call tools or feature services, and features call shared infrastructure, never the reverse.

```mermaid
flowchart TB
    subgraph entry["Entry points"]
        HTTP["app.ts / server.ts<br/>HTTP API"]
        AGENT["agent/<br/>LLM tool loop"]
        MCP["mcp/<br/>MCP server"]
        WORKER["worker/<br/>executes approved actions"]
    end
    TOOLS["tools/<br/>6 tools, defined once"]
    subgraph features["Features: rules and SQL"]
        ORDERS["orders/"]
        SYNC["sync-events/"]
        ACTIONS["actions/"]
        AUDIT["audit/"]
    end
    subgraph infra["Shared infrastructure"]
        LIB["lib/<br/>config · logger · db"]
        LLM["llm/<br/>provider adapters"]
        CLIENTS["clients/<br/>payment · marketplace"]
    end
    HTTP --> features
    AGENT --> TOOLS
    MCP --> TOOLS
    AGENT --> LLM
    TOOLS --> features
    WORKER --> ACTIONS
    WORKER --> CLIENTS
    features --> LIB
```

Today `app.ts`, `server.ts` and `lib/` contain code; the other folders are filled in by milestones M1 to M4. The layer rules are checked by [dependency-cruiser](https://github.com/sverweij/dependency-cruiser) on every `pnpm lint` and in CI ([`.dependency-cruiser.cjs`](.dependency-cruiser.cjs)), and the reasoning is recorded in architecture decision record [ADR 0001](docs/adr/0001-layout-and-llm-port.md).

**Model-independent by design.** Only `src/llm/` may import a provider SDK (rule `sdk-only-in-llm`). The agent loop will depend on a small `LlmClient` interface, so the provider is chosen with `LLM_PROVIDER` and `LLM_MODEL`, and a scripted fake provider will let the agent run in tests without API keys.

## Getting started

Prerequisites: Node.js 22, pnpm 11 (`corepack enable` installs the version pinned in `package.json`), and Docker.

```bash
git clone https://github.com/Youssef548/ai-ops-agent.git
cd ai-ops-agent
corepack enable
pnpm install
cp .env.example .env

pnpm db:up          # PostgreSQL 17 on localhost:5433 (also creates aiops_test)
pnpm migrate up     # create the tables in the dev database
pnpm dev            # API on http://localhost:3000, reloads on change
pnpm test           # migrates the test database, then runs the tests
```

To run the whole stack in containers: `docker compose up -d --build`, then `docker compose ps` should show the app as healthy. PostgreSQL is published on port **5433** so it does not clash with a local PostgreSQL on 5432.

Configuration, scripts, HTTP responses, the data model and the folder layout are in [docs/reference.md](docs/reference.md).

## Engineering decisions

- **Feature folders with a shared service layer.** The HTTP API, the agent and the MCP server reuse the same business functions, so each rule exists once ([ADR 0001](docs/adr/0001-layout-and-llm-port.md)).
- **The agent proposes, a person approves, the worker executes.** Write access is split so that no prompt can move money.
- **The LLM provider is an adapter.** Switching providers will take a configuration change and one adapter file.
- **Separate liveness and readiness.** `/health` never fails because of the database, so a brief database outage pauses traffic instead of restarting healthy containers.
- **A hand-written agent loop rather than an agent framework (M2).** The loop is short, and owning it keeps tool execution, step limits and the approval boundary explicit.
- **Tests against a real database.** Constraints and SQL are tested in PostgreSQL itself, not a mocked one.

## Roadmap

| Milestone | Scope                                                                                                 | Status            |
| --------- | ----------------------------------------------------------------------------------------------------- | ----------------- |
| M0        | Service foundation, schema, tests, Docker, CI                                                         | **Done** (`v0.1`) |
| M1        | Seeded store with six failure types, idempotent event ingest, read API, indexes, stricter constraints | Next              |
| M2        | LLM interface and adapters, 4 read tools, agent loop, `POST /agent/ask`, first 10 evaluation cases    | Planned           |
| M3        | Propose tools, approval endpoints, executor worker, audit log, three double-payment tests             | Planned           |
| M4        | MCP server, web UI (chat and approvals inbox), public demo                                            | Planned           |
| M5        | 20-case evaluation with a published score, demo video                                                 | Planned           |

Out of scope for v1: real Shopify or Stripe accounts, user accounts and multi-tenancy, document search (RAG).

## License

[MIT](LICENSE)
