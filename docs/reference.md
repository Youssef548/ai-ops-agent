# Reference

Details behind the [README](../README.md): configuration, scripts, HTTP API, data model and project layout. Everything here describes the code as it is today (`v0.1`).

## Configuration

Settings are read once at startup by [`src/lib/config.ts`](../src/lib/config.ts) and validated with zod. If a value is missing or invalid, the process stops and lists every problem. Copy [`.env.example`](../.env.example) to `.env`; values already set in the environment take precedence over the file.

| Variable            | Required  | Default       | Used for                                             |
| ------------------- | --------- | ------------- | ---------------------------------------------------- |
| `DATABASE_URL`      | yes       | none          | PostgreSQL connection for the app and `pnpm migrate` |
| `PORT`              | no        | `3000`        | HTTP port                                            |
| `NODE_ENV`          | no        | `development` | One of `development`, `test`, `production`           |
| `LOG_LEVEL`         | no        | `info`        | pino level, from `fatal` to `trace`, or `silent`     |
| `TEST_DATABASE_URL` | for tests | none          | Database used by `pnpm test` and its migrations      |

`LLM_PROVIDER`, `LLM_MODEL`, `ANTHROPIC_API_KEY` and `OPENAI_API_KEY` are listed in `.env.example` for the agent (M2) and are not read yet.

Logs are written to **stderr** as JSON, pretty-printed when `NODE_ENV=development`. Nothing writes to stdout, which keeps the future MCP stdio server's protocol stream clean.

## Scripts

| Script            | What it does                                                                     |
| ----------------- | -------------------------------------------------------------------------------- |
| `pnpm dev`        | Start the API with `tsx watch`                                                   |
| `pnpm db:up`      | Start only the PostgreSQL container                                              |
| `pnpm migrate up` | Apply migrations to `DATABASE_URL` (`down` reverts the last)                     |
| `pnpm seed`       | Replace a store's orders in `DATABASE_URL` with demo data (flags: see Seed data) |
| `pnpm test`       | Migrate the test database, then run Vitest                                       |
| `pnpm lint`       | ESLint, then the architecture import rules                                       |
| `pnpm typecheck`  | Type-check `src/`, `scripts/`, `test/` and the Vitest config                     |
| `pnpm build`      | Compile `src/` to `dist/`                                                        |
| `pnpm start`      | Run the compiled server                                                          |
| `pnpm depgraph`   | Regenerate the import graph in `docs/architecture-imports.mmd`                   |
| `pnpm format`     | Format with Prettier                                                             |

## HTTP API

| Method and path          | Response                                                                                                      |
| ------------------------ | ------------------------------------------------------------------------------------------------------------- |
| `GET /health`            | `200 {"status":"ok"}`: the process is alive. Does not touch the database.                                     |
| `GET /ready`             | `200 {"status":"ready"}` when `SELECT 1` succeeds, otherwise `503 {"status":"unavailable"}`                   |
| `GET /orders/:id`        | `200` the order with its `payments` (oldest first; money as integer cents). `404 {"error":"Order not found"}` |
| `GET /orders/:id/events` | `200 {"items":[...],"next_cursor":...}`: the order's sync events, newest first. `404` for an unknown order    |
| `GET /orders/failed`     | `200 {"items":[...],"next_cursor":...}`: orders with status `failed`, newest first                            |
| Unknown route            | `404 {"error":"Not Found"}`                                                                                   |
| Malformed JSON           | `400 {"error":"<parser message>"}`                                                                            |
| Unhandled error          | `500 {"error":"Internal Server Error"}`; details go to the log only                                           |

On `SIGTERM` or `SIGINT` the server stops accepting connections, waits for requests in progress, closes the database pool and exits with code 0. The container runs `node dist/server.js` directly so the signal reaches it.

The two list endpoints take `limit` (1 to 100, default 20) and `cursor` (the opaque `next_cursor` of the previous page; `null` on the last page). An invalid `:id`, `limit` or `cursor` gives `400 {"error":"Invalid request","issues":[{"path","message"}]}`, one issue per problem; a bad `cursor` is `{"path":"cursor","message":"Invalid cursor"}`.

Each route parses its params and query with the schemas in [`src/orders/schemas/orders.schema.ts`](../src/orders/schemas/orders.schema.ts); the service takes typed values and throws plain domain errors. The error handler in [`src/app.ts`](../src/app.ts) is the only place they become HTTP answers: a `ZodError` is the `400` above and a `NotFoundError` is `404 {"error":"<message>"}`.

