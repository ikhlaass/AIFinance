const db = require("./db");
require("dotenv").config();

async function clearData() {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();

    if (db.isPostgres) {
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
    } else {
      await connection.query("SET FOREIGN_KEY_CHECKS = 0");
      await connection.query("TRUNCATE TABLE debt_reminder_job_logs");
      await connection.query("TRUNCATE TABLE debt_reminder_logs");
      await connection.query("TRUNCATE TABLE debt_installments");
      await connection.query("TRUNCATE TABLE debts");
      await connection.query("TRUNCATE TABLE transactions");
      await connection.query("TRUNCATE TABLE assets");
      await connection.query("TRUNCATE TABLE wallets");
      await connection.query("SET FOREIGN_KEY_CHECKS = 1");

      await connection.query(
        `INSERT INTO users (id, name, email)
         VALUES (1, 'Idrus', 'andi.ikhlas107@gmail.com')
         ON DUPLICATE KEY UPDATE name = VALUES(name), email = VALUES(email)`,
      );
    }

    await connection.commit();
    console.log(
      `Database financial data cleared cleanly (${db.isPostgres ? "Supabase Postgres" : "Local MySQL"}).`,
    );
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
