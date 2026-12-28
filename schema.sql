CREATE TABLE IF NOT EXISTS transactions (
  id          TEXT PRIMARY KEY,
  date        DATE NOT NULL,
  type        TEXT NOT NULL CHECK (type IN ('income','expense','savings','investment')),
  amount      NUMERIC(14,2) NOT NULL CHECK (amount >= 0),
  purpose     TEXT NOT NULL,
  updated_at  BIGINT NOT NULL,
  deleted     BOOLEAN NOT NULL DEFAULT FALSE
);
CREATE INDEX IF NOT EXISTS idx_transactions_date ON transactions (date);