Planned: `POST /agent/ask` (M2); `POST /actions/:id/approve` and `POST /actions/:id/reject` (M3).

## Event ingest

`ingestEvent(event)` in [`src/sync-events/service.ts`](../src/sync-events/service.ts) stores a marketplace event once. It takes an already-parsed `SyncEventInput` and does no validation: the caller parses its raw input with `syncEventInput` ([`src/sync-events/schemas/sync-event.schema.ts`](../src/sync-events/schemas/sync-event.schema.ts)) at its own edge and turns a `ZodError` into its own answer. There is no HTTP route for it yet; the seed script (M1) and, later, a webhook endpoint call it.

| Input                                                                              | Result                                                         |
| ---------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| A new `(marketplace, externalEventId)`                                             | `{ inserted: true, id }`                                       |
| The same pair again, even at the same moment                                       | `{ inserted: false }`; nothing is written                      |
| An `orderExternalId` that matches no order                                         | `NotFoundError`                                                |
| Raw input with missing fields, or `status` not `succeeded`, `failed` or `retrying` | `syncEventInput` fails with a `ZodError` listing every problem |
| Raw input with a NUL character in a text field, or in a payload key or string      | `syncEventInput` fails; Postgres cannot store NUL              |

It runs `INSERT … ON CONFLICT (marketplace, external_event_id) DO NOTHING RETURNING id`: one row back means new, none means duplicate. Sequence ids can have gaps, because a skipped insert still uses a value.

## Writing orders

`createOrder(input)` and `addPayment(orderId, input)` in [`src/orders/service.ts`](../src/orders/service.ts) are the only way orders and payments are written; the tests' fixtures and the seed script call them too. Both take typed values (`NewOrder` with its `payments`, `NewPayment`) and do no validation: the database constraints are the authority, and a violation surfaces as the `pg` error.

- `createOrder` inserts the order and all its payments in one transaction and returns `{ id, paymentIds }` (ids are strings). If any payment is rejected, the order is not stored either.
- `addPayment` inserts one payment for an existing order and returns its id.
- `createdAt` is optional on both; the database sets the time of the insert when it is left out.

## Seed data

`pnpm seed` ([`scripts/seed/cli.ts`](../scripts/seed/cli.ts)) fills the development database with demo orders, each with one payment and its sync events. With no flags it writes 500 orders for the store `seed-store`:

```
pnpm seed [--count <n>] [--seed <n>] [--fail-every <n>] [--store <name>]
```

| Flag           | Meaning                                          | Default      | Accepted                           |
| -------------- | ------------------------------------------------ | ------------ | ---------------------------------- |
| `--count`      | Number of orders                                 | `500`        | integer, 1 to 9999                 |
| `--seed`       | Seed number: the same number gives the same rows | `20260101`   | integer, 0 to 4294967295           |
| `--fail-every` | Every n-th order fails                           | `10`         | integer, 1 to 9999                 |
| `--store`      | Store whose orders are replaced                  | `seed-store` | 1 to 64 characters, after trimming |

The flags are read with `node:util` `parseArgs` and checked by [`seedArgsSchema`](../scripts/seed/schemas/seed-args.schema.ts). An unknown flag or a value outside the table exits non-zero before anything is written. For example, `pnpm seed --count 100 --fail-every 5 --store seed-small` writes 100 orders, 20 of them failed.

The same flags always give the same rows: only the bigserial ids and the events' `created_at` (set by the database) differ between runs. Order, charge and event ids contain the store (`ORD-seed-store-0001`, `ch_seed-store-0001`, `evt_seed-store-0001`), because those ids are unique across the whole database: this lets two stores be seeded side by side. A run can be repeated at any time: it first deletes the store's orders, payments, actions and events in one transaction, then writes each order with its payments through `createOrder` (one transaction per order) and each event through `ingestEvent`. A run that stops half way leaves a partial store, and the next run replaces it.

Every `--fail-every`-th order (`ORD-seed-store-0010`, `ORD-seed-store-0020`, ... by default) has status `failed`; the six failure types rotate over them, so the default 500 orders hold 9, 9, 8, 8, 8 and 8 of them in the order below. The other 450 orders are `synced` with a `succeeded` payment for the full total and one `succeeded` event. Failed events have status `failed`, the error code below and a short message; each payload carries the logical event time as `occurredAt`.

