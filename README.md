# AI Ops Agent

[![CI](https://github.com/Youssef548/ai-ops-agent/actions/workflows/ci.yml/badge.svg)](https://github.com/Youssef548/ai-ops-agent/actions/workflows/ci.yml)

An AI operations assistant for e-commerce support teams. Ask it _"why did order #1042 fail to sync?"_: it reads the order's payments and sync history, explains the cause with evidence, and proposes a fix (a refund or a re-sync). The fix runs only after a person approves it, exactly once, and every step is audited. The same tools are exposed as an MCP server, so any MCP-capable AI assistant can use them.

> **Status: milestone M0 complete (`v0.1`).** The foundation is in place: the service, the database schema with its safety constraints, tests, Docker and CI. The agent, its tools, the approval flow and the MCP server are built in milestones M1 to M5 (see [Roadmap](#roadmap)). This README marks what exists today and what is planned.

## Contents

- [How it works](#how-it-works)
- [Safety design](#safety-design)
- [Architecture](#architecture)
- [Getting started](#getting-started)
- [Configuration](#configuration)
- [API](#api)
- [Data model](#data-model)
- [Quality gates](#quality-gates)
- [Project structure](#project-structure)
- [Engineering decisions](#engineering-decisions)
- [Roadmap](#roadmap)

## How it works

The design, built across the milestones:

1. A support person asks a question in the web UI, or an external assistant calls the MCP server.
2. The agent loop sends the question and the tool definitions to an LLM, runs the tools the model asks for, and returns the results, up to 8 steps.
3. Four **read tools** gather evidence: `get_order`, `list_sync_events`, `search_failed_orders`, `get_order_actions`.
4. The answer cites the evidence (event ids, error codes). If a fix is needed, the agent calls `propose_refund` or `propose_resync`, which only **creates a proposal**.
5. A person approves or rejects it in the approvals inbox.
6. A separate worker executes approved actions against the payment or marketplace client, with an idempotency key, and records the outcome in the audit log.

The store is a realistic **simulated** one: seeded orders, payments and sync events, including six failure types such as marketplace rate limits (HTTP 429), duplicate webhooks, expired API tokens and currency mismatches. No real Shopify or Stripe account is involved.

## Safety design

A refund moves money, so no single component can both decide and pay.

| Risk                                                    | Protection                                                                                                                  | Status                                                               |
| ------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| The model refunds on its own, or is tricked by a prompt | The model only has read tools and _propose_ tools. No tool executes a payment.                                              | Import rules enforced now; tools in M2–M3                            |
| Code outside the worker calls the payment client        | Only `src/worker/` may import `src/clients/` (`only-worker-executes`).                                                      | **Enforced** in `pnpm lint` and CI                                   |
| Business rules skipped by one entry point               | Web routes, the agent and the MCP server all call the same feature service; routes may not reach a `repo.ts` directly.      | **Enforced** in `pnpm lint` and CI                                   |
| Invalid action state or duplicate action                | `actions.status` is limited by a `CHECK` constraint; `actions.idempotency_key` is `UNIQUE`; money columns are non-negative. | **Enforced** by the schema, covered by `test/actions-schema.test.ts` |
| Refund larger than paid minus earlier refunds           | Checked in the actions service before a proposal is saved.                                                                  | Planned (M3)                                                         |
| Approve clicked twice, two workers, a crash mid-payment | Conditional status update, `SELECT … FOR UPDATE SKIP LOCKED`, and the idempotency key sent to the payment client.           | Planned (M3), each with its own test                                 |
| Unexplained changes                                     | Every proposal, approval and execution is written to the append-only `audit_log`.                                           | Table exists; writes in M3                                           |

## Architecture

Code is grouped by feature, and imports only point inward: entry points call tools or feature services, features call shared basics, never the reverse.

```mermaid
flowchart TB
    subgraph doors["Entry points"]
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
    subgraph basics["Shared basics"]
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

| Layer        | Folders                                            | Rule                                                                  |
| ------------ | -------------------------------------------------- | --------------------------------------------------------------------- |
| Entry points | `app.ts`, `server.ts`, `agent/`, `mcp/`, `worker/` | Receive requests; no business rules, no SQL                           |
| Tools        | `tools/`                                           | Describe actions to the model; call feature services                  |
| Features     | `orders/`, `sync-events/`, `actions/`, `audit/`    | Own the rules (`service.ts`) and SQL (`repo.ts`) for one topic        |
| Basics       | `lib/`, `llm/`, `clients/`                         | Configuration, logging, database pool, connectors to outside services |

These rules are checked by [dependency-cruiser](https://github.com/sverweij/dependency-cruiser) on every `pnpm lint` and in CI ([`.dependency-cruiser.cjs`](.dependency-cruiser.cjs)). The reasoning is recorded in [ADR 0001](docs/adr/0001-layout-and-llm-port.md).

**Model-independent by design.** Only `src/llm/` may import a provider SDK (`@anthropic-ai/sdk`, `openai`); the rule `sdk-only-in-llm` enforces it. The agent loop will depend on a small `LlmClient` interface, so the provider is chosen with `LLM_PROVIDER` and `LLM_MODEL`, and a scripted fake provider lets the agent run in tests without API keys. The interface is specified in ADR 0001 and implemented in M2.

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

curl localhost:3000/ready   # {"status":"ready"}
```

Run the tests (the `pretest` script migrates the test database first):

```bash
pnpm test
```

Run the whole stack in containers, the way it is deployed:

```bash
docker compose up -d --build   # db, then migrate (runs once), then app
docker compose ps              # app should be "healthy"
docker compose down            # keeps the database volume
```

PostgreSQL is published on host port **5433** so it does not clash with a local PostgreSQL on 5432. Inside Compose the app reaches it as `db:5432`.

### Scripts

| Script            | What it does                                                   |
| ----------------- | -------------------------------------------------------------- |
| `pnpm dev`        | Start the API with `tsx watch`                                 |
| `pnpm db:up`      | Start only the PostgreSQL container                            |
| `pnpm migrate up` | Apply migrations to `DATABASE_URL` (`down` reverts the last)   |
| `pnpm test`       | Migrate the test database, then run Vitest                     |
| `pnpm lint`       | ESLint, then the architecture import rules                     |
| `pnpm typecheck`  | Type-check `src/`, `test/` and the Vitest config               |
| `pnpm build`      | Compile `src/` to `dist/`                                      |
| `pnpm start`      | Run the compiled server                                        |
| `pnpm depgraph`   | Regenerate the import graph in `docs/architecture-imports.mmd` |
| `pnpm format`     | Format with Prettier                                           |

## Configuration

Settings are read once at startup by [`src/lib/config.ts`](src/lib/config.ts) and validated with zod. An invalid or missing value stops the process with every problem listed. Copy [`.env.example`](.env.example) to `.env`; values already set in the environment take precedence.

| Variable                                                           | Required | Default       | Used for                                             |
| ------------------------------------------------------------------ | -------- | ------------- | ---------------------------------------------------- |
| `DATABASE_URL`                                                     | yes      | —             | PostgreSQL connection for the app and `pnpm migrate` |
| `PORT`                                                             | no       | `3000`        | HTTP port                                            |
| `NODE_ENV`                                                         | no       | `development` | `development`, `test` or `production`                |
| `LOG_LEVEL`                                                        | no       | `info`        | pino level, from `fatal` to `trace`, or `silent`     |
| `TEST_DATABASE_URL`                                                | tests    | —             | Database for `pnpm test` and its migrations          |
| `LLM_PROVIDER`, `LLM_MODEL`, `ANTHROPIC_API_KEY`, `OPENAI_API_KEY` | —        | —             | Reserved for the agent (M2); not read yet            |

Logs are written to **stderr** as JSON (pretty-printed in development). Nothing writes to stdout, which keeps the future MCP stdio server's protocol stream clean.

## API

| Method and path | Response                                                                                    |
| --------------- | ------------------------------------------------------------------------------------------- |
| `GET /health`   | `200 {"status":"ok"}`: the process is alive. Does not touch the database.                   |
| `GET /ready`    | `200 {"status":"ready"}` when `SELECT 1` succeeds, otherwise `503 {"status":"unavailable"}` |
| Unknown route   | `404 {"error":"Not Found"}`                                                                 |
| Malformed JSON  | `400 {"error":"<parser message>"}`                                                          |
| Unhandled error | `500 {"error":"Internal Server Error"}`; details go to the log only                         |

On `SIGTERM` or `SIGINT` the server stops accepting connections, waits for in-flight requests, closes the database pool and exits with code 0. The container runs `node dist/server.js` directly so the signal reaches it.

Planned endpoints: `GET /orders/:id`, `GET /orders/:id/events`, `GET /orders/failed` (M1); `POST /agent/ask` (M2); `POST /actions/:id/approve` and `/reject` (M3).

## Data model

One migration, [`migrations/1796581385333_init.sql`](migrations/1796581385333_init.sql), creates six tables. Money is stored in integer cents.

| Table         | Purpose                                                | Notable constraints                                                                                               |
| ------------- | ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------- |
| `orders`      | Orders the agent investigates                          | `external_id` unique; `total_cents >= 0`                                                                          |
| `payments`    | Charges and refunds per order                          | `currency` per payment; `refunded_cents >= 0`                                                                     |
| `sync_events` | Marketplace sync history, the agent's evidence         | Unique `(marketplace, external_event_id)` so a repeated webhook is stored once                                    |
| `actions`     | Refunds and re-syncs proposed by the agent             | `status` in `proposed, approved, rejected, executing, done, failed`; default `proposed`; unique `idempotency_key` |
| `audit_log`   | Append-only record of who did what                     | `actor` in `agent, user, system`                                                                                  |
| `agent_runs`  | Every agent conversation, for debugging and evaluation | `tool_calls` stored as JSONB                                                                                      |

## Quality gates

Every push and pull request runs [`.github/workflows/ci.yml`](.github/workflows/ci.yml):

- `check` job: `pnpm lint` (ESLint and the import rules), `pnpm typecheck`, `pnpm test` against a PostgreSQL 17 service, `pnpm build`.
- `docker` job: builds the production image (`docker build --target runtime .`).

Tests run against a real PostgreSQL database, not a mocked one, so constraints and SQL behave as they do in production.

## Project structure

```text
src/
  app.ts            createApp(): routes, 404 and error handlers (no network)
  server.ts         entry point: loads .env, listens, graceful shutdown
  lib/              config.ts · logger.ts · db.ts
  orders/  sync-events/  actions/  audit/     features (M1–M3)
  tools/  agent/  llm/                        agent and model adapters (M2)
  worker/  clients/                           executor and fake clients (M3)
  mcp/                                        MCP server (M4)
migrations/         SQL migrations (node-pg-migrate)
test/               Vitest + supertest, against PostgreSQL
docker/init.sql     creates the test database on first start
docs/adr/           architecture decision records
```

## Engineering decisions

- **Feature folders with a shared service layer.** Three callers (HTTP, agent, MCP) and a worker reuse the same business functions, so each rule exists once. See [ADR 0001](docs/adr/0001-layout-and-llm-port.md).
- **The agent proposes, a person approves, the worker executes.** Write access is split so that no prompt can move money.
- **The LLM provider is an adapter.** Switching provider is configuration plus one adapter file.
- **Separate liveness and readiness.** `/health` never fails because of the database, so a brief database outage stops traffic instead of restarting healthy containers.
- **Hand-written agent loop rather than an agent framework (M2).** The loop is short, and owning it keeps tool execution, step limits and the approval boundary explicit.

## Roadmap

| Milestone | Scope                                                                                              | Status            |
| --------- | -------------------------------------------------------------------------------------------------- | ----------------- |
| M0        | Service skeleton, schema, tests, Docker, CI                                                        | **Done** (`v0.1`) |
| M1        | Seeded store with six failure types, idempotent event ingest, read API, indexes                    | Next              |
| M2        | LLM port and adapters, 4 read tools, agent loop, `POST /agent/ask`, 10 hand-written test questions | Planned           |
| M3        | Propose tools, approval endpoints, executor worker, idempotency, audit log, three safety tests     | Planned           |
| M4        | MCP server, web UI (chat and approvals inbox), public demo                                         | Planned           |
| M5        | 20-case evaluation set with a published score, demo video                                          | Planned           |

Out of scope for v1: real Shopify or Stripe accounts, logins and multiple tenants, document search (RAG), per-request cost tracking.
