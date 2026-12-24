const db = require("./db");
require("dotenv").config();

async function clearData() {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    await connection.query(
      `TRUNCATE TABLE
        ai_assignment_logs,
        ai_pending_assignments,
        debt_installments,
        transactions,
        debts,
        assets,
        wallets
       RESTART IDENTITY CASCADE`,
    );
    await connection.query(
      `INSERT INTO users (id, name, email)
       VALUES (1, 'Idrus', 'andi.ikhlas107@gmail.com')
       ON CONFLICT (id) DO NOTHING`,
    );
    await connection.query(
      `INSERT INTO user_settings (user_id)
       VALUES (1)
       ON CONFLICT (user_id) DO NOTHING`,
    );
    await connection.commit();
    console.log("Database financial data cleared cleanly (Supabase Postgres).");
    process.exit(0);
  } catch (err) {
    await connection.rollback();
    console.error("Failed to clear database data:", err.message);
    process.exit(1);
  } finally {
    connection.release();
  }
}

clearData();
