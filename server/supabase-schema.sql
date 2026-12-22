-- ============================================================
-- AIFinance — Supabase (PostgreSQL) Cloud Schema
-- Jalankan isi file ini di Supabase Dashboard -> SQL Editor -> Run
-- ============================================================

-- 1. Users
CREATE TABLE IF NOT EXISTS users (
  id BIGSERIAL PRIMARY KEY,
  auth_uid UUID UNIQUE,
  name VARCHAR(100) NOT NULL DEFAULT 'User',
  email VARCHAR(100) UNIQUE NOT NULL,
  telegram_id VARCHAR(50) UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. User Settings
CREATE TABLE IF NOT EXISTS user_settings (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  monthly_budget NUMERIC(15, 2) NOT NULL DEFAULT 0,
  annual_investment_target NUMERIC(15, 2) NOT NULL DEFAULT 0,
  language VARCHAR(10) NOT NULL DEFAULT 'id',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Wallets
CREATE TABLE IF NOT EXISTS wallets (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name VARCHAR(50) NOT NULL,
  balance NUMERIC(15, 2) NOT NULL DEFAULT 0.00,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_wallets_user_id ON wallets(user_id);

-- 4. Assets
CREATE TABLE IF NOT EXISTS assets (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type VARCHAR(20) NOT NULL CHECK (type IN ('market', 'custom')),
  ticker VARCHAR(20),
  name VARCHAR(120) NOT NULL,
  quantity NUMERIC(20, 8) NOT NULL DEFAULT 1,
  purchase_price NUMERIC(20, 2) NOT NULL DEFAULT 0,
  total_value NUMERIC(20, 2) NOT NULL DEFAULT 0,
  broker VARCHAR(120),
  unit_type VARCHAR(50),
  wallet_id BIGINT REFERENCES wallets(id) ON DELETE SET NULL,
  transaction_date DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_assets_user_id ON assets(user_id);

-- 5. Debts
CREATE TABLE IF NOT EXISTS debts (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name VARCHAR(120) NOT NULL,
  lender_name VARCHAR(100),
  type VARCHAR(30) NOT NULL DEFAULT 'other'
    CHECK (type IN ('mortgage', 'vehicle', 'credit-card', 'paylater', 'bank-loan', 'personal', 'business', 'other')),
  principal NUMERIC(15, 2) NOT NULL DEFAULT 0,
  dp_amount NUMERIC(15, 2) NOT NULL DEFAULT 0,
  annual_interest_rate NUMERIC(5, 2) NOT NULL DEFAULT 0,
  interest_type VARCHAR(20) NOT NULL DEFAULT 'fixed'
    CHECK (interest_type IN ('flat', 'effective', 'annuity', 'fixed')),
  tenor_months INT NOT NULL DEFAULT 0,
  monthly_payment NUMERIC(15, 2) NOT NULL DEFAULT 0,
  paid_amount NUMERIC(15, 2) NOT NULL DEFAULT 0,
  remaining_amount NUMERIC(15, 2) NOT NULL DEFAULT 0,
  elapsed_months INT NOT NULL DEFAULT 0,
  status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paid')),
  start_date DATE NOT NULL,
  due_date_day INT,
  wallet_id BIGINT REFERENCES wallets(id) ON DELETE SET NULL,
  auto_debit BOOLEAN NOT NULL DEFAULT FALSE,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_debts_user_id ON debts(user_id);

-- 6. Transactions
CREATE TABLE IF NOT EXISTS transactions (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  wallet_id BIGINT NOT NULL REFERENCES wallets(id) ON DELETE CASCADE,
  type VARCHAR(20) NOT NULL CHECK (type IN ('income', 'expense')),
  amount NUMERIC(15, 2) NOT NULL,
  category VARCHAR(50) NOT NULL,
  description TEXT,
  transaction_date DATE NOT NULL,
  asset_id BIGINT REFERENCES assets(id) ON DELETE SET NULL,
  debt_id BIGINT REFERENCES debts(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_transactions_user_date ON transactions(user_id, transaction_date DESC);
CREATE INDEX IF NOT EXISTS idx_transactions_asset_id ON transactions(asset_id);
CREATE INDEX IF NOT EXISTS idx_transactions_debt_id ON transactions(debt_id);

-- 7. Debt Installments
CREATE TABLE IF NOT EXISTS debt_installments (
  id BIGSERIAL PRIMARY KEY,
  debt_id BIGINT NOT NULL REFERENCES debts(id) ON DELETE CASCADE,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount NUMERIC(15, 2) NOT NULL DEFAULT 0,
  paid_at DATE NOT NULL,
  notes VARCHAR(255),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_debt_installments_debt_id ON debt_installments(debt_id);
CREATE INDEX IF NOT EXISTS idx_debt_installments_user_id ON debt_installments(user_id);

-- 8. AI Pending Assignments & Audit Logs
CREATE TABLE IF NOT EXISTS ai_pending_assignments (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_ai_pending_user_created ON ai_pending_assignments(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS ai_assignment_logs (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  transaction_id BIGINT,
  pending_assignment_id BIGINT,
  method VARCHAR(50) NOT NULL,
  amount NUMERIC(15, 2) NOT NULL,
  category VARCHAR(100),
  description TEXT,
  chosen_wallet_id BIGINT,
  confidence NUMERIC(5, 4) NOT NULL DEFAULT 0,
  reason VARCHAR(255),
  candidates JSONB,
  source VARCHAR(50),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_ai_assignment_logs_user ON ai_assignment_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_ai_assignment_logs_created_at ON ai_assignment_logs(created_at DESC);

-- 9. Trigger auto-update updated_at
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_user_settings_updated_at ON user_settings;
CREATE TRIGGER trg_user_settings_updated_at
  BEFORE UPDATE ON user_settings
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_debts_updated_at ON debts;
CREATE TRIGGER trg_debts_updated_at
  BEFORE UPDATE ON debts
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 10. Default User (opsional untuk mode single-user awal)
INSERT INTO users (id, name, email)
VALUES (1, 'Idrus', 'andi.ikhlas107@gmail.com')
ON CONFLICT (id) DO NOTHING;

SELECT setval('users_id_seq', COALESCE((SELECT MAX(id) FROM users), 1));
