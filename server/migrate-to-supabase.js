const mysql = require("mysql2/promise");
const { Pool: PgPool } = require("pg");
require("dotenv").config();

async function migrateToSupabase() {
  const pgUrl = process.env.SUPABASE_DB_URL || process.env.DATABASE_URL;
  if (!pgUrl) {
    console.error("Set SUPABASE_DB_URL atau DATABASE_URL di server/.env terlebih dahulu.");
    process.exit(1);
  }

  const mysqlConn = await mysql.createConnection({
    host: process.env.DB_HOST || "127.0.0.1",
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
    database: process.env.DB_NAME || "aifinance_db",
    port: parseInt(process.env.DB_PORT, 10) || 3308,
  });

  const pgPool = new PgPool({
    connectionString: pgUrl,
    ssl: { rejectUnauthorized: false },
  });

  try {
    const pg = await pgPool.connect();
    await pg.query("BEGIN");

    const [users] = await mysqlConn.query("SELECT id, name, email, telegram_id, created_at FROM users");
    for (const u of users) {
      await pg.query(
        `INSERT INTO users (id, name, email, telegram_id, created_at)
         VALUES ($1, $2, $3, $4, COALESCE($5, NOW()))
         ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, email = EXCLUDED.email`,
        [u.id, u.name, u.email, u.telegram_id, u.created_at],
      );
    }

    const [wallets] = await mysqlConn.query("SELECT id, user_id, name, balance, is_active FROM wallets");
    for (const w of wallets) {
      await pg.query(
        `INSERT INTO wallets (id, user_id, name, balance, is_active)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, balance = EXCLUDED.balance`,
        [w.id, w.user_id, w.name, w.balance, Boolean(w.is_active)],
      );
    }

    const [assets] = await mysqlConn.query(
      "SELECT id, user_id, type, ticker, name, quantity, purchase_price, total_value, broker, unit_type, wallet_id, transaction_date, created_at FROM assets",
    );
    for (const a of assets) {
      await pg.query(
        `INSERT INTO assets (id, user_id, type, ticker, name, quantity, purchase_price, total_value, broker, unit_type, wallet_id, transaction_date, created_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,COALESCE($13, NOW()))
         ON CONFLICT (id) DO NOTHING`,
        [a.id, a.user_id, a.type, a.ticker, a.name, a.quantity, a.purchase_price, a.total_value, a.broker, a.unit_type, a.wallet_id, a.transaction_date, a.created_at],
      );
    }

    const [debts] = await mysqlConn.query(
      `SELECT id, user_id, name, lender_name, type, principal, dp_amount, annual_interest_rate,
              interest_type, tenor_months, monthly_payment, paid_amount, remaining_amount,
              elapsed_months, status, start_date, due_date_day, wallet_id, auto_debit, notes, created_at, updated_at
       FROM debts`,
    );
    for (const d of debts) {
      await pg.query(
        `INSERT INTO debts (id, user_id, name, lender_name, type, principal, dp_amount, annual_interest_rate,
                            interest_type, tenor_months, monthly_payment, paid_amount, remaining_amount,
                            elapsed_months, status, start_date, due_date_day, wallet_id, auto_debit, notes, created_at, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,COALESCE($21, NOW()),COALESCE($22, NOW()))
         ON CONFLICT (id) DO NOTHING`,
        [
          d.id, d.user_id, d.name, d.lender_name, d.type, d.principal, d.dp_amount, d.annual_interest_rate,
          d.interest_type, d.tenor_months, d.monthly_payment, d.paid_amount, d.remaining_amount,
          d.elapsed_months, d.status, d.start_date, d.due_date_day, d.wallet_id, Boolean(d.auto_debit), d.notes, d.created_at, d.updated_at,
        ],
      );
    }

    const [txs] = await mysqlConn.query(
      "SELECT id, user_id, wallet_id, type, amount, category, description, transaction_date, asset_id, debt_id, created_at FROM transactions",
    );
    for (const t of txs) {
      await pg.query(
        `INSERT INTO transactions (id, user_id, wallet_id, type, amount, category, description, transaction_date, asset_id, debt_id, created_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,COALESCE($11, NOW()))
         ON CONFLICT (id) DO NOTHING`,
        [t.id, t.user_id, t.wallet_id, t.type, t.amount, t.category, t.description, t.transaction_date, t.asset_id, t.debt_id, t.created_at],
      );
    }

    const [installments] = await mysqlConn.query(
      "SELECT id, debt_id, user_id, amount, paid_at, notes, created_at FROM debt_installments",
    );
    for (const ins of installments) {
      await pg.query(
        `INSERT INTO debt_installments (id, debt_id, user_id, amount, paid_at, notes, created_at)
         VALUES ($1,$2,$3,$4,$5,$6,COALESCE($7, NOW()))
         ON CONFLICT (id) DO NOTHING`,
        [ins.id, ins.debt_id, ins.user_id, ins.amount, ins.paid_at, ins.notes, ins.created_at],
      );
    }

    // Reset PostgreSQL serial sequences
    for (const table of ["users", "wallets", "assets", "debts", "transactions", "debt_installments", "ai_assignment_logs", "user_settings"]) {
      await pg.query(`SELECT setval(pg_get_serial_sequence('${table}', 'id'), COALESCE((SELECT MAX(id) FROM ${table}), 1))`);
    }

    await pg.query("COMMIT");
    pg.release();
    console.log(`Migrasi ke Supabase selesai: ${wallets.length} dompet, ${assets.length} aset, ${debts.length} hutang, ${txs.length} transaksi.`);
  } finally {
    await mysqlConn.end();
    await pgPool.end();
  }
}

migrateToSupabase().catch((err) => {
  console.error("Migrasi gagal:", err);
  process.exit(1);
});
