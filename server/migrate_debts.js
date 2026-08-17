const mysql = require("mysql2/promise");
require("dotenv").config({ path: "/Users/andi.ikhlass/Documents/AIFinance/server/.env" });

async function migrate() {
  try {
    const connection = await mysql.createConnection({
      host: process.env.DB_HOST,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME,
      port: process.env.DB_PORT || 3306,
    });

    console.log("Connected. Altering table...");

    await connection.query(`
      ALTER TABLE debts
      MODIFY COLUMN type ENUM('mortgage', 'vehicle', 'credit-card', 'paylater', 'bank-loan', 'personal', 'business', 'other') NOT NULL DEFAULT 'other',
      ADD COLUMN lender_name VARCHAR(100) NULL AFTER name,
      ADD COLUMN interest_type ENUM('flat', 'effective', 'annuity', 'fixed') NOT NULL DEFAULT 'fixed' AFTER annual_interest_rate,
      ADD COLUMN dp_amount DECIMAL(15,2) NOT NULL DEFAULT 0 AFTER principal,
      ADD COLUMN due_date_day INT NULL AFTER start_date,
      ADD COLUMN auto_debit BOOLEAN DEFAULT false AFTER wallet_id
    `);

    console.log("Migration successful!");
    process.exit(0);
  } catch (err) {
    if (err.code === 'ER_DUP_FIELDNAME') {
        console.log("Migration already applied.");
        process.exit(0);
    }
    console.error(err);
    process.exit(1);
  }
}
migrate();