| Failure type              | Error code              | What the data shows                                                                                                       |
| ------------------------- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `RATE_LIMIT_AFTER_CHARGE` | `HTTP_429`              | Payment `succeeded` for the full total; payload `httpStatus` 429, `retryAfterSeconds`, `attempt`                          |
| `DUPLICATE_WEBHOOK`       | `DUPLICATE_WEBHOOK`     | Payment `succeeded`; the event is delivered twice with one `externalEventId`, the second is ignored; payload `deliveries` |
| `SUPPLIER_OUT_OF_STOCK`   | `SUPPLIER_OUT_OF_STOCK` | Payment `succeeded`; payload `sku`, `requested`, `available` 0                                                            |
| `EXPIRED_TOKEN`           | `AUTH_TOKEN_EXPIRED`    | Payment `succeeded`; payload `httpStatus` 401, `tokenExpiredAt`                                                           |
| `CURRENCY_MISMATCH`       | `CURRENCY_MISMATCH`     | Payment currency differs from the order currency; payload `orderCurrency`, `paymentCurrency`                              |
| `PARTIAL_REFUND_ISSUED`   | `PARTIAL_REFUND_ISSUED` | Payment `partially_refunded`, `0 < refunded_cents < amount_cents`; payload `refundedCents`, `amountCents`                 |

Order dates fall in the 90 days before 2026-01-01. Currencies are `USD`, `EUR`, `GBP` or `CAD`; marketplaces are `ebay`, `amazon`, `etsy` or `shopify`.

`pnpm seed` refuses to run (non-zero exit, nothing written) when `NODE_ENV` is `production`, when `DATABASE_URL` names the same database as `TEST_DATABASE_URL` (same host, with `localhost`, `127.0.0.1` and `::1` counting as one; same port, `5432` when left out; same database name; user, password and options such as `?sslmode=disable` are ignored), or when the `DATABASE_URL` host is not `localhost`, `127.0.0.1`, `::1` or a Unix socket directory. Both URLs are read with `pg-connection-string`, the parser `pg` itself uses, so `?host=` and `?port=` overrides count the way they do when the pool connects. The script lives outside `src/` and is not part of the build; `@faker-js/faker` is a dev dependency.

## Data model

Two migrations: [`1796581385333_init.sql`](../migrations/1796581385333_init.sql) creates six tables and [`1796653876488_tighten-schema.sql`](../migrations/1796653876488_tighten-schema.sql) adds the stricter constraints and indexes. Money is stored in integer cents; `currency` is `text` holding three capital letters (`^[A-Z]{3}$`).

| Table         | Purpose                                                | Constraints today                                                                                                                                                                           |
| ------------- | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `orders`      | Orders the agent investigates                          | `external_id` is unique; `total_cents >= 0`; `currency` format; `status` is one of `pending`, `paid`, `synced`, `failed`, `cancelled`, `refunded`                                           |
| `payments`    | Charges and refunds per order                          | Own `currency` (same format check); `amount_cents >= 0`; `refunded_cents >= 0` and `<= amount_cents`; `status` is one of `pending`, `succeeded`, `failed`, `partially_refunded`, `refunded` |
| `sync_events` | Marketplace sync history, the agent's evidence         | Unique `(marketplace, external_event_id)`, so a repeated webhook is stored once; `status` is one of `succeeded`, `failed`, `retrying`                                                       |
| `actions`     | Refunds and re-syncs proposed by the agent             | `status` is one of `proposed`, `approved`, `rejected`, `executing`, `done`, `failed` (default `proposed`); `idempotency_key` is unique                                                      |
| `audit_log`   | Record of who did what                                 | `actor` is one of `agent`, `user`, `system`; append-only by convention, not yet enforced                                                                                                    |
| `agent_runs`  | Every agent conversation, for debugging and evaluation | `tool_calls` stored as JSONB                                                                                                                                                                |

Indexes: `sync_events (order_id, created_at DESC)`, `payments (order_id)`, `actions (order_id)`, and a partial index `orders (created_at DESC) WHERE status = 'failed'`, which queries use only when they write the literal `'failed'`.

## Project layout

```text
src/
  app.ts            createApp(): routes, 404 and error handlers (no network)
  server.ts         entry point: loads .env, listens, shuts down gracefully
  lib/              config.ts · logger.ts · db.ts
  orders/  sync-events/  actions/  audit/     features (M1–M3)
  tools/  agent/  llm/                        agent and model adapters (M2)
  worker/  clients/                           executor and fake clients (M3)
  mcp/                                        MCP server (M4)
scripts/seed/       pnpm seed: demo data builder, repository and command (not built)
migrations/         SQL migrations (node-pg-migrate)
test/               Vitest and supertest, against PostgreSQL
docker/init.sql     creates the test database on first start
docs/adr/           architecture decision records
```
