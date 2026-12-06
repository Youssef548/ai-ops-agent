-- Up Migration
CREATE TABLE orders (
  id           bigserial PRIMARY KEY,
  external_id  text NOT NULL UNIQUE,
  store        text NOT NULL,
  total_cents  bigint NOT NULL CHECK (total_cents >= 0),
  currency     char(3) NOT NULL,
  status       text NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE payments (
  id                  bigserial PRIMARY KEY,
  order_id            bigint NOT NULL REFERENCES orders(id),
  provider_charge_id  text NOT NULL UNIQUE,
  amount_cents        bigint NOT NULL CHECK (amount_cents >= 0),
  currency            char(3) NOT NULL,
  refunded_cents      bigint NOT NULL DEFAULT 0 CHECK (refunded_cents >= 0),
  status              text NOT NULL,
  created_at          timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE sync_events (
  id                 bigserial PRIMARY KEY,
  order_id           bigint NOT NULL REFERENCES orders(id),
  marketplace        text NOT NULL,
  external_event_id  text NOT NULL,
  status             text NOT NULL,
  error_code         text,
  error_message      text,
  payload            jsonb NOT NULL DEFAULT '{}',
  created_at         timestamptz NOT NULL DEFAULT now(),
  UNIQUE (marketplace, external_event_id)
);
CREATE TABLE actions (
  id               bigserial PRIMARY KEY,
  order_id         bigint NOT NULL REFERENCES orders(id),
  type             text NOT NULL CHECK (type IN ('refund', 'resync')),
  params           jsonb NOT NULL,
  reason           text NOT NULL,
  status           text NOT NULL DEFAULT 'proposed'
                   CHECK (status IN ('proposed','approved','rejected','executing','done','failed')),
  idempotency_key  uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  approved_by      text,
  created_at       timestamptz NOT NULL DEFAULT now(),
  executed_at      timestamptz
);
CREATE TABLE audit_log (
  id          bigserial PRIMARY KEY,
  actor       text NOT NULL CHECK (actor IN ('agent', 'user', 'system')),
  event       text NOT NULL,
  target      text,
  details     jsonb NOT NULL DEFAULT '{}',
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE agent_runs (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  question    text NOT NULL,
  tool_calls  jsonb NOT NULL DEFAULT '[]',
  answer      text,
  latency_ms  integer,
  tokens      integer,
  created_at  timestamptz NOT NULL DEFAULT now()
);

-- Down Migration
DROP TABLE agent_runs, audit_log, actions, sync_events, payments, orders;
