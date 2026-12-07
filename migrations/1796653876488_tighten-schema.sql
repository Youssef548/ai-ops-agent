-- Tighten the M0 schema before M1 adds real data and queries.
--
-- Status columns use CHECK constraints, not enum types: a CHECK can be
-- dropped and re-added in one transaction to add or remove a value, while
-- removing a value from an enum needs a type rebuild.
--
-- currency changes from char(3) to text plus a CHECK on the format: char(n)
-- pads with spaces and has no speed advantage in PostgreSQL (PostgreSQL wiki,
-- "Don't Do This"). The CHECK keeps the three-capital-letters guarantee.
--
-- orders_failed_created_idx is a partial index: PostgreSQL uses it only when a
-- query's WHERE clause contains the literal status = 'failed'. A bound
-- parameter (status = $1) in a generic plan may not match it.

-- Up Migration
ALTER TABLE orders   ALTER COLUMN currency TYPE text;
ALTER TABLE payments ALTER COLUMN currency TYPE text;
ALTER TABLE orders   ADD CONSTRAINT orders_currency_fmt   CHECK (currency ~ '^[A-Z]{3}$');
ALTER TABLE payments ADD CONSTRAINT payments_currency_fmt CHECK (currency ~ '^[A-Z]{3}$');
ALTER TABLE payments ADD CONSTRAINT payments_refund_le_amount CHECK (refunded_cents <= amount_cents);
ALTER TABLE orders   ADD CONSTRAINT orders_status_chk CHECK (status IN ('pending','paid','synced','failed','cancelled','refunded'));
ALTER TABLE payments ADD CONSTRAINT payments_status_chk CHECK (status IN ('pending','succeeded','failed','partially_refunded','refunded'));
ALTER TABLE sync_events ADD CONSTRAINT sync_events_status_chk CHECK (status IN ('succeeded','failed','retrying'));
CREATE UNIQUE INDEX actions_one_open_per_order_type ON actions (order_id, type) WHERE status IN ('proposed','approved','executing');
CREATE INDEX sync_events_order_created_idx ON sync_events (order_id, created_at DESC);
CREATE INDEX payments_order_id_idx ON payments (order_id);
CREATE INDEX actions_order_id_idx ON actions (order_id);
CREATE INDEX orders_failed_created_idx ON orders (created_at DESC) WHERE status = 'failed';

-- Down Migration
DROP INDEX orders_failed_created_idx;
DROP INDEX actions_order_id_idx;
DROP INDEX payments_order_id_idx;
DROP INDEX sync_events_order_created_idx;
DROP INDEX actions_one_open_per_order_type;
ALTER TABLE sync_events DROP CONSTRAINT sync_events_status_chk;
ALTER TABLE payments DROP CONSTRAINT payments_status_chk;
ALTER TABLE orders   DROP CONSTRAINT orders_status_chk;
ALTER TABLE payments DROP CONSTRAINT payments_refund_le_amount;
ALTER TABLE payments DROP CONSTRAINT payments_currency_fmt;
ALTER TABLE orders   DROP CONSTRAINT orders_currency_fmt;
ALTER TABLE payments ALTER COLUMN currency TYPE char(3);
ALTER TABLE orders   ALTER COLUMN currency TYPE char(3);
